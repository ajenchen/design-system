import * as React from 'react'
import { Filter } from 'lucide-react'
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverHeader,
  PopoverBody,
  PopoverFooter,
  PopoverTitle,
} from '@/design-system/components/Popover/popover'
import { Button } from '@/design-system/components/Button/button'
import { Command, CommandList, CommandGroup, CommandItem } from '@/design-system/components/Command/command'

/**
 * 「依狀態篩選」浮層 —— 範例裡要拿一個篩選浮層當示意時,一律用這一份(2026-11-29)。
 *
 * 消費者:Popover 展示「篩選面板」與 test-only「開啟狀態」、設計規格「元件檢閱器」
 * (Popover 設計原則「使用指引」用它自己的面板)。2026-11-29 前同一種「標頭 + 勾選項 + 清除 / 套用」在 Popover 各頁與 Coachmark / Sheet 設計原則各抄一份
 * (設計規格寫成「依類型篩選」、設計原則與 Coachmark / Sheet 用勾選群組自組),user 在審核頁:
 * 「到底為何要展示那麼長這樣的範例？完全都是一模一樣只有內容不同而已欸」。
 *
 * 內容的依據:
 * - body 主體就是一份可選清單 → 走選單列(`patterns/overlay-surface/overlay-surface.spec.md`「預設:浮層的 body 是一份可選清單 → 走選單列」;
 *   `components/Popover/popover.spec.md`「按鈕彈出的清單:選單、選單型清單、面板」要草稿那一列:不用勾選群組自組)。
 *   容器用 `Command`(cmdk):`menu-item.spec.md`「何時用 / 何時不用」要求選單項目待在提供鍵盤導覽與 listbox 結構的容器內。
 * - 留白:清單外框由 `CommandList` 帶 `data-layout-region="unbounded"`,主體頂 / 底由容器自判 = 0
 *   (`tokens/layoutSpace/layoutSpace.spec.md` 規則 4 表 unbounded 列);主體只撤左右內距(`!px-0`)。
 * - 列的水平內距設在清單容器上(`Command gutter="surface"` = `--layout-space-loose`),**不寫在單列的 className**:
 *   `CommandItem` 是兩層,外層 cmdk Item 恆為 `p-0`、內層 `MenuItem` 才帶內距,寫在 className 會兩層相加
 *   (2026-09-17 實測 16 + 12 = 28px;機械閘 `scripts/gates/browser/overlay-footer-gutter-invariant.mjs`「列前緣對齊標題」)。
 *   目的是讓列的最前緣(勾選框)對齊標題與 footer 按鈕左緣(overlay-surface.spec.md「Canonical pattern」第 2 條),對齊的是前緣不是文字。
 * - 暫存 → 套用:勾選只改暫存,按「套用」才寫回、觸發鈕顯示已套用的條件、收起浮層;每次打開從已套用的條件開始
 *   (對照 DropdownMenu 點一項就生效;popover.spec.md「按鈕彈出的清單:選單、選單型清單、面板」第 1 步 = 要草稿)。
 * - footer:操作選取(清除)靠左、提交(套用)靠右,按鈕照內容寬(overlay-surface.spec.md「選取類浮層的 footer 內容順序」UD-H15)。
 * - 對齊:觸發鈕在左 → `align="start"`(elevation.spec.md「擺放」第 2 條);只有設計規格「元件檢閱器」從 Controls 換。
 */
const STATUS_OPTIONS = ['待處理', '進行中', '已完成', '已封存'] as const

export interface StatusFilterPopoverProps {
  /** 一掛上就開著(只給 test-only 快照與元件檢閱器) */
  defaultOpen?: boolean
  side?: 'top' | 'right' | 'bottom' | 'left'
  align?: 'start' | 'center' | 'end'
  sideOffset?: number
  /** PopoverContent 的 `width`(不傳 = 預設 18rem) */
  width?: number
  /** 元件檢閱器的結構開關;拿掉標題時浮層改用 aria-label 取名(popover.spec.md「A11y 預設」naked popover) */
  showHeader?: boolean
  showFooter?: boolean
}

export function StatusFilterPopover({
  defaultOpen = false, side, align = 'start', sideOffset, width, showHeader = true, showFooter = true,
}: StatusFilterPopoverProps) {
  const [open, setOpen] = React.useState(defaultOpen)
  const [applied, setApplied] = React.useState<string[]>(['待處理', '進行中'])
  const [staged, setStaged] = React.useState<string[]>(applied)
  const handleOpenChange = (next: boolean) => {
    if (next) setStaged(applied)
    setOpen(next)
  }
  const toggle = (value: string) =>
    setStaged((prev) => (prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]))
  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button variant="tertiary" startIcon={Filter}>{applied.length ? `狀態:${applied.join('、')}` : '依狀態篩選'}</Button>
      </PopoverTrigger>
      <PopoverContent side={side} align={align} sideOffset={sideOffset} width={width} aria-label={showHeader ? undefined : '依狀態篩選'}>
        {showHeader && (
          <PopoverHeader>
            <PopoverTitle>依狀態篩選</PopoverTitle>
          </PopoverHeader>
        )}
        <PopoverBody className="!px-0">
          <Command label="狀態選項" gutter="surface">
            <CommandList>
              <CommandGroup>
                {STATUS_OPTIONS.map((status) => (
                  <CommandItem key={status} value={status} checkbox checked={staged.includes(status)} onSelect={() => toggle(status)}>
                    {status}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverBody>
        {showFooter && (
          <PopoverFooter className="justify-between">
            <Button variant="tertiary" size="sm" onClick={() => setStaged([])}>清除</Button>
            <Button variant="primary" size="sm" onClick={() => { setApplied(staged); setOpen(false) }}>套用</Button>
          </PopoverFooter>
        )}
      </PopoverContent>
    </Popover>
  )
}
