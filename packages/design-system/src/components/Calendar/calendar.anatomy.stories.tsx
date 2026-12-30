// @anatomy-exempt: anatomy specs / token 對照表格用 raw <table>,非業務資料表。業務資料表才用 <DataTable>。
// @anatomy-rationale:
//   SizeMatrix N/A — Calendar 是看事件的頁面畫布(月 / 週 / 日 / 年 / 議程五種檢視),沒有 size 參數(密度只經 token 影響,calendar.spec.md「Anatomy N/A rationale」)。
import { Fragment } from 'react'
import { differenceInCalendarDays } from 'date-fns'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { Calendar, type CalendarEvent, type CalendarEventDetail, type CalendarProps } from './calendar'
import { CalendarDemo, ENGLISH_CALENDAR_LABELS } from './_calendar-demo'
import { CATEGORICAL_HUES, type CategoricalColor } from '@/design-system/tokens/categorical-color'
import { DocTable, DocText, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack, StoryLink, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta<typeof Calendar> = {
  title: 'Design System/Components/Calendar/設計規格',
  component: Calendar,
  parameters: { layout: 'fullscreen' },
}
export default meta

type Story = StoryObj<typeof Calendar>

// 視覺基線同時釘住顯示月與 today SSOT，避免跨月/換日造成 snapshot 漂移。
const now = new Date(2026, 6, 15)
const thisMonth = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0')
// 月份標題 / 星期名照讀者的中文產品排(同展示頁 calendar.stories.tsx 的 LOCALE;元件預設 2026-11-24 起也是 'zh-TW',之前是 'en-US')。2026-11-21 前本頁沒傳 locale、
// 事件也是英文(Design review…),跟中文的「新事件」「今天」並排 —— PV2 交出的同族尾巴(SIB-PV,AGENTS.md「單一檔案不中英夾雜」)。
const LOCALE = 'zh-TW'

// 事件資料照 calendar.spec.md「資料語意」:end 一律不含(全天寫到隔天,有時段寫真的時間)。
// 「機房搬遷」週五到週一跨過週末:元件檢閱器開隱藏週末時,長條在被藏的週末切成兩段、內側兩端直角(Cell 規則「隱藏週末」)。
const sampleEvents: CalendarEvent[] = [
  { id: 'e1', title: '設計審查', start: `${thisMonth}-07T10:00`, end: `${thisMonth}-07T11:00`, color: 'blue' },
  { id: 'e2', title: '衝刺規劃會議', start: `${thisMonth}-08T14:00`, end: `${thisMonth}-08T15:30`, color: 'blue' },
  { id: 'e3', title: '版本發布截止', start: `${thisMonth}-13T18:00`, end: `${thisMonth}-13T18:00`, color: 'red' },
  { id: 'e4', title: '季度檢討', start: `${thisMonth}-17T14:00`, end: `${thisMonth}-17T16:00`, color: 'green' },
  { id: 'e5', title: 'Alex 休假', start: `${thisMonth}-20`, end: `${thisMonth}-23`, color: 'yellow', allDay: true },
  { id: 'e6', title: '機房搬遷', start: `${thisMonth}-24`, end: `${thisMonth}-28`, color: 'red', allDay: true },
]

// 日期格可點就接 onDateClick,不可點就寫 readOnlyDates;事件方塊一律點得開,eventDetail(內建詳情)與 onEventClick 必擇一
//(calendar.spec.md「日期格與事件方塊:可點或唯讀」)。右上角「新事件」是全域新增入口,onCreateEvent 與 hideCreate(頁面已有新增入口)二擇一(同段「新事件」那條,M23(f))。
// 規格頁的可點範例也給**真的結果**(CalendarDemo:點事件開內建詳情、點日期 / 新事件開「新增事件」對話框、送出跳 Toast),與展示頁同一個示範殼。

// 一格裡有好幾個 token / class 時一個一行:等寬字的格子不斷行(document.tsx `Td mono`),接成一長句會把「說明」欄擠出畫面
const TokenLines = ({ lines }: { lines: readonly string[] }) => (
  <>{lines.map((line, i) => <Fragment key={line}>{i > 0 && <br />}{line}</Fragment>)}</>
)

// class 說明字串拆成片段再接起來:讀者看得到 {color} 佔位,Tailwind 掃描原始碼時也不會撿到一個不合法的任意值 class。
// 事件列 = Tag md(calendar.spec.md「間距」):高 h-[var(--tag-height-md)] 24、text-body 14px font-normal;字左緣 8(兩種長相同一條線)
// 長條(全天 / 跨日):文字內距 8 = 外層 4 + 文字 4(兩層都讀 --calendar-gap)
const BAR_EVENT_CLASS_GUIDE = [
  ['bg-[var(--color-', '{color}', '-1)]'].join(''),
  ['text-[var(--color-', '{color}', '-7)]'].join(''),
  'text-body font-normal truncate',
  'h-[var(--tag-height-md)] rounded-md',
  'px-[var(--calendar-gap)]',
]
// 有時段:透明列 + 色條(寬 --calendar-accent-w 2、離列左 / 上 / 下各 --calendar-accent-inset 2、高 = 列高 − 4、rounded-sm;與有底色長相的來源色條同一套【BAR-2PX(定)】)+ 間隔 4 + 時間 + 標題
const TIMED_EVENT_CLASS_GUIDE = [
  ['bg-[var(--color-', '{color}', '-6)]'].join(''),
  'w-[var(--calendar-accent-w)] rounded-sm',
  'my-[var(--calendar-accent-inset)]',
  'ms-[var(--calendar-accent-inset)]',
  'gap-[var(--calendar-gap)]',
  'pe-[var(--calendar-text-inset)]',
]
const BAR_HOVER_CLASS_GUIDE = ['hover:bg-[var(--color-', '{color}', '-2)]'].join('')

// 元件檢閱器的週起始日選項(0 = 週日 … 6 = 週六;不選 = 從語系推)
const WEEK_START_LABELS: Record<string, string> = { 0: '0 週日', 1: '1 週一', 2: '2 週二', 3: '3 週三', 4: '4 週四', 5: '5 週五', 6: '6 週六' }
const WEEK_START_OPTIONS = [0, 1, 2, 3, 4, 5, 6]

// ── 1. 元件總覽 ────────────────────────────────────────────────────────────────
// 部位與參數速查照 calendar.spec.md「月檢視 › Anatomy」與「API(第一段)」;詳情點了才出現,怎麼打開寫在「狀態行為」
const OVERVIEW_PARTS: [string, string][] = [
  ['工具列', '左側換月，右側切換檢視或新增事件。工具列與月曆之間用緊密間距。'],
  ['星期', '名稱置中，只畫底線。空間不足時縮成一個字。'],
  ['週數', '可選的左欄寬 33px，週數與日期同樣放在 24px 方框內。週數到三位以上時，左欄跟著變寬。'],
  ['日期', '左上角的方框為 24 × 24px。今天有實心底，每月首日加上月份。'],
  ['全天事件', '跨日長條使用淡底，換週時切開，切口保留直角。'],
  ['時段事件', '依序顯示類別色條、灰色開始時間和標題，不填底色。'],
  ['更多事件', '日期格放不下時，末列改為同高的「+N」。按下可看當天清單。'],
  ['外框', '圍住星期與日期。開啟 flush 時貼齊左右和下緣，只保留格線。'],
  ['詳情', '點事件開啟，見「狀態行為」。'],
]
const OVERVIEW_PROPS: [string, string][] = [
  ['events', '提供事件清單。每筆的結束時間 end 不包含在事件範圍內。'],
  ['onDateClick / readOnlyDates', '選擇點日期新增事件，或讓日期格唯讀。'],
  ['eventDetail / onEventClick', '事件都點得開：用內建詳情，或自訂點擊動作。用 shouldOpenDetail 決定哪些事件開啟內建詳情：回傳 true 才開，回傳 false 的交給 onEventClick。'],
  ['onCreateEvent / hideCreate', '設定「新事件」的動作。頁面已有新增入口時可隱藏按鈕。'],
  ['renderEventTile', '自訂事件外觀，高度維持一列。'],
  ['loading', '載入時在格內顯示骨架，預設關閉。'],
  ['hideWeekends / showWeekNumbers', '隱藏週末或顯示左側週數，兩者預設都關閉。'],
  ['getWeekNumber', '週數預設每年重新算。公司週要一路累計時傳這個，收到那一週的第一天，回傳要寫的週數。'],
  ['moreListMaxHeight', '「+N」清單最多顯示九列半，只能調低。'],
  ['defaultReferenceDate / referenceDate / onReferenceDateChange', '一開始停在哪個月，預設今天。要跟側欄小月曆同步時，改由外部控制。'],
  ['locale / weekStartsOn', '語系預設為 zh-TW，決定月份、星期與日期的寫法。每週第一天依語系決定，也可單獨指定。'],
  ['todayLabel / createLabel', '工具列「今天」與「新事件」的字。locale 不會改這些字，換語言時要一起傳。'],
  ['prevAriaLabel / nextAriaLabel / navAriaLabel', '月檢視的前後箭頭與導覽區的讀屏名稱，換語言時一起傳。其他檢視用 labels。'],
  ['labels', '其餘的介面文字，例如檢視名稱、詳情欄位名稱，以及讀屏念出的事件數。到元件檢閱器把 locale 換成 en-US，看整套英文字。'],
  ['eventTimeFormat', '開始時間依語系顯示，繁中預設採 12 小時制。產品統一用 24 小時制時傳這個。'],
  ['eventDateFormat', '詳情的日期與議程跨日事件的讀屏名稱，預設沿用 DatePicker 與目前語系。各語系都要寫成 2026/07/15 時傳這個。'],
  ['moreLabel', '決定畫面上如何顯示剩餘的事件數，預設為「+N」。'],
  ['views / view / defaultView / onViewChange', '預設只顯示月曆。提供兩種以上檢視才會出現切換按鈕。還沒開放的檢視傳 disabled 與 disabledReason，先停用並說明原因。'],
  ['scrollTime / agendaDayCount', '週與日檢視預設捲到 07:00，議程預設列出 7 天。'],
]

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <div className="p-[var(--layout-space-loose)] bg-canvas">
      <ExampleStack>
        <ExampleSection title="部位" description={<>畫面見<StoryLink kind="Design System/Components/Calendar/設計規格" name="元件檢閱器">元件檢閱器</StoryLink>，各項設定都能切換。</>}>
          <DocTable>
            <thead><tr><Th>部位</Th><Th>說明</Th></tr></thead>
            <tbody>
              {OVERVIEW_PARTS.map(([part, note]) => <tr key={part}><Td className="whitespace-nowrap">{part}</Td><Td>{note}</Td></tr>)}
            </tbody>
          </DocTable>
        </ExampleSection>
        <ExampleSection title="參數速查" paragraph>
          <TutorialList>
            {OVERVIEW_PROPS.map(([prop, note]) => (
              <li key={prop}>
                {/* 一個名稱一段 code:名稱不斷行,連著寫會凸出窄畫面 */}
                {prop.split(' / ').map((name, i) => <Fragment key={name}>{i > 0 && ' / '}<code>{name}</code></Fragment>)} {note}
              </li>
            ))}
          </TutorialList>
        </ExampleSection>
      </ExampleStack>
    </div>
  ),
}

// ── 2. 元件檢閱器 ────────────────────────────────────────────────────────────
// 介面文字元件不從 locale 推(calendar-props.tsx `todayLabel`、`labels` 那兩段),由使用端傳。檢閱器換語系時一起傳,讀者看得到要換的是哪些字:
// 工具列的字與月檢視箭頭的名稱四個語系都有,檢視名稱與詳情欄位(`labels`)示範英文那一份。控制面板自己填了就以填的為準。
const ENGLISH_TOOLBAR = { todayLabel: 'Today', createLabel: 'New event', prevAriaLabel: 'Previous month', nextAriaLabel: 'Next month', navAriaLabel: 'Month navigation' }
const TOOLBAR_WORDS: Record<string, Pick<CalendarProps, 'todayLabel' | 'createLabel' | 'prevAriaLabel' | 'nextAriaLabel' | 'navAriaLabel'>> = {
  'en-US': ENGLISH_TOOLBAR,
  'en-GB': ENGLISH_TOOLBAR,
  'en-IL': ENGLISH_TOOLBAR,
  'ja-JP': { todayLabel: '今日', createLabel: '新しい予定', prevAriaLabel: '前の月', nextAriaLabel: '次の月', navAriaLabel: '月の移動' },
}
/** 平台規定每個語系都寫 2026/07/15(給 DatePicker 的同一份 `format`) */
const PLATFORM_DATE = { format: (date: Date) => `${date.getFullYear()}/${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getDate()).padStart(2, '0')}` }
/** 工廠的公司週:2020/7/27 開工那一週是第 1 週,一路累計、每年不歸零(2026/7/15 是第 312 週) */
const OPENED_ON = new Date(2020, 6, 27)
const weeksSinceOpening = (firstDay: Date) => Math.ceil(differenceInCalendarDays(firstDay, OPENED_ON) / 7) + 1
const TIME_24H: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }

// readOnly 不是 Calendar 的參數(唯讀寫在每一筆事件或它的來源上),是這一則自己的開關:打開 = 每一筆都標 readOnly。
// Pick 一次把「二擇一」的幾種寫法攤成一個物件,render 的 args 才推得出型別。
type InspectorArgs = Pick<CalendarProps, keyof CalendarProps> & { readOnly?: boolean }
export const Inspector: StoryObj<InspectorArgs> = {
  name: '元件檢閱器',
  parameters: {
    layout: 'fullscreen',
  },
  // weekStartsOn 預設不傳 = 從語系推(zh-TW / en-US / ja-JP / en-IL 週日、en-GB 週一;calendar.spec.md「資料語意」週起始日【WS(定)】)。
  // 三個選用設定預設關(calendar.spec.md「API(第一段)」);en-IL = 週末是週五、週六的語系(CLDR),開 hideWeekends 時藏的是那兩天。
  // readOnly 打開:長相不變、照樣點得開,詳情每一欄只能看、沒有「刪除」(calendar.spec.md「日期格與事件方塊:可點或唯讀」)。
  args: {
    locale: LOCALE,
    events: sampleEvents,
    today: now,
    hideWeekends: false,
    showWeekNumbers: false,
    loading: false,
    readOnly: false,
    flush: false,
    // 檢視(calendar-views.spec.md「API」):預設只有月 = 元件不傳 views 時的樣子;勾兩種以上才畫切換鈕
    views: ['month'],
    defaultView: 'month',
    scrollTime: '07:00',
    agendaDayCount: 7,
  },
  argTypes: {
    views: { control: 'check', options: ['day', 'week', 'month', 'year', 'agenda'] },
    defaultView: { control: 'select', options: ['month', 'week', 'day', 'year', 'agenda'] },
    scrollTime: { control: 'select', options: ['00:00', '07:00', '09:00', '13:00'] },
    agendaDayCount: { control: { type: 'number', min: 1, max: 31, step: 1 } },
    readOnly: { control: 'boolean', name: '每一筆都唯讀', description: '每一筆事件都標 readOnly：照樣點得開，詳情只能看' },
    // 外殼(calendar.spec.md「外殼」【FRAME-FLUSH(定)】):flush = 貼邊(容器那三邊不給內距、工具列自己帶 loose、不畫框);關 = 有框
    flush: { control: 'boolean' },
    // 帶 mapping(數字對數字):沒有 mapping 時 Storybook 依元件型別轉換網址參數(?args=weekStartsOn:1),這個聯集型別轉不過去、整個參數被丟掉(實測)
    weekStartsOn: { control: { type: 'select', labels: WEEK_START_LABELS }, options: WEEK_START_OPTIONS, mapping: Object.fromEntries(WEEK_START_OPTIONS.map((n) => [n, n])) },
    locale: { control: 'select', options: ['en-US', 'en-GB', 'en-IL', 'zh-TW', 'ja-JP'] },
    todayLabel: { control: 'text' },
    createLabel: { control: 'text' },
    // 值是物件與函式:用代號選,mapping 換成真的值
    eventTimeFormat: { control: { type: 'radio', labels: { h23: '24 小時制' } }, options: ['h23'], mapping: { h23: TIME_24H } },
    eventDateFormat: { control: { type: 'radio', labels: { platform: '一律 2026/07/15' } }, options: ['platform'], mapping: { platform: PLATFORM_DATE } },
    hideWeekends: { control: 'boolean' },
    showWeekNumbers: { control: 'boolean' },
    getWeekNumber: { control: { type: 'radio', labels: { sinceOpening: '工廠從開工那一週起累計' } }, options: ['sinceOpening'], mapping: { sinceOpening: weeksSinceOpening }, if: { arg: 'showWeekNumbers' } },
    loading: { control: 'boolean' },
    titleAs: { control: 'radio', options: ['h1', 'h2', 'h3'] },
    events: { control: 'object' },
  },
  // 可點模式的三個回調由示範殼接上(點得出真的結果);Controls 只切外觀與資料
  // 外層 = 沒有頁首的內容區(body):上下由容器照 layoutSpace.spec.md 自己判(頂規則 2:第一個是工具列的按鈕 → tight;
  // 底規則 4:不貼邊格子區 bounded → loose、貼邊 unbounded → 0);左右照規則 1:不貼邊外層給 loose,
  // 貼邊外層不給(格子區貼齊容器邊、工具列自己帶 loose;calendar.spec.md「外殼」貼邊擺法)
  render: (args) => (
    <div data-layout-body="fill" className={args.flush ? 'h-screen bg-canvas' : 'h-screen px-[var(--layout-space-loose)] bg-canvas'}>
      <CalendarDemo
        // defaultView / scrollTime 只在掛載(與切檢視)時用:控制面板換了就重新掛載,畫面才跟著換;只增減 views 不重新掛載,跟產品當場增減一樣
        key={`${args.views?.includes(args.defaultView ?? 'month') ? args.defaultView : ''}|${args.scrollTime}`}
        views={args.views && args.views.length > 0 ? args.views : undefined}
        defaultView={args.views?.includes(args.defaultView ?? 'month') ? args.defaultView : undefined}
        scrollTime={args.scrollTime}
        agendaDayCount={args.agendaDayCount}
        defaultReferenceDate={now}
        today={args.today}
        events={args.readOnly ? args.events?.map((event) => ({ ...event, readOnly: true })) : args.events}
        weekStartsOn={args.weekStartsOn}
        locale={args.locale}
        todayLabel={args.todayLabel || TOOLBAR_WORDS[args.locale ?? LOCALE]?.todayLabel}
        createLabel={args.createLabel || TOOLBAR_WORDS[args.locale ?? LOCALE]?.createLabel}
        prevAriaLabel={TOOLBAR_WORDS[args.locale ?? LOCALE]?.prevAriaLabel}
        nextAriaLabel={TOOLBAR_WORDS[args.locale ?? LOCALE]?.nextAriaLabel}
        navAriaLabel={TOOLBAR_WORDS[args.locale ?? LOCALE]?.navAriaLabel}
        labels={args.locale?.startsWith('en') ? ENGLISH_CALENDAR_LABELS : undefined}
        eventTimeFormat={args.eventTimeFormat}
        eventDateFormat={args.eventDateFormat}
        titleAs={args.titleAs}
        hideWeekends={args.hideWeekends}
        showWeekNumbers={args.showWeekNumbers}
        getWeekNumber={args.getWeekNumber}
        loading={args.loading}
        flush={args.flush}
      />
    </div>
  ),
}

// ── 3. 色彩對照表(事件 color 類別 + Cell / Event tile token)─────────────────────
// 跳過 4. SizeMatrix：元件沒有 size API。
export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => {
    // 兩種長相 × 12 色相 + neutral(calendar.spec.md「事件的兩種長相」):7/2 起每天一個顏色,上一列全天(淡底長條,end 不含 → 隔天)、
    // 下一列有時段(10:00–11:00,透明列 + 色條 + 時間 + 標題)。標題 = 色名,讀者對得上是哪個顏色。
    const colors: CategoricalColor[] = ['neutral', ...CATEGORICAL_HUES]
    const day = (i: number) => `${thisMonth}-${String(i + 2).padStart(2, '0')}`
    const colorEvents: CalendarEvent[] = colors.flatMap((c, i) => [
      { id: `bar-${c}`, title: c, start: day(i), end: day(i + 1), color: c, allDay: true },
      { id: `timed-${c}`, title: c, start: `${day(i)}T10:00`, end: `${day(i)}T11:00`, color: c },
    ])
    return (
      <div className="p-[var(--layout-space-loose)] bg-canvas">
        <ExampleStack>
        <ExampleSection
          title="事件類別色"
          description={<>12 種類別色與 Tag、Avatar 共用。每格上方是全天長條，下方是有時段的事件。未分類的 neutral 長條用 <code>--secondary</code>，色條用 <code>--color-neutral-9</code>。</>}
        >
          {/* 給明確高度(同設計原則「唯讀的日期格與事件」的整月示範):不給高度時週列照內容排開,每格只有格最小高 61、很擠;
              560 時整月五週都看得到、不用捲 */}
          <div className="h-[560px]">
            <CalendarDemo events={colorEvents} defaultReferenceDate={now} today={now} locale={LOCALE} />
          </div>
        </ExampleSection>

        <ExampleSection title="日期格視覺 token" description={<>月檢視各週等高，每格至少 61px。事件列高 24px，格內間距為 <code>--calendar-gap</code>（4px）。</>}>
          <DocTable>
              <thead>
                <tr>
                  <Th>區塊</Th>
                  <Th>Token / Class</Th>
                  <Th>說明</Th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <Td>格高</Td>
                  <Td mono><TokenLines lines={['grid-template-rows', 'repeat(週數, minmax(var(--calendar-cell-min-h), 1fr))']} /></Td>
                  <Td>各週等高，平分月曆的高度，不被內容撐高。最小高 61 = 上內距 4 + 日期框 24 + 間距 4 + 事件列 24 + 下內距 4 + 格線 1。每格放幾列依格高計算，放不下的由最後一列「+N」取代，事件列維持 24。月曆比「週數 × 61」矮時，週列可以捲動，工具列與星期列不動。</Td>
                </tr>
                <tr>
                  <Td>格子內距與列距</Td>
                  <Td mono><TokenLines lines={['p-[var(--calendar-gap)]', 'gap-[var(--calendar-gap)]']} /></Td>
                  <Td>格邊到事件列、事件列之間、日期框到第一列都是 4。</Td>
                </tr>
                <tr>
                  <Td>星期列</Td>
                  <Td mono><TokenLines lines={['p-[var(--calendar-gap)]', 'h-[var(--tag-height-md)]', 'text-body font-medium text-fg-secondary', 'border-b border-divider']} /></Td>
                  <Td>列高 32 = 4 + 24 + 4，沒有底色，只畫底線。畫面寫「週日」，讀屏讀「星期日」。結構上是月曆的第一列（<code>role=row</code>），每格是 <code>columnheader</code>。</Td>
                </tr>
                <tr>
                  <Td>欄寬</Td>
                  <Td mono><TokenLines lines={['grid-template-columns', 'repeat(看得見的日子數, minmax(0, 1fr))']} /></Td>
                  <Td>看得見的日子平分寬度，平常 7 欄，隱藏週末時少那幾欄。開啟週數時，最左邊多一欄。星期列與週列用同一組欄寬。</Td>
                </tr>
                <tr>
                  <Td>日期框</Td>
                  <Td mono><TokenLines lines={['h-[var(--tag-height-md)]', 'min-w-[var(--tag-height-md)]', 'text-body font-medium rounded-full']} /></Td>
                  <Td>在格子左上角，高 24，離格頂與格左各 4。每月 1 號顯示「7月1日」，其他日子只寫數字。</Td>
                </tr>
                <tr>
                  <Td>今天（日期數字）</Td>
                  <Td mono><TokenLines lines={['bg-info text-on-emphasis', 'px-[var(--calendar-text-inset)]', '其餘同日期框']} /></Td>
                  <Td>info 實心底，高 24。內容比 24 寬時（例如「7月1日」），左右內距各 8，實心底包住整段字。</Td>
                </tr>
                <tr>
                  <Td>非當月格</Td>
                  <Td mono>text-fg-muted</Td>
                  <Td>上個月與下個月的日期用淡字區分，沒有底色。格子一樣可點，滑過一樣不變色。</Td>
                </tr>
                <tr>
                  <Td>滑過日期格</Td>
                  <Td mono>cursor-pointer</Td>
                  <Td>日期格可點時，滑過不變色，只出現手形游標。指到事件時只有那個事件變色。鍵盤焦點框照常顯示。</Td>
                </tr>
                <tr>
                  <Td>唯讀的格（readOnlyDates）</Td>
                  <Td mono>focus-visible:focus-ring-inset</Td>
                  <Td>不提供「點日子新增」時使用。格子與日期數字都不是按鈕，游標維持箭頭，日期的樣子不變。鍵盤焦點停在格子上，方向鍵照常移動。</Td>
                </tr>
                <tr>
                  <Td>週末（hideWeekends）</Td>
                  <Td mono>—</Td>
                  <Td>週末不加底色。週末是哪兩天照語系，zh-TW 是週六、週日，en-IL 是週五、週六。開啟後，那幾欄與星期列一起拿掉，只落在週末的事件不顯示，鍵盤也會跳過那些日子。</Td>
                </tr>
                <tr>
                  <Td>週數欄（showWeekNumbers）</Td>
                  <Td mono><TokenLines lines={['p-[var(--calendar-gap)]', 'h-[var(--tag-height-md)]', 'min-w-[var(--tag-height-md)]', 'text-body font-normal', 'text-fg-secondary tabular-nums']} /></Td>
                  <Td>左側的窄欄。欄寬 33 = 內距 4 + 週數框 24 + 內距 4 + 格線 1（<code>--calendar-grid-line</code>）。週數在框裡置中，欄頭寫「週」。這個月有三位以上的週數（<code>getWeekNumber</code>）時，整欄變寬：內距 4 + 左右各 8 + 數字 + 內距 4 + 格線 1。每格是 <code>rowheader</code>。開啟週檢視後，週數變成按鈕，點整格或按 Enter 切到那一週，滑過不變色。</Td>
                </tr>
                <tr>
                  <Td>載入中（loading）</Td>
                  <Td mono><TokenLines lines={['Skeleton', 'h-[var(--tag-height-md)] w-full']} /></Td>
                  <Td>每格的事件區換成一條與事件列同高的骨架，不顯示事件與「+N」。日期數字照常顯示，仍可點空白處新增。月曆標 <code>aria-busy</code>，骨架標 <code>aria-hidden</code>。</Td>
                </tr>
                <tr>
                  <Td>窄寬度</Td>
                  <Td mono><TokenLines lines={['CALENDAR_TITLE_ONLY_COLUMN_MAX_PX', 'CALENDAR_NARROW_COLUMN_MAX_PX']} /></Td>
                  <Td>欄寬 134 以下時，有時段的事件不寫開始時間，只留色條與標題。欄寬 60 以下時，星期再縮成一個字（zh-TW「日」）。每月 1 號放不下「7月1日」時只寫「1」。只看欄寬，不看視窗寬。</Td>
                </tr>
              </tbody>
            </DocTable>
        </ExampleSection>

        <ExampleSection
          title="事件視覺 token"
          description="長條用 CAT_EVENT，時段色條用 CAT_ACCENT。兩種事件的文字都從左側 8px 處開始。"
        >
          <DocTable>
              <thead>
                <tr>
                  <Th>情境</Th>
                  <Th>Token / Class</Th>
                  <Th>說明</Th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <Td>全天與跨日長條</Td>
                  <Td mono><TokenLines lines={BAR_EVENT_CLASS_GUIDE} /></Td>
                  <Td>類別淡底（第 1 階）配同色深字（第 7 階），排在有時段的事件之前。事件屬於某個來源時，文字前多一條來源色的色條，其他事件沒有色條。文字左右內距各 8，外層與文字各 4。多日事件畫成一條橫跨多格的長條。換週時切段，第二段起重複標題，切開的那一端是直角。沒寫 <code>allDay</code>、只有日期的事件也算全天。有時段但滿 24 小時的事件也畫成長條，第一段標題前加開始時間。色名對應同名的 <code>--color-{'{hue}'}-*</code>，例如 red 對 <code>--color-red-*</code>，orange 對 <code>--color-orange-*</code>。</Td>
                </tr>
                <tr>
                  <Td>有時段事件（未滿 24 小時）</Td>
                  <Td mono><TokenLines lines={TIMED_EVENT_CLASS_GUIDE} /></Td>
                  <Td>在月檢視沒有底色。左側色條寬 2，離左、上、下各 2，與標題間隔 4。開始時間用 <code>text-fg-secondary</code>，標題用 <code>text-foreground</code>。時間格式照語系（zh-TW「上午10:00」），可用 <code>eventTimeFormat</code> 更換。欄寬 134 以下時不寫時間。圓角在滑過與聚焦時才看得見。</Td>
                </tr>
                <tr>
                  <Td>neutral（不屬於任何類別）</Td>
                  <Td mono><TokenLines lines={['bg-secondary text-foreground', 'hover:bg-secondary-hover']} /><br /><TokenLines lines={['bg-[var(--color-neutral-9)]']} /></Td>{/* @primitive-color-allow: 規格對照文字,寫的是 calendar-event-piece.tsx 色條真的用的顏色(calendar.spec.md「中性灰事件」),這一格不套這個 class */}
                  <Td>例如全公司的假日。前兩行是長條，底色與 Tag 的 neutral 相同，滑過換成 <code>--secondary-hover</code>。最後一行是色條。</Td>
                </tr>
                <tr>
                  <Td>滑過</Td>
                  <Td mono><TokenLines lines={[BAR_HOVER_CLASS_GUIDE, 'hover:bg-neutral-hover']} /></Td>
                  <Td>第一行是長條，換成同色的下一階，淺色主題變深，深色主題變亮。第二行是有時段的事件。格子本身不變色。顏色直接切換，沒有過渡動畫。</Td>
                </tr>
                <tr>
                  <Td>唯讀的事件（單筆或來源的 readOnly）</Td>
                  <Td mono>—</Td>
                  <Td>沒有權限修改時使用，例如公司假日、訂閱來的行事曆。顏色、游標與滑過都跟其他事件一樣，點了照開詳情，每一欄只能看。</Td>
                </tr>
                <tr>
                  <Td>放不下的格</Td>
                  <Td mono><TokenLines lines={['h-[var(--tag-height-md)] rounded-md', 'px-[var(--calendar-text-inset)]', 'text-body text-fg-secondary', 'hover:bg-neutral-hover cursor-pointer']} /></Td>
                  <Td>放不下時，最後一列換成「+N」按鈕，N 是這一格沒顯示的筆數，高 24。點它會以那一格為中心展開當天全部事件，不會在這天新增。用鍵盤時，在日期按 F2 進格子，方向鍵走到「+N」再按 Enter。</Td>
                </tr>
              </tbody>
            </DocTable>
        </ExampleSection>
        </ExampleStack>
      </div>
    )
  },
}

// ── 5. 狀態行為 ─────────────────────────────────────────────────────────────
const STATES: [action: string, change: React.ReactNode, restore: string][] = [
  ['按「+N」', '以那一格為中心展開當天清單，碰到視窗邊緣就推回，留 8px。標題列固定，最多露出九列半，其餘在清單裡捲動。', '按 Esc 或點清單外面'],
  ['按事件', '詳情寬 344px，開在事件右側，放不下就翻到左側。事件維持滑過時的底色。', '按 Esc、× 或點詳情外面'],
  ['在清單裡按事件', '詳情開在清單旁邊，清單留著，那一列維持醒目。', 'Esc 先關詳情，再關清單'],
  ['在年檢視按日期', <>日期正下方開出當天清單，沒有事件時寫「沒有事件」。日期外圍有一圈藍框。</>, '按 Esc、再按同一天或點清單外面'],
  ['在年檢視按日期兩下', '切到那天的日檢視。沒有開日檢視時，兩下就是開了又關。', '從工具列切回年檢視'],
  ['在年檢視按月份名稱', '切到那個月的月檢視。', '從工具列切回年檢視'],
  ['按日期格的空白處', <>觸發 <code>onDateClick</code>。相鄰月份的淡色日期也一樣。</>, '由產品決定'],
]

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <div className="p-[var(--layout-space-loose)]">
      <ExampleSection title="按下去會開出什麼" description={<>到展示的<StoryLink kind="Design System/Components/Calendar/展示" name="團隊行事曆:切換日、週、月、議程">團隊行事曆</StoryLink>切到「月」操作，年檢視的三列到<StoryLink kind="Design System/Components/Calendar/展示" name="團隊行事曆:年檢視">年檢視</StoryLink>操作。滑過的樣子見<StoryLink kind="Design System/Components/Calendar/設計規格" name="色彩對照表">色彩對照表</StoryLink>。</>}>
        <DocTable>
          <thead><tr><Th>動作</Th><Th>變化</Th><Th>怎麼恢復</Th></tr></thead>
          <tbody>
            {STATES.map(([action, change, restore]) => <tr key={action}><Td>{action}</Td><Td>{change}</Td><Td>{restore}</Td></tr>)}
          </tbody>
        </DocTable>
      </ExampleSection>
    </div>
  ),
}

// 只供自動檢查(play:今天的標示、換月再回到今天):讀者在「元件檢閱器」操作
export const MonthNavigation: Story = {
  name: '狀態行為:換月再回到今天',
  tags: ['test-only'],
  render: () => (
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas">
      <CalendarDemo events={[]} defaultReferenceDate={now} today={now} locale={LOCALE} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // 今天的日期鈕:名稱 = 「今天，」+ 完整日期 + 筆數(calendar.spec.md「A11y 預設」),帶 aria-current="date"、實心底
    const today = canvas.getByRole('button', { name: /^今天，2026年7月15日 星期三，/ })
    await expect(today).toHaveClass('bg-info')
    await expect(today).toHaveAttribute('aria-current', 'date')
    await userEvent.click(canvas.getByRole('button', { name: '下個月' }))
    await expect(canvas.getByRole('heading', { level: 2 })).toHaveTextContent('2026年8月')
    await userEvent.click(canvas.getByRole('button', { name: '今天' }))
    await expect(canvas.getByRole('heading', { level: 2 })).toHaveTextContent('2026年7月')
  },
}

// ── 5b. 狀態行為:「+N」清單開著(M15:需要點一下才看得到的狀態,用 play 打開)────────────────────
// 年度使用者大會那天一天 12 場:格子放不下 → 「+N」;點開 = 以那一格為中心的當天完整清單(calendar.spec.md「「+N」清單浮層」)。
// 清單超過上限(標題列 + 9 列 + 半列)→ 最後一列切在一半、只有清單捲、標題列不動。「場地布置」是場館排的、唯讀:跟別筆一樣點得開,詳情只能看。
const CONFERENCE_DAY = `${thisMonth}-22`
const conferenceEvents: CalendarEvent[] = [
  { id: 'c0', title: '大會週', start: `${thisMonth}-20`, end: `${thisMonth}-25`, color: 'purple', allDay: true },
  { id: 'c1', title: '場地布置(場館排定)', start: CONFERENCE_DAY, end: `${thisMonth}-23`, color: 'neutral', allDay: true, readOnly: true },
  { id: 'c2', title: '來賓報到', start: `${CONFERENCE_DAY}T08:30`, end: `${CONFERENCE_DAY}T09:00`, color: 'lime' },
  { id: 'c3', title: '開幕致詞', start: `${CONFERENCE_DAY}T09:00`, end: `${CONFERENCE_DAY}T09:20`, color: 'blue' },
  { id: 'c4', title: '主題演講:下一代工作流程', start: `${CONFERENCE_DAY}T09:30`, end: `${CONFERENCE_DAY}T10:30`, color: 'blue' },
  { id: 'c5', title: '產品新功能展示', start: `${CONFERENCE_DAY}T10:45`, end: `${CONFERENCE_DAY}T11:30`, color: 'green' },
  { id: 'c6', title: '午餐交流', start: `${CONFERENCE_DAY}T12:00`, end: `${CONFERENCE_DAY}T13:00`, color: 'orange' },
  { id: 'c7', title: '分組 A:自動化實戰', start: `${CONFERENCE_DAY}T13:30`, end: `${CONFERENCE_DAY}T14:30`, color: 'turquoise' },
  { id: 'c8', title: '分組 B:資料治理', start: `${CONFERENCE_DAY}T13:30`, end: `${CONFERENCE_DAY}T14:30`, color: 'turquoise' },
  { id: 'c9', title: '客戶座談', start: `${CONFERENCE_DAY}T15:00`, end: `${CONFERENCE_DAY}T16:00`, color: 'yellow' },
  { id: 'c10', title: '合作夥伴論壇', start: `${CONFERENCE_DAY}T16:15`, end: `${CONFERENCE_DAY}T17:00`, color: 'yellow' },
  { id: 'c11', title: '閉幕', start: `${CONFERENCE_DAY}T17:15`, end: `${CONFERENCE_DAY}T17:30`, color: 'blue' },
  { id: 'c12', title: '晚宴', start: `${CONFERENCE_DAY}T18:30`, end: `${CONFERENCE_DAY}T21:00`, color: 'red' },
  { id: 'c13', title: '媒體專訪', start: `${thisMonth}-23T10:00`, end: `${thisMonth}-23T11:00`, color: 'purple' },
]

// 只供量測(calendar-month-invariant.mjs 量「+N」清單的位置、寬高與捲動):讀者在展示「團隊行事曆:切換日、週、月、議程」切到「月」點開,數值寫在「狀態行為」
export const MoreListOpen: Story = {
  name: '狀態行為:「+N」清單開著',
  tags: ['test-only'],
  render: () => (
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas flex flex-col gap-2">
      <div data-story-notes>
        <TutorialList>
          <li><b>位置</b>:以「+N」那一格為中心(水平 + 垂直)蓋在格子上,碰到視窗邊推回、留 8;寬 = 格寬與浮層預設寬取大</li>
          <li><b>內容</b>:當天全部事件(含格內已畫出來的),順序與格內相同;跨日的「大會週」兩端都斷開、直角;唯讀的「場地布置」一樣點得開,詳情只能看</li>
          <li><b>標題列與內距</b>:標準浮層標題列、底下不畫分隔線,內文頂部 0;上下 12、列距 4(同格內)、左右 16</li>
          <li><b>高度</b>:標題列 + 9 列 + 半列;超過時最後一列切在一半,只有清單捲,標題列不動。Esc 關清單、焦點回「+N」</li>
        </TutorialList>
      </div>
      <div className="flex-1 min-h-0">
        <CalendarDemo events={conferenceEvents} defaultReferenceDate={now} today={now} locale={LOCALE} />
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    // 「+N」剛掛上時 Radix 會把它換成新的節點一次:PopoverAnchor 的 effect 把 hasCustomAnchor 翻成 true 之後,Trigger 不再包 PopperAnchor,
    // 元素型別變了、React 重掛(@radix-ui/react-popover 1.1.15 dist/index.mjs:39 / :99;同一次提交裡換,畫面不閃)。先抓到的若是被換掉的舊節點,
    // 點擊送不到 → 每一輪重抓「當下在畫面上的那一顆」點,點到清單開出來為止;清單已開就不再點(不會點第二次把它關掉)。
    const more = `[data-calendar-more="${CONFERENCE_DAY}"]`
    const opened = `[data-calendar-more-list="${CONFERENCE_DAY}"]`
    await waitFor(async () => {
      if (document.querySelector(opened)) return
      const button = canvasElement.querySelector<HTMLElement>(more)
      await expect(button?.isConnected).toBe(true)
      await userEvent.click(button as HTMLElement)
      await expect(document.querySelector(opened)).not.toBeNull()
    }, { timeout: 2_000 }) // 每一輪都要重抓、點、等清單掛上;預設 1 秒在電腦又慢又擠時走不完一輪。超過 2 秒才打開照樣報錯
    // 清單 = role=dialog(Popover),名稱 = 標題日期;列數 = 當天全部 13 筆(大會週 + 場地布置 + 11 場)。
    // 期望名稱在瀏覽器裡用規格的同一組 Intl 選項現算(calendar.spec.md「「+N」清單浮層」外殼):月日與星期之間有沒有空白隨 ICU 版本變
    //(Node ICU 78.2「7月22日週三」、Chromium 1217「7月22日 週三」),寫死字串會讓這則範例在另一個 ICU 上丟錯。
    const [y, m, d] = CONFERENCE_DAY.split('-').map(Number)
    const title = new Intl.DateTimeFormat(LOCALE, { month: 'long', day: 'numeric', weekday: 'short' }).format(new Date(y, m - 1, d))
    const list = await within(document.body).findByRole('dialog', { name: title })
    await expect(within(list).getAllByRole('listitem')).toHaveLength(13)
    // 唯讀的那一筆也是按鈕;沒有變成「新增事件」
    // 只驗「在、是按鈕」:清單剛掛上的頭幾格還在淡入(透明度 0),toBeVisible 會時好時壞
    await expect(within(list).getByRole('button', { name: /^場地布置/ })).toBeInTheDocument()
    await expect(within(document.body).queryByRole('dialog', { name: /^新增/ })).toBeNull()
  },
}

// ── 5c. 狀態行為:事件詳情開著(M15:點一下才看得到的狀態,用 play 打開)──────────────────────────────
// 點「設計審查」= 內建詳情浮層(calendar.spec.md「事件詳情浮層」):照 DS 子選單擺法開在事件右側、頂端對齊(右邊放不下才翻左);標題列放事件名稱、
// 可改時內文第一欄「標題」就地改;欄位的標籤在左(閱讀情境:標籤次要色);被點的那一段在詳情開著時維持滑過色。
const detailEvents: CalendarEvent[] = [
  { id: 'd1', title: '設計審查', start: `${thisMonth}-07T10:00`, end: `${thisMonth}-07T11:00`, color: 'blue', categoryId: 'meeting', location: '台北辦公室 3F 大會議室', description: '結帳頁改版第二輪:確認信用卡分期的金額顯示與錯誤訊息。' },
  { id: 'd2', title: 'Alex 休假', start: `${thisMonth}-20`, end: `${thisMonth}-23`, color: 'yellow', allDay: true, categoryId: 'leave' },
  { id: 'd3', title: '客戶會議', start: `${thisMonth}-24T15:00`, end: `${thisMonth}-24T16:00`, color: 'orange', categoryId: 'customer', location: '宏達工業 桃園廠' },
  // 有時段、過夜(開始 / 結束兩列各寫一天;2026-12-08 BL-353 起訖拆兩列,閘 DT-split 三種之一)
  { id: 'd4', title: '夜間部署', start: `${thisMonth}-09T22:00`, end: `${thisMonth}-10T01:00`, color: 'blue', categoryId: 'meeting' },
]
const DETAIL_CATEGORIES = [
  { id: 'meeting', name: '內部會議', color: 'blue' },
  { id: 'leave', name: '休假', color: 'yellow' },
  { id: 'customer', name: '客戶會議', color: 'orange' },
] as const satisfies readonly { id: string; name: string; color: CalendarEvent['color'] }[]

// 只供量測(calendar-month-invariant.mjs、layout-body-edges-invariant.mjs 量詳情的位置與內距):讀者在展示「團隊行事曆:切換日、週、月、議程」點事件,數值寫在「狀態行為」
export const DetailOpen: Story = {
  name: '狀態行為:事件詳情開著',
  tags: ['test-only'],
  render: () => (
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas flex flex-col gap-2">
      <div data-story-notes>
        <TutorialList>
          <li><b>位置</b>:與選單的子選單同一種擺法 —— 開在事件右側、頂端對齊、與事件隔 8;右邊放不下才翻到左側(例:靠右的 7/24「客戶會議」)</li>
          <li><b>寬與標題列</b>:寬 = 344(開始、結束各一列,進編輯也放得下);標題列放事件名稱、字和對話框標題一樣大(16),右側〔⋯〕〔×〕與標題同一條中線,標題列下不畫線;沒有儲存鈕,每一欄自己提交</li>
          <li><b>間距</b>:標題到第一欄、欄與欄、最後一欄到底、左右都是 16(兩種密度相同;按鈕與欄位大小跟著頁面密度)</li>
          <li><b>欄位</b>:標題(可改時才有;改完標題列跟著換)、開始、結束(各一列;改開始整筆跟著移)、全天(開關直接切)、地點、說明、類別,標籤在左、值對齊同一條線;產品可依事件只留其中幾欄、再接自己的欄位;Esc 一次關一層,焦點回打開它的那一段</li>
        </TutorialList>
      </div>
      <div className="flex-1 min-h-0">
        <CalendarDemo events={detailEvents} defaultReferenceDate={now} today={now} locale={LOCALE} categories={DETAIL_CATEGORIES} />
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const tile = within(canvasElement).getByRole('button', { name: /^設計審查，/ })
    await userEvent.click(tile)
    // 浮層的名字 = 事件標題本身(標題列 PopoverTitle 自動接 aria-labelledby)
    const detail = await within(document.body).findByRole('dialog', { name: '設計審查' })
    await expect(within(detail).getByText('開始')).toBeTruthy()
    await expect(within(detail).getByText('結束')).toBeTruthy()
    await expect(within(detail).getByText('台北辦公室 3F 大會議室')).toBeTruthy()
    await expect(tile).toHaveAttribute('data-detail-open')
  },
}

// ── 型別層:事件方塊點了開什麼(內建詳情 / 產品自己開,必擇一;calendar.spec.md「日期格與事件方塊:可點或唯讀」;typecheck:stories 量,不是範例、不匯出)──
// 每一行少了 @ts-expect-error 就是型別層沒擋(兩者同時傳 / 兩者都沒傳 / 詳情缺必填的 onEventChange 都要是型別錯)。
const noopTypeProbe = () => {}
const typedDetailProbe: CalendarEventDetail<CalendarEvent> = { onEventChange: noopTypeProbe }
void [
  // @ts-expect-error eventDetail 與 onEventClick 不能同時傳 —— 除非再帶 shouldOpenDetail(依事件分流,見下方 route-ok;calendar.spec.md「日期格與事件方塊:可點或唯讀」)
  <Calendar key="both" onCreateEvent={noopTypeProbe} onDateClick={noopTypeProbe} eventDetail={{ onEventChange: noopTypeProbe }} onEventClick={noopTypeProbe} />,
  // @ts-expect-error eventDetail 與 onEventClick 兩個都沒傳:事件會點了沒反應(calendar.spec.md「日期格與事件方塊:可點或唯讀」)
  <Calendar key="neither" onCreateEvent={noopTypeProbe} onDateClick={noopTypeProbe} />,
  // @ts-expect-error eventDetail 缺必填的 onEventChange(M23(f))
  <Calendar key="missing" onCreateEvent={noopTypeProbe} onDateClick={noopTypeProbe} eventDetail={{ isEditable: () => true }} />,
  // 正常寫法要能過
  <Calendar key="ok" onCreateEvent={noopTypeProbe} onDateClick={noopTypeProbe} eventDetail={{ onEventChange: noopTypeProbe }} />,
  // 依事件分流(2026-11-29):帶 shouldOpenDetail 時 onEventClick 必填(回 false 的那幾筆交給它;M23(f))
  // @ts-expect-error 帶 shouldOpenDetail 卻沒傳 onEventClick(2026-11-29 新增;M23(f))
  <Calendar key="route-missing" onCreateEvent={noopTypeProbe} onDateClick={noopTypeProbe} eventDetail={{ onEventChange: noopTypeProbe }} shouldOpenDetail={() => true} />,
  // @ts-expect-error 沒有 eventDetail 卻帶 shouldOpenDetail(分流只在有內建詳情時有意義;2026-11-29 新增,M23(f))
  <Calendar key="route-no-detail" onCreateEvent={noopTypeProbe} onDateClick={noopTypeProbe} shouldOpenDetail={() => true} onEventClick={noopTypeProbe} />,
  <Calendar key="route-ok" onCreateEvent={noopTypeProbe} onDateClick={noopTypeProbe} eventDetail={{ onEventChange: noopTypeProbe }} shouldOpenDetail={() => true} onEventClick={noopTypeProbe} />,
  // 用出口型別先宣告的詳情設定照樣能單獨傳(2026-11-29 規格核對:分流的判斷不放進 CalendarEventDetail,既有寫法不受影響)
  <Calendar key="typed-detail" onCreateEvent={noopTypeProbe} onDateClick={noopTypeProbe} eventDetail={typedDetailProbe} />,
  // 「新事件」二擇一(2026-11-29,calendar.spec.md 同段「新事件」那條【維持 U1】):onCreateEvent 或 hideCreate
  // @ts-expect-error onCreateEvent 與 hideCreate 不能同時傳(2026-11-29 新增;calendar.spec.md「新事件」U1)
  <Calendar key="create-both" hideCreate onCreateEvent={noopTypeProbe} onDateClick={noopTypeProbe} onEventClick={noopTypeProbe} />,
  // @ts-expect-error 兩個都不傳(不畫要明示 hideCreate,不能靠不傳回呼;2026-11-29 新增,calendar.spec.md「新事件」U1)
  <Calendar key="create-none" onDateClick={noopTypeProbe} onEventClick={noopTypeProbe} />,
  <Calendar key="create-hidden" hideCreate onDateClick={noopTypeProbe} onEventClick={noopTypeProbe} />,
]

// ── 5d. 狀態行為:從「+N」清單開詳情(清單留著、詳情開在旁邊)──────────────────────────────────────
// 只供量測(calendar-month-invariant.mjs 量兩層並存與 Esc 順序):讀者在展示「團隊行事曆:切換日、週、月、議程」切到「月」從清單點一筆
export const DetailFromMoreList: Story = {
  name: '狀態行為:從清單開詳情',
  tags: ['test-only'],
  render: () => (
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas flex flex-col gap-2">
      <div data-story-notes>
        <TutorialList>
          <li><b>兩層並存</b>:點清單裡的事件,詳情開在清單旁、水平貼著清單外緣、上緣對齊那一列;清單不關,那一列維持滑過色</li>
          <li><b>Esc 一次一層</b>:第一下關詳情(焦點回那一列),第二下關清單(焦點回「+N」);點清單上 = 只關詳情,點頁面 = 兩層都關</li>
        </TutorialList>
      </div>
      <div className="flex-1 min-h-0">
        <CalendarDemo events={conferenceEvents} defaultReferenceDate={now} today={now} locale={LOCALE} />
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const more = `[data-calendar-more="${CONFERENCE_DAY}"]`
    const opened = `[data-calendar-more-list="${CONFERENCE_DAY}"]`
    // 「+N」剛掛上時會被 Radix 換成新節點一次(見上一則 MoreListOpen 的註解):每一輪重抓當下那一顆點,點到清單開出來為止
    await waitFor(async () => {
      if (document.querySelector(opened)) return
      const button = canvasElement.querySelector<HTMLElement>(more)
      await expect(button?.isConnected).toBe(true)
      await userEvent.click(button as HTMLElement)
      await expect(document.querySelector(opened)).not.toBeNull()
    }, { timeout: 2_000 }) // 理由同上一則
    const list = document.querySelector<HTMLElement>(opened) as HTMLElement
    // 點捲在頂端就看得到的那一列(清單上限 9 列 + 半列)
    const row = within(list).getByRole('button', { name: /^開幕致詞，/ })
    await userEvent.click(row)
    await within(document.body).findByRole('dialog', { name: '開幕致詞' })
    // 清單還在
    await expect(document.querySelector(opened)).not.toBeNull()
    await expect(row).toHaveAttribute('data-detail-open')
  },
}

// ── 5e. 狀態行為:近午夜的短事件(要捲到底才看得到:一開始捲到 22:00)──────────────────────────────────
// 開始在 23:30 之後、不到 30 分的事件照 30 分畫成一整行,往下畫過 24:00、不壓回;時間格在 24:00 底下多留最晚那一塊超出的高度、24:00 那條線照畫
//(calendar-views.spec.md「事件方塊」位置【MIDNIGHT-EXTEND(定)】)。7/18 沒有近午夜的短事件:不多留(日檢視切過去看)。
const lateDay = (day: number, time: string) => `${thisMonth}-${String(day).padStart(2, '0')}T${time}`
const lateNightEvents: CalendarEvent[] = [
  { id: 'n1', title: '夜間備份檢查', start: lateDay(12, '23:30'), end: lateDay(12, '23:45'), color: 'blue' },
  { id: 'n2', title: '值班交接', start: lateDay(13, '23:40'), end: lateDay(13, '23:50'), color: 'blue' },
  { id: 'n3', title: '跨夜部署', start: lateDay(14, '23:50'), end: lateDay(15, '00:40'), color: 'purple' },
  { id: 'n4', title: '資料庫維護通知', start: lateDay(15, '23:50'), end: lateDay(16, '00:00'), color: 'turquoise' },
  { id: 'n5', title: '日報上傳截止', start: lateDay(16, '23:55'), end: lateDay(16, '23:55'), color: 'red' },
  { id: 'n6', title: '發版檢討', start: lateDay(17, '23:00'), end: lateDay(17, '23:30'), color: 'blue' },
  { id: 'n7', title: '上線確認', start: lateDay(17, '23:45'), end: lateDay(18, '00:00'), color: 'purple' },
  { id: 'n8', title: '週末巡檢', start: lateDay(18, '21:00'), end: lateDay(18, '22:00'), color: 'blue' },
]

// 只供量測(calendar-month-invariant.mjs 量近午夜短事件的位置與高度):極端時刻,不是一般讀者的情境。
// 短事件至少占半小時:7 月 16 日的日報截止時間是 23:55 → 週檢視在午夜線下多留 25 分鐘的高度;日檢視只算當天超出的部分。
export const LateNightShortEvents: Story = {
  name: '狀態行為:近午夜的短事件',
  tags: ['test-only'],
  args: { flush: false, defaultView: 'week' },
  argTypes: {
    flush: { control: 'boolean' },
    defaultView: { control: 'radio', options: ['week', 'day'] },
  },
  render: (args) => (
    <div data-layout-body="fill" className={args.flush ? 'h-screen bg-canvas' : 'h-screen px-[var(--layout-space-loose)] bg-canvas'}>
      <CalendarDemo
        key={args.defaultView}
        events={lateNightEvents}
        defaultReferenceDate={now}
        today={now}
        locale={LOCALE}
        views={['day', 'week']}
        defaultView={args.defaultView === 'day' ? 'day' : 'week'}
        scrollTime="22:00"
        flush={args.flush}
      />
    </div>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <div className="p-[var(--layout-space-loose)]">
      <ExampleSection title="無障礙設計" paragraph>
        <DocText><b>月檢視</b>使用 <code>grid</code>，以月份命名。星期列為 <code>columnheader</code>，每週一個 <code>row</code>，每天一個 <code>gridcell</code>。日期按鈕讀出完整日期和事件數，今天另標 <code>aria-current="date"</code>。用 <code>labels</code> 覆寫讀屏文字。</DocText>
        <TutorialList>
          <li>工具列與月曆各占一個 Tab 停靠點。工具列用左右鍵移動，上下鍵切換檢視。</li>
          <li>月曆先停在今天，今天不在本月時停在月初。左右鍵移動一天，上下鍵移動一週。Home 和 End 到該週第一個或最後一個可見日。隱藏週末後，從週五往右會到下週一。</li>
          <li>Page Up 和 Page Down 切月，搭配 Shift 切年。若目標月份沒有同一日，移到月底。</li>
          <li>按 Enter 或空白鍵觸發 <code>onDateClick</code>。唯讀日期的焦點在格子上，按 Enter 或 F2 進入事件。</li>
          <li>顯示週數時，週次是 <code>rowheader</code>。啟用週檢視後，從該週第一天按左鍵可移到週次按鈕，再按 Enter 切換。</li>
          <li>載入時標示 <code>aria-busy="true"</code>，隱藏骨架的讀屏內容，暫不朗讀事件數。</li>
        </TutorialList>
        <DocText><b>週與日檢視</b>用左右鍵切換日期，上下鍵每次移動半小時。從第一格往上可到全天列，再往上是星期列。議程使用 <code>list</code>，依日期分組。</DocText>
        <DocText><b>年檢視</b>整塊是 <code>group</code>，名稱含年份。每個月是一張 <code>grid</code>。日期讀出完整日期和事件數，沒有事件就只讀日期。</DocText>
        <TutorialList>
          <li>每個月有兩個 Tab 停靠點，先月份名稱，再日期。日期停在今天，沒有今天的月份停在 1 日。</li>
          <li>方向鍵、Home、End、Page Up 和 Page Down 只在同一個月裡移動，到月初或月底就停。</li>
          <li>按 Enter 開啟當天清單，焦點移進清單。按 Esc 關閉清單並回到那一天。清單右上的日曆圖示切到日檢視。</li>
        </TutorialList>
        <DocText><b>事件導覽</b>按 F2 進入當天事件，用方向鍵逐筆移動。事件按鈕讀出標題和時間或日期，全天事件另讀「全天」。唯讀的事件也一樣。</DocText>
        <TutorialList>
          <li>Enter 或空白鍵開啟詳情或觸發 <code>onEventClick</code>。跨日事件按 F2 或 Esc 返回進入時的日期。</li>
          <li>「+N」以 <code>aria-haspopup="dialog"</code> 和 <code>aria-expanded</code> 標記清單，讀出完整日期和隱藏筆數。開啟後聚焦第一筆事件。</li>
          <li>Tab 在清單內循環。Esc 依序關閉欄位面板、結束編輯、關閉詳情並回到事件，再關閉清單並回到「+N」。點選外部則保留點選位置的焦點。</li>
          <li>日期按鈕和事件的焦點框向外 2px。唯讀日期格與清單列向內畫框，避開格線與捲動區邊界。</li>
        </TutorialList>
        <DocText><b>對比限制</b> 文字的 AA 門檻為 4.5:1，介面圖形為 3:1。淺色主題有五種淡底上的文字未達門檻（綠 3.70、黃 2.45、橘 3.82、琥珀 3.10、萊姆 2.78）。鄰月日期的 <code>--fg-muted</code> 為 3.36:1。</DocText>
      </ExampleSection>
    </div>
  ),
}
