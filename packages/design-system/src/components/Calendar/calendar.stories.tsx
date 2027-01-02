// @story-baseline: packages/design-system/src/components/AppShell/app-shell.stories.tsx#PrimarySidebar (AppShell 完整佈局:AcmeSidebar + PageHeader + Main;「填滿主畫面」「窄視窗」的行事曆頁)
// @story-baseline: packages/design-system/src/components/AppShell/app-shell.stories.tsx#AgentOverlay (模擬瀏覽器裡的窄視窗:FourRegionShell frameWidth 的接法)
import * as React from 'react'
import { addDays, differenceInCalendarDays, format } from 'date-fns'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import { layoutBorderBox } from '@/design-system/lib/layout-box'
import { calendarFontOf, calendarTitleOnlyMaxPx } from './calendar-geometry'
import { CalendarPlus, ChevronDown, Download, Filter, Layers, ListTodo, Plus, Settings } from 'lucide-react'
import {
  Calendar,
  CalendarAddEventSourceButton,
  CalendarCreateButton,
  CalendarDateNavigator,
  CalendarEventSourceItem,
  CalendarNavigation,
  CalendarNextButton,
  CalendarOverflowMenu,
  CalendarPrevButton,
  CalendarTitle,
  CalendarTodayButton,
  CalendarToolbarItem,
  CalendarViewSwitch,
  type CalendarEvent,
  type CalendarEventSource,
  type CalendarProps,
} from './calendar'
import { cn } from '@/lib/utils'
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'
import { SelectMenu, type SelectMenuOption } from '@/design-system/components/SelectMenu/select-menu'
import { CalendarDemo, ENGLISH_CALENDAR_LABELS, TASK_STATUSES } from './_calendar-demo'
import { DETAIL_LANGUAGE_TEXT, detailCategoriesOf, type DetailLanguage, type DetailLanguageText } from './_detail-languages'
import { DetailLongNamesFixture } from './_detail-long-names-fixture'
import { Tag } from '@/design-system/components/Tag/tag'
import { Button } from '@/design-system/components/Button/button'
import { AppShell } from '@/design-system/components/AppShell/app-shell'
import { AcmeSidebar, PageHeader, navLabel } from '@/design-system/components/AppShell/_demo-helpers'
import { SidebarGroup, SidebarGroupAction, SidebarGroupContent, SidebarGroupLabel, SidebarProvider } from '@/design-system/components/Sidebar/sidebar'
import { SimulatedBrowser } from '@/design-system/stories-helpers/scene/simulated-browser'
import { DatePicker, type DateFormatOptions } from '@/design-system/components/DatePicker/date-picker'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter } from '@/design-system/components/Dialog/dialog'
import { Field, FieldLabel, FieldError, useFormValidation } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
import { InlineEdit } from '@/design-system/components/InlineEdit/inline-edit'
import { Select, type SelectOption } from '@/design-system/components/Select/select'
import { Switch } from '@/design-system/components/Switch/switch'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { CAT_ACCENT, CATEGORICAL_HUES, type CategoricalHue } from '@/design-system/tokens/categorical-color'
import { I18nProvider } from '@/design-system/lib/i18n/i18n-context'
import { SpecLabel } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/design-system/components/Tooltip/tooltip'
import { useTruncated } from '@/design-system/hooks/use-truncated'
import { DiscardChangesDialog } from '@/design-system/stories-helpers/scene/discard-changes-dialog'

const meta: Meta<typeof Calendar> = {
  title: 'Design System/Components/Calendar/展示',
  tags: ['autodocs'],
  component: Calendar,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '要找空檔、確認行程衝突或安排跨日工作，用 Calendar 依時間瀏覽事件。只需在表單填日期，改用 DatePicker。',
      },
    },
  },
}
export default meta

// 示範用的控制項:同一個月曆換一個條件就看得到差別的,做成控制項、不另開一則(story-rules.md「範例最高準則」)
type DemoArgs = {
  customerViewOnly?: boolean
  taskDetail?: 'builtIn' | 'product'
  language?: DetailLanguage
  viewport?: 'full' | 'narrow'
  createEntry?: 'toolbar' | 'header'
  createOnDate?: boolean
  frame?: 'flush' | 'framed'
  readOnlyDates?: boolean
  eventDateFormat?: DateFormatOptions
  weekComingSoon?: boolean
  firstRowWeek?: number
  weekView?: boolean
}
type Story = StoryObj<DemoArgs>
const customTileActivated = fn()
// 日期格可點就接 onDateClick,不可點就寫 readOnlyDates;事件方塊一律點得開,eventDetail(內建詳情)與 onEventClick 必擇一
//(calendar.spec.md「日期格與事件方塊:可點或唯讀」;M23(f):不拿「有沒有傳」當渲染閘)。
// 可點的示範一律給**真的結果**(CalendarDemo:點事件開內建詳情、點日期 / 新事件開「新增事件」對話框、送出跳 Toast),不給空函式。

// ── 真實業務情境 ─────────────────────────────────────────────────────

// 視覺基線同時釘住顯示月與 today SSOT，避免跨月/換日造成 snapshot 漂移。
const now = new Date(2026, 6, 15)
const thisMonth = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0')
const nextMonthStart = new Date(now.getFullYear(), now.getMonth() + 1, 1)
const nextMonth = nextMonthStart.getFullYear() + '-' + String(nextMonthStart.getMonth() + 1).padStart(2, '0')
// 事件資料照 calendar.spec.md「資料語意」:end 一律不含 —— 全天事件寫到隔天(7/20–7/22 三天 = start 20、end 23),有時段的寫真的時間;
// 只有日期、start = end 的「含」寫法會被當成零長度並在開發期警告(scripts/gates/static/calendar-render-contract-invariant.mjs 載入每則範例,有一句 [Calendar] 警告就紅)。
// 讀者看的情境都是中文產品:月份標題 / 星期名照中文排(元件的 locale 預設 2026-11-24 起是 'zh-TW'(calendar.tsx `locale = DEFAULT_DATE_LOCALE`),之前是 'en-US';
// 2026-11-18 前沒傳,畫面是「July 2026」「Sun–Sat」配中文介面 —— 稽核 A113,AGENTS.md「單一檔案不中英夾雜」)。
// test-only 的鍵盤夾具不是給人看的,照元件預設。
// 範例外層 = 沒有頁首的內容區,本身就是 body:宣告 data-layout-body="fill"(撐滿畫布),上下由容器照 layoutSpace.spec.md 自己判
//(頂 = 規則 2:第一個是工具列的按鈕 → tight;底 = 規則 4:格子區標 bounded → loose),左右照規則 1 由外層給 loose(calendar.spec.md「外殼」四周距離)。
const LOCALE = 'zh-TW'

// 團隊行事曆的類別(eventDetail.categories:{ id, name, color };詳情「類別」欄 = 類別名 Tag,選了類別事件顏色跟著換)【COLORFIELD(定)】
const TEAM_CATEGORIES = [
  { id: 'meeting', name: '內部會議', color: 'blue' },
  { id: 'deadline', name: '專案截止', color: 'red' },
  { id: 'one-on-one', name: '一對一', color: 'purple' },
  { id: 'review', name: '目標檢討', color: 'green' },
  { id: 'leave', name: '休假', color: 'yellow' },
  { id: 'customer', name: '客戶會議', color: 'orange' },
] as const satisfies readonly { id: string; name: string; color: CalendarEvent['color'] }[]

const teamEvents: CalendarEvent[] = [
  // 公司假日:人資公布、你不能改 → 單筆唯讀,點得開、詳情只能看(calendar.spec.md「日期格與事件方塊:可點或唯讀」單筆事件那一列);
  // 全公司的假日不屬於任何類別 → 中性灰 neutral(calendar.spec.md「事件的兩種長相」neutral 那條)
  { id: '0', title: '公司創立紀念日', start: `${thisMonth}-03`, end: `${thisMonth}-04`, color: 'neutral', readOnly: true, description: '全公司放假一天，客服照常輪值。' },
  { id: '1', title: '設計審查', start: `${thisMonth}-07T10:00`, end: `${thisMonth}-07T11:00`, color: 'blue', categoryId: 'meeting', location: '台北辦公室 3F 大會議室', description: '結帳頁改版第二輪:確認信用卡分期的金額顯示與錯誤訊息。' },
  { id: '2', title: '衝刺規劃會議', start: `${thisMonth}-08T14:00`, end: `${thisMonth}-08T15:30`, color: 'blue', categoryId: 'meeting', location: 'Google Meet' },
  // 截止是一個時刻(有時段的零長度:畫在那一天,不警告)
  { id: '3', title: 'Orion 專案截止', start: `${thisMonth}-13T18:00`, end: `${thisMonth}-13T18:00`, color: 'red', categoryId: 'deadline' },
  { id: '4', title: '與 Sarah 一對一', start: `${thisMonth}-13T10:00`, end: `${thisMonth}-13T10:30`, color: 'purple', categoryId: 'one-on-one', location: '小會議室 B' },
  { id: '5', title: '每日站會', start: `${thisMonth}-15T09:30`, end: `${thisMonth}-15T09:45`, color: 'blue', categoryId: 'meeting', location: 'Slack 語音頻道' },
  { id: '6', title: 'Q2 OKR 檢討', start: `${thisMonth}-17T14:00`, end: `${thisMonth}-17T16:00`, color: 'green', categoryId: 'review', location: '台北辦公室 3F 大會議室', description: '各組回顧 Q2 關鍵結果的達成率,並提出 Q3 的調整。' },
  // 休假 7/20–7/22 三天:end 不含 → 23(一條橫跨三格的長條)
  { id: '7', title: 'Alex 休假', start: `${thisMonth}-20`, end: `${thisMonth}-23`, color: 'yellow', allDay: true, categoryId: 'leave' },
  { id: '8', title: '客戶會議', start: `${thisMonth}-24T15:00`, end: `${thisMonth}-24T16:00`, color: 'orange', categoryId: 'customer', location: '宏達工業 桃園廠' },
]

// ── 週 / 日 / 議程(calendar-views.spec.md;2026-11-28 第二段)──────────────────────────────────────
// 同一個團隊、7/12–7/18 這一週(zh-TW 週日起):週三 7/15 是今天(釘在上午 10:20,現在時間線畫在那裡),早上 9:30 與 10:00 各有一串會撞在一起的會議
// —— 欄寬放不下時讓出一道放「+N」(calendar-views.spec.md「重疊與「+N」」);全天列有發布週長條與請假;週四晚上的資料庫遷移值班過夜到週五凌晨(分兩天畫)。
const viewsNow = new Date(2026, 6, 15, 10, 20)
const ALL_VIEWS = ['day', 'week', 'month', 'agenda'] as const
/** 週檢視還沒開放:停用並說明原因,位置留著(calendar-views.spec.md「API」`views`) */
const VIEWS_WEEK_LATER: CalendarProps['views'] = ['day', { view: 'week', disabled: true, disabledReason: '即將推出' }, 'month', 'agenda']
const weekEvents: CalendarEvent[] = [
  { id: 'w1', title: 'v2.0 發布週', start: `${thisMonth}-13`, end: `${thisMonth}-18`, color: 'blue', allDay: true, categoryId: 'meeting' },
  { id: 'w2', title: '王小明請假', start: `${thisMonth}-16`, end: `${thisMonth}-17`, color: 'yellow', allDay: true, categoryId: 'leave' },
  { id: 'w3', title: '每日站會', start: `${thisMonth}-13T09:30`, end: `${thisMonth}-13T10:00`, color: 'blue', categoryId: 'meeting', location: 'Slack 語音頻道' },
  { id: 'w4', title: '衝刺規劃會議', start: `${thisMonth}-13T14:00`, end: `${thisMonth}-13T15:30`, color: 'blue', categoryId: 'meeting', location: 'Google Meet' },
  { id: 'w5', title: '產品週會', start: `${thisMonth}-14T09:00`, end: `${thisMonth}-14T11:00`, color: 'purple', categoryId: 'meeting', location: '台北辦公室 3F 大會議室' },
  { id: 'w6', title: '設計審查', start: `${thisMonth}-14T09:30`, end: `${thisMonth}-14T10:30`, color: 'blue', categoryId: 'meeting', description: '結帳頁改版第二輪:確認信用卡分期的金額顯示與錯誤訊息。' },
  { id: 'w7', title: '與 Sarah 一對一', start: `${thisMonth}-14T10:00`, end: `${thisMonth}-14T10:30`, color: 'purple', categoryId: 'one-on-one', location: '小會議室 B' },
  { id: 'w8', title: '每日站會', start: `${thisMonth}-15T09:30`, end: `${thisMonth}-15T10:00`, color: 'blue', categoryId: 'meeting', location: 'Slack 語音頻道' },
  { id: 'w9', title: '前端工程師面試', start: `${thisMonth}-15T09:30`, end: `${thisMonth}-15T10:00`, color: 'blue', categoryId: 'meeting', location: '小會議室 A' },
  { id: 'w10', title: '宏達工業電話', start: `${thisMonth}-15T09:30`, end: `${thisMonth}-15T10:00`, color: 'orange', categoryId: 'customer' },
  { id: 'w11', title: 'Q3 預算覆核', start: `${thisMonth}-15T09:30`, end: `${thisMonth}-15T10:00`, color: 'green', categoryId: 'review' },
  { id: 'w12', title: '與 Sarah 一對一', start: `${thisMonth}-15T10:00`, end: `${thisMonth}-15T10:30`, color: 'purple', categoryId: 'one-on-one', location: '小會議室 B' },
  { id: 'w13', title: '招募同步', start: `${thisMonth}-15T10:00`, end: `${thisMonth}-15T10:30`, color: 'blue', categoryId: 'meeting' },
  { id: 'w14', title: '合約條款確認', start: `${thisMonth}-15T10:00`, end: `${thisMonth}-15T10:30`, color: 'red', categoryId: 'deadline' },
  { id: 'w15', title: 'Q3 規劃工作坊', start: `${thisMonth}-15T14:00`, end: `${thisMonth}-15T16:30`, color: 'green', categoryId: 'review', location: '台北辦公室 3F 大會議室' },
  // 公告型的維修:總務排的、你不能改 → 單筆唯讀、中性灰(同月格公司假日的寫法)
  { id: 'w16', title: '門禁系統維修', start: `${thisMonth}-16T09:30`, end: `${thisMonth}-16T10:00`, color: 'neutral', readOnly: true },
  { id: 'w17', title: '季度規劃', start: `${thisMonth}-16T11:00`, end: `${thisMonth}-16T12:00`, color: 'purple', categoryId: 'meeting' },
  // 過夜不滿 24 小時:時間格裡分兩天畫(週四 22:00 起、週五畫到 01:00)
  { id: 'w18', title: '資料庫遷移值班', start: `${thisMonth}-16T22:00`, end: `${thisMonth}-17T01:00`, color: 'red', categoryId: 'deadline' },
  { id: 'w19', title: '宏達工業季度回顧', start: `${thisMonth}-17T14:00`, end: `${thisMonth}-17T15:00`, color: 'orange', categoryId: 'customer', location: '宏達工業 桃園廠' },
  // 截止是一個時刻(零長度):畫成 30 分鐘大小、寫一行字(同不到 30 分的事件,SHORT-30)
  { id: 'w20', title: 'Orion 專案截止', start: `${thisMonth}-17T18:00`, end: `${thisMonth}-17T18:00`, color: 'red', categoryId: 'deadline' },
  { id: 'w21', title: 'Alex 休假', start: `${thisMonth}-20`, end: `${thisMonth}-23`, color: 'yellow', allDay: true, categoryId: 'leave' },
]

/**
 * 整頁放一個行事曆。工具列收到底仍放不下時由產品決定(calendar.spec.md「窄寬」),這裡照整頁版面的規則:維持最小寬、只有這一塊橫向捲
 *(app-shell.spec.md「版面規則」§8),整頁不被撐寬。最小寬 466 = 寬鬆密度、停在議程時工具列**收到底**的寬 418(導覽 142 + 8 + 標題下限 128 + 24 + 議程的下拉鈕 76 + 8 +「⋯」32)+ 左右內距 24 × 2【AI 推導】。
 * 不能更寬:桌機把視窗縮窄(最窄 500)時會在收進「…」之前就先左右捲,主按鈕被切掉。`toolbarKeepsButtons` = 產品自己放的帶字按鈕不會收,最小寬跟著內容。
 */
function CalendarScreen({ children, toolbarKeepsButtons = false }: { children: React.ReactNode; toolbarKeepsButtons?: boolean }) {
  return (
    <ScrollArea fillX aria-label="行事曆" className="h-screen">
      <div data-layout-body="fill" className={cn('h-screen px-[var(--layout-space-loose)] bg-canvas', toolbarKeepsButtons ? 'min-w-min' : 'min-w-116.5')}>{children}</div>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  )
}

/**
 * 週檢視 — 一週的時段安排與衝突(calendar-views.spec.md「週 / 日檢視」)。
 */
export const TeamWeekView: Story = {
  name: '團隊行事曆:切換日、週、月、議程',
  args: { customerViewOnly: false, weekComingSoon: false },
  argTypes: { customerViewOnly: { name: '客戶會議只能看', control: 'boolean' }, weekComingSoon: { name: '週檢視還沒開放', control: 'boolean' } },
  parameters: {
    controls: { include: ['客戶會議只能看', '週檢視還沒開放'] },
    docs: {
      description: {
        story:
          '週三 9:30 有四場會議重疊，放不下的收進「+N」，按下可查看。切到「日」，重疊的會議有更多空間並排。切到「月」，週三也有「+N」，從清單點一筆看詳情，清單會留在原處。切到「議程」，從今天起依序列出七天內的行程，跳過沒有事件的日子。某種檢視還沒開放時先停用，滑過或聚焦會說明原因。客戶會議由業務部共享、你不能改時，開啟「客戶會議只能看」，詳情照開，欄位不能改。',
      },
    },
  },
  render: ({ customerViewOnly, weekComingSoon }) => (
    <CalendarScreen>
      {/* 換一種就重新掛載:一開始停在哪個檢視只在掛載時讀一次;週檢視停用時停在日檢視 */}
      <CalendarDemo key={String(weekComingSoon)} defaultReferenceDate={now} today={viewsNow} events={weekEvents} locale={LOCALE} categories={TEAM_CATEGORIES} views={weekComingSoon ? VIEWS_WEEK_LATER : ALL_VIEWS} defaultView={weekComingSoon ? 'day' : 'week'} isEditable={(event) => !(customerViewOnly && event.categoryId === 'customer')} />
    </CalendarScreen>
  ),
}

/**
 * 團隊行事曆
 * 本月會議 / deadline / 休假,多事件類型用 color 區隔。
 * 事件能不能改由產品逐筆決定:可改(預設)、只能看(`eventDetail.isEditable` 回 false,控制面板「客戶會議只能看」;或單筆 `readOnly`,公司創立紀念日)。每一筆都點得開。
 */
// 標準圖(visual-assertions.json)、calendar-month-invariant.mjs、overlay-story-contract-invariant.mjs 都開這一則;讀者看「團隊行事曆:切換日、週、月、議程」
export const TeamCalendar: Story = {
  name: '團隊行事曆',
  tags: ['test-only'],
  args: { customerViewOnly: false },
  argTypes: { customerViewOnly: { name: '客戶會議只能看', control: 'boolean' } },
  parameters: {
    controls: { include: ['客戶會議只能看'] },
    docs: {
      description: {
        story:
          '比較 7 月 7 日的設計審查、20 至 22 日的休假和 3 日的公司紀念日。會議可開啟詳情修改，休假以長條跨日顯示，紀念日的詳情只能看。客戶會議若由業務部共享、你沒有修改權限，開啟「客戶會議只能看」，詳情照開，欄位不能改。',
      },
    },
  },
  render: ({ customerViewOnly }) => (
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas">
      <CalendarDemo
        defaultReferenceDate={now}
        today={now}
        events={teamEvents}
        locale={LOCALE}
        categories={TEAM_CATEGORIES}
        isEditable={(event) => !(customerViewOnly && event.categoryId === 'customer')}
      />
    </div>
  ),
}

/**
 * 日檢視 — 單日的時段細節(只有一欄的週檢視)。
 */
// 只供量測(calendar-month-invariant.mjs、calendar-detail-viewport-invariant.mjs 直接開日檢視):讀者在「團隊行事曆:切換日、週、月、議程」按「日」看同一份資料
export const TeamDayView: Story = {
  name: '團隊行事曆:日檢視',
  tags: ['test-only'],
  parameters: {
    docs: {
      description: {
        story:
          '同一批週三會議改用日檢視，重疊的時段有更多空間可並排比對。前後箭頭一次移動一天。',
      },
    },
  },
  render: () => (
    <CalendarScreen>
      <CalendarDemo defaultReferenceDate={now} today={viewsNow} events={weekEvents} locale={LOCALE} categories={TEAM_CATEGORIES} views={ALL_VIEWS} defaultView="day" />
    </CalendarScreen>
  ),
}

// 滿 24 小時的有時段事件:議程第一天寫「… 起」、最後一天寫「至 …」。只加在議程這一則:週檢視的全天列高度與標準圖不變
const agendaEvents: CalendarEvent[] = [
  ...weekEvents,
  { id: 'w22', title: '資料中心搬遷', start: `${thisMonth}-18T09:00`, end: `${thisMonth}-20T17:00`, color: 'orange', categoryId: 'deadline', location: '內湖機房' },
]

/**
 * 議程 — 依時間順序列出接下來 7 天的事件,讀得到完整標題(calendar-views.spec.md「議程」)。
 */
// 只供量測(calendar-month-invariant.mjs 直接開議程):讀者在「團隊行事曆:切換日、週、月、議程」按「議程」看同一份資料(這一則多一筆搬遷)
export const TeamAgendaView: Story = {
  name: '團隊行事曆:議程',
  tags: ['test-only'],
  parameters: {
    docs: {
      description: {
        story:
          '從今天起列出七天內的行程，略過沒有事件的日期。跨日的發布週會出現在涵蓋的每一天。',
      },
    },
  },
  render: () => (
    <CalendarScreen>
      <CalendarDemo defaultReferenceDate={now} today={viewsNow} events={agendaEvents} locale={LOCALE} categories={TEAM_CATEGORIES} views={ALL_VIEWS} defaultView="agenda" />
    </CalendarScreen>
  ),
}

// 一整年的團隊行事曆(三個來源);同一天可以有好幾件,年檢視照樣只標一顆點
const YEAR_SOURCES = [
  { id: 'meetings', name: '團隊會議', color: 'blue' },
  { id: 'tasks', name: 'Orion 專案任務', color: 'green' },
  { id: 'company', name: '公司活動', color: 'purple' },
] as const
/** [來源, 標題, 開始, 結束, 顏色];沒有時刻 = 全天,結束那天不含 */
const YEAR_ROWS: readonly (readonly [string, string, string, string, CalendarEvent['color']?])[] = [
  ['company', '開春全員大會', '2026-01-08T16:00', '2026-01-08T17:00'],
  ['meetings', '年度規劃', '2026-01-14', '2026-01-17'],
  ['meetings', '目標檢討', '2026-01-15T10:00', '2026-01-15T11:00'],
  ['company', '新人說明會', '2026-01-15T14:00', '2026-01-15T15:00'],
  ['meetings', '預算討論', '2026-01-16T14:00', '2026-01-16T15:00'],
  ['meetings', '設計審查', '2026-01-27T10:00', '2026-01-27T11:00'],
  ['meetings', '設計審查', '2026-02-04T10:00', '2026-02-04T11:00'],
  ['company', '春節連假', '2026-02-16', '2026-02-21'],
  ['meetings', '衝刺規劃會議', '2026-03-04T14:00', '2026-03-04T15:30'],
  ['tasks', '會員中心改版', '2026-03-16', '2026-03-21'],
  ['meetings', '設計審查', '2026-03-17T10:00', '2026-03-17T11:00'],
  ['meetings', '進度會議', '2026-03-18T10:00', '2026-03-18T11:00'],
  ['meetings', '法務討論', '2026-03-18T15:00', '2026-03-18T16:00'],
  ['meetings', '上線前檢查', '2026-03-19T10:00', '2026-03-19T11:00'],
  ['company', '部門聚餐', '2026-03-19T18:00', '2026-03-19T20:00'],
  ['meetings', '驗收', '2026-03-20T15:00', '2026-03-20T16:00'],
  ['meetings', '設計審查', '2026-03-31T10:00', '2026-03-31T11:00'],
  ['company', '清明連假', '2026-04-03', '2026-04-07'],
  ['company', '第一季全員大會', '2026-04-16T16:00', '2026-04-16T17:00'],
  ['tasks', '付款流程測試', '2026-04-28', '2026-04-30'],
  ['company', '勞動節', '2026-05-01', '2026-05-02'],
  ['meetings', '設計週', '2026-05-18', '2026-05-23'],
  ['meetings', '作品分享', '2026-05-20T14:00', '2026-05-20T16:00'],
  ['company', '外部講座', '2026-05-20T16:00', '2026-05-20T17:00'],
  ['meetings', '設計週回顧', '2026-05-22T15:00', '2026-05-22T16:00'],
  ['meetings', '衝刺規劃會議', '2026-05-27T14:00', '2026-05-27T15:30'],
  ['meetings', '設計審查', '2026-06-02T10:00', '2026-06-02T11:00'],
  ['tasks', '使用者訪談', '2026-06-09', '2026-06-12'],
  ['meetings', '訪談討論', '2026-06-10T15:00', '2026-06-10T16:00'],
  ['company', '健康檢查', '2026-06-11T09:00', '2026-06-11T12:00'],
  ['meetings', '結論會議', '2026-06-11T15:00', '2026-06-11T16:00'],
  ['company', '端午連假', '2026-06-19', '2026-06-20'],
  ['meetings', '半年回顧', '2026-06-30T15:00', '2026-06-30T17:00'],
  ['meetings', '設計審查', '2026-07-07T10:00', '2026-07-07T11:00'],
  ['meetings', '衝刺規劃會議', '2026-07-08T14:00', '2026-07-08T15:30'],
  ['tasks', '結帳頁改版設計稿', '2026-07-09', '2026-07-10'],
  ['meetings', '下半年規劃日', '2026-07-10', '2026-07-11', 'blue'],
  ['meetings', '每日站會', '2026-07-15T09:30', '2026-07-15T09:45'],
  ['tasks', '付款失敗重試', '2026-07-16', '2026-07-17'],
  ['tasks', '上線前程式碼凍結', '2026-07-17', '2026-07-22', 'red'],
  ['company', '全員大會', '2026-07-17T16:00', '2026-07-17T17:00'],
  ['company', '員工旅遊', '2026-07-23', '2026-07-25'],
  ['tasks', '上線演練', '2026-07-27T10:00', '2026-07-27T11:30'],
  ['tasks', 'v2.0 上線', '2026-07-28', '2026-07-29', 'red'],
  ['meetings', '上線回顧', '2026-08-05T14:00', '2026-08-05T15:00'],
  ['tasks', 'v2.1 開發', '2026-08-17', '2026-08-22'],
  ['meetings', '衝刺規劃會議', '2026-08-19T14:00', '2026-08-19T15:30'],
  ['meetings', '合作夥伴會議', '2026-08-20T10:00', '2026-08-20T11:00'],
  ['company', '消防演習', '2026-08-20T14:00', '2026-08-20T14:30'],
  ['meetings', '設計審查', '2026-09-08T10:00', '2026-09-08T11:00'],
  ['company', '中秋連假', '2026-09-25', '2026-09-26'],
  ['company', '國慶連假', '2026-10-09', '2026-10-10'],
  ['company', '第三季全員大會', '2026-10-15T16:00', '2026-10-15T17:00'],
  ['tasks', 'v2.2 上線', '2026-10-27', '2026-10-28'],
  ['tasks', '年底檔期準備', '2026-11-09', '2026-11-14'],
  ['tasks', '流量測試', '2026-11-10', '2026-11-13'],
  ['meetings', '檔期檢查', '2026-11-11T10:00', '2026-11-11T11:00'],
  ['meetings', '檔期站會', '2026-11-12T09:30', '2026-11-12T09:45'],
  ['company', '客服說明會', '2026-11-13T14:00', '2026-11-13T15:00'],
  ['meetings', '預算會議', '2026-11-24T10:00', '2026-11-24T12:00'],
  ['meetings', '明年規劃', '2026-12-03T10:00', '2026-12-03T12:00'],
  ['company', '尾牙', '2026-12-18', '2026-12-19'],
  ['meetings', '目標討論', '2026-12-18T10:00', '2026-12-18T11:00'],
  ['tasks', '年末程式碼凍結', '2026-12-24', '2027-01-01', 'red'],
]
const yearEvents: CalendarEvent[] = YEAR_ROWS.map(([eventSourceId, title, start, end, color], index) => ({
  id: `y${index}`, title, start, end, color, eventSourceId, allDay: !start.includes('T'),
}))

/**
 * 年檢視 — 一頁看一整年,有事件的日子標一顆點;點某一天看那天的清單,點月份切到月檢視(calendar-views.spec.md「年檢視」)。
 */
export const TeamYearView: Story = {
  name: '團隊行事曆:年檢視',
  parameters: {
    docs: {
      description: {
        story:
          '十二個月排在一頁，有事件的日子標一顆點。點某一天，看當天的事件；點兩下，切到那天；點月份名稱，切到那個月。',
      },
    },
  },
  render: () => (
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas">
      <CalendarDemo defaultReferenceDate={now} today={viewsNow} events={yearEvents} eventSources={YEAR_SOURCES} locale={LOCALE} views={['day', 'week', 'month', 'year', 'agenda']} defaultView="year" />
    </div>
  ),
}

// ── 量測夾具(test-only,不進文件頁):年檢視關掉一個來源 ──
// 只有那個來源的日子不標點、讀屏不念件數;還有別的來源的日子照標(calendar-views.spec.md「年檢視」【YEAR(定)】「隱藏的來源不算」)。
export const YearHiddenSourceProbe: Story = {
  name: '量測夾具:年檢視 × 隱藏的來源',
  tags: ['test-only'],
  render: () => (
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas">
      <CalendarDemo defaultReferenceDate={now} today={viewsNow} events={yearEvents} eventSources={YEAR_SOURCES} eventSourceVisibility={{ company: false }} locale={LOCALE} views={['month', 'year']} defaultView="year" />
    </div>
  ),
}

/**
 * 團隊行事曆:共享進來的事件只能看 — 詳情照開、每一欄只能看(`eventDetail.isEditable`;calendar.spec.md「API(第一段)」eventDetail 那條)。
 * 能不能改由產品決定:這裡看事件 metadata 記的來源行事曆 —— 業務部共享進來、你只有檢視權限的那幾筆回 false。
 */
const SALES_CALENDAR = '業務部行事曆(只能檢視)'
const sharedEvents: CalendarEvent[] = [
  { id: 'own1', title: '設計審查', start: `${thisMonth}-07T10:00`, end: `${thisMonth}-07T11:00`, color: 'blue', categoryId: 'meeting', location: '台北辦公室 3F 大會議室' },
  { id: 'own2', title: '衝刺規劃會議', start: `${thisMonth}-08T14:00`, end: `${thisMonth}-08T15:30`, color: 'blue', categoryId: 'meeting', location: 'Google Meet' },
  { id: 'own3', title: '每日站會', start: `${thisMonth}-15T09:30`, end: `${thisMonth}-15T09:45`, color: 'blue', categoryId: 'meeting', location: 'Slack 語音頻道' },
  { id: 'sales1', title: '宏達工業季度回顧', start: `${thisMonth}-16T14:00`, end: `${thisMonth}-16T15:30`, color: 'orange', categoryId: 'customer', location: '宏達工業 桃園廠', description: '業務部主持:回顧 Q2 出貨與下一季報價,產品團隊列席回答結帳流程的問題。', metadata: { calendar: SALES_CALENDAR } },
  { id: 'sales2', title: '經銷商年度大會', start: `${thisMonth}-22`, end: `${thisMonth}-24`, color: 'orange', allDay: true, categoryId: 'customer', location: '台北國際會議中心', metadata: { calendar: SALES_CALENDAR } },
]
// 只供量測(calendar-month-invariant.mjs、calendar-detail-viewport-invariant.mjs):讀者在「團隊行事曆:切換日、週、月、議程」切換「客戶會議只能看」
export const SharedViewOnlyEvents: Story = {
  name: '團隊行事曆:共享進來的事件只能看',
  tags: ['test-only'],
  parameters: {
    docs: {
      description: {
        story:
          '打開橘色的客戶行程，可查看地點和說明。再打開藍色的團隊會議，同樣的欄位可以直接修改。',
      },
    },
  },
  render: () => (
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas">
      <CalendarDemo
        defaultReferenceDate={now}
        today={now}
        events={sharedEvents}
        locale={LOCALE}
        categories={TEAM_CATEGORIES}
        isEditable={(event) => event.metadata?.calendar !== SALES_CALENDAR}
      />
    </div>
  ),
}

/**
 * 任務用內建詳情 — 同一個月曆裡放任務與會議,兩種都開內建詳情;任務只留需要的內建欄位(`eventDetail.fields` 依事件挑),
 * 截止日 / 負責人 / 狀態用 `renderExtra` 接在同一組欄位下面(calendar.spec.md「事件詳情浮層」挑欄位;BL-353,user 2026-12-08「詳情的部分照你建議選a讓產品挑要顯示哪些」)。
 * 控制面板「點任務時」切到產品的對話框 = 依事件分流(`shouldOpenDetail` 回 false 的那幾筆交給 `onEventClick`;calendar.spec.md「日期格與事件方塊:可點或唯讀」)。
 */
// 任務 = 全天、畫在截止日那一天、一律紫色(產品用顏色區分類型;metadata.kind 記類型,產品依它分流);會議 = 有時段。
// 紫色淡底上的字對比 ≥ 4.5(淡底 step-7 的字有 5 個色相不到 4.5,calendar.spec.md「驗證」已知例外 (1)【維持 U10】;同「行事曆頁」的取法)
// 事件的時間、顏色與類別;名稱、地點、說明、負責人跟著介面語言換(./_detail-languages.ts)。公司假日由人資公布 → 單筆唯讀(同團隊行事曆)
const MIXED_EVENTS = [
  { id: 'mx1', start: `${thisMonth}-08`, end: `${thisMonth}-09`, color: 'purple', allDay: true, metadata: { kind: 'task', status: 'in-progress' } },
  { id: 'mx2', start: `${thisMonth}-09T10:00`, end: `${thisMonth}-09T11:00`, color: 'blue', categoryId: 'meeting', metadata: { kind: 'meeting', teams: true } },
  { id: 'mx3', start: `${thisMonth}-14`, end: `${thisMonth}-15`, color: 'purple', allDay: true, metadata: { kind: 'task', status: 'todo' } },
  { id: 'mx4', start: `${thisMonth}-15T09:30`, end: `${thisMonth}-15T10:00`, color: 'blue', categoryId: 'meeting', metadata: { kind: 'meeting', teams: true } },
  { id: 'mx5', start: `${thisMonth}-27T14:00`, end: `${thisMonth}-27T15:00`, color: 'red', categoryId: 'review', metadata: { kind: 'meeting', teams: true } },
  { id: 'mx6', start: `${thisMonth}-27`, end: `${thisMonth}-28`, color: 'purple', allDay: true, metadata: { kind: 'task', status: 'todo' } },
  { id: 'mx7', start: `${thisMonth}-03`, end: `${thisMonth}-04`, color: 'neutral', readOnly: true },
] as const satisfies readonly Omit<CalendarEvent, 'title'>[]
const mixedEventsIn = (text: DetailLanguageText): CalendarEvent[] =>
  MIXED_EVENTS.map((event) => {
    const { assignee, ...own } = text.events[event.id]
    return { ...event, ...own, ...('metadata' in event ? { metadata: { ...event.metadata, assignee } } : null) }
  })
// 任務只留標題與說明:任務沒有起訖、只有截止日,地點 / 類別也用不到;會議回 undefined = 全部內建欄位
const taskDetailFields = (event: CalendarEvent) => (event.metadata?.kind === 'task' ? (['title', 'description'] as const) : undefined)
// 任務截止日 = 畫在月曆上的那一天(全天、end 不含 → 寫成隔天)
const dueDayPatch = (day: string): Partial<CalendarEvent> => ({ start: day, end: format(addDays(new Date(`${day}T00:00`), 1), 'yyyy-MM-dd'), allDay: true })
function TaskExtraFields({ event, update, language }: { event: CalendarEvent; update: (patch: Partial<CalendarEvent>) => void; language: DetailLanguage }) {
  const task = event.metadata as { assignee?: string; status?: string }
  const text = DETAIL_LANGUAGE_TEXT[language]
  const statuses = TASK_STATUSES.map((option) => ({ ...option, label: text.statuses[option.value as keyof typeof text.statuses] }))
  const setMeta = (patch: Record<string, string>) => update({ metadata: { ...event.metadata, ...patch } })
  // 用 DS 的 Field + 就地編輯組成,與內建欄位同一套(calendar-event-detail.tsx CalendarEventDetail.renderExtra 說明)。
  // 不寫排法與標籤欄寬:跟內建欄位在同一個 FieldGroup 裡,標籤一樣在左、整組照最長的那個標籤等寬(../Field/field-group.spec.md)
  return (
    <>
      <Field>
        <FieldLabel>{text.due}</FieldLabel>
        <InlineEdit<string>
          value={typeof event.start === 'string' ? event.start.slice(0, 10) : format(event.start, 'yyyy-MM-dd')}
          label={text.due}
          onCommit={(next) => update(dueDayPatch(next.slice(0, 10)))}
          renderRead={(value) => <DatePicker mode="view" value={value} locale={language} />}
          renderEdit={(p) => (
            <DatePicker defaultOpen size={p.size} value={p.value} locale={language} aria-label={text.due} onChange={(next) => { if (!next) return; p.onChange(next); p.commit() }} />
          )}
        />
      </Field>
      <Field>
        <FieldLabel>{text.assignee}</FieldLabel>
        <InlineEdit value={task.assignee ?? ''} label={text.assignee} placeholder={text.assigneePlaceholder} onCommit={(next) => setMeta({ assignee: next })} />
      </Field>
      <Field>
        <FieldLabel>{text.status}</FieldLabel>
        <InlineEdit<string>
          value={task.status ?? 'todo'}
          label={text.status}
          onCommit={(next) => setMeta({ status: next })}
          renderRead={(value) => <Select mode="view" display="tag" size="sm" value={value} options={statuses} />}
          renderEdit={(p) => (
            <Select display="tag" size={p.size} value={p.value} options={statuses} defaultOpen onChange={(next) => { p.onChange(next as string); p.commit() }} />
          )}
        />
      </Field>
    </>
  )
}
// 會議自己多一欄:要不要開線上會議。開關直接切換,跟內建的「全天」同一種排法
function MeetingExtraFields({ event, update, language }: { event: CalendarEvent; update: (patch: Partial<CalendarEvent>) => void; language: DetailLanguage }) {
  return (
    <Field>
      <FieldLabel>{DETAIL_LANGUAGE_TEXT[language].teamsMeeting}</FieldLabel>
      <Switch checked={event.metadata?.teams === true} onCheckedChange={(teams) => update({ metadata: { ...event.metadata, teams } })} />
    </Field>
  )
}
export const TaskBuiltInDetail: Story = {
  name: '任務用內建詳情，會議同一個月曆',
  args: { taskDetail: 'builtIn', language: 'zh-TW' },
  argTypes: {
    taskDetail: {
      name: '點任務時',
      control: { type: 'radio', labels: { builtIn: '開內建詳情，欄位自己挑', product: '開產品的任務對話框' } },
      options: ['builtIn', 'product'],
    },
    language: {
      name: '介面語言',
      control: { type: 'select', labels: { 'zh-TW': '繁體中文', 'en-US': 'English', 'ja-JP': '日本語', 'de-DE': 'Deutsch' } },
      options: ['zh-TW', 'en-US', 'ja-JP', 'de-DE'],
    },
  },
  parameters: {
    controls: { include: ['點任務時', '介面語言'] },
    docs: {
      description: {
        story:
          '點紫色任務可改截止日、負責人和狀態。再點會議，同一個詳情面板改列起訖時間、地點、類別和 Teams 會議。切換「介面語言」，欄位名稱再長，整組的值還是從同一條線開始。專案本來就有任務對話框時，把「點任務時」切成開產品的對話框。',
      },
    },
  },
  render: ({ taskDetail, language = 'zh-TW' }) => {
    const text = DETAIL_LANGUAGE_TEXT[language]
    return (
      <I18nProvider labels={text.ds}>
        <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas">
          <CalendarDemo
            // 換一種詳情或語言就重新掛載:開著的詳情不留到另一種
            key={`${taskDetail} ${language}`}
            defaultReferenceDate={now}
            today={now}
            events={mixedEventsIn(text)}
            locale={language}
            noun="任務"
            words={text.words}
            categories={detailCategoriesOf(text)}
            {...(taskDetail === 'product'
              ? { productDetailFor: (event: CalendarEvent) => event.metadata?.kind === 'task' }
              : { detailFields: taskDetailFields, renderExtra: (event: CalendarEvent, update: (patch: Partial<CalendarEvent>) => void) => {
                  if (event.metadata?.kind === 'task') return <TaskExtraFields event={event} update={update} language={language} />
                  return event.metadata?.kind === 'meeting' ? <MeetingExtraFields event={event} update={update} language={language} /> : null
                } })}
          />
        </div>
      </I18nProvider>
    )
  },
}

// 產品上線週的資料:程式碼凍結三天,上線日一天塞滿 6 件事;開始時間由元件依 start 畫在標題前,標題裡不另寫時間
const launchEvents: CalendarEvent[] = [
  // 凍結 7/13–7/15(上線當天解凍):end 不含 → 16
  { id: 'l1', title: '程式碼凍結', start: `${thisMonth}-13`, end: `${thisMonth}-16`, color: 'red', allDay: true },
  { id: 'l2', title: '發布 v2.0', start: `${thisMonth}-15T09:00`, end: `${thisMonth}-15T10:00`, color: 'blue' },
  { id: 'l3', title: '客服待命', start: `${thisMonth}-15`, end: `${thisMonth}-16`, color: 'yellow', allDay: true },
  { id: 'l4', title: '上線公告', start: `${thisMonth}-15T10:00`, end: `${thisMonth}-15T10:30`, color: 'green' },
  { id: 'l8', title: '合作夥伴通知', start: `${thisMonth}-15T11:00`, end: `${thisMonth}-15T11:30`, color: 'turquoise' },
  { id: 'l5', title: '監控輪值', start: `${thisMonth}-15T14:00`, end: `${thisMonth}-15T22:00`, color: 'purple' },
  { id: 'l6', title: '慶功', start: `${thisMonth}-15T18:30`, end: `${thisMonth}-15T20:30`, color: 'orange' },
  { id: 'l7', title: '上線檢討會', start: `${thisMonth}-17T14:00`, end: `${thisMonth}-17T15:00`, color: 'blue' },
]

// calendar-month-invariant.mjs 與 layout-body-edges-invariant.mjs 都開這一則;讀者在「團隊行事曆:切換日、週、月、議程」切到「月」看「+N」
export const LaunchWeek: Story = {
  name: '產品上線週',
  tags: ['test-only'],
  parameters: {
    docs: {
      description: {
        story:
          '上線日有六件事。日期格放不下時，按「+N」列出當天所有事件，再選一筆查看詳情。清單留在原處，按一次 Esc 回到清單看下一筆，再按一次才回到月曆。',
      },
    },
  },
  render: () => (
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas">
      <CalendarDemo defaultReferenceDate={now} today={now} events={launchEvents} locale={LOCALE} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    // 7/15 上線日共 7 筆:7/13 起的「程式碼凍結」長條 + 當天 6 件事。每格放幾列依格高(calendar.spec.md「每格筆數與「+N」」),
    // 所以不寫死畫幾筆;不論放幾列都要成立:畫出來的 + 「+N」藏起來的 = 7,而且放不下時一定有「+N」、排序最後的「慶功」不進 DOM
    //(格內排序:開始日期早的在上 → 全天先 → 依開始時間,慶功 18:30 最後)。找格子與計數用元件的屬性,不比對讀屏名稱與計數文字
    //(兩者都會隨事件長相 / 「+N」清單那幾包改字)。1280 × 900(story-demo-focus 閘的視窗)這一格放 4 列 → 畫 3 筆 +「+4」。
    // 點開清單的狀態在設計規格「狀態行為:「+N」清單開著」(這一則的 play 不打開浮層:月格閘量格高時不能有浮層蓋在格子上)。
    const launchDay = `${thisMonth}-15`
    const grid = within(canvasElement).getByRole('grid')
    const drawn = grid.querySelectorAll(`[data-calendar-covers~="${launchDay}"]`).length
    const cell = grid.querySelector(`[data-calendar-day="${launchDay}"]`)?.closest('[role="gridcell"]')
    const more = cell?.querySelector<HTMLElement>('[data-calendar-more]') ?? null
    const hidden = more ? Number(/\d+/.exec(more.textContent ?? '')?.[0]) : 0
    await expect(drawn + hidden).toBe(7)
    if (more) {
      await expect(more).toBeVisible()
      await expect(hidden).toBeGreaterThan(0)
      await expect(within(canvasElement).queryByText(/^慶功/)).toBeNull()
    }
  },
}

/**
 * 季度規劃 — 跨週、跨月的長條
 * 多天的工作畫成一條橫跨多格的長條:跨過週六 / 週日換週時切成兩段,第二段起重複標題;延續到下個月的那一段在月底那一端直角(還沒結束)。
 */
// 只供量測(calendar-month-invariant.mjs 量跨週切段與圓角):讀者在設計規格「色彩對照表」查切段規則、「元件檢閱器」看跨週末的長條
export const QuarterPlanning: Story = {
  name: '季度規劃(跨週長條)',
  tags: ['test-only'],
  parameters: {
    docs: {
      description: {
        story:
          '「設計衝刺」從 7 月 16 日排到 22 日。換週時長條分段，直角表示事件仍在繼續，圓角標示真正的起訖日。',
      },
    },
  },
  render: () => {
    const events: CalendarEvent[] = [
      { id: 'q1', title: '年度預算編列', start: `${thisMonth}-06`, end: `${thisMonth}-11`, color: 'blue', allDay: true },
      { id: 'q2', title: '預算定稿會議', start: `${thisMonth}-10T16:00`, end: `${thisMonth}-10T17:00`, color: 'blue' },
      { id: 'q3', title: '設計衝刺', start: `${thisMonth}-16`, end: `${thisMonth}-23`, color: 'purple', allDay: true },
      { id: 'q4', title: 'OKR 草案審查', start: `${thisMonth}-21T10:00`, end: `${thisMonth}-21T11:30`, color: 'green' },
      { id: 'q5', title: 'Q3 規劃週', start: `${thisMonth}-29`, end: `${nextMonth}-05`, color: 'orange', allDay: true },
      { id: 'q6', title: '跨部門對齊會', start: `${thisMonth}-30T14:00`, end: `${thisMonth}-30T15:00`, color: 'turquoise' },
    ]
    return (
      <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas">
        <CalendarDemo defaultReferenceDate={now} today={now} events={events} locale={LOCALE} noun="工作項目" />
      </div>
    )
  },
}

/**
 * 內容發佈月曆 — 部落格 / 影片 / Podcast 的發布排程
 * 排內容走右上角「新事件」,日子本身不能點來新增 → `readOnlyDates`(格子不是點擊目標、游標是箭頭、日期數字不是按鈕);
 * 已排好的內容點了開內建詳情(`eventDetail`)。
 */
// 只供量測(calendar-month-invariant.mjs 與視覺基準):讀者在「行事曆頁:填滿主畫面或留外框」把「點日期新增」關掉看同一種分工
export const ContentPublishingSchedule: Story = {
  name: '內容發佈月曆',
  tags: ['test-only'],
  parameters: { docs: { description: { story: '電子報只記錄發送時刻，產品發表則占滿一天。點事件可看詳情，點空白日期不會新增。' } } },
  render: () => {
    // 五種內容各一色;唯一的全天長條(產品發表)用淡底上字對比 ≥ 4.5 的色相(淡底 step-7 的字有 5 個色相不到 4.5,calendar.spec.md 維持清單 U10)
    // 每一則是排定的發布時刻(有時段的零長度);產品發表是一整天的活動(全天,end 不含 → 隔天)
    const events: CalendarEvent[] = [
      { id: 'p1', title: '每週電子報', start: `${thisMonth}-02T08:00`, end: `${thisMonth}-02T08:00`, color: 'blue' },
      { id: 'p2', title: '部落格:設計系統 v2', start: `${thisMonth}-07T10:00`, end: `${thisMonth}-07T10:00`, color: 'purple' },
      { id: 'p3', title: 'YouTube:教學影片第 3 集', start: `${thisMonth}-10T18:00`, end: `${thisMonth}-10T18:00`, color: 'red' },
      { id: 'p4', title: 'Podcast:來賓訪談', start: `${thisMonth}-17T07:00`, end: `${thisMonth}-17T07:00`, color: 'turquoise' },
      { id: 'p5', title: '產品發表', start: `${thisMonth}-28`, end: `${thisMonth}-29`, color: 'magenta', allDay: true },
    ]
    return (
      <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas">
        <CalendarDemo events={events} defaultReferenceDate={now} today={now} locale={LOCALE} readOnlyDates />
      </div>
    )
  },
}

/**
 * 客服排班 — 只看工作日(`hideWeekends`)
 * 客服中心週一到週五有人值班,週末轉給外包待命;排班主管只看工作日,週六、週日兩欄不畫,一週五欄、每格比較寬。
 */
// 只供量測(calendar-month-invariant.mjs 量隱藏週末):讀者在設計規格「元件檢閱器」切換 hideWeekends
export const CustomerSupportWeekdays: Story = {
  name: '客服排班(只看工作日)',
  tags: ['test-only'],
  parameters: {
    docs: {
      description: {
        story:
          '排班只顯示工作日。跨週末的「電話系統移轉」分成兩段，從週五按向右鍵會直接到下週一。',
      },
    },
  },
  render: () => {
    // 班表是有時段的(晚班 16:00 到午夜:end 不含,只畫在開始那天);外包待命是整個週末(全天,週六到週日 → end 週一);
    // 電話系統移轉從週五做到週一(全天,end 不含 → 週二)
    const events: CalendarEvent[] = [
      { id: 's1', title: '早班:王小明、陳怡君', start: `${thisMonth}-06T08:00`, end: `${thisMonth}-06T16:00`, color: 'blue' },
      { id: 's2', title: '晚班:林志豪', start: `${thisMonth}-06T16:00`, end: `${thisMonth}-07T00:00`, color: 'purple' },
      { id: 's3', title: '新人帶班:黃雅婷', start: `${thisMonth}-08T09:00`, end: `${thisMonth}-08T18:00`, color: 'green' },
      { id: 's4', title: '早班:張家豪', start: `${thisMonth}-13T08:00`, end: `${thisMonth}-13T16:00`, color: 'blue' },
      { id: 's5', title: '客訴週報', start: `${thisMonth}-17T16:00`, end: `${thisMonth}-17T17:00`, color: 'orange' },
      { id: 's9', title: '電話系統移轉', start: `${thisMonth}-17`, end: `${thisMonth}-21`, color: 'red', allDay: true },
      { id: 's6', title: '週末外包待命', start: `${thisMonth}-18`, end: `${thisMonth}-20`, color: 'turquoise', allDay: true },
      { id: 's7', title: '晚班:陳怡君', start: `${thisMonth}-21T16:00`, end: `${thisMonth}-22T00:00`, color: 'purple' },
      { id: 's8', title: '值班表檢討', start: `${thisMonth}-31T10:00`, end: `${thisMonth}-31T11:00`, color: 'orange' },
    ]
    return (
      <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas">
        <CalendarDemo defaultReferenceDate={now} today={now} events={events} locale={LOCALE} noun="班表" hideWeekends />
      </div>
    )
  },
}

/**
 * 生產排程 — 用週次溝通(`showWeekNumbers`)
 * 工廠的出貨與保養都說「第 29 週」:左側週數欄讓排程人員對得上 ERP 的週次。
 */
// 只供量測(calendar-month-invariant.mjs 量週次欄):讀者在設計規格「元件檢閱器」切換 showWeekNumbers 與 getWeekNumber
// firstRowWeek = 畫面第一列(6/28 那一週)是累計的第幾週;不給 = 照語系算。量 1–4 位數的欄寬用;weekView = 開週檢視,週數變成按鈕(量按鈕的讀屏名稱)
export const ManufacturingWeekNumbers: Story = {
  name: '生產排程(週次)',
  tags: ['test-only'],
  argTypes: { firstRowWeek: { type: 'number', control: 'number' }, weekView: { type: 'boolean', control: 'boolean' } },
  parameters: {
    docs: {
      description: {
        story:
          '用日期左側的週次核對出貨排程。此處只開月檢視，週次只供查閱。若開啟週檢視，點週次就能跳到該週。',
      },
    },
  },
  render: ({ firstRowWeek, weekView }) => {
    // 保養與盤點停線一整天以上(全天,end 不含 → 隔天);到貨、出貨、抽檢有時段
    const events: CalendarEvent[] = [
      { id: 'm1', title: '二號產線模具保養', start: `${thisMonth}-06`, end: `${thisMonth}-07`, color: 'yellow', allDay: true },
      { id: 'm2', title: '鋁板原料到貨', start: `${thisMonth}-09T10:00`, end: `${thisMonth}-09T11:00`, color: 'turquoise' },
      { id: 'm3', title: '出貨:宏達工業 PO-2607', start: `${thisMonth}-14T14:00`, end: `${thisMonth}-14T15:00`, color: 'blue' },
      { id: 'm4', title: '品保抽檢', start: `${thisMonth}-16T09:00`, end: `${thisMonth}-16T12:00`, color: 'green' },
      { id: 'm5', title: '出貨:禾豐電子 PO-2611', start: `${thisMonth}-23T14:00`, end: `${thisMonth}-23T15:00`, color: 'blue' },
      { id: 'm6', title: '月底盤點', start: `${thisMonth}-30`, end: `${nextMonth}-01`, color: 'orange', allDay: true },
    ]
    return (
      <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas">
        <CalendarDemo defaultReferenceDate={now} today={now} events={events} locale={LOCALE} noun="排程" showWeekNumbers views={weekView ? ['month', 'week'] : undefined}
          getWeekNumber={firstRowWeek === undefined ? undefined : (firstDay) => firstRowWeek + differenceInCalendarDays(firstDay, new Date(2026, 5, 28)) / 7} />
      </div>
    )
  },
}

/**
 * 切換月份時載入 — 事件還在向後端要(`loading`)
 * 團隊行事曆按 › 換到下一個月,那個月的事件還沒回來:格子與日期照畫,每格一條骨架。
 */
// 只供量測(calendar-month-invariant.mjs 量載入骨架):讀者在設計規格「元件檢閱器」切換 loading
export const LoadingWhileSwitchingMonth: Story = {
  name: '切換月份時載入',
  tags: ['test-only'],
  parameters: {
    docs: {
      description: {
        story:
          '事件載入期間，工具列與日期仍可操作。試著用方向鍵移動，或點日期空白處新增事件。',
      },
    },
  },
  render: () => (
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas">
      <CalendarDemo defaultReferenceDate={now} today={now} events={[]} locale={LOCALE} loading />
    </div>
  ),
}

// ── 行事曆頁:月曆佔滿主區(calendar.spec.md「何時用」放在哪裡)──────────────────────
// 2026-11-27 前「分割畫面側欄(窄寬)」把同一份工作的表格與月曆左右並排、月曆擠在 400 寬的側欄;user(逐字,問句)
// 「你目前把同一個data source的不同 view 左右放反而超奇怪的吧？感覺沒有看過這樣的設計？」「…所以其實這個行事曆非常多數的情況根本不會放在側邊欄內？反而佔滿整個畫面的情況更多？」
// (交接資料夾 notes/decisions/decide152-answers.md「2026-11-27 晚」)→ 改成住在 AppShell 主區的行事曆頁;窄寬示範改成同一種頁在較窄的瀏覽器視窗。
// 骨架照 AppShell 展示「主側欄佈局」(AcmeSidebar / PageHeader / navLabel 同一份;側欄選中「Calendar」,標頭字 = 選中項的字);
// `frameWidth` = 放進模擬瀏覽器、畫布寬 = 這個瀏覽器視窗的寬(同 AppShell 展示 FourRegionShell:SidebarProvider 取消 min-h-svh、AppShell 撐滿畫布、
// Menu 浮層與「新增事件」對話框傳送進畫布)。
// Main 最小寬 = 這一頁的行事曆工具列「收完仍放得下」的寬【AI 推導,2026-12-04 cal2;照 app-shell.spec.md「版面規則」§8】:
// 比這更窄時由 AppShell 處理(Menu 收成細列 / 浮層,再窄整個殼水平捲動),工具列不會被切掉(2026-12-04 前一律 360,
// 有左欄的那一則在視窗 946 以下「…」跑到畫面外、點不到)。值由實量推(2026-12-05 重量:標題下限 128、左欄小月曆左右 loose、
// 左欄 標準 253 / 寬鬆 297;視窗 1280、Menu 展開,把 Main 欄寬直接設成 W、逐 1px 往下,找最後一個工具列不帶 data-overflowing 的 W
// —— 直接量 Main 寬,不經過這裡的常數;兩種密度取較大的):
// - 有左欄(`columns`):標準 683 放得下、682 帶 data-overflowing;寬鬆 763 放得下、762 帶 → 763(Menu 展開 240 時 = 視窗 1003)。
// - 沒有左欄:單月 + 「新事件」的工具列 標準 346 / 寬鬆 382(381 帶);不畫「新事件」的(新增入口在頁首)標準 310 / 寬鬆 342 → 382。
const CALENDAR_PAGE_MAIN_MIN_WIDTH = 382
const CALENDAR_PAGE_WITH_SIDE_COLUMN_MAIN_MIN_WIDTH = 763
// `headerActions` = 頁面標頭右邊的頁面操作(例:整個產品共用的「建立」;PageHeader `actions`)。
// `flush` = 主區裡的月曆貼邊(預設,與傳給 Calendar 的 flush 一致);false = 不貼邊、有框,主區左右下給 loose(calendar.spec.md「外殼」四周距離)。
// `columns` = 主區裡是「行事曆頁自己的左欄 + 行事曆」並排(貼邊):主區上方不給 tight,由各欄自己給 —— 左欄的分隔線是版面切分的線,
// 要從頁首底線開始(action-bar.spec.md「分隔線幾何」:版面切分的 divider 兩側零 gap、貼齊版面);右邊行事曆照舊上 tight,
// 左欄上方對齊工具列中線(calendar-parts.spec.md「導覽小月曆」頂部對齊)。2026-12-04 前左欄也在主區的 tight 裡,直線離頁首底線 12 / 16。
function CalendarPage({ frameWidth, headerActions, flush = true, columns = false, children }: { frameWidth?: number; headerActions?: React.ReactNode; flush?: boolean; columns?: boolean; children: (portalContainer: HTMLElement | null) => React.ReactNode }) {
  const [activeId, setActiveId] = React.useState<string>('calendar')
  const [canvas, setCanvas] = React.useState<HTMLDivElement | null>(null)
  const shell = (
    <SidebarProvider activeId={activeId} onActiveChange={setActiveId} style={frameWidth ? { minHeight: 'auto', height: '100%' } : undefined}>
      <AppShell
        layout="primary-sidebar"
        mainMinWidth={columns ? CALENDAR_PAGE_WITH_SIDE_COLUMN_MAIN_MIN_WIDTH : CALENDAR_PAGE_MAIN_MIN_WIDTH}
        className={frameWidth ? 'h-full' : undefined}
        portalContainer={frameWidth ? canvas : undefined}
        sidebar={<AcmeSidebar />}
        header={<PageHeader title={navLabel(activeId)} actions={headerActions} />}
      >
        {/* 貼邊:主區只給上方內距,左右下由月曆貼齊,工具列自己帶左右 loose —— 一段距離只有一個主人(calendar.spec.md「外殼」貼邊擺法)。
            不貼邊:月曆有框(bounded),主區左右下給 loose(同檔「四周距離」:元件不帶外距,由容器給)。
            上方兩種都 = tight:頁面標頭(ChromeHeader)底下第一個東西是月曆工具列的按鈕 = layoutSpace.spec.md 規則 2 表 element 那一列 → tight
            (格子區的框在工具列下面,不套第 1 列的 loose)。2026-11-29 前是 loose(產品 canary 回報:同頁表格分頁的搜尋列用 tight,切分頁跳 4 / 8px)。 */}
        <div className={columns ? 'h-full' : flush ? 'h-full pt-[var(--layout-space-tight)]' : 'h-full pt-[var(--layout-space-tight)] px-[var(--layout-space-loose)] pb-[var(--layout-space-loose)]'}>{children(frameWidth ? canvas : null)}</div>
      </AppShell>
    </SidebarProvider>
  )
  if (!frameWidth) return shell
  return (
    // 舞台(不是 body):把模擬瀏覽器擺在 Storybook 畫布裡,頁面的 body 在瀏覽器裡面(上方 AppShell 主區)—— 外框是瀏覽器視窗,不套 layoutSpace 規則 2
    <div className="flex h-dvh flex-col p-[var(--layout-space-loose)]">
      {/* 畫布左右各 1px 邊框:外框寬 = frameWidth + 2,畫布(= 這個瀏覽器視窗)剛好 frameWidth */}
      <div className="flex min-h-0 flex-1 flex-col" style={{ width: frameWidth + 2 }}>
        <SimulatedBrowser url="/calendar" height="fill" canvasRef={setCanvas}>
          {shell}
        </SimulatedBrowser>
      </div>
    </div>
  )
}

/**
 * 窄視窗(分割畫面)— 同一種行事曆頁,瀏覽器視窗拉窄到桌機最窄的 500、跟別的視窗並排
 * 月曆照樣佔滿主區;欄寬約 64,月曆只縮內容、不換版面。
 */
// 只供量測(calendar-month-invariant.mjs 量窄欄):讀者在「行事曆頁:填滿主畫面或留外框」切換「視窗」
export const NarrowWindow: Story = {
  name: '窄視窗(分割畫面)',
  tags: ['test-only'],
  parameters: {
    docs: {
      description: {
        story:
          '分割畫面時，看月曆每欄還剩多少空間。欄寬不超過 134px 時，事件先省去開始時間；再窄到放不下「7月1日」時，1 號只寫「1」。讀屏仍會報出完整日期和時間。',
      },
    },
  },
  render: () => {
    // 結帳頁改版的里程碑(全天,end 不含 → 隔天),加上線前一天的審查會議(有時段)與跨三天的資料搬移(有時段、滿 24 小時 = 長條)
    const events: CalendarEvent[] = [
      { id: 'n6', title: '資料搬移', start: `${thisMonth}-06T09:00`, end: `${thisMonth}-08T18:00`, color: 'turquoise' },
      { id: 'n1', title: '設計定稿', start: `${thisMonth}-10`, end: `${thisMonth}-11`, color: 'purple', allDay: true },
      { id: 'n2', title: '金流測試', start: `${thisMonth}-17`, end: `${thisMonth}-18`, color: 'blue', allDay: true },
      { id: 'n3', title: '問答更新', start: `${thisMonth}-22`, end: `${thisMonth}-23`, color: 'green', allDay: true },
      { id: 'n5', title: '上線前審查', start: `${thisMonth}-27T14:00`, end: `${thisMonth}-27T15:00`, color: 'red' },
      { id: 'n4', title: '改版上線', start: `${thisMonth}-28`, end: `${thisMonth}-29`, color: 'red', allDay: true },
    ]
    // 視窗 500(桌機最窄):細列 48 / 64 之後主區 452 / 436,月曆欄寬 64.6 / 62.3 → 1 號只寫「1」、事件不寫時間;主區比 382 寬,工具列放得下、不出水平捲軸
    // 標題下限 96:只有月檢視(calendar.spec.md「工具列」標題的下限;BL-249)
    return (
      <CalendarPage frameWidth={500}>
        {(portalContainer) => (
          <CalendarDemo flush defaultReferenceDate={now} today={now} events={events} locale={LOCALE} titleMinWidth={96} portalContainer={portalContainer} />
        )}
      </CalendarPage>
    )
  },
}

// 門市排班:早班 / 晚班(有時段)與盤點日(全天,end 不含 → 隔天)。全天長條用淡底上字對比 ≥ 4.5 的色相
//(淡底 step-7 的字有 5 個色相不到 4.5,calendar.spec.md「驗證」已知例外 (1)【維持 U10】;同「內容發佈月曆」的取法)
const shiftEvents: CalendarEvent[] = [
  { id: 's1', title: '早班:王小明', start: `${thisMonth}-06T08:00`, end: `${thisMonth}-06T16:00`, color: 'blue' },
  { id: 's2', title: '晚班:林佳穎', start: `${thisMonth}-06T16:00`, end: `${thisMonth}-06T23:00`, color: 'purple' },
  { id: 's3', title: '早班:陳志豪', start: `${thisMonth}-14T08:00`, end: `${thisMonth}-14T16:00`, color: 'blue' },
  { id: 's4', title: '季度盤點', start: `${thisMonth}-24`, end: `${thisMonth}-25`, color: 'turquoise', allDay: true },
]
/**
 * 排班頁的主畫面只放這一個月曆:貼邊擺法(`flush`;貼邊一定不畫外框,calendar.spec.md「外殼」【FRAME-FLUSH(定)】)——
 * 格子區左右下貼齊主畫面的邊,容器的邊就是捲動範圍的邊,外面再一圈框是多的。
 * 窄視窗 = 同一頁在分割畫面(寬度的理由見 NarrowWindow);新增入口在頁首 = 工具列不畫「新事件」(`hideCreate`【維持 U1】),
 * 同一畫面不放兩顆主按鈕,頁首的「建立」打開同一個新增對話框。
 */
function ShiftCalendarPage({ viewport, frame, createEntry, createOnDate }: Pick<DemoArgs, 'viewport' | 'frame' | 'createEntry' | 'createOnDate'>) {
  const createRef = React.useRef<(() => void) | null>(null)
  const narrow = viewport === 'narrow'
  const flush = frame !== 'framed'
  const createInHeader = createEntry === 'header'
  return (
    <CalendarPage
      frameWidth={narrow ? 500 : undefined}
      flush={flush}
      headerActions={createInHeader ? <Button variant="primary" size="sm" startIcon={Plus} onClick={() => createRef.current?.()}>建立</Button> : undefined}
    >
      {(portalContainer) => (
        <CalendarDemo
          flush={flush}
          defaultReferenceDate={now}
          today={now}
          events={shiftEvents}
          locale={LOCALE}
          noun="班次"
          titleMinWidth={narrow ? 96 : undefined}
          portalContainer={portalContainer ?? undefined}
          hideCreate={createInHeader}
          createRef={createRef}
          readOnlyDates={!createOnDate}
        />
      )}
    </CalendarPage>
  )
}
export const FillMainAreaBorderless: Story = {
  name: '行事曆頁:填滿主畫面或留外框',
  args: { viewport: 'full', frame: 'flush', createEntry: 'toolbar', createOnDate: true },
  argTypes: {
    viewport: { name: '視窗', control: { type: 'radio', labels: { full: '整個視窗', narrow: '分割畫面的窄視窗' } }, options: ['full', 'narrow'] },
    frame: { name: '月曆四周', control: { type: 'radio', labels: { flush: '貼齊主畫面', framed: '留外框' } }, options: ['flush', 'framed'] },
    createEntry: { name: '新增入口', control: { type: 'radio', labels: { toolbar: '月曆工具列', header: '頁首' } }, options: ['toolbar', 'header'] },
    createOnDate: { name: '點日期新增', control: 'boolean' },
  },
  parameters: {
    controls: { include: ['視窗', '月曆四周', '新增入口', '點日期新增'] },
    docs: {
      description: {
        story:
          '行事曆獨占主畫面時，格線貼齊左右和底部，工具列仍與頁首對齊。旁邊還有其他內容時，保留外框標示捲動範圍。視窗換成窄的，事件先省去開始時間、留下名稱；欄寬不超過 60px 時，星期也縮成一字。頁首已有「建立」時，工具列不重複放按鈕。只准從按鈕新增時，關掉「點日期新增」，事件仍可點開。',
      },
    },
  },
  render: ({ viewport, frame, createEntry, createOnDate }) => <ShiftCalendarPage viewport={viewport} frame={frame} createEntry={createEntry} createOnDate={createOnDate} />,
}

// ── 工具列由產品自己組、來源、檢視先開一種(0.1.0-beta.158;calendar-parts.spec.md;BL-137 / BL-112 / BL-127 / BL-096 / BL-018)──────────
// 工具列:不傳 `toolbar` = 預設排法(上面每一則);傳了就用 DS 的標準零件自己組,再加產品自己的按鈕。
// 來源:事件以 eventSourceId 指向 eventSources 的一筆(顏色、整本唯讀跟著來源);顯示 / 隱藏由產品存、清單與月曆讀同一份。

// 專案任務:負責人記在 metadata,工具列右邊的「篩選」只看指派給我的
const projectTaskEvents: CalendarEvent[] = [
  { id: 'pt1', title: '結帳頁改版設計稿', start: `${thisMonth}-06`, end: `${thisMonth}-07`, color: 'blue', allDay: true, metadata: { assignee: '我' } },
  { id: 'pt2', title: 'API 速率限制', start: `${thisMonth}-09`, end: `${thisMonth}-10`, color: 'green', allDay: true, metadata: { assignee: '王小明' } },
  { id: 'pt3', title: '付款失敗重試', start: `${thisMonth}-14`, end: `${thisMonth}-15`, color: 'blue', allDay: true, metadata: { assignee: '我' } },
  { id: 'pt4', title: '衝刺規劃會議', start: `${thisMonth}-15T14:00`, end: `${thisMonth}-15T15:00`, color: 'purple', metadata: { assignee: '我' } },
  { id: 'pt5', title: '說明中心文章更新', start: `${thisMonth}-21`, end: `${thisMonth}-22`, color: 'orange', allDay: true, metadata: { assignee: '陳美玲' } },
  { id: 'pt6', title: 'v2.0 上線', start: `${thisMonth}-28`, end: `${thisMonth}-29`, color: 'red', allDay: true, metadata: { assignee: '我' } },
]

/**
 * 專案任務的行事曆分頁(module 層元件,story-rules.md「元件一律定義在 module 層」):篩選是產品自己的資料操作,放在標題右邊。
 * 窄寬時誰先收由產品定(2026-12-05 第 12 項;calendar-parts.spec.md「工具列」收合那條):
 * - 篩選包 `CalendarToolbarItem`,`priority` 給得比「新增任務」(`CalendarCreateButton` 預設 1)小 → 先收;收起後在「…」裡是同一份選項的子選單。
 * - 「…」用 `CalendarOverflowMenu`:匯出、行事曆設定固定放在裡面(常駐),收起的篩選與「新增任務」接在後面 —— 一列只有一顆「…」
 *  (2026-12-05 前產品得自己畫「更多」、明示 hideCreate 把新增放進去,否則窄寬時兩顆;BL-244)。
 * `filterPriority`:只給 test-only「改 priority 的量測頁」換順序用(閘 scripts/gates/browser/calendar-toolbar-parts-invariant.mjs PR1),讀者看的那一則用預設 0。
 */
function ProjectTasksCalendar({ filterPriority = 0 }: { filterPriority?: number }) {
  const [mineOnly, setMineOnly] = React.useState(false)
  const events = mineOnly ? projectTaskEvents.filter((event) => event.metadata?.assignee === '我') : projectTaskEvents
  // 工具列上的篩選選單與收進「…」後的子選單放同一份選項
  const mineOnlyOption = (
    <DropdownMenuCheckboxItem checked={mineOnly} onCheckedChange={(checked) => setMineOnly(checked === true)}>
      只看指派給我的
    </DropdownMenuCheckboxItem>
  )
  return (
    <CalendarDemo
      defaultReferenceDate={now}
      today={now}
      events={events}
      locale={LOCALE}
      noun="任務"
      views={['week', 'month']}
      toolbar={
        <>
          <CalendarNavigation>
            <CalendarTodayButton />
            <CalendarPrevButton />
            <CalendarNextButton />
          </CalendarNavigation>
          <CalendarTitle />
          {/* 可配置的資料操作:text + pressed(套用了就維持按下的樣子;action-bar.spec.md「可配置資料操作」),同 DataTable 工具列的篩選鈕 */}
          <CalendarToolbarItem
            priority={filterPriority}
            applied={mineOnly ? '篩選' : undefined}
            menuItem={
              <DropdownMenuSub>
                <DropdownMenuSubTrigger startIcon={Filter}>篩選</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>{mineOnlyOption}</DropdownMenuSubContent>
              </DropdownMenuSub>
            }
          >
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="text" size="sm" iconOnly startIcon={Filter} aria-label="篩選" pressed={mineOnly} />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">{mineOnlyOption}</DropdownMenuContent>
            </DropdownMenu>
          </CalendarToolbarItem>
          <CalendarViewSwitch />
          <CalendarCreateButton />
          {/* 末端溢出放在最右(action-bar.spec.md 第六節「末端溢出」;圖示與讀屏名稱由行事曆給) */}
          <CalendarOverflowMenu>
            <DropdownMenuItem startIcon={Download} onSelect={() => toast({ variant: 'success', title: '已匯出 Orion 專案.ics' })}>匯出成 .ics</DropdownMenuItem>
            <DropdownMenuItem startIcon={Settings} onSelect={() => toast({ title: '已開啟行事曆設定' })}>行事曆設定</DropdownMenuItem>
          </CalendarOverflowMenu>
        </>
      }
    />
  )
}

/**
 * 工具列由產品自己組 — 專案任務的行事曆分頁,工具列右邊加「篩選」與「更多」(BL-137;下游原本的需求 BL-094)
 */
export const ProductComposedToolbar: Story = {
  name: '工具列由產品自己組:任務篩選與更多',
  parameters: {
    docs: {
      description: {
        story:
          '按「篩選」只看自己的任務。「更多操作」提供匯出與設定。縮小視窗時，篩選會先移入更多操作，最後才收起新增任務。',
      },
    },
  },
  render: () => (
    <CalendarScreen>
      <ProjectTasksCalendar />
    </CalendarScreen>
  ),
  // 先開「篩選」再開「…」(M15 浮層要截得到):截圖停在「…」打開 —— 看得到產品固定放在裡面的匯出與行事曆設定
  play: async ({ canvasElement }) => {
    // 視窗縮到最窄時「篩選」已經收進「…」,就只開「…」;它在橫向捲動區外面,先捲到看得見(觸發鈕看不見時選單不顯示)
    const filter = within(canvasElement).queryByRole('button', { name: '篩選' })
    if (filter) {
      await userEvent.click(filter)
      await expect(await within(document.body).findByRole('menuitemcheckbox', { name: '只看指派給我的' })).toBeInTheDocument()
      await userEvent.keyboard('{Escape}')
    }
    const more = within(canvasElement).getByRole('button', { name: '更多操作' })
    more.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    await userEvent.click(more)
    await expect(await within(document.body).findByRole('menuitem', { name: '匯出成 .ics' })).toBeInTheDocument()
  },
}

// ── 量測夾具(test-only,不進文件頁):同一則工具列,篩選的 priority 換成 2(比「新增任務」的 1 大)──
// 窄寬時「新增任務」先收、篩選後收:收的先後跟著產品給的數字變(scripts/gates/browser/calendar-toolbar-parts-invariant.mjs PR1 對照上面那一則);
// 只服務量測(story-rules.md「Technical probe visibility」)。
export const ProductComposedToolbarPriorityProbe: Story = {
  name: '量測夾具:工具列由產品自己組(篩選比新增晚收)',
  tags: ['test-only'],
  render: () => (
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas">
      <ProjectTasksCalendar filterPriority={2} />
    </div>
  ),
}

// 工作區的行事曆 app:會議、專案任務、公司活動三個來源匯在一起
const WORKSPACE_SOURCES: CalendarEventSource[] = [
  { id: 'meetings', name: '團隊會議', color: 'blue' },
  { id: 'tasks', name: 'Orion 專案任務', color: 'green' },
  // 人資發布、只能看:整個來源唯讀
  { id: 'company', name: '公司活動', color: 'purple', readOnly: true },
]
// 工作區裡其他可以加進來的來源(產品從自己的目錄查):前四個當建議,其餘要搜尋才找得到
const SOURCE_DIRECTORY: CalendarEventSource[] = [
  { id: 'design', name: '設計團隊', color: 'deep-orange' },
  { id: 'sales', name: '業務部', color: 'turquoise' },
  { id: 'room-3f', name: '台北辦公室 3F 大會議室', color: 'yellow', readOnly: true },
  { id: 'holidays', name: '台灣國定假日', color: 'red', readOnly: true },
  { id: 'marketing', name: '行銷部', color: 'magenta' },
  { id: 'support', name: '客服輪值', color: 'indigo' },
  { id: 'lyra', name: 'Lyra 專案任務', color: 'lime' },
  { id: 'room-1f', name: '1F 交誼廳', color: 'amber', readOnly: true },
]
const SUGGESTED_SOURCE_COUNT = 4
// 工作區的事件類別(詳情「類別」欄):色條永遠代表來源,設了類別的事件換的是底色(有底色的長相);只有色條的有時段事件看到的就是來源色
// (calendar.spec.md「事件的兩種長相」前綴列,user 2026-12-01 定 CLICKUP-BAR)
const WORKSPACE_CATEGORIES = [
  { id: 'launch', name: '上線', color: 'red' },
  { id: 'planning', name: '規劃', color: 'blue' },
] as const satisfies readonly { id: string; name: string; color: CalendarEvent['color'] }[]
const workspaceSourceEvents: CalendarEvent[] = [
  { id: 'ws1', title: '設計審查', start: `${thisMonth}-07T10:00`, end: `${thisMonth}-07T11:00`, eventSourceId: 'meetings', location: '台北辦公室 3F 大會議室' },
  { id: 'ws2', title: '衝刺規劃會議', start: `${thisMonth}-08T14:00`, end: `${thisMonth}-08T15:30`, eventSourceId: 'meetings', location: 'Google Meet' },
  { id: 'ws3', title: '結帳頁改版設計稿', start: `${thisMonth}-09`, end: `${thisMonth}-10`, allDay: true, eventSourceId: 'tasks', metadata: { assignee: '陳美玲', status: 'in-progress' } },
  { id: 'ws4', title: '每日站會', start: `${thisMonth}-15T09:30`, end: `${thisMonth}-15T09:45`, eventSourceId: 'meetings', location: 'Slack 語音頻道' },
  { id: 'ws5', title: '付款失敗重試', start: `${thisMonth}-16`, end: `${thisMonth}-17`, allDay: true, eventSourceId: 'tasks', metadata: { assignee: '王小明', status: 'todo' } },
  { id: 'ws6', title: '全員大會', start: `${thisMonth}-17T16:00`, end: `${thisMonth}-17T17:00`, eventSourceId: 'company', location: '1F 交誼廳' },
  { id: 'ws7', title: '員工旅遊', start: `${thisMonth}-23`, end: `${thisMonth}-25`, allDay: true, eventSourceId: 'company' },
  // 任務設了「上線」類別:紅底、字前面一條任務的綠;凍結期跨過週日,下一週那一段也有
  { id: 'ws8', title: 'v2.0 上線', start: `${thisMonth}-28`, end: `${thisMonth}-29`, allDay: true, eventSourceId: 'tasks', color: 'red', categoryId: 'launch', metadata: { assignee: '我', status: 'todo' } },
  { id: 'ws9', title: '上線前程式碼凍結', start: `${thisMonth}-17`, end: `${thisMonth}-22`, allDay: true, eventSourceId: 'tasks', color: 'red', categoryId: 'launch', metadata: { assignee: '王小明', status: 'in-progress' } },
  // 會議設了「規劃」類別,類別色跟團隊會議同是藍 → 藍底 + 藍色條(同色系)
  { id: 'ws10', title: '下半年規劃日', start: `${thisMonth}-10`, end: `${thisMonth}-11`, allDay: true, eventSourceId: 'meetings', color: 'blue', categoryId: 'planning' },
  // 有時段的任務設了「上線」類別:只有色條,色條是任務的綠(類別不在格子上顯示,詳情看得到)
  { id: 'ws11', title: '上線演練', start: `${thisMonth}-27T10:00`, end: `${thisMonth}-27T11:30`, eventSourceId: 'tasks', color: 'red', categoryId: 'launch', metadata: { assignee: '我', status: 'todo' } },
]

// 來源可選的 12 個顏色(= 來源色的全部選項,calendar-parts.spec.md「來源色只有 12 色相」);順序照 CATEGORICAL_HUES。選顏色 = 前綴色票 + 名稱(select.spec.md「選顏色的選單」)
const SOURCE_COLOR_NAMES: Record<CategoricalHue, string> = {
  blue: '藍色', green: '綠色', 'deep-orange': '深橘色', yellow: '黃色', red: '紅色', orange: '橘色',
  amber: '琥珀色', lime: '萊姆色', turquoise: '青色', indigo: '靛色', purple: '紫色', magenta: '洋紅色',
}
/** 色票:外框 = 圖示格 16、圓 = 圖示格 − 2(同狀態點的選項,avatar.spec.md「PresenceDot(公開零件)」);顏色 = 這個來源的色條與勾選框那一階。顏色名稱在旁邊,色票不念 */
function SourceColorSwatch({ hue }: { hue: CategoricalHue }) {
  return <span aria-hidden className="flex size-4 shrink-0 p-px"><span className={cn('flex-1 rounded-full', CAT_ACCENT[hue])} /></span>
}
const SOURCE_COLOR_OPTIONS: SelectOption[] = CATEGORICAL_HUES.map((hue) => ({ value: hue, label: SOURCE_COLOR_NAMES[hue], startContent: <SourceColorSwatch hue={hue} /> }))

/**
 * 「新增來源」對話框(module 層元件,story-rules.md「元件一律定義在 module 層」):只有名稱、顏色兩個欄位 —— user 2026-12-22「新增來源那個 modal,應該只要兩個欄位即可吧？
 * 一個是名稱，一個是選顏色」,取代 BL-199 的「先選種類、再選那一本或貼網址」。需要填的只有名稱(顏色永遠有值)→ 空白時「新增」停用
 * (form-validation.spec.md「Submit Button 狀態」第三列,hook 的 soleRequiredField 算);打開時焦點在名稱(Dialog 預設落點 = 內文第一個欄位)。
 * 工具列「來源」選單與側欄「我的行事曆」都開這一個(useWorkspaceSources)。
 */
function AddEventSourceDialog({ open, onOpenChange, sources, onAdd }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  sources: CalendarEventSource[]
  onAdd: (source: CalendarEventSource) => void
}) {
  const [discardOpen, setDiscardOpen] = React.useState(false)
  const form = useFormValidation({
    // 顏色預設 = 第一個還沒被用掉的(全用過就回第一個):新來源一加進來就跟現有的分得開
    initialValues: { name: '', color: CATEGORICAL_HUES.find((hue) => !sources.some((s) => (s.color ?? 'blue') === hue)) ?? CATEGORICAL_HUES[0] },
    soleRequiredField: 'name',
    validate: { name: (v) => (String(v).trim() ? undefined : '來源名稱必填') },
    onSubmit: (values) => {
      const name = String(values.name).trim()
      onAdd({ id: `source-${sources.length + 1}`, name, color: values.color as CategoricalHue })
      onOpenChange(false)
    },
  })
  return (
    <Dialog open={open} onOpenChange={(next) => (!next && form.isDirty ? setDiscardOpen(true) : onOpenChange(next))}>
      {/* 兩個欄位的短表單,開著時高度不變 → hug;寬度 = 預設 md(同 _calendar-demo.tsx 新增事件) */}
      <DialogContent height="hug">
        <DialogHeader><DialogTitle>新增來源</DialogTitle></DialogHeader>
        <DialogBody>
          <div className="flex flex-col gap-[var(--layout-space-loose)]">
            <Field required invalid={!!form.errors.name}>
              <FieldLabel>名稱</FieldLabel>
              <Input placeholder="例:業務部行事曆" {...form.getInputProps('name')} />
              <FieldError>{form.errors.name}</FieldError>
            </Field>
            <Field>
              <FieldLabel>顏色</FieldLabel>
              <Select options={SOURCE_COLOR_OPTIONS} {...form.getInputProps('color')} />
            </Field>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="tertiary" onClick={() => onOpenChange(false)}>取消</Button>
          <Button variant="primary" loading={form.isSubmitting} disabled={form.submitDisabled} onClick={() => void form.handleSubmit()}>新增</Button>
        </DialogFooter>
        <DiscardChangesDialog open={discardOpen} onOpenChange={setDiscardOpen} onConfirm={() => onOpenChange(false)}>
          「新增來源」填的內容還沒儲存,關閉會遺失這些內容。
        </DiscardChangesDialog>
      </DialogContent>
    </Dialog>
  )
}

/**
 * 工作區的來源(產品存的 state)與「新增來源」流程:工具列「來源」選單與側欄「我的行事曆」兩則範例共用這一份。
 * 新增的排在最後、預設顯示(visibility 沒寫 = 顯示)。每次打開換一個 key:對話框重掛,上一次填一半的不留。
 */
function useWorkspaceSources() {
  const [sources, setSources] = React.useState<CalendarEventSource[]>(WORKSPACE_SOURCES)
  const [visibility, setVisibility] = React.useState<Record<string, boolean>>({})
  const [addOpen, setAddOpen] = React.useState(false)
  const [addKey, setAddKey] = React.useState(0)
  // 選單挑的與對話框填的同一條路:排到最後、報一次「已新增」
  const addSource = (source: CalendarEventSource) => {
    setSources((prev) => [...prev, source])
    toast({ variant: 'success', title: `已新增「${source.name}」` })
  }
  return {
    sources,
    visibility,
    addSource,
    setVisibility,
    openAddSource: () => { setAddKey((k) => k + 1); setAddOpen(true) },
    addSourceDialog: <AddEventSourceDialog key={addKey} open={addOpen} onOpenChange={setAddOpen} sources={sources} onAdd={addSource} />,
  }
}

/**
 * 工具列「來源」選單。開著沒由它自己記,不放在整頁:放在整頁的話,開關一次選單就連同整個月曆重畫一次(BL-1633)。
 *
 * 按鈕觸發、勾了就生效、底部要放「新增來源」→ SelectMenu 型清單(popover.spec.md「按鈕彈出的清單:選單、選單型清單、面板」;BL-213,
 * 2026-12-03 前是 Popover + Command 手工拼)。沒有標題列(觸發鈕的字已說清楚、只有一組,同段「文意可見」;user 2026-12-02「行事曆來源的選單，
 * 不要有 header 吧？直接用像是 select menu 那種 ssot,且最小寬度大概 240px左右看怎樣合適」)、寬度下限 = SelectMenu 預設 max(觸發鈕寬, 15rem)。
 * 每一列的勾選框染成來源色(選項 `checkboxColor`,勾選框同時是顏色圖例);顯示 / 隱藏來源不是「挑一批」→ 不放全選;清單不放列尾「⋯」——
 * 改名 / 改色 / 移除放常駐側欄的 CalendarEventSourceItem 或產品自己的管理頁(calendar-parts.spec.md「來源」)
 */
function SourcesMenu({ sources, visibility, onVisibilityChange, onAddSource }: {
  sources: CalendarEventSource[]
  visibility: Record<string, boolean>
  onVisibilityChange: (next: Record<string, boolean>) => void
  onAddSource: () => void
}) {
  const [open, setOpen] = React.useState(false)
  return (
    <SelectMenu
      multiple
      showSelectAll={false}
      align="end"
      aria-label="來源"
      open={open}
      onOpenChange={setOpen}
      options={sources.map((source) => ({ value: source.id, label: source.name, checkboxColor: source.color }))}
      value={sources.filter((source) => visibility[source.id] !== false).map((source) => source.id)}
      onValueChange={(next) => onVisibilityChange(Object.fromEntries(sources.map((source) => [source.id, (next as string[]).includes(source.id)])))}
      // 開「新增來源」對話框前先收起選單
      footer={<CalendarAddEventSourceButton onClick={() => { setOpen(false); onAddSource() }} />}
    >
      {/* 帶字的來源選單觸發鈕:tertiary(Button 預設)、不帶 pressed(哪些來源被藏起來,看選單裡的勾就知道)——
          AI 建議、user 2026-12-02 採納「按鈕問題照你建議」(BL-191 / BL-198)。工具列帶字下拉鈕的通用規則見 action-bar.spec.md(BL-191) */}
      <Button variant="tertiary" size="sm" startIcon={Layers} endIcon={ChevronDown}>來源</Button>
    </SelectMenu>
  )
}

/**
 * 工作區行事曆(module 層元件):工具列右邊「來源」開選單(勾 = 顯示那個來源的事件,勾選框就是顏色圖例;最後「新增來源」開對話框),
 * 「新增 ▾」選單先選種類;任務點了開產品自己的任務對話框(標準 DS Dialog)、會議開內建詳情、公司活動整本唯讀。
 */
function WorkspaceSourcesCalendar() {
  // 來源清單與顯示 / 隱藏都是產品存的,選單與月曆讀同一份
  const { sources, visibility, setVisibility, openAddSource, addSourceDialog } = useWorkspaceSources()
  return (
    <>
    {addSourceDialog}
    <CalendarDemo
      defaultReferenceDate={now}
      today={now}
      events={workspaceSourceEvents}
      locale={LOCALE}
      eventSources={sources}
      eventSourceVisibility={visibility}
      categories={WORKSPACE_CATEGORIES}
      // 依來源分流:任務開產品自己的任務對話框,其餘開內建詳情(不另開 API:shouldOpenDetail + onEventClick)
      productDetailFor={(event) => event.eventSourceId === 'tasks'}
      // 只有月檢視,標題下限取 96(calendar.spec.md「工具列」標題的下限)
      titleMinWidth={96}
      // 新增入口換成產品自己的「新增 ▾」選單 → 明示 hideCreate
      hideCreate
      toolbar={
        <>
          <CalendarNavigation>
            <CalendarTodayButton />
            <CalendarPrevButton />
            <CalendarNextButton />
          </CalendarNavigation>
          <CalendarTitle />
          <SourcesMenu sources={sources} visibility={visibility} onVisibilityChange={setVisibility} onAddSource={openAddSource} />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="primary" size="sm" startIcon={Plus} endIcon={ChevronDown}>新增</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem startIcon={CalendarPlus} onSelect={() => toast({ title: '已開啟「新增活動」' })}>活動</DropdownMenuItem>
              <DropdownMenuItem startIcon={ListTodo} onSelect={() => toast({ title: '已開啟「新增任務」' })}>任務</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      }
    />
    </>
  )
}

/**
 * 工作區行事曆:多個來源 — 會議、專案任務、公司活動匯在同一個月曆(BL-112 / BL-127)
 */
export const WorkspaceEventSources: Story = {
  name: '多個來源:會議、任務與公司活動',
  parameters: {
    docs: {
      description: {
        story:
          '打開「來源」，取消勾選 Orion 專案任務，看看哪些事件消失。綠色條代表任務來源，全天事件的底色還能區分類別，例如紅底的「v2.0 上線」。建立事件時只記來源，不要把來源的顏色抄進事件，事件自己的顏色優先，抄了以後來源換色就不會跟著變。',
      },
    },
  },
  render: () => (
    <CalendarScreen toolbarKeepsButtons>
      <WorkspaceSourcesCalendar />
    </CalendarScreen>
  ),
  // 打開「來源」清單(染成來源色的勾選框要截得到;M15)
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: '來源' }))
    await expect(await within(document.body).findByRole('option', { name: '公司活動' })).toBeInTheDocument()
  },
}

/**
 * 行事曆頁自己的左欄(module 層元件):導覽小月曆在上、來源清單在下(BL-182;calendar-parts.spec.md「導覽小月曆」「來源」)。
 * 左欄寫法照 overlay-surface.spec.md「左導覽 + 右內容」的程式寫法(寬至少 Sidebar 預設寬、由小月曆撐開;不是拿來切頁的,外層是一般容器、不套 nav;與內容之間的線由這一欄畫;Provider 只給分組標題要的 context)。
 * 小月曆與主行事曆讀寫同一份基準日:點小月曆某天 → 主行事曆換到含那天的期間;主行事曆按 ‹ › / 今天 → 小月曆跟著換月。
 */
// 左欄上方內距 = 工具列中線 − 小月曆年月列中線(calendar-parts.spec.md「導覽小月曆」頂部對齊;D15 乙,user 2026-12-04「其他題目沒問題」):
// 工具列中線 = 頁首底下 tight + sm 控件高 / 2(calendar.spec.md「外殼」四周距離、「工具列」一列 sm);
// 年月列中線 = 小月曆上方內距(DateGrid 每張月曆的上下讀 `--field-px`;左右才讀 `--item-px`,小月曆在左欄換成 loose)+ 年月列高 h-field-xs / 2。
// 標準密度 12 + 14 − 12 − 12 = 2、寬鬆密度 16 + 16 − 12 − 12 = 8;全用 token 寫,密度切換自動跟、不寫死數字。
const SIDE_COLUMN_TOP_INSET = 'pt-[calc(var(--layout-space-tight)_+_var(--field-height-sm)_/_2_-_var(--field-px)_-_var(--field-height-xs)_/_2)]'

const toSourceOption = (source: CalendarEventSource): SelectMenuOption => ({ value: source.id, label: source.name, startContent: <SourceColorSwatch hue={source.color ?? 'blue'} /> })

/**
 * 側欄「＋」的選單(module 層元件):搜尋框 →「建議」一組 → 底部「新增來源」。點一個就加進側欄並收起,已經在側欄的不列;每一項前面放色票、沒有勾選框
 *(user 2026-12-22,看過圖後選定;calendar-parts.spec.md「來源」新增入口【SOURCE-ADD-MENU(定)】)。
 * 兩種資料:產品接了搜尋(預設)→ `suggestions`(標題「建議」內建),打了字換成目錄的搜尋結果(這裡用現成清單代替伺服器);
 * 只有建議清單(`suggestionsOnly`)→ 本機過濾,同一批選項歸在「建議」一組,都加完就是「沒有選項」。
 */
function AddSourceMenu({ sources, onAdd, onCreate, suggestionsOnly = false }: { sources: CalendarEventSource[]; onAdd: (source: CalendarEventSource) => void; onCreate: () => void; suggestionsOnly?: boolean }) {
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState('')
  const available = SOURCE_DIRECTORY.filter((candidate) => !sources.some((source) => source.id === candidate.id))
  const keyword = query.trim().toLowerCase()
  const suggested = available.filter((source) => SOURCE_DIRECTORY.indexOf(source) < SUGGESTED_SOURCE_COUNT).map(toSourceOption)
  const list = suggestionsOnly
    ? { options: suggested.map((option) => ({ ...option, group: 'suggested' })), groups: [{ key: 'suggested', label: '建議' }] }
    : { filterOption: false, suggestions: suggested, options: available.filter((source) => source.name.toLowerCase().includes(keyword)).map(toSourceOption) }
  return (
    <SelectMenu
      aria-label="新增來源"
      open={open}
      onOpenChange={setOpen}
      searchable
      searchPlaceholder="搜尋來源…"
      {...list}
      search={query}
      onSearchChange={setQuery}
      value={null}
      onValueChange={(id) => { const picked = available.find((source) => source.id === id); if (picked) onAdd(picked) }}
      // 開對話框前先收起選單(同工具列「來源」)
      footer={<CalendarAddEventSourceButton onClick={() => { setOpen(false); onCreate() }} />}
    >
      <SidebarGroupAction icon={Plus} aria-label="新增來源" />
    </SelectMenu>
  )
}

function SidebarNavigatorCalendar() {
  const [referenceDate, setReferenceDate] = React.useState(now)
  const { sources, visibility, setVisibility, addSource, openAddSource, addSourceDialog } = useWorkspaceSources()
  return (
    <div className="flex h-full min-h-0">
      {addSourceDialog}
      {/* 欄寬至少 Sidebar 寬、由小月曆撐開(自然寬標準 252 / 寬鬆 296,左右內距 loose、格子固定不縮;calendar-parts.spec.md「導覽小月曆」放哪、多寬)。
          分隔線從頁首底線開始(主區上方不給內距,見 CalendarPage `columns`);上方內距讓小月曆的年月列與右邊工具列同一條中線 */}
      <div data-calendar-side-column="" className={`flex min-w-[var(--sidebar-width)] shrink-0 flex-col border-r border-divider bg-surface ${SIDE_COLUMN_TOP_INSET}`}>
        {/* 語系、今天、事件與勾選的來源都與主行事曆傳同一份(calendar-parts.spec.md「導覽小月曆」) */}
        <CalendarDateNavigator referenceDate={referenceDate} onReferenceDateChange={setReferenceDate} today={now} locale={LOCALE} events={workspaceSourceEvents} eventSourceVisibility={visibility} />
        {/* 來源清單不撐寬左欄(w-0 min-w-full:不算進欄的內容寬、再撐滿欄寬),名稱過長照列的規則截斷 */}
        <SidebarProvider className="min-h-0 w-0 min-w-full flex-col">
          <SidebarGroup>
            <SidebarGroupLabel>我的行事曆</SidebarGroupLabel>
            {/* 新增入口 = 群組標題列尾的＋(sidebar.stories.tsx「建立專案」同款):先出選單挑現成的,底部那顆開的是工具列「來源」選單同一個對話框 */}
            <AddSourceMenu sources={sources} onAdd={addSource} onCreate={openAddSource} />
            {/* 一組來源 = role="group" + 名稱(CalendarEventSourceItem 說明);列自帶左右內距,這一層不再給 */}
            <SidebarGroupContent role="group" aria-label="我的行事曆">
              {sources.map((source) => (
                <CalendarEventSourceItem
                  key={source.id}
                  source={source}
                  visible={visibility[source.id] !== false}
                  onVisibleChange={(visible) => setVisibility((prev) => ({ ...prev, [source.id]: visible }))}
                />
              ))}
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarProvider>
      </div>
      {/* 右邊行事曆:頁首底下第一個東西是工具列的按鈕 → 上方 tight(calendar.spec.md「外殼」四周距離;原本由主區給,這一則改由這一欄自己給) */}
      <div className="min-w-0 flex-1 pt-[var(--layout-space-tight)]">
        <CalendarDemo
          flush
          referenceDate={referenceDate}
          onReferenceDateChange={setReferenceDate}
          today={now}
          events={workspaceSourceEvents}
          locale={LOCALE}
          views={ALL_VIEWS}
          // 開頁是日檢視(貼邊的時間格):0.1.0-beta.161 以前沒寫 defaultView 就開第一個(日),beta.162 起沒寫會開月
          //(calendar-views.spec.md「API」預設檢視【DEFAULT-MONTH(定)】)→ 明寫,畫面維持原樣。
          // 貼邊時間格的例外登記(scripts/data/layout-body-edges-exceptions.json calendar-flush-time-grid-sidebar-sources)量的就是開頁這一格
          defaultView="day"
          eventSources={sources}
          eventSourceVisibility={visibility}
          categories={WORKSPACE_CATEGORIES}
          productDetailFor={(event) => event.eventSourceId === 'tasks'}
        />
      </div>
    </div>
  )
}

/**
 * 側欄:導覽小月曆與來源 — 行事曆頁在主區自己開一條左欄
 */
export const SidebarDateNavigatorAndSources: Story = {
  name: '側欄:導覽小月曆與來源',
  parameters: {
    docs: {
      description: {
        story:
          '切到週檢視後，點側欄小月曆的 7 月 28 日，主行事曆會跳到該週。只在小月曆翻月時，主畫面維持原來的日期。按「我的行事曆」旁的「＋」，挑一個來源就會加進側欄。小月曆上，有事件的日子在數字上方有一顆點，取消勾選「團隊會議」，只有會議的那幾天就沒有點。',
      },
    },
  },
  render: () => (
    <CalendarPage columns>
      {() => <SidebarNavigatorCalendar />}
    </CalendarPage>
  ),
}

// ── 量測夾具(test-only,不進文件頁):＋的選單,產品只有建議清單、沒有接搜尋(BL-838)──
// 都加完之後沒有別的可找 → 「沒有選項」,不是「輸入關鍵字搜尋」(calendar-parts.spec.md「來源」側欄＋的選單)。只服務自動掃描。
function SuggestionsOnlyMenu() {
  const [sources, setSources] = React.useState<CalendarEventSource[]>([])
  return (
    <SidebarProvider className="w-64 flex-col">
      <SidebarGroup>
        <SidebarGroupLabel>我的行事曆</SidebarGroupLabel>
        <AddSourceMenu suggestionsOnly sources={sources} onAdd={(source) => setSources((prev) => [...prev, source])} onCreate={() => {}} />
      </SidebarGroup>
    </SidebarProvider>
  )
}
export const AddSourceMenuSuggestionsOnlyProbe: Story = {
  name: '量測夾具:新增來源選單只有建議',
  tags: ['test-only'],
  render: () => <SuggestionsOnlyMenu />,
  play: async ({ canvasElement }) => {
    const body = within(document.body)
    const plus = within(canvasElement).getByRole('button', { name: '新增來源' })
    for (const name of ['設計團隊', '業務部', '台北辦公室 3F 大會議室', '台灣國定假日']) {
      await userEvent.click(plus)
      await expect(await body.findByText('建議')).toBeInTheDocument()
      await userEvent.click(await body.findByRole('option', { name }))
      await waitFor(() => expect(body.queryByRole('option')).toBeNull())
    }
    await userEvent.click(plus)
    await expect((await body.findAllByText('沒有選項')).length).toBeGreaterThan(0)
    await expect(body.queryByText('輸入關鍵字搜尋')).toBeNull()
  },
}

// ── 量測夾具(test-only,不進文件頁):「新增來源」對話框開著(BL-205;M15)──
// 兩則範例裡的對話框都要點「新增來源」才開,CI 的 a11y 掃描(verify-browser-a11y,含 test-only)與視覺稽核
// 看不到它;這一則直接開著。只服務自動掃描(story-rules.md「Technical probe visibility」)。
export const AddEventSourceDialogOpenProbe: Story = {
  name: '量測夾具:新增來源對話框',
  tags: ['test-only'],
  render: () => <AddEventSourceDialog open onOpenChange={() => {}} sources={WORKSPACE_SOURCES} onAdd={() => {}} />,
  play: async () => {
    await expect(await within(document.body).findByRole('dialog', { name: '新增來源' })).toBeInTheDocument()
    // 只有兩欄;打開時焦點在名稱;顏色預設 = 還沒被用掉的第一個(藍、綠、紫已用 → 深橘色)
    const name = within(document.body).getByRole('textbox', { name: /名稱/ })
    await waitFor(() => expect(document.activeElement).toBe(name))
    await expect(within(document.body).getByRole('combobox', { name: /顏色/ })).toHaveTextContent('深橘色')
  },
}

// ── 量測夾具(test-only,不進文件頁):有來源色條的議程列,鍵盤焦點框要畫在色條上面 ──
// 議程列 / 清單列的焦點框往內畫在外層按鈕上;2026-12-01 規格核對 A:畫顏色的內層若變成定位元素,框會被蓋住(淺色整個不見)。
// 切到週檢視:時間格「上線演練」方塊(方塊圓角比色條大)的色條四角要左右對稱 —— 方塊不得裁到色條(user 2026-12-02「圖一這裡的圓角沒有對稱欸」)。
// scripts/gates/browser/calendar-month-invariant.mjs sourceStrip 區塊 SS5 / SS9 量這一則;只服務量測(story-rules.md「Technical probe visibility」)。
const sourceStripAgendaEvents: CalendarEvent[] = [
  { id: 'sa1', title: 'v2.0 上線', start: `${thisMonth}-15`, end: `${thisMonth}-16`, allDay: true, eventSourceId: 'tasks', color: 'red', categoryId: 'launch' },
  { id: 'sa2', title: '結帳頁改版設計稿', start: `${thisMonth}-16`, end: `${thisMonth}-17`, allDay: true, eventSourceId: 'tasks' },
  { id: 'sa3', title: '上線演練', start: `${thisMonth}-14T10:00`, end: `${thisMonth}-14T11:30`, eventSourceId: 'tasks', color: 'red', categoryId: 'launch' },
]
export const SourceStripAgendaFocusProbe: Story = {
  name: '量測夾具:來源色條 × 議程列焦點框 / 週方塊四角',
  tags: ['test-only'],
  render: () => (
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas">
      <CalendarDemo
        defaultReferenceDate={now}
        today={now}
        locale={LOCALE}
        events={sourceStripAgendaEvents}
        eventSources={WORKSPACE_SOURCES}
        categories={WORKSPACE_CATEGORIES}
        views={['week', 'agenda']}
        scrollTime="09:00"
        defaultView="agenda"
      />
    </div>
  ),
}

// ── 量測夾具(test-only,不進文件頁):多個來源的月檢視 —— 視覺基準圖(BL-186)──
// 同一份事件的展示範例「多個來源」開頁就打開「來源」選單(勾選框的讀屏與對比檢查要量開著的樣子),選單會蓋住兩格日期;
// 標準圖看的是來源色條,這一則不開選單。只服務視覺回歸(scripts/data/visual-assertions.json;story-rules.md「Technical probe visibility」)。
export const SourceStripMonthBaselineProbe: Story = {
  name: '量測夾具:多個來源的月檢視(視覺基準)',
  tags: ['test-only'],
  render: () => (
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas">
      <CalendarDemo
        defaultReferenceDate={now}
        today={now}
        locale={LOCALE}
        events={workspaceSourceEvents}
        eventSources={WORKSPACE_SOURCES}
        categories={WORKSPACE_CATEGORIES}
        views={ALL_VIEWS}
        defaultView="month"
      />
    </div>
  ),
}

// ── 量測夾具(test-only,不進文件頁):多個來源的週檢視 —— 視覺基準圖(BL-186)──
// curated 視覺基準的行事曆場景原本都是月檢視、沒有來源:週檢視的來源色條(有時段方塊的四角、全天列的有底色長相)與
// 週 / 日 / 議程縮短後的標題(「2026年7月」)跑掉,Visual Regression 比不到。這一則開在 7/5–7/11 那一週(「衝刺規劃會議」1.5 小時、
// 「設計審查」1 小時、「結帳頁改版設計稿」綠底綠條、「下半年規劃日」藍底藍條);今天不在這一週,沒有現在時間線。
// 只服務視覺回歸(scripts/data/visual-assertions.json;story-rules.md「Technical probe visibility」)。
export const SourceStripWeekBaselineProbe: Story = {
  name: '量測夾具:多個來源的週檢視(視覺基準)',
  tags: ['test-only'],
  render: () => (
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas">
      <CalendarDemo
        defaultReferenceDate={new Date(2026, 6, 8)}
        today={now}
        locale={LOCALE}
        events={workspaceSourceEvents}
        eventSources={WORKSPACE_SOURCES}
        categories={WORKSPACE_CATEGORIES}
        views={ALL_VIEWS}
        scrollTime="09:00"
        defaultView="week"
      />
    </div>
  ),
}

/**
 * 檢視先開一種、其他擺出來停用並說明原因(BL-096;下游 Tasks 行事曆先只有月檢視)
 */
// 只供量測(disabled-reason-invariant.mjs 量停用檢視的說明):讀者在「團隊行事曆:切換日、週、月、議程」切換「週檢視還沒開放」,何時這樣做看設計原則「使用指引」
export const ViewsComingSoon: Story = {
  name: '檢視先開一種:週 / 日即將推出',
  tags: ['test-only'],
  parameters: {
    docs: {
      description: {
        story:
          '本版只開放月檢視。滑鼠移到「週」或「日」，或用方向鍵聚焦，會看到「即將推出」的說明。',
      },
    },
  },
  render: () => (
    <CalendarScreen>
      <CalendarDemo
        defaultReferenceDate={now}
        today={now}
        events={projectTaskEvents}
        locale={LOCALE}
        noun="任務"
        views={[
          { view: 'day', disabled: true, disabledReason: '即將推出' },
          { view: 'week', disabled: true, disabledReason: '即將推出' },
          'month',
        ]}
      />
    </CalendarScreen>
  ),
}

// 工單(客服 / 維運排程):事件方塊自己畫 —— 優先度 + 工單編號 + 標題,一列、鋪滿外層
const TICKET_PRIORITY_COLOR = { P1: 'red', P2: 'orange', P3: 'blue' } as const
const TICKET_PRIORITY_OPTIONS: SelectOption[] = Object.entries(TICKET_PRIORITY_COLOR).map(([value, tagVariant]) => ({ value, label: value, tagVariant }))
type TicketMeta = { key: string; priority: keyof typeof TICKET_PRIORITY_COLOR }
const ticketEvents: CalendarEvent[] = [
  { id: 'tk1', title: '資料庫遷移', start: `${thisMonth}-07`, end: `${thisMonth}-08`, allDay: true, color: 'neutral', metadata: { key: 'OPS-142', priority: 'P1' } satisfies TicketMeta },
  { id: 'tk2', title: '憑證到期更換', start: `${thisMonth}-10`, end: `${thisMonth}-11`, allDay: true, color: 'neutral', metadata: { key: 'OPS-151', priority: 'P2' } satisfies TicketMeta },
  { id: 'tk3', title: '客戶退款爭議', start: `${thisMonth}-15`, end: `${thisMonth}-16`, allDay: true, color: 'neutral', metadata: { key: 'SUP-388', priority: 'P1' } satisfies TicketMeta },
  { id: 'tk4', title: '說明中心文章校對', start: `${thisMonth}-15`, end: `${thisMonth}-16`, allDay: true, color: 'neutral', metadata: { key: 'SUP-391', priority: 'P3' } satisfies TicketMeta },
  { id: 'tk5', title: '備份還原演練', start: `${thisMonth}-22`, end: `${thisMonth}-23`, allDay: true, color: 'neutral', metadata: { key: 'OPS-160', priority: 'P2' } satisfies TicketMeta },
]

/**
 * 工單方塊的內容(renderEventTile 回傳)—— 只示範「內容放哪」,不是 DS 的方塊版型(DS 不提供自訂方塊的版型或零件,calendar.spec.md「renderEventTile 的分界」;
 * user 2026-12-08「我們應該只要提供下游可以客製化事件的內容的彈性 但我們不用定義版型或是元件吧？」)。
 * 外層(位置、寬、命中、按鈕角色、鍵盤、焦點框)由行事曆給;這裡只用既有的 Tag 與文字樣式寫一行字,
 * 照規格鋪滿外層、只佔一列、自己畫滑過(calendar.spec.md「renderEventTile 的滑過責任歸屬」)。
 */
function TicketTile({ event }: { event: CalendarEvent }) {
  // 剛新增的工單還沒有編號與優先度 → 只寫標題
  const ticket = event.metadata as TicketMeta | undefined
  const { ref: textRef, isTruncated } = useTruncated<HTMLSpanElement>()
  return (
    // 放不下時,滑過整個方塊就出編號加完整標題(同內建事件方塊)
    <Tooltip open={isTruncated ? undefined : false}>
      <TooltipTrigger asChild>
        {/* @layout-space-magic-ok: 事件方塊內部的微間距(元件內部不對外的微幾何,layoutSpace.spec.md「刻意固定值 OK」micro 列);4 = 內建事件方塊的間距與左右內距 */}
        <span className="flex h-full w-full min-w-0 items-center gap-1 rounded-[inherit] px-1 text-body hover:bg-neutral-hover">
          {/* 優先度不縮,外層用 flex 才置中(行內排會跟著文字基線往下偏);工單編號與標題是同一行文字,一起截斷、省略號在行尾(同內建事件方塊的時間與標題) */}
          {ticket && <span className="flex shrink-0"><Tag size="sm" color={TICKET_PRIORITY_COLOR[ticket.priority]}>{ticket.priority}</Tag></span>}
          <span ref={textRef} className="min-w-0 truncate text-foreground">{ticket && <><span className="text-fg-secondary tabular-nums">{ticket.key}</span> </>}{event.title}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent>{ticket && `${ticket.key} `}{event.title}</TooltipContent>
    </Tooltip>
  )
}

/**
 * 自訂事件方塊:工單編號與優先度(BL-018;renderEventTile 給讀者看的真實情境)
 */
export const TicketTiles: Story = {
  name: '自訂事件方塊:工單編號與優先度',
  parameters: {
    docs: {
      description: {
        story:
          '工單先列優先度和編號，方便客服在排程中找回指定案件。點選工單可開啟詳情。',
      },
    },
  },
  render: () => (
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas">
      <CalendarDemo
        defaultReferenceDate={now}
        today={now}
        events={ticketEvents}
        locale={LOCALE}
        noun="工單"
        renderEventTile={(event) => <TicketTile event={event} />}
        // 方塊上有的識別資訊,打開後也找得到:優先度(同一個顏色的標籤)與編號,順序同方塊;都由系統給,這裡只能看
        renderExtra={(event) => {
          const ticket = event.metadata as TicketMeta | undefined
          return (
            <>
              <Field>
                <FieldLabel>優先度</FieldLabel>
                <InlineEdit<string>
                  value={ticket?.priority ?? ''}
                  label="優先度"
                  editable={false}
                  onCommit={() => {}}
                  renderRead={(value) => <Select mode="view" display="tag" size="sm" value={value} options={TICKET_PRIORITY_OPTIONS} />}
                />
              </Field>
              <Field>
                <FieldLabel>工單編號</FieldLabel>
                <InlineEdit value={ticket?.key ?? ''} label="工單編號" editable={false} onCommit={() => {}} />
              </Field>
            </>
          )
        }}
      />
    </div>
  ),
}

/**
 * 預設排法 = 用零件照預設順序組起來(test-only,給 scripts/gates/browser/calendar-toolbar-parts-invariant.mjs 比對):
 * 同一組資料,一則不傳 `toolbar`(TeamWeekView),這一則傳零件組的預設排法 —— 兩邊的工具列 DOM 與每個零件的位置必須一模一樣。
 */
export const ToolbarPartsDefaultComposition: Story = {
  name: '工具列零件組成預設排法',
  tags: ['test-only'],
  render: () => (
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas">
      <CalendarDemo
        defaultReferenceDate={now}
        today={viewsNow}
        events={weekEvents}
        locale={LOCALE}
        categories={TEAM_CATEGORIES}
        views={ALL_VIEWS}
        defaultView="week"
        toolbar={
          <>
            <CalendarNavigation>
              <CalendarTodayButton />
              <CalendarPrevButton />
              <CalendarNextButton />
            </CalendarNavigation>
            <CalendarTitle />
            <CalendarViewSwitch />
            <CalendarCreateButton />
          </>
        }
      />
    </div>
  ),
}

// ── 英文介面、平台統一的日期寫法(calendar.spec.md「事件詳情浮層」時間欄 eventDateFormat;BL-069 / BL-095 產品回報)──────────────
// 平台規定各 app 日期寫成 2026/07/15、時間 24 小時:產品給 DatePicker 的就是這一份 DateFormatOptions(英文語系 + 日期段寫法函式 format),
// 同一份原樣交給 Calendar 的 eventDateFormat;月份標題與星期照 locale="en-US" 排英文,區間連接字也是英文的(2026-12-01 前只能借 zh-TW 語系,連接字變成「至」)。
/** 平台的日期段寫法:年 / 兩位數月 / 兩位數日(跟語系無關) */
const platformDate = (date: Date) => `${date.getFullYear()}/${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getDate()).padStart(2, '0')}`
const PLATFORM_DATE_FORMAT: DateFormatOptions = { locale: 'en-US', format: platformDate }
const PLATFORM_TIME_FORMAT: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }
const PLATFORM_I18N = { dialog: { close: 'Close' } }
const PLATFORM_EVENTS: CalendarEvent[] = [
  { id: 'pf1', title: 'Design review', start: `${thisMonth}-15T10:30`, end: `${thisMonth}-15T11:30`, color: 'blue', location: 'Room 4B', description: 'Second pass on the checkout redesign: installment amounts and error messages.' },
  { id: 'pf2', title: 'Northwind quarterly call', start: `${thisMonth}-16T15:00`, end: `${thisMonth}-16T15:45`, color: 'orange', location: 'Zoom' },
  // 長條用字與淡底對比 ≥ 4.5 的色相(同「英文讀屏字串覆寫」的選色)
  { id: 'pf3', title: 'Team offsite', start: `${thisMonth}-08`, end: `${thisMonth}-10`, color: 'purple', allDay: true, location: 'Yangmingshan' },
  { id: 'pf4', title: 'Sprint planning', start: `${thisMonth}-20T09:00`, end: `${thisMonth}-20T10:00`, color: 'blue', location: 'Room 4B' },
]

/**
 * 英文介面的團隊行事曆(module 層元件,story-rules.md「元件一律定義在 module 層」):點事件開內建詳情、改了寫回;
 * 右上「New event」開新增對話框,日期欄位是同一份平台設定的 DatePicker(兩邊的日期寫法一樣);送出跳 Toast。
 */
function PlatformDateFormatCalendar({ eventDateFormat }: { eventDateFormat?: DateFormatOptions }) {
  const [events, setEvents] = React.useState<CalendarEvent[]>(PLATFORM_EVENTS)
  const [createOpen, setCreateOpen] = React.useState(false)
  const [discardOpen, setDiscardOpen] = React.useState(false)
  const todayIso = `${thisMonth}-15`
  const form = useFormValidation({
    initialValues: { title: '', date: todayIso },
    validate: { title: (v) => (String(v).trim() ? undefined : 'Enter an event name') },
    onSubmit: (values) => {
      const start = String(values.date)
      const next = new Date(`${start}T00:00`)
      next.setDate(next.getDate() + 1)
      const end = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`
      setEvents((prev) => [...prev, { id: `pf-new-${prev.length + 1}`, title: String(values.title).trim(), start, end, color: 'blue', allDay: true }])
      toast({ variant: 'success', title: 'Event added' })
      setCreateOpen(false)
    },
  })
  return (
    // 英文產品:對話框 × 的讀屏名稱經 I18nProvider 換字(dialog.tsx `dialog.close`;lib/i18n/README.md「Fallback chain」)
    <I18nProvider labels={PLATFORM_I18N}>
      <Toaster />
      <Calendar
        defaultReferenceDate={now}
        today={now}
        events={events}
        locale="en-US"
        eventTimeFormat={PLATFORM_TIME_FORMAT}
        eventDateFormat={eventDateFormat}
        labels={ENGLISH_CALENDAR_LABELS}
        prevAriaLabel="Previous month"
        nextAriaLabel="Next month"
        navAriaLabel="Month navigation"
        todayLabel="Today"
        createLabel="New event"
        readOnlyDates
        eventDetail={{ onEventChange: (event, patch) => setEvents((prev) => prev.map((e) => (e.id === event.id ? { ...e, ...patch } : e))) }}
        onCreateEvent={() => { form.reset(); form.setFieldValue('date', todayIso); setCreateOpen(true) }}
      />
      <Dialog open={createOpen} onOpenChange={(next) => (!next && form.isDirty ? setDiscardOpen(true) : setCreateOpen(next))}>
        <DialogContent height="hug">
          <DialogHeader><DialogTitle>New event</DialogTitle></DialogHeader>
          <DialogBody>
            <div className="flex flex-col gap-[var(--layout-space-loose)]">
              <Field required invalid={!!form.errors.title}>
                <FieldLabel>Event name</FieldLabel>
                <Input placeholder="e.g. Design review" {...form.getInputProps('title')} />
                <FieldError>{form.errors.title}</FieldError>
              </Field>
              <Field>
                <FieldLabel>Date</FieldLabel>
                <DatePicker {...PLATFORM_DATE_FORMAT} {...form.getInputProps('date')} />
              </Field>
            </div>
          </DialogBody>
          <DialogFooter>
            <Button variant="tertiary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button variant="primary" loading={form.isSubmitting} onClick={() => void form.handleSubmit()}>Add</Button>
          </DialogFooter>
          <DiscardChangesDialog open={discardOpen} onOpenChange={setDiscardOpen} onConfirm={() => setCreateOpen(false)} title="Discard unsaved changes?" cancelLabel="Cancel" confirmLabel="Discard and close">
            You haven’t added this event yet. Closing will discard what you entered.
          </DiscardChangesDialog>
        </DialogContent>
      </Dialog>
    </I18nProvider>
  )
}

/**
 * 英文介面、平台統一日期寫法 — 產品是英文介面,但平台規定日期一律 2026/07/15(BL-069 / BL-095 產品回報的情境)
 */
// 只供量測(calendar-month-invariant.mjs  DF1 / DF2 量兩種日期寫法):讀者在設計規格「元件檢閱器」切換語系與日期寫法,參數在「元件總覽」
export const EnglishUiPlatformDateFormat: Story = {
  name: '英文介面、平台統一日期寫法',
  tags: ['test-only'],
  // eventDateFormat 放在 args:控制面板拿掉它就看得到沒傳時的寫法(en-US「07/15/2026」);閘 calendar-month-invariant DF1 / DF2 兩種都量,
  // 「畫面沒有中文」另由 scripts/tools/date-segment-format-invariant.mjs 在原始碼層量(同一個寫法函式)
  args: { eventDateFormat: PLATFORM_DATE_FORMAT },
  parameters: {
    docs: {
      description: {
        story:
          '打開 Design review，開始時間為「2026/07/15, 10:30」。在控制面板移除 eventDateFormat，日期便依美式英文顯示為「07/15/2026」，時間維持 24 小時制。',
      },
    },
  },
  render: (args) => (
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas">
      <PlatformDateFormatCalendar eventDateFormat={args.eventDateFormat} />
    </div>
  ),
}

// 日期格唯讀 × 自訂事件方塊的鍵盤契約(test-only 夾具,原本寫在「內容發佈月曆」的 play):日期數字不是按鈕、格子本身是格陣的鍵盤停靠點;
// `renderEventTile` 的外層由元件擁有按鈕角色與 Enter 觸發(calendar.spec.md「renderEventTile 的鍵盤責任歸屬」)。story-demo-focus 閘載入每支 story 並跑 play,斷言不成立就紅。
export const ReadOnlyDatesCustomTileKeyboard: Story = {
  name: '唯讀日期 × 自訂事件方塊鍵盤',
  tags: ['test-only'],
  // @example-basis: packages/design-system/src/components/Calendar/calendar.spec.md「A11y 預設」的「`renderEventTile` 的鍵盤責任歸屬」:「Enter/Space activation」
  parameters: { demoFocus: 'keep' },
  render: () => (
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas">
      <Calendar
        events={[{ id: 'p1', title: '每週電子報', start: `${thisMonth}-02T08:00`, end: `${thisMonth}-02T08:00`, color: 'blue' }]}
        defaultReferenceDate={now}
        today={now}
        renderEventTile={(event) => <Tag size="sm">{event.title}</Tag>}
        onEventClick={customTileActivated}
        readOnlyDates
        onCreateEvent={fn()}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    customTileActivated.mockClear()
    const canvas = within(canvasElement)
    // readOnlyDates:日期數字不是按鈕;格子本身是格陣的鍵盤停靠點,Tab 進來停今天(7/15)。
    // 格子的名稱由內容來(calendar.spec.md「A11y 預設」):完整日期 + 筆數,今天加「今天，」;這天沒有事件,所以名稱就到筆數為止
    await expect(canvas.queryAllByRole('button', { name: /^(今天，)?2026年7月\d{1,2}日/ })).toHaveLength(0)
    const todayCell = canvas.getByRole('gridcell', { name: '今天，2026年7月15日 星期三，0 個事件' })
    await expect(todayCell).toHaveAttribute('tabindex', '0')
    await expect(todayCell).toHaveAttribute('aria-current', 'date')
    // 外層的讀屏名稱 =「{標題}，{開始時間}」(calendar.spec.md「A11y 預設」事件列;自訂內容也一樣,名稱由元件給)
    const tile = await canvas.findByRole('button', { name: '每週電子報，上午8:00' })
    tile.focus()
    await userEvent.keyboard('{Enter}')
    await expect(customTileActivated).toHaveBeenCalledTimes(1)
  },
}

// onEventClick 的錨點(test-only 夾具;calendar.spec.md「API」`onEventClick={(event, { anchor }) => …}`【總帳更正 #4】):
// 第二個參數的 anchor = 被點的那一列 / 那一段 —— 產品拿它開自己的詳情浮層。「年中盤點」7/10(五)–7/13(一)在週日換週處切成兩段,
// 點哪一段、從哪一段 Enter,anchor 就是哪一段;最後一題是對照:程式化 click() 不搬焦點,焦點留在日期鈕上,anchor 仍是被點的那一段
//(從 document.activeElement 反推的寫法在這一題會交出日期鈕)。story-demo-focus 閘載入每支 story 並跑 play,斷言不成立就紅。
const eventClickAnchor = fn()
const ANCHOR_EVENTS: CalendarEvent[] = [
  // 全天 7/10–7/13:end 不含 → 14(calendar.spec.md「資料語意」)
  { id: 'ac1', title: '年中盤點', start: `${thisMonth}-10`, end: `${thisMonth}-14`, color: 'purple', allDay: true },
  { id: 'ac2', title: '供應商簽約', start: `${thisMonth}-16T14:00`, end: `${thisMonth}-16T15:00`, color: 'blue' },
]
export const EventClickAnchor: Story = {
  name: '點事件交出錨點',
  tags: ['test-only'],
  // @example-basis: packages/design-system/src/components/Calendar/calendar.spec.md「onEventClick={(event, { anchor }) => …}」
  parameters: { demoFocus: 'keep' },
  render: () => (
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas">
      <Calendar
        defaultReferenceDate={now}
        today={now}
        locale={LOCALE}
        events={ANCHOR_EVENTS}
        onDateClick={fn()}
        onEventClick={eventClickAnchor}
        onCreateEvent={fn()}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    eventClickAnchor.mockClear()
    // 每一段事件的外層帶 data-calendar-covers(涵蓋的日子);可點的帶 data-calendar-tile
    const pieceOn = (iso: string) => canvasElement.querySelector<HTMLElement>(`[data-calendar-tile][data-calendar-covers~="${iso}"]`)
    const first = pieceOn(`${thisMonth}-10`)
    const second = pieceOn(`${thisMonth}-13`)
    const signing = pieceOn(`${thisMonth}-16`)
    const day13 = canvasElement.querySelector<HTMLButtonElement>(`button[data-calendar-day="${thisMonth}-13"]`)
    if (!first || !second || !signing || !day13 || first === second) throw new Error('「年中盤點」沒有切成兩段(7/10–7/11、7/12–7/13),或找不到 7/16 的事件 / 7/13 的日期鈕')
    const anchorOf = (call: number) => (eventClickAnchor.mock.calls[call]?.[1] as { anchor?: HTMLElement } | undefined)?.anchor
    // 滑鼠點長條的第二段 → anchor = 第二段(不是長條的第一段)
    await userEvent.click(second)
    await expect(eventClickAnchor).toHaveBeenCalledTimes(1)
    await expect(eventClickAnchor.mock.calls[0][0]).toMatchObject({ id: 'ac1' })
    await expect(anchorOf(0)).toBe(second)
    // 點第一段 → 第一段;點有時段的一列 → 那一列
    await userEvent.click(first)
    await expect(anchorOf(1)).toBe(first)
    await userEvent.click(signing)
    await expect(anchorOf(2)).toBe(signing)
    // 鍵盤:7/13 的日期鈕 F2 進格 → 焦點在第二段 → Enter → anchor = 第二段
    day13.focus()
    await userEvent.keyboard('{F2}')
    await expect(document.activeElement).toBe(second)
    await userEvent.keyboard('{Enter}')
    await expect(anchorOf(3)).toBe(second)
    // 對照:焦點在 7/13 的日期鈕上,程式化點第一段(click() 不搬焦點)→ anchor 仍是第一段,焦點仍在日期鈕
    day13.focus()
    first.click()
    await expect(document.activeElement).toBe(day13)
    await expect(anchorOf(4)).toBe(first)
  },
}

// 詳情只能看(test-only 夾具;calendar.spec.md「事件詳情浮層」內文欄位【AI 推導】「isEditable 為 false 時空欄位不列、各欄位 InlineEdit editable={false}」):
// 客戶端行事曆同步進來的會議,本產品不能改 → isEditable 一律 false。這一筆沒有地點、說明、類別,只能看時也不畫全天【ALLDAY-VIEW(定)】→ 詳情只列時間;
// 每一欄都不可點(沒有隱形的編輯鈕)。scripts/gates/browser/calendar-month-invariant.mjs DT-readonly 量這一則。
export const DetailViewOnly: Story = {
  name: '詳情只能看',
  tags: ['test-only'],
  // @example-basis: packages/design-system/src/components/Calendar/calendar.spec.md「事件詳情浮層」內文欄位最後一條(isEditable 為 false)
  render: () => (
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas">
      <CalendarDemo
        defaultReferenceDate={now}
        today={now}
        locale={LOCALE}
        categories={TEAM_CATEGORIES}
        isEditable={() => false}
        events={[{ id: 'sync1', title: '宏達工業季度回顧(客戶行事曆同步)', start: `${thisMonth}-16T14:00`, end: `${thisMonth}-16T15:30`, color: 'orange' }]}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: /^宏達工業季度回顧/ }))
    await within(document.body).findByRole('dialog', { name: '宏達工業季度回顧(客戶行事曆同步)' })
  },
}

// 欄位名特別長的詳情(test-only 夾具):標籤欄碰到上限 → 名稱換行、不截短,日期加時間編輯中照樣放得下。語言由網址參數 language 換;
// scripts/gates/browser/calendar-month-invariant.mjs 的 DT-lang-* 每種語言開一次,跟「任務用內建詳情，會議同一個月曆」的會議 / 任務 / 只能看一起量。
export const DetailLongNames: StoryObj<{ language: DetailLanguage }> = {
  name: '欄位名特別長的詳情',
  tags: ['test-only'],
  args: { language: 'zh-TW' },
  argTypes: { language: { control: 'radio', options: ['zh-TW', 'en-US', 'ja-JP', 'de-DE'] } },
  // @example-basis: packages/design-system/src/components/Calendar/calendar.spec.md「事件詳情浮層」內文欄位的標籤欄
  render: ({ language }) => (
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas">
      <DetailLongNamesFixture language={language} />
    </div>
  ),
}

// 詳情交回的修改(test-only 夾具):onEventChange 每呼叫一次記一筆(畫在範例下方的紀錄列,閘從 DOM 讀),
// 標題故意長到在格子裡被截斷(關詳情後焦點回到截斷方塊時不跳提示的量測用,DT-tip)。標題列放產品自己的兩個操作「延後一週」「延到下個月」(eventDetail.actions;事件被移走時詳情跟到新位置 / 留在原位、焦點歸還的量測用)。
// scripts/gates/browser/calendar-month-invariant.mjs DT-commit / DT-move / DT-fallback 量這一則。
const shiftDays = (value: string | Date, days: number): string | Date => {
  if (value instanceof Date) return new Date(value.getFullYear(), value.getMonth(), value.getDate() + days, value.getHours(), value.getMinutes())
  const [date, time] = value.split('T')
  const [y, m, d] = date.split('-').map(Number)
  const next = new Date(y, m - 1, d + days)
  const iso = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`
  return time ? `${iso}T${time}` : iso
}
function DetailChangeLogDemo() {
  const [log, setLog] = React.useState<{ id: string; patch: Partial<CalendarEvent> }[]>([])
  return (
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas flex flex-col gap-2">
      <output data-calendar-change-log={JSON.stringify(log)}>
        <SpecLabel>onEventChange 呼叫 {log.length} 次{log.length ? `,最後一次:${JSON.stringify(log[log.length - 1].patch)}` : ''}</SpecLabel>
      </output>
      <div className="flex-1 min-h-0">
        <CalendarDemo
          defaultReferenceDate={now}
          today={now}
          locale={LOCALE}
          events={[{ id: 'mv1', title: '設計審查:結帳頁改版第二輪(信用卡分期顯示)', start: `${thisMonth}-07T10:00`, end: `${thisMonth}-07T11:00`, color: 'blue' }]}
          onEventChange={(event, patch) => setLog((prev) => [...prev, { id: event.id, patch }])}
          extraActions={(event, update) => (
            <>
              <Button variant="text" size="sm" onClick={() => update({ start: shiftDays(event.start, 7), end: shiftDays(event.end ?? event.start, 7) })}>延後一週</Button>
              <Button variant="text" size="sm" onClick={() => update({ start: shiftDays(event.start, 31), end: shiftDays(event.end ?? event.start, 31) })}>延到下個月</Button>
            </>
          )}
        />
      </div>
    </div>
  )
}
export const DetailChangeLog: Story = {
  name: '詳情交回的修改',
  tags: ['test-only'],
  // @example-basis: packages/design-system/src/components/Calendar/calendar.spec.md「API(第一段)」:eventDetail.onEventChange(event, patch) 必填,patch 只帶這一次改到的欄位
  render: () => <DetailChangeLogDemo />,
}

// 英文產品覆寫讀屏字串(test-only 夾具):`labels` 逐鍵換掉 DS 預設的繁中(calendar.spec.md「A11y 預設」字串可覆寫),
// 已有個別參數的字串(‹ › / 月份導覽 / 今天 / 新事件)照用那些參數。play 斷言覆寫真的生效、沒有一句預設中文漏出來;
// scripts/gates/browser/calendar-month-invariant.mjs 也開這一則量(對照組:把名稱改回預設中文 → 紅)。
// 同一則也是 `eventTimeFormat` 的夾具:英文產品要 24 小時制(10:00,不是 en-US 預設的 10:00 AM;calendar.spec.md「資料語意」時間顯示「eventTimeFormat 可覆寫」)。
const ENGLISH_EVENTS: CalendarEvent[] = [
  { id: 'en1', title: 'Design review', start: `${thisMonth}-07T10:00`, end: `${thisMonth}-07T11:00`, color: 'blue' },
  // 長條用字與淡底對比 ≥ 4.5 的色相(green 長條的字 3.71,不在範例新增 color-contrast 違規;同「內容發佈月曆」的選色)
  { id: 'en2', title: 'Offsite', start: `${thisMonth}-08`, end: `${thisMonth}-10`, color: 'purple', allDay: true },
]
export const EnglishLabelsOverride: Story = {
  name: '英文讀屏字串覆寫',
  tags: ['test-only'],
  // @example-basis: packages/design-system/src/components/Calendar/calendar.spec.md「A11y 預設」的「字串可覆寫」
  render: () => (
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas">
      <Calendar
        defaultReferenceDate={now}
        today={now}
        events={ENGLISH_EVENTS}
        locale="en-US"
        eventTimeFormat={{ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }}
        labels={ENGLISH_CALENDAR_LABELS}
        prevAriaLabel="Previous month"
        nextAriaLabel="Next month"
        navAriaLabel="Month navigation"
        todayLabel="Today"
        createLabel="New event"
        onDateClick={fn()}
        onEventClick={fn()}
        onCreateEvent={fn()}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('grid', { name: 'Calendar, July 2026' })).toBeInTheDocument()
    const today = canvas.getByRole('button', { name: 'Today, Wednesday, July 15, 2026, 0 events' })
    await expect(today).toHaveAttribute('aria-current', 'date')
    await expect(canvas.getByRole('button', { name: 'Thursday, July 16, 2026, 0 events' })).not.toHaveAttribute('aria-current')
    // 事件名稱也用 consumer 的字;開始時間照 eventTimeFormat(24 小時制,不是 en-US 預設的「10:00 AM」),畫面與名稱同一個格式
    await expect(canvas.getByRole('button', { name: 'Design review, 10:00' })).toBeInTheDocument()
    await expect(canvas.getByRole('button', { name: 'Offsite, July 8 – July 9, all day' })).toBeInTheDocument()
    // 窄欄只隱藏可見的時間，讀屏名稱仍保留時間。等欄寬量測和重排完成再核對同一筆事件。
    await waitFor(() => {
      const cell = canvasElement.querySelector('[role="gridcell"]')
      const width = cell && layoutBorderBox(cell).width
      if (!cell || !width) throw new Error('日曆欄寬尚未就緒')
      const review = canvas.getByRole('button', { name: 'Design review, 10:00' })
      const time = review.querySelector('[data-calendar-time]')
      return width <= calendarTitleOnlyMaxPx(calendarFontOf(cell), new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }))
        ? expect(time).not.toBeInTheDocument()
        : expect(time).toHaveTextContent(/^10:00$/)
    })
    // 預設的繁中一句都不出現(格陣名稱、日期名稱、今天前綴、事件名稱)
    await expect(canvas.queryAllByRole('grid', { name: /月行事曆/ })).toHaveLength(0)
    await expect(canvas.queryAllByRole('button', { name: /今天，|個事件|星期|全天|上午|下午/ })).toHaveLength(0)
  },
}

// 時間字的長短每種語言不同(test-only 夾具):`locale` 與時制由網址的 args 換,欄寬由閘設 —— scripts/gates/browser/calendar-month-invariant.mjs NT6 / NT7
// (`week` = 開週檢視,NW5 量表頭的星期與日期框)量「寫了時間,標題還看得到兩個字」與「時間字不比中文長的語言,135 起就寫」。
const TIME_TEXT_EVENTS: CalendarEvent[] = [
  { id: 'tt1', title: '設計討論會議', start: `${thisMonth}-07T10:22`, end: `${thisMonth}-07T11:00`, color: 'blue' },
  { id: 'tt2', title: '上線前審查會議', start: `${thisMonth}-08T22:22`, end: `${thisMonth}-08T23:00`, color: 'green' },
]
export const TimeTextByLanguage: StoryObj<{ language: string; hours: 'auto' | '12' | '24'; week: boolean }> = {
  name: '時間字長短(各語言)',
  tags: ['test-only'],
  // @example-basis: packages/design-system/src/components/Calendar/calendar.spec.md「窄寬度(桌機 RWD)」的「寬度不夠時先留標題、拿掉時間」
  args: { language: 'ko-KR', hours: 'auto', week: false },
  render: ({ language, hours, week }) => (
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas">
      <Calendar
        defaultReferenceDate={now}
        today={now}
        events={TIME_TEXT_EVENTS}
        locale={language}
        views={week ? ['week', 'month'] : undefined}
        defaultView={week ? 'week' : undefined}
        eventTimeFormat={hours === 'auto' ? undefined : { hour: 'numeric', minute: '2-digit', hour12: hours === '12' }}
        onDateClick={fn()}
        onEventClick={fn()}
        onCreateEvent={fn()}
      />
    </div>
  ),
}

// 點格內空白也帶鍵盤位置(calendar.spec.md「Cell 規則 › 命中區」):
// 滑鼠點日期格的空白處(不是日期數字鈕、不是事件方塊)後,鍵盤停靠點與焦點都搬到這一天的日期鈕 ——
// 之後方向鍵從這一格出發,而不是從上一次鍵盤停的那一格。test-only:以 play 當閘
// (story-demo-focus 閘會載入每支 story 並跑 play,斷言不成立就紅);對照組 = 先把停靠點放在別的日子,證明真的搬過來。
// 點日期鈕本身、按「今天」搬停靠點兩條由 scripts/gates/browser/calendar-month-invariant.mjs 量(那支同時量月格的版面)。
export const CellBlankClickMovesKeyboardStop: Story = {
  name: '點格內空白帶鍵盤位置',
  tags: ['test-only'],
  // @example-basis: packages/design-system/src/components/Calendar/calendar.spec.md「Cell 規則」的「點格內空白處也把鍵盤位置帶過來」
  parameters: { demoFocus: 'keep' },
  render: () => (
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas">
      <Calendar defaultReferenceDate={now} today={now} events={[]} onDateClick={fn()} onEventClick={fn()} onCreateEvent={fn()} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    // 找格子用日期停靠點的屬性 data-calendar-day(不比對畫面上的字:每月 1 號顯示「7月1日」,calendar.spec.md「Cell 規則」Q15(定))
    const dayButton = (iso: string) => canvasElement.querySelector<HTMLButtonElement>(`button[data-calendar-day="${iso}"]`)
    const dateButton = dayButton(`${thisMonth}-22`)
    const cell = dateButton?.closest<HTMLElement>('[role="gridcell"]')
    if (!dateButton || !cell) throw new Error('找不到 22 號的格或日期鈕')
    // 對照組:先把鍵盤停靠點放在別的日子(當月 1 號)
    const otherButton = dayButton(`${thisMonth}-01`)
    if (!otherButton) throw new Error('找不到 1 號的日期鈕')
    otherButton.focus()
    await expect(document.activeElement).toBe(otherButton)
    await expect(dateButton).toHaveAttribute('tabindex', '-1')
    // 點格子本身(user-event 的 click 落在格子元素、不是日期鈕;格內沒有事件方塊)
    await userEvent.click(cell)
    await expect(document.activeElement).toBe(dateButton)
    await expect(dateButton).toHaveAttribute('tabindex', '0')
    await expect(otherButton).toHaveAttribute('tabindex', '-1')
  },
}

// 量測依據 visual-assertions.json
export const EmptyCalendar: Story = {
  name: '空行事曆',
  tags: ['test-only'],
  render: () => (
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas">
      <CalendarDemo events={[]} defaultReferenceDate={now} today={now} locale={LOCALE} readOnlyDates />
    </div>
  ),
}
