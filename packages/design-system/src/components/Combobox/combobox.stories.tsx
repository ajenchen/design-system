// @story-baseline: packages/design-system/src/components/DataTable/data-table.stories.tsx#WithBulkActions
// Combobox 為主元件;當 stories 內 wrap DataTable 演示 cell-context,baseline = DataTable WithBulkActions(per .claude/references/story-baseline-registry.json#DataTable)
import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { createDataTableColumnHelper } from '@/design-system/components/DataTable/data-table'
import { Combobox } from './combobox'
import { DataTable } from '@/design-system/components/DataTable/data-table'
import { Field, FieldError, FieldLabel } from '@/design-system/components/Field/field'
import '@/design-system/components/DataTable/column-types'
import { CATEGORY_OPTIONS_WITH_CLOTHING as categoryOptions } from '@/design-system/stories-helpers/data/product-catalog'
import { ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'
import { WORK_ITEM_STATUSES, WORK_ITEM_TYPES, workItemTypeBadge } from '@/design-system/stories-helpers/scene/work-item-type'

const meta: Meta<typeof Combobox> = {
  title: 'Design System/Components/Combobox/展示',
  component: Combobox,
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: '可搜尋並選取一個或多個選項，已選值以 tag 或摘要呈現。選項很多、需要篩選或多選時使用；少量單選且不需搜尋時優先用 Select。' } },
  },
}

export default meta
type Story = StoryObj<typeof Combobox>

// 規格頁 / 原則頁 / 展示頁的樣本也要能操作(F-S2「畫面上看得到的按鈕都要能動」):受控元件自帶一份 state,改值會真的改
function LiveCombobox({ value: initial, ...rest }: React.ComponentProps<typeof Combobox>) {
  const [value, setValue] = React.useState(initial)
  return <Combobox {...rest} value={value} onChange={setValue} />
}


/* ── 四模式 ── */
// 純展示:四個模式各放同一組已選值。這裡不放任何 play(),也不放為了復原而生的「重設」假 UI ——
// 破壞性互動(逐一移除到清空)屬測試,住下方 test-only 的 ModesRemoveFocusContract
//(anchor:2026-08-05 user「不要給錯誤的範例」抓 PeoplePicker 同款「重設協作者」;Combobox 這顆
// ccf83b24 加、ce0fc613 拆掉但留著 play() 的清空步驟、83c9533c 我為了讓畫面不空又補回,2026-09-15 user 再抓)。
export const Modes: Story = {
  name: '四模式',
  render: () => {
    const [value, setValue] = React.useState(['electronics', 'food', 'lifestyle'])
    return (
      <ExampleStack className="max-w-sm">
        <ExampleSection title="edit">
          <Combobox options={categoryOptions} value={value} onChange={setValue} aria-label="類別(edit mode demo)" />
        </ExampleSection>
        <ExampleSection title="view">
          <Combobox mode="view" options={categoryOptions} value={value} aria-label="類別(view 模式示範)" />
        </ExampleSection>
        <ExampleSection title="readonly">
          <Combobox mode="readonly" options={categoryOptions} value={value} aria-label="類別(readonly mode demo)" />
        </ExampleSection>
        <ExampleSection title="disabled">
          <Combobox mode="disabled" options={categoryOptions} value={value} aria-label="類別(disabled mode demo)" />
        </ExampleSection>
        <ExampleSection title="readonly(空值)">
          <Combobox mode="readonly" options={categoryOptions} value={[]} aria-label="類別(readonly empty demo)" />
        </ExampleSection>
      </ExampleStack>
    )
  },
}

// Roving-focus 契約 probe:逐一移除 tag 時焦點依序落到下一個移除鈕,移除最後一個後回到 combobox。
// 同 PeoplePicker MultiRemoveFocusContract 的做法(story-rules「Technical probe visibility」):標 test-only,
// 自 sidebar / Autodocs 排除,test runner 照跑;結束時欄位是空的沒關係,它不是給人看的範例。
const EditModeProbe = () => {
  const [value, setValue] = React.useState(['electronics', 'food', 'lifestyle'])
  return (
    <div className="max-w-sm">
      <Combobox options={categoryOptions} value={value} onChange={setValue} aria-label="類別(edit mode probe)" />
    </div>
  )
}
export const ModesRemoveFocusContract: Story = {
  name: '移除焦點接力驗證',
  // 示範焦點是本則的主題(story-rules「示範 = 滑鼠使用者」):不放掉 play 造出的鍵盤焦點
  // @example-basis: packages/design-system/src/components/Combobox/combobox.spec.md:117「Keyboard focus 在移除後依序交給下一個可見 Tag remove button」
  parameters: { demoFocus: 'keep' },
  tags: ['test-only'],
  render: () => <EditModeProbe />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByRole('button', { name: '移除 Electronics' }))
    await waitFor(() => expect(canvas.getByRole('button', { name: '移除 Food' })).toHaveFocus())
    await userEvent.click(canvas.getByRole('button', { name: '移除 Food' }))
    await waitFor(() => expect(canvas.getByRole('button', { name: '移除 Lifestyle' })).toHaveFocus())
    await userEvent.click(canvas.getByRole('button', { name: '移除 Lifestyle' }))
    await waitFor(() => expect(canvas.getByRole('combobox', { name: '類別(edit mode probe)' })).toHaveFocus())
  },
}

function ComboboxErrorExample() {
  const [value, setValue] = React.useState<string[]>([])
  return (
    <Field required invalid={value.length === 0} className="max-w-sm">
      <FieldLabel>商品類別</FieldLabel>
      <Combobox
        options={categoryOptions}
        value={value}
        onChange={setValue}
        searchable
        aria-label="商品類別"
        placeholder="選擇至少一個類別"
      />
      {value.length === 0 && <FieldError>請至少選擇一個商品類別</FieldError>}
    </Field>
  )
}

export const WithError: Story = {
  name: '驗證錯誤',
  render: () => <ComboboxErrorExample />,
}

/* ── 尺寸與 Button 對齊 ── */
const SIZE_NAME = { sm: '小', md: '標準', lg: '大' } as const
export const SizeAlignment: Story = {
  name: '三種尺寸',
  // 只留欄位本身(稽核 L101 / M100:拿掉三顆 primary 送出與程式碼標籤);尺寸說明放 docs
  parameters: { docs: { description: { story: '由上到下是小、標準、大三種尺寸;同一個尺寸與按鈕、其他欄位等高。' } } },
  render: () => {
    const [sm, setSm] = React.useState(['electronics', 'food', 'lifestyle'])
    const [md, setMd] = React.useState(['electronics', 'food', 'lifestyle'])
    const [lg, setLg] = React.useState(['electronics', 'food', 'lifestyle'])
    const states: Record<string, [string[], (v: string[]) => void]> = { sm: [sm, setSm], md: [md, setMd], lg: [lg, setLg] }
    return (
      <div className="flex flex-col gap-[var(--layout-space-loose)]">
        {(['sm', 'md', 'lg'] as const).map(size => (
          <Combobox key={size} size={size} options={categoryOptions} value={states[size][0]} onChange={states[size][1]} className="max-w-xs" aria-label={`商品分類(${SIZE_NAME[size]}尺寸)`} />
        ))}
      </div>
    )
  },
}

// @story-history: 原 WrapModes(單行 vs 換行)retired 2026-07-17(Dim 24 earn-existence)—
//   單行/wrap × edit/readonly 矩陣已由 anatomy「狀態行為」(單行溢出 + readonly 溢出 + edit/readonly wrap)
//   完整覆蓋機制,wrap 選擇原則由 principles「Wrap 模式選擇」(WrapRule)owns。展示層不重演矩陣(三層定位);
//   principles 使用指引頁對應 LinkTo(單行 vs 換行)同步移除。

/* ── 搜尋 ── */
// 兩格都用下方內容後台的文章標籤(articleTagOptions,中文);2026-11-18 前用共用的英文商品類別(Electronics / Food…),
// 範例夾英文、說明寫程式寫法(searchable / searchIn='trigger')—— 稽核 A113(AGENTS.md「範例必真實業務場景」「單一檔案不中英夾雜」)。
// 「打『設計』可以連勾」要有兩個以上標籤含同一段字:設計系統 / 介面設計 / 互動設計。
export const Searchable: Story = {
  name: '搜尋',
  parameters: { docs: { description: { story: '內容後台幫文章貼標籤。上面的搜尋框在浮層裡:打「設計」可以連勾介面設計、互動設計,勾完關鍵字還在;下面的搜尋框在欄位裡:勾完一項關鍵字就清空,直接打下一個。兩種位置用滑鼠點選或按 Enter 結果一樣,游標一直留在搜尋框裡。把下面欄位的「前端工程」按 × 清空後,點欄位直接打字一樣會過濾 —— 空值時欄位裡也有搜尋框。' } } },
  render: () => {
    const [value, setValue] = React.useState<string[]>(['frontend'])
    const [value2, setValue2] = React.useState<string[]>(['frontend'])
    return (
      <div className="flex flex-col gap-[var(--layout-space-loose)] max-w-sm">
        <div className="flex flex-col gap-[var(--layout-space-tight)]">
          <p className="text-caption text-fg-muted">搜尋框在浮層裡:勾選後關鍵字保留,可以接著勾</p>
          <Combobox
            options={articleTagOptions}
            value={value}
            onChange={setValue}
            searchable
            aria-label="文章標籤(浮層內搜尋)"
          />
        </div>
        <div className="flex flex-col gap-[var(--layout-space-tight)]">
          <p className="text-caption text-fg-muted">搜尋框在欄位裡:勾一項就清空關鍵字</p>
          <Combobox
            options={articleTagOptions}
            value={value2}
            onChange={setValue2}
            searchable
            searchIn="trigger"
            aria-label="文章標籤(欄位內搜尋)"
          />
        </div>
      </div>
    )
  },
}

/* ── 欄位內搜尋 × 換行 ── */
// 內容後台幫文章貼標籤:標籤常超過一行、表單有空間 → wrap;在欄位裡直接打字找標籤(searchIn='trigger')。
// 搜尋框永遠是 Tag 區最後一格,寬度 = 打的字(combobox.spec.md「欄位內搜尋框的寬度」):空的時候接在最後一顆 Tag 後面、不自己佔一列,
// 打的字放不下這一列才換到下一列。它與 Tag 等高
// (field-controls.spec.md「wrap 總高 = 2px 邊框 + 2×內距 + 列數×Tag 高 + (列數−1)×4px」;scripts/data/visual-assertions.json 量等高、列距 4px、搜尋框不單獨佔一列)。
// 一開始五顆 Tag 排成兩列,兩列都排到剩不到 60px:第一列三顆(320px 欄位的 Tag 區 279px,三顆 264px、剩 15px),
// 第二列「效能優化」+「元件庫版本管理」(90 + 4 + 132 = 226px、剩 53px);空的搜尋框接在第五顆後面、填滿第二列剩下的 53px(還沒打字時基準寬 0、不參與換列),欄位兩列 320×60px。
// 打字後放不下就換到第三列、欄位變三列。
// 2026-09-30 前搜尋框有 60px 固定下限:最後一列剩不到 60px 時,空的搜尋框自己換到下一列,關著的欄位多一列空白(實測 main 54.2px 高、修後 32px)。
// 這則的預設畫面要剛好落在那個狀態,修壞了才看得到、visual-assertions 的「搜尋框不單獨佔一列」才紅:
// 2026-10-01 前一開始是四顆 Tag(第二列只有一顆,剩 189px,60px 下限也放得下),修前修後長得一樣 —— 改成三顆(一列);
// 2026-11-18 稽核 A113 指出「欄位內搜尋 × 換行」的預設畫面一列放得下、看不出換行 → 改成五顆,同時保留「最後一列剩不到 60px」(寬度 2026-11-18 在建置上實量)。
const articleTagOptions = [
  { value: 'design-system', label: '設計系統' },
  { value: 'accessibility', label: '無障礙' },
  { value: 'frontend', label: '前端工程' },
  { value: 'performance', label: '效能優化' },
  { value: 'component-versioning', label: '元件庫版本管理' },
  { value: 'ui-design', label: '介面設計' },
  { value: 'interaction-design', label: '互動設計' },
  { value: 'user-research', label: '使用者研究' },
  { value: 'product-strategy', label: '產品策略' },
]
function ArticleTagsField() {
  const [value, setValue] = React.useState<string[]>(['design-system', 'accessibility', 'frontend', 'performance', 'component-versioning'])
  return (
    <div className="w-80" data-visual-inline-wrap="">
      <Field>
        <FieldLabel>文章標籤</FieldLabel>
        <Combobox wrap searchable searchIn="trigger" options={articleTagOptions} value={value} onChange={setValue} placeholder="選擇標籤…" />
      </Field>
    </div>
  )
}
export const SearchableInlineWrap: Story = {
  name: '欄位內搜尋 × 換行',
  parameters: { docs: { description: { story: '內容後台幫文章貼標籤。五個標籤放不下一列,自動換到第二列;欄位內的搜尋框接在最後一個標籤後面(空的時候只佔一個游標寬,欄位不會多出一列空白);點欄位直接打字找下一個標籤,打的字放不下這一列才換到下一列,選完關鍵字清空、游標留在欄位裡。' } } },
  render: () => <ArticleTagsField />,
}

// 欄位內搜尋(searchIn='trigger')的焦點 / 關鍵字 / aria-activedescendant 契約 probe(2026-09-30,user 同意「其他部分我覺得”可以”」;
// 最後一段「浮層開著按 Tag × 焦點不離開搜尋框」是同一條不變式延伸到欄位上的按鈕,屬 AI 推導,出處見 select-menu.spec.md Focus 段)。
// 規則住 select-menu.spec.md「A11y 預設」Focus 段與「搜尋關鍵字何時保留、何時清空」、combobox.spec.md「邊界案例」Empty。
// 從空值開始 —— 上面「搜尋」範例一開始就帶著一個已選標籤(2026-11-18 前是 Electronics,之後是「前端工程」),空值那條路徑(2026-09-30 前沒有輸入框)沒有任何 story 會走到。
// 同 ModesRemoveFocusContract 的做法(story-rules「Technical probe visibility」):標 test-only,自 sidebar / Autodocs 排除,
// 瀏覽器閘逐支開 story 時照跑 play;結束在「已勾兩項、浮層開著、關鍵字已清空、焦點在欄位內搜尋框」這一格,visual-audit 看得到。
const InlineSearchProbe = () => {
  const [value, setValue] = React.useState<string[]>([])
  return (
    <div className="max-w-sm">
      <Combobox options={categoryOptions} value={value} onChange={setValue} searchable searchIn="trigger"
        placeholder="選擇商品分類…" aria-label="商品分類(欄位內搜尋 probe)" />
    </div>
  )
}
export const InlineSearchFocusContract: Story = {
  name: '欄位內搜尋焦點驗證',
  // 示範焦點是本則的主題(story-rules「示範 = 滑鼠使用者」):不放掉 play 造出的焦點
  // @example-basis: packages/design-system/src/components/Combobox/combobox.spec.md:180「開啟後插入點就在這裡,打字即過濾」
  parameters: { demoFocus: 'keep' },
  tags: ['test-only'],
  render: () => <InlineSearchProbe />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const doc = canvasElement.ownerDocument
    const page = within(doc.body) // 浮層 portal 到 body
    // 空值也有搜尋框,提示字是欄位 placeholder;讀屏名稱 = 欄位名(2026-10-21 r1b fields N2,修前是通用的「搜尋選項」)
    const input = await canvas.findByRole('textbox', { name: '商品分類(欄位內搜尋 probe)' })
    await expect(input).toHaveAttribute('placeholder', '選擇商品分類…')
    // 點它 → 開啟、焦點在它身上
    await userEvent.click(input)
    await waitFor(() => expect(input).toHaveFocus())
    // 打字過濾 → 滑鼠點選項:焦點不離開搜尋框、關鍵字清空
    await userEvent.type(input, 'fu')
    await userEvent.click(await page.findByRole('option', { name: /Furniture/ }))
    await waitFor(() => expect(canvas.getByRole('button', { name: '移除 Furniture' })).toBeInTheDocument())
    await expect(input).toHaveFocus()
    await expect(input).toHaveValue('')
    // 在清單裡取消最後一項(有值 → 空):輸入框不卸載、焦點不掉、提示字回來
    await userEvent.click(await page.findByRole('option', { name: /Furniture/ }))
    await waitFor(() => expect(canvas.queryByRole('button', { name: '移除 Furniture' })).toBeNull())
    await expect(canvas.getByRole('textbox', { name: '商品分類(欄位內搜尋 probe)' })).toBe(input)
    await expect(input).toHaveFocus()
    // 鍵盤挑選同一條:打字 → 反白回第一個符合項 → Enter
    await userEvent.type(input, 'fo{Enter}')
    await waitFor(() => expect(canvas.getByRole('button', { name: '移除 Food' })).toBeInTheDocument())
    await expect(input).toHaveFocus()
    await expect(input).toHaveValue('')
    await userEvent.type(input, 'cl{Enter}')
    await waitFor(() => expect(canvas.getByRole('button', { name: '移除 Clothing' })).toBeInTheDocument())
    // 焦點所在的搜尋框帶 aria-activedescendant,指向真的存在、而且正被反白的那一列;aria-controls 指到包住它的 listbox(ARIA 1.2)
    await waitFor(() => {
      const id = input.getAttribute('aria-activedescendant')
      expect(id).toBeTruthy()
      const active = doc.getElementById(id as string)
      expect(active).toHaveAttribute('data-selected', 'true')
      const listbox = doc.getElementById(input.getAttribute('aria-controls') ?? '')
      expect(listbox).toHaveAttribute('role', 'listbox')
      expect(listbox?.contains(active)).toBe(true)
    })
    // 浮層開著、打了關鍵字,按欄位上 Tag 的 ×:移除那一項,焦點與關鍵字都留在搜尋框
    await userEvent.type(input, 'f')
    await userEvent.click(canvas.getByRole('button', { name: '移除 Food' }))
    await waitFor(() => expect(canvas.queryByRole('button', { name: '移除 Food' })).toBeNull())
    await expect(input).toHaveFocus()
    await expect(input).toHaveValue('f')
    await userEvent.clear(input)
  },
}

// 欄位上的按鍵契約 probe(2026-10-07,待辦總帳 K1–K3 與同族焦點修正):兩種搜尋框位置各一格,都開一鍵清空、開場兩個 Tag。
// 閘 `scripts/gates/browser/searchable-field-keys-invariant.mjs` 逐格量:關鍵字空白按 Backspace 刪最後一個 Tag(連發 / 組字中不刪)、清單開著按 × 反白回第一列、
// 焦點在欄位本身打字 = 打開清單且字進搜尋框(含輸入法第一鍵)、按過 × / Tag × 再 Esc 焦點回觸發欄位。
// 規則住 select-menu.spec.md「A11y 預設」;這些都是互動之後的狀態,沒有新畫面可看,所以 test-only。
function FieldKeysProbe() {
  const [inline, setInline] = React.useState<string[]>(['electronics', 'food'])
  const [popover, setPopover] = React.useState<string[]>(['electronics', 'food'])
  return (
    <div className="flex flex-col gap-[var(--layout-space-loose)] max-w-sm">
      <Combobox options={categoryOptions} value={inline} onChange={setInline} searchable searchIn="trigger" clearable
        placeholder="選擇商品分類…" aria-label="商品分類(欄位內搜尋,可清空)" />
      <Combobox options={categoryOptions} value={popover} onChange={setPopover} searchable clearable
        placeholder="選擇商品分類…" aria-label="商品分類(浮層內搜尋,可清空)" />
    </div>
  )
}
export const FieldKeysContract: Story = {
  name: '欄位按鍵驗證',
  tags: ['test-only'],
  render: () => <FieldKeysProbe />,
}

/* ── 載入中(開啟態快照:defaultOpen 讓瀏覽器閘不用點擊就看得到)── */
// 文件頁「連結資料庫」:工作區的資料庫清單由 API 回傳
const databaseOptions = [
  { value: 'crm', label: 'CRM 客戶名單' },
  { value: 'roadmap', label: '產品路線圖' },
  { value: 'meetings', label: '會議記錄' },
  { value: 'components', label: '設計系統元件' },
  { value: 'hiring', label: '招募流程' },
]

export const LoadingFirstOpen: Story = {
  name: '選項載入中(首次開啟)',
  parameters: { docs: { description: { story: 'Notion 頁面「連結資料庫」第一次展開,工作區的資料庫清單還沒回來:清單裡只有一列「載入選項中」訊息列;觸發點與搜尋列都不轉圈、搜尋列仍可打字(選項載入的指示只在選單內)。' } } },
  render: () => (
    <div className="max-w-sm">
      <LiveCombobox options={[]} value={[]} searchable optionsLoading defaultOpen searchPlaceholder="搜尋資料庫…" aria-label="連結資料庫(首次載入)" />
    </div>
  ),
}

export const ValueLoading: Story = {
  name: '值處理中(儲存)',
  parameters: { docs: { description: { story: '剛把「CRM 客戶名單」連結進頁面,關聯正在寫回 Notion:`loading` 是 Field 家族共用的「這個值在讀取 / 驗證 / 儲存」—— 觸發點右側、箭頭左邊轉圈並標 aria-busy,選單照常可開;跟選項有沒有載入無關。' } } },
  render: () => (
    <div className="max-w-sm">
      <LiveCombobox options={databaseOptions} value={['crm']} searchable loading searchPlaceholder="搜尋資料庫…" aria-label="連結資料庫(儲存中)" />
    </div>
  ),
}

/** 遠端搜尋(文件頁「連結資料庫」):關鍵字空先給「建議」(最近用過的資料庫);每打一個字向後端要一次,抓資料中舊清單不留、只剩載入列;後端回什麼列什麼。 */
function RemoteSearchDemo() {
  const directory = [
    { value: 'crm', label: 'CRM 客戶名單', keywords: '客戶 customer' },
    { value: 'roadmap', label: '產品路線圖', keywords: 'roadmap 路線' },
    { value: 'meetings', label: '會議記錄', keywords: 'meeting notes' },
    { value: 'ds', label: '設計系統元件', keywords: 'design system' },
    { value: 'hiring', label: '招募流程', keywords: 'hiring recruit' },
  ]
  const recent = directory.slice(0, 2)
  const [options, setOptions] = React.useState<typeof directory>([])
  const [optionsLoading, setOptionsLoading] = React.useState(false)
  const [value, setValue] = React.useState<string[]>(['crm'])
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const onSearchChange = (q: string) => {
    if (timer.current) clearTimeout(timer.current)
    const needle = q.trim().toLowerCase()
    // 關鍵字清空:回到建議群組,不用問後端
    if (!needle) { setOptions([]); setOptionsLoading(false); return }
    setOptionsLoading(true)
    // 模擬後端:用別名(keywords)也能命中,這是本機過濾做不到的,所以必須關掉本機過濾
    timer.current = setTimeout(() => {
      setOptions(directory.filter((o) => `${o.label} ${o.keywords}`.toLowerCase().includes(needle)))
      setOptionsLoading(false)
    }, 800)
  }
  return (
    <div className="max-w-sm">
      <Combobox
        options={options}
        suggestions={recent}
        value={value}
        onChange={setValue}
        searchable
        filterOption={false}
        optionsLoading={optionsLoading}
        onSearchChange={onSearchChange}
        searchPlaceholder="搜尋資料庫(後端搜尋,支援別名)…"
        aria-label="連結資料庫(遠端搜尋)"
      />
    </div>
  )
}

export const RemoteSearchHint: Story = {
  name: '遠端搜尋(還沒打字、沒有建議)',
  parameters: { docs: { description: { story: 'Notion 連結資料庫、名單在後端,但這個工作區還沒有「最近用過」可以當建議:展開只有一列「輸入關鍵字搜尋」提示 —— 不是「沒有選項」(那句只留給真的搜不到的時候)。' } } },
  render: () => (
    <div className="max-w-sm">
      <LiveCombobox options={[]} value={[]} searchable filterOption={false} searchPlaceholder="搜尋資料庫…" aria-label="連結資料庫(還沒打字)" />
    </div>
  ),
}

export const RemoteSearch: Story = {
  name: '遠端搜尋(建議 → 載入 → 結果)',
  parameters: { docs: { description: { story: 'Notion 連結資料庫、名單在後端:還沒打字先列「建議」群組(最近用過的兩個,群組標題告訴你名單不只這些);每打一個字向後端要一次,抓資料中舊清單不留、只剩一列「載入選項中」;後端回什麼列什麼(打「customer」也找得到「CRM 客戶名單」,本機過濾做不到),真的沒有才顯示「沒有選項」;清掉關鍵字就回到建議。' } } },
  render: () => <RemoteSearchDemo />,
}

/* ── 「不限」(opt-in)── */
/**
 * 多選清單最上面可以多一列「不限」,由產品端自行開啟(`unrestricted`,預設關)——
 * 因為「這個選單適不適合有不限」是語意判斷,DS 判斷不了。
 *
 * 它跟「全選」不同:全選是「現在清單上這幾個」,不限是「不設限,**含以後新增的**」。
 * 所以它是一個獨立的值,不會被展開成具體選項;選了它就不能再選別的(互斥)。
 * 只選「不限」時欄位不渲 tag,跟一般填值的單選欄位長得一樣。
 */
export const UnrestrictedOption: Story = {
  name: '不限',
  render: function UnrestrictedStory() {
    // 欄位名與選項對得上(稽核 M100:選項是商品類別,欄位就叫商品類別)
    const [category, setCategory] = React.useState<string[]>(['electronics'])
    const [any, setAny] = React.useState<string[]>(['__unrestricted__'])
    return (
      <ExampleStack className="max-w-sm">
        <ExampleSection title="清單最上面多一列,下面自動有分隔線">
          <Combobox unrestricted options={categoryOptions} value={category} onChange={setCategory} aria-label="商品類別" />
        </ExampleSection>
        <ExampleSection title="只選「不限」時,欄位是純文字不是 tag">
          <Combobox unrestricted options={categoryOptions} value={any} onChange={setAny} aria-label="商品類別(不限)" />
        </ExampleSection>
      </ExampleStack>
    )
  },
}

// 契約 probe(不是給人看的範例):閘 `scripts/gates/browser/unrestricted-option-invariant.mjs` C 段量這幾格 ——
// 一般選項渲 tag(對照組)/ 只選「不限」的三條唯讀路徑都是純文字 / 佔位字的左緣基準。
// 這些都是「什麼都沒發生」的畫面,放進側邊欄只會讓真正的範例變難讀,所以標 test-only。
export const UnrestrictedContract: Story = {
  name: '不限:欄位顯示契約',
  tags: ['test-only'],
  render: () => (
    <ExampleStack className="max-w-sm">
      <ExampleSection title="關著(對照:一般選項渲 tag)">
        <LiveCombobox options={categoryOptions} value={['electronics']} aria-label="類別(不限關閉)" />
      </ExampleSection>
      <ExampleSection title="只選「不限」—— 欄位不渲 Tag">
        <LiveCombobox unrestricted options={categoryOptions} value={['__unrestricted__']} aria-label="銷售地區(只選不限)" />
      </ExampleSection>
      <ExampleSection title="只選「不限」· 唯讀">
        <Combobox unrestricted mode="readonly" options={categoryOptions} value={['__unrestricted__']} aria-label="銷售地區(唯讀)" />
      </ExampleSection>
      <ExampleSection title="只選「不限」· 檢視">
        <Combobox unrestricted mode="view" options={categoryOptions} value={['__unrestricted__']} aria-label="銷售地區(檢視)" />
      </ExampleSection>
      <ExampleSection title="自訂文字(對照:佔位字左緣)">
        <LiveCombobox unrestricted unrestrictedLabel="全部地區" options={categoryOptions} value={[]} aria-label="銷售地區(自訂不限文字)" />
      </ExampleSection>
    </ExampleStack>
  ),
}

// 契約 probe:「不限」跟搜尋的關係(2026-09-18 user 拍板:遠端與本機都要搜得到,前提是關鍵字
// 配對到;遠端要等結果回傳才跟一般選項一起出現)。閘 `unrestricted-option-invariant.mjs` F 段量它。
// 兩格都要能打字,所以這裡的 Combobox 是 `searchable`;對外的範例不需要示範這件事,故 test-only。
function UnrestrictedRemoteSearchProbe() {
  const directory = [
    { value: 'crm', label: 'CRM 客戶名單', keywords: '客戶 customer' },
    { value: 'roadmap', label: '產品路線圖', keywords: 'roadmap 路線' },
  ]
  const [options, setOptions] = React.useState<typeof directory>([])
  const [optionsLoading, setOptionsLoading] = React.useState(false)
  const [value, setValue] = React.useState<string[]>([])
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const onSearchChange = (q: string) => {
    if (timer.current) clearTimeout(timer.current)
    const needle = q.trim().toLowerCase()
    if (!needle) { setOptions([]); setOptionsLoading(false); return }
    setOptionsLoading(true)
    timer.current = setTimeout(() => {
      setOptions(directory.filter((o) => `${o.label} ${o.keywords}`.toLowerCase().includes(needle)))
      setOptionsLoading(false)
    }, 300)
  }
  return (
    <Combobox
      unrestricted
      options={options}
      suggestions={directory}
      value={value}
      onChange={setValue}
      searchable
      filterOption={false}
      optionsLoading={optionsLoading}
      onSearchChange={onSearchChange}
      searchPlaceholder="搜尋資料庫…"
      aria-label="遠端搜尋(不限開啟)"
    />
  )
}
export const UnrestrictedSearch: Story = {
  name: '不限:搜尋得到',
  tags: ['test-only'],
  render: function UnrestrictedSearchStory() {
    const [local, setLocal] = React.useState<string[]>([])
    return (
      <ExampleStack className="max-w-sm">
        <ExampleSection title="本機過濾 —— 打「不限」找得到,打別的字它消失">
          <Combobox unrestricted searchable options={categoryOptions} value={local} onChange={setLocal} aria-label="類別(本機搜尋,不限開啟)" />
        </ExampleSection>
        <ExampleSection title="遠端搜尋 —— 等結果回傳才跟一般選項一起出現">
          <UnrestrictedRemoteSearchProbe />
        </ExampleSection>
      </ExampleStack>
    )
  },
}

// 契約 probe:只選「不限」× 欄位內搜尋框(`searchIn='trigger'`;2026-10-07 前 repo 裡零則 story 同時開這兩個)。
// 顯示照單選欄位那一條(select-menu-unrestricted.spec.md「欄位顯示」欄位內搜尋框那一列,待辦總帳 K4):關著是一般已填值的黑字
// (與第二格不可搜尋的「不限」長得一樣;短標籤逐像素相同)、打開還沒打字變灰色提示(讀屏略過)、一打字就讓位、字刪光又回來。
// 閘 `scripts/gates/browser/searchable-field-keys-invariant.mjs` 量這幾格(連同 Backspace 刪掉「不限」、按 × 之後反白落在第一列 —— 第一列就是「不限」本身);
// 關著的畫面跟其他「不限」範例一樣,沒有新東西可看,所以 test-only。
// 讓位不改欄寬(依內容寬、窄欄位長標籤)的 probe 住 Field 的「欄位內搜尋讓位 × 欄寬」(寬度軸的 owner,field.stories.tsx)。
function UnrestrictedInlineSearchProbe() {
  const [inline, setInline] = React.useState<string[]>(['__unrestricted__'])
  const [plain, setPlain] = React.useState<string[]>(['__unrestricted__'])
  const [empty, setEmpty] = React.useState<string[]>([])
  const [narrow, setNarrow] = React.useState<string[]>(['__unrestricted__'])
  return (
    <ExampleStack className="max-w-sm">
      <ExampleSection title="只選「不限」· 欄位內搜尋">
        <Combobox unrestricted searchable searchIn="trigger" clearable options={categoryOptions} value={inline} onChange={setInline}
          placeholder="選擇商品類別…" aria-label="商品類別(欄位內搜尋)" />
      </ExampleSection>
      <ExampleSection title="只選「不限」· 不可搜尋(對照:關著的長相)">
        <Combobox unrestricted clearable options={categoryOptions} value={plain} onChange={setPlain} aria-label="商品類別(對照)" />
      </ExampleSection>
      <ExampleSection title="空值 · 欄位內搜尋(對照:提示字的灰)">
        <Combobox unrestricted searchable searchIn="trigger" options={categoryOptions} value={empty} onChange={setEmpty}
          placeholder="選擇商品類別…" aria-label="商品類別(空值)" />
      </ExampleSection>
      <ExampleSection title="只選「不限」· 欄位內搜尋 × 換行(窄欄位)">
        <div className="w-44">
          <Combobox unrestricted searchable searchIn="trigger" wrap options={categoryOptions} value={narrow} onChange={setNarrow}
            aria-label="商品類別(窄欄位換行)" />
        </div>
      </ExampleSection>
    </ExampleStack>
  )
}
export const UnrestrictedInlineSearch: Story = {
  name: '不限 × 欄位內搜尋',
  tags: ['test-only'],
  render: () => <UnrestrictedInlineSearchProbe />,
}

// 契約 probe:三種訊息列(載入中 / 沒有選項 / 遠端還沒打字)出現時,「不限」不得把它們擠掉。
// 畫面上就是「訊息列照常出現」,沒有東西可看,所以 test-only;閘 D 段量它。
export const UnrestrictedMessageStates: Story = {
  name: '不限:訊息列三態不受影響',
  tags: ['test-only'],
  render: () => (
    <ExampleStack className="max-w-sm">
      <ExampleSection title="0 筆選項 —— 顯示「沒有選項」,不出現不限">
        <LiveCombobox unrestricted options={[]} value={[]} defaultOpen aria-label="空清單(不限開啟)" />
      </ExampleSection>
      <ExampleSection title="載入中 —— 顯示載入列,不出現不限">
        <LiveCombobox unrestricted optionsLoading options={[]} value={[]} aria-label="載入中(不限開啟)" />
      </ExampleSection>
    </ExampleStack>
  ),
}

// 契約 probe:「不限」關著時必須**結構上惰性**。`unrestrictedValue` 有預設值(`__unrestricted__`),
// 萬一消費端剛好有個選項的值就叫這個名字,關著的情況下選別的選項 / 按全選都不可以把它吃掉。
// **斷言不寫在 play 裡** —— 本 repo 沒有跑 storybook test-runner(2026-09-18 查證:package.json
// 與 .github/workflows 都沒有 test-storybook),寫在 play 等於沒人執行的假綠;
// 真正的斷言在 `scripts/gates/browser/unrestricted-option-invariant.mjs` 的 E 段,那支 CI 有呼叫。
const UnrestrictedOffInertProbe = () => {
  const [value, setValue] = React.useState(['__unrestricted__'])
  return (
    <div className="max-w-sm">
      <Combobox
        options={[{ value: '__unrestricted__', label: 'Unassigned' }, ...categoryOptions]}
        value={value}
        onChange={setValue}
        defaultOpen
        aria-label="關著時的惰性驗證"
      />
    </div>
  )
}
export const UnrestrictedOffInert: Story = {
  name: '不限:關著時完全惰性',
  tags: ['test-only'],
  render: () => <UnrestrictedOffInertProbe />,
}


/* ── 分組與浮層寬度(2026-11-26,產品 canary 回報 C1 / C24)── */
// 權限設定:角色可勾的權限分三類。`groups` 與選項的 `group` 配對(轉給 SelectMenu「分組」);
// 權限名稱比欄位寬,`minWidth` 把浮層下限拉到 320px(只能往上拉,select-menu.spec.md「視覺 vs 語意」)。
const PERMISSION_GROUPS = [
  { key: 'issue', label: '議題' },
  { key: 'project', label: '專案' },
  { key: 'admin', label: '管理' },
]
const PERMISSION_OPTIONS = [
  { value: 'issue.create', label: '建立議題', group: 'issue' },
  { value: 'issue.edit', label: '編輯他人建立的議題', group: 'issue' },
  { value: 'issue.delete', label: '刪除議題', group: 'issue' },
  { value: 'project.board', label: '管理看板與篩選器', group: 'project' },
  { value: 'project.release', label: '建立與發布版本', group: 'project' },
  { value: 'admin.members', label: '邀請與移除專案成員', group: 'admin' },
  { value: 'admin.billing', label: '檢視帳單與用量', group: 'admin' },
]
export const GroupsAndMinWidth: Story = {
  name: '分組與浮層寬度',
  render: () => (
    <div className="w-[200px]">
      <Field>
        <FieldLabel>開發者角色的權限</FieldLabel>
        <LiveCombobox
          options={PERMISSION_OPTIONS}
          groups={PERMISSION_GROUPS}
          minWidth={320}
          searchable
          value={['issue.create', 'issue.edit']}
        />
      </Field>
    </div>
  ),
  // 斷言 groups / minWidth 真的轉到 SelectMenu(C1 / C24):三組標題、組與組之間各一條線、浮層下限 320;搜到只剩一組時沒有線
  //(線由 CommandGroup 自動畫 = item-anatomy.spec.md「Group auto-separation」)。最後關掉清單,畫面回到初始狀態
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument
    const trigger = within(canvasElement).getByRole('combobox')
    await userEvent.click(trigger)
    const listbox = await within(doc.body).findByRole('listbox')
    const groups = () => [...listbox.querySelectorAll<HTMLElement>('[cmdk-group]:not([hidden])')]
    const lines = () => groups().filter((g) => parseFloat(getComputedStyle(g).borderTopWidth) > 0).length
    await waitFor(() => expect(groups().map((g) => g.querySelector('[cmdk-group-heading]')?.textContent)).toEqual(['議題', '專案', '管理']))
    await expect(lines()).toBe(2)
    const surface = listbox.closest<HTMLElement>('[data-radix-popper-content-wrapper]') ?? listbox
    await expect(surface.getBoundingClientRect().width).toBeGreaterThanOrEqual(320)
    await userEvent.type(doc.querySelector<HTMLInputElement>('[cmdk-input]')!, '版本')
    await waitFor(() => expect(groups().length).toBe(1))
    await expect(lines()).toBe(0)
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'))
    trigger.blur()
  },
}


/* ── DataTable 整合 ── */
/* ── 選項前綴:工作項類型方塊 + 狀態色(2026-11-26,workspace F 組 F4-2)── */
// 看板篩選:勾要看的工作項類型與狀態。類型選項前面是類型方塊(`startContent`),狀態選項是圖示 + 語意色(`icon` + `iconClassName`)。
// play 斷言:類型清單每一列都有自訂前綴節點、「已完成」那一列的圖示是 success 色 —— 2026-11-26 前 Combobox 的轉換漏轉 iconClassName。
const workItemTypeOptions = WORK_ITEM_TYPES.map((t) => ({ value: t.value, label: t.label, startContent: workItemTypeBadge(t.value) }))
const workItemStatusOptions = WORK_ITEM_STATUSES.map((s) => ({ value: s.value, label: s.label, icon: s.icon, iconClassName: s.iconClassName }))

export const OptionPrefix: Story = {
  name: '選項前綴:工作項類型',
  parameters: { docs: { description: { story: '看板篩選:勾要看的工作項類型與狀態。類型選項前面是類型方塊(選項的 `startContent`),狀態選項是圖示加語意色(`icon` + `iconClassName`)。' } } },
  render: () => (
    <div className="flex flex-wrap gap-[var(--layout-space-loose)]">
      <Field className="w-72">
        <FieldLabel>類型</FieldLabel>
        <LiveCombobox options={workItemTypeOptions} value={['bug', 'story']} />
      </Field>
      <Field className="w-72">
        <FieldLabel>狀態</FieldLabel>
        <LiveCombobox options={workItemStatusOptions} value={['in_progress']} />
      </Field>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    const probe = canvasElement.ownerDocument.createElement('span')
    probe.className = 'text-success'
    canvasElement.appendChild(probe)
    const successColor = getComputedStyle(probe).color
    probe.remove()
    const [typeTrigger, statusTrigger] = canvas.getAllByRole('combobox')
    await userEvent.click(typeTrigger)
    const typeRows = await body.findAllByRole('option')
    for (const row of typeRows) {
      await expect(row.querySelector('[data-prefix-type="content"]'), `類型選項「${row.textContent}」沒有前綴節點`).not.toBeNull()
    }
    await userEvent.click(typeTrigger)
    await waitFor(() => expect(body.queryAllByRole('option')).toHaveLength(0))
    await userEvent.click(statusTrigger)
    const doneRow = await body.findByRole('option', { name: /已完成/ })
    // MenuItem 的前綴圖示本身就是帶 data-prefix-type="icon" 的 svg(menu-item.tsx)
    const doneIcon = doneRow.querySelector('[data-prefix-type="icon"]')
    await expect(doneIcon, '「已完成」那一列沒有前綴圖示').not.toBeNull()
    await expect(getComputedStyle(doneIcon!).color, '「已完成」那一列的圖示沒有套 iconClassName').toBe(successColor)
    await userEvent.click(statusTrigger)
    await waitFor(() => expect(body.queryAllByRole('option')).toHaveLength(0))
  },
}

export const InDataTable: Story = {
  name: 'DataTable 整合',
  render: () => {
    interface Product {
      name: string
      categories: string[]
      price: number
    }

    const data: Product[] = [
      { name: 'Wireless Headphones', categories: ['electronics', 'lifestyle'], price: 2490 },
      { name: 'Office Chair', categories: ['furniture'], price: 8900 },
      { name: 'Green Tea', categories: ['food'], price: 350 },
      { name: 'USB-C Hub', categories: ['electronics'], price: 1290 },
    ]

    const col = createDataTableColumnHelper<Product>()
    const columns = [
      col.accessor('name', { header: 'Product', meta: { type: 'string', width: 200 } }),
      col.accessor('categories', {
        header: 'Categories',
        meta: { type: 'multiSelect', options: categoryOptions, width: 200 },
      }),
      col.accessor('price', { header: 'Price', meta: { type: 'currency', prefix: '$', width: 100 } }),
    ]

    return (
      <div>
        <p className="text-caption text-fg-muted mb-[var(--layout-space-tight)]">multiSelect 欄位自動用多個 Tag 渲染</p>
        <DataTable columns={columns} data={data} maxHeight="none" />
      </div>
    )
  },
}
