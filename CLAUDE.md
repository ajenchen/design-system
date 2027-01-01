@AGENTS.md

# Claude Code 專屬機制層(provider adapter)

**跨模型 bootstrap 核心住在 `AGENTS.md`**(上方 import):共同原則、治理／infra 改動與標準發版(machine SSOT `infra/governance/release-workflow.json`)都只照它,Claude 不另有流程。機器可驗的 authority chain:`packages/governance/canonical/manifest.json` → `scripts/data/governance-build-graph.json` → `infra/governance/` 內的 evidence/release/rollout contracts。本檔只收 Claude Code 的 generated adapter 機制說明,不是另一份 authority。

## Path-scoped rules(Claude 自動載入)

`.claude/rules/*.md` 依各檔 frontmatter 的 `paths` 在編對應檔案時自動載入;沒有 `paths` 的每次都載入(`rules/meta-patterns.md`、`rules/work-process.md`)。有哪幾份、各管什麼 → AGENTS.md「Rule Index」(其他 agent 照那張表主動讀**同一份檔案**)。

## Hooks(write-time 加速器,非信任邊界)

`.claude/settings.json` 只登記單一入口 `scripts/run-provider-hook.mjs`,由它依 `packages/design-system/ds-canonical/hooks/registrations.json` 執行 canonical hooks(`packages/design-system/ds-canonical/hooks/`),於 Claude Code lifecycle(PreToolUse / PostToolUse / Stop / SessionStart / UserPromptSubmit)提供**最早的回饋**(寫入當下攔截)。最終判定照 AGENTS.md 開頭「最終 authority 不是本檔」。雲端工作階段只有**只接這一個 repo、中途不 `add_repo`、不開在 project 裡** 時才載入這些 hook:要靠 hook 的工作(協調、合回、發版)照這樣開(實測 → `governance/memory/reference_cloud_governance_loading.md`)。Hook 計數/預算 SSOT = `session_start_governance_check.sh` Check 7。

**推播(`PushNotification`)**:派出去的工作階段與子代理不推(`rules/work-process.md`「派工單」)。使用者直接對話的那一個:使用者自己那則訊息開始的回合有實質產出,有能力時結尾必推(`stop_self_audit.sh` Mechanism 6 擋);被背景工作、別台訊息、CI 或排程叫醒的,只有要使用者決定、動手或在等的結果好了才推【AI 推導】。先寫完正文再推播,正文只寫一次,推播之後最多一句、不重述;被 hook 擋下只補缺的那一步、只送更正的那一句,不重送整段。user 原話、偏好與閘的判準 → `governance/memory/feedback_push_always_call.md`。

## Skills / Commands / Memory(Claude 專屬 discovery)

- **Skills**:`.claude/skills/`(多步驟 workflow;`/skill-name` 觸發);對話壓縮後只剩每份開頭,接著做前重新叫用
- **Commands**:不收新居民;單步 action 也做成 skill(`rule-placement.md` Level 8)
- **Memory**:committed `governance/memory/` 是跨 provider SSOT；`~/.claude/projects/<project>/memory/` 只是 Claude 可重建 cache。只允許 repo → home 的 `npm run sync-memory`，禁止 home 反向覆寫 repo。固定規則不住 memory、照 `rule-placement.md` Level 6 放正本(Claude Code 2.1.348 起 `MEMORY.md` 不算必照做的指示);memory 只留狀態、偏好、決策紀錄與經過,並寫明規則正本在哪。
- **Plugin 邊界**:plugin 只能是 optional adapter / distribution convenience;任何 Critical 治理不得 plugin-only(cloud plugin 不可靠實證 → `governance/memory/reference_cloud_governance_loading.md`)
