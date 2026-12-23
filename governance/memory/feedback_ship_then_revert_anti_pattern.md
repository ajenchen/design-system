---
name: ship-then-revert-anti-pattern
description: 禁 ship-then-revert workflow。產品／UI／UX SSOT 真取捨必有 exact target-bound decision；工程 remediation standing-delegated；unknown fail closed
type: feedback
originSessionId: a689a78e-f264-4c1f-b881-0859a7a12135
---
# Ship-then-revert anti-pattern

## Rule

**只有會改變產品／UI／UX SSOT、且 evidence 收斂後仍存在真實選擇／取捨的 edit，才必須綁定 user 對 exact target 與 exact choice 的 verbatim decision。純工程 bug／refactor／test／governance／infra remediation 依 Standing Authorization AUTO。**

合法產品決策 evidence 必同時包含:
- exact target(component/path/明確全域 UI scope)
- exact UI/UX choice(顏色、尺寸、interaction、文案、pattern 等)
- 明確 directive(採用／保留／改成哪一個具體選擇)

`push`／`ship`／`全部做完`／Standing Engineering Delegation 等 generic workflow 語句都不是產品決策。產品／UI／UX 真取捨缺 exact decision → 中文具體列選項與 tradeoff,題目備妥就先送、其餘照做不等(`propose-options` SKILL「給 user 的決策頁」)；unknown fail closed。

單獨一句「可以 / OK」:上一則訊息裡只有一個講明對象與做法的提案 → 算核准它;同時開著好幾個、沒指名哪一個 → 不算。「做完 / 繼續」只算把已經同意的做完。規則正本 = `AGENTS.md#canonical-decision-authority`(exact target + choice)與 `packages/design-system/ds-canonical/rules/meta-patterns.md` M36(a)。

## User 原話 SSOT(2026-05-15)

> 「我之前不是也要你增刪改 infra 避免你他媽做事之前都不全盤考慮,等做完了之後發現不對才來 revert,**到底是要多沒效率**？之前已經叫你避免了,**又再犯**？」
>
> 「**上述的問題請你務必確實確保永遠他媽不要再給我犯了**」

## Anti-pattern 錨例

**2026-05-15 commit `9e89d4d` H1 ship**:`field-wrapper.tsx:25` 加 `min-w-0`(Field family SSOT change)。User 只 echo 我的 hypothesis 問 M10,**不是 verbatim approval**。Stop hook CODEX-DESIGN-NO-APPROVAL BLOCKER fires → commit `e6eafcd` revert。

## Mechanical strength

- Hook `check_substantive_edit_approval_preflight.sh` 用 `packages/design-system/ds-canonical/hooks/lib/approval-evidence.mjs`，依 exact target、current operation 與 decision domain 分類。
- `engineering-remediation` PASS；`product-ui-ux` 缺 exact choice、denial/revocation、discussion 及 `unknown` 都 fail closed。泛用 keyword 或 peer retract 不可偽造 decision。無法分類 → 補 owner / evidence,不用泛用 user approval 代替工程判斷。

## AGENTS.md「Decision／Engineering Authority」細則(2026-09-21 搬家;2026-12-05 只留 AGENTS 沒有的兩條)

本體只住 `AGENTS.md#canonical-decision-authority` 與 `packages/design-system/ds-canonical/skills/standard-release/SKILL.md`(五步與 1.5 合併前的發版同意),本檔不重述。那兩處沒寫、仍有效的兩條:

- operation digest(綁定這次改動內容的雜湊)可引可不引:引了且相符 = 加強佐證,引了但不符 = fail-closed,沒引 = 不阻擋(強制引它的 per-PR 簽章已拆除)。
- 額外 release 的 incident 證據:只有另有 evidence ref 綁定 incident ID、failure class、published version 的 post-publish blocker 或 security incident 才可額外 release。
