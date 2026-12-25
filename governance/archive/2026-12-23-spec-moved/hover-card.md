# hover-card.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/HoverCard/hover-card.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 與 Tooltip 的分界、純行為清單的舊寫法

規則留在 `hover-card.spec.md`「與 Tooltip 的分界」。

| 停留行為 | 滑鼠可移到浮層互動不消失 | 滑鼠可移到浮層而不消失（Radix grace area;WCAG 1.4.13 Hoverable 要求,見 F95），但內容**不可互動**——Tooltip 不放任何可點元素，需要互動內容一律改用 HoverCard |

**Fallback**：需要放按鈕 / 連結（滑鼠增強）→ HoverCard；鍵盤必須可操作的互動浮層 → Popover；一句話純文字 → Tooltip。

HoverCardContent 只提供：
- `z-50`（浮層層級;與 Popover 同一列、在 Toast 之下 —— HoverCard 不是 Tooltip,不跟 Tooltip 升到 Toast 之上。全 DS 層級表 → `packages/design-system/src/tokens/elevation/elevation.spec.md`「疊放順序」）
- 進出場動畫（fade + zoom + slide，方向感知）
- `sideOffset`（與 trigger 的間距）

## 為什麼沒有變體 story 的原句

規則留在 `hover-card.spec.md`「為何無 Inspector / ColorMatrix / SizeMatrix / StateBehavior」。

HoverCard 是**純行為 primitive**(只提供 hover 觸發邏輯 + 定位 + 動畫,不含視覺樣式),設計上刻意不擁有變體:

- **無 Inspector**:HoverCard 的互動 prop 只有 `sideOffset`(預設 8px,統一浮層間距)與 placement(side / align)(另有只能往更矮調的 `maxHeight`,見「邊界案例 / 空值」),再多就侵入 consumer 的職責。元件特有 `VisualVariants` story 展示「同一個 HoverCard primitive 如何被 ProfileCard / OverflowIndicator 兩個 consumer 包出完全不同的視覺」才是 HoverCard 的設計精神——互動 Inspector 無法呈現此點。
- **無 ColorMatrix**:HoverCardContent **不提供** `bg` / `border` / `shadow` / `rounded`(見本 spec「純行為 primitive」段),consumer 決定視覺(ProfileCard 亮色 card / OverflowIndicator 深色 tooltip 風格)。色彩不屬 HoverCard 職責。
- **無 SizeMatrix**:無 size prop,尺寸由 content 決定,寬高繼承 consumer。
- **無 StateBehavior**:passive open / close(hover 觸發),無 hover / selected / active / disabled——這些屬於 consumer 元件(ProfileCard 的 section, OverflowIndicator 的 item)。

對應 anatomy story:保留 `Overview` + 元件特有 `VisualVariants`(展示 primitive + consumer 視覺解耦的 hero story)。

## 關鍵資訊、觸控與離視窗邊距離的原句

規則留在 `hover-card.spec.md`「邊界案例 / 空值」。

- ❌ 把關鍵資訊放在 HoverCard — 要滑過停 0.7 秒才開、滑鼠路過就收,卡內按鈕鍵盤也進不去(見 A11y 預設),關鍵資訊會被錯過〔UD-U1021-27〕;關鍵 info 直接顯示或 Popover(click 觸發)

- 「滑過一定看得到卡」——要滑過停 0.7 秒(`tokens/motion/motion.spec.md` rich)才開、滑開就收;關鍵資訊不可只放 HoverCard〔UD-U1021-27〕(見禁止事項)

- **觸控**(2026-12-04,BL-006;真機手感待 user 看預覽):手指進出觸發點與卡片走跟滑鼠同一條路、同一組延遲(`packages/design-system/src/lib/touch-hover.ts`;user 2026-09-26 原話「反而可能會考慮是否全面讓手機也有hover事件，然後整個行為都跟desktop web一樣，沒有任何客製。」,11-28 列待辦通盤解決)—— 按住超過 open delay 才開,手指抬起 = 指標離開,照 close delay 收;點一下時觸發點拿到焦點的瀏覽器照「A11y 預設」的聚焦開卡

- **浮層超出 viewport**:Radix collision 自動 flip / shift,離視窗邊 `collisionPadding` = 8(與其他浮層同一個常數,唯一住處 `packages/design-system/src/tokens/elevation/elevation.spec.md`「視窗邊緣碰撞」;2026-12-08 BL-352 前是 12,理由「補 Radix rounding、保證視覺 ≥ 8」實量不成立 —— 修前貼邊就是 12、沒有少,已改回 8);高度上限 = 觸發點那一側的可用高,`maxHeight`(數字 px 或字串,2026-11-24 起)只能再往更矮調(公式與常數的唯一住處 `packages/design-system/src/tokens/elevation/elevation.spec.md`「浮層高度上限」)+ flex chain 壓縮 scroll(M25)
