// code-quality-allow: file-size — foundational SSOT for Family 1+2 row primitives + all item-anatomy helpers(ItemContent / ItemIcon / ItemPrefix / ItemSuffix / ItemInlineAction 等),拆檔會讓 primitive 跨檔 import 滿天飛
import * as React from "react"
import { useLayoutEffect } from "@/design-system/hooks/effects"
import { useComposedRefs } from "@/design-system/lib/compose-refs"
import type { LucideIcon } from "lucide-react"
import { cva } from "class-variance-authority"
import { cn, lineClampClass } from "@/lib/utils"
import { Avatar, type AvatarProps } from "@/design-system/components/Avatar/avatar"
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/design-system/components/Tooltip/tooltip"
import { ProgressRing } from "@/design-system/components/CircularProgress/progress-ring"
import { blockActivation, stripActivationHandlers } from "@/design-system/lib/focusable-disabled"
import { isCut, useTruncated } from "@/design-system/hooks/use-truncated"
import { named } from "@/design-system/lib/named-component"
import { watchChildSizes } from "@/design-system/lib/watch-child-sizes"
import { whenLaidOut } from "@/design-system/lib/when-laid-out"
import { fieldRowPaddingY } from "@/design-system/components/Field/field-wrapper"
import { ICON_SIZE, type RowSize } from "@/design-system/tokens/uiSize/icon-size"

// ── InlineActionConfig ─────────────────────────────────────────────────────
// 宣告式 API:consumer 只宣告 intent,host 根據 size tier 自動渲染。
// 跨 Family 消費(Field family + Row family),SSOT 住 patterns/element-anatomy/
// 對齊 inline-action.spec.md「API 設計」節。
//
// Canonical 實作:`ItemInlineAction`(本檔內)。
// 宿主收一顆或多顆:Row 家族 `inlineActions?: InlineActionConfig[]`、Field 家族 `endAction?: InlineActionConfig | InlineActionConfig[]`
//(inline-action.spec.md「Escape hatch」host 表;多顆照「多個 Inline Action 並排」gap-2,陣列順序 = 畫面左到右)。
export interface InlineActionConfig {
  icon: LucideIcon
  /** aria-label,同時作為 tooltip 來源 */
  label: string
  /**
   * 點擊 handler。可選接收 React 事件物件。**不要呼叫 `stopPropagation()`**(2026-12-04 BL-214:擋了冒泡,頁面上別的非 modal 浮層
   * 「點外面關閉」會失效);父層不想接到這一下,由父層自己略過(`lib/pointer-press.ts` `pressLandedOnInner`,例:`FIELD_TRIGGER_OWN_CLICK`)。
   */
  onClick: (e?: React.MouseEvent<HTMLButtonElement>) => void
  /**
   * 這一顆暫時不能按(宿主仍可用;例:尋找列沒有相符結果時的「上一筆 / 下一筆」)。
   * 長相照 inline-action.spec.md「互動狀態」表「自身停用」列(圖示 `text-fg-disabled`、游標 not-allowed、滑過 / 按住不變色不出底色,M24 停用 > 弱化);
   * 走原生 `disabled`(Tab 跳過;滑過仍出提示,同 Button 沒給停用原因的原生停用)。
   * 宿主停用 / 唯讀時整組本來就不渲染,與這個欄位無關。
   */
  disabled?: boolean
  /**
   * 這顆做的事還在跑(例:重新同步):圖示原位換成轉圈、擋再點、焦點留著;平常滑過才出現的,轉圈時常駐。
   * 只給列上的按鈕用(側欄、樹);欄位在讀取 / 儲存用欄位自己的 `loading`。inline-action.spec.md「處理中」。
   */
  loading?: boolean
}

/**
 * @internal 宿主把 `endAction` / `inlineActions` 收成一份清單(一顆或多顆同一套畫法;沒傳 = 空)。
 * Field 家族的 Input / NumberInput 共用(inline-action.spec.md「Escape hatch」host 表)。
 */
export function inlineActionList(
  action: InlineActionConfig | readonly InlineActionConfig[] | null | undefined,
): readonly InlineActionConfig[] {
  if (action == null) return []
  return Array.isArray(action) ? action : [action as InlineActionConfig]
}

/**
 * Item Layout — 共用工具與常數
 *
 * 這個檔案不是元件,是 `item-anatomy.spec.md` 的 code-level 實作。
 * 所有 row primitives(`MenuItem` / `TreeItem` / `SidebarMenuButton` /
 * `SelectionItem`)**必須 import 本 module 的 ICON_SIZE 和 helpers**,
 * 不要各自複製常數或 wrapper className——單一 source of truth,避免不一致。
 *
 * 詳細規則見 `item-anatomy.spec.md`。
 */

// ── Types ──────────────────────────────────────────────────────────────────

/** Row primitive 的 size 變體(宣告住 `tokens/uiSize/icon-size.ts`,與 `ICON_SIZE` 同處;本檔 re-export 同一個型別) */
export type { RowSize } from "@/design-system/tokens/uiSize/icon-size"

// ── Constants ──────────────────────────────────────────────────────────────

/**
 * Icon 尺寸(px)per row size。
 *
 * 宣告住 token 層 `tokens/uiSize/icon-size.ts`(值與 tier 說明在那裡;規格 uiSize.spec.md「Icon 尺寸 Tier」段),
 * 本檔 re-export 同一個 binding,row primitive 照舊從這裡 import(0.1.0-beta.161 起;之前宣告在本檔)。
 *
 * 宣告不放回本檔:icon-size.ts 頂層要讀它(`DISCLOSURE_INDICATOR_STROKE_PX`),放回來會讓
 * 只 import Button 的下游打包連帶打進整個本檔(Avatar → HoverCard → Radix HoverCard…)。
 *
 * **用法**:透過 Lucide icon 的 `size` prop 直接傳入,不要用 CSS `[&>svg]:size-*`
 * selector——當 icon 被包在 `<ItemPrefix>` 的 `h-[1lh]` wrapper 內時,
 * `>` 直接子選擇器會失效,Lucide icon 會 fallback 到預設 24px。
 *
 * ```tsx
 * import { ICON_SIZE } from "@/design-system/patterns/element-anatomy/item-anatomy"
 *
 * const iconPx = ICON_SIZE[size]  // size: RowSize
 * <MyLucideIcon size={iconPx} />
 * ```
 */
export { ICON_SIZE } from "@/design-system/tokens/uiSize/icon-size"

/**
 * 頭像尺寸(px)。規則與推導只住 item-anatomy.spec.md「Avatar 尺寸選擇」;這裡是那張表的唯一程式住所。
 *
 * - **inline**(小頭像,對齊第一行):sm 20 / md 24 / lg 24
 * - **大頭像**(跨名字 + 說明兩行),依「說明那行的字 × 列尺寸」查表:
 *   - `block` = 快速找(說明是職稱 / 信箱 / 編號 / 大小這類短資料):32 / 32 / 40
 *   - `blockReading` = 閱讀(說明是要讀完的句子):36 / 40 / 44
 *   推導(規格同段):① 不超過名字一行 + 間距 + 說明一行的行高總和;② 標準密度下,上下兩列頭像的距離 > 12
 *  (= 頁面列表頭像到文字的距離);兩條都符合的最大 4 的倍數。`scripts/tools/token-twin-invariant.mjs`
 *  (`judgeAvatarTable`)從字級、行高、間距與欄位高 token 重算這六格,對不上就紅。
 *
 * **用法**:列裡用 `<ItemAvatar>`(自動查列尺寸與字的種類),不要自己 import 這張表、不要硬寫 `size={32}`。
 * 程式自己組列的 DS 元件(MenuItem、SelectionItem)照自己的 `mode`(預設 MenuItem 快速找、SelectionItem 閱讀)直接讀這張表。
 */
export const AVATAR_SIZE = {
  inline: { sm: 20, md: 24, lg: 24 },
  block:  { sm: 32, md: 32, lg: 40 },
  blockReading: { sm: 36, md: 40, lg: 44 },
} as const satisfies Record<"inline" | "block" | "blockReading", Record<RowSize, number>>

/** 列的字分兩種(item-anatomy.spec.md「兩種閱讀模式」):說明是辨認用的短資料 → 快速找(scanning);要讀完的句子 → 閱讀(reading) */
export type RowTextKind = "scanning" | "reading"

/** 大頭像直徑:字的種類 × 列尺寸 → 上面那張表的一格 */
export function blockAvatarSize(text: RowTextKind, size: RowSize): number {
  return text === "reading" ? AVATAR_SIZE.blockReading[size] : AVATAR_SIZE.block[size]
}

/**
 * 回傳 uniform prefix slot 的 inline style(CSS variable form)。
 *
 * 用法:Row-primitive 頂層容器(例如 `<SidebarProvider uniformPrefix>` 的 wrapper)
 * 把這個 style 套在 `style` prop 上(預先放在 `--item-mixed-prefix-slot` 候選位置,
 * 由外層 CSS `:has()` 條件化套到自己每一列的 `--item-prefix-slot`,Sidebar 只套選單列),那些列裡的 `<ItemPrefix>` /
 * `<ItemIcon>` / `<ItemAvatar>` 會自動用固定寬槽對齊。
 *
 * 槽寬 = `AVATAR_SIZE.inline[size]`(20/24/24 @ sm/md/lg)——以最大的 inline
 * prefix(avatar)為基準,icon 在槽內 `justify-center`。
 *
 * ```tsx
 * <ul style={getUniformPrefixSlotStyle(size)}>
 *   <ItemIcon icon={Folder} />      ← 16px icon 在 24px 槽內置中
 *   <ItemAvatar alt="設計系統" />     ← 24px logo 填滿槽
 * </ul>
 * ```
 */
export function getUniformPrefixSlotStyle(size: RowSize): React.CSSProperties {
  return { "--item-prefix-slot": `${AVATAR_SIZE.inline[size]}px` } as React.CSSProperties
}

/**
 * Inline action(suffix 裡的 hover-action icon button)hover 背景尺寸(px)。
 * 規則:icon size + 2px(每邊 +1px,用 absolute positioning 溢出不影響排版)。
 * 對齊 `inline-action.spec.md`(canonical SSOT,2026-04-24 自 item-anatomy.spec 抽出)。
 */
// code-quality-allow: dead-export — public constant — DS API surface,consumer 可引(即使當前 internal-only)
export const INLINE_ACTION_HOVER_BG_SIZE: Record<RowSize, number> = {
  sm: 18,
  md: 18,
  lg: 22,
}

/**
 * `ROW_PADDING_BY_SIZE` — Family 1+2 row primitive 的 size → padding + typography 公式 SSOT
 *
 * Formula(canonical):`py = (field-height - 1lh) / 2`,對齊 1em text 到 field-height center。
 *
 * **消費者**:menuItemVariants / sidebarMenuButtonVariants / treeItemVariants / 未來 row primitive
 * **為什麼有這一份**:之前 3 個 cva 各自寫同一條公式,改一個會漏另外兩個;抽成一份後改一處全同步。
 *
 * 2026-04-24 D Phase 1+2 consolidation 建立。2026-11-26:py 不再自己寫式子,改由 `fieldRowPaddingY`
 *(`components/Field/field-wrapper.tsx`,式子唯一住所;SelectionItem / Switch 設定列也用它)組成 —— 本表只加
 * 掃描模式的字級與 `leading-compact`。之前兩份各寫一次同一條式子(產品 canary 回報 C16)。
 */
export const ROW_PADDING_BY_SIZE: Record<RowSize, string> = {
  sm: `text-body leading-compact ${fieldRowPaddingY.sm}`,
  md: `text-body leading-compact ${fieldRowPaddingY.md}`,
  lg: `text-body-lg leading-compact ${fieldRowPaddingY.lg}`,
}

/**
 * `ROW_TEXT_PADDING[字的種類][列尺寸]` — 列的字級 + 上下留白,兩種字 × 三種尺寸(item-anatomy.spec.md「列的上下留白」)。
 *
 * 自己組的列(頁面列表、對話框裡的名單、設定列…)一律用它,不寫 `py-2` / `py-3`:
 * - 快速找(scanning)= `ROW_PADDING_BY_SIZE`(選單、側欄、樹狀同一份)
 * - 閱讀(reading)= 字級 + 預設行高 1.5 + 同一條式子(SelectionItem 勾選列同一份)
 * 上下留白 = `(欄位高 − 第一行行高) / 2`,式子只住 `fieldRowPaddingY`;這裡只配字級與行高,`1lh` 才會是這一列第一行的行高。
 * 有分隔線的列、當標頭而外層已留白的列不用這個(規格同段那張表)。
 */
export const ROW_TEXT_PADDING: Record<RowTextKind, Record<RowSize, string>> = {
  scanning: ROW_PADDING_BY_SIZE,
  reading: {
    sm: `text-body ${fieldRowPaddingY.sm}`,
    md: `text-body ${fieldRowPaddingY.md}`,
    lg: `text-body-lg ${fieldRowPaddingY.lg}`,
  },
}

/** @internal 選單列與選項列(MenuItem / SelectionItem)的 cva 共用:`ROW_TEXT_PADDING` 照字的種類 × 列尺寸挑 */
export const ROW_TEXT_VARIANTS = {
  variants: {
    readingMode: { scanning: '', reading: '' },
    size: { sm: '', md: '', lg: '' },
  },
  compoundVariants: /* @__PURE__ */ (['scanning', 'reading'] as const).flatMap((readingMode) =>
    (['sm', 'md', 'lg'] as const).map((size) => ({ readingMode, size, class: ROW_TEXT_PADDING[readingMode][size] })),
  ),
}

// ── Prefix 對齊高度:24px 閾值公式(唯一住處)──────────────────────────────
//
// item-anatomy.spec.md「24px 閾值對齊規則」:大 prefix(> 24px)+ 有說明 → 對齊容器高 = label 一行(1lh)+ label↔說明 gap
// + 說明一行,prefix 在容器裡置中 = 對齊「label + gap + 說明」文字塊的垂直中心;沒有說明 → `h-[1lh]` 對齊第一行。
// 說明一行 = 說明字級 × 說明行高,照 ItemContent 的四種字級(mode × size;gap token 同名):
//   scanning     caption 12 × 1.3(leading-compact)  gap --item-gap-label-desc-scanning      MenuItem sm / md
//   scanning-lg  body 14 × 1.3                        gap --item-gap-label-desc-scanning-lg   MenuItem lg
//   reading      body 14 × 1.5(預設行高)           gap --item-gap-label-desc-reading       頁面列表 / SelectionItem sm / md
//   reading-lg   body 14 × 1.5                        gap --item-gap-label-desc-reading-lg    頁面列表 lg / SelectionItem lg
// (規格表寫 `desc_1lh` = 說明一行的行高,與規格「Suffix block formula 的 `2px` 也 tokenize」段同一個寫法;
// 上面四列就是它在四種字級下的值。)
// 四條各寫一次,寫成元件內變數:宣告在對齊容器自己身上、也在自己身上讀(var() 代入時才算 1lh)→ 1lh = 這一列(= label)的行高。
// 讀它的都在本檔:itemPrefixAlignVariants 的固定變體(MenuItem / SelectionItem 自己知道有沒有說明)、
// 自動變體 `block` 與 `<ItemPrefix align="block">`(以 slot 零件組的列,見 PREFIX_BLOCK_AUTO)。
const PREFIX_BLOCK_FORMULA = {
  scanning: "[--item-prefix-block-scanning:calc(1lh+var(--item-gap-label-desc-scanning)+var(--font-caption-size)*1.3)]",
  "scanning-lg": "[--item-prefix-block-scanning-lg:calc(1lh+var(--item-gap-label-desc-scanning-lg)+var(--font-body-size)*1.3)]",
  reading: "[--item-prefix-block-reading:calc(1lh+var(--item-gap-label-desc-reading)+var(--font-body-size)*1.5)]",
  "reading-lg": "[--item-prefix-block-reading-lg:calc(1lh+var(--item-gap-label-desc-reading-lg)+var(--font-body-size)*1.5)]",
} as const

// 以 slot 零件組的列自動選:同一列裡排在後面的兄弟 `<ItemContent>` 有說明時,在自己身上標 `data-item-desc="<mode>[-lg]"`
//(見 ItemContent);對齊容器用 `:has(~ …)` 看到哪一種就用哪一條(把格子的錨線從一行換成文字塊高)。沒看到(沒有說明、或後面不是 ItemContent)
// = 格子本身的一行(套用處另掛 `line-slot`,styles/base.css;這份只寫條件,不另寫一行高)。
// 用 `:has()` 不用 JS:prefix 與內容是兄弟、列由 consumer 自己組,沒有共同的元件可以傳 context;改成掛上後量 DOM,
// 首繪會先錯一次、說明動態出現 / 消失還要另外盯 —— CSS 每一幀照當下的 DOM 算(DS 已用 `:has()`:Sidebar uniformPrefix)。
const PREFIX_BLOCK_AUTO = [
  ...Object.values(PREFIX_BLOCK_FORMULA),
  "[&:has(~[data-item-desc=scanning])]:h-[var(--item-prefix-block-scanning)]",
  "[&:has(~[data-item-desc=scanning-lg])]:h-[var(--item-prefix-block-scanning-lg)]",
  "[&:has(~[data-item-desc=reading])]:h-[var(--item-prefix-block-reading)]",
  "[&:has(~[data-item-desc=reading-lg])]:h-[var(--item-prefix-block-reading-lg)]",
].join(" ")

// ── 列尾跟前綴同一條線(row-suffix.spec.md「列後面的東西:三個位置」列尾那一列)──────────────
//
// 列尾(`<ItemSuffix>`)的對齊盒 = 同一列前綴的對齊盒:前綴 ≤ 24px 或沒有說明 → 一行高(對第一行);
// 大前綴(`data-prefix-align="block"`)+ 有說明的 `<ItemContent>` → 同一條 24px 閾值公式的高度(對前綴那條線,不是整列中間:
// 說明換成兩行時整塊文字的中線會往下,前綴與列尾不跟)。公式只讀上方 PREFIX_BLOCK_FORMULA,這裡不另寫。
// 三者是兄弟(前綴 → 內容 → 列尾),用兄弟選擇器判;不用 JS 的理由同 PREFIX_BLOCK_AUTO。
const ROW_END_FOLLOW_PREFIX = [
  ...Object.values(PREFIX_BLOCK_FORMULA),
  "[[data-prefix-align=block]~[data-item-desc=scanning]~&]:h-[var(--item-prefix-block-scanning)]",
  "[[data-prefix-align=block]~[data-item-desc=scanning-lg]~&]:h-[var(--item-prefix-block-scanning-lg)]",
  "[[data-prefix-align=block]~[data-item-desc=reading]~&]:h-[var(--item-prefix-block-reading)]",
  "[[data-prefix-align=block]~[data-item-desc=reading-lg]~&]:h-[var(--item-prefix-block-reading-lg)]",
].join(" ")

/**
 * @internal 大前綴**不是**排在前面的兄弟 `<ItemPrefix align="block">` 的列用 —— 目前只有 FileItem 大縮圖版:
 * 縮圖在內容外一層、自己靠上(file-item.spec.md「Rich Avatar 對齊的明文例外」),上面那組兄弟選擇器看不到它。
 * 掛在 `<ItemSuffix className>`:同一行的 `<ItemContent>` 有說明 → 列尾的對齊盒 = 同一條公式的高度
 *(名字一行 + 間距 + 說明一行的中間);沒有說明 → 維持一行高。變數由 ItemSuffix 自己宣告(ROW_END_FOLLOW_PREFIX),這裡只讀、不另寫公式。
 * 產品端組列用 `<ItemPrefix align="block">`,列尾自動跟,不用這個。
 * ItemSuffix 自己裡面有 > 24px 的東西時也掛這一組(下方 useRowEndTall)。
 */
export const ROW_END_BLOCK_WHEN_DESCRIBED = [
  "[[data-item-desc=scanning]~&]:h-[var(--item-prefix-block-scanning)]",
  "[[data-item-desc=scanning-lg]~&]:h-[var(--item-prefix-block-scanning-lg)]",
  "[[data-item-desc=reading]~&]:h-[var(--item-prefix-block-reading)]",
  "[[data-item-desc=reading-lg]~&]:h-[var(--item-prefix-block-reading-lg)]",
].join(" ")

// ── 列尾自己比 24px 高(row-suffix.spec.md「列尾對哪裡」第二列;2026-12-12 BL-449)──────────────
//
// 列尾裡畫出來的東西最高的那一個 > 24px(欄位高的下拉、28 的角色鈕)→ 有說明時列尾對兩行字中間(同大前綴那個盒子),不論前綴;
// 24 = 前綴的同一個閾值(上方「Prefix 對齊高度:24px 閾值公式」)。這一題要知道子元素畫出來多高,CSS 選擇器看不到 → 掛上後量:
// useLayoutEffect 在畫面畫出來之前跑,首繪不會先錯;之後大小再變(密度切換改欄位高)、
// 列尾裡的東西換掉(呼叫端改了 endContent)由共用的 watchChildSizes 接。
// 有沒有說明仍交給 CSS(ROW_END_BLOCK_WHEN_DESCRIBED 的兄弟選擇器 / MenuItem 自己的 description),說明出現 / 消失不必另盯。
// 量 offsetHeight(版面高,不吃 transform):浮層開場的縮放動畫不會把 26px 量成 24.7。
const ROW_END_TALL_THRESHOLD_PX = 24

function rowEndTallestChildPx(el: Element): number {
  let max = 0
  for (const child of Array.from(el.children)) {
    const h = child instanceof HTMLElement ? child.offsetHeight : child.getBoundingClientRect().height
    // display: contents 的包裝(沒有自己的盒子)→ 看它裡面
    max = Math.max(max, h === 0 && getComputedStyle(child).display === "contents" ? rowEndTallestChildPx(child) : h)
  }
  return max
}

/**
 * @internal 列尾容器量自己裡面最高的東西是否 > 24px(ItemSuffix、MenuItem 的列尾盒)。
 * `enabled = false` 一律回 false、不量(例:表格格內浮在字上的鈕,不是列尾)。
 */
export function useRowEndTall(ref: React.RefObject<HTMLElement | null>, enabled: boolean): boolean {
  const [tall, setTall] = React.useState(false)
  useLayoutEffect(() => {
    const el = ref.current
    if (!enabled || !el) {
      setTall(false)
      return
    }
    const measure = () => setTall(rowEndTallestChildPx(el) > ROW_END_TALL_THRESHOLD_PX)
    measure()
    return watchChildSizes(el, whenLaidOut(el, measure), null)
  }, [ref, enabled])
  return tall
}

// ── Helper components ──────────────────────────────────────────────────────

/**
 * `<ItemPrefix>` — Row primitive 的 prefix slot wrapper。
 *
 * 把 prefix(icon / avatar / checkbox / indicator)包進 `h-[1lh]` 容器,
 * 強制對齊第一行文字中線。這是 item-layout 的底層規則(詳見 spec「Prefix 垂直對齊」)。
 * 大 prefix(> 24px:32 / 40 頭像、縮圖)寫 `align="block"`:後面的 `<ItemContent>` 有說明時改對齊文字塊中心
 *(spec「24px 閾值對齊規則」;`<ItemAvatar mode="block">` 自動帶)。
 *
 * **為什麼**:
 * - Row primitive 的 outer flex 是 `items-start`(多行 label 時 prefix 不飄移)
 * - 單行時 prefix 透過這個 wrapper 強制對齊第一行中線,視覺效果 = `items-center`
 * - 不同尺寸的 prefix(icon 16、Avatar 24、Checkbox 20)都能穩定置中
 *
 * 用法:
 * ```tsx
 * <div className="flex items-start gap-2">
 *   <ItemPrefix>
 *     <Avatar size={24} />
 *   </ItemPrefix>
 *   <span className="min-w-0 flex-1 truncate">{label}</span>
 * </div>
 * ```
 *
 * asChild 的 consumer(例如 `<SidebarMenuButton asChild>`)**必須自己**用這個 wrapper
 * 包 prefix,不能省略。
 */
export const ItemPrefix = /* @__PURE__ */ named("ItemPrefix", /* @__PURE__ */ React.forwardRef<
  HTMLSpanElement,
  React.HTMLAttributes<HTMLSpanElement> & {
    /**
     * 對齊(item-anatomy.spec.md「24px 閾值對齊規則」):
     * - `"inline"`(預設):`h-[1lh]`,對齊第一行 label —— ≤ 24px 的 prefix(icon、20 / 24 頭像、checkbox)
     * - `"block"`:> 24px 的 prefix。同一列排在後面的 `<ItemContent>` 有說明 → 對齊「label + gap + 說明」文字塊的垂直中心
     *   (高度照那個 ItemContent 的 mode × size);沒有說明 → 跟 inline 一樣對齊第一行。`<ItemAvatar mode="block">` 自動帶這個值
     */
    align?: "inline" | "block"
  }
>(({ align = "inline", className, ...props }, ref) => (
  <span
    ref={ref}
    // 同一列的列尾(`<ItemSuffix>`)靠它知道前綴是大的,跟著對同一條線(ROW_END_FOLLOW_PREFIX)
    data-prefix-align={align === "block" ? "block" : undefined}
    className={cn(
      // 一行高格子(styles/base.css `line-slot`,element-anatomy.spec.md「第一行中線」);block = 有說明時錨線換成文字塊高
      "line-slot shrink-0",
      align === "block" && PREFIX_BLOCK_AUTO,
      // Uniform prefix slot:讀取 `--item-prefix-slot` CSS variable,
      // fallback `auto`(= 預設行為,不佔額外寬度、不 center)。
      // Row-primitive 頂層容器(例如 `<SidebarProvider uniformPrefix>` 的 wrapper)
      // 若設定這個 var,小尺寸 prefix(icon 16px)會在固定寬槽(24px @ md)內置中,
      // 與大尺寸 prefix(app logo 24px)對齊,達成 label 齊左。
      // 詳見 item-anatomy.spec.md「Uniform prefix slot」節。
      "min-w-[var(--item-prefix-slot,auto)] justify-center",
      className
    )}
    {...props}
  />
)))

/**
 * `itemPrefixAlignVariants` — Prefix 對齊高度的 cva SSOT(for 複雜 prefix 結構)。
 *
 * ── 存在的理由 ──
 * `<ItemPrefix>` primitive 預設單一 child(icon / avatar 任一)+ inline 對齊。
 * 但**複雜 prefix 結構**(e.g. MenuItem 可同時含 checkbox + icon/avatar 多 child)
 * 或**block mode**(大 prefix + description 對齊塊中心)需要自建 wrapper cva。
 * 本 cva 把 block formula SSOT 化,讓 MenuItem 等 consumer 共用,
 * 改值一處(token or cva)→ 所有 block-prefix consumer 同步。
 *
 * ── Align 變體(對齊 item-anatomy.spec.md「24px 閾值對齊規則」;公式只住上方 PREFIX_BLOCK_FORMULA) ──
 * - `"inline"`:`h-[1lh]`,小 prefix(≤ 24px)對齊 label 第一行
 * - `"block-sm"` / `"block-md"`:大 prefix + scanning desc(sm/md menu),
 *   高度 = label(1lh) + gap(token) + desc(caption × 1.3)
 * - `"block-lg"`:大 prefix + scanning desc(lg menu),desc 改為 body × 1.3
 * - `"block-reading"` / `"block-reading-lg"`:大 prefix + reading desc(頁面列表 / SelectionItem;desc body × 1.5)
 * - `"block"`:自己不知道有沒有說明的列(以 slot 零件組):看同一列後面的 `<ItemContent>`,有說明照它的字級選上面
 *   其中一條,沒有 = inline(同 `<ItemPrefix align="block">`)
 *
 * ── Consumer ──
 * MenuItem(inline / block-sm / block-md / block-lg)、SelectionItem(inline / block-reading / block-reading-lg)。
 * 其他 row primitive 簡單情境直接用 `<ItemPrefix>`(大 prefix 寫 `align="block"`)就好,不需此 cva。
 *
 * ── SSOT 傳播 ──
 * gap 用 `var(--item-gap-label-desc-<mode>[-lg])` token(bare 變體已不存在,4 個 mode×size 變體);font-size 用 token-awareness
 * (`var(--font-caption-size)` / `var(--font-body-size)`)。改 token → 公式同步。
 */
// code-quality-allow: long-function — cva variant/styles table — 拆 fn 會失去 type inference + 跨 fn 傳 config 反而難讀
export const itemPrefixAlignVariants = cva(
  // 一行高格子(styles/base.css `line-slot`);block 變體把錨線換成文字塊高(後寫的單一屬性 h-* 蓋過格子的一行高)
  "line-slot gap-2 shrink-0",
  {
    variants: {
      align: {
        inline: "",
        // block-sm / block-md:scanning mode(body + caption 組合,desc 12px × 1.3 = 15.6px)
        "block-sm": [PREFIX_BLOCK_FORMULA.scanning, "h-[var(--item-prefix-block-scanning)]"],
        "block-md": [PREFIX_BLOCK_FORMULA.scanning, "h-[var(--item-prefix-block-scanning)]"],
        // block-lg:scanning-lg mode(body-lg + body compact 組合)
        "block-lg": [PREFIX_BLOCK_FORMULA["scanning-lg"], "h-[var(--item-prefix-block-scanning-lg)]"],
        // block-reading[-lg]:reading mode(label body / body-lg + desc body,預設行高 1.5)
        "block-reading": [PREFIX_BLOCK_FORMULA.reading, "h-[var(--item-prefix-block-reading)]"],
        "block-reading-lg": [PREFIX_BLOCK_FORMULA["reading-lg"], "h-[var(--item-prefix-block-reading-lg)]"],
        block: PREFIX_BLOCK_AUTO,
      },
    },
    defaultVariants: {
      align: "inline",
    },
  }
)

/**
 * @internal 自己知道有沒有說明的列元件用(MenuItem、SelectionItem):大頭像 + 說明時,對齊盒查「字的種類 × 列尺寸」。
 * 快速找 = `block-sm / md / lg`,閱讀 = `block-reading[-lg]`;以零件自組的列用 `<ItemPrefix align="block">` 自動選,不用這支。
 */
export function prefixBlockAlign(text: RowTextKind, size: RowSize): "block-sm" | "block-md" | "block-lg" | "block-reading" | "block-reading-lg" {
  if (text === "reading") return size === "lg" ? "block-reading-lg" : "block-reading"
  return `block-${size}`
}

// ── 單行截斷偵測 measure(ItemLabel / ItemContent 共用)──────────────────────
// 截斷 → tooltip 顯完整內容、僅實際截斷時顯示(owner:components/Tooltip/tooltip.spec.md:30;
// 引擎 SSOT:patterns/element-anatomy/truncated-text.spec.md)。不消費 `<TruncatedText>`——
// trigger 需自控(ItemLabel 要 forwardRef + data-sidebar attr + props spread;ItemContent 要保留
// labelTruncate / clamp className 原樣)→ 走 spec 指定解:public `useTruncated` 自組
// (同 components/InlineEdit/inline-edit.tsx「單行純值 view 的截斷 tooltip」那段註解與 components/Tag 的用法)。
// 兩種「單行截斷」機制都要偵測(MenuItem 的 clamp 走 className escape,量 DOM 才能全蓋):
// - `truncate`(nowrap)→ scrollWidth 溢出(useTruncated 預設量法)
// - `line-clamp-1`(MenuItem labelMaxLines/descMaxLines=1、descriptionClamp=1;文字先 wrap
//   再垂直裁)→ scrollWidth 不溢出,只能量 scrollHeight;以「可視高度 ≈ 1 行」gate 限定單行
//   clamp。多行 clamp(≥2 行)刻意不顯 tooltip:truncated-text.spec.md「何時不用」(a) 明文
//   排除多行,DS 尚無多行截斷↔補全 canonical(owner 決策前維持排除)—— gate 機械保證。
const measureSingleLineClipped = (el: HTMLElement): boolean => {
  if (isCut(el)) return true
  const lineHeight = parseFloat(getComputedStyle(el).lineHeight)
  if (Number.isNaN(lineHeight)) return false // line-height:normal 等不可量 → 只認橫向溢出
  const isSingleVisualLine = el.clientHeight < lineHeight * 1.5
  return isSingleVisualLine && el.scrollHeight > el.clientHeight + 1
}

/**
 * `<ItemLabel>` — Row primitive 的 label span。
 *
 * 預設 `min-w-0 flex-1 truncate`——單行截斷,佔滿剩餘 flex 空間。
 * 截斷時 hover 顯 tooltip 補全(截斷才顯,tooltip.spec.md:30;內建,consumer 免自接)。
 * 加 `data-sidebar="menu-label"` attribute 讓 sidebar icon 模式的 CSS selector 能命中。
 *
 * 用法:
 * ```tsx
 * <ItemLabel>{label}</ItemLabel>
 * ```
 */
export const ItemLabel = /* @__PURE__ */ named("ItemLabel", /* @__PURE__ */ React.forwardRef<
  HTMLSpanElement,
  React.HTMLAttributes<HTMLSpanElement>
>(({ className, children, ...props }, forwardedRef) => {
  const { ref: truncationRef, isTruncated } = useTruncated<HTMLSpanElement>({
    measure: measureSingleLineClipped,
    deps: [children],
  })
  const labelRef = useComposedRefs<HTMLSpanElement>(truncationRef, forwardedRef)
  return (
    // 永遠 wrap + `open` 控制(truncated-text.spec.md canonical:條件 wrap 會 remount span、
    // ref 對不上真 DOM)。hover-only:trigger = 不可聚焦 span,不加 tabIndex —— menu row 的
    // roving focus 在宿主 row 上,label 加 tab stop 會破壞選單的鍵盤導航;先例 = Tag 帶
    // 內建截斷 tooltip 渲染於 SelectMenu option 內(select.tsx renderLabel → tag.tsx),
    // menu 內無抑制。鍵盤/SR 無損失:row accessible name 本就含完整文字。
    <Tooltip open={isTruncated ? undefined : false}>
      <TooltipTrigger asChild>
        <span
          ref={labelRef}
          data-sidebar="menu-label"
          className={cn("min-w-0 flex-1 truncate", className)}
          {...props}
        >
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent>{children}</TooltipContent>
    </Tooltip>
  )
}))

/**
 * `<ItemContent>` — Row primitive 的 label + optional description 內容區(SSOT)。
 *
 * ── 存在的唯一理由 ──
 * 封裝「flex-col + label + description + canonical label/description gap」結構,
 * 避免 13+ 消費者各自 hard-code 「mt-0.5」。改 token 一處,全 DS 同步。
 *
 * ── 截斷 → tooltip(內建,consumer 免自接)──
 * label(`truncate` 或 `line-clamp-1` escape)與單行截斷 description 在實際截斷時 hover 顯
 * tooltip 補全(截斷才顯,tooltip.spec.md:30);多行 clamp(≥2 行)排除 —— 見
 * `measureSingleLineClipped` 註解(truncated-text.spec.md「何時不用」(a))。
 *
 * ── Consumer 偏離 canonical ──
 * 消費端若有**確切合理理由**不用 `<ItemContent>` / 需自訂 label/desc 行為,必在
 * 該元件 `spec.md` 明文寫下 rationale(對齊 item-anatomy canonical「偏離必明文」)。
 * 合法偏離範例:
 *   - MenuItem 的 `leading-compact + text-caption` scanning-mode typography
 *     → MenuItem spec 明文 rationale + 消費 `--item-gap-label-desc-scanning[-lg]` token 直接用
 *   - SelectionItem 的 control slot 跟 block formula 綁定
 *     → SelectionItem spec 明文 rationale
 *
 * ── Props ──
 * - `label`:label 內容(ReactNode,必填)
 * - `description`:description 內容(ReactNode,optional)
 * - `mode`:typography tier(scanning vs reading)
 *   - `"reading"`(預設):繼承 parent `text-body`(14px / 1.5 leading),舒適閱讀(Family 2)
 *   - `"scanning"`:desc 縮為 `text-caption`(12px)+ `leading-compact`(1.3),緊湊掃視
 *     (Family 1 Menu item)
 * - `descriptionTone`:desc 顏色語意
 *   - `"secondary"`(預設):`text-fg-secondary`
 *   - `"error"`:`text-error-text`
 *   - `"muted"`:`text-fg-muted`
 *   - `"disabled"`:`text-fg-disabled`(對齊 M24 state precedence:disabled > muted > emphasis)
 * - `descriptionWrap`:desc 多行 wrap(預設 true)/ false = truncate
 * - `labelClassName` / `descriptionClassName`:escape hatches(明文 rationale 才用)
 * - `labelEndContent` / `labelLineEndContent` / `descriptionLineEndContent`:列後面三個位置裡的「名字後面」與「行尾(第一行 / 第二行)」
 *   (row-suffix.spec.md「列後面的東西:三個位置」;第三個位置「列尾」= `<ItemSuffix>`)。對齊由本元件固定,產品只選位置與內容
 *
 * ── World-class benchmark ──
 * scanning 與 reading 兩種讀法各用一擋 body。
 * API 用密度 prop,
 * 不用 typography token 手選。
 */

export interface ItemContentProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  label: React.ReactNode
  description?: React.ReactNode
  /**
   * Typography mode — **leading 行為**(跟 size 正交的另一維):
   * - `"reading"`(預設):default leading(1.5)— Family 2 List item 舒適閱讀
   * - `"scanning"`:`leading-compact`(1.3)+ desc 降一 tier —— Menu item / Step 掃視
   */
  mode?: "reading" | "scanning"
  /**
   * Size tier — **label 字級**(跟 mode 正交的另一維):
   * - `"md"`(預設):label `text-body`(14)
   * - `"lg"`:label `text-body-lg`(16)— desc 永遠比 label 小一 tier(body)
   *
   * 2 × 2 = 4 typography 組合,對應 4 tokens:
   * - md + reading  → body(14/1.5) + body(14/1.5)
   * - md + scanning → body(14/1.3) + caption(12/1.3)
   * - lg + reading  → body-lg(16/1.5) + body(14/1.5)
   * - lg + scanning → body-lg(16/1.3) + body(14/1.3)
   */
  size?: "md" | "lg"
  descriptionTone?: "secondary" | "error" | "muted" | "disabled"
  descriptionWrap?: boolean
  /**
   * Description 多行截斷(line-clamp-N)。undefined = 不 clamp(自由 wrap)。
   * Tailwind line-clamp utilities 支援 1-6。
   * `1`(單行 clamp)截斷時 hover 顯 tooltip 補全(截斷才顯,tooltip.spec.md:30);
   * `>= 2`(多行)不配 tooltip —— truncated-text.spec.md「何時不用」(a) 排除多行,
   * DS 尚無多行截斷↔補全 canonical(owner 決策前維持排除)。
   */
  descriptionClamp?: number
  /**
   * 可換行的說明遇到沒有空白的長字(網址、檔名)時,在字中斷行(default `true`;spec「單行截斷 → tooltip」長字那兩條)。
   * 限行數的說明由 `lineClampClass` 自己帶,單行截斷的不換行,都不看這個參數。
   */
  descriptionBreakWords?: boolean
  /**
   * Label truncate (default `true`, 對齊 row-item 大宗 idiom)。
   * Opt-out(`false`)for card-like consumers(e.g. ProfileCard label 允許 wrap)。
   */
  labelTruncate?: boolean
  labelClassName?: string
  descriptionClassName?: string
  /**
   * **名字後面**:緊接在名字的字後面、同一行(間距 8)。名字太長時名字先截斷,這裡留著。
   * 放跟著名字一起讀的註記(「外部」「你」標籤、已驗證 / 釘選圖示、狀態文字)。要上下比較的東西不放這裡(起點會跟著名字長短參差),
   * 改放行尾或列尾。名字設成可換行(`labelTruncate={false}`)時它排在名字那一塊的右邊、對第一行,不會接在最後一個字後面 —— 那種列改放行尾。
   * 規則:row-suffix.spec.md「列後面的東西:三個位置」。
   */
  labelEndContent?: React.ReactNode
  /**
   * **第一行行尾**:名字那一行的最右邊,對那一行;每一列的右緣對成一直線。放使用者會上下比較的東西(時間、狀態、Badge、未讀數、標籤)。
   * 純文字預設弱化色(`text-fg-muted`)、字級同這一列的說明(快速找 12、閱讀 14、大尺寸 14;`descriptionTextClass`),沒有說明的列跟名字一樣大 ——
   * 字級掛在裝字的那一層、不掛那一格:格子的一行高仍是名字那一行;傳入的元素自帶字級 / 顏色時照它自己,直接傳的圖示不改顏色。大前綴 + 說明的列有這類東西時,整列的操作也排在這裡、放最後一個(鈕 ≤ 24px,
   * 不撐高那一行),不另放 `<ItemSuffix>`:列尾會落在兩行之間、和行尾不同高(同上規格「一翻兩瞪眼:這樣東西放哪」第 1 題)。
   */
  labelLineEndContent?: React.ReactNode
  /**
   * **第二行行尾**:說明那一行的最右邊,對說明的第一行。第一行行尾塞不下時的備案(例:右上時間、右下未讀數)。
   * 要有 `description` 才畫。
   *
   * **成組切換**(兩個行尾都是):同一列的列尾是一顆滑過才出現的 `<ItemSuffix hoverReveal>`,而且列尾跟前綴那條線、不在第一行
   *(大前綴 `<ItemPrefix align="block">` / `<ItemAvatar mode="block">` + 說明,或列尾裡有 > 24px 的東西 + 說明)時,
   * 列尾出現(滑過 / 鍵盤焦點 / 裡面選單開著)那一刻行尾藏起、不佔位,列尾收起時行尾回來 —— 兩者不同高,不同時看得到。
   * 不用另傳參數:放進哪個位置就定了。藏起時讀屏照樣念得到(只是看不見),所以這種列的行尾只放狀態(時間、未讀數),操作放列尾。
   * 規則:row-suffix.spec.md「一條限制:行尾和列尾不以不同的基準同時出現」與「怎麼寫」。
   */
  descriptionLineEndContent?: React.ReactNode
  /**
   * 行尾就是這一列最右端的東西(後面沒有列尾)時,傳該列的右內距(CSS 值,同 `<ItemSuffix rowPaddingEnd>`):
   * 行尾與字的最小距離 = 這個值(row-suffix.spec.md「列的右端後綴與內容的最小距離」)。不傳 = 8。
   */
  rowPaddingEnd?: string
}

// 名字後面 / 行尾的小盒:一行高格子(styles/base.css `line-slot`)+ 不縮 + 槽距;比一行高的東西(24 的鈕)溢出、不撐高那一行
const LINE_SLOT_BOX = "line-slot shrink-0 gap-2"
// 行尾另掛成組切換(styles/base.css `line-end-swap`):同一列滑過才出現的列尾(`<ItemSuffix hoverReveal>`)出現、而且列尾跟前綴那條線
// 不在第一行(大前綴或列尾裡有 > 24px 的東西 + 說明)時,行尾藏起、不佔位(row-suffix.spec.md「一條限制」「怎麼寫」;2026-12-20 BL-370)
const LINE_END_BOX = cn(LINE_SLOT_BOX, "line-end-swap ml-auto text-fg-muted")

/**
 * @internal 這一列說明的字級(字的種類 × 列尺寸):說明那一行與行尾的純文字共用這一份(row-suffix.spec.md「列後面的東西:三個位置」
 * 「行尾的純文字」那一條;0.1.0-beta.168 BL-754)。快速找 12 / 閱讀 14 / 大尺寸 14;沒有說明的列,行尾不掛字級(跟名字一樣大);閱讀 md 回空字串 = 繼承名字的 14。
 * ┌───────────┬────────────────────────────┬────────────────────────────┐
 * │           │ size="md"(body label 14) │ size="lg"(body-lg label 16)│
 * ├───────────┼────────────────────────────┼────────────────────────────┤
 * │ reading   │ 繼承 body(14/1.5)         │ body(14)default leading    │
 * │ scanning  │ caption(12)+ compact      │ body(14)+ compact          │
 * └───────────┴────────────────────────────┴────────────────────────────┘
 */
export function descriptionTextClass(mode: "reading" | "scanning", size: "md" | "lg"): string {
  const isLg = size === "lg"
  if (mode === "scanning") return isLg ? "text-[length:var(--font-body-size)] leading-compact" : "text-[length:var(--font-caption-size)] leading-compact"
  return isLg ? "text-[length:var(--font-body-size)]" : ""
}

/** @internal 行尾裝字的那一層的記號(字級掛在這一層、不掛格子):row-suffix-first-line-invariant 的字級段從這一層量 */
export const LINE_END_TEXT_ATTR = "data-line-end-text"
/** @internal 第一行行尾直接傳的圖示不改顏色:照名字的正文色,不跟著那一層變弱化色(row-suffix.spec.md「怎麼寫」)。`:where()` 不加權重,圖示自帶顏色時照它自己 */
export const LINE_END_ICON_COLOR = "[:where(&>svg)]:text-foreground"

// code-quality-allow: long-function — foundational composite main body — 拆 sub-fn 會複雜化 local state / ref / context binding
export const ItemContent = React.forwardRef<HTMLDivElement, ItemContentProps>(
  (
    {
      label,
      description,
      mode = "reading",
      size = "md",
      descriptionTone = "secondary",
      descriptionWrap = true,
      descriptionClamp,
      descriptionBreakWords = true,
      labelTruncate = true,
      labelClassName,
      descriptionClassName,
      labelEndContent,
      labelLineEndContent,
      descriptionLineEndContent,
      rowPaddingEnd,
      className,
      ...props
    },
    ref,
  ) => {
    const toneClass = {
      secondary: "text-fg-secondary",
      error: "text-error-text",
      muted: "text-fg-muted",
      disabled: "text-fg-disabled",
    }[descriptionTone]

    // 說明的字級(mode × size 兩維,表在 descriptionTextClass):說明那一行與第一行行尾的純文字共用
    const isLg = size === "lg"
    const modeClass = descriptionTextClass(mode, size)

    const clampClass = lineClampClass(descriptionClamp) ?? ""

    // 截斷 → tooltip(截斷才顯,tooltip.spec.md:30)。量測走 measureSingleLineClipped(檔內
    // SSOT 註解):label 蓋 labelTruncate `truncate` + MenuItem labelClassName `line-clamp-1`
    // escape 兩路;description 只在單行截斷(`descriptionClamp === 1` 或 !descriptionWrap 的
    // truncate 分支,含 className escape)顯示——多行 clamp(≥2)由量測 gate 機械排除
    // (truncated-text.spec.md「何時不用」(a):本 primitive 不處理多行)。
    // 名字後面 / 行尾(row-suffix.spec.md「列後面的東西:三個位置」):那一行有東西才把那一行包成橫排 ——
    // 沒用到的列 DOM 與修前相同。包 / 不包切換時字的 span 會重新掛載,所以量截斷的訂閱跟著這兩個旗標重綁(deps)。
    const hasLabelEnd = labelEndContent != null && labelEndContent !== false
    const hasLabelLineEnd = labelLineEndContent != null && labelLineEndContent !== false
    const hasDescriptionLineEnd = descriptionLineEndContent != null && descriptionLineEndContent !== false
    const labelLine = hasLabelEnd || hasLabelLineEnd
    const descriptionLine = hasDescriptionLineEnd
    // 行尾與字的最小距離:那一行的 gap-2 已給 8,再補「列的右內距 − 8」(同列尾的 rowEndSuffixStyle;不傳 = 只有 8)
    const lineEndStyle = rowPaddingEnd ? rowEndSuffixStyle(rowPaddingEnd) : undefined

    const { ref: labelRef, isTruncated: labelClipped } = useTruncated<HTMLSpanElement>({
      measure: measureSingleLineClipped,
      deps: [label, labelLine],
    })
    const { ref: descriptionRef, isTruncated: descriptionClipped } = useTruncated<HTMLSpanElement>({
      measure: measureSingleLineClipped,
      deps: [description, descriptionLine],
    })

    const descriptionGapClass =
      mode === "scanning"
        ? isLg
          ? "mt-[var(--item-gap-label-desc-scanning-lg)]"
          : "mt-[var(--item-gap-label-desc-scanning)]"
        : isLg
          ? "mt-[var(--item-gap-label-desc-reading-lg)]"
          : "mt-[var(--item-gap-label-desc-reading)]"

    // 永遠 wrap + open 控制(truncated-text.spec.md canonical);hover-only 不加 tabIndex
    // (menu row roving focus 見 ItemLabel 註解)。橫排時字要能縮(min-w-0):名字先截斷,名字後面與行尾留著。
    const labelNode = (
      <Tooltip open={labelClipped ? undefined : false}>
        <TooltipTrigger asChild>
          <span ref={labelRef} className={cn(labelLine && "min-w-0", labelTruncate ? "truncate" : "break-words", labelClassName)}>
            {label}
          </span>
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
    )
    const descriptionNode = description ? (
      <Tooltip open={descriptionClipped ? undefined : false}>
        <TooltipTrigger asChild>
          <span
            ref={descriptionRef}
            className={cn(
              // Typography-mode-aware gap token(2026-04-23):(mode, size)2 維正交 → 4 token 對應 4 typography 組合。
              // 橫排時間距與字級掛在那一行上(行尾的一行高才等於說明的行高),說明自己佔滿剩下的寬
              descriptionLine ? "min-w-0 flex-1" : [descriptionGapClass, modeClass],
              toneClass,
              clampClass,
              descriptionWrap && descriptionBreakWords && "break-words",
              !descriptionWrap && "truncate",
              descriptionClassName,
            )}
          >
            {description}
          </span>
        </TooltipTrigger>
        <TooltipContent>{description}</TooltipContent>
      </Tooltip>
    ) : null

    return (
      <div
        ref={ref}
        className={cn("flex flex-col min-w-0 flex-1", className)}
        // 有說明時標出說明的字級(= gap token 的 <mode>[-lg]):同一列前面的大 prefix(`<ItemPrefix align="block">` /
        // `<ItemAvatar mode="block">`)靠它選 24px 閾值公式、對齊文字塊中心(見本檔 PREFIX_BLOCK_AUTO)
        data-item-desc={description ? `${mode}${isLg ? "-lg" : ""}` : undefined}
        // 字的種類(有沒有說明都標):同一列前面的 `<ItemAvatar mode="block">` 靠它查大頭像那張表的「快速找 / 閱讀」那一排
        data-item-text={mode}
        {...props}
      >
        {labelLine ? (
          // 第一行:名字 + 名字後面 + 行尾。名字單行時三者對那一行的中線;名字可換行時小盒對第一行
          <div className={cn("flex min-w-0 gap-2", labelTruncate ? "items-center" : "items-start")}>
            {labelNode}
            {hasLabelEnd && (
              <span data-item-slot="label-end" className={LINE_SLOT_BOX}>
                {labelEndContent}
              </span>
            )}
            {hasLabelLineEnd && (
              <span data-item-slot="label-line-end" className={LINE_END_BOX} style={lineEndStyle}>
                {/* 字級 = 這一列說明的字級(沒有說明的列不掛 = 跟名字一樣大),掛在裝字的這一層(contents,不成盒):格子的一行高仍是名字那一行、對中線不變;
                    傳入的元素自帶字級時照它自己(row-suffix.spec.md「行尾的純文字」那一條)。第二行行尾在說明那一行裡,本來就是這個字級 */}
                <span {...{ [LINE_END_TEXT_ATTR]: "" }} className={cn("contents", LINE_END_ICON_COLOR, description && modeClass)}>
                  {labelLineEndContent}
                </span>
              </span>
            )}
          </div>
        ) : (
          labelNode
        )}
        {descriptionNode &&
          (descriptionLine ? (
            // 第二行:說明 + 行尾(對說明的第一行)
            <div className={cn("flex min-w-0 items-start gap-2", descriptionGapClass, modeClass)}>
              {descriptionNode}
              <span data-item-slot="description-line-end" className={LINE_END_BOX} style={lineEndStyle}>
                {descriptionLineEndContent}
              </span>
            </div>
          ) : (
            descriptionNode
          ))}
      </div>
    )
  },
)
ItemContent.displayName = "ItemContent"

// ── Row size context ──────────────────────────────────────────────────────
//
// 作用:讓 row primitive(Sidebar / SelectMenu / Tree / DropdownMenu)只 propagate
// 一次 size,整個子樹內的 <ItemIcon> / <ItemAvatar> 都自動查到正確尺寸。
//
// **存在的唯一理由**:消除 asChild pattern 下 consumer 硬寫 `size={24}` 的可能性。
// 過去 consumer 必須 `useSidebar().size` 再手動傳 `AVATAR_SIZE.inline[size]`,
// 每個 consumer 都是一次漂移機會(曾發生:sm 欄 avatar 顯示 24 而非 20,破壞規格)。
// 現在 consumer 只寫 `<ItemAvatar alt="..." />`,尺寸由 context 自動決定。
//
// Row primitive 實作者的責任:在元件內部用 `<RowSizeProvider value={size}>` 包裹
// children(不論 asChild 或非 asChild 路徑),這樣任何 descendant 的 ItemIcon /
// ItemAvatar 都會拿到正確尺寸。

const RowSizeContext = React.createContext<RowSize | null>(null)

/** @internal — L3 row-size primitive;不進 root barrel,DS 內由 MenuItem/Row/Field 消費;產品經子路徑 @qijenchen/design-system/patterns/element-anatomy 包裝成自己的元件後可用(ds-canonical/rules/ui-development.md「Root barrel front-door 排除」;inline-action.spec.md「Escape hatch — config 表達不出時的 10% case」)。 */
export const RowSizeProvider = RowSizeContext.Provider

/**
 * 讀取當前 row size。在 row primitive 子樹外呼叫會回 fallback(預設 "md")。
 * Row primitive 實作者不該呼叫這個——你們已經知道自己的 size。
 * 這個 hook 是給 `<ItemIcon>` / `<ItemAvatar>` 和 asChild consumer 的逃生艙用。
 */
export function useRowSize(fallback: RowSize = "md"): RowSize {
  return React.useContext(RowSizeContext) ?? fallback
}

// ── 同一份清單只用一種頭像大小(item-anatomy.spec.md「Avatar 尺寸選擇」)──────────────────
//
// 清單裡只要有一列「頭像 + 說明」,整份清單的頭像都用大頭像:頭像大小不一,文字的左邊起點就對不齊。
// 列各自 render、看不到兄弟,所以由清單容器(DropdownMenuContent / SubContent、Command、CheckboxGroup / RadioGroup)放一個登記處:
// 有說明的頭像列掛上時登記、卸下時撤銷;每一列讀「這份清單有沒有人登記」。useLayoutEffect 在畫面畫出來之前就重排,
// 首繪不會先錯一次。不在任何容器裡的列(單獨展示)只看自己。

interface RowAvatarScopeValue {
  register: () => () => void
  anyDescribed: boolean
}

const RowAvatarScopeContext = React.createContext<RowAvatarScopeValue | null>(null)

/** @internal — 清單容器用(DropdownMenuContent / SubContent、Command、CheckboxGroup / RadioGroup);產品端不需要直接用 */
export function RowAvatarScope({ children }: { children?: React.ReactNode }) {
  const [count, setCount] = React.useState(0)
  const register = React.useCallback(() => {
    setCount((c) => c + 1)
    return () => setCount((c) => c - 1)
  }, [])
  const value = React.useMemo(() => ({ register, anyDescribed: count > 0 }), [register, count])
  return <RowAvatarScopeContext.Provider value={value}>{children}</RowAvatarScopeContext.Provider>
}

/**
 * @internal 列元件用:`describedAvatar` = 這一列有頭像也有說明(會登記到所在清單)。
 * 回傳這一列該不該用大頭像 = 自己有說明,或同一份清單裡有任何一列有。
 */
export function useRowAvatarScope(hasAvatar: boolean, hasDescription: boolean): boolean {
  const scope = React.useContext(RowAvatarScopeContext)
  const describedAvatar = hasAvatar && hasDescription
  const register = scope?.register
  useLayoutEffect(() => {
    if (register && describedAvatar) return register()
    return undefined
  }, [register, describedAvatar])
  return hasAvatar && (hasDescription || !!scope?.anyDescribed)
}

// ── Prefab prefix elements ────────────────────────────────────────────────
//
// `<ItemIcon>` 和 `<ItemAvatar>` 是「prefix slot 的完成品元件」——自帶 ItemPrefix
// wrapper + 自動查 ICON_SIZE / AVATAR_SIZE。
//
// **asChild consumer 必須用這兩個元件,禁止手動寫 `<Avatar size={N} />`**。
// 禁令理由見 item-anatomy.spec.md「Avatar 尺寸選擇」節。

export interface ItemIconProps
  extends Omit<React.SVGAttributes<SVGSVGElement>, "children"> {
  /** Lucide icon 元件(不是 JSX element) */
  icon: LucideIcon
}

/**
 * `<ItemIcon icon={Folder} />` — 自動查 `ICON_SIZE[rowSize]`,包在 `ItemPrefix` 內。
 * 永遠對齊第一行 label(item-layout 的 icon 永遠 inline)。
 */
export const ItemIcon = /* @__PURE__ */ named("ItemIcon", /* @__PURE__ */ React.forwardRef<SVGSVGElement, ItemIconProps>(
  ({ icon: Icon, className, ...props }, ref) => {
    const size = useRowSize()
    return (
      // data-prefix-type="icon" 讓 row-primitive 容器的 `:has()` selector 能偵測類型,
      // 用於 `<SidebarProvider uniformPrefix>` opt-in 後的混用 auto-detection
      <ItemPrefix data-prefix-type="icon">
        <Icon
          ref={ref}
          size={ICON_SIZE[size]}
          className={cn("shrink-0", className)}
          aria-hidden
          {...props}
        />
      </ItemPrefix>
    )
  }
))

export interface ItemAvatarProps extends Omit<AvatarProps, "size"> {
  /**
   * 對齊模式(選填,預設 `"inline"`):
   * - `"inline"`:小頭像,對齊第一行(20/24/24 @ sm/md/lg)
   * - `"block"`:大頭像,跨名字 + 說明兩行。尺寸照 item-anatomy.spec.md「Avatar 尺寸選擇」那張表:
   *   看同一列後面的 `<ItemContent>` 是快速找還是閱讀(`mode`)× 列尺寸,自動查(快速找 32/32/40、閱讀 36/40/44);
   *   後面不是 `<ItemContent>` 時當快速找。對齊:有說明對齊文字塊的垂直中心,沒有說明對齊第一行(`<ItemPrefix align="block">`)
   *
   * 同一份清單只用一種:任一列有說明 → 每一列都寫 `"block"`(規格同段)。
   */
  mode?: "inline" | "block"
  /**
   * 指定用哪一個尺寸那一欄查表(`sm` / `md` / `lg`),蓋過列尺寸(規格「可以調的地方」:頭像)。
   * 只換欄、不給任意直徑:頭像大小照樣落在「Avatar 尺寸選擇」那張表上(props-naming.md「尺寸參數」第 4 條:`size` 只當檔位)。
   */
  size?: RowSize
}

/** 往後找同一列的 `<ItemContent>`(`data-item-text`),讀出它的字是快速找還是閱讀;找不到 = 快速找 */
function siblingTextKind(prefix: HTMLElement | null): RowTextKind {
  for (let el = prefix?.nextElementSibling; el; el = el.nextElementSibling) {
    const kind = el.getAttribute("data-item-text")
    if (kind === "reading" || kind === "scanning") return kind
  }
  return "scanning"
}

/**
 * 同一列後面有 `<ItemContent>`(`data-item-text`)而且它沒有說明(`data-item-desc`,見 ItemContent)。
 * 後面不是 ItemContent 的(例:產品在格子裡手寫的兩行字)讀不到有沒有說明 → false,不碰那一列。
 * DataTable 的 `DataTableCellContent` 用 ItemContent 畫兩行字(2026-12-10 BL-409),讀得到;它的頭像只在有說明時才是大頭像,不會走到這裡。
 */
function siblingContentWithoutDescription(prefix: HTMLElement | null): boolean {
  for (let el = prefix?.nextElementSibling; el; el = el.nextElementSibling) {
    if (el.hasAttribute("data-item-text")) return !el.hasAttribute("data-item-desc")
  }
  return false
}

/**
 * 同一列排在後面的 `<ItemContent>` 有說明時,回它、它的說明字級(`data-item-desc` = `--item-prefix-block-<字級>` 那一條)與排在它後面的列尾;
 * 沒有說明或後面不是 ItemContent → null。給 ItemAvatar 換欄後比兩行字高那一題用(下方)。
 */
function describedSiblings(prefix: HTMLElement | null): { content: HTMLElement; kind: string; suffix: HTMLElement | null } | null {
  for (let el = prefix?.nextElementSibling; el; el = el.nextElementSibling) {
    if (!el.hasAttribute("data-item-text")) continue
    const kind = el.getAttribute("data-item-desc")
    if (!kind || !(el instanceof HTMLElement)) return null
    let suffix: HTMLElement | null = null
    for (let next = el.nextElementSibling; next; next = next.nextElementSibling) {
      if (next instanceof HTMLElement && next.getAttribute("data-item-slot") === "row-end") { suffix = next; break }
    }
    return { content: el, kind, suffix }
  }
  return null
}

type TallWrite = { prefix: HTMLElement; content: HTMLElement; suffix: HTMLElement | null }
function clearTallWrite(written: TallWrite) {
  written.prefix.style.removeProperty("height")
  written.content.style.removeProperty("min-height")
  written.content.style.removeProperty("justify-content")
  written.suffix?.style.removeProperty("height")
}

/**
 * `<ItemAvatar alt="Alan" color="blue" />` — 自動查列尺寸(RowSizeContext)與字的種類,包在 `ItemPrefix` 內。
 *
 * asChild consumer 的標準用法——不需知道 size,不需 import AVATAR_SIZE,
 * 不可能硬寫錯誤尺寸。
 */
// code-quality-allow: long-function — forwardRef body 含 size×color×hoverCard 三正交 prop 渲染分流,拆出 sub-fn 反增 prop drilling
export const ItemAvatar = /* @__PURE__ */ named("ItemAvatar", /* @__PURE__ */ React.forwardRef<HTMLDivElement, ItemAvatarProps>(
  ({ mode = "inline", size: sizeOverride, ...props }, ref) => {
    const rowSize = useRowSize()
    const prefixRef = React.useRef<HTMLSpanElement>(null)
    // 字的種類在同一列的兄弟 `<ItemContent>` 上(兩者是兄弟,沒有共同的元件可以傳 context):掛上後、畫出來之前讀一次
    const [text, setText] = React.useState<RowTextKind>("scanning")
    const tier = sizeOverride ?? rowSize
    const px = mode === "block" ? blockAvatarSize(text, tier) : AVATAR_SIZE.inline[tier]
    // 大頭像、這一列沒有說明(同一份名單只用一種頭像,有的列沒說明 —— item-anatomy.spec.md「同一份選單 / 名單只用一種頭像」):
    // 列至少跟頭像一樣高、名字對頭像中間 —— 在列(前綴的父元素)上設 `--item-row-min-h`,列的上下留白式子(fieldRowPaddingY)
    // 把欄位高換成頭像直徑;MenuItem 同一條(menu-item.tsx rowMinH)。有說明時頭像對文字塊中心、本來就不超出列,不設;
    // 後面的字不是 `<ItemContent>`(產品手寫的兩行字)也不設 —— 讀不到有沒有說明。
    // 列由 consumer 自己組(沒有共同的元件可以傳 context,同上方讀字的種類),只寫這一個變數、只拿掉自己寫上去的。
    const rowMinRef = React.useRef<HTMLElement | null>(null)
    // 換欄後比兩行字高 → 字對前綴置中(item-anatomy.spec.md「前綴比兩行字高:字對前綴置中」,BL-620 (c)):表裡的尺寸照表的第 ① 條
    // 不超過兩行字高,只有用 `size` 換一欄才可能超過(例:快速找 sm / md 的列換 lg = 40 > 兩行字高 35.8)。這時同一列的 `<ItemContent>`
    // 有說明 → 文字欄 minHeight = 頭像直徑 + 置中(同 ProfileCard 頭像那一列),前綴與列尾的對齊盒 = max(兩行字高, 頭像直徑)
    //(列尾跟前綴同一條線,row-suffix.spec.md「列後面的東西:三個位置」)。頭像不比兩行字高時三樣都不改畫面(max 取兩行字高、minHeight 比字矮)。
    // 三者是兄弟、由 consumer 自己組(同 `--item-row-min-h`):只寫這幾個屬性、只拿掉自己寫上去的;沒換欄的列不寫(DOM 與修前相同)。
    const tallRef = React.useRef<TallWrite | null>(null)
    // 每次畫完都再讀一次(兄弟換了字的種類、說明出現 / 消失時跟著換);讀到的字的種類變了才 setState,所以不會一直重畫
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 依賴刻意留空:讀的是兄弟元素的 DOM 屬性,不是本元件的 props / state(2026-12-10 新增)
    useLayoutEffect(() => {
      const prefix = prefixRef.current
      if (mode === "block") {
        const kind = siblingTextKind(prefix)
        if (kind !== text) setText(kind)
      }
      const row = prefix?.parentElement ?? null
      // 列自己已經寫了這個變數(例:MenuItem 的列)→ 不碰
      const ownedByRow = !!row && row !== rowMinRef.current && row.style.getPropertyValue("--item-row-min-h") !== ""
      if (mode === "block" && row && !ownedByRow && siblingContentWithoutDescription(prefix)) {
        row.style.setProperty("--item-row-min-h", `${px}px`)
        rowMinRef.current = row
      } else if (rowMinRef.current) {
        rowMinRef.current.style.removeProperty("--item-row-min-h")
        rowMinRef.current = null
      }
      const described = mode === "block" && sizeOverride != null && prefix ? describedSiblings(prefix) : null
      const written = tallRef.current
      if (written && (!described || written.content !== described.content || written.suffix !== described.suffix)) {
        clearTallWrite(written)
        tallRef.current = null
      }
      if (described && prefix) {
        const box = `max(var(--item-prefix-block-${described.kind}), ${px}px)`
        prefix.style.height = box
        described.content.style.minHeight = `${px}px`
        described.content.style.justifyContent = "center"
        described.suffix?.style.setProperty("height", box)
        tallRef.current = { prefix, content: described.content, suffix: described.suffix }
      }
    })
    useLayoutEffect(() => () => {
      rowMinRef.current?.style.removeProperty("--item-row-min-h")
      if (tallRef.current) clearTallWrite(tallRef.current)
    }, [])
    return (
      // data-prefix-type="avatar" 讓 row-primitive 容器的 `:has()` selector 能偵測類型,
      // 用於 `<SidebarProvider uniformPrefix>` opt-in 後的混用 auto-detection
      <ItemPrefix ref={prefixRef} data-prefix-type="avatar" align={mode}>
        <Avatar ref={ref} size={px} {...props} />
      </ItemPrefix>
    )
  }
))

// ── Inline action (suffix slot) ───────────────────────────────────────────
//
// 共用 row-primitive 的 suffix inline action 渲染——消除過去 Input / NumberInput /
// Tag / LinkInput / Combobox 各自複製 18 行 JSX 的狀況(見 `inline-action.spec.md`)。
//
// 規格(完全對齊 inline-action.spec.md — canonical SSOT,2026-04-24 自 item-anatomy.spec 抽出):
// - Icon 尺寸 = ICON_SIZE[rowSize]      (16/16/20)
// - Hover bg 尺寸 = icon + 2            (18/18/22,INLINE_ACTION_HOVER_BG_SIZE)
// - Hover bg 圓角 = rounded-md (sm/md)/ rounded-md (lg)
// - Icon 顏色:fg-muted → fg-secondary on hover/active
// - 必須 <button type="button">,aria-label = label,Tooltip(同 label)
// - cursor-pointer

// ── Low-level:ItemInlineActionButton ──
//
// Root 是 `<button>`(不是 Tooltip wrapper),可直接塞進 Radix `asChild` pattern
// 例如 `<Collapsible.Trigger asChild>`, `<Popover.Trigger asChild>` 等。
//
// 自動從 `RowSizeContext` 查:
//   - 寬高 = ICON_SIZE[size]
//   - Hover bg 尺寸 = INLINE_ACTION_HOVER_BG_SIZE[size]
//   - Hover bg 圓角 = rounded-md (sm/md) / rounded-md (lg)
//   - Icon color = fg-muted → fg-secondary on hover/active
//
// 接受任何 button props 並 spread(讓 Radix Slot 可以 merge onClick / data-state 等)

/** `ItemInlineActionButton` 的 props(公開,隨元件一起;見 ItemInlineActionButton)。 */
export interface ItemInlineActionButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  /** Lucide icon 元件 */
  icon: LucideIcon
  /** 可選:額外加在 icon 上的 className(例如 rotate transition) */
  iconClassName?: string
  /**
   * Size 明確覆寫(用於 fields / Tag 等**不在 `RowSizeProvider` 樹內**的 host):
   * 傳了就以此為準,否則從 `RowSizeContext` 讀(fallback "md")。
   *
   * 使用時機:
   * - Row primitive 子樹(Sidebar / TreeView / SelectMenu / DropdownMenu)→ **不傳**,吃 context
   * - 放進 Input / NumberInput 的 `endSlot` → **不傳**:宿主把 slot 包在 `RowSizeProvider value={欄位尺寸}` 裡(0.1.0-beta.168)
   * - 宿主自己畫的 Field / Tag inline action(自有 size 系統,那一處沒包 RowSizeProvider)→ **必傳** `size={hostSize}`
   */
  size?: RowSize
  /**
   * Hover / active bg className override(chromatic host 專用,如 Tag solid variant)。
   *
   * 預設 `group-hover/action:bg-neutral-hover group-active/action:bg-neutral-active`。
   * 提供後**完全取代** hover + active 雙態 className,但**不影響** rest 態(永遠 bg-transparent)
   * 與浮層開著的那一態(維持 `bg-neutral-hover`;見下方 `overlayTrigger`)。
   *
   * Consumer 須**同時**包含 hover + active 兩態 selector,例:
   * `'「group-hover/action:bg-[var(--my-hover)]」 「group-active/action:bg-[var(--my-active)]」'`
   *
   * Use case:Tag solid(blue/green/red 等)需 hover bg 跟 host 色相一致(非 neutral)。
   */
  hoverBgClassName?: string
  /**
   * 只有 HoverCard 的觸發鈕要寫。DropdownMenu / Popover 的觸發鈕**不用寫**:它們會在這顆上寫 `aria-haspopup` + `aria-expanded`,
   * 元件認這兩個屬性,浮層開著時自動維持滑過的樣子,讓人看得出浮層是哪一顆開的。
   *
   * HoverCard 不寫 `aria-haspopup`,只寫 `data-state="open"`,跟就地展開的 `Collapsible.Trigger` 分不出來 → `true` = 這是浮層,認 `data-state`。
   * Collapsible、拖曳把手、關閉 X 都不寫(展開的內容就接在下面,不必標出來源)。
   *
   * Canonical 詳 `inline-action.spec.md`「Overlay trigger canonical」段。
   *
   * @default false
   */
  overlayTrigger?: boolean
  /**
   * 做的事還在跑:見 `InlineActionConfig.loading`。從 ⋯ 選單按的操作,傳給開選單的那顆 ⋯(這時點了不開選單)。
   * @default false
   */
  loading?: boolean
}

/**
 * 框內小鈕(Inline Action)的底層按鈕 —— 公開(0.1.0-beta.168):宿主 slot 裡要接 Radix `asChild` 的那一顆用它
 *(選單 / 浮層觸發:`<DropdownMenuTrigger asChild><ItemInlineActionButton icon={ChevronDown} aria-label="…" /></DropdownMenuTrigger>`;選單開著時自動維持滑過的樣子)。
 * 放在宿主 slot 裡(Input / NumberInput `endSlot`、TreeItem / SidebarMenuButton `inlineActionsSlot`)尺寸自動跟宿主(宿主給 RowSizeProvider),不傳 `size`;
 * 根是 `<button>`、沒有提示 —— 提示由使用端包,TooltipTrigger 放最內側(inline-action.spec.md「Escape hatch」規則;同 TreeView 補的 ⋯)。
 * 不接 asChild 的一般框內小鈕用宿主的宣告式 API(`endAction` / `inlineActions`)或 `ItemInlineAction`。
 * 不要拿它當宿主外的獨立按鈕(那是 Button iconOnly,inline-action.spec.md「Predicate:Inline Action vs Button iconOnly」)。
 */
export const ItemInlineActionButton = React.forwardRef<
  HTMLButtonElement,
  ItemInlineActionButtonProps
>(({ icon: Icon, className, iconClassName, style, type = "button", size: sizeProp, hoverBgClassName, overlayTrigger = false, loading = false, ...rest }, ref) => {
  const contextSize = useRowSize()
  const size = sizeProp ?? contextSize
  const iconPx = ICON_SIZE[size]
  const hoverBgPx = INLINE_ACTION_HOVER_BG_SIZE[size]
  // 自身停用(原生 disabled 或 aria-disabled;Radix asChild 合進來的 disabled 也走這裡):停用不給互動回饋
  //(button.spec.md「停用不給互動回饋」、menu-item.spec.md「disabled item 不可有 hover 效果」;M24 停用字色 > 弱化字色)。
  // 停用時**根本不掛**滑過 / 按住的字色與底色 class —— 連 consumer 的 hoverBgClassName 也不掛,不靠 CSS 順序或權重去壓
  //(2026-11-26 修前:游標仍是手指、滑過字色 0.45→0.65、出 neutral-hover 底色,與啟用時相同;欄位顯示面板鎖住的欄手補 class 也壓不掉)。
  // 處理中 = 可聚焦的停用(同 Button `loading`;lib/focusable-disabled.ts):不轉原生 disabled,焦點不掉
  const disabled = loading || rest.disabled === true || rest["aria-disabled"] === true || rest["aria-disabled"] === "true"
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        // 焦點框往外(= 什麼都不寫,吃 styles/base.css 全域規則)。2026-09-10 逐站點實測翻案:
        // 26 個真實站點 × sm/md/lg,四周最小淨空 5–192px(最小值 4.00 = Breadcrumb 兩側的分隔符,
        // canonical「4.00 算放得下」),DPR2 逐像素數框帶 → 零裁切、零遮蓋。列不會裁到它:截斷是
        // label 自己的 `truncate`(兄弟節點),不是祖先。原註解「往外 +2px 實測上下各被裁 1px」
        // 只在 **Tag 宿主**成立(h-6 + 1px 邊框 + overflow-hidden → 淨空 3px,sm 1px),
        // 依 focus-canonical「同一個底層元件被另一個元件放進貼邊位置,往內由那個外層元件承擔」,
        // 往內的 class 搬到 `tag.tsx` TagDismiss,不由 primitive 整個翻內。
        "group/action relative grid place-content-center shrink-0",
        disabled ? "cursor-not-allowed" : "cursor-pointer",
        // 弱化 icon hover 階梯 SSOT(2026-07-30 user 拍板):fg-muted(neutral-7)→ 一階 fg-secondary
        // (neutral-8),不跳到 foreground(neutral-9)。inline-action.spec.md「Icon 色彩」+
        // tokens/color/semantic.css:53 為 rule owner。
        // hover 底色瞬間切換,不做過渡(user 2026-09-10 拍板「第三題改成全部瞬間」;SSOT = tokens/motion/motion.spec.md「hover 回饋不做過渡」)
        disabled ? "text-fg-disabled" : "text-fg-muted hover:text-fg-secondary active:text-fg-secondary",
        // 自己開的浮層開著 = 維持滑過的字色(inline-action.spec.md「Overlay trigger canonical」)。判準同 REVEAL_WHILE_POPUP_OPEN(本檔):
        // 有 aria-haspopup 而且 aria-expanded="true";就地展開(Collapsible、樹與表格的展開箭頭)只寫 aria-expanded,不中。
        // `:where()` 讓它不比滑過那一條重:呼叫端把字色釘住的(例 SidebarMenuAction 當前項旁那顆釘 foreground)照舊釘住
        !disabled && "[&:where([aria-haspopup][aria-expanded=true])]:text-fg-secondary",
        // HoverCard 不寫 aria-haspopup:呼叫端宣告 overlayTrigger 才認 data-state
        overlayTrigger && "data-[state=open]:text-fg-secondary",
        // 2026-09-07:刪掉本地 「focus-visible:outline-2」 + 「outline-ring」 —— 與全域
      // styles/base.css 全域 `:focus-visible` 逐字等價(同 2px、同 --ring、offset 也吃全域的 2px),
      // 且本區塊無 outline-none,全域本來就生效。刪除為零視覺變化。
        className
      )}
      style={{ width: iconPx, height: iconPx, ...style }}
      {...(loading ? stripActivationHandlers(rest) : rest)}
      {...(loading ? { disabled: undefined, "aria-busy": true, "aria-disabled": true, "data-disabled-focusable": "", onClick: blockActivation, onDoubleClick: blockActivation } : null)}
    >
      <span
        aria-hidden
        className={cn(
          // ⚠️ 這裡**刻意沒有** `pointer-events-none`,日後不得以「它只是裝飾層」為由加回去。
          // 這塊底色比按鈕盒每邊大 1px(16→18,lg 20→22)。它是 <button> 的子節點,只要不擋指標,
          // 溢出的那 1px 會自己接住點擊並冒泡到 button —— 命中區於是恰好等於使用者看得到的那塊底色。
          // 依據:user 2026-09-24 提問「重點是要讓inline action 的可點擊範圍跟其hover底色一樣吧？都是18*18」(問句),
          // 並於同日對本檔本行的改法選了「對,就這樣改」那個選項。跨元件 owner =
          // ds-canonical/references/hit-area-canonical.md(規則:懸停回饋的形狀 ≡ 命中區;圖示是內容,可比命中區小)。
          // 本 DS 以滑鼠精度為前提,不以觸控尺寸建議當依據把命中區撐大到超過懸停回饋(同日 user 裁示)。
          // 歷史:原本那行 `pointer-events-none` 沒有任何理由 —— 2026-04-01 7dd65fbf 隨首版誕生、
          // 2026-04-14 4e53ff99 逐字搬進本檔,兩次 commit message 與註解都沒出現 hit / pointer / 點擊 任何一個字。
          // 實測(改前):命中 16.75×16.75,右緣與下緣各短約 1.25px;側欄點在看得見的底色下緣會穿過去觸發整列導覽。
          "absolute",
          "rounded-md",
          "bg-transparent",
          !disabled && (hoverBgClassName ?? "group-hover/action:bg-neutral-hover group-active/action:bg-neutral-active"),
          // 自己開的浮層開著 = 維持滑過的底色;判準與寫法同上面字色那兩條
          !disabled && "group-[:where([aria-haspopup][aria-expanded=true])]/action:bg-neutral-hover",
          overlayTrigger && "group-data-[state=open]/action:bg-neutral-hover"
        )}
        style={{
          width: hoverBgPx,
          height: hoverBgPx,
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
        }}
      />
      {loading ? <ProgressRing sizePx={iconPx} className="relative" /> : <Icon size={iconPx} className={cn("relative", iconClassName)} aria-hidden />}
    </button>
  )
})
ItemInlineActionButton.displayName = "ItemInlineActionButton"

// ── High-level:ItemInlineAction ──
//
// 宣告式 API:consumer 給 `{ icon, label, onClick }`,元件自動處理 Tooltip +
// aria-label。適用於 row primitive 的 suffix slot(SidebarMenuButton inlineActions 等)。
//
// 內部用 `ItemInlineActionButton`——兩層共用同一套視覺規格、同一個 RowSizeContext 查表。
// 需要接 Radix asChild(例如 collapsible trigger)時改用 `ItemInlineActionButton`,
// 那層沒有 Tooltip 包裝,Root 就是 button,可直接塞進 Radix Slot。

/** `ItemInlineAction` 的 props(公開,隨元件一起;見 ItemInlineAction)。 */
export interface ItemInlineActionProps {
  action: InlineActionConfig
  /** Size 覆寫(見 `ItemInlineActionButtonProps.size`)——Field Controls / Tag 必傳 */
  size?: RowSize
}

/**
 * 框內小鈕(Inline Action)宣告式的一顆 —— 公開(0.1.0-beta.168):`{ icon, label, onClick, disabled? }` → 按鈕 + 提示 + aria-label 全內建。
 * 宿主自己用它畫 `endAction` / `inlineActions`;使用端只在宿主 slot 裡混放其他東西時直接用(slot 與宣告式 API 互斥,
 * 例:框裡同時要一顆清除和一顆選單觸發 → 兩顆都放進 `endSlot`,清除用它、選單觸發用 ItemInlineActionButton)。尺寸自動跟宿主,不傳 `size`。
 */
export const ItemInlineAction = React.forwardRef<
  HTMLButtonElement,
  ItemInlineActionProps
>(({ action, size }, ref) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <ItemInlineActionButton
        ref={ref}
        icon={action.icon}
        aria-label={action.label}
        onClick={action.onClick}
        disabled={action.disabled}
        loading={action.loading}
        size={size}
      />
    </TooltipTrigger>
    <TooltipContent>{action.label}</TooltipContent>
  </Tooltip>
))
ItemInlineAction.displayName = "ItemInlineAction"

// ── 列的右端後綴與內容的最小距離(2026-11-29 user 決定)──────────────────────
//
// 推到列最右端的後綴(開關 / 快捷鍵 / 標籤 / 計數 / 列尾動作…)與內容(字 / 說明)之間的最小距離 = **該列自己的右內距**
// (row-suffix.spec.md「列的右端後綴與內容的最小距離」;原本是整列共用的 gap-2 = 8)。
// 列的 flex gap(列距)已經在內容與後綴之間放了一段,後綴自己再補「右內距 − 列距」;寬度跟內容的選單(w-max),
// 最長那一列的距離就剛好等於右內距,其他列更寬。
// `rowPaddingEnd` 必須是**列自己寫右內距的同一個運算式**(例 MenuItem 的 `var(--item-px,var(--field-px))`),不寫死數字 ——
// 容器把列的內距換掉(Command `gutter`、密度),後綴的距離跟著動。
// 列距預設 8(`gap-2`,DS 內建的列都是);列距不是 8 的列(以 slot 零件組的頁面列表 `gap-3` = 12)由呼叫端傳 `rowColumnGap`(列自己寫 gap 的值)。
// 2026-12-10 前這裡固定減 8(BL-371):頁面列表列不傳 rowPaddingEnd 只有列距 12、傳 "1rem" 變 12 + 8 = 20,兩種都不是右內距 16。
// `box-sizing: content-box`:補的距離長在後綴盒子外側,consumer 給後綴的寬 / 高仍是內容的寬 / 高(例:TreeView 步驟結果槽的固定寬)。
// 右內距 < 列距時 calc 為負、padding 夾到 0,距離退回列距(本 DS 的列右內距都不小於列距,不會發生)。
// **只給列的右端後綴**:欄位控件(Family 4)的值 → 清除 / 下拉箭頭、緊跟在字後面的行內動作、後綴之間的間距、
// 子選單指示那組的 gap-1 都不走這裡(那些不傳 `rowPaddingEnd`,維持原本的距離)。
// 行尾(ItemContent rowPaddingEnd)也呼叫這一支、用預設 8:行尾與字之間是 ItemContent 自己那一行的 gap-2,跟列距無關。
const ROW_GAP = "0.5rem" // 預設列距 = `gap-2`(MenuItem / TreeItem / SidebarMenuButton / Notice / FileItem / SelectionItem(行事曆來源列)的列都是 gap-2)

/**
 * 列的右端後綴要補的內距(MenuItem 自有的後綴容器與 `ItemSuffix rowPaddingEnd` 共用這一份):`右內距 − 列距`。
 * `rowColumnGap` = 這一列的列距(列的 flex 橫向 gap,CSS 值),不傳 = 8(`gap-2`)。
 * @internal DS 內部共用;產品端用 `<ItemSuffix rowPaddingEnd rowColumnGap>`。
 */
export function rowEndSuffixStyle(rowPaddingEnd: string, rowColumnGap: string = ROW_GAP): React.CSSProperties {
  return { paddingInlineStart: `calc(${rowPaddingEnd} - ${rowColumnGap})`, boxSizing: "content-box" }
}

// ── Item suffix slot ──────────────────────────────────────────────────────
//
// `<ItemSuffix>` — 列尾:整列最右邊的容器(row-suffix.spec.md「列後面的東西:三個位置」;另兩個位置「名字後面」「行尾」在 `<ItemContent>`)。
// - 對齊前綴那條線(ROW_END_FOLLOW_PREFIX):前綴與列尾都 ≤ 24px 或沒有說明 → 一行高、對第一行;大前綴或列尾裡有 > 24px 的東西
//   + 說明 → 前綴的對齊盒(同一條公式;列尾自己大的那一半由 useRowEndTall 量、掛 ROW_END_BLOCK_WHEN_DESCRIBED,2026-12-12 BL-449)。
//   2026-12-09 前是「一律一行高、對第一行,跟前綴各自獨立」(取代紀錄見規格同段「來由」)
// - `ml-auto`:靠右
// - `gap-2`:多個 inline action 之間的標準間距(inline-action.spec.md canonical SSOT)
// - `rowPaddingEnd` opt-in:這顆是列的右端後綴時,與內容的最小距離 = 列的右內距(見上方 rowEndSuffixStyle);
//   列距不是 8 的列另傳 `rowColumnGap`(列自己寫 gap 的值,例頁面列表 `gap-3` → "0.75rem")
// - `hoverReveal` opt-in:父層 row 滑過 / 鍵盤焦點 / 裡面選單開著才出現;**沒出現不佔位、出現時內容截斷讓位**
//   (2026-12-03 user 逐表面拍板,BL-221;規則 = row-suffix.spec.md「滑過才出現的列尾後綴:沒出現不佔位」;
//   兩態的 CSS 只住 styles/base.css `hover-reveal-collapsed` / 「hover-reveal-expanded」)。
//   **瞬間出現,不淡入**(tokens/motion/motion.spec.md「hover 回饋不做過渡」;2026-09-26 延伸到滑過才出現的按鈕,待辦總帳 L9 / N4(3))
//   列尾跟前綴那條線、不在第一行的列(大前綴或列尾 > 24px + 說明),它出現時同一列 `<ItemContent>` 的行尾藏起(成組切換,下方 observeRowEndShown)
//
// `hoverGroup`(2026-05-05 v8 SSOT 升級):row primitive group selector 參數化。
//   先前 `/menu-item` hardcode → TreeView(`/tree-item`)/ FileItem(`/row`)/
//   DataTable(`/row`)無法消費,被迫自刻 suffix slot(M1 違反)。
//   參數化後 4 個 row primitive 都走同一條 SSOT。Tailwind JIT 需 static class,
//   故用 lookup table 而非動態字串(避免 JIT scan 失敗)。

/**
 * @internal 滑過才出現的東西,**裡面有一顆開著的彈出觸發點**(選單 / 浮層開著:`aria-haspopup` + `aria-expanded="true"`)時保持看得見
 * (2026-12-02,BL-173;inline-action.spec.md「Overlay trigger canonical」:「浮層開著就維持滑過的樣子」)。
 * 修前只認滑過與鍵盤焦點:點 ⋯ 開選單、指標一離開列,⋯ 透明度 0 消失,選單指向一顆看不見的鈕。
 * 認 `aria-haspopup` 不認 `data-state="open"`:Collapsible 的展開鈕也寫 data-state=open(就地展開,不是浮層 —— 同 spec「誰算浮層的觸發鈕」),
 * 而且 data-state 會被外層 Tooltip 蓋掉(lib/toggle-under-tooltip.tsx);彈出觸發點(Radix DropdownMenu / Popover Trigger)兩個 aria 屬性都會寫。
 * 這一條只切透明度,給**不在列尾、不收寬**的滑過才出現(AgentPanel 訊息工具列:縱向、疊在訊息間空隙,不在 BL-221 的範圍);
 * 列尾後綴用下方 SUFFIX_HOVER_REVEAL_BASE 那一條、格內的鈕用 styles/base.css `hover-reveal-overlay`(同一個選擇器,改一處必須同步改另兩處),Tailwind 掃得到這一行的字面字串。
 */
export const REVEAL_WHILE_POPUP_OPEN = "has-[[aria-haspopup][aria-expanded=true]]:opacity-100"

/**
 * 滑過才出現的列尾後綴,各組共用的部分:收起(寬 0 + 透明 + 裁掉,`styles/base.css` `hover-reveal-collapsed`)+ 裡面選單開著就出現
 *(同 REVEAL_WHILE_POPUP_OPEN 的選擇器,BL-173)。出現 = 「hover-reveal-expanded」(同檔):寬回到內容寬、內容截斷讓位。
 * 裡面有一顆還在跑(`aria-busy`)也一樣出現:藏起來就看不到進度(inline-action.spec.md「處理中」,BL-970)。
 * 2026-12-03 前只切透明度(`opacity-0` → `opacity-100`)= 沒出現也佔著整顆的寬,內容提早截斷、後面留白(BL-221,workspace 回報)。
 */
const SUFFIX_HOVER_REVEAL_BASE = "hover-reveal-collapsed has-[[aria-haspopup][aria-expanded=true]]:hover-reveal-expanded has-[[aria-busy=true]]:hover-reveal-expanded"

/**
 * 各組的出現條件 = 滑過那一列 / 那一列裡有**鍵盤**焦點。每一組同一個寫法,只換群組名(Tailwind 要字面字串,所以逐組寫出)。
 * 鍵盤 = `:focus-visible:not([data-pointer-focus])`,與全域焦點框同一個定義(styles/base.css;3f G-16:按著修飾鍵點下去也是滑鼠點)。
 * 不用 focus-within:滑鼠點一下也成立,點過之後一直亮到焦點離開(r1b DT-06)。
 */
const SUFFIX_HOVER_REVEAL_BY_GROUP = {
  "menu-item":
    "group-hover/menu-item:hover-reveal-expanded group-has-[:focus-visible:not([data-pointer-focus])]/menu-item:hover-reveal-expanded",
  "tree-item":
    "group-hover/tree-item:hover-reveal-expanded group-has-[:focus-visible:not([data-pointer-focus])]/tree-item:hover-reveal-expanded",
  row: "group-hover/row:hover-reveal-expanded group-has-[:focus-visible:not([data-pointer-focus])]/row:hover-reveal-expanded",
  // DataTable 格(`group/cell`)不在這一表:格內的鈕出現時浮在字上、不讓位(2026-12-06 BL-251),見下方 SUFFIX_HOVER_REVEAL_OVERLAY
  // DataTable 表頭格(`group/column-header`):欄位選單 ⌄(2026-05-06 user 規則「不顯示時不佔位」的原處;2026-12-03 起改吃這一份)
  "column-header":
    "group-hover/column-header:hover-reveal-expanded group-has-[:focus-visible:not([data-pointer-focus])]/column-header:hover-reveal-expanded",
} as const

/**
 * 格內(`hoverGroup="cell"`,DataTable 格 = `group/cell`)滑過才出現的鈕:收起同上(寬 0 + 透明 + 裁掉),**出現時浮在字上** ——
 * 寬仍是 0、貼齊內容右緣往左長出去,內容不讓位(不擠字、不重新換行、列高不變),被蓋住的那段字由前一個元素的遮罩淡出
 *(2026-12-06 BL-251;row-suffix.spec.md「格內滑過才出現的鈕:浮在字上、被蓋住的字淡出」)。
 * 出現條件(那一格滑過 / 格裡有鍵盤焦點 / 裡面的選單開著)與兩塊的樣子都只住 `styles/base.css` `hover-reveal-overlay` /
 * `hover-reveal-overlay-content`(要對前一個元素下遮罩,只有 CSS 選擇器做得到,所以條件不寫成這裡的 Tailwind 變體)。
 * 宿主要做的只有一件:ItemSuffix 前一個元素(撐滿的內容格)掛 `hover-reveal-overlay-content`(LinkInput 檢視外殼已掛)。
 * 格內最多兩顆(第三顆起收進「⋯」選單):遮罩只算得到一顆或兩顆 Button xs 的寬。
 * 2026-10-21 r1b DT-06 起格的鍵盤條件不用 focus-within(滑鼠點過連結之後鉛筆一直亮著);2026-10-28 user「Q4用乙'」起格內鉛筆住在 LinkInput 外殼裡的 ItemSuffix。
 */
const SUFFIX_HOVER_REVEAL_OVERLAY = "hover-reveal-collapsed hover-reveal-overlay"

/**
 * 滑過才出現的後綴的外距(取代 rowEndSuffixStyle 的 padding):
 * - 與內容的距離:rowPaddingEnd 補的那段(右內距 − 列距)改寫成 margin-inline-start —— 收起時盒子才真的是寬 0(padding 會算進盒子的寬)。
 *   這樣寫就沒有 `ml-auto`:宿主的內容要是撐滿的那一格(flex-1;TreeView 主格、MenuItem 的 ItemContent 都是),後綴才在列尾。
 * - 收起時抵掉的寬:列距(預設 8,ROW_GAP;列傳了 rowColumnGap 就用它)+ 上面那段 → 負的 margin-inline-end,後綴寬 0 時內容拿回整列寬;
 *   出現時 「hover-reveal-expanded」(styles/base.css)用 !important 把它歸零 → 內容截斷讓位。
 * 前提:後綴是列裡最後一個排版中的子項、前面隔著列距(MenuItem / TreeItem / 欄位外殼 / DataTable 表頭格都是 gap-2;
 * 絕對定位的 Sidebar 列尾不吃這段,寬 0 時位移看不見)。
 */
function hoverRevealSuffixStyle(rowPaddingEnd: string | undefined, rowColumnGap: string = ROW_GAP): React.CSSProperties {
  const extra = rowPaddingEnd ? `max(0px, ${rowPaddingEnd} - ${rowColumnGap})` : null
  return extra
    ? { marginInlineStart: extra, marginInlineEnd: `calc(-1 * (${rowColumnGap} + ${extra}))` }
    : { marginInlineEnd: `calc(-1 * ${rowColumnGap})` }
}

/**
 * 成組切換(row-suffix.spec.md「一條限制:行尾和列尾不以不同的基準同時出現」;2026-12-20 BL-370):滑過才出現的列尾量**自己真的寬**,
 * 出現(寬 > 0)時在自己身上標 `data-row-end-shown`,同一列 `<ItemContent>` 的行尾看這個記號藏起(styles/base.css `line-end-swap`)。
 * 量寬、不重寫一份出現條件:出現條件分住各組的 Tailwind 變體(SUFFIX_HOVER_REVEAL_BY_GROUP)、選單開著那一條,還有宿主另加的
 *(AgentPanel / Command 鍵盤反白、TreeView 列本身聚焦)—— 抄一份條件給行尾,宿主加一條就漏一條;看列尾本身出現了沒,一條都不漏。
 * ResizeObserver 在版面算完、畫面畫出來之前通知,記號與行尾藏起落在同一幀,不會先閃一下兩者同時在。全部列尾共用一個觀察者。
 */
let rowEndShownObserver: ResizeObserver | null = null
/** 回呼寫在外面:在 `observeRowEndShown` 裡面建的話,這個不會消失的觀察者會一直抓著第一個列尾,連同它所在的整張表都收不回來 */
const markRowEndShown = (entries: ResizeObserverEntry[]) => {
  for (const entry of entries) {
    const width = entry.borderBoxSize?.[0]?.inlineSize ?? entry.contentRect.width
    entry.target.toggleAttribute("data-row-end-shown", width > 0)
  }
}
/** @internal 不包 ItemSuffix 的那顆(SidebarMenuAction `showOnHover`)自己掛 */
export function observeRowEndShown(el: HTMLElement): () => void {
  if (typeof ResizeObserver === "undefined") return () => {}
  rowEndShownObserver ??= new ResizeObserver(markRowEndShown)
  rowEndShownObserver.observe(el)
  return () => {
    rowEndShownObserver?.unobserve(el)
    el.removeAttribute("data-row-end-shown")
  }
}

/** 出現時截斷讓位的組(列尾 / 表頭);`"cell"` 出現時浮在字上 */
type ItemSuffixPushGroup = keyof typeof SUFFIX_HOVER_REVEAL_BY_GROUP
export type ItemSuffixHoverGroup = ItemSuffixPushGroup | "cell"

/**
 * @internal 自己就是那顆列尾後綴、不包 ItemSuffix 的滑過才出現鈕 —— 目前只有 SidebarMenuAction `showOnHover`(絕對定位、
 * 要保留跟列鈕的 `peer` 關係,不能多包一層)。兩態與出現條件同 ItemSuffix hoverReveal(SUFFIX_HOVER_REVEAL_BY_GROUP 同一份);
 * 選單開著看的是**自己**身上的 `aria-haspopup` + `aria-expanded`(ItemSuffix 看裡面那顆,所以那邊用 has-[…]),選擇器同 REVEAL_WHILE_POPUP_OPEN。
 * 寬交給兩態:呼叫端要拿掉自己寫死的寬(ItemInlineActionButton 的 inline width 會蓋過 class)。
 */
export function hoverRevealSelfClassName(group: ItemSuffixPushGroup): string {
  return cn("hover-reveal-collapsed [&[aria-haspopup][aria-expanded=true]]:hover-reveal-expanded aria-busy:hover-reveal-expanded", SUFFIX_HOVER_REVEAL_BY_GROUP[group])
}

export interface ItemSuffixProps extends React.HTMLAttributes<HTMLSpanElement> {
  /**
   * Hover-reveal:預設收起,父層 row 滑過 / 列裡有鍵盤焦點(focus-visible)/ 裡面的選單開著時才出現(瞬間,不淡入;tokens/motion/motion.spec.md)。
   * **收起時不佔位**(寬 0 + 透明 + 裁掉,仍可聚焦),出現時內容截斷讓位(2026-12-03 user,row-suffix.spec.md「滑過才出現的列尾後綴:沒出現不佔位」)。
   * `hoverGroup="cell"`(表格的格)出現時**不讓位、浮在字上**,被蓋住的字淡出;前一個元素要掛 `hover-reveal-overlay-content`,最多兩顆
   *(2026-12-06 BL-251,row-suffix.spec.md「格內滑過才出現的鈕:浮在字上、被蓋住的字淡出」)。
   * 對齊 TreeView / SidebarMenuButton inline action 行為。預設 false(永遠顯示,如 Badge)。
   * 宿主要另加出現條件時掛 `<條件>:「hover-reveal-expanded」`(例 TreeView `「group-focus-visible/tree-item:hover-reveal-expanded」`),不要只掛 `opacity-100` —— 那樣仍是寬 0。
   *
   * 用 `group-has-[:focus-visible]` 而非 `group-focus-within`——後者會被 mouse click 觸發,
   * 導致 click 後 suffix 永久顯示直到焦點移走。focus-visible 只在鍵盤 tab 時啟動。
   */
  hoverReveal?: boolean
  /**
   * 父層 row 的 group selector(consumer 必加 `group/<name>` 到 row wrapper)。
   * 預設 `'menu-item'`(對齊 MenuItem / Sidebar)。其他 row primitive:
   * `'tree-item'`(TreeView)/ `'row'`(DataTable / FileItem)/ `'cell'`(DataTable 格;出現時浮在字上,見 hoverReveal)/ `'column-header'`(DataTable 表頭格)。
   *
   * 加新 row primitive(且需 hover-reveal)時:在 `SUFFIX_HOVER_REVEAL_BY_GROUP`
   * 加 entry,Tailwind JIT 才能 scan 到 static class。
   */
  hoverGroup?: ItemSuffixHoverGroup
  /**
   * 這顆是**列的右端後綴**時,傳該列的右內距(CSS 值,與列自己寫右內距的運算式相同,例 `'var(--layout-space-loose)'`):
   * 與內容(字 / 說明)的最小距離 = 這個值(2026-11-29 user 決定;row-suffix.spec.md「列的右端後綴與內容的最小距離」)。
   * 不傳 = 與內容只隔列的 gap(列距)—— 欄位控件(Family 4)的值 → 清除 / 下拉箭頭就是不傳的那一種。
   */
  rowPaddingEnd?: string
  /**
   * 這一列的列距(列的 flex 橫向 gap,CSS 值,與列自己寫 gap 的值相同),預設 `'0.5rem'`(`gap-2`,DS 內建的列都是)。
   * 列距不是 8 的列要傳,`rowPaddingEnd` 補的距離才會是「右內距 − 列距」、與內容的最小距離剛好 = 右內距:
   * 以 slot 零件組的頁面列表(`gap-3`)傳 `'0.75rem'`(row-suffix.spec.md「列的右端後綴與內容的最小距離」)。
   * 只在有 `rowPaddingEnd` 或 `hoverReveal` 時有作用。
   */
  rowColumnGap?: string
}

export const ItemSuffix = React.forwardRef<HTMLSpanElement, ItemSuffixProps>(
  ({ className, hoverReveal = false, hoverGroup = "menu-item", rowPaddingEnd, rowColumnGap, style, ...props }, forwardedRef) => {
    const localRef = React.useRef<HTMLSpanElement | null>(null)
    const setRef = useComposedRefs<HTMLSpanElement>(localRef, forwardedRef)
    // 列尾裡有 > 24px 的東西 → 有說明時對兩行字中間(useRowEndTall 上方說明);格內浮在字上的鈕不是列尾、不量
    const tall = useRowEndTall(localRef, !(hoverReveal && hoverGroup === "cell"))
    // 成組切換:滑過才出現的列尾(格內浮在字上的鈕除外)出現時標 data-row-end-shown(上方 observeRowEndShown)
    const revealsAsRowEnd = hoverReveal && hoverGroup !== "cell"
    useLayoutEffect(() => {
      const el = localRef.current
      return revealsAsRowEnd && el ? observeRowEndShown(el) : undefined
    }, [revealsAsRowEnd])
    return (
      <span
        ref={setRef}
        // 宿主認得出「這是一顆滑過才出現的後綴」(MenuItem 後綴容器只裝它時不再包一層;Sidebar 列鈕的預留跟它的出現條件走)
        data-hover-reveal={hoverReveal ? "" : undefined}
        // 滑過才出現的列尾裡有 > 24px 的東西(useRowEndTall):成組切換看它判「列尾不在第一行」(styles/base.css `line-end-swap`)
        data-row-end-tall={revealsAsRowEnd && tall ? "" : undefined}
        // 位置記號(量測閘認位置用,不帶樣式):列尾;名字後面 / 行尾的記號在 ItemContent
        data-item-slot="row-end"
        className={cn(
          // 一行高格子(styles/base.css `line-slot`);跟著前綴 / 有說明時錨線換成文字塊高
          "line-slot shrink-0 ml-auto gap-2",
          ROW_END_FOLLOW_PREFIX,
          tall && ROW_END_BLOCK_WHEN_DESCRIBED,
          hoverReveal && (hoverGroup === "cell" ? SUFFIX_HOVER_REVEAL_OVERLAY : [SUFFIX_HOVER_REVEAL_BASE, SUFFIX_HOVER_REVEAL_BY_GROUP[hoverGroup]]),
          className
        )}
        style={
          hoverReveal
            // 格內浮在字上:與內容只隔列的 gap,不吃 rowPaddingEnd(格不是列的右端)
            ? { ...hoverRevealSuffixStyle(hoverGroup === "cell" ? undefined : rowPaddingEnd, rowColumnGap), ...style }
            : rowPaddingEnd ? { ...rowEndSuffixStyle(rowPaddingEnd, rowColumnGap), ...style } : style
        }
        {...props}
      />
    )
  }
)
ItemSuffix.displayName = "ItemSuffix"
