// @anatomy-rationale: (2026-12-23 複查)
//   ColorMatrix N/A — 選項反白和選取底色是選單共用的(CommandItem 處理,內層 MenuItem 只負責排版),看 DropdownMenu 設計規格「元件檢閱器」;理由見 select-menu.spec.md「為何無 ColorMatrix」。
//   StateBehavior N/A — 載入中、沒有選項、還沒打字和不能選的原因,在展示「選項狀態」逐一操作;勾選、全選與搜尋時底部按鈕的變化,在展示「按鈕觸發」操作。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { SelectMenu, type SelectMenuOption, type SelectMenuGroupConfig } from './select-menu'
import { Button } from '@/design-system/components/Button/button'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { CheckboxGroup } from '@/design-system/components/Checkbox/checkbox-group'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { DocTable, DocText, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack, StoryLink, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/SelectMenu/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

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

// 檢閱器打開 disabledReason 時,兩份清單各有一項不能選
const DISABLED_REASONS: Record<string, string> = { done: '審查通過後才能標成完成', p0: '只有值班主管能標 P0' }

const labelGroups: SelectMenuGroupConfig[] = [
  { key: 'type', label: '類型' },
  { key: 'priority', label: '優先度' },
]

// 由按鈕打開、能搜尋的單選清單(元件總覽與尺寸對照表共用;只有選單項、不用搜尋時是 DropdownMenu,popover.spec.md「按鈕彈出的清單」)
function ProjectMenu({ size }: { size?: SizeKey }) {
  const [value, setValue] = useState('checkout')
  return (
    <SelectMenu options={projectOptions} value={value} onValueChange={(v) => setValue(v as string)} size={size} searchable aria-label="專案">
      <Button variant="tertiary" size={size} endIcon={ChevronDown}>{projectOptions.find((o) => o.value === value)?.label}</Button>
    </SelectMenu>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
   1. Overview
   ═══════════════════════════════════════════════════════════════════════════ */

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
      <ExampleStack>
        <ExampleSection title="選項清單" description="按鈕可直接觸發 SelectMenu。由外部傳入 value，並以 onValueChange 更新它。欄位觸發時，交由 Select、Combobox 或 PeoplePicker 管理選取值。">
          <div className="flex items-start gap-4">
            <ProjectMenu />
          </div>
        </ExampleSection>

        <ExampleSection title="主要參數">
          <DocTable aria-label="SelectMenu 參數表">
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
                  <Td>選項清單(value / label / description / icon / avatar / disabled / disabledReason / group)</Td>
                </tr>
                <tr>
                  <Td mono>value</Td>
                  <Td mono>string | string[] | null</Td>
                  <Td mono>undefined</Td>
                  <Td>當前值（單選 string / 多選 string[]）；單 / 多選由 <code>multiple</code> prop 決定，非 value 型別</Td>
                </tr>
                <tr>
                  <Td mono>onValueChange</Td>
                  <Td mono>(value: string | string[]) =&gt; void</Td>
                  <Td>—</Td>
                  <Td>選取改變時呼叫。多選回傳整個陣列。</Td>
                </tr>
                <tr>
                  <Td mono>multiple</Td>
                  <Td mono>boolean</Td>
                  <Td mono>false</Td>
                  <Td>多選時，選取後保留清單。</Td>
                </tr>
                <tr>
                  <Td mono>showSelectAll</Td>
                  <Td mono>boolean</Td>
                  <Td mono>true</Td>
                  <Td>多選時底部的「全選」。全選沒有意義時關掉。</Td>
                </tr>
                <tr>
                  <Td mono>unrestricted</Td>
                  <Td mono>boolean</Td>
                  <Td mono>false</Td>
                  <Td>多選清單最上面加一列「不限」，之後新增的選項也算在內。</Td>
                </tr>
                <tr>
                  <Td mono>footer</Td>
                  <Td mono>ReactNode</Td>
                  <Td mono>undefined</Td>
                  <Td>底部的附加按鈕，例如「管理標籤」。不放套用或儲存。</Td>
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
                  <Td mono>onCreate</Td>
                  <Td mono>(value: string) =&gt; void</Td>
                  <Td mono>undefined</Td>
                  <Td>建立新選項時呼叫，帶入打的字。</Td>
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
                  <Td mono>optionsError</Td>
                  <Td mono>{'{ onRetry, message?, retryLabel? } | null'}</Td>
                  <Td mono>—</Td>
                  <Td>選項沒載入成功。清單寫一列「選項載入失敗，請重試」，按「重試」會呼叫 onRetry。</Td>
                </tr>
                <tr>
                  <Td mono>filterOption</Td>
                  <Td mono>{'boolean | (option, search) => boolean'}</Td>
                  <Td mono>true</Td>
                  <Td>false = 遠端搜尋:不本機過濾、關鍵字空列建議群組、抓資料中清舊清單、沒有全選。函式 = 還是本機搜尋，由產品決定哪些選項留下</Td>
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
                <tr>
                  <Td mono>maxHeight</Td>
                  <Td mono>number | string</Td>
                  <Td>最後一列露出一半</Td>
                  <Td>清單的高度上限，不含搜尋框和底部按鈕。</Td>
                </tr>
                <tr>
                  <Td mono>virtualScroll</Td>
                  <Td mono>boolean</Td>
                  <Td mono>false</Td>
                  <Td>只畫看得到的選項。上千個、打開會慢時才開。</Td>
                </tr>
                <tr>
                  <Td mono>open</Td>
                  <Td mono>boolean</Td>
                  <Td mono>undefined</Td>
                  <Td>由外部控制開關，搭配 onOpenChange。只要一開始就打開，用 defaultOpen。</Td>
                </tr>
                <tr>
                  <Td mono>aria-label</Td>
                  <Td mono>string</Td>
                  <Td>「選項清單」</Td>
                  <Td>讀屏聽到的清單名稱。按鈕的字說得更清楚時，傳同一個名稱。</Td>
                </tr>
              </tbody>
            </DocTable>
        </ExampleSection>
      </ExampleStack>
  ),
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
  const [grouped, setGrouped] = useState(false)
  const [withDisabled, setWithDisabled] = useState(false)
  const [value, setValue] = useState<string | string[]>('in_progress')
  // creatable 建立的新選項真的加進清單並選取(同 Select 展示「建立新選項」);不再用瀏覽器 alert(原生對話框不是 DS 元件)
  const [inspectOptions, setInspectOptions] = useState<SelectMenuOption[]>(statusOptions)

  // 切換 multiple 時重置 value
  const handleMultipleChange = (m: boolean) => {
    setMultiple(m)
    setValue(m ? [] : grouped ? 'bug' : 'in_progress')
  }
  // 開分組時換成標籤清單(類型、優先度兩組),值跟著重設
  const handleGroupedChange = (g: boolean) => {
    setGrouped(g)
    setInspectOptions(g ? labelOptions : statusOptions)
    setValue(multiple ? [] : g ? 'bug' : 'in_progress')
  }

  return (
    <div className="grid grid-cols-[1fr_320px] max-md:grid-cols-1 gap-[calc(var(--layout-space-loose)*2)] max-w-5xl">
      <ExampleStack>
        <ExampleSection title="即時預覽" description={<>切換尺寸與功能，再打開清單對照。選項列的高度、字級，以及滑過和選取的底色是選單共用的，到 DropdownMenu 的<StoryLink kind="Design System/Components/DropdownMenu/設計規格" name="元件檢閱器">元件檢閱器</StoryLink>切換對照。</>}>
          <div className="flex items-start gap-4">
            <SelectMenu
              options={withDisabled ? inspectOptions.map((o) => (DISABLED_REASONS[o.value] ? { ...o, disabled: true, disabledReason: DISABLED_REASONS[o.value] } : o)) : inspectOptions}
              groups={grouped ? labelGroups : undefined}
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
              <Button variant="tertiary" size={size} endIcon={ChevronDown}>
                {multiple
                  ? Array.isArray(value) && value.length > 0
                    ? `已選 ${value.length} 項`
                    : grouped ? '選擇標籤(多選)' : '選擇狀態(多選)'
                  : (inspectOptions.find((o) => o.value === value)?.label ?? '選擇狀態')}
              </Button>
            </SelectMenu>
          </div>
        </ExampleSection>

        <ExampleSection
          title="目前選項"
          description={<>項目使用 {size} 尺寸。{multiple ? '勾選後可繼續選取。' : '選定後收起清單。'}{searchable && '可輸入關鍵字。'}{creatable && searchable && '輸入新名稱可建立選項。'}{grouped && '選項分成類型與優先度兩組。'}</>}
        />
      </ExampleStack>

      <ExampleStack>
        <ExampleSection title="尺寸">
          {/* 互斥切換消費 SegmentedControl(segmented-control.spec.md「何時用」2–5 個互斥選項);取代手刻 pill:它靜止借 neutral-hover、hover 借 neutral-active(color.spec.md 成對 token 錯配) */}
          <SegmentedControl size="sm" aria-label="Size" value={size} onValueChange={(v) => setSize(v as SizeKey)}>
            {SIZES.map((s) => <SegmentedControlItem key={s} value={s}>{s}</SegmentedControlItem>)}
          </SegmentedControl>
        </ExampleSection>

        <ExampleSection title="功能">
          {/* 五個功能開關是同一組選項 → <CheckboxGroup>,列距由 SelectionItem py 給、外層不加 gap(checkbox.spec.md「Canonical 鐵律:零外部 gap」) */}
          <CheckboxGroup aria-label="Mode">
            <Checkbox size="sm" checked={multiple} onCheckedChange={(v) => handleMultipleChange(v === true)} label={<span className="font-mono">multiple</span>} />
            <Checkbox size="sm" checked={searchable} onCheckedChange={(v) => setSearchable(v === true)} label={<span className="font-mono">searchable</span>} />
            <Checkbox size="sm" checked={creatable} onCheckedChange={(v) => setCreatable(v === true)} label={<span className="font-mono">creatable</span>} />
            <Checkbox size="sm" checked={grouped} onCheckedChange={(v) => handleGroupedChange(v === true)} label={<span className="font-mono">groups</span>} />
            <Checkbox size="sm" checked={withDisabled} onCheckedChange={(v) => setWithDisabled(v === true)} label={<span className="font-mono">disabledReason</span>} description="最後一個狀態、或 P0 標籤不能選，滑過看原因" />
          </CheckboxGroup>
        </ExampleSection>

        <ExampleSection title="面板樣式">
          <DocTable aria-label="面板樣式表">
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
          </DocTable>
        </ExampleSection>
      </ExampleStack>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. SizeMatrix — 只列搜尋框;選項列的高度與字級是選單共用的,看 DropdownMenu 設計規格「元件檢閱器」
   ═══════════════════════════════════════════════════════════════════════════ */

const SEARCH_BOX: Record<SizeKey, { height: string; font: string; icon: string }> = {
  sm: { height: 'calc(--field-height-sm + 8px) · 36px', font: 'text-body · 14px', icon: '16px' },
  md: { height: 'calc(--field-height-md + 8px) · 40px', font: 'text-body · 14px', icon: '16px' },
  lg: { height: 'calc(--field-height-lg + 8px) · 44px', font: 'text-body-lg · 16px', icon: '20px' },
}

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <ExampleSection title="搜尋框尺寸" description="搜尋框比同尺寸的選項高 8px，按最右邊的按鈕打開清單對照。實際高度隨觸發區的密度變化，表列數值採用標準密度。">
      <DocTable aria-label="SelectMenu 尺寸表" align="middle">
        <thead><tr><Th>Size</Th><Th>搜尋框最小高度</Th><Th>字級</Th><Th>搜尋圖示</Th><Th>預覽</Th></tr></thead>
        <tbody>
          {SIZES.map((s) => (
            <tr key={s}>
              <Td mono>{s}</Td>
              <Td mono>{SEARCH_BOX[s].height}</Td>
              <Td mono>{SEARCH_BOX[s].font}</Td>
              <Td mono>{SEARCH_BOX[s].icon}</Td>
              <Td><ProjectMenu size={s} /></Td>
            </tr>
          ))}
        </tbody>
      </DocTable>
    </ExampleSection>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleSection title="無障礙設計" paragraph>
      <DocText><b>鍵盤與焦點</b> 搜尋框使用 <code>combobox</code>，結果清單使用 <code>listbox</code>。焦點留在搜尋框，<code>aria-activedescendant</code> 指向反白的選項。沒有搜尋框時，由清單容器接收按鍵。</DocText>
      <TutorialList>
        <li>Tab 到觸發點，按 Enter 或空白鍵開啟。可搜尋的欄位也能直接打字。輸入法組字時，按鍵留給輸入法。</li>
        <li>上下鍵移動反白，Enter 選取。清單不能打字時，空白鍵與 Enter 相同。單選選取後收起，多選勾選或取消勾選，清單不收起。</li>
        <li>停用的選項若寫了原因，上下鍵停得到，也會讀出原因。沒寫原因的直接略過。兩種都不能選。</li>
        <li>單選時，Tab 或 Shift+Tab 選定反白項目並移到下一個或上一個可聚焦元素。沒有目標時回到觸發欄位。</li>
        <li>多選面板內的 Tab 會循環移動。焦點在全選按鈕時，按 Enter 或空白鍵切換全選。</li>
        <li>觸發欄位沒有搜尋文字時，Backspace 移除最後一個可移除的多選值，單選須允許清除。焦點在浮層搜尋框時不刪除已選值。</li>
        <li>按 Esc 關閉並回到觸發點，不會選取反白項目。</li>
      </TutorialList>
    </ExampleSection>
  ),
}
