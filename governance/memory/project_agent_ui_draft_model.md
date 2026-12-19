---
name: project_agent_ui_draft_model
description: "AI agent 面板規格:唯一權威 = governance/planning/2026-09-06-agent-principles-v14.md(2026-09-08 起);2026-08-11 規格已過時;實作已落地(2026-09-07),隔離令解除,後續改動走 spec / v14 propose 流程"
metadata:
  node_type: memory
  type: project
  originSessionId: b1e3fe19-f71f-4828-b483-cf3fe2323f47
  modified: 2026-09-27T00:00:00.000Z
---

# AI agent 面板規格 — 已落地(2026-09-07 起實作;唯一權威 = agent 原則 v14)

**⚠️ 2026-09-08 更新:SSOT 已換人。** 現行唯一權威 =
`governance/planning/2026-09-06-agent-principles-v14.md`(agent 原則 v14 七條)。
2026-08-11 舊規格**整份過時、不得引用**(總帳 :90)。
v14 定稿後一度只存在於 scratchpad,repo 無副本,直接造成 2026-09-08 把已定案條款重列為「待拍板」;
**權威不落地就等於不存在**,這正是 2026-08-11 當時列的最大風險 (a)「細節散失回 scratchpad」(原文見下方「歷史」指向)的實現。

**歷史**(2026-08-11 舊規格 `governance/planning/2026-08-11-agent-ui-panel-spec.md` 的位置與內容、user 當時的定位原話、當時列的最大風險)→ `packages/design-system/ds-canonical/skills/design-system-audit/references/historical-bugs.md`「核心規則與記憶搬出的經過原文」。

**How to apply**:
1. 任何 agent 面板相關工作**先讀 v14**(`2026-09-06-agent-principles-v14.md`,含來源總帳);它與其他來源衝突時以它為準。2026-08-11 的 §〇 只是歷史,不再當需求輸入。
2. **隔離令已解除**(2026-09-07 起已排定並落地;原條文 → 上方同一處)。
3. 禁把 v14 已答題重列為「未決」;引 user 原話一律逐字(M36(a)),新裁示逐字登進 v14 來源總帳。
4. 改動走正常 propose 流程(產品／UI／UX 真取捨才 ASK),落地必同步 spec / code / story / 閘。

**規則正本**(2026-12-20 BL-488 E-03:Claude Code 2.1.348 起 `MEMORY.md` 不再被當成必須照做的指示,Codex 本來就不讀;固定規則住下列正本,本檔只留狀態、偏好、決策紀錄與經過):本檔是指向與狀態;agent 面板的規格條文住 `packages/design-system/src/components/AgentPanel/agent-panel.spec.md`(引 v14 來源總帳的原話),權威排序照上面 How to apply 第 1 條,本檔不另立規則。
