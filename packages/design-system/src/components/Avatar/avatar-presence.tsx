/**
 * PresenceDot — 在線狀態點:五種狀態各一個形狀(Avatar 右下角、ProfileCard 狀態列共用同一份畫法)。
 * @internal DS 內部共用,不進 npm 出口(元件 index 與 root barrel 都不收,檔頭這一行就是排除記號);對外公開的零件待 BL-426。
 *
 * ── 定位 ──
 * 狀態不能只靠顏色分辨(WCAG 1.4.1):五種狀態各有一個形狀,顏色不變(avatar.spec.md「Status 形狀(五態)」;
 * BL-425,user 2026-12-19 在決策頁回「可以」)。畫法以 13 單位為一格(viewBox 0 0 13 13),跟著 `size` 等比縮放 ——
 * 點有多大由消費端決定(Avatar:頭像的 0.28 倍、8–16;ProfileCard:10),本檔不決定大小。
 *
 * ── 實作基礎 ──
 * 消費:無(純 SVG);被 `./avatar.tsx`(右下狀態點)與 `../ProfileCard/profile-card.tsx`(狀態列)消費。
 * 對應 pattern:無(Avatar 的 overlay;挖空縫由 avatar.tsx `avatarOverlayCutout` 負責,本檔不畫外圈)。
 *
 * ── 消費的 SSOT ──
 * - tokens:`--status-online` / `--status-busy` / `--status-away` / `--status-offline`(tokens/color/semantic.css「Presence Status」;
 *   請勿打擾沿用 `--status-busy` —— user 核准的是「忙碌的顏色加一條白橫槓」,不另開 token);
 *   實心點上的勾 / 橫槓 / 時鐘 = `CAT_SOLID_TOKENS[色相].text`(tokens/categorical-color.ts「實心底字色原則」:綠、深橘白色,黃深色),
 *   色相 = 該 status token 指到的類別色 step-6(`PRESENCE_SOLID_HUE`;scripts/tests/test-presence-dot-shapes.mjs 逐字比對 semantic.css)。
 * - spec refs:`./avatar.spec.md`「Status 形狀(五態)」「Status dot 尺寸與比例」「Status 顏色 token」;`../ProfileCard/profile-card.spec.md` 狀態列。
 * - 世界級對照:五種外觀與順序同 Teams(https://learn.microsoft.com/en-us/microsoftteams/presence-admins「Presence states in Teams」表);
 *   `do-not-disturb` 這個值照 Fluent(https://github.com/microsoft/fluentui/blob/8830c10bfb2f4c1bdd540287b09713b9679cd1ad/packages/react-components/react-badge/library/src/components/PresenceBadge/PresenceBadge.types.ts#L4-L12);
 *   一個狀態一個小 SVG 形狀同 Atlassian(https://unpkg.com/@atlaskit/avatar@31.0.9/dist/es2019/presence.js 第 32–42 行 getPresence、第 63 行 viewBox 0 0 8 8)。
 */
import * as React from 'react'
import { cn } from '@/lib/utils'
import { CAT_SOLID_TOKENS } from '@/design-system/tokens/categorical-color'

/**
 * @internal 在線狀態的值,順序 = 由可聯絡到不可聯絡(avatar.spec.md「Status 形狀(五態)」表的列序)。
 * 多字值用 kebab(DS 多字值同例:Avatar `color="deep-orange"`)。
 */
export const PRESENCE_STATUSES = ['online', 'busy', 'do-not-disturb', 'away', 'offline'] as const
/** @internal */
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
export interface PresenceDotProps extends Omit<React.SVGProps<SVGSVGElement>, 'children' | 'width' | 'height' | 'viewBox'> {
  status: PresenceStatus
  /** 直徑(px)。大小由消費端決定(avatar.spec.md「Status dot 尺寸與比例」;ProfileCard 狀態列 10) */
  size: number
}

/**
 * @internal 狀態點本體。`aria-hidden`:狀態文字由消費端給(ProfileCard 狀態列旁的字、AccountMenu 觸發鈕的讀屏名、
 * Avatar 由 `alt` 帶 —— avatar.spec.md「Status dot a11y」),點本身不念。
 */
export function PresenceDot({ status, size, className, ...props }: PresenceDotProps) {
  return (
    <svg
      viewBox="0 0 13 13"
      width={size}
      height={size}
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
