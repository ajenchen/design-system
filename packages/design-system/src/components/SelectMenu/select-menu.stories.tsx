// @story-history: isInputLike trait — SelectMenu(internal,Select/Combobox 觸發)的 error state 由 Select.stories.tsx + Combobox.stories.tsx WithError 覆蓋(SelectMenu 是 internal popover surface,不直接 own input state)。AllSizes 同理 retired(anatomy auto-compile SizeMatrix owns)per F migration 2026-05-15。
import type { Meta, StoryObj } from '@storybook/react-vite'
import React, { useState } from 'react'
import { Select } from '@/design-system/components/Select/select'
import { Combobox } from '@/design-system/components/Combobox/combobox'
import { CATEGORY_OPTIONS as categoryOptions } from '@/design-system/stories-helpers/data/product-catalog'

const meta: Meta = {
  title: 'Design System/Internal/SelectMenu/展示',
  tags: ['!dev'],
  parameters: { layout: 'padded' },
}
export default meta

// ── 單選（Select 觸發）──

const statusOptions = [
  { value: 'in_stock', label: 'In stock' },
  { value: 'low_stock', label: 'Low stock' },
  { value: 'out_of_stock', label: 'Out of stock' },
]

const SingleSelectDemo = () => {
  const [value, setValue] = useState<string>('in_stock')
  return (
    <div className="flex flex-col gap-[var(--layout-space-tight)] max-w-xs">
      <p className="text-caption text-fg-muted">Select 作為觸發點，點擊開啟 SelectMenu</p>
      <Select options={statusOptions} value={value} onChange={setValue} aria-label="狀態(SelectMenu single-select demo)" />
    </div>
  )
}

export const SingleSelect: StoryObj = {
  name: '單選',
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
  const [value, setValue] = useState<string>('')
  return (
    <div className="flex flex-col gap-[var(--layout-space-tight)] max-w-xs">
      <p className="text-caption text-fg-muted">searchable — 觸發點變 input，打字即篩選</p>
      <Select aria-label="國家" options={countries} value={value} onChange={setValue} searchable clearable placeholder="選擇國家…" />
    </div>
  )
}

export const Searchable: StoryObj = {
  name: '搜尋',
  render: () => <SearchableDemo />,
}

const MultiSelectDemo = () => {
  const [value, setValue] = useState<string[]>(['electronics'])
  return (
    <div className="flex flex-col gap-[var(--layout-space-tight)] max-w-sm">
      <p className="text-caption text-fg-muted">Combobox — checkbox 多選，浮層不關閉</p>
      <Combobox options={categoryOptions} value={value} onChange={setValue} aria-label="商品分類(SelectMenu multi-select demo)" />
    </div>
  )
}

export const MultiSelect: StoryObj = {
  name: '多選',
  render: () => <MultiSelectDemo />,
}

// ── 多選 + 搜尋 ──

const MultiSearchDemo = () => {
  const [value, setValue] = useState<string[]>([])
  return (
    <div className="flex flex-col gap-[var(--layout-space-tight)] max-w-sm">
      <p className="text-caption text-fg-muted">searchable — 浮層內搜尋框，關鍵字保留可連續勾選</p>
      <Combobox options={countries} value={value} onChange={setValue} searchable aria-label="國家(SelectMenu multi-select + search demo)" />
    </div>
  )
}

export const MultiSearchable: StoryObj = {
  name: '多選 + 搜尋',
  render: () => <MultiSearchDemo />,
}

// @story-history: 原 Clearable(可清除)retired 2026-07-17(Dim 25 earn-existence)—
//   該 story 實際 render `<Select clearable>`,clearable 是 Select trigger/field state 的 API(spec
//   L45/L53/L160 明定 trigger state 由外層 Select/Combobox own,SelectMenu 本身無此 prop),
//   且 Select.stories.tsx「可清除」已 own 此 canonical。SelectMenu 展示層只保留浮層自身能力
//   (搜尋 / 多選 / creatable / 選項狀態),不重演 wrapper 的 field feature。principles 頁對應 LinkTo 同步移除。
// @story-history: AllSizes retired per F migration 2026-05-15 — anatomy.stories.tsx SizeMatrix auto-compile owns size showcase。
// @story-history: 原 States(edit/readonly/disabled/error 觸發器狀態)retired 2026-06-11 —
//   trigger field state 由 Select.stories.tsx「四模式」owns(SelectMenu 是 internal popover surface,
//   不 own input state,見檔頭 rationale)。本層改示範浮層自己 own 的選項狀態。
// ── 選項狀態(浮層內)──

// 2026-11-29 前是「指派負責人」人名清單(停用 = 休假中的成員);選人一律走 PeoplePicker(select-menu.spec.md:51),
// user 在審核頁問「為何這個範例沒有用人員選單？」→ 範例改成非人員內容;人員選單停用某人另記待辦 BL-059
const deployTargetOptions = [
  { value: 'dev', label: '開發環境', description: '每次合併自動部署,給工程師自測' },
  { value: 'test', label: '測試環境', description: 'QA 跑回歸測試用' },
  { value: 'staging', label: '預備環境', description: '與正式環境同設定,上線前最後驗收' },
  // 停用原因不寫進選項(第二行照樣是說明),方向鍵停到或滑過時出在選項右側(select-menu.spec.md「邊界案例」;BL-003)
  { value: 'production', label: '正式環境', description: '使用者實際連線的環境', disabled: true, disabledReason: '凍結期間不開放部署' },
]

const OptionStatesDemo = () => {
  const [value, setValue] = React.useState<string>('staging')
  return (
    <div className="flex flex-col gap-[var(--layout-space-tight)] max-w-xs">
      <p className="text-caption text-fg-secondary">
        浮層內選項狀態 — 已選中(勾選標記)、disabled(凍結期間正式環境不可選,方向鍵停到或滑過時右側說明原因)、搜尋無結果(輸入不存在的環境名稱)
      </p>
      <Select
        options={deployTargetOptions}
        value={value}
        onChange={setValue}
        searchable
        placeholder="選擇部署環境…"
        aria-label="部署到哪個環境(SelectMenu option-states demo)"
      />
    </div>
  )
}

export const OptionStates: StoryObj = {
  name: '選項狀態',
  render: () => <OptionStatesDemo />,
}
