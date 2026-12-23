# Triage and convergence rubric

## Who decides

Follow the shared bootstrap's Autonomy Default and its `canonical-decision-authority` block; this rubric adds no category of its own. Ask the user only about a genuine unresolved product／UI／UX SSOT choice, and explain the evidence, viable options, trade-offs, recommendation, and downstream propagation in plain language. Resolve everything else autonomously with evidence, hard gates, least privilege, readback, and recovery; verification remains mandatory.

## Finding materiality

Adversarially reproduce every raw finding before action:

| Class | Meaning | Action |
|---|---|---|
| material | user, contract, accessibility, security, release, or verified regression impact | route genuine product／UI／UX choices to the user; remediate engineering findings under Standing Authorization |
| marginal | preference or wording with no material effect | record without churn |
| false positive | source or an applicable exception disproves the claim | reject with evidence |
| evidence-blocked | required source/runtime evidence is unavailable | retain blocker; never call PASS |

## Convergence

Stop iterative generative review when a complete pass, followed by adversarial verification, yields zero material findings and zero regressions. Do not chase stylistic zero.

Completion is a separate test. While any required check (inventory, rubric, identity, isolation, or deterministic verification) is unfinished, unavailable, or unproven, never claim completion: repair that check and run it. Another generative re-audit does not replace it.

Final report contents: `references/phase-b-*.md`「4. Complete the audit」.
