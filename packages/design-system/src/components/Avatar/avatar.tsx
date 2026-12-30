import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { User } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { CAT_SUBTLE_TOKENS, CAT_SOLID_TOKENS, type CategoricalColor } from '@/design-system/tokens/categorical-color'
import { HoverCard, HoverCardTrigger, HoverCardContent, HOVER_CARD_SURFACE_CLASS } from '@/design-system/components/HoverCard/hover-card'
import { MOTION_DELAY_RICH_MS, MOTION_DELAY_CLOSE_MS } from '@/design-system/tokens/motion/motion'
import { Badge } from '@/design-system/components/Badge/badge'
import { useResolvedFieldDisabled, useTableIsScrolling } from '@/design-system/components/Field/field-context'
import { STACK_GAP_PX } from '@/design-system/tokens/uiSize/stack-gap'
import { useI18n } from '@/design-system/lib/i18n/i18n-context'
import { PresenceDotShape, presenceDotInsetOnAvatar, presenceDotSizeOnAvatar, type PresenceStatus } from './avatar-presence'
import { formatCount } from '@/design-system/lib/format-count'
import { whenLaidOut } from '@/design-system/lib/when-laid-out'

/**
 * Avatar — 頭像元件
 *
 * 三種內容模式（按優先順序）：
 *   1. src → 圖片
 *   2. icon → icon 在底色圓/方形內
 *   3. alt → 取首字作文字 fallback
 *   4. 都沒有 → 預設 User icon
 *
 * ── 尺寸 ──
 *   size 接受任意 px 值，icon 自動 = round_even(size × 0.6)
 *   文字 fallback 字體 = size × 0.5
 *
 * ── 形狀 ──
 *   circle（預設）→ rounded-full，用於人物
 *   square → rounded-md (4px)，用於實體（專案、組織、App）
 */

// ── 色彩 ──
// **消費 categorical-color SSOT**(CAT_SUBTLE_TOKENS / CAT_SOLID_TOKENS,key X 一律對 `--color-X-*`,
// 1:1 零 offset)。subtle=step-1 底 + step-7 字;solid=step-6 全色底 + on-emphasis 字
//(白字對比低於綠色的 hue,目前 yellow/amber/lime,用 --on-emphasis-dark 深字;判準 = categorical-color.ts「實心底字色原則」)。neutral 非色相,自處理(subtle=muted、solid=neutral-9)。
// 2026-06-04 修:原 `red` 誤接 `--color-deep-orange-*`(red=品牌紅 hue-25 ≠ deep-orange);
// 改消費 SSOT 後 red→`--color-red-*`,並補齊全 12 色相。
type ColorKey = CategoricalColor
type VariantKey = 'subtle' | 'solid'

const COLOR_MAP: Record<VariantKey, Record<ColorKey, { bg: string; text: string }>> = {
  subtle: {
    neutral: { bg: 'var(--muted)', text: 'var(--foreground)' },
    ...CAT_SUBTLE_TOKENS,
  },
  solid: {
    neutral: { bg: 'var(--color-neutral-9)', text: 'var(--inverse-fg)' },
    ...CAT_SOLID_TOKENS,
  },
}

// ── Icon size: round to nearest even, ≈ 60% ──
function getIconSize(avatarSize: number): number {
  return Math.round((avatarSize * 0.6) / 2) * 2
}

// ── Text fallback: first character(取完整的字:charAt 會把 emoji、罕用字切成半個,畫成壞字)──
function getInitial(text: string): string {
  return Array.from(text.trim())[0]?.toUpperCase() ?? ''
}

// DS 預設文案(中文;lib/i18n/README.md「Fallback chain」3)—— 未讀數走 `badgeAriaLabel` → I18nProvider `avatar.badgeAriaLabel`、
// 名字走 `alt` → I18nProvider `avatar.hoverTriggerLabel`。
// 2026-10-20 前是英文 `N unread` / `View profile`(獨立驗證 OV-10 同族:DS 預設文案語言)。
const defaultBadgeLabel = (count: number) => `${formatCount(count)} 則未讀`
/** 帶 hoverCard 但沒給 alt 時,可聚焦頭像的讀屏名稱 */
const DEFAULT_HOVER_TRIGGER_LABEL = '查看個人資訊'

// 狀態點的五種形狀與顏色(presence token)住在 `./avatar-presence.tsx`(`@internal`,ProfileCard 狀態列共用同一份;
// avatar.spec.md「Status 形狀(五態)」,BL-425)。2026-12-19 前這裡是一張四色表、點只是一個實心圓。

// ── useDocumentTheme(2026-04-23;M3 Portal 逃脫防線,scope verified 2026-04-25)──
// 讀 `<html data-theme>` 並 observe mutation。用於 Avatar hoverCard ProfileCard:
// Portal 後的 HoverCardContent 會繼承 trigger subtree theme(如 OverflowIndicator
// dark tooltip 內部),造成 ProfileCard 被污染成 dark。顯式 bind app-level theme
// 確保 ProfileCard 永遠跟 app 本身 theme 一致(light-in-light-app / dark-in-dark-app)。
//
// 範圍 audit 2026-04-25:觀察對象是 `document.documentElement` 自有 DOM,非 3rd-party
// lib 內部(不屬 M2 scope);attributeFilter 限定 `data-theme` 單一 attr,re-render 成本
// 為每次全站 theme 切換 × Avatar 數量,可接受。
function useDocumentTheme(): string | null {
  const [theme, setTheme] = React.useState<string | null>(() =>
    typeof document !== 'undefined' ? document.documentElement.getAttribute('data-theme') : null,
  )
  React.useEffect(() => {
    if (typeof document === 'undefined') return
    const root = document.documentElement
    const update = () => setTheme(root.getAttribute('data-theme'))
    update()
    const obs = new MutationObserver(update)
    obs.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
    return () => obs.disconnect()
  }, [])
  return theme
}

// ── 頭像堆疊(avatar stack)—— 疊在一起時怎麼分開(SSOT,2026-09-26 採用 Primer 的挖空做法,待辦總帳 L3 / R21)──
//
// 規格:avatar.spec.md「頭像堆疊(疊在一起時)」段。這裡只放機制,不重述理由。
//
// **挖空,不是外圈**:後面那顆被前面那顆蓋住的地方,連同外面一圈縫,整片從畫面上拿掉。
// 縫裡露出的是**真正在後面的東西**(畫布 / 唯讀欄位 / 滑過的表格列 / 深色欄位),所以:
//   - 半透明的底色(neutral `--muted`、深色主題的彩色淡底、+N)不會再疊在別人身上透出下面那顆;
//   - 不必猜「後面是什麼顏色」—— 舊做法 `ring-2 「ring-[var(--surface)]」` 寫死 `--surface`,
//     深色主題它自己是半透明(變成一道亮月牙),唯讀欄位 / 滑過列上又變成一圈白邊。
// 一手出處:GitHub Primer AvatarStack(@primer/react 38.40.0,`AvatarStack.module.css` L168-L194:
//   第 2 顆起 `mask-composite: exclude` + 圓形 `radial-gradient` 遮罩,挖掉「前一顆的圓 + `--avatar-border-width`」)
//   https://github.com/primer/react/blob/%40primer/react%4038.40.0/packages/react/src/AvatarStack/AvatarStack.module.css#L168-L194
//   本 DS 用**單層** radial-gradient 表達同一個幾何(圓內透明、圓外保留),不需要 mask-composite。
//
// **結構契約**(每一處堆疊都照這個長相;+N 算最後一項,同尺寸):
//   堆疊列(AVATAR_STACK_CLASS)> 每一項(item,兄弟節點;AVATAR_STACK_ITEM_CLASS + avatarStackItemStyle,第一項最上層)
//     > 擁有者(Avatar `stacked` 的最外層 / OverflowIndicator circle 的觸發點,帶 `data-avatar-stack`)> 圓(被挖的那一層)
//   - 挖空只掛在「圓」那一層,**不掛在擁有者上**:擁有者身上畫的是全域 `:focus-visible` 外描邊,
//     遮罩會把畫在 border box 外面的焦點框整圈裁掉(CSS Masking:mask 以外的區域不繪製)。
//   - 何時挖由結構決定:所在那一項**前面有一個看得見的堆疊項目**才挖 —— 第一項不挖;
//     Combobox 量寬時被 `hidden` 掉的項目不算。所以 PersonAvatarTag(拿不到自己是第幾顆)也能正確。
//
// 以下匯出都標 `@internal`:DS 內部的堆疊(MultiPersonDisplay / PersonAvatarTag / OverflowIndicator / story)用,
// 不進 root barrel;consumer 要顯示多人時用 PeoplePicker 檢視模式,自組時經 subpath 包裝後使用
// (ui-development.md「符號級 @internal 排除」)。未來 Avatar.Group 會把這段收進元件(overflow-indicator.spec.md)。
/**
 * @internal
 * 第 2 項起往左疊的量。CSS 雙生:`components/Avatar/avatar.css` `--avatar-stack-overlap`(2026-11-11 從 uiSize.css 搬來;class 字串裡用它;
 * 這個數字給量寬與遮罩幾何用),兩邊相等由 scripts/tools/token-twin-invariant.mjs 鎖住。
 */
export const AVATAR_STACK_OVERLAP_PX = 2
/**
 * @internal
 * 縫寬 = DS 通用的「疊在一起的兩樣東西」之間的縫(`tokens/uiSize/stack-gap.ts`;全域焦點框的 outline-offset、
 * 狀態圓點 / 計數徽章 / 移除 × 的挖空縫、上傳列進度條的縫、步驟條外圈的縫都是它)。
 * 2026-04-02 起舊外圈的寬度(`ring-2`)也是 2px,白底上看起來與舊版相同。
 * Primer 是 1px(`--avatar-border-width: 1px`,`AvatarStack.module.css` L3)——選 2px 是 AI 推導,理由見 avatar.spec.md「頭像堆疊」段。
 */
export const AVATAR_STACK_GAP_PX = STACK_GAP_PX

// ── 疊在頭像上的東西(狀態圓點 / 計數徽章 / 移除 ×)—— 同樣挖空,不畫外圈(2026-09-26,待辦總帳 N49)──
//
// 舊做法是在圓點 / 徽章上畫一圈 `box-shadow` 當「縫」,顏色寫死 `var(--surface-raised, var(--canvas))`:
// 淺色兩者都是白、看不出問題;深色 `--surface-raised` 是不透明的 #1F1F1F,頭像放在頁面(#0A0A0A)、半透明卡片、
// 滑過的列上時,那一圈都是一道跟底不同色的灰邊(實測 2026-09-26,步驟條外圈同一種病、當天已改)。
// 挖空 = 把圓點 / 徽章底下連同外面一圈縫從「圓」那一層拿掉,露出真正在後面的東西 —— 與上方頭像堆疊同一個原則。
//
// 做法:圓那一層的 `mask-image` 疊多層,每一層一個形狀,用 `mask-composite` 合成:
//   - 「留下圓外」層(狀態圓點、移除 ×):圓內透明、圓外保留 → 與下面的結果取交集(intersect);
//   - 徽章是膠囊,不能用一個漸層畫:先把「左圓 ∪ 右圓 ∪ 中間矩形」畫成洞(add),再從整張(subtract)扣掉;
//     矩形 = 直帶 ∩ 橫帶(兩個 linear-gradient 取交集)。
// 合成順序由下往上(CSS Masking 1 §「mask-composite」:每一層與它下面所有層的合成結果做運算)。
// 堆疊的挖空(`--avatar-stack-cutout`)另由結構選擇器決定要不要掛,所以分成兩個 class 字串:
// 只有自己的挖空 / 堆疊 + 自己的挖空(後者選擇器命中時蓋過前者)。
/** @internal 移除 × 的幾何(person-display.tsx AvatarDismissOverlay 用同一組畫 ×,這裡用來挖它底下的洞:自己那顆與緊鄰的下一項)。 */
export const AVATAR_DISMISS_OVERLAY_PX = { top: -1, right: -4, size: 12 } as const
/**
 * @internal 自己的挖空(狀態圓點 / 徽章 / 移除 ×)的 class。移除 × 的洞平常半徑為 0(看不出來),
 * 標籤被滑過或鍵盤焦點在標籤內時(`group/avatar`,與 × 本身顯示的條件相同)才打開 —— 洞的半徑經
 * `--avatar-dismiss-on`(0 / 1)乘進去(`dismissCutoutCircle`),class 裡不寫數字。
 * 鍵盤那一條用 `group-has-[:focus-visible]`,不用 focus-within:滑鼠點過頭像也會讓 focus-within 成立,洞會一直開著直到焦點離開
 * (與 PeoplePicker `person-display.tsx` AvatarDismissOverlay 的 × 成對;規則同 item-anatomy.tsx `SUFFIX_HOVER_REVEAL_BY_GROUP`)。
 */
export const AVATAR_OWN_CUTOUT_CLASS =
  '[mask-image:var(--avatar-own-cutout)] [mask-composite:var(--avatar-own-composite)] [--avatar-dismiss-on:0] group-hover/avatar:[--avatar-dismiss-on:1] group-has-[:focus-visible]/avatar:[--avatar-dismiss-on:1]'
/** @internal 堆疊 + 自己的挖空(結構選擇器同 `AVATAR_STACK_CUTOUT_CLASS`)。 */
export const AVATAR_STACK_OWN_CUTOUT_CLASS =
  'avatar-stack-own-cutout'

/** 圓外保留(圓內透明);±0.25px 過渡 = 邊緣反鋸齒,不改變縫寬。 */
const keepOutsideCircle = (cx: string, cy: string, r: string) =>
  `radial-gradient(circle at ${cx} ${cy}, transparent calc(${r} - 0.25px), #000 calc(${r} + 0.25px))`
/** 圓內為洞(圓內不透明、圓外透明);給 subtract 用。 */
const holeCircle = (cx: string, cy: string, r: string) =>
  `radial-gradient(circle at ${cx} ${cy}, #000 calc(${r} - 0.25px), transparent calc(${r} + 0.25px))`

/** 移除 × 的洞:× 的圓 + 通用縫。`cx` = 圓心離這一層左緣多遠。自己那顆與緊鄰的下一項挖同一個圓,只差從哪一顆的左緣算、怎麼開關。 */
const AVATAR_DISMISS_HOLE_R = `${AVATAR_DISMISS_OVERLAY_PX.size / 2 + STACK_GAP_PX}px`
const dismissCutoutCircle = (cx: string, r: string) =>
  keepOutsideCircle(cx, `${AVATAR_DISMISS_OVERLAY_PX.top + AVATAR_DISMISS_OVERLAY_PX.size / 2}px`, r)

/**
 * @internal
 * 算出自己的挖空遮罩。所有座標相對於「圓」那一層(與最外層同大),用 `100%` 表示右 / 下緣,fill 模式也成立。
 *   - 狀態圓點:洞的中心 = 點的中心,離右 / 下緣各 insetPx + 直徑 / 2(insetPx 只從 avatar-presence.tsx `presenceDotInsetOnAvatar` 來:
 *     圓形頭像落在圓周 45°、方形貼右下直角;avatar.spec.md「Status dot 尺寸與比例」),直徑 sizePx,縫 gapPx。
 *   - 移除 ×:`AVATAR_DISMISS_OVERLAY_PX`(右上,凸出 4px),縫 = 通用縫;半徑乘 `--avatar-dismiss-on`。
 *   - 計數徽章:`-top-1 -right-1`(各凸出 4px)的膠囊,寬高由 ResizeObserver 量(字數不同寬度不同),縫 = 通用縫。
 * 回 `null` = 沒有任何東西疊在上面,不掛遮罩(照舊)。
 */
export function avatarOverlayCutout({ dot, dismiss, badge }: {
  dot?: { sizePx: number; gapPx: number; insetPx: number }
  dismiss?: boolean
  badge?: { widthPx: number; heightPx: number } | null
}): { image: string; composite: string } | null {
  const keeps: string[] = []
  if (dot) {
    const c = `calc(100% - ${dot.insetPx + dot.sizePx / 2}px)`
    keeps.push(keepOutsideCircle(c, c, `${dot.sizePx / 2 + dot.gapPx}px`))
  }
  if (dismiss) {
    const { right, size } = AVATAR_DISMISS_OVERLAY_PX
    keeps.push(dismissCutoutCircle(`calc(100% - ${right}px - ${size / 2}px)`, `calc(${AVATAR_DISMISS_HOLE_R} * var(--avatar-dismiss-on))`))
  }
  const layers = [...keeps]
  const ops = keeps.map(() => 'intersect')
  if (badge && badge.widthPx > 0 && badge.heightPx > 0) {
    const { widthPx: w, heightPx: h } = badge
    const top = -4, right = -4, g = STACK_GAP_PX  // `-top-1 -right-1` = 各凸出 4px(Tailwind spacing 1 = 4px)
    const cy = `${top + h / 2}px`, r = `${h / 2 + g}px`
    const xL = `calc(100% - ${right}px - ${w}px + ${h / 2}px)`, xR = `calc(100% - ${right}px - ${h / 2}px)`
    const full = 'linear-gradient(#000 0 0)'
    const left = holeCircle(xL, cy, r), rightC = holeCircle(xR, cy, r)
    const bandX = `linear-gradient(to right, transparent ${xL}, #000 ${xL}, #000 ${xR}, transparent ${xR})`
    const bandY = `linear-gradient(to bottom, transparent ${top - g}px, #000 ${top - g}px, #000 ${top + h + g}px, transparent ${top + h + g}px)`
    layers.push(full, left, rightC, bandX, bandY)
    ops.push('subtract', 'add', 'add', 'intersect')
  }
  if (layers.length === 0) return null
  return { image: layers.join(', '), composite: ops.length ? ops.join(', ') : 'add' }
}

/**
 * @internal
 * 挖空遮罩:把「左邊那顆(同尺寸的圓)+ 一圈縫」從這一層挖掉。sizePx = 堆疊裡每顆的直徑。
 */
export function avatarStackCutoutImage(sizePx: number): string {
  const edge = sizePx / 2 + AVATAR_STACK_GAP_PX
  const centerX = AVATAR_STACK_OVERLAP_PX - sizePx / 2
  // ±0.25px 的過渡 = 邊緣反鋸齒(DPR 2 下 1 個裝置像素),不改變縫寬
  return `radial-gradient(circle at ${centerX}px 50%, transparent ${edge - 0.25}px, #000 ${edge + 0.25}px)`
}

/**
 * @internal
 * 被挖那一層(圓)的 className + style。className 是字面值(Tailwind 要能掃到),
 * 幾何只從上方兩個常數來(經 CSS 變數 `--avatar-stack-cutout` 傳入),不在 class 字串裡重寫數字。
 * 選擇器與遮罩宣告住 avatar.css(有名字的 utility:寫成任意值時整串會在樣式檔裡寫兩次)。
 * `-webkit-mask-image` 由 Tailwind v4 的 Lightning CSS 自動補(建置產物實測兩個屬性都在)。
 * 前面那一項裡要是**頭像**才挖,不能是另一顆 +N:+N 一定是堆疊的最後一項(上方結構契約),所以既有堆疊都不受影響;
 * 不加這一條的話,好幾顆單獨的 +N 各放在相鄰的格子裡(例:表格一列),第二顆起會被當成接在前一顆後面而挖掉一塊
 * (overflow-indicator.spec.md「單獨出現的 circle `+N` 不挖」)。
 */
export const AVATAR_STACK_CUTOUT_CLASS =
  'avatar-stack-cutout [mask-composite:var(--avatar-stack-composite,add)]'
/**
 * @internal
 * 前一項的移除 × 顯示時,這一項也讓出它的縫:× 凸出自己那顆 4px、壓到這一項,只從自己那顆挖的話這兩樣東西貼在一起
 *(規則與出處:avatar.spec.md「編輯態人員標籤的移除 ×」)。由結構決定:前一項裡有 ×(`data-collection-remove`),
 * 而且被滑過或鍵盤焦點在裡面(與 × 自己顯示的條件成對:person-display.tsx AvatarDismissOverlay、`AVATAR_OWN_CUTOUT_CLASS`)。
 * 收進 +N 的那幾位 `hidden` 排在最後一顆與 +N 之間 → 後半條:後面接著 hidden 時,看得見的下一項就是 +N。
 * 平常不加這一層:多疊一層遮罩會讓圓的邊緣反鋸齒差一點點,沒滑過時一個像素都不能變。
 * `--avatar-stack-cutout` 的後備值 = 整張留著:疊在圓上面的字(`AVATAR_STACK_LABEL_CUTOUT_CLASS`)沒有左邊那顆的洞,只剩 × 的。
 */
export const AVATAR_STACK_PREV_DISMISS_CLASS =
  'avatar-stack-prev-dismiss'
/**
 * @internal
 * 疊在圓上面的字(「+N」)那一層:只讓前一項的 ×,不讓左邊那顆頭像的縫 —— 字置中時最寬的「9+」左緣剛好碰到那道縫,一起挖會缺一欄。
 * 跟圓那一層是兄弟、同大;平常沒有遮罩。搭配 `AVATAR_STACK_PREV_DISMISS_CLASS` 與 `AVATAR_STACK_LABEL_CUTOUT_STYLE`。
 */
export const AVATAR_STACK_LABEL_CUTOUT_CLASS =
  '[mask-image:var(--avatar-stack-mask,none)] [mask-composite:var(--avatar-stack-composite,add)]'
/** @internal 字那一層的 style:只有左邊那顆的 × 這一個洞(圓心從左邊那顆的右緣換算成從這一項的左緣算,這一項往左疊了 AVATAR_STACK_OVERLAP_PX)。 */
export const AVATAR_STACK_LABEL_CUTOUT_STYLE = {
  '--avatar-prev-dismiss-cutout': dismissCutoutCircle(`${AVATAR_STACK_OVERLAP_PX - AVATAR_DISMISS_OVERLAY_PX.right - AVATAR_DISMISS_OVERLAY_PX.size / 2}px`, AVATAR_DISMISS_HOLE_R),
} as React.CSSProperties
/** @internal 圓那一層的 style(兩個洞:左邊那顆、左邊那顆的 ×),搭配 `AVATAR_STACK_CUTOUT_CLASS` 與 `AVATAR_STACK_PREV_DISMISS_CLASS`。 */
export function avatarStackCutoutStyle(sizePx: number): React.CSSProperties {
  return { ['--avatar-stack-cutout' as string]: avatarStackCutoutImage(sizePx), ...AVATAR_STACK_LABEL_CUTOUT_STYLE }
}

/**
 * @internal
 * 堆疊列(每一項的父層)。`isolate` = 疊放順序只在這一列裡比,不跟頁面上其他層(黏住的表頭等)比;
 */
export const AVATAR_STACK_CLASS = 'isolate'
/**
 * @internal
 * 每一項(item)的外層 className + style(`avatarStackItemStyle`):
 *   - 第 2 項起往左疊 `AVATAR_STACK_OVERLAP_PX`;
 *   - 越前面越上層(第一顆在最上面,+N 在最下面)—— 重疊那 2px 滑過時開的是看得到的那顆(上面那顆)的名片;
 *   - 裡面有東西拿到鍵盤焦點(`:focus-visible`)時整項升到最上層:焦點框往外畫(focus-canonical.md「疊層/徽章不算鄰居」),
 *     不升的話左半圈會被上面那顆蓋住。對齊 SegmentedControl `focus-visible:z-20`「讓往外長的框壓在相鄰 item 之上」。
 * count = 項目總數(含 +N)。
 */
export const AVATAR_STACK_ITEM_CLASS =
  'relative inline-flex z-[var(--avatar-stack-z)] has-[:focus-visible]:z-[var(--avatar-stack-z-focus)]'
/** @internal 每一項的 style,搭配 `AVATAR_STACK_ITEM_CLASS`(說明見上)。 */
export function avatarStackItemStyle(index: number, count: number): React.CSSProperties {
  return {
    marginLeft: index > 0 ? -AVATAR_STACK_OVERLAP_PX : undefined,
    ['--avatar-stack-z' as string]: count - index,
    ['--avatar-stack-z-focus' as string]: count + 1,
  }
}

// ── Component ──

export interface AvatarProps extends React.HTMLAttributes<HTMLDivElement> {
  /** 尺寸：number (px) 或 'fill'（填滿父容器，由父層決定大小）。預設 32 */
  size?: number | 'fill'
  /** 形狀：circle（人物）或 square（實體），預設 circle */
  shape?: 'circle' | 'square'
  /** 圖片 URL */
  src?: string
  /** 替代文字（圖片失敗時取首字作 fallback） */
  alt?: string
  /** Icon 模式（LucideIcon） */
  icon?: LucideIcon
  /** Icon / text fallback 的背景色，預設 neutral */
  color?: ColorKey
  /** 深底模式（色相 = step-6 背景 + on-emphasis 配對前景；白字對比低於綠色的 hue（目前 yellow/amber/lime）用深字 --on-emphasis-dark，其餘色相白字；neutral = --color-neutral-9 背景 + --inverse-fg 文字），預設 false */
  solid?: boolean
  /**
   * 在線狀態指示器(presence),顯示在 avatar **右下角**。五種狀態各一個形狀、顏色不變(avatar.spec.md「Status 形狀(五態)」):
   * `online` 綠底白勾 / `busy` 實心 / `do-not-disturb` 忙碌的顏色加一條白橫槓 / `away` 黃底深色時鐘 / `offline` 灰色空心圈加叉。
   * 位置語義:右下 = "此人的 presence"(使用者聚焦於「這個人是誰 + 現在 在不在」)。
   * 點本身不念(`aria-hidden`):狀態文字由 `alt` 帶(avatar.spec.md「A11y 預設」)。
   */
  status?: PresenceStatus
  /**
   * 未讀 / 通知計數 badge,顯示在 avatar **右上角**。
   * 位置語義:右上 = "關於此對話的新事件數量"(使用者聚焦於「有多少未處理」);
   * 與右下的 presence 共存不衝突(不同角、不同語義)。
   * `> 99` 自動顯示 "99+"(交給內部 Badge 的 `max` 行為)。
   */
  badgeCount?: number
  /**
   * badgeCount overlay 的 aria-label override(i18n)。預設 `${badgeCount} 則未讀`(DS 預設文案 = 中文,lib/i18n/README.md「Fallback chain」3;
   * 2026-10-20 前是英文 `N unread`,獨立驗證 OV-10 同族);consumer 傳此 prop 換語言(對齊 `Notice` dismissAriaLabel pattern,a11y/i18n),
   * 或經 I18nProvider `avatar.badgeAriaLabel: (count) => string` 全站換。

   */
  badgeAriaLabel?: string
  /**
   * 傳入 HoverCard 內容（如 ProfileCard），hover avatar 時自動顯示。
   * 只有人員 avatar 需要傳；實體 avatar（專案、組織）不傳。
   */
  hoverCard?: React.ReactNode
  /**
   * 這顆頭像是頭像堆疊裡的一項(avatar.spec.md「頭像堆疊(疊在一起時)」)。
   * true → 最外層帶 `data-avatar-stack`,圓那一層被左邊那顆蓋住的地方 + 2px 縫整片挖掉;
   * 第一顆(前面沒有看得見的堆疊項目)不挖。只在固定尺寸(`size` 為數字)時生效。
   */
  stacked?: boolean
  /**
   * @internal
   * 編輯態人員標籤的移除 ×(person-display.tsx AvatarDismissOverlay)浮在這顆頭像右上;
   * 標籤被滑過 / 焦點在標籤內時(`group/avatar`,與 × 顯示的條件相同)把 × 底下連縫從圓上挖掉。
   */
  dismissCutout?: boolean
}

// ── 疊在頭像上的東西:在線點、計數徽章、移除 × 的洞 ──
// 頭像的主體(createAvatar)只有一份,疊什麼由呼叫端給的 hook 決定:公開的 Avatar 給 `useAvatarOverlays`;
// 選單列那種只收 AvatarData(圖、名字、顏色、滑過卡)的頭像給 `useNoOverlays`,打包時就不會把徽章與狀態點一起帶進去(BL-1365)。
/** 疊在圓上面的節點(沒有 = 最外層不必當定位的基準)、未讀數的讀屏字、圓那一層要挖的洞(class 與變數) */
type AvatarOverlays = [nodes?: React.ReactNode, badgeName?: string | false, cutoutClass?: (string | false)[] | null, cutoutStyle?: React.CSSProperties | null]

type UseOverlays = (
  props: AvatarProps, shape: 'circle' | 'square', isFill: boolean, numSize: number, isStackItem: boolean, circleRef: React.RefObject<HTMLDivElement | null>, wrapped: boolean,
) => AvatarOverlays

const NO_ELEMENT: React.RefObject<HTMLElement | null> = { current: null }
/**
 * 量一個元素的外框,大小變了再量;沒有元素 = null。`redo` / `wrapped` 變了就重新掛:元素可能換了一顆 ——
 * 名片晚到、表格開始或停止捲動時,最外層在「包著 HoverCard」與「沒包」之間切換,React 會整棵換新,觀察器留在舊節點上就再也不會動。
 */
function useMeasured(ref: React.RefObject<HTMLElement | null>, wrapped: boolean, redo?: unknown) {
  const [box, setBox] = React.useState<{ widthPx: number; heightPx: number } | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') { setBox(null); return }
    const measure = () => {
      // 先讀好再存:更新函式 React 可能晚點才執行,那時元素已經被換掉或藏起來,會讀到 0
      const next = { widthPx: el.offsetWidth, heightPx: el.offsetHeight }
      setBox((prev) => prev && prev.widthPx === next.widthPx && prev.heightPx === next.heightPx ? prev : next)
    }
    measure()
    // 整塊藏起來時不量,留著藏之前的:不然切回來第一格先照 0 畫 —— 點變小、位置跑掉,徽章的挖空不見(BL-1373 同族)
    const obs = new ResizeObserver(whenLaidOut(el, measure))
    obs.observe(el)
    return () => obs.disconnect()
  }, [ref, wrapped, redo])
  return box
}

const useAvatarOverlays: UseOverlays = ({ status, badgeCount, badgeAriaLabel, dismissCutout }, shape, isFill, numSize, isStackItem, circleRef, wrapped) => {
  // 讀屏字:prop → I18nProvider `avatar.*` → DS 預設
  const { t } = useI18n()
  // Status dot 尺寸 = 頭像 × 0.28 夾 8–28(avatar.spec.md「Status dot 尺寸與比例」;算法只住 avatar-presence.tsx presenceDotSizeOnAvatar)。
  // fill 模式的直徑由父容器決定、render 時不知道:量圓那一層的寬再套同一條(同下方計數徽章用 ResizeObserver 量盒子);
  // 量到之前(伺服器渲染、第一次 layout 前)照 fill 的基準 numSize 算。
  const circleBox = useMeasured(isFill && status ? circleRef : NO_ELEMENT, wrapped)
  const dotAvatarPx = (isFill && circleBox?.widthPx) || numSize
  const dotSize = presenceDotSizeOnAvatar(dotAvatarPx)
  // 點放在哪(外框離右 / 下緣幾 px):圓形頭像中心在圓周 45°、方形貼右下直角(avatar.spec.md「Status dot 尺寸與比例」**位置**;
  // 算法只住 avatar-presence.tsx presenceDotInsetOnAvatar)。點與下方挖空遮罩讀同一個值。fill 用量到的直徑(同上)。
  const dotInset = presenceDotInsetOnAvatar(dotAvatarPx, dotSize, shape)
  // 圓點與頭像之間的縫 = DS 通用縫;dotSize ≥ 12 時多 1px 保持視覺比例(avatar.spec.md「Status dot 尺寸與比例」)。
  // 縫是**挖空**露出真正的底,不是畫一圈(上方「疊在頭像上的東西」段)。
  const dotGap = dotSize >= 12 ? STACK_GAP_PX + 1 : STACK_GAP_PX
  // 計數徽章是膠囊、寬度隨字數變 —— 量它的盒子才知道要挖多大的洞
  const hasBadge = typeof badgeCount === 'number' // 0 也算有:不畫徽章,但最外層照樣當定位的基準
  const showBadge = hasBadge && badgeCount > 0
  const badgeName = showBadge && (badgeAriaLabel ?? t('avatar', 'badgeAriaLabel', defaultBadgeLabel)(badgeCount))
  const badgeRef = React.useRef<HTMLSpanElement>(null)
  const badgeBox = useMeasured(badgeRef, wrapped, showBadge && badgeCount)
  const ownCutout = avatarOverlayCutout({
    dot: status && { sizePx: dotSize, gapPx: dotGap, insetPx: dotInset },
    dismiss: dismissCutout,
    badge: showBadge ? badgeBox : null,
  })

  return [
    status || hasBadge ? (
      <>
        {/* Status dot:bottom-right,中心落在 circle avatar 圓周 45° / square avatar 貼右下直角(right / bottom = dotInset,
            只從 avatar-presence.tsx presenceDotInsetOnAvatar 來);
            五種形狀畫在 `./avatar-presence.tsx`(avatar.spec.md「Status 形狀(五態)」)。
            與頭像之間的縫是從圓上挖出來的(上方「疊在頭像上的東西」段),圓點本身不畫外圈 —— 離線的空心圈中間因此露出真正的頁面底。
            a11y:`aria-hidden`,狀態由 consumer 寫進 `alt`(avatar.spec.md「A11y 預設」),
            避免多 `role="status"` 造成 screen reader 洪水 */}
        {status && (
          <PresenceDotShape status={status} sizePx={dotSize} className="absolute" style={{ right: dotInset, bottom: dotInset }} />
        )}
        {/* Count badge:top-right(chat 未讀 / 通知計數)。消費 DS Badge(critical variant);
            與頭像之間的縫同樣從圓上挖出來(外層 span 供 ResizeObserver 量膠囊的寬高) */}
        {showBadge && (
          <span ref={badgeRef} className="absolute -top-1 -right-1 inline-flex">
            <Badge
              variant="critical"
              count={badgeCount}
              max={99}
              aria-label={badgeName as string}
            />
          </span>
        )}
      </>
    ) : null,
    badgeName,
    ownCutout && [AVATAR_OWN_CUTOUT_CLASS, isStackItem && AVATAR_STACK_OWN_CUTOUT_CLASS],
    ownCutout && { ['--avatar-own-cutout' as string]: ownCutout.image, ['--avatar-own-composite' as string]: ownCutout.composite },
  ]
}

const useNoOverlays: UseOverlays = () => []

/** 把頭像包進「滑過開的卡片」。單獨一支,由 createAvatar 的呼叫端給:從不帶卡片的頭像不給它,打包時就不會把整套滑過卡帶進去(BL-1365) */
type InCard = (avatar: React.ReactElement, card: React.ReactNode, appTheme: ReturnType<typeof useDocumentTheme>) => React.ReactElement
const inHoverCard: InCard = (avatar, card, appTheme) => (
  <HoverCard openDelay={MOTION_DELAY_RICH_MS} closeDelay={MOTION_DELAY_CLOSE_MS}>
    <HoverCardTrigger asChild>
      {avatar}
    </HoverCardTrigger>
    {/* HoverCardContent canonical(2026-04-23):
        - 無 inner padding(consumer ProfileCard 自帶 `px-4 py-3` chrome)
        - `overflow-hidden` + `rounded-lg` → child(ProfileCard)圓角裁切
        - **這裡不另設 max-height**:HoverCardContent 本身已夾到可用高,ProfileCard 也自己讀同一個
          `OVERLAY_AVAILABLE_HEIGHT`(tokens/elevation/overlay-geometry.ts)自約束高度 + 內部 ScrollArea 處理捲動
        - `data-theme={appTheme}`:ProfileCard 永遠跟隨 **app-level theme**(從 `<html data-theme>`
          動態讀),不受 trigger subtree theme 污染。範例:Avatar 位於 OverflowIndicator 的 dark
          tooltip 內,其 Portal 會繼承該 subtree dark theme → ProfileCard 變全黑。顯式設回 app theme
          確保 ProfileCard 永遠 light-in-light-app / dark-in-dark-app。
        - 外殼 = hover-card.tsx `HOVER_CARD_SURFACE_CLASS`(亮色卡片殼的唯一住所;含字色 —— 換了 data-theme 的那一層要重新解析 color,
          同 alert.tsx「data-theme 必須搭配 text-foreground」;裁切圓角由 HoverCardContent 本身的 overflow-hidden 負責)。 */}
    <HoverCardContent
      data-theme={appTheme ?? undefined}
      className={HOVER_CARD_SURFACE_CLASS}
    >
      {card}
    </HoverCardContent>
  </HoverCard>
)

// 2026-05-13 (a) perf fix part-2(per codex Layer C Roadmap rich-cell dominant + user 拍 Path (a)):
// `React.memo` wrap forwardRef Avatar — Roadmap 13 columns 含 person/multiPerson,每 row 多 avatar
// × HoverCard subtree + useDocumentTheme observer = 重渲染 hotspot。memo shallow-equal props,
// HoverCard / themeRef stable across scroll 時 skip re-render。對齊 codex Profile Plan step 5
// (filter Avatar/PeoplePicker/FieldSurfaceProvider remounts)。
// code-quality-allow: long-function — size × shape × color × solid × status × badgeCount × hoverCard × img-fallback 多軸 prop 組合,拆 sub-fn 會跨 fn 傳 imgError state + isTableScrolling observer 結果(2026-11-21 複查仍成立:主體約 170 行,各軸的契約見 avatar.spec.md)
function createAvatar<P extends AvatarProps>(useOverlays: UseOverlays, inCard: InCard | null): React.MemoExoticComponent<React.ForwardRefExoticComponent<P & React.RefAttributes<HTMLDivElement>>> {
  const AvatarInner = React.forwardRef<HTMLDivElement, P>((avatarProps, ref) => {
    const { size = 32, shape = 'circle', src, alt, icon: Icon, color = 'neutral', solid = false, status: _status, badgeCount: _badgeCount, badgeAriaLabel: _badgeAriaLabel, hoverCard, stacked = false, dismissCutout: _dismissCutout, className, style, ...props }: AvatarProps = avatarProps
    const [imgError, setImgError] = React.useState(false)
    // 2026-07-05 D4:imgError 隨 src 變更 reset — 原 state 首次 onError 後永久 true,consumer 之後
    // 換有效新 src(重傳頭像 / signed URL 刷新)時 showImage 永遠 false,<img> 不再掛載 → 新圖
    // 永不嘗試載入、終身卡 initials fallback。React 官方 adjust-state-on-prop-change 寫法
    //(render-time derived reset,較 useEffect 少一輪 render);換 src 就重設。
    const [prevSrc, setPrevSrc] = React.useState(src)
    if (prevSrc !== src) {
      setPrevSrc(src)
      setImgError(false)
    }
    const documentTheme = useDocumentTheme()
    const isTableScrolling = useTableIsScrolling()
    // 讀屏字:prop → I18nProvider `avatar.*` → DS 預設
    const { t } = useI18n()
    const hoverTriggerLabel = alt ?? t('avatar', 'hoverTriggerLabel', DEFAULT_HOVER_TRIGGER_LABEL)
    // 名字接未讀數的接字(BL-087 miss158-11):修前寫死英文逗號加空白「, 」接兩段中文;中文照 DS 其他讀屏句的「，」(例 Calendar `todayPrefix`「今天，」),英文字表給「, 」
    const nameWithBadge = t('avatar', 'nameWithBadge', (name: string, badge: string) => `${name}，${badge}`)
    // 2026-05-13 R3.5(per codex Q3 verdict + user 拍「想盡辦法 auto-handle prereq」):
    // Avatar self-dim when in disabled Field wrapper context(取代既有 wrapper opacity-disabled blanket
    // 逃生艙 — color.spec.md「兩種 disabled 策略:何時用哪個」specific-disabled-color canonical)。
    // Scope:`useResolvedFieldDisabled()`(= fieldCtx.disabled,涵蓋 <Field disabled> 與 <Field mode="disabled">),標準 Field
    // 家族 wrapper disabled 時才 dim;**沒包在 Field wrapper 內的 standalone Avatar**(ProfileCard / FileItem /
    // HoverCard / Dialog 等 display 場景)**不變淡** —— 那些場景沒有「停用的欄位」可以跟【AI 推導 2026-11-16:讀行為推出來的理由,原文只寫了相容】。對齊 avatar.spec.md「Avatar 在 disabled
    // 元件內 host-controlled opacity」canonical — 升級成「Avatar self-managed via fieldCtx」。
    // 2026-06-08 SSOT:欄位內 Avatar 跟隨 <Field disabled>/<Field mode="disabled"> 變淡(fieldCtx-scoped,cell 無 fieldCtx → 不影響)
    const isDisabledInField = useResolvedFieldDisabled()
    const isFill = size === 'fill'
    // Fill 模式下 icon 用 60% 寬高、text 用 50cqi（container query inline-size）；
    // 數字模式下用既有 px 計算
    const numSize = isFill ? 32 : (size as number)
    const colors = COLOR_MAP[solid ? 'solid' : 'subtle'][color] ?? COLOR_MAP.subtle.neutral
    // 2026-07-14 dim-20 修:inline style 不能用 rounded-* class,但可消費 radius token
    // (radius.spec.md「四檔」:方形頭像是一般元件 = md 4px;「禁止事項」禁硬寫值;
    // token 改值 Avatar 跟隨 — M17 SSOT 傳播)。
    const radius = shape === 'circle' ? 'var(--radius-full)' : 'var(--radius-md)'
    // 決定內容
    const showImage = src && !imgError
    const showIcon = !showImage && (Icon || (!alt))
    const showText = !showImage && !Icon && alt
    const FallbackIcon = Icon ?? User
    const circleRef = React.useRef<HTMLDivElement>(null)
    // 頭像堆疊(上方「頭像堆疊」段):挖空掛在這一層(圓),不掛在最外層 —— 焦點框畫在最外層。
    const isStackItem = stacked && !isFill
    const wrapped = !!hoverCard && !isTableScrolling
    const [overlayNodes, badgeName, cutoutClass, cutoutStyle] = useOverlays(avatarProps, shape, isFill, numSize, isStackItem, circleRef, wrapped)
    const avatarEl = (
      <div
        ref={circleRef}
        className={cn(
          'inline-flex items-center justify-center shrink-0 overflow-hidden select-none',
          isFill && 'w-full h-full',
          // 2026-05-13 R3.5 self-dim:Avatar 在 disabled Field wrapper context 內自 dim
          // (取代 field-wrapper.tsx default/bare/naked disabled blanket opacity-disabled 逃生艙)
          isDisabledInField && 'opacity-disabled',
          isStackItem && !cutoutClass && AVATAR_STACK_CUTOUT_CLASS,
          cutoutClass,
          isStackItem && AVATAR_STACK_PREV_DISMISS_CLASS,
        )}
        style={{
          ...(isFill
            ? { containerType: 'inline-size' as React.CSSProperties['containerType'] }
            : { width: numSize, height: numSize }),
          borderRadius: radius,
          ...(!showImage && { backgroundColor: colors.bg, color: colors.text }),
          ...(isStackItem && avatarStackCutoutStyle(numSize)),
          ...cutoutStyle,
        }}
        data-avatar-size={isFill ? 'fill' : numSize}
        {...(!showImage && alt && !hoverCard && { role: 'img', 'aria-label': alt })}
      >
        {showImage && (
          <img
            src={src}
            alt={alt ?? ''}
            className="w-full h-full object-cover"
            onError={() => setImgError(true)}
          />
        )}
        {showIcon && <FallbackIcon {...(isFill ? { className: 'w-3/5 h-[60%]' } : { size: getIconSize(numSize) })} aria-hidden />}
        {showText && (
          <span
            className="font-medium leading-none"
            style={{ fontSize: isFill ? '50cqi' : Math.round(numSize * 0.5) }} // @token-registry-ok: 縮寫字 = 直徑 × 0.5、撐滿時 50cqi(avatar.spec.md「Text fallback 字體」),隨任意尺寸算,沒有固定字級可用
            aria-hidden
          >
            {getInitial(alt!)}
          </span>
        )}
      </div>
    )
    // Keyboard access canonical(D4 2026-04-22 finding;2026-07-06 user 拍板修正 ARIA 空承諾):
    // Avatar with `hoverCard` 需 keyboard 可達 — Radix `HoverCardTrigger asChild` 不自動加
    // tabIndex,non-focusable `<div>` 會讓 keyboard-only user 無法 reach popover(WCAG 2.1.1)。
    // 解:`tabIndex=0` + `role="img"` + `aria-label` + focus ring(focus 時 Radix 自動開卡)。
    // **不掛 `role="button"` / `aria-haspopup`**(2026-07-06 拆除):原本宣告了卻沒有
    // Enter/Space 行為、沒有 aria-expanded = 對 AT 的空承諾;hover card 只輔助
    // 看得到畫面的人,觸發點刻意不帶 popup ARIA。若無 hoverCard 則維持純展示 `<div>`。
    // **`role="img"`(2026-07-07 CI axe 補修)**:aria-label 在無 role 的 generic `<div>` 上
    // 是 ARIA 禁用組合(axe aria-prohibited-attr,serious;2026-07-06 拆 role="button" 後裸露)。
    // Avatar 語義本質 = 身份圖像 → `role="img"` 讓 aria-label 合法、子孫自動 presentational、
    // 且不對 AT 承諾任何互動行為 — 與「拆假承諾」拍板意圖一致。
    // a11y:role="img" 讓子孫 presentational → 內層 Badge 的 count 語義被壓平,SR 讀不到。
    // 解:badgeCount 併入外層 aria-label。
    const focusableProps = hoverCard && {
      tabIndex: 0,
      role: 'img',
      'aria-label': badgeName ? nameWithBadge(hoverTriggerLabel, badgeName) : hoverTriggerLabel,
    }
    // 2026-05-31:focus ring 圓角跟隨 shape(circle→rounded-full / square→rounded-md,對齊 body 的 `radius` 變數 var(--radius-full)/var(--radius-md)),
    // 原寫死 rounded-full 會讓方形 avatar(實體)配 hoverCard 時出現圓形 ring。hoverCard 為通用行為(任意內容),
    // 方形 avatar 合法可配(內容非 ProfileCard 而已),故 ring 必跟形狀。
    const focusableClass = hoverCard && (shape === 'circle' ? 'rounded-full' : 'rounded-md')
    // 外框 = 可見圓(avatar.spec.md「外框 = 可見圓」):固定尺寸模式下最外層寬高必須等於 size,
    // 不得被父容器沿交叉軸拉伸。尺寸寫在內層(下方 numSize),root 只有 inline-flex shrink-0 ——
    // 而 shrink-0 只擋主軸收縮,擋不住交叉軸拉伸(直向 flex 拉寬;grid 由 justify-self 管,align-self 也碰不到),
    // 所以要鎖寬只能用 w-fit。root 一被撐寬會同時壞三處:狀態圓點 / badgeCount(相對 root 絕對定位)、
    // :focus-visible 焦點框(畫在 root 的 border box,帶 rounded-full → 變膠囊)、hoverCard 的 Radix 錨點(浮層橫向偏移)。
    // fill 模式的語意就是填滿父容器,必須排除。機械閘:scripts/gates/browser/avatar-anchor-box-invariant.mjs。
    // fill 模式最外層 = 父容器的寬高(size-full;有無 status / badge 兩條分支共用這一個 class):內層是 inline-size 容器查詢
    // (containerType: inline-size),不貢獻寬度 —— 最外層若沒有自己的寬高,整顆量起來 0×0(2026-11-27,workspace H 組 H14;
    // avatar.spec.md「兩種模式」'fill' 那列 = 填滿父容器)。
    const boxClass = isFill ? 'size-full' : 'w-fit'
    // 靠行頂(align-top,avatar.spec.md「放進一行字裡」,BL-609):外框是沒有字的行內盒,照預設基線放時盒底坐在字的基線上、
    // 那一行底下多出字母下伸那一截(表格格子實量 3.59–5px)。父層是 flex / grid(列的前綴、ItemPrefix)時不起作用。
    // 外框寫著自己的直徑 `--avatar-size`(avatar.spec.md「放進一行字裡」第二段,BL-642):比一行字高的頭像放進一行字裡時,
    // 由那一行的主人用它算上下各收多少(description-list.tsx VALUE_AVATAR_LINE);size 是任意數字,主人不列直徑。fill 的直徑由父容器決定,不寫。
    const rootStyle = isFill ? style : { ['--avatar-size' as string]: `${numSize}px`, ...style }
    const stackAttr = isStackItem && { 'data-avatar-stack': '' }
    const baseEl = (
      <div ref={ref} className={cn(overlayNodes && 'relative', 'inline-flex shrink-0 align-top', boxClass, focusableClass, className)} style={rootStyle} {...stackAttr} {...focusableProps} {...props}>
        {avatarEl}
        {overlayNodes}
      </div>
    )
    // 2026-05-13 (c) scroll-defer perf(per user 拍 Path (c) + codex Q3 verdict):
    // DataTable scrolling 期間跳 HoverCard wrapper(外層與觸發點;打開過的還有掛著的名片,
    // 是 Roadmap 重渲 hotspot)。scroll 結束 → context flips false →
    // re-render 接回完整 HoverCard tree(ProfileCard 仍可 hover 顯示)。
    return wrapped && inCard ? inCard(baseEl, hoverCard, documentTheme) : baseEl
  })
  AvatarInner.displayName = 'Avatar'
  return React.memo(AvatarInner) as unknown as React.MemoExoticComponent<React.ForwardRefExoticComponent<P & React.RefAttributes<HTMLDivElement>>>
}

// ── AvatarData ─────────────────────────────────────────────────────────────
// 資料型別，讓 consumer 傳資料而非 ReactNode。
// 接收端內部用 Avatar 元件渲染，統一控制尺寸與 fallback。

export interface AvatarData {
  /** 圖片 URL */
  src?: string
  /** 替代文字（圖片失敗時取首字作 fallback） */
  alt: string
  /** Icon / text fallback 的背景色，預設 neutral */
  color?: ColorKey
  /**
   * Person avatar hover ProfileCard(DS-wide canonical,person avatar 預設必有,見 avatar.spec.md)。
   * Entity avatar(專案 / 組織 logo)不帶 → consumer 不傳 hoverCard 即豁免。
   * 消費 AvatarData 的 row primitive(MenuItem menu-item.tsx / SelectionItem selection-item.tsx,
   * DropdownMenu / SelectMenu 經 MenuItem)需 forward 此 prop 到內部 <DataAvatar hoverCard={...} />。
   * 例外:ProfileCard 內部 Avatar 不 forward(卡片本身就是 hover 目的地,nested hover-in-hover 不合理)。
   */
  hoverCard?: React.ReactNode
}

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const avatarMeta = {
  component: 'Avatar',
  family: null, // non-family composite / overlay / layout
  // 2026-07-04 audit 標記:Avatar 無 variant 軸、size 為任意 number(px,由 consumer context 決定
  // — item-anatomy AVATAR_SIZE 查表 / ProfileCard 40 等),無 discrete tier → 兩欄留空為 intentional 非漏填
  variants: {},
  sizes: {},
  states: ['default', 'focus-visible', 'disabled'], // 2026-06-11 R2:本身無自有 hover/active(spec「StateBehavior 範疇」段;hoverCard 互動屬 HoverCard),
  tokens: {
    bg: ['bg-surface-raised'],
    fg: ['--foreground', '--on-emphasis'],
    ring: ['--ring'],
  },
} as const

const Avatar = /* @__PURE__ */ createAvatar<AvatarProps>(useAvatarOverlays, inHoverCard)

/** @internal 只收 `AvatarData` 的列(MenuItem、SelectionItem)用的頭像:跟 `Avatar` 同一個主體,只是不疊在線點、未讀數與移除 ×。 */
export const DataAvatar = /* @__PURE__ */ createAvatar<Pick<AvatarProps, 'src' | 'alt' | 'color' | 'hoverCard'> & { size: number }>(useNoOverlays, inHoverCard)

/** @internal 只畫圖示底圈(Empty):同一個主體,連滑過開的卡片也沒有。 */
export const IconAvatar = /* @__PURE__ */ createAvatar<Pick<AvatarProps, 'color' | 'icon' | 'className'> & { size: number }>(useNoOverlays, null)

export { Avatar }
