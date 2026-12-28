import * as React from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { IconAvatar } from '@/design-system/components/Avatar/avatar'
import { useRowSize } from '@/design-system/patterns/element-anatomy/item-anatomy'

/**
 * Empty — 空狀態視覺元件
 *
 * 居中垂直堆疊:icon(Avatar) → title → description → action。
 * description 必填；icon / title / action 可選。
 *
 * 間距固定,不隨 density 變（Empty 是展示性元件,不是工作區域元件）:
 *   icon → text = mb-4（16px）
 *   desc → action = mt-6（24px）
 *   title → desc = `var(--item-gap-label-desc-reading-lg)`（reading-lg tier token,item-anatomy SSOT;bare `--item-gap-label-desc` 已 retire）
 *
 * description 字級隨 RowSizeContext 變（sm/md → text-body 14px,lg → text-body-lg 16px）。
 *
 * 上下的位置由 DS 擺,消費端不寫上下內距 / 外距 / 高度 / 置中(empty.spec.md「垂直定位」;BL-357)。
 *   判準(2026-12-12):先看容器高度 —— 高度跟著內容(表格、height="hug" 的對話框、區塊卡片)→ 有框,上下各 `--layout-space-bottom`;
 *   高度固定或撐滿 → 上下兩邊都是畫出來的邊(框線、分隔線、標頭 / 底部列;視窗邊緣不算)才置中,否則靠上(上下各 2 × bottom)。
 *   寫法(放哪只寫在規格那一張表):靠上 → `placement="page"`;有框(區塊卡片、高度固定或撐滿的有框區域)→ `placement="framed"`;
 *   由容器擺的(DataTable `emptyState`、DialogBody / SheetBody / AppShell 主內容區與右側面板主體只放一個 Empty)→ 不傳。
 *   寫入當下由 check_pattern_invariants.sh C.8 擋手寫的上下 class(DS 與產品同一支)。
 */

/**
 * Empty 上下怎麼擺(empty.spec.md「垂直定位」那一張表的「寫法」欄)。值只住這裡:
 * - `page`:無框、靠上(那一塊有一邊是別的內容、視窗邊緣,或沒有邊)→ 上下各 2 × `--layout-space-bottom`(整頁 404 / 403 同,「整頁狀態」第 4 點)
 * - `framed`:有框(框已說明範圍,一份結論留白)。上下各一段可伸縮的留白(前後兩個偽元素,`flex: 1 1 var(--layout-space-bottom)`):
 *   以 bottom 為基準,那一塊多出來的高等量加到上下、不夠時等量縮 ——
 *   高度跟著內容的區塊卡片沒有多出來的高 → 上下各 bottom;高度固定或撐滿的區域 → 撐滿、內容在正中(比「內容 + 2 × bottom」矮時上下等量縮、仍在正中,
 *   不因留白溢出;比內容矮時從頂開始、整區捲動)。2026-12-12 同日更正:第一版用上下內距給 bottom,撐滿的區域變矮時不再置中
 *   (AgentPanel 新對話 1280×300 上 48、下 5;empty.spec.md「垂直定位」來由)。
 *   `flex-1 min-h-0` 給上下排的容器(`flex flex-col`,撐滿時高 = 剩下的高、不被留白撐大);`only:h-full` 給只放這一個 Empty 的定高區塊。
 *   直接放在 ScrollArea 的內容層時留白基準 0:那一層(`fillY` 是單格 grid、至少撐滿可視高)的高由內容算,基準會被算進內容高、讓矮的捲動區提早捲動;
 *   那一層本來就至少等於可視高,上下留白由它等量長出來,結果同上。
 */
export type EmptyPlacement = 'page' | 'framed'
const PLACEMENT_CLASS: Record<EmptyPlacement, string> = {
  page: 'py-[calc(var(--layout-space-bottom)*2)]',
  framed: "flex-1 min-h-0 only:h-full before:content-[''] after:content-[''] before:flex-[1_1_var(--layout-space-bottom)] after:flex-[1_1_var(--layout-space-bottom)] [[data-radix-scroll-area-viewport]>*>&]:before:basis-0 [[data-radix-scroll-area-viewport]>*>&]:after:basis-0",
}

export interface EmptyProps extends React.HTMLAttributes<HTMLDivElement> {
  /** LucideIcon → 自動包 Avatar 48px neutral;ReactElement → 原樣渲染 */
  icon?: LucideIcon | React.ReactElement
  /** 標題(可選,font-medium,適用於首次引導) */
  title?: string
  /**
   * 標題那一格的標籤(預設 `span`,沒有 heading 語意)。需要 heading 時傳 `h1`–`h6`:外觀不變、只換標籤,
   * 例如整頁 404 / 403 的 `h1`、頁面區段的 `h2`(empty.spec.md「A11y 預設」Title slot heading level)。
   * 不在外層另包 heading —— 外層一包,上下間距與標題 → 說明的距離就得手寫。命名同 Calendar `titleAs`。
   */
  titleAs?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'
  /**
   * 上下怎麼擺(empty.spec.md「垂直定位」那一張表;值見 `EmptyPlacement`):無框靠上 → `page`;有框(區塊卡片、高度固定或撐滿的有框區域)→ `framed`。
   * 不傳 = 容器擺:DataTable `emptyState`、DialogBody / SheetBody / AppShell 主內容區與右側面板主體只放一個 Empty 時由它們擺(上下 / 置中都不用寫);
   * FileUpload 拖放區這類元件內建的 Empty 也不傳。
   */
  placement?: EmptyPlacement
  /** 必填的情境說明；不得用空字串代替載入中或其他狀態。多半是一句字;要包一層(例:讓讀屏念出來的播報區)時傳元素。 */
  description: React.ReactNode
  /** 行動按鈕(可選) */
  action?: React.ReactNode
  /**
   * Disabled context(2026-06-03 加 — FileUpload disabled 等情境消費):title / description 轉
   * `text-fg-disabled`(語意 disabled token,非 opacity)。icon glyph 也 → fg-disabled(icon 是文字一環);icon-circle bg 維持 muted。
   * 預設 false:停用是外層容器(例 FileUpload disabled)傳進來的情境狀態,Empty 自己沒有理由預設停用。【AI 推導 2026-11-16:原註解只寫了相容,這句是讀用法推出來的】
   */
  disabled?: boolean
}

const Empty = React.forwardRef<HTMLDivElement, EmptyProps>(
  ({ icon, title, titleAs, description, action, placement, disabled = false, className, ...props }, ref) => {
    // 標題那一格的標籤:不傳 = span(沒有 heading 語意);傳 h1–h6 只換標籤、外觀不變
    const TitleTag: React.ElementType = titleAs ?? 'span'
    // 字體 tier:讀 RowSizeContext(menu 內自動對齊 menu items 的字體）
    // 沒有 context(standalone）→ fallback 'md' → text-body (14px)
    const rowSize = useRowSize('md')
    const descFont = rowSize === 'lg' ? 'text-body-lg' : 'text-body'

    // Icon rendering: ReactElement → as-is;LucideIcon(component,包括 forwardRef 物件)→ 包 Avatar
    // 注意:Lucide v0.577+ icons 是 forwardRef 物件(`typeof === 'object'`),不是 function。
    // 必用 React.isValidElement 判斷 element vs component(typeof 會把 forwardRef 物件誤歸 object)。
    let iconElement: React.ReactNode = null
    if (icon) {
      if (React.isValidElement(icon)) {
        // disabled:自訂 element 同樣變淡(2026-07-07 補漏 — docblock/spec 無條件宣稱「icon glyph →
        // fg-disabled」但原僅 LucideIcon 分支生效)。`contents` wrapper 不進 layout,[&_svg] token swap
        // 只染 svg 系自訂 icon;非 svg(img 照片)不強制染色。
        iconElement = disabled ? <span className="contents [&_svg]:!text-fg-disabled">{icon}</span> : icon
      } else {
        const Icon = icon as LucideIcon
        // disabled:glyph → fg-disabled([&_svg]:!… 蓋過 Avatar 內聯 color;circle bg 維持 muted)。icon 是文字一環,隨 disabled 變淡。
        iconElement = <IconAvatar icon={Icon} size={48} color="neutral" className={disabled ? '[&_svg]:!text-fg-disabled' : undefined} />
      }
    }

    return (
      <div
        ref={ref}
        // data-empty:會給上下內距的容器(DialogBody / SheetBody)認得「主體只放一個 Empty」→ 在可視區正中(layoutSpace.css;empty.spec.md「垂直定位」)
        data-empty=""
        // data-empty-placement:主體認得「最後一塊是靠上的 Empty、上面還有別的內容」→ 下面那一段只由 Empty 給,主體的底內距歸 0
        // (layoutSpace.css「靠上的狀態」;empty.spec.md「垂直定位」「每一列怎麼做到」)。沒傳 placement 就不帶這個屬性
        data-empty-placement={placement}
        className={cn('flex flex-col items-center text-center', placement && PLACEMENT_CLASS[placement], className)}
        {...props}
      >
        {iconElement && (
          <div className="mb-4">{iconElement}</div>
        )}
        {title && (
          <TitleTag className={cn('text-body-lg font-medium wrap-anywhere', disabled ? 'text-fg-disabled' : 'text-foreground')}>
            {title}
          </TitleTag>
        )}
        {description && (
          <span
            className={cn(
              // 沒有空白的長字在字中斷行。用 anywhere 不用 break-word:外層常是跟著內容寬的置中盒,最小寬要跟著縮,才不會被長字撐開(標題同)
              'wrap-anywhere',
              // 字體跟 RowSizeContext 對齊:sm/md = text-body (14px),lg = text-body-lg (16px)
              // 在 menu 內自動對齊 menu items;standalone 時 fallback text-body
              descFont,
              disabled ? 'text-fg-disabled' : (title || action) ? 'text-fg-secondary' : 'text-fg-muted',
              // Empty title 永遠 body-lg(16)→ 用 reading-lg token(label tier 決定)
              title && 'mt-[var(--item-gap-label-desc-reading-lg)]',
            )}
          >
            {description}
          </span>
        )}
        {action && (
          <div className="mt-6">{action}</div>
        )}
      </div>
    )
  },
)
Empty.displayName = 'Empty'

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const emptyMeta = {
  component: 'Empty',
  family: null, // non-family composite / overlay / layout
  variants: {

  },
  sizes: {

  },
  states: ['default', 'disabled'],
  tokens: {
    bg: [],
    fg: ['text-fg-muted', 'text-fg-secondary', 'text-foreground', 'text-fg-disabled'],
    ring: [],
  },
} as const

export { Empty }
