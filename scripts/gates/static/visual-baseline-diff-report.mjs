#!/usr/bin/env node
/**
 * @takes-over packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「基準圖審核頁:只放這次 PR 裡元件、範例或規格有變的那幾張,裁出變了的那一塊並附依據(哪次決策 / 哪條規格);已拍板決定造成、歸因只來自該決定 commit 的圖,AI 依決定自動套用,不放進審核頁(證不出只來自該決定的照舊放進來;決定沒講到、由 AI 推的細節照第 2 點給看);「這次改了什麼」用同一台機器拍 main 與 PR 頭比對,不用審核包的舊基準圖。Storybook 說明文字、規格頁間距、舊基準圖落後、字型邊緣差異由 AI 逐張自查後自己換,不放上頁、不問 user、也不請 user 順便一起答應。自查 = 同一台機器拍兩版,範例的樣子與結構都沒變才算;範例裡的元件變了就放上頁。依據:user 2026-12-22 在頁上問說明文字造成的畫面變動「按照規範不需要給我看吧？」(待辦正本 BL-540)。這些圖本機同機比對、不等 CI:合回點建置完就拍、就給 user,CI 同時在背景跑;修 CI 動到畫面才補那幾張重看。基準圖候選也由同一支 `scripts/gates/static/user-review-page.mjs` 算(上一個發布 tag 以來有變的每一張),不給看的理由同樣寫帳本 `reviewPage`。」
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「歸因只來自該決定 commit 的圖」
 * @gate-contract
 *   保證: 重拍後的每一張 curated baseline 與參考 commit 在**同一個渲染器**下的差異都有名字(identical / within-budget /
 *        approved-change-candidate + commit / suspicious / unmapped / new-scenario / missing-new),沒有一張可以默默被接受。
 *   紅: --selftest 在 200×200 的合成圖上驗門檻兩面:201 個差異像素(> 0.5%)必判 content-change、199 個必判 within-budget;
 *       尺寸不同必判 dimension-mismatch;story title → 元件目錄的對應五格(精確 / 最長前綴 / 對不到回 null)任一格錯即 throw。
 *       正式跑時 suspicious / unmapped / missing-new 出現即 exit 1。(真實資料的對照組 2026-09-22 手動跑過:複製 curated
 *       一份 = 124 張 identical、塗黑一張 = 只指名那一張;那不在 selftest 裡,以免 PR 閘扛 124 張 PNG 的比對。)
 *   綠: 分類比的是 pixelmatch 的差異像素數 —— 同一份 old/new 逐張恆同,不是抽籤;selftest 的相同圖必判 identical,
 *       門檻邊界兩側各驗一次,重複跑結果相同。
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
 * 分類(門檻沿用 visual-audit 的 0.5%,不另訂):
 *   identical                 0 差異像素
 *   within-budget             有差異但 ≤ 0.5%(同渲染器下的殘餘噪音,例如動畫時序)
 *   approved-change-candidate > 0.5%,且該元件源碼在 since-ref..HEAD 有 commit → 附 commit,給人看圖拍板
 *   suspicious                > 0.5%,但該元件源碼沒改(共用層可能改了)→ 先查出原因,查不出不接受
 *   unmapped                  story id 對不到元件目錄 → 列出來,不得默默歸類
 *   new-scenario / missing-new 參考沒有這張 / 新圖缺
 *
 * 用法:node scripts/gates/static/visual-baseline-diff-report.mjs --old-dir <參考重拍目錄> --since-ref <參考 commit> --out <dir>
 *      [--new-dir <dir>] [--selftest]
 *   沒給 --old-dir 時退回 git <old-ref>(預設 HEAD)的 curated 圖 —— 只適合「同渲染器」的情況(例如重拍後驗證穩定性)。
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'
import pixelmatch from 'pixelmatch'
import { runClosedGit } from '../../../packages/governance/src/closed-tool-execution.mjs'
import { resolveRuntimeEvidencePath } from '../../lib/governance-runtime-evidence.mjs'
import { PIXEL_DIFF_PCT_BUDGET } from '../../lib/visual-audit-exit-policy.mjs'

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

/** 純函式:兩張同尺寸 PNG 的差異比例與分類(不含 git,好測)。同渲染器前提下,> 門檻 = 內容變了。 */
export function classifyDiff(oldPng, newPng, budget = PIXEL_DIFF_PCT_BUDGET) {
  if (oldPng.width !== newPng.width || oldPng.height !== newPng.height) {
    return { pct: null, diffPixels: null, verdict: 'dimension-mismatch', diff: null }
  }
  const { width, height } = oldPng
  const diff = new PNG({ width, height })
  const diffPixels = pixelmatch(oldPng.data, newPng.data, diff.data, width, height, { threshold: PIXELMATCH_THRESHOLD })
  const pct = Number(((diffPixels / (width * height)) * 100).toFixed(3))
  if (diffPixels === 0) return { pct: 0, diffPixels: 0, verdict: 'identical', diff }
  return { pct, diffPixels, verdict: pct > budget ? 'content-change' : 'within-budget', diff }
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

function selftest() {
  const mk = (paint) => { const p = new PNG({ width: 200, height: 200 }); p.data.fill(255); paint?.(p); return p }
  const ink = (p, x, y) => { const i = (y * 200 + x) * 4; p.data[i] = p.data[i + 1] = p.data[i + 2] = 0 }
  const base = mk()
  // 門檻兩面:0.5% of 40000 = 200 像素。199 → within-budget;201 → content-change
  const under = mk((p) => { for (let k = 0; k < 199; k++) ink(p, k % 200, (k / 200 | 0) + 10) })
  const over = mk((p) => { for (let k = 0; k < 201; k++) ink(p, k % 200, (k / 200 | 0) + 10) })
  const u = classifyDiff(base, under), o = classifyDiff(base, over)
  if (u.verdict !== 'within-budget' || u.pct > 0.5) throw new Error(`selftest:199 像素應 within-budget,得到 ${u.verdict} ${u.pct}%`)
  if (o.verdict !== 'content-change' || o.pct <= 0.5) throw new Error(`selftest:201 像素應 content-change,得到 ${o.verdict} ${o.pct}%`)
  if (classifyDiff(base, mk()).verdict !== 'identical') throw new Error('selftest:相同圖應判 identical')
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
  console.log('✓ visual-baseline-diff-report selftest:門檻兩面(199/201 像素) / identical / mismatch / 門檻下有變 ≠ 逐像素相同(逐像素數 + 指紋)/ title 對應五面')
}

function main() {
  if (SELFTEST) { selftest(); return }
  const scenarios = JSON.parse(readFileSync(join(ROOT, 'scripts/data/visual-assertions.json'), 'utf8')).scenarios || []
  const index = buildStoryTitleIndex(collectStoryFiles(join(ROOT, 'packages/design-system/src')))
  const OUT = outDirectory()
  mkdirSync(OUT, { recursive: true })
  const oldDir = mkdtempSync(join(tmpdir(), 'baseline-old-'))
  const rows = []
  for (const scenario of scenarios) {
    const rel = `${CURATED}/${scenario.file}`
    const newPath = NEW_DIR ? join(NEW_DIR, scenario.file) : join(ROOT, rel)
    let oldBuf = null
    if (OLD_DIR) { const p = join(OLD_DIR, scenario.file); if (existsSync(p)) oldBuf = readFileSync(p) }
    else { try { oldBuf = gitBuffer(['show', `${OLD_REF}:${rel}`]) } catch { /* 舊圖不存在 */ } }
    if (!oldBuf) { rows.push({ file: scenario.file, id: scenario.id, verdict: 'new-scenario', note: `${OLD_DIR || OLD_REF} 沒有這張` }); continue }
    if (!existsSync(newPath)) { rows.push({ file: scenario.file, id: scenario.id, verdict: 'missing-new', note: '工作區沒有新圖(重拍失敗?)' }); continue }
    const oldPng = PNG.sync.read(oldBuf), newPng = PNG.sync.read(readFileSync(newPath))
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
    rows.push({ file: scenario.file, id: scenario.id, verdict, pct: c.pct, exactChangedPixels: exactChangedPixels(oldPng, newPng), oldRgbaSha256: rgbaDigest(oldPng), newRgbaSha256: rgbaDigest(newPng), componentDir: dir, sinceRef: SINCE_REF, baselineDate, componentCommits: componentCommits.slice(0, 8), sharedLayerCommits: sharedCommits.slice(0, 8) })
  }
  const counts = rows.reduce((acc, r) => { acc[r.verdict] = (acc[r.verdict] || 0) + 1; return acc }, {})
  const report = { generatedAt: new Date().toISOString(), oldSource: OLD_DIR || OLD_REF, sinceRef: SINCE_REF, budgetPct: PIXEL_DIFF_PCT_BUDGET, counts, scenarios: rows }
  writeFileSync(join(OUT, 'report.json'), JSON.stringify(report, null, 2) + '\n')
  const md = ['# 視覺 baseline 重拍歸因(同渲染器:參考 commit 重拍 vs HEAD 重拍)', '', `舊圖來源:\`${OLD_DIR || OLD_REF}\`;歸因區間:\`${SINCE_REF ? SINCE_REF + '..HEAD' : '依舊圖日期'}\`;門檻 ${PIXEL_DIFF_PCT_BUDGET}%;統計:${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(' / ')}`, '',
    '| 分類 | 圖 | 差異% | 元件 | 元件 commit(區間內) | 共用層 commit(區間內) |', '|---|---|---|---|---|---|',
    ...rows.filter((r) => r.verdict !== 'identical').sort((a, b) => (b.pct || 0) - (a.pct || 0)).map((r) =>
      `| ${r.verdict} | ${r.file} | ${r.pct ?? '-'} | ${r.componentDir || '(對不到)'} | ${(r.componentCommits || []).length ? r.componentCommits.map((c) => `\`${c.slice(0, 8)}\``).join(' ') : '(無)'} | ${(r.sharedLayerCommits || []).length ? r.sharedLayerCommits.map((c) => `\`${c.slice(0, 8)}\``).join(' ') : '(無)'} |`)]
  writeFileSync(join(OUT, 'summary.md'), md.join('\n') + '\n')
  console.log(`✓ 歸因報告:${JSON.stringify(counts)} → ${OUT}/summary.md`)
  // 檔頭寫「正式跑時 suspicious / unmapped / missing-new 出現即 exit 1」,但 2026-09-23 之前這裡只印警告、結束碼永遠 0 ——
  // 註解裡的斷言程式沒執行(M37)。現在真的紅;new-scenario(參考樹沒有這則 story = HEAD 新增的場景)是正常演進,只提示。
  if (BLOCKING_VERDICTS.some((verdict) => counts[verdict])) {
    console.log('✗ 有 suspicious / unmapped / dimension-mismatch / missing-new —— 這些不得直接接受,先查出原因(exit 1)')
    process.exitCode = 1
  }
  if (counts['new-scenario']) console.log(`ⓘ ${counts['new-scenario']} 張是 HEAD 新增、參考樹沒有的場景(new-scenario):沒有同渲染器對照,接受前用 story 本身判斷`)
}

// 2026-10-14:審核包(visual-baseline-review-package.mjs)要 import classifyDiff 用同一個門檻與分類 —— 被 import 時不得自己跑起來
// 比 realpath 不比字面路徑:經 symlink(macOS /tmp → /private/tmp)呼叫時字面不等,main 會靜默不跑、結束碼 0 —— 那是假綠
const invokedDirectly = (() => { try { return Boolean(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)) } catch { return false } })()
if (invokedDirectly) main()
