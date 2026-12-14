<!-- Authority/status: governance/planning/registry.json -->
# hook 延遲實量與判定(BL-498,2026-12-14)

> 用途:BL-498「hook 延遲沒量也沒優化」的量測、判定與改動出處。研究出處:`governance/planning/2026-12-13-bl488-repo-and-harness-slimming-research.md` 第 4 節 C7、第 8 節 T6。
> 證據類別:transcript `durationMs` 現場資料 + 經真實入口(`scripts/run-provider-hook.mjs`,照 `.claude/settings.json` 的派工命令原樣)的受控重播。重播時同機另一個 session 在跑 164 發版(1 分鐘負載 19–64),絕對值偏高、只比同一輪交錯跑的前後差。原始 JSON 與重播腳本在交件報告列的暫存路徑,不進 repo。

## 1. transcript durationMs(現場,2026-11-13 ~ 12-14,含子代理紀錄)

**儀器限制先講**:Claude Code 只在 hook 有輸出或出錯時,才把那一組的 `durationMs` 寫進 transcript;靜默放行的那一次沒有紀錄。所以這份資料不是「每次呼叫的延遲」,是「有出聲的那幾次」。

| 類別 | 筆數 | 合計秒數 | 意思 |
|---|---|---|---|
| 入口 fail-open(`hooks skipped (fail-open)`:payload mismatch / not registered / changed path escapes repository root) | 171,660 | 115,189 | 入口擋下、整組 hook 沒跑;BL-349、BL-450、BL-457 已修 |
| 入口崩潰(`Cannot find module`) | 13,297 | 729 | 整組沒跑;BL-457 已修 |
| hook 真的跑了而且有輸出 | 8,188 | 27,185 | 真正的 hook 執行時間(只含有輸出的那幾次) |

研究報告引的「PreToolUse:Bash p90 1.95 秒」來自這份資料:依工具呼叫取各組最大值,PreToolUse:Bash 75,457 次 p50 237 ms、p90 1,947 ms,但 PreToolUse:Bash 的 104,845 筆紀錄裡 95,275 筆(90.9%)是入口 fail-open、7,878 筆是入口崩潰,量到的是 node 入口在負載下的啟動與退出,不是 hook 判定本身。真的有跑、有輸出的組:

| 組(settings 第幾組,1 起算) | 筆數 | p50 ms | p90 ms |
|---|---|---|---|
| PostToolUse:Edit #4(post_edit_dispatcher 等 8 支) | 3,484 | 3,397 | 9,167 |
| PreToolUse:Edit #7(check_story_invariants 等 18 支) | 574 | 2,071 | 5,580 |
| PreToolUse:Edit #6(check_file_size_budget) | 1,018 | 1,003 | 2,895 |
| PreToolUse:Bash #4(brief + shape) | 1,689 | 456 | 1,549 |
| SessionStart:compact | 602 | 4,639 | 10,709 |

唯一沒有選擇偏差的是 Stop:`stop_hook_summary` 每次 Stop 都記。專案的 Stop 組 p50 4.9–9.9 秒、p90 18.1–35.8 秒(1,622 + 604 次),是每回合最大的單一等待。

## 2. 受控重播:逐支(n = 5,負載下)

把 Stop、UserPromptSubmit 與 Bash 上的兩組在暫存副本拆成一支一組、重生設定後,經真實入口各跑 5 次(每次含入口啟動)。

| hook | p50 ms | p90 ms |
|---|---|---|
| Stop:stop_repository_text_checks | 20,662 | 23,064 |
| Stop:stop_self_audit | 6,416 | 6,716 |
| Stop:stop_passive_logging | 5,886 | 6,702 |
| Stop:check_propose_discipline | 3,318 | 3,659 |
| UPS:inject_pending_self_audit | 3,380 | 4,048 |
| UPS:check_propose_without_benchmark | 2,662 | 3,096 |
| UPS:record_release_consent | 2,498 | 3,804 |
| Bash `ls`:check_bash_command_shape | 2,738 | 3,034 |
| Bash `ls`:check_substantive_edit_approval_preflight | 2,137 | 2,568 |
| Bash `ls`:check_solo_workflow | 2,062 | 2,523 |
| Bash `ls`:check_codex_collab_5step | 1,852 | 2,123 |
| Bash `ls`:check_codex_brief_invariants | 1,768 | 2,157 |
| PostToolUse log_governance_fires(遙測關,入口整組不派工;較空時) | 64 | — |

Harness 對同一事件命中的各組**並行**、組內依序(官方文件 hooks「When an event fires, its matching hooks run in parallel」)。所以一次呼叫要等的是最慢那一組;拿掉一組,只有它剛好是最慢的那組時才省得到牆鐘。

## 3. 判定與改動

### 3.1 stop_passive_logging.sh:拆成 Stop 的獨立一組,照常同步(已改)

原本它跟另外三支同一組依序跑,它的時間整段加在每次 Stop 上。拆出去後跟其餘三支並行;Stop 仍等全部同步組結束,下一回合 `inject_pending_self_audit.sh` 一定讀得到它剛寫的 score-history。

前後牆鐘(同一輪交錯跑,Stop 等全部同步組結束的時間;改前 = de09acec 的設定,改後 = 本次設定):

| 輪 | 改前 p50 / p90 / mean ms | 改後 p50 / p90 / mean ms |
|---|---|---|
| 第二輪 n = 10(負載降下來之後) | 7,109 / 8,670 / 7,068 | 6,105 / 7,483 / 6,008 |
| 第一輪 n = 6(1 分鐘負載約 20–60,雜訊大於差值,不採) | 15,445 / 25,503 / 13,564 | 17,014 / 21,643 / 12,037 |

第二輪每次 Stop 少等約 1.0 秒(mean −15%)。

下一回合讀不讀得到(經真實入口;每輪先寫一筆空提醒讓 R5 一定寫新紀錄,`last-inject-ts.txt` 設成本回合開頭,看下一則與再下一則 UserPromptSubmit 的注入有沒有那條 D8a 提醒):

| 設定 | 下一回合讀到 | 再下一回合 | 說明 |
|---|---|---|---|
| 本次:獨立一組、同步(Stop 等兩組都結束才送下一則) | 3 / 3 | 0 / 3(已注入過,不重複) | Stop 等 5,568–6,482 ms,passive 1,663–2,138 ms |
| 對照:同一組改 async、排隊訊息在 Stop 一結束就送出 | 0 / 3 | 1 / 3 | 另 2 次永遠沒注入:inject 的游標是秒級時間戳,紀錄寫在 inject 記下的那一秒以內就被當成已讀 |
| 對照(拆組前、負載高時):async、其餘三支照常同步 | 1 / 1 | — | 其餘三支 32,893 ms、passive 5,353 ms,passive 先寫完 |

**不改 async**:async 只有在本支比其餘 Stop hook 慢時才比獨立同步組多省牆鐘,而那正是上表第二列的情況 —— 下一回合讀不到,而且可能永遠不注入。其餘 Stop hook 比它慢時,async 與獨立同步組等的時間一樣。

舊設定(規格核對必修,0be4a1bd):主資料夾被平台鎖住的 `.claude/settings.json` 仍是 Stop 1 組、沒帶 `--group-id`,拆組後入口照登記身分對應回 null、Stop 四支全不跑。改成:設定檔某個 matcher 剛好 1 組、登記表同 matcher 多組 → 那個入口照登記表順序全跑(`resolveLegacyProviderHookGroup` 聯集;同 matcher 2 組以上對不上照舊 null)。經真實入口實跑:鎖住的那份設定 + 新登記表 → 四支都選到;拿掉聯集 → exit 70「event/group is not registered」;新設定 → 兩組各自派工。判定表在 `scripts/tests/lib/test-provider-hook-output-transport.mjs` BL-349 段。

守門:`hooks/tests/test_stop_passive_logging.sh` 第 19 格(本支單獨一組、生成的 Stop 設定沒有 async)。對照組:登記表還原成 de09acec(同一組)→ 紅;passive 那組加 `async: true` → 紅。

### 3.2 log_governance_fires.sh:改 async(已改)

它只寫遙測(activation telemetry-opt-in),讀的是之後才跑的 /knowledge-prune、/governance-health,下一回合沒有人讀,所以 3.1 的「下一回合讀不到」不適用。遙測預設關,入口在派工前就整組結束;Edit / Write 時它跟 PostToolUse 另外兩組並行(三組並行 mean 2,308 ms、拿掉它的兩組 mean 2,280 ms,n = 6,差在雜訊內),Skill 呼叫時它是唯一一組:p50 104 ms、p90 416 ms(n = 6),改 async 後 harness 不等它(官方文件 hooks「async」)。

做法:登記表群組加 `"async": true`(`registrations.schema.json`);`validateHookRegistrationSemantics` 只准整群都是 telemetry-opt-in 的群組 async(寫功能狀態的 stop_passive_logging 標 async 會被擋);providers.json 的 hook materializer 宣告 `asyncHandlerField`(claude-settings-json-v1 = `async`,command-hooks-json-v1 = null),產生器只在有宣告的 provider 寫 `"async": true`,沒有的照常同步(.codex/hooks.json 不變)。外掛 hook 設定(hooks/hooks.json)與 .claude/settings.json 都由同一支產生器寫出。

對照組(只在記憶體裡改輸入):materializer 的欄位改 null 或拿掉 → claude 設定不再寫 async;登記表拿掉 async → 0 個 async 群組;stop_passive_logging 那組標 async → schema 收、語意驗證擋(所以擋它的只有這一條規則)。測試 `packages/governance/test/provider-adapter-generator.test.mjs`「BL-498: an async hook group …」把這三面寫成斷言;`packages/governance/test/plugin-hook-runtime.test.mjs`「clean authority plugin cache …」逐群比外掛 handler 的期望值改成從登記表推導 async(本機檢查第 98 步夜間 harness 在改它之前紅、改後 26/26)。

### 3.3 Bash 上 5 支動作守門:都不加 `if`(量過,判定一致性也過不了)

| hook(組) | 量到的 | 判定 |
|---|---|---|
| check_solo_workflow + check_codex_collab_5step(第 1 組) | `ls` 三組並行 mean 1,611 ms、拿掉第 1 組 mean 1,520 ms(n = 6;p50 反而 2,205 對 2,367)—— 第 4 組才是最慢的,省不到牆鐘 | 不加。`Bash(git *)` 讓 hook 不跑的指令,hook 照擋:`timeout 60 git push origin main`、`bash -c 'git push origin main'`、`/usr/bin/git push origin main`、`command git push origin main` 經真實入口都 exit 2(R2 BLOCKER);官方規則只比去掉 `VAR=` 後的第一個字,這四種的第一個字不是 git |
| check_codex_brief_invariants(第 4 組) | 跟 check_bash_command_shape 同組;要過濾得先拆組,`ls` 時反而多一個入口行程 | 不加。`timeout 900 codex exec - < brief`、`/opt/homebrew/bin/codex exec - < brief` 本支照擋(exit 2),`Bash(codex *)` 不會讓它跑 |
| check_bash_command_shape(第 4 組) | 單支最慢(2,738 ms) | 不過濾:本來就要看每一條指令 |
| check_substantive_edit_approval_preflight(第 8 組) | 2,137 ms | 不過濾:任何指令都可能寫檔 |

歷史重播:transcript 裡 162,048 條不重複 Bash 指令,含 `git` 字樣(check_solo_workflow 會往下判)44,284 條,其中 10,590 條沒有任何以 git 開頭的子指令(多是路徑含 `.github`),加 `Bash(git *)` 後不會跑;transcript 裡回給模型「PreToolUse:Bash hook error」、內容指名這三支的只有 1 次(check_solo_workflow R1,`git checkout -b`,`if` 會跑;另兩支不過濾的依訊息關鍵字粗分約 213 次形狀、930 次寫檔核准)。歷史上一致,但上表的包裝寫法會讓擋下決定不一致,所以不加。

## 4. 量到、但不在本項範圍(另開待辦)

- stop_repository_text_checks.sh 每次 Stop 跑兩支掃整個 repo 的 node(audit-content-quality、extract-canonical-rules),重播 20.7 秒,是 Stop 最大的一塊。
- UserPromptSubmit 三支同一組依序(重播合計約 8.5 秒),可比照 3.1 拆並行組;先確認三支彼此沒有先後依賴。
- check_codex_brief_invariants.sh 在判斷指令裡有沒有 peer CLI 之前先跑一次 node(`provider-marker-regex.mjs`),每條 Bash 都付;調順序會改變「設定壞掉時 exit 70」的時機,要另外驗,本項不動。
- 本機沙箱的 `/usr/bin/mktemp -d`(不帶樣板)不看 TMPDIR、寫 `/var/folders/...` 被擋,run-all.sh 先驗就停。本次本機跑 hook 測試時在 PATH 前面放一支只把「不帶樣板」改成 `$TMPDIR/tmp.XXXXXXXXXX` 的 mktemp(其餘原樣交給 /usr/bin/mktemp),不進 repo;改到的兩支(test_stop_passive_logging 17/17、test_stop_self_audit_push_gate 16/16)照跑,全套由 CI 判。
