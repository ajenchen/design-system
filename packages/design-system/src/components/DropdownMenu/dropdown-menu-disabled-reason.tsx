/**
 * @internal — 只給 dropdown-menu.tsx 用,不進元件出口(gen-component-indexes 看檔頭 10 行的這個記號排除)。
 * DropdownMenu 的「有原因的停用項」接法(待辦 BL-003;規則 dropdown-menu.spec.md「停用項的原因」,出處 tooltip.spec.md「觸發點是停用的控件」)。
 * dropdown-menu.tsx 的 Item / CheckboxItem / RadioItem 各接一處(主選單 / 子選單 / 右鍵選單同一份);型別 `DisabledReasonProps` 留在
 * dropdown-menu.tsx「停用原因」段。Command / SelectMenu(cmdk)同一套規則、不同做法,住 ../Command/command-disabled-reason.tsx。
 * 2026-12-08 從 dropdown-menu.tsx 原樣搬出(BL-352 擺放接線後該檔 840 行,超過 scripts/gates/static/code-quality-audit.mjs 的 800 行上限;
 * 同 dropdown-menu-keyboard.ts 的拆法:主檔只留視覺層),行為不變。
 * @story-baseline: packages/design-system/src/components/DropdownMenu/dropdown-menu.stories.tsx#SwitchItems
 *
 * ── 消費的 SSOT ──
 * - components/Tooltip(`Tooltip` / `TooltipTrigger` / `TooltipContent` / `markFocusAsHover`):原因的浮層、延遲與 Esc 分層;規則 tooltip.spec.md「觸發點是停用的控件」
 * - lib/focusable-disabled(`useFocusableDisabled`):停著的那一項被停用時焦點留著;規則 keyboard-model-canonical.md「按了之後自己變停用:焦點留在原處」那一段
 * - hooks/use-input-modality(`getCursorMover`):滑鼠移過帶來的聚焦算滑過
 * - 停用列長相:item-anatomy.spec.md「選中 × 互動疊加」的鍵盤框 + 停用不給滑過回饋(menu-item.spec.md「邊界案例」Disabled)
 *
 * 有原因的停用項:鍵盤停得到、滑鼠收得到滑過、按了不做事,Tooltip 出在選項側邊說明原因,讀屏固定念原因。
 *   · 不交給 Radix 的 `disabled`(它會讓方向鍵跳過、滑過不聚焦 —— `focusable={!disabled}`,
 *     https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/packages/react/menu/src/menu.tsx#L774-L798),
 *     改由本層掛 `aria-disabled` + `data-disabled`(Radix 預設值排在 props 前面,props 蓋得掉)並擋住選取:Radix 的 Enter / 空白 / 放開指標都經
 *     `click()` → `composeEventHandlers(props.onClick, handleSelect)`,onClick 先 preventDefault 就不選、選單不關、
 *     CheckboxItem 的 onCheckedChange 與 RadioGroup 的 onValueChange 都不跑。WAI-ARIA APG 選單「Disabled menu items are focusable but cannot be activated」
 *     (https://github.com/w3c/aria-practices/blob/f14b2490a6728cda85fd7feafbd148b3c3eaf038/content/patterns/menubar/menu-and-menubar-pattern.html#L158)。
 *   · 原因文字一份兩用:Tooltip 內容 + 隱藏節點給 `aria-describedby`(Radix Tooltip 只在開著時才掛 describedby,讀屏不能靠它 ——
 *     https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/packages/react/tooltip/src/tooltip.tsx#L293-L297)。
 *   · 滑鼠移過時 Radix 會把焦點搬到項目上,而 Tooltip 聚焦就立刻開 → 這種聚焦記成滑過(markFocusAsHover),照 0.5 秒延遲。
 *   · 沒有原因的停用項照舊交給 Radix(跳過、指標穿透),畫面與行為不變;焦點正停在它上面時例外(下面 `useDisabledItem`)。
 */
import * as React from 'react'
import { getCursorMover } from '@/design-system/hooks/use-input-modality'
import { Tooltip, TooltipContent, TooltipTrigger, markFocusAsHover } from '@/design-system/components/Tooltip/tooltip'
import { useFocusableDisabled } from '@/design-system/lib/focusable-disabled'

export const blockDisabledSelect = (e: React.MouseEvent) => { e.preventDefault() }
const focusFromHoverIsHover = (e: React.FocusEvent<HTMLElement>) => { if (getCursorMover() === 'pointer') markFocusAsHover(e) }
/**
 * 停用項接到 Radix 項目上的那一份:`item` 蓋在列上(排在最後)、`explain` 包提示。三種:
 *   · 有原因 → 上面那一套;consumer 的 onClick / onFocus 先跑再接 DS 的、aria-describedby 與原因的 id 合併(2026-12-01 前直接蓋掉,BL-096 parts miss158-5)。
 *   · 沒有原因、焦點正停在它上面 → 停得到、按了不做事,焦點離開才交給 Radix(lib/focusable-disabled.ts):Radix 只在停得到的項目裡找「現在這一項」,
 *     一停用就找不到,↓ 變成第一項、↑ 變成最後一項。
 *   · 其餘 → 照舊把 disabled 交給 Radix。
 */
export function useDisabledItem<P extends Pick<React.ComponentPropsWithoutRef<'div'>, 'onClick' | 'onFocus' | 'onBlur' | 'aria-describedby'> & { disabled?: boolean }>(
  props: P, reason: string | undefined, ref: React.ForwardedRef<HTMLDivElement>,
) {
  const reasonId = React.useId()
  const explained = Boolean(props.disabled && reason)
  const held = useFocusableDisabled<HTMLDivElement, P>({ ...props, disabled: props.disabled && !explained }, ref)
  return {
    explained,
    item: {
      ...held,
      ...((explained || held['data-disabled-focusable'] === '') && { 'aria-disabled': true as const, 'data-disabled': '' }),
      ...(explained && {
        'aria-describedby': props['aria-describedby'] ? `${props['aria-describedby']} ${reasonId}` : reasonId,
        onClick: (event: React.MouseEvent<HTMLDivElement>) => { props.onClick?.(event); blockDisabledSelect(event) },
        onFocus: (event: React.FocusEvent<HTMLDivElement>) => { props.onFocus?.(event); focusFromHoverIsHover(event) },
      }),
    },
    /** 包上側邊 Tooltip + 讀屏用的隱藏原因(DropdownMenu 主選單 / 子選單 / 右鍵選單同一份;出在行尾側,撞邊由 Radix 翻到另一側) */
    explain: (item: React.ReactElement) => explained ? (
      <>
        <Tooltip>
          <TooltipTrigger asChild>{item}</TooltipTrigger>
          <TooltipContent side="right">{reason}</TooltipContent>
        </Tooltip>
        <span id={reasonId} hidden>{reason}</span>
      </>
    ) : item,
  }
}
/** 停用項的游標與滑過:收得到指標(不穿透)、禁止符號、不畫滑過底色(鍵盤游標的框照畫)。 */
export const explainedDisabledClass = 'data-[disabled]:pointer-events-auto data-[disabled]:cursor-not-allowed data-[disabled]:data-[highlighted]:bg-transparent'
