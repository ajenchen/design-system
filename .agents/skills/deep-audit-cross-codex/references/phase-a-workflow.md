# Phase A — primary complete audit

## 1. Detect repository mode

Classify the target from evidence, not provider identity:

- **source repository**: owns `packages/design-system/src` and canonical governance sources;
- **consumer repository**: consumes the design-system package and owns product code;
- **out of scope**: neither condition is true; return `REVIEW-BLOCKED`.

For a source repository, include canonical governance, package sources, specifications, stories, tests, template sources, and the product canary. For a consumer repository, include the installed immutable governance snapshot, local product code, local governance overlays, and upgrade evidence. Never propose edits inside installed dependencies.

## 2. Freeze inputs

Before reading conclusions:

1. Record repository, base/head, worktree fingerprint, and user wording.
2. Generate the complete applicable file inventory mechanically.
3. Digest the inventory and every rubric source.
4. Record unavailable evidence as a blocker; do not silently narrow scope.

## 3. Read canonical sources

Read all applicable material directly from its owner:

- `packages/governance/canonical/**` for cross-provider governance contracts;
- `packages/design-system/ds-canonical/rules/**` and `references/**` for shared rules;
- the full audit rubric under `packages/design-system/ds-canonical/skills/design-system-audit/**`;
- all in-scope specifications, implementation, stories, tests, templates, and consumer surfaces.

Follow pointers to their owner. Do not treat a generated provider view as a second owner.

## 4. Execute complete coverage

Partition the frozen inventory into bounded, content-addressed, non-overlapping work units. Each unit keeps its author, peer, model, version, coverage, and evidence. A missing, timed-out, or incomplete unit, a quota or authorization error, or a mismatched model identity fails the conclusion closed; empty output is not zero findings. Parallel workers are allowed only when the current provider can preserve identical inputs and return a coverage ledger. Every rubric dimension must record:

- files inspected and their inventory membership;
- findings with path/line evidence;
- deterministic checks actually run and literal result artifacts;
- explicit zero-finding evidence;
- uncertainty or unavailable runtime evidence.

Sampling, representative subsets, skipped heavy checks, or exit-zero without mode evidence makes the pass incomplete.

## 5. Triage and verify

Classify each raw finding only after adversarial source verification:

- **material**: contract, user impact, accessibility, security, release, or real regression;
- **marginal**: non-material wording or style preference;
- **false positive**: contradicted by source or an applicable exception.

Who decides what: `triage-rubric.md`「Who decides」. Run the complete deterministic gate set appropriate to the changed scope and retain artifacts.

## Phase A output

Return the frozen-input digests, coverage ledger, verified findings by severity, genuine product／UI／UX decisions requiring user direction, standing-delegated engineering corrections within scope, verification artifacts, and remaining uncertainty. Finish this output before exposing the primary context to peer conclusions.

## M31 五步(明確要求獨立審查時才走;2026-12-22 從 meta-patterns M31 逐字搬來)

**Step 0 入口 gate**:啟動後 primary author 先完成獨立 Phase A，再由 resolver 選出不同 provider、不同 context、read-only、已認證的 peer；無可用 peer/transport/certification/evidence = required-review claim `REVIEW-BLOCKED`，禁止同模型或同 context 假扮 second opinion。**Step 1-5**(啟動後每題必過):(1)兩方各自在隔離 context 熟讀相同完整 inventory/spec/canonical/source，NO-SAMPLE；(2)兩方各自驗證 deterministic gates + applicable runtime/visual evidence，不可只一方 verify；(3)需要視覺判斷時兩方各自執行 target-bound browser/DOM/pixel 稽核；(4)每個 finding 都附 owner path/精確證據/reasoning，未證實即撤回；(5)closed synthesis 比較兩份 content-addressed artifact，agree 時補齊缺漏，disagree 時以 canonical evidence 較強者勝，保留 unresolved，不得 pass-through。
