/**
 * TimeColumns — H/M/S scroll selector primitive(M17 Rule-of-3 SSOT)。
 *
 * 共用消費者:
 * - `TimePicker`(本元件家)
 * - `DatePicker showTime`(date + time)
 * - `DatePickerRange showTime`(range with time)
 *
 * 抽出原因:三個 picker 共用 H/M/S column scroll-pick 行為,公式重覆 = M17 違反。
 * 抽到 TimePicker/(time scroll selector 的 canonical 家)。
 *
 * ── 設計 ──
 * - Value:`TimeParts { hours, minutes, seconds }`(對齊 date-fns / Date getHours()...)
 * - Step:每欄獨立 `minuteStep` / `secondStep`(會議常用 15)
 * - Disabled:`disabledHours / disabledMinutes / disabledSeconds`(動態根據已選其他欄位)
 * - Visual:對齊 ref/timepicker.png — 多欄並排 + border-r 分隔
 * - 12 小時制(`clock`):時欄只列目前這半天、寫 12 / 01…11,最後多一欄上下午(TIME-12H-PANEL(定)2026-11-26)
 *
 * ── 消費的 SSOT ──
 * - 12 / 24 小時與上下午的字: `../DatePicker/range-format.ts` `resolveTimePanelFormat`(呼叫端算好傳 `clock`;本檔不自己判斷語系)、
 *   `clockHourValues` / `clockHourLabel` / `hourWithPeriod` / `periodOfHour`;規則 time-picker.spec.md「顯示格式化」「Panel 寬度」
 * - 欄寬: 每欄約 80px、容器寬隨欄數(time-picker.spec.md「Panel 寬度」),`timeColumnsWidthClass` 給 DatePicker 的面板佔位共用
 * - 欄內 item 狀態: `patterns/element-anatomy/item-anatomy.spec.md`「選中列 × 滑鼠 hover」+ time-picker.spec.md「欄內 item 狀態」
 */

import * as React from 'react'
import { ScrollArea } from '@/design-system/components/ScrollArea/scroll-area'
import { useI18n } from '@/design-system/lib/i18n/i18n-context'
import { smoothUnlessReduced } from '@/design-system/lib/scroll-behavior'
import { hasModifier } from '@/design-system/lib/modifier-keys'
import { cn } from '@/lib/utils'
import {
  clockHourLabel,
  clockHourValues,
  hourWithPeriod,
  periodOfHour,
  type TwelveHourClock,
} from '@/design-system/components/DatePicker/range-format'
import { isStrayRepeat } from '@/design-system/lib/press-run'

// ── Types ───────────────────────────────────────────────────────────────

export interface TimeParts {
  hours: number
  minutes: number
  seconds: number
}

export type TimeStep = 1 | 5 | 10 | 15 | 30

export interface TimeColumnsDisabled {
  hours?: number[]
  minutes?: number[]
  seconds?: number[]
}

// ── ISO time parsing ────────────────────────────────────────────────────

/** Parse "HH:MM:SS" / "HH:MM" / full ISO datetime — returns time parts only */
export function isoToTimeParts(iso: string | null | undefined): TimeParts | undefined {
  if (!iso) return undefined
  const timeMatch = iso.match(/(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?/)
  if (!timeMatch) return undefined
  const h = Number(timeMatch[1])
  const m = Number(timeMatch[2])
  const s = timeMatch[3] !== undefined ? Number(timeMatch[3]) : 0
  if (
    Number.isNaN(h) || h < 0 || h > 23 ||
    Number.isNaN(m) || m < 0 || m > 59 ||
    Number.isNaN(s) || s < 0 || s > 59
  ) return undefined
  return { hours: h, minutes: m, seconds: s }
}

/** Format time parts → "HH:MM" or "HH:MM:SS" depending on showSeconds */
export function timePartsToString(parts: TimeParts, showSeconds = false): string {
  const hh = String(parts.hours).padStart(2, '0')
  const mm = String(parts.minutes).padStart(2, '0')
  if (!showSeconds) return `${hh}:${mm}`
  const ss = String(parts.seconds).padStart(2, '0')
  return `${hh}:${mm}:${ss}`
}

// ── Range builder ───────────────────────────────────────────────────────

function buildRange(max: number, step: number): number[] {
  const arr: number[] = []
  for (let v = 0; v < max; v += step) arr.push(v)
  return arr
}

/** 「此刻」的分 / 秒對齊步進;進位到 60 時退回最後一格(不跨小時),值才一定落在欄裡列出來的那一格 */
export function alignTimeToStep(raw: number, step: number): number {
  const aligned = Math.round(raw / step) * step
  return aligned > 59 ? Math.floor(59 / step) * step : aligned
}

/** 現在的時刻,對齊步進;沒有秒欄時秒 = 0(TimePicker 與 DatePicker showTime 的「此刻」同一支) */
export function nowTimeParts(now: Date, { minuteStep, secondStep, showSeconds }: { minuteStep: TimeStep; secondStep: TimeStep; showSeconds: boolean }): TimeParts {
  return {
    hours: now.getHours(),
    minutes: alignTimeToStep(now.getMinutes(), minuteStep),
    seconds: showSeconds ? alignTimeToStep(now.getSeconds(), secondStep) : 0,
  }
}

/**
 * 各欄的停用清單,連「選了也沒有時刻可用」的那一格一起算進去:某個時底下的分(分底下的秒)全部停用,那個時本身也停用
 *(同「那半天 12 個時全部停用時,上下午那一格也停用」)。沒算進去時那一格看起來可選,滑鼠點了沒反應、方向鍵停在它前面過不去。
 */
export function withEmptySlotsDisabled(
  disabledAt: (parts: TimeParts) => TimeColumnsDisabled,
  { minuteStep, secondStep, showSeconds }: { minuteStep: TimeStep; secondStep: TimeStep; showSeconds: boolean },
): (parts: TimeParts) => TimeColumnsDisabled {
  const minuteEmpty = (parts: TimeParts) => {
    const off = showSeconds ? disabledAt(parts).seconds : undefined
    return Boolean(off?.length) && buildRange(60, secondStep).every((second) => off?.includes(second))
  }
  const hourEmpty = (parts: TimeParts) => {
    const off = disabledAt(parts).minutes
    return buildRange(60, minuteStep).every((minutes) => off?.includes(minutes) || minuteEmpty({ ...parts, minutes }))
  }
  return (parts) => {
    const off = disabledAt(parts)
    const hours = buildRange(24, 1).filter((hour) => !off.hours?.includes(hour) && hourEmpty({ ...parts, hours: hour }))
    const minutes = buildRange(60, minuteStep).filter((minute) => !off.minutes?.includes(minute) && minuteEmpty({ ...parts, minutes: minute }))
    return { ...off, hours: [...(off.hours ?? []), ...hours], minutes: [...(off.minutes ?? []), ...minutes] }
  }
}

/** 這個時刻是不是不可選(停用清單依這個時刻自己算;沒有秒欄時不看秒) */
export function isTimeDisabled(parts: TimeParts, disabledAt: (parts: TimeParts) => TimeColumnsDisabled, showSeconds: boolean): boolean {
  const off = disabledAt(parts)
  return Boolean(off.hours?.includes(parts.hours) || off.minutes?.includes(parts.minutes) || (showSeconds && off.seconds?.includes(parts.seconds)))
}

/**
 * 把時刻落到可選的格子:時 → 分 → 秒,停用的那一欄改成第一個可選的(停用清單隨前一欄重算;同切上下午「改選第一個可選的時」)。
 * `from`(手上那個時刻)本身就停用時(舊資料、規則後來才收緊),停用的那一欄改成往前最近的可選(沒有才第一個可選)—— 只改分不會把 20 點跳回 09 點。
 * 沒動到停用的就原樣;整欄都停用 = null(沒有可選的時刻,呼叫端不寫值)。
 */
export function toEnabledTime(
  parts: TimeParts,
  disabledAt: (parts: TimeParts) => TimeColumnsDisabled,
  { minuteStep, secondStep, showSeconds, from }: { minuteStep: TimeStep; secondStep: TimeStep; showSeconds: boolean; from?: TimeParts },
): TimeParts | null {
  const nearest = from !== undefined && isTimeDisabled(from, disabledAt, showSeconds)
  const pick = (current: number, values: number[], off: number[] | undefined) => {
    if (!off?.includes(current)) return current
    const enabled = values.filter((v) => !off.includes(v))
    return (nearest ? [...enabled].reverse().find((v) => v < current) : undefined) ?? enabled[0] ?? current
  }
  let next = { ...parts }
  next = { ...next, hours: pick(next.hours, buildRange(24, 1), disabledAt(next).hours) }
  next = { ...next, minutes: pick(next.minutes, buildRange(60, minuteStep), disabledAt(next).minutes) }
  if (showSeconds) next = { ...next, seconds: pick(next.seconds, buildRange(60, secondStep), disabledAt(next).seconds) }
  return isTimeDisabled(next, disabledAt, showSeconds) ? null : next
}

/** 欄內數字一律兩位數(時 / 分 / 秒;12 小時制的時欄也是 12、01…11) */
const pad2 = (v: number) => String(v).padStart(2, '0')

// ── Width(隨欄數)────────────────────────────────────────────────────────

/** 每欄約 80px、容器寬 = 欄數 × 80(time-picker.spec.md「Panel 寬度」);Tailwind 要看得到完整 class 字面,所以寫成對照表 */
const WIDTH_BY_COLUMN_COUNT: Readonly<Record<2 | 3 | 4, string>> = { 2: 'w-40', 3: 'w-60', 4: 'w-80' }

/** 面板容器寬:時 / 分(/ 秒)(/ 上下午)的欄數決定。TimeColumns 自己與 DatePicker 的時間面板佔位讀同一支 */
export function timeColumnsWidthClass(showSeconds: boolean, clock: TwelveHourClock | null | undefined): string {
  const count = (2 + (showSeconds ? 1 : 0) + (clock ? 1 : 0)) as 2 | 3 | 4
  return WIDTH_BY_COLUMN_COUNT[count]
}

// ── Single column ───────────────────────────────────────────────────────

interface TimeColumnProps {
  values: number[]
  selected: number
  /** disabled value set(動態根據其他欄位推) */
  disabledSet?: Set<number>
  label: string
  onSelect: (value: number) => void
  /** 右側分隔線(對齊 ref 多欄樣式) */
  withDivider?: boolean
  /** 每一格寫的字;預設兩位數字(12 小時制的時欄寫 12、01…11,上下午欄寫語系的上下午字) */
  formatValue?: (value: number) => string
}

// code-quality-allow: long-function — column 含 scroll-into-view useEffect / WAI-ARIA listbox 鍵盤 handler / 視覺 state 計算,拆 sub-fn 會切散 listbox accessibility 邏輯
function TimeColumn({ values, selected, disabledSet, label, onSelect, withDivider, formatValue = pad2 }: TimeColumnProps) {
  const listRef = React.useRef<HTMLDivElement>(null)

  // 開啟時跳到 selected 位置(置中);後續變更走 smooth。
  // 只捲這一欄自己的捲動區(Radix ScrollArea = Viewport > inner-div > content,所以往上找 viewport)。不用 scrollIntoView:
  // 它連外層能捲的一起捲 —— 窄畫面時間欄排在月曆下面,點一個時整個面板就跳到底、月曆被捲走(390 × 560 量到跳 97)。
  // mount 用 'auto' 避免開啟瞬間出現飄移,後續 user 操作走 'smooth'(同 Tabs/Chip/FileViewer canonical)。
  // 整塊藏起再打開(React `Activity`)也會重跑:捲過這一格就不再捲,留在使用者捲到的地方。
  const shownAtRef = React.useRef<number | undefined>(undefined)
  React.useEffect(() => {
    const list = listRef.current
    if (!list) return
    const idx = values.indexOf(selected)
    if (idx < 0) return
    const item = list.children[idx] as HTMLElement | undefined
    if (!item) return
    const viewport = list.closest<HTMLElement>('[data-radix-scroll-area-viewport]')
    if (!viewport) return
    // offsetTop 不受開啟動畫的縮放影響;list 是捲動內容的第一個元素,兩個 offsetTop 相減 = 在內容裡的位置
    const at = item.offsetTop - list.offsetTop
    if (at === shownAtRef.current) return
    const top = at - (viewport.clientHeight - item.offsetHeight) / 2
    viewport.scrollTo?.({ top, behavior: shownAtRef.current === undefined ? 'auto' : smoothUnlessReduced() })
    shownAtRef.current = at
  }, [values, selected])

  // a11y:穩定 id 前綴,讓 listbox `aria-activedescendant` 指向目前 active(= selected)option。
  // single-tabstop + 方向鍵 listbox 應透過 activedescendant 告知 AT 哪個 option active,
  // 否則 SR 方向鍵移動時讀不出目前 option(WAI-ARIA listbox virtual-focus 慣例)。
  const baseId = React.useId()

  // WAI-ARIA listbox keyboard pattern:ArrowUp/Down 切 option / Home / End 跳邊界。
  // Tab 跳離 listbox(走預設行為,不 stopPropagation)。
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (hasModifier(e)) return
    // 比數值、不比格子的位置:目前的值可能不在步進上(分 = 37、步進 15),↓ 要到 45、↑ 到 30(欄內的值一律由小到大)
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      const next = values.find((v) => v > selected && !disabledSet?.has(v))
      if (next !== undefined) onSelect(next)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      const previous = [...values].reverse().find((v) => v < selected && !disabledSet?.has(v))
      if (previous !== undefined) onSelect(previous)
    } else if (e.key === 'Home') {
      e.preventDefault()
      const first = values.find((v) => !disabledSet?.has(v))
      if (first !== undefined) onSelect(first)
    } else if (e.key === 'End') {
      e.preventDefault()
      for (let i = values.length - 1; i >= 0; i--) {
        if (!disabledSet?.has(values[i])) {
          onSelect(values[i])
          break
        }
      }
    }
  }

  // WAI-ARIA listbox pattern:role=listbox 直接包 role=option(button),不另用 li 包
  // (li role=option + 內含 button 會被 axe 抓 nested-interactive)
  // 高度策略:本 primitive 不鎖死 height(對齊 ScrollArea / Combobox 同 idiom)。
  // ScrollArea 用 h-full,parent flex container 控高 — 讓 consumer:
  //   - TimePicker:wrap in h-[216px] container(預設 ~7 items)
  //   - DatePicker showTime / Range:flex-row items-stretch + calendar 一起決定高度(自動同高)
  return (
    // viewportTabIndex=-1:焦點直接落 listbox(有 keydown),消除「Viewport+listbox 雙 tab stop
    // + 焦點落 Viewport 時 ↑/↓ 觸發原生捲動非選值」a11y bug(axe 由 listbox tabIndex=0 滿足)
    <ScrollArea viewportTabIndex={-1} className={cn('flex-1 h-full', withDivider && 'border-r border-divider')}>
      <div
        ref={listRef}
        role="listbox"
        aria-label={label}
        // guard values.includes:off-step value(如 minuteStep=15 但分=07)的 option 未渲染,
        // 指向未渲染 id = 懸空 ARIA 參照(AT 讀空);僅真實渲染的 option 才掛
        aria-activedescendant={selected != null && values.includes(selected) ? `${baseId}-opt-${selected}` : undefined}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        // @focus-suppress A — 虛擬游標容器(aria-activedescendant 永遠指向 selected);承擔者:被指到的 option 在本容器
        //   focus-visible 時畫 focus-ring-inset(下方 `group-focus-visible/listbox:aria-selected:`)。2026-09-09 之前框畫在
        //   容器整圈上、不指名是哪一格 —— focus-canonical A 類:框畫在被指到的項目上,不畫容器。
        className="group/listbox flex flex-col py-2 outline-none"
      >
        {values.map((v) => {
          const isSelected = v === selected
          const isDisabled = disabledSet?.has(v) ?? false
          return (
            <button
              key={v}
              id={`${baseId}-opt-${v}`}
              type="button"
              role="option"
              aria-selected={isSelected}
              disabled={isDisabled}
              // tabIndex=-1:listbox 自身 tabbable + 用 ArrowUp/Down 切 option(WAI-ARIA roving),
              // 不讓每個 option 都進 Tab order(會 Tab 84 次過完 hours+minutes)
              tabIndex={-1}
              // 點選後把 DOM 焦點還給 listbox:tabIndex=-1 的 button 被點時會拿到焦點,接著用方向鍵,
              // 瀏覽器會把 :focus-visible 的外描邊畫在**那顆停留的舊按鈕**上(游標其實已經走了)。
              // 焦點回到 listbox,框就跟著 aria-activedescendant 走;程式化 focus 不會觸發 :focus-visible(滑鼠模態)。
              // 連點的第二下以後不選(time-picker.spec.md「連點只算一下」):選了這一格會捲到中間,滑鼠底下換成別格
              onClick={(e) => { if (!isStrayRepeat(e.nativeEvent, e.currentTarget)) onSelect(v); listRef.current?.focus({ preventScroll: true }) }}
              className={cn(
                'w-full h-field-sm text-body tabular-nums',
                'flex items-center justify-center',
                'cursor-pointer',
                // hover 底色瞬間切換,不做過渡(user 2026-09-10 拍板「第三題改成全部瞬間」;SSOT = tokens/motion/motion.spec.md「hover 回饋不做過渡」)
                'hover:bg-neutral-hover',
                // 2026-08-11(SSOT = item-anatomy「選中 × 互動疊加」):滑鼠釘住本就正確。
                // 2026-09-07 C11:刪掉 `focus-visible:bg-neutral-selected-focus` —— 本元件走
                // aria-activedescendant 虛擬焦點(listbox tabIndex=0 / option tabIndex=-1),那條從未 match 過。
                // 本元件 selection-follows-focus(aria-activedescendant 永遠指向 `selected`),
                // 所以「選中 × 游標」= 框疊在選中底色上(focus-canonical 規則二,user 2026-09-09 拍板):
                // listbox 拿到鍵盤焦點時框畫在被指到的這一格、不畫容器整圈(A 類);何時畫交給瀏覽器的 :focus-visible。
                isSelected && 'bg-neutral-selected text-foreground hover:bg-neutral-selected',
                'group-focus-visible/listbox:aria-selected:focus-ring-inset',
                isDisabled && 'text-fg-disabled cursor-not-allowed',
                // 停用項滑過不給回饋 = hover 釘在自己的靜止底色:未選中 → 透明;選中 → 維持上方的 hover:bg-neutral-selected
                //(item-anatomy.spec.md 狀態表「選中列 × 滑鼠 hover」那一列:釘住不變 + time-picker.spec.md「欄內 item 狀態」表)。
                // 之前一律 hover:bg-transparent,twMerge 會蓋掉選中那條,選中又停用的格滑過就變成透明。
                isDisabled && !isSelected && 'hover:bg-transparent',
              )}
            >
              {formatValue(v)}
            </button>
          )
        })}
      </div>
    </ScrollArea>
  )
}

// ── Composite — H/M/S columns ──────────────────────────────────────────

export interface TimeColumnsProps {
  value?: TimeParts
  onChange: (next: TimeParts) => void
  showSeconds?: boolean
  minuteStep?: TimeStep
  secondStep?: TimeStep
  /** 動態 disabled 各欄位 value 子集 */
  disabled?: TimeColumnsDisabled
  className?: string
  /** 是否在最左側加 border-l(配 DatePicker showTime / Range date+time 拼接時用) */
  leadingDivider?: boolean
  /**
   * 12 小時制的資訊(`range-format.ts` `resolveTimePanelFormat(...).clock`,與欄位裡的字同一份判斷);null / 不傳 = 24 小時制(時欄 00–23 一欄)。
   * 有值時:時欄只列目前這半天(寫 12、01…11)、最後多一欄上下午 —— TIME-12H-PANEL(定)2026-11-26。
   */
  clock?: TwelveHourClock | null
}

/** 上下午欄的兩格(值 0 = 上午、1 = 下午,與 `periodOfHour` 同一套) */
const PERIOD_VALUES = [0, 1]

// code-quality-allow: long-function — 時 / 分 / 秒 / 上下午四欄的值、停用集合與切上下午的規則彼此相依,拆開會把「切半天時時留在同一格」散到兩處(2026-11-26 複查;規則住 time-picker.spec.md「面板的 12 / 24 小時」)
export function TimeColumns({
  value,
  onChange,
  showSeconds = false,
  minuteStep = 1,
  secondStep = 1,
  disabled,
  className,
  leadingDivider = false,
  clock = null,
}: TimeColumnsProps) {
  // 各欄 listbox 的讀屏名稱:I18nProvider `time-picker.hour` / `minute` / `second` / `period` → DS 預設(DatePicker showTime 也用這一份欄)
  const { t } = useI18n()
  const safeValue: TimeParts = value ?? { hours: 0, minutes: 0, seconds: 0 }
  const hourCycle = clock?.hourCycle ?? null
  const period = periodOfHour(safeValue.hours)
  // 12 小時制:時欄只列這半天的 12 個時(值仍是 0–23);相依只放基本型別,免得每次 render 換陣列、重跑捲動定位
  const hourValues = React.useMemo(() => (hourCycle ? clockHourValues(period * 12) : buildRange(24, 1)), [hourCycle, period])
  const minuteValues = React.useMemo(() => buildRange(60, minuteStep), [minuteStep])
  const secondValues = React.useMemo(() => buildRange(60, secondStep), [secondStep])

  const disabledSets = React.useMemo(() => ({
    hours:   disabled?.hours   ? new Set(disabled.hours)   : undefined,
    minutes: disabled?.minutes ? new Set(disabled.minutes) : undefined,
    seconds: disabled?.seconds ? new Set(disabled.seconds) : undefined,
  }), [disabled?.hours, disabled?.minutes, disabled?.seconds])

  // 上下午欄:那半天 12 個時全部停用時,那一格也停用(切過去沒有任何時可選)
  const periodDisabled = React.useMemo(() => {
    const hours = disabledSets.hours
    if (!hours) return undefined
    const off = PERIOD_VALUES.filter((p) => clockHourValues(p * 12).every((h) => hours.has(h)))
    return off.length ? new Set(off) : undefined
  }, [disabledSets.hours])

  // 切上下午:時留在鐘面同一格(下午 2 點 ↔ 上午 2 點);那一格剛好停用 → 改選那半天第一個可選的時
  const selectPeriod = (next: number) => {
    const target = next === 1 ? 1 : 0
    const sameDial = hourWithPeriod(safeValue.hours, target)
    const hours = disabledSets.hours?.has(sameDial)
      ? (clockHourValues(target * 12).find((h) => !disabledSets.hours?.has(h)) ?? sameDial)
      : sameDial
    onChange({ ...safeValue, hours })
  }

  // 欄位順序:時 → 分 →(秒)→(上下午);上下午排最後【AI 推導 2026-11-26:開面板焦點仍落在時欄】。
  // 分隔線畫在「除了最後一欄」的每一欄右側
  const lastColumn = clock ? 'period' : showSeconds ? 'seconds' : 'minutes'

  return (
    <div
      className={cn(
        'flex flex-row',
        timeColumnsWidthClass(showSeconds, clock),
        leadingDivider && 'border-l border-divider',
        className,
      )}
    >
      <TimeColumn
        values={hourValues}
        selected={safeValue.hours}
        disabledSet={disabledSets.hours}
        // 讀屏文字中文(全庫 SR label 中文,2026-07-04;同元件的「清除時間」「選擇時間」早已是中文,只有三欄的 listbox 名稱漏了)
        label={t('time-picker', 'hour', '時')}
        onSelect={(h) => onChange({ ...safeValue, hours: h })}
        withDivider
        formatValue={hourCycle ? (h) => pad2(clockHourLabel(h, hourCycle)) : pad2}
      />
      <TimeColumn
        values={minuteValues}
        selected={safeValue.minutes}
        disabledSet={disabledSets.minutes}
        label={t('time-picker', 'minute', '分')}
        onSelect={(m) => onChange({ ...safeValue, minutes: m })}
        withDivider={lastColumn !== 'minutes'}
      />
      {showSeconds && (
        <TimeColumn
          values={secondValues}
          selected={safeValue.seconds}
          disabledSet={disabledSets.seconds}
          label={t('time-picker', 'second', '秒')}
          onSelect={(s) => onChange({ ...safeValue, seconds: s })}
          withDivider={lastColumn !== 'seconds'}
        />
      )}
      {clock && (
        <TimeColumn
          values={PERIOD_VALUES}
          selected={period}
          disabledSet={periodDisabled}
          // 讀屏名稱【AI 推導 2026-11-26】:與「時」「分」「秒」同樣用中文短詞
          label={t('time-picker', 'period', '上下午')}
          onSelect={selectPeriod}
          formatValue={(p) => clock.periodLabels[p === 1 ? 1 : 0]}
        />
      )}
    </div>
  )
}
