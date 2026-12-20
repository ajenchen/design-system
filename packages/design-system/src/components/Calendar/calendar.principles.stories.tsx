// @principles-rationale: Merged WhenToUse + WhenNotToUse + VsDatePicker into a single
// `UsageGuidance` story (3 sections) per 2026-04-26 user mandate to consolidate
// decision-related stories. ColorSemantic + ViewSwitchRule(2026-11-28 前是 MonthViewOnlyRule)+ ReadOnlyRule kept as separate principles.
// 2026-11-26 加三則事件詳情的原則(DetailReadingFirstRule / DetailBesideListRule / FullEditInDialogRule;calendar.spec.md「事件詳情浮層」)。
import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { type CalendarEvent } from './calendar'
import { CalendarDemo } from './_calendar-demo'
import { DatePicker } from '@/design-system/components/DatePicker/date-picker'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { Button } from '@/design-system/components/Button/button'
import { PeoplePicker } from '@/design-system/components/PeoplePicker/people-picker'
import type { PersonValue } from '@/design-system/components/PeoplePicker/person-display'
import { Select } from '@/design-system/components/Select/select'
import { toast } from '@/design-system/components/Toast/toast'
import { demoPersonData } from '@/design-system/stories-helpers/scene/person-card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter, DialogClose } from '@/design-system/components/Dialog/dialog'
import { TutorialPage, UsageSection, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Calendar/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// 視覺基線同時釘住顯示月與 today SSOT，避免跨月/換日造成 snapshot 漂移。
const now = new Date(2026, 6, 15)
const thisMonth = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0')
// 月份標題 / 星期名照讀者的中文產品排(同展示頁 calendar.stories.tsx 的 LOCALE;元件預設 2026-11-24 起也是 'zh-TW',之前是 'en-US');事件名稱也用中文(2026-11-21 前是英文,SIB-PV)。
const LOCALE = 'zh-TW'
// 日期格二擇一、事件方塊三擇一:可點就接回調(型別層必填;事件方塊是 eventDetail 內建詳情或 onEventClick),不可點就寫 readOnlyDates / readOnlyEvents
//(calendar.spec.md「日期格與事件方塊:可點或唯讀」)。右上角「新事件」是全域新增入口,onCreateEvent 與 hideCreate(頁面已有新增入口)二擇一(同段「新事件」那條,M23(f))。
// 原則頁的可點範例也給**真的結果**(CalendarDemo:點事件開內建詳情、點日期 / 新事件開「新增事件」對話框、送出跳 Toast),與展示頁同一個示範殼。

// 規則外框(標題 / 說明 / 間距)= 共用教學頁元件。
// 說明的字級 / 字色由共用元件擁有(text-caption + text-fg-muted,tutorial-page.tsx 檔頭;字色 = color.spec.md:96 caption 列),本頁不另選。
const TutorialRule = createTutorialRule()

// 範例只限寬度、不再包框:月曆自己的外殼已經有框線與圓角(calendar.spec.md「外殼」;外面再包一層 = 框中框,同 DataTable 設計原則頁直接放元件)
const ExampleFrame = ({ children }: { children: React.ReactNode }) => (
  <div className="max-w-5xl">{children}</div>
)

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => {
    const [deadline, setDeadline] = React.useState('2026-07-15')
    return (
      <TutorialPage>
        <UsageSection kind="when">
          <p>日期之間的關係會影響安排時，把行事曆放在主畫面。例如在<StoryLink kind="Design System/Components/Calendar/展示" name="產品上線週">產品上線週</StoryLink>核對凍結期、發版日和客服輪值有沒有重疊。</p>
        </UsageSection>
        <UsageSection kind="whenNot">
          <p>要依負責人排序、篩選和批次處理任務，用 DataTable。若只需要依序讀近期的行程，行事曆可切到議程檢視。</p>
        </UsageSection>
        <UsageSection kind="siblings">
          <TutorialRule
            title="填入截止日用 DatePicker"
            note="表單只需回傳選定的日期。要一起填入起訖日，改用 DatePicker.Range。"
            paragraph={false}
          >
            <div className="max-w-xs">
              <Field>
                <FieldLabel>截止日期</FieldLabel>
                <DatePicker value={deadline} onChange={setDeadline} />
              </Field>
            </div>
          </TutorialRule>
        </UsageSection>
      </TutorialPage>
    )
  },
}

// ── 原則 — Event color 是類別語意,不是 severity ─────────────────────────────
export const ColorSemantic: Story = {
  name: '用顏色區分事件類別',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="用顏色辨認團隊，緊急程度寫進標題"
        note="比較工程組的衝刺規劃與緊急修正，兩筆都維持橘色。即使不看顏色，標題也能告訴讀者哪件事要優先處理。"
        paragraph={false}
      >
        <ExampleFrame>
          {/* 容器刻意比整月矮(格陣在裡面捲),但四個團隊的事件(第二到第四週)都要整列看得到:h-84 時第四週 7/22 那一列離可視範圍底 14、第五週露出一點(提示可捲) */}
          <div className="h-84">
            <CalendarDemo
              defaultReferenceDate={now}
              locale={LOCALE}
              today={now}
              events={[
                { id: '1', title: '設計組:設計審查', start: `${thisMonth}-05T10:00`, end: `${thisMonth}-05T11:00`, color: 'blue' },
                { id: '2', title: '工程組:衝刺規劃', start: `${thisMonth}-08T14:00`, end: `${thisMonth}-08T15:30`, color: 'orange' },
                { id: '3', title: '工程組:緊急修正結帳頁金額', start: `${thisMonth}-12T18:00`, end: `${thisMonth}-12T18:00`, color: 'orange' },
                { id: '4', title: '業務組:季度檢討', start: `${thisMonth}-18T14:00`, end: `${thisMonth}-18T16:00`, color: 'green' },
                { id: '5', title: '行銷組:行銷週會', start: `${thisMonth}-22T10:00`, end: `${thisMonth}-22T11:00`, color: 'purple' },
              ] as CalendarEvent[]}
            />
          </div>
        </ExampleFrame>
      </TutorialRule>
    </TutorialPage>
  ),
}

// ── 原則 — 檢視切換(2026-11-28 第二段:週 / 日 / 議程上線,原「僅支援月檢視」MonthViewOnlyRule 的內容已不成立、改寫成這一則;
//    calendar-views.spec.md「API」views 那條、「工具列」檢視切換條)──────
// 團隊行事曆的真實用法:同一份事件,主管看整月分布、成員排本週時段、出門前看接下來幾天的議程 → 產品開四種;
// 只記全天假日的公司假日行事曆沒有時段資料,開週 / 日只會是一片空時間格 → 只開月,工具列不畫切換鈕。
const viewSwitchEvents: CalendarEvent[] = [
  { id: 'v1', title: 'v2.0 發布週', start: `${thisMonth}-13`, end: `${thisMonth}-18`, color: 'blue', allDay: true },
  { id: 'v2', title: '產品週會', start: `${thisMonth}-14T09:00`, end: `${thisMonth}-14T11:00`, color: 'purple' },
  { id: 'v3', title: '設計審查', start: `${thisMonth}-15T10:00`, end: `${thisMonth}-15T11:00`, color: 'blue' },
  { id: 'v4', title: '宏達工業季度回顧', start: `${thisMonth}-16T14:00`, end: `${thisMonth}-16T15:30`, color: 'orange' },
]
export const ViewSwitchRule: Story = {
  name: '檢視切換',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="按工作需要提供檢視"
        note="月檢視看分布，週檢視找衝突，日檢視排細節，議程依序列出行程。若只有全天假日，保留月檢視即可，工具列會省去切換鈕。"
        paragraph={false}
      >
        <ExampleFrame>
          <div className="h-[480px]">
            <CalendarDemo
              defaultReferenceDate={now}
              locale={LOCALE}
              today={now}
              events={viewSwitchEvents}
              views={['day', 'week', 'month', 'agenda']}
              defaultView="week"
            />
          </div>
        </ExampleFrame>
      </TutorialRule>
    </TutorialPage>
  ),
}

// ── 原則 — 事件詳情(2026-11-26,calendar.spec.md「事件詳情浮層」「點清單裡的事件」「本元件的層次」)────────────────
// 三則都用示範殼的內建詳情(eventDetail);play 打開要看的那一層(M15:點一下才看得到的狀態)。
const detailCategories = [
  { id: 'meeting', name: '內部會議', color: 'blue' },
  { id: 'customer', name: '客戶會議', color: 'orange' },
] as const satisfies readonly { id: string; name: string; color: CalendarEvent['color'] }[]

export const DetailReadingFirstRule: Story = {
  name: '詳情以閱讀為主、就地改一欄',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="只改一欄時，直接在詳情裡改"
        note="會議換地點時，點「設計審查」的地點欄，改好按 Enter 或點到別處即可。時間和說明仍可對照。"
        paragraph={false}
      >
        <ExampleFrame>
          <div className="h-[560px]">
            <CalendarDemo
              defaultReferenceDate={now}
              locale={LOCALE}
              today={now}
              categories={detailCategories}
              events={[
                { id: 'r1', title: '設計審查', start: `${thisMonth}-07T10:00`, end: `${thisMonth}-07T11:00`, color: 'blue', categoryId: 'meeting', location: '台北辦公室 3F 大會議室', description: '結帳頁改版第二輪:確認信用卡分期的金額顯示與錯誤訊息。' },
                { id: 'r2', title: '宏達工業季度回顧', start: `${thisMonth}-16T14:00`, end: `${thisMonth}-16T15:30`, color: 'orange', categoryId: 'customer', location: '宏達工業 新竹廠' },
              ] as CalendarEvent[]}
            />
          </div>
        </ExampleFrame>
      </TutorialRule>
    </TutorialPage>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: /^設計審查,/ }))
    await within(document.body).findByRole('dialog', { name: '設計審查' })
  },
}

export const DetailBesideListRule: Story = {
  name: '清單留著、旁邊開詳情',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="連續查閱多筆事件時，保留當天清單"
        note="從「+N」打開一筆詳情，原本那列會保持醒目。按一次 Esc 回到那列繼續查閱，再按一次才回到月曆。"
        paragraph={false}
      >
        <ExampleFrame>
          <div className="h-[560px]">
            <CalendarDemo
              defaultReferenceDate={now}
              locale={LOCALE}
              today={now}
              events={[
                { id: 'b1', title: '上線前檢查', start: `${thisMonth}-15T09:00`, end: `${thisMonth}-15T09:30`, color: 'blue' },
                { id: 'b2', title: '發布 v2.0', start: `${thisMonth}-15T10:00`, end: `${thisMonth}-15T11:00`, color: 'blue' },
                { id: 'b3', title: '上線公告', start: `${thisMonth}-15T11:00`, end: `${thisMonth}-15T11:30`, color: 'green' },
                { id: 'b4', title: '合作夥伴通知', start: `${thisMonth}-15T13:00`, end: `${thisMonth}-15T13:30`, color: 'turquoise' },
                { id: 'b5', title: '監控輪值', start: `${thisMonth}-15T14:00`, end: `${thisMonth}-15T22:00`, color: 'purple' },
                { id: 'b6', title: '客服待命', start: `${thisMonth}-15T15:00`, end: `${thisMonth}-15T18:00`, color: 'yellow' },
                { id: 'b7', title: '慶功', start: `${thisMonth}-15T18:30`, end: `${thisMonth}-15T20:30`, color: 'orange' },
              ] as CalendarEvent[]}
            />
          </div>
        </ExampleFrame>
      </TutorialRule>
    </TutorialPage>
  ),
  play: async ({ canvasElement }) => {
    const day = `${thisMonth}-15`
    const opened = `[data-calendar-more-list="${day}"]`
    // 「+N」剛掛上時會被 Radix 換成新節點一次(設計規格「狀態行為:「+N」清單開著」的註解):每一輪重抓當下那一顆點,點到清單開出來為止
    await waitFor(async () => {
      if (document.querySelector(opened)) return
      const button = canvasElement.querySelector<HTMLElement>(`[data-calendar-more="${day}"]`)
      await expect(button?.isConnected).toBe(true)
      await userEvent.click(button as HTMLElement)
      await expect(document.querySelector(opened)).not.toBeNull()
    })
    const list = document.querySelector<HTMLElement>(opened) as HTMLElement
    await userEvent.click(within(list).getByRole('button', { name: /^客服待命,/ }))
    await within(document.body).findByRole('dialog', { name: '客服待命' })
  },
}

// 完整編輯的與會者:DS 的 PeoplePicker + 名冊裡的人(stories-helpers/data/people.ts;scripts/gates/static/demo-people-roster-invariant.mjs)
const ATTENDEE_POOL = [demoPersonData('張美真', 64), demoPersonData('林伯彥', 64), demoPersonData('Alice Chen', 64), demoPersonData('Bob Lin', 64)]

function FullEditExample() {
  const [editing, setEditing] = React.useState<CalendarEvent | null>(null)
  const [attendees, setAttendees] = React.useState<PersonValue[]>(ATTENDEE_POOL.slice(0, 2))
  // 儲存給真的結果(同示範殼送出新增:成功跳 Toast;form-validation.spec.md「Submit 成功宣告」),不是只把對話框關掉
  const save = () => {
    toast({ variant: 'success', title: `已儲存「${editing?.title ?? ''}」` })
    setEditing(null)
  }
  return (
    <>
      <CalendarDemo
        defaultReferenceDate={now}
        locale={LOCALE}
        today={now}
        events={[
          { id: 'f1', title: '季度業務檢討', start: `${thisMonth}-21T14:00`, end: `${thisMonth}-21T16:00`, color: 'green', location: '台北辦公室 5F 董事會議室' },
        ] as CalendarEvent[]}
        // 「開完整編輯」放在標題列操作位,「⋯」之前(action-bar.spec.md:121 / :125:可見操作在前、溢出永遠在末端)
        extraActions={(event) => <Button variant="text" size="sm" onClick={() => setEditing(event)}>開完整編輯</Button>}
      />
      <Dialog open={editing != null} onOpenChange={(open) => { if (!open) setEditing(null) }}>
        <DialogContent height="hug">
          <DialogHeader><DialogTitle>編輯「{editing?.title}」</DialogTitle></DialogHeader>
          <DialogBody>
            <div className="flex flex-col gap-[var(--layout-space-loose)]">
              <Field>
                <FieldLabel>與會者</FieldLabel>
                <PeoplePicker value={attendees} people={ATTENDEE_POOL} onChange={setAttendees} />
              </Field>
              <Field>
                <FieldLabel>重複</FieldLabel>
                <Select options={[{ value: 'none', label: '不重複' }, { value: 'weekly', label: '每週' }, { value: 'quarterly', label: '每季' }]} defaultValue="quarterly" />
              </Field>
            </div>
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild><Button variant="tertiary">取消</Button></DialogClose>
            <Button variant="primary" onClick={save}>儲存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

export const FullEditInDialogRule: Story = {
  name: '要一次填很多欄位時開完整編輯',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="邀請與會者、設定重複這類要一次填很多欄位的事,不塞進詳情浮層:在標題列放「開完整編輯」,打開對話框"
        note="詳情浮層是閱讀為主、偶爾改一欄;要一次填寫多個欄位(表單)時改用對話框或側邊面板,不在浮層裡再疊一層表單。產品把「開完整編輯」放在 eventDetail.actions(標題列操作位),點了開自己的 Dialog。"
        paragraph={false}
      >
        <ExampleFrame>
          <div className="h-[560px]"><FullEditExample /></div>
        </ExampleFrame>
      </TutorialRule>
    </TutorialPage>
  ),
}

// ── 原則 — 日期格與事件方塊:可點就接回調,不可點就明說唯讀(2026-09-26,待辦總帳 L8 / C15)──────────────
export const ReadOnlyRule: Story = {
  name: '唯讀的日期格與事件',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="分開決定日期與事件能否點選"
        note="公司假日只供查閱，日期格不接受新增，假日標記也不開詳情。仍能用方向鍵瀏覽日期，新增假日則從工具列進入。"
        paragraph={false}
      >
        <ExampleFrame>
          {/* 整月都要看得到(23–24 號的年中盤點在第四週):高度同 calendar.anatomy.stories.tsx 整月示範 */}
          <div className="h-[560px]">
            <CalendarDemo
              defaultReferenceDate={now}
              locale={LOCALE}
              today={now}
              readOnlyDates
              readOnlyEvents
              noun="假日"
              events={[
                // 全天,end 不含(calendar.spec.md「資料語意」):創立紀念日一天 → end 隔天;年中盤點週四、週五關兩天 → end 週六,畫成一條橫跨兩格的長條
                // 全公司的假日不屬於任何類別 → 中性灰 neutral(calendar.spec.md「事件的兩種長相」neutral 那條;與展示頁「團隊行事曆」同一筆同一色)
                { id: 'h1', title: '公司創立紀念日', start: `${thisMonth}-03`, end: `${thisMonth}-04`, color: 'neutral', allDay: true },
                { id: 'h2', title: '年中盤點(辦公室關閉)', start: `${thisMonth}-23`, end: `${thisMonth}-25`, color: 'neutral', allDay: true },
              ] as CalendarEvent[]}
            />
          </div>
        </ExampleFrame>
      </TutorialRule>
    </TutorialPage>
  ),
}
