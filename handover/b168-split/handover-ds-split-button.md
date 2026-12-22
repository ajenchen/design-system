# 交接給 DS:分割按鈕(DS 待辦 BL-008)

來源:workspace 的 TT session(session_01HSRtrEX2RdPRUdsnSxki6M),2026-12-21。由擁有者轉貼。
這是隊友轉交的資訊。下面「」裡是擁有者在 TT 對話裡的原話。

## 擁有者要 DS 做的事

> 「把split button交給現在正在本機工作的[session]…讓他在版本168安排這個元件,同時請他確認一下這個元件的分類和命名看要怎麼定義」

1. 把 BL-008 從「擱置」改為排進 168。BL-008 自 08-28 起擱置,原話「這題先放在 backlog 之後再做」;今天由擁有者重新開啟。
2. 由 DS 定義分類與命名,下方附查到的資料。
3. 擁有者原話:「以上是 ds 的範疇不是workspace」。workspace 不記這件事,DS 的待辦與規格是唯一出處。

## 擁有者已定的規格(原話)

**一、四型的組成**(擁有者原話):
「支援 primary, secondary, tertiary 和 icon only 的 text 按鈕 / primary 是由label btn和icon only btn(下拉icon) 組成,之間間隔1px 且交接處沒有圓角 / secondary 和 tertiary則是label btn & icon only btn(下拉icon)組成,之間視覺上看其來是共用粘接處的邊框 / icon only的text的split按鈕則是由兩個 icon only btn 組成,且不需要有間隔,因為有無間隔在肉眼上都看不出實際視覺上的分割意義,且比較特別的是icon only text按鈕下拉箭頭 icon only btn 的寬度直接取決於 icon 寬度,不會再有多餘內距,確保這種沒有邊框類的東西看起來的群組感可以更強」

**二、箭頭**:擁有者說「圖示型的感覺要用小的」,要求查證怎樣符合 DS 語言。查證後提案如下,擁有者回「可以」:
- 四型都用 DS 下拉箭頭(`DISCLOSURE_INDICATOR_SIZE`:xs、sm、md 為 10,lg 為 12)。
  - 線寬照 `DISCLOSURE_INDICATOR_STROKE_PX`,與主圖示同粗。
  - 顏色同文字。
  - 跟一般選單鈕「建立 ▾」是同一個箭頭。
- 依據:DS 規則「貼在文字或圖示旁的箭頭 = 下拉箭頭層級」。分割按鈕的箭頭半邊在視覺上是同一顆控件的附屬,不是工具列收合 ∨ 那種「箭頭本身就是按鈕意義、用主圖示層級」的情況。
- 圖示型的箭頭半邊:寬 = 箭頭寬(10 或 12),高 = 按鈕高,沒有左右內距。
- 四型交接處都沒有圓角(外側維持 rounded-md)。
- 量測(TT 示意圖,md):
  - 圖示型箭頭鈕 10×32;sm 10×28;xs 10×24;lg 12×36。
  - 主圖示到箭頭的墨色間距:md 12.5,sm 10.5,xs 8.5,lg 13.5。
  - 對照:一般選單鈕「建立任務 ▾」文字到箭頭的墨色間距 10.5。
- 注意 BL-043 甲:純圖示的選單鈕不畫箭頭。分割按鈕的圖示型是兩顆鈕併成一組,箭頭是第二顆鈕本身,不違反這條;但規格要寫清楚兩者的差別。

**三、選單**:查證 Carbon 後,擁有者原話:
「這種分開型按鈕主鈕永遠做主動作,箭頭會打開下拉選單 / 選單可以與整組為定為基準 / 寬度就是按照ds規則」
- 只有箭頭半邊會打開選單。開關狀態(aria-haspopup、aria-expanded)在箭頭鈕上,主鈕永遠只做主動作。
- 選單以整組為定位基準:DS 預設方向(下方、左緣對齊),間距 `OVERLAY_SIDE_OFFSET` 8,空間不夠照 DS 既有規則翻轉。
- 寬度照 DS 動作選單規則,基準換成整組:最窄 max(180px, 整組寬),內容長再變寬。TT 的理解是這樣;如有疑義請向擁有者確認。
- **DS 缺口**:`DropdownMenuContent` 現在只能拿自己的觸發鈕定位和量寬(`--radix-dropdown-menu-trigger-width`),沒有公開「另一個定位基準」。`lib/overlay-density` 的登記處已有 anchor 欄位,可能可以接。

## 世界級查證(都讀過原始碼)

| 系統 | 主要型間隔 | 有框型的接縫 | 交接圓角 | 選單基準 |
|---|---|---|---|---|
| Carbon ComboButton | `column-gap: 1px` | 只有主要型 | v12 為 0 | 整組容器。React `mergeRefs(forwardRef, containerRef, refs.setReference)`;bottom、top 時選單寬 = 整組寬。實測:整組 162 → 選單 160(最小寬),整組 288 → 選單 288,左緣對齊,點主鈕不開選單 |
| Fluent v9 SplitButton | 主鈕右框 `colorNeutralStrokeOnBrand`(白線) | 箭頭鈕 `border-left-width: 0`,共用一條框 | 0 | 未查(另:箭頭鈕最小寬 24,為了 WCAG 點擊區;DS 不採 WCAG 2.5.8,見 hit-area-canonical) |
| Atlassian @atlaskit/button 25.8.6 split-button | 1px 分隔線(反白色,透明度 .64) | 分隔線用框色 | 0 | 未查 |
| Ant compact | 實心鈕用 1px ::before 分隔 | margin −1px 共用框 | 0 | 未查(另:疊層 z-index hover 4 > focus 3 > 平常 2) |
| Primer ButtonGroup、Polaris | — | margin −1px | 0 | 未查(另:hover、focus 時往上疊) |
| Material 3 SplitButton.kt | `BetweenSpace` 間隔 | — | 小圓角(不是 0) | 未查 |
| shadcn button-group | — | `border-l-0` | 0 | 未查(另:focus 時 z-10) |

Carbon 文件(usage.mdx):
- 選單最小 160。
- 「the menu component should not appear narrower but should extend to match the width of the menu buttons」。
- 「Combo buttons are available only as primary buttons」。
- Tab 先到主鈕、再到箭頭鈕(兩個 Tab 停點)。

## 分類與命名的參考資料(擁有者要 DS 定)

- 叫 **SplitButton** 的:Fluent v9、Atlassian、Material 3。
- Carbon 叫 **ComboButton**,和 MenuButton、OverflowMenu 同一頁「Menu buttons」。
- Ant 是 `Dropdown.Button`,也可以用 `Space.Compact` 組。
- shadcn、MUI 是 ButtonGroup 組出來,沒有獨立元件。
- DS 現況:
  - `ButtonGroup` 只有 gap 8,沒有黏合模式。
  - Button 有 `endIcon` 下拉箭頭(只用在有字的鈕)。
  - 純圖示選單鈕不畫箭頭(BL-043 甲)。
- 要定的:
  - 獨立元件,或是 ButtonGroup、Button 的模式?
  - 歸 Button 家族(spec 住 `components/Button`)還是選單家族?
  - 名稱。

## 還沒定、需要時請一次問擁有者一題

- 兩半各自停用的樣子、載入中的樣子。
- 支援哪些尺寸(圖示型的示意圖已畫 xs 到 lg)。
- hover、開啟、聚焦時那半邊往上疊,讓共用框和焦點框完整露出。這是 TT 的提案,擁有者沒有逐字定。

回覆可以直接給擁有者。TT session 開著的話,也可以用 send_message 傳給 session_01HSRtrEX2RdPRUdsnSxki6M。
