/**
 * 在線狀態點的畫法與大小算法(五種狀態各一個形狀;Avatar 右下角、公開零件 `PresenceDot` 共用這一份)。
 *
 * ── 定位 ──
 * 狀態不能只靠顏色分辨(WCAG 1.4.1):五種狀態各有一個形狀,顏色不變(avatar.spec.md「Status 形狀(五態)」;
 * BL-425,user 2026-12-19 在決策頁回「可以」)。畫法以 13 單位為一格(viewBox 0 0 13 13),跟著給的直徑等比縮放,
 * 任何直徑都畫得出來;點多大只由本檔兩條算法決定(avatar.spec.md「Status dot 尺寸與比例」、「PresenceDot(公開零件)」;
 * BL-426,user 2026-12-19「共用零件 可以」):頭像上 = 頭像 × 0.28 夾 8–28,字前面那一格 = 圖示格 − 2。
 * 頭像上的點放在哪也只由本檔一支算(`presenceDotInsetOnAvatar`:圓形頭像中心在圓周 45°、方形貼右下直角;avatar.spec.md「Status dot 尺寸與比例」,BL-758)。
 * 本檔公開的只有狀態值(`PRESENCE_STATUSES` / `PresenceStatus`);畫法與算法是 DS 內部的,消費端用 Avatar `status` 或 `PresenceDot`。
 *
 * ── 實作基礎 ──
 * 消費:無(純 SVG);被 `./avatar.tsx`(右下狀態點)與 `./avatar-presence-dot.tsx`(公開零件 `PresenceDot`)消費。
 * 對應 pattern:無(Avatar 的 overlay;挖空縫由 avatar.tsx `avatarOverlayCutout` 負責,本檔不畫外圈)。
 * 本檔不 import item-anatomy:avatar.tsx 引用本檔,item-anatomy 又引用 avatar.tsx,讀列尺寸的那一層放在 avatar-presence-dot.tsx。
 *
 * ── 消費的 SSOT ──
 * - tokens:`--status-online` / `--status-busy` / `--status-away` / `--status-offline`(tokens/color/semantic.css「Presence Status」;
 *   請勿打擾沿用 `--status-busy` —— user 核准的是「忙碌的顏色加一條白橫槓」,不另開 token);
 *   實心點上的勾 / 橫槓 / 時鐘 = `CAT_SOLID_TOKENS[色相].text`(tokens/categorical-color.ts「實心底字色原則」:綠、深橘白色,黃深色),
 *   色相 = 該 status token 指到的類別色 step-6(`PRESENCE_SOLID_HUE`;scripts/tests/test-presence-dot-shapes.mjs 逐字比對 semantic.css)。
 * - spec refs:`./avatar.spec.md`「Status 形狀(五態)」「Status dot 尺寸與比例」「PresenceDot(公開零件)」「Status 顏色 token」;
 *   `../ProfileCard/profile-card.spec.md` 狀態列。
 * - 世界級對照:五種外觀與順序同 Teams(https://learn.microsoft.com/en-us/microsoftteams/presence-admins「Presence states in Teams」表);
 *   `do-not-disturb` 這個值照 Fluent(https://github.com/microsoft/fluentui/blob/8830c10bfb2f4c1bdd540287b09713b9679cd1ad/packages/react-components/react-badge/library/src/components/PresenceBadge/PresenceBadge.types.ts#L4-L12);
 *   一個狀態一個小 SVG 形狀同 Atlassian(https://unpkg.com/@atlaskit/avatar@31.0.9/dist/es2019/presence.js 第 32–42 行 getPresence、第 63 行 viewBox 0 0 8 8)。
 */
import * as React from 'react'
import { cn } from '@/lib/utils'
import { CAT_SOLID_TOKENS } from '@/design-system/tokens/categorical-color'

/**
 * 在線狀態的值,順序 = 由可聯絡到不可聯絡(avatar.spec.md「Status 形狀(五態)」表的列序;範例、對照表、選項清單都照這個順序)。
 * 多字值用 kebab(DS 多字值同例:Avatar `color="deep-orange"`)。
 */
export const PRESENCE_STATUSES = ['online', 'busy', 'do-not-disturb', 'away', 'offline'] as const
/** 在線狀態(Avatar `status`、`PresenceDot` `status`、ProfileCard `status` 同一個型別)。 */
export type PresenceStatus = (typeof PRESENCE_STATUSES)[number]

/**
 * @internal 實心點的底色與它是哪個類別色相的 step-6(= semantic.css `--status-*` 的值)。
 * 前景(勾 / 橫槓 / 時鐘)只從 `CAT_SOLID_TOKENS[hue].text` 取,不在這裡寫死白或深(categorical-color.ts「實心底字色原則」)。
 * 離線是空心圈,沒有實心底,不在這張表。
 */
export const PRESENCE_SOLID_HUE = {
  online: { fill: 'var(--status-online)', hue: 'green' },
  busy: { fill: 'var(--status-busy)', hue: 'deep-orange' },
  'do-not-disturb': { fill: 'var(--status-busy)', hue: 'deep-orange' },
  away: { fill: 'var(--status-away)', hue: 'yellow' },
} as const satisfies Record<Exclude<PresenceStatus, 'offline'>, { fill: string; hue: keyof typeof CAT_SOLID_TOKENS }>

// ── 大小:兩條算法(點放在哪,就跟那裡的東西同一套算法;avatar.spec.md「Status dot 尺寸與比例」「PresenceDot(公開零件)」)──

/**
 * @internal 頭像上的點:頭像直徑 × 0.28 四捨五入,夾在 8–28(avatar.spec.md「Status dot 尺寸與比例」)。
 * `size="fill"` 的頭像量到實際直徑後用同一條(avatar.tsx)。
 */
export function presenceDotSizeOnAvatar(avatarPx: number): number {
  return Math.max(8, Math.min(28, Math.round(avatarPx * 0.28)))
}

/**
 * @internal 頭像上的點放在哪:點的外框離頭像右緣、下緣各幾 px(兩軸相同;avatar.spec.md「Status dot 尺寸與比例」**位置** 那一條)。
 *   - 圓形:點的中心落在圓周 45°(右下)—— 圓心往右、往下各 D/2 · cos45°,外框離右 / 下緣 = D · (1 − cos45°) / 2 − dot / 2。
 *     點比約 0.293 · D 大時是負數 =點稍微凸出外框(24px 頭像 −0.49);不取整、不夾 0(取整後點中心離 45° 最多偏 0.7px)。
 *   - 方形:0 = 貼右下直角。
 * avatarPx = 頭像直徑;`size="fill"` 傳量到的直徑(量到之前照 fill 的基準 32,同 `presenceDotSizeOnAvatar`)。
 * Avatar 的點(right / bottom)與挖空遮罩的洞中心(avatar.tsx `avatarOverlayCutout`)都只讀這支,不另寫數字。
 * 2026-12-20 前點一律貼外框右下角(BL-758):只有 dot ≈ 0.293 · D 時兩者重合,當時點的上限是 16、64px 以上的圓形頭像點往外偏
 *(64 偏 1.4px、96 偏 6.1px、128 偏 10.7px / 軸)。
 */
export function presenceDotInsetOnAvatar(avatarPx: number, dotPx: number, shape: 'circle' | 'square'): number {
  if (shape === 'square') return 0
  return (avatarPx * (1 - Math.SQRT1_2)) / 2 - dotPx / 2
}

/**
 * @internal 字前面那一格的點:= 同欄圓形圖示的外緣 = 圖示格 − 2(16 → 14、20 → 18),放在圖示格正中間
 * (avatar.spec.md「PresenceDot(公開零件)」;BL-426 user 核准)。
 */
export function presenceDotSizeInIconCell(iconCellPx: number): number {
  return iconCellPx - 2
}

const fg = (status: keyof typeof PRESENCE_SOLID_HUE) => CAT_SOLID_TOKENS[PRESENCE_SOLID_HUE[status].hue].text
const solid = (status: keyof typeof PRESENCE_SOLID_HUE) => (
  <circle cx="6.5" cy="6.5" r="6.5" style={{ fill: PRESENCE_SOLID_HUE[status].fill }} />
)
const ROUND = { strokeLinecap: 'round', strokeLinejoin: 'round' } as const

// 五種形狀(13 單位;座標與線寬 = user 2026-12-19 核准的決策圖)。只有離線不是實心:
// 灰色空心圈加叉,圈中間不填色 —— 露出後面的底(Avatar 上是挖空後真正的頁面底,ProfileCard 上是狀態列的底)。
const SHAPES: Record<PresenceStatus, React.ReactNode> = {
  // 線上:綠底白勾
  online: (
    <>
      {solid('online')}
      <path d="M3.5 6.7L5.7 8.9L9.7 4.2" fill="none" style={{ stroke: fg('online') }} strokeWidth={1.7} {...ROUND} />
    </>
  ),
  // 忙碌:實心
  busy: solid('busy'),
  // 請勿打擾:忙碌的顏色加一條白橫槓
  'do-not-disturb': (
    <>
      {solid('do-not-disturb')}
      <rect x="2.9" y="5.55" width="7.2" height="1.9" rx="0.95" style={{ fill: fg('do-not-disturb') }} />
    </>
  ),
  // 離開:黃底深色時鐘
  away: (
    <>
      {solid('away')}
      <path d="M6.5 3.3L6.5 6.5L8.9 8.2" fill="none" style={{ stroke: fg('away') }} strokeWidth={1.5} {...ROUND} />
    </>
  ),
  // 離線:灰色空心圈加叉(外緣 = 5.7 + 1.6 / 2 = 6.5,與實心點同大)
  offline: (
    <>
      <circle cx="6.5" cy="6.5" r="5.7" fill="none" style={{ stroke: 'var(--status-offline)' }} strokeWidth={1.6} />
      <path d="M4.6 4.6L8.4 8.4M8.4 4.6L4.6 8.4" fill="none" style={{ stroke: 'var(--status-offline)' }} strokeWidth={1.4} strokeLinecap="round" />
    </>
  ),
}

/** @internal */
export interface PresenceDotShapeProps extends Omit<React.SVGProps<SVGSVGElement>, 'children' | 'width' | 'height' | 'viewBox'> {
  status: PresenceStatus
  /**
   * 點的直徑(px),任何正數都畫得出來(13 單位的格子等比縮放、線寬跟著縮);多大由上面兩條算法決定,不在呼叫端另算。
   * 叫 `sizePx` 不叫 `size`:`size` 只當檔位(props-naming.md「尺寸參數」第 4 條,邊長例外只有 Avatar / CircularProgress / AgentLogo、不擴張);
   * 畫一個形狀、收 px 邊長的內部零件照 Rating `StarIconProps.sizePx` 的寫法。
   */
  sizePx: number
}

/**
 * @internal 畫法進入點:給狀態與直徑,畫出那個直徑的點(`<svg viewBox="0 0 13 13">`)。
 * Avatar 右下角直接用它(直徑 = `presenceDotSizeOnAvatar`);字前面那一格用公開零件 `PresenceDot`(包一層圖示格)。
 * `aria-hidden`:狀態文字由消費端給(ProfileCard 狀態列旁的字、選單列的字、AccountMenu 觸發鈕的讀屏名、
 * Avatar 由 `alt` 帶 —— avatar.spec.md「A11y 預設」),點本身不念。
 */
export function PresenceDotShape({ status, sizePx, className, ...props }: PresenceDotShapeProps) {
  return (
    <svg
      viewBox="0 0 13 13"
      width={sizePx}
      height={sizePx}
      aria-hidden
      focusable="false"
      data-presence-status={status}
      className={cn('block shrink-0', className)}
      {...props}
    >
      {SHAPES[status]}
    </svg>
  )
}
