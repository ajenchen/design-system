// @story-trait-rationale: isInputLike -> OptionStates — 清單沒有自己的驗證錯誤，錯誤由打開它的欄位顯示，見 ../Select/select.stories.tsx「可清除」的必填那一段。這一則示範清單裡的訊息與不能選的原因(2026-12-23)
import type { Meta, StoryObj } from '@storybook/react-vite'
import React, { useState } from 'react'
import { Select } from '@/design-system/components/Select/select'
import { Combobox } from '@/design-system/components/Combobox/combobox'
import { PeoplePicker } from '@/design-system/components/PeoplePicker/people-picker'
import { CATEGORY_OPTIONS as categoryOptions } from '@/design-system/stories-helpers/data/product-catalog'
import { expect, userEvent, within } from 'storybook/test'
import { ChevronDown, Settings, Tag as TagIcon } from 'lucide-react'
import { SelectMenu } from './select-menu'
import { Button } from '@/design-system/components/Button/button'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'

// 2026-12-03 BL-213 起公開(按鈕觸發時直接用):tags 由 '!dev'(內部元件不進側欄)改 'autodocs',同其他公開元件的展示頁
const meta: Meta<typeof SelectMenu> = {
  title: 'Design System/Components/SelectMenu/展示',
  component: SelectMenu,
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: { description: { component: '工具列按鈕打開的清單需要搜尋、勾選後立即生效時，直接用 SelectMenu。表單欄位用 Select、Combobox 或 PeoplePicker。' } },
  },
}
export default meta
type Story = StoryObj<typeof meta>

// ── 按鈕觸發(2026-12-03 BL-213 起直接用)──
// 議題清單工具列的「標籤」篩選:勾了就生效(清單立刻只剩那些標籤的議題)、要搜尋、底部要「管理標籤」→ SelectMenu 型清單
// (popover.spec.md「按鈕彈出的清單:選單、選單型清單、面板」第 2 步第二列)。勾選框染成標籤色(選項 checkboxColor,同時是顏色圖例)。

const issueLabelOptions = [
  { value: 'bug', label: '錯誤', checkboxColor: 'red' as const },
  { value: 'feature', label: '新功能', checkboxColor: 'blue' as const },
  { value: 'improvement', label: '改善', checkboxColor: 'green' as const },
  { value: 'docs', label: '文件', checkboxColor: 'purple' as const },
  { value: 'security', label: '資安', checkboxColor: 'deep-orange' as const },
  { value: 'performance', label: '效能', checkboxColor: 'turquoise' as const },
]

const ButtonTriggerDemo = () => {
  const [value, setValue] = useState<string[]>(['bug', 'security'])
  const [open, setOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  return (
    <div className="flex flex-col gap-[var(--layout-space-tight)] max-w-sm">
      <div className="flex items-center gap-[var(--layout-space-tight)]">
        <SelectMenu
          multiple
          searchable
          aria-label="標籤"
          open={open}
          onOpenChange={setOpen}
          options={issueLabelOptions}
          value={value}
          onValueChange={(next) => { setValue(next as string[]); setNotice(null) }}
          footer={<Button variant="tertiary" size="sm" startIcon={Settings} onClick={() => { setOpen(false); setNotice('已選擇「管理標籤」') }}>管理標籤</Button>}
        >
          <Button variant="tertiary" size="sm" startIcon={TagIcon} endIcon={ChevronDown}>標籤</Button>
        </SelectMenu>
      </div>
      <p role="status" className="text-caption text-fg-secondary">
        {notice ?? (value.length ? `篩選條件：${issueLabelOptions.filter((o) => value.includes(o.value)).map((o) => o.label).join('、')}` : '顯示全部議題')}
      </p>
    </div>
  )
}

export const ButtonTrigger: StoryObj = {
  name: '按鈕觸發',
  parameters: {
    docs: {
      description: {
        story: '勾選標籤，按鈕下方的篩選條件會立即更新。底部的「全選」勾滿後變成「取消全選」，輸入關鍵字時隱藏，「管理標籤」仍可用。',
      },
    },
  },
  render: () => <ButtonTriggerDemo />,
  // 打開清單(底部的全選與「管理標籤」要截得到;M15)
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: '標籤' }))
    await expect(await within(document.body).findByRole('button', { name: '管理標籤' })).toBeInTheDocument()
  },
}

// @story-history: 原 Clearable(可清除)retired 2026-07-17(Dim 25 earn-existence)—
//   該 story 實際 render `<Select clearable>`,clearable 是 Select trigger/field state 的 API(spec
//   L45/L53/L160 明定 trigger state 由外層 Select/Combobox own,SelectMenu 本身無此 prop),
//   且 Select.stories.tsx「可清除」已 own 此 canonical。SelectMenu 展示層只保留浮層自身能力
//   (搜尋 / 多選 / creatable / 選項狀態),不重演 wrapper 的 field feature。principles 頁對應 LinkTo 同步移除。
// @story-history: AllSizes retired per F migration 2026-05-15 — anatomy.stories.tsx SizeMatrix auto-compile owns size showcase。
// @story-history: 原 States(edit/readonly/disabled/error 觸發器狀態)retired 2026-06-11 —
//   trigger field state 由 Field 展示「四種模式怎麼選」示範(SelectMenu 是 internal popover surface,
//   不 own input state,見檔頭 rationale)。本層改示範浮層自己 own 的選項狀態。
// ── 選項狀態(浮層內)──

// 2026-11-29 前是「指派負責人」人名清單(停用 = 休假中的成員);選人一律走 PeoplePicker(select-menu.spec.md「何時用 / 何時不用」),
// user 在審核頁問「為何這個範例沒有用人員選單？」→ 範例改成非人員內容;人員選單停用某人另記待辦 BL-059
const deployTargetOptions = [
  { value: 'dev', label: '開發環境', description: '每次合併自動部署，供工程師自測' },
  { value: 'test', label: '測試環境', description: '供測試人員驗證修正' },
  { value: 'staging', label: '預備環境', description: '比照正式環境設定，供上線前驗收' },
  // 停用原因不寫進選項(第二行照樣是說明),方向鍵停到或滑過時出在選項右側(select-menu.spec.md「邊界案例」;BL-003)
  { value: 'production', label: '正式環境', description: '使用者實際連線的環境', disabled: true, disabledReason: '凍結期間不開放部署' },
]

// 部署設定的四個欄位。部署環境排第一:virtual-cursor-modality-invariant 用第一個欄位量「滑過停用列」。
const releaseOptions = [
  { value: '4.18.0', label: '4.18.0', description: '今天 10:20 建置，尚未部署' },
  { value: '4.17.2', label: '4.17.2', description: '目前在預備環境' },
  { value: '4.17.1', label: '4.17.1', description: '目前在正式環境' },
]

const releaseIssueOptions = [
  { value: '2381', label: '#2381 登入頁在平板上跑版' },
  { value: '2397', label: '#2397 登入後沒有回到原本的頁面' },
  { value: '2402', label: '#2402 匯出的報表缺少小計' },
]

/** 選項在伺服器上:打開或打字時才去拿,`delay` 毫秒後回來(選項載入的指示只在清單裡,select-menu.spec.md「Loading」) */
function useServerOptions<T>(delay: number) {
  const [options, setOptions] = useState<T[]>([])
  const [loading, setLoading] = useState(false)
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const request = (result: T[] | null) => {
    if (timer.current) clearTimeout(timer.current)
    if (!result) { setOptions([]); setLoading(false); return }
    setLoading(true)
    timer.current = setTimeout(() => { setOptions(result); setLoading(false) }, delay)
  }
  return { options, loading, request }
}

// 選項載入失敗:第一次抓失敗、重試後成功,讀者走得完「失敗 → 重試 → 選項回來」
const clientOptions = [{ value: 'aurora', label: '極光貿易' }, { value: 'harbor', label: '海港物流' }, { value: 'maple', label: '楓葉文具' }]
const LoadErrorSelect = () => {
  const clients = useServerOptions<(typeof clientOptions)[number]>(1200)
  const [failed, setFailed] = useState(true)
  return (
    <Select
      options={clients.options}
      optionsLoading={clients.loading}
      optionsError={failed ? { onRetry: () => { setFailed(false); clients.request(clientOptions) } } : null}
      defaultValue={null}
      placeholder="選擇客戶…"
      aria-label="客戶"
    />
  )
}

export const LoadErrorRetry: StoryObj = {
  name: '選項載入失敗',
  render: () => (
    <ExampleStack>
      <ExampleSection title="按「重試」再抓一次" description="打開會看到「選項載入失敗，請重試」。按「重試」，清單不會關，等一下客戶就回來了。只用鍵盤時按 Tab 到「重試」，再按 Enter。">
        <div className="max-w-xs"><LoadErrorSelect /></div>
      </ExampleSection>
    </ExampleStack>
  ),
}

const OptionStatesDemo = () => {
  const [value, setValue] = React.useState<string>('staging')
  const releases = useServerOptions<(typeof releaseOptions)[number]>(2000)
  const issues = useServerOptions<(typeof releaseIssueOptions)[number]>(800)
  return (
    <ExampleStack>
      <ExampleSection title="不能選的選項寫出原因" description="滑過「正式環境」，或用方向鍵移到那一列，右側會說明為什麼不能選。">
        <div className="max-w-xs">
          <Select options={deployTargetOptions} value={value} onChange={setValue} searchable placeholder="選擇部署環境…" aria-label="部署環境" />
        </div>
      </ExampleSection>
      <ExampleSection title="選項還在讀取" description="第一次打開時，清單裡先顯示「載入選項中」。版本回來後，同一份清單直接換成選項。">
        <div className="max-w-xs">
          <Select
            options={releases.options}
            optionsLoading={releases.loading}
            onOpenChange={(open) => { if (open && releases.options.length === 0) releases.request(releaseOptions) }}
            defaultValue={null}
            placeholder="選擇版本…"
            aria-label="部署版本"
          />
        </div>
      </ExampleSection>
      <ExampleSection title="一個選項都沒有" description="還沒有人建立部署範本，打開只有一列「沒有選項」。這句話可以換，選人員時寫的是「沒有人員」。">
        <div className="max-w-xs">
          <Select options={[]} defaultValue={null} placeholder="選擇部署範本…" aria-label="部署範本" />
        </div>
      </ExampleSection>
      <ExampleSection title="要先打字才去找" description="工單太多，打開時先請人「輸入關鍵字搜尋」。輸入「登入」會找到兩張。找不到時才顯示「沒有選項」。">
        <div className="max-w-xs">
          <Select
            options={issues.options}
            optionsLoading={issues.loading}
            onSearchChange={(q) => {
              const keyword = q.trim()
              issues.request(keyword ? releaseIssueOptions.filter((issue) => issue.label.includes(keyword)) : null)
            }}
            filterOption={false}
            searchable
            defaultValue={null}
            placeholder="選擇相關工單…"
            aria-label="相關工單"
          />
        </div>
      </ExampleSection>
    </ExampleStack>
  )
}

export const OptionStates: StoryObj = {
  name: '選項狀態',
  parameters: { docs: { description: { story: '清單裡暫時沒有東西可選時，用一列字說明是哪一種情況。Select、Combobox 和 PeoplePicker 打開的清單都照這樣寫。' } } },
  render: () => <OptionStatesDemo />,
}

// 量測用:menu-message-row-invariant M12。搜尋框在哪、單選或多選各一格,讀者看上面「選項載入失敗」。
const LoadErrorProbe = () => {
  const [retried, setRetried] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState<string | null>(null)
  // 「關聯工單」:打得到工單的字就列出來,關鍵字空白或找不到的字才失敗
  const [query, setQuery] = useState('')
  const found = query ? releaseIssueOptions.filter(({ label }) => label.includes(query)) : []
  const cell = (key: string, field: (state: { optionsError: { onRetry: () => void }; optionsLoading: boolean }) => React.ReactNode) => (
    <div className="max-w-xs" data-probe={key} data-retried={retried[key] ?? 0}>
      {field({ optionsLoading: loading === key, optionsError: { onRetry: () => { setRetried((r) => ({ ...r, [key]: (r[key] ?? 0) + 1 })); setLoading(key) } } })}
    </div>
  )
  return (
    <ExampleStack>
      {cell('plain', (s) => <Select options={[]} defaultValue={null} aria-label="客戶" {...s} />)}
      {cell('select', (s) => <Select options={releaseIssueOptions} searchable filterOption={false} creatable defaultValue={null} aria-label="相關工單" {...s} />)}
      {cell('combobox', (s) => <Combobox options={[]} value={[]} onChange={() => {}} searchable unrestricted aria-label="配送地區" {...s} />)}
      {cell('inline', (s) => <Combobox options={[]} value={[]} onChange={() => {}} searchable searchIn="trigger" aria-label="商品分類" {...s} />)}
      {cell('button', (s) => <SelectMenu options={[]} searchable aria-label="倉庫" {...s}><Button variant="tertiary" size="sm" endIcon={ChevronDown}>倉庫</Button></SelectMenu>)}
      {cell('people', (s) => <PeoplePicker value={null} people={[]} aria-label="指派人員" {...s} />)}
      <div className="max-w-xs" data-probe="kept"><Select options={releaseOptions} defaultValue={null} aria-label="部署版本" optionsError={{ onRetry: () => {} }} /></div>
      <div className="max-w-xs" data-probe="suggested"><Select options={found} suggestions={releaseIssueOptions} searchable filterOption={false} onSearchChange={setQuery} defaultValue={null} aria-label="關聯工單" optionsError={found.length ? undefined : { onRetry: () => {} }} /></div>
      <div className="max-w-xs" data-probe="message"><Select options={[]} defaultValue={null} aria-label="貨架" optionsError={{ onRetry: () => {}, message: '沒有網路連線' }} /></div>
      <div className="max-w-xs" data-probe="empty"><Select options={[]} defaultValue={null} aria-label="部署範本" /></div>
    </ExampleStack>
  )
}
export const LoadError: StoryObj = {
  name: '選項載入失敗的鍵盤與長相(回歸鎖)',
  tags: ['test-only'],
  render: () => <LoadErrorProbe />,
}

// ── 單選（Select 觸發）──

const statusOptions = [
  { value: 'in_stock', label: 'In stock' },
  { value: 'low_stock', label: 'Low stock' },
  { value: 'out_of_stock', label: 'Out of stock' },
]

const SingleSelectDemo = () => {
  const [value, setValue] = useState<string>('in_stock')
  return (
    <ExampleGroup className="max-w-xs">
      <ExampleCaption>庫存狀態</ExampleCaption>
      <Select options={statusOptions} value={value} onChange={setValue} aria-label="庫存狀態" />
    </ExampleGroup>
  )
}

// 量測用:virtual-cursor-modality-invariant 與 visual-assertions.json 都開這一則。讀者看 Select 展示「可清除」。
export const SingleSelect: StoryObj = {
  name: '單選',
  tags: ['test-only'],
  render: () => <SingleSelectDemo />,
}

// ── 單選 + 搜尋 ──

const countries = [
  { value: 'tw', label: '台灣' }, { value: 'jp', label: '日本' },
  { value: 'us', label: '美國' }, { value: 'gb', label: '英國' },
  { value: 'de', label: '德國' }, { value: 'fr', label: '法國' },
  { value: 'kr', label: '韓國' }, { value: 'sg', label: '新加坡' },
  { value: 'au', label: '澳洲' }, { value: 'ca', label: '加拿大' },
]

const SearchableDemo = () => {
  const [value, setValue] = useState<string>('jp')
  return (
    <ExampleGroup className="max-w-xs">
      <ExampleCaption>出貨國家</ExampleCaption>
      <Select aria-label="國家" options={countries} value={value} onChange={setValue} searchable clearable placeholder="選擇國家…" />
    </ExampleGroup>
  )
}

// 量測用:virtual-cursor-modality-invariant 量打字後的反白。讀者看 Select 展示「搜尋」。
export const Searchable: StoryObj = {
  name: '搜尋',
  tags: ['test-only'],
  render: () => <SearchableDemo />,
}

// 量測用:overlay-story-contract-invariant 與 tag-overflow-room-invariant 都開這一則。讀者看 Combobox 展示「搜尋」。
export const MultiSelect: StoryObj<{ searchable: boolean }> = {
  name: '多選',
  tags: ['test-only'],
  args: { searchable: true },
  argTypes: { searchable: { name: '可搜尋', control: 'boolean' } },
  render: ({ searchable }) => {
    const [value, setValue] = useState<string[]>(['electronics'])
    return (
      <ExampleGroup className="max-w-sm">
        <ExampleCaption>商品分類（可複選）</ExampleCaption>
        <Combobox options={categoryOptions} value={value} onChange={setValue} searchable={searchable} aria-label="商品分類" />
      </ExampleGroup>
    )
  },
}

// field-text-left-edge-inventory.json、select-all-footer-inventory.json 固定量測這個案例。
export const MultiSearchable: StoryObj = {
  name: '多選 + 搜尋',
  tags: ['test-only'],
  render: () => {
    const [value, setValue] = useState<string[]>([])
    return (
      <div className="max-w-sm">
        <Combobox options={countries} value={value} onChange={setValue} searchable aria-label="配送地區" />
      </div>
    )
  },
}

// 不能打字的多選清單:空白鍵 = 勾 / 取消反白的那一項,清單留著(同 Enter);焦點在「全選」鈕時空白鍵是按那顆鈕(select-menu.spec.md「A11y 預設」)。
export const SpaceTogglesMultiple: Story = {
  name: '多選清單用空白鍵勾選(回歸鎖)',
  tags: ['test-only'],
  render: () => {
    const [value, setValue] = useState<string[]>([])
    return (
      <div className="w-[320px]" data-testid="picked" data-picked={value.join(',')}>
        <Combobox aria-label="狀態" searchable={false} value={value} onChange={setValue} options={[{ value: 'todo', label: '待處理' }, { value: 'doing', label: '進行中' }, { value: 'done', label: '已完成' }]} />
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const picked = () => canvas.getByTestId('picked').dataset.picked
    await userEvent.click(canvas.getByRole('combobox'))
    await within(document.body).findByRole('option', { name: '進行中' })
    await userEvent.keyboard('{Home}{ArrowDown}[Space]')
    await expect(picked(), '空白鍵勾選反白的那一項').toBe('doing')
    await expect(within(document.body).queryAllByRole('option').length, '清單留著').toBe(3)
    await userEvent.keyboard('[Space]')
    await expect(picked(), '再按一次取消').toBe('')
    const all = within(document.body).getByRole('button', { name: /全選/ })
    all.focus()
    await userEvent.keyboard('[Space]')
    await expect(picked(), '焦點在「全選」時按的是那顆鈕').toBe('todo,doing,done')
  },
}
