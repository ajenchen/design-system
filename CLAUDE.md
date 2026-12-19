@AGENTS.md

# Claude Code 專屬機制層(provider adapter)

**跨模型 bootstrap 核心住在 `AGENTS.md`**(上方 import,launch 全載,內容零損失)——增刪改共同 bootstrap 原則**只改 AGENTS.md**,Claude 與 Codex 等所有 agent 自動同步；其他治理／infra 只改 `infra/governance/protected-root-classification.json` 指定的 canonical owner，再跑完整 governance build graph。當前機器可驗的 authority chain 是 `packages/governance/canonical/manifest.json` → `scripts/data/governance-build-graph.json` → `infra/governance/` 內的 evidence/release/rollout contracts；standard release 只照 AGENTS.md「# Git / release canonical」(machine SSOT `infra/governance/release-workflow.json`,含合併前的發版同意),Claude 不另有流程。`governance/planning/2026-07-16-provider-neutral-governance.md` 只是歷史遷移紀錄。本檔只收 Claude Code 的 generated adapter 機制說明，不是另一份 authority。

## Path-scoped rules(Claude 自動載入;2026 Anthropic 推薦)

僅在編對應 path 檔案時載入,降低每 session context 成本(其他 agent 依 AGENTS.md「Rule Index」在編對應檔案前主動讀**同一份檔案**):

- `.claude/rules/meta-patterns.md` — active M-rules(always loads,fundamental;count is derived by governance counters)
- `.claude/rules/work-process.md` — 多包 / 多步工作流程(always loads;generated adapter view of the canonical rule)
- `.claude/rules/spec-rules.md` — paths: `**/*.spec.md` + `packages/design-system/**`
- `.claude/rules/ui-development.md` — paths: `**/*.tsx` + `**/*.ts`
- `.claude/rules/story-rules.md` — paths: `**/*.stories.tsx`
- `.claude/rules/self-verify.md` — paths: `**/*`(開始處理任一 repo 檔案後載入，不佔純對話 session 的啟動 context)

## Hooks(write-time 加速器,非信任邊界)

`.claude/settings.json` 只登記單一入口 `scripts/run-provider-hook.mjs`,由它依 `packages/design-system/ds-canonical/hooks/registrations.json` 執行 canonical hooks(`packages/design-system/ds-canonical/hooks/`;`.claude/hooks/` 鏡像 2026-08-04 已退役),於 Claude Code lifecycle(PreToolUse / PostToolUse / Stop / SessionStart / UserPromptSubmit)提供**最早的回饋**(寫入當下攔截)。它是 Claude 專屬加速器；最終判定來自 provider-neutral verifier、受保護 CI 與外部 required check，且只有遠端保護已驗證時才可宣稱不可繞過。Hook 計數/預算 SSOT = `session_start_governance_check.sh` Check 7。

**推播(`PushNotification`,只有 Claude 有這個能力)**:有能力時每個有實質產出的回合結尾都要推(`stop_self_audit.sh` 推播閘 M6 機械擋);推播在寫正文**之前**呼叫,正文只寫一次,工具回來後不重述;被 hook 擋下時只補缺的那一步、只送更正的那一句,不重送整段。user 原話(2026-12-05):「你為何現在都要同樣的回覆傳給我兩次？root cause?」;偏好與閘的判準 → `governance/memory/feedback_push_always_call.md`。

## Skills / Commands / Memory(Claude 專屬 discovery)

- **Skills**:`.claude/skills/`(invoke 情境的多步驟 workflow + checkpoint;`/skill-name` 觸發)
- **Commands**:不收新居民;單步 action 也做成 skill(`rule-placement.md` Level 8)
- **Memory**:committed `governance/memory/` 是跨 provider SSOT；`~/.claude/projects/<project>/memory/` 只是 Claude 可重建 cache。只允許 repo → home 的 `npm run sync-memory`，禁止 home 反向覆寫 repo。Claude Code 2.1.348 起 `MEMORY.md` 不再被當成必須照做的指示(官方 CHANGELOG:「put strict rules in `CLAUDE.md`」),所以固定規則不住 memory:照 `rule-placement.md` Level 6 放 canonical 規則檔(本檔、AGENTS.md 指向的規則與技能、hook),memory 只留狀態、偏好、決策紀錄與經過,並寫明規則正本在哪。
- **Plugin 邊界**:plugin 只能是 optional adapter / distribution convenience;任何 Critical 治理不得 plugin-only(cloud plugin 不可靠實證 → `governance/memory/reference_cloud_governance_loading.md`)
