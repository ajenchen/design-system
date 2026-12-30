#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DatePicker/date-picker.spec.md#格式化 「**只換日期段**:收到那一天的 `Date`、回日期段的字;`showTime` 的時間段、日期與時間之間的字、Range 合併顯示的區間連接字照 `locale` 交給 Intl」
 * @implements packages/design-system/src/components/DateGrid/date-grid.spec.md#A11y 預設 「根節點的 `lang` = 同一個語系代碼(沒傳 = zh-TW;consumer 傳 `lang` 勝過)」
 * @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#事件方塊【WEEK-LOOK(定)】 「**時間只寫時刻、不寫日期**:寫兩行的那一塊寫整件事的起訖」
 * @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#事件方塊【WEEK-LOOK(定)】 「起訖剛好到 24:00 的也是」
 * @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#事件方塊【WEEK-LOOK(定)】 「**隔天那一塊寫結束時間」
 * @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#事件方塊【WEEK-LOOK(定)】 「**讀屏名稱照念兩端的日期與時刻**」
 * @gate-contract
 *   保證: 英文介面 + 平台日期寫法(產品給日期段寫法函式 `DateFormatOptions.format`,BL-095)時,DS 畫出來的日期字**沒有任何中文**,
 *         而且日期段是那支函式寫的字、其餘(時間段、日期與時間之間的字、區間連接字)照 `locale` —— date-picker.spec.md「格式化」日期段寫法(函式)、
 *         calendar.spec.md「事件詳情浮層」日期段格式:
 *         FN-CAL       Calendar 議程(locale en-US、eventTimeFormat 24 小時、eventDateFormat { locale: 'en-US', format })滿 24 小時的有時段事件那一列的時間字
 *                      = 「2026/07/15, 20:00 – 2026/07/17, 02:00」這一型:以 2026/07/15 開頭、含 2026/07/17、20:00、02:00,沒有中文;
 *         FN-CAL-NIGHT 同一份設定,不滿 24 小時但過夜的那一列,讀屏名稱兩端一樣寫日期段與時刻(「2026/07/18, 22:00 – 2026/07/19, 01:00」這一型);
 *         WEEK-NIGHT / WEEK-NEXT-DAY / WEEK-MIDNIGHT 週檢視過夜事件看得見的只有時刻(中、英、日;隔天只寫一行的那一塊寫幾點結束;到 24:00 的與「+N」時段);
 *         WEEK-NIGHT-NAME 同一筆的讀屏名稱兩端帶日期(calendar-views.spec.md「過夜事件」);
 *         FN-RANGE-ALLDAY   DatePicker.Range 檢視 + formatRange(en-US + format)跨日全天 = 「2026/07/08 – 2026/07/09」(連接字是英文的「–」),沒有中文;
 *         FN-RANGE-TIMED    同一天有時段(+ 24 小時 formatOptions)= 以 2026/07/15 開頭、日期只寫一次(同一天合併)、含 10:30 與 11:30,沒有中文;
 *         FN-RANGE-CROSS    跨日有時段 = 兩端各寫日期段(2026/07/15、2026/07/17)、含 20:00 與 02:00,沒有中文;
 *         FN-RANGE-EDIT     DatePicker.Range 編輯(兩顆端點鈕)= 2026/07/08 與 2026/07/09,沒有中文;
 *         FN-SINGLE         單日 DatePicker showTime(en-US + format)觸發欄位的字 = 以 2026/07/15 開頭、含 2:30,沒有中文;
 *         DEF-ZH / DEF-EN / DEF-CAL  不傳 format = 現況完全不變:DatePicker.Range 預設語系「2026/07/08至2026/07/09」、en-US「07/08/2026 – 07/09/2026」、
 *                      Calendar 議程沒傳 eventDateFormat 時 en-US「07/15/2026, 20:00 – 07/17/2026, 02:00」;
 *         CAL-WIRE     Calendar 把 eventDateFormat.format 交給事件詳情浮層、詳情的 DatePicker.Range 平常與編輯中都帶 `format`
 *                      (浮層要點開才畫,SSR 量不到;詳情平常那一段的字另由瀏覽器閘 calendar-month-invariant DF2 實量);
 *         GRID-EN / GRID-DEFAULT  DateGrid 讀屏名稱裡的日期跟 `locale`(研究 158 第 5 節):傳 date-fns enUS → 日期鈕名稱「Wednesday, July 15, 2026」、
 *                      沒有「2026年」;不傳 locale → 照舊「2026年7月15日 星期三」。
 *         GRID-TEXT-DEFAULT / GRID-TEXT-EN / GRID-TEXT-DE  DateGrid 看得見的字(月份標題、星期列)跟語系字串(2026-12-04 BL-182 前置;
 *                      date-picker.spec.md「預設語系 zh-TW」):不傳 →「2026年7月」「日 一 二 三 四 五 六」;"en-US" → react-day-picker 內建英文
 *                      「July 2026」「Su Mo Tu We Th Fr Sa」(與修前相同);"de-DE" →「Juli 2026」、週一起「M D M D F S S」。
 *         EP-VALUE / EP-EMPTY / EP-I18N  DatePicker.Range 端點鈕的讀屏名稱(date-picker.spec.md「A11y 預設」,2026-12-01 bug 修正:修前 aria-label
 *                      一律是端點名,蓋掉鈕上的日期):有值 = 端點名 + 鈕上那串值(預設「開始日期，2026/07/08」「結束日期，2026/07/09」;2026-12-01 BL-128 起端點名中文預設)、
 *                      沒值 = 端點名(「開始日期」「結束日期」)、I18nProvider `date-picker.rangeEndpointValue` 給函式 → 名稱照它接。
 *         GRID-LANG    DateGrid 根節點的 lang = 實際用的語系(不傳 = zh-TW、字串照字串、date-fns 物件照它的 code),使用端傳 lang 勝過(date-grid.spec.md「Locale」;
 *                      修前字串語系不交給 react-day-picker,它自己填 en-US → 中文日期用英文語音念);
 *         RANGE-EMPTY / RANGE-HALF  DatePicker.Range 唯讀 / 停用:兩端都空 = 只有一個「-」(唯讀 text-foreground、停用 text-fg-disabled)、沒有提示字與箭頭
 *                      (field-controls.spec.md「null / undefined 值」);只空一端 = 有值那端的日期 + 箭頭 + 空的那端一個「-」(同一節;2026-12-22 前空的那端畫提示字)。
 *   對照組(每一趟都跑,量具有眼睛): 同一條「沒有中文」判定套在 2026-12-01 前的寫法(不傳 format、只借 zh-TW 語系)的跨日全天
 *         (DatePicker.Range locale zh-TW + 兩位數年月日,= Calendar 詳情 Team offsite 那一格)上必須判「有中文」(「至」)—— 判不出來 = 儀器失效。
 *   紅: 任一格不符 → 逐格點名 exit 1。`--selftest` 在 DS 原始碼上各造一個根因突變(含修前寫法:合併顯示不理 format、單日 / 端點不理 format、
 *       議程不理 format、連接字寫死「至」、同一天也兩端各寫、預設路徑也走函式、詳情沒接、DateGrid 讀屏寫死 zh-TW / 預設改英文、
 *       DateGrid 看得見的字不跟語系字串 / 英文也改走 Intl、
 *       端點鈕名稱改回只用端點名、端點名接字不讀 I18nProvider、
 *       DateGrid 根不寫 lang / 寫死蓋過使用端、區間兩端都空照畫提示字 / 只空一端也畫「-」),
 *       每個突變必須**剛好**紅它負責的那幾格,而且每一條契約格都被某個突變弄紅過。
 *   綠: 現行原始碼每格都量到且符合。打包 / 執行失敗、任一場景渲染出空字串、議程裡找不到那一列的時間字、對照組判不出中文、突變錨點對不到
 *       = 儀器失效(INSTRUMENT-FAIL,exit 2),不讀成通過。
 *   註: 量法 = esbuild 把 DS **原始碼**打包成 node CJS(lib/ds-source-harness.mjs bundleDsHarness,同一份突變外掛),react-dom/server 靜態渲染
 *       (同 i18n-labels-override-invariant.mjs 的 SSR 那一半);不需要 storybook 建置與瀏覽器,時區固定 Asia/Taipei,重複跑結果相同。
 *       Calendar 的事件詳情浮層(Radix Portal)SSR 畫不出來 → 詳情那一段用 CAL-WIRE 接線格 + 瀏覽器閘 DF2(CI)兩層。
 *
 * 用法:
 *   node scripts/tools/date-segment-format-invariant.mjs              判定(現行原始碼)
 *   node scripts/tools/date-segment-format-invariant.mjs --selftest   對照組(全部單一根因突變;基準 = 一趟完整判定)
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { INSTRUMENT_FAIL_MARKER } from '../lib/launch-browser.mjs'
import { InstrumentError, REPO_ROOT, bundleDsHarness, dsSourceDir, mutantFor, replaceOnce, resolveSourceRoot } from '../lib/ds-source-harness.mjs'
import { isDirectRun } from '../lib/direct-run.mjs'

const SOURCE_ROOT = resolveSourceRoot()
const RANGE_FORMAT = 'components/DatePicker/range-format.ts'
const DATE_PICKER = 'components/DatePicker/date-picker.tsx'
const CALENDAR = 'components/Calendar/calendar.tsx'
const CALENDAR_DETAIL = 'components/Calendar/calendar-event-detail.tsx'
const DATE_GRID = 'components/DateGrid/date-grid.tsx'

/** 中文:漢字 + CJK 標點(「至」「。」「」」)+ 全形字(「,」)。量的是「畫面上有沒有中文」,不是只認「至」 */
const CJK = /[\p{Script=Han}　-〿＀-￯]/u

const PROBE = `
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { enUS } from 'date-fns/locale/en-US'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Calendar } from '@/design-system/components/Calendar/calendar'
import { timeOnlyRangeTextOf, timeRangeTextOf } from '@/design-system/components/Calendar/calendar-formatters'
import { DatePicker } from '@/design-system/components/DatePicker/date-picker'
import { DateGrid } from '@/design-system/components/DateGrid/date-grid'
import { I18nProvider } from '@/design-system/lib/i18n/i18n-context'

// 平台的日期段寫法(同 calendar.stories.tsx「英文介面、平台統一日期寫法」):年 / 兩位數月 / 兩位數日
const platformDate = (d: Date) => d.getFullYear() + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getDate()).padStart(2, '0')
const H23: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }
const YMD: Intl.DateTimeFormatOptions = { year: 'numeric', month: '2-digit', day: '2-digit' }
const REF = new Date(2026, 6, 14)
// 議程:起訖不在同一天的有時段事件(滿 24 小時 7/15 20:00 → 7/17 02:00;過夜 7/18 22:00 → 7/19 01:00)用日期段寫法(calendar-views.spec.md「議程」D17)
const EVENTS = [{ id: 'mig', title: 'Data center migration', start: '2026-07-15T20:00', end: '2026-07-17T02:00', color: 'blue' as const },
  { id: 'night', title: 'Data center migration', start: '2026-07-18T22:00', end: '2026-07-19T01:00', color: 'blue' as const }]
const agenda = (extra: Record<string, unknown>) => (
  <Calendar views={['agenda']} defaultView="agenda" defaultReferenceDate={REF} today={REF} events={EVENTS} locale="en-US" eventTimeFormat={H23} {...extra} />
)
// 週檢視的過夜事件:看得見的只寫時刻、讀屏名稱兩端帶日期(calendar-views.spec.md「過夜事件」)
// 週四 22:00 → 週五 00:30(隔天那一塊只寫一行)、週三 22:00 → 24:00(結束剛好是午夜)
const NIGHTS = [...EVENTS,
  { id: 'half', title: 'Data center migration', start: '2026-07-16T22:00', end: '2026-07-17T00:30', color: 'blue' as const },
  { id: 'midnight', title: 'Data center migration', start: '2026-07-15T22:00', end: '2026-07-16T00:00', color: 'blue' as const }]
// 「+N」的時段(伺服器端渲染量不到欄寬、不會收成「+N」,所以直接問同一支函式):23:00–24:00、整天 0:00–24:00
const zhTime = new Intl.DateTimeFormat('zh-TW', { hour: 'numeric', minute: '2-digit' })
const moreRange = timeOnlyRangeTextOf(zhTime, timeRangeTextOf(zhTime))
const MORE = [moreRange(new Date(2026, 6, 14, 23), new Date(2026, 6, 15)), moreRange(new Date(2026, 6, 14), new Date(2026, 6, 15))].join('|')
const week = (extra: Record<string, unknown>) => (
  <Calendar views={['week']} defaultView="week" defaultReferenceDate={REF} today={REF} events={NIGHTS} {...extra} />
)
const ALLDAY: [string, string] = ['2026-07-08', '2026-07-09']
const SCENES: Record<string, React.ReactElement> = {
  'cal-fn': agenda({ eventDateFormat: { locale: 'en-US', format: platformDate } }),
  'cal-default': agenda({}),
  'week-zh': week({ locale: 'zh-TW' }),
  'more-range': <p>{MORE}</p>,
  'week-en': week({ locale: 'en-US', eventDateFormat: { locale: 'en-US', format: platformDate } }),
  'week-ja': week({ locale: 'ja-JP' }),
  'range-fn-allday': <DatePicker.Range mode="view" formatRange value={ALLDAY} locale="en-US" format={platformDate} />,
  'range-fn-timed': <DatePicker.Range mode="view" formatRange showTime value={['2026-07-15T10:30:00', '2026-07-15T11:30:00']} locale="en-US" formatOptions={H23} format={platformDate} />,
  'range-fn-cross': <DatePicker.Range mode="view" formatRange showTime value={['2026-07-15T20:00:00', '2026-07-17T02:00:00']} locale="en-US" formatOptions={H23} format={platformDate} />,
  'range-fn-edit': <DatePicker.Range value={ALLDAY} locale="en-US" format={platformDate} aria-label="Trip dates" />,
  // 端點鈕的讀屏名稱:有值 / 沒值 / I18nProvider 換接字(預設語系、預設端點名)
  'ep-value': <DatePicker.Range value={ALLDAY} aria-label="Trip dates" />,
  'ep-empty': <DatePicker.Range value={[null, null]} aria-label="Trip dates" />,
  'ep-i18n': <I18nProvider labels={{ 'date-picker': { rangeEndpointValue: (endpoint: string, value: string) => endpoint + ': ' + value } }}><DatePicker.Range value={ALLDAY} aria-label="Trip dates" /></I18nProvider>,
  'single-fn': <DatePicker showTime value="2026-07-15T14:30:00" locale="en-US" format={platformDate} aria-label="Due" />,
  'range-borrow': <DatePicker.Range mode="view" formatRange value={ALLDAY} locale="zh-TW" formatOptions={YMD} />,
  'range-default-zh': <DatePicker.Range mode="view" formatRange value={ALLDAY} />,
  'range-default-en': <DatePicker.Range mode="view" formatRange value={ALLDAY} locale="en-US" />,
  'grid-en': <DateGrid mode="single" locale={enUS} month={new Date(2026, 6, 1)} today={new Date(2026, 6, 15)} onSelect={() => {}} />,
  'grid-default': <DateGrid mode="single" month={new Date(2026, 6, 1)} today={new Date(2026, 6, 15)} onSelect={() => {}} />,
  'grid-en-string': <DateGrid mode="single" locale="en-US" month={new Date(2026, 6, 1)} today={new Date(2026, 6, 15)} onSelect={() => {}} />,
  'grid-de': <DateGrid mode="single" locale="de-DE" month={new Date(2026, 6, 1)} today={new Date(2026, 6, 15)} onSelect={() => {}} />,
  'grid-lang-prop': <DateGrid mode="single" lang="ja" month={new Date(2026, 6, 1)} today={new Date(2026, 6, 15)} onSelect={() => {}} />,
  'range-empty-readonly': <DatePicker.Range mode="readonly" value={[null, null]} aria-label="Trip dates" />,
  'range-empty-disabled': <DatePicker.Range mode="disabled" value={[null, null]} aria-label="Trip dates" />,
  'range-half-readonly': <DatePicker.Range mode="readonly" value={['2026-07-08', null]} aria-label="Trip dates" />,
}
const out: Record<string, string> = {}
for (const [name, el] of Object.entries(SCENES)) {
  try { out[name] = renderToStaticMarkup(<TooltipProvider>{el}</TooltipProvider>) } catch (e) { out[name] = '<i>RENDER-THREW ' + String((e as Error)?.message ?? e) + '</i>' }
}
process.stdout.write(JSON.stringify(out))
`

const decode = (s) => s.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
/** 畫面上的字(標籤拿掉、窄空白 / 不換行空白一律當一般空白、收成一格) */
const text = (html) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/[\s   ]+/gu, ' ').trim()
/** 某個屬性的所有值(已解碼) */
const attrs = (html, name) => [...html.matchAll(new RegExp(`\\s${name}="([^"]*)"`, 'g'))].map((m) => decode(m[1]))
/** 議程那一列的讀屏名稱去掉標題與最後的「第幾天」(`labels` 的字,不是日期格式):事件外層(data-calendar-event-id 那個標籤)的 aria-label —— 完整起訖只寫在這裡(看得見的第二行只寫這一天的時間) */
function agendaRange(html, id) {
  const tag = html.match(new RegExp(`<(?:button|div)[^>]*data-calendar-event-id="${id}"[^>]*>`))?.[0]
  const name = tag?.match(/aria-label="([^"]*)"/)?.[1]
  return name ? text(name).replace(/^Data center migration，/u, '').replace(/ · 第 \d+ 天，共 \d+ 天$/u, '') : null
}
/** 議程那一列看得見的時間字:事件外層(data-calendar-event-id)之後第一個 data-calendar-time 的字 */
function agendaTime(html, id) {
  const at = html.indexOf(`data-calendar-event-id="${id}"`)
  if (at === -1) return null
  const m = html.slice(at).match(/data-calendar-time=""[^>]*>([^<]*)</)
  return m ? text(m[1]) : null
}
/** 週檢視同一筆事件每一天那一塊看得見的時間字(照天的先後) */
function weekTimes(html, id) {
  return html.split(`data-calendar-event-id="${id}"`).slice(1).map((piece) => {
    const tag = piece.match(/data-calendar-covers="([^"]*)"/)?.[1]
    const time = piece.match(/data-calendar-time=""[^>]*>([^<]*)</)?.[1]
    return [tag ?? '', time === undefined ? null : text(time)]
  }).sort(([a], [b]) => a.localeCompare(b)).map(([, time]) => time)
}
const count = (s, sub) => s.split(sub).length - 1
/** DatePicker.Range 端點鈕(data-range-end="start" / "end")的 aria-label;找不到 = null */
function endpointLabel(html, end) {
  const tag = html.match(new RegExp(`<button[^>]*data-range-end="${end}"[^>]*>`))?.[0]
  const m = tag?.match(/\saria-label="([^"]*)"/)
  return m ? decode(m[1]) : null
}
const noCjk = (s) => typeof s === 'string' && !CJK.test(s)
/** DateGrid 看得見的字:月份標題(react-day-picker caption label,role="status")與星期列(thead 的 th scope="col")—— 2026-12-04 BL-182 前置 */
function gridText(html) {
  const caption = html.match(/role="status"[^>]*>([^<]*)</)?.[1]
  const weekdays = [...html.matchAll(/<th[^>]*scope="col"[^>]*>([^<]*)<\/th>/g)].map((m) => decode(m[1]).trim())
  return { caption: caption === undefined ? null : decode(caption).trim(), weekdays: weekdays.join(' ') }
}

/** DateGrid 根節點(整段 HTML 的第一個標籤)的 lang */
const rootLang = (html) => html.match(/^<[^>]*?\slang="([^"]*)"/)?.[1] ?? null
/** 唯讀 / 停用的區間欄位:畫面上的字、空值符號那一格的 class、有沒有箭頭(lucide 的 arrow-right) */
const rangeStatic = (html) => ({ text: text(html), emptyClass: html.match(/<span class="([^"]*)">-<\/span>/)?.[1] ?? null, arrow: /lucide-arrow-right/.test(html) })

/** 契約格:id → (量到的東西, 原始碼) → 通過與否。判定只有這一份(基準與每個突變共用,M37) */
const ROWS = [
  ['CAL-SEEN', 'Calendar 議程滿 24 小時那一列看得見的時間:第一天只寫開始時間、沒有日期',
    (o) => typeof o.calSeen === 'string' && o.calSeen.includes('20:00') && !/2026|02:00/u.test(o.calSeen)],
  ['FN-CAL', 'Calendar 議程(en-US + eventDateFormat.format)滿 24 小時那一列的讀屏名稱:2026/07/15 開頭、含 2026/07/17 / 20:00 / 02:00、沒有中文',
    (o) => noCjk(o.calFn) && o.calFn.startsWith('2026/07/15') && o.calFn.includes('2026/07/17') && o.calFn.includes('20:00') && o.calFn.includes('02:00')],
  ['FN-CAL-NIGHT', 'Calendar 議程不滿 24 小時但過夜那一列的讀屏名稱:兩端都寫日期段與時刻(2026/07/18 22:00、2026/07/19 01:00),與滿 24 小時的同一份寫法',
    (o) => noCjk(o.calNight) && /^2026\/07\/18\D+22:00.*2026\/07\/19\D+01:00$/u.test(o.calNight)],
  ['WEEK-NIGHT', '週檢視過夜事件看得見的時間:只寫兩個時刻、沒有日期,連接字照語系(zh-TW「下午10:00至上午1:00」、en-US「10:00 PM – 1:00 AM」、ja-JP「22時00分～1時00分」)',
    (o) => o.weekZh === '下午10:00至上午1:00' && o.weekEn === '10:00 PM – 1:00 AM' && o.weekJa === '22時00分～1時00分'],
  ['WEEK-NEXT-DAY', '週檢視過夜事件兩天的那兩塊:開始那天寫起訖;隔天不到 1 小時、只寫一行,寫幾點結束(「至 上午12:30」),不是昨晚的開始時間',
    (o) => JSON.stringify(o.weekHalf) === JSON.stringify(['下午10:00至上午12:30', '至 上午12:30'])],
  ['WEEK-MIDNIGHT', '結束剛好 24:00 的事件只寫時刻「下午10:00至上午12:00」;「+N」的時段用的同一支函式:23:00–24:00、整天 0:00–24:00 也只寫時刻、連接字相同',
    (o) => JSON.stringify(o.weekMidnight) === JSON.stringify(['下午10:00至上午12:00']) && o.weekMore === '下午11:00至上午12:00|上午12:00至上午12:00'],
  ['WEEK-NIGHT-NAME', '週檢視過夜事件的讀屏名稱:兩端都寫日期段與時刻,跟議程同一份(eventDateFormat.format 有傳就一起換)',
    (o) => noCjk(o.weekName) && /^2026\/07\/18\D+10:00 PM.*2026\/07\/19\D+1:00 AM$/u.test(o.weekName)],
  ['FN-RANGE-ALLDAY', 'DatePicker.Range 檢視合併(en-US + format)跨日全天 =「2026/07/08 – 2026/07/09」、沒有中文',
    (o) => noCjk(o.rangeFnAllDay) && /^2026\/07\/08 ?– ?2026\/07\/09$/u.test(o.rangeFnAllDay)],
  ['FN-RANGE-TIMED', 'DatePicker.Range 檢視合併同一天有時段:2026/07/15 開頭、日期只寫一次、含 10:30 與 11:30、沒有中文',
    (o) => noCjk(o.rangeFnTimed) && o.rangeFnTimed.startsWith('2026/07/15') && count(o.rangeFnTimed, '2026/07/15') === 1 && o.rangeFnTimed.includes('10:30') && o.rangeFnTimed.includes('11:30')],
  ['FN-RANGE-CROSS', 'DatePicker.Range 檢視合併跨日有時段:兩端各寫日期段、含 20:00 與 02:00、沒有中文',
    (o) => noCjk(o.rangeFnCross) && o.rangeFnCross.startsWith('2026/07/15') && o.rangeFnCross.includes('2026/07/17') && o.rangeFnCross.includes('20:00') && o.rangeFnCross.includes('02:00')],
  ['FN-RANGE-EDIT', 'DatePicker.Range 編輯的兩顆端點鈕:2026/07/08 與 2026/07/09、沒有中文',
    (o) => noCjk(o.rangeFnEdit) && o.rangeFnEdit.includes('2026/07/08') && o.rangeFnEdit.includes('2026/07/09') && !/07\/08\/2026/u.test(o.rangeFnEdit)],
  ['FN-SINGLE', '單日 DatePicker showTime(en-US + format)觸發欄位:2026/07/15 開頭、含 2:30、沒有中文',
    (o) => noCjk(o.singleFn) && o.singleFn.startsWith('2026/07/15') && o.singleFn.includes('2:30')],
  ['DEF-ZH', '不傳 format、不傳 locale:DatePicker.Range 檢視合併照舊「2026/07/08至2026/07/09」',
    (o) => o.rangeDefaultZh === '2026/07/08至2026/07/09'],
  ['DEF-EN', '不傳 format、locale en-US:照舊「07/08/2026 – 07/09/2026」',
    (o) => /^07\/08\/2026 ?– ?07\/09\/2026$/u.test(o.rangeDefaultEn)],
  ['DEF-CAL', 'Calendar 沒傳 eventDateFormat:議程那一列的讀屏名稱照舊 en-US(07/15/2026 開頭)',
    (o) => typeof o.calDefault === 'string' && o.calDefault.startsWith('07/15/2026') && o.calDefault.includes('07/17/2026')],
  ['CAL-WIRE', 'Calendar 把 eventDateFormat.format 交給詳情浮層;詳情的 DatePicker.Range 平常與編輯中都帶 format',
    (o) => /\bdetailDateFormat = eventDateFormat\?\.format\b/.test(o.src.calendar) && /dateFormat=\{detailDateFormat\}/.test(o.src.calendar)
      && count(o.src.detail, 'format={dateFormat}') === 2 && /readFormat=\{readFormat\} dateFormat=\{dateFormat\}/.test(o.src.detail)],
  // 端點鈕的讀屏名稱(2026-12-01 bug 修正:修前 aria-label 一律是端點名,蓋掉鈕上的日期)
  ['EP-VALUE', 'DatePicker.Range 有值:端點鈕讀屏名稱 = 端點名 + 鈕上那串值(「開始日期，2026/07/08」「結束日期，2026/07/09」)',
    (o) => o.ep['ep-value'].start === '開始日期，2026/07/08' && o.ep['ep-value'].end === '結束日期，2026/07/09'],
  ['EP-EMPTY', 'DatePicker.Range 沒值:端點鈕讀屏名稱 = 端點名(「開始日期」「結束日期」)',
    (o) => o.ep['ep-empty'].start === '開始日期' && o.ep['ep-empty'].end === '結束日期'],
  ['EP-I18N', 'I18nProvider date-picker.rangeEndpointValue 給函式 → 端點鈕讀屏名稱照它接(「開始日期: 2026/07/08」)',
    (o) => o.ep['ep-i18n'].start === '開始日期: 2026/07/08' && o.ep['ep-i18n'].end === '結束日期: 2026/07/09'],
  ['GRID-EN', 'DateGrid locale = date-fns enUS:日期鈕讀屏名稱「Wednesday, July 15, 2026」、沒有「2026年」',
    (o) => o.gridEn.some((l) => l.includes('Wednesday, July 15, 2026')) && !o.gridEn.some((l) => l.includes('2026年'))],
  ['GRID-DEFAULT', 'DateGrid 不傳 locale:讀屏名稱照舊「2026年7月15日 星期三」',
    (o) => o.gridDefault.some((l) => l.includes('2026年7月15日 星期三'))],
  // 看得見的字跟語系字串(2026-12-04,BL-182 前置;date-picker.spec.md「預設語系 zh-TW」、date-grid.spec.md「Locale」):修前沒收到 date-fns 物件就是英文
  ['GRID-TEXT-DEFAULT', 'DateGrid 不傳 locale(= DatePicker 沒傳 locale 時交下來的):月份標題「2026年7月」、星期列「日 一 二 三 四 五 六」',
    (o) => o.gridTextDefault.caption === '2026年7月' && o.gridTextDefault.weekdays === '日 一 二 三 四 五 六'],
  ['GRID-TEXT-EN', 'DateGrid locale="en-US"(字串):照 react-day-picker 內建英文,月份標題「July 2026」、星期列「Su Mo Tu We Th Fr Sa」(與 2026-12-04 前相同)',
    (o) => o.gridTextEn.caption === 'July 2026' && o.gridTextEn.weekdays === 'Su Mo Tu We Th Fr Sa'],
  ['GRID-TEXT-DE', 'DateGrid locale="de-DE"(字串):月份標題「Juli 2026」、星期列照語系由週一起「M D M D F S S」',
    (o) => o.gridTextDe.caption === 'Juli 2026' && o.gridTextDe.weekdays === 'M D M D F S S'],
  ['GRID-LANG', 'DateGrid 根節點 lang = 實際用的語系:不傳 zh-TW、"en-US"、"de-DE"、date-fns enUS 的 en-US;使用端傳 lang="ja" 勝過',
    (o) => JSON.stringify(o.gridLang) === JSON.stringify(['zh-TW', 'en-US', 'de-DE', 'en-US', 'ja'])],
  ['RANGE-EMPTY', 'DatePicker.Range 唯讀 / 停用兩端都空:只有一個「-」(唯讀 text-foreground、停用 text-fg-disabled)、沒有箭頭',
    (o) => [[o.rangeEmptyReadonly, 'text-foreground'], [o.rangeEmptyDisabled, 'text-fg-disabled']].every(([r, color]) => r.text === '-' && r.emptyClass === color && !r.arrow)],
  ['RANGE-HALF', 'DatePicker.Range 唯讀只空一端:「2026/07/08」+ 箭頭 + 「-」、沒有提示字',
    (o) => o.rangeHalfReadonly.text === '2026/07/08 -' && o.rangeHalfReadonly.arrow],
]
const ROW_IDS = ROWS.map(([id]) => id)

/** 打包(可帶突變)→ node 執行 → 量到的東西;任何一步失敗 = 儀器失效 */
async function measure(mutate) {
  const code = await bundleDsHarness({ root: SOURCE_ROOT, harness: PROBE, harnessName: 'date-segment-format-probe.tsx', mutate, platform: 'node', format: 'cjs' })
  const dir = mkdtempSync(path.join(tmpdir(), 'date-segment-format-'))
  if (!dir || !existsSync(dir)) throw new InstrumentError('mkdtemp 失敗(回空)')
  const file = path.join(dir, 'probe.cjs')
  writeFileSync(file, code)
  const run = spawnSync(process.execPath, [file], { cwd: REPO_ROOT, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, env: { ...process.env, TZ: 'Asia/Taipei', NODE_PATH: path.join(REPO_ROOT, 'node_modules') } })
  if (run.status !== 0) throw new InstrumentError(`探針執行失敗:${String(run.stderr).split('\n').find((l) => l.trim()) ?? '(沒有輸出)'}`)
  let html
  try { html = JSON.parse(run.stdout.trim()) } catch { throw new InstrumentError('探針沒有輸出 JSON(儀器失效)') }
  for (const [name, h] of Object.entries(html)) if (!h || !text(h)) throw new InstrumentError(`場景 ${name} 渲染出空字串 —— 量具沒在看`)
  const thrown = Object.entries(html).filter(([, h]) => h.includes('RENDER-THREW')).map(([name, h]) => `${name}:${text(h)}`)
  if (thrown.length && !mutate) throw new InstrumentError(`現行原始碼渲染丟例外 —— ${thrown.join(' / ')}`)
  const calFn = agendaRange(html['cal-fn'], 'mig')
  const calDefault = agendaRange(html['cal-default'], 'mig')
  const calNight = agendaRange(html['cal-fn'], 'night')
  const calSeen = agendaTime(html['cal-fn'], 'mig')
  const [weekZh, weekEn, weekJa] = ['week-zh', 'week-en', 'week-ja'].map((name) => agendaTime(html[name], 'night'))
  const weekName = agendaRange(html['week-en'], 'night')
  const weekHalf = weekTimes(html['week-zh'], 'half'), weekMidnight = weekTimes(html['week-zh'], 'midnight')
  const weekMore = text(html['more-range'])
  if (!mutate && (weekHalf.length !== 2 || weekMidnight.length !== 1)) throw new InstrumentError(`週檢視的夾具不成立:過夜 ${weekHalf.length} 塊(要 2)、到午夜 ${weekMidnight.length} 塊(要 1)`)
  if (!mutate && [weekZh, weekEn, weekJa, weekName].includes(null)) throw new InstrumentError('週檢視裡找不到過夜事件的時間字或讀屏名稱 —— 量具沒在看')
  if (!mutate && (calFn === null || calDefault === null || calNight === null || calSeen === null)) throw new InstrumentError('議程裡找不到「Data center migration」那一列的讀屏名稱或時間字(data-calendar-time)—— 量具沒在看')
  const out = {
    calFn, calDefault, calNight, calSeen, weekZh, weekEn, weekJa, weekName, weekHalf, weekMidnight, weekMore,
    rangeFnAllDay: text(html['range-fn-allday']), rangeFnTimed: text(html['range-fn-timed']), rangeFnCross: text(html['range-fn-cross']),
    rangeFnEdit: text(html['range-fn-edit']), singleFn: text(html['single-fn']),
    rangeDefaultZh: text(html['range-default-zh']), rangeDefaultEn: text(html['range-default-en']),
    gridEn: attrs(html['grid-en'], 'aria-label'), gridDefault: attrs(html['grid-default'], 'aria-label'),
    gridTextDefault: gridText(html['grid-default']), gridTextEn: gridText(html['grid-en-string']), gridTextDe: gridText(html['grid-de']),
    gridLang: ['grid-default', 'grid-en-string', 'grid-de', 'grid-en', 'grid-lang-prop'].map((name) => rootLang(html[name])),
    rangeEmptyReadonly: rangeStatic(html['range-empty-readonly']), rangeEmptyDisabled: rangeStatic(html['range-empty-disabled']), rangeHalfReadonly: rangeStatic(html['range-half-readonly']),
    ep: Object.fromEntries(['ep-value', 'ep-empty', 'ep-i18n'].map((name) => [name, { start: endpointLabel(html[name], 'start'), end: endpointLabel(html[name], 'end') }])),
  }
  if (!mutate && Object.values(out.ep).some((e) => e.start === null || e.end === null)) throw new InstrumentError('DatePicker.Range 找不到端點鈕(data-range-end)或它沒有 aria-label —— 量具沒在看')
  // 對照組(每一趟):同一條「沒有中文」判定套在修前寫法(只借 zh-TW 語系、不傳 format)的跨日全天上必須判「有中文」(「至」)—— 判不出來 = 判定沒在看。
  // (只借 zh-TW 時「至」只出現在只有日期的區間;帶時間的跨日區間 zh-TW 也寫「 – 」,所以對照組量全天,同 BL-095 回報的 Team offsite)
  if (!mutate && noCjk(text(html['range-borrow']))) {
    throw new InstrumentError(`對照組(只借 zh-TW、不傳 format)判不出中文:DatePicker.Range「${text(html['range-borrow'])}」—— 「沒有中文」的判定沒在看`)
  }
  if (!mutate && (out.gridEn.length === 0 || out.gridDefault.length === 0)) throw new InstrumentError('DateGrid 沒有任何 aria-label —— 量具沒在看')
  if (!mutate && [out.gridTextDefault, out.gridTextEn, out.gridTextDe].some((g) => !g.caption || g.weekdays.split(' ').length !== 7)) {
    throw new InstrumentError(`DateGrid 量不到月份標題或 7 個星期(${JSON.stringify([out.gridTextDefault, out.gridTextEn, out.gridTextDe])})—— 量具沒在看`)
  }
  return out
}

/** 接線格讀的原始碼(突變也套在這裡:同一個 mutate 函式) */
function readSources(mutate) {
  const read = (rel) => {
    const abs = path.join(dsSourceDir(SOURCE_ROOT), rel)
    const src = readFileSync(abs, 'utf8')
    return mutate ? mutate(abs, src) : src
  }
  return { calendar: read(CALENDAR), detail: read(CALENDAR_DETAIL) }
}

const MUTANTS = [
  { id: 'range-merge-ignores-format', what: '合併顯示不理 format(= BL-095 前:只有 formatOptions + locale)', file: RANGE_FORMAT,
    expectRed: ['FN-RANGE-ALLDAY', 'FN-RANGE-TIMED', 'FN-RANGE-CROSS'],
    apply: (src) => replaceOnce(src, /\n {2}if \(input\.format\) return formatRangeWithDateSegment\(formatter, start, end, input\.format\)/, '') },
  { id: 'connector-hardcoded-zh', what: '跨日的連接字寫死「至」(不跟 locale)', file: RANGE_FORMAT,
    expectRed: ['FN-CAL', 'FN-CAL-NIGHT', 'WEEK-NIGHT-NAME', 'FN-RANGE-ALLDAY', 'FN-RANGE-CROSS'],
    apply: (src) => replaceOnce(src, /\$\{connector\.text\}/, '至') },  // 2026-12-02 連接字抽成 rangeConnectorSpan(回 { text, from, to })
  { id: 'same-day-written-twice', what: '同一天也兩端各寫日期段(不合併)', file: RANGE_FORMAT,
    expectRed: ['FN-RANGE-TIMED'],
    apply: (src) => replaceOnce(src, /if \(!parts\.some\(\(part\) => DATE_SEGMENT_PARTS\.has\(part\.type\) && part\.source !== 'shared'\)\) return replaceDateSegments\(parts, \(\) => format\(start\)\)/, '') },
  { id: 'default-path-uses-function', what: '沒傳 format 也走函式那條路(預設寫法被改)', file: RANGE_FORMAT,
    expectRed: ['DEF-ZH', 'DEF-EN'],
    apply: (src) => replaceOnce(src, /if \(input\.format\) return formatRangeWithDateSegment\(formatter, start, end, input\.format\)/,
      "return formatRangeWithDateSegment(formatter, start, end, input.format ?? ((d) => d.toISOString().slice(0, 10)))") },
  { id: 'date-only-ignores-format', what: '只有日期的值不理 format(formatDate)', file: DATE_PICKER,
    expectRed: ['FN-RANGE-EDIT'],
    apply: (src) => replaceOnce(src, /\n {2}if \(options\.format\) return options\.format\(date\)/, '') },
  { id: 'date-time-ignores-format', what: '帶時間的值不理 format(formatDateOrDateTime)', file: DATE_PICKER,
    expectRed: ['FN-SINGLE'],
    apply: (src) => replaceOnce(src, /if \(options\.format\) \{\n(\s+)const slotted/, 'if (false) {\n$1const slotted') },
  { id: 'agenda-ignores-format', what: 'Calendar 議程不理 eventDateFormat.format', file: CALENDAR,
    expectRed: ['FN-CAL', 'FN-CAL-NIGHT', 'WEEK-NIGHT-NAME'],
    apply: (src) => replaceOnce(src, /formatRangeText\(agendaDateTime, entry\.start, entry\.end, detailDateFormat\)/, 'formatRangeText(agendaDateTime, entry.start, entry.end)') },
  { id: 'agenda-overnight-time-range', what: 'Calendar 議程與週檢視過夜事件的讀屏名稱走回時間區間的寫法', file: CALENDAR,
    expectRed: ['FN-CAL-NIGHT', 'WEEK-NIGHT-NAME'],
    apply: (src) => replaceOnce(src, /entry\.kind === 'timed' && isSameDay\(entry\.start, entry\.end\)/, "entry.kind === 'timed'") },
  { id: 'agenda-seen-full-range', what: 'Calendar 議程看得見的那一行寫回完整起訖', file: CALENDAR,
    expectRed: ['CAL-SEEN'],
    apply: (src) => replaceOnce(src, /labels\.agendaFrom\(eventFormatters\.time\.format\(entry\.start\)\)/, 'range') },
  { id: 'week-overnight-full-dates', what: '週檢視過夜事件的時間寫回兩個完整日期', file: CALENDAR,
    expectRed: ['WEEK-NIGHT', 'WEEK-NEXT-DAY', 'WEEK-MIDNIGHT'],
    apply: (src) => replaceOnce(src, /timeRangeText=\{timeOnlyRangeText\}/, 'timeRangeText={timeRangeText}') },
  { id: 'week-midnight-joiner', what: '兩端時刻一樣時連接字不照語系(寫死「 – 」)', file: 'components/Calendar/calendar-formatters.ts',
    expectRed: ['WEEK-MIDNIGHT'],
    apply: (src) => replaceOnce(src, /connector\?\.text \?\? joiner/, "connector?.text ?? ' – '") },
  { id: 'week-next-day-start', what: '週檢視過夜事件隔天那一塊寫回昨晚的開始時間', file: 'components/Calendar/calendar-time-grid.tsx',
    expectRed: ['WEEK-NEXT-DAY'],
    apply: (src) => replaceOnce(src, /isSameDay\(piece\.entry\.start, day\) \? /, 'true ? ') },
  { id: 'week-overnight-name-time-only', what: '週檢視過夜事件的讀屏名稱也只剩時刻', file: CALENDAR,
    expectRed: ['WEEK-NIGHT-NAME'],
    apply: (src) => replaceOnce(src, /fullRangeText=\{fullRangeText\}/, 'fullRangeText={(entry) => timeOnlyRangeText(entry.start, entry.end)}') },
  { id: 'detail-not-wired', what: 'Calendar 沒把 format 交給詳情浮層', file: CALENDAR,
    expectRed: ['CAL-WIRE'],
    apply: (src) => replaceOnce(src, /\n\s+dateFormat=\{detailDateFormat\}/, '') },
  { id: 'detail-edit-not-wired', what: '詳情編輯中的 DatePicker.Range 沒帶 format(看和改兩種寫法)', file: CALENDAR_DETAIL,
    expectRed: ['CAL-WIRE'],
    apply: (src) => replaceOnce(src, /\n\s+format=\{dateFormat\}\n/, '\n') },
  { id: 'grid-sr-hardcoded-zh', what: 'DateGrid 讀屏日期寫死 zh-TW(= 2026-12-01 前)', file: DATE_GRID,
    expectRed: ['GRID-EN'],
    apply: (src) => replaceOnce(src, /srDateFormattersFor\(localeCode\)/, "srDateFormattersFor('zh-TW')") },
  { id: 'grid-default-en', what: 'DateGrid 不傳 locale 時的預設語系改成英文(讀屏日期與看得見的字一起變英文)', file: DATE_GRID,
    expectRed: ['GRID-DEFAULT', 'GRID-TEXT-DEFAULT', 'GRID-LANG'],
    apply: (src) => replaceOnce(src, /\? locale : locale\?\.code\) \?\? DEFAULT_DATE_LOCALE/, "? locale : locale?.code) ?? 'en-US'") },
  { id: 'grid-text-ignores-string', what: 'DateGrid 看得見的字不跟語系字串(= 2026-12-04 前:沒收到 date-fns 物件就是 react-day-picker 內建英文)', file: DATE_GRID,
    expectRed: ['GRID-TEXT-DEFAULT', 'GRID-TEXT-DE'],
    apply: (src) => replaceOnce(src, /\n(\s*)formatters=\{formatters\}\n/, '\n') },
  { id: 'grid-text-overrides-en', what: 'DateGrid 英文也改走 Intl(星期列從「Su Mo」變「S M」—— 沒人要求的畫面變化)', file: DATE_GRID,
    expectRed: ['GRID-TEXT-EN'],
    apply: (src) => replaceOnce(src, /if \(language && language !== 'en'\) \{/, 'if (language) {') },
  { id: 'grid-lang-missing', what: 'DateGrid 根不寫 lang(= 2026-12-22 前:react-day-picker 填 en-US)', file: DATE_GRID,
    expectRed: ['GRID-LANG'],
    apply: (src) => replaceOnce(src, /\n\s*lang=\{props\.lang \?\? localeCode\}/, '') },
  { id: 'range-empty-placeholder', what: 'DatePicker.Range 唯讀 / 停用兩端都空仍畫「開始日期 → 結束日期」(= 2026-12-22 前)', file: DATE_PICKER,
    expectRed: ['RANGE-EMPTY'],
    apply: (src) => replaceOnce(src, /\{!twoEnds \? \(/, '{false ? (') },
  { id: 'range-half-dash', what: 'DatePicker.Range 只空一端也整欄畫「-」(蓋掉有值的那一端)', file: DATE_PICKER,
    expectRed: ['RANGE-HALF'],
    apply: (src) => replaceOnce(src, /\{!twoEnds \? \(/, '{!startIso || !endIso ? (') },
  { id: 'range-half-placeholder', what: 'DatePicker.Range 唯讀只空一端,空的那端畫提示字「結束日期」(= 2026-12-22 前)', file: DATE_PICKER,
    expectRed: ['RANGE-HALF'],
    apply: (src) => replaceOnce(src, /(<span className=\{cn\(RANGE_END_TEXT_CLASS, !endIso [^\n]*>\{endIso \? endText : )endEmpty\}/, '$1resolvedPlaceholder[1]}') },
  { id: 'endpoint-name-only', what: 'DatePicker.Range 端點鈕讀屏名稱改回只用端點名(= 2026-12-01 前:aria-label 蓋掉已選的值)', file: DATE_PICKER,
    expectRed: ['EP-VALUE', 'EP-I18N'],
    apply: (src) => replaceOnce(src, /aria-label=\{iso \? labels\.rangeEndpointValue\(name, text\) : name\}/, 'aria-label={name}') },
  { id: 'endpoint-empty-still-joined', what: 'DatePicker.Range 沒值時也接值(讀屏念兩次端點名「開始日期，開始日期」)', file: DATE_PICKER,
    expectRed: ['EP-EMPTY'],
    apply: (src) => replaceOnce(src, /iso \? (labels\.rangeEndpointValue\(name, text\)) : name/, '$1') },
  { id: 'endpoint-joiner-no-i18n', what: '端點名接值的寫法不讀 I18nProvider(只用 DS 預設)', file: DATE_PICKER,
    expectRed: ['EP-I18N'],
    apply: (src) => replaceOnce(src, /labels\.rangeEndpointValue\(name/, 'DEFAULT_DATE_RANGE_LABELS.rangeEndpointValue(name') },
  { id: 'calendar-default-path-changed', what: 'Calendar 議程沒傳 eventDateFormat 也套平台寫法(預設被改)', file: CALENDAR,
    expectRed: ['DEF-CAL'],
    apply: (src) => replaceOnce(src, /formatRangeText\(agendaDateTime, entry\.start, entry\.end, detailDateFormat\)/,
      "formatRangeText(agendaDateTime, entry.start, entry.end, detailDateFormat ?? ((d: Date) => d.getFullYear() + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getDate()).padStart(2, '0')))") },
]

function judge(out) {
  return ROWS.map(([id, title, fn]) => {
    let pass = false
    try { pass = !!fn(out) } catch { pass = false }
    return { id, title, pass }
  })
}

async function runOnce(mutant) {
  const mutate = mutant ? mutantFor(SOURCE_ROOT, mutant.file, mutant.apply) : undefined
  const out = await measure(mutate)
  out.src = readSources(mutate)
  mutate?.assertApplied?.()
  return { rows: judge(out), out }
}

async function main() {
  const SELFTEST = process.argv.includes('--selftest')
  const { rows: baseline, out } = await runOnce(null)
  const baseRed = baseline.filter((r) => !r.pass)
  if (!SELFTEST) {
    for (const r of baseline) console.log(`${r.pass ? '✅' : '❌'} ${r.id} ${r.title}`)
    if (baseRed.length) {
      console.error(`\n量到的字:${JSON.stringify({ ...out, src: undefined }, null, 1)}`)
      console.error(`\n✗ date-segment-format:${baseRed.length} 格不符(${baseRed.map((r) => r.id).join(' / ')})`)
      process.exit(1)
    }
    console.log(`\n✓ date-segment-format:${baseline.length} 格全符合 —— 英文介面 + 平台日期寫法函式時畫面沒有中文、日期段是函式寫的字、不傳時現況不變(對照組:只借 zh-TW 判得出「至」)`)
    return
  }
  const problems = []
  if (baseRed.length) problems.push(`基準(現行原始碼)就紅:${baseRed.map((r) => r.id).join(' / ')}`)
  const covered = new Set()
  for (const m of MUTANTS) {
    const { rows } = await runOnce(m)
    const red = rows.filter((r) => !r.pass).map((r) => r.id).sort()
    const want = [...m.expectRed].sort()
    red.forEach((id) => covered.add(id))
    const ok = JSON.stringify(red) === JSON.stringify(want)
    console.log(`${ok ? '✅' : '❌'} 突變 ${m.id}(${m.what}):紅 ${red.join(' / ') || '(無)'}`)
    if (!ok) problems.push(`突變 ${m.id} 應剛好紅 ${want.join(' / ')},實際紅 ${red.join(' / ') || '(無)'}`)
  }
  const phantom = [...new Set(MUTANTS.flatMap((m) => m.expectRed))].filter((id) => !ROW_IDS.includes(id))
  if (phantom.length) problems.push(`突變的 expectRed 寫了不是契約格的 ${phantom.join(' / ')}`)
  const uncovered = ROW_IDS.filter((id) => !covered.has(id))
  if (uncovered.length) problems.push(`契約格 ${uncovered.join(' / ')} 沒被任何突變弄紅過 —— 它的綠燈是零證據`)
  if (problems.length) { console.error(`\n✗ selftest:\n  ${problems.join('\n  ')}`); process.exit(1) }
  console.log(`\n✓ selftest:${MUTANTS.length} 個根因突變各自剛好紅了該紅的格(契約 ${ROW_IDS.length} 格全被覆蓋)—— 量具會紅`)
}

const isMain = isDirectRun(import.meta.url)
if (isMain) {
  main().catch((error) => {
    if (error instanceof InstrumentError) { console.error(`${INSTRUMENT_FAIL_MARKER} date-segment-format:${error.message}`); process.exit(2) }
    console.error(error)
    process.exit(1)
  })
}
