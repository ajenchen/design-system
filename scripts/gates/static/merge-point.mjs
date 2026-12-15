#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/rules/work-process.md#合回點 「派工前查各包手寫檔交集(有就串行派或併包)、交件前驗草稿、合回時套草稿與查解衝突,都用 `scripts/gates/static/merge-point.mjs`(形狀與用法見檔頭)。」 sha:2624d9dc474a
 * @implements-reviewed 2026-12-09: 「合回點」v14 把「CI 每個 PR 都跑全套」改成「草稿 PR 依改動選 job,合併前 exact head 要有一次全套綠(release:auto 把關)」(BL-340);本檔負責的共用檔草稿那一段沒變,判定不用改
 * @implements-reviewed 2026-12-11: 「合回點」v15 只在每版目標覆蓋核對那一段加「另逐塊比組成欄(`components`)與規劃原句,找掉了與沒手段的組成,最大的排第一」(BL-421);本檔負責的共用檔草稿那一段沒變,判定不改。
 * @implements-reviewed 2026-12-16: 「合回點」共用檔那一句後面加「DS repo 專用;使用端沒有這支工具」與使用端改法(各包直接改待辦正本那一列、合回時逐塊解衝突再跑 governance:check;w3 §3,placement 規格核對必修 3);本檔引的句子一字未改,判定不用改
 * @implements packages/design-system/ds-canonical/rules/work-process.md#本機檢查 「有 CI 交 CI 量,無 CI 明列給人看」 sha:70144a2a75b0
 * @implements packages/design-system/ds-canonical/rules/work-process.md#本機檢查 「合回點一次合一包、那一輪 CI 讀完才推下一包時,紅的就是那一包,不另交收據」 sha:70144a2a75b0
 * @implements packages/design-system/ds-canonical/rules/work-process.md#本機檢查 「幾包同一輪 CI 時各包交收據」 sha:70144a2a75b0
 * @implements-reviewed 2026-12-16: 「本機檢查」分工那一句的 DS repo 專用清單補「`node scripts/lib/implements-trace.mjs --check-files=<改到的檔>`」與「動到 ts 時 `npm run build:lib`」(協調者 12-15 22:55 做法;placement 規格核對必修 2);本檔同一個 PR 改判定:交件沒有收據不紅、印 NO_RECEIPT_NOTICE,合回照舊驗 localChecksWaiver(placement BL-NEW-3,selftest 兩面),新宣告「不另交收據」「幾包同一輪 CI 時各包交收據」兩句
 * @implements packages/design-system/ds-canonical/rules/work-process.md#每一包 「報告標「記追蹤」的每條寫草稿裡的編號(`merge-point.mjs --check-draft --report` 逐行對)」 sha:85d467a0b909
 * @implements-reviewed 2026-12-15: 全盤稽核後第 6 點在本檔引的那句後面加「DS repo 專用;使用端記進待辦一列」(使用端沒有本工具);引的那句與 --report 的判定沒變,判定不用改
 * @implements-reviewed 2026-12-15: 「合回點」v17 把「合併前 exact head 要有一次全套綠」改成「合併前 exact head 依它相對 main 的全部改動選 job、選到的都要綠、略過的在比較基準 main 那一輪要綠(CI 設定改了或分類不到就全套;必過的 Full suite 與 release:auto 各把關一次)」(BL-340 / 0.1.0-beta.167 包 relflow,後半是規格核對必修 1 補的);全盤稽核 167 P7 再改成只引判定的住處「合併前 exact head 要過「合併前全套」(怎樣算過只住 `scripts/lib/ci-full-suite.mjs`,必過的 Full suite 與 release:auto 都照它判)」,同段標「本段 DS repo 專用」並給使用端替代做法;本檔負責的共用檔草稿那一段沒變,判定不用改
 * @implements-reviewed 2026-12-16: 合回 relflow(v17)進 placement(改號 v18):「合回點」第一段換成 relflow 的「怎樣算過只住 `scripts/lib/ci-full-suite.mjs`,必過的 Full suite 與 release:auto 都照它判」並加「本段 DS repo 專用;使用端合併前跑範本 `.github/workflows/audit.yml` 那五項(沒接 GitHub 就本機跑)」;本檔引的共用檔那一句(含「派工前查各包手寫檔交集(有就串行派或併包)」)一字未改,判定不用改
 * @implements packages/design-system/ds-canonical/rules/work-process.md#每一包 「並標明價值閘判定(修或不修、依據哪一條)」 sha:85d467a0b909
 * @implements-reviewed 2026-12-16: 合回點 gate-reachability「改到的句子要有著落」逐句交代:第 6 點改成「以合回草稿交件」後,「並標明價值閘判定(修或不修、依據哪一條)」由本檔 --check-draft 套草稿後跑 validateBacklog 擋(engineering 項缺 valueGate 紅;①②③ = 修與依據哪一條、recordOnly = 不修),補宣告;非必修發現有沒有進草稿本檔看不到(列 textOnlyRules);判定沒改
 * @gate-contract
 *   保證: (a) 各包的共用檔草稿只收 scripts/schemas/shared-drafts.schema.json 那一套形狀,不認得的欄位在實作者交件時(--check-draft)就拒收;
 *         套用前在記憶體裡套完、跑過與正式檢查同一套判定(待辦正本 schema 與規則、帳本形狀、帳本 backlog ↔ 正本、目標缺口表、逐句覆蓋),
 *         有任何「套用前沒有、套用後才有」的問題就一個檔都不寫,並指名哪一包、哪一條;帳本只經共用寫回函式(scripts/lib/ledger-layout.mjs)寫;
 *         (b) 這個 PR 的 merge commit 裡有衝突的檔,若整份等於某一邊(git show :2 / :3 整份取用)而把另一邊沒衝突、git 自動併進來的改動
 *         一起蓋掉 → 紅;只有 build graph 宣告的生成檔(governance:generate 會重生)可以整份取一邊;
 *         (a') 交件帶 --report 時,報告裡每一行標了「記追蹤」的都要寫一個這份草稿裡有的待辦編號(BL-537),沒有 → 紅並指名行號;
 *         (c) 本機檢查收據(BL-385(2)):草稿的 localChecks fails / exitCode 不是 0、dirty、base 不是 head 的祖先 → 紅;缺:交件(--check-draft)
 *         不紅、印 NO_RECEIPT_NOTICE(work-process.md「本機檢查」一次合一包時不另交收據;0.1.0-beta.167 BL-NEW-3),合回(--apply)
 *         沒寫 localChecksWaiver 才紅(幾包同一輪 CI 時照舊要收據);沒量到的步驟(儀器失效,
 *         0.1.0-beta.167 C2)只在收據記著有可讀回的 CI(placement.ciReadable)時收(交 PR CI 量、照印),否則紅(沒有人會量它);
 *         交件時 head 不是工作樹的 HEAD、合回時 head 還沒合進來 → 紅(manifest 的 localChecksWaiver 寫理由才略過,照印);
 *         核對者那一半(reviewChecksProblems):manifest 沒寫 reviewChecks、引用實作者收據卻不是同一個 commit、自己的收據有紅 / 早於實作者收據 → 紅;
 *         (d) 交件時(--check-draft)工作樹沒接上 commit 前檢查(core.hooksPath 不是 .husky,BL-NEW-3)→ 紅,給 setup-governance-hooks 指令;
 *         開副本(--open-copy)在副本跑完 setup 後讀回同一個判定,沒接上 → 紅
 *   紅: --selftest 對真實正本與合成草稿、臨時 git repo 逐一造出 b162 合回點實際踩到的形狀(askUser: false、帳本寫未結的編號、
 *       noVisibleChange 只剩 reason、不認得的欄位、整份 JSON.stringify 重寫帳本)與 b161 的整份取 :2(5555f083 那一型),每一種都必須紅並指名
 *   綠: 合格草稿套用後各檢查與套用前相同、重跑不再改動;目標缺口表的佔號跟著換;逐塊解衝突、生成檔整份取一邊、另一邊只改在衝突塊裡
 *       都必須綠。判定只讀 repo 檔案與 git 物件,不看時間與網路,重跑結果相同
 */
// merge-point.mjs —— 多包工作「合回點」的工具(packages/design-system/ds-canonical/rules/work-process.md「合回點」;BL-321)。
// 0.1.0-beta.162 由交接夾的 notes/b161/reports/share-apply.mjs 收進 repo(work-process「適用」:流程工具住 repo)。
//
// 用法:
//   node scripts/gates/static/merge-point.mjs --check-draft <草稿.json> [--pkg=<包名>] [--base=<包基底>] [--report=<報告.md>]
//       實作者交件前:形狀照 scripts/schemas/shared-drafts.schema.json,再對這個工作樹在記憶體裡試套(不寫檔)。紅了照訊息改草稿。
//       另驗本機檢查收據 localChecks(BL-385(2);localChecksProblems):有紅 / dirty / 不是這個工作樹的 HEAD → 紅;沒有收據 → 不紅,
//       印 NO_RECEIPT_NOTICE(一次合一包時收據由那一輪 PR CI 取代;合回時 manifest 這一包寫 localChecksWaiver 記 run id,--apply 驗);
//       沒量到的步驟:收據有可讀回的 CI → 照印、交 PR CI 量;沒有 → 紅(work-process.md「本機檢查」「量不到 ≠ 通過」)。
//       另驗回寫(0.1.0-beta.167 item 3):這一包 <收據 base>..HEAD 的 commit 提到的未結項,草稿套上去之後要有回寫(backlog-reconcile R1 同一套判定)——
//       整合分支的 CI 對 main..HEAD 跑 R1,包合進去時草稿沒套就紅(677f4612 的 R1 BL-527);交件時先在本機抓到。
//       另驗這個工作樹接上了 commit 前檢查(hookBindingProblems:core.hooksPath = .husky;git clone 開的副本沒有)→ 沒接上 = 紅。
//       --report(BL-537;work-process.md「每一包」第 6 點「非必修發現以合回草稿交件」):報告裡每一行標了「記追蹤」的,
//       都要寫一個這份草稿裡有的待辦編號(backlog[].id 或 newItems[].id,佔號 BL-NEW-<n> 也算);沒寫或寫的不在草稿 → 紅並指名行號
//       (reportTrackingProblems)。錨:0.1.0-beta.165 審查與核對報告寫「記追蹤」的 7 件只在散文,沒進待辦正本。
//       「記追蹤」是保留字:報告裡只在那一條發現的那一行寫;說明文字不要寫這三個字。核對者的報告對協調者的草稿跑同一條。
//   node scripts/gates/static/merge-point.mjs --apply <manifest.json> [--only=<包>] [--dry-run] [--no-generate] [--verified-at=<sha>] [--message=<commit 說明檔>]
//       --only:只套 manifest 裡這一包(各包合進整合分支時,在那一包的合併 commit 裡套它自己的草稿;CI 的 R1 讀得到回寫)。
//       合回點:manifest = { version, drafts: [{ pkg, path, pending?, localChecksWaiver? }] }(path 相對 manifest 所在資料夾;pending = "<理由>" 只印待補;
//       localChecksWaiver = "<理由>" 這一份不驗本機檢查收據(合回點一次合一包、收據由那一輪 PR CI 取代 —— 理由寫那一輪的 run id;協調者自己的草稿;BL-385 之前派工的包),照印出來)。
//       其餘每一份草稿的 localChecks 要 fails 0、dirty false,head 已合進來(BL-385(2));沒量到的照上一段。
//       reviewChecks = 核對者的收據(BL-385(2)「核對者的報告必附」;reviewChecksProblems),兩種寫法:
//         { "reviewedHead": "<核對者看的 commit>" } —— 同一個 commit 引用實作者收據、不重跑(work-process.md:17),reviewedHead 要等於草稿 localChecks.head;
//         { "reviewedHead": "<sha>", "receipt": "<核對者自己跑的收據檔,相對 manifest>" } —— 收據同一套驗法、head = reviewedHead,且等於實作者收據的 head 或在它之後。
//       localChecksWaiver 同時略過兩半。
//       套進 governance/backlog/items.json、packages/design-system/ds-changes.json(releases["<version>"],只動最後一節)、
//       governance/backlog/goal-coverage.json(佔號換正式號),再跑 scripts/generators/backlog.mjs --generate。
//       --message:合回 commit 的說明先對套用後的正本跑 backlog-reconcile 的 R1 / R2(BL-321(c)),紅了不寫檔。
//   node scripts/gates/static/merge-point.mjs --format-ledger [--base=<rev>]
//       人工改過帳本之後(例:用程式整份 JSON.stringify 寫回):最後一節以外的節取回 <rev>(預設 HEAD)的原文,最後一節照共用排版重寫。
//   node scripts/gates/static/merge-point.mjs --resolutions auto | <base>..<head> | --staged
//       (b) 解衝突檢查。auto = 這個 PR 的 merge commit(base 規則同 backlog-reconcile);--staged = 進行中的合併(MERGE_HEAD 對 index),
//       解完衝突、git commit 之前跑。CI 跑 auto。
//   node scripts/gates/static/merge-point.mjs --overlap <plan.json>  |  --overlap --base=<ref> <分支> <分支> …
//       (BL-322;work-process.md「合回點」派工前查交集)各包預定改(plan = { "packages": [{ "pkg", "files": [路徑或以 / 結尾的資料夾] }] })
//       或已經改到(--base:每條分支 <ref>...<分支> 的檔)的手寫檔兩兩取交集。不算:build graph 宣告的生成檔(governance:generate 重生)、
//       共用檔(待辦正本、變更帳本、目標缺口表:只交草稿)。有交集 → 逐對印檔名、exit 1(串行派或併成一包);沒有 → exit 0。
//   node scripts/gates/static/merge-point.mjs --open-copy <副本資料夾> --from=<來源 repo> --branch=<新分支> --base=<基底 ref> [--node-modules-from=<既有副本>]
//       派工開副本(BL-NEW-3):clone → 開分支 → 照搬 node_modules → 在副本跑 setup-governance-hooks → 讀回 core.hooksPath = .husky,沒接上 = 紅。
//       多包派工的副本一律由這裡開;交件檢查的 hookBindingProblems 是不是由這裡開的副本的兜底。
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

import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import Ajv2020 from 'ajv/dist/2020.js'
import { GOAL_COVERAGE_PATH, GOAL_COVERAGE_SCHEMA_PATH, ITEMS_PATH, SCHEMA_PATH, goalCoverageProblems, ledgerBacklogProblems, quoteCoverageProblems, validateBacklog } from '../../generators/backlog.mjs'
import { ledgerShapeProblems } from '../../../packages/design-system/tools/changes/ledger.mjs'
import { LEDGER_PATH, formatLedgerText, lastReleaseLayoutProblems, replaceLastRelease } from '../../lib/ledger-layout.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
export const DRAFT_SCHEMA_PATH = 'scripts/schemas/shared-drafts.schema.json'
const OPEN = new Set(['open', 'in-progress', 'blocked'])
const SECTIONS = ['changes', 'errata', 'added', 'updated', 'noVisibleChange']
const SETTABLE = ['status', 'title', 'doneRef', 'suggestion', 'orderReason', 'valueGate', 'askUser', 'blockedReason', 'droppedReason', 'quoteCoverage', 'decisions', 'goalLink']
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
        if (SETTABLE.includes(k)) it[k] = v
        else if (k === 'titleAppend') { if (!it.title.includes(v)) it.title += v }
        else if (k === 'unset') for (const f of v) delete it[f]
        else if (k === 'evidenceAdd') { it.evidence ??= []; for (const e of v) if (!it.evidence.includes(e)) it.evidence.push(e) }
        else if (k === 'sourceAdd') { it.source ??= []; for (const s of v) if (!it.source.some((x) => isDeepStrictEqual(x, s))) it.source.push(s) }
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
    }
    entries.forEach((x, i) => {
      scanStrings(x, `${d.pkg} dsChanges[${i}]`, problems)
      ledgerAdds.push({ pkg: d.pkg, index: i, section: x.section, entry: x.entry })
    })
  }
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
  return { problems: [...new Set(problems)], logs, idLog, touched, doc, ledgerText: newLedgerText, coverageText: newCoverageText, summary, carriedOver }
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
export function repoInputs(repo) {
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
// 交件的收據 = --package(本機只跑便宜且只碰本包的,其餘交 PR CI;work-process.md「本機檢查」);不帶 --package 的完整收據是退路,兩種都收。
// 量不到(缺前置、沙箱、高負載逾時)記成沒量到,不算紅(0.1.0-beta.167 holistic-review C2:不再每包各寫 localChecksWaiver)。
export const RECEIPT_COMMAND = 'node scripts/gates/static/ci-steps-for-changes.mjs --base=<包基底> --run --package --receipt=<檔>'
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
  if (lc.fails !== 0 || ![0, 2].includes(lc.exitCode)) problems.push(`本機檢查有紅:fails=${lc.fails}、exitCode=${lc.exitCode}${lc.failed?.length ? `(${lc.failed.join(';')})` : ''}—— 修到 0 再交`)
  // 沒量到(儀器失效)不算過也不算紅:有可讀回的 CI → 交 PR CI 量(呼叫端照印 unmeasuredSteps);沒有 → 沒有人會量它,紅
  const unmeasured = Number.isInteger(lc.unmeasured) ? lc.unmeasured : 0
  if (unmeasured && lc.placement?.ciReadable !== true) problems.push(`沒量到 ${unmeasured} 步而且收據記著讀不到 CI(placement.ciReadable 不是 true)—— 沒有人會量它們,要人看:${(lc.unmeasuredSteps ?? []).join(';')}`)
  else if (!unmeasured && lc.exitCode !== 0 && lc.fails === 0) problems.push(`exitCode=${lc.exitCode} 但沒有紅也沒有沒量到的步驟 —— 收據前後不一致`)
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
 * 回寫(0.1.0-beta.167 item 3):<base>..HEAD 的 commit 提到的未結項,在 doc(套上草稿的待辦正本)裡要跟 base 不同 —— backlog-reconcile R1 那一套
 *(checkPendingMessage,待提交說明給空字串)。InstrumentError(範圍找不到等)照丟,呼叫端判量不到。
 */
export async function draftWriteBackProblems({ repo, base, doc }) {
  const { checkPendingMessage } = await import('./backlog-reconcile.mjs')
  const { errors } = await checkPendingMessage({ repo, spec: `${base}..HEAD`, message: '', headItems: new Map(doc.items.map((i) => [i.id, i])) })
  return errors
}


// 工作樹的 commit 前檢查(2026-12-15,BL-NEW-3):派工開的副本是 git clone 出來的,不帶 core.hooksPath —— 包內每個 commit 都沒跑
// .husky/pre-commit(治理重產),漏重產的生成檔要到收據或合回點的 governance:check 才露出來,多一輪重產與 commit。開副本的程式該在
// checkout 後跑 setup-governance-hooks(governance/memory/reference_auto_mode_sandbox_boundaries.md 第五節早就寫了,副本照樣漏設);
// 交件檢查是每一包都會跑的程式,在沒接上的工作樹直接紅並給指令,不靠開副本的人記得。
export const HOOK_SETUP_COMMAND = 'node scripts/tools/setup-governance-hooks.mjs'

/** @returns {string[]} 這個工作樹沒接上 .husky 的 commit 前檢查 → 一則問題(含要跑的指令);接上了 → 空 */
export function hookBindingProblems(repo) {
  const top = git(repo, ['rev-parse', '--show-toplevel'])
  if (!top.ok) throw new InstrumentError(`讀不到 ${repo} 的 git 工作樹根目錄:${top.err.trim()}`)
  const root = top.out.trim()
  const configured = git(repo, ['config', '--local', '--get-all', 'core.hooksPath'])
  if (!configured.ok && configured.status !== 1) throw new InstrumentError(`讀不到 ${root} 的 core.hooksPath:${configured.err.trim()}`)
  const values = configured.ok ? configured.out.split('\n').filter(Boolean) : []
  if (values.length === 1 && resolve(root, values[0]) === join(root, '.husky') && existsSync(join(root, '.husky', 'pre-commit'))) return []
  return [`這個工作樹沒接上 commit 前檢查(core.hooksPath ${values.length ? `= ${values.join('、')}` : '沒設'},應為 .husky,commit 時不會跑 .husky/pre-commit 的治理重產)—— 在工作樹根目錄跑 ${HOOK_SETUP_COMMAND};之前的 commit 沒經它,跑 npm run governance:generate,有生成檔變動就 commit 補上(之後開副本用 ${OPEN_COPY_COMMAND})`]
}

// ── 開副本(2026-12-15 全盤稽核 S6:166 的 6 個副本、167 的 defer / ssot311 都沒接 commit 前檢查)──────────────
// 副本一律由這裡開,setup-governance-hooks 是開副本的一步、不是派工單上的提醒;跑完用交件檢查同一個 hookBindingProblems 讀回。
// setup 用副本自己的 scripts/tools/setup-governance-hooks.mjs(驗的是副本那份 .husky/pre-commit)。node_modules 照搬既有副本
// (派工副本不重裝;darwin 用 cp -c 寫時複製),只搬副本裡已有上層資料夾的那幾份。
export const OPEN_COPY_COMMAND = 'node scripts/gates/static/merge-point.mjs --open-copy <副本資料夾> --from=<來源 repo> --branch=<新分支> --base=<基底 ref> --node-modules-from=<既有副本>'

function nodeModulesDirs(root, depth = 4, rel = '') {
  const found = []
  for (const entry of readdirSync(rel ? join(root, rel) : root, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === '.git') continue
    const path = rel ? `${rel}/${entry.name}` : entry.name
    if (entry.name === 'node_modules') found.push(path)
    else if (depth > 1) found.push(...nodeModulesDirs(root, depth - 1, path))
  }
  return found
}

function setupHooksWithCopyScript(target) {
  const r = spawnSync(process.execPath, [join(target, 'scripts/tools/setup-governance-hooks.mjs')], { cwd: target, encoding: 'utf8' })
  if (r.status !== 0) throw new InstrumentError(`副本的 setup-governance-hooks 結束碼 ${r.status}:${String(r.stderr || r.stdout).trim().slice(-400)}`)
}

export function runOpenCopy({ dir, from, branch, base, nodeModulesFrom = null, setupHooks = setupHooksWithCopyScript, out = console.log, err = console.error }) {
  if (!dir || !from || !branch || !base) { err(`用法:${OPEN_COPY_COMMAND}(--node-modules-from 可省)`); return 2 }
  const target = resolve(dir)
  if (existsSync(target)) { err(`${target} 已存在 —— 不覆蓋既有副本`); return 2 }
  mkdirSync(dirname(target), { recursive: true })
  const cloned = git(dirname(target), ['clone', '-q', resolve(from), target])
  if (!cloned.ok) throw new InstrumentError(`git clone ${from} 失敗:${cloned.err.trim()}`)
  const switched = git(target, ['switch', '-q', '-c', branch, base])
  if (!switched.ok) { err(`副本 ${target} 開分支 ${branch}(基底 ${base})失敗:${switched.err.trim()}`); return 1 }
  const copied = []
  if (nodeModulesFrom) {
    const source = resolve(nodeModulesFrom)
    for (const path of nodeModulesDirs(source)) {
      if (existsSync(join(target, path)) || !existsSync(dirname(join(target, path)))) continue
      const r = spawnSync('cp', [process.platform === 'darwin' ? '-cR' : '-R', join(source, path), join(target, path)], { encoding: 'utf8' })
      if (r.status !== 0) throw new InstrumentError(`照搬 ${path} 失敗:${String(r.stderr).trim()}`)
      copied.push(path)
    }
  }
  setupHooks(target)
  const problems = hookBindingProblems(target)
  if (problems.length) { for (const p of problems) err(`  ✗ ${p}`); err(`副本 ${target} 開好了,commit 前檢查卻沒接上`); return 1 }
  out(`副本 ${target}:分支 ${branch}(基底 ${base}),core.hooksPath = .husky${copied.length ? `;照搬 node_modules ${copied.length} 份` : ''}`)
  return 0
}


export const TRACKING_MARK = '記追蹤'

/** 報告裡標了「記追蹤」的行,每一行要寫一個草稿裡有的待辦編號(BL-537)。回傳問題清單(空 = 都對到)。純函式。 */
export function reportTrackingProblems(reportText, raw, label = 'report') {
  const ids = new Set([...(raw?.backlog ?? []).map((u) => u.id), ...(raw?.newItems ?? []).map((n) => n.id)])
  const problems = []
  String(reportText).split('\n').forEach((line, i) => {
    if (!line.includes(TRACKING_MARK)) return
    const refs = [...new Set(line.match(/\bBL-(?:\d{3}|NEW-\d+)\b/g) ?? [])]
    if (refs.some((r) => ids.has(r))) return
    problems.push(`${label}:${i + 1} 標了「${TRACKING_MARK}」,${refs.length ? `提到的 ${refs.join('、')} 都不在草稿裡` : '沒寫待辦編號'} —— 非必修發現以草稿交件(併進既有未結項寫 evidenceAdd,否則 newItems 佔號 BL-NEW-<n>),這一行寫上那個編號(work-process.md「每一包」第 6 點)`)
  })
  return problems
}

/**
 * 交件沒有收據時印的那一句(0.1.0-beta.167 BL-NEW-3;work-process.md「本機檢查」「合回點一次合一包、那一輪 CI 讀完才推下一包時,紅的就是那一包,不另交收據」)。
 * 交件不因缺收據紅;合回點(runApply)照舊:沒有 localChecks 又沒寫 localChecksWaiver → 紅(幾包同一輪 CI 時各包仍交收據)。
 */
export const NO_RECEIPT_NOTICE = '本機收據不交,合回點由 PR CI 取代(manifest 的 localChecksWaiver 記 run id)'

export async function runCheckDraft({ repo = ROOT, file, pkg, base: baseRef = null, report = null, out = console.log, err = console.error, hookProblems = hookBindingProblems }) {
  let raw
  try { raw = JSON.parse(readFileSync(resolve(file), 'utf8')) } catch (e) { err(`讀不到草稿 ${file}:${e.message}`); return 2 }
  let reportText = null
  if (report) { try { reportText = readFileSync(resolve(report), 'utf8') } catch (e) { err(`讀不到報告 ${report}:${e.message}`); return 2 } }
  const inputs = repoInputs(repo)
  const version = dsVersion(repo)
  const { sha } = defaultVerifiedAt(repo)
  const res = applyDrafts({ version, drafts: [{ pkg: pkg ?? file, raw }], ...inputs, verifiedAt: sha })
  // 收據:有就照驗;沒有 = 一次合一包、收據由那一輪 PR CI 取代(BL-NEW-3)—— 交件不紅,印清楚;合回點(--apply)驗 manifest 的 localChecksWaiver
  if (raw.localChecks == null) out(`  ⓘ ${pkg ?? file}:${NO_RECEIPT_NOTICE}。幾包同一輪 CI 時合回點照舊要收據(${RECEIPT_COMMAND})`)
  else for (const p of localChecksProblems(raw.localChecks, { repo, mode: 'check-draft' })) res.problems.push(`${pkg ?? file} localChecks:${p}`)
  // 回寫(item 3):這一包自己的 commit(收據 base..HEAD)提到的未結項,套上草稿之後要有回寫 —— 同 backlog-reconcile R1,整合分支的 CI 也這樣判
  // 區間起點 = 收據的 base;一次合一包、收據由 PR CI 取代(work-process.md「本機檢查」)時沒有收據,交件帶 --base=<包基底>
  let base = raw.localChecks?.base
  if (baseRef) { const r = git(repo, ['rev-parse', '--verify', `${baseRef}^{commit}`]); if (!r.ok) { err(`  ✗ --base=${baseRef} 解不出 commit:${r.err.trim()}`); return 2 } base = r.out.trim() }
  if (res.doc && !base) out(`  ⚠ 回寫檢查沒跑:草稿沒有收據,也沒帶 --base=<包基底>(沒量到,不是通過)`)
  if (res.doc && /^[0-9a-f]{40}$/.test(base ?? '')) {
    try {
      for (const e of await draftWriteBackProblems({ repo, base, doc: res.doc })) res.problems.push(`${pkg ?? file} 回寫(${base.slice(0, 8)}..HEAD,套上這份草稿之後;整合分支 CI 的 backlog-reconcile 同一套):${e}`)
    } catch (e) { err(`  ✗ 回寫檢查量不到:${e.message}`); return 2 }
  }
  for (const p of hookProblems(repo)) res.problems.push(`${pkg ?? file} 工作樹:${p}`)
  if (reportText !== null) for (const p of reportTrackingProblems(reportText, raw, report)) res.problems.push(`${pkg ?? file} ${p}`)
  out(`=== 共用檔草稿交件檢查(${file};對 ${version} 試套,不寫檔${reportText !== null ? `;報告 ${report} 的「${TRACKING_MARK}」逐行對草稿` : ''})===`)
  printResult(res, { out, err })
  if (res.problems.length) { err(`草稿 FAIL:${res.problems.length} 項(形狀:${DRAFT_SCHEMA_PATH})`); return 1 }
  out('草稿 PASS')
  return 0
}

export async function runApply({ repo = ROOT, manifestPath, only = null, dryRun = false, generate = true, verifiedAt = null, messageFile = null, out = console.log, err = console.error }) {
  let manifest
  try { manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) } catch (e) { err(`讀不到 manifest ${manifestPath}:${e.message}`); return 2 }
  const mProblems = []
  for (const k of Object.keys(manifest)) if (!['$comment', 'version', 'drafts'].includes(k)) mProblems.push(`manifest:不認得的欄位「${k}」(只有 version、drafts)`)
  if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/.test(manifest.version || '')) mProblems.push('manifest.version 不是版號')
  if (!Array.isArray(manifest.drafts)) mProblems.push('manifest.drafts 要是陣列')
  for (const [i, d] of (manifest.drafts ?? []).entries()) {
    for (const k of Object.keys(d)) if (!['pkg', 'path', 'pending', 'localChecksWaiver', 'reviewChecks'].includes(k)) mProblems.push(`manifest.drafts[${i}]:不認得的欄位「${k}」(只有 pkg、path、pending、localChecksWaiver、reviewChecks)`)
    if ('localChecksWaiver' in d && (typeof d.localChecksWaiver !== 'string' || d.localChecksWaiver.trim().length < 6)) mProblems.push(`manifest.drafts[${i}](${d.pkg}):localChecksWaiver 要寫理由(至少 6 個字)`)
    if (typeof d.pkg !== 'string' || !d.pkg) mProblems.push(`manifest.drafts[${i}]:沒有 pkg`)
    if (!d.pending && typeof d.path !== 'string') mProblems.push(`manifest.drafts[${i}](${d.pkg}):沒有 path`)
  }
  if (only && !(manifest.drafts ?? []).some((d) => d.pkg === only)) mProblems.push(`--only=${only}:manifest 沒有這一包(有 ${(manifest.drafts ?? []).map((d) => d.pkg).join('、')})`)
  if (mProblems.length) { for (const p of mProblems) err(`  ✗ ${p}`); return 2 }
  const baseDir = dirname(manifestPath)
  const drafts = []
  for (const d of manifest.drafts.filter((x) => !x.pending && (!only || x.pkg === only))) {
    try { drafts.push({ pkg: d.pkg, raw: JSON.parse(readFileSync(resolve(baseDir, d.path), 'utf8')), waiver: d.localChecksWaiver ?? null, review: d.reviewChecks }) } catch (e) { err(`  ✗ ${d.pkg}:讀不到草稿 ${d.path}:${e.message}`); return 2 }
  }
  const inputs = repoInputs(repo)
  const va = verifiedAt ? { sha: verifiedAt, ref: '--verified-at' } : defaultVerifiedAt(repo)
  if (!/^[0-9a-f]{7,40}$/.test(va.sha)) { err(`verifiedAt「${va.sha}」不是 commit 短碼`); return 2 }
  const res = applyDrafts({ version: manifest.version, drafts, ...inputs, verifiedAt: va.sha })
  out(`=== 合回點套共用檔草稿(版本 ${manifest.version};verifiedAt = ${va.sha}(${va.ref});${drafts.length} 份)===`)
  if (only) out(`--only=${only}:只套這一包(其餘 ${manifest.drafts.length - 1} 列不動)`)
  for (const d of manifest.drafts.filter((x) => x.pending && (!only || x.pkg === only))) out(`待補 ${d.pkg}:${d.pending}(這一列沒有套)`)
  for (const d of drafts) {
    if (d.waiver) { out(`不驗本機檢查收據 ${d.pkg}:${d.waiver}`); continue }
    for (const p of localChecksProblems(d.raw.localChecks, { repo, mode: 'apply' })) res.problems.push(`${d.pkg} localChecks:${p}`)
    for (const p of reviewChecksProblems(d.review, d.raw.localChecks, { repo, baseDir })) res.problems.push(`${d.pkg} reviewChecks:${p}`)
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

// ── 派工前查手寫檔交集(BL-322)────────────────────────────────────────────────
// 錨:0.1.0-beta.161 相依的小包平行派,合回時撞手寫檔衝突退回 —— trig2c 5 檔、cost 7 檔(兩次)、lists、trace 各多一輪來回(BL-322 evidence[0])。
// 生成檔(取一邊後 governance:generate 重生)與共用檔(各包只交草稿、合回時 --apply 套)不會讓合回退回,不算;其餘一律算(寧多勿少)。
/** 只交草稿的共用檔(work-process.md「合回點」;--apply 套進去的那三份) */
export const SHARED_DRAFT_FILES = Object.freeze([ITEMS_PATH, LEDGER_PATH, GOAL_COVERAGE_PATH])

/**
 * 純函式:各包的檔 → 兩兩的手寫檔交集。files 可寫資料夾(以 / 結尾 = 底下全部),兩邊任一邊是資料夾、另一邊在它底下就算交集(印較具體的那個)。
 * @param {{ packages: { pkg: string, files: string[] }[], isGenerated: (path: string) => boolean, shared?: readonly string[] }} input
 * @returns {{ pairs: { a: string, b: string, files: string[] }[], excluded: { path: string, why: string }[] }}
 */
export function handwrittenOverlap({ packages, isGenerated, shared = SHARED_DRAFT_FILES }) {
  const excluded = new Map()
  const keep = (path) => {
    if (shared.includes(path)) { excluded.set(path, '共用檔:各包只交草稿,合回時 --apply 套'); return false }
    if (!path.endsWith('/') && isGenerated(path)) { excluded.set(path, 'build graph 宣告的生成檔:取一邊後 governance:generate 重生'); return false }
    return true
  }
  const lists = packages.map(({ pkg, files }) => ({ pkg, files: [...new Set(files)].filter(keep) }))
  const meets = (x, y) => (x === y ? x : x.endsWith('/') && y.startsWith(x) ? y : y.endsWith('/') && x.startsWith(y) ? x : null)
  const pairs = []
  for (let i = 0; i < lists.length; i += 1) {
    for (let j = i + 1; j < lists.length; j += 1) {
      const files = new Set()
      for (const x of lists[i].files) for (const y of lists[j].files) { const hit = meets(x, y); if (hit) files.add(hit) }
      if (files.size) pairs.push({ a: lists[i].pkg, b: lists[j].pkg, files: [...files].sort() })
    }
  }
  return { pairs, excluded: [...excluded].map(([path, why]) => ({ path, why })) }
}

/** --overlap:讀 plan.json(派工前)或各分支實際改到的檔(--base),印兩兩交集;有交集 exit 1 */
export async function runOverlap({ repo = ROOT, planPath = null, base = null, branches = [], isGenerated = null, out = console.log, err = console.error }) {
  let packages
  if (planPath) {
    let plan
    try { plan = JSON.parse(readFileSync(planPath, 'utf8')) } catch (e) { err(`讀不到派工計畫 ${planPath}:${e.message}`); return 2 }
    const ok = Array.isArray(plan?.packages) && plan.packages.length >= 2 && plan.packages.every((x) => typeof x?.pkg === 'string' && x.pkg && Array.isArray(x.files) && x.files.every((f) => typeof f === 'string' && f && !f.startsWith('/')))
    if (!ok) { err('派工計畫形狀不對:要 { "packages": [{ "pkg": "<包名>", "files": ["<repo 相對路徑或以 / 結尾的資料夾>"] }, …] },至少兩包'); return 2 }
    packages = plan.packages
  } else {
    if (!base || branches.length < 2) { err('用法:--overlap <plan.json>,或 --overlap --base=<ref> <分支> <分支> …(至少兩條)'); return 2 }
    packages = []
    for (const br of branches) {
      const r = git(repo, ['diff', '--name-only', '-z', `${base}...${br}`])
      if (!r.ok) { err(`讀不到 ${base}...${br} 的改動:${r.err.trim().slice(0, 160)}`); return 2 }
      packages.push({ pkg: br, files: r.out.split('\0').filter(Boolean) })
    }
  }
  const { pairs, excluded } = handwrittenOverlap({ packages, isGenerated: isGenerated ?? await generatedPredicate(repo) })
  out(`手寫檔交集(BL-322):${packages.length} 包、各 ${packages.map((x) => `${x.pkg} ${x.files.length} 檔`).join(' / ')}`)
  if (excluded.length) out(`  不算 ${excluded.length} 檔(例 ${excluded[0].path}:${excluded[0].why})`)
  for (const pr of pairs) out(`  ✗ ${pr.a} × ${pr.b}:${pr.files.length} 檔 —— ${pr.files.join(', ')}`)
  if (pairs.length) { out(`有交集 ${pairs.length} 對 → 串行派或併成一包(work-process.md「合回點」)`); return 1 }
  out('沒有交集:可以平行派')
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
  // BL-533:goalLink 可由草稿整個取代(重判 none)。對照組:舊形狀(草稿 schema 沒有 goalLink)→ 拒收;新形狀 → 套上去、正本判定綠;
  // 對到不存在的組成 → 正本同一套判定紅並指名該項
  const noneItem = items.find((it) => Number(it.id.slice(3)) > 438 && it.goalLink?.none && (it.kind === 'engineering' || it.kind === 'consumer-report'))
  const withMeans = cov.blocks.flatMap((block) => (block.components || []).filter((component) => (component.means || []).length).map((component) => ({ block: block.id, component: component.id })))[0]
  expect(Boolean(noneItem && withMeans), `對照組前提:正本有 438 號之後寫 none 的項(${noneItem?.id})、缺口表有有手段的組成(${withMeans?.block}/${withMeans?.component})`)
  const oldDraftSchema = JSON.parse(readText(ROOT, DRAFT_SCHEMA_PATH))
  delete oldDraftSchema.$defs.update.properties.goalLink
  const relink = { backlog: [{ id: noneItem.id, goalLink: withMeans }] }
  res = applyDrafts({ ...base, draftSchema: oldDraftSchema, drafts: [{ pkg: 'govdocs', raw: structuredClone(relink) }] })
  expect(has(res, `govdocs backlog[0](${noneItem.id}):不認得的欄位「goalLink」`), '舊形狀(草稿 schema 沒有 goalLink)→ 拒收並指名(改前)')
  res = run(relink, 'govdocs')
  expect(res.problems.length === 0 && isDeepStrictEqual(res.doc.items.find((it) => it.id === noneItem.id).goalLink, withMeans), `goalLink 由 none 改對到 ${withMeans.block}/${withMeans.component} → 套上去、正本判定綠(實得 ${res.problems.slice(0, 2).join(' | ')})`)
  res = run({ backlog: [{ id: noneItem.id, goalLink: { block: withMeans.block, component: 'selftest-no-such-component' } }] }, 'govdocs')
  expect(res.problems.some((p) => p.includes(noneItem.id) && p.includes('selftest-no-such-component')), `goalLink 對到不存在的組成 → 紅並指名 ${noneItem.id}(實得 ${res.problems.slice(0, 2).join(' | ')})`)
  // BL-537:報告裡標「記追蹤」的每一行都要寫一個草稿裡有的編號
  const trackDraft = { backlog: [{ id: engOpen.id, evidenceAdd: ['x'] }], newItems: [{ id: 'BL-NEW-2' }] }
  const trackReport = [
    '# 報告',
    `| N1 | 閘頭少一句 | 記追蹤 → ${engOpen.id} evidenceAdd |`,
    '| N2 | 新的問題 | 記追蹤 → BL-NEW-2 |',
    '| N3 | 只寫在散文 | 記追蹤 |',
    `| N4 | 寫了別的編號 | 記追蹤 → BL-${'888'} |`,
    '| N5 | 必修 | 已修 |',
  ].join('\n')
  const trackProblems = reportTrackingProblems(trackReport, trackDraft, 'r.md')
  expect(trackProblems.length === 2 && trackProblems[0].startsWith('r.md:4 ') && trackProblems[0].includes('沒寫待辦編號') && trackProblems[1].startsWith('r.md:5 ') && trackProblems[1].includes(`BL-${'888'} 都不在草稿裡`),
    `報告「記追蹤」逐行對草稿:對到既有項 / 佔號的兩行綠,沒寫編號與編號不在草稿的兩行紅並指名行號(實得 ${trackProblems.join(' | ')})`)
  expect(reportTrackingProblems(trackReport.replace(/記追蹤/g, '已修'), {}, 'r.md').length === 0, '沒有標「記追蹤」的報告 → 不要求草稿')
  {
    const tdir = mkdtempSync(join(tmpdir(), 'merge-point-report-'))
    writeFileSync(join(tdir, 'd.json'), JSON.stringify(trackDraft))
    writeFileSync(join(tdir, 'r.md'), trackReport)
    const said = []
    await runCheckDraft({ repo: ROOT, file: join(tdir, 'd.json'), report: join(tdir, 'r.md'), out: () => {}, err: (m) => said.push(m) })
    expect(said.some((m) => m.includes('r.md:4 標了「記追蹤」')), '接線:--check-draft --report 把報告的「記追蹤」問題印出來(r.md:4)')
  }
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
  expect(hasP(lcp(undefined, 'apply'), '沒有 localChecks') && hasP(lcp(undefined, 'apply'), RECEIPT_COMMAND), '合回:沒有收據 → 紅,訊息給出要跑的指令(交件不呼叫這一支判缺收據,見下面 runCheckDraft 端到端)')
  const redRun = [...okRun, { index: 3, jobName: 'Verify browser(DataTable pixel baseline gate)', step: 'Pixel baseline', status: 'FAIL' }]
  expect(hasP(lcp(receipt({}, redRun), 'apply'), 'fails=1') && hasP(lcp(receipt({}, redRun), 'apply'), 'DataTable pixel baseline gate'), '收據有紅(PR #190 那一型:列了沒跑 / 跑了是紅)→ 紅,指名哪一步')
  expect(hasP(lcp(receipt({ dirty: true }), 'check-draft'), 'dirty: true'), '工作樹有未提交改動時跑的收據 → 紅')
  expect(hasP(lcp(receipt({ head: prevHead, base: prevHead }), 'check-draft'), '之後又 commit 了'), '交件:收據跑在較早的 commit(之後又 commit)→ 紅')
  expect(lcp(receipt({ head: prevHead, base: prevHead }), 'apply').length === 0, '對照:同一張較早的收據在合回時只要已合進來就收(合回驗「合進來了」,交件才驗「最後一個」)')
  expect(hasP(lcp(receipt({ head: vis2Tip, base: prevHead }), 'apply'), '還沒合進這一條'), '合回:收據的 head 不在這一條(那一包還沒合)→ 紅')
  expect(hasP(lcp(receipt({ base: vis2Tip }), 'apply'), '不是 head'), '收據的 base 不是 head 的祖先(--base 寫錯)→ 紅')
  expect(hasP(lcp(receipt({ head: 'f'.repeat(40) }), 'apply'), '找不到'), '收據的 head 在 repo 找不到 → 紅')
  // 0.1.0-beta.167 C2:沒量到(儀器失效)不算紅;有可讀回的 CI → 收(交 CI 量),讀不到 → 紅。cites 紅 5 格 / codemod 紅 1 格那一型不再要 localChecksWaiver
  const unRun = [...okRun, { index: 3, jobName: 'Hook CI replay', step: 'Replay blocking hooks', status: 'UNMEASURED', why: '高負載逾時,低負載單格重跑再判' }]
  const withCi = (ciReadable) => ({ placement: { ledger: 'governance/merge-points/ledger.json', ciReadable, thresholdSeconds: ciReadable ? 1212.5 : null, basis: [] } })
  expect(lcp(receipt(withCi(true), unRun), 'check-draft').length === 0, `沒量到 1 步、收據記著有可讀回的 CI → 收(交 PR CI 量)(實得 ${lcp(receipt(withCi(true), unRun), 'check-draft').join(' | ')})`)
  expect(hasP(lcp(receipt(withCi(false), unRun), 'check-draft'), '沒有人會量它們'), '對照:同一張收據讀不到 CI → 紅(沒量到不能默默放行)')
  expect(hasP(lcp(receipt({}, unRun), 'apply'), '沒有人會量它們'), '對照:舊收據沒有 placement(不知道有沒有 CI)→ 紅')
  expect(hasP(lcp(receipt(withCi(true), [...unRun, { index: 4, jobName: 'J', step: 'real', status: 'FAIL' }]), 'apply'), 'fails=1'), '沒量到不會把同一張收據的真紅吃掉')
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
    writeFileSync(join(mdir, 'm.json'), JSON.stringify({ version, drafts: [{ pkg: 'syn', path: 'syn.json', ...entry }] }))
    const said = []
    const code = await runApply({ repo: ROOT, manifestPath: join(mdir, 'm.json'), dryRun: true, generate: false, verifiedAt: '0000000', out: (m) => said.push(m), err: (m) => said.push(m) })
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
  // 工作樹有沒有接上 commit 前檢查由下一段在臨時 repo 兩面驗;這裡的端到端不看跑 selftest 的那份 checkout(CI 的 checkout 本來就沒設 hooksPath)
  const checkWith = async (draft, hookProblems = () => [], base = null) => {
    writeFileSync(join(mdir, 'c.json'), JSON.stringify(draft))
    const said = []
    const code = await runCheckDraft({ repo: ROOT, file: join(mdir, 'c.json'), pkg: 'syn', base, out: (m) => said.push(m), err: (m) => said.push(m), hookProblems })
    return { code, said: said.join('\n') }
  }
  let cr = await checkWith(good)
  // BL-NEW-3(0.1.0-beta.167):一次合一包時不另交收據 —— 交件沒有收據不紅、印清楚;合回點沒寫 localChecksWaiver 照紅(上面 applyWith({}) 那一格)
  expect(cr.code === 0 && cr.said.includes(`syn:${NO_RECEIPT_NOTICE}`) && !cr.said.includes('syn localChecks:沒有 localChecks'), `交件:草稿沒有收據 → 不紅、印「${NO_RECEIPT_NOTICE}」(實得 exit ${cr.code}:${cr.said.split('\n').filter((l) => l.includes('✗')).join(' | ')})`)
  {
    const badReceipt = await checkWith({ ...good, localChecks: buildReceipt({ base: rootHead, head: rootHead, dirty: true, files: 1, results: okRun, exitCode: 0 }) })
    expect(badReceipt.code === 1 && !badReceipt.said.includes(NO_RECEIPT_NOTICE), `對照:交了收據就照驗 —— 收據有問題仍紅、不印「不交」那一句(實得 exit ${badReceipt.code})`)
  }
  // 一次合一包、收據由 PR CI 取代時沒有收據:回寫區間改由 --base 給(三面:不帶 → 明列沒跑;帶 → 跑、不再列;解不出 → exit 2)
  expect(cr.said.includes('回寫檢查沒跑'), `交件:沒收據也沒帶 --base → 明列「回寫檢查沒跑」,不默默當過(實得 ${cr.said})`)
  cr = await checkWith(good, () => [], rootHead)
  expect(!cr.said.includes('回寫檢查沒跑') && cr.said.includes(NO_RECEIPT_NOTICE), `交件:沒收據、帶 --base → 回寫照跑(收據不交照印,放行與否由協調者的 manifest 定;實得 ${cr.said})`)
  cr = await checkWith(good, () => [], 'no-such-ref-placement')
  expect(cr.code === 2 && cr.said.includes('解不出 commit'), `交件:--base 解不出 → exit 2(量不到,不是紅也不是過;實得 exit ${cr.code})`)
  cr = await checkWith({ ...good, localChecks: buildReceipt({ base: rootHead, head: rootHead, dirty: false, files: 1, results: okRun, exitCode: 0 }) })
  expect(cr.code === 0, `交件:收據 head = 這個工作樹的 HEAD、0 紅 → 收(實得 exit ${cr.code}:${cr.said.split('\n').filter((l) => l.includes('✗')).join(' | ')})`)
  cr = await checkWith({ ...good, localChecks: buildReceipt({ base: rootHead, head: rootHead, dirty: false, files: 1, results: okRun, exitCode: 0 }) }, hookBindingProblems.bind(null, dir))
  expect(cr.code === 1 && cr.said.includes(`syn 工作樹:`) && cr.said.includes(HOOK_SETUP_COMMAND), `交件:同一份合格草稿,工作樹沒接上 commit 前檢查 → 拒收並給指令(實得 exit ${cr.code})`)
  // 工作樹的 commit 前檢查(BL-NEW-3):臨時 repo 是 git init 出來的,跟 git clone 開的副本一樣沒有 core.hooksPath
  const hooked = () => hookBindingProblems(dir)
  expect(hooked().length === 1 && hooked()[0].includes('沒設') && hooked()[0].includes(HOOK_SETUP_COMMAND), `沒設 core.hooksPath(git clone 開的副本)→ 紅,給 setup 指令(實得 ${hooked().join(' | ')})`)
  write({ '.husky/pre-commit': '#!/usr/bin/env sh\nexit 0\n' })
  g('config', 'core.hooksPath', '/dev/null')
  expect(hooked().length === 1 && hooked()[0].includes('/dev/null'), `core.hooksPath 指到別處(/dev/null)→ 紅並印出現值(實得 ${hooked().join(' | ')})`)
  g('config', 'core.hooksPath', '.husky')
  expect(hooked().length === 0, `core.hooksPath = .husky、.husky/pre-commit 在 → 收(實得 ${hooked().join(' | ')})`)
  g('config', '--unset', 'core.hooksPath')
  expect(hooked().length === 1, '對照:拿掉設定 → 回到紅')
  // 開副本(S6):從臨時 repo clone,setup 一步換成替身(真的 setup 驗的是 repo 自己那份 .husky/pre-commit;它的兩面在 test-setup-governance-hooks.mjs),
  // 讀回用同一個 hookBindingProblems
  g('commit', '-q', '-m', 'husky')
  const huskyBranch = g('rev-parse', '--abbrev-ref', 'HEAD')
  const nmSource = mkdtempSync(join(tmpdir(), 'merge-point-nm-'))
  mkdirSync(join(nmSource, 'node_modules', 'pkg'), { recursive: true }); writeFileSync(join(nmSource, 'node_modules', 'pkg', 'index.js'), 'x')
  mkdirSync(join(nmSource, 'scripts', 'data', 'node_modules'), { recursive: true })
  mkdirSync(join(nmSource, 'nowhere', 'node_modules'), { recursive: true })
  const copyRoot = mkdtempSync(join(tmpdir(), 'merge-point-copies-'))
  const open = (name, setupHooks) => { const said = []; const code = runOpenCopy({ dir: join(copyRoot, name), from: dir, branch: `pkg/t-${name}`, base: `origin/${huskyBranch}`, nodeModulesFrom: nmSource, setupHooks, out: (m) => said.push(m), err: (m) => said.push(m) }); return { code, said: said.join('\n'), target: join(copyRoot, name) } }
  let oc = open('ok', (target) => { git(target, ['config', 'core.hooksPath', '.husky']) })
  expect(oc.code === 0 && hookBindingProblems(oc.target).length === 0 && git(oc.target, ['branch', '--show-current']).out.trim() === 'pkg/t-ok', `開副本:setup 接上 → exit 0、分支開好、讀回收(實得 exit ${oc.code}:${oc.said})`)
  expect(existsSync(join(oc.target, 'node_modules', 'pkg', 'index.js')) && existsSync(join(oc.target, 'scripts', 'data', 'node_modules')) && !existsSync(join(oc.target, 'nowhere')), '開副本:照搬 node_modules(副本沒有上層資料夾的那份不搬)')
  oc = open('nohook', () => {})
  expect(oc.code === 1 && oc.said.includes('沒接上') && oc.said.includes(HOOK_SETUP_COMMAND), `開副本:setup 那一步沒接上 → 讀回紅(exit 1)並給指令(實得 exit ${oc.code})`)
  oc = open('ok', () => {})
  expect(oc.code === 2 && oc.said.includes('已存在'), '開副本:資料夾已存在 → 不覆蓋(exit 2)')

  // ── 回寫(item 3):677f4612 R1 BL-527 那一型 —— 包的 commit 提到未結項、待辦正本沒回寫 → 整合分支 CI 紅;交件時套上草稿再判(兩面)
  {
    const wb = mkdtempSync(join(tmpdir(), 'merge-point-writeback-'))
    const w = (...a) => { const r = spawnSync('git', a, { cwd: wb, encoding: 'utf8' }); if (r.status !== 0) throw new Error(r.stderr); return r.stdout.trim() }
    const item = (status, evidence = []) => ({ id: 'BL-527', title: 'hook 測試只跑改到的那幾支', status, evidence })
    w('init', '-q'); w('config', 'user.email', 's@t'); w('config', 'user.name', 's')
    mkdirSync(join(wb, dirname(ITEMS_PATH)), { recursive: true })
    writeFileSync(join(wb, ITEMS_PATH), JSON.stringify({ items: [item('open')] }))
    w('add', '-A'); w('commit', '-q', '-m', 'base')
    const wbBase = w('rev-parse', 'HEAD')
    writeFileSync(join(wb, 'x.txt'), '1'); w('add', '-A'); w('commit', '-q', '-m', 'hook 測試只跑改到的那幾支(BL-527)')
    const asIs = await draftWriteBackProblems({ repo: wb, base: wbBase, doc: { items: [item('open')] } })
    expect(asIs.some((e) => e.startsWith('R1 BL-527')), `回寫:commit 提到 BL-527、草稿沒回寫 → 紅(677f4612 那一型;實得 ${asIs.join(' | ')})`)
    const applied = await draftWriteBackProblems({ repo: wb, base: wbBase, doc: { items: [item('done', ['167 做完'])] } })
    expect(applied.length === 0, `回寫:草稿套上去 BL-527 有回寫 → 綠(實得 ${applied.join(' | ')})`)
  }

  // ── 派工前手寫檔交集(BL-322):b161 cost 那一型(兩包都改 defense-health.mjs)→ 指名;只碰共用檔 / 生成檔 → 不算;資料夾對檔 → 算(兩面)
  const genStub = (path) => path.startsWith('.claude/') || path === 'governance/generated/control-plane.json'
  let ov = handwrittenOverlap({ isGenerated: genStub, packages: [
    { pkg: 'cost', files: ['scripts/lib/defense-health.mjs', ITEMS_PATH, '.claude/rules/work-process.md'] },
    { pkg: 'trig2c', files: ['scripts/lib/defense-health.mjs', 'scripts/tools/release-orchestrator.mjs', ITEMS_PATH] },
    { pkg: 'lists', files: [ITEMS_PATH, LEDGER_PATH, '.claude/rules/work-process.md', 'governance/generated/control-plane.json'] },
  ] })
  expect(ov.pairs.length === 1 && ov.pairs[0].a === 'cost' && ov.pairs[0].b === 'trig2c' && ov.pairs[0].files.join() === 'scripts/lib/defense-health.mjs', `交集:兩包都改同一支手寫檔 → 只指名那一對那一檔(實得 ${JSON.stringify(ov.pairs)})`)
  expect(ov.excluded.some((x) => x.path === ITEMS_PATH) && ov.excluded.some((x) => x.path === '.claude/rules/work-process.md'), '交集:共用檔與生成檔不算,並列出不算的理由')
  ov = handwrittenOverlap({ isGenerated: () => false, packages: [{ pkg: 'a', files: ['packages/design-system/ds-canonical/rules/'] }, { pkg: 'b', files: ['packages/design-system/ds-canonical/rules/work-process.md'] }] })
  expect(ov.pairs.length === 1 && ov.pairs[0].files[0] === 'packages/design-system/ds-canonical/rules/work-process.md', '交集:一包寫資料夾、另一包寫它底下的檔 → 算,印較具體的檔')
  ov = handwrittenOverlap({ isGenerated: () => false, packages: [{ pkg: 'a', files: ['scripts/lib/a.mjs'] }, { pkg: 'b', files: ['scripts/lib/ab.mjs', 'scripts/lib/a.mjs.bak'] }] })
  expect(ov.pairs.length === 0, '交集:只是路徑前綴相同的不同檔 → 不算(對照組)')
  {
    const said = []
    const planFile = join(mkdtempSync(join(tmpdir(), 'merge-point-overlap-')), 'plan.json')
    writeFileSync(planFile, JSON.stringify({ packages: [{ pkg: 'x', files: ['scripts/lib/defense-health.mjs'] }, { pkg: 'y', files: ['scripts/lib/defense-health.mjs'] }] }))
    let oc = await runOverlap({ repo: ROOT, planPath: planFile, isGenerated: () => false, out: (m) => said.push(m), err: (m) => said.push(m) })
    expect(oc === 1 && said.some((l) => l.includes('✗ x × y:1 檔')), `--overlap 端到端:有交集 → exit 1 並指名(實得 exit ${oc})`)
    writeFileSync(planFile, JSON.stringify({ packages: [{ pkg: 'x', files: ['scripts/lib/a.mjs'] }, { pkg: 'y', files: ['scripts/lib/b.mjs'] }] }))
    oc = await runOverlap({ repo: ROOT, planPath: planFile, isGenerated: () => false, out: () => {}, err: () => {} })
    expect(oc === 0, `--overlap 端到端:沒有交集 → exit 0(實得 exit ${oc})`)
    writeFileSync(planFile, JSON.stringify({ packages: [{ pkg: 'x', files: ['scripts/lib/a.mjs'] }] }))
    oc = await runOverlap({ repo: ROOT, planPath: planFile, isGenerated: () => false, out: () => {}, err: () => {} })
    expect(oc === 2, `--overlap:只有一包 / 形狀不對 → 用法錯 exit 2,不當成沒有交集(實得 exit ${oc})`)
    const gen = await generatedPredicate(ROOT)
    expect(gen('.claude/rules/work-process.md') && !gen('scripts/lib/defense-health.mjs'), '--overlap 量具拿得到資料:真 build graph 認得生成檔(.claude 規則檢視)、不把手寫檔當生成檔')
  }

  console.log(fails.length ? `merge-point selftest FAIL:${fails.length} 組不如預期` : 'merge-point selftest PASS')
  return fails.length ? 1 : 0
}

const isMain = isDirectRun(import.meta.url)
if (isMain) {
  const args = process.argv.slice(2)
  const flag = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3)
  const positional = args.filter((a) => !a.startsWith('--'))
  const repo = flag('repo') ? resolve(flag('repo')) : ROOT
  let code = 2
  try {
    if (args.includes('--selftest')) code = await selftest()
    else if (args.includes('--check-draft') && positional[0]) code = await runCheckDraft({ repo, file: positional[0], pkg: flag('pkg'), base: flag('base') ?? null, report: flag('report') ?? null })
    else if (args.includes('--apply') && positional[0]) code = await runApply({ repo, manifestPath: resolve(positional[0]), only: flag('only') ?? null, dryRun: args.includes('--dry-run'), generate: !args.includes('--no-generate'), verifiedAt: flag('verified-at') ?? null, messageFile: flag('message') ?? null })
    else if (args.includes('--format-ledger')) code = runFormatLedger({ repo, base: flag('base') ?? 'HEAD' })
    else if (args.includes('--resolutions')) code = await runResolutions({ repo, spec: args.includes('--staged') ? '--staged' : positional[0] ?? 'auto' })
    else if (args.includes('--overlap')) code = await runOverlap({ repo, planPath: flag('base') ? null : (positional[0] ? resolve(positional[0]) : null), base: flag('base') ?? null, branches: flag('base') ? positional : [] })
    else if (args.includes('--open-copy')) code = runOpenCopy({ dir: positional[0], from: flag('from'), branch: flag('branch'), base: flag('base'), nodeModulesFrom: flag('node-modules-from') ?? null })
    else console.error('用法:見 scripts/gates/static/merge-point.mjs 檔頭(--check-draft / --apply / --format-ledger / --resolutions / --overlap / --open-copy / --selftest)')
  } catch (e) {
    if (e instanceof InstrumentError) { console.error(`merge-point 儀器失效:${e.message}`); code = 2 } else throw e
  }
  process.exit(code)
}
