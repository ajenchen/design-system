#!/usr/bin/env node
/**
 * @takes-over packages/design-system/ds-canonical/references/props-naming.md#相容政策 「**登記變更帳本**(取代相容墊片的機制,給升版的消費端 —— 通常是 AI —— 照表改):`../../ds-changes.json`(repo 路徑 `packages/design-system/ds-changes.json`,隨 npm 出貨)「下一版」那一節,每條寫 surface / target / change / to / do / spec,能機械改寫就附 `fix`;token 退場另在分類表 `retired` 登記 user 原話(`../../src/tokens/orphan-tokens.spec.md`「退場流程」)。節的鍵 = 含這些變更的版本號;已發布的節不改,寫錯在新節加 `errata`。」
 * @implements packages/design-system/ds-canonical/references/props-naming.md#相容政策 「**登記變更帳本**(取代相容墊片的機制,給升版的消費端 —— 通常是 AI —— 照表改):`../../ds-changes.json`(repo 路徑 `packages/design-system/ds-changes.json`,隨 npm 出貨)「下一版」那一節,每條寫 surface / target / change / to / do / spec」
 * @implements packages/design-system/ds-canonical/references/props-naming.md#相容政策 「**登記變更帳本**(取代相容墊片的機制,給升版的消費端 —— 通常是 AI —— 照表改)」
 * @takes-over packages/design-system/ds-canonical/references/props-naming.md#相容政策 「**每條寫什麼**:`added` / `updated` 寫 `id`(`<版本>/<英數>`)、`target`(消費端寫得出來的名字)、`note`(一到三句:消費端看得到什麼)、`spec`(出貨檔「段名」)、`paths`(涵蓋的 repo 檔,或以 `/` 結尾的資料夾;不用萬用字元,資料夾至少三層、在 `packages/<套件>/src/` 底下要指到 `src/<類別>/<名字>/`);`added` 另可列 `exports`(涵蓋的新出口)。破壞性變更條目也可以帶 `paths`,已寫在那裡的改動不必再寫一條。」
 * @implements packages/design-system/ds-canonical/references/props-naming.md#相容政策 「**每條寫什麼**:`added` / `updated` 寫 `id`(`<版本>/<英數>`)、`target`」
 * @implements packages/design-system/ds-canonical/references/props-naming.md#相容政策 「`note`(一到三句」
 * @implements packages/design-system/ds-canonical/references/props-naming.md#相容政策 「`spec`(出貨檔「段名」)、`paths`(涵蓋的 repo 檔,或以 `/` 結尾的資料夾;不用萬用字元,資料夾至少三層、在 `packages/<套件>/src/` 底下要指到 `src/<類別>/<名字>/`);`added` 另可列 `exports`(涵蓋的新出口)。破壞性變更條目也可以帶 `paths`,已寫在那裡的改動不必再寫一條。」
 * @implements packages/design-system/ds-canonical/references/props-naming.md#相容政策 「**一個改動登記成下面其中一類**,寫進變更帳本「下一版」那一節(與破壞性變更同一節)」
 * @gate-contract
 *   保證: 跟「上一個發布 tag」比,下面「量得到的範圍」裡每一個破壞性差異都寫在變更帳本 `packages/design-system/ds-changes.json`
 *         「下一版」那一節,而且帳本寫的每一條機器看得到的變更都真的發生了。消費端(通常是 AI)讀帳本時,「沒寫 = 沒有破壞性改動」
 *         只對量得到的範圍成立;範圍外的(見下方「已知限制」)要靠作者寫 change = behavior / rule 條目。
 *         量得到的範圍(scripts/lib/public-surface.mjs,TypeScript checker,解析後的介面全文比對):
 *         (a) package.json exports 的每個子路徑(含 ./tokens/*、./hooks/*、./styles/*、./tools/*)與每個子路徑的出口(拿掉、從執行期降成只剩型別);
 *         (b) 每個出口展開後的完整介面:props / 型別攤平到含繼承來的成員(extends、Omit、Pick、交集、二擇一聯集都算),
 *             每個成員印成正規化型別文字(別名展開、聯集排序、DS 物件印成 {DS} 由它自己的住處另外量、外部具名型別印名字);
 *             函式出口比參數列與回傳;非物件的型別出口比展開後的全文;`declare module` 擴充(DataTable 的 ColumnMeta)。
 *             差異 = 成員消失、選填變必填、既有出口新增必填成員(消費端給值的一方)、型別文字任何改變;
 *             元件參數只多收值(舊的聯集每一支都還在)跟新的選填成員一樣算純新增;出口常數(無型別註記的資料)只比形狀不比內容;
 *         (c) 出貨 CSS 宣告的自訂屬性(拿掉),與舊版宣告過它的每個情境裡「實際生效的值」(var() 解開;情境自己沒宣告就繼承
 *             base = :root / @theme / html)—— 改值、或只拿掉某個情境的覆寫(dark 刪掉、:root 還在 → 那個情境改吃 base 的值)都算;
 *             情境以單一選擇器為單位(選擇器清單逐個拆開,`:not(…)` 讓位限定不算情境的一部分,所以拆成兩條或合成一條不算改);
 *             (d) DS 自訂的 @utility(拿掉);
 *         (e) 預設值:cva defaultVariants、出口元件參數解構的預設、本體裡對解構參數寫的 `x ?? 字面值` / `x ?? t(…, 字面值)`
 *             (含經本體 const 轉一手的)、components / patterns 裡以具名常數表達的預設(名字帶 DEFAULT 或被當後備值);改值或拿掉都算。
 *         規格散文不比(每版 47–96 份 spec 有改,逐份歸類會變蓋章)。
 *   已知限制(量不到,作者必須自己寫 behavior / rule 條目):執行期行為與語意(同一個值意思變了);依賴型別升級造成的透傳縮窄
 *         (前提:新舊兩邊都從同一份 node_modules —— repo 的 —— 解析 Radix / TanStack / React 型別;由 lib/public-surface.mjs createProgram
 *         驗,載入了 repo 以外的 node_modules 檔 = 儀器失效 —— 判斷是共用的 scripts/lib/repo-scratch.mjs foreignModuleFiles;--selftest 在舊樹旁
 *         放一份別的 TanStack 證明讀不到它、repo 沒有只有上層有的套件證明會儀器失效,BL-534);DS 物件型別只換了另一個 DS 物件(兩邊都印 {DS},
 *         成員差異仍在各自的住處報);二擇一聯集收窄成更嚴的組合(成員依名字合併);後備值經 hook / 函式間接決定
 *         (例 Dialog 寬由 `tierPx ?? DIALOG_WIDTH_TIERS.md` 算);@custom-variant、CSS 選擇器與 keyframes;出口常數的內容;
 *         CSS 的串接只模型化「情境自己 → base」一層(`[data-ui-size]` 這種只看屬性存在的情境不會被當成 `[data-ui-size="lg"]` 的上層,
 *         選擇器權重與宣告順序跨檔也不算),舊版沒宣告過的情境裡新長出的值不比。
 *   紅: 偵測到的差異在那一節沒有對應條目(漏寫,印出可貼上的條目骨架)/ removed、renamed、required、narrowed、default 條目
 *       對不到任何偵測到的差異(寫了卻沒發生)/ renamed 的 to 在新介面不存在 / 任何一節的 spec 不是工作樹的出貨檔或檔裡沒有那個段名
 *       (舊節的段名後來改了 → 在新節寫 errata 更正)/ fix.op 不是 rename-prop、rename-export、rename-token、add-column-meta、replace-import、add-type-argument、remove-option-keys /
 *       帳本形狀錯(id 重複、欄位缺、do 不是一到三句)/ 帳本最後一節的排版不是 scripts/lib/ledger-layout.mjs 的輸出(整份 JSON.stringify 重寫)/ 上一個發布 tag 的帳本已有的節(≤ 那一版)跟現在不逐位元相同 /
 *       有比「下一版」更新的節 / 帳本沒有隨 npm 出貨(package.json files 與 exports "./ds-changes.json")/
 *       同名換義:登記已移除或改名的名字又出現在公開介面,卻沒有之後一節同 target 的 behavior 條目 → 指名並 exit 1。
 *       上一個發布 tag 還沒有帳本(引入帳本的那一版)時,帳本裡 ≤ 那一版的每一節改成逐段對 tag 驗(那一版 vs 它前一個發布 tag)。
 *   綠: 上面全部 0 筆。不是抽籤:純靜態量測(git archive + TypeScript 5.9.3 checker + 讀檔),沒有時序、取樣或網路,
 *       同一棵樹、同一個 tag 重跑結果逐字相同;型別文字由本檔自己正規化(不用 TS 的顯示字串),TS 印法改變不會讓結果翻面。
 *       對照組(--selftest):合成新舊兩棵樹,二十三類各破一處(含審查列的七種縮窄:物件型別間收窄、回呼參數、必填位置參數、
 *       回傳型別、CSS 改值、預設搬進本體、搬到 base interface 同時收窄,與既有型別新增必填成員(含巢狀物件)、只刪 dark 覆寫)—— 每一處都必紅且只指名那一處、
 *       選擇器清單拆開 + `:not()` 值不變必 0 差異(拆開後真的改值仍只指名那一個)、
 *       登記齊全必綠;帳本的十種紅各一面;發版端說明(新增 / 行為與畫面變更 / 破壞性變更三段)少一行只指名那一條;真實資料:146→147 的 CalendarOwnProps.onCreateEvent、
 *       147→148 的 AppShellProps.mainMinWidth 與 FileUpload.buttonLabel、148→149 的 InputProps.height 與
 *       DataTableFilterPanelLabels.clearAll —— 拿掉帳本那一條就只指名它。
 *   儀器失效(exit 2,印 INSTRUMENT-FAIL): 找不到上一個發布 tag(CI 要 fetch-depth: 0 帶 tag)、git archive 失敗、前提「新舊兩邊用同一份 node_modules(repo 的)」不成立(載入了 repo 以外的 node_modules 檔)、
 *       任一邊量到 0 個子路徑或 0 個出口、讀不到帳本或不是合法 JSON、版本號不是 semver —— 不讀成通過。
 *
 *   另保證(發版說明涵蓋,印「release-notes-coverage」;2027-01-02 前是另一支檢查,兩支量同一份介面、讀同一份帳本,併在這裡只量一次): 跟「上一個發布 tag」比,下面幾種改動在變更帳本 `packages/design-system/ds-changes.json`「下一版」那一節都有對應登記 ——
 *         發版說明(scripts/tools/release-github-release.mjs 依序產生「新增 / 行為與畫面變更 / 破壞性變更」三段)才不會漏寫:
 *         (1) 改到「預覽看得見」的檔:集合 = scripts/tools/release-orchestrator.mjs 的 PRODUCT_VISIBLE(發版同意綁的同一份,不另立清單);
 *             tag 與工作樹之間新增 / 修改 / 刪除的檔(含還沒 git add 的新檔)。每個檔都要被這一節某一條的 paths 涵蓋:
 *             added(新增)/ updated(行為與畫面變更)/ changes(破壞性變更,帶 paths 時)/ noVisibleChange(無使用者可見變化,一定附 reason)。
 *         (2) 新增的公開出口:scripts/lib/public-surface.mjs 量的同一套 exports(子路徑 + 每個子路徑的出口名;同一次量測交給 exportAdditions)。
 *             每個新子路徑 / 新出口名(或既有名字多了能 import 它的子路徑)都要被涵蓋:added 的 target / exports、noVisibleChange 的 exports、
 *             changes 的 target / to(改名的新名字);新出口若來自一個已被涵蓋的新子路徑,算一起涵蓋。
 *         (3) 拿掉、併掉或改名的 Storybook 範例(`packages/design-system/src/` 底下每個 `*.stories.tsx` 的 export):舊名寫進範例舊名對照
 *             `packages/design-system/ds-story-moves.json` 這一版那一節,指到現在看哪一則。產品的 @story-baseline 標記與 GitHub Release 說明都讀它。
 *         另外,這一版產生的說明放得進 GitHub Release(ledger.mjs releaseNotesLengthProblem;超過要到 npm 發布之後才失敗)。
 *         登記規則(哪些改動算哪一類、誰在什麼時候登記 = 改動的作者在同一個 commit 寫):
 *         packages/design-system/ds-canonical/references/props-naming.md「相容政策」。
 *   涵蓋這一段的紅: 漏登記(預覽看得見的檔 / 新增出口 / 新子路徑沒有任何一條涵蓋,印出可貼上的骨架)/ 寫了卻沒改(某條的 paths 對不到任何跟 tag 不同的檔、
 *       added / noVisibleChange 的 exports 列了不是新增的名字)/ added、updated 的 spec 不是工作樹的出貨檔或檔裡沒有那個段名 /
 *       帳本形狀錯(ledger.mjs ledgerShapeProblems:paths 太寬或用萬用字元、noVisibleChange 沒有 reason、note 不是一到三句、id 重複 …)/
 *       帳本任何一個物件裡同一個鍵出現兩次以上(duplicateKeyProblems,讀原始文字:JSON.parse 只留最後一個,前面那段的條目靜默消失,
 *       上面那支讀解析後物件的形狀檢查看不到;指名物件位置、鍵與每次出現的行號)/
 *       拿掉或改名的範例沒寫進對照、對照的新名現在不存在、舊名現在又有這一則、舊名上一版沒有 /
 *       說明縮到底仍超過長度上限 /
 *       這一節依 renderer 產生的說明過不了發版端的讀回驗收(三個段名依序都在、每個條目 id 都在)→ 指名並 exit 1。
 *   涵蓋這一段的綠: 上面全部 0 筆。純靜態:git diff / ls-files 讀檔名 + git archive 上一個 tag + TypeScript checker 讀出口名,沒有時序、取樣或網路。
 *   涵蓋這一段的儀器失效(exit 2,印 INSTRUMENT-FAIL): 找不到上一個發布 tag(CI 要 fetch-depth: 0 帶 tag)、git diff / ls-files 失敗、
 *       PRODUCT_VISIBLE 讀不到或是空的、任一邊量到 0 個出口、帳本讀不到或不是合法 JSON —— 不讀成通過。
 *   涵蓋這一段的對照組(--selftest): 合成資料逐條各紅一面、登記齊全必綠;renderer 三段依序、少一段 / 換順序 / 少一個 id 只指名那一處;
 *       重複鍵:合成文字(巢狀物件 / 陣列裡的物件各重複一次 → 只指名那兩處與行號;兄弟物件同名鍵、字串值裡的「"鍵":」不算)、
 *       真實帳本照原樣 0 筆、在最後一節的 changes 前注入一個 "changes": [] → 只指名那一節的 changes 與兩個行號
 *       (而且注入後 JSON.parse 的結果與原樣逐位元相同 = 讀解析後物件的檢查看不到);
 *       真實資料:v0.1.0-beta.148 → v0.1.0-beta.149 改到的預覽看得見的檔照新規則全部紅(beta.149 只有破壞性變更段的根因),
 *       每個檔各給一條精確豁免後全綠、拿掉其中一條只指名那一個檔;同一段新增的出口(isLinkInputValueLinkable、SurfaceEyebrow、
 *       ./ds-changes.json 等)沒登記必紅、登記後綠。
 *
 * 取代(2026-11-16):root-exports-invariant.mjs(只量 root 出口)與 compat-policy-invariant.mjs 的 NC3 / NC4(只量 *Props / *Labels
 * 的成員),兩份登記清單 scripts/root-exports-removals.json、scripts/breaking-changes.json 併進帳本。需求原文(user 2026-11-15):
 * 「主要其實也是讓要更新的消費者，通常會是 AI ，可以很清楚明確知道新版增刪改了什麼可以避免breaking change ，也可以更有效率更準確地直接符合新的ds的規範和原則」。
 *
 * 用法:
 *   node scripts/gates/static/public-surface-invariant.mjs                       上一個發布 tag → 工作樹,對帳本「下一版」那一節(破壞性差異 + 發版說明涵蓋)
 *   node scripts/gates/static/public-surface-invariant.mjs --base=<tag> --head=<tag>   兩個 tag 之間,對帳本 <head 版號> 那一節(回填 / 證據)
 *   node scripts/gates/static/public-surface-invariant.mjs --skeleton           只印未登記的破壞性差異的條目骨架(JSON)
 *   node scripts/gates/static/public-surface-invariant.mjs --selftest
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { diffSurfaces, exportAdditions, measureSurface, reactTypesFor, SurfaceInstrumentError, surfaceHas } from '../../lib/public-surface.mjs'
import { repoScratchDir } from '../../lib/repo-scratch.mjs'
import {
  compareVersions, entriesBetween, LEDGER_DETECTED_CHANGES, LEDGER_FIX_OPS, LEDGER_NOTE_KINDS, LEDGER_REPO_PATH, LedgerError, ledgerSections, ledgerShapeProblems, parseSpecRef,
  pathCovers, RELEASE_NOTES_MAX_CHARS, releaseNotesLengthProblem, releaseNotesMissingFromText, renderReleaseNotes, STORY_MOVES_REPO_PATH,
} from '../../../packages/design-system/tools/changes/ledger.mjs'
import { PRODUCT_VISIBLE } from '../../tools/release-orchestrator.mjs'
import { releaseCreateArgs, releaseLedgerNotes, releaseNotesMissing } from '../../tools/release-github-release.mjs'
import { lastReleaseLayoutProblems } from '../../lib/ledger-layout.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'

const PS_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const PS_PKG = 'packages/design-system'
const PS_LEDGER_EXPORT = './ds-changes.json'
const INSTRUMENT_FAIL = 'INSTRUMENT-FAIL'

// ── 帳本 ↔ 差異 ─────────────────────────────────────────────────────────────────
const family = (surface) => (surface === 'prop' || surface === 'type' ? 'member' : surface)
/** 差異的 change → 帳本可接受的 change */
const ACCEPTS = Object.freeze({ removed: ['removed', 'renamed'], required: ['required'], narrowed: ['narrowed'], default: ['default'] })

const slug = (target) => target.replace(/^\.\//, 'subpath:').replace(/[^A-Za-z0-9._:-]+/g, '-')
export function skeletonOf(diff, version) {
  return {
    id: `${version}/${slug(diff.target)}`, surface: diff.surface, target: diff.target, change: diff.change,
    do: `<一到三句,與 spec 一致;機器偵測:${diff.detail}>`, spec: '<出貨檔路徑「段名」>',
  }
}

/** npm `files` 的最小比對(** / * / {a,b} / 開頭 ! 排除;目錄名涵蓋整個目錄) */
function filesMatcher(patterns) {
  const esc = (s) => s.replace(/[.+^$()|[\]\\]/g, '\\$&')
  const toRe = (g) => {
    let re = ''
    for (let i = 0; i < g.length; i += 1) {
      const c = g[i]
      if (c === '*' && g[i + 1] === '*') { re += '.*'; i += 1; if (g[i + 1] === '/') i += 1 } else if (c === '*') re += '[^/]*'
      else if (c === '{') { const j = g.indexOf('}', i); re += `(?:${g.slice(i + 1, j).split(',').map(esc).join('|')})`; i = j } else re += esc(c)
    }
    return new RegExp(`^${re}(?:/.*)?$`)
  }
  const pos = patterns.filter((p) => !p.startsWith('!')).map(toRe)
  const neg = patterns.filter((p) => p.startsWith('!')).map((p) => toRe(p.slice(1)))
  return (rel) => ['package.json', 'README.md'].includes(rel) || (pos.some((r) => r.test(rel)) && !neg.some((r) => r.test(rel)))
}

/** spec 欄的檢查:路徑在出貨檔裡、檔案存在、檔裡有那個段名。pkgDir = 那一版的 packages/design-system */
export function specProblem(spec, pkgDir) {
  const ref = parseSpecRef(spec)
  if (!ref) return `spec「${spec}」要寫成「出貨檔路徑「段名」」`
  let pkg
  try { pkg = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8')) } catch { return `讀不到 ${pkgDir}/package.json(判不出出貨檔)` }
  if (!filesMatcher(pkg.files ?? [])(ref.path)) return `spec 的「${ref.path}」不在 package.json files 裡 —— 不是出貨檔,消費端的 node_modules 讀不到`
  const abs = join(pkgDir, ref.path)
  if (!existsSync(abs)) return `spec 的「${ref.path}」不存在`
  if (!readFileSync(abs, 'utf8').includes(ref.section)) return `spec 的「${ref.path}」裡找不到段名「${ref.section}」`
  return null
}

/**
 * 純函式:一節的條目 ↔ 偵測到的差異。
 * diffs = diffSurfaces();head = 新快照(查 renamed 的 to);pkgDir = 新樹的 packages/design-system(查 spec)。
 */
export function checkSection({ diffs, head, ledger, version, pkgDir }) {
  const problems = []
  const section = ledger?.releases?.[version] ?? { changes: [] }
  const entries = Array.isArray(section.changes) ? section.changes : []
  const at = `${LEDGER_REPO_PATH} releases["${version}"]`
  // 改名條目也說明了「新名字是新的必填成員」那一筆(同一件事的兩面:舊名消失 + 新名必填)
  const matches = (e, d) => family(e.surface) === family(d.surface) && (
    (e.target === d.target && (ACCEPTS[d.change] ?? []).includes(e.change))
    || (d.change === 'required' && e.change === 'renamed' && e.to === d.target))
  for (const d of diffs) {
    if (entries.some((e) => matches(e, d))) continue
    problems.push(`漏寫:${d.surface} ${d.target}(${d.change}:${d.detail})—— ${at} 沒有對應條目。骨架:${JSON.stringify(skeletonOf(d, version))}`)
  }
  for (const e of entries) {
    const where = `${at} ${e.id ?? '(沒有 id)'}`
    if (LEDGER_DETECTED_CHANGES.includes(e.change) && !diffs.some((d) => matches(e, d))) {
      problems.push(`寫了卻沒發生:${where}(${e.surface} ${e.target} ${e.change})—— 比對閘在這一版沒有偵測到這個差異;target 寫錯、這一版其實沒改、或它是行為 / 規則變更(change 改寫 behavior / rule)`)
    }
    if (e.change === 'renamed' && typeof e.to === 'string' && !surfaceHas(head, family(e.surface) === 'member' ? 'prop' : e.surface, e.to)) {
      problems.push(`改名的 to 不存在:${where} 的 to「${e.to}」在這一版的公開介面找不到(${e.surface} 同一套鍵)`)
    }
    if (typeof e.spec === 'string') {
      const p = specProblem(e.spec, pkgDir)
      if (p) problems.push(`${where}:${p}`)
    }
  }
  return problems
}

/**
 * 每一節(套完勘誤)的 spec 都要指得到工作樹的出貨檔與段名 —— 升版指令與報告一律指向消費端裝的那一版套件裡的規格;
 * 舊節的段名後來改了,要在新節寫 errata(supersedes 舊 id、給新的 spec),不能讓消費端照舊指標找不到。
 */
export function allSpecProblems(ledger, version, pkgDir) {
  const problems = []
  for (const { version: v, entry } of entriesBetween(ledger, { to: version })) {
    if (v === version || typeof entry.spec !== 'string') continue
    const p = specProblem(entry.spec, pkgDir)
    if (p) problems.push(`${LEDGER_REPO_PATH} releases["${v}"] ${entry.id}:${p}(舊節不改;在 releases["${version}"] 加 errata { supersedes: "${entry.id}", spec: "<新的段名>" })`)
  }
  return problems
}

/** 已發布節逐位元相同(errata 只能寫在新節,所以舊節永遠不動) */
export function frozenSectionProblems(ledger, baseLedger, baseVersion) {
  const problems = []
  const old = new Map(ledgerSections(baseLedger))
  const now = new Map(ledgerSections(ledger))
  for (const [v, s] of old) {
    if (compareVersions(v, baseVersion) > 0) continue
    if (!now.has(v)) problems.push(`已發布的節 releases["${v}"] 不見了 —— 帳本只加不刪`)
    else if (JSON.stringify(now.get(v)) !== JSON.stringify(s)) problems.push(`已發布的節 releases["${v}"] 跟 v${baseVersion} 的帳本不逐位元相同 —— 已發布的節不改,更正寫在新節的 errata(supersedes 舊 id)`)
  }
  for (const [v] of now) {
    if (compareVersions(v, baseVersion) <= 0 && !old.has(v)) problems.push(`releases["${v}"] 比上一個發布 v${baseVersion} 舊,但 v${baseVersion} 的帳本沒有這一節 —— 帳本出貨後不能補登舊節`)
  }
  return problems
}

/**
 * 同名換義:帳本登記「已移除 / 改名」的名字現在又出現在公開介面 → 一定要有更新一節、同一個 target 的 behavior 條目說明新意思。
 * 消費端寫入檢查的名單(removedNamesProjection)靠這一條判斷「目前不存在」;to = target(名字照用、由別處提供)除外。
 */
export function reintroducedProblems(ledger, head) {
  const latest = ledgerSections(ledger).at(-1)?.[0]
  if (!latest) return []
  const all = entriesBetween(ledger, { to: latest })
  const problems = []
  for (const { version, entry } of all) {
    if (!['removed', 'renamed'].includes(entry.change) || entry.to === entry.target) continue
    if (!surfaceHas(head, family(entry.surface) === 'member' ? 'prop' : entry.surface, entry.target)) continue
    const explained = all.some((x) => x.entry.change === 'behavior' && x.entry.target === entry.target && compareVersions(x.version, version) > 0)
    if (!explained) problems.push(`同名換義:${entry.id} 登記 ${entry.target} 已${entry.change === 'renamed' ? '改名' : '移除'},但它現在又在公開介面裡 —— 在之後的節寫一條 change = behavior、target 相同的條目說明新意思(消費端寫入檢查才會放行這個名字)`)
  }
  return problems
}

/** 下一版的節是哪一個:package.json 已經 bump → 就是它;還沒 bump → 帳本裡唯一一個比上一個發布新的節(沒有就用 bump 一號的版本) */
export function resolveCurrentVersion({ ledger, baseVersion, pkgVersion }) {
  const problems = []
  const cmp = compareVersions(pkgVersion, baseVersion)
  if (cmp < 0) throw new LedgerError(`package.json 的版本 ${pkgVersion} 比上一個發布 v${baseVersion} 還舊`)
  const newer = ledgerSections(ledger).map(([v]) => v).filter((v) => compareVersions(v, baseVersion) > 0)
  let version
  if (cmp > 0) {
    version = pkgVersion
    for (const v of newer) if (v !== pkgVersion) problems.push(`releases["${v}"] 不是下一版:package.json 已經是 ${pkgVersion},這一版的變更要寫在 releases["${pkgVersion}"]`)
  } else if (newer.length > 1) {
    version = newer[0]
    problems.push(`帳本有 ${newer.length} 個比 v${baseVersion} 新的節(${newer.join('、')})—— 下一版只有一節`)
  } else {
    version = newer[0] ?? bumpPrerelease(baseVersion)
  }
  return { version, problems }
}
function bumpPrerelease(v) {
  const m = /^(.*-[A-Za-z-]+\.)(\d+)$/.exec(v)
  if (m) return `${m[1]}${Number(m[2]) + 1}`
  const [a, b, c] = v.split('.').map(Number)
  return `${a}.${b}.${c + 1}`
}

// ── 發版說明涵蓋:這一版的改動 ↔ 帳本的登記 ─────────────────────────────────────────
export const isProductVisible = (path, patterns = PRODUCT_VISIBLE) => patterns.some((re) => re.test(path))

/** 一節裡會涵蓋東西的每一條:{ label, paths, names } —— names = 它涵蓋的出口名 / 子路徑 */
function coverers(section) {
  const rows = []
  for (const e of section.changes ?? []) rows.push({ label: e.id, kind: 'changes', paths: e.paths ?? [], names: [e.target, e.to].filter(Boolean) })
  for (const kind of Object.keys(LEDGER_NOTE_KINDS)) {
    for (const e of section[kind] ?? []) rows.push({ label: e.id, kind, paths: e.paths ?? [], names: kind === 'added' ? [e.target, ...(e.exports ?? [])] : [] })
  }
  ;(section.noVisibleChange ?? []).forEach((e, i) => rows.push({ label: `noVisibleChange[${i}]`, kind: 'noVisibleChange', paths: e.paths ?? [], names: e.exports ?? [] }))
  return rows
}

/**
 * 純函式:一節的登記 ↔ 這一版的改動。
 * changedFiles = 跟 tag 不同的全部檔(repo 相對路徑);additions = exportAdditions();pkgDir = 工作樹的 packages/design-system(查 spec;null = 不查)。
 */
export function coverageProblems({ section = {}, version, changedFiles, additions, pkgDir = null, patterns = PRODUCT_VISIBLE }) {
  const problems = []
  const at = `${LEDGER_REPO_PATH} releases["${version}"]`
  const rows = coverers(section ?? {})
  const changed = [...new Set(changedFiles)].sort()
  const product = changed.filter((f) => isProductVisible(f, patterns))
  for (const f of product) {
    if (!rows.some((r) => r.paths.some((p) => pathCovers(p, f)))) problems.push(`漏登記(預覽看得見的檔):${f} —— ${at} 沒有任何一條的 paths 涵蓋它`)
  }
  const newSubpaths = new Set(additions.filter((a) => a.surface === 'subpath').map((a) => a.target))
  const covered = (name) => rows.some((r) => r.names.includes(name))
  for (const a of additions) {
    if (a.surface === 'subpath') {
      if (!covered(a.target)) problems.push(`漏登記(新子路徑):${a.target}(${a.detail})—— ${at} 的 added 寫一條 target = "${a.target}",或在 noVisibleChange 的 exports 列它並寫理由`)
      continue
    }
    const viaSubpath = (a.subpaths ?? []).some((sp) => newSubpaths.has(sp) && covered(sp))
    if (!covered(a.target) && !viaSubpath) problems.push(`漏登記(新增出口):${a.target}(${a.detail})—— ${at} 的 added 寫一條 target = "${a.target}"(或列進某條 added 的 exports),或在 noVisibleChange 的 exports 列它並寫理由`)
  }
  for (const r of rows) {
    for (const p of r.paths) {
      if (!changed.some((f) => pathCovers(p, f))) problems.push(`寫了卻沒改:${at} ${r.label} 的 paths「${p}」對不到任何跟上一個發布 tag 不同的檔 —— 路徑寫錯、或那個改動已經還原(拿掉這一項)`)
    }
  }
  const added = new Set(additions.map((a) => a.target))
  for (const e of section?.added ?? []) for (const x of e.exports ?? []) if (!added.has(x)) problems.push(`寫了卻沒加:${at} ${e.id} 的 exports「${x}」不是這一版新增的出口 / 子路徑`)
  ;(section?.noVisibleChange ?? []).forEach((e, i) => {
    for (const x of e.exports ?? []) if (!added.has(x)) problems.push(`寫了卻沒加:${at} noVisibleChange[${i}] 的 exports「${x}」不是這一版新增的出口 / 子路徑`)
  })
  if (pkgDir) {
    for (const kind of Object.keys(LEDGER_NOTE_KINDS)) {
      for (const e of section?.[kind] ?? []) {
        if (typeof e?.spec !== 'string') continue
        const p = specProblem(e.spec, pkgDir)
        if (p) problems.push(`${at} ${e.id}:${p}`)
      }
    }
  }
  return problems
}

/**
 * 純函式:JSON 文字裡,同一個物件出現兩次以上的鍵 → [{ path, key, lines }](依第一次出現的行排序)。
 * path = 那個物件的位置(例 releases["0.1.0-beta.151"]),lines = 每次出現的行號(1 起算)。
 * 起因(2026-11-25,TRACKER R51):合回時兩側條目拼接,0.1.0-beta.151 出現兩個 noVisibleChange 鍵,JSON.parse 只留後一個,
 * 前一個的 5 筆豁免靜默消失 —— 解析後的物件已經沒有痕跡,所以只能讀原始文字。
 * 只看結構:字串裡的引號、跳脫與冒號不算鍵;不驗 JSON 合法性(那由之後的 JSON.parse 判)。
 */
export function duplicateJsonKeys(text) {
  const found = []
  const stack = []
  let line = 1
  const childPath = () => {
    const top = stack[stack.length - 1]
    if (!top) return ''
    if (top.kind === 'array') return `${top.path}[${top.index}]`
    return /^[A-Za-z_$][\w$]*$/.test(top.lastKey) ? `${top.path}${top.path ? '.' : ''}${top.lastKey}` : `${top.path}[${JSON.stringify(top.lastKey)}]`
  }
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === '\n') { line++; continue }
    if (c === '"') {
      const startLine = line
      let j = i + 1
      let raw = ''
      for (; j < text.length && text[j] !== '"'; j++) {
        if (text[j] === '\\') { raw += text[j] + (text[j + 1] ?? ''); j++; continue }
        if (text[j] === '\n') line++
        raw += text[j]
      }
      const top = stack[stack.length - 1]
      if (top?.kind === 'object' && top.expectKey) {
        let key = raw
        try { key = JSON.parse(`"${raw}"`) } catch { /* 不合法的跳脫:照原字比對,合法性交給 JSON.parse */ }
        if (top.keys.has(key)) top.keys.get(key).push(startLine)
        else top.keys.set(key, [startLine])
        top.lastKey = key
        top.expectKey = false
      }
      i = j
      continue
    }
    if (c === '{' || c === '[') {
      const path = childPath()
      stack.push(c === '{' ? { kind: 'object', path, keys: new Map(), expectKey: true, lastKey: '' } : { kind: 'array', path, index: 0 })
      continue
    }
    if (c === '}' || c === ']') {
      const frame = stack.pop()
      if (frame?.kind === 'object') for (const [key, lines] of frame.keys) if (lines.length > 1) found.push({ path: frame.path, key, lines })
      continue
    }
    if (c === ',') {
      const top = stack[stack.length - 1]
      if (top?.kind === 'object') top.expectKey = true
      else if (top?.kind === 'array') top.index++
    }
  }
  return found.sort((a, b) => a.lines[0] - b.lines[0])
}

/** 帳本原始文字的重複鍵 → 問題字串(指名物件位置、鍵、每次出現的行號) */
export function duplicateKeyProblems(text, label = LEDGER_REPO_PATH) {
  return duplicateJsonKeys(text).map(({ path, key, lines }) =>
    `重複鍵:${label} ${path || '(最外層)'} 的「${key}」出現 ${lines.length} 次(第 ${lines.join('、')} 行)—— JSON.parse 只留最後一個,前面那段的內容會靜默消失;把它們併成一個鍵`)
}

/** 這一節照 renderer 產生的說明,過得了發版端同一支讀回驗收(三段依序、每個 id 都在)嗎 */
export function renderedNotesProblems(ledger, version, storyMoves = null) {
  const text = renderReleaseNotes(ledger, version, { storyMoves })
  const tooLong = releaseNotesLengthProblem(text)
  const missing = releaseNotesMissingFromText(ledger, version, text, { storyMoves })
  return [...(tooLong ? [tooLong] : []), ...(missing.length ? [`renderer 產生的說明過不了讀回驗收,缺:${missing.join('、')}(packages/design-system/tools/changes/ledger.mjs renderReleaseNotes ↔ releaseNotesMissingFromText)`] : [])]
}

// ── 範例舊名對照 ──────────────────────────────────────────────────────
const STORY_FILE = /\.stories\.tsx?$/
const STORY_REF = /^[\w./-]+\.stories\.tsx?#[A-Za-z_$][\w$]*$/
/** 一棵樹(repo 根)裡全部範例:`<src/ 底下的路徑>#<export 名>`。認 export 的寫法與 hooks/lib/_story_baseline_target.sh 相同 */
export function storyExports(root) {
  const src = join(root, PS_PKG, 'src')
  const found = new Set()
  for (const file of readdirSync(src, { recursive: true, encoding: 'utf8' })) {
    if (!STORY_FILE.test(file)) continue
    const rel = file.split('\\').join('/')
    for (const name of storyExportNames(readFileSync(join(src, file), 'utf8'))) found.add(`${rel}#${name}`)
  }
  return found
}
export function storyExportNames(text) {
  const names = [...text.matchAll(/^export\s+(?:const|function|let)\s+([A-Za-z_]\w*)/gm)].map((m) => m[1])
  for (const [, block] of text.matchAll(/^export\s*\{([^}]*)\}/gm)) {
    for (const part of block.split(',')) if (part.trim()) names.push(part.split(' as ').at(-1).trim())
  }
  return names
}

/** 純函式:上一版與現在的範例(Set)↔ 對照表。改名、併掉、拿掉都一樣:舊名要在這一版那一節,指到現在有的範例 */
export function storyMoveProblems({ before, after, doc, version }) {
  const releases = doc?.releases
  if (!releases || typeof releases !== 'object' || Array.isArray(releases)) return [`${STORY_MOVES_REPO_PATH}:沒有 releases`]
  const problems = []
  const now = releases[version] ?? {}
  for (const old of [...before].filter((name) => !after.has(name)).sort()) {
    if (!Object.hasOwn(now, old)) problems.push(`漏登記(拿掉或改名的範例):${old} —— ${STORY_MOVES_REPO_PATH} releases["${version}"] 要寫 "${old}": "<現在看哪一則>",產品指到舊名的標記才不會被擋`)
  }
  for (const [release, moves] of Object.entries(releases)) {
    for (const [old, to] of Object.entries(moves ?? {})) {
      const at = `${STORY_MOVES_REPO_PATH} releases["${release}"] ${old}`
      if (!STORY_REF.test(old) || typeof to !== 'string' || !STORY_REF.test(to)) problems.push(`${at}:兩邊都要寫 <src/ 底下的路徑>.stories.tsx#<export 名>`)
      else if (after.has(old)) problems.push(`${at}:現在又有這一則範例 —— 拿掉這一筆`)
      else if (!after.has(to)) problems.push(`${at}:指到的 ${to} 現在不存在 —— 改指現在看的那一則`)
      else if (release === version && !before.has(old)) problems.push(`${at}:上一個發布版沒有這一則範例,不用登記`)
    }
  }
  return problems
}

/** 漏登記時可貼上的骨架(依資料夾分組:元件資料夾一條;其他檔一條一個檔) */
export function skeletonFor(problems, version) {
  const files = problems.filter((p) => p.startsWith('漏登記(預覽看得見的檔)')).map((p) => p.slice(p.indexOf(':') + 1, p.indexOf(' —— ')))
  const groups = new Map()
  for (const f of files) {
    const segs = f.split('/')
    const key = segs[0] === 'packages' && segs[2] === 'src' && segs.length > 5 ? `${segs.slice(0, 5).join('/')}/` : f
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(f)
  }
  return [...groups.keys()].map((paths) => ({
    id: `${version}/${paths.replace(/\/$/, '').split('/').pop().replace(/[^A-Za-z0-9._:-]+/g, '-')}`,
    target: '<消費端寫得出來的名字:元件 / 出口 / 型別.成員>', note: '<一到三句:消費端看得到什麼>', spec: '<出貨檔路徑「段名」>', paths: [paths],
  }))
}

// ── git ─────────────────────────────────────────────────────────────────────────
const git = (args, cwd = PS_ROOT) => spawnSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
export function lastReleaseTag(ref = 'HEAD') {
  const r = git(['describe', '--tags', '--abbrev=0', '--match', 'v[0-9]*', ref])
  return r.status === 0 ? r.stdout.trim() || null : null
}
export function archiveTree(tag) {
  // 解在 repo 的 tmp/ 底下(不放 os.tmpdir():暫存目錄上層剛好有的 node_modules 會被舊樹先讀到;BL-534)
  const dir = repoScratchDir('public-surface-', { root: PS_ROOT })
  // 整個套件資料夾(src 量介面;ds-canonical / README 等出貨檔給 spec 欄查「是不是出貨檔、有沒有那個段名」)
  const a = spawnSync('sh', ['-c', 'git archive --format=tar "$0" "$1" | tar -x -C "$DEST"', tag, PS_PKG], { cwd: PS_ROOT, encoding: 'utf8', env: { ...process.env, DEST: dir } })
  if (a.status !== 0 || !existsSync(join(dir, PS_PKG, 'src'))) { rmSync(dir, { recursive: true, force: true }); throw new SurfaceInstrumentError(`git archive ${tag} 失敗:${String(a.stderr).trim().slice(0, 160)}`) }
  return dir
}
function ledgerAt(tag) {
  const r = git(['show', `${tag}:${LEDGER_REPO_PATH}`])
  if (r.status === 0) {
    try { return JSON.parse(r.stdout) } catch (e) { throw new SurfaceInstrumentError(`${tag} 的 ${LEDGER_REPO_PATH} 不是合法 JSON:${e.message}`) }
  }
  if (/does not exist in|exists on disk, but not in/.test(r.stderr)) return null
  throw new SurfaceInstrumentError(`讀不到 ${tag}:${LEDGER_REPO_PATH}:${r.stderr.trim().slice(0, 160)}`)
}
const nulList = (text) => String(text).split('\0').filter(Boolean)

/** tag 與工作樹之間不同的檔(新增 / 修改 / 刪除;改名拆成刪 + 增)+ 還沒 add 的新檔 */
export function changedSince(tag, cwd = PS_ROOT) {
  const diff = git(['diff', '--name-only', '--no-renames', '-z', tag, '--'], cwd)
  if (diff.status !== 0) throw new SurfaceInstrumentError(`git diff ${tag} 失敗:${String(diff.stderr).trim().slice(0, 160)}`)
  const untracked = git(['ls-files', '--others', '--exclude-standard', '-z'], cwd)
  if (untracked.status !== 0) throw new SurfaceInstrumentError(`git ls-files --others 失敗:${String(untracked.stderr).trim().slice(0, 160)}`)
  return [...new Set([...nulList(diff.stdout), ...nulList(untracked.stdout)])].sort()
}
function changedBetween(base, head) {
  const diff = git(['diff', '--name-only', '--no-renames', '-z', base, head, '--'])
  if (diff.status !== 0) throw new SurfaceInstrumentError(`git diff ${base} ${head} 失敗:${String(diff.stderr).trim().slice(0, 160)}`)
  return nulList(diff.stdout).sort()
}
function readText(abs, label) {
  if (!existsSync(abs)) throw new SurfaceInstrumentError(`${label} 不存在`)
  return readFileSync(abs, 'utf8')
}
function parseJson(text, label) {
  try { return JSON.parse(text) } catch (e) { throw new SurfaceInstrumentError(`${label} 不是合法 JSON:${e.message}`) }
}
const readJson = (abs, label) => parseJson(readText(abs, label), label)

/** tag 鎖檔裡的 @types/react 版號(起點那一側推型別要用它自己的) */
function reactTypesAt(tag) {
  const r = git(['show', `${tag}:package-lock.json`])
  let locked = null
  try { locked = JSON.parse(r.stdout).packages['node_modules/@types/react'].version } catch {}
  if (r.status !== 0 || !locked) throw new SurfaceInstrumentError(`起點的 React 型別拿不到:讀不到 ${tag} 鎖檔裡的 @types/react —— 沒比到不是通過`)
  return reactTypesFor(locked, PS_ROOT)
}

/** 量一棵樹(tag 或工作樹)。cache 讓同一次執行裡同一個 tag 只量一次。 */
function makeMeasurer() {
  const cache = new Map()
  const dirs = []
  const measure = (ref, viaDeclarations = false) => {
    const key = `${ref}|${viaDeclarations}`
    if (cache.has(key)) return cache.get(key)
    const treeRoot = ref === null ? PS_ROOT : archiveTree(ref)
    if (ref !== null) dirs.push(treeRoot)
    const snap = measureSurface(treeRoot, PS_ROOT, { reactTypes: ref === null ? null : reactTypesAt(ref), viaDeclarations })
    const moduleExports = [...snap.subpaths.values()].reduce((n, s) => n + (s.exports ?? 0), 0)
    if (!snap.subpaths.size || !moduleExports) throw new SurfaceInstrumentError(`${ref ?? '工作樹'} 量到 ${snap.subpaths.size} 個子路徑、${moduleExports} 個出口`)
    const out = { snap, pkgDir: join(treeRoot, PS_PKG), treeRoot }
    cache.set(key, out)
    return out
  }
  return { measure, cleanup: () => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })) }
}

/** 兩個 tag 之間(回填 / 證據):對工作樹帳本 <head 版號> 那一節 */
export function checkRange({ base, head, ledger, measurer }) {
  const viaDeclarations = reactTypesAt(base) !== reactTypesAt(head)
  const b = measurer.measure(base, viaDeclarations)
  const h = measurer.measure(head, viaDeclarations)
  const diffs = diffSurfaces(b.snap, h.snap)
  const version = head.replace(/^v/, '')
  return { diffs, version, problems: checkSection({ diffs, head: h.snap, ledger, version, pkgDir: h.pkgDir }) }
}

/** 破壞性差異。介面由 measurer 量(同一把鍵只量一次),下一段接著用同一份 */
export function check({ base = null, measurer }) {
  const tag = base ?? lastReleaseTag()
  if (!tag) throw new SurfaceInstrumentError('找不到上一個發布的 tag(v*)—— CI 要 fetch-depth: 0 帶 tag;沒比到不是通過')
  const baseVersion = tag.replace(/^v/, '')
  const ledger = readJson(join(PS_ROOT, LEDGER_REPO_PATH), LEDGER_REPO_PATH)
  const pkg = readJson(join(PS_ROOT, PS_PKG, 'package.json'), `${PS_PKG}/package.json`)
  const problems = ledgerShapeProblems(ledger).map((p) => `帳本形狀:${p}`)
  // 帳本排版(BL-321,2026-12-08):最後一節要是共用寫回函式的輸出 —— 錨:b162 合回點手動用 JSON.stringify 整份重寫,一條一行展開成約 12k 行 diff
  problems.push(...lastReleaseLayoutProblems(readFileSync(join(PS_ROOT, LEDGER_REPO_PATH), 'utf8')).map((p) => `帳本排版:${p}`))
  if (!(pkg.files ?? []).includes('ds-changes.json')) problems.push(`${PS_PKG}/package.json 的 files 沒有 "ds-changes.json" —— 帳本沒隨 npm 出貨,消費端讀不到`)
  if (pkg.exports?.[PS_LEDGER_EXPORT] !== PS_LEDGER_EXPORT) problems.push(`${PS_PKG}/package.json 的 exports 沒有 "${PS_LEDGER_EXPORT}": "${PS_LEDGER_EXPORT}"`)
  if (problems.some((p) => p.startsWith('帳本形狀:releases'))) return { tag, problems, diffs: [] }
  const { version, problems: versionProblems } = resolveCurrentVersion({ ledger, baseVersion, pkgVersion: pkg.version })
  problems.push(...versionProblems)
  for (const [v] of ledgerSections(ledger)) if (compareVersions(v, version) > 0) problems.push(`releases["${v}"] 比下一版 ${version} 還新 —— 還沒發生的變更不寫`)
  {
    // 起點與現在的 React 型別大版號不同時,兩側都先產出宣告再比(見 lib declarationTree)
    const viaDeclarations = Boolean(reactTypesAt(tag))
    const b = measurer.measure(tag, viaDeclarations)
    const h = measurer.measure(null, viaDeclarations)
    const diffs = diffSurfaces(b.snap, h.snap)
    problems.push(...checkSection({ diffs, head: h.snap, ledger, version, pkgDir: h.pkgDir }))
    problems.push(...reintroducedProblems(ledger, h.snap))
    problems.push(...allSpecProblems(ledger, version, h.pkgDir))
    const baseLedger = ledgerAt(tag)
    const bootstrap = []
    if (baseLedger) problems.push(...frozenSectionProblems(ledger, baseLedger, baseVersion))
    else {
      // 引入帳本的那一版:≤ 上一個發布的節是回填的,沒有舊帳本可比 —— 逐段對 tag 驗(那一版 vs 它前一個發布)
      for (const [v] of ledgerSections(ledger)) {
        if (compareVersions(v, baseVersion) > 0) continue
        const headTag = `v${v}`
        const prev = lastReleaseTag(`${headTag}^`)
        if (!prev) { problems.push(`回填的 releases["${v}"]:找不到 ${headTag} 或它前一個發布 tag —— 沒驗到不是通過`); continue }
        const r = checkRange({ base: prev, head: headTag, ledger, measurer })
        bootstrap.push(`${prev}→${headTag} ${r.diffs.length} 個差異`)
        problems.push(...r.problems.map((p) => `回填 ${prev}→${headTag}:${p}`))
      }
    }
    return { tag, version, problems, diffs, bootstrap, baseSize: b.snap.exports.size, headSize: h.snap.exports.size }
  }
}

/** 發版說明涵蓋。起點與工作樹的介面用 check() 量過的那一份(measurer 同一把鍵只量一次) */
export function checkNotes({ measurer }) {
  if (!Array.isArray(PRODUCT_VISIBLE) || !PRODUCT_VISIBLE.length) throw new SurfaceInstrumentError('scripts/tools/release-orchestrator.mjs 的 PRODUCT_VISIBLE 讀不到或是空的 —— 沒有清單不是沒有改動')
  const tag = lastReleaseTag()
  if (!tag) throw new SurfaceInstrumentError('找不到上一個發布的 tag(v*)—— CI 要 fetch-depth: 0 帶 tag;沒比到不是通過')
  const ledgerText = readText(join(PS_ROOT, LEDGER_REPO_PATH), LEDGER_REPO_PATH)
  const ledger = parseJson(ledgerText, LEDGER_REPO_PATH)
  const pkg = readJson(join(PS_ROOT, PS_PKG, 'package.json'), `${PS_PKG}/package.json`)
  // 形狀錯由 check() 逐條印;這裡只印讀解析後物件看不到的重複鍵,而且先不往下比
  const duplicates = duplicateKeyProblems(ledgerText)
  const shape = [...duplicates, ...ledgerShapeProblems(ledger)]
  if (shape.length) return { tag, version: null, stopped: true, problems: duplicates.map((p) => `帳本形狀:${p}`), changed: [], product: [], additions: [] }
  const { version } = resolveCurrentVersion({ ledger, baseVersion: tag.replace(/^v/, ''), pkgVersion: pkg.version })
  const changed = changedSince(tag)
  const viaDeclarations = Boolean(reactTypesAt(tag))
  const before = measurer.measure(tag, viaDeclarations)
  const storiesBefore = storyExports(before.treeRoot)
  const additions = exportAdditions(before.snap, measurer.measure(null, viaDeclarations).snap)
  const section = ledger.releases[version] ?? {}
  const movesText = readText(join(PS_ROOT, STORY_MOVES_REPO_PATH), STORY_MOVES_REPO_PATH)
  const storyMoves = parseJson(movesText, STORY_MOVES_REPO_PATH)
  const storiesAfter = storyExports(PS_ROOT)
  for (const [label, set] of [[tag, storiesBefore], ['工作樹', storiesAfter]]) if (!set.size) throw new SurfaceInstrumentError(`${label} 量到 0 個範例`)
  const problems = [
    ...duplicateKeyProblems(movesText, STORY_MOVES_REPO_PATH),
    ...storyMoveProblems({ before: storiesBefore, after: storiesAfter, doc: storyMoves, version }),
    ...coverageProblems({ section, version, changedFiles: changed, additions, pkgDir: join(PS_ROOT, PS_PKG) }),
    ...renderedNotesProblems(ledger, version, storyMoves),
  ]
  return {
    tag, version, problems, changed, product: changed.filter((f) => isProductVisible(f)), additions,
    storiesRemoved: [...storiesBefore].filter((name) => !storiesAfter.has(name)).length, notesLength: renderReleaseNotes(ledger, version, { storyMoves }).length,
  }
}

// ── selftest ─────────────────────────────────────────────────────────────────────
const ST_PKG = { name: 'st', version: '9.9.9', files: ['src/**/*.{ts,tsx,css}', 'src/**/*.spec.md', 'ds-changes.json'], exports: {
  '.': { types: './dist/index.d.ts', import: './dist/index.js' },
  './components/*': { types: './dist/components/*/index.d.ts', import: './dist/components/*/index.js' },
  './hooks/*': { types: './dist/hooks/*.d.ts', import: './dist/hooks/*.js' },
  './styles/base': './src/styles/base.css',
  './ds-changes.json': './ds-changes.json',
} }
const ST_BUTTON = `function cva(base: string, config: unknown) { return (_?: unknown) => base + String(config) }
export const buttonVariants = cva('btn', { variants: { size: { sm: 'a', md: 'b' } }, defaultVariants: { size: 'md' } })
const BUTTON_TONE_FALLBACK = 'neutral'
export interface ButtonLabels { close?: string }
export type ButtonSel = { mode: 'include'; ids: string[] }
export interface ButtonProps { size?: 'sm' | 'md' | 'lg'; tone?: string; label?: string; legacy?: boolean; labels?: ButtonLabels; selection?: string[] | ButtonSel; onPick?: (value: string) => void }
export function Button({ size = 'md', tone }: ButtonProps) { return (tone ?? BUTTON_TONE_FALLBACK) + size }
export interface ButtonCatalog { toolbar: { more: string } }
export const buttonMeta = { sizes: { sm: 1 } }
export function Extra() { return 1 }
const createChip = (tone: string) => ((render: (props: { height?: 'fill' | 'hug' }) => string) => render)(({ height = 'fill' }) => tone + height)
export const Chip = createChip('plain')
`
const ST_TABLE = `import type { RowData } from '@tanstack/react-table'
export type TableRow = RowData
declare module '@tanstack/react-table' {
  interface ColumnMeta<TData extends RowData, TValue> { stWidth?: number; stAlign?: 'start' | 'end' }
}
`
const ST_FILES = {
  'package.json': JSON.stringify(ST_PKG),
  'src/index.ts': "export * from './components/Button'\nexport * from './components/Table'\nexport { useThing } from './hooks/use-thing'\nexport { useFlag, useMode } from './lib/flag'\n",
  'src/lib/flag.ts': 'export function useFlag(): boolean { return true }\nexport function useMode(): string { return \'a\' }\n',
  'src/components/Button/index.ts': "export { Button, Chip, Extra, buttonMeta, buttonVariants } from './button'\nexport type { ButtonProps, ButtonLabels, ButtonSel, ButtonCatalog } from './button'\n",
  'src/components/Button/button.tsx': ST_BUTTON,
  'src/components/Button/button.spec.md': '# Button\n\n## 尺寸\n\nsm / md\n',
  'src/components/Table/index.ts': "export type { TableRow } from './table'\n",
  'src/components/Table/table.ts': ST_TABLE,
  'src/hooks/use-thing.ts': 'export function useThing(): { open: boolean; toggle: () => void } { return { open: true, toggle: () => {} } }\n',
  'src/styles/base.css': ':root {\n  --ds-gap: 4px;\n  --ds-old: 1px;\n  --ds-fg: #111;\n  --ds-row: 2.5rem;\n}\n[data-theme="dark"] {\n  --ds-fg: #eee;\n}\n[data-ui-size="lg"], [data-density="lg"] {\n  --ds-row: 3rem;\n}\n@utility text-old {\n  font-size: 1px;\n}\n',
}
/** 十一類各破一處:[名稱, 改法, 期望的 surface, 期望的 target, 期望的 change] */
const ST_BREAKS = [
  ['子路徑', (f) => { const p = JSON.parse(f['package.json']); delete p.exports['./hooks/*']; f['package.json'] = JSON.stringify(p) }, 'subpath', './hooks/use-thing', 'removed'],
  ['出口', (f) => { f['src/components/Button/index.ts'] = f['src/components/Button/index.ts'].replace('Extra, ', '') }, 'export', 'Extra', 'removed'],
  ['成員消失', (f) => { f['src/components/Button/button.tsx'] = f['src/components/Button/button.tsx'].replace(' legacy?: boolean;', '') }, 'prop', 'ButtonProps.legacy', 'removed'],
  ['選填變必填', (f) => { f['src/components/Button/button.tsx'] = f['src/components/Button/button.tsx'].replace('label?: string', 'label: string') }, 'prop', 'ButtonProps.label', 'required'],
  ['字面值變少', (f) => { f['src/components/Button/button.tsx'] = f['src/components/Button/button.tsx'].replace(" | 'lg'", '') }, 'prop', 'ButtonProps.size', 'narrowed'],
  ['巢狀型別成員', (f) => { f['src/components/Button/button.tsx'] = f['src/components/Button/button.tsx'].replace('close?: string', 'dismiss?: string') }, 'prop', 'ButtonLabels.close', 'removed'],
  ['declare module 擴充', (f) => { f['src/components/Table/table.ts'] = f['src/components/Table/table.ts'].replace(' stWidth?: number;', '') }, 'type', 'ColumnMeta.stWidth', 'removed'],
  ['CSS 自訂屬性', (f) => { f['src/styles/base.css'] = f['src/styles/base.css'].replace('  --ds-old: 1px;\n', '') }, 'token', '--ds-old', 'removed'],
  ['@utility', (f) => { f['src/styles/base.css'] = f['src/styles/base.css'].replace(/@utility text-old \{[^}]*\}\n/, '') }, 'class', 'text-old', 'removed'],
  ['cva 預設', (f) => { f['src/components/Button/button.tsx'] = f['src/components/Button/button.tsx'].replace("defaultVariants: { size: 'md' }", "defaultVariants: { size: 'sm' }") }, 'default', 'buttonVariants.size', 'default'],
  ['具名常數預設', (f) => { f['src/components/Button/button.tsx'] = f['src/components/Button/button.tsx'].replace("BUTTON_TONE_FALLBACK = 'neutral'", "BUTTON_TONE_FALLBACK = 'brand'") }, 'default', 'BUTTON_TONE_FALLBACK', 'default'],
  ['參數解構預設', (f) => { f['src/components/Button/button.tsx'] = f['src/components/Button/button.tsx'].replace("{ size = 'md', tone }", "{ size = 'sm', tone }") }, 'default', 'Button.size', 'default'],
  ['元件工廠裡的解構預設', (f) => { f['src/components/Button/button.tsx'] = f['src/components/Button/button.tsx'].replace("height = 'fill'", "height = 'hug'") }, 'default', 'Chip.height', 'default'],
  // 審查(2026-11-16)列的七種縮窄 + 既有型別新增必填成員
  ['預設搬進本體 ?? 且改值', (f) => { f['src/components/Button/button.tsx'] = f['src/components/Button/button.tsx'].replace("export function Button({ size = 'md', tone }: ButtonProps) { return (tone ?? BUTTON_TONE_FALLBACK) + size }", "export function Button({ size, tone }: ButtonProps) { return (tone ?? BUTTON_TONE_FALLBACK) + (size ?? 'lg') }") }, 'default', 'Button.size', 'default'],
  ['物件型別間收窄', (f) => { f['src/components/Button/button.tsx'] = f['src/components/Button/button.tsx'].replace('selection?: string[] | ButtonSel', 'selection?: ButtonSel') }, 'prop', 'ButtonProps.selection', 'narrowed'],
  ['回呼參數型別', (f) => { f['src/components/Button/button.tsx'] = f['src/components/Button/button.tsx'].replace('(value: string) => void', '(value: number) => void') }, 'prop', 'ButtonProps.onPick', 'narrowed'],
  ['出口函式新增必填位置參數', (f) => { f['src/lib/flag.ts'] = f['src/lib/flag.ts'].replace('useFlag(): boolean { return true }', 'useFlag(id: string): boolean { return Boolean(id) }') }, 'export', 'useFlag', 'narrowed'],
  ['出口函式回傳型別', (f) => { f['src/lib/flag.ts'] = f['src/lib/flag.ts'].replace("useMode(): string { return 'a' }", 'useMode(): number { return 1 }') }, 'export', 'useMode', 'narrowed'],
  ['CSS 自訂屬性改值', (f) => { f['src/styles/base.css'] = f['src/styles/base.css'].replace('--ds-gap: 4px;', '--ds-gap: 2px;') }, 'token', '--ds-gap', 'default'],
  ['搬到 base interface 同時收窄', (f) => { f['src/components/Button/button.tsx'] = f['src/components/Button/button.tsx'].replace("export interface ButtonProps { size?: 'sm' | 'md' | 'lg'; tone?: string;", "interface ButtonSizeProps { size?: 'sm' | 'md' }\nexport interface ButtonProps extends ButtonSizeProps { tone?: string;") }, 'prop', 'ButtonProps.size', 'narrowed'],
  ['只刪掉某個情境的覆寫(dark 拿掉,:root 還在)', (f) => { f['src/styles/base.css'] = f['src/styles/base.css'].replace('[data-theme="dark"] {\n  --ds-fg: #eee;\n}\n', '') }, 'token', '--ds-fg', 'default'],
  ['既有型別新增必填成員', (f) => { f['src/components/Button/button.tsx'] = f['src/components/Button/button.tsx'].replace('legacy?: boolean;', 'legacy?: boolean; count: number;') }, 'prop', 'ButtonProps.count', 'required'],
  ['既有物件裡的巢狀必填成員(字表多一個鍵)', (f) => { f['src/components/Button/button.tsx'] = f['src/components/Button/button.tsx'].replace('toolbar: { more: string }', 'toolbar: { more: string; less: string }') }, 'type', 'ButtonCatalog.toolbar.less', 'required'],
]

function selftest(measurer) {
  const fails = []
  const expect = (c, m) => { if (!c) fails.push(m) }
  const dirs = []
  const mkTree = (files) => {
    const root = repoScratchDir('public-surface-st-', { root: PS_ROOT })
    dirs.push(root)
    for (const [p, t] of Object.entries(files)) { const abs = join(root, PS_PKG, p); mkdirSync(dirname(abs), { recursive: true }); writeFileSync(abs, t) }
    return root
  }
  const V = '9.9.10'
  const entry = (d, o = {}) => ({ id: `${V}/${slug(d.target)}`, surface: d.surface, target: d.target, change: d.change, do: '照新規格改。', spec: 'src/components/Button/button.spec.md「尺寸」', ...o })
  try {
    const oldRoot = mkTree(ST_FILES)
    const before = measureSurface(oldRoot, PS_ROOT)
    expect(before.members.has('ColumnMeta.stWidth') && before.members.has('ButtonLabels.close') && before.defaults.has('BUTTON_TONE_FALLBACK') && before.defaults.has('Button.size') && before.defaults.has('Chip.height') && before.defaults.has('buttonVariants.size'),
      `量法:擴充介面 / 巢狀型別 / 具名常數預設 / 解構預設 / 元件工廠裡的解構預設 / cva 預設都量得到,實得 members ${[...before.members.keys()].join(',')} defaults ${[...before.defaults.keys()].join(',')}`)
    expect(diffSurfaces(before, measureSurface(mkTree(ST_FILES), PS_ROOT)).length === 0, '對照:同一棵樹量兩次 → 0 個差異(量具不會自己冒出差異)')
    {
      // 出口常數的資料是 DS 給消費端讀的:巢狀多一個鍵不是破壞(跟上面 ButtonCatalog 那一類相反的一面)
      const more = structuredClone(ST_FILES)
      more['src/components/Button/button.tsx'] = more['src/components/Button/button.tsx'].replace('sizes: { sm: 1 }', 'sizes: { sm: 1, md: 2 }')
      const d = diffSurfaces(before, measureSurface(mkTree(more), PS_ROOT)).filter((x) => x.change === 'required')
      expect(d.length === 0, `對照:出口常數的巢狀資料多一個鍵不得報必填,實得 ${JSON.stringify(d.map((x) => x.target))}`)
    }
    {
      // 主體改由同檔工廠給(`const X = createX(Row)`):預設值沒動 → 0 個差異;工廠裡的預設值改了 → 照樣抓到
      const fnButton = /export function Button\(\{ size = 'md', tone \}: ButtonProps\) \{ return (.*) \}\n/
      const viaFactory = (size) => { const f = structuredClone(ST_FILES); f['src/components/Button/button.tsx'] = f['src/components/Button/button.tsx'].replace(fnButton, (_, body) => `const createButton = (Row: string) => ({ size = '${size}', tone }: ButtonProps) => ${body} + Row\nexport const Button = createButton('列')\n`); return f }
      const seen = (size) => { const now = measureSurface(mkTree(viaFactory(size)), PS_ROOT); return { value: now.defaults.get('Button.size')?.value, diffs: diffSurfaces(before, now).filter((x) => x.surface === 'default').map((x) => x.target) } }
      const same = seen('md'); const moved = seen('sm')
      expect(same.value === '"md"' && same.diffs.length === 0, `工廠給主體:預設值沒動應讀得到 "md"、0 個差異,實得 ${JSON.stringify(same)}`)
      expect(moved.diffs.join() === 'Button.size', `工廠給主體:預設值改成 sm 應剛好抓到 Button.size,實得 ${JSON.stringify(moved)}`)
    }
    {
      // 前提「兩邊同一份依賴」(BL-534):舊樹旁放一份別的 @tanstack/react-table(沒有 SortDirection,像暫存目錄上層剛好有的舊版依賴)。
      // 裸模組從舊樹檔案往上找 → 讀到那一份,SortDirection 解不出來 → 假差異;從 repo 的套件入口解析 → 0 個差異。
      const sorted = structuredClone(ST_FILES)
      sorted['src/components/Table/table.ts'] = sorted['src/components/Table/table.ts']
        .replace("import type { RowData } from '@tanstack/react-table'", "import type { RowData, SortDirection } from '@tanstack/react-table'")
        .replace(' stWidth?: number;', ' stWidth?: number; stDir?: SortDirection;')
      const shadowed = mkTree(sorted)
      const put = (rel, text) => { const abs = join(shadowed, 'node_modules', '@tanstack', 'react-table', rel); mkdirSync(dirname(abs), { recursive: true }); writeFileSync(abs, text) }
      put('package.json', JSON.stringify({ name: '@tanstack/react-table', version: '0.0.0-shadow', types: 'index.d.ts' }))
      put('index.d.ts', 'export type RowData = unknown | object | any[]\nexport interface ColumnMeta<TData extends RowData, TValue> {}\n')
      const d = diffSurfaces(measureSurface(shadowed, PS_ROOT), measureSurface(mkTree(sorted), PS_ROOT))
      expect(d.length === 0, `前提:舊樹旁另一份依賴不得被讀到(兩邊同一份 node_modules),實得 ${JSON.stringify(d.map((x) => [x.target, x.change, x.detail]))}`)
    }
    {
      // 起點與現在的 React 型別大版號不同(BL-1142)時比的是「兩邊各自發出去的宣告」。三格:收窄 → 紅;發出去的型別相同 → 綠;起點型別拿不到 → 儀器失效。
      const hookTree = (body) => mkTree({ ...ST_FILES, 'src/hooks/st-ref.ts': `import * as React from 'react'\n${body}\n` })
      const old = hookTree('export function useStRef<T>(value: T) { return React.useRef(value) }')
      const reactTypes = reactTypesFor('18.0.0', PS_ROOT) ?? join(PS_ROOT, 'node_modules', '@types', 'react')
      const base = measureSurface(old, PS_ROOT, { reactTypes: reactTypes.endsWith(join('@types', 'react')) ? null : reactTypes, viaDeclarations: true })
      const against = (body) => diffSurfaces(base, measureSurface(hookTree(body), PS_ROOT, { viaDeclarations: true })).filter((x) => /useStRef/.test(x.target))
      const same = against('export function useStRef<T>(value: T): React.MutableRefObject<T> { return React.useRef(value) as React.MutableRefObject<T> }')
      expect(same.length === 0, `跨版:起點推出 MutableRefObject、現在寫明同一型別 → 0 個差異,實得 ${JSON.stringify(same.map((x) => [x.target, x.detail]))}`)
      const narrowed = against('export function useStRef<T>(value: T): React.RefObject<T> { return React.useRef(value) as React.RefObject<T> }')
      expect(narrowed.length > 0 && narrowed.every((x) => x.change === 'narrowed'), `跨版:回傳型別收窄成 RefObject → 應紅,實得 ${JSON.stringify(narrowed.map((x) => [x.target, x.change]))}`)
      // 放寬照比對規則原本的判法(回傳值多一種可能,讀的人要多處理)—— 改量法不改判法
      const widened = against('export function useStRef<T>(value: T): React.MutableRefObject<T> | null { return React.useRef(value) as React.MutableRefObject<T> }')
      expect(widened.length > 0, `跨版:回傳型別放寬成可能是 null → 照規則報,實得 ${JSON.stringify(widened.map((x) => [x.target, x.change]))}`)
      let missing = null
      try { reactTypesFor('16.0.0', PS_ROOT); missing = '沒有丟錯' } catch (e) { missing = e instanceof SurfaceInstrumentError ? e.message : `例外:${e.message}` }
      expect(/起點的 React 型別拿不到/.test(missing), `跨版:沒裝起點那一版型別 → 儀器失效,實得 ${missing}`)
    }
    {
      // 前提由程式驗的那一面(BL-534,沿用 govdocs d9988963 的對照):合成一個 repo(base/repo),它沒有 st-iso-dep,只有它上層
      // (base/node_modules)有一份 → 解析逃出 repo → 共用前提檢查(foreignModuleFiles)丟儀器失效並指名那個檔(不當通過、也不當差異)。
      // 同一棵樹、repo 也裝了 st-iso-dep → 型別取自 repo 那一份('single' | 'range'),不是上層那一份。
      const base = repoScratchDir('public-surface-iso-', { root: PS_ROOT })
      dirs.push(base)
      const put = (rel, text) => { const abs = join(base, rel); mkdirSync(dirname(abs), { recursive: true }); writeFileSync(abs, text) }
      const pkgJson = JSON.stringify({ name: 'st-iso-dep', version: '1.0.0', types: './index.d.ts' })
      put('node_modules/st-iso-dep/package.json', pkgJson)
      put('node_modules/st-iso-dep/index.d.ts', "export type IsoMode = 'stale-parent-copy'\n")
      // jsx: react-jsx 讓 TypeScript 對每個模組檔隱含匯入 react/jsx-runtime;合成的 repo 也要有,否則它會往上找到 repo 以外那一份
      put('repo/node_modules/react/package.json', JSON.stringify({ name: 'react', version: '0.0.0-st' }))
      put('repo/node_modules/react/jsx-runtime.d.ts', 'export {}\n')
      put(join('tree', PS_PKG, 'package.json'), JSON.stringify({ name: 'st', version: '9.9.9', exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } } }))
      // 外部具名型別只印名字(見閘頭);多併一個字面值成新的聯集(沒有別名),才印得出取的是哪一份
      put(join('tree', PS_PKG, 'src/index.ts'), "import type { IsoMode } from 'st-iso-dep'\nexport interface IsoProps { mode?: IsoMode | 'none' }\n")
      let escaped = null
      try {
        measureSurface(join(base, 'tree'), join(base, 'repo'))
        escaped = '沒有丟錯'
      } catch (e) { escaped = e instanceof SurfaceInstrumentError ? e.message : `例外:${e.message}` }
      expect(/前提不成立/.test(escaped) && escaped.includes('st-iso-dep'), `對照(BL-534):repo 沒有、只有上層有 → 前提檢查丟儀器失效並指名那個檔,實得 ${String(escaped).slice(0, 200)}`)
      put('repo/node_modules/st-iso-dep/package.json', pkgJson)
      put('repo/node_modules/st-iso-dep/index.d.ts', "export type IsoMode = 'single' | 'range'\n")
      let shape = null
      try {
        shape = JSON.stringify(measureSurface(join(base, 'tree'), join(base, 'repo')).members.get('IsoProps.mode') ?? null)
      } catch (e) { shape = `${e instanceof SurfaceInstrumentError ? '儀器失效' : '例外'}:${String(e.message).split('\n')[0]}` }
      expect(/single/.test(shape) && /range/.test(shape) && !/stale-parent-copy/.test(shape),
        `對照(BL-534):上層有另一份同名套件、repo 也有 → 型別取自 repo 那一份('single' | 'range'),實得 ${shape}`)
    }
    {
      // 對照:同一組覆寫從一條選擇器清單拆成兩條、加上 :not() 讓位限定 —— 每個情境生效的值都沒變 → 0 個差異
      const same = structuredClone(ST_FILES)
      same['src/styles/base.css'] = same['src/styles/base.css'].replace('[data-ui-size="lg"], [data-density="lg"] {\n  --ds-row: 3rem;\n}\n', '[data-ui-size="lg"] {\n  --ds-row: 3rem;\n}\n[data-density="lg"]:not([data-ui-size]) {\n  --ds-row: 3rem;\n}\n')
      const d = diffSurfaces(before, measureSurface(mkTree(same), PS_ROOT))
      expect(d.length === 0, `對照:選擇器清單拆開 + :not() 限定、值不變 → 0 個差異,實得 ${JSON.stringify(d.map((x) => [x.target, x.detail]))}`)
      // 同一個寫法但值真的改了 → 必紅(拆開本身不吃掉改值)
      same['src/styles/base.css'] = same['src/styles/base.css'].replace('[data-density="lg"]:not([data-ui-size]) {\n  --ds-row: 3rem;', '[data-density="lg"]:not([data-ui-size]) {\n  --ds-row: 3.5rem;')
      const d2 = diffSurfaces(before, measureSurface(mkTree(same), PS_ROOT))
      expect(d2.length === 1 && d2[0].target === '--ds-row' && d2[0].change === 'default', `對照:拆開後其中一條改值 → 只指名 --ds-row,實得 ${JSON.stringify(d2.map((x) => [x.target, x.change]))}`)
    }
    for (const [label, mutate, surface, target, change] of ST_BREAKS) {
      const files = structuredClone(ST_FILES)
      mutate(files)
      const newRoot = mkTree(files)
      const after = measureSurface(newRoot, PS_ROOT)
      const diffs = diffSurfaces(before, after)
      const pkgDir = join(newRoot, PS_PKG)
      expect(diffs.length === 1 && diffs[0].surface === surface && diffs[0].target === target && diffs[0].change === change,
        `${label}:應只偵測到 ${surface} ${target} ${change},實得 ${JSON.stringify(diffs.map((d) => [d.surface, d.target, d.change]))}`)
      const red = checkSection({ diffs, head: after, ledger: { releases: {} }, version: V, pkgDir })
      expect(red.length === 1 && red[0].startsWith('漏寫') && red[0].includes(target), `${label}:沒登記 → 紅且只指名 ${target},實得 ${JSON.stringify(red)}`)
      const green = checkSection({ diffs, head: after, ledger: { releases: { [V]: { changes: diffs.map((d) => entry(d)) } } }, version: V, pkgDir })
      expect(green.length === 0, `${label}:登記齊全 → 綠,實得 ${JSON.stringify(green)}`)
    }
    // 帳本那一側的紅
    const files = structuredClone(ST_FILES)
    ST_BREAKS[2][1](files)
    files['src/components/Button/button.tsx'] = files['src/components/Button/button.tsx'].replace('tone?: string;', 'tone?: string; legacyNext?: boolean;')
    const newRoot = mkTree(files)
    const after = measureSurface(newRoot, PS_ROOT)
    const diffs = diffSurfaces(before, after)
    const pkgDir = join(newRoot, PS_PKG)
    const base = entry(diffs[0])
    const run = (changes) => checkSection({ diffs, head: after, ledger: { releases: { [V]: { changes } } }, version: V, pkgDir })
    const one = (label, changes, needle) => { const p = run(changes); expect(p.length === 1 && p[0].includes(needle), `${label}:應只有一筆含「${needle}」,實得 ${JSON.stringify(p)}`) }
    expect(run([base]).length === 0, '帳本綠:removed 對到偵測到的差異')
    expect(run([{ ...base, change: 'renamed', to: 'ButtonProps.legacyNext' }]).length === 0, '帳本綠:renamed 的 to 存在於新介面')
    one('寫了卻沒發生', [base, entry({ surface: 'prop', target: 'ButtonProps.tone', change: 'removed' }, { id: `${V}/tone` })], '寫了卻沒發生')
    one('改名的 to 不存在', [{ ...base, change: 'renamed', to: 'ButtonProps.nope' }], '改名的 to 不存在')
    one('spec 不是出貨檔', [{ ...base, spec: 'docs/button.md「尺寸」' }], '不是出貨檔')
    one('spec 段名不存在', [{ ...base, spec: 'src/components/Button/button.spec.md「顏色」' }], '找不到段名')
    expect(run([{ ...base, change: 'behavior' }, entry({ surface: 'behavior', target: 'Button.onClick', change: 'behavior' }, { id: `${V}/b` })]).filter((p) => p.startsWith('漏寫')).length === 1,
      '帳本紅:removed 寫成 behavior 不算登記(漏寫);behavior 條目本身不要求偵測到')
    const shape = (label, ledger, needle) => { const p = ledgerShapeProblems(ledger); expect(p.some((x) => x.includes(needle)), `形狀紅(${label}):應有「${needle}」,實得 ${JSON.stringify(p)}`) }
    shape('fix op', { releases: { [V]: { changes: [{ ...base, fix: { op: 'rewrite-everything', from: 'a', to: 'b' } }] } } }, `不在 ${LEDGER_FIX_OPS.length} 種內`)
    shape('id 重複', { releases: { [V]: { changes: [base, base] } } }, '重複')
    shape('renamed 沒 to', { releases: { [V]: { changes: [{ ...base, change: 'renamed' }] } } }, '一定要寫 to')
    shape('do 超過三句', { releases: { [V]: { changes: [{ ...base, do: '一。二。三。四。' }] } } }, '一到三句')
    shape('勘誤指錯', { releases: { [V]: { changes: [base], errata: [{ supersedes: `${V}/nope`, do: '改。' }] } } }, '不是更早一節')
    // 帳本排版(BL-321):真實帳本 → 綠;整份 JSON.stringify(…, null, 2) 重寫 → 紅並指名最後一節
    const realLedgerText = readFileSync(join(PS_ROOT, LEDGER_REPO_PATH), 'utf8')
    const blownLedger = JSON.stringify(JSON.parse(realLedgerText), null, 2) + '\n'
    expect(lastReleaseLayoutProblems(realLedgerText).length === 0 && lastReleaseLayoutProblems(blownLedger).some((p) => p.includes('排版不是共用寫回函式的輸出')),
      '排版:真實帳本綠、整份 JSON.stringify 重寫紅')
    const older = { releases: { '9.9.9': { changes: [{ ...base, id: '9.9.9/x' }] } } }
    const withErrata = { releases: { ...older.releases, [V]: { changes: [], errata: [{ supersedes: '9.9.9/x', do: '更正後的做法。' }] } } }
    expect(ledgerShapeProblems(withErrata).length === 0 && frozenSectionProblems(withErrata, older, '9.9.9').length === 0, '勘誤綠:新節的 errata 更正舊條目,舊節逐位元不動')
    const edited = structuredClone(withErrata); edited.releases['9.9.9'].changes[0].do = '偷改舊節。'
    expect(frozenSectionProblems(edited, older, '9.9.9').some((p) => p.includes('不逐位元相同')), '紅:改了已發布的節')
    expect(frozenSectionProblems({ releases: {} }, older, '9.9.9').some((p) => p.includes('不見了')), '紅:已發布的節被刪')
    expect(resolveCurrentVersion({ ledger: { releases: { '9.9.10': { changes: [] }, '9.9.11': { changes: [] } } }, baseVersion: '9.9.9', pkgVersion: '9.9.9' }).problems.length === 1, '紅:還沒 bump 時有兩個比上一版新的節')
    expect(resolveCurrentVersion({ ledger: { releases: { '9.9.11': { changes: [] } } }, baseVersion: '9.9.9', pkgVersion: '9.9.10' }).problems.length === 1, '紅:bump 後節的鍵不是 package.json 的版本')
    expect(resolveCurrentVersion({ ledger: { releases: {} }, baseVersion: '0.1.0-beta.148', pkgVersion: '0.1.0-beta.148' }).version === '0.1.0-beta.149', '下一版:沒有節也沒 bump → 預發布號加一')
    let regressed = null
    try { resolveCurrentVersion({ ledger: { releases: {} }, baseVersion: '0.1.0-beta.148', pkgVersion: '0.1.0-beta.147' }) } catch (e) { regressed = e }
    expect(regressed instanceof LedgerError && regressed.message.includes('還舊'), `紅:package.json 的版號比上一個發布舊(版號倒退),實得 ${regressed?.message ?? '沒有擋'}`)
    const gone = { releases: { '9.9.9': { changes: [entry({ surface: 'export', target: 'Extra', change: 'removed' }, { id: '9.9.9/Extra' })] } } }
    const back = reintroducedProblems(gone, before)
    expect(back.length === 1 && back[0].includes('同名換義') && back[0].includes('Extra'), `紅:登記已移除的 Extra 又出現在公開介面、沒有 behavior 條目,實得 ${JSON.stringify(back)}`)
    const explained = structuredClone(gone); explained.releases[V] = { changes: [entry({ surface: 'behavior', target: 'Extra', change: 'behavior' }, { id: `${V}/Extra-again` })] }
    expect(reintroducedProblems(explained, before).length === 0, '綠:之後的節有同一個 target 的 behavior 條目(說明新意思)')
    const stillValid = structuredClone(gone); stillValid.releases['9.9.9'].changes[0].to = 'Extra'
    expect(reintroducedProblems(stillValid, before).length === 0, '綠:to = target(名字照用、由別處提供)')
  } catch (e) {
    fails.push(`${e instanceof SurfaceInstrumentError ? '儀器失效' : '例外'}:合成樹那一段跑不完 —— ${e.stack ?? e.message}`)
  } finally { dirs.forEach((d) => rmSync(d, { recursive: true, force: true })) }

  // 發版端(scripts/tools/release-github-release.mjs):GitHub Release 說明的「新增 / 行為與畫面變更 / 破壞性變更」三段由帳本那一節產生,
  // 讀回驗收逐條 id 與三個段名(依序)。新增 / 行為與畫面變更兩類的對照組(含合成帳本)在下面的 notesSelftest。
  try {
    const ledgerText = readFileSync(join(PS_ROOT, LEDGER_REPO_PATH), 'utf8')
    const head = '0'.repeat(40)
    const fakeGit = (args) => (args[0] === 'show' && args[1] === `${head}:${LEDGER_REPO_PATH}` ? { status: 0, stdout: ledgerText, stderr: '' } : { status: 128, stdout: '', stderr: args[1]?.startsWith(head) ? `fatal: path '${args[1].slice(41)}' does not exist in '${head}'` : 'fatal: bad object' })
    const notes = releaseLedgerNotes(head, 'v0.1.0-beta.148', fakeGit)
    expect(notes.entries.length > 0 && notes.section.includes('ds-changes.json') && releaseNotesMissing(notes, notes.section).length === 0,
      `發版端:v0.1.0-beta.148 那一節 ${notes.entries.length} 條全部寫進說明、三段都在`)
    const victim = notes.entries[3].id
    const missing = releaseNotesMissing(notes, notes.section.split('\n').filter((l) => !l.includes(`\`${victim}\``)).join('\n'))
    expect(missing.length === 1 && missing[0] === victim, `發版端對照組:說明段少一行 → 只指名「${victim}」,實得 ${JSON.stringify(missing)}`)
    expect(releaseNotesMissing(notes, '  ').length === notes.entries.length + 3, '發版端:讀回空白說明 = 三段與全部條目都漏(不是通過)')
    // BL-474:說明經標準輸入交給 gh(--notes-file -),不放進 argv(單一參數上限 131,072 位元組)
    const create = releaseCreateArgs({ tag: 'v0.1.0-beta.148', repository: 'ajenchen/design-system', gitHead: head }, notes.section)
    expect(create.args.includes('--generate-notes') && create.args[create.args.indexOf('--notes-file') + 1] === '-'
      && !create.args.includes('--notes') && create.input === notes.section, '發版端:建 Release 時同一段經標準輸入(--notes-file -)交給 gh')
    const none = releaseLedgerNotes(head, 'v9.9.9', fakeGit)
    expect(none.entries.length === 0 && releaseNotesMissing(none, none.section).length === 0 && /^## 破壞性變更\(0 條\)$/m.test(none.section),
      '發版端:帳本沒有那一節 → 三段照樣出、各寫「沒有登記」(段一個都不省)')
    let unreadable = false
    try { releaseLedgerNotes('1'.repeat(40), 'v0.1.0-beta.148', fakeGit) } catch { unreadable = true }
    expect(unreadable, '發版端:讀不到帳本要丟錯,不得當成「沒有變更」')
  } catch (e) {
    fails.push(`例外:發版端那一段跑不完 —— ${e.message}`)
  }

  // 真實資料(tag 上的 commit 永久不變):登記齊全綠、拿掉那幾條只指名它們。
  // 第三格 2026-11-24 前是「148 → 工作樹」對 149 節 —— 寫的時候 149 還沒發布、是「下一版」,工作樹的差異 = 149 節;149 發布後
  // 下一版是 150,工作樹只要多一個機器量得到、登記在 150 節的差異(例 Calendar.locale 的預設值),這一格就誤紅成「149 節漏寫」。
  // 改成兩個 tag 之間:149 已發布,148 → 149 的差異永久不變,正是 149 節該涵蓋的範圍(拿「工作樹」代「149」是只在發布前成立的代理,M37)。
  try {
    const ledger = readJson(join(PS_ROOT, LEDGER_REPO_PATH), LEDGER_REPO_PATH)
    const cell = (base, head, version, targets) => {
      const b = measurer.measure(base)
      const h = measurer.measure(head)
      const diffs = diffSurfaces(b.snap, h.snap)
      const label = `${base}→${head ?? '工作樹'}`
      expect(targets.every((t) => diffs.some((d) => d.target === t)), `真實資料 ${label}:量得到 ${targets.join('、')},實得 ${JSON.stringify(diffs.map((d) => d.target).filter((t) => targets.includes(t)))}`)
      const full = checkSection({ diffs, head: h.snap, ledger, version, pkgDir: h.pkgDir })
      expect(full.length === 0, `真實資料 ${label}:帳本 ${version} 節登記齊全 → 綠,實得 ${JSON.stringify(full.slice(0, 3))}`)
      const dropped = structuredClone(ledger)
      dropped.releases[version].changes = dropped.releases[version].changes.filter((e) => !targets.includes(e.target))
      const red = checkSection({ diffs, head: h.snap, ledger: dropped, version, pkgDir: h.pkgDir })
      expect(red.length === targets.length && targets.every((t) => red.some((p) => p.startsWith('漏寫') && p.includes(t))), `對照組(真實資料 ${label}):拿掉 ${targets.join('、')} → 只指名它們,實得 ${JSON.stringify(red)}`)
    }
    cell('v0.1.0-beta.146', 'v0.1.0-beta.147', '0.1.0-beta.147', ['CalendarOwnProps.onCreateEvent'])
    cell('v0.1.0-beta.147', 'v0.1.0-beta.148', '0.1.0-beta.148', ['AppShellProps.mainMinWidth', 'FileUpload.buttonLabel'])
    cell('v0.1.0-beta.148', 'v0.1.0-beta.149', '0.1.0-beta.149', ['InputProps.height', 'DataTableFilterPanelLabels.clearAll'])
  } catch (e) {
    fails.push(`${e instanceof SurfaceInstrumentError ? '儀器失效' : '例外'}:真實資料那一段跑不完(簽出要 fetch-depth: 0 帶 tag)—— ${String(e.message).split('\n')[0]}`)
  }
  return fails
}

function notesSelftest(measurer) {
  const fails = []
  const expect = (c, m) => { if (!c) fails.push(m) }
  const V = '9.9.10'
  const one = (label, problems, needle) => expect(problems.length === 1 && problems[0].includes(needle), `${label}:應只有一筆含「${needle}」,實得 ${JSON.stringify(problems)}`)

  // 合成資料:兩個預覽看得見的檔、一個不在清單裡的檔、兩個新增出口(一個帶新子路徑)
  const changedFiles = [
    'packages/design-system/src/components/Foo/foo.tsx',
    'packages/design-system/src/components/Foo/foo.stories.tsx',
    'packages/design-system/src/components/Bar/bar.css',
    'scripts/some-tool.mjs',
  ]
  const additions = [
    { surface: 'subpath', target: './components/Foo', detail: '新的子路徑' },
    { surface: 'export', target: 'Foo', subpaths: ['.', './components/Foo'], detail: '新出口' },
    { surface: 'export', target: 'barHelper', subpaths: ['.'], detail: '新出口' },
  ]
  const green = {
    changes: [],
    added: [
      { id: `${V}/Foo`, target: './components/Foo', note: '新元件 Foo。', spec: 'src/x.spec.md「a」', paths: ['packages/design-system/src/components/Foo/foo.tsx'] },
      { id: `${V}/barHelper`, target: 'barHelper', note: '新出口。', spec: 'src/x.spec.md「a」', paths: ['scripts/some-tool.mjs'] },
    ],
    updated: [{ id: `${V}/Bar`, target: 'Bar', note: 'Bar 的間距改了。', spec: 'src/x.spec.md「a」', paths: ['packages/design-system/src/components/Bar/'] }],
    noVisibleChange: [{ paths: ['packages/design-system/src/components/Foo/foo.stories.tsx'], reason: '只改範例的說明文字。' }],
  }
  const run = (section, files = changedFiles, adds = additions) => coverageProblems({ section, version: V, changedFiles: files, additions: adds })
  expect(run(green).length === 0, `合成綠:每個預覽看得見的檔與新增出口都有涵蓋(不在清單裡的 scripts/ 不要求),實得 ${JSON.stringify(run(green))}`)
  expect(ledgerShapeProblems({ releases: { [V]: green } }).length === 0, `合成綠:形狀正確,實得 ${JSON.stringify(ledgerShapeProblems({ releases: { [V]: green } }))}`)
  {
    const s = structuredClone(green); s.updated = []
    one('紅:改了 CSS 卻沒登記', run(s), 'components/Bar/bar.css')
  }
  {
    const s = structuredClone(green); s.noVisibleChange = []
    one('紅:範例檔沒登記也沒豁免', run(s), 'foo.stories.tsx')
  }
  {
    const s = structuredClone(green); s.added = s.added.filter((e) => e.target !== 'barHelper'); s.noVisibleChange[0].paths.push('scripts/some-tool.mjs')
    one('紅:新增出口沒登記', run(s), '漏登記(新增出口):barHelper')
  }
  {
    const s = structuredClone(green); s.added[0].target = 'FooOnly'
    const p = run(s)
    expect(p.length === 2 && p.some((x) => x.includes('新子路徑):./components/Foo')) && p.some((x) => x.includes('新增出口):Foo')), `紅:新子路徑沒涵蓋 → 子路徑與只從它來的出口各一筆,實得 ${JSON.stringify(p)}`)
  }
  {
    const s = structuredClone(green); s.changes = [{ id: `${V}/x`, surface: 'export', target: 'oldBar', change: 'renamed', to: 'barHelper', do: '改名。', spec: 'src/x.spec.md「a」', paths: ['packages/design-system/src/components/Bar/bar.css'] }]
    s.added = s.added.filter((e) => e.target !== 'barHelper'); s.updated = []; s.noVisibleChange[0].paths.push('scripts/some-tool.mjs')
    expect(run(s).length === 0, `綠:破壞性變更條目帶 paths 也算涵蓋;改名的 to 涵蓋新出口名,實得 ${JSON.stringify(run(s))}`)
  }
  {
    const s = structuredClone(green); s.updated[0].paths.push('packages/design-system/src/components/Baz/baz.tsx')
    one('紅:paths 寫了卻沒改', run(s), '寫了卻沒改')
  }
  {
    const s = structuredClone(green); s.added[1].exports = ['Foo2']
    one('紅:exports 列了不是新增的名字', run(s), '寫了卻沒加')
  }
  {
    const s = structuredClone(green); s.noVisibleChange.push({ exports: ['barHelper'], reason: '只給 DS 內部用。' }); s.added = s.added.filter((e) => e.target !== 'barHelper'); s.noVisibleChange[0].paths.push('scripts/some-tool.mjs')
    expect(run(s).length === 0, `綠:noVisibleChange 的 exports 豁免新增出口,實得 ${JSON.stringify(run(s))}`)
  }
  expect(run({}, ['scripts/a.mjs', 'packages/governance/x.mjs'], []).length === 0, '綠:只改不在 PRODUCT_VISIBLE 的檔、沒有新增出口 → 不要求登記')
  expect(run({}, ['.storybook/preview.tsx'], []).length === 1 && run({}, ['apps/template/src/App.stories.tsx'], []).length === 1, '紅:.storybook/ 與 apps/**/*.stories 也是 PRODUCT_VISIBLE(清單只讀 release-orchestrator.mjs)')
  // 帳本形狀(ledger.mjs)
  const shape = (label, section, needle) => {
    const p = ledgerShapeProblems({ releases: { [V]: { changes: [], ...section } } })
    expect(p.some((x) => x.includes(needle)), `形狀紅(${label}):應有「${needle}」,實得 ${JSON.stringify(p)}`)
  }
  shape('paths 太寬', { noVisibleChange: [{ paths: ['packages/design-system/src/'], reason: '重構。' }] }, '太寬')
  shape('paths 只到 components/', { updated: [{ ...green.updated[0], paths: ['packages/design-system/src/components/'] }] }, '太寬')
  shape('paths 萬用字元', { updated: [{ ...green.updated[0], paths: ['packages/design-system/src/components/*/x.tsx'] }] }, '萬用字元')
  shape('豁免沒理由', { noVisibleChange: [{ paths: ['packages/design-system/src/components/Foo/foo.tsx'] }] }, 'reason 空白')
  shape('豁免沒寫範圍', { noVisibleChange: [{ reason: '沒有差別。' }] }, '要寫 paths、exports 或 backlog')
  // backlog(解掉的 DS 待辦編號,2026-12-01 BL-066):只收 BL-###;勘誤補登 added / updated 條目只准帶 backlog;只寫 backlog 的豁免合法
  shape('backlog 不是 DS 待辦編號', { noVisibleChange: [{ backlog: ['TASK-1'], reason: '內部工具。' }] }, '不是 DS 待辦編號')
  shape('backlog 空陣列', { updated: [{ ...green.updated[0], backlog: [] }] }, 'backlog 要是非空陣列')
  {
    const older = { changes: [], added: [{ ...green.added[0], id: '9.9.9/Foo' }] }
    const withErrata = (erratum) => ledgerShapeProblems({ releases: { '9.9.9': older, [V]: { changes: [], errata: [erratum] } } })
    expect(withErrata({ supersedes: '9.9.9/Foo', note: '改說明。' }).some((x) => x.includes('只能補登 backlog')), '形狀紅(勘誤改 added 條目的說明):已發布的新增條目只准補登 backlog')
    const backfill = { releases: { '9.9.9': older, [V]: { changes: [], errata: [{ supersedes: '9.9.9/Foo', backlog: ['BL-001'] }], noVisibleChange: [{ backlog: ['BL-003'], reason: '只改內部工具。' }] } } }
    expect(withErrata({ supersedes: '9.9.9/Foo', backlog: ['BL-001'] }).length === 0 && ledgerShapeProblems(backfill).length === 0, '形狀綠:勘誤補登 added 條目的 backlog、只寫 backlog 的豁免')
    const notes = renderReleaseNotes(backfill, V)
    expect(/^## 解掉的待辦\(2 項\)$/m.test(notes) && notes.includes('`9.9.9/Foo`(9.9.9 已做完,本版補登)') && !notes.includes('### 勘誤')
      && releaseNotesMissingFromText(backfill, V, notes).length === 0, 'renderer 綠:補登只出在「解掉的待辦」段(不算破壞性變更的勘誤),讀回驗收過')
    expect(releaseNotesMissingFromText(backfill, V, notes.replace('`9.9.9/Foo`', '')).includes('9.9.9/Foo'), '讀回紅:「解掉的待辦」段少了補登的條目 id')
  }
  shape('added 沒 paths', { added: [{ id: `${V}/a`, target: 'A', note: '新。', spec: 'src/x.spec.md「a」' }] }, 'paths 要是非空陣列')
  shape('updated 不收 exports', { updated: [{ ...green.updated[0], exports: ['Bar'] }] }, '不認得欄位「exports」')
  shape('note 超過三句', { updated: [{ ...green.updated[0], note: '一。二。三。四。' }] }, 'note 要一到三句')
  shape('id 與 changes 重複', { changes: [{ id: `${V}/Bar`, surface: 'export', target: 'Bar', change: 'removed', do: '刪。', spec: 'src/x.spec.md「a」' }], updated: [green.updated[0]] }, '重複')
  shape('id 不是這一版', { added: [{ ...green.added[0], id: '9.9.9/Foo' }] }, 'id 要寫成')
  // 範例舊名對照(2026-12-22,BL-837;錨例 = 0.1.0-beta.168 拿掉 136 個範例名沒告訴產品)
  {
    const A = 'components/Foo/foo.stories.tsx#'
    const before = new Set([`${A}Old`, `${A}Kept`, `${A}Gone`])
    const after = new Set([`${A}New`, `${A}Kept`])
    const moves = (now, older = {}) => storyMoveProblems({ before, after, version: V, doc: { releases: { '9.9.9': older, [V]: now } } })
    const all = { [`${A}Old`]: `${A}New`, [`${A}Gone`]: `${A}Kept` }
    expect(moves(all).length === 0, `範例對照綠:改名與併掉都登記,實得 ${JSON.stringify(moves(all))}`)
    one('範例對照紅:拿掉的範例沒登記', moves({ [`${A}Old`]: `${A}New` }), `漏登記(拿掉或改名的範例):${A}Gone`)
    one('範例對照紅:登記在別的版本不算', moves({ [`${A}Old`]: `${A}New` }, { [`${A}Gone`]: `${A}Kept` }), `漏登記(拿掉或改名的範例):${A}Gone`)
    one('範例對照紅:新名不存在', moves({ ...all, [`${A}Gone`]: `${A}Nope` }), '現在不存在')
    one('範例對照紅:更早版本的新名後來又被拿掉', moves(all, { [`${A}Ancient`]: `${A}Old` }), `${A}Ancient:指到的 ${A}Old 現在不存在`)
    one('範例對照紅:舊名現在又有', moves({ ...all, [`${A}Kept`]: `${A}New` }), '現在又有這一則範例')
    one('範例對照紅:上一版沒有的名字', moves({ ...all, [`${A}Never`]: `${A}New` }), '上一個發布版沒有')
    one('範例對照紅:只寫 export 名', moves({ ...all, [`${A}Old`]: 'New' }), '兩邊都要寫')
    expect(storyMoveProblems({ before, after, doc: {}, version: V }).length === 1, '範例對照紅:對照表沒有 releases')
    expect(storyExportNames('const x = 1\nexport const A: Story = {}\nexport function B() {}\nexport { C, d as D }\n  export const nested = 1\nexport type T = 1').join() === 'A,B,C,D', '範例名:const / function / export 清單都認,型別與縮排的不認')
    // 說明:有登記才出那一段,讀回少了段名要指名
    const doc = { releases: { [V]: all } }
    const base = { releases: { [V]: green } }
    const text = renderReleaseNotes(base, V, { storyMoves: doc })
    expect(text.includes('## 範例改名或併掉(2 則)') && text.includes('`Old` → `New`、`Gone` → `Kept`') && releaseNotesMissingFromText(base, V, text, { storyMoves: doc }).length === 0, '範例對照:說明列出舊名 → 新名,讀回過')
    one('範例對照讀回紅:少了那一段', releaseNotesMissingFromText(base, V, renderReleaseNotes(base, V), { storyMoves: doc }), '範例改名或併掉')
  }
  // 說明長度(2026-12-22,BL-837;錨例 = 0.1.0-beta.168 的說明 132,026 字元,GitHub 上限 125,000,要到 npm 發布之後才失敗)
  {
    const many = (n, note) => ({ releases: { '9.9.9': { changes: [], added: [{ ...green.added[0], id: '9.9.9/Foo' }] }, [V]: {
      changes: [], errata: [{ supersedes: '9.9.9/Foo', backlog: ['BL-001'] }],
      updated: Array.from({ length: n }, (_, i) => ({ ...green.updated[0], id: `${V}/u${i}`, note, backlog: [`BL-${String(100 + (i % 800)).padStart(3, '0')}`] })),
      noVisibleChange: Array.from({ length: 400 }, (_, i) => ({ backlog: [`BL-${String(100 + i)}`], reason: '內部整理'.repeat(30) + '。' })),
    } } })
    const long = many(400, '畫面說明'.repeat(30) + '。')
    const uncut = renderReleaseNotes(long, V, { maxChars: Infinity })
    expect(uncut.length > 125_000, `長度對照組:合成帳本不縮應超過 125,000 字元,實得 ${uncut.length}`)
    expect(releaseNotesLengthProblem(uncut)?.includes('發版說明太長'), '長度紅:不縮的那一份過不了長度判定')
    const cut = renderReleaseNotes(long, V)
    expect(cut.length <= RELEASE_NOTES_MAX_CHARS && releaseNotesLengthProblem(cut) === null && releaseNotesMissingFromText(long, V, cut).length === 0 && renderedNotesProblems(long, V).length === 0,
      `長度綠:縮短後 ${cut.length} 字元,每個條目 id 與補登的 id 都還在`)
    expect(cut.includes('完整清單見套件內的帳本 [`ds-changes.json`](https://github.com/') && cut.includes(`/blob/v${V}/`), '縮短時寫明完整清單在哪、附連結')
    long.releases[V].noVisibleChange.push({ backlog: ['BL-998', 'BL-999', 'BL-1000', 'BL-1002', 'BL-1003'], reason: '內部整理。' })
    expect(renderReleaseNotes(long, V).includes('\n\nBL-001、BL-100–BL-499、BL-998–BL-1000、BL-1002、BL-1003\n'), '縮短時待辦編號:三個以上連號寫成一段、頭尾都在,只有兩個或不連號的分開寫')
    const hopeless = many(900, '畫面說明'.repeat(40) + '。')
    expect(renderedNotesProblems(hopeless, V).some((x) => x.includes('發版說明太長')), '長度紅:縮到底還是太長 → 擋')
    const short = many(3, '畫面改了。'); short.releases[V].noVisibleChange.length = 3
    expect(renderReleaseNotes(short, V) === renderReleaseNotes(short, V, { maxChars: Infinity }), '長度綠:放得下就一個字都不縮')
  }
  // renderer ↔ 讀回驗收(release-github-release 用同一支)
  const ledger = { releases: { [V]: { ...green, changes: [{ id: `${V}/old`, surface: 'export', target: 'old', change: 'removed', do: '刪掉。', spec: 'src/x.spec.md「a」' }] } } }
  const notes = renderReleaseNotes(ledger, V)
  const heads = ['## 新增(2 條)', '## 行為與畫面變更(1 條)', '## 破壞性變更(1 條)'].map((h) => notes.indexOf(h))
  expect(heads.every((i) => i >= 0) && heads[0] < heads[1] && heads[1] < heads[2], `renderer:三段依序「新增 → 行為與畫面變更 → 破壞性變更」,實得位置 ${JSON.stringify(heads)}`)
  expect(releaseNotesMissingFromText(ledger, V, notes).length === 0, 'renderer 綠:自己產生的說明過得了讀回驗收')
  const dropLine = (needle) => notes.split('\n').filter((l) => !l.includes(needle)).join('\n')
  one('讀回紅:少了「行為與畫面變更」段名', releaseNotesMissingFromText(ledger, V, dropLine('## 行為與畫面變更')), '## 行為與畫面變更')
  one('讀回紅:少了新增條目一行', releaseNotesMissingFromText(ledger, V, dropLine(`\`${V}/barHelper\``)), `${V}/barHelper`)
  {
    const [a, b, c] = notes.split(/\n(?=## )/)
    one('讀回紅:段落順序錯(破壞性變更放最前)', releaseNotesMissingFromText(ledger, V, [c, a, b].join('\n')), '## ')
  }
  expect(releaseNotesMissingFromText(ledger, V, ' ').length === 3 + 4, '讀回紅:空白說明 = 三段與四個 id 全缺(不是通過)')
  const empty = renderReleaseNotes({ releases: {} }, V)
  expect(/^## 新增\(0 條\)$/m.test(empty) && /^## 行為與畫面變更\(0 條\)$/m.test(empty) && /^## 破壞性變更\(0 條\)$/m.test(empty) && releaseNotesMissingFromText({ releases: {} }, V, empty).length === 0,
    'renderer:帳本沒有這一節 → 三段照樣出、各寫「沒有登記」')
  expect(renderedNotesProblems(ledger, V).length === 0, 'renderedNotesProblems 綠')

  // 重複鍵(讀原始文字;JSON.parse 會靜默只留最後一個)
  {
    const text = [
      '{',
      '  "releases": {',
      '    "9.9.10": { "changes": [], "noVisibleChange": [{ "paths": ["a"], "reason": "x" }],',
      '      "noVisibleChange": [{ "paths": ["b"], "reason": "y" }] },',
      '    "9.9.11": { "changes": [{ "id": "1", "do": "\\"changes\\": [] 寫在字串裡不算鍵", "id": "2" }], "noVisibleChange": [] }',
      '  },',
      '  "note": "{\\"releases\\": 1, \\"releases\\": 2}"',
      '}',
    ].join('\n')
    const d = duplicateJsonKeys(text)
    expect(d.length === 2, `重複鍵紅:合成文字應只有兩處(節裡的 noVisibleChange、陣列裡物件的 id),實得 ${JSON.stringify(d)}`)
    expect(d[0]?.path === 'releases["9.9.10"]' && d[0]?.key === 'noVisibleChange' && d[0]?.lines.join() === '3,4', `重複鍵紅:指名 releases["9.9.10"] 的 noVisibleChange 與第 3、4 行,實得 ${JSON.stringify(d[0])}`)
    expect(d[1]?.path === 'releases["9.9.11"].changes[0]' && d[1]?.key === 'id' && d[1]?.lines.join() === '5,5', `重複鍵紅:陣列裡物件的重複 id 指名 changes[0] 與第 5 行,實得 ${JSON.stringify(d[1])}`)
    const p = duplicateKeyProblems(text, 'x.json')
    expect(p.length === 2 && p[0].includes('「noVisibleChange」出現 2 次(第 3、4 行)'), `重複鍵問題字串指名鍵與行號,實得 ${JSON.stringify(p)}`)
    const fixed = text.replace('}],\n      "noVisibleChange": [{ "paths": ["b"], "reason": "y" }] }', '}, { "paths": ["b"], "reason": "y" }] }').replace(', "id": "2" }', ' }')
    expect(duplicateJsonKeys(fixed).length === 0, `重複鍵綠:兩段併成一個鍵、拿掉重複 id 後 0 筆(兄弟物件同名鍵、字串值裡的「"鍵":」不算),實得 ${JSON.stringify(duplicateJsonKeys(fixed))}`)
  }
  try {
    const realText = readFileSync(join(PS_ROOT, LEDGER_REPO_PATH), 'utf8')
    expect(duplicateKeyProblems(realText).length === 0, `重複鍵綠(真實帳本照原樣):實得 ${JSON.stringify(duplicateKeyProblems(realText))}`)
    const at = realText.lastIndexOf('"changes": [')
    const lineNo = realText.slice(0, at).split('\n').length
    const indent = realText.slice(realText.lastIndexOf('\n', at) + 1, at)
    const injected = `${realText.slice(0, at)}"changes": [],\n${indent}${realText.slice(at)}`
    const lastVersion = Object.keys(JSON.parse(realText).releases).at(-1)
    const d = duplicateJsonKeys(injected)
    expect(d.length === 1 && d[0].path === `releases[${JSON.stringify(lastVersion)}]` && d[0].key === 'changes' && d[0].lines.join() === `${lineNo},${lineNo + 1}`,
      `對照組(真實帳本):最後一節注入一個 "changes": [] → 只指名 releases["${lastVersion}"] 的 changes 與第 ${lineNo}、${lineNo + 1} 行,實得 ${JSON.stringify(d)}`)
    expect(JSON.stringify(JSON.parse(injected)) === JSON.stringify(JSON.parse(realText)),
      '對照組(真實帳本):注入後 JSON.parse 的結果與原樣相同 —— 讀解析後物件的形狀檢查看不到重複鍵,只能讀原始文字')
  } catch (e) {
    fails.push(`例外:真實帳本重複鍵對照組跑不完 —— ${String(e.message).split('\n')[0]}`)
  }

  // 真實資料(tag 上的 commit 永久不變):v0.1.0-beta.148 → v0.1.0-beta.149
  try {
    const real = JSON.parse(readFileSync(join(PS_ROOT, LEDGER_REPO_PATH), 'utf8'))
    const v149 = '0.1.0-beta.149'
    const files = changedBetween('v0.1.0-beta.148', 'v0.1.0-beta.149')
    const product = files.filter((f) => isProductVisible(f))
    expect(product.length > 100, `真實資料:beta.148 → beta.149 改到的預覽看得見的檔應有上百個,實得 ${product.length}(量具失效?)`)
    const asShipped = coverageProblems({ section: real.releases[v149], version: v149, changedFiles: files, additions: [] })
    expect(asShipped.filter((p) => p.startsWith('漏登記(預覽看得見的檔)')).length === product.length,
      `對照組(真實資料):beta.149 那一節只有破壞性變更、沒有 paths → 照新規則 ${product.length} 個檔全部漏登記,實得 ${asShipped.length}`)
    const exempt = (list) => ({ changes: [], noVisibleChange: list.map((f) => ({ paths: [f], reason: '對照組:逐檔豁免。' })) })
    expect(coverageProblems({ section: exempt(product), version: v149, changedFiles: files, additions: [] }).length === 0, '真實資料:每個檔各給一條精確豁免 → 綠')
    const victim = product[Math.floor(product.length / 2)]
    one('對照組(真實資料):拿掉一條豁免', coverageProblems({ section: exempt(product.filter((f) => f !== victim)), version: v149, changedFiles: files, additions: [] }), victim)
    const adds = exportAdditions(measurer.measure('v0.1.0-beta.148').snap, measurer.measure('v0.1.0-beta.149').snap)
    const known = ['isLinkInputValueLinkable', 'SurfaceEyebrow', './ds-changes.json']
    expect(known.every((t) => adds.some((a) => a.target === t)), `真實資料:beta.148 → beta.149 量得到新增的 ${known.join('、')},實得 ${JSON.stringify(adds.map((a) => a.target))}`)
    const unregistered = coverageProblems({ section: exempt(product), version: v149, changedFiles: files, additions: adds })
    expect(unregistered.length === adds.length && known.every((t) => unregistered.some((p) => p.includes(`):${t}(`))), `對照組(真實資料):新增出口沒登記 → ${adds.length} 筆全紅,實得 ${unregistered.length}`)
    const registered = { ...exempt(product), added: [{ id: `${v149}/all`, target: adds[0].target, note: '對照組。', spec: 'src/x.spec.md「a」', paths: [product[0]], exports: adds.slice(1).map((a) => a.target) }] }
    expect(coverageProblems({ section: registered, version: v149, changedFiles: files, additions: adds }).length === 0, '真實資料:新增出口全部登記 → 綠')
  } catch (e) {
    fails.push(`${e instanceof SurfaceInstrumentError ? '儀器失效' : '例外'}:真實資料那一段跑不完(簽出要 fetch-depth: 0 帶 tag)—— ${String(e.message).split('\n')[0]}`)
  }
  return fails
}

/** 每一段各印各的裁決:一段儀器失效不蓋掉另一段的紅。回傳這一段的結束碼(0 綠 / 1 紅 / 2 沒量到) */
function part(label, run) {
  try { return run() ? 0 : 1 } catch (e) {
    if (!(e instanceof SurfaceInstrumentError || e instanceof LedgerError)) throw e
    console.error(`${INSTRUMENT_FAIL} ${label}:${e.message}`)
    return 2
  }
}
/** 任一段紅 = 1;沒有紅、有一段沒量到 = 2 */
const worst = (codes) => (codes.includes(1) ? 1 : Math.max(...codes))

function surfacePart(measurer, { base = null, skeleton = false } = {}) {
  const r = check({ base, measurer })
  if (skeleton) { console.log(JSON.stringify(r.diffs.map((d) => skeletonOf(d, r.version)), null, 2)); return true }
  for (const p of r.problems) console.error(`✗ ${p}`)
  if (r.problems.length) { console.error(`\n✗ public-surface:${r.problems.length} 筆(對 ${r.tag};下一版 ${r.version ?? '?'})`); return false }
  console.log(`✓ public-surface:對 ${r.tag} 的 ${r.diffs.length} 個破壞性差異全部寫在 ${LEDGER_REPO_PATH} releases["${r.version}"](出口 ${r.baseSize} → ${r.headSize})${r.bootstrap?.length ? `;回填節逐段對 tag 驗過:${r.bootstrap.join('、')}` : ';已發布的節與 tag 逐位元相同'}`)
  return true
}
function rangePart(measurer, { base, head }) {
  if (!base) throw new SurfaceInstrumentError('--head 要搭配 --base')
  const r = checkRange({ base, head, ledger: readJson(join(PS_ROOT, LEDGER_REPO_PATH), LEDGER_REPO_PATH), measurer })
  console.log(`# ${base} → ${head}:偵測到 ${r.diffs.length} 個破壞性差異(對帳本 releases["${r.version}"])`)
  for (const d of r.diffs) console.log(`- ${d.surface}\t${d.change}\t${d.target}\t${d.detail}`)
  for (const p of r.problems) console.error(`✗ ${p}`)
  if (r.problems.length) return false
  console.log(`✓ public-surface:${base} → ${head} 的 ${r.diffs.length} 個差異全部登記在 releases["${r.version}"]`)
  return true
}
function notesPart(measurer) {
  const r = checkNotes({ measurer })
  for (const p of r.problems) console.error(`✗ ${p}`)
  if (r.problems.length || r.stopped) {
    const sk = skeletonFor(r.problems, r.version)
    if (sk.length) console.error(`\n骨架(貼進 ${LEDGER_REPO_PATH} releases["${r.version}"]:新增 → added;既有東西不用改程式、但畫面或行為變了 → updated;消費端看不到差異 → 改寫成 noVisibleChange: { paths, reason }。規則見 props-naming.md「相容政策」):\n${JSON.stringify(sk, null, 2)}`)
    const gone = r.problems.filter((p) => p.startsWith('漏登記(拿掉或改名的範例)')).map((p) => `      "${p.slice(p.indexOf(':') + 1, p.indexOf(' —— '))}": "<現在看哪一則>"`)
    if (gone.length) console.error(`\n骨架(貼進 ${STORY_MOVES_REPO_PATH} releases["${r.version}"]):\n${gone.join(',\n')}`)
    console.error(`\n✗ release-notes-coverage:${r.stopped ? '帳本形狀先修好才比得下去' : `${r.problems.length} 筆`}(對 ${r.tag};下一版 ${r.version ?? '?'})`)
    return false
  }
  console.log(`✓ release-notes-coverage:對 ${r.tag} 改到的 ${r.product.length} 個預覽看得見的檔與 ${r.additions.length} 個新增出口,全部登記在 ${LEDGER_REPO_PATH} releases["${r.version}"](改到的檔共 ${r.changed.length} 個);拿掉或改名的 ${r.storiesRemoved} 個範例都有新名;說明 ${r.notesLength} 字元(上限 ${RELEASE_NOTES_MAX_CHARS})`)
  return true
}
function selftestPart(label, fails, ok) {
  if (fails.length) console.error(`✗ ${label} selftest:\n  ${fails.join('\n  ')}`)
  else console.log(ok)
  return !fails.length
}

function main() {
  const args = process.argv.slice(2)
  const arg = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? null
  const measurer = makeMeasurer()
  try {
    if (args.includes('--selftest')) {
      return worst([
        part('public-surface', () => selftestPart('public-surface', selftest(measurer), `✓ public-surface selftest:合成樹 ${ST_BREAKS.length} 類各破一處(含審查列的七種縮窄與新增必填)→ 都只指名那一處、登記齊全綠;同一棵樹量兩次 0 差異;帳本十一種紅(寫了卻沒發生 / to 不存在 / spec 非出貨 / 段名不存在 / fix op / id 重複 / renamed 沒 to / do 超過三句 / 勘誤指錯 / 同名換義沒有 behavior 條目 / 最後一節排版不是共用寫回函式的輸出)與已發布節逐位元、下一版節判定;發版端說明三段由帳本產生、少一行只指名那一條;真實資料三段(146→147、147→148、148→149)登記齊全綠、拿掉指定條目只指名它們`)),
        part('release-notes-coverage', () => selftestPart('release-notes-coverage', notesSelftest(measurer), '✓ release-notes-coverage selftest:合成資料逐條各紅一面(漏登記的檔 / 新增出口 / 新子路徑 / 拿掉的範例、寫了卻沒改、寫了卻沒加、形狀十種、範例對照七種、說明太長)、登記齊全綠;renderer 三段依序,讀回少段名 / 換順序 / 少 id 只指名那一處;真實資料 beta.148 → beta.149 照新規則全紅、逐檔豁免綠、拿掉一條只指名那個檔,新增出口沒登記紅、登記後綠')),
      ])
    }
    const base = arg('base')
    const head = arg('head')
    const skeleton = args.includes('--skeleton')
    if (head) return part('public-surface', () => rangePart(measurer, { base, head }))
    const surface = part('public-surface', () => surfacePart(measurer, { base, skeleton }))
    // 只問破壞性差異的兩種用法(--base=<tag>、--skeleton)不跑涵蓋那一段:它只比「上一個發布 tag → 工作樹」
    return base || skeleton ? surface : worst([surface, part('release-notes-coverage', () => notesPart(measurer))])
  } finally { measurer.cleanup() }
}
if (isDirectRun(import.meta.url)) process.exitCode = main()
