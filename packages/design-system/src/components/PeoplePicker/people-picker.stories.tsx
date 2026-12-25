import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { PeoplePicker } from '@/design-system/components/PeoplePicker/people-picker'
import { MultiPersonDisplay, PersonDisplay, buildPersonProfileCard, type PersonValue } from './person-display'
import { demoPersonPhoto } from '@/design-system/stories-helpers/scene/person-card'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/design-system/components/Field/field'
import { ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/PeoplePicker/展示',
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: '搜尋姓名，從頭像和成員資料確認人選。可指派一位負責人，也可邀請多位成員。只需顯示一個人時，用 PersonDisplay。',
      },
    },
  },
}

export default meta
type Story = StoryObj

// PersonData sample 含 ProfileCard 重要資訊(status / statusMessage / id / employeeNumber;兩個預設欄位走 PersonData 自己的 id / employeeNumber,不用 fields 傳同名欄 —— 預設欄名 2026-10-20 改中文「員工編號」後舊寫法會兩列重複)—
// canonical:所有 person avatar hover 都應 render 完整資訊(profile-card.spec.md)。
const samplePeople = [
  {
    name: 'Alice Chen', avatarUrl: demoPersonPhoto('Alice Chen', 64), description: 'Design｜D-0042｜EMP-1001',
    // 休假訊息配「離開」(原為「線上」配 Out of Office,自相矛盾;獨立驗證 OV-V01 同族)
    status: 'away' as const,
    statusMessage: 'Out of Office: Back on Monday! For urgent matters please contact @Wei-Lun Cheng in the meantime.',
    id: 'YHANAX', employeeNumber: 'EMP-1001',
  },
  {
    name: 'Bob Lin', avatarUrl: demoPersonPhoto('Bob Lin', 64), description: 'Engineering｜E-0087｜EMP-1002',
    status: 'busy' as const,
    statusMessage: '正在處理 Q2 release,優先處理 P0 issues',
    id: 'BLIN01', employeeNumber: 'EMP-1002',
  },
  {
    name: 'Charlie Wu', avatarUrl: demoPersonPhoto('Charlie Wu', 64), description: 'Product｜P-0015｜EMP-1003',
    status: 'away' as const,
    statusMessage: '外出開會,下午 3 點後回覆',
    id: 'CWU003', employeeNumber: 'EMP-1003',
  },
  {
    name: 'Diana Huang', avatarUrl: demoPersonPhoto('Diana Huang', 64), description: 'Marketing｜M-0023｜EMP-1004',
    status: 'online' as const,
    statusMessage: 'Welcome pings! 我下午在 campaign review meeting',
    id: 'DHUANG', employeeNumber: 'EMP-1004',
  },
  {
    name: 'Eric Tsai', avatarUrl: demoPersonPhoto('Eric Tsai', 64), description: 'Engineering｜E-0091｜EMP-1005',
    status: 'offline' as const,
    statusMessage: 'PTO until next Tuesday',
    id: 'ETSAI', employeeNumber: 'EMP-1005',
  },
  {
    name: 'Fiona Lee', avatarUrl: demoPersonPhoto('Fiona Lee', 64), description: 'Design｜D-0056｜EMP-1006',
    status: 'online' as const,
    statusMessage: 'Working on ProfileCard v3 refactor',
    id: 'FLEE', employeeNumber: 'EMP-1006',
  },
]

/* 休假中的 Eric Tsai 不能被指派:人員資料帶 disabled + disabledReason,選單裡那一列不能選,方向鍵停到或滑過時原因出在列的右側、讀屏固定念;
 * 原因不寫進職稱那一行(people-picker.spec.md「邊界案例」停用某一位;BL-059)。「單人」與下方「停用某位成員」同一份名單。 */
const assignablePeople = samplePeople.map((p) =>
  p.name === 'Eric Tsai' ? { ...p, disabled: true, disabledReason: '休假中，下週二回來前不能指派' } : p,
)

/* 還沒選人就送出:Field 給紅框與下方的說明,選了人就消失。field-open-border-invariant.mjs 量這一格開著時的外框 */
const RequiredAssignee = () => {
  const [value, setValue] = React.useState<PersonValue | null>(null)
  return (
    <Field required invalid={value == null}>
      <FieldLabel>任務負責人</FieldLabel>
      <PeoplePicker
        value={value}
        people={assignablePeople}
        onChange={next => setValue(next[0] ?? null)}
        aria-label="任務負責人"
      />
      {value == null && <FieldError>請指派一位任務負責人</FieldError>}
    </Field>
  )
}

/* ── 單人（互動） ── 「單人:四種模式(量測用)」多接唯讀、停用兩段(children) */
const SinglePicker = ({ children }: { children?: (value: PersonValue | null) => React.ReactNode }) => {
  const [val, setVal] = React.useState<PersonValue | null>(samplePeople[0])
  return (
    <ExampleStack className="max-w-xs">
      <ExampleSection title="重新指派負責人">
        <PeoplePicker value={val} people={assignablePeople} onChange={(v) => setVal(v[0] ?? null)} aria-label="負責人(edit mode demo)" />
      </ExampleSection>
      <ExampleSection title="任務清單">
        <PeoplePicker mode="view" value={val} />
      </ExampleSection>
      {children?.(val)}
      <ExampleSection title="還沒選人就送出">
        <RequiredAssignee />
      </ExampleSection>
    </ExampleStack>
  )
}

export const AssignOwner: Story = {
  name: '單人',
  parameters: { docs: { description: { story: '改選負責人，選單會收起，新的人取代原本那位，任務清單跟著換。Eric Tsai 正在休假，滑過他的名字或用方向鍵移到該列，可查看不能指派的原因。最後一段是必填欄位，選了人，紅框和提醒就消失。' } } },
  render: () => <SinglePicker />,
}

// 標準圖(visual-assertions.json)與 readonly-focus-pointer、searchable-field-keys、virtual-cursor-modality 三支檢查都開這一則;讀者看「單人」,四種模式看 Field 展示「四種模式怎麼選」
export const Single: Story = {
  name: '單人:四種模式(量測用)',
  tags: ['test-only'],
  render: () => (
    <SinglePicker>
      {(value) => (
        <>
          <ExampleSection title="唯讀欄位">
            <PeoplePicker mode="readonly" value={value} />
          </ExampleSection>
          <ExampleSection title="停用欄位">
            <PeoplePicker mode="disabled" value={value} />
          </ExampleSection>
        </>
      )}
    </SinglePicker>
  ),
}

/* ── 停用某位成員(BL-059)── */
// 專案擁有者一定要審查:Diana 已選又停用,頭像沒有移除 ×(combobox.spec.md「停用而已選的那一項」)。休假的 Eric 還沒被選,不能新加
const reviewerPeople = assignablePeople.map((p) =>
  p.name === 'Diana Huang' ? { ...p, disabled: true, disabledReason: '專案擁有者，一定要審查' } : p,
)

function DisabledPersonExample() {
  const [owner, setOwner] = React.useState<PersonValue | null>(null)
  const [reviewers, setReviewers] = React.useState<PersonValue[]>(reviewerPeople.slice(1, 4))
  return (
    <ExampleStack className="max-w-xs">
      <ExampleSection title="單選任務負責人">
        <PeoplePicker value={owner} people={assignablePeople} onChange={(v) => setOwner(v[0] ?? null)} aria-label="任務負責人" />
      </ExampleSection>
      <ExampleSection title="多選程式碼審查者">
        <PeoplePicker value={reviewers} people={reviewerPeople} onChange={setReviewers} aria-label="程式碼審查者" />
      </ExampleSection>
    </ExampleStack>
  )
}

// 量測依據 avatar-anchor-box-inventory.json、select-all-footer-inventory.json(多選「全選」跳過不能選的人);讀者看的在「單人」
export const DisabledPerson: Story = {
  name: '停用某位成員',
  tags: ['test-only'],
  parameters: { docs: { description: { story: 'Eric Tsai 正在休假，不能新指派。Diana Huang 是專案擁有者，一定在審查名單裡，移除不了。打開選單，用方向鍵移到名字或將滑鼠移到該列，就能看到原因。' } } },
  render: () => <DisabledPersonExample />,
}

/* ── 多人（互動） ── 前兩段也給下方兩支焦點驗證用;「多人」那一則多接一段欄位內搜尋(children) */
const MultiPicker = ({ children }: { children?: React.ReactNode }) => {
  const [val, setVal] = React.useState<PersonValue[]>(samplePeople.slice(0, 4))
  return (
    <ExampleStack className="max-w-xs">
      <ExampleSection title="編輯協作者">
        <PeoplePicker value={val} people={samplePeople} onChange={setVal} aria-label="專案協作者(edit multi demo)" />
      </ExampleSection>
      <ExampleSection title="唯讀名單">
        <PeoplePicker mode="readonly" value={val} />
      </ExampleSection>
      {children}
    </ExampleStack>
  )
}

/* 欄位內搜尋(searchIn='trigger')的兩種顯示:頭像堆疊(預設)與每人一個標籤(multiDisplay='pill');選填的那一格才有清空鈕 */
const InlineSearchSection = () => {
  const [required, setRequired] = React.useState<PersonValue[]>(samplePeople.slice(0, 3))
  const [cc, setCc] = React.useState<PersonValue[]>(samplePeople.slice(3, 5))
  return (
    <ExampleSection title="直接在欄位內搜尋" description="上面堆疊頭像，下面每人一個標籤。">
      <FieldGroup>
        <Field required>
          <FieldLabel>必要出席者</FieldLabel>
          <PeoplePicker searchIn="trigger" value={required} people={samplePeople} onChange={setRequired} />
        </Field>
        <Field>
          <FieldLabel>副本</FieldLabel>
          <PeoplePicker searchIn="trigger" multiDisplay="pill" clearable value={cc} people={samplePeople} onChange={setCc} />
        </Field>
      </FieldGroup>
    </ExampleSection>
  )
}

export const Multi: Story = {
  name: '多人',
  parameters: {
    docs: {
      description: {
        story:
          '勾選或取消協作者，選單會保持開啟。只剩一位時，欄位改為頭像加姓名。全部移除後，變回「請選擇人員」。名單還沒載入完時，已選的人照常顯示。' +
          '會議的「必要出席者」和「副本」改成直接在欄位內打姓名，只有這種做法會在選完一位後清空搜尋詞，方便接著找下一位。「副本」可以沒有人，所以多一顆清空按鈕。',
      },
    },
  },
  render: () => <MultiPicker><InlineSearchSection /></MultiPicker>,
}

/* ── 多人 × 欄位內搜尋(searchIn='trigger')──
   排會議的出席者欄位:直接打名字找人,選一位關鍵字就清空、游標留在欄位裡接著打下一位;
   頭像堆疊(預設)與每人一顆標籤(`multiDisplay='pill'`)兩種顯示,各放「已有人」與「還沒選」一格(選填那一格可一鍵清空)——
   手機 / 觸控上兩種顯示也照原樣(2026-12-20 起觸控不再自動換成標籤,people-picker.spec.md「觸控裝置」);
   欄位內搜尋框空值也在(people-picker.spec.md §D / §E:有頭像 → 純插入點,空 → 欄位 placeholder);
   它的寬度 = 打的字(combobox.spec.md「欄位內搜尋框的寬度」):接在最後一位後面,空的時候不自己佔一列 ——
   「會議記錄寄給」兩顆標籤排在同一列,關著的欄位沒有多一列空白(2026-09-30 前 60px 固定下限讓搜尋框自己換到第二列)。 */
const InlineSearchAttendees = () => {
  const [required, setRequired] = React.useState<PersonValue[]>(samplePeople.slice(0, 3))
  const [optional, setOptional] = React.useState<PersonValue[]>([])
  const [notify, setNotify] = React.useState<PersonValue[]>(samplePeople.slice(3, 5))
  const [cc, setCc] = React.useState<PersonValue[]>([])
  return (
    // 版面:區塊之間 layout-space-loose;區段標題 → 內容 = loose(共用 ExampleSection,user 2026-10-21 A4 甲);多個欄位走 FieldGroup
    <ExampleStack className="max-w-xs">{/* width-container-allow: 有說明文字的範例排版欄(ExampleStack / ExampleSection 疊好幾段範例,靠左對齊說明);窄寬是為了示範標籤換行 */}
      <ExampleSection title="頭像堆疊">
        <FieldGroup>
          <Field>
            <FieldLabel>必要出席者</FieldLabel>
            <PeoplePicker searchIn="trigger" value={required} people={samplePeople} onChange={setRequired} />
          </Field>
          <Field>
            <FieldLabel>選擇性出席者</FieldLabel>
            <PeoplePicker searchIn="trigger" clearable value={optional} people={samplePeople} onChange={setOptional} />
          </Field>
        </FieldGroup>
      </ExampleSection>
      <ExampleSection title="每人一個標籤">
        <FieldGroup>
          <Field>
            <FieldLabel>會議記錄寄給</FieldLabel>
            <PeoplePicker searchIn="trigger" multiDisplay="pill" value={notify} people={samplePeople} onChange={setNotify} />
          </Field>
          <Field>
            <FieldLabel>副本</FieldLabel>
            <PeoplePicker searchIn="trigger" multiDisplay="pill" clearable value={cc} people={samplePeople} onChange={setCc} />
          </Field>
        </FieldGroup>
      </ExampleSection>
    </ExampleStack>
  )
}

// 量測依據 visual-assertions.json、searchable-field-keys-invariant.mjs(四格:已有人 / 還沒選 × 兩種顯示);讀者看的在「多人」
export const MultiInlineSearch: Story = {
  name: '多人 × 欄位內搜尋',
  tags: ['test-only'],
  parameters: { docs: { description: { story: '輸入姓名邀請與會者。選完一位，搜尋詞會清空，游標留在欄位內，可接著找下一位。手機同樣保留所選的頭像或標籤樣式。' } } },
  render: () => <InlineSearchAttendees />,
}

/* ── hug 寬度 × 多人頭像串 ────────────────────────────────────────────────
   為什麼需要這個 story:`width='hug'` 的欄位是 `w-fit max-w-full`(寬度由內容決定),
   而頭像串「畫幾顆」也是量出來的 —— 兩者互為因果就會形成單向棘輪:
   少畫一顆 → 欄位變窄 → 量到更窄 → 再少畫一顆,空間還回來也回不去。
   (2026-09-07 修:量測改成「容器內容寬 − 欄位外框開銷」,兩個減數同幀量、內容影響互相抵消。)

   讀法:容器 720px 寬、六個人。hug 欄位應該長到放得下的長度,而不是縮成「1 顆 + +5」。
   `width="hug"` 的欄位寬度由內容決定,頭像串可畫幾顆則由「容器還剩多少」決定 —— 兩者不可互為因果,否則會一路縮到只剩一顆。
   驗證用(不是讀者看的情境)→ test-only(story-rules.md「Technical probe visibility」)。 */
export const HugWidthMultiStack: Story = {
  name: '寬度貼合內容 × 多人',
  tags: ['test-only'],
  render: () => (
    <div style={{ width: 720 }}>
      <div className="flex flex-col gap-[var(--layout-space-loose)]">
        <PeoplePicker
          width="hug"
          mode="readonly"
          value={samplePeople.slice(0, 6)}
          aria-label="協作者(hug 寬度)"
        />
        <PeoplePicker
          width="fill"
          mode="readonly"
          value={samplePeople.slice(0, 6)}
          aria-label="協作者(fill 寬度,對照組)"
        />
      </div>
    </div>
  ),
}

// Roving-focus 契約 probe:逐一移除 chip 時焦點依序落到下一個移除鈕;移到只剩 1 人時那一位降階成單人樣子、
// 沒有 ×(people-picker.spec.md §C「互動」列,BL-098)→ 下一個 / 前一個都沒有 → 焦點回到 combobox。
// 2026-12-01 前這裡一路按到最後一人的 ×(ccf83b24 為此在單人顯示加了 ×,多人只選 1 位滑過頭像因此出現 ×)。
// 破壞性互動(清空全員)只屬測試,不得寄生在
// reader-facing 展示 story(anchor:2026-08-05 user 抓到多人一打開就自己清空;
// 前身還為此加過「重設協作者」假 UI,ccf83b24)。story-rules「Technical probe
// visibility」canonical:標 test-only,自 sidebar/Autodocs 排除,test runner 照跑。
export const MultiRemoveFocusContract: Story = {
  name: '移除焦點接力驗證',
  // 示範焦點是本則的主題(story-rules.md「示範時的焦點」):不放掉 play 造出的鍵盤焦點
  // @example-basis: packages/design-system/src/components/PeoplePicker/people-picker.spec.md「A11y 預設」移除已選人員後焦點:下一個 remove control → 前一個 → owner combobox trigger;移到只剩 1 位時焦點回欄位
  parameters: { demoFocus: 'keep' },
  tags: ['test-only'],
  render: () => <MultiPicker />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByRole('button', { name: '移除 Alice Chen' }))
    await waitFor(() => expect(canvas.getByRole('button', { name: '移除 Bob Lin' })).toHaveFocus())
    await userEvent.click(canvas.getByRole('button', { name: '移除 Bob Lin' }))
    await waitFor(() => expect(canvas.getByRole('button', { name: '移除 Charlie Wu' })).toHaveFocus())
    // 剩 Charlie、Diana 兩人;按掉 Charlie 後只剩 Diana —— 單人樣子、沒有 ×,焦點接回欄位
    await userEvent.click(canvas.getByRole('button', { name: '移除 Charlie Wu' }))
    await waitFor(() => expect(canvas.getByRole('combobox', { name: '專案協作者(edit multi demo)' })).toHaveFocus())
    await expect(canvas.queryByRole('button', { name: '移除 Diana Huang' })).toBeNull()
  },
}

// Stack 移除鈕完整性 probe:AvatarDismissOverlay(`-top-px` + 2px ring,person-display.tsx)
// 必須完整可見,不被 tag 列裁切(combobox.tsx tagRowOverflowClass 只裁水平;anchor:2026-08-05
// user 抓到 hover X 上緣被裁 — 2026-05-18 F2 雙軸 overflow-hidden 副作用)。screenshot lane
// 無 hover 能力,以 keyboard focus 觸發 group-focus-within 顯示 overlay。
export const StackRemoveOverlayProbe: Story = {
  name: '移除鈕完整性驗證',
  // 示範焦點是本則的主題(story-rules.md「示範時的焦點」):不放掉 play 造出的鍵盤焦點
  // @example-basis: packages/design-system/src/components/Avatar/avatar.spec.md「Count badge 實作」段:「在標籤被滑過 / 焦點在標籤內時(與 × 顯示的條件相同)才打開那個洞」
  parameters: { demoFocus: 'keep' },
  tags: ['test-only'],
  render: () => <MultiPicker />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const btn = await canvas.findByRole('button', { name: '移除 Alice Chen' })
    btn.focus()
  },
}

// 單人 vs 多人只選 1 位的對照 probe(2026-12-01,BL-098):多人只選 1 位降階成單人樣子,互動也跟單人一樣 —— 滑過頭像只出名片、
// 沒有移除 ×(people-picker.spec.md §C「互動」列、§E「互動」列)。瀏覽器閘 scripts/gates/browser/people-picker-sole-person-parity-invariant.mjs
// 逐格滑過頭像:單人欄位(負責人)是基準,多人 1 位的兩種搜尋位置都不得有移除鈕、頭像那一塊與基準逐像素相同;
// 檢視用的 MultiPersonDisplay 剩 1 人(就算傳了 onRemove)與 PersonDisplay 同一條。最後一格兩人的頭像堆疊是儀器對照:
// 滑過必須看得到 ×(證明滑過真的生效),閘的對照組也從這一格複製 × 放回多人 1 位那格(= 修前的 DOM)必紅。
// 只服務量測 → test-only(story-rules「Technical probe visibility」);每格包一層 data-sole-person-case 給閘定位,
// 每格固定 40px 高、內容置中:各格頭像的小數位相同,兩格的截圖才能逐像素比。
const SOLE_PERSON = samplePeople[0]
const SOLE_CASE_ROW = 'flex h-10 items-center'
const SolePersonParityProbe = () => {
  const [owner, setOwner] = React.useState<PersonValue | null>(SOLE_PERSON)
  const [inMenu, setInMenu] = React.useState<PersonValue[]>([SOLE_PERSON])
  const [inField, setInField] = React.useState<PersonValue[]>([SOLE_PERSON])
  const [pair, setPair] = React.useState<PersonValue[]>(samplePeople.slice(0, 2))
  return (
    <div className="flex w-72 flex-col gap-[var(--layout-space-loose)]">
      <div data-sole-person-case="single" className={SOLE_CASE_ROW}>
        <PeoplePicker value={owner} people={samplePeople} onChange={(v) => setOwner(v[0] ?? null)} aria-label="任務負責人(單人,基準)" />
      </div>
      <div data-sole-person-case="multi-menu" className={SOLE_CASE_ROW}>
        <PeoplePicker value={inMenu} people={samplePeople} onChange={setInMenu} aria-label="任務協作者(多人只選 1 位,浮層內搜尋)" />
      </div>
      <div data-sole-person-case="multi-trigger" className={SOLE_CASE_ROW}>
        <PeoplePicker searchIn="trigger" value={inField} people={samplePeople} onChange={setInField} aria-label="任務協作者(多人只選 1 位,欄位內搜尋)" />
      </div>
      <div data-sole-person-case="display-single" className={SOLE_CASE_ROW}><PersonDisplay value={SOLE_PERSON} /></div>
      <div data-sole-person-case="display-multi" className={SOLE_CASE_ROW}><MultiPersonDisplay value={[SOLE_PERSON]} onRemove={() => {}} /></div>
      <div data-sole-person-case="stack" className={SOLE_CASE_ROW}>
        <PeoplePicker value={pair} people={samplePeople} onChange={setPair} aria-label="任務協作者(兩人,頭像堆疊)" />
      </div>
    </div>
  )
}
export const SolePersonParityContract: Story = {
  name: '單人與多人只選 1 位對照驗證',
  tags: ['test-only'],
  render: () => <SolePersonParityProbe />,
}

// 「+N」浮出清單的移除契約 probe(2026-09-30):窄欄位裡頭像堆疊溢出成 +N,浮出清單裡的人員 Tag × 走 Combobox 同一條移除路徑
// —— 焦點接力不掉到 body、搜尋框握著焦點時不搬焦點(規則 select-menu.spec.md「A11y 預設」Focus 段、combobox.spec.md「Tag 操作」)。
// 兩格:浮層內搜尋(預設)與欄位內搜尋(`searchIn='trigger'`)。瀏覽器閘 searchable-menu-focus-invariant.mjs 從 index 讀到它、量 +N 卡片裡的 ×。
// 其餘人員 story 的欄位夠寬、六個人放得下,沒有 +N;DataTable 窄格有 +N 但不在該閘的家族裡。
// 同 MultiRemoveFocusContract 的做法(story-rules「Technical probe visibility」):標 test-only,自 sidebar / Autodocs 排除。
const OverflowRemovePickers = () => {
  const [inMenu, setInMenu] = React.useState<PersonValue[]>(samplePeople)
  const [inField, setInField] = React.useState<PersonValue[]>(samplePeople)
  return (
    <div className="flex flex-col gap-6 w-40">
      <PeoplePicker value={inMenu} people={samplePeople} onChange={setInMenu} clearable aria-label="審核人(窄欄位,浮層內搜尋)" />
      <PeoplePicker searchIn="trigger" value={inField} people={samplePeople} onChange={setInField} clearable aria-label="審核人(窄欄位,欄位內搜尋)" />
    </div>
  )
}
export const OverflowRemoveFocusContract: Story = {
  name: '+N 浮出清單移除驗證',
  tags: ['test-only'],
  render: () => <OverflowRemovePickers />,
}

/* ── 人員清單非同步載入（已選值先到、名錄後到;前 1.5 秒 optionsLoading） ── */
const AsyncDirectoryPicker = () => {
  const [people, setPeople] = React.useState<PersonValue[]>([])
  const [optionsLoading, setOptionsLoading] = React.useState(true)
  const [val, setVal] = React.useState<PersonValue[]>([samplePeople[0], samplePeople[2]])
  React.useEffect(() => {
    const timer = window.setTimeout(() => { setPeople(samplePeople); setOptionsLoading(false) }, 1500)
    return () => window.clearTimeout(timer)
  }, [])
  return (
    <div className="max-w-xs">
      <PeoplePicker value={val} people={people} optionsLoading={optionsLoading} onChange={setVal} aria-label="任務協作者" />
    </div>
  )
}

// 量測依據 menu-message-row-invariant.mjs;讀者看的在「多人」的說明與設計規格「元件總覽」的 people
export const AsyncDirectoryLoad: Story = {
  name: '人員清單非同步載入',
  tags: ['test-only'],
  parameters: { docs: { description: { story: '重新載入後立即展開欄位。已選的協作者會先顯示，約 1.5 秒後就能從完整名錄加人。' } } },
  render: () => <AsyncDirectoryPicker />,
}

// 回歸鎖:比對函式收到的是 `people` 裡那一位(可以比名片上的員工編號),單選、標籤、頭像三種擺法都轉得到底(people-picker.spec.md「Loading」末段)。
// 說明拿掉編號,打編號找得到只可能是函式的功勞。對照組:任一處改回直接轉 `filterOption` → 函式收到的是選項、沒有編號 → 0 個人,這裡丟錯。
const peopleWithoutCode = samplePeople.map((p) => ({ ...p, description: p.description.split('｜')[0] }))
const byNameOrEmployeeNumber = (person: PersonValue, search: string) =>
  typeof person !== 'string' && (person.name?.toLowerCase().includes(search.toLowerCase()) || person.employeeNumber === search.toUpperCase())
export const FilterByEmployeeNumberContract: Story = {
  name: '用員工編號找人驗證',
  tags: ['test-only'],
  render: function FilterByEmployeeNumber() {
    const [one, setOne] = React.useState<PersonValue | null>(null)
    const [pills, setPills] = React.useState<PersonValue[]>([])
    const [stack, setStack] = React.useState<PersonValue[]>([])
    return (
      <div className="flex flex-col gap-[var(--layout-space-loose)] max-w-xs">
        <PeoplePicker aria-label="負責人" people={peopleWithoutCode} filterOption={byNameOrEmployeeNumber} value={one} onChange={(v) => setOne(v[0] ?? null)} />
        <PeoplePicker aria-label="審核人" people={peopleWithoutCode} filterOption={byNameOrEmployeeNumber} value={pills} onChange={setPills} multiDisplay="pill" />
        <PeoplePicker aria-label="協作者" people={peopleWithoutCode} filterOption={byNameOrEmployeeNumber} value={stack} onChange={setStack} searchIn="trigger" />
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument
    const page = within(doc.body)
    for (const name of ['負責人', '審核人', '協作者']) {
      await userEvent.click(await within(canvasElement).findByRole('combobox', { name }))
      await waitFor(() => expect(page.queryAllByRole('option')).toHaveLength(samplePeople.length))
      await userEvent.type(doc.activeElement as HTMLInputElement, 'emp-1003')
      await waitFor(() => expect(page.queryAllByRole('option')).toHaveLength(1))
      await expect(page.getByRole('option')).toHaveTextContent('Charlie Wu')
      await userEvent.keyboard('{Escape}')
      await waitFor(() => expect(page.queryAllByRole('option')).toHaveLength(0))
    }
  },
}

/* ── 選項載入中(首次開啟;開啟態快照,defaultOpen 讓瀏覽器閘不用點擊就看得到) ── */
// 量測依據 menu-message-row-invariant.mjs;讀者看的在 Select「從伺服器搜尋」與設計規格「元件檢閱器」的 optionsLoading
export const LoadingFirstOpen: Story = {
  name: '選項載入中(首次開啟)',
  tags: ['test-only'],
  parameters: { docs: { description: { story: '第一次開啟選單，名錄還沒載入。載入提示只出現在清單裡。' } } },
  render: () => (
    <div className="max-w-xs">
      <PeoplePicker value={null} people={[]} optionsLoading defaultOpen aria-label="指派人員(首次載入)" />
    </div>
  ),
}

// 量測依據 menu-message-row-invariant.mjs;讀者看設計規格「元件檢閱器」的 loading
export const ValueLoading: Story = {
  name: '值處理中(儲存)',
  tags: ['test-only'],
  parameters: { docs: { description: { story: '負責人已改成 Bob Lin。儲存期間，載入圖示顯示在欄位右側。' } } },
  render: () => (
    <div className="max-w-xs">
      <PeoplePicker value={samplePeople[1]} people={samplePeople} loading aria-label="指派人員(儲存中)" />
    </div>
  ),
}

/** 遠端搜尋名錄(議題追蹤工具的指派人員):組織上萬人只能問伺服器;關鍵字空先列「建議」(最近指派過的兩位),每打一個字向後端要一次。 */
const RemoteDirectoryPicker = () => {
  const recent = [samplePeople[1], samplePeople[3]]
  const [people, setPeople] = React.useState<PersonValue[]>([])
  const [optionsLoading, setOptionsLoading] = React.useState(false)
  const [val, setVal] = React.useState<PersonValue[]>([])
  const timer = React.useRef<number | null>(null)
  const onSearchChange = (q: string) => {
    if (timer.current) window.clearTimeout(timer.current)
    const needle = q.trim().toLowerCase()
    // 關鍵字清空:回到建議群組,不用問後端
    if (!needle) { setPeople([]); setOptionsLoading(false); return }
    setOptionsLoading(true)
    timer.current = window.setTimeout(() => {
      setPeople(samplePeople.filter((p) => `${p.name} ${p.description}`.toLowerCase().includes(needle)))
      setOptionsLoading(false)
    }, 800)
  }
  return (
    <div className="max-w-xs">
      <PeoplePicker value={val[0] ?? null} people={people} suggestions={recent} filterOption={false} optionsLoading={optionsLoading} onSearchChange={onSearchChange} onChange={setVal} aria-label="指派人員(遠端搜尋)" />
    </div>
  )
}

// 量測依據 menu-message-row-invariant.mjs、field-text-left-edge-inventory.json;讀者看的在 Select「從伺服器搜尋」
export const RemoteSearch: Story = {
  name: '遠端搜尋名錄(建議 → 載入 → 結果)',
  tags: ['test-only'],
  parameters: { docs: { description: { story: '展開後先看最近指派的兩位成員，再輸入 Alice 搜尋。等待時顯示「載入選項中」，清空搜尋詞即可回到建議名單。' } } },
  render: () => <RemoteDirectoryPicker />,
}

// 型別守門(`npm run typecheck:stories`,ci.yml「TypeScript project check」):單人顯示不收移除 ×(people-picker.spec.md §E「互動」列;BL-098)——
// 多人只選 1 位畫的也是它,型別若再放回 onRemove,下一行的 @ts-expect-error 變成沒用到而編不過(對照組)。
// @ts-expect-error 2026-12-01(BL-098)PersonDisplay 不收 onRemove:單人欄位沒有移除 ×,多人降階成單人樣子也沒有
void ({ value: 'Alice Chen', onRemove: () => {} } satisfies React.ComponentProps<typeof PersonDisplay>)

// 同一支守門:選單的開關由控件自己管(people-picker.spec.md「選單的開關」),只收 defaultOpen + onOpenChange。
// @ts-expect-error PeoplePicker 沒有受控 open(people-picker.spec.md「選單的開關」)
void ({ value: null, people: [], onChange: () => {}, open: true } satisfies React.ComponentProps<typeof PeoplePicker>)

// 名片恆有「查看更多」,產品還沒接 onViewProfile 也不藏(avatar.spec.md「`onViewMore` 為 hover context 必含」)
export const ViewMoreAlwaysShown: Story = {
  name: '名片一律有查看更多(回歸鎖)',
  tags: ['test-only'],
  render: () => (
    <div className="flex flex-wrap items-start gap-[var(--layout-space-loose)]">
      <div data-card="wired">{buildPersonProfileCard({ ...samplePeople[0], onViewProfile: () => {} })}</div>
      <div data-card="unwired">{buildPersonProfileCard(samplePeople[1])}</div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const more = (card: string) => within(canvasElement.querySelector<HTMLElement>(`[data-card="${card}"]`)!).queryAllByRole('button', { name: '查看更多' }).length
    await expect({ wired: more('wired'), unwired: more('unwired') }).toEqual({ wired: 1, unwired: 1 })
  },
}
