#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/rules/work-process.md#合回點 「各包對共用檔(待辦正本、變更帳本、目標缺口表)只交草稿;交件前驗草稿、合回時套草稿與查解衝突,都用 `scripts/gates/static/merge-point.mjs`(形狀與用法見檔頭)。」 sha:b87c40aee625
 * @implements-reviewed 2026-12-09: 「合回點」v14 把「CI 每個 PR 都跑全套」改成「草稿 PR 依改動選 job,合併前 exact head 要有一次全套綠(release:auto 把關)」(BL-340);本檔負責的共用檔草稿那一段沒變,判定不用改
 * @implements-reviewed 2026-12-11: 「合回點」v15 只在每版目標覆蓋核對那一段加「另逐塊比組成欄(`components`)與規劃原句,找掉了與沒手段的組成,最大的排第一」(BL-421);本檔負責的共用檔草稿那一段沒變,判定不改。
 * @gate-contract
 *   保證: (a) 各包的共用檔草稿只收 scripts/schemas/shared-drafts.schema.json 那一套形狀,不認得的欄位在實作者交件時(--check-draft)就拒收;
 *         套用前在記憶體裡套完、跑過與正式檢查同一套判定(待辦正本 schema 與規則、帳本形狀、帳本 backlog ↔ 正本、目標缺口表、逐句覆蓋),
 *         有任何「套用前沒有、套用後才有」的問題就一個檔都不寫,並指名哪一包、哪一條;帳本只經共用寫回函式(scripts/lib/ledger-layout.mjs)寫;
 *         (b) 這個 PR 的 merge commit 裡有衝突的檔,若整份等於某一邊(git show :2 / :3 整份取用)而把另一邊沒衝突、git 自動併進來的改動
 *         一起蓋掉 → 紅;只有 build graph 宣告的生成檔(governance:generate 會重生)可以整份取一邊;
 *         (c) 本機檢查收據(BL-385(2)):草稿的 localChecks 缺、fails / exitCode 不是 0、dirty、base 不是 head 的祖先 → 紅;
 *         交件時 head 不是工作樹的 HEAD、合回時 head 還沒合進來 → 紅(manifest 的 localChecksWaiver 寫理由才略過,照印);
 *         核對者那一半(reviewChecksProblems):manifest 沒寫 reviewChecks、引用實作者收據卻不是同一個 commit、自己的收據有紅 / 早於實作者收據 → 紅;
 *         (d) 新登記的 user 原話(草稿 sourceAdd、newItems 的 source / userHold;BL-314 (1),README 第 11 條)合回時對本機對話紀錄
 *         (scripts/lib/user-prompt-quotes.mjs;quoteProvenanceProblems):ref 指名的 session 裡沒有逐字 → 紅;只在轉述訊息裡 → ref 沒寫「轉述」就紅;
 *         量不到(紀錄不在本機)→ manifest 那份草稿寫 quotesUnverified 理由才收、照印。交件(--check-draft)只印、不擋(實作者手上沒有 user 的紀錄);
 *         不到 8 字的原話要整則訊息相等才算對到;
 *         (e) user 說過的話都判過(BL-314 第 3 列;sessionPromptProblems):manifest.sessions(必填)指名的 session,user 本人的每一則訊息
 *         (不到 8 字與純確認詞除外)沒登記進正本任何 source / userHold、也沒標 nonTaskPrompts → 紅並列全句;紀錄不在本機寫 quotesUnverified 才收;
 *         草稿動到的覆蓋表列(整張取代時內容有變或新加的)reason(split 每一段)要有一段「…」逐字在對應的 source[n](coverageReasonProblems);
 *         (f) --apply-landing(BL-NEW-1):實作者只把草稿裡已落地列 / 段的 landed(at / anchor)套進工作樹的 items.json,其餘欄位不動;
 *         套完新的落地處要驗得過(同 backlog.mjs quoteCoverageProblems)才寫,驗不過一個字都不寫 —— 檢查本身不放寬
 *   紅: --selftest 對真實正本與合成草稿、臨時 git repo 逐一造出 b162 合回點實際踩到的形狀(askUser: false、帳本寫未結的編號、
 *       noVisibleChange 只剩 reason、不認得的欄位、整份 JSON.stringify 重寫帳本)與 b161 的整份取 :2(5555f083 那一型),每一種都必須紅並指名;
 *       合成的本機對話紀錄:原話改一個字 / 只在 AI 回覆裡 / 只在子代理派工單裡 / 轉述沒寫明 / 量不到又沒寫理由 / 短句只是長訊息的子字串 → 紅並指名那一項;
 *       user 的一則訊息沒登記也沒標非任務、非任務標記只寫短句、指名的 session 紀錄不在本機又沒理由、manifest 沒寫 sessions → 紅(或用法錯);
 *       真實正本一項的覆蓋表動到一列(split 一段)理由沒引原話、引的字多一個 → 紅並指名那一列 / 那一段;
 *       臨時 git repo:錨點搬到新檔、正本沒跟上 → 覆蓋表檢查紅;錨點真的被刪(新檔沒有那段字)、新檔沒 git add → --apply-landing 不寫、檢查照紅
 *   綠: 合格草稿套用後各檢查與套用前相同、重跑不再改動;目標缺口表的佔號跟著換;逐塊解衝突、生成檔整份取一邊、另一邊只改在衝突塊裡
 *       都必須綠;原話逐字在 user 親口那一則(換行寫成 ⏎ 也算)、轉述有寫明、量不到有理由 → 綠。判定只讀 repo 檔案、git 物件與
 *       (d) 指名的本機對話紀錄,不看時間與網路,重跑結果相同
 */
// merge-point.mjs —— 多包工作「合回點」的工具(packages/design-system/ds-canonical/rules/work-process.md「合回點」;BL-321)。
// 0.1.0-beta.162 由交接夾的 notes/b161/reports/share-apply.mjs 收進 repo(work-process「適用」:流程工具住 repo)。
//
// 用法:
//   node scripts/gates/static/merge-point.mjs --check-draft <草稿.json> [--pkg=<包名>]
//       實作者交件前:形狀照 scripts/schemas/shared-drafts.schema.json,再對這個工作樹在記憶體裡試套(不寫檔)。紅了照訊息改草稿。
//       另驗本機檢查收據 localChecks(BL-385(2);localChecksProblems):缺 / 有紅 / dirty / 不是這個工作樹的 HEAD → 紅。
//   node scripts/gates/static/merge-point.mjs --apply <manifest.json> [--dry-run] [--no-generate] [--verified-at=<sha>] [--message=<commit 說明檔>] [--transcript=<對話紀錄.jsonl> …]
//       合回點:manifest = { version, sessions, drafts: [{ pkg, path, pending?, localChecksWaiver? }] }(path 相對 manifest 所在資料夾;pending = "<理由>" 只印待補;
//       localChecksWaiver = "<理由>" 這一份不驗本機檢查收據(協調者自己的草稿、BL-385 之前派工的包),照印出來)。
//       其餘每一份草稿的 localChecks 要 fails 0、exitCode 0、dirty false,head 已合進來(BL-385(2))。
//       reviewChecks = 核對者的收據(BL-385(2)「核對者的報告必附」;reviewChecksProblems),兩種寫法:
//         { "reviewedHead": "<核對者看的 commit>" } —— 同一個 commit 引用實作者收據、不重跑(work-process.md:17),reviewedHead 要等於草稿 localChecks.head;
//         { "reviewedHead": "<sha>", "receipt": "<核對者自己跑的收據檔,相對 manifest>" } —— 收據同一套驗法、head = reviewedHead,且等於實作者收據的 head 或在它之後。
//       localChecksWaiver 同時略過兩半。
//       新登記的 user 原話(sourceAdd、newItems 的 source / userHold)逐則對本機對話紀錄(BL-314 (1)):ref 寫了 session 編號(8 碼起頭)就到
//       本機對話紀錄資料夾找那一份,--transcript= 可另給;quotesUnverified = "<理由>"(manifest 那份草稿)只豁免「紀錄不在本機、量不到」,照印。
//       manifest.sessions(必填)= 這一版 user 說過話的 session:["<編號 8 碼起頭>" | { "session": "<編號>", "quotesUnverified": "<理由>" }]。
//       逐則取 user 本人的訊息,沒登記進正本任何 source / userHold、也沒標非任務的 → 紅並列全句(BL-314 第 3 列,不判不收);
//       跟任務有關 → 草稿 sourceAdd / newItems 登記;無關 → 草稿 nonTaskPrompts: [{ session, quote(逐字,至少 8 字或整則), reason }]。
//       套進 governance/backlog/items.json、packages/design-system/ds-changes.json(releases["<version>"],只動最後一節)、
//       governance/backlog/goal-coverage.json(佔號換正式號),再跑 scripts/generators/backlog.mjs --generate。
//       --message:合回 commit 的說明先對套用後的正本跑 backlog-reconcile 的 R1 / R2(BL-321(c)),紅了不寫檔。
//   node scripts/gates/static/merge-point.mjs --apply-landing <草稿.json> [--no-generate]
//       實作者搬動 user 項已落地的錨點(BL-NEW-1):pre-commit 讀工作樹的 items.json,錨點對不到就擋,只交草稿過不了 commit。
//       把草稿 quoteCoverage 裡「正本與草稿同一列(同一段)都是 landed」的 landed(只有 at / anchor)套進工作樹的 items.json,
//       其餘欄位一律不動、仍只交草稿;套完新的落地處驗不過(錨點真的被刪、新檔沒 git add、行號錯)→ 不寫。寫完連同搬到的檔一起 commit。
//   node scripts/gates/static/merge-point.mjs --format-ledger [--base=<rev>]
//       人工改過帳本之後(例:用程式整份 JSON.stringify 寫回):最後一節以外的節取回 <rev>(預設 HEAD)的原文,最後一節照共用排版重寫。
//   node scripts/gates/static/merge-point.mjs --resolutions auto | <base>..<head> | --staged
//       (b) 解衝突檢查。auto = 這個 PR 的 merge commit(base 規則同 backlog-reconcile);--staged = 進行中的合併(MERGE_HEAD 對 index),
//       解完衝突、git commit 之前跑。CI 跑 auto。
//   node scripts/gates/static/merge-point.mjs --selftest
// 結束碼:0 綠 / 1 紅(訊息指名哪一包、哪一項、哪個 commit 的哪個檔)/ 2 用法錯或儀器失效(沒比到不是通過)。
//
// 草稿規則(每一條對應 governance/backlog/README.md 或 props-naming.md「解掉的待辦編號」):
//   - 新項 id 寫佔號 BL-NEW-<數字>,合回時依 manifest 順序從「正本最大號 + 1」起給號;同一份草稿裡提到的佔號、以及目標缺口表裡
//     只由這一份草稿定義的佔號一起換。兩份草稿都定義同一個佔號、而目標缺口表用了它 → 停(分不出是哪一項)。
//   - verifiedAt:這次動到、結果仍未結的項一律寫 --verified-at(預設 origin/main 短碼;README 第 7 條)。草稿不寫。
//   - status done 必有 doneRef;不是 done 就拿掉 doneRef。askUser 只收 true(不用問就不寫;正本已有 true 要拿掉 → unset)。
//   - quoteCoverage 與 decisions(判定紀錄,README 第 12 條)整張取代;套用後照正本同一套判定驗(validateBacklog 含判定逐則點名)。
//   - 帳本條目的 backlog 只寫套用後是 done 的編號;拿掉後只剩 reason 的 noVisibleChange 要改寫 paths / exports,或等做完那一版再登。
//   - 可重跑:evidence / source 已有的不重加;新項若正本已有同 rootCause 且同標題 → 視為已套過、沿用那個號;帳本整條相同不重加,
//     同 id 內容不同 → 以草稿取代並印出。
//   - 草稿裡還有 <填入 …> / <合回當下 …> / <CI run …> 這類待填字樣、或沒換掉的佔號 → 停。

import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import Ajv2020 from 'ajv/dist/2020.js'
import { GOAL_COVERAGE_PATH, GOAL_COVERAGE_SCHEMA_PATH, ITEMS_PATH, SCHEMA_PATH, coverageReasonProblems, goalCoverageProblems, ledgerBacklogProblems, quoteCoverageProblems, validateBacklog } from '../../generators/backlog.mjs'
import { ledgerShapeProblems } from '../../../packages/design-system/tools/changes/ledger.mjs'
import { LEDGER_PATH, formatLedgerText, lastReleaseLayoutProblems, replaceLastRelease } from '../../lib/ledger-layout.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'
import { QUOTE_MIN_CHARS, findSessionTranscripts, humanPromptsOfTranscript, quoteKey, transcriptRoots as defaultTranscriptRoots, unjudgedPrompts, verifyQuotesAgainstTranscripts } from '../../lib/user-prompt-quotes.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
export const DRAFT_SCHEMA_PATH = 'scripts/schemas/shared-drafts.schema.json'
const OPEN = new Set(['open', 'in-progress', 'blocked'])
const SECTIONS = ['changes', 'errata', 'added', 'updated', 'noVisibleChange']
const SETTABLE = ['status', 'title', 'doneRef', 'suggestion', 'orderReason', 'valueGate', 'askUser', 'blockedReason', 'droppedReason', 'quoteCoverage', 'decisions']
const PLACEHOLDER_RE = /<[^<>\n]*(?:填入|合回當下|CI run|job 編號)[^<>\n]*>/
const NEW_ID_RE = /^BL-NEW-\d+$/
const num = (id) => Number(/^BL-(\d{3,})$/.exec(id)?.[1] ?? NaN)

class InstrumentError extends Error {}

function git(repo, args, opts = {}) {
  const r = spawnSync('git', args, { cwd: repo, encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, ...opts })
  return { ok: r.status === 0, status: r.status, out: r.stdout || '', err: r.stderr || '' }
}
const readText = (repo, path) => readFileSync(join(repo, path), 'utf8')

// ── (a) 草稿形狀 ──────────────────────────────────────────────────────────────
let draftValidator
function draftSchemaValidator(schema) {
  if (schema) return new Ajv2020({ allErrors: true, strict: false }).compile(schema)
  draftValidator ??= new Ajv2020({ allErrors: true, strict: false }).compile(JSON.parse(readText(ROOT, DRAFT_SCHEMA_PATH)))
  return draftValidator
}

/** 草稿形狀的問題(空 = 符合)。訊息指名包名與位置;askUser: false 與不認得的欄位給改法。純函式(byId 給了才判 askUser 該不該 unset)。 */
export function draftShapeProblems(raw, pkg, { byId = new Map(), schema = null } = {}) {
  const validate = draftSchemaValidator(schema)
  if (validate(raw)) return []
  const problems = []
  const label = (path) => {
    const m = /^\/(backlog|newItems|dsChanges)\/(\d+)(.*)$/.exec(path)
    if (!m) return path || '(最上層)'
    const id = raw[m[1]]?.[Number(m[2])]?.id
    return `${m[1]}[${m[2]}]${id ? `(${id})` : ''}${m[3].replace(/\//g, '.')}`
  }
  for (const e of validate.errors) {
    const where = `${pkg} ${label(e.instancePath)}`
    if (e.keyword === 'additionalProperties') {
      problems.push(`${where}:不認得的欄位「${e.params.additionalProperty}」—— 合回工具拒收;形狀只有 ${DRAFT_SCHEMA_PATH} 那一套(標題整句改用 title、接在後面用 titleAppend,帳本條目放 dsChanges,其餘不是共用檔的事寫進報告)`)
    } else if (e.keyword === 'const' && e.instancePath.endsWith('/askUser')) {
      const id = raw.backlog?.[Number(/\/backlog\/(\d+)\//.exec(e.instancePath)?.[1])]?.id
      const hasTrue = id && byId.get(id)?.askUser === true
      problems.push(`${where}:askUser 只收 true(要問 user 才寫)—— ${hasTrue ? `正本 ${id} 現在是 askUser: true,要拿掉寫 unset: ["askUser"]` : '不用問就改成「不寫這欄」'}`)
    } else if (e.keyword === 'pattern' && e.instancePath.endsWith('/id')) {
      problems.push(`${where}:id「${e.data}」不合 —— 改既有項寫在 backlog(BL-三位數),新項寫在 newItems、id 用佔號 BL-NEW-<數字>`)
    } else problems.push(`${where}:${e.message}${e.params?.allowedValues ? `(${e.params.allowedValues.join(' / ')})` : ''}`)
  }
  return [...new Set(problems)]
}

// ── 套用(全在記憶體;不碰檔案)──────────────────────────────────────────────
function replaceIds(value, map) {
  if (!map.size) return value
  const re = new RegExp(`(?<![\\w-])(${[...map.keys()].map((k) => k.replace(/[-]/g, '\\-')).join('|')})(?![\\w-])`, 'g')
  const walk = (v) => typeof v === 'string' ? v.replace(re, (m) => map.get(m))
    : Array.isArray(v) ? v.map(walk)
      : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)])) : v
  return walk(value)
}
function scanStrings(value, where, problems) {
  const walk = (v, path) => {
    if (typeof v === 'string') {
      if (/BL-NEW/.test(v)) problems.push(`${where}${path}:還有佔號 BL-NEW —— 這份草稿的 newItems 沒有對應(取號只換同一份草稿裡的佔號)`)
      if (PLACEHOLDER_RE.test(v)) problems.push(`${where}${path}:還有待填字樣「${PLACEHOLDER_RE.exec(v)[0]}」`)
    } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`))
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`)
  }
  walk(value, '')
}
const entryLabel = (entry) => entry?.id ?? (entry?.supersedes ? `supersedes ${entry.supersedes}` : entry?.paths?.[0] ?? (entry?.backlog ? `backlog ${entry.backlog.join(' ')}` : '(無 id)'))

/** 正式檢查同一套判定的全部問題(字串)。files = Map<path, () => text>。 */
function allProblems({ doc, ledger, ledgerText, coverage, backlogSchema, coverageSchema, files }) {
  const out = []
  out.push(...validateBacklog(doc, backlogSchema).map((p) => p.replace(/\/items\/(\d+)/, (m, i) => `${m}(${doc.items[Number(i)]?.id ?? '?'})`)))
  out.push(...ledgerShapeProblems(ledger).map((p) => `帳本形狀:${p}`))
  out.push(...ledgerBacklogProblems(doc, ledger))
  if (coverage) out.push(...goalCoverageProblems({ coverage, doc, files, schema: coverageSchema }))
  out.push(...quoteCoverageProblems(doc, files))
  if (ledgerText !== undefined) out.push(...lastReleaseLayoutProblems(ledgerText))
  return out
}

/**
 * 在記憶體裡把草稿套進正本 / 帳本 / 目標缺口表,並跑正式檢查同一套判定。不寫任何檔。
 * drafts = [{ pkg, raw }];itemsDoc / ledgerText / coverageText = 套用前的內容。
 * 回 { problems(非空 = 不准寫), logs, idLog, touched, doc, ledgerText, coverageText, summary, carriedOver }。
 */
export function applyDrafts({ version, drafts: allDrafts, itemsDoc, ledgerText, coverageText, backlogSchema, coverageSchema, draftSchema = null, files, verifiedAt }) {
  const problems = []
  const logs = []
  let drafts = allDrafts.map((d) => ({ ...d }))
  const doc = structuredClone(itemsDoc)
  const byId = new Map(doc.items.map((it) => [it.id, it]))
  const ledger0 = JSON.parse(ledgerText)
  const coverage0 = coverageText ? JSON.parse(coverageText) : null
  const before = new Set(allProblems({ doc: itemsDoc, ledger: ledger0, coverage: coverage0, backlogSchema, coverageSchema, files }))

  // 形狀(全部草稿一次列完);形狀錯的那幾份不套,其餘照套,讓一次就看到全部問題(有任何問題都不寫檔)
  const shapeBad = new Set()
  for (const d of drafts) {
    const p = draftShapeProblems(d.raw, d.pkg, { byId, schema: draftSchema })
    if (p.length) { problems.push(...p); shapeBad.add(d) }
  }
  if (shapeBad.size) logs.push(`形狀不合、這次沒有試套:${[...shapeBad].map((d) => d.pkg).join('、')}(改好再跑一次)`)
  drafts = drafts.filter((d) => !shapeBad.has(d))

  // 取號
  let next = Math.max(...doc.items.map((it) => num(it.id)).filter(Number.isFinite)) + 1
  const idLog = []
  for (const d of drafts) {
    d.idMap = new Map()
    const seen = new Set()
    for (const n of d.raw.newItems ?? []) {
      if (seen.has(n.id)) { problems.push(`${d.pkg} newItems:佔號 ${n.id} 重複`); continue }
      seen.add(n.id)
      const already = doc.items.find((it) => it.rootCause === n.rootCause && it.title === replaceIds(n.title, d.idMap))
      if (already) { d.idMap.set(n.id, already.id); idLog.push(`${d.pkg} ${n.id} → ${already.id}(正本已有同 rootCause 同標題,沿用)`); continue }
      const id = `BL-${String(next++).padStart(3, '0')}`
      d.idMap.set(n.id, id)
      idLog.push(`${d.pkg} ${n.id} → ${id}`)
    }
  }

  // 套正本
  const snapshot = new Map(doc.items.map((it) => [it.id, JSON.stringify(it)]))
  const touched = new Set()
  const touchedBy = new Map()
  const markTouch = (id, pkg) => { if (!touchedBy.has(id)) touchedBy.set(id, new Set()); touchedBy.get(id).add(pkg) }
  const ledgerAdds = []
  const newQuotes = []
  const coverageTouched = []
  for (const d of drafts) {
    const updates = replaceIds(d.raw.backlog ?? [], d.idMap)
    const newItems = replaceIds(d.raw.newItems ?? [], d.idMap)
    const entries = replaceIds(d.raw.dsChanges ?? [], d.idMap)
    for (const u of updates) {
      const where = `${d.pkg} backlog ${u.id}`
      scanStrings(u, where, problems)
      const it = byId.get(u.id)
      if (!it) { problems.push(`${where}:正本沒有 ${u.id} —— 新項寫在 newItems(id 用佔號 BL-NEW-<數字>)`); continue }
      markTouch(u.id, d.pkg)
      for (const [k, v] of Object.entries(u)) {
        if (k === 'id') continue
        // 覆蓋表整張取代:跟正本那一張比,內容有變或新加的列 = 這次動到的列(列沒有日期;BL-314 規格核對 M2)
        if (k === 'quoteCoverage') { const old = it.quoteCoverage ?? []; coverageTouched.push({ it, where, rows: v.map((row, index) => (old.some((o) => isDeepStrictEqual(o, row)) ? -1 : index)).filter((index) => index >= 0) }) }
        if (SETTABLE.includes(k)) it[k] = v
        else if (k === 'titleAppend') { if (!it.title.includes(v)) it.title += v }
        else if (k === 'unset') for (const f of v) delete it[f]
        else if (k === 'evidenceAdd') { it.evidence ??= []; for (const e of v) if (!it.evidence.includes(e)) it.evidence.push(e) }
        else if (k === 'sourceAdd') {
          it.source ??= []
          for (const s of v) {
            if (it.source.some((x) => isDeepStrictEqual(x, s))) continue
            it.source.push(s)
            newQuotes.push({ pkg: d.pkg, label: `${d.pkg} ${u.id} source[${it.source.length - 1}]`, quote: s.quote, ref: s.ref })
          }
        }
        else if (k === 'evidenceReplace' || k === 'sourceRefReplace') {
          const isEvidence = k === 'evidenceReplace'
          for (const { from, to } of v) {
            if (to.includes(from)) { problems.push(`${where}:${k} 的 to 包含 from(重跑會一直疊)`); continue }
            const texts = isEvidence ? (it.evidence ?? []) : (it.source ?? []).map((s) => s.ref ?? '')
            if (!texts.some((t) => t.includes(from))) {
              if (texts.some((t) => t.includes(to))) { logs.push(`${where}:${k}「${from.slice(0, 30)}…」已套過`); continue }
              problems.push(`${where}:${k} 的 from「${from.slice(0, 60)}」在${isEvidence ? '證據' : ' source[].ref '}裡找不到 —— 先讀正本再寫草稿`)
              continue
            }
            if (isEvidence) it.evidence = it.evidence.map((e) => e.split(from).join(to))
            else it.source = it.source.map((s) => (s.ref?.includes(from) ? { ...s, ref: s.ref.split(from).join(to) } : s))
          }
        }
      }
      if (it.status === 'done' && !it.doneRef) problems.push(`${where}:status done 卻沒有 doneRef(寫這一版的版號 ${version})`)
      if (it.status !== 'done') delete it.doneRef
    }
    for (const n of newItems) {
      const where = `${d.pkg} newItems ${n.id}`
      scanStrings({ ...n, verifiedAt: undefined }, where, problems)
      if (byId.has(n.id)) {
        // 已套過(沿用號)或撞號
        if (JSON.stringify(byId.get(n.id).rootCause) !== JSON.stringify(n.rootCause)) problems.push(`${where}:${n.id} 已存在而且不是同一項`)
        continue
      }
      const { verifiedAt: _ignored, ...item } = n
      doc.items.push(item); byId.set(item.id, item); markTouch(item.id, d.pkg)
      ;(item.source ?? []).forEach((s, i) => newQuotes.push({ pkg: d.pkg, label: `${d.pkg} newItems ${item.id} source[${i}]`, quote: s.quote, ref: s.ref }))
      if (item.quoteCoverage) coverageTouched.push({ it: item, where, rows: item.quoteCoverage.map((_, index) => index) })
      if (item.userHold) newQuotes.push({ pkg: d.pkg, label: `${d.pkg} newItems ${item.id} userHold`, quote: item.userHold.quote, ref: item.userHold.ref })
    }
    entries.forEach((x, i) => {
      scanStrings(x, `${d.pkg} dsChanges[${i}]`, problems)
      ledgerAdds.push({ pkg: d.pkg, index: i, section: x.section, entry: x.entry })
    })
    // 協調者判定不是任務的 user 訊息(BL-314 第 3 列;runApply 的未登記清單用);同 session 同原句不重加
    for (const mark of d.raw.nonTaskPrompts ?? []) {
      doc.nonTaskPrompts ??= []
      if (!doc.nonTaskPrompts.some((x) => x.session === mark.session && x.quote === mark.quote)) doc.nonTaskPrompts.push(mark)
    }
  }
  // 這次動到的覆蓋表列,理由要逐字引一段對應的原話(BL-314 規格核對 M2;正本那一半只管 2026-12-15 之後登記的原話,見 backlog.mjs coverageReasonProblems)
  for (const { it, where, rows } of coverageTouched) for (const p of coverageReasonProblems(it, rows, where)) problems.push(p)
  for (const [id] of touchedBy) {
    const it = byId.get(id)
    if (Array.isArray(it.evidence)) {
      const deduped = [...new Set(it.evidence)]
      if (deduped.length !== it.evidence.length) { logs.push(`${id}:證據去重 ${it.evidence.length} → ${deduped.length}`); it.evidence = deduped }
    }
    if (snapshot.get(id) !== JSON.stringify(it)) touched.add(id)
  }
  for (const id of touched) {
    const it = byId.get(id)
    if (OPEN.has(it.status) && it.verifiedAt !== verifiedAt) { logs.push(`${id}:verifiedAt ${it.verifiedAt ?? '(無)'} → ${verifiedAt}`); it.verifiedAt = verifiedAt }
  }

  // 帳本:逐條先判(指名哪一包哪一條),再合進最後一節
  const shortVersion = version
  for (const a of ledgerAdds) {
    const where = `${a.pkg} dsChanges[${a.index}](${a.section} ${entryLabel(a.entry)})`
    const notDone = (a.entry.backlog ?? []).filter((id) => byId.get(id)?.status !== 'done')
    for (const id of notDone) {
      const status = byId.get(id)?.status ?? '不存在'
      const onlyReason = a.section === 'noVisibleChange' && a.entry.paths === undefined && a.entry.exports === undefined && (a.entry.backlog ?? []).every((x) => notDone.includes(x))
      problems.push(`${where}:backlog 寫了 ${id},套用後正本是 ${status} —— 帳本的 backlog 只寫做完的編號(props-naming.md「解掉的待辦編號」)` +
        (onlyReason ? ';拿掉後這條只剩 reason,會被 public-surface / release-notes-coverage 擋(要寫 paths、exports 或 backlog)→ 改寫涵蓋的 paths / exports,或等做完那一版再登' : ''))
    }
    if (a.section !== 'errata') {
      const mini = { releases: { [shortVersion]: { changes: [], [a.section]: [a.entry] } } }
      for (const p of ledgerShapeProblems(mini)) problems.push(`${where}:${p.replace(/^releases\["[^"]+"\]\.\w+\[0\](?:\([^)]*\))?:?/, '')}`)
    }
  }
  const versions = Object.keys(ledger0.releases)
  const exists = Object.hasOwn(ledger0.releases, version)
  if (exists && versions.at(-1) !== version) { problems.push(`帳本 releases["${version}"] 不是最後一節 —— 合回工具只改最後一節`); return { problems, logs, idLog } }
  const section = exists ? structuredClone(ledger0.releases[version]) : {}
  for (const k of Object.keys(section)) if (!SECTIONS.includes(k)) problems.push(`帳本 releases["${version}"] 有不認得的段 ${k}`)
  const origin = new Map()
  for (const a of ledgerAdds) {
    const list = (section[a.section] ??= [])
    if (list.some((x) => isDeepStrictEqual(x, a.entry))) { logs.push(`${a.pkg} ${a.section} ${entryLabel(a.entry)}:帳本已有,略過`); continue }
    const key = a.entry.id ?? (a.section === 'errata' ? `supersedes:${a.entry.supersedes}` : null)
    const at = key ? list.findIndex((x) => (x.id ?? (a.section === 'errata' ? `supersedes:${x.supersedes}` : null)) === key) : -1
    if (at >= 0) { list[at] = a.entry; logs.push(`${a.pkg} ${a.section} ${key}:內容不同,以草稿取代`) } else list.push(a.entry)
    origin.set(a.entry, a.pkg)
  }
  for (const s of ['changes', 'added', 'updated', 'noVisibleChange']) section[s] ??= []
  const ordered = Object.fromEntries(SECTIONS.filter((s) => section[s] && (s !== 'errata' || section[s].length)).map((s) => [s, section[s]]))
  let newLedgerText
  try { newLedgerText = replaceLastRelease(ledgerText, version, ordered) } catch (error) { problems.push(`帳本:${error.message}`); return { problems, logs, idLog } }
  const ledger = JSON.parse(newLedgerText)

  // 目標缺口表的佔號
  let newCoverageText = coverageText
  if (coverageText) {
    const used = [...new Set(coverageText.match(/BL-NEW-\d+/g) ?? [])]
    const map = new Map()
    for (const ph of used) {
      const owners = drafts.filter((d) => d.idMap?.has(ph))
      if (owners.length > 1) problems.push(`${GOAL_COVERAGE_PATH}:佔號 ${ph} 在 ${owners.map((d) => d.pkg).join('、')} 都有 —— 分不出缺口指的是哪一項;草稿的佔號改成不重複`)
      else if (owners.length === 1) map.set(ph, owners[0].idMap.get(ph))
    }
    if (map.size) {
      const re = new RegExp(`(?<![\\w-])(${[...map.keys()].map((k) => k.replace(/-/g, '\\-')).join('|')})(?![\\w-])`, 'g')
      newCoverageText = coverageText.replace(re, (m) => map.get(m))
      if (!isDeepStrictEqual(JSON.parse(newCoverageText), replaceIds(coverage0, map))) problems.push(`${GOAL_COVERAGE_PATH}:換佔號後解析結果跟預期不同`)
      for (const [ph, id] of map) logs.push(`${GOAL_COVERAGE_PATH}:${ph} → ${id}`)
    }
  }
  const coverage = newCoverageText ? JSON.parse(newCoverageText) : null

  // 正式檢查同一套判定:只擋「套用前沒有、套用後才有」的問題
  const after = allProblems({ doc, ledger, ledgerText: newLedgerText, coverage, backlogSchema, coverageSchema, files })
  // 逐條判過的(帳本寫了未結的編號)不再由整份檢查重報一次
  const perEntryIds = new Set(problems.flatMap((p) => [...p.matchAll(/backlog 寫了 (BL-\d{3})/g)].map((m) => m[1])))
  const fresh = after.filter((p) => !before.has(p) && ![...perEntryIds].some((id) => p.includes(`寫 ${id} 已解掉`)))
  for (const p of fresh) {
    const who = new Set()
    for (const id of p.match(/BL-\d{3}/g) ?? []) for (const pkg of touchedBy.get(id) ?? []) who.add(pkg)
    const m = /releases\["([^"]+)"\]\.(\w+)\[(\d+)\]/.exec(p)
    if (m && m[1] === version) { const pkg = origin.get(ledger.releases[version][m[2]]?.[Number(m[3])]); if (pkg) who.add(pkg) }
    problems.push(`套用後才有的問題:${p}${who.size ? `(動到它的草稿:${[...who].join('、')})` : ''}`)
  }
  const carriedOver = after.filter((p) => before.has(p))
  const summary = `帳本 releases["${version}"]:${Object.entries(ordered).map(([s, l]) => `${s} ${l.length}`).join('、')}`
  return { problems: [...new Set(problems)], logs, idLog, touched, doc, ledgerText: newLedgerText, coverageText: newCoverageText, summary, carriedOver, newQuotes, nonTaskChanged: !isDeepStrictEqual(doc.nonTaskPrompts ?? [], itemsDoc.nonTaskPrompts ?? []) }
}

// ── 讀 repo ───────────────────────────────────────────────────────────────────
function trackedFileReaders(repo) {
  const r = git(repo, ['ls-files', '-z'])
  if (!r.ok) throw new InstrumentError(`git ls-files 失敗:${r.err.trim().slice(0, 160)}`)
  const cache = new Map()
  return new Map(r.out.split('\0').filter(Boolean).filter((p) => !p.startsWith('node_modules/')).map((p) => [p, () => {
    if (!cache.has(p)) { try { cache.set(p, readFileSync(join(repo, p), 'utf8')) } catch { cache.set(p, '') } }
    return cache.get(p)
  }]))
}
function repoInputs(repo) {
  return {
    itemsDoc: JSON.parse(readText(repo, ITEMS_PATH)),
    itemsText: readText(repo, ITEMS_PATH),
    ledgerText: readText(repo, LEDGER_PATH),
    coverageText: existsSync(join(repo, GOAL_COVERAGE_PATH)) ? readText(repo, GOAL_COVERAGE_PATH) : null,
    backlogSchema: JSON.parse(readText(repo, SCHEMA_PATH)),
    coverageSchema: JSON.parse(readText(repo, GOAL_COVERAGE_SCHEMA_PATH)),
    files: trackedFileReaders(repo),
  }
}
function defaultVerifiedAt(repo) {
  for (const ref of ['origin/main', 'HEAD']) {
    const r = git(repo, ['rev-parse', '--short=9', ref])
    if (r.ok) return { sha: r.out.trim(), ref }
  }
  throw new InstrumentError('找不到 origin/main 也找不到 HEAD')
}
const dsVersion = (repo) => JSON.parse(readText(repo, 'packages/design-system/package.json')).version

function printResult(res, { out, err }) {
  if (res.idLog?.length) { out('取號:'); for (const l of res.idLog) out(`  ${l}`) }
  for (const l of res.logs ?? []) out(`  ${l}`)
  if (res.problems.length) { for (const p of res.problems) err(`  ✗ ${p}`); return }
  out(`正本:動到 ${res.touched.size} 項(${[...res.touched].sort().join(' ')})`)
  out(res.summary)
  if (res.carriedOver.length) out(`套用前就有、套用後仍在的問題 ${res.carriedOver.length} 筆(不是這次套用造成;另行處理):\n    ${res.carriedOver.join('\n    ')}`)
}

// ── 本機檢查收據(BL-385(2))──────────────────────────────────────────────────
// 分包實作 / 規格核對「有列沒跑」(ci-steps-for-changes 列了瀏覽器閘與基準、包裡沒跑,PR #190 合回後才紅;BL-052 同族第二次)→
// 交件與合回都讀收據:缺、有紅、跑的時候工作樹不乾淨、跑的不是最後一個 commit(交件)/ 還沒合進來(合回)一律拒收。
// 收據由 scripts/gates/static/ci-steps-for-changes.mjs --run --receipt 寫(buildReceipt);形狀 = shared-drafts.schema.json $defs/localChecks(applyDrafts 已驗)。
export const RECEIPT_COMMAND = 'node scripts/gates/static/ci-steps-for-changes.mjs --base=<包基底> --run --receipt=<檔>'
/**
 * 核對者那一半(BL-385(2)「實作者與核對者的報告必附」;work-process.md:17「同一個 commit 有紀錄的引用、不重跑」)。
 * @param {object|undefined} rc  manifest 這一列的 reviewChecks
 * @param {object|undefined} lc  實作者草稿的 localChecks
 * @param {{ repo: string, baseDir: string }} opts
 * @returns {string[]} 問題(空 = 收)
 */
export function reviewChecksProblems(rc, lc, { repo, baseDir }) {
  if (rc == null) return ['manifest 這一列沒有 reviewChecks(核對者收據)—— 同一個 commit 引用實作者收據寫 { "reviewedHead": "<sha>" }(work-process.md:17);核對者自己有跑就再加 "receipt": "<收據檔>"']
  if (typeof rc !== 'object' || Array.isArray(rc) || !/^[0-9a-f]{40}$/.test(rc.reviewedHead ?? '') || Object.keys(rc).some((k) => !['reviewedHead', 'receipt'].includes(k))) return ['reviewChecks 形狀不對(只有 reviewedHead(完整 SHA)與選填的 receipt)']
  const short = (sha) => String(sha).slice(0, 8)
  if (rc.receipt == null) {
    return rc.reviewedHead === lc?.head ? [] : [`核對者看的是 ${short(rc.reviewedHead)},實作者收據跑在 ${short(lc?.head ?? '(沒有)')}:不是同一個 commit 不能引用(work-process.md:17)—— 核對者在那個 commit 跑收據,寫進 receipt`]
  }
  let own
  try { own = JSON.parse(readFileSync(resolve(baseDir, String(rc.receipt)), 'utf8')) } catch (e) { return [`讀不到核對者收據 ${rc.receipt}:${e.message}`] }
  const problems = localChecksProblems(own, { repo, mode: 'apply' }).map((p) => `核對者收據 ${rc.receipt}:${p}`)
  if (own?.head !== rc.reviewedHead) problems.push(`核對者收據跑在 ${short(own?.head)},reviewedHead 寫 ${short(rc.reviewedHead)}—— 兩者要是同一個 commit`)
  else if (lc?.head && !git(repo, ['merge-base', '--is-ancestor', lc.head, own.head]).ok) problems.push(`核對者收據跑在 ${short(own.head)},早於(或不在)實作者收據的 ${short(lc.head)} 之後 —— 在實作者最後一個 commit 或之後重跑`)
  return problems
}

/**
 * @param {object|undefined} lc  草稿的 localChecks
 * @param {{ repo: string, mode: 'check-draft'|'apply' }} opts
 * @returns {string[]} 問題(空 = 收)
 */
export function localChecksProblems(lc, { repo, mode }) {
  if (lc == null) return [`沒有 localChecks(本機檢查收據)—— 在這一包最後一個 commit、乾淨的工作樹跑 ${RECEIPT_COMMAND},把寫出的 JSON 原樣放進草稿的 localChecks`]
  if (typeof lc !== 'object' || !/^[0-9a-f]{40}$/.test(lc.head ?? '') || !/^[0-9a-f]{40}$/.test(lc.base ?? '')) return ['localChecks 形狀不對(要 ci-steps-for-changes --receipt 寫出的 JSON 原樣;head / base 是完整 SHA)']
  const problems = []
  const short = (sha) => String(sha).slice(0, 8)
  if (lc.fails !== 0 || lc.exitCode !== 0) problems.push(`本機檢查有紅:fails=${lc.fails}、exitCode=${lc.exitCode}${lc.failed?.length ? `(${lc.failed.join(';')})` : ''}—— 修到 0 再交`)
  if (lc.dirty) problems.push('收據是在工作樹有未提交改動時跑的(dirty: true)—— 驗的不是任何一個 commit;commit 之後在乾淨的工作樹重跑')
  const exists = (sha) => git(repo, ['cat-file', '-e', `${sha}^{commit}`]).ok
  if (!exists(lc.head)) return [...problems, `收據的 head ${short(lc.head)} 在這個 repo 找不到`]
  if (!exists(lc.base)) return [...problems, `收據的 base ${short(lc.base)} 在這個 repo 找不到`]
  if (!git(repo, ['merge-base', '--is-ancestor', lc.base, lc.head]).ok) problems.push(`收據的 base ${short(lc.base)} 不是 head ${short(lc.head)} 的祖先(--base 要寫這一包的基底)`)
  const here = git(repo, ['rev-parse', 'HEAD']).out.trim()
  if (mode === 'check-draft' && lc.head !== here) problems.push(`收據跑在 ${short(lc.head)},這個工作樹的 HEAD 是 ${short(here)}(之後又 commit 了)—— 在最後一個 commit 重跑`)
  if (mode === 'apply' && !git(repo, ['merge-base', '--is-ancestor', lc.head, 'HEAD']).ok) problems.push(`收據的 head ${short(lc.head)} 還沒合進這一條(HEAD ${short(here)})—— 先合回那一包,或收據跑的不是合進來的那個 commit`)
  return problems
}

/**
 * 新登記的原話對本機對話紀錄(BL-314 (1)「原話進正本」;README 第 11 條;對法 = scripts/lib/user-prompt-quotes.mjs)。
 * 純函式,吃 verifyQuotesAgainstTranscripts 的結果;waivers = Map<包名, 理由>(manifest drafts[].quotesUnverified)。
 *   對到 user 本人送出的訊息 → 過(印出對到哪一份、哪個時間);
 *   只在轉述訊息(跨 session / 代理)裡逐字對到 → ref 要寫明「轉述」才過(登記成 user 親口說的 = 升格,M36(a));
 *   ref 指名的 session 紀錄讀得到、裡面沒有逐字 → 紅,不准豁免(原話被改過字、刪節,或根本不是 user 說的);
 *   量不到(紀錄不在本機)→ 那份草稿在 manifest 寫 quotesUnverified 理由才放行、照印,否則紅(沒對過不是對過)。
 */
export function quoteProvenanceProblems(newQuotes, verification, { waivers = new Map() } = {}) {
  const problems = []
  const logs = []
  const pkgOf = new Map(newQuotes.map((q) => [q.label, q.pkg]))
  const refOf = new Map(newQuotes.map((q) => [q.label, q.ref ?? '']))
  const short = (file) => String(file).split('/').pop()
  for (const v of verification.verified) logs.push(`原話對過對話紀錄:${v.label} ✓ ${short(v.file)} ${v.at}`)
  for (const v of verification.relayed) {
    if (/轉述/.test(refOf.get(v.label))) logs.push(`原話對過轉述訊息:${v.label} ✓ ${short(v.file)} ${v.at}(ref 已寫明轉述)`)
    else problems.push(`${v.label}:這段字在對話紀錄裡只出現在轉進來的訊息(跨 session / 代理,${short(v.file)} ${v.at}),不是 user 在這個 session 親口打的 —— ref 寫明「轉述」與轉述來源,不得登記成 user 親口說的(M36(a))`)
  }
  for (const v of verification.missing) problems.push(`${v.label}:ref 指名的對話紀錄(${v.files.map(short).join('、')})裡沒有任何一則訊息逐字含這段字${quoteKey(v.quote ?? '').length < QUOTE_MIN_CHARS ? `(不到 ${QUOTE_MIN_CHARS} 字的原話要整則訊息相等才算 —— 短句會是很多則長訊息的子字串)` : ''} —— 原話要從 user 的訊息逐字複製(不改字、不刪節、不加註),不是摘要(README 第 11 條;BL-314)`)
  for (const v of verification.unmeasured) {
    const pkg = pkgOf.get(v.label)
    if (waivers.has(pkg)) logs.push(`原話沒對過對話紀錄:${v.label}(${v.why});${pkg} quotesUnverified:${waivers.get(pkg)}`)
    else problems.push(`${v.label}:原話沒對過對話紀錄(${v.why})—— ref 寫上 user 說這句話的 session 編號、或 --transcript=<對話紀錄.jsonl> 給那一份;紀錄不在本機(雲端 / 別台 / 下游轉述)就在 manifest 這份草稿寫 quotesUnverified: "<理由>"(照印)`)
  }
  for (const u of verification.unreadable) problems.push(`對話紀錄 ${u.file} 讀不到:${u.error}(儀器失效,不是通過)`)
  return { problems, logs }
}

/**
 * user 說過的話沒進任何一項(BL-314 第 3 列「確保所有任務的目標都有涵括我的原話」;規格核對 2026-12-15 M1):
 * manifest.sessions 指名的每一個 session,找本機對話紀錄(--transcript= 另給的也算,檔名以 session 編號起頭),
 * 逐則取 user 本人的訊息,沒登記進正本任何 source / userHold、也沒標 nonTaskPrompts 的 → 紅並列出全句(不判不收)。
 * 紀錄不在本機 → 那一個 session 寫 quotesUnverified 理由才放行、照印。sessions = ['<編號>' | { session, quotesUnverified }]。
 */
export function sessionPromptProblems(sessions, doc, { transcripts = [], roots = defaultTranscriptRoots() } = {}) {
  const problems = []
  const logs = []
  for (const entry of sessions) {
    const id = (typeof entry === 'string' ? entry : entry.session).toLowerCase()
    const waiver = typeof entry === 'string' ? null : entry.quotesUnverified
    const files = [...new Set([...findSessionTranscripts([id], roots), ...transcripts.filter((f) => f.split('/').pop().toLowerCase().startsWith(id))])]
    if (!files.length) {
      if (waiver) logs.push(`session ${id} 的對話紀錄不在本機,沒逐則比對 user 訊息;quotesUnverified:${waiver}`)
      else problems.push(`session ${id}:本機找不到這個 session 的對話紀錄 —— 沒比對過不是都登記了;--transcript=<對話紀錄.jsonl> 給那一份,或紀錄真的不在本機(雲端 / 別台)就在 manifest.sessions 寫 { "session": "${id}", "quotesUnverified": "<理由>" }(照印)`)
      continue
    }
    const prompts = []
    for (const file of files) {
      try { prompts.push(...humanPromptsOfTranscript(readFileSync(file, 'utf8'))) } catch (e) { problems.push(`session ${id}:讀不到對話紀錄 ${file}(${e.message})—— 讀不到不是沒說過`) }
    }
    const unjudged = unjudgedPrompts(prompts, doc)
    logs.push(`session ${id}:user 訊息 ${prompts.filter((p) => p.kind === 'user').length} 則逐則比對正本(${files.map((f) => f.split('/').pop()).join('、')}),沒登記也沒標非任務 ${unjudged.length} 則`)
    for (const u of unjudged) {
      const text = u.text.replace(/\s*\n\s*/g, '⏎')
      problems.push(`session ${id} ${u.at}:user 說的這則沒登記進任何一項、也沒標非任務 —— 「${text.length > 300 ? `${text.slice(0, 300)}…(共 ${text.length} 字)` : text}」;跟任務有關 → 草稿 sourceAdd / newItems 登記進該項的 source(ref 寫 session ${id});無關 → 草稿 nonTaskPrompts 寫 { session, quote(逐字,可取其中一段、至少 8 字), reason }`)
    }
  }
  return { problems, logs }
}

// ── (f) 實作者搬動已落地的錨點(BL-NEW-1)────────────────────────────────────────────────────────────────
// pre-commit 跑治理全圖(governance-build-graph.mjs precommit → checkAll),backlog 那一段讀工作樹的 items.json:
// 實作者把 user 項已落地的錨點搬到別的檔(0.1.0-beta.166 BL-496:AGENTS.md 1.5 → standard-release/SKILL.md),只交草稿過不了 commit。
// 兩條路擇判定不變弱的那條:不放寬檢查(錨點對不到照擋),而是讓實作者把自己草稿裡的落地處(landed:只有 at / anchor 兩欄)
// 套進工作樹的 items.json —— 只套「正本與草稿同一列(同一段)都是 landed」的 landed 陣列,其餘欄位(狀態、理由、去處、核對判定…)
// 一律不動、仍只交草稿,合回時整張取代結果相同。套之前先驗:套完後新的落地處要驗得過(檔在 repo 追蹤、行號在檔內、錨點在檔裡),
// 驗不過(錨點真的被刪、新檔沒 git add、行號錯)→ 一個字都不寫。

/**
 * 草稿 quoteCoverage 裡要搬的落地處(純函式)。逐項比正本同一列:同 source、同句,正本與草稿都是 landed → landed 換成草稿的;
 * 都是 split、段數相同 → 逐段同樣判。回 { doc(套好的副本), changes: [{ id, unit, from, to }], left: [{ id, unit, why }] }。
 */
export function landingUpdates(itemsDoc, draftRaw) {
  const doc = structuredClone(itemsDoc)
  const byId = new Map(doc.items.map((it) => [it.id, it]))
  const changes = []
  const left = []
  const sameLanded = (a, b) => isDeepStrictEqual((a ?? []).map(({ at, anchor }) => ({ at, anchor })), (b ?? []).map(({ at, anchor }) => ({ at, anchor })))
  const consider = (id, unit, current, wanted) => {
    if (sameLanded(current.landed, wanted.landed)) return
    if (current.state !== 'landed' || wanted.state !== 'landed') { left.push({ id, unit, why: `狀態 ${current.state} → ${wanted.state}(不是搬已落地的錨點,只交草稿)` }); return }
    changes.push({ id, unit, from: current.landed, to: wanted.landed.map(({ at, anchor }) => ({ at, anchor })) })
    current.landed = wanted.landed.map(({ at, anchor }) => ({ at, anchor }))
  }
  for (const update of draftRaw.backlog ?? []) {
    if (!Array.isArray(update.quoteCoverage)) continue
    const item = byId.get(update.id)
    if (!item?.quoteCoverage) continue
    update.quoteCoverage.forEach((wanted, index) => {
      const current = item.quoteCoverage[index]
      const unit = `第 ${index + 1} 列`
      if (!current || current.source !== wanted.source || current.sentence !== wanted.sentence) { left.push({ id: item.id, unit, why: '正本沒有同一句的這一列(列數或句子不同,只交草稿)' }); return }
      if (current.state === 'split' && wanted.state === 'split') {
        if ((current.parts ?? []).length !== (wanted.parts ?? []).length) { left.push({ id: item.id, unit, why: '分段數不同(只交草稿)' }); return }
        current.parts.forEach((part, partIndex) => {
          const want = wanted.parts[partIndex]
          if (part.text !== want.text) { left.push({ id: item.id, unit: `${unit}第 ${partIndex + 1} 段`, why: '分段文字不同(只交草稿)' }); return }
          consider(item.id, `${unit}第 ${partIndex + 1} 段`, part, want)
        })
      } else consider(item.id, unit, current, wanted)
    })
  }
  return { doc, changes, left }
}

/** --apply-landing <草稿>:把草稿裡搬過的落地處套進工作樹的 items.json(只動 landed 的 at / anchor);套完驗不過就不寫。 */
export function runApplyLanding({ repo = ROOT, file, generate = true, out = console.log, err = console.error }) {
  let raw
  try { raw = JSON.parse(readFileSync(resolve(file), 'utf8')) } catch (e) { err(`讀不到草稿 ${file}:${e.message}`); return 2 }
  const itemsText = readText(repo, ITEMS_PATH)
  const itemsDoc = JSON.parse(itemsText)
  if (JSON.stringify(itemsDoc, null, 2) + '\n' !== itemsText) { err(`${ITEMS_PATH} 不是合回工具的排版(JSON 兩格縮排 + 結尾換行),不動它 —— 先查是誰手改了`); return 2 }
  const shape = draftShapeProblems(raw, file, { byId: new Map(itemsDoc.items.map((it) => [it.id, it])) })
  if (shape.length) { for (const p of shape) err(`  ✗ ${p}`); err('草稿形狀不合,沒有套'); return 1 }
  const { doc, changes, left } = landingUpdates(itemsDoc, raw)
  out(`=== 草稿裡搬過的落地處套進 ${ITEMS_PATH}(${file};只動 landed 的 at / anchor)===`)
  for (const l of left) out(`  · 不套 ${l.id} ${l.unit}:${l.why}`)
  if (!changes.length) { out('草稿沒有要搬的已落地錨點,沒有寫檔'); return 0 }
  const files = trackedFileReaders(repo)
  const before = new Set(quoteCoverageProblems(itemsDoc, files))
  const changedIds = new Set(changes.map((c) => c.id))
  const newPaths = [...new Set(changes.flatMap((c) => c.to.map((l) => l.at.split(':')[0])))]
  const bad = quoteCoverageProblems(doc, files).filter((p) => changedIds.has(p.split(':')[0]) && (!before.has(p) || newPaths.some((path) => p.includes(` ${path} `) || p.includes(` ${path}:`))))
  for (const c of changes) out(`  ${c.id} ${c.unit}:${c.from.map((l) => l.at).join('、')} → ${c.to.map((l) => `${l.at}「${l.anchor}」`).join('、')}`)
  if (bad.length) {
    for (const p of bad) err(`  ✗ ${p}`)
    err(`套完驗不過 ${bad.length} 項,沒有寫檔 —— 錨點真的被刪了就不是搬,照 README 第 11 條改狀態(交草稿、由協調者合回);新檔要先 git add(落地處只認 repo 追蹤的檔)`)
    return 1
  }
  writeFileSync(join(repo, ITEMS_PATH), JSON.stringify(doc, null, 2) + '\n')
  if (generate) {
    const r = spawnSync(process.execPath, ['scripts/generators/backlog.mjs', '--generate'], { cwd: repo, encoding: 'utf8' })
    if (r.status !== 0) { err(r.stdout.trim()); err(r.stderr.trim()); err(`backlog.mjs --generate 結束碼 ${r.status}`); return 1 }
  }
  out(`已寫入 ${ITEMS_PATH}(${changes.length} 處落地處)—— 連同搬到的檔一起 commit;草稿照交(合回時整張取代,結果相同)`)
  return 0
}

export function runCheckDraft({ repo = ROOT, file, pkg, transcripts = [], transcriptRoots = undefined, out = console.log, err = console.error }) {
  let raw
  try { raw = JSON.parse(readFileSync(resolve(file), 'utf8')) } catch (e) { err(`讀不到草稿 ${file}:${e.message}`); return 2 }
  const inputs = repoInputs(repo)
  const version = dsVersion(repo)
  const { sha } = defaultVerifiedAt(repo)
  const res = applyDrafts({ version, drafts: [{ pkg: pkg ?? file, raw }], ...inputs, verifiedAt: sha })
  for (const p of localChecksProblems(raw.localChecks, { repo, mode: 'check-draft' })) res.problems.push(`${pkg ?? file} localChecks:${p}`)
  out(`=== 共用檔草稿交件檢查(${file};對 ${version} 試套,不寫檔)===`)
  printResult(res, { out, err })
  // 新登記的原話:實作者手上通常沒有 user 的對話紀錄,這裡只印對照結果、不擋;合回(--apply)時協調者那一關才擋(BL-314 (1))
  if (res.newQuotes?.length) {
    const v = verifyQuotesAgainstTranscripts(res.newQuotes, { transcripts, ...(transcriptRoots ? { roots: transcriptRoots } : {}) })
    const q = quoteProvenanceProblems(res.newQuotes, v)
    for (const line of [...q.logs, ...q.problems]) out(`  ℹ 原話(合回時擋):${line}`)
  }
  if (res.problems.length) { err(`草稿 FAIL:${res.problems.length} 項(形狀:${DRAFT_SCHEMA_PATH})`); return 1 }
  out('草稿 PASS')
  return 0
}

export async function runApply({ repo = ROOT, manifestPath, dryRun = false, generate = true, verifiedAt = null, messageFile = null, transcripts = [], transcriptRoots = undefined, out = console.log, err = console.error }) {
  let manifest
  try { manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) } catch (e) { err(`讀不到 manifest ${manifestPath}:${e.message}`); return 2 }
  const mProblems = []
  for (const k of Object.keys(manifest)) if (!['$comment', 'version', 'drafts', 'sessions'].includes(k)) mProblems.push(`manifest:不認得的欄位「${k}」(只有 version、drafts、sessions)`)
  // sessions:這一版 user 說過話的 session(BL-314 第 3 列);不寫 = 沒比對,不是都登記了 → 用法錯
  if (!Array.isArray(manifest.sessions) || !manifest.sessions.length) mProblems.push('manifest.sessions 要列這一版 user 說過話的 session 編號(8 碼起頭;紀錄不在本機寫 { session, quotesUnverified: "<理由>" })—— 合回時逐則比對 user 訊息有沒有登記(BL-314)')
  else for (const [i, s] of manifest.sessions.entries()) {
    const ok = typeof s === 'string' ? /^[0-9a-f]{8}/i.test(s)
      : (s && typeof s === 'object' && Object.keys(s).every((k) => ['session', 'quotesUnverified'].includes(k)) && /^[0-9a-f]{8}/i.test(s.session ?? '') && typeof s.quotesUnverified === 'string' && s.quotesUnverified.trim().length >= 6)
    if (!ok) mProblems.push(`manifest.sessions[${i}]:要是 session 編號(8 碼起頭),或 { session, quotesUnverified: "<理由,至少 6 個字>" }`)
  }
  if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/.test(manifest.version || '')) mProblems.push('manifest.version 不是版號')
  if (!Array.isArray(manifest.drafts)) mProblems.push('manifest.drafts 要是陣列')
  for (const [i, d] of (manifest.drafts ?? []).entries()) {
    for (const k of Object.keys(d)) if (!['pkg', 'path', 'pending', 'localChecksWaiver', 'reviewChecks', 'quotesUnverified'].includes(k)) mProblems.push(`manifest.drafts[${i}]:不認得的欄位「${k}」(只有 pkg、path、pending、localChecksWaiver、reviewChecks、quotesUnverified)`)
    if ('localChecksWaiver' in d && (typeof d.localChecksWaiver !== 'string' || d.localChecksWaiver.trim().length < 6)) mProblems.push(`manifest.drafts[${i}](${d.pkg}):localChecksWaiver 要寫理由(至少 6 個字)`)
    if ('quotesUnverified' in d && (typeof d.quotesUnverified !== 'string' || d.quotesUnverified.trim().length < 6)) mProblems.push(`manifest.drafts[${i}](${d.pkg}):quotesUnverified 要寫理由(至少 6 個字;為什麼對話紀錄不在本機)`)
    if (typeof d.pkg !== 'string' || !d.pkg) mProblems.push(`manifest.drafts[${i}]:沒有 pkg`)
    if (!d.pending && typeof d.path !== 'string') mProblems.push(`manifest.drafts[${i}](${d.pkg}):沒有 path`)
  }
  if (mProblems.length) { for (const p of mProblems) err(`  ✗ ${p}`); return 2 }
  const baseDir = dirname(manifestPath)
  const drafts = []
  for (const d of manifest.drafts.filter((x) => !x.pending)) {
    try { drafts.push({ pkg: d.pkg, raw: JSON.parse(readFileSync(resolve(baseDir, d.path), 'utf8')), waiver: d.localChecksWaiver ?? null, review: d.reviewChecks }) } catch (e) { err(`  ✗ ${d.pkg}:讀不到草稿 ${d.path}:${e.message}`); return 2 }
  }
  const inputs = repoInputs(repo)
  const va = verifiedAt ? { sha: verifiedAt, ref: '--verified-at' } : defaultVerifiedAt(repo)
  if (!/^[0-9a-f]{7,40}$/.test(va.sha)) { err(`verifiedAt「${va.sha}」不是 commit 短碼`); return 2 }
  const res = applyDrafts({ version: manifest.version, drafts, ...inputs, verifiedAt: va.sha })
  out(`=== 合回點套共用檔草稿(版本 ${manifest.version};verifiedAt = ${va.sha}(${va.ref});${drafts.length} 份)===`)
  for (const d of manifest.drafts.filter((x) => x.pending)) out(`待補 ${d.pkg}:${d.pending}(這一列沒有套)`)
  for (const d of drafts) {
    if (d.waiver) { out(`不驗本機檢查收據 ${d.pkg}:${d.waiver}`); continue }
    for (const p of localChecksProblems(d.raw.localChecks, { repo, mode: 'apply' })) res.problems.push(`${d.pkg} localChecks:${p}`)
    for (const p of reviewChecksProblems(d.review, d.raw.localChecks, { repo, baseDir })) res.problems.push(`${d.pkg} reviewChecks:${p}`)
  }
  // 新登記的原話對本機對話紀錄(BL-314 (1)):協調者手上有 user 的對話紀錄,這一關擋;quotesUnverified 只豁免「量不到」
  if (res.newQuotes?.length) {
    const waivers = new Map(manifest.drafts.filter((x) => x.quotesUnverified).map((x) => [x.pkg, x.quotesUnverified]))
    const v = verifyQuotesAgainstTranscripts(res.newQuotes, { transcripts, ...(transcriptRoots ? { roots: transcriptRoots } : {}) })
    const q = quoteProvenanceProblems(res.newQuotes, v, { waivers })
    res.logs.push(...q.logs)
    res.problems.push(...q.problems)
  }
  // user 說過的話有沒有都判過(登記進某一項,或標非任務):manifest.sessions 逐則比對(BL-314 第 3 列;不判不收)
  {
    const s = sessionPromptProblems(manifest.sessions, res.doc, { transcripts, ...(transcriptRoots ? { roots: transcriptRoots } : {}) })
    res.logs.push(...s.logs)
    res.problems.push(...s.problems)
  }
  printResult(res, { out, err })
  if (!res.problems.length && messageFile) {
    const { checkPendingMessage } = await import('./backlog-reconcile.mjs')
    const message = readFileSync(resolve(messageFile), 'utf8')
    let errors, label
    try { ({ errors, label } = await checkPendingMessage({ repo, message, headItems: new Map(res.doc.items.map((i) => [i.id, i])) })) } catch (e) { err(`  ✗ --message:${e.message}`); return 2 }
    for (const e of errors) res.problems.push(`合回 commit 說明(${messageFile}):${e}`)
    if (errors.length) for (const e of errors) err(`  ✗ 合回 commit 說明:${e}`)
    else out(`合回 commit 說明:接在 ${label} 之後、對套用後的正本,backlog-reconcile 整套判定綠`)
  }
  if (res.problems.length) { err(`套用 FAIL:${res.problems.length} 項 —— 一個檔都沒寫`); return 1 }
  if (dryRun) { out('--dry-run:沒有寫檔'); return 0 }
  writeFileSync(join(repo, ITEMS_PATH), JSON.stringify(res.doc, null, 2) + '\n')
  writeFileSync(join(repo, LEDGER_PATH), res.ledgerText)
  if (res.coverageText !== inputs.coverageText) writeFileSync(join(repo, GOAL_COVERAGE_PATH), res.coverageText)
  if (generate) {
    const r = spawnSync(process.execPath, ['scripts/generators/backlog.mjs', '--generate'], { cwd: repo, encoding: 'utf8' })
    out(r.stdout.trim()); if (r.stderr.trim()) err(r.stderr.trim())
    if (r.status !== 0) { err(`backlog.mjs --generate 結束碼 ${r.status}`); return 1 }
  }
  out(`已寫入 ${ITEMS_PATH}、${LEDGER_PATH}${res.coverageText !== inputs.coverageText ? `、${GOAL_COVERAGE_PATH}` : ''}${generate ? '、user-view.md' : ''}`)
  return 0
}

export function runFormatLedger({ repo = ROOT, base = 'HEAD', out = console.log, err = console.error }) {
  const text = readText(repo, LEDGER_PATH)
  const baseRaw = git(repo, ['show', `${base}:${LEDGER_PATH}`])
  if (!baseRaw.ok) { err(`讀不到 ${base}:${LEDGER_PATH}`); return 2 }
  let fixed
  try { fixed = formatLedgerText(text, baseRaw.out) } catch (e) { err(`帳本重排 FAIL:${e.message}`); return 1 }
  if (fixed === text) { out('帳本排版已是共用寫回函式的輸出,沒有改'); return 0 }
  writeFileSync(join(repo, LEDGER_PATH), fixed)
  out(`帳本已重排:最後一節以外取回 ${base} 的原文,最後一節照共用排版(${text.split('\n').length} → ${fixed.split('\n').length} 行)`)
  return 0
}

// ── (b) 解衝突:非生成檔整份取一邊 ────────────────────────────────────────────
/**
 * 衝突標記檔(merge.conflictStyle=merge)每一塊都取同一邊,回傳文字。標記不成對 → 丟 InstrumentError。純函式。
 */
export function pickSide(merged, side) {
  const lines = merged.split(/(?<=\n)/)
  let state = 'normal'
  let out = ''
  for (const line of lines) {
    const body = line.replace(/\r?\n$/, '')
    if (state === 'normal' && /^<{7}(?: |$)/.test(body)) { state = 'ours'; continue }
    if (state === 'ours' && /^={7}$/.test(body)) { state = 'theirs'; continue }
    if (state === 'theirs' && /^>{7}(?: |$)/.test(body)) { state = 'normal'; continue }
    if (state === 'normal' || state === side) out += line
  }
  if (state !== 'normal') throw new InstrumentError('衝突標記不成對')
  return out
}

/**
 * 純判定。conflicts = [{ path, ours, theirs, merged, actual }](文字;actual = 解完的那一份,刪除 = null)。
 * 整份等於某一邊、而「每一塊都取那一邊」的結果跟那一邊不同(= 另一邊在衝突塊以外還有 git 自動併進來的改動)→ 違規。
 * isGenerated(path) 為真的(build graph 宣告的生成檔)不判;沒有衝突標記的(二進位、無法逐塊解)不判。
 */
export function wholeSideTakes({ conflicts, isGenerated }) {
  const violations = []
  const skipped = []
  for (const c of conflicts) {
    // side 由呼叫端用物件 id 先判好(不用讀內容);沒給就比文字
    const side = c.side !== undefined ? c.side
      : c.actual == null || c.ours == null || c.theirs == null ? null : c.actual === c.ours ? 'ours' : c.actual === c.theirs ? 'theirs' : null
    if (!side) continue
    if (isGenerated(c.path)) { skipped.push({ path: c.path, why: 'build graph 宣告的生成檔(取一邊後 governance:generate 重生)' }); continue }
    if (!/^<{7}(?: |$)/m.test(c.merged)) { skipped.push({ path: c.path, why: '沒有衝突標記(二進位等,無法逐塊解)' }); continue }
    const blockwise = pickSide(c.merged, side)
    if (blockwise === c.actual) continue
    const a = blockwise.split('\n')
    const b = c.actual.split('\n')
    let line = 0
    while (line < a.length && a[line] === b[line]) line++
    violations.push({ path: c.path, side, stage: side === 'ours' ? ':2' : ':3', firstLostLine: line + 1 })
  }
  return { violations, skipped }
}

function mergeTreeConflicts(repo, p1, p2) {
  const r = git(repo, ['-c', 'merge.conflictStyle=merge', 'merge-tree', '--write-tree', '--no-messages', '-z', p1, p2])
  if (r.status !== 0 && r.status !== 1) throw new InstrumentError(`git merge-tree ${p1.slice(0, 8)} ${p2.slice(0, 8)} 失敗:${r.err.trim().slice(0, 160)}`)
  const parts = r.out.split('\0')
  const tree = parts[0]
  const stages = new Map()
  for (const rec of parts.slice(1)) {
    const m = /^(\d+) ([0-9a-f]+) ([123])\t(.+)$/s.exec(rec)
    if (!m) continue
    if (!stages.has(m[4])) stages.set(m[4], {})
    stages.get(m[4])[m[3]] = m[2]
  }
  return { tree, stages }
}
const blob = (repo, spec) => { const r = git(repo, ['cat-file', 'blob', spec]); return r.ok ? r.out : null }
const lazy = (load) => { let v; let done = false; return () => { if (!done) { v = load(); done = true } return v } }

/** 一個 merge 的衝突檔(git merge-tree 重算)。actualOids = Map<path, 解完那一份的物件 id>;內容只在整份等於某一邊時才讀。 */
function conflictsOf(repo, p1, p2, actualOidsOf) {
  const { tree, stages } = mergeTreeConflicts(repo, p1, p2)
  const both = [...stages].filter(([, s]) => s[2] && s[3]) // 一邊刪除 / 改名衝突:不是「整份取用蓋掉逐塊」這一型
  const actualOids = both.length ? actualOidsOf(both.map(([path]) => path)) : new Map()
  return both.map(([path, s]) => {
    const oid = actualOids.get(path) ?? null
    const ours = lazy(() => blob(repo, s[2]))
    const theirs = lazy(() => blob(repo, s[3]))
    const merged = lazy(() => blob(repo, `${tree}:${path}`) ?? '')
    const actual = lazy(() => (oid ? blob(repo, oid) : null))
    return { path, side: oid === s[2] ? 'ours' : oid === s[3] ? 'theirs' : null, get ours() { return ours() }, get theirs() { return theirs() }, get merged() { return merged() }, get actual() { return actual() } }
  })
}
function treeOids(repo, rev, paths) {
  const r = git(repo, ['ls-tree', '-z', rev, '--', ...paths])
  if (!r.ok) throw new InstrumentError(`git ls-tree ${rev.slice(0, 8)} 失敗:${r.err.trim().slice(0, 160)}`)
  return new Map(r.out.split('\0').filter(Boolean).map((rec) => { const m = /^\d+ \w+ ([0-9a-f]+)\t(.+)$/s.exec(rec); return m ? [m[2], m[1]] : null }).filter(Boolean))
}
function indexOids(repo, paths) {
  const r = git(repo, ['ls-files', '-s', '-z', '--', ...paths])
  if (!r.ok) throw new InstrumentError(`git ls-files -s 失敗:${r.err.trim().slice(0, 160)}`)
  return new Map(r.out.split('\0').filter(Boolean).map((rec) => { const m = /^\d+ ([0-9a-f]+) 0\t(.+)$/s.exec(rec); return m ? [m[2], m[1]] : null }).filter(Boolean))
}

async function generatedPredicate(repo) {
  // 只要宣告的 outputs:語意定義那一層就有(含 outputResolvers 展開),不跑 protected-root 分類的全 repo 驗證(那一層本機 37 秒、這裡用不到)
  const { loadGovernanceBuildGraphSemanticDefinition, pathMatches } = await import('./governance-build-graph.mjs')
  const outputs = loadGovernanceBuildGraphSemanticDefinition({ repoRoot: repo }).stages.flatMap((s) => s.outputs)
  if (!outputs.length) throw new InstrumentError('build graph 沒有任何宣告的生成檔 —— 讀錯檔了')
  return (path) => outputs.some((o) => pathMatches(path, o))
}

export async function runResolutions({ repo = ROOT, spec = 'auto', env = process.env, isGenerated = null, out = console.log, err = console.error }) {
  try {
    const gen = isGenerated ?? await generatedPredicate(repo)
    const merges = []
    if (spec === '--staged') {
      const mh = git(repo, ['rev-parse', '-q', '--verify', 'MERGE_HEAD'])
      if (!mh.ok) throw new InstrumentError('沒有進行中的合併(MERGE_HEAD 不在)—— 解完衝突、git commit 之前跑')
      const head = git(repo, ['rev-parse', 'HEAD']).out.trim()
      merges.push({ label: '進行中的合併(index)', p1: head, p2: mh.out.trim(), actualOidsOf: (paths) => indexOids(repo, paths) })
    } else {
      let range
      if (spec === 'auto') {
        let resolveBase
        try { ({ resolveBase } = await import('./story-layer-drift-invariant.mjs')) } catch (e) { throw new InstrumentError(`載入 resolveBase 失敗:${String(e.message).split('\n')[0]}`) }
        let found
        try { found = resolveBase(repo, [], env) } catch (e) { throw new InstrumentError(`找不到 base:${e.message}`) }
        range = `${found.mergeBase}..HEAD`
      } else {
        if (!/^[^.]+\.\.[^.]*$/.test(spec)) throw new InstrumentError(`要給 auto、--staged 或 <base>..<head>,收到「${spec}」`)
        range = spec
      }
      const r = git(repo, ['rev-list', '--merges', '--parents', range])
      if (!r.ok) throw new InstrumentError(`git rev-list ${range} 失敗:${r.err.trim().slice(0, 160)}`)
      for (const line of r.out.trim().split('\n').filter(Boolean)) {
        const [m, p1, p2] = line.split(' ')
        merges.push({ label: m.slice(0, 8), p1, p2, actualOidsOf: (paths) => treeOids(repo, m, paths) })
      }
      out(`=== 合回解衝突檢查(${range};${merges.length} 個 merge commit)===`)
    }
    let bad = 0
    let conflicted = 0
    for (const m of merges) {
      const conflicts = conflictsOf(repo, m.p1, m.p2, m.actualOidsOf)
      conflicted += conflicts.length
      const { violations, skipped } = wholeSideTakes({ conflicts, isGenerated: gen })
      for (const s of skipped) out(`  · ${m.label} ${s.path}:整份取一邊,${s.why}`)
      for (const v of violations) {
        bad++
        err(`  ✗ ${m.label} ${v.path}:衝突整份取 ${v.stage}(${v.side === 'ours' ? '第一個 parent' : '被合進來的那一邊'}),另一邊沒衝突、git 已自動併進來的改動被一起蓋掉(第 ${v.firstLostLine} 行起)—— 只有 build graph 宣告的生成檔可以整份取一邊;這個檔要逐塊解(保留另一邊沒衝突的改動)`)
      }
    }
    if (bad) { err(`合回解衝突 FAIL:${bad} 處(BL-321(b);work-process.md「合回點」)`); return 1 }
    out(`合回解衝突 PASS(有衝突的檔 ${conflicted} 個)`)
    return 0
  } catch (e) {
    if (e instanceof InstrumentError) { err(`合回解衝突 儀器失效:${e.message}`); return 2 }
    throw e
  }
}

// ── 對照組 ────────────────────────────────────────────────────────────────────
async function selftest() {
  const fails = []
  const expect = (cond, label) => { console.log(`${cond ? '✓' : '✗'} ${label}`); if (!cond) fails.push(label) }
  const inputs = repoInputs(ROOT)
  const version = dsVersion(ROOT)
  const base = { version, ...inputs, verifiedAt: '0000000' }
  const items = inputs.itemsDoc.items
  const engOpen = items.find((it) => it.kind === 'engineering' && it.status === 'in-progress' && !it.askUser) ?? items.find((it) => it.kind === 'engineering' && OPEN.has(it.status) && !it.askUser)
  const run = (raw, pkg = 'syn') => applyDrafts({ ...base, drafts: [{ pkg, raw: structuredClone(raw) }] })
  const has = (res, needle) => res.problems.some((p) => p.includes(needle))

  // 形狀 1(b162 deps-shared-drafts-after-consent.json):askUser: false
  let res = run({ backlog: [{ id: engOpen.id, askUser: false, evidenceAdd: ['selftest 證據一句'] }] }, 'deps')
  expect(has(res, `deps backlog[0](${engOpen.id}).askUser`) && has(res, '不寫這欄'), `askUser: false → 紅,指名 deps ${engOpen.id} 並說「不寫這欄」`)
  // (a) 不認得的欄位(b161 trig2c 的 titleEdits、lists 的 dsChangesNote)
  res = run({ backlog: [{ id: engOpen.id, titleEdits: [{ from: 'a', to: 'b' }] }], dsChangesNote: '另行處理' }, 'trig2c')
  expect(has(res, '不認得的欄位「titleEdits」') && has(res, '不認得的欄位「dsChangesNote」'), '不認得的欄位(titleEdits / dsChangesNote)→ 紅,逐一指名')
  // 形狀 2(b162 rules / stop 草稿):帳本 backlog 寫未結的編號;noVisibleChange 拿掉後只剩 reason
  res = run({ backlog: [{ id: engOpen.id, evidenceAdd: ['selftest 證據一句'] }], dsChanges: [{ section: 'noVisibleChange', entry: { backlog: [engOpen.id], reason: '只改治理,產品畫面不變。' } }] }, 'stop')
  expect(has(res, `stop dsChanges[0](noVisibleChange backlog ${engOpen.id}):backlog 寫了 ${engOpen.id},套用後正本是 ${engOpen.status}`) && has(res, '只剩 reason'), '帳本寫未結的編號 → 紅,指名 stop dsChanges[0] 與編號,並說拿掉後只剩 reason 會被擋')
  res = run({ dsChanges: [{ section: 'noVisibleChange', entry: { reason: '只改治理,產品畫面不變。' } }] }, 'rules')
  expect(has(res, 'rules dsChanges[0]') && has(res, '要寫 paths、exports 或 backlog'), 'noVisibleChange 只剩 reason → 紅,指名 rules dsChanges[0]')
  // 合格草稿:套完沒有新問題、帳本最後一節排版是共用寫回函式的輸出、重跑不再改動
  const good = { backlog: [{ id: engOpen.id, evidenceAdd: ['selftest 證據一句(合格)'] }], dsChanges: [{ section: 'noVisibleChange', entry: { paths: ['scripts/gates/static/merge-point.mjs'], reason: '只改合回工具,產品畫面不變。' } }] }
  res = run(good)
  expect(res.problems.length === 0 && lastReleaseLayoutProblems(res.ledgerText).length === 0, `合格草稿 → 綠、帳本排版合格(實得 ${res.problems.slice(0, 2).join(' | ')})`)
  const again = applyDrafts({ ...base, itemsDoc: res.doc, ledgerText: res.ledgerText, drafts: [{ pkg: 'syn', raw: structuredClone(good) }] })
  expect(again.problems.length === 0 && again.touched.size === 0 && again.ledgerText === res.ledgerText, '同一份草稿重跑 → 不再改動(可重跑)')
  // 形狀 4(b162 goal-coverage.json 的 BL-NEW-1):目標缺口表的佔號跟著換
  const cov = JSON.parse(inputs.coverageText)
  const gap = cov.gaps.find((g) => g.backlog.length === 1)
  const covText = inputs.coverageText.replace(new RegExp(`("id": "${gap.id}"[^\\n]*"backlog": \\[)"${gap.backlog[0]}"`), '$1"BL-NEW-1"')
  // 新登記的 engineering 項要寫 goalLink(BL-421 (2)):對到這個缺口掛的組成;那個組成沒手段時不得只記,所以價值閘寫 ③
  const gapOwner = cov.blocks.flatMap((block) => (block.components || []).map((component) => ({ block: block.id, component: component.id, gaps: component.gaps || [] }))).find((entry) => entry.gaps.includes(gap.id))
  const newItem = { id: 'BL-NEW-1', oldIds: [], title: 'selftest 新項:趨勢讀數', kind: 'engineering', rootCause: 'selftest-merge-point-new-item', status: 'open', valueGate: '③', goalLink: gapOwner ? { block: gapOwner.block, component: gapOwner.component } : { none: 'selftest:這個缺口沒有掛在任何組成上' }, suggestion: 'selftest 建議一句', evidence: ['selftest 證據一句'] }
  expect(covText.includes('"BL-NEW-1"'), '對照組前提:合成的目標缺口表真的有佔號')
  const withoutDraft = applyDrafts({ ...base, coverageText: covText, drafts: [{ pkg: 'coord', raw: {} }] })
  expect(withoutDraft.carriedOver?.some((p) => p.includes('指向佔號 BL-NEW-1')), '沒有草稿定義佔號 → 佔號留著(檢查照報「還沒取號」)')
  res = applyDrafts({ ...base, coverageText: covText, drafts: [{ pkg: 'coord', raw: { newItems: [newItem] } }] })
  const assigned = res.idLog?.[0]?.split(' → ')[1]
  expect(res.problems.length === 0 && assigned && res.coverageText.includes(`"${assigned}"`) && !res.coverageText.includes('BL-NEW-1'), `目標缺口表的 BL-NEW-1 → ${assigned}(跟著取號換;實得 ${res.problems.slice(0, 2).join(' | ')})`)
  res = applyDrafts({ ...base, coverageText: covText, drafts: [{ pkg: 'a', raw: { newItems: [newItem] } }, { pkg: 'b', raw: { newItems: [{ ...newItem, rootCause: 'selftest-merge-point-new-item-2', title: 'selftest 新項二' }] } }] })
  expect(has(res, '佔號 BL-NEW-1 在 a、b 都有'), '兩份草稿都定義目標缺口表用到的佔號 → 紅(分不出是哪一項)')
  // 形狀 3:整份 JSON.stringify 重寫帳本 → 排版紅;--format-ledger 的修法取回前段原文
  const blown = JSON.stringify(JSON.parse(inputs.ledgerText), null, 2) + '\n'
  expect(lastReleaseLayoutProblems(blown).length === 1 && lastReleaseLayoutProblems(inputs.ledgerText).length === 0, `整份 JSON.stringify 重寫(${blown.split('\n').length} 行)→ 排版紅;現行帳本 → 綠`)
  expect(formatLedgerText(blown, inputs.ledgerText) === inputs.ledgerText, '重排:前段取回基準原文、最後一節照共用排版 → 與原檔逐位元相同')

  // (b) 解衝突:臨時 git repo
  const dir = mkdtempSync(join(tmpdir(), 'merge-point-'))
  if (!dir || !existsSync(dir)) throw new Error('mktemp 失敗')
  const g = (...a) => { const r = git(dir, a); if (!r.ok && r.status !== 1) throw new Error(`git ${a.join(' ')}:${r.err}`); return r.out.trim() }
  const write = (files) => { for (const [p, v] of Object.entries(files)) { mkdirSync(dirname(join(dir, p)), { recursive: true }); writeFileSync(join(dir, p), v) } g('add', '-A') }
  g('init', '-q', '-b', 'main'); g('config', 'user.email', 't@example.invalid'); g('config', 'user.name', 't'); g('config', 'commit.gpgsign', 'false')
  const lines = (n, tag = {}) => Array.from({ length: n }, (_, i) => tag[i] ?? `line ${i}`).join('\n') + '\n'
  // visual-assertions.json 那一型:兩邊改同一行(衝突)+ 被合進來的那一邊另外加了一個沒衝突的選擇器(第 40 行)
  write({ 'scripts/data/visual-assertions.json': lines(50), 'gen/control-plane.lock.json': lines(50) })
  g('commit', '-q', '-m', 'base')
  g('switch', '-q', '-c', 'vis')
  write({ 'scripts/data/visual-assertions.json': lines(50, { 5: 'vis 改的', 40: 'Chip 選擇器(vis 加的,沒衝突)' }), 'gen/control-plane.lock.json': lines(50, { 5: 'vis hash', 40: 'vis hash 2' }) })
  g('commit', '-q', '-m', 'vis')
  g('switch', '-q', 'main')
  write({ 'scripts/data/visual-assertions.json': lines(50, { 5: 'main 改的' }), 'gen/control-plane.lock.json': lines(50, { 5: 'main hash' }) })
  g('commit', '-q', '-m', 'main')
  const mainHead = g('rev-parse', 'HEAD')
  const isGen = (p) => p.startsWith('gen/')
  const mergeWith = (name, resolveFiles) => {
    g('switch', '-q', '-c', name, mainHead)
    g('merge', '-q', '--no-edit', 'vis')
    resolveFiles()
    g('add', '-A'); g('commit', '-q', '--no-edit')
    return runResolutions({ repo: dir, spec: `${mainHead}..HEAD`, isGenerated: isGen, out: () => {}, err: (m) => { mergeWith.last.push(m) } })
  }
  mergeWith.last = []
  const show = (rev, p) => g('show', `${rev}:${p}`) + '\n'
  let code = await mergeWith('take-ours', () => write({ 'scripts/data/visual-assertions.json': show(mainHead, 'scripts/data/visual-assertions.json'), 'gen/control-plane.lock.json': show(mainHead, 'gen/control-plane.lock.json') }))
  expect(code === 1 && mergeWith.last.some((m) => m.includes('scripts/data/visual-assertions.json') && m.includes(':2')) && !mergeWith.last.some((m) => m.includes('gen/control-plane.lock.json')), '非生成檔整份取 :2、蓋掉另一邊沒衝突的 Chip 選擇器 → 紅,只指名 visual-assertions.json(生成檔不指名)')
  mergeWith.last = []
  code = await mergeWith('blockwise', () => write({ 'scripts/data/visual-assertions.json': lines(50, { 5: 'main 改的', 40: 'Chip 選擇器(vis 加的,沒衝突)' }), 'gen/control-plane.lock.json': show(mainHead, 'gen/control-plane.lock.json') }))
  expect(code === 0, `逐塊解(衝突取 main、保留 vis 沒衝突的選擇器)+ 生成檔整份取 :2 → 綠(${mergeWith.last.join(' | ')})`)
  // 另一邊只改在衝突塊裡:整份取一邊 = 逐塊取同一邊,不算蓋掉
  g('switch', '-q', '-c', 'vis2', mainHead + '~1')
  write({ 'scripts/data/visual-assertions.json': lines(50, { 5: 'vis2 改的' }) })
  g('commit', '-q', '-m', 'vis2')
  g('switch', '-q', '-c', 'only-conflict', mainHead)
  g('merge', '-q', '--no-edit', 'vis2')
  write({ 'scripts/data/visual-assertions.json': show(mainHead, 'scripts/data/visual-assertions.json') })
  g('add', '-A'); g('commit', '-q', '--no-edit')
  code = await runResolutions({ repo: dir, spec: `${mainHead}..HEAD`, isGenerated: isGen, out: () => {}, err: () => {} })
  expect(code === 0, '另一邊只改在衝突塊裡,整份取 :2 → 綠(等於逐塊取同一邊)')
  // --staged:解完、提交前
  g('switch', '-q', '-c', 'staged', mainHead)
  g('merge', '-q', '--no-edit', 'vis')
  write({ 'scripts/data/visual-assertions.json': show(mainHead, 'scripts/data/visual-assertions.json'), 'gen/control-plane.lock.json': show(mainHead, 'gen/control-plane.lock.json') })
  code = await runResolutions({ repo: dir, spec: '--staged', isGenerated: isGen, out: () => {}, err: () => {} })
  expect(code === 1, '--staged:進行中的合併整份取 :2 → 提交前就紅')
  expect(pickSide('a\n<<<<<<< x\nb\n=======\nc\n>>>>>>> y\nd\n', 'theirs') === 'a\nc\nd\n', 'pickSide 取被合進來的那一邊')
  let threw = false
  try { pickSide('a\n<<<<<<< x\nb\n', 'ours') } catch (e) { threw = e instanceof InstrumentError }
  expect(threw, '衝突標記不成對 → 儀器失效(不當成通過)')

  // (c) 本機檢查收據(BL-385(2)):收據用 ci-steps-for-changes 的 buildReceipt 造(生產端同一支),臨時 repo 的 commit 當 head / base
  const { buildReceipt } = await import('./ci-steps-for-changes.mjs')
  const okRun = [{ index: 1, jobName: 'Verify static', step: 'Focus', status: 'OK' }, { index: 2, jobName: 'Verify browser', step: 'CI-only', status: 'SKIP' }]
  const prevHead = g('rev-parse', `${mainHead}~1`)
  const vis2Tip = g('rev-parse', 'vis2')
  const receipt = (over = {}, results = okRun) => ({ ...buildReceipt({ base: prevHead, head: mainHead, dirty: false, files: 3, results, exitCode: results.some((r) => r.status === 'FAIL') ? 1 : 0 }), ...over })
  const lcp = (lc, mode) => localChecksProblems(lc, { repo: dir, mode })
  const hasP = (ps, needle) => ps.some((p) => p.includes(needle))
  expect(g('rev-parse', 'HEAD') === mainHead, '對照組前提:臨時 repo 的 HEAD = mainHead(交件那一格的「最後一個 commit」)')
  expect(lcp(receipt(), 'check-draft').length === 0 && lcp(receipt(), 'apply').length === 0, `收據合格(最後一個 commit、0 紅、乾淨)→ 交件與合回都收(實得 ${[...lcp(receipt(), 'check-draft'), ...lcp(receipt(), 'apply')].join(' | ')})`)
  expect(hasP(lcp(undefined, 'check-draft'), '沒有 localChecks') && hasP(lcp(undefined, 'apply'), RECEIPT_COMMAND), '沒有收據 → 交件與合回都紅,訊息給出要跑的指令')
  const redRun = [...okRun, { index: 3, jobName: 'Verify browser(DataTable pixel baseline gate)', step: 'Pixel baseline', status: 'FAIL' }]
  expect(hasP(lcp(receipt({}, redRun), 'apply'), 'fails=1') && hasP(lcp(receipt({}, redRun), 'apply'), 'DataTable pixel baseline gate'), '收據有紅(PR #190 那一型:列了沒跑 / 跑了是紅)→ 紅,指名哪一步')
  expect(hasP(lcp(receipt({ dirty: true }), 'check-draft'), 'dirty: true'), '工作樹有未提交改動時跑的收據 → 紅')
  expect(hasP(lcp(receipt({ head: prevHead, base: prevHead }), 'check-draft'), '之後又 commit 了'), '交件:收據跑在較早的 commit(之後又 commit)→ 紅')
  expect(lcp(receipt({ head: prevHead, base: prevHead }), 'apply').length === 0, '對照:同一張較早的收據在合回時只要已合進來就收(合回驗「合進來了」,交件才驗「最後一個」)')
  expect(hasP(lcp(receipt({ head: vis2Tip, base: prevHead }), 'apply'), '還沒合進這一條'), '合回:收據的 head 不在這一條(那一包還沒合)→ 紅')
  expect(hasP(lcp(receipt({ base: vis2Tip }), 'apply'), '不是 head'), '收據的 base 不是 head 的祖先(--base 寫錯)→ 紅')
  expect(hasP(lcp(receipt({ head: 'f'.repeat(40) }), 'apply'), '找不到'), '收據的 head 在 repo 找不到 → 紅')
  // runApply 端到端(真正本、--dry-run):缺收據 → 1;manifest 寫 localChecksWaiver → 0 並照印
  const mdir = mkdtempSync(join(tmpdir(), 'merge-point-manifest-'))
  if (!mdir || !existsSync(mdir)) throw new Error('mktemp 失敗')
  // 核對者那一半(reviewChecksProblems):同 commit 引用收、不同 commit 引用紅;自己的收據照同一套驗、不得早於實作者收據(兩面)
  const rcp = (rc, lc = receipt()) => reviewChecksProblems(rc, lc, { repo: dir, baseDir: mdir })
  const writeOwn = (name, r) => { writeFileSync(join(mdir, name), JSON.stringify(r)); return name }
  expect(hasP(rcp(undefined), '沒有 reviewChecks'), '核對者:manifest 沒寫 reviewChecks → 紅,訊息給兩種寫法')
  expect(rcp({ reviewedHead: mainHead }).length === 0, '核對者:同一個 commit 引用實作者收據(work-process.md:17)→ 收')
  expect(hasP(rcp({ reviewedHead: prevHead }), '不是同一個 commit 不能引用'), '核對者:看的 commit ≠ 實作者收據的 head 卻只引用 → 紅')
  expect(rcp({ reviewedHead: mainHead, receipt: writeOwn('rv-ok.json', receipt()) }).length === 0, '核對者:自己的收據(同 head、0 紅)→ 收')
  expect(hasP(rcp({ reviewedHead: mainHead, receipt: writeOwn('rv-red.json', receipt({}, redRun)) }), 'fails=1'), '核對者:自己的收據有紅 → 紅,指名哪一步')
  expect(hasP(rcp({ reviewedHead: prevHead, receipt: writeOwn('rv-old.json', receipt({ head: prevHead, base: prevHead })) }), '早於'), '核對者:自己的收據早於實作者收據 → 紅')
  expect(hasP(rcp({ reviewedHead: mainHead, receipt: 'nope.json' }), '讀不到核對者收據'), '核對者:收據檔不存在 → 紅')
  expect(hasP(rcp({ reviewedHead: mainHead, extra: 1 }), '形狀不對'), '核對者:不認得的欄位 → 紅')
  writeFileSync(join(mdir, 'syn.json'), JSON.stringify(good))
  const applyWith = async (entry) => {
    writeFileSync(join(mdir, 'm.json'), JSON.stringify({ version, sessions: [{ session: 'ffffffff', quotesUnverified: 'selftest:這一段只驗本機檢查收據' }], drafts: [{ pkg: 'syn', path: 'syn.json', ...entry }] }))
    const said = []
    const code = await runApply({ repo: ROOT, manifestPath: join(mdir, 'm.json'), dryRun: true, generate: false, verifiedAt: '0000000', transcriptRoots: [], out: (m) => said.push(m), err: (m) => said.push(m) })
    return { code, said: said.join('\n') }
  }
  let ar = await applyWith({})
  expect(ar.code === 1 && ar.said.includes('syn localChecks:沒有 localChecks'), `合回:草稿沒有收據、manifest 沒寫略過 → 拒收(實得 exit ${ar.code})`)
  ar = await applyWith({ localChecksWaiver: '協調者自己的草稿,沒有分包實作' })
  expect(ar.code === 0 && ar.said.includes('不驗本機檢查收據 syn:協調者自己的草稿'), `合回:manifest 寫 localChecksWaiver(有理由)→ 收並照印(實得 exit ${ar.code})`)
  ar = await applyWith({ localChecksWaiver: '略' })
  expect(ar.code === 2 && ar.said.includes('localChecksWaiver 要寫理由'), 'localChecksWaiver 沒寫理由 → 用法錯(exit 2)')
  // runCheckDraft 端到端(真正本):缺收據 → 1;收據 head = 這個工作樹的 HEAD → 0
  const rootHead = git(ROOT, ['rev-parse', 'HEAD']).out.trim()
  const checkWith = (draft) => {
    writeFileSync(join(mdir, 'c.json'), JSON.stringify(draft))
    const said = []
    const code = runCheckDraft({ repo: ROOT, file: join(mdir, 'c.json'), pkg: 'syn', out: (m) => said.push(m), err: (m) => said.push(m) })
    return { code, said: said.join('\n') }
  }
  let cr = checkWith(good)
  expect(cr.code === 1 && cr.said.includes('syn localChecks:沒有 localChecks'), `交件:草稿沒有收據 → 拒收(實得 exit ${cr.code})`)
  cr = checkWith({ ...good, localChecks: buildReceipt({ base: rootHead, head: rootHead, dirty: false, files: 1, results: okRun, exitCode: 0 }) })
  expect(cr.code === 0, `交件:收據 head = 這個工作樹的 HEAD、0 紅 → 收(實得 exit ${cr.code}:${cr.said.split('\n').filter((l) => l.includes('✗')).join(' | ')})`)

  // 新登記的原話對對話紀錄(BL-314 (1)):合成的本機對話紀錄(Claude Code 格式)—— user 親口一則、跨 session 轉述一則、AI 回覆一則、
  // 子代理派工單一則(isSidechain);同一句原話改一個字 / 只在 AI 回覆裡 / 只在派工單裡 → 紅;轉述沒寫明 → 紅、寫明 → 收;
  // ref 沒寫 session、也沒給紀錄 → 量不到:沒寫 quotesUnverified → 紅,寫了 → 收並照印(兩面)
  const troot = mkdtempSync(join(tmpdir(), 'merge-point-transcripts-'))
  if (!troot || !existsSync(troot)) throw new Error('mktemp 失敗')
  mkdirSync(join(troot, 'proj'), { recursive: true })
  const said1 = '確保按照工作規範，在以確保產出品質如期完美完整的前提下盡可能地加速且不浪費token且最有效率\n\n此外，如果我的原話合理，確保所有任務的目標都有涵括我的原話'
  const relayText = '<cross-session-message from="tt">擁有者原話:我只需要測試一般沒有限制的環境</cross-session-message>'
  const tline = (o) => JSON.stringify(o)
  writeFileSync(join(troot, 'proj', 'abcdef12-0000-4000-8000-000000000000.jsonl'), [
    tline({ type: 'user', origin: { kind: 'human' }, timestamp: '2026-12-15T05:40:37Z', message: { role: 'user', content: [{ type: 'text', text: said1 }] } }),
    tline({ type: 'user', isMeta: true, origin: { kind: 'peer' }, timestamp: '2026-12-15T06:00:00Z', message: { role: 'user', content: relayText } }),
    tline({ type: 'assistant', timestamp: '2026-12-15T06:01:00Z', message: { role: 'assistant', content: [{ type: 'text', text: 'AI 的整理:原話進正本機械面' }] } }),
    tline({ type: 'user', isSidechain: true, timestamp: '2026-12-15T06:02:00Z', message: { role: 'user', content: '派工單:原話進正本的派工摘要' } }),
  ].join('\n') + '\n')
  const qd = (sources) => ({ backlog: [{ id: engOpen.id, sourceAdd: sources }] })
  const qref = (extra = '') => `selftest 協調者 session abcdef12${extra}`
  const quoteApply = async (sources, entry = {}) => {
    writeFileSync(join(mdir, 'q.json'), JSON.stringify(qd(sources)))
    writeFileSync(join(mdir, 'qm.json'), JSON.stringify({ version, sessions: [{ session: 'ffffffff', quotesUnverified: 'selftest:這一段只驗原話登記' }], drafts: [{ pkg: 'qt', path: 'q.json', localChecksWaiver: 'selftest:只驗原話這一關', ...entry }] }))
    const said = []
    const code = await runApply({ repo: ROOT, manifestPath: join(mdir, 'qm.json'), dryRun: true, generate: false, verifiedAt: '0000000', transcriptRoots: [troot], out: (m) => said.push(m), err: (m) => said.push(m) })
    return { code, said: said.join('\n') }
  }
  let qr = await quoteApply([{ date: '2026-12-15', quote: '此外，如果我的原話合理，確保所有任務的目標都有涵括我的原話', ref: qref() }])
  expect(qr.code === 0 && qr.said.includes('原話對過對話紀錄') && qr.said.includes('abcdef12-0000'), `原話:逐字在 ref 指名 session 的 user 訊息裡 → 收並印出對到哪一份(實得 exit ${qr.code})`)
  qr = await quoteApply([{ date: '2026-12-15', quote: said1.replace(/\n/g, '⏎'), ref: qref() }])
  expect(qr.code === 0, `原話:換行寫成 ⏎ → 仍算逐字(實得 exit ${qr.code})`)
  qr = await quoteApply([{ date: '2026-12-15', quote: '此外，如果我的原話合理，確保所有任務的目標都有包含我的原話', ref: qref() }])
  expect(qr.code === 1 && qr.said.includes(`${engOpen.id} source[`) && qr.said.includes('沒有任何一則訊息逐字含這段字'), `原話:改一個字(涵括 → 包含)→ 紅,指名 ${engOpen.id}(實得 exit ${qr.code})`)
  qr = await quoteApply([{ date: '2026-12-15', quote: '原話進正本機械面', ref: qref() }])
  expect(qr.code === 1 && qr.said.includes('沒有任何一則訊息逐字含這段字'), `原話:只出現在 AI 的回覆 → 紅(實得 exit ${qr.code})`)
  qr = await quoteApply([{ date: '2026-12-15', quote: '原話進正本的派工摘要', ref: qref() }])
  expect(qr.code === 1 && qr.said.includes('沒有任何一則訊息逐字含這段字'), `原話:只出現在子代理派工單(isSidechain)→ 紅(實得 exit ${qr.code})`)
  qr = await quoteApply([{ date: '2026-12-15', quote: '我只需要測試一般沒有限制的環境', ref: qref() }])
  expect(qr.code === 1 && qr.said.includes('只出現在轉進來的訊息'), `原話:只在跨 session 轉述裡、ref 沒寫轉述 → 紅(實得 exit ${qr.code})`)
  qr = await quoteApply([{ date: '2026-12-15', quote: '我只需要測試一般沒有限制的環境', ref: qref(',tt session 轉述擁有者原話') }])
  expect(qr.code === 0 && qr.said.includes('原話對過轉述訊息'), `原話:只在跨 session 轉述裡、ref 寫明轉述 → 收(實得 exit ${qr.code})`)
  qr = await quoteApply([{ date: '2026-12-07', quote: '雲端 session 說的一句話', ref: 'DS 0.1.0-beta.161 雲端 session 對話' }])
  expect(qr.code === 1 && qr.said.includes('原話沒對過對話紀錄') && qr.said.includes('quotesUnverified'), `原話:ref 沒有本機找得到的 session、manifest 沒寫 quotesUnverified → 紅(沒對過不是對過;實得 exit ${qr.code})`)
  qr = await quoteApply([{ date: '2026-12-07', quote: '雲端 session 說的一句話', ref: 'DS 0.1.0-beta.161 雲端 session 對話' }], { quotesUnverified: '雲端 session,對話紀錄不在本機' })
  expect(qr.code === 0 && qr.said.includes('quotesUnverified:雲端 session'), `原話:量不到 + manifest 寫 quotesUnverified 理由 → 收並照印(實得 exit ${qr.code})`)
  qr = await quoteApply([{ date: '2026-12-15', quote: '此外，如果我的原話合理，確保所有任務的目標都有包含我的原話', ref: qref() }], { quotesUnverified: '想豁免改過字的原話' })
  expect(qr.code === 1 && qr.said.includes('沒有任何一則訊息逐字含這段字'), `原話:quotesUnverified 只豁免量不到,改過字的照紅(實得 exit ${qr.code})`)
  qr = await quoteApply([{ date: '2026-12-15', quote: '此外，如果我的原話合理，確保所有任務的目標都有涵括我的原話', ref: qref() }], { quotesUnverified: '略' })
  expect(qr.code === 2 && qr.said.includes('quotesUnverified 要寫理由'), 'quotesUnverified 沒寫理由 → 用法錯(exit 2)')

  // 第二份合成紀錄(session fedcba98):純確認、短句、user 沒登記的一則、轉述、子代理派工單、AI 回覆
  const said2 = '本機為何很慢？為什麼要跑五小時才發現寫不進去？'
  writeFileSync(join(troot, 'proj', 'fedcba98-0000-4000-8000-000000000000.jsonl'), [
    tline({ type: 'user', origin: { kind: 'human' }, timestamp: '2026-12-15T07:00:00Z', message: { role: 'user', content: '好的好的，謝謝你，謝謝！' } }),
    tline({ type: 'user', origin: { kind: 'human' }, timestamp: '2026-12-15T07:01:00Z', message: { role: 'user', content: '繼續' } }),
    tline({ type: 'user', origin: { kind: 'human' }, timestamp: '2026-12-15T07:02:00Z', message: { role: 'user', content: [{ type: 'text', text: said2 }] } }),
    tline({ type: 'user', isMeta: true, origin: { kind: 'peer' }, timestamp: '2026-12-15T07:03:00Z', message: { role: 'user', content: '<cross-session-message from="tt">另一個 session 轉來的一段很長的話,不是 user 在這裡說的</cross-session-message>' } }),
    tline({ type: 'user', isSidechain: true, timestamp: '2026-12-15T07:04:00Z', message: { role: 'user', content: '派工單:子代理收到的一段很長的派工內容' } }),
    tline({ type: 'assistant', timestamp: '2026-12-15T07:05:00Z', message: { role: 'assistant', content: [{ type: 'text', text: 'AI 的一段很長的回覆,不是 user 說的' }] } }),
    tline({ type: 'user', isCompactSummary: true, isVisibleInTranscriptOnly: true, timestamp: '2026-12-15T07:06:00Z', message: { role: 'user', content: 'This session is being continued from a previous conversation that ran out of context.\n壓縮摘要裡重述的一段很長的話' } }),
    tline({ type: 'user', timestamp: '2026-12-15T07:07:00Z', message: { role: 'user', content: '<side-sessions-event>None of the sessions you started is working now; their notes are above.</side-sessions-event>' } }),
  ].join('\n') + '\n')
  const fref = 'selftest 協調者 session fedcba98'
  // 順手(規格核對 2026-12-15):原話不到 QUOTE_MIN_CHARS 字,要整則訊息相等才算對到(兩面)
  qr = await quoteApply([{ date: '2026-12-15', quote: '繼續', ref: fref }])
  expect(qr.code === 0 && qr.said.includes('原話對過對話紀錄'), `原話:短句(不到 ${QUOTE_MIN_CHARS} 字)與一則訊息整則相等 → 收(實得 exit ${qr.code})`)
  qr = await quoteApply([{ date: '2026-12-15', quote: '為何很慢', ref: fref }])
  expect(qr.code === 1 && qr.said.includes('要整則訊息相等'), `原話:短句只是某則長訊息的子字串 → 紅(實得 exit ${qr.code})`)
  // user 說過的話沒進任何一項(BL-314 第 3 列;規格核對 2026-12-15 M1):manifest.sessions 指名的紀錄,逐則比對;沒登記也沒標非任務 → 紅並列全句
  const sessionApply = async (draft, sessions) => {
    writeFileSync(join(mdir, 's.json'), JSON.stringify(draft))
    writeFileSync(join(mdir, 'sm.json'), JSON.stringify({ version, ...(sessions ? { sessions } : {}), drafts: [{ pkg: 'st', path: 's.json', localChecksWaiver: 'selftest:只驗 user 訊息有沒有判過' }] }))
    const said = []
    const code = await runApply({ repo: ROOT, manifestPath: join(mdir, 'sm.json'), dryRun: true, generate: false, verifiedAt: '0000000', transcriptRoots: [troot], out: (m) => said.push(m), err: (m) => said.push(m) })
    return { code, said: said.join('\n') }
  }
  let sr = await sessionApply({}, ['fedcba98'])
  expect(sr.code === 1 && sr.said.includes(`「${said2}」`) && sr.said.includes('沒登記也沒標非任務 1 則'), `未登記:user 說的一則沒進任何一項 → 紅並列全句(實得 exit ${sr.code})`)
  expect(!/好的好的|「繼續」|另一個 session 轉來|派工單:子代理|AI 的一段很長|壓縮摘要|side-sessions-event/.test(sr.said.split('\n').filter((l) => l.includes('沒登記進任何一項')).join('\n')), '未登記:純確認、短句、轉述、子代理派工單、AI 回覆、壓縮摘要、side-sessions-event 通知不列')
  sr = await sessionApply({ nonTaskPrompts: [{ session: 'fedcba98', quote: '為何很慢', reason: '問本機效能,不是任務' }] }, ['fedcba98'])
  expect(sr.code === 1 && sr.said.includes(`「${said2}」`), `未登記:非任務標記只寫短句(不到 ${QUOTE_MIN_CHARS} 字、不是整則)→ 仍紅(實得 exit ${sr.code})`)
  sr = await sessionApply({ nonTaskPrompts: [{ session: 'fedcba98', quote: '為什麼要跑五小時才發現寫不進去', reason: '問本機效能,不是任務' }] }, ['fedcba98'])
  expect(sr.code === 0 && sr.said.includes('沒登記也沒標非任務 0 則'), `未登記:草稿 nonTaskPrompts 標非任務(逐字、至少 ${QUOTE_MIN_CHARS} 字)→ 收(實得 exit ${sr.code})`)
  sr = await sessionApply({ backlog: [{ id: engOpen.id, sourceAdd: [{ date: '2026-12-15', quote: '為什麼要跑五小時才發現寫不進去？', ref: fref }] }] }, ['fedcba98'])
  expect(sr.code === 0 && sr.said.includes('原話對過對話紀錄') && sr.said.includes('沒登記也沒標非任務 0 則'), `未登記:同一次合回登記進某一項的 source → 收(實得 exit ${sr.code})`)
  sr = await sessionApply({}, ['0badc0de'])
  expect(sr.code === 1 && sr.said.includes('本機找不到這個 session'), `未登記:manifest 指名的 session 紀錄不在本機、沒寫理由 → 紅(實得 exit ${sr.code})`)
  sr = await sessionApply({}, [{ session: '0badc0de', quotesUnverified: '雲端 session,紀錄不在本機' }])
  expect(sr.code === 0 && sr.said.includes('quotesUnverified:雲端 session'), `未登記:紀錄不在本機 + quotesUnverified 理由 → 收並照印(實得 exit ${sr.code})`)
  sr = await sessionApply({}, undefined)
  expect(sr.code === 2 && sr.said.includes('manifest.sessions'), `未登記:manifest 沒寫 sessions → 用法錯(沒比對不是都登記了;實得 exit ${sr.code})`)
  const marked = run({ nonTaskPrompts: [{ session: 'fedcba98', quote: said2, reason: '問本機效能,不是任務' }] })
  const markedAgain = applyDrafts({ ...base, itemsDoc: marked.doc, drafts: [{ pkg: 'syn', raw: { nonTaskPrompts: [{ session: 'fedcba98', quote: said2, reason: '問本機效能,不是任務' }] } }] })
  expect(marked.doc.nonTaskPrompts?.filter((x) => x.quote === said2).length === 1 && markedAgain.doc.nonTaskPrompts.filter((x) => x.quote === said2).length === 1 && !marked.problems.length, `非任務標記寫進正本 nonTaskPrompts、過 schema、重跑不重加(問題:${marked.problems.join(' | ')})`)

  // 覆蓋表理由逐字引原話(BL-314 規格核對 2026-12-15 M2):草稿動到的列(整張取代時內容有變或新加的),reason(split 每一段)要有一段「…」逐字在對應的 source[n];沒動到的舊列不追溯
  const covItem = items.find((it) => ['user-directed', 'user-decision'].includes(it.kind) && OPEN.has(it.status) && it.quoteCoverage?.some((r) => r.state === 'split') && it.quoteCoverage.some((r) => r.state !== 'split'))
  if (!covItem) expect(false, '覆蓋表理由:正本裡找不到有 split 列的未結 user 類項(儀器失效:沒有樣本)')
  else {
    const fragOf = (text) => /[^「」\s⏎]{2,}/.exec(text)[0]
    const rowAt = covItem.quoteCoverage.findIndex((r) => r.state !== 'split')
    const splitAt = covItem.quoteCoverage.findIndex((r) => r.state === 'split')
    const withRow = (index, row) => run({ backlog: [{ id: covItem.id, quoteCoverage: covItem.quoteCoverage.map((r, i) => (i === index ? row : r)) }] })
    const reasonProblems = (res) => res.problems.filter((p) => p.includes(`${covItem.id}: quoteCoverage 第`))
    const plain = covItem.quoteCoverage[rowAt]
    expect(!reasonProblems(run({ backlog: [{ id: covItem.id, quoteCoverage: covItem.quoteCoverage }] })).length, `覆蓋表理由:${covItem.id} 整張原樣交回(沒動到的舊列不追溯)→ 綠`)
    expect(reasonProblems(withRow(rowAt, { ...plain, reason: '已照規格做到,見落地處' })).some((p) => p.includes(`第 ${rowAt + 1} 列`)), `覆蓋表理由:${covItem.id} 動到第 ${rowAt + 1} 列、理由沒引原話 → 紅並指名那一列`)
    expect(!reasonProblems(withRow(rowAt, { ...plain, reason: `照「${fragOf(plain.sentence)}」做到` })).length, `覆蓋表理由:${covItem.id} 動到第 ${rowAt + 1} 列、理由引一段逐字原話 → 綠`)
    expect(reasonProblems(withRow(rowAt, { ...plain, reason: `照「${fragOf(plain.sentence)}嗎」做到` })).length > 0, `覆蓋表理由:${covItem.id} 理由引的「」多一個字 → 紅`)
    const sp = covItem.quoteCoverage[splitAt]
    const quotedParts = sp.parts.map((part) => ({ ...part, reason: `「${fragOf(part.text)}」這一段的去處見狀態` }))
    expect(!reasonProblems(withRow(splitAt, { ...sp, parts: quotedParts })).length, `覆蓋表理由:${covItem.id} 動到 split 第 ${splitAt + 1} 列、每一段理由都引原話 → 綠`)
    expect(reasonProblems(withRow(splitAt, { ...sp, parts: quotedParts.map((part, i) => (i === 1 ? { ...part, reason: '這一段另案處理' } : part)) })).some((p) => p.includes(`第 ${splitAt + 1} 列第 2 段`)), `覆蓋表理由:${covItem.id} split 第 2 段理由沒引原話 → 紅並指名那一段`)
  }

  // (f) 搬動已落地的錨點(BL-NEW-1):臨時 git repo 重現 0.1.0-beta.166 BL-496 那一型 —— 落地列指 docs/rule.md:2,把那段字搬到 docs/moved.md
  {
    const ldir = mkdtempSync(join(tmpdir(), 'merge-point-landing-'))
    if (!ldir || !existsSync(ldir)) throw new Error('mktemp 失敗')
    const lg = (...a) => { const r = git(ldir, a); if (!r.ok) throw new Error(`git ${a.join(' ')}:${r.err}`); return r.out.trim() }
    const lwrite = (files) => { for (const [p, v] of Object.entries(files)) { mkdirSync(dirname(join(ldir, p)), { recursive: true }); writeFileSync(join(ldir, p), v) } }
    lg('init', '-q', '-b', 'main')
    const anchorText = '發版同意綁預覽內容'
    const fakeId = ['BL', '930'].join('-')
    const row = (at, extra = {}) => ({ source: 0, sentence: '發版前要先給我看預覽', state: 'landed', landed: [{ at, anchor: anchorText }], reason: '「發版前要先給我看預覽」:規則寫在落地處', ...extra })
    const item = { id: fakeId, oldIds: [], title: '合成 user 項', kind: 'user-directed', rootCause: 'selftest-root-930', status: 'open', verifiedAt: 'abcdef1', evidence: ['合成夾具'], order: 930, orderReason: '合成夾具', source: [{ date: '2026-12-01', quote: '發版前要先給我看預覽', ref: 'selftest' }], quoteCoverage: [row('docs/rule.md:2')] }
    const docText = (it) => JSON.stringify({ items: [it] }, null, 2) + '\n'
    const reset = (files) => { lwrite({ [ITEMS_PATH]: docText(item), ...files }); lg('add', '-A') }
    const checkRepo = () => { const d = JSON.parse(readFileSync(join(ldir, ITEMS_PATH), 'utf8')); return quoteCoverageProblems(d, trackedFileReaders(ldir)).filter((p) => p.startsWith(`${fakeId}:`)) }
    const landing = (draft) => {
      writeFileSync(join(ldir, 'draft.json'), JSON.stringify(draft))
      const said = []
      const code = runApplyLanding({ repo: ldir, file: join(ldir, 'draft.json'), generate: false, out: (m) => said.push(m), err: (m) => said.push(m) })
      return { code, said: said.join('\n') }
    }
    const movedDraft = { backlog: [{ id: fakeId, quoteCoverage: [row('docs/moved.md:3')] }] }
    reset({ 'docs/rule.md': `第一行\n規則:${anchorText}\n第三行\n` })
    expect(checkRepo().length === 0, '搬錨點:原樣(錨點在 docs/rule.md:2)→ 覆蓋表檢查綠')
    reset({ 'docs/rule.md': '第一行\n第三行\n', 'docs/moved.md': `標題\n\n規則:${anchorText}\n` })
    const beforeMove = checkRepo()
    expect(beforeMove.some((p) => p.includes('docs/rule.md')), `搬錨點:錨點搬到 docs/moved.md、正本沒跟上 → 檢查紅(改前;pre-commit 就是這樣擋下只交草稿的 commit)`)
    let lr = landing(movedDraft)
    expect(lr.code === 0 && checkRepo().length === 0 && JSON.parse(readFileSync(join(ldir, ITEMS_PATH), 'utf8')).items[0].quoteCoverage[0].landed[0].at === 'docs/moved.md:3', `搬錨點:--apply-landing 套草稿的落地處 → 寫入、檢查綠(改後;實得 exit ${lr.code})`)
    lr = landing(movedDraft)
    expect(lr.code === 0 && lr.said.includes('沒有要搬的'), '搬錨點:重跑 → 沒有要搬的,不寫檔')
    reset({ 'docs/rule.md': '第一行\n第三行\n', 'docs/moved.md': '標題\n\n規則被刪掉了\n' })
    lr = landing(movedDraft)
    expect(lr.code === 1 && readFileSync(join(ldir, ITEMS_PATH), 'utf8') === docText(item) && checkRepo().length > 0, `搬錨點:錨點真的被刪(新檔沒有那段字)→ 不寫、檢查照紅(實得 exit ${lr.code})`)
    reset({ 'docs/rule.md': '第一行\n第三行\n' })
    lwrite({ 'docs/untracked.md': `標題\n\n規則:${anchorText}\n` })
    lr = landing({ backlog: [{ id: fakeId, quoteCoverage: [row('docs/untracked.md:3')] }] })
    expect(lr.code === 1 && lr.said.includes('不在 repo 追蹤的檔裡') && readFileSync(join(ldir, ITEMS_PATH), 'utf8') === docText(item), `搬錨點:新檔沒 git add → 不寫(實得 exit ${lr.code})`)
    lg('add', '-A')
    lr = landing({ backlog: [{ id: fakeId, quoteCoverage: [row('docs/untracked.md:3', { reason: '「發版前要先給我看預覽」:改過的理由只交草稿' })] }] })
    const written = JSON.parse(readFileSync(join(ldir, ITEMS_PATH), 'utf8')).items[0].quoteCoverage[0]
    expect(lr.code === 0 && written.landed[0].at === 'docs/untracked.md:3' && written.reason === item.quoteCoverage[0].reason && checkRepo().length === 0, `搬錨點:git add 之後、草稿同一列另改了理由 → 只套 at / anchor,理由不動(仍只交草稿;實得 exit ${lr.code})`)
    reset({ 'docs/rule.md': '第一行\n第三行\n', 'docs/moved.md': `標題\n\n規則:${anchorText}\n` })
    lr = landing({ backlog: [{ id: fakeId, quoteCoverage: [{ source: 0, sentence: '發版前要先給我看預覽', state: 'pending-merge', planned: ['docs/moved.md'] }] }] })
    expect(lr.code === 0 && lr.said.includes('不套') && readFileSync(join(ldir, ITEMS_PATH), 'utf8') === docText(item), '搬錨點:草稿把已落地改成待合回(改狀態)→ 不套、只交草稿')
  }

  console.log(fails.length ? `merge-point selftest FAIL:${fails.length} 組不如預期` : 'merge-point selftest PASS')
  return fails.length ? 1 : 0
}

const isMain = isDirectRun(import.meta.url)
if (isMain) {
  const args = process.argv.slice(2)
  const flag = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3)
  const positional = args.filter((a) => !a.startsWith('--'))
  const transcripts = args.filter((a) => a.startsWith('--transcript=')).map((a) => resolve(a.slice('--transcript='.length)))
  const repo = flag('repo') ? resolve(flag('repo')) : ROOT
  let code = 2
  try {
    if (args.includes('--selftest')) code = await selftest()
    else if (args.includes('--check-draft') && positional[0]) code = runCheckDraft({ repo, file: positional[0], pkg: flag('pkg'), transcripts })
    else if (args.includes('--apply') && positional[0]) code = await runApply({ repo, manifestPath: resolve(positional[0]), dryRun: args.includes('--dry-run'), generate: !args.includes('--no-generate'), verifiedAt: flag('verified-at') ?? null, messageFile: flag('message') ?? null, transcripts })
    else if (args.includes('--apply-landing') && positional[0]) code = runApplyLanding({ repo, file: positional[0], generate: !args.includes('--no-generate') })
    else if (args.includes('--format-ledger')) code = runFormatLedger({ repo, base: flag('base') ?? 'HEAD' })
    else if (args.includes('--resolutions')) code = await runResolutions({ repo, spec: args.includes('--staged') ? '--staged' : positional[0] ?? 'auto' })
    else console.error('用法:見 scripts/gates/static/merge-point.mjs 檔頭(--check-draft / --apply / --apply-landing / --format-ledger / --resolutions / --selftest)')
  } catch (e) {
    if (e instanceof InstrumentError) { console.error(`merge-point 儀器失效:${e.message}`); code = 2 } else throw e
  }
  process.exit(code)
}
