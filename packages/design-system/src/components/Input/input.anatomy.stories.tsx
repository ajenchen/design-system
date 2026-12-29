// @anatomy-rationale:
//   ColorMatrix N/A — 底色、文字、邊框和圖示是輸入欄位共用的外框色(field-controls.spec.md「Mode」)，對照見 Field 設計規格「色彩對照表」。
//   StateBehavior 只留輸入框自己的行為 — 錯誤時的邊框、停用後隱藏尾端操作是輸入欄位共用的，對照見 Field 設計規格「色彩對照表」。
//   SizeMatrix N/A — 高度、內距、字級和圖示是輸入欄位共用的尺寸(field-controls.spec.md「Size」)，對照見 Field 設計規格「尺寸對照表」。
import type { Meta } from '@storybook/react-vite'
import { useState, useEffect } from 'react'
import * as React from 'react'
import { Search, Mail, X } from 'lucide-react'
import { Input } from './input'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { BpZone, DocTable, type FieldSizeSpec as SizeSpec, INPUT_ZONES as Z, PropGroupTitle, PropRow, SpecLabel, Swatch, Td, Th, TkVal } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { WideFigure } from '@/design-system/stories-helpers/examples/document'
import { ExampleSection, ExampleStack, StoryLink, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ExampleCaption } from '@/design-system/stories-helpers/examples/example-captions'

const meta: Meta = {
  title: 'Design System/Components/Input/設計規格',
  parameters: { layout: 'padded' },
}
export default meta

/* ═══════════════════════════════════════════════════════════════════════════
   Types & Data
   ═══════════════════════════════════════════════════════════════════════════ */

type ModeKey = 'edit' | 'view' | 'readonly' | 'disabled'
type StateKey = 'default' | 'error' | 'disabled'
type SizeKey = 'sm' | 'md' | 'lg'
type ColorSpec = { bg: string; text: string; border: string; placeholder: string }

const MODES: ModeKey[] = ['edit', 'view', 'readonly', 'disabled']
const SIZES: SizeKey[] = ['sm', 'md', 'lg']

const COLOR_MAP: Record<ModeKey, Partial<Record<StateKey, ColorSpec>>> = {
  edit: {
    default:  { bg: '--surface',      text: '--foreground',  border: '--border',        placeholder: '--fg-muted' },
    error:    { bg: '--surface',      text: '--foreground',  border: '--error',         placeholder: '--fg-muted' },
    disabled: { bg: '--bg-disabled',  text: '--fg-disabled', border: 'transparent',     placeholder: '--fg-disabled' },
  },
  view: {
    default:  { bg: 'transparent',    text: '--foreground',  border: 'transparent',     placeholder: '--fg-muted' },
  },
  readonly: {
    default:  { bg: '--bg-readonly',  text: '--foreground',  border: 'transparent',     placeholder: '--fg-muted' },
  },
  disabled: {
    default:  { bg: '--bg-disabled',  text: '--fg-disabled', border: 'transparent',     placeholder: '--fg-disabled' },
  },
}

const SIZE_SPECS: Record<SizeKey, SizeSpec> = {
  sm: { heightToken: 'h-field-sm', height: '28px', pxToken: 'px-[var(--field-px)]', px: 12, gapToken: 'gap-2', gap: 8, fontToken: 'text-body',    font: '14px', icon: 16, actionHover: 18 },
  md: { heightToken: 'h-field-md', height: '32px', pxToken: 'px-[var(--field-px)]', px: 12, gapToken: 'gap-2', gap: 8, fontToken: 'text-body',    font: '14px', icon: 16, actionHover: 18 },
  lg: { heightToken: 'h-field-lg', height: '36px', pxToken: 'px-[var(--field-px)]', px: 12, gapToken: 'gap-2', gap: 8, fontToken: 'text-body-lg', font: '16px', icon: 20, actionHover: 22 },
}

const TokenValue = ({ value }: { value: string }) => (
  <span className="inline-flex items-center gap-2"><Swatch value={value} size="md" /><span>{value}</span></span>
)

// 尾端「清除」真的會清空(F-S2「畫面上看得到的按鈕都要能動」):自帶一份值,有值才出現 ×(同 input.spec.md「endAction 的常見模式」清除搜尋)
function ClearableInput({ defaultValue = '', ...rest }: Omit<React.ComponentProps<typeof Input>, 'value' | 'onChange' | 'endAction' | 'defaultValue'> & { defaultValue?: string }) {
  const [value, setValue] = useState(defaultValue)
  return <Input {...rest} value={value} onChange={(e) => setValue(e.target.value)} endAction={value ? { icon: X, label: '清除', onClick: () => setValue('') } : undefined} />
}

/* ═══════════════════════════════════════════════════════════════════════════
   1. 元件總覽
   ═══════════════════════════════════════════════════════════════════════════ */

export const Overview = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection title="欄位結構" description="輸入搜尋詞後，按右側的清除鈕。文字區會自動填滿剩餘寬度。">
        <ClearableInput width={280} defaultValue="無線耳機" startIcon={Search} aria-label="搜尋商品" />
        <SpecLabel as="div" className="flex w-[280px] max-w-full items-center justify-between">
          {[
            { name: '前置圖示', prop: 'startIcon', color: 'info' },
            { name: '輸入文字', prop: 'value', color: 'success' },
            { name: '尾端操作', prop: 'endAction', color: 'error' },
          ].map((part) => (
            <div key={part.prop} className="flex flex-col items-center">
              <span className="rounded-md" style={{ backgroundColor: `var(--${part.color}-subtle)` }}>{part.name}</span>
              <code className="text-fg-secondary">{part.prop}</code>
            </div>
          ))}
        </SpecLabel>
      </ExampleSection>

      {/* Props table */}
      <ExampleSection title="屬性">
        <DocTable aria-label="Input 屬性表">
            <thead><tr><Th>屬性</Th><Th>型別</Th><Th>預設</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['mode', "'edit' | 'view' | 'readonly' | 'disabled'", "'edit'", '指定模式優先。未指定時依序看停用狀態、Field 的檢視或唯讀模式與 readOnly。檢視時字太長以省略號截斷，滑過可看全文'],
                ['variant', "'default'", "'default'", '標準欄位外觀'],
                ['error', 'boolean', 'false', '編輯時顯示紅框，輸入元素帶 aria-invalid'],
                ['size', "'sm' | 'md' | 'lg'", "'md'", '與同尺寸按鈕等高'],
                ['startIcon', 'LucideIcon', '—', '表示欄位用途，優先於 startContent'],
                ['startContent', 'ReactNode', '—', '補充這筆資料的資訊，編輯時隱藏'],
                ['endAction', 'InlineActionConfig | InlineActionConfig[]', '—', '編輯時顯示一個或多個操作，可個別停用'],
                ['endSlot', 'ReactNode', '—', '自訂尾端內容，優先於 endAction'],
                ['loading', 'boolean', 'false', '載入指示取代尾端操作，仍可輸入文字'],
                ['width', "'fill' | 'hug' | number", "'fill'", '撐滿、跟隨內容或指定像素寬度'],
                ['showPlaceholderWhenDisabled', 'boolean', 'false', '停用又沒有值時顯示自己寫的 placeholder，不顯示「-」。提示字要說明為什麼還不能填，並在程式碼寫下理由'],
                ['maxLength', 'number', '—', '字數上限，預設達上限就停止輸入'],
                ['showCount', 'boolean', 'false', '顯示字數，檢視模式隱藏'],
                ['allowOverLimit', 'boolean', 'false', '允許超過上限，離開欄位或送出時顯示錯誤'],
              ].map(([p, t, d, desc]) => (
                <tr key={p}><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
              ))}
            </tbody>
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. 元件檢閱器 — Interactive Inspector
   ═══════════════════════════════════════════════════════════════════════════ */

const InspectorInner = () => {
  const [mode, setMode] = useState<ModeKey>('edit')
  const [size, setSize] = useState<SizeKey>('md')
  const [error, setError] = useState(false)
  const [hasStartIcon, setHasStartIcon] = useState(false) // 一開始 = 元件預設:沒有圖示和清除鈕
  const [hasEndAction, setHasEndAction] = useState(false)
  const [loading, setLoading] = useState(false)
  // 檢閱器的「清除」真的會清空(F-S2):值由這裡持有,各 mode 共用同一份
  const [inspectValue, setInspectValue] = useState('無線降噪耳機')

  const isEdit = mode === 'edit'
  useEffect(() => { if (!isEdit) setError(false) }, [isEdit])
  // 轉圈佔清除鈕的位置(input.spec.md「Loading」):結構圖與右側規格只列這一刻真的在的那一個
  const showLoading = loading && isEdit
  const showEndAction = hasEndAction && isEdit && !loading

  const s = SIZE_SPECS[size]
  const colorState: StateKey = !isEdit ? 'default' : error ? 'error' : 'default'
  const colors = mode === 'disabled'
    ? COLOR_MAP.edit.disabled!
    : COLOR_MAP[mode][colorState]!

  return (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      {/* Controls — 互斥切換消費 SegmentedControl(segmented-control.spec.md「何時用」2–5 個互斥選項;
          取代手刻 Tab:它靜止借 neutral-hover、hover 借 neutral-active,是 color.spec.md 成對 token 的錯配) */}
      <WideFigure aria-label="檢閱器的切換">
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center gap-2">
            <SpecLabel className="w-16 shrink-0">模式</SpecLabel>
            <SegmentedControl size="sm" aria-label="模式" value={mode} onValueChange={(v) => setMode(v as ModeKey)}>
              {MODES.map((m) => <SegmentedControlItem key={m} value={m}>{m}</SegmentedControlItem>)}
            </SegmentedControl>
          </div>
          <div className="flex items-center gap-2">
            <SpecLabel className="w-16 shrink-0">尺寸</SpecLabel>
            <SegmentedControl size="sm" aria-label="尺寸" value={size} onValueChange={(v) => setSize(v as SizeKey)}>
              {SIZES.map((sz) => <SegmentedControlItem key={sz} value={sz}>{sz}</SegmentedControlItem>)}
            </SegmentedControl>
          </div>
          <div className="flex items-center gap-2">
            <SpecLabel className="w-16 shrink-0">錯誤</SpecLabel>
            {/* 停用項用元件自身 disabled(segmented-control.spec.md「disabled」);停用項不得是當前值 → value 取實際生效值 */}
            <SegmentedControl size="sm" aria-label="錯誤" value={error && isEdit ? 'on' : 'off'} onValueChange={(v) => setError(v === 'on')}>
              <SegmentedControlItem value="off">off</SegmentedControlItem>
              <SegmentedControlItem value="on" disabled={!isEdit}>on</SegmentedControlItem>
            </SegmentedControl>
            {!isEdit && <SpecLabel>僅 edit 模式</SpecLabel>}
          </div>
          <div className="flex items-center gap-2">
            <SpecLabel className="w-16 shrink-0">startIcon</SpecLabel>
            <SegmentedControl size="sm" aria-label="startIcon" value={hasStartIcon ? 'on' : 'off'} onValueChange={(v) => setHasStartIcon(v === 'on')}>
              <SegmentedControlItem value="off">off</SegmentedControlItem>
              <SegmentedControlItem value="on">on</SegmentedControlItem>
            </SegmentedControl>
          </div>
          <div className="flex items-center gap-2">
            <SpecLabel className="w-16 shrink-0">endAction</SpecLabel>
            {/* 同上:停用項不得是當前值 → value 取實際生效值(預覽也是 hasEndAction && isEdit) */}
            <SegmentedControl size="sm" aria-label="endAction" value={hasEndAction && isEdit ? 'on' : 'off'} onValueChange={(v) => setHasEndAction(v === 'on')}>
              <SegmentedControlItem value="off">off</SegmentedControlItem>
              <SegmentedControlItem value="on" disabled={!isEdit}>on</SegmentedControlItem>
            </SegmentedControl>
            {!isEdit && <SpecLabel>僅 edit 模式</SpecLabel>}
          </div>
          <div className="flex items-center gap-2">
            <SpecLabel className="w-16 shrink-0">loading</SpecLabel>
            {/* 載入指示佔 endAction 的位置(input.spec.md「Loading」):開著時預覽裡的清除鈕換成轉圈,文字照樣可改 */}
            <SegmentedControl size="sm" aria-label="loading" value={loading && isEdit ? 'on' : 'off'} onValueChange={(v) => setLoading(v === 'on')}>
              <SegmentedControlItem value="off">off</SegmentedControlItem>
              <SegmentedControlItem value="on" disabled={!isEdit}>on</SegmentedControlItem>
            </SegmentedControl>
            {!isEdit && <SpecLabel>僅 edit 模式</SpecLabel>}
          </div>
        </div>
      </WideFigure>

      {/* Preview + Panel */}
      <div className="spec-inspector flex flex-wrap gap-[var(--layout-space-loose)] items-start">
        {/* Left: preview + blueprint */}
        <div className="flex flex-col gap-[var(--layout-space-loose)] min-w-[380px]">
          <div className="p-[var(--layout-space-loose)] rounded-md bg-canvas border border-divider flex items-center justify-center">
            <Input
              mode={mode}
              size={size}
              error={error}
              loading={loading && isEdit}
              aria-label="商品名稱（互動檢閱器）"
              startIcon={hasStartIcon ? Search : undefined}
              endAction={hasEndAction && isEdit ? { icon: X, label: '清除', disabled: !inspectValue, onClick: () => setInspectValue('') } : undefined}
              value={inspectValue}
              onChange={(e) => setInspectValue(e.target.value)}
              width={288}
            />
          </div>

          {/* Blueprint */}
          <div className="flex flex-col gap-2">
            <SpecLabel as="div" className="flex items-center gap-4">
              {[
                { c: Z.pad, l: '左右內距' },
                ...(hasStartIcon ? [{ c: Z.icon, l: 'startIcon' }] : []),
                { c: Z.gap, l: '元素間距' },
                { c: Z.input, l: 'input' },
                ...(showEndAction ? [{ c: Z.action, l: 'endAction' }] : []),
                ...(showLoading ? [{ c: Z.action, l: 'loading' }] : []),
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
                  <BpZone w={44} color={Z.pad} label="內距" sub={`${s.px}px`} />
                  {hasStartIcon && (
                    <>
                      <BpZone w={44} color={Z.icon} label={`${s.icon}px`} sub="icon" />
                      <BpZone w={32} color={Z.gap} label={s.gapToken} sub={`${s.gap}px`} />
                    </>
                  )}
                  <BpZone w={80} color={Z.input} label="flex-1" sub="input" />
                  {(showEndAction || showLoading) && (
                    <>
                      <BpZone w={32} color={Z.gap} label={s.gapToken} sub={`${s.gap}px`} />
                      <BpZone w={44} color={Z.action} label={`${s.icon}px`} sub={showLoading ? 'loading' : 'action'} />
                    </>
                  )}
                  <BpZone w={44} color={Z.pad} label="內距" sub={`${s.px}px`} />
                </div>
                <div className="ml-3 flex shrink-0 items-center" style={{ height: 52 }}>
                  <svg width="10" height="52" className="shrink-0">
                    <line x1="5" y1="2" x2="5" y2="50" stroke={Z.dim.text} strokeWidth="1" />
                    <line x1="1" y1="2" x2="9" y2="2" stroke={Z.dim.text} strokeWidth="1.5" />
                    <line x1="1" y1="50" x2="9" y2="50" stroke={Z.dim.text} strokeWidth="1.5" />
                  </svg>
                  <div className="ml-1.5"><TkVal token={s.heightToken} value={s.height} /></div>
                </div>
              </div>
            </WideFigure>
            <ExampleCaption>寬度為示意比例，input 實際 flex-1 填滿剩餘空間</ExampleCaption>
          </div>
        </div>

        {/* Right: inspect panel */}
        <div className="w-[300px] shrink-0 border border-divider rounded-md bg-surface overflow-hidden">
          <div className="px-4 py-2.5 border-b border-divider bg-neutral-hover">
            <SpecLabel tone="foreground" strong>檢閱</SpecLabel>
          </div>

          {/* COLOR */}
          <div className="px-4 py-1">
            <PropGroupTitle>色彩</PropGroupTitle>
            <PropRow label="背景"><TokenValue value={colors.bg} /></PropRow>
            <PropRow label="文字"><TokenValue value={colors.text} /></PropRow>
            <PropRow label="邊框"><TokenValue value={colors.border} /></PropRow>
            <PropRow label="提示文字"><TokenValue value={colors.placeholder} /></PropRow>
            {hasStartIcon && (
              <PropRow label="startIcon">
                <TokenValue value={mode === 'disabled' ? '--fg-disabled' : '--fg-muted'} />
              </PropRow>
            )}
            {showLoading && (
              <PropRow label="loading"><TokenValue value="--info" /></PropRow>
            )}
            {showEndAction && (
              <PropRow label="endAction">
                <span className="flex flex-col gap-0.5">
                  <SpecLabel className="inline-flex items-center gap-1">
                    <Swatch value="--fg-muted" size="sm" /><SpecLabel mono>--fg-muted</SpecLabel><span>default</span>
                  </SpecLabel>
                  <SpecLabel className="inline-flex items-center gap-1">
                    <Swatch value="--fg-secondary" size="sm" /><SpecLabel mono>--fg-secondary</SpecLabel><span>hover</span>
                  </SpecLabel>
                </span>
              </PropRow>
            )}
          </div>

          {/* LAYOUT */}
          <div className="px-4 py-1">
            <PropGroupTitle>尺寸</PropGroupTitle>
            <PropRow label="高度" dot={Z.dim.text}><TkVal token={s.heightToken} value={s.height} /></PropRow>
            <PropRow label="左右內距" dot={Z.pad.text}><TkVal token={s.pxToken} value={`${s.px}px（view 只留右側,左側 0）`} /></PropRow>
            <PropRow label="元素間距" dot={Z.gap.text}><TkVal token={s.gapToken} value={`${s.gap}px`} /></PropRow>
            {hasStartIcon && (
              <PropRow label="Icon 尺寸" dot={Z.icon.text}>{s.icon}px</PropRow>
            )}
            {showLoading && (
              <PropRow label="轉圈尺寸" dot={Z.action.text}>{s.icon}px</PropRow>
            )}
            {showEndAction && (
              <>
                <PropRow label="Action 尺寸" dot={Z.action.text}>{s.icon}px</PropRow>
                <PropRow label="Hover 背景">{s.actionHover}px (icon + 2)</PropRow>
              </>
            )}
            <PropRow label="Input">flex-1 min-w-0</PropRow>
          </div>

          {/* TYPOGRAPHY */}
          <div className="px-4 py-1">
            <PropGroupTitle>文字</PropGroupTitle>
            <PropRow label="字級"><TkVal token={s.fontToken} value={s.font} /></PropRow>
            <PropRow label="Inherit">text-[inherit] font-[inherit]</PropRow>
          </div>

          {/* STYLE */}
          <div className="px-4 py-1 pb-3">
            <PropGroupTitle>外觀</PropGroupTitle>
            <PropRow label="圓角"><TkVal token="rounded-md" value="4px" /></PropRow>
            <PropRow label="邊框"><TkVal token="border" value="1px solid" /></PropRow>
            <PropRow label="聚焦"><TkVal token="border-primary" value="1px — 無外框（readonly 同樣是 1px 邊框轉主色,WCAG 2.4.7）" /></PropRow>
          </div>
        </div>
      </div>
    </div>
  )
}

export const Inspector = {
  name: '元件檢閱器',
  render: () => (
    <ExampleSection
      title="元件檢閱器"
      description={<>切換模式、尺寸和圖示，對照文字區寬度與欄位色彩。高度、外框色與四種模式是輸入欄位共用的，對照見 Field 的<StoryLink kind="Design System/Components/Field/設計規格" name="尺寸對照表">尺寸對照表</StoryLink>、<StoryLink kind="Design System/Components/Field/設計規格" name="色彩對照表">色彩對照表</StoryLink>和<StoryLink kind="Design System/Components/Field/展示" name="四種模式怎麼選">四種模式怎麼選</StoryLink>。</>}
    >
      <InspectorInner />
    </ExampleSection>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. 狀態行為 — Focus / 超過字數
   ═══════════════════════════════════════════════════════════════════════════ */

export const StateBehavior = {
  name: '狀態行為',
  render: () => (
    <ExampleStack className="max-w-sm">
      <ExampleSection title="點擊與聚焦" description="點前置圖示、內距或邊框都會聚焦輸入區，邊框轉為主色。">
        <ClearableInput startIcon={Mail} defaultValue="alice@example.com" aria-label="電子郵件" />
      </ExampleSection>
      <ExampleSection title="允許超過字數上限" description="繼續輸入到第 9 個字，觀察計數顏色。離開欄位後會顯示超出的字數。">
        <Input defaultValue="春季優惠活動" aria-label="活動名稱" maxLength={8} allowOverLimit showCount />
      </ExampleSection>
    </ExampleStack>
  ),
}

export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <TutorialList>
      <li>FieldLabel 透過 <code>htmlFor</code> 連結原生輸入框的 <code>id</code>。獨立使用時提供可辨識的名稱。</li>
      <li><code>aria-required</code> 標示必填，<code>aria-describedby</code> 連結說明。驗證失敗時，<code>aria-invalid</code> 和 <code>aria-errormessage</code> 指出錯誤與訊息。</li>
      <li>按 Tab 移入欄位，選取、刪除與方向鍵沿用瀏覽器的文字編輯操作。有值的唯讀欄位可聚焦並複製文字。</li>
    </TutorialList>
  ),
}
