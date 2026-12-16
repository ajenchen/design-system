---
name: scan-similar-bugs
description: Run at batch end when release:status lists it under 防線健康(≥ 2 fix commits on the branch without a scan) — extracts root-cause anti-pattern, greps DS-wide for same pattern, runs visual verify, batches related fixes. Closes M10 mechanical gap. Invoke via /scan-similar-bugs.
---

<!-- _generated: canonical provider skill projection; source: skills/scan-similar-bugs/SKILL.md; provider: claude; do not edit this adapter view. -->

> **Product-role projection(build 自動)**:本 skill 的執行步驟已只保留本 product repo 實際存在的指令。DS-author-only executor 會被改寫為 browser/manual/product-CI 等價驗證,不得在 product 中嘗試不存在的腳本。
<!-- @implements node_modules/@qijenchen/design-system/ds-canonical/rules/meta-patterns.md#M10 「batch-end(session ≥2 fix commits)跑一次 `/scan-similar-bugs` grep DS-wide」 sha:4b340ec1b3f7 -->
<!-- @implements node_modules/@qijenchen/design-system/ds-canonical/rules/meta-patterns.md#M10 「修任一條有同族的缺陷時,**必當場列出同族全部呼叫點逐一判定**,不得只改觸發的那一個」 sha:4b340ec1b3f7 -->
<!-- @implements-reviewed 2026-12-08: M10 這版在第 3 維後加了「每版做一次並留紀錄」一句(每版一次目標覆蓋核對,機械面是防線健康的目標缺口行,由 BL-341 G2 落地);本檔宣告實作的那一句沒變,判定不用改 -->
<!-- @implements-reviewed 2026-12-14: M10「掃描不得截斷」這版加「rg 必加 `--no-ignore`」並把同一子規則的說法縮短(意思不變,開場固定載入不變大;BL-495);本檔宣告實作的那一句沒變,判定不用改 -->
<!-- @implements-reviewed 2026-12-15: M10「掃描不得截斷」那一句把「rg 必加 `--no-ignore`」改成「rg 必加 `-uu`」(rg 預設也不讀以點開頭的隱藏目錄,provider adapter 生成目錄也在其中,盤讀者會漏;BL-535),只換旗標、要求沒變;本檔宣告實作的那兩句沒變,判定不用改 -->

# /scan-similar-bugs — Fix-time DS-wide Exhaustive Scan

**目的**:任何 bug fix 提交後,**機械化掃 DS-wide 找同 pattern**,而非靠 model 記得 M10。

**對齊**:
- `node_modules/@qijenchen/design-system/ds-canonical/rules/meta-patterns.md` M10 「Proactive exhaustive scan」mechanical 落地(M10 列裡的發版狀態與目標缺口檔是 DS repo 專用;使用端以本 skill 當 M10 的執行面)
- mindset #1「不取巧」+ #2「優先消費既有」+ #6「meta 抽象」
- 對齊 IDE「find similar / find references」+ Chrome DevTools「find usages」+ GitHub Copilot「related code」3+ 家世界級 idiom

**對位其他 skill**:
- `/design-system-audit` 是**定期 batch** full-dim audit
- `/visual-audit` 是**單次視覺對齊** check
- 本 skill 是 **batch-end-only root-pattern scan**(2026-05-12 independent review 抓 infra conflict 重構:per-fix → batch-end,對齊 `/bug-fix-rhythm` Phase 2-3 batch fix + single end-verify canonical;M32 split 後 batch-end home 移至 bug-fix-rhythm skill)

## When to invoke

**強制(auto-chain)— batch-end only**(2026-05-12 重構,per independent review):
- multi-issue session 結束後**一次**(不是每 fix 一次)
- session 內 ≥ 2 fix commit 觸發批次 root-pattern scan
- 機械觸發(DS repo 專用;使用端沒有這個觸發:batch 結束時自己數這條分支標題含「修」或 fix 的 commit,≥ 2 個就跑一次,並在 commit 訊息加同一行)= `run the product-specific release:status check only when package.json defines it`(release:auto 每輪都印)的「防線健康」:這條分支 ≥ 2 個修正 commit(標題任一處含「修」或 fix 這個字)、又沒有任何 commit 訊息有獨立一行 `Similar-Bugs-Scan: <範圍與結果>` → 列成到期(判定在 `scripts/lib/defense-health.mjs` 的 `isFixCommit` / `recordsSimilarBugsScan`,觸發層級 T5 見 `design-system-audit/references/rule-placement.md`「觸發層級」)。跑完在 commit 訊息加那一行,它就不再列;只在訊息裡提到技能名不算。(session_start 原本的 Check 6 結果只寫進從不輸出的提醒變數,2026-11-18 刪除)

**手動 invoke**:
- user 明言「掃同類 bug / 看其他元件有沒有 / 全 DS scan」
- multi-issue batch session 結束想驗 root-pattern DS-wide

**不 invoke**(對齊 provider-neutral best practice 小修 skip plan):
- **Surgical visual bug**(user 列 N 個 visual defects + 無 canonical / API / cross-component → 批 fix + final verify only,不必 scan-similar)
- pure refactor(無 bug 修復語義)
- spec.md / docs only commit
- 純 typo / import cleanup

## Non-goals

- 不擴展 scope 到「audit full-dim品質」(那是 `/design-system-audit`)
- 不做視覺 regression baseline diff(那是 `/visual-audit`)
- 不在本 skill 擴張成 full canonical redesign；工程治理 canonical remediation 轉交 audit 自主處理，只有產品／UI／UX SSOT 真取捨才是 human boundary

---

## Workflow(5 phases)

### Phase 0 — 抓 root-cause anti-pattern

```bash
# 讀 last fix commit message + diff
git log -1 --format='%s%n%n%b'
git show HEAD --stat
```

從 commit message + diff 抽出 grep-able pattern。常見類型:

| Bug 類型 | Anti-pattern grep target |
|---|---|
| Padding / sizing 公式錯 | `calc((var(--field-height-X) - <num>px) / 2)` etc |
| Token leak / shadcn alias | `bg-popover / text-muted-foreground / bg-accent` |
| 硬寫 magic number | `text-[14px] / shadow-[0_2px_8px_...]` |
| API mis-use(prop combo)| `iconOnly + endIcon` / `loading + disabled` |
| a11y missing | `<button>` 無 `aria-label` 又無 children |
| Symbol mis-import | `from 'shadcn/ui/X'` |
| CSS w/h asymmetric | SVG 量測 width !== height |

**Output**: `ANTI_PATTERN`(grep regex / Playwright assertion)。

### Phase 1 — DS-wide grep / visual scan

選最適合的 detection:

**Static grep**(快,適合 token / class / API mis-use):
```bash
grep -rnE "$ANTI_PATTERN" node_modules/@qijenchen/design-system/src/ --include="*.tsx" \
  | grep -v "test_\|stories\|node_modules"
```

**Playwright visual scan**(慢,適合 geometry / a11y / interaction):
```bash
use the active browser/Storybook screenshot workflow and preserve visual evidence
# 或 base 同 pattern 自寫 dim-specific scan
```

**Output**:候選清單(file:line + 樣本)。

### Phase 1.5 — Authority classification + triage receipt

產出:
```
Phase 1 found N candidates of same anti-pattern:
- node_modules/@qijenchen/design-system/src/components/A/a.tsx:42  > grep match
- node_modules/@qijenchen/design-system/src/components/B/b.tsx:18  > grep match
- node_modules/@qijenchen/design-system/src/components/C/c.tsx:55  > 視覺 14×16

Execution:
- deterministic fix → Auto-fix all confirmed N
- engineering judgment → 依 owning spec + highest certified capability 逐檔收斂；task／deliverable 明確要求時才加 independent review
- 不屬 frozen scope → Backlog with evidence；不得用 defer 逃避 scope 內修復
- 會改產品／UI／UX SSOT 且仍有真取捨 → batch-at-end 交 user(類別照共同 bootstrap `canonical-decision-authority` 區塊)
```

不可 silent 跳過 confirmed scope；影響 N 檔是工程 blast radius，不是 user approval gate。必記錄 scope、evidence、tests 與 rollback。

### Phase 2 — 批量 / 個別 fix

按 Phase 1.5 authority classifier 執行。每修一檔:
- 用 Edit(不 Write,降風險)
- 修完 grep 該 anti-pattern 應 0 match
- 型別留到 Phase 3 一次驗(`npm run build`);根目錄 tsconfig 是 `files: []` 時 `npx tsc --noEmit` 一個檔都不檢查,不算

### Phase 3 — Visual / unit verify

- Visual:跑 `use the active browser/Storybook screenshot workflow and preserve visual evidence` 或 dim-specific scan
- Unit:跑 `npm run governance:check`
- 型別:`npm run build`(設計系統本庫的 `tsc -b` 不檢查 DS 原始碼,不算)
- 全綠才繼續

### Phase 4 — Final report + memory + new defense

```markdown
## Scan-similar-bugs report

### Root cause(來自 last fix commit `<hash>`)
- Pattern:{ANTI_PATTERN}
- Origin file:{first detected location}

### DS-wide impact
- {N} candidates found
- {M} fixed this run
- {K} deferred(spec rationale 已記)

### New defense layer(防 future regression)
- 加 canonical hook:the installed immutable governance checker(若 pattern 易 grep)，再由 generator 投影到各 provider；禁止直接新增 provider-owned hook。
- 加 visual test:the product-specific verification workflow (when configured)(若需 Playwright)
- 加 spec rule:{spec.md anchor}

## Self-improvement capture
- 新 anti-pattern 加進本 skill 的 Phase 0 「Bug 類型 → grep target」表
- M10 fire 紀錄(commit 後本 skill invoke vs not)
```

寫進:
- 對應 commit message
- `memory/` 若是 cross-session pattern
- 本 skill `references/` 若是 reusable detection 公式

---

## Authority gates(禁止跳 classifier)

### Gate 1 — Phase 1 後 Triage
N 個 candidate 的修法 scope由 agent 依 frozen scope、canonical、tests 與 rollback 自行收斂；檔案數量不構成人類工程核准門檻。

### Gate 2 — 動 canonical
若 N candidates 都 violate 同 canonical,但 canonical 本身可能 outdated → 走 audit 重訂。工程／治理決策 AUTO；只有重訂會改產品／UI／UX SSOT 且存在真取捨才停。

### Gate 3 — Backlog
只有不屬 frozen scope 的 improvement 才放 Backlog，必寫 memory + evidence + reason；Scope 內可修復項不得因 milestone 或工程偏好 defer。

---

## 對位其他 skill / hook

| Tool | scope | 跟本 skill 關係 |
|---|---|---|
| `/design-system-audit` | full-dim batch audit | 本 skill 抓不到的 architectural pattern audit 補位 |
| `/visual-audit` | 單次視覺對齊 | Phase 3 verify 用 |
| `/scan-similar-bugs`(本) | **batch-end root-pattern grep + verify** | M10 mechanical 落地 |
| `/knowledge-prune` | governance prune(session_start:上次 prune 超過 180 天或各檔門檻到了才觸發) | 不重複 |
| the installed immutable governance checker E.2(hook;原 check_l3_primitive_import.sh folded 折入,P0 BLOCK) | L3 primitive import 違規 | 即時 detect,本 skill 是 batch retro scan |
| the installed immutable governance checker(retired 2026-06 → canonical the installed immutable governance checker history;新 file / M-row 治理由 the installed immutable governance checker + the installed immutable governance checker 現役防線接手)| 新 file / M-row | 不重複 |

**3 層 防線**:
- Hook(pre/post tool):**寫的瞬間** detect
- 本 skill(batch-end):**一批修完後** scan DS-wide
- `/design-system-audit`(periodic):**季度** full-dim sweep

---

## 世界級對照

- **Chrome DevTools "find references"**:單元件變更後找其他 consumers
- **VS Code "find similar code"**:AI-powered same-pattern scan
- **GitHub Copilot Workspace**:fix 後自動 propose related changes
- **WebStorm "Inspect Code → Similar Patterns"**:同 pattern detect

我們對齊 4 家但加 **DS-domain-specific anti-pattern table**(Phase 0 列表),是 generic IDE 沒做到的。

---

## Self-improvement capture

每次 invoke 完寫:
- (a) 新發現 anti-pattern → 加到 Phase 0 表(grep target template 更新)
- (b) Detection false positive → 修 grep regex 或加 allowlist 註解 pattern
- (c) Phase 1 漏掃 location → 補 grep scope(extend 到 hooks/ / scripts/ etc)

回填 SKILL.md 或 references/ 形成累積資產。
