// @anatomy-rationale:
//   StateBehavior 集中在 Overview「互動流程」與 ColorMatrix。前者說明開啟網址、編輯和驗證，
//   後者對照各狀態的用色。共用欄位狀態見 link-input.spec.md「為何無 StateBehavior」。
import type { Meta } from '@storybook/react-vite'
import { useState, useEffect, type ComponentProps } from 'react'
import { LinkInput } from './link-input'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { BpZone, PropRow, type FieldSizeSpec as SizeSpec, Swatch, TkVal, TokenAnnotation, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack, StoryLink, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

const meta: Meta = {
  title: 'Design System/Components/LinkInput/設計規格',
  parameters: { layout: 'padded' },
}
export default meta

// 規格頁 / 原則頁 / 展示頁的樣本也要能操作(F-S2「畫面上看得到的按鈕都要能動」):受控元件自帶一份 state,改值會真的改
function LiveLinkInput({ value: initial, ...rest }: ComponentProps<typeof LinkInput>) {
  const [value, setValue] = useState(initial)
  return <LinkInput {...rest} value={value} onChange={setValue} />
}


/* ═══════════════════════════════════════════════════════════════════════════
   Types & Data
   ═══════════════════════════════════════════════════════════════════════════ */

type ModeKey = 'edit' | 'readonly' | 'disabled'
type EditStateKey = 'link' | 'input' | 'error'
type SizeKey = 'sm' | 'md' | 'lg'
type ColorSpec = { bg: string; text: string; border: string }

const MODES: ModeKey[] = ['edit', 'readonly', 'disabled']
const EDIT_STATES: EditStateKey[] = ['link', 'input', 'error']
const SIZES: SizeKey[] = ['sm', 'md', 'lg']

/* ── Mode × EditState color tokens ── */

interface ModeStateColors {
  wrapper: ColorSpec
  value: string
  placeholder: string
  pencil: string
  pencilHover: string
}

const COLOR_MAP: Record<ModeKey, Partial<Record<EditStateKey, ModeStateColors>>> = {
  edit: {
    link: {
      wrapper: { bg: '--surface', text: '--foreground', border: '--border' },
      value: '--primary',
      placeholder: '--fg-muted',
      pencil: '--fg-muted',
      pencilHover: '--fg-secondary',
    },
    input: {
      wrapper: { bg: '--surface', text: '--foreground', border: '--border' },
      value: '--foreground',
      placeholder: '--fg-muted',
      pencil: '—',
      pencilHover: '—',
    },
    error: {
      wrapper: { bg: '--surface', text: '--foreground', border: '--error' },
      value: '--foreground',
      placeholder: '--fg-muted',
      pencil: '—',
      pencilHover: '—',
    },
  },
  readonly: {
    link: {
      wrapper: { bg: '--bg-readonly', text: '--foreground', border: 'transparent' },
      value: '--primary',
      placeholder: '--fg-muted',
      pencil: '—',
      pencilHover: '—',
    },
  },
  disabled: {
    link: {
      wrapper: { bg: '--bg-disabled', text: '--fg-disabled', border: 'transparent' },
      value: '--fg-disabled',
      placeholder: '--fg-muted',
      pencil: '—',
      pencilHover: '—',
    },
  },
}

const SIZE_SPECS: Record<SizeKey, SizeSpec> = {
  sm: { heightToken: 'h-field-sm', height: '28px', pxToken: 'px-[var(--field-px)]', px: 12, gapToken: 'gap-2', gap: 8, fontToken: 'text-body', font: '14px', icon: 16, actionHover: 18 },
  md: { heightToken: 'h-field-md', height: '32px', pxToken: 'px-[var(--field-px)]', px: 12, gapToken: 'gap-2', gap: 8, fontToken: 'text-body', font: '14px', icon: 16, actionHover: 18 },
  lg: { heightToken: 'h-field-lg', height: '36px', pxToken: 'px-[var(--field-px)]', px: 12, gapToken: 'gap-2', gap: 8, fontToken: 'text-body-lg', font: '16px', icon: 20, actionHover: 22 },
}

const TokenValue = ({ value }: { value: string }) => (
  <span className="inline-flex items-center gap-2"><Swatch value={value} size="md" /><span>{value}</span></span>
)

/* ═══════════════════════════════════════════════════════════════════════════
   Blueprint components
   ═══════════════════════════════════════════════════════════════════════════ */

const Z = {
  pad:    { bg: 'rgba(194,225,154,0.6)', border: 'rgba(139,179,91,0.9)', text: '#5a7a2e' },
  icon:   { bg: 'rgba(166,208,245,0.6)', border: 'rgba(80,145,210,0.9)', text: '#2d6a9f' },
  gap:    { bg: 'rgba(253,218,158,0.6)', border: 'rgba(218,165,60,0.9)', text: '#8a6010' },
  label:  { bg: 'rgba(199,178,230,0.6)', border: 'rgba(138,103,190,0.9)', text: '#6035a8' },
  action: { bg: 'rgba(245,183,183,0.6)', border: 'rgba(210,100,100,0.9)', text: '#a03030' },
  dim:    { text: '#d04040' },
}

/* ═══════════════════════════════════════════════════════════════════════════
   1. 元件總覽
   ═══════════════════════════════════════════════════════════════════════════ */

export const Overview = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection paragraph title="網址與編輯按鈕">
        <TutorialList>
          <li>可開啟的網址顯示網域或<StoryLink kind="Design System/Components/LinkInput/展示" name="自訂顯示文字">自訂名稱</StoryLink>。編輯模式在右端提供鉛筆。</li>
          <li>空白、修改中或格式錯誤時顯示輸入框。選填欄位可加上<StoryLink kind="Design System/Components/LinkInput/展示" name="可清除">清除按鈕</StoryLink>。</li>
          <li>檢視與唯讀模式可開啟連結。停用時無法開啟。<StoryLink kind="Design System/Components/LinkInput/展示" name="四模式">比較四種模式</StoryLink></li>
        </TutorialList>
      </ExampleSection>

      <ExampleSection title="常用屬性">
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>屬性</Th><Th>型別</Th><Th>預設</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['value', 'string | null', '—', '編輯時接受網頁網址，檢視和唯讀時也能開啟站內路徑。'],
                ['onChange', '(value: string) => void', '—', '提交網址或空字串時呼叫'],
                ['mode', "'edit' | 'view' | 'readonly' | 'disabled'", "'edit'", '編輯、檢視、唯讀或停用'],
                ['size', "'sm' | 'md' | 'lg'", "'md'", '欄位和圖示尺寸'],
                ['placeholder', 'string', "'https://'", '輸入框的空值提示'],
                ['disabled', 'boolean', 'false', '停用後無法開啟連結或編輯'],
                ['label', 'string', '—', '取代預設顯示的網域'],
                ['icon', 'LucideIcon', '—', '顯示在連結文字前方，間距 8 px。點擊圖示也會開啟連結。'],
                ['clearable', 'boolean', 'false', '編輯時可清除草稿'],
                ['error', 'boolean', 'false', '外部錯誤，顯示紅框並設定 aria-invalid'],
                ['errorText', 'string', "'請輸入網址,例如 acme.com'", '自訂網址格式提示。FieldError 有內容時優先顯示。'],
                ['onInvalidChange', '(invalid: boolean, draft: string) => void', '—', '格式驗證狀態改變時，回報狀態和草稿。'],
              ].map(([p, t, d, desc]) => (
                <tr key={p}><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
              ))}
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </ExampleSection>

      {/* Interaction flow */}
      <ExampleSection title="互動流程" description="離開欄位或按 Enter 時檢查格式。開始打字時清除格式錯誤。">
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>觸發</Th><Th>效果</Th></tr></thead>
            <tbody>
              {[
                ['點連結或周圍空白', '在新分頁開啟網址'],
                ['點鉛筆', '切換到輸入框並聚焦'],
                ['網址有效', '補齊省略的協定，呼叫 onChange 並顯示連結'],
                ['網址無效', '保留草稿，顯示紅框與錯誤說明'],
                ['提交空白', '清除已儲存的值，顯示空值提示'],
                ['按 Escape', '取消編輯並還原原值，略過驗證'],
                ['按清除 ×', '清空草稿並觸發 onInput，焦點回到輸入框。此時仍可還原。'],
                ['在輸入框和清除按鈕間移動', '保留草稿，離開整個欄位才驗證'],
              ].map(([trigger, effect]) => (
                <tr key={trigger}><Td>{trigger}</Td><Td>{effect}</Td></tr>
              ))}
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </ExampleSection>
    </ExampleStack>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. 元件檢閱器
   ═══════════════════════════════════════════════════════════════════════════ */

const InspectorInner = () => {
  const [mode, setMode] = useState<ModeKey>('edit')
  const [editState, setEditState] = useState<EditStateKey>('link')
  const [size, setSize] = useState<SizeKey>('md')

  // readonly/disabled only have link state
  useEffect(() => {
    if (mode !== 'edit') setEditState('link')
  }, [mode])

  const s = SIZE_SPECS[size]
  const colors = COLOR_MAP[mode][editState]
  const showPencil = mode === 'edit' && editState === 'link'

  return (
    <ExampleStack>
      {/* Controls — 互斥切換消費 SegmentedControl(segmented-control.spec.md「何時用」2–5 個互斥選項;
          取代手刻 Tab:它靜止借 neutral-hover、hover 借 neutral-active,是 color.spec.md 成對 token 的錯配) */}
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-caption text-fg-muted w-16 shrink-0">模式</span>
          <SegmentedControl size="sm" aria-label="Mode" value={mode} onValueChange={(v) => setMode(v as ModeKey)}>
            {MODES.map((m) => <SegmentedControlItem key={m} value={m}>{m}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-caption text-fg-muted w-16 shrink-0">狀態</span>
          {/* 非 edit 模式只有 link 狀態:原本是「點了沒反應」的靜默 no-op,改用元件自身的個別 item disabled
              (segmented-control.spec.md「disabled」);當前值恆為 link,不會落在停用項上 */}
          <SegmentedControl size="sm" aria-label="State" value={editState} onValueChange={(v) => setEditState(v as EditStateKey)}>
            {EDIT_STATES.map((st) => (
              <SegmentedControlItem key={st} value={st} disabled={mode !== 'edit' && st !== 'link'}>
                {st}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
          {mode !== 'edit' && <span className="text-caption text-fg-muted">這個模式只預覽已填的網址。</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-caption text-fg-muted w-16 shrink-0">尺寸</span>
          <SegmentedControl size="sm" aria-label="Size" value={size} onValueChange={(v) => setSize(v as SizeKey)}>
            {SIZES.map((sz) => <SegmentedControlItem key={sz} value={sz}>{sz}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>
      </div>

      {/* Preview + Panel */}
      <div className="flex flex-wrap gap-6 items-start">
        {/* Left: preview + blueprint */}
        <div className="flex flex-col gap-5 min-w-0 max-w-full">
          {/* Live preview */}
          <div className="px-4 sm:px-10 py-8 rounded-md bg-canvas border border-divider flex items-center justify-center">
            <div className="w-64 max-w-full">
              {mode === 'edit' && editState === 'link' && (
                <LiveLinkInput mode="edit" size={size} value="https://github.com" />
              )}
              {mode === 'edit' && editState === 'input' && (
                <LiveLinkInput mode="edit" size={size} value="" />
              )}
              {mode === 'edit' && editState === 'error' && (
                <LiveLinkInput mode="edit" size={size} value="" error />
              )}
              {mode === 'readonly' && (
                <LinkInput mode="readonly" size={size} value="https://github.com" />
              )}
              {mode === 'disabled' && (
                <LinkInput mode="disabled" size={size} value="https://github.com" />
              )}
            </div>
          </div>

          {/* Blueprint */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-4 text-footnote">
              {[
                { c: Z.pad, l: '左右內距' },
                ...(showPencil ? [{ c: Z.label, l: '連結' }, { c: Z.gap, l: '間距' }, { c: Z.action, l: '鉛筆' }] : [{ c: Z.label, l: editState === 'link' ? '網址' : '輸入區' }]),
              ].map(({ c, l }) => (
                <span key={l} className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-md" style={{ background: c.bg, border: `1px dashed ${c.border}` }} />
                  <span className="font-medium" style={{ color: c.text }}>{l}</span>
                </span>
              ))}
            </div>
            <div className="flex items-center overflow-x-auto">
              <div className="flex shrink-0 items-center rounded-md overflow-hidden" style={{ height: 52, outline: `2px solid ${Z.dim.text}22` }}>
                <BpZone w={44} color={Z.pad} label="內距" sub={`${s.px}px`} />
                {showPencil ? (
                  <>
                    <BpZone w={80} color={Z.label} label="連結" sub="超長截斷" />
                    <BpZone w={32} color={Z.gap} label="間距" sub={`${s.gap}px`} />
                    <BpZone w={40} color={Z.action} label={`${s.icon}px`} sub="鉛筆" />
                  </>
                ) : (
                  <BpZone w={140} color={Z.label} label={editState === 'link' ? '網址' : '輸入區'} sub="剩餘寬度" />
                )}
                <BpZone w={44} color={Z.pad} label="內距" sub={`${s.px}px`} />
              </div>
              <div className="ml-3 flex items-center" style={{ height: 52 }}>
                <svg width="10" height="52" className="shrink-0">
                  <line x1="5" y1="2" x2="5" y2="50" stroke={Z.dim.text} strokeWidth="1" />
                  <line x1="1" y1="2" x2="9" y2="2" stroke={Z.dim.text} strokeWidth="1.5" />
                  <line x1="1" y1="50" x2="9" y2="50" stroke={Z.dim.text} strokeWidth="1.5" />
                </svg>
                <div className="ml-1.5"><TkVal token={s.heightToken} value={s.height} /></div>
              </div>
            </div>
            <p className="text-footnote text-fg-muted">示意圖依選取的狀態繪製，數值以密度 md 為準。</p>
          </div>
        </div>

        {/* Right: inspect panel */}
        <div className="w-[300px] max-w-full shrink-0 border border-divider rounded-md bg-surface overflow-hidden">
          <div className="px-4 py-2.5 border-b border-divider bg-neutral-hover">
            <span className="text-caption font-semibold text-foreground">選取的規格</span>
          </div>

          {/* COLOR */}
          {colors && (
            <div className="px-4 py-1">
              <div className="py-2 border-b border-divider"><span className="text-footnote font-semibold text-fg-muted uppercase tracking-wider">色彩</span></div>
              <PropRow label="底色"><TokenValue value={colors.wrapper.bg} /></PropRow>
              <PropRow label="文字"><TokenValue value={colors.value} /></PropRow>
              <PropRow label="邊框"><TokenValue value={colors.wrapper.border} /></PropRow>
              {showPencil && (
                <>
                  <PropRow label="鉛筆"><TokenValue value={colors.pencil} /></PropRow>
                  <PropRow label="移入鉛筆"><TokenValue value={colors.pencilHover} /></PropRow>
                </>
              )}
              {editState !== 'link' && <PropRow label="空值提示"><TokenValue value={colors.placeholder} /></PropRow>}
            </div>
          )}

          {/* LAYOUT */}
          <div className="px-4 py-1">
            <div className="py-2 border-b border-divider"><span className="text-footnote font-semibold text-fg-muted uppercase tracking-wider">尺寸</span></div>
            <PropRow label="高度" dot={Z.dim.text}><TkVal token={s.heightToken} value={s.height} /></PropRow>
            <PropRow label="左右內距" dot={Z.pad.text}><TkVal token={s.pxToken} value={`${s.px}px`} /></PropRow>
            {showPencil && <PropRow label="元素間距" dot={Z.gap.text}><TkVal token={s.gapToken} value={`${s.gap}px`} /></PropRow>}
            {showPencil && <PropRow label="鉛筆圖示" dot={Z.action.text}>{s.icon}px</PropRow>}
            {showPencil && <PropRow label="移入底色直徑">{s.actionHover}px</PropRow>}
          </div>

          {/* TYPOGRAPHY */}
          <div className="px-4 py-1">
            <div className="py-2 border-b border-divider"><span className="text-footnote font-semibold text-fg-muted uppercase tracking-wider">文字</span></div>
            <PropRow label="字級"><TkVal token={s.fontToken} value={s.font} /></PropRow>
            <PropRow label="字重"><TkVal token="font-normal" value="400" /></PropRow>
          </div>

          {/* STYLE */}
          <div className="px-4 py-1 pb-3">
            <div className="py-2 border-b border-divider"><span className="text-footnote font-semibold text-fg-muted uppercase tracking-wider">外框</span></div>
            <PropRow label="圓角"><TkVal token="rounded-md" value="4px" /></PropRow>
            <PropRow label="框寬"><TkVal token="--field-border-width" value="1px" /></PropRow>
            {mode === 'edit' && <PropRow label="聚焦邊框"><TkVal token={editState === 'error' ? 'border-error' : 'border-primary'} value="1px" /></PropRow>}
          </div>
        </div>
      </div>
    </ExampleStack>
  )
}

export const Inspector = {
  name: '元件檢閱器',
  render: () => (
    <ExampleSection title="元件檢閱器" description="選擇模式、初始狀態和尺寸，對照預覽與規格。操作預覽不會改變選取的初始規格。">
      <InspectorInner />
    </ExampleSection>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. 色彩對照表
   ═══════════════════════════════════════════════════════════════════════════ */

export const ColorMatrix = {
  name: '色彩對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="編輯（edit）" description="連結用主色，輸入中的文字用一般文字色。格式錯誤時邊框改用 --error。">
        <ScrollArea>
          <table className="border-collapse">
            <thead>
              <tr>
                <Th>狀態</Th>
                <Th>預覽</Th>
                <Th>外框</Th>
                <Th>文字</Th>
                <Th>鉛筆</Th>
              </tr>
            </thead>
            <tbody>
              {EDIT_STATES.map((st) => {
                const c = COLOR_MAP.edit[st]!
                return (
                  <tr key={st}>
                    <Td mono>{st}</Td>
                    <td className="p-3 border-b border-divider min-w-[200px]">
                      {st === 'link' && <LiveLinkInput mode="edit" value="https://github.com" />}
                      {st === 'input' && <LiveLinkInput mode="edit" value="" />}
                      {st === 'error' && <LiveLinkInput mode="edit" value="" error />}
                    </td>
                    <td className="p-3 border-b border-divider align-top">
                      <TokenAnnotation colors={c.wrapper} />
                    </td>
                    <td className="p-3 border-b border-divider align-top">
                      <span className="inline-flex items-center gap-1 text-footnote">
                        <Swatch value={c.value} size="sm" />
                        <span className="font-mono text-fg-secondary">{c.value}</span>
                      </span>
                    </td>
                    <td className="p-3 border-b border-divider align-top">
                      {c.pencil !== '—' ? (
                        <div className="flex flex-col gap-0.5">
                          <span className="inline-flex items-center gap-1 text-footnote">
                            <Swatch value={c.pencil} size="sm" />
                            <span className="font-mono text-fg-secondary">{c.pencil}</span>
                            <span className="text-fg-muted">預設</span>
                          </span>
                          <span className="inline-flex items-center gap-1 text-footnote">
                            <Swatch value={c.pencilHover} size="sm" />
                            <span className="font-mono text-fg-secondary">{c.pencilHover}</span>
                            <span className="text-fg-muted">移入</span>
                          </span>
                        </div>
                      ) : (
                        <span className="text-footnote text-fg-muted">—</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </ExampleSection>

      {/* readonly + disabled */}
      <ExampleSection title="唯讀與停用">
        <ScrollArea>
          <table className="border-collapse">
            <thead>
              <tr>
                <Th>模式</Th>
                <Th>預覽</Th>
                <Th>外框</Th>
                <Th>文字</Th>
                <Th>說明</Th>
              </tr>
            </thead>
            <tbody>
              {(['readonly', 'disabled'] as const).map((m) => {
                const c = COLOR_MAP[m].link!
                return (
                  <tr key={m}>
                    <Td mono>{m}</Td>
                    <td className="p-3 border-b border-divider min-w-[200px]">
                      <LinkInput mode={m} value="https://github.com" />
                    </td>
                    <td className="p-3 border-b border-divider align-top">
                      <TokenAnnotation colors={c.wrapper} />
                    </td>
                    <td className="p-3 border-b border-divider align-top">
                      <span className="inline-flex items-center gap-1 text-footnote">
                        <Swatch value={c.value} size="sm" />
                        <span className="font-mono text-fg-secondary">{c.value}</span>
                      </span>
                    </td>
                    <td className="p-2 border-b border-divider text-caption text-fg-muted">
                      {m === 'readonly' ? '可開啟連結，隱藏鉛筆' : '顯示停用文字，無法開啟連結'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </ExampleSection>

      {/* Hover states detail */}
      <ExampleSection title="滑鼠移入與按下">
        <ScrollArea>
          <table className="border-collapse">
            <thead><tr><Th>元素</Th><Th>預設</Th><Th>移入</Th><Th>按下</Th></tr></thead>
            <tbody>
              <tr>
                <Td>編輯邊框</Td>
                <Td><TokenValue value="--border" /></Td>
                <Td><TokenValue value="--border-hover" /></Td>
                <Td>—</Td>
              </tr>
              <tr>
                <Td>連結文字</Td>
                <Td><TokenValue value="--primary" /></Td>
                <Td>
                  <span className="inline-flex items-center gap-2">
                    <TokenValue value="--primary-hover" />
                    <span className="text-footnote text-fg-muted">加底線</span>
                  </span>
                </Td>
                <Td>—</Td>
              </tr>
              <tr>
                <Td>鉛筆圖示</Td>
                <Td><TokenValue value="--fg-muted" /></Td>
                <Td><TokenValue value="--fg-secondary" /></Td>
                <Td><TokenValue value="--fg-secondary" /></Td>
              </tr>
              <tr>
                <Td>鉛筆底色</Td>
                <Td><TokenValue value="transparent" /></Td>
                <Td><TokenValue value="--neutral-hover" /></Td>
                <Td><TokenValue value="--neutral-active" /></Td>
              </tr>
              <tr>
                <Td>錯誤邊框</Td>
                <Td><TokenValue value="--error" /></Td>
                <Td><TokenValue value="--error-hover" /></Td>
                <Td>—</Td>
              </tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </ExampleSection>
    </ExampleStack>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   4. 尺寸對照表
   ═══════════════════════════════════════════════════════════════════════════ */

export const SizeMatrix = {
  name: '尺寸對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="欄位與鉛筆尺寸" description="表中高度對應密度 md。密度 lg 時，sm、md、lg 分別為 32、36、40 px。鉛筆底色直徑比圖示大 2 px。" />

      {/* Token comparison table */}
      <ScrollArea>
        <table className="border-collapse text-caption">
          <thead><tr>
            <Th>屬性</Th>
            {SIZES.map((sz) => <Th key={sz}>{sz}{sz === 'md' ? '（預設）' : ''}</Th>)}
          </tr></thead>
          <tbody>
            {([
              { label: '高度', key: 'heightToken' as const, subKey: 'height' as const },
              { label: '左右內距', key: 'pxToken' as const, subFn: (s: SizeSpec) => `${s.px}px` },
              { label: '元素間距', key: 'gapToken' as const, subFn: (s: SizeSpec) => `${s.gap}px` },
              { label: '字體', key: 'fontToken' as const, subFn: (s: SizeSpec) => s.font },
              { label: '鉛筆圖示', subFn: (s: SizeSpec) => `${s.icon}px` },
              { label: '移入底色直徑', subFn: (s: SizeSpec) => `${s.actionHover}px` },
            ]).map((row) => (
              <tr key={row.label}>
                <Td>{row.label}</Td>
                {SIZES.map((sz) => {
                  const spec = SIZE_SPECS[sz]
                  const token = row.key ? spec[row.key] as string : undefined
                  const sub = 'subKey' in row && row.subKey ? spec[row.subKey] as string : row.subFn?.(spec)
                  return (
                    <Td key={sz} mono>
                      {token && <div className="text-fg-secondary">{token}</div>}
                      {sub && <div className="text-fg-muted text-footnote">{sub}</div>}
                    </Td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>

      {/* Visual preview */}
      <ExampleSection title="連結">
        <div className="flex flex-col gap-3">
          {SIZES.map((sz) => (
            <div key={sz} className="flex items-center gap-4">
              <span className="text-caption text-fg-muted w-8 shrink-0 font-mono">{sz}</span>
              <LiveLinkInput mode="edit" size={sz} value="https://github.com" className="max-w-xs" />
            </div>
          ))}
        </div>
      </ExampleSection>

      <ExampleSection title="輸入框">
        <div className="flex flex-col gap-3">
          {SIZES.map((sz) => (
            <div key={sz} className="flex items-center gap-4">
              <span className="text-caption text-fg-muted w-8 shrink-0 font-mono">{sz}</span>
              <LiveLinkInput mode="edit" size={sz} value="" className="max-w-xs" />
            </div>
          ))}
        </div>
      </ExampleSection>

      <ExampleSection title="唯讀與停用">
        <div className="flex flex-col gap-3">
          {(['readonly', 'disabled'] as const).map((m) => (
            <div key={m} className="flex items-center gap-4">
              <span className="text-caption text-fg-muted w-16 shrink-0 font-mono">{m}</span>
              <LinkInput mode={m} value="https://github.com" className="max-w-xs" />
            </div>
          ))}
        </div>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <TutorialList>
      <li>用 <code>FieldLabel</code> 連結原生網址輸入框。格式有誤時，<code>aria-invalid</code> 標明狀態，<code>aria-describedby</code> 和 <code>aria-errormessage</code> 指向錯誤說明。</li>
      <li>已有連結時，按 Tab 依序移到連結和鉛筆。按 Enter 開啟連結，在鉛筆上按 Enter 或空白鍵開始編輯。</li>
      <li>編輯時按 Enter，網址有效就回到鉛筆。無效或空白時焦點留在輸入框。</li>
      <li>啟用清除按鈕時，按 Tab 可從輸入框移到 ×。按 Enter 或空白鍵清除草稿，焦點回到輸入框。</li>
      <li>編輯時按 Escape 回復原值。若在對話框內，再按一次才會關閉對話框。</li>
    </TutorialList>
  ),
}
