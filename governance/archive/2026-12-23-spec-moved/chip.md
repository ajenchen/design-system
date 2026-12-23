# chip.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Chip/chip.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 選到就露出來的起因(user 2026-11-11 回報)

規則留在 `chip.spec.md`「menu — 水平捲動 + show-all navigator dropdown」。

2026-11-11 前捲動只寫在選單的處理程式裡,直接點同一顆半露的 chip 不會捲 —— user 回報(逐字)「點擊選單的項目會直接調整chip的捲軸，使其更好被閱讀 然而直接在同樣的情況在非選單的地方點擊相同的項目卻不會有任何捲動」

## 方向鍵移到 chip 的舊寫法與實測

規則留在 `chip.spec.md`「menu — 水平捲動 + show-all navigator dropdown」。

2026-11-11 前這裡寫「焦點移動時 chip 隨 scroll 進入視圖」,實測不成立:Chromium 對水平部分可見的 chip 不捲，焦點可停在淡出區裡
