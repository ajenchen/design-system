import * as React from 'react'
import { cn } from '@/lib/utils'
import type { LucideIcon } from 'lucide-react'
import { Button } from '@/design-system/components/Button/button'
import { DropdownMenuItem } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '@/design-system/components/Popover/popover'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { ToolbarItem } from '@/design-system/patterns/action-bar/toolbar'

/**
 * 資料工具列 —— 整頁示範用的「左搜尋 / 右操作」零件(2026-09-16)。
 *
 * SSOT:`patterns/action-bar/action-bar.spec.md`「七、空間不足時的降級」的「搜尋框」小節。
 * 四支整頁示範(DataTable WithBulkActions / Roadmap、AppShell 主側欄+分頁、AgentPanel UrlRegistryDemo)原本各抄一份同樣的 markup,
 * 搜尋框外層 `flex-1 max-w-sm` 沒有明確下限 —— 瀏覽器排版預設「格子不得比自己的內容窄」
 * (CSS Flexbox §4.5 automatic minimum size,https://www.w3.org/TR/css-flexbox-1/#min-size-auto),
 * 而原生 `<input>` 內建約 20 字元寬,整顆搜尋框卡在 204px 縮不下去;工具列又不換行、不裁切,所以空間不夠時整列往右溢出,
 * 主按鈕右緣跑出表格(user 2026-09-16 回報:視窗小時搜尋框把「新增任務」按鈕往右推出去,按鈕右緣對不齊表格右緣)。
 *
 * 這裡把幾何定一次,四支示範都消費它:
 * - 搜尋框是列裡**唯一可壓縮**的項目:上限 `max-w-xs`(320px;2026-11-26 user 選甲、原 384,理由見 action-bar.spec.md 七「搜尋框」「上限」列),下限 `min-w-40`(160px = sm 欄位的放大鏡 + 內距 50px + 約 7.8 個
 *   14px 中文字;示範裡最長的提示字「搜尋商品 / SKU」整顆需 146px,四句都放得下)。**值由消費端(示範)自己定,不建 token** ——
 *   `tokens/token-system.spec.md`「判斷流程」第 0 題:消費者只算 DS 元件與產品端程式,只有 stories / 範例重複不構成建 token 的理由。
 *   世界級同樣不為此發 token:Carbon 表格工具列的搜尋收合時吃通用版面尺寸 `layout.size('height')`、展開時 `inline-size: 100%`
 *   (https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/data-table/action/_data-table-action.scss);
 *   Polaris 只有通用寬度刻度 `width-0…width-3200`(https://github.com/Shopify/polaris/blob/main/polaris-tokens/src/themes/base/width.ts);
 *   MUI Data Grid 的快速篩選沒有任何寬度 token(https://github.com/mui/mui-x/blob/master/packages/x-data-grid/src/components/quickFilter/QuickFilter.tsx)。
 * - 搜尋框縮到下限還放不下,操作群才讓:外層 `min-w-0` 把真正剩下的寬交給裡面的 `<Toolbar>`,由它依 `priority` 收進末端「⋯」(action-bar.spec.md 七「末端溢出的操作列」)。
 *   收起後多出來的零頭留在左邊(`justify-end`),最後一顆仍對齊表格右緣;永遠一行、不折行(`flex-nowrap`),「⋯」不掉到主按鈕下面。
 *   2026-12-29 前外層寫死 `shrink-0`:Toolbar 永遠拿到全部攤開的寬、量不到不夠寬,包了 `ToolbarItem` 也不會收。按鈕本身不被擠由 Button 自己保證。
 *   整列 `min-w-0`;搜尋框 ↔ 操作群間距 = `--layout-space-loose`(並列元素主間距,`layoutSpace.spec.md`;
 *   user 2026-09-16 裁示至少要隔一個 loose),操作群內部鈕距維持 `gap-2`(action-bar.spec.md 分隔線段)。
 * - 操作群 3 顆以上(數法照 `ds-canonical/references/keyboard-model-canonical.md`「工具列:整條一站 + ← →」:此刻走得到的控件)時,
 *   示範把操作群包成 `<Toolbar aria-label=…>`(`patterns/action-bar/toolbar.tsx`,action-bar.spec.md 七「預設接口」;2026-12-20 BL-633,
 *   DataTable WithBulkActions / Roadmap):整條一個 Tab 停點、← → / Home / End 在裡面走,末端「⋯」用 `ToolbarOverflowMenu`。
 *   搜尋框留在 Toolbar 外面(操作群才能整條一站),仍是本零件的左格;操作群外層 `data-toolbar-actions` 不變(上面幾何與機械閘照舊)。
 *   不到 3 顆的示範(AppShell 主側欄、AgentPanel、Tabs 原則頁)照舊直接放按鈕 —— 包了也只是 `role="group"`、每顆一站。
 * - 搜尋框不收成放大鏡 —— 世界級的「收成放大鏡、點了展開」是另一個互動,尚未採用(user 2026-09-16 說目前先做到縮到下限就好)。
 *   開面板的工具(篩選、排序、欄位顯示)用下面的 `ToolbarPanelItem`:放不下就收進「⋯」,主按鈕不包 `ToolbarItem`、保留字留到最後。
 *
 * 機械閘:`scripts/gates/browser/action-bar-toolbar-invariant.mjs`(五個寬度 × 四支示範:列不溢出、最後一顆按鈕右緣 = 內容右緣、搜尋框 ≥ 下限、≤ 上限且空間夠時撐到上限;上限值讀自規格)。
 */
export interface DataToolbarProps extends React.HTMLAttributes<HTMLDivElement> {
  /** 左側搜尋欄位(`<Input size="sm" startIcon={Search} …/>`);業務層 search,與 filter / sort 同區(action-bar.spec.md「Search 的角色判斷」) */
  search: React.ReactNode
  /** 右側操作群(Button / Popover 觸發鈕,3 顆以上包成 `<Toolbar>`,見上方),排序依 action-bar.spec.md */
  children?: React.ReactNode
}

export function DataToolbar({ search, children, className, ...rest }: DataToolbarProps) {
  return (
    <div
      // 搜尋框 ↔ 操作群 = --layout-space-loose(並列元素的主間距,layoutSpace.spec.md 規則 3;user 2026-09-16:「新增任務按鈕和搜尋框至少要間隔 loose space token」);
      // 操作群內部鈕與鈕之間仍是 gap-2(action-bar.spec.md 第五節:「水平間距 = 自身兩端各 4px 於 gap-2 容器」)。
      className={cn('flex min-w-0 items-center justify-between gap-[var(--layout-space-loose)] px-[var(--layout-space-loose)] py-[var(--layout-space-tight)]', className)}
      {...rest}
    >
      <div data-toolbar-search className="min-w-40 max-w-xs flex-1">
        {search}
      </div>
      <div data-toolbar-actions className="flex min-w-0 items-center gap-2 [&>[data-toolbar]]:flex-nowrap [&>[data-toolbar]]:justify-end">
        {children}
      </div>
    </div>
  )
}

export interface ToolbarPanelItemProps extends Pick<React.ComponentProps<typeof PopoverContent>, 'width'> {
  /** 誰先收:數字越小越早收進「⋯」 */
  priority: number
  icon: LucideIcon
  label: string
  /** 已套用條件:按鈕維持按下的樣子,收進「⋯」時選單項的圖示同色、右邊標「已套用」(狀態不只靠顏色;menu-item.spec.md「後綴的位置與對齊」:狀態文字放 `tag`) */
  active?: boolean
  /** 收進「⋯」且已套用時,選單項右邊標的字;頁面不是中文時才需要給 */
  activeLabel?: string
  /** 從面板以外的地方叫它打開(例:表頭 ⌄ 的「依此欄篩選…」給欄位 id):從沒有變成有值的那一次打開。面板用掉之後清成 undefined,下次才叫得動 */
  openFor?: string
  /** 面板內容;面板自己的 × 按了就會收,不必另外接 */
  children: React.ReactNode
}

/**
 * 工具列上「按了開面板」的一顆(篩選、排序、欄位顯示):攤開時是只有圖示的按鈕,面板貼著它;收進「⋯」時是選單項,同一個面板貼著「⋯」。
 * 關掉後焦點回打開它的那一顆,不必自己寫(keyboard-model-canonical.md「關了之後焦點去哪」:從選單項開的 → 那個選單的觸發鈕)。
 * 開著沒由它自己記,不放在頁面:放在頁面的話,開關一次面板就連同整張表重畫一次(BL-1633)。篩選、排序、顯示哪些欄會改到表格,照舊放在頁面。
 */
export function ToolbarPanelItem({ priority, icon, label, active, activeLabel = '已套用', openFor, ...panel }: ToolbarPanelItemProps) {
  const [open, setOpen] = React.useState(false)
  const [asked, setAsked] = React.useState(openFor)
  if (openFor !== asked) {
    setAsked(openFor)
    if (openFor) setOpen(true)
  }
  return (
    <ToolbarItem
      priority={priority}
      applied={active ? label : undefined}
      menuItem={
        <DropdownMenuItem startIcon={icon} startIconClassName={active ? 'text-primary' : undefined} tag={active ? activeLabel : undefined} onSelect={() => setOpen(true)}>
          {label}
        </DropdownMenuItem>
      }
    >
      {({ itemProps }) => <PanelButton itemProps={itemProps} icon={icon} label={label} active={active} open={open} onOpenChange={setOpen} {...panel} />}
    </ToolbarItem>
  )
}

/** 收起的那一顆是 `hidden`、量不到位置也接不到焦點 → 另開一個沒有觸發鈕、錨在「⋯」上的 Popover;兩個同時只開一個 */
function PanelButton({ itemProps: { ref, ...itemProps }, icon, label, active, open, onOpenChange, width, children }: Omit<ToolbarPanelItemProps, 'priority' | 'activeLabel' | 'openFor'> & {
  open: boolean
  onOpenChange: (open: boolean) => void
  itemProps: { ref: (el: HTMLElement | null) => void } & Record<`data-${string}`, string>
}) {
  const buttonRef = React.useRef<HTMLButtonElement | null>(null)
  const moreRef = React.useRef<HTMLElement | null>(null)
  // 打開的那一刻、以及開著時收起 / 攤開改變時,決定貼哪一顆;關著 = null。畫面更新前就定好,看不到中間那一步
  const [at, setAt] = React.useState<'button' | 'more' | null>(null)
  useLayoutEffect(() => {
    const button = buttonRef.current
    if (!open || !button) { setAt(null); return }
    moreRef.current = button.closest('[data-toolbar]')?.querySelector<HTMLElement>('[data-toolbar-trigger]') ?? null
    const place = () => setAt(button.hidden ? 'more' : 'button')
    place()
    const collapse = new MutationObserver(place)
    collapse.observe(button, { attributeFilter: ['hidden'] })
    return () => collapse.disconnect()
  }, [open])
  const setButton = React.useCallback((el: HTMLButtonElement | null) => { buttonRef.current = el; ref(el) }, [ref])
  return (
    <>
      <Popover open={at === 'button'} onOpenChange={onOpenChange}>
        <PopoverTrigger asChild>
          <Button {...itemProps} ref={setButton} variant="text" size="sm" iconOnly startIcon={icon} aria-label={label} pressed={active} />
        </PopoverTrigger>
        <PopoverContent align="end" width={width} className="p-0">{children}</PopoverContent>
      </Popover>
      <Popover open={at === 'more'} onOpenChange={onOpenChange}>
        <PopoverAnchor virtualRef={moreRef as React.RefObject<HTMLElement>} />
        <PopoverContent align="end" width={width} className="p-0">{children}</PopoverContent>
      </Popover>
    </>
  )
}
