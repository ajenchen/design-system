#!/usr/bin/env node
/**
 * @implements packages/design-system/src/tokens/density/density.spec.md#Canonical 情境 3 「**保證:區塊裡每一顆 token = 整頁直接設成那個密度的值**」
 * @implements packages/design-system/src/tokens/density/density.spec.md#同一個元素帶兩種屬性 「**明寫的單軸屬性勝過 `data-density`**」
 * @gate-contract
 *   保證: 一塊用 data-density / data-ui-size / data-layout-space 換了密度的區塊,裡面每一顆 token 的值
 *        = 整頁直接設成那個密度時的值(逐 token 相等)。兩個方向都驗:寬鬆密度頁面裡鎖回標準密度、標準密度頁面裡局部放大。
 *   紅: 任一組合裡任一顆 token 跟「整頁該密度」的值不同 → 指名 token、組合、兩邊的值,exit 1。
 *   綠: 32 種組合(densityCases() 的 A–E 五類:單一屬性區塊 12、同元素雙屬性 8、整頁解耦 4、兩個單軸屬性 = 便捷屬性 2、
 *       兩層巢狀 6)× 量測範圍宣告的全部 token 都相等。期望值的解析規則 = resolveTiers()(density.spec.md「同一個元素帶兩種屬性」)。
 *       量測範圍 = 對外彙總檔展開 ∪ 分類表(token-registry.json)住處是 .css、彙總檔沒展開到的檔(measuredCss();2026-11-16 補:
 *       只被元件程式匯入的樣式檔依規則不進彙總檔,原本完全量不到 —— density.spec.md「局部覆蓋」的「保證到哪裡」)。
 *       分類表讀不到、或列出的 .css 住處不存在 → INSTRUMENT-FAIL(exit 1,不得當通過)。
 *   註: 純 CSS 計算,不開 storybook、不量時間;機器快慢不影響結果。
 *
 * 為什麼要有這支(2026-11-11):
 *   `uiSize.css`「鎖回標準密度」段寫著「md-lock subtree 必須與 root md 逐 token 相等」,
 *   但守它的 `token-creation-invariant.mjs` C5 只看「有寬鬆密度覆寫的名字有沒有出現在回復段」—— 那是代理,不是性質本身(M37)。
 *   實測兩種它看不到的缺口:
 *   (1) 有寬鬆密度覆寫、回復段沒有它的名字(當時是側欄的 `--sidebar-menu-icon-size`,C5 已知名單裡登記著;
 *       那一顆 2026-11-13 退場 —— 細列寬的圖示欄改由 SidebarProvider 外層設元件內變數 `--sidebar-rail-icon-slot`,不再跟密度走。
 *       對照組改成「把一個跟密度走的圖示欄加回來、不加回復」,重現同一種缺口);
 *   (2) 用 var() 組出來、只宣告在 `:root` 的值(例:`--sidebar-width-icon`)—— 瀏覽器在「宣告它的那個元素」上就把 var()
 *       代換掉,子孫繼承代換後的結果(W3C CSS Custom Properties Level 1:custom property 的 Computed value =
 *       「specified value with variables substituted」,https://www.w3.org/TR/css-variables-1/#defining-variables ;
 *       「custom properties resolve any var() functions in their values at computed-value time」,同文件 #cycles)。
 *       所以區塊換了密度,它的輸入跟著變、它自己不會重算 —— C5 根本不會檢查它,因為它沒有寬鬆密度覆寫。
 *   這支直接量性質:在真的瀏覽器裡,區塊裡的值 vs 整頁該密度的值。
 *
 * 跑法:
 *   node scripts/tests/test-density-subtree-token-parity.mjs              現況(要綠)
 *   node scripts/tests/test-density-subtree-token-parity.mjs --selftest   對照組:注入的缺陷(清單見 selftest())各自必紅且指名(衍生值那一種在側欄 sidebar.css 與多行輸入框 uiSize.css 各注入一次、各自指名;含「在主人根元素上量」那條;
 *                                                                    含「只被程式匯入、不進彙總檔的住處」那條與「分類表列了不存在的住處 = 儀器失效」),現況必綠
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launchBrowserOrSkip } from '../lib/launch-browser.mjs'
import { DS_ROOT, REGISTRY_PATH } from '../lib/token-registry-lookup.mjs'
import { isDirectRun } from '../lib/direct-run.mjs'
import { maskComments } from '../lib/source-comments.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../..')
const DS = join(REPO, 'packages/design-system/src')
const AGGREGATOR = join(DS, 'styles/tokens.css')
const UI_SIZE = join(DS, 'tokens/uiSize/uiSize.css')
const SIDEBAR = join(DS, 'components/Sidebar/sidebar.css')

/** 已知、還沒修的名字(只能變短:名單裡的名字已經不違規 → 紅,要刪掉)。 */
const KNOWN = new Set([])

/**
 * 主人自己在「自己的根元素」上重算的值:讀者全在那個根元素底下,所以在那裡量,不在空白區塊量。
 * DataTable(2026-12-12 BL-447 起,data-table.css「格子的上下內距」段):表格根元素(一定帶 `data-table-size`,`data-table.tsx`)
 * 依尺寸宣告列高 `--table-standard-row` / 表頭高 `--table-header-row`,再宣告這一張表的列高 `--table-row-height`、這一列的分隔線
 * `--table-row-divider`(根 = 0)與線寬 `--table-row-divider-width`;內距公式 `--table-cell-py` 與第一行盒 `--table-first-line`
 * 只宣告在格子層(`[data-table-size] :is([role="cell"], …)`)—— 所以前五顆在表格根元素上量、後兩顆在表格裡的一格上量。
 * 換密度的區塊裡放表格,表格根元素會用區塊的列高(`--table-row-md`,跟密度走)重算,格子再由它算內距。
 * 修前(0.1.0-beta.160–161)`--table-cell-py` / `--table-cell-pb` 宣告在 `:root, [data-table-size="md"]`,在表格根元素上量;
 * 2026-12-04 沒列 `--table-cell-pb` 時區塊換密度的組合有 10 項不相等(實跑)。`:root` 那一份備用值 2026-12-12 起拿掉(唯一的表格外讀者
 * resize-handle 展示頁改成不讀它)。
 */
const OWNER_SCOPE = {
  '--table-standard-row': 'table', '--table-header-row': 'table', '--table-row-height': 'table', '--table-row-divider': 'table', '--table-row-divider-width': 'table',
  '--table-first-line': 'cell', '--table-cell-py': 'cell',
}
/** 量測用的主人根元素:表格根元素(md)與它裡面的一格 */
const SCOPE_HTML = {
  table: '<div id="scope-table" data-table-size="md"></div>',
  cell: '<div data-table-size="md"><div id="scope-cell" role="cell"></div></div>',
}

/** 把對外彙總檔的相對 @import 展開成一份;套件 import(tw-animate-css)不含 token,略過。overrides:路徑 → 替換內容(對照組用)。 */
export function bundleCss(entry, overrides = new Map(), seen = new Set()) {
  if (seen.has(entry)) return ''
  seen.add(entry)
  const text = overrides.get(entry) ?? readFileSync(entry, 'utf8')
  return text.replace(/@import\s+(?:url\()?\s*['"]([^'"]+)['"]\s*\)?\s*;/g, (_, spec) =>
    spec.startsWith('.') ? bundleCss(resolve(dirname(entry), spec), overrides, seen) : '')
}

/** 分類表(唯一一份 token 分類;住處欄位 home)。讀不到 = 儀器失效,丟例外由呼叫端判 INSTRUMENT-FAIL。 */
export function readRegistry() {
  try { return JSON.parse(readFileSync(join(REPO, REGISTRY_PATH), 'utf8')) } catch (e) {
    throw new Error(`分類表 ${REGISTRY_PATH} 讀不到(${String(e?.message ?? e).split('\n')[0]})—— 量測範圍無從決定,INSTRUMENT-FAIL`)
  }
}

/** 分類表裡住處是 .css 的檔(絕對路徑,去重)。 */
export function registryCssHomes(registry) {
  if (!Array.isArray(registry?.rows)) throw new Error(`分類表 ${REGISTRY_PATH} 沒有 rows —— INSTRUMENT-FAIL`)
  const out = new Set()
  for (const r of registry.rows) {
    for (const h of r?.home == null ? [] : Array.isArray(r.home) ? r.home : [r.home]) if (typeof h === 'string' && h.endsWith('.css')) out.add(join(REPO, DS_ROOT, h))
  }
  return [...out].sort()
}

/**
 * 量測範圍(2026-11-16):對外彙總檔展開,再接上分類表住處是 .css、彙總檔沒展開到的檔(共用同一個 seen,不重複)。
 * 只被元件程式匯入的樣式檔依產生器規則不進彙總檔(token-system.spec.md「擺放」最後一條;閘 C6「進彙總檔或被程式匯入」),
 * 只量彙總檔就看不到它們。列出的檔不存在(對照組 overrides 給的除外)→ 丟例外(INSTRUMENT-FAIL)。
 */
export function measuredCss(overrides = new Map(), registry = readRegistry()) {
  const seen = new Set()
  let css = bundleCss(AGGREGATOR, overrides, seen)
  for (const h of registryCssHomes(registry)) {
    if (seen.has(h)) continue
    if (!overrides.has(h) && !existsSync(h)) throw new Error(`分類表登記的住處 ${h.slice(REPO.length + 1)} 不存在 —— INSTRUMENT-FAIL`)
    css += `\n${bundleCss(h, overrides, seen)}`
  }
  return css
}

/** 宣告過的 token 名(去掉註解;`@theme` 裡的 Tailwind 轉接名不是執行期變數,不算)。 */
export function declaredNames(css) {
  const src = maskComments(css, { kind: 'css' }).replace(/@theme[^{]*\{[^}]*\}/g, '')
  return [...new Set([...src.matchAll(/(--[A-Za-z0-9_-]+)\s*:/g)].map((m) => m[1]))].sort()
}

/**
 * 規格的密度解析規則(density.spec.md「同一個元素帶兩種屬性」),逐層由外往內:
 * 某一層明寫 data-ui-size → 控制項那一軸取它;沒寫但有 data-density → 取 data-density;都沒有 → 沿用外層。layout-space 同理。
 * layers:由外往內的屬性字串(html、外層區塊、區塊)。回傳 { ui, ls }。
 */
export function resolveTiers(layers) {
  let ui = 'md'
  let ls = 'md'
  for (const s of layers) {
    const get = (a) => new RegExp(`(?:^|\\s)data-${a}="(md|lg)"`).exec(s ?? '')?.[1]
    const d = get('density')
    ui = get('ui-size') ?? d ?? ui
    ls = get('layout-space') ?? d ?? ls
  }
  return { ui, ls }
}

const expectOf = ({ ui, ls }) => ({
  expected: { html: ui === ls ? `data-density="${ui}"` : `data-ui-size="${ui}" data-layout-space="${ls}"`, outer: '', block: '' },
  expectedLabel: ui === ls ? `整頁 ${ui}` : `整頁 ui-size ${ui} / layout-space ${ls}`,
})

/**
 * 組合(expected = 整頁直接設成「區塊該有的兩個維度」):
 *   A. 12 種:整頁密度 × 區塊用哪個屬性 × 區塊設成哪一檔(2026-11-11 起)
 *   B. 8 種:區塊**同一個元素**同時帶 data-density 與單軸屬性、兩者不同檔(稽核 R7-01:原本標準密度永遠勝)
 *   C. 4 種:**整頁本身**解耦 —— html 同時帶 data-density 與單軸屬性(規格情境 2;index.html / Storybook 的 html 一律帶 data-density)
 *   D. 2 種:整頁 data-ui-size + data-layout-space 同檔 = 整頁 data-density 那一檔(便捷屬性與兩個單軸屬性的值必須是同一份)
 *   E. 6 種:兩層巢狀 —— 外層區塊 data-density 與整頁不同,內層區塊再用單軸 / 便捷屬性換回去
 * (稽核 R7-10:原本只有 A,本輪每一項發現它都不會紅。)
 */
export function densityCases() {
  const TIERS = ['md', 'lg']
  const other = (t) => (t === 'md' ? 'lg' : 'md')
  const ATTRS = ['density', 'ui-size', 'layout-space']
  const out = []
  const push = (label, actual) => out.push({ label, actual: { outer: '', block: '', ...actual }, ...expectOf(resolveTiers([actual.html, actual.outer, actual.block])) })
  for (const page of TIERS) {
    for (const attr of ATTRS) {
      for (const tier of TIERS) push(`整頁 data-density="${page}"、區塊 data-${attr}="${tier}"`, { html: `data-density="${page}"`, block: `data-${attr}="${tier}"` })
    }
  }
  for (const page of TIERS) {
    for (const d of TIERS) {
      for (const axis of ['ui-size', 'layout-space']) {
        const block = `data-density="${d}" data-${axis}="${other(d)}"`
        push(`整頁 data-density="${page}"、區塊同一個元素 ${block}`, { html: `data-density="${page}"`, block })
      }
    }
  }
  for (const d of TIERS) {
    for (const axis of ['ui-size', 'layout-space']) {
      const html = `data-density="${d}" data-${axis}="${other(d)}"`
      push(`整頁本身解耦 html ${html}`, { html })
    }
  }
  for (const t of TIERS) {
    out.push({
      label: `整頁 data-ui-size="${t}" data-layout-space="${t}"(兩個單軸屬性同檔)`,
      actual: { html: `data-ui-size="${t}" data-layout-space="${t}"`, outer: '', block: '' },
      expected: { html: `data-density="${t}"`, outer: '', block: '' },
      expectedLabel: `整頁 data-density="${t}"`,
    })
  }
  for (const page of TIERS) {
    for (const attr of ATTRS) {
      const outer = `data-density="${other(page)}"`
      push(`整頁 data-density="${page}"、外層區塊 ${outer}、內層區塊 data-${attr}="${page}"`, { html: `data-density="${page}"`, outer, block: `data-${attr}="${page}"` })
    }
  }
  return out
}

const doc = (css, { html, outer = '', block }) => `<!doctype html><html ${html}><head><style>${css}</style></head>` +
  `<body><div id="outer" ${outer}><div id="probe" ${block}><i id="len" style="position:absolute;visibility:hidden"></i>` +
  Object.values(SCOPE_HTML).join('') + '</div></div></body></html>'

/** 在區塊上讀每顆 token 的計算值(主人自己重算的,在主人根元素上讀);能當長度的另外換成 px(寫法不同、長度相同不算違規)。 */
async function readTokens(page, css, ctx, names) {
  await page.setContent(doc(css, ctx))
  return page.evaluate(({ list, scopeOf }) => {
    const probe = document.getElementById('probe')
    const len = document.getElementById('len')
    const out = {}
    for (const n of list) {
      const host = scopeOf[n] ? document.getElementById(`scope-${scopeOf[n]}`) : probe
      const raw = getComputedStyle(host).getPropertyValue(n).trim()
      let px = null
      if (raw && CSS.supports('width', raw)) { len.style.width = raw; px = len.getBoundingClientRect().width }
      out[n] = { raw, px }
    }
    return out
  }, { list: names, scopeOf: OWNER_SCOPE })
}

const same = (a, b) => a.raw === b.raw || (a.px != null && b.px != null && Math.abs(a.px - b.px) < 0.01)
const show = (v) => `${v.raw || '(空)'}${v.px != null ? `(${Math.round(v.px * 100) / 100}px)` : ''}`

/** 回傳 { failures: [{case, name, actual, expected}], combo: 寬鬆密度頁面裡鎖回標準密度那一格的側欄值 } */
export async function checkParity(page, css) {
  const names = declaredNames(css)
  const failures = []
  let combo = null
  for (const c of densityCases()) {
    const a = await readTokens(page, css, c.actual, names)
    const e = await readTokens(page, css, c.expected, names)
    for (const n of names) if (!same(a[n], e[n])) failures.push({ case: c, name: n, actual: a[n], expected: e[n] })
    if (c.actual.html === 'data-density="lg"' && c.actual.block === 'data-density="md"') {
      combo = { rail: a['--sidebar-width-icon'], expectedRail: e['--sidebar-width-icon'] }
    }
  }
  return { failures, combo, nameCount: names.length }
}

function report({ failures, combo, nameCount }) {
  let fail = 0
  const byCase = new Map()
  for (const f of failures) {
    if (!byCase.has(f.case.label)) byCase.set(f.case.label, [])
    byCase.get(f.case.label).push(f)
  }
  for (const c of densityCases()) {
    const list = byCase.get(c.label) ?? []
    const real = list.filter((f) => !KNOWN.has(f.name))
    console.log(`${real.length ? '✗' : '✓'} ${c.label} 對 ${c.expectedLabel}${list.length - real.length ? `(已知 ${list.length - real.length} 筆)` : ''}`)
    for (const f of real) console.log(`    ${f.name}:區塊裡 ${show(f.actual)} ≠ ${c.expectedLabel} ${show(f.expected)}`)
    fail += real.length
  }
  const stillBad = new Set(failures.map((f) => f.name))
  for (const k of KNOWN) if (!stillBad.has(k)) { console.log(`✗ 已知名單裡的 ${k} 已經不違規了 —— 從 KNOWN 刪掉(名單只能變短)`); fail++ }
  // 這一行是給人看的摘要:任一欄讀不到(名字退場 / 改名)就是這支閘自己過期了,不得印成 undefined 或當掉(2026-11-13 圖示欄那一顆退場時實際當掉過)
  if (combo) {
    if (!combo.rail || !combo.expectedRail) throw new Error('摘要讀不到 --sidebar-width-icon(名字不在對外彙總檔裡了?先修這支閘)—— INSTRUMENT-FAIL')
    console.log(`\n寬鬆密度頁面裡鎖回標準密度的區塊:側欄收合寬 --sidebar-width-icon = ${show(combo.rail)}(整頁 md = ${show(combo.expectedRail)})`)
  }
  console.log(`比對 ${nameCount} 顆 token × ${densityCases().length} 種組合`)
  console.log(fail ? `✗ ${fail} 項不相等` : '✓ 局部密度 = 整頁該密度,逐 token 相等')
  return fail
}

async function selftest(page) {
  const DATA_TABLE = join(DS, 'components/DataTable/data-table.css')
  const mutate = (file, label, re, to) => {
    const base = readFileSync(file, 'utf8')
    const next = base.replace(re, to)
    if (next === base) throw new Error(`對照組「${label}」的注入沒有改到 ${file}(寫法變了,先修對照組)—— INSTRUMENT-FAIL`)
    return new Map([[file, next]])
  }
  const importedOnly = (() => {
    const rel = 'components/FixtureImported/fixture-imported.css'
    const registry = readRegistry()
    registry.rows.push({ match: '--fixture-imported-h', class: 'component', owner: 'FixtureImported', home: rel, target: rel, spec: 'components/FixtureImported/fixture.spec.md', product: 'no', dsReaders: 'any', why: '對照組' })
    const overrides = new Map([[join(DS, rel), ':root { --fixture-imported-h: 1rem; }\n[data-ui-size="lg"],\n[data-density="lg"]:not([data-ui-size]) { --fixture-imported-h: 2rem; }\n']])
    return { overrides, registry }
  })()
  const cases = [
    ['現況', null, new Map()],
    // 側欄 4 顆 2026-11-11 搬到 components/Sidebar/sidebar.css(token「2甲」第五批):衍生值段跟著搬,
    // 注入點跟著住處走 —— 衍生值這一種因此分兩個檔各注入一次(側欄在 sidebar.css、多行輸入框內距留在 uiSize.css),各自要被指名。
    // 2026-11-13 側欄的圖示欄 `--sidebar-menu-icon-size` 退場(連同它的寬鬆密度覆寫與回復段),原本的「拿掉它的回復」沒有東西可拿 →
    // 改成把同一種缺口造回來:在 sidebar.css 尾端加一段「圖示欄跟密度走」的寬鬆密度覆寫、不加回復 ——
    // 寬鬆密度頁面裡鎖回標準密度的區塊會沿用 20px,細列寬算成 2×16+20 = 52 而不是整頁標準密度的 48 → 必紅且指名細列寬。
    ['側欄的圖示欄加回寬鬆密度覆寫、不加回復(2026-11-11 前那種缺口)', '--sidebar-width-icon', mutate(SIDEBAR, '加回寬鬆密度覆寫', /\s*$/, '\n[data-ui-size="lg"],\n[data-density="lg"]:not([data-ui-size]) { --sidebar-rail-icon-slot: 1.25rem; }\n')],
    // R7-01:便捷屬性那一半拿掉 :not(…) → 回到「權重相同、後寫的贏」→ 同元素雙屬性 / 整頁解耦時標準密度永遠勝 → 必紅
    ['同元素雙屬性:控制項軸拿掉 :not([data-ui-size])', '--field-height-md', mutate(UI_SIZE, '拿掉 :not', /\[data-density="(lg|md)"\]:not\(\[data-ui-size\]\)/g, '[data-density="$1"]')],
    ['同元素雙屬性:版面間距軸拿掉 :not([data-layout-space])', '--layout-space-loose', mutate(join(DS, 'tokens/layoutSpace/layoutSpace.css'), '拿掉 :not', /\[data-density="(lg|md)"\]:not\(\[data-layout-space\]\)/g, '[data-density="$1"]')],
    // 側欄的衍生值段 2026-11-13 起多一個選擇器 [data-sidebar="wrapper"](SidebarProvider 外層依 size 重算);這裡拿掉的是「換密度的元素」那三個
    ['衍生值只宣告在 :root(不在區塊上重算)', '--sidebar-width-icon', mutate(SIDEBAR, '只留 :root', /:root,\s*\[data-density\],\s*\[data-ui-size\],\s*\[data-layout-space\],\s*\[data-sidebar="wrapper"\]\s*\{/, ':root, [data-sidebar="wrapper"] {')],
    ['衍生值只宣告在 :root —— 多行輸入框內距那組也要被指名', '--field-control-py-md', mutate(UI_SIZE, '只留 :root', /:root,\s*\[data-density\],\s*\[data-ui-size\],\s*\[data-layout-space\]\s*\{/, ':root {')],
    // 列高 2026-11-11 搬到 data-table.css(token「2甲」第四批):注入點跟著住處走,否則 mutate 找不到而 INSTRUMENT-FAIL
    ['拿掉 --table-row-sm 的回復', '--table-row-sm', mutate(DATA_TABLE, '拿掉 table-row 回復', /(\[data-density="md"\][^{]*\{[\s\S]*?)--table-row-sm:[^;]*;/, '$1')],
    // 「在主人根元素上量」不是恆綠:md 表格的標準列高改宣告在 :root(表格根元素不再重算)→ 格子繼承整頁代換好的值 → 區塊換密度時
    // 格子的內距跟著錯 → 必紅且指名 --table-cell-py(2026-12-12 BL-447 起內距公式在格子層,注入點改成它讀的列高)
    ['表格根元素不再重算列高(md 的 --table-standard-row 改宣告在 :root)', '--table-cell-py', mutate(DATA_TABLE, '列高只留 :root', /\[data-table-size="md"\]\s*\{(\s*--table-standard-row:)/, ':root {$1')],
    // 2026-11-16 量測範圍 = 彙總檔 ∪ 分類表 .css 住處:造一個只被元件程式匯入(不進彙總檔)的樣式檔,登記成住處,
    // 有寬鬆密度覆寫、沒有回復 → 寬鬆密度頁面裡鎖回標準密度的區塊沿用 2rem ≠ 整頁標準密度的 1rem → 必紅且指名。只量彙總檔時這一格看不到。
    ['只被程式匯入的元件樣式檔(不進彙總檔)登記成住處、有寬鬆密度覆寫沒回復', '--fixture-imported-h', importedOnly.overrides, importedOnly.registry],
  ]
  let ok = true
  for (const [label, name, overrides, registry] of cases) {
    const css = measuredCss(overrides, registry ?? readRegistry())
    const { failures } = await checkParity(page, css)
    const real = failures.filter((f) => !KNOWN.has(f.name))
    const pass = name == null ? real.length === 0 : real.some((f) => f.name === name)
    console.log(`${pass ? '✓' : '✗'} ${name == null ? '該綠' : '該紅'}:${label}${name ? `(要指名 ${name})` : ''} —— 實得 ${real.length} 筆不相等${real.length ? `:${[...new Set(real.map((f) => f.name))].join(' / ')}` : ''}`)
    if (!pass) ok = false
  }
  // 量具(2026-11-16):分類表列了不存在的 .css 住處 → 丟例外(INSTRUMENT-FAIL),不得默默少量一個檔
  {
    const registry = readRegistry()
    registry.rows.push({ match: '--fixture-missing', class: 'component', owner: 'FixtureMissing', home: 'components/FixtureMissing/missing.css', spec: 'components/FixtureMissing/x.spec.md', product: 'no', dsReaders: 'any', why: '對照組' })
    let threw = null
    try { measuredCss(new Map(), registry) } catch (e) { threw = String(e?.message ?? e) }
    const pass = threw != null && threw.includes('components/FixtureMissing/missing.css')
    console.log(`${pass ? '✓' : '✗'} 該紅(儀器失效):分類表登記的 .css 住處不存在 —— ${threw ?? '沒有丟例外'}`)
    if (!pass) ok = false
  }
  console.log(ok ? '✓ 對照組:注入的缺陷各自紅且指名、現況綠(儀器有效)' : '✗ 對照組有一條沒照預期 —— 儀器無效')
  return ok
}

if (isDirectRun(import.meta.url)) {
  const browser = await launchBrowserOrSkip({}, { hint: '這支只需要 Chromium,不需要 storybook 建置' })
  const page = await browser.newPage()
  let code = 0
  try {
    if (process.argv.includes('--selftest')) code = (await selftest(page)) ? 0 : 1
    else code = report(await checkParity(page, measuredCss())) ? 1 : 0
  } catch (e) {
    console.error(`✗ INSTRUMENT-FAIL ${String(e?.message ?? e).split('\n')[0]}`)
    code = 1
  } finally {
    await browser.close()
  }
  process.exit(code)
}
