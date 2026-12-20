// @anatomy-rationale:
//   ColorMatrix represented as ModeMatrix — SelectMenu 是 composite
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

const projectOptions: SelectMenuOption[] = [
  { value: 'checkout', label: '結帳流程改版' },
  { value: 'payment', label: '行動支付整合' },
  { value: 'inventory', label: '庫存預警' },
  { value: 'report', label: '營收報表' },
  { value: 'operations', label: '門市營運報表' },
  { value: 'claims', label: '退貨流程改善' },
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
          <H3>選項清單</H3>
          <Desc>按鈕可直接觸發 SelectMenu。由外部傳入 value，並以 onValueChange 更新它。欄位觸發時，交由 Select、Combobox 或 PeoplePicker 管理選取值。</Desc>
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
          </div>
        </div>

        <div>
          <H3>主要參數</H3>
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
                  <Td>多選時，選取後保留清單。</Td>
                </tr>
                <tr>
                  <Td mono>searchable</Td>
                  <Td mono>boolean</Td>
                  <Td mono>false</Td>
                  <Td>顯示搜尋框，適合依關鍵字或代碼找選項</Td>
                </tr>
                <tr>
                  <Td mono>creatable</Td>
                  <Td mono>boolean</Td>
                  <Td mono>false</Td>
                  <Td>允許使用新名稱。可用 createLabel 調整建立提示。</Td>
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
                  <Td>沒有可顯示的選項時才顯示載入提示。本機搜尋保留舊選項，遠端搜尋先清空。</Td>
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
                  <Td>選單至少與觸發點同寬且不小於 15rem。此值只能提高下限。</Td>
                </tr>
                <tr>
                  <Td mono>align</Td>
                  <Td mono>'start' | 'end'</Td>
                  <Td>自動判斷</Td>
                  <Td>選單相對觸發按鈕的對齊方向</Td>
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
          </div>
        </div>

        <div>
          <H3>目前選項</H3>
          <Desc>項目使用 {size} 尺寸。{multiple ? '勾選後可繼續選取。' : '選定後收起清單。'}{searchable && '可輸入關鍵字。'}{creatable && searchable && '輸入新名稱可建立選項。'}</Desc>
        </div>
      </ExampleStack>

      <ExampleStack>
        <div>
          <H3>尺寸</H3>
          {/* 互斥切換消費 SegmentedControl(segmented-control.spec.md「何時用」2–5 個互斥選項);取代手刻 pill:它靜止借 neutral-hover、hover 借 neutral-active(color.spec.md 成對 token 錯配) */}
          <SegmentedControl size="sm" aria-label="Size" value={size} onValueChange={(v) => setSize(v as SizeKey)}>
            {SIZES.map((s) => <SegmentedControlItem key={s} value={s}>{s}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>

        <div>
          <H3>功能</H3>
          {/* 三個功能開關是同一組選項 → <CheckboxGroup>,列距由 SelectionItem py 給、外層不加 gap(checkbox.spec.md「Canonical 鐵律:零外部 gap」) */}
          <CheckboxGroup aria-label="Mode">
            <Checkbox size="sm" checked={multiple} onCheckedChange={(v) => handleMultipleChange(v === true)} label={<span className="font-mono">multiple</span>} />
            <Checkbox size="sm" checked={searchable} onCheckedChange={(v) => setSearchable(v === true)} label={<span className="font-mono">searchable</span>} />
            <Checkbox size="sm" checked={creatable} onCheckedChange={(v) => setCreatable(v === true)} label={<span className="font-mono">creatable</span>} />
          </CheckboxGroup>
        </div>

        <div>
          <H3>面板樣式</H3>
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
          <H3>單選與多選的功能組合</H3>
          <Desc>單選回傳一個字串，多選回傳陣列。各例列出啟用的參數，其餘沿用預設值。</Desc>
          <div className="grid grid-cols-2 gap-x-6 gap-y-4 max-w-4xl">
            <div className="flex flex-col gap-2">
              <span className="text-footnote text-fg-muted font-mono">單選（預設）</span>
              <SelectMenu options={statusOptions} value={single} onValueChange={(v) => setSingle(v as string)}>
                <Button className="self-start" variant="tertiary" size="md">
                  {statusOptions.find((o) => o.value === single)?.label}
                </Button>
              </SelectMenu>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-footnote text-fg-muted font-mono">單選搜尋 · searchable</span>
              <SelectMenu
                options={projectOptions}
                value={search}
                onValueChange={(v) => setSearch(v as string)}
                searchable
              >
                <Button className="self-start" variant="tertiary" size="md">
                  {search ? projectOptions.find((o) => o.value === search)?.label : '選擇專案'}
                </Button>
              </SelectMenu>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-footnote text-fg-muted font-mono">多選 · multiple</span>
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
              <span className="text-footnote text-fg-muted font-mono">多選搜尋 · multiple, searchable</span>
              <SelectMenu
                options={projectOptions}
                value={multiSearch}
                onValueChange={(v) => setMultiSearch(v as string[])}
                multiple
                searchable
              >
                <Button className="self-start" variant="tertiary" size="md">
                  專案 {multiSearch.length > 0 ? `(${multiSearch.length})` : ''}
                </Button>
              </SelectMenu>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-footnote text-fg-muted font-mono">建立標籤 · multiple, searchable, creatable</span>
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
                  新增標籤 {creatable.length > 0 ? `(${creatable.length})` : ''}
                </Button>
              </SelectMenu>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-footnote text-fg-muted font-mono">分組 · multiple, searchable, groups</span>
              <SelectMenu
                options={labelOptions}
                groups={labelGroups}
                value={grouped}
                onValueChange={(v) => setGrouped(v as string[])}
                multiple
                searchable
              >
                <Button className="self-start" variant="tertiary" size="md">
                  標籤 ({grouped.length})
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
          <H3>搜尋框與選項尺寸</H3>
          <Desc>
            搜尋框與選項共用 size，實際高度隨觸發區的密度變化。表列數值採用標準密度。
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
          <H3>三種尺寸</H3>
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
    const [plan, setPlan] = useState('free')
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
            輸入「人事」試看空結果。一般選單會顯示「沒有選項」，高度等同一列。
          </Desc>
          <div className="flex items-center gap-4">
            <LiveSelectMenu options={projectOptions} value="" searchable>
              <Button variant="tertiary" size="md">
                搜尋專案
              </Button>
            </LiveSelectMenu>
          </div>
        </div>

        <div>
          <H3>全選與取消全選</H3>
          <Desc>
            本機多選且有可選項目時，按「全選」勾選目前選項，再按「取消全選」清空。搜尋時隱藏全選按鈕，其他底部動作保留。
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
          <H3>分組與勾選狀態</H3>
          <Desc>
            groups 依類型與優先度分組。相鄰的可見群組自動分隔，多選由勾選框標示。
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
                標籤 ({grouped.length})
              </Button>
            </SelectMenu>
          </div>
        </div>

        <div>
          <H3>停用原因</H3>
          <Desc>
            方向鍵略過一般停用項目。設有 disabledReason 時，方向鍵可停在該項查看原因，但不能選取。
          </Desc>
          <div className="flex items-center gap-4">
            <SelectMenu
              options={[
                { value: 'free', label: 'Free plan' },
                { value: 'pro', label: 'Pro plan' },
                { value: 'business', label: 'Business plan', disabled: true, disabledReason: '需管理員邀請' },
                { value: 'enterprise', label: 'Enterprise', disabled: true, disabledReason: '聯繫業務取得報價' },
              ]}
              value={plan}
              onValueChange={(v) => setPlan(v as string)}
            >
              <Button variant="tertiary" size="md">
                {plan === 'free' ? 'Free plan' : 'Pro plan'}
              </Button>
            </SelectMenu>
          </div>
        </div>

        <div>
          <H3>通知管道圖示</H3>
          <Desc>切換通知管道時，觸發按鈕同步更新選項的圖示和名稱。</Desc>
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
        <p><b>鍵盤與焦點</b> 搜尋框使用 <code>combobox</code>，結果清單使用 <code>listbox</code>。焦點留在搜尋框，<code>aria-activedescendant</code> 指向反白的選項。沒有搜尋框時，由清單容器接收按鍵。</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Tab 到觸發點，按 Enter 或空白鍵開啟。可搜尋的欄位也能直接打字。輸入法組字時，按鍵留給輸入法。</li>
          <li>上下鍵移動反白，Enter 選取。不可打字的單選也可用空白鍵選取。</li>
          <li>單選時，Tab 或 Shift+Tab 選定反白項目並移到下一個或上一個可聚焦元素。沒有目標時回到觸發欄位。</li>
          <li>多選面板內的 Tab 會循環移動。焦點在全選按鈕時，按 Enter 或空白鍵切換全選。</li>
          <li>觸發欄位沒有搜尋文字時，Backspace 移除最後一個多選值，單選須允許清除。焦點在浮層搜尋框時不刪除已選值。</li>
          <li>按 Esc 關閉並回到觸發點，不會選取反白項目。</li>
        </ul>
      </div>
    </div>
  ),
}
