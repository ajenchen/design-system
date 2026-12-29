import type { LucideIcon } from 'lucide-react'
import { CAT_SOLID_TOKENS } from '@/design-system/tokens/categorical-color'

/** 展示和設計原則使用同一張工作區示意圖。 */
export const WORKSPACE_MEDIA = {
  from: CAT_SOLID_TOKENS.blue.bg,
  to: CAT_SOLID_TOKENS.turquoise.bg,
  label: '工作區',
} as const

/**
 * Shared media-illustration helper for all Coachmark story files
 * (`*.stories.tsx` / `*.anatomy.stories.tsx` / `*.principles.stories.tsx`).
 *
 * SSOT — 三檔共用單一定義,避免 placeholder gradient 在各檔重複 + drift。
 *
 * 設計約束(對齊 DS token 原則 + WCAG AA):
 * - `from` / `to` 必傳 DS color token(`var(--color-{hue}-N)` 如 indigo-6)— 禁硬寫 hex
 * - `bg-black/30` overlay 均勻壓暗:某些 DS primitive 色 lightness 較高
 *   (如 `--color-yellow-6` OKLCH L=0.87),白字直接疊上去會失去 AA 對比。
 *   壓暗 overlay 保證 icon+label 在任何 gradient 色上都 ≥ 4.5:1。
 * - 文字走 `text-on-emphasis`(DS emphasis-surface token)而非半透明 「text-white/90」,
 *   對齊 DS typography tier + 確保對比。
 */
export const MediaGradient = ({
  from,
  to,
  icon: Icon,
  label,
}: {
  from: string
  to: string
  icon: LucideIcon
  label: string
}) => (
  <div
    className="relative w-full h-full flex items-center justify-center"
    style={{ background: `linear-gradient(135deg, ${from} 0%, ${to} 100%)` }}
  >
    {/* 均勻壓暗 overlay — 保底白字在任何 gradient 色上都 AA 通過 */}
    <div className="absolute inset-0 bg-black/30 pointer-events-none" aria-hidden /* @token-registry-ok: 範例用的壓暗層,疊在任意原料色漸層上保 AA;bg-overlay 是 Dialog 遮罩(α45/α65)不是同一個值,換掉會改範例畫面;2026-12-20 複查:semantic.css 的 --overlay 仍是 black-a45 / a65,理由成立 */ />
    {/* @layout-space-magic-ok: 示意圖裡圖示到下面的字 8px,固定不隨密度;規格沒寫 8 這個值,也沒有同值的間距 token(最接近的 --layout-space-tight 是 12 / 16);2026-12-28 起列入範例分層檢查 */}
    <div className="relative flex flex-col items-center gap-2 text-on-emphasis">
      <Icon size={32} strokeWidth={1.75} />
      <span className="text-body font-medium">{label}</span>
    </div>
  </div>
)
