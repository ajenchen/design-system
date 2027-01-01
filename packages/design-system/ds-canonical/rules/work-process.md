# 多包 / 多步工作流程
> **v39(2027-01-01)**。本檔是多包 / 多步工作流程的唯一住處:怎麼實作、怎麼審查、審查幾輪、什麼時候再修、合回怎麼走。其他檔只放指向本檔,不重述步驟、門檻或數字。改本檔照文末「迭代」。

## 適用

一次工作拆成兩包(或兩步)以上、分給不同代理實作,或要合回同一條分支時。單一小改動照 `rules/self-verify.md` 自驗即可。

流程與工具都住在 repo;某一批工作的交接資料夾只放那一批的狀態與指向本檔,不另寫流程規則、不另放流程工具、不另列待辦(只住 `governance/backlog/`);版本計畫只住待辦項 `orderReason` 的「排 <版號>」(DS repo 專用;使用端照 `../templates/consumer-governance.md`「Backlog and handoff」),交接檔只引編號。

選做法前先問:會不會新增讀憑證的程式、改安全掃描放行清單或權限設定?會 → 先找不跨監督邊界的做法,真沒有才走,動手前一次講清要 user 授權的範圍。

## 派工單

每次派工的 prompt 或它指到的派工檔寫一行「共用規則:work-process.md「派工單」」(DS repo 由 `check_audit_sample_escape.sh` 擋;這支不出貨給使用端),代理先照本段做。

- 本機只跑「本機檢查」列的(有 CI 時要瀏覽器的交 CI)。
- 不用 `rm`、寫完整路徑;被 hook、分類器或沙箱擋就停下回報,不繞過。
- 途中新發現預設只記錄、排下一版;排這一版要在 orderReason 寫分診依據(AGENTS.md「分診與預算」)。同一個錯的同類不算新發現,一起修。
- 模型不高於協調者,投入程度照工作內容寫明:重跑檢查、拍圖、收檔 = 低到中,只讀、不找根因的派不載規則的代理(如 Explore);規格寫清楚的實作 = 高;找根因、規格衝突、user 看得到的畫面、核對 = 同協調者。
- 派出去的工作階段與子代理不推播(不呼叫 `PushNotification`),結果、被擋、要使用者決定的都回報協調者,由它統一通知使用者。開工作階段時「共用規則」那一行寫進第一則訊息,檢查靠它認(DS repo 專用)。
- 交件前記花費(DS repo 專用):`scripts/tools/agent-token-readback.mjs --usage-for=<草稿或報告> --since=<開工> --until=<交件> --agents=<代理>`(只算做這一包的那幾支)。
- 派工單或協調者訊息跟本檔衝突 → 先回報,不照做。

## 每一包

1. **實作**:一位實作者照該包規格(= `node scripts/generators/backlog.mjs --brief <編號>` 的輸出;派工單只引編號,不另寫摘要)與 repo 規則實作,依 `rules/self-verify.md` 自驗後 commit;檢查照「本機檢查」,回報附每支的 commit、指令、結束碼。(到「紅」為止 DS repo 專用;使用端照「本機檢查」5 項)改到預覽看得見的元件原始碼(`scripts/tools/release-orchestrator.mjs` 的 `PRODUCT_VISIBLE`;範例檔、只改註解的與新元件不算)時,交件另附逐狀態對照收據(在本機拍,CI 沒有這一步;「要瀏覽器的交 CI」不含它):`scripts/tools/state-compare.mjs` 在起點與修後兩份建置上各拍一次(靜止 / 滑過 / 點擊或進編輯 / 鍵盤焦點 × 淺深色,逐像素 + 讀屏樹 + 焦點落點),每處差異寫原因,收據列進草稿 `stateCompare`;缺收據或有沒寫原因的差異,`merge-point.mjs --check-draft` 紅。(DS repo 專用)改到 DataTable 或它用到的共用浮層時,另用 `state-compare.mjs --timing` 排整張反應快慢的表(操作 × 剛打開 / 捲動中 / 剛停下 / 靜止;同樣在本機拍,不交 CI),收據列進草稿 `timing`;變慢或修後看不到的格先找根因,「看不出來」不算沒變慢;缺表只提醒、不擋。規則落地若改變 user 已定過的畫面(決策紀錄 / 規格出處有 user 原話),停下回報,不得自行接受;user 沒要求的不動。交件草稿另填三欄 `goalAlignment` / `consumerImpact` / `basis`(各欄怎麼填只寫在 `scripts/schemas/shared-drafts.schema.json`,`merge-point.mjs --check-draft` 驗)。交件夾 `tmp/merge<版>/<包>/` 放草稿、`<包>-handin.md`、核對報告 `<包>-review.md`。
2. **審查(規格核對)**:一位沒參與實作的審查者只做兩件事 ——
   - 規格逐項判「做到 / 漏做 / 做錯 / 做多」,每項附 檔:行;基準同第 1 點,user 類的報告第一張表 = 逐句覆蓋表逐列判定,協調者寫回 `review`(`governance/backlog/README.md` 第 11 條);同時逐列判草稿的 `goalAlignment` / `consumerImpact` / `basis` / `derivedShown`(同意 / 不同意 + 檔:行);有逐狀態對照收據的,逐處差異判原因跟規格對不對得上,對不上 = 做錯。
   - 跑改到的檔在 CI 對應的檢查,附指令與結果;實作者同一個 commit 有紀錄的引用、不重跑,只跑缺紀錄、commit 不符、與自己判「做錯」有關的。畫面有改另照 `visual-audit` 十問操作。

   這是規格核對,非 AGENTS.md「Independent second opinion」;不得記成或充當其收據。
3. **必修只限四種**:規格必做項漏做或做錯 / 會讓 CI 紅 / 內容不實 / 改壞既有東西。
4. **有必修**:修一次 → 再驗一次(只看修正、只跑修正改到的檢查)。之後只有價值閘才再修:user 看得到的錯、CI 紅、user 要求。
5. **規格內列的項目一律要做**。第 3 點的必修限制只管審查新冒出的發現,不是刪減規格的理由。
6. **非必修發現**以合回草稿交件,並標明價值閘判定(修或不修、依據哪一條);報告標「記追蹤」的每條寫草稿裡的編號(`merge-point.mjs --check-draft --report` 逐行對)。DS repo 專用;使用端記進待辦一列。這是價值閘的判定結果,不是把該做的事往後推;必修不得延後。新項要寫排程,並先查同族(`orderReason` / `familyOf` / `notFamily`,判法見 `merge-point.mjs` 檔頭)。
7. 不另建流程工具(`scripts/gates/static/ci-steps-for-changes.mjs`、`scripts/gates/static/merge-point.mjs`、`scripts/tools/state-compare.mjs` 除外)、不另加審查輪數。
8. 改到範例(`*.stories.tsx`)時,第 1 點實作與第 2 點規格核對都照 `rules/story-rules.md`「範例最高準則」與「Technical probe visibility」核對:只服務自動量測的 story 標 `test-only`,不做成給讀者看的範例;核對者把改到的範例打開來看,不只讀原始碼。

## 本機檢查

先判環境:main 有受保護的必過檢查,而且讀得到這個 PR 的檢查結果(`gh pr checks <PR>` 列得出來)= **有 CI**;任一不成立 = **無 CI**。

- **分工**:有 CI → 交件前本機只跑便宜而且只碰本包的(DS repo 專用:改到的測試與 `--selftest`、改到的 hook 測試、`node scripts/lib/implements-trace.mjs --check-files=<改到的檔>`、動到 ts 時 `npm run build:lib`、`governance:check`;使用端照下面 5 項),慢的、跨包的、要瀏覽器的交唯一 PR 的 GitHub CI 依改動選 job 跑(同一個裁決在哪裡先拿到就放哪裡);輸入是全庫的靜態檢查,只先跑划算的:預期省下的 CI 時間多過自己花的(含前置建置)才在本機跑、不因跨包交 CI,其餘交 CI,一支都沒有就不用先跑(照帳本實測算:`scripts/lib/check-placement.mjs` 的 `localFirstSelection`)。合回點一次合一包、那一輪 CI 讀完才推下一包時,紅的就是那一包,不另交收據;無 CI → 本機跑完整檢查,用這個 repo 自己的指令。
- **量不到 ≠ 通過**:儀器失效(缺前置、缺瀏覽器、沙箱、高負載逾時)量不到的,交件列「沒量到」,不算過也不默默略過;有 CI 交 CI 量,無 CI 明列給人看。儀器自己宣告「不是被測物」的也是沒量到:閘印 INSTRUMENT-FAIL、照樣紅,不算過也不默默放行;同一輪 CI 只有這種紅時由 `.github/workflows/ci-instrument-rerun.yml` 在另一台 runner 重跑一次,判準不動。
- **使用端**:檢查就是 `npm run governance:check`、`typecheck`、`lint:imports`、`build`、`audit:a11y` 5 項(範本 `.github/workflows/audit.yml` 的 Verify consumer 跑同一組),本機全跑。
- **收據**(DS repo 專用;使用端照上一條):幾包同一輪 CI 時各包交收據,只跑改到的檔在 CI 對應的檢查(`ci-steps-for-changes.mjs` 列),跑 `node scripts/gates/static/ci-steps-for-changes.mjs --base=<包基底> --run --package --receipt=<檔>`,本機 / GitHub 怎麼分由 `scripts/lib/check-placement.mjs` 從實測算,前置它自己跑。不帶 `--package` 是退路:無 CI、GitHub 停擺或要在本機重現 CI 紅燈時用。
- **--selftest**(DS repo 專用):改到閘的腳本、MUTANTS 或突變所改的原始碼才跑;跑它時,印「現行原始碼(selftest 基準」的閘不另跑判定。
- **hook 測試**(DS repo 專用):只跑改到的那幾支(`npm run hooks:test -- test_x.sh`;改到共用 lib 或 registrations.json 就跑引用它的),全套只在 CI。
- **governance:generate**(DS repo 專用):改到治理輸入才跑;其餘與核對、合回只跑 governance:check,有漂移才 generate。
- **story 清單與 a11y 基線**:最後一次新增 / 改名 story 後重生一次。DS repo 專用:基線用 `npm run a11y:check -- --baseline-write --new-only`(只掃新的那幾則,有違規就拒寫);axe 違規只由 CI 判(`verify-browser-a11y` 全掃、對照基線),本機不另跑。
- **Storybook**(DS repo 專用):閘需要才建(腳本寫「這支閘不需要 storybook」的不建);建好後沒改過任何檔(含丟掉的改動)就重用。
- **重檢查排隊**(DS repo 專用):一台機器同時只跑一張收據加一支其他超過 1 分鐘的檢查,先拿號,排第一而且拿到鎖才跑,跑完鎖與號都還(收據帶 `--lock-dir`,工具自己排;工具取的號,號主行程不在了就自動清,手寫號只提醒、不清);負載超過核心數 2 倍時的逾時記成沒量到。

## 合回點

本機跑合回新產生的變動(衝突解法、兩包都改到的檔)與輸入是全庫、本機跑得快的靜態檢查在 CI 對應的那幾步(`ci-steps-for-changes.mjs --merge-point`,本機或 GitHub 照實測分工;推送前跑一次 `--merge-point --cheap-static --run`,它挑划算的與首輪紅過的先跑,印「這次不用先在本機跑」就直接推送)→ 推送 → 讀回 CI。上一輪 CI 還沒讀完不推新版,後面的包先在本機合好、收成下一次推送。全套只在 CI 跑:草稿 PR 依改動選 job,合併前 exact head 要過「合併前全套」(怎樣算過只住 `scripts/lib/ci-full-suite.mjs`,Full suite 那一格與 release:auto 都照它判)與發版同意。CI 紅:先找根因 → 修 → 再驗 → 只推修正、不夾下一包(新紅才不會被延續的紅淹沒)。推最後一輪前清空 `npm run release:status` 的 pr-checks(含升版號)與防線健康。本段 DS repo 專用;使用端合併前跑範本 `.github/workflows/audit.yml` 那五項(沒接 GitHub 就本機跑)。

發版說明的登記照 `packages/design-system/ds-canonical/references/props-naming.md`「相容政策」。

各包對共用檔(待辦正本、變更帳本、目標缺口表)只交草稿,交件前先合整合分支最新 HEAD;派工前查各包手寫檔交集(有就串行派或併包)、交件前驗草稿、合回時套草稿與查解衝突,都用 `scripts/gates/static/merge-point.mjs`(形狀與用法見檔頭)。例外只有一種:本包搬動被引用的段落時,同一個 commit 更新正本裡指向它的落地處(只限覆蓋表已落地列的 at / anchor,`--apply-landing`);其餘直接改正本 → 紅。DS repo 專用;使用端沒有這支工具,共用的只有待辦正本:各包在自己的改動裡直接改那一列(`../templates/consumer-governance.md`「Backlog and handoff」),合回時逐塊解衝突、再跑 `npm run governance:check`。

每個合回點記一次實測:花費、各包必修數、CI 第一次讀回結果(怎麼記、住哪、誰讀、何時停:`scripts/tools/agent-token-readback.mjs` 檔頭)。這是「迭代」要附的證據來源。

每個合回點把各包草稿的 `goalAlignment` 彙成包 × 目標表(`--apply` 印出並寫進合回點帳本),同目標不同項只標出(同缺口開兩項由第 6 點同族判定擋);判部分 / 違反的列要指到未結項。

AI 推的、使用者看得到的決定(草稿 `basis` c 的 `shown`)合回時彙成一張清單;還沒給使用者看過的不是 0 → `release:auto` 合併前停,點名不放行。逐件與怎麼清:`npm run release:status`。

每版推最後一輪前做一次目標覆蓋核對:由沒參與這一版規劃的模型做(不指定是哪一個),從 `governance/backlog/goal-coverage.json` goals[] 的全部目標句往下重拆(包 × 目標表是輸入之一,不取代重拆),用 `GOVERNANCE_FULL_OUTPUT=1 npm run release:status` 讀完整輸出,固定回答三題 ——(A)這一版有沒有機制接手了原本由 AI 或人寫的產出,那份產出的規則逐句點過了沒,新增或改過、寫機器擋的宣告弄壞一次會不會紅,漏擋的要有未結待辦;(B)哪幾支檢查還在判回覆用字、誤擋多少;(C)哪幾道檢查連續沒抓到真問題或誤擋過半、治理佔了多少。另逐塊比組成欄(`components`)與規劃原句,找掉了與沒手段的組成,最大的排第一。結果寫回同檔的 `review` 與 `gaps`。核對在最後一包合回後做;沒有這一版的紀錄、基準漏看任一包、有一句目標沒達標、或缺口接手項這一版沒 done 也沒有 user 原話同意延後 → `release:auto` 合併前停,點名不放行(判定與鍵:`scripts/lib/defense-health.mjs` 檔頭)。

收尾給 user 看或決定的頁照 `governance/memory/feedback_propose_discipline.md` Sub-rule 7 篩;每項先寫出它改的 UI/UX 規格 檔:行(或範例本身的畫面變化),寫不出就 AI 自查。

## 說好的時間

DS repo 專用。對使用者說了完成時間就當場記帳(`scripts/tools/agent-token-readback.mjs --promise`)。離說好的時間不到 20 分或已經過了、還沒做完:協調者先告訴使用者新的時間與原因並記改期,再加人、並行或換順序;先不做哪幾項只能由使用者決定。`npm run release:status` 與合回點記帳時會提醒。

推最後候選前,超過 30 分鐘的檢查先用當時的整合分支跑一輪;最後候選只重跑受影響的(`scripts/gates/static/run-nightly-harness-for-changes.mjs --list --base=<那一版>`)。

## 依據

歷次量測:historical-bugs.md「多包 / 多步工作流程的依據與舊版本列」;首版 `governance/planning/2026-11-20-work-process-evidence.md`(DS repo 專用)。

## 迭代

- 流程只在本檔改。改動必附量測證據(同任務對照,或實測花費 / 品質),證據原文放 `governance/planning/` 新檔並登記在 `governance/planning/registry.json`。
- 每次改動在「版本紀錄」加一列(版本 / 日期 / 改了什麼 / 證據檔路徑),同時改檔頭版本;檔頭版本必須等於最後一列。
- 由 `scripts/gates/static/work-process-ssot-invariant.mjs` 守(CI 必過):本檔每次載入、啟動面都指向、別處不重述、已退場說法不回流、引用路徑存在、「依據」段的數字在證據檔逐字出現。

## 版本紀錄

| 版本 | 日期 | 改了什麼 | 證據 |
|---|---|---|---|
| v39 | 2027-01-01 | 反應快慢的表;派出去的不推播;記花費補 `--agents` | `governance/planning/2027-01-01-work-process-evidence-v39.md` |
