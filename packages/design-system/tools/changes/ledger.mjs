// 變更帳本(ds-changes.json)的唯一讀法 —— 隨 npm 出貨(tools/),消費端的升版指令與 DS 端的閘 / 發布說明讀同一支。
//
// 帳本住 `packages/design-system/ds-changes.json`(出貨後 = node_modules/@qijenchen/design-system/ds-changes.json)。
// 每節的鍵 = **含這些變更的那個版本號**(下一次發布的版本);節只加不刪,已發布的節逐位元不再改,寫錯用新節的 errata 更正。
// 一節 = { changes(破壞性變更), errata?, added?(新增), updated?(行為與畫面變更), noVisibleChange?(改到預覽看得見的檔、消費端看不到差異的豁免) };
// 每個條目(含 noVisibleChange)可帶 backlog: ["BL-###"] = 它解掉的 DS 待辦編號;已發布節的條目由新節的 errata { supersedes, backlog } 補登。
// changes 條目可帶 externalMajors: ["<npm 套件名>"] = 這一條來自 DS 把底下這個外部套件換了大版(消費端自己直接相依它的要跟上同一個大版);
// 升版指令只認這個欄位對齊消費端的相依範圍(不從 fix 推測),已發布節的條目由新節的 errata 補宣告。
// productAwaiting?(DS 作者端用,消費端升版不讀)= 有產品在等這一版:[{ repository: "<owner/repo>", ref: "<依據:原話出處 / 回報出處>", waitsFor?: ["BL-###"] }],
// 或明寫沒有:[{ none: "<理由>" }](只准這一條)。有登記 → 發版前先把候選版給那個產品驗、過了才合併(scripts/tools/release-orchestrator.mjs
// productAwaitingForVersion / productCandidateCoverage;機器正本 infra/governance/release-workflow.json productCandidateVerification)。
// 哪些改動算哪一類、誰在什麼時候登記:ds-canonical/references/props-naming.md「相容政策」(唯一住處)。
// 呼叫端:
//   - scripts/gates/static/public-surface-invariant.mjs —— 公開介面比對閘(帳本形狀、與偵測到的破壞性差異逐條對應)
//   - scripts/gates/static/release-notes-coverage-invariant.mjs —— 發版說明涵蓋閘(改到預覽看得見的檔 / 新增出口都要有 added / updated / changes / noVisibleChange 涵蓋)
//   - tools/codemods/index.mjs —— `qijenchen-ds-codemod upgrade`(選節、套 fix、列剩下的;只讀 changes)
//   - scripts/tools/release-github-release.mjs —— GitHub Release 說明的「新增 / 行為與畫面變更 / 破壞性變更」三段(renderReleaseNotes + releaseNotesMissingFromText)
//   - scripts/generators/build-fork-governance.mjs —— 消費端 hook 的「曾刪除或改名的名字」名單(removedNamesDocument → fork references/ds-removed-names.json)
//   - ds-canonical/hooks/lib/_ds_removed_names.sh —— DS 作者 repo 裡由 CLI `removed-names` 當場投影同一份名單
//   - scripts/generators/backlog.mjs —— 待辦正本 done 項(doneRef = 版號)↔ 帳本 backlog 的對應(backlogMentions)
//   - scripts/gates/static/user-review-page.mjs —— 給 user 的檢視頁:條目的 reviewPage(不上頁的理由)形狀由 reviewPageProblems 驗,理由真偽由該檔對 git / 待辦正本驗
//   - scripts/governance-check.mjs(產品端 governance:check)—— 以同一套讀法(內嵌,檢查器不載入受管以外的程式)算出已裝版本解掉的編號,
//     擋產品還留著的 `@ds-workaround BL-###` 暫時做法與等上游的待辦列
// 本檔只准用 node 內建模組:Release 的 publish job 沒有 npm install,消費端的升版指令也不該多帶依賴。

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const LEDGER_PACKAGE_PATH = 'ds-changes.json'
export const LEDGER_REPO_PATH = 'packages/design-system/ds-changes.json'
export const LEDGER_SURFACES = Object.freeze(['export', 'prop', 'type', 'subpath', 'token', 'class', 'default', 'behavior', 'rule'])
export const LEDGER_CHANGES = Object.freeze(['removed', 'renamed', 'required', 'narrowed', 'default', 'behavior', 'rule'])
/** 這幾種 change 一定對到比對閘偵測到的差異(寫了卻沒發生 = 紅);behavior / rule 是機器看不到、由作者登記的 */
export const LEDGER_DETECTED_CHANGES = Object.freeze(['removed', 'renamed', 'required', 'narrowed', 'default'])
// replace-import / add-type-argument / remove-option-keys(2026-12-13 BL-011):DS 換掉底下的外部套件(TanStack Table 8 → 9)時,
// 消費端照外部套件舊寫法寫的那幾行 —— 從外部套件 import 的名字換成 DS 出口、外部型別補一個型別參數、DS 元件參數物件裡外部套件已刪的鍵 —— 機械改寫。
export const LEDGER_FIX_OPS = Object.freeze(['rename-prop', 'rename-export', 'rename-token', 'add-column-meta', 'replace-import', 'add-type-argument', 'remove-option-keys'])
const ENTRY_KEYS = new Set(['id', 'surface', 'target', 'change', 'to', 'fix', 'do', 'spec', 'paths', 'backlog', 'reviewPage', 'externalMajors'])
const ERRATUM_KEYS = new Set(['supersedes', 'surface', 'target', 'change', 'to', 'fix', 'do', 'spec', 'backlog', 'externalMajors'])
/** externalMajors 的一項:npm 套件名(可帶 scope);DS 自己不算外部套件 */
const NPM_PACKAGE_NAME = /^(?:@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/
const DS_SELF_PACKAGE = '@qijenchen/design-system'
/** 發版說明的「新增」「行為與畫面變更」兩類(鍵 → 段名);破壞性變更仍是 changes。renderer 依序產生 新增 / 行為與畫面變更 / 破壞性變更 */
export const LEDGER_NOTE_KINDS = Object.freeze({ added: '新增', updated: '行為與畫面變更' })
export const RELEASE_NOTE_HEADINGS = Object.freeze([LEDGER_NOTE_KINDS.added, LEDGER_NOTE_KINDS.updated, '破壞性變更'])
/** 「解掉的待辦」段名:這一節有任何 backlog 登記(條目、noVisibleChange、勘誤補登)才出這一段,接在三段之後 */
export const RELEASE_NOTE_BACKLOG_HEADING = '解掉的待辦'
/** 範例舊名 → 現在看哪一則(DS 拿掉、併掉或改名的 Storybook 範例);這一版有登記才出這一段。規則:props-naming.md「發版說明的登記規則」第 7 條 */
export const STORY_MOVES_PACKAGE_PATH = 'ds-story-moves.json'
export const STORY_MOVES_REPO_PATH = 'packages/design-system/ds-story-moves.json'
export const RELEASE_NOTE_STORY_HEADING = '範例改名或併掉'
/**
 * 說明的長度(字元)。GitHub Release 說明最多 125,000 字元,超過回 422、Release 建不起來,而那時 npm 已經發布
 *(0.1.0-beta.168 的帳本說明一度 132,026 字元)。這支產生的部分最多用到 118,000,其餘約 5% 留給受管 workflow 檔變更那一段與
 * GitHub 自動產生的 PR 清單。超過就依 RELEASE_NOTES_SHRINK 一級一級縮;縮到底還超過 = releaseNotesLengthProblem 報錯(PR CI 紅)。
 */
export const RELEASE_BODY_HARD_MAX = 125_000
export const RELEASE_NOTES_MAX_CHARS = 118_000
/** 縮的順序:先縮查得到完整內容的清單,再拿掉條目後面的規格出處。每一條的 id、名字、說明與做法不縮。 */
export const RELEASE_NOTES_SHRINK = Object.freeze(['backlog', 'stories', 'noteSpecs', 'breakingSpecs'])
/** 縮短時指到完整內容的連結(同一版 tag 上的檔;套件裡也有同一份) */
const packageFileUrl = (version, file) => `https://github.com/ajenchen/design-system/blob/v${version}/packages/design-system/${file}`
const shortenedLine = (version, file, what) => `${what}完整清單見套件內的帳本 [\`${file}\`](${packageFileUrl(version, file)})。`
const NOTE_KEYS = Object.freeze({ added: new Set(['id', 'target', 'note', 'spec', 'paths', 'exports', 'backlog', 'reviewPage']), updated: new Set(['id', 'target', 'note', 'spec', 'paths', 'backlog', 'reviewPage']) })
// spec(2026-12-12,規格核對 pointers-review.md 必修 3):只涵蓋一份規格的一段 —— 同一份規格別段有別的包的改動時,paths 會把那些段也算進來
const EXEMPTION_KEYS = new Set(['paths', 'exports', 'spec', 'reason', 'backlog', 'reviewPage'])
/**
 * 條目的 reviewPage = 這一條涵蓋的改動「不上給 user 的檢視頁」的理由(DS 作者端用;消費端升版不讀)。只有這六種,每種要帶的欄位固定;
 * 理由對不對(段落有沒有變、待辦是不是 done、原話在不在、只改註解)由 scripts/gates/static/user-review-page.mjs 對著 git 與待辦正本驗,這裡只驗形狀。
 * 寫法與時點:ds-canonical/references/props-naming.md「發版說明的登記規則」第 6 條。
 */
export const REVIEW_PAGE_SKIPS = Object.freeze(['spec-restored', 'decided', 'asked', 'docs-only', 'imperceptible', 'text-only'])
const REVIEW_PAGE_KEYS = Object.freeze({
  'spec-restored': ['skip', 'spec', 'rule'],
  decided: ['skip', 'backlog', 'quote', 'seen'],
  // 這條的改動由待辦正本那一項代表,不再在「要你看」重出:還在問 → 決策題(頁面「要你決定」);user 已答、還沒做完的 user 類待辦
  // → 頁面「已定案、下一版做」一行(驗法 scripts/gates/static/user-review-page.mjs userAnswer)
  asked: ['skip', 'backlog'],
  'docs-only': ['skip'],
  // 肉眼看不出由 scripts/gates/static/user-review-page.mjs 自己重量(像素差對門檻),不收 AI 填的數字
  imperceptible: ['skip'],
  'text-only': ['skip'],
})
/** DS 待辦正本(governance/backlog/items.json)的編號形狀;帳本的 backlog 只收這種 */
export const BACKLOG_ID = /^BL-\d{3,}$/
const SECTION_KEYS = new Set(['changes', 'errata', ...Object.keys(LEDGER_NOTE_KINDS), 'noVisibleChange', 'productAwaiting'])
/** productAwaiting 一條的欄位:有產品在等(repository / ref / waitsFor),或明寫沒有(none) */
const AWAITING_KEYS = new Set(['repository', 'ref', 'waitsFor'])
const REPOSITORY_SLUG = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/

/**
 * 一節的 productAwaiting(有產品在等這一版;DS 作者端用,消費端升版不讀)的形狀。回 problems(字串陣列;空 = 合格)。
 * 寫法:[{ repository: "<owner/repo>", ref: "<依據>", waitsFor?: ["BL-###"] }, …](同一個 repository 只一條),
 * 或 [{ none: "<理由>" }](明寫沒有產品在等;只准這一條,不與有在等的混寫)。
 */
export function productAwaitingProblems(list, where) {
  if (!Array.isArray(list) || !list.length) return [`${where} 要是非空陣列(有產品在等:[{ repository, ref, waitsFor? }];明寫沒有:[{ none: "<理由>" }])`]
  const problems = []
  const seen = new Set()
  list.forEach((e, i) => {
    const at = `${where}[${i}]`
    if (!e || typeof e !== 'object' || Array.isArray(e)) { problems.push(`${at}:不是物件`); return }
    if (Object.hasOwn(e, 'none')) {
      if (Object.keys(e).length !== 1) problems.push(`${at}:明寫沒有產品在等的那一條只有 none 一個欄位`)
      if (typeof e.none !== 'string' || !e.none.trim()) problems.push(`${at}:none 空白 —— 寫為什麼這一版沒有產品在等`)
      if (list.length !== 1) problems.push(`${at}:none 只准單獨一條(不與有產品在等的條目混寫)`)
      return
    }
    for (const k of Object.keys(e)) if (!AWAITING_KEYS.has(k)) problems.push(`${at}:不認得欄位「${k}」(productAwaiting 只有 repository / ref / waitsFor,或單獨一條 none)`)
    if (typeof e.repository !== 'string' || !REPOSITORY_SLUG.test(e.repository)) problems.push(`${at}:repository 要寫成「<owner>/<repo>」(在等這一版的產品 repo)`)
    else if (seen.has(e.repository)) problems.push(`${at}:repository「${e.repository}」重複`)
    else seen.add(e.repository)
    if (typeof e.ref !== 'string' || !e.ref.trim()) problems.push(`${at}:ref 空白 —— 寫依據(產品的回報 / 原話出處)`)
    if (e.waitsFor !== undefined) problems.push(...backlogFieldProblems(e.waitsFor, at).map((p) => p.replace(':backlog ', ':waitsFor ')))
  })
  return problems
}
const ID_SLUG = /^[A-Za-z0-9._:-]+$/

export class LedgerError extends Error {}

// ── 版本號 ───────────────────────────────────────────────────────────────────────
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/
export function parseVersion(v) {
  const m = typeof v === 'string' ? SEMVER.exec(v.trim().replace(/^v/, '')) : null
  if (!m) throw new LedgerError(`「${v}」不是 semver 版本號`)
  return { major: Number(m[1]), minor: Number(m[2]), patch: Number(m[3]), pre: m[4] ? m[4].split('.') : [] }
}
/** semver 2.0.0 第 11 條的先後(-1 / 0 / 1) */
export function compareVersions(a, b) {
  const x = parseVersion(a)
  const y = parseVersion(b)
  for (const k of ['major', 'minor', 'patch']) if (x[k] !== y[k]) return x[k] < y[k] ? -1 : 1
  if (!x.pre.length || !y.pre.length) return x.pre.length === y.pre.length ? 0 : x.pre.length ? -1 : 1
  for (let i = 0; i < Math.max(x.pre.length, y.pre.length); i += 1) {
    if (i >= x.pre.length) return -1
    if (i >= y.pre.length) return 1
    const p = x.pre[i]
    const q = y.pre[i]
    if (p === q) continue
    const pn = /^\d+$/.test(p)
    const qn = /^\d+$/.test(q)
    if (pn && qn) return Number(p) < Number(q) ? -1 : 1
    if (pn !== qn) return pn ? -1 : 1
    return p < q ? -1 : 1
  }
  return 0
}

// ── 形狀 ─────────────────────────────────────────────────────────────────────────
/** 帳本裡的版本節(依版本排序;不是版本號的鍵 —— 例 $comment —— 略過) */
export function ledgerSections(ledger) {
  if (!ledger || typeof ledger !== 'object' || !ledger.releases || typeof ledger.releases !== 'object' || Array.isArray(ledger.releases)) {
    throw new LedgerError('帳本沒有 releases 物件')
  }
  const out = []
  for (const [version, section] of Object.entries(ledger.releases)) {
    parseVersion(version)
    out.push([version, section])
  }
  return out.sort((a, b) => compareVersions(a[0], b[0]))
}

const sentenceCount = (text) => text.split(/[。!?!?]/).map((s) => s.trim()).filter(Boolean).length

function fixProblems(fix, where) {
  const problems = []
  if (!fix || typeof fix !== 'object' || Array.isArray(fix)) return [`${where}:fix 要是物件`]
  if (!LEDGER_FIX_OPS.includes(fix.op)) return [`${where}:fix.op「${fix.op}」不在 ${LEDGER_FIX_OPS.length} 種內(${LEDGER_FIX_OPS.join(' / ')})`]
  const str = (k) => typeof fix[k] === 'string' && fix[k].trim()
  const identifier = (v) => typeof v === 'string' && /^[A-Za-z_$][\w$]*$/.test(v)
  const scalar = (v) => typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean'
  if (fix.op === 'add-column-meta') {
    // 在 <components when.prop="when.value" columnsProp={…}> 的欄定義裡,meta.type 是 types 某個鍵的欄補 meta[key] = value;
    // types[型別] = { skipIf?: [meta 鍵…](有就不補), reviewIf?: [meta 鍵…](有就列出來給人判斷) }
    if (!Array.isArray(fix.components) || !fix.components.length || !fix.components.every((c) => typeof c === 'string' && /^[A-Z]\w*$/.test(c))) problems.push(`${where}:add-column-meta 要列出 components(元件名)`)
    if (!identifier(fix.columnsProp)) problems.push(`${where}:add-column-meta 的 columnsProp 要是參數名`)
    if (!fix.when || typeof fix.when !== 'object' || Array.isArray(fix.when) || !identifier(fix.when.prop) || !scalar(fix.when.value) || Object.keys(fix.when).length !== 2) problems.push(`${where}:add-column-meta 的 when 要是 { prop, value }(value = 字串 / 數字 / 布林)`)
    const types = fix.types
    if (!types || typeof types !== 'object' || Array.isArray(types) || !Object.keys(types).length) problems.push(`${where}:add-column-meta 的 types 要是「meta.type → { skipIf?, reviewIf? }」`)
    else for (const [type, policy] of Object.entries(types)) {
      if (!policy || typeof policy !== 'object' || Array.isArray(policy) || Object.keys(policy).some((k) => !['skipIf', 'reviewIf'].includes(k))
        || Object.values(policy).some((list) => !Array.isArray(list) || !list.every(identifier))) problems.push(`${where}:add-column-meta 的 types.${type} 只能有 skipIf / reviewIf(meta 鍵名陣列)`)
    }
    if (!identifier(fix.key)) problems.push(`${where}:add-column-meta 的 key 要是 meta 鍵名`)
    if (!scalar(fix.value)) problems.push(`${where}:add-column-meta 的 value 要是字串 / 數字 / 布林`)
    for (const k of Object.keys(fix)) if (!['op', 'components', 'columnsProp', 'when', 'types', 'key', 'value'].includes(k)) problems.push(`${where}:add-column-meta 不認得 fix.${k}`)
    return problems
  }
  // 外部套件模組名:非空、不是 DS 自己(DS 自己的出口改名用 rename-export)
  const externalModule = (v) => typeof v === 'string' && v.trim() && v === v.trim() && !/^@qijenchen\/design-system(\/|$)/.test(v)
  if (fix.op === 'add-type-argument') {
    // 從 module import 的型別 type,型別參數個數在 counts 裡、第一個還不是 argument 的,在最前面補 argument(並從 DS import argument)
    if (!externalModule(fix.module)) problems.push(`${where}:add-type-argument 的 module 要是外部套件名(不是 DS 自己)`)
    if (!identifier(fix.type)) problems.push(`${where}:add-type-argument 的 type 要是型別名`)
    if (!identifier(fix.argument)) problems.push(`${where}:add-type-argument 的 argument 要是 DS 出口的型別名`)
    if (!Array.isArray(fix.counts) || !fix.counts.length || !fix.counts.every((n) => Number.isInteger(n) && n > 0) || new Set(fix.counts).size !== fix.counts.length) problems.push(`${where}:add-type-argument 的 counts 要是不重複的正整數陣列(改寫前的型別參數個數)`)
    for (const k of Object.keys(fix)) if (!['op', 'module', 'type', 'argument', 'counts'].includes(k)) problems.push(`${where}:add-type-argument 不認得 fix.${k}`)
    return problems
  }
  if (fix.op === 'remove-option-keys') {
    // <components prop={{ …keys… }}>:字面物件裡拿掉 keys;拿掉後沒人用的、從 module import 的名字一起拿掉
    if (!Array.isArray(fix.components) || !fix.components.length || !fix.components.every((c) => typeof c === 'string' && /^[A-Z]\w*$/.test(c))) problems.push(`${where}:remove-option-keys 要列出 components(元件名)`)
    if (!identifier(fix.prop)) problems.push(`${where}:remove-option-keys 的 prop 要是參數名`)
    if (!Array.isArray(fix.keys) || !fix.keys.length || !fix.keys.every(identifier) || new Set(fix.keys).size !== fix.keys.length) problems.push(`${where}:remove-option-keys 的 keys 要是不重複的鍵名陣列`)
    if (!externalModule(fix.module)) problems.push(`${where}:remove-option-keys 的 module 要是外部套件名(拿掉的鍵的值從哪個套件 import)`)
    for (const k of Object.keys(fix)) if (!['op', 'components', 'prop', 'keys', 'module'].includes(k)) problems.push(`${where}:remove-option-keys 不認得 fix.${k}`)
    return problems
  }
  if (!str('from') || !str('to')) problems.push(`${where}:fix 要有 from / to`)
  if (fix.op === 'replace-import') {
    // `import { from } from module` → `import { to } from DS`,檔內引用一起改名
    if (!externalModule(fix.module)) problems.push(`${where}:replace-import 的 module 要是外部套件名(不是 DS 自己;DS 出口改名用 rename-export)`)
    if (str('from') && !identifier(fix.from)) problems.push(`${where}:replace-import 的 from 要是外部套件的出口名`)
    if (str('to') && !identifier(fix.to)) problems.push(`${where}:replace-import 的 to 要是 DS 的出口名`)
    for (const k of Object.keys(fix)) if (!['op', 'module', 'from', 'to'].includes(k)) problems.push(`${where}:replace-import 不認得 fix.${k}`)
    return problems
  }
  if (fix.op === 'rename-prop') {
    if (!Array.isArray(fix.components) || !fix.components.length || !fix.components.every((c) => typeof c === 'string' && /^[A-Z]\w*$/.test(c))) problems.push(`${where}:rename-prop 要列出 components(元件名)`)
    if (fix.values !== undefined && (typeof fix.values !== 'object' || Array.isArray(fix.values) || !Object.values(fix.values).every((v) => typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' || v === null))) problems.push(`${where}:rename-prop 的 values 要是「舊值 → 新值」對照(新值 = 字串 / 數字 / 布林;null = 拿掉這個屬性)`)
    if (fix.pxToNumber !== undefined && typeof fix.pxToNumber !== 'boolean') problems.push(`${where}:pxToNumber 要是布林`)
    for (const k of Object.keys(fix)) if (!['op', 'components', 'from', 'to', 'values', 'pxToNumber'].includes(k)) problems.push(`${where}:rename-prop 不認得 fix.${k}`)
  } else if (fix.op === 'rename-export') {
    for (const k of Object.keys(fix)) if (!['op', 'from', 'to'].includes(k)) problems.push(`${where}:rename-export 不認得 fix.${k}`)
  } else if (fix.op === 'rename-token') {
    if (str('from') && !fix.from.startsWith('--')) problems.push(`${where}:rename-token 的 from 要是 CSS 變數(--x)`)
    if (fix.classes !== undefined) {
      const c = fix.classes
      if (!c || typeof c !== 'object' || !Array.isArray(c.prefixes) || !c.prefixes.length || typeof c.from !== 'string' || typeof c.to !== 'string') problems.push(`${where}:rename-token 的 classes 要是 { prefixes: [...], from, to }`)
    }
    for (const k of Object.keys(fix)) if (!['op', 'from', 'to', 'classes'].includes(k)) problems.push(`${where}:rename-token 不認得 fix.${k}`)
  }
  return problems
}

/** backlog 欄:非空、不重複的 DS 待辦編號(BL-###)—— 只寫這一條**做完**的編號,做一部分的不寫 */
function backlogFieldProblems(list, where) {
  if (!Array.isArray(list) || !list.length) return [`${where}:backlog 要是非空陣列(這一條解掉的 DS 待辦編號,例 ["BL-045"])`]
  const problems = []
  for (const id of list) if (typeof id !== 'string' || !BACKLOG_ID.test(id)) problems.push(`${where}:backlog 的「${id}」不是 DS 待辦編號(BL-三位數)`)
  if (new Set(list).size !== list.length) problems.push(`${where}:backlog 有重複`)
  return problems
}

/** externalMajors 欄的形狀(回 problems):非空、不重複的 npm 套件名陣列,不含 DS 自己 */
function externalMajorsProblems(list, where) {
  if (!Array.isArray(list) || !list.length) return [`${where}:externalMajors 要是非空陣列(DS 這一版換了大版的外部套件名,例 ["react-day-picker"])`]
  const problems = []
  for (const name of list) {
    if (typeof name !== 'string' || !NPM_PACKAGE_NAME.test(name)) problems.push(`${where}:externalMajors 的「${name}」不是 npm 套件名`)
    else if (name === DS_SELF_PACKAGE) problems.push(`${where}:externalMajors 只寫外部套件,不寫 ${DS_SELF_PACKAGE} 自己`)
  }
  if (new Set(list).size !== list.length) problems.push(`${where}:externalMajors 有重複`)
  return problems
}

/** reviewPage 欄的形狀(回 problems)。 */
export function reviewPageProblems(rp, where) {
  if (!rp || typeof rp !== 'object' || Array.isArray(rp)) return [`${where}:reviewPage 要是 { skip: ${REVIEW_PAGE_SKIPS.join(' | ')}, … }`]
  if (!REVIEW_PAGE_SKIPS.includes(rp.skip)) return [`${where}:reviewPage.skip「${rp.skip}」不在 ${REVIEW_PAGE_SKIPS.join(' / ')}`]
  const problems = []
  const allowed = REVIEW_PAGE_KEYS[rp.skip]
  for (const k of Object.keys(rp)) if (!allowed.includes(k)) problems.push(`${where}:reviewPage(${rp.skip})不認得欄位「${k}」(只有 ${allowed.join(' / ')})`)
  const text = (v, min = 1) => typeof v === 'string' && v.trim().length >= min
  if (rp.skip === 'spec-restored' && !(text(rp.spec) && /^[^\s:]+\.spec\.md:[1-9]\d*$/.test(rp.spec))) problems.push(`${where}:reviewPage.spec 要寫成「<repo 路徑>.spec.md:<行>」(那條沒變的規則)`)
  if (rp.rule !== undefined && !text(rp.rule, 8)) problems.push(`${where}:reviewPage.rule 要是那一行裡規則句的逐字片段(至少 8 個字;那一段這版補過說明時用)`)
  if (rp.skip === 'asked' && !(typeof rp.backlog === 'string' && BACKLOG_ID.test(rp.backlog))) problems.push(`${where}:reviewPage.backlog 要是一個 BL-###(代表這條改動的那一題決策題,或 user 已答、下一版做的那一項)`)
  if (rp.skip === 'decided') {
    if (!(typeof rp.backlog === 'string' && BACKLOG_ID.test(rp.backlog))) problems.push(`${where}:reviewPage.backlog 要是一個 BL-###(user 拍板的那一項)`)
    if (!text(rp.quote, 6)) problems.push(`${where}:reviewPage.quote 要是 user 原話的逐字完整子句(至少 6 個字,要在那一項的 source 或 evidence 裡)`)
    if (rp.seen !== undefined && !text(rp.seen, 2)) problems.push(`${where}:reviewPage.seen 要是 user 看過成品時說的原話(逐字,在同一項的 source 或 evidence 裡)`)
  }
  return problems
}

function entryShapeProblems(e, where, { erratum = false } = {}) {
  const problems = []
  if (!e || typeof e !== 'object' || Array.isArray(e)) return [`${where}:不是物件`]
  const allowed = erratum ? ERRATUM_KEYS : ENTRY_KEYS
  for (const k of Object.keys(e)) if (!allowed.has(k)) problems.push(`${where}:不認得欄位「${k}」`)
  if (e.backlog !== undefined) problems.push(...backlogFieldProblems(e.backlog, where))
  if (e.externalMajors !== undefined) problems.push(...externalMajorsProblems(e.externalMajors, where))
  const has = (k) => typeof e[k] === 'string' && e[k].trim()
  if (!erratum) {
    for (const k of ['id', 'surface', 'target', 'change', 'do', 'spec']) if (!has(k)) problems.push(`${where}:${k} 空白`)
  }
  if (e.surface !== undefined && !LEDGER_SURFACES.includes(e.surface)) problems.push(`${where}:surface「${e.surface}」不在 ${LEDGER_SURFACES.join(' / ')}`)
  if (e.change !== undefined && !LEDGER_CHANGES.includes(e.change)) problems.push(`${where}:change「${e.change}」不在 ${LEDGER_CHANGES.join(' / ')}`)
  if (!erratum && e.change === 'renamed' && !has('to')) problems.push(`${where}:change = renamed 一定要寫 to(新名字,與 target 同一套鍵)`)
  if (e.to !== undefined && !has('to')) problems.push(`${where}:to 空白`)
  if (has('do')) {
    const n = sentenceCount(e.do)
    if (n < 1 || n > 3) problems.push(`${where}:do 要一到三句(實得 ${n} 句)`)
  }
  if (has('spec') && !/^[^「」\s]+「[^「」]+」$/.test(e.spec.trim())) problems.push(`${where}:spec 要寫成「出貨檔路徑「段名」」(例 src/components/Dialog/dialog.spec.md「寬度檔位」)`)
  if (e.fix !== undefined) problems.push(...fixProblems(e.fix, where))
  if (!erratum && e.paths !== undefined) problems.push(...pathsProblems(e.paths, where))
  if (!erratum && e.reviewPage !== undefined) problems.push(...reviewPageProblems(e.reviewPage, where))
  return problems
}

// ── 涵蓋路徑(paths)──────────────────────────────────────────────────────────────
/**
 * 條目的 paths = 這一條涵蓋的 repo 檔案:寫完整檔案路徑,或以「/」結尾的資料夾(涵蓋底下所有檔)。
 * 不准用萬用字元;資料夾至少三層,`packages/<套件>/src/` 底下至少五層(要指到 `src/<類別>/<名字>/`)——
 * 一條寫 `packages/design-system/src/` 就把整個 DS 蓋掉,等於沒登記(發版說明涵蓋閘:scripts/gates/static/release-notes-coverage-invariant.mjs)。
 */
export function pathsProblems(paths, where) {
  if (!Array.isArray(paths) || !paths.length) return [`${where}:paths 要是非空陣列(repo 路徑;資料夾以「/」結尾)`]
  const problems = []
  for (const p of paths) {
    if (typeof p !== 'string' || !p.trim() || p !== p.trim()) { problems.push(`${where}:paths 有空白或不是字串的項目`); continue }
    if (/^\/|^\.\/|\\|(?:^|\/)\.\.(?:\/|$)|[*?[\]{}]/.test(p)) { problems.push(`${where}:paths「${p}」要寫 repo 相對路徑(不以 / 或 ./ 開頭、沒有 ..、不用萬用字元)`); continue }
    if (!p.endsWith('/')) continue
    const segs = p.split('/').filter(Boolean)
    const min = segs[0] === 'packages' && segs[2] === 'src' ? 5 : 3
    if (segs.length < min) problems.push(`${where}:paths「${p}」太寬(資料夾 ${segs.length} 層,至少 ${min} 層${min === 5 ? ',要指到 src/<類別>/<名字>/' : ''})—— 改列真正改到的檔或元件資料夾`)
  }
  if (new Set(paths).size !== paths.length) problems.push(`${where}:paths 有重複`)
  return problems
}

/** paths 的一項是否涵蓋某個檔(資料夾 = 前綴;檔案 = 全等) */
export function pathCovers(pattern, file) {
  return pattern.endsWith('/') ? file.startsWith(pattern) : file === pattern
}

function noteShapeProblems(e, where, kind) {
  if (!e || typeof e !== 'object' || Array.isArray(e)) return [`${where}:不是物件`]
  const problems = []
  for (const k of Object.keys(e)) if (!NOTE_KEYS[kind].has(k)) problems.push(`${where}:不認得欄位「${k}」(${kind} 條目只有 ${[...NOTE_KEYS[kind]].join(' / ')})`)
  const has = (k) => typeof e[k] === 'string' && e[k].trim()
  for (const k of ['id', 'target', 'note', 'spec']) if (!has(k)) problems.push(`${where}:${k} 空白`)
  if (has('note')) {
    const n = sentenceCount(e.note)
    if (n < 1 || n > 3) problems.push(`${where}:note 要一到三句(實得 ${n} 句)`)
  }
  if (has('spec') && !/^[^「」\s]+「[^「」]+」$/.test(e.spec.trim())) problems.push(`${where}:spec 要寫成「出貨檔路徑「段名」」`)
  problems.push(...pathsProblems(e.paths, where))
  if (e.exports !== undefined && (!Array.isArray(e.exports) || !e.exports.length || !e.exports.every((x) => typeof x === 'string' && x.trim()))) problems.push(`${where}:exports 要是非空的名字陣列(出口名或 ./子路徑)`)
  if (e.backlog !== undefined) problems.push(...backlogFieldProblems(e.backlog, where))
  if (e.reviewPage !== undefined) problems.push(...reviewPageProblems(e.reviewPage, where))
  return problems
}

function exemptionShapeProblems(e, where) {
  if (!e || typeof e !== 'object' || Array.isArray(e)) return [`${where}:不是物件`]
  const problems = []
  for (const k of Object.keys(e)) if (!EXEMPTION_KEYS.has(k)) problems.push(`${where}:不認得欄位「${k}」(noVisibleChange 只有 paths / exports / spec / reason / backlog / reviewPage)`)
  if (typeof e.reason !== 'string' || !e.reason.trim()) problems.push(`${where}:reason 空白 —— 「無使用者可見變化」一定要寫理由`)
  else {
    const n = sentenceCount(e.reason)
    if (n < 1 || n > 3) problems.push(`${where}:reason 要一到三句(實得 ${n} 句)`)
  }
  // 只帶 backlog 的一條 = 「這些待辦做完了,但沒有畫面 / API 變化」(DS 內部工具、CI、規格說明更正等)
  if (e.paths === undefined && e.exports === undefined && e.backlog === undefined) problems.push(`${where}:要寫 paths、exports 或 backlog(豁免的是哪些檔 / 出口,或哪些做完但沒有畫面 / API 變化的待辦)`)
  if (e.backlog !== undefined) problems.push(...backlogFieldProblems(e.backlog, where))
  if (e.paths !== undefined) problems.push(...pathsProblems(e.paths, where))
  if (e.spec !== undefined && !(typeof e.spec === 'string' && /^[^「」\s]+「[^「」]+」$/.test(e.spec.trim()))) problems.push(`${where}:spec 要寫成「出貨檔路徑「段名」」(只涵蓋那一段)`)
  if (e.exports !== undefined && (!Array.isArray(e.exports) || !e.exports.length || !e.exports.every((x) => typeof x === 'string' && x.trim()))) problems.push(`${where}:exports 要是非空的名字陣列(出口名或 ./子路徑)`)
  if (e.reviewPage !== undefined) problems.push(...reviewPageProblems(e.reviewPage, where))
  return problems
}

/** 解析 spec 欄:「src/x.spec.md「段名」」→ { path, section } */
export function parseSpecRef(spec) {
  const m = /^([^「」\s]+)「([^「」]+)」$/.exec(String(spec ?? '').trim())
  return m ? { path: m[1], section: m[2] } : null
}

/**
 * 帳本自己的形狀(不需要知道公開介面):節的鍵是版本號、依版本排序、欄位齊全、id 全帳本唯一(changes / added / updated 共用一套)
 * 且以節的版本開頭、errata 指到更早一節的條目 id(changes 可更正任何欄位;added / updated 只能補登 backlog)、paths 不准太寬、
 * noVisibleChange 一定有理由、backlog 只收 BL-###。回 problems(字串陣列)。
 */
export function ledgerShapeProblems(ledger) {
  const problems = []
  let sections
  try { sections = ledgerSections(ledger) } catch (e) { return [e.message] }
  const keys = Object.keys(ledger.releases)
  if (keys.join('\n') !== sections.map(([v]) => v).join('\n')) problems.push('releases 的節要依版本由舊到新排')
  const ids = new Map()
  const noteIds = new Map()
  const allIds = new Map()
  const claimId = (e, version, where) => {
    if (typeof e?.id !== 'string') return false
    if (!e.id.startsWith(`${version}/`) || !ID_SLUG.test(e.id.slice(version.length + 1))) problems.push(`${where}:id 要寫成「${version}/<英數 . _ : ->」`)
    if (allIds.has(e.id)) problems.push(`${where}:id「${e.id}」重複(${allIds.get(e.id)} 已用)`)
    allIds.set(e.id, version)
    return true
  }
  for (const [version, section] of sections) {
    const at = `releases["${version}"]`
    if (!section || typeof section !== 'object' || Array.isArray(section)) { problems.push(`${at} 要是 { changes: [...], errata?, added?, updated?, noVisibleChange? }`); continue }
    for (const k of Object.keys(section)) if (!SECTION_KEYS.has(k)) problems.push(`${at}:不認得「${k}」`)
    if (!Array.isArray(section.changes)) { problems.push(`${at}.changes 要是陣列`); continue }
    section.changes.forEach((e, i) => {
      const where = `${at}.changes[${i}]${e?.id ? `(${e.id})` : ''}`
      problems.push(...entryShapeProblems(e, where))
      if (claimId(e, version, where)) ids.set(e.id, version)
    })
    for (const kind of Object.keys(LEDGER_NOTE_KINDS)) {
      if (section[kind] === undefined) continue
      if (!Array.isArray(section[kind])) { problems.push(`${at}.${kind} 要是陣列`); continue }
      section[kind].forEach((e, i) => {
        const where = `${at}.${kind}[${i}]${e?.id ? `(${e.id})` : ''}`
        problems.push(...noteShapeProblems(e, where, kind))
        if (claimId(e, version, where)) noteIds.set(e.id, version)
      })
    }
    if (section.noVisibleChange !== undefined) {
      if (!Array.isArray(section.noVisibleChange)) problems.push(`${at}.noVisibleChange 要是陣列`)
      else section.noVisibleChange.forEach((e, i) => problems.push(...exemptionShapeProblems(e, `${at}.noVisibleChange[${i}]`)))
    }
    if (section.productAwaiting !== undefined) problems.push(...productAwaitingProblems(section.productAwaiting, `${at}.productAwaiting`))
    if (section.errata !== undefined) {
      if (!Array.isArray(section.errata)) { problems.push(`${at}.errata 要是陣列`); continue }
      section.errata.forEach((e, i) => {
        const where = `${at}.errata[${i}]`
        problems.push(...entryShapeProblems(e, where, { erratum: true }))
        const supersedes = typeof e?.supersedes === 'string' ? e.supersedes : undefined
        const noteTarget = supersedes ? noteIds.get(supersedes) : undefined
        const target = supersedes ? ids.get(supersedes) ?? noteTarget : undefined
        if (!target) problems.push(`${where}:supersedes「${e?.supersedes}」不是更早一節的條目 id`)
        else if (compareVersions(target, version) >= 0) problems.push(`${where}:supersedes 只能更正更早的節(${e.supersedes} 在 ${target})`)
        // 新增 / 行為與畫面變更條目的欄位是給人讀的說明,已發布就不改;能補的只有它解掉的待辦編號
        if (noteTarget && Object.keys(e).some((k) => k !== 'supersedes' && k !== 'backlog')) problems.push(`${where}:${supersedes} 是新增 / 行為與畫面變更條目,勘誤只能補登 backlog`)
        if (Object.keys(e ?? {}).length < 2) problems.push(`${where}:勘誤沒有更正任何欄位`)
      })
    }
  }
  return problems
}

// ── 選節 / 套勘誤 ─────────────────────────────────────────────────────────────────
/**
 * 升版用:from(不含)之後、到 to(含)為止各節的條目,已套用 to 以前所有節的 errata。
 * from 省略 = 從頭。回 [{ version, entry }](entry 是套完勘誤的副本,多一個 corrected: [勘誤所在版本])。
 */
export function entriesBetween(ledger, { from = null, to }) {
  if (!to) throw new LedgerError('沒有目標版本(已裝的版本)')
  const sections = ledgerSections(ledger)
  const errata = new Map()
  for (const [version, section] of sections) {
    if (compareVersions(version, to) > 0) break
    for (const e of section.errata ?? []) {
      if (!errata.has(e.supersedes)) errata.set(e.supersedes, [])
      errata.get(e.supersedes).push({ version, e })
    }
  }
  const out = []
  for (const [version, section] of sections) {
    if (from && compareVersions(version, from) <= 0) continue
    if (compareVersions(version, to) > 0) break
    for (const raw of section.changes ?? []) {
      const entry = structuredClone(raw)
      const corrected = []
      for (const { version: ev, e } of errata.get(raw.id) ?? []) {
        for (const [k, v] of Object.entries(e)) {
          if (k === 'supersedes') continue
          entry[k] = k === 'backlog' ? [...new Set([...(entry.backlog ?? []), ...v])] : structuredClone(v)
        }
        // 只補登待辦編號不算更正(做法 / 規格都沒變)
        if (Object.keys(e).some((k) => k !== 'supersedes' && k !== 'backlog')) corrected.push(ev)
      }
      if (corrected.length) entry.corrected = corrected
      out.push({ version, entry })
    }
  }
  return out
}

// ── 解掉的待辦編號 ────────────────────────────────────────────────────────────────
/**
 * 帳本裡每一筆「解掉的 DS 待辦編號」登記(to 省略 = 全帳本;消費端給已裝版本,只看 ≤ 它的節):
 *   - 條目(changes / added / updated)的 backlog:resolvedIn = 條目所在的節;
 *   - 勘誤補登(errata 的 backlog):寫在新節、resolvedIn = 被更正條目所在的節(已發布節不改,所以用這個補);
 *   - noVisibleChange 的 backlog(做完但沒有畫面 / API 變化;寫在做完那一版或之後的節補登):resolvedIn = 所在的節(= 最晚在這一版)。
 * 回 [{ id, section, resolvedIn, via: 'changes' | 'added' | 'updated' | 'errata' | 'noVisibleChange', entry: 條目 id(noVisibleChange = null), reason? }],
 * 依節的版本、帳本內順序排。DS 端 scripts/generators/backlog.mjs 比對正本;產品端 governance-check.mjs 內嵌同一套讀法。
 */
export function backlogMentions(ledger, { to = null } = {}) {
  const sections = ledgerSections(ledger).filter(([version]) => !to || compareVersions(version, to) <= 0)
  const entryVersion = new Map()
  for (const [version, section] of sections) {
    for (const kind of ['changes', ...Object.keys(LEDGER_NOTE_KINDS)]) {
      for (const e of section?.[kind] ?? []) if (typeof e?.id === 'string') entryVersion.set(e.id, version)
    }
  }
  const out = []
  const push = (list, base) => { for (const id of Array.isArray(list) ? list : []) out.push({ id, ...base }) }
  for (const [version, section] of sections) {
    for (const kind of ['changes', ...Object.keys(LEDGER_NOTE_KINDS)]) {
      for (const e of section?.[kind] ?? []) push(e?.backlog, { section: version, resolvedIn: version, via: kind, entry: e?.id ?? null })
    }
    for (const e of section?.errata ?? []) {
      if (!e?.backlog) continue
      push(e.backlog, { section: version, resolvedIn: entryVersion.get(e.supersedes) ?? null, via: 'errata', entry: e.supersedes ?? null })
    }
    for (const e of section?.noVisibleChange ?? []) push(e?.backlog, { section: version, resolvedIn: version, via: 'noVisibleChange', entry: null, reason: e?.reason ?? '' })
  }
  return out
}

// ── 發布說明 ──────────────────────────────────────────────────────────────────────
const oneLine = (s) => String(s ?? '').trim().replace(/\s*\n\s*/g, ' ')
/** 只補登 backlog 的勘誤(不更正任何做法 / 規格):發布說明放在「解掉的待辦」段,不列進破壞性變更的勘誤 */
const isBacklogOnlyErratum = (e) => Object.keys(e ?? {}).every((k) => k === 'supersedes' || k === 'backlog')
const CHANGE_LABEL = Object.freeze({ removed: '移除', renamed: '改名', required: '改必填', narrowed: '收窄', default: '預設值', behavior: '行為', rule: '規則' })

/** GitHub Release「破壞性變更」段:帳本那一節(含 errata)→ markdown。節不存在或沒有條目 → 空字串。 */
export function renderReleaseSection(ledger, version, { specs = true } = {}) {
  const problems = ledgerShapeProblems(ledger)
  if (problems.length) throw new LedgerError(`帳本形狀不對:${problems.slice(0, 3).join(';')}`)
  const section = ledger.releases[version]
  const corrections = (section?.errata ?? []).filter((e) => !isBacklogOnlyErratum(e))
  if (!section || (!section.changes?.length && !corrections.length)) return ''
  const fixable = section.changes.filter((e) => e.fix).length
  const lines = [
    `## 破壞性變更(${section.changes.length} 條)`,
    '',
    `來源:套件內 \`${LEDGER_PACKAGE_PATH}\` 的「${version}」節(唯一來源,本段由它產生)。升版:開專用分支、裝這個 exact 版本,再跑 \`npx qijenchen-ds-codemod upgrade\` —— 帶 fix 的 ${fixable} 條會自動改,其餘列出檔案:行號、做法與規格段落。`,
    '',
    ...section.changes.map((e) => `- \`${e.id}\` ${CHANGE_LABEL[e.change] ?? e.change} \`${e.target}\`${e.to ? ` → \`${e.to}\`` : ''}${e.fix ? '(可自動改)' : ''}:${oneLine(e.do)}${specs ? `(規格:${oneLine(e.spec)})` : ''}`),
  ]
  if (!specs) lines.splice(4, 0, shortenedLine(version, LEDGER_PACKAGE_PATH, '每一條的規格出處太長,這裡不列;'), '')
  if (corrections.length) {
    lines.push('', '### 勘誤(更正更早版本的條目)', '')
    for (const e of corrections) lines.push(`- 更正 \`${e.supersedes}\`:${Object.entries(e).filter(([k]) => k !== 'supersedes').map(([k, v]) => `${k} = ${typeof v === 'string' ? oneLine(v) : JSON.stringify(v)}`).join(';')}`)
  }
  return lines.join('\n')
}

const NOTE_INTRO = Object.freeze({
  added: '原本的寫法不用改;要用再照規格段落接上。',
  updated: '不用改程式,但畫面或行為和上一版不同;有測試或截圖依賴舊樣子的要更新。',
})

/** 「新增」或「行為與畫面變更」段:帳本那一節的 added / updated → markdown(沒有條目也照樣出段,寫明這一節沒有登記) */
function renderNoteSection(section, version, kind, { specs = true } = {}) {
  const entries = section?.[kind] ?? []
  const label = LEDGER_NOTE_KINDS[kind]
  const lines = [`## ${label}(${entries.length} 條)`, '']
  if (!entries.length) return [...lines, `帳本「${version}」節沒有登記${label}。`].join('\n')
  lines.push(`來源:套件內 \`${LEDGER_PACKAGE_PATH}\` 的「${version}」節 \`${kind}\`(唯一來源,本段由它產生)。${NOTE_INTRO[kind]}`, '')
  if (!specs) lines.push(shortenedLine(version, LEDGER_PACKAGE_PATH, '每一條的規格出處太長,這裡不列;'), '')
  for (const e of entries) lines.push(`- \`${e.id}\` \`${e.target}\`:${oneLine(e.note)}${specs ? `(規格:${oneLine(e.spec)})` : ''}`)
  return lines.join('\n')
}

/**
 * GitHub Release 說明的帳本部分:依序「新增 / 行為與畫面變更 / 破壞性變更」三段(RELEASE_NOTE_HEADINGS),一段都不省 ——
 * 沒有條目的段寫「帳本這一節沒有登記」,讀回驗收靠三個段名都在(releaseNotesMissingFromText)。節不存在 = 三段都沒有登記。
 */
export function renderReleaseNotes(ledger, version, { storyMoves = null, maxChars = RELEASE_NOTES_MAX_CHARS } = {}) {
  const problems = ledgerShapeProblems(ledger)
  if (problems.length) throw new LedgerError(`帳本形狀不對:${problems.slice(0, 3).join(';')}`)
  const section = ledger.releases[version]
  const assemble = (shrunk) => {
    const breaking = renderReleaseSection(ledger, version, { specs: !shrunk.includes('breakingSpecs') })
      || [`## ${RELEASE_NOTE_HEADINGS[2]}(0 條)`, '', `帳本「${version}」節沒有登記${RELEASE_NOTE_HEADINGS[2]}。`].join('\n')
    return [
      ...Object.keys(LEDGER_NOTE_KINDS).map((kind) => renderNoteSection(section, version, kind, { specs: !shrunk.includes('noteSpecs') })), breaking,
      renderStoryMovesSection(storyMoves, version, { short: shrunk.includes('stories') }), renderBacklogSection(ledger, version, { short: shrunk.includes('backlog') }),
    ].filter(Boolean).join('\n\n')
  }
  let text = assemble([])
  for (let i = 1; text.length > maxChars && i <= RELEASE_NOTES_SHRINK.length; i++) text = assemble(RELEASE_NOTES_SHRINK.slice(0, i))
  return text
}

/** 縮到底還是太長 → 一句說明(PR CI 與 release:status 共用這一個判定);放得下 → null */
export function releaseNotesLengthProblem(text, { maxChars = RELEASE_NOTES_MAX_CHARS } = {}) {
  if (text.length <= maxChars) return null
  return `發版說明太長:縮到底仍有 ${text.length} 字元,上限 ${maxChars}(GitHub Release 說明最多 ${RELEASE_BODY_HARD_MAX} 字元,超過會在 npm 發布之後才失敗)—— 把帳本這一節的 note / do 寫短,或併掉講同一件事的條目`
}

/** 這一版登記的 [舊名, 新名](範例檔路徑#export 名,src/ 底下) */
const storyMovesOf = (storyMoves, version) => Object.entries(storyMoves?.releases?.[version] ?? {})

/** 「範例改名或併掉」段:依舊名所在的檔分組,一個檔一行;同一個檔裡的新名只寫 export。沒有登記 → 空字串(不出段) */
export function renderStoryMovesSection(storyMoves, version, { short = false } = {}) {
  const moves = storyMovesOf(storyMoves, version)
  if (!moves.length) return ''
  const lines = [
    `## ${RELEASE_NOTE_STORY_HEADING}(${moves.length} 則)`,
    '',
    `舊名 → 現在看哪一則;整則拿掉的指到最接近的。產品的 \`@story-baseline\` 標記寫舊名照樣算數,不用為了升版改。${short ? shortenedLine(version, STORY_MOVES_PACKAGE_PATH, '這一版太多,這裡不列;') : `來源:套件內 \`${STORY_MOVES_PACKAGE_PATH}\`。`}`,
  ]
  if (short) return lines.join('\n')
  const byFile = new Map()
  for (const [from, to] of moves) {
    const [file, name] = from.split('#')
    const [toFile, toName] = to.split('#')
    if (!byFile.has(file)) byFile.set(file, [])
    byFile.get(file).push(`\`${name}\` → \`${toFile === file ? toName : to}\``)
  }
  lines.push('', ...[...byFile].map(([file, pairs]) => `- \`${file}\`:${pairs.join('、')}`))
  return lines.join('\n')
}

/** 編號清單縮短:三個以上連號寫成「頭–尾」 */
function idRuns(ids) {
  const runs = []
  for (const n of ids.map((id) => Number(id.slice(3))).sort((x, y) => x - y)) {
    const last = runs.at(-1)
    if (last && n === last[1] + 1) last[1] = n
    else runs.push([n, n])
  }
  const name = (n) => `BL-${String(n).padStart(3, '0')}`
  return runs.flatMap(([a, b]) => (b - a < 2 ? [...new Set([a, b])].map(name) : [`${name(a)}–${name(b)}`]))
}

/**
 * 「解掉的待辦」段:這一節寫到的每個 DS 待辦編號(條目的 backlog、無使用者可見變化、勘誤補登更早條目),一個編號一行。
 * 這一節沒有任何 backlog 登記 → 空字串(不出段)。勘誤補登的條目 id 只在這一段出現,讀回驗收靠它。
 * short = 整份說明太長時的寫法:只列編號,加上勘誤補登的條目 id。
 */
export function renderBacklogSection(ledger, version, { short = false } = {}) {
  const mentions = backlogMentions(ledger, { to: version }).filter((m) => m.section === version)
  if (!mentions.length) return ''
  const byId = new Map()
  for (const m of mentions) {
    if (!byId.has(m.id)) byId.set(m.id, [])
    byId.get(m.id).push(m)
  }
  const ids = [...byId.keys()].sort()
  const lines = [
    `## ${RELEASE_NOTE_BACKLOG_HEADING}(${ids.length} 項)`,
    '',
    `來源:套件內 \`${LEDGER_PACKAGE_PATH}\` 的「${version}」節(條目的 \`backlog\`、noVisibleChange 的 \`backlog\`、勘誤補登)。產品端程式裡標 \`@ds-workaround BL-###\` 的暫時做法、待辦裡等這些編號的列,升到這一版後 \`npm run governance:check\` 會擋下,拿掉暫時做法、改用 DS 再結案。`,
    '',
  ]
  if (short) {
    lines.push(shortenedLine(version, LEDGER_PACKAGE_PATH, '這一版太多,這裡只列編號,連號寫成一段;'), '', idRuns(ids).join('、'))
    const backfilled = [...new Set(mentions.filter((m) => m.via === 'errata').map((m) => `\`${m.entry}\``))]
    if (backfilled.length) lines.push('', `其中補登到更早條目的:${backfilled.join('、')}`)
    return lines.join('\n')
  }
  for (const id of ids) {
    const ms = byId.get(id)
    const current = ms.filter((m) => m.via !== 'errata' && m.via !== 'noVisibleChange').map((m) => `\`${m.entry}\``)
    const backfilled = new Map()
    for (const m of ms.filter((x) => x.via === 'errata')) {
      if (!backfilled.has(m.resolvedIn)) backfilled.set(m.resolvedIn, [])
      backfilled.get(m.resolvedIn).push(`\`${m.entry}\``)
    }
    const parts = [
      ...(current.length ? [current.join('、')] : []),
      ...[...backfilled].map(([v, entries]) => `${entries.join('、')}(${v ?? '?'} 已做完,本版補登)`),
      ...ms.filter((m) => m.via === 'noVisibleChange').map((m) => `沒有畫面 / API 變化 —— ${oneLine(m.reason)}`),
    ]
    lines.push(`- ${id}:${parts.join(';')}`)
  }
  return lines.join('\n')
}

/** 發布說明讀回驗收:那一節每個條目 id(changes、勘誤指到的 id、added、updated)都要出現在說明裡(整個 id 比對,不比子字串) */
export function idsMissingFromText(ledger, version, text) {
  if (typeof text !== 'string' || !text.trim()) throw new LedgerError('發布說明是空的 —— 沒驗到不是通過')
  const section = ledger?.releases?.[version]
  if (!section) return []
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const ids = [
    ...(section.changes ?? []).map((e) => e.id), ...(section.errata ?? []).map((e) => e.supersedes),
    ...Object.keys(LEDGER_NOTE_KINDS).flatMap((kind) => (section[kind] ?? []).map((e) => e.id)),
  ]
  return ids.filter((id) => !new RegExp(`(?<![A-Za-z0-9._:/-])${esc(id)}(?![A-Za-z0-9_:/-]|\\.[A-Za-z0-9])`).test(text))
}

/** 讀回驗收的段名那一半:三個段名(行首「## 段名(」)都要在,而且依序出現。回缺的 / 順序錯的段名 */
export function headingsMissingFromText(text) {
  if (typeof text !== 'string' || !text.trim()) throw new LedgerError('發布說明是空的 —— 沒驗到不是通過')
  const missing = []
  let last = -1
  for (const label of RELEASE_NOTE_HEADINGS) {
    const at = text.search(new RegExp(`^## ${label}\\(`, 'mu'))
    if (at < 0 || at < last) missing.push(`## ${label}`)
    else last = at
  }
  return missing
}

/** 讀回驗收(release-github-release 發布前用):缺的段名 + 缺的條目 id;說明空白 = 全部缺 */
export function releaseNotesMissingFromText(ledger, version, text, { storyMoves = null } = {}) {
  const moves = storyMovesOf(storyMoves, version).length
  const storyHeading = moves ? [`## ${RELEASE_NOTE_STORY_HEADING}(${moves} 則)`] : []
  if (typeof text !== 'string' || !text.trim()) {
    const section = ledger?.releases?.[version] ?? {}
    return [
      ...RELEASE_NOTE_HEADINGS.map((label) => `## ${label}`),
      ...(section.changes ?? []).map((e) => e.id), ...(section.errata ?? []).map((e) => e.supersedes),
      ...Object.keys(LEDGER_NOTE_KINDS).flatMap((kind) => (section[kind] ?? []).map((e) => e.id)),
      ...storyHeading,
    ]
  }
  return [...headingsMissingFromText(text), ...idsMissingFromText(ledger, version, text), ...storyHeading.filter((h) => !text.split(/\r?\n/).includes(h))]
}

// ── 消費端名單 ────────────────────────────────────────────────────────────────────
/**
 * 「曾刪除或改名、目前不存在」的名字 → 消費端寫入當下擋的名單(fork/references/ds-removed-names.json 的內容;
 * 讀者 = hooks/lib/_ds_removed_names.sh,由 check_consumer_code_quality.sh 呼叫)。
 * 「目前不存在」由帳本自己判:removed / renamed 條目之後,沒有更新的節對同一個 target 寫 behavior 條目(同名換義:名字回來了,
 * 比對閘 public-surface-invariant 會要求這一條),而且條目的 to 不是它自己(to = target 表示名字照用、由別處提供 ——
 * 例:DS 不再自己宣告的 animate-accordion-down 由 tw-animate-css 提供)。
 * 只收消費端程式 / 文件裡寫得出來的名字:出口名、CSS 變數、@utility class、元件參數(元件 + 參數)、子路徑。
 */
export function removedNamesProjection(ledger) {
  const sections = ledgerSections(ledger)
  const latest = sections.at(-1)?.[0]
  if (!latest) return []
  const selected = entriesBetween(ledger, { to: latest })
  const reintroduced = new Map()
  for (const { version, entry } of selected) {
    if (entry.change !== 'behavior') continue
    if (!reintroduced.has(entry.target)) reintroduced.set(entry.target, [])
    reintroduced.get(entry.target).push(version)
  }
  const stillExists = (entry, version) => entry.to === entry.target || (reintroduced.get(entry.target) ?? []).some((v) => compareVersions(v, version) > 0)
  const names = []
  const seen = new Set()
  for (const { version, entry } of selected) {
    if (!['removed', 'renamed'].includes(entry.change) || stillExists(entry, version)) continue
    const base = { since: version, id: entry.id, to: entry.to ?? null, do: entry.do, spec: entry.spec }
    let row = null
    if (entry.surface === 'export' && /^[A-Za-z_$][\w$]*$/.test(entry.target)) row = { kind: 'export', name: entry.target }
    else if (entry.surface === 'token' && /^--[\w-]+$/.test(entry.target)) row = { kind: 'token', name: entry.target }
    else if (entry.surface === 'class' && /^[\w-]+$/.test(entry.target)) row = { kind: 'class', name: entry.target }
    else if (entry.surface === 'subpath' && entry.target.startsWith('./')) row = { kind: 'subpath', name: `@qijenchen/design-system${entry.target.slice(1)}` }
    else if (entry.surface === 'prop') {
      // 元件參數:fix 列了元件就用它;沒有 fix 時從 target 推(`ChromeHeaderProps.lockDensity` → ChromeHeader;Labels 的鍵不收 —— 寫在物件字面值裡,
      // 名字太泛,「元件 + 參數」比不到)
      const m = /^([A-Z][A-Za-z0-9]*?)(?:OwnProps|Props)?\.([A-Za-z_$][\w$]*)$/.exec(entry.target)
      const components = entry.fix?.op === 'rename-prop' ? entry.fix.components : m && !/Labels$/.test(m[1]) ? [m[1]] : []
      const prop = entry.fix?.op === 'rename-prop' ? entry.fix.from : m?.[2]
      // 同名的 rename-prop 只是值對照(參數還在,例 RatingProps.size xs → sm)不收;change = removed 的(值對到 null 只是帶 codemod,
      // 例 0.1.0-beta.160 DataTableProps.rowHeight)參數已不存在,照收
      if (entry.change !== 'removed' && entry.fix?.op === 'rename-prop' && entry.fix.from === entry.fix.to) continue
      for (const component of components) {
        const key = `prop:${component}.${prop}`
        if (!prop || seen.has(key)) continue
        seen.add(key)
        // 參數的新名字寫成元件上要寫的那個參數名(`DialogContentProps.width` → width)
        const to = entry.change === 'removed' ? null : entry.fix?.op === 'rename-prop' ? entry.fix.to : entry.to ? entry.to.slice(entry.to.lastIndexOf('.') + 1) : null
        names.push({ kind: 'prop', name: prop, component, ...base, to })
      }
      continue
    }
    if (!row) continue
    const key = `${row.kind}:${row.name}`
    if (seen.has(key)) continue
    seen.add(key)
    names.push({ ...row, ...base })
  }
  return names.sort((a, b) => (a.kind + (a.component ?? '') + a.name).localeCompare(b.kind + (b.component ?? '') + b.name))
}

/** fork/references/ds-removed-names.json 的整份內容(build-fork-governance 與 CLI 共用,同一份序列化) */
export function removedNamesDocument(ledger) {
  return {
    $comment: `generated from ${LEDGER_REPO_PATH} (packages/design-system/tools/changes/ledger.mjs removedNamesProjection) — do not edit; read by hooks/lib/_ds_removed_names.sh (check_consumer_code_quality.sh)`,
    schemaVersion: 1,
    source: LEDGER_REPO_PATH,
    names: removedNamesProjection(ledger),
  }
}

// CLI:`node ledger.mjs removed-names [帳本路徑]` → 印出名單 JSON(預設讀同一包的 ds-changes.json)
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command, path] = process.argv.slice(2)
  if (command !== 'removed-names') {
    console.error('usage: node ledger.mjs removed-names [path/to/ds-changes.json]')
    process.exit(2)
  }
  const file = path ?? fileURLToPath(new URL(`../../${LEDGER_PACKAGE_PATH}`, import.meta.url))
  let ledger
  try { ledger = JSON.parse(readFileSync(file, 'utf8')) } catch (error) { console.error(`INSTRUMENT-FAIL ledger: ${file}: ${error.message}`); process.exit(2) }
  process.stdout.write(`${JSON.stringify(removedNamesDocument(ledger), null, 2)}\n`)
}
