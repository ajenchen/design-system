#!/usr/bin/env node
/**
 * DataTable 逐像素基準對照 —— 兩份 Storybook 靜態建置,逐則比「畫得出表格的範例」:
 *   ① 每個元素的位置與大小(到 0.01px)② 每個元素的 class / style 屬性 ③ 整頁截圖逐像素。
 *
 * 為什麼有這支(2026-12-01,BL-159 第一步驗證;governance/planning/2026-12-01-datatable-row-height.md):
 *   「既有表格的畫面不變」原本拿 data-table-invariants 的 I7 / I14 當證據:I7 容差 ±1、只量一列,I14 最早那一條取最矮的列,
 *   1px 的列高差量不到。第一步是另外用這支(當時在交接資料夾)把基準 f9c2ad45 與交付各建一份、逐則比出 0 差。
 *   第二步(BL-168)會動到每一張表的列高,開工前要先把這支做成閘(規劃檔「第二步 › 第 0 項」)。
 *
 * 要保證的性質(逐字):**候選建置裡「畫面有變的範例集合」等於事先宣告的那個集合 —— 沒宣告的一則都不能變,宣告了的每一則都要真的變。**
 * 不宣告(預設)= 一則都不能變。
 *
 * 用法:
 *   node scripts/data-table-baseline-compare.mjs --a=<基準建置> [--b=storybook-static] [--set=stories,stories-lg,matrix,edit]
 *        [--expect=<json>] [--class-map=<json>] [--out=<目錄>] [--all-stories] [--globals=<storybook globals>] [--only=<字串>] [--limit=N] [--inject-b=<css>]
 *   node scripts/data-table-baseline-compare.mjs --a=<任一份建置> --self-check     # 儀器對照組,見下
 *
 *   --a / --b    兩份 `npm run build-storybook` 的輸出目錄。基準 = 在基準 commit 的乾淨副本上,同一台機器、同一套指令建的那一份
 *                (不同機器的字型光柵不同,逐像素比沒有意義)。--b 預設是工作樹的 storybook-static。
 *   --set        要比哪幾組(預設四組都比):
 *                  stories     兩份建置都有、而且畫得出表格的範例(標準密度)。候選 = 範例檔原文提到表格的 + apps/ 底下的;
 *                              DataTable 自己的範例與讀列高 token 的幾則(欄寬把手、密度、uiSize)就算當下沒畫出表格也比。
 *                              --all-stories = 不用候選條件,每一則都開來看有沒有表格(約 1,250 則,慢,但不會漏)。
 *                  stories-lg  DataTable 自己的範例 × 寬鬆密度(globals=density:lg)。
 *                  matrix      第一行夾具(展示「first-line-matrix」,test-only)的 52 組:sm / md / lg × 固定 / 自動 × 標準 / 寬鬆 ×
 *                              註冊欄型 14、自訂格 20、公開寫法 7,另加巢狀列、釘選、錯誤訊息、就地編輯、試算表、單選、拖曳、空的多行格。
 *                  edit        同一個夾具 63 組:真的點第一列那一格進編輯,再比(編輯框的第一行、列高)。
 *   --expect     宣告「預期會變」的清單:{ "changed": ["<組>|<範例 id 或夾具標籤>", …], "reason": "…" }。
 *                沒宣告卻變了 → 紅;宣告了卻沒變 → 也紅(清單過期)。
 *   --class-map  預期的機械式 class 替換:[["<正規式>", "<替換>"], …],比 class 前先套在候選那一邊
 *                (例:第一步把列高 class 從 h-table-row-md 換成讀變數的寫法,畫面不變,不該算差異)。
 *   --out        輸出目錄(預設不寫檔):result.jsonl(每則一行)、changed.json(有變的清單,可直接當下一次的 --expect 起點)、
 *                shots/(有變的每一則各存基準 / 候選兩張整頁截圖)。
 *   --globals    stories 那一組要帶的 Storybook globals(例:theme:dark);不給 = 預設主題、標準密度。
 *   --only       只比鍵裡含這個字串的項目(鍵 = 「<組>|<範例 id 或夾具標籤>」);--limit = 只比前 N 項。兩者都是縮小範圍用,正式結論要全跑。
 *   --inject-b   只在候選那一邊注入一段 CSS 再量(對照組用)。
 *   --self-check 儀器對照組(M32「綠燈當證據之前先證明它會紅」):同一份建置自己比自己必須 0 差;候選那邊注入「每列 +1px」
 *                與「格子內容下移 0.5px」各一次,取樣的每一則都必須被判成有變。三項都成立才 exit 0。
 *
 * 結束碼:0 = 有變的集合與宣告相符;1 = 不符(印出多變的與該變沒變的);2 = 儀器失效(開不了、量不到、一則都沒比到)。
 *
 * 量法的邊界(照實寫):
 *   - 每則範例只量「載入後靜止」的那一格畫面(edit 組多一個點擊)。要互動才出現的表格(點了才開的對話框)不在這支的範圍。
 *   - 幾何簽章在「無限動畫停在第 0 毫秒」之後才取(lib/launch-browser.mjs prepareStableScreenshot),轉圈圖示不會造成假差異。
 *   - 像素比對是逐位元組;遠端示範圖由 lib/launch-browser.mjs 的 openStory 換成固定圖樣,不受網路影響。
 *   - 深色主題沒有另外比(列高、對齊不分主題);要比就加 --globals。
 */
import { createServer } from 'node:http'
import { appendFileSync, createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, extname, join, normalize, resolve } from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { launchBrowser, openStory, prepareStableScreenshot, settleAfterInteraction } from './lib/launch-browser.mjs'
import { installShiftedDate } from './lib/shifted-date.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(ROOT, 'package.json'))
const { PNG } = require('pngjs')

const arg = (name, dflt = null) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : (process.argv.includes(`--${name}`) ? true : dflt)
}
const A = arg('a') ? resolve(arg('a')) : null
const B = resolve(arg('b') ?? join(ROOT, 'storybook-static'))
const SETS = String(arg('set') ?? 'stories,stories-lg,matrix,edit').split(',').map((s) => s.trim()).filter(Boolean)
const OUT = arg('out') ? resolve(arg('out')) : null
const ONLY = arg('only')
const LIMIT = arg('limit') ? Number(arg('limit')) : Infinity
const ALL_STORIES = arg('all-stories') === true
const GLOBALS = arg('globals')
const INJECT_B = typeof arg('inject-b') === 'string' ? arg('inject-b') : null
const SELF_CHECK = arg('self-check') === true
const EXPECT = arg('expect') ? JSON.parse(readFileSync(resolve(arg('expect')), 'utf8')) : { changed: [] }
const CLASS_MAP = (arg('class-map') ? JSON.parse(readFileSync(resolve(arg('class-map')), 'utf8')) : []).map(([re, to]) => [new RegExp(re, 'g'), to])

const fail = (code, message) => { console.error(message); process.exit(code) }
if (!A) fail(2, '✗ 用法:node scripts/data-table-baseline-compare.mjs --a=<基準建置> [--b=<候選建置>](見檔頭)')
for (const [name, dir] of [['--a', A], ['--b', B]]) {
  if (!existsSync(join(dir, 'index.json')) || !existsSync(join(dir, 'iframe.html'))) fail(2, `✗ INSTRUMENT-FAIL:${name} ${dir} 不是一份完整的 Storybook 建置(缺 index.json / iframe.html)`)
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
const isCandidate = (e) => ALL_STORIES || /^\.\/apps\//.test(e.importPath) || CANDIDATE_SOURCE.test(sourceOf(e.importPath)) || FORCED_SOURCE.test(e.importPath)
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
const serve = (dir) => new Promise((done) => {
  const s = createServer((req, res) => {
    let p = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^\/+/, '')
    if (p === '') p = 'index.html'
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

let browser = null; let page = null
async function boot() {
  try { await browser?.close() } catch { /* 已關 */ }
  browser = await launchBrowser()
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await installShiftedDate(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
}

// 頁面端:每個元素的幾何(到 0.01px)、class、style;幾張表、幾列資料列
const signature = () => page.evaluate(() => {
  const geo = []; const cls = []; const sty = []
  for (const root of [...document.body.children].filter((el) => !/^(SCRIPT|STYLE|LINK)$/.test(el.tagName))) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT)
    for (let el = root; el; el = walker.nextNode()) {
      const r = el.getBoundingClientRect()
      geo.push(`${el.tagName}|${el.getAttribute('role') ?? ''}|${r.x.toFixed(2)},${r.y.toFixed(2)},${r.width.toFixed(2)},${r.height.toFixed(2)}`)
      cls.push(el.getAttribute('class') ?? '')
      sty.push(el.getAttribute('style') ?? '')
    }
  }
  return { geo, cls, sty, tables: document.querySelectorAll('[data-data-table-outer]').length, dataRows: document.querySelectorAll('[data-data-table-outer] [role="row"][data-row-index]').length }
})
/** 開這一則(edit 組多一個點擊),回傳畫面上有幾張表。只開不拍:沒有表格的範例到這裡為止,不必走截圖前的穩定步驟 */
async function open(origin, it, inject) {
  await openStory(page, urlOf(origin, it), { settleFrames: 10, timeoutMs: 45000 })
  if (it.click) { await page.click(it.click, { position: { x: 20, y: 12 } }); await settleAfterInteraction(page, { frames: 10 }) }
  if (inject) { await page.addStyleTag({ content: inject }); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))) }
  return page.evaluate(() => document.querySelectorAll('[data-data-table-outer]').length)
}
/** 對「現在開著的這一頁」取幾何簽章與整頁截圖 */
async function capture(it) {
  // 先把無限動畫停在第 0 毫秒、等靜止,再取幾何與截圖(轉圈圖示的相位不進簽章)
  await prepareStableScreenshot(page, { label: it.key })
  const sig = await signature()
  const png = await page.screenshot({ fullPage: true, animations: 'disabled', caret: 'hide' })
  return { sig, png }
}
async function load(origin, it, inject) {
  await open(origin, it, inject)
  return capture(it)
}
function pixelDiff(a, b) {
  if (a.equals(b)) return { diff: 0 }
  const pa = PNG.sync.read(a); const pb = PNG.sync.read(b)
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
const mapClass = (c) => CLASS_MAP.reduce((s, [re, to]) => s.replace(re, to), c)

/** 比一則。回傳 { key, status: 'same' | 'changed' | 'no-table', … };開不了 / 量不到 → 丟例外(呼叫端重開瀏覽器再試一次) */
async function compareOne(originA, originB, it, { injectB = null } = {}) {
  const tablesA = await open(originA, it, null)
  if (!it.forced && tablesA === 0) {
    // 基準沒有表格:候選有才算(新加的表格 = 有變),兩邊都沒有就略過
    const tablesB = await open(originB, it, null)
    if (tablesB === 0) return { key: it.key, status: 'no-table' }
    const b0 = await capture(it)
    const a0 = await load(originA, it, null)
    return { key: it.key, status: 'changed', tables: `0 → ${tablesB}`, note: '候選多了表格', shots: { a: a0.png, b: b0.png } }
  }
  const a = await capture(it)
  const b = await load(originB, it, injectB)
  const n = Math.min(a.sig.geo.length, b.sig.geo.length)
  const geo = []; const cls = []; const sty = []
  for (let i = 0; i < n; i++) {
    if (a.sig.geo[i] !== b.sig.geo[i]) geo.push(`#${i} ${a.sig.geo[i]} → ${b.sig.geo[i]}`)
    if (a.sig.cls[i] !== mapClass(b.sig.cls[i])) cls.push(`#${i} «${a.sig.cls[i].slice(0, 140)}» → «${b.sig.cls[i].slice(0, 140)}»`)
    if (a.sig.sty[i] !== b.sig.sty[i]) sty.push(`#${i} «${a.sig.sty[i].slice(0, 120)}» → «${b.sig.sty[i].slice(0, 120)}»`)
  }
  const px = pixelDiff(a.png, b.png)
  const elements = a.sig.geo.length === b.sig.geo.length ? a.sig.geo.length : `${a.sig.geo.length} → ${b.sig.geo.length}`
  const changed = geo.length > 0 || cls.length > 0 || sty.length > 0 || px.diff !== 0 || a.sig.geo.length !== b.sig.geo.length
  return {
    key: it.key, status: changed ? 'changed' : 'same', tables: a.sig.tables, dataRows: a.sig.dataRows, elements,
    geoDiff: geo.length, classDiff: cls.length, styleDiff: sty.length, pixelDiff: px.diff, pixelBox: px.box ?? undefined, pixelMaxDelta: px.maxDelta ?? undefined,
    samples: changed ? { geo: geo.slice(0, 4), cls: cls.slice(0, 3), sty: sty.slice(0, 3) } : undefined,
    shots: changed ? { a: a.png, b: b.png } : undefined,
  }
}
async function compareWithRetry(originA, originB, it, options) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try { return await compareOne(originA, originB, it, options) } catch (error) {
      if (attempt === 1) return { key: it.key, status: 'error', error: String(error?.message ?? error).slice(0, 400) }
      await boot()
    }
  }
}
const describe = (r) => r.status === 'same' ? `✓ 相同 ${r.key} :: 表 ${r.tables} 元素 ${r.elements}`
  : r.status === 'changed' ? `✗ 有變 ${r.key} :: ${r.note ?? `元素 ${r.elements} 幾何 ${r.geoDiff} class ${r.classDiff} style ${r.styleDiff} 像素 ${r.pixelDiff}${r.pixelBox ? ` 範圍 ${r.pixelBox.join(',')}` : ''}${r.samples?.geo?.[0] ? ` ${r.samples.geo[0]}` : ''}${r.samples?.cls?.[0] ? ` ${r.samples.cls[0]}` : ''}`}`
    : r.status === 'error' ? `✗ 量不到 ${r.key} :: ${r.error}` : null

// ── 主流程 ───────────────────────────────────────────────────────────────────────────────────────────
const sa = await serve(A); const sb = await serve(B)
await boot()
const finish = async (code) => { try { await browser.close() } catch { /* 已關 */ } sa.close(); sb.close(); process.exit(code) }

if (SELF_CHECK) {
  // 取樣:畫得出表格、而且至少兩列資料列的 DataTable 範例(列數不夠,「每列 +1px」沒有東西可以被擠開)
  const sample = []
  for (const e of both.filter((s) => DATATABLE_ID.test(s.id) && s.id !== FIXTURE)) {
    if (sample.length >= (Number.isFinite(LIMIT) ? LIMIT : 6)) break
    const it = { key: `self-check|${e.id}`, set: 'stories', storyId: e.id, forced: true }
    try { const { sig } = await load(sb.origin, it, null); if (sig.tables > 0 && sig.dataRows >= 2) sample.push(it) } catch { await boot() }
  }
  if (sample.length === 0) { console.error('✗ INSTRUMENT-FAIL:取不到任何一則「有表格、至少兩列」的 DataTable 範例'); await finish(2) }
  const run = async (label, originA, injectB) => {
    const out = []
    for (const it of sample) out.push(await compareWithRetry(originA, sb.origin, it, { injectB }))
    const changed = out.filter((r) => r.status === 'changed').length; const errors = out.filter((r) => r.status === 'error')
    console.log(`${label}:${sample.length} 則裡 ${changed} 則有變${errors.length ? `、${errors.length} 則量不到(${errors[0].error})` : ''}`)
    return { changed, errors: errors.length }
  }
  const aa = await run('① 同一份建置自己比自己(應 0 則有變)', sb.origin, null)
  const plus1 = await run('② 候選注入「每列 +1px」(應每一則都有變)', sb.origin, '[data-data-table-outer] [role="row"][data-row-index]{margin-bottom:1px!important}')
  const half = await run('③ 候選注入「格子內容下移 0.5px」(應每一則都有變)', sb.origin, '[data-data-table-outer] [role="row"][data-row-index] > *{transform:translateY(0.5px)}')
  if (aa.errors || plus1.errors || half.errors) { console.error('✗ INSTRUMENT-FAIL:對照組有量不到的範例'); await finish(2) }
  const ok = aa.changed === 0 && plus1.changed === sample.length && half.changed === sample.length
  console.log(ok ? `✅ 儀器對照組成立(${sample.length} 則)` : '✗ 儀器對照組不成立 —— 這支的結果不能當證據')
  await finish(ok ? 0 : 1)
}

const items = plan()
if (items.length === 0) { console.error('✗ INSTRUMENT-FAIL:沒有任何要比的項目(--set / --only 把範圍篩空了)'); await finish(2) }
if (OUT) { mkdirSync(join(OUT, 'shots'), { recursive: true }); writeFileSync(join(OUT, 'result.jsonl'), '') }
const totals = { planned: items.length, same: 0, changed: 0, noTable: 0, errors: 0 }
const changedKeys = []
for (const it of items) {
  const r = await compareWithRetry(sa.origin, sb.origin, it, { injectB: INJECT_B })
  if (r.status === 'same') totals.same += 1
  else if (r.status === 'changed') { totals.changed += 1; changedKeys.push(r.key) }
  else if (r.status === 'no-table') totals.noTable += 1
  else totals.errors += 1
  const { shots, ...record } = r
  if (OUT) {
    appendFileSync(join(OUT, 'result.jsonl'), JSON.stringify(record) + '\n')
    if (shots) { const safe = r.key.replace(/[^a-z0-9-]/gi, '_').slice(-100); writeFileSync(join(OUT, 'shots', `${safe}.a.png`), shots.a); writeFileSync(join(OUT, 'shots', `${safe}.b.png`), shots.b) }
  }
  const line = describe(r)
  if (line) console.log(line)
}
const expected = new Set(EXPECT.changed ?? [])
const unexpected = changedKeys.filter((k) => !expected.has(k))
const planned = new Set(items.map((it) => it.key))
const stale = [...expected].filter((k) => planned.has(k) && !changedKeys.includes(k))
if (OUT) writeFileSync(join(OUT, 'changed.json'), JSON.stringify({ changed: changedKeys, reason: '' }, null, 2) + '\n')
console.log(`\n== 總計 ${JSON.stringify(totals)}`)
if (onlyA.length || onlyB.length) console.log(`(只在基準的範例 ${onlyA.length} 則、只在候選的 ${onlyB.length} 則,無從比對${onlyB.length ? `:候選新增 ${onlyB.slice(0, 8).join(', ')}${onlyB.length > 8 ? ' …' : ''}` : ''})`)
if (totals.errors > 0 || totals.same + totals.changed === 0) { console.error(`✗ INSTRUMENT-FAIL:${totals.errors} 則量不到、實際比到 ${totals.same + totals.changed} 則 —— 沒比到不是通過`); await finish(2) }
if (unexpected.length) console.error(`✗ 沒宣告卻有變 ${unexpected.length} 則:\n   ${unexpected.join('\n   ')}`)
if (stale.length) console.error(`✗ 宣告會變卻沒變 ${stale.length} 則(清單過期):\n   ${stale.join('\n   ')}`)
if (unexpected.length === 0 && stale.length === 0) console.log(`✅ 有變的 ${changedKeys.length} 則與宣告相符(比到 ${totals.same + totals.changed} 則、沒有表格略過 ${totals.noTable} 則)`)
await finish(unexpected.length || stale.length ? 1 : 0)
