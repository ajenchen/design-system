#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: scripts/gates/browser/visual-audit.mjs 的幾何 / 顏色斷言引擎(契約 + 讀值 + 判定都住 lib/visual-audit-geometry.mjs)在該紅的時候會紅、該放的時候會放:
 *         padding4Sided 認得 symmetric(all / horizontal / vertical);gap 逐軸讀 row-gap / column-gap,computed `normal` 讀成 0、不再是 parseFloat NaN → 0 的假讀值;
 *         equalHeight / padding4Sided / gap / color / sharesRow 都對選到的全部元素判;選不到 = selectorMissing;場景的 globals(theme / density)與斷言契約壞了在載入時就 throw;
 *         sharesRow(2026-09-30):元素單獨佔一列 / 找不到 peers → 紅,與 peers 同列 → 綠;
 *         文字對比(2026-12-25,lib/visual-audit-contrast.mjs)任何顏色寫法都量得到、量不到的寫得出原因、規格已定案的不列
 *   紅: (判定表)Field 控件水平內距 {0,12,0,12} 用 symmetric:'all' 判 → 紅;column-gap 12 的 grid(row 是 normal)用 axis:'both' 判 expected 12 → 紅;
 *        expected 對不上 / 第二顆矮 4px / 選不到元素 / 期望色不是合法顏色 / 第三顆顏色不同 → 紅;
 *        未知 type、未知欄位、symmetric 亂寫、axis 亂寫、globals 用 hc / rtl → 載入即 throw
 *        (瀏覽器)合成頁 grid `column-gap:12px` 若讀成 {row:12} 或 {column:0}、`padding:0 12px` 若讀成四邊相等 → 紅;
 *        把讀值函式換回舊寫法(parseFloat(computed gap) || 0)時,同一張合成頁必須讀出 0 而被判紅 —— 證明對照組咬得到舊缺陷
 *   綠: (判定表)同一份 Field 讀值用 symmetric:'horizontal' → 綠;column-gap 12 用 axis:'column' → 綠;四顆等高 → 綠;
 *        (瀏覽器)合成頁讀值:grid `column-gap:12px` 讀到 {row:null,column:12};`padding:0 12px` 讀到 {0,12,0,12};
 *        flex `gap:8px 16px` 讀到 {row:8,column:16};color 正規化把 `#ff0000` / `rgb(255, 0, 0)` / `rgb(255 0 0)` 比成同一字串、把 `not-a-color` 判成 null
 *
 * 為什麼有這支(2026-09-29,待辦總帳 OE8):引擎 2026-09-12 起有兩個缺陷從沒有對照組 —— padding4Sided 只會四邊互比(Field 家族恆假紅),
 * gap 用 parseFloat(computed gap)||0(grid 只設 column-gap 時 computed 是 `normal 12px` → NaN → 0 → 假紅;row / column 不同值只讀到 row)。
 * 判定抽成純函式後這裡不開 Storybook 就能證明兩面;瀏覽器那半用 page.setContent 的合成 DOM 證明「讀值」本身,與 story 內容無關。
 * 起不了 Chromium 走 lib/launch-browser.mjs 的唯一政策(一般環境印 SKIPPED-ENV;GOVERNANCE_BROWSER_REQUIRED=1 的 lane 紅),
 * 但判定表那一半在那之前就已經跑完 —— 「沒有瀏覽器」不會讓純函式的兩面對照組也跟著沒驗。
 *
 * Run: node scripts/tests/gates/browser/test-visual-audit.mjs
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { exitOnBrowserLaunchFailure, launchBrowser } from '../../../lib/launch-browser.mjs'
import {
  STORYBOOK_INITIAL_GLOBALS,
  assertionsForMatrixCell,
  judgeGeometryAssertion,
  normalizeGeometryAssertion,
  normalizeScenarioGlobals,
  readGeometryInPage,
  storybookGlobalsQuery,
} from '../../../lib/visual-audit-geometry.mjs'
import { CATEGORY_HUES, describeTextContrast, judgeTextContrast, KNOWN_CONTRAST_PATH, readTextContrastInPage } from '../../../lib/visual-audit-contrast.mjs'
import { maskComments } from '../../../lib/source-comments.mjs'

let checks = 0
const ok = (condition, message) => {
  checks += 1
  if (!condition) { console.error(`✗ ${message}`); process.exit(1) }
  console.log(`✓ ${message}`)
}
const throwsContract = (fn, pattern, message) => {
  let threw = null
  try { fn() } catch (error) { threw = error }
  ok(threw && pattern.test(String(threw.message)), `${message}(${threw ? threw.message.slice(0, 90) : '沒有 throw'})`)
}
const judge = (assertion, measured) => judgeGeometryAssertion(normalizeGeometryAssertion(assertion), measured)

// ── 1. 契約:壞的在載入就停 ──────────────────────────────────────────────────
console.log('── 契約(載入即停)──')
throwsContract(() => normalizeGeometryAssertion({ name: 'x', type: 'width', selector: 'a' }), /type must be one of/, '未知 type → throw')
throwsContract(() => normalizeGeometryAssertion({ name: 'x', type: 'gap', selector: 'a', expected: 8, delay: 1 }), /unknown keys:delay/, '未知欄位 → throw')
throwsContract(() => normalizeGeometryAssertion({ name: 'x', type: 'gap', selector: 'a' }), /expected must be a finite number/, 'gap 缺 expected → throw')
throwsContract(() => normalizeGeometryAssertion({ name: 'x', type: 'gap', selector: 'a', expected: 8, axis: 'x' }), /axis must be one of/, 'gap axis 亂寫 → throw')
throwsContract(() => normalizeGeometryAssertion({ name: 'x', type: 'padding4Sided', selector: 'a', symmetric: 'left' }), /symmetric must be one of/, 'padding4Sided symmetric 亂寫 → throw')
throwsContract(() => normalizeGeometryAssertion({ name: 'x', type: 'color', selector: 'a', property: 'width', expected: 'red' }), /property must be one of/, 'color property 不是顏色屬性 → throw')
throwsContract(() => normalizeGeometryAssertion({ name: ' x', type: 'equalHeight', selector: 'a' }), /name must be a non-empty string/, 'name 前後有空白 → throw')
throwsContract(() => normalizeScenarioGlobals({ theme: 'hc' }), /theme must be one of light \/ dark/, 'globals theme:hc(會被寫成 data-theme="hc" 但沒有那套 token,畫面仍淺色 —— 2026-06-11 假覆蓋那一種)→ throw')
throwsContract(() => normalizeScenarioGlobals({ dir: 'rtl' }), /dir is not a Storybook global/, 'globals dir:rtl(Storybook 會靜默忽略)→ throw')
throwsContract(() => normalizeScenarioGlobals({}), /must name at least one/, 'globals 空物件 → throw')
throwsContract(() => normalizeGeometryAssertion({ name: 'r', type: 'sharesRow', selector: 'a' }), /peers must be a non-empty/, 'sharesRow 缺 peers → throw')
throwsContract(() => normalizeGeometryAssertion({ name: 'r', type: 'sharesRow', selector: 'a', peers: 'b', scope: ' ' }), /scope must be a non-empty/, 'sharesRow scope 空白 → throw')
ok(normalizeGeometryAssertion({ name: 'p', type: 'padding4Sided', selector: 'a' }).symmetric === 'all', 'padding4Sided 預設 symmetric = all')
ok(normalizeGeometryAssertion({ name: 'g', type: 'gap', selector: 'a', expected: 8 }).axis === 'both', 'gap 預設 axis = both')
ok(normalizeScenarioGlobals(undefined) === undefined, 'globals 沒給 = undefined(Storybook 用預設 light / md)')
ok(storybookGlobalsQuery(normalizeScenarioGlobals({ theme: 'dark' })) === '&globals=theme:dark', 'globals {theme:dark} → &globals=theme:dark')
ok(storybookGlobalsQuery({ density: 'lg', theme: 'dark' }) === '&globals=theme:dark;density:lg', 'globals 兩個 → 固定順序 theme;density(與 --matrix 的寫法一致)')
ok(storybookGlobalsQuery(undefined) === '' && storybookGlobalsQuery({}) === '', 'globals 沒給 → 空字串')

// ── 2. 判定表:缺陷 1(padding4Sided 只會四邊互比)──────────────────────────
console.log('── 判定表:padding4Sided ──')
const fieldInput = { top: 0, right: 12, bottom: 0, left: 12 } // Field 家族實測讀值(水平 padding、垂直 flex 置中)
ok(judge({ name: 'Field 水平內距', type: 'padding4Sided', selector: 'x', symmetric: 'horizontal', expected: 12 }, { elements: [fieldInput] }).length === 0,
  'Field {0,12,0,12} + symmetric:horizontal expected 12 → 綠(舊引擎恆假紅的那一種)')
ok(judge({ name: 'Field 四邊', type: 'padding4Sided', selector: 'x' }, { elements: [fieldInput] }).length === 1,
  '同一份讀值 + symmetric:all → 紅(四邊本來就不等,要紅)')
ok(judge({ name: 'Field 垂直', type: 'padding4Sided', selector: 'x', symmetric: 'vertical', expected: 0 }, { elements: [fieldInput] }).length === 0,
  'symmetric:vertical expected 0 → 綠')
ok(judge({ name: 'Field 水平 expected 錯', type: 'padding4Sided', selector: 'x', symmetric: 'horizontal', expected: 16 }, { elements: [fieldInput] })[0]?.expected === 16,
  'symmetric:horizontal expected 16 → 紅,且違規記的是 expected 16')
ok(judge({ name: '十顆只壞第七顆', type: 'padding4Sided', selector: 'x', symmetric: 'all', expected: 8 },
  { elements: Array.from({ length: 10 }, (_, i) => ({ top: 8, right: 8, bottom: 8, left: i === 6 ? 12 : 8 })) })[0]?.index === 6,
  '十顆只有第七顆歪 → 紅,而且點名 index 6(舊引擎只量第一顆會放過)')

// ── 3. 判定表:缺陷 2(gap 的 `normal 12px` → NaN → 0)───────────────────────
console.log('── 判定表:gap ──')
const gridColumnOnly = { row: null, column: 12, raw: 'normal 12px' } // Field horizontal `grid gap-x-3` 的真實 computed
ok(judge({ name: 'Field horizontal 欄距', type: 'gap', selector: 'x', expected: 12, axis: 'column' }, { elements: [gridColumnOnly] }).length === 0,
  'grid column-gap 12(row normal)+ axis:column expected 12 → 綠(舊引擎 parseFloat("normal 12px") = NaN → 0 → 假紅)')
const both = judge({ name: '兩軸', type: 'gap', selector: 'x', expected: 12 }, { elements: [gridColumnOnly] })
ok(both.length === 1 && both[0].axis === 'row' && both[0].actual.row === null,
  '同一份讀值 + axis:both → 紅,點名 row 軸(normal = 0 ≠ 12),column 軸不誤報')
ok(judge({ name: 'row 0', type: 'gap', selector: 'x', expected: 0, axis: 'row' }, { elements: [gridColumnOnly] }).length === 0,
  'axis:row expected 0 → 綠(normal 就是 0)')
const flexTwoValues = { row: 8, column: 16, raw: '8px 16px' }
ok(judge({ name: '欄距', type: 'gap', selector: 'x', expected: 16, axis: 'column' }, { elements: [flexTwoValues] }).length === 0
  && judge({ name: '列距', type: 'gap', selector: 'x', expected: 8, axis: 'row' }, { elements: [flexTwoValues] }).length === 0,
  '`8px 16px` 兩軸各讀各的(舊引擎只讀到 8)')
ok(judge({ name: '兩軸 8', type: 'gap', selector: 'x', expected: 8 }, { elements: [flexTwoValues] })[0]?.axis === 'column',
  '`8px 16px` + axis:both expected 8 → 紅,點名 column')
ok(judge({ name: 'g', type: 'gap', selector: 'x', expected: 8 }, { elements: [{ row: 8, column: 8, raw: '8px' }, { row: 8, column: 12, raw: '8px 12px' }] })[0]?.index === 1,
  '兩個容器只有第二個歪 → 紅且點名 index 1')

// ── 4. 判定表:equalHeight / selectorMissing / color ──────────────────────────
console.log('── 判定表:equalHeight / selectorMissing / color ──')
ok(judge({ name: 'h', type: 'equalHeight', selector: 'x' }, { elements: [28, 28, 28, 28] }).length === 0, '四顆 28 → 綠')
ok(judge({ name: 'h', type: 'equalHeight', selector: 'x' }, { elements: [28, 24, 28, 28] })[0]?.actual?.[1] === 24, '第二顆 24 → 紅,actual 列出全部')
ok(judge({ name: 'h', type: 'equalHeight', selector: 'x' }, { elements: [28, 28.4] }).length === 0, '±0.5px 內算相等(次像素)')
for (const type of ['equalHeight', 'gap', 'padding4Sided', 'color', 'sharesRow']) {
  const a = { name: 'none', type, selector: 'x', ...(type === 'gap' ? { expected: 8 } : {}), ...(type === 'color' ? { property: 'color', expected: 'red' } : {}), ...(type === 'sharesRow' ? { peers: 'y' } : {}) }
  ok(judge(a, { elements: [], expected: '#ff0000' })[0]?.type === 'selectorMissing', `${type} 選不到元素 → selectorMissing(不是通過)`)
}
ok(judge({ name: 'c', type: 'color', selector: 'x', property: 'color', expected: 'red' }, { expected: '#ff0000', elements: [{ actual: '#ff0000', raw: 'rgb(255, 0, 0)' }] }).length === 0,
  'color 正規化後同字串 → 綠')
ok(judge({ name: 'c', type: 'color', selector: 'x', property: 'color', expected: 'red' }, { expected: '#ff0000', elements: [{ actual: '#ff0000', raw: 'rgb(255, 0, 0)' }, { actual: '#ff0000', raw: 'rgb(255, 0, 0)' }, { actual: '#00ff00', raw: 'rgb(0, 255, 0)' }] })[0]?.index === 2,
  '三顆只有第三顆不同色 → 紅且點名 index 2')
ok(judge({ name: 'c', type: 'color', selector: 'x', property: 'color', expected: 'not-a-color' }, { expected: null, elements: [{ actual: '#ff0000', raw: 'rgb(255, 0, 0)' }] })[0]?.error?.includes('不是瀏覽器認得的'),
  '期望色不合法 → 紅(斷言壞了不算通過)')
throwsContract(() => judge({ name: 'h', type: 'equalHeight', selector: 'x' }, { elements: ['28'] }), /readings must be numbers/, '讀值形狀不對 → throw(不是靜默判綠)')

// ── 4b. 判定表:sharesRow(2026-09-30)──────────────────────────────────────
console.log('── 判定表:sharesRow ──')
const rowA = { name: 'r', type: 'sharesRow', selector: 'input', peers: '[data-tag-root]', scope: '[role="combobox"]' }
ok(judge(rowA, { elements: [{ peers: 4, sameRow: 1, top: 36, bottom: 60 }] }).length === 0, '搜尋框與一顆 Tag 同列 → 綠')
ok(judge(rowA, { elements: [{ peers: 3, sameRow: 0, top: 64, bottom: 88 }] })[0]?.actual?.sameRow === 0, '搜尋框單獨佔一列(同列 0 顆 Tag)→ 紅(2026-09-30 前 60px 下限的形狀)')
ok(/找不到任何 peers/.test(judge(rowA, { elements: [{ peers: 0, sameRow: 0, top: 0, bottom: 24 }] })[0]?.error ?? ''), '找不到 peers → 紅(量不到不算通過)')
ok(judge(rowA, { elements: [{ peers: 2, sameRow: 1, top: 0, bottom: 24 }, { peers: 2, sameRow: 0, top: 30, bottom: 54 }] })[0]?.index === 1, '兩個欄位只有第二個單獨一列 → 紅且點名 index 1')
throwsContract(() => judge(rowA, { elements: [{ peers: '2' }] }), /sharesRow readings must be/, 'sharesRow 讀值形狀不對 → throw')

// ── 4b. 矩陣模式每一格驗哪些斷言(2026-12-07 BL-279 trig2b 必修 2)───────────────
console.log('── 矩陣模式:寫死值只在它寫給的那一格驗 ──')
{
  const gap16 = { name: 'gap md', type: 'gap', selector: 'a', expected: 16 }
  const fg = { name: 'fg light', type: 'color', selector: 'a', property: 'color', expected: '#262626' }
  const pad = { name: 'pad sym', type: 'padding4Sided', selector: 'a', symmetric: 'all' }
  const rel = { name: 'eq', type: 'equalHeight', selector: 'a' }
  const names = (r) => r.applied.map((a) => a.name).join(',')
  const scenario = { assertions: [gap16, fg, pad, rel] }
  ok(names(assertionsForMatrixCell(scenario, null)) === 'gap md,fg light,pad sym,eq', '非矩陣:全部照驗')
  ok(names(assertionsForMatrixCell(scenario, { theme: 'light', density: 'md' })) === 'gap md,fg light,pad sym,eq', '場景自己那一格(初始 light / md):全部照驗')
  ok(names(assertionsForMatrixCell(scenario, { theme: 'light', density: 'lg' })) === 'fg light,pad sym,eq', 'lg 格:px 寫死值(md 的 16)不驗,顏色 / 相對斷言照驗(field-vertical 量到 24 的形狀)')
  ok(names(assertionsForMatrixCell(scenario, { theme: 'dark', density: 'md' })) === 'gap md,pad sym,eq', '深色格:顏色寫死值(淺色 #262626)不驗,px / 相對斷言照驗(contextmenu-view-tabs 量到 #ffffff 的形狀)')
  const dark = assertionsForMatrixCell({ globals: { theme: 'dark' }, assertions: [gap16, fg] }, { theme: 'dark', density: 'lg' })
  ok(names(dark) === 'fg light' && dark.skipped[0]?.axis === 'density' && dark.skipped[0]?.writtenFor === 'md', '深色版場景(globals theme:dark):深色格驗顏色、lg 格略過 px 並記下寫給 md')
  ok(assertionsForMatrixCell(scenario, { theme: 'dark', density: 'lg' }).skipped.length === 2, '略過的寫進 skipped(report 點名,不靜默)')
  const previewText = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../../../packages/storybook-config/preview.tsx'), 'utf8')
  const auditText = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../../gates/browser/visual-audit.mjs'), 'utf8')
  ok(auditText.includes('assertionsForMatrixCell(scenario, opts.matrixCell)') && auditText.includes('runGeometryAssertions(page, cellAssertions.applied)') && !auditText.includes('runGeometryAssertions(page, scenario.assertions)'), '接線:visual-audit.mjs 每一格只跑篩過的斷言(不是另一份平行判法)')
  ok(previewText.includes(`theme: '${STORYBOOK_INITIAL_GLOBALS.theme}',\n  density: '${STORYBOOK_INITIAL_GLOBALS.density}',`), 'STORYBOOK_INITIAL_GLOBALS 與 preview.tsx sharedInitialGlobals 逐字一致')
}

// ── 5. 瀏覽器:讀值本身(合成 DOM,與 story 無關)────────────────────────────
console.log('── 瀏覽器讀值(合成 DOM)──')
let browser
try {
  browser = await launchBrowser()
} catch (error) {
  console.log(`判定表 ${checks} 題已全過;瀏覽器那半:`)
  await exitOnBrowserLaunchFailure(error, { hint: '讀值(readGeometryInPage)那半沒驗;判定表已過' })
}
try {
  const page = await browser.newPage()
  await page.setContent(`
    <style>
      #grid { display: grid; grid-template-columns: 1fr 1fr; column-gap: 12px; }
      #flex { display: flex; gap: 8px 16px; }
      #field { display: flex; align-items: center; padding: 0 12px; height: 32px; }
      #cell { padding: 8px; }
      .btn { display: inline-block; height: 28px; }
      .tall { height: 32px; }
      #red { color: #ff0000; background-color: rgb(255, 0, 0); border-top-color: rgb(255 0 0); }
      #teal { color: oklch(0.5 0.1 200); background-color: rgba(0, 0, 0, 0.45); }
      .row-field { display: flex; flex-wrap: wrap; gap: 4px; width: 200px; }
      .row-field .tag { width: 80px; height: 24px; }
      .row-field input { width: 150px; height: 24px; padding: 0; border: 0; }
      #row-ok input { width: 20px; }
    </style>
    <div id="grid"><span>a</span><span>b</span></div>
    <div id="flex"><span>a</span><span>b</span></div>
    <div id="field"><input></div>
    <div id="cell"></div>
    <button class="btn">1</button><button class="btn">2</button><button class="btn tall">3</button>
    <div id="red">r</div>
    <div id="teal">t</div>
    <div role="combobox" id="row-ok" class="row-field"><span class="tag" data-tag-root></span><span class="tag" data-tag-root></span><input></div>
    <div role="combobox" id="row-alone" class="row-field"><span class="tag" data-tag-root></span><span class="tag" data-tag-root></span><input></div>
  `)
  const read = (selector, assertion) => page.$$eval(selector, readGeometryInPage, normalizeGeometryAssertion(assertion))

  const grid = await read('#grid', { name: 'g', type: 'gap', selector: '#grid', expected: 12, axis: 'column' })
  ok(grid.elements[0].row === null && grid.elements[0].column === 12 && /normal/.test(grid.elements[0].raw),
    `grid column-gap:12px 讀到 {row:null,column:12,raw:"${grid.elements[0].raw}"}(舊引擎 parseFloat(raw)||0 = ${parseFloat(grid.elements[0].raw) || 0})`)
  ok(judge({ name: 'g', type: 'gap', selector: '#grid', expected: 12, axis: 'column' }, grid).length === 0, '→ axis:column expected 12 綠')
  ok(judge({ name: 'g', type: 'gap', selector: '#grid', expected: 12 }, grid).length === 1, '→ axis:both expected 12 紅(row 是 normal)')
  // 對照組:舊讀法在同一張頁上讀出 0 → 12 ≠ 0 → 舊引擎會假紅。這裡把舊讀法的結果餵進判定,證明對照組咬得到。
  const legacy = await page.$$eval('#grid', (els) => els.map((el) => parseFloat(getComputedStyle(el).gap) || 0))
  ok(legacy[0] === 0, `對照組:舊讀法 parseFloat(getComputedStyle(el).gap) || 0 在同一張頁讀出 ${legacy[0]}(假讀值)`)

  const flex = await read('#flex', { name: 'f', type: 'gap', selector: '#flex', expected: 8, axis: 'row' })
  ok(flex.elements[0].row === 8 && flex.elements[0].column === 16, `flex gap:8px 16px 讀到 {row:8,column:16}(raw "${flex.elements[0].raw}")`)

  const field = await read('#field', { name: 'p', type: 'padding4Sided', selector: '#field', symmetric: 'horizontal', expected: 12 })
  ok(JSON.stringify(field.elements[0]) === JSON.stringify({ top: 0, right: 12, bottom: 0, left: 12 }), 'padding:0 12px 讀到 {0,12,0,12}')
  ok(judge({ name: 'p', type: 'padding4Sided', selector: '#field', symmetric: 'horizontal', expected: 12 }, field).length === 0, '→ symmetric:horizontal expected 12 綠')
  ok(judge({ name: 'p', type: 'padding4Sided', selector: '#field' }, field).length === 1, '→ symmetric:all 紅(舊引擎唯一會做的判法,對 Field 恆紅)')
  const cell = await read('#cell', { name: 'p', type: 'padding4Sided', selector: '#cell', expected: 8 })
  ok(judge({ name: 'p', type: 'padding4Sided', selector: '#cell', expected: 8 }, cell).length === 0, 'padding:8px 四邊等 expected 8 → 綠')

  const buttons = await read('.btn', { name: 'h', type: 'equalHeight', selector: '.btn' })
  ok(buttons.elements.length === 3 && buttons.elements[2] === 32, `三顆按鈕全量到(${buttons.elements.join(',')}),不只第一顆`)
  ok(judge({ name: 'h', type: 'equalHeight', selector: '.btn' }, buttons)[0]?.actual?.[2] === 32, '→ 第三顆 32 紅')
  const missing = await read('.nope-xyz', { name: 'h', type: 'equalHeight', selector: '.nope-xyz' })
  ok(judge({ name: 'h', type: 'equalHeight', selector: '.nope-xyz' }, missing)[0]?.type === 'selectorMissing', '選不到 → selectorMissing')

  const color = await read('#red', { name: 'c', type: 'color', selector: '#red', property: 'color', expected: 'red' })
  const bg = await read('#red', { name: 'c', type: 'color', selector: '#red', property: 'backgroundColor', expected: '#ff0000' })
  const border = await read('#red', { name: 'c', type: 'color', selector: '#red', property: 'borderTopColor', expected: 'rgb(255 0 0)' })
  ok(color.expected === '#ff0000' && color.elements[0].actual === '#ff0000' && bg.elements[0].actual === '#ff0000' && border.elements[0].actual === '#ff0000',
    'color 正規化:red / #ff0000 / rgb(255, 0, 0) / rgb(255 0 0) 全成 #ff0000')
  const badColor = await read('#red', { name: 'c', type: 'color', selector: '#red', property: 'color', expected: 'not-a-color' })
  ok(badColor.expected === null && judge({ name: 'c', type: 'color', selector: '#red', property: 'color', expected: 'not-a-color' }, badColor)[0]?.error, 'not-a-color 正規化成 null → 紅')
  ok(judge({ name: 'c', type: 'color', selector: '#red', property: 'color', expected: 'blue' }, await read('#red', { name: 'c', type: 'color', selector: '#red', property: 'color', expected: 'blue' })).length === 1,
    'expected blue 但實際 red → 紅')
  // 本 repo 的 token 是 oklch:Chromium 的 fillStyle 會原樣回 oklch(...) 字串,拿它當正規化結果永遠比不過 hex 期望值(2026-09-29 實測);
  // 讀回像素才是兩邊共同的 sRGB。這裡同一個 oklch 用 oklch 寫期望 → 綠;用差一階的 hex 寫期望 → 紅
  const teal = await read('#teal', { name: 'c', type: 'color', selector: '#teal', property: 'color', expected: 'oklch(0.5 0.1 200)' })
  ok(/^#[0-9a-f]{6}$/.test(teal.expected) && teal.elements[0].actual === teal.expected,
    `oklch 期望值與 oklch 實際值都正規化成 sRGB hex(${teal.expected}),不是原樣的 oklch 字串`)
  ok(judge({ name: 'c', type: 'color', selector: '#teal', property: 'color', expected: '#000000' }, await read('#teal', { name: 'c', type: 'color', selector: '#teal', property: 'color', expected: '#000000' })).length === 1,
    'oklch 實際值 vs 錯的 hex 期望 → 紅')
  const alpha = await read('#teal', { name: 'c', type: 'color', selector: '#teal', property: 'backgroundColor', expected: 'oklch(0 0 0 / 0.45)' })
  ok(alpha.elements[0].actual === '#000000/0.45' && alpha.expected === '#000000/0.45',
    `半透明:rgba(0,0,0,.45) 與 oklch(0 0 0 / 0.45) 都正規化成 ${alpha.elements[0].actual}(fg-muted 那一類 token 才比得出來)`)
  // sharesRow:兩顆 80px Tag 之後,20px 的輸入框放得下同一列(綠);150px 的輸入框放不下、自己換到下一列(紅)—— 同一張頁、只差寬度
  const rowOk = await read('#row-ok input', { name: 'r', type: 'sharesRow', selector: '#row-ok input', peers: '[data-tag-root]', scope: '[role="combobox"]' })
  ok(rowOk.elements[0].peers === 2 && rowOk.elements[0].sameRow === 2, `sharesRow 讀值:20px 輸入框與兩顆 Tag 同列(peers ${rowOk.elements[0].peers} / 同列 ${rowOk.elements[0].sameRow})`)
  ok(judge({ name: 'r', type: 'sharesRow', selector: '#row-ok input', peers: '[data-tag-root]', scope: '[role="combobox"]' }, rowOk).length === 0, '→ 綠')
  const rowAlone = await read('#row-alone input', { name: 'r', type: 'sharesRow', selector: '#row-alone input', peers: '[data-tag-root]', scope: '[role="combobox"]' })
  ok(rowAlone.elements[0].peers === 2 && rowAlone.elements[0].sameRow === 0, `sharesRow 讀值:150px 輸入框自己換到下一列(同列 ${rowAlone.elements[0].sameRow})`)
  ok(judge({ name: 'r', type: 'sharesRow', selector: '#row-alone input', peers: '[data-tag-root]', scope: '[role="combobox"]' }, rowAlone).length === 1, '→ 紅')
  const rowScoped = await read('#row-alone input', { name: 'r', type: 'sharesRow', selector: '#row-alone input', peers: '#row-ok [data-tag-root]' })
  ok(rowScoped.elements[0].peers === 2, 'sharesRow 沒給 scope → 整頁找 peers(給了 scope 才限在同一個欄位裡)')

  // 文字對比(2026-12-25 K169):修前只認 rgb() 字串,oklch 的字跳過卻算進量過的字數
  await page.setContent(`
    <style>
      :root { --color-green-1: oklch(0.97 0.03 150); --color-green-7: oklch(0.6 0.13 150); --color-green-6: oklch(0.62 0.17 150); --color-blue-6: oklch(0.54 0.22 258); --fg-disabled: oklch(0 0 0 / 0.25); --on-emphasis: #fff; --on-emphasis-dark: oklch(0 0 0 / 0.85) }
      p { margin: 0; font-size: 14px }
    </style>
    <p id="weak" style="color: oklch(0.75 0 0)">不足的字</p>
    <p id="large" style="color: oklch(0.65 0 0); font-size: 20px">20px 不算大字</p>
    <p id="huge" style="color: oklch(0.65 0 0); font-size: 24px">24px 是大字</p>
    <p id="fine" style="color: oklch(0.3 0 0)">夠的字</p>
    <p id="muted" style="color: oklch(0 0 0 / 0.45)">淡灰字</p>
    <p id="subtle" style="color: var(--color-green-7); background: var(--color-green-1)">淡綠底的綠字</p>
    <p id="solid" style="color: var(--on-emphasis); background: var(--color-green-6)">綠底白字</p>
    <p id="solid-low" style="color: oklch(0.8 0.1 150); background: var(--color-green-6)">綠底上比白字還淡的字</p>
    <p id="disabled" style="color: var(--fg-disabled)">停用色的字</p>
    <div data-theme="dark" style="--color-green-6: oklch(0.7 0.23 142)"><p id="island" style="color: var(--on-emphasis); background: var(--color-green-6)">另一個主題的綠底白字</p></div>
    <div style="background: var(--color-blue-6)"><p id="banner" data-theme="dark" style="--color-blue-6: oklch(0.63 0.22 258); color: oklch(1 0 0 / 0.85)">底在外層主題、字在深色那一塊</p></div>
    <p id="reader" style="position: absolute; width: 1px; height: 1px; overflow: hidden; color: #fff">只給讀屏的字</p>
    <p id="layered" style="color: oklch(0.3 0 0); background: oklch(0 0 0 / 0.7)">疊了半透明深底的深字</p>
    <p id="gradient" style="color: oklch(0.75 0 0); background: linear-gradient(red, blue)">漸層上的字</p>
    <p id="faded" style="opacity: 0.4"><span>半透明的字</span></p>
    <p id="rgb" style="color: rgb(200, 200, 200)">rgb 不足</p>
    <p id="see-through" style="color: rgba(0, 0, 0, 0.3)">rgb 半透明不足</p>
    <p id="off" aria-disabled="true" style="color: rgb(200, 200, 200)">停用的字</p>
    <p id="deco" aria-hidden="true" style="color: rgb(200, 200, 200)">裝飾的字</p>`)
  const text = judgeTextContrast(await page.evaluate(readTextContrastInPage, { categoryHues: CATEGORY_HUES }))
  const names = (list) => list.map((item) => item.selector.split('#')[1]).join()
  ok(text.sampled === 16 && text.measured === 14 && Object.values(text.unmeasured).reduce((sum, nodes) => sum + nodes, 0) === 2, `看到 16 個字(標了停用、裝飾、只給讀屏的不算)、量了 ${text.measured} 個、沒量 2 個`)
  ok(text.unmeasured['底是漸層或圖'] === 1 && text.unmeasured['整塊半透明(opacity)'] === 1, `沒量到的寫得出原因(${JSON.stringify(text.unmeasured)})`)
  ok(names(text.insufficient) === 'weak,large,solid-low,disabled,layered,see-through', `oklch 不足、20px 的字照 4.5 判、實心底上比白配綠還淡、停用色卻沒標停用、疊在半透明底上才不足、半透明的字 → 都列出(${names(text.insufficient)})`)
  ok(names(text.violations) === 'rgb', `修前就會紅的那一種(兩邊都是 rgb)照舊紅,新量到的不進 violations(${names(text.violations)})`)
  ok(text.settled['淺色的淡灰字'] === 1 && text.settled['類別色淡底上的第 7 階字'] === 1 && text.settled['類別色實心底上的前景'] === 3, `規格已定案的三種都認得(實心底那種含頁面裡另一個主題的一塊)、不列(${JSON.stringify(text.settled)})`)
  const weak = text.insufficient[0]
  ok(weak.fg === '#aeaeae' && weak.bg === '#ffffff' && weak.ratio === 2.22, `讀到的就是畫面上的顏色(${weak.fg} / ${weak.bg} = ${weak.ratio})`)
  // 已知清單:同一種字色 / 底色才認;寫了 stories 就只認那幾則;真的清單每一列都要有理由
  const samples = await page.evaluate(readTextContrastInPage, { categoryHues: CATEGORY_HUES })
  const row = { fg: weak.fg, bg: weak.bg, why: '對照' }
  const listed = (known, story) => judgeTextContrast(samples, { known, story }).insufficient.map((item) => item.fg).includes(weak.fg)
  ok(!listed([row], '甲') && listed([{ ...row, bg: '#000000' }], '甲') && !listed([{ ...row, stories: ['甲'] }], '甲') && listed([{ ...row, stories: ['甲'] }], '乙'), '登記過的不再列;底色不同、不是登記的那一則 → 照列')
  const knownRows = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../../..', KNOWN_CONTRAST_PATH), 'utf8')).rows
  ok(knownRows.length > 0 && knownRows.every((item) => /^#[0-9a-f]{6}$/.test(item.fg) && /^#[0-9a-f]{6}$/.test(item.bg) && item.why?.length >= 12 && (!item.stories || item.stories.length > 0)) && new Set(knownRows.map((item) => `${item.fg}/${item.bg}`)).size === knownRows.length, `已知清單 ${knownRows.length} 列都有顏色與理由、沒有重複`)
  const lines = describeTextContrast([{ name: '甲', contrast: text }, { name: '乙', contrast: text }])
  ok(/看到 32 個字,量了 28 個、沒量 4 個/.test(lines[0]) && lines.some((line) => /#aeaeae \/ #ffffff {2}對比 2\.22\(要 4\.5\)× 2,例:甲「不足的字」/.test(line)), '整趟合計印得出量了幾個、沒量幾個與不足的清單')
} finally {
  await browser.close()
}

// ── CLI 對照組:--scope=changed 的 base 解析(2026-09-29 接進 PR CI 前查實的假綠)──
// 明確給一個不存在的 base 必須 INSTRUMENT-FAIL 紅,而且要在開靜態站 / 檢查建置之前就紅(不依賴 storybook-static 存不存在);
// 全零 sha(首推 / force-push 的 event.before)視同沒指定 → 走 origin/main 預設鏈並印出用了哪個 base。
{
  const REPO = join(dirname(fileURLToPath(import.meta.url)), '../../../..')
  // 腳本路徑寫成靜態字面值、以 cwd 定位(治理來源政策 harness-source-inventory:Node argv 的腳本運算元必須可審閱,計算出來的路徑不算)
  for (const args of [['--judge=pixels'], ['--judge=content', '--update-baseline']]) {
    const bad = spawnSync(process.execPath, ['scripts/gates/browser/visual-audit.mjs', '--static', ...args], { cwd: REPO, encoding: 'utf-8', timeout: 60_000 })
    ok(bad.status === 1 && /--judge 只收 all \/ stability \/ content/.test(bad.stderr), `${args.join(' ')} → 開始前就停(exit 1)`)
  }
  const runCli = (base) => spawnSync(process.execPath, ['scripts/gates/browser/visual-audit.mjs', '--static', '--scope=changed', '--no-diff', '--no-a11y', `--base=${base}`], { cwd: REPO, encoding: 'utf-8', timeout: 60_000 })
  const bad = runCli('no-such-ref-for-control')
  ok(bad.status === 1 && /INSTRUMENT-FAIL:--base=no-such-ref-for-control/.test(bad.stderr), `--base 指到不存在的 ref → exit 1 + INSTRUMENT-FAIL 指名(不退回 origin/main 猜;實得 exit ${bad.status})`)
  ok(!/owned static Storybook 就緒|build-info\.json/.test(`${bad.stdout}\n${bad.stderr}`), 'base 錯要在開靜態站 / 檢查建置之前就紅(與 storybook-static 存不存在無關)')
  const zero = runCli('0'.repeat(40))
  ok(/\[visual-audit\] scope=changed base=(origin\/main|main)\(/.test(zero.stdout), `全零 sha 視同沒指定 → 走預設鏈並印出 base(實得:${(zero.stdout.match(/scope=changed base=[^\n]*/) ?? ['沒印'])[0].slice(0, 80)})`)
}
// ── 截圖路徑不得有固定睡眠(2026-10-14):開完 story 與滑過之後一律走證據式等待 ──
// 舊寫法「互動類開完固定睡 1200ms」「滑過後固定睡 250ms」是「延遲反應已經到點」的代理(M37):Tooltip 500ms 延遲開啟落在截圖前後,
// 重拍後立刻再比就差 0.49%。現在 openStory 與滑過後的 waitForImages 都帶 pendingTimers: true(lib/launch-browser.mjs「計時器帳本」)。
// 靜態查原始碼(去掉註解):沒有 waitForTimeout(;openStory 呼叫帶 pendingTimers: true;executeVisualInteraction 的 settle 走 waitForImages + pendingTimers: true。
// 對照組:把舊寫法放回副本,每一種都要被抓到。
{
  const { readFileSync } = await import('node:fs')
  const REPO = join(dirname(fileURLToPath(import.meta.url)), '../../../..')
  const source = readFileSync(join(REPO, 'scripts/gates/browser/visual-audit.mjs'), 'utf-8')
  const problems = (text) => {
    const code = maskComments(text, { kind: 'ts' })
    const found = []
    if (/\bwaitForTimeout\s*\(/.test(code)) found.push('有 waitForTimeout(')
    const openCall = code.slice(code.indexOf('await openStory(page, url, {')).split(/\n\s*\}\)\n/)[0]
    if (!code.includes('await openStory(page, url, {') || !/\bpendingTimers:\s*true\b/.test(openCall)) found.push('openStory 沒帶 pendingTimers: true')
    const hoverCall = code.slice(code.indexOf('executeVisualInteraction(page, scenario.interaction')).split(/\n\s*\}\)\n/)[0]
    if (!code.includes('executeVisualInteraction(page, scenario.interaction') || !/settle:\s*\(p\)\s*=>\s*waitForImages\(p,\s*\{[^}]*\bpendingTimers:\s*true\b/.test(hoverCall)) found.push('滑過後的 settle 不是 waitForImages + pendingTimers: true')
    return found
  }
  const current = problems(source)
  ok(current.length === 0, `visual-audit 截圖路徑沒有固定睡眠,開完與滑過後都等排隊中的計時器(問題:${current.join('、') || '無'})`)
  const mutants = {
    '字串裡有註解記號、固定睡眠在後面': `${source}\nconst glob = 'src/*'\nawait page.waitForTimeout(1200)\n/* 說明 */\n`, // BL-817 同族;固定等待:對照組的突變內容,不是本檔的等待
    '互動類開完固定睡 1200ms': source.replace('beforeSettle: isInteractive ? null :', 'beforeSettle: isInteractive ? (p) => p.waitForTimeout(1200) :'), // 固定等待:對照組的突變內容,不是本檔的等待
    'openStory 拿掉 pendingTimers': source.replace(/\n\s*pendingTimers: true,\n/, '\n'),
    '滑過後不等計時器': source.replace("settle: (p) => waitForImages(p, { ledger: imageLedger, label, pendingTimers: true })", 'settle: (p) => waitForImages(p, { ledger: imageLedger, label })'),
  }
  for (const [name, text] of Object.entries(mutants)) {
    ok(text !== source && problems(text).length > 0, `對照組「${name}」被抓到(${problems(text).join('、') || '沒抓到 —— 查法壞了'})`)
  }
}
// ── 檢視頁狀態圖的檔名(BL-329):每一張 = 場景檔名--種類-鍵,種類只有 hover / focus / click ──
// 檔名是 user-review-page 對兩份量測的鍵;少帶種類(拍成 x--r0-0-undefined.png)兩份照樣對得上、卻分不出是哪一種狀態圖。
// 靜態查原始碼:每一處 reviewStateFile( 呼叫都寫明種類(字面)與鍵;拍狀態圖後的 settle 都等排隊中的計時器。對照組:少帶種類 / 種類打錯要被抓到。
{
  const { readFileSync } = await import('node:fs')
  const REPO = join(dirname(fileURLToPath(import.meta.url)), '../../../..')
  const source = readFileSync(join(REPO, 'scripts/gates/browser/visual-audit.mjs'), 'utf-8')
  const problems = (text) => {
    const code = maskComments(text, { kind: 'ts' })
    const calls = [...code.matchAll(/(?<!const )reviewStateFile\(([^)]*)\)/g)].map((m) => m[1])
    const found = []
    if (calls.length < 3) found.push(`只找到 ${calls.length} 處 reviewStateFile( 呼叫(滑過 / 聚焦 / 點擊各一處)`)
    for (const args of calls) if (!/^scenario\.file, '(hover|focus|click)', [\w.]+$/.test(args.trim())) found.push(`reviewStateFile(${args}) 沒寫明種類與鍵`)
    const settles = [...code.matchAll(/settle: \(p\) => waitForImages\(p, \{([^\n]*)\}\),?\n/g)].map((m) => m[1])
    if (settles.length < 4 || settles.some((x) => !/\bpendingTimers:\s*true\b/.test(x))) found.push('狀態圖的 settle 沒有都等排隊中的計時器')
    return found
  }
  const current = problems(source)
  ok(current.length === 0, `檢視頁狀態圖檔名都寫明種類與鍵、settle 都等計時器(問題:${current.join('、') || '無'})`)
  const mutants = {
    '字串裡有註解記號、少帶種類的呼叫在後面': `${source}\nconst glob = 'src/*'\nreviewStateFile(scenario.file, row.key)\n/* 說明 */\n`, // BL-817 同族
    '滑過少帶種類': source.replace("reviewStateFile(scenario.file, 'hover', row.key)", 'reviewStateFile(scenario.file, row.key)'),
    '種類打錯': source.replace("reviewStateFile(scenario.file, 'click', c.key)", "reviewStateFile(scenario.file, 'tap', c.key)"),
    '聚焦後不等計時器': source.replace("label: `${label} 聚焦 ${key}`, pendingTimers: true", "label: `${label} 聚焦 ${key}`"),
  }
  for (const [name, text] of Object.entries(mutants)) {
    ok(text !== source && problems(text).length > 0, `對照組「${name}」被抓到(${problems(text).join('、') || '沒抓到 —— 查法壞了'})`)
  }
}
// ── 重拍參考版那一步蓋進舊樹的檔要齊(visual-regression.yml「Recapture the reference commit in the same container」)──
// 那一步拿今天的截圖程式去拍上一個發行版的樹,程式讀的資料檔舊樹不一定有;少蓋一個,重拍一開始就死,而且只有真的重拍時才會跑到。
// 從截圖程式沿 import 走一遍:讀到的每個 scripts/data/*.json、scripts/lib 以外的程式,都要是那一步蓋進去的,或寫在 OLD_TREE_HAS。
{
  const REPO = join(dirname(fileURLToPath(import.meta.url)), '../../../..')
  const ENTRY = 'scripts/gates/browser/visual-audit.mjs'
  /** 不蓋:套件自己的原始碼,拍的是哪一版就用哪一版的 */
  const OLD_TREE_HAS = ['packages/governance/src/closed-tool-execution.mjs']
  const missing = (workflow, extra = '') => {
    const step = workflow.split(/^ {6}- name: /m).find((s) => s.startsWith('Recapture the reference commit')) ?? ''
    const copied = [...step.matchAll(/^ *cp (?:-R )?"\$GITHUB_WORKSPACE\/([^"]+)" (\S+)$/gm)].filter((m) => m[1].replace(/\.$/, '') === m[2]).map((m) => m[2])
    const covered = (file) => OLD_TREE_HAS.includes(file) || copied.some((c) => (c.endsWith('/') ? file.startsWith(c) : file === c))
    const seen = new Set(), queue = [ENTRY], needs = new Set()
    while (queue.length) {
      const file = queue.pop()
      if (seen.has(file)) continue
      seen.add(file); needs.add(file)
      const code = maskComments(readFileSync(join(REPO, file), 'utf-8') + (file === ENTRY ? extra : ''), { kind: 'ts' })
      for (const [, to] of code.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*['"](\.[^'"]+)['"]/g)) queue.push(join(dirname(file), to))
      for (const [data] of code.matchAll(/scripts\/data\/[\w./-]+\.json/g)) needs.add(data)
    }
    return { files: seen.size, gone: [...needs].filter((file) => !covered(file)).sort() }
  }
  const workflow = readFileSync(join(REPO, '.github/workflows/visual-regression.yml'), 'utf-8')
  const now = missing(workflow)
  ok(now.files > 10 && now.gone.length === 0, `重拍參考版那一步把截圖程式要讀的檔都蓋進舊樹(走過 ${now.files} 支;少蓋:${now.gone.join('、') || '無'})`)
  const line = '          cp "$GITHUB_WORKSPACE/scripts/data/visual-contrast-known.json" scripts/data/visual-contrast-known.json\n'
  for (const [name, got, want] of [
    ['拿掉一行 cp', missing(workflow.replace(line, '')), 'scripts/data/visual-contrast-known.json'],
    ['整行註解掉', missing(workflow.replace(line, `#${line}`)), 'scripts/data/visual-contrast-known.json'],
    ['程式多讀一個檔', missing(workflow, "\nreadFileSync('scripts/data/new-list.json')\n"), 'scripts/data/new-list.json'],
    ['程式多用一支 scripts/lib 以外的', missing(workflow, "\nimport '../static/ci-tail-keep-annotations.mjs'\n"), 'scripts/gates/static/ci-tail-keep-annotations.mjs'],
  ]) ok(got.gone.length === 1 && got.gone[0] === want, `對照組「${name}」被抓到(${got.gone.join('、') || '沒抓到'})`)
}
console.log(`\n✅ test-visual-audit:${checks} 題全過(判定表 + 合成 DOM 讀值兩面(幾何、文字對比)+ CLI base 解析 + 截圖路徑無固定睡眠 + 狀態圖檔名 + 重拍參考版的檔齊全)`)
