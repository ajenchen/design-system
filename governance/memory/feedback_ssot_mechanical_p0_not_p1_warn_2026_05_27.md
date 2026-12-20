---
name: SSOT 機械強制 P0 BLOCKER not P1 WARN
description: SSOT canonical = 必 P0 BLOCKER 機械強制 with explicit @escape mechanism;NEVER P1 WARN soft signal (2026-05-27 user permanent directive)
type: feedback
originSessionId: 41fa83c2-f951-431e-911e-ed3ceb185903
---
# SSOT 機械強制 P0 BLOCKER 不分級(2026-05-27 user verbatim)

**規則正本** → `packages/design-system/ds-canonical/hooks/README.md`「新 hook 的 criteria」第 5 條(預設擋 + 逐行豁免、偵測不準就改準或改寫成審查指引、工具語意擋不了的例外、放寬只走 `rule-placement.md`「檢查的帳」);SSOT 的確定性檢查進 PR CI 必過 = `rule-placement.md`「觸發層級」T4 與兩條補充。(2026-12-20 BL-488 E-03:Claude Code 2.1.348 起 `MEMORY.md` 不再被當成必須照做的指示,Codex 本來就不讀;固定規則住下列正本,本檔只留狀態、偏好、決策紀錄與經過)。原本的 Rule、How to apply、Decision tree、例外與反 pattern 已搬去;本檔只留 user 原話、錨例與對齊理由。

**Why**(user 2026-05-27 verbatim):
> 「你他媽機械無強制就不會做?那你要怎麼評斷哪些要強制哪些不強制?那為何不全部 ssot 都要強制吻合?」

User 邏輯:
- SSOT = canonical 必遵守
- 「P1 WARN」= 我嘴上說重要但執行軟 = self-inconsistent
- 真正 canonical 不該分級

## Anchor(2026-05-27)

`check_layout_space_magic_numbers.sh` 第一版寫 P1 WARN「magic numbers might be legitimate (Avatar size, icon size etc.)」→ user 抓「那為何不全部 ssot 都要強制吻合?」→ 升 P0 BLOCKER + `// @layout-space-magic-ok: <rationale>` per-line escape comment。Test:
- Plain `<div className="p-4">` → BLOCK exit 2 ✓
- With escape → pass ✓
- Token usage `var(--layout-space-loose)` → pass ✓

## 對齊 mindset #1

「對標世界級 + 不取巧省工」— 寫 SSOT 就要機械強制到底,不允許「省工 fallback to WARN」。
