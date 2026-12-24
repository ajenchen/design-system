import * as React from 'react'
import { cn } from '@/lib/utils'
import { flattenChildren } from '@/design-system/lib/flatten-children'
import { EMPTY_DISPLAY } from '@/design-system/components/Field/field-wrapper' // @empty-display-allow: DescriptionList 不是 Field 家族,不在 useFieldEmptyDisplay 的「可編輯表格格子 → 空白」分流裡,一律畫 DS 的空值符號;經那支 hook 取的話,放進可編輯格子開出來的浮層(人員格 → 名片 → ProfileCard)會因 context 穿過 Portal 而畫成空白(2026-11-27 新增,s3spec 規格核對必修 3)

/**
 * DescriptionList — 唯讀 label + value 展示
 *
 * HTML 語義：dl + dt + dd。
 *
 * ── Typography（兩個方向都一致）──
 * label (dt): text-body (14px) text-fg-secondary (neutral-8)
 * value (dd): text-body (14px) text-foreground (neutral-9)
 * 兩者都是 14px × 1.5 行高——層級靠色彩區分，不靠字體大小。
 *
 * ── orientation（2026-04-20 新增）──
 * vertical（預設）：label 在上 / value 在下，適合長 value（地址、bio、說明段落）、
 *                   form-like 資訊展示
 * horizontal     ：label 左 / value 右對齊，適合短 value 的 metadata 列
 *                   （檔案資訊、訂單詳情、settings summary）
 *
 * ── divided（horizontal 專用，預設 false）──
 * 每個 item 下方加 `border-b border-divider`，rows 視覺對齊。檔案資訊、設定這類
 * 逐列查的 → 開 divided；其餘 ≥ 4 列或標籤長短差很多 → 開；否則不開(description-list.spec.md「divided(horizontal 專用)」)。
 *
 * ── 標籤與值的對齊(horizontal;2026-12-16)──
 * 錨線 = 文字一行(1lh):標籤與值第一行內容的中線都在第一行的中線上(Field「Control area」核心原則,錨高換成文字行)。
 * 兩邊都以字開頭:列是 `items-baseline`,值放大(例:總計 text-h4)也同一條基線。有一邊以圖示、圖片、頭像開頭:`items-start`(ROW_ALIGN),
 * dt / dd 同字級同行高(text-body 1.5),兩邊的第一行從同一個頂開始;
 * 值以頭像開頭,由值自己把它包成一行高的盒子(item-anatomy ItemPrefix `h-[1lh]`)置中在第一行;
 * 值是 Tag(一個或一組):Tag 裡的字也是字,照基線;比一行高的上下各收 (1lh − Tag 高)/2,列高 = 純文字列(VALUE_TAG_LINE)。
 * 圖開頭的不用基線:flex 容器沒有子項參與基線對齊時取第一個子項的基線,第一個子項沒有字就以盒底當基線
 * (PersonDisplay 有照片的值 → 標籤被拉到頭像底、比人名低 6.5px)。規則、M5 疊加與邊界住 description-list.spec.md「標籤與值的對齊」。
 *
 * ── 空值(2026-11-26)──
 * 值空時元件自動顯示半形「-」(EMPTY_DISPLAY,與 Field 家族同一個符號;不跟可編輯表格格子的空白分流);consumer 不用自己傳。
 *
 * ── 間距 ──
 * vertical: label → value（同 item 內）: `var(--item-gap-label-desc-reading)` token（2px,item-anatomy reading tier SSOT;code L115 dd 消費）
 *   2px 量到值第一行畫出來的東西的頂;值以比一行高的頭像開頭時往下推上溢出量(VALUE_PREFIX_TOP),那一行不撐高;
 *   值裡直接放的頭像、帶圖示的 Tag 靠行頂(VALUE_INLINE_TOP),值那一格的高 = 它本身的高
 * horizontal: label ↔ value: gap-x-4（16px）最小間距
 * items 之間垂直 gap: layout-space-tight（density-aware）
 * divided horizontal 模式：每 item py-[var(--layout-space-tight)]（cell-like row 高度）;最後一個 item 不帶下內距
 *   (`last:pb-0`,同不分隔模式的 `last:mb-0`)—— 最後一列沒有底線,下方是容器底,那段距離只由容器給(layoutSpace 規則 4
 *   「同一段距離只由一層給」;2026-10-28 user 對 5 處改 48 回「這個沒問題」時一併採用)
 */

export type DescriptionListOrientation = 'vertical' | 'horizontal'

interface DescriptionContextValue {
  orientation: DescriptionListOrientation
  divided: boolean
}

const DescriptionContext = React.createContext<DescriptionContextValue>({
  orientation: 'vertical',
  divided: false,
})

export interface DescriptionListProps extends React.HTMLAttributes<HTMLDListElement> {
  /** grid 欄數（vertical 才生效；horizontal 永遠單欄），預設 1 */
  cols?: 1 | 2 | 3
  /** 項目排列方向，預設 vertical（label 在上 / value 在下） */
  orientation?: DescriptionListOrientation
  /**
   * horizontal 模式下每個 item 下方加分隔線以對齊 rows。預設 false。
   * 檔案資訊、設定這類逐列查的 → 開；其餘 ≥ 4 列或標籤長短差很多 → 開；否則不開。
   */
  divided?: boolean
}

const colsClass: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-3',
}

const DescriptionList = React.forwardRef<HTMLDListElement, DescriptionListProps>(
  ({ cols = 1, orientation = 'vertical', divided = false, className, ...props }, ref) => {
    const isHorizontal = orientation === 'horizontal'
    // Memoize provider value(2026-04-22 D3 perf audit):避免每 render 重建 2-field object
    const ctxValue = React.useMemo(() => ({ orientation, divided }), [orientation, divided])
    return (
      <DescriptionContext.Provider value={ctxValue}>
        <dl
          ref={ref}
          className={cn(
            isHorizontal
              ? 'flex flex-col'
              : cn('grid gap-x-4 gap-y-[var(--layout-space-tight)]', colsClass[cols]),
            className,
          )}
          {...props}
        />
      </DescriptionContext.Provider>
    )
  },
)
DescriptionList.displayName = 'DescriptionList'

export interface DescriptionItemProps extends React.HTMLAttributes<HTMLDivElement> {
  label: string
  /** 值。空(沒傳、null / undefined / false、空字串或只有空白)時元件自動顯示半形「-」(description-list.spec.md「無障礙」段「空值呈現」) */
  children?: React.ReactNode
}

/** 空值的範圍(description-list.spec.md「空值呈現」):0 與其他 ReactNode 照原樣畫 */
const isEmptyValue = (value: React.ReactNode): boolean =>
  value == null || value === false || (typeof value === 'string' && value.trim() === '')

// 值裡的 Tag(一個或一組)照 Field 的第一排錨點規則、錨高換成文字一行(description-list.spec.md「標籤與值的對齊」做法第 3 點,式子的意義只寫在那裡):
// 字開頭的坐在字的基線上(行內盒預設);帶圖示 / 頭像的(字前面還有東西)基線會算在圖示底,改靠行頂。
// 比一行高的上下各收 (1lh − Tag 高)/2(寫法 = styles/base.css `line-bleed`,錨線一行字;Tag 列會換成多排、沒有格子可包);sm(20)比一行矮,不收。
// 一個 = dd 底下直接放的 Tag;一組 = 直接裝 Tag 的容器(consumer 的 `flex flex-wrap gap-1`)。
// 只認 DS 自己的標記 data-tag-root / data-tag-text,sm 認它的字級(tag.tsx size.sm = text-caption;換掉時 description-item-first-line 的小 Tag 三格會紅);只在 horizontal 的值裡生效。
const VALUE_TAG_LINE = '[&>[data-tag-root]:has(>*+[data-tag-text])]:align-top [&>:is([data-tag-root]:not(.text-caption),:has(>[data-tag-root]:not(.text-caption)))]:line-bleed-[var(--tag-height-md)]'

// 值裡直接放的頭像(Avatar 本身、沒包在一行高盒子裡;description-list.spec.md「標籤與值的對齊」做法第 2 點,式子的意義只寫在那裡):
// Avatar 外框自己靠行頂(avatar.spec.md「放進一行字裡」),這裡上下各收 (1lh − 頭像直徑)/2(同第 3 點 Tag 的收法,寫法 = styles/base.css `line-bleed`):
// 頭像置中在值的第一行、列高 = 純文字列。任何直徑都收(size 是任意數字):直徑讀 Avatar 寫在外框上的 `--avatar-size`,本檔不列直徑;
// fill 模式不寫這個值,式子不成立、外距照預設(fill 不是放進一行字裡的用法)。
// 只認頭像自己的標記 data-avatar-size(在 Avatar 根元素的子層);只在 horizontal 的值裡生效。
const VALUE_AVATAR_LINE = '[&>:has(>[data-avatar-size])]:line-bleed-[var(--avatar-size)]'

// 值裡直接放的評分星列(Rating 本身當值;同一點、同一條式子):星列沒有字、自己靠行頂(rating.spec.md「Size」),
// 這裡上下各收 (1lh − 星高)/2 —— 星高 24(md / lg)比一行字高也置中、不撐高那一行。星高讀 Rating 寫在星列上的 `--rating-star-size`,本檔不列星高。
// 只認星列自己的標記 data-rating-stars(唯讀精簡版有字、照字的基線放,不帶這個標記);只在 horizontal 的值裡生效。
const VALUE_RATING_LINE = '[&>[data-rating-stars]]:line-bleed-[var(--rating-star-size)]'

// 直式的值以比一行高的頭像開頭(description-list.spec.md「間距 › Vertical orientation」第二點,式子的意義只寫在那裡):
// PersonDisplay / MultiPersonDisplay 把頭像包在一行高格子(ItemPrefix = styles/base.css `line-slot`),24px 頭像在格子裡上下各溢出 (24 − 1lh)/2;
// 上面那一截不得吃掉標籤 → 值的 2px,所以值的第一個子項以這種格子開頭時往下推上溢出量 —— 那一行不撐高,下溢出落在 item 之間的間距。
// 24 = 人員頭像 md / lg 的直徑(PeoplePicker/avatar-stack-overflow.ts AVATAR_STACK_AVATAR_PX,sm 20 比一行矮、不溢出),
// 也是清單列一行前綴的上限(item-anatomy.spec.md「24px 閾值對齊規則」);只認頭像自己的標記 data-avatar-size;只在 vertical 的值裡生效。
const VALUE_PREFIX_TOP = "[&>:first-child:has(>.line-slot:first-child_[data-avatar-size='24'])]:mt-[calc((24px-1lh)/2)]"

// 直式的值裡直接放的 Tag 與頭像(description-list.spec.md「間距 › Vertical orientation」第二點的子項,理由只寫在那裡):
// 沒有字開頭的行內盒照基線放時,盒底坐在字的基線上、下面多出字母下伸那一截,值那一格比它本身高(帶圖示 Tag 25px、頭像 29px)。
// 字開頭的 Tag 不用:照基線放就是它本身的高,後面接字也同一條線(2026-12-24 前也靠行頂,後面的字高 1.5px)。
// 靠行頂:頂仍在行框頂(標籤 → 值 2px),值那一格的高 = 它本身的高(24px)。不像水平那樣上下收(VALUE_TAG_LINE):
// 上面那一截會吃掉標籤 → 值的 2px。只認 DS 自己的標記:Tag 的 data-tag-root、頭像的 data-avatar-size(在 Avatar 根元素的子層);只在 vertical 的值裡生效。
const VALUE_INLINE_TOP = '[&>:is([data-tag-root]:has(>*+[data-tag-text]),:has(>[data-avatar-size]))]:align-top'

// 水平一列怎麼對齊(description-list.spec.md「標籤與值的對齊」做法第 1 點,理由只寫在那裡):照基線(Tag 裡的字也是字);標籤或值的第一個東西是圖示、圖片、頭像時從頂開始。
// 「第一個」= 從 dt / dd 往下一路都是第一個元素。CSS 看不到前面沒有自己元素的字(`NT$12,480<Info />`),那種由 startsWithText 先判。
const ROW_ALIGN = 'items-baseline has-[>*_:is(svg,img,[data-avatar-size]):not(:is(dt,dd)_:not(:first-child),:is(dt,dd)_:not(:first-child)_*)]:items-start'

/** 一眼看得出以字開頭(字串、數字,或一路往下第一個就是字的原生元素);產品自己的元件看不到裡面 → false,交給 ROW_ALIGN */
function startsWithText(node: React.ReactNode): boolean {
  const first = flattenChildren(node)[0]
  if (React.isValidElement<{ children?: React.ReactNode }>(first)) return typeof first.type === 'string' && startsWithText(first.props.children)
  return first != null
}

const DescriptionItem = React.forwardRef<HTMLDivElement, DescriptionItemProps>(
  ({ label, children: childrenProp, className, ...props }, ref) => {
    const { orientation, divided } = React.useContext(DescriptionContext)
    // 空值一律畫 DS 的空值符號(field-wrapper.tsx EMPTY_DISPLAY,唯一一份);不經 useFieldEmptyDisplay —— 理由見檔頭 import 那行的 @empty-display-allow
    const children = isEmptyValue(childrenProp) ? EMPTY_DISPLAY : childrenProp
    if (orientation === 'horizontal') {
      return (
        <div
          ref={ref}
          className={cn(
            'flex justify-between gap-4',
            startsWithText(label) && startsWithText(children) ? 'items-baseline' : ROW_ALIGN, // 第一行對第一行
            divided
              ? 'py-[var(--layout-space-tight)] border-b border-divider last:border-b-0 last:pb-0'
              : 'mb-[var(--layout-space-tight)] last:mb-0',
            className,
          )}
          {...props}
        >
          <dt className="text-body text-fg-secondary shrink-0">{label}</dt>
          <dd className={cn('text-body text-foreground text-right break-all min-w-0', VALUE_TAG_LINE, VALUE_AVATAR_LINE, VALUE_RATING_LINE)}>{children}</dd>
        </div>
      )
    }
    return (
      <div ref={ref} className={cn('flex flex-col', className)} {...props}>
        <dt className="text-body text-fg-secondary">{label}</dt>
        {/* text-foreground 顯式宣告(2026-07-05 fix):與 horizontal 分支一致,不靠容器繼承 —
            spec Typography 段 / tsx docblock / anatomy Overview 三處 canonical 皆宣稱 dd = text-foreground */}
        <dd className={cn('text-body text-foreground mt-[var(--item-gap-label-desc-reading)]', VALUE_PREFIX_TOP, VALUE_INLINE_TOP)}>{children}</dd>
      </div>
    )
  },
)
DescriptionItem.displayName = 'DescriptionItem'

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const descriptionListMeta = {
  component: 'DescriptionList',
  family: 'composite', // 對齊 description-list.spec.md frontmatter family: composite(SSOT)
  variants: {

  },
  sizes: {

  },
  states: [], // 純唯讀 dl/dt/dd,無 hover/active/focus/disabled 互動 state(spec「為何無 ColorMatrix / SizeMatrix」段)
  tokens: {
    bg: [],
    fg: ['text-fg-secondary', 'text-foreground'],
    ring: [],
  },
} as const

export { DescriptionList, DescriptionItem }
