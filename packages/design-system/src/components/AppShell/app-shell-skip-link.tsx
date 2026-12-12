/**
 * AppShell 的 skip link(a11y WCAG 2.4.1)。2026-11-28 從 `app-shell.tsx` 原封搬出(那支超過 tsx 行數上限,
 * 並存定位框要加幾行;寫檔時的行數閘要求「架構性拆分」),行為、文案、樣式一個字都沒改。
 * 2026-12-01 起經 `app-shell.tsx` 進根出口(BL-140):AppShell 外還有可聚焦的東西排在它前面(平台 App Bar)時,產品傳
 * `<AppShell skipToMain={false}>`、把 `<SkipToMain />` 放在那些東西之前,讓它仍是整頁的 Tab 第一站(GOV.UK Design System
 * Skip link:「Usually, you should place the skip link immediately after the opening `<body>` tag.」
 * https://design-system.service.gov.uk/components/skip-link/)。連結跳到 AppShell 的 `#app-shell-main`,所以頁上要有那一個 AppShell。
 *
 * ── 消費的 SSOT ──
 * - 文案:`../../lib/i18n/README.md`「Fallback chain」(`app-shell.skipLinks` / `app-shell.skipToMain`,DS 預設中文)
 * - 疊放:`../../tokens/elevation/elevation.spec.md`「疊放順序」AppShell 那一列(skip link 聚焦時 `z-50`)
 * - 焦點框:全域外描邊(`base.css`;`ds-canonical/references/focus-canonical.md`)
 * - 規格:`./app-shell.spec.md`「A11y landmark」skip link 列
 */
import { cn } from '@/lib/utils'
import { useI18n } from '@/design-system/lib/i18n/i18n-context'

export function SkipToMain() {
  // 讀屏名稱與連結字:I18nProvider 的 `app-shell.skipLinks` / `app-shell.skipToMain` → DS 預設中文
  // (lib/i18n/README.md「Fallback chain」;user F1 預設語言是中文、WM 要能換英文。原本寫死英文 "Skip links" / "Skip to main content")
  // 連結字「跳到主要內容」沿用 DS 已有的說法(elevation.spec.md 疊放表 AppShell 那一列);nav 讀屏名稱「跳過連結」DS 原本沒有說法,是 AI 擬的
  // (照英文 Skip links 直譯),列在最終確認頁的文案清單給 user 看
  const { t } = useI18n()
  return (
    <nav aria-label={t('app-shell', 'skipLinks', '跳過連結') /* i18n-allow: DS 預設 */}>
      <a
        href="#app-shell-main"
        className={cn(
          'sr-only focus:not-sr-only',
          'focus:fixed focus:top-2 focus:left-2 focus:z-50',
          'focus:px-3 focus:py-2 focus:rounded-md',
          // 帶浮層陰影 → 底色必須不透明 bg-surface-raised(elevation.spec.md「與 Surface 的配對規則」)。2026-12-11 前是 bg-surface:
          // 深色主題 = 8% 白,聚焦時蓋在側欄標頭上、底下的字透出來(BL-380 H-03)。
          // lifted-item = 記號、沒有樣式:帶浮層陰影、但不是浮層外殼的單一元素,圓角照「其餘」4px(radius.spec.md「機器判定」欄的意思)
          'lifted-item focus:bg-surface-raised focus:text-foreground focus:shadow-[var(--elevation-200)]',
          // 焦點框走全域外描邊(base.css)—— skip link 被鍵盤聚焦時 :focus-visible 成立。
          // 原本的 ring-primary 與 --ring 同值(`semantic.css#--ring`:`--ring: var(--primary)`),遷移零視覺差。
        )}
      >
        {t('app-shell', 'skipToMain', '跳到主要內容') /* i18n-allow: DS 預設 */}
      </a>
    </nav>
  )
}
