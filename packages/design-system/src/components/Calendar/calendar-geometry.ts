/**
 * @internal — Calendar 月檢視的幾何常數:唯一住處(calendar.spec.md「間距」【SPACING(定)】)。
 *
 * 不進任何出口(元件資料夾的 index 只轉出口 .tsx;root barrel 不收元件資料夾的 .ts),只給 Calendar 自己讀。
 *
 * ── 消費的 SSOT ──
 * - components: [Tag(列高 = Tag md 盒高;與 tag.tsx `TAG_HEIGHT_PX.md` 同值,scripts/gates/static/calendar-geometry-invariant.mjs 鎖)]
 * - tokens: [--tag-height-md(CSS 側的同一個列高;它與 TAG_HEIGHT_PX 相等由 scripts/tools/token-twin-invariant.mjs 鎖)]
 * - utilities: [border-b(格線 = Tailwind `border` 預設寬 1px,算進格最小高)]
 * - spec refs: calendar.spec.md「間距」表、tag.spec.md「尺寸」(:196-200 Tag px / Text px 4)、
 *   item-anatomy.spec.md「對照表」(有底色 + 圓角 + 內縮的 standalone pill,清單 gap ≥ 4)、
 *   calendar.spec.md「Cell 規則」週數欄寬【WEEKNUM-BOX(定)】、「窄寬度」門檻【Q8(定);值為 AI 推導】
 *
 * ── 為什麼是元件自己的值、不開 token ──
 * token-system.spec.md 判斷流程第 0 題:只有 Calendar 讀、不隨密度切換 → 元件自己的值,不開全系統的名字【AI 推導】。
 * 寫成**元件內變數**(只在 Calendar 根節點的 style 上設值、只有 Calendar 自己讀;不在 :root 宣告、不登記分類表),
 * 先例 Sidebar 的 `--sidebar-rail-icon-slot`(token-system.spec.md「命名」)。class 一律寫 `p-[var(--calendar-gap)]` 這種形式,
 * 格內不寫死數字(calendar.spec.md「禁止事項」;閘 scripts/gates/static/calendar-geometry-invariant.mjs)。
 * 代價:Tag 的「Tag px」哪天改了,這裡的 4 不會自動跟 —— 4 在這裡是「格內所有空隙」,不是 Tag 的內距本身;依據寫在下方註解。
 *
 * JS 與 CSS 同源(M17):列數算式(calendar.spec.md「每格筆數」k,`calendarRowsThatFit`,含格線 `CALENDAR_GRID_LINE_PX`)讀這裡的數字,
 * 畫面讀 `CALENDAR_GEOMETRY_STYLE` 設出去的變數;跨日長條的寬(`calendarPieceWidth`)讀同一批變數。
 */
import type * as React from 'react'

/**
 * 列高單位:日期框、事件列、「+N」列、星期列內容的高 = Tag md 盒高(24)。CSS 側用 `h-[var(--tag-height-md)]` 讀 `--tag-height-md`。
 * 寫成同值常數、不 import tag.tsx 的 `TAG_HEIGHT_PX`:tag.tsx 頂層有 cva(...) 等打包器搖不掉的呼叫,import 一個數字會把整個 Tag 模組
 *(含 ItemInlineActionButton)帶進 Calendar 的包 —— 2026-11-25 實測 gzip 含相依 46.5 → 54.3 kB(+7.8)。
 * 兩邊相等由 scripts/gates/static/calendar-geometry-invariant.mjs 從 tag.tsx 讀 `TAG_HEIGHT_PX.md` 逐值鎖住(同 token-twin-invariant 的雙生常數做法):
 * Tag md 盒高改了、這裡沒跟,閘就紅。
 */
export const CALENDAR_ROW_HEIGHT_PX = 24

/**
 * 格內所有空隙(4):列距、格子四邊內距、日期框到第一列、事件文字兩層內距的每一層。
 * 依據:tag.spec.md「尺寸」表 md 那一列的「Tag px」4、「Text px」4;item-anatomy.spec.md「對照表」standalone pill 清單 gap ≥ 4;
 * 也等於 Tag 與 Tag 之間 4(tag.spec.md「圓角與間距」)。格子內距與列距同值 → 格邊到事件列 = 事件列到事件列(四邊等距)。
 */
export const CALENDAR_GAP_PX = 4

/** 文字內距(8 = 4 + 4,Tag 的「Tag px」+「Text px」):比 24 寬的日期框(今天、1 號的「7月1日」)與「+N」列左右用。 */
export const CALENDAR_TEXT_INSET_PX = 2 * CALENDAR_GAP_PX

/**
 * 色條離方塊左 / 上 / 下的距離(2 = 空隙的一半)與色條寬(2)【BAR-2PX(定),user 2026-12-02;calendar.spec.md「事件的兩種長相」】:
 * 有底色的長相(來源色條)與只有色條的有時段列同一套 —— 色條佔 Tag 的「Tag px」那 4(離左 2 + 寬 2)、後接間隔 4(=「Text px」)
 * → 字左緣 = 2 + 2 + 4 = 文字內距 8,與沒有色條的長條同一條線;色條高 = 方塊高 − 上下各 2。
 * 色條的顏色在 categorical-color.ts `CAT_ACCENT`(只給顏色、不寫寬),圓角(`rounded-sm`,寬 2 時兩端半圓)在 calendar-event-piece.tsx。
 * 「離左 + 色條寬 + 間隔 = 文字內距」由 scripts/gates/static/calendar-geometry-invariant.mjs 核對。
 * 2026-12-02 前:有時段的色條寬 4、字高置中【BAR(定)】;有底色的來源色條寬 4、撐滿方塊高【CLICKUP-BAR 色條形狀】。
 */
export const CALENDAR_ACCENT_INSET_PX = CALENDAR_GAP_PX / 2
export const CALENDAR_ACCENT_WIDTH_PX = CALENDAR_GAP_PX / 2

/**
 * 格線(每格自己的底線)= 1:格子的 `border-b` 是 Tailwind `border` 的預設寬 1px(本元件的 class 不准寫數字型邊框寬,
 * scripts/gates/static/calendar-geometry-invariant.mjs 守,所以格線只可能是這個預設值)。
 * 格子是 border-box、底線畫在格高**裡面**:格高要把它算進去,內容才拿得到「上內距 + 日期框 + 列距 + 一列 + 下內距」的完整高度。
 * 2026-11-25 首版格最小高沒算它(60),內容只剩 59 —— 事件列被壓成 23、或不壓就吃掉 1px 下內距(三條規格只能同時成立兩條)。
 */
export const CALENDAR_GRID_LINE_PX = 1

/**
 * 格最小高 = 上內距 + 日期框 + 日期到第一列 + 一列 + 下內距 + 格線(4 + 24 + 4 + 24 + 4 + 1 = 61):
 * 至少看得到一列(或「+N」),而且那一列是完整的 24、下內距是完整的 4【AI 推導,calendar.spec.md「每一週等高」】。
 * 容器比「週數 × 格最小高」還矮時,週列在格陣的捲動區裡捲。
 * 最後一週沒有底線(根節點外框就是那一條):它在最小高時下方多 1px 空白,不會少。
 */
export const CALENDAR_CELL_MIN_HEIGHT_PX =
  CALENDAR_GAP_PX + CALENDAR_ROW_HEIGHT_PX + CALENDAR_GAP_PX + CALENDAR_ROW_HEIGHT_PX + CALENDAR_GAP_PX + CALENDAR_GRID_LINE_PX

/**
 * 窄寬度門檻:**欄寬**(一個日期格的外框寬,含它自己的右格線)≤ 這個值就是「窄」—— 星期縮一字(`Intl` `weekday: 'narrow'`)、
 * 1 號只顯示「1」(calendar.spec.md「窄寬度」【Q8(定)、總帳更正 #8】)。週檢視放不下「星期 + 日期框」時也縮(`calendarWeekdayMinPx`)。1 號與有時段的事件更早開始縮,見 `calendarMonthDayMinPx` 與下一個常數。
 * 值 60【AI 推導,實量後回報 user】:起點取 FullCalendar 的 micro 門檻(欄寬 ≤ 60 拿掉時間、星期縮一字、只顯示「+N」;
 * `dayMicroWidth = 60` 與 `cellIsMicro = measuredColWidth <= dayMicroWidth`,
 * <https://github.com/fullcalendar/fullcalendar/blob/main/packages/preact/src/daygrid/components/DayGridLayoutNormal.tsx#L78>)。
 * 2026-11-25 在 1280 × 900 實量現有範例的欄寬:展示 / 設計規格各則 178、設計原則三則 141.14、半寬的一則(現已不在)69.28 ——
 * 都沒有跨過,現有範例的畫面不變。只看欄寬、不看內容寬:欄是 `minmax(0, 1fr)`,縮內容不會讓欄寬變,旗標不會來回跳
 *(scripts/gates/browser/calendar-month-invariant.mjs 掃 20 個寬度量)。
 */
export const CALENDAR_NARROW_COLUMN_MAX_PX = 60

/**
 * 只留標題的門檻:有時段的事件,一段的寬(欄寬 × 橫跨幾欄;沒跨日 = 欄寬)≤ 這個值就不寫開始時間、只留標題(calendar.spec.md「窄寬度」)。
 * 134 怎麼算出來的見規格同一段「為什麼是 134」;2026-12-24 逐個欄寬實量:61–119 標題 0 字、120 起 1 字、135 起 2 字。
 * 時間字更長的語言再往上加,見 `calendarTitleOnlyMaxPx`。
 */
export const CALENDAR_TITLE_ONLY_COLUMN_MAX_PX = 134
/** 134 是照這一串時間字推的 */
const TITLE_ONLY_TIME_TEXT = '上午10:00' // i18n-dev-only: 只拿去量寬度當基準,不會畫出來也不會念出來
/** 它的寬(上方 68 − 間隔 4)。沒有中文字型的機器會把「上午」畫得更窄,那時照這個數字比 */
const TITLE_ONLY_TIME_PX = 64
/** 標題的刪節號留的寬(上方的 14) */
const TITLE_ONLY_ELLIPSIS_PX = 14

/**
 * 這一段寫不寫開始時間(calendar.spec.md「窄寬度」先留標題):月格與週 / 日的全天列同一支。`columnWidthPx` = 欄寬、`columns` = 橫跨幾欄;
 * `titleOnlyMaxPx` = `calendarTitleOnlyMaxPx`;
 * null = 還沒量到,或不看欄寬的地方(「+N」清單、議程)→ 照寫。時間格的方塊標題在前,放不放得下由那一行自己決定(calendar-event-piece.tsx)。
 */
export function calendarFitsTime(columnWidthPx: number | null, columns: number | null, titleOnlyMaxPx: number): boolean {
  if (columnWidthPx === null || columns === null) return true
  return columnWidthPx > CALENDAR_NARROW_COLUMN_MAX_PX && columnWidthPx * columns > titleOnlyMaxPx
}

/**
 * 工具列期間標題的下限預設值(`titleMinWidth` 不傳時;calendar.spec.md「工具列」標題條、action-bar.spec.md 第七節「搜尋框 / 標題」下限列)。
 * 160 是一般標題列的預設(action-bar.spec.md 同列);行事曆的標題短而且可預測,不共用那個值 —— user 2026-12-04 D13 原話(問句)
 * 「像這種月曆的標題都短短吧,且完全可以預測最長會是多寬，不可能共用常數吧？」(逐字見決策紀錄;交接資料夾 notes/b160/decisions-morning.md「2026-12-04 傍晚」)。
 * 行事曆自己的值 = 128(2026-12-05 AI 推導、user 採納,出處見 calendar.spec.md 同條;理由與標題字寬實量住 calendar.spec.md「工具列」標題條,這裡不重述),只住這一個常數。
 */
export const CALENDAR_TITLE_MIN_WIDTH_PX = 128

/**
 * 格子區的底(calendar.spec.md「外殼」長相與「貼邊 = 一定沒有框」):有框 = 一塊 --surface 的容器;貼邊 = 沒有自己的底,直接站在頁面上。
 * 月 / 週 / 日 / 議程同一份;年檢視貼不貼邊都沒有框,不用這支。有框時順便告訴裡面的墊底「底下多一層 --surface」(繼承的 --calendar-underlay),兩邊不會各寫各的。
 */
export const calendarFrameClass = (framed: boolean): string =>
  framed ? 'bg-surface rounded-md border border-divider [--calendar-underlay:linear-gradient(var(--surface),var(--surface))]' : ''
/**
 * 蓋住格線的不透明墊底(長條、時間格的方塊與「+N」):跟格子區看起來同一個底 = 頁面底 --canvas,有框時再疊一層 --surface(color.spec.md「看它站在什麼上面」)。
 */
export const CALENDAR_UNDERLAY_CLASS = 'bg-canvas bg-[image:var(--calendar-underlay,none)]'

/**
 * 事件詳情浮層的寬(PopoverContent `width` 數字;calendar.spec.md「事件詳情浮層」寬【DT-WIDTH-344(定)】)。
 * 左右內距 24 → 16 後,寬跟著收 16(360 → 344),內容寬照舊 310:欄位看起來一樣寬、日期加時間照樣放得下。
 * 只在本元件傳,Popover 的預設 288 與寬度檔位不動;視窗太窄時照 Popover 夾在 OVERLAY_VIEWPORT_MAX_WIDTH 內。
 * 沿革:2026-12-08 前是 432(為了一列的 DatePicker.Range showTime 兩端不被裁);BL-353 起訖拆兩列後改用 Popover 預設 288,
 * user 2026-12-09「詳情的寬度又變得太小，感覺比例很怪不美觀，給我一個合適寬」→ 360;0.1.0-beta.168 起 344。
 * 開始 / 結束進編輯不被裁由 scripts/gates/browser/calendar-month-invariant.mjs DT-time-fit 讀回,寬由 DT-width 讀回(閘不 import 本常數)。
 */
export const CALENDAR_EVENT_DETAIL_WIDTH_PX = 344

/**
 * 事件詳情的標籤欄最寬多少(calendar.spec.md「事件詳情浮層」「標籤欄多寬」;更長就換行;BL-1056):編輯中的日期加時間不被切 ——
 * 內容寬(浮層寬 − 框線 2 − 左右內距 32)− 標籤與值的距離 12 − 編輯框(框線 2 + 左右內距 24 + 間距 8 + 圖示 16 + 字),取整數往下(半個 px 不擠掉字)。
 * 字寬由 Calendar 量當下語言最寬的那一串(`calendarWidestTimePx`),換語言、換時制不用改數字。
 */
export function calendarDetailLabelMaxPx(dateTimeTextPx: number): number {
  return CALENDAR_EVENT_DETAIL_WIDTH_PX - 2 - 32 - 12 - (2 + 24 + 8 + 16) - Math.ceil(dateTimeTextPx)
}

/** canvas 量字要的字型字串:不用 `font` 簡寫(有的瀏覽器取不到簡寫的計算值),自己組 */
export function calendarFontOf(element: Element): string {
  const style = getComputedStyle(element)
  return `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
}
/** 量字寬的尺(canvas,不放看不見的元素;時間格「+N」與事件詳情的標籤欄共用)。還沒有字型、或沒有 canvas = 0 */
export function calendarTextRuler(font: string | null): (text: string) => number {
  const context = font && typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null
  if (context && font) context.font = font
  return (text) => (context ? context.measureText(text).width : 0)
}
/** 同一把尺,數字一律換成這個字型裡最寬的那一個:選到哪一天、幾點幾分都不會更寬,不用逐日逐分量 */
function widestDigitRuler(font: string): (text: string) => number {
  const width = calendarTextRuler(font)
  const digit = [...'0123456789'].reduce((widest, next) => (width(next) > width(widest) ? next : widest))
  return (text) => width(text.replace(/\d/g, digit))
}
/** 這個語言、這個時制最寬的一串字有多寬(px):一天每個整點各寫一次(上午 / 下午不一樣寬)。事件詳情的標籤欄與下方的門檻共用 */
export function calendarWidestTimePx(font: string, formatter: Intl.DateTimeFormat): number {
  const width = widestDigitRuler(font)
  return Math.max(...Array.from({ length: 24 }, (_, hour) => width(formatter.format(new Date(2026, 11, 22, hour, 22)))))
}
/**
 * 這個語言、這個時制只留標題的門檻(calendar.spec.md「窄寬度」):時間字比「上午10:00」寬多少,134 就加多少(BL-1061)。只加不減:時間字比較短的(24 小時制、英文)維持 134。
 * 134 是照一般系統字型推的;使用者那台的字型把「上午10:00」或刪節號畫得更寬(例:只有 DejaVu Sans 的 Linux 多 5px),每種語言一樣再加那麼多。
 * 差不到半個 px 不算:瀏覽器排字本來就差這麼多。
 */
export function calendarTitleOnlyMaxPx(font: string | null, time: Intl.DateTimeFormat): number {
  if (!font) return CALENDAR_TITLE_ONLY_COLUMN_MAX_PX
  const extra = calendarWidestTimePx(font, time) - Math.max(TITLE_ONLY_TIME_PX, widestDigitRuler(font)(TITLE_ONLY_TIME_TEXT))
  const text = calendarTextRuler(font)
  const widerFont = text(TITLE_ONLY_TIME_TEXT) + text('…') - TITLE_ONLY_TIME_PX - TITLE_ONLY_ELLIPSIS_PX
  return CALENDAR_TITLE_ONLY_COLUMN_MAX_PX + Math.max(0, Math.ceil(extra)) + Math.max(0, Math.ceil(widerFont - 0.5))
}

/**
 * 1 號寫「7月1日」要多寬的欄(calendar.spec.md「窄寬度」):不到就只寫「1」,不折行、不切字。
 * `days` = 畫面上的日子;裡面有兩個 1 號(這個月與下個月)時照寬的那一個算,不會一個寫月份一個不寫。
 * = 字(日期框字重 500)+ 框的左右內距 + 格子左右內距 + 格線;`beside` = 同一行前面還有的字(週檢視的星期,加一個空隙)。
 */
export function calendarMonthDayMinPx(font: string | null, monthDay: Intl.DateTimeFormat, days: readonly Date[], beside: readonly string[] = []): number {
  const width = calendarTextRuler(font?.replace(/^(\S+) \S+/, '$1 500') ?? null)
  const widest = Math.max(0, ...days.filter((day) => day.getDate() === 1).map((day) => width(monthDay.format(day))))
  const before = beside.length > 0 ? Math.max(...beside.map(width)) + CALENDAR_GAP_PX : 0
  return Math.ceil(before + widest + 2 * CALENDAR_TEXT_INSET_PX + 2 * CALENDAR_GAP_PX + CALENDAR_GRID_LINE_PX)
}

/**
 * 週檢視表頭「星期 + 日期框」要多寬的欄(calendar-views.spec.md「窄寬度」):不到就把星期縮成一個字,日期框才不會超出這一欄(BL-1490)。
 * `boxHeightPx` = 量到的日期框高(跟著瀏覽器字級變);框最窄就是正方形,今天那一格放不下時也會縮到這麼窄。格子的左右內距不算:用到內距還沒有超出欄。
 */
export function calendarWeekdayMinPx(font: string | null, weekdays: readonly string[], boxHeightPx: number): number {
  const width = calendarTextRuler(font?.replace(/^(\S+) \S+/, '$1 500') ?? null)
  return Math.max(0, ...weekdays.map(width)) + CALENDAR_GAP_PX + boxHeightPx + CALENDAR_GRID_LINE_PX
}

/**
 * 量到的版面尺寸是 Chromium 的 LayoutUnit(1/64 px)取整後的值:高 117 的格子可能量成 116.984。
 * 每格列數取整數前加回這一點點,「剛好放滿」那一格才不會因為取整少一列(差距小於一個 LayoutUnit 不是真的放不下)。
 */
const LAYOUT_UNIT_PX = 1 / 64

/**
 * 每格放得下幾列 k(算式與格高量哪裡:calendar.spec.md「每格筆數與「+N」」【AI 推導】)。
 * 空隙與格線讀本檔的常數 —— 畫面讀的是同一批常數設出去的 --calendar-*(M17:JS 與 CSS 同源)。
 * 列高收**量到的**(日期框那一列,= --tag-height-md):它跟著瀏覽器字級變(字級 16 = 24、20 = 30)。2026-12-27 前用固定的 24 算,
 * 字級調大時多算了列數,「+N」畫到下一週底下、按不到(按下去變成在那一天新增)。
 * Calendar 量到格高後把結果當 `maxRows` 交給 calendar-layout.ts 的 `layoutMonth`;判定表與「是誰算的」靜態檢查在 scripts/tests/test-calendar-layout.mjs。
 */
export function calendarRowsThatFit(cellHeightPx: number, rowHeightPx: number): number {
  const content = cellHeightPx - CALENDAR_GRID_LINE_PX - CALENDAR_GAP_PX - rowHeightPx - CALENDAR_GAP_PX - CALENDAR_GAP_PX
  return Math.max(1, Math.floor((content + CALENDAR_GAP_PX + LAYOUT_UNIT_PX) / (rowHeightPx + CALENDAR_GAP_PX)))
}

/**
 * 一段事件的寬(calendar.spec.md「跨日長條」實作備註【AI 推導】:長條的 DOM 放在它這一週第一個看得見的日子的格子裡,寬度畫過後面幾格)。
 * 只橫跨一格 → undefined(格子裡的一列,寬 = 格子內容寬,不另給)。橫跨 span 格 → 從第一格內容左緣到最後一格內容右緣:
 * 一欄寬 = 第一格內容寬(100%)+ 左右內距 + 它自己的右格線;寬 = span 欄 − 左右內距 − 最後一格的右格線(這一列最右那格不畫右線,
 * calendar-month-grid.tsx 格子的 `last:border-r-0`)。欄是等分的(`minmax(0, 1fr)`),週數欄不在裡面 —— 隱藏週末與週數欄都不改這個式子。
 * POC(M2,2026-11-25,Chromium 1217):7 欄 / 5 欄 / 加週數欄、終點在最後一欄各量一次,長條右緣 = 最後一格內容右緣(離格線內緣 4 = 右內距)± 0.02。
 */
export function calendarPieceWidth(span: number, endsAtLastColumn: boolean): string | undefined {
  if (span <= 1) return undefined
  return `calc(${span} * (100% + 2 * var(--calendar-gap) + var(--calendar-grid-line)) - 2 * var(--calendar-gap) - ${endsAtLastColumn ? '0px' : 'var(--calendar-grid-line)'})`
}

// ── 週 / 日時間格(calendar-views.spec.md「週 / 日檢視」;數值除另標外都是【AI 推導】)──────────────────────────────

/** 一格 = 半小時(研究 Q6:點空白新增、鍵盤移動的單位;世界級多數是 30 分) */
export const CALENDAR_SLOT_MINUTES = 30
/** 一天幾格 */
export const CALENDAR_SLOTS_PER_DAY = (24 * 60) / CALENDAR_SLOT_MINUTES
/** 方塊四周的縫:四邊都 = 格內空隙的一半 2(並排兩筆之間 = 一個空隙 4)【SLOT-29(定)】;2026-11-29 前上下是 1(一條格線) */
export const CALENDAR_TIME_INSET_X_PX = CALENDAR_GAP_PX / 2
export const CALENDAR_TIME_INSET_Y_PX = CALENDAR_TIME_INSET_X_PX
/**
 * 時間格一格(半小時)的高 = 上縫 + 事件列 + 下縫 + 格線 = 2 + 24 + 2 + 1 = 29(一小時 58)【SLOT-29(定)】:
 * 半小時事件方塊 = 月格事件列 24,時間格高度由事件推出(格線畫在每一格自己的高度裡)。
 * 2026-11-29 前直接等於列高單位 24(研究 D22 一小時 48),半小時方塊只剩 21、放不下一列 24,字偏下。
 * 月格的列高仍是 CALENDAR_ROW_HEIGHT_PX;兩者只在「事件列 = 24」這一點相連。
 */
export const CALENDAR_SLOT_HEIGHT_PX = CALENDAR_TIME_INSET_Y_PX + CALENDAR_ROW_HEIGHT_PX + CALENDAR_TIME_INSET_Y_PX + CALENDAR_GRID_LINE_PX
/** 每分鐘幾 px(格高 ÷ 一格的分鐘數):事件方塊的上緣與高、現在時間線都用它換算 */
export const CALENDAR_PX_PER_MINUTE = CALENDAR_SLOT_HEIGHT_PX / CALENDAR_SLOT_MINUTES
/**
 * 最短畫多長(分鐘)= 一格 30 分【SHORT-30(定)】:不到 30 分的事件(含零長度的截止時刻)一律畫成 30 分鐘大小 = 一列 24、寫一行正常大小的字
 *(同 Google 日曆中文帳號的預設;calendar-views.spec.md「事件方塊」位置)。2026-12-08 前是 15 分 = 半格、不到 30 分不寫字(AI 推導,BL-356 取代)。
 */
export const CALENDAR_TIME_EVENT_MIN_MINUTES = CALENDAR_SLOT_MINUTES
/** 一天的分鐘數(時間格最後一格的結束 = 24:00) */
const MINUTES_PER_DAY = 24 * 60

/**
 * 時間格裡一塊(事件方塊、「+N」方塊)的上緣與高(calendar-views.spec.md「事件方塊」位置:上下各離線 2【SLOT-29(定)】)。
 * 格線是每一格自己的底線(border-b,畫在格高裡面):時刻 T 那一條線佔 [T × 每分鐘 px − 線寬, T × 每分鐘 px)。
 * 上緣 = 開始那條線的下緣 + 縫;下緣 = 結束那條線的上緣 − 縫 → 高 = 長度 × 每分鐘 px − 2 × 縫 − 線寬。
 * 2026-11-29 前高只扣 2 × 縫,下緣貼著結束那條線(實量「衝刺規劃會議」14:00–15:30:上縫 1、下縫 0)。
 * 例外:結束在 24:00 而 24:00 那一條線是外框時(格子區有外框、而且沒有方塊畫過 24:00:最後一格不畫底線、外框在捲動區外面緊接著)→ 不扣線寬。
 * 畫過 24:00 的方塊(結束 > 24:00【MIDNIGHT-EXTEND(定)】)照一般算式:那時 24:00 那條線照畫,方塊底下沒有線、離捲動區底同樣 縫 2 + 線 1(calendarPastMidnightPx)。
 * `slotStartMinute` = 這一塊的 DOM 所在那一格的開始時刻(上緣相對那一格量);`frameIsMidnightLine` = 24:00 那一條線是外框(有外框、沒有方塊畫過 24:00)。
 */
export function calendarTimeBlockBox(startMinute: number, endMinute: number, slotStartMinute: number, frameIsMidnightLine: boolean): { top: number; height: number } {
  const endLine = frameIsMidnightLine && endMinute === MINUTES_PER_DAY ? 0 : CALENDAR_GRID_LINE_PX
  return {
    top: (startMinute - slotStartMinute) * CALENDAR_PX_PER_MINUTE + CALENDAR_TIME_INSET_Y_PX,
    height: (endMinute - startMinute) * CALENDAR_PX_PER_MINUTE - 2 * CALENDAR_TIME_INSET_Y_PX - endLine,
  }
}
/**
 * 時間格在 24:00 底下多留多高(px)【MIDNIGHT-EXTEND(定)】(calendar-views.spec.md「事件方塊」位置):
 * 23:30 之後開始的短事件撐到最短長度、畫過 24:00(calendar-layout.ts layoutTimeDay 不壓回)—— 多留「最晚那一塊超出 24:00 的分鐘 × 每分鐘 px」,
 * 那一塊的下緣因此離捲動區底 縫 2 + 線 1(同一般格子)。`endMinutes` = 看得見的日子裡每一塊(事件方塊與「+N」)的結束;沒有超出 = 0(捲動高度不變)。
 */
export function calendarPastMidnightPx(endMinutes: Iterable<number>): number {
  let latest = MINUTES_PER_DAY
  for (const end of endMinutes) latest = Math.max(latest, end)
  return (latest - MINUTES_PER_DAY) * CALENDAR_PX_PER_MINUTE
}
/** 全天列最多幾列(含「+N」那一列;研究 Q5 甲,BL-004「全天列塞不下 = 月格 +N 清單」) */
export const CALENDAR_ALL_DAY_MAX_ROWS = 3
/** 週 / 日一開始捲到的時刻(研究 D21:有選預設時刻的世界級都選早上;MUI X 7 點) */
export const CALENDAR_DEFAULT_SCROLL_TIME = '07:00'

/**
 * 時間格「+N」那一道的寬(calendar-views.spec.md「「+N」長相」【MORE-BLOCK(定)】:寬 = 內容寬):
 * 字寬 + 左右文字內距 8 + 左右框 1 + 左右縫 2,取整數往上(半個 px 不擠掉字)。字寬由 Calendar 量(canvas measureText,同一個字型)。
 */
export function calendarMoreBlockWidth(textWidthPx: number): number {
  return Math.ceil(textWidthPx + 2 * CALENDAR_TEXT_INSET_PX + 2 * CALENDAR_GRID_LINE_PX + 2 * CALENDAR_TIME_INSET_X_PX)
}

/**
 * 週數欄寬,跟著這個月看得到的最長週數長(calendar.spec.md「間距」週數欄寬列):
 * 兩位以內 = 一個日期框那麼寬(33,`--calendar-week-number-w`);三位以上(產品的 `getWeekNumber`,例:一路累計的公司週)框比 24 寬,
 * 左右內距同比 24 寬的日期框:格子內距 4 + 文字內距 8 + N 個數字 + 文字內距 8 + 格子內距 4 + 格線 1。
 * `ch` = 一個數字的寬(週數用等寬數字),不必量字就跟著字型與瀏覽器字級走;星期列與週列兩個格陣容器都是 text-body,所以算出來一樣寬。
 */
export function calendarWeekNumberColumnWidth(weekNumbers: readonly number[]): string {
  const digits = Math.max(...weekNumbers.map((week) => String(week).length))
  if (digits <= 2) return 'var(--calendar-week-number-w)'
  return `calc(2 * var(--calendar-gap) + 2 * var(--calendar-text-inset) + ${digits}ch + var(--calendar-grid-line))`
}

/** 設在 Calendar 根節點 style 上的元件內變數(名字用主人開頭 `--calendar-`;只有 Calendar 自己讀)。 */
export const CALENDAR_GEOMETRY_STYLE = {
  '--calendar-gap': `${CALENDAR_GAP_PX}px`,
  '--calendar-text-inset': `${CALENDAR_TEXT_INSET_PX}px`,
  // 裡面兩列(日期框、一列事件)跟著瀏覽器字級變,其餘是固定的空隙與格線(字級 16 = CALENDAR_CELL_MIN_HEIGHT_PX)
  '--calendar-cell-min-h': `calc(${CALENDAR_CELL_MIN_HEIGHT_PX - 2 * CALENDAR_ROW_HEIGHT_PX}px + 2 * var(--tag-height-md))`,
  // 色條寬與色條離方塊左 / 上 / 下的距離(CALENDAR_ACCENT_WIDTH_PX / CALENDAR_ACCENT_INSET_PX;有底色與有時段兩種長相同一套)
  '--calendar-accent-w': `${CALENDAR_ACCENT_WIDTH_PX}px`,
  '--calendar-accent-inset': `${CALENDAR_ACCENT_INSET_PX}px`,
  // 格線寬(跨日長條的寬度式子要加回中間每一格的右格線,calendarPieceWidth)
  '--calendar-grid-line': `${CALENDAR_GRID_LINE_PX}px`,
  // 週數欄寬(兩位以內;三位以上見 calendarWeekNumberColumnWidth)= 格子左內距 + 週數框(與日期框同一個盒:寬 = 列高單位 --tag-height-md)+ 格子右內距 + 自己的右格線
  // = 4 + 24 + 4 + 1 = 33(calendar.spec.md「Cell 規則」週數欄、「間距」週數欄寬列【WEEKNUM-BOX(定)】)。
  // 週數在 24 的框裡置中 → 週數與日期數字離格線同一套算法(格子內距 4 + 24 框置中)。
  // 三項都讀既有的值:空隙與格線是上面兩個變數(CALENDAR_GAP_PX / CALENDAR_GRID_LINE_PX),框寬是 Tag 的 --tag-height-md(日期框的 min-w-[var(--tag-height-md)] 同一個)。
  // 2026-11-26 前是 calc(2 × 空隙 + 2ch)≈ 25.6:週數貼著欄寬算、左右實際各約 3.6,與日期數字離格線約 7.2 對不上(WEEKNUM-BOX 起因)。
  '--calendar-week-number-w': 'calc(2 * var(--calendar-gap) + var(--tag-height-md) + var(--calendar-grid-line))',
  // 時間格:事件方塊左右的縫(CALENDAR_TIME_INSET_X_PX;並排時的 left / width 由 CSS 算)與現在時間線的粗細(兩條格線寬;calendar-views.spec.md「現在時間線」)。
  // 上下的縫只在 JS 用(calendarTimeBlockBox 直接讀 CALENDAR_TIME_INSET_Y_PX 算 top / height),不設 CSS 變數 ——
  // 2026-12-11 前這裡有一個 `--calendar-time-inset-y: var(--calendar-grid-line)`(= 1,SLOT-29 前的值),沒有任何 class 讀它,
  // 與 JS 常數 2 對不上卻沒人發現(BL-384),所以刪掉,不留第二個要同步的值。
  '--calendar-time-inset-x': 'calc(var(--calendar-gap) / 2)',
  '--calendar-now-line-w': 'calc(2 * var(--calendar-grid-line))',
  // 議程載入中那兩條骨架的高與寬:標題 16 × 96、時間地點 12 × 160(calendar-views.spec.md「議程」載入中)。
  // 用 rem:字跟著瀏覽器字級放大時,灰條跟著同一個比例。
  '--calendar-skeleton-title-h': '1rem',
  '--calendar-skeleton-title-w': '6rem',
  '--calendar-skeleton-detail-h': '0.75rem',
  '--calendar-skeleton-detail-w': '10rem',
  // 年檢視的日子:打開時的圈、實心底外的那條縫,同粗(= DateGrid 滑過日子的圈)
  '--calendar-day-ring': '1.5px',
} as React.CSSProperties
