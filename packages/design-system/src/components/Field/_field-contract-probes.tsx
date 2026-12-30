// Field「展示」頁的 test-only 契約 probe 元件(2026-10-13 自 field.stories.tsx 搬出,待辦 K9:該檔 851 行超過 800 行過渡上限)。
// 不是 story 檔:story 匯出(`InlineSearchYieldWidthContract`,test-only)留在 field.stories.tsx,story id 與文件頁不變。
// 為什麼不另開一個同 title 的 `*.stories.tsx`:Storybook 把同 title 的檔併成一頁,文件頁(autodocs)會挑其中一個檔當入口 ——
// 挑到只放 probe 的那一個時,整頁「Field/展示」文件只剩 probe、側欄也把它當 test-only 藏掉(2026-10-13 獨立驗證抓到)。
// 慣例同 `AppShell/_demo-helpers.tsx`(`_` 前綴 = demo / private helper,naming-structure-invariant R2)。
import * as React from 'react'
import { CircleDot, Globe, RefreshCw } from 'lucide-react'
import { Button } from '@/design-system/components/Button/button'
import { Select, type SelectOption } from '@/design-system/components/Select/select'
import { Combobox } from '@/design-system/components/Combobox/combobox'
import { PeoplePicker } from '@/design-system/components/PeoplePicker/people-picker'
import type { PersonValue } from '@/design-system/components/PeoplePicker/person-display'
import { Input } from '@/design-system/components/Input/input'
import { NumberInput } from '@/design-system/components/NumberInput/number-input'
import { Textarea } from '@/design-system/components/Textarea/textarea'
import { DatePicker } from '@/design-system/components/DatePicker/date-picker'
import { TimePicker } from '@/design-system/components/TimePicker/time-picker'
import { LinkInput } from '@/design-system/components/LinkInput/link-input'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { Switch } from '@/design-system/components/Switch/switch'
import { RadioGroup, RadioGroupItem } from '@/design-system/components/RadioGroup/radio-group'
import { TruncatedText } from '@/design-system/patterns/element-anatomy/truncated-text'
import { Field, FieldLabel } from './field'
// 區段標題用共用的 SectionTitle(BL-024 DT6;只匯入輕量的 section-heading,不經 tutorial-page,免得 storybook 套件的型別宣告跟著出貨)
import { SectionTitle } from '@/design-system/stories-helpers/examples/section-heading'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/design-system/components/Tooltip/tooltip'
import { demoPersonPhoto } from '@/design-system/stories-helpers/scene/person-card'

// ── 欄位內搜尋讓位 × 欄寬(test-only 契約 probe,2026-10-07 待辦總帳 K4 驗證回報;2026-10-13 加 K6 / K7) ──────────────────────
// 欄位上用文字畫的值(只選「不限」、PeoplePicker 多人只選 1 位的名字)打開時讓位給欄位內搜尋框;讓位**不改欄寬**——
// 它原本的寬留在搜尋框那一格,依內容寬(owner = field-controls.spec.md「寬度軸(width: fill / hug)」)的欄位打開前後、
// 打的字沒超過值之前欄寬都不變;關著時與不可搜尋的「不限」、同寬的單人欄位長得一樣(窄欄位長標籤的截斷點、名字放得下就完整)。
// 規則住 select-menu-unrestricted.spec.md「欄位顯示」與 people-picker.spec.md §C;閘 `scripts/gates/browser/searchable-field-keys-invariant.mjs` 逐格量。
// K7(2026-10-13):單選的 Select / PeoplePicker 依內容寬,打開前後欄寬不變(修前打開時撐成搜尋框的固有寬,151 → 204px)—— 同一支閘量。
// K6(2026-10-13):依內容寬的多選文字標籤不再縮成只剩「+N」(修前標籤可見數用自己的 hug 寬量,互為因果)——
// 三顆放得下就三顆都在;容器真的放不下才收進 +N,容器再變寬就放回來。閘 `scripts/gates/browser/tag-overflow-room-invariant.mjs`
//(逐格畫面、兩種時序;「窄容器」那一欄另把父層拉成 192 → 400 → 120 → 400px 逐格看)。
// 放在 Field 而不是 Combobox / PeoplePicker:量的是寬度軸,而且可搜尋選單焦點閘(searchable-menu-focus,掃那幾個元件目錄)
// 會在這些依內容寬 / 窄欄位上挑選多項。關著的長相與既有範例相同、互動後的欄寬沒有新畫面,所以 test-only(story-rules「Technical probe visibility」)。
const yieldCategoryOptions = [
  { value: 'electronics', label: 'Electronics' },
  { value: 'furniture', label: 'Furniture' },
  { value: 'food', label: 'Food' },
]
const yieldReviewers: PersonValue[] = [{ name: 'Alice Chen' }, { name: 'Bob Lin' }, { name: 'Charlie Wu' }]
const shipCountries = [
  { value: 'jp', label: '日本' },
  { value: 'us', label: '美國' },
  { value: 'tw', label: '台灣' },
]
// r-F3(2026-10-27 研究)查到的三個缺陷,各放一格給閘量(2026-10-28 加,FL-f3):
// P 依內容寬 + 空值:提示字整句放得下(欄寬 = 不可搜尋的同一欄)/ E 換行 × 每人一顆標籤佔一整列:空的搜尋框不自己多佔一列(欄高 = 不可搜尋的同一欄)/
// K 頭像堆疊 × 依內容寬 × 編輯欄位:有幾個人就畫幾個頭像(修前 2 人只剩「+2」、6 人只畫 4 顆)/ V 換行欄位空值:提示字與單行欄位同高
const f3People: PersonValue[] = [{ name: 'Alice Chen' }, { name: 'Bob Lin' }, { name: 'Charlie Wu' }, { name: 'Diana Huang' }, { name: 'Eric Tsai' }, { name: 'Fiona Lee' }]
const f3LongPeople: PersonValue[] = [{ name: 'Alexandra Montgomery' }, { name: 'Benjamin Richardson' }, { name: 'Catherine Williamson' }]
/** 貼齊內容的外層:多選、多人不收 `width="hug"`(2026-12-27),放在這裡面時欄位多寬仍由內容決定 */
const Fit = ({ children }: { children: React.ReactNode }) => <div className="w-fit max-w-full">{children}</div>
export function InlineSearchYieldWidthProbe() {
  const [hug, setHug] = React.useState<string[]>(['__unrestricted__'])
  const [hugPlain, setHugPlain] = React.useState<string[]>(['__unrestricted__'])
  const [long, setLong] = React.useState<string[]>(['__unrestricted__'])
  const [longPlain, setLongPlain] = React.useState<string[]>(['__unrestricted__'])
  const [reviewerHug, setReviewerHug] = React.useState<PersonValue[]>([yieldReviewers[0]])
  const [reviewerNarrow, setReviewerNarrow] = React.useState<PersonValue[]>([yieldReviewers[0]])
  const [owner, setOwner] = React.useState<PersonValue | null>(yieldReviewers[0])
  const [ownerHug, setOwnerHug] = React.useState<PersonValue | null>(yieldReviewers[0])
  const [country, setCountry] = React.useState<string | null>('jp')
  const [tagsHug, setTagsHug] = React.useState<string[]>(['electronics', 'furniture', 'food'])
  const [tagsHugNarrow, setTagsHugNarrow] = React.useState<string[]>(['electronics', 'furniture', 'food'])
  const longLabel = '不限(全部商品類別都可以)'
  return (
    <div className="flex flex-col gap-[var(--layout-space-loose)] max-w-sm">
      <div className="flex flex-col items-start gap-[var(--layout-space-tight)]">
        <SectionTitle>只選「不限」· 外層貼齊內容(欄位內搜尋 / 不可搜尋對照)</SectionTitle>
        <Fit><Combobox unrestricted searchable searchIn="trigger" options={yieldCategoryOptions} value={hug} onChange={setHug}
          aria-label="商品類別(依內容寬,欄位內搜尋)" /></Fit>
        <Fit><Combobox unrestricted options={yieldCategoryOptions} value={hugPlain} onChange={setHugPlain} aria-label="商品類別(依內容寬,對照)" /></Fit>
      </div>
      <div className="flex flex-col gap-[var(--layout-space-tight)]">
        <SectionTitle>只選「不限」· 窄欄位長標籤(欄位內搜尋 / 不可搜尋對照)</SectionTitle>
        <div className="w-40 flex flex-col gap-[var(--layout-space-tight)]">
          <Combobox unrestricted unrestrictedLabel={longLabel} searchable searchIn="trigger" options={yieldCategoryOptions} value={long} onChange={setLong}
            aria-label="商品類別(窄欄位長標籤,欄位內搜尋)" />
          <Combobox unrestricted unrestrictedLabel={longLabel} options={yieldCategoryOptions} value={longPlain} onChange={setLongPlain}
            aria-label="商品類別(窄欄位長標籤,對照)" />
        </div>
      </div>
      <div className="flex flex-col items-start gap-[var(--layout-space-tight)]">
        <SectionTitle>PeoplePicker 多人只選 1 位 · 外層貼齊內容 / 窄欄位(單人對照)</SectionTitle>
        <Fit><PeoplePicker searchIn="trigger" value={reviewerHug} people={yieldReviewers} onChange={setReviewerHug} aria-label="審核人(依內容寬,欄位內搜尋)" /></Fit>
        <div className="w-48">
          <PeoplePicker searchIn="trigger" value={reviewerNarrow} people={yieldReviewers} onChange={setReviewerNarrow} aria-label="審核人(窄欄位,欄位內搜尋)" />
        </div>
        <div className="w-48">
          <PeoplePicker value={owner} people={yieldReviewers} onChange={(v) => setOwner(v[0] ?? null)} aria-label="負責人(窄欄位,單人對照)" />
        </div>
      </div>
      <div className="flex flex-col items-start gap-[var(--layout-space-tight)]">
        <SectionTitle>單選 · 依內容寬(打開前後欄寬不變)</SectionTitle>
        <PeoplePicker width="hug" value={ownerHug} people={yieldReviewers} onChange={(v) => setOwnerHug(v[0] ?? null)} aria-label="負責人(依內容寬,單人)" />
        <Select width="hug" searchable options={shipCountries} value={country} onChange={(v) => setCountry(v || null)} aria-label="出貨國家(依內容寬,可搜尋)" />
      </div>
      <F3Cells />
      <div className="flex flex-col items-start gap-[var(--layout-space-tight)]">
        <SectionTitle>多選文字標籤 · 外層貼齊內容(放得下 / 容器放不下)</SectionTitle>
        <Fit><Combobox options={yieldCategoryOptions} value={tagsHug} onChange={setTagsHug} aria-label="商品類別(依內容寬,多選三顆)" /></Fit>
        {/* 176:離「放得下 Electronics」那條線遠一點(理由同 Combobox「欄位按鍵驗證」最後一格) */}
        <div className="w-44">
          <Fit><Combobox options={yieldCategoryOptions} value={tagsHugNarrow} onChange={setTagsHugNarrow} aria-label="商品類別(依內容寬,窄容器)" /></Fit>
        </div>
      </div>
    </div>
  )
}

function F3Cells() {
  const [cbEmpty, setCbEmpty] = React.useState<string[]>([])
  const [cbEmptyPlain, setCbEmptyPlain] = React.useState<string[]>([])
  const [ppEmpty, setPpEmpty] = React.useState<PersonValue[]>([])
  const [ppEmptyPlain, setPpEmptyPlain] = React.useState<PersonValue[]>([])
  const [pills, setPills] = React.useState<PersonValue[]>(f3LongPeople)
  const [pillsPlain, setPillsPlain] = React.useState<PersonValue[]>(f3LongPeople)
  const [two, setTwo] = React.useState<PersonValue[]>(f3People.slice(0, 2))
  const [six, setSix] = React.useState<PersonValue[]>(f3People)
  const [wrapEmpty, setWrapEmpty] = React.useState<string[]>([])
  const [lineEmpty, setLineEmpty] = React.useState<string[]>([])
  return (
    <>
      <div className="flex flex-col items-start gap-[var(--layout-space-tight)]">
        <SectionTitle>空值 · 外層貼齊內容(欄位內搜尋 / 不可搜尋對照)</SectionTitle>
        <Fit><Combobox searchable searchIn="trigger" options={yieldCategoryOptions} value={cbEmpty} onChange={setCbEmpty} aria-label="商品類別(依內容寬,空值,欄位內搜尋)" /></Fit>
        <Fit><Combobox options={yieldCategoryOptions} value={cbEmptyPlain} onChange={setCbEmptyPlain} aria-label="商品類別(依內容寬,空值,對照)" /></Fit>
        <Fit><PeoplePicker searchIn="trigger" value={ppEmpty} people={yieldReviewers} onChange={setPpEmpty} aria-label="出席者(依內容寬,空值,欄位內搜尋)" /></Fit>
        <Fit><PeoplePicker value={ppEmptyPlain} people={yieldReviewers} onChange={setPpEmptyPlain} aria-label="出席者(依內容寬,空值,對照)" /></Fit>
      </div>
      <div className="flex flex-col gap-[var(--layout-space-tight)]">
        <SectionTitle>每人一顆標籤 · 換行 · 窄欄位 · 可一鍵清空(欄位內搜尋 / 不可搜尋對照)</SectionTitle>
        <div className="w-48 flex flex-col gap-[var(--layout-space-tight)]">
          <PeoplePicker multiDisplay="pill" pillWrap clearable searchIn="trigger" value={pills} people={f3LongPeople} onChange={setPills} aria-label="出席者(換行窄欄位,欄位內搜尋)" />
          <PeoplePicker multiDisplay="pill" pillWrap clearable value={pillsPlain} people={f3LongPeople} onChange={setPillsPlain} aria-label="出席者(換行窄欄位,對照)" />
        </div>
      </div>
      <div className="flex flex-col items-start gap-[var(--layout-space-tight)]">
        <SectionTitle>頭像堆疊 · 外層貼齊內容 · 編輯欄位(2 人 / 6 人)</SectionTitle>
        <Fit><PeoplePicker value={two} people={f3People} onChange={setTwo} aria-label="協作者(依內容寬,2 人)" /></Fit>
        <Fit><PeoplePicker value={six} people={f3People} onChange={setSix} aria-label="協作者(依內容寬,6 人)" /></Fit>
      </div>
      <div className="flex flex-col gap-[var(--layout-space-tight)] w-60">
        <SectionTitle>空值 · 換行 / 單行(提示字同高)</SectionTitle>
        <Combobox wrap options={yieldCategoryOptions} value={wrapEmpty} onChange={setWrapEmpty} aria-label="商品類別(換行,空值)" />
        <Combobox options={yieldCategoryOptions} value={lineEmpty} onChange={setLineEmpty} aria-label="商品類別(單行,空值)" />
      </div>
    </>
  )
}

// ── 純顯示齊標籤 × 兩種標籤位置(test-only 契約 probe,2026-10-27 C1 甲)──────────────────────────────────────────
// 21 種 `<Field mode="view">` 純顯示 × 標籤在上 / 標籤在左:值的第一個可見元素左緣 = 控件欄左緣(標籤在上時 = 標籤左緣),
// 最後三種是當控件的按鈕(2026-11-26 user C9「可見元素的邊界要看起來對齊」;field.spec.md「閱讀情境」的「檢視態的按鈕」):
// 沒有框的(連結樣 / 文字)看得見的是字與圖示 → 字 / 圖示齊左;有框的看得見的是框 → 框齊左(閘另量沒有框的按鈕左右緣 = 內容、有框的框與內距還在)。
// 值的第一行中線 = 控件欄頂 + field-height / 2(RadioGroup 修前高 5.5 / lg 7.5px)。規則住 field-controls.spec.md
// 「軸一 view mode」(user 2026-10-21 C1 甲);`scripts/gates/browser/reading-context-invariant.mjs` G1-V 在 CI 逐格量(`data-view-case` 是它找格子的錨;
// 2026-11-25 取代不在 CI 的手動探針 probe-inline-edit-align.mjs)。`scripts/gates/browser/field-text-left-edge-invariant.mjs` 另量其中一部分格子的
// 「值左緣 = 控件左緣」(跳過 Tag、頭像、前面還有東西的字;格數記在 field-text-left-edge-inventory.json)。
// 長相與既有範例(Field 展示「停用與純顯示狀態傳給所有控件」、各控件「四模式」)相同,沒有新畫面,所以 test-only(story-rules「Technical probe visibility」)。
const viewPriority = [
  { value: 'high', label: '高' },
  { value: 'medium', label: '中' },
]
const viewStatus: SelectOption[] = [
  { value: 'doing', label: '進行中', tagVariant: 'blue' },
  { value: 'done', label: '已完成', tagVariant: 'green' },
]
const viewTopics = [
  { value: 'design', label: '設計' },
  { value: 'research', label: '研究' },
  { value: 'ops', label: '營運' },
]
const viewPeople: PersonValue[] = [{ name: '王小明' }, { name: '林美華' }]
const viewCases: { key: string; label: string; control: React.ReactNode }[] = [
  { key: 'input', label: '專案名稱', control: <Input value="官網改版" onChange={() => {}} /> },
  { key: 'input-icon', label: '網域', control: <Input startIcon={Globe} value="acme.com" onChange={() => {}} /> },
  { key: 'input-empty', label: '備註', control: <Input value="" onChange={() => {}} /> },
  { key: 'number', label: '數量', control: <NumberInput value={42} onChange={() => {}} /> },
  { key: 'textarea', label: '需求說明', control: <Textarea value={'首頁改版與會員中心\n第二期加上多語系'} onChange={() => {}} /> },
  { key: 'select', label: '優先級', control: <Select options={viewPriority} value="high" /> },
  { key: 'select-tag', label: '狀態', control: <Select display="tag" options={viewStatus} value="doing" /> },
  { key: 'select-renderer', label: '進度', control: <Select options={viewStatus} value="doing" selectedItemRenderer={(o) => <span className="inline-flex items-center gap-1"><CircleDot size={16} aria-hidden />{o.label}</span>} /> },
  { key: 'combobox', label: '主題', control: <Combobox options={viewTopics} value={['design', 'research']} /> },
  { key: 'date', label: '截止日', control: <DatePicker value="2026-06-20" onChange={() => {}} /> },
  { key: 'date-range', label: '活動期間', control: <DatePicker.Range value={['2026-06-01', '2026-06-20']} onChange={() => {}} /> },
  { key: 'time', label: '開始時間', control: <TimePicker value="09:30" onChange={() => {}} /> },
  { key: 'link', label: '官網', control: <LinkInput value="https://acme.com" onChange={() => {}} /> },
  { key: 'person', label: '負責人', control: <PeoplePicker value={viewPeople[0]} people={viewPeople} /> },
  { key: 'people', label: '審核人', control: <PeoplePicker value={viewPeople} people={viewPeople} /> },
  { key: 'checkbox', label: '同意條款', control: <Checkbox checked /> },
  { key: 'switch', label: '已啟用', control: <Switch checked /> },
  { key: 'radio', label: '付款方式', control: <RadioGroup value="card"><RadioGroupItem value="card" label="信用卡" /><RadioGroupItem value="cash" label="貨到付款" /></RadioGroup> },
  { key: 'button-link', label: '合約附件', control: <Button variant="link">下載 PDF</Button> },
  { key: 'button-text', label: '同步狀態', control: <Button variant="text" startIcon={RefreshCw}>重新同步</Button> },
  { key: 'button-framed', label: 'Slack 通知', control: <Button variant="tertiary">連結帳號</Button> },
]
export function ViewAlignmentProbe() {
  return (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      <div className="grid grid-cols-3 gap-[var(--layout-space-loose)] max-w-3xl" data-view-orientation="vertical">
        {viewCases.map((c) => (
          <Field key={c.key} mode="view" data-view-case={c.key}><FieldLabel>{c.label}</FieldLabel>{c.control}</Field>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-[var(--layout-space-loose)] max-w-3xl" data-view-orientation="horizontal">
        {viewCases.map((c) => (
          <Field key={c.key} mode="view" orientation="horizontal" labelWidth="88px" data-view-case={c.key}><FieldLabel>{c.label}</FieldLabel>{c.control}</Field>
        ))}
      </div>
    </div>
  )
}

// ── 欄位的值截斷時滑過看全文(test-only 契約 probe,2026-12-22 BL-816)──
// 規則住 tooltip.spec.md「截斷文字 → 用 tooltip 顯示完整內容。」;閘 scripts/gates/browser/overlay-header-title-area-invariant.mjs 第 (3) 層
// 真的滑過每一格的字、等全文提示畫出來(表格的格子由同一支閘另外量「第一行對齊夾具」的窄欄)。
// `tooltip` = 這一格的字放不下、必須有全文提示;`none` = 不得出提示(放得下的對照;編輯中與密碼則是放不下也不出);
// `reason` = 整格外面再包一個說明停用原因的提示(field-controls.spec.md「disabled 的停用原因」),字放不下也只准出原因那一個。
// 唯讀 / 停用的格仍是一個讀螢幕軟體會念的控件,各給名稱(純顯示是一般文字,不用)。
// 每一格刻意窄(w-24 / w-44),值用真的會這麼長的內容;`plain-*` = TruncatedText 直接放在一般區塊 / 已截斷的外層裡(產品自己的用法)。
const TRUNCATION_TITLE = 'WM-142 結帳流程改版:信用卡分期、行動支付與發票載具整合(第二階段)'
// 連結不給顯示文字時只畫網域(link-input.spec.md),所以放不下的對照要有長的顯示文字,不是長路徑
const TRUNCATION_URL = 'https://acme.example/projects/checkout-revamp/specs/installment-payment'
const TRUNCATION_URL_LABEL = '結帳流程改版規格:信用卡分期與行動支付' // 沒給 label 的網址只顯示主機名,放得下
const truncationPlans = [{ value: 'enterprise', label: '企業方案(含單一登入、稽核紀錄與專屬客服)' }]
const truncationAny = { unrestricted: true, unrestrictedLabel: '不限類別(含日後新增與季節限定)', options: yieldCategoryOptions, value: ['__unrestricted__'], onChange: () => {} }
const truncationPerson: PersonValue = { name: '歐陽明月 Alexandra Montgomery', avatarUrl: demoPersonPhoto('Alice Chen', 48) } // 給頭像圖:沒圖會畫縮寫字,量到的就不是名字
/** 停用原因:`text` 給空字串 = 這一筆沒有原因(產品常把原因寫成變數),外層提示不畫 → 裡面的全文照出 */
function DisabledReason({ text = '專案已封存,解除封存後才能修改', children }: { text?: string; children: React.ReactNode }) {
  return <Tooltip><TooltipTrigger asChild><div data-reason={text}>{children}</div></TooltipTrigger><TooltipContent>{text}</TooltipContent></Tooltip>
}
const truncationCases: { key: string; expect: 'tooltip' | 'none' | 'reason' | 'action'; narrow?: boolean; /** 畫面上應該看到的字(跟值不一樣時才寫) */ text?: string; control: React.ReactNode }[] = [
  { key: 'input-view', expect: 'tooltip', control: <Input mode="view" value={TRUNCATION_TITLE} onChange={() => {}} /> },
  // 唯讀有值是原生輸入框(可選取、複製),觸發點就是輸入框本身
  { key: 'input-readonly', expect: 'tooltip', control: <Input aria-label="工作項目標題" mode="readonly" value={TRUNCATION_TITLE} onChange={() => {}} /> },
  { key: 'input-disabled', expect: 'tooltip', control: <Input aria-label="工作項目標題" mode="disabled" value={TRUNCATION_TITLE} onChange={() => {}} /> },
  { key: 'number-view', expect: 'tooltip', narrow: true, control: <NumberInput mode="view" value={128450000} prefix="NT$ " precision={2} onChange={() => {}} /> },
  { key: 'number-readonly', expect: 'tooltip', narrow: true, control: <NumberInput aria-label="核准預算" mode="readonly" value={128450000} prefix="NT$ " precision={2} onChange={() => {}} /> },
  { key: 'number-disabled', expect: 'tooltip', narrow: true, control: <NumberInput aria-label="核准預算" mode="disabled" value={128450000} prefix="NT$ " precision={2} onChange={() => {}} /> },
  { key: 'link-view', expect: 'tooltip', control: <LinkInput mode="view" value={TRUNCATION_URL} label={TRUNCATION_URL_LABEL} onChange={() => {}} /> },
  { key: 'link-disabled', expect: 'tooltip', control: <LinkInput aria-label="規格連結" mode="disabled" value={TRUNCATION_URL} label={TRUNCATION_URL_LABEL} onChange={() => {}} /> },
  { key: 'link-disabled-icon', expect: 'tooltip', control: <LinkInput aria-label="規格連結" mode="disabled" icon={Globe} value={TRUNCATION_URL} label={TRUNCATION_URL_LABEL} onChange={() => {}} /> },
  { key: 'select-view', expect: 'tooltip', control: <Select mode="view" options={truncationPlans} value="enterprise" /> },
  // 在 Field 裡才有唯讀灰框(單獨用的唯讀照舊是圓)
  { key: 'radio-readonly', expect: 'tooltip', control: <Field mode="readonly"><RadioGroup aria-label="方案" value="enterprise"><RadioGroupItem value="enterprise" label="企業方案(含單一登入、稽核紀錄與專屬客服)" /></RadioGroup></Field> },
  { key: 'select-disabled', expect: 'tooltip', control: <Select aria-label="方案" mode="disabled" options={truncationPlans} value="enterprise" /> },
  // 多選只選「不限」:純文字的值,不是標籤(select-menu-unrestricted.spec.md「欄位顯示」);每條畫法各一格
  { key: 'unrestricted-edit', expect: 'tooltip', control: <Combobox {...truncationAny} aria-label="商品類別" /> },
  { key: 'unrestricted-inline-search', expect: 'tooltip', control: <Combobox {...truncationAny} searchable searchIn="trigger" aria-label="商品類別" /> },
  { key: 'unrestricted-readonly', expect: 'tooltip', control: <Combobox {...truncationAny} mode="readonly" aria-label="商品類別" /> },
  { key: 'unrestricted-disabled', expect: 'tooltip', control: <Combobox {...truncationAny} mode="disabled" aria-label="商品類別" /> },
  { key: 'unrestricted-view', expect: 'tooltip', control: <Combobox {...truncationAny} mode="view" /> },
  { key: 'unrestricted-view-icon', expect: 'tooltip', control: <Combobox {...truncationAny} mode="view" showDisplayEndIcon /> },
  { key: 'date-view', expect: 'tooltip', narrow: true, control: <DatePicker mode="view" showTime value="2026-06-20T14:30" onChange={() => {}} /> },
  { key: 'date-disabled', expect: 'tooltip', narrow: true, control: <DatePicker aria-label="上線時間" mode="disabled" showTime value="2026-06-20T14:30" onChange={() => {}} /> },
  { key: 'range-view', expect: 'tooltip', narrow: true, control: <DatePicker.Range mode="view" formatRange value={['2026-06-01', '2026-07-20']} onChange={() => {}} /> },
  { key: 'range-view-two-ends', expect: 'tooltip', narrow: true, control: <DatePicker.Range mode="view" value={['2026-06-01', '2026-07-20']} onChange={() => {}} /> },
  { key: 'plain-in-block', expect: 'tooltip', control: <div className="text-body"><TruncatedText>{TRUNCATION_TITLE}</TruncatedText></div> },
  { key: 'plain-in-truncated', expect: 'tooltip', control: <div className="truncate text-body"><TruncatedText>{TRUNCATION_TITLE}</TruncatedText></div> },
  { key: 'input-view-short', expect: 'none', control: <Input mode="view" value="結帳流程改版" onChange={() => {}} /> },
  { key: 'input-readonly-short', expect: 'none', control: <Input aria-label="工作項目標題" mode="readonly" value="結帳流程改版" onChange={() => {}} /> },
  // 密碼:唯讀放不下也不出提示(出了就是把遮住的值印出來)
  { key: 'input-readonly-password', expect: 'none', control: <Input aria-label="API 金鑰" type="password" mode="readonly" value="demo-key-0123456789-0123456789-0123456789" onChange={() => {}} /> },
  // 純顯示的密碼:固定八個點,看不出內容也看不出長度(input.spec.md「A11y 預設」)
  { key: 'input-view-password', expect: 'none', text: '••••••••', control: <Input type="password" mode="view" value="demo-key-0123456789-0123456789-0123456789" onChange={() => {}} /> },
  { key: 'input-edit-long', expect: 'none', control: <Input aria-label="工作項目標題" value={TRUNCATION_TITLE} onChange={() => {}} /> },
  { key: 'number-view-short', expect: 'none', control: <NumberInput mode="view" value={42} onChange={() => {}} /> },
  { key: 'link-disabled-short', expect: 'none', control: <LinkInput aria-label="規格連結" mode="disabled" value="https://acme.example" onChange={() => {}} /> },
  { key: 'input-disabled-password', expect: 'none', control: <Input aria-label="API 金鑰" type="password" mode="disabled" value="demo-key-0123456789-0123456789-0123456789" onChange={() => {}} /> },
  { key: 'input-disabled-short', expect: 'none', control: <Input mode="disabled" aria-label="工作項目標題" value="結帳流程改版" onChange={() => {}} /> },
  { key: 'input-reason', expect: 'reason', control: <DisabledReason><Input mode="disabled" aria-label="工作項目標題" value={TRUNCATION_TITLE} onChange={() => {}} /></DisabledReason> },
  { key: 'number-reason', expect: 'reason', narrow: true, control: <DisabledReason><NumberInput mode="disabled" aria-label="核准預算" value={128450000} prefix="NT$ " precision={2} onChange={() => {}} /></DisabledReason> },
  { key: 'link-reason', expect: 'reason', control: <DisabledReason><LinkInput mode="disabled" aria-label="規格連結" value={TRUNCATION_URL} label={TRUNCATION_URL_LABEL} onChange={() => {}} /></DisabledReason> },
  { key: 'person-reason', expect: 'reason', narrow: true, control: <DisabledReason><PeoplePicker mode="disabled" aria-label="負責人" value={truncationPerson} people={[truncationPerson]} /></DisabledReason> },
  { key: 'select-reason', expect: 'reason', control: <DisabledReason><Select mode="disabled" aria-label="方案" options={truncationPlans} value="enterprise" /></DisabledReason> },
  { key: 'date-reason', expect: 'reason', narrow: true, control: <DisabledReason><DatePicker mode="disabled" aria-label="上線時間" showTime value="2026-06-20T14:30" onChange={() => {}} /></DisabledReason> },
  { key: 'number-reason-empty', expect: 'tooltip', narrow: true, control: <DisabledReason text=""><NumberInput mode="disabled" aria-label="核准預算" value={128450000} prefix="NT$ " precision={2} onChange={() => {}} /></DisabledReason> },
  // 滑鼠直接落在清除 × 上:只出 × 自己的提示,值的全文不疊上來(tooltip.spec.md「邊界狀態」)
  { key: 'select-clear', expect: 'action', control: <Select clearable aria-label="方案" options={truncationPlans} value="enterprise" onChange={() => {}} /> },
  { key: 'date-clear', expect: 'action', narrow: true, control: <DatePicker clearable aria-label="上線時間" showTime value="2026-06-20T14:30" onChange={() => {}} /> },
  { key: 'unrestricted-clear', expect: 'action', control: <Combobox {...truncationAny} clearable aria-label="商品類別" /> },
  { key: 'unrestricted-edit-short', expect: 'none', control: <Combobox {...truncationAny} unrestrictedLabel="不限" aria-label="商品類別" /> },
  { key: 'plain-in-block-short', expect: 'none', control: <div className="text-body"><TruncatedText>結帳流程改版</TruncatedText></div> },
]
// 每一個欄位都要有讀屏名稱(沒有包 Field、畫面上也沒有標籤);`plain-*` 不是欄位,不給
const TRUNCATION_NAMES: Record<string, string> = { input: '工作項標題', number: '預算金額', link: '規格連結', select: '訂閱方案', date: '上線時間', range: '活動期間' }
const named = (key: string, control: React.ReactNode) => {
  const name = TRUNCATION_NAMES[key.split('-')[0]]
  return name && React.isValidElement<{ 'aria-label'?: string }>(control) ? React.cloneElement(control, { 'aria-label': name }) : control
}
export function ValueTruncationTooltipProbe() {
  return (
    <div className="flex flex-col items-start gap-[var(--layout-space-tight)]">
      {truncationCases.map((c) => (
        <div key={c.key} data-tooltip-case={c.key} data-expect={c.expect} data-expect-text={c.text} className={c.narrow ? 'w-24' : 'w-44'}>{named(c.key, c.control)}</div>
      ))}
    </div>
  )
}
