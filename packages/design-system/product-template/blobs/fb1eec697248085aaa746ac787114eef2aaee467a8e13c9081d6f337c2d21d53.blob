---
name: code-quality-audit
description: Clean code 量化稽核 — `any` 使用 / dead export / file size / long function / circular dep / magic number。補 `/design-system-audit` 只管「design canonical」的缺口。scope=all 的確定性判定每個 PR 由 CI 跑(P0 只准縮的基準;觸發照 rule-placement.md「觸發層級」),本技能讀同一個 commit 的 CI 結果看細節、不重跑;手動 /code-quality-audit scope=changed OR scope=component:X 做聚焦檢視。Auto-chain by `/design-system-audit --deep` Dim 27 + `/component-quality-gate` Ship phase + `/new-component` Phase 4.5。
---

<!-- _generated: canonical provider skill projection; source: skills/code-quality-audit/SKILL.md; provider: claude; do not edit this adapter view. -->

> **Product-role projection(build 自動)**:本 skill 的執行步驟已只保留本 product repo 實際存在的指令。DS-author-only executor 會被改寫為 browser/manual/product-CI 等價驗證,不得在 product 中嘗試不存在的腳本。
<!-- @implements AGENTS.md#元件完成 + Exploration 「merge 前 invoke `/component-quality-gate`(35 項 + visual + clean-code 三層)」 sha:3b1de36a379b -->
<!-- @implements node_modules/@qijenchen/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「確定性的檢查不得只住在「要人或門檻叫才跑」的技能裡 → 進 PR CI 或發版步驟;技能只讀 CI 在同一個 commit 的結果,不重跑」 sha:a2e73f262aad -->
<!-- @implements-reviewed 2026-12-22: 這段只改了發現鍵那一句,換成「鍵只寫是哪一種發現,會漂的讀數放明細」與「零捕獲、檢查重疊、貴又零捕獲判「留」記進」判定紀錄(BL-490);本處引文那一句字沒變,判定不用改 -->
<!-- @implements-reviewed 2026-12-07: 這段這版加了「凍結名單不是終點」一條(凍結名單要寫到期日與讀者,PR 由 gate-reachability-invariant 判、防線健康逐份印長度與到期日並在過期時停在合併前);新的那條不靠這支技能執行,本技能宣告的觸發那一層沒變,判定不用改 -->

# Code Quality Audit — Clean Code 量化稽核

Scope:**tsx / ts code hygiene**,跟 design canonical 正交。

## 為什麼要這 skill

`/design-system-audit`(全 dim per design-system-audit SSOT)管 design / spec / canonical correctness。但 **clean code 面向**(`any` 濫用 / dead export / 函式爆長 / circular dep / 檔案超標)**無任何 dim 覆蓋**。每次建元件 / audit / ship 都該跑這層。

## 6 個 check

| # | Check | Severity | 如何判定 |
|---|-------|---------|---------|
| 1 | `any` 使用 | P0 | grep `: any` / `as any` / `<any>` / `any[]` / `Record<X, any>`;支援 `// any-allow: {rationale}` 逃生口(同行或上一行) |
| 2 | File size(.tsx)| P0 > 800 / P1 > 500 | `wc -l`;budget 500 / transition cap 800(tsx SSOT = `npm run typecheck && npm run build && npm run governance:check` + the installed immutable governance checker;the installed immutable governance checker 僅管治理 md,數字精神一致非同一 policy)|
| 3 | Long function | P1 > 80 行 | naive:`function`/`const` 宣告到 matching `}` indent 行距 |
| 4 | Dead export | P1 | `export` 名稱在其他 src/ 檔無出現;exempt `*Props/Options/Config/Args/Context/Variants/Value` 型別 API 慣例 |
| 5 | Circular dep | P0 | DFS import graph,找 cycle |
| 6 | Magic number | P1 | 覆蓋不完整 → 由 token 防線(the installed immutable governance checker + the installed immutable governance checker)層負責(primitive color / shadow / Tailwind v4 `[--foo]`);本 skill 不重複 |

## When to run

- **Daily**:`/code-quality-audit --scope=changed`(git diff)
- **Component ship**:`/component-quality-gate` Ship phase auto-chain
- **New component**:`/new-component` Phase 4.5 auto-chain
- **每個 PR**:CI 跑 `code-quality-audit.mjs --scope=all --check`(ci.yml governance-control-plane 的 BL-279 那一步);沒有季度觸發
- **Focus one component**:`/code-quality-audit --scope=component:<Name>`
- **CI gate**:`npm run typecheck && npm run build && npm run governance:check`(P0 violation → exit 1)

## Workflow

1. Run `npm run typecheck && npm run build && npm run governance:check`
2. Triage findings into P0 / P1 / P2
3. Auto-fix trivial(unused imports,trivial `any` casts with obvious type)
4. 依 shared governance 的 Decision Authority classifier 分類並處理:
   - File-size P0 的 component architectural split、circular-dependency 重組、proper type
     與 long-function remediation 都是工程決策，依 Standing Authorization 自主完成並驗證。
   - 只有修法會改變 public component semantics、產品 workflow、interaction 或其他產品／
     UI／UX SSOT，且證據收斂後仍有真實取捨時，才停下取得 exact target-bound decision。
   - 無法分類時 fail closed 並補 source/evidence；task／deliverable 明確要求時才加
     independent review，不得用泛用 user approval 代替工程判斷。

## 禁止

- 禁 silent 吞 `any`(必加 `// any-allow: {rationale}`)
- Dead export 若只是 implementation residue，依 usage/public-surface evidence 自主移除；若會
  改變 public component semantics，依 authority classifier 判定是否存在真正 UI/UX 取捨。
- Long function 依 tests、public API 與行為不變證據自主重構；禁無證據硬拆。

## Integration points

| Skill / Hook | How |
|---|---|
| `/design-system-audit` Dim 27 | `--deep` 必 chain 本 skill scope=all |
| `/component-quality-gate` Ship | chain 本 skill scope=component:{Name} |
| `/new-component` Phase 4.5 | 元件建完必跑 scope=component:{Name} |
| Hook the installed immutable governance checker → the installed immutable governance checker | PostToolUse Edit/Write on src/ — 只跑 any + file-size(quick);原 check_code_quality.sh folded(2026-05-13 dispatcher consolidation)|

## References

- `npm run typecheck && npm run build && npm run governance:check` — 實作
- the installed immutable governance checker(經 canonical post-edit dispatcher chain)— per-edit lite check
- 相關:token 防線 the installed immutable governance checker + the installed immutable governance checker(正交 — token 紀律 vs code 紀律)
