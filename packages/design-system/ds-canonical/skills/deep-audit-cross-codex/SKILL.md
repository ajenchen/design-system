---
name: deep-audit-cross-codex
description: Provider-neutral workflow for two isolated no-sample audits under one inventory and rubric, or a second opinion on one frozen DS-repository question. Use only when the task or deliverable explicitly requests independent review; material governance, release, or design-system scope alone does not trigger it.
---
<!-- @implements AGENTS.md#Independent second opinion 「**只有 task／deliverable 明確要求時才啟動**」 -->
<!-- @implements AGENTS.md#稽核 canonical 「先全 DS 掃完(NO-SAMPLE)→ 跨元件去重 → **最後一次**列決策清單給 user 拍板;**禁**途中逐元件問」 -->
<!-- @implements packages/design-system/ds-canonical/skills/deep-audit-cross-codex/references/phase-a-workflow.md#M31 五步 「啟動後 primary author 先完成獨立 Phase A，再由 resolver 選出不同 provider、不同 context、read-only、已認證的 peer」 -->

# Cross-provider deep-audit workflow

This canonical workflow contains no provider, model, version, API, context-length, token-count, or transport preference. It requests an independent review capability; registered adapters resolve execution details without changing these semantics.

## Preconditions

- Freeze the exact review scope, commit/diff, complete inventory, canonical rubric, and user wording. The scope may be one question or one change instead of the whole repository; the inventory is then everything that question touches, still without sampling. Product repositories use the independent-review skill.
- Record the author provider and primary provider explicitly, then exclude both from reviewer selection. Missing or contradictory author identity produces `REVIEW-BLOCKED`.
- Resolve `tier-0-governance` through the registered capability policy: `standard/high/maximum` are the assurance tiers and Tier-0 requires `maximum`. Choose the highest certified policy-allowed assurance, reasoning, and compute capability from a distinct provider. Budget may batch or stop but must never downgrade.
- Treat subscription-plan access as an entitlement route, not a model identity. It is eligible only with exact certified adapter-readback evidence; do not fall back to another route or lower model for cost.
- Freeze the selected exact provider/profile/model release, entitlement where applicable, selection receipt, and provider/capability/certification/invocation/model-release registry digests before dispatch. Mutable aliases, stale registries, or response substitution produce `REVIEW-BLOCKED`.
- Run the selected reviewer in a separate context with read-only execution.
- Fingerprint the worktree before review. A moving target invalidates comparison.

## Phase A — primary audit

1. Read every applicable canonical rule and rubric dimension; do not sample.
2. Enumerate the full scope mechanically, then partition it without overlap or omission.
3. Verify claims against source, runtime evidence, and deterministic gates. Exit zero alone is not proof that a claimed mode ran.
4. Produce a dimension-by-dimension coverage record, including explicit PASS evidence for dimensions without findings.
5. Finish this pass before receiving peer conclusions.

## Phase B — independent peer audit

The final report may only say `second opinion: REVIEW-BLOCKED`, `not required by task`, or `waived by user`: no verifiable review route exists yet, so a report that claims a completed independent review is blocked at write time (dimension 78 of `/design-system-audit`).

1. Send the identical frozen inventory, rubric, wording, and evidence through the selected adapter/transport.
2. Require the same no-sample coverage record plus exact provider/profile/model-release/selection/transport identity.
3. Keep the peer workspace immutable or deny mutation tools; fingerprint before and after. The peer only discusses and reviews; implementation stays in the primary context.
4. Missing dimensions, partial output, mutation, same-provider execution, author/peer identity collision, or absent identity produce `REVIEW-BLOCKED`.

## Phase C — reconciliation and action

1. Compare both passes dimension by dimension and independently verify every disagreement.
2. Preserve unresolved gaps; silence is not agreement and missing evidence is not PASS.
3. Batch user decisions only for genuine unresolved product／UI／UX SSOT choices; resolve the rest yourself (`references/triage-rubric.md`「Who decides」). A platform action only a human can perform is a human action, not a human engineering decision.
4. Re-run deterministic gates against the final diff and record both coverage and remaining risk. When to stop re-auditing, and what to do while a required check is unfinished or unavailable: `references/triage-rubric.md`「Convergence」.

A user may explicitly request a single-provider audit. It must be labelled single-provider and must never claim independent review.

### Standard CI-enforced evidence route

For design-system audit dimensions 64 (protected-release five-step SSOT propagation) and 66 (immutable publish + exact consumer readback), both rows of Group P in `packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md`, the small-team blocking path is exactly:

`npm run audit:ci-evidence-observe`

The command performs one live read-only observation and atomically publishes both envelopes with the same content digest. It must bind the active PR tree to the squash-merge/tag tree, the exact required-check producers, successful `repository_dispatch` release and mirror runs, immutable GitHub Release/BOM, all three npm SLSA provenance identities, and the exact locks of the consumers selected for this release (template always; the product canary `ajenchen/workspace` merges its own upgrade PR and is therefore recorded as `consumerOwned` instead of being read back; an `on-request` consumer, when one exists, only when the user explicitly requested it, otherwise recorded as `not-requested-this-release`; selection = `scripts/lib/release-consumer-selection.mjs` `selectReleaseConsumers` + `consumerBlocksRelease`) plus `Verify consumer`. Candidate freeze, broad external activation, model certification, offline completion-attestor signatures, staging, and import are maximum-assurance or legacy mechanisms and cannot block or substitute for this standard path.

### Exact user-waiver route

When the active run has `reviewSelection.kind=provider-review-capability-selection-waived`,
`waiverAuthority=user`, `self=author`, and `peer=null`, do not dispatch a peer/model or
materialize synthetic broker envelopes. Complete the local review against the frozen run,
write the canonical self-attested JSON bundle, then import it once with:

`node scripts/tools/import-waived-self-review.mjs --input <absolute-or-repository-contained-path> [--evidence-root <path>] --json`

Bundle shape SSOT: `scripts/schemas/deep-audit-evidence-contract.schema.json#/$defs/waivedSelfReview`.

The bundle must enumerate the current coverage-matrix `PURE-JUDGMENT` dimensions and every
frozen manifest component; the importer binds it to the exact run/manifest/Git/inventory/
rubric/provider identities at `review/waived-self-review.json`. `PASS`, `FINDINGS`, and
`UNOBSERVED` are explicit records. This route is always `independent=false` and
`assurance=self-attested`, so `complianceStatus` always reads `blocked`: a label meaning no
independent reviewer checked this run, not a stop. Whether the run passes is `promotionEligible`:
complete coverage and zero open findings(`scripts/tools/verify-deep-audit-coverage.mjs`; why:
`governance/planning/2026-08-02-cloud-compat-and-deep-audit-baton.md` §7 第 9 項)。

## Owner composition

This workflow composes other owners and never copies their mutable rules or counts:

- audit dimensions and detailed rubrics: `/design-system-audit`. Consume its complete current inventory through path and digest; change a rubric only there;
- genuine product／UI／UX SSOT decisions: `/propose-options`;
- propagation and drift prevention of approved rules: `/ensure-canonical`;
- duplicate, stale, or over-concrete rules found on the way: `/knowledge-prune`.

Generated provider views are projections, never alternate policy sources.

## Evidence mapping

For every objective, the final report identifies: the canonical source path and digest; the runtime/provider binding used; the coverage or verification artifact; the downstream generated views and consumers checked; and the unresolved blocker or explicit incompatibility reason.

## References

- `references/phase-a-workflow.md` — Phase A repository-mode detection, input freezing, and triage/verification steps.
- the Phase B peer-packet reference (`references/phase-b-*.md`) — peer packet, transport contract, response validation, and reconciliation.
- `references/triage-rubric.md` — decision routing, finding materiality, and convergence.
