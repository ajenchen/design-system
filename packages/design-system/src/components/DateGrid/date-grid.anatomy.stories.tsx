// @anatomy-rationale: 複查 2026-12-23
//   Inspector N/A — 月曆沒有可切換的外觀設定(選法、並排月數、語系都由呼叫端固定),原本那頁的尺寸、字級與狀態色
//     就是下面「尺寸對照表」和「色彩對照表」的同一份資料,留一份。
import type { Meta } from '@storybook/react-vite'
import { useState } from 'react'
import { zhTW } from 'date-fns/locale/zh-TW'
import type { DateRange } from 'react-day-picker'
import { DateGrid, DATE_GRID_CLASSNAMES } from './date-grid'
import { markedDays } from './marked-days'
import { DocTable, SpecLabel, Td, Th, TokenCell, DocText } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { WideFigure } from '@/design-system/stories-helpers/examples/document'
import { ExampleSection, ExampleStack, StoryLink, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'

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
  | 'dayMarked'

interface PartSpec {
  label: string
  bg: string
  text: string
  border: string
  extra?: string
}

const PARTS: Record<PartKey, PartSpec> = {
  caption:      { label: '月份標題',    bg: 'transparent',     text: '--foreground',  border: 'transparent', extra: 'text-body font-medium' },
  nav:          { label: 'Nav 按鈕',    bg: 'transparent',     text: '--foreground',  border: 'transparent', extra: 'Button variant=text' },
  weekday:      { label: '星期標頭',    bg: 'transparent',     text: '--foreground',  border: 'transparent', extra: 'text-body font-medium' },
  day:          { label: '日格(default)', bg: 'transparent',   text: '--foreground',  border: 'transparent', extra: 'rounded-full' },
  daySelected:  { label: 'Selected',     bg: '--primary',       text: '--on-emphasis',   border: 'transparent' },
  dayToday:     { label: 'Today(未選)', bg: 'transparent',     text: '--foreground',  border: 'transparent', extra: '數字下方 --primary 底線(underline bar)' },
  dayHover:     { label: 'Hover',        bg: 'transparent',     text: '--foreground',  border: '--primary-hover', extra: '未選日外圈 1.5px，背景透明' },
  dayOutside:   { label: 'Outside 月份', bg: 'transparent',     text: '--fg-muted',    border: 'transparent' },
  dayDisabled:  { label: 'Disabled',     bg: '--bg-disabled',   text: '--fg-disabled', border: 'transparent', extra: 'bg-disabled · cursor-not-allowed · native disabled' },
  dayFocus:     { label: 'Focus-visible',bg: 'transparent',     text: '--foreground',  border: '--ring',      extra: 'focus-visible:focus-ring-inset · 內描邊往內 2px;填色格 focus-ring-inset-emphasis(1px 白線退 3px)' },
  dayMarked:    { label: '標記點',       bg: '--fg-muted',      text: '--foreground',  border: 'transparent', extra: '數字正上方 3px 圓點;選中的日子改 --on-emphasis,不能選的日子改 --fg-disabled' },
}

const PART_ORDER: PartKey[] = [
  'day', 'daySelected', 'dayToday', 'dayHover', 'dayFocus', 'dayOutside', 'dayDisabled', 'dayMarked',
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
    className="rounded-md px-2 py-1 text-caption font-mono border border-dashed flex items-center justify-center"
    style={{
      borderColor: `var(--${color})`,
      backgroundColor: `var(--${color}-subtle)`,
      color: `var(--${color}-text)`,
    }}
  >
    {children ?? label}
  </div>
)

export const Overview = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection title="月曆結構" description="年月與換月按鈕共用一列，下方依序是星期和日期。單月時年月靠左，兩顆按鈕一起靠右。多月並排時年月置中，按鈕分居最外側。">
        <WideFigure aria-label="月曆結構圖">
          <div className="inline-flex flex-col gap-2 border-2 border-dashed border-primary/30 rounded-md p-4 bg-surface">
            {/* 單月標頭(D16):caption 靠左、‹ › 相鄰靠右 —— 與「狀態行為」實際渲染的同一排法 */}
            <div className="flex items-center justify-between gap-2">
              <AnatomyBox label="caption_label" color="success" />
              <div className="flex items-center gap-2">
                <AnatomyBox label="button_previous" color="info" />
                <AnatomyBox label="button_next" color="info" />
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1">
              {/* 星期順序照「狀態行為」實際渲染的 zhTW(週日起,語系的 CLDR;2026-11-24 前是 date-fns 物件寫的週一起) */}
              {['日', '一', '二', '三', '四', '五', '六'].map((d) => (
                <AnatomyBox key={d} label="weekday" color="warning">{d}</AnatomyBox>
              ))}
              {Array.from({ length: 14 }).map((_, i) => (
                <AnatomyBox key={i} label="day" color="magenta">{i + 1}</AnatomyBox>
              ))}
            </div>
          </div>
        </WideFigure>
      </ExampleSection>

      <ExampleSection title="屬性速查">
        <DocTable align="middle">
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
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. 色彩對照 — Part × State Token Matrix
   ═══════════════════════════════════════════════════════════════════════════ */

export const ColorMatrix = {
  name: '色彩對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="日格狀態 × Token 對照" description="選中今天時，實心底色保留，底線改用 on-emphasis。">
        <DocTable>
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
                        {p.extra && <SpecLabel>{p.extra}</SpecLabel>}
                      </div>
                    </Td>
                  </tr>
                )
              })}
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection title="其他區塊 Token">
        <DocTable>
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
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. 尺寸對照 — DateGrid 固定尺寸說明
   ═══════════════════════════════════════════════════════════════════════════ */

export const SizeMatrix = {
  name: '尺寸對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="月曆與日期格尺寸" description={<>星期欄與日期欄靠表格對齊。兩個月並排的樣子，見展示的<StoryLink kind="Design System/Internal/DateGrid/展示" name="範圍 — 分析時段 / 訂單範圍">營收報表時段</StoryLink>。</>}>
        <DocTable>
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
                <Td>每張月曆自己四周留白。單張時就是面板邊到第一格的距離。</Td>
              </tr>
              <tr>
                <Td mono>月份 caption</Td>
                <Td mono>h 24px</Td>
                <Td mono>h-field-xs</Td>
                <Td>與換月按鈕同高</Td>
              </tr>
              <tr>
                <Td mono>Nav 按鈕</Td>
                <Td mono>24×24</Td>
                <Td mono>size=xs iconOnly</Td>
                <Td>—</Td>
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
                <Td>隨 density 縮放，數字用 text-body 一般字重</Td>
              </tr>
              <tr>
                <Td mono>格距</Td>
                <Td mono>水平與垂直各 4px</Td>
                <Td mono>{DATE_GRID_CLASSNAMES.month_grid.split(' ').filter((c) => c.startsWith('border-spacing')).join(' ')}</Td>
                <Td>不隨 density 改變</Td>
              </tr>
              <tr>
                <Td mono>月份之間</Td>
                <Td mono>不設 gap(兩份內距,md 24)</Td>
                <Td mono>{DATE_GRID_CLASSNAMES.months}</Td>
                <Td>多月並排時（numberOfMonths ≥ 2），間距就是每張月曆自己的左右內距。</Td>
              </tr>
            </tbody>
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   4. Mode 行為 — single / multiple / range
   ═══════════════════════════════════════════════════════════════════════════ */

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
        <SpecLabel strong>mode="single"</SpecLabel>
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
        <div className="max-w-[260px]"><DocText>選一天回傳 Date。未設 required 時，再按同一天會清空選取。</DocText></div>
      </div>

      <div className="flex flex-col gap-2 min-w-0">
        <SpecLabel strong>mode="multiple"</SpecLabel>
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
        <div className="max-w-[260px]"><DocText>每次加入或移除一天，更新 Date[]。</DocText></div>
      </div>

      <div className="flex flex-col gap-2 min-w-0">
        <SpecLabel strong>mode="range"</SpecLabel>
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
        <div className="max-w-[260px]"><DocText>DateRange 的 from 是起日，to 是迄日。選取尚未完成時可缺少迄日。</DocText></div>
      </div>
    </div>
  )
}

// 標記的日子涵蓋每一種長相:鄰月 30、不能選 2、一般 9、今天 15、選中 22
const MEETING_COUNTS = new Map([[storyDate(0), 1], [storyDate(2), 1], [storyDate(9), 2], [storyDate(15), 1], [storyDate(22), 3], [storyDate(32), 1]].map(([day, count]) => [Number(day), count]))

const MarkedDaysDemo = () => {
  const [selected, setSelected] = useState<Date | undefined>(storyDate(22))
  return (
    <div className="bg-surface-raised border border-border rounded-md w-fit">
      <DateGrid
        mode="single"
        locale={zhTW}
        today={STORY_TODAY}
        defaultMonth={STORY_TODAY}
        selected={selected}
        onSelect={setSelected}
        disabled={[storyDate(2), storyDate(3)]}
        {...markedDays((date, fullDate) => (MEETING_COUNTS.has(date.getTime()) ? `${fullDate}，${MEETING_COUNTS.get(date.getTime())} 場會議` : undefined))}
      />
    </div>
  )
}

export const StateBehavior = {
  name: '狀態行為',
  render: () => {
    return (
      <ExampleStack>
        <ExampleSection title="選取值與回呼" description="用 selected 傳入目前選取，onSelect 收到的值取決於 mode。">
          <ModeDemo />
        </ExampleSection>
        <ExampleSection title="標記點" description="有會議的日子在數字上方有一顆點。點的顏色在一般日子和鄰月相同，選中和不能選的日子跟數字同色。">
          <MarkedDaysDemo />
        </ExampleSection>
      </ExampleStack>
    )
  },
}

/* ═══════════════════════════════════════════════════════════════════════════
   5. Accessibility — react-day-picker 內建 grid pattern
   ═══════════════════════════════════════════════════════════════════════════ */

export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleStack>
      <ExampleSection title="讀屏標記" paragraph>
        <TutorialList>
          <li><code>role="grid"</code> 標示日期表格</li>
          <li><code>role="gridcell"</code> + <code>aria-selected</code> 標示日期格和選取狀態</li>
          <li>今天以 <code>data-today</code> 標示，讀屏名稱另有「今天」前綴。</li>
          <li>標記點不單靠看：畫了點的日子，讀屏名稱裡一定有 <code>markedDays</code> 給的字，例如「2026年7月9日 星期四，2 場會議」。</li>
          <li>停用日的按鈕使用 <code>disabled</code>（focused 時改 <code>aria-disabled="true"</code>）+ cell <code>data-disabled</code></li>
          <li>相鄰月份使用 <code>data-outside</code>（單月 showOutsideDays 時仍 render 可互動 button，非 aria-hidden 隱藏；兩月以上不渲染 button，格帶 <code>data-hidden</code> 留空）</li>
        </TutorialList>
      </ExampleSection>
      <ExampleSection title="鍵盤導覽" paragraph>
        <TutorialList>
          <li><kbd>←</kbd> <kbd>→</kbd> 移動一天，焦點移動時不會選取</li>
          <li><kbd>↑</kbd> <kbd>↓</kbd> 切週</li>
          <li><kbd>Shift+←</kbd> <kbd>Shift+→</kbd> 切月</li>
          <li><kbd>Shift+↑</kbd> <kbd>Shift+↓</kbd> 切年</li>
          <li><kbd>PgUp</kbd> <kbd>PgDn</kbd> 切月</li>
          <li><kbd>Shift+PgUp</kbd> <kbd>Shift+PgDn</kbd> 切年</li>
          <li><kbd>Home</kbd> <kbd>End</kbd> 行首 / 行尾</li>
          <li><kbd>Space</kbd> / <kbd>Enter</kbd> 選取日期並觸發 onSelect</li>
        </TutorialList>
      </ExampleSection>
    </ExampleStack>
  ),
}
