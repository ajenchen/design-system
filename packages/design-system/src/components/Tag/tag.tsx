import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { X } from "lucide-react"
import type { LucideIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { Tooltip, TooltipTrigger, TooltipContent } from "@/design-system/components/Tooltip/tooltip"
import { useTruncated } from "@/design-system/hooks/use-truncated"
import { ItemInlineActionButton } from "@/design-system/patterns/element-anatomy/item-anatomy"
import { CAT_SUBTLE, CAT_SOLID, CAT_INTERACT } from "@/design-system/tokens/categorical-color"
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { useI18n } from "@/design-system/lib/i18n/i18n-context"
import { isLaidOut } from "@/design-system/lib/when-laid-out"
import { dsDevWarn } from '@/design-system/lib/dev-warnings'

// ── Tag（inline label）─────────────────────────────────────────────────────
// 用於分類標籤、狀態標記、多選已選值。
//
// 三種尺寸（子元件補齊原則——消費端直接透傳 size，不做 mapping）：
//   sm — 20px 高, 12px 字, 4px tag-px, font-medium（配 field sm）
//   md — 24px 高, 14px 字, 4px tag-px, font-normal（配 field md）— 預設
//   lg — 24px = md alias（配 field lg，子元件補齊原則）
//
// 截斷：max-w-40（160px），超出時文字 truncate + 自動 tooltip。
// 用 Canvas measureText 偵測截斷（scrollWidth 在 flex 內不可靠）。

let _measureCtx: CanvasRenderingContext2D | null = null
function getMeasureCtx() {
  if (!_measureCtx) _measureCtx = document.createElement('canvas').getContext('2d')
  return _measureCtx
}

/**
 * Tag 盒高(px)。CSS 側住所是 `--tag-height-*`(本資料夾 tag.css),兩者必須相等 —— 靜態鎖 `scripts/tools/token-twin-invariant.mjs`,
 * 閘 `scripts/gates/browser/tag-field-vertical-inset.mjs` I7 量實際 rect 高度對齊這裡。消費者:tagMeta.sizes、Combobox(chevron 鎖第一行的高度)。
 */
export const TAG_HEIGHT_PX = { sm: 20, md: 24, lg: 24 } as const

const tagVariants = cva(
  // 停用(consumer 掛 aria-disabled;Combobox 的停用示範就是)→ 禁止符號蓋掉 cursor-text(hit-area-canonical.md 滑過原則一-3「停用的用禁止符號」,2026-09-29 全站掃出)
  "inline-flex items-center rounded-md border border-transparent transition-colors cursor-text aria-disabled:cursor-not-allowed",
  {
    variants: {
      // color：categorical 色相(裝飾性分類,非語意狀態)。**消費 categorical-color SSOT**——
      // key X 一律對 `--color-X-*`(1:1,零 offset)。neutral 非色相(無 hue),用 secondary 底自處理。
      // 2026-06-04 修:原 `red` 誤接 `--color-deep-orange-*`(red=品牌紅 hue-25 ≠ deep-orange hue-38
      // ≠ 語意 --error〔= deep-orange〕);改消費 SSOT 後 red→`--color-red-*`,並補齊全 12 色相。
      color: {
        neutral: "bg-secondary text-foreground",
        ...CAT_SUBTLE,
      },
      size: {
        // 高度直接讀 --tag-height-N N∈{sm,md,lg}(本資料夾 tag.css;同 Tabs 直接讀 --tab-height-N)。分類表登記 product: no,
        // 所以不開 Tailwind 轉接名 h-tag-*(2026-12-06 0.1.0-beta.161 刪除,BL-266;規則見 token-system.spec.md「擺放」)。
        // Tag 盒高唯一住所 = 該 token;JS 側 = TAG_HEIGHT_PX。
        sm: "h-[var(--tag-height-sm)] px-1 text-caption font-medium",
        md: "h-[var(--tag-height-md)] px-1 text-body font-normal",
        lg: "h-[var(--tag-height-lg)] px-1 text-body font-normal",
      },
    },
    defaultVariants: {
      color: "neutral",
      size: "md",
    },
  }
)

// ── Solid variant 色彩（step-6 底 + on-emphasis 配對文字,消費 categorical-color SSOT）──
// 白字 --on-emphasis(白字對比不低於綠色)/ 深字 --on-emphasis-dark(低於綠色:目前 yellow/amber/lime);判準 = categorical-color.ts「實心底字色原則」。
// **消費 categorical-color SSOT**(CAT_SOLID,1:1 色相)。neutral 非色相,用 neutral-9
// + --inverse-fg（light=白字, dark=深字，自動反轉）自處理。
const SOLID_CLASSES: Record<string, string> = {
  neutral: 'bg-[var(--color-neutral-9)] text-inverse-fg',
  ...CAT_SOLID,
}

export interface TagProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, 'prefix' | 'color'>,
    VariantProps<typeof tagVariants> {
  /** 左側 icon（LucideIcon），由 Tag 統一 16px。與 avatar 互斥。 */
  icon?: LucideIcon
  /** 左側 avatar（ReactNode），與 icon 互斥。 */
  avatar?: React.ReactNode
  /** 可移除——Tag 自動渲染 remove 按鈕並控制尺寸與互動樣式(從集合移除 item) */
  onRemove?: () => void
  /** remove 按鈕的 aria-label 目標名(a11y)。children 為非字串 ReactNode 時建議傳,否則 SR 讀不出移除哪個 tag。預設取 string children。對齊 FileUpload `removeAriaLabel`(同「移除集合項目」場景 + DS `<動作>AriaLabel` 命名慣例)。 */
  removeAriaLabel?: string
  /** 深底模式（色相 = step-6 背景 + on-emphasis 配對前景;白字對比低於綠色的 hue（目前 yellow/amber/lime）用深字 --on-emphasis-dark,其餘色相白字;neutral = --color-neutral-9 背景 + --inverse-fg 文字） */
  solid?: boolean
  /**
   * 2026-05-15 Q3 真 SSOT fix(per user 指出同空間兩判斷點、要求不要冰山一角):
   * Tag 寬度由 parent constrain,不套預設 max-w-40(160px)。用於 cell-as-input narrow cell
   * (< 160px)時 Tag fit cell 寬度 + truncate ellipsis,而非 160px 後被 cell `overflow-hidden`
   * 硬切。對齊「同 cell width → 同 overflow 判斷」SSOT。預設 false:wrap layout / pill rail 這類
   * 寬度不由格子決定的地方,單顆 Tag 最寬 160px(太長的標籤不撐開整排)。
   */
  unbounded?: boolean
}

// ── Solid dismiss hover/active bg ──
// **消費 categorical-color SSOT**(CAT_INTERACT,semantic --{hue}-hover/active token),
// 跟 --primary-hover/active 同模式:solid 色彩 shade change(hover 較亮 step、active 較暗 step),
// 在 semantic 層做 dark mode swap 確保方向跨 mode 一致。
// neutral 特例:bg 是 neutral-9 隨 mode 反轉,用 --inverse-neutral-* 鏡射,自處理。
const SOLID_DISMISS_HOVER: Record<string, { hover: string; active: string }> = {
  neutral: { hover: 'var(--inverse-neutral-hover)', active: 'var(--inverse-neutral-active)' },
  ...CAT_INTERACT,
}

// ── Dismiss（internal）────────────────────────────────────────────────────
// 走 `ItemInlineActionButton`(item-anatomy SSOT)+ `hoverBgClassName` override prop
// (2026-05-01 整合,消除原 Tag 自刻 `<button>` 繞 DS infra 的 tech debt)。
//
// 視覺對齊:`size="md"` → icon 16 / hover-bg 18,跟 Tag 既有手刻幾何完全相等。
// Solid variant(blue/green/red 等)透過 `hoverBgClassName` 套色相 override token;
// Subtle variant 落用 ItemInlineActionButton 預設 neutral-hover。
// 圖標色依 host 分兩支(inline-action.spec.md「Icon 色彩」判斷法):
// **colored host**(12 色相任一,或 solid neutral 的 neutral-9 深底)→ `text-current` 三態覆寫,
//   繼承 Tag 文字色維持「一個整體視覺單元」。
// **neutral subtle**(`bg-secondary` 中性宿主)→ **不 override**,落回 primitive 預設
//   `fg-muted` → hover `fg-secondary`。2026-07-30 user 拍板修正 97e62a80 的過度泛化:
//   該 commit 自陳病症「fg-muted breaks on colored Tags」只發生在有色宿主,卻 unified 全 variant,
//   把中性宿主也拖走(且未經 user 拍板改 UI/UX SSOT)。

function TagDismiss({ onRemove, label, solid, color }: { onRemove: () => void; label: string; solid?: boolean; color?: string }) {
  const { t } = useI18n()
  const solidColors = solid && color ? SOLID_DISMISS_HOVER[color] : undefined
  // colored host 判定:有色相 → 是;solid neutral(neutral-9 深底 + text-inverse-fg)→ 也是。
  const inheritsHostColor = solid === true || (color ?? 'neutral') !== 'neutral'

  return (
    <ItemInlineActionButton
      icon={X}
      size="md"
      onClick={() => onRemove()} // 不擋冒泡(BL-214):擋了別的浮層「點外面關閉」會失效;宿主自己略過(lib/pointer-press.ts FIELD_TRIGGER_OWN_CLICK 認 data-collection-remove)
      data-collection-remove
      // 讀屏名稱:I18nProvider `tag.remove`(沒有名稱時參數是 undefined)→ DS 預設;removeAriaLabel / 字串 children 是名稱
      aria-label={t('tag', 'remove', (name?: string) => (name ? `移除 ${name}` : '移除'))(label || undefined)}
      // 元件內變數用主人開頭(2026-11-15 前叫 --dismiss-hover / --dismiss-active,沒有主人開頭;稽核 P20)
      style={solidColors ? ({ '--tag-dismiss-hover': solidColors.hover, '--tag-dismiss-active': solidColors.active } as React.CSSProperties) : undefined}
      hoverBgClassName={
        solidColors
          ? 'group-hover/action:bg-[var(--tag-dismiss-hover)] group-active/action:bg-[var(--tag-dismiss-active)]'
          : undefined
      }
      // 焦點框往內:Tag 是貼邊宿主 —— root `overflow-hidden`(:196)+ 1px 邊框(:30)+ h-6 / h-5(:42-44)
      // 包住 16px 的 ×,上下淨空只有 3px(sm 1px)。2026-09-10 DPR2 實測:強制往外時每側被裁 0.7–0.9px,
      // sm 幾乎整圈不見。依 focus-canonical「問題二」淨空 < 4px 往內 +「往內由外層元件承擔」
      // (底層 ItemInlineActionButton 維持預設往外)。
      // colored host 才 override primitive 預設(繼承 Tag 文字色,label 同色);
      // neutral subtle 留給 primitive 的 fg-muted → hover fg-secondary 階梯。
      className={cn('focus-visible:focus-ring-inset', inheritsHostColor && 'text-current hover:text-current active:text-current')}
    />
  )
}

function TagInner(
  { className, color, size, icon: Icon, avatar, onRemove, removeAriaLabel, solid, unbounded = false, children, style, ...props }: TagProps,
  forwardedRef: React.ForwardedRef<HTMLDivElement>,
) {
  const solidClass = solid ? SOLID_CLASSES[color ?? 'neutral'] : undefined
  // 截斷偵測用 SSOT 引擎 `useTruncated`(patterns/element-anatomy 的 hook)。Tag 走**變異型**:
  //   - ref 掛在放字的那一格(`[data-tag-text]`),不掛最外層:最外層的寬由容器決定時,多了移除鈕或圖示,
  //     只有這一格變窄、最外層不變(2026-12-26)。提示與焦點仍在最外層。
  //   - measure = Canvas measureText(flex 內 scrollWidth 不可靠,line 20);回 undefined = 無法量測時保留前一 state。
  //   - timing='layoutEffect'(避免 paint flash)/ deps=[children](children 變重量)/ recheckAfterPaint=false
  //     (Tag 原本即無 rAF/timeout 二次量)—— 三處變異全走 options,行為零漂移。
  const { ref: textRef, isTruncated } = useTruncated<HTMLSpanElement>({
    measure: (textSpan) => {
      // **不要在這裡加快取。**(2026-09-14 實測退回)
      // 分支曾為這支加兩層快取(字型 + 文字寬),想省掉 `getComputedStyle` 與 `measureText`。
      // CPU 剖析(dpr2 + CPU×6,同機交錯)實測反而更貴:main 223ms / 加快取後 380ms /
      // 再把快取鍵最佳化(WeakMap 省掉 closest、theme+縮放提到模組層)後 412ms。
      // 原因:每次呼叫要組兩個字串當鍵再各查一次 Map,其中一個鍵含 Tag 的 Tailwind class
      // (數百字元)—— 組字串加雜湊兩次,比它想省的那兩個瀏覽器呼叫還貴。
      const ctx = getMeasureCtx()
      // 整塊藏起來時寬是 0,不是被截斷:不量、留著藏之前的,不然切回來第一格每一顆都多一個 Tab 停點(BL-1373)
      if (!ctx || !isLaidOut(textSpan)) return undefined
      const text = textSpan.textContent || ''
      const cs = getComputedStyle(textSpan)
      ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
      const textWidth = ctx.measureText(text).width
      const padL = parseFloat(cs.paddingLeft) || 0
      const padR = parseFloat(cs.paddingRight) || 0
      const needed = textWidth + padL + padR
      return needed > textSpan.clientWidth + 1
    },
    deps: [children],
    timing: 'layoutEffect',
    recheckAfterPaint: false,
  })
  const ownRef = React.useRef<HTMLDivElement>(null)
  const composedRef = useComposedRefs<HTMLDivElement>(ownRef, forwardedRef)

  const label = typeof children === 'string' ? children : ''

  // ── Dev-mode warning:icon 與 avatar 互斥 ──
  // 兩者同為 prefix slot(tag.spec.md Props 表「與 avatar 互斥」),同時傳會並列渲染破壞 Tag
  // 內部結構;原僅 jsdoc/spec 約束會靜默通過 → 2026-07-05 對齊 Button overlayBadge dev-warn
  // 先例(button.tsx「Dev-mode warning」段)補齊家族一致 runtime 防線。
  if (process.env.NODE_ENV !== 'production' && Icon && avatar) {
    dsDevWarn(
      'tag/icon-and-avatar',
      '[DS Tag] `icon` 與 `avatar` 互斥(同為 prefix slot),同時傳會並列渲染破壞 Tag 內部結構,請只擇一。SSOT:tag.spec.md Props 表 + tag.principles.stories.tsx IconRule。'
    )
  }

  const tag = (
    <div
      ref={composedRef}
      data-tag-root=""
      // 截斷時條件性可 focus(2026-07-06 user 拍板:確認世界級有這樣做就做 ——APG Tooltip(來源:https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/tooltip/tooltip-pattern.html#L27)
      // pattern 原文:tooltip 在元素「收到鍵盤焦點」或 hover 時顯示,trigger 可 focus 是
      // W3C 官方 pattern 前提;Radix Tooltip focus-open 自動生效 → 鍵盤 Tab 到即見全文。
      // 未截斷不入 tab 序(維持 tag.spec「靜態 Tag 不取得 focus」預設,不汙染 tab order)。
      // 握著焦點時變寬、不再截斷:停點留到焦點離開(-1 = 不進 Tab 序),直接拿掉的話焦點當場掉到最外層。
      tabIndex={isTruncated ? 0 : ownRef.current && ownRef.current === document.activeElement ? -1 : undefined}
      className={cn(
        tagVariants({ color, size }),
        solidClass,
        'w-fit min-w-0 overflow-hidden',
        isTruncated && '',
        className,
      )}
      // 2026-05-18 Round 5 fix(per Codex M31 Round 5 verdict + user 拍板「那就開始做」):
      // 用 CSS var `--tag-max-inline-size`(Tag 的值,說明住 tag.spec.md;由 `../OverflowIndicator/overflow-tag-list.tsx`
      // `useOverflowCount` 與 Combobox 換行搜尋寫在容器上;2026-11-15 前叫 --combobox-tag-area-inline-size,稽核 P17)取代
      // `min(100%, 10rem)` cyclic percentage。CSS Sizing 3 §5.2.1:percentage 在 indefinite containing
      // block 退化為 initial value → Round 4 的 100% 沒 enforce。改 explicit px 值(JS measured)避此 trap。
      // unbounded=true:cap = inject 寬(回 cell-as-input narrow cell 原 behavior)
      // default:cap = min(inject 寬, 160px)— 兩 cap 取小。fallback(無 var,Form context 等)= 100% / 10rem。
      style={{
        maxWidth: unbounded
          ? 'var(--tag-max-inline-size, 100%)'
          : 'min(var(--tag-max-inline-size, 10rem), 10rem)',
        ...style,
      }}
      {...props}
    >
      {Icon && <Icon size={16} aria-hidden />}
      {/* 頭像焦點框往內(同下方 × 的理由,focus-canonical「問題二」實測表 Tag 的移除 × 列):Tag 是貼邊宿主 —— root `overflow-hidden` 是正當障礙,
          16px 頭像上下淨空 sm 2px / md 4px 含邊框,往外畫的框被 Tag 與這一格裁掉(2026-10-21 r1b R1b-DT3:多人欄位內搜尋的頭像名片觸發點整圈看不到)。
          往內由宿主 Tag 承擔,Avatar 本身維持預設往外(「同一個底層元件被另一個元件放進貼邊的位置」) */}
      {avatar && <span className="shrink-0 w-4 h-4 rounded-full overflow-hidden inline-grid place-content-center [&>*]:w-full [&>*]:h-full [&_*:focus-visible]:focus-ring-inset">{avatar}</span>}
      <span ref={textRef} data-tag-text="" className="px-1 truncate min-w-0">{children}</span>
      {onRemove && <TagDismiss onRemove={onRemove} label={removeAriaLabel ?? label} solid={solid} color={color ?? 'neutral'} />}
    </div>
  )

  // 永遠 wrap Tooltip、以 open 控制可見(對齊 truncated-text.spec.md「`open` 控制而非條件 wrap(canonical)」與禁止事項的條件 wrap 那條
  // + useTruncated 家族;tooltip.principles.stories.tsx#UsageGuidance「只有名稱顯示不全時才補全文」由 open={false} 機械保證)。
  // 未截斷 open={false} → tooltip 靜默(TooltipTrigger asChild 只把 handler/data-state 合併到 tag div,零多餘 DOM、
  // 視覺與裸 tag 等價,pixel-identical)。always-wrap 保 tag div 生命週期穩定 → isTruncated false→true 不 remount:
  // 先前條件-wrap(未截斷回裸 tag / 截斷才 wrap)切換 JSX 樹會 remount tag div,但 useTruncated deps=[children] 未變
  // → effect 不重跑重新 observe 新 div → shared RO 卡在舊 detached div → isTruncated 卡 true(未截斷仍顯示 tooltip)。
  return (
    <Tooltip open={isTruncated ? undefined : false}>
      <TooltipTrigger asChild>{tag}</TooltipTrigger>
      <TooltipContent>{children}</TooltipContent>
    </Tooltip>
  )
}

const Tag = React.forwardRef<HTMLDivElement, TagProps>(TagInner)
Tag.displayName = 'Tag'

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const tagMeta = {
  component: 'Tag',
  family: 3,
  // categorical 色相(裝飾性分類,非語意狀態)。色名 1:1 對 primitive hue family,零 offset。
  // 不對應語意 token——語意狀態(error/info/success/warning)走 Notice / Alert 等狀態元件,
  // 不是 Tag 色相。2026-06-04 修:移除原「red 對應 --error / blue 對應 --info ...」誤導框架
  // (red = 品牌紅 hue-25,跟語意 --error〔= deep-orange〕無關)。
  variants: {
    neutral: { purpose: '通用分類、草稿、無特定語義(secondary 底)' },
    blue: { purpose: 'categorical 色相(--color-blue-*)' },
    green: { purpose: 'categorical 色相(--color-green-*)' },
    'deep-orange': { purpose: 'categorical 色相(--color-deep-orange-*,hue 38)' },
    yellow: { purpose: 'categorical 色相(--color-yellow-*,淺底深字)' },
    red: { purpose: 'categorical 色相(--color-red-*,品牌紅家族 hue 25;≠ 語意 --error)' },
    orange: { purpose: 'categorical 色相(--color-orange-*)' },
    amber: { purpose: 'categorical 色相(--color-amber-*,淺底深字)' },
    lime: { purpose: 'categorical 色相(--color-lime-*)' },
    turquoise: { purpose: 'categorical 色相(--color-turquoise-*)' },
    indigo: { purpose: 'categorical 色相(--color-indigo-*)' },
    purple: { purpose: 'categorical 色相(--color-purple-*)' },
    magenta: { purpose: 'categorical 色相(--color-magenta-*)' },
  },
  // 包一層標了 PURE 的函式:直接讀 `TAG_HEIGHT_PX.sm`,打包工具當它可能有副作用,沒人用的 tagMeta 整份留在 Combobox、DataTable、Calendar 裡
  sizes: /* @__PURE__ */ (() => ({
    // Tag 尺寸不引用 field-height token（spec「尺寸」段——Tag 與 Field 尺寸獨立;段名指法免行號漂移）。
    // height = Tag 自身高度 = TAG_HEIGHT_PX(對應 --tag-height-* token;lg = md alias)。
    // iconSize 全尺寸統一 16（本檔 CAT icon render 硬寫 size={16}）。
    sm: { height: TAG_HEIGHT_PX.sm, iconSize: 16, typography: 'caption' },
    md: { height: TAG_HEIGHT_PX.md, iconSize: 16, typography: 'body' },
    lg: { height: TAG_HEIGHT_PX.lg, iconSize: 16, typography: 'body' },
  } as const))(),
  // Tag 為純展示 indicator，無互動 state（spec「為何無 StateBehavior」段;段名指法免行號漂移）。
  // 唯一行為 dismiss 屬 Inline Action pattern，非 Tag 自有 state。
  states: ['default'],
  tokens: {
    // 2026-07-04 audit 註記:另有動態色相家族不逐一列 — CAT_SUBTLE 12 色相
    // subtle background + step-7 深字、CAT_SOLID step-6 底 + --on-emphasis(-dark) 配字、
    // neutral solid bg-[var(--color-neutral-9)] — 全由 categorical-color.ts SSOT 衍生
    //(anatomy TOKEN_MAP 以 stripVar 機械衍生,零漂移)。
    bg: ['bg-neutral-active', 'bg-neutral-hover', 'bg-secondary', 'bg-transparent'],
    fg: ['text-foreground', 'text-inverse-fg'],
    ring: ['focus-ring-inset', '--ring'],
  },
  defaultVariant: 'neutral',
  defaultSize: 'md',
} as const

export { Tag, tagVariants }
