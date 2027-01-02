# Provider-neutral Agent Skills charter

**Canonical owner:** `packages/design-system/ds-canonical/skills/**`. Runtime skill directories are deterministic provider views. Shared workflow meaning belongs here; provider identity, peer transport, discovery paths, and role bindings belong only to the provider registry.

## 這裡只收:可重複、可延遲載入的 Agent Skills workflow

每個 skill 一個 folder,內含:
- `SKILL.md` — frontmatter(`name` / `description`) + 完整 workflow body
- `references/` — 深度細節檔(AI 在跑 workflow 時按需讀)

**核心特徵**:正文只在相關或 user invoke 時載入,每次開場只載入 `description`；採 Agent Skills 共用形式，並投影到所有已認證 provider surface。只有改變產品／UI／UX SSOT 且仍有真實選擇或取捨時才設 user checkpoint；純工程／治理決策依 shared governance 的 `canonical-decision-authority` 自動收斂，純讀、deterministic 的 one-shot 檢查可無 checkpoint。

## 現有技能

什麼時候用、怎麼觸發,一律看各技能 `SKILL.md` 的 `description`,這裡不重寫(寫兩份就會不一樣)。

| 分類 | 技能 | 做什麼 |
|---|---|---|
| 稽核 | `design-system-audit/` | 設計系統本身的規格、程式、範例 |
| | `product-ui-audit/` | 產品畫面有沒有用對設計系統 |
| | `component-quality-gate/` | 元件合併前的 35 項檢查 |
| | `visual-audit/` | 像素層:對齊、間距、疊放 |
| | `ux-audit/` | 鍵盤、焦點、讀屏、動畫 |
| | `performance-audit/` | 重繪、記憶化、檔案大小 |
| | `code-quality-audit/` | 程式整潔:`any`、死匯出、檔案過長、循環相依 |
| 建造 | `new-component/` | 從零做一支元件 |
| | `story-writing/` | 寫、改、合併、檢閱範例 |
| | `prototype/` | 比稿與原型 |
| | `ui-flow/` | 把原型整理成流程畫布 |
| | `delivery-handoff/` | 定案的功能交給別人接手:文件加操作流程 |
| | `product-story-film/` | 產品宣傳影片;帶可執行程式,套件只裝在工作資料夾 |
| 修 bug | `bug-fix-rhythm/` | 多個修正的進行節奏 |
| | `scan-similar-bugs/` | 修完後掃同類 |
| 規則與回饋 | `ensure-canonical/` | 立新原則、把規則做成擋得住的防線 |
| | `propose-options/` | 提案前自檢、給 user 的決策頁 |
| | `codify-corrections/` | 把 user 的糾正寫進該住的家 |
| | `consumer-feedback-triage/` | 下游回報的查證與分流 |
| 治理 | `governance-health/` | 每月看指標、提退場與升級候選;快速版只查現在的狀態 |
| | `knowledge-prune/` | 治理文件與防線的深度瘦身 |
| | `canonical-reviewer/` | 治理改動的唯讀審查 |
| | `standard-release/` | 推送、PR、合併、發版 |
| 獨立審查 | `deep-audit-cross-codex/` | 雙方各自做完整稽核再對照;DS 單一問題的第二意見也走這支 |
| | `independent-review/` | 產品 repo 的唯讀第二意見 |

## 這裡**不收**(反例 + 正確去處)

| 疑似要放這但其實不是 | 實際應去 | 為什麼 |
|-------------------|---------|--------|
| 無需 AI 判斷的單次機械操作 | `scripts/` + package script | 可執行程式比 prompt workflow 可驗證 |
| 自動機械檢查(pre/post tool) | canonical hooks | skill 需 AI 走流程,hook 是 tool-level 自動 |
| 每 session 都要的 signal rule | shared governance instructions | skill 只在 invoke 時載入,會 miss signal |
| 隨時間變化的狀態(audit progress) | `memory/` | skill 是不變的 workflow,state 屬 memory |
| 元件 runtime primitive | `packages/design-system/src/patterns/` | skill 是 AI workflow,不是 UI code |

## 新 skill 的 criteria(必須全部通過)

1. **可重複 workflow**(單步 deterministic check 或明確多階段流程)
2. **權限路由明確**：產品／UI／UX SSOT 真取捨設 user checkpoint；純工程／治理決策不得設 user approval checkpoint
3. **只在特定 invoke 情境需要**(不是每 session signal)
4. **重複使用 ≥ 3 次**(一次性任務不建 skill)
5. **invoke trigger 明確**(frontmatter `description` 每次開場都會載入:只寫做什麼、user 說什麼或哪個條件會觸發、什麼時候不要用;流程、理由、沿革留在正文【AI 推導 2026-12-23】)。觸發層級(user 叫 / 機械條件 / 排程 / PR CI)照 `design-system-audit/references/rule-placement.md`「觸發層級」,在 `packages/design-system/ds-canonical/references/failure-class-registry.json` 的 `defenses` 登記一列;說明寫「定期 / 自動」卻算不到機械觸發,`scripts/gates/static/gate-reachability-invariant.mjs` 會紅
6. **provider-neutral core**；provider 專屬執行面只能是 thin adapter

任一不過 → 改建 script / hook / spec / shared-governance rule,不硬塞。

## SKILL.md 必須包含

```markdown
---
name: skill-name-kebab-case
description: 一句話說明 skill 做什麼 + 何時 invoke(user 說哪些話觸發)+ 什麼時候不要用(改用哪一支)
---

# Skill Title

## When to run
[明確觸發 trigger]

## Preconditions
[必要條件]

## Workflow
[單步 deterministic 檢查，或 Phase 1 / 2 / 3；只有產品／UI／UX SSOT 真取捨列 user checkpoint，工程／治理依 Standing Authorization]

## References
[指向 references/*.md 的深度細節]
```

## 建立前必 Read

本 README + shared governance instructions 的治理章節 + 最接近的既有 skill 當範本。
