import type { Meta } from '@storybook/react-vite'
import { useState, useEffect, type ReactNode } from 'react'
import { Copy, Pencil, Trash2, Monitor, ChevronDown, ChevronRight, type LucideIcon } from 'lucide-react'
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuGroup, DropdownMenuCheckboxItem,
} from './dropdown-menu'
import { MenuGroup, MenuItem, type MenuItemProps } from '@/design-system/components/Menu/menu-item'
import { Button } from '@/design-system/components/Button/button'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { BpZone, DocTable, DocText, LivePx, PropGroupTitle, PropRow, SpecLabel, Swatch, Td, Th, TkVal, TokenAnnotation, ZONE_COLORS } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { WideFigure } from '@/design-system/stories-helpers/examples/document'
import { ExampleSection, ExampleStack, StoryLink, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ExampleCaption } from '@/design-system/stories-helpers/examples/example-captions'
import { cn } from '@/lib/utils'

const meta: Meta = {
  title: 'Design System/Components/DropdownMenu/設計規格',
  parameters: { layout: 'padded' },
}
export default meta

/* ═══════════════════════════════════════════════════════════════════════════
   Types & Data
   ═══════════════════════════════════════════════════════════════════════════ */

type ItemTypeKey = 'item' | 'checkbox' | 'radio' | 'subTrigger' | 'label' | 'separator'
type StateKey = 'default' | 'hover' | 'active/selected' | 'disabled'
type SizeKey = 'sm' | 'md' | 'lg'
type ColorSpec = { bg: string; text: string; border: string }

const STATES: StateKey[] = ['default', 'hover', 'active/selected', 'disabled']

/** 已勾選的那一格多標一行勾選框的顏色 */
const CHECKED_ROWS = [['bg', 'bg'], ['text', 'text'], ['border', 'bdr'], ['checkbox', 'checkbox']] as const

const ITEM_TOKEN_MAP: Record<'item' | 'checkbox' | 'subTrigger', Record<StateKey, ColorSpec>> = {
  item: {
    default:          { bg: '--surface-raised', text: '--foreground', border: 'transparent' },
    hover:            { bg: '--neutral-hover', text: '--foreground', border: 'transparent' },
    'active/selected': { bg: '--neutral-selected', text: '--foreground', border: 'transparent' },
    disabled:         { bg: '--surface-raised', text: '--fg-disabled', border: 'transparent' },
  },
  checkbox: {
    default:          { bg: '--surface-raised', text: '--foreground', border: 'transparent' },
    hover:            { bg: '--neutral-hover', text: '--foreground', border: 'transparent' },
    'active/selected': { bg: '--surface-raised', text: '--foreground', border: 'transparent' },
    disabled:         { bg: '--surface-raised', text: '--fg-disabled', border: 'transparent' },
  },
  // 子選單開著時沿用滑過的底色;停用的是子選單裡的項目,這一列不停用(檢閱器選不到)
  subTrigger: {
    default:          { bg: '--surface-raised', text: '--foreground', border: 'transparent' },
    hover:            { bg: '--neutral-hover', text: '--foreground', border: 'transparent' },
    'active/selected': { bg: '--neutral-hover', text: '--foreground', border: 'transparent' },
    disabled:         { bg: '--surface-raised', text: '--fg-disabled', border: 'transparent' },
  },
}

const DANGER_ITEM_MAP: Record<StateKey, ColorSpec> = {
  default:          { bg: '--surface-raised', text: '--error', border: 'transparent' },
  hover:            { bg: '--neutral-hover', text: '--error', border: 'transparent' },
  'active/selected': { bg: '--neutral-selected', text: '--error', border: 'transparent' },
  disabled:         { bg: '--surface-raised', text: '--fg-disabled', border: 'transparent' },
}

interface SizeSpec {
  heightToken: string
  fontToken: string; font: string
  icon: number
  checkboxSize: string
  switchSize: string
}

const SIZE_SPECS: Record<SizeKey, SizeSpec> = {
  sm: { heightToken: '--field-height-sm', fontToken: 'text-body', font: '14px', icon: 16, checkboxSize: '16px', switchSize: '20 × 40px' },
  md: { heightToken: '--field-height-md', fontToken: 'text-body', font: '14px', icon: 16, checkboxSize: '16px', switchSize: '20 × 40px' },
  lg: { heightToken: '--field-height-lg', fontToken: 'text-body-lg', font: '16px', icon: 20, checkboxSize: '20px', switchSize: '24 × 48px' },
}

const ITEM_TYPE_DESC: Record<ItemTypeKey, string> = {
  item: '執行一次性動作（複製、刪除）。selected 標示目前的選項（bg-neutral-selected）',
  checkbox: '切換開關狀態（顯示/隱藏）',
  radio: '從一組選項中選一個（排序方式），放在 RadioGroup 裡',
  subTrigger: '展開下一層選單，自動附加 ChevronRight',
  label: '群組標題，不可互動',
  separator: '視覺分隔線，my-2 h-0 border-t',
}

const TokenValue = ({ value }: { value: string }) => (
  <span className="inline-flex items-center gap-2"><Swatch value={value} size="md" /><span>{value}</span></span>
)

/**
 * 靜態樣本的一列:裡面是真的 MenuItem,外層畫滑過的底色與危險色、宣告停用,跟 DropdownMenu 自己的分工一樣。
 * 樣本不能操作,所以 MenuItem 傳 role="presentation"。停用寫在外層的 aria-disabled 上,無障礙檢查才知道這一列不能用,不會把停用的字色當成對比不足(OE21)。
 */
const SampleRow = ({ state, danger, highlighted = state === 'hover', ...row }: Omit<MenuItemProps, 'role' | 'disabled'> & {
  state: StateKey; danger?: boolean; highlighted?: boolean
}) => (
  <div aria-disabled={state === 'disabled' || undefined} className={cn(highlighted && 'bg-neutral-hover', danger && 'text-error')}>
    <MenuItem role="presentation" disabled={state === 'disabled'} {...row} />
  </div>
)

/** 列尾的快捷鍵。寫成函式、不寫成元件:停用時 MenuItem 只替直接傳進來的元素換字色,包成元件會變成整塊降透明,比真的淡。 */
const shortcutHint = (keys: string) => <span className="text-caption text-fg-muted tracking-shortcut">{keys}</span>

/* ═══════════════════════════════════════════════════════════════════════════
   1. 元件總覽
   ═══════════════════════════════════════════════════════════════════════════ */

export const Overview = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      {/* Anatomy — Trigger -> Content -> Items */}
      <ExampleSection title="按鈕、浮層與選項" description="Trigger 開啟 Content。所有選項沿用浮層的尺寸，選單列由 MenuItem 排版。上下幾項要固定、中間的清單自己捲動時，用 ScrollArea 包住中間那一段，上下各放一條分隔線。">
        <div className="flex gap-8 items-start max-md:flex-wrap">
          {/* Trigger -> Content flow */}
          <div className="flex flex-col gap-3">
            <SpecLabel strong>觸發流程</SpecLabel>
            <div className="flex items-center gap-3">
              <div className="border-2 border-dashed border-primary/30 rounded-md px-3 py-2">
                <span className="rounded px-2 py-1 text-caption font-mono border border-dashed"
                  style={{ borderColor: 'var(--info)', backgroundColor: 'var(--info-subtle)', color: 'var(--info-text)' }}>Trigger</span>
              </div>
              <SpecLabel>→</SpecLabel>
              <div className="border-2 border-dashed border-primary/30 rounded-md px-3 py-2 flex flex-col gap-1">
                <SpecLabel mono>Content (size={'{sm|md|lg}'})</SpecLabel>
                {[
                  { name: 'Item', color: 'success' },
                  { name: 'CheckboxItem', color: 'warning' },
                  { name: 'RadioItem', color: 'warning' },
                  { name: 'SubTrigger', color: 'info' },
                  { name: 'Label', color: 'neutral' as const },
                  { name: 'Separator', color: 'neutral' as const },
                ].map((s) => (
                  <span key={s.name} className="rounded px-2 py-0.5 text-caption font-mono border border-dashed"
                    style={{
                      borderColor: s.color === 'neutral' ? 'var(--border)' : `var(--${s.color})`,
                      backgroundColor: s.color === 'neutral' ? 'var(--neutral-hover)' : `var(--${s.color}-subtle)`,
                      color: s.color === 'neutral' ? 'var(--fg-muted)' : `var(--${s.color}-text)`,
                    }}>{s.name}</span>
                ))}
              </div>
            </div>
          </div>
          {/* Item layout */}
          <div className="flex flex-col gap-3">
            <SpecLabel strong>Item 佈局（via MenuItem）</SpecLabel>
            <div className="border-2 border-dashed border-primary/30 rounded-md px-3 py-2 flex items-center gap-2">
              {[
                { name: 'prefix', color: 'info' },
                { name: 'label', color: 'success' },
                { name: 'suffix', color: 'warning' },
              ].map((s) => (
                <span key={s.name} className="rounded px-2 py-1 text-caption font-mono border border-dashed"
                  style={{ borderColor: `var(--${s.color})`, backgroundColor: `var(--${s.color}-subtle)`, color: `var(--${s.color}-text)` }}>{s.name}</span>
              ))}
            </div>
            <SpecLabel as="div" mono className="flex flex-col gap-0.5">
              <span>prefix: startIcon (一行文字高度) or Checkbox</span>
              <span>label: flex-1, text content + description</span>
              <span>suffix: tag / badge / endIcon / shortcut (一行文字高度 ml-auto)</span>
            </SpecLabel>
          </div>
        </div>
      </ExampleSection>

      {/* Item types */}
      <ExampleSection title="Item 類型一覽">
        <div className="flex flex-col gap-2">
          {(Object.keys(ITEM_TYPE_DESC) as ItemTypeKey[]).map((t) => (
            <div key={t} className="flex items-center gap-4">
              <SpecLabel strong mono className="w-28 shrink-0">{t}</SpecLabel>
              <SpecLabel>{ITEM_TYPE_DESC[t]}</SpecLabel>
            </div>
          ))}
        </div>
      </ExampleSection>

      {/* Props */}
      <ExampleSection title="Props">
        <DocTable>
            <thead><tr><Th>元件</Th><Th>Prop</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['Content', 'size', "'sm'|'md'|'lg'", "'md'", '統一設定選單項目的尺寸'],
                ['Content', 'sideOffset', 'number', '8', '浮層與觸發元件的間距 (px)'],
                ['Content', 'align', "'start'|'center'|'end'", "'start'", '對齊觸發元件的哪一側。觸發元件在容器左側用 start，置中用 center，右側用 end'],
                ['Content', 'minWidth', 'number', 'max(180px, trigger-width)', '只能提高下限，至少與觸發按鈕等寬'],
                ['Content', 'maxHeight', 'number | string', '—', '上限取指定高度和可用高度的較小值。超出時捲動'],
                ['Content / SubContent', 'virtualScroll', 'boolean', 'false', <>上千項、開得慢時才開。只畫看得到的列，瀏覽器的頁內搜尋找不到還沒畫的列。畫面見 Select 的<StoryLink kind="Design System/Components/Select/展示" name="上千個選項">上千個選項</StoryLink></>],
                ['Item / SubTrigger / CheckboxItem / RadioItem', 'startIcon', 'LucideIcon', '—', '前置圖示，預設與名稱同色'],
                ['Item / SubTrigger / CheckboxItem / RadioItem', 'startIconClassName', 'string', '—', '調整圖示樣式，例如狀態燈號的顏色'],
                ['Item', 'avatar', 'AvatarData', '—', '人員頭像，與 startIcon、startContent 三選一'],
                ['Item / SubTrigger / CheckboxItem / RadioItem', 'startContent', 'ReactNode', '—', <>自訂前綴，例如工作類型徽章，與 startIcon 二選一。畫面見 Select 的<StoryLink kind="Design System/Components/Select/展示" name="選項前綴:工作項類型">選項前綴</StoryLink></>],
                ['Item / CheckboxItem / RadioItem', 'description', 'ReactNode', '—', '名稱下方的說明'],
                ['Item', 'labelEndContent', 'ReactNode', '—', '緊接名稱'],
                ['Item', 'tag', 'ReactNode', '—', '第一行行尾的標記'],
                ['Item', 'badge', 'ReactNode', '—', '計數。右邊只有它時在列尾；同時有 tag 時放第二行行尾，沒有說明則排在 tag 右側'],
                ['Item', 'descriptionLineEndContent', 'ReactNode', '—', '說明首行的行尾'],
                ['Item', 'endIcon', 'LucideIcon', '—', '列尾圖示（fg-muted）'],
                ['Item', 'shortcut', 'string', '—', '列尾快捷鍵提示，按鍵行為由應用程式處理'],
                ['Item / CheckboxItem / RadioItem', 'disabled', 'boolean', 'false', '不能選。沒有寫原因時，方向鍵會跳過'],
                ['Item / CheckboxItem / RadioItem', 'disabledReason', 'string', '—', '停用的原因。滑過或用方向鍵停到該項時顯示，按 Enter 不會執行'],
                ['Item', 'asChild', 'boolean', 'false', <>選單項本身是連結時用，把 <code>{'<a href="/settings">設定</a>'}</code> 包進來。長相和一般選單項相同</>],
                ['Item', 'selected', 'boolean', '—', '標示目前的選項，選完就關'],
                ['SubTrigger', 'value', 'string', '—', '子選單目前狀態文字（如 "深色"）'],
                ['SubTrigger', 'badge', 'ReactNode', '—', '子選單狀態 badge'],
                ['CheckboxItem', 'indicator', "'checkbox' | 'switch'", "'checkbox'", '前置勾選框或列尾開關'],
                ['CheckboxItem', 'checked', "boolean | 'indeterminate'", '—', '開關只接受 true 或 false'],
                ['CheckboxItem', 'checkboxColor', 'MenuItemProps["checkboxColor"]', '—', <>只用於勾選框，例如行事曆的顏色圖例。畫面見 SelectMenu 的<StoryLink kind="Design System/Components/SelectMenu/展示" name="按鈕觸發">按鈕觸發</StoryLink></>],
                ['RadioGroup', 'value', 'string', '—', '目前選中的選項值'],
                ['RadioGroup', 'onValueChange', '(value: string) => void', '—', '改選另一項時通知'],
                ['RadioItem', 'value', 'string', '—', '這一項的值，必填'],
                ['RadioItem', 'onSelect', '(event: Event) => void', '—', <>選完就關。要留著繼續調，傳 <code>{'(e) => e.preventDefault()'}</code></>],
              ].map(([comp, p, t, d, desc], i) => (
                <tr key={i}><Td>{comp}</Td><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
              ))}
            </tbody>
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. 元件檢閱器
   ═══════════════════════════════════════════════════════════════════════════ */

const Z = {
  pad:    ZONE_COLORS.lime,
  icon:   ZONE_COLORS.blue,
  gap:    ZONE_COLORS.amber,
  label:  ZONE_COLORS.purple,
  suffix: ZONE_COLORS.magenta,
  dim:    ZONE_COLORS.dim,
}

type ItemMode = 'item' | 'checkbox' | 'subTrigger'

const InspectorInner = () => {
  const [size, setSize] = useState<SizeKey>('md')
  const [itemMode, setItemMode] = useState<ItemMode>('item')
  const [danger, setDanger] = useState(false)
  const [pickedState, setState] = useState<StateKey>('default')
  // 有子選單的項目不停用(dropdown-menu.spec.md):選了停用再切過去,就回到 default
  const canDisable = itemMode !== 'subTrigger'
  const state = !canDisable && pickedState === 'disabled' ? 'default' : pickedState

  const canDanger = itemMode === 'item'
  useEffect(() => { if (!canDanger) setDanger(false) }, [canDanger])
  const hasDanger = danger && canDanger

  const s = SIZE_SPECS[size]

  // Checkbox active/selected: bg stays --surface-raised (no bg change), checkbox shows checked
  // Item active/selected: bg-neutral-selected;subTrigger 子選單開著: bg-neutral-hover
  const colors = hasDanger
    ? DANGER_ITEM_MAP[state]
    : ITEM_TOKEN_MAP[itemMode][state]

  const isSelected = state === 'active/selected'
  // Whether the checkbox is visually checked in the preview
  const isCheckboxChecked = itemMode === 'checkbox' && isSelected

  // Suffix gap info
  const suffixGapToken = itemMode === 'subTrigger' ? 'gap-1' : 'gap-2'
  const suffixGapPx = itemMode === 'subTrigger' ? '4px' : '8px'
  const suffixContent = itemMode === 'subTrigger' ? 'value + ChevronRight' : 'badge + endIcon'

  return (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      {/* Controls — 互斥切換消費 SegmentedControl(segmented-control.spec.md「何時用」2–5 個互斥選項;
          取代手刻 Tab:它靜止借 neutral-hover、hover 借 neutral-active,是 color.spec.md 成對 token 的錯配) */}
      <WideFigure aria-label="檢閱器的切換">
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center gap-2">
            <SpecLabel className="w-16 shrink-0">Size</SpecLabel>
            <SegmentedControl size="sm" aria-label="Size" value={size} onValueChange={(v) => setSize(v as SizeKey)}>
              {(['sm', 'md', 'lg'] as const).map((sz) => <SegmentedControlItem key={sz} value={sz}>{sz}</SegmentedControlItem>)}
            </SegmentedControl>
          </div>
          <div className="flex items-center gap-2">
            <SpecLabel className="w-16 shrink-0">Item</SpecLabel>
            <SegmentedControl size="sm" aria-label="Item" value={itemMode} onValueChange={(v) => setItemMode(v as ItemMode)}>
              {(['item', 'checkbox', 'subTrigger'] as const).map((m) => <SegmentedControlItem key={m} value={m}>{m}</SegmentedControlItem>)}
            </SegmentedControl>
          </div>
          <div className="flex items-center gap-2">
            <SpecLabel className="w-16 shrink-0">Danger</SpecLabel>
            {/* 停用項用元件自身 disabled(segmented-control.spec.md「disabled」);停用項不得是當前值 → value 取 hasDanger */}
            <SegmentedControl size="sm" aria-label="Danger" value={hasDanger ? 'on' : 'off'} onValueChange={(v) => setDanger(v === 'on')}>
              <SegmentedControlItem value="off">off</SegmentedControlItem>
              <SegmentedControlItem value="on" disabled={!canDanger}>on</SegmentedControlItem>
            </SegmentedControl>
            {!canDanger && <SpecLabel>僅限 Item</SpecLabel>}
          </div>
          <div className="flex items-center gap-2">
            <SpecLabel className="w-16 shrink-0">State</SpecLabel>
            <SegmentedControl size="sm" aria-label="State" value={state} onValueChange={(v) => setState(v as StateKey)}>
              {STATES.map((st) => <SegmentedControlItem key={st} value={st} disabled={st === 'disabled' && !canDisable}>{st}</SegmentedControlItem>)}
            </SegmentedControl>
            {!canDisable && <SpecLabel className="shrink-0">active/selected 是子選單開著的樣子。有子選單的項目不停用</SpecLabel>}
          </div>
        </div>
      </WideFigure>

      {/* Preview + Panel */}
      <div className="spec-inspector flex gap-[var(--layout-space-loose)] items-start">
        {/* Left: preview + blueprint */}
        <div className="flex flex-col gap-[var(--layout-space-loose)] min-w-[380px]">
          {/* 靜態預覽:外框照 Menu 的設計預覽(role="group"),裡面是真的 MenuGroup 與 MenuItem */}
          <div className="p-[var(--layout-space-loose)] rounded-md bg-canvas border border-divider">
            <div role="group" aria-label="選單預覽" className="overflow-hidden rounded-lg border border-border bg-surface-raised"
              style={{ boxShadow: 'var(--elevation-200)', minWidth: 220 }}>
              {itemMode === 'item' && (
                <>
                  <MenuGroup>
                    <SampleRow size={size} state={state} danger={hasDanger} selected={isSelected} startIcon={Copy} endContent={shortcutHint('⌘C')}>複製</SampleRow>
                    <SampleRow size={size} state="default" startIcon={Pencil} endContent={shortcutHint('⌘E')}>編輯</SampleRow>
                  </MenuGroup>
                  {hasDanger && (
                    <MenuGroup>
                      <SampleRow size={size} state={state} danger selected={isSelected} startIcon={Trash2} endContent={shortcutHint('⌘⌫')}>刪除</SampleRow>
                    </MenuGroup>
                  )}
                </>
              )}
              {itemMode === 'checkbox' && (
                <MenuGroup>
                  <SampleRow size={size} state={state} checkbox checked={isSelected}>狀態</SampleRow>
                  <SampleRow size={size} state="default" checkbox>最近活動</SampleRow>
                </MenuGroup>
              )}
              {itemMode === 'subTrigger' && (
                <MenuGroup>
                  {/* 子選單開著時沿用滑過的底色 */}
                  <SampleRow size={size} state={state} highlighted={state === 'hover' || isSelected} startIcon={Monitor}
                    endContent={
                      <div className="flex items-center gap-1">
                        <span className="text-fg-muted">深色</span>
                        <ChevronRight size={s.icon} className="text-fg-muted" />
                      </div>
                    }>主題</SampleRow>
                </MenuGroup>
              )}
            </div>
          </div>

          {/* Blueprint */}
          <div className="flex flex-col gap-2">
            <SpecLabel as="div" className="flex items-center gap-4">
              {[
                { c: Z.pad, l: '左右內距' },
                ...(itemMode === 'checkbox' ? [{ c: Z.icon, l: 'Checkbox' }] : [{ c: Z.icon, l: 'Icon' }]),
                { c: Z.gap, l: 'Gap' },
                { c: Z.label, l: 'Label' },
                ...(itemMode !== 'checkbox' ? [{ c: Z.suffix, l: 'Suffix' }] : []),
              ].map(({ c, l }) => (
                <span key={l} className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm" style={{ background: c.bg, border: `1px dashed ${c.border}` }} />
                  <SpecLabel strong style={{ color: c.text }}>{l}</SpecLabel>
                </span>
              ))}
            </SpecLabel>
            <WideFigure aria-label="尺寸示意圖">
              <div className="flex w-max items-center">
                <div className="flex shrink-0 items-center rounded-md overflow-hidden" style={{ height: 52, outline: `2px solid ${Z.dim.outline}` }}>
                  <BpZone w={44} color={Z.pad} label="px-3" sub="12px" />
                  <BpZone w={44} color={Z.icon} label={`${s.icon}px`} sub={itemMode === 'checkbox' ? 'checkbox' : 'icon'} />
                  <BpZone w={32} color={Z.gap} label="gap-2" sub="8px" />
                  <BpZone w={56} color={Z.label} label="Label" sub={s.fontToken} />
                  {itemMode !== 'checkbox' && (
                    <>
                      <BpZone w={24} color={Z.gap} label="auto" sub="ml-auto" />
                      <BpZone w={56} color={Z.suffix} label={suffixGapToken} sub={`${suffixGapPx} ${suffixContent}`} />
                    </>
                  )}
                  <BpZone w={44} color={Z.pad} label="px-3" sub="12px" />
                </div>
                <div className="ml-3 flex shrink-0 items-center" style={{ height: 52 }}>
                  <svg width="10" height="52" className="shrink-0">
                    <line x1="5" y1="2" x2="5" y2="50" stroke={Z.dim.text} strokeWidth="1" />
                    <line x1="1" y1="2" x2="9" y2="2" stroke={Z.dim.text} strokeWidth="1.5" />
                    <line x1="1" y1="50" x2="9" y2="50" stroke={Z.dim.text} strokeWidth="1.5" />
                  </svg>
                  <div className="ml-1.5"><TkVal token={s.heightToken} value={<LivePx length={s.heightToken} />} /></div>
                </div>
              </div>
            </WideFigure>
            <ExampleCaption>
              py = (field-height − 一行文字高度) / 2 — 單行時總高度等於同 size 的 Button / Input
            </ExampleCaption>
          </div>
        </div>

        {/* Right: inspect panel */}
        <div className="w-[300px] shrink-0 border border-divider rounded-md bg-surface overflow-hidden">
          <div className="px-4 py-2.5 border-b border-divider bg-neutral-hover">
            <SpecLabel tone="foreground" strong>Inspect</SpecLabel>
          </div>

          {/* COLOR */}
          <div className="px-4 py-1">
            <PropGroupTitle>Color</PropGroupTitle>
            <PropRow label="Fill"><TokenValue value={colors.bg} /></PropRow>
            <PropRow label="Text"><TokenValue value={colors.text} /></PropRow>
            <PropRow label="Stroke"><TokenValue value={colors.border} /></PropRow>
            {hasDanger && state !== 'disabled' && <PropRow label="Danger"><SpecLabel>圖示與文字都用 --error</SpecLabel></PropRow>}
            {isCheckboxChecked && <PropRow label="Checkbox"><SpecLabel>checked — bg-primary border-primary</SpecLabel></PropRow>}
          </div>

          {/* LAYOUT */}
          <div className="px-4 py-1">
            <PropGroupTitle>Layout</PropGroupTitle>
            <PropRow label="Item 高度" dot={Z.dim.text}><TkVal token={s.heightToken} value={<><LivePx length={s.heightToken} />（一行）</>} /></PropRow>
            <PropRow label="Padding-y"><TkVal token={`calc((${s.heightToken} − 一行文字高度) / 2)`} /></PropRow>
            <PropRow label="Padding-x" dot={Z.pad.text}><TkVal token="px-3" value="12px" /></PropRow>
            <PropRow label="Gap" dot={Z.gap.text}><TkVal token="gap-2" value="8px" /></PropRow>
            <PropRow label="Icon" dot={Z.icon.text}>{s.icon}px</PropRow>
            {itemMode !== 'checkbox' && (
              <PropRow label="Suffix Gap" dot={Z.suffix.text}><TkVal token={suffixGapToken} value={`${suffixGapPx} — ${suffixContent}`} /></PropRow>
            )}
            <PropRow label="Prefix 對齊"><TkVal token="一行文字高度" value="items-center" /></PropRow>
          </div>

          {/* TYPOGRAPHY */}
          <div className="px-4 py-1 pb-3">
            <PropGroupTitle>Typography</PropGroupTitle>
            <PropRow label="Font"><TkVal token={s.fontToken} value={s.font} /></PropRow>
            <PropRow label="Line-h"><TkVal token="leading-compact" value="1.3" /></PropRow>
            <PropRow label="Shortcut"><TkVal token="text-caption" value="12px" /></PropRow>
          </div>

        </div>
      </div>
    </div>
  )
}

export const Inspector = {
  name: '元件檢閱器',
  render: () => (
    <ExampleSection title="元件檢閱器" description={<>切換尺寸與項目類型，查看對應的 token。列高是目前密度的數值。浮層的底色、圓角與間距固定，見<StoryLink kind="Design System/Components/DropdownMenu/設計規格" name="色彩對照表">色彩對照表</StoryLink>和<StoryLink kind="Design System/Components/DropdownMenu/設計規格" name="尺寸對照表">尺寸對照表</StoryLink>。</>}>
      <InspectorInner />
    </ExampleSection>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. 色彩對照表
   ═══════════════════════════════════════════════════════════════════════════ */

/** 其他選單(ContextMenu、SelectMenu、PeoplePicker…)的列用同一組顏色,連到這裡查 */
const COLOR_ROWS: { type: string; tokens: Record<StateKey, ColorSpec>; icon?: LucideIcon; label: string; danger?: boolean }[] = [
  { type: 'item', tokens: ITEM_TOKEN_MAP.item, icon: Copy, label: '複製' },
  { type: 'checkbox', tokens: ITEM_TOKEN_MAP.checkbox, label: '優先順序' },
  { type: 'item + danger', tokens: DANGER_ITEM_MAP, icon: Trash2, label: '刪除', danger: true },
]

export const ColorMatrix = {
  name: '色彩對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="選項" description={<>一般項目選中後換底色，勾選項只變勾選框。已選的列滑過時，底色不變。危險項目的圖示和文字都用 <code>text-error</code>，停用時改用 <code>fg-disabled</code>。</>}>
        <DocTable>
            <thead><tr><Th>Item 類型</Th>{STATES.map((st) => <Th key={st}>{st}</Th>)}</tr></thead>
            <tbody>
              {COLOR_ROWS.map(({ type, tokens, icon, label, danger }) => (
                <tr key={type}>
                  <Td mono>{type}</Td>
                  {STATES.map((st) => {
                    const isCheckbox = type === 'checkbox'
                    const selected = st === 'active/selected'
                    const checked = isCheckbox && selected
                    return (
                      <Td key={st} className="min-w-[160px]">
                        <div className="overflow-hidden rounded border border-border bg-surface-raised">
                          <SampleRow state={st} danger={danger} startIcon={icon} checkbox={isCheckbox} checked={checked} selected={!isCheckbox && selected}>{label}</SampleRow>
                        </div>
                        {checked
                          ? <TokenAnnotation colors={{ ...tokens[st], checkbox: '--primary' }} rows={CHECKED_ROWS} />
                          : <TokenAnnotation colors={tokens[st]} />}
                      </Td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection title="圖示、說明、列尾與群組標題" description={<>項目停用時，列上的圖示和文字都改用 <code>fg-disabled</code>。</>}>
        <DocTable>
            <thead><tr><Th>元素</Th><Th>顏色</Th><Th>範例</Th></tr></thead>
            <tbody>
              {[
                ['前置圖示', '--foreground', '「複製」前面的圖示。危險項目跟名稱一起變紅'],
                ['說明', '--fg-secondary', '名稱下方那一行'],
                ['箭頭與外開圖示', '--fg-muted', '子選單的箭頭、另開視窗'],
                ['目前的值', '--fg-muted', '「列密度」右側的值'],
                ['快捷鍵', '--fg-muted', '⌘C、⌘E'],
                ['群組標題', '--fg-secondary', '「可見欄位」'],
              ].map(([role, token, ex]) => (
                <tr key={role}><Td>{role}</Td><Td mono><TokenValue value={token} /></Td><Td>{ex}</Td></tr>
              ))}
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection title="浮層" description="背景不透明，避免底層透出。">
        <DocTable>
            <thead><tr><Th>元素</Th><Th>Token</Th></tr></thead>
            <tbody>
              <tr><Td>背景</Td><Td mono><TokenValue value="--surface-raised" /></Td></tr>
              <tr><Td>邊框</Td><Td mono><TokenValue value="--border" /></Td></tr>
              <tr><Td>分隔線</Td><Td mono><TokenValue value="--divider" /></Td></tr>
              <tr><Td>陰影</Td><Td mono>--elevation-200</Td></tr>
            </tbody>
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   4. 尺寸對照表
   ═══════════════════════════════════════════════════════════════════════════ */

const SIZES: SizeKey[] = ['sm', 'md', 'lg']

/** 一個尺寸一份選單;勾選框和開關都能切,選單維持開啟 */
const ControlSizePreview = ({ size }: { size: SizeKey }) => {
  const [showPriority, setShowPriority] = useState(true)
  const [showDueDate, setShowDueDate] = useState(false)
  const [fullWidth, setFullWidth] = useState(true)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="tertiary" size={size} endIcon={ChevronDown}>檢視</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent size={size}>
        <DropdownMenuGroup>
          <DropdownMenuCheckboxItem checked={showPriority} onCheckedChange={setShowPriority}>優先順序</DropdownMenuCheckboxItem>
          <DropdownMenuCheckboxItem checked={showDueDate} onCheckedChange={setShowDueDate}>截止日</DropdownMenuCheckboxItem>
        </DropdownMenuGroup>
        <DropdownMenuGroup>
          <DropdownMenuCheckboxItem indicator="switch" startIcon={Monitor} checked={fullWidth} onCheckedChange={setFullWidth}>全寬顯示</DropdownMenuCheckboxItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// @overlay-open-skip: 規格表頁,各尺寸的選單按了才開;選單打開的樣子由 dropdown-menu.stories.tsx 的 OpenSnapshot(defaultOpen)負責,三個同時打開會互相蓋住也蓋住表
export const SizeMatrix = {
  name: '尺寸對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="列、勾選框與開關" description={<><code>size</code> 寫在 Content，每一列一起套用。列高隨密度調整，下表是目前密度的數值。勾選框在列首，開關在列尾。單選沒有勾選框，用底色標示選中的那一項。</>}>
        <DocTable>
            <thead><tr>
              <Th>屬性</Th>
              {SIZES.map((sz) => <Th key={sz}>{sz}{sz === 'md' ? '（預設）' : ''}</Th>)}
            </tr></thead>
            <tbody>
              {([
                ['列高（一行）', (s) => s.heightToken, (s) => <LivePx length={s.heightToken} />],
                ['上下內距', () => '(列高 − 一行文字高度) / 2'],
                ['名稱字級', (s) => s.fontToken, (s) => s.font],
                ['行高', () => 'leading-compact', () => '1.3'],
                ['圖示', (s) => `${s.icon}px`],
                ['勾選框（邊長）', (s) => s.checkboxSize],
                ['開關（高 × 寬）', (s) => s.switchSize],
              ] as [string, (s: SizeSpec) => string, ((s: SizeSpec) => ReactNode)?][]).map(([label, main, sub]) => (
                <tr key={label}>
                  <Td>{label}</Td>
                  {SIZES.map((sz) => (
                    <Td key={sz} mono>
                      <div>{main(SIZE_SPECS[sz])}</div>
                      {sub && <SpecLabel as="div">{sub(SIZE_SPECS[sz])}</SpecLabel>}
                    </Td>
                  ))}
                </tr>
              ))}
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection title="浮層寬高與間距" description="三種尺寸共用。">
        <DocTable>
            <thead><tr><Th>屬性</Th><Th>Token</Th><Th>值</Th></tr></thead>
            <tbody>
              {[
                ['最小寬度', 'max(180px, trigger-width)', '觸發元件寬度，至少 180px'],
                ['高度上限', 'maxHeight', '不超過可用高度，超出時捲動'],
                ['距離觸發器', 'sideOffset', '8px'],
                ['容器內距', 'py-2', '上下各 8px'],
                ['圓角', 'rounded-lg', '8px'],
                ['邊框', 'border', '1px'],
                ['分隔線', 'my-2 h-0 border-t', '上下各留 8px，粗 1px'],
              ].map(([attr, token, val]) => (
                <tr key={attr}><Td>{attr}</Td><Td mono>{token}</Td><Td>{val}</Td></tr>
              ))}
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection title="預覽" description="打開選單，對照列高、圖示、勾選框和開關的大小。">
        <div className="flex gap-6 items-start max-md:flex-wrap">
          {SIZES.map((sz) => (
            <div key={sz} className="flex flex-col gap-2 items-start">
              <SpecLabel strong mono>{sz}</SpecLabel>
              <ControlSizePreview size={sz} />
            </div>
          ))}
        </div>
      </ExampleSection>
    </ExampleStack>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   5. 狀態行為 — 開合動畫、選完是否收起
   ═══════════════════════════════════════════════════════════════════════════ */

export const StateBehavior = {
  name: '狀態行為',
  render: () => (
    <ExampleStack>
      <ExampleSection title="開啟與收起" description={<>開啟時淡入，從 95% 放大至原尺寸，依方向滑入 8 px。收起時淡出並縮至 95%。兩者都用 <code>--motion-duration-overlay</code>（150 ms），縮放原點為 <code className="max-md:whitespace-normal">--radix-dropdown-menu-content-transform-origin</code>。實際開關見展示的<StoryLink kind="Design System/Components/DropdownMenu/展示" name="基本">基本</StoryLink>。</>} />

      <ExampleSection title="選完是否收起" paragraph>
        <DocText>執行一般動作、選了單選項之後收起選單。<StoryLink kind="Design System/Components/DropdownMenu/展示" name="勾選項">勾選</StoryLink>和開關立即生效，選單維持開啟。單選要留著繼續調（例如列密度），在每一項傳 <code>{'onSelect={(e) => e.preventDefault()}'}</code>。滑過<StoryLink kind="Design System/Components/DropdownMenu/展示" name="子選單">子選單入口</StoryLink>約 100 ms 後展開，上一層保持開啟。</DocText>
        <DocText>各種關閉方式的焦點移動見<StoryLink kind="Design System/Components/DropdownMenu/設計規格" name="無障礙與鍵盤">鍵盤操作</StoryLink>。</DocText>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleSection title="無障礙設計" paragraph>
      <TutorialList>
        <li>用 Tab 移到觸發按鈕，按 Enter、空白鍵或向下鍵開啟。</li>
        <li>上下鍵移動，輸入首字跳到相符項目。Home、End 移到第一項或最後一項，PageUp、PageDown 也可以。</li>
        <li>按 Enter 或空白鍵選擇。執行一般動作後，焦點回到觸發按鈕。</li>
        <li>停用的項目有寫原因時，方向鍵會停在上面並顯示原因，按 Enter 不會執行。沒寫原因就直接跳過。</li>
        <li>向右鍵進入子選單，向左鍵回到上一層的入口。</li>
        <li>Esc 每次只關閉一層，關閉主選單後焦點回到觸發按鈕。</li>
        <li>Tab 或 Shift+Tab 一次收起所有層，移到觸發按鈕的下一站或上一站。點選單外部則把焦點留在點擊處。</li>
      </TutorialList>
      <DocText>用鍵盤移動時，焦點框標示目前項目。滑鼠移過時，項目以底色標示。</DocText>
      <DocText>完整 ARIA 細節參考 <a href="https://www.radix-ui.com/primitives/docs/components/dropdown-menu#accessibility" target="_blank" rel="noreferrer">Radix Accessibility 文件</a>。</DocText>
    </ExampleSection>
  ),
}
