---
name: Codex collab canonical(常設授權 + transport + dual-track 紀律,2026-08-12 三檔合併)
description: 研究/審查 ad-hoc codex 常設授權全存取沙箱;地端 transport 4-test + 沒成功就停 + 最強模型禁降檔 + 小 focused brief;M31 雙軌時 user 的原話與打擾 user 前的三重驗證(步驟住 M31 與技能)
type: feedback
originSessionId: b1e3fe19-f71f-4828-b483-cf3fe2323f47
---
# Codex collab canonical

**程序 SSOT** = AGENTS.md「Independent second opinion」(owner:`packages/governance/canonical/providers.json` + `resolveProviderReviewBinding` + `independent-review` / `deep-audit-cross-codex` SKILL)+ meta-patterns M31;本檔 = user 授權事實(verbatim)+ sharp invariants。

## A. 常設授權(user 2026-08-08 verbatim)

「我要授權codex永遠都可以做這種事啊,確保ssot不要再作繭自縛了,我授權該做的就自動做一做」
→ 研究/審查/比稿 ad-hoc codex 一律可用 `--sandbox danger-full-access`,**不逐次請示**。當時的授權也含 `--dangerously-bypass-approvals-and-sandbox`,但現在 generated adapter `.claude/settings.json` 的拒絕清單擋下帶這個旗標的指令:擋下就停、回報,不用別的寫法把旗標送進去。跑 codex 的正常入口 `codex-exec.mjs` 本來就不帶它,照用不算繞過。
**邊界不變**:brief 限 read-only 產出,禁 codex 寫/刪/改 source;受治理 provider broker lane 的 `forbiddenArguments` 禁令不因此放寬。
**禁自鎖**(user:「你他媽不要又再作繭自縛為自己加鎖了」):照 M36(b)(b′)(本檔不重述)。

## B. Transport(地端)

1. **4-test discovery 順序固定**(provider 專屬 adapter,**不是 SSOT**;現行 peer 由 canonical binding resolution 決定):`node_modules/.bin/codex` → `which codex` → `~/.codex/auth.json` → `npx --yes @openai/codex --version`(npm cache EPERM 就設 `NPM_CONFIG_CACHE`)。`which` 失敗 ≠ unreachable,也不要 `sudo npm i -g`;**絕禁 Explore agent 當 codex 替身**(同模型,不滿 dual-track)。錨 2026-05-17 user:「你他媽你難道不知道這裡是地端?」
2. **沙箱內 codex 跑得起來(provider 專屬 adapter,非 SSOT),入口 = `node scripts/tools/codex-exec.mjs --brief <path> --out <path>`**(2026-09-05 實測 `TRANSPORT_OK`)。它已處理兩道自家的鎖:MCP server 啟動被沙箱擋(`failed to initialize in-process app-server client` → 臨時 CODEX_HOME 只刪 `[mcp_servers.*]`)、代理的 CA 不被 rustls 認得(`invalid peer certificate: UnknownIssuer` → `SSL_CERT_FILE`)。**永遠不要再請 user 開終端機跑 worker**:codex-exec 跑不通就照第 4 點停。錨 2026-09-05 user:「到底為何沒次都要我開終端機?你他媽你明明就可以自動送自動收」。
3. **最強模型與算力,禁降檔**(provider 專屬 adapter 設定,非 provider-neutral SSOT)(user 2026-07-10 verbatim「應強制使用 codex 最新最強的模型與算力」):**只適用 ad-hoc 研究/審查那條路**:`~/.codex/config.toml` 為 SSOT(無 model pin + probe 出的最高 effort;`scripts/tools/check-codex-freshness.mjs --probe` 機械維護),exec **不帶** `-m`/`-c model_reasoning_effort`。受治理的 review lane 不讀個人 config:程式(`packages/governance/src/provider-review-binding.mjs`)只選 `infra/governance/providers/model-invocation-profiles.json` 的 `profiles.codex`——直接打 HTTPS API、不掛 repo、不給工具,沒有命令列參數。同檔 `legacyUntrustedProfiles.codex` 那組 `codex exec` 參數只驗格式、選不到,不是 authority。選用前還要有認證紀錄,`infra/governance/providers/review-capability-certifications.json` 現在是空的(2026-12-25),所以這條路目前選不到 codex,結果是 `REVIEW-BLOCKED`。
   **user 指定算力時照字面,優先於本條**(不自行升降檔;對照表與 2026-12-01 原話 → `feedback_orchestration_verify_before_scale.md`「品質是前提」第 2 條)。
4. **沒成功就停**:codex 沒有正常回話(額度、認證、空輸出、錯誤、傳輸不通)→ 停掉那一次諮詢 + 通知 user(使用者直接對話的那一個用 PushNotification;派出去的工作階段與子代理不推播,寫信給協調者、由它通知),其他事照做(依據 = `AGENTS.md`「Independent second opinion」:拿不到 peer 只標 `REVIEW-BLOCKED`,不阻擋其他事);**禁把空輸出當 0-findings**。錨 2026-07-10 user:「codex 額度不足你會知道嗎?應通知你,你要通知我讓我處理」。
5. **大 brief 死局**:6+ 軸 DISCUSS-ONLY 大 brief 會燒光 budget 零產出(2026-05-29 r1-r4 錨)→ 只允許「拆 N 個 single-axis focused brief 並行 + 禁寫 plan、直接輸出 verdict」,**不允許降 effort 省成本**。
6. Visual audit MCP 需要 bypass 旗標,而它現在被擋(見 A)→ 要用先回報。能跑的時候:sequential MCP 禁 batch `browser_run_code_unsafe`;截圖移出 repo root。

## C. Dual-track 紀律(M31)

步驟、分工、brief 的寫法住 meta-patterns M31、`deep-audit-cross-codex` SKILL 與它的 `references/phase-a-workflow.md`「M31 五步」、`references/phase-b-codex-brief.md`;什麼不准問 user 住 `AGENTS.md`「自主執行 canonical」。這裡留 user 原話與那幾處沒寫的:

- **User verbatim(2026-05-10)**:「你跟 codex 都要各自驗證過…最後你整合出完美完整的版本」「避免你完全被 codex 的錯誤解法牽著走」「我就是要有 2nd opinion 的機制來監督…以 SSOT 為前提,**不以省工為前提**」。所以雙軌進行中 user 說「trust 自己」,意思也是兩邊各自做完再比,不可解讀成跳過 codex。
- **自查窮盡仍無根因的 bug**(CSS quirk / browser / async)→ 在回報裡建議 user 要求 second opinion,不苦撐,也不自行啟動。
- **打擾 user 之前先三重驗證**(user:「到底是不是真的問題還是只是無病呻吟」):照 `propose-options` SKILL Q0(M18)。

**Mechanical**:`check_audit_sample_escape.sh`(派工不得抽樣)/ `check_audit_post_report_validator.sh`(稽核報告宣稱做過獨立審查一律擋)/ `codex-run-guarded.mjs`(只用 `--classify` 判結果)。
**Trigger**:user 明確說「比稿 / 2nd opinion / dual-track / codex」→ AGENTS.md「Independent second opinion」路由(`/independent-review`、`/deep-audit-cross-codex`;明確要求才啟動)。

**規則正本**:何時啟動、peer 怎麼選、缺 peer 怎麼標 = `AGENTS.md`「Independent second opinion」+ meta-patterns.md M31 + `independent-review` / `deep-audit-cross-codex` SKILL。A 節是 user 授權紀錄(Level 6 決策紀錄),B 節是 provider 專屬操作紀錄,不是 SSOT。
