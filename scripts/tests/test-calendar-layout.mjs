#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/Calendar/calendar.spec.md#CalendarEvent 「沒傳 `color`(或 `null`)時用所屬來源的顏色」
 * @implements packages/design-system/src/components/Calendar/calendar.spec.md#資料語意 「有時段、未滿 24 小時(含過夜,例 22:00 – 01:00)→ 只畫在開始那天,詳情顯示完整區間」
 * @implements packages/design-system/src/components/Calendar/calendar.spec.md#跨日長條 「每一週列各自分配」
 * @implements packages/design-system/src/components/Calendar/calendar.spec.md#跨日長條 「同一個事件在同一週每一天保持同一條車道」
 * @implements packages/design-system/src/components/Calendar/calendar.spec.md#格內排序 「同一天由上而下:(1) 開始日期早的在上;(2) 同一天開始的,長的在上(跨日長條因此在上);(3) 全天在有時段之前;(4) 有時段的依開始時間;(5) 最後依標題。」
 * @implements packages/design-system/src/components/Calendar/calendar.spec.md#每格筆數 「m ≤ k → 全畫;m > k → 車道 0 … k−2 照畫」
 * @implements packages/design-system/src/components/Calendar/calendar-decision-ledger.spec.md#user 決定(2026-12-12 「整筆移過去、長度不變(結束跟著移;全天 = 天數不變;`./calendar-layout.ts` `startChangePatch`)」
 * @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#年檢視【YEAR(定)】 「放得下 = n 張月曆 +(n + 1)段最小間距 ≤ 看得到的寬」
 * @gate-contract
 *   保證: Calendar 月檢視的事件版面只有一份實作(packages/design-system/src/components/Calendar/calendar-layout.ts),而且照
 *        calendar.spec.md「資料語意」「跨日長條」「格內排序」「每格筆數與「+N」」與 Cell 規則「隱藏週末」做:
 *        三種字串格式分開解析(只有日期 = 本地那一天、不帶 offset = 本地時刻、帶 offset / Z = 絕對時間);只有日期又沒寫 allDay →
 *        全天,限兩端都是只有日期的字串,Date 物件不推斷;end 一律不含;Q7(定)標全天或滿 24 小時 = 長條、未滿(含過夜、午夜結束)=
 *        只畫開始那天,「滿 24 小時」量真實時間;日光節約那天(America/New_York 2026-03-08 = 23 小時、2026-11-01 = 25 小時)
 *        天數與欄的相鄰照日曆日算;start 晚於 end → 開始那一刻的零長度事件;全天 end === start → 警告、畫在開始那天;
 *        車道每週各自分配、最低空車道、涵蓋的每一天都要空、同一事件同一週同一車道、只落在被藏日子的事件不佔車道;
 *        被藏的日子把長條切段;每格 m = 最高佔用車道 + 1,m > k → 車道 0…k−2 照畫、第 k 列換「+N」、N = 車道 ≥ k−1 的筆數(看車道不看筆數),
 *        長條在溢出那一格被切開;格內排序五條(開始日期 → 長的在上 → 全天先 → 開始時間 → 標題依 locale),車道與「+N」清單共用;
 *        CalendarEventSegment 五個旗標(isStart / isEnd = 真起訖、continuesBefore / continuesAfter = 可見範圍外、isSegmentRepeat = 不是第一段);
 *        詳情時間欄與全天切換(T1–T5,calendar.spec.md「事件詳情浮層」【Q16(定)】):有時段 → 全天只留日期、記住原時間;切回有記錄就還原(過夜的結束日 = 開始日 + 1)、
 *        沒有就開始日 09:00 起一小時(牆上時間,日光節約那天也是 09:00 – 10:00);全天的 Range 結束日「含」↔ end「不含」換算一個日曆日(25 小時那天也對)。
 *        k 是誰算的(M32 參數邊界):每格放得下幾列的算式住在 calendar-geometry.ts `calendarRowsThatFit`(格高 → k 的判定表,含剛好放滿與
 *        LayoutUnit 取整的邊界);calendar.tsx 交給 layoutMonth 的 maxRows 只有一個來源 = 量到的格高(layoutBorderBox 的 height,lib/layout-box.ts)經這支算式。
 *        靜態:檔頭 10 行內 @internal、帶「── 消費的 SSOT ──」、不 import calendar.tsx / react、不寫固定毫秒、不開 timeZone、
 *        Calendar/index.ts 不轉出它。
 *        週 / 日時間格的一天(W1–W12,calendar-views.spec.md「重疊與「+N」」【OVERLAP(定)、MORE-BLOCK(定)】,FullCalendar eventMaxStack 塞法):
 *        只相接不算重疊、最左邊空著的一道、排序 開始 → 長的在前 → 標題、一組放不下時讓出一道(「+N」內容寬)且上限 = ⌊(欄寬 − 那一道) ÷ 60⌋、
 *        道號 ≥ 上限整筆收、收起的依連鎖重疊併組(只相接不併)、每一組各自算、過夜分兩天、不到 30 分照 30 分畫(SHORT-30,2026-12-08 前 15 分)、只收有時段未滿 24 小時、牆上分鐘;
 *        W12 靜態:calendar.tsx 交給 layoutTimeDay 的一道最窄 = CALENDAR_NARROW_COLUMN_MAX_PX(60)、欄寬 = 量到的那一欄。
 *        W13 靜態(2026-12-09 BL-356):交給 layoutTimeDay 的最短長度 = CALENDAR_TIME_EVENT_MIN_MINUTES、它 = 一格(CALENDAR_SLOT_MINUTES,30 分),
 *        每一塊至少寫一行(lines 只有 1 / 2)—— 判定表用的 30 是規格值,這三條把產品接到同一個值上(改回 15 / 不寫字就紅);
 *        近午夜(2026-12-09 user 定【MIDNIGHT-EXTEND(定)】,BL-356):23:30 之後開始的短事件撐到 30 分、畫過 24:00 不壓回(W9;過夜那一段 W14);
 *        M4 = 24:00 底下多留的高(calendar-geometry.ts calendarPastMidnightPx:最晚那一塊超出幾分 × 29/30,沒有超出 = 0)與 24:00 那一邊的方塊下緣
 *        (calendarTimeBlockBox:外框當 24:00 線時不扣線寬、畫了 24:00 線或畫過 24:00 時扣);W15 靜態:calendar-time-grid.tsx 拿看得見的每一塊
 *        (事件方塊與「+N」)的結束交給 calendarPastMidnightPx、捲動區內容底下留那個高、有超出時最後一格照畫底線、方塊不再把外框當 24:00 線。
 *        `--selftest` 另有時間格 11 個突變、M4 的 4 個、W12 的 3 個、W13 的 3 個、W15 的 4 個靜態突變(2026-11-28 / 2026-12-09 加)。
 *        點事件的去向(R1–R6,2026-11-29,calendar.spec.md「日期格與事件方塊:可點或唯讀」依事件分流):calendarEventOpensDetail —— 沒有 eventDetail → onEventClick、
 *        有而沒傳 shouldOpenDetail → 全部內建詳情、shouldOpenDetail 回 true / false 各走各的、收到的是被點的那一筆;R6 靜態:calendar.tsx eventModeOf 不看唯讀(每一筆都點得開)、
 *        開不開詳情只問這一支;唯讀只接在詳情能不能改(detailEditable)。`--selftest` 3 個突變 + R6 的 6 個靜態突變。
 *        導覽小月曆的標記點(S10,2026-12-30,BL-1515;calendar-parts.spec.md「標記有事件的日子」):countEventsOnDay 數那一天幾個事件,涵蓋日 = normalizeEvents。`--selftest` 3 個突變。
 *        事件的來源(S1–S4,2026-12-01,BL-112;calendar-parts.spec.md「來源」):eventsWithVisibleSources(visibility[id] === false 才藏、沒寫 = 顯示)、
 *        calendarEventColor(事件 > 來源 > 都沒有)、calendarEventIsReadOnly(單筆 / 來源整本;只決定詳情能不能改);S4 靜態:calendar.tsx 版面吃濾過的事件、
 *        顏色只經 eventColorOf。`--selftest` 3 個突變 + S4 的 3 個靜態突變。
 *        色條(S6,2026-12-01,user 定 CLICKUP-BAR,BL-161;calendar.spec.md「事件的兩種長相」前綴列):calendarEventBar ——
 *        色條顏色 = 所屬來源的顏色(來源沒設色 → undefined / blue,類別色不蓋過它),沒有來源 → 事件自己的;有底色的長相只在屬於某個來源時畫(onFill);
 *        S4 靜態另驗 barOf 經它、每一個 MonthEventPiece 都傳 bar={barOf(同一筆)}。`--selftest` 另 3 個突變 + 2 個靜態突變。
 *        週 / 日 / 議程標題(S7,2026-12-02,user 定 TITLE-MONTH;calendar-views.spec.md「工具列」標題):calendarPeriodTitle ——
 *        日 = 年月日;週 / 議程 = 同年同月一個月份、跨月(含跨年)月份區間;沒有日子 = referenceDate 那個月。
 *        S4 靜態另驗 periodTitle 經它、日檢視用 dateStyle long(不寫星期)、週 / 議程用年月那一支。`--selftest` 另 2 個突變 + 2 個靜態突變。
 *        月份區間標題字樣(S8,TITLE-MONTH 的字樣【AI 推導,依 calendar.tsx 長條讀屏日期與 range-format.ts formatRangeWithDateSegment 前例】):
 *        calendarMonthRangeText —— formatRange 每一段與單一月份標題同樣式 → 照 formatRange;不同 → 兩端各寫單一月份標題、中間接 Intl 的區間連接字。
 *        zh-TW / en-US / ja-JP × 同月 / 跨月 / 跨年;S4 靜態另驗週 / 議程跨月經它。`--selftest` 另 2 個突變 + 1 個靜態突變。
 *        檢視的順序與預設檢視(V1–V4,2026-12-11,BL-435;calendar-views.spec.md「API」VIEWS-ORDER / DEFAULT-MONTH):calendarViewsOrderProblem
 *        (日 → 週 → 月、議程最後,停用的也算;排錯回該怎麼排)V1、calendarDefaultView(有月而且月沒停用 → 月,否則第一個沒停用的)V2;
 *        V4 靜態:calendar.tsx 起始與退回只問 calendarDefaultView、順序只在開發判斷底下問 calendarViewsOrderProblem(全部的項目)經 dsDevWarn;
 *        S9 四種檢視讀到 null(COLOR-CLEAR(定)):真的 Calendar 各畫一次,color / categoryId 是 null 的事件跟沒寫的逐字相同;
 *        V3 開發模式建置兩面:esbuild 打包真的 Calendar(development / production 各一)、react-dom/server 渲染 6 種 views,讀收集器 ——
 *        開發排錯的各一則 calendar/views-order、排對 0 則,正式全部 0 則,打開的檢視兩份一樣;開發一則都沒記到 = 儀器失效(紅)。
 *        `--selftest` 另 6 個突變 + V4 的 3 個靜態突變。
 *   紅: 判定表任一格不符(期望值照規格逐格手寫,不是抄輸出)→ exit 1,逐格印出實得 / 應得;任何月格版面違反全域不變式
 *        (同車道同一欄兩塊重疊、continuesBefore 為真時 isStart 也為真、塊超出這一週)→ exit 1。
 *        `--selftest` 對照組:每條規則一個突變(拿掉排序五條各一、標題改用 < 比、清單不排序、Q7 改用日曆日、滿 24 小時改成超過、
 *        欄的相鄰 / 天數改用固定毫秒、end 當成含、拿掉 start > end 正規化、全天 end === start 不警告、零長度不畫在開始那天、
 *        只有日期不推斷 / Date 也推斷 / 一端就推斷、只有日期走原生解析、本地時刻當 UTC、車道一律往下疊、只看最後一天空不空、
 *        每一天各自從 0 往下排、被藏日子的事件夾到旁邊、被藏的日子不切段、isStart 寫成 !continuesBefore、旗標用整週範圍算、
 *        改用筆數算 +N、整條長條一起藏、continuesBefore 寫成 !isStart、isSegmentRepeat 恆假,
 *        切成全天不記住、沒記錄不給 09:00、全天換算改用固定毫秒、一小時改加 3600000 毫秒(2026-11-26 加四個),共 35 個;另有 5 個靜態突變:
 *        寫固定毫秒、import calendar.tsx、拿掉 @internal、開 timeZone、index.ts 轉出;k 的算式 2 個突變(沒扣格線、不加回 LayoutUnit)與
 *        「k 是誰算的」3 個靜態突變(maxRows 寫死 3、layoutMonth 收常數、量格寬當格高))——
 *        每一種都必須讓它指定的那幾格紅;任何一種沒被抓到 = 判定表沒在驗那一條 → exit 1。
 *   綠: 全部相符時綠。純函式 + 固定時區(本檔把 TZ 設成 America/New_York,有日光節約)+ 靜態讀檔;無網路、無亂數、無瀏覽器,重複跑結果恆等。
 *   儀器失效(exit 2,印 INSTRUMENT-FAIL): TZ 設不進去(2026-03-08 與 03-09 的 UTC 偏移相同)、esbuild 打包失敗、取不到出口、
 *        對照組要改的原始碼片段找不到、`--selftest` 時未突變的那一份本身不綠。
 *
 * Run: `node scripts/tests/test-calendar-layout.mjs`(`--selftest` 只跑對照組)
 */
// 時區要在任何 Date 之前設好:有日光節約的地方,固定毫秒與日曆日的差才量得到(Node 改 process.env.TZ 會重設時區快取)
process.env.TZ = 'America/New_York'

import { build } from 'esbuild'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { SELFTEST_STALE_MARKER } from '../lib/selftest-stale-marker.mjs'
import { maskComments } from '../lib/source-comments.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const CALENDAR_DIR = 'packages/design-system/src/components/Calendar'
const LAYOUT_PATH = `${CALENDAR_DIR}/calendar-layout.ts`
const SELFTEST = process.argv.includes('--selftest')
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8')
const instrumentFail = (msg) => { console.error(`INSTRUMENT-FAIL: ${msg}`); process.exit(2) }
mkdirSync(join(ROOT, 'scripts/.gate-bundles'), { recursive: true })

if (new Date(2026, 2, 8).getTimezoneOffset() === new Date(2026, 2, 9).getTimezoneOffset()) {
  instrumentFail('TZ 沒設進去:2026-03-08 與 03-09 的 UTC 偏移相同,量不到日光節約那天')
}

// ── 打包:原始碼(或它的突變版)→ esbuild → 固定檔名(scripts/.gate-bundles/README.md:import() 只准字面字串)────────────
// 多份來源打進同一個檔,各自是一個命名空間 m0、m1…(date-fns 只打包一次)。
async function bundle(file, sources) {
  const entry = sources.map((_, i) => `export * as m${i} from 'calendar-layout-variant:${i}'`).join('\n')
  const result = await build({
    stdin: { contents: entry, resolveDir: join(ROOT, CALENDAR_DIR), loader: 'js', sourcefile: 'calendar-layout-variants.js' },
    bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
    plugins: [{
      name: 'calendar-layout-variants',
      setup(b) {
        b.onResolve({ filter: /^calendar-layout-variant:\d+$/ }, (args) => ({ path: args.path.split(':')[1], namespace: 'variant' }))
        b.onLoad({ filter: /.*/, namespace: 'variant' }, (args) => ({
          contents: sources[Number(args.path)], loader: 'ts', resolveDir: join(ROOT, CALENDAR_DIR),
        }))
      },
    }],
  }).catch((e) => instrumentFail(`esbuild 打包 calendar-layout.ts 失敗:${e.message}`))
  writeFileSync(join(ROOT, 'scripts/.gate-bundles', file), result.outputFiles[0].text)
}
const EXPORTS = ['isDateOnlyString', 'parseEventDate', 'classifyEvent', 'normalizeEvents', 'getTitleCollator', 'createEventComparator', 'layoutMonth', 'layoutDay', 'layoutTimeDay', 'calendarEventOpensDetail', 'eventsWithVisibleSources', 'countEventsOnDay', 'calendarEventColor', 'calendarEventIsReadOnly', 'calendarEventBar', 'calendarPeriodTitle', 'calendarMonthRangeText', 'calendarViewsOrderProblem', 'calendarDefaultView']
const assertExports = (lib, label) => {
  const missing = EXPORTS.filter((name) => typeof lib?.[name] !== 'function')
  if (missing.length) instrumentFail(`${label} 取不到出口:${missing.join('、')}(出口名稱改了?)`)
}

// ── 判定表用的小工具 ───────────────────────────────────────────────────────────────────────────────
const pad = (n) => String(n).padStart(2, '0')
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const ymdhm = (d) => `${ymd(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`
const md = (d) => `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
/** 'YYYY-MM-DD' → 本地午夜(測試自己建日子,不經被測的解析) */
const day = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d) }
/** 從某一天起連續 count 天,略過 skip 裡的星期(0 = 週日)—— 隱藏週末時格陣看得見的那幾天 */
const days = (firstIso, count, skip = []) => {
  const first = day(firstIso)
  const out = []
  for (let i = 0; i < count; i++) {
    const d = new Date(first.getFullYear(), first.getMonth(), first.getDate() + i)
    if (!skip.includes(d.getDay())) out.push(d)
  }
  return out
}
const ev = (title, start, end, allDay) => (allDay === undefined ? { title, start, end } : { title, start, end, allDay })
/** 旗標寫法:起 = isStart、迄 = isEnd、< = continuesBefore、> = continuesAfter、重 = isSegmentRepeat;全假寫 · */
const flags = (s) => [s.isStart && '起', s.isEnd && '迄', s.continuesBefore && '<', s.continuesAfter && '>', s.isSegmentRepeat && '重'].filter(Boolean).join('') || '·'
const pieceStr = (p) => `${p.entry.event.title}|L${p.lane}|${p.startCol}+${p.span}|${flags(p.segment)}`
const cellStr = (c) => `m${c.rowsNeeded}+${c.moreCount}`
const entryStr = (n) => `${n.kind} ${md(n.firstDay)}~${md(n.lastDay)} ×${n.dayCount}`
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const expectEq = (bad, label, actual, expected) => { if (!same(actual, expected)) bad.push(`${label}:實得 ${JSON.stringify(actual)},應得 ${JSON.stringify(expected)}`) }
/** 開發期警告:跑 fn 期間收下 console.warn */
function captureWarnings(fn) {
  const original = console.warn
  const warnings = []
  console.warn = (...args) => { warnings.push(args.join(' ')) }
  try { return { result: fn(), warnings } } finally { console.warn = original }
}
/** 月格版面的全域不變式(每一張版面都要成立,不只判定表寫到的那幾格) */
function layoutInvariants(layout, label) {
  const bad = []
  layout.weeks.forEach((week, w) => {
    const taken = new Map()
    for (const p of week.pieces) {
      if (p.span < 1 || p.startCol < 0 || p.startCol + p.span > week.days.length) bad.push(`${label} 第 ${w} 週「${pieceStr(p)}」超出這一週(${week.days.length} 欄)`)
      if (p.segment.continuesBefore && p.segment.isStart) bad.push(`${label} 第 ${w} 週「${pieceStr(p)}」continuesBefore 與 isStart 同時為真`)
      if (p.segment.continuesAfter && p.segment.isEnd) bad.push(`${label} 第 ${w} 週「${pieceStr(p)}」continuesAfter 與 isEnd 同時為真`)
      for (let c = p.startCol; c < p.startCol + p.span; c++) {
        const key = `${p.lane}:${c}`
        if (taken.has(key)) bad.push(`${label} 第 ${w} 週車道 ${p.lane} 第 ${c} 欄重疊:「${taken.get(key)}」與「${pieceStr(p)}」`)
        taken.set(key, pieceStr(p))
      }
    }
    const lanesOf = new Map()
    for (const p of week.pieces) lanesOf.set(p.entry, [...(lanesOf.get(p.entry) ?? []), p.lane])
    for (const [entry, lanes] of lanesOf) if (new Set(lanes).size > 1) bad.push(`${label} 第 ${w} 週「${entry.event.title}」同一週用了不同車道 ${lanes.join(' / ')}`)
  })
  return bad
}
function month(lib, { weeks, events, maxRows = Infinity, locale = 'zh-TW' }) {
  const normalized = lib.normalizeEvents(events)
  return lib.layoutMonth({ weeks, events: normalized, maxRows, locale })
}
/** 一張月格版面對期望值:每週的塊與格(期望值逐週手寫) */
function expectMonth(lib, label, input, expectedWeeks) {
  const bad = []
  const layout = captureWarnings(() => month(lib, input)).result
  bad.push(...layoutInvariants(layout, label))
  expectedWeeks.forEach((exp, w) => {
    const week = layout.weeks[w]
    if (!week) { bad.push(`${label} 第 ${w} 週不見了`); return }
    if (exp.pieces) expectEq(bad, `${label} 第 ${w} 週的塊`, week.pieces.map(pieceStr), exp.pieces)
    if (exp.cells) expectEq(bad, `${label} 第 ${w} 週的格(m+N)`, week.cells.map(cellStr), exp.cells)
  })
  return bad
}
/** 「+N」清單(一天):標題順序 + 旗標 */
const dayEntries = (lib, { on, events, locale = 'zh-TW' }) =>
  captureWarnings(() => lib.layoutDay({ day: day(on), events: lib.normalizeEvents(events), locale })).result
const dayList = (lib, input) => dayEntries(lib, input).map((x) => `${x.entry.event.title} ${flags(x.segment)}`)
const dayTitles = (lib, input) => dayEntries(lib, input).map((x) => x.entry.event.title)
const normalizeOne = (lib, event) => captureWarnings(() => lib.normalizeEvents([event])).result[0]
/** 這一天那一格的塊,依車道由上而下(格內順序) */
const cellTitles = (layout, w, col) => layout.weeks[w].cells[col].pieces.map((p) => p.entry.event.title)

// 週日起的一週(2026-07-19 週日 … 07-25 週六);欄 0 = 週日
const WEEK_0719 = [days('2026-07-19', 7)]
// 2026 年 7 月的格陣(週日起):06-28 … 08-01,五週
const JULY_GRID = [0, 1, 2, 3, 4].map((w) => days(['2026-06-28', '2026-07-05', '2026-07-12', '2026-07-19', '2026-07-26'][w], 7))

// ── 判定表(期望值照規格逐格手寫;每格一個代號,對照組用代號指定該紅的格)──────────────────────────────────
const ROWS = [
  // A. 三種字串格式(calendar.spec.md「資料語意」時區那條)
  ['A1', '只有日期 = 本地那一天的午夜(不是 UTC 午夜)', (lib) => { const b = []; expectEq(b, '解析', ymdhm(lib.parseEventDate('2026-07-15')), '2026-07-15 00:00'); return b }],
  ['A2', '不帶 offset 的時刻 = 本地時間', (lib) => { const b = []; expectEq(b, '解析', ymdhm(lib.parseEventDate('2026-07-15T10:00')), '2026-07-15 10:00'); return b }],
  ['A3', '不帶 offset、有秒與毫秒', (lib) => { const b = []; const d = lib.parseEventDate('2026-07-15T10:00:30.5'); expectEq(b, '解析', [ymdhm(d), d.getSeconds(), d.getMilliseconds()], ['2026-07-15 10:00', 30, 500]); return b }],
  ['A4', '帶 offset = 絕對時間(23:30+08:00 = 紐約 11:30)', (lib) => { const b = []; const d = lib.parseEventDate('2026-07-14T23:30+08:00'); expectEq(b, '解析', [d.toISOString(), ymdhm(d)], ['2026-07-14T15:30:00.000Z', '2026-07-14 11:30']); return b }],
  ['A5', '帶 Z = 絕對時間', (lib) => { const b = []; expectEq(b, '解析', lib.parseEventDate('2026-07-15T10:00Z').toISOString(), '2026-07-15T10:00:00.000Z'); return b }],
  ['A6', 'Date 物件複製一份(不改到 consumer 的物件)', (lib) => { const b = []; const src = new Date(2026, 6, 15, 9); const d = lib.parseEventDate(src); expectEq(b, '同一刻、不同物件', [d.getTime() === src.getTime(), d !== src], [true, true]); return b }],
  ['A7', '只有日期的判定:字串 YYYY-MM-DD 才算,帶時刻 / 少補零 / Date 物件都不算', (lib) => {
    const b = []
    expectEq(b, 'isDateOnlyString', ['2026-07-15', '2026-07-15T00:00', '2026-7-15', new Date(2026, 6, 15)].map((v) => lib.isDateOnlyString(v)), [true, false, false, false])
    return b
  }],

  // B. 只有日期、沒寫 allDay → 全天;限兩端都是只有日期的字串;Date 物件不推斷(主線工程決定 (6))
  ['B1', '兩端都只有日期、沒寫 allDay → 全天', (lib) => { const b = []; const n = normalizeOne(lib, ev('公司年假', '2026-07-20', '2026-07-21')); expectEq(b, 'allDay / kind', [n.allDay, n.kind], [true, 'bar']); return b }],
  ['B2', '一端有時刻 → 不推斷全天', (lib) => { const b = []; const n = normalizeOne(lib, ev('半天研討會', '2026-07-20', '2026-07-20T12:00')); expectEq(b, 'allDay / kind', [n.allDay, n.kind], [false, 'timed']); return b }],
  ['B3', 'Date 物件(午夜)不推斷全天 —— 滿 24 小時所以是有時段的長條', (lib) => { const b = []; const n = normalizeOne(lib, ev('資料同步', new Date(2026, 6, 20), new Date(2026, 6, 21))); expectEq(b, 'allDay / kind', [n.allDay, n.kind], [false, 'bar']); return b }],
  ['B4', '明寫 allDay: false 照舊', (lib) => { const b = []; const n = normalizeOne(lib, ev('系統維運', '2026-07-20', '2026-07-21', false)); expectEq(b, 'allDay', n.allDay, false); return b }],
  ['B5', '明寫 allDay: true 照寫(有時刻也是全天)', (lib) => { const b = []; const n = normalizeOne(lib, ev('外部稽核', '2026-07-20T09:00', '2026-07-20T18:00', true)); expectEq(b, 'allDay / 版面', [n.allDay, entryStr(n)], [true, 'bar 07-20~07-20 ×1']); return b }],

  // C. Q7(定):長條 or 只畫開始那天;end 不含(C:159 例:20 → 23 = 20、21、22)
  ...[
    ['C1', '全天一天', ev('公司年假', '2026-07-20', '2026-07-21'), 'bar 07-20~07-20 ×1'],
    ['C2', '全天三天(end 不含:20 → 23 = 20、21、22)', ev('團隊建立活動', '2026-07-20', '2026-07-23'), 'bar 07-20~07-22 ×3'],
    ['C3', '有時段 10:00–11:00', ev('設計審查', '2026-07-15T10:00', '2026-07-15T11:00'), 'timed 07-15~07-15 ×1'],
    ['C4', '過夜未滿 24 小時(22:00 → 隔天 01:00)只畫開始那天', ev('夜間部署', '2026-07-15T22:00', '2026-07-16T01:00'), 'timed 07-15~07-15 ×1'],
    ['C5', '午夜結束(22:00 → 隔天 00:00)只畫開始那天、不當全天', ev('午夜收單', '2026-07-15T22:00', '2026-07-16T00:00'), 'timed 07-15~07-15 ×1'],
    ['C6', '剛好滿 24 小時 = 長條', ev('異地備援演練', '2026-07-20T10:00', '2026-07-21T10:00'), 'bar 07-20~07-21 ×2'],
    ['C7', '差一分鐘滿 24 小時 = 只畫開始那天', ev('跨夜壓力測試', '2026-07-20T10:00', '2026-07-21T09:59'), 'timed 07-20~07-20 ×1'],
    ['C8', '午夜到隔天午夜(24 小時)= 一天的長條(end 不含)', ev('全日停機', '2026-07-20T00:00', '2026-07-21T00:00'), 'bar 07-20~07-20 ×1'],
    ['C9', '有時段跨三天', ev('年度展會', '2026-07-20T10:00', '2026-07-22T09:00'), 'bar 07-20~07-22 ×3'],
    // D. 日光節約(America/New_York;POC 實測 2026-03-08 = 23 小時、2026-11-01 = 25 小時)
    ['D1', '03-08 00:00 → 03-09 00:00 只有 23 小時 → 不是長條', ev('機房切換', '2026-03-08T00:00', '2026-03-09T00:00'), 'timed 03-08~03-08 ×1'],
    ['D2', '03-08 00:00 → 03-09 01:00 才滿 24 小時', ev('機房切換', '2026-03-08T00:00', '2026-03-09T01:00'), 'bar 03-08~03-09 ×2'],
    ['D3', '11-01 00:00 → 23:30 是 24.5 小時 → 一天的長條', ev('年度結算', '2026-11-01T00:00', '2026-11-01T23:30'), 'bar 11-01~11-01 ×1'],
    ['D4', '全天 11-01 → 11-03(25 小時那天)= 2 天', ev('秋季盤點', '2026-11-01', '2026-11-03'), 'bar 11-01~11-02 ×2'],
    ['D5', '全天 03-08 → 03-10(23 小時那天)= 2 天', ev('春季盤點', '2026-03-08', '2026-03-10'), 'bar 03-08~03-09 ×2'],
  ].map(([id, desc, event, expected]) => [id, desc, (lib) => { const b = []; expectEq(b, '版面', entryStr(normalizeOne(lib, event)), expected); return b }]),
  ['D6', '日光節約那一週(11-01 週日起)長條連成一段(欄的相鄰照日曆日)', (lib) =>
    expectMonth(lib, 'D6', { weeks: [days('2026-11-01', 7)], events: [ev('秋季盤點', '2026-11-01', '2026-11-04')] }, [{ pieces: ['秋季盤點|L0|0+3|起迄'] }])],
  ['D7', '23 小時那天「長的在上」照日曆天數', (lib) => {
    const b = []
    expectEq(b, '03-08 的清單', dayList(lib, { on: '2026-03-08', events: [ev('1 號倉盤點', '2026-03-08', '2026-03-09'), ev('2 號倉盤點', '2026-03-08', '2026-03-10')] }), ['2 號倉盤點 起>', '1 號倉盤點 起迄'])
    return b
  }],

  // E. 異常資料 + 開發期警告(C:159、C:164;全天 end === start 怎麼畫比照 C:164【AI 推導】)
  ['E1', '有時段 start 晚於 end → 開始那一刻的零長度,警告一次', (lib) => {
    const b = []
    const { result, warnings } = captureWarnings(() => lib.normalizeEvents([ev('臨時會議', '2026-07-15T10:00', '2026-07-15T09:00')]))
    const n = result[0]
    expectEq(b, '正規化', n && [ymdhm(n.start), ymdhm(n.end), entryStr(n)], ['2026-07-15 10:00', '2026-07-15 10:00', 'timed 07-15~07-15 ×1'])
    expectEq(b, '警告', warnings.map((w) => /^\[Calendar\] .*start 晚於 end/.test(w)), [true])
    return b
  }],
  ['E2', '全天 start 晚於 end → 畫在開始那天,只警告「晚於」那一條', (lib) => {
    const b = []
    const { result, warnings } = captureWarnings(() => lib.normalizeEvents([ev('展場布置', '2026-07-16', '2026-07-14')]))
    expectEq(b, '正規化', result[0] && entryStr(result[0]), 'bar 07-16~07-16 ×1')
    expectEq(b, '警告', warnings.map((w) => (/start 晚於 end/.test(w) ? '晚於' : /end 與 start 相同/.test(w) ? '相同' : w)), ['晚於'])
    return b
  }],
  ['E3', '全天 end === start → 警告,當零長度畫在開始那天', (lib) => {
    const b = []
    const { result, warnings } = captureWarnings(() => lib.normalizeEvents([ev('國定假日', '2026-07-20', '2026-07-20')]))
    expectEq(b, '正規化', result[0] && entryStr(result[0]), 'bar 07-20~07-20 ×1')
    expectEq(b, '警告', warnings.map((w) => /^\[Calendar\] 全天事件「國定假日」的 end 與 start 相同/.test(w)), [true])
    return b
  }],
  ['E4', '正常的全天資料不警告', (lib) => { const b = []; expectEq(b, '警告筆數', captureWarnings(() => lib.normalizeEvents([ev('團隊建立活動', '2026-07-20', '2026-07-23')])).warnings.length, 0); return b }],
  ['E5', '有時段零長度(截止時刻)照畫、不警告', (lib) => {
    const b = []
    const { result, warnings } = captureWarnings(() => lib.normalizeEvents([ev('報名截止', '2026-07-15T17:00', '2026-07-15T17:00')]))
    expectEq(b, '版面 / 警告筆數', [result[0] && entryStr(result[0]), warnings.length], ['timed 07-15~07-15 ×1', 0])
    return b
  }],
  ['E6', '解析不了的日期:這一筆不畫,警告一次', (lib) => {
    const b = []
    const { result, warnings } = captureWarnings(() => lib.normalizeEvents([ev('格式錯誤的事件', '2026-07-xx', '2026-07-21'), ev('設計審查', '2026-07-15T10:00', '2026-07-15T11:00')]))
    expectEq(b, '留下來的 / 警告', [result.map((n) => n.event.title), warnings.map((w) => /^\[Calendar\] .*解析不了/.test(w))], [['設計審查'], [true]])
    return b
  }],
  ['E7', '正式環境(NODE_ENV=production)不警告,正規化照做', (lib) => {
    const b = []
    const before = process.env.NODE_ENV
    process.env.NODE_ENV = 'production'
    try {
      const { result, warnings } = captureWarnings(() => lib.normalizeEvents([ev('臨時會議', '2026-07-15T10:00', '2026-07-15T09:00'), ev('國定假日', '2026-07-20', '2026-07-20')]))
      expectEq(b, '警告筆數 / 正規化', [warnings.length, result.map(entryStr)], [0, ['timed 07-15~07-15 ×1', 'bar 07-20~07-20 ×1']])
    } finally {
      if (before === undefined) delete process.env.NODE_ENV
      else process.env.NODE_ENV = before
    }
    return b
  }],
  ['E8', 'start 晚於 end 的事件在月格裡照樣畫在開始那天(不消失)', (lib) =>
    expectMonth(lib, 'E8', { weeks: [days('2026-07-12', 7)], events: [ev('展場布置', '2026-07-16', '2026-07-14')] }, [{ pieces: ['展場布置|L0|4+1|起迄'] }])],

  // F. 車道(calendar.spec.md「跨日長條」車道分配那條):週 07-19 週日 … 07-25 週六,欄 0 = 週日
  ['F1', '最低空車道:單日事件補進空著的車道', (lib) => expectMonth(lib, 'F1', {
    weeks: WEEK_0719,
    events: [ev('季度規劃', '2026-07-20', '2026-07-23'), ev('設計審查', '2026-07-21', '2026-07-22'), ev('上線檢查', '2026-07-23', '2026-07-24')],
  }, [{ pieces: ['季度規劃|L0|1+3|起迄', '設計審查|L1|2+1|起迄', '上線檢查|L0|4+1|起迄'], cells: ['m0+0', 'm1+0', 'm2+0', 'm1+0', 'm1+0', 'm0+0', 'm0+0'] }])],
  ['F2', '涵蓋的每一天都要空著(週二被佔 → 整段放車道 1)', (lib) => expectMonth(lib, 'F2', {
    weeks: WEEK_0719,
    events: [ev('客戶拜訪', '2026-07-20', '2026-07-22'), ev('供應商稽核', '2026-07-21', '2026-07-24')],
  }, [{ pieces: ['客戶拜訪|L0|1+2|起迄', '供應商稽核|L1|2+3|起迄'], cells: ['m0+0', 'm1+0', 'm2+0', 'm2+0', 'm2+0', 'm0+0', 'm0+0'] }])],
  ['F3', '同一事件同一週同一車道(週三、週四車道 0 雖空著也不往下掉)', (lib) => {
    const b = []
    const layout = captureWarnings(() => month(lib, { weeks: WEEK_0719, events: [ev('客戶拜訪', '2026-07-20', '2026-07-22'), ev('供應商稽核', '2026-07-21', '2026-07-24')] })).result
    expectEq(b, '供應商稽核的塊', layout.weeks[0].pieces.filter((p) => p.entry.event.title === '供應商稽核').map(pieceStr), ['供應商稽核|L1|2+3|起迄'])
    expectEq(b, '週三那一格由上而下', cellTitles(layout, 0, 3), ['供應商稽核'])
    return b
  }],
  ['F4', '車道照格內排序放(全天先於有時段)', (lib) => expectMonth(lib, 'F4', {
    weeks: WEEK_0719,
    events: [ev('晨會', '2026-07-21T09:00', '2026-07-21T09:30'), ev('全員大會', '2026-07-21', '2026-07-22')],
  }, [{ pieces: ['全員大會|L0|2+1|起迄', '晨會|L1|2+1|起迄'] }])],

  // G. 隱藏週末(Cell 規則「隱藏週末」):輸入看得見的日子;只落在週末的事件不畫、不佔車道;跨過週末的長條週五收、週一起,兩端直角
  ['G1', '週日起、藏六日:週五 → 週一的長條在兩週各一段,內側兩端斷開;只在週六的事件不佔車道', (lib) => expectMonth(lib, 'G1', {
    weeks: [days('2026-07-19', 7, [0, 6]), days('2026-07-26', 7, [0, 6])],
    events: [ev('機房搬遷', '2026-07-24', '2026-07-28'), ev('週末值班', '2026-07-25', '2026-07-26'), ev('週會', '2026-07-24T10:00', '2026-07-24T11:00')],
  }, [
    { pieces: ['機房搬遷|L0|4+1|起', '週會|L1|4+1|起迄'], cells: ['m0+0', 'm0+0', 'm0+0', 'm0+0', 'm2+0'] },
    { pieces: ['機房搬遷|L0|0+1|迄重'], cells: ['m1+0', 'm0+0', 'm0+0', 'm0+0', 'm0+0'] },
  ])],
  ['G2', '週三起、藏六日(週末在一列中間):長條在週末切成兩段、同一車道;只在週六的事件不佔週一的車道', (lib) => expectMonth(lib, 'G2', {
    weeks: [days('2026-07-22', 7, [0, 6])],
    events: [ev('跨週末出差', '2026-07-23', '2026-07-28'), ev('週六加班', '2026-07-25', '2026-07-26'), ev('週一例會', '2026-07-27T10:00', '2026-07-27T11:00')],
  }, [{ pieces: ['跨週末出差|L0|1+2|起', '跨週末出差|L0|3+1|迄重', '週一例會|L1|3+1|起迄'], cells: ['m0+0', 'm1+0', 'm1+0', 'm2+0', 'm0+0'] }])],

  // H. 每格筆數與「+N」(看最高佔用車道、不看筆數;總帳更正 #7)+ 逐格切
  ['H1', 'k = 2:長條在溢出那一格被「+N」切開,前後兩段照畫、靠那一格的兩端斷開,第二段標重複', (lib) => expectMonth(lib, 'H1', {
    weeks: WEEK_0719, maxRows: 2,
    events: [ev('1 號產線保養', '2026-07-20', '2026-07-25'), ev('2 號產線保養', '2026-07-20', '2026-07-25'), ev('品管抽檢', '2026-07-22', '2026-07-23')],
  }, [{ pieces: ['1 號產線保養|L0|1+5|起迄', '2 號產線保養|L1|1+2|起', '2 號產線保養|L1|4+2|迄重'], cells: ['m0+0', 'm2+0', 'm2+0', 'm3+2', 'm2+0', 'm2+0', 'm0+0'] }])],
  ['H2', 'k = 2:被換掉的那一列本來空著 → 「+1」;那一列有事件 → N ≥ 2', (lib) => expectMonth(lib, 'H2', {
    weeks: WEEK_0719, maxRows: 2,
    events: [ev('1 組交接', '2026-07-19', '2026-07-21'), ev('2 組交接', '2026-07-19', '2026-07-21'), ev('設備巡檢', '2026-07-20', '2026-07-23')],
  }, [{ pieces: ['1 組交接|L0|0+2|起迄', '2 組交接|L1|0+1|起'], cells: ['m2+0', 'm3+2', 'm3+1', 'm3+1', 'm0+0', 'm0+0', 'm0+0'] }])],
  ['H3', 'k = 3:剛好放滿不出現「+N」', (lib) => expectMonth(lib, 'H3', {
    weeks: WEEK_0719, maxRows: 3,
    events: [ev('1 組交接', '2026-07-19', '2026-07-21'), ev('2 組交接', '2026-07-19', '2026-07-21'), ev('設備巡檢', '2026-07-20', '2026-07-23')],
  }, [{ pieces: ['1 組交接|L0|0+2|起迄', '2 組交接|L1|0+2|起迄', '設備巡檢|L2|1+3|起迄'], cells: ['m2+0', 'm3+0', 'm3+0', 'm3+0', 'm0+0', 'm0+0', 'm0+0'] }])],
  ['H4', 'k = 1:一列都畫不下時那一列就是「+N」(N = 這一格全部)', (lib) => expectMonth(lib, 'H4', {
    weeks: WEEK_0719, maxRows: 1,
    events: [ev('1 組交接', '2026-07-19', '2026-07-21'), ev('2 組交接', '2026-07-19', '2026-07-21'), ev('設備巡檢', '2026-07-20', '2026-07-23')],
  }, [{ pieces: [], cells: ['m2+2', 'm3+3', 'm3+1', 'm3+1', 'm0+0', 'm0+0', 'm0+0'] }])],
  ['H5', 'k 的邊界:NaN / 0 / 負數當 1,小數取整,Infinity = 不限', (lib) => {
    const b = []
    const k = (maxRows) => captureWarnings(() => month(lib, { weeks: WEEK_0719, maxRows, events: [ev('設計審查', '2026-07-21T10:00', '2026-07-21T11:00')] })).result.maxRows
    expectEq(b, 'maxRows', [NaN, 0, -3, 2.7, Infinity].map(k), [1, 1, 1, 2, Infinity])
    return b
  }],

  // I. 格內排序五條(calendar.spec.md「格內排序」):「+N」清單(layoutDay)與車道(layoutMonth)用同一支,兩邊都驗;那一天 = 07-22 週三(欄 3)
  ...[
    ['I1', '(1) 開始日期早的在上(比自己長的晚開始事件還上面)', [ev('季度規劃週', '2026-07-20', '2026-07-23'), ev('年度盤點', '2026-07-22', '2026-07-27')], ['季度規劃週', '年度盤點']],
    ['I2', '(2) 同一天開始的,長的在上', [ev('1 號倉盤點', '2026-07-22', '2026-07-23'), ev('2 號倉盤點', '2026-07-22', '2026-07-25')], ['2 號倉盤點', '1 號倉盤點']],
    ['I3', '(3) 全天在有時段之前(00:00 開始的也一樣)', [ev('1 號機房維護', '2026-07-22T00:00', '2026-07-22T02:00'), ev('2 號機房盤點', '2026-07-22', '2026-07-23')], ['2 號機房盤點', '1 號機房維護']],
    ['I4', '(4) 有時段的依開始時間', [ev('1 號會議室預約', '2026-07-22T14:00', '2026-07-22T15:00'), ev('2 號會議室預約', '2026-07-22T09:00', '2026-07-22T10:00')], ['2 號會議室預約', '1 號會議室預約']],
    ['I5', '(5) 最後依標題(與傳入順序無關)', [ev('2 號產線保養', '2026-07-22', '2026-07-23'), ev('1 號產線保養', '2026-07-22', '2026-07-23')], ['1 號產線保養', '2 號產線保養']],
  ].map(([id, desc, events, expected]) => [id, desc, (lib) => {
    const b = []
    expectEq(b, '「+N」清單的順序', dayTitles(lib, { on: '2026-07-22', events }), expected)
    const layout = captureWarnings(() => month(lib, { weeks: WEEK_0719, events })).result
    expectEq(b, '週三那一格由上而下(車道)', cellTitles(layout, 0, 3), expected)
    return b
  }]),
  ['I6', '標題依 locale 的排序(de-DE:Ä 跟 A 排,不照字碼)', (lib) => {
    const b = []
    const events = [ev('Zahlungslauf', '2026-07-22', '2026-07-23'), ev('Änderungsstopp', '2026-07-22', '2026-07-23')]
    expectEq(b, '「+N」清單的順序', dayTitles(lib, { on: '2026-07-22', events, locale: 'de-DE' }), ['Änderungsstopp', 'Zahlungslauf'])
    return b
  }],
  ['I7', 'Collator 依 locale 只建一次', (lib) => {
    const b = []
    expectEq(b, '同 locale 同一個 / 不同 locale 不同', [lib.getTitleCollator('zh-TW') === lib.getTitleCollator('zh-TW'), lib.getTitleCollator('zh-TW') === lib.getTitleCollator('de-DE')], [true, false])
    return b
  }],

  // J. 延續旗標(calendar.spec.md「跨日長條」換週切段 / 斷開端;CalendarEventSegment 的五個欄位):2026 年 7 月格陣 06-28 … 08-01
  ['J1', '換週切段:第一段真起點、第二段真終點 + 重複標題;都在可見範圍內(沒有 < >)', (lib) => expectMonth(lib, 'J1', {
    weeks: JULY_GRID, events: [ev('產品上線週', '2026-07-23', '2026-07-29')],
  }, [{ pieces: [] }, { pieces: [] }, { pieces: [] }, { pieces: ['產品上線週|L0|4+3|起'] }, { pieces: ['產品上線週|L0|0+3|迄重'] }])],
  ['J2', '起點在可見範圍之前:continuesBefore,第一塊不算重複', (lib) => expectMonth(lib, 'J2', {
    weeks: JULY_GRID, events: [ev('年中盤點', '2026-06-25', '2026-07-03')],
  }, [{ pieces: ['年中盤點|L0|0+5|迄<'] }])],
  ['J3', '終點在可見範圍之後:continuesAfter', (lib) => expectMonth(lib, 'J3', {
    weeks: JULY_GRID, events: [ev('暑期實習', '2026-07-30', '2026-08-06')],
  }, [{ pieces: [] }, { pieces: [] }, { pieces: [] }, { pieces: [] }, { pieces: ['暑期實習|L0|4+3|起>'] }])],
  ['J4', '橫跨整個格陣:每週一段,兩端都延續到畫面外,第二段起重複', (lib) => expectMonth(lib, 'J4', {
    weeks: JULY_GRID, events: [ev('系統凍結期', '2026-06-20', '2026-08-10')],
  }, [{ pieces: ['系統凍結期|L0|0+7|<>'] }, { pieces: ['系統凍結期|L0|0+7|<>重'] }, { pieces: ['系統凍結期|L0|0+7|<>重'] }, { pieces: ['系統凍結期|L0|0+7|<>重'] }, { pieces: ['系統凍結期|L0|0+7|<>重'] }])],

  // K. 「+N」清單的延續資訊以「這一天」為範圍算(calendar.spec.md「「+N」清單浮層」內容那段)
  ['K1', '跨三天的事件:第一天只有後面還有、中間兩邊都有、最後一天只有前面有', (lib) => {
    const b = []
    const events = [ev('季度規劃週', '2026-07-20', '2026-07-23')]
    expectEq(b, '三天的清單', ['2026-07-20', '2026-07-21', '2026-07-22', '2026-07-23'].map((on) => dayList(lib, { on, events })), [['季度規劃週 起>'], ['季度規劃週 <>'], ['季度規劃週 迄<'], []])
    return b
  }],
  ['K2', '過夜與午夜結束的有時段事件只出現在開始那天的清單', (lib) => {
    const b = []
    const events = [ev('夜間部署', '2026-07-15T22:00', '2026-07-16T01:00'), ev('午夜收單', '2026-07-15T23:00', '2026-07-16T00:00')]
    expectEq(b, '兩天的清單', ['2026-07-15', '2026-07-16'].map((on) => dayList(lib, { on, events })), [['夜間部署 起迄', '午夜收單 起迄'], []])
    return b
  }],

  // T. 詳情時間欄與「全天」切換(calendar.spec.md「事件詳情浮層」時間欄、切換全天【Q16(定)】;calendar-layout.ts detailRangeOf / rangeToTimePatch / toggleAllDayPatch)
  ['T1', '有時段 → 全天:只留日期、記住原時間', (lib) => {
    const b = []
    const { patch, remember } = lib.toggleAllDayPatch(normalizeOne(lib, ev('設計審查', '2026-07-15T10:00', '2026-07-15T11:00')), true, null)
    expectEq(b, 'patch / 記住', [patch, remember], [{ start: '2026-07-15', end: '2026-07-16', allDay: true }, { startTime: '10:00', endTime: '11:00', endDayOffset: 0 }])
    return b
  }],
  ['T2', '全天 → 有時段:記得 → 開始日 + 記得的時間(過夜的結束日 = 開始日 + 1)', (lib) => {
    const b = []
    const entry = normalizeOne(lib, ev('夜間部署', '2026-07-15T22:00', '2026-07-16T01:00'))
    const off = lib.toggleAllDayPatch(entry, true, null)
    expectEq(b, '記住過夜', off.remember, { startTime: '22:00', endTime: '01:00', endDayOffset: 1 })
    const allDay = normalizeOne(lib, { title: '夜間部署', ...off.patch })
    expectEq(b, '切回', lib.toggleAllDayPatch(allDay, false, off.remember).patch, { start: '2026-07-15T22:00', end: '2026-07-16T01:00', allDay: false })
    return b
  }],
  ['T3', '原本就是全天、沒有記錄 → 開始日 09:00 起一小時(牆上時間)', (lib) => {
    const b = []
    expectEq(b, '多天全天切成有時段', lib.toggleAllDayPatch(normalizeOne(lib, ev('程式碼凍結', '2026-07-13', '2026-07-16')), false, null).patch, { start: '2026-07-13T09:00', end: '2026-07-13T10:00', allDay: false })
    return b
  }],
  ['T4', '日光節約那天(2026-03-08 只有 23 小時)也是 09:00 – 10:00;跨過 02:00 的時段原樣還原', (lib) => {
    const b = []
    expectEq(b, '沒記錄', lib.toggleAllDayPatch(normalizeOne(lib, ev('季度盤點', '2026-03-08', '2026-03-09')), false, null).patch, { start: '2026-03-08T09:00', end: '2026-03-08T10:00', allDay: false })
    const off = lib.toggleAllDayPatch(normalizeOne(lib, ev('機房維護', '2026-03-08T01:30', '2026-03-08T03:30')), true, null)
    expectEq(b, '記住', off.remember, { startTime: '01:30', endTime: '03:30', endDayOffset: 0 })
    expectEq(b, '還原', lib.toggleAllDayPatch(normalizeOne(lib, { title: '機房維護', ...off.patch }), false, off.remember).patch, { start: '2026-03-08T01:30', end: '2026-03-08T03:30', allDay: false })
    return b
  }],
  ['T5', '時間欄的值:全天的結束日「含」↔ end「不含」換算一天(日光節約 25 小時那天也是加一個日曆日)', (lib) => {
    const b = []
    expectEq(b, '全天 → 時間欄', lib.detailRangeOf(normalizeOne(lib, ev('Alex 休假', '2026-07-20', '2026-07-23'))), ['2026-07-20', '2026-07-22'])
    expectEq(b, '有時段 → 時間欄', lib.detailRangeOf(normalizeOne(lib, ev('設計審查', '2026-07-15T10:00', '2026-07-15T11:00'))), ['2026-07-15T10:00', '2026-07-15T11:00'])
    expectEq(b, '時間欄 → 全天(11-01 = 25 小時)', lib.rangeToTimePatch(['2026-11-01', '2026-11-01'], true), { start: '2026-11-01', end: '2026-11-02', allDay: true })
    expectEq(b, '時間欄 → 有時段', lib.rangeToTimePatch(['2026-07-15T10:00', '2026-07-15T11:30'], false), { start: '2026-07-15T10:00', end: '2026-07-15T11:30', allDay: false })
    return b
  }],
  // 2026-12-08 BL-353:起訖拆成「開始」「結束」兩欄,各自提交一端(calendar.spec.md「事件詳情浮層」內文欄位「開始 / 結束」;calendar-layout.ts startChangePatch / endChangePatch)
  ['T6', '改開始 = 整筆移過去、長度不變:有時段(同一天 / 過夜)、全天跨日、日光節約那天仍是牆上時間的長度', (lib) => {
    const b = []
    expectEq(b, '同一天 1 小時 → 改到 14:00', lib.startChangePatch(['2026-07-15T10:00', '2026-07-15T11:00'], false, '2026-07-15T14:00:00'), { start: '2026-07-15T14:00', end: '2026-07-15T15:00', allDay: false })
    expectEq(b, '過夜 22:00–01:00 → 移到隔週', lib.startChangePatch(['2026-07-16T22:00', '2026-07-17T01:00'], false, '2026-07-23T22:00'), { start: '2026-07-23T22:00', end: '2026-07-24T01:00', allDay: false })
    expectEq(b, '開始改晚到 23:30(長度 1 小時 → 跨到隔天)', lib.startChangePatch(['2026-07-15T10:00', '2026-07-15T11:00'], false, '2026-07-15T23:30'), { start: '2026-07-15T23:30', end: '2026-07-16T00:30', allDay: false })
    expectEq(b, '全天 7/20–7/22(含)→ 開始改 7/27', lib.startChangePatch(['2026-07-20', '2026-07-22'], true, '2026-07-27'), { start: '2026-07-27', end: '2026-07-30', allDay: true })
    expectEq(b, '日光節約那天(實際只過 1 小時)01:30–03:30 → 移到下週仍是牆上時間 2 小時', lib.startChangePatch(['2026-03-08T01:30', '2026-03-08T03:30'], false, '2026-03-15T01:30'), { start: '2026-03-15T01:30', end: '2026-03-15T03:30', allDay: false })
    return b
  }],
  ['T7', '改結束 = 只改結束;早於開始不交回(null);全天的結束日「含」→ end「不含」', (lib) => {
    const b = []
    expectEq(b, '有時段延長到 12:00', lib.endChangePatch(['2026-07-15T10:00', '2026-07-15T11:00'], false, '2026-07-15T12:00:00'), { start: '2026-07-15T10:00', end: '2026-07-15T12:00', allDay: false })
    expectEq(b, '有時段改到開始之前', lib.endChangePatch(['2026-07-15T10:00', '2026-07-15T11:00'], false, '2026-07-15T09:00'), null)
    expectEq(b, '有時段改成同一刻(零長度,截止那種)', lib.endChangePatch(['2026-07-15T10:00', '2026-07-15T11:00'], false, '2026-07-15T10:00'), { start: '2026-07-15T10:00', end: '2026-07-15T10:00', allDay: false })
    expectEq(b, '全天結束改 7/24(含)', lib.endChangePatch(['2026-07-20', '2026-07-22'], true, '2026-07-24'), { start: '2026-07-20', end: '2026-07-25', allDay: true })
    expectEq(b, '全天結束改成開始那天(一天)', lib.endChangePatch(['2026-07-20', '2026-07-22'], true, '2026-07-20'), { start: '2026-07-20', end: '2026-07-21', allDay: true })
    expectEq(b, '全天結束改到開始之前', lib.endChangePatch(['2026-07-20', '2026-07-22'], true, '2026-07-19'), null)
    return b
  }],
  // W. 週 / 日時間格的一天(calendar-views.spec.md「重疊與「+N」」【OVERLAP(定)、MORE-BLOCK(定)】;FullCalendar eventMaxStack 塞法,上限依欄寬)
  // 「+N」那一道的寬用假的 moreWidth(30 + 位數 × 10:一位數 40、兩位數 50),期望值照規格逐格手算。
  ['W1', '只相接不算重疊:9:00–10:00 與 10:00–11:00 都在第 0 道、各自一組', (lib) => expectTime(lib, 'W1', {
    events: [ev('客戶電話', '2026-07-15T09:00', '2026-07-15T10:00'), ev('設計審查', '2026-07-15T10:00', '2026-07-15T11:00')],
  }, ['客戶電話|540-600|L0/1|R0', '設計審查|600-660|L0/1|R0'], [])],
  ['W2', '最左邊空著的一道:10:30 開始的放回第 1 道(那一道的 10:30 已結束);整組放得下 → 平分', (lib) => expectTime(lib, 'W2', {
    events: [ev('產品週會', '2026-07-15T09:00', '2026-07-15T11:00'), ev('一對一', '2026-07-15T09:30', '2026-07-15T10:30'), ev('面試', '2026-07-15T10:30', '2026-07-15T11:30')],
  }, ['產品週會|540-660|L0/2|R0', '一對一|570-630|L1/2|R0', '面試|630-690|L1/2|R0'], [])],
  ['W3', '排序:開始早的在前 → 長的在前 → 標題(依 locale)', (lib) => expectTime(lib, 'W3', {
    // 長的那一筆標題排在最後(Z),只有「長的在前」能把它排到第 0 道(zh-TW 的 Collator 把中文排在拉丁字母前,所以標題一律用字母開頭)
    events: [ev('B 站會', '2026-07-15T09:00', '2026-07-15T09:30'), ev('Z 季度規劃', '2026-07-15T09:00', '2026-07-15T11:00'), ev('A 站會', '2026-07-15T09:00', '2026-07-15T09:30')],
  }, ['Z 季度規劃|540-660|L0/3|R0', 'A 站會|540-570|L1/3|R0', 'B 站會|540-570|L2/3|R0'], [])],
  ['W4', '放不下:讓出一道(「+N」內容寬 40)、左邊 ⌊(150 − 40) ÷ 60⌋ = 1 道,其餘整筆收成一個「+3」', (lib) => expectTime(lib, 'W4', {
    columnWidth: 150,
    events: ['D 覆核', 'B 面試', 'A 站會', 'C 電話'].map((t) => ev(t, '2026-07-15T09:30', '2026-07-15T10:00')),
  }, ['A 站會|570-600|L0/1|R40'], ['+3|570-600|R40'])],
  ['W5', '每一組各自算:9:30 四筆收成「+2」;10:00 三筆(只相接,另一組)放得下 3 道就全排', (lib) => expectTime(lib, 'W5', {
    columnWidth: 200,
    events: [
      ...['A 站會', 'B 面試', 'C 電話', 'D 覆核'].map((t) => ev(t, '2026-07-15T09:30', '2026-07-15T10:00')),
      ...['E 一對一', 'F 招募', 'G 法務'].map((t) => ev(t, '2026-07-15T10:00', '2026-07-15T10:30')),
    ],
  }, ['A 站會|570-600|L0/2|R40', 'B 面試|570-600|L1/2|R40', 'E 一對一|600-630|L0/3|R0', 'F 招募|600-630|L1/3|R0', 'G 法務|600-630|L2/3|R0'], ['+2|570-600|R40'])],
  ['W6', '連鎖重疊併組:被收的 9:45–10:15 跨過兩段,和 9:30 那筆併成一個「+2」(範圍 = 聯集)', (lib) => expectTime(lib, 'W6', {
    columnWidth: 200,
    events: [
      ...['A 站會', 'B 面試', 'C 電話'].map((t) => ev(t, '2026-07-15T09:30', '2026-07-15T10:00')),
      ev('D 交接', '2026-07-15T09:45', '2026-07-15T10:15'),
      ...['E 一對一', 'F 同步'].map((t) => ev(t, '2026-07-15T10:00', '2026-07-15T10:30')),
    ],
  }, ['A 站會|570-600|L0/2|R40', 'B 面試|570-600|L1/2|R40', 'E 一對一|600-630|L0/2|R40', 'F 同步|600-630|L1/2|R40'], ['+2|570-615|R40'])],
  ['W7', '被收的只相接不併:9:30 與 10:00 各收一筆 → 兩個「+1」', (lib) => expectTime(lib, 'W7', {
    columnWidth: 170,
    events: [
      ev('產品週會', '2026-07-15T09:00', '2026-07-15T11:00'),
      ev('A 站會', '2026-07-15T09:30', '2026-07-15T10:00'), ev('B 面試', '2026-07-15T09:30', '2026-07-15T10:00'),
      ev('C 一對一', '2026-07-15T10:00', '2026-07-15T10:30'), ev('D 同步', '2026-07-15T10:00', '2026-07-15T10:30'),
    ],
  }, ['產品週會|540-660|L0/2|R40', 'A 站會|570-600|L1/2|R40', 'C 一對一|600-630|L1/2|R40'], ['+1|570-600|R40', '+1|600-630|R40'])],
  ['W8', '過夜事件分兩天畫:開始那天畫到 24 時(下端斷開)、隔天從 0 時起(上端斷開、標重複)', (lib) => {
    const b = []
    const events = [ev('系統維運', '2026-07-14T22:00', '2026-07-15T01:00')]
    expectEq(b, '7/14', timeStrs(lib, { events, day: '2026-07-14' }, true).pieces, ['系統維運|1320-1440|L0/1|R0|起'])
    expectEq(b, '7/15', timeStrs(lib, { events, day: '2026-07-15' }, true).pieces, ['系統維運|0-60|L0/1|R0|迄重'])
    return b
  }],
  // 2026-12-08 BL-356 user 選做法甲【SHORT-30(定)】:不到 30 分一律畫成 30 分鐘大小(2026-12-08 前至少 15 分,AI 推導);撐高的部分算進排位置 → 緊接的短事件並排;
  // 開始在 23:30 之後的照樣撐到 30 分、畫過 24:00 不壓回(2026-12-09 user「確定不違背世界級的設計就照你建議」【MIDNIGHT-EXTEND(定)】;之前壓回 24:00 是 AI 推導)
  ['W9', '零長度的截止時刻與不到 30 分的事件一律畫成 30 分;緊接的短事件因撐高而並排;23:45 起的畫過 24:00(不壓回)', (lib) => expectTime(lib, 'W9', {
    events: [
      ev('Orion 專案截止', '2026-07-15T18:00', '2026-07-15T18:00'), ev('簽核', '2026-07-15T10:00', '2026-07-15T10:05'),
      ev('A 電話', '2026-07-15T13:00', '2026-07-15T13:10'), ev('B 站會', '2026-07-15T13:10', '2026-07-15T13:25'),
      ev('夜間備份', '2026-07-15T23:45', '2026-07-15T23:55'),
    ],
  }, ['簽核|600-630|L0/1|R0', 'A 電話|780-810|L0/2|R0', 'B 站會|790-820|L1/2|R0', 'Orion 專案截止|1080-1110|L0/1|R0', '夜間備份|1425-1455|L0/1|R0'], [])],
  // 過夜事件開始那天那一段不到 30 分:一樣撐到 30 分、畫過 24:00;隔天那一段照真正的長度從 0 時起(W8 的分兩天不變)
  ['W14', '過夜事件開始那天那一段不到 30 分:照 30 分畫、畫過 24:00;隔天從 0 時起照真正的長度', (lib) => {
    const b = []
    const events = [ev('跨夜部署', '2026-07-14T23:50', '2026-07-15T00:40')]
    expectEq(b, '7/14', timeStrs(lib, { events, day: '2026-07-14' }, true).pieces, ['跨夜部署|1430-1460|L0/1|R0|起'])
    expectEq(b, '7/15', timeStrs(lib, { events, day: '2026-07-15' }, true).pieces, ['跨夜部署|0-40|L0/1|R0|迄重'])
    return b
  }],
  ['W10', '只收有時段、未滿 24 小時的事件:全天與滿 24 小時的長條在全天列', (lib) => expectTime(lib, 'W10', {
    events: [ev('Alex 休假', '2026-07-15', '2026-07-16'), ev('資料同步', '2026-07-14T12:00', '2026-07-15T12:00'), ev('設計審查', '2026-07-15T10:00', '2026-07-15T11:00')],
  }, ['設計審查|600-660|L0/1|R0'], [])],
  ['W11', '還沒量到欄寬(Infinity)= 全部並排;日光節約那天照牆上時間(03:30 畫在 210 分,不是實際經過的 150 分)', (lib) => {
    const b = []
    expectEq(b, 'Infinity', timeStrs(lib, { columnWidth: Infinity, events: ['A', 'B', 'C', 'D', 'E'].map((t) => ev(t, '2026-07-15T09:00', '2026-07-15T10:00')) }).pieces.map((p) => p.split('|')[2]), ['L0/5', 'L1/5', 'L2/5', 'L3/5', 'L4/5'])
    expectEq(b, '2026-03-08', timeStrs(lib, { day: '2026-03-08', events: [ev('凌晨部署', '2026-03-08T03:30', '2026-03-08T04:00')] }).pieces, ['凌晨部署|210-240|L0/1|R0'])
    return b
  }],
  // ── 點事件的去向(2026-11-29;calendar.spec.md「日期格與事件方塊:可點或唯讀」事件方塊 eventDetail 那一列「依事件分流」)──
  // true = 開內建詳情;false = 交給 onEventClick。唯讀不影響去向,只讓詳情不能改(見 S3、R6 靜態)
  ['R1', '點事件的去向:沒有 eventDetail → 交給 onEventClick', (lib) => {
    const b = []
    expectEq(b, '沒有 eventDetail', lib.calendarEventOpensDetail({ id: 'm' }, false, undefined), false)
    return b
  }],
  ['R2', '有 eventDetail、沒傳 shouldOpenDetail → 每一筆都開內建詳情(預設全部開)', (lib) => {
    const b = []
    expectEq(b, '沒傳 shouldOpenDetail', [{ id: 't', kind: 'task' }, { id: 'm' }].map((e) => lib.calendarEventOpensDetail(e, true, undefined)), [true, true])
    return b
  }],
  ['R3', 'shouldOpenDetail 回 true 的那一筆 → 內建詳情', (lib) => {
    const b = []
    expectEq(b, '回 true', lib.calendarEventOpensDetail({ id: 'm' }, true, () => true), true)
    return b
  }],
  ['R4', 'shouldOpenDetail 回 false 的那一筆 → 交給 onEventClick', (lib) => {
    const b = []
    expectEq(b, '回 false', lib.calendarEventOpensDetail({ id: 't' }, true, () => false), false)
    return b
  }],
  ['R5', 'shouldOpenDetail 收到被點的那一筆:同一個月曆任務交給 onEventClick、會議開內建詳情', (lib) => {
    const b = []
    const shouldOpenDetail = (e) => e.kind !== 'task'
    expectEq(b, '任務 / 會議', [{ id: 't', kind: 'task' }, { id: 'm', kind: 'meeting' }].map((e) => lib.calendarEventOpensDetail(e, true, shouldOpenDetail)), [false, true])
    return b
  }],
  // ── 事件的來源(2026-12-01,BL-112;calendar-parts.spec.md「來源」)──
  ['S1', '顯示 / 隱藏:visibility[id] === false 才藏;沒有來源、來源沒寫在 visibility 裡的照畫;沒有被藏的就回原陣列', (lib) => {
    const b = []
    const events = [{ id: 'm', eventSourceId: 'meetings' }, { id: 't', eventSourceId: 'tasks' }, { id: 'x' }, { id: 'c', eventSourceId: 'company' }]
    const ids = (list) => list.map((e) => e.id)
    expectEq(b, '沒傳 visibility', lib.eventsWithVisibleSources(events, undefined) === events, true)
    expectEq(b, '藏任務', ids(lib.eventsWithVisibleSources(events, { tasks: false })), ['m', 'x', 'c'])
    expectEq(b, '明寫 true 照畫、沒寫的照畫', ids(lib.eventsWithVisibleSources(events, { tasks: true })), ['m', 't', 'x', 'c'])
    expectEq(b, '都顯示時回原陣列', lib.eventsWithVisibleSources(events, { meetings: true }) === events, true)
    expectEq(b, '對不到的來源 id 也照 visibility 藏', ids(lib.eventsWithVisibleSources([{ id: 'z', eventSourceId: 'gone' }], { gone: false })), [])
    return b
  }],
  ['S10', '那一天幾個事件:全天跨日每天算、不滿 24 小時只算開始那天、藏起來的來源不算;跨日光節約那天不漏', (lib) => {
    const b = []
    const events = [
      { ...ev('員工旅遊', '2026-03-07', '2026-03-10'), eventSourceId: 'company' },
      { ...ev('跨夜維護', '2026-03-09T22:00', '2026-03-10T02:00'), eventSourceId: 'tasks' },
    ]
    const counts = (visibility) => {
      const { result: normalized } = captureWarnings(() => lib.normalizeEvents(lib.eventsWithVisibleSources(events, visibility)))
      return ['06', '07', '08', '09', '10'].map((d) => lib.countEventsOnDay(normalized, day(`2026-03-${d}`).getTime()))
    }
    expectEq(b, '3/6–3/10 全部來源', counts(undefined), [0, 1, 1, 2, 0])
    expectEq(b, '3/6–3/10 藏任務', counts({ tasks: false }), [0, 1, 1, 1, 0])
    return b
  }],
  ['S2', '顏色:事件自己的 > 來源的 > 都沒有(undefined,呼叫端落到 blue)', (lib) => {
    const b = []
    expectEq(b, '事件自己指定', lib.calendarEventColor('red', { color: 'green' }), 'red')
    expectEq(b, '事件沒指定 → 來源', lib.calendarEventColor(undefined, { color: 'green' }), 'green')
    expectEq(b, '事件的顏色是 null(清空類別後交回的值)→ 來源', lib.calendarEventColor(null, { color: 'green' }), 'green')
    expectEq(b, '事件的顏色是 null、也沒有來源 → undefined(不是 null)', lib.calendarEventColor(null, undefined), undefined)
    expectEq(b, '來源也沒有', lib.calendarEventColor(undefined, { }) ?? null, null)
    expectEq(b, '沒有來源', lib.calendarEventColor(undefined, undefined) ?? null, null)
    return b
  }],
  ['S6', '色條(user 2026-12-01 定 CLICKUP-BAR,BL-161):顏色 = 來源色(來源沒設色 → blue;類別不蓋過)、沒來源 → 事件自己的;有底色的長相只在屬於某個來源時畫', (lib) => {
    const b = []
    const bar = (own, src) => { const r = lib.calendarEventBar(own, src); return `${r.color ?? '(blue)'} / ${r.onFill ? '有底色也畫' : '有底色不畫'}` }
    expectEq(b, '設了類別(紅)、來源綠 → 綠,有底色也畫', bar('red', { color: 'green' }), 'green / 有底色也畫')
    expectEq(b, '沒設類別、來源綠 → 綠,有底色也畫', bar(undefined, { color: 'green' }), 'green / 有底色也畫')
    expectEq(b, '類別色 = 來源色(藍 + 藍)→ 藍,有底色也畫(同色系也畫)', bar('blue', { color: 'blue' }), 'blue / 有底色也畫')
    expectEq(b, '中性灰類別、來源綠 → 綠', bar('neutral', { color: 'green' }), 'green / 有底色也畫')
    expectEq(b, '來源沒設色、類別紅 → (blue),類別色不補位', bar('red', { }), '(blue) / 有底色也畫')
    expectEq(b, '沒有來源、事件紅 → 紅,有底色不畫(照舊)', bar('red', undefined), 'red / 有底色不畫')
    expectEq(b, '沒有來源、事件也沒色 → (blue),有底色不畫', bar(undefined, undefined), '(blue) / 有底色不畫')
    expectEq(b, '沒有來源、中性灰 → neutral(有時段色條照舊 neutral-9)', bar('neutral', undefined), 'neutral / 有底色不畫')
    return b
  }],
  ['S7', '週 / 日 / 議程標題(user 2026-12-02 定 TITLE-MONTH):日 = 年月日;週 / 議程 = 同年同月一個月份、跨月(含跨年)= 月份區間', (lib) => {
    const b = []
    const d = (y, m, day) => new Date(y, m - 1, day)
    const range = (y, m, day, n) => Array.from({ length: n }, (_, i) => d(y, m, day + i))
    const iso = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
    const show = (t) => (t.kind === 'monthRange' ? `月份區間 ${iso(t.start)} → ${iso(t.end)}` : `${t.kind === 'day' ? '年月日' : '一個月份'} ${iso(t.date)}`)
    const ref = d(2026, 7, 15)
    expectEq(b, '日 → 年月日(那一天)', show(lib.calendarPeriodTitle('day', [ref], ref)), '年月日 2026-07-15')
    expectEq(b, '週 7/12–7/18(同月)→ 一個月份', show(lib.calendarPeriodTitle('week', range(2026, 7, 12, 7), ref)), '一個月份 2026-07-12')
    expectEq(b, '週 7/26–8/1(跨月)→ 月份區間', show(lib.calendarPeriodTitle('week', range(2026, 7, 26, 7), d(2026, 7, 29))), '月份區間 2026-07-26 → 2026-08-01')
    expectEq(b, '週 12/27–1/2(跨年)→ 月份區間', show(lib.calendarPeriodTitle('week', range(2026, 12, 27, 7), d(2026, 12, 30))), '月份區間 2026-12-27 → 2027-01-02')
    expectEq(b, '議程 7/15 起 7 天(同月)→ 一個月份', show(lib.calendarPeriodTitle('agenda', range(2026, 7, 15, 7), ref)), '一個月份 2026-07-15')
    expectEq(b, '議程 7/29 起 7 天(跨月)→ 月份區間', show(lib.calendarPeriodTitle('agenda', range(2026, 7, 29, 7), d(2026, 7, 29))), '月份區間 2026-07-29 → 2026-08-04')
    expectEq(b, '同月份不同年(2026-07 → 2027-07,議程很長)→ 月份區間', show(lib.calendarPeriodTitle('agenda', [d(2026, 7, 1), d(2027, 7, 1)], d(2026, 7, 1))), '月份區間 2026-07-01 → 2027-07-01')
    expectEq(b, '週沒有日子(隱藏週末後一天不剩)→ referenceDate 那個月', show(lib.calendarPeriodTitle('week', [], ref)), '一個月份 2026-07-15')
    return b
  }],
  ['S8', '月份區間標題字樣:與單一月份標題同樣式 → 照 formatRange;不同(數字式)→ 兩端各寫單一月份標題、中間接 Intl 的區間連接字', (lib) => {
    const b = []
    const d = (y, m, day) => new Date(y, m - 1, day)
    const text = (locale, a, z) => lib.calendarMonthRangeText(new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long' }), a, z)
    expectEq(b, 'zh-TW 同月(7/1–7/9)→ 單一月份', text('zh-TW', d(2026, 7, 1), d(2026, 7, 9)), '2026年7月')
    expectEq(b, 'zh-TW 跨月(7/26–8/1)→ 兩端各寫、接「至」', text('zh-TW', d(2026, 7, 26), d(2026, 8, 1)), '2026年7月至2026年8月')
    expectEq(b, 'zh-TW 跨年(12/27–1/2)→ 兩端各寫、接「至」', text('zh-TW', d(2026, 12, 27), d(2027, 1, 2)), '2026年12月至2027年1月')
    expectEq(b, 'en-US 同月 → 單一月份', text('en-US', d(2026, 7, 1), d(2026, 7, 9)), 'July 2026')
    expectEq(b, 'en-US 跨月 → 照 formatRange(與單一月份同樣式)', text('en-US', d(2026, 7, 26), d(2026, 8, 1)), 'July\u2009–\u2009August 2026')  // ICU 的區間連接字兩側是細空白 U+2009
    expectEq(b, 'en-US 跨年 → 照 formatRange', text('en-US', d(2026, 12, 27), d(2027, 1, 2)), 'December 2026\u2009–\u2009January 2027')
    expectEq(b, 'ja-JP 同月 → 單一月份', text('ja-JP', d(2026, 7, 1), d(2026, 7, 9)), '2026年7月')
    expectEq(b, 'ja-JP 跨月 → 兩端各寫、接「～」', text('ja-JP', d(2026, 7, 26), d(2026, 8, 1)), '2026年7月～2026年8月')
    expectEq(b, 'ja-JP 跨年 → 兩端各寫、接「～」', text('ja-JP', d(2026, 12, 27), d(2027, 1, 2)), '2026年12月～2027年1月')
    return b
  }],
  ['V1', '檢視的順序(user 2026-12-11 VIEWS-ORDER,BL-435):照時間跨度由小到大(日 → 週 → 月 → 年)、議程最後;停用的項目一樣算;排錯回該怎麼排', (lib) => {
    const b = []
    const order = (views) => { const p = lib.calendarViewsOrderProblem(views); return p ? `排錯 → ${p.expected.join(' / ')}` : '照順序' }
    expectEq(b, '日 週 月 議程', order(['day', 'week', 'month', 'agenda']), '照順序')
    expectEq(b, '日 週 月 年 議程', order(['day', 'week', 'month', 'year', 'agenda']), '照順序')
    expectEq(b, '年 月', order(['year', 'month']), '排錯 → month / year')
    expectEq(b, '只開月', order(['month']), '照順序')
    expectEq(b, '週 議程', order(['week', 'agenda']), '照順序')
    expectEq(b, '週 月', order(['week', 'month']), '照順序')
    expectEq(b, '日 週 月(週 / 日停用,停用的照排;Calendar 傳全部的項目)', order(['day', 'week', 'month']), '照順序')
    expectEq(b, '日 月 週', order(['day', 'month', 'week']), '排錯 → day / week / month')
    expectEq(b, '週 日', order(['week', 'day']), '排錯 → day / week')
    expectEq(b, '月 週', order(['month', 'week']), '排錯 → week / month')
    expectEq(b, '議程 週', order(['agenda', 'week']), '排錯 → week / agenda')
    expectEq(b, '月 議程 週(只有最後一對排錯)', order(['month', 'agenda', 'week']), '排錯 → week / month / agenda')
    expectEq(b, '日 週 議程 月(議程不在最後)', order(['day', 'week', 'agenda', 'month']), '排錯 → day / week / month / agenda')
    return b
  }],
  ['V2', '預設檢視(user 2026-12-11 DEFAULT-MONTH,BL-435):有月而且月沒停用 → 月;否則第一個沒停用的;全部停用 → 第一項', (lib) => {
    const b = []
    const opt = (spec) => spec.split(' ').map((x) => ({ view: x.replace('!', ''), disabled: x.endsWith('!') }))
    expectEq(b, '日 週 月 議程 → 月', lib.calendarDefaultView(opt('day week month agenda')), 'month')
    expectEq(b, '週 月(月不在第一個)→ 月', lib.calendarDefaultView(opt('week month')), 'month')
    expectEq(b, '日! 週! 月(週 / 日停用)→ 月', lib.calendarDefaultView(opt('day! week! month')), 'month')
    expectEq(b, '日 週 月!(月停用)→ 第一個沒停用的:日', lib.calendarDefaultView(opt('day week month!')), 'day')
    expectEq(b, '週 議程(沒有月)→ 第一個:週', lib.calendarDefaultView(opt('week agenda')), 'week')
    expectEq(b, '日! 週 議程(沒有月、第一個停用)→ 週', lib.calendarDefaultView(opt('day! week agenda')), 'week')
    expectEq(b, '日! 週!(全部停用,違反契約)→ 第一項:日', lib.calendarDefaultView(opt('day! week!')), 'day')
    return b
  }],
  ['V5', '年檢視一列幾張(calendar-views.spec.md「年檢視」):1 / 2 / 3 / 4 / 6,剛好放得下就算、差 1 就少一級;連一張都放不下照樣一張', (lib) => {
    const b = []
    for (const [month, gap] of [[220, 16], [248, 24]]) {
      expectEq(b, `月寬 ${month}:放不下一張`, lib.calendarYearColumns(month - 1, month, gap), 1)
      for (const [n, less] of [[2, 1], [3, 2], [4, 3], [6, 4]]) {
        const fits = n * month + (n + 1) * gap
        expectEq(b, `月寬 ${month}:剛好 ${n} 張(${fits})`, lib.calendarYearColumns(fits, month, gap), n)
        expectEq(b, `月寬 ${month}:少 1(${fits - 1})`, lib.calendarYearColumns(fits - 1, month, gap), less)
      }
      expectEq(b, `月寬 ${month}:放得下 5 張、放不下 6 張 → 4`, lib.calendarYearColumns(5 * month + 6 * gap, month, gap), 4)
    }
    return b
  }],
  ['S3', '唯讀:這一筆唯讀、或來源整本唯讀,任一成立詳情就只能看', (lib) => {
    const b = []
    expectEq(b, '都不唯讀', lib.calendarEventIsReadOnly({}, { readOnly: false }), false)
    expectEq(b, '沒有來源、沒寫唯讀', lib.calendarEventIsReadOnly({}, undefined), false)
    expectEq(b, '來源唯讀', lib.calendarEventIsReadOnly({}, { readOnly: true }), true)
    expectEq(b, '單筆唯讀', lib.calendarEventIsReadOnly({ readOnly: true }, undefined), true)
    expectEq(b, '單筆寫了 false、來源整本唯讀', lib.calendarEventIsReadOnly({ readOnly: false }, { readOnly: true }), true)
    return b
  }],
]

// 最短畫多長 = 規格值 30 分【SHORT-30(定)】(判定表的輸入;產品接到同一個值由 W13 靜態檢查)
const SHORT_MIN_MINUTES = 30
// ── 時間格判定表的小工具 ───────────────────────────────────────────────────────────────────
/** 一天的時間格版面 → 字串(塊:標題|開始-結束|L道/道數|R讓出;「+N」:+筆數|開始-結束|R讓出) */
function timeStrs(lib, { events, day: dayIso = '2026-07-15', columnWidth = 1000 }, withFlags = false) {
  const layout = lib.layoutTimeDay({
    day: day(dayIso), events: lib.normalizeEvents(events), locale: 'zh-TW', columnWidth, minLaneWidth: 60,
    moreWidth: (n) => 30 + String(n).length * 10, minMinutes: SHORT_MIN_MINUTES, rangeFirstDay: day('2026-07-12'), rangeLastDay: day('2026-07-18'),
  })
  return {
    pieces: layout.pieces.map((p) => `${p.entry.event.title}|${p.startMinute}-${p.endMinute}|L${p.lane}/${p.lanes}|R${p.reserve}${withFlags ? `|${flags(p.segment)}` : ''}`),
    more: layout.more.map((m) => `+${m.entries.length}|${m.startMinute}-${m.endMinute}|R${m.reserve}`),
  }
}
function expectTime(lib, label, input, pieces, more) {
  const b = []
  const actual = timeStrs(lib, input)
  expectEq(b, `${label} 塊`, actual.pieces, pieces)
  expectEq(b, `${label}「+N」`, actual.more, more)
  return b
}

// ── 靜態(原始碼文字):住處、出口、禁寫固定毫秒、第一段不開 timeZone ─────────────────────────────────
const stripComments = (src) => maskComments(src, { kind: 'tsx' })
// 對照組(BL-817 同族):註解記號在字串裡、違規在後面看得到;註解裡的字看不到
if (!stripComments("const accept = 'image/*'\nconst day = 86400000\n/* 說明 */").includes('86400000') || stripComments('// 86400000\n/* 86400000 */').includes('86400000')) { console.error('✗ 對照組失效:剝註解的判法壞了'); process.exit(1) }
function checkStatic(source, indexSource) {
  const bad = []
  const head = source.split('\n').slice(0, 10).join('\n')
  if (!head.includes('@internal')) bad.push('[L1] 檔頭 10 行內沒有 @internal(不進出口的標記)')
  if (!source.includes('── 消費的 SSOT ──')) bad.push('[L1] 沒有「── 消費的 SSOT ──」段')
  const code = stripComments(source)
  if (/from\s+['"](?:\.\/calendar|@\/design-system\/components\/Calendar\/calendar)['"]/.test(code)) bad.push('[L2] import 了 calendar.tsx(輸入要用結構型別,免循環 import)')
  if (/from\s+['"]react['"]/.test(code)) bad.push('[L2] import 了 react(純函式檔)')
  if (/86400000|864e5|24\s*\*\s*60\s*\*\s*60/.test(code)) bad.push('[L3] 原始碼寫了固定一天的毫秒(逐日一律日曆日,calendar.spec.md「資料語意」時區那條)')
  if (/\btimeZone\b/.test(code)) bad.push('[L4] 出現 timeZone(第一段不開,主線工程決定 (1))')
  if (/calendar-layout/.test(indexSource)) bad.push('[L5] components/Calendar/index.ts 轉出了 calendar-layout(它是 @internal)')
  return bad
}

// ── 跑 ────────────────────────────────────────────────────────────────────────────────────────────
function runRows(lib) {
  const result = new Map()
  for (const [id, , fn] of ROWS) {
    let bad
    try { bad = fn(lib) } catch (e) { bad = [`丟出例外:${e.message}`] }
    result.set(id, bad)
  }
  return result
}
const source = read(LAYOUT_PATH)
const indexSource = read(`${CALENDAR_DIR}/index.ts`)

// ── M. k 是誰算的(M32 參數邊界;calendar.spec.md「每格筆數與「+N」」算式【AI 推導】)─────────────────────────────
// layoutMonth 收的 maxRows 是參數:它算得對不對,取決於傳進來的值是誰算的。算式住在 calendar-geometry.ts calendarRowsThatFit
//(與 CSS 讀同一批常數,M17);Calendar 本體量到格高(layoutBorderBox 的 height,版面尺寸;量法住 calendar-month-measure.ts)後只經這一支設 maxRows,再原樣交給 layoutMonth。
const GEOMETRY_PATH = `${CALENDAR_DIR}/calendar-geometry.ts`
const CALENDAR_PATH = `${CALENDAR_DIR}/calendar.tsx`
// 2026-12-03 BL-018:Calendar 本體拆檔 —— 狀態與接線留在 calendar.tsx,月格陣 / 週日時間格 / 議程 / 一段事件 / 格式化器逐字搬到同資料夾的 @internal 檔。
// 下列接線檢查與突變看的是「Calendar 本體」整體:把這幾個檔接起來當一份讀(每個錨點在整份裡仍須剛好一處,replaceOnce 照舊把關)。
const CALENDAR_BODY_FILES = [
  CALENDAR_PATH,
  `${CALENDAR_DIR}/calendar-formatters.ts`,
  `${CALENDAR_DIR}/calendar-month-grid.tsx`,
  `${CALENDAR_DIR}/calendar-time-grid.tsx`,
  `${CALENDAR_DIR}/calendar-agenda.tsx`,
  `${CALENDAR_DIR}/calendar-event-piece.tsx`,
  `${CALENDAR_DIR}/calendar-month-measure.ts`, // 2026-12-04 BL-018 審查必修 8:量欄寬與格高的 ResizeObserver 由 calendar.tsx 拆成 hook
]
const geometrySource = read(GEOMETRY_PATH)
const calendarSource = CALENDAR_BODY_FILES.map(read).join('\n')
// 格高 → k。期望值照規格算式逐格手寫:k = max(1, ⌊(格高 − 格線 1 − 上內距 4 − 日期框 24 − 日期到第一列 4 − 下內距 4 + 列距 4) ÷ 28⌋),
// 量到的格高是 LayoutUnit(1/64 px)取整的值:差一個 LayoutUnit 還算放得下(116.984375 → 3),差兩個就不算(116.96875 → 2)
// M4 的輸入:[看得見的每一塊的結束(分), 超出 24:00 幾分]、[calendarTimeBlockBox 的參數, [上緣 = 離那一格開始幾分 × 29/30 + 2 的那幾分, 高]]
// 高照規格手寫:半小時 29 − 上下各 2 − 結束那條線 1 = 24;24:00 那條線是外框(有框、沒有方塊畫過 24:00)時不扣線 = 25;畫過 24:00 的一律扣(最後一列參數 true 也一樣)
const MIDNIGHT_SPEC = { slot: 29, gap: 2, line: 1 }
const MIDNIGHT_ENDS = [[[], 0], [[600, 1440], 0], [[1455], 15], [[1440, 1465, 1460], 25], [[1469], 29]]
const MIDNIGHT_BOXES = [
  [[1410, 1440, 1410, true], [0, MIDNIGHT_SPEC.slot - 2 * MIDNIGHT_SPEC.gap]],
  [[1410, 1440, 1410, false], [0, MIDNIGHT_SPEC.slot - 2 * MIDNIGHT_SPEC.gap - MIDNIGHT_SPEC.line]],
  [[1435, 1465, 1410, false], [25, MIDNIGHT_SPEC.slot - 2 * MIDNIGHT_SPEC.gap - MIDNIGHT_SPEC.line]],
  [[1435, 1465, 1410, true], [25, MIDNIGHT_SPEC.slot - 2 * MIDNIGHT_SPEC.gap - MIDNIGHT_SPEC.line]],
]
// 第三個 = 量到的一列多高(不寫 = 24,瀏覽器字級 16);字級 20 時是 30:1 列 = 73、2 列 = 107、3 列 = 141
const K_TABLE = [[40, 1], [61, 1], [88, 1], [89, 2], [116.96875, 2], [116.984375, 3], [117, 3], [157, 4], [228, 6], [229, 7],
  [73, 1, 30], [106, 1, 30], [107, 2, 30], [140, 2, 30], [141, 3, 30], [157, 3, 30]]
const K_ROWS = [
  ['M1', '格高 → 每格放得下幾列(含格最小高 61 = 1 列、剛好放滿、LayoutUnit 取整的邊界)', (geo) => {
    const b = []
    expectEq(b, 'calendarRowsThatFit', K_TABLE.map(([h, , row = 24]) => geo.calendarRowsThatFit(h, row)), K_TABLE.map(([, k]) => k))
    return b
  }],
  // 24:00 那一邊【MIDNIGHT-EXTEND(定)】(calendar-views.spec.md「事件方塊」位置):期望值照規格逐格手寫 —— 一格 30 分 = 29px、上下各離線 2、格線 1
  ['M4', '24:00 底下多留的高 = 最晚那一塊超出幾分 × 29 / 30(沒有超出 = 0);24:00 那一邊的方塊下緣(外框當 24:00 線不扣線寬、畫了線或畫過 24:00 扣 1)', (geo) => {
    const b = []
    const px = (minutes) => (minutes * MIDNIGHT_SPEC.slot / 30).toFixed(6)
    const fix = (n) => (typeof n === 'number' ? n.toFixed(6) : String(n))
    expectEq(b, 'calendarPastMidnightPx', MIDNIGHT_ENDS.map(([ends]) => fix(geo.calendarPastMidnightPx(ends))), MIDNIGHT_ENDS.map(([, over]) => px(over)))
    expectEq(b, 'calendarTimeBlockBox', MIDNIGHT_BOXES.map(([args]) => { const r = geo.calendarTimeBlockBox(...args); return `${fix(r.top)}/${fix(r.height)}` }),
      MIDNIGHT_BOXES.map(([, [topMin, h]]) => `${(topMin * MIDNIGHT_SPEC.slot / 30 + MIDNIGHT_SPEC.gap).toFixed(6)}/${h.toFixed(6)}`))
    return b
  }],
]
function runKRows(geo) {
  const result = new Map()
  for (const [id, , fn] of K_ROWS) {
    let bad
    try { bad = fn(geo) } catch (e) { bad = [`丟出例外:${e.message}`] }
    result.set(id, bad)
  }
  return result
}
/** calendar.tsx 的接線:maxRows 只有一個寫入點 = calendarRowsThatFit(量到的格高),原樣交給 layoutMonth */
function checkKWiring(src) {
  const bad = []
  const code = stripComments(src)
  const writes = code.match(/setMaxRows\(/g) ?? []
  const fromHeight = /setMaxRows\(calendarRowsThatFit\((\w+)\.height, (\w+)\.height\)\)/.exec(code)
  if (writes.length !== 1 || !fromHeight) bad.push(`[M2] maxRows 的寫入點不是剛好一個「setMaxRows(calendarRowsThatFit(<量到的格子>.height, <量到的日期列>.height))」(找到 ${writes.length} 個寫入點)`)
  else if (!new RegExp(`const ${fromHeight[1]} = layoutBorderBox\\(`).test(code)) bad.push(`[M2] 交給 calendarRowsThatFit 的 ${fromHeight[1]}.height 不是 layoutBorderBox(lib/layout-box.ts)量到的版面尺寸`)
  else if (!new RegExp(`const ${fromHeight[2]} = layoutBorderBox\\(cell\\.firstElementChild`).test(code)) bad.push(`[M2] 交給 calendarRowsThatFit 的列高 ${fromHeight[2]}.height 不是量日期那一列得到的(瀏覽器字級調大時列會變高)`)
  if (!/const \[maxRows, setMaxRows\] = React\.useState/.test(code)) bad.push('[M3] 找不到 maxRows 狀態(const [maxRows, setMaxRows] = React.useState)')
  const call = /layoutMonth\(\{([^}]*)\}\)/.exec(code)
  if (!call || !/(^|[\s,{])maxRows(\s*[,}]|\s*$)/.test(call[1])) bad.push(`[M3] layoutMonth 收的 maxRows 不是那個狀態原樣:${call ? call[1].trim() : '找不到 layoutMonth({ … }) 呼叫'}`)
  return bad
}
/**
 * 時間格塞法的參數是誰算的(M37:直接量性質):一道最窄 = calendar-geometry.ts `CALENDAR_NARROW_COLUMN_MAX_PX`(值 60,user「…那事件最窄多寬可以照你建議」),
 * 欄寬 = 量到的那一欄(沒量到 = Infinity,全部並排);calendar-time-grid.tsx(BL-018 由 calendar.tsx 拆出)交給 layoutTimeDay 的就是這兩個,不另寫數字。
 */
// 常數名與值分開寫、比對式用組出來的:原始碼裡不出現「const 常數名 = 數字」的字形 —— 那會被 scripts/gates/static/named-constant-drift-invariant.mjs
// 當成同名常數的第二份(突變把值改成 50 時就是不同值),本檔不是這個常數的住處(住處 = calendar-geometry.ts)。
const NARROW_CONST = 'CALENDAR_NARROW_COLUMN_MAX_PX'
const LANE_MIN_PX = 60
const narrowConstantLine = (value) => new RegExp(`export const ${NARROW_CONST} = ${value}\\n`)
// W13【SHORT-30(定)】:最短長度的常數 = 一格(名字與值同樣分開寫,理由同上)
const MIN_CONST = 'CALENDAR_TIME_EVENT_MIN_MINUTES'
const SLOT_CONST = 'CALENDAR_SLOT_MINUTES'
const minConstantLine = new RegExp(`export const ${MIN_CONST} = ${SLOT_CONST}\\n`)
const slotConstantLine = new RegExp(`export const ${SLOT_CONST} = ${SHORT_MIN_MINUTES}\\n`)
const BLOCK_LINES = `minutes >= 2 * ${SLOT_CONST} ? 2 : 1`
// W15【MIDNIGHT-EXTEND(定)】:24:00 底下多留的高只有一個來源 = calendarPastMidnightPx(看得見的每一塊的結束),三處都讀它
const PAST_MIDNIGHT = 'const pastMidnightPx = React.useMemo(\n    () => (loading ? 0 : calendarPastMidnightPx(dayLayouts.flatMap((layout) => [...layout.pieces, ...layout.more].map((block) => block.endMinute)))),'
const PAST_MIDNIGHT_PAD = 'paddingBottom: pastMidnightPx }}'
const PAST_MIDNIGHT_LINE = "framed && lastRow && pastMidnightPx === 0 && 'border-b-0',"
const PAST_MIDNIGHT_BOX = 'calendarTimeBlockBox(start, end, from, framed && pastMidnightPx === 0)'
function checkTimeWiring(src, geo) {
  const bad = []
  const code = stripComments(src)
  const call = /layoutTimeDay\(\{([\s\S]*?)\}\)\)/.exec(code)
  if (!call) bad.push('[W12] Calendar 本體(calendar-time-grid.tsx)找不到 layoutTimeDay({ … }) 呼叫')
  else {
    if (!/minLaneWidth:\s*CALENDAR_NARROW_COLUMN_MAX_PX\s*,/.test(call[1])) bad.push(`[W12] layoutTimeDay 收的一道最窄不是 CALENDAR_NARROW_COLUMN_MAX_PX:${/minLaneWidth:[^,]*/.exec(call[1])?.[0] ?? '沒有 minLaneWidth'}`)
    if (!/columnWidth:\s*column \? column\.inner : Infinity\s*,/.test(call[1])) bad.push(`[W12] layoutTimeDay 收的欄寬不是量到的那一欄(沒量到 = Infinity):${/columnWidth:[^,]*/.exec(call[1])?.[0] ?? '沒有 columnWidth'}`)
  }
  if (!narrowConstantLine(LANE_MIN_PX).test(geo)) bad.push(`[W12] calendar-geometry.ts 的 ${NARROW_CONST} 不是 ${LANE_MIN_PX}(一道最窄 ${LANE_MIN_PX} = user 定的值)`)
  // W13:不到 30 分照 30 分畫、每一塊至少一行(判定表 W9 用規格值 30;這裡確認產品接的是同一個值)
  if (call && !new RegExp(`minMinutes:\\s*${MIN_CONST}\\s*,`).test(call[1])) bad.push(`[W13] layoutTimeDay 收的最短長度不是 ${MIN_CONST}:${/minMinutes:[^,]*/.exec(call[1])?.[0] ?? '沒有 minMinutes'}`)
  if (!minConstantLine.test(geo) || !slotConstantLine.test(geo)) {
    bad.push(`[W13] calendar-geometry.ts 的最短長度不是一格 ${SHORT_MIN_MINUTES} 分(SHORT-30):${[MIN_CONST, SLOT_CONST].map((n) => new RegExp(`export const ${n} = [^\\n]*`).exec(geo)?.[0] ?? `找不到 ${n}`).join(' / ')}`)
  }
  const lines = [...code.matchAll(/\blines:\s*([^\n]*?),\n/g)].map((m) => m[1].trim())
  if (lines.length !== 1 || lines[0] !== BLOCK_LINES) bad.push(`[W13] 時間格方塊寫幾行不是「≥ 1 小時 2 行、其餘 1 行」(每一塊至少一行):${lines.join(' / ') || '找不到 lines:'}`)
  // W15:24:00 底下多留的高 = calendarPastMidnightPx(看得見的每一塊,含「+N」;載入中不畫方塊 = 0)→ 捲動區內容底下留那個高、
  // 有超出時最後一格照畫底線(24:00 線)、方塊不再把外框當 24:00 線;三處都只讀這一個值
  const count = (needle) => code.split(needle).length - 1
  const want = [['算 pastMidnightPx', PAST_MIDNIGHT], ['捲動區底下留那個高', PAST_MIDNIGHT_PAD], ['有超出時最後一格照畫底線', PAST_MIDNIGHT_LINE], ['方塊下緣不再把外框當 24:00 線', PAST_MIDNIGHT_BOX]]
  for (const [what, needle] of want) if (count(needle) !== 1) bad.push(`[W15] 時間格的 24:00 底邊沒有照 calendarPastMidnightPx(${what}:要剛好一處「${needle.replace(/\n\s*/g, ' ')}」,實得 ${count(needle)})`)
  // W16:同一筆的起訖字算過就記住(量完欄寬重畫、每分鐘更新都會再問同一批;每次重算時,打開週檢視約慢 15%)
  if (count('const text = known.get(key) ?? (') !== 1) bad.push('[W16] 時間區間字沒有記住算過的:timeRangeTextOf 每次重畫都把每一筆重算一遍')
  if (count('const timeRangeText = React.useMemo(() => timeRangeTextOf(eventFormatters.time), [eventFormatters.time])') !== 1) bad.push('[W16] Calendar 本體沒有把 timeRangeTextOf 留著用(每次重畫換一支新的 = 記住的全丟)')
  if (count('calendarTimeBlockBox(') !== 1) bad.push(`[W15] calendarTimeBlockBox 呼叫不只一處(實得 ${count('calendarTimeBlockBox(')}):每一處都要讀 pastMidnightPx`)
  return bad
}
/**
 * R6 點事件的去向是誰算的(M37:呼叫端必須真的消費那支純函式):calendar.tsx eventModeOf 不看唯讀 —— 每一筆都點得開;
 * 開不開內建詳情只問 calendarEventOpensDetail(event, Boolean(eventDetail), shouldOpenDetail),不另寫一份「有沒有 eventDetail」的判斷。
 * 唯讀只接在詳情能不能改:detailEditable = 這一筆與它的來源都不唯讀、產品的 isEditable 也沒回 false,詳情浮層的 isEditable 就是它。
 */
function checkRouteWiring(src) {
  const bad = []
  const code = stripComments(src)
  const mode = /const eventModeOf = \(event: CalendarEvent\): EventPieceMode =>([\s\S]*?)\n  const /.exec(code)
  if (!mode) return ['[R6] calendar.tsx 找不到 eventModeOf']
  const body = mode[1]
  if (/readOnly/iu.test(body)) bad.push(`[R6] eventModeOf 又看唯讀決定點不點得開(每一筆都點得開,唯讀只讓詳情不能改):${body.trim().slice(0, 160)}`)
  if (!/const detailEditable = \(event: CalendarEvent\) =>\s*!calendarEventIsReadOnly\(event, eventSourceOf\(event\)\) && \(eventDetail\?\.isEditable\?\.\(event\) \?\? true\)/.test(code)) bad.push('[R6] detailEditable 不是「這一筆與它的來源都不唯讀(calendarEventIsReadOnly(event, eventSourceOf(event)))、產品的 isEditable 也沒回 false」')
  if (code.split('detail={{ ...eventDetail, isEditable: detailEditable }}').length !== 2) bad.push('[R6] 詳情浮層的 isEditable 沒有接 detailEditable(唯讀的事件會開出能改的詳情)')
  if (!/onEventClick: calendarEventOpensDetail\(event, Boolean\(eventDetail\), shouldOpenDetail\) \? openDetail : /.test(body)) bad.push(`[R6] eventModeOf 開不開內建詳情不是問 calendarEventOpensDetail(event, Boolean(eventDetail), shouldOpenDetail):${body.trim().slice(0, 160)}`)
  // S4 來源的接線(M37:呼叫端必須真的消費那三支純函式):藏起來的來源不進版面、顏色只經 calendarEventColor、畫顏色的地方只呼叫 eventColorOf
  if (!/const visibleEvents = React\.useMemo\(\(\) => eventsWithVisibleSources\(events, eventSourceVisibility\)/.test(code)) bad.push('[S4] calendar.tsx 沒有經 eventsWithVisibleSources(events, eventSourceVisibility) 濾掉藏起來的來源')
  if (!/normalizeEvents\(visibleEvents\)/.test(code)) bad.push('[S4] 版面吃的不是濾過的 visibleEvents(normalizeEvents(visibleEvents))')
  if (!/const eventColorOf = \(event: CalendarEvent\): CategoricalColor => resolveEventColor\(calendarEventColor<CategoricalColor>\(event\.color, eventSourceOf\(event\)\)\)/.test(code)) bad.push('[S4] eventColorOf 沒有經 calendarEventColor(事件 > 來源 > blue)')
  // 色條(S6 的接線):barOf 只經 calendarEventBar;每一個 MonthEventPiece 都傳 bar={barOf(同一筆)}
  if (!/const barOf = \(event: CalendarEvent\): \{ color: CategoricalColor; onFill: boolean \} => \{\s*const bar = calendarEventBar<CategoricalColor>\(event\.color, eventSourceOf\(event\)\)\s*return \{ color: resolveEventColor\(bar\.color\), onFill: bar\.onFill \}/.test(code)) bad.push('[S4] barOf 沒有經 calendarEventBar(event.color, eventSourceOf(event))')
  const pieces = [...code.matchAll(/<MonthEventPiece\b(?!Shell)[\s\S]*?\/>/g)].map((m) => m[0])
  if (pieces.length === 0) bad.push('[S4] 找不到任何 <MonthEventPiece …/>(量具失效)')
  for (const piece of pieces) {
    const c = /color=\{eventColorOf\(([^()]*)\)\}/.exec(piece)?.[1]
    const st = /bar=\{barOf\(([^()]*)\)\}/.exec(piece)?.[1]
    if (!c || st !== c) bad.push(`[S4] 有一處 MonthEventPiece 沒傳 bar={barOf(${c ?? '?'})}(那個檢視的色條不是來源色):${piece.replace(/\s+/g, ' ').slice(0, 120)}`)
  }
  // 標題(S7 的接線):週 / 日 / 議程的標題只經 calendarPeriodTitle;日 = dateStyle long(不寫星期);週 / 議程用年月那一支(monthTitle)
  if (!/const periodTitleKind = view === 'month' \|\| view === 'year' \? null : calendarPeriodTitle\(view, periodDays, refDate\)/.test(code)) bad.push('[S4] 週 / 日 / 議程標題沒有經 calendarPeriodTitle(view, periodDays, refDate)')
  if (!/dayTitle: new Intl\.DateTimeFormat\(locale, \{ dateStyle: 'long' \}\)/.test(code)) bad.push("[S4] 日檢視標題不是 dateStyle: 'long'(年月日、不寫星期)")
  if (!/formatters\.dayTitle\.format\(periodTitleKind\.date\)[\s\S]{0,120}formatters\.monthTitle\.format\(periodTitleKind\.date\)[\s\S]{0,80}calendarMonthRangeText\(formatters\.monthTitle, periodTitleKind\.start, periodTitleKind\.end\)/.test(code)) bad.push('[S4] 週 / 議程標題沒有用年月那一支(monthTitle)排一個月份 / 經 calendarMonthRangeText 排月份區間')
  const directColor = code.match(/resolveEventColor\((?!calendarEventColor|color: |bar\.color\))[^)]*\)/g) ?? []
  if (directColor.length) bad.push(`[S4] 有地方繞過 eventColorOf 直接算顏色(不看來源):${directColor.join(' / ')}`)
  return bad
}

/**
 * V4 檢視的預設與順序是誰算的(M37:呼叫端必須真的消費那兩支純函式;BL-435):起始檢視與「指到停用 / 不在 views 裡」的退回都只問
 * calendarDefaultView(viewOptions);順序只問 calendarViewsOrderProblem(shownViews)(全部的項目,含停用),包在開發判斷底下、經 dsDevWarn('calendar/views-order')。
 */
function checkViewsWiring(src) {
  const bad = []
  const code = stripComments(src)
  if (!/const fallbackView = calendarDefaultView\(viewOptions\) \?\? shownViews\[0\]/.test(code)) bad.push('[V4] 預設檢視沒有問 calendarDefaultView(viewOptions)')
  if (!/React\.useState<CalendarView>\(\(\) => defaultView \?\? fallbackView\)/.test(code)) bad.push('[V4] 起始檢視(沒寫 defaultView)不是 fallbackView')
  if (!/const view: CalendarView = enabledViews\.includes\(requestedView\) \? requestedView : fallbackView/.test(code)) bad.push('[V4] 指到停用 / 不在 views 裡的退回不是 fallbackView')
  if (!/if \(process\.env\.NODE_ENV !== 'production'\) \{\s*const order = calendarViewsOrderProblem\(shownViews\)\s*if \(order\) dsDevWarn\('calendar\/views-order'/.test(code)) bad.push("[V4] 順序沒有在開發判斷底下問 calendarViewsOrderProblem(shownViews)(全部的項目,含停用)、經 dsDevWarn('calendar/views-order')")
  return bad
}

/**
 * V3 開發模式建置兩面對照(BL-435):esbuild 打包真的 Calendar(NODE_ENV=development 與 production 各一份)、react-dom/server 渲染,
 * 頁面程式之前放收集器(lib/dev-warnings.ts DS_DEV_WARNING_COLLECTOR_KEY),讀回記下的代號與打開的檢視(檢視切換裡 aria-checked 那一顆)。
 * 開發:排錯的記一則 calendar/views-order、排對的 0 則;正式:同樣排錯也 0 則(正式建置不做開發檢查)、打開的檢視一樣(預設檢視不是開發限定)。
 */
const VIEWS_CASES = [
  ['日 週 月 議程', "['day', 'week', 'month', 'agenda']", 'month', false],
  ['週 月(月不在第一個)', "['week', 'month']", 'month', false],
  ['月 週(排錯)', "['month', 'week']", 'month', true],
  ['議程 週(排錯、沒有月)', "['agenda', 'week']", 'agenda', true],
  ['週 議程(沒有月)', "['week', 'agenda']", 'week', false],
  ['日 週 月!(月停用)', "['day', 'week', { view: 'month', disabled: true, disabledReason: '即將推出' }]", 'day', false],
]
async function viewsDevBuild(mode) {
  // 打包成固定檔名、用字面 import() 在本行程裡跑(scripts/.gate-bundles/README.md):本檔在 harness 原始碼清單裡(scripts/test-*.mjs),
  // 不准另開子行程跑產生出來的檔、也不准亂數路徑的動態載入(infra/governance/lib/harness-source-inventory.mjs)。
  // NODE_ENV 在打包時定死(define),開發 / 正式兩份各自帶一份 React 與 DS,模組狀態互不相干。
  const { build } = await import('esbuild')
  const { mkdirSync } = await import('node:fs')
  const probe = `import { renderToStaticMarkup } from 'react-dom/server'
import { Calendar } from '@/design-system/components/Calendar/calendar'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { DS_DEV_WARNING_COLLECTOR_KEY } from '@/design-system/lib/dev-warnings'
export function run() {
  const ow = console.warn, oe = console.error
  console.warn = () => {}; console.error = () => {}
  const before = globalThis[DS_DEV_WARNING_COLLECTOR_KEY]
  try {
    const out = []
    const cases = [${VIEWS_CASES.map(([, views]) => views).join(', ')}]
    for (const views of cases) {
      globalThis[DS_DEV_WARNING_COLLECTOR_KEY] = []
      const html = renderToStaticMarkup(<TooltipProvider><Calendar views={views as never} referenceDate={new Date(2026, 6, 15)} today={new Date(2026, 6, 15)} events={[]} locale="zh-TW" onDateClick={() => {}} onEventClick={() => {}} /></TooltipProvider>)
      const radios = [...html.matchAll(/role="radio" aria-checked="(true|false)"/g)].map((m) => m[1] === 'true')
      const shown = views.map((v) => (typeof v === 'string' ? v : v.view))
      out.push({ records: globalThis[DS_DEV_WARNING_COLLECTOR_KEY].map((r) => r.code), opened: radios.length === shown.length ? shown[radios.indexOf(true)] ?? null : null })
    }
    return out
  } finally {
    console.warn = ow; console.error = oe
    if (before === undefined) delete globalThis[DS_DEV_WARNING_COLLECTOR_KEY]
    else globalThis[DS_DEV_WARNING_COLLECTOR_KEY] = before
  }
}
`
  mkdirSync(join(ROOT, 'scripts/.gate-bundles'), { recursive: true })
  const file = mode === 'production' ? 'calendar-views-prod.mjs' : 'calendar-views-dev.mjs'
  try {
    await build({
      stdin: { contents: probe, resolveDir: ROOT, loader: 'tsx', sourcefile: 'calendar-views-probe.tsx' },
      bundle: true, format: 'esm', platform: 'node', jsx: 'automatic', logLevel: 'silent',
      tsconfig: join(ROOT, 'tsconfig.app.json'), loader: { '.css': 'empty' },
      define: { 'process.env.NODE_ENV': JSON.stringify(mode) },
      // 打包檔在 gitignore 的 scripts/.gate-bundles/:去掉空白與註解,不把原始碼註解帶進工作樹(同 calendar-render-contract-invariant.mjs)
      minifyWhitespace: true, legalComments: 'none',
      // react-dom/server 等 CommonJS 套件 require Node 內建模組:ESM 輸出補一個 require
      banner: { js: "import { createRequire as __viewsProbeRequire } from 'node:module'; const require = __viewsProbeRequire(import.meta.url);" },
      outfile: join(ROOT, 'scripts/.gate-bundles', file),
    })
  } catch (e) {
    instrumentFail(`V3 esbuild 打包(${mode})失敗:${String(e?.message ?? e).slice(0, 800)}`)
  }
  // import() 只准字面字串(scripts/.gate-bundles/README.md);每個行程每份只載入一次(ESM 快取)
  const mod = mode === 'production' ? await import('../.gate-bundles/calendar-views-prod.mjs') : await import('../.gate-bundles/calendar-views-dev.mjs')
  if (typeof mod.run !== 'function') instrumentFail(`V3 探針(${mode})沒有 run 出口`)
  try {
    return mod.run()
  } catch (e) {
    instrumentFail(`V3 探針(${mode})執行失敗:${String(e?.message ?? e).slice(0, 800)}`)
  }
}
async function viewsDevBuildFindings() {
  const bad = []
  const dev = await viewsDevBuild('development')
  const prod = await viewsDevBuild('production')
  // 儀器看得到:開發那一份至少記到一則(否則「排對 0 則」是空轉)
  if (!dev.some((r) => r.records.length > 0)) bad.push('[V3] 儀器失效:開發模式建置一則也沒記到(收集器沒接上,0 則不能讀成排對)')
  VIEWS_CASES.forEach(([name, , opened, warns], i) => {
    const d = dev[i]; const p = prod[i]
    const want = warns ? ['calendar/views-order'] : []
    if (!d || JSON.stringify(d.records) !== JSON.stringify(want)) bad.push(`[V3] 開發模式「${name}」記到 ${JSON.stringify(d?.records)},應為 ${JSON.stringify(want)}`)
    if (!p || p.records.length !== 0) bad.push(`[V3] 正式建置「${name}」記到 ${JSON.stringify(p?.records)}(正式建置不做開發檢查,應 0 則)`)
    if (d?.opened !== opened || p?.opened !== opened) bad.push(`[V3] 「${name}」打開的檢視:開發 ${d?.opened} / 正式 ${p?.opened},應為 ${opened}`)
  })
  return bad
}

/**
 * S9 四種檢視讀到 null(2026-12-22 COLOR-CLEAR(定)):詳情清空類別後交回 `color: null`、`categoryId: null`,產品照原樣存回事件。
 * 真的 Calendar 用 react-dom/server 各畫一次月 / 週 / 日 / 議程:兩個欄位是 null 的事件,要跟沒寫這兩個欄位的逐字相同(= 用來源色;沒來源 = 預設色)。
 * 詳情由瀏覽器閘 calendar-month-invariant DT-clear 量(清空後的事件就是 null)。`mutant` = 把 null 當成「事件自己指定了顏色」。
 */
const NULL_VIEWS = ['month', 'week', 'day', 'agenda']
async function nullColorFindings(mutant) {
  const { build } = await import('esbuild')
  const { mkdirSync } = await import('node:fs')
  const probe = `import { renderToStaticMarkup } from 'react-dom/server'
import { Calendar } from '@/design-system/components/Calendar/calendar'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
const base = [
  { id: 'a', title: '設計審查', start: '2026-07-15T10:00', end: '2026-07-15T11:00', eventSourceId: 'tasks' },
  { id: 'b', title: '結帳頁改版', start: '2026-07-15', end: '2026-07-17', allDay: true, eventSourceId: 'tasks' },
  { id: 'c', title: '供應商拜訪', start: '2026-07-15T14:00', end: '2026-07-15T15:00' },
]
const draw = (view, events) => renderToStaticMarkup(<TooltipProvider><Calendar view={view} referenceDate={new Date(2026, 6, 15)} today={new Date(2026, 6, 15)} events={events} eventSources={[{ id: 'tasks', name: 'Orion 專案任務', color: 'green' }]} locale="zh-TW" onEventClick={() => {}} /></TooltipProvider>)
export const run = () => ${JSON.stringify(NULL_VIEWS)}.map((view) => ({ view, omitted: draw(view, base), cleared: draw(view, base.map((e) => ({ ...e, color: null, categoryId: null }))) }))
`
  mkdirSync(join(ROOT, 'scripts/.gate-bundles'), { recursive: true })
  const nullAsColor = {
    name: 'null-as-color',
    setup(b) {
      b.onLoad({ filter: /[\\/]Calendar[\\/]calendar-layout\.ts$/ }, () => ({
        contents: replaceOnce(source, 'return eventColor ?? source?.color', 'return eventColor !== undefined ? (eventColor as C) : source?.color', 'S9 null 算有指定'), loader: 'ts',
      }))
    },
  }
  try {
    await build({
      stdin: { contents: probe, resolveDir: ROOT, loader: 'tsx', sourcefile: 'calendar-null-probe.tsx' },
      bundle: true, format: 'esm', platform: 'node', jsx: 'automatic', logLevel: 'silent',
      tsconfig: join(ROOT, 'tsconfig.app.json'), loader: { '.css': 'empty' }, plugins: mutant ? [nullAsColor] : [],
      define: { 'process.env.NODE_ENV': '"production"' }, minifyWhitespace: true, legalComments: 'none',
      banner: { js: "import { createRequire as __nullProbeRequire } from 'node:module'; const require = __nullProbeRequire(import.meta.url);" },
      outfile: join(ROOT, 'scripts/.gate-bundles', mutant ? 'calendar-null-mutant.mjs' : 'calendar-null.mjs'),
    })
  } catch (e) {
    instrumentFail(`S9 esbuild 打包失敗:${String(e?.message ?? e).slice(0, 800)}`)
  }
  const mod = mutant ? await import('../.gate-bundles/calendar-null-mutant.mjs') : await import('../.gate-bundles/calendar-null.mjs')
  const bad = []
  for (const { view, omitted, cleared } of mod.run()) {
    // 儀器看得到:那三筆真的畫出來、任務那兩筆是來源的綠
    if (!omitted.includes('設計審查') || !omitted.includes('data-calendar-source-bar="green"')) instrumentFail(`S9 ${view}:沒寫顏色的事件沒畫出來或不是來源色,比不出 null 對不對`)
    if (cleared !== omitted) bad.push(`[S9] ${view}:color / categoryId 是 null 的事件跟沒寫的畫得不一樣`)
  }
  return bad
}

if (!SELFTEST) {
  await bundle('calendar-layout.mjs', [source])
  const { m0: lib } = await import('../.gate-bundles/calendar-layout.mjs')
  assertExports(lib, 'calendar-layout.ts')
  const result = runRows(lib)
  let fail = 0
  for (const [id, desc] of ROWS) {
    const bad = result.get(id)
    if (bad.length === 0) { console.log(`✓ ${id} ${desc}`); continue }
    fail += bad.length
    console.log(`✗ ${id} ${desc}`)
    for (const x of bad) console.log(`   - ${x}`)
  }
  const staticBad = checkStatic(source, indexSource)
  if (staticBad.length === 0) console.log('✓ L 靜態:@internal + 消費的 SSOT、不 import calendar.tsx / react、不寫固定毫秒、不開 timeZone、index 不轉出')
  else { console.log('✗ L 靜態'); for (const x of staticBad) console.log(`   - ${x}`); fail += staticBad.length }
  // M:k 是誰算的
  await bundle('calendar-geometry-k.mjs', [geometrySource])
  const { m0: geo } = await import('../.gate-bundles/calendar-geometry-k.mjs')
  for (const name of ['calendarRowsThatFit', 'calendarPastMidnightPx', 'calendarTimeBlockBox']) {
    if (typeof geo?.[name] !== 'function') instrumentFail(`calendar-geometry.ts 取不到出口 ${name}(出口名稱改了?)`)
  }
  for (const [id, desc] of K_ROWS) {
    const bad = runKRows(geo).get(id)
    if (bad.length === 0) { console.log(`✓ ${id} ${desc}`); continue }
    fail += bad.length
    console.log(`✗ ${id} ${desc}`)
    for (const x of bad) console.log(`   - ${x}`)
  }
  const wiringBad = checkKWiring(calendarSource)
  if (wiringBad.length === 0) console.log('✓ M2 / M3 靜態:calendar.tsx 的 maxRows 只有一個寫入點 = calendarRowsThatFit(layoutBorderBox 量到的格高),原樣交給 layoutMonth')
  else { console.log('✗ M2 / M3 靜態'); for (const x of wiringBad) console.log(`   - ${x}`); fail += wiringBad.length }
  const timeWiringBad = checkTimeWiring(calendarSource, geometrySource)
  if (timeWiringBad.length === 0) console.log('✓ W12 / W13 / W15 / W16 靜態:時間格一道最窄 = CALENDAR_NARROW_COLUMN_MAX_PX(60)、欄寬 = 量到的那一欄、最短長度 = CALENDAR_TIME_EVENT_MIN_MINUTES = 一格 30 分,原樣交給 layoutTimeDay;每一塊至少一行;24:00 底下多留的高只讀 calendarPastMidnightPx(留高、24:00 線、方塊下緣三處)')
  else { console.log('✗ W12 / W13 / W15 / W16 靜態'); for (const x of timeWiringBad) console.log(`   - ${x}`); fail += timeWiringBad.length }
  const routeWiringBad = checkRouteWiring(calendarSource)
  if (routeWiringBad.length === 0) console.log('✓ R6 靜態:calendar.tsx 每一筆都點得開,開不開內建詳情只問 calendarEventOpensDetail(event, Boolean(eventDetail), shouldOpenDetail);唯讀只接在詳情能不能改(detailEditable)')
  else { console.log('✗ R6 靜態'); for (const x of routeWiringBad) console.log(`   - ${x}`); fail += routeWiringBad.length }
  const viewsWiringBad = checkViewsWiring(calendarSource)
  if (viewsWiringBad.length === 0) console.log('✓ V4 靜態:起始檢視與退回只問 calendarDefaultView(viewOptions);順序只在開發判斷底下問 calendarViewsOrderProblem(shownViews)、經 dsDevWarn')
  else { console.log('✗ V4 靜態'); for (const x of viewsWiringBad) console.log(`   - ${x}`); fail += viewsWiringBad.length }
  const viewsDevBad = await viewsDevBuildFindings()
  if (viewsDevBad.length === 0) console.log(`✓ V3 開發模式建置兩面:${VIEWS_CASES.length} 種 views 在開發建置排錯的各記一則 calendar/views-order、排對 0 則;正式建置全部 0 則;打開的檢視兩邊一樣(有月開月,沒有月開第一個沒停用的)`)
  else { console.log('✗ V3 開發模式建置兩面'); for (const x of viewsDevBad) console.log(`   - ${x}`); fail += viewsDevBad.length }
  const nullBad = await nullColorFindings(false)
  if (nullBad.length === 0) console.log(`✓ S9 月 / 週 / 日 / 議程:color、categoryId 是 null(詳情清空類別後)的事件,跟沒寫這兩個欄位的逐字相同`)
  else { console.log('✗ S9 讀到 null'); for (const x of nullBad) console.log(`   - ${x}`); fail += nullBad.length }
  if (fail) { console.log(`\n✗ ${fail} 處不符`); process.exit(1) }
  console.log(`\n✓ Calendar 事件版面:${ROWS.length} 格判定表、k 的算式與接線、靜態檢查全部相符`)
  process.exit(0)
}

// ── --selftest:每一條規則一個突變,必須讓指定的格紅 ───────────────────────────────────────────────
const replaceOnce = (src, from, to, label) => {
  if (src.split(from).length !== 2) instrumentFail(`${SELFTEST_STALE_MARKER} 對照組「${label}」要改的片段不是剛好出現一次(原始碼改了,對照組要跟著改):${from}`)
  return src.replace(from, to)
}
/** 把整個具名函式換掉(大括號配對;函式本體裡沒有字串大括號) */
const replaceFunction = (src, name, replacement, label) => {
  const at = src.indexOf(`function ${name}`)
  if (at === -1) instrumentFail(`${SELFTEST_STALE_MARKER} 對照組「${label}」找不到 function ${name}`)
  let i = src.indexOf('{', src.indexOf(')', at))
  let depth = 0
  for (; i < src.length; i++) {
    if (src[i] === '{') depth++
    else if (src[i] === '}' && --depth === 0) break
  }
  return src.slice(0, at) + replacement + src.slice(i + 1)
}
const PER_DAY_STACKING = `function placeWeek<E extends CalendarLayoutEvent>(dayMs: readonly number[], sorted: readonly NormalizedCalendarEvent<E>[]): Placement<E>[] {
  const placements: Placement<E>[] = []
  dayMs.forEach((ms, col) => {
    let lane = 0
    for (const entry of sorted) if (entry.firstDayMs <= ms && ms <= entry.lastDayMs) placements.push({ entry, lane: lane++, from: col, to: col })
  })
  return placements
}`

const MUTANTS = [
  ['拿掉排序 (1)「開始日期早的在上」', (s) => replaceOnce(s, '    a.firstDayMs - b.firstDayMs ||\n', '', '排序 1'), ['I1']],
  ['拿掉排序 (2)「長的在上」', (s) => replaceOnce(s, '    b.dayCount - a.dayCount ||\n', '', '排序 2'), ['I2', 'D7']],
  ['拿掉排序 (3)「全天在有時段之前」', (s) => replaceOnce(s, '    Number(b.allDay) - Number(a.allDay) ||\n', '', '排序 3'), ['I3']],
  ['拿掉排序 (4)「依開始時間」', (s) => replaceOnce(s, '    a.start.getTime() - b.start.getTime() ||\n', '', '排序 4'), ['I4']],
  ['拿掉排序 (5)「最後依標題」', (s) => replaceOnce(s, ' ||\n    collator.compare(a.event.title, b.event.title)', '', '排序 5'), ['I5']],
  ['標題改用 < 比(不依 locale)', (s) => replaceOnce(s, 'collator.compare(a.event.title, b.event.title)', '(a.event.title < b.event.title ? -1 : a.event.title > b.event.title ? 1 : 0)', '標題 <'), ['I6']],
  ['「+N」清單不排序(只照傳入順序)', (s) => replaceOnce(s, '    .sort(createEventComparator(options.locale))\n', '', '清單不排序'), ['I5']],
  ['Q7「滿 24 小時」改用日曆日(加一天)', (s) => replaceOnce(s, 'addHours(start, 24)', 'new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1, start.getHours(), start.getMinutes())', 'Q7 日曆日'), ['D1']],
  ['Q7「滿 24 小時」改成「超過 24 小時」', (s) => replaceOnce(s, "return !isBefore(end, addHours(start, 24)) ? 'bar' : 'timed'", "return isBefore(addHours(start, 24), end) ? 'bar' : 'timed'", '超過 24'), ['C6', 'C8']],
  ['欄與欄相不相鄰改用固定毫秒', (s) => replaceOnce(s, 'differenceInCalendarDays(day, days[col - 1]) === 1', '(day.getTime() - days[col - 1].getTime()) / (24 * 3600 * 1000) === 1', '相鄰毫秒'), ['D6']],
  ['天數(長的在上)改用固定毫秒', (s) => replaceOnce(s, 'dayCount: differenceInCalendarDays(lastDay, firstDay) + 1', 'dayCount: Math.floor((lastDay.getTime() - firstDay.getTime()) / (24 * 3600 * 1000)) + 1', '天數毫秒'), ['D5', 'D7']],
  ['把 end 當成含', (s) => replaceOnce(s, 'startOfDay(subMilliseconds(end, 1))', 'startOfDay(end)', 'end 含'), ['C1', 'C2', 'C8']],
  ['拿掉 start 晚於 end 的正規化', (s) => replaceOnce(s, '      end = start\n', '', '正規化'), ['E1', 'E2', 'E8']],
  ['全天 end === start 不警告', (s) => replaceOnce(s, '    } else if (allDay && end.getTime() === start.getTime()) {', '    } else if (false) {', '不警告'), ['E3']],
  ['零長度不畫在開始那天', (s) => replaceOnce(s, "kind === 'timed' || end.getTime() === start.getTime() ? firstDay", "kind === 'timed' ? firstDay", '零長度'), ['E3']],
  ['只有日期不推斷全天', (s) => replaceOnce(s, 'event.allDay ?? (isDateOnlyString(event.start) && isDateOnlyString(event.end))', 'event.allDay ?? false', '不推斷'), ['B1', 'E3']],
  ['Date 物件(午夜)也推斷全天', (s) => replaceOnce(s, "return typeof value === 'string' && DATE_ONLY.test(value)", "return typeof value === 'string' ? DATE_ONLY.test(value) : value.getHours() === 0 && value.getMinutes() === 0", 'Date 推斷'), ['B3', 'A7']],
  ['一端只有日期就推斷全天(「都」改成「任一」)', (s) => replaceOnce(s, '(isDateOnlyString(event.start) && isDateOnlyString(event.end))', '(isDateOnlyString(event.start) || isDateOnlyString(event.end))', '任一'), ['B2']],
  ['只有日期改走原生解析(UTC 午夜)', (s) => replaceOnce(s, 'if (dateOnly) return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))', 'if (dateOnly) return new Date(value)', '原生解析'), ['A1']],
  ['不帶 offset 的時刻當 UTC', (s) => replaceOnce(s, '  const local = LOCAL_DATE_TIME.exec(value)\n', "  const local = null; if (LOCAL_DATE_TIME.test(value)) return new Date(value + 'Z')\n", '本地當 UTC'), ['A2', 'A3']],
  ['車道一律往下疊(不找最低空車道)', (s) => replaceOnce(s, 'while (occupied[lane]?.slice(from, to + 1).some(Boolean)) lane++', 'while (occupied[lane]) lane++', '往下疊'), ['F1']],
  ['車道只看最後一天空不空', (s) => replaceOnce(s, 'occupied[lane]?.slice(from, to + 1)', 'occupied[lane]?.slice(to, to + 1)', '只看最後一天'), ['F2']],
  ['每一天各自從 0 往下排(舊的逐日分桶)', (s) => replaceFunction(s, 'placeWeek', PER_DAY_STACKING, '逐日分桶'), ['F1', 'F3']],
  ['只落在被藏日子的事件夾到旁邊那一格', (s) => replaceOnce(s, '    if (from > to) continue\n', '    if (from > to) to = from\n', '夾到旁邊'), ['G2']],
  ['被藏的日子不切段(看得見的欄相鄰就連成一段)', (s) => replaceOnce(s, 'col > 0 && differenceInCalendarDays(day, days[col - 1]) === 1', 'col > 0', '不切段'), ['G2']],
  ['斷開端不標:isStart 寫成 !continuesBefore', (s) => replaceOnce(s, 'isStart: dayMs[a] === p.entry.firstDayMs,', 'isStart: !(p.entry.firstDayMs < rangeFirstMs),', 'isStart'), ['J1', 'G1', 'H1']],
  ['旗標用整週範圍算(被「+N」切開那端不標)', (s) => replaceOnce(replaceOnce(s, 'isStart: dayMs[a] === p.entry.firstDayMs,', 'isStart: dayMs[p.from] === p.entry.firstDayMs,', '整週起'), 'isEnd: dayMs[b] === p.entry.lastDayMs,', 'isEnd: dayMs[p.to] === p.entry.lastDayMs,', '整週迄'), ['H1', 'H2']],
  ['改用筆數算 +N(m = 這一格的事件筆數)', (s) => replaceOnce(s, 'rowsNeeded[col] = Math.max(rowsNeeded[col], p.lane + 1)', 'rowsNeeded[col] += 1', '筆數'), ['H2']],
  ['整條長條一起藏(不逐格切)', (s) => replaceOnce(s, 'const isDrawn = (col: number, lane: number) => rowsNeeded[col] <= k || lane <= k - 2', 'const isDrawn = (_col: number, lane: number) => lane <= k - 2 || Math.max(...rowsNeeded) <= k', '整條藏'), ['H1']],
  ['continuesBefore 寫成 !isStart', (s) => replaceOnce(s, 'continuesBefore: p.entry.firstDayMs < rangeFirstMs,', 'continuesBefore: dayMs[a] !== p.entry.firstDayMs,', 'continuesBefore'), ['J1', 'G1']],
  ['isSegmentRepeat 恆為假', (s) => replaceOnce(s, 'const isSegmentRepeat = drawnBefore.has(p.entry)', 'const isSegmentRepeat = false', 'repeat'), ['J1', 'J4', 'H1']],
  // T. 詳情時間欄與全天切換
  ['切成全天時不記住原時間', (s) => replaceOnce(s, "    const remember = entry.allDay\n      ? null\n", "    const remember = true\n      ? null\n", '不記住'), ['T1', 'T2', 'T4']],
  ['沒有記錄時不給 09:00(給開始那一刻的時間)', (s) => replaceOnce(s, '      start: `${day}T${hourString(CALENDAR_DEFAULT_START_HOUR)}`,', '      start: minuteString(entry.start),', '不給 09'), ['T3', 'T4']],
  ['全天的結束日換算改用固定毫秒(+ 一天的毫秒)', (s) => replaceOnce(s, 'end: dayString(addDays(lastDay, 1)), allDay: true', 'end: dayString(new Date(lastDay.getTime() + 24 * 3600 * 1000)), allDay: true', '換算毫秒'), ['T5']],
  ['一小時改成加 3600000 毫秒(從開始那一刻算)', (s) => replaceOnce(s, '      end: `${day}T${hourString(CALENDAR_DEFAULT_START_HOUR + CALENDAR_DEFAULT_DURATION_HOURS)}`,', '      end: minuteString(new Date(parseEventDate(day).getTime() + (CALENDAR_DEFAULT_START_HOUR + CALENDAR_DEFAULT_DURATION_HOURS) * 3600000)),', '加毫秒'), ['T4']],
]
// W. 週 / 日時間格的塞法(calendar-views.spec.md「重疊與「+N」」):每條規則一個突變
MUTANTS.push(
  ['時間格:只相接也算重疊', (s) => replaceOnce(s, 'b: { start: number; end: number }) => a.start < b.end && b.start < a.end', 'b: { start: number; end: number }) => a.start <= b.end && b.start <= a.end', '相接重疊'), ['W1', 'W2']],
  ['時間格:排序沒有「長的在前」', (s) => replaceOnce(s, 'a.start - b.start || (b.end - b.start) - (a.end - a.start) || ', 'a.start - b.start || ', '長的在前'), ['W3']],
  ['時間格:不讓出一道(上限不扣「+N」的寬)', (s) => replaceOnce(s, 'let reserve = options.moreWidth(cluster.length - 1)', 'let reserve = 0', '不讓出'), ['W4']],
  ['時間格:上限寫死 2(不看欄寬)', (s) => replaceOnce(s, 'const fits = (width: number) => Math.max(1, Math.floor(width / options.minLaneWidth))', 'const fits = (_width: number) => 2', '寫死 2'), ['W3', 'W5']],
  ['時間格:收起的不併組(每筆一個「+N」)', (s) => replaceOnce(s, 'if (groups.length > 0 && seg.start < end) groups', 'if (false) groups', '不併組'), ['W4', 'W6']],
  ['時間格:被收的只相接也併', (s) => replaceOnce(s, 'if (groups.length > 0 && seg.start < end) groups', 'if (groups.length > 0 && seg.start <= end) groups', '相接併'), ['W7']],
  ['時間格:過夜只畫開始那天', (s) => replaceOnce(s, ': isBefore(entry.start, nextDay) && isBefore(dayStart, entry.end)', ': !isBefore(entry.start, dayStart) && isBefore(entry.start, nextDay)', '過夜'), ['W8']],
  ['時間格:分鐘用實際經過的分鐘(不是牆上時間)', (s) => replaceOnce(s, 'const wallMinute = (date: Date) => date.getHours() * 60 + date.getMinutes()', 'const wallMinute = (date: Date) => Math.round((date.getTime() - startOfDay(date).getTime()) / 60000)', '實際分鐘'), ['W11']],
  ['時間格:不設最短長度', (s) => replaceOnce(s, 'Math.max(rawEnd, start + options.minMinutes)', 'rawEnd', '最短'), ['W9']],
  ['時間格:撐到最短長度後壓回 24:00(2026-12-09 前)', (s) => replaceOnce(s, 'const end = Math.max(rawEnd, start + options.minMinutes)', 'const end = Math.min(CALENDAR_DAY_MINUTES, Math.max(rawEnd, start + options.minMinutes))', '壓回'), ['W9', 'W14']],
  ['時間格:長條也進時間格', (s) => replaceOnce(s, "    if (entry.kind !== 'timed') continue\n", '', '長條'), ['W10']],
  ['詳情改開始:結束不跟著移(只改開始那一端)', (s) => replaceOnce(s, "  return { start: minuteString(nextStartAt), end: `${dayString(endDay)}T${hh}:${mm}`, allDay: false }", '  return { start: minuteString(nextStartAt), end: range[1], allDay: false }', '結束不跟'), ['T6']],
  ['詳情改開始:長度用毫秒差(日光節約那天差一小時)', (s) => replaceOnce(s, 'const length = differenceInCalendarDays(end, start) * CALENDAR_DAY_MINUTES + wallMinute(end) - wallMinute(start)', 'const length = Math.round((end.getTime() - start.getTime()) / 60000)', '毫秒差'), ['T6']],
  ['詳情改結束:早於開始照樣交回', (s) => replaceOnce(s, 'return end.getTime() < start.getTime() ? null : ', 'return ', '早於開始'), ['T7']],
  ['點事件的去向:沒有 eventDetail 也開內建詳情', (s) => replaceOnce(s, '  if (!hasDetail) return false\n', '  if (!hasDetail) return true\n', '沒有詳情'), ['R1']],
  ['點事件的去向:沒傳 shouldOpenDetail 時預設不開', (s) => replaceOnce(s, 'shouldOpenDetail ? shouldOpenDetail(event) : true', 'shouldOpenDetail ? shouldOpenDetail(event) : false', '預設不開'), ['R2']],
  ['點事件的去向:不看 shouldOpenDetail(一律內建詳情,2026-11-29 前的形狀)', (s) => replaceOnce(s, 'return shouldOpenDetail ? shouldOpenDetail(event) : true', 'return true', '不看 shouldOpenDetail'), ['R4', 'R5']],
  ['標記點:跨日事件只算開始那天', (s) => replaceOnce(s, 'event.firstDayMs <= dayMs && dayMs <= event.lastDayMs', 'event.firstDayMs === dayMs', '只算開始'), ['S10']],
  ['標記點:最後一天不算', (s) => replaceOnce(s, 'dayMs <= event.lastDayMs', 'dayMs < event.lastDayMs', '少最後一天'), ['S10']],
  ['標記點:有沒有,不是幾個', (s) => replaceOnce(s, ').length\n\n// ── 格內排序', ').length && 1\n\n// ── 格內排序', '不數'), ['S10']],
  ['來源:沒寫在 visibility 裡也藏(只有明寫 true 才顯示)', (s) => replaceOnce(s, 'visibility[event.eventSourceId] !== false', 'visibility[event.eventSourceId] === true', '沒寫也藏'), ['S1']],
  ['來源:顏色改成來源優先', (s) => replaceOnce(s, 'return eventColor ?? source?.color', 'return source?.color ?? eventColor', '來源優先'), ['S2']],
  ['來源:null 當成事件自己指定的顏色(清空類別後不回到來源)', (s) => replaceOnce(s, 'return eventColor ?? source?.color', 'return eventColor !== undefined ? eventColor : source?.color', 'null 算有指定'), ['S2']],
  ['來源:整本唯讀不算', (s) => replaceOnce(s, ' || source?.readOnly === true', '', '來源唯讀'), ['S3']],
  ['色條:類別色蓋過來源色(CLICKUP-BAR 以前的有時段色條)', (s) => replaceOnce(s, "return source ? { color: source.color, onFill: true } : { color: eventColor ?? undefined, onFill: false }", "return source ? { color: eventColor ?? source.color, onFill: true } : { color: eventColor ?? undefined, onFill: false }", '類別蓋過'), ['S6']],
  ['色條:來源沒設色時事件色補位', (s) => replaceOnce(s, "return source ? { color: source.color, onFill: true } : { color: eventColor ?? undefined, onFill: false }", "return source ? { color: source.color ?? eventColor, onFill: true } : { color: eventColor ?? undefined, onFill: false }", '補位'), ['S6']],
  ['色條:沒有來源也在有底色的長相畫', (s) => replaceOnce(s, "{ color: eventColor ?? undefined, onFill: false }", "{ color: eventColor, onFill: true }", '沒來源也畫'), ['S6']],
  ['標題:跨月也只寫第一天的月份', (s) => replaceOnce(s, "start.getFullYear() === end.getFullYear() && start.getMonth() === end.getMonth()\n    ? { kind: 'month', date: start }", "true\n    ? { kind: 'month', date: start }", '跨月'), ['S7']],
  ['標題:只比月份不比年(跨年同月份當成同月)', (s) => replaceOnce(s, "start.getFullYear() === end.getFullYear() && start.getMonth() === end.getMonth()", "start.getMonth() === end.getMonth()", '跨年'), ['S7']],
  ['月份區間:一律照 formatRange(zh-TW 變數字式)', (s) => replaceOnce(s, "return sameStyle ? parts.map((part) => part.value).join('') : `${formatter.format(start)}${connector.text}${formatter.format(end)}`", "return parts.map((part) => part.value).join('')", '照 formatRange'), ['S8']],
  ['檢視順序:只比第一對(後面排錯看不到)', (s) => replaceOnce(s, 'for (let i = 1; i < views.length; i++) {\n    if (rank(views[i]) < rank(views[i - 1]))', 'for (let i = 1; i < Math.min(views.length, 2); i++) {\n    if (rank(views[i]) < rank(views[i - 1]))', '只比第一對'), ['V1']],
  ['檢視順序:議程排在日前面(先後表改壞)', (s) => replaceOnce(s, "export const CALENDAR_VIEW_ORDER = ['day', 'week', 'month', 'year', 'agenda'] as const", "export const CALENDAR_VIEW_ORDER = ['agenda', 'day', 'week', 'month', 'year'] as const", '議程最前'), ['V1']],
  ['年檢視欄數:間距少算一段(兩側只算一邊)', (s) => replaceOnce(s, 'n * month + (n + 1) * gap <= width', 'n * month + n * gap <= width', '少一段'), ['V5']],
  ['年檢視欄數:多了 5(最後一排不滿)', (s) => replaceOnce(s, '[6, 4, 3, 2].find', '[6, 5, 4, 3, 2].find', '有 5'), ['V5']],
  ['檢視順序:一律不報', (s) => replaceOnce(s, 'if (rank(views[i]) < rank(views[i - 1])) return', 'if (false) return', '不報'), ['V1']],
  ['預設檢視:月停用也開月', (s) => replaceOnce(s, "item.view === 'month' && !item.disabled", "item.view === 'month'", '月停用'), ['V2']],
  ['預設檢視:回到第一個沒停用的(0.1.0-beta.161 以前)', (s) => replaceOnce(s, "options.find((item) => item.view === 'month' && !item.disabled)?.view ?? ", '', '第一個'), ['V2']],
  ['預設檢視:全部停用時回空(畫面空掉)', (s) => replaceOnce(s, ' ?? options[0]?.view\n', '\n', '回空'), ['V2']],
  ['月份區間:連接字寫死「 – 」', (s) => replaceOnce(s, "`${formatter.format(start)}${connector.text}${formatter.format(end)}`", "`${formatter.format(start)} – ${formatter.format(end)}`", '寫死連接字'), ['S8']],
)
const STATIC_MUTANTS = [
  ['原始碼寫固定一天的毫秒', (s) => `${s}\nexport const DAY_MS = 86400000\n`, /\[L3\]/],
  ['import calendar.tsx 的型別', (s) => s.replace("import { addDays, addHours", "import type { CalendarEvent } from './calendar'\nimport { addDays, addHours"), /\[L2\]/],
  ['檔頭拿掉 @internal', (s) => s.replace('@internal — ', ''), /\[L1\]/],
  ['開 timeZone 參數', (s) => s.replace('  locale: string\n}): CalendarMonthLayout<E> {', '  locale: string\n  timeZone?: string\n}): CalendarMonthLayout<E> {'), /\[L4\]/],
]

const variants = [source, ...MUTANTS.map(([name, mutate]) => mutate(source, name))]
await bundle('calendar-layout-mutants.mjs', variants)
const loaded = await import('../.gate-bundles/calendar-layout-mutants.mjs')
assertExports(loaded.m0, '未突變的那一份')
const baseline = runRows(loaded.m0)
const baselineRed = [...baseline].filter(([, bad]) => bad.length > 0).map(([id]) => id)
if (baselineRed.length) instrumentFail(`未突變的那一份本身就紅(${baselineRed.join('、')}),對照組無從比較 —— 先跑不帶 --selftest 的那一次`)
const baselineStatic = checkStatic(source, indexSource)
if (baselineStatic.length) instrumentFail(`未突變的原始碼靜態檢查本身就紅:${baselineStatic.join(' / ')}`)

let missed = 0
for (const [i, [name, , expectRed]] of MUTANTS.entries()) {
  const lib = loaded[`m${i + 1}`]
  let red
  try {
    assertExports(lib, `對照組「${name}」`)
    red = [...runRows(lib)].filter(([, bad]) => bad.length > 0).map(([id]) => id)
  } catch (e) {
    red = [`例外:${e.message}`]
  }
  const caught = expectRed.every((id) => red.includes(id))
  console.log(`${caught ? '✓' : '✗'} 對照組「${name}」${caught ? '被抓到' : '沒被抓到'}(應紅 ${expectRed.join('、')};實紅 ${red.join('、') || '無'})`)
  if (!caught) missed++
}
for (const [name, mutate, pattern] of STATIC_MUTANTS) {
  const mutated = mutate(source)
  if (mutated === source) instrumentFail(`靜態對照組「${name}」沒改到原始碼(片段找不到)`)
  const bad = checkStatic(mutated, indexSource)
  const caught = bad.some((b) => pattern.test(b))
  console.log(`${caught ? '✓' : '✗'} 靜態對照組「${name}」${caught ? '被抓到' : `沒被抓到(實得:${bad.join(' / ') || '0 筆'})`}`)
  if (!caught) missed++
}
const indexBad = checkStatic(source, `${indexSource}export * from './calendar-layout'\n`)
const indexCaught = indexBad.some((b) => /\[L5\]/.test(b))
console.log(`${indexCaught ? '✓' : '✗'} 靜態對照組「index.ts 轉出 calendar-layout」${indexCaught ? '被抓到' : '沒被抓到'}`)
if (!indexCaught) missed++
// M:k 的算式突變(打進同一個檔,m0 = 原樣)與接線的靜態突變
const K_MUTANTS = [
  ['k 的算式沒扣格線(格最小高回到 60 的算法)', (s) => replaceOnce(s, 'cellHeightPx - CALENDAR_GRID_LINE_PX - CALENDAR_GAP_PX', 'cellHeightPx - CALENDAR_GAP_PX', '沒扣格線'), ['M1']],
  ['k 的算式不加回 LayoutUnit(剛好放滿那一格因取整少一列)', (s) => replaceOnce(s, ' + LAYOUT_UNIT_PX)', ')', 'LayoutUnit'), ['M1']],
  // M4(2026-12-09 BL-356,MIDNIGHT-EXTEND)
  ['24:00 底下固定留一格 29(user 沒選的那一種:沒有超出也留)', (s) => replaceOnce(s, '  return (latest - MINUTES_PER_DAY) * CALENDAR_PX_PER_MINUTE\n', '  return latest >= MINUTES_PER_DAY ? CALENDAR_SLOT_HEIGHT_PX : 0\n', '固定一格'), ['M4']],
  ['24:00 底下多留的沒換成 px(直接用分鐘數)', (s) => replaceOnce(s, '  return (latest - MINUTES_PER_DAY) * CALENDAR_PX_PER_MINUTE\n', '  return latest - MINUTES_PER_DAY\n', '分鐘數'), ['M4']],
  ['24:00 那條線是外框時照樣扣線寬(結束在 24:00 的少 1)', (s) => replaceOnce(s, 'frameIsMidnightLine && endMinute === MINUTES_PER_DAY ? 0 : CALENDAR_GRID_LINE_PX', 'CALENDAR_GRID_LINE_PX', '照扣'), ['M4']],
  ['畫過 24:00 的也不扣線寬(結束 ≥ 24:00 一律當外框)', (s) => replaceOnce(s, 'frameIsMidnightLine && endMinute === MINUTES_PER_DAY ? 0', 'frameIsMidnightLine && endMinute >= MINUTES_PER_DAY ? 0', '≥'), ['M4']],
]
await bundle('calendar-geometry-k-mutants.mjs', [geometrySource, ...K_MUTANTS.map(([name, mutate]) => mutate(geometrySource, name))])
const geoLoaded = await import('../.gate-bundles/calendar-geometry-k-mutants.mjs')
const geoBaselineRed = [...runKRows(geoLoaded.m0)].filter(([, bad]) => bad.length).map(([id]) => id)
if (geoBaselineRed.length) instrumentFail(`k 的算式未突變的那一份本身就紅(${geoBaselineRed.join('、')})`)
for (const [i, [name, , expectRed]] of K_MUTANTS.entries()) {
  const red = [...runKRows(geoLoaded[`m${i + 1}`])].filter(([, bad]) => bad.length).map(([id]) => id)
  const caught = expectRed.every((id) => red.includes(id))
  console.log(`${caught ? '✓' : '✗'} 對照組「${name}」${caught ? '被抓到' : '沒被抓到'}(應紅 ${expectRed.join('、')};實紅 ${red.join('、') || '無'})`)
  if (!caught) missed++
}
if (checkKWiring(calendarSource).length) instrumentFail(`calendar.tsx 的 k 接線未突變時本身就紅:${checkKWiring(calendarSource).join(' / ')}`)
const K_WIRING_MUTANTS = [
  ['maxRows 寫死 3(不看格高)', (s) => replaceOnce(s, 'setMaxRows(calendarRowsThatFit(size.height, dateRow.height))', 'setMaxRows(3)', '寫死 3'), /\[M2\]/],
  ['列高寫死 24(不看量到的)', (s) => replaceOnce(s, 'calendarRowsThatFit(size.height, dateRow.height)', 'calendarRowsThatFit(size.height, 24)', '列高寫死'), /\[M2\]/],
  ['layoutMonth 收常數(不收量到的那個 k)', (s) => replaceOnce(s, 'events: normalizedEvents, maxRows, locale', 'events: normalizedEvents, maxRows: 3, locale', '收常數'), /\[M3\]/],
  ['量格寬當格高', (s) => replaceOnce(s, 'calendarRowsThatFit(size.height, ', 'calendarRowsThatFit(size.width, ', '寬當高'), /\[M2\]/],
]
for (const [name, mutate, pattern] of K_WIRING_MUTANTS) {
  const bad = checkKWiring(mutate(calendarSource))
  const caught = bad.some((b) => pattern.test(b))
  console.log(`${caught ? '✓' : '✗'} 靜態對照組「${name}」${caught ? '被抓到' : `沒被抓到(實得:${bad.join(' / ') || '0 筆'})`}`)
  if (!caught) missed++
}
// W12:時間格參數是誰算的(靜態對照組)
if (checkTimeWiring(calendarSource, geometrySource).length) instrumentFail(`calendar.tsx 的時間格接線未突變時本身就紅:${checkTimeWiring(calendarSource, geometrySource).join(' / ')}`)
const TIME_WIRING_MUTANTS = [
  ['一道最窄寫死 50(不讀 CALENDAR_NARROW_COLUMN_MAX_PX)', (s, g) => [replaceOnce(s, 'minLaneWidth: CALENDAR_NARROW_COLUMN_MAX_PX,', 'minLaneWidth: 50,', '寫死 50'), g], /\[W12\]/],
  ['欄寬寫死 Infinity(不看量到的欄寬,永遠全部並排)', (s, g) => [replaceOnce(s, 'columnWidth: column ? column.inner : Infinity,', 'columnWidth: Infinity,', '寫死 Infinity'), g], /\[W12\]/],
  ['最窄常數改成 50', (s, g) => [s, g.replace(narrowConstantLine(LANE_MIN_PX), (line) => line.replace(String(LANE_MIN_PX), '50'))], /\[W12\]/],
  // W13(2026-12-09 BL-356):改回 2026-12-08 前的「至少 15 分、不到 30 分不寫字」各一個突變
  ['最短長度改回半格 15 分(2026-12-08 前)', (s, g) => [s, replaceOnce(g, `export const ${MIN_CONST} = ${SLOT_CONST}\n`, `export const ${MIN_CONST} = ${SLOT_CONST} / 2\n`, '半格')], /\[W13\]/],
  ['最短長度寫死 15(不讀 CALENDAR_TIME_EVENT_MIN_MINUTES)', (s, g) => [replaceOnce(s, `minMinutes: ${MIN_CONST},`, 'minMinutes: 15,', '寫死 15'), g], /\[W13\]/],
  ['不到 30 分不寫字(lines 改回有 0)', (s, g) => [replaceOnce(s, `lines: ${BLOCK_LINES},`, `lines: minutes >= 2 * ${SLOT_CONST} ? 2 : minutes >= ${SLOT_CONST} ? 1 : 0,`, '不寫字'), g], /\[W13\]/],
  // W15(2026-12-09 BL-356,MIDNIGHT-EXTEND):三處各一個、算法一個
  ['24:00 底下沒多留(捲動區內容沒有 paddingBottom)', (s, g) => [replaceOnce(s, `, ${PAST_MIDNIGHT_PAD}`, ' }}', '沒多留'), g], /\[W15\]/],
  ['有超出時 24:00 線照樣不畫(最後一格不看有沒有超出)', (s, g) => [replaceOnce(s, PAST_MIDNIGHT_LINE, "framed && lastRow && 'border-b-0',", '不畫線'), g], /\[W15\]/],
  ['方塊下緣照樣把外框當 24:00 線(有超出時 24:00 那一塊多 1)', (s, g) => [replaceOnce(s, PAST_MIDNIGHT_BOX, 'calendarTimeBlockBox(start, end, from, framed)', '外框當線'), g], /\[W15\]/],
  ['只看事件方塊、不看「+N」(收進「+N」的近午夜事件不多留)', (s, g) => [replaceOnce(s, '[...layout.pieces, ...layout.more]', '[...layout.pieces]', '不看 +N'), g], /\[W15\]/],
  ['時間區間字每次重畫都重算', (s, g) => [replaceOnce(s, 'const text = known.get(key) ?? (', 'const text = (', '不記住'), g], /\[W16\]/],
  ['每次重畫換一支新的時間區間字', (s, g) => [replaceOnce(s, 'React.useMemo(() => timeRangeTextOf(eventFormatters.time), [eventFormatters.time])', 'timeRangeTextOf(eventFormatters.time)', '換一支'), g], /\[W16\]/],
]
for (const [name, mutate, pattern] of TIME_WIRING_MUTANTS) {
  const bad = checkTimeWiring(...mutate(calendarSource, geometrySource))
  const caught = bad.some((b) => pattern.test(b))
  console.log(`${caught ? '✓' : '✗'} 靜態對照組「${name}」${caught ? '被抓到' : `沒被抓到(實得:${bad.join(' / ') || '0 筆'})`}`)
  if (!caught) missed++
}
if (checkRouteWiring(calendarSource).length) instrumentFail(`calendar.tsx 點事件的去向接線未突變時本身就紅:${checkRouteWiring(calendarSource).join(' / ')}`)
const ROUTE_WIRING_MUTANTS = [
  ['開不開詳情只看有沒有 eventDetail(不經 calendarEventOpensDetail,shouldOpenDetail 沒接上)', (s) => replaceOnce(s, 'onEventClick: calendarEventOpensDetail(event, Boolean(eventDetail), shouldOpenDetail) ? openDetail : ', 'onEventClick: eventDetail ? openDetail : ', '只看 eventDetail')],
  ['shouldOpenDetail 沒傳進去(分流永遠不生效)', (s) => replaceOnce(s, 'calendarEventOpensDetail(event, Boolean(eventDetail), shouldOpenDetail)', 'calendarEventOpensDetail(event, Boolean(eventDetail), undefined)', '沒傳分流')],
  ['唯讀的點不開(eventModeOf 又先擋唯讀)', (s) => replaceOnce(s, 'withDetailPress({ onEventClick: calendarEventOpensDetail(event, ', 'calendarEventIsReadOnly(event, eventSourceOf(event)) ? { onEventClick: () => {} } : withDetailPress({ onEventClick: calendarEventOpensDetail(event, ', '先擋唯讀')],
  ['唯讀沒鎖住詳情(浮層的 isEditable 照產品傳的)', (s) => replaceOnce(s, 'isEditable: detailEditable }', 'isEditable: eventDetail.isEditable }', '沒鎖詳情')],
  ['單筆唯讀沒接上(詳情能不能改只問產品)', (s) => replaceOnce(s, '!calendarEventIsReadOnly(event, eventSourceOf(event)) && (eventDetail?.isEditable?.(event) ?? true)', '(eventDetail?.isEditable?.(event) ?? true)', '單筆唯讀')],
  ['來源唯讀沒接上(沒把來源傳進唯讀判斷)', (s) => replaceOnce(s, 'calendarEventIsReadOnly(event, eventSourceOf(event))', 'calendarEventIsReadOnly(event, undefined)', '來源唯讀')],
  ['藏起來的來源照畫(版面吃原本的 events)', (s) => replaceOnce(s, 'normalizeEvents(visibleEvents)', 'normalizeEvents(events)', '來源藏')],
  ['顏色不看來源(eventColorOf 直接用事件色)', (s) => replaceOnce(s, 'resolveEventColor(calendarEventColor<CategoricalColor>(event.color, eventSourceOf(event)))', 'resolveEventColor(event.color)', '來源色')],
  ['某一處畫顏色繞過 eventColorOf', (s) => replaceOnce(s, 'color={eventColorOf(event)}', 'color={resolveEventColor(event.color)}', '繞過')],
  ['色條:月格那一處色條改用事件色(沒傳 barOf)', (s) => replaceOnce(s, 'color={eventColorOf(event)} bar={barOf(event)}', 'color={eventColorOf(event)} bar={{ color: eventColorOf(event), onFill: false }}', '月格')],
  ['色條:barOf 不經純函式(直接用事件色)', (s) => replaceOnce(s, 'const bar = calendarEventBar<CategoricalColor>(event.color, eventSourceOf(event))', 'const bar = { color: event.color, onFill: false }', '不經純函式')],
  ['標題:日檢視改回寫星期(dateStyle full,TITLE-MONTH 以前)', (s) => replaceOnce(s, "dayTitle: new Intl.DateTimeFormat(locale, { dateStyle: 'long' })", "dayTitle: new Intl.DateTimeFormat(locale, { dateStyle: 'full' })", '日標題')],
  ['標題:週 / 議程改回起訖日期區間(帶日,TITLE-MONTH 以前)', (s) => replaceOnce(s, 'calendarMonthRangeText(formatters.monthTitle, periodTitleKind.start, periodTitleKind.end)', 'formatRangeText(formatters.dayTitle, periodTitleKind.start, periodTitleKind.end)', '週標題')],
  ['標題:月份區間改回直接 formatRange(不經 calendarMonthRangeText)', (s) => replaceOnce(s, 'calendarMonthRangeText(formatters.monthTitle, periodTitleKind.start, periodTitleKind.end)', 'formatRangeText(formatters.monthTitle, periodTitleKind.start, periodTitleKind.end)', '直接 formatRange')],
]
for (const [name, mutate] of ROUTE_WIRING_MUTANTS) {
  const bad = checkRouteWiring(mutate(calendarSource))
  const caught = bad.some((b) => /\[R6\]|\[S4\]/.test(b))
  console.log(`${caught ? '✓' : '✗'} 靜態對照組「${name}」${caught ? '被抓到' : `沒被抓到(實得:${bad.join(' / ') || '0 筆'})`}`)
  if (!caught) missed++
}
if (checkViewsWiring(calendarSource).length) instrumentFail(`calendar.tsx 檢視預設 / 順序接線未突變時本身就紅:${checkViewsWiring(calendarSource).join(' / ')}`)
const VIEWS_WIRING_MUTANTS = [
  ['預設檢視回到第一個沒停用的(不問 calendarDefaultView)', (s) => replaceOnce(s, 'const fallbackView = calendarDefaultView(viewOptions) ?? shownViews[0]', 'const fallbackView = enabledViews[0] ?? shownViews[0]', '第一個')],
  ['起始檢視不看 fallbackView(寫死月)', (s) => replaceOnce(s, 'React.useState<CalendarView>(() => defaultView ?? fallbackView)', "React.useState<CalendarView>(() => defaultView ?? 'month')", '寫死月')],
  ['順序只看沒停用的(停用的不算順序)', (s) => replaceOnce(s, 'calendarViewsOrderProblem(shownViews)', 'calendarViewsOrderProblem(enabledViews)', '只看沒停用的')],
]
for (const [name, mutate] of VIEWS_WIRING_MUTANTS) {
  const bad = checkViewsWiring(mutate(calendarSource))
  const caught = bad.some((b) => /\[V4\]/.test(b))
  console.log(`${caught ? '✓' : '✗'} 靜態對照組「${name}」${caught ? '被抓到' : `沒被抓到(實得:${bad.join(' / ') || '0 筆'})`}`)
  if (!caught) missed++
}
{
  const bad = await nullColorFindings(true)
  const caught = NULL_VIEWS.every((view) => bad.some((b) => b.startsWith(`[S9] ${view}:`)))
  console.log(`${caught ? '✓' : '✗'} 對照組「null 當成事件自己指定的顏色」${caught ? '四種檢視都被 S9 抓到' : `沒有四種檢視都被抓到(實得:${bad.join(' / ') || '0 筆'})`}`)
  if (!caught) missed++
}
if (missed) { console.log(`\n✗ selftest:${missed} 個對照組沒被抓到 —— 判定表沒在驗那一條`); process.exit(1) }
console.log(`\n✓ selftest:${MUTANTS.length + STATIC_MUTANTS.length + 1 + K_MUTANTS.length + K_WIRING_MUTANTS.length + TIME_WIRING_MUTANTS.length + ROUTE_WIRING_MUTANTS.length + VIEWS_WIRING_MUTANTS.length + 1} 個對照組都被指定的格抓到`)
