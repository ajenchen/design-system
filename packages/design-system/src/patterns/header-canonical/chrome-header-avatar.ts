/**
 * 外框標頭裡品牌 / 帳號頭像的尺寸(px)—— 對外匯出(2026-12-20,BL-028),產品與 DS 讀同一個名字,不寫字面值 24。
 *
 * 外框標頭裡的品牌 / 帳號頭像固定 24px(header-canonical.spec.md「4.5 Chrome header avatar SSOT」)。
 * 同一個值有兩個讀者:收合標頭的左內距公式讀 CSS `--chrome-header-avatar-size`(header-canonical.css;Sidebar 讀),
 * 畫頭像的 `<Avatar size={…}>` 要數字 —— 2026-11-15 前 AccountMenu 與範例各寫一份字面值 24,只靠註解維持相等(稽核 P03)。
 * 現在程式端只讀這一個常數,兩邊相等由 scripts/tools/token-twin-invariant.mjs 機器鎖住(改一邊沒改另一邊 → CI 紅)。
 * 名字照 naming-conventions.md「三重 test」沿用原名:`_PX` 是 DS 對外「一個像素數字」的既有寫法(`TAG_HEIGHT_PX`),
 * `_SIZE` 在 DS 對外已是「依 sm / md / lg 查的表」(`AVATAR_SIZE` / `ICON_SIZE`)或尺寸檔名(`ARROW_BUTTON_SIZE = 'sm'`),換成它會撞義。
 */
export const CHROME_HEADER_AVATAR_PX = 24
