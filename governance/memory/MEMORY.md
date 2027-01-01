# Memory Index

## User context
- [user_role.md](user_role.md) — Design-oriented frontend engineer with high standards for design correctness;repo 的目標也在這裡

## Project (active work)
- [project_agent_ui_draft_model.md](project_agent_ui_draft_model.md) — 做 AI agent 面板之前先看:唯一權威 = planning `2026-09-06-agent-principles-v14.md`;禁把 v14 已答題重列為未決
- [project_provider_neutral_governance.md](project_provider_neutral_governance.md) — 治理的哪件事看哪個檔 + **產品 canary = ajenchen/workspace(每 session 必知;發版自動開升級 PR、合併由它決定)**;現在到哪只看 `npm run release:status` 讀回
- 待辦:整個 repo 只住 `governance/backlog/items.json`(規則 `governance/backlog/README.md`;給 user 看的是 `user-view.md`)

## Feedback (workflow / collaboration discipline)
- [feedback_audit_discipline_full_sweep_deterministic_preflight.md](feedback_audit_discipline_full_sweep_deterministic_preflight.md) — 派稽核之前先看:NO-SAMPLE 全盤 / 必 chain deterministic script / 先 preflight;哪幾條有機器擋、哪幾條只靠照做
- [feedback_solo_dev_workflow.md](feedback_solo_dev_workflow.md) — 1 chat = 1 branch + 1 PR;合併前要 user 說「發版」(綁**user 看過的預覽內容**);開口要「發版」前先跑 `release-self-audit.mjs record`;user 要做的只有四件(M28)
- [feedback_ship_then_revert_anti_pattern.md](feedback_ship_then_revert_anti_pattern.md) — 產品／UI／UX SSOT 真取捨需 exact target-bound decision;工程 remediation AUTO;單獨一個「可以 / OK」怎麼算看 M36(a);unknown fail closed
- [feedback_propose_discipline.md](feedback_propose_discipline.md) — 回 user、提方案、引規格或原話之前先看:中文人話、claim 附 file:line、引文先讀它所在的段落、待決題先 grep 既有立場、token 只花在 user 要的任務、下游回報走 `/consumer-feedback-triage`
- [feedback_codex_full_access_standing_auth.md](feedback_codex_full_access_standing_auth.md) — user 明確要 codex / 比稿 / 2nd opinion 時看:常設授權、地端入口 `codex-exec.mjs`、沒成功就停、最強禁降檔、dual-track 三層禁 pass-through
- [feedback_push_always_call.md](feedback_push_always_call.md) — 派出去的工作階段與子代理不推播、由協調者統一通知;使用者直接對話的那一個照推(有 PushNotification capability 時)、同一段回覆不送兩次;能力缺席 = nonblocking/unobserved
- [Storybook addon preset 必為 ESM](feedback_storybook_addon_preset_esm.md) — Storybook 10 起 preset 以 ESM 載入(`fileURLToPath(import.meta.resolve())`),官方不支援 CJS preset;8.x 的規則不再適用
- [feedback_ssot_mechanical_p0_not_p1_warn_2026_05_27.md](feedback_ssot_mechanical_p0_not_p1_warn_2026_05_27.md) — SSOT canonical = 必 P0 BLOCKER 機械強制 with per-line escape comment;禁 P1 WARN soft signal(user 原話)
- [feedback_ai_ground_truth_unreliable_mechanical_primary.md](feedback_ai_ground_truth_unreliable_mechanical_primary.md) — 對不對靠機械量測(pixel/DOM/tsc/playwright),AI 判斷只當補充;新稽核層只加不換
- [feedback_orchestration_verify_before_scale.md](feedback_orchestration_verify_before_scale.md) — 派多代理 / 跑長流程之前先看:先小樣本兩面實跑再放大、量不到 = 儀器失效、交接資料不截斷、修補不收斂就停下找根因、額度用到約剩 1–3%、指定模型只用在 user 指名的主題(流程步驟照 `rules/work-process.md`)

## Reference
- [reference_deploy_targets.md](reference_deploy_targets.md) — 部署目標與網址怎麼推導、Netlify 免費密碼(STORYBOOK_BASIC_AUTH)、**/tmp 約 4 天沒修改就被清:驗證過的批次當天就要 push**、交預覽連結前先驗是不是這個 commit
- [reference_cloud_governance_loading.md](reference_cloud_governance_loading.md) — **接多個 repo 的雲端工作階段不載入 hook**(要靠 hook 的工作只接一個 repo、不在 project 裡開);另存 2026-06 歷史單一 Claude cloud target/snapshot 的實證,不構成目前或所有 cloud certification
- [reference_perf_validation_same_host.md](reference_perf_validation_same_host.md) — 效能驗收必同網域、先歸因再消融:user 慢機器會對 *.netlify.app 注入遠端隔離腳本,github.io 不會
- [reference_auto_mode_sandbox_boundaries.md](reference_auto_mode_sandbox_boundaries.md) — **被擋時先查這裡**:沙箱 / 封閉環境 / 分類器實測邊界 + 發版與工具傳輸「症狀 → 已建成的解」對照表;分類器擋下 = 停下記入完成報告,不換指令繞過、不交給 user;immutable 版號不可重用;供應鏈閘是真警報
