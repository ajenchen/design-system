// @anatomy-rationale:
//   ColorMatrix represented as ModeMatrix — SelectMenu 是 Internal composite
//     primitive(Popover + Command + MenuItem),本身無色彩變體——容器色彩
//     固定(surface-raised + border + elevation-200 + divider),items 色彩由
//     消費的 MenuItem 決定(見 menu-item.anatomy「State 色彩對照」)。實際決策
//     面向是 4 個功能 flag 的組合(multiple / searchable / creatable / groups)
//     × consumer 場景,由 ModeMatrix(3.)6 種模式對照涵蓋。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState, type ComponentProps } from 'react'
import { Mail, MessageSquare, Smartphone } from 'lucide-react'
import { SelectMenu, type SelectMenuOption, type SelectMenuGroupConfig } from './select-menu'
import { Button } from '@/design-system/components/Button/button'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { CheckboxGroup } from '@/design-system/components/Checkbox/checkbox-group'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { H3, Desc, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'
import { demoPersonPhoto } from '@/design-system/stories-helpers/scene/person-card'

const meta: Meta = {
  title: 'Design System/Components/SelectMenu/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// 規格頁 / 原則頁 / 展示頁的樣本也要能操作(F-S2「畫面上看得到的按鈕都要能動」):受控元件自帶一份 state,改值會真的改
function LiveSelectMenu({ value: initial, ...rest }: ComponentProps<typeof SelectMenu>) {
  const [value, setValue] = useState(initial)
  return <SelectMenu {...rest} value={value} onValueChange={setValue} />
}


type SizeKey = 'sm' | 'md' | 'lg'
const SIZES: SizeKey[] = ['sm', 'md', 'lg']

/* ═══════════════════════════════════════════════════════════════════════════
   Shared options
   ═══════════════════════════════════════════════════════════════════════════ */

const statusOptions: SelectMenuOption[] = [
  { value: 'todo', label: 'To do', description: '尚未開始' },
  { value: 'in_progress', label: 'In progress', description: '進行中' },
  { value: 'in_review', label: 'In review', description: '等待 reviewer' },
  { value: 'done', label: 'Done' },
]

const reviewerOptions: SelectMenuOption[] = [
  { value: 'alice', label: 'Ada Chen', avatar: { src: demoPersonPhoto('Ada Chen', 48), alt: 'Ada Chen', color: 'indigo' }, description: 'Frontend' },
  { value: 'bob', label: '張美真', avatar: { src: demoPersonPhoto('張美真', 48), alt: '張美真', color: 'magenta' }, description: 'Platform' },
  { value: 'carol', label: '林伯彥', avatar: { src: demoPersonPhoto('林伯彥', 48), alt: '林伯彥', color: 'green' }, description: 'Infra' },
  { value: 'dave', label: '黃怡君', avatar: { src: demoPersonPhoto('黃怡君', 48), alt: '黃怡君', color: 'turquoise' }, description: 'QA' },
]

const labelOptions: SelectMenuOption[] = [
  { value: 'bug', label: 'bug', group: 'type' },
  { value: 'feature', label: 'feature', group: 'type' },
  { value: 'chore', label: 'chore', group: 'type' },
  { value: 'p0', label: 'P0', group: 'priority' },
  { value: 'p1', label: 'P1', group: 'priority' },
  { value: 'p2', label: 'P2', group: 'priority' },
]

const labelGroups: SelectMenuGroupConfig[] = [
  { key: 'type', label: '類型' },
  { key: 'priority', label: '優先度' },
]

/* ═══════════════════════════════════════════════════════════════════════════
   1. Overview
   ═══════════════════════════════════════════════════════════════════════════ */

export const Overview: Story = {
  name: '元件總覽',
  render: () => {
    const [value, setValue] = useState<string>('in_progress')
    return (
      <div className="flex flex-col gap-10">
        <div>
          <H3>Anatomy</H3>
          <Desc>
            SelectMenu 是 Popover + Command + MenuItem 組成的完整下拉選單 primitive。由 Select / Combobox /
            PeoplePicker 消費,App 不直接使用。結構:Popover(浮動)→ Command(搜尋 + 鍵盤導覽)→ CommandList →
            CommandGroup → MenuItem(item 佈局)。
          </Desc>
          <div className="flex items-start gap-4">
            <SelectMenu
              options={statusOptions}
              value={value}
              onValueChange={(v) => setValue(v as string)}
            >
              <Button variant="tertiary">
                {statusOptions.find((o) => o.value === value)?.label ?? '選擇狀態'}
              </Button>
            </SelectMenu>
            <span className="text-caption text-fg-muted">點擊 Button 觸發 SelectMenu</span>
          </div>
        </div>

        <div>
          <H3>結構層</H3>
          <div className="overflow-x-auto">
            <table className="text-caption border-collapse">
              <thead>
                <tr>
                  <Th>層</Th>
                  <Th>角色</Th>
                  <Th>來源</Th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <Td mono>Popover</Td>
                  <Td>浮動容器、定位、展開 / 關閉</Td>
                  <Td mono>shadcn Popover</Td>
                </tr>
                <tr>
                  <Td mono>Command</Td>
                  <Td>搜尋過濾 + 鍵盤導覽(↑↓ 移動 / Enter 選取)</Td>
                  <Td mono>cmdk</Td>
                </tr>
                <tr>
                  <Td mono>CommandInput</Td>
                  <Td>搜尋列(searchable 模式;DS 單一實作,與 CommandDialog / inline Command 共用,高度 = field-height + 8px;不為選項載入轉圈)</Td>
                  <Td mono>Command</Td>
                </tr>
                <tr>
                  <Td mono>CommandList</Td>
                  <Td>捲動區(自然貼內容;0 筆時只有 CommandEmpty 的一列訊息列,沒有最小高度)</Td>
                  <Td mono>cmdk</Td>
                </tr>
                <tr>
                  <Td mono>CommandGroup + CommandItem</Td>
                  <Td>分組容器 + 單項</Td>
                  <Td mono>cmdk → 包 MenuItem</Td>
                </tr>
                <tr>
                  <Td mono>MenuItem</Td>
                  <Td>item 佈局(icon/avatar + label + description + checkbox/select indicator)</Td>
                  <Td mono>Menu primitive</Td>
                </tr>
                <tr>
                  <Td mono>CommandEmpty / CommandLoading</Td>
                  <Td>「沒有選項」/「載入選項中」/「輸入關鍵字搜尋」訊息列(MenuItem message:非互動、次要色、字級同選項、置中,與一筆結果等高)</Td>
                  <Td mono>Menu primitive</Td>
                </tr>
                <tr>
                  <Td mono>SurfaceFooter</Td>
                  <Td>多選時的全選按鈕(未全選「全選」/ 已全選「取消全選」;左側操作選取、右側留給提交類)</Td>
                  <Td mono>overlay-surface primitive</Td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <H3>Props 速查(核心)</H3>
          <div className="overflow-x-auto">
            <table className="text-caption border-collapse">
              <thead>
                <tr>
                  <Th>Prop</Th>
                  <Th>Type</Th>
                  <Th>Default</Th>
                  <Th>說明</Th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <Td mono>options</Td>
                  <Td mono>SelectMenuOption[]</Td>
                  <Td>—(必填)</Td>
                  <Td>選項清單(value / label / description / icon / avatar / disabled / group)</Td>
                </tr>
                <tr>
                  <Td mono>value</Td>
                  <Td mono>string | string[] | null</Td>
                  <Td mono>undefined</Td>
                  <Td>當前值（單選 string / 多選 string[]）；單 / 多選由 <code>multiple</code> prop 決定，非 value 型別</Td>
                </tr>
                <tr>
                  <Td mono>multiple</Td>
                  <Td mono>boolean</Td>
                  <Td mono>false</Td>
                  <Td>多選模式(選中不關閉,顯示全選 footer)</Td>
                </tr>
                <tr>
                  <Td mono>searchable</Td>
                  <Td mono>boolean</Td>
                  <Td mono>false</Td>
                  <Td>顯示搜尋框(選項 {'>'} 5 時建議開啟)</Td>
                </tr>
                <tr>
                  <Td mono>creatable</Td>
                  <Td mono>boolean</Td>
                  <Td mono>false</Td>
                  <Td>無結果時顯示「直接使用「法務審核」」option(createLabel 可自訂文案)</Td>
                </tr>
                <tr>
                  <Td mono>groups</Td>
                  <Td mono>SelectMenuGroupConfig[]</Td>
                  <Td mono>undefined</Td>
                  <Td>分組 key + label(options 的 group 欄位對應)</Td>
                </tr>
                <tr>
                  <Td mono>size</Td>
                  <Td mono>'sm' | 'md' | 'lg'</Td>
                  <Td mono>'md'</Td>
                  <Td>影響 MenuItem / searchInput 的高度</Td>
                </tr>
                <tr>
                  <Td mono>optionsLoading</Td>
                  <Td mono>boolean</Td>
                  <Td mono>false</Td>
                  <Td>選項清單載入中(2026-09-09 改名自 loading):只在清單沒有任何可顯示選項時渲「載入選項中」訊息列;搜尋列不轉圈;本機過濾舊選項保留、遠端搜尋抓資料中舊選項不顯示</Td>
                </tr>
                <tr>
                  <Td mono>filterOption</Td>
                  <Td mono>boolean</Td>
                  <Td mono>true</Td>
                  <Td>false = 遠端搜尋:不本機過濾、關鍵字空列建議群組、抓資料中清舊清單、沒有全選</Td>
                </tr>
                <tr>
                  <Td mono>suggestions</Td>
                  <Td mono>SelectMenuOption[]</Td>
                  <Td mono>undefined</Td>
                  <Td>遠端搜尋、關鍵字空時的建議清單(部分選項);DS 自動包成標題「建議」的群組(suggestionsLabel 可覆寫)</Td>
                </tr>
                <tr>
                  <Td mono>searchHintText</Td>
                  <Td mono>string</Td>
                  <Td>「輸入關鍵字搜尋」</Td>
                  <Td>遠端搜尋、關鍵字空、沒有建議也沒在載入時的提示列</Td>
                </tr>
                <tr>
                  <Td mono>emptyText</Td>
                  <Td mono>string</Td>
                  <Td>「沒有選項」</Td>
                  <Td>真的沒有任何可選時的訊息列文案(本機過濾無結果 / 打開就沒選項 / 遠端回傳空;consumer 可覆寫)</Td>
                </tr>
                <tr>
                  <Td mono>minWidth</Td>
                  <Td mono>number</Td>
                  <Td>跟隨 trigger（下限 240px）</Td>
                  <Td>浮層最小寬度</Td>
                </tr>
                <tr>
                  <Td mono>align</Td>
                  <Td mono>'start' | 'end'</Td>
                  <Td mono>'start'</Td>
                  <Td>相對 trigger 的對齊方向</Td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    )
  },
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. Inspector
   ═══════════════════════════════════════════════════════════════════════════ */

export const Inspector: Story = {
  name: '元件檢閱器',
  render: () => <SelectMenuInspector />,
}

function SelectMenuInspector() {
  const [size, setSize] = useState<SizeKey>('md')
  const [multiple, setMultiple] = useState(false)
  const [searchable, setSearchable] = useState(true)
  const [creatable, setCreatable] = useState(false)
  const [value, setValue] = useState<string | string[]>('in_progress')
  // creatable 建立的新選項真的加進清單並選取(同 Select 展示「建立新選項」);不再用瀏覽器 alert(原生對話框不是 DS 元件)
  const [inspectOptions, setInspectOptions] = useState<SelectMenuOption[]>(statusOptions)

  // 切換 multiple 時重置 value
  const handleMultipleChange = (m: boolean) => {
    setMultiple(m)
    setValue(m ? [] : 'in_progress')
  }

  return (
    <div className="grid grid-cols-[1fr_320px] gap-8 max-w-5xl">
      <ExampleStack>
        <div>
          <H3>即時預覽</H3>
          <div className="flex items-start gap-4">
            <SelectMenu
              options={inspectOptions}
              value={value}
              onValueChange={setValue}
              multiple={multiple}
              searchable={searchable}
              creatable={creatable}
              size={size}
              onCreate={(v) => {
                setInspectOptions((prev) => [...prev, { value: v, label: v }])
                setValue((prev) => (multiple ? [...(Array.isArray(prev) ? prev : []), v] : v))
              }}
            >
              <Button variant="tertiary" size={size}>
                {multiple
                  ? Array.isArray(value) && value.length > 0
                    ? `已選 ${value.length} 項`
                    : '選擇狀態(多選)'
                  : (inspectOptions.find((o) => o.value === value)?.label ?? '選擇狀態')}
              </Button>
            </SelectMenu>
            <span className="text-caption text-fg-muted">點擊打開</span>
          </div>
        </div>

        <div>
          <H3>浮層結構</H3>
          <div className="border border-divider rounded-md p-4 bg-muted">
            <p className="text-caption text-fg-muted mb-3">
              size={size} · multiple={String(multiple)} · searchable={String(searchable)} · creatable={String(creatable)}
            </p>
            <ul className="text-footnote text-fg-secondary space-y-1 [&_ul]:mt-1 [&_ul]:ml-3 [&_ul]:space-y-1 [&_ul]:border-l [&_ul]:border-divider [&_ul]:pl-3">
              <li>
                <span className="font-medium text-foreground">Popover</span> — bg-surface-raised · elevation-200 · rounded-lg
                <ul>
                  <li>
                    <span className="font-medium text-foreground">Command</span> — cmdk root 容器
                    <ul>
                      {searchable && (
                        <li>
                          <span className="font-medium text-foreground">CommandInput</span> — 搜尋框,min-h = field-height({size}) + 8px,底部 border-b
                        </li>
                      )}
                      <li>
                        <span className="font-medium text-foreground">CommandList</span> — 依內容撐高(0 筆 = 一列訊息列,與 1 筆結果等高)
                        <ul>
                          <li>
                            <span className="font-medium text-foreground">CommandGroup</span> — p-0 py-2
                            <ul>
                              <li>MenuItem — size={size}{multiple ? ' · checkbox' : ''} · label + description</li>
                              <li>MenuItem — 後續選項…</li>
                            </ul>
                          </li>
                        </ul>
                      </li>
                      {multiple && (
                        <li>
                          <span className="font-medium text-foreground">SurfaceFooter</span> — border-t · 全選／取消全選 按鈕
                        </li>
                      )}
                    </ul>
                  </li>
                </ul>
              </li>
            </ul>
            <p className="text-caption text-fg-muted mt-3">
              RowSizeProvider value={size} 傳遞到所有 item slot(MenuItem / ItemIcon / ItemAvatar 自動讀取)
            </p>
          </div>
        </div>
      </ExampleStack>

      <ExampleStack>
        <div>
          <H3>Size</H3>
          {/* 互斥切換消費 SegmentedControl(segmented-control.spec.md「何時用」2–5 個互斥選項);取代手刻 pill:它靜止借 neutral-hover、hover 借 neutral-active(color.spec.md 成對 token 錯配) */}
          <SegmentedControl size="sm" aria-label="Size" value={size} onValueChange={(v) => setSize(v as SizeKey)}>
            {SIZES.map((s) => <SegmentedControlItem key={s} value={s}>{s}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>

        <div>
          <H3>Mode</H3>
          {/* 三個功能開關是同一組選項 → <CheckboxGroup>,列距由 SelectionItem py 給、外層不加 gap(checkbox.spec.md「Canonical 鐵律:零外部 gap」) */}
          <CheckboxGroup aria-label="Mode">
            <Checkbox size="sm" checked={multiple} onCheckedChange={(v) => handleMultipleChange(v === true)} label={<span className="font-mono">multiple</span>} />
            <Checkbox size="sm" checked={searchable} onCheckedChange={(v) => setSearchable(v === true)} label={<span className="font-mono">searchable</span>} />
            <Checkbox size="sm" checked={creatable} onCheckedChange={(v) => setCreatable(v === true)} label={<span className="font-mono">creatable</span>} />
          </CheckboxGroup>
        </div>

        <div>
          <H3>Inspect</H3>
          <table className="text-caption border-collapse w-full">
            <tbody>
              <tr>
                <Td mono>bg</Td>
                <Td mono>--surface-raised</Td>
              </tr>
              <tr>
                <Td mono>border</Td>
                <Td mono>1px --border</Td>
              </tr>
              <tr>
                <Td mono>radius</Td>
                <Td mono>rounded-lg</Td>
              </tr>
              <tr>
                <Td mono>elevation</Td>
                <Td mono>--elevation-200</Td>
              </tr>
              <tr>
                <Td mono>sideOffset</Td>
                <Td mono>8px</Td>
              </tr>
              <tr>
                <Td mono>input border</Td>
                <Td mono>border-b --divider</Td>
              </tr>
              <tr>
                <Td mono>footer border</Td>
                <Td mono>border-t --divider</Td>
              </tr>
            </tbody>
          </table>
        </div>
      </ExampleStack>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. ModeMatrix — 元件特有(取代 ColorMatrix,見 spec「為何無 ColorMatrix」)
   ═══════════════════════════════════════════════════════════════════════════ */

export const ModeMatrix: Story = {
  name: '功能模式對照表',
  render: () => {
    const [single, setSingle] = useState<string>('todo')
    const [multi, setMulti] = useState<string[]>(['bug'])
    const [search, setSearch] = useState<string>('')
    const [multiSearch, setMultiSearch] = useState<string[]>([])
    const [grouped, setGrouped] = useState<string[]>(['bug', 'p0'])
    const [creatable, setCreatable] = useState<string[]>([])
    const [createdOptions, setCreatedOptions] = useState<string[]>([])

    return (
      <div className="flex flex-col gap-10">
        <div>
          <H3>功能組合矩陣</H3>
          <Desc>
            SelectMenu 的核心決策面向不是色彩,而是四個功能 flag 的組合:
            <code className="font-mono text-footnote mx-1">multiple</code> /
            <code className="font-mono text-footnote mx-1">searchable</code> /
            <code className="font-mono text-footnote mx-1">creatable</code> /
            <code className="font-mono text-footnote mx-1">groups</code>。每個組合對應不同 consumer 場景。
          </Desc>
          <div className="overflow-x-auto">
            <table className="text-caption border-collapse">
              <thead>
                <tr>
                  <Th>模式</Th>
                  <Th>multiple</Th>
                  <Th>searchable</Th>
                  <Th>creatable</Th>
                  <Th>groups</Th>
                  <Th>典型 consumer</Th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <Td>Simple single select</Td>
                  <Td mono>false</Td>
                  <Td mono>false</Td>
                  <Td mono>false</Td>
                  <Td mono>—</Td>
                  <Td>Select(小清單固定選項,如 status)</Td>
                </tr>
                <tr>
                  <Td>Searchable single select</Td>
                  <Td mono>false</Td>
                  <Td mono>true</Td>
                  <Td mono>false</Td>
                  <Td mono>—</Td>
                  <Td>Country picker / assignee 單選</Td>
                </tr>
                <tr>
                  <Td>Multi with select-all</Td>
                  <Td mono>true</Td>
                  <Td mono>false</Td>
                  <Td mono>false</Td>
                  <Td mono>—</Td>
                  <Td>Combobox(類別多選)</Td>
                </tr>
                <tr>
                  <Td>Searchable multi</Td>
                  <Td mono>true</Td>
                  <Td mono>true</Td>
                  <Td mono>false</Td>
                  <Td mono>—</Td>
                  <Td>PeoplePicker(reviewer 多選)</Td>
                </tr>
                <tr>
                  <Td>Creatable multi</Td>
                  <Td mono>true</Td>
                  <Td mono>true</Td>
                  <Td mono>true</Td>
                  <Td mono>—</Td>
                  <Td>Tag input / 允許邀請外部成員</Td>
                </tr>
                <tr>
                  <Td>Grouped multi</Td>
                  <Td mono>true</Td>
                  <Td mono>true</Td>
                  <Td mono>false</Td>
                  <Td mono>✓</Td>
                  <Td>Issue labels(type / priority 分組)</Td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <H3>六種模式實例</H3>
          <div className="grid grid-cols-2 gap-x-6 gap-y-4 max-w-4xl">
            <div className="flex flex-col gap-2">
              <span className="text-footnote text-fg-muted font-mono">Simple single</span>
              <SelectMenu options={statusOptions} value={single} onValueChange={(v) => setSingle(v as string)}>
                <Button className="self-start" variant="tertiary" size="md">
                  {statusOptions.find((o) => o.value === single)?.label}
                </Button>
              </SelectMenu>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-footnote text-fg-muted font-mono">Searchable single</span>
              <SelectMenu
                options={reviewerOptions}
                value={search}
                onValueChange={(v) => setSearch(v as string)}
                searchable
              >
                <Button className="self-start" variant="tertiary" size="md">
                  {search ? reviewerOptions.find((o) => o.value === search)?.label : '選擇 reviewer'}
                </Button>
              </SelectMenu>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-footnote text-fg-muted font-mono">Multi + select-all</span>
              <SelectMenu
                options={labelOptions.filter((o) => o.group === 'type')}
                value={multi}
                onValueChange={(v) => setMulti(v as string[])}
                multiple
              >
                <Button className="self-start" variant="tertiary" size="md">
                  已選 {multi.length} 項
                </Button>
              </SelectMenu>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-footnote text-fg-muted font-mono">Searchable multi</span>
              <SelectMenu
                options={reviewerOptions}
                value={multiSearch}
                onValueChange={(v) => setMultiSearch(v as string[])}
                multiple
                searchable
              >
                <Button className="self-start" variant="tertiary" size="md">
                  Reviewer {multiSearch.length > 0 ? `(${multiSearch.length})` : ''}
                </Button>
              </SelectMenu>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-footnote text-fg-muted font-mono">Creatable multi</span>
              <SelectMenu
                options={[
                  { value: 'bug', label: 'bug' },
                  { value: 'feature', label: 'feature' },
                  ...createdOptions.map((v) => ({ value: v, label: v })),
                ]}
                value={creatable}
                onValueChange={(v) => setCreatable(v as string[])}
                multiple
                searchable
                creatable
                onCreate={(v) => {
                  setCreatedOptions((prev) => [...prev, v])
                  setCreatable((prev) => [...prev, v])
                }}
              >
                <Button className="self-start" variant="tertiary" size="md">
                  Tags {creatable.length > 0 ? `(${creatable.length})` : ''}
                </Button>
              </SelectMenu>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-footnote text-fg-muted font-mono">Grouped multi</span>
              <SelectMenu
                options={labelOptions}
                groups={labelGroups}
                value={grouped}
                onValueChange={(v) => setGrouped(v as string[])}
                multiple
                searchable
              >
                <Button className="self-start" variant="tertiary" size="md">
                  Labels ({grouped.length})
                </Button>
              </SelectMenu>
            </div>
          </div>
        </div>
      </div>
    )
  },
}

/* ═══════════════════════════════════════════════════════════════════════════
   4. SizeMatrix
   ═══════════════════════════════════════════════════════════════════════════ */

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => {
    const [sm, setSm] = useState<string>('todo')
    const [md, setMd] = useState<string>('todo')
    const [lg, setLg] = useState<string>('todo')
    const byKey: Record<SizeKey, [string, (v: string) => void]> = {
      sm: [sm, setSm],
      md: [md, setMd],
      lg: [lg, setLg],
    }

    return (
      <div className="flex flex-col gap-10">
        <div>
          <H3>Size token 對照</H3>
          <Desc>
            size 傳遞到浮層內的 CommandInput / MenuItem,三者統一尺寸。RowSizeProvider 確保所有 slot 自動讀取正確
            size,不需在每個 item 重設。size prop 決定 tier(sm/md/lg);實際像素隨 page density(2026-06-15:
            PopoverContent 改鎖 <code>layout-space=md</code>;ui-size 跟觸發點那一區(2026-11-11 起)→ 下拉項目跟觸發點 density 一致,
            不再被鎖死 md-scale)。下表為 md page 的 field-height 值。
          </Desc>
          <div className="overflow-x-auto">
            <table className="text-caption border-collapse">
              <thead>
                <tr>
                  <Th>Size</Th>
                  <Th>Search input min-h</Th>
                  <Th>Search font</Th>
                  <Th>Search icon</Th>
                  <Th>MenuItem field</Th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <Td mono>sm</Td>
                  <Td mono>calc(--field-height-sm + 8px) · 36px</Td>
                  <Td mono>text-body · 14px</Td>
                  <Td mono>16px</Td>
                  <Td mono>--field-height-sm · 28px</Td>
                </tr>
                <tr>
                  <Td mono>md</Td>
                  <Td mono>calc(--field-height-md + 8px) · 40px</Td>
                  <Td mono>text-body · 14px</Td>
                  <Td mono>16px</Td>
                  <Td mono>--field-height-md · 32px</Td>
                </tr>
                <tr>
                  <Td mono>lg</Td>
                  <Td mono>calc(--field-height-lg + 8px) · 44px</Td>
                  <Td mono>text-body-lg · 16px</Td>
                  <Td mono>20px</Td>
                  <Td mono>--field-height-lg · 36px</Td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <H3>三 size 實例</H3>
          <div className="flex flex-col gap-4">
            {SIZES.map((s) => {
              const [v, setV] = byKey[s]
              return (
                <div key={s} className="flex items-center gap-3">
                  <span className="text-caption text-fg-muted font-mono w-8">{s}</span>
                  <SelectMenu
                    options={statusOptions}
                    value={v}
                    onValueChange={(nv) => setV(nv as string)}
                    size={s}
                    searchable
                  >
                    <Button variant="tertiary" size={s}>
                      {statusOptions.find((o) => o.value === v)?.label}
                    </Button>
                  </SelectMenu>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    )
  },
}

/* ═══════════════════════════════════════════════════════════════════════════
   5. StateBehavior
   ═══════════════════════════════════════════════════════════════════════════ */

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => {
    const [empty, setEmpty] = useState<string[]>([])
    const [grouped, setGrouped] = useState<string[]>([])
    const [channel, setChannel] = useState('email')
    const channelOptions = [
      { value: 'email', label: 'Email', icon: Mail, description: '寄到帳號信箱' },
      { value: 'slack', label: 'Slack', icon: MessageSquare, description: '傳到 #ops-alerts 頻道' },
      { value: 'sms', label: '簡訊', icon: Smartphone, description: '傳到綁定的手機號碼' },
    ]

    return (
      <div className="flex flex-col gap-10">
        <div>
          <H3>搜尋無結果</H3>
          <Desc>
            搜尋無結果時顯示一列「沒有選項」訊息列(MenuItem message:非互動、次要色、字級同選項、內容置中),住在群組裡、與一筆結果等高,沒有最小高度。
            Creatable 模式會額外顯示「直接使用「林采潔」」option。
          </Desc>
          <div className="flex items-center gap-4">
            <LiveSelectMenu options={reviewerOptions} value="" searchable>
              <Button variant="tertiary" size="md">
                點擊後搜尋清單外的名字(如「林采潔」)
              </Button>
            </LiveSelectMenu>
          </div>
        </div>

        <div>
          <H3>多選 footer:全選 / 取消全選兩態按鈕(SurfaceFooter 左側)</H3>
          <Desc>
            多選時 footer 左側是一顆按鈕:還沒全選時寫「全選」,全選後變成「取消全選」,點下去清空。
            有搜尋文字時 footer 隱藏(搜尋中「全選」沒意義)。
          </Desc>
          <div className="flex items-center gap-4">
            <SelectMenu
              options={labelOptions.filter((o) => o.group === 'priority')}
              value={empty}
              onValueChange={(v) => setEmpty(v as string[])}
              multiple
            >
              <Button variant="tertiary" size="md">
                優先度 ({empty.length})
              </Button>
            </SelectMenu>
          </div>
        </div>

        <div>
          <H3>分組 + selected 狀態</H3>
          <Desc>
            groups prop 開啟時,CommandGroup 顯示 header(用 MenuItem header mode),不同 group 間用
            CommandSeparator 分隔。單選時已選項顯示 selected 背景;多選時用 checkbox 指示。
          </Desc>
          <div className="flex items-center gap-4">
            <SelectMenu
              options={labelOptions}
              groups={labelGroups}
              value={grouped}
              onValueChange={(v) => setGrouped(v as string[])}
              multiple
              searchable
            >
              <Button variant="tertiary" size="md">
                Labels ({grouped.length})
              </Button>
            </SelectMenu>
          </div>
        </div>

        <div>
          <H3>Disabled option</H3>
          <Desc>
            option.disabled=true 時進 disabled 狀態(MenuItem disabled 樣式),鍵盤導覽會跳過;再帶 disabledReason 時方向鍵停得到、不能選,停到或滑過時原因出在選項右側(不寫進選項裡)。
          </Desc>
          <div className="flex items-center gap-4">
            <LiveSelectMenu
              options={[
                { value: 'free', label: 'Free plan' },
                { value: 'pro', label: 'Pro plan' },
                { value: 'business', label: 'Business plan', disabled: true, disabledReason: '需 admin 邀請' },
                { value: 'enterprise', label: 'Enterprise', disabled: true, disabledReason: '聯繫業務取得報價' },
              ]}
              value="free"
            >
              <Button variant="tertiary" size="md">
                Free plan
              </Button>
            </LiveSelectMenu>
          </div>
        </div>

        <div>
          <H3>Icon / Avatar option</H3>
          <Desc>option 支援 icon(LucideIcon)或 avatar(AvatarData)prefix,由 MenuItem 統一渲染。下例選一個通知管道寫回表單,觸發鈕跟著換成選到的那一項(稽核 L078)。</Desc>
          <div className="flex items-center gap-4">
            <SelectMenu
              options={channelOptions}
              value={channel}
              onValueChange={(v) => setChannel(v as string)}
            >
              <Button variant="tertiary" size="md" startIcon={channelOptions.find((o) => o.value === channel)?.icon}>
                {channelOptions.find((o) => o.value === channel)?.label}
              </Button>
            </SelectMenu>
          </div>
        </div>
      </div>
    )
  },
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <div className="max-w-3xl text-body text-fg-secondary">
      <h3 className="text-h5 text-foreground mb-[var(--layout-space-tight)]">無障礙設計</h3>
      <div className="flex flex-col gap-[var(--layout-space-tight)]">
        <p><b>ARIA / Pattern</b>:基於  cmdk  library a11y(combobox / listbox / option role + aria-activedescendant)。詳 <a href="https://cmdk.paco.me/#accessibility" target="_blank" rel="noopener noreferrer">cmdk a11y</a>。</p>
        <p><b>Keyboard 行為</b>:</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Tab — focus trigger</li>
          <li>Enter / Space — 開啟 menu(trigger 由 consumer 經 PopoverTrigger asChild 提供:Select / Combobox 的 trigger 是 role="combobox" 容器自綁 Enter / Space handler;若 consumer 用 DS Button 則由 native click 觸發)</li>
          <li>↑/↓ — 導覽 options(menu 開啟後)</li>
          <li>Enter — 選擇</li>
          <li>Space(menu 開啟 + 單選、不可打字)— 與 Enter 相同:選定反白那一項、收起、焦點回觸發欄位</li>
          <li>字母鍵 — type-ahead 過濾(search 模式);焦點在觸發欄位本身時打字 = 打開 menu、字進搜尋框</li>
          <li>Backspace(關鍵字空白)— 等於按最後一個值的 ×:多選刪最後一個 Tag,Select 單選只在 clearable 時清值;讀屏念「已移除『X』」</li>
          <li>Tab / Shift+Tab(menu 開啟 + 單選)— 選定反白那一項、收起,焦點走到觸發欄位的下一個 / 上一個可 Tab 元素(= 選單關著時按 Tab 會到的同一格;頁面上已沒有下一格時留在觸發欄位)</li>
          <li>Tab / Shift+Tab(menu 開啟 + 多選)— 行為不變:在面板裡繞圈(浮層內搜尋框 → 清單 → footer 的全選按鈕 → 回第一格);全選是真的 &lt;button&gt;,天生在 Tab 序裡(2026-09-17 起取代原本的 role="checkbox" 全選列)。觸發欄位因此宣告 aria-haspopup="dialog"(焦點會進到面板),單選宣告 listbox</li>
          <li>Enter / Space(focus 在全選按鈕)— 切換全選 / 全清(瀏覽器原生按鈕行為)</li>
          <li>Esc — 關閉、不選定</li>
        </ul>
        <p><b>Focus</b>:menu 開啟時 active-descendant 虛擬焦點落在第一個 / 已選 option(aria-activedescendant 高亮,非 DOM focus);searchable 時 DOM focus 給搜尋 input(浮層內或觸發欄位內);浮層開著時滑鼠點選項與 Enter 相同、焦點不離開它,它帶 aria-activedescendant 指向反白選項;非 searchable 時 DOM focus 移到 cmdk 的 [cmdk-root](Command 元素),讓 cmdk 內建方向鍵 / Enter / Home / End 導覽生效;option 無 tabIndex,DOM focus 不落在 option 上。選完 / Esc 關閉時 focus 回 trigger;單選按 Tab 收起時焦點直接走到下一格、不回 trigger。</p>
        <p><b>驗證</b>:Storybook a11y addon panel 應 0 critical violation;鍵盤完整可操作(無需滑鼠)。WCAG AA contrast ≥ 4.5:1(text)/ 3:1(UI)。</p>
      </div>
    </div>
  ),
}
