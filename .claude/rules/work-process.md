# 多包 / 多步工作流程
> **v21(2026-12-16)**。本檔是多包 / 多步工作流程的唯一住處:怎麼實作、怎麼審查、審查幾輪、什麼時候再修、合回怎麼走,只寫在這裡。其他檔只放指向本檔,不重述步驟、門檻或數字。改本檔照文末「迭代」。

## 適用

一次工作拆成兩包(或兩步)以上、分給不同代理實作,或要合回同一條分支時。單一小改動照 `rules/self-verify.md` 自驗即可。

流程與工具都住在 repo;某一批工作的交接資料夾只放那一批的狀態與指向本檔,不另寫流程規則、不另放流程工具、不另列待辦(只住 `governance/backlog/`);版本計畫只住待辦項 `orderReason` 的「排 <版號>」(DS repo 專用;使用端照 `../templates/consumer-governance.md`「Backlog and handoff」),交接檔只引編號。

選做法前先問:會不會新增讀憑證的程式、改安全掃描放行清單或權限設定?會 → 先找不跨監督邊界的做法,真沒有才走,動手前一次講清要 user 授權的範圍。

## 每一包

1. **實作**:一位實作者照該包規格(= `node scripts/generators/backlog.mjs --brief <編號>` 的輸出;派工單只引編號,不另寫摘要)與 repo 規則實作,依 `rules/self-verify.md` 自驗後 commit;檢查照「本機檢查」,回報附每支的 commit、指令、結束碼。改到預覽看得見的元件原始碼(`scripts/tools/release-orchestrator.mjs` 的 `PRODUCT_VISIBLE`;範例檔與只改註解的不算)時,交件另附逐狀態對照收據:`scripts/tools/state-compare.mjs` 在起點與修後兩份建置上各拍一次(靜止 / 滑過 / 點擊或進編輯 / 鍵盤焦點 × 淺深色,逐像素 + 讀屏樹 + 焦點落點),每處差異寫原因,收據列進草稿 `stateCompare`;缺收據或有沒寫原因的差異,`merge-point.mjs --check-draft` 紅(DS repo 專用)。規則落地若改變 user 已定過的畫面(決策紀錄 / 規格出處有 user 原話),停下回報,不得自行接受;user 沒要求的不動。交件草稿另填三欄 `goalAlignment` / `consumerImpact` / `basis`(各欄怎麼填只寫在 `scripts/schemas/shared-drafts.schema.json`,`merge-point.mjs --check-draft` 驗)。
2. **審查(規格核對)**:一位沒參與實作的審查者只做兩件事 ——
   - 規格逐項判「做到 / 漏做 / 做錯 / 做多」,每項附 檔:行;基準同第 1 點,user 類的報告第一張表 = 逐句覆蓋表逐列判定,協調者寫回 `review`(`governance/backlog/README.md` 第 11 條);同時逐列判草稿的 `goalAlignment` / `consumerImpact` / `basis`(同意 / 不同意 + 檔:行);有逐狀態對照收據的,逐處差異判原因跟規格對不對得上,對不上 = 做錯。
   - 跑改到的檔在 CI 對應的檢查,附指令與結果;實作者同一個 commit 有紀錄的引用、不重跑,只跑缺紀錄、commit 不符、與自己判「做錯」有關的。

   這是規格核對,不是 AGENTS.md「Independent second opinion」;不得記成 independent review,也不得當成它的收據。
3. **必修只限四種**:規格必做項漏做或做錯 / 會讓 CI 紅 / 內容不實 / 改壞既有東西。
4. **有必修**:修一次 → 再驗一次(只看修正、只跑修正改到的檢查)。之後只有價值閘才再修:user 看得到的錯、CI 紅、user 要求。
5. **規格內列的項目一律要做**。第 3 點的必修限制只管審查新冒出的發現,不是刪減規格的理由。
6. **非必修發現**以合回草稿交件,並標明價值閘判定(修或不修、依據哪一條);報告標「記追蹤」的每條寫草稿裡的編號(`merge-point.mjs --check-draft --report` 逐行對)。DS repo 專用;使用端記進待辦一列。這是價值閘的判定結果,不是把該做的事往後推;必修不得延後。新項要寫排程,並先查同族(`orderReason` / `familyOf` / `notFamily`,判法見 `merge-point.mjs` 檔頭)。
7. 不另建流程工具(`scripts/gates/static/ci-steps-for-changes.mjs`、`scripts/gates/static/merge-point.mjs`、`scripts/tools/state-compare.mjs` 除外)、不另加審查輪數。
8. 改到範例(`*.stories.tsx`)時,第 1 點實作與第 2 點規格核對都照 `rules/story-rules.md`「範例最高準則」與「Technical probe visibility」核對:只服務自動量測的 story 標 `test-only`,不做成給讀者看的範例。

## 本機檢查

先判環境:main 有受保護的必過檢查,而且讀得到這個 PR 的檢查結果(`gh pr checks <PR>` 列得出來)= **有 CI**;任一不成立 = **無 CI**。

- **分工**:有 CI → 交件前本機只跑便宜而且只碰本包的(DS repo 專用:改到的測試與 `--selftest`、改到的 hook 測試、`node scripts/lib/implements-trace.mjs --check-files=<改到的檔>`、動到 ts 時 `npm run build:lib`、`governance:check`;使用端照下面 5 項),慢的、跨包的、要瀏覽器的交唯一 PR 的 GitHub CI 依改動選 job 跑(同一個裁決在哪裡先拿到就放哪裡)。合回點一次合一包、那一輪 CI 讀完才推下一包時,紅的就是那一包,不另交收據;無 CI → 本機跑完整檢查,用這個 repo 自己的指令。
- **量不到 ≠ 通過**:儀器失效(缺前置、缺瀏覽器、沙箱、高負載逾時)量不到的,交件列「沒量到」,不算過也不默默略過;有 CI 交 CI 量,無 CI 明列給人看。
- **使用端**:檢查就是 `npm run governance:check`、`typecheck`、`lint:imports`、`build`、`audit:a11y` 5 項(範本 `.github/workflows/audit.yml` 的 Verify consumer 跑同一組),本機全跑。
- **收據**(DS repo 專用;使用端照上一條):幾包同一輪 CI 時各包交收據,只跑改到的檔在 CI 對應的檢查(`ci-steps-for-changes.mjs` 列),跑 `node scripts/gates/static/ci-steps-for-changes.mjs --base=<包基底> --run --package --receipt=<檔>`,本機 / GitHub 怎麼分由 `scripts/lib/check-placement.mjs` 從實測算,前置它自己跑。不帶 `--package` 是退路:無 CI、GitHub 停擺或要在本機重現 CI 紅燈時用。
- **--selftest**(DS repo 專用):改到閘的腳本、MUTANTS 或突變所改的原始碼才跑;跑它時,印「現行原始碼(selftest 基準」的閘不另跑判定。
- **hook 測試**(DS repo 專用):只跑改到的那幾支(`npm run hooks:test -- test_x.sh`;改到共用 lib 或 registrations.json 就跑引用它的),全套只在 CI。
- **governance:generate**(DS repo 專用):改到治理輸入才跑;其餘與核對、合回只跑 governance:check,有漂移才 generate。
- **story 清單與 a11y 基線**:最後一次新增 / 改名 story 後重生一次。DS repo 專用:axe 違規只由 CI 判(`verify-browser-a11y` 全掃、對照基線),本機不另跑。
- **Storybook**(DS repo 專用):閘需要才建(腳本寫「這支閘不需要 storybook」的不建);建好後沒改過任何檔(含丟掉的改動)就重用。
- **重檢查排隊**(DS repo 專用):一台機器同時只跑一張收據加一支其他超過 1 分鐘的檢查,先拿號,排第一而且拿到鎖才跑,跑完鎖與號都還(收據帶 `--lock-dir`,工具自己排);負載超過核心數 2 倍時的逾時記成沒量到。

## 合回點

本機只跑合回新產生的變動(衝突解法、兩包都改到的檔)在 CI 對應的檢查 → 推送 → 讀回 CI。全套只在 CI 跑:草稿 PR 依改動選 job,合併前 exact head 要過「合併前全套」(怎樣算過只住 `scripts/lib/ci-full-suite.mjs`,必過的 Full suite 與 release:auto 都照它判)與發版同意,本機全套抓得到的 CI 都抓得到(見「依據」)。CI 紅:先找根因 → 修 → 再驗 → 再推。推最後一輪前先清空 `npm run release:status` 的 pr-checks(含升版號)。本段 DS repo 專用;使用端合併前跑範本 `.github/workflows/audit.yml` 那五項(沒接 GitHub 就本機跑)。

發版說明的登記照 `packages/design-system/ds-canonical/references/props-naming.md`「相容政策」。

各包對共用檔(待辦正本、變更帳本、目標缺口表)只交草稿,交件前先合整合分支最新 HEAD;派工前查各包手寫檔交集(有就串行派或併包)、交件前驗草稿、合回時套草稿與查解衝突,都用 `scripts/gates/static/merge-point.mjs`(形狀與用法見檔頭)。例外只有一種:本包搬動被引用的段落時,同一個 commit 更新正本裡指向它的落地處(只限覆蓋表已落地列的 at / anchor,`--apply-landing`);其餘直接改正本 → 紅。DS repo 專用;使用端沒有這支工具,共用的只有待辦正本:各包在自己的改動裡直接改那一列(`../templates/consumer-governance.md`「Backlog and handoff」),合回時逐塊解衝突、再跑 `npm run governance:check`。

每個合回點記一次實測:花費、各包必修數、CI 第一次讀回結果(怎麼記、住哪、誰讀、何時停:`scripts/tools/agent-token-readback.mjs` 檔頭)。這是「迭代」要附的證據來源。

每個合回點把各包草稿的 `goalAlignment` 彙成包 × 目標表(`--apply` 印出並寫進合回點帳本),同目標不同項只標出(同缺口開兩項由第 6 點同族判定擋);判部分 / 違反的列要指到未結項。

每版推最後一輪前做一次目標覆蓋核對:由沒參與這一版規劃的模型(現行指定見 `governance/backlog/goal-coverage.json` 的 `reviewerModel`),從同檔 goals[] 的全部目標句往下重拆(包 × 目標表是輸入之一,不取代重拆),固定回答三題 ——(A)這一版有沒有機制接手了原本由 AI 或人寫的產出,那份產出的規則逐句點過了沒;(B)哪幾支檢查還在判回覆用字、誤擋多少;(C)哪幾道檢查連續沒抓到真問題或誤擋過半、治理佔了多少。另逐塊比組成欄(`components`)與規劃原句,找掉了與沒手段的組成,最大的排第一。結果寫回同檔的 `review` 與 `gaps`。沒有這一版的紀錄 → `release:auto` 合併前停(判定與鍵:`scripts/lib/defense-health.mjs` 檔頭)。這是每版一次的核對,不是第 7 點說的每包審查輪數。

收尾給 user 看或決定的頁照 `governance/memory/feedback_propose_discipline.md` Sub-rule 7 篩;每項先寫出它改的 UI/UX 規格 檔:行(或範例本身的畫面變化),寫不出就 AI 自查。

## 依據

v1(輕做法 = 實作者照規格實作並自驗、沒有審查,本檔再加第 2 點;重流程 = 每包多道審查、修到沒有必修為止):

- WP-23 同任務盲評:兩位評審都選輕做法;重流程版漏做規格一項、改了範圍外 4 個檔,它的審查仍判通過。輕做法 20 分鐘,重流程數小時。
- WP-17:輕做法 39 分鐘做完,重流程 6 小時以上 0 commit。
- 回溯:代理花費 72.6% 用在流程工具。出處:`governance/planning/2026-11-20-work-process-evidence.md`

v4:本機照 CI 跑一輪機器 294 分,CI 同一套 20 分 58 秒;9 條紅只有 2 條真紅,CI 同一個 job 也跑。出處:`governance/planning/2026-11-26-work-process-evidence-v4.md`

v18:本機一包完整收據 4525.1 秒,依改動選 job 的 CI 一輪 19.2 分;本機收據的紅沒有一筆是 CI 抓不到的。出處:`governance/planning/2026-12-15-work-process-evidence-v18.md`(DS repo 專用;使用端沒有這份出處,照「本機檢查」的結論做)

## 迭代

- 流程只在本檔改。改動必附量測證據(同任務對照,或實測花費 / 品質),證據原文放 `governance/planning/` 新檔並登記在 `governance/planning/registry.json`。
- 每次改動在「版本紀錄」加一列(版本 / 日期 / 改了什麼 / 證據檔路徑),同時改檔頭版本;檔頭版本必須等於最後一列。
- 由 `scripts/gates/static/work-process-ssot-invariant.mjs` 守(CI 必過):本檔每次載入、啟動面都指向、別處不重述、已退場說法不回流、引用路徑存在、「依據」段的數字在證據檔逐字出現。

## 版本紀錄

| 版本 | 日期 | 改了什麼 | 證據 |
|---|---|---|---|
| v1 | 2026-11-20 | 首版;取代 AGENTS.md「verify-to-perfection」與交接「修到某一輪 0 條必修」的多輪審查 | `governance/planning/2026-11-20-work-process-evidence.md` |
| v2 | 2026-11-22 | 加兩句:選做法前先查監督邊界;收尾頁照 Sub-rule 7 篩 | `governance/planning/2026-11-22-work-process-evidence.md` |
| v3 | 2026-11-22 | 「每一包」加第 8 點:改到範例時實作與規格核對都照 story-rules.md 兩段核對 | `governance/planning/2026-11-22-work-process-evidence-v3.md` |
| v4 | 2026-11-26 | 加「本機檢查」;合回點不重跑全套;核對者不重跑同 commit | `governance/planning/2026-11-26-work-process-evidence-v4.md` |
| v5 | 2026-11-26 | axe 只由 CI 判 | `governance/planning/2026-11-26-work-process-evidence-v5.md` |
| v6 | 2026-11-28 | 第 1 點加一句:規則落地改到 user 定過的畫面就停下回報 | `governance/planning/2026-11-28-work-process-evidence-v6.md` |
| v7 | 2026-11-28 | 「適用」:交接夾不另列待辦 | `governance/planning/2026-11-28-work-process-evidence-v7.md` |
| v8 | 2026-11-29 | 合回點:推最後一輪前清 pr-checks;依據段精簡 | `governance/planning/2026-11-29-work-process-evidence-v8.md` |
| v9 | 2026-12-02 | 本機檢查由 ci-steps-for-changes 列;第 7 點除外 | `governance/planning/2026-12-02-work-process-evidence-v9.md` |
| v10 | 2026-12-07 | 規格 = --brief 輸出,派工單只引編號;報告第一張表逐句判定 | `governance/planning/2026-12-07-work-process-evidence-v10.md` |
| v11 | 2026-12-07 | 合回點實測指向寫入者檔頭 | `governance/planning/2026-12-07-work-process-evidence-v11.md` |
| v12 | 2026-12-08 | 合回點:每版推最後一輪前做一次目標覆蓋核對 | `governance/planning/2026-12-08-work-process-evidence-v12.md` |
| v13 | 2026-12-08 | 合回點工具收進 repo;第 7 點例外 | `governance/planning/2026-12-08-work-process-evidence-v13.md` |
| v14 | 2026-12-09 | 合回點:草稿 PR 依改動選 job;合併前全套 | `governance/planning/2026-12-09-work-process-evidence-v14.md` |
| v15 | 2026-12-11 | 目標覆蓋核對逐塊比組成欄 | `governance/planning/2026-12-11-work-process-evidence-v15.md` |
| v16 | 2026-12-15 | 非必修發現進草稿;版本計畫只住正本 | `governance/planning/2026-12-15-work-process-evidence-v16.md` |
| v17 | 2026-12-15 | 合回點:合併前全套的判定只引 scripts/lib/ci-full-suite.mjs(相對 main 依改動選 job) | `governance/planning/2026-12-15-work-process-evidence-v17.md` |
| v18 | 2026-12-15 | 本機檢查先判有無 CI、照實測分工、量不到列沒量到、使用端 5 項;派工前查手寫檔交集 | `governance/planning/2026-12-15-work-process-evidence-v18.md` |
| v19 | 2026-12-15 | 草稿三欄、新項排程與同族;包 × 目標表、搬段落例外 | `governance/planning/2026-12-15-work-process-evidence-v19.md` |
| v20 | 2026-12-16 | 同目標不同項只標出、不擋;部分 / 違反要指到未結項 | `governance/planning/2026-12-16-work-process-evidence-v20.md` |
| v21 | 2026-12-16 | 改到預覽看得見的元件原始碼要附逐狀態對照收據,缺了交件檢查紅;規格核對逐處判差異原因 | `governance/planning/2026-12-16-work-process-evidence-v21.md` |
