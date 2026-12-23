# Phase B — independent peer audit and reconciliation

## 1. Build the peer packet

Use the frozen Phase A inventory, rubric, user wording, repository identity, and primary evidence without including Phase A conclusions. The packet must include digests so the response can prove input equality.

The packet gives the peer the same task, reading list, and rubric as the primary: name the same rule files and `governance/memory/MEMORY.md`, attach the per-dimension rubric (`audit-prompts.md`), and require the same passes, including the per-component claim-versus-code pass. A dimension number alone is not a rubric. User wording (2026-07-10):「兩邊都用同樣的完美標準去稽核」「所有稽核任務都應對等」.

For one question instead of a full audit, the packet also states the constraints and authorized actions, and asks: what conclusion follows from the evidence independently of the primary analysis; which material counterexample or alternative was missed; and which canonical owner should govern each proposed change. Never shorten the packet for transport convenience.

Require the peer to:

- identify provider, model, context, and transport;
- run in a separate read-only context;
- cover the full inventory and every applicable rubric dimension without sampling;
- verify claims against source and actual runtime artifacts;
- report complete per-dimension coverage, including zero-finding evidence;
- return findings, counterexamples, uncertainty, and literal verification results, without inferring missing evidence;
- end with an explicit PASS, findings, or `REVIEW-BLOCKED`.

### Transport contract

The provider adapter chooses the concrete command, API, queue, or comment mechanism; canonical files never embed one. Accept only a transport that proves all of these:

- the peer provider differs from the primary, in a separate context;
- the peer is read-only through an immutable snapshot or enforced write denial;
- the exact frozen brief and its evidence digests are retained;
- provider, model, transport, start/end time, and response digest are recorded;
- retries and duplicates cannot silently replace or merge responses.

Prefer an orchestrator or external service that exposes verifiable provider identity and read-only controls; otherwise use a local or remote process only when it is genuinely a different registered provider and its input/output artifacts can be digested. If neither proves identity, isolation, and immutability, return `REVIEW-BLOCKED`. Latency, convenience, or an existing login never relaxes this. A same-provider worker, renamed command, prompt variation, or byte-identical adapter is not independent evidence.

Persist only repository-approved evidence, never credentials. The machine receipt is owned by `buildGenuineCrossProviderReviewReceipt` / `validateGenuineCrossProviderReviewReceipt` in `packages/governance/src/provider-review-binding.mjs`. A waived run is recorded as a waiver (`waivedReviewSelection` in `scripts/schemas/deep-audit-evidence-contract.schema.json`), never as a completed review.

## 2. Validate the response

Before considering conclusions, verify:

1. author, primary, and peer provider identities are explicit; the author equals the bound primary and the peer differs from both;
2. inventory and rubric digests match;
3. context isolation and read-only enforcement are evidenced;
4. worktree fingerprints are unchanged;
5. every required dimension and inventory partition is accounted for;
6. every material claim has primary evidence; labels, comments, and generated prose are not proof;
7. the peer challenged the primary hypothesis rather than voting for it.

Reject partial, mutated, same-provider, framed, or identity-free responses.

## 3. Reconcile independently

For each primary and peer finding:

1. locate the governing canonical owner;
2. reproduce the claimed source/runtime fact;
3. scan counterexamples across the full relevant inventory;
4. classify it as verified, false, partial, or evidence-blocked;
5. preserve disagreements rather than resolving them by vote;
6. when the two passes propose different fixes, run the same deterministic verification on both before choosing.

Use this comparison record:

```markdown
| Decision axis | Primary claim + evidence | Peer claim + evidence | Independent verification | Final state |
|---|---|---|---|---|
| <axis> | <claim> | <claim> | <artifact> | accept-primary / accept-peer / synthesize / blocked |
```

## 4. Complete the audit

Return author, primary, and peer provider identities, matching input digests, both coverage ledgers, verified overlaps, findings unique to each pass, rejected claims, unresolved disagreements, authorization decisions, corrections made, final verification artifacts, and residual risk. Never describe a single-provider, author/peer collision, or incomplete run as independent review.
