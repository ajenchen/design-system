---
name: SSOT 機械強制 P0 BLOCKER not P1 WARN
description: SSOT canonical = 必 P0 BLOCKER 機械強制 with explicit @escape mechanism;NEVER P1 WARN soft signal (2026-05-27 user permanent directive)
type: feedback
originSessionId: 41fa83c2-f951-431e-911e-ed3ceb185903
---
# SSOT 機械強制 P0 BLOCKER 不分級(2026-05-27 user verbatim)

**規則正本** → `packages/design-system/ds-canonical/hooks/README.md`「新 hook 的 criteria」第 5 條(預設擋 + 逐行豁免、偵測不準就改準或改寫成審查指引、工具語意擋不了的例外、放寬只走 `rule-placement.md`「檢查的帳」);SSOT 的確定性檢查進 PR CI 必過 = `rule-placement.md`「觸發層級」T4 與三條補充。本檔只留 user 原話與錨例。

**Why**(user 2026-05-27 verbatim):
> 「你他媽機械無強制就不會做?那你要怎麼評斷哪些要強制哪些不強制?那為何不全部 ssot 都要強制吻合?」

意思是:寫成 SSOT 就是一定要遵守;嘴上說重要、執行卻只提醒,自相矛盾。

## Anchor(2026-05-27)

`check_layout_space_magic_numbers.sh` 第一版寫 P1 WARN「magic numbers might be legitimate (Avatar size, icon size etc.)」→ user 抓「那為何不全部 ssot 都要強制吻合?」→ 升 P0 BLOCKER + `// @layout-space-magic-ok: <rationale>` 逐行豁免註解(寫死的 `p-4` 擋;有豁免註解、或用 `var(--layout-space-loose)` 就過)。
