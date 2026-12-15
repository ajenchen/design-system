---
name: bug-fix-rhythm
description: Batch-end-verify rhythm + parallel tool batch + user-listed N-rule MUST-ALL + claim runtime verify. Invoke when entering multi-fix session 或 user 列 numbered rules. Replaces M32(c)(d)(h1)(h2) sub-invariants(2026-05-12 split per Knowledge-Prune Checkpoint 2)。
---

<!-- _generated: canonical provider skill projection; source: skills/bug-fix-rhythm/SKILL.md; provider: claude; do not edit this adapter view. -->

<!-- provider-binding: profile=repository-legacy-surfaces-v1; provider=claude; strategy=generated-binding-header; assumptionCount=4; assumptionFingerprint=sha256:45202f237adbed348e84e4979ac466eb73182b7c790475672b99a7b158317a33; evidence=packages/governance/canonical/providers.json#claude -->

## Provider binding contract

This canonical workflow contains a committed inventory of legacy assumptions. Resolve them exactly as follows; an unavailable resolution or inventory drift is `ADAPTER-BLOCKED`:

- `provider-identity`: Treat historical provider names as provenance labels, never as the current runtime identity.
- `provider-surface-path`: Resolve legacy repository paths through generated views while treating ds-canonical as the semantic owner.

> **Product-role projection(build 自動)**:本 skill 的執行步驟已只保留本 product repo 實際存在的指令。DS-author-only executor 會被改寫為 browser/manual/product-CI 等價驗證,不得在 product 中嘗試不存在的腳本。
<!-- @implements AGENTS.md#稽核 canonical 「**Surgical scope**(batch fix + 最後一次 pixel-quantified verify,不開 audit report)」 sha:899ed713ee1e -->
<!-- @implements node_modules/@qijenchen/design-system/ds-canonical/rules/meta-patterns.md#M13 「**Corollary**:user 指定「所有 X 都要 Y」,同 session 全部做完 + 建 hook 防線」 sha:0bdeb2e485e5 -->

# /bug-fix-rhythm — 多 fix session 的 rhythm canonical

**目的**:當 session 有 ≥ 2 fixes(常見 visual bug session / user 列 N 條 numbered 規則),走 batch-end-verify rhythm,而非 per-fix verify cycle waste。**M32 split 後 (c)(d)(h1)(h2) 的 home**。

**對齊**:
- AGENTS.md mindset #6「大原則吸收瑣碎」+ `node_modules/@qijenchen/design-system/ds-canonical/rules/meta-patterns.md` M14「對話結論 AUTO integrate」(M14 列裡的計數檔與開場檢查是 DS repo 專用;使用端照產品共同指示「Fix the invariant」那一條把結論落到 owner)
- Bazel incremental-build / GitHub Actions matrix-batch idiom(per-step incremental = waste,batch-end = canonical)
- provider-neutral parallel execution canonical
- Toyota TPS jidoka(per-station per-item verify,不可 skip 任何 item)

## When to invoke

**強制 auto-chain**:
- multi-issue session 內 ≥ 2 fix 待處理(visual / behavior / code 任 mix)
- user 列 numbered N 條規則(「規則 1...規則 N」/「Q1...QN」/ image 標 1234)→ 視作 **MUST-ALL checklist**

**手動 invoke**:user 明言「批 fix」「一次做完」「跑完再驗」「列規則」

**多代理批次工作**(多包分給不同代理同時實作):流程照 `node_modules/@qijenchen/design-system/ds-canonical/rules/work-process.md`(DS repo 專用,裡面的待辦、合回與發版工具使用端沒有;使用端照下面這份原則,本機跑範本 CI 跑的那五項 `npm run governance:check`、`npm run typecheck`、`npm run lint:imports`、`npm run build`、`npm run audit:a11y`);多代理同時動工才會撞到的原則與對照組做法見 [references/multi-agent-orchestration.md](references/multi-agent-orchestration.md)。

**不 invoke**(對齊 current provider best practice 小修 skip):
- 單一 surgical fix(無 numbered rule + 無 cross-component)— per-fix verify 即可
- pure refactor / typo / import cleanup
- spec.md docs only

## Non-goals

- 不擴展到「audit full-dim」(那是 `/design-system-audit`)
- 不取代 `/scan-similar-bugs`(那是 fix 後 root-pattern scan;本 skill 是 fix-過程 rhythm)
- 不在本 skill 自行擴張 canonical scope；若發現 canonical finding，依 shared authority
  classifier 路由(P2E 自主修正，只有真產品／UI／UX SSOT 取捨才 P2H)

---

## Workflow(4 phases)

### Phase 0 — Intake & MUST-ALL checklist 化(原 M32(h1))

讀 user message:

**If user 列 numbered rules**(「規則 1: X / 規則 2: Y / ...」/「Q1 / Q2 / ...」/ image 標號 / bulleted list)→ 抽出 **MUST-ALL checklist**:

```markdown
## MUST-ALL checklist(per-rule 不可下放)
- [ ] 規則 1: <verbatim user wording> — 對應 fix: <target>
- [ ] 規則 2: <verbatim user wording> — 對應 fix: <target>
- ...
- [ ] 規則 N: <verbatim user wording> — 對應 fix: <target>
```

**禁止**:
- 把 N 條視作 ranked-priority(「先修 1-3,4 之後再說」)
- 漏 N 條中第 K 條當「做完」report
- 改寫 user wording 為自己 paraphrase(verbatim 保留)

**Sweep-first, edit-second(2026-07-07 治理進化軌道 2 codify)**:任一 fix 屬「跨切面決策」
(改名 / 詞彙統一 / 規則性改動,可寫成 grep 謂詞者)→ **先跑謂詞產出「sweep manifest」**
(grep 指令 + 全庫命中清單,artifact 化),照清單做完、驗證清單歸零,才算該 fix 完成。
**禁**「先改直覺想到的檔、稽核抓漏再補」(anchor:2026-07-07 meta 詞彙統一三波 11→16→9 檔,
規則在散文裡 → 三輪才收斂;寫成謂詞後一個 grep 掃平)。

### Phase 1 — Parallel tool batch(原 M32(d))

Read / Grep / Glob 多檔需求 → **single message multi-tool-call**:

```
✓ Good: 1 message with [Read A, Read B, Read C, Grep D, Grep E]  (~2s)
✗ Bad : 5 messages sequential                                       (~10s)
```

**Heuristic**:任何 tool call 之間**無 dependency**(後一個不需前一個結果) → 必 parallel。

對齊 provider-neutral best practice:「在依賴關係允許時並行執行」。

### Phase 2 — Batch fix(原 M32(c))

每 fix 用 Edit(不 Write,降風險)。**禁止 per-fix tsc / audit cycle**:

```
✓ Good: [Edit A] [Edit B] [Edit C] [Edit D] → final tsc + audit + visual (once)
✗ Bad : [Edit A → tsc → audit → visual] [Edit B → tsc → audit → visual] ...  (5× waste)
```

例外:某 fix 確實依賴前一 fix 的 type 結果 → sequential 必要時可,但 verify cycle 仍 batch-end-only。

### ⚠️ Checkpoint 1 — Substantive vs surgical 分流

每 fix 落地前 inline 判斷:

- **Surgical**(AGENTS.md「Scope classifier — Surgical visual bug」):pixel / token / class adjustment, no new SSOT / API / cross-component → AUTO ship 此 fix
- **P2E engineering substantive**:治理／架構 SSOT、refactor、test、migration、adapter 或
  不改 public 行為的 cross-component invariant → **AUTO**，依 evidence + hard gates 自主完成(independent review 只在
  task／deliverable 明確要求時才加,shared governance「Independent second opinion」)。
- **P2H product/UI/UX substantive**:新 public prop semantics、產品 workflow／interaction、
  視覺／文案 canonical meaning 或其他 user-visible tradeoff，且既有 SSOT 無唯一答案
  → **STOP propose**，只接受 exact target-bound user decision。

混合 batch:surgical + P2E 一起自主完成；P2H 保持 proposal-only。**禁止**:把 P2H
偷渡進 engineering batch，也禁止把 P2E 轉交 user 做工程選擇。

### Phase 3 — Final batch-end verify(原 M32(c)(h2))

全 fix 完成後**一次性**驗證:

```bash
npm run build
npm run governance:check
use the active browser/Storybook screenshot workflow and preserve visual evidence
```

**MUST-ALL re-check**(per Phase 0 checklist):

```markdown
## MUST-ALL verify report
- [x] 規則 1: ✓ verified via <tsc | audit script | pixel measurement | playwright>
- [x] 規則 2: ✓ verified via ...
- ...
- [x] 規則 N: ✓ verified via ...
```

**禁止**(原 M32(h2) claim runtime verify):
- 寫「不會有問題」「無 side-effect」「verified」「都實作完了」**沒**對應 verify trace
- code-reading 推論當「verified」
- ranked-priority 漏 N 條中第 K 條當「做完」

若某條無法 runtime verify → 明撤回 **「規則 K:未驗證,推論而已,user 真機 verify needed」**,不可假宣告。

對齊 M20 claim-verify gap(M20 是 stop-hook 機制;本 skill Phase 3 是 active workflow side)。

---

## ⚠️ Checkpoints(禁止跳)

### Checkpoint 1 — Phase 2 surgical vs substantive(見上)

### Checkpoint 2 — Phase 3 verify trace 缺漏
若 MUST-ALL N 條有 K 條無 verify trace → STOP report,先補 verify 再報 user。

### Checkpoint 3 — User-listed rule wording 改寫
若 Phase 0 抽 checklist 時改了 user wording → STOP,重抓 verbatim。

---

## 與其他 skill / hook 的關係

| Tool | Scope | 跟本 skill 關係 |
|---|---|---|
| `/scan-similar-bugs` | fix 後 DS-wide root-pattern scan | 本 skill batch-end-verify 後**才** chain `/scan-similar-bugs` |
| `/visual-audit` | 單次視覺對齊 | Phase 3 sub-step,本 skill 包它 |
| `/component-quality-gate` | stakeholder gate | 不重疊(stakeholder vs daily bug fix) |
| the installed immutable governance checker(hook) | claim-verify gap 攔 | 本 skill Phase 3 是 active side;hook 是 passive trip-wire |
| the installed immutable governance checker(hook,lib the installed immutable governance checker) | M32 主句:audit script(the product-specific verification workflow (when configured),canonical = `visual-audit.mjs`)必 pixel,寫入當下擋 | 本 skill Phase 3 跑該 audit |

**3 層 防線**:
- **本 skill**(active workflow):MUST-ALL checklist + batch-end-verify rhythm
- **stop_self_audit.sh**(passive hook,claim-verify gap,BLOCKER)+ **check_codex_collab_5step.sh**(passive hook,codex-collab commit 缺 cite+verify+verdict marker;本支被呼叫時會擋(exit 2),但目前 adapter 不會派本支,session 裡實際不生效 —— 見該檔頭「派送現況」)
- **M20 / M32 主句(pixel-quantified)**(meta-rule):上游 invariant

---

## 世界級對照

- **Bazel `bazel test //...`**:全 target 並行 + final report,而非 per-target sequential
- **GitHub Actions matrix**:N 個 job 並行,final aggregate verdict
- **Toyota TPS jidoka**:每 station per-item verify,**但** verify 是 station-end 而非 in-progress checkpoint
- **Provider-neutral execution discipline**:「依賴關係允許時並行執行」
- **Stripe / Linear engineering blog**:「batch deploy + single canary verify」over「per-PR canary」

---

## Self-improvement capture

每次 invoke 完寫:
- (a) Phase 0 抽 MUST-ALL 時 user wording 是否變形?
- (b) Phase 2 surgical/substantive 分流是否準確?(false-positive 偷渡記錄)
- (c) Phase 3 verify trace 有沒有「runtime verify needed」的條目漏標?
- (d) 新發現 numbered-rule pattern → 加進 Phase 0 抽取 heuristic

回填本 SKILL.md 或 references/。

---

## 歷史 absorbed failures(M32 split 來源)

2026-05-12 4 prior failures absorbed by M32 → split 後本 skill 承接 (c)(d)(h1)(h2);4 筆原文 → `design-system-audit/references/historical-bugs.md`「M32 — Audit script 必 pixel-quantified verify」。

具體 M32 主句(pixel-quantified)rule 仍在 meta-patterns.md,本 skill 是其 workflow side。
