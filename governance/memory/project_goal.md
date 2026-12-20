---
name: project_goal
description: The ultimate goal of this repo — a world-class design system where AGENTS.md + specs ensure AI can faithfully execute design principles every time
type: project
---

This repo's purpose is to build a world-class design system where:

1. **spec.md** defines human/AI decision-making design principles
2. **tsx** codifies programmatic design rules
3. **storybook** auto-generates three layers: design principles (do/don't), design specs (anatomy/tokens surpassing Figma), and variant showcase
4. **AGENTS.md** ensures AI executes all principles faithfully every time — no drift, no shortcuts

**Why:** The user wants Claude Code to produce pixel-perfect, principle-adherent UI without human supervision. Every component must reuse existing primitives, follow centralized specs, and maintain consistent design language.

**How to apply:** Every change must be audited against all relevant specs. No new components without verifying reuse. All design decisions must trace back to documented principles. AGENTS.md is the provider-neutral bootstrap that guides every session; it is not the final authority — enforcement is the provider-neutral governance verifier, protected CI and external required checks (AGENTS.md opening lines).

**規則正本**(2026-12-20 BL-488 E-03:Claude Code 2.1.348 起 `MEMORY.md` 不再被當成必須照做的指示,Codex 本來就不讀;固定規則住下列正本,本檔只留狀態、偏好、決策紀錄與經過):本檔是專案目標(Level 6);上面 How to apply 的做法正本 = `AGENTS.md`「每次任務前的 6 條 mindset」第 2、3 條與 meta-patterns.md M1 / M29,本檔不另立規則。
