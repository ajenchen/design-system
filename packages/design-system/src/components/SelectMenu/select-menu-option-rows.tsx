/**
 * @internal SelectMenu 一組選項的列(Select / Combobox / PeoplePicker 的清單都經這裡)。
 *
 * 平常每一列都畫。`virtualScroll`(BL-505)開了只畫看得到的:規則與取捨 `select-menu.spec.md`「長清單只畫看得到的列(`virtualScroll`)」,
 * 畫哪幾列與讀屏的「第幾項」在 `lib/windowed-rows.tsx`,本檔只告訴它「反白在哪一列、哪一列最寬、哪些列到不了」。
 */
// ── 消費的 SSOT ──
// - 列:../Command/command.tsx 的 CommandItem;選項資料形狀:./select-menu-option.ts
// - 只畫看得到的列:lib/windowed-rows.tsx
// - 設計規則:./select-menu.spec.md
import * as React from 'react'
import { useCommandState } from 'cmdk'
import { CommandItem } from '@/design-system/components/Command/command'
import { commandFilter } from '@/design-system/components/Command/command-search'
import { WindowedRows, useWindowedRowAttributes, widestTextIndex } from '@/design-system/lib/windowed-rows'
import type { SelectMenuOption } from '@/design-system/components/SelectMenu/select-menu-option'

/** 列要的共同資料(一組裡每一列都一樣) */
interface OptionRowShared {
  multiple: boolean
  isSelected: (value: string) => boolean
  onSelect: (value: string) => void
  renderLabel?: (option: SelectMenuOption) => React.ReactNode
}

export interface SelectMenuOptionRowsProps extends OptionRowShared {
  options: SelectMenuOption[]
  size: 'sm' | 'md' | 'lg'
  virtualScroll: boolean
  /** 這一組前面已經有幾項、整份清單共幾項(只有 `virtualScroll` 用) */
  positionOffset: number
  setSize: number
}

export function SelectMenuOptionRows({ options, size, virtualScroll, positionOffset, setSize, ...shared }: SelectMenuOptionRowsProps) {
  if (!virtualScroll) return <>{options.map((option) => <OptionRow key={option.value} option={option} {...shared} />)}</>
  return <VirtualOptionRows options={options} size={size} positionOffset={positionOffset} setSize={setSize} {...shared} />
}

function OptionRow({ option, multiple, isSelected, onSelect, renderLabel }: OptionRowShared & { option: SelectMenuOption }) {
  const rowAttributes = useWindowedRowAttributes()
  return (
    <CommandItem
      // cmdk 以 value 當 identity;label 進 keywords 保搜尋命中(2026-07-06)
      value={option.value}
      keywords={searchKeywords(option)}
      disabled={option.disabled} disabledReason={option.disabledReason}
      onSelect={() => onSelect(option.value)}
      // 視覺 anatomy(icon / avatar / description / checkbox / 選中 × 鍵盤框、內層 role=presentation)全在 CommandItem 內的 MenuItem(2026-09-08 收斂,原本這裡自己再包一層 MenuItem + 手刻選中框)
      startIcon={option.icon}
      startIconClassName={option.iconClassName}
      avatar={option.avatar}
      startContent={option.startContent}
      description={option.description}
      checkbox={multiple}
      checkboxColor={multiple ? option.checkboxColor : undefined}
      checked={isSelected(option.value)}
      selected={!multiple && isSelected(option.value)}
      {...rowAttributes}
    >
      {renderLabel ? renderLabel(option) : option.label}
    </CommandItem>
  )
}

/** 搜尋比對的字:名字 + 說明(cmdk 的 keywords 與下面的 `rankOptions` 同一份) */
const searchKeywords = (option: SelectMenuOption) => (option.description ? [option.label, option.description] : [option.label])

/** 量到之前先用的列高(`--field-height-*` 的 md 密度值)。畫出第一列之後就換成實量。 */
const ROW_HEIGHT_ESTIMATE = { sm: 28, md: 32, lg: 36 } as const

function VirtualOptionRows({ options, size, positionOffset, setSize, ...shared }: Omit<SelectMenuOptionRowsProps, 'virtualScroll'>) {
  const active = useCommandState((state) => state.value)
  const indexByValue = React.useMemo(() => new Map(options.map((option, index) => [option.value.trim(), index])), [options])
  const alwaysDrawn = React.useMemo(() => [widestTextIndex(options.length, (i) => options[i].label)], [options])
  return (
    <WindowedRows
      count={options.length}
      rowKey={(i) => options[i].value}
      renderRow={(i) => <OptionRow option={options[i]} {...shared} />}
      rowKind={(i) => (options[i].description ? 'described' : 'single')}
      estimatedRowHeight={ROW_HEIGHT_ESTIMATE[size]}
      activeIndex={indexByValue.get(active) ?? -1}
      isUnreachable={(i) => Boolean(options[i].disabled && !options[i].disabledReason)}
      alwaysDrawn={alwaysDrawn}
      positionOffset={positionOffset}
      setSize={setSize}
    />
  )
}

/**
 * `virtualScroll` 時的本機搜尋:cmdk 是「每一列都掛著、各自算分、再搬 DOM」,列不在 DOM 就算不到,所以由資料算 —— 用同一支
 * `commandFilter`、同一份關鍵字,分數高的排前面(cmdk 1.1.1 `sort()` 同樣依分數排列、再依組內最高分排群組)。
 */
export function rankOptions(options: SelectMenuOption[], search: string): SelectMenuOption[] {
  return options
    .map((option) => ({ option, score: commandFilter(option.value, search, searchKeywords(option)) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ option }) => option)
}
