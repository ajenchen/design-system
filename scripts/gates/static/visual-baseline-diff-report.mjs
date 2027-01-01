#!/usr/bin/env node
/**
 * @takes-over packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「基準圖審核頁:只放這次 PR 裡元件、範例或規格有變的那幾張,裁出變了的那一塊並附依據(哪次決策 / 哪條規格);已拍板決定造成、歸因只來自該決定 commit 的圖,AI 依決定自動套用,不放進審核頁(證不出只來自該決定的照舊放進來;決定沒講到、由 AI 推的細節照第 2 點給看);「這次改了什麼」用同一台機器拍 main 與 PR 頭比對,不用審核包的舊基準圖。Storybook 說明文字、規格頁間距、舊基準圖落後、字型邊緣差異由 AI 逐張自查後自己換,不放上頁、不問 user、也不請 user 順便一起答應。自查 = 同一台機器拍兩版,範例的樣子與結構都沒變才算;範例裡的元件變了就放上頁。依據:user 2026-12-22 在頁上問說明文字造成的畫面變動「按照規範不需要給我看吧？」(待辦正本 BL-540)。這些圖本機同機比對、不等 CI:合回點建置完就拍、就給 user,CI 同時在背景跑;修 CI 動到畫面才補那幾張重看。基準圖候選也由同一支 `scripts/gates/static/user-review-page.mjs` 算(上一個發布 tag 以來有變的每一張),不給看的理由同樣寫帳本 `reviewPage`。」
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「歸因只來自該決定 commit 的圖」
 * @gate-contract
 *   保證: 重拍後的每一張 curated baseline 與參考 commit 在**同一個渲染器**下的差異都有名字(identical / within-budget /
 *        approved-change-candidate + commit / suspicious / unmapped / new-scenario / missing-new),沒有一張可以默默被接受。
 *   紅: --selftest 在 200×200 的合成圖上驗門檻兩面:201 個散開的差異像素(> 0.5%)必判 content-change、199 個必判 within-budget;一塊 17 個必判 content-change、16 個必判 within-budget;
 *       尺寸不同必判 dimension-mismatch;story title → 元件目錄的對應五格(精確 / 最長前綴 / 對不到回 null)任一格錯即 throw。
 *       「只有說明字變」的證明(BL-1033):元件差 1/255、變高或左右移 1 像素、多一塊少一塊、兩塊上下對調、兩塊之間的距離沒來由變了、色樣變了、
 *       看不到的那一段骨架不同、量測不是這張圖的 —— 每一種必須證不出來。
 *       一張參考圖都沒讀到(每一張都是 new-scenario)→ 儀器失效、exit 1。
 *       正式跑時 suspicious / unmapped / missing-new 出現即 exit 1。(真實資料的對照組 2026-09-22 手動跑過:複製 curated
 *       一份 = 124 張 identical、塗黑一張 = 只指名那一張;那不在 selftest 裡,以免 PR 閘扛 124 張 PNG 的比對。)
 *   綠: 分類比的是 pixelmatch 的差異像素數 —— 同一份 old/new 逐張恆同,不是抽籤;selftest 的相同圖必判 identical,
 *       門檻邊界兩側各驗一次,重複跑結果相同;「只有說明字變」的證明只比像素與量測好的框,說明字改短、換字、拿掉、挪位置都證得出。
 *
 * 視覺 baseline 重拍的歸因報告 —— 「新拍的圖」不等於「對的圖」。
 *
 * 2026-09-22 立。背景:curated baseline 停在 7/28(beta.93 時代),之後 51 個版本都沒重拍;週跑從 8/12 起
 * 連紅六週,而紅的是 runner 字型漂移不是產品。重拍之後,每一張新舊差異都必須**有名字**。
 *
 * **前兩版的教訓(同日)**:先用「16×16 格四成」再用「3×3 侵蝕」想從像素形態分辨「同一段字、不同光柵器」
 * 與「內容真的變了」—— 兩者都在真實資料上失敗:不同光柵器下 CJK 字的**每個像素**都變,差異圖裡整個字形實心,
 * 任何像素形態學都分不開。**能證明「內容沒變」的只有一種辦法:把舊內容也放到同一個釘死的渲染器上重拍**,
 * 同光柵器下字緣噪音歸零,剩下的差異全是真的內容變動。所以本腳本比的是:
 *
 *   old = 參考 commit(預設 8/5 最後一次週跑綠的那個,那天 CI 證明 baseline 與內容相符)在**同一個容器**重拍的圖
 *   new = HEAD 在同一個容器重拍的圖
 *
 * 分類(門檻沿用 visual-audit 的兩個:佔整張 0.5%、最大一塊 16 像素;不另訂):
 *   identical                 0 差異像素
 *   within-budget             有差異但 ≤ 0.5%、最大一塊也 ≤ 16 像素(同渲染器下的殘餘噪音,例如動畫時序)
 *   approved-change-candidate 超過其中一個,且該元件源碼在 since-ref..HEAD 有 commit → 附 commit,給人看圖拍板
 *   suspicious                超過其中一個,但該元件源碼沒改(共用層可能改了)→ 先查出原因,查不出不接受
 *   unmapped                  story id 對不到元件目錄 → 列出來,不得默默歸類
 *   new-scenario / missing-new 參考沒有這張 / 新圖缺
 *
 * 每一列另記 captionOnly = 這張是不是「只有說明字變、元件一個像素都沒變」(lib/caption-only-change.mjs;BL-1033)。要帶兩份重拍時寫的
 * example-blocks.json(--old-blocks 參考版、--new-blocks 這一版);沒帶、對不上那張圖、量不到 → proven: false 並寫原因,不當成沒變。
 *
 * 說明字把範例推到別的小數位置時,同一個元件邊緣會差幾個點,直接比證不出來(BL-1199)。先用 --write-align-plan <json> 列出哪幾張的哪幾塊要對齊重拍
 *(只寫清單、不出報告),兩棵樹各跑一次 visual-audit.mjs --align-plan,再把兩份帶回來(--old-aligned、--new-aligned)。沒帶 = 只用直接比的結果。
 * 規格表的內距、欄寬、線變了時,同一份清單另列那張的每一塊元件單獨拍(standalone);證得出時 captionOnly 帶 spacing: true(proveSpacingOnly;BL-1038)。
 *
 * 用法:node scripts/gates/static/visual-baseline-diff-report.mjs --old-dir <參考重拍目錄> --since-ref <參考 commit> --out <dir>
 *      [--new-dir <dir>] [--old-blocks <json> --new-blocks <json>] [--old-aligned <json> --new-aligned <json> | --write-align-plan <json>] [--selftest]
 *   沒給 --old-dir 時退回 git <old-ref>(預設 HEAD)的 curated 圖 —— 只適合「同渲染器」的情況(例如重拍後驗證穩定性)。
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'
import pixelmatch from 'pixelmatch'
import { alignedKeys, standaloneEntry } from '../../lib/example-align.mjs'
import { runClosedGit } from '../../../packages/governance/src/closed-tool-execution.mjs'
import { resolveRuntimeEvidencePath } from '../../lib/governance-runtime-evidence.mjs'
import { ALIGNED_KIND, ALIGN_PLAN_KIND, alignmentPlan, EXAMPLE_BLOCKS_KIND, proveCaptionOnly, proveSpacingOnly } from '../../lib/caption-only-change.mjs'
import { largestDiffBlock, pixelDiffExceedsBudget, PIXEL_DIFF_BLOCK_BUDGET, PIXEL_DIFF_PCT_BUDGET } from '../../lib/visual-audit-exit-policy.mjs'

// 用 fileURLToPath,不用 URL.pathname:本 repo 路徑含中文,pathname 會留著百分號編碼(2026-09-22 實測 ENOENT)
const ROOT = resolve(fileURLToPath(new URL('../../..', import.meta.url)))
export const CURATED = 'infra/governance/baseline/visual/curated'
const ARGS = process.argv.slice(2)
const arg = (flag, fallback = null) => { const i = ARGS.indexOf(flag); return i >= 0 ? ARGS[i + 1] : fallback }
const SELFTEST = ARGS.includes('--selftest')
const OLD_REF = arg('--old-ref', 'HEAD')
// 用到才算:git worktree 的 .git 是檔不是資料夾(BL-765),位置由共用的 resolver 問 git
const outDirectory = () => arg('--out') ?? resolveRuntimeEvidencePath({ repoRoot: ROOT, relativePath: 'visual/baseline-diff' })
const NEW_DIR = arg('--new-dir', null)
const OLD_DIR = arg('--old-dir', null)
const SINCE_REF = arg('--since-ref', null)
const OLD_BLOCKS = arg('--old-blocks', null)
const NEW_BLOCKS = arg('--new-blocks', null)
const OLD_ALIGNED = arg('--old-aligned', null)
const NEW_ALIGNED = arg('--new-aligned', null)
const WRITE_ALIGN_PLAN = arg('--write-align-plan', null)
// 預算只住 lib/visual-audit-exit-policy.mjs(與 visual-audit.mjs 同一份);這裡轉出,審核包 visual-baseline-review-package.mjs 照舊從這裡讀
export { PIXEL_DIFF_PCT_BUDGET }
// 檢視頁的範例框逐塊比(user-review-page.mjs rootsTouched)也用這一個,不另寫一份
export const PIXELMATCH_THRESHOLD = 0.1
/**
 * 不得直接接受的分類(SSOT):正式跑出現任一種即 exit 1;審核包與 apply-approved-baselines.mjs 也從這裡讀,不另抄一份。
 * suspicious / unmapped 是「原因還沒查出來」—— 查出原因並記下來之前不接受;dimension-mismatch / missing-new 是量不到。
 */
export const BLOCKING_VERDICTS = Object.freeze(['suspicious', 'unmapped', 'dimension-mismatch', 'missing-new'])
/**
 * 共用層:歸因報告每張圖的 sharedLayerCommits 從這幾個目錄算(SSOT);apply-approved-baselines.mjs 的「已拍板決定」
 * 核准路用同一份重算、比對歸因範圍,不另抄一份(BL-310)。
 */
export const SHARED_LAYER_DIRS = Object.freeze([
  'packages/design-system/src/tokens',
  'packages/design-system/src/patterns',
  'packages/design-system/src/lib',
  'packages/design-system/src/stories-helpers',
])

// 2026-09-23 run #294:裸 git 在 Playwright 容器裡撞「dubious ownership」—— actions/checkout 把 safe.directory 寫進
// **暫時的** HOME,後面的步驟看不到;closed git 已把「呼叫端指名的 cwd」列成 safe.directory(closed-tool-execution.mjs),
// 走同一條路就不必在 workflow 裡補 git config。
const closedGit = (args, output) => {
  const result = runClosedGit(args, { cwd: ROOT, output, maxOutputBytes: 64 * 1024 * 1024, timeoutMs: 30_000 })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`git ${args.join(' ')} failed(exit ${String(result.status)}):${String(result.stderr || '').trim().split('\n')[0]}`)
  return result.stdout
}
const git = (args) => closedGit(args, 'capture')
const gitBuffer = (args) => closedGit(args, 'buffer')

/**
 * 解碼後的像素指紋:sha256(寬 x 高 + RGBA)。位元組不同、像素全同的兩張(重新編碼)指紋相同。
 * 歸因報告每列記參考重拍與新圖的指紋(oldRgbaSha256 / newRgbaSha256),apply-approved-baselines.mjs 的「已拍板決定」那一路拿它直接比
 * 「已提交基準 = 參考重拍」「歸因比的新圖 = 審核包的新圖」—— 感知差異% 在門檻下兩邊都是 0,比不出落後(BL-310 規格核對必修 1)。
 */
export function rgbaDigest(png) {
  return createHash('sha256').update(`${png.width}x${png.height}\n`).update(png.data).digest('hex')
}

/** 逐像素(門檻 0、RGBA 全比)不同的像素數;尺寸不同回 null。identical 是感知門檻下 0 個,不等於這裡是 0。 */
export function exactChangedPixels(oldPng, newPng) {
  if (oldPng.width !== newPng.width || oldPng.height !== newPng.height) return null
  let changed = 0
  for (let i = 0; i < oldPng.data.length; i += 4) {
    if (oldPng.data[i] !== newPng.data[i] || oldPng.data[i + 1] !== newPng.data[i + 1] || oldPng.data[i + 2] !== newPng.data[i + 2] || oldPng.data[i + 3] !== newPng.data[i + 3]) changed += 1
  }
  return changed
}

/** 讀 visual-audit.mjs --update-baseline 寫的量測檔;沒帶 → null。帶了卻讀不到或格式不對 → 丟出(不當成「沒帶」)。 */
export function readExampleBlocks(path) {
  if (!path) return null
  const doc = JSON.parse(readFileSync(path, 'utf8'))
  if (doc?.kind !== EXAMPLE_BLOCKS_KIND || doc.schemaVersion !== 1 || !doc.scenarios || typeof doc.scenarios !== 'object') throw new Error(`${path} 不是範例框量測檔(kind=${doc?.kind} schemaVersion=${doc?.schemaVersion})`)
  return doc.scenarios
}

/** 純函式:這一張要不要重拍(參數同 captionOnlyOf):pairs = 對齊重拍的那幾對,standalone = 元件單獨留下要拍的那幾塊。直接比就證得出、逐像素相同、或兩種都沒有 → null。 */
export function alignEntryOf(file, old, head) {
  if (!exactChangedPixels(old.png, head.png) || captionOnlyOf(file, old, head).proven) return null
  const pairs = alignmentPlan(old.blocks?.[file], head.blocks?.[file], head.png)
  const standalone = standaloneEntry(old.blocks?.[file], head.blocks?.[file]) // 說明表格的間距變了:元件單獨留下再拍(BL-1038)
  return pairs.length || standalone ? { oldSha256: sha256(old.bytes), newSha256: sha256(head.bytes), pairs, ...(standalone ? { standalone } : {}) } : null
}
/** 對齊重拍的清單檔(visual-audit.mjs --align-plan 讀)。 */
export const writeAlignPlan = (path, scenarios) => writeFileSync(path, JSON.stringify({ schemaVersion: 1, kind: ALIGN_PLAN_KIND, scenarios }))

/** 讀 visual-audit.mjs --align-plan 寫的對齊重拍檔;沒帶 → null。帶了卻是另一邊的或格式不對 → 丟出。 */
export function readAligned(path, side) {
  if (!path) return null
  const doc = JSON.parse(readFileSync(path, 'utf8'))
  if (doc?.kind !== ALIGNED_KIND || doc.schemaVersion !== 1 || doc.side !== side || !doc.scenarios || typeof doc.scenarios !== 'object') throw new Error(`${path} 不是 ${side} 那一邊的對齊重拍檔(kind=${doc?.kind} side=${doc?.side})`)
  return doc.scenarios
}

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')

/** 純函式:一張圖是不是只有說明字變。side = { bytes, png, blocks, aligned? }(blocks / aligned = 量測檔與對齊重拍檔的 scenarios,可為 null)。兩種都要綁這張圖的位元組。 */
export function captionOnlyOf(file, old, head) {
  for (const [name, side] of [['參考版', old], ['這一版', head]]) {
    if (!side.blocks) return { proven: false, reason: `沒有${name}的範例框量測` }
    const measure = side.blocks[file]
    if (!measure) return { proven: false, reason: `${name}的量測裡沒有這一張` }
    if (measure.pngSha256 !== sha256(side.bytes)) return { proven: false, reason: `${name}的量測不是這張圖的(sha256 對不上)` }
  }
  const [oldAgain, newAgain] = [old, head].map((side) => { const one = side.aligned?.[file]; return one?.pngSha256 === sha256(side.bytes) ? one : null })
  const [was, now] = [{ png: old.png, measure: old.blocks[file] }, { png: head.png, measure: head.blocks[file] }]
  const proof = proveCaptionOnly(was, now, alignedKeys(oldAgain?.shots, newAgain?.shots))
  // 第二條只在兩邊都拍了「元件單獨留下」時才走;證不出就照第一條的原因問,另附第二條卡在哪
  if (proof.proven || !oldAgain?.standalone || !newAgain?.standalone) return proof
  const pairs = standaloneEntry(was.measure, now.measure)
  const spacing = proveSpacingOnly(was, now, { pairs, oldShot: oldAgain.standalone, headShot: newAgain.standalone })
  return spacing.proven ? spacing : { ...proof, reason: `${proof.reason};元件單獨比:${spacing.reason}` }
}

/** 一張都沒比到:沒有場景,或每一張都說參考樹沒有 */
const nothingCompared = (rows) => rows.every((row) => row.verdict === 'new-scenario')

/**
 * 純函式:兩張同尺寸 PNG 的差異比例與分類(不含 git,好測)。同渲染器前提下,破預算(佔整張的百分比,或最大一塊)= 內容變了。
 * `diff` 用找最大一塊的那個細門檻畫:很淡的一塊(骨架、滑過底色)也看得到。
 */
export function classifyDiff(oldPng, newPng, budget = PIXEL_DIFF_PCT_BUDGET) {
  if (oldPng.width !== newPng.width || oldPng.height !== newPng.height) {
    return { pct: null, diffPixels: null, largestBlock: null, verdict: 'dimension-mismatch', diff: null }
  }
  const { width, height } = oldPng
  const diff = new PNG({ width, height })
  const diffPixels = pixelmatch(oldPng.data, newPng.data, null, width, height, { threshold: PIXELMATCH_THRESHOLD })
  const largestBlock = largestDiffBlock(oldPng, newPng, pixelmatch, diff.data)
  const pct = Number(((diffPixels / (width * height)) * 100).toFixed(3))
  const verdict = pixelDiffExceedsBudget({ pct, largestBlock }, budget) ? 'content-change' : diffPixels === 0 ? 'identical' : 'within-budget'
  return { pct, diffPixels, largestBlock, verdict, diff }
}

/**
 * story id → 元件目錄:掃所有 *.stories.tsx 的 `title:`,slug 化後建表(Storybook 的 id 就是 title 的 slug)。
 * 第一版用 id 的第二段猜目錄,`patterns-item-anatomy` 對不到 `patterns/element-anatomy` → 4 張 unmapped。
 * 對不到一律回 null,由呼叫端列成 unmapped;**不得猜**。
 */
export function slugifyStoryTitle(title) {
  return title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '')
}
export function buildStoryTitleIndex(storyFiles) {
  const index = new Map()
  for (const { path, source } of storyFiles) {
    // 從 meta 起算(const meta … = / export default {):範例裡的 toast({ title: '…' }) 寫在 meta 前面時,
    // 檔裡第一個 title: 不是 Storybook 標題(2026-12-07 實測 4 檔:DataTable / Dialog / Accordion 原則 / Empty 規格)
    const anchor = /(?:const\s+meta\b[^=]*=|export\s+default\s*\{)/u.exec(source)
    const re = /title:\s*['"`]([^'"`]+)['"`]/gu
    re.lastIndex = anchor ? anchor.index : 0
    const m = re.exec(source)
    if (!m) continue
    const dir = path.replace(/\/[^/]+\.stories\.tsx$/u, '')
    index.set(slugifyStoryTitle(m[1]), dir)
  }
  return index
}
export function componentDirForStoryId(id, index) {
  const base = id.split('--')[0]
  // 最長前綴優先(title slug 可能包含子標題)
  let best = null
  for (const [slug, dir] of index) if (base === slug || base.startsWith(`${slug}-`)) if (!best || slug.length > best[0].length) best = [slug, dir]
  return best ? best[1] : null
}
function collectStoryFiles(rootDir) {
  const out = []
  const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.stories\.tsx$/.test(e.name)) out.push({ path: p.slice(ROOT.length + 1), source: readFileSync(p, 'utf8') }) } }
  walk(rootDir)
  return out
}

/**
 * 「只有說明字變」的兩面(BL-1033)。畫一頁:說明字一行、下面一塊元件(裡面一段字)、右邊說明頁畫的色樣。
 * 每一面只弄壞一件事:元件差一個像素、換大小、左右移、換結構、少一顆、色樣變、說明字沒變、量測不是這張圖的 … 都必須證不出來。
 */
function selftestCaptionOnly() {
  const W = 120
  const H = 100
  // 一頁 = 說明字(said)+ 範例(blocks)+ 說明頁自己畫的東西(drawn:色樣、線)。byHand = 說明字是手寫的那種舊頁:整頁量成一塊、認不出哪一段是說明
  const page = ({ said = [{}], blocks = [{}], drawn = [[100, 5, 10, 10, 200]], own = [], byHand = false, floor = H } = {}) => {
    const png = new PNG({ width: W, height: H })
    png.data.fill(255)
    const fill = (x, y, w, h, value) => { for (let v = Math.max(0, y); v < Math.min(H, y + h); v++) for (let u = Math.max(0, x); u < Math.min(W, x + w); u++) { const i = (v * W + u) * 4; png.data[i] = png.data[i + 1] = png.data[i + 2] = value } }
    for (const box of drawn) fill(...box)
    const texts = said.map(({ x = 10, y = 5, w = 40, ink = 60, under = 0xffffffff, clear = true }) => { fill(x, y, w, 10, ink); return { doc: !byHand, lines: [[x, y, w, 10]], ...(under === 'none' ? {} : { under: [under] }), ...(clear === 'none' ? {} : { clear: [clear] }) } })
    const roots = blocks.map(({ x = 10, y = 30, w = 60, h = 20, shade = 200, dot = null, kind = 'field', floating = false, text = true, drop = 0 }) => {
      fill(x, y, w, h, shade)
      if (text) fill(x + 5, y + 5 + drop, 20, 6, 20)
      if (dot !== null) fill(x + 2, y + 2, 1, 1, dot)
      if (text) texts.push({ doc: false, lines: [[x + 5, y + 5 + drop, 20, 6]], under: [null], clear: [false] })
      return { x, y, w, h, tag: 'div', part: { s: kind, same: `${kind}+` }, ...(floating ? { floating: true } : {}) }
    })
    for (const [x, y, w] of own) { fill(x, y, w, 8, 120); texts.push({ doc: false, lines: [[x, y, w, 8]], under: [0xffffffff], clear: [true] }) }
    const outline = [['page', roots.length + 1, 'page+'], ...roots.map(({ part }) => [part.s, 1, part.same])]
    return { png, measure: { roots: byHand ? [{ x: 0, y: 0, w: W, h: floor, tag: 'div', part: { s: 'page', same: 'page+' } }] : roots, boxes: roots.map(({ x, y, w, h }) => ({ x, y, w, h })), outline, texts, census: { textbox: roots.length }, docText: byHand ? 0 : said.length } }
  }
  const old = page()
  const shorter = { said: [{ w: 25, ink: 69 }], blocks: [{ y: 22 }] }
  const twins = [page({ said: [{}, { y: 55 }], blocks: [{}, { y: 70 }] }), page({ said: [{}, { y: 43 }], blocks: [{ y: 22 }, { y: 54 }] })]
  const proven = [
    ['說明字改短、元件往上推 8 像素', old, page(shorter)],
    ['只有說明字換了字、元件沒移', old, page({ said: [{ ink: 69 }] })],
    ['只有說明字往下挪、元件沒移', old, page({ said: [{ y: 8 }] })],
    ['說明字一個字沒改,只是離元件近了', old, page({ blocks: [{ y: 22 }] })],
    ['說明字拿掉了,元件往上移', old, page({ said: [], blocks: [{ y: 5 }] })],
    ['多加一段說明字,元件往下移', page({ said: [], blocks: [{ y: 5 }] }), old],
    ['上一版的說明字是手寫的,每一段的位置都對得上', page({ byHand: true }), page(shorter)],
    ['兩塊長得一樣的元件,中間各有說明字,各移各的', ...twins],
    ['兩塊元件中間沒有說明字,一起移', page({ blocks: [{}, { y: 60, shade: 180 }] }), page({ ...shorter, blocks: [{ y: 22 }, { y: 52, shade: 180 }] })],
    ['元件左邊超出畫面,骨架一樣', page({ blocks: [{ x: -10 }] }), page({ ...shorter, blocks: [{ x: -10, y: 22 }] })],
    ['元件被畫面下緣切到、沒移,骨架一樣', page({ blocks: [{ y: 85 }] }), page({ said: [{ ink: 69 }], blocks: [{ y: 85 }] })],
    ['元件往下移到被畫面下緣切到,骨架一樣', page({ blocks: [{ y: 75 }] }), page({ said: [{ w: 50 }], blocks: [{ y: 85 }] })],
    ['浮層疊在元件上,一起往上移', page({ blocks: [{}, { x: 40, y: 40, shade: 180, floating: true }] }), page({ ...shorter, blocks: [{ y: 22 }, { x: 40, y: 32, shade: 180, floating: true }] })],
    ['字的筆畫超出行框 1 像素', old, page({ ...shorter, drawn: [[100, 5, 10, 10, 200], [9, 8, 1, 1, 240]] })],
  ]
  for (const [name, a, b] of proven) {
    const result = proveCaptionOnly(a, b)
    if (!result.proven) throw new Error(`selftest 只有說明字變:「${name}」應證得出,得到 ${result.reason}`)
  }
  const first = proveCaptionOnly(old, page(shorter))
  if (first.blocks.length !== 1 || first.blocks[0].movedY !== -8 || !(first.changedPixels > 0) || first.captions.old[0].w !== 40 || first.captions.new[0].w !== 25) throw new Error(`selftest 只有說明字變:證明要列元件移了多少、說明字從多寬變多寬,得到 ${JSON.stringify(first)}`)
  const paired = proveCaptionOnly(...twins)
  if (JSON.stringify(paired.blocks.map((block) => block.movedY)) !== '[-8,-16]') throw new Error(`selftest 只有說明字變:長得一樣的兩塊要照順序各配各的,得到 ${JSON.stringify(paired.blocks)}`)
  const GONE = /找不到逐像素相同的一塊/
  const REARRANGED = /範例的排法變了.*\(兩塊對調,或多了一塊\)/
  const ELSEWHERE = /說明字與範例以外的地方也變了/
  const refused = [
    ['元件裡一個像素不同(差 1/255)', old, page({ ...shorter, blocks: [{ y: 22, dot: 199 }] }), GONE],
    ['沒有框線與底色的元件,裡面的字往下掉 4 像素(整塊往上錯開看就一樣)', page({ blocks: [{ shade: 255 }] }), page({ said: [{ ink: 69 }], blocks: [{ shade: 255, drop: 4 }] }), GONE],
    ['元件變高 1 像素', old, page({ ...shorter, blocks: [{ y: 22, h: 21 }] }), GONE],
    ['元件左右移 1 像素', old, page({ ...shorter, blocks: [{ y: 22, x: 11 }] }), GONE],
    ['這一版多一顆元件', old, page({ ...shorter, blocks: [{ y: 22 }, { y: 60 }] }), REARRANGED],
    ['這一版多一顆元件,長得跟原本那塊的上半一樣', page({ blocks: [{ h: 30 }] }), page({ said: [{}, { y: 64 }], blocks: [{ h: 30 }, { y: 78, h: 14 }] }), GONE],
    ['這一版多一顆元件,長得跟左欄那塊的一部分一樣(緊接在前面的是右欄)', page({ blocks: [{ w: 40, h: 40, text: false }, { x: 60, w: 30, h: 10, shade: 180, text: false }] }), page({ said: [{}, { y: 74 }], blocks: [{ w: 40, h: 40, text: false }, { x: 60, w: 30, h: 10, shade: 180, text: false }, { y: 86, w: 40, h: 12, text: false }] }), GONE],
    ['兩塊元件上下對調,說明字一個字都沒動', page({ said: [{}, { y: 52 }], blocks: [{}, { y: 66, shade: 180 }] }), page({ said: [{}, { y: 52 }], blocks: [{ shade: 180 }, { y: 66 }] }), REARRANGED],
    ['大小不同的兩塊上下對調', page({ said: [{}, { y: 52 }], blocks: [{}, { y: 66, h: 30, shade: 180 }] }), page({ said: [{}, { y: 62 }], blocks: [{ h: 30, shade: 180 }, { y: 76 }] }), REARRANGED],
    ['左右兩欄一高一低,這一版反過來', page({ said: [{ w: 30 }, { x: 60, w: 30 }, { x: 60, y: 56, w: 30 }], blocks: [{ w: 30 }, { x: 60, y: 70, w: 30, shade: 180 }] }), page({ said: [{ w: 30 }, { x: 60, w: 30 }, { y: 56, w: 30 }], blocks: [{ x: 60, w: 30, shade: 180 }, { y: 70, w: 30 }] }), REARRANGED],
    ['上一版多一顆有字的元件,這一版拿掉了', page({ blocks: [{}, { y: 60 }] }), page(shorter), /分不出是說明字改了還是範例自己的字被拿掉/],
    ['上一版多一塊沒有字的元件,這一版拿掉了', page({ blocks: [{}, { y: 60, text: false }] }), page(shorter), ELSEWHERE],
    ['說明頁自己畫的色樣變了', old, page({ ...shorter, drawn: [[100, 5, 10, 10, 190]] }), ELSEWHERE],
    ['說明字旁邊 2 像素的地方變了', old, page({ ...shorter, drawn: [[100, 5, 10, 10, 200], [8, 8, 1, 1, 240]] }), ELSEWHERE],
    ['說明字底下藏著一條線,縮短才露出來', old, page({ ...shorter, blocks: [{}], drawn: [[100, 5, 10, 10, 200], [40, 14, 8, 1, 90]] }), /騰出來的地方不是底色/],
    ['上一版的一條線拿掉了,位置被往上推的元件蓋住(別處還有同色的線)', page({ drawn: [[0, 95, 120, 1, 190], [10, 24, 60, 1, 190]] }), page({ ...shorter, drawn: [[0, 95, 120, 1, 190]] }), /騰出來的地方不是底色/],
    ['兩塊元件緊接著、中間沒有說明字,距離變了', page({ blocks: [{}, { y: 60, shade: 180 }] }), page({ ...shorter, blocks: [{ y: 22 }, { y: 50, shade: 180 }] }), /跟上面那一塊之間沒有說明字/],
    ['同上,說明字在別欄', page({ said: [{}, { x: 80, y: 52, w: 20 }], blocks: [{}, { y: 60, shade: 180 }] }), page({ said: [{ w: 25 }, { x: 80, y: 43, w: 20 }], blocks: [{ y: 22 }, { y: 50, shade: 180 }] }), /跟上面那一塊之間沒有說明字/],
    ['上面沒有任何說明字,元件自己移了', page({ said: [{ y: 80 }] }), page({ said: [{ y: 80 }], blocks: [{ y: 26 }] }), /跟上面那一塊之間沒有說明字/],
    ['手寫說明的那一頁少了一段範例自己的字', page({ byHand: true, own: [[10, 88, 30]] }), page(shorter), /有 2 段\(2 段認不出.*有 1 段,分不出/],
    ['同上,但上面多了一段說明字(總段數一樣)', page({ byHand: true, own: [[10, 88, 30]] }), page({ ...shorter, said: [{ w: 25 }, { x: 60, w: 30 }] }), /有 2 段\(2 段認不出.*有 2 段,分不出/],
    ['認得出說明字的那一頁少了一段範例自己的字,同一個位置換成說明字', page({ own: [[10, 88, 30]] }), page({ ...shorter, said: [{ w: 25 }, { y: 88, w: 30 }] }), /有 2 段\(1 段認不出.*有 2 段,分不出/],
    ['浮層跟觸發它的元件的距離變了', page({ said: [{}, { y: 52 }], blocks: [{}, { x: 40, y: 64, shade: 180, floating: true }] }), page({ said: [{ w: 25 }, { y: 44 }], blocks: [{ y: 22 }, { x: 40, y: 60, shade: 180, floating: true }] }), /浮層/],
    ['元件往上移,多露出原本在畫面下緣外的一段', page({ said: [{}, { y: 60 }], blocks: [{}, { y: 85, shade: 180 }] }), page({ said: [{ w: 25 }, { y: 58 }], blocks: [{ y: 28 }, { y: 83, shade: 180 }] }), GONE],
    ['元件往下移到被畫面下緣切到,骨架不同', page({ blocks: [{ y: 75 }] }), page({ said: [{ w: 50 }], blocks: [{ y: 85, kind: 'other' }] }), /元件的骨架也要一樣,但是.*樣子或結構跟舊版不同/],
    ['元件有一段在畫面外,骨架不同(看得到的一樣)', page({ blocks: [{ x: -10 }] }), page({ ...shorter, blocks: [{ x: -10, y: 22, kind: 'other' }] }), /元件的骨架也要一樣,但是.*樣子或結構跟舊版不同/],
    ['上一版在畫面外還有一塊範例,這一版拿掉了', page({ byHand: true, floor: 300, blocks: [{}, { y: 200 }] }), page(shorter), /元件的骨架也要一樣,但是舊版有的範例少了/],
    ['看得到的像素全同,元件的骨架變了', old, page({ ...shorter, blocks: [{ y: 22, kind: 'other' }] }), /元件的骨架也要一樣/],
    ['說明字底下有別的東西(這一版)', old, page({ ...shorter, said: [{ w: 25, ink: 69, under: null }] }), /說明字底下有別的東西/],
    ['說明字底下有別的東西(上一版)', page({ said: [{ under: 0xc8c8c8ff }] }), page(shorter), /說明字底下有別的東西/],
    ['沒量說明字底下', old, page({ ...shorter, said: [{ w: 25, ink: 69, under: 'none' }] }), /沒有量到說明字底下/],
    ['說明字上面疊了東西(這一版)', old, page({ ...shorter, said: [{ w: 25, ink: 69, clear: false }] }), /說明字上面疊了別的東西/],
    ['說明字上面疊了東西(上一版)', page({ said: [{ clear: false }] }), page(shorter), /說明字上面疊了別的東西/],
    ['沒量說明字上面', old, page({ ...shorter, said: [{ w: 25, ink: 69, clear: 'none' }] }), /沒有量到說明字上面/],
    ['圖裡看不到任何範例', page({ blocks: [{ y: 200 }] }), page({ said: [{ w: 25 }], blocks: [{ y: 200 }] }), /看不到任何範例/],
    ['兩張圖一樣', old, page(), /沒有東西變/],
    ['兩張圖大小不同', old, { ...page(shorter), png: new PNG({ width: W, height: H - 1 }) }, /兩張圖大小不同/],
    ['量不到範例框', old, { png: page(shorter).png, measure: { roots: null, docText: 0, problem: '頁上找不到 React 渲染的內容' } }, /這一版沒有量到.*React/],
  ]
  for (const [name, a, b, pattern] of refused) {
    const result = proveCaptionOnly(a, b)
    if (result.proven || !pattern.test(result.reason)) throw new Error(`selftest 只有說明字變:「${name}」應證不出來(${pattern}),得到 ${JSON.stringify(result)}`)
  }
  // 量測綁那張圖:沒帶、少這一張、量的是另一張圖 → 都不當成證得出
  const bytes = { old: PNG.sync.write(old.png), head: PNG.sync.write(page(shorter).png) }
  const head = page(shorter)
  const blocks = (measure, png) => ({ 'x.png': { pngSha256: createHash('sha256').update(png).digest('hex'), ...measure } })
  const side = (which, over = {}) => ({ bytes: bytes[which], png: which === 'old' ? old.png : head.png, blocks: blocks(which === 'old' ? old.measure : head.measure, bytes[which]), ...over })
  if (!captionOnlyOf('x.png', side('old'), side('head')).proven) throw new Error('selftest 只有說明字變:量測與圖對得上時應證得出')
  const unbound = [
    ['沒帶參考版的量測', side('old', { blocks: null }), side('head'), /沒有參考版的範例框量測/],
    ['這一版的量測裡沒有這一張', side('old'), side('head', { blocks: {} }), /這一版的量測裡沒有這一張/],
    ['量測是另一張圖的', side('old'), side('head', { blocks: blocks(head.measure, bytes.old) }), /sha256 對不上/],
  ]
  for (const [name, a, b, pattern] of unbound) {
    const result = captionOnlyOf('x.png', a, b)
    if (result.proven || !pattern.test(result.reason)) throw new Error(`selftest 只有說明字變:「${name}」應證不出來,得到 ${JSON.stringify(result)}`)
  }
  // 對齊重拍(BL-1199):兩版都拍到、RGBA 一樣才算;少一邊、不一樣、拍不成、不是這張圖的 → 都不算。推了半個像素用「整塊差 1」代替
  const shift = (one, top) => { const measure = structuredClone(one.measure); const at = [10, top, 60, 20]; for (const box of [...measure.boxes, ...measure.roots]) if (box.w === 60 && box.h === 20) box.at = at; return { ...one, measure } }
  const [low, high] = [shift(page({ blocks: [{ shade: 201 }] }), 30.5), shift(page(shorter), 22)]
  const [{ key }] = alignmentPlan(low.measure, high.measure, high.png)
  const lowBytes = PNG.sync.write(low.png)
  const sideOf = (one, buffer, shots, pngSha256 = sha256(buffer)) => ({ bytes: buffer, png: one.png, blocks: blocks(one.measure, buffer), aligned: shots && { 'x.png': { pngSha256, shots } } })
  const alignedFaces = [
    ['兩版一樣', { [key]: 'a' }, { [key]: 'a' }, undefined, true],
    ['沒帶對齊重拍', null, null, undefined, false],
    ['只有一邊拍了', null, { [key]: 'a' }, undefined, false],
    ['兩版不一樣', { [key]: 'a' }, { [key]: 'b' }, undefined, false],
    ['兩邊都拍不成', { [key]: null }, { [key]: null }, undefined, false],
    ['重拍的不是這張圖', { [key]: 'a' }, { [key]: 'a' }, 'f'.repeat(64), false],
  ]
  for (const [name, oldShots, newShots, wrongSha, want] of alignedFaces) {
    const result = captionOnlyOf('x.png', sideOf(low, lowBytes, oldShots, wrongSha), sideOf(high, bytes.head, newShots))
    if (result.proven !== want) throw new Error(`selftest 對齊重拍:「${name}」應${want ? '' : '不'}證得出,得到 ${JSON.stringify(result)}`)
  }
  // 元件單獨比(BL-1038):第一條證不出、兩邊都單獨拍了 → 改看元件、位置、底色、認不出的字。怎麼拍、各種反例 = scripts/tests/lib/test-visual-audit-interaction.mjs
  const listed = (one) => ({ ...one, measure: { ...one.measure, items: [{ at: 1, kind: 'example' }], spots: [[0, 0, W, H], [0, 0, 60, 20]] } })
  const [was, now] = [listed(page({ drawn: [[5, 90, 50, 1, 230]] })), listed(page({ blocks: [{ x: 14 }], drawn: [[5, 94, 50, 1, 200]] }))]
  const [wasBytes, nowBytes] = [PNG.sync.write(was.png), PNG.sync.write(now.png)]
  const entry = alignEntryOf('x.png', sideOf(was, wasBytes), sideOf(now, nowBytes))
  if (entry?.standalone?.length !== 1 || alignEntryOf('x.png', sideOf(old, bytes.old), sideOf(now, nowBytes))?.standalone) throw new Error(`selftest 元件單獨比:骨架一樣又有逐塊清單的才排單獨拍,得到 ${JSON.stringify(entry)}`)
  const item = { cell: '0/0/1/0/1/0', table: 0, align: 'top', left: 0, top: 0, middle: 4, beside: null, seen: true, box: [10, 30, 60, 20], ground: 0xffffffff, shots: 'a+b' }
  const word = (text, patch = {}) => ({ cell: '0/0/0/0/0', text, known: true, head: false, styled: false, colour: 'rgb(38, 38, 38)', look: 'rgb(38, 38, 38) 12px 400', ...patch })
  const alone = (patch = {}, { items = [{ ...item, ...patch }], words = [word('說明')], fills = [], tables = [[0, 0, 90, 90]] } = {}) => ({ items, words, fills, tables })
  const say = (...words) => alone({}, { words })
  const dot = (patch = {}) => alone({ beside: { text: '主色', side: '右', gap: 4, drop: 0.5, ...patch } })
  const swatches = { items: [{ at: 1, kind: 'swatch' }] }
  const both = (a, b) => alone({}, { items: [{ ...item, box: a }, { ...item, box: b }] })
  const [red, blue] = [{ colour: 'rgb(200, 0, 0)' }, { colour: 'rgb(0, 0, 200)' }]
  const [grey, pale] = [{ look: '淡 12px 400' }, { look: '更淡 12px 400' }]
  const spacingFaces = [
    ['元件一樣、位置一樣', alone(), alone(), true],
    ['靠上對齊的只看上緣', alone(), alone({ middle: 9 }), true],
    ['置中對齊的只看中線', alone({ align: 'middle' }), alone({ align: 'middle', top: 9 }), true],
    ['說明文字改寫、整批換樣子', say(word('甲'), word('乙'), word('丙')), say(word('甲', grey), word('乙', grey), word('改寫')), true],
    ['上一版認不出的字,這一版同一格有同一句', say(word('備註', { known: false })), say(word('備註')), true],
    ['有顏色的字(連結)沒變', say(word('總覽', { known: false, ...blue })), say(word('總覽', blue)), true],
    ['色樣上下移,但還在同一句字旁邊', dot(), dot({ drop: 1 }), true, swatches],
    ['單獨拍的不一樣', alone(), alone({ shots: 'a+c' }), false], ['沒拍成', alone({ shots: undefined }), alone({ shots: undefined }), false], ['換了一格', alone(), alone({ cell: '0/1/1/1/1/0' }), false],
    ['往右', alone(), alone({ left: 1 }), false], ['往下', alone(), alone({ top: 1 }), false], ['中線移了', alone({ align: 'middle' }), alone({ align: 'middle', middle: 5 }), false], ['對齊方式換了', alone(), alone({ align: 'middle' }), false],
    ['底色', alone(), alone({ ground: 0xfafafaff }), false],
    ['格子自己的底色', alone(), alone({}, { fills: ['0/0/0/0/0 TD red'] }), false],
    ['兩張表左右對調', alone({}, { tables: [[0, 0, 40, 40], [50, 0, 40, 40]] }), alone({}, { tables: [[50, 0, 40, 40], [0, 0, 40, 40]] }), false],
    ['色樣離開自己的字', dot(), dot({ drop: 1.6 }), false, swatches], ['色樣換到別句旁邊', dot(), dot({ text: '次色' }), false, swatches], ['色樣換到字的另一邊', dot(), dot({ side: '左' }), false, swatches], ['色樣旁邊沒字了', dot(), alone(), false, swatches],
    ['上一版認不出的字不見了', say(word('備註', { known: false })), say(word('說明')), false], ['同一句從兩處變一處', say(word('備註', { known: false }), word('備註', { known: false })), say(word('備註')), false], ['同一句跑到別格', say(word('備註', { known: false })), say(word('備註', { cell: '0/1/1/0/0' })), false],
    ['這一版有認不出的字', alone(), say(word('備註', { known: false })), false], ['這一版的字另外寫了樣式', say(word('說明')), say(word('說明', { styled: true })), false],
    ['有顏色的字換顏色', say(word('紅', red)), say(word('紅', blue)), false], ['有顏色的字變灰', say(word('紅', red)), say(word('紅')), false], ['多了有顏色的字', say(), say(word('紅', red)), false], ['有顏色的字不見了', say(word('紅', red)), say(), false],
    ['同一種樣子的字變成兩種', say(word('甲'), word('乙')), say(word('甲'), word('乙', grey)), false], ['同一格同一句變成兩種', say(word('甲'), word('甲')), say(word('甲', grey), word('甲', pale)), false],
    ['塊數不同', alone(), both(item.box, item.box), false], ['拍的時候說有問題', alone(), { problem: '外層捲動過' }, false], ['只有一邊單獨拍', alone(), undefined, false],
  ]
  // 任兩塊的左右上下(畫面上對調、原始碼沒動)
  const pair = [{ kind: 'example' }, { kind: 'example' }]
  const order = (a, b) => proveSpacingOnly(was, now, { pairs: pair, oldShot: a, headShot: b }).proven
  const [left, right] = [[10, 30, 20, 20], [40, 30, 20, 20]]
  if (!order(both(left, right), both(left, [60, 30, 20, 20])) || order(both(left, right), both(right, left)) || order(both(left, right), both(left, [25, 30, 20, 20]))) throw new Error('selftest 元件單獨比:兩塊離遠了要收,左右對調、疊在一起都不收')
  for (const [name, a, b, want, more = {}] of spacingFaces) {
    const again = (one, buffer, standalone) => ({ ...sideOf({ ...one, measure: { ...one.measure, ...more } }, buffer), aligned: { 'x.png': { pngSha256: sha256(buffer), shots: {}, ...(standalone ? { standalone } : {}) } } })
    const result = captionOnlyOf('x.png', again(was, wasBytes, a), again(now, nowBytes, b))
    if (result.proven !== want || (want && (result.spacing !== true || result.blocks.length !== 1))) throw new Error(`selftest 元件單獨比:「${name}」應${want ? '' : '不'}證得出,得到 ${JSON.stringify(result)}`)
  }
  return proven.length + refused.length + unbound.length + alignedFaces.length + spacingFaces.length + 4
}

function selftest() {
  const mk = (paint) => { const p = new PNG({ width: 200, height: 200 }); p.data.fill(255); paint?.(p); return p }
  const ink = (p, x, y) => { const i = (y * 200 + x) * 4; p.data[i] = p.data[i + 1] = p.data[i + 2] = 0 }
  const base = mk()
  // 門檻兩面:0.5% of 40000 = 200 像素。199 → within-budget;201 → content-change(兩點一組、隔 16px 散開:一塊都不超過,只有百分比在動)
  const scatter = (n) => mk((p) => { for (let k = 0; k < n; k++) { const g = k >> 1; ink(p, (g % 12) * 16 + (k & 1), (g / 12 | 0) * 16) } })
  const under = scatter(199), over = scatter(201)
  const u = classifyDiff(base, under), o = classifyDiff(base, over)
  if (u.verdict !== 'within-budget' || u.pct > 0.5) throw new Error(`selftest:199 像素應 within-budget,得到 ${u.verdict} ${u.pct}%`)
  if (o.verdict !== 'content-change' || o.pct <= 0.5) throw new Error(`selftest:201 像素應 content-change,得到 ${o.verdict} ${o.pct}%`)
  if (!nothingCompared([{ verdict: 'new-scenario' }]) || !nothingCompared([]) || nothingCompared([{ verdict: 'new-scenario' }, { verdict: 'identical' }])) throw new Error('selftest:一張參考圖都沒讀到要紅,有一張比到就不算')
  if (classifyDiff(base, mk()).verdict !== 'identical') throw new Error('selftest:相同圖應判 identical')
  // 最大一塊兩面:百分比都遠低於 0.5%。16 → within-budget;17 → content-change;整塊很淡(#f5f5f5,感知門檻 0.1 看不到)→ content-change,而且差異圖畫得出那一塊
  const block = (n) => mk((p) => { for (let k = 0; k < n; k++) ink(p, 50 + (k % 6), 50 + (k / 6 | 0)) })
  const pale = mk((p) => { for (let y = 60; y < 72; y++) for (let x = 60; x < 72; x++) { const i = (y * 200 + x) * 4; p.data[i] = p.data[i + 1] = p.data[i + 2] = 0xf5 } })
  for (const [name, png, want] of [['一塊 16 像素', block(16), 'within-budget'], ['一塊 17 像素', block(17), 'content-change'], ['很淡的一塊 12×12', pale, 'content-change']]) {
    const got = classifyDiff(base, png)
    if (got.verdict !== want || got.pct > 0.5) throw new Error(`selftest:${name}應 ${want},得到 ${got.verdict} ${got.pct}%`)
  }
  const drawn = classifyDiff(base, pale).diff.data, at = (66 * 200 + 66) * 4
  if (drawn[at] !== 255 || drawn[at + 1] !== 0) throw new Error('selftest:很淡的那一塊在差異圖上要標紅')
  // 感知門檻下 0 ≠ 逐像素 0:一個像素只差 8/255,pixelmatch 0.1 判 identical,逐像素數必須是 1、指紋必須不同
  const faint = mk((p) => { p.data[0] = 247 })
  if (classifyDiff(base, faint).verdict !== 'identical') throw new Error('selftest:8/255 的單一像素應落在感知門檻下(identical)—— 對照組失效')
  if (exactChangedPixels(base, faint) !== 1) throw new Error(`selftest:逐像素應數到 1,得到 ${exactChangedPixels(base, faint)}`)
  if (rgbaDigest(base) === rgbaDigest(faint) || rgbaDigest(base) !== rgbaDigest(mk())) throw new Error('selftest:像素指紋應分得出 faint、認得出相同圖')
  if (exactChangedPixels(base, new PNG({ width: 10, height: 10 })) !== null) throw new Error('selftest:尺寸不同的逐像素數應為 null')
  if (classifyDiff(base, new PNG({ width: 10, height: 10 })).verdict !== 'dimension-mismatch') throw new Error('selftest:尺寸不同應判 mismatch')
  // title → 目錄:精確、最長前綴、對不到回 null
  const index = buildStoryTitleIndex([
    { path: 'packages/design-system/src/components/FileViewer/file-viewer.stories.tsx', source: "export default { title: 'Design System/Components/FileViewer/展示' }" },
    { path: 'packages/design-system/src/patterns/element-anatomy/item-anatomy.stories.tsx', source: "const meta = { title: 'Design System/Patterns/Item Anatomy' }" },
    { path: 'packages/design-system/src/components/Select/select.stories.tsx', source: "title: 'Design System/Components/Select/展示'" },
    { path: 'packages/design-system/src/internal/SelectMenu/select-menu.stories.tsx', source: "title: 'Design System/Internal/SelectMenu/展示'" },
    { path: 'packages/design-system/src/components/DataTable/data-table.stories.tsx', source: "toast({ title: `已複製 SKU ${sku}` })\nconst meta: Meta<typeof DataTable> = { title: 'Design System/Components/DataTable/展示' }" },
  ])
  const cases = [
    ['design-system-components-fileviewer-展示--open-snapshot', 'packages/design-system/src/components/FileViewer'],
    ['design-system-patterns-item-anatomy--inline-action-hover-state', 'packages/design-system/src/patterns/element-anatomy'],
    ['design-system-components-select-展示--modes', 'packages/design-system/src/components/Select'],
    ['design-system-components-datatable-展示--pinned-columns', 'packages/design-system/src/components/DataTable'],
    ['design-system-components-selectmenu-展示--x', null],
    ['design-system-components-doesnotexist-展示--x', null],
  ]
  for (const [id, want] of cases) { const got = componentDirForStoryId(id, index); if (got !== want) throw new Error(`selftest:${id} 應對到 ${want},得到 ${got}`) }
  const captionFaces = selftestCaptionOnly()
  console.log(`✓ visual-baseline-diff-report selftest:門檻兩面(199/201 像素;一塊 16/17 像素、很淡的一塊)/ identical / mismatch / 門檻下有變 ≠ 逐像素相同(逐像素數 + 指紋)/ title 對應五面 / 只有說明字變 ${captionFaces} 面`)
}

function main() {
  if (SELFTEST) { selftest(); return }
  const scenarios = JSON.parse(readFileSync(join(ROOT, 'scripts/data/visual-assertions.json'), 'utf8')).scenarios || []
  const index = buildStoryTitleIndex(collectStoryFiles(join(ROOT, 'packages/design-system/src')))
  const OUT = outDirectory()
  mkdirSync(OUT, { recursive: true })
  const oldDir = mkdtempSync(join(tmpdir(), 'baseline-old-'))
  const oldBlocks = readExampleBlocks(OLD_BLOCKS)
  const newBlocks = readExampleBlocks(NEW_BLOCKS)
  const oldAligned = readAligned(OLD_ALIGNED, 'old')
  const newAligned = readAligned(NEW_ALIGNED, 'new')
  const alignPlan = {}
  const rows = []
  for (const scenario of scenarios) {
    const rel = `${CURATED}/${scenario.file}`
    const newPath = NEW_DIR ? join(NEW_DIR, scenario.file) : join(ROOT, rel)
    let oldBuf = null
    if (OLD_DIR) { const p = join(OLD_DIR, scenario.file); if (existsSync(p)) oldBuf = readFileSync(p) }
    else { try { oldBuf = gitBuffer(['show', `${OLD_REF}:${rel}`]) } catch { /* 舊圖不存在 */ } }
    if (!oldBuf) { rows.push({ file: scenario.file, id: scenario.id, verdict: 'new-scenario', note: `${OLD_DIR || OLD_REF} 沒有這張` }); continue }
    if (!existsSync(newPath)) { rows.push({ file: scenario.file, id: scenario.id, verdict: 'missing-new', note: '工作區沒有新圖(重拍失敗?)' }); continue }
    const newBuf = readFileSync(newPath)
    const oldPng = PNG.sync.read(oldBuf), newPng = PNG.sync.read(newBuf)
    if (WRITE_ALIGN_PLAN) {
      const entry = alignEntryOf(scenario.file, { bytes: oldBuf, png: oldPng, blocks: oldBlocks }, { bytes: newBuf, png: newPng, blocks: newBlocks })
      if (entry) alignPlan[scenario.file] = entry
      continue
    }
    const c = classifyDiff(oldPng, newPng)
    const dir = componentDirForStoryId(scenario.id, index)
    // 歸因區間:給了 --since-ref 就用 ref..HEAD(精確);沒給就退回舊圖 blob 的最後 commit 日期
    const baselineDate = SINCE_REF ? null : (git(['log', '-1', '--format=%ad', '--date=short', OLD_REF, '--', rel]).trim() || null)
    const range = SINCE_REF ? [`${SINCE_REF}..HEAD`] : (baselineDate ? [`--since=${baselineDate}`] : [])
    const componentCommits = dir ? git(['log', '--oneline', ...range, '--', dir]).trim().split('\n').filter(Boolean) : []
    const sharedCommits = git(['log', '--oneline', ...range, '--', ...SHARED_LAYER_DIRS]).trim().split('\n').filter(Boolean)
    let verdict = c.verdict
    if (c.verdict === 'content-change') verdict = !dir ? 'unmapped' : componentCommits.length ? 'approved-change-candidate' : 'suspicious'
    if (c.diff && c.verdict !== 'identical') writeFileSync(join(OUT, `${scenario.file.replace(/\.png$/, '')}.diff.png`), PNG.sync.write(c.diff))
    // exactChangedPixels / oldRgbaSha256:感知門檻下判 identical 的列也記逐像素變動數與參考圖指紋(BL-310 決定路要分出「門檻下有變」與「逐像素相同」)
    const changed = exactChangedPixels(oldPng, newPng)
    // 逐像素相同的那張沒有東西要證
    const captionOnly = changed === 0 ? null : captionOnlyOf(scenario.file, { bytes: oldBuf, png: oldPng, blocks: oldBlocks, aligned: oldAligned }, { bytes: newBuf, png: newPng, blocks: newBlocks, aligned: newAligned })
    rows.push({ file: scenario.file, id: scenario.id, verdict, pct: c.pct, largestBlock: c.largestBlock, exactChangedPixels: changed, oldRgbaSha256: rgbaDigest(oldPng), newRgbaSha256: rgbaDigest(newPng), captionOnly, componentDir: dir, sinceRef: SINCE_REF, baselineDate, componentCommits: componentCommits.slice(0, 8), sharedLayerCommits: sharedCommits.slice(0, 8) })
  }
  if (WRITE_ALIGN_PLAN) {
    writeAlignPlan(WRITE_ALIGN_PLAN, alignPlan)
    console.log(`✓ 要對齊重拍的:${Object.keys(alignPlan).length} 張 → ${WRITE_ALIGN_PLAN}`)
    return
  }
  const counts = rows.reduce((acc, r) => { acc[r.verdict] = (acc[r.verdict] || 0) + 1; return acc }, {})
  const report = { generatedAt: new Date().toISOString(), oldSource: OLD_DIR || OLD_REF, sinceRef: SINCE_REF, budgetPct: PIXEL_DIFF_PCT_BUDGET, budgetBlock: PIXEL_DIFF_BLOCK_BUDGET, counts, scenarios: rows }
  writeFileSync(join(OUT, 'report.json'), JSON.stringify(report, null, 2) + '\n')
  const md = ['# 視覺 baseline 重拍歸因(同渲染器:參考 commit 重拍 vs HEAD 重拍)', '', `舊圖來源:\`${OLD_DIR || OLD_REF}\`;歸因區間:\`${SINCE_REF ? SINCE_REF + '..HEAD' : '依舊圖日期'}\`;門檻 ${PIXEL_DIFF_PCT_BUDGET}% 或一塊 ${PIXEL_DIFF_BLOCK_BUDGET} 像素;統計:${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(' / ')}`, '',
    '| 分類 | 圖 | 差異% | 最大一塊 | 元件 | 元件 commit(區間內) | 共用層 commit(區間內) |', '|---|---|---|---|---|---|---|',
    ...rows.filter((r) => r.verdict !== 'identical').sort((a, b) => (b.pct || 0) - (a.pct || 0)).map((r) =>
      `| ${r.verdict} | ${r.file} | ${r.pct ?? '-'} | ${r.largestBlock ?? '-'} | ${r.componentDir || '(對不到)'} | ${(r.componentCommits || []).length ? r.componentCommits.map((c) => `\`${c.slice(0, 8)}\``).join(' ') : '(無)'} | ${(r.sharedLayerCommits || []).length ? r.sharedLayerCommits.map((c) => `\`${c.slice(0, 8)}\``).join(' ') : '(無)'} |`)]
  const captions = rows.filter((r) => r.captionOnly?.proven)
  md.push('', `只有說明字或規格表間距變、元件逐像素沒變(AI 自己看過就換,核准清單寫 captionOnly: true):${captions.length ? captions.map((r) => r.file).join('、') : '沒有'}`)
  writeFileSync(join(OUT, 'summary.md'), md.join('\n') + '\n')
  console.log(`✓ 歸因報告:${JSON.stringify(counts)} → ${OUT}/summary.md`)
  // 檔頭寫「正式跑時 suspicious / unmapped / missing-new 出現即 exit 1」,但 2026-09-23 之前這裡只印警告、結束碼永遠 0 ——
  // 註解裡的斷言程式沒執行(M37)。現在真的紅;new-scenario(參考樹沒有這則 story = HEAD 新增的場景)是正常演進,只提示。
  if (BLOCKING_VERDICTS.some((verdict) => counts[verdict])) {
    console.log('✗ 有 suspicious / unmapped / dimension-mismatch / missing-new —— 這些不得直接接受,先查出原因(exit 1)')
    process.exitCode = 1
  }
  // 每一張都「參考樹沒有」= 參考圖一張都沒讀到(夾給錯、參考版拿不到),不是全部新增
  if (nothingCompared(rows)) {
    console.log(`✗ INSTRUMENT-FAIL:${rows.length} 張裡沒有一張讀得到參考圖(${OLD_DIR || OLD_REF})—— 一張都沒比到,不是通過`)
    process.exitCode = 1
  } else if (counts['new-scenario']) console.log(`ⓘ ${counts['new-scenario']} 張是 HEAD 新增、參考樹沒有的場景(new-scenario):沒有同渲染器對照,接受前用 story 本身判斷`)
}

// 2026-10-14:審核包(visual-baseline-review-package.mjs)要 import classifyDiff 用同一個門檻與分類 —— 被 import 時不得自己跑起來
// 比 realpath 不比字面路徑:經 symlink(macOS /tmp → /private/tmp)呼叫時字面不等,main 會靜默不跑、結束碼 0 —— 那是假綠
const invokedDirectly = (() => { try { return Boolean(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)) } catch { return false } })()
if (invokedDirectly) main()
