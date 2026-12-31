// Calendar 三層 story 共用的示範殼(`_` 前綴 = 示範用的私有 helper,不進 index)。
// 月曆的三個點擊目標各給一個真實的結果,取代瀏覽器原生 alert(原生對話框不是 DS 元件):
//   點事件方塊 → 內建詳情浮層(`eventDetail`):各欄就地改、改了寫回事件、標題列「⋯」收「刪除」(action-bar.spec.md「業務操作」 破壞性動作收進溢出選單);
//   點日期 / 右上角「新事件」→ Dialog「新增事件」(名稱必填 + 日期),送出成功跳 Toast、事件排進月曆
//  (送出成功的宣告照 form-validation.spec.md「Submit 成功宣告」;對話框表單的接法同 dialog.stories.tsx 建立專案表單)。
// 依據:user 2026-10-21 確認頁 D13「d13照你建議」(點事件看名稱與日期、點日期 / 新事件開表單);點事件的內容由 calendar.spec.md【C7、Q5(定)】擴成詳情。
// `detailFields` / `renderExtra` = 內建詳情挑哪幾個內建欄位、再加產品自己的欄位(`eventDetail.fields` / `renderExtra`;BL-353);
// `productDetailFor` = 依事件分流(`shouldOpenDetail` + `onEventClick`):回 true 的那幾筆由產品自己處理,這裡開標準的 DS Dialog(標準標題列 + 內文,
// 不另設樣式;user 2026-12-08「我不想要範例出現這種客製化的，因為這個客製化太醜了」—— 2026-12-08 前是手刻的 Popover);
// `hideCreate` + `createRef` = 新增入口由頁面提供(頁首「建立」打開同一個對話框)。
// 日期格唯讀(`readOnlyDates`)照樣唯讀 —— 殼只替可點的那一半接上結果;唯讀的事件(單筆 / 來源 `readOnly`)照開詳情,只能看、不給「刪除」。
import * as React from 'react'
import { addDays, addHours, format } from 'date-fns'
import { DEFAULT_DATE_LOCALE } from '@/design-system/lib/date-locale'
import { MoreVertical, Trash2 } from 'lucide-react'
import { Calendar, type CalendarCategory, type CalendarEvent, type CalendarEventDetailField, type CalendarLabels, type CalendarProps } from './calendar'
import { calendarEventIsReadOnly, normalizeEvents, parseEventDate } from './calendar-layout'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter } from '@/design-system/components/Dialog/dialog'
import { DescriptionItem, DescriptionList } from '@/design-system/components/DescriptionList/description-list'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { Button } from '@/design-system/components/Button/button'
import { Field, FieldLabel, FieldError, useFormValidation } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
import type { SelectOption } from '@/design-system/components/Select/select'
import { DatePicker } from '@/design-system/components/DatePicker/date-picker'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { returnFocusToOpener } from '@/design-system/lib/overlay-focus-return'
import { DiscardChangesDialog } from '@/design-system/stories-helpers/scene/discard-changes-dialog'

type CalendarDemoProps = Omit<CalendarProps, 'onDateClick' | 'onEventClick' | 'eventDetail' | 'shouldOpenDetail' | 'onCreateEvent' | 'hideCreate' | 'readOnlyDates'> & {
  /**
   * 新增入口由頁面提供(Calendar `hideCreate`):工具列不畫「新事件」;頁面自己的「建立」鈕經 `createRef.current()` 打開同一個新增對話框
   *(示範殼的新增流程只有一份)
   */
  hideCreate?: boolean
  createRef?: React.MutableRefObject<(() => void) | null>
  /**
   * 依事件分流詳情(`shouldOpenDetail` + `onEventClick`):回 true 的那幾筆由產品自己處理 —— 開產品的任務對話框(標準 DS Dialog),其餘開內建詳情。
   * 例:同一個月曆裡任務開任務對話框、會議開內建詳情。
   */
  productDetailFor?: (event: CalendarEvent) => boolean
  /** 這一筆的詳情要哪幾個內建欄位(`eventDetail.fields`;沒傳 = 全部) */
  detailFields?: (event: CalendarEvent) => readonly CalendarEventDetailField[] | undefined
  readOnlyDates?: boolean
  /** 新增的是什麼(工具列與「…」選單的新增鈕、對話框標題「新增{noun}」、欄位「{noun}名稱」、送出後「{noun}已新增」);預設「事件」,新增鈕用元件自己的字 */
  noun?: string
  /** 介面換成別的語言時給整組字;給了就不看 `noun` 的字(有給 `noun` 時,新增鈕照這一組的 `createTitle`) */
  words?: CalendarDemoWords
  /** 詳情的類別清單(`eventDetail.categories`;沒傳 = 詳情沒有「類別」欄) */
  categories?: readonly CalendarCategory[]
  /** 這一筆能不能改(`eventDetail.isEditable`;預設全部可改) */
  isEditable?: (event: CalendarEvent) => boolean
  /** 詳情的額外欄位(`eventDetail.renderExtra`);第二個參數把修改寫回這一筆(產品自己的欄位,例:任務的負責人、狀態) */
  renderExtra?: (event: CalendarEvent, update: (patch: Partial<CalendarEvent>) => void) => React.ReactNode
  /** 標題列「⋯」前面再放的操作(例:「開完整編輯」;`eventDetail.actions` 的一部分);第二個參數把修改寫回這一筆(產品自己的操作,例「延後一週」) */
  extraActions?: (event: CalendarEvent, update: (patch: Partial<CalendarEvent>) => void) => React.ReactNode
  /** 詳情交回修改時另外通知(寫回事件之後;test-only 夾具記錄呼叫次數與內容用) */
  onEventChange?: (event: CalendarEvent, patch: Partial<CalendarEvent>) => void
  /** 「新增事件」對話框傳送到哪裡(整頁示範放進模擬瀏覽器時 = 畫布,對話框只蓋這個瀏覽器視窗;story-rules.md「整頁情境」) */
  portalContainer?: HTMLElement | null
}

const isoOf = (d: Date) => format(d, 'yyyy-MM-dd')
/** 任務的狀態(示範資料記在 `metadata.status`;內建詳情的額外欄位與產品的任務對話框讀同一份) */
export const TASK_STATUSES: SelectOption[] = [
  { value: 'todo', label: '待處理', tagVariant: 'neutral' },
  { value: 'in-progress', label: '進行中', tagVariant: 'blue' },
  { value: 'done', label: '已完成', tagVariant: 'green' },
]

/**
 * 產品的任務對話框裡那一行日期:單日「7月12日」;跨日「7月20日 – 7月22日」;全天事件加「· 全天」。
 * 日期寫法與元件事件列的讀屏名稱同一組 Intl 選項({ month: 'long', day: 'numeric' },跟 locale 走;calendar.spec.md「A11y 預設」事件列),
 * 不自己拼「7 月 12 日」—— 同一頁不出現第三種日期寫法。
 * 畫在哪幾天照元件同一份資料語意(calendar-layout.ts normalizeEvents:end 不含、只有日期 → 全天、未滿 24 小時只算開始那天)。
 */
const eventWhen = (event: CalendarEvent, locale: string, allDay: string) => {
  const [entry] = normalizeEvents([event])
  if (!entry) return ''
  const dayText = new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric' })
  const s = dayText.format(entry.firstDay)
  const e = dayText.format(entry.lastDay)
  return `${s === e ? s : `${s} – ${e}`}${entry.allDay ? ` · ${allDay}` : ''}`
}

/** 英文產品給 `labels` 的整份字(已有個別參數的字串 —— ‹ › / 月份導覽 / 今天 / 新事件 —— 不在這裡;calendar.spec.md「A11y 預設」字串可覆寫) */
export const ENGLISH_CALENDAR_LABELS: CalendarLabels = {
  grid: (monthTitle) => `Calendar, ${monthTitle}`,
  day: (fullDate, count) => `${fullDate}, ${count} ${count === 1 ? 'event' : 'events'}`,
  todayPrefix: 'Today, ',
  weekNumberHeader: 'W',
  weekNumber: (week) => `Week ${week}`,
  event: (title, when, allDay) => `${title}, ${when}${allDay ? ', all day' : ''}`,
  more: (fullDate, count) => `${fullDate}, ${count} more ${count === 1 ? 'event' : 'events'}`,
  moreListClose: 'Close',
  // 事件詳情的字
  detailClose: 'Close',
  detailTitle: 'Title',
  detailStart: 'Start',
  detailEnd: 'End',
  detailErrorEndBeforeStart: 'End can’t be before start',
  detailAllDay: 'All day',
  detailLocation: 'Location',
  detailLocationPlaceholder: 'Add location…',
  detailDescription: 'Description',
  detailDescriptionPlaceholder: 'Add description…',
  detailCategory: 'Category',
  detailCategoryPlaceholder: 'Choose a category…',
  // 週 / 日 / 議程的字(2026-11-28 第二段加)
  viewMonth: 'Month',
  viewWeek: 'Week',
  viewDay: 'Day',
  viewYear: 'Year',
  viewAgenda: 'Agenda',
  viewSwitch: 'View',
  weekPrev: 'Previous week',
  weekNext: 'Next week',
  dayPrev: 'Previous day',
  dayNext: 'Next day',
  yearPrev: 'Previous year',
  yearNext: 'Next year',
  agendaPrev: (days) => `Previous ${days} days`,
  agendaNext: (days) => `Next ${days} days`,
  viewNav: (viewName) => `${viewName} navigation`,
  weekGrid: (title) => `Week calendar, ${title}`,
  dayGrid: (title) => `Day calendar, ${title}`,
  year: (title) => `Year calendar, ${title}`,
  agenda: (title) => `Agenda, ${title}`,
  slot: (fullDate, time) => `${fullDate} ${time}`,
  allDay: 'All day',
  allDayCell: (fullDate, count) => `${fullDate}, all day, ${count} ${count === 1 ? 'event' : 'events'}`,
  goToDay: (fullDate) => `${fullDate}, open day view`,
  goToWeek: (week) => `Week ${week}, open week view`,
  goToMonth: (monthTitle) => `${monthTitle}, open month view`,
  agendaDayOf: (day, total) => `Day ${day} of ${total}`,
  agendaFrom: (time) => `From ${time}`,
  agendaUntil: (time) => `Until ${time}`,
  agendaEmpty: 'No events',
  viewSwitchMenu: (viewName) => `${viewName}, View`,
  toolbarMore: 'More actions',
  toolbarMoreApplied: (label, applied) => `${label} (applied: ${applied.join(', ')})`,
  toolbar: 'Calendar toolbar',
}

/** 示範殼自己的字(刪除、新增對話框、產品的任務對話框);沒傳 = 繁中,換語言的範例從 ./_detail-languages.ts 給 */
export interface CalendarDemoWords {
  moreActions: string
  remove: string
  removed: string
  undo: string
  createTitle: string
  name: string
  namePlaceholder: string
  nameRequired: string
  date: string
  cancel: string
  create: string
  discardTitle: string
  discardBody: string
  discardConfirm: string
  created: string
  allDay: string
  assignee: string
  status: string
  statuses: Readonly<Record<'todo' | 'in-progress' | 'done', string>>
}
const demoWordsZh = (noun: string): CalendarDemoWords => ({
  moreActions: '更多操作',
  remove: '刪除',
  removed: `${noun}已刪除`,
  undo: '復原',
  createTitle: `新增${noun}`,
  name: `${noun}名稱`,
  namePlaceholder: '例:設計審查',
  nameRequired: `${noun}名稱必填`,
  date: '日期',
  cancel: '取消',
  create: '新增',
  discardTitle: '要放棄未儲存的修改?',
  discardBody: `「新增${noun}」填的內容還沒儲存,關閉會遺失這些內容。`,
  discardConfirm: '不儲存並關閉',
  created: `${noun}已新增`,
  allDay: '全天',
  assignee: '負責人',
  status: '狀態',
  statuses: { todo: '待處理', 'in-progress': '進行中', done: '已完成' },
})

/** 月曆 + 三個點擊目標的結果 + 這一則 story 自己的 Toaster(toast.spec.md「app-level-one」允許 Storybook 每個 story root 一個) */
export function CalendarDemo({
  events: initialEvents = [], readOnlyDates, noun, words = demoWordsZh(noun ?? '事件'), today, categories, isEditable, detailFields, renderExtra, extraActions, onEventChange, portalContainer,
  hideCreate = false, createRef, productDetailFor, ...rest
}: CalendarDemoProps) {
  const [events, setEvents] = React.useState<CalendarEvent[]>(initialEvents)
  // 新增那一筆的編號一路往上加、不重用:照目前筆數算的話,刪掉一筆再新增(或刪除後按「復原」)會有兩筆同編號,改一筆連另一筆一起改
  const createdCount = React.useRef(0)
  const [createOpen, setCreateOpen] = React.useState(false)
  const [discardOpen, setDiscardOpen] = React.useState(false)
  // 打開時帶進去的那一天不算改過:有沒有改過跟它比,不跟表單的初始值比
  const [openedDate, setOpenedDate] = React.useState('')
  const form = useFormValidation({
    initialValues: { title: '', date: isoOf(today ?? new Date()) },
    validate: { title: (v) => (String(v).trim() ? undefined : words.nameRequired) },
    onSubmit: (values) => {
      const id = `new-${(createdCount.current += 1)}`
      const date = String(values.date)
      // 從週 / 日時間格點空白時段打開的:在那個時刻新增一小時(長度由產品定,calendar-views.spec.md「空白時段」;示範取一小時)
      const time = slotTime.current
      if (time) {
        const start = `${date}T${time}`
        const endAt = format(addHours(parseEventDate(start), 1), "yyyy-MM-dd'T'HH:mm")
        setEvents((prev) => [...prev, { id, title: String(values.title).trim(), start, end: endAt, color: 'blue' }])
        toast({ variant: 'success', title: words.created })
        setCreateOpen(false)
        return
      }
      // 新增的是那一天的全天事件:end 不含 → 寫隔天(calendar.spec.md「資料語意」;寫同一天會被當成零長度、開發期警告)
      const end = isoOf(addDays(parseEventDate(date), 1))
      setEvents((prev) => [...prev, { id, title: String(values.title).trim(), start: date, end, color: 'blue' }])
      toast({ variant: 'success', title: words.created })
      setCreateOpen(false)
    },
  })
  // 每次打開都是空白表單,日期 = 點的那一天(右上角開的 = 今天);同 dialog.stories.tsx 建立專案:打開那一刻 reset
  // 週 / 日時間格點空白時段(onDateClick 第二個參數 allDay: false)= 在那個時刻新增;月格、全天列、右上角「新事件」= 全天
  const slotTime = React.useRef<string | null>(null)
  const openCreate = (on: Date, details?: { allDay: boolean }) => {
    slotTime.current = details && !details.allDay ? format(on, 'HH:mm') : null
    form.reset()
    form.setFieldValue('date', isoOf(on))
    setOpenedDate(isoOf(on))
    setCreateOpen(true)
  }
  const updateEvent = (target: CalendarEvent, patch: Partial<CalendarEvent>) =>
    setEvents((prev) => prev.map((e) => (e.id === target.id ? { ...e, ...patch } : e)))
  const removeEvent = (target: CalendarEvent) => {
    setEvents((prev) => prev.filter((e) => e.id !== target.id))
    toast({ variant: 'success', title: words.removed, action: { label: words.undo, onClick: () => setEvents((prev) => [...prev, target]) } })
  }
  // 產品自己處理的那幾筆(productDetailFor):開任務對話框;anchor = 被點的那一段 / 那一列,關掉時焦點還給它(對話框沒有觸發鈕)
  const [openEvent, setOpenEvent] = React.useState<CalendarEvent | null>(null)
  const anchorRef = React.useRef<HTMLElement | null>(null)
  const dateProps = readOnlyDates ? { readOnlyDates: true as const } : { onDateClick: openCreate }
  // 頁面提供新增入口時,頁面的「建立」鈕打開同一個對話框(右上角那顆不畫)
  React.useImperativeHandle(createRef, () => () => openCreate(today ?? new Date()))
  const createProps = hideCreate ? { hideCreate: true as const } : { onCreateEvent: () => openCreate(today ?? new Date()) }
  const openProductDetail = (event: CalendarEvent, { anchor }: { anchor: HTMLElement }) => { anchorRef.current = anchor; setOpenEvent(event) }
  const detail = {
    // 改了哪一欄就寫回哪一欄(事件資料由產品持有;calendar.spec.md「禁止事項」第 2 條)
    onEventChange: (event: CalendarEvent, patch: Partial<CalendarEvent>) => {
      updateEvent(event, patch)
      onEventChange?.(event, patch)
    },
    isEditable,
    fields: detailFields,
    renderExtra: renderExtra ? (event: CalendarEvent) => renderExtra(event, (patch) => updateEvent(event, patch)) : undefined,
    categories,
    // 標題列操作位:「⋯」收「刪除」(破壞性動作預設收進溢出選單,action-bar.spec.md「業務操作」;溢出圖示 MoreVertical,ui-development.md Icon canonical)
    // 只能看的那一筆(唯讀、或 isEditable 回 false)不給「刪除」:能不能刪跟能不能改是同一個權限判斷,由產品決定(calendar.spec.md「API(第一段)」eventDetail 那條「誰決定」)【AI 推導】。
    // 一個操作都沒有時回 null,不回空的 <></>:標題列只看 actions 有沒有值,空 Fragment 也算有,會在 × 前面多畫一條孤立的分隔線(overlay-surface.tsx surfaceHeaderRow)
    actions: (event: CalendarEvent) => {
      const extra = extraActions?.(event, (patch) => updateEvent(event, patch))
      const canDelete = !calendarEventIsReadOnly(event, rest.eventSources?.find((source) => source.id === event.eventSourceId)) && isEditable?.(event) !== false
      if (extra == null && !canDelete) return null
      return (
        <>
        {extra}
        {canDelete && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="text" iconOnly size="sm" startIcon={MoreVertical} aria-label={words.moreActions} />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem startIcon={Trash2} className="text-error" onSelect={() => removeEvent(event)}>{words.remove}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        )}
        </>
      )
    },
  }
  const eventProps = productDetailFor
    // 依事件分流:productDetailFor 回 true 的那幾筆交給產品(shouldOpenDetail 回 false → onEventClick),其餘開內建詳情
    ? { eventDetail: detail, shouldOpenDetail: (event: CalendarEvent) => !productDetailFor(event), onEventClick: openProductDetail }
    : { eventDetail: detail }
  const openStatus = (['todo', 'in-progress', 'done'] as const).find((status) => status === openEvent?.metadata?.status)
  return (
    <>
      <Toaster />
      <Calendar {...(noun ? { createLabel: words.createTitle } : null)} {...rest} today={today} events={events} {...dateProps} {...eventProps} {...createProps} />
      {productDetailFor && (
        // 產品的任務對話框 = 標準 DS Dialog:標題列放任務名稱、內文列出日期 / 負責人 / 狀態,不另設樣式(同工作區點任務開自己的任務對話框)。
        // 內容只有幾行、開著時高度不變 → hug;幾個欄位疊成一欄 → 預設 md(dialog.spec.md「高度軸」「寬度檔位」)
        <Dialog open={openEvent != null} onOpenChange={(next) => { if (!next) setOpenEvent(null) }}>
          <DialogContent height="hug" portalContainer={portalContainer} onCloseAutoFocus={(e) => returnFocusToOpener(e, anchorRef.current, { noTrigger: true })}>
            <DialogHeader><DialogTitle>{openEvent?.title}</DialogTitle></DialogHeader>
            <DialogBody>
              <DescriptionList>
                <DescriptionItem label={words.date}>{openEvent ? eventWhen(openEvent, rest.locale ?? DEFAULT_DATE_LOCALE, words.allDay) : null}</DescriptionItem>
                <DescriptionItem label={words.assignee}>{typeof openEvent?.metadata?.assignee === 'string' ? openEvent.metadata.assignee : null}</DescriptionItem>
                <DescriptionItem label={words.status}>{openStatus ? words.statuses[openStatus] : null}</DescriptionItem>
              </DescriptionList>
            </DialogBody>
          </DialogContent>
        </Dialog>
      )}
      <Dialog open={createOpen} onOpenChange={(next) => (!next && (form.values.title !== '' || form.values.date !== openedDate) ? setDiscardOpen(true) : setCreateOpen(next))}>
        {/* 兩個欄位的短表單,開著的時候內容高度不變 → hug(dialog.spec「高度軸」判準,同建立專案) */}
        <DialogContent height="hug" portalContainer={portalContainer}>
          <DialogHeader><DialogTitle>{words.createTitle}</DialogTitle></DialogHeader>
          <DialogBody>
            <div className="flex flex-col gap-[var(--layout-space-loose)]">
              <Field required invalid={!!form.errors.title}>
                <FieldLabel>{words.name}</FieldLabel>
                <Input placeholder={words.namePlaceholder} {...form.getInputProps('title')} />
                <FieldError>{form.errors.title}</FieldError>
              </Field>
              <Field>
                <FieldLabel>{words.date}</FieldLabel>
                <DatePicker {...form.getInputProps('date')} />
              </Field>
            </div>
          </DialogBody>
          <DialogFooter>
            <Button variant="tertiary" onClick={() => setCreateOpen(false)}>{words.cancel}</Button>
            <Button variant="primary" loading={form.isSubmitting} onClick={() => void form.handleSubmit()}>{words.create}</Button>
          </DialogFooter>
          <DiscardChangesDialog open={discardOpen} onOpenChange={setDiscardOpen} onConfirm={() => setCreateOpen(false)} title={words.discardTitle} cancelLabel={words.cancel} confirmLabel={words.discardConfirm} portalContainer={portalContainer}>
            {words.discardBody}
          </DiscardChangesDialog>
        </DialogContent>
      </Dialog>
    </>
  )
}
