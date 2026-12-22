---
name: ensure-canonical
description: User 說「確保 X 一定要 / 不可繞過 / 永不漂移 / ensure X always」trigger phrase → 查世界級對照、找住處、規劃多層防線(M19),至少 3 層落地。Invoke via /ensure-canonical OR auto-recognize trigger keywords(確保 / 一定 / 不可繞過 / 不准 silent / 永不漂移 / ensure / always / never bypass / never silent)。也收新原則:Invoke when user says「我想加一條設計原則 X」「新原則 Y」。
---

<!-- _generated: scripts/tools/gen-codex-adapter.mjs; source: packages/design-system/ds-canonical/skills/ensure-canonical/SKILL.md; provider: claude; do not edit this adapter view. -->
<!-- @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M19 「「確保 / 一定 / 永不漂移 / ensure / always」trigger → 自動 5-layer ≥ 3 層落地 + M8 + M17 + M10」 -->

# Ensure Canonical — User Trigger Phrase → Auto Defense-in-Depth

**目的**: User 提出「某事 X 一定要照規矩發生」類 request → 自動套 5-layer defense-in-depth(五層清單 = meta-patterns M14),不靠 AI 自律,不靠多次糾正,不留 silent bypass。 新增設計原則走同一條:User mandate「我說一條原則 → 自動轉化產生正確 artifacts 放正確位置」(2026-04-26,原在 codify-principle)。

**對應**:`packages/design-system/ds-canonical/rules/meta-patterns.md` M19。世界級對照 Spotify Backstage / Polaris / Material / Carbon 4 家「rule + lint + test + doc」共識。

## When to run

**自動 trigger keywords**(英中):
- 「確保 X / 確保所有 / 一定要 / 一律 / 永不漂移 / 不可繞過 / 不准 silent」
- 「ensure X always / X must / X required / never bypass / no silent X」
- 「規矩」+「發生 / 觸發 / enforce」
- 「自動 X / X must auto」

- 「我想加一條設計原則 X」「新原則 Y」(從零寫一條新原則,走同一條流程)

**手動 invoke**:`/ensure-canonical` 後接規則描述。

## When NOT to run

- 純資訊請求(「告訴我 X 是什麼」)
- 一次性 ad-hoc 操作(「修這 1 個 bug」)
- 已 codified rule 的 enforcement(走 audit 不走本 skill)

## Preconditions

- 讀 `packages/design-system/ds-canonical/rules/meta-patterns.md` M14 / M19(本 skill SSOT 上游)
- 讀 `packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md`(home placement)
- 該 rule 若仍有會改變產品／UI／UX SSOT 的真取捨 → Phase 5 列 human-only decision；純工程／治理 substantive 依 Standing Authorization 自主 finalize

## Workflow(8 phases)

### Phase 0 — Parse user rule(必跑)

從 user prompt 抽出:
- **Subject**: 「什麼事」(e.g. story splitting principle)
- **Constraint**: 「必 X」「禁 Y」(e.g. start+end icon 必合 WithIcon,不准拆兩 story)
- **Scope**: 全 DS / 特定元件 / 特定情境
- **Existing state**: 已有相關 canonical 嗎?(grep `packages/design-system/ds-canonical/{rules,references,skills,hooks}` / spec.md)

Output:
- **user 原話逐字**(引出處:對話日期 / 待辦 `source`);規則以原話為準。原話已在待辦正本 → 直接用該項的逐句覆蓋表(`node scripts/generators/backlog.mjs --brief BL-xxx`);還沒進正本 → 先照 `governance/backlog/README.md` 第 11 條登記,再往下走。
- 1 句結構化 rule:**只是索引,不是基準**。它必須蓋到原話每一句;蓋不到的句子逐句列出並寫去處(另一條規則 / 另一個 BL 編號),不得默默縮窄。之後的 Phase、hook 的偵測範圍與核對,一律回頭對原話,不對這一句。
- 錨(2026-12-07,BL-314):收據的「Rule =」是 AI 改寫,下一輪核對拿它當基準就重演 BL-279 的縮窄(原話「同一項領域的檢查等內容是否都要確保有足夠SSOT?」被縮成「門檻數字讀 spec / token」)。

**新原則另判兩件事**:
- **類型**:一定成立(機器驗得出)/ 要對照才判得出(跨檔比對)/ 只能靠判斷。前兩種 Phase 4 才排 hook 或閘;第三種寫清楚判準,不硬做機械檢查。
- **解讀**:原則文字有多種合理解讀、而且會改產品／UI／UX SSOT,才請 user 釐清;範圍、類型、住處、要不要 hook 是工程判斷,自己定。

### Phase 1 — M8 World-class benchmark(必跑)

≥ 3 家 world-class DS / engineering org 對照:
- Polaris / Material / Atlassian / Ant / Carbon / Apple HIG / VS Code / Figma / Storybook 官方 / Spotify Backstage
- 每家寫具體實作名 + URL or source(closed source 標 closed)

不到 3 家 → 繼續查一手來源;仍不足就不立這條,把缺口寫明。只有「要不要採用沒有對照的原創產品／UI／UX 原則」才交 user。跟對照做法不同的地方要寫理由。純治理規則沒有對應的設計系統時,對照工程組織的做法。

通過條件:**3 家 verified + AI 不假裝對齊不存在的 source**(對齊 M8 「無對照 = 未成熟」)。

### Phase 2 — M17 SSOT 識別(必跑)

問 4 題:
- 此 rule 屬哪 canonical home?(`packages/design-system/ds-canonical/{rules,references,hooks,skills}` / spec.md / token / governance memory)
- 該 rule 是 SSOT 本身還是 pointer?
- 是否 token / primitive / utility class 三擇一可程式化(M17)?
- 若仍 markdown-only canonical → flag 為「假 SSOT」風險

### Phase 3 — Rule-of-3 + M10 下游檢查(必跑)

- grep 既有 canonical(`packages/design-system/ds-canonical/` / specs / governance memory)有無相同概念
- 若 ≥ 3 處出現 → 選 SSOT owner,其他 pointer only(避免 drift)
- 新 rule 落地後,既有哪些 spec / memory / bug case 變冗餘?明寫「可刪 X」或「無下游」

### Phase 4 — 5-Layer enforcement plan(必跑)

對應 M14 pipeline,plan 對齊以下 5+1 層,**至少 3 層真落地**:

| Layer | 用途 | 範例 |
|------|------|------|
| **1 ds-canonical rule / spec.md** | Canonical SSOT,文字規則 | 在 `packages/design-system/ds-canonical/rules/` 或 owning spec 加段、加 row,定義 rule + rationale |
| **2 Hook** | Write-time mechanical block | exit 2 + 訊息 + allowlist |
| **3 Hook test** | Regression 防護 | 8+ scenario test_*.sh |
| **4 Skill workflow** | invoke 時 phase gate | `/story-writing`「決定怎麼改」 |
| **5 Audit dim** | Periodic mechanical batch verify | /design-system-audit Group X |
| **6 Memory / verify** | Cross-session state + 每次 verify | tsc / build / visual / hook test |

**選擇邏輯**:
- 機械可判斷 + 高頻寫 → 必加 Hook
- 多步驟或含平台 human-only action → 必加 Skill；human action 不轉移工程決策權
- 既有元件需驗 → 必加 Audit dim
- 規則本身 → 必加 canonical rule / owning spec.md,寫四樣:規則、為什麼、怎麼套用、世界級依據;像能力宣告的(例:可不可以多選)寫進 spec 檔頭的 `traits`
- 無 user-reported pain 的層 → 跳過(M6 反 vanity)

### Phase 5 — Authority classification + plan receipt(必跑但非 blanket stop)

產出並回報:
```
原話(逐字,為準): <Phase 0 原話 + 出處;或 BL 編號 + 逐句覆蓋表>
Rule(索引,不是基準): <Phase 0 結構化;沒蓋到的句子 → 去處>
Benchmark: <Phase 1 3 家對照>
SSOT: <Phase 2 home + 是否 SSOT 本身>
下游影響: <Phase 3 retire 候選>
落地 plan(5+1 層,至少 3 落地):
  1. Canonical rule/spec: ✓ <加哪個 ds-canonical/spec owner>
  2. Hook: ✓ <檔名 + 抓什麼 pattern>
  3. Hook test: ✓ <case 數>
  4. Skill: ✓ / ✗ <為什麼>
  5. Audit dim: ✓ / ✗
  6. Verify: ✓ <tsc / build / visual>
Authority: <ENGINEERING-AUTO | PRODUCT-UIUX-DECISION | HUMAN-PLATFORM-ACTION>
Substantive 動議: <工程 → evidence/review/rollback；產品 UI/UX 真取捨 → batch-at-end decision>
```

`ENGINEERING-AUTO` 直接進 Phase 6，不等 milestone 確認。只有 `PRODUCT-UIUX-DECISION` 或共同 bootstrap `canonical-decision-authority` 區塊列的 human-only boundary 才停；平台 action 前仍先完成唯一工程方案與可做 preflight。

### Phase 6 — Execute(每層 commit / verify)

每層分批 commit(M11 user-perspective walk + governance check):
1. Canonical rule/spec edit + 7-Q hook self-check 過
2. Hook write + 8 scenario test + register `packages/design-system/ds-canonical/hooks/registrations.json`
3. Canonical skill workflow 加 phase。新元件或範例的判準有變時，確認 `/new-component` 的 Phase 5 能帶到 `/story-writing`，只在操作步驟改變時同步修改流程。
4. Audit dim 加到 `packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md`
5. Batch fix 既有違規(grep + perl/sed rename + Visual diff)
6. Commit `feat(scope): <rule> + N-layer enforcement(M19)`
7. 推送、PR、合併與發版照 `/standard-release`

### Phase 7 — Verify

- `npm run build:lib` → exit 0(型別證明;`tsc -b` 在設計系統本庫不檢查 DS 原始碼,不算)
- `npm run build-storybook 2>&1 | tail -3` → ✓ built
- `npm run hooks:test -- <改到的 test_*.sh>` → 全過(全套由 CI 跑)
- 動到 rules / spec 文字:`node scripts/gates/static/audit-content-quality.mjs --check` → exit 0
- `git status --short` → clean

任一 fail → 回 Phase 6 修。

### Phase F — Self-improvement capture(必跑)

```markdown
## Self-improvement capture
- 新發現 trigger pattern: ... OR 「無」
- 新確立 enforce template: ... OR 「無」
- 修完的 trigger 漂移 / user 糾正: ... OR 「無糾正」
```

回填:
- 新 trigger phrase → 加進 SKILL.md「When to run」
- user 糾正 → `governance/memory/feedback_*.md` / `packages/design-system/ds-canonical/rules/meta-patterns.md` M-row

## Authority gates

### Gate 1 — Phase 5 plan receipt

Plan 與 scope classifier 必記錄，但純工程不得停等 user 拍板。只有 plan 暴露出新的產品／UI／UX SSOT 真取捨才請 user 決策。

### Gate 2 — Substantive 動議

- 工程／治理 canonical 既有 substantive meaning(改 rule、刪 rule、改 SSOT 位置)→ AUTO，綁 evidence；task／deliverable 明確要求時才加 maximum-assurance independent review
- 改變產品／UI／UX SSOT 且仍有真取捨 → STOP
- 對齊 / 表達層調整 / 補 pointer → AUTO

### Gate 3 — Layer 數不足

至少 3 層落地。若計算只有 2 層(e.g. 只 spec + hook,無 skill / audit / verify)→ 重 Phase 4 plan 補。

### Gate 4 — User 沒明確 trigger phrase但有 implicit ensure 意圖

例:user 說「為什麼之前都漏這個」「下次怎麼確保不再發生」 → 自動 trigger M19 並走完整 pipeline，不另問是否啟動。

## Non-goals

- 不負責 single-file refactor(走 /design-system-audit)
- 不負責 ad-hoc bug fix(走 /scan-similar-bugs)
- 不替代 propose-options 的 M18 自檢題(M18 不同階段:propose vs ensure)
- 不自行發明產品／UI／UX SSOT；純工程／治理 substantive 依 Standing Authorization 自動執行

## 與其他 skill 分工

| Skill | Trigger | Scope |
|-------|---------|-------|
| **/ensure-canonical** | 「確保 X 一定要」trigger phrase | 規劃 N-layer enforcement |
| `/propose-options` | 列 options 給 user 前 | M18 自檢題(Q0–Q5)per option |
| `/design-system-audit` | 已 codified rule batch verify | audit 既有元件 |
| `/knowledge-prune` | governance bloat | Level 1–9 taxonomy retire / consolidate |
| `/scan-similar-bugs` | 修 bug 後 | M10 exhaustive scan |
| `/story-writing` | 寫 / 編 stories | rule-mapping workflow |

## References

- `packages/design-system/ds-canonical/rules/meta-patterns.md` M14(對話結論 → integrate pipeline)
- `packages/design-system/ds-canonical/rules/meta-patterns.md` M19(本 skill SSOT 上游)
- `packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md`(home placement)
- Story splitting principle(2026-04-26 本 skill template 案例,4-layer 落地)

## 世界級對照(template 細節)

| Org | 4-layer pattern |
|-----|---------------|
| **Spotify Backstage** | Catalog rules + tech docs + hooks + integration tests |
| **Polaris** | Spec.md + storybook tests + lint rules + contribution gate |
| **Material 3** | Rule docs + linter + test suite + design token |
| **Carbon** | Storybook + a11y test + style lint + contribution check |

我們的 5-layer 對齊 + 加 audit dim(periodic verify drift)。
