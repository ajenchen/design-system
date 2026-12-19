/**
 * @internal — 「一塊內容最窄可用的寬」的唯一住所(2026-12-19 BL-724)。
 *
 * 不進 root barrel:只給 DS 元件內部用;產品不讀這個數字(產品要的是元件的行為,不是這個常數)。
 *
 * 讀者(兩個,值必須一起變 —— `../tokens/token-system.spec.md` 第 0 題 (a)):
 *   - `../components/AppShell/app-shell.tsx` 的 `PANEL_WIDTH_MIN_DEFAULT`:產品沒設 widthRange 時 Menu 與 Right panel 的最小寬
 *     (`../components/Sidebar/sidebar.spec.md`「尺寸規範」`--sidebar-width` 那一列);
 *   - `../components/Columns/columns.tsx`:左右兩塊每塊的下限,並排門檻 = 2 × 本值 + `--layout-space-loose`
 *     (`../components/Columns/columns.spec.md`「版面規則」;user 2026-12-19 在 0.1.0-beta.168 決策頁回「上下排可以」)。
 *
 * 第 0 題 (a) 成立,所以要一個全系統看得到的名字;兩個讀者都在 JS、沒有 CSS 讀者,名字就是 src/lib 這一個 TS 常數,
 * 不另開 CSS custom property(開了 = CSS 與 JS 兩個住所,先例 `../tokens/uiSize/uiSize.css` AgentPanel 面板寬段、
 * `../components/Sidebar/sidebar.spec.md`「最小寬收回 AppShell 常數」;通則見 `../tokens/token-system.spec.md` 第 0 題)【AI 推導 2026-12-19】
 */

/** 一塊內容最窄可用的寬(px):側欄、右側面板沒設時的最小寬,也是 Columns 每一塊的下限。 */
export const CONTENT_BLOCK_WIDTH_MIN = 240
