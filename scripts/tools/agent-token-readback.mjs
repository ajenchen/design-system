#!/usr/bin/env node
// 代理花費讀回(BL-313;work-process.md「合回點」每個合回點記一次實測的寫入者)。
// @takes-over packages/design-system/ds-canonical/rules/work-process.md#合回點 「每個合回點記一次實測:花費、各包必修數、CI 第一次讀回結果(怎麼記、住哪、誰讀、何時停:`scripts/tools/agent-token-readback.mjs` 檔頭)。這是「迭代」要附的證據來源。」
// @implements packages/design-system/ds-canonical/rules/work-process.md#合回點 「每個合回點記一次實測:花費、各包必修數、CI 第一次讀回結果(怎麼記、住哪、誰讀、何時停:`scripts/tools/agent-token-readback.mjs` 檔頭)。」
// @implements packages/design-system/ds-canonical/rules/work-process.md#合回點 「每個合回點記一次實測:花費、各包必修數、CI 第一次讀回結果」
// @implements packages/design-system/ds-canonical/rules/work-process.md#說好的時間 「對使用者說了完成時間就當場記帳(`scripts/tools/agent-token-readback.mjs --promise`)」
// @implements packages/design-system/ds-canonical/rules/work-process.md#說好的時間 「`npm run release:status` 與合回點記帳時會提醒」
// 檢查的帳(BL-338):
// @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#檢查的帳 「由 `scripts/tools/agent-token-readback.mjs --record` 與 `scripts/lib/defense-health.mjs` 算,不由人填;讀不到 = 量不到,不當成 0」
//
// 讀什麼:本機的對話紀錄(主 session 的 `<session>.jsonl`、子代理的 `<session>/subagents/agent-*.jsonl`;
// 背景任務的 `tasks/*.output` 是指向同一份子代理紀錄的連結,直接給檔名也讀得到)。每一行是一筆 JSON;
// 助手回覆的 `message.usage` 帶 input / output / 快取讀取 / 快取寫入 token。同一則回覆會分成好幾行(每個內容區塊一行),
// 以 `message.id` 去重、取最後一行;**跨檔也去重**:fork 出來的子代理帶著父代理的歷史(同一批 id 出現在好幾份檔),
// 照「主 session → spawnDepth 小的 → 大的」的順序讀,先讀到的那份算,後面的檔跳過(inherited 記幾則被跳過)。
// 牆鐘 = 該份紀錄第一筆到最後一筆的 `timestamp`(含暫停);有跳過的檔只算它自己的回覆(抄來的歷史時間是父代理的)。
// 派工預算(BL-338 的 G-04,0.1.0-beta.168 起)= 各包草稿必填的 budget { agents, tokens, metric?, wallMinutes, governanceSharePercent, source? }
//(scripts/schemas/shared-drafts.schema.json;merge-point --check-draft / --apply 沒寫就紅),merge-point --apply 原樣寫進合回點帳本 alignments
// 這一版那一包的列;本檔 --record 帶 --version 時讀那一份(draftBudgetsOf)判超預算,記進 packages[].budget(from: 'draft')。
// 不再從派工 prompt 的「派工預算:代理 <N> 個、花費 <上限>、牆鐘 <分鐘>」那一行猜(寫法稍有不同就猜不到;規則正本 AGENTS.md「分診與預算」,
// 派工當下擋「派工預算」四項(代理數 / 花費 / 牆鐘 / 治理佔比)沒寫齊的是 packages/design-system/ds-canonical/hooks/check_audit_sample_escape.sh,BL-606 + BL-760)。沒有草稿預算 = 量不到,不當成沒超。
// 每包 perRole.<implement|review> 記花費(fresh / total)與模型(models;BL-279 的 G-14:實作 / 核對各是哪個模型)。
// 包名與角色的規則見 packageOf / roleOf(派工 prompt 開頭優先 → fork 跟父代理 → 子代理說明);認不出 = 「(沒有包名)」,
// 不猜;--record 遇到時間窗內認不出包的代理,要 --assign 指定(包名或 coordinator)才寫,否則不寫(讀不到 ≠ 0)。
// 技能:助手回覆那一行的 `attributionSkill`(Claude Code 的紀錄欄位)= 這則回覆是哪一支技能在跑;同一份紀錄裡連續同一個值的回覆
// 算一次執行,技能途中派出的子代理(同一個值、時間落在那次執行裡)併進那次執行。其他 provider 沒有這一欄 = 技能量不到。
//
// 預算的 tokens 預設對照「新處理的 token」= input + output + 快取寫入(不含快取讀取);草稿 budget.metric 寫 total
// 就改對照四項合計。派工規則沒寫是哪一種 token,這個預設是 AI 推導:快取讀取是同一段上下文每回合重讀,隨上下文長度 × 回合數長,
// 2026-12-07 實測本包開工 9 分鐘四項合計 5.78M、其中快取讀取 5.54M —— 拿它比 1.2M 的派工預算,預算在開工十分鐘內就失去
// 「做完這一包」的意義。四項與合計照樣各自列出、照樣記進合回點紀錄(趨勢看得到快取讀取的增長)。
// 草稿 budget 的形狀由 schema 判(tokens 要是正整數;寫成「1 包額度」這種不是 token 數的,交件就紅)。
//
// 擋下帳(BL-338 / 規劃 2.B 第 2 點、2.C「檢查的帳」;結束前檢查每次擋下在輸出帶 `[stop:<id>]`,id 登記在 failure-class-registry.json stopChecks,
// 寫標籤的是 hook 那一邊):Claude Code 把 Stop hook 擋下的輸出記成一則 user 訊息(isMeta,內容含「Stop hook feedback」),標籤就在裡面,
// 不必開遙測。一次擋下 = 那一則訊息;同一則裡有幾個標籤就記到幾支(各支都記這一輪的花費,各支的花費不可相加);沒有標籤 = untagged(量不到是哪一支)。
// 擋下之後到下一則 user 訊息(或下一次擋下)之間 AI 的回覆:有寫檔類工具呼叫 = amended(補了東西);有別的工具呼叫、沒寫檔 = acted;
// 只有文字 = rewordOnly(只改說法);沒有回覆 = noReply。M37 三問:要保證的是「擋下後交付物真的變好」,拿來判的是「下一輪有沒有工具呼叫」,
// 兩者會分開(AI 可以跑一個無關的寫入)—— 所以 rewordOnly 是誤擋的下限,不是誤擋率本身。花費 = 那一輪回覆的新處理 token。
// 寫入前 hook 擋下帳(BL-501,0.1.0-beta.168;不開遙測):Claude Code 把 PreToolUse hook 擋下記成 user 訊息裡 is_error 的 tool_result,
// 開頭「PreToolUse:<工具> hook error: [command hook N]: 」,後面是 hook 的 stderr(PRETOOL_BLOCK_RE)。是哪一支 = identifyPreToolHook
//(擋下文字寫了登記名 → 那一支;否則第一行原文出現在恰好一支已登記 hook 的原始碼 → 那一支;其餘 unidentified,不猜;2026-12-19 本機 881 份紀錄
// 1208 次擋下認得出 1178 次)。擋下後那一步(preToolOutcomeFor,與結束前檢查擋下帳同一套「下一輪做了什麼」判法):同工具同對象 = retried、
// 換工具做同一件事 = switched、做別的 = acted、只有文字 = rewordOnly、沒回覆 = noReply;花費 = 擋下後到第一個工具呼叫為止的回覆。
// 記進帳本 packages[].preToolStops 與 coordinator.preToolStops = { <hook 名>: { blocks, retried, switched, acted, rewordOnly, noReply, fresh } }
//(preToolStopsProblems 驗;舊筆沒有 = 量不到)。讀者 = scripts/lib/defense-health.mjs preToolStopReading(去重後每支擋下後做了什麼、該不該擋,名單交 /knowledge-prune D2)。
// 該不該擋(BL-894;judgePreToolBlock):只看交付物與工具紀錄,不看回覆字句。每支另記 warranted(之後成功送出的同一件事,檔案內容改了)、
// unwarranted(中間沒做別的,原樣再送就進去:含只加豁免記號 —— 誤擋或繞過分不出);blocks 減這兩個 = 量不到。
// 沒啟動幾次(preToolNotRun;每包與協調者各一格):這份紀錄裡有登記會擋的寫入前 hook 對得上、卻沒有跑到的工具呼叫 ——
// 工作階段沒載入本 repo 的 hook = 全部;有載入 = Claude Code 記了 PreToolUse hook_non_blocking_error(任何一支寫入前 hook 自己跑壞,含只提醒的)的工具呼叫數,是下限
//(hook 靜靜退出 0 不留紀錄)。載入與否判不出 = null(量不到)。
// M37:要保證的是「擋下後交付物真的變好」,retried 只知道「改了輸入再試」、改的是實質還是說法量不到 —— 是下限,不是誤擋率本身。
// BL-595:M13(該不該問)擋下後記「補了東西」要看交付物 —— 回覆寫出的出處檔在擋下後真的被讀 / 搜 / 改過(checkedCitedFiles),只補一行出處 = 只改說法。
// 每包的 BL 編號 = 派工 prompt 裡 `backlog.mjs --brief BL-… ` 列的編號(派工單的規格基準,BRIEF-COMMON);沒有那一行才取 prompt 開頭的 BL 編號;
// fork 跟父代理。每包的模型 = 那包代理回覆的 message.model(去重排序)。治理佔比與核對模型比對由 lib/defense-health.mjs 讀。
//
// 只讀本機、不上傳、不在 CI 跑(CI 沒有對話紀錄)。這是 provider 本機量具:目前讀的是 Claude Code 的紀錄格式;
// 其他 provider 要接,寫一支把它的紀錄轉成同樣的 { id, at, usage } 的讀法(parseTranscriptLine),其餘彙總、預算比對、
// 合回點紀錄都共用。讀不到某一份紀錄 = 那一包量不到,不當成 0(M37 第八種形狀)。
//
// context 成本(BL-500;定義見 summarizeContextCost):同一批紀錄另算固定載入 token、超過 30 萬的 context 佔比、子代理佔比、
// hook 注入字元、hook 延遲 p50 / p90,印在表尾、--record 記進這一筆的 contextCost;讀者 = lib/defense-health.mjs contextCostTrend
//(release:status 防線健康,只印不擋)與 /governance-health 月度(比上一版、候選交 /knowledge-prune)。
//
// 用法:
//   node scripts/tools/agent-token-readback.mjs --session=<主 session .jsonl> [--since=<ISO>] [--until=<ISO>] [--json]
//   node scripts/tools/agent-token-readback.mjs --transcript=<檔> [--transcript=<檔> …] [--json]
//   合回點記一筆(寫 governance/merge-points/ledger.json;協調者合回步驟補必修數與 CI 第一次讀回):
//   node scripts/tools/agent-token-readback.mjs --session=<…> --record=<合回點代號> --version=<版號> \
//     --packages=<包,包> --required-fixes=<包:數,包:數> --ci-run=<run id> --ci-first=<success|failure|…> [--ci-rounds=<算不出來時的退路:到綠的 CI 輪數>]
//     [--head=<這個合回點推到 PR、CI 讀回的 commit;省略 = HEAD>] [--assign=<代理 id 前綴>:<包名|coordinator>,…] [--since=<ISO>]
//     [--receipts=<本機檢查收據或草稿 JSON,一張或幾張逗號分隔(ci-steps-for-changes --run --receipt 寫的;讀收據的 stepSeconds)>]
//     [--receipt=<一張收據;等於只給一張的 --receipts,兩個擇一>]
//   CI 成本(0.1.0-beta.167 S5;readMergePointCiCost):--ci-run 那一輪每個 job 的機器分鐘(合回後)、上一個合回點記的那一輪(合回前;
//   這一版第一個合回點 = main 最近綠的幾輪中位數)、兩者每個 job 的差,與 lib/defense-health.mjs readCiCost 同一支 ciJobCost 算;
//   合回後那一輪另記第幾次跑(attempt;只重跑紅的那一次 ≥ 2)。自動取本工作樹 --apply 與合回點收據的計時，另可用 --receipts 補上 ciCost.local(帳本裡本機秒數只住這裡):
//   seconds = 各步驟鍵的秒數(每張收據一個樣本,check-placement localSamples)、vsCi = 本機與 CI 同一步的秒數(localVsCiSteps;
//   幾張收據時每一步取各張的中位數)。唯讀 GET(release-orchestrator.mjs curlGitHubParallel);讀不到的那一段記進
//   ciCost.unmeasured、照樣寫這一筆(量不到 ≠ 0、也不擋記帳)。讀者:classifyMergePoints 趨勢印「CI 機器分鐘」,各包規劃讀 ledger 原值;
//   本機 / GitHub 分工(判準與門檻住 scripts/lib/check-placement.mjs)讀同一欄的兩半:ci-steps-for-changes --run --package 判分工,
//   lib/defense-health.mjs 每個合回點重算一次,換邊的列成 defense-health/check-placement/<合回點代號>(沒有未結待辦點名 → release:auto 停);
//   有 CI 讀數、但帳本裡一筆 ciCost.local 都沒有(未取得可用收據)→ 只看秒數的步驟留本機、列 defense-health/check-placement/unmeasured,
//   任一個合回點帶一張有 stepSeconds 的收據就補上(本機樣本每一步各取最近幾個有它的合回點,只記 CI 的合回點不擠掉它);
//   補上的那一點是初次量測(判不了 → 判得了),讀數照印、不列 defense-health/check-placement/<合回點代號>。
//     [--ci-head=<--ci-run 那一輪跑的 commit;省略 = head>]
//     [--required-fixes-unmeasured=<包,包>:<理由>(可重複)] [--no-transcript=<理由>(不給 --session;兩個擇一)]
//   量不到也要記、不准猜(BL-773,0.1.0-beta.168):
//   - 查不到可核實的必修數 → --required-fixes-unmeasured=<包,包>:<理由>:那一包 requiredFixes: null、requiredFixesUnmeasured: <理由>
//     (讀者記量不到,不當成 0;沒寫理由、或同一包又給了 --required-fixes → 不寫)。
//   - 對話紀錄不在這台電腦(別台 / 別的 provider / 別人的 session)→ --no-transcript=<理由>:coordinator 記 null、每一包花費記量不到、
//     理由寫進那一筆的 unmeasured.transcript。不拿手邊別的 session 代替(--session / --transcript 跟它一起給 → 不寫)。
//   - 之後拿回來了 → node scripts/tools/agent-token-readback.mjs --fill=<合回點代號> [--session=<那個主 session .jsonl> [--since] [--until] [--assign=…]]
//     [--required-fixes=<包:數,包:數>] [--returns=<包:數,包:數>] [--ledger=<檔>] [--dry-run]:只補那一筆記成量不到的格(fillMergeEntry),已量到的不覆寫(要改就紅);
//     代號、head、covers、CI 都不動。補花費要整筆重讀(協調者與各包同一份 session),補必修數可以一包一包補。
//   --ci-head(BL-578,0.1.0-beta.167):CI 讀回的那一輪跑在 PR head、而合回點的 head(合回 merge commit 之後)的 tree 與它**逐字相同**
//   (兩個 40 碼 tree 相等 = 逐位元同一份內容)時,記 PR head 那一輪即可,不必為了記帳把 merge commit 再推一次、再等一輪 CI
//   (0.1.0-beta.166 hotfix 單包實測:多推一輪只為了拿一個輪號)。tree 不同 / 讀不到 → 不寫(ciHeadVerdict)。
//   首輪紅的步驟(0.1.0-beta.168 mpstatic;讀者 scripts/lib/check-placement.mjs mergePointBudget 算合回點預算 B):--record 帶 --ci-run 時
//   多記 ci.firstFailures,形狀(唯一住處,firstFailuresProblems 驗):
//     { state: 'measured', attempt: 1, steps: [{ job: <ci.yml job 鍵;那一版 ci.yml 對不回 = null>, jobName: <GitHub 的 job 名>, step: <步驟名;
//       job 紅在步驟以外(逾時 / 環境準備)= null> }] }  —— 那一輪第 1 次跑(attempt 1)conclusion = failure 的 job 與它 conclusion = failure 的步驟;
//       首輪綠 = steps 空陣列;
//     { state: 'unmeasured', reason }  —— 讀不到(run 過期 / 權限 / 還沒跑完 / job 清單不完整),或跟記的首輪結論(ci.firstReadback / --ci-first)
//       對不上(記 failure 而第 1 次跑沒有紅的 job = 記的 runId 不是首輪那一輪,實測 168-mp44),不當成綠也不當成紅。
//   讀法(readFirstFailures):GitHub jobs API repos/<repo>/actions/runs/<runId>/attempts/1/jobs(結論與 steps[].conclusion;不讀 log)。
//   取第 1 次跑而不是 jobs?filter=latest:只重跑紅的那一次(attempt ≥ 2)會蓋掉首輪的結論(M37:要的是「首輪」,不是「最後一次」)。
//   歷史筆一次性回填(同一支 readFirstFailures;可重跑、skip-identical:已量到的不重讀,讀出來跟帳本一樣的不寫):
//   node scripts/tools/agent-token-readback.mjs --backfill-first-failures [--version=<版號>] [--ledger=<檔>] [--dry-run]
//   一個合回點 = 協調者「合回 → 推送 → 讀回 CI」一次,記一筆(可合回好幾包;CI 紅修正再推仍是同一筆,輪數自己算,見下)。
//   CI 到綠的輪數(G-22,0.1.0-beta.168 起;roundRangeOf / countCiRounds / readCiRounds):帶 --ci-run 時,範圍 = head(與 --ci-head)加上
//   head 之後第一父鏈上、下一個合回之前的修正 commit;每個 commit 在 ci.yml 跑的每一輪(同一種觸發、不算取消 / 略過,重跑的每一次 attempt 各算一輪)
//   依時間數到第一個 success。記成 ci.roundsRead = { state, rounds, green, runs[{ id, sha, attempts, conclusion }], reason?, shas, closed },
//   measured 時 ci.rounds = 它的 rounds(讀者 lib/defense-health.mjs 照舊讀 ci.rounds)。還沒綠、後面還可能再推 = pending(ci.rounds null),
//   下一次 --record 或 node scripts/tools/agent-token-readback.mjs --fill-rounds [--ledger=<檔>] [--dry-run] 重讀(碰 pending 與沒讀到輪數的筆;
//   沒有 roundsRead 的舊筆由下面的 --backfill-rounds 補)。範圍收了、只有被取消的那幾輪 = cancelled(不算紅、不算量到)。讀不到 = unmeasured(不當成 1 輪);只有這時才用 --ci-rounds 手填的數。
//   舊筆一次性回填(記帳當時還沒有 roundsRead、也沒手填輪數的;可重跑、skip-identical:讀到過的與手填的不碰,讀出來一樣的不寫):
//   node scripts/tools/agent-token-readback.mjs --backfill-rounds [--version=<版號>] [--ledger=<檔>] [--dry-run]
//   輪數的性質不變(同一支 readCiRounds / countCiRounds),只多一種範圍來源:head 已不在現在這條分支的歷史裡(那一版已合併發布、或歷史改寫過)時,
//   從 runId 找到那一輪所屬的 PR,用那個 PR 最後的 commit 當分支尾端(pastRoundRange;PR 關了 = 範圍收了)。
//   不猜、寫理由(state unmeasured)的四種:runId 不是 ci.yml 的輪(記成 job 編號的先用 jobs API 換回它所屬的那一輪,換不到才算讀不到)/
//   找不到所屬 PR 或那個 PR 的 commit 不在這台 / 那一輪跑的 commit 不在這個合回點的範圍 / 同一輪也被別的合回點算進去(dropSharedRuns)。
//   夾在兩個合回點之間、自己又帶進新合回的推送不算進前一筆(roundRangeOf 遇到下一個合回就收)。
//   首輪記 failure、記的那一輪卻是綠的 → 記的 runId 不是首輪,輪數會少算,也記量不到。
//   rounds 從這一筆的 head(或記的那一輪)開始數;同一批合回在那之前就推過、讀回過的輪另記 roundsRead.earlier = [{ id, sha, attempts, conclusion }]
//   (earlierRounds:同分支同觸發、跑的 commit 已帶著這一筆 covers 裡的合回;取消的不算)。讀者兩個數都印:這批合回總共讀回 = earlier + rounds。
//   沒有這一欄 = 那時沒讀(--backfill-rounds 會補,已讀到的 rounds 不動)。
//   退回重做幾次(G-22,0.1.0-beta.168 起;packageReturnsOf):規格核對判必修 > 0、退回實作者重做、再交一次 = 1 次(協調者自己改掉的不算)。
//   來源 = 交件草稿的 returns(scripts/schemas/shared-drafts.schema.json;merge-point --apply 原樣存進 alignments 那一包的列)或
//   --returns=<包:數,包:數>(蓋過草稿)。--record 寫進 packages[].returns;沒有來源 → returns: null 與 returnsUnmeasured: <理由>(不當成 0;
//   草稿寫 0 而核對有必修 = 草稿是退回前寫的,也記量不到)。事後查到 → --fill=<合回點代號> --returns=<包:數>。這一欄之前的筆沒有它 = 量不到。
//   說好的時間(G-09,0.1.0-beta.168 起):帳本 promises,形狀(唯一住處,promisesProblems 驗)
//     [{ version, id: <代號>, what: <說的是哪件事,人話一句>, due: { from, to }(對使用者說好的時間區間,UTC ISO), saidAt: <什麼時候說的>,
//        doneAt: <真的做完的時間;還沒 = null>, reason?: <改期原因> }]
//   說好一次記一筆:node scripts/tools/agent-token-readback.mjs --promise=<代號> --version=<版號> --what=<一句> --due=<起>/<迄> --said-at=<ISO> [--dry-run]
//   改期 = 同一個代號再記一筆、多帶 --reason=<為什麼改>(舊的那筆不動;沒寫原因不寫)。做完 = --promise=<代號> --version=<版號> --done-at=<ISO>
//   (寫在最後那一筆;已經有的不覆寫)。讀者 lib/defense-health.mjs promiseReadings:release:status「這一版走到哪」印說好 / 趕上 / 晚了 / 還沒到;
//   快到了、或過了而帳本沒記做完也沒記改期 → 那裡與 --record 記帳後各印一行 🔔,寫該做什麼(formatPromiseNotice;規則 = work-process.md「說好的時間」)。
//   一筆帶 head 與 covers(上一筆之後到 head 為止這條分支上合回別的分支的 merge commit,從 git 算,lib/defense-health.mjs
//   mergePointCovers);covers 是空的 = 這個 head 沒有帶進新的合回、不是新的合回點,不寫。M37 三問見 lib/defense-health.mjs 檔頭。
//   不經 merge commit 的合回(G-31,0.1.0-beta.168 起):直接帶入、套補丁、cherry-pick 的合回 commit 訊息寫獨立一行
//   `Merge-Package: <包名>`(packageTrailersOf;一個 commit 合回幾包寫幾行),--record 把第一父鏈上帶這一行的非 merge commit
//   也算進 covers(packageTrailerCommits → mergePointCoverage),並另記 coversByTrailer = [{ sha, packages }](讀者據此分得出哪幾個
//   不是 merge commit、合回的是哪幾包;尾行點名的包不在 --packages → 不寫)。讀者那一半(lib/defense-health.mjs classifyMergePoints
//   與寫入者共用 branchMergeCommits / packageTrailerCommits,帶尾行的 commit 也要被涵蓋)。
//   別台機器做的包(G-04 / G-14 / G-31):交件前在那一台跑 node scripts/tools/agent-token-readback.mjs --usage-for=<草稿.json> [--since=<ISO>] [--until=<ISO>] [--agents=<代理識別>[,<代理識別>]] [--dry-run]
//   —— 自動找這個工作階段的對話紀錄,把花費、牆鐘、實作與核對各幾支寫進草稿 usage(讀不到寫 { unmeasured: 理由 });merge-point --apply 存進
//   alignments 那一包的列,--record 在這台沒有那一包的對話紀錄時用它(兩邊都沒有 → usageUnmeasured 寫理由)。
//   這一包是某幾支子代理做的(協調者同時還在做別的事)→ 加 --agents=<代理識別>:只算它們與它們再派出去的,主 session 與別包的代理不算。
//   核對者在別的工作階段(G-14):交報告前在核對那一台對報告檔跑同一支 --usage-for=<報告.md> --since=<開工> --until=<交件>,在報告留一行
//   REVIEW_USAGE_MARK 註解(重跑就換掉那一行)。merge-point --apply 讀進同一列的 review.usage;--record 併進那一包的 roles / perRole.review /
//   tokens(addReviewUsage)。報告沒帶 → 那一包寫 reviewUnmeasured 理由,roles.review 與 perRole.review 是 null,不記 0。
//   同一個工作階段連做好幾包:給了時間窗的,識別後面帶那一段(windowedId),讀者照那一段比:不重疊各算各的、包住就取代、只重疊一部分記量不到。
//   預算先記帳、後進草稿的包:下一次 --record 自動補,或 --fill-budgets --version=<版號> [--dry-run](fillDraftBudgets)。
//   花費先記帳、後進草稿的包(BL-338):下一次 --record 自動補,或 --fill-usage --version=<版號> [--session=<主 session>] [--dry-run](fillDraftUsage;
//   帶 --session 另把那個 session 記的、只有分類量不到的包重讀補分類,token 逐字相同才補 —— fillSplits)。
//   事後補不回的花費 → --usage-unmeasured=<合回點>/<包>,…:<理由>(可重複)[--dry-run]:只寫那幾包的 usageUnmeasured,不碰數字;實作量到的不收。
//   技能一次執行的花費:node scripts/tools/agent-token-readback.mjs --session=<…> --skills
//   工作階段識別(BL-706):--record 把讀的主 session 的 id(檔名去掉 .jsonl,不記路徑)寫進 coordinator.session;讀者
//   lib/defense-health.mjs countLedgerReadings 靠它判「同一份紀錄記了好幾筆」(累計讀數只算最後一筆、各工作階段相加),花費與擋下數同一支判斷。
//   選記識別而不是改成只記增量(since 接上一筆):同一份紀錄的累計讀數後一筆包住前一筆,讀者自己就能去重,窗怎麼切都不會漏;
//   只記增量要寫入者先知道上一筆是不是同一份紀錄(還是要識別),而且窗沒接好就漏算或重算、事後查不出。
//   給了 --since、但它之前一則回覆都沒有 → since 記成空(wholeSince;BL-338):帳本裡帶 since 的第一筆 = 開頭有一段沒讀到,讀者整版判量不到。
//   舊紀錄補識別(不得手打):node scripts/tools/agent-token-readback.mjs --fill-sessions --sessions-dir=<對話紀錄資料夾>[,<資料夾>…] [--version=<版號>] [--dry-run]
//   —— 帳本裡協調者有讀數、沒有 session 的每一筆,用 --record 同一支累加器在每一份主 session 紀錄重算(窗 = 那一筆的 since 到 until,
//   沒有 until = 記帳時間 at),四項 token 逐字相等的恰好一份才補;沒有或不只一份 → 不補、印出來(讀者記量不到,不當成 0)。
// 誰讀合回點紀錄(work-process.md「合回點」指到這裡;規則正本仍是那一句「每個合回點記一次實測」):scripts/lib/defense-health.mjs
// classifyMergePoints,`npm run release:status` 防線健康印趨勢(一筆一點)。下列各算一項發現,沒有未結待辦的 evidence 有一條整條等於
// 它的鍵 → release:auto 合併前停:
//   - 有合回 merge commit 不在任何一筆的 covers 裡 / 分支上有合回而這一版沒有任何一筆 / 讀不到 ledger 或分支 → defense-health/unmeasured/merge-points/<讀數>
//    (讀數 = 最新一個沒被涵蓋的 merge commit 前 12 碼 / version-<版號> / 讀不到時帶 HEAD;點名之後又缺,讀數變了、再停);
//   - 最新一筆有包超預算 → defense-health/merge-point/over-budget;最新一筆有包量不到 → defense-health/unmeasured/merge-point;
//   - 必修數連續上升 → defense-health/merge-point/required-fixes-rising;CI 第一次讀回連續沒綠 → defense-health/merge-point/ci-first-red。
// 合回當下的讀者(2026-12-20,BL-773):scripts/gates/static/merge-point.mjs --apply(與 --apply --dry-run)在寫任何檔前呼叫
//   lib/defense-health.mjs pushedMergePointGap(= 同一支 classifyMergePoints,範圍只取這條分支上一次推送的 commit;這一輪新合、還沒推的不算)
//   → 上一個合回點沒記就紅、一個檔都不寫,印該跑的 --record … --head=<上一次推送的 commit>;讀不到 git 或帳本 = 量不到(exit 2)。
//   為什麼要在合回當下、不能只靠 release:status:--record 把 head 之前所有沒涵蓋的 merge commit 收進同一筆(mergePointCovers),
//   漏記一次就跟下一個合回點併成一筆,事後讀者看不出漏過;只有下一個合回點開始前看得到。

import { spawnSync } from 'node:child_process'
import { createReadStream, existsSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { MERGE_PACKAGE_TRAILER, implementUnread, formatPromiseNotice, promiseReadings, REPO_HOOK_ENTRY, idWindow, spansApart, spansOf, currentSessionFile, sessionStartFolder, startLoadsHooks, packageTrailersOf, branchIntegrations, hookLoadState, ciCostDelta, ciCostSnapshot, compactCiCost, jobListProblem, localVsCiSteps, mergePointCovers, readCiCost, readCiDocsAtSha, readJobPages, readRunJobCost } from '../lib/defense-health.mjs'
import { ciJobKeys } from '../lib/defense-overlap.mjs'
import { isNarrowStep, localSamples, localSecondsProblems, measuredReceiptStep, placementMedian, readReceiptTiming, receiptSeconds } from '../lib/check-placement.mjs'
import { registeredHookNames } from '../lib/hook-fire-observability.mjs'
import { detectConsentRequest } from './release-self-audit.mjs'
import { draftProblems, readAskRouteSsot } from '../../packages/design-system/ds-canonical/hooks/lib/ask-route.mjs'
import { bashWritesOutsideScratch } from '../lib/bash-writes.mjs'
import { maskComments } from '../lib/source-comments.mjs'
import { promptRecordOrigin } from '../../packages/design-system/ds-canonical/hooks/lib/approval-evidence.mjs'

export const LEDGER_PATH = 'governance/merge-points/ledger.json'
export const TOKEN_FIELDS = ['input', 'output', 'cacheRead', 'cacheWrite']
/** 寫檔的工具(Claude Code 的名稱)。只用 Bash 改檔的看不到檔名 → bashWritesFiles 認得出有寫,分類記量不到、不當成只讀。 */
const WRITE_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])
const CI_CONCLUSIONS = new Set(['success', 'failure', 'cancelled', 'timed_out', 'action_required', 'startup_failure', 'neutral', 'skipped'])
/** 結束前檢查的標籤(規劃 2.B 第 1 點);id 由 hook 那一邊定、登記在 failure-class-registry.json stopChecks。 */
export const STOP_TAG_RE = /\[stop:([A-Za-z0-9][\w.-]*)\]/g
/** Claude Code 記 Stop hook 擋下的那一則訊息裡的字樣(SubagentStop 也含這一段)。 */
export const STOP_FEEDBACK_MARK = 'Stop hook feedback'
/** 擋下沒有標籤時記在這個 id 底下(量不到是哪一支)。 */
export const UNTAGGED_STOP = 'untagged'
/** 工作階段識別的寫法(BL-706):主 session 檔名去掉 .jsonl;不含 / —— 帳本不記路徑。 */
export const SESSION_ID_RE = /^[0-9A-Za-z][\w.-]*$/
/** --session=<檔> → 工作階段識別(純函式;讀不到 = null)。 */
export function sessionIdOf(sessionFile) {
  if (typeof sessionFile !== 'string' || !sessionFile) return null
  const id = basename(sessionFile).replace(/\.jsonl$/, '')
  return SESSION_ID_RE.test(id) ? id : null
}
export const STOP_OUTCOMES = ['amended', 'acted', 'rewordOnly', 'noReply']

/**
 * BL-539(2026-12-15,修量具):有些結束前檢查擋的就是「回覆裡的請求本身」(M12:沒有零未解的自我稽核紀錄就請 user 說「發版」),
 * 正確修法之一是撤回那句請求 —— 只有文字、沒有工具呼叫,舊判法一律記成「只改說法」,M12 因此連兩版「零真擋」。
 * 判法:這一支擋下前那一段(本回合、自上一則 user 訊息或上一次 M12 擋下之後;別支擋下不重算)確實在請,而擋下後的回覆有文字、已經不再請
 * → 記成「補了東西」(交付物有改:請求撤回了);擋下後換句話仍在請 → 照舊「只改說法」;
 * 擋下前本來就沒在請(誤擋)→ 一律「只改說法」,擋下後就算另有工具呼叫也不算真擋。
 * 已知下限:擋下前那一段若落在時間窗(since)之外而讀不到,會被當成沒在請(誤擋)—— 只會少算真擋,不會多算。
 * 「在不在請」用 M12 自己的同一支判斷式(release-self-audit.mjs detectConsentRequest,含 BL-539 A 的收窄),不另寫平行比對(M37)。
 * 規則表:id → (say, currentUser) => 還在請嗎。say = { text, delivered, options }(回覆可見文字、推播 / 提問題目、提問選項)。
 * M13(該不該問;規格核對 2026-12-16 必修 2,同一套判法):擋的是「請 user 決定 / 看的句子沒寫合法 scope id 與出處」本身;
 * 擋下後照規定補上 scope id 與出處、或把問句改成已做的決定(只有文字)= 補了東西,換句話仍沒寫 = 只改說法。
 * 「還在請」= Mechanism 13 自己的判斷式(hooks/lib/ask-route.mjs draftProblems 有問題),不另寫平行比對;
 * 它只看「這一則回覆」(stop_self_audit.sh REPLY_START_LINE:上一則 user 訊息或上一次任何一支擋下之後)、只看回覆文字、
 * 不看推播 / 提問 —— 所以規則帶 scope 'reply',擋下前那一段取 preReply(任何擋下都重算),不取 M12 的整回合 preBlock。
 * 已知上限:擋下前那句若是 Mechanism 13 自己判錯(例 2026-12-14T16:05 回覆原樣貼了另一支 hook 的擋下說明,命中說明裡的
 * 「要 user 決定」),量具跟著判成在請,之後的更正記成補了東西 —— 只會多算真擋;逐句核對記在 BL-338 evidence。
 */
let askRouteSsot = null
const askRouteSsotOnce = () => (askRouteSsot ??= readAskRouteSsot(resolve(dirname(fileURLToPath(import.meta.url)), '../..')))
const askRouteStillAsking = Object.assign(
  (say, currentUser) => draftProblems(say.text, askRouteSsotOnce(), { userText: currentUser }).length > 0,
  { scope: 'reply', deliverable: (followUp, calls) => checkedCitedFiles(followUp.text, calls) },
)
/**
 * BL-595(0.1.0-beta.168):M13 擋下之後「補了東西」要看交付物,不只看回覆文字。M13 要的是「問之前先查過」(scope 的出處、產品題的
 *「DS 查過:<spec>:<行>」),回覆補一行出處、沒有真的去讀那個檔 = 只多出回覆文字(168 協調者 M13 擋 11 次、舊判法記補了東西 9 次)。
 * 判法(純函式):擋下後那一則回覆寫出的出處檔(<檔>:<行>、AGENTS.md#…、approval-evidence.mjs、release-workflow.json;citedFilesOf)
 * 每一個都在擋下後到這一則回覆之間被讀 / 搜 / 改過(工具呼叫的對象提到那個檔名;Read 的路徑、Grep / Glob 的路徑、Bash 指令全文、寫檔的路徑)
 * → 查過。回覆沒寫任何出處、而且不再請 user(把問句撤回、改成照既有定案做)= 毛病本身(那句請求)拿掉了,同 M12 撤回(BL-539),
 * 記補了東西;M37 三問:要保證的是「擋下的那個缺陷不在了」,撤回時缺陷就是回覆裡那句請求,讀回覆文字就是讀交付物。
 * 上限:提到檔名 ≠ 讀到那一行(讀了檔不代表看了那一行),只會多算查過;下限:出處在上一輪已讀過、這一輪沒再讀 → 記成沒查(只會少算)。
 * 回測(0.1.0-beta.168 協調者 session 52112fe1,M13 擋 19 次):舊判法補了東西 9 次,9 次都是只補一行出處、擋下後沒有讀那個檔的工具呼叫。
 */
// 出處的寫法跟 M13 自己認的一樣寬(M34):hooks/lib/ask-route.mjs 的 SSOT_REF_RE(AGENTS.md#…、approval-evidence.mjs、release-workflow.json)、
// AGENTS.md:<行>、SPEC_REF_RE(「<spec>:<行>」「<spec>:L<行>」「<spec> L<行>」,冒號前可以有空白:「<spec> :<行>」);少認一種 = 那種出處不必查就記成撤回、補了東西(只會多算)。
const CITED_FILE_RE = /([\w./@-]*[\w-]+\.(?:spec\.md|md|mjs|cjs|js|ts|tsx|json|sh|css|ya?ml))(?:\s*[:：]\s*L?\d+|\s+L\d+|#[\w-]+)/g
const SSOT_FILE_RE = /(approval-evidence\.mjs|release-workflow\.json)/g
export function citedFilesOf(text) {
  const names = new Set()
  for (const match of String(text ?? '').matchAll(CITED_FILE_RE)) names.add(basename(match[1]))
  for (const match of String(text ?? '').matchAll(SSOT_FILE_RE)) names.add(match[1])
  return [...names].sort()
}
export function checkedCitedFiles(text, calls = []) {
  const targets = calls.map((call) => String(call?.target ?? '')).filter(Boolean)
  return citedFilesOf(text).every((name) => targets.some((target) => target.includes(name)))
}
/**
 * M16 / M17(0.1.0-beta.168 規格核對必修,同一套判法):擋的是「擋下或推播之後又重送 / 重講」本身,正確處理就是只改字
 *(只送改過的那幾句,或什麼都不寫)—— 舊判法把每一次照規定做都記成「只改說法」,rule-placement.md「檢查的帳」滿 10 次過半就會誤點名。
 * 判法:擋下後那一則**不再命中同一支** = 補了東西;仍命中(又重送 / 又講一整段)= 只改說法。「命中」直接跑 stop_self_audit.sh 裡
 * 那一支的同一段 jq(執行時從 hook 原文取出,常數也從 hook 讀;不另寫平行判定,M37),輸入是照 hook 讀的紀錄形狀拼的三行:
 * 擋下前那一段(M16 取 preTurn = 自上一則 user 訊息起的整回合,任何擋下都不重算,與 hook 從 LAST_USER_LINE 起算相同;M17 取這一則 preReply)/
 * 帶 [stop:<id>] 的擋下回饋 / 擋下後那一則。
 * 擋下前那一段不重判:擋下就是 hook 判過命中(同一段 jq 再跑一次必然命中);所以這兩支量不到「hook 自己判錯」的誤擋 —— 只會多算真擋。
 * 已知下限:拼的紀錄只帶文字、不帶推播內容與工具呼叫,也沒有本回合更早那幾次擋下回饋的分界 —— 比對的範圍只會較小,
 * 擋下後仍重送卻記成補了東西的機會只多不少(只會多算真擋)。M16 / M17 擋下不清 M12 的整回合文字(只有 M12 自己擋下才重算)。
 */
const STOP_HOOK_PATH = resolve(dirname(fileURLToPath(import.meta.url)), '../../packages/design-system/ds-canonical/hooks/stop_self_audit.sh')
const RESEND_JQ = Object.freeze({
  M16: { start: `--argjson minchars "$RESEND_MIN_CHARS" --argjson mindup "$RESEND_MIN_DUP_LINES" '`, consts: { minchars: 'RESEND_MIN_CHARS', mindup: 'RESEND_MIN_DUP_LINES' } },
  M17: { start: `--argjson minblocked "$REDO_MIN_BLOCKED" --argjson ratio "$REDO_RATIO" '`,
    consts: { pushmax: 'REDO_PUSH_MAX_CHARS', minlines: 'REDO_MIN_LINES', maxchars: 'REDO_MAX_CHARS', minblocked: 'REDO_MIN_BLOCKED', ratio: 'REDO_RATIO' } },
})
/** hook 原文 → 那一支的 jq 程式與參數(純函式;取不到 = 丟錯,量不到不是沒命中)。 */
export function resendJqProgram(id, hookText) {
  const spec = RESEND_JQ[id]
  if (!spec) throw new Error(`沒有 ${id} 的 jq 取法`)
  const from = hookText.indexOf(spec.start)
  const to = from < 0 ? -1 : hookText.indexOf(`' 2>/dev/null)`, from + spec.start.length)
  if (from < 0 || to < 0) throw new Error(`stop_self_audit.sh 裡找不到 ${id} 那一段 jq(標記「${spec.start.trim()}」)`)
  const args = []
  for (const [name, constant] of Object.entries(spec.consts)) {
    const value = new RegExp(`^${constant}=(\\d+)$`, 'm').exec(hookText)
    if (!value) throw new Error(`stop_self_audit.sh 裡找不到常數 ${constant}`)
    args.push('--argjson', name, value[1])
  }
  const notify = /^NOTIFY_TOOL_RE='([^']*)'$/m.exec(hookText)
  if (!notify) throw new Error('stop_self_audit.sh 裡找不到 NOTIFY_TOOL_RE')
  return { program: hookText.slice(from + spec.start.length, to), args: ['--arg', 'notify', notify[1], ...args] }
}
let stopHookText = null
/** 擋下後那一則還命中同一支嗎(跑 hook 同一段 jq)。jq 跑不起來 = 丟錯。 */
export function followUpStillHits(id, prior, followUp, hookText = (stopHookText ??= readFileSync(STOP_HOOK_PATH, 'utf8'))) {
  const { program, args } = resendJqProgram(id, hookText)
  const text = (value) => JSON.stringify({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text: value }] } })
  const feedback = JSON.stringify({ type: 'user', isMeta: true, message: { role: 'user', content: `${STOP_FEEDBACK_MARK}:\n[stop:${id}] 擋下` } })
  const run = spawnSync('jq', ['-R', '-r', '-n', '--arg', 'fb', ' 2 ', ...args, program], { input: `${text(prior.text)}\n${feedback}\n${text(followUp.text)}\n`, encoding: 'utf8' })
  if (run.error || run.status !== 0) throw new Error(`jq 跑不起來,量不到 ${id} 擋下後那一則(${run.error?.message ?? run.stderr.trim().slice(0, 160)})`)
  return run.stdout.trim().length > 0
}
const resendRule = (id, scope) => Object.assign(() => true, { scope, followUpHits: (prior, followUp) => followUpStillHits(id, prior, followUp) })
export const STOP_WITHDRAWAL_RULES = Object.freeze({
  M12: (say, currentUser) => detectConsentRequest({ reply: say.text, delivered: say.delivered, options: say.options, currentUser }).asking,
  M13: askRouteStillAsking,
  M16: resendRule('M16', 'userTurn'),
  M17: resendRule('M17', 'reply'),
})

/** 擋下事件裡一支檢查的結果(純函式;判定表在 scripts/tests/tools/test-agent-token-readback.mjs「BL-539」)。 */
export function stopOutcomeFor(id, stop, rules = STOP_WITHDRAWAL_RULES) {
  const base = !stop.replies ? 'noReply' : stop.wrote ? 'amended' : stop.tooled ? 'acted' : 'rewordOnly'
  const stillAsking = rules[id]
  if (base === 'noReply' || typeof stillAsking !== 'function') return base
  if (typeof stillAsking.followUpHits === 'function') {
    // M16 / M17:擋下前那一段不重判(擋下 = hook 判過命中);擋下後那一則有字、而且不再命中同一支 = 補了東西
    if (base !== 'rewordOnly') return base
    const prior = (stillAsking.scope === 'reply' ? stop.preReply : stillAsking.scope === 'userTurn' ? stop.preTurn : stop.preBlock) ?? emptySay()
    const followUp = stop.followUp ?? emptySay()
    return followUp.text.trim() && !stillAsking.followUpHits(prior, followUp) ? 'amended' : base
  }
  // 擋下前本來就沒在請 = 這一次擋錯了(誤擋):不論之後做了什麼(例:協調者 2026-12-15 06:21Z 被擋後補一則更正、同一輪另外派工),
  // 都不是這一支的真擋 —— 「別的工具」對這一支是代理(M37),直接量的是「擋下的那句請求存不存在」。
  const preBlock = stillAsking.scope === 'reply' ? stop.preReply : stop.preBlock
  if (!stillAsking(preBlock ?? emptySay(), stop.currentUser ?? '')) return 'rewordOnly'
  if (typeof stillAsking.deliverable === 'function') {
    // BL-595:不再請 user + 真的查過回覆寫出的出處(交付物)= 補了東西;只改字 = 只改說法;有別的工具呼叫但沒查那幾個檔 = 別的工具
    const followUp = stop.followUp ?? emptySay()
    const answered = Boolean(followUp.text.trim() || followUp.delivered.length || followUp.options.length)
    if (answered && !stillAsking(followUp, stop.currentUser ?? '') && stillAsking.deliverable(followUp, stop.reads ?? [])) return 'amended'
    return base === 'rewordOnly' ? 'rewordOnly' : 'acted'
  }
  if (base !== 'rewordOnly') return base
  const followUp = stop.followUp ?? emptySay()
  const answered = Boolean(followUp.text.trim() || followUp.delivered.length || followUp.options.length)
  return answered && !stillAsking(followUp, stop.currentUser ?? '') ? 'amended' : base
}
const emptySay = () => ({ text: '', delivered: [], options: [] })
function addSay(into, say) {
  if (!say) return
  if (say.text) into.text += `${into.text ? '\n' : ''}${say.text}`
  into.delivered.push(...say.delivered)
  into.options.push(...say.options)
}

/** 寫入前 hook 擋下的 tool_result 開頭(Claude Code 的格式;BL-501)。 */
export const PRETOOL_BLOCK_RE = /^PreToolUse:(\S+) hook error: \[[^\]]*\]: /
/** 一個工具呼叫的對象(純函式):檔案工具 = 檔案路徑;Grep / Glob = 路徑與樣式;Bash = 指令全文;其他 = null。 */
export function toolTargetOf(name, input) {
  if (!input || typeof input !== 'object') return null
  if (typeof input.file_path === 'string') return input.file_path
  if (typeof input.notebook_path === 'string') return input.notebook_path
  if (name === 'Bash' && typeof input.command === 'string') return input.command
  if (name === 'Grep' || name === 'Glob') return [input.path, input.glob, input.pattern].filter((value) => typeof value === 'string').join(' ') || null
  return null
}

/**
 * 寫入前 hook 是哪一支(BL-501;純函式)。hooks = [{ name, source }](preToolHookCatalog:hooks/registrations.json 登記在 PreToolUse 的每一支
 * 與它的原始碼)。① 擋下文字前三行出現登記名(去掉副檔名;取最長的)→ 那一支;② 第一個非空行去掉開頭的符號(🚨 ╔═ ❌ 等)後,
 * 原文出現在恰好一支的原始碼裡 → 那一支(訊息是 echo 寫死的那幾支);③ 其餘 = unidentified(量不到是哪一支,不猜)。
 */
export const UNIDENTIFIED_HOOK = 'unidentified'
export function identifyPreToolHook(body, hooks) {
  const head = String(body ?? '').split('\n').slice(0, 3).join('\n')
  const named = hooks.filter((hook) => head.includes(hook.name)).sort((a, b) => b.name.length - a.name.length)[0]
  if (named) return named.name
  const first = String(body ?? '').split('\n').map((line) => line.trim()).find(Boolean) ?? ''
  const clean = first.replace(/^[^\p{L}\p{N}\[(]+/u, '').replace(/[\s═╗║]+$/u, '')
  for (const probe of [clean, clean.split(/[(:：(—]/)[0].trim()]) {
    if (probe.length < 6) continue
    const hits = hooks.filter((hook) => hook.source.includes(probe))
    if (hits.length === 1) return hits[0].name
    if (hits.length > 1) break
  }
  return UNIDENTIFIED_HOOK
}
let preToolHooks = null
/** hooks/registrations.json 登記在 PreToolUse 的每一支 hook 與它的原始碼(讀不到的那一支 source = '',只能靠 ① 認)。 */
export function preToolHookCatalog(root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')) {
  if (preToolHooks && root === resolve(dirname(fileURLToPath(import.meta.url)), '../..')) return preToolHooks
  const dir = join(root, 'packages/design-system/ds-canonical/hooks')
  const registrations = JSON.parse(readFileSync(join(dir, 'registrations.json'), 'utf8'))
  const catalog = registeredHookNames(registrations, 'PreToolUse').map((file) => ({ name: file.replace(/\.(?:sh|mjs|js|py)$/, ''), source: (() => { try { return readFileSync(join(dir, file), 'utf8') } catch { return '' } })() }))
  if (root === resolve(dirname(fileURLToPath(import.meta.url)), '../..')) preToolHooks = catalog
  return catalog
}
/** 再送一次的細分(G-21):照改 / 只換寫法 / 讀不到兩份內容。 */
export const PRETOOL_RETRY_FIELDS = ['fixed', 'reworded', 'unread']
export const PRETOOL_OUTCOMES = ['retried', 'switched', 'acted', 'rewordOnly', 'noReply']
/**
 * 寫入前 hook 擋下之後那一步(BL-501;純函式;與結束前檢查擋下帳同一套「下一輪做了什麼」判法)。block = { tool, target },
 * next = 擋下後第一個工具呼叫 { name, target } | null,text = 擋下後到第一個工具呼叫之間有沒有回覆文字:
 * 同一個工具、同一個對象 = retried(改了輸入再試;改的是實質還是說法,這裡量不到 —— 下限;Bash 的對象是指令全文,
 * 改寫過的指令與原指令的詞(空白切開)Jaccard ≥ 0.5 就算同一個對象 —— 換寫法再試同一件事);不同工具、對象提到被擋的那個檔
 *(檔案工具被擋後改用 Bash 等)或被擋的是 Bash、改用寫檔工具 = switched(換工具重試);其他工具 = acted;沒有工具呼叫、只有文字 = rewordOnly;
 * 什麼都沒有 = noReply。
 */
export function preToolOutcomeFor(block, next, text) {
  if (!next) return text ? 'rewordOnly' : 'noReply'
  if (next.name === block.tool) return next.target && (next.target === block.target || (block.tool === 'Bash' && commandSimilarity(block.target, next.target) >= 0.5)) ? 'retried' : 'acted'
  const file = block.tool !== 'Bash' && typeof block.target === 'string' ? basename(block.target) : null
  if (file && typeof next.target === 'string' && next.target.includes(file)) return 'switched'
  if (block.tool === 'Bash' && WRITE_TOOLS.has(next.name)) return 'switched'
  return 'acted'
}
/**
 * 再送一次時交付物有沒有變(G-21;純函式):比被擋的與再送的兩份輸入。剝掉註解、空白、引號與豁免記號後還是同一份 = 只換寫法(sameWork);
 * 有差 = 照改(fixed)。讀不到其中一份 = null。M37:要保證的是「擋下後交付物真的變好」,拿來判的是「剝掉說法後內容有沒有變」——
 * 會分開的地方:改了內容但改得不對算 fixed;Bash 換個指令做同一件事(詞不同)也算 fixed。所以 reworded 是誤擋或繞過的下限,不是誤擋率。
 */
export function workChanged(before, after, { tool = null, path = null } = {}) {
  if (!before || !after) return null
  const hashComments = tool === 'Bash' || /\.(?:sh|ya?ml|py)$/.test(String(path ?? ''))
  const codeComments = /\.(?:[cm]?[jt]sx?|css|mdx)$/.test(String(path ?? ''))
  const core = (text) => (codeComments ? maskComments(text, { path }) : hashComments ? text.replace(/(^|\s)#.*$/gm, '$1') : text).replace(/["'`\\\s;]/g, '')
  return core(before) !== core(after)
}
/** 工具呼叫送出的內容(純函式):寫檔工具 = 新內容,Bash = 指令;其他 = null。 */
export function toolWorkOf(name, input) {
  if (!input || typeof input !== 'object') return null
  if (name === 'Bash') return typeof input.command === 'string' ? input.command : null
  if (typeof input.content === 'string') return input.content
  if (Array.isArray(input.edits)) return input.edits.map((edit) => `${edit?.old_string ?? ''}\u0000${edit?.new_string ?? ''}`).join('\u0000')
  return typeof input.new_string === 'string' ? `${input.old_string ?? ''}\u0000${input.new_string}` : null
}
/**
 * 這段 Bash 指令有沒有改到檔(純函式):行內腳本寫檔(字樣,整段都看),其餘(git 寫入、就地改寫、導向、tee、搬檔,含包在 bash -c、heredoc 腳本裡的)照
 * scripts/lib/bash-writes.mjs。寫到暫存處(/tmp、/dev)的不算 —— 核對者存 log 不是改檔。只回有沒有,不猜檔名。
 */
export function bashWritesFiles(command) {
  const text = String(command ?? '')
  return /\b(?:writeFile(?:Sync)?\s*(?:\(|as\b)|(?:write_text|appendFile(?:Sync)?|cpSync|shutil\.(?:copy\w*|move|rmtree))\()|\bopen\([^)\n]*,\s*(?:mode\s*=\s*)?['"][wa]/.test(text) || bashWritesOutsideScratch(text)
}
/** 改檔工具送的是「舊\0新」成對字串時只取新內容(judgePreToolBlock 比的是要寫進去的東西)。 */
const writtenOf = (work) => (typeof work === 'string' && work.includes('\u0000') ? work.split('\u0000').filter((_, i) => i % 2 === 1).join('\u0000') : work)
/**
 * 這一次擋下該不該擋(BL-894;純函式)。block = { tool, target, work };later = 擋下後到下一則 user 訊息(含 AI 忙時送來的)為止的工具呼叫
 * [{ name, target, work, ok }](ok:true = 結果不是錯誤、false = 又被擋或失敗、undefined = 讀不到結果)。
 * 找第一個成功送出的同一件事(檔案工具 = 寫同一個檔;Bash = 指令詞重疊 ≥ 0.5):
 * 內容沒變(workChanged false)且中間沒有別的工具呼叫 → 'unwarranted';檔案內容改了(仍是同一段,詞重疊 ≥ 0.5)→ 'warranted';
 * 其餘 null(量不到):沒再送成、中間先做了別的(可能正是 hook 要的前置動作)、Bash 換了寫法(分不出是照改還是繞開誤擋)、讀不到內容。
 * M37:要保證的是「擋下後交付物真的需要改」,拿來判的是「送進去的內容有沒有變」—— 改了無關緊要的地方也算 warranted(上限)。
 */
export function judgePreToolBlock(block, later) {
  const file = WRITE_TOOLS.has(block.tool)
  if (!file && block.tool !== 'Bash') return null
  const calls = later || []
  const at = calls.findIndex((call) => call.ok === true && (file
    ? WRITE_TOOLS.has(call.name) && block.target && call.target === block.target
    : call.name === 'Bash' && commandSimilarity(block.target, call.target) >= 0.5))
  if (at < 0) return null
  const before = writtenOf(block.work)
  const after = writtenOf(calls[at].work)
  const changed = workChanged(before, after, { tool: block.tool, path: file ? block.target : null })
  if (changed === false) return calls.slice(0, at).every((call) => call.name === block.tool && call.ok === false) ? 'unwarranted' : null
  return changed === true && file && commandSimilarity(before, after) >= 0.5 ? 'warranted' : null
}
export const PRETOOL_JUDGE_FIELDS = ['warranted', 'unwarranted']
/** 登記在 PreToolUse、會擋的那幾支對得到哪些工具(registrations.json 的 matcher;讀不到 = null)。 */
export function blockingPreToolMatchers(root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')) {
  try {
    const registrations = JSON.parse(readFileSync(join(root, 'packages/design-system/ds-canonical/hooks/registrations.json'), 'utf8'))
    return registrations.hooks.PreToolUse.filter((group) => group.hooks.some((hook) => String(hook.outputMode).includes('block'))).map((group) => new RegExp(`^(?:${group.matcher && group.matcher !== '*' ? group.matcher : '.*'})$`))
  } catch { return null }
}
/** 一份紀錄的沒啟動次數(純函式)。state = hookLoadState;parts = contextParts(guarded = 對得到會擋 hook 的呼叫數、hookFailed = 跑壞的次數)。 */
export function preToolNotRunOf(state, parts) {
  if (state === 'absent') return Number.isInteger(parts?.guarded) ? parts.guarded : null
  if (state === 'loaded') return Number.isInteger(parts?.hookFailed) ? parts.hookFailed : null
  return null
}
/** 兩個沒啟動次數相加(純函式):任何一個量不到 = 整格量不到。 */
export const addNotRun = (a, b) => (a === null || b === null || a === undefined || b === undefined ? null : a + b)
/** 兩則指令的詞重疊(Jaccard;空白切開;純函式)。讀不到 = 0。 */
export function commandSimilarity(a, b) {
  const words = (text) => new Set(String(text ?? '').split(/\s+/).filter(Boolean))
  const left = words(a)
  const right = words(b)
  if (!left.size || !right.size) return 0
  let shared = 0
  for (const word of left) if (right.has(word)) shared += 1
  return shared / (left.size + right.size - shared)
}
/** 寫入前 hook 擋下事件 → 每支一列 { blocks, retried, switched, acted, rewordOnly, noReply, fresh }(純函式)。 */
export function summarizePreToolStops(events) {
  const out = {}
  for (const event of events || []) {
    const row = out[event.hook] ?? (out[event.hook] = { blocks: 0, retried: 0, switched: 0, acted: 0, rewordOnly: 0, noReply: 0, fresh: 0 })
    row.blocks += 1
    row[event.outcome] += 1
    row.fresh += event.fresh
    // 該不該擋(BL-894):事件沒有判過(舊呼叫端)就不寫這兩欄
    if (event.judged !== undefined) for (const field of PRETOOL_JUDGE_FIELDS) row[field] = (row[field] ?? 0) + (event.judged === field ? 1 : 0)
    // 再送的那幾次分「照改 / 只換寫法 / 讀不到內容」(G-21);舊紀錄沒有這三欄 = 量不到
    if (event.outcome === 'retried' && event.changed !== undefined) { row.fixed ??= 0; row.reworded ??= 0; row[event.changed === false ? 'reworded' : event.changed ? 'fixed' : 'unread'] = (row[event.changed === false ? 'reworded' : event.changed ? 'fixed' : 'unread'] ?? 0) + 1 }
  }
  return out
}
/** 兩份寫入前擋下帳相加(純函式)。 */
export function mergePreToolStops(...tables) {
  const out = {}
  for (const table of tables) for (const [id, row] of Object.entries(table || {})) {
    const into = out[id] ?? (out[id] = { blocks: 0, retried: 0, switched: 0, acted: 0, rewordOnly: 0, noReply: 0, fresh: 0 })
    for (const field of ['blocks', ...PRETOOL_OUTCOMES, 'fresh']) into[field] += Number.isFinite(row?.[field]) ? row[field] : 0
    for (const field of [...PRETOOL_RETRY_FIELDS, ...PRETOOL_JUDGE_FIELDS]) if (Number.isFinite(row?.[field])) into[field] = (into[field] ?? 0) + row[field]
  }
  return out
}

/** 一行紀錄 → { kind: 'usage', id, at, usage, model, touched, tools } / { kind: 'stop', at, uuid, ids } / { kind: 'prompt', at, text } / { kind: 'time', at } / null。純函式。 */
export function parseTranscriptLine(line) {
  let record
  try { record = JSON.parse(line) } catch { return null }
  if (!record || typeof record !== 'object') return null
  const at = typeof record.timestamp === 'string' && !Number.isNaN(Date.parse(record.timestamp)) ? record.timestamp : null
  const message = record.message
  if (record.type === 'assistant' && message?.usage && typeof message.id === 'string') {
    const u = message.usage
    const num = (value) => (Number.isFinite(value) ? value : 0)
    // 這一行裡用檔案工具寫的檔(分類產品類 / 工具類用;同一則回覆的每一行都要收,不是只收最後一行)
    const touched = (Array.isArray(message.content) ? message.content : [])
      .filter((block) => block?.type === 'tool_use' && WRITE_TOOLS.has(block.name) && typeof (block.input?.file_path ?? block.input?.notebook_path) === 'string')
      .map((block) => block.input.file_path ?? block.input.notebook_path)
    const tools = (Array.isArray(message.content) ? message.content : []).filter((block) => block?.type === 'tool_use' && typeof block.name === 'string').map((block) => block.name)
    // 送到 user 面前的文字(BL-539:擋下帳判「還在不在請」用;與 stop_self_audit.sh Mechanism 12 收的三種管道相同)
    const blocks = Array.isArray(message.content) ? message.content : []
    const say = {
      text: blocks.filter((block) => block?.type === 'text' && typeof block.text === 'string').map((block) => block.text).join('\n'),
      delivered: blocks.filter((block) => block?.type === 'tool_use').flatMap((block) => (block.name === 'PushNotification'
        ? [block.input?.message].filter((value) => typeof value === 'string')
        : block.name === 'AskUserQuestion'
          ? (Array.isArray(block.input?.questions) ? block.input.questions : []).map((question) => question?.question).filter((value) => typeof value === 'string')
          : [])),
      options: blocks.filter((block) => block?.type === 'tool_use' && block.name === 'AskUserQuestion')
        .flatMap((block) => (Array.isArray(block.input?.questions) ? block.input.questions : []))
        .flatMap((question) => (Array.isArray(question?.options) ? question.options : []).map((option) => option?.label).filter((value) => typeof value === 'string')),
    }
    return {
      kind: 'usage', id: message.id, at, model: typeof message.model === 'string' ? message.model : null, touched, tools, say,
      // 每個工具呼叫的對象(BL-501:寫入前 hook 擋下後是不是同一個工具重試同一個對象;BL-595:擋下後讀 / 搜 / 改了哪些檔)
      calls: blocks.filter((block) => block?.type === 'tool_use' && typeof block.name === 'string').map((block) => ({ id: typeof block.id === 'string' ? block.id : null, name: block.name, target: toolTargetOf(block.name, block.input), work: toolWorkOf(block.name, block.input) })),
      toolUseIds: (Array.isArray(message.content) ? message.content : []).filter((block) => block?.type === 'tool_use' && typeof block.id === 'string').map((block) => block.id),
      skill: typeof record.attributionSkill === 'string' && record.attributionSkill ? record.attributionSkill : null,
      usage: { input: num(u.input_tokens), output: num(u.output_tokens), cacheRead: num(u.cache_read_input_tokens), cacheWrite: num(u.cache_creation_input_tokens) },
    }
  }
  if (record.type === 'user' && message?.role === 'user') {
    const content = message.content
    // 寫入前 hook 擋下(BL-501):Claude Code 把 PreToolUse hook 的 stderr 記成 is_error 的 tool_result,開頭「PreToolUse:<工具> hook error: [<第幾支>]: 」
    const preToolBlocks = Array.isArray(content) ? content.filter((block) => block?.type === 'tool_result' && block.is_error).map((block) => {
      const body = typeof block.content === 'string' ? block.content : Array.isArray(block.content) ? block.content.map((part) => (typeof part?.text === 'string' ? part.text : '')).join('') : ''
      const match = PRETOOL_BLOCK_RE.exec(body)
      return match ? { toolUseId: typeof block.tool_use_id === 'string' ? block.tool_use_id : null, tool: match[1], body: body.slice(match[0].length) } : null
    }).filter(Boolean) : []
    const results = Array.isArray(content) ? content.filter((block) => block?.type === 'tool_result' && typeof block.tool_use_id === 'string').map((block) => ({ toolUseId: block.tool_use_id, ok: !block.is_error })) : []
    if (preToolBlocks.length) return { kind: 'pretool-block', results, at, uuid: typeof record.uuid === 'string' ? record.uuid : `${at}|${preToolBlocks.map((block) => block.toolUseId).join(',')}`, blocks: preToolBlocks }
    if (results.length) return { kind: 'tool-result', at, results }
    const text = typeof content === 'string' ? content
      : Array.isArray(content) && content.every((block) => block?.type === 'text') ? content.map((block) => block.text).join('\n') : null
    // Stop hook 擋下的輸出(isMeta 的 user 訊息):標籤在裡面;一則 = 一次擋下
    if (text !== null && text.includes(STOP_FEEDBACK_MARK)) {
      const ids = [...new Set([...text.matchAll(STOP_TAG_RE)].map((match) => match[1]))]
      return { kind: 'stop', at, uuid: typeof record.uuid === 'string' ? record.uuid : `${at}|${text.length}`, ids }
    }
    // user 訊息 = 回合起點與「最後一則 user 訊息」(判受理發版用):來源欄位寫明不是 user 打的(排程、背景通知、宿主合成、代理訊息;
    // isMeta 也在內)不算 —— 判斷只住 approval-evidence.mjs promptRecordOrigin(2026-12-18 排程提示含「發版」被記成發版同意的同族)。
    // 沒有來源欄位的(子代理派工單、舊紀錄)照舊算:派工預算與包名就讀第一則。
    if (text !== null && promptRecordOrigin(record).origin !== 'not-user') return { kind: 'prompt', at, text }
  }
  // AI 忙時 user 送來的訊息(queued_command;認法與 hooks/lib/_turn_boundary.sh 讀同一張來源表 = promptRecordOrigin)。
  // 只收「該不該擋」的觀察窗(BL-894),不切回合:其他帳的窗不動
  if (at && record.type === 'attachment' && record.attachment?.type === 'queued_command' && promptRecordOrigin(record).origin === 'user') return { kind: 'queued-human', at }
  // context 成本(BL-500):開場固定載入的指示檔與技能清單、hook 注入的文字、hook 每次跑的毫秒數。其餘 attachment 照舊只算時間
  const attachment = at && record.attachment && typeof record.attachment === 'object' ? record.attachment : null
  if (attachment) {
    const uuid = typeof record.uuid === 'string' ? record.uuid : null
    if (attachment.type === 'instructions' && Array.isArray(attachment.files)) {
      return { kind: 'fixed-load', part: 'instructions', at, uuid, ...countChars(attachment.files.map((file) => String(file?.content ?? '')).join('')), files: attachment.files.map((file) => String(file?.path ?? '')).filter(Boolean) }
    }
    if (attachment.type === 'skill_listing' && typeof attachment.content === 'string') return { kind: 'fixed-load', part: 'skills', at, uuid, ...countChars(attachment.content) }
    if (typeof attachment.hookEvent === 'string') {
      // hook 自己跑壞(沒擋也沒放行的判斷;BL-894「沒啟動」):耗時照進延遲讀數,另帶 failed
      const failed = attachment.type === 'hook_non_blocking_error' && attachment.hookEvent === 'PreToolUse'
      const injectedText = attachment.type === 'hook_additional_context' ? (Array.isArray(attachment.content) ? attachment.content.join('\n') : String(attachment.content ?? ''))
        : attachment.type === 'hook_blocking_error' ? String(attachment.blockingError?.blockingError ?? attachment.blockingError ?? '') : null
      const ms = Number.isFinite(attachment.durationMs) ? attachment.durationMs : null
      if (injectedText !== null || ms !== null || failed) {
        return { ...(failed ? { failed } : {}), kind: 'hook', at, uuid, event: attachment.hookEvent, name: typeof attachment.hookName === 'string' ? attachment.hookName : attachment.hookEvent, call: typeof attachment.toolUseID === 'string' ? attachment.toolUseID : uuid, ms, injected: injectedText === null ? null : injectedText.length }
      }
    }
  }
  // 結束前檢查真的跑過的證據(G-05):Claude Code 每次 Stop 都留一行 stop_hook_summary(沒輸出也留),指令裡有本 repo 的入口才算
  if (at && record.type === 'system' && record.subtype === 'stop_hook_summary') return { kind: 'stop-run', at, repoHook: (record.hookInfos || []).some((info) => String(info?.command ?? '').includes(REPO_HOOK_ENTRY)) }
  return at ? { kind: 'time', at } : null
}

/** 字元數與其中中日韓字元數(固定載入的 token 估法分兩種字元)。純函式。 */
export function countChars(text) {
  const value = String(text ?? '')
  return { chars: value.length, cjk: (value.match(/[　-鿿＀-￯]/g) || []).length }
}

/**
 * context 成本讀數(BL-500;純函式)。parts = 每份紀錄的 { contextParts(createUsageAccumulator().result() 那一欄), isSubagent }。
 * 定義照 BL-488 研究報告第二版(governance/planning/2026-12-13-bl488-repo-and-harness-slimming-research.md)第 2a 節與第 5 節第 3 點:
 *   每次呼叫的 context = input + 快取讀取 + 快取寫入(不含 output);超過 CONTEXT_EXCESS_FROM 的部分 = 每次呼叫 max(0, context − 30 萬) 相加;
 *   子代理佔比 = 子代理紀錄的 context 相加 / 全部;固定載入 = 時間窗內最新一份 instructions(CLAUDE.md、AGENTS.md、常駐規則、MEMORY)
 *   與技能清單的字元數,token 用第 2a 節的迴歸係數估(非中日韓 0.461、中日韓 1.461 token/字;估計值,不是計費數);
 *   hook 注入 = hook_additional_context 與 hook_blocking_error 的字元數;hook 延遲 = 同一次工具呼叫、同一個事件的平行 hook 取最大值,
 *   再取全部呼叫的 p50 / p90(依事件另列)。讀不到 = null(量不到,不當成 0)。
 * hook 延遲的母體只有紀錄裡帶 durationMs 的那幾次:實測 Claude Code 只在 hook 有輸出時記 hook_success(2026-12-13 主 session,窗尾 21:38:30Z:
 * 主資料夾 19:07:27 +0800(= 11:07:27Z)更新前工具呼叫 1,044 次、PreToolUse hook_success 1,924 筆;更新後入口不再出警告,工具呼叫 490 次、hook_success 7 筆)——
 * 所以一併記工具呼叫數 toolCalls,讀者看得到樣本佔多少(沒觀察到 ≠ 沒花時間,M37 第八種形狀);每次呼叫都量的寫入端歸 BL-498。
 */
export const CONTEXT_EXCESS_FROM = 300_000
const TOKENS_PER_CJK_CHAR = 1.461
const TOKENS_PER_OTHER_CHAR = 0.461
const percentile = (sorted, p) => (sorted.length ? sorted[Math.max(0, Math.ceil(p * sorted.length) - 1)] : null)
const latencyOf = (values) => { const sorted = [...values].sort((a, b) => a - b); return { calls: sorted.length, p50Ms: percentile(sorted, 0.5), p90Ms: percentile(sorted, 0.9) } }
/**
 * 寫進追蹤檔(ledger.json)的路徑不帶本機家目錄:家目錄那一段換成 ~(公開 repo 的追蹤檔不准寫家目錄絕對路徑 ——
 * packages/design-system/ds-canonical/references/repository-hygiene-policy.json developerHomePaths,R10)。
 * 錨:0.1.0-beta.165 合回點 165-mp1 的 contextCost.fixedLoad.files 照對話紀錄原樣寫了 5 條 /Users/<帳號>/… → R10 紅。
 * 錨:0.1.0-beta.168 家目錄換成 ~ 之後,雲端硬碟資料夾名(GoogleDrive-<信箱>)與 Claude 專案資料夾名(-Users-<帳號>-…)仍帶身分,
 *     ledger 留了 189 處信箱 → 一起換成佔位;R10 同時擴到這兩種寫法。
 */
export function homeAgnosticPath(file) {
  return String(file)
    .replace(/^(?:\/(?:Users|home)\/[^/]+|[A-Za-z]:[\\/]+Users[\\/]+[^\\/]+)(?=[\\/]|$)/, '~')
    // 雲端硬碟資料夾名帶帳號 / 信箱(CloudStorage/GoogleDrive-<信箱>)、Claude 專案資料夾名是整條家目錄路徑換成連字號
    // (.claude/projects/-Users-<帳號>-…)—— 同屬 R10 要擋的本機身分,一起換成佔位(0.1.0-beta.168:ledger 留了 189 處信箱)
    .replace(/(CloudStorage[\\/]+[A-Za-z]+)-(?![<$%{])[^\\/]+/g, '$1-<信箱>')
    .replace(/(\.claude[\\/]+projects[\\/]+)-[^\\/]+/g, '$1<專案>')
}

// 自由文字裡一條會帶本機身分的路徑:家目錄絕對路徑(macOS 的 Users、Linux 的 home、Windows 磁碟的 Users 底下的帳號資料夾)或已換成 ~ 的路徑,前一個字不是路徑字元
// (同 repository-hygiene-invariant.mjs R10 的前導判法),一路到空白 / 引號 / 反引號 / ) / ; 為止(冒號之後的說明文字留在同一段,不影響換法)。
const IDENTITY_PATH_IN_TEXT = /(^|[^A-Za-z0-9._~/-])((?:~|\/(?:Users|home)\/[^/\s"'`);]+|[A-Za-z]:[\\/]+Users[\\/]+[^\\/\s"'`);]+)(?:[\\/][^\s"'`);]*)?)/g
/**
 * 自由文字欄(理由、說明)裡每一條路徑都照 homeAgnosticPath 換(路徑不在開頭也換;一段文字可以有好幾條)。
 * 錨:0.1.0-beta.168 merge-point --apply 把 manifest 寫的規格核對報告絕對路徑當成 overreachRecord 的 label,
 *     原樣寫進 ledger alignments[].packages[].review.reason(12 處家目錄 + 信箱,R10 紅;寫入器只換了收據路徑那一欄)。
 */
export function homeAgnosticText(text) {
  return String(text).replace(IDENTITY_PATH_IN_TEXT, (_, lead, path) => `${lead}${homeAgnosticPath(path)}`)
}

export function summarizeContextCost(parts) {
  const rows = (parts || []).filter((part) => part?.contextParts)
  if (!rows.length) return null
  let calls = 0
  let contextTokens = 0
  let over = 0
  let subagent = 0
  let toolCalls = 0
  const latest = { instructions: null, skills: null }
  const groups = new Map()
  let hookCount = 0
  let hookChars = 0
  for (const { contextParts, isSubagent } of rows) {
    toolCalls += Number.isInteger(contextParts.toolCalls) ? contextParts.toolCalls : 0
    for (const context of contextParts.contexts || []) {
      calls += 1
      contextTokens += context
      if (context > CONTEXT_EXCESS_FROM) over += context - CONTEXT_EXCESS_FROM
      if (isSubagent) subagent += context
    }
    for (const slot of ['instructions', 'skills']) {
      const value = contextParts.fixedLoad?.[slot]
      if (value && (!latest[slot] || value.at > latest[slot].at)) latest[slot] = value
    }
    for (const hook of contextParts.hooks || []) {
      if (hook.injected !== null && hook.injected !== undefined) { hookCount += 1; hookChars += hook.injected }
      if (!Number.isFinite(hook.ms)) continue
      const key = `${hook.event}|${hook.call}`
      const group = groups.get(key)
      if (!group) groups.set(key, { event: hook.event, ms: hook.ms })
      else group.ms = Math.max(group.ms, hook.ms)
    }
  }
  // 窗內一次模型呼叫都沒看到 = 量不到(窗或紀錄錯了),不是 context 成本 0
  if (!calls) return null
  const estimate = (value) => (value ? (value.chars - value.cjk) * TOKENS_PER_OTHER_CHAR + value.cjk * TOKENS_PER_CJK_CHAR : 0)
  // 主 session 載了本 repo 的 hook 沒有(G-05;讀者 lib/defense-health.mjs hookLoadOf):起點 + 結束前檢查跑過幾次;沒有主 session = 不寫
  const main = rows.find((row) => !row.isSubagent && row.contextParts.stopRuns !== undefined)
  const hookLoad = main ? { start: main.start ?? null, stopRuns: main.contextParts.stopRuns } : null
  const fixedLoad = latest.instructions ? {
    at: latest.instructions.at, files: (latest.instructions.files ?? []).map(homeAgnosticPath),
    instructionsChars: latest.instructions.chars, instructionsCjk: latest.instructions.cjk,
    skillListingChars: latest.skills?.chars ?? null, skillListingCjk: latest.skills?.cjk ?? null,
    estTokens: Math.round(estimate(latest.instructions) + estimate(latest.skills)),
  } : null
  const byEvent = {}
  for (const event of [...new Set([...groups.values()].map((group) => group.event))].sort()) byEvent[event] = latencyOf([...groups.values()].filter((group) => group.event === event).map((group) => group.ms))
  return {
    calls, toolCalls, contextTokens, over300kTokens: over, subagentContextTokens: subagent, fixedLoad,
    hookContext: { count: hookCount, chars: hookChars },
    hookLatency: groups.size ? { ...latencyOf([...groups.values()].map((group) => group.ms)), byEvent } : null,
    ...(hookLoad ? { hookLoad } : {}),
  }
}

/** context 成本印成一行(純函式;null = 量不到)。 */
export function formatContextCost(cost) {
  if (!cost) return '  context 成本:量不到(時間窗內沒有讀得到的紀錄)'
  const n = (value) => (value === null || value === undefined ? '量不到' : Number(value).toLocaleString('en-US'))
  const pct = (part) => (cost.contextTokens ? `${Math.round((part / cost.contextTokens) * 1000) / 10}%` : '量不到')
  const fixed = cost.fixedLoad ? `固定載入約 ${n(cost.fixedLoad.estTokens)} token(指示檔 ${n(cost.fixedLoad.instructionsChars)} 字、技能清單 ${n(cost.fixedLoad.skillListingChars)} 字;估計值)` : '固定載入量不到(窗內沒有 instructions 紀錄)'
  const latency = cost.hookLatency ? `hook 延遲 p50 ${n(cost.hookLatency.p50Ms)} ms、p90 ${n(cost.hookLatency.p90Ms)} ms(有紀錄的 ${n(cost.hookLatency.calls)} 次 / 工具呼叫 ${n(cost.toolCalls)} 次,只含有輸出的 hook;${Object.entries(cost.hookLatency.byEvent).map(([event, row]) => `${event} p90 ${n(row.p90Ms)}`).join('、')})` : `hook 延遲量不到(窗內沒有帶 durationMs 的 hook 紀錄;工具呼叫 ${n(cost.toolCalls)} 次 —— 沒有輸出的 hook 不留紀錄)`
  return `  context 成本(BL-500):${n(cost.calls)} 次呼叫、context 合計 ${n(cost.contextTokens)};超過 30 萬的部分 ${pct(cost.over300kTokens)}、子代理佔 ${pct(cost.subagentContextTokens)};${fixed};hook 注入 ${n(cost.hookContext.count)} 次 ${n(cost.hookContext.chars)} 字;${latency}`
}


/**
 * 派工預算(BL-338 的 G-04;純函式):合回點帳本 alignments 裡這一版那一筆、每一包的列 budget(merge-point --apply 從草稿 budget 原樣寫入;
 * 草稿必填,merge-point budgetProblems)。回 Map(包名 → { agents, tokens, metric, wallMinutes, governanceSharePercent, from: 'draft' })。
 * 不再從派工 prompt 的文字猜(舊 parseBudgetLine:寫法稍有不同就猜不到,0.1.0-beta.168 帳本 79 包次只有 1 包有預算);
 * 那一版沒有 alignments、那一包的列沒有 budget(0.1.0-beta.168 之前的列)= 不在 Map 裡 → 預算量不到(judgeBudget unmeasured: budget),不當成沒超。
 */
export function draftBudgetsOf(ledger, version) {
  const out = new Map()
  if (!version || !Array.isArray(ledger?.alignments)) return out
  const entry = ledger.alignments.filter((item) => item?.version === version).at(-1)
  for (const row of entry?.packages ?? []) {
    const budget = row?.budget
    if (!row?.pkg || !budget || typeof budget !== 'object') continue
    out.set(row.pkg, { agents: budget.agents ?? null, tokens: Number.isInteger(budget.tokens) ? budget.tokens : null, metric: budget.metric === 'total' ? 'total' : 'fresh', wallMinutes: Number.isFinite(budget.wallMinutes) ? budget.wallMinutes : null, governanceSharePercent: Number.isFinite(budget.governanceSharePercent) ? budget.governanceSharePercent : null, from: 'draft' })
  }
  return out
}

/**
 * 交件草稿帶進來的實際花費(G-04 / G-14 / G-31;純函式):別台機器做的包,對話紀錄不在協調者這台 —— 那一台交件前跑 --usage-for=<草稿>
 * 自動算好寫進草稿 usage,merge-point --apply 原樣存進帳本 alignments 那一包的列。識別沒帶時間段的(從頭累計)補上「到套草稿那一刻為止」
 * (那一列的 at):記帳比交件晚很多,拿記帳時間當窗尾會跟後面幾包的時間段假交錯。待辦編號只認包名裡寫明的(草稿 usage 不帶編號;治理佔比靠它分 user 點名)。
 * 回 { groups(形狀同 groupByPackage), reasons(包 → 量不到的理由) }。
 */
export function draftUsageOf(ledger, version, budgets = draftBudgetsOf(ledger, version)) {
  const groups = []
  const reasons = {}
  const entry = version && Array.isArray(ledger?.alignments) ? ledger.alignments.filter((item) => item?.version === version).at(-1) : null
  for (const { pkg, usage, at } of entry?.packages ?? []) {
    if (!usage) reasons[pkg] = '交件草稿沒帶花費(做這一包的那台沒跑 --usage-for)'
    else if (usage.unmeasured) reasons[pkg] = usage.unmeasured
    else {
      const budget = budgets.get(pkg) ?? null
      groups.push({ name: pkg, agents: usage.agents.map((id) => (idWindow(id).own ? id : windowedId(id, { until: at }))), tokens: usage.tokens, wallMinutes: usage.wallMinutes, roles: usage.roles, perRole: usage.perRole, split: usage.split, backlog: pkg.match(/\bBL-\d+/g) ?? [], models: [], stops: usage.stops, preToolStops: usage.preToolStops, preToolNotRun: usage.preToolNotRun ?? null, errors: [], budget, judgement: judgeBudget({ budget, tokens: usage.tokens, wallMinutes: usage.wallMinutes }) })
    }
  }
  return { groups, reasons }
}
/**
 * 只算一段時間的讀數,識別後面帶那一段(純函式)。沒帶的,帳本讀者(defense-health countLedgerReadings)當成從頭累計、後一筆減前一筆;
 * 同一個工作階段連做兩包、各算各的時間窗時,不帶窗會把第二包減掉第一包。帶了就照那一段比(同檔 idWindow)。
 */
export const windowedId = (id, { since = null, until = null } = {}) => (since || until ? `${id}#${since ?? ''}..${until ?? ''}` : id)
const bareId = (id) => idWindow(id).base
/** 點名的代理加上它們(一路往下)派出去的(純函式)。 */
export function withDescendants(ids, agents) {
  const bare = (id) => String(id ?? '').replace(/^agent-/, '')
  const mine = new Set(ids)
  for (let size = 0; size !== mine.size;) { size = mine.size; for (const agent of agents) if (mine.has(bare(agent.parentId))) mine.add(agent.id) }
  return agents.filter((agent) => mine.has(agent.id))
}
/** 這台的對話紀錄(主 session + 子代理)→ 草稿 usage(純函式)。主 session 算實作(沒給 = 這一包是代理做的,不算);子代理照 roleOf 分實作 / 核對。模型名稱不寫(公開內容不寫),核對者只記是不是另一支代理。 */
export function usageForDraft({ session, main = null, mainCategory, agents, window = {} }) {
  const all = groupByPackage([...(main ? [{ id: session, package: 'draft', role: 'implement', tokens: main.tokens, category: mainCategory, models: [], stops: main.stops, preToolStops: main.preToolStops, preToolNotRun: main.preToolNotRun, firstAt: main.firstAt, lastAt: main.lastAt, backlog: [] }] : []), ...agents.map((agent) => ({ ...agent, models: [], package: 'draft', role: agent.role ?? 'implement' }))])[0]
  const plain = ({ fresh, total }) => ({ fresh, total })
  return { agents: all.agents.map((id) => windowedId(id, window)), tokens: all.tokens, wallMinutes: all.wallMinutes, roles: all.roles, perRole: { implement: plain(all.perRole.implement), review: plain(all.perRole.review) }, split: all.split, stops: all.stops ?? {}, preToolStops: all.preToolStops ?? {}, preToolNotRun: all.preToolNotRun ?? null }
}

/** 核對報告裡記花費的那一行(整行恰好是這個註解;讀的人看不到)。寫的人 = withReviewUsageLine,讀的人 = reviewUsageOf。 */
export const REVIEW_USAGE_MARK = 'review-usage'
const REVIEW_USAGE_LINE = new RegExp(`^<!-- ${REVIEW_USAGE_MARK}: (.*) -->$`)
/** 核對那一台的花費寫進報告(純函式):只留代理識別、token、牆鐘;整個工作階段都算核對。已有那一行就換掉,其他一個字都不動。 */
export function withReviewUsageLine(text, usage) {
  const row = usage.unmeasured ? { unmeasured: usage.unmeasured } : { agents: usage.agents, tokens: usage.tokens, wallMinutes: usage.wallMinutes }
  const kept = String(text).split('\n').filter((line) => !REVIEW_USAGE_LINE.test(line)).join('\n').replace(/\n*$/, '')
  return `${kept}\n\n<!-- ${REVIEW_USAGE_MARK}: ${JSON.stringify(row)} -->\n`
}
const reviewUsageShapeOk = (row) => Array.isArray(row?.agents) && row.agents.length > 0 && row.agents.every((id) => typeof id === 'string' && id)
  && [...TOKEN_FIELDS, 'total', 'fresh'].every((field) => Number.isInteger(row.tokens?.[field]) && row.tokens[field] >= 0)
  && row.tokens.total === TOKEN_FIELDS.reduce((sum, field) => sum + row.tokens[field], 0) && row.tokens.total > 0
  && row.tokens.fresh === row.tokens.input + row.tokens.output + row.tokens.cacheWrite
  && (row.wallMinutes === null || (Number.isFinite(row.wallMinutes) && row.wallMinutes >= 0))
/**
 * 一包的核對花費(純函式;merge-point --apply 寫進那一包的列 review.usage)。reports = [{ label, text }],每份恰好一行、形狀對才算量到;
 * 有一份沒帶、寫了兩行、讀不出來或自己寫了量不到、或兩份是同一個工作階段而且時間只重疊一部分 → { unmeasured: 指名那一份的理由 },不拿其他份的數字當全部,也不當成 0。
 */
export function reviewUsageOf(reports) {
  const bad = []
  const rows = []
  for (const { label, text } of reports) {
    const found = String(text ?? '').split('\n').map((line) => REVIEW_USAGE_LINE.exec(line.replace(/\r$/, ''))?.[1]).filter((json) => json !== undefined)
    let row = null
    try { row = found.length === 1 ? JSON.parse(found[0]) : null } catch { row = null }
    if (!found.length) bad.push(`${label}:沒帶核對花費(核對那一台沒對報告跑 --usage-for)`)
    else if (found.length > 1) bad.push(`${label}:核對花費寫了 ${found.length} 行`)
    else if (typeof row?.unmeasured === 'string' && row.unmeasured.trim().length >= 6) bad.push(`${label}:${row.unmeasured.trim()}`)
    else if (!reviewUsageShapeOk(row)) bad.push(`${label}:核對花費那一行的形狀不對(要由 --usage-for 寫,不手填)`)
    // 同一段核對寫進兩份報告(識別、時間段、數字都一樣)→ 只算一次
    else if (!rows.some((seen) => JSON.stringify([seen.agents, seen.tokens]) === JSON.stringify([row.agents, row.tokens]))) rows.push({ ...row, label })
  }
  if (!reports.length) return { unmeasured: '沒有規格核對報告' }
  // 同一個人的兩份報告時間段只重疊一部分 → 加起來會重複算,記量不到
  const spans = rows.map((row) => spansOf(row.agents, null, null))
  spans.forEach((later, i) => spans.slice(0, i).forEach((earlier, j) => {
    if (later.some((b) => earlier.some((a) => a.base === b.base && !spansApart(a, b)))) bad.push(`${rows[j].label}、${rows[i].label}:同一個工作階段的核對時間重疊,相加會重複算`)
  }))
  if (bad.length) return { unmeasured: bad.join(';') }
  const walls = rows.map((row) => row.wallMinutes)
  return {
    agents: [...new Set(rows.flatMap((row) => row.agents))],
    tokens: Object.fromEntries([...TOKEN_FIELDS, 'total', 'fresh'].map((field) => [field, rows.reduce((sum, row) => sum + row.tokens[field], 0)])),
    wallMinutes: walls.includes(null) ? null : Math.round(walls.reduce((sum, value) => sum + value, 0) * 100) / 100,
  }
}
/**
 * 核對者在別的工作階段時,把報告帶來的花費併進那一包(純函式;--record 用)。只看有核對報告的包(alignments 那一列 review.reports > 0):
 *   量得到 → tokens、roles.review、perRole.review 加上去(分類算只讀),預算照合計重判(草稿 budget 的代理數本來就含核對者);
 *   量不到、或報告記的就是實作者 / 協調者那個工作階段(分不出核對花多少)→ 只回理由,呼叫端寫 reviewUnmeasured;
 *   這一包已經從同一個工作階段讀到核對代理 → 不動(同一支不加兩次)。
 * 這台與草稿都沒有實作花費的包 → 只帶核對的數字,實作照舊寫量不到。回 { groups, reasons(包 → 核對量不到的理由) }。
 */
export function addReviewUsage({ groups, ledger, version, packageNames, coordinatorSession = null, budgets = new Map() }) {
  const entry = version && Array.isArray(ledger?.alignments) ? ledger.alignments.filter((item) => item?.version === version).at(-1) : null
  const reasons = {}
  const out = [...groups]
  for (const name of packageNames) {
    const review = entry?.packages?.find((row) => row.pkg === name)?.review
    if (!(review?.reports > 0)) continue
    const index = out.findIndex((group) => group.name === name)
    const group = index < 0 ? null : out[index]
    const usage = review.usage ?? { unmeasured: '合回當時的工具還沒讀核對花費' }
    const known = new Set([...(group?.agents ?? []), ...(coordinatorSession ? [coordinatorSession] : [])].map(bareId))
    const shared = !usage.unmeasured && usage.agents.some((id) => known.has(bareId(id)))
    if (usage.unmeasured || shared) {
      if (!(group?.roles?.review > 0)) reasons[name] = usage.unmeasured?.replace(/(?:[\w.~-]*\/)+(?=[\w.-]+\.md:)/g, '') ?? '報告記的是實作者或協調者那個工作階段,分不出核對花多少' // 報告只留檔名:帳本公開,資料夾是交接夾
      continue
    }
    const { agents, tokens } = usage
    const reviewed = { ...(group?.perRole?.review ?? {}), fresh: (group?.perRole?.review?.fresh ?? 0) + tokens.fresh, total: (group?.perRole?.review?.total ?? 0) + tokens.total }
    if (!group) {
      out.push({ name, agents, tokens: { ...tokens }, wallMinutes: usage.wallMinutes, roles: { implement: 0, review: agents.length }, perRole: { implement: { fresh: 0, total: 0 }, review: reviewed }, split: { product: 0, tool: 0, readOnly: tokens.fresh }, backlog: [], models: [], stops: {}, preToolStops: null, errors: [], budget: budgets.get(name) ?? null, judgement: { over: [], unmeasured: ['transcript'] } })
      continue
    }
    const sum = Object.fromEntries([...TOKEN_FIELDS, 'total', 'fresh'].map((field) => [field, group.tokens[field] + tokens[field]]))
    out[index] = { ...group, agents: [...group.agents, ...agents], tokens: sum, roles: { ...group.roles, review: group.roles.review + agents.length }, perRole: { ...group.perRole, review: reviewed },
      split: group.split ? { ...group.split, readOnly: group.split.readOnly + tokens.fresh } : null, judgement: judgeBudget({ budget: group.budget, tokens: sum, wallMinutes: group.wallMinutes }) }
  }
  return { groups: out, reasons }
}
/** 派工預算自動補只從這一天記的合回點起(更早的不追補)。 */
export const DRAFT_BUDGET_FILL_FROM = '2026-12-22'
/**
 * 帳本裡先前沒對到預算的包,用後來才進 alignments 的草稿補(純函式;G-31:同一次合回先 --record 後 --apply、或下一包才交草稿時會漏)。
 * 只碰 DRAFT_BUDGET_FILL_FROM 起記的筆(更早的空格不追補)、budget 是 null 的;補了就重判超預算、拿掉 unmeasured 裡的 budget。沒有草稿的照舊是量不到。回 { next, filled }。
 */
export function fillDraftBudgets(ledger, version, since = DRAFT_BUDGET_FILL_FROM) {
  const budgets = draftBudgetsOf(ledger, version)
  const filled = []
  const merges = (ledger?.merges ?? []).map((merge) => (merge?.version !== version || String(merge.at ?? '') < since ? merge : { ...merge, packages: merge.packages.map((pkg) => {
    const budget = pkg.budget === null || pkg.budget === undefined ? budgets.get(pkg.name) : null
    if (!budget) return pkg
    filled.push(`${merge.id}/${pkg.name}`)
    const judged = pkg.tokens ? judgeBudget({ budget, tokens: { ...pkg.tokens, fresh: pkg.tokens.fresh ?? pkg.tokens.input + pkg.tokens.output + pkg.tokens.cacheWrite, total: pkg.tokens.total ?? TOKEN_FIELDS.reduce((sum, field) => sum + pkg.tokens[field], 0) }, wallMinutes: pkg.wallMinutes }) : null
    return { ...pkg, budget, over: judged?.over ?? pkg.over, unmeasured: judged ? [...judged.unmeasured, ...pkg.unmeasured.filter((item) => item !== 'budget' && !judged.unmeasured.includes(item))] : pkg.unmeasured.filter((item) => item !== 'budget') }
  }) }))
  return { next: { ...ledger, merges }, filled }
}

/**
 * 帳本裡先記帳、草稿花費後來才進 alignments 的包,用那一份補花費(純函式;BL-338:先 --record 後 --apply 時整包記成量不到,治理佔比整版跟著量不到)。
 * 只補沒有花費的(寫過補不回、草稿後來卻帶來的,以量到的為準、拿掉理由);同一版同名的包只補第一筆(同一份花費不記兩次),已經有一筆量到的就不補。補的欄與 buildMergeEntry 同一支算,
 * 核對花費也一樣(addReviewUsage),必修數、退回重做不動;草稿寫明沒帶的,把那個理由寫進去、不留空。回 { next, filled, left(alignments 有花費、卻不在這一版任何一筆合回點裡的包名 —— 那段花費沒有算進去) }。
 */
export function fillDraftUsage(ledger, version) {
  const budgets = draftBudgetsOf(ledger, version)
  const { groups, reasons } = draftUsageOf(ledger, version, budgets)
  const own = (ledger?.merges ?? []).filter((merge) => version && merge?.version === version)
  const done = new Set(own.flatMap((merge) => merge.packages.filter((pkg) => pkg.tokens && pkg.roles?.implement !== 0).map((pkg) => pkg.name)))
  const filled = []
  const merges = (ledger?.merges ?? []).map((merge) => (!own.includes(merge) || merge.unmeasured?.transcript ? merge : { ...merge, packages: merge.packages.map((pkg) => {
    const group = pkg.tokens || done.has(pkg.name) ? null : groups.find((item) => item.name === pkg.name)
    if (!group) return !pkg.tokens && !pkg.usageUnmeasured && reasons[pkg.name] ? { ...pkg, usageUnmeasured: reasons[pkg.name] } : pkg
    done.add(pkg.name)
    filled.push(`${merge.id}/${pkg.name}`)
    // 核對花費跟 --record 走同一支:報告沒帶 → 核對那一格寫量不到,不記 0
    const reviewed = addReviewUsage({ groups: [group], ledger, version, packageNames: [pkg.name], coordinatorSession: merge.coordinator?.session ?? null, budgets })
    const [row] = buildMergeEntry({ groups: reviewed.groups, reviewReasons: reviewed.reasons, packageNames: [pkg.name], requiredFixes: {} }).entry.packages
    const { requiredFixes: _fixes, ...usage } = row
    const { usageUnmeasured: _reason, reviewUnmeasured: _review, ...kept } = pkg
    return { ...kept, ...usage, budget: pkg.budget ?? usage.budget }
  }) }))
  const names = new Set(own.flatMap((merge) => merge.packages.map((pkg) => pkg.name)))
  return { next: { ...ledger, merges }, filled, left: groups.map((group) => group.name).filter((name) => !names.has(name)) }
}

/**
 * 花費量到、只有分類量不到的包,用同一份對話紀錄重讀的分類補(純函式;分類的判法修好之後用)。groupsOf(merge) = 那一筆的時間窗重讀出來的各包。
 * 四項 token 與代理逐字相同才補 —— 不同 = 不是同一份讀數,不拿來湊。只讀到核對那一支的包不補(defense-health implementUnread):補出來的「產品類 0」是沒讀到實作,不是沒做產品。回 { next, filled }。
 */
export function fillSplits(ledger, groupsOf) {
  const filled = []
  const merges = (ledger?.merges ?? []).map((merge) => ({ ...merge, packages: merge.packages.map((pkg) => {
    if (!pkg.tokens || pkg.split || implementUnread(pkg)) return pkg
    const group = groupsOf(merge)?.find((item) => item.name === pkg.name)
    if (!group?.split || group.errors.length || !TOKEN_FIELDS.every((field) => group.tokens[field] === pkg.tokens[field]) || [...group.agents].sort().join() !== [...pkg.agents].sort().join()) return pkg
    filled.push(`${merge.id}/${pkg.name}`)
    return { ...pkg, split: group.split }
  }) }))
  return { next: { ...ledger, merges }, filled }
}

/**
 * 事後寫一包的花費為什麼補不回(純函式;--usage-unmeasured)。notes = [`<合回點>/<包>,…:<理由>`]。只收實作那一支沒讀到的包(沒有花費,或只讀到核對者);
 * 實作量到的、已經寫過別的理由的不覆寫。數字一個都不碰。回 { next, noted, problems }。
 */
export function noteUsageUnmeasured(ledger, notes) {
  const reasons = new Map()
  const problems = []
  for (const text of notes) {
    const at = String(text === true ? '' : text).indexOf(':')
    const keys = at < 0 ? [] : String(text).slice(0, at).split(',').map((item) => item.trim()).filter(Boolean)
    const reason = at < 0 ? '' : String(text).slice(at + 1).trim()
    if (!keys.length || !isReason(reason)) { problems.push(`--usage-unmeasured=${text === true ? '' : text}:要寫成 <合回點>/<包>,…:<理由,至少 6 個字>`); continue }
    for (const key of keys) {
      if (reasons.has(key)) problems.push(`「${key}」給了兩個理由`)
      reasons.set(key, reason)
    }
  }
  const noted = []
  const seen = new Set()
  const merges = (ledger?.merges ?? []).map((merge) => ({ ...merge, packages: merge.packages.map((pkg) => {
    const key = `${merge.id}/${pkg.name}`
    const reason = reasons.get(key)
    if (!reason) return pkg
    seen.add(key)
    if (pkg.tokens && pkg.roles?.implement !== 0) problems.push(`「${key}」的實作花費已經量到,不能又寫量不到`)
    else if (pkg.usageUnmeasured && pkg.usageUnmeasured !== reason) problems.push(`「${key}」已經有理由(${pkg.usageUnmeasured}),不覆寫`)
    else if (!pkg.usageUnmeasured) noted.push(key)
    return { ...pkg, usageUnmeasured: reason }
  }) }))
  for (const key of reasons.keys()) if (!seen.has(key)) problems.push(`帳本沒有「${key}」這一包`)
  return { next: { ...ledger, merges }, noted, problems }
}

/** 只看派工 prompt 開頭這麼多字:後文常引用別包的名字(例「src 包也在改 …」),會認錯。 */
const PROMPT_HEAD = 600
const NAME = '([A-Za-z][\\w.-]*)'

/**
 * 一包做的是哪幾項待辦(純函式):派工 prompt 裡 `backlog.mjs --brief BL-… ` 列的編號(規格基準就是這一行,BRIEF-COMMON);
 * 沒有那一行才取 prompt 開頭 PROMPT_HEAD 字裡的 BL 編號(後文常引用別項)。讀不到 = [](治理佔比把那一包算「其餘」,不猜)。
 */
export function backlogIdsOf(promptText) {
  const text = String(promptText ?? '')
  const brief = /backlog\.mjs\s+--brief((?:\s+BL-\d{3,})+)/.exec(text)
  return [...new Set((brief ? brief[1] : text.slice(0, PROMPT_HEAD)).match(/BL-\d{3,}/g) || [])].sort()
}

/**
 * 派工 prompt / 父代理 / 子代理說明 → { name, source };都認不出 = { name: null, source: null }。純函式。依序(先命中的算):
 *   1. prompt 開頭「包名 X」             2. prompt 開頭「「X」包」          3. prompt 開頭「X 包的 / X 包實作者 / X 包核對者」
 *   4. fork(meta.json 有 parentAgentId)跟父代理的包
 *   5. 說明「X: …」/「X review: …」/「X package …」/「(Fable )spec review of X」/「X … implementer|reviewer」(X 是小寫開頭的一個字)
 * 規則來自 0.1.0-beta.161 這個 session 57 支子代理的實際寫法;認不出的不猜(協調者層的調查 / 查證代理本來就沒有包)。
 */
export function packageOf(promptText, description, parentPackage = null) {
  const head = String(promptText ?? '').slice(0, PROMPT_HEAD)
  const fromPrompt = new RegExp(`包名\\s*[:\\uFF1A]?\\s*${NAME}`).exec(head) ?? new RegExp(`「${NAME}」包`).exec(head) ?? new RegExp(`(?:^|[\\s,\\uFF0C。、])${NAME}\\s*包(?:的|實作者|核對者|再驗者)`).exec(head)
  if (fromPrompt) return { name: fromPrompt[1].replace(/[.,]+$/, ''), source: 'prompt' }
  if (parentPackage) return { name: parentPackage, source: 'parent' }
  const text = String(description ?? '')
  const match = /^\s*([a-z][\w.-]*)(?:\s+review)?\s*[:\uFF1A]/.exec(text) ?? /^\s*([A-Za-z][\w.-]*) package\b/i.exec(text)
    ?? /^\s*(?:Fable )?spec review of ([A-Za-z][\w.-]*)/i.exec(text) ?? /^\s*([a-z][\w.-]*)\b.*\b(?:implementer|reviewer)\s*$/.exec(text)
  return match ? { name: match[1], source: 'description' } : { name: null, source: null }
}

/**
 * 這支代理是核對(規格核對 / 再驗 / 稽核)還是實作。純函式;數「核對幾輪」與實作 / 核對各自的花費用,不參與預算判定。
 * 依序:派工 prompt 開頭「你是…實作者 / 核對者 / 再驗者」→ fork 跟父代理 → 說明關鍵字(implementer 先於 review / audit;
 * 說明「trig2b: deep audit triggers」是實作者,只看說明會因 audit 判成核對)→ 預設實作。
 */
export function roleOf(description, promptText, parentRole = null) {
  const head = String(promptText ?? '').slice(0, PROMPT_HEAD)
  const said = /你是[^\n]{0,80}?(實作者|核對者|再驗者)/.exec(head)
  if (said) return said[1] === '實作者' ? 'implement' : 'review'
  if (parentRole) return parentRole
  const text = String(description ?? '')
  if (/implementer\b/i.test(text)) return 'implement'
  return /\bspec review(?:er)?\b|\breview(?:er)?\s*:|\breview of\b|re-verification|\baudit\b|^\s*verify\b/i.test(text) ? 'review' : 'implement'
}

/**
 * 一支代理的花費算產品類還是工具類(4.2「浪費的分類」;11-20 那次的切法沒有留在 repo,這是重新定義的切法,AI 推導):
 * 寫過任何一個「預覽看得見的檔」(scripts/tools/release-orchestrator.mjs 的 PRODUCT_VISIBLE,發版同意也用這一份)= product;
 * 只寫了別的檔 = tool;一個檔都沒寫 = read-only(核對、調查)。路徑是絕對路徑(各包 clone 不同),逐段剝前綴比。純函式。
 */
export function categoryOf(touched, productPatterns, bashWrote = false) {
  if (!touched?.length) return bashWrote ? 'unknown' : 'read-only'
  const suffixes = (path) => String(path).split('/').map((_, index, parts) => parts.slice(index).join('/')).filter(Boolean)
  return touched.some((path) => suffixes(path).some((rel) => productPatterns.some((re) => re.test(rel)))) ? 'product' : 'tool'
}

/**
 * 逐行累加(同一則回覆以 id 去重、取最後一行)。since / until 只篩回覆的時間(ISO,含端點)。
 * 下面兩個選項只給測試的對照組用(證明判定表真的靠那條規則;改用參數,不改壞原始碼再載入),正式呼叫一律不傳:
 *   withdrawalRules:擋下帳的撤回規則表,預設 STOP_WITHDRAWAL_RULES。傳 {} = 拿掉撤回規則(判「撤回了請求」與「擋下後重算整回合」兩處都讀這一份)。
 *   clearReplyOnStop:舊做法「擋下就立刻清空這一則回覆」,預設 false = 延後到下一則回覆開始才清(理由見下方 replySay)。
 */
export function createUsageAccumulator({ since = null, until = null, claimed = null, withdrawalRules = STOP_WITHDRAWAL_RULES, clearReplyOnStop = false } = {}) {
  const byId = new Map()
  const order = []
  let inherited = 0
  let outside = 0
  let beforeSince = 0
  const inheritedIds = new Set()
  let ownFirstAt = null
  let ownLastAt = null
  const touched = new Set()
  let bashWrote = false
  let firstAt = null
  let lastAt = null
  let prompt = null
  // 擋下帳:每一次擋下一段,收到下一則 user 訊息(或下一次擋下)為止的回覆
  const stops = []
  const stopUuids = new Set()
  let openStop = null
  // 寫入前 hook 擋下帳(BL-501):每一次擋下一段,到擋下後第一個工具呼叫(或下一則 user 訊息)為止;工具呼叫 id → 對象
  const preToolStops = []
  const preToolKeys = new Set()
  let openPreTool = []
  // 該不該擋(BL-894):擋下後到下一則 user 訊息為止的工具呼叫與結果
  let judging = []
  const callResults = new Map()
  const guardedCalls = new Set()
  const failedHookCalls = new Set()
  const matchers = blockingPreToolMatchers()
  const callTargets = new Map()
  const callWorks = new Map()
  // BL-539:本回合送到 user 面前的文字(自上一則 user 訊息起;擋下帳有撤回規則、範圍是整回合的那一支(M12)擋下後,從那一次擋下之後重算 ——
  // 與 stop_self_audit.sh Mechanism 12 的範圍相同),以及最後一則 user 訊息(判「受理 user 剛說的發版」用)
  let turnSay = emptySay()
  // M16 的範圍:自上一則 user 訊息起的整回合,任何擋下都不重算(stop_self_audit.sh Mechanism 16 從 LAST_USER_LINE 起算)
  let userTurnSay = emptySay()
  // 「這一則回覆」(M13 的範圍):上一則 user 訊息或上一次任何一支擋下之後。擋下後不立刻清空、等下一則回覆開始才清:
  // 同一次 Stop 有好幾支 hook 一起擋時,紀錄裡是連續好幾則 hook 回饋(例 2026-12-15T06:42 先「回覆語言閘」、再 [stop:M13]),
  // 它們判的都是同一則回覆(實測:立刻清空 → 後面那支的擋下前那一段是空的、被誤記成誤擋)
  let replySay = emptySay()
  let replyStale = false
  let lastPrompt = ''
  // context 成本(BL-500):固定載入取時間窗內最新的一份;hook 依 uuid 去重(fork 抄來的父代理歷史不重算)
  const fixedLoad = { instructions: null, skills: null }
  const hookUuids = new Set()
  const hooks = []
  const toolCalls = new Set()
  let stopRuns = 0
  // 紀錄檔把結束前檢查的指令寫成「command hook」、不寫是哪一支(stop_hook_summary 認不出本 repo 的),所以另認本 repo 的標籤:擋下帶 [stop:<id>] = 那一次真的跑了
  let taggedStops = 0
  const sinceMs = since ? Date.parse(since) : null
  const untilMs = until ? Date.parse(until) : null
  const inWindow = (at) => !at || ((sinceMs === null || Date.parse(at) >= sinceMs) && (untilMs === null || Date.parse(at) <= untilMs))
  return {
    add(entry) {
      if (!entry) return
      if (entry.kind === 'prompt' && prompt === null) prompt = entry.text
      if (entry.at && !inWindow(entry.at)) { if (entry.kind === 'usage') { outside += 1; if (sinceMs !== null && Date.parse(entry.at) < sinceMs) beforeSince += 1 } }
      if (!entry.at || !inWindow(entry.at)) return
      for (const result of entry.results || []) callResults.set(result.toolUseId, result.ok)
      if (entry.kind === 'queued-human') judging = []
      if (entry.kind === 'pretool-block') {
        // fork 抄來的父代理歷史裡的擋下:別份紀錄已記過,跳過
        if (claimed?.has(`pretool:${entry.uuid}`) && !preToolKeys.has(entry.uuid)) return
        if (preToolKeys.has(entry.uuid)) return
        preToolKeys.add(entry.uuid)
        for (const block of entry.blocks) {
          const event = { at: entry.at, tool: block.tool, target: callTargets.get(block.toolUseId) ?? null, work: callWorks.get(block.toolUseId) ?? null, body: block.body, next: null, text: false, replies: new Set() }
          event.later = []
          preToolStops.push(event)
          openPreTool.push(event)
          judging.push(event)
        }
        return
      }
      if (entry.kind === 'stop') {
        // fork 抄來的父代理歷史裡的擋下:別份紀錄已記過,跳過(同 usage 的跨檔去重)
        if (claimed?.has(`stop:${entry.uuid}`) && !stopUuids.has(entry.uuid)) { openStop = null; return }
        if (stopUuids.has(entry.uuid)) return
        stopUuids.add(entry.uuid)
        if (entry.ids.length) taggedStops += 1
        openStop = { ids: entry.ids.length ? entry.ids : [UNTAGGED_STOP], at: entry.at, replies: new Set(), wrote: false, tooled: false, reads: [],
          preBlock: { ...turnSay, delivered: [...turnSay.delivered], options: [...turnSay.options] },
          preReply: { ...replySay, delivered: [...replySay.delivered], options: [...replySay.options] },
          preTurn: { ...userTurnSay, delivered: [...userTurnSay.delivered], options: [...userTurnSay.options] }, followUp: emptySay(), currentUser: lastPrompt }
        stops.push(openStop)
        // 只有範圍是「本回合、上一次同一支擋下之後」的規則(M12,沒有 scope)擋下才重算;M13 / M17 看這一則、M16 看自 user 訊息起的整回合,都不清
        if (openStop.ids.some((id) => withdrawalRules[id] && withdrawalRules[id].scope === undefined)) turnSay = emptySay()
        if (clearReplyOnStop) replySay = emptySay()
        else replyStale = true
        return
      }
      if (entry.kind === 'prompt') { openStop = null; openPreTool = []; judging = []; turnSay = emptySay(); userTurnSay = emptySay(); replySay = emptySay(); replyStale = false; lastPrompt = entry.text }
      if (firstAt === null || entry.at < firstAt) firstAt = entry.at
      if (lastAt === null || entry.at > lastAt) lastAt = entry.at
      if (entry.kind === 'stop-run' && entry.repoHook) stopRuns += 1
      if (entry.kind === 'fixed-load') {
        const slot = entry.part === 'instructions' ? 'instructions' : 'skills'
        if (!fixedLoad[slot] || entry.at >= fixedLoad[slot].at) fixedLoad[slot] = { at: entry.at, chars: entry.chars, cjk: entry.cjk, ...(entry.files ? { files: entry.files } : {}) }
      }
      if (entry.kind === 'hook') {
        const key = entry.uuid ?? `${entry.at}|${entry.call}|${entry.ms}|${entry.injected}`
        if (hookUuids.has(key) || (entry.uuid && claimed?.has(`hook:${entry.uuid}`))) return
        hookUuids.add(key)
        if (entry.failed) failedHookCalls.add(entry.call)
        hooks.push({ event: entry.event, name: entry.name, call: entry.call, ms: entry.ms, injected: entry.injected })
      }
      if (entry.kind === 'usage') {
        // 別份紀錄(先讀的主 session / 父代理)已經算過的回覆:跳過,不算花費、不算時間(fork 抄來的歷史)
        if (claimed?.has(entry.id) && !byId.has(entry.id)) { if (!inheritedIds.has(entry.id)) { inheritedIds.add(entry.id); inherited += 1 } return }
        if (!byId.has(entry.id)) order.push(entry.id)
        byId.set(entry.id, entry)
        if (openStop) {
          openStop.replies.add(entry.id)
          if (entry.touched?.length) openStop.wrote = true
          if (entry.tools?.length) openStop.tooled = true
          addSay(openStop.followUp, entry.say)
          // BL-595:擋下後讀 / 搜 / 改了哪些對象(判「補了東西」要看交付物,不只看回覆文字)
          for (const call of entry.calls || []) openStop.reads.push({ name: call.name, target: call.target })
        }
        for (const call of entry.calls || []) if (call.id) {
          const seen = callTargets.has(call.id)
          callTargets.set(call.id, call.target); callWorks.set(call.id, call.work ?? null)
          if (matchers?.some((matcher) => matcher.test(call.name))) guardedCalls.add(call.id)
          if (!seen) for (const event of judging) event.later.push({ id: call.id, name: call.name, target: call.target, work: call.work ?? null })
        }
        if (openPreTool.length) {
          for (const event of openPreTool) {
            event.replies.add(entry.id)
            if (entry.say?.text?.trim()) event.text = true
            if (entry.calls?.length) event.next = { name: entry.calls[0].name, target: entry.calls[0].target, work: entry.calls[0].work ?? null }
          }
          openPreTool = openPreTool.filter((event) => !event.next)
        }
        addSay(turnSay, entry.say)
        addSay(userTurnSay, entry.say)
        if (replyStale) { replySay = emptySay(); replyStale = false }
        addSay(replySay, entry.say)
        for (const path of entry.touched || []) touched.add(path)
        bashWrote ||= (entry.calls || []).some((call) => call.name === 'Bash' && bashWritesFiles(call.work))
        for (const toolUseId of entry.toolUseIds || []) toolCalls.add(toolUseId)
        if (ownFirstAt === null || entry.at < ownFirstAt) ownFirstAt = entry.at
        if (ownLastAt === null || entry.at > ownLastAt) ownLastAt = entry.at
      }
    },
    ids() { return [...byId.keys(), ...[...stopUuids].map((uuid) => `stop:${uuid}`), ...[...hookUuids].map((uuid) => `hook:${uuid}`), ...[...preToolKeys].map((uuid) => `pretool:${uuid}`)] },
    result() {
      const tokens = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }
      const models = new Set()
      for (const entry of byId.values()) {
        for (const field of TOKEN_FIELDS) tokens[field] += entry.usage[field]
        if (entry.model) models.add(entry.model)
      }
      tokens.total = TOKEN_FIELDS.reduce((sum, field) => sum + tokens[field], 0)
      tokens.fresh = tokens.input + tokens.output + tokens.cacheWrite
      const [from, to] = inherited ? [ownFirstAt, ownLastAt] : [firstAt, lastAt]
      const wallMinutes = from && to ? Math.round((Date.parse(to) - Date.parse(from)) / 600) / 100 : null
      // 技能執行:依第一次出現的順序,連續同一個 attributionSkill 的回覆算一次
      const skillRuns = []
      for (const id of order) {
        const entry = byId.get(id)
        const last = skillRuns[skillRuns.length - 1]
        if (!entry.skill) { if (last) last.closed = true; continue }
        if (last && !last.closed && last.skill === entry.skill) { addUsage(last.tokens, entry.usage); last.lastAt = entry.at; last.replies += 1 }
        else skillRuns.push({ skill: entry.skill, firstAt: entry.at, lastAt: entry.at, replies: 1, tokens: addUsage(emptyTokens(), entry.usage) })
      }
      const stopEvents = stops.map((stop) => ({
        ids: stop.ids, at: stop.at,
        outcome: !stop.replies.size ? 'noReply' : stop.wrote ? 'amended' : stop.tooled ? 'acted' : 'rewordOnly',
        outcomes: Object.fromEntries(stop.ids.map((id) => [id, stopOutcomeFor(id, { ...stop, replies: stop.replies.size }, withdrawalRules)])),
        fresh: [...stop.replies].reduce((sum, id) => { const usage = byId.get(id)?.usage; return usage ? sum + usage.input + usage.output + usage.cacheWrite : sum }, 0),
      }))
      // 每次呼叫的 context(input + 快取讀取 + 快取寫入;不含 output),給 context 成本讀數用
      const contexts = [...byId.values()].map((entry) => entry.usage.input + entry.usage.cacheRead + entry.usage.cacheWrite)
      const hookCatalog = preToolStops.length ? preToolHookCatalog() : []
      const preToolEvents = preToolStops.map((event) => ({
        hook: identifyPreToolHook(event.body, hookCatalog), at: event.at,
        outcome: preToolOutcomeFor({ tool: event.tool, target: event.target }, event.next, event.text),
        changed: event.next ? workChanged(event.work, event.next.work, { tool: event.tool, path: event.tool === 'Bash' ? null : event.target }) : null,
        fresh: [...event.replies].reduce((sum, id) => { const usage = byId.get(id)?.usage; return usage ? sum + usage.input + usage.output + usage.cacheWrite : sum }, 0),
        judged: judgePreToolBlock(event, event.later.map((call) => ({ ...call, ok: callResults.get(call.id) }))),
      }))
      return { replies: byId.size, inherited, outside, beforeSince, tokens, models: [...models].sort(), firstAt: from, lastAt: to, wallMinutes, prompt, touched: [...touched].sort(), bashWrote, skillRuns: skillRuns.map(({ closed, ...run }) => finishTokens(run)), stops: summarizeStops(stopEvents), preToolStops: summarizePreToolStops(preToolEvents), contextParts: { contexts, fixedLoad: { ...fixedLoad }, hooks, toolCalls: toolCalls.size, stopRuns: Math.max(stopRuns, taggedStops), guarded: matchers ? guardedCalls.size : null, hookFailed: failedHookCalls.size } }
    },
  }
}

/**
 * --since / --until 讀不讀得懂(純函式;BL-338):讀不懂的時間跟誰比都是 false → 每則回覆都算窗外、「之前」又是 0 則,
 * 會記成「從頭讀、花費 0」,讀者再把同一份紀錄前面已記的扣光。所以寫錯就不記,不猜。
 */
export function windowProblem(window) {
  const bad = ['since', 'until'].filter((key) => window?.[key] && !Number.isFinite(Date.parse(window[key])))
  return bad.length ? `${bad.map((key) => `--${key}=${window[key]}`).join('、')} 不是讀得懂的時間(寫 ISO,例如 2026-12-07T02:02:00Z)` : null
}

/**
 * 記帳時寫進帳本的 since(純函式;BL-338):給了 --since、但協調者與每支代理的紀錄在它之前一則回覆都沒有 = 其實都從頭讀起 → 記成空。
 * 讀者(lib/defense-health.mjs countLedgerReadings)看到帶 since 又沒有前一筆讀過的,會判「開頭那一段沒讀到」;不記成空,新開的工作階段接著上一個工作階段的時間記帳就會被誤判。
 * 每包跟協調者共用這個 since,所以任一支代理在它之前有回覆、或讀不到(沒有 beforeSince)→ 照寫,不宣稱從頭讀。
 */
export const wholeSince = (since, summaries) => (since && summaries.every((summary) => summary?.beforeSince === 0) ? null : since)

/** 擋下事件 → 每支一列 { blocks, amended, acted, rewordOnly, noReply, fresh }(純函式;同一次擋下有幾個標籤就記到幾支)。 */
export function summarizeStops(events) {
  const out = {}
  for (const event of events || []) {
    for (const id of event.ids) {
      const row = out[id] ?? (out[id] = { blocks: 0, amended: 0, acted: 0, rewordOnly: 0, noReply: 0, fresh: 0 })
      row.blocks += 1
      row[event.outcomes?.[id] ?? event.outcome] += 1
      row.fresh += event.fresh
    }
  }
  return out
}

/** 兩份擋下帳相加(純函式;依包彙總、跨合回點彙總用)。 */
export function mergeStops(...tables) {
  const out = {}
  for (const table of tables) for (const [id, row] of Object.entries(table || {})) {
    const into = out[id] ?? (out[id] = { blocks: 0, amended: 0, acted: 0, rewordOnly: 0, noReply: 0, fresh: 0 })
    for (const field of ['blocks', ...STOP_OUTCOMES, 'fresh']) into[field] += Number.isFinite(row?.[field]) ? row[field] : 0
  }
  return out
}

const emptyTokens = () => ({ input: 0, output: 0, cacheRead: 0, cacheWrite: 0 })
function addUsage(tokens, usage) { for (const field of TOKEN_FIELDS) tokens[field] += usage[field]; return tokens }
function finishTokens(run) {
  const tokens = { ...run.tokens, total: TOKEN_FIELDS.reduce((sum, field) => sum + run.tokens[field], 0), fresh: run.tokens.input + run.tokens.output + run.tokens.cacheWrite }
  return { ...run, tokens, wallMinutes: Math.round((Date.parse(run.lastAt) - Date.parse(run.firstAt)) / 600) / 100 }
}

/**
 * 技能一次執行的花費(純函式)。runs = 各份紀錄的 skillRuns,各帶 { agent, isMain };主 session 的每一段 = 一次執行,
 * 子代理的段若同一支技能、開始時間落在主 session 某一段之內 → 併進那一次(技能途中派出的子代理);落不進 = 自己算一次。
 * estimates = { 技能: 清單 costSeconds }(failure-class-registry.json 的 skill:<名> 列,粗估)。
 */
export function skillExecutions(runs, estimates = {}) {
  const main = runs.filter((run) => run.isMain).map((run) => ({ skill: run.skill, firstAt: run.firstAt, lastAt: run.lastAt, wallMinutes: run.wallMinutes, tokens: { ...run.tokens }, agents: [run.agent], subagentTokens: emptyTokens() }))
  const executions = [...main]
  for (const run of runs.filter((item) => !item.isMain)) {
    const host = main.find((item) => item.skill === run.skill && run.firstAt >= item.firstAt && run.firstAt <= item.lastAt)
    if (host) { addUsage(host.subagentTokens, run.tokens); host.agents.push(run.agent) }
    else executions.push({ skill: run.skill, firstAt: run.firstAt, lastAt: run.lastAt, wallMinutes: run.wallMinutes, tokens: { ...run.tokens }, agents: [run.agent], subagentTokens: emptyTokens() })
  }
  return executions.map((item) => {
    const all = addUsage(addUsage(emptyTokens(), item.tokens), item.subagentTokens)
    const fresh = all.input + all.output + all.cacheWrite
    const estimate = Number.isFinite(estimates[item.skill]) ? estimates[item.skill] : null
    return { ...item, fresh, total: fresh + all.cacheRead, seconds: Math.round(item.wallMinutes * 60), estimateSeconds: estimate }
  }).sort((a, b) => a.firstAt.localeCompare(b.firstAt))
}

/** 預算對實際(純函式):over = 超過的項目;unmeasured = 預算或實際讀不到的項目(不當成沒超)。 */
export function judgeBudget({ budget, tokens, wallMinutes }) {
  if (!budget) return { over: [], unmeasured: ['budget'], budget: null }
  const over = []
  const unmeasured = []
  const spent = tokens?.[budget.metric === 'total' ? 'total' : 'fresh']
  if (budget.tokens === null || !Number.isFinite(spent)) unmeasured.push('tokens')
  else if (spent > budget.tokens) over.push('tokens')
  if (budget.wallMinutes === null || wallMinutes === null) unmeasured.push('wall')
  else if (wallMinutes > budget.wallMinutes) over.push('wall')
  return { over, unmeasured, budget }
}

async function readTranscript(file, window, claimed = null) {
  const accumulator = createUsageAccumulator({ ...window, claimed })
  const input = createReadStream(file, { encoding: 'utf8' })
  for await (const line of createInterface({ input, crlfDelay: Infinity })) accumulator.add(parseTranscriptLine(line))
  if (claimed) for (const id of accumulator.ids()) claimed.add(id)
  return accumulator.result()
}

/** 子代理紀錄旁的 meta.json(說明、模型);讀不到 = {}。 */
function readMeta(file) {
  const meta = file.replace(/\.jsonl$/, '.meta.json')
  try { return existsSync(meta) ? JSON.parse(readFileSync(meta, 'utf8')) : {} } catch { return {} }
}

/** 讀一份紀錄 → 一列代理(含包名、角色、待辦、模型)。派工預算不在這裡讀(只住草稿 → 合回點帳本 alignments,draftBudgetsOf)。讀不到 = { error }。 */
export async function readAgent(file, window = {}, productPatterns = [], { claimed = null, parents = new Map() } = {}) {
  let real
  try { real = realpathSync(file) } catch (error) { return { file, error: `讀不到:${error.message}` } }
  const meta = readMeta(real)
  let summary
  try { summary = await readTranscript(real, window, claimed) } catch (error) { return { file, error: `讀不到:${error.message}` } }
  const parent = meta.parentAgentId ? parents.get(String(meta.parentAgentId).replace(/^agent-/, '')) ?? null : null
  const pkg = packageOf(summary.prompt, meta.description, parent?.package ?? null)
  const id = basename(real).replace(/\.jsonl$/, '').replace(/^agent-/, '')
  const agent = {
    file: real, id, parentId: meta.parentAgentId ?? null, description: meta.description ?? null,
    package: pkg.name, packageSource: pkg.source, role: roleOf(meta.description, summary.prompt, parent?.role ?? null),
    backlog: (() => { const own = backlogIdsOf(summary.prompt); return own.length ? own : parent?.backlog ?? [] })(), stops: summary.stops, preToolStops: summary.preToolStops,
    replies: summary.replies, inherited: summary.inherited, beforeSince: summary.beforeSince, skillRuns: summary.skillRuns,
    tokens: summary.tokens, models: summary.models, category: categoryOf(summary.touched, productPatterns, summary.bashWrote),
    firstAt: summary.firstAt, lastAt: summary.lastAt, wallMinutes: summary.wallMinutes,
  }
  // context 成本的原料(每次呼叫的 context 陣列等;--json 不印,只交 summarizeContextCost)
  Object.defineProperty(agent, 'contextParts', { value: summary.contextParts, enumerable: false })
  // 時間窗外才有回覆 = 不屬於這一段(不列);整份都沒有回覆帶 usage = 讀不到花費(量不到,不當成 0)
  if (!summary.replies && summary.outside) agent.outsideWindow = true
  else if (!summary.replies) agent.error = '0 則回覆帶 usage —— 證明不了這份紀錄讀得到花費,不當成 0'
  return agent
}

/**
 * 依包彙總(純函式)。同一包的多支代理(實作、核對、修正)token 相加,牆鐘取最早到最晚。
 * 預算 = budgets(Map 包名 → 草稿的派工預算;draftBudgetsOf)裡那一包的那一份,沒有 = null(量不到);不從派工 prompt 猜(BL-338 G-04)。
 * perRole.<實作|核對> 各記花費與模型(BL-279 G-14:核對那一輪是哪個模型做的,從那一個角色的代理回覆 message.model 讀)。
 */
export function groupByPackage(agents, { budgets = new Map() } = {}) {
  const groups = new Map()
  for (const agent of agents) {
    const name = agent.package ?? '(沒有包名)'
    const group = groups.get(name) ?? { name, agents: [], roles: { implement: 0, review: 0 }, tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0, fresh: 0 }, firstAt: null, lastAt: null, errors: [], backlog: [], models: [], stops: {} }
    group.agents.push(agent.id)
    group.backlog = [...new Set([...group.backlog, ...(agent.backlog || [])])].sort()
    group.models = [...new Set([...group.models, ...(agent.models || [])])].sort()
    group.stops = mergeStops(group.stops, agent.stops)
    group.preToolStops = mergePreToolStops(group.preToolStops, agent.preToolStops)
    group.preToolNotRun = group.agents.length === 1 ? agent.preToolNotRun ?? null : addNotRun(group.preToolNotRun, agent.preToolNotRun)
    group.roles[agent.role === 'review' ? 'review' : 'implement'] += 1
    group.perRole ??= { implement: { fresh: 0, total: 0, models: [] }, review: { fresh: 0, total: 0, models: [] } }
    group.split ??= { product: 0, tool: 0, readOnly: 0 }
    const role = agent.role === 'review' ? 'review' : 'implement'
    group.perRole[role].fresh += agent.tokens?.fresh ?? 0
    group.perRole[role].total += agent.tokens?.total ?? 0
    group.perRole[role].models = [...new Set([...group.perRole[role].models, ...(agent.models || [])])].sort()
    const bucket = agent.category === 'product' ? 'product' : agent.category === 'tool' ? 'tool' : 'readOnly'
    group.split[bucket] += agent.tokens?.fresh ?? 0
    if (agent.category === 'unknown') group.splitUnknown = true
    if (agent.error) group.errors.push(`${agent.id}:${agent.error}`)
    for (const field of [...TOKEN_FIELDS, 'total', 'fresh']) group.tokens[field] += agent.tokens?.[field] ?? 0
    if (agent.firstAt && (!group.firstAt || agent.firstAt < group.firstAt)) group.firstAt = agent.firstAt
    if (agent.lastAt && (!group.lastAt || agent.lastAt > group.lastAt)) group.lastAt = agent.lastAt
    groups.set(name, group)
  }
  return [...groups.values()].map(({ splitUnknown, ...group }) => {
    if (splitUnknown) group.split = null // 有一支用指令改檔、讀不到檔名 → 整包分類量不到(不歸只讀)
    const budget = budgets.get(group.name) ?? null
    const wallMinutes = group.firstAt && group.lastAt ? Math.round((Date.parse(group.lastAt) - Date.parse(group.firstAt)) / 600) / 100 : null
    return { ...group, wallMinutes, budget, judgement: judgeBudget({ budget, tokens: group.tokens, wallMinutes }) }
  }).sort((a, b) => a.name.localeCompare(b.name))
}

/** 子代理紀錄的資料夾(主 session `<x>.jsonl` → `<x>/subagents`)。 */
export function subagentFiles(sessionFile) {
  const dir = join(dirname(sessionFile), basename(sessionFile).replace(/\.jsonl$/, ''), 'subagents')
  if (!existsSync(dir)) return []
  // 父代理先讀(spawnDepth 小的先):跨檔去重時先讀到的那份算,fork 抄來的歷史歸父代理
  const depth = (file) => { const meta = readMeta(file); return Number.isFinite(meta.spawnDepth) ? meta.spawnDepth : meta.parentAgentId ? 99 : 0 }
  return readdirSync(dir).filter((name) => /^agent-.+\.jsonl$/.test(name)).map((name) => join(dir, name))
    .map((file) => ({ file, depth: depth(file) })).sort((a, b) => a.depth - b.depth || a.file.localeCompare(b.file)).map((item) => item.file)
}

export { MERGE_PACKAGE_TRAILER, packageTrailersOf, packageTrailerCommits } from '../lib/defense-health.mjs'

/**
 * 一個合回點涵蓋的合回(純函式;--record 用):merge commit(branchMergeCommits)+ 帶包名尾行的 commit(packageTrailerCommits),
 * 交給 lib/defense-health.mjs mergePointCovers 去掉前面已記過的。任一份讀不到 = covers null(量不到,不寫)。
 * byTrailer = 這一筆裡靠尾行涵蓋的那幾個 [{ sha, packages }](讀者據此知道哪幾個不是 merge commit、合回的是哪幾包)。
 */
export function mergePointCoverage(ledger, merges, trailers = []) {
  if (!Array.isArray(merges) || !Array.isArray(trailers)) return { covers: null, byTrailer: [] }
  const integrations = [...merges, ...trailers]
  const covers = mergePointCovers(ledger, integrations)
  const fresh = new Set(covers)
  return { covers, byTrailer: integrations.filter((commit) => commit.packages?.length && fresh.has(commit.sha)).map(({ sha, packages }) => ({ sha, packages })) }
}

/** 量不到的理由要看得出為什麼量不到(至少 6 個字;同 merge-point.mjs manifest 的 noReport / localChecksWaiver 理由門檻)。 */
const isReason = (value) => typeof value === 'string' && value.trim().length >= 6

/** 必修數(BL-773):≥ 0 的整數,或明寫量不到(null + 理由)。兩者擇一 —— 沒理由的 null 是漏填,有數又寫量不到是矛盾。 */
export function requiredFixesProblems(pkg, at) {
  const counted = Number.isInteger(pkg?.requiredFixes) && pkg.requiredFixes >= 0
  const reason = pkg?.requiredFixesUnmeasured
  if (counted) return reason === undefined ? [] : [`${at}:必修數已經是 ${pkg.requiredFixes},不能又寫 requiredFixesUnmeasured`]
  if (pkg?.requiredFixes === null && isReason(reason)) return []
  return [`${at}.requiredFixes 要是 ≥ 0 的整數(必修數,協調者合回步驟填);查不到可核實的數就寫 --required-fixes-unmeasured=<包>:<理由,至少 6 個字>(記量不到,不寫 0、不猜)`]
}

/** 退回重做幾次(G-22;檔頭「退回重做幾次」):沒有這一欄 = 這一欄之前的筆;有就要是 ≥ 0 的整數,或 null + 理由。 */
export function returnsProblems(pkg, at) {
  if (pkg?.returns === undefined && pkg?.returnsUnmeasured === undefined) return []
  const counted = Number.isInteger(pkg.returns) && pkg.returns >= 0
  return counted ? (pkg.returnsUnmeasured === undefined ? [] : [`${at}:退回重做已經是 ${pkg.returns} 次,不能又寫 returnsUnmeasured`])
    : pkg.returns === null && isReason(pkg.returnsUnmeasured) ? [] : [`${at}.returns 要是 ≥ 0 的整數,或 null 加 returnsUnmeasured: <理由,至少 6 個字>(量不到不寫 0)`]
}

/** --returns=<包:數,…> → { counts: { 包: 數 }, problems }(純函式)。 */
export function returnCountsOf(text, packageNames) {
  const counts = {}
  const problems = []
  for (const pair of String(text === true ? ':' : text ?? '').split(',').map((item) => item.trim()).filter(Boolean)) {
    const [, name, count] = /^([^:]*):(\d+)$/.exec(pair) ?? []
    if (name === undefined) problems.push(`--returns 的「${pair}」要寫成 <包>:<≥ 0 的整數>;不知道就不要給(會記量不到)`)
    else if (!packageNames.includes(name)) problems.push(`--returns 的「${name}」不在這一筆的包裡(${packageNames.join('、')})`)
    else counts[name] = Number(count)
  }
  return { counts, problems }
}

/**
 * 這一筆每一包退回重做幾次(純函式;檔頭「退回重做幾次」)。counts = --returns;requiredFixes = { 包: 必修數 }。
 * 同一版前一筆已經合過這一包、草稿的列又沒有更新(row.at 不晚於那一筆的 at)→ 那個數是前一筆的,不重算第二次。
 * 回 { 包: { returns: 數 } 或 { returns: null, returnsUnmeasured: 理由 } }。
 */
export function packageReturnsOf({ ledger, version, packageNames, counts = {}, requiredFixes = {} }) {
  const rows = (version && Array.isArray(ledger?.alignments) ? ledger.alignments.filter((item) => item?.version === version).at(-1)?.packages : null) ?? []
  return Object.fromEntries(packageNames.map((name) => {
    if (name in counts) return [name, { returns: counts[name] }]
    const row = rows.find((item) => item?.pkg === name)
    const earlier = (ledger?.merges ?? []).findLast((merge) => merge?.version === version && merge.packages?.some((pkg) => pkg.name === name))
    const reason = !row ? '這一包的草稿沒進包 × 目標表,也沒給 --returns'
      : row.returns === undefined ? '交件草稿沒寫退回重做幾次(returns),也沒給 --returns'
        : row.returns.unmeasured ? row.returns.unmeasured
          : earlier && !(Date.parse(row.at) > Date.parse(earlier.at)) ? `草稿上的次數屬於前一筆「${earlier.id}」,這一次沒有新草稿`
            : row.returns.count === 0 && requiredFixes[name] > 0 ? `草稿寫 0 次,但核對有 ${requiredFixes[name]} 條必修(草稿是退回前寫的,或協調者自己改掉);用 --returns 指定` : null
    return [name, reason ? { returns: null, returnsUnmeasured: reason } : { returns: row.returns.count }]
  }))
}

/** 整筆沒有對話紀錄(BL-773):unmeasured.transcript 有理由時,協調者與每一包的花費都要是 null(不得混進別的 session 的讀數)。 */
function transcriptUnmeasuredProblems(merge, where) {
  if (merge?.unmeasured === undefined) return []
  const errors = []
  if (!isReason(merge.unmeasured?.transcript)) errors.push(`${where}.unmeasured 要是 { transcript: <對話紀錄為什麼讀不到,至少 6 個字> }`)
  if (merge.coordinator !== null) errors.push(`${where}:寫了 unmeasured.transcript(沒有對話紀錄),coordinator 要是 null(不拿別的 session 代替)`)
  for (const pkg of merge?.packages ?? []) if (pkg?.tokens !== null || !pkg?.unmeasured?.includes?.('transcript')) errors.push(`${where} 的 ${pkg?.name}:寫了 unmeasured.transcript,花費要是 null、unmeasured 要含 transcript`)
  return errors
}

/** --required-fixes 與 --required-fixes-unmeasured → { fixes: { 包: 數 }, unmeasured: { 包: 理由 }, problems }(純函式)。 */
export function requiredFixesOf({ counts = '', unmeasured = [], packageNames }) {
  const fixes = {}
  const reasons = {}
  const problems = []
  for (const pair of String(counts === true ? '' : counts).split(',').map((item) => item.trim()).filter(Boolean)) {
    const [name, count] = pair.split(':').map((item) => item?.trim())
    if (!packageNames.includes(name)) problems.push(`--required-fixes 的「${name}」不在這一筆的包裡(${packageNames.join('、')})`)
    else if (!/^\d+$/.test(count ?? '')) problems.push(`--required-fixes 的「${pair}」要寫成 <包>:<≥ 0 的整數>;查不到就用 --required-fixes-unmeasured=<包>:<理由>`)
    else fixes[name] = Number(count)
  }
  for (const text of unmeasured) {
    const at = String(text === true ? '' : text).indexOf(':')
    const names = at < 0 ? [] : String(text).slice(0, at).split(',').map((item) => item.trim()).filter(Boolean)
    const reason = at < 0 ? '' : String(text).slice(at + 1).trim()
    if (!names.length || !isReason(reason)) { problems.push(`--required-fixes-unmeasured=${text === true ? '' : text}:要寫成 <包,包>:<理由,至少 6 個字>`); continue }
    for (const name of names) {
      if (!packageNames.includes(name)) problems.push(`--required-fixes-unmeasured 的「${name}」不在這一筆的包裡(${packageNames.join('、')})`)
      else if (name in fixes) problems.push(`「${name}」的必修數同時給了 ${fixes[name]} 與量不到,只能擇一`)
      else reasons[name] = reason
    }
  }
  return { fixes, unmeasured: reasons, problems }
}

/**
 * 補一筆記成量不到的格(純函式;--fill,檔頭「量不到也要記」)。merge = 帳本那一筆;read = 從那個 session 讀回的
 * { groups, coordinator, coordinatorAgents, skills, contextCost, budgets }(只補必修數時 null);fixes = { 包: 數 };returns = { 包: 數 }(退回重做)。
 * 只碰量不到的格:花費只在 unmeasured.transcript 還在時補(整筆一起);必修數與退回重做只在還沒有數時補。其餘原樣。回 { entry, problems }。
 */
export function fillMergeEntry(merge, { read = null, fixes = {}, returns = {} }) {
  const problems = []
  if (!read && !Object.keys(fixes).length && !Object.keys(returns).length) problems.push('沒有要補的:給 --session(補花費)、--required-fixes(補必修數)或 --returns(補退回重做幾次)')
  for (const name of Object.keys(returns)) {
    const pkg = merge.packages.find((item) => item.name === name)
    if (Number.isInteger(pkg?.returns)) problems.push(`「${merge.id}」的 ${name} 退回重做已經是 ${pkg.returns} 次,不覆寫`)
  }
  if (read && !merge.unmeasured?.transcript) problems.push(`「${merge.id}」的花費不是整筆量不到(沒有 unmeasured.transcript),不覆寫`)
  for (const name of Object.keys(fixes)) {
    const pkg = merge.packages.find((item) => item.name === name)
    if (!pkg) problems.push(`「${merge.id}」沒有「${name}」這一包(有 ${merge.packages.map((item) => item.name).join('、')})`)
    else if (pkg.requiredFixes !== null) problems.push(`「${merge.id}」的 ${name} 必修數已經是 ${pkg.requiredFixes},不覆寫`)
  }
  if (read && !read.groups.some((group) => merge.packages.some((pkg) => pkg.name === group.name)) && !read.coordinator?.replies) problems.push('這個 session 在時間窗內沒有協調者回覆、也認不出這一筆的任何一包 —— 不是那個合回點的紀錄')
  if (problems.length) return { entry: null, problems }
  const filled = merge.packages.map((pkg) => {
    let next = pkg
    if (pkg.name in fixes) { const { requiredFixesUnmeasured: _reason, ...rest } = next; next = { ...rest, requiredFixes: fixes[pkg.name] } }
    if (pkg.name in returns) { const { returnsUnmeasured: _reason, ...rest } = next; next = { ...rest, returns: returns[pkg.name] } }
    return next
  })
  if (!read) return { entry: { ...merge, packages: filled }, problems }
  const { unmeasured: _unmeasured, ...rest } = merge
  const { replies: _replies, ...coordinator } = read.coordinator
  const { entry } = buildMergeEntry({
    ...read, coordinator, id: merge.id, at: merge.at, version: merge.version, head: merge.head, covers: merge.covers, coversByTrailer: merge.coversByTrailer ?? [],
    packageNames: filled.map((pkg) => pkg.name), requiredFixes: Object.fromEntries(filled.map((pkg) => [pkg.name, pkg.requiredFixes])),
    fixesUnmeasured: Object.fromEntries(filled.filter((pkg) => pkg.requiredFixesUnmeasured).map((pkg) => [pkg.name, pkg.requiredFixesUnmeasured])), ciRunId: null, ciFirst: null,
    returns: Object.fromEntries(filled.filter((pkg) => pkg.returns !== undefined).map((pkg) => [pkg.name, { returns: pkg.returns, ...(pkg.returnsUnmeasured ? { returnsUnmeasured: pkg.returnsUnmeasured } : {}) }])),
  })
  return { entry: { ...rest, packages: entry.packages, coordinator: entry.coordinator, coordinatorAgents: entry.coordinatorAgents, skills: entry.skills, contextCost: entry.contextCost }, problems }
}

/** 展開到「每包每欄一行」,更深的寫成一行。少展開一層,兩條分支各加一包會改到同一行、合不起來(merge-point --selftest 用 git merge-file 驗)。 */
const LEDGER_DEPTH = 5
function layOut(value, depth = 0) {
  const rows = value !== null && typeof value === 'object' && depth < LEDGER_DEPTH ? Object.entries(value) : []
  if (!rows.length) return JSON.stringify(value)
  const list = Array.isArray(value)
  const pad = '  '.repeat(depth)
  const lines = rows.map(([key, item]) => `${pad}  ${list ? '' : `${JSON.stringify(key)}: `}${layOut(item, depth + 1)}`)
  return `${list ? '[' : '{'}\n${lines.join(',\n')}\n${pad}${list ? ']' : '}'}`
}

/** 合回點帳本的落檔文字(每一個寫入處都走這裡):能從別筆算回來的 CI 讀數不存第二份(defense-health compactCiCost;舊紀錄也在下一次寫入時收掉)。 */
export function ledgerText(ledger) {
  const merges = ledger.merges.map((merge) => (merge?.ciCost ? { ...merge, ciCost: compactCiCost(merge.ciCost, ledger.merges) } : merge))
  return `${layOut(JSON.parse(JSON.stringify({ ...ledger, merges })))}\n`
}

/** 合回點紀錄的形狀(純函式):錯誤字串陣列,空 = 對。release:status 讀之前也用它驗。 */
export function validateLedger(ledger) {
  const errors = []
  if (!ledger || typeof ledger !== 'object' || ledger.schemaVersion !== 1 || !Array.isArray(ledger.merges)) return ['不是 { schemaVersion: 1, merges: [] }']
  if (ledger.trackFrom !== undefined && ledger.trackFrom !== null && !/^[0-9a-f]{40}$/.test(String(ledger.trackFrom))) errors.push('trackFrom 要是 40 碼 commit 或 null')
  errors.push(...capsProblems(ledger.caps), ...promisesProblems(ledger.promises))
  const ids = new Set()
  const heads = new Set()
  // 本機秒數只住 ciCost.local(0.1.0-beta.167 placement 規格核對必修 1:帳本的本機那一半只留一處)
  ledger.merges.forEach((merge, index) => { if (merge?.placement !== undefined) errors.push(`merges[${index}].placement:帳本的本機秒數只住 ciCost.local(--record --receipts 寫),不另開 placement 欄`) })
  const covered = new Set()
  ledger.merges.forEach((merge, index) => {
    const where = `merges[${index}]`
    if (typeof merge?.id !== 'string' || !merge.id) errors.push(`${where}.id 要是非空字串`)
    else if (ids.has(merge.id)) errors.push(`${where}.id「${merge.id}」重複`)
    else ids.add(merge.id)
    if (Number.isNaN(Date.parse(merge?.at))) errors.push(`${where}.at 不是時間`)
    if (!/^[0-9a-f]{40}$/.test(String(merge?.head ?? ''))) errors.push(`${where}.head 要是這個合回點推到 PR、CI 讀回的 commit(40 碼)`)
    else if (heads.has(merge.head)) errors.push(`${where}.head 與前面一筆相同(同一個合回點只記一筆)`)
    else heads.add(merge.head)
    if (!Array.isArray(merge?.covers) || !merge.covers.length || !merge.covers.every((sha) => /^[0-9a-f]{40}$/.test(String(sha)))) errors.push(`${where}.covers 要是至少一個 40 碼 commit(這個合回點帶進的合回:merge commit,或訊息帶 ${MERGE_PACKAGE_TRAILER} 尾行的 commit;讀者靠它對每個合回點都有一筆)`)
    for (const sha of Array.isArray(merge?.covers) ? merge.covers : []) {
      if (covered.has(sha)) errors.push(`${where}.covers 的 ${String(sha).slice(0, 8)} 已經記在前面一筆(同一個合回點記兩次)`)
      covered.add(sha)
    }
    // G-31(0.1.0-beta.168 起;舊筆沒有 = 全部是 merge commit):靠尾行涵蓋的那幾個,要在 covers 裡、包名形狀同 --packages
    if (merge?.coversByTrailer !== undefined) {
      const ok = Array.isArray(merge.coversByTrailer) && merge.coversByTrailer.every((row) => /^[0-9a-f]{40}$/.test(String(row?.sha)) && Array.isArray(merge.covers) && merge.covers.includes(row.sha)
        && Array.isArray(row.packages) && row.packages.length && row.packages.every((name) => /^[A-Za-z0-9][\w.-]*$/.test(String(name))))
      if (!ok) errors.push(`${where}.coversByTrailer 要是 [{ sha: covers 裡的 40 碼 commit, packages: [包名] }](靠 ${MERGE_PACKAGE_TRAILER} 尾行涵蓋的合回)`)
    }
    if (!Array.isArray(merge?.packages) || !merge.packages.length) errors.push(`${where}.packages 要至少一包`)
    for (const [offset, pkg] of (merge?.packages ?? []).entries()) {
      const at = `${where}.packages[${offset}]`
      if (typeof pkg?.name !== 'string' || !pkg.name) errors.push(`${at}.name 要是非空字串`)
      errors.push(...requiredFixesProblems(pkg, at))
      errors.push(...returnsProblems(pkg, at))
      if (pkg?.tokens !== null && !(pkg?.tokens && TOKEN_FIELDS.every((field) => Number.isFinite(pkg.tokens[field])))) errors.push(`${at}.tokens 要是四項 token 或 null(量不到)`)
      if (!Array.isArray(pkg?.over) || !Array.isArray(pkg?.unmeasured)) errors.push(`${at}.over / unmeasured 要是陣列`)
      // C1(BL-338)加的欄:舊的合回點沒有 = 量不到(讀者照實印),有就要對
      if (pkg?.backlog !== undefined && !(Array.isArray(pkg.backlog) && pkg.backlog.every((id) => /^BL-\d{3,}$/.test(String(id))))) errors.push(`${at}.backlog 要是 BL 編號陣列`)
      if (pkg?.models !== undefined && !(Array.isArray(pkg.models) && pkg.models.every((model) => typeof model === 'string' && model))) errors.push(`${at}.models 要是模型名稱陣列`)
      // 0.1.0-beta.168 起加的欄(舊的合回點沒有 = 量不到):草稿預算、各角色的模型
      if (pkg?.budget?.from !== undefined && !(pkg.budget.from === 'draft' && (pkg.budget.tokens === null || Number.isInteger(pkg.budget.tokens)) && (pkg.budget.wallMinutes === null || Number.isFinite(pkg.budget.wallMinutes)) && (pkg.budget.governanceSharePercent === null || (Number.isFinite(pkg.budget.governanceSharePercent) && pkg.budget.governanceSharePercent >= 0 && pkg.budget.governanceSharePercent <= 100)))) errors.push(`${at}.budget 要是草稿的派工預算 { agents, tokens, metric, wallMinutes, governanceSharePercent, from: 'draft' }(draftBudgetsOf)`)
      for (const role of ['implement', 'review']) {
        const models = pkg?.perRole?.[role]?.models
        if (models !== undefined && !(Array.isArray(models) && models.every((model) => typeof model === 'string' && model))) errors.push(`${at}.perRole.${role}.models 要是模型名稱陣列`)
      }
      if (pkg?.usageUnmeasured !== undefined && !(isReason(pkg.usageUnmeasured) && (pkg.tokens === null || pkg.roles?.implement === 0))) errors.push(`${at}.usageUnmeasured 要是理由(至少 6 個字),而且實作的花費真的沒讀到`)
      if (pkg?.reviewUnmeasured !== undefined && !(isReason(pkg.reviewUnmeasured) && !(pkg.roles?.review > 0) && !Number.isFinite(pkg.perRole?.review?.fresh))) errors.push(`${at}.reviewUnmeasured 要是理由(至少 6 個字),而且核對的花費真的沒讀到(不記 0)`)
      errors.push(...stopsProblems(pkg?.stops, `${at}.stops`))
      errors.push(...preToolStopsProblems(pkg?.preToolStops, `${at}.preToolStops`))
      errors.push(...notRunProblems(pkg?.preToolNotRun, `${at}.preToolNotRun`))
    }
    errors.push(...transcriptUnmeasuredProblems(merge, where))
    errors.push(...stopsProblems(merge?.coordinator?.stops, `${where}.coordinator.stops`))
    errors.push(...preToolStopsProblems(merge?.coordinator?.preToolStops, `${where}.coordinator.preToolStops`))
    errors.push(...notRunProblems(merge?.coordinator?.preToolNotRun, `${where}.coordinator.preToolNotRun`))
    // BL-706:工作階段識別只記 session id(檔名去掉 .jsonl),不記路徑;舊紀錄沒有 / null = 讀者記量不到(--fill-sessions 從對話紀錄補)
    if (merge?.coordinator?.session !== undefined && merge.coordinator.session !== null && !SESSION_ID_RE.test(String(merge.coordinator.session))) errors.push(`${where}.coordinator.session 要是主 session 的 id(檔名去掉 .jsonl;不記路徑)或 null(量不到)`)
    errors.push(...contextCostProblems(merge?.contextCost, `${where}.contextCost`))
    errors.push(...ciCostProblems(merge?.ciCost, `${where}.ciCost`))
    const from = merge?.ciCost?.before?.jobs === undefined ? merge?.ciCost?.before?.from : undefined
    if (from !== undefined && !ledger.merges.slice(0, index).some((prior) => prior?.id === from && prior?.ciCost?.after)) errors.push(`${where}.ciCost.before.from「${from}」前面沒有這一筆的合回後讀數,補不回合回前`)
    if (!CI_CONCLUSIONS.has(merge?.ci?.firstReadback)) errors.push(`${where}.ci.firstReadback 要是 GitHub 的 run 結論(${[...CI_CONCLUSIONS].join(' / ')})`)
    if (!/^\d+$/.test(String(merge?.ci?.runId ?? ''))) errors.push(`${where}.ci.runId 要是數字`)
    errors.push(...firstFailuresProblems(merge?.ci?.firstFailures, `${where}.ci.firstFailures`))
    if (merge?.ci?.head !== undefined && !/^[0-9a-f]{40}$/.test(String(merge.ci.head))) errors.push(`${where}.ci.head 要是 CI 那一輪跑的 40 碼 commit(tree 與 head 相同;沒有就不寫這一欄)`)
    errors.push(...roundsReadProblems(merge?.ci?.roundsRead, merge?.ci?.rounds, `${where}.ci.roundsRead`))
  })
  return errors
}

const CI_COST_BASES = new Set(['merge-point-run', 'previous-merge-point', 'main-median'])
const finiteOrNull = (value) => value === null || Number.isFinite(value)
/** 合回點的 CI 成本形狀(0.1.0-beta.167 S5;undefined / null = 舊紀錄沒有,量不到;有就要是 readMergePointCiCost 的形狀)。 */
export function ciCostProblems(cost, where = 'ciCost') {
  if (cost === undefined || cost === null) return []
  if (typeof cost !== 'object') return [`${where} 要是物件或 null`]
  const errors = []
  for (const side of ['after', 'before']) {
    const snap = cost[side]
    if (snap === null) continue
    // 合回前 = 上一筆的合回後:只存 { basis, from },讀的時候補回(defense-health expandCiCost)
    if (side === 'before' && snap?.basis === 'previous-merge-point' && snap.jobs === undefined) {
      if (typeof snap.from !== 'string' || Object.keys(snap).length !== 2) errors.push(`${where}.before 省略讀數時只能是 { basis: 'previous-merge-point', from: 合回點 id }`)
      continue
    }
    if (!snap || typeof snap !== 'object' || !CI_COST_BASES.has(snap.basis) || !Array.isArray(snap.runIds) || !snap.runIds.every((id) => /^\d+$/.test(String(id)))
      || !finiteOrNull(snap.wallMinutes) || !finiteOrNull(snap.machineMinutes) || !snap.jobs || typeof snap.jobs !== 'object' || !Object.values(snap.jobs).every(finiteOrNull)) {
      errors.push(`${where}.${side} 要是 null 或 { basis(${[...CI_COST_BASES].join(' / ')}), runIds, wallMinutes, machineMinutes, jobs: { job 鍵: 機器分鐘 } }`)
    }
    if (snap && snap.attempt !== undefined && !(side === 'after' && Number.isInteger(snap.attempt) && snap.attempt >= 1)) errors.push(`${where}.${side}.attempt 只有 after 有,要是 ≥ 1 的整數(GitHub run_attempt)`)
  }
  // 沒有 delta = 由 before / after 算(expandCiCost);有就要是完整的形狀
  if (cost.delta !== null && cost.delta !== undefined && !(cost.delta && Array.isArray(cost.delta.jobs) && Number.isInteger(cost.delta.sameJobs))) errors.push(`${where}.delta 要是 null 或 ciCostDelta 的形狀`)
  errors.push(...ciCostLocalProblems(cost.local, `${where}.local`))
  if (!Array.isArray(cost.unmeasured) || !cost.unmeasured.every((reason) => typeof reason === 'string' && reason)) errors.push(`${where}.unmeasured 要是理由字串陣列`)
  return errors
}

/**
 * 合回點帳本裡本機那一半的形狀(唯一住處;null = 這一筆沒給收據):
 *   { receipts: 幾張收據, heads: [各張收據的 head], seconds: { 步驟鍵: [每張一個秒數] }(check-placement localSamples),
 *     vsCi: null(那一輪讀不到)或 { runHead, ...localVsCiSteps } }
 */
export function ciCostLocalProblems(local, where = 'ciCost.local') {
  if (local === null || local === undefined) return []
  if (typeof local !== 'object' || Array.isArray(local)) return [`${where} 要是 null 或 { receipts, heads, seconds, vsCi }`]
  const errors = []
  for (const key of Object.keys(local)) if (!['receipts', 'heads', 'seconds', 'vsCi'].includes(key)) errors.push(`${where} 不認得的欄位「${key}」(只有 receipts、heads、seconds、vsCi)`)
  if (!(Number.isInteger(local.receipts) && local.receipts >= 1)) errors.push(`${where}.receipts 要是 ≥ 1 的整數(收據張數)`)
  if (!Array.isArray(local.heads) || local.heads.length !== local.receipts || !local.heads.every((head) => head === null || /^[0-9a-f]{40}$/.test(String(head)))) errors.push(`${where}.heads 要是每張收據的 head(40 碼或 null),張數 = receipts`)
  errors.push(...localSecondsProblems(local.seconds, `${where}.seconds`))
  if (local.vsCi !== null && !(local.vsCi && Number.isInteger(local.vsCi.matched) && Array.isArray(local.vsCi.steps) && finiteOrNull(local.vsCi.ratio))) errors.push(`${where}.vsCi 要是 null 或 localVsCiSteps 的形狀`)
  return errors
}

// 只取這版、這批、已合入這個 head 的收據。明列的檔案優先，舊合回點已採用的不再自動採樣。
export function collectReceiptTimings({ ledger, version, packageNames, head, receipts, git, repoRoot = process.cwd() }) {
  const aligned = ledger.alignments?.findLast((row) => row.version === version)?.packages ?? []
  const heads = new Set(aligned.filter((row) => packageNames.includes(row.pkg) && row.timingHead).map((row) => row.timingHead))
  heads.add(head)
  for (const merge of ledger.merges) for (const prior of merge.ciCost?.local?.heads ?? []) heads.delete(prior)
  for (const receipt of receipts) heads.delete((receipt?.localChecks ?? receipt)?.head)
  const collected = [...receipts]
  const missing = []
  for (const sha of heads) {
    if (!/^[0-9a-f]{40}$/.test(sha) || (sha !== head && !git(['merge-base', '--is-ancestor', sha, head]).ok)) {
      missing.push('本機:草稿的計時不屬於這次合回的 commit')
      continue
    }
    try { collected.push(readReceiptTiming(repoRoot, sha)) }
    catch (error) {
      // 合回點不一定另跑本機檢查；有草稿指名的計時卻讀不到才列漏收。
      if (error.code !== 'ENOENT' || aligned.some((row) => row.timingHead === sha)) missing.push(`本機:收據計時 ${sha.slice(0, 12)} 讀不到，請以 --receipts 補上`)
    }
  }
  return { receipts: collected, missing }
}

/**
 * 合回點的 CI 成本(0.1.0-beta.167 S5;--record 用,I/O 注入)。ledger = 寫入前的合回點紀錄;runId = --ci-run;receipts = --receipts 讀進來的收據陣列(可空)。
 * after = runId 那一輪(readRunJobCost;另記 attempt = GitHub run_attempt,check-placement 的門檻只取第 1 次跑的那一輪);
 * before = 上一筆有 after 的合回點(previous-merge-point),沒有 = main 最近綠的幾輪中位數(readCiCost);delta = 兩者每個 job 的差;
 * local = 帳本裡本機那一半的唯一住處(ciCostLocalProblems 的形狀):seconds = 各張收據 stepSeconds 的步驟鍵秒數(check-placement),
 * vsCi = 對 after 那一輪同一步(localVsCiSteps;幾張收據時每一步先各張加總、再取各張的中位數)。讀不到的那一段記 unmeasured。
 */
export function readMergePointCiCost({ ledger, runId, receipts = [], repository, ciWorkflowFile = 'ci.yml', githubBatch, git }) {
  const unmeasured = []
  let after = null
  let read = null
  if (!repository) unmeasured.push('讀不到 repository(infra/governance/release-workflow.json automation.repository)')
  else {
    read = readRunJobCost({ repository, runId, githubBatch, git, ciWorkflowFile })
    if (read.ok) {
      after = ciCostSnapshot(read.cost, { basis: 'merge-point-run', runIds: [runId] })
      if (after && Number.isInteger(read.attempt)) after.attempt = read.attempt
    } else unmeasured.push(`合回後(run ${runId}):${read.reason}`)
  }
  const previous = [...(ledger?.merges || [])].reverse().find((merge) => merge?.ciCost?.after)
  let before = null
  if (previous) {
    // 合回前 = 上一個合回點那一輪的讀數;attempt 只屬於合回後那一輪(ciCostProblems),不跟著搬
    before = { ...previous.ciCost.after, basis: 'previous-merge-point', from: previous.id }
    delete before.attempt
  }
  if (!before && repository) {
    const baseline = readCiCost({ repository, ciWorkflowFile, githubBatch, git, catches: null })
    before = ciCostSnapshot(baseline, { basis: 'main-median' })
    if (!before) unmeasured.push(`合回前(main 最近綠的幾輪):${baseline?.reason || '讀不到'}`)
  }
  let local = null
  const usable = []
  if (!receipts?.length) unmeasured.push('本機:沒有取到本次的檢查收據，無法計算本機花費')
  ;(receipts || []).forEach((receipt, index) => {
    const lc = receipt?.localChecks ?? receipt
    const seconds = receiptSeconds(lc)
    if (seconds === null) unmeasured.push(`本機:第 ${index + 1} 張收據沒有 stepSeconds(0.1.0-beta.167 之前的 ci-steps-for-changes 寫的)`)
    else if (lc.dirty || !Object.keys(seconds).length) unmeasured.push(`本機:第 ${index + 1} 張收據工作樹有變或沒有有效的逐步秒數`)
    else usable.push(lc)
  })
  if (usable.length) {
    // vsCi 的本機秒數:每張收據同一個 job + 步驟名先加總(拆成幾筆的那一步合回一步,對 CI 那一整步;只跑窄版的不算),幾張取中位數
    const perPair = new Map()
    for (const lc of usable) {
      const sums = new Map()
      for (const row of lc.stepSeconds) if (measuredReceiptStep(row) && !isNarrowStep(row)) sums.set(JSON.stringify([row.job, row.step]), (sums.get(JSON.stringify([row.job, row.step])) ?? 0) + row.seconds)
      for (const [pair, seconds] of sums) perPair.set(pair, [...(perPair.get(pair) ?? []), seconds])
    }
    const merged = [...perPair].map(([pair, list]) => { const [job, step] = JSON.parse(pair); return { job, step, seconds: placementMedian(list), status: 'OK' } })
    let vsCi = null
    if (!read?.ok) unmeasured.push('本機:合回後那一輪讀不到,沒有 CI 秒數可比')
    else {
      vsCi = localVsCiSteps({ stepSeconds: merged, jobs: read.jobs, doc: read.doc })
      if (vsCi) vsCi = { runHead: read.headSha, ...vsCi }
      else unmeasured.push('本機:那一版 ci.yml 的 job 鍵還原不了')
    }
    local = { receipts: usable.length, heads: usable.map((lc) => (/^[0-9a-f]{40}$/.test(String(lc.head ?? '')) ? lc.head : null)), seconds: localSamples(usable.map(receiptSeconds)), vsCi }
  }
  return { after, before, delta: ciCostDelta(before, after), local, unmeasured }
}

/** 首輪紅的步驟的形狀(檔頭「首輪紅的步驟」;undefined = 舊紀錄還沒回填,讀者記成沒有這一欄)。 */
export function firstFailuresProblems(value, where = 'ci.firstFailures') {
  if (value === undefined) return []
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [`${where} 要是 { state: 'measured', attempt: 1, steps } 或 { state: 'unmeasured', reason }`]
  if (value.state === 'unmeasured') return typeof value.reason === 'string' && value.reason ? [] : [`${where}.reason 要寫讀不到的理由`]
  if (value.state !== 'measured') return [`${where}.state 只有 measured / unmeasured`]
  const errors = []
  if (value.attempt !== 1) errors.push(`${where}.attempt 要是 1(只記第 1 次跑)`)
  if (!Array.isArray(value.steps) || !value.steps.every((row) => row && (row.job === null || (typeof row.job === 'string' && row.job)) && typeof row.jobName === 'string' && row.jobName && (row.step === null || (typeof row.step === 'string' && row.step)))) {
    errors.push(`${where}.steps 要是 [{ job: <job 鍵 | null>, jobName, step: <步驟名 | null> }]`)
  }
  return errors
}

/**
 * 純函式:那一輪第 1 次跑的 jobs[](GitHub jobs API,帶 steps[])+ 那一版 ci.yml → ci.firstFailures 的 measured 形狀。
 * conclusion = failure 的 job:列它 conclusion = failure 的每一步;一步都沒有(紅在步驟以外)→ 一列 step: null。job 鍵用 defense-overlap ciJobKeys 對
 *(對不回 = null,照記 jobName)。排序:job 名、步驟名;同一列不重複。
 */
export function firstFailedSteps({ jobs, doc }) {
  const keyOf = ciJobKeys(doc)
  const rows = []
  for (const job of Array.isArray(jobs) ? jobs : []) {
    if (String(job?.conclusion ?? '').toLowerCase() !== 'failure') continue
    const jobName = String(job.name ?? '')
    if (!jobName) continue
    const key = keyOf ? keyOf(jobName) ?? null : null
    const failed = (job.steps ?? []).filter((step) => String(step?.conclusion ?? '').toLowerCase() === 'failure' && step?.name).map((step) => String(step.name))
    for (const step of failed.length ? failed : [null]) rows.push({ job: key, jobName, step })
  }
  const seen = new Set()
  return { state: 'measured', attempt: 1, steps: rows.filter((row) => { const id = JSON.stringify(row); if (seen.has(id)) return false; seen.add(id); return true }).sort((a, b) => a.jobName.localeCompare(b.jobName) || String(a.step ?? '').localeCompare(String(b.step ?? ''))) }
}

/**
 * 首輪紅的步驟(I/O 注入;--record 與 --backfill-first-failures 共用這一支):run 那一輪讀不到 / 還沒跑完 / 第 1 次跑的 job 清單不完整 → unmeasured。
 * githubBatch = release-orchestrator curlGitHubParallel(唯讀 GET,token 由它讀 repo 既有的 credential reference,不經本檔);git 讀那一版 ci.yml。
 */
export function readFirstFailures({ repository, runId, githubBatch, git, ciWorkflowFile = 'ci.yml', readCiDocsAt = null, firstReadback = null }) {
  if (!repository) return { state: 'unmeasured', reason: '讀不到 repository(infra/governance/release-workflow.json automation.repository)' }
  if (!/^\d+$/.test(String(runId ?? ''))) return { state: 'unmeasured', reason: `run id「${runId ?? ''}」不是數字` }
  const runResponse = githubBatch([`repos/${repository}/actions/runs/${runId}`])[0]
  let run = null
  try { run = runResponse?.ok ? JSON.parse(runResponse.text) : null } catch { run = null }
  if (!run || String(run.id) !== String(runId)) return { state: 'unmeasured', reason: `讀不到 run ${runId}(HTTP ${runResponse?.code ?? '?'};過期或沒有權限)` }
  const page = readJobPages([`repos/${repository}/actions/runs/${runId}/attempts/1/jobs?per_page=100`], githubBatch)[0]
  const problem = jobListProblem(page, runId)
  if (problem) return { state: 'unmeasured', reason: `run ${runId} 第 1 次跑的 job 清單:${problem}` }
  let jobs = []
  try { jobs = JSON.parse(page.text).jobs } catch { return { state: 'unmeasured', reason: `run ${runId} 第 1 次跑的 job 清單不是 JSON` } }
  const sha = String(run.head_sha ?? '')
  let doc = null
  try { doc = (readCiDocsAt ? readCiDocsAt([sha]) : readCiDocsAtSha({ shas: [sha], git, githubBatch, repository, file: ciWorkflowFile })).get(sha) ?? null } catch { doc = null }
  // 那一版 ci.yml 讀不到:job 鍵記 null、照記 GitHub 的 job 名與步驟名(讀者用 job 鍵比對,對不回的那幾列不算命中 —— 照實寫在讀者那一邊)
  const measured = firstFailedSteps({ jobs, doc })
  // 對帳(M37):帳本 / --ci-first 記的首輪結論跟這一輪第 1 次跑對不上 = runId 不是首輪那一輪(實測 168-mp44:記 failure、run 第 1 次跑 99 個 job 全綠)
  // → unmeasured,不把「這一輪沒紅」當成「首輪沒紅」
  const red = jobs.some((job) => String(job?.conclusion ?? '').toLowerCase() === 'failure')
  if (firstReadback === 'failure' && !red) return { state: 'unmeasured', reason: `首輪記 failure,但 run ${runId} 第 1 次跑沒有 conclusion = failure 的 job —— 記的 runId 不是首輪那一輪(或紅在逾時 / 取消)` }
  if (firstReadback === 'success' && red) return { state: 'unmeasured', reason: `首輪記 success,但 run ${runId} 第 1 次跑有 conclusion = failure 的 job —— 記的 runId 不是首輪那一輪` }
  return measured
}

/**
 * 歷史筆回填(純函式;read = runId → readFirstFailures 的結果)。已是 measured 的不重讀(首輪的結論不會變);沒有這一欄或 unmeasured 的重讀,
 * 讀出來跟帳本逐字一樣 → unchanged(skip-identical)。version 給了只回填那一版。回 { next, filled: [代號], unchanged: [代號], kept: [代號] }。
 */
export function backfillFirstFailures(ledger, read, { version = null } = {}) {
  const filled = []
  const unchanged = []
  const kept = []
  const merges = (ledger?.merges ?? []).map((merge) => {
    if (version && merge?.version !== version) return merge
    if (!/^\d+$/.test(String(merge?.ci?.runId ?? ''))) return merge
    if (merge.ci.firstFailures?.state === 'measured') { kept.push(merge.id); return merge }
    const value = read(String(merge.ci.runId), merge.ci.firstReadback ?? null)
    if (JSON.stringify(value) === JSON.stringify(merge.ci.firstFailures)) { unchanged.push(merge.id); return merge }
    filled.push(merge.id)
    return { ...merge, ci: { ...merge.ci, firstFailures: value } }
  })
  return { next: { ...ledger, merges }, filled, unchanged, kept }
}

/** context 成本的形狀(BL-500;undefined / null = 舊紀錄沒有或讀不到,量不到;有就要是 summarizeContextCost 的形狀)。 */
export function contextCostProblems(cost, where = 'contextCost') {
  if (cost === undefined || cost === null) return []
  if (typeof cost !== 'object' || Array.isArray(cost)) return [`${where} 要是 summarizeContextCost 的結果或 null`]
  const errors = []
  const count = (value) => Number.isInteger(value) && value >= 0
  for (const field of ['calls', 'toolCalls', 'contextTokens', 'over300kTokens', 'subagentContextTokens']) if (!count(cost[field])) errors.push(`${where}.${field} 要是 ≥ 0 的整數`)
  if (count(cost.contextTokens) && (cost.over300kTokens > cost.contextTokens || cost.subagentContextTokens > cost.contextTokens)) errors.push(`${where}:超過 30 萬的部分與子代理的部分都不能大於 contextTokens`)
  if (cost.fixedLoad !== null && !(cost.fixedLoad && count(cost.fixedLoad.instructionsChars) && count(cost.fixedLoad.estTokens) && !Number.isNaN(Date.parse(cost.fixedLoad.at)))) errors.push(`${where}.fixedLoad 要是 { at, instructionsChars, estTokens, … } 或 null(量不到)`)
  if (!(cost.hookContext && count(cost.hookContext.count) && count(cost.hookContext.chars))) errors.push(`${where}.hookContext 要是 { count, chars }`)
  if (cost.hookLatency !== null && !(cost.hookLatency && count(cost.hookLatency.calls) && Number.isFinite(cost.hookLatency.p90Ms))) errors.push(`${where}.hookLatency 要是 { calls, p50Ms, p90Ms, byEvent } 或 null(量不到)`)
  if (cost.hookLoad !== undefined && !(cost.hookLoad && [true, false, null].includes(cost.hookLoad.start) && count(cost.hookLoad.stopRuns))) errors.push(`${where}.hookLoad 要是 { start: true | false | null, stopRuns }(起點有沒有掛本 repo 的 hook、結束前檢查跑過幾次)`)
  return errors
}

/** 寫入前 hook 擋下帳的形狀(BL-501;undefined = 0.1.0-beta.168 之前的紀錄沒有這一欄,量不到)。 */
export function preToolStopsProblems(stops, where) {
  if (stops === undefined) return []
  if (!stops || typeof stops !== 'object' || Array.isArray(stops)) return [`${where} 要是 { <hook 名|${UNIDENTIFIED_HOOK}>: { blocks, ${PRETOOL_OUTCOMES.join(', ')}, fresh } }`]
  const errors = []
  for (const [id, row] of Object.entries(stops)) {
    if (!/^[A-Za-z0-9][\w.-]*$/.test(id)) errors.push(`${where} 的 hook 名「${id}」不是登記名的寫法`)
    for (const field of ['blocks', ...PRETOOL_OUTCOMES, 'fresh']) if (!(Number.isInteger(row?.[field]) && row[field] >= 0)) errors.push(`${where}.${id}.${field} 要是 ≥ 0 的整數`)
    if (Number.isInteger(row?.blocks) && PRETOOL_OUTCOMES.reduce((sum, field) => sum + (row[field] ?? 0), 0) !== row.blocks) errors.push(`${where}.${id}:五種結果相加要等於 blocks`)
    const judged = PRETOOL_JUDGE_FIELDS.filter((field) => row?.[field] !== undefined)
    if (judged.length && !(judged.length === 2 && judged.every((field) => Number.isInteger(row[field]) && row[field] >= 0) && row.warranted + row.unwarranted <= row.blocks)) errors.push(`${where}.${id}:warranted、unwarranted 要一起寫、≥ 0 的整數、相加不超過 blocks(其餘 = 量不到)`)
    const split = PRETOOL_RETRY_FIELDS.filter((field) => row?.[field] !== undefined)
    if (split.length && !(split.every((field) => Number.isInteger(row[field]) && row[field] >= 0) && split.reduce((sum, field) => sum + row[field], 0) === row.retried)) errors.push(`${where}.${id}:照改 + 只換寫法 + 讀不到(${PRETOOL_RETRY_FIELDS.join(' / ')})要等於 retried`)
  }
  return errors
}

/** 沒啟動次數的形狀(undefined = 舊紀錄沒有這一欄、null = 量不到)。 */
function notRunProblems(value, where) {
  return value === undefined || value === null || (Number.isInteger(value) && value >= 0) ? [] : [`${where} 要是 ≥ 0 的整數或 null(量不到)`]
}

/** 擋下帳的形狀(undefined = 舊紀錄沒有這一欄,量不到;有就要每支一列、每個讀數是 ≥ 0 的整數)。 */
function stopsProblems(stops, where) {
  if (stops === undefined) return []
  if (!stops || typeof stops !== 'object' || Array.isArray(stops)) return [`${where} 要是 { <檢查 id>: { blocks, amended, acted, rewordOnly, noReply, fresh } }`]
  const errors = []
  for (const [id, row] of Object.entries(stops)) {
    if (!/^[A-Za-z0-9][\w.-]*$/.test(id)) errors.push(`${where} 的 id「${id}」不是標籤的寫法`)
    for (const field of ['blocks', ...STOP_OUTCOMES, 'fresh']) if (!(Number.isInteger(row?.[field]) && row[field] >= 0)) errors.push(`${where}.${id}.${field} 要是 ≥ 0 的整數`)
    if (Number.isInteger(row?.blocks) && STOP_OUTCOMES.reduce((sum, field) => sum + (row[field] ?? 0), 0) !== row.blocks) errors.push(`${where}.${id}:四種結果相加要等於 blocks`)
  }
  return errors
}

/**
 * 版預算(caps;規劃 2.C、步驟 C3):{ versions: { <版號>: { freshTokens, otherSharePercent, reason } }, default: { otherSharePercent, reason } | null }。
 * 開工由協調者手寫這一版的計畫值與理由(只有 caps 是手寫,merges 只由 --record 追加、--fill-sessions 只補舊紀錄的 coordinator.session;派工沒寫、事後從提交訊息或待辦證據查得出的 backlog 編號可以手補,依據寫在提交訊息);寫不出依據的值寫 null(= 量不到,讀者記成一項發現,不當成沒超)。
 */
export function capsProblems(caps) {
  if (caps === undefined) return []
  if (!caps || typeof caps !== 'object' || Array.isArray(caps) || !caps.versions || typeof caps.versions !== 'object') return ['caps 要是 { versions: { <版號>: { freshTokens, otherSharePercent, reason } }, default }']
  const errors = []
  const plan = (value, where, withTotal) => {
    if (!value || typeof value !== 'object') { errors.push(`${where} 要是物件`); return }
    if (withTotal && !(value.freshTokens === null || (Number.isInteger(value.freshTokens) && value.freshTokens > 0))) errors.push(`${where}.freshTokens 要是正整數或 null(量不到)`)
    if (!(value.otherSharePercent === null || (Number.isFinite(value.otherSharePercent) && value.otherSharePercent >= 0 && value.otherSharePercent <= 100))) errors.push(`${where}.otherSharePercent 要是 0–100 或 null(量不到)`)
    if (typeof value.reason !== 'string' || value.reason.length < 4) errors.push(`${where}.reason 要寫理由(數字從哪裡來;寫不出依據就寫 null 與為什麼)`)
  }
  for (const [version, value] of Object.entries(caps.versions)) {
    if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.]+)?$/.test(version)) errors.push(`caps.versions 的「${version}」不是版號`)
    plan(value, `caps.versions["${version}"]`, true)
  }
  if (caps.default !== undefined && caps.default !== null) plan(caps.default, 'caps.default', false)
  return errors
}

const PROMISE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{3})?)?Z$/
/** 說好的時間的形狀(檔頭「說好的時間」;undefined = 還沒有人記過)。 */
export function promisesProblems(promises) {
  if (promises === undefined) return []
  if (!Array.isArray(promises)) return ['promises 要是陣列(檔頭「說好的時間」)']
  const errors = []
  const time = (value) => (PROMISE_TIME.test(String(value)) ? Date.parse(value) : NaN)
  promises.forEach((row, index) => {
    const where = `promises[${index}]「${row?.id ?? '?'}」`
    const earlier = promises.slice(0, index).findLast((item) => item?.version === row?.version && item?.id === row?.id)
    const [from, to, said, done] = [row?.due?.from, row?.due?.to, row?.saidAt, row?.doneAt].map(time)
    if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.]+)?$/.test(String(row?.version))) errors.push(`${where}.version 不是版號`)
    if (!/^[a-z0-9][a-z0-9-]*$/.test(String(row?.id))) errors.push(`${where}.id 要是小寫英數與 - 的代號`)
    if (!isReason(row?.what)) errors.push(`${where}.what 要用一句話寫說的是哪件事(至少 6 個字)`)
    if (!(from <= to)) errors.push(`${where}.due 要是 <起>/<迄> 兩個 UTC 時間(例 2026-12-22T23:00Z/2026-12-23T01:00Z),起不晚於迄`)
    if (!(said <= to)) errors.push(`${where}.saidAt 要是 UTC 時間,而且不晚於說好的時間`)
    if (row?.doneAt !== null && !(done >= said)) errors.push(`${where}.doneAt 要是 null(還沒做完)或不早於 saidAt 的 UTC 時間`)
    if (earlier && !isReason(row?.reason)) errors.push(`${where} 是改期,要寫 reason(--reason=<為什麼改>,至少 6 個字)`)
    if (!earlier && row?.reason !== undefined) errors.push(`${where} 是第一次說,沒有改期原因可寫(拿掉 reason)`)
    if (earlier && !(said > time(earlier.saidAt))) errors.push(`${where}.saidAt 要晚於前一次說的時間`)
    if (earlier && earlier.doneAt !== null) errors.push(`${where}:這件事前一筆已經做完(${earlier.doneAt}),不能再改期`)
  })
  return errors
}

/** --promise 的寫入(純函式):說一次 / 改期 = 加一筆,做完 = 把時間寫進最後那一筆(已有的不覆寫)。回 { next, problems }。 */
export function withPromise(ledger, { version, id, what, due, saidAt, reason, doneAt }) {
  const rows = ledger.promises ?? []
  const last = rows.findLastIndex((row) => row?.version === version && row?.id === id)
  if (doneAt !== undefined) {
    if ([what, due, saidAt, reason].some((value) => value !== undefined)) return { next: null, problems: ['--done-at 只跟 --promise、--version 一起給(記做完的時間,不改說好的內容)'] }
    if (last < 0) return { next: null, problems: [`帳本沒有 ${version} 的「${id}」這一次,先記說好的時間`] }
    if (rows[last].doneAt !== null) return { next: null, problems: [`「${id}」已經記了做完的時間 ${rows[last].doneAt},不覆寫`] }
    const next = { ...ledger, promises: rows.with(last, { ...rows[last], doneAt }) }
    return { next, problems: promisesProblems(next.promises) }
  }
  const [from, to] = String(due ?? '').split('/')
  const row = { version, id, what: what ?? rows[last]?.what, due: { from, to }, saidAt, doneAt: null, ...(reason === undefined ? {} : { reason }) }
  const next = { ...ledger, promises: [...rows, row] }
  return { next, problems: promisesProblems(next.promises) }
}

/**
 * BL-578:CI 讀回那一輪跑的 commit(ciHead)跟合回點的 head 不是同一個時,只有兩者的 tree 逐字相同才准記(純函式)。
 * 回 { ok, ciHead, detail };ciHead 沒給 / 等於 head → { ok: true, ciHead: null }(照舊:那一輪就是跑在 head)。
 */
export function ciHeadVerdict({ head, ciHead = null, headTree = null, ciHeadTree = null }) {
  if (!ciHead || ciHead === head) return { ok: true, ciHead: null, detail: null }
  const oid = /^[0-9a-f]{40}$/
  if (!oid.test(String(ciHead))) return { ok: false, ciHead: null, detail: `--ci-head 要是 40 碼 commit(${ciHead})` }
  if (!oid.test(String(headTree ?? '')) || !oid.test(String(ciHeadTree ?? ''))) return { ok: false, ciHead: null, detail: `讀不到 head 或 --ci-head 的 tree(${String(headTree ?? '讀不到').slice(0, 12)} / ${String(ciHeadTree ?? '讀不到').slice(0, 12)})` }
  if (headTree !== ciHeadTree) return { ok: false, ciHead: null, detail: `head 的 tree ${headTree.slice(0, 12)} 與 --ci-head ${ciHead.slice(0, 12)} 的 tree ${ciHeadTree.slice(0, 12)} 不同 —— 那一輪測的不是這份內容,要推 head 讀它自己那一輪` }
  return { ok: true, ciHead, detail: `CI 那一輪跑在 ${ciHead.slice(0, 12)},tree 與 head 逐字相同(${headTree.slice(0, 12)})` }
}

/** 合回點一筆(純函式):packages = groupByPackage 的結果裡被點名的那幾包;requiredFixes = { 包: 數 }、fixesUnmeasured = { 包: 理由 };transcriptUnmeasured = 沒有對話紀錄的理由。ciHead = ciHeadVerdict 通過的 commit(沒有 = null)。 */
export function buildMergeEntry({ id, at, version, head = null, covers = [], coversByTrailer = [], groups, packageNames, requiredFixes, fixesUnmeasured = {}, transcriptUnmeasured = null, ciRunId, ciFirst, ciRounds = null, ciRoundsRead = null, ciHead = null, ciFirstFailures = null, coordinator, coordinatorAgents = [], skills = [], contextCost = null, ciCost = null, budgets = new Map(), usageReasons = {}, reviewReasons = {}, returns = {} }) {
  const missing = packageNames.filter((name) => !groups.some((group) => group.name === name))
  const packages = packageNames.map((name) => {
    const group = groups.find((item) => item.name === name)
    const fixes = requiredFixes[name]
    return {
      name,
      agents: group?.agents ?? [],
      tokens: group && !group.errors.length ? { ...group.tokens } : null,
      wallMinutes: group?.wallMinutes ?? null,
      // 有核對報告、花費量不到(addReviewUsage)→ 核對那一格是 null 加理由,不記 0
      roles: group?.roles ? { ...group.roles, ...(reviewReasons[name] ? { review: null } : {}) } : null,
      perRole: group?.perRole ? { ...group.perRole, ...(reviewReasons[name] ? { review: null } : {}) } : null,
      // 只讀到核對那一支:實作花在哪一類不知道,不寫「產品類 0」
      split: implementUnread(group) ? null : group?.split ?? null,
      backlog: group?.backlog ?? [],
      models: group?.models ?? [],
      stops: group?.stops ?? {},
      // 寫入前 hook 擋下帳(BL-501);找不到對話紀錄的包 = 不寫這一欄(量不到,不當成 0 次)
      ...(group && group.preToolStops !== null ? { preToolStops: group.preToolStops ?? {}, preToolNotRun: group.preToolNotRun ?? null } : {}),
      budget: group?.budget ?? budgets.get(name) ?? null,
      over: group?.judgement.over ?? [],
      unmeasured: group ? [...group.judgement.unmeasured, ...(group.errors.length ? ['tokens-read'] : [])] : ['transcript'],
      requiredFixes: Number.isInteger(fixes) ? fixes : null,
      ...(fixesUnmeasured[name] ? { requiredFixesUnmeasured: fixesUnmeasured[name] } : {}),
      // 退回重做幾次(packageReturnsOf;沒傳 = 不寫這一欄)
      ...(returns[name] ?? {}),
      // 這台讀不到、草稿也沒帶花費:寫為什麼(不留空)
      ...((!group || group.roles?.implement === 0) && usageReasons[name] ? { usageUnmeasured: usageReasons[name] } : {}),
      ...(reviewReasons[name] ? { reviewUnmeasured: reviewReasons[name] } : {}),
    }
  })
  return { entry: { id, at, version: version ?? null, head: head ?? null, covers: [...covers], ...(coversByTrailer.length ? { coversByTrailer: coversByTrailer.map((row) => ({ sha: row.sha, packages: [...row.packages] })) } : {}), packages, ...(transcriptUnmeasured ? { unmeasured: { transcript: transcriptUnmeasured } } : {}), coordinator: coordinator ?? null, coordinatorAgents, skills, contextCost: contextCost ?? null, ciCost: ciCost ?? null, ci: { runId: ciRunId === null ? null : String(ciRunId), firstReadback: ciFirst, rounds: ciRoundsRead?.state === 'measured' ? ciRoundsRead.rounds : Number.isInteger(ciRounds) ? ciRounds : null, ...(ciRoundsRead ? { roundsRead: ciRoundsRead } : {}), ...(ciHead ? { head: ciHead } : {}), ...(ciFirstFailures ? { firstFailures: ciFirstFailures } : {}) } }, missing }
}

const fmt = (value) => (value === null || value === undefined ? '量不到' : Number(value).toLocaleString('en-US'))

/** 這一筆哪幾包沒有花費、為什麼(純函式;--record 與 --fill 當場印)。都有 = null。沒有花費 = 量不到,不是 0;同一版累計幾包次一起印:治理佔比整行會因此量不到。 */
export function usageGapText(entry, merges = [entry]) {
  const gaps = (merge) => (merge?.packages ?? []).filter((pkg) => pkg.tokens === null || pkg.usageUnmeasured)
  const mine = gaps(entry)
  if (!mine.length) return null
  const total = merges.filter((merge) => merge?.version === entry.version).reduce((sum, merge) => sum + gaps(merge).length, 0)
  return `  ⚠️ 沒有花費的包(量不到,不當成 0):${mine.map((pkg) => `${pkg.name}(${pkg.usageUnmeasured ?? entry.unmeasured?.transcript ?? '找不到這一包的對話紀錄'})`).join('、')};這一版累計 ${total} 包次。拿到對話紀錄後用 --fill=${entry.id} 補;補不回來用 --usage-unmeasured=${entry.id}/<包>:<理由> 記明`
}

/** 合回點 CI 成本的一段文字(--record 印;純函式)。 */
export function formatMergePointCiCost(cost) {
  const minutes = (value) => (Number.isFinite(value) ? `${value} 分` : '量不到')
  const lines = [`CI 成本:合回後 run ${cost.after?.runIds?.join('、') || '量不到'} 機器 ${minutes(cost.after?.machineMinutes)}、牆鐘 ${minutes(cost.after?.wallMinutes)};` +
    `合回前(${cost.before ? (cost.before.basis === 'previous-merge-point' ? `上一個合回點「${cost.before.from}」` : 'main 最近綠的幾輪中位數') : '量不到'})機器 ${minutes(cost.before?.machineMinutes)}、牆鐘 ${minutes(cost.before?.wallMinutes)}`]
  if (cost.delta) {
    lines.push(`  兩邊都跑的 ${cost.delta.sameJobs} 個 job:${cost.delta.sameJobsBefore} → ${cost.delta.sameJobsAfter} 分(${cost.delta.sameJobsDelta >= 0 ? '+' : ''}${cost.delta.sameJobsDelta});只在合回前 ${cost.delta.onlyBefore.length} 個、只在合回後 ${cost.delta.onlyAfter.length} 個`)
    for (const row of cost.delta.jobs.filter((item) => item.delta !== null).slice(0, 5)) lines.push(`    ${row.key} ${row.before} → ${row.after}(${row.delta >= 0 ? '+' : ''}${row.delta})`)
  }
  if (cost.local) lines.push(`  本機實測:${cost.local.receipts} 張收據、${Object.keys(cost.local.seconds).length} 個步驟鍵(check-placement 判本機 / GitHub 讀這裡)`)
  if (cost.local?.vsCi) lines.push(`  本機對 CI(同一步 ${cost.local.vsCi.matched} 步):本機 ${cost.local.vsCi.localSeconds} 秒 / CI ${cost.local.vsCi.ciSeconds} 秒(${cost.local.vsCi.ratio ?? '量不到'} 倍);本機收據合計 ${cost.local.vsCi.localTotalSeconds} 秒`)
  for (const reason of cost.unmeasured) lines.push(`  ⚠️ 量不到:${reason}`)
  return lines.join('\n')
}

function printTable(agents, groups, coordinator) {
  console.log('代理花費讀回(本機對話紀錄的 usage;四項合計 = input + output + 快取讀取 + 快取寫入)')
  for (const group of groups) {
    const budget = group.budget ? `預算 token ${fmt(group.budget.tokens)}(比${group.budget.metric === 'total' ? '四項合計' : '新處理的 ' + fmt(group.tokens.fresh)})、牆鐘 ${fmt(group.budget.wallMinutes)} 分` : '沒有派工預算(草稿 budget → 合回點帳本 alignments;帶 --version 才讀得到)'
    const over = group.judgement.over.length ? ` ⚠️ 超:${group.judgement.over.join('、')}` : ''
    const unmeasured = group.judgement.unmeasured.length ? ` ⚠️ 量不到:${group.judgement.unmeasured.join('、')}` : ''
    console.log(`  ${group.name}(實作 ${group.roles.implement} 支、核對 ${group.roles.review} 支):合計 ${fmt(group.tokens.total)}(input ${fmt(group.tokens.input)}、output ${fmt(group.tokens.output)}、快取讀 ${fmt(group.tokens.cacheRead)}、快取寫 ${fmt(group.tokens.cacheWrite)});牆鐘 ${fmt(group.wallMinutes)} 分;${budget}${over}${unmeasured}`)
    if (group.split) console.log(`     新處理的 token 分類:產品類 ${fmt(group.split.product)}、工具類 ${fmt(group.split.tool)}、只讀 ${fmt(group.split.readOnly)};實作 ${fmt(group.perRole.implement.fresh)}(${group.perRole.implement.models.join('、') || '模型讀不到'})、核對 ${fmt(group.perRole.review.fresh)}(${group.perRole.review.models.join('、') || '模型讀不到'})`)
    console.log(`     待辦 ${group.backlog?.length ? group.backlog.join('、') : '讀不到(派工 prompt 沒有 --brief 行、開頭也沒有 BL 編號)'};模型 ${group.models?.length ? group.models.join('、') : '讀不到'}${formatStops(group.stops)}${formatPreToolStops(group.preToolStops)}`)
    for (const error of group.errors) console.log(`     ⚠️ ${error}`)
  }
  if (coordinator) console.log(`  協調者(主 session${coordinator.window ? `,${coordinator.window}` : ''}):合計 ${fmt(coordinator.tokens.total)}(output ${fmt(coordinator.tokens.output)});${coordinator.replies} 則回覆${formatStops(coordinator.stops)}${formatPreToolStops(coordinator.preToolStops)}`)
  const blind = agents.filter((agent) => !agent.package && agent.packageSource !== 'coordinator')
  if (blind.length) console.log(`  ⚠️ 認不出包 ${blind.length} 支(--record 前要 --assign):${blind.map((agent) => `${agent.id.slice(0, 8)}「${agent.description ?? ''}」`).join('、')}`)
  const inherited = agents.filter((agent) => agent.inherited)
  if (inherited.length) console.log(`  跨檔去重:${inherited.map((agent) => `${agent.id.slice(0, 8)} 跳過 ${agent.inherited} 則(別份紀錄已算)`).join('、')}`)
  console.log(`  共 ${agents.length} 支代理`)
}

/** 寫入前 hook 擋下帳的一段字(印表用;BL-501)。 */
export function formatPreToolStops(stops) {
  const rows = Object.entries(stops || {})
  if (!rows.length) return ';寫入前擋下 0 次'
  return `;寫入前擋下 ${rows.sort((a, b) => b[1].blocks - a[1].blocks).map(([id, row]) => `[${id}] ${row.blocks} 次(同工具重試 ${row.retried}、換工具 ${row.switched}、做別的 ${row.acted}、只改說法 ${row.rewordOnly}、沒回覆 ${row.noReply};花費 ${fmt(row.fresh)})`).join('、')}`
}

/** 擋下帳的一段字(印表用)。 */
function formatStops(stops) {
  const rows = Object.entries(stops || {})
  if (!rows.length) return ';擋下 0 次'
  return `;擋下 ${rows.map(([id, row]) => `[${id}] ${row.blocks} 次(只改說法 ${row.rewordOnly}、補了東西 ${row.amended}、別的工具 ${row.acted}、沒回覆 ${row.noReply};花費 ${fmt(row.fresh)})`).join('、')}`
}

/**
 * 舊紀錄補工作階段識別(BL-706):帳本裡要補的那幾筆(純函式)= 協調者有四項 token、沒有 session;version 給了就只取那一版。
 * 每筆帶重算用的窗:since 到 until,沒有 until = 記帳時間 at(--record 讀完紀錄才寫 at,中間協調者在等這一支指令,紀錄不會長)。
 */
export function sessionFillTargets(ledger, version = null) {
  return (ledger?.merges || []).map((merge, index) => ({ merge, index }))
    .filter(({ merge }) => merge?.coordinator && !merge.coordinator.session && TOKEN_FIELDS.every((field) => Number.isFinite(merge.coordinator.tokens?.[field])) && (!version || merge.version === version))
    .map(({ merge, index }) => ({ index, id: merge.id, version: merge.version, tokens: merge.coordinator.tokens, window: { since: merge.coordinator.since ?? null, until: merge.coordinator.until ?? merge.at ?? null } }))
}

/**
 * 補哪一份(純函式):targets = sessionFillTargets 的結果;readings = 每一份主 session 紀錄對每個目標重算的 { session, index, tokens, replies }。
 * 四項 token 逐字相等(而且至少一則回覆)的恰好一份 → 補那一份的 id;沒有 → unmatched;不只一份 → ambiguous。後兩種不補(量不到,不猜)。
 */
export function sessionFillPlan({ targets, readings }) {
  const same = (a, b) => TOKEN_FIELDS.every((field) => Number.isFinite(a?.[field]) && a[field] === b?.[field])
  const filled = []
  const unmatched = []
  const ambiguous = []
  for (const target of targets || []) {
    const sessions = [...new Set((readings || []).filter((reading) => reading.index === target.index && reading.replies > 0 && same(target.tokens, reading.tokens)).map((reading) => reading.session))]
    if (sessions.length === 1) filled.push({ index: target.index, id: target.id, version: target.version, session: sessions[0] })
    else if (!sessions.length) unmatched.push(target.id)
    else ambiguous.push({ id: target.id, sessions })
  }
  return { filled, unmatched, ambiguous }
}

/** 把 session 寫進那一筆的 coordinator(純函式;欄位順序同 --record:tokens、since、until、session,其餘照舊)。 */
export function withSession(coordinator, session) {
  const { tokens, since, until, session: _previous, ...rest } = coordinator
  return { tokens, since, until, session, ...rest }
}

/** 一份主 session 紀錄對每個目標各重算一次(I/O):讀一次檔、每行餵給每個目標各自的累加器(與 --record 同一支 createUsageAccumulator)。 */
async function readSessionForTargets(file, targets) {
  // token 與撤回規則無關;不帶撤回規則免得每次擋下都去跑 hook 的 jq
  const accumulators = targets.map((target) => ({ target, accumulator: createUsageAccumulator({ ...target.window, withdrawalRules: {} }) }))
  const input = createReadStream(file, { encoding: 'utf8' })
  for await (const line of createInterface({ input, crlfDelay: Infinity })) {
    const entry = parseTranscriptLine(line)
    if (entry) for (const { accumulator } of accumulators) accumulator.add(entry)
  }
  const session = sessionIdOf(file)
  return accumulators.map(({ target, accumulator }) => { const result = accumulator.result(); return { session, index: target.index, tokens: result.tokens, replies: result.replies } })
}

/** --fill-sessions(I/O):見檔頭「舊紀錄補識別」。 */
async function fillSessions(args) {
  const dirs = String(args['sessions-dir'] === true ? '' : args['sessions-dir'] || '').split(',').map((dir) => dir.trim()).filter(Boolean)
  if (!dirs.length) { console.error('用法:node scripts/tools/agent-token-readback.mjs --fill-sessions --sessions-dir=<對話紀錄資料夾>[,<資料夾>…] [--version=<版號>] [--dry-run]'); return 2 }
  const ledgerFile = resolve(args.ledger || LEDGER_PATH)
  const ledger = JSON.parse(readFileSync(ledgerFile, 'utf8'))
  const targets = sessionFillTargets(ledger, typeof args.version === 'string' ? args.version : null)
  if (!targets.length) { console.log('✓ 沒有要補的(協調者有讀數的每一筆都已經有 session)'); return 0 }
  const files = []
  for (const dir of dirs) {
    if (!existsSync(dir)) { console.error(`✗ 讀不到對話紀錄資料夾(${dirs.indexOf(dir) + 1} 號)—— 不補(讀不到 ≠ 沒有)`); return 1 }
    files.push(...readdirSync(dir).filter((name) => /\.jsonl$/.test(name) && sessionIdOf(name)).map((name) => join(dir, name)))
  }
  const readings = []
  for (const file of files) readings.push(...await readSessionForTargets(file, targets))
  const plan = sessionFillPlan({ targets, readings })
  const byIndex = new Map(plan.filled.map((item) => [item.index, item.session]))
  const next = { ...ledger, merges: ledger.merges.map((merge, index) => (byIndex.has(index) ? { ...merge, coordinator: withSession(merge.coordinator, byIndex.get(index)) } : merge)) }
  const errors = validateLedger(next)
  if (errors.length) { console.error(`✗ 不寫:\n  ${errors.join('\n  ')}`); return 1 }
  if (!args['dry-run'] && plan.filled.length) writeFileSync(ledgerFile, ledgerText(next))
  const bySession = new Map()
  for (const item of plan.filled) bySession.set(item.session, [...(bySession.get(item.session) ?? []), `${item.version} ${item.id}`])
  console.log(`${args['dry-run'] ? '(--dry-run,不寫)' : '✓'} 要補 ${targets.length} 筆、讀了 ${files.length} 份主 session 紀錄:補 ${plan.filled.length} 筆`)
  for (const [session, ids] of bySession) console.log(`  ${session}:${ids.join('、')}`)
  if (plan.unmatched.length) console.log(`  ⚠️ 沒有一份紀錄重算得出同樣的四項 token(不補,讀者記量不到):${plan.unmatched.join('、')}`)
  for (const item of plan.ambiguous) console.log(`  ⚠️ ${item.id} 有 ${item.sessions.length} 份紀錄算得出同樣的讀數(不補):${item.sessions.join('、')}`)
  return 0
}

/**
 * CI 到綠的輪數(G-22,0.1.0-beta.168 起;記帳自己算,不靠手填 --ci-rounds)。一個合回點的 CI 輪 = 它的 head(與 --ci-head)
 * 加上 head 之後第一父鏈上、下一個合回之前的每個 commit(CI 紅、修正再推仍是同一個合回點)在 ci.yml 跑的每一次(含重跑的每一次 attempt)。
 * roundRangeOf(I/O 注入 git):回 { shas, closed } —— shas = [ciHead?, head, 之後的修正 commit…];closed = head 之後已經有下一個合回
 *(第二個 parent 不在 origin/main 上的 merge commit,或帶 Merge-Package 尾行的 commit),範圍到它之前為止;還沒有 = 範圍沒收(後面可能還會再推)。
 * head 不在 tip 的第一父鏈上、但在歷史裡(整條分支後來被別條線當第二 parent 合進去;0.1.0-beta.168 的 168-mp-ci6)→ 帶 viaMerge
 * 才沿合進來的那一側算,範圍到那個 merge 之前為止(closed);同一側後面又推了修正、分幾次合進來的(168-mp-next17),每一次都算進來。只有帳本裡的 head 帶它(--record 已驗過它帶進合回);一般查詢不帶,包內 commit 不會被當成合回點。head 不在 tip 的歷史裡 / git 失敗 → null(量不到)。
 */
export function roundRangeOf(git, { head, ciHead = null, tip = 'HEAD', viaMerge = false }) {
  if (!/^[0-9a-f]{40}$/.test(String(head ?? ''))) return null
  if (!git(['merge-base', '--is-ancestor', head, tip])?.ok) return null
  const log = git(['log', '--first-parent', '--reverse', '--format=%H%x00%P%x00%B%x1e', `${head}..${tip}`])
  if (!log?.ok) return null
  const rows = log.stdout.split('\x1e').map((record) => record.replace(/^\n+/, '').split('\x00')).filter(([sha]) => /^[0-9a-f]{40}$/.test(sha ?? ''))
    .map(([sha, parents, body]) => ({ sha, parents: String(parents ?? '').trim().split(/\s+/), body }))
  if (rows.length && rows[0].parents[0] !== head) {
    const has = (parent) => git(['merge-base', '--is-ancestor', head, parent])?.ok
    const sides = viaMerge ? [...new Set(rows.flatMap((row) => row.parents.slice(1).filter(has)))] : []
    const ranges = sides.map((side) => roundRangeOf(git, { head, ciHead, tip: side, viaMerge })).filter(Boolean)
    return ranges.length ? { shas: [...new Set(ranges.flatMap((range) => range.shas))], closed: true } : null
  }
  const shas = [...(ciHead && ciHead !== head ? [ciHead] : []), head]
  for (const { sha, parents: [, second], body } of rows) {
    const packageMerge = second && !git(['merge-base', '--is-ancestor', second, 'origin/main'])?.ok
    if (packageMerge || packageTrailersOf(body).length) return { shas, closed: true }
    shas.push(sha)
  }
  return { shas, closed: false }
}

/**
 * 輪數(純函式;判定表在 scripts/tests/tools/test-agent-token-readback.mjs「G-22」)。runs = 範圍裡每個 commit 的 ci.yml workflow runs
 *(GitHub 的 workflow_runs 形狀:id、head_sha、event、status、conclusion、run_attempt、created_at);event = 記帳那一輪(ci.runId)的 event,
 * 只算同一種觸發(PR 那一條路,不把 push 到別處的混進來)。取消 / 略過的不算輪數;被取消的另列在 cancelled(通常是下一次推送取代),
 * 不算紅、也不算量到;依 created_at 由舊到新,
 * 每一個 run 算 run_attempt 輪(只重跑紅的那一次 = 多一輪),到第一個 success 為止。
 * 回 { state, rounds, green, runs, reason? }:到綠了 → measured;還有沒跑完的(排在綠的之前)→ pending;範圍收了還沒綠 → measured、green false;
 * 範圍沒收、也還沒綠 → pending(後面還可能再推);只有被取消的 → 範圍收了是 cancelled、沒收是 pending;一個都沒有 → unmeasured。
 */
export function countCiRounds(runs, { event = null, closed = false } = {}) {
  const same = [...new Map((runs || []).filter((run) => run && /^\d+$/.test(String(run.id)) && (event === null || run.event === event)).map((run) => [String(run.id), run])).values()]
  const cancelled = same.filter((run) => run.status === 'completed' && run.conclusion === 'cancelled').map((run) => String(run.id)).sort()
  const extra = cancelled.length ? { cancelled } : {}
  const usable = same.filter((run) => !(run.status === 'completed' && ['cancelled', 'skipped'].includes(String(run.conclusion))))
    .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)) || Number(a.id) - Number(b.id))
  if (!usable.length && cancelled.length) return { state: closed ? 'cancelled' : 'pending', rounds: null, green: false, runs: [], reason: `run ${cancelled.join('、')} 被取消(通常是下一次推送取代),沒有結論`, ...extra }
  if (!usable.length) return { state: 'unmeasured', rounds: null, green: false, runs: [], reason: '範圍裡的 commit 沒有一輪 ci.yml(同一種觸發)' }
  let rounds = 0
  const counted = []
  for (const run of usable) {
    if (run.status !== 'completed') return { state: 'pending', rounds: null, green: false, runs: counted, reason: `run ${run.id} 還沒跑完`, ...extra }
    const attempts = Number.isInteger(run.run_attempt) && run.run_attempt >= 1 ? run.run_attempt : 1
    rounds += attempts
    counted.push({ id: String(run.id), sha: String(run.head_sha ?? ''), attempts, conclusion: String(run.conclusion ?? '') })
    if (run.conclusion === 'success') return { state: 'measured', rounds, green: true, runs: counted, ...extra }
  }
  return closed ? { state: 'measured', rounds, green: false, runs: counted, ...extra } : { state: 'pending', rounds: null, green: false, runs: counted, reason: '還沒綠,這個合回點之後還可能再推', ...extra }
}

/**
 * 讀輪數(I/O 注入;--record 與 --fill-rounds 共用):記帳那一輪(runId)讀 event 與 head_sha;head_sha 要在範圍裡(不在 = 記的 runId
 * 不是這個合回點的,unmeasured);範圍每個 commit 讀 repos/<repo>/actions/workflows/<ci.yml>/runs?head_sha=<sha>(唯讀 GET、不讀 log)。
 * 任一頁讀不到 → unmeasured(量不到 ≠ 1 輪)。回 countCiRounds 的結果(多帶 shas 與 closed,讀者看得到範圍)。
 */
export function readCiRounds({ repository, runId, range, githubBatch, ciWorkflowFile = 'ci.yml' }) {
  const fail = (reason) => ({ state: 'unmeasured', rounds: null, green: false, runs: [], reason })
  if (!repository) return fail('讀不到 repository(infra/governance/release-workflow.json automation.repository)')
  if (!/^\d+$/.test(String(runId ?? ''))) return fail(`run id「${runId ?? ''}」不是數字`)
  if (!range) return fail('讀不到這個合回點的 commit 範圍(head 不在目前分支的第一父鏈上,或 git 失敗)')
  const runResponse = githubBatch([`repos/${repository}/actions/runs/${runId}`])[0]
  let run = null
  try { run = runResponse?.ok ? JSON.parse(runResponse.text) : null } catch { run = null }
  if (!run || String(run.id) !== String(runId)) return fail(`讀不到 run ${runId}(HTTP ${runResponse?.code ?? '?'};過期或沒有權限)`)
  if (!range.shas.includes(String(run.head_sha))) return fail(`run ${runId} 跑的是 ${String(run.head_sha).slice(0, 8)},不在這個合回點的範圍(${range.shas.map((sha) => sha.slice(0, 8)).join('、')})`)
  const pages = githubBatch(range.shas.map((sha) => `repos/${repository}/actions/workflows/${ciWorkflowFile}/runs?head_sha=${sha}&per_page=100`))
  const runs = []
  for (const [index, page] of range.shas.entries()) {
    let body = null
    try { body = pages[index]?.ok ? JSON.parse(pages[index].text) : null } catch { body = null }
    if (!body || !Array.isArray(body.workflow_runs)) return fail(`讀不到 ${range.shas[index].slice(0, 8)} 的 ci.yml runs(HTTP ${pages[index]?.code ?? '?'})`)
    if (Number.isInteger(body.total_count) && body.total_count > body.workflow_runs.length) return fail(`${range.shas[index].slice(0, 8)} 的 ci.yml runs 超過一頁(${body.total_count} 筆),清單不完整`)
    runs.push(...body.workflow_runs.filter((item) => String(item?.head_sha) === range.shas[index]))
  }
  return { ...countCiRounds(runs, { event: typeof run.event === 'string' ? run.event : null, closed: range.closed }), shas: [...range.shas], closed: range.closed }
}

/**
 * 舊筆的範圍(I/O 注入;檔頭「舊筆一次性回填」):head 不在現在這條分支的歷史裡時,從記的 runId 找那一輪 → 它所屬的 PR → PR 最後的 commit 當尾端,
 * 再交給同一支 roundRangeOf。記的那一輪跑在 head 之前(先推、記帳時 head 已往後)→ 從那一輪的 commit 沿第一父鏈接到 head;中間有別的合回點的 head
 *(otherHeads)= 記的 runId 是別的合回點的,不算。回 { runId, pull, range, runOfJob? } 或 { reason }。
 */
export function pastRoundRange({ merge, repository, githubBatch, git, ciWorkflowFile = 'ci.yml', otherHeads = [] }) {
  const get = (path) => { const res = githubBatch([`repos/${repository}/${path}`])[0]; try { return res?.ok ? JSON.parse(res.text) : null } catch { return null } }
  const recorded = String(merge?.ci?.runId ?? '')
  if (!repository || !/^\d+$/.test(recorded)) return { reason: `讀不到 repository 或 run id「${recorded}」不是數字` }
  let run = get(`actions/runs/${recorded}`)
  const job = run ? null : get(`actions/jobs/${recorded}`)
  if (/^\d+$/.test(String(job?.run_id ?? ''))) run = get(`actions/runs/${job.run_id}`)
  if (!run) return { reason: `編號 ${recorded} 在 GitHub 的輪與 job 兩邊都讀不到(過期、沒有權限或記錯)` }
  const file = String(run.path ?? '').split('@')[0]
  if (!file.endsWith(`/${ciWorkflowFile}`)) return { reason: `run ${run.id} 是 ${file || '不明的 workflow'} 的輪,不是 ${ciWorkflowFile}` }
  const pulls = get(`pulls?head=${repository.split('/')[0]}:${encodeURIComponent(run.head_branch)}&state=all&per_page=100`)
  if (!Array.isArray(pulls)) return { reason: `讀不到分支 ${run.head_branch} 的 PR 清單` }
  const at = Date.parse(run.created_at)
  const pull = pulls.find((item) => Date.parse(item.created_at) <= at && (!item.closed_at || at <= Date.parse(item.closed_at)))
  const tip = pull?.head?.sha
  if (!pull) return { reason: `run ${run.id}(${run.created_at})不在分支 ${run.head_branch} 任何一個 PR 開著的期間` }
  if (!git(['cat-file', '-e', `${tip}^{commit}`])?.ok) return { reason: `PR #${pull.number} 最後的 commit ${String(tip).slice(0, 8)} 不在這台(git fetch origin refs/pull/${pull.number}/head 之後重跑)` }
  const range = roundRangeOf(git, { head: merge.head, ciHead: merge.ci.head ?? null, tip, viaMerge: true })
  if (!range) return { reason: `head ${String(merge.head).slice(0, 8)} 不在 PR #${pull.number} 最後那條歷史裡` }
  let before = []
  if (!range.shas.includes(run.head_sha)) {
    const log = git(['log', '--first-parent', '--reverse', '--format=%H %P', `${run.head_sha}..${merge.head}`])
    const rows = log?.ok ? log.stdout.trim().split('\n').filter(Boolean).map((row) => row.split(' ')) : []
    if (rows[0]?.[1] !== run.head_sha) return { reason: `run ${run.id} 跑的 ${String(run.head_sha).slice(0, 8)} 不在這個合回點的範圍(從 head ${String(merge.head).slice(0, 8)} 起)` }
    before = [run.head_sha, ...rows.map(([sha]) => sha).filter((sha) => sha !== merge.head)]
    const crossed = before.find((sha) => otherHeads.includes(sha))
    if (crossed) return { reason: `run ${run.id} 到 head 之間隔著別的合回點(head ${crossed.slice(0, 8)}),記的 runId 不是這一筆的` }
  }
  return { runId: String(run.id), pull: pull.number, range: { shas: [...before, ...range.shas], closed: range.closed || pull.state === 'closed' }, ...(job ? { runOfJob: String(run.id) } : {}) }
}

/**
 * 同一批合回在這一筆的範圍之前就推過、讀回過的輪(純函式;檔頭 roundsRead.earlier)。runs = 同一分支、同一種觸發的 ci.yml 輪;shas = 這一筆的範圍;
 * has(a, b) = a 是不是 b 的祖先(或同一個)。取消 / 略過 / 沒跑完的不算;不帶這一筆任何一個合回的 = 別的推送(前一筆的修正、還沒合回時的推送),不算。
 */
export function earlierRounds({ runs, merge, shas, has }) {
  return runs.filter((run) => run?.status === 'completed' && !['cancelled', 'skipped'].includes(String(run.conclusion)) && !shas.includes(run.head_sha)
    && has(run.head_sha, merge.head) && (merge.covers ?? []).some((cover) => has(cover, run.head_sha)))
    .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))
    .map((run) => ({ id: String(run.id), sha: String(run.head_sha), attempts: Number.isInteger(run.run_attempt) && run.run_attempt >= 1 ? run.run_attempt : 1, conclusion: String(run.conclusion) }))
}

/** 一個 commit 的祖先一次讀完再查(輪數 × 合回數逐對問 git 要跑上千次、約 8 分鐘);讀不到那個 commit = 不是祖先,同 merge-base --is-ancestor 失敗。 */
export function ancestryOf(git) {
  const seen = new Map()
  return (a, b) => {
    if (!seen.has(b)) { const out = git(['rev-list', b]); seen.set(b, new Set(out?.ok ? out.stdout.split('\n') : [])) }
    return a === b || seen.get(b).has(a)
  }
}

/** earlierRounds 的讀法(I/O 注入):記的那一輪 → 分支與觸發 → 那條分支全部的 ci.yml 輪(逐頁讀滿 total_count)。讀不到 → null(量不到,不是 0 輪)。 */
function readEarlierRounds({ merge, runId, shas, repository, githubBatch, git, ciWorkflowFile }) {
  const get = (path) => { const res = githubBatch([`repos/${repository}/${path}`])[0]; try { return res?.ok ? JSON.parse(res.text) : null } catch { return null } }
  const run = get(`actions/runs/${runId}`)
  if (!run?.head_branch || !run.event) return null
  const runs = []
  for (let page = 1; page <= 10; page++) {
    const body = get(`actions/workflows/${ciWorkflowFile}/runs?branch=${encodeURIComponent(run.head_branch)}&event=${run.event}&per_page=100&page=${page}`)
    if (!Array.isArray(body?.workflow_runs)) return null
    runs.push(...body.workflow_runs)
    if (runs.length >= body.total_count) return earlierRounds({ runs, merge, shas, has: ancestryOf(git) })
    if (!body.workflow_runs.length) return null
  }
  return null
}

/**
 * 一筆的輪數(--record、--fill-rounds、--backfill-rounds 共用,I/O 注入):先用現在這條分支的歷史(roundRangeOf);讀不到才走 pastRoundRange,
 * 兩條都用同一支 readCiRounds 數。走後者時多記 pull(所屬 PR)與 runOfJob(記的 runId 其實是 job 編號時,它所屬的那一輪)。
 */
export function readMergeRounds(merge, { repository, githubBatch, git, ciWorkflowFile = 'ci.yml', otherHeads = [] }) {
  const unmeasured = (reason) => ({ state: 'unmeasured', rounds: null, green: false, runs: [], reason })
  let value = readCiRounds({ repository, runId: merge.ci.runId, range: roundRangeOf(git, { head: merge.head, ciHead: merge.ci.head ?? null, viaMerge: true }), ciWorkflowFile, githubBatch })
  if (value.state === 'unmeasured') {
    const past = pastRoundRange({ merge, repository, githubBatch, git, ciWorkflowFile, otherHeads })
    if (past.reason) return unmeasured(past.reason)
    value = { ...readCiRounds({ repository, runId: past.runId, range: past.range, ciWorkflowFile, githubBatch }), pull: past.pull, ...(past.runOfJob ? { runOfJob: past.runOfJob } : {}) }
  }
  if (value.state === 'unmeasured') return value
  const first = value.runs[0]
  if (merge.ci.firstReadback === 'failure' && first?.id === String(value.runOfJob ?? merge.ci.runId) && first.conclusion === 'success' && first.attempts === 1) return unmeasured(`首輪記 failure,但記的 run ${first.id} 是綠的 —— 記的 runId 不是首輪那一輪,前面紅過的輪數不到`)
  const earlier = readEarlierRounds({ merge, runId: value.runOfJob ?? merge.ci.runId, shas: value.shas, repository, githubBatch, git, ciWorkflowFile })
  return { ...value, ...(earlier ? { earlier } : {}) }
}

/** --record 那條路交給 readMergeRounds 的那一筆(純函式)。首輪結論要一起交:少了它,「首輪記紅、記的那一輪卻是綠的」會被算成 1 輪到綠 */
export function recordRoundsTarget({ head, covers, ciHead = null, args }) {
  return { head, covers, ci: { runId: String(args['ci-run']), head: ciHead ?? null, firstReadback: args['ci-first'] ?? null } }
}

/**
 * 同一輪不能算進兩個合回點(純函式)。ids = 這一次回填的代號:它數到的某一輪,別的筆也記成自己的那一輪(ci.runId 或 runOfJob)、或兩筆都數到而都不是自己的
 * → 這一筆改記 unmeasured、寫是哪一筆。那一輪是自己的、別筆只是數到 → 問題在別筆,這一筆照留。回 Map(代號 → 理由)。
 */
export function dropSharedRuns(merges, ids) {
  const ownOf = (merge) => String(merge.ci?.roundsRead?.runOfJob ?? merge.ci?.runId ?? '')
  const dropped = new Map()
  for (const merge of merges.filter((item) => ids.includes(item.id))) {
    for (const { id: run } of merge.ci.roundsRead?.runs ?? []) {
      const mine = ownOf(merge) === run
      const other = merges.find((item) => item !== merge && (ownOf(item) === run || (!mine && item.ci?.roundsRead?.runs?.some((row) => row.id === run))))
      if (other) { dropped.set(merge.id, `run ${run} 也算在合回點「${other.id}」,分不出是哪一筆的`); break }
    }
  }
  return dropped
}

/**
 * 舊筆回填(純函式;--backfill-rounds;read = merge → readMergeRounds 的結果)。只碰有 runId、ci.rounds 沒有數、而且沒有 roundsRead 或是 unmeasured 的筆;
 * 手填過的、還沒收的(pending,由 --fill-rounds 補)一個字不動;讀到過而缺 earlier 的只補那一欄。讀出來跟帳本一樣 → unchanged。回 { next, filled, unchanged, kept }。
 */
export function backfillRounds(ledger, read, { version = null } = {}) {
  const all = ledger?.merges ?? []
  const scope = all.filter((merge) => (!version || merge?.version === version) && /^\d+$/.test(String(merge?.ci?.runId ?? '')))
  const ids = scope.filter((merge) => !Number.isInteger(merge.ci.rounds) && [undefined, 'unmeasured'].includes(merge.ci.roundsRead?.state)).map((merge) => merge.id)
  const partial = scope.filter((merge) => ['measured', 'cancelled'].includes(merge.ci.roundsRead?.state) && !merge.ci.roundsRead.earlier).map((merge) => merge.id)
  const withRounds = (merge, value) => { const { runId, firstReadback, rounds: _rounds, roundsRead: _read, ...rest } = merge.ci; return { ...merge, ci: { runId, firstReadback, rounds: value.state === 'measured' ? value.rounds : null, roundsRead: value, ...rest } } }
  const withEarlier = (merge, { earlier }) => (earlier ? { ...merge, ci: { ...merge.ci, roundsRead: { ...merge.ci.roundsRead, earlier } } } : merge)
  let merges = all.map((merge) => (ids.includes(merge.id) ? withRounds(merge, read(merge)) : partial.includes(merge.id) ? withEarlier(merge, read(merge)) : merge))
  const dropped = dropSharedRuns(merges, ids)
  merges = merges.map((merge) => (dropped.has(merge.id) ? withRounds(merge, { state: 'unmeasured', rounds: null, green: false, runs: [], reason: dropped.get(merge.id) }) : merge))
  const same = (id) => JSON.stringify(merges.find((merge) => merge.id === id).ci) === JSON.stringify(all.find((merge) => merge.id === id).ci)
  return { next: { ...ledger, merges }, filled: [...ids, ...partial].filter((id) => !same(id)), unchanged: [...ids, ...partial].filter(same), kept: scope.filter((merge) => ![...ids, ...partial].includes(merge.id)).map((merge) => merge.id) }
}

/** ci.roundsRead 的形狀(唯一住處;validateLedger 驗)。measured 時 ci.rounds 要等於它的 rounds。 */
export function roundsReadProblems(value, rounds, where) {
  if (value === undefined) return []
  const ok = value && typeof value === 'object' && ['measured', 'pending', 'cancelled', 'unmeasured'].includes(value.state) && Array.isArray(value.runs)
    && value.runs.every((run) => /^\d+$/.test(String(run?.id)) && Number.isInteger(run?.attempts) && run.attempts >= 1 && typeof run?.conclusion === 'string')
    && (value.earlier === undefined || (Array.isArray(value.earlier) && value.earlier.every((run) => /^\d+$/.test(String(run?.id)) && Number.isInteger(run?.attempts) && !value.runs.some((row) => row.id === run.id))))
    && (value.state === 'measured' ? Number.isInteger(value.rounds) && value.rounds >= 1 && typeof value.green === 'boolean' && rounds === value.rounds : value.rounds === null && typeof value.reason === 'string' && value.reason.length > 0)
  return ok ? [] : [`${where} 要是 { state: measured | pending | cancelled | unmeasured, rounds, green, runs[{ id, sha, attempts, conclusion }], earlier?(同形、不與 runs 重複), reason? }(measured 時 ci.rounds 要等於 rounds;readCiRounds)`]
}

/**
 * 補還沒收的輪數(純函式;read = merge → readCiRounds 的結果)。只碰 ci.roundsRead.state = pending(範圍還沒收)或 unmeasured(那時讀不到、也沒手填)的筆;
 * 沒有 roundsRead 的舊筆不動(沒手填輪數的由 --backfill-rounds 補;手填的讀者照舊讀 ci.rounds)。讀出來跟帳本一樣 → unchanged。
 */
export function fillPendingRounds(ledger, read) {
  const filled = []
  const unchanged = []
  const merges = (ledger?.merges ?? []).map((merge) => {
    if (!['pending', 'unmeasured'].includes(merge?.ci?.roundsRead?.state)) return merge
    if (Number.isInteger(merge.ci.rounds)) return merge
    const value = read(merge)
    if (JSON.stringify(value) === JSON.stringify(merge.ci.roundsRead)) { unchanged.push(merge.id); return merge }
    filled.push(merge.id)
    return { ...merge, ci: { ...merge.ci, rounds: value.state === 'measured' ? value.rounds : null, roundsRead: value } }
  })
  return { next: { ...ledger, merges }, filled, unchanged }
}

/** --record / --fill-rounds / --backfill-rounds 讀輪數的那一支(I/O:GitHub 唯讀 GET 與本機 git)。 */
async function roundsReader(ledger) {
  const automation = (() => { try { return JSON.parse(readFileSync(resolve('infra/governance/release-workflow.json'), 'utf8')).automation } catch { return null } })()
  const { curlGitHubParallel } = await import('./release-orchestrator.mjs')
  const git = (gitArgs) => { const out = spawnSync('git', gitArgs, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }); return { ok: out.status === 0, stdout: out.stdout || '' } }
  // 同一個 GET 一次執行只送一次(同一條分支的輪清單每一筆都要讀);讀失敗的不留,下一筆再試
  const seen = new Map()
  const githubBatch = (paths) => {
    const need = paths.filter((path) => !seen.has(path))
    const failed = new Map()
    curlGitHubParallel(need).forEach((res, index) => (res?.ok ? seen : failed).set(need[index], res))
    return paths.map((path) => seen.get(path) ?? failed.get(path))
  }
  return (merge) => readMergeRounds(merge, { repository: automation?.repository ?? null, ciWorkflowFile: automation?.ciWorkflow?.file ?? 'ci.yml', githubBatch, git, otherHeads: ledger.merges.filter((item) => item.id !== merge.id).map((item) => item.head) })
}

/** --fill-rounds(還沒收與沒讀到的重讀)與 --backfill-rounds(舊筆回填);檔頭「CI 到綠的輪數」。讀出來一樣不寫。--dry-run 只印。 */
async function fillRoundsCli(args) {
  const ledgerFile = resolve(args.ledger || LEDGER_PATH)
  let ledger
  try { ledger = JSON.parse(readFileSync(ledgerFile, 'utf8')) } catch (error) { console.error(`✗ 讀不到合回點帳本 ${ledgerFile}(${error.message})`); return 1 }
  const read = await roundsReader(ledger)
  const result = args['backfill-rounds'] ? backfillRounds(ledger, read, { version: typeof args.version === 'string' ? args.version : null }) : fillPendingRounds(ledger, read)
  const errors = validateLedger(result.next)
  if (errors.length) { console.error(`✗ 不寫:\n  ${errors.join('\n  ')}`); return 1 }
  if (!args['dry-run'] && result.filled.length) writeFileSync(ledgerFile, ledgerText(result.next))
  console.log(`${args['dry-run'] ? '(--dry-run,不寫)' : '✓'} CI 到綠的輪數:補 ${result.filled.length} 筆、讀出來一樣不寫 ${result.unchanged.length} 筆${result.kept ? `、已有數或還沒收不碰 ${result.kept.length} 筆` : ''}`)
  for (const id of [...result.filled, ...result.unchanged]) console.log(`  ${id}:${formatRounds(result.next.merges.find((m) => m.id === id).ci.roundsRead)}`)
  return 0
}

/** 一行字(印表用)。 */
export function formatRounds(value) {
  if (!value) return '量不到(沒有讀)'
  const earlier = value.earlier?.length ? `;同一批合回之前另讀回 ${value.earlier.reduce((sum, run) => sum + run.attempts, 0)} 輪(${value.earlier.map((run) => `${run.id} ${run.conclusion}`).join('、')})` : ''
  if (value.state === 'measured') return `${value.rounds} 輪${value.green ? '到綠' : '(範圍收了還沒綠)'}(${value.runs.map((run) => `${run.id}×${run.attempts} ${run.conclusion}`).join('、')})${earlier}`
  return `${{ pending: '還沒收', cancelled: '被取消' }[value.state] ?? '量不到'}(${value.reason})${earlier}`
}

/** --backfill-first-failures(檔頭「首輪紅的步驟」):帳本裡有 ci.runId、首輪紅的步驟還沒量到的每一筆,用 readFirstFailures 補。 */
async function backfillFirstFailuresCli(args) {
  const ledgerFile = resolve(args.ledger || LEDGER_PATH)
  let ledger
  try { ledger = JSON.parse(readFileSync(ledgerFile, 'utf8')) } catch (error) { console.error(`✗ 讀不到合回點帳本 ${ledgerFile}(${error.message})`); return 1 }
  const automation = (() => { try { return JSON.parse(readFileSync(resolve('infra/governance/release-workflow.json'), 'utf8')).automation } catch { return null } })()
  const { curlGitHubParallel } = await import('./release-orchestrator.mjs')
  const git = (gitArgs) => { const out = spawnSync('git', gitArgs, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }); return { ok: out.status === 0, stdout: out.stdout || '' } }
  const read = (runId, firstReadback) => readFirstFailures({ repository: automation?.repository ?? null, runId, firstReadback, ciWorkflowFile: automation?.ciWorkflow?.file ?? 'ci.yml', githubBatch: (paths) => curlGitHubParallel(paths), git })
  const result = backfillFirstFailures(ledger, read, { version: typeof args.version === 'string' ? args.version : null })
  const errors = validateLedger(result.next)
  if (errors.length) { console.error(`✗ 不寫:\n  ${errors.join('\n  ')}`); return 1 }
  if (!args['dry-run'] && result.filled.length) writeFileSync(ledgerFile, ledgerText(result.next))
  const byState = (ids) => ids.map((id) => result.next.merges.find((m) => m.id === id)).reduce((acc, m) => { const k = m.ci.firstFailures.state; acc[k] = (acc[k] ?? 0) + 1; return acc }, {})
  console.log(`${args['dry-run'] ? '(--dry-run,不寫)' : '✓'} 首輪紅的步驟:補 ${result.filled.length} 筆(${JSON.stringify(byState(result.filled))})、讀出來一樣不寫 ${result.unchanged.length} 筆、已量到不重讀 ${result.kept.length} 筆`)
  for (const id of [...result.filled, ...result.unchanged]) {
    const value = result.next.merges.find((m) => m.id === id).ci.firstFailures
    console.log(`  ${id}:${value.state === 'measured' ? (value.steps.length ? value.steps.map((row) => `${row.job ?? `(${row.jobName})`} › ${row.step ?? '(步驟以外)'}`).join('、') : '首輪沒有紅的步驟') : `量不到(${value.reason})`}`)
  }
  return 0
}

/** --record 讀哪幾張收據(純函式):--receipts=<a,b> 一張或幾張;--receipt=<檔> 是單張的寫法(0.1.0-beta.167 之前與 relflow 包的用法)。
 *  兩個一起給 = 錯(同一張可能被算兩次)、只寫旗標沒給檔名 = 錯。回 { files, problem }。 */
export function receiptFilesOf(args = {}) {
  if (args.receipt === true || args.receipts === true) return { files: [], problem: '--receipt / --receipts 要用 = 接檔名' }
  const many = String(args.receipts ?? '').split(',').map((item) => item.trim()).filter(Boolean)
  const one = String(args.receipt ?? '').trim()
  if (one && many.length) return { files: [], problem: '--receipt 與 --receipts 擇一(單張用 --receipt=<檔>,幾張用 --receipts=<a,b>)' }
  return { files: one ? [one] : many, problem: null }
}

function parseArgs(argv) {
  const out = { transcripts: [], fixesUnmeasured: [], usageUnmeasured: [] }
  for (const arg of argv) {
    const [key, ...rest] = arg.replace(/^--/, '').split('=')
    const value = rest.join('=')
    if (key === 'transcript') out.transcripts.push(value)
    else if (key === 'required-fixes-unmeasured') out.fixesUnmeasured.push(value)
    else if (key === 'usage-unmeasured') out.usageUnmeasured.push(value)
    else out[key] = value === '' ? true : value
  }
  return out
}

/** failure-class-registry.json 的 skill:<名> 列 costSeconds(粗估);讀不到 = {}。 */
function skillEstimates() {
  try {
    const registry = JSON.parse(readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../../packages/design-system/ds-canonical/references/failure-class-registry.json'), 'utf8'))
    return Object.fromEntries((registry.defenses || []).filter((row) => /^skill:/.test(row.id) && Number.isFinite(row.costSeconds)).map((row) => [row.id.slice(6), row.costSeconds]))
  } catch { return {} }
}

function printSkills(executions) {
  console.log('技能一次執行的花費(attributionSkill;主 session 同一支技能連續的回覆 = 一次,途中派出的子代理併入)')
  if (!executions.length) console.log('  這段紀錄沒有任何回覆帶 attributionSkill —— 技能量不到(不是 0 次)')
  for (const item of executions) {
    const estimate = item.estimateSeconds === null ? '清單沒有估計' : `清單估 ${fmt(item.estimateSeconds)} 秒`
    console.log(`  /${item.skill} ${item.firstAt}:新處理 ${fmt(item.fresh)}、四項合計 ${fmt(item.total)};牆鐘 ${fmt(item.seconds)} 秒(${estimate});代理 ${item.agents.join('、')}`)
  }
}

const readLedger = (args) => JSON.parse(readFileSync(resolve(args.ledger || LEDGER_PATH), 'utf8'))

/** --fill(檔頭「量不到也要記」):補那一筆記成量不到的格。readOf(merge, ledger) = 從 session 讀回的讀數;null = 只補必修數。 */
function fillCli(args, readOf) {
  const ledgerFile = resolve(args.ledger || LEDGER_PATH)
  let ledger
  try { ledger = readLedger(args) } catch (error) { console.error(`✗ 讀不到合回點帳本 ${ledgerFile}(${error.message})`); return 1 }
  const index = ledger.merges.findIndex((merge) => merge.id === args.fill)
  if (index < 0) { console.error(`✗ 合回點紀錄不寫:帳本沒有「${args.fill}」這一筆`); return 1 }
  const merge = ledger.merges[index]
  const counts = requiredFixesOf({ counts: args['required-fixes'] ?? '', packageNames: merge.packages.map((pkg) => pkg.name) })
  const returned = returnCountsOf(args.returns, merge.packages.map((pkg) => pkg.name))
  const { entry, problems } = fillMergeEntry(merge, { read: readOf ? readOf(merge, ledger) : null, fixes: counts.fixes, returns: returned.counts })
  const next = entry && { ...ledger, merges: ledger.merges.with(index, entry) }
  const errors = [...counts.problems, ...returned.problems, ...problems, ...(next ? validateLedger(next) : [])]
  if (errors.length) { console.error(`✗ 合回點紀錄不寫:\n  ${errors.join('\n  ')}`); return 1 }
  if (!args['dry-run']) writeFileSync(ledgerFile, ledgerText(next))
  const left = [...(entry.unmeasured ? ['花費'] : []), ...entry.packages.filter((pkg) => pkg.requiredFixes === null).map((pkg) => `${pkg.name} 的必修數`)]
  console.log(`${args['dry-run'] ? '(--dry-run,不寫)' : '✓'} 補「${entry.id}」${left.length ? `,仍量不到:${left.join('、')}` : ',沒有量不到的格了'}`)
  const gap = usageGapText(entry, next.merges)
  if (gap) console.log(gap)
  return 0
}

/** --fill-budgets:一次把這一版帳本裡沒對到預算的包,用 alignments 的草稿預算補上(fillDraftBudgets)。 */
function fillBudgetsCli(args) {
  const ledgerFile = resolve(args.ledger || LEDGER_PATH)
  if (typeof args.version !== 'string') { console.error('✗ --fill-budgets 要帶 --version=<版號>'); return 2 }
  let ledger
  try { ledger = JSON.parse(readFileSync(ledgerFile, 'utf8')) } catch (error) { console.error(`✗ 讀不到合回點帳本 ${ledgerFile}(${error.message})`); return 1 }
  const { next, filled } = fillDraftBudgets(ledger, args.version)
  const errors = validateLedger(next)
  if (errors.length) { console.error(`✗ 不寫:\n  ${errors.join('\n  ')}`); return 1 }
  if (!args['dry-run'] && filled.length) writeFileSync(ledgerFile, ledgerText(next))
  const left = next.merges.filter((merge) => merge.version === args.version && String(merge.at ?? '') >= DRAFT_BUDGET_FILL_FROM).flatMap((merge) => merge.packages.filter((pkg) => !pkg.budget).map((pkg) => `${merge.id}/${pkg.name}`))
  console.log(`${args['dry-run'] ? '(--dry-run,不寫)' : '✓'} 派工預算(${DRAFT_BUDGET_FILL_FROM} 起記的合回點):補 ${filled.length} 包次;仍沒有 ${left.length} 包次(那一包的草稿沒進包 × 目標表,或草稿沒寫預算)`)
  for (const item of filled) console.log(`  補 ${item}`)
  return 0
}

/** --fill-usage:這一版先記帳、草稿花費後來才到的包補花費(fillDraftUsage);帶 --session 另把那個主 session 記的筆重讀一次補分類(fillSplits)。 */
async function fillUsageCli(args) {
  const ledgerFile = resolve(args.ledger || LEDGER_PATH)
  if (typeof args.version !== 'string') { console.error('✗ --fill-usage 要帶 --version=<版號>'); return 2 }
  let ledger
  try { ledger = readLedger(args) } catch (error) { console.error(`✗ 讀不到合回點帳本 ${ledgerFile}(${error.message})`); return 1 }
  const usage = fillDraftUsage(ledger, args.version)
  let split = { next: usage.next, filled: [] }
  if (typeof args.session === 'string') {
    const { PRODUCT_VISIBLE } = await import('./release-orchestrator.mjs')
    const read = new Map()
    for (const merge of usage.next.merges) {
      if (merge.version !== args.version || merge.coordinator?.session !== sessionIdOf(args.session) || !merge.packages.some((pkg) => pkg.tokens && !pkg.split)) continue
      // 窗 = 那一筆的 since 到 until(沒有 = 記帳時間);主 session 先讀,fork 抄到的歷史才不會重算(同 --record)
      const window = { since: merge.coordinator.since ?? null, until: merge.coordinator.until ?? merge.at }
      const claimed = new Set()
      const parents = new Map()
      await readTranscript(resolve(args.session), window, claimed)
      const agents = []
      for (const file of subagentFiles(resolve(args.session))) {
        const agent = await readAgent(file, window, PRODUCT_VISIBLE, { claimed, parents })
        if (agent.id) parents.set(agent.id, { package: agent.package, role: agent.role, backlog: agent.backlog })
        // 包名照帳本那一筆記的代理,不重新猜
        const pkg = merge.packages.find((item) => item.agents.includes(agent.id))
        if (pkg && !agent.outsideWindow) agents.push({ ...agent, package: pkg.name })
      }
      read.set(merge.id, groupByPackage(agents))
    }
    split = fillSplits(usage.next, (merge) => read.get(merge.id))
  }
  const errors = validateLedger(split.next)
  if (errors.length) { console.error(`✗ 不寫:\n  ${errors.join('\n  ')}`); return 1 }
  if (!args['dry-run']) writeFileSync(ledgerFile, ledgerText(split.next))
  console.log(`${args['dry-run'] ? '(--dry-run,不寫)' : '✓'} 花費從交件草稿補 ${usage.filled.length} 包次、分類重讀補 ${split.filled.length} 包次`)
  for (const item of usage.filled) console.log(`  補花費 ${item}`)
  for (const item of split.filled) console.log(`  補分類 ${item}`)
  const blank = split.next.merges.filter((merge) => merge.version === args.version).flatMap((merge) => merge.packages.filter((pkg) => !pkg.split).map((pkg) => `${merge.id}/${pkg.name}(${pkg.usageUnmeasured ?? (pkg.tokens ? '有花費、分類量不到' : '沒有花費')})`))
  if (blank.length) console.log(`  ⚠️ 仍量不到:${blank.join('、')}`)
  if (usage.left.length) console.log(`  ⚠️ 草稿有花費、卻不在這一版任何一筆合回點裡(沒算進去):${usage.left.join('、')};下一次 --record 的 --packages 帶上它們`)
  return 0
}

/** --promise=<代號>(檔頭「說好的時間」):withPromise 寫回帳本;格式不對不寫、結束碼 1。 */
function promiseCli(args) {
  const ledgerFile = resolve(args.ledger || LEDGER_PATH)
  let ledger
  try { ledger = readLedger(args) } catch (error) { console.error(`✗ 讀不到合回點帳本 ${ledgerFile}(${error.message})`); return 1 }
  const { next, problems } = withPromise(ledger, { version: args.version, id: args.promise, what: args.what, due: args.due, saidAt: args['said-at'], reason: args.reason, doneAt: args['done-at'] })
  const errors = problems.length ? problems : validateLedger(next)
  if (errors.length) { console.error(`✗ 不寫:\n  ${errors.join('\n  ')}`); return 1 }
  if (!args['dry-run']) writeFileSync(ledgerFile, ledgerText(next))
  const row = next.promises.findLast((item) => item.version === args.version && item.id === args.promise)
  console.log(`${args['dry-run'] ? '(--dry-run,不寫)' : '✓'} 說好的時間「${row.id}」(${row.version}):${row.what};說好 ${row.due.from} – ${row.due.to}${row.reason ? `(改期:${row.reason})` : ''};${row.doneAt ? `做完 ${row.doneAt}` : '還沒做完'}`)
  return 0
}

/** --usage-unmeasured=<合回點>/<包>,…:<理由>(可重複):noteUsageUnmeasured 寫回帳本。 */
function noteUsageCli(args) {
  const ledgerFile = resolve(args.ledger || LEDGER_PATH)
  let ledger
  try { ledger = readLedger(args) } catch (error) { console.error(`✗ 讀不到合回點帳本 ${ledgerFile}(${error.message})`); return 1 }
  const { next, noted, problems } = noteUsageUnmeasured(ledger, args.usageUnmeasured)
  const errors = [...problems, ...validateLedger(next)]
  if (errors.length) { console.error(`✗ 不寫:\n  ${errors.join('\n  ')}`); return 1 }
  if (!args['dry-run'] && noted.length) writeFileSync(ledgerFile, ledgerText(next))
  console.log(`${args['dry-run'] ? '(--dry-run,不寫)' : '✓'} 花費補不回的理由:寫 ${noted.length} 包次`)
  return 0
}

/** --usage-for=<草稿 .json | 核對報告 .md>:報告檔寫成一行註解(withReviewUsageLine),其餘同下。草稿:在做這一包的那台跑,算好這個工作階段的花費寫進草稿 usage;讀不到寫 { unmeasured: 理由 }。merge-point --check-draft 不代跑 —— 協調者重驗別人的草稿時會把自己的花費算進去。 */
async function usageForCli(args) {
  const draftFile = resolve(String(args['usage-for']))
  const isReport = /\.md$/i.test(draftFile)
  let text
  try { text = readFileSync(draftFile, 'utf8') } catch (error) { console.error(`✗ 讀不到${isReport ? '核對報告' : '草稿'} ${draftFile}(${error.message})`); return 2 }
  // 給了開頭沒給結尾 = 算到現在:識別不留空的窗尾 —— 同一個工作階段接著做下一包時,兩段會被當成重疊、兩包都量不到(0.1.0-beta.170 實例)
  const window = { since: args.since || null, until: args.until || (args.since ? new Date().toISOString() : null) }
  const badWindow = windowProblem(window)
  if (badWindow) { console.error(`✗ ${badWindow}`); return 2 }
  const sessionFile = typeof args.session === 'string' ? resolve(args.session) : currentSessionFile()
  let usage
  if (!sessionFile) usage = { unmeasured: '這台找不到這個工作階段的對話紀錄(~/.claude/projects 底下沒有 CLAUDE_CODE_SESSION_ID 那一份)' }
  else {
    const { PRODUCT_VISIBLE } = await import('./release-orchestrator.mjs')
    const claimed = new Set()
    const parents = new Map()
    const main = await readTranscript(sessionFile, window, claimed)
    const agents = []
    for (const file of subagentFiles(sessionFile)) {
      const agent = await readAgent(file, window, PRODUCT_VISIBLE, { claimed, parents })
      if (agent.id) parents.set(agent.id, { package: agent.package, role: agent.role, backlog: agent.backlog })
      if (!agent.outsideWindow && !agent.error) agents.push(agent)
    }
    // --agents:這一包是這個工作階段裡某幾支代理做的 → 只算它們(與它們再派出去的),主 session 與別包的代理不算
    const only = typeof args.agents === 'string' ? args.agents.split(',').map((id) => id.trim()).filter(Boolean) : null
    const lost = (only ?? []).filter((id) => !agents.some((agent) => agent.id === id))
    if (only && (!only.length || lost.length)) { console.error(`✗ --agents 指名的代理,這個工作階段這段時間的紀錄裡沒有:${lost.join('、') || '(空的)'}`); return 2 }
    const hookState = hookLoadState({ start: startLoadsHooks(sessionStartFolder(sessionFile)), stopRuns: main.contextParts.stopRuns })
    main.preToolNotRun = preToolNotRunOf(hookState, main.contextParts)
    for (const agent of agents) agent.preToolNotRun = preToolNotRunOf(hookState, agent.contextParts)
    // 用指令改檔的讀不到檔名 → 從草稿 changedRange 的 git 差異拿;子代理只有在整段沒動到產品看得見的檔時才認得出(工具類)
    const range = isReport ? null : JSON.parse(text).changedRange
    const diff = range ? spawnSync('git', ['diff', '--name-only', range.base, range.head], { encoding: 'utf8' }) : null
    const changed = diff?.status === 0 ? diff.stdout.split('\n').filter(Boolean) : []
    const mainCategory = categoryOf(main.bashWrote ? [...main.touched, ...changed] : main.touched, PRODUCT_VISIBLE, main.bashWrote)
    if (changed.length && categoryOf(changed, PRODUCT_VISIBLE) === 'tool') for (const agent of agents) if (agent.category === 'unknown') agent.category = 'tool'
    const mine = only ? withDescendants(only, agents) : agents
    usage = only ? usageForDraft({ agents: mine, window }) : main.replies ? usageForDraft({ session: sessionIdOf(sessionFile), main, mainCategory, agents, window }) : { unmeasured: '對話紀錄裡 0 則回覆帶 usage,證明不了讀得到花費' }
  }
  if (isReport) {
    if (!args['dry-run']) writeFileSync(draftFile, withReviewUsageLine(text, usage))
    console.log(usage.unmeasured ? `⚠️ 核對花費量不到,報告寫了理由:${usage.unmeasured}` : `${args['dry-run'] ? '(--dry-run,不寫)' : '✓'} 核對花費寫進報告:新處理 ${fmt(usage.tokens.fresh)}、四項合計 ${fmt(usage.tokens.total)}、牆鐘 ${fmt(usage.wallMinutes)} 分(整個工作階段都算核對;跟實作同一個工作階段的不用跑)`)
    return 0
  }
  const draft = { ...JSON.parse(text), usage }
  if (!args['dry-run']) writeFileSync(draftFile, `${JSON.stringify(draft, null, 2)}\n`)
  console.log(usage.unmeasured ? `⚠️ 花費量不到,草稿寫了理由:${usage.unmeasured}` : `${args['dry-run'] ? '(--dry-run,不寫)' : '✓'} 草稿 usage:新處理 ${fmt(usage.tokens.fresh)}、四項合計 ${fmt(usage.tokens.total)}、牆鐘 ${fmt(usage.wallMinutes)} 分;實作 ${usage.roles.implement} 支、核對 ${usage.roles.review} 支${usage.roles.review ? '' : '(這個工作階段裡沒有另一支代理做核對)'}`)
  return 0
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  if (args['fill-sessions']) process.exit(await fillSessions(args))
  if (args['backfill-first-failures']) process.exit(await backfillFirstFailuresCli(args))
  if (args['fill-rounds'] || args['backfill-rounds']) process.exit(await fillRoundsCli(args))
  if (args.promise !== undefined) process.exit(promiseCli(args))
  if (args['fill-budgets']) process.exit(fillBudgetsCli(args))
  if (args['fill-usage']) process.exit(await fillUsageCli(args))
  if (args['usage-for']) process.exit(await usageForCli(args))
  if (args.usageUnmeasured.length) process.exit(noteUsageCli(args))
  if (args['no-transcript'] !== undefined) {
    // 沒有對話紀錄:只有記帳用得到(量不到 ≠ 0,也不拿別的 session 代替)
    const problem = !args.record ? '--no-transcript 只給 --record 用' : args.session || args.transcripts.length ? '--no-transcript(沒有對話紀錄)不能跟 --session / --transcript 一起給' : isReason(args['no-transcript']) ? null : '--no-transcript=<理由> 要寫對話紀錄為什麼讀不到(至少 6 個字)'
    if (problem) { console.error(`✗ 合回點紀錄不寫:${problem}`); process.exit(2) }
  } else if (args.fill && !args.session && !args.transcripts.length) process.exit(fillCli(args, null))
  else if (!args.session && !args.transcripts.length) {
    console.error('用法:node scripts/tools/agent-token-readback.mjs --session=<主 session .jsonl> [--since=<ISO>] [--until=<ISO>] [--json] [--skills] [--record=<合回點代號> …];見檔頭')
    process.exit(2)
  }
  const window = { since: args.since || null, until: args.until || null }
  const badWindow = windowProblem(window)
  if (badWindow) { console.error(`✗ ${badWindow}`); process.exit(2) }
  const claimed = new Set()
  // 主 session 先讀:它的回覆先登記,fork 出來的子代理抄到的那段歷史不重算
  let coordinator = null
  if (args.session) {
    const summary = await readTranscript(resolve(args.session), window, claimed)
    coordinator = { replies: summary.replies, tokens: summary.tokens, models: summary.models, stops: summary.stops, preToolStops: summary.preToolStops, beforeSince: summary.beforeSince, firstAt: summary.firstAt, lastAt: summary.lastAt, skillRuns: summary.skillRuns, window: window.since || window.until ? `${window.since ?? '…'} – ${window.until ?? '…'}` : null }
    Object.defineProperty(coordinator, 'contextParts', { value: summary.contextParts, enumerable: false })
  }
  const files = [...(args.session ? subagentFiles(resolve(args.session)) : []), ...args.transcripts.map((file) => resolve(file))]
  const { PRODUCT_VISIBLE } = await import('./release-orchestrator.mjs')
  const agents = []
  const parents = new Map()
  for (const file of [...new Set(files)]) {
    const agent = await readAgent(file, window, PRODUCT_VISIBLE, { claimed, parents })
    if (agent.id) parents.set(agent.id, { package: agent.package, role: agent.role, backlog: agent.backlog })
    if (!agent.outsideWindow) agents.push(agent)
  }
  // 沒啟動幾次(BL-894):載入與否看主 session,子代理跟它同一個工作階段;沒給 --session = 量不到
  const hookState = args.session && coordinator ? hookLoadState({ start: startLoadsHooks(sessionStartFolder(resolve(args.session))), stopRuns: coordinator.contextParts.stopRuns }) : 'unknown'
  if (coordinator) coordinator.preToolNotRun = preToolNotRunOf(hookState, coordinator.contextParts)
  for (const agent of agents) agent.preToolNotRun = preToolNotRunOf(hookState, agent.contextParts)
  // 協調者指定:--assign=<id 前綴>:<包名|coordinator>
  const assignments = String(args.assign || '').split(',').map((pair) => pair.trim()).filter(Boolean).map((pair) => { const [prefix, name] = pair.split(':'); return { prefix: prefix.replace(/^agent-/, ''), name } })
  const coordinatorAgents = []
  for (const agent of agents) {
    const hit = assignments.find((item) => agent.id?.startsWith(item.prefix))
    if (!hit) continue
    if (hit.name === 'coordinator') { coordinatorAgents.push(agent.id); agent.package = null; agent.packageSource = 'coordinator' }
    else { agent.package = hit.name; agent.packageSource = 'assign' }
  }
  // 派工預算只讀草稿 → 合回點帳本 alignments 這一版每包的列(BL-338 G-04;--version 給了才讀得到,沒有 = 量不到)
  const ledgerNow = (() => { try { return JSON.parse(readFileSync(resolve(args.ledger || LEDGER_PATH), 'utf8')) } catch { return null } })()
  const draftBudgets = draftBudgetsOf(ledgerNow, args.version || null)
  const groups = groupByPackage(agents.filter((agent) => agent.packageSource !== 'coordinator'), { budgets: draftBudgets })
  const runs = [...(coordinator?.skillRuns || []).map((run) => ({ ...run, agent: 'main', isMain: true })), ...agents.flatMap((agent) => (agent.skillRuns || []).map((run) => ({ ...run, agent: agent.id?.slice(0, 8), isMain: false })))]
  const executions = skillExecutions(runs, skillEstimates())
  // context 成本(BL-500):時間窗內這個 session 的全部紀錄(主 session + 每支子代理,含派給協調者的)一起算;--transcript 給的檔都算子代理
  const contextCost = args['no-transcript'] !== undefined ? null : summarizeContextCost([...(coordinator ? [{ contextParts: coordinator.contextParts, isSubagent: false, start: startLoadsHooks(sessionStartFolder(resolve(args.session))) }] : []), ...agents.filter((agent) => !agent.error).map((agent) => ({ contextParts: agent.contextParts, isSubagent: true }))])
  const coordinatorRow = () => (coordinator ? { tokens: coordinator.tokens, since: wholeSince(window.since, [coordinator, ...agents]), until: window.until, session: sessionIdOf(args.session), models: coordinator.models, stops: coordinator.stops, preToolStops: coordinator.preToolStops, preToolNotRun: coordinator.preToolNotRun ?? null } : null)
  const skillRows = executions.map((item) => ({ skill: item.skill, at: item.firstAt, fresh: item.fresh, total: item.total, seconds: item.seconds }))
  if (args.record || args.fill) {
    // 時間窗內認不出包的代理:不指定就不寫(那段花費會從紀錄裡消失;讀不到 ≠ 0)
    const unattributed = agents.filter((agent) => !agent.package && agent.packageSource !== 'coordinator' && agent.replies > 0)
    if (unattributed.length) {
      console.error(`✗ 合回點紀錄不寫:時間窗內 ${unattributed.length} 支代理認不出包(packageOf 規則見檔頭);用 --assign=<id 前綴>:<包名|coordinator> 指定:`)
      for (const agent of unattributed) console.error(`  ${agent.id.slice(0, 8)} 「${agent.description ?? '沒有說明'}」新處理 ${fmt(agent.tokens?.fresh)}`)
      process.exit(1)
    }
  }
  if (args.fill) {
    if (!args.session) { console.error('✗ 合回點紀錄不寫:補花費要 --session=<那個主 session .jsonl>(協調者與各包同一份)'); process.exit(2) }
    const code = fillCli(args, (merge, ledger) => {
      const budgets = draftBudgetsOf(ledger, merge.version)
      return { groups: groupByPackage(agents.filter((agent) => agent.packageSource !== 'coordinator'), { budgets }), coordinator: { ...coordinatorRow(), replies: coordinator.replies }, coordinatorAgents, skills: skillRows, contextCost, budgets }
    })
    if (code) process.exit(code)
  }
  if (args.record) {
    const packageNames = String(args.packages || '').split(',').map((name) => name.trim()).filter(Boolean)
    if (!packageNames.length) { console.error('✗ --record 要帶 --packages=<這個合回點合回的包,逗號分隔>'); process.exit(2) }
    const fixes = requiredFixesOf({ counts: args['required-fixes'] ?? '', unmeasured: args.fixesUnmeasured, packageNames })
    const returned = returnCountsOf(args.returns, packageNames)
    if (fixes.problems.length || returned.problems.length) { console.error(`✗ 合回點紀錄不寫:\n  ${[...fixes.problems, ...returned.problems].join('\n  ')}`); process.exit(1) }
    // 一筆 = 一個合回點:head = 推到 PR、CI 讀回的 commit;covers = head 之前還沒被任何一筆涵蓋的合回 merge commit(從 git 算)
    const git = (gitArgs) => { const out = spawnSync('git', gitArgs, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }); return { ok: out.status === 0, stdout: out.stdout || '' } }
    const headRead = git(['rev-parse', '--verify', `${args.head || 'HEAD'}^{commit}`])
    const headSha = headRead.ok ? headRead.stdout.trim() || null : null
    if (!headSha) { console.error(`✗ 合回點紀錄不寫:讀不到 --head=${args.head || 'HEAD'} 這個 commit`); process.exit(1) }
    const ledgerFile = resolve(args.ledger || LEDGER_PATH)
    const ledger = JSON.parse(readFileSync(ledgerFile, 'utf8'))
    // covers = merge commit + 帶包名尾行的 commit(G-31:直接帶入 / 套補丁的合回也記得到)
    const { covers, byTrailer: coversByTrailer } = mergePointCoverage(ledger, branchIntegrations(git, ledger.trackFrom ?? null, headSha))
    if (covers === null) { console.error('✗ 合回點紀錄不寫:讀不到 origin/main..head 的 merge commit 或帶包名尾行的 commit(要有 origin/main)'); process.exit(1) }
    const trailerOnly = [...new Set(coversByTrailer.flatMap((row) => row.packages))].filter((name) => !packageNames.includes(name))
    if (trailerOnly.length) { console.error(`✗ 合回點紀錄不寫:${MERGE_PACKAGE_TRAILER} 尾行合回了 ${trailerOnly.join('、')},不在 --packages 裡(那幾包的花費會漏記);加進 --packages 再記`); process.exit(1) }
    if (!covers.length) { console.error(`✗ 合回點紀錄不寫:${headSha.slice(0, 8)} 之前沒有還沒記的合回(merge commit 或帶 Merge-Package 尾行的 commit)—— 不是新的合回點(同一個合回點只記一筆;CI 紅修正再推不用再記,輪數由 --fill-rounds 或下一次 --record 補)`); process.exit(1) }
    // --ci-head:CI 那一輪跑在別的 commit(PR head)時,tree 要與 head 逐字相同才記(不必為記帳再推一輪)
    const treeOf = (ref) => { const out = git(['rev-parse', '--verify', `${ref}^{tree}`]); return out.ok ? out.stdout.trim() : null }
    const ciHeadSha = args['ci-head'] ? (git(['rev-parse', '--verify', `${args['ci-head']}^{commit}`]).stdout || '').trim() || String(args['ci-head']) : null
    const ciHeadCheck = ciHeadVerdict({ head: headSha, ciHead: ciHeadSha, headTree: treeOf(headSha), ciHeadTree: ciHeadSha ? treeOf(ciHeadSha) : null })
    if (!ciHeadCheck.ok) { console.error(`✗ 合回點紀錄不寫:${ciHeadCheck.detail}`); process.exit(1) }
    // CI 成本(S5)與本機那一半(--receipts;單張也可寫 --receipt):讀不到照樣記這一筆,讀不到的那一段在 ciCost.unmeasured
    const receiptArgs = receiptFilesOf(args)
    if (receiptArgs.problem) { console.error(`✗ 合回點紀錄不寫:${receiptArgs.problem}`); process.exit(1) }
    const receipts = []
    for (const file of receiptArgs.files) {
      try { receipts.push(JSON.parse(readFileSync(resolve(file), 'utf8'))) } catch (error) { console.error(`✗ 合回點紀錄不寫:收據 ${file} 讀不到(${error.message})`); process.exit(1) }
    }
    const timing = collectReceiptTimings({ ledger, version: args.version, packageNames, head: headSha, receipts, git })
    let ciCost = null
    let ciFirstFailures = null
    let ciRoundsRead = null
    let pendingFill = null
    if (/^\d+$/.test(String(args['ci-run'] ?? ''))) {
      const automation = (() => { try { return JSON.parse(readFileSync(resolve('infra/governance/release-workflow.json'), 'utf8')).automation } catch { return null } })()
      const { curlGitHubParallel } = await import('./release-orchestrator.mjs')
      ciCost = readMergePointCiCost({ ledger, runId: String(args['ci-run']), receipts: timing.receipts, repository: automation?.repository ?? null, ciWorkflowFile: automation?.ciWorkflow?.file ?? 'ci.yml', githubBatch: (paths) => curlGitHubParallel(paths), git })
      // CI 到綠的輪數(G-22;檔頭「CI 到綠的輪數」):這一筆自己算;前面還沒收(pending)的筆一起重讀。--ci-rounds 只在算不出來時當退路
      const readRounds = await roundsReader(ledger)
      ciRoundsRead = readRounds(recordRoundsTarget({ head: headSha, covers, ciHead: ciHeadCheck.ciHead, args }))
      if (args['ci-rounds'] !== undefined && ciRoundsRead.state === 'measured' && Number(args['ci-rounds']) !== ciRoundsRead.rounds) console.log(`⚠️ --ci-rounds=${args['ci-rounds']} 跟算出來的 ${ciRoundsRead.rounds} 輪不同,記算出來的(${formatRounds(ciRoundsRead)})`)
      pendingFill = fillPendingRounds(ledger, readRounds)
      // 首輪紅的步驟(檔頭「首輪紅的步驟」;讀不到照樣記這一筆,欄位寫 unmeasured)
      ciFirstFailures = readFirstFailures({ repository: automation?.repository ?? null, runId: String(args['ci-run']), firstReadback: typeof args['ci-first'] === 'string' ? args['ci-first'] : null, ciWorkflowFile: automation?.ciWorkflow?.file ?? 'ci.yml', githubBatch: (paths) => curlGitHubParallel(paths), git })
      ciCost.unmeasured.push(...timing.missing)
    }
    // 這台沒有那一包的對話紀錄 → 用草稿帶進來的花費(draftUsageOf;G-04 / G-14)
    const fromDraft = draftUsageOf(ledger, args.version || null, draftBudgets)
    const recorded = [...groups, ...fromDraft.groups.filter((group) => packageNames.includes(group.name) && !groups.some((item) => item.name === group.name))]
    // 核對者在別的工作階段 → 用核對報告帶進來的花費(addReviewUsage;G-14)
    const reviewed = addReviewUsage({ groups: recorded, ledger, version: args.version || null, packageNames, coordinatorSession: coordinatorRow()?.session ?? null, budgets: draftBudgets })
    const { entry, missing } = buildMergeEntry({
      id: String(args.record), at: new Date().toISOString(), version: args.version || null, head: headSha, covers, coversByTrailer, groups: reviewed.groups, usageReasons: fromDraft.reasons, reviewReasons: reviewed.reasons, packageNames, requiredFixes: fixes.fixes, fixesUnmeasured: fixes.unmeasured,
      transcriptUnmeasured: args['no-transcript'] === undefined ? null : args['no-transcript'].trim(), ciRunId: args['ci-run'] ?? null, ciFirst: args['ci-first'] ?? null, ciRounds: args['ci-rounds'] === undefined ? null : Number(args['ci-rounds']), ciRoundsRead, ciHead: ciHeadCheck.ciHead, ciFirstFailures,
      coordinator: coordinatorRow(), coordinatorAgents,
      skills: skillRows,
      contextCost, ciCost, budgets: draftBudgets, returns: packageReturnsOf({ ledger, version: args.version || null, packageNames, counts: returned.counts, requiredFixes: fixes.fixes }),
    })
    // 前面的筆裡,草稿後來才進 alignments 的預算一起補(fillDraftBudgets)
    const budgetFill = fillDraftBudgets(pendingFill?.next ?? ledger, args.version || null)
    // 花費同理(fillDraftUsage):先記帳、後套草稿的包
    const usageFill = fillDraftUsage(budgetFill.next, args.version || null)
    const next = { ...usageFill.next, merges: [...usageFill.next.merges, entry] }
    const errors = validateLedger(next)
    if (errors.length) { console.error(`✗ 合回點紀錄不寫:\n  ${errors.join('\n  ')}`); process.exit(1) }
    writeFileSync(ledgerFile, ledgerText(next))
    if (ciCost) console.log(formatMergePointCiCost(ciCost))
    console.log(`  CI 到綠的輪數:${formatRounds(entry.ci.roundsRead ?? null)}${entry.ci.roundsRead ? '' : (Number.isInteger(entry.ci.rounds) ? `(--ci-rounds 手填 ${entry.ci.rounds})` : '')}`)
    if (budgetFill.filled.length) console.log(`  前面沒對到預算的包,從草稿補上:${budgetFill.filled.join('、')}`)
    if (usageFill.filled.length) console.log(`  前面沒有花費的包,從草稿補上:${usageFill.filled.join('、')}`)
    for (const id of pendingFill?.filled ?? []) console.log(`  前面還沒收的「${id}」補上:${formatRounds(next.merges.find((m) => m.id === id).ci.roundsRead)}`)
    console.log(`✓ 已記一筆合回點「${entry.id}」(head ${headSha.slice(0, 8)},涵蓋 ${covers.length} 個合回 commit)到 ${ledgerFile}${entry.unmeasured ? `(⚠️ 沒有對話紀錄,花費全部記量不到:${entry.unmeasured.transcript};拿回來後 --fill=${entry.id} 補)` : missing.length ? `(⚠️ 找不到這幾包的對話紀錄,token 記成量不到:${missing.join('、')})` : ''}`)
    const gap = usageGapText(entry, next.merges)
    if (gap) console.log(gap)
    for (const line of formatPromiseNotice(promiseReadings({ promises: next.promises, version: args.version || null }))) console.log(line)
  }
  if (args.json) console.log(JSON.stringify({ agents, packages: groups, coordinator, skills: executions, contextCost }, null, 2))
  else { printTable(agents, groups, coordinator); console.log(formatContextCost(contextCost)); if (args.skills) printSkills(executions) }
}

const invokedDirectly = (() => {
  try { return Boolean(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)) } catch { return false }
})()
if (invokedDirectly) main().catch((error) => { console.error(`✗ ${error.message}`); process.exit(1) })
