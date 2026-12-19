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
 * 寫成 TS 常數、不開 CSS token:AppShell 拖曳夾值在 JS 裡算,同 `AGENT_PANEL_WIDTH_MIN` 的先例(`../tokens/uiSize/uiSize.css`
 * AgentPanel 面板寬那段註解:同值兩個住所必然漂移,把 token 退回程式);2026-11-13 這個 240 才剛從 token `--sidebar-width-min`
 * 收回程式(`../components/Sidebar/sidebar.spec.md`「最小寬收回 AppShell 常數」)。【AI 推導 2026-12-19】
 */

/** 一塊內容最窄可用的寬(px):側欄、右側面板沒設時的最小寬,也是 Columns 每一塊的下限。 */
export const CONTENT_BLOCK_WIDTH_MIN = 240
