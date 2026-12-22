---
name: governance-status
description: Fast, provider-neutral governance health check for this repository. Use when asked for governance status, adapter drift, provider parity, or whether generated governance surfaces are current.
---

<!-- _generated: scripts/tools/gen-codex-adapter.mjs; source: packages/design-system/ds-canonical/skills/governance-status/SKILL.md; provider: claude; do not edit this adapter view. -->
<!-- @implements AGENTS.md#本專案 AI 治理核心 「不得手改 build graph 宣告的 generated outputs(`.claude` provider views、`.agents/**`、`.codex/**`、`generated/**`);完成後跑 `npm run governance:generate` 與 `npm run governance:check`」 sha:546c6e389690 -->
<!-- @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「**user 主動叫的服務**(`on-demand`,理由寫 `service`):做原型、拍片、交付包、指定的獨立審查……是 user 要的產出,不是防線,可以 user 叫才跑;但說明不得宣稱定期 / 自動」 sha:a2e73f262aad -->
<!-- @implements-reviewed 2026-12-22: 這段只改了發現鍵那一句,換成「鍵只寫是哪一種發現,會漂的讀數放明細」與「零捕獲、檢查重疊、貴又零捕獲判「留」記進」判定紀錄(BL-490);本處引文那一句字沒變,判定不用改 -->
<!-- @implements-reviewed 2026-12-07: 這段這版加了「凍結名單不是終點」一條(凍結名單要寫到期日與讀者,PR 由 gate-reachability-invariant 判、防線健康逐份印長度與到期日並在過期時停在合併前);新的那條不靠這支技能執行,本技能宣告的觸發那一層沒變,判定不用改 -->

# Governance status

Run the repository-owned deterministic checks below. This skill is intentionally provider-neutral and contains no user-home paths or provider-specific state.

## Checks

Run every check even when an earlier one fails:

1. `npm run --silent governance:doctor`
2. `node scripts/tools/gen-codex-adapter.mjs --check`
3. `node scripts/generators/build-fork-governance.mjs --check`
4. `node --test infra/governance/test/provider-surface.test.mjs`

Do not regenerate, repair, install, publish, or modify anything unless the user separately asks for a fix.

## Output

Return one compact table with each command marked `PASS`, `FAIL`, or `BLOCKED`, followed by exactly one overall state:

- `HEALTHY`: all checks pass.
- `DRIFTED`: a generated projection or snapshot differs from its authority.
- `INVALID`: a contract, provider surface, or inventory check fails.
- `BLOCKED`: required tooling or files are unavailable.

Include the first actionable diagnostic for every non-pass result. Never call the repository healthy based only on hook availability; deterministic checks and CI are authoritative.
