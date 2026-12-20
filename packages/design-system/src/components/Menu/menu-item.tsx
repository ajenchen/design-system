/**
 * @internal — DS-internal 單元(per `packages/design-system/ds-canonical/rules/ui-development.md` Public vs Internal canonical;spec frontmatter `isInternal`)。
 * 不進 root barrel front-door;由 DropdownMenu / SelectMenu 等 menu 類 DS 元件 wrap 消費,end-user app 請用 wrapper 元件。
 */
// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import type { CategoricalHue } from '@/design-system/tokens/categorical-color'
import { Switch } from '@/design-system/components/Switch/switch'
import { Avatar, type AvatarData } from '@/design-system/components/Avatar/avatar'
// Row primitive 共用常數——統一從 item-layout pattern module 引入
import { ICON_SIZE, AVATAR_SIZE, blockAvatarSize, descriptionTextClass, ItemContent, ItemSuffix, LINE_END_TEXT_ATTR, type ItemSuffixProps, itemPrefixAlignVariants, prefixBlockAlign, ROW_TEXT_PADDING, type RowTextKind, rowEndSuffixStyle, useRowAvatarScope, useRowEndTall } from '@/design-system/patterns/element-anatomy/item-anatomy'

/**
 * MenuItem — 所有 menu 類元件的共用視覺佈局層
 *
 * SelectMenu、DropdownMenu、ContextMenu(經 DropdownMenu 的項目)等都消費這個元件。
 * 它只負責 layout（padding、gap、prefix alignment、typography），
 * 互動行為由各 menu 的 Radix primitive 外層控制。
 *
 * ── 結構 ──
 *   [checkbox?]  [startIcon? | avatar?]  [label [labelEndContent?] + description [descriptionLineEndContent?]]  [tag?]  [endContent? | 開關?]
 *
 * ── Prefix 對齊規則（24px 閾值）──
 *   prefix ≤ 24px  → h-[1lh]，對齊第一行 label
 *   prefix > 24px  → h-[calc(1lh+var(--item-gap-label-desc-scanning)+desc_1lh)](size-aware -scanning[-lg] 變體)，對齊文字區塊
 *   無 description → prefix 上限 24px
 *
 * ── 後綴的位置（row-suffix.spec.md「列後面的東西:三個位置」）──
 *   labelEndContent     → 名字後面，緊接名字（ItemContent 同名參數）
 *   tag                 → 第一行行尾，對第一行
 *   descriptionLineEndContent → 第二行行尾，對說明的第一行（ItemContent 同名參數；有它時 tag 也排進 ItemContent，兩個行尾的右緣對成一直線）
 *   endContent / 開關   → 列尾，跟 prefix 同一條線（同一個 cva、同一條公式）
 *   大頭像 + 說明的列同時有 tag 與 endContent / 開關 → 後者排在第一行行尾、tag 的右邊，這一列不放列尾（「一翻兩瞪眼:這樣東西放哪」第 1 題）
 *   例外：endContent 只裝一顆滑過才出現的 <ItemSuffix hoverReveal> → 它當列尾（跟頭像那條線），出現時行尾藏起（成組切換，row-suffix.spec.md「一條限制」）
 *
 * ── Size ──
 *   sm / md / lg — 單行高度對齊 field-height token
 */

const CHECKBOX_SIZE: Record<string, 'sm' | 'md' | 'lg'> = { sm: 'sm', md: 'md', lg: 'lg' }

// inert 傳法依 React 主版本(peer range >=18):React 18 視 inert 為 unknown attr——boolean true
// 會被丟棄(non-boolean attribute warning,attr 不落 DOM),必須傳空字串;React 19 起 inert 是
// 內建 boolean prop——空字串反觸發 runtime warning 且視為 false(a11y 靜默失效)。runtime 判定
// 一次,兩版皆真正落 inert attr(WM patch-package 吸收 2026-07-30;WM React 19 實證空字串失效)。
const INERT_SPREAD = (Number.parseInt(React.version, 10) >= 19 ? { inert: true } : { inert: '' }) as object

// 列的水平內距運算式 —— 與下方 cva 的 `px-[var(--item-px,var(--field-px))]` 是同一個(Tailwind 的 class 必須是字面值,
// 所以這裡另寫一次;兩處改一處要同改)。右端後綴讀它(rowEndSuffixStyle),與內容的最小距離 = 本列右內距。
const MENU_ITEM_PX = 'var(--item-px,var(--field-px))'

// ── Item variants ──
const menuItemVariants = cva(
  [
    // 水平內距 = `--item-px`(local pattern token,`--item-*` 家族,登記在 item-anatomy.spec.md)。
    // 預設取自 `--field-px`(12px):選單的選項與欄位裡的值本來就落在同一條 content gutter 上 ——
    // 實測欄位值在 trigger 左緣 +1px 邊框 +12px = 13px,選單列在 popover 左緣 +1px 邊框 +12px = 13px,
    // 而 popover 預設貼齊 trigger 左緣。收斂前這是兩個各自獨立的字面值(`--field-px` vs 裸 `px-3`),
    // 沒有任何東西綁著;建 `--field-px` 的 commit(7062c61d)只 migrate 了 field-wrapper / Textarea /
    // Select+Combobox 四處,Menu 是漏掉的(Chip 是明文排除,Menu 沒被提到)。
    // 為什麼不直接吃 `--field-px`:同一個面板可能同時有欄位控件與列(DataTable 欄位顯示面板:
    // 搜尋框 12px + 列 16px 並存),直接吃會導致調列就把欄位一起拉走。這顆獨立 named token
    // 的角色與 `--table-cell-px: var(--field-px)` 完全相同(同一個 commit 建的先例)。
    // 客製方式:在**清單容器**設一次(例如 List-as-region 設 `var(--layout-space-loose)`),
    // 禁止寫在單列的 className —— 那會落在外層 wrapper 與本層相加(2026-09-17:16+12=28px)。
    'flex items-start gap-2 px-[var(--item-px,var(--field-px))] w-full',
    'select-none', // 手指游標不在 base:只有點了會有反應的列才有(見主分支 `interactive`)
    // hover 底色瞬間切換,不做過渡(user 2026-09-10 拍板「第三題改成全部瞬間」;SSOT = tokens/motion/motion.spec.md「hover 回饋不做過渡」)
    // 鍵盤游標一律畫框、不上底色(focus-canonical 規則二,user 2026-09-09 拍板)。
    // 列撐滿容器、選項間無 gap → 內描邊(問題二「淨空 < 4px 往裡」)。本節點預設是 <div role="option"> 無 tabIndex,
    // 只有 consumer 給了真焦點(如 SelectMenu 全選列 tabIndex=0)這行才會 match;巢在 Radix / cmdk 內時游標由外層畫。
    // 2026-09-09 之前這裡是 `outline-none` + `focus-visible:bg-neutral-hover`(底色當游標,AI 推導自 cmdk 慣例,user 撤回)。
    'focus-visible:focus-ring-inset',
  ],
  {
    variants: {
      // 字級 + 上下留白 = item-anatomy.tsx `ROW_TEXT_PADDING[字的種類][列尺寸]`(快速找那一排就是 ROW_PADDING_BY_SIZE,側欄 / 樹狀同一份);
      // 改一處 → 全 row primitive 自動同步(消除前 SidebarMenuButton 獨立實作 risk)
      readingMode: { scanning: '', reading: '' },
      size: { sm: '', md: '', lg: '' },
    },
    compoundVariants: (['scanning', 'reading'] as const).flatMap((readingMode) =>
      (['sm', 'md', 'lg'] as const).map((size) => ({ readingMode, size, class: ROW_TEXT_PADDING[readingMode][size] })),
    ),
    defaultVariants: {
      readingMode: 'scanning',
      size: 'md',
    },
  }
)

// ── Prefix alignment container ──
// 消費 `itemPrefixAlignVariants`(SSOT from patterns/element-anatomy/item-anatomy.tsx)
// 原本 MenuItem 自管 cva 造成 drift 風險(block formula 改動需同步);改為共用 SSOT
// 讓公式只有一份,改 item-anatomy 一處 → MenuItem 自動同步。

// ── Component ──

export interface MenuItemProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, 'children'>,
    VariantProps<typeof menuItemVariants> {
  /** Label 文字 */
  children: React.ReactNode
  /** 次要說明文字，顯示在 label 下方 */
  description?: React.ReactNode
  /**
   * 說明那一行的字(item-anatomy.spec.md「兩種閱讀模式」):預設 `"scanning"` 快速找 —— 說明是辨認用的短資料(信箱、職稱、編號);
   * 說明是要讀完的句子時傳 `"reading"` 閱讀(字級、行高、上下留白、大頭像尺寸一起換)。
   */
  readingMode?: RowTextKind
  /** 左側 icon（LucideIcon），與 avatar / startContent 互斥 */
  startIcon?: LucideIcon
  /** startIcon 的 className 透傳(2026-07-08 WM 戰役:status 類彩色 icon 需求;disabled 色仍勝出) */
  startIconClassName?: string
  /** 左側頭像資料（AvatarData），元件內部渲染 Avatar。與 startIcon / startContent 互斥 */
  avatar?: AvatarData
  /**
   * 左側自訂內容（ReactNode），與 startIcon / avatar 互斥。與 `endContent` 對稱。
   *
   * **佔位與排列邏輯跟 startIcon 一模一樣**(2026-07-10 WM TypeIcon 彩色徽章需求):
   * 渲染在同一個 prefix 對齊容器(`itemPrefixAlignVariants` SSOT)內 —— gap / 對齊 /
   * shrink 全繼承,零平行 layout 邏輯,不可能與 startIcon 漂移。Consumer 唯一責任
   * 是節點尺寸對齊 `ICON_SIZE[size]`(sm/md=16px、lg=20px;如 `size-4` 徽章)。
   * 典型場景:類型徽章(彩底 + glyph)、status 圓點組合等 LucideIcon 表達不了的 leading 視覺。
   */
  startContent?: React.ReactNode
  /** 顯示 checkbox（多選模式由父層控制） */
  checkbox?: boolean
  /**
   * 前綴勾選框的類別色(12 色相之一;只在 `checkbox` 時生效,原樣交給 Checkbox 的 `color`)。只給「勾選框同時是顏色圖例」的清單用 ——
   * 浮層裡的行事曆來源清單(勾 = 顯示這個來源的事件;`../Calendar/calendar-parts.spec.md`「來源」);一般多選不染色(`../Checkbox/checkbox.spec.md`「類別色」)。
   * 命名:本元件 `checkbox` + Checkbox 的 `color`(同 `startIcon` + `ClassName` = `startIconClassName` 的部位前綴寫法)。
   */
  checkboxColor?: CategoricalHue
  /**
   * 列尾畫開關外觀的狀態指示(2026-11-27 H41;與 `checkbox` 擇一,值讀 `checked`)。
   * 純視覺:開關不接點擊、不可聚焦、不進無障礙樹 —— 外層那一列才是互動單位並宣告 checked(DropdownMenuCheckboxItem `indicator="switch"`)。
   * 何時用開關外觀、何時用勾選 → `../Checkbox/checkbox.spec.md`「與 Switch 的分界」的「選單裡」。
   */
  switchIndicator?: boolean
  /** Checkbox / 開關指示的選中狀態(開關指示沒有 indeterminate,當成未選) */
  checked?: boolean | 'indeterminate'
  /** 單選選中（bg-neutral-selected 背景高亮，持續選中狀態） */
  selected?: boolean
  /**
   * **名字後面**(row-suffix.spec.md「列後面的東西:三個位置」;名稱同 `ItemContent` 的 `labelEndContent`,props-naming.md「列後面的位置」):
   * 緊接在名字後面、同一行,名字太長時名字先截斷、它留著。放只有部分選項才有、補充這個名字的註記(「新」「外部」標籤、已驗證圖示)。
   * 名字設成可換行(`labelMaxLines="none"`)的選項不放這裡(它會排在名字那一塊的右邊),改放 `tag`。
   */
  labelEndContent?: React.ReactNode
  /**
   * **第一行行尾**(Tag / Badge / 狀態;使用者會上下比較、每一列同一個位置找的東西),靠右、對第一行。
   * 純文字(字串 / 數字)預設弱化色(`text-fg-muted`;停用的列照停用字色)、字級同這一列的說明(快速找 12、閱讀 14、大尺寸 14,沒有說明的列也照這張表);
   * 傳入元素時字級照說明那一級往下繼承,元素自帶字級 / 顏色時照它自己,圖示不改顏色(row-suffix.spec.md「列後面的東西:三個位置」)。
   */
  tag?: React.ReactNode
  /**
   * **第二行行尾**(要有 `description` 才畫;名稱同 `ItemContent` 的 `descriptionLineEndContent`):說明那一行的最右邊,對說明的第一行。
   * 第一行行尾塞不下時的備案(例:右上時間 = `tag`、右下未讀數 = 這裡)。有它時 `tag` 一起排進內容欄,兩個行尾的右緣對成一直線。
   */
  descriptionLineEndContent?: React.ReactNode
  /** 後綴自訂內容（ReactNode），用於 DropdownMenu 的 badge/endIcon/shortcut 等 */
  endContent?: React.ReactNode
  /** 停用 */
  disabled?: boolean
  /** 作為群組標題（不可選，font-medium，fg-muted） */
  header?: boolean
  /**
   * 訊息列(2026-09-08 user 拍板):選單裡不是選項的提示 —— 沒有結果 / 沒有選項 / 載入中。
   * 與 `header` 同族:非互動(`role="presentation"`、`pointer-events-none`)、次要色、**與選項完全相同的列幾何**
   * (item-anatomy.spec.md「Row header」),差別是字重一般(medium 是群組標題的辨識訊號)、內容水平置中,
   * 可帶前綴槽(`startContent`,例如列圖示尺寸的 CircularProgress)。owner:select-menu.spec.md「Empty state」與「Loading」。
   */
  message?: boolean
  /**
   * Label 最大行數(line-clamp 截斷,超過顯示 ellipsis)。
   *
   * - `undefined`(預設 prop 值未傳)→ 套用元件預設 `1`(單行截斷,符合選單快速掃視需求)
   * - 數字(1-6)→ 截斷到該行數;>6 超出 line-clamp utility 支援範圍 → 不截斷(同 'none',見 lineClampClass)
   * - `'none'` → **明確**不截斷,自然 wrap 任意行數
   *
   * 為什麼用 `'none'` 而不是 `undefined` 表達不截斷?React props 的 destructure default
   * 在 `undefined` 時會接管,所以 `<MenuItem labelMaxLines={undefined}>` 等同沒傳,
   * 會 fallback 到預設 `1`。要明確覆寫成「不截斷」,必須用一個非 undefined 的 sentinel。
   */
  labelMaxLines?: number | 'none'
  /**
   * Description 最大行數。
   *
   * - `undefined`(預設 prop 值未傳)→ 套用元件預設 `1`(跟 label 對稱,維持掃視節奏)
   * - 數字(1-6)→ 截斷到該行數;>6 超出 line-clamp utility 支援範圍 → 不截斷(同 'none',見 lineClampClass)
   * - `'none'` → 明確不截斷
   *
   * 為什麼預設 1?Menu 的設計目的是「快速掃視多個選項挑一個」,垂直空間是
   * 寶貴的——一個過高的 item 會破壞 row rhythm,讓使用者眼睛重新校準。description
   * 跟 label 對稱地截到 1 行,確保所有 item 高度一致(無 desc / 有 desc 兩種高度)。
   * Consumer 若有合理理由要 2 行 description,可顯式 override。
   */
  descMaxLines?: number | 'none'
}

/** 把 maxLines 轉成 line-clamp class;'none' / 0 → 空字串 */
function lineClampClass(maxLines: number | 'none'): string {
  if (maxLines === 'none' || !maxLines) return ''
  if (maxLines === 1) return 'line-clamp-1'
  if (maxLines === 2) return 'line-clamp-2'
  if (maxLines === 3) return 'line-clamp-3'
  if (maxLines === 4) return 'line-clamp-4'
  if (maxLines === 5) return 'line-clamp-5'
  if (maxLines === 6) return 'line-clamp-6'
  return ''
}

/**
 * @internal 這個位置有沒有東西要畫:`null` / `undefined` / `false` 都算沒有(`badge={n > 0 && <Badge/>}` 這種常見寫法傳進來的是 false)。
 * 選單項「要不要組這個位置、要不要包容器」只用這一個判準(MenuItem 自己與 DropdownMenu 組第一行行尾;0.1.0-beta.168 BL-370 規格核對必修 2)。
 */
export function hasSlotContent(node: React.ReactNode): boolean {
  return node != null && node !== false
}

// code-quality-allow: long-function — foundational composite main body — 拆 sub-fn 會複雜化 local state / ref / context binding
const MenuItem = React.forwardRef<HTMLDivElement, MenuItemProps>(
  (
    {
      children,
      description,
      startIcon: StartIcon,
      startIconClassName,
      avatar,
      startContent,
      checkbox,
      checkboxColor,
      switchIndicator,
      checked,
      selected,
      labelEndContent,
      tag,
      descriptionLineEndContent,
      endContent,
      disabled,
      header,
      message,
      readingMode = 'scanning',
      size,
      labelMaxLines = 1,
      descMaxLines = 1,
      className,
      ...props
    },
    ref
  ) => {
    const sizeKey = size ?? 'md'
    const labelClampClass = lineClampClass(labelMaxLines)
    const descClampClass = lineClampClass(descMaxLines)
    const iconPx = ICON_SIZE[sizeKey]

    // ── 決定 avatar 容器尺寸 + 對齊模式(item-anatomy.spec.md「Avatar 尺寸選擇」)──
    // 同一份選單只用一種頭像:這一列或同一份選單裡任一列「頭像 + 說明」→ 大頭像(依 `readingMode` 查那張表:快速找 32/32/40、閱讀 36/40/44);
    // 整份選單都沒有說明 → 小頭像(20/24/24)。對齊:有說明對齊文字塊,沒有說明對齊第一行。
    const bigAvatar = useRowAvatarScope(!!avatar, !!description)
    const avatarPx = avatar
      ? (bigAvatar ? blockAvatarSize(readingMode, sizeKey) : AVATAR_SIZE.inline[sizeKey])
      : 0
    const isBlockAlign = avatarPx > 24 && !!description
    // 大頭像卻沒有說明:列至少跟頭像一樣高(fieldRowPaddingY 的 --item-row-min-h;小列 / 大列會比欄位高多 4,一般列剛好等高)。
    // 每一列都設(沒有就 0),不從外層繼承。
    const rowMinH = bigAvatar && !description ? avatarPx : 0

    const prefixAlign = isBlockAlign
      ? prefixBlockAlign(readingMode, sizeKey)
      : 'inline'

    const hasPrefix = !!StartIcon || !!avatar || !!startContent || checkbox
    const hasEndOps = !!endContent || !!switchIndicator

    // 名字後面 / 第二行行尾(BL-370;row-suffix.spec.md「列後面的東西:三個位置」):交給 ItemContent 的同名參數排。
    // 有第二行行尾時,第一行行尾(`tag`,以及第 1 題排在它右邊的操作)也進 ItemContent —— 兩個行尾才在同一欄、右緣對成一直線;
    // 沒有第二行行尾的列 DOM 與修前相同(`tag` 照舊住下面的後綴容器)。停用時這些位置跟後綴容器一樣吃 opacity-disabled,
    // 字色也照停用(M24 停用 > 弱化:ItemContent 行尾格自帶的弱化色在停用的列讓位,跟後綴容器裡的 `tag` 繼承列的停用字色一致)。
    const dim = (node: React.ReactNode) =>
      disabled && hasSlotContent(node) ? <span className="inline-flex items-center gap-2 opacity-disabled text-fg-disabled">{node}</span> : node
    const lineEndsInContent = !!description && hasSlotContent(descriptionLineEndContent)
    // 第一行行尾的純文字(row-suffix.spec.md「行尾的純文字」那一條;0.1.0-beta.168 BL-754):字級 = 這一列說明的字級、字串 / 數字套弱化色;
    // 掛在裝字的那一層(元素包 contents、不成盒),所以元素自帶的字級 / 顏色照它自己、圖示不變色。排進 ItemContent 的那一條由 ItemContent 自己包(同一份 descriptionTextClass)
    const lineEndTextClass = descriptionTextClass(readingMode, sizeKey === 'lg' ? 'lg' : 'md')
    const lineEndText = (node: React.ReactNode): React.ReactNode => {
      if (!hasSlotContent(node)) return node
      // 合成的行尾(DropdownMenuItem 把 `tag` 與 `badge` 合成 `<>{tag}{badge}</>`)逐一判:字串 / 數字那一段一樣是純文字、一樣弱化,
      // 元素那一段照它自己 —— 不因外面包了一層 fragment 就整段當成元素(0.1.0-beta.168 row 包核對必修 ①)
      if (React.isValidElement<{ children?: React.ReactNode }>(node) && node.type === React.Fragment) {
        return React.Children.toArray(node.props.children).map((part, index) => <React.Fragment key={index}>{lineEndText(part)}</React.Fragment>)
      }
      const plain = typeof node === 'string' || typeof node === 'number'
      // 停用的列不套弱化色:照列的停用字色(M24 停用 > 弱化;修前 `tag` 繼承列根的 text-fg-disabled,停用那一態不因本條改變)
      return <span {...{ [LINE_END_TEXT_ATTR]: '' }} className={cn(plain ? !disabled && 'text-fg-muted' : 'contents', lineEndTextClass)}>{node}</span>
    }

    // 列尾盒裡有 > 24px 的東西(欄位高的下拉等)+ 說明 → 列尾也對兩行字中間,不論前綴(row-suffix.spec.md「列尾對哪裡」;BL-449)
    const rowEndRef = React.useRef<HTMLDivElement | null>(null)
    const rowEndTall = useRowEndTall(rowEndRef, !!description && hasEndOps && !(lineEndsInContent && isBlockAlign))
    const blockRowEnd = isBlockAlign || (rowEndTall && !!description)
    // 整列的操作 / 控制(快捷鍵、箭頭、值、開關…)。放哪照 row-suffix.spec.md「一翻兩瞪眼:這樣東西放哪」:
    // 大前綴或大列尾 + 說明的列又有 `tag`(第一行行尾)→ 列尾會和它不同高 → 排在第一行行尾、`tag` 的右邊(第 1 題);其餘 → 列尾(第 2 題)。
    // 有第二行行尾時右邊一定看得到第 3 題的東西 → 大前綴的列不放列尾、操作排第一行行尾(第 1 題),不論有沒有 `tag`;
    // 這時「要不要列尾」只看前綴、不量列尾 —— 量列尾要先畫出列尾盒,盒畫不畫又取決於量到的結果,會來回跳。
    // 小前綴的列放了比 24 高的列尾又放行尾,是「一條限制」那張表的誤用(比 24 高的控件 + 要比較的東西 → 這一列不放行尾),不另排。
    // endContent 只裝一顆滑過才出現的後綴(`<ItemSuffix hoverReveal>`;停用的列照舊包容器,吃容器的 opacity-disabled)
    const revealSuffix = !switchIndicator && !disabled && React.isValidElement<ItemSuffixProps>(endContent)
      && endContent.type === ItemSuffix && endContent.props.hoverReveal === true && endContent.props.hoverGroup !== 'cell'
      ? endContent : null
    // 列尾只有一顆滑過才出現的後綴、這一列又有行尾(`tag` / 第二行行尾)→ 行尾都進 ItemContent、那顆後綴直接當列尾(第 2 題),不包後綴容器:
    // 包著的話它收起(寬 0)時容器的補距與 gap 仍佔位(row-suffix.spec.md「滑過才出現的列尾後綴:沒出現不佔位」;BL-370 B-7)。
    // 大頭像 + 說明的列:它出現時行尾藏起(成組切換,「一條限制」倒數第二列;ItemContent 的 line-end-swap 看前綴自己判,這裡不另判);
    // 小前綴的列:列尾在第一行、和行尾並存(同表第一列)。只看有沒有行尾、不量列尾,理由同下一段。
    const lineEndsBesideReveal = !!revealSuffix && (hasSlotContent(tag) || lineEndsInContent)
    const lineEndsInItemContent = lineEndsInContent || lineEndsBesideReveal
    const hasRowEnd = lineEndsBesideReveal || (lineEndsInContent ? hasEndOps && !isBlockAlign : hasEndOps && !(blockRowEnd && !!tag))

    // 列尾只有一顆滑過才出現的後綴(見下方後綴容器處的說明)
    const hoverRevealEnd = lineEndsBesideReveal || (hasRowEnd && !tag) ? revealSuffix : null

    // ── Message variant(沒有結果 / 沒有選項 / 載入中)──
    if (message) {
      return (
        <div
          ref={ref}
          className={cn(
            menuItemVariants({ size }),
            'items-center justify-center text-fg-muted cursor-default pointer-events-none',
            className,
          )}
          role="presentation"
          {...props}
        >
          {startContent && (
            <span className="shrink-0 flex items-center" style={{ width: iconPx, height: iconPx }}>{startContent}</span>
          )}
          {StartIcon && <StartIcon size={iconPx} className={cn('shrink-0', startIconClassName)} aria-hidden />}
          <span className="min-w-0 truncate">{children}</span>
        </div>
      )
    }

    // ── Header variant ──
    if (header) {
      return (
        <div
          ref={ref}
          className={cn(
            menuItemVariants({ size }),
            'font-medium text-fg-muted cursor-default pointer-events-none',
            className,
          )}
          role="presentation"
          {...props}
        >
          {children}
        </div>
      )
    }

    // ── ARIA 單一 owner gate(2026-07-05)──
    // consumer(DropdownMenu 各 item / SelectMenu option row)把 MenuItem 巢狀在 Radix / cmdk
    // 互動節點內時傳 role="presentation":外層 primitive 是唯一 ARIA owner(aria-checked /
    // aria-disabled 由外層宣告)。presentation 節點不得掛 ARIA state(axe aria-prohibited-attr
    // + 內外雙重宣告)→ 同步抑制 role="option" 與 aria-selected / aria-disabled 預設;
    // data-selected / data-disabled 保留(純樣式 hook,非 ARIA)。正規 listbox option 用法
    //(不傳 role)與 select-all row(role="checkbox")不受影響。
    const isPresentation = props.role === 'presentation'
    // 點了會不會有反應(2026-10-27,稽核 M040;user D17「如果row不能被點擊就不會有hover底色吧？」、FileItem 2026-09-25 同一條已改):
    // 自己是選項(role=option)或傳了 onClick → 有手指游標與滑過底色;role="presentation" 又沒有 onClick → 不是被巢在選單裡,
    // 就是 Avatar / Separator / item-anatomy 展示頁的靜態預覽 —— 前者的滑過與游標由外層畫(DropdownMenu / CommandItem 都把本節點
    // 的底色蓋成透明;cmdk 的選項游標原本就由這裡給,`[[cmdk-item]_&]` 保留),後者點了沒反應就不該變色、不該出手指。
    const interactive = !isPresentation || !!props.onClick

    // 開關外觀的狀態指示(2026-11-27 H41):純視覺,理由同下方 prefix 的 checkbox —— checked 由外層 row 單一 owner
    // 宣告(Radix menuitemcheckbox),Radix Switch 渲染的是可聚焦的 <button role="switch">,巢狀在互動 row 內 = axe nested-interactive;
    // aria-hidden 移出無障礙樹 + inert 移出焦點順序(item-anatomy.spec.md「互動 control 在 suffix」的 Switch 實作細節)。
    // 停用不傳給 Switch:它所在的後綴容器 / 行尾已經 opacity-disabled,再傳 = 透明度疊兩次;一次就等於單獨一顆停用的開關(Switch 停用也是 opacity-disabled)。
    const switchNode = (
      <Switch
        size={sizeKey}
        checked={checked === true}
        tabIndex={-1}
        aria-hidden
        {...INERT_SPREAD}
        className="pointer-events-none"
      />
    )

    return (
      <div
        ref={ref}
        role={isPresentation ? 'presentation' : 'option'}
        aria-selected={isPresentation ? undefined : selected || (checked === true) || undefined}
        aria-disabled={isPresentation ? undefined : disabled || undefined}
        data-selected={selected ? '' : undefined}
        data-disabled={disabled ? '' : undefined}
        className={cn(
          menuItemVariants({ readingMode, size }),
          !disabled && (interactive ? 'cursor-pointer' : '[[cmdk-item]_&]:cursor-pointer'),
          !disabled && !selected && interactive && 'hover:bg-neutral-hover',
          // 選中列滑鼠 hover 釘住不變(上行條件互斥;SSOT = item-anatomy「選中 × 互動疊加」)。
          // 鍵盤游標**不**改底色:游標一律是框(cva base 的 focus-visible:focus-ring-inset;巢在 cmdk / Radix 內時
          // 由外層 CommandItem / DropdownMenu 依反白來歷 useCursorMover 畫在游標列上),選中 × 游標 = 框疊在選中底色上。
          // 歷史:2026-08-11 曾加 `focus-visible:bg-neutral-selected-focus`(深一階),因本節點非可聚焦從未生效,
          // 2026-09-06 移除;2026-09-09「底色當游標」整類撤回(focus-canonical 來源總帳)。
          !disabled && selected && 'bg-neutral-selected',
          // disabled 用 cursor-not-allowed(對齊 Button + Material/Polaris/Atlassian);
          // pointer-events-none 會讓 cursor 失效,改用 aria-disabled + onClick guard
          disabled && 'text-fg-disabled cursor-not-allowed',
          className,
        )}
        // 2026-07-04 robustness:先 spread 其餘 props、後放 guarded handlers — 消除
        // 「handler 置前 + 後方 runtime filter 同名 key」對屬性順序的隱性依賴,行為不變
        {...Object.fromEntries(Object.entries(props).filter(([k]) => k !== 'onClick' && k !== 'onKeyDown'))}
        style={{ '--item-row-min-h': `${rowMinH}px`, ...props.style } as React.CSSProperties}
        onClick={disabled ? undefined : props.onClick}
        onKeyDown={disabled ? undefined : props.onKeyDown}
      >
        {/* Prefix 對齊容器 */}
        {hasPrefix && (
          // data-prefix-align:同一列的列尾(下方後綴容器、或直接當列尾的 `<ItemSuffix hoverReveal>`)跟前綴對同一條線
          <div data-prefix-align={isBlockAlign ? 'block' : undefined} className={cn(itemPrefixAlignVariants({ align: prefixAlign }))}>
            {checkbox && (
              // 2026-07-14 a11y(axe nested-interactive):此 checkbox 是純視覺 indicator —— checked
              // ARIA state 由外層 row 單一 owner 宣告(Radix menuitemcheckbox / cmdk option /
              // select-all row role="checkbox",見上方「ARIA 單一 owner gate」)。Radix Checkbox 渲
              // focusable <button role="checkbox">,巢狀在互動 row 內 = axe nested-interactive
              // violation;tabIndex=-1 不夠(axe-core no-focusable-content 對 tabindex<0 仍回
              // violation,僅 messageKey 換 notHidden)。aria-hidden 移出 AT tree(消 SR 內外雙重
              // checkbox 宣告)+ inert 移除 focusability(axe focusDisabled 認 inert → clean pass)。
              // inert:React 18/19 傳法不同(18 要空字串、19 要 boolean)→ 消費 module scope
              // INERT_SPREAD 的 runtime 版本判定,見該處註解。
              <Checkbox
                size={CHECKBOX_SIZE[sizeKey]}
                checked={checked === true ? true : checked === 'indeterminate' ? 'indeterminate' : false}
                color={checkboxColor}
                disabled={disabled}
                tabIndex={-1}
                aria-hidden
                {...INERT_SPREAD}
                className="pointer-events-none"
              />
            )}
            {StartIcon && (
              <StartIcon
                data-prefix-type="icon"
                size={iconPx}
                className={cn('shrink-0', startIconClassName, disabled && 'text-fg-disabled')}
                aria-hidden
              />
            )}
            {avatar && (
              <Avatar
                data-prefix-type="avatar"
                src={avatar.src}
                alt={avatar.alt}
                color={avatar.color}
                hoverCard={avatar.hoverCard}
                size={avatarPx}
              />
            )}
            {startContent && (
              // 自訂 leading 節點:同容器 = 佔位/排列與 startIcon 一模一樣(見 props JSDoc)。
              // disabled 用 opacity-disabled(對齊本元件 suffix slot 對自訂 ReactNode 的同款處理)。
              <span
                data-prefix-type="content"
                className={cn('flex shrink-0 items-center', disabled && 'opacity-disabled')}
              >
                {startContent}
              </span>
            )}
          </div>
        )}

        {/* Content — 消費 ItemContent primitive(SSOT)。字的種類照 `readingMode`(預設快速找:sm/md 說明 caption,lg 說明 body)。
            labelClampClass / descClampClass 透過 className escape hatch 傳入(MenuItem 特化 labelMaxLines / descMaxLines 語意)。 */}
        <ItemContent
          label={children}
          description={description}
          mode={readingMode}
          size={sizeKey === 'lg' ? 'lg' : 'md'}
          descriptionTone={disabled ? 'disabled' : 'secondary'}
          labelTruncate={false}
          labelClassName={cn(labelClampClass || 'break-words', disabled && 'text-fg-disabled')}
          descriptionClassName={cn(descClampClass || 'break-words')}
          labelEndContent={dim(labelEndContent)}
          labelLineEndContent={lineEndsInItemContent ? dim(hasRowEnd ? tag : hasSlotContent(tag) || hasEndOps ? <>{tag}{endContent}{switchIndicator && switchNode}</> : undefined) : undefined}
          descriptionLineEndContent={lineEndsInContent ? dim(descriptionLineEndContent) : undefined}
          // 行尾是這一列最右端的東西(後面沒有常駐的列尾)→ 與字的最小距離 = 本列右內距(同列尾;row-suffix.spec.md「列的右端後綴與內容的最小距離」)
          rowPaddingEnd={lineEndsInItemContent && (!hasRowEnd || hoverRevealEnd) ? MENU_ITEM_PX : undefined}
        />

        {hoverRevealEnd ? (
          // 列尾只有一顆滑過才出現的後綴(`<ItemSuffix hoverReveal>`,例 AgentPanel 對話列的改名 / 刪除;成組切換的列也是)→ 它直接當本列的右端後綴,不再包下面那層容器:
          // 那層有自己的補距、又吃列的 gap,包著的話後綴收起(寬 0)時那段仍佔位,字提早截斷(BL-221;row-suffix.spec.md「滑過才出現的列尾後綴:沒出現不佔位」)。
          // 與內容的最小距離改由它自己的 rowPaddingEnd 給(同一個運算式 MENU_ITEM_PX),只在出現時才佔。
          React.cloneElement(hoverRevealEnd, { rowPaddingEnd: hoverRevealEnd.props.rowPaddingEnd ?? MENU_ITEM_PX })
        ) : (lineEndsInContent ? hasRowEnd : (tag || endContent || switchIndicator)) && (
          // @row-slot-handcraft-allow: MenuItem 自身即 row primitive（item-anatomy Family 1 owner），此 tag/endContent 容器是 MenuItem 自有 suffix slot 實作，非外部 consumer hand-craft → 不再 wrap ItemSuffix
          // 這是列的右端後綴:與內容的最小距離 = 本列的右內距(2026-11-29 user;row-suffix.spec.md「列的右端後綴與內容的最小距離」)。
          // 傳的是 cva 寫內距的同一個運算式(MENU_ITEM_PX),容器換 `--item-px`(Command `gutter="surface"` 等)時一起動;
          // 後綴之間仍是下面的 gap-2,子選單指示那組的 gap-1 住在 DropdownMenuSubTrigger 的 endContent 裡、不受影響。
          // 位置(row-suffix.spec.md「列後面的東西:三個位置」):`tag` = 第一行行尾;`endContent` / 開關 = 整列的操作或控制。
          // hasRowEnd(上方)= 這一盒是列尾:對齊盒 = 前綴的對齊盒(同一個 cva、同一條公式:大頭像或列尾裡有 > 24px 的東西 + 說明時對兩行字中間,其餘一行高)。
          // 否則這一盒是第一行行尾(一行高):只有 `tag`,或大頭像 + 說明的列 `tag` 與操作同在 —— 操作排在 `tag` 右邊,
          // 行尾與列尾不以不同基準同時出現(同段「一條限制」)。
          <div
            ref={rowEndRef}
            data-item-slot={hasRowEnd ? 'row-end' : 'label-line-end'}
            className={cn(
              itemPrefixAlignVariants({ align: hasRowEnd && blockRowEnd ? prefixBlockAlign(readingMode, sizeKey) : 'inline' }),
              'ml-auto',
              disabled && 'opacity-disabled',
            )}
            style={rowEndSuffixStyle(MENU_ITEM_PX)}
          >
            {!lineEndsInContent && lineEndText(tag)}
            {endContent}
            {switchIndicator && switchNode}
          </div>
        )}
      </div>
    )
  }
)
MenuItem.displayName = 'MenuItem'

// ── Group ──
// MenuGroup — Menu-like group primitive(跨元件設計語言統一,SSOT 見
// `patterns/element-anatomy/item-anatomy.spec.md`「Group auto-separation」)
//
// 設計語言:每個 group 上下 8px + 相鄰 group 間 border-divider + 視覺 gap 16px
//
// 本元件用 Pattern A:`py-2 [&+&]:border-t [&+&]:border-divider`
// (適用外層容器無 py-2 的情境,例 Command.List——Group 自帶邊界 padding)
//
// **視覺必須跟 DropdownMenuGroup 等價**(見 dropdown-menu.tsx Pattern B 對照)。
// 改動前先讀 item-anatomy.spec.md「Group auto-separation」確認視覺不漂移。

export interface MenuGroupProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
}

const MenuGroup = React.forwardRef<HTMLDivElement, MenuGroupProps>(
  ({ children, className, ...props }, ref) => (
    <div
      ref={ref}
      role="group"
      className={cn('py-2 [&+&]:border-t [&+&]:border-divider', className)}
      {...props}
    >
      {children}
    </div>
  )
)
MenuGroup.displayName = 'MenuGroup'

// ── Footer ──

export interface MenuFooterProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
}

const MenuFooter = React.forwardRef<HTMLDivElement, MenuFooterProps>(
  ({ children, className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn('py-2 border-t border-divider', className)}
      {...props}
    >
      {children}
    </div>
  )
)
MenuFooter.displayName = 'MenuFooter'

// Story auto-compile metadata — Phase 1+2 migration
export const menuItemMeta = {
  component: 'MenuItem',
  family: 1,
  variants: {},
  sizes: {
    sm: {},
    md: {},
    lg: {},
  },
  defaultSize: 'md',
  states: ['default', 'hover', 'selected', 'focus-visible', 'disabled'],
  tokens: {
    bg: ['bg-neutral-hover', 'bg-neutral-selected'],
    fg: ['text-fg-muted', 'text-fg-disabled'],
  },
} as const

export { MenuItem, MenuGroup, MenuFooter, menuItemVariants }
