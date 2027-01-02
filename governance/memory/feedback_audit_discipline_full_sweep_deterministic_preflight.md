---
name: Audit discipline — full-sweep + deterministic script + preflight (3-in-1 consolidated 2026-05-27)
description: 稽核三 invariant — NO-SAMPLE 全盤 / 必 chain deterministic script not sub-agent / Preflight scan all files + principles + coverage matrix。本檔留 user 原話、錨例,以及哪幾條有機器擋、哪幾條只靠照做
type: feedback
originSessionId: a689a78e-f264-4c1f-b881-0859a7a12135
---

# Audit Discipline — 3 sub-rules consolidated

**規則正本**:NO-SAMPLE 全盤 = `AGENTS.md`「稽核 canonical」;其餘都在 `packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md`:派工單怎麼寫 =「NO-SAMPLE」那一節的派工範本;確定性腳本 = dim 表第 40–42 列;preflight =「Phase 0.5」。

## How to apply(統一)

派工單照 SKILL.md「NO-SAMPLE」那一節的範本整段貼,不可弱化;要做 Dim 40/41/42 的,另寫「先讀同一個 commit 的 PR CI 裡 `audit-content-quality.mjs --check` 的結果(讀不到才本機跑)、完整輸出貼進 report」;每張都寫「Phase 0.5 的 preflight 紀錄必存在,否則 BLOCKER」(代理自己查,沒有就停下回報)。

## Sub-rule 1 — NO-SAMPLE 全盤掃(原 full_sweep_not_sample)

`/design-system-audit --deep` 的子代理必掃全部元件(公開 + Internal)。派工單禁寫的縮範圍字眼 → 同一份 SKILL.md「NO-SAMPLE」(「too many to scan all」同一類);context 放不下就拆成幾段(每 10-15 元件),不抽樣。

**User 原話 2026-05-15** → 同一份 SKILL.md「`--deep` mode NO-SKIP + NO-SAMPLE invariant」。

**Anchor**:2026-05-15 子代理「Sample top 5-10」只覆蓋 22/190 stories,168 個漏掃,user 抓「還是有很多 story 和範例都沒有被整理過」。

## Sub-rule 2 — Deterministic script not sub-agent judgment(原 deterministic_script)

Dim 40/41/42(title canonical / name jargon / placeholder)由 `node scripts/gates/static/audit-content-quality.mjs --check` 判(先讀同一個 commit 的 PR CI,讀不到才本機跑),**禁**用子代理的判斷或自寫 grep 代替;報告貼完整輸出,0 violations 才算 CLEAN,總數以腳本當次數到的為準、不硬寫。

**User 原話 2026-05-23**:「我他媽你確定 deep audit cross codex 跑完了?我不信現在所有的範例都有講具體言簡意賅的中文 ... 如果又被發現你他媽又再偷懶又再抽樣他媽該怎麼幹死你避免你下次再犯?」

## Sub-rule 3 — Preflight 全面盤查(原 audit_preflight)

`/design-system-audit --deep` Phase 1 前必跑 Phase 0.5(`scripts/tools/audit-preflight.mjs`),輸出三件:全部 DS 檔案清單、全部設計原則清單(M-rule + spec traits + rules + hook + SKILL)、每條原則對應哪個稽核維度(沒有就標「NO COVER (gap)」)。存在 `governance-runtime/evidence/audit/preflight/audit-preflight-{date}.json`,絕對路徑由 `scripts/lib/governance-runtime-evidence.mjs` 解析。

**User 原話 2026-05-15**:「你完整稽核之前應該會先全面盤查全部檔案和所有設計原則對吧?我記得之前我有命令你要在 infra 定義這件事」+「上面的都完成之後,就去確保所有 infra 要求的任何設計準則在設計系統進階稽核都會全面涵蓋,並要確保現在和未來都會自動涵蓋」+「確保現在和未來都會自動涵蓋,當有新的準則就務必更新設計系統進階稽核的內容」

## Mechanical enforcement

- **會擋**:派工單含抽樣字樣 → `check_audit_sample_escape.sh` 派工前後都攔(exit 2);story 品質 → PR CI 的 `npm run story-quality:check`。
- **只提醒**:稽核報告檔含抽樣字樣 → `check_audit_post_report_validator.sh` 當場提醒,這一項不擋(同一支也看別的項目,那些會擋,例:缺回執、宣稱做過獨立審查)。
- **沒有機器擋**:preflight 有沒有真的跑,沒有任何 hook 檢查,只靠照 SKILL Phase 0.5 做。

原 Sub-rule 4(rerun 收斂)、5(audit-FIX 分權)、5b(magic number ≠ 違規)已被上游吸收,住處與原文(含 user 原話)→ `packages/design-system/ds-canonical/skills/design-system-audit/references/historical-bugs.md`「核心規則與記憶搬出的經過原文」。
