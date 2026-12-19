// @anatomy-exempt: anatomy specs / token 對照表格用 raw <table>,非業務資料表。業務資料表才用 <DataTable>。
// @anatomy-rationale:
//   SizeMatrix N/A — Calendar 是看事件的頁面畫布(月 / 週 / 日 / 議程四種檢視),沒有 size 參數(密度只經 token 影響,calendar.spec.md「Anatomy N/A rationale」)。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { Calendar, type CalendarEvent, type CalendarEventDetail } from './calendar'
import { CalendarDemo } from './_calendar-demo'
import { CATEGORICAL_HUES, type CategoricalColor } from '@/design-system/tokens/categorical-color'
import { H3, Desc, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'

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
  { id: 'e1', title: '設計審查', start: `${thisMonth}-05T10:00`, end: `${thisMonth}-05T11:00`, color: 'blue' },
  { id: 'e2', title: '衝刺規劃會議', start: `${thisMonth}-08T14:00`, end: `${thisMonth}-08T15:30`, color: 'blue' },
  { id: 'e3', title: '版本發布截止', start: `${thisMonth}-12T18:00`, end: `${thisMonth}-12T18:00`, color: 'red' },
  { id: 'e4', title: '季度檢討', start: `${thisMonth}-18T14:00`, end: `${thisMonth}-18T16:00`, color: 'green' },
  { id: 'e5', title: 'Alex 休假', start: `${thisMonth}-20`, end: `${thisMonth}-23`, color: 'yellow', allDay: true },
  { id: 'e6', title: '機房搬遷', start: `${thisMonth}-24`, end: `${thisMonth}-28`, color: 'red', allDay: true },
]

// 日期格二擇一、事件方塊三擇一:可點就接回調(型別層必填;事件方塊是 eventDetail 內建詳情或 onEventClick),不可點就寫 readOnlyDates / readOnlyEvents
//(calendar.spec.md「日期格與事件方塊:可點或唯讀」)。右上角「新事件」是全域新增入口,onCreateEvent 與 hideCreate(頁面已有新增入口)二擇一(同段「新事件」那條,M23(f))。
// 規格頁的可點範例也給**真的結果**(CalendarDemo:點事件開內建詳情、點日期 / 新事件開「新增事件」對話框、送出跳 Toast),與展示頁同一個示範殼。

// class 說明字串拆成片段再接起來:讀者看得到 {color} 佔位,Tailwind 掃描原始碼時也不會撿到一個不合法的任意值 class。
// 事件列 = Tag md(calendar.spec.md「間距」):高 h-[var(--tag-height-md)] 24、text-body 14px font-normal;字左緣 8(兩種長相同一條線)
// 長條(全天 / 跨日):文字內距 8 = 外層 4 + 文字 4(兩層都讀 --calendar-gap)
const BAR_EVENT_CLASS_GUIDE = [
  'bg-[var(--color-', '{color}', '-1)] · text-[var(--color-', '{color}',
  '-7)] · rounded-md · h-[var(--tag-height-md)] · 外層 px-[var(--calendar-gap)] + 文字 px-[var(--calendar-gap)] · text-body · font-normal · truncate',
].join('')
// 有時段:透明列 + 色條(寬 --calendar-accent-w 2、離列左 / 上 / 下各 --calendar-accent-inset 2、高 = 列高 − 4、rounded-sm;與有底色長相的來源色條同一套【BAR-2PX(定)】)+ 間隔 4 + 時間 + 標題
const TIMED_EVENT_CLASS_GUIDE = [
  '無底 · 色條 bg-[var(--color-', '{color}', '-6)] w-[var(--calendar-accent-w)] self-stretch my-[var(--calendar-accent-inset)] ms-[var(--calendar-accent-inset)] rounded-sm · gap-[var(--calendar-gap)] · 右內距 pe-[var(--calendar-text-inset)] 8 · 時間 text-fg-secondary · 標題 text-foreground',
].join('')
const BAR_HOVER_CLASS_GUIDE = [
  'hover:bg-[var(--color-', '{color}', '-2)]',
].join('')

// 元件檢閱器的週起始日選項(0 = 週日 … 6 = 週六;不選 = 從語系推)
const WEEK_START_LABELS: Record<string, string> = { 0: '0 週日', 1: '1 週一', 2: '2 週二', 3: '3 週三', 4: '4 週四', 5: '5 週五', 6: '6 週六' }
const WEEK_START_OPTIONS = [0, 1, 2, 3, 4, 5, 6]

// ── 1. 元件總覽 ────────────────────────────────────────────────────────────────
// 部位與參數速查照 calendar.spec.md「月檢視 › Anatomy」與「API(第一段)」;浮層兩個部位點了才出現,畫面在「狀態行為」那幾則
const OVERVIEW_PARTS: [string, string][] = [
  ['工具列', '在格子區的框外、一列小尺寸控件:左〔今天〕〔‹〕〔›〕+ 月份標題,右〔+ 新事件〕(頁面明示新增入口由頁面提供時才不畫);到格子區隔 tight'],
  ['格子區外框', '只圍星期列與週列(同表格的框只圍表格);預設不貼邊、一定有框;flush(貼邊)時格子區貼齊容器左右下、不畫框、格線保留'],
  ['星期列', '格陣第一列,文字置中、次要字色、不畫底色與直線,底線保留;窄寬時縮成一個字'],
  ['週數欄', '選用(showWeekNumbers),左側 33 寬,週數放在與日期框同一個 24 框裡'],
  ['日期框', '24 × 24、左上;今天實心底;每月 1 號寫「7月1日」'],
  ['全天 / 跨日長條', '類別淡底,可橫跨多格、換週切段,斷開那端直角'],
  ['有時段事件', '無底:色條 + 開始時間(灰)+ 標題'],
  ['「+N」', '放不下時最後一列換成它,與事件同高;點了開當天清單'],
  ['清單 / 詳情浮層', '點「+N」/ 點事件才出現(見「狀態行為」的三則開著的範例)'],
]
const OVERVIEW_PROPS: [string, string, string][] = [
  ['events', '—', '事件陣列;end 一律不含'],
  ['onDateClick / readOnlyDates', '二擇一', '日期格可點(在這天新增)或唯讀'],
  ['eventDetail / onEventClick / readOnlyEvents', '三擇一', '內建詳情、產品自己開、或整個月曆的事件唯讀;再帶 shouldOpenDetail 時內建詳情與 onEventClick 並用(依事件分流)'],
  ['onCreateEvent / hideCreate', '二擇一', '右上角「新事件」;頁面已有新增入口時明示不畫'],
  ['renderEventTile', '—', '自訂事件方塊,只佔一列'],
  ['loading', 'false', '格內骨架'],
  ['hideWeekends / showWeekNumbers', 'false', '隱藏週末 / 左側週數欄'],
  ['moreListMaxHeight', '9 列 + 半列', '「+N」清單的高度上限,只能往更矮調'],
  ['locale / weekStartsOn', "'zh-TW' / 從語系推", '標題、星期名、時間格式與週起始日'],
  ['eventTimeFormat', '跟語系(zh-TW 12 小時)', '事件開始時間的寫法'],
  ['eventDateFormat', 'DatePicker 預設日期寫法 + locale', '詳情開始 / 結束兩欄(與議程跨日時刻)的日期段寫法;值同 DatePicker 的 formatOptions + locale'],
  ['labels', '繁中', '讀屏字串(CalendarLabels)'],
  ['moreLabel', '+N', '「+N」的計數文字'],
  // 第二段(2026-11-28,calendar-views.spec.md「API」)
  ['views / view / defaultView / onViewChange', "['month']", '開哪幾種檢視(月 / 週 / 日 / 議程)、目前是哪一種;兩種以上才畫檢視切換'],
  ['scrollTime / agendaDayCount', "'07:00' / 7", '週 / 日一開始捲到的時刻 / 議程一次列幾天'],
]

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    // 外層 = 沒有頁首的內容區(body):上下由容器照 layoutSpace.spec.md 自己判 —— 頂規則 2(第一個是月曆工具列的按鈕與右欄小標 → tight);
    // 底規則 4:最後一塊是右欄的說明表(一般元素,比左欄月曆長)→ 撐滿的容器底 bottom 48【AI 推導 2026-11-29:照規則落地,修前四邊手寫 loose】
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas flex gap-[var(--layout-space-loose)]">
      <div className="flex-1 min-w-0">
        <CalendarDemo events={sampleEvents} defaultReferenceDate={now} today={now} locale={LOCALE} />
      </div>
      {/* 右欄不設捲動:捲動區沒有可聚焦的東西時鍵盤捲不到(axe scrollable-region-focusable),內容比視窗高就整頁捲 */}
      <div className="w-80 shrink-0 flex flex-col gap-[var(--layout-space-loose)]">
        <div>
          <H3>部位</H3>
          <table className="text-caption border-collapse">
            <tbody>
              {OVERVIEW_PARTS.map(([part, note]) => (
                <tr key={part}><Td>{part}</Td><Td>{note}</Td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <div>
          <H3>參數速查</H3>
          <table className="text-caption border-collapse">
            <thead><tr><Th>參數</Th><Th>預設</Th><Th>說明</Th></tr></thead>
            <tbody>
              {OVERVIEW_PROPS.map(([prop, def, note]) => (
                <tr key={prop}><Td mono>{prop}</Td><Td>{def}</Td><Td>{note}</Td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  ),
}

// ── 2. 元件檢閱器 ────────────────────────────────────────────────────────────
export const Inspector: Story = {
  name: '元件檢閱器',
  parameters: {
    docs: { description: { story: '右側控制面板切換已實作的參數:外殼、週起始日、語系、隱藏週末、週數欄、載入中、唯讀事件,以及開哪幾種檢視(views,勾兩種以上工具列才出現切換)、從哪一種開始、週 / 日一開始捲到的時刻、議程一次列幾天。拖選新增、時區與 size 還沒做,不開參數(calendar-views.spec.md「實作狀態」)。' } },
    layout: 'fullscreen',
  },
  // weekStartsOn 預設不傳 = 從語系推(zh-TW / en-US / ja-JP / en-IL 週日、en-GB 週一;calendar.spec.md「資料語意」週起始日【WS(定)】)。
  // 三個選用設定預設關(calendar.spec.md「API(第一段)」);en-IL = 週末是週五、週六的語系(CLDR),開 hideWeekends 時藏的是那兩天。
  // readOnlyEvents:事件方塊整個唯讀(長條與有時段的列都不亮、不是按鈕;calendar.spec.md「日期格與事件方塊:可點或唯讀」)。
  args: {
    locale: LOCALE,
    events: sampleEvents,
    today: now,
    hideWeekends: false,
    showWeekNumbers: false,
    loading: false,
    readOnlyEvents: false,
    flush: false,
    // 檢視(calendar-views.spec.md「API」):預設只有月 = 元件不傳 views 時的樣子;勾兩種以上才畫切換鈕
    views: ['month'],
    defaultView: 'month',
    scrollTime: '07:00',
    agendaDayCount: 7,
  },
  argTypes: {
    views: { control: 'check', options: ['day', 'week', 'month', 'agenda'] },
    defaultView: { control: 'select', options: ['month', 'week', 'day', 'agenda'] },
    scrollTime: { control: 'select', options: ['00:00', '07:00', '09:00', '13:00'] },
    agendaDayCount: { control: { type: 'number', min: 1, max: 31, step: 1 } },
    readOnlyEvents: { control: 'boolean' },
    // 外殼(calendar.spec.md「外殼」【FRAME-FLUSH(定)】):flush = 貼邊(容器那三邊不給內距、工具列自己帶 loose、不畫框);關 = 有框
    flush: { control: 'boolean' },
    // 帶 mapping(數字對數字):沒有 mapping 時 Storybook 依元件型別轉換網址參數(?args=weekStartsOn:1),這個聯集型別轉不過去、整個參數被丟掉(實測)
    weekStartsOn: { control: { type: 'select', labels: WEEK_START_LABELS }, options: WEEK_START_OPTIONS, mapping: Object.fromEntries(WEEK_START_OPTIONS.map((n) => [n, n])) },
    locale: { control: 'select', options: ['en-US', 'en-GB', 'en-IL', 'zh-TW', 'ja-JP'] },
    hideWeekends: { control: 'boolean' },
    showWeekNumbers: { control: 'boolean' },
    loading: { control: 'boolean' },
    titleAs: { control: 'radio', options: ['h1', 'h2', 'h3'] },
    events: { control: 'object' },
  },
  // 可點模式的三個回調由示範殼接上(點得出真的結果);Controls 只切外觀與資料
  // 外層 = 沒有頁首的內容區(body):上下由容器照 layoutSpace.spec.md 自己判(頂規則 2:第一個是工具列的按鈕 → tight;
  // 底規則 4:不貼邊格子區 bounded → loose、貼邊 unbounded → 0);左右照規則 1:不貼邊外層給 loose,
  // 貼邊外層不給(格子區貼齊容器邊、工具列自己帶 loose;calendar.spec.md「外殼」貼邊擺法)
  render: (args) => (
    <div data-layout-body="fill" className={args.flush ? 'h-screen bg-surface' : 'h-screen px-[var(--layout-space-loose)] bg-canvas'}>
      <CalendarDemo
        // defaultView / scrollTime 只在掛載(與切檢視)時用:控制面板換了就重新掛載,畫面才跟著換
        key={`${args.defaultView}|${args.scrollTime}|${(args.views ?? []).join(',')}`}
        views={args.views && args.views.length > 0 ? args.views : undefined}
        defaultView={args.views?.includes(args.defaultView ?? 'month') ? args.defaultView : undefined}
        scrollTime={args.scrollTime}
        agendaDayCount={args.agendaDayCount}
        defaultReferenceDate={now}
        today={args.today}
        events={args.events}
        weekStartsOn={args.weekStartsOn}
        locale={args.locale}
        titleAs={args.titleAs}
        hideWeekends={args.hideWeekends}
        showWeekNumbers={args.showWeekNumbers}
        loading={args.loading}
        readOnlyEvents={args.readOnlyEvents}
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
      <div className="p-[var(--layout-space-loose)] bg-canvas flex flex-col gap-10">
        <div>
          <H3>事件類別色</H3>
          <Desc>
            事件顏色用 12 種類別色,和 Tag / Avatar 共用同一套色盤
            (blue / green / deep-orange / yellow / red / orange / amber / lime / turquoise / indigo / purple / magenta),
            另有不屬於任何類別的 neutral(中性灰,例:全公司的假日)。
            顏色代表「這是哪一類事件」(同一個團隊 / 同一個專案),不是嚴重程度。每個色名對應一個色相,紅與橘各自獨立、可清楚區分。
            每一天上面是全天事件(類別淡底長條、字是同色深一階),下面是有時段事件(無底、左側類別色條 + 灰色的開始時間 + 主色標題);
            neutral 的長條是 --secondary 底 + 主色字,色條是 --color-neutral-9。
          </Desc>
          {/* 給明確高度(同設計原則「唯讀的日期格與事件」的整月示範):不給高度時週列照內容排開,每格只有格最小高 61、很擠;
              560 時整月五週都看得到、不用捲 */}
          <div className="h-[560px]">
            <CalendarDemo events={colorEvents} defaultReferenceDate={now} today={now} locale={LOCALE} />
          </div>
        </div>

        <div>
          <H3>日期格視覺 token</H3>
          <Desc>月檢視日期格的狀態色彩與幾何。格內所有空隙 = 4(元件內變數 --calendar-gap)、事件列 = Tag md 24;每一週等高、平分格陣高度,格最小高 61;7 欄等分。</Desc>
          <div className="overflow-x-auto">
            <table className="text-caption border-collapse">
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
                  <Td mono>grid-template-rows: repeat(週數, minmax(var(--calendar-cell-min-h), 1fr))(最小 61px)</Td>
                  <Td>每一週等高、平分格陣高度,不被內容撐高;格最小高 = 上內距 4 + 日期框 24 + 4 + 一列 24 + 下內距 4 + 格線 1(底線畫在格高裡面)。每格放幾列依量到的格高算,放不下的由最後一列的「+N」取代,列不壓扁(事件列一律 24)。容器比「週數 × 61」還矮時週列在格陣裡捲,工具列與星期列不捲</Td>
                </tr>
                <tr>
                  <Td>格子內距 / 列距</Td>
                  <Td mono>p-[var(--calendar-gap)] · gap-[var(--calendar-gap)](4px)</Td>
                  <Td>格邊到事件列 = 事件列到事件列 = 日期框到第一列 = 4(四邊等距)</Td>
                </tr>
                <tr>
                  <Td>星期列</Td>
                  <Td mono>role=row(格陣第一列)· columnheader p-[var(--calendar-gap)] · 內容 h-[var(--tag-height-md)] · text-body font-medium text-fg-secondary · 無底色 · 只畫底線 border-b border-divider</Td>
                  <Td>列高 32 = 4 + 24 + 4(與日期列同一個列高單位);看得見的字「週日」,讀屏名稱「星期日」</Td>
                </tr>
                <tr>
                  <Td>欄寬</Td>
                  <Td mono>grid-template-columns: [週數欄] repeat(看得見的日子數, minmax(0, 1fr))</Td>
                  <Td>看得見的日子等分(平常 7 欄;隱藏週末時少那幾欄)。星期列與週列讀同一個欄設定,欄寬一致</Td>
                </tr>
                <tr>
                  <Td>日期框</Td>
                  <Td mono>h-[var(--tag-height-md)] · min-w-[var(--tag-height-md)] · rounded-full · text-body · font-medium(左上)</Td>
                  <Td>左上角,高 24(= 一列的高)、離格頂 4、離格左 4;每月 1 號顯示「7月1日」(Intl month short + day),其他日子只寫數字</Td>
                </tr>
                <tr>
                  <Td>今天(日期數字)</Td>
                  <Td mono>bg-info · text-on-emphasis · rounded-full · h-[var(--tag-height-md)] min-w-[var(--tag-height-md)] · px-[var(--calendar-text-inset)] · text-body font-medium</Td>
                  <Td>info 實心底,高 24;比 24 寬(今天、「7月1日」)時左右內距 8 = 4 + 4;今天剛好是 1 號時實心底包住整段字</Td>
                </tr>
                <tr>
                  <Td>非當月格</Td>
                  <Td mono>text-fg-muted · 無底色</Td>
                  <Td>上/下月溢出日期只用淡字區分;格子跟當月一樣可點、滑過一樣不變色(同 DateGrid 鄰月日子)</Td>
                </tr>
                <tr>
                  <Td>滑過日期格</Td>
                  <Td mono>cursor-pointer · 無滑過底色</Td>
                  <Td>日期格可點時:滑過格子不變色,只有手形游標提示「點了在這天新增」。指到事件上只有事件自己變;指到唯讀的事件上游標是箭頭、點了什麼都不發生。鍵盤焦點框照舊</Td>
                </tr>
                <tr>
                  <Td>唯讀的格(readOnlyDates)</Td>
                  <Td mono>無 cursor-pointer · 日期數字為 span(同字級、同今天 pill)· 格子 focus-visible:focus-ring-inset</Td>
                  <Td>沒有「點日子新增」時宣告:格子不是點擊目標、日期數字不是按鈕、游標不變(箭頭);鍵盤停靠點改為格子本身,方向鍵照常</Td>
                </tr>
                <tr>
                  <Td>週末(hideWeekends)</Td>
                  <Td mono>週末不加底;hideWeekends → 那幾欄不畫</Td>
                  <Td>週末 = 語系的週末(zh-TW 週六、週日;en-IL 週五、週六),開了以後那幾欄與星期列一起拿掉,只落在週末的事件不畫;鍵盤跳過被藏的日子</Td>
                </tr>
                <tr>
                  <Td>週數欄(showWeekNumbers)</Td>
                  <Td mono>寬 calc(2 × var(--calendar-gap) + var(--tag-height-md) + var(--calendar-grid-line)) · p-[var(--calendar-gap)] · 週數框 h-[var(--tag-height-md)] min-w-[var(--tag-height-md)](同日期框)· text-body font-normal text-fg-secondary tabular-nums</Td>
                  <Td>左側獨立窄欄,與日期格同一套:格子內距 4、週數放在與日期框同一個 24 寬的框裡置中,欄寬 = 4 + 24 + 4 + 格線 1 = 33,週數與日期數字離格線同一套算法;欄頭「週」上下左右置中,跟著星期列不畫底色;格線同日期格。週數格是 rowheader;沒開週檢視時不是操作目標,開了週檢視裡面的週數是按鈕(點整格或按 Enter 切到那一週的週檢視),不另畫滑過樣式</Td>
                </tr>
                <tr>
                  <Td>載入中(loading)</Td>
                  <Td mono>Skeleton · h-[var(--tag-height-md)] · w-full · aria-hidden;格陣 aria-busy</Td>
                  <Td>每格事件區換成一條與事件列同高的骨架,不畫事件與「+N」;日期數字照畫、仍可點空白新增</Td>
                </tr>
                <tr>
                  <Td>窄寬度</Td>
                  <Td mono>欄寬 ≤ 60(calendar-geometry.ts CALENDAR_NARROW_COLUMN_MAX_PX)</Td>
                  <Td>星期縮成一個字(Intl weekday narrow,zh-TW「日」)、每月 1 號只顯示「1」、有時段事件拿掉開始時間(只留色條與標題);只看欄寬、不看視窗寬</Td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <H3>事件視覺 token</H3>
          <Desc>事件的長相由「全天 / 跨日」或「有時段」決定,顏色由 event <code>color</code> 欄位決定(categorical-color.ts:長條 CAT_EVENT、唯讀長條 CAT_SUBTLE、色條 CAT_ACCENT、neutral CAT_EVENT_NEUTRAL)。兩種長相的字左緣都離列左緣 8,在同一條線上。</Desc>
          <div className="overflow-x-auto">
            <table className="text-caption border-collapse">
              <thead>
                <tr>
                  <Th>情境</Th>
                  <Th>Token / Class</Th>
                  <Th>說明</Th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <Td>全天 / 跨日長條</Td>
                  <Td mono>{BAR_EVENT_CLASS_GUIDE}</Td>
                  <Td>類別淡底(step-1)+ 同色深一階的字(step-7),不帶色條;同一天排在有時段事件之前;多日事件畫成一條橫跨多格的長條,換週切段、第二段起重複標題,斷開那一端直角(只有真正的起點與終點圓角)。只有日期、沒寫 allDay 的事件也當全天。有時段但滿 24 小時的事件也畫成長條,含開始那天的那一段標題前加開始時間。色名必須 1:1 對應 <code>--color-{'{hue}'}-*</code>,零 offset(red → <code>--color-red-*</code>、orange → <code>--color-orange-*</code> 各自獨立,不接 deep-orange)</Td>
                </tr>
                <tr>
                  <Td>有時段事件(未滿 24 小時)</Td>
                  <Td mono>{TIMED_EVENT_CLASS_GUIDE}</Td>
                  <Td>無底的一列:左側色條(寬 2、離列左 / 上 / 下各 2、高 = 列高 − 4、圓角;與有底色長相的來源色條同一套)、間隔 4,接開始時間(灰,text-fg-secondary)與標題(主色,text-foreground);時間依 locale(zh-TW「上午10:00」)、可用 eventTimeFormat 換格式。欄寬 ≤ 60 時拿掉時間。圓角只在滑過 / 焦點時看得見</Td>
                </tr>
                <tr>
                  <Td>neutral(不屬於任何類別)</Td>
                  <Td mono>長條 bg-secondary · text-foreground · hover:bg-secondary-hover;色條 bg-[var(--color-neutral-9)]</Td>
                  <Td>例:全公司的假日。長條用 --secondary 底(與 Tag neutral 同),滑過換它自己的下一階 --secondary-hover;唯讀時只有底與字</Td>
                </tr>
                <tr>
                  <Td>滑過(可點時)</Td>
                  <Td mono>長條 {BAR_HOVER_CLASS_GUIDE} · 有時段 hover:bg-neutral-hover</Td>
                  <Td>長條換同色濃一階(淺色變深、深色變亮);有時段的透明列換透明底的配對 --neutral-hover;格子本身不變色;瞬間切換、不做過渡</Td>
                </tr>
                <tr>
                  <Td>唯讀的事件(readOnlyEvents / 單筆 readOnly)</Td>
                  <Td mono>長條同上色、不帶 hover(CAT_SUBTLE)· 有時段列不亮 · 無 cursor-pointer</Td>
                  <Td>事件沒有詳情可開時宣告:方塊不亮、不是按鈕、不進格內導覽(F2 找不到它);指在它上面游標是箭頭(點了什麼都不發生);截斷時仍有提示</Td>
                </tr>
                <tr>
                  <Td>放不下的格</Td>
                  <Td mono>「+N」原生按鈕 · 第 k 列 · h-[var(--tag-height-md)] · px-[var(--calendar-text-inset)] · rounded-md · text-body · text-fg-secondary · hover:bg-neutral-hover · cursor-pointer</Td>
                  <Td>每格放幾列(k)依格高;放不下時最後一列換成「+N」(N = 這一格沒畫出來的筆數,看車道不看筆數),與事件列同高 24。點它以那一格為中心展開當天全部事件,不會在這天新增;鍵盤從日期按 F2 進格,方向鍵走到「+N」(排在這一天的事件之後)再按 Enter</Td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    )
  },
}

// ── 5. 狀態行為 ─────────────────────────────────────────────────────────────
export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas flex flex-col gap-2">
      <div className="text-body text-fg-muted space-y-1" data-story-notes>
        <div>• <b>今天</b>:日期數字加 <code>bg-info text-on-emphasis rounded-full</code> 實心底</div>
        <div>• <b>非當月格</b>:前後月日期數字走淡字 <code>text-fg-muted</code>,格子不加底色(跟當月格一樣可點、滑過一樣不變色)</div>
        <div>• <b>放不下的格</b>:每格放幾列依格高;放不下時最後一列換成「+N」,點它展開當天清單(見下一則「「+N」清單開著」)</div>
        <div>• <b>跨日事件</b>:一條橫跨多格的長條,換週切段,斷開那一端直角(「Alex 休假」7/20–7/22、「機房搬遷」7/24–7/27)</div>
        <div>• <b>事件滑過</b>:長條切同色濃一階(淺色變深、深色變亮)<code>hover:bg-{'{color}'}-2</code>(如 blue → <code>--color-blue-2</code>);有時段的透明列換 <code>--neutral-hover</code>;都帶 <code>cursor-pointer</code></div>
        <div>• <b>兩種長相</b>:全天 / 跨日 = 類別淡底長條;有時段 = 無底一列「色條 + 開始時間 + 標題」(「設計審查」7/5 上午10:00)</div>
        <div>• <b>空白格</b>:無事件保持純底色,點擊觸發 onDateClick</div>
        <div>• <b>日期格滑過</b>:格子不變色,只有手形游標(點了在那天新增);指在可點的事件上只有事件自己變;指在唯讀的事件上(例:展示頁「團隊行事曆」7/3 的公司創立紀念日)游標是箭頭、點了什麼都不發生</div>
        <div>• <b>唯讀</b>(<code>readOnlyDates</code> / <code>readOnlyEvents</code>,各自宣告):格子不是點擊目標(游標是箭頭)、日期數字不是按鈕;事件方塊不亮、不是按鈕、游標是箭頭;鍵盤仍可在格陣內走動(見<StoryLink kind="Design System/Components/Calendar/設計原則" name="唯讀的日期格與事件">設計原則 — 唯讀的日期格與事件</StoryLink>);右上角「新事件」是全域新增入口,唯讀時照樣在</div>
      </div>
      <div className="flex-1 min-h-0">
        <CalendarDemo events={sampleEvents} defaultReferenceDate={now} today={now} locale={LOCALE} />
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // 今天的日期鈕:名稱 = 「今天,」+ 完整日期 + 筆數(calendar.spec.md「A11y 預設」),帶 aria-current="date"、實心底
    const today = canvas.getByRole('button', { name: /^今天,2026年7月15日 星期三,/ })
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
// 清單超過上限(標題列 + 9 列 + 半列)→ 最後一列切在一半、只有清單捲、標題列不動。「場地布置」是場館排的、唯讀:照樣列出、是純文字。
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

export const MoreListOpen: Story = {
  name: '狀態行為:「+N」清單開著',
  render: () => (
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas flex flex-col gap-2">
      <div className="text-body text-fg-muted space-y-1" data-story-notes>
        <div>• <b>位置</b>:以「+N」那一格為中心(水平 + 垂直)蓋在格子上,碰到視窗邊推回、留 8;寬 = 格寬與浮層預設寬取大</div>
        <div>• <b>內容</b>:當天全部事件(含格內已畫出來的),順序與格內相同;跨日的「大會週」兩端都斷開、直角;唯讀的「場地布置」照樣列出、是純文字</div>
        <div>• <b>標題列與內距</b>:標準浮層標題列、底下不畫分隔線,內文頂部 0;上下 12、列距 4(同格內)、左右 16</div>
        <div>• <b>高度</b>:標題列 + 9 列 + 半列;超過時最後一列切在一半,只有清單捲,標題列不動。Esc 關清單、焦點回「+N」</div>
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
    })
    // 清單 = role=dialog(Popover),名稱 = 標題日期;列數 = 當天全部 13 筆(大會週 + 場地布置 + 11 場)。
    // 期望名稱在瀏覽器裡用規格的同一組 Intl 選項現算(calendar.spec.md「「+N」清單浮層」外殼):月日與星期之間有沒有空白隨 ICU 版本變
    //(Node ICU 78.2「7月22日週三」、Chromium 1217「7月22日 週三」),寫死字串會讓這則範例在另一個 ICU 上丟錯。
    const [y, m, d] = CONFERENCE_DAY.split('-').map(Number)
    const title = new Intl.DateTimeFormat(LOCALE, { month: 'long', day: 'numeric', weekday: 'short' }).format(new Date(y, m - 1, d))
    const list = await within(document.body).findByRole('dialog', { name: title })
    await expect(within(list).getAllByRole('listitem')).toHaveLength(13)
    // 唯讀的那一筆不是按鈕;沒有變成「新增事件」
    await expect(within(list).queryByRole('button', { name: /^場地布置/ })).toBeNull()
    await expect(within(document.body).queryByRole('dialog', { name: /^新增/ })).toBeNull()
  },
}

// ── 5c. 狀態行為:事件詳情開著(M15:點一下才看得到的狀態,用 play 打開)──────────────────────────────
// 點「設計審查」= 內建詳情浮層(calendar.spec.md「事件詳情浮層」):照 DS 子選單擺法開在事件右側、頂端對齊(右邊放不下才翻左);標題列放事件名稱、
// 可改時內文第一欄「標題」就地改;欄位垂直排(閱讀情境:標籤次要色);被點的那一段在詳情開著時維持滑過色。
const detailEvents: CalendarEvent[] = [
  { id: 'd1', title: '設計審查', start: `${thisMonth}-05T10:00`, end: `${thisMonth}-05T11:00`, color: 'blue', categoryId: 'meeting', location: '台北辦公室 3F 大會議室', description: '結帳頁改版第二輪:確認信用卡分期的金額顯示與錯誤訊息。' },
  { id: 'd2', title: 'Alex 休假', start: `${thisMonth}-20`, end: `${thisMonth}-23`, color: 'yellow', allDay: true, categoryId: 'leave' },
  { id: 'd3', title: '客戶會議', start: `${thisMonth}-25T15:00`, end: `${thisMonth}-25T16:00`, color: 'orange', categoryId: 'customer', location: '宏達工業 新竹廠' },
  // 有時段、過夜(開始 / 結束兩列各寫一天;2026-12-08 BL-353 起訖拆兩列,閘 DT-split 三種之一)
  { id: 'd4', title: '夜間部署', start: `${thisMonth}-09T22:00`, end: `${thisMonth}-10T01:00`, color: 'blue', categoryId: 'meeting' },
]
const DETAIL_CATEGORIES = [
  { id: 'meeting', name: '內部會議', color: 'blue' },
  { id: 'leave', name: '休假', color: 'yellow' },
  { id: 'customer', name: '客戶會議', color: 'orange' },
] as const satisfies readonly { id: string; name: string; color: CalendarEvent['color'] }[]

export const DetailOpen: Story = {
  name: '狀態行為:事件詳情開著',
  render: () => (
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas flex flex-col gap-2">
      <div className="text-body text-fg-muted space-y-1" data-story-notes>
        <div>• <b>位置</b>:與選單的子選單同一種擺法 —— 開在事件右側、頂端對齊、與事件隔 8;右邊放不下才翻到左側(例:最右一欄 7/25 的「客戶會議」)</div>
        <div>• <b>寬與標題列</b>:寬 = 360(版面間距用大檔;開始、結束各一列,進編輯也放得下);標題列放事件名稱、字和對話框標題一樣大(16),右側〔⋯〕〔×〕與標題同一條中線,標題列下不畫線;沒有儲存鈕,每一欄自己提交</div>
        <div>• <b>間距</b>:標題到第一欄 24、欄與欄 16、最後一欄到底 16(兩種密度相同;按鈕與欄位大小跟著頁面密度)</div>
        <div>• <b>欄位</b>:標題(可改時才有;改完標題列跟著換)、開始、結束(各一列;改開始整筆跟著移)、全天(開關直接切)、地點、說明、類別,標籤在上;產品可依事件只留其中幾欄、再接自己的欄位;Esc 一次關一層,焦點回打開它的那一段</div>
      </div>
      <div className="flex-1 min-h-0">
        <CalendarDemo events={detailEvents} defaultReferenceDate={now} today={now} locale={LOCALE} categories={DETAIL_CATEGORIES} />
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const tile = within(canvasElement).getByRole('button', { name: /^設計審查,/ })
    await userEvent.click(tile)
    // 浮層的名字 = 事件標題本身(標題列 PopoverTitle 自動接 aria-labelledby)
    const detail = await within(document.body).findByRole('dialog', { name: '設計審查' })
    await expect(within(detail).getByText('開始')).toBeTruthy()
    await expect(within(detail).getByText('結束')).toBeTruthy()
    await expect(within(detail).getByText('台北辦公室 3F 大會議室')).toBeTruthy()
    await expect(tile).toHaveAttribute('data-detail-open')
  },
}

// ── 型別層:事件方塊三擇一(calendar.spec.md「日期格與事件方塊:可點或唯讀」;typecheck:stories 量,不是範例、不匯出)──
// 每一行少了 @ts-expect-error 就是型別層沒擋(三者同時傳 / 唯讀又有詳情 / 詳情缺必填的 onEventChange 都要是型別錯)。
const noopTypeProbe = () => {}
const typedDetailProbe: CalendarEventDetail<CalendarEvent> = { onEventChange: noopTypeProbe }
void [
  // @ts-expect-error eventDetail 與 onEventClick 不能同時傳 —— 除非再帶 shouldOpenDetail(依事件分流,見下方 route-ok;calendar.spec.md「日期格與事件方塊:可點或唯讀」)
  <Calendar key="both" onCreateEvent={noopTypeProbe} onDateClick={noopTypeProbe} eventDetail={{ onEventChange: noopTypeProbe }} onEventClick={noopTypeProbe} />,
  // @ts-expect-error readOnlyEvents 與 eventDetail 不能同時傳(calendar.spec.md「日期格與事件方塊:可點或唯讀」)
  <Calendar key="readonly" onCreateEvent={noopTypeProbe} onDateClick={noopTypeProbe} readOnlyEvents eventDetail={{ onEventChange: noopTypeProbe }} />,
  // @ts-expect-error eventDetail 缺必填的 onEventChange(M23(f))
  <Calendar key="missing" onCreateEvent={noopTypeProbe} onDateClick={noopTypeProbe} eventDetail={{ isEditable: () => true }} />,
  // 三擇一的正常寫法要能過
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
  <Calendar key="create-both" hideCreate onCreateEvent={noopTypeProbe} onDateClick={noopTypeProbe} readOnlyEvents />,
  // @ts-expect-error 兩個都不傳(不畫要明示 hideCreate,不能靠不傳回呼;2026-11-29 新增,calendar.spec.md「新事件」U1)
  <Calendar key="create-none" onDateClick={noopTypeProbe} readOnlyEvents />,
  <Calendar key="create-hidden" hideCreate onDateClick={noopTypeProbe} readOnlyEvents />,
]

// ── 5d. 狀態行為:從「+N」清單開詳情(清單留著、詳情開在旁邊)──────────────────────────────────────
export const DetailFromMoreList: Story = {
  name: '狀態行為:從清單開詳情',
  render: () => (
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas flex flex-col gap-2">
      <div className="text-body text-fg-muted space-y-1" data-story-notes>
        <div>• <b>兩層並存</b>:點清單裡的事件,詳情開在清單旁、水平貼著清單外緣、上緣對齊那一列;清單不關,那一列維持滑過色</div>
        <div>• <b>Esc 一次一層</b>:第一下關詳情(焦點回那一列),第二下關清單(焦點回「+N」);點清單上 = 只關詳情,點頁面 = 兩層都關</div>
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
    })
    const list = document.querySelector<HTMLElement>(opened) as HTMLElement
    // 點捲在頂端就看得到的那一列(清單上限 9 列 + 半列)
    const row = within(list).getByRole('button', { name: /^開幕致詞,/ })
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

export const LateNightShortEvents: Story = {
  name: '狀態行為:近午夜的短事件',
  parameters: {
    docs: {
      description: {
        story:
          '開始在 23:30 之後、不到 30 分的事件照 30 分畫成一整行字,往下畫過 24:00 那條線、不壓回 24:00。時間格在 24:00 底下多留「看得見的日子裡最晚那一塊超出的高度」:這一週最晚的是 7/16 23:55 的「日報上傳截止」(零長度,撐到 24:25),多留 25 分 ≈ 24px;有超出時 24:00 那條線照畫,有外框也畫。7/12「夜間備份檢查」23:30 開始、撐到 24:00 剛好,沒有超出;7/14「跨夜部署」開始那天那一段一樣撐到 24:20,隔天從 0 時起。日檢視只算那一天:7/15 多留 20 分;切到 7/18(沒有近午夜的短事件)不多留,有外框時最後一格不畫底線、外框就是那一條。一開始捲到 22:00;右側控制面板可切貼邊與從週或日開始。',
      },
    },
  },
  args: { flush: false, defaultView: 'week' },
  argTypes: {
    flush: { control: 'boolean' },
    defaultView: { control: 'radio', options: ['week', 'day'] },
  },
  render: (args) => (
    <div data-layout-body="fill" className={args.flush ? 'h-screen bg-surface' : 'h-screen px-[var(--layout-space-loose)] bg-canvas'}>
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
    <div className="max-w-3xl p-[var(--layout-space-loose)] text-body text-fg-secondary">
      <h3 className="text-h5 text-foreground mb-[var(--layout-space-tight)]">無障礙設計</h3>
      <div className="flex flex-col gap-[var(--layout-space-tight)]">
        <p><b>Grid role</b>:月格容器 <code>role="grid"</code> + <code>aria-label</code>(月份)。星期列是格陣的第一個 <code>role="row"</code>,每格 <code>role="columnheader"</code>(看得見「週日」,讀屏名稱是完整星期名「星期日」);其後每一週一個 <code>role="row"</code>(<code>display:contents</code> 保 CSS grid 佈局),每格 <code>role="gridcell"</code>(非互動容器),日期數字按鈕帶 <code>aria-label</code>(完整日期 + 事件數,例「2026年7月12日 星期日,1 個事件」;1 號畫面上寫「7月1日」不影響名稱);今天另加 <code>aria-current="date"</code>、名稱前加「今天,」。這些讀屏字串都可經 <code>labels</code> 逐鍵覆寫。事件 tile <code>role="button"</code> + <code>aria-label</code>{'「{標題},{開始時間 或 起訖日期}{,全天}」'}(例「設計審查,上午10:00」「Alex 休假,7月20日 – 7月22日,全天」;<code>labels.event</code> 可覆寫);唯讀的事件不是按鈕、不命名,標題與時間就是格子內容的一部分。週列在捲動區裡捲,捲動區本身不是 Tab 停靠點。工具列的 今天 / ‹ / › 包在 <code>{'<nav aria-label>'}</code> 裡(預設「行事曆月份導覽」)。</p>
        <p><b>Keyboard 行為</b>(實作現況,2026-09-24 補齊 W3C APG Data Grid):</p> {/* 來源:https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/grid/grid-pattern.html#L205-L221 */}
        <ul className="list-disc pl-5 space-y-1">
          <li>Tab — 整個月格陣只停一次(roving tabindex:只有目前焦點日的日期鈕進 Tab 序列,其餘日期鈕與全部事件方塊都不進);進來時停在今天,今天不在本月則停在該月 1 號</li>
          <li>←/→ — 前一天 / 後一天;↑/↓ — 上一週 / 下一週的同一天</li>
          <li>Home / End — 該週的第一天 / 最後一天(依 weekStartsOn)</li>
          <li>隱藏週末(hideWeekends)時 — ←/→ 跳過被藏的日子(週五按 → 到下週一);Home / End 落在該列第一 / 最後一個看得見的日子;PageUp / PageDown 落在被藏的日子時往同方向找、跑出目標月就往反方向;今天被藏時停靠點在同一週下一個看得見的日子(沒有就前一個),今天不在本月而 1 號被藏時停在 1 號之後第一個看得見的日子</li>
          <li>PageUp / PageDown — 上個月 / 下個月的同一個日號(該日號不存在則落當月最後一天);加 Shift 變成去年 / 明年</li>
          <li>Enter / Space — 日期數字按鈕觸發 <code>onDateClick</code></li>
          <li>F2 — 進到這一天的事件方塊(含從前幾天橫跨過來的長條,依列由上而下),「+N」排在這一天的事件之後;格內用 ↑↓←→ 換方塊(到底不繞回)、Enter / Space 在事件上開內建詳情(<code>eventDetail</code>)或觸發 <code>onEventClick</code>(第二個參數 <code>{'{ anchor }'}</code> = 那一列 / 那一段)、在「+N」上開當天清單;Escape 或 F2 回到進格那一天的日期數字按鈕(從長條的第 3 天進格就回第 3 天,不是長條起點那一天)</li>
          <li>「+N」— 原生 <code>{'<button>'}</code>,<code>aria-haspopup="dialog"</code> + <code>aria-expanded</code>,讀屏名稱「{'{完整日期}'},還有 N 個事件」(<code>labels</code> 可覆寫)</li>
          <li>「+N」清單 — 打開後焦點在第一筆可點的事件(整張都是唯讀時落在浮層本身、念出標題日期);Tab 在清單裡繞圈;Esc 關清單、焦點回「+N」;點外面關清單、焦點留在點的地方</li>
          <li>事件詳情 — Esc 一次關一層:欄位自己的日曆 / 時間浮層 → 欄位的編輯 → 詳情(焦點回打開它的那一列 / 那一段)→ 清單(焦點回「+N」)</li>
          <li>工具列(<code>role="toolbar"</code>)在格陣外,整條一個 Tab 停靠點:← → 在 今天 / ◀ / ▶ / 檢視切換的每一項 / 新事件 之間移動,檢視切換上 ↑ ↓ 在分段裡繞</li>
          <li>日期格唯讀(readOnlyDates)時:格子裡只剩文字,焦點停在格子本身,方向鍵照常;格子的名稱由格內的字組成 —— 先念日期、今天與事件數(同一段字,只給讀屏),再念格內每個事件的標題(看得見的日期數字不重念);格子沒有主要動作,Enter 與 F2 都是進格</li>
          <li>事件方塊唯讀(readOnlyEvents,或單筆事件的 readOnly)時:方塊不是按鈕、不進格內導覽,點了什麼都不發生</li>
        </ul>
        <p><b>週數欄與載入中</b>:週數欄(showWeekNumbers)的欄頭是星期列的第一個 <code>columnheader</code>(文字「週」),每一週的週數格是該列的 <code>rowheader</code>(讀屏名稱「第 27 週」,看得見的只有數字);欄頭不是操作目標。沒開週檢視時週數格也不是;開了週檢視,週數是按鈕(「第 27 週,切到週檢視」),一週第一天按 ← 走得到它,按 Enter 切到那一週的週檢視。載入中(loading)格陣帶 <code>aria-busy="true"</code>,骨架 <code>aria-hidden</code>;日期的讀屏名稱先不念事件數。這幾段字串(欄頭、週數格名稱)可經 <code>labels</code> 覆寫。</p>
        <p><b>刻意不做</b>:Ctrl+Home / Ctrl+End、Shift+方向鍵切月切年(APG 把 Shift+方向鍵定義為延伸選取,本元件無選取模型)。</p>
        <p><b>Focus</b>:鍵盤焦點一律畫 outline 框(對齊 DS 焦點 canonical)。日期數字按鈕、預設事件 tile(跨日長條的框畫在整段上)與 <code>renderEventTile</code> 自訂 tile 的外層 wrapper 都走全域 <code>:focus-visible</code> 外描邊(往外 2px;元件不寫任何 class):列距 4、格內距 4,四周淨空 ≥ 4,往外放得下。日期格唯讀(readOnlyDates)時焦點在格子本身,格與格之間零間距 → 內描邊 <code>focus-visible:focus-ring-inset</code>。「+N」清單裡的列也往內畫:清單只有內文區會捲,第一列貼著捲動區頂邊(淨空 0),往外畫上緣會被裁掉。</p>
        <p><b>驗證</b>:Storybook a11y addon panel 應 0 critical violation。WCAG AA contrast ≥ 4.5:1(text)/ 3:1(UI)。已知例外兩條(user 決定維持):淺色主題類別淡底上 step-7 的字有 5 個色相不到 4.5(綠 3.70、黃 2.45、橘 3.82、琥珀 3.10、萊姆 2.78;calendar.spec.md 維持清單 U10);非當月的日期數字用 <code>--fg-muted</code>,3.36(維持清單 U11)。</p>
      </div>
    </div>
  ),
}
