---
name: User role, design system expertise, and what this repo is for
description: User is a design-oriented frontend engineer building a production design system with high standards for design correctness; the repo's goal is that AI faithfully executes the design principles every time
type: user
---

The user is building a design system (design tokens + component library) with very high standards for design correctness — not just code quality, but whether design decisions match what world-class products do. They think in terms of visual behavior across themes, not just code abstractions. They expect me to verify my design suggestions against real-world examples before proposing changes.

They value lean, precise projects — no unnecessary packages, no accumulated cruft, every file serving a clear purpose.

**What this repo is for** — a world-class design system where:
1. **spec.md** defines human/AI decision-making design principles
2. **tsx** codifies programmatic design rules
3. **storybook** auto-generates three layers: design principles (do/don't), design specs (anatomy/tokens surpassing Figma), and variant showcase
4. **AGENTS.md** ensures AI executes all principles faithfully every time — no drift, no shortcuts

**Why:** The user wants Claude Code to produce pixel-perfect, principle-adherent UI without human supervision. Every component must reuse existing primitives, follow centralized specs, and maintain consistent design language.

**規則正本**:提案前先對照世界級實例、先消費既有 = `AGENTS.md`「每次任務前的 6 條 mindset」第 1–3 條與 `packages/design-system/ds-canonical/rules/meta-patterns.md` M1 / M26 / M29。
