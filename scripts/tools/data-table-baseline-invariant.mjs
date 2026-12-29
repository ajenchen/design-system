#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/references/engineering-check-rules.md#畫面基準與預覽 「DataTable 的畫面跟合併基底逐則比位置大小、樣式與像素,沒宣告的範例一則都不能變,宣告了的每一則都要真的變。」
/**
 * DataTable 逐像素基準對照閘 —— 兩份 Storybook 靜態建置(基準 = 合併基底、候選 = 工作樹),逐則比「畫得出表格的範例」:
 *   ① 每個元素的位置與大小(到 0.01px)② 每個元素的 class / style 屬性 ③ 整頁截圖逐像素。
 *
 * 為什麼有這支(2026-12-01,BL-159 第一步驗證;governance/planning/2026-12-01-datatable-row-height.md 第 5.1 / 7 節):
 *   「既有表格的畫面不變」原本拿 data-table-invariants 的 I7 / I14 當證據:I7 容差 ±1、只量一列,I14 最早那一條取最矮的列,
 *   1px 的列高差量不到。第一步是另外用這支(當時在交接資料夾、名叫 data-table-baseline-compare)把基準 f9c2ad45 與交付各建一份、逐則比出 0 差。
 *   第二步(BL-168)會動到每一張表的列高;2026-12-04 第 0 項把它做成閘:CI job verify-browser-datatable-baseline 每支 PR 都跑
 *   (經 scripts/tests/tools/test-data-table-baseline-invariant.mjs:現況必綠 + --selftest 對照組必紅)。
 *
 * 要保證的性質(逐字):**候選建置裡「畫面有變的範例集合」等於事先宣告的那個集合 —— 沒宣告的一則都不能變,宣告了的每一則都要真的變。**
 * 宣告清單 = scripts/data/data-table-baseline-declared.json(預設空);每一個會改畫面的 commit 連同理由一起加筆數:
 *   { "schemaVersion": 1, "entries": [ { "key": "<組>|<範例 id 或夾具標籤>", "change": "<哪一件,例:BL-168 (1)>", "reason": "<為什麼會變、變多少>", "measured": { … } } ],
 *     "rewrites": [ { "attr": "class" | "style", "pattern": "<正規式>", "replacement": "<基準的寫法>", "change": "…", "reason": "…" } ],
 *     "added": [ { "selector": "[data-…]" | "[aria-hidden].<class>" | "[aria-hidden].<class>[data-…='…']", "change": "…", "reason": "…" } ],
 *     "unwrapped": [ { "child": "[data-…]", "wrapper": "^<外層整串 class 的正規式>$", "change": "…", "reason": "…" } ] }
 * rewrites(選填,2026-12-04)= 寫法換了、畫面不變的機械式替換:比 class / style 前先套在候選那一邊(加 "moved": "to-parent" = 那一段
 * 原封不動搬到爸爸身上,把基準的也搬過去再逐字比);added(選填,2026-12-26)= 候選新加、看不見的裝飾元素,對位置之前先略過,後面的元素才不會全部錯開一格(裡面只准是空的,或整塊透明、不接指標、裡面兩層以內的空 div);
 * unwrapped(選填,2026-12-28)= 反過來,候選拿掉的空外層:基準那一層先拿掉、它的 style 接到裡面那一個身上再逐字比。
 * 這不是放寬:只認登記的那一種(整串 class、裡面只有那一個、沒有自己的字、位置大小完全相同),樣式沒搬過去、差 1px、多拿掉一層都照樣有變
 * (對照組 ⑪–⑳;寫法替換是 ㉑–㉓,裡面還有空層的裝飾是 ㉔–㉚),其他每一個元素與截圖照比。不登記的話每一張表都變成「有變」,只能逐則宣告,那幾則之後真的改壞反而看不到。
 * 每一條都寫 seenIn = 一定套得到它的那一則的鍵:CI 分六片跑,輪到那一則的那一片判得出「沒套到」(BL-1402);
 * 要 CI 的字型才套得到的再加 "seenOn": "ci"(別台印出來不判)。
 * measured = 那一則量到的數字(元素、位置、class、style 各幾筆不同,像素在哪一塊以內),跟這一次量到的不同就紅(BL-1403);照輸出目錄的
 * changed.json 抄,像素的那一塊寫寬幾格(字的邊緣每台機器差一點)。
 * 兩種都只動「怎麼對起來」,位置大小與截圖照比;沒套到 = 清單過期(理由見 lib/data-table-baseline-judge.mjs parseRewrites / parseAdded)。--class-map 是同一件事的命令列舊寫法(手動比任意兩份建置時用)。
 * 生效的只有**候選這邊有、基準那一份沒有**的筆數(key + change;scripts/lib/data-table-baseline-judge.mjs activeDeclarations)——
 * 合併後基準已經含那次改動,那幾筆自動失效,不必有人記得清空;已經在上一個發布點裡的筆數可以整批移出(生效集合不變,
 * 帳本 = 那個發布點的同一個檔。2026-12-22 移出 706 筆 + 14 條替換,961 KB → 295 KB)。同一則之後再被改,另加一筆(change 不同)。
 *
 * 用法:
 *   node scripts/tools/data-table-baseline-invariant.mjs [--a=tmp/ref-storybook] [--b=storybook-static] [--set=stories,stories-lg,matrix,edit] [--shard=k/n]
 *        [--declared=<json>] [--declared-base=<git ref>] [--expect=<json>] [--class-map=<json>] [--out=tmp/datatable-baseline]
 *        [--all-stories] [--globals=<storybook globals>] [--only=<字串>] [--limit=N] [--inject-b=<css>]
 *   node scripts/tools/data-table-baseline-invariant.mjs --selftest      # 判定表(不開瀏覽器)+ 儀器對照組(候選建置,開瀏覽器)
 *   node scripts/tools/data-table-baseline-invariant.mjs --self-check    # 只跑儀器對照組
 *
 *   --a / --b    兩份 `npm run build-storybook` 的輸出目錄。基準預設 tmp/ref-storybook = 合併基底(`git merge-base HEAD origin/main`)
 *                的乾淨副本上,同一台機器、同一套指令建的那一份(CI 的參考建置步驟,與另兩個 DataTable job 逐字相同;不同機器的字型光柵不同,
 *                逐像素比沒有意義)。預設路徑時先讀它的 build-info.json:commit 不是合併基底 = INSTRUMENT-FAIL。--b 預設工作樹的 storybook-static(有新鮮度守衛:原始碼比建置新 = STALE-BUILD,缺前置)。
 *                預設路徑沒有參考建置、而且候選建自合併基底 + HEAD 就是合併基底 + 建置輸入沒有未提交的改動(夜間 gate-meta 的 lane-build lane 在 main 上)
 *                → 候選就是基準,只判「這一次生效的宣告是空的」(lib/data-table-baseline-judge.mjs resolveBaseBuild);其餘沒有參考建置 = MISSING-BUILD。
 *                基準為什麼是合併基底、不是 main 的最新一筆:PR 落後 main 時,main 後來的改動會被算成「這支 PR 改的」。
 *   --set        要比哪幾組(預設四組都比):
 *                  stories     兩份建置都有、而且畫得出表格的範例(標準密度)。候選 = 範例檔原文提到表格的 + apps/ 底下的;
 *                              DataTable 自己的範例與讀列高 token 的幾則(欄寬把手、密度、uiSize)就算當下沒畫出表格也比。
 *                              --all-stories = 不用候選條件,每一則都開來看有沒有表格(約 1,250 則,慢,但不會漏)。
 *                  stories-lg  DataTable 自己的範例 × 寬鬆密度(globals=density:lg)。
 *                  matrix      第一行夾具(展示「first-line-matrix」,test-only)的 52 組:sm / md / lg × 固定 / 自動 × 標準 / 寬鬆 ×
 *                              註冊欄型 14、自訂格 20、公開寫法 7,另加巢狀列、釘選、錯誤訊息、就地編輯、試算表、單選、拖曳、空的多行格。
 *                  edit        同一個夾具 63 組:真的點第一列那一格進編輯、把滑鼠移開(不讓頭像的人員名片在截圖前冒出來),再比。
 *   --declared   宣告清單檔(預設 scripts/data/data-table-baseline-declared.json);--declared-base = 拿哪一個 commit 的同一個檔當「已經生效過的」
 *                (預設合併基底;同一個檔 = 跟著改名走,lib/git-path-at-rev.mjs;該 commit 確定沒有這個檔 = 清單全部生效,讀不到 = 儀器失效)。
 *   --expect     舊用法:直接給「這一次預期會變」的清單 { "changed": ["<鍵>", …] },不取差(手動比兩份任意建置時用)。
 *                沒宣告卻變了 → 紅;宣告了卻沒變 → 紅(清單過期);全範圍跑時宣告的鍵不在比對範圍 → 紅(打錯字或範例已刪)。
 *   --require-evidence   每個預期改變的鍵都要有已檢視的 evidence。舊清單預設只驗鍵名，摘要另列。
 *                用不同輸出目錄保存已審閱的 changed.json，再由 --expect 指回。或把對應鍵的 evidence 放入既有宣告。
 *                參考建置或環境不同，量測不可比時回 2。相同參考下候選再次改動回 1。不會自動核准任何差異。
 *   --class-map  預期的機械式 class 替換:[["<正規式>", "<替換>"], …],比 class 前先套在候選那一邊
 *                (例:第一步把列高 class 從 h-table-row-md 換成讀變數的寫法,畫面不變,不該算差異)。
 *   --out        輸出目錄(預設 tmp/datatable-baseline;CI 上傳成產物):result.jsonl(每則一行)、changed.json(有變的鍵與 measured,可直接抄進宣告清單)、
 *                shots/(有變的每一則各存基準 / 候選兩張整頁截圖)。
 *   --globals    stories 那一組要帶的 Storybook globals(例:theme:dark);不給 = 預設主題、標準密度。
 *   --only       只比鍵裡含這個字串的項目(鍵 = 「<組>|<範例 id 或夾具標籤>」);--limit = 只比前 N 項。兩者都是縮小範圍用,正式結論要全跑。
 *   --inject-b   只在候選那一邊注入一段 CSS 再量(對照組用)。
 *   --shard=k/n  只比計畫裡第 i 項 i % n == k 的那幾項(CI matrix;「宣告會變卻沒變」各片判自己的,「宣告的鍵不在範圍」對全部分片判)。
 *
 * 結束碼:0 = 有變的集合與宣告相符;1 = 不符(印出多變的、該變沒變的、宣告的鍵不在範圍的);2 = 儀器失效(INSTRUMENT-FAIL:開不了、
 * 量不到、計畫內的項目沒有結果、一則都沒比到)或缺前置(MISSING-BUILD / STALE-BUILD)。判定只住 lib/data-table-baseline-judge.mjs。
 *
 * 做成閘時定的兩件工程選擇(規劃檔 5.1):
 *   ① 候選條件 vs 每一則都開 —— 每支 PR 用候選條件(2026-12-01 把候選以外的 617 則每一則開過:除了當時新加的兩則,沒有一則畫出表格);
 *      之後新增的範例若不提到候選條件那些字又畫了表格就會漏 —— 守法:候選條件以外、這次 PR 新增或改過的範例檔一律併進候選
 *      (`git diff --name-only <合併基底>` 的 *.stories.tsx;新範例檔不必提到表格也會被開來看)。
 *      2026-12-22 起先追 import(lib/story-import-reach.mjs):候選與合併基底**兩邊**都載入不到畫表格的那支程式的不開 —— 載入不到就畫不出表格;
 *      只看候選會漏掉「這次把表格拿掉」的範例。追不出來的照舊打開。這條之前 168 那次改 234 個範例檔,多開 688 則,逐則開過 0 則有表格。
 *   ② 基準建置從哪來 —— 合併基底現建(同一個 job、同一台機器),不存成產物:存下來的建置跟 runner 映像的字型一起過期,逐像素比會假紅。
 *
 * 量法的邊界(照實寫):
 *   - 每則範例只量「載入後靜止」的那一格畫面(edit 組多一個點擊)。要互動才出現的表格(點了才開的對話框)不在這支的範圍。
 *   - 幾何簽章在「無限動畫停在第 0 毫秒」之後才取(lib/launch-browser.mjs prepareStableScreenshot),轉圈圖示不會造成假差異。
 *   - 像素比對是逐位元組;遠端示範圖由 lib/launch-browser.mjs 的 openStory 換成固定圖樣,不受網路影響。
 *   - 深色主題沒有另外比(列高、對齊不分主題);要比就加 --globals。
 */
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { appendFileSync, createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, extname, join, normalize, resolve } from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { closeBrowserBetweenRounds, INSTRUMENT_FAIL_MARKER, MISSING_BUILD_MARKER, launchBrowser, openStory, prepareStableScreenshot, requireFreshStorybookBuild, untilSettled } from '../lib/launch-browser.mjs'
import { installShiftedDate } from '../lib/shifted-date.mjs'
import { activeAdded, activeDeclarations, activeRewrites, activeUnwrapped, judgeBaselineRun, parseAdded, parseDeclarations, readExpectedChanges, parseRewrites, parseUnwrapped, measuredOf, resolveBaseBuild } from '../lib/data-table-baseline-judge.mjs'
import { printSelftestLine } from '../lib/gate-selftest-meta.mjs'
import { inGitHubActions } from '../lib/visual-audit-annotations.mjs'
import { splitNulPaths } from '../lib/git-nul-paths.mjs'
import { readFileAtRev } from '../lib/git-path-at-rev.mjs'
import { createImportReach } from '../lib/story-import-reach.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const require = createRequire(join(ROOT, 'package.json'))
const { PNG } = require('pngjs')

const arg = (name, dflt = null) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : (process.argv.includes(`--${name}`) ? true : dflt)
}
const SELFTEST = arg('selftest') === true
const SELF_CHECK = arg('self-check') === true || SELFTEST
const B_DEFAULT = !arg('b')
const B = resolve(arg('b') ?? join(ROOT, 'storybook-static'))
// 儀器對照組只用候選一份建置(自己比自己、注入差異);沒給 --a 時基準 = 候選
const A = resolve(arg('a') ?? (SELF_CHECK ? B : join(ROOT, 'tmp', 'ref-storybook')))
const SETS = String(arg('set') ?? 'stories,stories-lg,matrix,edit').split(',').map((s) => s.trim()).filter(Boolean)
const OUT = resolve(arg('out') ?? join(ROOT, 'tmp', 'datatable-baseline'))
const ONLY = arg('only')
const LIMIT = arg('limit') ? Number(arg('limit')) : Infinity
const ALL_STORIES = arg('all-stories') === true
const GLOBALS = arg('globals')
const INJECT_B = typeof arg('inject-b') === 'string' ? arg('inject-b') : null
const CLASS_MAP = (arg('class-map') ? JSON.parse(readFileSync(resolve(arg('class-map')), 'utf8')) : []).map(([re, to]) => [new RegExp(re, 'g'), to])
// 比屬性前套在候選那一邊的替換:命令列 --class-map(不計次數)+ 宣告清單裡生效的 rewrites(計次數,一次都沒套到 = 過期;loadDeclared 之後補進來)
const REWRITES = { class: CLASS_MAP.map(([re, to]) => ({ re, to, id: null, hits: 0 })), style: [] }
/** 原封不動搬到爸爸身上的那幾段(rewrites 的 moved):比之前在基準那一邊照搬 */
const MOVES = { class: [], style: [] }
/** 候選新加的裝飾元素(added):對位置之前先略過 */
let ADDED = []
/** 候選拿掉的空外層(unwrapped):基準那一邊先拿掉那一層,它的 style 接到裡面那一個的前面 */
let UNWRAPPED = []
const DECLARED_FILE = 'scripts/data/data-table-baseline-declared.json'
const evidenceOption = arg('require-evidence')
if (evidenceOption !== null && evidenceOption !== true) {
  console.error('✗ INSTRUMENT-FAIL:--require-evidence 是開關，請直接傳入，不可附加值')
  process.exit(2)
}
const REQUIRE_EVIDENCE = evidenceOption === true
const FULL_SCOPE = !ONLY && !Number.isFinite(LIMIT) && !arg('set')
// --shard=k/n:計畫裡第 i 項歸 i % n == k 那一片(輪流分,四組的慢項平均攤開);CI 的 matrix 剛好是 0/n … (n−1)/n。
// 儀器對照組(--selftest 的瀏覽器段)只在第 0 片跑,判定表每片都跑(不開瀏覽器、零點幾秒)。
const SHARD = (() => {
  const raw = arg('shard')
  if (raw == null) return null
  const m = /^(\d+)\/(\d+)$/.exec(String(raw))
  if (!m || Number(m[2]) < 1 || Number(m[1]) >= Number(m[2])) { console.error(`✗ --shard 要寫成 k/n(0 ≤ k < n),收到「${raw}」`); process.exit(2) }
  return { k: Number(m[1]), n: Number(m[2]) }
})()

const fail = (code, message) => { console.error(message); process.exit(code) }
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
/** 合併基底(HEAD 與 origin/main);拿不到 = 儀器失效(沒有基準就沒有「這次改了什麼」) */
function mergeBase() {
  try { return git('merge-base', 'HEAD', 'origin/main') } catch (error) {
    return fail(2, `✗ ${INSTRUMENT_FAIL_MARKER}:算不出合併基底(git merge-base HEAD origin/main:${String(error?.stderr ?? error?.message ?? error).trim().slice(0, 200)})—— CI 要 fetch-depth: 0`)
  }
}

/** 這一次生效的宣告(鍵 → 宣告)與寫法替換 —— 只有正式比時才算(selftest 不讀 git) */
function loadDeclared() {
  if (arg('expect')) {
    try {
      const doc = JSON.parse(readFileSync(resolve(arg('expect')), 'utf8'))
      return { declared: readExpectedChanges(doc), rewrites: [], added: [], unwrapped: [] }
    } catch (error) { return fail(2, `✗ ${INSTRUMENT_FAIL_MARKER}: --expect ${error.message}`) }
  }
  const file = resolve(arg('declared') ?? join(ROOT, DECLARED_FILE))
  let candidate; let candidateRewrites; let candidateAdded; let candidateUnwrapped
  try { const doc = JSON.parse(readFileSync(file, 'utf8')); candidate = parseDeclarations(doc, file); candidateRewrites = parseRewrites(doc, file); candidateAdded = parseAdded(doc, file); candidateUnwrapped = parseUnwrapped(doc, file) } catch (error) { return fail(2, `✗ ${INSTRUMENT_FAIL_MARKER}:宣告清單讀不懂 —— ${error.message}`) }
  const baseRef = arg('declared-base') ?? mergeBase()
  // 基準那一份跟著改名走(lib/git-path-at-rev.mjs):BL-315 把清單從 scripts/ 搬進 scripts/data/,合併基底還在舊路徑 ——
  // 用新路徑讀不到就當「基準沒有這個檔 = 全部生效」,兩筆舊宣告同時生效、六片全紅(M37:搬走了 ≠ 新增)。
  // 只有確定「那時候真的沒有這個檔」才是 null(= 全部生效);其餘讀不到 = 儀器失效,不當成沒有。
  let baseShown = null
  try { baseShown = readFileAtRev(baseRef, DECLARED_FILE, { root: ROOT }) } catch (error) { return fail(2, `✗ ${INSTRUMENT_FAIL_MARKER}:讀不到 ${baseRef} 那一份宣告清單 —— ${error.message}`) }
  const baseLabel = baseShown ? `${baseRef}:${baseShown.path}` : null
  let base = null; let baseRewrites = null; let baseAdded = null; let baseUnwrapped = null
  try { if (baseShown) { const doc = JSON.parse(baseShown.text); base = parseDeclarations(doc, baseLabel); baseRewrites = parseRewrites(doc, baseLabel); baseAdded = parseAdded(doc, baseLabel); baseUnwrapped = parseUnwrapped(doc, baseLabel) } } catch (error) { return fail(2, `✗ ${INSTRUMENT_FAIL_MARKER}:基準那一份宣告清單讀不懂 —— ${error.message}`) }
  try { return { declared: activeDeclarations(candidate, base), rewrites: activeRewrites(candidateRewrites, baseRewrites), added: activeAdded(candidateAdded, baseAdded), unwrapped: activeUnwrapped(candidateUnwrapped, baseUnwrapped) } } catch (error) { return fail(1, `✗ ${error.message}`) }
}
function changedStoryFiles() {
  try { return new Set(splitNulPaths(git('diff', '--name-only', '-z', mergeBase(), '--', '*.stories.tsx')).map((p) => `./${p}`)) } catch { return new Set() }
}
/** 畫表格的程式 = 在 JSX 上寫 data-data-table-outer 的 .tsx(下面數表格認的就是這個記號;不寫死檔名,搬家、改名跟著走) */
const drawsTable = (path, text) => /\.tsx$/.test(path) && !/\.stories\.tsx$/.test(path) && /^\s*data-data-table-outer\b/m.test(text)
/** 候選(工作樹)與合併基底兩棵樹各一支「範例檔載不載入得到表格」 */
function tableReach() {
  const base = mergeBase()
  const listed = (out) => new Set(out.split('\0').filter(Boolean))
  const at = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] })
  const baseFiles = listed(at('ls-tree', '-r', '-z', '--name-only', base))
  const work = { has: (p) => { try { return statSync(join(ROOT, p)).isFile() } catch { return false } }, read: (p) => readFileSync(join(ROOT, p), 'utf8') }
  const old = { has: (p) => baseFiles.has(p), read: (p) => at('show', `${base}:${p}`) }
  // 記號不見了 = 每一則都判成碰不到、悄悄少開 → 儀器失效
  const marked = at('grep', '-l', '-E', '^\\s*data-data-table-outer\\b', '--', '*.tsx').split('\n').filter((p) => p && !/\.stories\.tsx$/.test(p))
  if (!marked.length) fail(2, `✗ ${INSTRUMENT_FAIL_MARKER}:原始碼裡找不到畫 data-data-table-outer 的程式 —— 判不出哪些範例碰得到表格`)
  return { candidate: createImportReach(work, drawsTable), base: createImportReach(old, drawsTable) }
}

// ── --selftest 第一段:判定表(不開瀏覽器;judge / 宣告清單的取差 / 清單檔的形狀)──────────────────────────────
if (SELFTEST) {
  const D = (key, change = 'BL-168 (1)', reason = '有分隔線的每一列矮 1px') => ({ key, change, reason })
  const W = (change = 'BL-168 (1)') => ({ attr: 'style', pattern: 'padding-top: x;', replacement: 'padding-block: x;', change, reason: '寫法換了、畫面不變' })
  const V = () => ({ attr: 'style', pattern: '^max-height: [^;]+;', replacement: '', moved: 'to-parent', change: 'BL-1237', reason: '上限搬到外面那一層' })
  const N = (change = 'BL-1209') => ({ selector: '[data-x]', change, reason: '新加的裝飾,不佔位' })
  const U = (change = 'BL-1418') => ({ child: '[data-x]', wrapper: '^w-full$', change, reason: '少一層空外層' })
  const R = (key, status) => ({ key, status })
  const evidence = { base: '1'.repeat(64), candidate: '2'.repeat(64) }
  const expected = { changed: ['s|a'], evidence: { 's|a': evidence } }
  const verified = { planned: ['s|a'], declared: readExpectedChanges(expected), fullScope: true }
  const reading = pair => [{ ...R('s|a', 'changed'), evidence: pair }]
  const cases = [
    ['同鍵同證據', { ...verified, results: reading(evidence) }, 0, [0, 0, 0]],
    ['同鍵再變', { ...verified, results: reading({ ...evidence, candidate: '3'.repeat(64) }) }, 1, [0, 0, 0]],
    ['基準不同', { ...verified, results: reading({ ...evidence, base: '3'.repeat(64) }) }, 2, [0, 0, 0]],
    ['只有舊鍵名，要求證據', { ...verified, declared: new Set(['s|a']), results: reading(evidence), requireEvidence: true }, 2, [0, 0, 0]],
    ['缺少對應結果', { ...verified, results: reading(undefined) }, 2, [0, 0, 0]],
    ['結果重複', { ...verified, results: [...reading(evidence), ...reading(evidence)] }, 2, [0, 0, 0]],
    // [名字, judge 的輸入, 期望結束碼, 期望 unexpected / stale / outOfScope 的長度]
    ['全部相同、沒有宣告 → 綠', { planned: ['s|a', 's|b'], results: [R('s|a', 'same'), R('s|b', 'same')], declared: new Set(), fullScope: true }, 0, [0, 0, 0]],
    ['沒宣告卻有變 → 紅', { planned: ['s|a', 's|b'], results: [R('s|a', 'changed'), R('s|b', 'same')], declared: new Set(), fullScope: true }, 1, [1, 0, 0]],
    ['宣告了卻沒變(清單過期)→ 紅', { planned: ['s|a', 's|b'], results: [R('s|a', 'same'), R('s|b', 'same')], declared: new Set(['s|a']), fullScope: true }, 1, [0, 1, 0]],
    ['宣告了、也真的變了 → 綠', { planned: ['s|a', 's|b'], results: [R('s|a', 'changed'), R('s|b', 'same')], declared: new Set(['s|a']), fullScope: true }, 0, [0, 0, 0]],
    ['有一則量不到 → 儀器失效', { planned: ['s|a', 's|b'], results: [R('s|a', 'same'), R('s|b', 'error')], declared: new Set(), fullScope: true }, 2, [0, 0, 0]],
    ['有變 + 量不到 → 儀器失效優先', { planned: ['s|a', 's|b'], results: [R('s|a', 'changed'), R('s|b', 'error')], declared: new Set(), fullScope: true }, 2, [1, 0, 0]],
    ['全部沒有表格(一則都沒比到)→ 儀器失效', { planned: ['s|a'], results: [R('s|a', 'no-table')], declared: new Set(), fullScope: true }, 2, [0, 0, 0]],
    ['計畫內的項目沒有結果 → 儀器失效', { planned: ['s|a', 's|b'], results: [R('s|a', 'same')], declared: new Set(), fullScope: true }, 2, [0, 0, 0]],
    ['全範圍跑、宣告的鍵不在範圍(打錯字)→ 紅', { planned: ['s|a'], results: [R('s|a', 'same')], declared: new Set(['s|typo']), fullScope: true }, 1, [0, 0, 1]],
    ['縮小範圍跑、範圍外的宣告不判 → 綠', { planned: ['s|a'], results: [R('s|a', 'same')], declared: new Set(['s|elsewhere']), fullScope: false }, 0, [0, 0, 0]],
    ['宣告用 Map(正式路徑)也一樣判 → 紅', { planned: ['s|a'], results: [R('s|a', 'same')], declared: new Map([['s|a', D('s|a')]]), fullScope: true }, 1, [0, 1, 0]],
    ['分片:宣告的鍵在別一片 → 這一片不判它沒變、也不算不在範圍 → 綠', { planned: ['s|a'], universe: ['s|a', 's|b'], results: [R('s|a', 'same')], declared: new Set(['s|b']), fullScope: true }, 0, [0, 0, 0]],
    ['分片:宣告的鍵哪一片都沒有 → 紅', { planned: ['s|a'], universe: ['s|a', 's|b'], results: [R('s|a', 'same')], declared: new Set(['s|c']), fullScope: true }, 1, [0, 0, 1]],
  ]
  let bad = 0
  for (const [name, input, code, [u, st, o]] of cases) {
    const got = judgeBaselineRun(input)
    const ok = got.code === code && got.unexpected.length === u && got.stale.length === st && got.outOfScope.length === o
    if (!ok) { bad += 1; console.error(`✗ 判定表「${name}」:期望 ${code} / ${u} / ${st} / ${o},得到 ${got.code} / ${got.unexpected.length} / ${got.stale.length} / ${got.outOfScope.length}(${got.reason})`) }
  }
  const act = (cand, base) => { try { return [...activeDeclarations(cand, base).keys()].sort().join(',') } catch (error) { return `例外:${error.message}` } }
  const throwsOf = (fn) => { try { fn(); return false } catch { return true } }
  const declCases = [
    ['保留證據', parseDeclarations({ schemaVersion: 1, entries: [{ ...D('s|a'), evidence }] }, 't')[0].evidence === evidence],
    ['不接受缺少候選的證據', throwsOf(() => readExpectedChanges({ ...expected, evidence: { 's|a': { base: evidence.base } } }))],
    ['不能用別鍵的證據', throwsOf(() => readExpectedChanges({ ...expected, changed: ['s|b'] }))],
    ['舊鍵名清單仍可讀', readExpectedChanges({ changed: ['s|a'] }).has('s|a')],
    ['舊清單重複鍵', throwsOf(() => readExpectedChanges({ changed: ['s|a', 's|a'] }))],
    ['基準沒有清單檔 → 全部生效', act([D('s|a'), D('s|b')], null) === 's|a,s|b'],
    ['基準已有同一筆(上一次發版宣告過)→ 不生效', act([D('s|a'), D('s|b', 'BL-201')], [D('s|a')]) === 's|b'],
    ['同一則換一件改動(change 不同)→ 生效', act([D('s|a'), D('s|a', 'BL-168 (2)')], [D('s|a')]) === 's|a'],
    ['同一則這次生效兩筆 → 丟例外', throwsOf(() => activeDeclarations([D('s|a'), D('s|a', 'BL-168 (2)')], null))],
    ['清單檔多一個欄位 → 丟例外', throwsOf(() => parseDeclarations({ schemaVersion: 1, entries: [{ ...D('s|a'), extra: 'x' }] }, 't'))],
    ['記的數字讀得到;少一欄、負數、像素寫成數目 → 丟例外', parseDeclarations({ schemaVersion: 1, entries: [{ ...D('s|a'), measured: measuredOf({ elements: 9, geoDiff: 1, classDiff: 2, styleDiff: 0, pixelDiff: 5, pixelBox: [1, 2, 3, 4] }) }] }, 't')[0].measured.pixels.within.join() === '1,2,3,4'
      && [{ geo: undefined }, { geo: -1 }, { pixels: 5 }, { pixels: { within: [1, 2, 3] } }].every((m) => throwsOf(() => parseDeclarations({ schemaVersion: 1, entries: [{ ...D('s|a'), measured: JSON.parse(JSON.stringify({ elements: '9', geo: 1, class: 2, style: 0, pixels: 0, ...m })) }] }, 't')))],
    ['清單檔理由空白 → 丟例外', throwsOf(() => parseDeclarations({ schemaVersion: 1, entries: [D('s|a', 'BL-168 (1)', ' ')] }, 't'))],
    ['清單檔沒有 schemaVersion → 丟例外', throwsOf(() => parseDeclarations({ entries: [] }, 't'))],
    ['repo 裡的清單檔讀得懂', !throwsOf(() => { const doc = JSON.parse(readFileSync(join(ROOT, DECLARED_FILE), 'utf8')); parseDeclarations(doc, DECLARED_FILE); parseRewrites(doc, DECLARED_FILE); parseAdded(doc, DECLARED_FILE); parseUnwrapped(doc, DECLARED_FILE) })],
    // 寫法替換(rewrites)
    ['替換的 attr 不是 class / style → 丟例外', throwsOf(() => parseRewrites({ rewrites: [{ ...W(), attr: 'id' }] }, 't'))],
    ['替換的正規式寫錯 → 丟例外', throwsOf(() => parseRewrites({ rewrites: [{ ...W(), pattern: '(' }] }, 't'))],
    ['替換多一個欄位 → 丟例外', throwsOf(() => parseRewrites({ rewrites: [{ ...W(), extra: 'x' }] }, 't'))],
    ['沒有 rewrites → 空', parseRewrites({ schemaVersion: 1, entries: [] }, 't').length === 0],
    ['基準已有同一條替換 → 不生效;換一件改動 → 生效', activeRewrites([W(), W('BL-201')], [W()]).map((r) => r.change).join() === 'BL-201'],
    ['搬到爸爸身上的那一種讀得到;跟沒寫 moved 的同一條不算同一條', activeRewrites(parseRewrites({ rewrites: [V()] }, 't'), [{ ...V(), moved: undefined }])[0]?.moved === 'to-parent'],
    ['moved 寫別的、pattern 沒從頭認起、replacement 有字 → 丟例外', [{ moved: 'to-child' }, { pattern: 'max-height: [^;]+;' }, { replacement: 'x' }].every((bad) => throwsOf(() => parseRewrites({ rewrites: [{ ...V(), ...bad }] }, 't')))],
    // 新加的裝飾元素(added)
    ['沒有 added → 空', parseAdded({ schemaVersion: 1, entries: [] }, 't').length === 0],
    ['新元素只認一個 data 屬性、或 [aria-hidden] 加一個 class:寫 div、*、只寫 class → 丟例外', ['div', '*', '[data-a] *', '.x', '[aria-hidden]', '[aria-hidden].x *', "[aria-hidden].x[data-a='']", "[aria-hidden].x[data-a='b'] *", "[aria-hidden].x[id='b']", "[data-a='b']"].every((selector) => throwsOf(() => parseAdded({ added: [{ ...N(), selector }] }, 't')))],
    ['class 後面可以再指名一個 data 值(同一個爸爸底下有好幾個,一條認一個)', parseAdded({ added: [{ ...N(), selector: "[aria-hidden].x[data-a='b']" }] }, 't').length === 1],
    ['新元素少理由 → 丟例外', throwsOf(() => parseAdded({ added: [{ ...N(), reason: ' ' }] }, 't'))],
    ['基準已有同一種新元素 → 不生效;換一件改動 → 生效', activeAdded([N(), N('BL-201')], [N()]).map((a) => a.change).join() === 'BL-201'],
    // 拿掉的空外層(unwrapped)
    ['沒有 unwrapped → 空', parseUnwrapped({ schemaVersion: 1, entries: [] }, 't').length === 0],
    ['拿掉的外層:裡面那一個不是一個 data 屬性、class 沒認整串、正規式寫錯、少理由 → 丟例外', [{ child: 'div' }, { child: '[data-a] *' }, { wrapper: 'w-full' }, { wrapper: '^w-full' }, { wrapper: '^($' }, { reason: ' ' }].every((bad) => throwsOf(() => parseUnwrapped({ unwrapped: [{ ...U(), ...bad }] }, 't')))],
    ['基準已有同一種拿掉的外層 → 不生效;換一件改動 → 生效', activeUnwrapped([U(), U('BL-201')], [U()]).map((u) => u.change).join() === 'BL-201'],
  ]
  // 寫法替換寫的那一則(seenIn);這一片 = s|a,全部 = s|a + s|b
  const seen = (seenIn, applied = [], fullScope = true, more = {}) => ({ planned: ['s|a'], universe: ['s|a', 's|b'], results: [{ ...R('s|a', 'same'), applied }], declared: new Set(), fullScope, rewrites: [{ id: 'w', seenIn, seenOn: 'ci' in more ? 'ci' : undefined }], ...more })
  // 宣告記的數字(measured)跟量到的;像素 = 0 或變的那一塊
  const Q = { elements: '9', geo: 1, class: 2, style: 0, pixels: { within: [10, 10, 20, 20] } }
  const quantity = (measured, got) => ({ planned: ['s|a'], results: [{ ...R('s|a', 'changed'), measured: { ...Q, ...got } }], declared: new Map([['s|a', { ...D('s|a'), ...(measured ? { measured: { ...Q, ...measured } } : {}) }]]), fullScope: true })
  const rewriteCases = [
    ['寫明的那一則套到了 → 綠', seen('s|a', ['w']), 0],
    ['寫明的那一則沒套到(分片跑也判得出)→ 紅', seen('s|a', ['別條']), 1],
    ['寫明的那一則在別片 → 這一片不判 → 綠', seen('s|b'), 0],
    ['寫明的那一則哪一片都沒有 → 紅', seen('s|c'), 1],
    ['沒寫是哪一則 → 紅', seen(undefined, ['w']), 1],
    ['要 CI 的字型才套得到、在 CI 上沒套到 → 紅', seen('s|a', [], true, { ci: true }), 1],
    ['要 CI 的字型才套得到、在別台沒套到 → 綠', seen('s|a', [], true, { ci: false }), 0],
    ['要 CI 的字型才套得到、寫的那一則哪一片都沒有 → 在別台也紅', seen('s|c', [], true, { ci: false }), 1],
    ['縮小範圍跑、寫明的那一則不在裡面 → 不判 → 綠', seen('s|b', [], false), 0],
    ['宣告過、數字相同、像素在那一塊以內 → 綠', quantity({}, { pixels: { within: [11, 10, 20, 19] } }), 0],
    ['宣告過、沒記數字 → 紅', quantity(null, {}), 1],
    ...['geo', 'class', 'style'].map((k) => [`宣告過、${k} 多一筆 → 紅`, quantity({}, { [k]: Q[k] + 1 }), 1]),
    ['宣告過、元素多一個 → 紅', quantity({}, { elements: '9 → 10' }), 1],
    ...[0, 1, 2, 3].map((i) => [`宣告過、像素變到那一塊外面(第 ${i + 1} 邊)→ 紅`, quantity({}, { pixels: { within: Q.pixels.within.map((v, j) => (j === i ? v + (i < 2 ? -1 : 1) : v)) } }), 1]),
    ['宣告過、記 0 像素卻變了 → 紅', quantity({ pixels: 0 }, {}), 1],
    ['宣告過、記一塊卻一個像素都沒變 → 紅', quantity({}, { pixels: 0 }), 1],
    ['宣告過、截圖變成別的大小 → 紅', quantity({ pixels: { size: '1x1 → 1x2' } }, { pixels: { size: '1x1 → 1x3' } }), 1],
  ]
  // 基準從哪來(resolveBaseBuild;規格核對必修 M1):只有「候選建自合併基底 + HEAD 就是合併基底 + 建置輸入乾淨」才拿候選當基準
  const MB = 'a'.repeat(40); const OTHER = 'b'.repeat(40)
  const baseCases = [
    ['參考建置在 → 用它', { refPresent: true, candidateCommit: OTHER, head: OTHER, mergeBase: MB, inputsClean: false }, 'ref'],
    ['沒有參考建置、候選建自合併基底、HEAD = 合併基底、乾淨 → 候選就是基準', { refPresent: false, candidateCommit: MB, head: MB, mergeBase: MB, inputsClean: true }, 'candidate-is-base'],
    ['沒有參考建置、HEAD 有合併基底之後的提交(PR / 分支)→ 缺前置', { refPresent: false, candidateCommit: MB, head: OTHER, mergeBase: MB, inputsClean: true }, 'missing'],
    ['沒有參考建置、候選建自別的 commit → 缺前置', { refPresent: false, candidateCommit: OTHER, head: MB, mergeBase: MB, inputsClean: true }, 'missing'],
    ['沒有參考建置、候選讀不到 commit → 缺前置', { refPresent: false, candidateCommit: null, head: MB, mergeBase: MB, inputsClean: true }, 'missing'],
    ['沒有參考建置、建置輸入有未提交的改動 → 缺前置', { refPresent: false, candidateCommit: MB, head: MB, mergeBase: MB, inputsClean: false }, 'missing'],
  ]
  for (const [name, input, kind] of baseCases) {
    const got = resolveBaseBuild(input).kind
    if (got !== kind) { bad += 1; console.error(`✗ 基準從哪來「${name}」:期望 ${kind},得到 ${got}`) }
  }
  for (const [name, input, code] of rewriteCases) {
    const got = judgeBaselineRun(input)
    if (got.code !== code) { bad += 1; console.error(`✗ 寫法替換與宣告的數字「${name}」:期望 ${code},得到 ${got.code}(${got.reason})`) }
  }
  // 範例載不載入得到表格(lib/story-import-reach.mjs):碰得到的一定要開;只有整條 import 追得完、都碰不到才不開
  const D_ = 'packages/design-system/src'
  const treeOf = (files) => ({ has: (p) => Object.hasOwn(files, p), read: (p) => files[p] })
  const shared = {
    [`${D_}/table.tsx`]: 'export const T = () => <div\n  data-data-table-outer\n/>', [`${D_}/button.tsx`]: "import * as React from 'react'\nexport const B = 1",
    [`${D_}/helper.tsx`]: "export { T } from './table'", [`${D_}/index.ts`]: "export * from './helper'", [`${D_}/look.ts`]: "document.querySelector('[data-data-table-outer]')",
  }
  const reachCases = [
    ['直接用到表格 → 開', "import { T } from './table'", true],
    ['隔兩層才用到(新範例間接用到)→ 開', "import { T } from '@/design-system/index'", true],
    ['動態載入表格 → 開', "const T = lazy(() => import('./table'))", true],
    ['載入的檔名是變數 → 追不出來,照舊開', 'const T = lazy(() => import(name))', true],
    ['import.meta.glob → 照舊開', "const all = import.meta.glob('./*.tsx')", true],
    ['解析不到檔 → 照舊開', "import { X } from './gone'", true],
    ['從套件名稱引用 DS → 照舊開', "import { DataTable } from '@qijenchen/design-system'", true],
    ['只用按鈕 → 不開', "import { B } from './button'", false],
    ['註解裡提到 import(變數)、只查詢表格記號的工具 → 不開', "// 例:import(name)\nimport './look'\nimport { B } from '@/design-system/button'", false],
  ]
  for (const [name, text, want] of reachCases) {
    const got = createImportReach(treeOf({ ...shared, [`${D_}/x.stories.tsx`]: text }), drawsTable)(`./${D_}/x.stories.tsx`)
    if (got.reaches !== want) { bad += 1; console.error(`✗ 載不載入得到表格「${name}」:期望 ${want},得到 ${got.reaches}(${got.why})`) }
  }
  for (const [name, ok] of declCases) if (!ok) { bad += 1; console.error(`✗ 宣告清單「${name}」不成立`) }
  if (bad) { console.error(`✗ 判定表 ${bad} 格不成立 —— 這支閘的結束碼不能當證據`); process.exit(1) }
  printSelftestLine(`✓ 判定表 ${cases.length} 格 + 宣告清單 ${declCases.length} 格 + 寫法替換與宣告的數字 ${rewriteCases.length} 格 + 基準從哪來 ${baseCases.length} 格 + 載不載入得到表格 ${reachCases.length} 格成立`)
}

if (B_DEFAULT) requireFreshStorybookBuild(B, ['packages/design-system/src', 'apps'])
// 基準從哪來(lib/data-table-baseline-judge.mjs resolveBaseBuild;2026-12-04 規格核對必修 M1):預設路徑沒有參考建置時,
// 只有「候選建自合併基底、HEAD 就是合併基底、建置輸入沒有未提交的改動」才把候選當基準(夜間 gate-meta lane 在 main 上只建一份);
// 其餘一律 MISSING-BUILD(PR / 分支上沒有參考建置 = 缺前置)。--b 是別的目錄時不適用(新鮮度守衛只看預設的 storybook-static)。
const buildInputsDirty = () => {
  try { return git('status', '--porcelain', '--untracked-files=all', '--', 'packages', 'apps', '.storybook').split('\n').filter(Boolean) } catch (error) { return [`(git status 失敗:${String(error?.message ?? error).slice(0, 120)})`] }
}
let BASE_IS_CANDIDATE = false
if (!SELF_CHECK && !arg('a') && !existsSync(join(A, 'index.json'))) {
  let candidateCommit = null
  try { candidateCommit = JSON.parse(readFileSync(join(B, 'build-info.json'), 'utf8')).commit ?? null } catch { candidateCommit = null }
  const dirty = B_DEFAULT ? buildInputsDirty() : ['(--b 不是預設的 storybook-static,沒有新鮮度守衛)']
  const base = resolveBaseBuild({ refPresent: false, candidateCommit, head: git('rev-parse', 'HEAD'), mergeBase: mergeBase(), inputsClean: dirty.length === 0 })
  if (base.kind !== 'candidate-is-base') fail(2, `✗ ${MISSING_BUILD_MARKER}:基準建置 ${A} 不存在(${base.reason}${dirty.length ? `;未提交:${dirty.slice(0, 3).join(' / ')}` : ''})—— 在合併基底的乾淨副本上 npm ci && npm run build:lib && npm run build-storybook,輸出放這裡(或 --a=)。缺前置,不是產品裁決`)
  BASE_IS_CANDIDATE = true
  console.log(`基準 = 候選這一份建置:${base.reason}`)
}
if (!SELF_CHECK && arg('a') && !existsSync(join(A, 'index.json'))) fail(2, `✗ ${MISSING_BUILD_MARKER}:基準建置 ${A} 不存在 —— 在合併基底的乾淨副本上 npm ci && npm run build:lib && npm run build-storybook,輸出放這裡(或 --a=)。缺前置,不是產品裁決`)
for (const [name, dir] of [['--a', A], ['--b', B]]) {
  if ((SELF_CHECK || BASE_IS_CANDIDATE) && name === '--a') continue
  if (!existsSync(join(dir, 'index.json')) || !existsSync(join(dir, 'iframe.html'))) fail(2, `✗ ${INSTRUMENT_FAIL_MARKER}:${name} ${dir} 不是一份完整的 Storybook 建置(缺 index.json / iframe.html)`)
}
// 候選就是基準:畫面有變的集合依定義是空的 —— 唯一要判的是「這一次生效的宣告也是空的」(宣告了卻沒變 = 清單過期)。
// 同一份建置自己比 770 則不增加證據;儀器量不量得到差別由 --selftest 的對照組判。
if (BASE_IS_CANDIDATE) {
  const { declared: d0, rewrites: w0, added: n0 } = loadDeclared()
  if (d0.size || w0.length || n0.length) fail(1, `✗ 候選就是合併基底,畫面不可能有變,但這一次生效的宣告有 ${d0.size} 則、寫法替換 ${w0.length} 條、新元素 ${n0.length} 種(清單過期):\n   ${[...(d0 instanceof Map ? d0.keys() : d0)].slice(0, 10).join('\n   ')}`)
  console.log('✅ 候選就是合併基底:沒有改動可比,這一次生效的宣告 0 則、寫法替換 0 條')
  process.exit(0)
}
// 預設基準(CI 的參考建置)必須真的是合併基底建的:讀它的 build-info.json(建置時寫下的 commit)直接比,不拿「目錄名叫 ref」代替(M37)。
// CI 的 pull_request 簽出是合併提交,參考建置那一步建 origin/main = 合併提交的第一個父 = 合併基底;push 到 main 時兩者同一個 commit。
if (!SELF_CHECK && !arg('a')) {
  let built = null
  try { built = JSON.parse(readFileSync(join(A, 'build-info.json'), 'utf8')).commit } catch { built = null }
  const want = mergeBase()
  if (built !== want) fail(2, `✗ ${INSTRUMENT_FAIL_MARKER}:基準建置 ${A} 的 build-info.json commit = ${built ?? '(讀不到)'},不是合併基底 ${want} —— 比出來的差異會混進別的改動`)
}
const KNOWN_SETS = ['stories', 'stories-lg', 'matrix', 'edit']
for (const s of SETS) if (!KNOWN_SETS.includes(s)) fail(2, `✗ --set 不認得「${s}」(可用:${KNOWN_SETS.join(', ')})`)

// ── 要比哪些 ─────────────────────────────────────────────────────────────────────────────────────────
const FIXTURE = 'design-system-components-datatable-展示--first-line-matrix'
const DATATABLE_ID = /^design-system-components-datatable-/
// 範例檔原文提到這些字 = 可能畫表格(DataTable 本體、共用示範資料、列高 / 內距變數、工具列、訂單表示範);apps/ 底下一律算
const CANDIDATE_SOURCE = /DataTable|_demo-helpers|table-cell-py|table-row-(sm|md|lg)|table-standard-row|data-toolbar|order-table/
// 沒畫出表格也要比:讀列高 token 的幾則(欄寬把手、密度、uiSize)
const FORCED_SOURCE = /resize-handle\.stories|tokens\/density\/density\.stories|tokens\/uiSize\/uiSize\.stories/

const storiesOf = (dir) => Object.values(JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8')).entries).filter((e) => e.type === 'story')
const inA = new Map(storiesOf(A).map((e) => [e.id, e]))
const inB = new Map(storiesOf(B).map((e) => [e.id, e]))
const both = [...inB.values()].filter((e) => inA.has(e.id))
const onlyA = [...inA.keys()].filter((id) => !inB.has(id))
const onlyB = [...inB.keys()].filter((id) => !inA.has(id))
const sourceText = new Map()
const sourceOf = (importPath) => {
  if (!sourceText.has(importPath)) { let text = ''; try { text = readFileSync(join(ROOT, importPath), 'utf8') } catch { /* 範例檔不在工作樹(基準才有)→ 當成沒提到 */ } sourceText.set(importPath, text) }
  return sourceText.get(importPath)
}
// 這次 PR 新增 / 改過的範例檔一律算候選(檔頭「工程選擇 ①」:新範例不提到候選字樣也會被開來看)
const CHANGED_STORIES = SELF_CHECK || arg('expect') ? new Set() : changedStoryFiles()
const reach = CHANGED_STORIES.size ? tableReach() : null
const skippedChanged = new Set()
const changedMayDrawTable = (e) => {
  if (!CHANGED_STORIES.has(e.importPath)) return false
  if (reach.candidate(e.importPath).reaches || reach.base(inA.get(e.id)?.importPath ?? e.importPath).reaches) return true
  skippedChanged.add(e.id)
  return false
}
const isCandidate = (e) => ALL_STORIES || /^\.\/apps\//.test(e.importPath) || CANDIDATE_SOURCE.test(sourceOf(e.importPath)) || FORCED_SOURCE.test(e.importPath) || changedMayDrawTable(e)
const isForced = (e) => DATATABLE_ID.test(e.id) || FORCED_SOURCE.test(e.importPath)

const TYPED = ['t_string', 't_number', 't_currency', 't_date', 't_time', 't_select', 't_selecttag', 't_multi', 't_person', 't_multiperson', 't_bool', 't_switch', 't_url', 't_title']
const CUSTOM = ['c_prim', 'c_primnum', 'c_span', 'c_flex', 'c_wsspan', 'c_itemprefix', 'c_tag', 'c_avatar', 'c_avatar32', 'c_twoline', 'c_link', 'c_linkinput', 'c_badge', 'c_progress', 'c_btnxs', 'c_btnsm', 'c_checkbox', 'c_switch', 'c_num', 'c_multiline']
const PUBLIC = ['f_assignee', 'f_avatar', 'f_tag', 'f_btn', 't_wrap', 't_multiwrap', 't_string']
function matrixCases() {
  const out = []
  for (const size of ['sm', 'md', 'lg']) for (const hug of [false, true]) for (const density of [null, 'lg']) {
    const tag = `${size}|${hug ? 'hug' : 'fixed'}|${density ?? 'md'}`
    out.push([`${tag}|typed`, { size, hug, density, cols: TYPED, rows: 'mixed', rowCount: 4, selectable: 'multi', actions: 2, width: 2500 }])
    out.push([`${tag}|custom`, { size, hug, density, cols: CUSTOM, rows: 'mixed', rowCount: 4, selectable: 'multi', actions: 2, width: 3400 }])
    out.push([`${tag}|public`, { size, hug, density, cols: PUBLIC, rows: 'mixed', rowCount: 4, selectable: 'multi', actions: 2, width: 1700 }])
  }
  const M = { size: 'md', rows: 'mixed', rowCount: 4 }
  for (const hug of [false, true]) {
    const t = hug ? 'hug' : 'fixed'
    out.push([`md|${t}|nested+select`, { ...M, hug, cols: ['t_string', 'c_span', 'f_assignee', 't_select'], nested: true, selectable: 'multi', actions: 1, width: 1400 }])
    out.push([`md|${t}|pinned`, { ...M, hug, cols: ['t_string', 't_wrap', 'c_twoline', 't_select', 't_currency', 't_person'], pinLeft: ['t_string'], pinRight: ['t_person'], selectable: 'multi', actions: 2, width: 900 }])
    out.push([`md|${t}|errors`, { ...M, hug, cols: ['t_string', 't_number', 't_select', 'c_span'], errors: true, selectable: 'multi', actions: 1 }])
    out.push([`md|${t}|editable-inline`, { ...M, hug, cols: TYPED, editable: true, inlineEdit: true, selectable: 'multi', width: 2500 }])
    out.push([`md|${t}|spreadsheet`, { ...M, hug, cols: TYPED, editable: true, inlineEdit: true, spreadsheet: true, width: 2500 }])
    out.push([`md|${t}|single-select+multi-rows`, { ...M, hug, rows: 'multi', cols: ['t_string', 't_wrap', 't_multiwrap', 'f_assignee'], selectable: 'single', actions: 3, width: 1500 }])
    out.push([`md|${t}|drag`, { ...M, hug, cols: ['t_string', 'c_span', 't_select'], drag: true, selectable: 'multi', actions: 1 }])
    out.push([`md|${t}|emptyNote`, { ...M, hug, cols: ['t_wrap', 't_string'], emptyNote: true }])
  }
  return out
}
function editCases() {
  // 網址格不在這一組:點它是開連結 / 進格內控件,不是「點格即編輯」(data-table.spec.md「Navigate-valued cell 通用類別」)
  const types = ['t_string', 't_number', 't_currency', 't_date', 't_time', 't_select', 't_selecttag', 't_multi', 't_person', 't_multiperson', 't_wrap']
  const out = []
  for (const hug of [false, true]) for (const size of ['sm', 'md', 'lg']) for (const t of types) {
    if (!hug && t === 't_wrap') continue
    out.push([`${size}|${hug ? 'hug' : 'fixed'}|${t}`, { size, hug, cols: [t, 'c_span', 't_string'], rows: 'mixed', rowCount: 3, editable: true, inlineEdit: true, width: 900 },
      `[data-first-line-fixture] [role="row"][data-row-index="0"] [data-column-id="${t}"]`])
  }
  return out
}

/** @returns {{ key: string, set: string, storyId: string, cfg?: object, click?: string, globals?: string, forced: boolean }[]} */
function plan() {
  const items = []
  if (SETS.includes('stories')) for (const e of both.filter(isCandidate)) items.push({ key: `stories|${e.id}`, set: 'stories', storyId: e.id, globals: GLOBALS ?? null, forced: isForced(e) })
  if (SETS.includes('stories-lg')) for (const e of both.filter((s) => DATATABLE_ID.test(s.id))) items.push({ key: `stories-lg|${e.id}`, set: 'stories-lg', storyId: e.id, globals: 'density:lg', forced: false })
  const fixtureOk = inA.has(FIXTURE) && inB.has(FIXTURE)
  if ((SETS.includes('matrix') || SETS.includes('edit')) && !fixtureOk) fail(2, `✗ INSTRUMENT-FAIL:兩份建置要都有夾具範例 ${FIXTURE}(matrix / edit 兩組靠它)`)
  if (SETS.includes('matrix')) for (const [label, cfg] of matrixCases()) items.push({ key: `matrix|${label}`, set: 'matrix', storyId: FIXTURE, cfg, forced: true })
  if (SETS.includes('edit')) for (const [label, cfg, click] of editCases()) items.push({ key: `edit|${label}`, set: 'edit', storyId: FIXTURE, cfg, click, forced: true })
  return items.filter((it) => !ONLY || it.key.includes(ONLY)).slice(0, LIMIT)
}

// ── 供檔、開頁 ───────────────────────────────────────────────────────────────────────────────────────
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg' }
// **一台伺服器、一個 origin,兩份建置輪流掛上**(開哪一份之前切根目錄;2026-12-04 做成閘時改):原本兩份各一個隨機埠 = 兩個 origin,
// 範例裡顯示 location.host 的(AgentPanel「入口鈕畫面探針」印出 127.0.0.1:<埠>)A / B 永遠不同 —— 實跑 e765cb7fd 對 ae2a92f0e 判成
// 「像素 54」,差的是埠號的最後一位,不是畫面。同一個 origin 會共用 localStorage / sessionStorage / IndexedDB,所以每次開頁之前
// 先到同 origin 的空白頁把儲存清掉(open 裡的 cleanSlate):A / B 都從乾淨的儲存開始,誰先開都不影響誰。
// (不用「每次開新的瀏覽器 context」:本機 chrome-headless-shell 在沙箱裡開第二個 context 就斷線,2026-12-04 實測 newPage 失敗。)
const BLANK_PATH = '/__baseline-blank__'
const sides = { a: { root: A }, b: { root: B } }
let servedRoot = B
const serve = () => new Promise((done) => {
  const s = createServer((req, res) => {
    if (new URL(req.url, 'http://x').pathname === BLANK_PATH) { res.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' }); res.end('<!doctype html><title>blank</title>'); return }
    let p = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^\/+/, '')
    if (p === '') p = 'index.html'
    const dir = servedRoot
    const file = join(dir, p)
    if (!file.startsWith(dir) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404); res.end('not found'); return }
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' })
    createReadStream(file).pipe(res)
  })
  s.listen(0, '127.0.0.1', () => done({ origin: `http://127.0.0.1:${s.address().port}`, close: () => s.close() }))
})
const urlOf = (origin, it) => `${origin}/iframe.html?id=${encodeURIComponent(it.storyId)}&viewMode=story`
  + (it.cfg ? `&tblcfg=${encodeURIComponent(JSON.stringify(it.cfg))}` : '')
  + (it.globals ? `&globals=${encodeURIComponent(it.globals)}` : '')

let browser = null; let page = null; let server = null; let cdp = null
async function boot() {
  try { await closeBrowserBetweenRounds(browser) } catch { /* 已關 */ }
  browser = await launchBrowser()
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await installShiftedDate(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  cdp = await page.context().newCDPSession(page)
  // 兩份建置的網址完全相同(同一個 origin、同一條路徑),任何快取都會讓 B 拿到 A 的檔(回應已帶 no-store,這裡再關一次瀏覽器端快取)
  await cdp.send('Network.enable')
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
}
/** 開下一則之前:到同 origin 的空白頁,清掉這個 origin 的全部儲存(localStorage / sessionStorage / IndexedDB / cookie …) */
async function cleanSlate() {
  await page.goto(`${server.origin}${BLANK_PATH}`)
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear() })
  await cdp.send('Storage.clearDataForOrigin', { origin: server.origin, storageTypes: 'all' })
}

// 頁面端:每個元素的幾何(到 0.01px)、class、style;幾張表、幾列資料列。`skip` = 候選新加的裝飾元素(added),不進清單、各記幾個;
// `drop` = 候選拿掉的空外層(unwrapped),量基準那一邊時不進清單、各記幾個,style 接到裡面那一個的前面
const signature = (skip, drop) => page.evaluate(([skip, drop]) => {
  const geo = []; const cls = []; const sty = []; const up = []; const at = new Map(); const skipped = skip.map(() => 0); const dropped = drop.map(() => 0); const carried = new Map()
  /** 空外層:只管擺放、裡面只有那一個、沒有自己的字、位置大小跟裡面那一個相同;少一條就照樣排進去比 */
  const isShell = (el, { child, wrapper }) => {
    const kid = el.firstElementChild
    if (el.getAttribute('role') !== 'presentation' || el.childElementCount !== 1 || !kid.matches(child) || !new RegExp(`^(?:${wrapper})$`).test(el.getAttribute('class') ?? '')) return false
    const [a, b] = [el, kid].map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((v) => v.toFixed(2)).join() })
    return a === b && ![...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim())
  }
  /** 裡面只有空的 div、最多兩層一顆套一顆、沒有 class,而且整塊透明、不接指標、Tab 走不進去(沒在捲時的捲軸底片);少一條都不算 */
  const isBlank = (el, cs, kids = [...el.querySelectorAll('*')]) => kids.length === 0
    || (cs.opacity === '0' && cs.pointerEvents === 'none' && kids.length <= 2 && kids.every((kid) => kid.tagName === 'DIV' && kid.parentElement.childElementCount === 1 && kid.getAttributeNames().every((name) => name === 'style' || (name === 'tabindex' && kid.tabIndex === -1))))
  /** 新加的裝飾:對讀屏藏起來、裡面沒有東西(或只有上面那種空層)、不佔位、同一個爸爸底下只有一個;少一條就照樣排進去比 */
  const isDecor = (el, selector) => {
    const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); const px = (v) => Number.parseFloat(v) || 0
    const takesRoom = !/^(absolute|fixed)$/.test(cs.position) && Math.abs(r.width + px(cs.marginLeft) + px(cs.marginRight)) > 0.01 && Math.abs(r.height + px(cs.marginTop) + px(cs.marginBottom)) > 0.01
    return el.getAttribute('aria-hidden') === 'true' && isBlank(el, cs) && !el.textContent.trim() && !takesRoom && [...el.parentElement.children].filter((kid) => kid.matches(selector)).length === 1
  }
  for (const root of [...document.body.children].filter((el) => !/^(SCRIPT|STYLE|LINK)$/.test(el.tagName))) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT)
    let blank = null
    for (let el = root; el; el = walker.nextNode()) {
      if (blank?.contains(el)) continue
      const extra = skip.findIndex((selector) => el.matches(selector) && isDecor(el, selector))
      if (extra >= 0) { skipped[extra] += 1; blank = el; continue }
      const shell = drop.findIndex((d) => isShell(el, d))
      if (shell >= 0) { dropped[shell] += 1; at.set(el, at.get(el.parentElement) ?? -1); carried.set(el.firstElementChild, el.getAttribute('style') ?? ''); continue }
      at.set(el, geo.length)
      up.push(at.get(el.parentElement) ?? -1)
      const r = el.getBoundingClientRect()
      geo.push(`${el.tagName}|${el.getAttribute('role') ?? ''}|${r.x.toFixed(2)},${r.y.toFixed(2)},${r.width.toFixed(2)},${r.height.toFixed(2)}`)
      cls.push(el.getAttribute('class') ?? '')
      sty.push(`${carried.get(el) ?? ''} ${el.getAttribute('style') ?? ''}`.trim())
    }
  }
  return { geo, cls, sty, up, skipped, dropped, tables: document.querySelectorAll('[data-data-table-outer]').length, dataRows: document.querySelectorAll('[data-data-table-outer] [role="row"][data-row-index]').length }
}, [skip, drop])
/** 開這一則(edit 組多一個點擊),回傳畫面上有幾張表。只開不拍:沒有表格的範例到這裡為止,不必走截圖前的穩定步驟 */
async function open(side, it, inject) {
  await cleanSlate()
  servedRoot = side.root
  // 連排隊中的短計時器一起等:範例的操作停在被截斷的字上,完整文字的提示 0.5 秒後才出現;只等版面靜止時,一邊拍在出現前、一邊拍在出現後,
  // 就判成有變(2026-12-26,run 51867924977 stories-lg|…--row-drag-handle-instant,兩邊元件相同、只差那張提示)
  await openStory(page, urlOf(server.origin, it), { settleFrames: 10, timeoutMs: 45000, pendingTimers: true })
  if (it.click) {
    await page.click(it.click, { position: { x: 20, y: 12 } })
    // 點完把滑鼠移到頁面外緣:停在頭像上,人員名片(HoverCard)過一陣子才冒出來,截圖時機不同就判成有變
    // (2026-12-01 第三輪 edit|lg|hug|t_multiperson 一次,幾何 / class / style 0 差;BL-168 part pixel-baseline-gate 記的已知雜訊)
    // 先在同一格裡挪 1px:點下去那一格的內容換成編輯器(原本指標底下的節點被拿掉),瀏覽器要等下一次移動才重新判定指標在誰上面;
    // 直接移到外緣時,mouseout 送給已經拿掉的節點、冒泡不到表格 → 滑過狀態不清(2026-12-04 實測時有時無,兩次重試都卡住過)。
    await page.hover(it.click, { position: { x: 21, y: 12 } })
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    await page.mouse.move(1439, 899)
    // 再等列的滑過狀態真的清掉(等那個狀態本身,不睡固定時間;M32 第四問「機器慢的時候還會綠嗎」):
    // 2026-12-04 C 對 D 全跑(兩份畫面相同的建置)edit|sm|hug|t_wrap、edit|lg|hug|t_wrap 幾何 / class / style 0 差、像素有差 ——
    // 一邊截到編輯中那一列還帶滑過底色(data-hovered 不是 class,只有截圖看得到),負載高時清得慢。5 秒還沒清 = 量不到(重開再試一次)。
    await page.waitForFunction(() => !document.querySelector('[data-data-table-outer] [data-hovered]'), null, { timeout: 5000 })
      .catch(async () => {
        const where = await page.evaluate(() => {
          const h = document.querySelector('[data-data-table-outer] [data-hovered]'); const at = document.elementFromPoint(1439, 899)
          return `帶滑過的是 ${h?.getAttribute('role')} data-row-index=${h?.getAttribute('data-row-index')};游標底下是 ${at?.tagName}${at?.closest('[role="row"]') ? ` 在列 ${at.closest('[role="row"]').getAttribute('data-row-index')} 裡` : ''}`
        }).catch(() => '')
        throw new Error(`滑鼠移到頁面外緣 5 秒後,列的滑過狀態(data-hovered)還沒清掉 —— 截圖時機不定,不比(${where})`)
      })
    await untilSettled(page, '點進編輯、滑鼠移開')
  }
  if (inject) { await (typeof inject === 'function' ? page.evaluate(inject) : page.addStyleTag({ content: inject })); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))) }
  return page.evaluate(() => document.querySelectorAll('[data-data-table-outer]').length)
}
/** 對「現在開著的這一頁」取幾何簽章與整頁截圖 */
async function capture(it, { skip = [], drop = [] } = {}) {
  // 先把無限動畫停在第 0 毫秒、等靜止,再取幾何與截圖(轉圈圖示的相位不進簽章)
  await prepareStableScreenshot(page, { label: it.key })
  const sig = await signature(skip, drop)
  const png = await page.screenshot({ fullPage: true, animations: 'disabled', caret: 'hide' })
  return { sig, png }
}
async function load(side, it, inject, lists) {
  await open(side, it, inject)
  return capture(it, lists)
}
// Hash the measured geometry and decoded pixels. Ignore PNG metadata and reuse the decoded buffers.
function evidenceFor(key, a, b) {
  const digest = side => {
    const image = side.image ?? PNG.sync.read(side.png)
    return createHash('sha256').update(JSON.stringify([key, image.width, image.height, { ...side.sig, up: undefined, skipped: undefined, dropped: undefined }])).update(image.data).digest('hex')
  }
  return { base: digest(a), candidate: digest(b) }
}
function pixelDiff(a, b) {
  if (a.png.equals(b.png)) return { diff: 0 }
  const pa = a.image = PNG.sync.read(a.png)
  const pb = b.image = PNG.sync.read(b.png)
  if (pa.width !== pb.width || pa.height !== pb.height) return { diff: -1, size: `${pa.width}x${pa.height} → ${pb.width}x${pb.height}` }
  let diff = 0; let minX = Infinity; let minY = Infinity; let maxX = -1; let maxY = -1; let maxDelta = 0
  for (let i = 0; i < pa.data.length; i += 4) {
    const d = Math.max(Math.abs(pa.data[i] - pb.data[i]), Math.abs(pa.data[i + 1] - pb.data[i + 1]), Math.abs(pa.data[i + 2] - pb.data[i + 2]), Math.abs(pa.data[i + 3] - pb.data[i + 3]))
    if (d === 0) continue
    diff += 1
    const px = (i / 4) % pa.width; const py = Math.floor(i / 4 / pa.width)
    if (px < minX) minX = px; if (px > maxX) maxX = px; if (py < minY) minY = py; if (py > maxY) maxY = py; if (d > maxDelta) maxDelta = d
  }
  return { diff, box: diff ? [minX, minY, maxX, maxY] : null, maxDelta }
}
/** 候選那一邊的屬性字串先套替換;真的換掉才記一次(過期判定用) */
const mapAttr = (list, value) => list.reduce((acc, w) => { const next = acc.replace(w.re, w.to); if (next !== acc) w.hits += 1; return next }, value)

/** 基準那一邊:指名的那一段從元素身上拿下來、接到爸爸的最後面(數字原樣,跟候選逐字比) */
function moveUp(list, values, up) {
  if (!list.length) return values
  const out = [...values]
  values.forEach((value, i) => {
    for (const w of list) {
      const [piece] = value.match(w.re) ?? []
      if (!piece || up[i] < 0) continue
      w.hits += 1
      out[i] = out[i].replace(w.re, '').trim()
      out[up[i]] = `${out[up[i]]} ${piece.trim()}`.trim()
    }
  })
  return out
}

/** 比一則。回傳 { key, status: 'same' | 'changed' | 'no-table', … };開不了 / 量不到 → 丟例外(呼叫端重開瀏覽器再試一次) */
async function compareOne(sideA, sideB, it, { injectA = null, injectB = null } = {}) {
  const tablesA = await open(sideA, it, injectA)
  if (!it.forced && tablesA === 0) {
    // 基準沒有表格:候選有才算(新加的表格 = 有變),兩邊都沒有就略過
    const tablesB = await open(sideB, it, null)
    if (tablesB === 0) return { key: it.key, status: 'no-table' }
    const b0 = await capture(it)
    const a0 = await load(sideA, it, null)
    return { key: it.key, status: 'changed', tables: `0 → ${tablesB}`, note: '候選多了表格', evidence: evidenceFor(it.key, a0, b0), shots: { a: a0.png, b: b0.png } }
  }
  const a = await capture(it, { drop: UNWRAPPED.map(({ child, wrapper }) => ({ child, wrapper })) })
  const b = await load(sideB, it, injectB, { skip: ADDED.map((n) => n.selector) })
  ADDED.forEach((n, i) => { n.hits += b.sig.skipped[i] })
  UNWRAPPED.forEach((u, i) => { u.hits += a.sig.dropped[i] })
  const n = Math.min(a.sig.geo.length, b.sig.geo.length)
  const geo = []; const cls = []; const sty = []; const was = { cls: moveUp(MOVES.class, a.sig.cls, a.sig.up), sty: moveUp(MOVES.style, a.sig.sty, a.sig.up) }
  for (let i = 0; i < n; i++) {
    if (a.sig.geo[i] !== b.sig.geo[i]) geo.push(`#${i} ${a.sig.geo[i]} → ${b.sig.geo[i]}`)
    if (was.cls[i] !== mapAttr(REWRITES.class, b.sig.cls[i])) cls.push(`#${i} «${a.sig.cls[i].slice(0, 140)}» → «${b.sig.cls[i].slice(0, 140)}»`)
    if (was.sty[i] !== mapAttr(REWRITES.style, b.sig.sty[i])) sty.push(`#${i} «${a.sig.sty[i].slice(0, 120)}» → «${b.sig.sty[i].slice(0, 120)}»`)
  }
  const px = pixelDiff(a, b)
  // 元素數:基準照頁面上真的有幾個;候選把登記過的那幾層補回去算 —— 別件宣告記的數字才不會因為這一件全部要重抄
  const shells = a.sig.dropped.reduce((sum, count) => sum + count, 0)
  const elements = a.sig.geo.length === b.sig.geo.length ? a.sig.geo.length + shells : `${a.sig.geo.length + shells} → ${b.sig.geo.length + shells}`
  const changed = geo.length > 0 || cls.length > 0 || sty.length > 0 || px.diff !== 0 || a.sig.geo.length !== b.sig.geo.length
  return {
    key: it.key, status: changed ? 'changed' : 'same', tables: a.sig.tables, dataRows: a.sig.dataRows, elements,
    geoDiff: geo.length, classDiff: cls.length, styleDiff: sty.length, pixelDiff: px.diff, pixelSize: px.size, pixelBox: px.box ?? undefined, pixelMaxDelta: px.maxDelta ?? undefined,
    samples: changed ? { geo: geo.slice(0, 4), cls: cls.slice(0, 3), sty: sty.slice(0, 3) } : undefined,
    evidence: changed ? evidenceFor(it.key, a, b) : undefined,
    shots: changed ? { a: a.png, b: b.png } : undefined,
  }
}
/** 生效的寫法替換與新元素(有 id 的) */
const registered = () => [...REWRITES.class, ...REWRITES.style, ...MOVES.class, ...MOVES.style, ...ADDED, ...UNWRAPPED].filter((w) => w.id)
async function compareWithRetry(sideA, sideB, it, options) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const before = new Map(registered().map((w) => [w.id, w.hits]))
    try { return { ...await compareOne(sideA, sideB, it, options), applied: registered().filter((w) => w.hits > before.get(w.id)).map((w) => w.id) } } catch (error) {
      if (attempt === 1) return { key: it.key, status: 'error', error: String(error?.message ?? error).slice(0, 400) }
      await boot()
    }
  }
}
const describe = (r) => r.status === 'same' ? `✓ 相同 ${r.key} :: 表 ${r.tables} 元素 ${r.elements}`
  : r.status === 'changed' ? `✗ 有變 ${r.key} :: ${r.note ?? `元素 ${r.elements} 幾何 ${r.geoDiff} class ${r.classDiff} style ${r.styleDiff} 像素 ${r.pixelDiff}${r.pixelBox ? ` 範圍 ${r.pixelBox.join(',')}` : ''}${r.samples?.geo?.[0] ? ` ${r.samples.geo[0]}` : ''}${r.samples?.cls?.[0] ? ` ${r.samples.cls[0]}` : ''}`}`
    : r.status === 'error' ? `✗ 量不到 ${r.key} :: ${r.error}` : null

// ── 主流程 ───────────────────────────────────────────────────────────────────────────────────────────
server = await serve()
const sa = sides.a; const sb = sides.b
await boot()
const finish = async (code) => { try { await closeBrowserBetweenRounds(browser) } catch { /* 已關 */ } server.close(); process.exit(code) }

if (SELF_CHECK && SHARD && SHARD.k !== 0) {
  printSelftestLine(`· 分片 ${SHARD.k}/${SHARD.n}:儀器對照組只在第 0 片跑(判定表上面已跑)`)
  await finish(0)
}
if (SELF_CHECK) {
  // 取樣:畫得出表格、而且至少兩列資料列的 DataTable 範例(列數不夠,「每列 +1px」沒有東西可以被擠開)
  const sample = []
  for (const e of both.filter((s) => DATATABLE_ID.test(s.id) && s.id !== FIXTURE)) {
    if (sample.length >= (Number.isFinite(LIMIT) ? LIMIT : 6)) break
    const it = { key: `self-check|${e.id}`, set: 'stories', storyId: e.id, forced: true }
    try { const { sig } = await load(sb, it, null); if (sig.tables > 0 && sig.dataRows >= 2) sample.push(it) } catch { await boot() }
  }
  if (sample.length === 0) { console.error('✗ INSTRUMENT-FAIL:取不到任何一則「有表格、至少兩列」的 DataTable 範例'); await finish(2) }
  const run = async (label, sideA, injectB) => {
    const out = []
    for (const it of sample) out.push(await compareWithRetry(sideA, sb, it, { injectB }))
    const changed = out.filter((r) => r.status === 'changed').length; const errors = out.filter((r) => r.status === 'error')
    console.log(`${label}:${sample.length} 則裡 ${changed} 則有變${errors.length ? `、${errors.length} 則量不到(${errors[0].error})` : ''}`)
    return { changed, errors: errors.length }
  }
  const aa = await run('① 同一份建置自己比自己(應 0 則有變)', sb, null)
  // 列自己長高 1px,不用外距:虛擬捲動的列自己絕對定位,外距推不動任何東西(2026-12-28,BL-1418)
  const plus1 = await run('② 候選注入「每列 +1px」(應每一則都有變)', sb, '[data-data-table-outer] [role="row"][data-row-index]{box-sizing:content-box!important;padding-bottom:1px!important}')
  const half = await run('③ 候選注入「格子內容下移 0.5px」(應每一則都有變)', sb, '[data-data-table-outer] [role="row"][data-row-index] > *{transform:translateY(0.5px)}')
  // 「對位置」的三種登記(added、moved、unwrapped):登記的那一種剛好對得起來,少符合一條就照樣有變。各拿一則量
  const decor = (html) => new Function(`document.querySelector('[data-data-table-outer]').insertAdjacentHTML('afterbegin', ${JSON.stringify(html)})`)
  const cover = (less) => new Function(`const box = document.querySelector('[data-datatable-hscroll]'), up = box.parentElement, own = box.getAttribute('style'), [piece] = own.match(/--dt-cover-top: [^;]+;/)
    box.setAttribute('style', own.replace(piece, '').trim()); up.setAttribute('style', ((up.getAttribute('style') ?? '') + ' ' + piece.replace(/[\\d.]+/, (n) => n - ${less})).trim())`)
  // 基準那一邊:每一列外面包一層空的(這一次的候選拿掉了它);`style` / `text` = 那一層多帶的東西
  const ROWS = `document.querySelectorAll('[data-data-table-outer] [role="row"][data-row-index]')`
  const shell = (style = '', text = '', layers = 1) => new Function(`for (const row of ${ROWS}) { let box = row; for (let i = 0; i < ${layers}; i++) { const inner = box; box = document.createElement('div'); box.setAttribute('role', 'presentation'); box.className = 'w-full'; if (${JSON.stringify(style)}) box.setAttribute('style', ${JSON.stringify(style)}); inner.replaceWith(box); box.append(inner) } box.append(${JSON.stringify(text)}) }`)
  /** 候選那一邊:外層的那一段樣式寫在列自己身上 */
  const onRow = (style) => new Function(`for (const row of ${ROWS}) row.setAttribute('style', (${JSON.stringify(style)} + ' ' + (row.getAttribute('style') ?? '')).trim())`)
  /** 候選那一邊:第一列多這幾個 class */
  const onFirstRow = (...names) => new Function(`document.querySelector('[data-data-table-outer] [role="row"][data-row-index]').classList.add(...${JSON.stringify(names)})`)
  const HIDDEN = '<i aria-hidden="true" data-check-added="" style="position:absolute"></i>'
  /** 裡面還有兩層空的 div、整塊透明(同捲軸底片);`inner` = 最裡面那一層的屬性,`own` = 外面那一塊另外的樣式 */
  const LAYERS = (inner = '', own = 'opacity:0;pointer-events:none') => HIDDEN.replace(/^<i/, '<div').replace('absolute"></i>', `absolute;${own}"><div tabindex="-1"><div${inner}></div></div></div>`)
  /** 同一個爸爸底下好幾條、各用一個 data 值指名(同表格外框的四條細邊) */
  const EDGE = (edge, own = 'position:absolute') => `<i aria-hidden="true" class="check-edge" data-edge="${edge}" style="${own}"></i>`
  const EDGES = ['top', 'bottom'].map((edge) => `[aria-hidden].check-edge[data-edge='${edge}']`)
  const kinds = [
    ['④ 多一個裝飾元素、沒登記(應有變)', { inject: decor(HIDDEN) }, 1],
    ['⑤ 多一個裝飾元素、登記了(應 0)', { added: true, inject: decor(HIDDEN) }, 0],
    ['⑥ 登記了、但佔位 1px(應有變)', { added: true, inject: decor('<i aria-hidden="true" data-check-added="" style="display:block;flex:none;width:1px;height:1px"></i>') }, 1],
    ['⑦ 登記了、但多出第二個(應有變)', { added: true, inject: decor(HIDDEN + HIDDEN) }, 1],
    ['⑧ 登記了、但裡面有字(應有變)', { added: true, inject: decor(HIDDEN.replace('></i>', '>更多</i>')) }, 1],
    ['⑨ 一段樣式搬到爸爸身上、登記了(應 0)', { moved: true, inject: cover(0) }, 0],
    ['⑩ 搬過去的數字少 1px(應有變)', { moved: true, inject: cover(1) }, 1],
    ['⑪ 少一層空外層、沒登記(應有變)', { injectA: shell() }, 1],
    ['⑫ 少一層空外層、登記了(應 0)', { unwrapped: '^w-full$', injectA: shell() }, 0],
    ['⑬ 登記了、外層的樣式原封不動搬到裡面(應 0)', { unwrapped: '^w-full$', injectA: shell('--check-top: 40px;'), inject: onRow('--check-top: 40px;') }, 0],
    ['⑭ 登記了、但外層的樣式沒有搬到裡面(應有變)', { unwrapped: '^w-full$', injectA: shell('--check-top: 40px;') }, 1],
    ['⑮ 登記了、但搬過去的數字差 1px(應有變)', { unwrapped: '^w-full$', injectA: shell('--check-top: 40px;'), inject: onRow('--check-top: 41px;') }, 1],
    ['⑯ 登記了、但列的位置差 1px(應有變)', { unwrapped: '^w-full$', injectA: shell('position: relative; top: 1px;'), inject: onRow('position: relative; top: 0px;') }, 1],
    ['⑰ 登記了、但外層比裡面高 1px(應有變)', { unwrapped: '^w-full$', injectA: shell('padding-bottom: 1px;') }, 1],
    ['⑱ 登記了、但外層裡有自己的字(應有變)', { unwrapped: '^w-full$', injectA: shell('', '更多') }, 1],
    ['⑲ 登記了、但多拿掉一層(應有變)', { unwrapped: '^w-full$', injectA: shell('', '', 2) }, 1],
    ['⑳ 登記的 class 寫成「或」、只對得上開頭(應有變)', { unwrapped: '^w-|x$', injectA: shell() }, 1],
    ['㉑ 換一個 class、沒登記(應有變)', { inject: onFirstRow('check-new') }, 1],
    ['㉒ 換一個 class、登記了寫法替換(應 0)', { renamed: true, inject: onFirstRow('check-new') }, 0],
    ['㉓ 登記了、但同一顆又多換一個別的 class(應有變)', { renamed: true, inject: onFirstRow('check-new', 'check-other') }, 1],
    ['㉔ 多一塊透明的、裡面兩層空的,沒登記(應有變)', { inject: decor(LAYERS()) }, 1],
    ['㉕ 多一塊透明的、裡面兩層空的,登記了(應 0)', { added: true, inject: decor(LAYERS()) }, 0],
    ['㉖ 登記了、但那一塊看得見(應有變)', { added: true, inject: decor(LAYERS('', 'opacity:1;pointer-events:none')) }, 1],
    ['㉗ 登記了、但裡面那一層有 class(應有變)', { added: true, inject: decor(LAYERS(' class="check-inner"')) }, 1],
    ['㉘ 登記了、但裡面多出第三層(應有變)', { added: true, inject: decor(LAYERS().replace('<div></div>', '<div><div></div></div>')) }, 1],
    ['㉙ 登記了、但那一塊接得到指標(應有變)', { added: true, inject: decor(LAYERS('', 'opacity:0')) }, 1],
    ['㉚ 登記了、但裡面那一層 Tab 走得進去(應有變)', { added: true, inject: decor(LAYERS().replace('"-1"', '"0"')) }, 1],
    ['㉛ 兩條各指名一個 data 值、都登記了(應 0)', { added: EDGES, inject: decor(EDGE('top') + EDGE('bottom')) }, 0],
    ['㉜ 指名了、但同一個值多出第二條(應有變)', { added: EDGES, inject: decor(EDGE('top') + EDGE('top')) }, 1],
    ['㉝ 指名了、但那一條佔位 1px(應有變)', { added: EDGES, inject: decor(EDGE('top') + EDGE('bottom', 'display:block;flex:none;width:1px;height:1px')) }, 1],
    ['㉞ 指名的是別的值(應有變)', { added: EDGES, inject: decor(EDGE('left')) }, 1],
  ]
  let kindsBad = 0
  const mapped = REWRITES.class
  for (const [label, { added, moved, unwrapped, renamed, inject, injectA }, want] of kinds) {
    REWRITES.class = renamed ? [...mapped, { re: / check-new(?=\s|$)/g, to: '', id: 'check', hits: 0 }] : mapped
    ADDED = added ? (Array.isArray(added) ? added : ['[data-check-added]']).map((selector) => ({ selector, id: 'check', hits: 0 })) : []
    MOVES.style = moved ? [{ re: /--dt-cover-top: [^;]+;/, to: '', id: 'check', hits: 0 }] : []
    UNWRAPPED = unwrapped ? [{ child: '[data-row-index]', wrapper: unwrapped, id: 'check', hits: 0 }] : []
    const r = await compareWithRetry(sb, sb, sample[0], { injectA, injectB: inject })
    const got = r.status === 'error' ? `量不到(${r.error})` : Number(r.status === 'changed')
    if (got !== want) kindsBad += 1
    console.log(`${got === want ? '✓' : '✗'} ${label}:${got}`)
  }
  ADDED = []; MOVES.style = []; UNWRAPPED = []; REWRITES.class = mapped
  if (aa.errors || plus1.errors || half.errors) { console.error('✗ INSTRUMENT-FAIL:對照組有量不到的範例'); await finish(2) }
  const ok = aa.changed === 0 && plus1.changed === sample.length && half.changed === sample.length && kindsBad === 0
  console.log(ok ? `✅ 儀器對照組成立(${sample.length} 則)` : '✗ 儀器對照組不成立 —— 這支的結果不能當證據')
  await finish(ok ? 0 : 1)
}

const { declared, rewrites: declaredRewrites, added: declaredAdded, unwrapped: declaredUnwrapped } = loadDeclared()
const changesPath = join(OUT, 'changed.json')
if (arg('expect') && resolve(arg('expect')) === changesPath) fail(2, `✗ ${INSTRUMENT_FAIL_MARKER}: --out 會覆蓋 --expect，請分開存放`)
for (const w of declaredRewrites) (w.moved ? MOVES : REWRITES)[w.attr].push({ re: new RegExp(w.pattern, w.moved ? '' : 'g'), to: w.replacement, id: `${w.attr} /${w.pattern}/ → ${w.moved ? '搬到爸爸身上' : w.replacement}(${w.change})`, seenIn: w.seenIn, seenOn: w.seenOn, hits: 0 })
ADDED = declaredAdded.map((n) => ({ selector: n.selector, id: `新元素 ${n.selector}(${n.change})`, seenIn: n.seenIn, hits: 0 }))
UNWRAPPED = declaredUnwrapped.map((u) => ({ child: u.child, wrapper: u.wrapper, id: `拿掉的外層 ${u.child}(${u.change})`, seenIn: u.seenIn, hits: 0 }))
const allItems = plan()
const items = SHARD ? allItems.filter((_, i) => i % SHARD.n === SHARD.k) : allItems
if (SHARD) console.log(`分片 ${SHARD.k}/${SHARD.n}:全部 ${allItems.length} 項裡這一片 ${items.length} 項`)
if (items.length === 0) { console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:沒有任何要比的項目(--set / --only 把範圍篩空了)`); await finish(2) }
mkdirSync(join(OUT, 'shots'), { recursive: true }); writeFileSync(join(OUT, 'result.jsonl'), '')
console.log(`生效的宣告 ${declared.size} 則${declaredRewrites.length ? `、寫法替換 ${declaredRewrites.length} 條` : ''}${ADDED.length ? `、略過的新元素 ${ADDED.length} 種` : ''}${UNWRAPPED.length ? `、拿掉的外層 ${UNWRAPPED.length} 種` : ''}${CHANGED_STORIES.size ? `;這次改過的範例檔 ${CHANGED_STORIES.size} 個併進候選` : ''}`)
if (skippedChanged.size) console.log(`改過、但兩邊都載入不到表格程式的範例 ${skippedChanged.size} 則不開`)
const totals = { planned: items.length, same: 0, changed: 0, noTable: 0, errors: 0 }
const changed = new Map()
const results = []
for (const it of items) {
  const r = await compareWithRetry(sa, sb, it, { injectB: INJECT_B })
  if (r.status === 'same') totals.same += 1
  else if (r.status === 'changed') { totals.changed += 1; changed.set(r.key, r) }
  else if (r.status === 'no-table') totals.noTable += 1
  else totals.errors += 1
  results.push({ key: r.key, status: r.status, evidence: r.evidence, applied: r.applied, measured: r.status === 'changed' ? measuredOf(r) : undefined })
  const { shots, ...record } = r
  appendFileSync(join(OUT, 'result.jsonl'), JSON.stringify(record) + '\n')
  if (shots) { const safe = r.key.replace(/[^a-z0-9-]/gi, '_').slice(-100); writeFileSync(join(OUT, 'shots', `${safe}.a.png`), shots.a); writeFileSync(join(OUT, 'shots', `${safe}.b.png`), shots.b) }
  const line = describe(r)
  if (line) console.log(line)
}
for (const w of registered()) console.log(`寫法替換套到 ${w.hits} 次:${w.id}${w.seenOn === 'ci' && !inGitHubActions() ? '(要 CI 的字型才套得到,這台不判)' : ''}`)
const verdict = judgeBaselineRun({ planned: items.map((it) => it.key), universe: allItems.map((it) => it.key), results, declared, requireEvidence: REQUIRE_EVIDENCE, fullScope: FULL_SCOPE, rewrites: registered(), ci: inGitHubActions() })
writeFileSync(changesPath, JSON.stringify({ changed: [...changed.keys()], evidence: Object.fromEntries([...changed].map(([k, r]) => [k, r.evidence])), measured: Object.fromEntries([...changed].map(([k, r]) => [k, measuredOf(r)])) }, null, 2) + '\n')
console.log(`\n== 總計 ${JSON.stringify(totals)}`)
if (onlyA.length || onlyB.length) console.log(`(只在基準的範例 ${onlyA.length} 則、只在候選的 ${onlyB.length} 則,無從比對${onlyB.length ? `:候選新增 ${onlyB.slice(0, 8).join(', ')}${onlyB.length > 8 ? ' …' : ''}` : ''})`)
if (verdict.code === 2) { console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:${verdict.reason}(實際比到 ${verdict.compared} 則)—— 沒比到不是通過`); await finish(2) }
if (verdict.drift.length) console.error(`✗ 同一宣告的候選畫面或幾何已改變，請重新檢視：\n   ${verdict.drift.join('\n   ')}`)
if (verdict.unexpected.length) console.error(`✗ 沒宣告卻有變 ${verdict.unexpected.length} 則(畫面變了是預期的 → 連同理由加進 ${DECLARED_FILE};截圖在 ${join(OUT, 'shots')}):\n   ${verdict.unexpected.join('\n   ')}`)
if (verdict.stale.length) console.error(`✗ 宣告會變卻沒變 ${verdict.stale.length} 則(清單過期):\n   ${verdict.stale.join('\n   ')}`)
if (verdict.offRecord.length) console.error(`✗ 宣告過、但量到的跟宣告記的不同 ${verdict.offRecord.length} 則(先看截圖:又變了什麼;該變的 → 理由與 measured 一起改):\n   ${verdict.offRecord.join('\n   ')}`)
if (verdict.unmeasured.length) console.error(`✗ 宣告沒記量到的數字 ${verdict.unmeasured.length} 則(把 ${changesPath} 的 measured 抄進宣告):\n   ${verdict.unmeasured.join('\n   ')}`)
if (verdict.staleRewrites.length) console.error(`✗ 宣告的寫法替換、新元素沒套到 ${verdict.staleRewrites.length} 條(清單過期或寫錯):\n   ${verdict.staleRewrites.join('\n   ')}`)
if (verdict.outOfScope.length) console.error(`✗ 宣告的鍵不在比對範圍 ${verdict.outOfScope.length} 則:\n   ${verdict.outOfScope.join('\n   ')}`)
if (verdict.code === 0) console.log(`✅ ${verdict.reason}(比到 ${verdict.compared} 則、沒有表格略過 ${totals.noTable} 則)`)
await finish(verdict.code)
