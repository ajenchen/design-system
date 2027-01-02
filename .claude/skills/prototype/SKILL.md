---
name: prototype
description: Build web UI prototypes / MVPs via a structured UX workflow — benchmark world-class, evaluate against DS + business, produce 2-3 shortlisted candidates as Storybook explorations, self-audit via product-ui-audit, let stakeholders decide. Invoke via /prototype ONLY when user explicitly uses the words「prototype」「MVP」「原型」 in their message (e.g.「做 prototype」「做 MVP」「做原型」「prototype 一個 X」). **DO NOT auto-invoke on casual phrases** like「怎麼做世界級」「給我幾個方案」「比版本」「比幾個版本」「還能怎麼做」「有哪些選項」— these are ambient conversation / thought-partnering, not explicit skill requests; instead ask「要走 prototype skill 正式流程嗎?還是只想先口頭討論?」to confirm before invoking.
---

<!-- _generated: scripts/tools/gen-codex-adapter.mjs; source: packages/design-system/ds-canonical/skills/prototype/SKILL.md; provider: claude; do not edit this adapter view. -->
<!-- @implements AGENTS.md#稽核 canonical 「**Stakeholder-visible artifact**(prototype / 元件 merge / 產品 demo)**必過 code + visual 雙層 audit**(搭配 M6+M10)」 -->
<!-- @implements AGENTS.md#元件完成 + Exploration 「比稿 `apps/<app>/src/explorations/`(`*.v1.stories.tsx` + `notes.md`,定案才升級 patterns/ 或 components/)」 -->
<!-- @implements AGENTS.md#每次任務前的 6 條 mindset 「每個設計決策都要能回答「Polaris / Material / Atlassian / Ant / Carbon / Apple HIG 怎麼做?」」 -->


# Prototype Workflow

先對標世界級產品，再用設計系統和業務需求篩選，做出 2–3 個能實際操作的候選，自己檢查過，再由使用者決定。不憑感覺直接畫一版。

## When to run

使用者明說「prototype」「MVP」「原型」才走這套流程。說「給我幾個方案」「比版本」「怎麼做世界級」時，先問要走正式原型流程，還是先口頭討論。

看的是**方向定了沒有**，不是畫面多少：只有一個畫面但做法還沒定，照走；做法已經定了的功能直接實作，使用者明說要做原型的照走。

不走這支：檢查做好的畫面（`/product-ui-audit`）、定案後交付（`/delivery-handoff`）、單一元件或規則的諮詢（直接回答）。

## Preconditions

在專案根目錄執行（共用規則要在根目錄開才會載入）。只做網頁的原型；別的平台走那個元件庫附的技能，不走這支，怎麼認照 `/ui-flow`「先認要做哪個平台」。

## 6-Phase Workflow

**什麼時候問使用者**：只有選不同答案會做出不同的產品、UI 或 UX 結果，而且需求、規格和證據都判定不出來時才問。研究夠不夠、工程成本、檢查結果、整理檔案，都自己判斷，結果寫進回報。

**怎麼問**：題目備妥就先問，同時備妥的合成一次問；列出每個選項做出來有什麼不同，寫明推薦哪個和理由，並留一個「都不要，重新評估」。

### Phase 0 — Clarify

從需求整理出五件事：要做什麼、給誰用、他們在什麼情境要完成什麼、怎麼算成功（有數字就寫）、限制（最窄的螢幕寬、無障礙程度、時程）。寫成一段摘要，記進 `notes.md`。

需求已經講清楚的直接用。使用者是誰、要完成什麼，這兩件找不到就要問，不能寫成「一般使用者」。

### Phase 1 — Benchmark research

照 [benchmark-sources](references/benchmark-sources.md) 選至少 5 家，每家記兩類：

- **看得到的**：核心做法、版面、互動、各種狀態、無障礙，附截圖或連結。
- **背後的物件**：有哪些物件、怎麼關聯、每種角色能做什麼。記法照 [ooux-template](references/ooux-template.md)「Phase 1 用法」。只看外觀會抄到樣子，抄不到資訊架構。

整理成一張比較表（參考對象、做法、關鍵機制、物件、連結），就繼續下一步。來源不夠就自己補。研究發現原本的問題設錯了，才回 Phase 0。

### Phase 2 — Evaluate candidates

照 [evaluation-matrix](references/evaluation-matrix.md) 替每個候選打分並寫理由，再決定做哪幾個：

- 可行的候選有兩個以上，而且做出來是不同的產品結果：附上評分和推薦，請使用者選 2–3 個。使用者也可以混搭，例如 A 的互動配 B 的版面，算一個新候選；AI 想混搭也要列成新候選給使用者選，不直接做。
- 需求、規格和證據已經排除其他候選，只剩一個可行：記下理由，直接做這一個，不要硬湊出選擇題。

淘汰的候選和原因都寫進 `notes.md`。

### Phase 3.0 — Build Object Map（畫候選畫面之前）

寫任何候選畫面前，先照 [ooux-template](references/ooux-template.md)「Phase 3.0」定出一份物件地圖，寫進 `notes.md`，所有候選共用。候選之間差在畫面形式、先顯示哪些資訊、動作的順序。物件的定義如果不一樣，使用者會變成在比資料模型，除非這個功能要決定的就是資料模型。

需求只牽涉一個物件和一個動作，或只改外觀、不動資料時跳過，並在 `notes.md` 寫明跳過的理由。一個物件但屬性或動作多的，至少列出它的屬性和動作。

### Phase 3 — Design each shortlisted candidate

1. 寫程式前，照 `packages/design-system/ds-canonical/references/ssot-consultation.md`「視覺決策 → 必查清單(完整)」查過現成元件、規格和設計代碼，並照同檔「強制 Checklist — 新 tsx 檔 top-of-file 註解」寫在檔頭；版面基礎照 `packages/design-system/ds-canonical/references/build-ui-canonicals.md`「Layout primitive 特別子集」。
2. 照 [proposal-template](references/proposal-template.md) 建檔案。每個候選一個 story 檔，至少三個真實業務情境，能實際操作。
3. 候選可能需要新元件時，先試著用現成元件組，組得出來就不用新元件。組不出來就在 `notes.md` 寫明缺什麼、為什麼，Phase 4 一起給使用者看；兩種做法都做得到、而且使用體驗不同時，才先問使用者。原型階段不把新元件加進設計系統。

這個階段看的是做法可不可行，不追求每個像素都精修，也不用寫完整測試。

### Phase 3.5 — Self-audit（自己先檢查六個面向）

給使用者看之前，每個候選都要照 [audit-checks](references/audit-checks.md) 檢查並修好。沒過就不進 Phase 4。

### Phase 4 — Present & stakeholder decision

在 `notes.md` 為每個候選寫：一句話定位、三個適合的情境、三個不適合的情境、Storybook 連結。可以推薦一個並說明理由，但由使用者決定。

使用者的決定有四種：

- **採用一個**：正式程式寫進 app 的正式位置，用現成元件完成，不從 `explorations/` 匯入；採用的那一版比稿移到 `explorations/_archive/` 留作紀錄。需要新元件時，在設計系統 repo 走 `/new-component`（DS repo 專用）；在產品 repo 就附上這份比稿向上游提需求。之後交付走 `/delivery-handoff`。
- **修改後再看**：同一個候選做下一版 `.v2`，重跑 Phase 3.5。
- **混搭**：做成新的候選，重跑 Phase 3 到 3.5。
- **都不採用**：保留紀錄，問題還在就回 Phase 0。

### Phase 5 — Cleanup

在 `notes.md` 補上最後決定，以及其他候選為什麼沒選。沒採用的候選留在原處或移到 `explorations/_archive/`，不刪，下次遇到類似問題還用得到。
