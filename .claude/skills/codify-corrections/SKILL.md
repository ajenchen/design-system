---
name: codify-corrections
description: 把累積的 user 糾正紀錄(user-corrections.jsonl)去重、分題,寫進該住的規則、記憶、技能或規格,再歸檔。超過 40 筆時由 session_start 擋下要求先跑,或 user 說「處理 correction」「codify」「看一下 log」時用。不適用:下游回報(consumer-feedback-triage)、只有一條要做成防線的規則(ensure-canonical)。
---

<!-- _generated: scripts/tools/gen-codex-adapter.mjs; source: packages/design-system/ds-canonical/skills/codify-corrections/SKILL.md; provider: claude; do not edit this adapter view. -->
<!-- @implements AGENTS.md#每次任務前的 6 條 mindset 「使用者 tell me once 不該要 tell me twice」 -->
<!-- @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「AI 執行(`ai-mechanical`),**觸發必須是機械條件**:門檻 / 計數 / 事件 → session_start / UserPromptSubmit 注入、Stop 擋,或 release:status 提出;禁止靠 AI 記得」 -->

# Codify Corrections — 把 user 糾正 log 落到 governance 文件

**目的**:`$GOVERNANCE_STATE_DIR/user-corrections.jsonl` 是 `packages/design-system/ds-canonical/hooks/stop_passive_logging.sh` R2 `rule_harvest_corrections()` 從每段對話抓到的「不是 / 不對 / 應該 / 糾正」。本 skill 把它們寫進該住的規則、記憶、技能或規格,讓 user 說過一次的事不必再說第二次。

**誰拍板(以下各步都照這句)**:照共同 bootstrap(repo 根的共用指令檔)「# 自主執行 canonical」。工程與治理的改動(含新的 M 條)照證據自己做完 = P2E;只有會改產品／UI／UX SSOT、而且仍有真取捨的才問 user = P2H。

## When to run

- `session_start_governance_check.sh` Check 3 擋下(> 40 筆;開場只有這一個門檻,沒有提醒、沒有季度觸發)。`/knowledge-prune` 進行中的門檻較低,見 `knowledge-prune` SKILL「When to run」
- user 說「處理 correction / codify / 看一下 log」
- `/knowledge-prune` Phase 0.5 讀到還沒處理的糾正、筆數超過它的門檻(上一條)時,先跑本技能再繼續

**檔案不存在,先分清是哪一種**,不要一律當成「沒有糾正」:
- 寫入條件不成立(啟動 hook 的 adapter 沒給本 repo Git 目錄下的 runtime root,或 `GOVERNANCE_READ_ONLY=1`;直接手動跑 hook、CI、hooks:test 都不寫;條件見 `_log-fire.sh` 檔頭「兩種寫入、兩道開關」,跟遙測開關無關)→ 記「無輸入、儀器全盲」
- 條件成立但還沒抓到 → 記「0 筆」

## Non-goals

- 只動 governance 文件,不改 `.tsx` / `.css`
- 不刪原始紀錄,處理完搬到 `.processed.jsonl` 留著查
- 不重抓糾正(R2 的事);不砍多餘的規則(`/knowledge-prune`;先收新的、再砍舊的)

---

## Workflow

### Phase 0 — Scan + dedup

讀 `$GOVERNANCE_STATE_DIR/user-corrections.jsonl`。`$GOVERNANCE_STATE_DIR` 必須是 trusted adapter 給的 `<git-dir>/governance-runtime/` 子路徑;沒給就停下,照「When to run」記「無輸入、儀器全盲」,不得改讀 provider home。每行格式:
```json
{"ts":"...", "session":"...", "count":N, "sample":"unescaped correction text"}
```

**dedup 規則**:
- 同 session 多行 → 只保留 count 最大那行(log 已 per-session dedup,但防萬一)
- 跨 session 同 `sample` 內容 > 80% similar(levenshtein / token ratio)→ merge

**output**:`$GOVERNANCE_STATE_DIR/corrections-pending.md`(session-local 不 commit),每條 entry:
```
- [2026-04-22 session:abc123] sample: "不是 X,是 Y"  — occurrences: 3
```

### Phase 1 — Cluster by topic(AI judgement)

每條判斷題目與住處。放哪一律照 `packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md`「放哪裡 decision flowchart」;那裡已有同一件事 → 更新既有的,沒有才新建;判到 M-row 的先過下面的 Gate 3。

**output**:`$GOVERNANCE_STATE_DIR/phase1-clusters.md`,每個 cluster 寫:住處 / 要改的字 / 吸收了哪幾筆 jsonl

### Phase 1.5 — Authority classification + triage receipt

每一條都要分進四類之一,把各類條數寫成收據(放 `$GOVERNANCE_STATE_DIR`,不 commit):
- **P0**:既有記憶或 spec 理由的明確修改;user 已經說定改哪一條、改成什麼的規格規則也算(共同 bootstrap `canonical-decision-authority` 區塊:講明對象與做法就是核准)→ 直接改
- **P1**:新建記憶檔、spec 理由新增一段 → 對照證據看過再改;內容會改產品／UI／UX SSOT 就重新分類
- **P2E**:新 M-row、治理規則意思的改動 → 過 Gate 3 再改
- **P2H**:要 user 決定的 → 題目備妥就先送,其餘照做不等(`propose-options`「給 user 的決策頁」)

### Phase 2 — Apply P0 + P1

逐條改,commit 前記下 diff。有動到記憶檔就一起更新 `MEMORY.md` 索引。

### Gate 2 — 新 memory 命名 3-test

每個新 memory file 過 `packages/design-system/ds-canonical/references/naming-conventions.md`「三重 test(全過才採納)」。Fail 任一 → 重名或拆分。(本檔的關卡只有 Gate 2 與 Gate 3,沒有 Gate 1。)

### Gate 3 — P2 新 M-row(動 canonical substantive)

先備齊:這一組糾正的原始樣本、擬寫的字、世界級對照(≥ 3 家,M8)、被它吸收而可刪的 M-row / 案例 / 記憶(M10)。P2E 備齊、相關檢查跑過就直接改 `packages/design-system/ds-canonical/rules/meta-patterns.md`;P2H 等 user 決定方向才改。各供應方的檢視檔由產生器產生,禁止反向手改。

### Phase 3 — Archive processed entries

處理完畢:
```bash
# 在同一個安全的 $GOVERNANCE_STATE_DIR 內 append processed entries(保留歷史 grep)
cat "$GOVERNANCE_STATE_DIR/user-corrections.jsonl" >> "$GOVERNANCE_STATE_DIR/user-corrections.processed.jsonl"
# Truncate main log
: > "$GOVERNANCE_STATE_DIR/user-corrections.jsonl"
```

### Phase 4 — Final report + metric snapshot

回報四件:掃了幾筆 / 去重後幾筆 / 分成幾題;P0、P1、P2 各改了哪些檔;吸收後可刪的規則、案例、記憶;沒處理的與原因(太零散 / 範圍不清 / user 已撤回)。

寫一列到 `$GOVERNANCE_STATE_DIR/metric-snapshots.jsonl`:
```json
{"ts":"...","tag":"codify-corrections-run","processed":N,"p0":X,"p1":Y,"p2":Z}
```

## Self-improvement capture

- 同一題反覆出現 → 抽成上位規則
- 該抓卻沒抓到的字 → 補進 `rule_harvest_corrections()`
- 同一類題目多次放錯住處 → 改 `rule-placement.md` 的判準
