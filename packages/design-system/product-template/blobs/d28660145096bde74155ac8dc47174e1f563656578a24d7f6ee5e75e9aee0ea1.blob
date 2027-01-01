---
name: delivery-handoff
description: Generate stakeholder-ready handoff documentation when a product / feature is confirmed final. Produces Storybook handoff page + UI flow diagram + component usage inventory + token consumption report + a11y checklist + per-screen spec. Invoke via /delivery-handoff when user says「要交付」「handoff」「交付文件」「給 X 團隊的文件」「產品確認要上線了」. **只在產品確認 final 後才 invoke**,非 prototype 階段。
---

<!-- _generated: canonical provider skill projection; source: skills/delivery-handoff/SKILL.md; provider: claude; do not edit this adapter view. -->

> **Product-role projection(build 自動)**:本 skill 的執行步驟已只保留本 product repo 實際存在的指令。DS-author-only executor 會被改寫為 browser/manual/product-CI 等價驗證,不得在 product 中嘗試不存在的腳本。
<!-- @implements node_modules/@qijenchen/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「**user 主動叫的服務**(`on-demand`,理由寫 `service`):做原型、拍片、交付包、指定的獨立審查……是 user 要的產出,不是防線,可以 user 叫才跑;但說明不得宣稱定期 / 自動」 -->

# Delivery Handoff Workflow

功能定案後，把流程、每個畫面的規格、用到的元件與設計代碼，整理成一份給工程、PM、QA 或其他團隊看的交付包。內容一律取自真實的程式與 Storybook，不另畫示意圖。

## When to run

使用者說要交付、要 handoff、要給某團隊的文件，或產品確認要上線，而且下面的前提都成立時執行。

還在比方案走 `/prototype`。只要檢查設計系統用得對不對，走 `/product-ui-audit`。只要一張可操作的流程畫布，走 `/ui-flow`。

## Preconditions

- 功能已定案，有書面或對話裡的確認。
- 做的是網頁；是 iOS app 就不走這支，怎麼認照 `/ui-flow`「先認是網頁還是 iOS app」。
- `/product-ui-audit` 沒有 P0。P1 有處理計畫（建議，不擋）。
- 程式已經合併，或即將合併到 main。

少了必要的一項，先補那一項，不先出交付包。

## 5-Phase Workflow

### Phase 0 — Scope & audience

先從使用者的話、需求文件和程式找出下面三件事。範圍和讀者找不到才問，一次問完；格式沒說就用預設，並在回報寫明用了哪一種、可以換成什麼【AI 推導 2026-12-23】。

1. **範圍**：一個畫面、一條完整流程，還是整個模組。
2. **給誰**：這會決定重點，判定不出來就一定要問。工程和 QA 看實作參考、錯誤與邊界狀態；PM 看業務規則與邊界情況；設計看做法的理由；其他團隊看怎麼開始用。
3. **格式**：預設是 Storybook 頁。讀者不進 Storybook 時，另附 Markdown（可轉成 PDF）。

### Phase 1 — Inventory 生成

照 [inventory-checklist](references/inventory-checklist.md) 對目標功能的程式跑一次，得到元件、設計代碼與無障礙清單。數字都來自指令，不憑印象。

- Component / story 母集 = `inspect the installed package public exports and shipped stories` 產出的 manifest(禁憑記憶列)
  - 產品端讀套件附的 `ds-story-manifest.json`。它列出設計系統全部的元件和 story：交付頁要連到某個元件的範例時，名稱和 story id 照它寫。

### Phase 2 — UI flow 圖生成

先看這條流程有沒有現成的 `/ui-flow` 流程畫布：

- **有畫布**：交付頁連過去，不另畫一張。Markdown 要附圖時，從同一份流程資料匯出 Mermaid。
- **沒有**，或跨系統、後端時序、還沒有畫面的步驟：照 [flow-diagram](references/flow-diagram.md) 手寫 Mermaid。使用者要能操作的流程圖時才跑 `/ui-flow`。
- **一半有、一半沒有**：兩種圖都放，各畫自己的那一段，寫明從哪一步接過去。

圖上的每一步都要有依據，不一致時改圖。能操作的步驟對回程式裡的路由、點擊處理或導頁；不能操作的步驟對回規格，或程式裡的排程與 API。

### Phase 3 — Per-screen spec sheet

每個畫面、對話框或流程步驟寫一份，格式照 [handoff-template](references/handoff-template.md)「Per-screen Markdown Spec 範本」。寫使用者看到什麼、能做什麼、會得到什麼結果，不是照抄程式註解。錯誤、空白、載入中與邊界情況必寫，否則工程和 QA 會在這裡出錯。

### Phase 4 — Handoff Storybook page

在 Storybook 建 `Apps/{app-kebab-name}/{Feature Name} Handoff`，讓讀者打開一頁就看到全貌。放哪些 story、檔案放哪裡，照 [handoff-template](references/handoff-template.md)「Storybook Handoff Page 結構」。

### Checkpoint — Handoff evidence/readback receipt

交付前逐項打開確認，再把結果寫進回報：

- 範圍與讀者，以及讀者是從哪句話或哪份需求判定的。
- 交付頁連結。有 Markdown 就附路徑。
- 每個畫面都有規格，每個連結都點得開，流程圖的每一步都對得到畫面、程式或規格。
- 無障礙有幾項通過、哪幾項還要人看。

從需求、程式和測試判定得出答案的問題，自己改好再繼續，交付包不用先送使用者核准。只有兩種情況停下來問：發現會改變產品、UI 或 UX 結果的取捨，或對外分享等於做出需求裡沒有的商業承諾。

## 世界級 handoff 標準(reference)

對標 Figma Dev Mode 與 Zeplin（點得到元件、設計代碼與間距，逐頁規格）、Shopify Polaris 的 pattern 頁（流程、用法、邊界情況都有），以及 Material Design（畫面、規格、程式碼並列）。要量尺寸、間距或查設計代碼，讀者按 Storybook 工具列的「DS Devmode」再點元件就看得到，交付頁不自己畫標註。

## Non-goals

不含程式碼審查、實作與修錯、業務需求文件、發布排程與分支策略。
