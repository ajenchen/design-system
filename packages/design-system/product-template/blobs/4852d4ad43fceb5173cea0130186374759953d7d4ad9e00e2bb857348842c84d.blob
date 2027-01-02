---
name: code-quality-audit
description: Clean code 量化稽核 — `any`、沒人用的 export、檔案太長、函式太長、循環相依。全部檔案的判定由 PR 的 CI 跑,本技能讀同一個 commit 的結果來整理與修,不重跑;還沒有 CI 結果時才在本機跑 scope=changed 或 scope=component:X。Auto-chain by `/design-system-audit --deep` Dim 27 + `/component-quality-gate` Ship phase(新元件由它串到)。不管設計規則(/design-system-audit、/product-ui-audit)。
---

<!-- _generated: canonical provider skill projection; source: skills/code-quality-audit/SKILL.md; provider: claude; do not edit this adapter view. -->

> **Product-role projection(build 自動)**:本 skill 的執行步驟已只保留本 product repo 實際存在的指令。DS-author-only executor 會被改寫為 browser/manual/product-CI 等價驗證,不得在 product 中嘗試不存在的腳本。
<!-- @implements AGENTS.md#元件完成 + Exploration 「merge 前 invoke `/component-quality-gate`(35 項 + visual + clean-code 三層)」 -->
<!-- @implements node_modules/@qijenchen/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「確定性的檢查不得只住在「要人或門檻叫才跑」的技能裡 → 進 PR CI 或發版步驟;技能只讀 CI 在同一個 commit 的結果,不重跑」 -->

# Code Quality Audit — 程式整潔

## 為什麼要這 skill

`/design-system-audit` 管設計、規格與共同規則。程式本身整不整潔(型別、檔案與函式長度、沒人用的 export、循環相依)由這支管,它的 Dim 27 指到這裡。只查網頁的程式(TypeScript);別的平台的程式交給那個平台元件庫附的技能,怎麼認照 `/ui-flow`「先認要做哪個平台」。

## 6 個 check

| # | Check | Severity | 如何判定 |
|---|-------|---------|---------|
| 1 | `any` 使用 | P0 | grep `: any` / `as any` / `<any>` / `any[]` / `Record<X, any>`;支援 `// any-allow: {rationale}` 逃生口(同行或上一行) |
| 2 | File size(.tsx)| P0 > 800 / P1 > 500 | `wc -l`;budget 500 / transition cap 800(數字住 `npm run typecheck && npm run build && npm run governance:check` 的 `FILE_SIZE_BUDGET_TSX` / `FILE_SIZE_TRANSITION_CAP`;the installed immutable governance checker 只管治理 md,是另一條政策)|
| 3 | Long function | P1 > 80 行 | 從 `function` / `const` 宣告那一行,數到同縮排的 `}` |
| 4 | Dead export | P1 | `export` 名稱在其他 src/ 檔無出現;exempt `*Props/Options/Config/Args/Context/Variants/Value` 型別 API 慣例,與複合元件零件、狀態型別的字尾(DS repo 專用:完整清單在程式 `checkDeadExports`);免查的沒列出來不代表有人用 |
| 5 | Circular dep | P0 | DFS import graph,找 cycle |
| 6 | Magic number | P1 | 這裡不查。DS repo:寫死的色值與間距沒有程式判,由 `/design-system-audit` 第 9 維逐檔讀元件時一起判;使用端:由出貨的寫入檢查擋,`npm run governance:check` 會再判一次 |

## When to run

- **有 PR**:讀同一個 commit 的 CI 結果。CI 對全部檔案跑,新增的 P0 會紅。
  - DS repo 專用:看 `ci.yml` 的 `governance-control-plane` 工作,名稱以「Deterministic checks」開頭的那一步。綠燈時也會印 P1,但每一類只印前 10 條;要看完整的 P1,在本機縮小範圍跑一次。
  - 使用端:看 `Verify consumer`。它只判第 1 項與第 2 項的 P0(超過 800 行);第 3、4、5 項沒有機器判,照上表「如何判定」自己查。
- **還沒推上去**:在本機跑。
  - DS repo 專用:`npm run typecheck && npm run build && npm run governance:check`(跟 `origin/main` 的共同起點之後改到的檔,含還沒 commit、還沒 `git add` 的;找不到起點會紅);只看一支元件用 `--scope=component:<Name>`。加 `--check` 時有 P0 就結束碼 1。範圍都不含範例檔,跟 CI 一樣。
  - 使用端:`npm run governance:check`,判的範圍同 `Verify consumer`。

## Workflow

1. 照「When to run」拿到結果。
2. P0 必修。P1 不擋,逐條列出來;有測試保得住行為的就修。
3. 照下表修,修完再跑一次同一個範圍。

| 發現 | 怎麼修 | 不能這樣 |
|---|---|---|
| `any` | 寫出真正的型別。真的寫不出來才加 `// any-allow: {rationale}` | 不寫理由就留著 |
| 檔案或函式太長 | 照責任拆開,測試與公開 API 不變 | 沒有測試就硬拆 |
| 循環相依 | 把兩邊都要用的部分抽到第三個檔 | — |
| 沒人用的 export | 先確認套件出口沒有它,再刪;有它的是公開 API,照相容政策走(DS repo 專用:`node_modules/@qijenchen/design-system/ds-canonical/references/props-naming.md`「相容政策」) | 只看這個 repo 就刪公開 API |

這些都是工程決定,自己修完並驗證。只有修法會改變公開元件的意思、流程或畫面,而且有真的取捨時,才交使用者決定。

## Integration points

| 誰會用到 | 怎麼用 |
|---|---|
| `/design-system-audit` Dim 27 | `--deep` 讀 CI 在同一個 commit 的結果,不重跑 |
| `/component-quality-gate` Ship | 看這支元件的結果 |
| 寫檔後的檢查(DS repo 專用:the installed immutable governance checker) | 只看 `any` 與檔案長度 |
