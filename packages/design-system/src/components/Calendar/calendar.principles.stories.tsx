import { DatePicker } from '@/design-system/components/DatePicker/date-picker'
import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { type CalendarEvent } from './calendar'
import { CalendarDemo } from './_calendar-demo'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { Button } from '@/design-system/components/Button/button'
import { PeoplePicker } from '@/design-system/components/PeoplePicker/people-picker'
import type { PersonValue } from '@/design-system/components/PeoplePicker/person-display'
import { Select } from '@/design-system/components/Select/select'
import { toast } from '@/design-system/components/Toast/toast'
import { demoPersonData } from '@/design-system/stories-helpers/scene/person-card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter } from '@/design-system/components/Dialog/dialog'
import { createTutorialRule, DocText, StoryLink, TutorialList, TutorialPage, UsageSection } from '@/design-system/stories-helpers/examples/tutorial-page'
import { DiscardChangesDialog } from '@/design-system/stories-helpers/scene/discard-changes-dialog'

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
// 日期格可點就接 onDateClick,不可點就寫 readOnlyDates;事件方塊一律點得開,eventDetail(內建詳情)與 onEventClick 必擇一
//(calendar.spec.md「日期格與事件方塊:可點或唯讀」)。右上角「新事件」是全域新增入口,onCreateEvent 與 hideCreate(頁面已有新增入口)二擇一(同段「新事件」那條,M23(f))。
// 原則頁的可點範例也給**真的結果**(CalendarDemo:點事件開內建詳情、點日期 / 新事件開「新增事件」對話框、送出跳 Toast),與展示頁同一個示範殼。

// 規則外框(標題 / 說明 / 間距)= 共用教學頁元件。
// 說明的字級 / 字色由共用元件擁有(text-caption + text-fg-muted,tutorial-page.tsx 檔頭;字色 = color.spec.md「文字 / Icon 層級」caption 那一列),本頁不另選。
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
          <TutorialList>
            <li>核對發版與輪值有沒有重疊，用月檢視。只有全天事件時不開週檢視和日檢視，那裡只會是空的時間格。月檢視和議程照樣有內容。</li>
            <li>跨天找空檔用<StoryLink kind="Design System/Components/Calendar/展示" name="團隊行事曆:切換日、週、月、議程">週檢視</StoryLink>，同時段會議太多時切到日檢視並排核對。</li>
            <li>只需依序讀接下來的行程，用議程跳過沒有活動的日子。</li>
            <li>找某一天、跳到某個月，或看一年裡哪些日子有事，用<StoryLink kind="Design System/Components/Calendar/展示" name="團隊行事曆:年檢視">年檢視</StoryLink>。它只標出哪些日子有事件，點日期看當天的清單。要一次讀好幾天的內容，就切到其他檢視。</li>
            <li>排班只看上班日時隱藏週末，工廠以「第 29 週」溝通時顯示週次，兩者都能在<StoryLink kind="Design System/Components/Calendar/設計規格" name="元件檢閱器">元件檢閱器</StoryLink>切換比較。</li>
            <li>週檢視還沒做好時，仍把它放在切換鈕上停用，寫明「即將推出」。</li>
            <li>公司假日只供查閱：日期格不接受新增，假日點得開、只能看。新增假日從工具列進入。</li>
          </TutorialList>
        </UsageSection>
        <UsageSection kind="whenNot">
          <DocText>要依負責人排序、篩選或批次處理任務，用 DataTable。</DocText>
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

// 一個團隊一個顏色(詳情「類別」欄寫團隊名)
const teamCategories = [
  { id: 'design', name: '設計組', color: 'blue' },
  { id: 'engineering', name: '工程組', color: 'orange' },
  { id: 'sales', name: '業務組', color: 'green' },
  { id: 'marketing', name: '行銷組', color: 'purple' },
] as const satisfies readonly { id: string; name: string; color: CalendarEvent['color'] }[]

// ── 原則 — Event color 是類別語意,不是 severity ─────────────────────────────
export const ColorSemantic: Story = {
  name: '用顏色區分事件類別',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="用顏色辨認團隊，緊急程度寫進標題"
        note="比較工程組的衝刺規劃與緊急修正，兩筆都維持橘色。即使不看顏色，標題也能告訴讀者哪件事要優先處理。點開事件，可看到是哪個團隊。"
        paragraph={false}
      >
        <ExampleFrame>
          {/* 容器刻意比整月矮(格陣在裡面捲),但四個團隊的事件(第二到第四週)都要整列看得到:h-84 時第四週 7/22 那一列離可視範圍底 14、第五週露出一點(提示可捲) */}
          <div className="h-84">
            <CalendarDemo
              defaultReferenceDate={now}
              locale={LOCALE}
              today={now}
              categories={teamCategories}
              // 標題 4 個字、鐘點一位數:月格寫了開始時間後放得下的長度,再長會被截斷,就看不出哪件急;團隊寫在詳情的「類別」
              events={[
                { id: '1', title: '設計審查', start: `${thisMonth}-07T15:00`, end: `${thisMonth}-07T16:00`, color: 'blue', categoryId: 'design' },
                { id: '2', title: '衝刺規劃', start: `${thisMonth}-08T14:00`, end: `${thisMonth}-08T15:30`, color: 'orange', categoryId: 'engineering' },
                { id: '3', title: '緊急修正', start: `${thisMonth}-13T18:00`, end: `${thisMonth}-13T20:00`, color: 'orange', categoryId: 'engineering', description: '結帳頁顯示的金額與實際扣款不同，當天要修好。' },
                { id: '4', title: '季度檢討', start: `${thisMonth}-17T14:00`, end: `${thisMonth}-17T16:00`, color: 'green', categoryId: 'sales' },
                { id: '5', title: '行銷週會', start: `${thisMonth}-22T09:00`, end: `${thisMonth}-22T10:00`, color: 'purple', categoryId: 'marketing' },
              ] as CalendarEvent[]}
            />
          </div>
        </ExampleFrame>
      </TutorialRule>
    </TutorialPage>
  ),
}

// ── 原則 — 事件詳情(2026-11-26,calendar.spec.md「事件詳情浮層」「點清單裡的事件」「本元件的層次」)────────────────
// 完整編輯的與會者:DS 的 PeoplePicker + 名冊裡的人(stories-helpers/data/people.ts;scripts/gates/static/demo-people-roster-invariant.mjs)
const ATTENDEE_POOL = [demoPersonData('張美真', 64), demoPersonData('林伯彥', 64), demoPersonData('Alice Chen', 64), demoPersonData('Bob Lin', 64)]

function FullEditExample() {
  const [editing, setEditing] = React.useState<CalendarEvent | null>(null)
  const [settings, setSettings] = React.useState<{ attendees: PersonValue[]; repeat: string }>({
    attendees: ATTENDEE_POOL.slice(0, 2),
    repeat: 'quarterly',
  })
  const [draft, setDraft] = React.useState(settings)
  const [discardOpen, setDiscardOpen] = React.useState(false)
  const dirty = JSON.stringify(draft) !== JSON.stringify(settings)
  // 儲存給真的結果(同示範殼送出新增:成功跳 Toast;form-validation.spec.md「Submit 成功宣告」),不是只把對話框關掉
  const save = () => {
    setSettings(draft)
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
        // 「開完整編輯」放在標題列操作位,「⋯」之前(action-bar.spec.md「全局排序」「溢出位置」:可見操作在前、溢出永遠在末端)
        extraActions={(event) => <Button variant="text" size="sm" onClick={() => { setDraft(settings); setEditing(event) }}>開完整編輯</Button>}
      />
      <Dialog open={editing != null} onOpenChange={(open) => { if (open) return; if (dirty) setDiscardOpen(true); else setEditing(null) }}>
        <DialogContent height="hug">
          <DialogHeader><DialogTitle>編輯「{editing?.title}」</DialogTitle></DialogHeader>
          <DialogBody>
            <div className="flex flex-col gap-[var(--layout-space-loose)]">
              <Field>
                <FieldLabel>與會者</FieldLabel>
                <PeoplePicker value={draft.attendees} people={ATTENDEE_POOL} onChange={(attendees) => setDraft({ ...draft, attendees })} />
              </Field>
              <Field>
                <FieldLabel>重複</FieldLabel>
                <Select options={[{ value: 'none', label: '不重複' }, { value: 'weekly', label: '每週' }, { value: 'quarterly', label: '每季' }]} value={draft.repeat} onChange={(repeat) => setDraft({ ...draft, repeat })} />
              </Field>
            </div>
          </DialogBody>
          <DialogFooter>
            <Button variant="tertiary" onClick={() => setEditing(null)}>取消</Button>
            <Button variant="primary" onClick={save}>儲存</Button>
          </DialogFooter>
          <DiscardChangesDialog open={discardOpen} onOpenChange={setDiscardOpen} onConfirm={() => setEditing(null)}>
            「{editing?.title}」的修改還沒儲存,關閉會遺失這些修改。
          </DiscardChangesDialog>
        </DialogContent>
      </Dialog>
    </>
  )
}

export const FullEditInDialogRule: Story = {
  name: '在詳情裡改，還是開對話框',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="只改一欄留在詳情，多個欄位一起儲存才開對話框"
        note="會議換地點時，點「季度業務檢討」的地點欄，改好按 Enter 或點到別處就存好了，時間仍可對照。要同時設定與會者和重複週期，再選「開完整編輯」。"
        paragraph={false}
      >
        <ExampleFrame>
          <div className="h-[560px]"><FullEditExample /></div>
        </ExampleFrame>
      </TutorialRule>
    </TutorialPage>
  ),
}

// ── 原則 — 日期格不能點來新增就明說唯讀,事件一律點得開(2026-09-26,待辦總帳 L8 / C15)──────────────
// calendar-month-invariant.mjs 開這一則;讀者看「使用指引」最後一條與設計規格「狀態行為」
export const ReadOnlyRule: Story = {
  name: '唯讀的日期格與事件',
  tags: ['test-only'],
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="日期不能新增，事件照樣點得開"
        note="公司假日由人資公布。日期格不接受新增，點假日仍可看詳情，欄位不能改。也能用方向鍵瀏覽日期，新增假日則從工具列進入。"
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
              noun="假日"
              events={[
                // 全天,end 不含(calendar.spec.md「資料語意」):創立紀念日一天 → end 隔天;年中盤點週四、週五關兩天 → end 週六,畫成一條橫跨兩格的長條
                // 全公司的假日不屬於任何類別 → 中性灰 neutral(calendar.spec.md「事件的兩種長相」neutral 那條;與展示頁「團隊行事曆」同一筆同一色)
                { id: 'h1', title: '公司創立紀念日', start: `${thisMonth}-03`, end: `${thisMonth}-04`, color: 'neutral', allDay: true, readOnly: true },
                { id: 'h2', title: '年中盤點(辦公室關閉)', start: `${thisMonth}-23`, end: `${thisMonth}-25`, color: 'neutral', allDay: true, readOnly: true, description: '各樓層同步盤點，辦公室不開放。' },
              ] as CalendarEvent[]}
            />
          </div>
        </ExampleFrame>
      </TutorialRule>
    </TutorialPage>
  ),
}
