---
name: codex-collab
description: Provider-neutral workflow for evidence-complete collaboration with a genuinely independent peer; use when a second opinion or adversarial comparison is required.
---
<!-- @implements AGENTS.md#Independent second opinion 「**只有 task／deliverable 明確要求時才啟動**」 sha:892c341a1cd9 -->
<!-- @implements AGENTS.md#Independent second opinion 「禁同一 agent 假扮另一 provider」 sha:892c341a1cd9 -->
<!-- @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M31 「啟動後 primary author 先完成獨立 Phase A，再由 resolver 選出不同 provider、不同 context、read-only、已認證的 peer」 sha:93d0c754eb00 -->

# Cross-provider collaboration workflow

> Frontmatter 的 legacy identifier 是為既有 registry、hook 與已發佈 consumer 保留的相容
> discovery ID，不代表任何特定 provider，也不是使用者/agent 的 task-navigation 入口。所有 provider 均由
> provider registry 綁定同一份下列語意；新入口一律使用 provider-neutral review route。

This file owns workflow meaning only. Provider identity, transport, commands, and discovery paths are adapter bindings; peer selection policy is canonical in `packages/governance/canonical/providers.json`, resolved by `resolveProviderReviewBinding` in `packages/governance/src/provider-review-binding.mjs`. Read `references/brief-template.md` for the shared input contract and `references/transport.md` for admissible transport evidence.

## Preconditions

- The primary provider and independent peer provider are explicitly identified and different.
- A real external or orchestrator transport is available; a same-provider subprocess, alias, or subagent is not independent.
- Both providers receive the same user wording, inventory, evidence, constraints, and decision rubric.
- The peer is always discussion/review-only and receives no mutation authority. Implementation stays in the primary context under Standing Authorization and hard gates; only a genuine product/UI/UX SSOT tradeoff routes to the user.

## Workflow

1. Capture the user's request verbatim and assemble an evidence-complete brief with scope, primary files, constraints, unknowns, and required output.
2. Complete the primary analysis before seeing the peer conclusion. Cite primary evidence and state uncertainty.
3. Dispatch the same neutral brief through the provider binding. Retain provider/model/transport identity and an artifact digest.
4. Verify every material peer claim against primary files or cited evidence. Do not accept labels, comments, or generated prose as proof.
5. Compare both results by decision axis, preserve disagreements, and synthesize only conclusions supported by evidence.
6. Run the same deterministic verification on both proposed outcomes. Implementation remains in the primary context and follows normal authorization and hard gates.

## Fail closed

Unavailable transport, same-provider execution, framed or incomplete evidence, missing identity, or unverifiable claims produce `REVIEW-BLOCKED`. Never infer or fabricate an independent opinion.

## Output evidence

Record the primary and peer identities, transport, brief digest, artifact digest, verified agreements, unresolved disagreements, and verification results.
