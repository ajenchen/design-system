---
name: ux-audit
description: Behavior audit by operating the screen — keyboard, focus, ARIA state, motion, drag/zoom, empty/loading/error states. Invoke when user says「鍵盤用不了」「focus 跑飛」「動畫怪怪的」「無障礙檢查」, auto-invoked by `/component-quality-gate` Phase 4.5 (advanced mode) and `/design-system-audit` Dimension D4. Not for pixels (/visual-audit) or code (/product-ui-audit).
---

<!-- _generated: scripts/tools/gen-codex-adapter.mjs; source: packages/design-system/ds-canonical/skills/ux-audit/SKILL.md; provider: claude; do not edit this adapter view. -->
<!-- @implements AGENTS.md#稽核 canonical 「D1 設計語言 / D2 程式語言 / D3 效能 / D4 UX / D5 視覺 / D6 原則自檢」 -->
<!-- @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M11 「改完 UI 後 present 前必親自走 7 題 self-test(static / hover / focus-visible / active / keyboard / 範例真實性 / CSS 對稱)」 -->

# UX Audit — 走一遍才知道的行為

畫面正常、程式正常、效能正常,只用鍵盤的人還是可能卡住,讀屏可能什麼都沒念。這支技能把畫面實際操作一遍,只回報、不改程式。

## 觸發時機(對齊 shared governance 稽核 canonical)

| 情境 | 走多少 |
|------|--------|
| 新元件合併前 | 全部 5 段 |
| 元件加新功能 | 只走新的操作,5 段都看 |
| 產品要給人看之前 | 從頭到尾只用鍵盤走完整個流程 |
| 日常小修 | 主要操作用鍵盤走一次 |

前三列必做。

## Preconditions

- 只查網頁;別的平台的畫面與程式交給那個平台元件庫附的技能,怎麼認照 `/ui-flow`「先認要做哪個平台」。
- 看得到、按得到目標:元件用 Storybook,產品頁用跑起來的網址。
- 一次查很多元件時,先列出全部可操作的元件,照浮層 → 表單 → 清單列 → 單顆控制項的順序走。

## Workflow

### Phase 0 — 先讀機器結果

機器已經判的只引用結果,不再手查;`lint:imports` 只認得固定寫法,它沒報的,Phase 1 照樣走:

- 產品 repo:`npm run audit:a11y`(名稱、角色、對比、對話框焦點)與 `npm run lint:imports`(正數 `tabIndex`、拿掉焦點框、可點的 `<div>`、對話框標題、只靠顏色)。`audit:a11y` 只看入口頁、`audit-pages.json` 列出的頁、`audit-states.json` 列出的狀態,沒列到的頁與狀態自己走。
- DS 元件:同一個 commit 的 PR CI 無障礙檢查結果。

### Phase 1 — Keyboard navigation

1. **Tab order**:順序跟畫面閱讀順序一樣,沒有大於 0 的 `tabIndex`。
2. **Focus visible ring**:每個停得到的地方都看得到焦點在哪,沒有被裁掉或蓋住。按鈕、選項畫的是框,用滑鼠點時不出現;打字的欄位與下拉欄位不畫框,看欄位邊框變色,用滑鼠點也會亮。逐類照 `packages/design-system/ds-canonical/references/focus-canonical.md`「規則二」的表。
3. **啟動鍵**:按鈕按 Enter 與空白鍵都有反應;連結只要 Enter([W3C APG 連結](https://www.w3.org/WAI/ARIA/apg/patterns/link/))。選單項目、勾選框、單選照元件規格。
4. **方向鍵**:選單、選項清單、分頁籤(`Tabs`)、分段按鈕、單選組、工具列、側欄選單、樹各是一組,Tab 只停一次,裡面用方向鍵走;頁碼列(`Pagination`)、導覽連結、對話框底部的按鈕、一般清單是每個各停一次。逐個元件照 `packages/design-system/ds-canonical/references/keyboard-model-canonical.md`「套到本 DS」。
5. **Esc**:對話框、浮層、側滑面板、下拉選單都關得掉,一次只收一層;焦點所在的欄位改過、就地編輯中、拖曳中,第一下先還原那一個,第二下才關。並排的 AI agent 面板不會被 `Esc` 關。照同一份「`Esc` 一次只關最內層(全 DS 規則)」。
6. **焦點不跑出去**:對話框開著時,Tab 走不到底下的頁面。
7. **焦點去對地方**:用 `Esc` 關掉、或選了一項,焦點回到打開它的那顆按鈕;按 `Tab`、點外面關掉的去處不同,照同一份「關了之後焦點去哪」。

### Phase 2 — Focus management

1. **換頁或載入新內容**:焦點到新內容的開頭(主要區塊或第一個標題)。
2. **送出失敗**:焦點到第一個填錯的欄位,讀屏念得到錯在哪。
3. **展開區塊**:焦點留在展開的按鈕上。
4. **刪掉一列**:焦點到旁邊那一列,不跳回頁首。

### Phase 3 — ARIA correctness

1. **角色**:跟實際行為一樣(選單是 `menu`、對話框是 `dialog`)。
2. **名稱**:圖示按鈕有名稱;有文字的按鈕不再另外寫一份。
3. **會打開東西的按鈕**:有 `aria-haspopup`,開關時 `aria-expanded` 跟著變。
4. **選取、勾選、按下**:`aria-selected`、`aria-checked`、`aria-pressed` 跟畫面一致。
5. **會變的訊息**:讀屏會念。要馬上處理的錯誤立刻念,一般通知等空檔再念。
6. **裝飾與隱藏**:裝飾圖示有 `aria-hidden`;看不到的東西 Tab 停不到。

### Phase 4 — Animation / interaction canonical

1. **動畫時間**:照 `packages/design-system/src/tokens/motion/motion.spec.md`「產品怎麼寫動效」的情境表(150 / 200 / 250ms)。更長的要有 `@motion-allow` 理由,播放時不擋輸入。
2. **減少動態**:系統要求減少動態時,會移動或縮放的不播(同一節)。
3. **縮放一格**:照 `packages/design-system/ds-canonical/skills/visual-audit/references/visual-checklist.md`「10. Zoom / step 幅度」。
4. **滑過延遲**:提示 500ms、滑過卡片 700ms(`packages/design-system/src/tokens/motion/motion.spec.md`)。
5. **拖曳**:指標拖出範圍仍跟著走,放開或失去焦點就停。

### Phase 5 — 狀態與髒資料

1. **缺值**:沒有標籤、空陣列、表情符號、超長單字、由右到左的文字,都不當掉、不撐破版面。
2. **沒有資料**:用 `Empty`,看得出下一步要做什麼。
3. **載入中**:該讓人繼續打字的欄位不鎖住。連按兩下不會送出兩次,按鈕載入時焦點留在原處(`packages/design-system/src/components/Button/button.spec.md`「loading」)。產品自己畫的載入區塊要有 `aria-busy`(DS 元件自己會加)。
4. **出錯**:區塊載入失敗用 `<Alert variant="error">` 加重試;欄位填錯用 `<FieldError>`。非同步失敗也要看得到,不能沒反應。整頁都載入不出來時,用 `Empty` 加「重新載入」,寫法見 `packages/design-system/src/components/Empty/empty.spec.md`「整頁狀態」。
5. **成功**:看得到結果(提示訊息、行內打勾、狀態改變)。
6. **變動中的資料**:選項代號重複;已選的項目被刪掉;停用時外部改了值;中途從不受控變成受控(元件規格寫明不支援的除外);超過 50 筆;關掉對話框後非同步才回來。都不當掉、不留舊值。

### Phase F — Report and route

```markdown
# UX Audit — {範圍} — {YYYY-MM-DD}

鍵盤 {通過 / N 條} · 焦點 {…} · ARIA {…} · 動效與互動 {…} · 狀態 {…} · 沒走到 {哪些、原因}

| 嚴重度 | 誰決定 | 操作步驟 | 看到什麼 | 應該怎樣 | 規則 |
|---|---|---|---|---|---|
| P1 | P2E | 只用鍵盤打開「篩選」再按 Esc | 焦點跑到頁首 | 回到「篩選」按鈕 | Phase 1 第 7 項 |
```

嚴重度與誰決定(P2E 自己修、P2H 交使用者)都照 `packages/design-system/ds-canonical/skills/product-ui-audit/references/report-template.md`「Severity 分類」。報告交回呼叫的人接著修,不停下來等確認。

## 相關

- 哪一支稽核報哪一種問題 → `packages/design-system/ds-canonical/skills/product-ui-audit/SKILL.md`「同一個問題誰報」。
- 操作起來卡、慢 → `packages/design-system/ds-canonical/skills/performance-audit/SKILL.md`。
- 元件合入 DS 前由 `packages/design-system/ds-canonical/skills/component-quality-gate/SKILL.md` Phase 4.5 叫這支(DS repo 專用;使用端的元件用 `/product-ui-audit` 稽核)。
