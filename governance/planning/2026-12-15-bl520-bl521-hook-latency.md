<!-- Authority/status: governance/planning/registry.json -->
# Stop 的內容檢查沒變就不跑、UserPromptSubmit 三支並行(BL-520 / BL-521,2026-12-15)

> 用途:BL-520、BL-521 的量測、判定與改動出處。量法照 `governance/planning/2026-12-14-bl498-hook-latency-measurement.md`:經真實入口(`scripts/run-provider-hook.mjs`,照 `.claude/settings.json` 的派工命令原樣,同一事件的各組並行)重播,前後各一棵樹,同一輪交錯跑、每輪輪換先後。
> 這次機器沒在跑別的發版(1 分鐘負載 1.2–3.1),所以絕對值比 BL-498 那份(負載 19–64)低很多;只比同一輪交錯跑的前後差。「前」= 930be02b 的獨立 clone,「後」= 本分支的獨立 clone(各自的 `.git`,重播寫的執行期狀態不碰真 repo)。原始 JSON 與重播腳本在交件報告列的暫存路徑,不進 repo。

## 1. BL-520:stop_repository_text_checks 兩支判定讀的東西沒變就不跑

### 1.1 兩支分開量(直接 `node`,無負載,n = 3)

| 腳本 | 工作樹(/private/tmp) | 主資料夾(Google Drive) |
|---|---|---|
| `scripts/gates/static/audit-content-quality.mjs --check` | 1,291–1,296 ms | 1,295–1,303 ms |
| `scripts/tools/extract-canonical-rules.mjs` | 58 ms | 58 ms |

時間幾乎全在 audit-content-quality(載入 typescript、掃全部 story 與 spec)。BL-498 量到的 20.7 秒是負載 19–64 下的同一支。

### 1.2 做法:`scripts/tools/skip-when-inputs-unchanged.mjs`

- **讀了哪些檔由程式自己推出,不手寫清單**:第一次照常跑判定,同一個程序裡攔下它對檔案系統的每一次讀(讀檔、列目錄、stat、exists、realpath、唯讀開檔、載入的模組)與讀了哪些環境變數,記下每個路徑的指紋。下一次先比:同一個 node 版本、同一個工作目錄與參數、讀過的環境變數值一樣、每個路徑指紋一樣 → 不跑、不出聲;任一不同 → 照常跑、重記。
- **指紋**:檔案 = 裝置 + inode + 大小 + mtime 奈秒 + ctime 奈秒;目錄 = 排序後的「名稱 + 種類」雜湊(新增、刪除、改名都會變);不存在 = `missing`。只比大小加秒級 mtime 會漏掉「同秒同長」的改寫(失敗記憶索引的 rsync 陷阱),所以用奈秒加 ctime。
- **量不到就不記**:判定寫檔、開子程序、開 worker、連網路、切目錄、讀 stdin、列舉環境變數、崩潰、找不到模組載入攔截點(node < 22.15)→ 這次不留紀錄,下次照跑。
- **紀錄放功能狀態**:`<git-dir>/governance-runtime/stop-repository-text-checks-inputs.json`(`_log-fire.sh` 的 `governance_prepare_enforcement_state_dir`,adapter 啟動、非唯讀才有);唯讀(CI replay、hooks:test)或拿不到狀態目錄 → 每次照跑,跟改前一樣。CI 的 `test:content-quality` 不經這支工具,仍是權威。
- 實跑:audit 讀了 804 個路徑(101 個目錄),extract 讀 10 個檔加 4 個環境變數(`GOVERNANCE_PROJECT_DIR`、`GOVERNANCE_CORPUS_ROOT`、`GOVERNANCE_PROVIDER_REGISTRY`、`GOVERNANCE_WATCH_REPORT_DEPENDENCIES`),都是程式自己推出的。
- 比對本身的成本:audit 沒變時 67 ms(工作樹)/ 70 ms(主資料夾,n = 3);extract 59–60 ms(本來就只要 58 ms,這支幾乎沒省)。hook 內解析狀態目錄(python3 + git)約 145 ms。

### 1.3 交錯量測(真實入口)

逐支重播 `stop_repository_text_checks.sh`(n = 10,負載 1.38–2.60):

| 變體 | p50 | p90 | mean |
|---|---|---|---|
| 前 | 1,495 | 1,501 | 1,497 |
| 後,讀的檔都沒變 | 436 | 438 | 436 |
| 後,每輪先改一支 story 的 mtime(沒變內容,指紋仍會變) | 1,717 | 1,801 | 1,732 |

整個 Stop 事件(兩組並行,n = 10,負載 2.28–2.59):

| 變體 | Stop 等待 p50 | p90 | 第 1 組(含本支)p50 | 第 2 組(passive)p50 |
|---|---|---|---|---|
| 前 | 2,314 | 2,325 | 2,314 | 818 |
| 後,沒變 | 1,252 | 1,258 | 1,252 | 815 |
| 後,改到被讀的檔 | 2,530 | 2,537 | 2,530 | 815 |

沒變時 Stop 等待少 1,062 ms(−46%);改到被讀的檔時多 216 ms(+9%,第一次記錄的攔截成本)。一個回合多半不改 story / spec,所以期望值是省。

### 1.4 兩面驗(真實判定、真實入口,本分支的獨立 clone)

| 步驟 | 等待 | 出聲 |
|---|---|---|
| 第一次跑(記錄) | 1,743 ms | 安靜 |
| 沒改 | 435 ms | 安靜 |
| 把 action-bar.stories.tsx 第 223 行的 `done('已複製分享連結', 'neutral')` 改回沒給變體(注入真違規) | 1,728 ms | **出聲**:`[P0] 複製到剪貼簿的 Toast 用了 success … action-bar.stories.tsx:223` |
| 沒再改 | 437 ms | 安靜(這次的結論是「有違規」,但同一份內容不重報;違規仍在檔裡,CI 的 test:content-quality 會擋) |
| 還原那一行 | 1,721 ms | 安靜(重跑後通過) |
| 改根目錄 README.md(判定不讀) | 434 ms | 安靜 |
| 新增一支 story 檔(目錄列表變了) | 1,727 ms | 出聲(新檔的範例名稱違規被抓到) |
| 移走那支新檔 | 1,723 ms | 安靜 |
| 改 AGENTS.md(只有 extract 讀) | 458 ms | 安靜(只有 extract 重跑) |

「沒再改」那一格是本設計的取捨:同一份內容的結論只在第一次說。代價是模型第二回合不會再被提醒一次;CI 照擋。

### 1.5 對照組(故意弄壞工具,看單元測試會不會紅;測完還原,雜湊比對一致)

`hooks/tests/test_stop_repository_text_checks.sh` 新增 12 格(全檔 20 格)用真的 node 與真的工具、fixture 版的兩支判定:

| 弄壞方式 | 結果 |
|---|---|
| 檔案指紋改成常數 | 2 格紅 |
| 指紋只用大小 + 秒級 mtime | 1 格紅(同秒同長改寫,`touch -r` 還原 mtime) |
| 指紋只用大小 + 奈秒 mtime(拿掉 ctime) | 1 格紅 |
| 目錄指紋忽略 | 2 格紅 |
| 不記環境變數 | 1 格紅 |
| 崩潰也記 | 1 格紅 |
| 拿掉模組載入攔截(單獨) | 綠:node 內部載入模組也走公開的 `fs.openSync`,照樣記到;不保證跨版本,所以攔截保留 |
| 開檔直接放行(單獨) | 綠 |
| 兩者同時拿掉 | 1 格紅(判定程式本身改了卻沒重跑) |
| 開檔一律當量不到 | 6 格紅 |

## 2. BL-521:UserPromptSubmit 三支拆成各自一組並行

### 2.1 先證明沒有先後依賴(誰寫、誰讀)

| hook | 寫 | 讀 |
|---|---|---|
| `inject_pending_self_audit.sh` | 只寫自己的游標 `last-inject-ts.txt`(第 175 行);遙測 `log_hook_fire`(第 27 行,選擇性開啟) | 自己的游標(第 35、48–52 行);`self-audit-warnings.jsonl`(第 36 行,寫者 `stop_self_audit.sh` 第 1691 行,Stop);`score-history.jsonl`(第 37 行,寫者 `stop_passive_logging.sh` 第 253 行,Stop);`audit-post-report-validator.jsonl`(第 38 行,寫者 `check_audit_post_report_validator.sh` 第 382 行,PostToolUse);transcript(第 64 行) |
| `check_propose_without_benchmark.sh` | 不寫檔;遙測 `log_hook_fire`(第 63 行) | stdin、transcript(第 159 行);`release-consent-language.mjs --question`(第 85 行;這支 CLI 的檔案系統呼叫只有第 58 行讀 `release-workflow.json`,第 48 行的 import 也只有 `readFileSync`) |
| `record_release_consent.sh` | 經 `release-orchestrator.mjs`(第 77、100、111 行)寫 `release-consent/` 下的 `current.json`(orchestrator 第 570 行)、`pending.json`(第 606 行)、刪 `pending.json`(第 572 行)、撤回刪收據(第 804 行起);不 source `_log-fire.sh`,沒有遙測 | stdin、`git branch`、`release-consent-language.mjs`(第 61 行) |

三支互不讀對方寫的東西:inject 讀的三份紀錄都是上一回合 Stop / PostToolUse 寫的;`release-consent/` 只有 record 自己碰。唯一共用的寫入是選擇性遙測 `hook-fires-per-hook.jsonl` 的追加,Stop 兩組(BL-498)與 PreToolUse 各組早就並行在寫,不是新的一類。

### 2.2 改動

- `registrations.json` 的 UserPromptSubmit 從 1 組改成 3 組(matcher 都是空字串、都同步)。順序是 inject → record → check_propose:**codex 不投影 `check_propose_without_benchmark`(它要穩定 transcript),必須排最後**。排在中間時 `npm run governance:generate` 紅 GOV-CONTRACT-001(`.codex/hooks.json`):`packages/governance/src/contract.mjs` 第 113–118 行把設定檔裡的位置當成登記表組號(第 183–191 行再拿它算 group id),codex 的設定檔第 2 個入口是登記表第 2 組、合約卻拿第 1 組比。排最後兩邊都對得上(本分支的 governance:generate / governance:check 都過)。
- 主資料夾被平台鎖住的舊 `.claude/settings.json`(UserPromptSubmit 1 組、沒帶 `--group-id`):入口用 BL-498 的聯集(`resolveLegacyProviderHookGroup`)依登記表順序把三組都跑,不用改入口。
- 守門:`hooks/tests/test_record_release_consent.sh` 第 17 格(本支自成一組、登記表與生成設定都不 async);`scripts/tests/lib/test-provider-hook-output-transport.mjs` 鎖住的舊設定 + 三組登記表 → 聯集、每支各一次;`packages/governance/test/plugin-hook-runtime.test.mjs` 同組隔離那 5 格的前提改由 fixture 自己把 UserPromptSubmit 併回一組。

### 2.3 交錯量測(真實入口,n = 10)

| 設定 | 前 p50 / mean | 後 p50 / mean | 差 |
|---|---|---|---|
| 新生成的設定(每組一個入口,並行) | 657 / 657 | 565 / 563 | −92 ms(−14%) |
| 主資料夾鎖住的舊設定(1 個入口) | 669 / 667 | 701 / 704 | **+32 ms(+5%)** |

負載 2.10–3.09。另一輪(負載 1.22–2.23)前 646、並行 553、鎖住 692,方向一樣。並行時各組 p50:inject 553、record 276、check_propose 291 ms —— 每組各自有一次入口啟動(約 250 ms),等待 = 最慢那組。

鎖住的舊設定反而慢 32 ms:同一個入口依序跑三組,每組多一次組層級的準備。這個差只在設定檔被鎖住、還沒更新的 session 存在;設定檔更新後(或 worktree、雲端、CI、consumer 的 session)就是並行那一列。無負載下省得不多;BL-498 在負載 19–64 下逐支量到 inject 3,380、check_propose 2,662、record 2,498 ms,三支依序時等待是三者相加、並行時是最慢那支,但負載下的並行結果這次沒有量。

### 2.4 鎖住的舊設定仍跑到三支、各一次

在本分支的獨立 clone 裡把主資料夾那份 `.claude/settings.json` 原樣放進去,三支 hook 開頭各加一行時間戳記,送「發版」:

```
inject_pending_self_audit.sh       start 180.541  end 180.884
record_release_consent.sh          start 180.895  end 181.305
check_propose_without_benchmark.sh start 181.317  end 181.393
```

三支各一次、依登記表順序。對照組:把聯集規則拿掉 → 0 支執行,入口照一般模式放行並告訴模型「設定檔 1 組、登記表 3 組,對不上」。

### 2.5 發版同意收據:並行後照樣寫進去、時機正確

同一個「發版」(工作分支上),兩種設定各跑一次,看收據的 `recordedAt` 與 hook 結束、入口回傳的先後:

| 設定 | 三支開始 | record 結束 | 收據 recordedAt | 入口回傳 |
|---|---|---|---|---|
| 鎖住的舊設定(依序) | 180.541 / 180.895 / 181.317 | 181.305 | 181.287 | 181.417 |
| 新設定(三組並行) | 三支都在 181.737 | 182.174 | 182.155 | 182.188 |

兩種都是收據先落地、hook 才結束、入口才回傳;harness 等所有同步組跑完才把訊息交給模型,所以這一回合的 `release:auto` 讀得到這次的「發版」。收據內容 schemaVersion 3、綁本分支。改成 async 才會打破這個順序 —— 第 17 格擋。

## 3. 量到、但不在本項範圍

- `packages/governance/src/contract.mjs` 把 provider 設定檔裡的位置當成登記表組號(2.2)。現在靠「codex 不投影的組排最後」避開;哪天中間有一組不投影,governance:generate 會紅。修它要動受保護 main 那份合約(governance-anchor 用 main 的版本驗候選樹),另開待辦評估。
- 鎖住的舊設定下 UserPromptSubmit 慢 32 ms(2.3):設定檔更新就消失,不另做。
- extract-canonical-rules 沒變時比對要 59–60 ms,跟直接跑的 58 ms 一樣,等於沒省;保留同一條路是為了兩支走同一套「沒變不跑」,不是為了省時間。
