import type { Meta } from '@storybook/react-vite'
import { useState } from 'react'
import { zhTW } from 'date-fns/locale/zh-TW'
import type { DateRange } from 'react-day-picker'
import { DateGrid, DATE_GRID_CLASSNAMES } from './date-grid'
import { H3, Desc, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Internal/DateGrid/設計規格',
  parameters: { layout: 'padded' },
}
export default meta

// Fixed local date keeps rendered states deterministic across run dates and time zones.
const STORY_TODAY = new Date(2026, 6, 15)
const storyDate = (day: number) =>
  new Date(STORY_TODAY.getFullYear(), STORY_TODAY.getMonth(), day)

/* ═══════════════════════════════════════════════════════════════════════════
   Types & Data
   ═══════════════════════════════════════════════════════════════════════════ */

type PartKey =
  | 'caption'
  | 'nav'
  | 'weekday'
  | 'day'
  | 'daySelected'
  | 'dayToday'
  | 'dayHover'
  | 'dayOutside'
  | 'dayDisabled'
  | 'dayFocus'

interface PartSpec {
  label: string
  bg: string
  text: string
  border: string
  extra?: string
}

const PARTS: Record<PartKey, PartSpec> = {
  caption:      { label: '月份標題',    bg: 'transparent',     text: '--foreground',  border: 'transparent', extra: 'text-body font-medium' },
  nav:          { label: 'Nav 按鈕',    bg: 'transparent',     text: '--foreground',  border: 'transparent', extra: 'Button variant=text size=xs iconOnly · hover 藍圈' },
  weekday:      { label: '星期標頭',    bg: 'transparent',     text: '--foreground',  border: 'transparent', extra: 'text-body font-medium · h-field-sm(28/32 隨 density)' },
  day:          { label: '日格(default)', bg: 'transparent',   text: '--foreground',  border: 'transparent', extra: 'h-field-sm w-[var(--field-height-sm)] rounded-full' },
  daySelected:  { label: 'Selected',     bg: '--primary',       text: 'white',         border: 'transparent' },
  dayToday:     { label: 'Today(未選)', bg: 'transparent',     text: '--foreground',  border: 'transparent', extra: '數字下方藍色底線(underline bar)' },
  dayHover:     { label: 'Hover',        bg: 'transparent',     text: '--foreground',  border: '--primary',   extra: 'hover 藍圈 1.5px(無填底)' },
  dayOutside:   { label: 'Outside 月份', bg: 'transparent',     text: '--fg-muted',    border: 'transparent' },
  dayDisabled:  { label: 'Disabled',     bg: '--bg-disabled',   text: '--fg-disabled', border: 'transparent', extra: 'bg-disabled · cursor-not-allowed · native disabled' },
  dayFocus:     { label: 'Focus-visible',bg: 'transparent',     text: '--foreground',  border: '--ring',      extra: 'focus-visible:focus-ring-inset · 內描邊往內 2px;填色格 focus-ring-inset-emphasis(1px 白線退 3px)' },
}

const PART_ORDER: PartKey[] = [
  'day', 'daySelected', 'dayToday', 'dayHover', 'dayFocus', 'dayOutside', 'dayDisabled',
]

/* ═══════════════════════════════════════════════════════════════════════════
   1. 元件總覽
   ═══════════════════════════════════════════════════════════════════════════ */

const AnatomyBox = ({
  label,
  color,
  children,
}: {
  label: string
  color: string
  children?: React.ReactNode
}) => (
  <div
    className="rounded-md px-2 py-1 text-[11px] font-mono border border-dashed flex items-center justify-center"
    style={{
      borderColor: `var(--${color})`,
      backgroundColor: `var(--${color}-subtle)`,
      color: `var(--${color})`,
    }}
  >
    {children ?? label}
  </div>
)

export const Overview = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>月曆結構</H3>
        <Desc>年月與換月按鈕共用一列，下方依序是星期和日期。單月的兩顆按鈕靠右，多月時分居最外側。</Desc>

        <div className="inline-flex flex-col gap-2 border-2 border-dashed border-primary/30 rounded-md p-4 bg-surface">
          {/* 單月標頭(D16):caption 靠左、‹ › 相鄰靠右 —— 與下方「視覺一覽」實際渲染的同一排法 */}
          <div className="flex items-center justify-between gap-2">
            <AnatomyBox label="caption_label" color="success" />
            <div className="flex items-center gap-2">
              <AnatomyBox label="button_previous" color="info" />
              <AnatomyBox label="button_next" color="info" />
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1">
            {/* 星期順序照下方實際渲染的 zhTW(週日起,語系的 CLDR;2026-11-24 前是 date-fns 物件寫的週一起) */}
            {['日', '一', '二', '三', '四', '五', '六'].map((d) => (
              <AnatomyBox key={d} label="weekday" color="warning">{d}</AnatomyBox>
            ))}
            {Array.from({ length: 14 }).map((_, i) => (
              <AnatomyBox key={i} label="day" color="magenta">{i + 1}</AnatomyBox>
            ))}
          </div>
        </div>
      </div>

      <div>
        <H3>視覺一覽</H3>
        <Desc>底色標示選取的日期，底線標示今天。</Desc>
        <div className="inline-flex bg-surface-raised border border-border rounded-md w-fit">
          <DateGrid
            mode="single"
            selected={storyDate(STORY_TODAY.getDate() - 1)}
            defaultMonth={STORY_TODAY}
            today={STORY_TODAY}
            locale={zhTW}
          />
        </div>
      </div>

      <div>
        <H3>屬性速查</H3>
        <div className="overflow-x-auto">
          <table className="border-collapse text-caption">
            <thead>
              <tr>
                <Th>Prop</Th>
                <Th>Type</Th>
                <Th>Default</Th>
                <Th>說明</Th>
              </tr>
            </thead>
            <tbody>
              {[
                ['mode', "'single' | 'multiple' | 'range'", '—', '選擇模式(react-day-picker;無預設,未傳時 grid 為非互動純展示)'],
                ['selected', 'Date | Date[] | { from; to? }', '—', '受控值,型別依 mode 決定'],
                ['onSelect', '(value) => void', '—', '值變動回呼,參數型別依 mode'],
                ['defaultMonth', 'Date', 'new Date()', '初始可見月份'],
                ['showOutsideDays', 'boolean', 'true', '單月可顯示相鄰月份的日期，多月並排時留空，避免重複。'],
                ['numberOfMonths', 'number', '1', '同時顯示幾個月(range 建議 2)'],
                ['disabled', 'Matcher | Matcher[]', '—', '禁用日期(支援 before/after/Date[]/函式)'],
                ['locale', 'string | DateGridDateFnsLocale', "'zh-TW'", '決定月份與星期標題、讀屏日期及每週第一天。'],
                ['weekStartsOn', '0 | 1 | 2 | 3 | 4 | 5 | 6', '由 locale 推', '覆寫週首日(0 = 週日);沒傳 = 語系的 CLDR'],
                ['autoFocus', 'boolean', 'false', '掛載時聚焦到選中日(或今日)'],
                ['classNames', 'Partial<Record<Part, string>>', '—', '合併至本元件預設 classNames(覆寫而非取代)'],
              ].map(([p, t, d, desc]) => (
                <tr key={p}>
                  <Td mono>{p}</Td>
                  <Td mono>{t}</Td>
                  <Td mono>{d}</Td>
                  <Td>{desc}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. 元件檢閱器
   ═══════════════════════════════════════════════════════════════════════════ */

const Z = {
  pad:   { bg: 'rgba(194,225,154,0.6)', border: 'rgba(139,179,91,0.9)', text: '#5a7a2e' },
  grid:  { bg: 'rgba(166,208,245,0.6)', border: 'rgba(80,145,210,0.9)', text: '#2d6a9f' },
  head:  { bg: 'rgba(253,218,158,0.6)', border: 'rgba(218,165,60,0.9)', text: '#8a6010' },
  cell:  { bg: 'rgba(199,178,230,0.6)', border: 'rgba(138,103,190,0.9)', text: '#6035a8' },
}

const Legend = ({ c, label }: { c: typeof Z.pad; label: string }) => (
  <span className="inline-flex items-center gap-1 text-[10px]">
    <span className="w-2.5 h-2.5 rounded-md" style={{ background: c.bg, border: `1px dashed ${c.border}` }} />
    <span className="font-medium" style={{ color: c.text }}>{label}</span>
  </span>
)

const PropRow = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex items-start gap-3 py-2 border-b border-divider last:border-b-0">
    <span className="text-[11px] text-fg-muted font-medium w-[84px] shrink-0 pt-0.5">{label}</span>
    <div className="flex-1 text-[12px] font-mono text-fg-secondary">{children}</div>
  </div>
)

export const Inspector = {
  name: '元件檢閱器',
  render: () => {
    const InspectorInner = () => {
      const [selected] = useState<Date>(storyDate(15))

      return (
        <div className="flex gap-6 items-start flex-wrap">
          {/* Left: live preview + blueprint */}
          <div className="flex flex-col gap-5">
            <div className="px-6 py-6 rounded-md bg-canvas border border-divider flex items-center justify-center">
              <div className="bg-surface-raised border border-border rounded-md">
                <DateGrid
                  mode="single"
                  selected={selected}
                  defaultMonth={selected}
                  today={STORY_TODAY}
                  locale={zhTW}
                />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-3">
                <Legend c={Z.pad} label="每張月曆的內距(md 12)" />
                <Legend c={Z.head} label="月份 caption h-field-xs" />
                <Legend c={Z.grid} label="日格 h-field-sm" />
                <Legend c={Z.cell} label="星期標頭 h-field-sm" />
              </div>

              <div className="inline-flex flex-col gap-0 rounded-md overflow-hidden" style={{ padding: 12, background: Z.pad.bg, border: `2px solid rgba(0,0,0,0.1)` }}>
                <div className="flex items-center justify-center font-mono text-[11px] font-bold" style={{ height: 24, background: Z.head.bg, color: Z.head.text, border: `1.5px dashed ${Z.head.border}` }}>
                  月份 caption · h-field-xs（24px）
                </div>
                <div className="grid grid-cols-7 gap-0 mt-2">
                  {['M','T','W','T','F','S','S'].map((d, i) => (
                    <div key={i} className="flex items-center justify-center font-mono text-[10px]" style={{ width: 28, height: 28, background: Z.cell.bg, color: Z.cell.text, border: `1px dashed ${Z.cell.border}` }}>
                      {d}
                    </div>
                  ))}
                  {Array.from({ length: 14 }).map((_, i) => (
                    <div key={i} className="flex items-center justify-center font-mono text-[10px]" style={{ width: 28, height: 28, background: Z.grid.bg, color: Z.grid.text, border: `1px dashed ${Z.grid.border}` }}>
                      {i + 1}
                    </div>
                  ))}
                </div>
              </div>
              <p className="text-[10px] text-fg-muted">日格以 h-field-sm 決定邊長。</p>
            </div>
          </div>

          {/* Right: Inspect panel */}
          <div className="w-[340px] shrink-0 border border-divider rounded-md bg-surface overflow-hidden">
            <div className="px-4 py-2.5 border-b border-divider bg-neutral-hover">
              <span className="text-[12px] font-semibold text-foreground">Inspect</span>
            </div>

            <div className="px-4 py-1">
              <div className="py-2 border-b border-divider">
                <span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">Layout</span>
              </div>
              <PropRow label="每張月曆內距">左右 --item-px、上下 --field-px · md 12</PropRow>
              <PropRow label="月份並排">不設 gap · 兩張各自的內距相加(md 24)</PropRow>
              <PropRow label="日格尺寸">h-field-sm · 28×28 (md) / 32×32 (lg)</PropRow>
              <PropRow label="星期標頭">h-field-sm · md 28 / lg 32(與 day cell 同 token 同節奏;寬度 table-native 自動)</PropRow>
              <PropRow label="Nav 按鈕">size=xs iconOnly · 24×24</PropRow>
              <PropRow label="Cell gap">border-spacing-1 · 4px(H+V)</PropRow>
            </div>

            <div className="px-4 py-1">
              <div className="py-2 border-b border-divider">
                <span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">Typography</span>
              </div>
              <PropRow label="月份標題">text-body · font-medium</PropRow>
              <PropRow label="星期標頭">text-body · font-medium</PropRow>
              <PropRow label="日格">text-body · font-normal</PropRow>
            </div>

            <div className="px-4 py-1">
              <div className="py-2 border-b border-divider">
                <span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">Color(今日)</span>
              </div>
              <PropRow label="Selected bg"><TokenCell token="--primary" /></PropRow>
              <PropRow label="Selected fg">white</PropRow>
              <PropRow label="Today bar"><TokenCell token="--primary" /></PropRow>
              <PropRow label="Hover ring"><TokenCell token="--primary" /></PropRow>
              <PropRow label="Outside fg"><TokenCell token="--fg-muted" /></PropRow>
            </div>

            <div className="px-4 py-1 pb-3">
              <div className="py-2 border-b border-divider">
                <span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">Style</span>
              </div>
              <PropRow label="日格 Radius">rounded-full · 圓形</PropRow>
              <PropRow label="Focus">focus-visible:focus-ring-inset · 內描邊往內 2px;填色格 focus-ring-inset-emphasis(1px 白線退 3px)</PropRow>
              <PropRow label="Transition">transition-colors</PropRow>
            </div>
          </div>
        </div>
      )
    }
    return (
      <ExampleSection title="元件檢閱器" description="日格的寬高取自 --field-height-sm，會隨欄位密度調整。">
        <InspectorInner />
      </ExampleSection>
    )
  },
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. 色彩對照 — Part × State Token Matrix
   ═══════════════════════════════════════════════════════════════════════════ */

export const ColorMatrix = {
  name: '色彩對照表',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>日格狀態 × Token 對照</H3>
        <Desc>選中今天時，實心底色保留，底線改用 on-emphasis。</Desc>
      </div>
      <div className="overflow-x-auto">
        <table className="border-collapse text-caption">
          <thead>
            <tr>
              <Th>狀態</Th>
              <Th>背景</Th>
              <Th>文字</Th>
              <Th>邊框 / 其他</Th>
            </tr>
          </thead>
          <tbody>
            {PART_ORDER.map((k) => {
              const p = PARTS[k]
              return (
                <tr key={k}>
                  <Td mono>{p.label}</Td>
                  <Td><TokenCell token={p.bg} /></Td>
                  <Td><TokenCell token={p.text} /></Td>
                  <Td mono>
                    <div className="flex flex-col gap-0.5">
                      <TokenCell token={p.border} />
                      {p.extra && <span className="text-fg-muted text-[10px]">{p.extra}</span>}
                    </div>
                  </Td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div>
        <H3>其他區塊 Token</H3>
        <div className="overflow-x-auto">
          <table className="border-collapse text-caption">
            <thead>
              <tr>
                <Th>區塊</Th>
                <Th>背景</Th>
                <Th>文字</Th>
                <Th>其他</Th>
              </tr>
            </thead>
            <tbody>
              {(['caption', 'nav', 'weekday'] as PartKey[]).map((k) => {
                const p = PARTS[k]
                return (
                  <tr key={k}>
                    <Td mono>{p.label}</Td>
                    <Td><TokenCell token={p.bg} /></Td>
                    <Td><TokenCell token={p.text} /></Td>
                    <Td mono>{p.extra ?? '—'}</Td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   4. 尺寸對照 — DateGrid 固定尺寸說明
   ═══════════════════════════════════════════════════════════════════════════ */

export const SizeMatrix = {
  name: '尺寸對照表',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>月曆與日期格尺寸</H3>
        <Desc>
          星期欄與日期欄靠表格對齊。多月並排時，每張月曆保留自身內距，不另加間隔。
        </Desc>
      </div>

      <div className="overflow-x-auto">
        <table className="border-collapse text-caption">
          <thead>
            <tr>
              <Th>區塊</Th>
              <Th>尺寸</Th>
              <Th>Token / class</Th>
              <Th>備註</Th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <Td mono>每張月曆(month)</Td>
              <Td mono>左右 --item-px、上下 --field-px(md 12)</Td>
              <Td mono>{DATE_GRID_CLASSNAMES.month.split(' ').filter((c) => /^p[xy]-/.test(c)).join(' ')}</Td>
              <Td>每張月曆自己四周留白;單張時就是面板邊到第一格的距離</Td>
            </tr>
            <tr>
              <Td mono>月份 caption</Td>
              <Td mono>h 24px</Td>
              <Td mono>h-field-xs</Td>
              <Td>單行。單月:年月靠左、‹ › 兩顆相鄰一起靠右;多月並排:年月置中、‹ 在第一張左、› 在最後一張右(date-grid.spec.md「Nav button canonical」)</Td>
            </tr>
            <tr>
              <Td mono>Nav 按鈕</Td>
              <Td mono>24×24</Td>
              <Td mono>size=xs iconOnly</Td>
              <Td>Button variant=text,視覺次要</Td>
            </tr>
            <tr>
              <Td mono>星期標頭</Td>
              <Td mono>md 28 / lg 32(寬 table-native 自動)</Td>
              <Td mono>{DATE_GRID_CLASSNAMES.weekday.split(' ').filter((c) => c.startsWith('h-')).join(' ')}</Td>
              <Td>寬度由 table 自動對齊日格</Td>
            </tr>
            <tr>
              <Td mono>日格</Td>
              <Td mono>28×28 (md) / 32×32 (lg)</Td>
              <Td mono>h-field-sm w-[var(--field-height-sm)]</Td>
              <Td><span className="text-fg-secondary font-medium">隨 density 縮放</span></Td>
            </tr>
            <tr>
              <Td mono>月份之間</Td>
              <Td mono>不設 gap(兩份內距,md 24)</Td>
              <Td mono>{DATE_GRID_CLASSNAMES.months}</Td>
              <Td>多月並排時(numberOfMonths ≥ 2);間距來自每張月曆自己的左右內距(date-grid.spec.md「Spacing canonical」)</Td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap gap-6 items-start">
        <div className="flex flex-col gap-2">
          <span className="text-caption font-medium text-fg-secondary">單月(預設)</span>
          <div className="bg-surface-raised border border-border rounded-md">
            <DateGrid mode="single" defaultMonth={STORY_TODAY} today={STORY_TODAY} locale={zhTW} />
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-caption font-medium text-fg-secondary">雙月並排(range 常用)</span>
          <div className="bg-surface-raised border border-border rounded-md">
            <DateGrid mode="single" defaultMonth={STORY_TODAY} today={STORY_TODAY} locale={zhTW} numberOfMonths={2} />
          </div>
        </div>
      </div>
    </div>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   5. Mode 行為 — single / multiple / range
   ═══════════════════════════════════════════════════════════════════════════ */

export const StateBehavior = {
  name: '狀態行為',
  render: () => {
    const ModeDemo = () => {
      const [single, setSingle] = useState<Date | undefined>(
        storyDate(10),
      )
      const [multiple, setMultiple] = useState<Date[]>([
        storyDate(5),
        storyDate(12),
        storyDate(20),
      ])
      const [range, setRange] = useState<DateRange | undefined>({
        from: storyDate(8),
        to: storyDate(18),
      })

      return (
        <div className="flex flex-wrap gap-6 items-start">
          <div className="flex flex-col gap-2 min-w-0">
            <span className="text-caption font-medium text-fg-secondary">mode="single"</span>
            <div className="bg-surface-raised border border-border rounded-md">
              <DateGrid
                mode="single"
                selected={single}
                onSelect={setSingle}
                defaultMonth={STORY_TODAY}
                today={STORY_TODAY}
                locale={zhTW}
              />
            </div>
            <p className="text-caption text-fg-muted max-w-[260px]">
              選一天回傳 Date。未設 required 時，再按同一天會清空選取。
            </p>
          </div>

          <div className="flex flex-col gap-2 min-w-0">
            <span className="text-caption font-medium text-fg-secondary">mode="multiple"</span>
            <div className="bg-surface-raised border border-border rounded-md">
              <DateGrid
                mode="multiple"
                selected={multiple}
                onSelect={(d) => setMultiple(d ?? [])}
                defaultMonth={STORY_TODAY}
                today={STORY_TODAY}
                locale={zhTW}
              />
            </div>
            <p className="text-caption text-fg-muted max-w-[260px]">
              每次加入或移除一天，更新 Date[]。
            </p>
          </div>

          <div className="flex flex-col gap-2 min-w-0">
            <span className="text-caption font-medium text-fg-secondary">mode="range"</span>
            <div className="bg-surface-raised border border-border rounded-md">
              <DateGrid
                mode="range"
                selected={range}
                onSelect={setRange}
                defaultMonth={STORY_TODAY}
                today={STORY_TODAY}
                locale={zhTW}
              />
            </div>
            <p className="text-caption text-fg-muted max-w-[260px]">
              DateRange 的 from 是起日，to 是迄日。選取尚未完成時可缺少迄日。
            </p>
          </div>
        </div>
      )
    }

    return (
      <div className="flex flex-col gap-6">
        <div>
          <H3>選取值與回呼</H3>
          <Desc>用 selected 傳入目前選取，onSelect 收到的值取決於 mode。</Desc>
        </div>
        <ModeDemo />
      </div>
    )
  },
}

/* ═══════════════════════════════════════════════════════════════════════════
   6. Accessibility — react-day-picker 內建 grid pattern
   ═══════════════════════════════════════════════════════════════════════════ */

export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleStack className="max-w-3xl text-body">
      <section>
        <H3 paragraph>讀屏標記</H3>
        <ul className="list-disc list-inside text-caption text-fg-secondary space-y-1">
          <li><code>role="grid"</code> 標示日期表格</li>
          <li><code>role="gridcell"</code> + <code>aria-selected</code> 標示日期格和選取狀態</li>
          <li>今天以 <code>data-today</code> 標示，讀屏名稱另有「今天」前綴。</li>
          <li>停用日的按鈕使用 <code>disabled</code>（focused 時改 <code>aria-disabled="true"</code>）+ cell <code>data-disabled</code></li>
          <li>相鄰月份使用 <code>data-outside</code>（單月 showOutsideDays 時仍 render 可互動 button，非 aria-hidden 隱藏；兩月以上不渲染 button，格帶 <code>data-hidden</code> 留空）</li>
        </ul>
      </section>
      <section>
        <H3 paragraph>鍵盤導覽</H3>
        <ul className="list-disc list-inside text-caption text-fg-secondary space-y-1">
          <li><kbd>←</kbd> <kbd>→</kbd> 移動一天，焦點移動時不會選取</li>
          <li><kbd>↑</kbd> <kbd>↓</kbd> 切週</li>
          <li><kbd>Shift+←</kbd> <kbd>Shift+→</kbd> 切月</li>
          <li><kbd>Shift+↑</kbd> <kbd>Shift+↓</kbd> 切年</li>
          <li><kbd>PgUp</kbd> <kbd>PgDn</kbd> 切月</li>
          <li><kbd>Shift+PgUp</kbd> <kbd>Shift+PgDn</kbd> 切年</li>
          <li><kbd>Home</kbd> <kbd>End</kbd> 行首 / 行尾</li>
          <li><kbd>Space</kbd> / <kbd>Enter</kbd> 選取日期並觸發 onSelect</li>
        </ul>
      </section>
    </ExampleStack>
  ),
}
