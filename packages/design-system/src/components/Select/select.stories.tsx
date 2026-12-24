// @story-trait-rationale: isInputLike -> Clearable — 「必填」那一段沒選時顯示紅框與「請選擇出貨倉庫」，選了就消失。檢查的時機整個欄位家族同一條，在 Field 展示「建立與更新時的表單驗證」操作(2026-12-23)
import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Flag } from 'lucide-react'
import { Select, type SelectOption } from './select'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/design-system/components/Field/field'
import { STORAGE_BINS } from '@/design-system/stories-helpers/data/storage-bins'
import { ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'
import { WORK_ITEM_STATUSES, WORK_ITEM_TYPES, workItemTypeBadge } from '@/design-system/stories-helpers/scene/work-item-type'
import { expect, userEvent, waitFor, within } from 'storybook/test'

const statusOptions: SelectOption[] = [
  { value: 'in_stock', label: 'In stock', tagVariant: 'green' },
  { value: 'low_stock', label: 'Low stock', tagVariant: 'yellow' },
  { value: 'out_of_stock', label: 'Out of stock', tagVariant: 'red' },
]

// 同設計原則頁的商品分類
const categoryOptions: SelectOption[] = [
  { value: 'electronics', label: 'Electronics' },
  { value: 'furniture', label: 'Furniture' },
  { value: 'food', label: 'Food' },
]

const meta: Meta<typeof Select> = {
  title: 'Design System/Components/Select/展示',
  component: Select,
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: '從一份清單選一個值。選項多，或名稱是編號時開搜尋。要保留多個值時用 Combobox。' } },
  },
}

export default meta
type Story = StoryObj<typeof Select>

function SelectErrorExample() {
  const [value, setValue] = React.useState('')
  return (
    <Field required invalid={!value} className="max-w-xs">
      <FieldLabel>出貨倉庫</FieldLabel>
      <Select
        options={[
          { value: 'taipei', label: '台北倉' },
          { value: 'taichung', label: '台中倉' },
          { value: 'kaohsiung', label: '高雄倉' },
        ]}
        value={value}
        onChange={setValue}
        placeholder="選擇出貨倉庫"
        aria-label="出貨倉庫"
      />
      {!value && <FieldError>請選擇出貨倉庫</FieldError>}
    </Field>
  )
}

/* ── 可清除(可以留空的欄位才給清除鈕;必填的沒選就標出錯誤)── */
export const Clearable: Story = {
  name: '可清除',
  parameters: { docs: { description: { story: '可以留空的欄位才給清除鈕。按右側的 × 會回到「選擇狀態」，清單開著也一起收起；多選欄位清空後清單留著，可以接著選。必填的欄位不給清除。還沒選就離開會標出錯誤，像下面的出貨倉庫，選了就消失。' } } },
  render: () => {
    const [value, setValue] = React.useState<string>('in_stock')
    return (
      <ExampleStack className="max-w-xs">
        <ExampleSection title="可以留空">
          <Select aria-label="庫存狀態"
            options={statusOptions}
            value={value}
            onChange={setValue}
            clearable
            placeholder="選擇狀態"
          />
        </ExampleSection>
        <ExampleSection title="必填">
          <SelectErrorExample />
        </ExampleSection>
      </ExampleStack>
    )
  },
}

/* ── 四模式 ── */
// 量測用:readonly-focus-pointer、row-suffix-first-line、virtual-cursor-modality、field-open-border、select-tab-leave 與 visual-assertions.json 都開這一則。讀者看 Field 展示「四種模式怎麼選」。
export const Modes: Story = {
  name: '四模式',
  tags: ['test-only'],
  render: () => {
    const [value, setValue] = React.useState('in_stock')
    return (
      <ExampleStack className="max-w-xs">
        <ExampleSection title="edit">
          <Select options={statusOptions} value={value} onChange={setValue} aria-label="庫存狀態(編輯)" />
        </ExampleSection>
        <ExampleSection title="view">
          <Select mode="view" options={statusOptions} value={value} aria-label="庫存狀態(純展示)" />
        </ExampleSection>
        <ExampleSection title="readonly">
          <Select mode="readonly" options={statusOptions} value={value} aria-label="庫存狀態(唯讀)" />
        </ExampleSection>
        <ExampleSection title="disabled">
          <Select mode="disabled" options={statusOptions} value={value} aria-label="庫存狀態(停用)" />
        </ExampleSection>
        <ExampleSection title="readonly(空值)">
          <Select mode="readonly" options={statusOptions} value={null} aria-label="庫存狀態(唯讀,尚未填寫)" />
        </ExampleSection>
      </ExampleStack>
    )
  },
}

// 量測用:field-open-border-invariant 量出錯時打開清單的框色。讀者看上面「可清除」的必填那一段。
export const WithError: Story = {
  name: '驗證錯誤',
  tags: ['test-only'],
  render: () => <SelectErrorExample />,
}

/* ── 寬度:撐滿 / 貼合內容 / 固定(選法:Field/field-controls.spec.md「寬度軸」)── */
export const HugWidth: Story = {
  name: '寬度貼合內容',
  parameters: { docs: { description: { story: '標題旁的一格貼合內容，改選 Out of stock 只有它跟著變寬，打開的清單仍有最小寬度。篩選列給固定寬度，各格才一樣寬。表單直欄與表格格子撐滿容器，左右才對得齊，這也是預設。' } } },
  render: () => {
    const [view, setView] = React.useState('in_stock')
    const [filter, setFilter] = React.useState({ status: 'low_stock', category: 'electronics' })
    const [form, setForm] = React.useState({ status: 'in_stock', category: 'furniture' })
    return (
      <ExampleStack className="max-w-md">{/* width-container-allow: 有說明文字的範例排版欄 —— 用 ExampleStack 疊標題旁、篩選列、表單三段範例,欄寬是文件排版,不是表單的最大寬 */}
        <ExampleSection title="標題旁，貼合內容">
          <div className="flex items-center justify-between gap-[var(--layout-space-tight)]">
            <h4 className="text-body-lg font-medium text-foreground">商品清單</h4>
            <Select width="hug" size="sm" options={statusOptions} value={view} onChange={setView} aria-label="顯示的庫存狀態" />
          </div>
        </ExampleSection>
        <ExampleSection title="篩選列，固定寬度">
          <div className="flex flex-wrap gap-[var(--layout-space-tight)]">
            <Select width={160} size="sm" options={statusOptions} value={filter.status} onChange={(status) => setFilter((f) => ({ ...f, status }))} aria-label="篩選庫存狀態" />
            <Select width={160} size="sm" options={categoryOptions} value={filter.category} onChange={(category) => setFilter((f) => ({ ...f, category }))} aria-label="篩選商品分類" />
          </div>
        </ExampleSection>
        <ExampleSection title="表單，撐滿容器">
          <FieldGroup>
            <Field>
              <FieldLabel>商品分類</FieldLabel>
              <Select options={categoryOptions} value={form.category} onChange={(category) => setForm((f) => ({ ...f, category }))} />
            </Field>
            <Field>
              <FieldLabel>庫存狀態</FieldLabel>
              <Select options={statusOptions} value={form.status} onChange={(status) => setForm((f) => ({ ...f, status }))} />
            </Field>
          </FieldGroup>
        </ExampleSection>
      </ExampleStack>
    )
  },
}

/* ── 搜尋 ── */
const countryOptions = [
  { value: 'tw', label: '台灣' }, { value: 'jp', label: '日本' },
  { value: 'us', label: '美國' }, { value: 'gb', label: '英國' },
  { value: 'de', label: '德國' }, { value: 'fr', label: '法國' },
  { value: 'kr', label: '韓國' }, { value: 'sg', label: '新加坡' },
  { value: 'au', label: '澳洲' }, { value: 'ca', label: '加拿大' },
]
// 選項上看不到、但使用者會拿來找的字:英文名(國碼就是選項的 value)
const COUNTRY_ENGLISH_NAMES: Record<string, string> = {
  tw: 'Taiwan', jp: 'Japan', us: 'United States', gb: 'United Kingdom', de: 'Germany', fr: 'France', kr: 'South Korea', sg: 'Singapore', au: 'Australia', ca: 'Canada',
}
export const Searchable: Story = {
  name: '搜尋',
  parameters: { docs: { description: { story: '直接在欄位裡打字找。在「國家」輸入「國」縮小清單，選一個國家後清單收起，打的字也清掉。輸入沒有的名稱，清單只剩一列「沒有選項」。出貨單常從國外訂單抄國名，所以「收件國家」多比英文名和國碼，輸入「Japan」或「jp」也找得到日本。多選時搜尋框可以放在選單或欄位裡，兩種的差別見 Combobox。' } } },
  render: () => {
    const [value, setValue] = React.useState<string>('')
    const [shipTo, setShipTo] = React.useState<string>('')
    return (
      <ExampleStack className="max-w-xs">
        <ExampleSection title="比選項上的字">
          <Select aria-label="國家" options={countryOptions} value={value} onChange={setValue} searchable clearable placeholder="選擇國家…" />
        </ExampleSection>
        <ExampleSection title="也比英文名和國碼">
          <Select
            aria-label="收件國家"
            options={countryOptions}
            value={shipTo}
            onChange={setShipTo}
            searchable
            clearable
            placeholder="選擇收件國家…"
            filterOption={(option, search) =>
              option.label.includes(search) ||
              option.value === search.toLowerCase() ||
              COUNTRY_ENGLISH_NAMES[option.value].toLowerCase().startsWith(search.toLowerCase())
            }
          />
        </ExampleSection>
      </ExampleStack>
    )
  },
}

/* ── 上千個選項(virtualScroll,BL-505)── */
export const ThousandsOfOptions: Story = {
  name: '上千個選項',
  parameters: { docs: { description: { story: '3000 個貨位只畫看得到的那幾列，打開和打字都不會卡。清單這麼長一定要能搜尋，輸入「冷凍區 07」就只剩那一排。按鈕打開的選單項目上千時，做法相同。' } } },
  render: () => {
    const [value, setValue] = React.useState<string>('常溫-10-05-2')
    return (
      <div className="flex flex-col gap-[var(--layout-space-tight)] max-w-xs">
        <Select aria-label="上架貨位"
          options={STORAGE_BINS}
          value={value}
          onChange={setValue}
          searchable
          virtualScroll
          placeholder="選擇貨位…"
        />
      </div>
    )
  },
}

/* ── Creatable(搜尋 + 建立新選項）── */
export const Creatable: Story = {
  name: '建立新選項',
  parameters: { docs: { description: { story: '輸入「Research」，再選清單底部的新增列。新標籤會加入選項並成為目前的值，清單隨即收起。' } } },
  render: () => {
    const [labels, setLabels] = React.useState([
      { value: 'bug', label: 'Bug' },
      { value: 'feature', label: 'Feature' },
      { value: 'design', label: 'Design' },
      { value: 'docs', label: 'Docs' },
    ])
    const [value, setValue] = React.useState<string>('')
    return (
      <div className="flex flex-col gap-[var(--layout-space-tight)] max-w-xs">
        <Select aria-label="標籤"
          options={labels}
          value={value}
          onChange={setValue}
          searchable
          creatable
          onCreate={(q) => {
            const newLabel = { value: q.toLowerCase().replace(/\s+/g, '-'), label: q }
            setLabels((prev) => [...prev, newLabel])
            setValue(newLabel.value)
          }}
          placeholder="選擇或建立標籤…"
        />
      </div>
    )
  },
}

/* ── 載入中 / 沒有選項(開啟態快照:defaultOpen 讓瀏覽器閘不用點擊就看得到)── */
// 金流平台付款設定「結算幣別」:幣別清單由後端依帳戶地區回傳
const currencyOptions = [
  { value: 'twd', label: 'TWD 新台幣' },
  { value: 'usd', label: 'USD 美元' },
  { value: 'jpy', label: 'JPY 日圓' },
  { value: 'eur', label: 'EUR 歐元' },
  { value: 'gbp', label: 'GBP 英鎊' },
]

// 量測用:menu-message-row-invariant 量「載入選項中」那一列。讀者看 SelectMenu 展示「選項狀態」。
export const LoadingFirstOpen: Story = {
  name: '首次開啟時載入選項',
  tags: ['test-only'],
  render: () => (
    <div className="max-w-xs">
      <Select options={[]} defaultValue={null} searchable optionsLoading defaultOpen placeholder="選擇結算幣別…" aria-label="結算幣別(首次載入)" />
    </div>
  ),
}

// 只供量測(menu-message-row 量儲存中的欄位)。讀者看設計規格「元件檢閱器」的 Loading
export const ValueLoading: Story = {
  name: '儲存選取結果',
  tags: ['test-only'],
  render: () => (
    <div className="max-w-xs">
      <Select options={currencyOptions} defaultValue="jpy" loading placeholder="選擇結算幣別…" aria-label="結算幣別(儲存中)" />
    </div>
  ),
}

// 量測用:menu-message-row-invariant 量「沒有選項」那一列。讀者看 SelectMenu 展示「選項狀態」。
export const NoOptions: Story = {
  name: '沒有選項',
  tags: ['test-only'],
  render: () => (
    <div className="max-w-xs">
      <Select options={[]} defaultValue={null} defaultOpen placeholder="選擇 Sprint" aria-label="Sprint(沒有選項)" />
    </div>
  ),
}

export const GroupedSearch: Story = {
  name: '搜尋分組選項',
  parameters: { docs: { description: { story: '輸入 JPY，只留下亞洲組。清空搜尋後，亞洲和歐美兩組之間的分隔線會重新出現。' } } },
  render: () => (
    <div className="max-w-xs">
      <Select
        options={[
          { value: 'twd', label: 'TWD 新台幣', group: 'asia' },
          { value: 'jpy', label: 'JPY 日圓', group: 'asia' },
          { value: 'krw', label: 'KRW 韓元', group: 'asia' },
          { value: 'usd', label: 'USD 美元', group: 'west' },
          { value: 'eur', label: 'EUR 歐元', group: 'west' },
          { value: 'gbp', label: 'GBP 英鎊', group: 'west' },
        ]}
        groups={[{ key: 'asia', label: '亞洲' }, { key: 'west', label: '歐美' }]}
        defaultValue="twd"
        searchable
        defaultOpen
        placeholder="選擇結算幣別…"
        aria-label="結算幣別(分組)"
      />
    </div>
  ),
}

/** 遠端搜尋(文件工具的「移動到」):頁面在後端、關鍵字空先給「建議」(最近瀏覽);每打一個字向後端要一次,抓資料中舊清單不留、只剩載入列。 */
function RemoteSearchDemo() {
  const pages = [
    { value: 'roadmap', label: '產品路線圖', keywords: 'roadmap' },
    { value: 'okr', label: '2026 Q4 OKR', keywords: 'okr goals' },
    { value: 'onboarding', label: '新人入職手冊', keywords: 'onboarding' },
    { value: 'ds', label: '設計系統元件', keywords: 'design system' },
    { value: 'meetings', label: '會議記錄', keywords: 'meeting notes' },
  ]
  const recentPages = pages.slice(0, 3)
  const [options, setOptions] = React.useState<typeof pages>([])
  const [optionsLoading, setOptionsLoading] = React.useState(false)
  const [value, setValue] = React.useState<string | null>(null)
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const onSearchChange = (q: string) => {
    if (timer.current) clearTimeout(timer.current)
    const needle = q.trim().toLowerCase()
    // 關鍵字清空:回到建議群組,不用問後端
    if (!needle) { setOptions([]); setOptionsLoading(false); return }
    setOptionsLoading(true)
    timer.current = setTimeout(() => {
      setOptions(pages.filter((p) => `${p.label} ${p.keywords}`.toLowerCase().includes(needle)))
      setOptionsLoading(false)
    }, 800)
  }
  return (
    <div className="max-w-xs">
      <Select
        options={options}
        suggestions={recentPages}
        value={value}
        onChange={setValue}
        searchable
        filterOption={false}
        optionsLoading={optionsLoading}
        onSearchChange={onSearchChange}
        placeholder="移動到…"
        aria-label="移動到(遠端搜尋)"
      />
    </div>
  )
}

export const RemoteSearch: Story = {
  name: '從伺服器搜尋',
  parameters: { docs: { description: { story: '選項在伺服器上時分三步。還沒打字，先給最近瀏覽的三頁當建議。輸入 meeting，舊清單收掉，只留載入提示。結果回來才列出「會議記錄」。清空關鍵字就回到建議，多選與選人員的欄位也照這三步。' } } },
  render: () => <RemoteSearchDemo />,
}

/* ── 選項前綴:工作項類型方塊 + 狀態色(2026-11-26,workspace F 組 F4-2)── */
// 建立工作項時選類型與狀態:類型選項前面是類型方塊(`startContent`,LucideIcon 表達不了的彩底 + glyph),
// 狀態選項是圖示 + 語意色(`icon` + `iconClassName`)。欄位上的已選值前綴跟著選中項畫(select.spec.md 圖示對照表)。
// play 斷言:類型清單每一列都有自訂前綴節點、已完成那一列與欄位上的圖示都是 success 色 —— 轉發一斷就紅,並點名是哪一列。
const workItemTypeOptions: SelectOption[] = WORK_ITEM_TYPES.map((t) => ({ value: t.value, label: t.label, description: t.description, startContent: workItemTypeBadge(t.value) }))
const workItemStatusOptions: SelectOption[] = WORK_ITEM_STATUSES.map((s) => ({ value: s.value, label: s.label, icon: s.icon, iconClassName: s.iconClassName }))

export const OptionPrefix: Story = {
  name: '選項前綴:工作項類型',
  parameters: { docs: { description: { story: '光看名稱不夠快時，在選項前面加圖示或顏色。類型用彩色方塊，狀態用圖示加顏色，選好以後欄位裡的值也帶著同一個。多選欄位的已選標籤只有文字、不帶前綴。選人員時用 PeoplePicker，頭像會留在欄位上。' } } },
  render: () => {
    const [type, setType] = React.useState('bug')
    const [status, setStatus] = React.useState('done')
    return (
      <div className="flex flex-wrap gap-[var(--layout-space-loose)]">
        <Field className="w-56">
          <FieldLabel>類型</FieldLabel>
          <Select options={workItemTypeOptions} value={type} onChange={setType} />
        </Field>
        <Field className="w-56">
          <FieldLabel>狀態</FieldLabel>
          <Select options={workItemStatusOptions} value={status} onChange={setStatus} />
        </Field>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    const successColor = (() => {
      const probe = canvasElement.ownerDocument.createElement('span')
      probe.className = 'text-success'
      canvasElement.appendChild(probe)
      const c = getComputedStyle(probe).color
      probe.remove()
      return c
    })()
    // 欄位上的已選值:類型 = 方塊(startContent)、狀態 = 已完成的圖示是 success 色
    const [typeTrigger, statusTrigger] = canvas.getAllByRole('combobox')
    await expect(typeTrigger.querySelector('[aria-hidden].size-4')).not.toBeNull()
    await expect(getComputedStyle(statusTrigger.querySelector('svg')!).color).toBe(successColor)
    // 類型清單:每一列都有自訂前綴節點
    await userEvent.click(typeTrigger)
    const typeRows = await body.findAllByRole('option')
    for (const row of typeRows) {
      await expect(row.querySelector('[data-prefix-type="content"]'), `類型選項「${row.textContent}」沒有前綴節點`).not.toBeNull()
    }
    await userEvent.click(typeTrigger)
    await waitFor(() => expect(body.queryAllByRole('option')).toHaveLength(0))
    // 狀態清單:已完成那一列的圖示是 success 色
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

// 回歸鎖的夾具(play 斷言),不是給讀者看的範例(story-rules「Technical probe visibility」):已選值前綴在每個 mode 都畫(workspace H33,2026-11-27)。
// field-controls.spec.md 共享 contract (a)「同一 value identity 不可因 mode 改變而丟失 renderer 資訊」+ select.spec.md 圖示對照表「Value icon」:
// 狀態(icon + iconClassName)與類型(startContent)× 編輯 / 檢視 / 檢視含下拉箭頭(表格格 opt-in)/ 唯讀 / 停用;起始圖示有傳時只畫起始圖示(不疊兩個)。
// 修前只有編輯態畫,檢視 / 唯讀 / 停用只剩文字 —— 拿掉 ReadonlyDisplay 的前綴就紅,並點名是哪一格。
const PREFIX_MODE_CELLS = [
  { key: 'edit', title: '編輯', mode: 'edit' as const, showDisplayEndIcon: undefined },
  { key: 'view', title: '檢視', mode: 'view' as const, showDisplayEndIcon: undefined },
  { key: 'view-cell', title: '檢視(表格格)', mode: 'view' as const, showDisplayEndIcon: true },
  { key: 'readonly', title: '唯讀', mode: 'readonly' as const, showDisplayEndIcon: undefined },
  { key: 'disabled', title: '停用', mode: 'disabled' as const, showDisplayEndIcon: undefined },
]

export const OptionPrefixAcrossModes: Story = {
  name: '選項前綴:各模式都畫(回歸鎖)',
  tags: ['test-only'],
  render: () => (
    <div className="grid grid-cols-2 gap-[var(--layout-space-loose)] max-w-xl">
      {PREFIX_MODE_CELLS.map((cell) => (
        <React.Fragment key={cell.key}>
          <div data-prefix-probe={`status-${cell.key}`}>
            <Field mode={cell.mode}>
              <FieldLabel>狀態({cell.title})</FieldLabel>
              <Select options={workItemStatusOptions} value="done" showDisplayEndIcon={cell.showDisplayEndIcon} />
            </Field>
          </div>
          <div data-prefix-probe={`type-${cell.key}`}>
            <Field mode={cell.mode}>
              <FieldLabel>類型({cell.title})</FieldLabel>
              <Select options={workItemTypeOptions} value="bug" showDisplayEndIcon={cell.showDisplayEndIcon} />
            </Field>
          </div>
        </React.Fragment>
      ))}
      <div data-prefix-probe="start-icon-readonly">
        <Field mode="readonly">
          <FieldLabel>優先處理的狀態</FieldLabel>
          <Select options={workItemStatusOptions} value="done" startIcon={Flag} />
        </Field>
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const colorOf = (cls: string) => {
      const probe = canvasElement.ownerDocument.createElement('span')
      probe.className = cls
      canvasElement.appendChild(probe)
      const c = getComputedStyle(probe).color
      probe.remove()
      return c
    }
    const success = colorOf('text-success')
    const disabled = colorOf('text-fg-disabled')
    const muted = colorOf('text-fg-muted')
    const cellOf = (key: string) => {
      const el = canvasElement.querySelector(`[data-prefix-probe="${key}"]`)
      if (!el) throw new Error(`找不到量測格 ${key}`)
      return el
    }
    // 前綴圖示 = 欄位裡不是下拉箭頭的 svg(lucide 的 class 帶圖示名)
    const prefixIcons = (el: Element) => [...el.querySelectorAll('svg')].filter((svg) => !svg.classList.contains('lucide-chevron-down'))
    for (const cell of PREFIX_MODE_CELLS) {
      const status = prefixIcons(cellOf(`status-${cell.key}`))
      await expect(status, `狀態(${cell.title}):已選值「已完成」沒有畫選項圖示`).toHaveLength(1)
      await expect(getComputedStyle(status[0]).color, `狀態(${cell.title}):選項圖示顏色不對(唯讀 / 檢視 = 選項的 iconClassName,停用 = fg-disabled)`).toBe(cell.mode === 'disabled' ? disabled : success)
      await expect(cellOf(`type-${cell.key}`).querySelector('[aria-hidden].size-4'), `類型(${cell.title}):已選值「錯誤」沒有畫選項的前綴方塊`).not.toBeNull()
    }
    const startIconOnly = prefixIcons(cellOf('start-icon-readonly'))
    await expect(startIconOnly, '起始圖示有傳時只畫起始圖示,不再疊選項圖示').toHaveLength(1)
    await expect(getComputedStyle(startIconOnly[0]).color, '唯讀的起始圖示是 fg-muted').toBe(muted)
  },
}

// field-text-left-edge-inventory.json 固定量測這個案例。
export const SizeAlignment: Story = {
  name: '比較欄位和選單的尺寸',
  tags: ['test-only'],
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      {(['sm', 'md', 'lg'] as const).map(size => (
        <Select key={size} aria-label={`庫存狀態（${size}）`} size={size} options={statusOptions} defaultValue="in_stock" className="max-w-xs" />
      ))}
    </div>
  ),
}
