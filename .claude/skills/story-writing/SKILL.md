---
name: story-writing
description: 新增、修改、合併、刪除或檢閱 Storybook 範例（*.stories.tsx）時使用。從讀者的問題選擇展示、設計規格或設計原則，核對元件、主規格和實際操作。
---

<!-- _generated: scripts/tools/gen-codex-adapter.mjs; source: packages/design-system/ds-canonical/skills/story-writing/SKILL.md; provider: claude; do not edit this adapter view. -->
<!-- @implements packages/design-system/ds-canonical/rules/story-rules.md#整頁情境 「- 組合既有元件時，先讀 `references/story-baseline-registry.json` 指向的完整範例與共用工具。」 -->
<!-- @implements packages/design-system/ds-canonical/rules/story-rules.md#規格與範例雙向檢閱 「2. **從畫面核對來源。** 用同一組條件比較規格、實作與畫面。」 -->
<!-- @implements packages/design-system/ds-canonical/rules/story-rules.md#規格與範例雙向檢閱 「1. **從規格找證據。** 看使用者能否找出預設、選擇條件、會改變結果的邊界，以及出錯後怎麼恢復。」 -->
<!-- @implements packages/design-system/ds-canonical/rules/story-rules.md#範例最高準則 「每則公開範例都要讓讀者多做一個決定，或看懂一個原本無法驗證的結果。」 -->
<!-- @implements packages/design-system/ds-canonical/rules/spec-rules.md#與 Storybook 交叉檢閱 「新增、修改或審查規格時，依 [規格與範例雙向檢閱](story-rules.md#規格與範例雙向檢閱) 從來源和畫面各走一次。」 -->
<!-- @implements AGENTS.md#每次任務前的 6 條 mindset 「**範例必真實業務場景**——Jira / Stripe / Notion / Figma 可辨識情境」 -->

# 整理 Storybook 範例

先讀 `packages/design-system/ds-canonical/rules/story-rules.md`，判斷要保留哪些內容。以下按需查閱。

## 找出讀者的問題

先說清楚誰在做什麼、哪個條件會改變結果。讀元件主規格、實作與既有三層，再看相近元件能否直接連用。規格和實作有出入時，用預設值、測試和實際畫面查明原因。若仍涉及產品選擇，列出差異待決，不替產品新增規定。

## 決定怎麼改

| 這次的工作 | 下筆前先做 |
|---|---|
| 新增 | 先操作最接近的例子，試著用現有控制項重現。 |
| 修改 | 先照「範例最高準則」重判該不該留。依讀者要完成的任務決定名稱和位置。只改受影響的層，核對預設、連結和其他層的說法。舊 ID 不構成保留理由。 |
| 合併或刪除 | 暫時移除舊例，在保留的例子重做原任務。搜尋舊 ID、匯出名、顯示名，以及依賴它的連結、註解、測試和量測。先轉移仍有效的用途。 |

拿不準是否值得另拆一例時，試做[範例取捨](references/example-selection.md)的對照題。

## 套用寫法

- **展示與設計原則**　查[能力對照與使用指引](references/category-templates.md)。組合既有元件時，從 `ds-canonical/references/story-baseline-registry.json` 找到同用途的實例和工具，讀原始碼，核對結構並說明必要差異。命中 `antiPatterns` 一律攔下。
- **設計規格**　依[設計規格頁](references/anatomy-standard.md)逐章檢閱。從實作核對預設、尺寸與 token，再用真實部位驗證。

## 驗收

依 `story-rules.md` 的「規格與範例雙向檢閱」走一遍，再做[交付檢查](references/self-check.md)。把保留或移除的原因、換情境的題目與作答、ID 變動、檢查結果及未量項目寫進交件報告。不要另建規格副本。

改到範例，`release:status` 的「防線健康」就列出 `/story-writing` 該跑，做完照它印的指令記一筆。全部元件一起看（含跨元件重複）由 `/design-system-audit --deep` 第 24、25 項做，同一處每 90 天提醒。
