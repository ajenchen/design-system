#!/usr/bin/env node
// @font-independent: Range 只判每一格的字放不放得下、取滑過的點;每一格事先寫明該放得下或放不下,量到的跟寫明的不同就記成儀器失效,字寬變了不會默默換判定(BL-276;判準見 scripts/lib/cjk-font-probe.mjs)
/**
 * @implements packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md#SurfaceHeader 「佔位 = 標題一行高(`CHROME_UNBOUNDED_SLOT` 把 × 縮成標題行高、`[data-dismiss]` 靠上),小標、說明出現與否都不移動;沒有小標時 × 中線 = 標題中線」
 * @implements packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md#SurfaceHeader 「選填,放標題上方;一行(截斷規則同標題);`text-caption font-medium text-fg-secondary`(12px / 500)」
 * @implements packages/design-system/src/components/Tooltip/tooltip.spec.md#何時用 「**截斷文字 → 用 tooltip 顯示完整內容。** 但只有當文字實際被截斷時才顯示」
 * @implements packages/design-system/src/patterns/element-anatomy/truncated-text.spec.md#消費者變異點 「放不下時由這段字自己出省略號、滑過看全文」
 * @implements packages/design-system/src/components/Tooltip/tooltip.spec.md#邊界狀態 「外層已經有提示時,裡面的截斷提示不出」
 * @implements packages/design-system/src/components/Input/input.spec.md#View 「純顯示、唯讀、停用的值放不下時單行截斷，滑過看全文」
 * @implements packages/design-system/src/components/NumberInput/number-input.spec.md#邊界案例 「view / readonly / disabled 的格式化數字單行截斷(省略號),滑過看全文」
 * @implements packages/design-system/src/components/LinkInput/link-input.spec.md#極長 URL（邊界） 「link / readonly / view / disabled 狀態超寬時 ellipsis 截斷,不換行;截斷時 hover 顯 tooltip 顯完整文字」
 * @implements packages/design-system/src/components/PeoplePicker/people-picker.spec.md#E. 共享 SSOT 「人名按空間 ellipsis,放不下時滑過看全名」
 * @implements packages/design-system/src/components/Field/field-controls.spec.md#null / undefined 值(2026-07-08 user 拍板 — 半形 hyphen + editable × surface 分流) 「Input 的值放不下時滑過顯示全文(2026-12-22 user「要，滑過顯示全文」,編輯中不出)」
 * @implements packages/design-system/src/components/Tooltip/tooltip.spec.md#A11y 預設 「觸發點是輸入框時,跟它的值同字也不掛,2026-12-22」
 * @implements packages/design-system/src/components/SelectMenu/select-menu-unrestricted.spec.md#欄位顯示 「名稱放不下時**單行截斷、滑過看全文**,可編輯 / 唯讀 / 停用 / 檢視都一樣」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#十一、Cell 單行截斷原則 「截斷 hover 顯 tooltip。」
 * @gate-contract
 *   保證: 浮層標題區(SurfaceHeader)照 `patterns/overlay-surface/overlay-surface.spec.md`「SurfaceHeader」的結構:
 *         (1) **×** 固定在 header 頂部、佔位 = 標題一行高 —— × 中線離 header 內容區上緣 = 標題行高 / 2;
 *             沒有小標時 × 中線 = 標題中線;小標、說明出現與否 × 都不移動(同一種浮層有無小標,× 離頂相同)。
 *         (2) **小標**(SurfaceEyebrow):12px / 500 / 與 `text-fg-secondary` 同色、一行、下緣到標題上緣 2px。
 *         量的是 getBoundingClientRect 與 computed style 的數字(M32),不讀 class;標準 / 寬鬆兩種密度都量。
 *   紅: 任一處差超過容許值 → 指名「哪一則、哪一種情境、哪一項、差多少」並 exit 1。
 *       例:2026-11-10 修前(main 8eb473c7)決策卡「1 / 3」到題目 0px(應 2)。
 *       該量到的東西少於下限 = 儀器失效(INSTRUMENT-FAIL),exit 1,不讀成通過。
 *         (3) **放不下的字有省略號、滑過看全文**:浮層標題(Dialog / Sheet / Popover 真元件)、欄位的純顯示 / 唯讀 / 停用值、多選欄位只選「不限」的每一種畫法、
 *             `TruncatedText` 直接放在區塊裡、DataTable 文字類格子鎖在最窄欄寬,每一種各一格 + 放得下的對照(不得出提示)。
 *             欄位外面再包一個停用原因的提示時只出原因那一個、滑鼠直接落在清除 × 上時只出 × 那一個(兩個同時開會互相蓋住);密碼放不下也不出。
 *             省略號 = 那段字自己的區塊容器在裁切而且 text-overflow: ellipsis(外層裁切層的省略號畫不到裡層區塊的字);
 *             提示 = Playwright 真的滑過那段字、等全文畫出來。
 *       2026-11-10 修前(b1-overlay d3c92e47):Sheet 標題截斷後滑過沒有 tooltip(n7 第六節 1;Dialog / Popover 07-29 b644488f 已補、Sheet 漏)。
 *       2026-12-22 修前(BL-816,3e59c2993):單行輸入框的純顯示與表格文字欄 —— 截斷字是純行內盒子,量到的寬恆為 0,提示永遠不開;
 *       數字欄(純顯示 / 唯讀 / 停用、表格數字與金額)被外層直接切掉,沒有省略號;表格人員欄的名字有省略號、滑過沒有全名。
 *       2026-12-22 修前(BL-846,4d4b015a0):多選欄位只選「不限」、自訂名稱放不下 —— 可編輯的兩種畫法有省略號、滑過沒有全文;唯讀、停用、檢視連省略號都沒有;單選與日期欄位滑鼠直接落在清除 × 上時,值的全文蓋住「清除選取」。
 *       `--selftest` 六種對照組((e) = 藏掉 tooltip → 截斷的每格必紅、沒截斷那格照舊綠;(f) = 截斷字打回純行內 → 指名的那幾格必紅、放得下的照舊綠):(a) 判定函式吃實測數字(修前 0 / 修後 2 / OV-ga02 修前 × 在兩行正中 +11.5)必紅 / 必綠;
 *       (b) 頁面上把標題區打回置中(header 與 × 都 align center)→ 有小標或說明的情境 × 必紅、只有標題的照舊綠;
 *       (c) 小標下距歸零 → 每個小標必紅、× 不受牽連;(d) 每顆 × 往下推 3px → 每一處 × 必紅且位移 = 3(±0.25)。
 *   綠: 全部在容許值內、每一則都量到下限以上。
 *
 * 出處((1)(2) 逐字與時間住 overlay-surface.spec.md「SurfaceHeader」標題區;(3) = tooltip.spec.md「何時用」截斷文字那條與 data-table.spec.md 十一):user 2026-10-29T08:36:00Z 反問(× 不該因可選的一行而移動,只取方向)、
 *       2026-10-29T09:03:42Z 提案(小標 12px / 500 / fg-secondary、距標題 2px、一行;問句,AI 採用)、2026-11-06「照你建議」(說明位置乙)。
 * Run: `node scripts/gates/browser/overlay-header-title-area-invariant.mjs [--static=dir] [--selftest] [--json=out]`
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import {
  INSTRUMENT_FAIL_MARKER,
  openStory,
  StoryRenderInstrumentError,
  launchBrowserOrSkip,
  requireFreshStorybookBuild,
} from '../../lib/launch-browser.mjs'
import { describeCjkFont, probeCjkFont } from '../../lib/cjk-font-probe.mjs'

const ROOT = process.cwd()
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3)
const staticArg = arg('static')
const S = staticArg ? (staticArg.startsWith('/') ? staticArg : join(ROOT, staticArg)) : join(ROOT, 'storybook-static')
const SELFTEST = process.argv.includes('--selftest')
const DENSITIES = ['md', 'lg']
const JSON_OUT = arg('json')
const TOL_X = 1 // px:× 中線
const TOL_GAP = 0.5 // px:小標下緣 → 標題上緣

// min = 每種密度至少量到幾個(少了 = 儀器失效)
const TARGETS = [
  // 決策卡三題步進:第一題有小標「1 / 3」
  { id: 'design-system-components-agentpanel-展示--decision-card-open', min: { 'x-slot': 1, 'eyebrow-gap': 1, 'eyebrow-type': 1 } },
  // 決策卡單題:沒有小標
  { id: 'design-system-components-agentpanel-展示--decision-card-single', min: { 'x-slot': 1, 'x-title': 1 } },
  // test-only 夾具:Modal 層級(標題 16)只有標題 / + 說明 / + 小標;非 modal 層級(標題 14)只有標題 / + 小標
  { id: 'design-system-internal-patterns-overlay-surface--header-title-area', min: { 'x-slot': 5, 'x-title': 3, 'eyebrow-gap': 2, 'eyebrow-type': 2, 'x-same': 2 } },
]
const KIND_NAME = {
  'x-slot': '× 離 header 頂(應 = 標題行高 / 2)',
  'x-title': '× 中線 − 標題中線(沒有小標時)',
  'x-same': '× 離頂:有小標 − 只有標題(同一層級)',
  'eyebrow-gap': '小標下緣 → 標題上緣(應 2)',
  'eyebrow-type': '小標字樣(12 / 500 / fg-secondary / 一行)',
  'text-tooltip': '放不下的字有省略號、滑過看全文',
  'shown-text': '畫面上的字是夾具寫的那一段',
  'one-tooltip': '同時碰到兩個提示時只出該出的那一個',
}

// ── 判定(純函式;selftest (a) 直接吃實測數字)──
function judgeProbe(p) {
  if (p.kind === 'text-tooltip') {
    const ellipsis = p.expect ? p.ellipsis : true // 放得下的字沒有省略號可談
    return {
      ok: ellipsis && p.expect === p.got && !p.doubled,
      why: `${p.doubled ? '輸入框把同一段字又掛成描述(讀屏念兩次)、' : ''}${p.expect ? `放不下、${p.ellipsis ? '有' : '沒有'}省略號` : p.quiet ? '放不下但不該出(密碼 / 編輯中)' : '放得下'}、滑過${p.got ? '有' : '沒有'}全文 tooltip(應${p.expect ? '有' : '沒有'})`,
    }
  }
  // 不印實際的字:紅的時候畫面上的就是該遮住的值
  if (p.kind === 'shown-text') return { ok: p.shown === p.want, why: p.shown === p.want ? `畫面上是「${p.want}」` : `畫面上不是「${p.want}」,而是另一段 ${p.shown.length} 個字` }
  if (p.kind === 'one-tooltip') {
    return { ok: p.reason && p.others.length === 0, why: `該出的那一個(停用原因 / 清除鈕的名稱)${p.reason ? '有' : '沒有'}出、同時開的其他提示 ${p.others.length} 個${p.others[0] ? `(「${p.others[0].slice(0, 24)}」)` : ''}(應 0)` }
  }
  if (p.kind === 'eyebrow-gap') {
    const ok = Math.abs(p.value - 2) <= TOL_GAP
    return { ok, why: `${p.value.toFixed(2)}px(應 2 ± ${TOL_GAP})` }
  }
  if (p.kind === 'eyebrow-type') {
    const bad = []
    if (p.fontSize !== 12) bad.push(`字級 ${p.fontSize}`)
    if (p.fontWeight !== 500) bad.push(`字重 ${p.fontWeight}`)
    if (!p.colorMatch) bad.push(`顏色 ${p.color} ≠ fg-secondary ${p.expectColor}`)
    if (p.lines > 1.05) bad.push(`行數 ${p.lines.toFixed(2)}`)
    return { ok: bad.length === 0, why: bad.length ? bad.join(' / ') : '12 / 500 / fg-secondary / 一行' }
  }
  const ok = Math.abs(p.value) <= TOL_X
  return { ok, why: `${p.value >= 0 ? '+' : ''}${p.value.toFixed(2)}px(容許 ±${TOL_X})` }
}

// ── 頁面量測(瀏覽器內執行)──
function measurePage({ sabotage }) {
  const out = []
  const errors = []
  const probe = document.createElement('span')
  probe.className = 'text-fg-secondary'
  probe.textContent = 'x'
  document.body.appendChild(probe)
  const expectColor = getComputedStyle(probe).color
  probe.remove()
  const density = document.documentElement.getAttribute('data-density') ?? document.body.getAttribute('data-density')
  const headers = [...document.querySelectorAll('[data-slot="surface-header"]')]
  const perTier = {}
  for (const h of headers) {
    const caseName = h.closest('[data-case]')?.getAttribute('data-case') ?? 'decision-card'
    const tier = h.closest('[data-tier]')?.getAttribute('data-tier') ?? 'decision-card'
    const x = [...h.querySelectorAll('button')].at(-1) // × 永遠最右
    const title = h.querySelector('[data-header-part="title"]') ?? h.querySelector('span[id]')
    if (!x || !title) { errors.push(`${caseName}:找不到 × 或標題`); continue }
    if (sabotage === 'shift') x.style.translate = '0 3px'
    const eyebrow = h.querySelector('[data-slot="surface-eyebrow"]')
      ?? [...h.querySelectorAll('span')].find((s) => !s.querySelector('span') && /^\d+ \/ \d+$/.test(s.textContent.trim()))
    const hr = h.getBoundingClientRect()
    const hcs = getComputedStyle(h)
    const contentTop = hr.top + parseFloat(hcs.borderTopWidth) + parseFloat(hcs.paddingTop)
    const tr = title.getBoundingClientRect()
    const tLH = parseFloat(getComputedStyle(title).lineHeight)
    const xr = x.getBoundingClientRect()
    const xC = xr.top + xr.height / 2
    const round = (n) => Math.round(n * 100) / 100
    const xFromTop = round(xC - contentTop)
    out.push({ kind: 'x-slot', case: caseName, value: round(xFromTop - tLH / 2), raw: xFromTop })
    ;(perTier[tier] ??= {})[eyebrow ? 'eyebrow' : 'plain'] = xFromTop
    if (!eyebrow) out.push({ kind: 'x-title', case: caseName, value: round(xC - (tr.top + tLH / 2)) })
    if (eyebrow) {
      const er = eyebrow.getBoundingClientRect()
      const ecs = getComputedStyle(eyebrow)
      out.push({ kind: 'eyebrow-gap', case: caseName, value: round(tr.top - er.bottom) })
      out.push({
        kind: 'eyebrow-type', case: caseName,
        fontSize: parseFloat(ecs.fontSize), fontWeight: Number(ecs.fontWeight),
        color: ecs.color, expectColor, colorMatch: ecs.color === expectColor,
        lines: er.height / parseFloat(ecs.lineHeight),
      })
    }
  }
  for (const [tier, v] of Object.entries(perTier)) {
    if (v.eyebrow != null && v.plain != null) out.push({ kind: 'x-same', case: `${tier}:有小標 vs 只有標題`, value: Math.round((v.eyebrow - v.plain) * 100) / 100 })
  }
  return { out, errors, density }
}

async function runPages(page, sv, sabotage) {
  const rows = []
  const instrument = []
  for (const density of DENSITIES) for (const t of TARGETS) {
    const kinds = Object.keys(t.min)
    const url = `${sv.origin}/iframe.html?id=${encodeURIComponent(t.id)}&viewMode=story&globals=${encodeURIComponent(`density:${density}`)}`
    let res
    try {
      res = await openStory(page, url, {
        settleFrames: 10,
        notFound: sv.notFound,
        // 等「要量的那個東西本身」出現(M32 第四題),不靠固定睡眠
        waitFor: () => [...document.querySelectorAll('[data-slot="surface-header"]')].some((h) => h.querySelector('button')),
        beforeSettle: sabotage?.css ? async (p) => { await p.addStyleTag({ content: sabotage.css }) } : null,
        probe: measurePage,
        probeArg: { sabotage: sabotage?.page ?? null },
      })
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrument.push(`${t.id}(${density}):${error.message}`)
      continue
    }
    const m = res.probe
    for (const e of m.errors) instrument.push(`${t.id}(${density}):${e}`)
    for (const kind of kinds) {
      const n = m.out.filter((p) => p.kind === kind).length
      if (n < t.min[kind]) instrument.push(`${t.id}(${density}):${KIND_NAME[kind]} 只量到 ${n} 個(下限 ${t.min[kind]})`)
    }
    for (const p of m.out) {
      const j = judgeProbe(p)
      rows.push({ ...p, story: t.id, density, ok: j.ok, why: j.why, label: `${t.id.split('--')[1]} / ${p.case} / ${density} / ${KIND_NAME[p.kind]}` })
    }
  }
  return { rows, instrument }
}

// ── selftest (a):判定函式吃實測數字 ──
const JUDGE_TABLE = [
  ['決策卡小標距題目(修前 main 8eb473c7 實測 0)', { kind: 'eyebrow-gap', value: 0 }, false],
  ['小標距標題 2(規格)', { kind: 'eyebrow-gap', value: 2 }, true],
  ['小標距標題 4(Carbon 值,非本 DS)', { kind: 'eyebrow-gap', value: 4 }, false],
  ['小標字重 400(Carbon 值,非本 DS)', { kind: 'eyebrow-type', fontSize: 12, fontWeight: 400, colorMatch: true, lines: 1 }, false],
  ['小標換成兩行', { kind: 'eyebrow-type', fontSize: 12, fontWeight: 500, colorMatch: true, lines: 2 }, false],
  ['小標字樣正確', { kind: 'eyebrow-type', fontSize: 12, fontWeight: 500, colorMatch: true, lines: 1 }, true],
  ['Dialog 有說明時 × 在兩行正中(OV-ga02 修前 +11.5)', { kind: 'x-title', value: 11.5 }, false],
  ['決策卡有小標時 × 改對齊小標行(n7 D2-B,上移 2.7)', { kind: 'x-same', value: -2.71 }, false],
  ['× 固定頂部(現況 0)', { kind: 'x-slot', value: 0 }, true],
  ['Sheet 標題截斷、滑過沒有 tooltip(修前 sheet.tsx SheetTitle 只有 truncate)', { kind: 'text-tooltip', expect: true, ellipsis: true, got: false }, false],
  ['數字被外層切掉、沒有省略號(修前 number-input.tsx)', { kind: 'text-tooltip', expect: true, ellipsis: false, got: true }, false],
  ['沒截斷卻出 tooltip', { kind: 'text-tooltip', expect: false, ellipsis: false, got: true }, false],
  ['唯讀輸入框的提示又掛成描述(讀屏念兩次)', { kind: 'text-tooltip', expect: true, ellipsis: true, got: true, doubled: true }, false],
  ['截斷且有 tooltip', { kind: 'text-tooltip', expect: true, ellipsis: true, got: true }, true],
  ['停用原因與全文同時開(修前 number-input.tsx / link-input.tsx / person-display.tsx / select.tsx / date-picker.tsx)', { kind: 'one-tooltip', reason: true, others: ['NT$ 128,450,000.00'] }, false],
  ['包了停用原因卻一個都沒出', { kind: 'one-tooltip', reason: false, others: [] }, false],
  ['滑到清除 × 時值的全文也開(修前 select.tsx / date-picker.tsx)', { kind: 'one-tooltip', reason: true, others: ['企業年約方案(含專屬客服)'] }, false],
  ['只出停用原因', { kind: 'one-tooltip', reason: true, others: [] }, true],
  ['純顯示的密碼印出明文(修前 input.tsx)', { kind: 'shown-text', want: '••••••••', shown: 'demo-key-0123456789' }, false],
  ['純顯示的密碼露出長度', { kind: 'shown-text', want: '••••••••', shown: '•••••••••••••••••••' }, false],
  ['純顯示的密碼固定八個點', { kind: 'shown-text', want: '••••••••', shown: '••••••••' }, true],
  ['放得下、沒有 tooltip', { kind: 'text-tooltip', expect: false, ellipsis: false, got: false }, true],
]

// ── (3) 放不下的字:省略號 + 滑過看全文(tooltip.spec.md「何時用」截斷文字那條)──
// 夾具都是真元件、不 inert(滑鼠要進得去):浮層標題與欄位的值(`[data-tooltip-case]` + `data-expect`,同一則範例)、
// DataTable「第一行對齊夾具」的文字類欄鎖在使用者拖得到的最窄寬(讀原始碼的 MIN_COLUMN_WIDTH,不抄數字;每一欄都必須放不下)。
// 前提(不成立 = 儀器失效):寫了 tooltip 的那一格字真的放不下、寫了 none 的真的放得下;編輯中的輸入框與密碼例外:字放不下也不出提示。
const NARROW = Number(readFileSync(join(ROOT, 'packages/design-system/src/components/DataTable/data-table.tsx'), 'utf8').match(/export const MIN_COLUMN_WIDTH = (\d+)/)?.[1])
const TABLE_COLS = ['t_string', 't_number', 't_currency', 't_date', 't_time', 't_select', 't_person', 't_url', 't_title']
const tableConfig = (editable) => ({ size: 'md', editable, cols: TABLE_COLS, rows: 'single', rowCount: 3, colWidth: NARROW, longValues: true, width: 1400 })
const TOOLTIP_PAGES = [
  { id: 'design-system-internal-patterns-overlay-surface--header-title-tooltip', min: 48 },
  { id: 'design-system-components-datatable-展示--first-line-matrix', name: 'table', cols: TABLE_COLS, cfg: tableConfig(false), min: TABLE_COLS.length },
  { id: 'design-system-components-datatable-展示--first-line-matrix', name: 'table-editable', cols: TABLE_COLS, cfg: tableConfig(true), min: TABLE_COLS.length },
]
/** 每一格第一段看得到的字:放不放得下、有沒有省略號、滑過哪一點(瀏覽器內執行) */
function readTexts({ cols }) {
  const hosts = cols
    ? cols.map((c) => [c, document.querySelector(`[data-first-line-fixture] :is([role="cell"], [role="gridcell"])[data-column-id="${c}"]`), true])
    : [...document.querySelectorAll('[data-tooltip-case]')].map((e) => [e.dataset.tooltipCase, e, e.dataset.expect !== 'none'])
  // 行內元素的 overflow 不作用,不算裁切層
  const clips = (e) => { const cs = getComputedStyle(e); return cs.display !== 'inline' && cs.overflowX !== 'visible' }
  return hosts.filter(([, host]) => host).map(([name, host, expect]) => {
    const mode = host.dataset.expect
    const want = host.dataset.expectText
    // action:滑鼠直接落在清除 × 上(不先經過字),該出的是 × 的名稱;字照樣要放不下(前提)
    const action = mode === 'action' ? host.querySelector('[data-field-clear] :is(button, [role="button"])') : null
    const reason = action ? action.getAttribute('aria-label') : host.querySelector('[data-reason]')?.dataset.reason
    const center = action?.getBoundingClientRect()
    // 原生輸入框的字不是文字節點:看輸入框自己放不放得下。編輯中與密碼放不下也不出提示(quiet)。單選欄位給原生表單用的那顆看不見(aria-hidden),不算
    const input = host.querySelector('input:not([type="hidden"], [aria-hidden="true"])')
    if (input?.value) {
      const b = input.getBoundingClientRect(); const cs = getComputedStyle(input)
      return { name, expect, mode, reason, full: input.value, fits: input.scrollWidth <= input.clientWidth, quiet: (!input.readOnly && !input.disabled) || input.type === 'password', ellipsis: cs.textOverflow === 'ellipsis', x: b.left + Math.min(8, b.width / 2), y: b.top + b.height / 2 }
    }
    const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT)
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      const range = document.createRange(); range.selectNodeContents(t)
      const r = range.getBoundingClientRect()
      if (!t.textContent.trim() || r.width <= 1 || getComputedStyle(t.parentElement).visibility === 'hidden') continue
      const hr = host.getBoundingClientRect()
      let left = Math.max(r.left, hr.left); let right = Math.min(r.right, hr.right)
      for (let a = t.parentElement; a && a !== host; a = a.parentElement) if (clips(a)) { const b = a.getBoundingClientRect(); left = Math.max(left, b.left); right = Math.min(right, b.right) }
      // text-overflow 只管自己這個區塊容器裡的行內內容:字的區塊容器自己要裁切、自己要 ellipsis,而且不是 flex / grid
      let box = t.parentElement
      while (getComputedStyle(box).display === 'inline') box = box.parentElement
      const cs = getComputedStyle(box)
      const tops = [...range.getClientRects()].map((q) => q.top)
      const wrapped = Math.max(...tops) - Math.min(...tops) > r.height / 4 // 換成好幾行 = 一行放不下(這裡量的每一格都是單行)
      return {
        name, expect, mode, reason, want, full: t.textContent, fits: !wrapped && r.right <= right + 0.5 && r.left >= left - 0.5,
        ellipsis: clips(box) && cs.textOverflow === 'ellipsis' && /^(block|inline-block|flow-root|list-item)$/.test(cs.display),
        ...(center ? { x: center.left + center.width / 2, y: center.top + center.height / 2 } : { x: left + Math.min(8, (right - left) / 2), y: r.top + r.height / 2 }),
      }
    }
    return { name, expect, full: null }
  })
}
/** 停用原因出來之後再看一個開啟延遲那麼久(兩個計時器在同一次滑過排下,慢機器上可能前後腳到):期間出過的提示全部記下(瀏覽器內執行) */
async function watchTooltips(reason) {
  const seen = new Set()
  const read = () => {
    for (const tip of document.querySelectorAll('[role="tooltip"]')) if (tip.parentElement.getBoundingClientRect().width > 1) seen.add(tip.textContent)
  }
  const wait = (ms) => new Promise((done) => setTimeout(done, ms)) // 固定等待:取樣間隔:要看滿一個開啟延遲,才知道晚一步的第二個提示有沒有出來
  for (let waited = 0; waited < 2500 && !seen.has(reason); waited += 50) { await wait(50); read() }
  for (let waited = 0; waited < 700; waited += 50) { await wait(50); read() }
  return { reason: seen.has(reason), others: [...seen].filter((text) => text !== reason) }
}
async function runTooltip(page, sv, sabotageCss, pages = TOOLTIP_PAGES) {
  const rows = []
  const instrument = []
  for (const target of pages) {
    const story = target.name ?? target.id.split('--')[1]
    const url = `${sv.origin}/iframe.html?id=${encodeURIComponent(target.id)}&viewMode=story${target.cfg ? `&tblcfg=${encodeURIComponent(JSON.stringify(target.cfg))}` : ''}`
    try {
      await openStory(page, url, {
        settleFrames: 5,
        notFound: sv.notFound,
        waitFor: () => document.querySelector('[data-tooltip-case], [data-first-line-fixture] [role="row"][data-row-index="1"]'),
        beforeSettle: sabotageCss ? async (p) => { await p.addStyleTag({ content: sabotageCss }) } : null,
      })
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrument.push(`${story}:${error.message}`)
      continue
    }
    // 放不放得下靠字寬:中文不是真的中文字型畫的就是前提不成立(BL-276)
    const font = await probeCjkFont(page)
    if (!font.ok) { instrument.push(`${story}:${describeCjkFont(font)}`); continue }
    const names = (await page.evaluate(readTexts, { cols: target.cols })).map((c) => c.name)
    if (names.length < target.min) instrument.push(`${story}:只量到 ${names.length} 格(下限 ${target.min})`)
    for (const name of names) {
      // 位置現算:上一格的提示收起、頁面捲動之後,舊座標不可信
      await page.evaluate(([n, cols]) => (cols ? null : document.querySelector(`[data-tooltip-case="${n}"]`)?.scrollIntoView({ block: 'center' })), [name, target.cols])
      const c = (await page.evaluate(readTexts, { cols: target.cols })).find((x) => x.name === name)
      if (c?.full == null) { instrument.push(`${story} / ${name}:找不到看得到的字`); continue }
      if (c.want) {
        const p = { kind: 'shown-text', case: name, expect: false, want: c.want, shown: c.full }
        const j = judgeProbe(p)
        rows.push({ kind: p.kind, case: name, expect: false, story: target.id, density: 'md', ok: j.ok, why: j.why, label: `${story} / ${name} / ${KIND_NAME[p.kind]}` })
        if (!j.ok) continue // 字不對,放不放得下就不用談
      }
      if (c.quiet ? c.fits || c.expect : c.expect === c.fits) { instrument.push(`${story} / ${name}:字${c.fits ? '放得下' : '放不下'},夾具前提不成立`); continue }
      await page.mouse.move(c.x - 1, c.y)
      await page.mouse.move(c.x, c.y, { steps: 2 })
      const oneOnly = c.mode === 'reason' || c.mode === 'action' ? await page.evaluate(watchTooltips, c.reason) : null
      const got = oneOnly ? oneOnly.reason : await page.waitForFunction((full) => [...document.querySelectorAll('[role="tooltip"]')]
        .some((x) => x.textContent === full && x.parentElement.getBoundingClientRect().width > 1), c.full, { timeout: 2500 }).then(() => true, () => false)
      // 輸入框的提示就是它的值:讀屏已念過,不得再用 aria-describedby 指到提示
      const doubled = await page.evaluate((n) => {
        const ids = (document.querySelector(`[data-tooltip-case="${n}"] input`)?.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean)
        return ids.some((id) => document.getElementById(id)?.getAttribute('role') === 'tooltip')
      }, name)
      // 收掉 tooltip 再量下一格(不然它蓋在下一格的字上):Radix 離開觸發點後要再一次指標移動才判定出了 grace 區,所以分步移兩次
      await page.mouse.move(1, 1, { steps: 4 })
      await page.mouse.move(3, 3)
      await page.waitForFunction(() => !document.querySelector('[data-radix-popper-content-wrapper]'), null, { timeout: 4000 }).catch(() => {})
      const p = oneOnly
        ? { kind: 'one-tooltip', case: name, expect: true, ...oneOnly }
        : { kind: 'text-tooltip', case: name, expect: c.expect, quiet: c.quiet, ellipsis: c.ellipsis, got, doubled }
      const j = judgeProbe(p)
      rows.push({ ...p, story: target.id, density: 'md', ok: j.ok, why: j.why, label: `${story} / ${name} / ${KIND_NAME[p.kind]}` })
    }
  }
  return { rows, instrument }
}

// ── selftest (b)(c)(d):頁面破壞 ──
const PAGE_SABOTAGE = [
  ['標題區打回置中(header 與 × 都 align center)', {
    css: '[data-slot="surface-header"]{align-items:center!important}[data-slot="surface-header"]>*{align-self:center!important}',
  }, (res, base) => {
    // 有小標 / 說明的情境(左欄比 × 槽高)× 必紅;只有標題的照舊綠
    const tall = (r) => /eyebrow|description|decision-card-open/.test(`${r.case}|${r.story}`)
    const xs = res.rows.filter((r) => r.kind === 'x-slot')
    return xs.some((r) => tall(r)) && xs.every((r) => (tall(r) ? !r.ok : r.ok))
  }],
  ['小標下距歸零', { css: '[data-slot="surface-eyebrow"]{margin-bottom:0!important}' },
    (res) => res.rows.filter((r) => r.kind === 'eyebrow-gap').length > 0
      && res.rows.every((r) => (r.kind === 'eyebrow-gap' ? !r.ok && Math.abs(r.value) <= 0.25 : r.ok))],
  ['每顆 × 往下推 3px', { page: 'shift' }, (res, base) => {
    const xs = res.rows.filter((r) => r.kind === 'x-slot' || r.kind === 'x-title')
    const bx = base.rows.filter((r) => r.kind === 'x-slot' || r.kind === 'x-title')
    return xs.length > 0 && xs.length === bx.length && xs.every((r, i) => !r.ok && Math.abs(r.value - bx[i].value - 3) <= 0.25)
  }],
]

const problems = []
if (SELFTEST) {
  for (const [name, p, expectOk] of JUDGE_TABLE) {
    const j = judgeProbe(p)
    if (j.ok === expectOk) console.log(`✓ 對照組 (a):${name} → ${expectOk ? '綠' : '紅'}(${j.why})`)
    else problems.push(`對照組 (a):${name} 應${expectOk ? '綠' : '紅'},實得 ${j.ok ? '綠' : '紅'}(${j.why})`)
  }
}

requireFreshStorybookBuild(S, [
  'packages/design-system/src/patterns/overlay-surface/overlay-surface.tsx',
  'packages/design-system/src/patterns/overlay-surface/overlay-surface.stories.tsx',
  'packages/design-system/src/components/AgentPanel/agent-panel.tsx',
  'packages/design-system/src/components/AgentPanel/agent-panel.stories.tsx',
  'packages/design-system/src/components/Sheet/sheet.tsx',
  'packages/design-system/src/components/Dialog/dialog.tsx',
  'packages/design-system/src/components/Popover/popover.tsx',
  'packages/design-system/src/tokens/layoutSpace/layoutSpace.css',
  'packages/design-system/src/hooks/use-truncated.ts',
  'packages/design-system/src/patterns/element-anatomy/truncated-text.tsx',
  'packages/design-system/src/components/Tooltip/tooltip.tsx',
  'packages/design-system/src/components/PeoplePicker/person-display.tsx',
  'packages/design-system/src/components/Field/_field-contract-probes.tsx',
  'packages/design-system/src/components/Input/input.tsx',
  'packages/design-system/src/components/Field/field-value-tip.tsx',
  'packages/design-system/src/components/NumberInput/number-input.tsx',
  'packages/design-system/src/components/LinkInput/link-input.tsx',
  'packages/design-system/src/components/Select/select.tsx',
  'packages/design-system/src/components/DatePicker/date-picker.tsx',
  'packages/design-system/src/components/DataTable/data-table.tsx',
  'packages/design-system/src/components/DataTable/cell-registry.tsx',
  'packages/design-system/src/components/DataTable/_first-line-fixture.tsx',
])
if (!(NARROW > 0)) { console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:讀不到 DataTable 原始碼的 MIN_COLUMN_WIDTH(改名或搬家了?)`); process.exit(1) }
const sv = await startA11yStaticServer({ rootDirectory: S, defaultFile: 'iframe.html' })
process.once('exit', (code) => { if (code && sv.notFound.length) console.error('同源 404:', [...new Set(sv.notFound)].join(', ')) })
const br = await launchBrowserOrSkip({}, { cleanup: () => sv.stop() })
const page = await br.newPage({ viewport: { width: 1280, height: 900 } })
const finish = async (code) => { await br.close(); await sv.stop(); process.exit(code) }

const base = await runPages(page, sv, null)
const tip = await runTooltip(page, sv, null)
base.rows.push(...tip.rows)
base.instrument.push(...tip.instrument)
if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify(base.rows, null, 1))
// 兩種跑法都逐格印、逐格判:--selftest 的前提就是這一趟全綠,所以 CI 只跑 --selftest,不另開一輪現況
for (const r of base.rows) console.log(`${r.ok ? '✓' : '✗'} ${r.label}:${r.why}`)
const baseBad = base.rows.filter((r) => !r.ok)
if (baseBad.length) problems.push(`${SELFTEST ? '前提不成立(未破壞的頁面就紅):' : ''}${baseBad.length} 處標題區幾何或截斷提示不符:\n    ${baseBad.map((r) => `${r.label}:${r.why}`).join('\n    ')}`)
if (base.instrument.length) {
  console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}(沒量到 ≠ 沒有錯):\n  ${base.instrument.join('\n  ')}`)
  if (problems.length) console.log(`\n✗ 浮層標題區:\n  ${problems.join('\n  ')}`)
  await finish(1)
}
// 前面已經紅就不跑破壞的那幾輪(跟原本「現況 && 對照組」兩支接著跑一樣:現況紅就停,先修現況)
if (SELFTEST && !problems.length) {
  for (const [name, sabotage, isRed] of PAGE_SABOTAGE) {
    const run = await runPages(page, sv, sabotage)
    if (run.instrument.length) { console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}(對照組「${name}」):\n  ${run.instrument.join('\n  ')}`); await finish(1) }
    const red = run.rows.filter((r) => !r.ok)
    if (isRed(run, base)) console.log(`✓ 對照組「${name}」→ ${red.length} / ${run.rows.length} 處紅${red[0] ? `(例:${red[0].label}:${red[0].why})` : ''}`)
    else problems.push(`對照組「${name}」沒有讓指定的量測紅(紅 ${red.length} / ${run.rows.length})—— 量具無效;`
      + `${run.rows.slice(0, 12).map((r) => `${r.ok ? '綠' : '紅'} ${r.label}:${r.why}`).join(' / ')}`)
  }
  // (e) tooltip 畫不出來(包住浮層內容的那層藏掉)→ 每一格放不下的都必紅、放得下的照舊綠
  // (f) 截斷字打回純行內(BL-816 修前的樣子)→ 不在 flex 裡的那幾格必紅(flex 子項本來就會變成區塊,不受牽連)、放得下的照舊綠
  // 每一格紅 = 等滿提示的上限才判得出來,所以對照組不重跑整份:(e) 只跑浮層標題與欄位那一則,(f) 加唯讀的表格(t_string 在那裡)
  const INLINE_CASES = ['input-view', 'select-view', 'date-view', 'plain-in-block', 'plain-in-truncated', 't_string']
  for (const [name, css, isRed, pages] of [
    ['tooltip 藏掉', '[data-radix-popper-content-wrapper]{display:none!important}', // 只准一個提示的那幾格要紅在「該出的沒出」:留在頁面上的舊提示也會讓它紅,那樣就算「看不看得見」判錯了也照樣紅(BL-943)
      (rows) => rows.some((r) => r.kind === 'one-tooltip') && rows.every((r) => (r.kind === 'one-tooltip' ? r.reason === false : r.expect ? !r.ok : r.ok)), TOOLTIP_PAGES.slice(0, 1)],
    ['截斷字打回純行內', '.truncate.inline-block{display:inline!important}', (rows) => INLINE_CASES.every((c) => rows.some((r) => r.case === c && !r.ok)) && rows.every((r) => r.expect || r.ok), TOOLTIP_PAGES.slice(0, 2)],
  ]) {
    const run = await runTooltip(page, sv, css, pages)
    if (run.instrument.length) { console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}(對照組「${name}」):\n  ${run.instrument.join('\n  ')}`); await finish(1) }
    const red = run.rows.filter((r) => !r.ok)
    if (red.length && isRed(run.rows)) console.log(`✓ 對照組「${name}」→ ${red.length} / ${run.rows.length} 處紅(例:${red[0].label}:${red[0].why})`)
    else problems.push(`對照組「${name}」沒有讓指定的格紅 —— 量具無效;${run.rows.map((r) => `${r.ok ? '綠' : '紅'} ${r.label}:${r.why}`).join(' / ')}`)
  }
}
if (problems.length) {
  console.log(`\n✗ ${SELFTEST ? 'selftest' : '浮層標題區'}:\n  ${problems.join('\n  ')}`)
  await finish(1)
}
console.log(SELFTEST
  ? '\n✓ selftest:判定表、打回置中、小標下距歸零、× 下移 3px、tooltip 藏掉、截斷字打回純行內 六種對照組各自讓閘紅 —— 量具會紅'
  : `\n✅ 浮層標題區 ${TARGETS.length} 則 × ${DENSITIES.length} 種密度 + 截斷提示 ${tip.rows.length} 格,共 ${base.rows.length} 項全部符合`)
await finish(0)
