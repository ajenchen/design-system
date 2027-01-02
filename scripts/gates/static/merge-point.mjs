#!/usr/bin/env node
/**
 * @takes-over packages/design-system/ds-canonical/rules/work-process.md#合回點 「每個合回點把各包草稿的 `goalAlignment` 彙成包 × 目標表(`--apply` 印出並寫進合回點帳本),同目標不同項只標出(同缺口開兩項由第 6 點同族判定擋);判部分 / 違反的列要指到未結項。」
 * @takes-over governance/backlog/README.md#規則 「**user 類項上的判定逐則點名原話**(`decisions`;`scripts/generators/backlog.mjs --check` 與 `--selftest` 守,BL-502):協調者在 user 類項上下判定 —— 接受偏離標竿、改或留舊行為、結構取捨、自己定或交 user —— 寫成該項 `decisions` 的一筆:`id`(D1、D2…)、日期、誰判、題目、判定,與 `sourceChecks`:本項**每一則** `source` 一列,判「相關」(引那一則的逐字片段 `quote`、寫怎麼守 `how`)、「無關」(寫理由)或「衝突」(兩則以上原話相拉、協調者不選:引片段、寫理由、`to` = 交 user 的未結 `user-decision` 或 `askUser` 項)。判定還靠別項的原話時(例:BL-481 source[2])加一列帶 `item`。user 拍板之後把「衝突」照答覆改判「相關」。工程項上的判定若依據 user 類項的原話,記在那一項(`refs` 寫工程項編號)。evidence 只寫一行指過去:「判定紀錄 D<n>」。`--brief` 把判定紀錄印在逐句覆蓋表後面(AI 的判定,不是規格基準)。」
 * @takes-over governance/backlog/README.md#規則 「**未結項要有查證**:`open` / `in-progress` / `blocked` 必附 `verifiedAt`(查證時的 commit 短碼)與 `evidence`(檔:行,或指令與輸出)。查不到、已修好、前提已不在的不收進來。`done` 必附 `doneRef`(版號或 commit),`dropped` 必附 `droppedReason`;做完改狀態,不刪項。」
 * @implements governance/backlog/README.md#規則 「**user 類項上的判定逐則點名原話**(`decisions`;`scripts/generators/backlog.mjs --check` 與 `--selftest` 守,BL-502):協調者在 user 類項上下判定 —— 接受偏離標竿、改或留舊行為、結構取捨、自己定或交 user —— 寫成該項 `decisions` 的一筆:`id`(D1、D2…)、日期、誰判、題目、判定,與 `sourceChecks`:本項**每一則** `source` 一列,判「相關」(引那一則的逐字片段 `quote`、寫怎麼守 `how`)、「無關」(寫理由)或「衝突」(兩則以上原話相拉、協調者不選:引片段、寫理由、`to` = 交 user 的未結 `user-decision` 或 `askUser` 項)。判定還靠別項的原話時(例:BL-481 source[2])加一列帶 `item`。」
 * @implements governance/backlog/README.md#規則 「`--brief` 把判定紀錄印在逐句覆蓋表後面(AI 的判定,不是規格基準)」
 * @implements governance/backlog/README.md#規則 「**未結項要有查證**:`open` / `in-progress` / `blocked` 必附 `verifiedAt`(查證時的 commit 短碼)與 `evidence`」
 * @implements governance/backlog/README.md#規則 「`done` 必附 `doneRef`(版號或 commit),`dropped` 必附 `droppedReason`」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#派工單 「途中新發現預設只記錄、排下一版;排這一版要在 orderReason 寫分診依據(AGENTS.md「分診與預算」)」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#合回點 「派工前查各包手寫檔交集(有就串行派或併包)、交件前驗草稿、合回時套草稿與查解衝突,都用 `scripts/gates/static/merge-point.mjs`(形狀與用法見檔頭)。」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#本機檢查 「有 CI 交 CI 量,無 CI 明列給人看」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#本機檢查 「合回點一次合一包、那一輪 CI 讀完才推下一包時,紅的就是那一包,不另交收據」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#本機檢查 「幾包同一輪 CI 時各包交收據」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#每一包 「報告標「記追蹤」的每條寫草稿裡的編號(`merge-point.mjs --check-draft --report` 逐行對)」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#每一包 「並標明價值閘判定(修或不修、依據哪一條)」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#每一包 「交件草稿另填三欄 `goalAlignment` / `consumerImpact` / `basis`」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#每一包 「`merge-point.mjs --check-draft` 驗」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#每一包 「新項要寫排程,並先查同族(`orderReason` / `familyOf` / `notFamily`,判法見 `merge-point.mjs` 檔頭)」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#每一包 「改到預覽看得見的元件原始碼(`scripts/tools/release-orchestrator.mjs` 的 `PRODUCT_VISIBLE`;範例檔、只改註解的與新元件不算)時,交件另附逐狀態對照收據」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#每一包 「收據列進草稿 `stateCompare`;缺收據或有沒寫原因的差異,`merge-point.mjs --check-draft` 紅」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#每一包 「改到 DataTable 或它用到的共用浮層時」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#每一包 「收據列進草稿 `timing`」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#每一包 「缺表只提醒、不擋」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#合回點 「例外只有一種:本包搬動被引用的段落時」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#合回點 「每個合回點記一次實測:花費、各包必修數、CI 第一次讀回結果」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#合回點 「更新正本裡指向它的落地處(只限覆蓋表已落地列的 at / anchor,`--apply-landing`);其餘直接改正本 → 紅」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#合回點 「每個合回點把各包草稿的 `goalAlignment` 彙成包 × 目標表(`--apply` 印出並寫進合回點帳本),同目標不同項只標出(同缺口開兩項由第 6 點同族判定擋);判部分 / 違反的列要指到未結項」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#合回點 「AI 推的、使用者看得到的決定(草稿 `basis` c 的 `shown`)合回時彙成一張清單」
 * @implements packages/design-system/ds-canonical/skills/visual-audit/SKILL.md#改到的畫面:照問法親手操作(看圖之外) 「每個畫面十題逐題記「沒事 / 不合理(附圖、附規格 檔:行)/ 量不到 / 不適用」,不留空」
 * @implements packages/design-system/ds-canonical/skills/visual-audit/SKILL.md#改到的畫面:照問法親手操作(看圖之外) 「改到看得見的元件卻沒記或沒記全,合回時 `merge-point.mjs --apply` 紅(DS repo 專用)」
 * @gate-contract
 *   保證: (a) 各包的共用檔草稿只收 scripts/schemas/shared-drafts.schema.json 那一套形狀,不認得的欄位在實作者交件時(--check-draft)就拒收;
 *         套用前在記憶體裡套完、跑過與正式檢查同一套判定(待辦正本 schema 與規則、帳本形狀、帳本 backlog ↔ 正本、目標缺口表、逐句覆蓋),
 *         有任何「套用前沒有、套用後才有」的問題就一個檔都不寫,並指名哪一包、哪一條;帳本只經共用寫回函式(scripts/lib/ledger-layout.mjs)寫;
 *         (b) 這個 PR 的 merge commit 裡有衝突的檔,若整份等於某一邊(git show :2 / :3 整份取用)而把另一邊沒衝突、git 自動併進來的改動
 *         一起蓋掉 → 紅;只有 build graph 宣告的生成檔(governance:generate 會重生)可以整份取一邊;
 *         要防的是「另一邊的改動最後丟了」,每個 merge 自己的 tree 只是代理量(M37):被蓋掉的那幾行(逐塊解有、整份取沒有的行)
 *         在範圍終點(HEAD;--staged = index)該檔逐行都在(同一行出現幾次就要幾次)→ 判「已由後續 commit 補回」、只印不擋
 *         (往前修是共用分支的常規,改寫歷史會讓以舊 merge 為基底的在途包合回時又帶回它);缺任一行 → 紅並指名缺的行;
 *         蓋掉的只有刪除(逐塊解沒有多出任何行)→ 逐行在不在判不了補回,照紅。限制:逐行比對不看位置,到處都有的行即使沒補回
 *         也會被當成在;只有括號或空白的行因此不拿來比(TELLING_LINE_RE),蓋掉的只剩這種行 → 判不了、照紅;
 *         (a') 交件帶 --report 時,報告裡每一行標了「記追蹤」的都要寫一個這份草稿裡有的待辦編號(BL-537),沒有 → 紅並指名行號;
 *         報告另要一行「記追蹤 N 條」(BL-636):沒寫 = 量不到該記幾條 → 儀器失效(exit 2,--apply 一個檔都不寫);N 跟標記行數不同、寫兩次 → 紅;
 *         合回(--apply)強制:manifest 每份要套的草稿要嘛寫 report(規格核對報告,可多份,逐份跑同一條)、要嘛寫 noReport 理由,都沒有 → 紅並指名那份;
 *         (a'') 合回時,這一包改到看得見的元件(觸發同 (i),新元件也算)→ 核對報告要有逐題的畫面問答(BL-1076;screenQuestionProblems;
 *         題目與題數讀 visual-audit 技能那一段):改到的每個元件至少在一個畫面的標題裡點名、每個畫面每一題都有四種答案之一、
 *         「不合理」附圖與規格 檔:行;缺 → 紅並指名元件、畫面與題號。限制:只擋「沒記」,記得對不對仍靠核對的人親手操作
 *         (c) 本機檢查收據(BL-385(2)):草稿的 localChecks fails / exitCode 不是 0、dirty、base 不是 head 的祖先 → 紅;缺:交件(--check-draft)
 *         不紅、印 NO_RECEIPT_NOTICE(work-process.md「本機檢查」一次合一包時不另交收據;0.1.0-beta.167 BL-568),合回(--apply)
 *         沒寫 localChecksWaiver 才紅(幾包同一輪 CI 時照舊要收據);沒量到的步驟(儀器失效,
 *         0.1.0-beta.167 C2)只在收據記著有可讀回的 CI(placement.ciReadable)時收(交 PR CI 量、照印),否則紅(沒有人會量它);
 *         交件時 head 不是工作樹的 HEAD、合回時 head 還沒合進來 → 紅(manifest 的 localChecksWaiver 寫理由才略過,照印);
 *         核對者那一半(reviewChecksProblems):manifest 沒寫 reviewChecks、引用實作者收據卻不是同一個 commit、自己的收據有紅 / 早於實作者收據 → 紅;
 *         (d) 新登記的 user 原話(草稿 sourceAdd、newItems 的 source / userHold;BL-314 (1),README 第 11 條)合回時對本機對話紀錄
 *         (scripts/lib/user-prompt-quotes.mjs;quoteProvenanceProblems):ref 指名的 session 裡沒有逐字 → 紅;只在轉述訊息裡 → ref 沒寫「轉述」就紅;
 *         量不到(紀錄不在本機)→ manifest 那份草稿寫 quotesUnverified 理由才收、照印。交件(--check-draft)只印、不擋(實作者手上沒有 user 的紀錄);
 *         不到 8 字的原話要整則訊息相等才算對到;
 *         (e) user 說過的話都判過(BL-314 第 3 列;sessionPromptProblems):manifest.sessions(必填)指名的 session,user 本人的每一則訊息
 *         (不到 8 字與純確認詞除外)沒登記進正本任何 source / userHold、也沒標 nonTaskPrompts → 紅並列全句;紀錄不在本機寫 quotesUnverified 才收;
 *         草稿動到的覆蓋表列(整張取代時內容有變或新加的)reason(split 每一段)要有一段「…」逐字在對應的 source[n](coverageReasonProblems);
 *         (f) --apply-landing(BL-547):實作者只把草稿裡已落地列 / 段的 landed(at / anchor)套進工作樹的 items.json,其餘欄位不動;
 *         套完新的落地處要驗得過(同 backlog.mjs quoteCoverageProblems)才寫,驗不過一個字都不寫 —— 檢查本身不放寬;
 *         只限本包搬動了被引用的段落(逐處判,與正本直接改的分辨同一支 landingMoveProblems;work-process.md「合回點」共用檔例外),
 *         有一處不是搬(舊句還在原檔、舊檔沒動、新增多於拿掉、沒動的檔只改行號)→ 那一列(段)不套、只交草稿
 *         (g) 草稿三欄 goalAlignment / consumerImpact / basis、新項同族、正本直接改只認搬段落那一種、包 × 目標表(見下方「草稿規則」)
 *         (h) 交件時(--check-draft)工作樹沒接上 commit 前檢查(core.hooksPath 不是 .husky,BL-552)→ 紅,給 setup-governance-hooks 指令;
 *         開副本(--open-copy)在副本跑完 setup 後讀回同一個判定,沒接上 → 紅
 *         (i) 逐狀態對照收據(BL-509 (2);stateCompareProblems,只在交件 --check-draft):這一包改到預覽看得見的元件原始碼
 *         (PRODUCT_VISIBLE 扣掉範例檔與只改註解的)→ 草稿 stateCompare 至少一份收據,每份過 state-compare.mjs receiptProblems、
 *         起點 / 修後建置裡觸發的檔 = changedRange.base / head 那一版、改到的元件資料夾有範例 —— 任一不成立 → 紅並指名;寫了就照驗;
 *         新元件(起點 commit 沒有那個資料夾、不是改名來的)沒有改前可比 → 不要收據,改要 head 的範例在 a11y 基線的範例清單裡(newComponentDirs)
 *         (j) 上一個合回點記了沒(BL-773;mergePointRecordCheck,--apply 與 --apply --dry-run 寫任何檔前):這條分支上一次推送的 commit
 *         (第一父鏈上第一個被 refs/remotes/origin/* 指到的,main 除外)以前的合回 merge commit,每一個都在 governance/merge-points/ledger.json
 *         某一筆的 covers 裡、這一版至少一筆 —— 判法 = scripts/lib/defense-health.mjs classifyMergePoints(release:status 防線健康同一支);
 *         漏記 → 紅、一個檔都不寫,印該跑的 agent-token-readback --record … --head=<上一次推送的 commit>;這一輪新合、還沒推的不算;
 *         git / 帳本讀不到、origin 指到本機路徑(從別的副本 clone 的,refs/remotes 不是推送)→ 儀器失效 exit 2;還沒推送過 → 綠並印一行
 *   紅: --selftest 對真實正本與合成草稿、臨時 git repo 逐一造出 b162 合回點實際踩到的形狀(askUser: false、帳本寫未結的編號、
 *       noVisibleChange 只剩 reason、不認得的欄位、整份 JSON.stringify 重寫帳本)與 b161 的整份取 :2(5555f083 那一型),每一種都必須紅並指名;
 *       合成的本機對話紀錄:原話改一個字 / 只在 AI 回覆裡 / 只在子代理派工單裡 / 轉述沒寫明 / 量不到又沒寫理由 / 短句只是長訊息的子字串 → 紅並指名那一項;
 *       user 的一則訊息沒登記也沒標非任務、非任務標記只寫短句、指名的 session 紀錄不在本機又沒理由、manifest 沒寫 sessions → 紅(或用法錯);
 *       真實正本一項的覆蓋表動到一列(split 一段)理由沒引原話、引的字多一個 → 紅並指名那一列 / 那一段;
 *       臨時 git repo:錨點搬到新檔、正本沒跟上 → 覆蓋表檢查紅;錨點真的被刪(新檔沒有那段字)、新檔沒 git add → --apply-landing 不寫、檢查照紅;
 *       (g) goalAlignment 缺列 / 多列 / 被取代的句 / 重複 / verdict 不在四種 / 部分沒 item / 錨點函式不在或驗不過;basis 沒寫 / a 不到 3 個網址 /
 *       b 只有 檔:行 / c 沒寫 AI 推導或沒指到項;consumerImpact 碰到會發布的檔沒寫 / 少一種環境 / 列了沒改到的檔;新項跟未結項或別包新項碰到同一支檔
 *       沒寫 familyOf / notFamily;正本直接改了落地處以外、或舊落地處的檔沒動;判部分 / 違反的列指到套上草稿後已 done / dropped 的項(佔號取號後也算);全大寫 _PLACEHOLDER → 紅並指名;
 *       合回 manifest 一份草稿 report / noReport 都沒寫、report 裡「記追蹤」那行沒寫這份草稿的編號 → 紅並指名那份(行號);
 *       改到看得見的元件,核對報告沒有畫面問答、少一題、一題寫兩次、少點名一個元件、「不合理」沒附圖或規格 檔:行、只寫 noReport → 紅;
 *       報告宣告的「記追蹤 N 條」跟標記行數不同或寫兩次 → 紅;報告沒寫宣告行(現行寫法不標、一行都比不到)→ 儀器失效 exit 2(交件與合回都是)
 *       (i) 臨時 git repo:元件原始碼改了沒收據 / 收據有沒寫原因的差異 / 收據之後又改了看得見的檔 / 起點建置不是開工前那一版 /
 *       範例沒出自改到的元件資料夾 / 修後 commit 不在 repo / 收據檔讀不到 / 既有元件改名當成新元件 / 新元件沒有範例證據 → 紅並指名;runCheckDraft 寫了讀不到的收據 → exit 1
 *       (j) 臨時 git repo(refs/remotes 用 update-ref 造):推上去的合回點帳本沒有 → 紅並印 --head=<那個 commit>;推了第二個、只記了第一個 → 只指名第二個;
 *       記在別的版號 → 紅;git / 帳本讀不到、origin 指到本機路徑(從別的副本 clone 的)→ exit 2;runApply 端到端:漏記 → exit 1 一個檔都不寫、量不到 → exit 2
 *   綠: 合格草稿套用後各檢查與套用前相同、重跑不再改動;目標缺口表的佔號跟著換;逐塊解衝突、生成檔整份取一邊、另一邊只改在衝突塊裡、
 *       整份取蓋掉後由後續 commit 全部補回(印補回訊息;只補回一部分 → 紅並指名缺的行;突變「一律放行」讓這一格紅)都必須照判;原話逐字在 user 親口那一則(換行寫成 ⏎ 也算)、轉述有寫明、量不到有理由 → 綠;familyOf 併進那一項不另開、
 *       別包佔號取號後併進去、doneRef「這一版」換成版號、搬段落一起改的落地處不算違規、同一個目標兩包指到不同的未結項(表上標 ⚠)、
 *       改到看得見的元件、報告每個元件的畫面逐題都答了;只改註解與範例的包不用畫面問答;
 *       合回 report 寫了「記追蹤 N 條」、N = 標記行數、每個「記追蹤」行寫了這份草稿的編號(沒有要記的寫 0 條)、noReport 寫了理由(照印)、只改註解與範例不用逐狀態收據、新元件有範例證據不用逐狀態收據、
 *       收據拍了 base 與改動那一版且之後只改看不見的檔 → 綠;(j) 補上那一筆 → 綠、這一輪新合還沒推的 merge commit 不算漏、只有包分支
 *       (第二父鏈)或非 origin 的 ref(本機取來的 bundle)指到 = 還沒推送 → 綠(兩個突變:--apply 不收這項、範圍改回 HEAD,各讓對應格紅)。判定只讀 repo 檔案、git 物件與
 *       (d) 指名的本機對話紀錄,不看時間與網路,重跑結果相同
 */
// merge-point.mjs —— 多包工作「合回點」的工具(packages/design-system/ds-canonical/rules/work-process.md「合回點」;BL-321)。
// 0.1.0-beta.162 由交接夾的 notes/b161/reports/share-apply.mjs 收進 repo(work-process「適用」:流程工具住 repo)。
//
// 用法(值旗標一律寫成 --<名>=<值>;空一格、打錯字的旗標、多出來的位置參數 → exit 2 指名,不默默略過 —— cliProblems,BL-621):
//   node scripts/gates/static/merge-point.mjs --check-draft <草稿.json> [--pkg=<包名>] [--base=<包基底>] [--others=<別包草稿.json>,…](同族比對用) [--report=<報告.md>]
//       實作者交件前:形狀照 scripts/schemas/shared-drafts.schema.json,再對這個工作樹在記憶體裡試套(不寫檔)。紅了照訊息改草稿。
//       另驗本機檢查收據 localChecks(BL-385(2);localChecksProblems):有紅 / dirty / 不是這個工作樹的 HEAD → 紅;沒有收據 → 不紅,
//       印 NO_RECEIPT_NOTICE(一次合一包時收據由那一輪 PR CI 取代;合回時 manifest 這一包寫 localChecksWaiver 記 run id,--apply 驗);
//       沒量到的步驟:收據有可讀回的 CI → 照印、交 PR CI 量;沒有 → 紅(work-process.md「本機檢查」「量不到 ≠ 通過」)。
//       另驗回寫(0.1.0-beta.167 item 3):這一包 <收據 base>..HEAD 的 commit 提到的未結項,草稿套上去之後要有回寫(backlog-reconcile R1 同一套判定)——
//       整合分支的 CI 對 main..HEAD 跑 R1,包合進去時草稿沒套就紅(677f4612 的 R1 BL-527);交件時先在本機抓到。
//       另驗這個工作樹接上了 commit 前檢查(hookBindingProblems:core.hooksPath = .husky;git clone 開的副本沒有)→ 沒接上 = 紅。
//       另驗逐狀態對照收據(BL-509 (2);stateCompareProblems):改到預覽看得見的元件原始碼 → 草稿 stateCompare: [{ receipt: <收據檔,相對草稿>, note? }]
//       (node scripts/tools/state-compare.mjs --diff 寫的),缺收據、收據有沒寫原因的差異、收據拍的不是這一包的起點 / 修後 → 紅。
//       改到表格或共用浮層另看反應快慢的表(timingReminders):草稿 timing: [{ receipt, note? }](state-compare.mjs --timing 寫的),缺表、不是整張、有格變慢 / 看不出來 / 沒量到 → 只印提醒、不擋。
//       --report(BL-537;work-process.md「每一包」第 6 點「非必修發現以合回草稿交件」):報告裡每一行標了「記追蹤」的,
//       都要寫一個這份草稿裡有的待辦編號(backlog[].id 或 newItems[].id,佔號 BL-NEW-<n> 也算);沒寫或寫的不在草稿 → 紅並指名行號
//       (reportTrackingProblems)。錨:0.1.0-beta.165 審查與核對報告寫「記追蹤」的 7 件只在散文,沒進待辦正本。
//       「記追蹤」是保留字:報告裡只在那一條發現的那一行寫;說明文字不要寫這三個字。核對者的報告對協調者的草稿跑同一條。
//       報告另寫一行「記追蹤 N 條」(BL-636;reportTrackingCheck):N = 標了「記追蹤」的行數,沒有要記的寫「記追蹤 0 條」。
//       沒寫那一行 = 量不到這份報告該記幾條(報告不標、改用別的寫法時逐行比對一行都比不到,舊版照印 PASS)→ 儀器失效、exit 2;
//       N 跟標記行數不同 = 有發現該進草稿卻沒標(或多標)→ 紅。錨:0.1.0-beta.168 BL-623 規格核對者指出那一關的 PASS 沒比過任何一行。
//   node scripts/gates/static/merge-point.mjs --apply <manifest.json> [--only=<包>] [--dry-run] [--no-generate] [--verified-at=<sha>] [--message=<commit 說明檔>] [--transcript=<對話紀錄.jsonl> …]
//       --only:只套 manifest 裡這一包(各包合進整合分支時,在那一包的合併 commit 裡套它自己的草稿;CI 的 R1 讀得到回寫)。
//       合回點:manifest = { version, sessions, drafts: [{ pkg, path, pending?, localChecksWaiver?, report? | noReport? }] }(path 相對 manifest 所在資料夾;pending = "<理由>" 只印待補;
//       localChecksWaiver = "<理由>" 這一份不驗本機檢查收據(合回點一次合一包、收據由那一輪 PR CI 取代 —— 理由寫那一輪的 run id;協調者自己的草稿;BL-385 之前派工的包),照印出來)。
//       其餘每一份草稿的 localChecks 要 fails 0、dirty false,head 已合進來(BL-385(2));沒量到的照上一段。
//       reviewChecks = 核對者的收據(BL-385(2)「核對者的報告必附」;reviewChecksProblems),兩種寫法:
//         { "reviewedHead": "<核對者看的 commit>" } —— 同一個 commit 引用實作者收據、不重跑(work-process.md「每一包」),reviewedHead 要等於草稿 localChecks.head;
//         { "reviewedHead": "<sha>", "receipt": "<核對者自己跑的收據檔,相對 manifest>" } —— 收據同一套驗法、head = reviewedHead,且等於實作者收據的 head 或在它之後。
//       localChecksWaiver 同時略過兩半。
//       report / noReport(每份要套的草稿二擇一,都沒寫 → 紅並指名那份;manifestReportProblems):report = 該包規格核對報告的路徑
//       (字串或陣列,可多份,相對 manifest 所在資料夾)—— 逐份對這份草稿跑 reportTrackingCheck(含「記追蹤 N 條」宣告;沒宣告 = 儀器失效、exit 2),同 --check-draft --report;
//       改到看得見的元件時,報告另要畫面問答(BL-1076;screenQuestionProblems):每個畫面一行「畫面問答:<畫面,寫出元件資料夾名>」,下面每題一行
//       「<題號>. <沒事|不合理|量不到|不適用> <說明>」(或表格列「| <題號> | <答案> | <說明> |」);「不合理」那行要有圖檔名與規格 檔:行。
//       noReport = "<理由>"(至少 6 個字,照印;例:沒有規格核對、核對報告掛在記它發現的那份草稿)。兩個都寫、報告讀不到 → exit 2。
//       --report 只在有人記得帶時才跑,這裡是強制點;只在合回強制(實作者交件時核對報告還不存在)。
//       新登記的 user 原話(sourceAdd、newItems 的 source / userHold)逐則對本機對話紀錄(BL-314 (1)):ref 寫了 session 編號(8 碼起頭)就到
//       本機對話紀錄資料夾找那一份,--transcript= 可另給;quotesUnverified = "<理由>"(manifest 那份草稿)只豁免「紀錄不在本機、量不到」,照印。
//       manifest.sessions(必填)= 這一版 user 說過話的 session:["<編號 8 碼起頭>" | { "session": "<編號>", "quotesUnverified": "<理由>", "asks": "<清點檔>" }]。
//       兩台以上:紀錄不在這台的每一台都要附 asks = 那一台跑 node scripts/lib/session-asks.mjs --out=<檔> 產的清點檔(相對 manifest;含原話,不進公開 repo)。
//       逐則取 user 本人的訊息,沒登記進正本任何 source / userHold、也沒標非任務的 → 紅並列全句(BL-314 第 3 列,不判不收);
//       跟任務有關 → 草稿 sourceAdd / newItems 登記;無關 → 草稿 nonTaskPrompts: [{ session, quote(逐字,至少 8 字或整則), reason }]。
//       新登記的原話剛好 60 字又沒停在句尾 = 被清單切斷 → 紅(G-28;cutQuoteProblem,--check-draft 也擋;正本既有的不追溯)。
//       套進 governance/backlog/items.json、packages/design-system/ds-changes.json(releases["<version>"],只動最後一節)、
//       governance/backlog/goal-coverage.json(佔號換正式號;草稿每個寫進共用檔的欄位都換,nonTaskPrompts 只換 reason、原話不動),再跑 scripts/generators/backlog.mjs --generate。
//       套完逐包印「包內 repo 檔殘留佔號」:changedRange 新增的行(共用檔、tmp/、生成檔除外)還寫著 BL-NEW-<n> 的位置與要換成的號(只印、不擋;
//       合回只換共用檔,實作者寫進規格 / 註解 / 閘檔頭 / registry reason 的要照表手換;0.1.0-beta.168 包 placeholder)。
//       --message:合回 commit 的說明先對套用後的正本跑 backlog-reconcile 的 R1 / R2(BL-321(c)),紅了不寫檔。
//       寫任何檔前先判上一個合回點記了沒(BL-773;gate-contract (j)):上一次推送以前的合回 merge commit 不在合回點帳本 → 紅並印該跑的
//       agent-token-readback --record 指令(讀完那一輪 CI 第一次讀回再記;還沒讀完就等);這一輪新合、還沒推的不算。--dry-run 也判。
//   node scripts/gates/static/merge-point.mjs --apply-landing <草稿.json> [--no-generate]
//       實作者搬動 user 項已落地的錨點(BL-547):pre-commit 讀工作樹的 items.json,錨點對不到就擋,只交草稿過不了 commit。
//       把草稿 quoteCoverage 裡「正本與草稿同一列(同一段)都是 landed」的 landed(只有 at / anchor)套進工作樹的 items.json,
//       其餘欄位一律不動、仍只交草稿;套完新的落地處驗不過(錨點真的被刪、新檔沒 git add、行號錯)→ 不寫。寫完連同搬到的檔一起 commit。
//   node scripts/gates/static/merge-point.mjs --format-ledger [--base=<rev>]
//       人工改過帳本之後(例:用程式整份 JSON.stringify 寫回):最後一節以外的節取回 <rev>(預設 HEAD)的原文,最後一節照共用排版重寫。
//   node scripts/gates/static/merge-point.mjs --resolutions auto | <base>..<head> | --staged
//       (b) 解衝突檢查。auto = 這個 PR 的 merge commit(base 規則同 backlog-reconcile);--staged = 進行中的合併(MERGE_HEAD 對 index),
//       解完衝突、git commit 之前跑。CI 跑 auto。整份取蓋掉的行在範圍終點(auto / <base>.. = HEAD、<base>..<head> = <head>、--staged = index)
//       逐行都在 → 印「· <merge> <path>:整份取一邊蓋掉的改動已由後續 commit 補回(HEAD 含全部 N 行)」、不算 FAIL;缺 → ✗ 並列出缺的行。
//       缺的行是被後來的決定或更完整的寫法取代、不該補回 → 逐處登記 scripts/data/merge-superseded-lines.json(SUPERSEDED_PATH):
//       綁那一個 merge、那一個檔、缺的那幾行的指紋,並指出取代它的內容現在在哪個檔的哪一句(在終點逐字找)。多缺一行、取代的句子不見、
//       登記的那一處已經不缺 → 照紅。--staged 不收登記(還沒有 merge commit 可綁,解衝突當下就逐塊解)。
//   node scripts/gates/static/merge-point.mjs --overlap <plan.json>  |  --overlap --base=<ref> <分支> <分支> …
//       (BL-322;work-process.md「合回點」派工前查交集)各包預定改(plan = { "packages": [{ "pkg", "files": [路徑或以 / 結尾的資料夾] }] })
//       或已經改到(--base:每條分支 <ref>...<分支> 的檔)的手寫檔兩兩取交集。不算:build graph 宣告的生成檔(governance:generate 重生)、
//       共用檔(待辦正本、變更帳本、目標缺口表:只交草稿)。有交集 → 逐對印檔名、exit 1(串行派或併成一包);沒有 → exit 0。
//   node scripts/gates/static/merge-point.mjs --open-copy <副本資料夾> --from=<來源 repo> --branch=<新分支> --base=<基底 ref> [--node-modules-from=<既有副本>]
//       副本補上 refs/remotes/origin/main = 來源 main(它的 origin/main,沒有就本地 main)與基底的 merge-base(BL-622:verifiedAt 的預設值;來源沒有 main → exit 1)
//       並把派工時的基底記在副本 git config merge-point.dispatchBase;交件 --check-draft 的基底跟它不同 → 印提醒(不擋,判斷由協調者;BL-668 dispatchBaseNotice)
//       派工開副本(BL-552):clone → 開分支 → 照搬 node_modules → 在副本跑 setup-governance-hooks → 讀回 core.hooksPath = .husky,沒接上 = 紅。
//       多包派工的副本一律由這裡開;交件檢查的 hookBindingProblems 是不是由這裡開的副本的兜底。
//   node scripts/gates/static/merge-point.mjs --selftest
// 結束碼:0 綠 / 1 紅(訊息指名哪一包、哪一項、哪個 commit 的哪個檔)/ 2 用法錯或儀器失效(沒比到不是通過)。
//
// 草稿規則(每一條對應 governance/backlog/README.md 或 props-naming.md「解掉的待辦編號」):
//   - 新項 id 寫佔號 BL-NEW-<數字>,合回時依 manifest 順序從「正本最大號 + 1」起給號;同一份草稿裡提到的佔號、以及目標缺口表裡
//     只由這一份草稿定義的佔號一起換。兩份草稿都定義同一個佔號、而目標缺口表用了它 → 停(分不出是哪一項)。
//   - verifiedAt:這次動到、結果仍未結的項一律寫 --verified-at(預設 origin/main 短碼;README 第 7 條;沒有 origin/main → 儀器失效,不退到 HEAD,BL-622)。草稿不寫。
//   - status done 必有 doneRef;不是 done 就拿掉 doneRef。askUser 只收 true(不用問就不寫;正本已有 true 要拿掉 → unset)。
//   - quoteCoverage 與 decisions(判定紀錄,README 第 12 條)整張取代;套用後照正本同一套判定驗(validateBacklog 含判定逐則點名)。
//   - 帳本條目的 backlog 只寫套用後是 done 的編號;拿掉後只剩 reason 的 noVisibleChange 要改寫 paths / exports,或等做完那一版再登。
//   - 可重跑:evidence / source 已有的不重加;新項若正本已有同 rootCause 且同標題 → 視為已套過、沿用那個號;帳本整條相同不重加,
//     同 id 內容不同 → 以草稿取代並印出。
//   - 拿掉帳本條目(dsChangesRemove: [{ section, id, reason }];BL-590):只准最後一節(這一版,還沒發布)的條目;noVisibleChange 沒有 id,
//     寫 { section: "noVisibleChange", was: "<那一條的 reason 逐字>", reason }(BL-797;兩條同一句時再寫那一條的 backlog),要改寫就同一份草稿 dsChanges 再加新的一條;
//     id 在已發布的節 → 紅(已發布的改用 errata 更正);最後一節沒有、帳本歷史也從沒出現過 → 紅(id 打錯);歷史出現過、現在不在 → 已拿掉,略過(可重跑);
//     同一次合回有草稿正要加同一個 id → 紅(加與拿掉二選一)。拿掉後的帳本照同一套 ledgerShapeProblems / ledgerBacklogProblems 驗。
//   - 草稿裡還有 <填入 …> / <合回當下 …> / <CI run …> 這類待填字樣、或沒換掉的佔號 → 停。
//   - 新登記的 user 原話(sourceAdd / newItems 的 source 與 userHold / nonTaskPrompts)每一則都要判是不是長期目標(goal):
//     "G<n>"(進了 goal-coverage.json goals 那一列,那一列的 from / alsoFrom 要列這一則;一則含好幾句寫陣列)/ false(不是長期目標)/
//     { notTaken: "<理由>" }(是目標的話、但不收進 goals 的理由);舊的原話要補判用 sourceGoal。沒判 → 停(goalJudgementProblem)。
//   - 草稿三欄(work-process.md「每一包」第 1 點;形狀 scripts/schemas/shared-drafts.schema.json;交件與合回同一套 draftAlignmentProblems):
//     goalAlignment = goals 裡合理 / 部分合理、沒被取代的每一句恰好一列 { goal, verdict: 滿足|部分|違反|不適用, ref, item };缺列、多列、重複 → 停;
//       ref 寫了 檔 「逐字句」 就當錨點驗(cites 的 scripts/lib/anchored-ref.mjs;那支不在 = 量不到 → 停);部分 / 違反要 item 指到項。
//     consumerImpact = 這一包改到的檔裡會隨套件發給使用端的(packages/design-system/package.json 的 files 欄,加 npm 一律打包的
//       package.json / README / LICENSE)逐檔一列 { file, github, noGithub, npmOnly, verify };碰到卻沒寫 → 停並指名檔案,沒碰到 → 不要求
//       (改到的檔 = localChecks 的 base..head)。
//     改到的檔 = 草稿 changedRange { base, head }(收據由 PR CI 取代時;base = 這一包最後合進來的整合分支 commit),沒寫就用 localChecks 的 base / head
//       (changedPathsOfDraft:交件 head = 工作樹 HEAD、合回 head 已合進來、base 是 head 的祖先;量不到 → 停)。manifest 的 localChecksWaiver 只略過收據,
//       寫了 changedRange 照樣驗 consumerImpact。
//     帳本條目的 paths(0.1.0-beta.168 包 gapfmt;draftLedgerPathProblems,交件與合回同一套):dsChanges 每一條新寫的 path 要涵蓋改過的檔至少一個
//       (同一支 ledger.mjs pathCovers,CI release-notes-coverage「寫了卻沒改」也用它):先比這一包 base..head,涵蓋不到再比上一個發布 tag → 這一包 head
//       (補登別包漏登記的檔,只記一行);合回時別包才帶進來的檔不算。兩段的改動清單 = changedFilesBetween,跟 CI changedSince 同一套 git 參數
//       (--no-renames -z:改名的舊路徑算改過、非 ASCII 檔名原樣);consumerImpact 那份清單不換(理由見 changedFilesBetween)。帳本這一節
//       同一條原本就有的 path 是照抄、不判;兩段都涵蓋不到 → 停,path 是資料夾卻沒以 / 結尾時指明要補斜線。
//     basis = 主要設計決策 { decision, kind: a|b|c, ref }:a ≥ 3 個一手來源網址 / b DS 既有正本錨點 / c「AI 推導」+ 指到補來源的項。
//   - 新項同族(holistic S3:比碰到的檔的交集,不比 rootCause 字串):跟未結項或別份草稿的新項碰到同一批檔 → familyOf(正本未結項 BL-###,
//     或同族還沒有號碼時別包草稿的 <包名>:BL-NEW-<n>;合回時不另開,併成那一項的證據與原話)或 notFamily: "<理由>"(只留合回紀錄);沒寫 → 停。
//   - 共用檔只交草稿的例外(work-process.md「合回點」):這一包的差異改了 items.json,只有「覆蓋表已落地那一列的 at / anchor 改了,
//     而且逐處是搬段落」算例外;其餘直接改正本 → 停(itemsDirectEditProblems)。逐處判與 --apply-landing 同一支 landingMoveProblems:
//     以「檔 + 錨點句」(不看行號)比新舊,拿掉的每一處要舊檔在改動清單且舊句在 head 原檔已不在;新增多於拿掉 → 停;只改行號要那個檔有動。
//   - doneRef 可寫「這一版」,--apply 換成 manifest 的版號(holistic S14);待填字樣另含全大寫 _PLACEHOLDER 結尾的記號,
//     這一包改到的 governance/planning/*.md 也掃(holistic S7)。
//   - 目標缺口表手段的引用換成錨點只交草稿 meansRefReplace(cites 的 anchorFromLine 一次性遷移),合回點套。
//   - 目標句的出處 / 也出自要指到這份草稿才登記的原話(sourceAdd 的 BL-xxx source[n])時:分支上的 goal-coverage.json 指不到還沒登記的 source,
//     只交草稿 goalRowReplace(goals 既有的列整列取代)與 blockQuotesReplace(塊引文整組取代),合回點跟原話同一次套,再跑同一套 goalCoverageProblems。
//   - 缺口列的接手待辦要改(這一包把它指的項改成 done、或新開的項要進同一個缺口;0.1.0-beta.168):分支上的缺口表指不到還沒取號的佔號,
//     先改又會讓合回前的分支少一項接手 → 只交草稿 gapBacklogReplace(既有缺口的 backlog 整組取代,可寫自己 newItems 的佔號,套用時換號),
//     合回點就地換那一列(帶空格與緊湊兩種寫法都認,照原寫法換),再跑同一套 goalCoverageProblems(done 的項、goalLink 指到該缺口組成卻不在列都紅)。
//   - 排程(work-process「每一包」第 6 點):--check-draft / --apply 把套用前後兩份正本交 scripts/lib/schedule-deferral.mjs 的 deferralProblems
//     (與 CI 的 schedule-deferral-gate.mjs 同一支;新項沒排、往後移沒合格理由 → 停),原話理由另對本機對話紀錄(scheduleProblems)。
//   - --apply 另把各包的 goalAlignment 彙成包 × 目標表(alignmentTable):印出、寫進 governance/merge-points/ledger.json 的 alignments
//     (一版一筆;防線健康讀 basis c 與使用端量不到)。同一版逐包累加(BL-707,accumulateAlignment;每一次套都讀帳本同一版那一筆):
//     這一次套的包換成這一次的列、別包的列留著,列照包名排序、每列帶 at(那一包最後一次套的時間;舊列沒有 = 量不到),整筆 at = 第一次寫的時間、
//     就地換不搬位置(withAlignmentEntry)—— 兩條分支各套一次再合併時 git 能自動合;同一個空隙兩邊都加列才衝突,解法 = 兩邊的列都留、同一包取 at 晚的。
//     帳本 alignments[] 一筆的形狀(讀者照這個讀):{ version, at, goals: [目標編號], packages: [{ pkg, at, goals: { G1: 判定 }, items: { G1: BL-### },
//     basis: { a, b, c }, consumerImpact: { files, unmeasured }, …下列各段加的欄 }], conflicts: [{ goal, packages: [{ pkg, item }] }] }。
//     列上另有(0.1.0-beta.168 起;舊列沒有 = 量不到,不補寫):
//       stateCompare(BL-708,stateCompareSummary)= { required: 改到預覽看得見的檔 true / false / 量不到 null, submitted, receipts: [{ path, diffs, unexplained }],
//         reason? } —— 交了沒、幾處差異、收據路徑;收據在合回這台讀不到 → diffs / unexplained 為 null。不擋(交件已擋),缺的包由讀者列。
//       budget(BL-338 G-04)= 草稿 budget 原樣 { agents, tokens, metric?, wallMinutes, governanceSharePercent, source? };草稿必填(budgetProblems,
//         --check-draft 與 --apply 同一套),agent-token-readback --record 讀它判超預算(packages[].budget.from = 'draft'),不再從派工 prompt 文字猜。
//       usage(G-04 / G-14)= 草稿 usage 原樣:這一包實際花的 token、牆鐘、實作與核對各幾支(agent-token-readback --usage-for 自動寫;讀不到 = { unmeasured: 理由 });沒帶只提醒。
//       basis.derived[].shown / derivedShown(BL-862)= 草稿 basis c 的 shown,與草稿 derivedShown 原樣(佔號換成取到的號):AI 推的、看得到、還沒給使用者看過的清單
//         由讀者從這兩欄算(defense-health derivedShownList),--apply 印出整張;不是 0 就不能發版。同一包重套沒寫到的件留著、各帶自己的 at(carriedShown)。
//       basis.derivedUnmeasured(G-33)= 只存了個數的舊列查過、補不回來是哪幾個決定的理由(補登舊列時寫,--apply 不寫);讀者跟沒記的分開印,不當成 0。
//       returns(G-22)= 草稿 returns 原樣:規格核對判必修 > 0、退回實作者重做、再交一次的次數 { count } 或 { unmeasured: 理由 };沒寫只提醒(讀者記量不到)。
//       review(G-33 前半,overreachRecord)= { reports: 份數, overreach: 規格核對判「做多」幾處 | null, reason? } —— 從 manifest 指的規格核對報告
//         讀「做多 N 處」那一行(一份恰好一行;程式碼框、「…」、`…` 裡的不算);沒寫 / 寫兩行 / 沒有報告 → null(量不到,不擋)。
//         有報告時另有 usage(G-14,agent-token-readback reviewUsageOf)= 核對花費 { agents, tokens, wallMinutes },報告沒帶 = { unmeasured: 理由 }(不擋、不記 0)。
//     同一個目標兩包以上指到不同項 → 表上標 ⚠、不停(目標很大,底下本來就有多個不同缺口;
//     同一個缺口開兩項由上面的新項同族擋)。判部分 / 違反的列指到的項,套上草稿後是 done / dropped(佔號取號後也一樣)→ 停
//     (缺口要由未結項承接;alignmentOpenItemProblems,--check-draft 與 --apply 同一套)。
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import Ajv2020 from 'ajv/dist/2020.js'
import { minimatch } from 'minimatch'
import { GOAL_COVERAGE_PATH, GOAL_COVERAGE_SCHEMA_PATH, ITEMS_PATH, SCHEMA_PATH, coverageReasonProblems, goalCoverageProblems, goalIsActive, ledgerBacklogProblems, ownQuoteProblems, quoteCoverageProblems, scaffoldCoverage, validateBacklog } from '../../generators/backlog.mjs'
import { ledgerShapeProblems, pathCovers } from '../../../packages/design-system/tools/changes/ledger.mjs'
import { LEDGER_PATH, formatLedgerText, lastReleaseLayoutProblems, replaceLastRelease } from '../../lib/ledger-layout.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'
import { saveReceiptTiming } from '../../lib/check-placement.mjs'
import { askSpans, readAskRouteSsot } from '../../../packages/design-system/ds-canonical/hooks/lib/ask-route.mjs'
import { parseAnchoredRef, squashSpace, verifyAnchoredRef } from '../../lib/anchored-ref.mjs'
import { corpusTextsFrom, deferralProblems, scheduledVersion, versionNumber } from '../../lib/schedule-deferral.mjs'
import { QUOTE_MIN_CHARS, cutQuoteProblem, findSessionTranscripts, goalUnjudgedPrompts, humanPromptsOfTranscript, quoteKey, transcriptRoots as defaultTranscriptRoots, unjudgedPrompts, verifyQuotesAgainstTranscripts } from '../../lib/user-prompt-quotes.mjs'
import { sessionAsksProblems } from '../../lib/session-asks.mjs'
import { derivedShownLines, derivedShownList } from '../../lib/defense-health.mjs'
import { changedCode } from '../../lib/mutant-list-changes.mjs'
import { countTiming, timingConcerns, timingDoubts, timingWatched, TIMING_VERSION } from '../../lib/timing-table.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
export const DRAFT_SCHEMA_PATH = 'scripts/schemas/shared-drafts.schema.json'
const OPEN = new Set(['open', 'in-progress', 'blocked'])
// productAwaiting(有產品在等這一版;形狀 = packages/design-system/tools/changes/ledger.mjs productAwaitingProblems)由協調者草稿的 dsChanges 寫進最後一節
const SECTIONS = ['changes', 'errata', 'added', 'updated', 'noVisibleChange', 'productAwaiting']
const SETTABLE = ['status', 'title', 'doneRef', 'suggestion', 'orderReason', 'valueGate', 'askUser', 'blockedReason', 'droppedReason', 'quoteCoverage', 'decisions', 'goalLink']
// 待填字樣:<…填入…> 這一型,以及全大寫 _PLACEHOLDER 結尾的記號(holistic S7:兩個漏網的實例都是後者)
const PLACEHOLDER_RE = /<[^<>\n]*(?:填入|合回當下|CI run|job 編號)[^<>\n]*>|\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*_PLACEHOLDER\b/
const NEW_ID_RE = /^BL-NEW-\d+$/
/** 隨 npm 套件發給使用端的那一包(consumerImpact 讀它 package.json 的 files 欄,不另抄清單)。 */
export const PUBLISHED_PACKAGE_DIR = 'packages/design-system'
// 合回點帳本(agent-token-readback --record 寫 merges;本工具 --apply 寫 alignments = 包 × 目標表,一版一筆)
export const MERGE_POINT_LEDGER_PATH = 'governance/merge-points/ledger.json'
// 草稿 doneRef 寫這個記號 = 這一版(--apply 換成 manifest.version;holistic S14:不用合回時手改)
export const THIS_VERSION_TOKEN = '這一版'
/** npm 不看 files 欄、一律打包的檔(套件根目錄;https://docs.npmjs.com/cli/v11/configuring-npm/package-json「Certain files are always included」)。 */
const NPM_ALWAYS_INCLUDED = [/^package\.json$/, /^README(\.[^/]*)?$/i, /^LICEN[CS]E(\.[^/]*)?$/i]
/** 三種使用環境(user 2026-12-15 BL-541:一般沒有限制的、只能經 http registry 裝套件又斷外網的;加上沒接 GitHub 的 fork / 範本使用端)。 */
const CONSUMER_ENVIRONMENTS = [['github', '有 GitHub'], ['noGithub', '沒 GitHub'], ['npmOnly', '只連得到 npm']]
const num = (id) => Number(/^BL-(\d{3,})$/.exec(id)?.[1] ?? NaN)

class InstrumentError extends Error {}

function git(repo, args, opts = {}) {
  const r = spawnSync('git', args, { cwd: repo, encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, ...opts })
  return { ok: r.status === 0, status: r.status, out: r.stdout || '', err: r.stderr || '' }
}
const readText = (repo, path) => readFileSync(join(repo, path), 'utf8')

// ── (a) 草稿形狀 ──────────────────────────────────────────────────────────────
let draftValidator
function draftSchemaValidator(schema) {
  if (schema) return new Ajv2020({ allErrors: true, strict: false }).compile(schema)
  draftValidator ??= new Ajv2020({ allErrors: true, strict: false }).compile(JSON.parse(readText(ROOT, DRAFT_SCHEMA_PATH)))
  return draftValidator
}

/** 草稿形狀的問題(空 = 符合)。訊息指名包名與位置;askUser: false 與不認得的欄位給改法。純函式(byId 給了才判 askUser 該不該 unset)。 */
export function draftShapeProblems(raw, pkg, { byId = new Map(), schema = null } = {}) {
  const validate = draftSchemaValidator(schema)
  if (validate(raw)) return []
  const problems = []
  const label = (path) => {
    const m = /^\/(backlog|newItems|dsChanges)\/(\d+)(.*)$/.exec(path)
    if (!m) return path || '(最上層)'
    const id = raw[m[1]]?.[Number(m[2])]?.id
    return `${m[1]}[${m[2]}]${id ? `(${id})` : ''}${m[3].replace(/\//g, '.')}`
  }
  for (const e of validate.errors) {
    const where = `${pkg} ${label(e.instancePath)}`
    if (e.keyword === 'additionalProperties') {
      problems.push(`${where}:不認得的欄位「${e.params.additionalProperty}」—— 合回工具拒收;形狀只有 ${DRAFT_SCHEMA_PATH} 那一套(標題整句改用 title、接在後面用 titleAppend,帳本條目放 dsChanges,其餘不是共用檔的事寫進報告)`)
    } else if (e.keyword === 'const' && e.instancePath.endsWith('/askUser')) {
      const id = raw.backlog?.[Number(/\/backlog\/(\d+)\//.exec(e.instancePath)?.[1])]?.id
      const hasTrue = id && byId.get(id)?.askUser === true
      problems.push(`${where}:askUser 只收 true(要問 user 才寫)—— ${hasTrue ? `正本 ${id} 現在是 askUser: true,要拿掉寫 unset: ["askUser"]` : '不用問就改成「不寫這欄」'}`)
    } else if (e.keyword === 'pattern' && e.instancePath.endsWith('/id')) {
      problems.push(`${where}:id「${e.data}」不合 —— 改既有項寫在 backlog(BL-三位數),新項寫在 newItems、id 用佔號 BL-NEW-<數字>`)
    } else problems.push(`${where}:${e.message}${e.params?.allowedValues ? `(${e.params.allowedValues.join(' / ')})` : ''}`)
  }
  return [...new Set(problems)]
}

// ── 套用(全在記憶體;不碰檔案)──────────────────────────────────────────────
function replaceIds(value, map) {
  if (!map.size) return value
  const re = new RegExp(`(?<![\\w-])(${[...map.keys()].map((k) => k.replace(/[-]/g, '\\-')).join('|')})(?![\\w-])`, 'g')
  const walk = (v) => typeof v === 'string' ? v.replace(re, (m) => map.get(m))
    : Array.isArray(v) ? v.map(walk)
      : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)])) : v
  return walk(value)
}
function scanStrings(value, where, problems) {
  const walk = (v, path) => {
    if (typeof v === 'string') {
      if (/BL-NEW/.test(v)) problems.push(`${where}${path}:還有佔號 BL-NEW —— 這份草稿的 newItems 沒有對應(取號只換同一份草稿裡的佔號)`)
      if (PLACEHOLDER_RE.test(v)) problems.push(`${where}${path}:還有待填字樣「${PLACEHOLDER_RE.exec(v)[0]}」`)
    } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`))
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`)
  }
  walk(value, '')
}
const entryLabel = (entry) => entry?.id ?? (entry?.supersedes ? `supersedes ${entry.supersedes}` : entry?.paths?.[0] ?? (entry?.backlog ? `backlog ${entry.backlog.join(' ')}` : entry?.repository ?? (typeof entry?.none === 'string' ? 'none' : '(無 id)')))

/** 正式檢查同一套判定的全部問題(字串)。files = Map<path, () => text>。 */
function allProblems({ doc, ledger, ledgerText, coverage, backlogSchema, coverageSchema, files }) {
  const out = []
  out.push(...validateBacklog(doc, backlogSchema).map((p) => p.replace(/\/items\/(\d+)/, (m, i) => `${m}(${doc.items[Number(i)]?.id ?? '?'})`)))
  out.push(...ledgerShapeProblems(ledger).map((p) => `帳本形狀:${p}`))
  out.push(...ledgerBacklogProblems(doc, ledger))
  if (coverage) out.push(...goalCoverageProblems({ coverage, doc, files, schema: coverageSchema }))
  // 標 ③ 要有這一項自己的原話(BL-782 (2)):合回時全擋 —— 只報套用後才冒出的,所以草稿把舊項改成 ③ 卻沒原話、或新開沒原話的 ③ 都擋
  if (coverage) out.push(...ownQuoteProblems({ doc, coverage, all: true }))
  out.push(...quoteCoverageProblems(doc, files))
  if (ledgerText !== undefined) out.push(...lastReleaseLayoutProblems(ledgerText))
  return out
}

/**
 * 在記憶體裡把草稿套進正本 / 帳本 / 目標缺口表,並跑正式檢查同一套判定。不寫任何檔。
 * drafts = [{ pkg, raw }];itemsDoc / ledgerText / coverageText = 套用前的內容。
 * 回 { problems(非空 = 不准寫), logs, idLog, touched, doc, ledgerText, coverageText, summary, carriedOver }。
 */
// ── 暫緩(userHold)的加與解(BL-720 (a);M36 (a):標「user 說暫緩 / 說開始」必須引得出 user 原話)──────────────
// 草稿 backlog 那一項寫 userHoldAdd / userHoldRemove = { source: <該項 source 第幾則,從 0 起>, quote: "<user 原話逐字,那一則裡的一段>" };
// 那一則可以是同一份草稿 sourceAdd 才登記的(欄位都套完才處理)。加:那一項還沒有暫緩、狀態同時改成 blocked / dropped(backlog.schema.json:
// userHold 只准這兩種狀態);解:那一項有暫緩、引的不是暫緩那一句、那一則的日期不早於暫緩那天。紀錄 = 正本 userHold 本身(加)與
// 一條證據(加 / 解都寫,解的那條留下原暫緩那句)。引不出 / 引錯 / 指錯那一則 → 紅。重跑:加過的同一句、解過留下的那條證據 → 已套過。
export const USER_HOLD_QUOTE_MIN = 4
export function applyUserHold({ it, u, where, version, pkg, problems, logs }) {
  const pick = (op) => {
    const k = u[op]?.source
    const quote = String(u[op]?.quote ?? '')
    const src = Number.isInteger(k) ? it.source?.[k] : undefined
    if (!src) return { error: `${op} 指的 source[${k}] 不存在 —— 寫該項 source 第幾則(user 說那句的那一則;同一份草稿 sourceAdd 的也算)` }
    if (quote.replace(/\s/g, '').length < USER_HOLD_QUOTE_MIN) return { error: `${op} 沒引 user 原話(quote 至少 ${USER_HOLD_QUOTE_MIN} 字,逐字取 source[${k}] 裡的一段)` }
    if (!String(src.quote).includes(quote)) return { error: `${op} 引的「${quote.slice(0, 40)}」不在 source[${k}] 的原話裡(逐字;那一則是「${String(src.quote).slice(0, 40)}…」)` }
    return { k, quote, src }
  }
  if (u.userHoldAdd) {
    const p = pick('userHoldAdd')
    if (p.error) { problems.push(`${where}:${p.error}`); return }
    const hold = { date: p.src.date, quote: p.quote, ref: `${p.src.ref}(source[${p.k}])`, ...(p.src.goal !== undefined ? { goal: p.src.goal } : {}) }
    if (it.userHold && it.userHold.quote === p.quote && it.userHold.date === p.src.date) logs.push(`${where}:userHoldAdd 已套過`)
    else if (it.userHold) { problems.push(`${where}:userHoldAdd —— 這一項已經有暫緩(「${String(it.userHold.quote).slice(0, 40)}」);要換先 userHoldRemove 引 user 解除的原話`); return }
    else it.userHold = hold
    if (!['blocked', 'dropped'].includes(it.status)) problems.push(`${where}:userHoldAdd —— 狀態要同時改成 blocked(寫 blockedReason)或 dropped(暫緩只准這兩種狀態,backlog.schema.json)`)
    const line = `${version} 合回點 ${pkg} 草稿加上暫緩(userHold):依 source[${p.k}] user 原話「${p.quote}」`
    it.evidence ??= []
    if (!it.evidence.includes(line)) it.evidence.push(line)
    logs.push(`${where}:加上暫緩,依 source[${p.k}]「${p.quote}」`)
  }
  if (u.userHoldRemove) {
    const p = pick('userHoldRemove')
    if (p.error) { problems.push(`${where}:${p.error}`); return }
    const lead = `${version} 合回點 ${pkg} 草稿解除暫緩(userHold):依 source[${p.k}] user 原話「${p.quote}」`
    if (!it.userHold) {
      if ((it.evidence ?? []).some((e) => e.startsWith(lead))) { logs.push(`${where}:userHoldRemove 已套過`); return }
      problems.push(`${where}:userHoldRemove —— 這一項沒有暫緩`); return
    }
    if (p.quote === it.userHold.quote || String(it.userHold.quote).includes(p.quote)) { problems.push(`${where}:userHoldRemove 引的是暫緩那一句「${p.quote.slice(0, 40)}」—— 要引 user 說開始 / 解除的那一句`); return }
    if (String(p.src.date) < String(it.userHold.date)) { problems.push(`${where}:userHoldRemove 引的 source[${p.k}](${p.src.date})早於暫緩那天(${it.userHold.date})—— 解除要引暫緩之後 user 說的話`); return }
    it.evidence ??= []
    it.evidence.push(`${lead};原暫緩 ${it.userHold.date}「${it.userHold.quote}」`)
    delete it.userHold
    logs.push(`${where}:解除暫緩,依 source[${p.k}]「${p.quote}」`)
  }
}

// ── 非任務標記(nonTaskPrompts)── 追問根因那一則要寫落實處(BL-753 ④)、改登記成某一項的 source(BL-753 ③)──────────
// ④ 草稿新加的標記,原話追問根因(NON_TASK_ROOT_CAUSE_RE)→ 要寫 landing: "<檔>:<行>"(根因落在 repo 的哪一處:規則、閘、記憶檔),
//    指不到 → 紅、不准標非任務(錨例:2026-12-15 ad1ba21e 16:06 / 16:12 / 16:31 三則問「root cause」,被標非任務、沒落到任何常設規則
//    → 12-19 重犯,BL-753)。只看草稿新加的;正本既有的標記沒有這一欄 = 量不到,不追溯。
//    認兩種寫法:直接說 root cause / 根因;或「為何 / 為什麼」後面接做得不好的事(那麼久、還是、又、每次、要我講、會這樣、沒按 / 沒照)(BL-772)。
//    量過正本 2026-12-22 的 227 則標記:第一種 7 則;問「為何 / 幹嘛 / 原因」但不含第一種的 15 則,第二種對到其中 8 則,全部是追問進度、漏做或一再犯的原因;
//    另外 7 則是問東西怎麼用、題目什麼意思,不該要求寫落實處,也都沒對到。換別的說法仍抓不到,標之前自己再想一次。
export const NON_TASK_ROOT_CAUSE_RE = /root ?cause|根因|為(?:何|什麼|甚麼)[^,。?？!！\n]{0,24}(?:[那這]麼久|還是|又|每次|要我(?:講|說|提醒)|會這樣|沒有?(?:按|照))/i
const LANDING_RE = /^([\w./@-]+\.[\w]+):(\d+)$/
export function nonTaskLandingProblem(mark, files) {
  if (!NON_TASK_ROOT_CAUSE_RE.test(String(mark?.quote ?? ''))) return null
  const m = LANDING_RE.exec(String(mark?.landing ?? '').trim())
  if (!m) return '原話在追問根因,要寫 landing: "<檔>:<行>"(根因落實在哪一處);寫不出就不是非任務 —— 改登記成那一項的 source(BL-753 ④)'
  const bad = fileLineProblem(m[1], m[2], files)
  return bad ? `landing 指不到:${bad}` : null
}
// ③ 草稿 nonTaskPromptsMove: [{ session, quote, to: "BL-###" | "BL-NEW-<n>" }]:to 那一項(套完草稿之後)要有同一句的 source(quote 全等、
//    ref 寫那個 session),標記才移掉;移掉之後正本每一處 nonTaskPrompts[N] 跟著改號(被移走的那則改指 <to> source[n])。
//    標記已不在 = 已套過。只改號、不改確認的判定(那一項自己的 found-by 照舊)。
const NON_TASK_REF_RE = /nonTaskPrompts\[(\d+)\]/g
const HAS_NON_TASK_REF = /nonTaskPrompts\[\d+\]/
export function moveNonTaskPrompts({ drafts, doc, byId, problems, logs, markTouch = () => {} }) {
  const moved = new Map() // 舊號 → 改指的字
  const movers = new Set()
  for (const d of drafts) for (const [i, mv] of (d.raw.nonTaskPromptsMove ?? []).entries()) {
    const where = `${d.pkg} nonTaskPromptsMove[${i}]`
    const to = d.idMap?.get(mv.to) ?? mv.to
    const target = byId.get(to)
    if (!target) { problems.push(`${where}:${mv.to} 正本沒有`); continue }
    const srcIndex = (target.source ?? []).findIndex((x) => x.quote === mv.quote && String(x.ref ?? '').includes(mv.session))
    if (srcIndex < 0) { problems.push(`${where}:${to} 的 source 沒有同一句(quote 逐字全等、ref 寫 session ${mv.session})—— 先在 ${to} sourceAdd 登記,再移標記`); continue }
    const index = (doc.nonTaskPrompts ?? []).findIndex((x) => x.session === mv.session && x.quote === mv.quote)
    if (index < 0) { logs.push(`${where}:標記已不在(已套過)→ ${to} source[${srcIndex}]`); continue }
    moved.set(index, `${to} source[${srcIndex}]`)
    markTouch(to, d.pkg)
    movers.add(d.pkg)
    logs.push(`${where}:nonTaskPrompts[${index}] 移到 ${to} source[${srcIndex}]`)
  }
  if (!moved.size) return
  const gone = [...moved.keys()].sort((a, b) => a - b)
  const renumber = (text) => String(text).replace(NON_TASK_REF_RE, (all, n) => {
    const k = Number(n)
    if (moved.has(k)) return moved.get(k)
    const shift = gone.filter((g) => g < k).length
    return shift ? `nonTaskPrompts[${k - shift}]` : all
  })
  let changed = 0
  for (const it of doc.items) {
    if (!(it.evidence ?? []).some((e) => typeof e === 'string' && HAS_NON_TASK_REF.test(e))) continue
    const next = it.evidence.map((e) => (typeof e === 'string' ? renumber(e) : e))
    if (next.some((e, j) => e !== it.evidence[j])) { it.evidence = next; changed++; for (const pkg of movers) markTouch(it.id, pkg) }
  }
  doc.nonTaskPrompts = doc.nonTaskPrompts.filter((_, j) => !moved.has(j)).map((x) => (typeof x.reason === 'string' && HAS_NON_TASK_REF.test(x.reason) ? { ...x, reason: renumber(x.reason) } : x))
  logs.push(`非任務標記移走 ${moved.size} 則;正本指名 nonTaskPrompts[N] 的證據改號 ${changed} 項`)
}

// ── 途中新開的項預設只記錄(BL-782 (3);rules/work-process.md「派工單」;governance/backlog/README.md 第 4 條)──────────────────
// 起因:每包規格核對 / 實作途中都開新項,而且預設排這一版(0.1.0-beta.168 光 lg2 與 mp-bl751 兩處就開 7 項),派工前沒人照 AGENTS.md
// 「分診與預算」重篩 —— user:「然後又跟我說做很久都是有理由的」。
// 判法(判交付物 = 草稿新開的項;純函式):未結、engineering / consumer-report、預定版本 = 這一版 → orderReason 要有分診依據「<閘>:<依據>」,
//   閘 = 這一項的 valueGate(① 看得到的錯 / ② CI 紅或弄壞既有 / ③ user 明確要求),依據至少 4 個字;recordOnly 沒有開工條件,不該排這一版。
//   ③ 的原話另由 backlog.mjs ownQuoteProblems 擋(allProblems 同一套)。沒寫 → 紅,訊息教預設:改 recordOnly、排下一版。
//   user 類(協調者登記 user 訊息開的項)不判 —— 那是 user 交代的;已結的(同一包開了就做完)不判。
// 抓不到(照實寫):依據寫得對不對(① 真的看得到嗎、② 那一輪 CI 真的紅嗎)由規格核對逐項看;正本既有項改排這一版不經這一道。
export const TRIAGE_BASIS_RE = /([①②③])\s*[:\uFF1A]\s*(\S.{3,})/gu
export function newItemTriageProblem(item, version) {
  const current = versionNumber(version)
  if (current === null || !OPEN.has(item?.status) || !['engineering', 'consumer-report'].includes(item?.kind)) return null
  if (scheduledVersion(item) !== current) return null
  const gates = [...String(item.orderReason ?? '').matchAll(TRIAGE_BASIS_RE)].map((m) => m[1])
  if (['①', '②', '③'].includes(item.valueGate) && gates.includes(item.valueGate)) return null
  const why = item.valueGate === 'recordOnly' ? '價值閘是 recordOnly(只記錄),沒有開工條件' : `沒寫分診依據「${item.valueGate ?? '<閘>'}:<依據>」`
  return `新開的項排這一版 ${version},${why} —— 規格核對 / 實作途中新開的項預設只記錄:改 valueGate recordOnly、排 0.1.0-beta.${current + 1};真的是 ① user 或產品看得到的錯 / ② CI 紅或弄壞已做好的 / ③ user 針對這一項的原話(登記進 source),在 orderReason 寫「<閘>:<依據>」(BL-782 (3);AGENTS.md「分診與預算」)`
}

export function applyDrafts({ version, drafts: allDrafts, itemsDoc, ledgerText, coverageText, backlogSchema, coverageSchema, draftSchema = null, files, verifiedAt, ledgerIdSeen = () => false }) {
  const problems = []
  const logs = []
  let drafts = allDrafts.map((d) => ({ ...d }))
  const doc = structuredClone(itemsDoc)
  const byId = new Map(doc.items.map((it) => [it.id, it]))
  const ledger0 = JSON.parse(ledgerText)
  const coverage0 = coverageText ? JSON.parse(coverageText) : null
  // 落地錨點也會錨在三份共用檔自己裡面。套用前的判定讀傳進來的那三份、不讀磁碟(同下面 filesAfter 讀套用後那三份):正式流程兩者是同一份;傳進的與磁碟不同時,
  // 讀磁碟會把套用後才有的問題當成套用前就有而不報(0.1.0-beta.168 合回點 e203c5f51 拿掉 reviewerModel 後,selftest「錨在拿掉的那一欄 → 紅」實得綠)
  const sharedFiles = (backlogDoc, ledgerNow, coverageNow) => files && [[ITEMS_PATH, `${JSON.stringify(backlogDoc, null, 2)}\n`], [LEDGER_PATH, ledgerNow], [GOAL_COVERAGE_PATH, coverageNow]].reduce((map, [path, text]) => (text == null ? map : withFileText(map, path, text)), files)
  const filesBefore = sharedFiles(itemsDoc, ledgerText, coverageText)
  const before = new Set(allProblems({ doc: itemsDoc, ledger: ledger0, coverage: coverage0, backlogSchema, coverageSchema, files: filesBefore }))

  // 形狀(全部草稿一次列完);形狀錯的那幾份不套,其餘照套,讓一次就看到全部問題(有任何問題都不寫檔)
  const shapeBad = new Set()
  for (const d of drafts) {
    const p = draftShapeProblems(d.raw, d.pkg, { byId, schema: draftSchema })
    if (p.length) { problems.push(...p); shapeBad.add(d) }
  }
  if (shapeBad.size) logs.push(`形狀不合、這次沒有試套:${[...shapeBad].map((d) => d.pkg).join('、')}(改好再跑一次)`)
  drafts = drafts.filter((d) => !shapeBad.has(d))

  // 取號
  let next = Math.max(...doc.items.map((it) => num(it.id)).filter(Number.isFinite)) + 1
  const idLog = []
  for (const d of drafts) {
    d.idMap = new Map()
    const seen = new Set()
    for (const n of d.raw.newItems ?? []) {
      if (seen.has(n.id)) { problems.push(`${d.pkg} newItems:佔號 ${n.id} 重複`); continue }
      seen.add(n.id)
      if (n.familyOf !== undefined) continue // 同族:不取號,下面併進那一項(別包佔號要等全部草稿取完號)
      const already = doc.items.find((it) => it.rootCause === n.rootCause && it.title === replaceIds(n.title, d.idMap))
      if (already) { d.idMap.set(n.id, already.id); idLog.push(`${d.pkg} ${n.id} → ${already.id}(正本已有同 rootCause 同標題,沿用)`); continue }
      const id = `BL-${String(next++).padStart(3, '0')}`
      d.idMap.set(n.id, id)
      idLog.push(`${d.pkg} ${n.id} → ${id}`)
    }
  }

  // 同族(familyOf):佔號對到要併進的那一項(正本的 BL-###,或別包草稿佔號取到的號)
  for (const d of drafts) for (const n of d.raw.newItems ?? []) {
    if (n.familyOf === undefined) continue
    const draftRef = FAMILY_DRAFT_RE.exec(String(n.familyOf))
    const target = draftRef ? drafts.find((x) => x.pkg === draftRef[1])?.idMap.get(draftRef[2]) : n.familyOf
    if (!target || (!draftRef && !(byId.has(target) && OPEN.has(byId.get(target).status)))) { problems.push(`${d.pkg} newItems ${n.id}:familyOf ${n.familyOf} 對不到未結項(別包佔號要在同一份 manifest、寫 <包名>:BL-NEW-<n>)`); continue }
    d.idMap.set(n.id, target)
    idLog.push(`${d.pkg} ${n.id} → 併進 ${target}(familyOf;不另開)`)
  }

  // 套正本
  const snapshot = new Map(doc.items.map((it) => [it.id, JSON.stringify(it)]))
  const familyMerges = []
  const touched = new Set()
  const touchedBy = new Map()
  const markTouch = (id, pkg) => { if (!touchedBy.has(id)) touchedBy.set(id, new Set()); touchedBy.get(id).add(pkg) }
  const ledgerAdds = []
  const newQuotes = []
  const coverageTouched = []
  for (const d of drafts) {
    const thisVersion = (x) => (x?.doneRef === THIS_VERSION_TOKEN ? { ...x, doneRef: version } : x)
    const updates = replaceIds(d.raw.backlog ?? [], d.idMap).map(thisVersion)
    const familyIds = new Set((d.raw.newItems ?? []).filter((n) => n.familyOf !== undefined).map((n) => n.id))
    ;(d.raw.newItems ?? []).forEach((n) => { if (familyIds.has(n.id) && d.idMap.has(n.id)) familyMerges.push({ d, placeholder: n.id, item: { ...replaceIds({ ...n, familyOf: undefined }, d.idMap), familyOf: n.familyOf } }) }) // familyOf 上面已解析;別包佔號「<包名>:BL-NEW-<n>」不能拿本包的號去換
    const newItems = replaceIds((d.raw.newItems ?? []).filter((n) => !familyIds.has(n.id)), d.idMap).map(thisVersion)
    const entries = replaceIds(d.raw.dsChanges ?? [], d.idMap)
    for (const u of updates) {
      const where = `${d.pkg} backlog ${u.id}`
      scanStrings(u, where, problems)
      const it = byId.get(u.id)
      if (!it) { problems.push(`${where}:正本沒有 ${u.id} —— 新項寫在 newItems(id 用佔號 BL-NEW-<數字>)`); continue }
      markTouch(u.id, d.pkg)
      for (const [k, v] of Object.entries(u)) {
        if (k === 'id') continue
        // 覆蓋表整張取代:跟正本那一張比,內容有變或新加的列 = 這次動到的列(列沒有日期;BL-314 規格核對 M2)
        if (k === 'quoteCoverage') { const old = it.quoteCoverage ?? []; coverageTouched.push({ it, where, rows: v.map((row, index) => (old.some((o) => isDeepStrictEqual(o, row)) ? -1 : index)).filter((index) => index >= 0) }) }
        if (k === 'userHoldAdd' || k === 'userHoldRemove') continue // 欄位都套完才處理(applyUserHold)
        if (SETTABLE.includes(k)) it[k] = v
        else if (k === 'titleAppend') { if (!it.title.includes(v)) it.title += v }
        else if (k === 'unset') for (const f of v) delete it[f]
        else if (k === 'evidenceAdd') { it.evidence ??= []; for (const e of v) if (!it.evidence.includes(e)) it.evidence.push(e) }
        else if (k === 'sourceAdd') {
          it.source ??= []
          for (const s of v) {
            if (it.source.some((x) => isDeepStrictEqual(x, s))) continue
            const judge = goalJudgementProblem(s)
            if (judge) problems.push(`${where} sourceAdd「${String(s.quote).slice(0, 30)}…」:${judge}`)
            it.source.push(s)
            newQuotes.push({ pkg: d.pkg, label: `${d.pkg} ${u.id} source[${it.source.length - 1}]`, quote: s.quote, ref: s.ref })
          }
        }
        else if (k === 'sourceGoal') {
          // 已登記的原話補判是不是長期目標(manifest.sessions 逐則比對時,對到的登記都沒判 → 紅;見 sessionPromptProblems)
          for (const { source, goal } of v) {
            const target = source === 'userHold' ? it.userHold : it.source?.[source]
            if (!target) { problems.push(`${where}:sourceGoal 指的 ${source === 'userHold' ? 'userHold' : `source[${source}]`} 不存在`); continue }
            if (source === 'userHold') it.userHold = { ...it.userHold, goal }
            else it.source[source] = { ...it.source[source], goal }
          }
        }
        else if (k === 'evidenceReplace' || k === 'sourceRefReplace' || k === 'coverageReasonReplace') {
          const isEvidence = k === 'evidenceReplace'
          // 覆蓋表只改某一列(含分段)的理由:整張取代(quoteCoverage)會蓋掉同一輪別包改的其他列
          const reasonRows = k === 'coverageReasonReplace' ? (it.quoteCoverage ?? []).flatMap((row) => [row, ...(row.parts ?? [])]) : null
          for (const { from, to } of v) {
            if (to.includes(from)) { problems.push(`${where}:${k} 的 to 包含 from(重跑會一直疊)`); continue }
            const texts = reasonRows ? reasonRows.map((row) => row.reason ?? '') : isEvidence ? (it.evidence ?? []) : (it.source ?? []).map((s) => s.ref ?? '')
            if (!texts.some((t) => t.includes(from))) {
              if (texts.some((t) => t.includes(to))) { logs.push(`${where}:${k}「${from.slice(0, 30)}…」已套過`); continue }
              problems.push(`${where}:${k} 的 from「${from.slice(0, 60)}」在${reasonRows ? '覆蓋表理由' : isEvidence ? '證據' : ' source[].ref '}裡找不到 —— 先讀正本再寫草稿`)
              continue
            }
            if (reasonRows) {
              const before = structuredClone(it.quoteCoverage)
              for (const row of reasonRows) if (row.reason?.includes(from)) row.reason = row.reason.split(from).join(to)
              coverageTouched.push({ it, where, rows: it.quoteCoverage.map((row, index) => (isDeepStrictEqual(row, before[index]) ? -1 : index)).filter((index) => index >= 0) })
            }
            else if (isEvidence) it.evidence = it.evidence.map((e) => e.split(from).join(to))
            else it.source = it.source.map((s) => (s.ref?.includes(from) ? { ...s, ref: s.ref.split(from).join(to) } : s))
          }
        }
      }
      if (u.userHoldAdd || u.userHoldRemove) applyUserHold({ it, u, where, version, pkg: d.pkg, problems, logs })
      if (it.status === 'done' && !it.doneRef) problems.push(`${where}:status done 卻沒有 doneRef(寫這一版的版號 ${version})`)
      if (it.status !== 'done') delete it.doneRef
    }
    for (const n of newItems) {
      const where = `${d.pkg} newItems ${n.id}`
      scanStrings({ ...n, verifiedAt: undefined }, where, problems)
      if (byId.has(n.id)) {
        // 已套過(沿用號)或撞號
        if (JSON.stringify(byId.get(n.id).rootCause) !== JSON.stringify(n.rootCause)) problems.push(`${where}:${n.id} 已存在而且不是同一項`)
        continue
      }
      const { verifiedAt: _ignored, notFamily, ...item } = n
      if (notFamily) logs.push(`${where} 不是同族(只留合回紀錄、不寫進正本):${notFamily}`)
      for (const [i, s] of (item.source ?? []).entries()) { const judge = goalJudgementProblem(s); if (judge) problems.push(`${where} source[${i}]:${judge}`) }
      if (item.userHold) { const judge = goalJudgementProblem(item.userHold); if (judge) problems.push(`${where} userHold:${judge}`) }
      doc.items.push(item); byId.set(item.id, item); markTouch(item.id, d.pkg)
      const triage = newItemTriageProblem(item, version)
      if (triage) problems.push(`${where}(${item.id}):${triage}`)
      ;(item.source ?? []).forEach((s, i) => newQuotes.push({ pkg: d.pkg, label: `${d.pkg} newItems ${item.id} source[${i}]`, quote: s.quote, ref: s.ref }))
      if (item.quoteCoverage) coverageTouched.push({ it: item, where, rows: item.quoteCoverage.map((_, index) => index) })
      if (item.userHold) newQuotes.push({ pkg: d.pkg, label: `${d.pkg} newItems ${item.id} userHold`, quote: item.userHold.quote, ref: item.userHold.ref })
    }
    entries.forEach((x, i) => {
      scanStrings(x, `${d.pkg} dsChanges[${i}]`, problems)
      ledgerAdds.push({ pkg: d.pkg, index: i, section: x.section, entry: x.entry })
    })
    // 協調者判定不是任務的 user 訊息(BL-314 第 3 列;runApply 的未登記清單用);同 session 同原句不重加。
    // reason 跟其他欄位一樣換佔號(原話 quote 逐字不動);沒換的話正本留下「缺口記在 BL-NEW-1」(0.1.0-beta.168 包 placeholder 查出 BL-585 那兩筆)
    for (const [i, raw] of (d.raw.nonTaskPrompts ?? []).entries()) {
      const mark = typeof raw?.reason === 'string' ? { ...raw, reason: replaceIds(raw.reason, d.idMap) } : raw
      const judge = goalJudgementProblem(mark)
      if (judge) problems.push(`${d.pkg} nonTaskPrompts[${i}]「${String(mark.quote).slice(0, 30)}…」:${judge}`)
      doc.nonTaskPrompts ??= []
      // 正本已有同 session 同原句(早一輪合回的)= 不是這次新加的:不重加,④ 也不追溯(0.1.0-beta.168 規格核對必修 6:tblb r4 的 [5] = 正本 [185])
      if (doc.nonTaskPrompts.some((x) => x.session === mark.session && x.quote === mark.quote)) continue
      const landing = nonTaskLandingProblem(mark, files)
      if (landing) problems.push(`${d.pkg} nonTaskPrompts[${i}]「${String(mark.quote).slice(0, 30)}…」:${landing}`)
      const cut = cutQuoteProblem(mark.quote, mark.reason)
      if (cut) problems.push(`${d.pkg} nonTaskPrompts[${i}]「${String(mark.quote).slice(0, 30)}…」:${cut}`)
      doc.nonTaskPrompts.push(mark)
    }
  }
  // 非任務標記改登記成某一項的 source(BL-753 ③):先在那一項 sourceAdd 同一句,再移掉標記;其後標記的號碼跟著改,
  // 正本裡指名它們的 nonTaskPrompts[N](unnamedFollowupMarks 的確認)一起改號,指名被移走那則的改成 <項> source[n]。
  moveNonTaskPrompts({ drafts, doc, byId, problems, logs, markTouch })
  // 同族併進那一項:標題、建議、證據轉成那一項的證據,原話併進它的 source(不另開;holistic S3)
  for (const { d, placeholder, item } of familyMerges) {
    const where = `${d.pkg} newItems ${placeholder}(familyOf ${item.familyOf})`
    scanStrings({ ...item, verifiedAt: undefined, familyOf: undefined }, where, problems)
    const target = byId.get(item.id)
    if (!target) { problems.push(`${where}:併進的 ${item.id} 不在正本(取號失敗)`); continue }
    target.evidence ??= []
    for (const line of [`同族併入(${d.pkg} 原佔號 ${placeholder}):${item.title}`, ...(item.suggestion ? [`同族建議(${d.pkg}):${item.suggestion}`] : []), ...(item.evidence ?? [])]) if (!target.evidence.includes(line)) target.evidence.push(line)
    for (const s of item.source ?? []) {
      if ((target.source ?? []).some((x) => isDeepStrictEqual(x, s))) continue
      const judge = goalJudgementProblem(s)
      if (judge) problems.push(`${where} source:${judge}`)
      target.source ??= []
      target.source.push(s)
      newQuotes.push({ pkg: d.pkg, label: `${where} → ${target.id} source[${target.source.length - 1}]`, quote: s.quote, ref: s.ref })
    }
    markTouch(target.id, d.pkg)
  }
  // 「看過」帶的使用者原話(BL-862)跟待辦的原話走同一套對話紀錄比對
  for (const d of drafts) (d.raw.derivedShown ?? []).forEach((row, i) => { if (row.quote) newQuotes.push({ pkg: d.pkg, label: `${d.pkg} derivedShown[${i}]`, quote: row.quote, ref: row.ref }) })
  // 新登記的原話被切斷(G-28):要在同族併入之後判(併進來的原話也在 newQuotes);標非任務的在上面判過正本沒有同一句才進來
  for (const q of newQuotes) { const cut = cutQuoteProblem(q.quote, q.ref); if (cut) problems.push(`${q.label}:${cut}`) }
  // 這次動到的覆蓋表列,理由要逐字引一段對應的原話(BL-314 規格核對 M2;正本那一半只管 2026-12-15 之後登記的原話,見 backlog.mjs coverageReasonProblems)
  for (const { it, where, rows } of coverageTouched) for (const p of coverageReasonProblems(it, rows, where)) problems.push(p)
  for (const [id] of touchedBy) {
    const it = byId.get(id)
    if (Array.isArray(it.evidence)) {
      const deduped = [...new Set(it.evidence)]
      if (deduped.length !== it.evidence.length) { logs.push(`${id}:證據去重 ${it.evidence.length} → ${deduped.length}`); it.evidence = deduped }
    }
    if (snapshot.get(id) !== JSON.stringify(it)) touched.add(id)
  }
  for (const id of touched) {
    const it = byId.get(id)
    if (OPEN.has(it.status) && it.verifiedAt !== verifiedAt) { logs.push(`${id}:verifiedAt ${it.verifiedAt ?? '(無)'} → ${verifiedAt}`); it.verifiedAt = verifiedAt }
  }

  // 帳本:逐條先判(指名哪一包哪一條),再合進最後一節
  const shortVersion = version
  for (const a of ledgerAdds) {
    const where = `${a.pkg} dsChanges[${a.index}](${a.section} ${entryLabel(a.entry)})`
    const notDone = (a.entry.backlog ?? []).filter((id) => byId.get(id)?.status !== 'done')
    for (const id of notDone) {
      const status = byId.get(id)?.status ?? '不存在'
      const onlyReason = a.section === 'noVisibleChange' && a.entry.paths === undefined && a.entry.exports === undefined && (a.entry.backlog ?? []).every((x) => notDone.includes(x))
      problems.push(`${where}:backlog 寫了 ${id},套用後正本是 ${status} —— 帳本的 backlog 只寫做完的編號(props-naming.md「解掉的待辦編號」)` +
        (onlyReason ? ';拿掉後這條只剩 reason,會被 public-surface / release-notes-coverage 擋(要寫 paths、exports 或 backlog)→ 改寫涵蓋的 paths / exports,或等做完那一版再登' : ''))
    }
    if (a.section !== 'errata') {
      const mini = { releases: { [shortVersion]: { changes: [], [a.section]: [a.entry] } } }
      for (const p of ledgerShapeProblems(mini)) problems.push(`${where}:${p.replace(/^releases\["[^"]+"\]\.\w+\[0\](?:\([^)]*\))?:?/, '')}`)
    }
  }
  const versions = Object.keys(ledger0.releases)
  const exists = Object.hasOwn(ledger0.releases, version)
  if (exists && versions.at(-1) !== version) { problems.push(`帳本 releases["${version}"] 不是最後一節 —— 合回工具只改最後一節`); return { problems, logs, idLog } }
  const section = exists ? structuredClone(ledger0.releases[version]) : {}
  for (const k of Object.keys(section)) if (!SECTIONS.includes(k)) problems.push(`帳本 releases["${version}"] 有不認得的段 ${k}`)
  const origin = new Map()
  for (const a of ledgerAdds) {
    const list = (section[a.section] ??= [])
    if (list.some((x) => isDeepStrictEqual(x, a.entry))) { logs.push(`${a.pkg} ${a.section} ${entryLabel(a.entry)}:帳本已有,略過`); continue }
    const key = a.entry.id ?? (a.section === 'errata' ? `supersedes:${a.entry.supersedes}` : null)
    const at = key ? list.findIndex((x) => (x.id ?? (a.section === 'errata' ? `supersedes:${x.supersedes}` : null)) === key) : -1
    if (at >= 0) { list[at] = a.entry; logs.push(`${a.pkg} ${a.section} ${key}:內容不同,以草稿取代`) } else list.push(a.entry)
    origin.set(a.entry, a.pkg)
  }
  // 拿掉(BL-590):在加完之後判,才看得到同一次合回別份草稿正要加的同一條
  for (const d of drafts) for (const [index, r] of (d.raw.dsChangesRemove ?? []).entries()) {
    // noVisibleChange 沒有 id:用那一條的 reason 逐字認(was;BL-797)。要改寫 = 拿掉舊的一條、同一份草稿 dsChanges 加新的一條
    const key = r.was ?? r.id
    const isIt = (x) => (r.was !== undefined ? x?.reason === r.was && (r.backlog === undefined || isDeepStrictEqual(x?.backlog, r.backlog)) : x?.id === r.id)
    const where = `${d.pkg} dsChangesRemove[${index}](${r.section} ${key.length > 40 ? `「${key.slice(0, 40)}…」` : key})`
    scanStrings(r, where, problems)
    const published = versions.filter((v) => v !== version).find((v) => (ledger0.releases[v]?.[r.section] ?? []).some(isIt))
    if (published) { problems.push(`${where}:這一條在已發布的 releases["${published}"] —— 只准拿掉最後一節(${version},還沒發布)的條目;已發布的改寫 errata 更正`); continue }
    const adding = ledgerAdds.find((a) => a.section === r.section && isIt(a.entry))
    if (adding) { problems.push(`${where}:同一次合回 ${adding.pkg} dsChanges[${adding.index}] 正要加這一條 —— 加與拿掉二選一`); continue }
    const list = section[r.section] ?? []
    const at = list.findIndex(isIt)
    if (at >= 0 && list.findLastIndex(isIt) !== at) { problems.push(`${where}:最後一節有兩條以上的 reason 一字不差,分不出要拿掉哪一條(再寫那一條的 backlog 一起認)`); continue }
    if (at >= 0) { list.splice(at, 1); logs.push(`${where}:拿掉(${r.reason})`); continue }
    if (ledgerIdSeen(key, r.backlog)) logs.push(`${where}:最後一節已經沒有這一條、帳本歷史出現過 —— 已拿掉,略過`)
    else problems.push(`${where}:最後一節 releases["${version}"].${r.section} 沒有這一條,帳本歷史也從沒出現過 —— ${r.was === undefined ? 'id 或 section 打錯' : r.backlog === undefined ? 'was 要是那一條的 reason 逐字' : `backlog 要是那一條的編號逐字(同一句現有:${list.filter((x) => x?.reason === r.was).map((x) => (x.backlog ?? []).join('、') || '沒有編號').join(' / ') || '沒有'})`}`)
  }
  for (const s of ['changes', 'added', 'updated', 'noVisibleChange']) section[s] ??= []
  const ordered = Object.fromEntries(SECTIONS.filter((s) => section[s] && (s !== 'errata' || section[s].length)).map((s) => [s, section[s]]))
  let newLedgerText
  try { newLedgerText = replaceLastRelease(ledgerText, version, ordered) } catch (error) { problems.push(`帳本:${error.message}`); return { problems, logs, idLog } }
  const ledger = JSON.parse(newLedgerText)

  // 目標缺口表的佔號
  let newCoverageText = coverageText
  if (coverageText) {
    const used = [...new Set(coverageText.match(/BL-NEW-\d+/g) ?? [])]
    const map = new Map()
    for (const ph of used) {
      const owners = drafts.filter((d) => d.idMap?.has(ph))
      if (owners.length > 1) problems.push(`${GOAL_COVERAGE_PATH}:佔號 ${ph} 在 ${owners.map((d) => d.pkg).join('、')} 都有 —— 分不出缺口指的是哪一項;草稿的佔號改成不重複`)
      else if (owners.length === 1) map.set(ph, owners[0].idMap.get(ph))
    }
    if (map.size) {
      const re = new RegExp(`(?<![\\w-])(${[...map.keys()].map((k) => k.replace(/-/g, '\\-')).join('|')})(?![\\w-])`, 'g')
      newCoverageText = coverageText.replace(re, (m) => map.get(m))
      if (!isDeepStrictEqual(JSON.parse(newCoverageText), replaceIds(coverage0, map))) problems.push(`${GOAL_COVERAGE_PATH}:換佔號後解析結果跟預期不同`)
      for (const [ph, id] of map) logs.push(`${GOAL_COVERAGE_PATH}:${ph} → ${id}`)
    }
  }
  // 目標缺口表手段的引用換成錨點(meansRefReplace;cites 的 anchorFromLine 一次性遷移):只換 means[].ref 恰好等於 from 的,
  // to 要是同一個檔、帶「逐字句」;驗得過與否由套用後的 goalCoverageProblems 判(新冒出來的問題擋)
  if (newCoverageText) for (const d of drafts) for (const [i, swap] of (d.raw.meansRefReplace ?? []).entries()) {
    const where = `${d.pkg} meansRefReplace[${i}]`
    const table = JSON.parse(newCoverageText)
    const hits = table.blocks.flatMap((block) => block.components ?? []).flatMap((component) => component.means ?? []).filter((mean) => mean.ref === swap.from)
    if (!hits.length) { if (table.blocks.some((block) => (block.components ?? []).some((component) => (component.means ?? []).some((mean) => mean.ref === swap.to)))) logs.push(`${where}:已套過`); else problems.push(`${where}:from「${swap.from}」不是任何手段的 ref —— 先讀正本再寫草稿`); continue }
    // 判讀走 anchored-ref 的 parseAnchoredRef(同一支定位法;句子裡可以有巢狀「」,路徑逐字相等、不是前綴)
    const fromRef = parseAnchoredRef(swap.from), toRef = parseAnchoredRef(swap.to)
    if (!fromRef || !toRef || toRef.path !== fromRef.path || !toRef.quote?.trim()) { problems.push(`${where}:to 要是同一個檔加「逐字句」(檔[:行] 「…」)`); continue }
    for (const mean of hits) mean.ref = swap.to
    newCoverageText = newCoverageText.split(`"ref":${JSON.stringify(swap.from)}`).join(`"ref":${JSON.stringify(swap.to)}`).split(`"ref": ${JSON.stringify(swap.from)}`).join(`"ref": ${JSON.stringify(swap.to)}`)
    if (!isDeepStrictEqual(JSON.parse(newCoverageText), table)) problems.push(`${where}:就地換字後解析結果跟預期不同(排版不是一列一個手段?)`)
  }
  // 缺口表裡過時的說明換句(coverageTextReplace;BL-518):只准動一個缺口的 plain、或一個組成的手段說明(means[].what),
  // from 在那一處恰好出現一次;引文、出處、判定都不准經這裡改
  if (newCoverageText) for (const d of drafts) for (const [i, swap] of (d.raw.coverageTextReplace ?? []).entries()) {
    const where = `${d.pkg} coverageTextReplace[${i}](${swap?.in})`
    const table = JSON.parse(newCoverageText)
    const gap = (table.gaps ?? []).find((row) => row.id === swap?.in)
    const means = gap ? [] : table.blocks.flatMap((block) => block.components ?? []).filter((component) => component.id === swap?.in).flatMap((component) => component.means ?? [])
    if (!gap && !means.length) { problems.push(`${where}:正本沒有這個缺口 id 或組成 id`); continue }
    const slots = gap ? [[gap, 'plain']] : means.map((mean) => [mean, 'what'])
    const hits = slots.filter(([row, field]) => String(row[field] ?? '').split(swap.from).length === 2)
    if (hits.length !== 1) {
      if (!hits.length && slots.some(([row, field]) => String(row[field] ?? '').includes(replaceIds(swap.to, d.idMap ?? new Map())))) logs.push(`${where}:已套過`)
      else problems.push(`${where}:from「${swap.from.slice(0, 40)}」在這一處不是恰好出現一次 —— 先讀正本再寫草稿`)
      continue
    }
    // 換成的字裡有佔號(新開的項還沒取號)→ 換成取到的號;不是這份草稿取到號的 → 紅。少了這一步,正本的說明會留著「BL-NEW-1」,
    // 下一次合回的草稿再用同一個佔號時會被換成別的項(0.1.0-beta.170 第三個合回點留了兩處)
    const foreign = [...new Set(swap.to.match(/BL-NEW-\d+/g) ?? [])].filter((id) => !d.idMap?.has(id))
    if (foreign.length) { problems.push(`${where}:佔號 ${foreign.join('、')} 不是這份草稿取到號的 newItems —— 寫正式編號`); continue }
    const [[row, field]] = hits
    const old = row[field]
    row[field] = old.replace(swap.from, () => replaceIds(swap.to, d.idMap ?? new Map()))
    const [oldText, newText] = [JSON.stringify(old), JSON.stringify(row[field])]
    if (newCoverageText.split(oldText).length !== 2) { problems.push(`${where}:這一段在正本檔案裡不是恰好一處,不動`); continue }
    newCoverageText = newCoverageText.replace(oldText, () => newText)
    if (!isDeepStrictEqual(JSON.parse(newCoverageText), table)) problems.push(`${where}:就地換字後解析結果跟預期不同`)
    else logs.push(`${where}:換了 1 句`)
  }
  // 目標句整列取代(goalRowReplace)與塊引文整組取代(blockQuotesReplace)(0.1.0-beta.167 quotes 包):目標句的出處 / 也出自要指到
  // 這份草稿才登記的原話(sourceAdd 的 BL-xxx source[n])時,分支上的 goal-coverage.json 還指不到它(指了 backlog.mjs 就紅),只能跟原話
  // 同一次合回套。只准取代既有的列 / 塊;取代後由下面同一套 goalCoverageProblems 判(逐字、塊接、原話判了 G 就要列在那一列)。
  const quotesLine = (quotes) => `"quotes": [${quotes.map((quote) => JSON.stringify(quote)).join(', ')}]`
  if (newCoverageText) for (const d of drafts) {
    for (const [i, row] of (d.raw.goalRowReplace ?? []).entries()) {
      const where = `${d.pkg} goalRowReplace[${i}](${row?.id})`
      const table = JSON.parse(newCoverageText)
      const at = (table.goals ?? []).findIndex((goal) => goal.id === row?.id)
      if (at < 0) { problems.push(`${where}:${GOAL_COVERAGE_PATH} goals 沒有這一列 —— 只准整列取代既有的列(新目標句由 goals 任務直接加)`); continue }
      if (isDeepStrictEqual(table.goals[at], row)) { logs.push(`${where}:已套過`); continue }
      const old = JSON.stringify(table.goals[at])
      if (newCoverageText.split(old).length !== 2) { problems.push(`${where}:這一列在 ${GOAL_COVERAGE_PATH} 不是一行一列的排版,不就地換`); continue }
      newCoverageText = newCoverageText.replace(old, () => JSON.stringify(row))
      table.goals[at] = row
      if (!isDeepStrictEqual(JSON.parse(newCoverageText), table)) problems.push(`${where}:就地換列後解析結果跟預期不同`)
      else logs.push(`${where}:整列取代`)
    }
    for (const [i, swap] of (d.raw.blockQuotesReplace ?? []).entries()) {
      const where = `${d.pkg} blockQuotesReplace[${i}](${swap?.block})`
      const table = JSON.parse(newCoverageText)
      const block = (table.blocks ?? []).find((entry) => entry.id === swap?.block)
      if (!block) { problems.push(`${where}:${GOAL_COVERAGE_PATH} blocks 沒有這一塊`); continue }
      if (isDeepStrictEqual(block.quotes, swap.quotes)) { logs.push(`${where}:已套過`); continue }
      const old = quotesLine(block.quotes ?? [])
      if (newCoverageText.split(old).length !== 2) { problems.push(`${where}:這一塊的 quotes 在 ${GOAL_COVERAGE_PATH} 不是一行的排版,不就地換`); continue }
      newCoverageText = newCoverageText.replace(old, () => quotesLine(swap.quotes))
      block.quotes = swap.quotes
      if (!isDeepStrictEqual(JSON.parse(newCoverageText), table)) problems.push(`${where}:就地換塊引文後解析結果跟預期不同`)
      else logs.push(`${where}:塊引文整組取代`)
    }
    // 缺口列的接手待辦整組取代(gapBacklogReplace;0.1.0-beta.168):只准既有缺口;佔號只准這份草稿取到號的(別份草稿的、同族併進別項的都不行);
    // 就地換那一列的 "backlog": [...](缺口表一列一個缺口),換完解析要等於預期,再由下面同一套 goalCoverageProblems 判。
    // 那一列兩種寫法都認:帶空格({ "id": "G-27", …, "backlog": ["BL-1", "BL-2"] })與緊湊({"id":"G-34",…,"backlog":["BL-576"]});
    // 換掉時照那一處原本的寫法,其他行不動;同一行找不到或出現多於一處(兩種寫法合計)→ 停
    const gapBacklogText = (ids, compact) => (compact ? `"backlog":${JSON.stringify(ids)}` : `"backlog": ${JSON.stringify(ids).replace(/","/g, '", "')}`)
    for (const [i, swap] of (d.raw.gapBacklogReplace ?? []).entries()) {
      const where = `${d.pkg} gapBacklogReplace[${i}](${swap?.gap})`
      const table = JSON.parse(newCoverageText)
      const gap = (table.gaps ?? []).find((entry) => entry.id === swap?.gap)
      if (!gap) { problems.push(`${where}:${GOAL_COVERAGE_PATH} gaps 沒有這個缺口 —— 只准取代既有缺口的接手待辦(新缺口由缺口表直接加)`); continue }
      const foreign = (swap.backlog ?? []).filter((id) => /^BL-NEW-\d+$/.test(id) && !d.idMap?.has(id))
      if (foreign.length) { problems.push(`${where}:佔號 ${foreign.join('、')} 不是這份草稿取到號的 newItems(別份草稿的、同族併進別項的都不行)`); continue }
      const want = replaceIds(swap.backlog, d.idMap)
      if (isDeepStrictEqual(gap.backlog, want)) { logs.push(`${where}:已套過`); continue }
      const idText = [`"id": ${JSON.stringify(gap.id)}`, `"id":${JSON.stringify(gap.id)}`]
      const lines = newCoverageText.split('\n')
      const at = lines.flatMap((line, index) => (idText.some((needle) => line.includes(needle)) ? [false, true].flatMap((compact) => Array(line.split(gapBacklogText(gap.backlog, compact)).length - 1).fill({ index, compact })) : []))
      if (at.length !== 1) { problems.push(`${where}:這個缺口在 ${GOAL_COVERAGE_PATH} 不是一行一列、backlog 一行的排版,不就地換`); continue }
      lines[at[0].index] = lines[at[0].index].replace(gapBacklogText(gap.backlog, at[0].compact), () => gapBacklogText(want, at[0].compact))
      newCoverageText = lines.join('\n')
      gap.backlog = want
      if (!isDeepStrictEqual(JSON.parse(newCoverageText), table)) problems.push(`${where}:就地換接手待辦後解析結果跟預期不同`)
      else logs.push(`${where}:接手待辦 → ${want.join('、')}`)
    }
    // 拿掉頂層的已退場欄位(coverageFieldRemove;0.1.0-beta.168 BL-753 ①:reviewerModel):只准 schema 標 deprecated、不在 required 的;
    // 就地刪那一行(缺口表頂層一欄一行),刪完解析要等於預期,再由下面同一套 goalCoverageProblems 判
    for (const [i, key] of (d.raw.coverageFieldRemove ?? []).entries()) {
      const where = `${d.pkg} coverageFieldRemove[${i}](${key})`
      const table = JSON.parse(newCoverageText)
      const spec = coverageSchema?.properties?.[key]
      if (!spec?.deprecated || (coverageSchema.required ?? []).includes(key)) { problems.push(`${where}:${GOAL_COVERAGE_SCHEMA_PATH} 沒把這一欄標 deprecated(或還在 required)—— 只准拿掉已退場的欄位,先在 schema 退場`); continue }
      if (!(key in table)) { logs.push(`${where}:已套過`); continue }
      const lines = newCoverageText.split('\n')
      const at = lines.flatMap((line, index) => (new RegExp(`^ {2}${JSON.stringify(key).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}:`).test(line) ? [index] : []))
      if (at.length !== 1) { problems.push(`${where}:這一欄在 ${GOAL_COVERAGE_PATH} 不是頂層一行的排版,不就地刪`); continue }
      lines.splice(at[0], 1)
      newCoverageText = lines.join('\n')
      delete table[key]
      if (!isDeepStrictEqual(JSON.parse(newCoverageText), table)) problems.push(`${where}:就地刪欄後解析結果跟預期不同`)
      else logs.push(`${where}:拿掉頂層欄位 ${key}`)
    }
  }
  const coverage = newCoverageText ? JSON.parse(newCoverageText) : null
  // 錨點等讀檔的判定在套用後要讀套用後的三份共用檔(草稿改的就是它們;磁碟上還是舊的;帳本與待辦正本 = BL-779):
  // 不然拿掉欄位弄丟別項的落地錨點也看不到(0.1.0-beta.168 規格核對必修 2:BL-279 第 16 列錨「reviewerModel」)
  // 沒改到缺口表也讀傳進來的那份(與 filesBefore 同一份),不退回磁碟:兩邊讀不同來源時,套用前後的差就不是草稿造成的
  const filesAfter = sharedFiles(doc, newLedgerText, newCoverageText)

  // 正式檢查同一套判定:只擋「套用前沒有、套用後才有」的問題
  const after = allProblems({ doc, ledger, ledgerText: newLedgerText, coverage, backlogSchema, coverageSchema, files: filesAfter })
  // 逐條判過的(帳本寫了未結的編號)不再由整份檢查重報一次
  const perEntryIds = new Set(problems.flatMap((p) => [...p.matchAll(/backlog 寫了 (BL-\d{3,})/g)].map((m) => m[1])))
  const fresh = after.filter((p) => !before.has(p) && ![...perEntryIds].some((id) => p.includes(`寫 ${id} 已解掉`)))
  for (const p of fresh) {
    const who = new Set()
    for (const id of p.match(/BL-\d{3,}/g) ?? []) for (const pkg of touchedBy.get(id) ?? []) who.add(pkg)
    const m = /releases\["([^"]+)"\]\.(\w+)\[(\d+)\]/.exec(p)
    if (m && m[1] === version) { const pkg = origin.get(ledger.releases[version][m[2]]?.[Number(m[3])]); if (pkg) who.add(pkg) }
    problems.push(`套用後才有的問題:${p}${who.size ? `(動到它的草稿:${[...who].join('、')})` : ''}`)
  }
  const carriedOver = after.filter((p) => before.has(p))
  const summary = `帳本 releases["${version}"]:${Object.entries(ordered).map(([s, l]) => `${s} ${l.length}`).join('、')}`
  return { problems: [...new Set(problems)], logs, idLog, touched, doc, idMaps: new Map(drafts.map((d) => [d.pkg, d.idMap ?? new Map()])), ledgerText: newLedgerText, coverageText: newCoverageText, summary, carriedOver, newQuotes, nonTaskChanged: !isDeepStrictEqual(doc.nonTaskPrompts ?? [], itemsDoc.nonTaskPrompts ?? []) }
}

// ── 讀 repo ───────────────────────────────────────────────────────────────────
/** 讀檔表(trackedFileReaders 的形狀)換掉一個檔的內容(純函式):套用後的判定讀記憶體裡改好的那份,不讀磁碟。 */
export function withFileText(files, path, text) {
  const out = new Map(files)
  out.set(path, () => text)
  return out
}
function trackedFileReaders(repo) {
  const r = git(repo, ['ls-files', '-z'])
  if (!r.ok) throw new InstrumentError(`git ls-files 失敗:${r.err.trim().slice(0, 160)}`)
  const cache = new Map()
  return new Map(r.out.split('\0').filter(Boolean).filter((p) => !p.startsWith('node_modules/')).map((p) => [p, () => {
    if (!cache.has(p)) { try { cache.set(p, readFileSync(join(repo, p), 'utf8')) } catch { cache.set(p, '') } }
    return cache.get(p)
  }]))
}
export function repoInputs(repo) {
  return {
    itemsDoc: JSON.parse(readText(repo, ITEMS_PATH)),
    itemsText: readText(repo, ITEMS_PATH),
    ledgerText: readText(repo, LEDGER_PATH),
    coverageText: existsSync(join(repo, GOAL_COVERAGE_PATH)) ? readText(repo, GOAL_COVERAGE_PATH) : null,
    backlogSchema: JSON.parse(readText(repo, SCHEMA_PATH)),
    coverageSchema: JSON.parse(readText(repo, GOAL_COVERAGE_SCHEMA_PATH)),
    files: trackedFileReaders(repo),
    // 帳本歷史裡出現過這個 id 嗎(dsChangesRemove 重跑時分辨「已拿掉」與「id 打錯」;git log -S,只在最後一節找不到時才查)。
    // 帶編號(兩條同一句)時,那句與那組編號要在同一條上出現過才算:只認那句的話,編號打錯會被當成已拿掉
    ledgerIdSeen: (id, backlog) => {
      // 編號可能是那一句寫好之後才補上的:-S 只列那一句增減的 commit,看不到補編號的那一顆,所以帶編號時改列「那一行有變」的(-G;一條一行)
      const needle = JSON.stringify(id)
      const r = git(repo, ['log', ...(backlog ? [] : ['-1']), '--format=%H', backlog ? `-G${needle.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')}` : `-S${needle}`, '--', LEDGER_PATH])
      if (!r.ok || !r.out.trim()) return false
      return backlog === undefined || r.out.trim().split('\n').flatMap((sha) => [sha, `${sha}^`]).some((sha) => {
        const old = git(repo, ['show', `${sha}:${LEDGER_PATH}`])
        return old.ok && Object.values(JSON.parse(old.out).releases ?? {}).some((x) => (x.noVisibleChange ?? []).some((row) => row.reason === id && isDeepStrictEqual(row.backlog, backlog)))
      })
    },
  }
}
/**
 * verifiedAt 的預設值 = origin/main 短碼(README 第 7 條:「查證時 origin/main 的 commit」;backlog-reconcile R3 要它是 base 的祖先)。
 * BL-622:舊版找不到 origin/main 就靜默退到 HEAD —— HEAD 是包自己的 commit、不在 main 上,check-draft 帶 --base 時 R3 必紅,
 * 紅的理由是量具拿錯值、不是草稿錯(M37:HEAD 只是「當下剛好有」的值,不是 main 上的 commit)。找不到 → 儀器失效、說怎麼補,不猜。
 */
export function defaultVerifiedAt(repo) {
  const r = git(repo, ['rev-parse', '--verify', '-q', '--short=9', 'refs/remotes/origin/main'])
  if (r.ok && r.out.trim()) return { sha: r.out.trim(), ref: 'origin/main' }
  throw new InstrumentError(`${repo} 沒有 refs/remotes/origin/main —— verifiedAt 要是 main 上的 commit,不退到 HEAD(HEAD 是包自己的 commit,R3 會紅;BL-622)。`
    + `副本用 ${OPEN_COPY_COMMAND} 開(會補上);已開的副本補 git update-ref refs/remotes/origin/main <整合分支的 main 與包基底的 merge-base>;--apply 另可帶 --verified-at=<短碼>`)
}
const dsVersion = (repo) => JSON.parse(readText(repo, 'packages/design-system/package.json')).version

function printResult(res, { out, err }) {
  if (res.idLog?.length) { out('取號:'); for (const l of res.idLog) out(`  ${l}`) }
  for (const l of res.logs ?? []) out(`  ${l}`)
  if (res.problems.length) { for (const p of res.problems) err(`  ✗ ${p}`); return }
  out(`正本:動到 ${res.touched.size} 項(${[...res.touched].sort().join(' ')})`)
  out(res.summary)
  if (res.carriedOver.length) out(`套用前就有、套用後仍在的問題 ${res.carriedOver.length} 筆(不是這次套用造成;另行處理):\n    ${res.carriedOver.join('\n    ')}`)
}

// ── 本機檢查收據(BL-385(2))──────────────────────────────────────────────────
// 分包實作 / 規格核對「有列沒跑」(ci-steps-for-changes 列了瀏覽器閘與基準、包裡沒跑,PR #190 合回後才紅;BL-052 同族第二次)→
// 交件與合回都讀收據:缺、有紅、跑的時候工作樹不乾淨、跑的不是最後一個 commit(交件)/ 還沒合進來(合回)一律拒收。
// 收據由 scripts/gates/static/ci-steps-for-changes.mjs --run --receipt 寫(buildReceipt);形狀 = shared-drafts.schema.json $defs/localChecks(applyDrafts 已驗)。
// 交件的收據 = --package(本機只跑便宜且只碰本包的,其餘交 PR CI;work-process.md「本機檢查」);不帶 --package 的完整收據是退路,兩種都收。
// 量不到(缺前置、沙箱、高負載逾時)記成沒量到,不算紅(0.1.0-beta.167 holistic-review C2:不再每包各寫 localChecksWaiver)。
export const RECEIPT_COMMAND = 'node scripts/gates/static/ci-steps-for-changes.mjs --base=<包基底> --run --package --receipt=<檔>'
/**
 * 核對者那一半(BL-385(2)「實作者與核對者的報告必附」;work-process.md「每一包」的「同一個 commit 有紀錄的引用、不重跑」)。
 * @param {object|undefined} rc  manifest 這一列的 reviewChecks
 * @param {object|undefined} lc  實作者草稿的 localChecks
 * @param {{ repo: string, baseDir: string }} opts
 * @returns {string[]} 問題(空 = 收)
 */
export function reviewChecksProblems(rc, lc, { repo, baseDir }) {
  if (rc == null) return ['manifest 這一列沒有 reviewChecks(核對者收據)—— 同一個 commit 引用實作者收據寫 { "reviewedHead": "<sha>" }(work-process.md「每一包」);核對者自己有跑就再加 "receipt": "<收據檔>"']
  if (typeof rc !== 'object' || Array.isArray(rc) || !/^[0-9a-f]{40}$/.test(rc.reviewedHead ?? '') || Object.keys(rc).some((k) => !['reviewedHead', 'receipt'].includes(k))) return ['reviewChecks 形狀不對(只有 reviewedHead(完整 SHA)與選填的 receipt)']
  const short = (sha) => String(sha).slice(0, 8)
  if (rc.receipt == null) {
    return rc.reviewedHead === lc?.head ? [] : [`核對者看的是 ${short(rc.reviewedHead)},實作者收據跑在 ${short(lc?.head ?? '(沒有)')}:不是同一個 commit 不能引用(work-process.md「每一包」)—— 核對者在那個 commit 跑收據,寫進 receipt`]
  }
  let own
  try { own = JSON.parse(readFileSync(resolve(baseDir, String(rc.receipt)), 'utf8')) } catch (e) { return [`讀不到核對者收據 ${rc.receipt}:${e.message}`] }
  const problems = localChecksProblems(own, { repo, mode: 'apply' }).map((p) => `核對者收據 ${rc.receipt}:${p}`)
  if (own?.head !== rc.reviewedHead) problems.push(`核對者收據跑在 ${short(own?.head)},reviewedHead 寫 ${short(rc.reviewedHead)}—— 兩者要是同一個 commit`)
  else if (lc?.head && !git(repo, ['merge-base', '--is-ancestor', lc.head, own.head]).ok) problems.push(`核對者收據跑在 ${short(own.head)},早於(或不在)實作者收據的 ${short(lc.head)} 之後 —— 在實作者最後一個 commit 或之後重跑`)
  return problems
}

/**
 * @param {object|undefined} lc  草稿的 localChecks
 * @param {{ repo: string, mode: 'check-draft'|'apply' }} opts
 * @returns {string[]} 問題(空 = 收)
 */
export function localChecksProblems(lc, { repo, mode }) {
  if (lc == null) return [`沒有 localChecks(本機檢查收據)—— 在這一包最後一個 commit、乾淨的工作樹跑 ${RECEIPT_COMMAND},把寫出的 JSON 原樣放進草稿的 localChecks`]
  if (typeof lc !== 'object' || !/^[0-9a-f]{40}$/.test(lc.head ?? '') || !/^[0-9a-f]{40}$/.test(lc.base ?? '')) return ['localChecks 形狀不對(要 ci-steps-for-changes --receipt 寫出的 JSON 原樣;head / base 是完整 SHA)']
  const problems = []
  const short = (sha) => String(sha).slice(0, 8)
  if (lc.fails !== 0 || ![0, 2].includes(lc.exitCode)) problems.push(`本機檢查有紅:fails=${lc.fails}、exitCode=${lc.exitCode}${lc.failed?.length ? `(${lc.failed.join(';')})` : ''}—— 修到 0 再交`)
  // 沒量到(儀器失效)不算過也不算紅:有可讀回的 CI → 交 PR CI 量(呼叫端照印 unmeasuredSteps);沒有 → 沒有人會量它,紅
  const unmeasured = Number.isInteger(lc.unmeasured) ? lc.unmeasured : 0
  if (unmeasured && lc.placement?.ciReadable !== true) problems.push(`沒量到 ${unmeasured} 步而且收據記著讀不到 CI(placement.ciReadable 不是 true)—— 沒有人會量它們,要人看:${(lc.unmeasuredSteps ?? []).join(';')}`)
  else if (!unmeasured && lc.exitCode !== 0 && lc.fails === 0) problems.push(`exitCode=${lc.exitCode} 但沒有紅也沒有沒量到的步驟 —— 收據前後不一致`)
  if (lc.dirty) problems.push('收據是在工作樹有未提交改動時跑的(dirty: true)—— 驗的不是任何一個 commit;commit 之後在乾淨的工作樹重跑')
  const exists = (sha) => git(repo, ['cat-file', '-e', `${sha}^{commit}`]).ok
  if (!exists(lc.head)) return [...problems, `收據的 head ${short(lc.head)} 在這個 repo 找不到`]
  if (!exists(lc.base)) return [...problems, `收據的 base ${short(lc.base)} 在這個 repo 找不到`]
  if (!git(repo, ['merge-base', '--is-ancestor', lc.base, lc.head]).ok) problems.push(`收據的 base ${short(lc.base)} 不是 head ${short(lc.head)} 的祖先(--base 要寫這一包的基底)`)
  const here = git(repo, ['rev-parse', 'HEAD']).out.trim()
  if (mode === 'check-draft' && lc.head !== here) problems.push(`收據跑在 ${short(lc.head)},這個工作樹的 HEAD 是 ${short(here)}(之後又 commit 了)—— 在最後一個 commit 重跑`)
  if (mode === 'apply' && !git(repo, ['merge-base', '--is-ancestor', lc.head, 'HEAD']).ok) problems.push(`收據的 head ${short(lc.head)} 還沒合進這一條(HEAD ${short(here)})—— 先合回那一包,或收據跑的不是合進來的那個 commit`)
  return problems
}

/**
 * 新登記的原話對本機對話紀錄(BL-314 (1)「原話進正本」;README 第 11 條;對法 = scripts/lib/user-prompt-quotes.mjs)。
 * 純函式,吃 verifyQuotesAgainstTranscripts 的結果;waivers = Map<包名, 理由>(manifest drafts[].quotesUnverified)。
 *   對到 user 本人送出的訊息 → 過(印出對到哪一份、哪個時間);
 *   只在轉述訊息(跨 session / 代理)裡逐字對到 → ref 要寫明「轉述」才過(登記成 user 親口說的 = 升格,M36(a));
 *   ref 指名的 session 紀錄讀得到、裡面沒有逐字 → 紅,不准豁免(原話被改過字、刪節,或根本不是 user 說的);
 *   量不到(紀錄不在本機)→ 那份草稿在 manifest 寫 quotesUnverified 理由才放行、照印,否則紅(沒對過不是對過)。
 */
export function quoteProvenanceProblems(newQuotes, verification, { waivers = new Map() } = {}) {
  const problems = []
  const logs = []
  const pkgOf = new Map(newQuotes.map((q) => [q.label, q.pkg]))
  const refOf = new Map(newQuotes.map((q) => [q.label, q.ref ?? '']))
  const short = (file) => String(file).split('/').pop()
  for (const v of verification.verified) logs.push(`原話對過對話紀錄:${v.label} ✓ ${short(v.file)} ${v.at}`)
  for (const v of verification.relayed) {
    if (/轉述/.test(refOf.get(v.label))) logs.push(`原話對過轉述訊息:${v.label} ✓ ${short(v.file)} ${v.at}(ref 已寫明轉述)`)
    else problems.push(`${v.label}:這段字在對話紀錄裡只出現在轉進來的訊息(跨 session / 代理,${short(v.file)} ${v.at}),不是 user 在這個 session 親口打的 —— ref 寫明「轉述」與轉述來源,不得登記成 user 親口說的(M36(a))`)
  }
  for (const v of verification.missing) problems.push(`${v.label}:ref 指名的對話紀錄(${v.files.map(short).join('、')})裡沒有任何一則訊息逐字含這段字${quoteKey(v.quote ?? '').length < QUOTE_MIN_CHARS ? `(不到 ${QUOTE_MIN_CHARS} 字的原話要整則訊息相等才算 —— 短句會是很多則長訊息的子字串)` : ''} —— 原話要從 user 的訊息逐字複製(不改字、不刪節、不加註),不是摘要(README 第 11 條;BL-314)`)
  for (const v of verification.unmeasured) {
    const pkg = pkgOf.get(v.label)
    if (waivers.has(pkg)) logs.push(`原話沒對過對話紀錄:${v.label}(${v.why});${pkg} quotesUnverified:${waivers.get(pkg)}`)
    else problems.push(`${v.label}:原話沒對過對話紀錄(${v.why})—— ref 寫上 user 說這句話的 session 編號、或 --transcript=<對話紀錄.jsonl> 給那一份;紀錄不在本機(雲端 / 別台 / 下游轉述)就在 manifest 這份草稿寫 quotesUnverified: "<理由>"(照印)`)
  }
  for (const u of verification.unreadable) problems.push(`對話紀錄 ${u.file} 讀不到:${u.error}(儀器失效,不是通過)`)
  return { problems, logs }
}

/**
 * user 說過的話沒進任何一項(BL-314 第 3 列「確保所有任務的目標都有涵括我的原話」;規格核對 2026-12-15 M1):
 * manifest.sessions 指名的每一個 session,找本機對話紀錄(--transcript= 另給的也算,檔名以 session 編號起頭),
 * 逐則取 user 本人的訊息,沒登記進正本任何 source / userHold、也沒標 nonTaskPrompts 的 → 紅並列出全句(不判不收)。
 * 紀錄不在本機 → 那一個 session 寫 quotesUnverified 理由或附清點檔(asks)才放行、照印。sessions = ['<編號>' | { session, quotesUnverified?, asks? }]。
 * 兩台以上時,紀錄不在這台的都要附清點檔:scripts/lib/session-asks.mjs sessionAsksProblems(BL-839)。
 */
export function sessionPromptProblems(sessions, doc, { transcripts = [], roots = defaultTranscriptRoots() } = {}) {
  const problems = []
  const logs = []
  for (const entry of sessions) {
    const id = (typeof entry === 'string' ? entry : entry.session).toLowerCase()
    const waiver = typeof entry === 'string' ? null : entry.quotesUnverified
    const files = [...new Set([...findSessionTranscripts([id], roots), ...transcripts.filter((f) => f.split('/').pop().toLowerCase().startsWith(id))])]
    if (!files.length) {
      if (entry.asks) logs.push(`session ${id} 的對話紀錄不在本機,改驗它附的清點檔`)
      else if (waiver) logs.push(`session ${id} 的對話紀錄不在本機,沒逐則比對 user 訊息;quotesUnverified:${waiver}`)
      else problems.push(`session ${id}:本機找不到這個 session 的對話紀錄 —— 沒比對過不是都登記了;--transcript=<對話紀錄.jsonl> 給那一份,或紀錄真的不在本機(雲端 / 別台)就在 manifest.sessions 寫 { "session": "${id}", "quotesUnverified": "<理由>" }(照印)`)
      continue
    }
    const prompts = []
    for (const file of files) {
      try { prompts.push(...humanPromptsOfTranscript(readFileSync(file, 'utf8'))) } catch (e) { problems.push(`session ${id}:讀不到對話紀錄 ${file}(${e.message})—— 讀不到不是沒說過`) }
    }
    const unjudged = unjudgedPrompts(prompts, doc)
    logs.push(`session ${id}:user 訊息 ${prompts.filter((p) => p.kind === 'user').length} 則逐則比對正本(${files.map((f) => f.split('/').pop()).join('、')}),沒登記也沒標非任務 ${unjudged.length} 則`)
    // 每一則也要判過是不是長期目標(2026-12-15 user「確保最佳實務且目標囊括我所有原話的目標，如果我原話合理的話」):
    // 對到的登記(source / userHold / nonTaskPrompts)至少一筆寫了 goal;都沒寫 → 紅(不判不收)
    for (const u of goalUnjudgedPrompts(prompts, doc)) {
      const text = u.text.replace(/\s*\n\s*/g, '⏎')
      problems.push(`session ${id} ${u.at}:user 說的這則登記了(${u.matches.join('、')})但沒判是不是長期目標 —— 「${text.length > 120 ? `${text.slice(0, 120)}…` : text}」;草稿寫 sourceGoal: [{ source: <n> | "userHold", goal: "goal-<n>" | false | { notTaken: "<理由>" } }](判成 goal-<n> 就把這一則掛進 ${GOAL_COVERAGE_PATH} 那一列的 alsoFrom,意思不同就另開一列寫 nearest)`)
    }
    for (const u of unjudged) {
      const text = u.text.replace(/\s*\n\s*/g, '⏎')
      problems.push(`session ${id} ${u.at}:user 說的這則沒登記進任何一項、也沒標非任務 —— 「${text.length > 300 ? `${text.slice(0, 300)}…(共 ${text.length} 字)` : text}」;跟任務有關 → 草稿 sourceAdd / newItems 登記進該項的 source(ref 寫 session ${id});無關 → 草稿 nonTaskPrompts 寫 { session, quote(逐字,可取其中一段、至少 8 字), reason }`)
    }
  }
  return { problems, logs }
}

// ── (g) 每則原話判長期目標、草稿三欄(goalAlignment / consumerImpact / basis)、新項同族(2026-12-15)──────────────────────────
// 依據(需求追溯的一手做法):NASA SWEHB SWE-052「Bidirectional Traceability」—— 每條需求往上追到來源、往下追到實作,
// 「trace does not identify any elements that have no source」;SEBoK「Stakeholder Needs and Requirements」—— 需求記到利害關係人名下、附理由;
// NASA SE Handbook 6.2 Requirements Management —— 「Maintain bidirectional traceability between requirements」、變更要附「rationale for and disposition」。
// 這裡的對應:user 原話(來源)→ goals(目標句,判合理與否附理由)→ 每一包的 goalAlignment(往下追到實作);沒判、沒追 = 紅。
// 三欄形狀的正本 = scripts/schemas/shared-drafts.schema.json;目標句的正本 = governance/backlog/goal-coverage.json goals[](不另抄)。

const GOAL_ID_RE = /^G[1-9][0-9]*$/
/** 一則登記的原話有沒有判是不是長期目標(純函式;null = 判過)。 */
export function goalJudgementProblem(entry) {
  if (!entry || !('goal' in entry)) return '沒判是不是長期目標(goal)—— 寫 "G<n>"(收進 goals 那一列;一則含好幾句寫陣列)、false(不是長期目標)或 { notTaken: "<理由>" }'
  const goal = entry.goal
  if (goal === false || (typeof goal === 'string' && GOAL_ID_RE.test(goal))) return null
  if (Array.isArray(goal) && goal.length >= 2 && new Set(goal).size === goal.length && goal.every((id) => typeof id === 'string' && GOAL_ID_RE.test(id))) return null
  if (goal && typeof goal === 'object' && !Array.isArray(goal) && typeof goal.notTaken === 'string' && goal.notTaken.trim().length >= 4) return null
  return `goal「${JSON.stringify(goal)}」不合 —— 只收 "G<n>"、G 編號陣列、false 或 { notTaken: "<理由,至少 4 個字>" }`
}

const ALIGN_VERDICTS = ['滿足', '部分', '違反', '不適用']
const ALIGN_NEEDS_ITEM = new Set(['部分', '違反'])
const ITEM_REF_RE = /^BL-(?:\d{3,}|NEW-\d+)$/
// 「…」前面那一段:分隔字、路徑(不含分隔字)、可有 :行(–行)、可有空白 —— 路徑要含 / 或 .(檔名可以沒有副檔名,例 .husky/pre-commit)
const ANCHOR_HEAD_RE = /(?:^|[\s「」:,\uFF0C;\uFF1B()\uFF08\uFF09、。])([^\s「」:,\uFF0C;\uFF1B()\uFF08\uFF09、。]+)((?::\d+(?:[–-]\d+)?)?)\s*$/u
/**
 * 引用字串裡的每一個錨點(cites 的寫法 `<檔>[:行] 「<逐字句>」`;前面可有 a: / b: / c: 前綴,後面可接說明,一列可寫好幾個):
 * 回 [`<檔>[:行] 「<逐字句>」`…]。寫了檔 + 「…」就當錨點驗(不准把錨點寫成理由繞過驗證)。
 * 句子取成對的「」(裡面有巢狀「」照算深度,不在第一個 」 截斷),每一段再交 cites 的 parseAnchoredRef 判讀(同一支定位法,0.1.0-beta.167 規格核對 M2)。
 * 前面不是路徑的「…」(說明裡的引文)整段跳過,裡面的字不另當錨點。
 */
function anchorSpans(text) {
  const out = []
  for (let i = text.indexOf('「'); i >= 0; i = text.indexOf('「', i + 1)) {
    let depth = 0
    let end = -1
    for (let j = i; j < text.length; j += 1) {
      if (text[j] === '「') depth += 1
      else if (text[j] === '」' && (depth -= 1) === 0) { end = j; break }
    }
    if (end < 0) break
    const head = ANCHOR_HEAD_RE.exec(text.slice(0, i))
    const path = head?.[1] ?? ''
    if (/[./]/.test(path) && !path.startsWith('//')) {
      const candidate = `${path}${head[2]} ${text.slice(i, end + 1)}`
      const parsed = parseAnchoredRef(candidate)
      if (parsed?.quote != null && parsed.path === path) out.push({ start: head.index + (head[0].startsWith(path) ? 0 : 1), end: end + 1, anchor: candidate })
    }
    i = end
  }
  return out
}
export const anchorsOf = (ref) => anchorSpans(String(ref ?? '')).map((span) => span.anchor)
export const isAnchorRef = (ref) => anchorsOf(ref).length > 0
/** 錨點以外的地方寫了純 `檔:行`(路徑含 / 或 .、後面不接「…」)→ 回那幾處;行號位移後會指到別句(同 basis b、目標缺口表的手段)。 */
export function plainLineRefsOf(ref) {
  const text = String(ref ?? '')
  let rest = ''
  let at = 0
  for (const span of anchorSpans(text)) { rest += text.slice(at, span.start) + ' '; at = span.end }
  rest += text.slice(at)
  return [...rest.matchAll(/(?:^|[\s「」,\uFF0C;\uFF1B()\uFF08\uFF09、。])([^\s「」:,\uFF0C;\uFF1B()\uFF08\uFF09、。]+):(\d+(?:[–-]\d+)?)/gu)]
    .filter((m) => /[./]/.test(m[1]) && !m[1].startsWith('//') && !/^https?$/i.test(m[1])).map((m) => `${m[1]}:${m[2]}`)
}
const anchorsProblem = (ref, anchorProblem) => {
  if (!anchorProblem) return '錨點驗不到:沒有給錨點驗證函式(scripts/lib/anchored-ref.mjs)—— 量不到不是驗過'
  const bad = anchorsOf(ref).map((anchor) => anchorProblem(anchor)).filter(Boolean)
  return bad.length ? bad.join(';') : null
}

/**
 * 草稿 goalAlignment 的問題(純函式;空 = 符合)。coverage = goal-coverage.json(解析後):goals 裡合理 / 部分合理、沒被取代的每一句恰好一列,
 * 缺列、多列(不存在或已被取代 / 判不合理的句子)、重複 → 紅;每列 verdict 滿足 / 部分 / 違反 / 不適用,ref 是錨點(檔 + 逐字句)或一句理由;
 * 部分 / 違反要 item 指到正本的 BL 或這份草稿的新項。anchorProblem(ref) → null | 問題:錨點由 cites 的 verifyAnchoredRef 驗(呼叫端給)。
 */
export function goalAlignmentProblems(alignment, coverage, { itemIds = new Set(), newIds = new Set(), anchorProblem = null } = {}) {
  const goals = Array.isArray(coverage?.goals) ? coverage.goals : []
  const active = goals.filter(goalIsActive)
  if (!active.length) return [`讀不到 ${GOAL_COVERAGE_PATH} 的現行目標句 —— 量不到,不是不用對齊`]
  if (!Array.isArray(alignment)) return [`沒有 goalAlignment —— ${GOAL_COVERAGE_PATH} goals[] 裡現行的 ${active.length} 句(${active.map((goal) => goal.id).join('、')})每一句一列,判滿足 / 部分 / 違反 / 不適用`]
  const problems = []
  const seen = new Set()
  alignment.forEach((row, i) => {
    const where = `goalAlignment[${i}](${row?.goal})`
    if (seen.has(row?.goal)) problems.push(`${where}:同一句寫了兩列`)
    seen.add(row?.goal)
    const goal = goals.find((entry) => entry.id === row?.goal)
    if (!goal) problems.push(`${where}:不在 ${GOAL_COVERAGE_PATH} 的 goals —— 多寫的列拿掉`)
    else if (!goalIsActive(goal)) problems.push(`${where}:這一句${goal.supersededBy ? `已被 ${goal.supersededBy.goal} 取代` : '判不合理'},不用寫 —— 拿掉這一列`)
    if (!ALIGN_VERDICTS.includes(row?.verdict)) problems.push(`${where}:verdict「${row?.verdict}」只收 ${ALIGN_VERDICTS.join(' / ')}`)
    const ref = typeof row?.ref === 'string' ? row.ref.trim() : ''
    if (ref.length < 4) problems.push(`${where}:ref 空白或太短 —— 寫錨點(檔 「逐字句」)或一句理由${row?.verdict === '不適用' ? '(不適用要寫為什麼碰不到這一句)' : ''}`)
    else {
      if (isAnchorRef(ref)) { const problem = anchorsProblem(ref, anchorProblem); if (problem) problems.push(`${where}:${problem}`) }
      const plain = plainLineRefsOf(ref)
      if (plain.length) problems.push(`${where}:ref 寫了純「檔:行」(${plain.join('、')})—— 行號位移後會指到別句還是綠;寫錨點(檔 「逐字句」)或一句理由(同 basis b)`)
    }
    if (ALIGN_NEEDS_ITEM.has(row?.verdict)) {
      const item = typeof row?.item === 'string' ? row.item : ''
      if (!ITEM_REF_RE.test(item)) problems.push(`${where}:判「${row.verdict}」要寫 item(BL-### 或這份草稿的 BL-NEW-n)—— 沒做到的那一塊由哪一項接`)
      else if (item.startsWith('BL-NEW-') ? !newIds.has(item) : !itemIds.has(item)) problems.push(`${where}:item ${item} ${item.startsWith('BL-NEW-') ? '不是這份草稿 newItems 的佔號' : '不在待辦正本'}`)
    }
  })
  for (const goal of active) {
    if (!seen.has(goal.id)) problems.push(`goalAlignment 缺 ${goal.id}「${goal.text.length > 40 ? `${goal.text.slice(0, 40)}…` : goal.text}」(${goal.from})—— 判滿足 / 部分 / 違反 / 不適用並寫 ref;目標句住 ${GOAL_COVERAGE_PATH},不另抄`)
  }
  return problems
}

/**
 * 這個 repo 路徑會不會隨套件發給使用端(純函式)。files = ${PUBLISHED_PACKAGE_DIR}/package.json 的 files 欄:列到的檔、資料夾(整個)、glob 收,
 * ! 開頭的排除;另加 npm 一律打包的 package.json / README / LICENSE。不在套件資料夾裡 → false。
 */
export function isPublishedPath(repoPath, files) {
  if (!repoPath.startsWith(`${PUBLISHED_PACKAGE_DIR}/`)) return false
  const rel = repoPath.slice(PUBLISHED_PACKAGE_DIR.length + 1)
  if (!rel.includes('/') && NPM_ALWAYS_INCLUDED.some((re) => re.test(rel))) return true
  const hit = (pattern) => minimatch(rel, pattern, { dot: true }) || minimatch(rel, `${pattern.replace(/\/+$/, '')}/**`, { dot: true })
  const list = Array.isArray(files) ? files : []
  return list.filter((p) => !p.startsWith('!')).some(hit) && !list.filter((p) => p.startsWith('!')).some((p) => hit(p.slice(1)))
}

/**
 * 草稿 consumerImpact 的問題(純函式;空 = 符合)。changed = 這一包改到的 repo 路徑;其中會發布的(isPublishedPath)每一檔一列,
 * github / noGithub / npmOnly 各寫使用端在那種環境下行為有沒有變(會不會壞)、verify 寫怎麼驗證。列了沒改到或不會發布的檔 → 紅(內容不實)。沒碰到 → 不要求。
 */
export function consumerImpactProblems(impact, changed, files) {
  const published = changed.filter((path) => isPublishedPath(path, files))
  const rows = Array.isArray(impact) ? impact : []
  const problems = []
  const named = new Set()
  rows.forEach((row, i) => {
    const where = `consumerImpact[${i}](${row?.file})`
    // 一列一檔;內容相同的鏡像檔可用「、」寫在同一列(每一個名字都要是改到、會發布的檔)
    const fileNames = typeof row?.file === 'string' ? row.file.split('、').map((name) => name.trim()).filter(Boolean) : []
    if (!fileNames.length) problems.push(`${where}:file 要寫 repo 路徑`)
    for (const name of fileNames) {
      if (named.has(name)) problems.push(`${where}:${name} 寫了兩列`)
      named.add(name)
      if (!published.includes(name)) problems.push(`${where}:${name} ${changed.includes(name) ? '不會隨套件發布' : '不是這一包改到的檔(file 只寫 repo 路徑,說明寫在各環境欄)'} —— 拿掉`)
    }
    for (const [key, label] of [...CONSUMER_ENVIRONMENTS, ['verify', '怎麼驗證']]) {
      if (typeof row?.[key] !== 'string' || row[key].trim().length < 4) problems.push(`${where}:${key}(${label})空白或太短`)
    }
  })
  for (const path of published) {
    if (!named.has(path)) problems.push(`consumerImpact 沒寫 ${path}:它會隨套件發給使用端(${PUBLISHED_PACKAGE_DIR}/package.json 的 files 欄)—— 寫使用端在${CONSUMER_ENVIRONMENTS.map(([, label]) => label).join(' / ')}三種環境下行為有沒有變(會不會壞)、怎麼驗證`)
  }
  return problems
}

const URL_RE = /https:\/\/[^\s「」()\uFF08\uFF09,\uFF0C、]+/g
/**
 * 草稿 basis 的問題(純函式;空 = 符合)。主要設計決策的依據(holistic S9;M36(a)「AI 推導」要標):
 * a = ref 帶至少 3 個不同的一手來源網址;b = DS 既有正本(錨點,檔 + 逐字句);c = ref 寫「AI 推導」並指到補來源的項(BL-### 或新項)。
 * needShown(交件時):c 要寫 shown = 使用者看得到嗎、給他看過沒有。合回時不補紅:草稿可能在這一欄出現之前就交了。
 */
export function basisProblems(basis, { itemIds = new Set(), newIds = new Set(), anchorProblem = null, needShown = false } = {}) {
  if (!Array.isArray(basis) || !basis.length) return ['沒有 basis —— 這一包主要設計決策各一列,依據判 a(≥ 3 個讀過的一手來源網址)/ b(DS 既有正本錨點)/ c(AI 推導 + 補來源的項)']
  const problems = []
  basis.forEach((row, i) => {
    const where = `basis[${i}]「${String(row?.decision ?? '').slice(0, 30)}」`
    if (typeof row?.decision !== 'string' || row.decision.trim().length < 4) problems.push(`${where}:decision 空白或太短`)
    const ref = typeof row?.ref === 'string' ? row.ref : ''
    if (row?.kind === 'a') {
      const urls = new Set(ref.match(URL_RE) ?? [])
      if (urls.size < 3) problems.push(`${where}:判 a 要至少 3 個不同的一手來源網址(實有 ${urls.size} 個)—— 讀不到 3 個就判 c`)
    } else if (row?.kind === 'b') {
      if (!isAnchorRef(ref)) problems.push(`${where}:判 b 要寫 DS 既有正本的錨點(檔 「逐字句」)—— 不寫新的「檔:行」`)
      else { const problem = anchorsProblem(ref, anchorProblem); if (problem) problems.push(`${where}:${problem}`) }
    } else if (row?.kind === 'c') {
      if (!ref.includes('AI 推導')) problems.push(`${where}:判 c 要寫「AI 推導」(M36(a):推論不得寫成有依據)`)
      const item = (ref.match(/BL-(?:\d{3,}|NEW-\d+)/g) ?? []).find((id) => (id.startsWith('BL-NEW-') ? newIds.has(id) : itemIds.has(id)))
      if (needShown && !/^(?:看不到|看過|還沒)[:\uFF1A].{4,}/.test(row.shown ?? '')) problems.push(`${where}:判 c 要寫 shown(使用者看得到嗎、給他看過沒有):「看不到:<為什麼畫面不變>」/「看過:<哪一次、哪張圖>」/「還沒:<畫面上哪裡變了>」`)
      if (!item) problems.push(`${where}:判 c 要指到補來源(或寫明為什麼不補)的項:正本的 BL-### 或這份草稿的 BL-NEW-n`)
    } else problems.push(`${where}:kind 只收 a / b / c`)
  })
  return problems
}

/**
 * 草稿 derivedShown 的問題(純函式;空 = 符合;BL-862):補登以前漏寫的推導,或把清單上的一件改寫成看過 / 看不到。形狀由 schema 判,這裡判三件:
 *   改寫別包的 → 包名 + 決定要對得上清單上那一件(listed = derivedShownList 那一套鍵;對不上 = 那一件其實沒清掉);
 *   看過 → 要帶使用者原話 quote 與出處 ref(原話另走 newQuotes 對話紀錄比對),而且每一件寫自己那張圖 —— 兩件寫同一句 = 整批蓋章;
 *   還沒 → 要指到追蹤它的項;
 *   清單上是「還沒」的改成「看不到」→ 要帶 ref(改回去的 commit,或正本的錨點句),也一件一句 —— 前一次才登記成看得到,不帶證據就改口 = 不給他看也能清掉。
 * basis = 同一份草稿的 basis:同一包重交時把 shown 直接改掉也是同一條路,一律改寫在 derivedShown。
 */
export function derivedShownProblems(rows, { pkg, listed = new Map(), itemIds = new Set(), newIds = new Set(), basis = [], refProblem = () => null } = {}) {
  const problems = (Array.isArray(basis) ? basis : []).filter((row) => row?.kind === 'c' && /^(?:看不到|看過)/.test(row.shown ?? '') && listed.get(derivedKey(pkg, row)))
    .map((row) => `basis「${row.decision.slice(0, 30)}」:清單上這一件還沒給使用者看過 —— shown 照原樣寫「還沒」,看過 / 看不到改寫在 derivedShown(帶原話或證據)`)
  const keys = new Set()
  const pictures = new Set()
  ;(rows ?? []).forEach((row, i) => {
    const where = `derivedShown[${i}]「${String(row?.decision ?? '').slice(0, 30)}」`
    const key = derivedKey(pkg, row)
    if (keys.has(key)) problems.push(`${where}:同一件寫了兩次`)
    keys.add(key)
    if (row?.pkg !== undefined && row.pkg !== pkg && !listed.has(key)) problems.push(`${where}:清單上沒有「${row.pkg}」的這一個決定 —— 包名與決定要照抄 release:status 那一行,差一個字就沒清到`)
    if (/^看過/.test(row?.shown ?? '')) {
      if (!row.quote || !row.ref) problems.push(`${where}:寫「看過」要帶使用者回的原話 quote 與出處 ref`)
      if (pictures.has(row.shown)) problems.push(`${where}:跟另一件寫同一句「看過」—— 一件一件寫自己那張圖,不整批蓋章`)
      pictures.add(row.shown)
    }
    if (/^看不到/.test(row?.shown ?? '') && listed.get(key)) {
      const problem = row.ref ? refProblem(row.ref) : '沒有 ref'
      if (problem) problems.push(`${where}:清單上是「還沒」,改成「看不到」要帶 ref = 改回去的 commit,或正本的錨點(檔 「逐字句」)—— ${problem}`)
      if (pictures.has(row.shown)) problems.push(`${where}:跟另一件寫同一句「看不到」—— 一件一件寫為什麼,不整批蓋章`)
      pictures.add(row.shown)
    }
    if (/^還沒/.test(row?.shown ?? '') && !(row.item?.startsWith('BL-NEW-') ? newIds.has(row.item) : itemIds.has(row?.item))) problems.push(`${where}:寫「還沒」要用 item 指到追蹤它的項(正本的 BL-### 或這份草稿的 BL-NEW-n)`)
  })
  return problems
}
/** 清單上同一件 = 包名 + 決定逐字(defense-health derivedShownList 同一套鍵)。 */
const derivedKey = (pkg, one) => JSON.stringify([one?.pkg ?? pkg, one?.decision])
/**
 * 帳本這一版已有的包 + 這一次一起套的包,清單上有哪幾件(derivedShownProblems 的 listed):鍵 → 此刻是不是「還沒」。
 * 改寫別包的那幾列不算「有這一件」—— 算進去的話,決定寫錯一個字也會對得上自己。
 */
const listedDerivedKeys = (ledgerText, version, drafts) => {
  const prior = priorAlignmentOf(JSON.parse(ledgerText), version)?.packages ?? []
  const ownRows = (packages) => packages.flatMap((row) => [...(row.basis?.derived ?? []), ...(row.derivedShown ?? []).filter((one) => !one.pkg || one.pkg === row.pkg)].map((one) => [derivedKey(row.pkg, one), one]))
  const now = ownRows(alignmentTable(drafts).packages)
  const waiting = new Set([...derivedShownList(prior).notYet.map((row) => derivedKey(row.pkg, row)), ...now.filter(([, one]) => /^還沒/.test(one.shown ?? '')).map(([key]) => key)])
  return new Map([...ownRows(prior), ...now].map(([key]) => [key, waiting.has(key)]))
}
/** 改成「看不到」的證據:正本的錨點逐字對得上,或 HEAD 裡真的有的 commit。回問題或 null。 */
const hiddenRefProblem = (repo, anchorProblem) => (ref) => {
  if (isAnchorRef(ref)) return anchorsProblem(ref, anchorProblem)
  const sha = /\b[0-9a-f]{7,40}\b/.exec(ref)?.[0]
  if (!sha) return '讀不到 commit 或錨點'
  // 結束碼 0 = 在、1 = 不在;其他(這份工作樹沒有那個 commit 等)= 讀不到,不是「不在」
  const { status } = spawnSync('git', ['merge-base', '--is-ancestor', sha, 'HEAD'], { cwd: repo })
  return status === 0 ? null : status === 1 ? `${sha} 不在這條分支上` : `這份工作樹讀不到 commit ${sha}(先 git fetch,或查編號有沒有寫錯)`
}

/**
 * 回寫(0.1.0-beta.167 item 3):<base>..HEAD 的 commit 提到的未結項,在 doc(套上草稿的待辦正本)裡要跟 base 不同 —— backlog-reconcile R1 那一套
 *(checkPendingMessage,待提交說明給空字串)。InstrumentError(範圍找不到等)照丟,呼叫端判量不到。
 */
export async function draftWriteBackProblems({ repo, base, doc }) {
  const { checkPendingMessage } = await import('./backlog-reconcile.mjs')
  const { errors } = await checkPendingMessage({ repo, spec: `${base}..HEAD`, message: '', headItems: new Map(doc.items.map((i) => [i.id, i])) })
  return errors
}


// 工作樹的 commit 前檢查(2026-12-15,BL-552):派工開的副本是 git clone 出來的,不帶 core.hooksPath —— 包內每個 commit 都沒跑
// .husky/pre-commit(治理重產),漏重產的生成檔要到收據或合回點的 governance:check 才露出來,多一輪重產與 commit。開副本的程式該在
// checkout 後跑 setup-governance-hooks(governance/memory/reference_auto_mode_sandbox_boundaries.md 第五節早就寫了,副本照樣漏設);
// 交件檢查是每一包都會跑的程式,在沒接上的工作樹直接紅並給指令,不靠開副本的人記得。
export const HOOK_SETUP_COMMAND = 'node scripts/tools/setup-governance-hooks.mjs'

/** @returns {string[]} 這個工作樹沒接上 .husky 的 commit 前檢查 → 一則問題(含要跑的指令);接上了 → 空 */
export function hookBindingProblems(repo) {
  const top = git(repo, ['rev-parse', '--show-toplevel'])
  if (!top.ok) throw new InstrumentError(`讀不到 ${repo} 的 git 工作樹根目錄:${top.err.trim()}`)
  const root = top.out.trim()
  const configured = git(repo, ['config', '--local', '--get-all', 'core.hooksPath'])
  if (!configured.ok && configured.status !== 1) throw new InstrumentError(`讀不到 ${root} 的 core.hooksPath:${configured.err.trim()}`)
  const values = configured.ok ? configured.out.split('\n').filter(Boolean) : []
  const pointsAtHusky = values.length === 1 && resolve(root, values[0]) === join(root, '.husky')
  if (pointsAtHusky && existsSync(join(root, '.husky', 'pre-commit'))) return []
  // 設定對了、檔不在,要說檔不在:舊版這裡也印「core.hooksPath = .husky,應為 .husky」,值相同卻判沒接上,讀的人找不到原因(0.1.0-beta.168 CI 讀回)
  const why = pointsAtHusky ? 'core.hooksPath = .husky,但 .husky/pre-commit 不在' : `core.hooksPath ${values.length ? `= ${values.join('、')}` : '沒設'},應為 .husky`
  return [`這個工作樹沒接上 commit 前檢查(${why},commit 時不會跑 .husky/pre-commit 的治理重產)—— 在工作樹根目錄跑 ${HOOK_SETUP_COMMAND};之前的 commit 沒經它,跑 npm run governance:generate,有生成檔變動就 commit 補上(之後開副本用 ${OPEN_COPY_COMMAND})`]
}

// ── 開副本(2026-12-15 全盤稽核 S6:166 的 6 個副本、167 的 defer / ssot311 都沒接 commit 前檢查)──────────────
// 副本一律由這裡開,setup-governance-hooks 是開副本的一步、不是派工單上的提醒;跑完用交件檢查同一個 hookBindingProblems 讀回。
// setup 用副本自己的 scripts/tools/setup-governance-hooks.mjs(驗的是副本那份 .husky/pre-commit)。node_modules 照搬既有副本
// (派工副本不重裝;darwin 用 cp -c 寫時複製),只搬副本裡已有上層資料夾的那幾份。
export const DISPATCH_BASE_KEY = 'merge-point.dispatchBase'
/**
 * 交件時的基底對派工時的基底(BL-668;只印提醒、不擋,判斷由協調者)。錨:0.1.0-beta.168 表格 B 包依交件條件換到之後的整合分支 HEAD、
 * 重跑本機收據(含版面邊緣全掃,負載下超過半小時),第一次交件後又重做一輪。派工時的基底 = --open-copy 記在副本 git config 的 DISPATCH_BASE_KEY。
 * 回 null(基底沒動,或這一次沒有基底可比)或一句提醒;沒有紀錄 → 「量不到」那一句(不是通過)。
 */
export function dispatchBaseNotice(repo, base) {
  if (!base) return null
  const recorded = git(repo, ['config', '--local', '--get', DISPATCH_BASE_KEY])
  if (!recorded.ok || !recorded.out.trim()) return `沒有派工時基底的紀錄(副本不是 --open-copy 開的,git config ${DISPATCH_BASE_KEY} 沒設)—— 量不到這一包的基底有沒有換到之後的整合分支 HEAD(BL-668;量不到不是沒換)`
  const dispatch = recorded.out.trim()
  if (dispatch === base) return null
  const later = git(repo, ['merge-base', '--is-ancestor', dispatch, base]).ok
  const count = later ? git(repo, ['rev-list', '--count', `${dispatch}..${base}`]).out.trim() : null
  return `這一包交件的基底 ${base.slice(0, 9)} 不是派工時的基底 ${dispatch.slice(0, 9)}(${later ? `在它之後 ${count} 個 commit` : '不在它之後'})—— 換基底會讓本機收據整份重跑;`
    + `work-process「本機檢查」分工:有 CI 時本機只跑便宜而且只碰本包的,慢的、跨包的、要瀏覽器的交 PR CI。要不要換基底、重跑哪些由協調者判(BL-668)`
}
export const OPEN_COPY_COMMAND = 'node scripts/gates/static/merge-point.mjs --open-copy <副本資料夾> --from=<來源 repo> --branch=<新分支> --base=<基底 ref> --node-modules-from=<既有副本>'

// 來源的 node_modules 是連結(派工副本常是 ln -s 到另一份副本,例 ds168-fix → ds168)也算:Dirent.isDirectory() 對連結是 false,
// 舊寫法整份跳過、一份都不搬也不報錯(0.1.0-beta.168 bl706 / eng32 兩包 backlog --brief ERR_MODULE_NOT_FOUND、手動 ln -s 又讓
// repository-hygiene R3 / R5 假紅)。照搬時跟到連結指的真資料夾、搬成副本自己的資料夾(不搬連結:兩份副本共用同一份 node_modules)
export function nodeModulesDirs(root, depth = 4, rel = '') {
  const found = []
  for (const entry of readdirSync(rel ? join(root, rel) : root, { withFileTypes: true })) {
    if (entry.name === '.git') continue
    const path = rel ? `${rel}/${entry.name}` : entry.name
    if (entry.name === 'node_modules' && (entry.isDirectory() || entry.isSymbolicLink())) found.push(path)
    else if (entry.isDirectory() && depth > 1) found.push(...nodeModulesDirs(root, depth - 1, path))
  }
  return found
}

function setupHooksWithCopyScript(target) {
  const r = spawnSync(process.execPath, [join(target, 'scripts/tools/setup-governance-hooks.mjs')], { cwd: target, encoding: 'utf8' })
  if (r.status !== 0) throw new InstrumentError(`副本的 setup-governance-hooks 結束碼 ${r.status}:${String(r.stderr || r.stdout).trim().slice(-400)}`)
}

export function runOpenCopy({ dir, from, branch, base, nodeModulesFrom = null, setupHooks = setupHooksWithCopyScript, out = console.log, err = console.error }) {
  if (!dir || !from || !branch || !base) { err(`用法:${OPEN_COPY_COMMAND}(--node-modules-from 可省)`); return 2 }
  const target = resolve(dir)
  if (existsSync(target)) { err(`${target} 已存在 —— 不覆蓋既有副本`); return 2 }
  // 照搬來源先驗、再 clone(BL-726):舊版 clone、switch 之後才找 node_modules,來源給錯時留下一份沒接 hook 的半成品副本,
  // 改對參數重跑又被上面「已存在」擋下。來源不存在、或底下一份 node_modules 都沒有 → 一個資料夾都不建
  const source = nodeModulesFrom ? resolve(nodeModulesFrom) : null
  let found = []
  if (source) {
    try { found = nodeModulesDirs(source) } catch (e) { throw new InstrumentError(`--node-modules-from=${nodeModulesFrom} 讀不到(${e.code || e.message})—— 沒建副本;來源給錯就改,真的不要照搬就拿掉這個參數`) }
    // 一份都找不到 = 照搬這一步沒做到(來源給錯、或又是一種認不得的形狀):明確報錯,不默默開一個沒有 node_modules 的副本
    if (!found.length) throw new InstrumentError(`--node-modules-from=${nodeModulesFrom} 底下(4 層內)找不到任何 node_modules(資料夾或連結)—— 一份都沒搬、沒建副本;來源給錯就改,真的不要照搬就拿掉這個參數`)
  }
  mkdirSync(dirname(target), { recursive: true })
  const cloned = git(dirname(target), ['clone', '-q', resolve(from), target])
  if (!cloned.ok) throw new InstrumentError(`git clone ${from} 失敗:${cloned.err.trim()}`)
  const switched = git(target, ['switch', '-q', '-c', branch, base])
  if (!switched.ok) { err(`副本 ${target} 開分支 ${branch}(基底 ${base})失敗:${switched.err.trim()}`); return 1 }
  // 派工時的基底(BL-668):記在副本的 git config,交件 check-draft 拿它比這一包交件時的基底(dispatchBaseNotice)
  const dispatchSha = git(target, ['rev-parse', 'HEAD']).out.trim()
  if (!git(target, ['config', '--local', DISPATCH_BASE_KEY, dispatchSha]).ok) throw new InstrumentError(`副本記派工基底(git config ${DISPATCH_BASE_KEY})失敗`)
  const copied = []
  if (source) {
    for (const path of found) {
      if (existsSync(join(target, path)) || !existsSync(dirname(join(target, path)))) continue
      let from = join(source, path)
      try { from = realpathSync(from) } catch { throw new InstrumentError(`照搬 ${path}:來源是連結,指到的地方不存在(${join(source, path)})`) }
      if (!statSync(from).isDirectory()) throw new InstrumentError(`照搬 ${path}:來源指到的不是資料夾(${from})`)
      const r = spawnSync('cp', [process.platform === 'darwin' ? '-cR' : '-R', from, join(target, path)], { encoding: 'utf8' })
      if (r.status !== 0) throw new InstrumentError(`照搬 ${path} 失敗:${String(r.stderr).trim()}`)
      copied.push(path)
    }
  }
  // origin/main(BL-622):clone 只把來源的本地分支搬成 refs/remotes/origin/*,來源沒有本地 main(整合副本常只有 pkg/<版號>)時副本就沒有
  // origin/main,交件 check-draft 的 verifiedAt 量不到。補上 = 來源認得的 main(它的 origin/main,沒有就本地 main)與包基底的 merge-base:
  // 那是同時在 main 上、又是包基底祖先的最新 commit,正好是 R3 要的性質(來源的 main 比整合分支新時,直接抄 main 尖端會不是基底的祖先)。
  const sourceMain = ['refs/remotes/origin/main', 'refs/heads/main'].map((ref) => git(resolve(from), ['rev-parse', '--verify', '-q', ref])).find((r) => r.ok && r.out.trim())
  if (!sourceMain) { err(`來源 ${from} 沒有 origin/main 也沒有本地 main —— 副本補不上 refs/remotes/origin/main,交件 check-draft 會報儀器失效(BL-622);從整合副本開`); return 1 }
  const fetched = git(target, ['fetch', '-q', resolve(from), sourceMain.out.trim()])
  if (!fetched.ok) throw new InstrumentError(`從來源取 main(${sourceMain.out.trim().slice(0, 9)})失敗:${fetched.err.trim()}`)
  const mainBase = git(target, ['merge-base', sourceMain.out.trim(), 'HEAD'])
  if (!mainBase.ok || !mainBase.out.trim()) { err(`副本 ${target}:來源的 main(${sourceMain.out.trim().slice(0, 9)})與基底 ${base} 沒有共同祖先 —— 補不上 origin/main(BL-622)`); return 1 }
  const pinned = git(target, ['update-ref', 'refs/remotes/origin/main', mainBase.out.trim()])
  if (!pinned.ok) throw new InstrumentError(`副本補 refs/remotes/origin/main 失敗:${pinned.err.trim()}`)
  setupHooks(target)
  const problems = hookBindingProblems(target)
  if (problems.length) { for (const p of problems) err(`  ✗ ${p}`); err(`副本 ${target} 開好了,commit 前檢查卻沒接上`); return 1 }
  out(`副本 ${target}:分支 ${branch}(基底 ${base}),origin/main = ${mainBase.out.trim().slice(0, 9)}(來源 main 與基底的 merge-base),core.hooksPath = .husky${copied.length ? `;照搬 node_modules ${copied.length} 份` : ''}`)
  return 0
}


export const TRACKING_MARK = '記追蹤'
/** 「不另記追蹤」「沒有記追蹤」這類否定句只是說不用記,不算標記(BL-762;錨:0.1.0-beta.168 兩份核對報告寫「不另記追蹤」被算成一條、合回套不上)。 */
const TRACKING_NEGATED_RE = /(?:不|未|沒有?|無須|無需|毋須)(?:再|另外?|必|用|需要?|須|要|會|曾|被){0,3}記追蹤/g
/** 報告宣告自己記了幾條的那一行(BL-636):「記追蹤 N 條」,N = 其餘標了「記追蹤」的行數,沒有要記的寫「記追蹤 0 條」。 */
export const TRACKING_COUNT_RE = /記追蹤\s*[:：]?\s*(\d+)\s*條/

/**
 * 報告對草稿(BL-537 + BL-636)。性質(逐字):核對報告裡每一條要進待辦的非必修發現,都在這份草稿裡有編號。
 * 逐行比對只看得到標了「記追蹤」的行;報告不標、改用別的寫法(「記進待辦」「新項 BL-NEW-1」)時一行都比不到,
 * 舊版照印 PASS(BL-623 規格核對者指出)—— 「沒比到」被當成「沒有要記的」(M37 第八個形狀)。
 * 所以報告自己宣告記了幾條:沒有宣告 = 量不到該記幾條 → instrument(儀器失效,不是通過);宣告的條數跟標記行數不同
 * = 有發現該進草稿卻沒標(或多標)→ 紅;標記行沒寫草稿裡的編號 → 紅並指名行號。純函式。
 * 回 { problems, instrument, marked, declared }(marked = 標記行數,declared = 宣告的 N,沒有宣告 = null)。
 * 程式碼框(``` 圍起來的行)不比:那是貼上的工具輸出或指令原文,不是核對者標的發現
 *(錨:0.1.0-beta.168 ovsize r1 報告貼了 --check-draft 的輸出,其中「報告的「記追蹤」逐行對草稿」被當成一條沒寫編號的標記、條數也多算一行)。
 * 同族(M10):框外的行,引號「…」與行內程式碼 `…` 裡的「記追蹤」也只是提到這幾個字,不算標記、也不算宣告
 *(錨:filmro r1 :180「寫成「不記追蹤」被工具當成追蹤行」、r2 :119 / :129「只有「記追蹤 0 條」這行被當成追蹤行」→ 多算一行、宣告算成三次)。
 * 待辦編號照整行找(標記行常把編號寫在引號或程式碼裡)。
 */
export function reportTrackingCheck(reportText, raw, label = 'report') {
  const ids = new Set([...(raw?.backlog ?? []).map((u) => u.id), ...(raw?.newItems ?? []).map((n) => n.id)])
  const problems = []
  const instrument = []
  const declarations = []
  let marked = 0
  let fenced = false
  String(reportText).split('\n').forEach((line, i) => {
    if (/^\s*(```|~~~)/.test(line)) { fenced = !fenced; return }
    if (fenced) return
    const bare = line.replace(/「[^」]*」/g, '').replace(/`[^`]*`/g, '').replace(TRACKING_NEGATED_RE, '')
    if (!bare.includes(TRACKING_MARK)) return
    const count = bare.match(TRACKING_COUNT_RE)
    if (count) { declarations.push({ line: i + 1, n: Number(count[1]) }); return }
    marked++
    const refs = [...new Set(line.match(/\bBL-(?:\d{3,}|NEW-\d+)\b/g) ?? [])]
    if (refs.some((r) => ids.has(r))) return
    problems.push(`${label}:${i + 1} 標了「${TRACKING_MARK}」,${refs.length ? `提到的 ${refs.join('、')} 都不在草稿裡` : '沒寫待辦編號'} —— 非必修發現以草稿交件(併進既有未結項寫 evidenceAdd,否則 newItems 佔號 BL-NEW-<n>),這一行寫上那個編號(work-process.md「每一包」第 6 點)`)
  })
  const declared = declarations.length === 1 ? declarations[0].n : null
  if (declarations.length > 1) problems.push(`${label}:「${TRACKING_MARK} N 條」寫了 ${declarations.length} 次(第 ${declarations.map((d) => d.line).join('、')} 行)—— 一份報告只寫一行`)
  else if (!declarations.length) instrument.push(`${label}:沒寫「${TRACKING_MARK} N 條」,量不到這份報告該記幾條(標了「${TRACKING_MARK}」的行 ${marked} 行${marked ? '' : ',逐行比對一行都沒比到'})—— 沒比到不是通過。補法:在報告「非必修」那一段的第一行加一行「${TRACKING_MARK} ${marked} 條」(${marked} = 這份報告現在標了「${TRACKING_MARK}」的行數${marked ? ',那幾行每行要寫草稿裡的編號' : ',沒有要記的發現就是 0'}),報告其他內容不用改;核對者判定還有要進待辦、卻沒標的發現,先在那一行標上「${TRACKING_MARK}」與編號,N 跟著加。`)
  else if (declared !== marked) problems.push(`${label}:${declarations[0].line} 宣告「${TRACKING_MARK} ${declared} 條」,標了「${TRACKING_MARK}」的行有 ${marked} 行 —— ${declared > marked ? `有 ${declared - marked} 條要進待辦的發現沒標「${TRACKING_MARK}」(該進草稿的發現每條一行標上、寫草稿裡的編號)` : `多標了 ${marked - declared} 行(說明文字不要寫這三個字,或改宣告的條數)`}`)
  return { problems, instrument, marked, declared }
}

/** 規格核對報告宣告「做多」幾處的那一行(G-33 前半;work-process.md「每一包」第 2 點的四種判定之一):「做多 N 處」,沒有做多寫「做多 0 處」。 */
export const OVERREACH_COUNT_RE = /做多\s*[:：]?\s*(\d+)\s*處/
/**
 * 規格核對判「做多」的機器紀錄(G-33 前半的寫入那一半;純函式;--apply 寫進包 × 目標表那一包的列 review)。性質(逐字):規格核對判「做多」的結果
 * 有機器讀得到的紀錄。reports = manifest 該包的報告 [{ label, text }](同 manifestReportProblems 讀好的那一份);noReport = manifest 的理由。
 * 每份報告找一行「做多 N 處」(程式碼框、引號「…」、行內程式碼 `…` 裡的不算,同 reportTrackingCheck):每份恰好一行 → overreach = 各份 N 相加;
 * 有一份沒寫或寫了兩行以上 → overreach null(量不到,不當成 0),reason 指名那一份。沒有報告(noReport)→ overreach null、reason 照 manifest 理由。
 * 不擋:這一欄是新的紀錄,核對者還沒照寫的報告(0.1.0-beta.168 之前)照樣能合回,讀者看到量不到;要不要擋由讀者那一半定。
 * 回 { reports: 份數, overreach, where?(判做多的那幾份報告), reason? }。
 */
export function overreachRecord({ reports = [], noReport = null } = {}) {
  if (!reports.length) return { reports: 0, overreach: null, reason: typeof noReport === 'string' && noReport.trim() ? `沒有規格核對報告(manifest noReport:${noReport.trim().slice(0, 80)})` : '沒有規格核對報告' }
  const counts = reports.map(({ label, text }) => {
    const found = []
    let fenced = false
    for (const line of String(text ?? '').split('\n')) {
      if (/^\s*(```|~~~)/.test(line)) { fenced = !fenced; continue }
      if (fenced) continue
      const m = OVERREACH_COUNT_RE.exec(line.replace(/「[^」]*」/g, '').replace(/`[^`]*`/g, ''))
      if (m) found.push(Number(m[1]))
    }
    return { label, n: found.length === 1 ? found[0] : null, lines: found.length }
  })
  const bad = counts.filter((row) => row.n === null)
  if (bad.length) return { reports: reports.length, overreach: null, reason: bad.map((row) => `${row.label}:${row.lines ? `「做多 N 處」寫了 ${row.lines} 行(一份報告只寫一行)` : '沒寫「做多 N 處」'}`).join(';') }
  const where = counts.filter((row) => row.n).map((row) => row.label)
  return { reports: reports.length, overreach: counts.reduce((sum, row) => sum + row.n, 0), ...(where.length ? { where } : {}) }
}

// ── 子代理寫的「要 user 決定」轉給 user 前先有 DS 既有立場(BL-753 ⑥ + BL-767,同一套)──────────────────────────
// @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#引原話或規格行當依據前 「待決題先 grep DS 既有裁示,立場外的不問、照立場收掉」
// 錨例:0.1.0-beta.168 menus 包第三棒草稿把 BL-370 標 askUser,證據只寫 B-1 題目、沒引 row-suffix.spec.md 第 3 題例欄與 BL-370 建議
//(協調者第四棒查回三處 DS 原文、判 B-1 甲);同版協調者把子代理寫的 Rating 尺寸對照基準圖「要 user 點頭」原樣轉問 user(propose-options
// 技能「給 user 的決策頁」第 5 點:規格頁間距圖由 AI 同機自查)。性質(逐字):子代理交件的待決題,轉成問 user 之前寫得出 DS 既有立場在哪、
// 為什麼照立場收不掉。判法:草稿那一項(askUser: true)的 evidenceAdd / evidence 至少一句同時有「DS 既有立場:<檔>:<行>」(repo 追蹤的檔、
// 行號在檔內)與「為什麼收斂不了:<真取捨的兩邊各自畫面變化>」(至少 USER_ASK_REASON_MIN 字);沒有 → 紅並指名那一項(結構化欄位,不判用字)。
// 報告(--check-draft --report、--apply manifest 的 report)裡請 user 決定的句子只列出、不擋:用 stop hook Mechanism 13 同一支 askSpans
//(只算 decide 那一種)找,在 0.1.0-beta.168 notes 的交件 / 核對報告上量,多半是描述句(「沒有交給 user 決定的事」、轉述規則),拿用字
// 擋會誤擋(M37 第十三種形狀);每一件標同段有沒有立場與理由,協調者轉給 user 那一刻由 Mechanism 13 擋(產品取捨題同段要「DS 查過:」與
// 「它改的規格:」,lib/ask-route.mjs)。只驗寫了、指得到,不驗那幾行是不是真的收不掉(AI 仍要做)。
export const USER_ASK_STANCE_RE = /DS\s*既有立場\s*[:：]([^\n]*)/
export const USER_ASK_REASON_RE = /為什麼收斂不了\s*[:：]\s*([^\n]*)/
const USER_ASK_REASON_MIN = 8
const FILE_LINE_RE = /([\w@./-]+\.[A-Za-z0-9]+)\s*:\s*L?(\d+)/g
/** 一段文字裡「DS 既有立場:」指的 檔:行 有沒有指得到(純函式;files = repoInputs().files)。回 null = 成立。 */
export function stanceRefProblem(text, files) {
  const stance = USER_ASK_STANCE_RE.exec(String(text ?? ''))
  const reason = USER_ASK_REASON_RE.exec(String(text ?? ''))
  const lack = []
  const refs = stance ? [...stance[1].matchAll(FILE_LINE_RE)] : []
  if (!stance || !refs.length) lack.push('「DS 既有立場:<檔>:<行>」')
  if (!reason || reason[1].replace(/[\s,。;、]/g, '').length < USER_ASK_REASON_MIN) lack.push(`「為什麼收斂不了:<真取捨的兩邊各自畫面變化>」(至少 ${USER_ASK_REASON_MIN} 字)`)
  if (lack.length) return `沒寫${lack.join('與')}`
  const bad = refs.map(([, ref, lineText]) => fileLineProblem(ref, lineText, files)).filter(Boolean)
  return bad.length ? `「DS 既有立場:」指不到:${bad.join(';')}` : null
}
/** <檔>:<行> 指得到嗎(repo 追蹤的檔、行號在檔內;同名只認一個):回 null 或沒過的原因。files = repoInputs().files。 */
export function fileLineProblem(ref, lineText, files) {
  const path = files.has(ref) ? ref : (() => { const hits = [...files.keys()].filter((p) => p === ref || p.endsWith(`/${String(ref).replace(/^\.?\//, '')}`)); return hits.length === 1 ? hits[0] : null })()
  if (!path) return `${ref} 不是 repo 追蹤的檔(或同名不只一個,要寫 repo 路徑)`
  const total = String(files.get(path)() ?? '').split('\n').length
  return Number(lineText) >= 1 && Number(lineText) <= total ? null : `${ref}:${lineText} 超出檔案(共 ${total} 行)`
}
/**
 * 列出草稿與報告裡請 user 決定的每一件(純函式)。raw = 草稿;reports = [{ label, text }];files = repoInputs().files;ssot = readAskRouteSsot(repo)。
 * 回 { problems, logs, asks: [{ where, text, ok, why }] }。草稿:backlog 那一項 askUser: true 看 evidenceAdd、newItems 看 evidence,至少一句過 stanceRefProblem。
 */
export function userAskProblems({ pkg = 'draft', raw = {}, reports = [], files, ssot }) {
  const asks = []
  const entries = [...(raw.backlog ?? []).map((u) => ({ id: u.id, askUser: u.askUser, lines: u.evidenceAdd ?? [], field: 'evidenceAdd' })), ...(raw.newItems ?? []).map((n) => ({ id: n.id, askUser: n.askUser, lines: n.evidence ?? [], field: 'evidence' }))]
  for (const e of entries.filter((x) => x.askUser === true)) {
    const whys = e.lines.map((line) => stanceRefProblem(line, files))
    const ok = whys.some((why) => why === null)
    asks.push({ blocking: true, where: `${pkg} 草稿 ${e.id}(askUser)`, text: e.lines.find((line) => USER_ASK_STANCE_RE.test(line)) ?? '', ok, why: ok ? null : `${e.field} 沒有一句同時寫「DS 既有立場:<檔>:<行>」與「為什麼收斂不了:」${whys.length ? `(最接近的一句:${whys.find((w) => w && !w.startsWith('沒寫「DS 既有立場')) ?? whys[0]})` : '(一句證據都沒有)'}` })
  }
  const productScopes = new Set(ssot?.productScopes ?? [])
  const allowed = new Set(ssot?.allowed ?? [])
  for (const { label, text } of reports) {
    const lines = String(text ?? '').split('\n')
    let fenced = false
    const kept = lines.map((line) => { if (/^\s*(```|~~~)/.test(line)) { fenced = !fenced; return '' } return fenced ? '' : line })
    let start = 0
    const paragraphs = []
    kept.forEach((line, i) => { if (!line.trim()) { if (i > start) paragraphs.push([start, i]); start = i + 1 } })
    if (start < kept.length) paragraphs.push([start, kept.length])
    for (const [a, b] of paragraphs) {
      const paragraph = kept.slice(a, b).join('\n')
      if (!paragraph.trim()) continue
      const decide = ssot ? askSpans(paragraph, ssot).filter((span) => span.kind === 'decide') : []
      if (!decide.length) continue
      const scopes = (paragraph.match(/[a-z0-9]+(?:-[a-z0-9]+)+/g) ?? []).filter((token) => allowed.has(token))
      const at = a + 1 + (paragraph.slice(0, decide[0].start).match(/\n/g) ?? []).length
      const sentence = paragraph.slice(Math.max(0, paragraph.lastIndexOf('\n', decide[0].start) + 1), (paragraph.indexOf('\n', decide[0].start) + 1 || paragraph.length + 1) - 1).trim().slice(0, 160)
      if (scopes.length && scopes.every((scope) => !productScopes.has(scope))) { asks.push({ where: `${pkg} 報告 ${label}:${at}`, text: sentence, ok: true, why: `不是產品取捨(${[...new Set(scopes)].join('、')}),照列不擋` }); continue }
      const why = stanceRefProblem(paragraph, files)
      asks.push({ where: `${pkg} 報告 ${label}:${at}`, text: sentence, ok: why === null, why })
    }
  }
  const problems = asks.filter((x) => !x.ok && x.blocking).map((x) => `${x.where} 標了要問 user:${x.why} —— 轉給 user 之前先查 DS 既有立場(propose-options 技能「原 Sub-rule 8」:待決題先 grep DS 既有裁示,立場外的不問、照立場收掉);查得到就照立場收掉、拿掉 askUser,真收不掉才寫出立場的 檔:行 與兩邊各自的畫面變化`)
  const logs = [`請 user 決定的 ${asks.length} 件(草稿 askUser 擋、報告句子只列):${asks.length ? '' : '沒有'}`, ...asks.map((x) => `  ${x.ok ? '✓' : x.blocking ? '✗' : '⚠'} ${x.where}「${x.text.slice(0, 60)}」${x.ok ? (x.why ? `:${x.why}` : ':立場與理由都寫了') : x.blocking ? '' : `:${x.why}(轉給 user 前照 Mechanism 13 寫 DS 查過與它改的規格)`}`)]
  return { problems, logs, asks }
}

/** 同 reportTrackingCheck,儀器失效也併成問題(前綴「儀器失效」)—— 給只要一份清單的呼叫端。 */
export function reportTrackingProblems(reportText, raw, label = 'report') {
  const r = reportTrackingCheck(reportText, raw, label)
  return [...r.instrument.map((m) => `儀器失效 ${m}`), ...r.problems]
}

/**
 * 合回點(--apply)的報告關:--check-draft --report 只在有人記得帶時才跑,這裡是強制點(交件時規格核對報告還不存在,所以只在合回強制)。
 * manifest 每份要套的草稿二擇一:report(該包規格核對報告的路徑,可多份)或 noReport(理由)。都沒寫 → 紅並指名那份草稿;
 * 有報告 → 逐份對這份草稿跑同一支 reportTrackingCheck(紅照舊指名行號;沒寫「記追蹤 N 條」= 儀器失效)。純函式:報告內容由呼叫端讀好傳進來。
 * 回 { problems, logs, instrument }(instrument = 有一份報告儀器失效,呼叫端回 exit 2;沒有報告的兩種情況不帶這欄)。
 */
export function manifestReportProblems({ pkg, raw, noReport = null, reports = [] }) {
  if (reports.length) {
    const checks = reports.map(({ label, text }) => reportTrackingCheck(text, raw, label))
    return {
      problems: checks.flatMap((c) => [...c.instrument.map((m) => `${pkg} 報告 儀器失效 ${m}`), ...c.problems.map((p) => `${pkg} 報告 ${p}`)]),
      instrument: checks.some((c) => c.instrument.length),
      logs: checks.map((c, i) => `報告 ${pkg} ${reports[i].label}:宣告 ${c.declared ?? '(沒寫)'} 條、標記行 ${c.marked} 行`),
    }
  }
  if (typeof noReport === 'string' && noReport.trim()) return { problems: [], logs: [`不對報告 ${pkg}:${noReport}`] }
  return { problems: [`${pkg}:manifest 這一份沒寫 report(規格核對報告的路徑,可多份)也沒寫 noReport(理由)—— 報告標「${TRACKING_MARK}」的每條要寫草稿裡的編號,合回點逐行對(work-process.md「每一包」第 6 點)`], logs: [] }
}

/** 畫面問答的題目住處(題數也讀這裡,不在程式裡另寫一份):visual-audit 技能的這一段,「<n>. …」一行一題。 */
const SCREEN_QUESTIONS_PATH = 'packages/design-system/ds-canonical/skills/visual-audit/SKILL.md'
const SCREEN_QUESTIONS_HEADING = '### 改到的畫面:照問法親手操作(看圖之外)'
/** 那一段的題號清單(純函式);找不到那一段、題號不是從 1 連續 → 空陣列(讀者報儀器失效,不當成沒有題目)。 */
export function screenQuestionNumbers(skillText) {
  const lines = String(skillText ?? '').split('\n')
  const from = lines.findIndex((line) => line.trim() === SCREEN_QUESTIONS_HEADING)
  if (from < 0) return []
  const end = lines.findIndex((line, i) => i > from && /^#{1,6} /.test(line))
  const numbers = lines.slice(from + 1, end < 0 ? undefined : end).map((line) => /^(\d+)\. /.exec(line)?.[1]).filter(Boolean).map(Number)
  return numbers.every((n, i) => n === i + 1) ? numbers : []
}
const SCREEN_MARK_RE = /^[\s#>*-]*畫面問答\s*[:\uFF1A]\s*(.+?)[\s*]*$/
/** 答案後面可以接任何標點(半形、全形、破折號都算);直接接字的(「沒事件」)不算答案 */
const SCREEN_ANSWER_RE = /^\s*(?:[-*]\s+)?\|?\s*(\d+)\s*[.、|]\s*\**(沒事|不合理|量不到|不適用)\**(?![\p{L}\p{N}])(.*)$/u
const IMAGE_REF_RE = /[^\s|`「」()()]+\.(?:png|jpe?g|webp|gif)\b/i
const SPEC_REF_RE = /[\w@./-]+\.(?:md|mdx|tsx?|css|mjs):\d+/
/**
 * 核對者有沒有逐題記下畫面問答(純函式;--apply 的強制點,BL-1076)。性質(逐字,visual-audit 技能):「每個畫面十題逐題記「沒事 / 不合理(附圖、附規格 檔:行)/ 量不到 / 不適用」,不留空」。
 * components = 這一包改到、看得見的元件資料夾名;visible = 有沒有改到看得見的檔(只改全站檔時 components 空、仍要至少一個畫面);questions = screenQuestionNumbers。
 * 判得到的是「有沒有記、記全了沒」;判不到的:畫面列得全不全(只要求每個元件至少點名一次)、答得對不對 —— 那是核對的人的事。程式碼框裡的不算。
 */
export function screenQuestionProblems({ visible, components = [], reports = [], questions }) {
  if (!visible) return { problems: [], screens: 0 }
  const format = `格式:每個畫面一行「畫面問答:<畫面,寫出元件資料夾名>」,下面每題一行「<題號>. <沒事|不合理|量不到|不適用> <說明>」;題目 → ${SCREEN_QUESTIONS_PATH}「${SCREEN_QUESTIONS_HEADING.slice(4)}」`
  if (!questions?.length) return { problems: [`儀器失效 讀不到畫面問答的題目(${SCREEN_QUESTIONS_PATH}「${SCREEN_QUESTIONS_HEADING}」)—— 沒比到不是通過`], instrument: true, screens: 0 }
  const problems = []
  const screens = []
  for (const { label, text } of reports) {
    let fenced = false
    let screen = null
    String(text).split('\n').forEach((line, i) => {
      if (/^\s*(```|~~~)/.test(line)) { fenced = !fenced; return }
      if (fenced) return
      const mark = SCREEN_MARK_RE.exec(line)
      if (mark) { screen = { where: `${label}:${i + 1}`, name: mark[1], answers: new Map() }; screens.push(screen); return }
      if (/^#{1,6} /.test(line)) { screen = null; return }
      const row = screen && SCREEN_ANSWER_RE.exec(line)
      if (!row) return
      const n = Number(row[1])
      if (!questions.includes(n)) { problems.push(`${label}:${i + 1} 畫面「${screen.name}」寫了第 ${n} 題,題目只有 1–${questions.length}`); return }
      if (screen.answers.has(n)) { problems.push(`${label}:${i + 1} 畫面「${screen.name}」第 ${n} 題寫了兩次 —— 一題只留一個答案`); return }
      screen.answers.set(n, row[2])
      const lacks = row[2] === '不合理' ? [IMAGE_REF_RE.test(row[3]) ? null : '圖檔名', SPEC_REF_RE.test(row[3]) ? null : '規格 檔:行'].filter(Boolean) : []
      if (lacks.length) problems.push(`${label}:${i + 1} 畫面「${screen.name}」第 ${n} 題判不合理,沒附${lacks.join('、')}`)
    })
  }
  for (const s of screens) {
    const missing = questions.filter((n) => !s.answers.has(n))
    if (missing.length) problems.push(`${s.where} 畫面「${s.name}」第 ${missing.join('、')} 題沒有答案(不留空;看不到寫「量不到」)`)
  }
  const named = (dir) => screens.some((s) => new RegExp(`(?<![A-Za-z0-9])${dir}(?![A-Za-z0-9])`, 'i').test(s.name))
  const unseen = components.filter((dir) => !named(dir))
  if (unseen.length) problems.push(`改到看得見的元件 ${unseen.join('、')},核對報告沒有它的畫面問答 —— ${format}`)
  else if (!screens.length) problems.push(`改到看得見的全站檔,核對報告沒有任何畫面問答 —— ${format}`)
  return { problems, screens: screens.length }
}

// 同族(holistic S3):比的是「碰到哪些檔」的交集,不比 rootCause 字串(自由字串會讓同根因閘失效)。
const PATH_TOKEN_RE = /[\w@.-]+(?:\/[\w@.-]+)+|[\w.-]+\.(?:mjs|cjs|js|ts|tsx|json|md|yml|yaml|sh|css)\b/g
/** 一項碰到的 repo 檔(純函式):title / suggestion / evidence / parts / quoteCoverage 文字裡寫到、而且是 repo 追蹤的檔。 */
export function itemPaths(item, tracked) {
  const texts = [item?.title, item?.suggestion, ...(item?.evidence ?? []), ...(item?.parts ?? []).map((part) => part?.text), ...(item?.quoteCoverage ?? []).flatMap((row) => (row?.landed ?? []).map((landing) => landing?.at))]
  const out = new Set()
  for (const text of texts) for (const token of String(text ?? '').match(PATH_TOKEN_RE) ?? []) {
    const path = token.replace(/:\d+(?:[–-]\d+)?$/, '').replace(/[.,;:]+$/, '')
    if (tracked.has(path)) out.add(path)
  }
  return out
}
/**
 * 新項的同族判定(純函式;空 = 符合)。newItems 每一項碰到的檔與未結項(以及 others = 別份草稿 [{ pkg, raw }] 的新項)有交集 → 要寫 familyOf(併進那一項)
 * 或 notFamily(不是同族的理由)。familyOf 兩種寫法:正本的未結項 "BL-###";同族還沒有號碼、別包草稿裡有佔號 → "<包名>:BL-NEW-<n>"(合回取號後併進去)。
 * 同族已被別包修掉、哪裡都沒有號碼:修掉的那一處涵蓋了這一處 → 不開這一項;沒涵蓋 → 這一項就是這一族唯一的未結項,寫 notFamily 並在證據引那次修正。回 { problems, logs }。
 */
export const FAMILY_DRAFT_RE = /^([\w-]+):(BL-NEW-\d+)$/
export function familyProblems(newItems, { openItems = [], others = [], tracked }) {
  const problems = []
  const logs = []
  const openById = new Map(openItems.map((item) => [item.id, item]))
  const otherNew = others.flatMap(({ pkg, raw }) => (raw?.newItems ?? []).filter((item) => item.familyOf === undefined && (item.status === undefined || OPEN.has(item.status))).map((item) => ({ ...item, id: `${pkg}:${item.id}` })))
  for (const item of newItems ?? []) {
    const where = `newItems ${item.id}`
    if (item.familyOf !== undefined) {
      if (item.notFamily !== undefined) problems.push(`${where}:familyOf 與 notFamily 只能寫一個`)
      const draftRef = FAMILY_DRAFT_RE.exec(String(item.familyOf))
      if (draftRef) { if (!otherNew.some((other) => other.id === item.familyOf)) problems.push(`${where}:familyOf ${item.familyOf} 不是別包草稿裡的未結新項(交件時用 --others 帶那份草稿;合回時要在同一份 manifest)`) }
      else if (!openById.has(item.familyOf)) problems.push(`${where}:familyOf ${item.familyOf} 不是未結項 —— 同族要併進還沒做完的那一項(別包草稿的佔號寫 <包名>:BL-NEW-<n>)`)
      continue
    }
    const mine = itemPaths(item, tracked)
    const overlaps = [...openItems, ...otherNew].map((other) => ({ id: other.id, shared: [...itemPaths(other, tracked)].filter((path) => mine.has(path)) })).filter((entry) => entry.shared.length)
    if (typeof item.notFamily === 'string' && item.notFamily.trim().length >= 4) { if (overlaps.length) logs.push(`${where} 與 ${overlaps.map((entry) => entry.id).join('、')} 碰到同一批檔,寫了不是同族:${item.notFamily}`); continue }
    if (overlaps.length) problems.push(`${where}:跟 ${overlaps.map((entry) => `${entry.id}(${entry.shared.slice(0, 3).join('、')}${entry.shared.length > 3 ? '…' : ''})`).join('、')} 碰到同一批檔 —— 同族寫 familyOf: "BL-###"(內容併成那一項的證據,不另開),不是寫 notFamily: "<理由>"`)
    else if (item.notFamily === undefined) problems.push(`${where}:沒寫 familyOf / notFamily —— 開新項前先查同族:沒有交集也寫 notFamily: "<理由>"`)
  }
  return { problems, logs }
}

/**
 * 一列(或一段)的落地處改動是不是「本包搬動了被引用的段落」(純函式;正本直接改的分辨 itemsDirectEditProblems 與 --apply-landing 的
 * landingUpdates 共用這一支,0.1.0-beta.167 規格核對 (f):兩邊原本各自整列判、方向相反、量的性質也不同)。
 * 以「檔 + 錨點句」(不看行號)比新舊兩組落地處,逐處判:
 *   拿掉的每一處:舊檔在這一包的改動清單,**而且**舊句在 head 的原檔已經不在(段落真的搬走)—— 缺一 → 紅;
 *   新增的處數多於拿掉的(含只新增、沒拿掉)→ 紅:新增落地處走草稿,例外只限搬;
 *   同一處只有行號變:那個檔這一包有動才放行(檔沒動,行號提示偏了也不紅,不必改)。
 * 處的順序不算改動。changed = 改動清單(陣列;null = 量不到 → 紅);oldStillThere(landing) = 舊句還在 head 原檔(沒給 = 量不到 → 紅)。
 * 回每一處的問題字串陣列(空 = 是搬段落)。
 */
export function landingMoveProblems(oldLanded, newLanded, { changed = null, oldStillThere = null } = {}) {
  const fileOf = (landing) => String(landing.at).split(':')[0]
  const keyOf = (landing) => `${fileOf(landing)}\u0000${landing.anchor}`
  const short = (landing) => `${landing.at}「${String(landing.anchor).slice(0, 30)}」`
  const before = new Map((oldLanded ?? []).map((landing) => [keyOf(landing), landing]))
  const after = new Map((newLanded ?? []).map((landing) => [keyOf(landing), landing]))
  const removed = [...before].filter(([key]) => !after.has(key)).map(([, landing]) => landing)
  const added = [...after].filter(([key]) => !before.has(key)).map(([, landing]) => landing)
  const rehinted = [...after].filter(([key, landing]) => before.has(key) && before.get(key).at !== landing.at).map(([key, landing]) => [before.get(key), landing])
  const problems = []
  if (!Array.isArray(changed)) return ['量不到這一包改到哪些檔 —— 量不到不是搬段落']
  for (const landing of removed) {
    if (!changed.includes(fileOf(landing))) problems.push(`拿掉 ${short(landing)},但 ${fileOf(landing)} 這一包沒有動 —— 不是搬段落`)
    else if (typeof oldStillThere !== 'function') problems.push(`拿掉 ${short(landing)}:量不到舊句還在不在原檔 —— 量不到不是搬段落`)
    else if (oldStillThere(landing)) problems.push(`拿掉 ${short(landing)},但那一句還在 ${fileOf(landing)} —— 段落沒有搬走(改指別句走草稿)`)
  }
  if (added.length > removed.length) problems.push(`新增 ${added.length - removed.length} 處落地處(拿掉 ${removed.length} 處、新增 ${added.length} 處:${added.map(short).join('、')})—— 新增走草稿,例外只限搬段落`)
  for (const [old, landing] of rehinted) if (!changed.includes(fileOf(landing))) problems.push(`只改了行號 ${old.at} → ${landing.at},但 ${fileOf(landing)} 這一包沒有動 —— 行號提示偏了也不紅,不必改;要改走草稿`)
  return problems
}

/**
 * 包直接改了 items.json 的哪些地方不合「只交草稿」(純函式;C4)。例外只有一種:本包搬動了被引用的段落,同一個 commit 更新指向它的落地處 ——
 * 已落地(landed)的列 / 段,落地處(at / anchor)改了,而且逐處過 landingMoveProblems(與 --apply-landing 同一支)。其餘任何差異 → 紅並指名。
 * 新落地處驗不驗得過由 backlog.mjs quoteCoverageProblems 判(pre-commit 與 CI 同一支),這裡只判「改的是不是搬段落那一種」。
 * oldStillThere(landing) = 舊句還在這一包 head 的原檔(呼叫端讀 head;沒給 = 量不到 → 有改落地處就紅)。
 */
export function itemsDirectEditProblems(baseDoc, headDoc, changed, { oldStillThere = null } = {}) {
  const problems = []
  const moved = []
  const landedKey = (unit) => JSON.stringify(unit.landed ?? [])
  const strip = (item) => ({ ...item, quoteCoverage: (item.quoteCoverage ?? []).map((row) => ({ ...row, ...(row.state === 'landed' ? { landed: '<landed>' } : {}), ...(row.parts ? { parts: row.parts.map((part) => (part.state === 'landed' ? { ...part, landed: '<landed>' } : part)) } : {}) })) })
  const baseById = new Map(baseDoc.items.map((item) => [item.id, item]))
  const headById = new Map(headDoc.items.map((item) => [item.id, item]))
  const { items: _b, ...baseRest } = baseDoc
  const { items: _h, ...headRest } = headDoc
  if (!isDeepStrictEqual(baseRest, headRest)) problems.push(`${ITEMS_PATH} 頂層欄位(items 以外)改了 —— 只交草稿`)
  for (const id of new Set([...baseById.keys(), ...headById.keys()])) {
    const before = baseById.get(id)
    const after = headById.get(id)
    if (!before || !after) { problems.push(`${ITEMS_PATH} ${id} ${before ? '被拿掉' : '直接新增'}了 —— 新項寫草稿 newItems、狀態改動寫草稿 backlog`); continue }
    if (!isDeepStrictEqual(strip(before), strip(after))) { problems.push(`${ITEMS_PATH} ${id} 直接改了落地處以外的欄位 —— 只交草稿(例外只限本包搬動被引用段落時更新指向它的落地處)`); continue }
    ;(after.quoteCoverage ?? []).forEach((row, index) => {
      const units = row.parts ? row.parts.map((part, k) => [part, before.quoteCoverage[index].parts[k], `列 ${index} 段 ${k}`]) : [[row, before.quoteCoverage[index], `列 ${index}`]]
      for (const [unit, old, label] of units) {
        if (unit.state !== 'landed' || landedKey(unit) === landedKey(old)) continue
        const why = landingMoveProblems(old.landed, unit.landed, { changed, oldStillThere })
        if (why.length) problems.push(...why.map((w) => `${ITEMS_PATH} ${id} ${label}:${w}(只交草稿)`))
        else moved.push(`${id} ${label}:${(old.landed ?? []).map((landing) => landing.at).join('、')} → ${(unit.landed ?? []).map((landing) => landing.at).join('、')}`)
      }
    })
  }
  return { problems, moved }
}
const readDocAt = (repo, rev, path) => { const r = git(repo, ['show', `${rev}:${path}`]); if (!r.ok) return null; try { return JSON.parse(r.out) } catch { return null } }

/**
 * 帳本 paths、--apply-landing、--overlap 共用的改動清單:from → to 改到的檔(to 不給 = 到工作樹;from 可以寫 A...B),跟 CI release-notes-coverage 同一套 git 參數(release-notes-coverage-invariant.mjs 的 changedSince /
 * changedBetween):--no-renames 改名拆成刪 + 增、新舊兩個路徑都列;-z 檔名原樣(非 ASCII 不被 core.quotePath 跳脫)。不直接 import 那支:changedBetween
 * 沒有匯出、changedSince 比的是工作樹,而且那支的匯入鏈帶進整個 release-orchestrator;兩邊一致由 --selftest 在同一個臨時 repo 比 changedSince 的輸出守。
 * changedPathsOfDraft 不用這一支:它(consumerImpact 等)照舊用預設的改名偵測 —— 換成這一套,內容定址檔(product-template/blobs)換新時被刪的舊檔
 * 也會被要求寫 consumerImpact,這一版 15 份已交件的草稿會新紅(0.1.0-beta.168 包 gapfmt 規格核對 r1 必修 1 的呼叫端判定)。回 { paths } 或 { error }。
 */
export function changedFilesBetween(repo, from, to = null) {
  const r = git(repo, ['diff', '--name-only', '--no-renames', '-z', from, ...(to ? [to] : []), '--'])
  return r.ok ? { paths: r.out.split('\0').filter(Boolean) } : { error: r.err.trim().slice(0, 120) }
}
/** 這一包改到的 repo 路徑:收據 localChecks 的 base..head(base 是 head 的祖先由 localChecksProblems 驗)。量不到回 { error }。 */
/**
 * 這一包改到哪些檔(consumerImpact、計畫檔待填字樣、正本直接改的判定都吃這一份)。來源:草稿 changedRange { base, head }
 *(收據由合回點 PR CI 取代時用;base = 這一包最後合進來的整合分支 commit、head = 這一包的 HEAD,各 40 碼),沒寫就用 localChecks 的 base / head。
 * 交件:head 要是這個工作樹的 HEAD;合回(apply):head 要已合進來。base 要是 head 的祖先。回 { paths, base, head } 或 { error }(量不到不是沒碰到)。
 */
export function changedPathsOfDraft(repo, raw, { apply = false } = {}) {
  const lc = raw?.localChecks
  const range = raw?.changedRange ?? (lc?.base || lc?.head ? { base: lc.base, head: lc.head } : null)
  const from = raw?.changedRange ? 'changedRange' : 'localChecks'
  if (!range) return { error: '沒有 changedRange(或 localChecks)的 base / head,量不到這一包改到哪些檔 —— 量不到不是沒碰到;草稿寫 changedRange: { base: <這一包最後合進來的整合分支 commit>, head: <這一包的 HEAD> }(各 40 碼)' }
  if (!/^[0-9a-f]{40}$/.test(range.base ?? '') || !/^[0-9a-f]{40}$/.test(range.head ?? '')) return { error: `${from} 的 base / head 要各是 40 碼 commit,量不到這一包改到哪些檔 —— 量不到不是沒碰到` }
  // 沒有那個 commit 時 merge-base 也不成功:先說讀不到,不說成「還沒合進來」「不是祖先」
  const unreadable = [range.head, range.base].find((sha) => !git(repo, ['cat-file', '-e', `${sha}^{commit}`]).ok)
  if (unreadable) return { error: `${from} 的 commit ${unreadable.slice(0, 8)} 這份工作樹讀不到(先 git fetch,或查編號有沒有寫錯)` }
  if (!apply) {
    const now = git(repo, ['rev-parse', 'HEAD'])
    if (!now.ok || now.out.trim() !== range.head) return { error: `${from}.head ${range.head.slice(0, 8)} 不是這個工作樹的 HEAD(${now.out.trim().slice(0, 8) || '讀不到'})—— 在這一包最後一個 commit 重寫` }
  } else if (!git(repo, ['merge-base', '--is-ancestor', range.head, 'HEAD']).ok) return { error: `${from}.head ${range.head.slice(0, 8)} 還沒合進來 —— 先合這一包再套草稿` }
  if (!git(repo, ['merge-base', '--is-ancestor', range.base, range.head]).ok) return { error: `${from}.base ${range.base.slice(0, 8)} 不是 head ${range.head.slice(0, 8)} 的祖先 —— base 寫這一包最後合進來的整合分支 commit` }
  const r = git(repo, ['diff', '--name-only', '-z', range.base, range.head])
  if (!r.ok) return { error: `git diff ${range.base.slice(0, 8)} ${range.head.slice(0, 8)} 失敗:${r.err.trim().slice(0, 120)}` }
  return { paths: r.out.split('\0').filter(Boolean), base: range.base, head: range.head }
}
/**
 * 草稿帳本條目的 paths 對得到改過的檔(純函式;回 { problems, logs },problems 空 = 符合)。判法 = ledger.mjs 的 pathCovers
 *(資料夾以 / 結尾才算前綴,否則當檔名全等比;CI release-notes-coverage「寫了卻沒改」同一支)。
 * 錨:0.1.0-beta.168 placeholder 草稿三個資料夾路徑沒加結尾斜線,交件沒抓到,合回點 168-mp40 推上去 CI 才紅 3 筆。
 * dsChanges 每一條新寫的 path 兩段判:(1) changed = 這一包 base..head 改到的檔;(2) 涵蓋不到再比 releaseChanged() = { tag, files }:
 * 上一個發布 tag → 這一包 head 改過的檔(CI 的同一個基準;補登別包漏登記的檔屬這一段,只記一行)。合回時別包才帶進來的檔不在這兩段裡、不算。
 * 兩段清單都由呼叫端用 changedFilesBetween 取(跟 CI changedSince 同一套 --no-renames -z:改名的舊路徑算改過、非 ASCII 檔名原樣)。
 * releaseChanged() 回 null(讀不到 tag)= 只比 (1),紅的訊息寫明。帳本 section(這一版那一節)已有同一條(內容相同或同 id)而且那個 path
 * 原本就在 → 照抄既有登記,不判。isDir(path) = path 在 head 是資料夾 → 訊息指明要以 / 結尾;其餘 → 路徑寫錯。
 */
export function draftLedgerPathProblems(dsChanges, changed, { section = {}, isDir = () => false, releaseChanged = () => null } = {}) {
  const problems = []
  const logs = []
  for (const [i, change] of (dsChanges ?? []).entries()) {
    const entry = change?.entry
    if (!entry || !Array.isArray(entry.paths)) continue
    const list = section[change.section] ?? []
    const existing = list.find((x) => isDeepStrictEqual(x, entry)) ?? (entry.id ? list.find((x) => x.id === entry.id) : undefined)
    const kept = new Set(existing?.paths ?? [])
    for (const path of entry.paths) {
      if (typeof path !== 'string' || kept.has(path) || changed.some((file) => pathCovers(path, file))) continue
      const where = `dsChanges[${i}](${change.section} ${entryLabel(entry)}) paths「${path}」`
      const release = releaseChanged()
      if (release?.files.some((file) => pathCovers(path, file))) { logs.push(`${where}:不在這一包 base..head,涵蓋的是 ${release.tag} 之後已在這一包基底上的改動(補登),CI 照過`); continue }
      const scope = release ? `這一包 base..head 與 ${release.tag} 之後改過的任何檔` : '這一包 base..head 改到的任何檔(讀不到上一個發布 tag,只比了這一段)'
      problems.push(!path.endsWith('/') && isDir(path)
        ? `${where}:是資料夾卻沒以 / 結尾 —— pathCovers 把它當檔名全等比,涵蓋不到${scope}(CI release-notes-coverage 會紅「寫了卻沒改」);資料夾要以 / 結尾,改成「${path}/」`
        : `${where}:涵蓋不到${scope} —— 路徑寫錯,或那裡沒改(CI release-notes-coverage 會紅「寫了卻沒改」)`)
    }
  }
  return { problems, logs }
}
/**
 * 逐狀態對照收據(BL-509 (2);work-process.md「每一包」第 1 點;只在交件 --check-draft 驗 —— 收據檔在實作者的暫存區,合回時不一定讀得到)。
 * 觸發 = 這一包改到的「預覽看得見」的檔(scripts/tools/release-orchestrator.mjs PRODUCT_VISIBLE,發版同意綁的同一份,不另立清單),
 * 扣掉範例檔(*.stories.* / *.mdx:改範例本身就是要改畫面,由成品頁與規格核對看)與只改註解 / 空白的檔(lib/mutant-list-changes.mjs changedCode;讀不懂就當有改)。
 * 觸發了:草稿 stateCompare 至少一份收據;每份收據過 scripts/tools/state-compare.mjs receiptProblems(兩份建置都是乾淨的 commit、淺深色、
 * 靜止 / 滑過 / 點擊 / 鍵盤焦點四種格都有、每處差異寫了原因、沒有拍不到的格),而且起點建置裡每支觸發的檔 = changed.base 那一版、
 * 修後建置裡 = changed.head 那一版(git blob 相同;之後只改了看不見的檔不用重拍,改了看得見的就要重拍);
 * 改到 packages/<pkg>/src/(components|patterns)/<資料夾>/ 的,收據的範例(storyFiles)要有一則出自同一個資料夾。
 * 新元件(起點沒有那個資料夾,也不是改名來的)沒有改前可比:不要收據,要 head 的範例在 CI 逐則打開的清單裡(newComponentDirs)。
 * 沒觸發但寫了 stateCompare:照樣驗收據本身(寫了就要對)。回 { problems, logs, triggered }。
 * deps 可注入(--selftest 用);預設現場 import(只有交件這一條路徑要用到,不拖慢其他模式)。
 */
const COMPONENT_DIR_RE = /^(packages\/[^/]+\/src\/(?:components|patterns)\/[^/]+)\//
const componentDirOf = (path) => COMPONENT_DIR_RE.exec(path)?.[1] ?? null
/** 範例檔的 title → Storybook 的 id 前半(storybook/internal/csf 的 sanitize 同一套:標點換 -、連續的收成一個、頭尾去掉)。 */
const storyIdPrefix = (title) => title.toLowerCase().replace(/[ ’–—―′¿'`~!@#$%^&*()_|+\-=?;:",.<>{}[\]\\/]/gu, '-').replace(/-+/g, '-').replace(/^-+|-+$/g, '')
/**
 * 這一包新加的元件資料夾(沒有改前可比,不要改前改後的對照)。性質(逐字):起點 commit 的畫面裡沒有這個元件。
 * 起點沒有那個資料夾還不夠:改名也長這樣,而改名的元件在起點有畫面、要照舊對照。所以資料夾是「新」要同時成立 ——
 *   起點 commit 的 git 樹沒有那個資料夾;沒有一支檔是從別的地方改名來的(git diff --find-renames);
 *   這個範圍裡沒有別的元件資料夾整個消失(改名時改掉超過一半的字,改名偵測認不出來)。
 * 新資料夾要有修後的範例證據:head 那一版的範例檔,它的 title 對得到 infra/governance/baseline/a11y-baseline.json 的範例 id
 *(必過的瀏覽器檢查在 PR CI 逐則打開的那一份清單)。回 { added: Map<資料夾, 範例 id 數>(0 = 沒有證據,problems 有一條), problems }。
 */
export function newComponentDirs({ repo, changed }) {
  const added = new Map()
  const problems = []
  const treeHas = (rev, dir) => { const r = git(repo, ['ls-tree', '-z', rev, dir]); return r.ok ? r.out.length > 0 : null }
  const candidates = [...new Set(changed.paths.map(componentDirOf).filter(Boolean))].filter((dir) => treeHas(changed.base, dir) === false && treeHas(changed.head, dir))
  if (!candidates.length) return { added, problems }
  const rows = git(repo, ['diff', '--name-status', '--find-renames', '-z', changed.base, changed.head])
  if (!rows.ok) return { added, problems: [`stateCompare:讀不到這個範圍的改名(${rows.err.trim().slice(0, 80)}),分不出新元件與改名`] }
  const renamed = new Map() // 新路徑 → 舊路徑
  const cells = rows.out.split('\0')
  for (let i = 0; i < cells.length - 1;) { if (/^[RC]/.test(cells[i])) { if (cells[i][0] === 'R') renamed.set(cells[i + 2], cells[i + 1]); i += 3 } else i += 2 }
  const all = changedFilesBetween(repo, changed.base, changed.head)
  const gone = [...new Set((all.paths ?? []).map(componentDirOf).filter(Boolean))].filter((dir) => treeHas(changed.base, dir) && treeHas(changed.head, dir) === false)
  let ids = null
  for (const dir of candidates) {
    const from = [...renamed].find(([to]) => componentDirOf(to) === dir)
    if (from) { problems.push(`stateCompare:${dir}/ 不是新元件,${from[0]} 是從 ${from[1]} 改名來的 —— 起點有它的畫面,照舊附逐狀態對照收據`); continue }
    if (gone.length) { problems.push(`stateCompare:${dir}/ 在起點沒有,同一個範圍裡 ${gone.join('、')}/ 整個消失 —— 分不出是新元件還是改名,照舊附逐狀態對照收據(真的是兩件事就分兩包交)`); continue }
    if (ids === null) { const r = git(repo, ['show', `${changed.head}:infra/governance/baseline/a11y-baseline.json`]); try { ids = r.ok ? JSON.parse(r.out)._meta?.storyIds ?? [] : [] } catch { ids = [] } }
    const files = git(repo, ['ls-tree', '-r', '-z', '--name-only', changed.head, `${dir}/`]).out.split('\0').filter((path) => /\.stories\.[cm]?[jt]sx?$/.test(path))
    const prefixes = files.map((path) => /\btitle:\s*(['"`])(.+?)\1/.exec(git(repo, ['show', `${changed.head}:${path}`]).out)?.[2]).filter(Boolean).map((title) => `${storyIdPrefix(title)}--`)
    const listed = ids.filter((id) => prefixes.some((prefix) => id.startsWith(prefix))).length
    if (!listed) {
      problems.push(`stateCompare:${dir}/ 是新元件(起點沒有這個資料夾),沒有改前可比,但找不到修後的範例證據 —— ${files.length ? `${files.length} 支範例檔的範例都不在 infra/governance/baseline/a11y-baseline.json(CI 逐則打開的清單);重生那份基線` : '資料夾裡沒有範例檔(*.stories.tsx)'}`)
    }
    added.set(dir, listed)
  }
  return { added, problems }
}
/**
 * 全站性的檔(套件入口、內建字串)這次只替新元件加東西:-U0 差異沒有拿掉任何一行,而且加的字去掉註解後只剩
 * 「從新元件資料夾 re-export」或「以新元件資料夾名(kebab-case)為 key 的一層字串」。多加任何別的字 = 不算,照舊要收據。
 */
function onlyServesNewDirs({ repo, changed, path, dirs, strip }) {
  if (!dirs.size || !/\.ts$/.test(path)) return false
  const r = git(repo, ['diff', '-U0', '--no-renames', '--no-color', '--no-ext-diff', changed.base, changed.head, '--', path])
  if (!r.ok) return false
  const body = r.out.split('\n').filter((line) => /^[-+]/.test(line) && !/^(?:---|\+\+\+) /.test(line))
  if (!body.length || body.some((line) => line.startsWith('-'))) return false
  const esc = (text) => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
  let text = strip(body.map((line) => line.slice(1)).join('\n'))
  for (const dir of dirs) {
    const [root, name] = [dir.slice(0, dir.indexOf('/src/') + 5), dir.slice(dir.lastIndexOf('/') + 1)]
    if (path === `${root}index.ts`) text = text.replace(new RegExp(`export\\s+(?:type\\s+)?(?:\\{[^{}]*\\}|\\*)\\s*from\\s*(['"])\\./${esc(dir.slice(root.length))}(?:/[^'"]*)?\\1;?`, 'g'), '')
    if (path.startsWith(`${root}lib/i18n/`)) text = text.replace(new RegExp(`(['"]?)${esc(name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase())}\\1\\s*:\\s*\\{[^{}]*\\}[,;]?`, 'g'), '')
  }
  return !text.trim()
}
/**
 * 這一包改到、要逐狀態對照的檔(stateCompareProblems 與 stateCompareSummary 同一套觸發;deps = loadStateCompareDeps 的 productVisible / strip)。
 * 新元件的資料夾與只替它加東西的全站檔沒有改前可比,不列進 triggered。回 { triggered, added, problems }(added / problems 見 newComponentDirs)。
 */
function stateCompareTriggered({ repo, changed, productVisible, strip }) {
  const show = (rev, path) => { const r = git(repo, ['show', `${rev}:${path}`]); return r.ok ? r.out : null }
  const isTarget = (path) => productVisible.some((re) => re.test(path)) && !/\.stories\.[cm]?[jt]sx?$|\.mdx$/.test(path)
  const visible = changed.paths.filter(isTarget).filter((path) => {
    const a = show(changed.base, path)
    const b = show(changed.head, path)
    if (a === null || b === null) return true // 新增 / 刪掉的檔一定看得見
    return changedCode(a, b, path)?.length !== 0
  })
  const { added, problems } = newComponentDirs({ repo, changed: { ...changed, paths: visible } })
  const dirs = new Set(added.keys())
  return { triggered: visible.filter((path) => !dirs.has(componentDirOf(path)) && !onlyServesNewDirs({ repo, changed, path, dirs, strip })), added, problems }
}
export async function stateCompareProblems({ repo, raw, changed, draftDir, deps = null }) {
  const { productVisible, strip, receiptCheck, receiptNotes } = deps ?? await loadStateCompareDeps()
  const logs = []
  const problems = []
  const blob = (rev, path) => { const r = git(repo, ['rev-parse', '--verify', '--quiet', `${rev}:${path}`]); return r.ok ? r.out.trim() : '(沒有這支檔)' }
  const { triggered, added, problems: fresh } = stateCompareTriggered({ repo, changed, productVisible, strip })
  problems.push(...fresh)
  for (const [dir, count] of added) if (count) logs.push(`stateCompare:${dir}/ 是新元件(起點 ${changed.base.slice(0, 8)} 沒有這個資料夾),沒有改前可比,不用逐狀態對照收據;修後 ${count} 則範例在 CI 逐則打開的清單裡`)
  const entries = raw.stateCompare ?? []
  if (!triggered.length && !entries.length) return { problems, logs, triggered }
  const named = triggered.slice(0, 5).join('、') + (triggered.length > 5 ? ` 等 ${triggered.length} 支` : '')
  if (!entries.length) {
    problems.push(`stateCompare:改到預覽看得見的元件原始碼(${named})卻沒附逐狀態對照收據 —— 起點(changedRange.base)與修後(HEAD)各建一份 Storybook,node scripts/tools/state-compare.mjs --shoot 各拍一次、--diff 寫收據,草稿 stateCompare 列收據路徑(work-process.md「每一包」第 1 點)`)
    return { problems, logs, triggered }
  }
  const short = (sha) => String(sha ?? '').slice(0, 8)
  const coveredDirs = new Set()
  for (const [i, entry] of entries.entries()) {
    const label = `stateCompare[${i}](${entry.receipt})`
    const path = resolve(draftDir, entry.receipt)
    let receipt
    try { receipt = JSON.parse(readFileSync(path, 'utf8')) } catch (e) { problems.push(`${label}:讀不到收據(${e.message.slice(0, 80)})—— 量不到不是相同`); continue }
    const own = receiptCheck(receipt)
    problems.push(...own.map((p) => `${label}:${p}`))
    logs.push(...(receiptNotes?.(receipt) ?? []).map((note) => `${label}:${note}`))
    if (own.length && !/^[0-9a-f]{40}$/.test(receipt?.base?.commit ?? '')) continue
    for (const [side, rev, want] of [['起點', receipt.base?.commit, changed.base], ['修後', receipt.head?.commit, changed.head]]) {
      if (!git(repo, ['cat-file', '-e', `${rev}^{commit}`]).ok) { problems.push(`${label}:${side}建置的 commit ${short(rev)} 不在這個 repo —— 拍的不是這一包的任何一版`); continue }
      const off = triggered.filter((p) => blob(rev, p) !== blob(want, p))
      if (off.length) problems.push(`${label}:${side}建置(${short(rev)})的 ${off.slice(0, 3).join('、')}${off.length > 3 ? ` 等 ${off.length} 支` : ''} 跟這一包的${side}(${short(want)})不同 —— ${side === '起點' ? '起點要拍這一包開工前那一版(changedRange.base)' : '收據之後又改了看得見的檔,在 HEAD 重建、重拍'}`)
    }
    for (const file of Object.values(receipt.storyFiles ?? {})) { const dir = componentDirOf(file); if (dir) coveredDirs.add(dir) }
  }
  const needDirs = [...new Set(triggered.map(componentDirOf).filter(Boolean))]
  for (const dir of needDirs.filter((d) => !coveredDirs.has(d))) problems.push(`stateCompare:改到 ${dir}/ 的檔,收據裡沒有一則範例出自這個資料夾 —— --shoot 的 --filter 加上它的範例`)
  const global = triggered.filter((p) => !componentDirOf(p))
  if (global.length) logs.push(`stateCompare:${global.slice(0, 3).join('、')}${global.length > 3 ? ` 等 ${global.length} 支` : ''} 不屬於單一元件資料夾(全站性的檔),收據挑哪些範例由規格核對判`)
  if (triggered.length) logs.push(`stateCompare:改到看得見的 ${triggered.length} 支檔,${entries.length} 份收據`)
  return { problems, logs, triggered }
}
/**
 * 表格反應快慢(state-compare.mjs --timing 的收據):第一版只提醒、不擋 —— 缺表、表不是整張、量的不是這一包、有格變慢、看不出來或沒量到,各點名。
 * 「沒變慢」以外的每一類都要念出來:只念變慢幾格,整張沒量到也會讀成「變慢 0 格」。幾格從每一格的判定重算,不信收據自己寫的數。
 * triggered = stateCompareProblems 判過的看得見的檔(只改註解與範例不算)。回要印的行。
 */
export function timingReminders({ repo, raw, changed, triggered, draftDir }) {
  const watched = triggered.filter(timingWatched), entries = raw.timing ?? []
  if (!watched.length && !entries.length) return []
  if (!entries.length) return [`timing 提醒(不擋):改到表格或共用浮層(${watched.slice(0, 3).join('、')}${watched.length > 3 ? ` 等 ${watched.length} 支` : ''}),還沒附反應快慢的表 —— node scripts/tools/state-compare.mjs --timing --base=<起點建置> --head=<修後建置> --receipt=<收據.json>,草稿 timing 列收據路徑`]
  /** 那份建置的表格與共用浮層跟這一包的那一版一不一樣(這一包沒改到它們也驗:量錯版的表不算數) */
  const off = (side, rev) => { const diff = /^[0-9a-f]{40}$/.test(side?.commit ?? '') ? git(repo, ['diff', '--name-only', side.commit, rev, '--', 'packages/design-system/src']) : { ok: false }; return !diff.ok || diff.out.split('\n').some(timingWatched) }
  return entries.flatMap((entry, i) => {
    const label = `timing[${i}](${entry.receipt})`
    let receipt
    try { receipt = JSON.parse(readFileSync(resolve(draftDir, entry.receipt), 'utf8')) } catch (e) { return [`${label} 提醒(不擋):讀不到收據(${e.message.slice(0, 80)})`] }
    if (receipt?.mode !== 'timing' || !Array.isArray(receipt.cells)) return [`${label} 提醒(不擋):不是 state-compare.mjs --timing 寫的收據`]
    if (receipt.version !== TIMING_VERSION) return [`${label} 提醒(不擋):舊版工具量的表(第 ${receipt.version ?? '?'} 版,現在是第 ${TIMING_VERSION} 版),重量`]
    const count = countTiming(receipt.cells), said = [...timingDoubts(receipt), ...timingConcerns(count, { ref: receipt.ref?.version ?? (receipt.ref ? '更早那版' : null) })]
    if (!count.cells) said.unshift('一格都沒量')
    else if (!receipt.whole) said.unshift('不是整張量過的表')
    if (off(receipt.base, changed.base) || off(receipt.head, changed.head)) said.push('量的兩份建置不是這一包的起點與修後')
    return [`${label}${said.length ? ' 提醒(不擋)' : ''}:${[`量了 ${count.cells} 格,沒變慢 ${count.ok.length} 格`, ...said].join(';')}`]
  })
}
/**
 * 逐狀態對照摘要(BL-708;--apply 算,寫進包 × 目標表那一包的列 stateCompare)。性質(逐字):合回後帳本留得住哪幾包交了、幾處差異、收據路徑。
 * 回 { required, submitted, receipts: [{ path, diffs, unexplained }], reason? }:
 *   required = 這一包改到預覽看得見的檔(與 --check-draft stateCompareProblems 同一套觸發)→ true / 沒改到 → false / 讀不到改了哪些檔 → null(reason 寫為什麼);
 *   submitted = 草稿寫了 stateCompare;receipts 每份 = 草稿寫的收據路徑(家目錄換成 ~,同 agent-token-readback homeAgnosticPath)與那份收據的
 *   差異數(diffs.length)/ 沒寫原因的差異數(unexplained);收據在合回這台讀不到(交件時在實作者的暫存區)→ 兩欄 null(量不到,不當成 0)。
 * 不擋:交件時 --check-draft 已擋「該交沒交」與收據本身;這裡只留紀錄,缺的包由讀者(release:status)列。deps 可注入(--selftest 用)。
 */
export async function stateCompareSummary({ repo, raw, draftDir, deps = null }) {
  const { productVisible, strip } = deps ?? await loadStateCompareDeps()
  const { homeAgnosticPath } = deps?.homeAgnosticPath ? deps : await import('../../tools/agent-token-readback.mjs')
  const entries = Array.isArray(raw?.stateCompare) ? raw.stateCompare : []
  const receipts = entries.map((entry) => {
    const written = String(entry?.receipt ?? '')
    let receipt = null
    try { receipt = JSON.parse(readFileSync(resolve(draftDir, written), 'utf8')) } catch { receipt = null }
    const diffs = Array.isArray(receipt?.diffs) ? receipt.diffs.length : null
    return { path: homeAgnosticPath(written), diffs, unexplained: diffs === null ? null : Number.isInteger(receipt.unexplained) ? receipt.unexplained : null }
  })
  const unread = receipts.filter((row) => row.diffs === null).length
  const changed = changedPathsOfDraft(repo, raw, { apply: true })
  const base = { submitted: entries.length > 0, receipts }
  const unreadNote = unread ? `${unread} 份收據在合回這台讀不到(差異數量不到)` : null
  if (changed.error) return { required: null, ...base, reason: [`讀不到這一包改了哪些檔:${changed.error}`, unreadNote].filter(Boolean).join(';') }
  const required = stateCompareTriggered({ repo, changed, productVisible, strip }).triggered.length > 0
  return { required, ...base, ...(unreadNote ? { reason: unreadNote } : {}) }
}
/**
 * 這一包改到、看得見的元件(畫面問答用;觸發跟逐狀態收據同一套 stateCompareTriggered,新元件也有畫面所以一起算)。
 * 回 { visible, components }(資料夾名);讀不到改了哪些檔 → visible null、reason(量不到,不當成沒改)。
 */
export async function changedScreens({ repo, raw, deps = null }) {
  const changed = changedPathsOfDraft(repo, raw, { apply: true })
  if (changed.error) return { visible: null, components: [], reason: changed.error }
  const { productVisible, strip } = deps ?? await loadStateCompareDeps()
  const { triggered, added } = stateCompareTriggered({ repo, changed, productVisible, strip })
  const dirs = [...new Set([...triggered.map(componentDirOf).filter(Boolean), ...added.keys()])]
  return { visible: triggered.length + added.size > 0, components: dirs.map((dir) => dir.split('/').filter(Boolean).at(-1)) }
}
async function loadStateCompareDeps() {
  const [{ PRODUCT_VISIBLE }, { stripComments }, { receiptProblems, receiptNotes }] = await Promise.all([
    import('../../tools/release-orchestrator.mjs'), import('./user-review-page.mjs'), import('../../tools/state-compare.mjs'),
  ])
  return { productVisible: PRODUCT_VISIBLE, strip: stripComments, receiptCheck: receiptProblems, receiptNotes }
}
// ── 包內 repo 檔殘留佔號(0.1.0-beta.168 包 placeholder)────────────────────────────────────────
// 合回只換三份共用檔(待辦正本、變更帳本、目標缺口表)與同一份草稿裡的佔號;實作者寫進規格、程式註解、閘檔頭、registry reason 的
// BL-NEW-<n> 沒人換,0.1.0-beta.167 與 168 兩版都留在整合分支上(167 留在 ci.yml / verify-published-consumer.yml,168 留在
// failure-class-registry.json 的 reason)——同一族第二次出現。--apply 套完後逐包列出 changedRange 新增的行裡還寫著的佔號與要換成的號。
// 只列、不擋:草稿工具自己的 selftest 與測試本來就寫合成佔號(例本檔 selftest 的 'BL-NEW-1'),擋了會誤擋;合回的人照表手換,
// 查不到對照的(別份草稿的佔號、草稿撤掉的項)改成正式號或不含編號的描述。
/** 行內的佔號(格式字 BL-NEW-<n> / BL-NEW-<數字> 不算)。 */
export const PLACEHOLDER_IN_TEXT_RE = /BL-NEW-\d+/g
/**
 * 純函式:一包 changedRange 新增的行 → 還寫著佔號的地方與要換成的號(idMap 沒有 = to null,查不到對照)。
 * @param {{ added: { path: string, line: number, text: string }[], idMap: Map<string, string>, skip?: (path: string) => boolean }} input
 * @returns {{ path: string, line: number, placeholder: string, to: string | null }[]}
 */
export function placeholderResidue({ added, idMap, skip = () => false }) {
  const rows = []
  for (const { path, line, text } of added) {
    if (skip(path)) continue
    for (const placeholder of new Set(text.match(PLACEHOLDER_IN_TEXT_RE) ?? [])) rows.push({ path, line, placeholder, to: idMap.get(placeholder) ?? null })
  }
  return rows
}
/**
 * 一包 base..head 新增的行(git diff -U0;行號是 head 那一邊)。讀不到回 null(量不到不是沒有)。
 * @returns {{ path: string, line: number, text: string }[] | null}
 */
export function packageAddedLines(repo, { base, head }) {
  const r = git(repo, ['-c', 'core.quotePath=false', 'diff', '-U0', '--no-renames', '--no-color', '--no-ext-diff', base, head])
  if (!r.ok) return null
  const added = []
  let path = null, next = 0
  for (const raw of r.out.split('\n')) {
    if (raw.startsWith('+++ ')) { path = raw === '+++ /dev/null' ? null : raw.slice(6).replace(/\t$/, ''); continue } // 檔名有空白時 git 在行尾加一個 tab
    if (raw.startsWith('--- ') || raw.startsWith('diff --git ')) continue
    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(raw)
    if (hunk) { next = Number(hunk[1]); continue }
    if (path && raw.startsWith('+')) added.push({ path, line: next++, text: raw.slice(1) })
  }
  return added
}
/** 合回後工作樹裡同一行在第幾行(找不到回 null:合回時被別包改過)。 */
function lineInWorktree(repo, path, text) {
  let body
  try { body = readText(repo, path) } catch { return null }
  const index = body.split('\n').indexOf(text)
  return index < 0 ? null : index + 1
}
/** 印給合回的人看的幾行(0 處也印,證明量過)。 */
export function formatPlaceholderResidue(pkg, rows, locate = () => null) {
  if (!rows.length) return [`包內 repo 檔殘留佔號 ${pkg}:0 處(changedRange 新增的行)`]
  return [
    `包內 repo 檔殘留佔號 ${pkg}:${rows.length} 處(changedRange 新增的行;合回只換共用檔,這幾處照表手換,查不到對照的改成正式號或不含編號的描述):`,
    ...rows.map((row) => {
      const at = locate(row)
      const where = at ? `${row.path}:${at}` : `${row.path}(包 head 第 ${row.line} 行,合回後找不到同一行)`
      return `  ⚠ ${where} ${row.placeholder} → ${row.to ?? '不是這份草稿的佔號,查不到對照'}`
    }),
  ]
}
/** --apply 的逐包列出(只印、不擋);共用檔、tmp/、build graph 宣告的生成檔(改它的來源再重生)不列。 */
async function printPlaceholderResidue({ repo, drafts, idMaps, out }) {
  const isGenerated = await generatedPredicate(repo)
  const skip = (path) => path.startsWith('tmp/') || SHARED_DRAFT_FILES.includes(path) || isGenerated(path)
  for (const d of drafts) {
    const range = d.raw.changedRange
    if (!range?.base || !range?.head) { out(`包內 repo 檔殘留佔號 ${d.pkg}:草稿沒有 changedRange,量不到(不是沒有)`); continue }
    const added = packageAddedLines(repo, range)
    if (!added) { out(`包內 repo 檔殘留佔號 ${d.pkg}:讀不到 ${range.base.slice(0, 9)}..${range.head.slice(0, 9)} 的差異,量不到(不是沒有)`); continue }
    const rows = placeholderResidue({ added, idMap: idMaps.get(d.pkg) ?? new Map(), skip })
    for (const line of formatPlaceholderResidue(d.pkg, rows, (row) => lineInWorktree(repo, row.path, added.find((a) => a.path === row.path && a.line === row.line)?.text ?? ''))) out(line)
  }
}

/** 這一包改到的 governance/planning/*.md 裡的待填字樣(holistic S7)。 */
function planningPlaceholderProblems(repo, changed, head) {
  const out = []
  for (const path of changed.filter((p) => /^governance\/planning\/[^/]+\.md$/.test(p))) {
    const r = git(repo, ['show', `${head}:${path}`])
    if (!r.ok) continue
    r.out.split('\n').forEach((line, index) => { const m = PLACEHOLDER_RE.exec(line); if (m) out.push(`${path}:${index + 1}:還有待填字樣「${m[0]}」`) })
  }
  return out
}

/** 錨點驗證 = cites 的 scripts/lib/anchored-ref.mjs verifyAnchoredRef(唯一定位法;檔 + 逐字句恰好一次),對這個 repo 追蹤的檔。 */
function anchorChecker(repo, { coverageText = null } = {}) {
  const tracked = trackedFileReaders(repo)
  const files = coverageText === null ? tracked : withFileText(tracked, GOAL_COVERAGE_PATH, coverageText)
  return (ref) => { const result = verifyAnchoredRef(ref, (path) => (files.has(path) ? files.get(path)() : null)); return result.ok ? null : result.problem }
}

/**
 * 派工預算欄必填(BL-338 的 G-04 寫入那一半;純函式;空 = 符合)。性質(逐字):每一包的派工預算(代理數 / 花費 / 牆鐘 / 治理佔比)由草稿寫明,
 * 不從派工單文字猜。形狀(四項的型別與範圍)由 shared-drafts.schema.json 的 budget 判;這裡只判「有沒有寫」。
 * 錨:0.1.0-beta.168 帳本 79 包次只有 1 包(form)開工有寫預算 —— 記帳時從派工 prompt 猜「派工預算:代理 N 個、花費…、牆鐘…」那一行,寫法稍有不同就猜不到。
 */
export function budgetProblems(budget) {
  if (budget !== undefined) return []
  return ['budget:沒寫派工預算 —— 照派工單逐項抄 { agents: 代理數(含之後的核對者;協調者自己做 = 0), tokens: 花費上限(token 數), wallMinutes: 牆鐘上限(分鐘;區間取上限), governanceSharePercent: 治理佔比(計畫 %) },比的是四項合計另寫 metric: "total"(AGENTS.md「分診與預算」;形狀見 scripts/schemas/shared-drafts.schema.json budget)']
}

/** 一份草稿的三欄、新項同族與計畫檔待填字樣(交件與合回同一套)。回問題字串陣列(已帶包名)與紀錄。 */
async function draftAlignmentProblems({ repo, pkg, raw, coverage, coverageText = null, itemsDoc, others = [], waived = false, apply = false, ledgerSection = {}, listed = new Map() }) {
  if (!coverage) return { problems: [`${pkg} goalAlignment:讀不到 ${GOAL_COVERAGE_PATH} —— 量不到,不是不用對齊`], logs: [] }
  const problems = []
  const logs = []
  const itemIds = new Set(itemsDoc.items.map((item) => item.id))
  const newIds = new Set((raw.newItems ?? []).map((item) => item.id))
  const anchorProblem = anchorChecker(repo, { coverageText })
  problems.push(...goalAlignmentProblems(raw.goalAlignment, coverage, { itemIds, newIds, anchorProblem }).map((p) => `${pkg} ${p}`))
  problems.push(...basisProblems(raw.basis, { itemIds, newIds, anchorProblem, needShown: !apply }).map((p) => `${pkg} ${p}`))
  problems.push(...derivedShownProblems(raw.derivedShown, { pkg, listed, itemIds, newIds, basis: raw.basis, refProblem: hiddenRefProblem(repo, anchorProblem) }).map((p) => `${pkg} ${p}`))
  problems.push(...budgetProblems(raw.budget).map((p) => `${pkg} ${p}`))
  const tracked = new Set(trackedFileReaders(repo).keys())
  const family = familyProblems(raw.newItems, { openItems: itemsDoc.items.filter((item) => OPEN.has(item.status)), others, tracked })
  problems.push(...family.problems.map((p) => `${pkg} ${p}`))
  logs.push(...family.logs.map((l) => `${pkg} ${l}`))
  // 收據豁免只略過收據本身;寫了 changedRange 照樣量改到哪些檔(收據由 PR CI 取代時 consumerImpact 不能跟著變成量不到)
  if (waived && !raw.changedRange) { logs.push(`${pkg}:不驗本機檢查收據、也沒寫 changedRange,consumerImpact 與計畫檔待填字樣量不到改到哪些檔(照 manifest 的理由)`); return { problems, logs } }
  const changed = changedPathsOfDraft(repo, raw, { apply })
  if (changed.error) { problems.push(`${pkg} consumerImpact:${changed.error}`); return { problems, logs } }
  problems.push(...consumerImpactProblems(raw.consumerImpact, changed.paths, publishedFilesField(repo)).map((p) => `${pkg} ${p}`))
  const isDir = (path) => { const r = git(repo, ['cat-file', '-t', `${changed.head}:${path}`]); return r.ok && r.out.trim() === 'tree' }
  let release
  const releaseChanged = () => { // 上一個發布 tag 的找法同 public-surface-invariant.mjs lastReleaseTag(那支綁死本 repo 根目錄,這裡要對包副本 / 臨時 repo)
    if (release !== undefined) return release
    const tag = git(repo, ['describe', '--tags', '--abbrev=0', '--match', 'v[0-9]*', changed.head])
    const diff = tag.ok && tag.out.trim() ? changedFilesBetween(repo, tag.out.trim(), changed.head) : null
    release = diff?.paths ? { tag: tag.out.trim(), files: diff.paths } : null
    return release
  }
  const ledgerChanged = changedFilesBetween(repo, changed.base, changed.head)
  if (ledgerChanged.error !== undefined) problems.push(`${pkg} dsChanges paths:量不到 ${changed.base.slice(0, 8)}..${changed.head.slice(0, 8)} 改到的檔(${ledgerChanged.error})—— 量不到不是涵蓋得到`)
  else {
    const ledgerPaths = draftLedgerPathProblems(raw.dsChanges, ledgerChanged.paths, { section: ledgerSection, isDir, releaseChanged })
    problems.push(...ledgerPaths.problems.map((p) => `${pkg} ${p}`))
    logs.push(...ledgerPaths.logs.map((l) => `${pkg} ${l}`))
  }
  if (changed.paths.includes(ITEMS_PATH)) {
    const baseDoc = readDocAt(repo, changed.base, ITEMS_PATH)
    const headDoc = readDocAt(repo, changed.head, ITEMS_PATH)
    if (!baseDoc || !headDoc) problems.push(`${pkg} ${ITEMS_PATH}:這一包改了正本,但讀不到 base / head 的內容 —— 量不到不是合規`)
    else {
      const headHas = new Map()
      const oldStillThere = (landing) => {
        const path = String(landing.at).split(':')[0]
        if (!headHas.has(path)) { const r = git(repo, ['show', `${changed.head}:${path}`]); headHas.set(path, r.ok ? squashSpace(r.out) : '') }
        return headHas.get(path).includes(squashSpace(landing.anchor))
      }
      const direct = itemsDirectEditProblems(baseDoc, headDoc, changed.paths, { oldStillThere })
      problems.push(...direct.problems.map((p) => `${pkg} ${p}`))
      logs.push(...direct.moved.map((m) => `${pkg} 搬段落一起更新的落地處(work-process 例外,不算違規):${m}`))
    }
  }
  problems.push(...planningPlaceholderProblems(repo, changed.paths, changed.head).map((p) => `${pkg} ${p}`))
  return { problems, logs }
}
const publishedFilesField = (repo) => JSON.parse(readText(repo, `${PUBLISHED_PACKAGE_DIR}/package.json`)).files

/**
 * 合回點的包 × 目標表(純函式;holistic §5「合回點」第 4 點)。drafts = [{ pkg, raw, waived }];回 { packages: [{ pkg, goals: { G1: verdict… }, items, basis: { a, b, c, derived: [{ decision, item, shown }] },
 * consumerImpact: { files(寫了幾檔), unmeasured(收據豁免、量不到改到哪些檔) } }], conflicts: [同一個目標判部分 / 違反、指到不同項的包;只在表上標出、不擋] }。
 * 寫進 governance/merge-points/ledger.json 的 alignments(一版一筆;防線健康讀)。idMaps(applyDrafts 回傳)把草稿佔號換成取到的號 ——
 * 佔號只在那份草稿裡有意義,寫進帳本就對不回正本(BL-707;0.1.0-beta.168 有 14 包的列是佔號,已照合回 commit 改正)。
 */
export function alignmentTable(drafts, idMaps = new Map()) {
  const packages = drafts.map(({ pkg, raw, waived, stateCompare, review }) => ({
    pkg,
    goals: Object.fromEntries((raw.goalAlignment ?? []).map((row) => [row.goal, row.verdict])),
    items: Object.fromEntries((raw.goalAlignment ?? []).filter((row) => row.item).map((row) => [row.goal, idMaps.get(pkg)?.get(row.item) ?? row.item])),
    basis: { a: 0, b: 0, c: 0, ...Object.fromEntries(['a', 'b', 'c'].map((kind) => [kind, (raw.basis ?? []).filter((row) => row.kind === kind).length])),
      // AI 自己推導的是哪幾個決定、指到哪一項(G-33;讀者 defense-health alignmentRows);舊列只有個數
      derived: (raw.basis ?? []).filter((row) => row.kind === 'c').map((row) => { const id = /BL-(?:\d{3,}|NEW-\d+)/.exec(row.ref ?? '')?.[0] ?? null; return { decision: row.decision, item: idMaps.get(pkg)?.get(id) ?? id, ...(row.shown ? { shown: row.shown } : {}) } }) },
    // 補登以前的推導、或把清單上的一件改寫成看過 / 看不到(BL-862;讀者 defense-health derivedShownList)
    ...(raw.derivedShown ? { derivedShown: raw.derivedShown.map((row) => ({ ...row, ...(row.item ? { item: idMaps.get(pkg)?.get(row.item) ?? row.item } : {}) })) } : {}),
    consumerImpact: { files: (raw.consumerImpact ?? []).length, unmeasured: Boolean(waived) && !raw.changedRange },
    // 逐狀態對照摘要(BL-708;stateCompareSummary 的結果,呼叫端算好傳進來;沒傳 = 不寫這一欄,讀者記量不到)
    ...(stateCompare !== undefined ? { stateCompare } : {}),
    // 派工預算(G-04;草稿 budget 原樣;agent-token-readback --record 讀這一欄判超預算)
    ...(raw.budget !== undefined ? { budget: raw.budget } : {}),
    // 實際花費與核對者(G-04 / G-14;做這一包的那台跑 agent-token-readback --usage-for 寫進草稿;--record 在這台讀不到對話紀錄時用它)
    ...(raw.usage !== undefined ? { usage: raw.usage } : {}),
    // 退回實作者重做幾次(G-22;草稿 returns 原樣;agent-token-readback --record 讀它寫進 packages[].returns;沒寫 = 量不到)
    ...(raw.returns !== undefined ? { returns: raw.returns } : {}),
    // 規格核對判「做多」幾處(G-33 前半;overreachRecord 的結果,呼叫端從 manifest 的報告算好傳進來;沒傳 = 不寫這一欄)
    ...(review !== undefined ? { review } : {}),
  }))
  return { packages, conflicts: alignmentConflicts(packages) }
}
/**
 * 同一個目標判部分 / 違反、兩包以上指到不同項(純函式;alignmentTable 與 accumulateAlignment 共用)。只標出、不擋(work-process.md v20「合回點」):
 * G1… 是很大的目標,底下本來就有多個不同缺口;同一個缺口開兩項由新項同族判定(familyProblems)擋 —— 拿「同一個目標」代替「同一個缺口」是代理(M37)。
 */
export function alignmentConflicts(packages) {
  const byGoal = new Map()
  for (const entry of packages) for (const [goal, item] of Object.entries(entry.items ?? {})) { if (!byGoal.has(goal)) byGoal.set(goal, []); byGoal.get(goal).push({ pkg: entry.pkg, item }) }
  return [...byGoal].filter(([, list]) => new Set(list.map((x) => x.item)).size > 1).map(([goal, list]) => ({ goal, packages: list }))
}
/**
 * 同一包重套:上一次寫過的「AI 推的畫面決定」這一次沒寫到 → 照留(BL-862;純函式)。留著的每列帶它那一次的 at:之後別包改寫成看過的,重套不會蓋回去;
 * 一字不差重寫的也沿用原本的 at。不留 = 用同一個包名再交一份短的草稿,沒寫到的件就從清單上消失(0.1.0-beta.168 核對 batch44:53 件 → 少 44 件)。
 */
function carriedShown(prev, next) {
  const before = (prev?.derivedShown ?? []).map((one) => ({ ...one, at: one.at ?? prev.at }))
  const same = (a, b) => derivedKey(next.pkg, a) === derivedKey(next.pkg, b) && ['shown', 'item', 'quote', 'ref'].every((field) => a[field] === b[field])
  const rows = (next.derivedShown ?? []).map((one) => before.find((old) => same(old, one)) ?? one)
  const has = (one) => rows.some((row) => derivedKey(next.pkg, row) === derivedKey(next.pkg, one))
  rows.push(...before.filter((one) => !has(one)))
  const derived = new Set((next.basis?.derived ?? []).map((one) => derivedKey(next.pkg, one)))
  for (const { decision, item, shown } of prev?.basis?.derived ?? []) if (!derived.has(derivedKey(next.pkg, { decision })) && !has({ decision })) rows.push({ decision, ...(item ? { item } : {}), ...(shown ? { shown } : {}), at: prev.at })
  return rows.length ? { derivedShown: rows } : {}
}
/**
 * 包 × 目標表同一版逐包累加(BL-707;純函式;--apply 每一次都走這裡,不只 --only)。性質(逐字):這一版每一包套過的草稿都留一列,
 * 同一包重套取最新。prior = 帳本 alignments 裡同一版那一筆(沒有 = null);table = 這一次套的那幾包(alignmentTable);at = 這一次套的時間。
 * 同一包重套 → 換成這一次的列;別包的列原樣留著;列照包名排序、每列帶它自己那一次的 at(舊列沒有 at = 讀者記量不到,不補)。
 * 回 { at, packages, conflicts }:at = 整筆第一次寫的時間(prior 有就沿用 —— 兩條分支各套一次再合併時,兩邊只在自己那一包的位置加一列、
 * 整筆其他行不動,git 能自動合;兩邊在同一個空隙加列才衝突,解法 = 兩邊的列都留、同一包取 at 晚的那列);conflicts 對累加後的全部列重判。
 * 例外(BL-862):AI 推的畫面決定換掉列也不能不見 —— 同一包上一次寫過、這一次沒寫到的,留進這一列的 derivedShown(carriedShown)。
 * 錨:0.1.0-beta.168 套了 59 次、106 包次,舊寫法每次把這一版整筆換成那一次的包,帳本只剩最後 1 包(coord54);168-mp45 與 mp44 修正輪各自整筆換掉,合併必衝突。
 */
export function accumulateAlignment(prior, table, at) {
  const rows = new Map((prior?.packages ?? []).map((entry) => [entry.pkg, entry]))
  for (const entry of table.packages) rows.set(entry.pkg, { ...entry, ...carriedShown(rows.get(entry.pkg), entry), at })
  const packages = [...rows.values()].sort((a, b) => (a.pkg < b.pkg ? -1 : a.pkg > b.pkg ? 1 : 0))
  return { at: prior?.at ?? at, packages, conflicts: alignmentConflicts(packages) }
}
/**
 * 把這一版那一筆放回 alignments(純函式):同一版已有 → 就地換掉第一筆、其餘同版重複筆拿掉(位置不動,合併時才不會整段搬家);沒有 → 接在最後。
 * 帳本讀者取同一版的最後一筆(defense-health alignmentReadings),拿掉重複筆後兩種取法一樣。
 */
export function withAlignmentEntry(alignments, entry) {
  const list = Array.isArray(alignments) ? alignments : []
  const index = list.findIndex((item) => item?.version === entry.version)
  if (index < 0) return [...list, entry]
  return list.flatMap((item, i) => (i === index ? [entry] : item?.version === entry.version ? [] : [item]))
}
/**
 * --apply 寫進合回點帳本 alignments 的這一筆(純函式)。性質(逐字):寫進 governance/merge-points/ledger.json 的 alignments 不帶本機家目錄字面
 *(repository-hygiene-invariant.mjs R10)。toText = agent-token-readback.mjs homeAgnosticText(呼叫端載入傳進來)。
 * 換在寫入邊界、整筆每個字串欄都換,不逐欄換:這一筆的自由文字來自 manifest 與草稿(review.reason 帶規格核對報告路徑、noReport 理由,
 * budget.source,stateCompare 的收據路徑與 reason),逐欄換會漏掉下一個新欄 —— 0.1.0-beta.168 bbadf9180 只換了 stateCompare 收據路徑,
 * review.reason 把 manifest 寫的報告絕對路徑原樣寫進帳本(12 處家目錄 + 信箱,R10 紅)。同一版先合進來的包那幾列(累加留著的)一起換。
 */
export function ledgerAlignmentEntry({ version, goals, table }, toText) {
  const deep = (value) => (typeof value === 'string' ? toText(value)
    : Array.isArray(value) ? value.map(deep)
      : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, deep(inner)])) : value)
  return deep({ version, at: table.at, goals, packages: table.packages, conflicts: table.conflicts })
}
/** 帳本 alignments 裡同一版的那一筆(讀者同一個取法:最後一筆;沒有 = null)。 */
export const priorAlignmentOf = (ledger, version) => (Array.isArray(ledger?.alignments) ? ledger.alignments.filter((entry) => entry?.version === version).at(-1) ?? null : null)
/**
 * 判部分 / 違反的列要指到未結項(純函式;空 = 符合;work-process.md v20「合回點」)。packages = [{ pkg, raw }];doc = 套上草稿之後的正本;
 * idMaps = Map(包名 → Map(佔號 → 取到的號);applyDrafts 回傳)。指到的項套上草稿後是 done / dropped(佔號取號後也一樣,含同族併進去的那一項)→ 紅:
 * 沒做到的那一塊要由還沒結的項承接。指不到的(不在正本、不是這份草稿的佔號)由 goalAlignmentProblems 擋,這裡不重報。
 */
export function alignmentOpenItemProblems(packages, doc, idMaps = new Map()) {
  const byId = new Map((doc?.items ?? []).map((item) => [item.id, item]))
  const problems = []
  for (const { pkg, raw } of packages) {
    (raw?.goalAlignment ?? []).forEach((row, i) => {
      if (!ALIGN_NEEDS_ITEM.has(row?.verdict) || typeof row?.item !== 'string') return
      const id = row.item.startsWith('BL-NEW-') ? idMaps.get(pkg)?.get(row.item) : row.item
      const status = byId.get(id)?.status
      if (status !== undefined && !OPEN.has(status)) problems.push(`${pkg} goalAlignment[${i}](${row.goal}):判「${row.verdict}」指到 ${row.item}${id !== row.item ? `(取號 ${id})` : ''},套上草稿後是 ${status} —— 沒做到的那一塊要由未結項承接:改指還沒結的項,或另開一項`)
    })
  }
  return problems
}
const draftPkgOf = (path) => /drafts-([\w-]+)\.json$/.exec(path)?.[1] ?? path
export const formatAlignmentTable = (table, goalIds) => [
  `包 × 目標(${goalIds.length} 句;滿=滿足 部=部分 違=違反 —=不適用 ?=沒寫):`,
  `  ${['包'.padEnd(10), ...goalIds.map((id) => id.padStart(3))].join(' ')}  basis a/b/c  使用端檔數`,
  ...table.packages.map((entry) => `  ${[entry.pkg.padEnd(10), ...goalIds.map((id) => ({ 滿足: '滿', 部分: '部', 違反: '違', 不適用: '—' }[entry.goals[id]] ?? '?').padStart(3))].join(' ')}  ${entry.basis.a}/${entry.basis.b}/${entry.basis.c}  ${entry.consumerImpact.unmeasured ? '量不到' : entry.consumerImpact.files}`),
  ...table.conflicts.map((conflict) => `  ⚠ ${conflict.goal}:${conflict.packages.map((x) => `${x.pkg}→${x.item}`).join('、')} —— 同一個目標指到不同項(只標出、不擋;同一個缺口開兩項由新項同族判定擋)`),
]

// ── (f) 實作者搬動已落地的錨點(BL-547)────────────────────────────────────────────────────────────────
// pre-commit 跑治理全圖(governance-build-graph.mjs precommit → checkAll),backlog 那一段讀工作樹的 items.json:
// 實作者把 user 項已落地的錨點搬到別的檔(0.1.0-beta.166 BL-496:AGENTS.md 1.5 → standard-release/SKILL.md),只交草稿過不了 commit。
// 兩條路擇判定不變弱的那條:不放寬檢查(錨點對不到照擋),而是讓實作者把自己草稿裡的落地處(landed:只有 at / anchor 兩欄)
// 套進工作樹的 items.json —— 只套「正本與草稿同一列(同一段)都是 landed」的 landed 陣列,其餘欄位(狀態、理由、去處、核對判定…)
// 一律不動、仍只交草稿,合回時整張取代結果相同。套之前先驗:套完後新的落地處要驗得過(檔在 repo 追蹤、行號在檔內、錨點在檔裡),
// 驗不過(錨點真的被刪、新檔沒 git add、行號錯)→ 一個字都不寫。

/**
 * 草稿 quoteCoverage 裡要搬的落地處(純函式)。逐項比正本同一列:同 source、同句,正本與草稿都是 landed → landed 換成草稿的;
 * 都是 split、段數相同 → 逐段同樣判。回 { doc(套好的副本), changes: [{ id, unit, from, to }], left: [{ id, unit, why }] }。
 */
export function landingUpdates(itemsDoc, draftRaw, { oldStillThere = null, changed = null } = {}) {
  const doc = structuredClone(itemsDoc)
  const byId = new Map(doc.items.map((it) => [it.id, it]))
  const changes = []
  const left = []
  const sameLanded = (a, b) => isDeepStrictEqual((a ?? []).map(({ at, anchor }) => ({ at, anchor })), (b ?? []).map(({ at, anchor }) => ({ at, anchor })))
  const consider = (id, unit, current, wanted) => {
    if (sameLanded(current.landed, wanted.landed)) return
    if (current.state !== 'landed' || wanted.state !== 'landed') { left.push({ id, unit, why: `狀態 ${current.state} → ${wanted.state}(不是搬已落地的錨點,只交草稿)` }); return }
    // 例外只限「本包搬動了被引用的段落」(work-process「合回點」;C4):逐處判,與正本直接改的分辨同一支(landingMoveProblems);
    // 有一處不是搬 → 這一列(段)整個不套、指名那一處,只交草稿
    const why = landingMoveProblems(current.landed, wanted.landed, { changed, oldStillThere })
    if (why.length) { left.push({ id, unit, why: `${why.join(';')}(不是搬段落,只交草稿)` }); return }
    changes.push({ id, unit, from: current.landed, to: wanted.landed.map(({ at, anchor }) => ({ at, anchor })) })
    current.landed = wanted.landed.map(({ at, anchor }) => ({ at, anchor }))
  }
  for (const update of draftRaw.backlog ?? []) {
    if (!Array.isArray(update.quoteCoverage)) continue
    const item = byId.get(update.id)
    if (!item?.quoteCoverage) continue
    update.quoteCoverage.forEach((wanted, index) => {
      const current = item.quoteCoverage[index]
      const unit = `第 ${index + 1} 列`
      if (!current || current.source !== wanted.source || current.sentence !== wanted.sentence) { left.push({ id: item.id, unit, why: '正本沒有同一句的這一列(列數或句子不同,只交草稿)' }); return }
      if (current.state === 'split' && wanted.state === 'split') {
        if ((current.parts ?? []).length !== (wanted.parts ?? []).length) { left.push({ id: item.id, unit, why: '分段數不同(只交草稿)' }); return }
        current.parts.forEach((part, partIndex) => {
          const want = wanted.parts[partIndex]
          if (part.text !== want.text) { left.push({ id: item.id, unit: `${unit}第 ${partIndex + 1} 段`, why: '分段文字不同(只交草稿)' }); return }
          consider(item.id, `${unit}第 ${partIndex + 1} 段`, part, want)
        })
      } else consider(item.id, unit, current, wanted)
    })
  }
  return { doc, changes, left }
}

/**
 * --apply-landing 的改動清單:這一包改到的檔(含還沒 commit 的)。草稿寫了 changedRange.base(或 localChecks.base)→ 那一版到工作樹;
 * 沒寫 → HEAD 到工作樹(搬段落還沒 commit,pre-commit 擋下的就是這一刻);還沒有任何 commit → 追蹤的檔全算。另加沒追蹤的新檔。
 */
function applyLandingChangedPaths(repo, raw) {
  const base = raw?.changedRange?.base ?? raw?.localChecks?.base ?? null
  const hasHead = git(repo, ['rev-parse', '--verify', '-q', 'HEAD']).ok
  const files = (...extra) => { const r = git(repo, ['ls-files', '-z', ...extra]); return r.ok ? { paths: r.out.split('\0').filter(Boolean) } : { error: r.err.trim().slice(0, 120) } }
  const listed = base || hasHead ? changedFilesBetween(repo, base ?? 'HEAD') : files()
  if (listed.error) return { error: `git ${base || hasHead ? `diff ${(base ?? 'HEAD').slice(0, 8)}` : 'ls-files'} 失敗:${listed.error}` }
  const untracked = files('--others', '--exclude-standard')
  if (untracked.error) return { error: `git ls-files --others 失敗:${untracked.error}` }
  return { paths: [...new Set([...listed.paths, ...untracked.paths])] }
}

/** --apply-landing <草稿>:把草稿裡搬過的落地處套進工作樹的 items.json(只動 landed 的 at / anchor);套完驗不過就不寫。 */
export function runApplyLanding({ repo = ROOT, file, generate = true, out = console.log, err = console.error }) {
  let raw
  try { raw = JSON.parse(readFileSync(resolve(file), 'utf8')) } catch (e) { err(`讀不到草稿 ${file}:${e.message}`); return 2 }
  const itemsText = readText(repo, ITEMS_PATH)
  const itemsDoc = JSON.parse(itemsText)
  if (JSON.stringify(itemsDoc, null, 2) + '\n' !== itemsText) { err(`${ITEMS_PATH} 不是合回工具的排版(JSON 兩格縮排 + 結尾換行),不動它 —— 先查是誰手改了`); return 2 }
  const shape = draftShapeProblems(raw, file, { byId: new Map(itemsDoc.items.map((it) => [it.id, it])) })
  if (shape.length) { for (const p of shape) err(`  ✗ ${p}`); err('草稿形狀不合,沒有套'); return 1 }
  const files = trackedFileReaders(repo)
  const squash = (text) => String(text ?? '').replace(/\s+/g, '')
  const oldStillThere = (landing) => { const read = files.get(String(landing.at).split(':')[0]); return Boolean(read) && squash(read()).includes(squash(landing.anchor)) }
  const changed = applyLandingChangedPaths(repo, raw)
  if (changed.error) { err(`  ✗ ${changed.error}`); err('量不到改到哪些檔,沒有套'); return 1 }
  const { doc, changes, left } = landingUpdates(itemsDoc, raw, { oldStillThere, changed: changed.paths })
  out(`=== 草稿裡搬過的落地處套進 ${ITEMS_PATH}(${file};只動 landed 的 at / anchor)===`)
  for (const l of left) out(`  · 不套 ${l.id} ${l.unit}:${l.why}`)
  if (!changes.length) { out('草稿沒有要搬的已落地錨點,沒有寫檔'); return 0 }
  const before = new Set(quoteCoverageProblems(itemsDoc, files))
  const changedIds = new Set(changes.map((c) => c.id))
  const newPaths = [...new Set(changes.flatMap((c) => c.to.map((l) => l.at.split(':')[0])))]
  const bad = quoteCoverageProblems(doc, files).filter((p) => changedIds.has(p.split(':')[0]) && (!before.has(p) || newPaths.some((path) => p.includes(` ${path} `) || p.includes(` ${path}:`))))
  for (const c of changes) out(`  ${c.id} ${c.unit}:${c.from.map((l) => l.at).join('、')} → ${c.to.map((l) => `${l.at}「${l.anchor}」`).join('、')}`)
  if (bad.length) {
    for (const p of bad) err(`  ✗ ${p}`)
    err(`套完驗不過 ${bad.length} 項,沒有寫檔 —— 錨點真的被刪了就不是搬,照 README 第 11 條改狀態(交草稿、由協調者合回);新檔要先 git add(落地處只認 repo 追蹤的檔)`)
    return 1
  }
  writeFileSync(join(repo, ITEMS_PATH), JSON.stringify(doc, null, 2) + '\n')
  if (generate) {
    const r = spawnSync(process.execPath, ['scripts/generators/backlog.mjs', '--generate'], { cwd: repo, encoding: 'utf8' })
    if (r.status !== 0) { err(r.stdout.trim()); err(r.stderr.trim()); err(`backlog.mjs --generate 結束碼 ${r.status}`); return 1 }
  }
  out(`已寫入 ${ITEMS_PATH}(${changes.length} 處落地處)—— 連同搬到的檔一起 commit;草稿照交(合回時整張取代,結果相同)`)
  return 0
}

/**
 * 排程(work-process 第 6 點「新項要寫排程」;0.1.0-beta.167 規格核對 M7):套用前後兩份正本交 scripts/lib/schedule-deferral.mjs 的 deferralProblems
 * —— 新的未結項沒有「排 0.1.0-beta.<N>」、或某一項預定版本往後移 / 從這一版拿掉,都要帶合格的延後理由(判定只住那一支,CI 的
 * schedule-deferral-gate.mjs 同一支)。理由是 user 原話時,先比套用前後正本的 source 與 governance/memory 裡標明是 user 原話那幾行的引號片段
 * (corpusTextsFrom → userVerbatimQuotes,同 CI 那支的語料;記憶檔其餘文字是 AI 寫的規則,不算),
 * 再對本機對話紀錄(verifyQuotesAgainstTranscripts,user 本人的訊息才算;轉述不算)。回問題字串陣列。
 */
export function scheduleProblems({ before, after, version, files, coverage = null, transcripts = [], transcriptRoots = undefined }) {
  const squashText = (text) => String(text ?? '').replace(/\s+/g, '').replace(/⏎/g, '')
  const corpus = squashText([
    ...before.items.flatMap((item) => (item.source ?? []).map((source) => source.quote)),
    ...after.items.flatMap((item) => (item.source ?? []).map((source) => source.quote)),
    ...corpusTextsFrom({ files }),
  ].join('\n'))
  const verifyQuote = (quote) => corpus.includes(squashText(quote))
    || (transcripts.length > 0 && verifyQuotesAgainstTranscripts([{ label: 'deferral', quote, ref: '' }], { transcripts, ...(transcriptRoots ? { roots: transcriptRoots } : {}) }).verified.length > 0)
  return deferralProblems({ before, after, version, coverage, verifyQuote })
}

/**
 * 交件沒有收據時印的那一句(0.1.0-beta.167 BL-568;work-process.md「本機檢查」「合回點一次合一包、那一輪 CI 讀完才推下一包時,紅的就是那一包,不另交收據」)。
 * 交件不因缺收據紅;合回點(runApply)照舊:沒有 localChecks 又沒寫 localChecksWaiver → 紅(幾包同一輪 CI 時各包仍交收據)。
 */
export const NO_RECEIPT_NOTICE = '本機收據不交,合回點由 PR CI 取代(manifest 的 localChecksWaiver 記 run id)'

export async function runCheckDraft({ repo = ROOT, file, pkg, base: baseRef = null, others = [], transcripts = [], transcriptRoots = undefined, report = null, out = console.log, err = console.error, hookProblems = hookBindingProblems }) {
  let raw
  try { raw = JSON.parse(readFileSync(resolve(file), 'utf8')) } catch (e) { err(`讀不到草稿 ${file}:${e.message}`); return 2 }
  let reportText = null
  if (report) { try { reportText = readFileSync(resolve(report), 'utf8') } catch (e) { err(`讀不到報告 ${report}:${e.message}`); return 2 } }
  // 別包的草稿(--others):新項同族比對用;讀不到 → 用法錯(量不到不是沒有同族)
  const otherDrafts = []
  for (const path of others) {
    try { const other = JSON.parse(readFileSync(resolve(path), 'utf8')); otherDrafts.push({ pkg: draftPkgOf(path), raw: other }) } catch (e) { err(`讀不到別包草稿 ${path}:${e.message}`); return 2 }
  }
  const inputs = repoInputs(repo)
  const version = dsVersion(repo)
  const { sha } = defaultVerifiedAt(repo)
  const res = applyDrafts({ version, drafts: [{ pkg: pkg ?? file, raw }], ...inputs, verifiedAt: sha })
  // 收據:有就照驗;沒有 = 一次合一包、收據由那一輪 PR CI 取代(BL-568)—— 交件不紅,印清楚;合回點(--apply)驗 manifest 的 localChecksWaiver
  if (raw.localChecks == null) out(`  ⓘ ${pkg ?? file}:${NO_RECEIPT_NOTICE}。幾包同一輪 CI 時合回點照舊要收據(${RECEIPT_COMMAND})`)
  else for (const p of localChecksProblems(raw.localChecks, { repo, mode: 'check-draft' })) res.problems.push(`${pkg ?? file} localChecks:${p}`)
  // 花費沒帶(G-04):只提醒、不紅 —— 在做這一包的那台跑才讀得到,這裡不代跑
  if (raw.usage === undefined) out(`  ⓘ ${pkg ?? file}:草稿沒帶實際花費 —— 在做這一包的那台跑 node scripts/tools/agent-token-readback.mjs --usage-for=${file}(自動算好寫進 usage,讀不到會寫理由)`)
  if (raw.returns === undefined) out(`  ⓘ ${pkg ?? file}:草稿沒寫退回重做幾次(returns;第一次交 = { "count": 0 },核對判必修、退回重做後再交一次就加 1)—— 帳本會記量不到`)
  for (const step of raw.localChecks?.baseRed ?? []) out(`  ⓘ ${pkg ?? file}:${step} 在包的基底就紅,不算這一包的 —— 在整合分支修`)
  // 回寫(item 3):這一包自己的 commit(收據 base..HEAD)提到的未結項,套上草稿之後要有回寫 —— 同 backlog-reconcile R1,整合分支的 CI 也這樣判
  // 區間起點 = 收據的 base;一次合一包、收據由 PR CI 取代(work-process.md「本機檢查」)時沒有收據,交件帶 --base=<包基底>
  let base = raw.localChecks?.base
  if (baseRef) { const r = git(repo, ['rev-parse', '--verify', `${baseRef}^{commit}`]); if (!r.ok) { err(`  ✗ --base=${baseRef} 解不出 commit:${r.err.trim()}`); return 2 } base = r.out.trim() }
  if (res.doc && !base) out(`  ⚠ 回寫檢查沒跑:草稿沒有收據,也沒帶 --base=<包基底>(沒量到,不是通過)`)
  const movedBase = dispatchBaseNotice(repo, base)
  if (movedBase) out(`  ⓘ ${pkg ?? file}:${movedBase}`)
  if (res.doc && /^[0-9a-f]{40}$/.test(base ?? '')) {
    try {
      for (const e of await draftWriteBackProblems({ repo, base, doc: res.doc })) res.problems.push(`${pkg ?? file} 回寫(${base.slice(0, 8)}..HEAD,套上這份草稿之後;整合分支 CI 的 backlog-reconcile 同一套):${e}`)
    } catch (e) { err(`  ✗ 回寫檢查量不到:${e.message}`); return 2 }
  }
  // 套用後的目標句(草稿的 goalRowReplace 可能改了列;與 --apply 同一份)
  const coverageText = res.coverageText ?? inputs.coverageText
  const appliedCoverage = coverageText ? JSON.parse(coverageText) : null
  if (res.doc) for (const p of scheduleProblems({ before: inputs.itemsDoc, after: res.doc, coverage: appliedCoverage, version, files: inputs.files, transcripts, transcriptRoots })) res.problems.push(`${pkg ?? file} 排程:${p}`)
  const aligned = await draftAlignmentProblems({ repo, pkg: pkg ?? file, raw, coverage: appliedCoverage, coverageText: res.coverageText ?? null, itemsDoc: inputs.itemsDoc, others: otherDrafts, ledgerSection: JSON.parse(inputs.ledgerText).releases?.[version] ?? {}, listed: listedDerivedKeys(readText(repo, MERGE_POINT_LEDGER_PATH), version, [...otherDrafts, { pkg: pkg ?? file, raw }]) })
  res.problems.push(...aligned.problems)
  if (res.doc) res.problems.push(...alignmentOpenItemProblems([{ pkg: pkg ?? file, raw }], res.doc, res.idMaps))
  res.logs.push(...aligned.logs)
  // 逐狀態對照收據(BL-509 (2)):改到的檔量不到時 consumerImpact 已經紅並說明,這裡不重報
  const changedForStates = changedPathsOfDraft(repo, raw)
  if (changedForStates.error) res.logs.push(`stateCompare 沒判:${changedForStates.error.slice(0, 60)}…(同 consumerImpact 那一條)`)
  else {
    const sc = await stateCompareProblems({ repo, raw, changed: changedForStates, draftDir: dirname(resolve(file)) })
    res.problems.push(...sc.problems.map((p) => `${pkg ?? file} ${p}`))
    res.logs.push(...[...sc.logs, ...timingReminders({ repo, raw, changed: changedForStates, triggered: sc.triggered, draftDir: dirname(resolve(file)) })].map((l) => `${pkg ?? file} ${l}`))
  }
  if (!others.length) res.logs.push('沒帶 --others:新項同族只比了正本的未結項,沒比別包草稿的新項(合回時 --apply 會比全部草稿)')
  for (const p of hookProblems(repo)) res.problems.push(`${pkg ?? file} 工作樹:${p}`)
  const tracked = reportText !== null ? reportTrackingCheck(reportText, raw, report) : null
  // 子代理寫的「要 user 決定」(BL-753 ⑥ + BL-767):草稿 askUser 與 --report 的報告句子,同一套判定(--apply 對 manifest 的報告再跑一次)
  const asked = userAskProblems({ pkg: pkg ?? file, raw, reports: reportText !== null ? [{ label: report, text: reportText }] : [], files: inputs.files, ssot: readAskRouteSsot(repo) })
  res.problems.push(...asked.problems)
  res.logs.push(...asked.logs)
  if (tracked) {
    for (const m of tracked.instrument) res.problems.push(`${pkg ?? file} 儀器失效 ${m}`)
    for (const p of tracked.problems) res.problems.push(`${pkg ?? file} ${p}`)
    res.logs.push(`報告 ${report}:宣告 ${tracked.declared ?? '(沒寫)'} 條、標了「${TRACKING_MARK}」的行 ${tracked.marked} 行`)
  }
  out(`=== 共用檔草稿交件檢查(${file};對 ${version} 試套,不寫檔${reportText !== null ? `;報告 ${report} 的「${TRACKING_MARK}」逐行對草稿` : ''})===`)
  printResult(res, { out, err })
  // 新登記的原話:實作者手上通常沒有 user 的對話紀錄,這裡只印對照結果、不擋;合回(--apply)時協調者那一關才擋(BL-314 (1))
  if (res.newQuotes?.length) {
    const v = verifyQuotesAgainstTranscripts(res.newQuotes, { transcripts, ...(transcriptRoots ? { roots: transcriptRoots } : {}) })
    const q = quoteProvenanceProblems(res.newQuotes, v)
    for (const line of [...q.logs, ...q.problems]) out(`  ℹ 原話(合回時擋):${line}`)
  }
  if (res.problems.length) { err(`草稿 FAIL:${res.problems.length} 項(形狀:${DRAFT_SCHEMA_PATH})${tracked?.instrument.length ? ';報告比對儀器失效(沒比到不是通過)' : ''}`); return tracked?.instrument.length ? 2 : 1 }
  out('草稿 PASS')
  return 0
}

/**
 * 上一個合回點記了沒(BL-773;--apply 與 --apply --dry-run 在寫任何檔之前呼叫)。
 * work-process.md「合回點」:「每個合回點記一次實測」—— 寫入者 scripts/tools/agent-token-readback.mjs --record,原本唯一的讀者是
 * release:status 的防線健康(發版前才列),中間幾十個合回點漏記也不會被發現(0.1.0-beta.168 接手後 mpmenus / mpci4 / mp3rec / mprj / mpclose 都沒記)。
 * 判法不另寫:scripts/lib/defense-health.mjs pushedMergePointGap = classifyMergePoints(同一支)× 範圍取上一次推送的 commit;
 * 這一輪新合、還沒推的 merge commit 不算漏(還沒讀 CI、記不了)。帳本讀工作樹那一份(--record 寫完還沒 commit 也算記了)。
 * 回 { problems, logs, instrument }:漏記 → problems 一條,帶該跑的 --record 指令;git / 帳本讀不到 → instrument(exit 2,不當成通過)。
 * 依賴可注入(--selftest 用 deps.git / deps.ledgerText)。
 */
export async function mergePointRecordCheck({ repo = ROOT, version = null, deps = {} } = {}) {
  const { pushedMergePointGap } = await import('../../lib/defense-health.mjs')
  const gitAt = deps.git ?? ((args) => { const r = git(repo, args); return { ok: r.ok, stdout: r.out } })
  let ledger = null
  try { ledger = JSON.parse(deps.ledgerText ?? readText(repo, MERGE_POINT_LEDGER_PATH)) } catch (e) {
    return { problems: [`合回點紀錄:讀不到 ${MERGE_POINT_LEDGER_PATH}(${e.message})—— 證明不了上一個合回點有記(量不到不是通過)`], logs: [], instrument: true }
  }
  const gap = pushedMergePointGap({ ledger, git: gitAt, version })
  const at = gap.pushed?.sha ? `${(gap.pushed.refs ?? []).map((ref) => ref.replace(/^refs\/remotes\//, '')).join('、')} = ${gap.pushed.sha.slice(0, 9)}` : null
  if (gap.ok) {
    return { problems: [], instrument: false, logs: [at
      ? `合回點紀錄:上一次推送(${at})以前的 ${gap.merges.length} 個合回 merge commit 都在帳本某一筆的涵蓋範圍(這一輪還沒推的不算)`
      : '合回點紀錄:這條分支的第一父鏈上沒有 refs/remotes/origin/* 指到的 commit(還沒推送過),沒有已推送的合回點要記'] }
  }
  if (gap.instrument) return { problems: [`合回點紀錄:量不到 —— ${gap.reason}(沒量到不是通過)`], logs: [], instrument: true }
  const head = gap.pushed.sha
  return {
    instrument: false, logs: [],
    problems: [[
      `合回點紀錄:上一次推送(${at})帶上去的合回點還沒記 —— ${gap.reason}`,
      '  讀完那一輪 CI 第一次讀回之後先記一筆,再重跑這次 --apply(這一輪新合、還沒推的 merge commit 不算漏;CI 還沒讀完就等它讀完):',
      `  node scripts/tools/agent-token-readback.mjs --session=<主 session .jsonl> --record=<合回點代號> --version=${version ?? '<版號>'} --packages=<包,包> --required-fixes=<包:數,包:數> --ci-run=<run id> --ci-first=<success|failure|…> --head=${head}`,
      '  對話紀錄不在這台電腦 → --session 換成 --no-transcript=<理由>;查不到可核實的必修數 → --required-fixes-unmeasured=<包,包>:<理由>(記量不到,不寫 0、不拿別的 session 代替;拿回來後 --fill=<合回點代號> 補)',
    ].join('\n')],
  }
}

export async function runApply({ repo = ROOT, manifestPath, only = null, dryRun = false, generate = true, verifiedAt = null, messageFile = null, transcripts = [], transcriptRoots = undefined, recordCheck = mergePointRecordCheck, screensOf = changedScreens, out = console.log, err = console.error }) {
  let manifest
  try { manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) } catch (e) { err(`讀不到 manifest ${manifestPath}:${e.message}`); return 2 }
  const mProblems = []
  for (const k of Object.keys(manifest)) if (!['$comment', 'version', 'drafts', 'sessions'].includes(k)) mProblems.push(`manifest:不認得的欄位「${k}」(只有 version、drafts、sessions)`)
  // sessions:這一版 user 說過話的 session(BL-314 第 3 列);不寫 = 沒比對,不是都登記了 → 用法錯
  if (!Array.isArray(manifest.sessions) || !manifest.sessions.length) mProblems.push('manifest.sessions 要列這一版 user 說過話的 session 編號(8 碼起頭;紀錄不在本機寫 { session, quotesUnverified: "<理由>" })—— 合回時逐則比對 user 訊息有沒有登記(BL-314)')
  else for (const [i, s] of manifest.sessions.entries()) {
    const ok = typeof s === 'string' ? /^[0-9a-f]{8}/i.test(s)
      : (s && typeof s === 'object' && Object.keys(s).every((k) => ['session', 'quotesUnverified', 'asks'].includes(k)) && /^[0-9a-f]{8}/i.test(s.session ?? '')
        && ('quotesUnverified' in s || 'asks' in s)
        && (!('quotesUnverified' in s) || (typeof s.quotesUnverified === 'string' && s.quotesUnverified.trim().length >= 6))
        && (!('asks' in s) || (typeof s.asks === 'string' && s.asks.trim())))
    if (!ok) mProblems.push(`manifest.sessions[${i}]:要是 session 編號(8 碼起頭),或 { session, asks: "<那一台的清點檔>" } / { session, quotesUnverified: "<理由,至少 6 個字>" }`)
  }
  if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/.test(manifest.version || '')) mProblems.push('manifest.version 不是版號')
  if (!Array.isArray(manifest.drafts)) mProblems.push('manifest.drafts 要是陣列')
  for (const [i, d] of (manifest.drafts ?? []).entries()) {
    for (const k of Object.keys(d)) if (!['pkg', 'path', 'pending', 'localChecksWaiver', 'reviewChecks', 'quotesUnverified', 'report', 'noReport'].includes(k)) mProblems.push(`manifest.drafts[${i}]:不認得的欄位「${k}」(只有 pkg、path、pending、localChecksWaiver、reviewChecks、quotesUnverified、report、noReport)`)
    if ('localChecksWaiver' in d && (typeof d.localChecksWaiver !== 'string' || d.localChecksWaiver.trim().length < 6)) mProblems.push(`manifest.drafts[${i}](${d.pkg}):localChecksWaiver 要寫理由(至少 6 個字)`)
    if ('report' in d && !(typeof d.report === 'string' ? d.report.trim() : Array.isArray(d.report) && d.report.length && d.report.every((p) => typeof p === 'string' && p.trim()))) mProblems.push(`manifest.drafts[${i}](${d.pkg}):report 要是報告路徑或路徑陣列(至少一份,相對 manifest 所在資料夾)`)
    if ('noReport' in d && (typeof d.noReport !== 'string' || d.noReport.trim().length < 6)) mProblems.push(`manifest.drafts[${i}](${d.pkg}):noReport 要寫理由(至少 6 個字;為什麼這一包沒有規格核對報告)`)
    if ('report' in d && 'noReport' in d) mProblems.push(`manifest.drafts[${i}](${d.pkg}):report 與 noReport 只能寫一個`)
    if ('quotesUnverified' in d && (typeof d.quotesUnverified !== 'string' || d.quotesUnverified.trim().length < 6)) mProblems.push(`manifest.drafts[${i}](${d.pkg}):quotesUnverified 要寫理由(至少 6 個字;為什麼對話紀錄不在本機)`)
    if (typeof d.pkg !== 'string' || !d.pkg) mProblems.push(`manifest.drafts[${i}]:沒有 pkg`)
    if (!d.pending && typeof d.path !== 'string') mProblems.push(`manifest.drafts[${i}](${d.pkg}):沒有 path`)
  }
  if (only && !(manifest.drafts ?? []).some((d) => d.pkg === only)) mProblems.push(`--only=${only}:manifest 沒有這一包(有 ${(manifest.drafts ?? []).map((d) => d.pkg).join('、')})`)
  if (mProblems.length) { for (const p of mProblems) err(`  ✗ ${p}`); return 2 }
  const baseDir = dirname(manifestPath)
  const drafts = []
  for (const d of manifest.drafts.filter((x) => !x.pending && (!only || x.pkg === only))) {
    try { drafts.push({ pkg: d.pkg, raw: JSON.parse(readFileSync(resolve(baseDir, d.path), 'utf8')), dir: dirname(resolve(baseDir, d.path)), waiver: d.localChecksWaiver ?? null, review: d.reviewChecks, noReport: d.noReport ?? null, reports: [] }) } catch (e) { err(`  ✗ ${d.pkg}:讀不到草稿 ${d.path}:${e.message}`); return 2 }
    for (const path of [d.report ?? []].flat()) {
      try { drafts.at(-1).reports.push({ label: path, text: readFileSync(resolve(baseDir, path), 'utf8') }) } catch (e) { err(`  ✗ ${d.pkg}:讀不到報告 ${path}:${e.message}(沒讀到不是通過)`); return 2 }
    }
  }
  const inputs = repoInputs(repo)
  const va = verifiedAt ? { sha: verifiedAt, ref: '--verified-at' } : defaultVerifiedAt(repo)
  if (!/^[0-9a-f]{7,40}$/.test(va.sha)) { err(`verifiedAt「${va.sha}」不是 commit 短碼`); return 2 }
  const res = applyDrafts({ version: manifest.version, drafts, ...inputs, verifiedAt: va.sha })
  out(`=== 合回點套共用檔草稿(版本 ${manifest.version};verifiedAt = ${va.sha}(${va.ref});${drafts.length} 份)===`)
  // 上一個合回點記了沒(BL-773;work-process.md「合回點」每個合回點記一次實測):在寫任何檔之前判,紅了一個檔都不寫
  const recorded = await recordCheck({ repo, version: manifest.version })
  for (const line of recorded.logs) out(line)
  res.problems.push(...recorded.problems)
  if (only) out(`--only=${only}:只套這一包(其餘 ${manifest.drafts.length - 1} 列不動)`)
  for (const d of manifest.drafts.filter((x) => x.pending && (!only || x.pkg === only))) out(`待補 ${d.pkg}:${d.pending}(這一列沒有套)`)
  const appliedCoverage = res.coverageText ? JSON.parse(res.coverageText) : null
  let reportInstrument = false
  const listed = listedDerivedKeys(readText(repo, MERGE_POINT_LEDGER_PATH), manifest.version, drafts)
  for (const d of drafts) {
    const aligned = await draftAlignmentProblems({ repo, pkg: d.pkg, raw: d.raw, coverage: appliedCoverage, coverageText: res.coverageText ?? null, itemsDoc: inputs.itemsDoc, others: drafts.filter((x) => x !== d), waived: Boolean(d.waiver), apply: true, ledgerSection: JSON.parse(inputs.ledgerText).releases?.[manifest.version] ?? {}, listed })
    res.problems.push(...aligned.problems)
    res.logs.push(...aligned.logs)
    // 報告「記追蹤」逐行對草稿的強制點(work-process.md「每一包」第 6 點;交件時核對報告還不存在)
    const reported = manifestReportProblems(d)
    if (reported.instrument) reportInstrument = true
    res.problems.push(...reported.problems)
    res.logs.push(...reported.logs)
    // 畫面問答有沒有逐題記(BL-1076;visual-audit 技能):改到看得見的元件才要;只寫 noReport 也紅(沒有人看過畫面)
    const screens = await screensOf({ repo, raw: d.raw })
    const asked10 = screenQuestionProblems({ ...screens, reports: d.reports ?? [], questions: screenQuestionNumbers(readText(repo, SCREEN_QUESTIONS_PATH)) })
    if (asked10.instrument) reportInstrument = true
    res.problems.push(...asked10.problems.map((p) => `${d.pkg} 畫面問答 ${p}`))
    res.logs.push(`畫面問答 ${d.pkg}:${screens.visible === null ? `要不要記量不到(${screens.reason})` : screens.visible ? `${asked10.screens} 個畫面(改到 ${screens.components.join('、') || '全站檔'})` : '沒改到看得見的元件,不用記'}`)
    // 子代理寫的「要 user 決定」(BL-753 ⑥ + BL-767):協調者轉給 user 之前,草稿 askUser 與 manifest 的報告同一套判定
    const asked = userAskProblems({ pkg: d.pkg, raw: d.raw, reports: d.reports ?? [], files: inputs.files, ssot: readAskRouteSsot(repo) })
    res.problems.push(...asked.problems)
    res.logs.push(...asked.logs)
    if (d.waiver) { out(`不驗本機檢查收據 ${d.pkg}:${d.waiver}`); continue }
    for (const p of localChecksProblems(d.raw.localChecks, { repo, mode: 'apply' })) res.problems.push(`${d.pkg} localChecks:${p}`)
    for (const step of d.raw.localChecks?.baseRed ?? []) out(`  ⓘ ${d.pkg}:${step} 在包的基底就紅,不算這一包的 —— 在整合分支修`)
    for (const p of reviewChecksProblems(d.review, d.raw.localChecks, { repo, baseDir })) res.problems.push(`${d.pkg} reviewChecks:${p}`)
  }
  // 新登記的原話對本機對話紀錄(BL-314 (1)):協調者手上有 user 的對話紀錄,這一關擋;quotesUnverified 只豁免「量不到」
  if (res.newQuotes?.length) {
    const waivers = new Map(manifest.drafts.filter((x) => x.quotesUnverified).map((x) => [x.pkg, x.quotesUnverified]))
    const v = verifyQuotesAgainstTranscripts(res.newQuotes, { transcripts, ...(transcriptRoots ? { roots: transcriptRoots } : {}) })
    const q = quoteProvenanceProblems(res.newQuotes, v, { waivers })
    res.logs.push(...q.logs)
    res.problems.push(...q.problems)
  }
  // 排程:新項要排版、往後移要合格理由(同 --check-draft;原話理由另對 manifest.sessions 指名的對話紀錄)
  if (res.doc) {
    const sessionFiles = findSessionTranscripts((manifest.sessions ?? []).map((entry) => (typeof entry === 'string' ? entry : entry.session)), ...(transcriptRoots ? [transcriptRoots] : []))
    for (const p of scheduleProblems({ before: inputs.itemsDoc, after: res.doc, coverage: appliedCoverage, version: manifest.version, files: inputs.files, transcripts: [...new Set([...transcripts, ...sessionFiles])], transcriptRoots })) res.problems.push(`排程:${p}`)
  }
  // user 說過的話有沒有都判過(登記進某一項,或標非任務):manifest.sessions 逐則比對(BL-314 第 3 列;不判不收)
  {
    const s = sessionPromptProblems(manifest.sessions, res.doc, { transcripts, ...(transcriptRoots ? { roots: transcriptRoots } : {}) })
    res.logs.push(...s.logs)
    res.problems.push(...s.problems)
    // 使用者對別台說的每一則(BL-839):兩台以上時驗各台附的清點檔;只有一台整段略過
    const statuses = new Map((res.doc?.items ?? inputs.itemsDoc.items).map((item) => [item.id, item.status]))
    const statusOf = (id) => { const [, pkg, fresh] = /^([\w-]+):(BL-NEW-\d+)$/.exec(id) ?? []; return statuses.get(pkg ? res.idMaps?.get(pkg)?.get(fresh) : id) ?? null }
    const asks = sessionAsksProblems(manifest.sessions, { manifestDir: dirname(resolve(manifestPath)), statusOf, transcripts, ...(transcriptRoots ? { roots: transcriptRoots } : {}) })
    res.logs.push(...asks.logs)
    res.problems.push(...asks.problems)
  }
  // 包 × 目標表(holistic §5「合回點」):印出來,寫進合回點帳本的 alignments(防線健康讀)
  const goalIds = (appliedCoverage?.goals ?? []).filter(goalIsActive).map((goal) => goal.id)
  // 同一版逐包累加(BL-707):每一次套都讀帳本同一版那一筆,這一次的包換新、別包的列留著(不只 --only)
  const priorAlignment = priorAlignmentOf(JSON.parse(readText(repo, MERGE_POINT_LEDGER_PATH)), manifest.version)
  // 逐狀態對照摘要(BL-708):每包交了沒、幾處差異、收據路徑,寫進這一包的列(讀不到的照實記量不到)
  for (const d of drafts) d.stateCompare = await stateCompareSummary({ repo, raw: d.raw, draftDir: d.dir })
  // 規格核對判「做多」幾處(G-33 前半):從 manifest 指的報告讀「做多 N 處」那一行,寫進這一包的列(沒寫 = 量不到,不擋)
  const { reviewUsageOf } = await import('../../tools/agent-token-readback.mjs')
  for (const d of drafts) {
    d.review = { ...overreachRecord({ reports: d.reports, noReport: d.noReport }), ...(d.reports?.length ? { usage: reviewUsageOf(d.reports) } : {}) }
    out(`規格核對做多 ${d.pkg}:${d.review.overreach === null ? `量不到(${d.review.reason})` : `${d.review.overreach} 處(${d.review.reports} 份報告)`}`)
    if (d.review.usage) out(`規格核對花費 ${d.pkg}:${d.review.usage.unmeasured ? `量不到(${d.review.usage.unmeasured})` : `新處理 ${d.review.usage.tokens.fresh} token`}`)
  }
  const table = accumulateAlignment(priorAlignment, alignmentTable(drafts.map((d) => ({ pkg: d.pkg, raw: d.raw, waived: Boolean(d.waiver), stateCompare: d.stateCompare, review: d.review })), res.idMaps), new Date().toISOString())
  for (const d of drafts) out(`逐狀態對照 ${d.pkg}:${d.stateCompare.required === null ? `要不要交量不到(${d.stateCompare.reason})` : d.stateCompare.required ? (d.stateCompare.submitted ? `交了 ${d.stateCompare.receipts.length} 份,差異 ${d.stateCompare.receipts.map((row) => row.diffs ?? '量不到').join('、')} 處` : '改到預覽看得見的檔卻沒交收據') : (d.stateCompare.submitted ? `沒改到看得見的檔,仍交了 ${d.stateCompare.receipts.length} 份` : '沒改到看得見的檔,不用交')}`)
  if (priorAlignment) out(`包 × 目標表:同一版帳本已有 ${priorAlignment.packages?.length ?? 0} 包的列(${(priorAlignment.packages ?? []).map((x) => x.pkg).join('、') || '無'}),逐包累加(這一次套的包取這一次的列,其餘留著一起判)`)
  for (const line of [...formatAlignmentTable(table, goalIds), ...derivedShownLines(derivedShownList(table.packages))]) out(line)
  // 同一個目標指到不同項只在表上標 ⚠、不擋(work-process.md v20);判部分 / 違反的列要指到未結項(套上草稿之後的正本、佔號取號後)
  if (res.doc) res.problems.push(...alignmentOpenItemProblems(drafts.map((d) => ({ pkg: d.pkg, raw: d.raw })), res.doc, res.idMaps))
  // 包內 repo 檔殘留佔號:合回只換共用檔,實作者寫進其他檔的佔號逐包列出要換成的號(只印、不擋;0.1.0-beta.168 包 placeholder)
  if (res.idMaps) await printPlaceholderResidue({ repo, drafts, idMaps: res.idMaps, out })
  printResult(res, { out, err })
  if (!res.problems.length && messageFile) {
    const { checkPendingMessage } = await import('./backlog-reconcile.mjs')
    const message = readFileSync(resolve(messageFile), 'utf8')
    let errors, label
    try { ({ errors, label } = await checkPendingMessage({ repo, message, headItems: new Map(res.doc.items.map((i) => [i.id, i])) })) } catch (e) { err(`  ✗ --message:${e.message}`); return 2 }
    for (const e of errors) res.problems.push(`合回 commit 說明(${messageFile}):${e}`)
    if (errors.length) for (const e of errors) err(`  ✗ 合回 commit 說明:${e}`)
    else out(`合回 commit 說明:接在 ${label} 之後、對套用後的正本,backlog-reconcile 整套判定綠`)
  }
  if (res.problems.length) { err(`套用 FAIL:${res.problems.length} 項 —— 一個檔都沒寫${reportInstrument ? ';報告比對儀器失效(沒比到不是通過)' : ''}${recorded.instrument ? ';合回點紀錄量不到(沒量到不是通過)' : ''}`); return reportInstrument || recorded.instrument ? 2 : 1 }
  if (dryRun) { out('--dry-run:沒有寫檔'); return 0 }
  writeFileSync(join(repo, ITEMS_PATH), JSON.stringify(res.doc, null, 2) + '\n')
  writeFileSync(join(repo, LEDGER_PATH), res.ledgerText)
  {
    const mergeLedger = JSON.parse(readText(repo, MERGE_POINT_LEDGER_PATH))
    for (const { pkg, raw, waiver } of drafts) {
      if (waiver || !raw.localChecks) continue
      try {
        if (saveReceiptTiming(repo, raw.localChecks)) table.packages.find((entry) => entry.pkg === pkg).timingHead = raw.localChecks.head
      } catch { out(`⚠ ${pkg} 無法暫存計時，記帳時請帶 --receipts=<收據>`) }
    }
    const { homeAgnosticText, ledgerText } = await import('../../tools/agent-token-readback.mjs')
    mergeLedger.alignments = withAlignmentEntry(mergeLedger.alignments, ledgerAlignmentEntry({ version: manifest.version, goals: goalIds, table }, homeAgnosticText))
    writeFileSync(join(repo, MERGE_POINT_LEDGER_PATH), ledgerText(mergeLedger))
  }
  if (res.coverageText !== inputs.coverageText) writeFileSync(join(repo, GOAL_COVERAGE_PATH), res.coverageText)
  if (generate) {
    const r = spawnSync(process.execPath, ['scripts/generators/backlog.mjs', '--generate'], { cwd: repo, encoding: 'utf8' })
    out(r.stdout.trim()); if (r.stderr.trim()) err(r.stderr.trim())
    if (r.status !== 0) { err(`backlog.mjs --generate 結束碼 ${r.status}`); return 1 }
  }
  out(`已寫入 ${ITEMS_PATH}、${LEDGER_PATH}、${MERGE_POINT_LEDGER_PATH}(alignments)${res.coverageText !== inputs.coverageText ? `、${GOAL_COVERAGE_PATH}` : ''}${generate ? '、user-view.md' : ''}`)
  return 0
}

export function runFormatLedger({ repo = ROOT, base = 'HEAD', out = console.log, err = console.error }) {
  const text = readText(repo, LEDGER_PATH)
  const baseRaw = git(repo, ['show', `${base}:${LEDGER_PATH}`])
  if (!baseRaw.ok) { err(`讀不到 ${base}:${LEDGER_PATH}`); return 2 }
  let fixed
  try { fixed = formatLedgerText(text, baseRaw.out) } catch (e) { err(`帳本重排 FAIL:${e.message}`); return 1 }
  if (fixed === text) { out('帳本排版已是共用寫回函式的輸出,沒有改'); return 0 }
  writeFileSync(join(repo, LEDGER_PATH), fixed)
  out(`帳本已重排:最後一節以外取回 ${base} 的原文,最後一節照共用排版(${text.split('\n').length} → ${fixed.split('\n').length} 行)`)
  return 0
}

// ── 派工前查手寫檔交集(BL-322)────────────────────────────────────────────────
// 錨:0.1.0-beta.161 相依的小包平行派,合回時撞手寫檔衝突退回 —— trig2c 5 檔、cost 7 檔(兩次)、lists、trace 各多一輪來回(BL-322 evidence[0])。
// 生成檔(取一邊後 governance:generate 重生)與共用檔(各包只交草稿、合回時 --apply 套)不會讓合回退回,不算;其餘一律算(寧多勿少)。
/** 只交草稿的共用檔(work-process.md「合回點」;--apply 套進去的那三份) */
export const SHARED_DRAFT_FILES = Object.freeze([ITEMS_PATH, LEDGER_PATH, GOAL_COVERAGE_PATH])

/**
 * 純函式:各包的檔 → 兩兩的手寫檔交集。files 可寫資料夾(以 / 結尾 = 底下全部),兩邊任一邊是資料夾、另一邊在它底下就算交集(印較具體的那個)。
 * @param {{ packages: { pkg: string, files: string[] }[], isGenerated: (path: string) => boolean, shared?: readonly string[] }} input
 * @returns {{ pairs: { a: string, b: string, files: string[] }[], excluded: { path: string, why: string }[] }}
 */
export function handwrittenOverlap({ packages, isGenerated, shared = SHARED_DRAFT_FILES }) {
  const excluded = new Map()
  const keep = (path) => {
    if (shared.includes(path)) { excluded.set(path, '共用檔:各包只交草稿,合回時 --apply 套'); return false }
    if (!path.endsWith('/') && isGenerated(path)) { excluded.set(path, 'build graph 宣告的生成檔:取一邊後 governance:generate 重生'); return false }
    return true
  }
  const lists = packages.map(({ pkg, files }) => ({ pkg, files: [...new Set(files)].filter(keep) }))
  const meets = (x, y) => (x === y ? x : x.endsWith('/') && y.startsWith(x) ? y : y.endsWith('/') && x.startsWith(y) ? x : null)
  const pairs = []
  for (let i = 0; i < lists.length; i += 1) {
    for (let j = i + 1; j < lists.length; j += 1) {
      const files = new Set()
      for (const x of lists[i].files) for (const y of lists[j].files) { const hit = meets(x, y); if (hit) files.add(hit) }
      if (files.size) pairs.push({ a: lists[i].pkg, b: lists[j].pkg, files: [...files].sort() })
    }
  }
  return { pairs, excluded: [...excluded].map(([path, why]) => ({ path, why })) }
}

/** --overlap:讀 plan.json(派工前)或各分支實際改到的檔(--base),印兩兩交集;有交集 exit 1 */
export async function runOverlap({ repo = ROOT, planPath = null, base = null, branches = [], isGenerated = null, out = console.log, err = console.error }) {
  let packages
  if (planPath) {
    let plan
    try { plan = JSON.parse(readFileSync(planPath, 'utf8')) } catch (e) { err(`讀不到派工計畫 ${planPath}:${e.message}`); return 2 }
    const ok = Array.isArray(plan?.packages) && plan.packages.length >= 2 && plan.packages.every((x) => typeof x?.pkg === 'string' && x.pkg && Array.isArray(x.files) && x.files.every((f) => typeof f === 'string' && f && !f.startsWith('/')))
    if (!ok) { err('派工計畫形狀不對:要 { "packages": [{ "pkg": "<包名>", "files": ["<repo 相對路徑或以 / 結尾的資料夾>"] }, …] },至少兩包'); return 2 }
    packages = plan.packages
  } else {
    if (!base || branches.length < 2) { err('用法:--overlap <plan.json>,或 --overlap --base=<ref> <分支> <分支> …(至少兩條)'); return 2 }
    packages = []
    for (const br of branches) {
      const r = changedFilesBetween(repo, `${base}...${br}`)
      if (r.error) { err(`讀不到 ${base}...${br} 的改動:${r.error}`); return 2 }
      packages.push({ pkg: br, files: r.paths })
    }
  }
  const { pairs, excluded } = handwrittenOverlap({ packages, isGenerated: isGenerated ?? await generatedPredicate(repo) })
  out(`手寫檔交集(BL-322):${packages.length} 包、各 ${packages.map((x) => `${x.pkg} ${x.files.length} 檔`).join(' / ')}`)
  if (excluded.length) out(`  不算 ${excluded.length} 檔(例 ${excluded[0].path}:${excluded[0].why})`)
  for (const pr of pairs) out(`  ✗ ${pr.a} × ${pr.b}:${pr.files.length} 檔 —— ${pr.files.join(', ')}`)
  if (pairs.length) { out(`有交集 ${pairs.length} 對 → 串行派或併成一包(work-process.md「合回點」)`); return 1 }
  out('沒有交集:可以平行派')
  return 0
}

// ── (b) 解衝突:非生成檔整份取一邊 ────────────────────────────────────────────
/**
 * 衝突標記檔(merge.conflictStyle=merge)每一塊都取同一邊,回傳文字。標記不成對 → 丟 InstrumentError。純函式。
 */
export function pickSide(merged, side) {
  const lines = merged.split(/(?<=\n)/)
  let state = 'normal'
  let out = ''
  for (const line of lines) {
    const body = line.replace(/\r?\n$/, '')
    if (state === 'normal' && /^<{7}(?: |$)/.test(body)) { state = 'ours'; continue }
    if (state === 'ours' && /^={7}$/.test(body)) { state = 'theirs'; continue }
    if (state === 'theirs' && /^>{7}(?: |$)/.test(body)) { state = 'normal'; continue }
    if (state === 'normal' || state === side) out += line
  }
  if (state !== 'normal') throw new InstrumentError('衝突標記不成對')
  return out
}

/** 同一行出現幾次算幾次 */
function countLines(lines) {
  const n = new Map()
  for (const l of lines) n.set(l, (n.get(l) ?? 0) + 1)
  return n
}

/**
 * 逐塊解(blockwise)與實際解完的那一份(actual)差在哪:頭尾相同的行先去掉,中間那段 added = 逐塊解有、actual 沒有的行
 * (被整份取蓋掉的那幾行,同一行出現幾次算幾次),removed = actual 有、逐塊解沒有的行(另一邊刪掉、被整份取加回來的)。純函式。
 */
export function lostLinesOf(blockwise, actual) {
  const a = blockwise.split('\n')
  const b = actual.split('\n')
  let s = 0
  while (s < a.length && s < b.length && a[s] === b[s]) s++
  let ea = a.length
  let eb = b.length
  while (ea > s && eb > s && a[ea - 1] === b[eb - 1]) { ea--; eb-- }
  const inActual = countLines(b.slice(s, eb))
  const inBlockwise = countLines(a.slice(s, ea))
  const added = []
  for (const l of a.slice(s, ea)) { const n = inActual.get(l) ?? 0; if (n > 0) inActual.set(l, n - 1); else added.push(l) }
  const removed = []
  for (const l of b.slice(s, eb)) { const n = inBlockwise.get(l) ?? 0; if (n > 0) inBlockwise.set(l, n - 1); else removed.push(l) }
  return { added, removed }
}

/** lines 裡在 text 找不到的行(同一行要出現幾次就要找到幾次;text = null = 檔不在 → 全缺)。純函式。 */
export function missingLines(lines, text) {
  if (text == null) return [...lines]
  const have = countLines(text.split('\n'))
  const missing = []
  for (const l of lines) { const n = have.get(l) ?? 0; if (n > 0) have.set(l, n - 1); else missing.push(l) }
  return missing
}

/** 只有括號、逗號、分號或空白的行到處都有,在終點找得到不代表蓋掉的那一段補回來了(BL-763)。 */
const TELLING_LINE_RE = /[^\s{}()[\],;]/
/**
 * 純判定。conflicts = [{ path, ours, theirs, merged, actual }](文字;actual = 解完的那一份,刪除 = null)。
 * 整份等於某一邊、而「每一塊都取那一邊」的結果跟那一邊不同(= 另一邊在衝突塊以外還有 git 自動併進來的改動)→ 違規。
 * isGenerated(path) 為真的(build graph 宣告的生成檔)不判;沒有衝突標記的(二進位、無法逐塊解)不判。
 * headTextOf(path) = 範圍終點(HEAD / index)該檔的文字(不在 = null):給了就看被蓋掉的行(lostLinesOf 的 added)在終點是不是逐行都在 ——
 * 都在 → 放進 restored(已由後續 commit 補回,不算違規);缺 → 違規並帶 missing;蓋掉的只有刪除(added 是空的)→ 判不了補回,照違規。
 * 只有括號 / 空白的行不拿來比;一段只剩這種行 → 判不了補回,照違規(bracketsOnly)。
 * missingOf 只給 --selftest 換成突變用。
 */
export function wholeSideTakes({ conflicts, isGenerated, headTextOf = null, missingOf = missingLines }) {
  const violations = []
  const skipped = []
  const restored = []
  for (const c of conflicts) {
    // side 由呼叫端用物件 id 先判好(不用讀內容);沒給就比文字
    const side = c.side !== undefined ? c.side
      : c.actual == null || c.ours == null || c.theirs == null ? null : c.actual === c.ours ? 'ours' : c.actual === c.theirs ? 'theirs' : null
    if (!side) continue
    if (isGenerated(c.path)) { skipped.push({ path: c.path, why: 'build graph 宣告的生成檔(取一邊後 governance:generate 重生)' }); continue }
    if (!/^<{7}(?: |$)/m.test(c.merged)) { skipped.push({ path: c.path, why: '沒有衝突標記(二進位等,無法逐塊解)' }); continue }
    const blockwise = pickSide(c.merged, side)
    if (blockwise === c.actual) continue
    const a = blockwise.split('\n')
    const b = c.actual.split('\n')
    let line = 0
    while (line < a.length && a[line] === b[line]) line++
    const v = { path: c.path, side, stage: side === 'ours' ? ':2' : ':3', firstLostLine: line + 1 }
    if (headTextOf) {
      const { added: lost } = lostLinesOf(blockwise, c.actual)
      const added = lost.filter((l) => TELLING_LINE_RE.test(l))
      v.lostLines = added
      if (!lost.length) v.deletionsOnly = true
      else if (!added.length) v.bracketsOnly = lost.length
      else {
        v.missing = missingOf(added, headTextOf(c.path))
        if (!v.missing.length) { restored.push(v); continue }
      }
    }
    violations.push(v)
  }
  return { violations, skipped, restored }
}

/** 被蓋掉、但已由別的內容取代而不該補回的行:逐處登記的住處 */
export const SUPERSEDED_PATH = 'scripts/data/merge-superseded-lines.json'
/** 缺的那幾行(照順序、逐字)的指紋;多一行、少一行、改一字都不同 */
export const linesDigest = (lines) => createHash('sha256').update(lines.join('\n')).digest('hex').slice(0, 16)
/**
 * 登記表 × 違規。純函式。violations = [{ merge(完整 sha), path, missing }];textOf(path) = 範圍終點的文字(不在 = null);
 * mergesInRange = 這次查的 merge(完整 sha)。回傳 accepted(可放行的違規 → 那一筆登記)與 problems(登記表自己的問題)。
 * 不在這次範圍的 merge(已經發布的舊版)不判。
 */
export function applySuperseded({ entries, violations, textOf, mergesInRange }) {
  const accepted = new Map()
  const problems = []
  const seen = new Set()
  for (const [i, e] of entries.entries()) {
    const at = `${SUPERSEDED_PATH} entries[${i}]`
    const extra = Object.keys(e).filter((k) => !['merge', 'path', 'missingDigest', 'reason', 'replacedBy'].includes(k))
    if (extra.length) problems.push(`${at}:不認得的欄位 ${extra.join('、')}`)
    if (!/^[0-9a-f]{40}$/.test(e.merge ?? '')) { problems.push(`${at}:merge 要寫完整 40 碼`); continue }
    if (!mergesInRange.has(e.merge)) continue
    const key = `${e.merge} ${e.path}`
    const where = `${at}(${e.merge.slice(0, 8)} ${e.path})`
    if (seen.has(key)) { problems.push(`${where}:同一處登記兩次`); continue }
    seen.add(key)
    if (typeof e.reason !== 'string' || e.reason.trim().length < 15) { problems.push(`${where}:reason 要寫清楚為什麼不補回`); continue }
    const by = e.replacedBy
    if (!by?.file || typeof by.includes !== 'string' || by.includes.trim().length < 10) { problems.push(`${where}:replacedBy 要寫 { file, includes }(取代它的內容,至少 10 字)`); continue }
    if (!(textOf(by.file) ?? '').includes(by.includes)) { problems.push(`${where}:取代它的內容不在 ${by.file}:「${by.includes.slice(0, 80)}」`); continue }
    const v = violations.find((x) => x.merge === e.merge && x.path === e.path)
    if (!v) { problems.push(`${where}:這一處已經不缺行,登記要拿掉`); continue }
    if (!v.missing?.length) { problems.push(`${where}:判不了缺哪幾行(只有刪除或括號),不收登記`); continue }
    const digest = linesDigest(v.missing)
    if (digest !== e.missingDigest) { problems.push(`${where}:缺的行跟登記時不一樣(現在 ${digest},登記 ${e.missingDigest})—— 逐行重看過再改`); continue }
    accepted.set(v, e)
  }
  return { accepted, problems }
}

function mergeTreeConflicts(repo, p1, p2) {
  const r = git(repo, ['-c', 'merge.conflictStyle=merge', 'merge-tree', '--write-tree', '--no-messages', '-z', p1, p2])
  if (r.status !== 0 && r.status !== 1) throw new InstrumentError(`git merge-tree ${p1.slice(0, 8)} ${p2.slice(0, 8)} 失敗:${r.err.trim().slice(0, 160)}`)
  const parts = r.out.split('\0')
  const tree = parts[0]
  const stages = new Map()
  for (const rec of parts.slice(1)) {
    const m = /^(\d+) ([0-9a-f]+) ([123])\t(.+)$/s.exec(rec)
    if (!m) continue
    if (!stages.has(m[4])) stages.set(m[4], {})
    stages.get(m[4])[m[3]] = m[2]
  }
  return { tree, stages }
}
const blob = (repo, spec) => { const r = git(repo, ['cat-file', 'blob', spec]); return r.ok ? r.out : null }
const lazy = (load) => { let v; let done = false; return () => { if (!done) { v = load(); done = true } return v } }

/** 一個 merge 的衝突檔(git merge-tree 重算)。actualOids = Map<path, 解完那一份的物件 id>;內容只在整份等於某一邊時才讀。 */
function conflictsOf(repo, p1, p2, actualOidsOf) {
  const { tree, stages } = mergeTreeConflicts(repo, p1, p2)
  const both = [...stages].filter(([, s]) => s[2] && s[3]) // 一邊刪除 / 改名衝突:不是「整份取用蓋掉逐塊」這一型
  const actualOids = both.length ? actualOidsOf(both.map(([path]) => path)) : new Map()
  return both.map(([path, s]) => {
    const oid = actualOids.get(path) ?? null
    const ours = lazy(() => blob(repo, s[2]))
    const theirs = lazy(() => blob(repo, s[3]))
    const merged = lazy(() => blob(repo, `${tree}:${path}`) ?? '')
    const actual = lazy(() => (oid ? blob(repo, oid) : null))
    return { path, side: oid === s[2] ? 'ours' : oid === s[3] ? 'theirs' : null, get ours() { return ours() }, get theirs() { return theirs() }, get merged() { return merged() }, get actual() { return actual() } }
  })
}
function treeOids(repo, rev, paths) {
  const r = git(repo, ['ls-tree', '-z', rev, '--', ...paths])
  if (!r.ok) throw new InstrumentError(`git ls-tree ${rev.slice(0, 8)} 失敗:${r.err.trim().slice(0, 160)}`)
  return new Map(r.out.split('\0').filter(Boolean).map((rec) => { const m = /^\d+ \w+ ([0-9a-f]+)\t(.+)$/s.exec(rec); return m ? [m[2], m[1]] : null }).filter(Boolean))
}
function indexOids(repo, paths) {
  const r = git(repo, ['ls-files', '-s', '-z', '--', ...paths])
  if (!r.ok) throw new InstrumentError(`git ls-files -s 失敗:${r.err.trim().slice(0, 160)}`)
  return new Map(r.out.split('\0').filter(Boolean).map((rec) => { const m = /^\d+ ([0-9a-f]+) 0\t(.+)$/s.exec(rec); return m ? [m[2], m[1]] : null }).filter(Boolean))
}

async function generatedPredicate(repo) {
  // 只要宣告的 outputs:語意定義那一層就有(含 outputResolvers 展開),不跑 protected-root 分類的全 repo 驗證(那一層本機 37 秒、這裡用不到)
  const { loadGovernanceBuildGraphSemanticDefinition, pathMatches } = await import('./governance-build-graph.mjs')
  const outputs = loadGovernanceBuildGraphSemanticDefinition({ repoRoot: repo }).stages.flatMap((s) => s.outputs)
  if (!outputs.length) throw new InstrumentError('build graph 沒有任何宣告的生成檔 —— 讀錯檔了')
  return (path) => outputs.some((o) => pathMatches(path, o))
}

export async function runResolutions({ repo = ROOT, spec = 'auto', env = process.env, isGenerated = null, out = console.log, err = console.error, missingOf = missingLines }) {
  try {
    const gen = isGenerated ?? await generatedPredicate(repo)
    const merges = []
    // 範圍終點:被蓋掉的行在這裡逐行都在 = 已由後續 commit 補回(見 wholeSideTakes)
    let endLabel = 'HEAD'
    let endTextOf
    if (spec === '--staged') {
      const mh = git(repo, ['rev-parse', '-q', '--verify', 'MERGE_HEAD'])
      if (!mh.ok) throw new InstrumentError('沒有進行中的合併(MERGE_HEAD 不在)—— 解完衝突、git commit 之前跑')
      const head = git(repo, ['rev-parse', 'HEAD']).out.trim()
      merges.push({ label: '進行中的合併(index)', p1: head, p2: mh.out.trim(), actualOidsOf: (paths) => indexOids(repo, paths) })
      endLabel = 'index'
      endTextOf = (path) => blob(repo, `:${path}`)
    } else {
      let range
      if (spec === 'auto') {
        let resolveBase
        try { ({ resolveBase } = await import('./story-layer-drift-invariant.mjs')) } catch (e) { throw new InstrumentError(`載入 resolveBase 失敗:${String(e.message).split('\n')[0]}`) }
        let found
        try { found = resolveBase(repo, [], env) } catch (e) { throw new InstrumentError(`找不到 base:${e.message}`) }
        range = `${found.mergeBase}..HEAD`
      } else {
        if (!/^[^.]+\.\.[^.]*$/.test(spec)) throw new InstrumentError(`要給 auto、--staged 或 <base>..<head>,收到「${spec}」`)
        range = spec
      }
      const headSpec = range.split('..')[1] || 'HEAD'
      const end = git(repo, ['rev-parse', '-q', '--verify', `${headSpec}^{commit}`])
      if (!end.ok) throw new InstrumentError(`範圍終點 ${headSpec} 讀不到`)
      const endRev = end.out.trim()
      if (headSpec !== 'HEAD') endLabel = headSpec
      endTextOf = (path) => blob(repo, `${endRev}:${path}`)
      const r = git(repo, ['rev-list', '--merges', '--parents', range])
      if (!r.ok) throw new InstrumentError(`git rev-list ${range} 失敗:${r.err.trim().slice(0, 160)}`)
      for (const line of r.out.trim().split('\n').filter(Boolean)) {
        const [m, p1, p2] = line.split(' ')
        merges.push({ sha: m, label: m.slice(0, 8), p1, p2, actualOidsOf: (paths) => treeOids(repo, m, paths) })
      }
      out(`=== 合回解衝突檢查(${range};${merges.length} 個 merge commit)===`)
    }
    let bad = 0
    let conflicted = 0
    const found = []
    for (const m of merges) {
      const conflicts = conflictsOf(repo, m.p1, m.p2, m.actualOidsOf)
      conflicted += conflicts.length
      const { violations, skipped, restored } = wholeSideTakes({ conflicts, isGenerated: gen, headTextOf: endTextOf, missingOf })
      for (const s of skipped) out(`  · ${m.label} ${s.path}:整份取一邊,${s.why}`)
      for (const v of restored) out(`  · ${m.label} ${v.path}:整份取一邊蓋掉的改動已由後續 commit 補回(${endLabel} 含全部 ${v.lostLines.length} 行)`)
      for (const v of violations) found.push({ ...v, merge: m.sha ?? null, label: m.label })
    }
    const supersededText = spec === '--staged' ? null : endTextOf(SUPERSEDED_PATH)
    let entries = []
    if (supersededText != null) {
      try { entries = JSON.parse(supersededText).entries } catch (e) { throw new InstrumentError(`${SUPERSEDED_PATH} 不是合法 JSON:${e.message}`) }
      if (!Array.isArray(entries)) throw new InstrumentError(`${SUPERSEDED_PATH} 沒有 entries 陣列`)
    }
    const { accepted, problems } = applySuperseded({ entries, violations: found, textOf: endTextOf, mergesInRange: new Set(merges.map((m) => m.sha).filter(Boolean)) })
    for (const p of problems) { bad++; err(`  ✗ ${p}`) }
    {
      for (const v of found) {
        const by = accepted.get(v)
        if (by) { out(`  · ${v.label} ${v.path}:蓋掉的 ${v.missing.length} 行已被取代、不補回(登記 ${SUPERSEDED_PATH};取代它的在 ${by.replacedBy.file}):${by.reason}`); continue }
        bad++
        const m = v
        const shown = (v.missing ?? []).slice(0, 20).map((l) => `「${l.trim().slice(0, 160)}」`).join('')
        const why = v.deletionsOnly
          ? ';蓋掉的只有刪除(另一邊刪掉的行被整份取加回來),逐行在不在判不了補回'
          : v.bracketsOnly ? `;蓋掉的 ${v.bracketsOnly} 行只有括號或空白,逐行在不在判不了補回`
          : v.missing ? `;${endLabel} 缺 ${v.missing.length} / ${v.lostLines.length} 行:${shown}${v.missing.length > 20 ? `…另 ${v.missing.length - 20} 行` : ''}` : ''
        err(`  ✗ ${m.label} ${v.path}:衝突整份取 ${v.stage}(${v.side === 'ours' ? '第一個 parent' : '被合進來的那一邊'}),另一邊沒衝突、git 已自動併進來的改動被一起蓋掉(第 ${v.firstLostLine} 行起)${why}—— 只有 build graph 宣告的生成檔可以整份取一邊;這個檔要逐塊解(保留另一邊沒衝突的改動),或在後續 commit 補回缺的行${v.missing?.length ? `;確定已被取代、不該補回的,逐行看過後登記 ${SUPERSEDED_PATH}(指紋 ${linesDigest(v.missing)})` : ''}`)
      }
    }
    if (bad) { err(`合回解衝突 FAIL:${bad} 處(BL-321(b);work-process.md「合回點」)`); return 1 }
    out(`合回解衝突 PASS(有衝突的檔 ${conflicted} 個)`)
    return 0
  } catch (e) {
    if (e instanceof InstrumentError) { err(`合回解衝突 儀器失效:${e.message}`); return 2 }
    throw e
  }
}

// ── 對照組 ────────────────────────────────────────────────────────────────────
async function selftest() {
  const fails = []
  const expect = (cond, label) => { console.log(`${cond ? '✓' : '✗'} ${label}`); if (!cond) fails.push(label) }
  // 合回點紀錄的替身(BL-773):端到端的 runApply 用 ROOT,真的 mergePointRecordCheck 會讀這個副本當下的推送狀態與帳本,自測結果就隨時間變;
  // 真的那支由下面「合回當下擋漏記」那一段用暫存 repo 兩面驗
  const RECORDED_STUB = async () => ({ problems: [], logs: ['合回點紀錄:selftest 替身(真的判法在「合回當下擋漏記」那一段驗)'], instrument: false })
  const inputs = repoInputs(ROOT)
  const version = dsVersion(ROOT)
  const base = { version, ...inputs, verifiedAt: '0000000' }
  {
    // 剛升版號時最後一節是空的(同下面「形狀 3」):下面「拿掉一條」「錨在帳本的一條」要有一條帶 id 的 changes → 沒有就照已發布的形狀種一條
    const releases = JSON.parse(base.ledgerText).releases
    const section = releases[version] ?? { changes: [] }
    if (!(section.changes ?? []).some((x) => x?.id)) {
      const { backlog: _own, ...shape } = Object.values(releases).flatMap((x) => x.changes ?? []).findLast((x) => x?.id)
      base.ledgerText = replaceLastRelease(base.ledgerText, version, { ...section, changes: [{ ...shape, id: `${version}/selftest-seed` }] })
    }
  }
  const items = inputs.itemsDoc.items
  const engOpen = items.find((it) => it.kind === 'engineering' && it.status === 'in-progress' && !it.askUser) ?? items.find((it) => it.kind === 'engineering' && OPEN.has(it.status) && !it.askUser)
  // 夾具登記原話到工程項時,一併交整張逐句表(BL-314 G-02:帶原話的工程項也要表):既有列照留,新句子未落地、接手 = 這一版的合成包(BL-720 (2))
  const coverageWith = (item, sources) => {
    const kept = new Set((item.quoteCoverage ?? []).map((row) => `${row.source}|${row.sentence}`))
    const frag = (text) => String(text).split(/[「」]/).map((x) => x.replace(/^[…\s]+|[…\s]+$/g, '')).filter((x) => x.length >= 2).sort((a, b) => b.length - a.length)[0]
    return scaffoldCoverage({ ...item, source: [...(item.source ?? []), ...sources] })
      .map((row) => (kept.has(`${row.source}|${row.sentence}`) ? row : { ...row, reason: `「${frag(row.sentence)}」:接手 pkg/b${version.split('.').pop()}-selftest` }))
  }
  const run = (raw, pkg = 'syn') => applyDrafts({ ...base, drafts: [{ pkg, raw: structuredClone(raw) }] })
  const has = (res, needle) => res.problems.some((p) => p.includes(needle))

  // 形狀 1(b162 deps-shared-drafts-after-consent.json):askUser: false
  let res = run({ backlog: [{ id: engOpen.id, askUser: false, evidenceAdd: ['selftest 證據一句'] }] }, 'deps')
  expect(has(res, `deps backlog[0](${engOpen.id}).askUser`) && has(res, '不寫這欄'), `askUser: false → 紅,指名 deps ${engOpen.id} 並說「不寫這欄」`)
  // (a) 不認得的欄位(b161 trig2c 的 titleEdits、lists 的 dsChangesNote)
  res = run({ backlog: [{ id: engOpen.id, titleEdits: [{ from: 'a', to: 'b' }] }], dsChangesNote: '另行處理' }, 'trig2c')
  expect(has(res, '不認得的欄位「titleEdits」') && has(res, '不認得的欄位「dsChangesNote」'), '不認得的欄位(titleEdits / dsChangesNote)→ 紅,逐一指名')
  // 形狀 2(b162 rules / stop 草稿):帳本 backlog 寫未結的編號;noVisibleChange 拿掉後只剩 reason
  res = run({ backlog: [{ id: engOpen.id, evidenceAdd: ['selftest 證據一句'] }], dsChanges: [{ section: 'noVisibleChange', entry: { backlog: [engOpen.id], reason: '只改治理,產品畫面不變。' } }] }, 'stop')
  expect(has(res, `stop dsChanges[0](noVisibleChange backlog ${engOpen.id}):backlog 寫了 ${engOpen.id},套用後正本是 ${engOpen.status}`) && has(res, '只剩 reason'), '帳本寫未結的編號 → 紅,指名 stop dsChanges[0] 與編號,並說拿掉後只剩 reason 會被擋')
  res = run({ dsChanges: [{ section: 'noVisibleChange', entry: { reason: '只改治理,產品畫面不變。' } }] }, 'rules')
  expect(has(res, 'rules dsChanges[0]') && has(res, '要寫 paths、exports 或 backlog'), 'noVisibleChange 只剩 reason → 紅,指名 rules dsChanges[0]')
  // 草稿三欄(goalAlignment / consumerImpact / basis):合成草稿每一句目標都判「不適用」、依據判 c 指到 engOpen
  const coverageNow = JSON.parse(inputs.coverageText)
  const activeGoalIds = coverageNow.goals.filter(goalIsActive).map((goal) => goal.id)
  const alignAll = activeGoalIds.map((goal) => ({ goal, verdict: '不適用', ref: 'selftest 合成草稿,不碰任何目標' }))
  const basisOk = [{ decision: 'selftest 合成草稿的設計決策', kind: 'c', ref: `c:AI 推導(selftest),補來源由 ${engOpen.id} 接`, shown: '看不到:只動檢查' }]
  const budgetOk = { agents: 1, tokens: 1000000, wallMinutes: 60, governanceSharePercent: 100 } // 派工預算(G-04;草稿必填)
  const withAlign = (draft) => ({ goalAlignment: alignAll, basis: basisOk, consumerImpact: [], budget: budgetOk, ...draft })
  // 合格草稿:套完沒有新問題、帳本最後一節排版是共用寫回函式的輸出、重跑不再改動
  const good = { goalAlignment: alignAll, basis: basisOk, consumerImpact: [], budget: budgetOk, backlog: [{ id: engOpen.id, evidenceAdd: ['selftest 證據一句(合格)'] }], dsChanges: [{ section: 'noVisibleChange', entry: { paths: ['scripts/gates/static/merge-point.mjs'], reason: '只改合回工具,產品畫面不變。' } }] }
  res = run(good)
  expect(res.problems.length === 0 && lastReleaseLayoutProblems(res.ledgerText).length === 0, `合格草稿 → 綠、帳本排版合格(實得 ${res.problems.slice(0, 2).join(' | ')})`)
  const again = applyDrafts({ ...base, itemsDoc: res.doc, ledgerText: res.ledgerText, drafts: [{ pkg: 'syn', raw: structuredClone(good) }] })
  expect(again.problems.length === 0 && again.touched.size === 0 && again.ledgerText === res.ledgerText, '同一份草稿重跑 → 不再改動(可重跑)')
  {
    // BL-590 兩面:拿掉最後一節的條目 → 綠、帳本少一條;指到已發布的節 / 不存在的 id / 同一次合回又要加 → 紅並指名;已拿掉後重跑 → 略過
    const last = JSON.parse(base.ledgerText).releases[version]
    // 挑一條帶 done 編號、而且那個編號只寫在這一條的:拿掉後 ledgerBacklogProblems 要紅(照驗的那一面)
    const lastText = JSON.stringify(last)
    const soleIds = (entry) => (entry.backlog ?? []).filter((id) => lastText.split(`"${id}"`).length === 2)
    const victim = (last.changes ?? []).find((x) => x?.id && soleIds(x).length) ?? (last.changes ?? []).find((x) => x?.id)
    const releasesKeys = Object.keys(JSON.parse(base.ledgerText).releases)
    const publishedKey = releasesKeys.at(-2)
    const publishedEntry = (JSON.parse(base.ledgerText).releases[publishedKey].changes ?? []).find((x) => x?.id)
    expect(Boolean(victim && publishedEntry), `量具拿得到資料:帳本最後一節(${version})與已發布的 ${publishedKey} 都有帶 id 的 changes 條目`)
    if (victim && publishedEntry) {
      const remove = (rows, extra = {}) => applyDrafts({ ...base, ...extra, drafts: [{ pkg: 'rm', raw: { dsChangesRemove: rows } }] })
      let rr = remove([{ section: 'changes', id: victim.id, reason: 'selftest:這一版不出貨' }])
      const after = rr.ledgerText ? JSON.parse(rr.ledgerText).releases[version].changes : []
      expect(!rr.problems.some((p) => p.includes('dsChangesRemove')) && !after.some((x) => x?.id === victim.id) && after.length === last.changes.length - 1 && rr.logs.some((l) => l.includes(`dsChangesRemove[0](changes ${victim.id}):拿掉`)), `帳本拿掉:最後一節的條目 → 拿掉、少一條(實得 ${rr.problems.filter((p) => p.includes('dsChangesRemove')).join(' | ') || '無問題'})`)
      const sole = soleIds(victim)[0]
      expect(!sole || rr.problems.some((p) => p.startsWith('套用後才有的問題') && p.includes(`${sole}: done`)), `帳本拿掉後照驗:這一條是 ${sole ?? '(沒有)'} 唯一的帳本條目 → ledgerBacklogProblems 紅(done 項沒有帳本條目;要嘛一起改回未結、要嘛改登別條)`)
      rr = remove([{ section: 'changes', id: publishedEntry.id, reason: 'selftest:已發布' }])
      expect(rr.problems.some((p) => p.includes(`dsChangesRemove[0](changes ${publishedEntry.id}):這一條在已發布的 releases["${publishedKey}"]`)), '帳本拿掉:指到已發布的節 → 紅並指名那一節')
      rr = remove([{ section: 'changes', id: `${version}/selftest-no-such-entry`, reason: 'selftest:打錯' }], { ledgerIdSeen: () => false })
      expect(rr.problems.some((p) => p.includes('帳本歷史也從沒出現過')), '帳本拿掉:不存在的 id → 紅')
      rr = remove([{ section: 'changes', id: `${version}/selftest-no-such-entry`, reason: 'selftest:重跑' }], { ledgerIdSeen: () => true })
      expect(!rr.problems.some((p) => p.includes('dsChangesRemove')) && rr.logs.some((l) => l.includes('已拿掉,略過')), '帳本拿掉對照組:最後一節已沒有、帳本歷史出現過 → 已拿掉、略過(可重跑)')
      rr = remove([{ section: 'added', id: victim.id, reason: 'selftest:section 寫錯' }], { ledgerIdSeen: () => false })
      expect(rr.problems.some((p) => p.includes(`dsChangesRemove[0](added ${victim.id})`) && p.includes('id 或 section 打錯')), '帳本拿掉:section 寫錯(條目在 changes、寫 added)→ 紅')
      rr = applyDrafts({ ...base, drafts: [{ pkg: 'add', raw: { dsChanges: [{ section: 'changes', entry: { ...victim, change: `${victim.change ?? ''}(改寫)` } }] } }, { pkg: 'rm', raw: { dsChangesRemove: [{ section: 'changes', id: victim.id, reason: 'selftest:衝突' }] } }] })
      expect(rr.problems.some((p) => p.includes('rm dsChangesRemove[0]') && p.includes('add dsChanges[0] 正要加這一條')), '帳本拿掉:同一次合回別份草稿正要加同一個 id → 紅並指名兩邊')
      const shape = (row) => draftShapeProblems({ dsChangesRemove: [row] }, 'rm', { byId: new Map(), schema: null }).length
      expect(shape({ section: 'errata', id: victim.id, reason: 'selftest' }) > 0 && shape({ section: 'changes', id: victim.id, reason: 'x' }) > 0 && shape({ section: 'noVisibleChange', id: victim.id, reason: 'selftest' }) > 0 && shape({ section: 'changes', was: 'selftest 原句', reason: 'selftest' }) > 0
        && shape({ section: 'changes', id: victim.id, reason: 'selftest' }) === 0 && shape({ section: 'noVisibleChange', was: 'selftest 原句', reason: 'selftest' }) === 0, '草稿形狀:dsChangesRemove 不收 errata、reason 至少 4 字;noVisibleChange 用 was 認、其餘用 id 認,寫錯欄位 → 紅')
      // noVisibleChange 更正(BL-797):帳本最後一節放一條合成的「不改畫面」說明
      const [old, fixed] = [{ paths: ['scripts/'], reason: 'selftest 夾具多兩欄(舊說法)' }, { paths: ['scripts/'], reason: 'selftest 夾具多一欄(更正)' }]
      const seeded = replaceLastRelease(base.ledgerText, version, { ...last, noVisibleChange: [...(last.noVisibleChange ?? []), old] })
      const fix = (raw, ledgerText = seeded) => applyDrafts({ ...base, ledgerText, ledgerIdSeen: () => false, drafts: [{ pkg: 'fix', raw }] })
      rr = fix({ dsChangesRemove: [{ section: 'noVisibleChange', was: old.reason, reason: 'selftest:更正' }], dsChanges: [{ section: 'noVisibleChange', entry: fixed }] })
      const reasons = JSON.parse(rr.ledgerText).releases[version].noVisibleChange.map((x) => x.reason)
      expect(!rr.problems.some((x) => x.includes('dsChangesRemove')) && reasons.includes(fixed.reason) && !reasons.includes(old.reason), `不改畫面那一條的更正:拿掉舊句、加新句 → 套得上(實得 ${rr.problems.filter((x) => x.includes('dsChangesRemove')).join(' | ') || '無問題'})`)
      rr = fix({ dsChangesRemove: [{ section: 'noVisibleChange', was: `${old.reason}。`, reason: 'selftest:多一個字' }] })
      expect(rr.problems.some((x) => x.includes('was 要是那一條的 reason 逐字')), '不改畫面那一條的更正:原句多一個字 → 紅')
      rr = fix({ dsChangesRemove: [{ section: 'noVisibleChange', was: old.reason, reason: 'selftest:兩條同句' }] }, replaceLastRelease(base.ledgerText, version, { ...last, noVisibleChange: [old, { ...old, paths: ['infra/'] }] }))
      expect(rr.problems.some((x) => x.includes('分不出要拿掉哪一條')), '不改畫面那一條的更正:兩條同一句 → 紅,不隨便拿一條')
      const twins = replaceLastRelease(base.ledgerText, version, { ...last, noVisibleChange: [{ ...old, backlog: ['BL-1'] }, { ...old, backlog: ['BL-2'] }] })
      const left = (backlog, ledgerIdSeen = () => false) => {
        const x = applyDrafts({ ...base, ledgerText: twins, ledgerIdSeen, drafts: [{ pkg: 'fix', raw: { dsChangesRemove: [{ section: 'noVisibleChange', was: old.reason, backlog, reason: 'selftest:兩條同句、認編號' }] } }] })
        return { red: x.problems.filter((y) => y.includes('dsChangesRemove')).join(), skip: x.logs.some((y) => y.includes('已拿掉,略過')), rows: x.ledgerText ? JSON.parse(x.ledgerText).releases[version].noVisibleChange.map((y) => y.backlog?.[0]).join() : '' }
      }
      const seenOnly = (ids) => (reason, backlog) => reason === old.reason && (backlog === undefined || ids.includes(backlog.join()))
      expect(!left(['BL-2']).red && left(['BL-2']).rows === 'BL-1', '不改畫面那一條的更正:兩條同一句、寫了編號 → 只拿掉那一條')
      expect(left(['BL-3'], seenOnly(['BL-1', 'BL-2'])).red.includes('同一句現有:BL-1 / BL-2'), '兩條同一句、編號打錯,歷史見過那一句 → 紅並列出現有的編號,不當成已拿掉')
      expect(!left(['BL-3'], seenOnly(['BL-3'])).red && left(['BL-3'], seenOnly(['BL-3'])).skip, '對照組:那一句連編號都在歷史出現過、現在不在 → 已拿掉、略過(可重跑)')
      expect(shape({ section: 'changes', id: victim.id, backlog: ['BL-1'], reason: 'selftest' }) > 0, '草稿形狀:其他節寫了 backlog → 紅')
      const kept = last.noVisibleChange?.find((x) => x.backlog?.length)
      expect(!kept || (inputs.ledgerIdSeen(kept.reason, kept.backlog) && !inputs.ledgerIdSeen(kept.reason, ['BL-0'])), '量具兩面:帳本歷史找得到現有那一句連編號、找不到同一句配別的編號')
      expect(Boolean(inputs.ledgerIdSeen(publishedEntry.id)) && !inputs.ledgerIdSeen(`${version}/selftest-no-such-entry`), '量具兩面:帳本歷史(git log -S)找得到現有條目的 id、找不到捏造的 id')
    }
  }
  // 形狀 4(b162 goal-coverage.json 的 BL-NEW-1):目標缺口表的佔號跟著換
  const cov = JSON.parse(inputs.coverageText)
  const gap = cov.gaps.find((g) => g.backlog.length === 1)
  const covText = inputs.coverageText.replace(new RegExp(`("id": "${gap.id}"[^\\n]*"backlog": \\[)"${gap.backlog[0]}"`), '$1"BL-NEW-1"')
  // 新登記的 engineering 項要寫 goalLink(BL-421 (2)):對到這個缺口掛的組成;那個組成沒手段時不得只記,所以價值閘寫 ②(③ 要這一項自己的 user 原話,BL-782 (2))
  const gapOwner = cov.blocks.flatMap((block) => (block.components || []).map((component) => ({ block: block.id, component: component.id, gaps: component.gaps || [] }))).find((entry) => entry.gaps.includes(gap.id))
  const newItem = { id: 'BL-NEW-1', oldIds: [], title: 'selftest 新項:趨勢讀數', kind: 'engineering', rootCause: 'selftest-merge-point-new-item', status: 'open', valueGate: '②', goalLink: gapOwner ? { block: gapOwner.block, component: gapOwner.component } : { none: 'selftest:這個缺口沒有掛在任何組成上' }, suggestion: 'selftest 建議一句', evidence: ['selftest 證據一句'] }
  expect(covText.includes('"BL-NEW-1"'), '對照組前提:合成的目標缺口表真的有佔號')
  const withoutDraft = applyDrafts({ ...base, coverageText: covText, drafts: [{ pkg: 'coord', raw: {} }] })
  expect(withoutDraft.carriedOver?.some((p) => p.includes('指向佔號 BL-NEW-1')), '沒有草稿定義佔號 → 佔號留著(檢查照報「還沒取號」)')
  res = applyDrafts({ ...base, coverageText: covText, drafts: [{ pkg: 'coord', raw: { newItems: [newItem] } }] })
  const assigned = res.idLog?.[0]?.split(' → ')[1]
  expect(res.problems.length === 0 && assigned && res.coverageText.includes(`"${assigned}"`) && !res.coverageText.includes('BL-NEW-1'), `目標缺口表的 BL-NEW-1 → ${assigned}(跟著取號換;實得 ${res.problems.slice(0, 2).join(' | ')})`)
  res = applyDrafts({ ...base, coverageText: covText, drafts: [{ pkg: 'a', raw: { newItems: [newItem] } }, { pkg: 'b', raw: { newItems: [{ ...newItem, rootCause: 'selftest-merge-point-new-item-2', title: 'selftest 新項二' }] } }] })
  expect(has(res, '佔號 BL-NEW-1 在 a、b 都有'), '兩份草稿都定義目標缺口表用到的佔號 → 紅(分不出是哪一項)')
  // 非任務標記的 reason 寫到自己草稿的佔號 → 跟著換;原話 quote 逐字不動(0.1.0-beta.168 包 placeholder:正本 nonTaskPrompts 留過「缺口記在 BL-NEW-1」)
  {
    const ntQuote = 'selftest:請給改權限的步驟 BL-NEW-1'
    const nt = applyDrafts({ ...base, coverageText: covText, drafts: [{ pkg: 'coord', raw: { newItems: [newItem], nonTaskPrompts: [{ session: 'fedcba98', quote: ntQuote, reason: '查明不需要改,缺口記在 BL-NEW-1', goal: false }] } }] })
    const ntId = nt.idLog?.[0]?.split(' → ')[1]
    const ntRow = nt.doc?.nonTaskPrompts?.find((x) => x.session === 'fedcba98')
    expect(ntId && ntRow?.reason === `查明不需要改,缺口記在 ${ntId}` && ntRow.quote === ntQuote, `非任務標記:reason 的佔號跟著取號換、原話不動(實得 ${JSON.stringify(ntRow)})`)
    const ntForeign = applyDrafts({ ...base, drafts: [{ pkg: 'coord', raw: { nonTaskPrompts: [{ session: 'fedcba98', quote: ntQuote, reason: '缺口記在 BL-NEW-1', goal: false }] } }] })
    expect(ntForeign.doc?.nonTaskPrompts?.find((x) => x.session === 'fedcba98')?.reason === '缺口記在 BL-NEW-1', '對照組:草稿沒有那個佔號 → reason 原樣留著(不憑空給號)')
  }
  // 暫緩的加與解(BL-720 (a);M36 (a)):引了原話的過,沒引 / 引錯 / 指錯那一則 / 狀態沒改 → 紅。第一個實際用例 BL-573 source[2]
  {
    const holdOf = (raw, itemsDoc = inputs.itemsDoc) => applyDrafts({ ...base, itemsDoc, drafts: [{ pkg: 'hold', raw: { backlog: [raw] } }] })
    const hp = (r) => r.problems.filter((p) => p.includes('userHold'))
    const cloud = { id: 'BL-573', status: 'blocked', blockedReason: 'user 2026-12-16 說開雲端測試的部分先不用(selftest)' }
    const cloudSaid = inputs.itemsDoc.items.find((x) => x.id === 'BL-573')?.source?.[2]?.quote
    // 加暫緩這幾格用複本:BL-573 設回還沒暫緩的樣子再判 —— 不讀正本現在的狀態(協調者合回後真的替它加上暫緩,這幾格照樣成立;M37 第九種形狀,規格核對必修 8)
    const fresh573 = structuredClone(inputs.itemsDoc)
    const c573 = fresh573.items.find((x) => x.id === 'BL-573')
    if (c573) { c573.status = 'in-progress'; delete c573.userHold; delete c573.blockedReason; c573.evidence = (c573.evidence ?? []).filter((e) => !String(e).includes('暫緩(userHold)')) }
    const holdAdd = (raw, itemsDoc = fresh573) => holdOf(raw, itemsDoc)
    if (cloudSaid === '開雲端測試的部分先不用') {
      let r = holdAdd({ ...cloud, userHoldAdd: { source: 2, quote: '開雲端測試的部分先不用' } })
      const held = r.doc.items.find((x) => x.id === 'BL-573')
      expect(!hp(r).length && held.userHold?.quote === '開雲端測試的部分先不用' && held.userHold.date === '2026-12-16' && held.evidence.some((e) => e.includes('加上暫緩(userHold):依 source[2] user 原話「開雲端測試的部分先不用」')), `暫緩(BL-720 (a) 用例 BL-573):引 source[2] 原話逐字 → 加上、留一條證據(實得 ${hp(r).join(' | ') || JSON.stringify(held.userHold)})`)
      expect(hp(holdAdd({ ...cloud, userHoldAdd: { source: 2, quote: '開雲端測試的部分先不用' } }, r.doc)).length === 0 && holdAdd({ ...cloud, userHoldAdd: { source: 2, quote: '開雲端測試的部分先不用' } }, r.doc).logs.some((l) => l.includes('userHoldAdd 已套過')), '暫緩:重跑同一句 → 已套過')
      expect(hp(holdAdd({ ...cloud, userHoldAdd: { source: 2, quote: '' } })).some((p) => p.includes('userHoldAdd.quote')), '暫緩:沒引原話(空字串)→ 草稿 schema 紅')
      expect(hp(holdAdd({ ...cloud, userHoldAdd: { source: 2, quote: '    ' } })).some((p) => p.includes('沒引 user 原話')), '暫緩:沒引原話(只有空白,schema 量不到)→ 紅')
      expect(hp(holdAdd({ ...cloud, userHoldAdd: { source: 2, quote: '開雲端測試先不用' } })).some((p) => p.includes('不在 source[2] 的原話裡')), '暫緩:引錯(不是逐字)→ 紅')
      expect(hp(holdAdd({ ...cloud, userHoldAdd: { source: 0, quote: '開雲端測試的部分先不用' } })).some((p) => p.includes('不在 source[0] 的原話裡')), '暫緩:指錯那一則 → 紅')
      expect(hp(holdAdd({ ...cloud, userHoldAdd: { source: 99, quote: '開雲端測試的部分先不用' } })).some((p) => p.includes('source[99] 不存在')), '暫緩:那一則不存在 → 紅')
      expect(hp(holdAdd({ id: 'BL-573', userHoldAdd: { source: 2, quote: '開雲端測試的部分先不用' } })).some((p) => p.includes('狀態要同時改成 blocked')), '暫緩:狀態沒改成 blocked / dropped → 紅')
      // 對照組:正本的 BL-573 已經被協調者暫緩(blocked + userHold)時,上面幾格用的複本照樣是還沒暫緩的樣子 → 結果不變
      // 覆蓋表只改一列的理由(BL-720):別的列一字不動;找不到 / 會越疊越長 → 紅
      const covItem = base.itemsDoc.items.find((i) => i.quoteCoverage?.length > 1)
      const covFrom = '夾具理由:排在別項之後'
      const covDoc = structuredClone(base.itemsDoc)
      covDoc.items.find((i) => i.id === covItem.id).quoteCoverage[0].reason = covFrom
      const covReason = (list) => applyDrafts({ ...base, itemsDoc: covDoc, drafts: [{ pkg: 'cov', raw: { backlog: [{ id: covItem.id, coverageReasonReplace: list }] } }] })
      const covAfter = covReason([{ from: covFrom, to: `夾具理由改了;接手 ${covItem.id}(本項)` }]).doc.items.find((i) => i.id === covItem.id).quoteCoverage
      expect(covAfter[0].reason === `夾具理由改了;接手 ${covItem.id}(本項)` && isDeepStrictEqual(covAfter.slice(1), covItem.quoteCoverage.slice(1)), '覆蓋表理由:只換那一列,其他列一字不動')
      expect(covReason([{ from: '這段理由不在表裡', to: `接手 ${covItem.id}(本項)寫清楚` }]).problems.some((p) => p.includes('覆蓋表理由裡找不到')), '覆蓋表理由:from 找不到 → 紅')
      const heldDoc = holdAdd({ ...cloud, userHoldAdd: { source: 2, quote: '開雲端測試的部分先不用' } }).doc
      const onHeld = (raw) => { const again = structuredClone(heldDoc); const x = again.items.find((it) => it.id === 'BL-573'); x.status = 'in-progress'; delete x.userHold; delete x.blockedReason; x.evidence = x.evidence.filter((e) => !String(e).includes('暫緩(userHold)')); return holdOf(raw, again) }
      expect(hp(onHeld({ id: 'BL-573', userHoldAdd: { source: 2, quote: '開雲端測試的部分先不用' } })).some((p) => p.includes('狀態要同時改成 blocked')) && hp(holdOf({ id: 'BL-573', userHoldAdd: { source: 2, quote: '開雲端測試的部分先不用' } }, heldDoc)).every((p) => !p.includes('狀態要同時改成 blocked')), '暫緩(必修 8 兩面):正本 BL-573 已暫緩 → 直接讀正本那一格不再出現「狀態要同時改成 blocked」(舊寫法會紅);照複本設回再判 → 照樣出現')
    } else expect(false, `暫緩:BL-573 source[2] 不是「開雲端測試的部分先不用」(實得 ${cloudSaid})—— 換一個用例`)
    const heldNow = inputs.itemsDoc.items.find((x) => x.userHold && x.source?.length)
    if (heldNow) {
      const said = { date: '2099-01-01', quote: 'selftest:這一項可以開始做了', ref: 'selftest', goal: false }
      const release = (quote, extra = {}) => ({ id: heldNow.id, sourceAdd: [said], userHoldRemove: { source: heldNow.source.length, quote }, status: 'open', unset: ['blockedReason'], ...extra })
      let r = holdOf(release('可以開始做了'))
      const freed = r.doc.items.find((x) => x.id === heldNow.id)
      expect(!hp(r).length && !freed.userHold && freed.evidence.some((e) => e.includes('解除暫緩(userHold)') && e.includes(`原暫緩 ${heldNow.userHold.date}「${heldNow.userHold.quote}」`)), `解除暫緩:引同一份草稿 sourceAdd 的原話 → 解除、證據留下原暫緩那句(實得 ${hp(r).join(' | ') || '綠'})`)
      expect(holdOf(release('可以開始做了'), r.doc).logs.some((l) => l.includes('userHoldRemove 已套過')), '解除暫緩:重跑 → 已套過')
      expect(hp(holdOf(release('現在就開始'))).some((p) => p.includes('不在 source[')), '解除暫緩:引的不在那一則 → 紅')
      expect(hp(holdOf({ id: heldNow.id, userHoldRemove: { source: 0, quote: '' } })).some((p) => p.includes('userHoldRemove.quote')), '解除暫緩:沒引(空字串)→ 草稿 schema 紅')
      expect(hp(holdOf({ id: heldNow.id, userHoldRemove: { source: 0, quote: '    ' } })).some((p) => p.includes('沒引 user 原話')), '解除暫緩:沒引(只有空白)→ 紅')
      const holdSaid = { date: heldNow.userHold.date, quote: heldNow.userHold.quote, ref: 'selftest', goal: false }
      expect(hp(holdOf({ id: heldNow.id, sourceAdd: [holdSaid], userHoldRemove: { source: heldNow.source.length, quote: heldNow.userHold.quote } })).some((p) => p.includes('引的是暫緩那一句')), '解除暫緩:引的是暫緩那一句 → 紅')
      expect(hp(holdOf({ id: heldNow.id, sourceAdd: [{ ...said, date: '2000-01-01' }], userHoldRemove: { source: heldNow.source.length, quote: '可以開始做了' } })).some((p) => p.includes('早於暫緩那天')), '解除暫緩:那一則早於暫緩那天 → 紅')
      const free = inputs.itemsDoc.items.find((x) => !x.userHold && x.source?.length && OPEN.has(x.status))
      expect(hp(holdOf({ id: free.id, userHoldRemove: { source: 0, quote: String(free.source[0].quote).slice(0, 6) } })).some((p) => p.includes('這一項沒有暫緩')), '解除暫緩:這一項沒有暫緩 → 紅')
    } else expect(false, '解除暫緩:正本找不到有暫緩、有 source 的項 —— 換夾具')
  }
  // 追問根因那一則要寫落實處(BL-753 ④)、非任務標記改登記成某一項的 source(BL-753 ③)
  {
    const nt = (mark) => applyDrafts({ ...base, drafts: [{ pkg: 'nt', raw: { nonTaskPrompts: [{ session: 'fedcba98', reason: '夾具:當場回答,未另開工作', goal: false, ...mark }] } }] }).problems.filter((p) => p.includes('landing') || p.includes('根因'))
    expect(nt({ quote: 'selftest:所以 root cause 是什麼?' }).some((p) => p.includes('landing')), '非任務標記(BL-753 ④):原話問 root cause、沒寫 landing → 紅、不准標非任務')
    expect(nt({ quote: 'selftest:你查一下根因' }).some((p) => p.includes('landing')), '非任務標記:中文「根因」同一條')
    expect(!nt({ quote: 'selftest:所以 root cause 是什麼?', landing: 'governance/backlog/README.md:1' }).length, '對照組:landing 指到 repo 追蹤的檔、行號在檔內 → 收')
    expect(nt({ quote: 'selftest:所以 root cause 是什麼?', landing: 'nope/not-here.md:3' }).some((p) => p.includes('landing 指不到')), '非任務標記:landing 的檔不存在 → 紅')
    expect(nt({ quote: 'selftest:所以 root cause 是什麼?', landing: `governance/backlog/README.md:${10 ** 6}` }).some((p) => p.includes('超出檔案')), '非任務標記:landing 行號超出檔案 → 紅')
    expect(!nt({ quote: 'selftest:還要多久才能發版?' }).length, '對照組:原話沒問根因 → 不要求 landing')
    for (const quote of ['selftest:為何要做那麼久?', 'selftest:為什麼會這樣?', 'selftest:為何又漏掉,每次都要我講?']) expect(nt({ quote }).some((p) => p.includes('landing')), `非任務標記(BL-772):換說法追問原因「${quote}」→ 照樣要 landing`)
    for (const quote of ['selftest:這要幹嘛?', 'selftest:為何要用兩個套件?', 'selftest:主要原因是按鈕沒有外框']) expect(!nt({ quote }).length, `對照組(BL-772):問用途或說明「${quote}」→ 不要求 landing`)
    // 原話被切斷(G-28):剛好 60 字沒停在句尾 → 紅;停在句尾、59 / 61 字、寫明整則、正本既有的 → 收;登記進某一項的同一條
    {
      const cut60 = `selftest:${'甲'.repeat(51)}`
      const cutOf = (raw, itemsDoc = inputs.itemsDoc) => applyDrafts({ ...base, itemsDoc, drafts: [{ pkg: 'cut', raw }] }).problems.filter((p) => p.includes('被切斷')).length
      const mark = (quote, reason = '夾具:當場回答,未另開工作') => ({ nonTaskPrompts: [{ session: 'fedcba98', quote, reason, goal: false }] })
      const withOldCut = structuredClone(inputs.itemsDoc); withOldCut.nonTaskPrompts.push(mark(cut60).nonTaskPrompts[0])
      const intoItem = (quote) => ({ backlog: [{ id: inputs.itemsDoc.items.find((x) => x.source?.length && OPEN.has(x.status)).id, sourceAdd: [{ date: '2026-12-22', quote, ref: 'session fedcba98 selftest', goal: false }] }] })
      expect(cut60.length === 60 && cutOf(mark(cut60)) === 1 && cutOf(mark(`${cut60}…`)) === 1 && cutOf(intoItem(cut60)) === 1, '原話剛好 60 字沒停在句尾(標非任務、接刪節號、登記進某一項)→ 紅')
      expect([mark(`${cut60.slice(0, -1)}。`), mark(cut60.slice(0, -1)), mark(`${cut60}乙`), mark(cut60, '夾具:當場回答;整則 60 字'), intoItem(`${cut60}乙`)].every((raw) => cutOf(raw) === 0) && cutOf(mark(cut60), withOldCut) === 0, '對照組:停在句尾、59 / 61 字、寫明整則 60 字、正本既有的 → 收')
    }
    // 只判這次新加的(規格核對必修 6):正本已有同 session 同原句、沒寫 landing 的舊標記重交 → 不追溯;同一句換 session(新標記)→ 照擋
    const oldMark = { session: 'fedcba98', quote: 'selftest:早一輪合回的,確保知道 root cause', reason: '夾具:當場回答,未另開工作', goal: false }
    const withOld = structuredClone(inputs.itemsDoc); withOld.nonTaskPrompts.push(oldMark)
    const ntOn = (itemsDoc, mark) => applyDrafts({ ...base, itemsDoc, drafts: [{ pkg: 'nt', raw: { nonTaskPrompts: [mark] } }] }).problems.filter((p) => p.includes('landing'))
    expect(!ntOn(withOld, oldMark).length, '非任務標記:正本已有的標記(沒寫 landing)重交 → 不追溯、不擋')
    expect(ntOn(withOld, { ...oldMark, session: 'abcdef12' }).length === 1, '對照組:同一句、不同 session(這次新加的)沒寫 landing → 擋')
    // ③:夾具三則接在正本後面,第二則移到某一項;指名後面那則的確認跟著改號,指名被移走那則的改指 <項> source[n]
    const doc0 = structuredClone(inputs.itemsDoc)
    const L = doc0.nonTaskPrompts.length
    doc0.nonTaskPrompts.push(...['甲', '乙', '丙'].map((x) => ({ session: 'fedcba98', quote: `selftest:夾具第${x}則`, reason: '夾具:當場回答,未另開工作', goal: false })))
    const holder = doc0.items.find((x) => OPEN.has(x.status) && x.kind === 'engineering')
    const target = doc0.items.find((x) => OPEN.has(x.status) && x.kind === 'engineering' && x.id !== holder.id)
    const before = doc0.items.flatMap((x) => (x.evidence ?? []).filter((e) => typeof e === 'string' && /nonTaskPrompts\[\d+\]/.test(e)).map((e) => [x.id, e]))
    holder.evidence = [...(holder.evidence ?? []), `found-by/not-user-followup:nonTaskPrompts[${L + 2}] 夾具第丙則`, `found-by/not-user-followup:nonTaskPrompts[${L + 1}] 夾具第乙則`]
    const moveRaw = (withSource) => ({ ...(withSource ? { backlog: [{ id: target.id, sourceAdd: [{ date: '2026-12-15', quote: 'selftest:夾具第乙則', ref: 'session fedcba98 selftest', goal: false }] }] } : {}), nonTaskPromptsMove: [{ session: 'fedcba98', quote: 'selftest:夾具第乙則', to: target.id }] })
    let r = applyDrafts({ ...base, itemsDoc: doc0, drafts: [{ pkg: 'mv', raw: moveRaw(true) }] })
    const n = (target.source ?? []).length
    const h = r.doc.items.find((x) => x.id === holder.id)
    expect(r.doc.nonTaskPrompts.length === L + 2 && !r.doc.nonTaskPrompts.some((x) => x.quote === 'selftest:夾具第乙則') && r.doc.nonTaskPrompts[L + 1]?.quote === 'selftest:夾具第丙則', `非任務標記移走(BL-753 ③):那一則從 nonTaskPrompts 拿掉,後面的往前補(實得 ${r.doc.nonTaskPrompts.length} 則)`)
    expect(h.evidence.includes(`found-by/not-user-followup:nonTaskPrompts[${L + 1}] 夾具第丙則`) && h.evidence.includes(`found-by/not-user-followup:${target.id} source[${n}] 夾具第乙則`), `非任務標記移走:指名後面那則的確認改號、指名被移走那則的改指 ${target.id} source[${n}](實得 ${h.evidence.slice(-2).join(' | ')})`)
    const after = r.doc.items.flatMap((x) => (x.evidence ?? []).filter((e) => typeof e === 'string' && /nonTaskPrompts\[\d+\]/.test(e)).map((e) => [x.id, e]))
    expect(before.every(([id, e]) => after.some(([id2, e2]) => id2 === id && e2 === e)), '非任務標記移走:指名前面那幾則(號碼比移走那則小)的證據一字不動')
    const again = applyDrafts({ ...base, itemsDoc: r.doc, drafts: [{ pkg: 'mv', raw: moveRaw(true) }] })
    expect(again.logs.some((l) => l.includes('標記已不在(已套過)')) && isDeepStrictEqual(again.doc.items.find((x) => x.id === holder.id).evidence, h.evidence), '非任務標記移走:重跑 → 已套過、不再改號')
    r = applyDrafts({ ...base, itemsDoc: doc0, drafts: [{ pkg: 'mv', raw: moveRaw(false) }] })
    expect(r.problems.some((p) => p.includes('source 沒有同一句')) && r.doc.nonTaskPrompts.length === L + 3, '非任務標記移走(對照組):那一項沒先登記同一句 → 紅、標記不動')
  }
  // 排程(work-process 第 6 點「新項要寫排程」;0.1.0-beta.167 規格核對 M7):--check-draft / --apply 共用 scheduleProblems → schedule-deferral.mjs
  // 的 deferralProblems(與 CI 的 schedule-deferral-gate.mjs 同一支)。兩面:新項沒排 → 紅、排了 → 綠;往後移沒理由 → 紅、原話理由只在對話紀錄 → 給紀錄才綠
  {
    const schedOf = (raw, transcripts = []) => { const r = applyDrafts({ ...base, coverageText: covText, drafts: [{ pkg: 'sched', raw }] }); return scheduleProblems({ before: inputs.itemsDoc, after: r.doc, version, files: inputs.files, transcripts }) }
    expect(schedOf({ newItems: [newItem] }).some((p) => p.includes('新項') && p.includes('排 0.1.0-beta')), '排程:新項沒寫「排 0.1.0-beta.<N>」也沒延後理由 → 紅')
    expect(schedOf({ newItems: [{ ...newItem, orderReason: `排 ${version}(selftest)` }] }).length === 0, '排程:新項寫「排 <這一版>」→ 綠')
    const planned = items.find((it) => ['open', 'in-progress'].includes(it.status) && scheduledVersion(it) !== null)
    expect(Boolean(planned), `對照組前提:正本有排了版號的未結項(${planned?.id})`)
    if (planned) {
      const later = `排 0.1.0-beta.${scheduledVersion(planned) + 5}`
      expect(schedOf({ backlog: [{ id: planned.id, orderReason: `${later}(之後再做)` }] }).some((p) => p.startsWith(planned.id) && p.includes('延後理由')), `排程:${planned.id} 往後移五版、沒有延後理由 → 紅並指名`)
      const said = '這一則只在對話紀錄裡、沒進任何正本的原話很長很長'
      const reason = `${later}。延後理由(user 原話):「${said}」(出處:selftest 對話紀錄)`
      expect(schedOf({ backlog: [{ id: planned.id, orderReason: reason }] }).some((p) => p.includes('假原話')), '排程:原話理由不在正本 / 記憶檔、也沒給對話紀錄 → 紅(假原話)')
      const tfile = join(mkdtempSync(join(tmpdir(), 'mp-sched-')), 'abcdef99-0000-4000-8000-000000000000.jsonl')
      writeFileSync(tfile, JSON.stringify({ type: 'attachment', isSidechain: false, timestamp: '2026-12-16T00:00:00Z', attachment: { type: 'queued_command', commandMode: 'prompt', origin: { kind: 'human' }, prompt: [{ type: 'text', text: said }] } }) + '\n')
      expect(schedOf({ backlog: [{ id: planned.id, orderReason: reason }] }, [tfile]).length === 0, '排程:原話理由在對話紀錄裡 user 本人的訊息(含 AI 忙時中途送來的那一則)→ 綠')
    }
  }
  // 途中新開的項預設只記錄(BL-782 (3))與標 ③ 要有這一項自己的原話(BL-782 (2),allProblems 同一套):兩面
  {
    const triItem = { ...newItem, goalLink: { none: 'selftest:分診對照組,不掛缺口' } }
    const triOf = (n) => applyDrafts({ ...base, drafts: [{ pkg: 'tri', raw: { newItems: [n] } }] }).problems
    const thisV = `排 ${version}`
    const nextV = `排 0.1.0-beta.${versionNumber(version) + 1}`
    const defaulted = (ps) => ps.some((p) => p.includes('預設只記錄'))
    expect(defaulted(triOf({ ...triItem, orderReason: `${thisV}(selftest)` })), '分診:新項排這一版、沒寫分診依據 → 紅(教預設只記錄、排下一版)')
    const withBasis = triOf({ ...triItem, orderReason: `${thisV}(②:selftest 那一輪 CI 的靜態檢查紅了)` })
    expect(!defaulted(withBasis) && !withBasis.some((p) => p.includes('自己的 user 原話')), `分診:新項排這一版、寫「②:<依據>」→ 綠(實得 ${withBasis.slice(0, 1).join('')})`)
    expect(defaulted(triOf({ ...triItem, orderReason: `${thisV}(①:selftest 依據寫的閘跟 valueGate 不同)` })), '分診:依據寫的閘跟 valueGate 不同 → 紅')
    expect(defaulted(triOf({ ...triItem, valueGate: 'recordOnly', orderReason: thisV })), '分診:只記錄的新項排這一版 → 紅(沒有開工條件)')
    expect(!defaulted(triOf({ ...triItem, valueGate: 'recordOnly', orderReason: nextV })), '分診:只記錄的新項排下一版 → 綠(預設的寫法)')
    const blanket = triOf({ ...triItem, valueGate: '③', orderReason: `${thisV}(③:user「請務必確保任務完成後，我原話的所有目標都會達標」)` })
    expect(!defaulted(blanket) && blanket.some((p) => p.includes('自己的 user 原話')), '標 ③:新項只在 orderReason 引一般目標句、沒有 source → 紅(BL-782 (2),合回時全擋)')
    expect(newItemTriageProblem({ kind: 'engineering', status: 'done', valueGate: '②', orderReason: thisV }, version) === null && newItemTriageProblem({ kind: 'user-directed', status: 'open', orderReason: thisV }, version) === null && newItemTriageProblem({ kind: 'engineering', status: 'open', valueGate: 'recordOnly', orderReason: thisV }, null) === null, '分診:同一包做完的、user 類、讀不到這一版 → 不判')
  }
  // BL-533:goalLink 可由草稿整個取代(重判 none)。對照組:舊形狀(草稿 schema 沒有 goalLink)→ 拒收;新形狀 → 套上去、正本判定綠;
  // 對到不存在的組成 → 正本同一套判定紅並指名該項
  const noneItem = items.find((it) => Number(it.id.slice(3)) > 438 && it.goalLink?.none && (it.kind === 'engineering' || it.kind === 'consumer-report'))
  const withMeans = cov.blocks.flatMap((block) => (block.components || []).filter((component) => (component.means || []).length).map((component) => ({ block: block.id, component: component.id })))[0]
  expect(Boolean(noneItem && withMeans), `對照組前提:正本有 438 號之後寫 none 的項(${noneItem?.id})、缺口表有有手段的組成(${withMeans?.block}/${withMeans?.component})`)
  const oldDraftSchema = JSON.parse(readText(ROOT, DRAFT_SCHEMA_PATH))
  delete oldDraftSchema.$defs.update.properties.goalLink
  const relink = { backlog: [{ id: noneItem.id, goalLink: withMeans }] }
  res = applyDrafts({ ...base, draftSchema: oldDraftSchema, drafts: [{ pkg: 'govdocs', raw: structuredClone(relink) }] })
  expect(has(res, `govdocs backlog[0](${noneItem.id}):不認得的欄位「goalLink」`), '舊形狀(草稿 schema 沒有 goalLink)→ 拒收並指名(改前)')
  res = run(relink, 'govdocs')
  expect(res.problems.length === 0 && isDeepStrictEqual(res.doc.items.find((it) => it.id === noneItem.id).goalLink, withMeans), `goalLink 由 none 改對到 ${withMeans.block}/${withMeans.component} → 套上去、正本判定綠(實得 ${res.problems.slice(0, 2).join(' | ')})`)
  res = run({ backlog: [{ id: noneItem.id, goalLink: { block: withMeans.block, component: 'selftest-no-such-component' } }] }, 'govdocs')
  expect(res.problems.some((p) => p.includes(noneItem.id) && p.includes('selftest-no-such-component')), `goalLink 對到不存在的組成 → 紅並指名 ${noneItem.id}(實得 ${res.problems.slice(0, 2).join(' | ')})`)
  // BL-537:報告裡標「記追蹤」的每一行都要寫一個草稿裡有的編號;BL-636:報告另寫一行「記追蹤 N 條」,N = 標記行數
  const trackDraft = { backlog: [{ id: engOpen.id, evidenceAdd: ['x'] }], newItems: [{ id: 'BL-NEW-2' }] }
  const trackReport = [
    '# 報告',
    '記追蹤 4 條',
    `| N1 | 閘頭少一句 | 記追蹤 → ${engOpen.id} evidenceAdd |`,
    '| N2 | 新的問題 | 記追蹤 → BL-NEW-2 |',
    '| N3 | 只寫在散文 | 記追蹤 |',
    `| N4 | 寫了別的編號 | 記追蹤 → BL-${'888'} |`,
    '| N5 | 必修 | 已修 |',
  ].join('\n')
  let tc = reportTrackingCheck(trackReport, trackDraft, 'r.md')
  expect(tc.instrument.length === 0 && tc.declared === 4 && tc.marked === 4 && tc.problems.length === 2 && tc.problems[0].startsWith('r.md:5 ') && tc.problems[0].includes('沒寫待辦編號') && tc.problems[1].startsWith('r.md:6 ') && tc.problems[1].includes(`BL-${'888'} 都不在草稿裡`),
    `報告「記追蹤」逐行對草稿:對到既有項 / 佔號的兩行綠,沒寫編號與編號不在草稿的兩行紅並指名行號;宣告行不算標記行(實得 ${JSON.stringify(tc)})`)
  // BL-636 對照組:報告照現行寫法不標「記追蹤」、該進草稿的發現寫成「新項 BL-NEW-3」,草稿裡沒有 BL-NEW-3 —— 舊版逐行比對一行都比不到、印 PASS
  const currentStyle = ['## 五、非必修(附價值閘判定)', '| N1 | 左格右邊線斷開 | 價值閘 ①:新項 BL-NEW-3 |', '| N2 | 措辭可以更準 | 不修 |'].join('\n')
  tc = reportTrackingCheck(currentStyle, trackDraft, 'r.md')
  expect(tc.marked === 0 && tc.declared === null && tc.problems.length === 0 && tc.instrument.length === 1 && tc.instrument[0].includes('沒寫「記追蹤 N 條」') && tc.instrument[0].includes('一行都沒比到'),
    `BL-636 對照組:報告不標也不宣告 → 儀器失效(一行都沒比到不是通過),不是綠(實得 ${JSON.stringify(tc)})`)
  expect(reportTrackingProblems(currentStyle, trackDraft, 'r.md').some((p) => p.startsWith('儀器失效 r.md:')), '只要清單的呼叫端:儀器失效也併成一條問題')
  tc = reportTrackingCheck(`記追蹤 1 條\n${currentStyle}`, trackDraft, 'r.md')
  expect(tc.instrument.length === 0 && tc.problems.length === 1 && tc.problems[0].startsWith('r.md:1 ') && tc.problems[0].includes('有 1 條要進待辦的發現沒標'),
    `BL-636 對照組:宣告記 1 條、那一條卻沒標(該進草稿的發現沒對上)→ 紅並指名宣告行(實得 ${JSON.stringify(tc)})`)
  tc = reportTrackingCheck(`**記追蹤：0 條**\n${currentStyle.replace('價值閘 ①:新項 BL-NEW-3', '不修')}`, trackDraft, 'r.md')
  expect(tc.declared === 0 && tc.marked === 0 && tc.problems.length === 0 && tc.instrument.length === 0, `沒有要記的發現、寫「記追蹤 0 條」(粗體、全形冒號也認)→ 綠(實得 ${JSON.stringify(tc)})`)
  tc = reportTrackingCheck('記追蹤 0 條\n| N1 | 新的問題 | 記追蹤 → BL-NEW-2 |', trackDraft, 'r.md')
  expect(tc.problems.length === 1 && tc.problems[0].includes('多標了 1 行'), `宣告 0 條卻有標記行 → 紅(實得 ${JSON.stringify(tc)})`)
  tc = reportTrackingCheck(['記追蹤 1 條', '| N1 | 新的問題 | 記追蹤 → BL-NEW-2 |', '```', '=== 共用檔草稿交件檢查(報告的「記追蹤」逐行對草稿)===', '記追蹤 3 條', '```'].join('\n'), trackDraft, 'r.md')
  expect(tc.problems.length === 0 && tc.instrument.length === 0 && tc.marked === 1 && tc.declared === 1, `程式碼框裡貼的工具輸出不算標記行、也不算宣告(實得 ${JSON.stringify(tc)})`)
  tc = reportTrackingCheck(['記追蹤 1 條', '| N1 | 新的問題 | 記追蹤 → `BL-NEW-2` |', '第一次寫成「不記追蹤」被工具當成追蹤行', '只有「記追蹤 0 條」這行被當成追蹤行', '說明:`記追蹤` 是保留字'].join('\n'), trackDraft, 'r.md')
  expect(tc.problems.length === 0 && tc.instrument.length === 0 && tc.marked === 1 && tc.declared === 1, `引號與行內程式碼裡提到「記追蹤」不算標記、也不算宣告;標記行的編號寫在程式碼裡照認(實得 ${JSON.stringify(tc)})`)
  tc = reportTrackingCheck(['記追蹤 1 條', '| N1 | 新的問題 | 記追蹤 → BL-NEW-2 |', '| N2 | 用字 | 不修、不另記追蹤 |', 'N3 沒有記追蹤的必要'].join('\n'), trackDraft, 'r.md')
  expect(tc.problems.length === 0 && tc.marked === 1, `否定句「不另記追蹤」「沒有記追蹤」不算標記(BL-762;實得 ${JSON.stringify(tc)})`)
  // 四碼編號(BL-1000 起)也要認得;錨:0.1.0-beta.168 一份核對報告寫「BL-1011」,被說成沒寫編號
  tc = reportTrackingCheck('記追蹤 2 條\n| N1 | 四碼的既有項 | 記追蹤 → BL-1011 |\n| N2 | 四碼、不在草稿 | 記追蹤 → BL-1012 |', { backlog: [{ id: 'BL-1011' }] }, 'r.md')
  expect(tc.problems.length === 1 && tc.problems[0].startsWith('r.md:3 ') && tc.problems[0].includes('BL-1012 都不在草稿裡'), `四碼編號:在草稿裡的綠,不在的紅並寫出是哪一個(實得 ${JSON.stringify(tc)})`)
  tc = reportTrackingCheck(['記追蹤 0 條', '| N1 | 新的問題 | 不修,記追蹤 |'].join('\n'), trackDraft, 'r.md')
  expect(tc.marked === 1 && tc.problems.some((p) => p.includes('沒寫待辦編號')), `對照組:「不修,記追蹤」不是否定記追蹤 → 照算、照紅(實得 ${JSON.stringify(tc)})`)
  tc = reportTrackingCheck(['記追蹤 1 條', '```', '貼上的輸出', '```', '| N1 | 新的問題 | 記追蹤 |'].join('\n'), trackDraft, 'r.md')
  expect(tc.problems.length === 1 && tc.problems[0].startsWith('r.md:5 ') && tc.problems[0].includes('沒寫待辦編號'), `對照組:程式碼框結束後的標記行照比、沒寫編號照紅(實得 ${JSON.stringify(tc)})`)
  tc = reportTrackingCheck('記追蹤 1 條\n| N1 | 新的問題 | 記追蹤 → BL-NEW-2 |\n記追蹤 1 條', trackDraft, 'r.md')
  expect(tc.problems.length === 1 && tc.problems[0].includes('寫了 2 次(第 1、3 行)'), `「記追蹤 N 條」寫兩次 → 紅(實得 ${JSON.stringify(tc)})`)
  // 規格核對判「做多」的機器紀錄(G-33 前半;overreachRecord,--apply 寫進包 × 目標表那一包的列 review;兩面)
  {
    const R = (text, label = 'r.md') => ({ label, text })
    let o = overreachRecord({ reports: [R('## 規格逐項\n做多 2 處:A、B'), R('做多:0 處', 'r2.md')] })
    expect(o.reports === 2 && o.overreach === 2 && o.where.join() === 'r.md' && !('reason' in o), `做多紀錄:兩份報告各寫一行「做多 N 處」→ 相加、只指判做多的那一份(實得 ${JSON.stringify(o)})`)
    o = overreachRecord({ reports: [R('做多 1 處'), R('做多:沒有。', 'bl738-review.md')] })
    expect(o.overreach === null && o.reason.includes('bl738-review.md:沒寫「做多 N 處」'), `做多紀錄:有一份只寫「做多:沒有。」→ 量不到並指名那一份(不當成 0;實得 ${JSON.stringify(o)})`)
    o = overreachRecord({ reports: [R('做多 1 處\n做多 2 處')] })
    expect(o.overreach === null && o.reason.includes('寫了 2 行'), `做多紀錄:一份寫兩行 → 量不到(實得 ${JSON.stringify(o)})`)
    o = overreachRecord({ reports: [R(['做多 1 處', '```', '做多 9 處', '```', '說明:「做多 3 處」是範例;`做多 4 處` 也是'].join('\n'))] })
    expect(o.overreach === 1, `做多紀錄:程式碼框、引號、行內程式碼裡的不算(實得 ${JSON.stringify(o)})`)
    o = overreachRecord({ noReport: '協調者自己做' })
    expect(o.reports === 0 && o.overreach === null && o.reason.includes('協調者自己做'), `做多紀錄:沒有報告 → 量不到、帶 manifest 理由(實得 ${JSON.stringify(o)})`)
    const rt = alignmentTable([{ pkg: 'p', raw: {}, review: o }, { pkg: 'q', raw: {} }]).packages
    expect(rt[0].review === o && !('review' in rt[1]), '包 × 目標表:有算做多紀錄的列帶 review;沒算的不寫這一欄')
    // 寫進帳本的這一筆不帶本機家目錄(ledgerAlignmentEntry;R10 判定用 repository-hygiene-invariant 同一支;兩面):
    // manifest 的報告寫絕對路徑(0.1.0-beta.168 實況)→ 漏換(toText 原樣回傳)R10 必抓到;經 homeAgnosticText → 0 處、檔名留著
    const { homeAgnosticText } = await import('../../tools/agent-token-readback.mjs')
    const { developerHomePathViolations } = await import('./repository-hygiene-invariant.mjs')
    const home = ['', 'Users', 'selftest-acct'].join('/') // 執行時才拼:本檔不留家目錄字面(R10 也掃本檔)
    const drive = `${home}/Library/CloudStorage/${['GoogleDrive', 'acct@example.test'].join('-')}/proj`
    const leakReview = overreachRecord({ reports: [R('做多:沒有。', `${drive}/a-review.md`), R('做多 1 處\n做多 2 處', `${drive}/b-review.md`)] })
    const leakTable = accumulateAlignment(null, alignmentTable([{ pkg: 'p', raw: { budget: { source: `派工單 ${drive}/brief.md` } }, review: leakReview, stateCompare: { required: null, submitted: false, receipts: [], reason: `讀不到這一包改了哪些檔:${home}/repo 不是 git repo` } }]), '2026-01-01T00:00:00.000Z')
    const r10 = (entry) => developerHomePathViolations({ files: [{ rel: 'ledger.json', text: `${JSON.stringify(entry, null, 2)}\n` }], config: { reason: 'selftest', placeholderUsers: ['x'], pendingRemovals: [] }, ledger: false }).violations.length
    const leaked = r10(ledgerAlignmentEntry({ version: '0.0.0-selftest', goals: ['G1'], table: leakTable }, (text) => text))
    const safe = ledgerAlignmentEntry({ version: '0.0.0-selftest', goals: ['G1'], table: leakTable }, homeAgnosticText)
    expect(leaked >= 5 && r10(safe) === 0 && safe.packages[0].review.reason.includes('~/Library/CloudStorage/GoogleDrive-<信箱>/proj/a-review.md:沒寫「做多 N 處」')
      && safe.packages[0].review.reason.includes(';~/Library/CloudStorage/GoogleDrive-<信箱>/proj/b-review.md:') && safe.packages[0].budget.source === '派工單 ~/Library/CloudStorage/GoogleDrive-<信箱>/proj/brief.md'
      && safe.packages[0].stateCompare.reason.endsWith('~/repo 不是 git repo') && safe.version === '0.0.0-selftest' && safe.at === leakTable.at,
    `帳本這一筆:報告 / 派工單 / reason 帶家目錄 → 漏換 R10 抓到 ${leaked} 處;經 homeAgnosticText 寫 → ${r10(safe)} 處、路徑換成 ~ 與 <信箱>、其餘欄不變`)
  }
  // 合回點的報告關(manifestReportProblems;--apply 與這裡同一支):report / noReport 二擇一,有報告逐份跑 reportTrackingCheck(兩面)
  {
    const okReport = trackReport.split('\n').slice(0, 4).join('\n').replace('記追蹤 4 條', '記追蹤 2 條')
    const mrp = (entry) => manifestReportProblems({ pkg: 'p', raw: trackDraft, ...entry })
    let m = mrp({})
    expect(m.problems.length === 1 && m.problems[0].startsWith('p:manifest 這一份沒寫 report'), `合回報告關:report / noReport 都沒寫 → 紅並指名那份草稿(實得 ${m.problems.join(' | ')})`)
    m = mrp({ noReport: '這一包沒有規格核對' })
    expect(m.problems.length === 0 && m.logs.some((l) => l === '不對報告 p:這一包沒有規格核對'), '合回報告關:noReport 寫了理由 → 綠、照印理由')
    m = mrp({ reports: [{ label: 'r.md', text: trackReport }] })
    expect(!m.instrument && m.problems.length === 2 && m.problems[0].startsWith('p 報告 r.md:5 ') && m.problems[1].startsWith('p 報告 r.md:6 '), `合回報告關:報告的「記追蹤」行沒寫草稿編號 → 紅並指名行號,與 --check-draft --report 同一支(實得 ${m.problems.join(' | ')})`)
    m = mrp({ reports: [{ label: 'ok.md', text: okReport }] })
    expect(!m.instrument && m.problems.length === 0 && m.logs.some((l) => l.includes('ok.md:宣告 2 條、標記行 2 行')), `合回報告關:宣告條數 = 標記行數、都寫了草稿裡的編號 → 綠並印比了幾行(實得 ${m.problems.join(' | ')})`)
    m = mrp({ reports: [{ label: 'ok.md', text: okReport }, { label: 'b.md', text: '記追蹤 1 條\n| N3 | 只寫在散文 | 記追蹤 |' }] })
    expect(m.problems.length === 1 && m.problems[0].startsWith('p 報告 b.md:2 '), `合回報告關:多份報告逐份對,只指名有問題的那份(實得 ${m.problems.join(' | ')})`)
    m = mrp({ noReport: '有理由也不放過報告', reports: [{ label: 'b.md', text: '記追蹤 1 條\n| N3 | 只寫在散文 | 記追蹤 |' }] })
    expect(m.problems.length === 1, '合回報告關:有報告就照對,noReport 不會把報告的紅吃掉')
    m = mrp({ reports: [{ label: 'old.md', text: currentStyle }] })
    expect(m.instrument === true && m.problems.length === 1 && m.problems[0].startsWith('p 報告 儀器失效 old.md:'), `合回報告關(BL-636 對照組):報告沒宣告也沒標記 → 儀器失效、--apply 一個檔都不寫(實得 ${m.problems.join(' | ')})`)
  }
  // 畫面問答(BL-1076;screenQuestionProblems):改到看得見的元件,核對報告要逐畫面逐題記(兩面)
  {
    const questions = screenQuestionNumbers(readFileSync(join(ROOT, SCREEN_QUESTIONS_PATH), 'utf8'))
    expect(questions.length > 0 && questions.length <= 10, `畫面問答:題目讀自 visual-audit 技能那一段(實得 ${questions.length} 題)`)
    expect(screenQuestionNumbers('# 別的\n1. 一').length === 0 && screenQuestionNumbers(`${SCREEN_QUESTIONS_HEADING}\n1. 一\n3. 三`).length === 0, '畫面問答:那一段不在、題號跳號 → 空(讀者報儀器失效)')
    const sheet = (name, swap = {}) => [`#### 畫面問答:${name}`, ...questions.map((n) => swap[n] ?? `${n}. 沒事`)].filter((line) => line !== '').join('\n')
    const ask = (text, extra = {}) => screenQuestionProblems({ visible: true, components: ['Foo'], questions, reports: text === null ? [] : [{ label: 'r.md', text }], ...extra }).problems
    const red = (text, needle, label, extra) => { const p = ask(text, extra); expect(p.length === 1 && p[0].includes(needle), `畫面問答:${label} → 紅(實得 ${p.join(' | ') || '綠'})`) }
    const green = (text, label, extra) => { const p = ask(text, extra); expect(!p.length, `畫面問答:${label} → 綠(實得 ${p.join(' | ')})`) }
    red('規格逐項都做到。畫面看過了。', '元件 Foo,核對報告沒有它的畫面問答', '報告只說看過')
    red(null, '元件 Foo,', '只寫 noReport、沒有報告')
    red(sheet('Foo 清單', { 3: '' }), 'r.md:1 畫面「Foo 清單」第 3 題沒有答案', '少一題')
    red(sheet('Foo 清單', { 3: '3. 看過了' }), '第 3 題沒有答案', '答案不是四種之一')
    red(sheet('Foo 清單', { 3: '3. 沒事\n3. 量不到' }), '第 3 題寫了兩次', '同一題兩個答案')
    red(sheet('Foo 清單', { 2: '2. 不合理 按不到 foo.spec.md:12' }), '沒附圖檔名', '不合理沒附圖')
    red(sheet('Foo 清單', { 2: '2. 不合理 按不到,shots/a.png' }), '沒附規格 檔:行', '不合理沒附規格')
    red(sheet('Foo 清單'), '元件 Bar,', '改到兩個元件只記一個', { components: ['Foo', 'Bar'] })
    red(sheet('FooBar 清單'), '元件 Foo,', '名字只是別的元件的一部分')
    red(`\`\`\`\n${sheet('Foo')}\n\`\`\``, '元件 Foo,', '寫在程式碼框裡(貼來的範例)')
    red('沒有問答', '全站檔', '只改全站檔也要至少一個畫面', { components: [] })
    red(sheet('Foo'), '儀器失效', '題目讀不到', { questions: [] })
    green(sheet('Foo 清單', { 2: '2. 不合理 按不到,shots/a.png,foo.spec.md:12', 9: '9. 量不到(沒有強制色環境)' }), '每題都答、不合理附圖與規格')
    green(`畫面問答:Foo\n| 題 | 判 | 說明 |\n|---|---|---|\n${questions.map((n) => `| ${n} | 不適用 | 無 |`).join('\n')}`, '表格寫法')
    green(`#### 畫面問答\uFF1AFoo 清單\n${questions.map((n) => `${n}. 沒事${['\uFF08點過\uFF09', '\uFF0C點過', '\uFF1A點過', '——點過', '、點過', '(點過)'][n % 6]}`).join('\n')}`, '全形冒號、答案後面接全形標點或破折號')
    red(sheet('Foo 清單', { 3: '3. 沒事件可記' }), '第 3 題沒有答案', '答案後面直接接字(不是那四個答案)')
    green(`${sheet('Foo 寬')}\n${sheet('bar 窄')}`, '兩個元件各一個畫面(大小寫不拘)', { components: ['Foo', 'Bar'] })
    green('沒有問答', '沒改到看得見的元件', { visible: false, components: [] })
    green('沒有問答', '讀不到改了哪些檔(照印量不到、不在這裡擋)', { visible: null, components: [] })
  }
  {
    const tdir = mkdtempSync(join(tmpdir(), 'merge-point-report-'))
    writeFileSync(join(tdir, 'd.json'), JSON.stringify(trackDraft))
    writeFileSync(join(tdir, 'r.md'), trackReport)
    writeFileSync(join(tdir, 'old.md'), currentStyle)
    let said = []
    let code = await runCheckDraft({ repo: ROOT, file: join(tdir, 'd.json'), report: join(tdir, 'r.md'), out: () => {}, err: (m) => said.push(m) })
    expect(code === 1 && said.some((m) => m.includes('r.md:5 標了「記追蹤」')), `接線:--check-draft --report 把報告的「記追蹤」問題印出來(r.md:5),exit 1(實得 exit ${code})`)
    said = []
    code = await runCheckDraft({ repo: ROOT, file: join(tdir, 'd.json'), report: join(tdir, 'old.md'), out: () => {}, err: (m) => said.push(m) })
    expect(code === 2 && said.some((m) => m.includes('儀器失效') && m.includes('old.md')), `接線(BL-636):--check-draft --report 報告一行都比不到 → exit 2、印儀器失效,不是 PASS(實得 exit ${code})`)
  }
  // 子代理寫的「要 user 決定」(BL-753 ⑥ + BL-767):草稿 askUser 沒寫 DS 既有立場 → 紅;報告句子只列
  {
    const ssot = readAskRouteSsot(ROOT)
    const ua = (raw, reports = []) => userAskProblems({ pkg: 'p', raw, reports, files: inputs.files, ssot })
    const stance = 'DS 既有立場:packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md:28(第 3 題例欄點名時間、狀態、未讀數)'
    const reason = '為什麼收斂不了:甲是滑過時列尾取代行尾、行尾藏起;乙是行尾留著、列尾另外疊上,兩邊在列寬窄時畫面不同'
    // 對照組 = 0.1.0-beta.168 menus 包第三棒那份草稿的形狀:BL-370 標 askUser,證據只寫 B-1 題目、沒引 row-suffix.spec.md 第 3 題例欄與 BL-370 建議
    const menus3 = { backlog: [{ id: 'BL-370', askUser: true, evidenceAdd: ['B-1 題目:滑過時行尾的時間、未讀數要不要讓位給列尾的操作,等 user 選甲或乙'] }] }
    let r = ua(menus3)
    expect(r.problems.length === 1 && r.problems[0].includes('BL-370(askUser)') && r.problems[0].includes('DS 既有立場'), `要問 user(BL-767 對照組):menus 第三棒草稿 BL-370 askUser、證據沒引 DS 既有立場 → 紅並指名 BL-370(實得 ${r.problems.join(' | ') || '綠'})`)
    r = ua({ backlog: [{ id: 'BL-370', askUser: true, evidenceAdd: ['B-1 題目', `${stance};${reason}`] }] })
    expect(!r.problems.length && r.asks[0].ok, `要問 user:同一句寫了 DS 既有立場(檔:行指得到)與為什麼收斂不了 → 綠(實得 ${r.problems.join(' | ') || '綠'})`)
    expect(ua({ backlog: [{ id: 'BL-370', askUser: true, evidenceAdd: [stance, reason] }] }).problems.length === 1, '要問 user:立場與理由分在兩句 → 紅(要同一句)')
    expect(ua({ backlog: [{ id: 'BL-370', askUser: true, evidenceAdd: [stance.replace(':28', ':99999') + ';' + reason] }] }).problems.some((p) => p.includes('超出檔案')), '要問 user:立場的行號超出檔案 → 紅')
    expect(ua({ backlog: [{ id: 'BL-370', askUser: true, evidenceAdd: ['DS 既有立場:nope/not-here.spec.md:3;' + reason] }] }).problems.some((p) => p.includes('不是 repo 追蹤的檔')), '要問 user:立場指的檔不存在 → 紅')
    expect(ua({ backlog: [{ id: 'BL-370', askUser: true, evidenceAdd: [`${stance};為什麼收斂不了:兩邊都行`] }] }).problems.length === 1, '要問 user:為什麼收斂不了太短(沒寫兩邊)→ 紅')
    expect(!ua({ backlog: [{ id: 'BL-370', evidenceAdd: ['B-1 題目'] }] }).problems.length, '要問 user(對照組):沒標 askUser → 不判')
    expect(ua({ newItems: [{ id: 'BL-NEW-1', askUser: true, evidence: ['只寫題目'] }] }).problems.some((p) => p.includes('BL-NEW-1(askUser)')), '要問 user:newItems 的 askUser 看 evidence,同一套')
    r = ua({}, [{ label: 'h.md', text: '# 報告\n\n這張基準圖要 user 對它說「可以改」才能換。\n\n照規格做完,不用問。' }])
    expect(!r.problems.length && r.asks.length === 1 && !r.asks[0].ok && r.logs.some((line) => line.includes('⚠ p 報告 h.md:3')), `要問 user:報告裡請 user 決定的句子只列(⚠ 指名行號)、不擋(實得 ${JSON.stringify(r.logs)})`)
    r = ua({}, [{ label: 'h.md', text: `這一題要 user 決定。${stance};${reason}` }])
    expect(r.asks.length === 1 && r.asks[0].ok, '要問 user:報告同段寫了立場與理由 → 列成 ✓')
    r = ua({}, [{ label: 'h.md', text: '這一筆要 user 決定(credential-reference-required;出處 AGENTS.md#canonical-decision-authority)。' }])
    expect(r.asks.length === 1 && r.asks[0].ok && /不是產品取捨/.test(r.asks[0].why ?? ''), '要問 user:同段是非產品取捨的 scope(登記憑證)→ 照列、不要求 DS 立場')
    expect(!ua({}, [{ label: 'h.md', text: '```\n要 user 決定\n```' }]).asks.length, '要問 user:程式碼框裡的字不算')
    const tdir = mkdtempSync(join(tmpdir(), 'merge-point-ask-'))
    writeFileSync(join(tdir, 'd.json'), JSON.stringify(menus3))
    const said = []
    const code = await runCheckDraft({ repo: ROOT, file: join(tdir, 'd.json'), out: () => {}, err: (m) => said.push(m) })
    expect(code === 1 && said.some((m) => m.includes('BL-370(askUser)')), `接線:--check-draft 把草稿 askUser 沒寫 DS 既有立場印出來、exit 1(實得 exit ${code})`)
  }
  // 形狀 3:整份 JSON.stringify 重寫帳本 → 排版紅;--format-ledger 的修法取回前段原文。
  // 最後一節先種一條(0.1.0-beta.168):剛升版號時最後一節是空的,空陣列兩種排版長得一樣 → 重寫後照樣綠,這一格在每個剛升版的 head 都假紅
  const ledgerNow = JSON.parse(inputs.ledgerText)
  const lastVersion = Object.keys(ledgerNow.releases).at(-1)
  const lastSection = ledgerNow.releases[lastVersion]
  const seedKey = Object.keys(lastSection)[0] ?? 'noVisibleChange'
  const seeded = replaceLastRelease(inputs.ledgerText, lastVersion, { ...lastSection, [seedKey]: [...(lastSection[seedKey] ?? []), { paths: ['scripts/gates/static/merge-point.mjs'], reason: 'selftest 種一條,讓最後一節不是空的。' }] })
  const blown = JSON.stringify(JSON.parse(seeded), null, 2) + '\n'
  expect(blown !== seeded && lastReleaseLayoutProblems(seeded).length === 0, `對照組前提:最後一節(${lastVersion})種了一條,共用排版 → 綠、整份 JSON.stringify 重寫後文字不同`)
  expect(lastReleaseLayoutProblems(blown).length === 1 && lastReleaseLayoutProblems(inputs.ledgerText).length === 0, `整份 JSON.stringify 重寫(${blown.split('\n').length} 行)→ 排版紅;現行帳本 → 綠`)
  expect(formatLedgerText(blown, inputs.ledgerText) === seeded, '重排:前段取回基準原文、最後一節照共用排版 → 與共用寫回函式的輸出逐位元相同')

  // (b) 解衝突:臨時 git repo
  const dir = mkdtempSync(join(tmpdir(), 'merge-point-'))
  if (!dir || !existsSync(dir)) throw new Error('mktemp 失敗')
  const g = (...a) => { const r = git(dir, a); if (!r.ok && r.status !== 1) throw new Error(`git ${a.join(' ')}:${r.err}`); return r.out.trim() }
  const write = (files) => { for (const [p, v] of Object.entries(files)) { mkdirSync(dirname(join(dir, p)), { recursive: true }); writeFileSync(join(dir, p), v) } g('add', '-A') }
  g('init', '-q', '-b', 'main'); g('config', 'user.email', 't@example.invalid'); g('config', 'user.name', 't'); g('config', 'commit.gpgsign', 'false')
  const lines = (n, tag = {}) => Array.from({ length: n }, (_, i) => tag[i] ?? `line ${i}`).join('\n') + '\n'
  // visual-assertions.json 那一型:兩邊改同一行(衝突)+ 被合進來的那一邊另外加了一個沒衝突的選擇器(第 40 行)
  write({ 'scripts/data/visual-assertions.json': lines(50), 'gen/control-plane.lock.json': lines(50) })
  g('commit', '-q', '-m', 'base')
  g('switch', '-q', '-c', 'vis')
  write({ 'scripts/data/visual-assertions.json': lines(50, { 5: 'vis 改的', 40: 'Chip 選擇器(vis 加的,沒衝突)' }), 'gen/control-plane.lock.json': lines(50, { 5: 'vis hash', 40: 'vis hash 2' }) })
  g('commit', '-q', '-m', 'vis')
  g('switch', '-q', 'main')
  write({ 'scripts/data/visual-assertions.json': lines(50, { 5: 'main 改的' }), 'gen/control-plane.lock.json': lines(50, { 5: 'main hash' }) })
  g('commit', '-q', '-m', 'main')
  const mainHead = g('rev-parse', 'HEAD')
  const isGen = (p) => p.startsWith('gen/')
  const mergeWith = (name, resolveFiles) => {
    g('switch', '-q', '-c', name, mainHead)
    g('merge', '-q', '--no-edit', 'vis')
    resolveFiles()
    g('add', '-A'); g('commit', '-q', '--no-edit')
    return runResolutions({ repo: dir, spec: `${mainHead}..HEAD`, isGenerated: isGen, out: () => {}, err: (m) => { mergeWith.last.push(m) } })
  }
  mergeWith.last = []
  const show = (rev, p) => g('show', `${rev}:${p}`) + '\n'
  let code = await mergeWith('take-ours', () => write({ 'scripts/data/visual-assertions.json': show(mainHead, 'scripts/data/visual-assertions.json'), 'gen/control-plane.lock.json': show(mainHead, 'gen/control-plane.lock.json') }))
  expect(code === 1 && mergeWith.last.some((m) => m.includes('scripts/data/visual-assertions.json') && m.includes(':2')) && !mergeWith.last.some((m) => m.includes('gen/control-plane.lock.json')), '非生成檔整份取 :2、蓋掉另一邊沒衝突的 Chip 選擇器 → 紅,只指名 visual-assertions.json(生成檔不指名)')
  mergeWith.last = []
  code = await mergeWith('blockwise', () => write({ 'scripts/data/visual-assertions.json': lines(50, { 5: 'main 改的', 40: 'Chip 選擇器(vis 加的,沒衝突)' }), 'gen/control-plane.lock.json': show(mainHead, 'gen/control-plane.lock.json') }))
  expect(code === 0, `逐塊解(衝突取 main、保留 vis 沒衝突的選擇器)+ 生成檔整份取 :2 → 綠(${mergeWith.last.join(' | ')})`)
  // 另一邊只改在衝突塊裡:整份取一邊 = 逐塊取同一邊,不算蓋掉
  g('switch', '-q', '-c', 'vis2', mainHead + '~1')
  write({ 'scripts/data/visual-assertions.json': lines(50, { 5: 'vis2 改的' }) })
  g('commit', '-q', '-m', 'vis2')
  g('switch', '-q', '-c', 'only-conflict', mainHead)
  g('merge', '-q', '--no-edit', 'vis2')
  write({ 'scripts/data/visual-assertions.json': show(mainHead, 'scripts/data/visual-assertions.json') })
  g('add', '-A'); g('commit', '-q', '--no-edit')
  code = await runResolutions({ repo: dir, spec: `${mainHead}..HEAD`, isGenerated: isGen, out: () => {}, err: () => {} })
  expect(code === 0, '另一邊只改在衝突塊裡,整份取 :2 → 綠(等於逐塊取同一邊)')
  // 整份取蓋掉、之後的 commit 往前補回(b168 bb4371e96 那一型):① 全部補回 → 綠並印補回訊息;② 只補回一部分 → 紅並只指名缺的行;
  // 突變「一律放行」(缺的行恆回空)必須讓 ② 那一格紅;③ 蓋掉的只有刪除 → 逐行判不了補回,照紅
  const VA = 'scripts/data/visual-assertions.json'
  const L30 = 'Badge 選擇器(vis3 加的,沒衝突)'
  const L40 = 'Chip 選擇器(vis3 加的,沒衝突)'
  g('switch', '-q', '-c', 'vis3', mainHead + '~1')
  write({ [VA]: lines(50, { 5: 'vis3 改的', 30: L30, 40: L40 }) })
  g('commit', '-q', '-m', 'vis3')
  const takeOursThen = async (name, side, followUp, opts = {}) => {
    g('switch', '-q', '-c', name, mainHead)
    g('merge', '-q', '--no-edit', side)
    write({ [VA]: show(mainHead, VA) })
    g('add', '-A'); g('commit', '-q', '--no-edit')
    write({ [VA]: followUp })
    g('commit', '-q', '-m', `${name}:往前補回`)
    const said = { out: [], err: [] }
    const c = await runResolutions({ repo: dir, spec: `${mainHead}..HEAD`, isGenerated: isGen, out: (x) => said.out.push(x), err: (x) => said.err.push(x), ...opts })
    return { code: c, ...said }
  }
  let rr = await takeOursThen('restore-all', 'vis3', lines(50, { 5: 'main 改的', 30: L30, 40: L40 }))
  expect(rr.code === 0 && rr.out.some((x) => x.includes(VA) && x.includes('已由後續 commit 補回(HEAD 含全部 2 行)')),
    `① 整份取蓋掉、後續 commit 全部補回 → 綠並印補回訊息(實得 exit ${rr.code}:${[...rr.out, ...rr.err].join(' | ')})`)
  const partialRed = (r) => r.code === 1 && r.err.some((x) => x.includes(VA) && x.includes('HEAD 缺 1 / 2 行') && x.includes(L40) && !x.includes(L30))
  rr = await takeOursThen('restore-part', 'vis3', lines(50, { 5: 'main 改的', 30: L30 }))
  expect(partialRed(rr), `② 只補回一部分 → 紅並只指名缺的那一行(實得 exit ${rr.code}:${rr.err.join(' | ')})`)
  rr = await takeOursThen('restore-part-mutant', 'vis3', lines(50, { 5: 'main 改的', 30: L30 }), { missingOf: () => [] })
  expect(!partialRed(rr), `突變「一律放行」(缺的行恆回空)→ ② 那一格必須紅(突變下實得 exit ${rr.code})`)
  const without45 = (text) => text.split('\n').filter((l) => l !== 'line 45').join('\n')
  g('switch', '-q', '-c', 'vis4', mainHead + '~1')
  write({ [VA]: without45(lines(50, { 5: 'vis4 改的' })) })
  g('commit', '-q', '-m', 'vis4')
  rr = await takeOursThen('deletion-only', 'vis4', without45(lines(50, { 5: 'main 改的' })))
  expect(rr.code === 1 && rr.err.some((x) => x.includes(VA) && x.includes('蓋掉的只有刪除')),
    `③ 蓋掉的只有刪除(後續 commit 也刪了)→ 逐行判不了補回,照紅(實得 exit ${rr.code}:${rr.err.join(' | ')})`)
  // 只有括號的行(BL-763):到處都有,在終點找得到不算補回
  const judged = (blockwiseExtra, headText) => {
    const side = ['a', 'b', 'c'].join('\n')
    return wholeSideTakes({ isGenerated: () => false, headTextOf: () => headText, conflicts: [{ path: 'x.mjs', side: 'ours', ours: side, theirs: 't', actual: side, merged: ['<<<<<<< ours', 'a', '=======', 'z', '>>>>>>> theirs', 'b', ...blockwiseExtra, 'c'].join('\n') }] })
  }
  let brackets = judged(['}', '  },'], 'a\nb\nc\nif (y) {\n}\n  },\n')
  expect(brackets.restored.length === 0 && brackets.violations[0]?.bracketsOnly === 2, `④ 蓋掉的一段只剩括號、終點別處也有括號 → 判不了補回,紅(實得 ${JSON.stringify(brackets)})`)
  brackets = judged(['call()', '}'], 'a\nb\ncall()\nc\n')
  expect(brackets.restored.length === 1 && brackets.violations.length === 0, `④ 對照組:有內容的那一行補回來了、括號不比 → 綠(實得 ${JSON.stringify(brackets)})`)
  // 已被取代、不補回的登記:綁 merge + 檔 + 缺的行;端到端先看「只補回一部分」那個 repo,登記後綠,任何一項對不上照紅
  {
    const supersede = async (name, entryOf) => {
      g('switch', '-q', '-c', name, 'restore-part')
      const merge = g('rev-list', '--merges', '-1', 'HEAD')
      write({ [SUPERSEDED_PATH]: JSON.stringify({ entries: [entryOf({ merge, path: VA, missingDigest: linesDigest([L40]), reason: '這一列後來改由另一個選擇器負責', replacedBy: { file: VA, includes: L30 } })] }) })
      g('commit', '-q', '-m', name)
      const said = { out: [], err: [] }
      const c = await runResolutions({ repo: dir, spec: `${mainHead}..HEAD`, isGenerated: isGen, out: (x) => said.out.push(x), err: (x) => said.err.push(x) })
      return { code: c, ...said }
    }
    rr = await supersede('sup-ok', (e) => e)
    expect(rr.code === 0 && rr.out.some((x) => x.includes(VA) && x.includes('已被取代、不補回')), `⑤ 缺的行有登記、取代的內容在 → 綠並印理由(實得 exit ${rr.code}:${rr.err.join(' | ')})`)
    for (const [name, change, needle] of [
      ['sup-digest', (e) => ({ ...e, missingDigest: linesDigest([L30]) }), '缺的行跟登記時不一樣'],
      ['sup-gone', (e) => ({ ...e, replacedBy: { file: VA, includes: '終點沒有這一句取代的內容' } }), '取代它的內容不在'],
      ['sup-path', (e) => ({ ...e, path: 'scripts/data/other.json' }), '已經不缺行,登記要拿掉'],
      ['sup-reason', (e) => ({ ...e, reason: '不用補' }), 'reason 要寫清楚'],
      ['sup-merge', (e) => ({ ...e, merge: 'f'.repeat(40) }), 'HEAD 缺 1 / 2 行'],
    ]) {
      rr = await supersede(name, change)
      expect(rr.code === 1 && rr.err.some((x) => x.includes(needle)) && rr.err.some((x) => x.includes(L40)), `⑤ 對照組 ${name} → 紅「${needle}」,缺的行照列(實得 exit ${rr.code}:${rr.err.join(' | ')})`)
    }
    const stale = applySuperseded({ entries: [{ merge: 'a'.repeat(40), path: 'x', missingDigest: '0', reason: '這一列後來改由另一個選擇器負責', replacedBy: { file: 'x', includes: '取代它的那一句內容在這裡' } }], violations: [], textOf: () => '取代它的那一句內容在這裡', mergesInRange: new Set() })
    expect(stale.problems.length === 0 && stale.accepted.size === 0, '⑤ 不在這次範圍的 merge(已發布的舊版)不判')
  }
  // --staged:解完、提交前
  g('switch', '-q', '-c', 'staged', mainHead)
  g('merge', '-q', '--no-edit', 'vis')
  write({ 'scripts/data/visual-assertions.json': show(mainHead, 'scripts/data/visual-assertions.json'), 'gen/control-plane.lock.json': show(mainHead, 'gen/control-plane.lock.json') })
  code = await runResolutions({ repo: dir, spec: '--staged', isGenerated: isGen, out: () => {}, err: () => {} })
  expect(code === 1, '--staged:進行中的合併整份取 :2 → 提交前就紅')
  expect(pickSide('a\n<<<<<<< x\nb\n=======\nc\n>>>>>>> y\nd\n', 'theirs') === 'a\nc\nd\n', 'pickSide 取被合進來的那一邊')
  let threw = false
  try { pickSide('a\n<<<<<<< x\nb\n', 'ours') } catch (e) { threw = e instanceof InstrumentError }
  expect(threw, '衝突標記不成對 → 儀器失效(不當成通過)')

  // (c) 本機檢查收據(BL-385(2)):收據用 ci-steps-for-changes 的 buildReceipt 造(生產端同一支),臨時 repo 的 commit 當 head / base
  const { buildReceipt } = await import('./ci-steps-for-changes.mjs')
  const okRun = [{ index: 1, jobName: 'Verify static', step: 'Focus', status: 'OK' }, { index: 2, jobName: 'Verify browser', step: 'CI-only', status: 'SKIP' }]
  const prevHead = g('rev-parse', `${mainHead}~1`)
  const vis2Tip = g('rev-parse', 'vis2')
  const receipt = (over = {}, results = okRun) => ({ ...buildReceipt({ base: prevHead, head: mainHead, dirty: false, files: 3, results, exitCode: results.some((r) => r.status === 'FAIL') ? 1 : 0 }), ...over })
  const lcp = (lc, mode) => localChecksProblems(lc, { repo: dir, mode })
  const hasP = (ps, needle) => ps.some((p) => p.includes(needle))
  expect(g('rev-parse', 'HEAD') === mainHead, '對照組前提:臨時 repo 的 HEAD = mainHead(交件那一格的「最後一個 commit」)')
  expect(lcp(receipt(), 'check-draft').length === 0 && lcp(receipt(), 'apply').length === 0, `收據合格(最後一個 commit、0 紅、乾淨)→ 交件與合回都收(實得 ${[...lcp(receipt(), 'check-draft'), ...lcp(receipt(), 'apply')].join(' | ')})`)
  expect(hasP(lcp(undefined, 'apply'), '沒有 localChecks') && hasP(lcp(undefined, 'apply'), RECEIPT_COMMAND), '合回:沒有收據 → 紅,訊息給出要跑的指令(交件不呼叫這一支判缺收據,見下面 runCheckDraft 端到端)')
  const redRun = [...okRun, { index: 3, jobName: 'Verify browser(DataTable pixel baseline gate)', step: 'Pixel baseline', status: 'FAIL' }]
  expect(hasP(lcp(receipt({}, redRun), 'apply'), 'fails=1') && hasP(lcp(receipt({}, redRun), 'apply'), 'DataTable pixel baseline gate'), '收據有紅(PR #190 那一型:列了沒跑 / 跑了是紅)→ 紅,指名哪一步')
  expect(hasP(lcp(receipt({ dirty: true }), 'check-draft'), 'dirty: true'), '工作樹有未提交改動時跑的收據 → 紅')
  expect(hasP(lcp(receipt({ head: prevHead, base: prevHead }), 'check-draft'), '之後又 commit 了'), '交件:收據跑在較早的 commit(之後又 commit)→ 紅')
  expect(lcp(receipt({ head: prevHead, base: prevHead }), 'apply').length === 0, '對照:同一張較早的收據在合回時只要已合進來就收(合回驗「合進來了」,交件才驗「最後一個」)')
  expect(hasP(lcp(receipt({ head: vis2Tip, base: prevHead }), 'apply'), '還沒合進這一條'), '合回:收據的 head 不在這一條(那一包還沒合)→ 紅')
  expect(hasP(lcp(receipt({ base: vis2Tip }), 'apply'), '不是 head'), '收據的 base 不是 head 的祖先(--base 寫錯)→ 紅')
  expect(hasP(lcp(receipt({ head: 'f'.repeat(40) }), 'apply'), '找不到'), '收據的 head 在 repo 找不到 → 紅')
  // 0.1.0-beta.167 C2:沒量到(儀器失效)不算紅;有可讀回的 CI → 收(交 CI 量),讀不到 → 紅。cites 紅 5 格 / codemod 紅 1 格那一型不再要 localChecksWaiver
  const unRun = [...okRun, { index: 3, jobName: 'Hook CI replay', step: 'Replay blocking hooks', status: 'UNMEASURED', why: '高負載逾時,低負載單格重跑再判' }]
  const withCi = (ciReadable) => ({ placement: { ledger: 'governance/merge-points/ledger.json', ciReadable, thresholdSeconds: ciReadable ? 1212.5 : null, basis: [] } })
  expect(lcp(receipt(withCi(true), unRun), 'check-draft').length === 0, `沒量到 1 步、收據記著有可讀回的 CI → 收(交 PR CI 量)(實得 ${lcp(receipt(withCi(true), unRun), 'check-draft').join(' | ')})`)
  expect(hasP(lcp(receipt(withCi(false), unRun), 'check-draft'), '沒有人會量它們'), '對照:同一張收據讀不到 CI → 紅(沒量到不能默默放行)')
  expect(hasP(lcp(receipt({}, unRun), 'apply'), '沒有人會量它們'), '對照:舊收據沒有 placement(不知道有沒有 CI)→ 紅')
  expect(hasP(lcp(receipt(withCi(true), [...unRun, { index: 4, jobName: 'J', step: 'real', status: 'FAIL' }]), 'apply'), 'fails=1'), '沒量到不會把同一張收據的真紅吃掉')
  // runApply 端到端(真正本、--dry-run):缺收據 → 1;manifest 寫 localChecksWaiver → 0 並照印
  const mdir = mkdtempSync(join(tmpdir(), 'merge-point-manifest-'))
  if (!mdir || !existsSync(mdir)) throw new Error('mktemp 失敗')
  // 核對者那一半(reviewChecksProblems):同 commit 引用收、不同 commit 引用紅;自己的收據照同一套驗、不得早於實作者收據(兩面)
  const rcp = (rc, lc = receipt()) => reviewChecksProblems(rc, lc, { repo: dir, baseDir: mdir })
  const writeOwn = (name, r) => { writeFileSync(join(mdir, name), JSON.stringify(r)); return name }
  expect(hasP(rcp(undefined), '沒有 reviewChecks'), '核對者:manifest 沒寫 reviewChecks → 紅,訊息給兩種寫法')
  expect(rcp({ reviewedHead: mainHead }).length === 0, '核對者:同一個 commit 引用實作者收據(work-process.md「每一包」)→ 收')
  expect(hasP(rcp({ reviewedHead: prevHead }), '不是同一個 commit 不能引用'), '核對者:看的 commit ≠ 實作者收據的 head 卻只引用 → 紅')
  expect(rcp({ reviewedHead: mainHead, receipt: writeOwn('rv-ok.json', receipt()) }).length === 0, '核對者:自己的收據(同 head、0 紅)→ 收')
  expect(hasP(rcp({ reviewedHead: mainHead, receipt: writeOwn('rv-red.json', receipt({}, redRun)) }), 'fails=1'), '核對者:自己的收據有紅 → 紅,指名哪一步')
  expect(hasP(rcp({ reviewedHead: prevHead, receipt: writeOwn('rv-old.json', receipt({ head: prevHead, base: prevHead })) }), '早於'), '核對者:自己的收據早於實作者收據 → 紅')
  expect(hasP(rcp({ reviewedHead: mainHead, receipt: 'nope.json' }), '讀不到核對者收據'), '核對者:收據檔不存在 → 紅')
  expect(hasP(rcp({ reviewedHead: mainHead, extra: 1 }), '形狀不對'), '核對者:不認得的欄位 → 紅')
  writeFileSync(join(mdir, 'syn.json'), JSON.stringify(good))
  const applyWith = async (entry, recordCheck = RECORDED_STUB, more = {}) => {
    writeFileSync(join(mdir, 'm.json'), JSON.stringify({ version, sessions: [{ session: 'ffffffff', quotesUnverified: 'selftest:這一段只驗本機檢查收據' }], drafts: [{ pkg: 'syn', path: 'syn.json', noReport: 'selftest:這一段只驗本機檢查收據', ...entry }] }))
    const said = []
    const code = await runApply({ repo: ROOT, manifestPath: join(mdir, 'm.json'), dryRun: true, generate: false, verifiedAt: '0000000', recordCheck, transcriptRoots: [], ...more, out: (m) => said.push(m), err: (m) => said.push(m) })
    return { code, said: said.join('\n') }
  }
  let ar = await applyWith({})
  expect(ar.code === 1 && ar.said.includes('syn localChecks:沒有 localChecks'), `合回:草稿沒有收據、manifest 沒寫略過 → 拒收(實得 exit ${ar.code})`)
  ar = await applyWith({ localChecksWaiver: '協調者自己的草稿,沒有分包實作' })
  expect(ar.code === 0 && ar.said.includes('不驗本機檢查收據 syn:協調者自己的草稿'), `合回:manifest 寫 localChecksWaiver(有理由)→ 收並照印(實得 exit ${ar.code})`)
  expect(/包內 repo 檔殘留佔號 syn:/.test(ar.said), `合回:--apply 真的逐包印殘留佔號那一行(有沒有接上執行面;實得 ${ar.said.split('\n').filter((l) => l.includes('殘留')).join(' / ') || '沒印'})`)
  ar = await applyWith({ localChecksWaiver: '略' })
  expect(ar.code === 2 && ar.said.includes('localChecksWaiver 要寫理由'), 'localChecksWaiver 沒寫理由 → 用法錯(exit 2)')
  // BL-773 接上執行面:同一份會綠的草稿,上一個合回點漏記 → 一個檔都不寫(exit 1)、量不到 → exit 2(不當成通過);替身照印的那一行 = 真的有呼叫
  const waived = { localChecksWaiver: '協調者自己的草稿,沒有分包實作' }
  ar = await applyWith(waived, async () => ({ problems: ['合回點紀錄:selftest 漏記一個合回點'], logs: [], instrument: false }))
  expect(ar.code === 1 && ar.said.includes('selftest 漏記一個合回點') && ar.said.includes('一個檔都沒寫'), `合回:上一個合回點漏記 → --apply 拒收、一個檔都不寫(實得 exit ${ar.code})`)
  ar = await applyWith(waived, async () => ({ problems: ['合回點紀錄:量不到 —— selftest'], logs: [], instrument: true }))
  expect(ar.code === 2 && ar.said.includes('合回點紀錄量不到'), `合回:合回點紀錄量不到 → exit 2,不當成通過(實得 exit ${ar.code})`)
  ar = await applyWith(waived)
  expect(ar.code === 0 && ar.said.includes('selftest 替身'), `合回對照組:合回點都記了 → 照原本收(exit 0),而且 --apply 真的呼叫了紀錄檢查(實得 exit ${ar.code})`)
  // 畫面問答接上執行面(BL-1076):同一份會綠的草稿,這一包改到看得見的元件、只寫 noReport → 拒收;讀不到改了哪些檔 → 照印量不到
  expect(ar.said.includes('畫面問答 syn:要不要記量不到'), `合回:--apply 真的逐包判畫面問答(實得 ${ar.said.split('\n').filter((l) => l.includes('畫面問答')).join(' / ') || '沒印'})`)
  ar = await applyWith(waived, RECORDED_STUB, { screensOf: async () => ({ visible: true, components: ['Foo'] }) })
  expect(ar.code === 1 && ar.said.includes('syn 畫面問答 改到看得見的元件 Foo') && ar.said.includes('一個檔都沒寫'), `合回:改到看得見的元件、沒有畫面問答 → --apply 拒收、一個檔都不寫(實得 exit ${ar.code})`)
  // 合回點的報告關端到端(真正本、--dry-run;work-process.md「每一包」第 6 點的強制點):沒寫 → 紅、報告漏編號 → 紅、寫了 → 綠、noReport 有理由 → 綠
  {
    const waived = { localChecksWaiver: 'selftest:只驗報告關', noReport: undefined }
    writeFileSync(join(mdir, 'rep-bad.md'), ['# 規格核對', '記追蹤 1 條', '| N1 | 閘頭少一句 | 記追蹤 |'].join('\n'))
    writeFileSync(join(mdir, 'rep-ok.md'), ['# 規格核對', '記追蹤 1 條', `| N1 | 閘頭少一句 | 記追蹤 → ${engOpen.id} evidenceAdd |`].join('\n'))
    writeFileSync(join(mdir, 'rep-old.md'), ['# 規格核對', '## 非必修', '| N1 | 閘頭少一句 | 價值閘 ①:新項 BL-NEW-9 |'].join('\n'))
    ar = await applyWith(waived)
    expect(ar.code === 1 && ar.said.includes('syn:manifest 這一份沒寫 report'), `合回:manifest 沒寫 report 也沒寫 noReport → 紅並指名那份(localChecksWaiver 不略過這一關;實得 exit ${ar.code})`)
    ar = await applyWith({ ...waived, report: 'rep-bad.md' })
    expect(ar.code === 1 && ar.said.includes('syn 報告 rep-bad.md:3 標了「記追蹤」'), `合回:report 的「記追蹤」行沒寫草稿編號 → 紅並指名行號(實得 exit ${ar.code})`)
    ar = await applyWith({ ...waived, report: 'rep-old.md' })
    expect(ar.code === 2 && ar.said.includes('syn 報告 儀器失效 rep-old.md:沒寫「記追蹤 N 條」') && ar.said.includes('一個檔都沒寫'), `合回(BL-636 對照組):報告沒宣告也沒標記、該進草稿的 BL-NEW-9 一行都比不到 → 儀器失效 exit 2、不寫檔(實得 exit ${ar.code})`)
    // 核對花費(G-14):報告帶了 → 印數字;沒帶 → 印量不到並指名那一份,照收(不擋、不當成 0);沒有報告 → 不印
    const { withReviewUsageLine } = await import('../../tools/agent-token-readback.mjs')
    const reviewCost = { agents: ['selftest-reviewer'], tokens: { input: 1, output: 2, cacheRead: 3, cacheWrite: 4, total: 10, fresh: 7 }, wallMinutes: 5 }
    writeFileSync(join(mdir, 'rep-cost.md'), withReviewUsageLine(readFileSync(join(mdir, 'rep-ok.md'), 'utf8'), reviewCost))
    ar = await applyWith({ ...waived, report: 'rep-cost.md' })
    expect(ar.code === 0 && ar.said.includes('規格核對花費 syn:新處理 7 token'), `合回:報告帶核對花費 → 讀得到(實得 exit ${ar.code})`)
    ar = await applyWith({ ...waived, report: ['rep-cost.md', 'rep-ok.md'] })
    expect(ar.code === 0 && ar.said.includes('規格核對花費 syn:量不到(rep-ok.md:沒帶核對花費'), `合回:兩份報告有一份沒帶 → 量不到並指名,照收(實得 exit ${ar.code})`)
    ar = await applyWith({ ...waived, report: ['rep-ok.md'] })
    expect(ar.code === 0, `合回:report 的「記追蹤」行寫了草稿裡的 ${engOpen.id} → 綠(實得 exit ${ar.code}:${ar.said.split('\n').filter((l) => l.includes('✗')).join(' | ')})`)
    ar = await applyWith({ ...waived, noReport: 'selftest:這一包沒有規格核對' })
    expect(ar.code === 0 && ar.said.includes('不對報告 syn:selftest:這一包沒有規格核對') && !ar.said.includes('規格核對花費 syn'), `合回:noReport 寫了理由 → 綠並照印(實得 exit ${ar.code})`)
    ar = await applyWith({ ...waived, noReport: '略' })
    expect(ar.code === 2 && ar.said.includes('noReport 要寫理由'), 'noReport 沒寫理由 → 用法錯(exit 2)')
    ar = await applyWith({ ...waived, noReport: 'selftest:兩個都寫', report: 'rep-ok.md' })
    expect(ar.code === 2 && ar.said.includes('report 與 noReport 只能寫一個'), 'report 與 noReport 都寫 → 用法錯(exit 2)')
    ar = await applyWith({ ...waived, report: 'rep-none.md' })
    expect(ar.code === 2 && ar.said.includes('讀不到報告 rep-none.md'), '報告讀不到 → exit 2(沒讀到不是通過)')
  }
  // runCheckDraft 端到端(真正本):缺收據 → 1;收據 head = 這個工作樹的 HEAD → 0
  const rootHead = git(ROOT, ['rev-parse', 'HEAD']).out.trim()
  // 工作樹有沒有接上 commit 前檢查由下一段在臨時 repo 兩面驗;這裡的端到端不看跑 selftest 的那份 checkout(CI 的 checkout 本來就沒設 hooksPath)
  // 端到端用的合格草稿:區間是 rootHead..rootHead(空的),帳本條目不登記 paths —— 登記了涵不涵蓋要看上一個發布 tag 之後真正本改過什麼,
  // 隨 repo 狀態變(draftLedgerPathProblems,0.1.0-beta.168 包 gapfmt;它的兩面在臨時 repo 驗);帳本那一半由上面 applyDrafts 的對照組驗
  const goodCd = { ...good, dsChanges: [] }
  const checkWith = async (draft, hookProblems = () => [], base = null) => {
    writeFileSync(join(mdir, 'c.json'), JSON.stringify(draft))
    const said = []
    const code = await runCheckDraft({ repo: ROOT, file: join(mdir, 'c.json'), pkg: 'syn', base, out: (m) => said.push(m), err: (m) => said.push(m), hookProblems })
    return { code, said: said.join('\n') }
  }
  // 一次合一包、收據由 PR CI 取代時,草稿用 changedRange 說這一包改到哪些檔(三欄的 consumerImpact 靠它量;quotes 包合入 placement 後的組合)
  const noReceipt = { ...goodCd, changedRange: { base: rootHead, head: rootHead } }
  let cr = await checkWith(goodCd)
  expect(cr.code === 1 && cr.said.includes('量不到這一包改到哪些檔') && cr.said.includes(NO_RECEIPT_NOTICE), `交件:沒有收據、也沒有 changedRange → 紅(改到哪些檔量不到,不因不交收據就放過;實得 exit ${cr.code})`)
  cr = await checkWith(noReceipt)
  // BL-568(0.1.0-beta.167):一次合一包時不另交收據 —— 交件沒有收據不紅、印清楚;合回點沒寫 localChecksWaiver 照紅(上面 applyWith({}) 那一格)
  expect(cr.code === 0 && cr.said.includes(`syn:${NO_RECEIPT_NOTICE}`) && !cr.said.includes('syn localChecks:沒有 localChecks'), `交件:草稿沒有收據 → 不紅、印「${NO_RECEIPT_NOTICE}」(實得 exit ${cr.code}:${cr.said.split('\n').filter((l) => l.includes('✗')).join(' | ')})`)
  {
    // 逐狀態對照收據接上交件檢查(BL-509 (2)):寫了 stateCompare 就照驗(讀不到收據 → 紅);判定本身在下面 (i) 段的臨時 repo 兩面驗
    const sc = await checkWith({ ...noReceipt, stateCompare: [{ receipt: 'no-such-state-compare-receipt.json' }] })
    expect(sc.code === 1 && sc.said.includes('stateCompare[0](no-such-state-compare-receipt.json):讀不到收據'), `交件:stateCompare 指到讀不到的收據 → 紅(runCheckDraft 真的呼叫 stateCompareProblems;實得 exit ${sc.code})`)
    const slow = await checkWith({ ...noReceipt, timing: [{ receipt: 'no-such-timing-receipt.json' }] })
    expect(slow.code === 0 && slow.said.includes('timing[0](no-such-timing-receipt.json) 提醒(不擋):讀不到收據'), `交件:反應快慢的收據讀不到 → 印提醒、不紅(runCheckDraft 真的呼叫 timingReminders;實得 exit ${slow.code})`)
  }
  {
    // 派工預算必填(BL-338 G-04;budgetProblems 接在三欄同一處,--check-draft 與 --apply 同一套):沒寫 → 紅並指名;寫了 → 綠;形狀不對 → schema 紅
    const { budget: _omit, ...noBudget } = noReceipt
    const nb = await checkWith(noBudget)
    expect(nb.code === 1 && nb.said.includes('syn budget:沒寫派工預算'), `交件:草稿沒寫派工預算 → 紅並指名 budget(實得 exit ${nb.code})`)
    const bad = await checkWith({ ...noReceipt, budget: { agents: 1, tokens: '4M', wallMinutes: 300 } })
    expect(bad.code === 1 && /budget/.test(bad.said) && !bad.said.includes('沒寫派工預算'), `交件:預算少了治理佔比、花費寫成字串 → schema 紅(實得 exit ${bad.code})`)
    expect(budgetProblems(undefined).length === 1 && budgetProblems({ agents: 0, tokens: 1, wallMinutes: 1, governanceSharePercent: 0 }).length === 0, 'budgetProblems:沒寫 → 1 條;協調者自己做(代理 0)也照填四項 → 綠')
    const bt = alignmentTable([{ pkg: 'p', raw: { budget: budgetOk } }, { pkg: 'q', raw: {} }]).packages
    expect(bt[0].budget === budgetOk && !('budget' in bt[1]), '包 × 目標表:草稿的 budget 原樣寫進那一包的列;沒寫的列不造這一欄')
  }
  {
    const badReceipt = await checkWith({ ...goodCd, localChecks: buildReceipt({ base: rootHead, head: rootHead, dirty: true, files: 1, results: okRun, exitCode: 0 }) })
    expect(badReceipt.code === 1 && !badReceipt.said.includes(NO_RECEIPT_NOTICE), `對照:交了收據就照驗 —— 收據有問題仍紅、不印「不交」那一句(實得 exit ${badReceipt.code})`)
  }
  // 一次合一包、收據由 PR CI 取代時沒有收據:回寫區間改由 --base 給(三面:不帶 → 明列沒跑;帶 → 跑、不再列;解不出 → exit 2)
  expect(cr.said.includes('回寫檢查沒跑'), `交件:沒收據也沒帶 --base → 明列「回寫檢查沒跑」,不默默當過(實得 ${cr.said})`)
  cr = await checkWith(noReceipt, () => [], rootHead)
  expect(!cr.said.includes('回寫檢查沒跑') && cr.said.includes(NO_RECEIPT_NOTICE), `交件:沒收據、帶 --base → 回寫照跑(收據不交照印,放行與否由協調者的 manifest 定;實得 ${cr.said})`)
  expect(cr.said.includes(dispatchBaseNotice(ROOT, rootHead) ?? '\u0000') || dispatchBaseNotice(ROOT, rootHead) === null, '接線:交件帶 --base → 派工基底提醒(BL-668)照 dispatchBaseNotice 印')
  cr = await checkWith(noReceipt, () => [], 'no-such-ref-placement')
  expect(cr.code === 2 && cr.said.includes('解不出 commit'), `交件:--base 解不出 → exit 2(量不到,不是紅也不是過;實得 exit ${cr.code})`)
  cr = await checkWith({ ...goodCd, localChecks: buildReceipt({ base: rootHead, head: rootHead, dirty: false, files: 1, results: okRun, exitCode: 0 }) })
  expect(cr.code === 0, `交件:收據 head = 這個工作樹的 HEAD、0 紅 → 收(實得 exit ${cr.code}:${cr.said.split('\n').filter((l) => l.includes('✗')).join(' | ')})`)
  // 錨點走 cites 的 scripts/lib/anchored-ref.mjs(真實檔,不注入):句子在 → 收;改一個字 → 拒收並指名
  const anchoredDraft = (ref) => ({ ...goodCd, localChecks: buildReceipt({ base: rootHead, head: rootHead, dirty: false, files: 1, results: okRun, exitCode: 0 }), goalAlignment: [{ goal: alignAll[0].goal, verdict: '滿足', ref }, ...alignAll.slice(1)] })
  cr = await checkWith(anchoredDraft('AGENTS.md 「品質是前提,其下才求快求省」:本包照這句做'))
  expect(cr.code === 0, `交件:goalAlignment 錨點句子在(真實 anchored-ref.mjs)→ 收(實得 exit ${cr.code}:${cr.said.split('\n').filter((l) => l.includes('✗')).join(' | ')})`)
  cr = await checkWith(anchoredDraft('AGENTS.md 「品質是前提,其下才求快求省囗」:本包照這句做'))
  expect(cr.code === 1 && cr.said.includes('句子不在 AGENTS.md'), `交件:goalAlignment 錨點句子改一個字 → 拒收並指名(實得 exit ${cr.code})`)

  // 新登記的原話對對話紀錄(BL-314 (1)):合成的本機對話紀錄(Claude Code 格式)—— user 親口一則、跨 session 轉述一則、AI 回覆一則、
  // 子代理派工單一則(isSidechain);同一句原話改一個字 / 只在 AI 回覆裡 / 只在派工單裡 → 紅;轉述沒寫明 → 紅、寫明 → 收;
  // ref 沒寫 session、也沒給紀錄 → 量不到:沒寫 quotesUnverified → 紅,寫了 → 收並照印(兩面)
  const troot = mkdtempSync(join(tmpdir(), 'merge-point-transcripts-'))
  if (!troot || !existsSync(troot)) throw new Error('mktemp 失敗')
  mkdirSync(join(troot, 'proj'), { recursive: true })
  const said1 = '確保按照工作規範，在以確保產出品質如期完美完整的前提下盡可能地加速且不浪費token且最有效率\n\n此外，如果我的原話合理，確保所有任務的目標都有涵括我的原話'
  const relayText = '<cross-session-message from="tt">擁有者原話:我只需要測試一般沒有限制的環境</cross-session-message>'
  const tline = (o) => JSON.stringify(o)
  writeFileSync(join(troot, 'proj', 'abcdef12-0000-4000-8000-000000000000.jsonl'), [
    tline({ type: 'user', origin: { kind: 'human' }, timestamp: '2026-12-15T05:40:37Z', message: { role: 'user', content: [{ type: 'text', text: said1 }] } }),
    tline({ type: 'user', isMeta: true, origin: { kind: 'peer' }, timestamp: '2026-12-15T06:00:00Z', message: { role: 'user', content: relayText } }),
    tline({ type: 'assistant', timestamp: '2026-12-15T06:01:00Z', message: { role: 'assistant', content: [{ type: 'text', text: 'AI 的整理:原話進正本機械面' }] } }),
    tline({ type: 'user', isSidechain: true, timestamp: '2026-12-15T06:02:00Z', message: { role: 'user', content: '派工單:原話進正本的派工摘要' } }),
  ].join('\n') + '\n')
  const qd = (sources) => withAlign({ backlog: [{ id: engOpen.id, sourceAdd: sources.map((s) => ({ goal: false, ...s })), quoteCoverage: coverageWith(engOpen, sources) }] })
  const qref = (extra = '') => `selftest 協調者 session abcdef12${extra}`
  const quoteApply = async (sources, entry = {}) => {
    writeFileSync(join(mdir, 'q.json'), JSON.stringify(qd(sources)))
    writeFileSync(join(mdir, 'qm.json'), JSON.stringify({ version, sessions: [{ session: 'ffffffff', quotesUnverified: 'selftest:這一段只驗原話登記' }], drafts: [{ pkg: 'qt', path: 'q.json', localChecksWaiver: 'selftest:只驗原話這一關', noReport: 'selftest:只驗原話這一關', ...entry }] }))
    const said = []
    const code = await runApply({ repo: ROOT, manifestPath: join(mdir, 'qm.json'), dryRun: true, generate: false, verifiedAt: '0000000', recordCheck: RECORDED_STUB, transcriptRoots: [troot], out: (m) => said.push(m), err: (m) => said.push(m) })
    return { code, said: said.join('\n') }
  }
  let qr = await quoteApply([{ date: '2026-12-15', quote: '此外，如果我的原話合理，確保所有任務的目標都有涵括我的原話', ref: qref() }])
  expect(qr.code === 0 && qr.said.includes('原話對過對話紀錄') && qr.said.includes('abcdef12-0000'), `原話:逐字在 ref 指名 session 的 user 訊息裡 → 收並印出對到哪一份(實得 exit ${qr.code})`)
  qr = await quoteApply([{ date: '2026-12-15', quote: said1.replace(/\n/g, '⏎'), ref: qref() }])
  expect(qr.code === 0, `原話:換行寫成 ⏎ → 仍算逐字(實得 exit ${qr.code})`)
  qr = await quoteApply([{ date: '2026-12-15', quote: '此外，如果我的原話合理，確保所有任務的目標都有包含我的原話', ref: qref() }])
  expect(qr.code === 1 && qr.said.includes(`${engOpen.id} source[`) && qr.said.includes('沒有任何一則訊息逐字含這段字'), `原話:改一個字(涵括 → 包含)→ 紅,指名 ${engOpen.id}(實得 exit ${qr.code})`)
  qr = await quoteApply([{ date: '2026-12-15', quote: '原話進正本機械面', ref: qref() }])
  expect(qr.code === 1 && qr.said.includes('沒有任何一則訊息逐字含這段字'), `原話:只出現在 AI 的回覆 → 紅(實得 exit ${qr.code})`)
  qr = await quoteApply([{ date: '2026-12-15', quote: '原話進正本的派工摘要', ref: qref() }])
  expect(qr.code === 1 && qr.said.includes('沒有任何一則訊息逐字含這段字'), `原話:只出現在子代理派工單(isSidechain)→ 紅(實得 exit ${qr.code})`)
  qr = await quoteApply([{ date: '2026-12-15', quote: '我只需要測試一般沒有限制的環境', ref: qref() }])
  expect(qr.code === 1 && qr.said.includes('只出現在轉進來的訊息'), `原話:只在跨 session 轉述裡、ref 沒寫轉述 → 紅(實得 exit ${qr.code})`)
  qr = await quoteApply([{ date: '2026-12-15', quote: '我只需要測試一般沒有限制的環境', ref: qref(',tt session 轉述擁有者原話') }])
  expect(qr.code === 0 && qr.said.includes('原話對過轉述訊息'), `原話:只在跨 session 轉述裡、ref 寫明轉述 → 收(實得 exit ${qr.code})`)
  qr = await quoteApply([{ date: '2026-12-07', quote: '雲端 session 說的一句話', ref: 'DS 0.1.0-beta.161 雲端 session 對話' }])
  expect(qr.code === 1 && qr.said.includes('原話沒對過對話紀錄') && qr.said.includes('quotesUnverified'), `原話:ref 沒有本機找得到的 session、manifest 沒寫 quotesUnverified → 紅(沒對過不是對過;實得 exit ${qr.code})`)
  qr = await quoteApply([{ date: '2026-12-07', quote: '雲端 session 說的一句話', ref: 'DS 0.1.0-beta.161 雲端 session 對話' }], { quotesUnverified: '雲端 session,對話紀錄不在本機' })
  expect(qr.code === 0 && qr.said.includes('quotesUnverified:雲端 session'), `原話:量不到 + manifest 寫 quotesUnverified 理由 → 收並照印(實得 exit ${qr.code})`)
  qr = await quoteApply([{ date: '2026-12-15', quote: '此外，如果我的原話合理，確保所有任務的目標都有包含我的原話', ref: qref() }], { quotesUnverified: '想豁免改過字的原話' })
  expect(qr.code === 1 && qr.said.includes('沒有任何一則訊息逐字含這段字'), `原話:quotesUnverified 只豁免量不到,改過字的照紅(實得 exit ${qr.code})`)
  qr = await quoteApply([{ date: '2026-12-15', quote: '此外，如果我的原話合理，確保所有任務的目標都有涵括我的原話', ref: qref() }], { quotesUnverified: '略' })
  expect(qr.code === 2 && qr.said.includes('quotesUnverified 要寫理由'), 'quotesUnverified 沒寫理由 → 用法錯(exit 2)')

  // AI 忙時 user 送來的訊息(紀錄記成 attachment / queued_command,不是 role=user;0.1.0-beta.167 規格核對 M1):判定走 approval-evidence.mjs 的
  // userVoiceText(同一支),原話對過 / 未登記 / 未判目標三處都吃 humanPromptsOfTranscript。對照組:一般訊息(上面第一格)照收;同形狀但 commandMode 是
  // 背景通知 → 不算;origin peer 排進來的 → 只算轉述
  const queuedSaid = 'AI 忙的時候中途送來的一句話,要算 user 親口說的'
  const queuedLine = (attachment, at) => tline({ type: 'attachment', isSidechain: false, timestamp: at, attachment: { type: 'queued_command', ...attachment } })
  const queuedFixture = [
    queuedLine({ commandMode: 'prompt', origin: { kind: 'human' }, prompt: [{ type: 'text', text: queuedSaid }] }, '2026-12-15T13:37:56Z'),
    queuedLine({ commandMode: 'task-notification', origin: { kind: 'task-notification' }, prompt: '<task-notification>背景通知裡的一段很長的字,不是 user 說的</task-notification>' }, '2026-12-15T13:38:00Z'),
    queuedLine({ commandMode: 'prompt', origin: { kind: 'peer' }, isMeta: true, prompt: '別的 session 排隊轉進來的一段很長的話' }, '2026-12-15T13:39:00Z'),
  ]
  // 圖片 + 文字的 user 訊息(0.1.0-beta.167 第二輪核對):只取文字 → 照收;含 tool_result 的 → 整則不收(工具結果不是 user 打的字)
  const imageSaid = '這是下游的圖,按照 layout space 的設計原則重新排'
  const toolSaid = '工具結果旁邊夾的一段很長的字,不是 user 打的'
  const mixedKinds = humanPromptsOfTranscript([
    tline({ type: 'user', isSidechain: false, timestamp: '2026-12-15T14:00:00Z', message: { role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'iVBORw0KGgo=' } }, { type: 'text', text: imageSaid }] } }),
    tline({ type: 'user', isSidechain: false, timestamp: '2026-12-15T14:01:00Z', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'toolu_x', content: '結果' }, { type: 'text', text: toolSaid }] } }),
  ].join('\n'))
  expect(mixedKinds.length === 1 && mixedKinds[0].kind === 'user' && mixedKinds[0].text === imageSaid,
    `圖片 + 文字的訊息 → 收文字;含 tool_result 的 → 不收(實得 ${JSON.stringify(mixedKinds)})`)
  const queuedKinds = humanPromptsOfTranscript(queuedFixture.join('\n'))
  expect(queuedKinds.length === 2 && queuedKinds[0].kind === 'user' && queuedKinds[0].text === queuedSaid && queuedKinds[1].kind === 'relayed' && queuedKinds[1].text.includes('排隊轉進來'),
    `中途送來的訊息:human → user、peer → 轉述、背景通知 → 不收(實得 ${JSON.stringify(queuedKinds)})`)
  writeFileSync(join(troot, 'proj', 'abcdef12-0000-4000-8000-000000000000.jsonl'), readFileSync(join(troot, 'proj', 'abcdef12-0000-4000-8000-000000000000.jsonl'), 'utf8') + queuedFixture.join('\n') + '\n')
  qr = await quoteApply([{ date: '2026-12-15', quote: queuedSaid, ref: qref() }])
  expect(qr.code === 0 && qr.said.includes('原話對過對話紀錄'), `原話:AI 忙時中途送來的那一則(queued_command)→ 對過(實得 exit ${qr.code})`)
  qr = await quoteApply([{ date: '2026-12-15', quote: '背景通知裡的一段很長的字', ref: qref() }])
  expect(qr.code === 1 && qr.said.includes('沒有任何一則訊息逐字含這段字'), `原話:只在排隊的背景通知裡 → 紅(實得 exit ${qr.code})`)
  qr = await quoteApply([{ date: '2026-12-15', quote: '別的 session 排隊轉進來的一段很長的話', ref: qref() }])
  expect(qr.code === 1 && qr.said.includes('只出現在轉進來的訊息'), `原話:只在 peer 排隊轉進來的訊息、ref 沒寫轉述 → 紅(實得 exit ${qr.code})`)

  // 第二份合成紀錄(session fedcba98):純確認、短句、user 沒登記的一則、轉述、子代理派工單、AI 回覆
  const said2 = '本機為何很慢？為什麼要跑五小時才發現寫不進去？'
  writeFileSync(join(troot, 'proj', 'fedcba98-0000-4000-8000-000000000000.jsonl'), [
    tline({ type: 'user', origin: { kind: 'human' }, timestamp: '2026-12-15T07:00:00Z', message: { role: 'user', content: '好的好的，謝謝你，謝謝！' } }),
    tline({ type: 'user', origin: { kind: 'human' }, timestamp: '2026-12-15T07:01:00Z', message: { role: 'user', content: '繼續' } }),
    tline({ type: 'user', origin: { kind: 'human' }, timestamp: '2026-12-15T07:02:00Z', message: { role: 'user', content: [{ type: 'text', text: said2 }] } }),
    tline({ type: 'user', isMeta: true, origin: { kind: 'peer' }, timestamp: '2026-12-15T07:03:00Z', message: { role: 'user', content: '<cross-session-message from="tt">另一個 session 轉來的一段很長的話,不是 user 在這裡說的</cross-session-message>' } }),
    tline({ type: 'user', isSidechain: true, timestamp: '2026-12-15T07:04:00Z', message: { role: 'user', content: '派工單:子代理收到的一段很長的派工內容' } }),
    tline({ type: 'assistant', timestamp: '2026-12-15T07:05:00Z', message: { role: 'assistant', content: [{ type: 'text', text: 'AI 的一段很長的回覆,不是 user 說的' }] } }),
    tline({ type: 'user', isCompactSummary: true, isVisibleInTranscriptOnly: true, timestamp: '2026-12-15T07:06:00Z', message: { role: 'user', content: 'This session is being continued from a previous conversation that ran out of context.\n壓縮摘要裡重述的一段很長的話' } }),
    tline({ type: 'user', timestamp: '2026-12-15T07:07:00Z', message: { role: 'user', content: '<side-sessions-event>None of the sessions you started is working now; their notes are above.</side-sessions-event>' } }),
    // 2026-12-18(排程提示含「發版」被記成發版同意;M37:role=user ≠ user 打的字):來源欄位寫明不是 user 打的 —— 故意不帶 isMeta / origin,
    // 只留 Claude Code 寫的來源欄位(approval-evidence.mjs promptRecordOrigin 判);拿掉來源判定,這三則會被當成 user 說的、列進未登記
    tline({ type: 'user', promptSource: 'system', turnOrigin: 'scheduled', wakeupSource: 'schedule_wakeup', timestamp: '2026-12-15T07:08:00Z', message: { role: 'user', content: '排程巡檢提示裡的一段很長的字:需要擁有者決定的事(發版、視覺基準圖)只記進清單' } }),
    tline({ type: 'user', promptSource: 'sdk', turnOrigin: 'host_synthetic', timestamp: '2026-12-15T07:09:00Z', message: { role: 'user', content: '宿主合成的一段很長的提醒文字,不是 user 打的' } }),
    tline({ type: 'user', turnOrigin: 'task_notification', timestamp: '2026-12-15T07:10:00Z', message: { role: 'user', content: '背景工作做完的一段很長的通知文字,沒有框也沒有 origin' } }),
    // API 請求的重放副本(type = api-request-blob,真實形狀只有 hash / message / sessionId / type,message.role 也是 user):夾帶更早的訊息與壓縮摘要
    tline({ type: 'api-request-blob', hash: 'selftest-blob', message: { role: 'user', content: [{ type: 'text', text: 'API 請求重放副本裡的一段很長的字,不是 user 打的那一則' }] } }),
  ].join('\n') + '\n')
  const fref = 'selftest 協調者 session fedcba98'
  // 同一批的原話核對:只在排程 / 宿主合成 / 背景通知那幾則裡 → 不算 user 說過(紅)
  for (const fake of ['排程巡檢提示裡的一段很長的字', '宿主合成的一段很長的提醒文字', '背景工作做完的一段很長的通知文字', 'API 請求重放副本裡的一段很長的字']) {
    qr = await quoteApply([{ date: '2026-12-15', quote: fake, ref: fref }])
    expect(qr.code === 1 && qr.said.includes('沒有任何一則訊息逐字含這段字'), `原話:只在來源欄位寫明不是 user 打的那一則(「${fake}」)→ 紅(實得 exit ${qr.code})`)
  }
  // 順手(規格核對 2026-12-15):原話不到 QUOTE_MIN_CHARS 字,要整則訊息相等才算對到(兩面)
  qr = await quoteApply([{ date: '2026-12-15', quote: '繼續', ref: fref }])
  expect(qr.code === 0 && qr.said.includes('原話對過對話紀錄'), `原話:短句(不到 ${QUOTE_MIN_CHARS} 字)與一則訊息整則相等 → 收(實得 exit ${qr.code})`)
  qr = await quoteApply([{ date: '2026-12-15', quote: '為何很慢', ref: fref }])
  expect(qr.code === 1 && qr.said.includes('要整則訊息相等'), `原話:短句只是某則長訊息的子字串 → 紅(實得 exit ${qr.code})`)
  // user 說過的話沒進任何一項(BL-314 第 3 列;規格核對 2026-12-15 M1):manifest.sessions 指名的紀錄,逐則比對;沒登記也沒標非任務 → 紅並列全句
  const sessionApply = async (draft, sessions) => {
    writeFileSync(join(mdir, 's.json'), JSON.stringify(withAlign(draft)))
    writeFileSync(join(mdir, 'sm.json'), JSON.stringify({ version, ...(sessions ? { sessions } : {}), drafts: [{ pkg: 'st', path: 's.json', localChecksWaiver: 'selftest:只驗 user 訊息有沒有判過', noReport: 'selftest:只驗 user 訊息有沒有判過' }] }))
    const said = []
    const code = await runApply({ repo: ROOT, manifestPath: join(mdir, 'sm.json'), dryRun: true, generate: false, verifiedAt: '0000000', recordCheck: RECORDED_STUB, transcriptRoots: [troot], out: (m) => said.push(m), err: (m) => said.push(m) })
    return { code, said: said.join('\n') }
  }
  let sr = await sessionApply({}, ['fedcba98'])
  expect(sr.code === 1 && sr.said.includes(`「${said2}」`) && sr.said.includes('沒登記也沒標非任務 1 則'), `未登記:user 說的一則沒進任何一項 → 紅並列全句(實得 exit ${sr.code})`)
  expect(!/好的好的|「繼續」|另一個 session 轉來|派工單:子代理|AI 的一段很長|壓縮摘要|side-sessions-event|排程巡檢提示|宿主合成|背景工作做完|API 請求重放副本/.test(sr.said.split('\n').filter((l) => l.includes('沒登記進任何一項')).join('\n')), '未登記:純確認、短句、轉述、子代理派工單、AI 回覆、壓縮摘要、side-sessions-event 通知、排程 / 宿主合成 / 背景通知(來源欄位)、API 請求重放副本不列')
  sr = await sessionApply({ nonTaskPrompts: [{ session: 'fedcba98', quote: '為何很慢', reason: '問本機效能,不是任務', goal: false }] }, ['fedcba98'])
  expect(sr.code === 1 && sr.said.includes(`「${said2}」`), `未登記:非任務標記只寫短句(不到 ${QUOTE_MIN_CHARS} 字、不是整則)→ 仍紅(實得 exit ${sr.code})`)
  // 標記句型像追問(「為什麼」)、理由沒指名任何一項:一併在某一項 evidence 指名這一則確認(README「user 追問才查出」,0.1.0-beta.169 起舊標記也擋);新標記排在正本既有標記之後
  const markConfirm = (note) => ({ id: engOpen.id, evidenceAdd: [`found-by/not-user-followup:nonTaskPrompts[${(inputs.itemsDoc.nonTaskPrompts ?? []).length}] selftest 夾具:${note}`] })
  sr = await sessionApply({ nonTaskPrompts: [{ session: 'fedcba98', quote: '為什麼要跑五小時才發現寫不進去', reason: '問本機效能,不是任務', goal: false }], backlog: [markConfirm('問本機效能')] }, ['fedcba98'])
  expect(sr.code === 0 && sr.said.includes('沒登記也沒標非任務 0 則'), `未登記:草稿 nonTaskPrompts 標非任務(逐字、至少 ${QUOTE_MIN_CHARS} 字)→ 收(實得 exit ${sr.code})`)
  // 這一句句型像追問(「為什麼」):一併交 AI 確認(README「user 追問才查出」,0.1.0-beta.169 起舊原話也擋)
  sr = await sessionApply({ backlog: [{ id: engOpen.id, sourceAdd: [{ date: '2026-12-15', quote: '為什麼要跑五小時才發現寫不進去？', ref: fref, goal: false }], quoteCoverage: coverageWith(engOpen, [{ date: '2026-12-15', quote: '為什麼要跑五小時才發現寫不進去？', ref: fref }]), evidenceAdd: ['found-by/not-user-followup:selftest 夾具,只驗登記這一關'] }] }, ['fedcba98'])
  expect(sr.code === 0 && sr.said.includes('原話對過對話紀錄') && sr.said.includes('沒登記也沒標非任務 0 則'), `未登記:同一次合回登記進某一項的 source → 收(實得 exit ${sr.code})`)
  writeFileSync(join(troot, 'proj', '0a1b2c3d-0000-4000-8000-000000000000.jsonl'), queuedFixture.join('\n') + '\n')
  sr = await sessionApply({}, ['0a1b2c3d'])
  expect(sr.code === 1 && sr.said.includes(`「${queuedSaid}」`) && sr.said.includes('沒登記也沒標非任務 1 則'), `未登記:AI 忙時中途送來的那一則也逐則比(實得 exit ${sr.code})`)
  sr = await sessionApply({ nonTaskPrompts: [{ session: '0a1b2c3d', quote: queuedSaid, reason: 'selftest:中途送來的那則標非任務', goal: false }] }, ['0a1b2c3d'])
  expect(sr.code === 0 && sr.said.includes('沒登記也沒標非任務 0 則'), `未登記:中途送來的那則標了非任務 → 收(實得 exit ${sr.code})`)
  // 登記寫了時間 → 只蓋那一則(BL-774;coveringRegistrations):登記過的短句不蓋後面剛好帶同幾個字的長訊息
  {
    const asked = '到底還要多久?一直說快好了又沒好,root cause?是不是又漏了哪一步沒有做'
    const users = [['2026-12-19T17:05:12.912Z', 'root cause?'], ['2026-12-20T02:15:41.000Z', asked]].map(([at, text]) => ({ kind: 'user', at, text }))
    const doc = (...rows) => ({ items: [{ id: 'X', source: rows.map(([quote, ref]) => ({ quote, ref, goal: false })) }] })
    const left = (d) => unjudgedPrompts(users, d).map((u) => u.at.slice(0, 10)).join('|')
    expect(left(doc(['root cause?', 'session 9ad80e37 2026-12-19T17:05:12.912Z'])) === '2026-12-20', `未登記:登記寫了時間 → 只蓋那一則,後面帶同幾個字的長訊息照列(實得 ${left(doc(['root cause?', 'session 9ad80e37 2026-12-19T17:05:12.912Z']))})`)
    expect(left(doc(['root cause?', 'session 9ad80e37'])) === '2026-12-20', '未登記:登記沒寫時間、不到訊息一半 → 長訊息照列')
    expect(left(doc(['root cause?', 'session 9ad80e37'], ['一直說快好了又沒好', 'session 9ad80e37'], ['是不是又漏了哪一步沒有做', 'session 9ad80e37'])) === '', '對照組:沒寫時間、分幾句登記合起來超過一半 → 收')
    expect(left(doc(['root cause?', 'session 9ad80e37 2026-12-19T17:05:12.912Z'], ['root cause?是不是又漏了', 'session 9ad80e37 2026-12-20T02:15:41Z'])) === '', '對照組:時間寫到秒、指到長訊息那一則 → 收(不必整則抄)')
    expect(left({ items: [], nonTaskPrompts: [{ quote: 'root cause?', at: '2026-12-19T17:05:12.912Z', goal: false }] }) === '2026-12-20', '未登記:非任務標記的 at 同一條規則')
    const undecided = { items: [{ id: 'X', source: [{ quote: 'root cause?', ref: '2026-12-19T17:05:12.912Z' }] }] }
    expect(goalUnjudgedPrompts(users, undecided).map((u) => u.at.slice(0, 10)).join('|') === '2026-12-19', '沒判長期目標的清單用同一套對應:長訊息沒登記,只在未登記清單列一次')
  }
  sr = await sessionApply({}, ['0badc0de'])
  expect(sr.code === 1 && sr.said.includes('本機找不到這個 session'), `未登記:manifest 指名的 session 紀錄不在本機、沒寫理由 → 紅(實得 exit ${sr.code})`)
  sr = await sessionApply({}, [{ session: '0badc0de', quotesUnverified: '雲端 session,紀錄不在本機' }])
  expect(sr.code === 0 && sr.said.includes('quotesUnverified:雲端 session'), `未登記:紀錄不在本機 + quotesUnverified 理由 → 收並照印(實得 exit ${sr.code})`)
  // 使用者對別台說的話(BL-839):兩台以上、紀錄不在這台的要附清點檔(逐種壞法在 scripts/lib/session-asks.mjs --selftest)
  {
    const away = (extra) => ({ session: '0badc0de', quotesUnverified: '紀錄在另一台', ...extra })
    const other = { session: '0badc0df', asks: 'asks-b.json' }
    writeFileSync(join(mdir, 'asks-b.json'), JSON.stringify({ version: 1, session: '0badc0df', generatedAt: '2026-01-01T08:00:00Z', asks: [] }))
    const asksFile = (backlog) => writeFileSync(join(mdir, 'asks-a.json'), JSON.stringify({ version: 1, session: '0badc0de', generatedAt: '2026-01-01T08:00:00Z', asks: [{ sentAt: '2026-01-01T00:00:00Z', at: '2026-01-01T00:00:01Z', quote: '合成的一句話,不是真的有人說過', ...(backlog ? { backlog: [backlog] } : {}) }] }))
    sr = await sessionApply({}, [away(), other])
    expect(sr.code === 1 && sr.said.includes('要附它自己的清點檔'), `清點檔:兩台、一台沒附 → 紅(實得 exit ${sr.code})`)
    asksFile(null)
    sr = await sessionApply({}, [away({ asks: 'asks-a.json' }), other])
    expect(sr.code === 1 && sr.said.includes('第 1 則') && !sr.said.includes('合成的一句話'), `清點檔:一則沒對到待辦 → 紅,而且不印原話(實得 exit ${sr.code})`)
    asksFile(engOpen.id)
    sr = await sessionApply({}, [away({ asks: 'asks-a.json' }), other])
    expect(sr.code === 0 && sr.said.includes(`對到待辦 1 則(${engOpen.id};還沒收尾:${engOpen.id})`), `清點檔:都對到了 → 收(實得 exit ${sr.code})`)
  }
  sr = await sessionApply({}, undefined)
  expect(sr.code === 2 && sr.said.includes('manifest.sessions'), `未登記:manifest 沒寫 sessions → 用法錯(沒比對不是都登記了;實得 exit ${sr.code})`)
  const marked = run({ nonTaskPrompts: [{ session: 'fedcba98', quote: said2, reason: '問本機效能,不是任務', goal: false }], backlog: [markConfirm('問本機效能')] })
  const markedAgain = applyDrafts({ ...base, itemsDoc: marked.doc, drafts: [{ pkg: 'syn', raw: { nonTaskPrompts: [{ session: 'fedcba98', quote: said2, reason: '問本機效能,不是任務', goal: false }] } }] })
  expect(marked.doc.nonTaskPrompts?.filter((x) => x.quote === said2).length === 1 && markedAgain.doc.nonTaskPrompts.filter((x) => x.quote === said2).length === 1 && !marked.problems.length, `非任務標記寫進正本 nonTaskPrompts、過 schema、重跑不重加(問題:${marked.problems.join(' | ')})`)

  // 覆蓋表理由逐字引原話(BL-314 規格核對 2026-12-15 M2):草稿動到的列(整張取代時內容有變或新加的),reason(split 每一段)要有一段「…」逐字在對應的 source[n];沒動到的舊列不追溯
  const covItem = items.find((it) => ['user-directed', 'user-decision'].includes(it.kind) && OPEN.has(it.status) && it.quoteCoverage?.some((r) => r.state === 'split') && it.quoteCoverage.some((r) => r.state !== 'split'))
  if (!covItem) expect(false, '覆蓋表理由:正本裡找不到有 split 列的未結 user 類項(儀器失效:沒有樣本)')
  else {
    const fragOf = (text) => /[^「」\s⏎]{2,}/.exec(text)[0]
    // 換掉的理由保留接手(BL-720 (2):未落地的列要指名接手,0.1.0-beta.169 起舊原話也擋)—— 這一組只驗「理由引原話」
    const taker = `;接手 pkg/b${version.split('.').pop()}-selftest`
    const rowAt = covItem.quoteCoverage.findIndex((r) => r.state !== 'split')
    const splitAt = covItem.quoteCoverage.findIndex((r) => r.state === 'split')
    const withRow = (index, row) => run({ backlog: [{ id: covItem.id, quoteCoverage: covItem.quoteCoverage.map((r, i) => (i === index ? row : r)) }] })
    const reasonProblems = (res) => res.problems.filter((p) => p.includes(`${covItem.id}: quoteCoverage 第`))
    const plain = covItem.quoteCoverage[rowAt]
    expect(!reasonProblems(run({ backlog: [{ id: covItem.id, quoteCoverage: covItem.quoteCoverage }] })).length, `覆蓋表理由:${covItem.id} 整張原樣交回(沒動到的舊列不追溯)→ 綠`)
    expect(reasonProblems(withRow(rowAt, { ...plain, reason: '已照規格做到,見落地處' })).some((p) => p.includes(`第 ${rowAt + 1} 列`)), `覆蓋表理由:${covItem.id} 動到第 ${rowAt + 1} 列、理由沒引原話 → 紅並指名那一列`)
    expect(!reasonProblems(withRow(rowAt, { ...plain, reason: `照「${fragOf(plain.sentence)}」做到${taker}` })).length, `覆蓋表理由:${covItem.id} 動到第 ${rowAt + 1} 列、理由引一段逐字原話 → 綠`)
    expect(reasonProblems(withRow(rowAt, { ...plain, reason: `照「${fragOf(plain.sentence)}嗎」做到` })).length > 0, `覆蓋表理由:${covItem.id} 理由引的「」多一個字 → 紅`)
    const sp = covItem.quoteCoverage[splitAt]
    const quotedParts = sp.parts.map((part) => ({ ...part, reason: `「${fragOf(part.text)}」這一段的去處見狀態${taker}` }))
    expect(!reasonProblems(withRow(splitAt, { ...sp, parts: quotedParts })).length, `覆蓋表理由:${covItem.id} 動到 split 第 ${splitAt + 1} 列、每一段理由都引原話 → 綠`)
    expect(reasonProblems(withRow(splitAt, { ...sp, parts: quotedParts.map((part, i) => (i === 1 ? { ...part, reason: '這一段另案處理' } : part)) })).some((p) => p.includes(`第 ${splitAt + 1} 列第 2 段`)), `覆蓋表理由:${covItem.id} split 第 2 段理由沒引原話 → 紅並指名那一段`)
  }

  // (f) 搬動已落地的錨點(BL-547):臨時 git repo 重現 0.1.0-beta.166 BL-496 那一型 —— 落地列指 docs/rule.md:2,把那段字搬到 docs/moved.md
  // 改到的檔不靠收據也量得到(changedRange;收據由 PR CI 取代,2026-12-15):臨時 git repo,base → head 改了一支會發布的檔與一支不會的
  {
    const cdir = mkdtempSync(join(tmpdir(), 'merge-point-range-'))
    if (!cdir || !existsSync(cdir)) throw new Error('mktemp 失敗')
    const cg = (...a) => { const r = git(cdir, ['-c', 'user.name=selftest', '-c', 'user.email=selftest@example.invalid', '-c', 'commit.gpgsign=false', ...a]); if (!r.ok) throw new Error(`git ${a.join(' ')}:${r.err}`); return r.out.trim() }
    const cw = (files) => { for (const [path, text] of Object.entries(files)) { mkdirSync(dirname(join(cdir, path)), { recursive: true }); writeFileSync(join(cdir, path), text) } }
    cg('init', '-q', '-b', 'main')
    cw({ [`${PUBLISHED_PACKAGE_DIR}/package.json`]: JSON.stringify({ files: ['ds-canonical'] }), 'scripts/y.mjs': '1\n' }); cg('add', '-A'); cg('commit', '-q', '-m', 'base')
    const rBase = cg('rev-parse', 'HEAD')
    // 會發布的檔用中文檔名:git 預設會加引號跳脫,沒帶 -z 就對不上會發布的路徑、漏要求寫 consumerImpact
    cw({ [`${PUBLISHED_PACKAGE_DIR}/ds-canonical/規則.md`]: '新規則\n', 'scripts/y.mjs': '2\n' }); cg('add', '-A'); cg('commit', '-q', '-m', 'pkg')
    const rHead = cg('rev-parse', 'HEAD')
    const shipped = `${PUBLISHED_PACKAGE_DIR}/ds-canonical/規則.md`
    const ch = changedPathsOfDraft(cdir, { changedRange: { base: rBase, head: rHead } })
    expect(ch.paths?.join('|') === `${shipped}|scripts/y.mjs`, `changedRange:沒有收據也量得到改到的檔(實得 ${ch.error ?? ch.paths?.join('|')})`)
    expect(consumerImpactProblems([], ch.paths ?? [], ['ds-canonical']).some((p) => p.includes(`沒寫 ${shipped}`)), 'changedRange:改到會發布的檔、沒寫 consumerImpact → 紅並指名那支檔')
    expect(consumerImpactProblems([{ file: shipped, github: '使用端行為不變', noGithub: '使用端行為不變', npmOnly: '使用端行為不變', verify: 'npm pack --dry-run 列得到' }], ch.paths ?? [], ['ds-canonical']).length === 0, 'changedRange:那支檔寫了三種環境與驗法 → 綠')
    expect(/不是這個工作樹的 HEAD/.test(changedPathsOfDraft(cdir, { changedRange: { base: rBase, head: rBase } }).error ?? ''), '交件:changedRange.head 不是工作樹的 HEAD → 量不到(紅)')
    expect(/不是 head .* 的祖先/.test(changedPathsOfDraft(cdir, { changedRange: { base: rHead, head: rBase } }, { apply: true }).error ?? ''), '合回:base 不是 head 的祖先 → 紅')
    for (const range of [{ base: rBase, head: 'f'.repeat(40) }, { base: 'f'.repeat(40), head: rHead }]) {
      const said = changedPathsOfDraft(cdir, { changedRange: range }, { apply: true }).error ?? ''
      expect(said.includes('這份工作樹讀不到') && !/還沒合進來|的祖先/.test(said), `合回:沒有那個 commit → 說讀不到,不說成還沒合進來或不是祖先(實得 ${said || '綠'})`)
    }
    expect(/量不到/.test(changedPathsOfDraft(cdir, {}).error ?? '') && /40 碼/.test(changedPathsOfDraft(cdir, { changedRange: { base: 'abc', head: rHead } }).error ?? ''), '沒寫範圍 / 範圍不是 40 碼 → 量不到(紅),不是沒碰到')
    expect(changedPathsOfDraft(cdir, { localChecks: { base: rBase, head: rHead } }).paths?.length === 2, '沒寫 changedRange → 照舊用 localChecks 的 base / head')
    // 帳本條目的 paths(0.1.0-beta.168 包 gapfmt;placeholder 草稿資料夾沒加結尾斜線,交件沒抓到、合回推上去 CI release-notes-coverage 才紅):
    // 走交件 / 合回同一支 draftAlignmentProblems,只看 paths 那幾條
    const folder = `${PUBLISHED_PACKAGE_DIR}/ds-canonical`
    const pathsOf = async (paths, { apply = false } = {}) => (await draftAlignmentProblems({ repo: cdir, pkg: 'syn', raw: { changedRange: { base: rBase, head: rHead }, dsChanges: [{ section: 'noVisibleChange', entry: { paths, reason: 'selftest 只改規則文字。' } }] }, coverage: coverageNow, itemsDoc: inputs.itemsDoc, apply })).problems.filter((p) => p.includes(' paths「'))
    const noSlash = await pathsOf([folder])
    expect(noSlash.length === 1 && noSlash[0].includes('資料夾要以 / 結尾') && noSlash[0].includes(`「${folder}/」`), `帳本 paths:資料夾「${folder}」沒加結尾斜線 → 紅「資料夾要以 / 結尾」(實得 ${noSlash.join(' | ') || '綠,漏掉'})`)
    const slashed = await pathsOf([`${folder}/`])
    expect(!slashed.length, `帳本 paths:補上斜線「${folder}/」→ 綠(實得 ${slashed.join(' | ')})`)
    const unchanged = await pathsOf([`${PUBLISHED_PACKAGE_DIR}/package.json`])
    expect(unchanged.length === 1 && unchanged[0].includes('路徑寫錯'), `帳本 paths:指到這一包沒改的檔 → 紅「路徑寫錯」(實得 ${unchanged.join(' | ') || '綠'})`)
    const carried = draftLedgerPathProblems([{ section: 'updated', entry: { id: 'selftest/x', paths: ['scripts/old.mjs', 'scripts/new.mjs'] } }], [], { section: { updated: [{ id: 'selftest/x', paths: ['scripts/old.mjs'] }] } }).problems
    expect(carried.length === 1 && carried[0].includes('scripts/new.mjs') && !carried.some((p) => p.includes('scripts/old.mjs')), `帳本 paths:同 id 整條取代(協調者草稿 range 是空的)照抄帳本原有的 path 不判、新加的照判(實得 ${carried.join(' | ')})`)
    // 合回:HEAD 多了別包合進來的檔 —— 只比這一包自己的 base..head(別包的檔涵蓋不到、自己的照綠)
    cw({ 'scripts/z.mjs': '別包\n' }); cg('add', '-A'); cg('commit', '-q', '-m', 'other package')
    const otherPkg = await pathsOf(['scripts/z.mjs'], { apply: true })
    const ownAfter = await pathsOf([`${folder}/`], { apply: true })
    expect(otherPkg.length === 1 && !ownAfter.length, `帳本 paths(合回):別包合進來的檔不算這一包的 → 紅;自己 range 的照綠(實得 ${otherPkg.join(' | ') || '綠'} / ${ownAfter.join(' | ') || '綠'})`)
  }
  // 帳本 paths 補登(mp37fix 那一型:檔在上一個發布 tag 之後、這一包 base 之前被別包改過,這一包替它登記)→ 不紅、記一行(CI 同一個基準照過);
  // tag 之後誰都沒改的檔、沒斜線的資料夾 → 照紅。臨時 repo:release(打 tag)→ 別包改 early → 這一包改 mine
  {
    const tdir = mkdtempSync(join(tmpdir(), 'merge-point-tag-'))
    if (!tdir || !existsSync(tdir)) throw new Error('mktemp 失敗')
    const tg = (...a) => { const r = git(tdir, ['-c', 'user.name=selftest', '-c', 'user.email=selftest@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'tag.gpgsign=false', ...a]); if (!r.ok) throw new Error(`git ${a.join(' ')}:${r.err}`); return r.out.trim() }
    const tw = (files) => { for (const [path, text] of Object.entries(files)) { mkdirSync(dirname(join(tdir, path)), { recursive: true }); writeFileSync(join(tdir, path), text) } }
    tg('init', '-q', '-b', 'main')
    tw({ [`${PUBLISHED_PACKAGE_DIR}/package.json`]: JSON.stringify({ files: ['ds-canonical'] }), 'scripts/early/a.mjs': '1\n', 'scripts/never.mjs': '1\n', 'scripts/mine.mjs': '1\n' }); tg('add', '-A'); tg('commit', '-q', '-m', 'release'); tg('tag', 'v0.0.1')
    tw({ 'scripts/early/a.mjs': '2\n' }); tg('add', '-A'); tg('commit', '-q', '-m', 'other package')
    const tBase = tg('rev-parse', 'HEAD')
    tw({ 'scripts/mine.mjs': '2\n' }); tg('add', '-A'); tg('commit', '-q', '-m', 'pkg')
    const tHead = tg('rev-parse', 'HEAD')
    const backfill = (paths) => draftAlignmentProblems({ repo: tdir, pkg: 'syn', raw: { changedRange: { base: tBase, head: tHead }, dsChanges: [{ section: 'noVisibleChange', entry: { paths, reason: 'selftest 補登別包漏登記的檔。' } }] }, coverage: coverageNow, itemsDoc: inputs.itemsDoc })
    const only = (res) => res.problems.filter((p) => p.includes(' paths「'))
    const early = await backfill(['scripts/early/a.mjs'])
    expect(!only(early).length && early.logs.some((l) => l.includes('scripts/early/a.mjs') && l.includes('v0.0.1')), `帳本 paths:補登 tag 之後別包改過的檔(不在這一包 base..head)→ 不紅、記一行(實得 ${only(early).join(' | ') || '綠'};${early.logs.filter((l) => l.includes(' paths「')).join(' | ') || '沒記'})`)
    const never = only(await backfill(['scripts/never.mjs']))
    expect(never.length === 1 && never[0].includes('v0.0.1') && never[0].includes('路徑寫錯'), `帳本 paths:tag 之後誰都沒改的檔 → 照紅(實得 ${never.join(' | ') || '綠'})`)
    const earlyDir = only(await backfill(['scripts/early']))
    expect(earlyDir.length === 1 && earlyDir[0].includes('資料夾要以 / 結尾'), `帳本 paths:有 tag 也一樣,資料夾沒斜線 → 紅(實得 ${earlyDir.join(' | ') || '綠'})`)
  }
  // 帳本 paths 的改動清單跟 CI release-notes-coverage 同一套(0.1.0-beta.168 包 gapfmt 規格核對 r1 必修 1):改名拆成刪 + 增,新舊路徑都算改過;
  // 非 ASCII 檔名原樣比。臨時 repo:release(打 tag)→ 這一包 git mv old → new、加一個中文檔名;再拿 CI 的 changedSince 在同一個 repo 比清單逐字相同。
  // core.quotePath / diff.renames 釘成 git 預設值,免得主機設定讓「拿掉 --no-renames / -z」的那一面也剛好綠
  {
    const rdir = mkdtempSync(join(tmpdir(), 'merge-point-rename-'))
    if (!rdir || !existsSync(rdir)) throw new Error('mktemp 失敗')
    const rg = (...a) => { const r = git(rdir, ['-c', 'user.name=selftest', '-c', 'user.email=selftest@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'tag.gpgsign=false', ...a]); if (!r.ok) throw new Error(`git ${a.join(' ')}:${r.err}`); return r.out.trim() }
    const rw = (files) => { for (const [path, text] of Object.entries(files)) { mkdirSync(dirname(join(rdir, path)), { recursive: true }); writeFileSync(join(rdir, path), text) } }
    rg('init', '-q', '-b', 'main'); rg('config', 'core.quotePath', 'true'); rg('config', 'diff.renames', 'true')
    rw({ [`${PUBLISHED_PACKAGE_DIR}/package.json`]: JSON.stringify({ files: ['ds-canonical'] }), 'scripts/old.mjs': 'export const kept = 1\n'.repeat(5) }); rg('add', '-A'); rg('commit', '-q', '-m', 'release'); rg('tag', 'v0.0.1')
    const rBase = rg('rev-parse', 'HEAD')
    rg('mv', 'scripts/old.mjs', 'scripts/new.mjs'); rw({ 'docs/說明.md': '中文檔名\n' }); rg('add', '-A'); rg('commit', '-q', '-m', 'pkg')
    const rHead = rg('rev-parse', 'HEAD')
    const ledger = (paths) => draftAlignmentProblems({ repo: rdir, pkg: 'syn', raw: { changedRange: { base: rBase, head: rHead }, dsChanges: [{ section: 'noVisibleChange', entry: { paths, reason: 'selftest 改名與中文檔名。' } }] }, coverage: coverageNow, itemsDoc: inputs.itemsDoc })
    const only = (res) => res.problems.filter((p) => p.includes(' paths「'))
    const renamed = only(await ledger(['scripts/old.mjs', 'scripts/new.mjs']))
    expect(!renamed.length, `帳本 paths:改名後登記舊路徑(與新路徑)→ 綠(CI 用 --no-renames,舊路徑算刪除;實得 ${renamed.join(' | ') || '綠'})`)
    const cjk = only(await ledger(['docs/說明.md', 'docs/']))
    expect(!cjk.length, `帳本 paths:非 ASCII 檔名與它的資料夾 → 綠(-z 原樣比,不被 core.quotePath 跳脫;實得 ${cjk.join(' | ') || '綠'})`)
    const { changedSince } = await import('./release-notes-coverage-invariant.mjs')
    const ours = [...(changedFilesBetween(rdir, 'v0.0.1', rHead).paths ?? [])].sort()
    const ci = changedSince('v0.0.1', rdir)
    expect(JSON.stringify(ours) === JSON.stringify(ci) && ['scripts/old.mjs', 'scripts/new.mjs', 'docs/說明.md'].every((f) => ci.includes(f)), `帳本 paths 的改動清單 = CI release-notes-coverage changedSince 在同一個臨時 repo 的清單,改名新舊與中文檔名都在(實得本支 ${JSON.stringify(ours)} / CI ${JSON.stringify(ci)})`)
  }
  // (i) 逐狀態對照收據(BL-509 (2);stateCompareProblems):臨時 git repo —— 元件原始碼真的改了、只改註解、只改範例、之後只改看不見的檔、
  //     收據之後又改了看得見的檔;收據本身用真的 receiptProblems 與 PRODUCT_VISIBLE / stripComments(不換假的)
  {
    const sdir = mkdtempSync(join(tmpdir(), 'merge-point-states-'))
    if (!sdir || !existsSync(sdir)) throw new Error('mktemp 失敗')
    const sg = (...a) => { const r = git(sdir, ['-c', 'user.name=selftest', '-c', 'user.email=selftest@example.invalid', '-c', 'commit.gpgsign=false', ...a]); if (!r.ok) throw new Error(`git ${a.join(' ')}:${r.err}`); return r.out.trim() }
    const sw = (files) => { for (const [path, text] of Object.entries(files)) { mkdirSync(dirname(join(sdir, path)), { recursive: true }); writeFileSync(join(sdir, path), text) } }
    const commit = (files, m) => { sw(files); sg('add', '-A'); sg('commit', '-q', '-m', m); return sg('rev-parse', 'HEAD') }
    const FOO = 'packages/design-system/src/components/Foo/foo.tsx'
    const FOO_STORY = 'packages/design-system/src/components/Foo/foo.stories.tsx'
    const BAR = 'packages/design-system/src/components/Bar/bar.tsx'
    sg('init', '-q', '-b', 'main')
    const rBase = commit({ [FOO]: 'export const a = 1\n', [FOO_STORY]: 'export const S = 1\n', [BAR]: 'export const b = 1 // 舊說明\n', 'scripts/y.mjs': '1\n' }, 'base')
    const rNote = commit({ [BAR]: 'export const b = 1 // 新說明\n', [FOO_STORY]: 'export const S = 2\n' }, '只改註解與範例')
    const rMid = commit({ [FOO]: 'export const a = 2\n' }, '元件原始碼真的改了')
    const rHead = commit({ 'scripts/y.mjs': '2\n' }, '之後只改看不見的檔')
    const rLate = commit({ [FOO]: 'export const a = 3\n' }, '收據之後又改了看得見的檔')
    const deps = await loadStateCompareDeps()
    const { RECEIPT_TOOL, RECEIPT_VERSION } = await import('../../tools/state-compare.mjs')
    const range = (base, head) => ({ paths: git(sdir, ['diff', '--name-only', base, head]).out.split('\n').filter(Boolean), base, head })
    const receipt = (over = {}) => ({ tool: RECEIPT_TOOL, version: RECEIPT_VERSION, base: { commit: rBase, dirty: [] }, head: { commit: rMid, dirty: [] }, themes: ['light', 'dark'], stories: ['foo--a'], storyFiles: { 'foo--a': FOO_STORY }, counts: { byKind: { static: 1, hover: 1, click: 1, tab: 1 } }, diffs: [], missing: [], unexplained: 0, ...over })
    const judge = async (changed, rc, use = deps) => {
      const entries = []
      if (rc) { writeFileSync(join(sdir, 'r.json'), JSON.stringify(rc)); entries.push({ receipt: 'r.json' }) }
      return stateCompareProblems({ repo: sdir, raw: rc === undefined ? {} : { stateCompare: entries.length ? entries : [{ receipt: 'missing.json' }] }, changed, draftDir: sdir, deps: use })
    }
    let j = await judge(range(rBase, rHead))
    expect(j.triggered.join('|') === FOO && j.problems.some((p) => p.includes('沒附逐狀態對照收據') && p.includes(FOO)), `元件原始碼改了、沒附收據 → 紅並指名那支檔;只改註解的 bar.tsx 與範例檔不算(觸發:${j.triggered.join('|')})`)
    j = await judge(range(rBase, rNote))
    expect(!j.triggered.length && !j.problems.length, `只改註解與範例 → 不用收據(實得 ${j.problems.join(' | ')})`)
    {
      // 「只改註解」的三種誤放:畫面上的字裡有網址、字串裡多一格空白、標籤前換行少一格 —— 都是看得見的改動,要收據
      const jsx = (body) => `export const A = () => ${body}\n`
      const seen = async (before, after) => {
        sg('checkout', '-q', '--detach', rBase)
        const from = commit({ [FOO]: before }, '改前')
        return (await judge(range(from, commit({ [FOO]: after }, '改後')))).triggered.length > 0
      }
      const got = [
        await seen(jsx('<p>見 https://a.example/x 說明</p>'), jsx('<p>見 https://a.example/x 刪除全部</p>')),
        await seen("export const a = 'x y'\n", "export const a = 'x  y'\n"),
        await seen(jsx('<p>甲 <b>乙</b></p>'), jsx('<p>甲\n  <b>乙</b></p>')),
        await seen(jsx('<p>甲</p>'), jsx('<p>甲</div>')),
      ]
      const kept = await seen(jsx('<div><p>{/* 一 */}甲</p></div>'), jsx('<div>\n    <p>{/* 二 */}甲</p>\n  </div>'))
      expect(got.every(Boolean) && !kept, `畫面上的字(網址後面)、字串裡的空白、標籤前換行、讀不懂 → 都要收據;只動註解與縮排 → 不用(實得 ${JSON.stringify(got)} / ${kept})`)
      sg('checkout', '-q', 'main')
    }
    j = await judge(range(rBase, rHead), receipt())
    expect(!j.problems.length, `收據拍了 base 與真的改動那一版、之後只改看不見的檔 → 綠(實得 ${j.problems.join(' | ')})`)
    {
      const { receiptProblems, receiptNotes, V2_LAST_RELEASE: release } = await import('../../tools/state-compare.mjs')
      const asOf = { ...deps, receiptCheck: (r) => receiptProblems(r, { release }), receiptNotes: (r) => receiptNotes(r, { release }) }
      const [old, now] = [await judge(range(rBase, rHead), receipt({ version: 2 }), asOf), await judge(range(rBase, rHead), receipt(), asOf)]
      expect(!old.problems.length && old.logs.some((line) => line.includes('舊量法')) && !now.logs.some((line) => line.includes('舊量法')), `v2 收據在 ${release} 照收、印一行舊量法;v3 不印(實得 ${[...old.problems, ...old.logs].join(' | ')})`)
    }
    j = await judge(range(rBase, rHead), receipt({ unexplained: 1, diffs: [{ key: 'foo--a|light|hover-c0|pixel', detail: '3 像素不同', reason: null }] }))
    expect(j.problems.some((p) => p.includes('沒寫原因')), '收據有沒寫原因的差異 → 紅')
    j = await judge(range(rBase, rLate), receipt())
    expect(j.problems.some((p) => p.includes('修後建置') && p.includes(FOO) && p.includes('重拍')), '收據之後又改了看得見的檔 → 紅(要在 HEAD 重拍)')
    j = await judge(range(rBase, rHead), receipt({ base: { commit: rMid, dirty: [] } }))
    expect(j.problems.some((p) => p.includes('起點建置') && p.includes('changedRange.base')), '起點建置拍的不是這一包開工前那一版 → 紅')
    j = await judge(range(rBase, rHead), receipt({ storyFiles: { 'foo--a': 'packages/design-system/src/components/Bar/bar.stories.tsx' } }))
    expect(j.problems.some((p) => p.includes('packages/design-system/src/components/Foo/') && p.includes('沒有一則範例')), '收據的範例沒有一則出自改到的元件資料夾 → 紅')
    j = await judge(range(rBase, rHead), receipt({ head: { commit: 'c'.repeat(40), dirty: [] } }))
    expect(j.problems.some((p) => p.includes('不在這個 repo')), '修後建置的 commit 不在這個 repo → 紅')
    j = await judge(range(rBase, rHead), null)
    expect(j.problems.some((p) => p.includes('讀不到收據')), 'stateCompare 指到不存在的收據檔 → 紅(量不到不是相同)')
    // 表格反應快慢的表(timingReminders):只提醒、不擋 —— 「沒變慢」以外的每一類都要點名;沒改到表格或共用浮層不提
    {
      const TABLE = 'packages/design-system/src/components/DataTable/lib/film.tsx'
      sg('checkout', '-q', '--detach', rBase)
      const from = commit({ [TABLE]: 'export const a = 1\n' }, '表格改前'), to = commit({ [TABLE]: 'export const a = 2\n' }, '表格改後')
      const remind = (raw, triggered = [TABLE]) => timingReminders({ repo: sdir, raw, changed: { base: from, head: to }, triggered, draftDir: sdir }).join('|')
      const cellOf = (op, versus, more = {}) => ({ op, state: 'idle', metric: 'enter', base: 2, head: 3, versus: { base: { state: 'ok', ...versus } }, rounds: [5, 0], seen: {}, ...more })
      const fine = [cellOf('hovercell'), cellOf('hoverrow')]
      const table = (over = {}) => { writeFileSync(join(sdir, 't.json'), JSON.stringify({ tool: RECEIPT_TOOL, mode: 'timing', version: TIMING_VERSION, whole: true, base: { storybook: 'a', commit: from, dirty: [] }, head: { storybook: 'b', commit: to, dirty: [] }, count: { cells: 2, slow: [] }, cells: fine, ...over })); return remind({ timing: [{ receipt: 't.json' }] }) }
      expect(remind({}).includes('還沒附反應快慢的表') && remind({}).includes(TABLE) && remind({}, [FOO]) === '' && ['lib/overlay-order.ts', 'lib/layout-box.ts', 'components/Select/select.tsx', 'patterns/element-anatomy/item-anatomy.tsx'].every((path) => remind({}, [`packages/design-system/src/${path}`]).includes('還沒附')), '改到表格、共用浮層或表格會用到的那幾支,沒附反應快慢的表 → 提醒並指名那支檔;別的元件不提')
      expect(table() === 'timing[0](t.json):量了 2 格,沒變慢 2 格', `整張表、量對兩份建置、每一格都沒變慢 → 一行結果、不提醒(實得 ${table()})`)
      const unlike = (state, more) => table({ cells: [fine[0], cellOf('hoverrow', { state }, more)] })
      const said = [unlike('slow'), unlike('unclear'), unlike('missing'), unlike('few'), unlike('missing', { lost: true }), table({ cells: [fine[0], cellOf('hoverrow', {}, { state: 'scrolling' })] }), table({ cells: [fine[0], cellOf('hoverrow', {}, { seen: { head: [1, 10] } })] }), unlike('unclear', { seen: { base: [80, 80], head: [50, 80] } }), unlike('ok', { seen: { base: [79, 80], head: [80, 80] } })]
      const want = ['變慢 1 格:滑過列', '看不出來 1 格:滑過列', '沒量到 1 格:滑過列', '可用的配對太少 1 格:滑過列', '可疑,起點看得到、修後看不到 1 格:滑過列', '只量到一部分 1 格:滑過列', '送出的輸入有的沒看到 1 格(其中看到不到一半 1 格):滑過列', '送出的輸入有的沒看到 1 格:滑過列', '送出的輸入有的沒看到 1 格:滑過列']
      expect(said.every((line, i) => line.includes('提醒(不擋)') && line.includes(want[i])), `變慢、看不出來、沒量到、配對太少、修後看不到、只量到一部分、十下只看到一下、有的沒看到(沒變慢的也算) → 各自點名(實得 ${said.join(' | ')})`)
      const bad = [table({ whole: false }), table({ cells: [] }), table({ head: { storybook: 'b', commit: from, dirty: [] } }), table({ head: { storybook: 'b', commit: to, dirty: ['a.tsx'] } }), table({ version: 1 }), table({ mode: undefined })]
      expect(['不是整張量過的表', '一格都沒量', '量的兩份建置不是這一包的起點與修後', '1 個沒提交的改動', '舊版工具量的表', '不是 state-compare.mjs --timing'].every((text, i) => bad[i].includes(text)) && bad[2].includes('起點與修後是同一份建置'), `不是整張、0 格、量錯建置(連量到同一份)、有沒提交的改動、舊版收據、別種收據 → 各自提醒(實得 ${bad.join(' | ')})`)
      writeFileSync(join(sdir, 't.json'), JSON.stringify({ mode: 'timing', version: TIMING_VERSION, whole: true, base: { commit: from }, head: { commit: 'f'.repeat(40) }, cells: fine }))
      expect(remind({ timing: [{ receipt: 't.json' }] }, []).includes('不是這一包的起點與修後'), '這一包沒改到表格、卻附了表 → 照樣驗量的是不是這一包的兩版')
      sg('checkout', '-q', 'main')
      // 表本身怎麼排、怎麼判也在這裡驗(不開瀏覽器):CI 只有這一步跑得到它
      await (await import('../../lib/timing-table.mjs')).timingSelftest(expect)
    }
    // 新元件沒有改前可比(newComponentDirs):放行要有範例證據;改名、既有元件、入口檔夾帶別的改動照舊要收據
    {
      const DS = 'packages/design-system/src'
      const NEW = `${DS}/components/SplitThing/split-thing.tsx`
      const NEW_STORY = `${DS}/components/SplitThing/split-thing.stories.tsx`
      const BASELINE = 'infra/governance/baseline/a11y-baseline.json'
      const newBody = 'export function SplitThing() {\n  const open = false\n  return open\n}\n'
      const story = "const meta = { title: 'Design System/Components/SplitThing/展示' }\nexport default meta\nexport const A = {}\n"
      const list = (...ids) => `${JSON.stringify({ _meta: { storyIds: ids } })}\n`
      const listed = list('design-system-components-splitthing-展示--a')
      const from = (name, files, remove = []) => {
        sg('checkout', '-q', '-B', name, rSeed)
        for (const path of remove) sg('rm', '-q', '-r', path)
        return commit(files, name)
      }
      sg('checkout', '-q', '-b', 'seed', rBase)
      const rSeed = commit({ [`${DS}/index.ts`]: "export { a } from './components/Foo/foo'\n", [`${DS}/lib/i18n/en-us.ts`]: "export const EN = {\n  foo: { more: 'More' },\n}\n", [BASELINE]: list('design-system-components-foo-展示--a'), [FOO]: `${newBody}// foo\n` }, 'seed')
      const wired = { [`${DS}/index.ts`]: "export { a } from './components/Foo/foo'\nexport {\n  SplitThing,\n} from './components/SplitThing/index'\n", [`${DS}/lib/i18n/en-us.ts`]: "export const EN = {\n  foo: { more: 'More' },\n  'split-thing': {\n    // 箭頭那一半的名字\n    more: 'More options',\n  },\n}\n" }
      const fresh = { [NEW]: `${newBody}export const only = 1\n`, [NEW_STORY]: story, [BASELINE]: listed, ...wired }
      const rNew = from('new', fresh)
      j = await judge(range(rSeed, rNew))
      expect(!j.problems.length && !j.triggered.length && j.logs.some((l) => l.includes('SplitThing/ 是新元件') && l.includes('修後 1 則範例')), `新元件(起點沒有資料夾)、範例在 CI 逐則打開的清單裡、入口與內建字串只替它加 → 不用收據(實得 ${JSON.stringify(j)})`)
      expect((await stateCompareSummary({ repo: sdir, raw: { changedRange: { base: rSeed, head: rNew } }, draftDir: sdir, deps })).required === false, '逐狀態摘要:只有新元件 → required false(讀者不列成缺的包)')
      expect((await changedScreens({ repo: sdir, raw: { changedRange: { base: rSeed, head: rNew } }, deps })).components.join() === 'SplitThing', '畫面問答的觸發:新元件不用改前改後收據,但畫面要有人看過 → 指名 SplitThing')
      j = await judge(range(rSeed, from('no-evidence', { ...fresh, [BASELINE]: list('design-system-components-foo-展示--a') })))
      expect(j.problems.length === 1 && j.problems[0].includes('找不到修後的範例證據'), `新元件的範例不在清單裡 → 紅,只講證據、不叫它補改前對照(實得 ${j.problems.join(' | ')})`)
      j = await judge(range(rSeed, from('no-story', { [NEW]: fresh[NEW], [BASELINE]: listed })))
      expect(j.problems.some((p) => p.includes('資料夾裡沒有範例檔')), `新元件沒有範例檔 → 紅(實得 ${j.problems.join(' | ')})`)
      j = await judge(range(rSeed, from('with-old', { ...fresh, [BAR]: 'export const b = 2\n' })))
      expect(j.triggered.join('|') === BAR && j.problems.some((p) => p.includes('沒附逐狀態對照收據') && p.includes(BAR)), `新元件同一包又改了既有元件 → 既有那支照舊要收據(觸發:${j.triggered.join('|')})`)
      j = await judge(range(rSeed, from('smuggle', { ...fresh, [`${DS}/index.ts`]: `${wired[`${DS}/index.ts`]}export const flag = 1\n` })))
      expect(j.triggered.join('|') === `${DS}/index.ts` && j.problems.some((p) => p.includes('沒附逐狀態對照收據')), `入口檔夾帶新元件以外的字 → 照舊要收據(觸發:${j.triggered.join('|')})`)
      j = await judge(range(rSeed, from('renamed', { [NEW]: `${newBody}// foo\n`, [NEW_STORY]: story, [BASELINE]: listed }, [dirname(FOO)])))
      expect(j.problems.some((p) => p.includes('不是新元件') && p.includes(FOO)) && j.problems.some((p) => p.includes('沒附逐狀態對照收據')), `既有元件改名假裝新元件 → 紅並指名原檔(實得 ${j.problems.join(' | ')})`)
      j = await judge(range(rSeed, from('rewritten', { [NEW]: 'const q = [7, 8, 9]\nexport default q.map((n) => n * 31)\n', [NEW_STORY]: story, [BASELINE]: listed }, [dirname(FOO)])))
      expect(j.problems.some((p) => p.includes('整個消失') && p.includes('components/Foo')) && j.problems.some((p) => p.includes('沒附逐狀態對照收據')), `改名又整份重寫(改名偵測認不出)→ 紅(實得 ${j.problems.join(' | ')})`)
      sg('checkout', '-q', 'main')
    }
    // BL-708 逐狀態對照摘要(stateCompareSummary;--apply 寫進包 × 目標表那一包的列):同一套觸發、交了沒、幾處差異、收據路徑;讀不到 = null 不是 0
    {
      const sum = (raw) => stateCompareSummary({ repo: sdir, raw, draftDir: sdir, deps })
      const inRange = { changedRange: { base: rBase, head: rHead } }
      writeFileSync(join(sdir, 'r2.json'), JSON.stringify(receipt({ diffs: [{ key: 'a', detail: '1 像素不同', reason: '改了底色' }, { key: 'b', detail: '2 像素不同', reason: null }], unexplained: 1 })))
      const seen = [await changedScreens({ repo: sdir, raw: inRange, deps }), await changedScreens({ repo: sdir, raw: { changedRange: { base: rBase, head: rNote } }, deps }), await changedScreens({ repo: sdir, raw: {}, deps })]
      expect(seen[0].visible === true && seen[0].components.join() === 'Foo' && seen[1].visible === false && seen[2].visible === null && seen[2].reason, `畫面問答的觸發:改到 Foo → 要、指名 Foo;只改註解與範例 → 不用;沒有範圍 → 量不到(實得 ${JSON.stringify(seen)})`)
      let s = await sum(inRange)
      expect(s.required === true && s.submitted === false && s.receipts.length === 0 && !('reason' in s), `逐狀態摘要:改到看得見的檔、沒交 → required true / submitted false(讀者列缺的包;實得 ${JSON.stringify(s)})`)
      s = await sum({ ...inRange, stateCompare: [{ receipt: 'r2.json' }] })
      expect(s.required === true && s.submitted === true && s.receipts[0].path === 'r2.json' && s.receipts[0].diffs === 2 && s.receipts[0].unexplained === 1, `逐狀態摘要:交了一份 → 路徑照草稿、差異 2 處、沒寫原因 1 處(實得 ${JSON.stringify(s.receipts)})`)
      s = await sum({ ...inRange, stateCompare: [{ receipt: 'missing.json' }] })
      expect(s.receipts[0].diffs === null && s.receipts[0].unexplained === null && /讀不到/.test(s.reason ?? ''), `逐狀態摘要:收據在合回這台讀不到 → 差異數 null(量不到,不印 0)並寫理由(實得 ${JSON.stringify(s)})`)
      s = await sum({ changedRange: { base: rBase, head: rNote } })
      expect(s.required === false && s.submitted === false, `逐狀態摘要(對照):只改註解與範例 → required false(與 --check-draft 同一套觸發;實得 ${JSON.stringify(s)})`)
      s = await sum({})
      expect(s.required === null && /讀不到這一包改了哪些檔/.test(s.reason ?? ''), `逐狀態摘要:草稿沒有 changedRange / localChecks → required null(量不到,不是不用交;實得 ${JSON.stringify(s)})`)
      s = await sum({ ...inRange, stateCompare: [{ receipt: '/Users/alice/proj/r.json' }] })
      expect(s.receipts[0].path === '~/proj/r.json', `逐狀態摘要:收據路徑的家目錄換成 ~(帳本不寫本機身分,R10;實得 ${s.receipts[0].path})`)
      const t = alignmentTable([{ pkg: 'p', raw: {}, stateCompare: s }, { pkg: 'q', raw: {} }])
      expect(t.packages[0].stateCompare === s && !('stateCompare' in t.packages[1]), '包 × 目標表:有算摘要的列帶 stateCompare;沒算的不寫這一欄(不造 0)')
    }
  }
  // 包內 repo 檔殘留佔號(0.1.0-beta.168 包 placeholder):--apply 套完逐包列出 changedRange 新增的行裡還寫著的佔號與要換成的號(只印、不擋)
  {
    const skip = (p) => p.startsWith('tmp/') || SHARED_DRAFT_FILES.includes(p)
    const toA = ['BL', '700'].join('-'), toB = ['BL', '701'].join('-') // 合成編號(拆開寫,免得待辦檢查當成指向不存在的項)
    const comment = { path: 'scripts/a.mjs', line: 3, text: '// 收尾不等關不掉的瀏覽器(BL-NEW-2)' }
    const added = [
      comment,
      { path: 'scripts/b.mjs', line: 9, text: '// 別份草稿的 BL-NEW-9' },
      { path: 'scripts/c.mjs', line: 1, text: '// 新項 id 寫佔號 BL-NEW-<數字>(格式字)' },
      { path: ITEMS_PATH, line: 5, text: '"id": "BL-NEW-2"' },
      { path: 'tmp/merge/x.json', line: 1, text: 'BL-NEW-2' },
    ]
    const rows = placeholderResidue({ added, idMap: new Map([['BL-NEW-2', toA]]), skip })
    expect(rows.length === 2 && rows[0].path === 'scripts/a.mjs' && rows[0].to === toA && rows[1].placeholder === 'BL-NEW-9' && rows[1].to === null,
      `殘留佔號:註解裡本包的佔號列出要換成的號、別份草稿的佔號列「查不到對照」;格式字、共用檔、tmp/ 不列(實得 ${JSON.stringify(rows)})`)
    expect(placeholderResidue({ added: [comment], idMap: new Map(), skip })[0]?.to === null, '對照組:同一行、草稿沒有那個佔號 → 查不到對照(不是憑空給號)')
    const text = formatPlaceholderResidue('syn', rows, (row) => (row.path === 'scripts/a.mjs' ? 4 : null)).join('\n')
    expect(text.includes(`scripts/a.mjs:4 BL-NEW-2 → ${toA}`) && text.includes('scripts/b.mjs(包 head 第 9 行,合回後找不到同一行) BL-NEW-9 → 不是這份草稿的佔號') && formatPlaceholderResidue('syn', [])[0].includes('0 處'),
      `殘留佔號:印合回後的行號、找不到同一行時印包 head 的行號;0 處也印(證明量過)(實得 ${text})`)
    const pdir = mkdtempSync(join(tmpdir(), 'merge-point-residue-'))
    if (!pdir || !existsSync(pdir)) throw new Error('mktemp 失敗')
    const pg = (...a) => { const r = git(pdir, ['-c', 'user.name=selftest', '-c', 'user.email=selftest@example.invalid', '-c', 'commit.gpgsign=false', ...a]); if (!r.ok) throw new Error(`git ${a.join(' ')}:${r.err}`); return r.out.trim() }
    const pw = (files) => { for (const [path, body] of Object.entries(files)) { mkdirSync(dirname(join(pdir, path)), { recursive: true }); writeFileSync(join(pdir, path), body) } }
    pg('init', '-q', '-b', 'main')
    pw({ 'scripts/y.mjs': 'a\n// 舊的 BL-NEW-5\nb\n' }); pg('add', '-A'); pg('commit', '-q', '-m', 'base')
    const pBase = pg('rev-parse', 'HEAD')
    pw({ 'scripts/y.mjs': 'a\nb\n// 收尾(BL-NEW-1)\n', 'docs/n.md': 'x BL-NEW-3\n', 'docs/說 明.md': 'y BL-NEW-4\n' }); pg('config', 'core.quotePath', 'true'); pg('add', '-A'); pg('commit', '-q', '-m', 'pkg')
    const pHead = pg('rev-parse', 'HEAD')
    const lines = packageAddedLines(pdir, { base: pBase, head: pHead })
    const got = placeholderResidue({ added: lines ?? [], idMap: new Map([['BL-NEW-1', toB]]) }).map((r) => `${r.path}:${r.line} ${r.placeholder} ${r.to}`).join('|')
    expect(got === `docs/n.md:1 BL-NEW-3 null|docs/說 明.md:1 BL-NEW-4 null|scripts/y.mjs:3 BL-NEW-1 ${toB}`, `殘留佔號(臨時 git repo):只算包新增的行、行號是 head 那一邊;包刪掉的舊佔號不列;中文、有空白的檔名照原樣印(BL-663;實得 ${got})`)
    expect(packageAddedLines(pdir, { base: '0'.repeat(40), head: pHead }) === null, '殘留佔號:讀不到差異 → null(量不到,不是 0 處)')
  }
  {
    const ldir = mkdtempSync(join(tmpdir(), 'merge-point-landing-'))
    if (!ldir || !existsSync(ldir)) throw new Error('mktemp 失敗')
    const lg = (...a) => { const r = git(ldir, a); if (!r.ok) throw new Error(`git ${a.join(' ')}:${r.err}`); return r.out.trim() }
    const lwrite = (files) => { for (const [p, v] of Object.entries(files)) { mkdirSync(dirname(join(ldir, p)), { recursive: true }); writeFileSync(join(ldir, p), v) } }
    lg('init', '-q', '-b', 'main')
    const anchorText = '發版同意綁預覽內容'
    const fakeId = ['BL', '930'].join('-')
    const row = (at, extra = {}) => ({ source: 0, sentence: '發版前要先給我看預覽', state: 'landed', landed: [{ at, anchor: anchorText }], reason: '「發版前要先給我看預覽」:規則寫在落地處', ...extra })
    const item = { id: fakeId, oldIds: [], title: '合成 user 項', kind: 'user-directed', rootCause: 'selftest-root-930', status: 'open', verifiedAt: 'abcdef1', evidence: ['合成夾具'], order: 930, orderReason: '合成夾具', source: [{ date: '2026-12-01', quote: '發版前要先給我看預覽', ref: 'selftest' }], quoteCoverage: [row('docs/rule.md:2')] }
    const docText = (it) => JSON.stringify({ items: [it] }, null, 2) + '\n'
    const reset = (files) => { lwrite({ [ITEMS_PATH]: docText(item), ...files }); lg('add', '-A') }
    const checkRepo = () => { const d = JSON.parse(readFileSync(join(ldir, ITEMS_PATH), 'utf8')); return quoteCoverageProblems(d, trackedFileReaders(ldir)).filter((p) => p.startsWith(`${fakeId}:`)) }
    const landing = (draft) => {
      writeFileSync(join(ldir, 'draft.json'), JSON.stringify(draft))
      const said = []
      const code = runApplyLanding({ repo: ldir, file: join(ldir, 'draft.json'), generate: false, out: (m) => said.push(m), err: (m) => said.push(m) })
      return { code, said: said.join('\n') }
    }
    const movedDraft = { backlog: [{ id: fakeId, quoteCoverage: [row('docs/moved.md:3')] }] }
    reset({ 'docs/rule.md': `第一行\n規則:${anchorText}\n第三行\n` })
    expect(checkRepo().length === 0, '搬錨點:原樣(錨點在 docs/rule.md:2)→ 覆蓋表檢查綠')
    reset({ 'docs/rule.md': '第一行\n第三行\n', 'docs/moved.md': `標題\n\n規則:${anchorText}\n` })
    const beforeMove = checkRepo()
    expect(beforeMove.some((p) => p.includes('docs/rule.md')), `搬錨點:錨點搬到 docs/moved.md、正本沒跟上 → 檢查紅(改前;pre-commit 就是這樣擋下只交草稿的 commit)`)
    let lr = landing(movedDraft)
    expect(lr.code === 0 && checkRepo().length === 0 && JSON.parse(readFileSync(join(ldir, ITEMS_PATH), 'utf8')).items[0].quoteCoverage[0].landed[0].at === 'docs/moved.md:3', `搬錨點:--apply-landing 套草稿的落地處 → 寫入、檢查綠(改後;實得 exit ${lr.code})`)
    lr = landing(movedDraft)
    expect(lr.code === 0 && lr.said.includes('沒有要搬的'), '搬錨點:重跑 → 沒有要搬的,不寫檔')
    reset({ 'docs/rule.md': '第一行\n第三行\n', 'docs/moved.md': '標題\n\n規則被刪掉了\n' })
    lr = landing(movedDraft)
    expect(lr.code === 1 && readFileSync(join(ldir, ITEMS_PATH), 'utf8') === docText(item) && checkRepo().length > 0, `搬錨點:錨點真的被刪(新檔沒有那段字)→ 不寫、檢查照紅(實得 exit ${lr.code})`)
    reset({ 'docs/rule.md': '第一行\n第三行\n' })
    lwrite({ 'docs/untracked.md': `標題\n\n規則:${anchorText}\n` })
    lr = landing({ backlog: [{ id: fakeId, quoteCoverage: [row('docs/untracked.md:3')] }] })
    expect(lr.code === 1 && lr.said.includes('不在 repo 追蹤的檔裡') && readFileSync(join(ldir, ITEMS_PATH), 'utf8') === docText(item), `搬錨點:新檔沒 git add → 不寫(實得 exit ${lr.code})`)
    lg('add', '-A')
    lr = landing({ backlog: [{ id: fakeId, quoteCoverage: [row('docs/untracked.md:3', { reason: '「發版前要先給我看預覽」:改過的理由只交草稿' })] }] })
    const written = JSON.parse(readFileSync(join(ldir, ITEMS_PATH), 'utf8')).items[0].quoteCoverage[0]
    expect(lr.code === 0 && written.landed[0].at === 'docs/untracked.md:3' && written.reason === item.quoteCoverage[0].reason && checkRepo().length === 0, `搬錨點:git add 之後、草稿同一列另改了理由 → 只套 at / anchor,理由不動(仍只交草稿;實得 exit ${lr.code})`)
    reset({ 'docs/rule.md': '第一行\n第三行\n', 'docs/moved.md': `標題\n\n規則:${anchorText}\n` })
    lr = landing({ backlog: [{ id: fakeId, quoteCoverage: [{ source: 0, sentence: '發版前要先給我看預覽', state: 'pending-merge', planned: ['docs/moved.md'] }] }] })
    expect(lr.code === 0 && lr.said.includes('不套') && readFileSync(join(ldir, ITEMS_PATH), 'utf8') === docText(item), '搬錨點:草稿把已落地改成待合回(改狀態)→ 不套、只交草稿')
    // 共用檔例外只限搬段落(C4):舊落地處的句子還在原檔 = 沒搬 → 不套、只交草稿
    reset({ 'docs/rule.md': `第一行\n規則:${anchorText}\n第三行\n`, 'docs/moved.md': `標題\n\n規則:${anchorText}\n` })
    lr = landing(movedDraft)
    expect(lr.code === 0 && lr.said.includes('不是搬段落') && readFileSync(join(ldir, ITEMS_PATH), 'utf8') === docText(item), `搬錨點:舊落地處的句子還在原檔(沒搬)→ 不套、只交草稿(實得 exit ${lr.code})`)
    // 整份檔改名搬走(BL-663):改名偵測只列新路徑,舊落地處的檔就像沒動過 → 誤判成不是搬。檔名用中文,一起驗 -z
    reset({ 'docs/rule.md': `第一行\n規則:${anchorText}\n第三行\n` })
    lg('config', 'diff.renames', 'true'); lg('config', 'core.quotePath', 'true')
    lg('rm', '-q', '--cached', 'draft.json', '--ignore-unmatch')
    lg('-c', 'user.name=selftest', '-c', 'user.email=selftest@example.invalid', '-c', 'commit.gpgsign=false', 'commit', '-q', '-m', 'base')
    lg('mv', 'docs/rule.md', 'docs/規則.md')
    lr = landing({ backlog: [{ id: fakeId, quoteCoverage: [row('docs/規則.md:2')] }] })
    expect(!git(ldir, ['diff', '--name-only', 'HEAD']).out.includes('docs/rule.md') && lr.code === 0 && JSON.parse(readFileSync(join(ldir, ITEMS_PATH), 'utf8')).items[0].quoteCoverage[0].landed[0].at === 'docs/規則.md:2', `搬錨點:整份檔改名搬走 → 認得舊檔動過、套得上(預設的改名偵測看不到舊路徑;實得 exit ${lr.code}:${lr.said})`)
  }

  // (g) 每則原話判長期目標、草稿三欄、新項同族、包 × 目標表、這一版記號、待填字樣、正本直接改的分辨(2026-12-15;兩面)
  {
    const fid = (n) => ['BL', String(n)].join('-') // 合成編號用組字串拼(單一住處防線會把字面 BL 編號當成引用)
    const gp = (entry) => goalJudgementProblem(entry)
    expect(gp({ quote: 'x' }) && !gp({ goal: false }) && !gp({ goal: 'G3' }) && !gp({ goal: ['G1', 'G3'] }) && !gp({ goal: { notTaken: '一次性的指示' } }), '原話判目標:沒判 → 紅;false / G<n> / G 陣列 / notTaken 理由 → 收')
    expect(gp({ goal: 'goal-3' }) && gp({ goal: ['G1'] }) && gp({ goal: ['G1', 'G1'] }) && gp({ goal: { notTaken: '略' } }), '原話判目標:舊編號、只有一個的陣列、重複、理由太短 → 紅')
    const ga = (rows, extra = {}) => goalAlignmentProblems(rows, coverageNow, { itemIds: new Set(items.map((it) => it.id)), ...extra })
    const first = activeGoalIds[0]
    const superseded = coverageNow.goals.find((goal) => goal.supersededBy)
    expect(ga(alignAll).length === 0, `goalAlignment:現行 ${activeGoalIds.length} 句各一列 → 綠`)
    expect(ga(alignAll.slice(1)).some((p) => p.startsWith(`goalAlignment 缺 ${first}`)), `goalAlignment:少 ${first} 那一列 → 紅並指名`)
    expect(ga(undefined).some((p) => p.includes('沒有 goalAlignment')), 'goalAlignment:整欄沒寫 → 紅')
    expect(ga([...alignAll, { goal: 'G999', verdict: '不適用', ref: '多寫的一列理由' }]).some((p) => p.includes('(G999):不在')), 'goalAlignment:多一列不存在的句子 → 紅')
    if (superseded) expect(ga([...alignAll, { goal: superseded.id, verdict: '不適用', ref: '被取代的那一句' }]).some((p) => p.includes(`已被 ${superseded.supersededBy.goal} 取代`)), `goalAlignment:寫了已被取代的 ${superseded.id} → 紅`)
    expect(ga([...alignAll, alignAll[0]]).some((p) => p.includes('同一句寫了兩列')), 'goalAlignment:同一句兩列 → 紅')
    const swap = (row) => [row, ...alignAll.slice(1)]
    expect(ga(swap({ goal: first, verdict: '滿', ref: '只寫一個字的判定' })).some((p) => p.includes('verdict「滿」')), 'goalAlignment:verdict 寫「滿」(不在四種)→ 紅')
    expect(ga(swap({ goal: first, verdict: '部分', ref: '還差一塊沒做到' })).some((p) => p.includes('要寫 item')), 'goalAlignment:部分沒寫 item → 紅')
    expect(ga(swap({ goal: first, verdict: '部分', ref: '還差一塊沒做到', item: engOpen.id })).length === 0, 'goalAlignment:部分 + 正本未結項 → 綠')
    expect(ga(swap({ goal: first, verdict: '違反', ref: '這一包違反了', item: 'BL-NEW-9' })).some((p) => p.includes('不是這份草稿 newItems 的佔號')) && ga(swap({ goal: first, verdict: '違反', ref: '這一包違反了', item: 'BL-NEW-9' }), { newIds: new Set(['BL-NEW-9']) }).length === 0, 'goalAlignment:違反指到這份草稿沒有的佔號 → 紅;有 → 綠')
    expect(ga(swap({ goal: first, verdict: '不適用', ref: '' })).some((p) => p.includes('不適用要寫為什麼')), 'goalAlignment:不適用沒理由 → 紅')
    const anchored = { goal: first, verdict: '滿足', ref: 'AGENTS.md 「品質是前提」:說明' }
    expect(ga(swap(anchored)).some((p) => p.includes('量不到不是驗過')), 'goalAlignment:寫了錨點、驗證函式不在 → 紅(量不到不是驗過)')
    expect(ga(swap(anchored), { anchorProblem: () => null }).length === 0 && ga(swap(anchored), { anchorProblem: (a) => (a === 'AGENTS.md 「品質是前提」' ? '句子不在 AGENTS.md 裡了' : null) }).some((p) => p.includes('句子不在')), 'goalAlignment:錨點驗得過 → 綠;驗不過 → 紅(交給錨點函式的是去掉說明的那一段)')
    expect(anchorsOf('b:AGENTS.md 「甲」;scripts/x.mjs:3 「乙」 說明').join('|') === 'AGENTS.md 「甲」|scripts/x.mjs:3 「乙」', '錨點:a/b/c 前綴與說明拿掉、一列兩個錨點都驗')
    // 抽錨點走 cites 的 parseAnchoredRef(0.1.0-beta.167 規格核對 M2):舊的自寫規則有三個假綠,各一組紅的對照(真實檔、真實 verifyAnchoredRef)
    const realAnchor = anchorChecker(ROOT)
    const nestedRef = 'scripts/lib/implements-trace.mjs 「引號一律用「」):這半句是捏造的」:說明'
    expect(realAnchor('scripts/lib/implements-trace.mjs 「引號一律用「」') === null && anchorsOf(nestedRef)[0] === 'scripts/lib/implements-trace.mjs 「引號一律用「」):這半句是捏造的」' && ga(swap({ goal: first, verdict: '滿足', ref: nestedRef }), { anchorProblem: realAnchor }).some((p) => p.includes('句子不在')),
      '錨點①:句子裡有巢狀「」—— 取成對的「」整句驗(舊規則在第一個 」 截斷,只驗到檔裡真有的前半「引號一律用「」→ 假綠)')
    expect(anchorsOf('.husky/pre-commit 「捏造的一句」').length === 1 && ga(swap({ goal: first, verdict: '滿足', ref: '.husky/pre-commit 「捏造的一句」' }), { anchorProblem: realAnchor }).some((p) => p.includes('句子不在')),
      '錨點②:沒有副檔名的檔(.husky/pre-commit)也當錨點驗(舊規則要副檔名,整串被當理由放行 → 假綠)')
    // @cite-fixture:下一行的 檔:行 是「只寫 檔:行 → 紅」的夾具,不是真引用
    expect(ga(swap({ goal: first, verdict: '滿足', ref: 'AGENTS.md:128 本包照這句做' }), { anchorProblem: realAnchor }).some((p) => p.includes('純「檔:行」')) && ga(swap({ goal: first, verdict: '滿足', ref: 'AGENTS.md:128 「品質是前提,其下才求快求省」 本包照這句做' }), { anchorProblem: realAnchor }).length === 0 && ga(swap({ goal: first, verdict: '滿足', ref: '本包只改合回工具,碰不到這一句' }), { anchorProblem: realAnchor }).length === 0,
      '錨點③:goalAlignment 只寫 檔:行 → 紅(比照 basis b;舊規則當理由放行 → 假綠);同一行補上逐字句、或只寫一句理由 → 綠')
    // basis
    const bp = (rows, extra = {}) => basisProblems(rows, { itemIds: new Set(items.map((it) => it.id)), ...extra })
    expect(bp(undefined).length && bp([]).length && bp(basisOk).length === 0, 'basis:沒寫 / 空陣列 → 紅;c + AI 推導 + 未結項 → 綠')
    expect(bp([{ decision: '用錨點定位', kind: 'a', ref: 'https://a.example/1 https://b.example/2' }]).some((p) => p.includes('實有 2 個')) && bp([{ decision: '用錨點定位', kind: 'a', ref: 'https://a.example/1 https://b.example/2 https://c.example/3' }]).length === 0, 'basis a:2 個網址 → 紅;3 個 → 綠')
    // @cite-fixture:下一行的 檔:行 是 basis b「只寫 檔:行 → 紅」的夾具,不是真引用
    expect(bp([{ decision: '沿用正本', kind: 'b', ref: 'b:AGENTS.md:102' }]).some((p) => p.includes('不寫新的「檔:行」')) && bp([{ decision: '沿用正本', kind: 'b', ref: 'b:AGENTS.md 「品質是前提」' }], { anchorProblem: () => null }).length === 0, 'basis b:只有 檔:行 → 紅;錨點驗得過 → 綠')
    const cRow = { decision: '自己想的', kind: 'c', ref: `AI 推導,由 ${engOpen.id} 補` }
    expect([undefined, '', '看過', '有給他看'].every((shown) => bp([{ ...cRow, shown }], { needShown: true }).some((p) => p.includes('shown'))) && ['看不到:只動檢查', '看過:12-22 決策頁第 3 張圖', '還沒:分隔線變長'].every((shown) => !bp([{ ...cRow, shown }], { needShown: true }).length) && !bp([cRow]).length, 'basis c 沒寫給 user 看過沒有 → 交件紅;三種寫法 → 綠;合回舊草稿不補紅')
    expect(bp([{ decision: '自己想的', kind: 'c', ref: `由 ${engOpen.id} 補` }]).some((p) => p.includes('AI 推導')) && bp([{ decision: '自己想的', kind: 'c', ref: 'AI 推導,之後再說' }]).some((p) => p.includes('補來源')), 'basis c:沒寫「AI 推導」→ 紅;沒指到項 → 紅')
    // consumerImpact:讀 package.json 的 files 欄,不另抄清單
    const filesField = publishedFilesField(ROOT)
    const pub = (path) => isPublishedPath(path, filesField)
    expect(Array.isArray(filesField) && filesField.includes('dist') && pub('packages/design-system/dist/index.js') && pub('packages/design-system/src/components/Button/button.tsx') && pub('packages/design-system/package.json') && pub('packages/design-system/README.md'), 'consumerImpact:files 欄列到的檔 / 資料夾 / glob、npm 一律打包的 package.json 與 README → 會發布')
    expect(!pub('packages/design-system/src/components/Button/button.test.ts') && !pub('packages/design-system/ds-canonical/.claude/x.md') && !pub('scripts/gates/static/merge-point.mjs') && !pub('packages/design-system/scripts/build.mjs'), 'consumerImpact:! 排除的、套件資料夾外、files 沒列的 → 不發布')
    const hookA = 'packages/design-system/ds-canonical/hooks/a.sh'
    const hookB = 'packages/design-system/ds-canonical/fork/hooks/a.sh'
    const row = (file, extra = {}) => ({ file, github: '有 GitHub 的使用端行為不變', noGithub: '沒 GitHub 的使用端行為不變', npmOnly: '只連 npm 的使用端行為不變', verify: '範本專案裝新版跑 governance:check', ...extra })
    const ci = (rows, changed) => consumerImpactProblems(rows, changed, filesField)
    expect(ci([], ['scripts/x.mjs']).length === 0, 'consumerImpact:沒碰到會發布的檔 → 不要求')
    expect(ci([], ['scripts/x.mjs', hookA]).some((p) => p.includes(`沒寫 ${hookA}`)), 'consumerImpact:碰到卻沒寫 → 紅並指名檔案')
    expect(ci([row(hookA)], [hookA]).length === 0 && ci([row(`${hookA}、${hookB}`)], [hookA, hookB]).length === 0, 'consumerImpact:逐檔寫(鏡像檔可同一列)→ 綠')
    expect(ci([row(hookA, { npmOnly: '' })], [hookA]).some((p) => p.includes('npmOnly')) && ci([row(hookA), row('packages/design-system/dist/x.js')], [hookA]).some((p) => p.includes('不是這一包改到的檔')), 'consumerImpact:少寫一種環境 → 紅;列了沒改到的檔 → 紅')
    // 新項同族(比路徑交集,不比 rootCause 字串)
    const tracked = new Set(['scripts/a.mjs', 'scripts/b.mjs', 'docs/c.md'])
    const openA = { id: fid(901), status: 'open', title: '修 scripts/a.mjs 的判定', evidence: [] }
    const fresh = (extra = {}) => ({ id: 'BL-NEW-1', title: 'scripts/a.mjs 另一處同類問題', evidence: [], ...extra })
    const fam = (item, others = []) => familyProblems([item], { openItems: [openA], others, tracked })
    expect(fam(fresh()).problems.some((p) => p.includes(`${fid(901)}(scripts/a.mjs)`) && p.includes('familyOf')), '同族:碰到未結項同一支檔、沒寫 familyOf / notFamily → 紅並指名那一項與檔')
    expect(fam(fresh({ familyOf: fid(901) })).problems.length === 0 && fam(fresh({ notFamily: '同一支檔但是不同的判定函式' })).problems.length === 0 && fam(fresh({ notFamily: '同一支檔但是不同的判定函式' })).logs.length === 1, '同族:familyOf 未結項 → 綠;notFamily 理由 → 綠並記一筆')
    expect(fam(fresh({ familyOf: fid(999) })).problems.some((p) => p.includes('不是未結項')) && fam(fresh({ familyOf: fid(901), notFamily: '兩個都寫' })).problems.some((p) => p.includes('只能寫一個')), '同族:familyOf 指到不是未結項 → 紅;兩欄都寫 → 紅')
    expect(fam(fresh({ title: '只碰 docs/c.md' })).problems.some((p) => p.includes('沒寫 familyOf / notFamily')), '同族:沒有交集也要寫 notFamily → 紅')
    const otherDraft = [{ pkg: 'cites', raw: { newItems: [{ id: 'BL-NEW-1', title: '修 scripts/b.mjs', evidence: [] }] } }]
    expect(fam(fresh({ title: '另一處 scripts/b.mjs' }), otherDraft).problems.some((p) => p.includes('cites:BL-NEW-1')) && fam(fresh({ title: '另一處 scripts/b.mjs', familyOf: 'cites:BL-NEW-1' }), otherDraft).problems.length === 0 && fam(fresh({ familyOf: 'cites:BL-NEW-1' })).problems.some((p) => p.includes('不是別包草稿裡')), '同族:跟別包草稿新項碰到同一支檔 → 紅;familyOf <包名>:BL-NEW-n → 綠;那份草稿不在 → 紅')
    // familyOf 合回:不另開,併進那一項的證據;notFamily 不寫進正本;別包佔號取號後併進去
    const nextNum = Math.max(...items.map((it) => num(it.id)).filter(Number.isFinite)) + 1
    const newBase = { title: 'selftest 同族新項', kind: 'engineering', rootCause: 'selftest-family', status: 'open', evidence: ['selftest 證據'], suggestion: 'selftest 建議' }
    {
      const famCut = (quote) => applyDrafts({ ...base, drafts: [{ pkg: 'cut', raw: { newItems: [{ ...newBase, id: 'BL-NEW-1', familyOf: engOpen.id, source: [{ date: '2026-12-22', quote, ref: 'session fedcba98 selftest', goal: false }] }] } }] }).problems.filter((p) => p.includes('被切斷')).length
      expect(famCut(`selftest:${'甲'.repeat(51)}`) === 1 && famCut(`selftest:${'甲'.repeat(52)}`) === 0, '同族併入帶來的原話剛好 60 字沒停在句尾 → 紅;對照組 61 字 → 收')
    }
    let fr = run(withAlign({ newItems: [{ ...newBase, id: 'BL-NEW-1', familyOf: engOpen.id }] }))
    expect(!fr.doc.items.some((it) => it.rootCause === 'selftest-family') && fr.doc.items.find((it) => it.id === engOpen.id).evidence.some((e) => e.includes('同族併入(syn 原佔號 BL-NEW-1)')), `同族合回:familyOf ${engOpen.id} → 不另開、標題併成它的證據`)
    fr = run(withAlign({ newItems: [{ ...newBase, id: 'BL-NEW-1', notFamily: '不同的判定函式' }] }))
    const opened = fr.doc.items.find((it) => it.rootCause === 'selftest-family')
    expect(opened && !('notFamily' in opened) && fr.logs.some((l) => l.includes('不是同族')), '同族合回:notFamily → 照開新項、欄位不寫進正本、合回紀錄有一筆')
    fr = applyDrafts({ ...base, drafts: [{ pkg: 'a', raw: { newItems: [{ ...newBase, id: 'BL-NEW-1', notFamily: '不同的判定函式' }] } }, { pkg: 'b', raw: { newItems: [{ ...newBase, id: 'BL-NEW-1', title: 'selftest 同族第二處', rootCause: 'selftest-family-2', familyOf: 'a:BL-NEW-1' }] } }] })
    const head = fr.doc.items.find((it) => it.rootCause === 'selftest-family')
    expect(head?.id === `BL-${String(nextNum).padStart(3, '0')}` && !fr.doc.items.some((it) => it.rootCause === 'selftest-family-2') && head.evidence.some((e) => e.includes('同族併入(b 原佔號 BL-NEW-1)')), `同族合回:b 的新項 familyOf a:BL-NEW-1 → 併進 a 取到的 ${head?.id}`)
    fr = applyDrafts({ ...base, drafts: [{ pkg: 'a', raw: { newItems: [{ ...newBase, id: 'BL-NEW-1', title: 'selftest a 另一項', rootCause: 'selftest-family-a1', notFamily: '不同的判定函式' }, { ...newBase, id: 'BL-NEW-2', notFamily: '不同的判定函式' }] } }, { pkg: 'b', raw: { newItems: [{ ...newBase, id: 'BL-NEW-1', title: 'selftest 同族第二處', rootCause: 'selftest-family-2', familyOf: 'a:BL-NEW-2' }] } }] })
    const head2 = fr.doc.items.find((it) => it.rootCause === 'selftest-family')
    expect(!fr.problems.some((p) => p.includes("還有佔號")) && head2?.evidence.some((e) => e.includes('同族併入(b 原佔號 BL-NEW-1)')) && !fr.doc.items.some((it) => it.rootCause === 'selftest-family-2'), `同族合回:別包佔號的號碼本包沒有(b 只有 BL-NEW-1、familyOf a:BL-NEW-2)→ 不誤報「還有佔號」、併進 ${head2?.id}(0.1.0-beta.167 合回點錨例:disttag familyOf cisteps:BL-NEW-2)${fr.problems.filter((p) => p.includes("還有佔號")).map((p) => ':' + p).join('')}`)
    // 這一版記號(S14)
    const doneOne = run(withAlign({ newItems: [{ ...newBase, id: 'BL-NEW-1', notFamily: '不同的判定函式', status: 'done', doneRef: THIS_VERSION_TOKEN }] }))
    expect(doneOne.doc.items.find((it) => it.rootCause === 'selftest-family')?.doneRef === version, `doneRef 寫「${THIS_VERSION_TOKEN}」→ 合回換成 ${version}`)
    // 待填字樣(S7):全大寫 _PLACEHOLDER 那一型
    const ph = run(withAlign({ backlog: [{ id: engOpen.id, evidenceAdd: ['commit EVIDENCE_COMMIT_PLACEHOLDER 之後補'] }] }))
    const noPh = run(withAlign({ backlog: [{ id: engOpen.id, evidenceAdd: ['merge-point.mjs 的 PLACEHOLDER_RE 加了一型'] }] }))
    expect(has(ph, '待填字樣「EVIDENCE_COMMIT_PLACEHOLDER」') && !has(noPh, '待填字樣'), '待填字樣:EVIDENCE_COMMIT_PLACEHOLDER → 紅;提到 PLACEHOLDER_RE 這個名字 → 不紅')
    // 包 × 目標表
    const tbl = alignmentTable([{ pkg: 'a', raw: { goalAlignment: [{ goal: 'G2', verdict: '部分', ref: '還差', item: fid(901) }], basis: basisOk, consumerImpact: [row(hookA)] } }, { pkg: 'b', raw: { goalAlignment: [{ goal: 'G2', verdict: '部分', ref: '還差', item: fid(902) }], basis: [] }, waived: true }])
    // G-33 / G-04:推導的是哪一個決定、草稿帶的花費,都要留在表上
    const kept = alignmentTable([{ pkg: 'a', raw: { basis: [{ decision: '間距取 8', kind: 'c', ref: `AI 推導;補來源 BL-NEW-1` }, { decision: '沿用正本', kind: 'b', ref: '檔 「句」' }], returns: { count: 1 }, usage: { unmeasured: '紀錄讀不到' } } }, { pkg: 'b', raw: {} }], new Map([['a', new Map([['BL-NEW-1', fid(901)]])]])).packages
    expect(isDeepStrictEqual(kept[0].basis, { a: 0, b: 1, c: 1, derived: [{ decision: '間距取 8', item: fid(901) }] }) && kept[0].usage?.unmeasured === '紀錄讀不到' && !('usage' in kept[1]) && kept[0].returns?.count === 1 && !('returns' in kept[1]), `包 × 目標表:AI 推導的決定存是哪一個(佔號換成取到的號)、花費原樣存;沒帶 = 不寫(實得 ${JSON.stringify(kept)})`)
    // BL-862:shown 與 derivedShown 進帳本;清單 = 還沒 + 沒寫;改寫蓋過原本那一句,原包重套不會變回還沒
    {
      const own = { pkg: 'a', raw: { basis: [{ decision: '分隔線撐滿', kind: 'c', ref: `AI 推導;${fid(901)}`, shown: '還沒:頁首的線變長' }, { decision: '存檔的格式', kind: 'c', ref: `AI 推導;${fid(901)}`, shown: '看不到:只改內部格式' }, { decision: '舊草稿的決定', kind: 'c', ref: `AI 推導;${fid(901)}` }] } }
      const seenRow = { pkg: 'a', decision: '分隔線撐滿', shown: '看過:頁首那張圖', quote: '可以', ref: '檢視頁留言' }
      const T = (n) => `2026-01-0${n}T00:00:00.000Z`
      const first = accumulateAlignment(null, alignmentTable([own]), T(1))
      const cleared = accumulateAlignment(first, alignmentTable([{ pkg: 'b', raw: { derivedShown: [seenRow, { decision: '補登的決定', shown: '還沒:按鈕變矮', item: 'BL-NEW-1' }] } }], new Map([['b', new Map([['BL-NEW-1', fid(902)]])]])), T(2))
      const again = accumulateAlignment(cleared, alignmentTable([own]), T(3))
      const read = (table) => { const list = derivedShownList(table.packages); return [list.notYet, list.unstated].map((rows) => rows.map((row) => row.decision).join()).join('|') }
      expect(read(first) === '分隔線撐滿|舊草稿的決定' && read(cleared) === '補登的決定|舊草稿的決定' && read(again) === read(cleared) && cleared.packages[1].derivedShown[1].item === fid(902), `AI 推的畫面清單:合回存 shown、之後的包改寫就少一件、原包重套不變回還沒(實得 ${[first, cleared, again].map(read).join(' / ')})`)
      // 同一個包名再交一份短的:沒寫到的件照留;別包清掉的不會被重套蓋回去;基底的推導拿掉也照留(核對 batch44 必修 1)
      const short = (from, pkg, raw, n) => accumulateAlignment(from, alignmentTable([{ pkg, raw }]), T(n))
      const more = short(first, 'b', { derivedShown: [{ decision: '補登甲', shown: '還沒:字變小', item: fid(901) }, { decision: '補登乙', shown: '還沒:按鈕變矮', item: fid(901) }] }, 2)
      const clearedOne = short(more, 'b', { derivedShown: [{ ...seenRow, pkg: 'b', decision: '補登甲' }] }, 3)
      expect(read(more) === '分隔線撐滿,補登甲,補登乙|舊草稿的決定' && read(clearedOne) === '分隔線撐滿,補登乙|舊草稿的決定', `AI 推的畫面清單:同一個包名再交一份只清一件的 → 只少那一件(實得 ${[more, clearedOne].map(read).join(' / ')})`)
      const other = short(more, 'c', { derivedShown: [{ ...seenRow, pkg: 'b', decision: '補登甲' }] }, 3)
      const resent = [short(other, 'b', { derivedShown: [{ decision: '補登乙', shown: '還沒:按鈕變矮', item: fid(901) }] }, 4), short(other, 'b', { derivedShown: more.packages[1].derivedShown }, 4), short(other, 'a', { basis: [] }, 4)]
      expect(resent.every((table) => read(table).split(/[,|]/).sort().join() === ['分隔線撐滿', '舊草稿的決定', '補登乙'].sort().join()), `AI 推的畫面清單:原包重套,別包清掉的不回來、basis 拿掉的推導照留(實得 ${resent.map(read).join(' / ')})`)
      const listed = new Map([[JSON.stringify(['a', '分隔線撐滿']), true], [JSON.stringify(['a', '舊草稿的決定']), false], [JSON.stringify(['b', '自己的決定']), true]])
      const bad = (rows, basis = []) => derivedShownProblems(rows, { pkg: 'b', listed, itemIds: new Set([fid(901)]), basis, refProblem: (ref) => (ref === '壞的' ? '不在這條分支上' : null) })
      const hiddenRow = { pkg: 'a', decision: '分隔線撐滿', shown: '看不到:已改回短線', ref: 'abc1234' }
      expect(bad([hiddenRow]).length === 0 && bad([{ pkg: 'a', decision: '舊草稿的決定', shown: '看不到:只改內部格式' }]).length === 0, 'derivedShown:還沒 → 看不到帶證據 → 收;本來就沒寫的補寫看不到 → 不用證據')
      expect(bad([{ ...hiddenRow, ref: undefined }])[0]?.includes('要帶 ref') && bad([{ ...hiddenRow, ref: '壞的' }])[0]?.includes('不在這條分支上'), 'derivedShown:還沒 → 看不到沒帶證據、或證據對不上 → 紅')
      expect(bad([hiddenRow, { ...hiddenRow, pkg: 'b', decision: '自己的決定' }])[0]?.includes('不整批蓋章'), 'derivedShown:兩件還沒的寫同一句看不到 → 紅')
      expect(bad([], [{ decision: '自己的決定', kind: 'c', shown: '看不到:只是小地方' }])[0]?.includes('改寫在 derivedShown') && bad([], [{ decision: '自己的決定', kind: 'c', shown: '還沒:字變小' }]).length === 0, '重交的草稿把 basis 的「還沒」直接改成看不到 → 紅')
      const known = listedDerivedKeys(JSON.stringify({ alignments: [{ version: 'v', packages: first.packages }] }), 'v', [{ pkg: 'b', raw: { derivedShown: [{ ...seenRow, decision: '分隔線撐滿了' }, { decision: '補登甲', shown: '還沒:字變小' }] } }])
      expect(known.get(JSON.stringify(['a', '分隔線撐滿'])) === true && known.get(JSON.stringify(['a', '存檔的格式'])) === false && known.get(JSON.stringify(['b', '補登甲'])) === true && !known.has(JSON.stringify(['a', '分隔線撐滿了'])), '合回時的清單:改寫別包的列不算「有這一件」,決定差一個字照樣對不上')
      expect(bad([seenRow]).length === 0, 'derivedShown:對得上清單、帶原話 → 收')
      expect(bad([{ ...seenRow, decision: '分隔線撐滿了' }])[0]?.includes('差一個字就沒清到'), 'derivedShown:決定跟清單差一個字 → 紅')
      expect(bad([{ ...seenRow, quote: undefined }])[0]?.includes('原話'), 'derivedShown:寫看過沒帶原話 → 紅')
      expect(bad([seenRow, { ...seenRow, decision: '舊草稿的決定' }])[0]?.includes('不整批蓋章'), 'derivedShown:兩件寫同一張圖 → 紅')
      expect(bad([{ decision: '補登的決定', shown: '還沒:按鈕變矮' }])[0]?.includes('item'), 'derivedShown:還沒的沒指到項 → 紅')
    }
    const tblSame = alignmentTable([{ pkg: 'a', raw: { goalAlignment: [{ goal: 'G2', verdict: '部分', ref: '還差', item: fid(901) }] } }, { pkg: 'b', raw: { goalAlignment: [{ goal: 'G2', verdict: '違反', ref: '還差', item: fid(901) }] } }])
    expect(tbl.conflicts.length === 1 && tbl.conflicts[0].goal === 'G2' && tblSame.conflicts.length === 0 && tbl.packages[0].basis.c === 1 && tbl.packages[0].consumerImpact.files === 1 && tbl.packages[1].consumerImpact.unmeasured, '包 × 目標:同一個目標兩包指到不同項 → 標出;同一項 → 不標;basis / 使用端讀數照實')
    expect(formatAlignmentTable(tbl, ['G2']).some((line) => line.includes('⚠ G2') && line.includes('只標出、不擋')), '包 × 目標:印出的表點名同目標不同項,寫明只標出、不擋(work-process.md v20)')
    // 同一版逐包累加(BL-707;每一次 --apply 都走,不只 --only):同一版帳本已有先合進來的包那幾列 → 留著、一起判衝突;同一包重套 → 取最新
    const T1 = '2026-01-01T00:00:00.000Z'
    const T2 = '2026-01-02T00:00:00.000Z'
    const onlyB = alignmentTable([{ pkg: 'b', raw: { goalAlignment: [{ goal: 'G2', verdict: '部分', ref: '還差', item: fid(902) }] } }])
    const priorA = { version: '0.0.0-selftest', at: T1, packages: accumulateAlignment(null, alignmentTable([{ pkg: 'a', raw: { goalAlignment: [{ goal: 'G2', verdict: '部分', ref: '還差', item: fid(901) }] } }]), T1).packages }
    const joined = accumulateAlignment(priorA, onlyB, T2)
    expect(joined.packages.map((entry) => entry.pkg).join() === 'a,b' && joined.conflicts.length === 1 && joined.conflicts[0].goal === 'G2' && joined.at === T1 && joined.packages[0].at === T1 && joined.packages[1].at === T2, `包 × 目標累加:先合進來的 a 那一列留著(at 不變)、和這一次的 b 一起判 → G2 衝突;整筆 at 留第一次寫的(實得 ${joined.packages.map((entry) => `${entry.pkg}@${entry.at}`).join()} / 衝突 ${joined.conflicts.length} / at ${joined.at})`)
    const firstWrite = accumulateAlignment(null, onlyB, T2)
    expect(onlyB.conflicts.length === 0 && firstWrite.packages.length === 1 && firstWrite.at === T2 && firstWrite.packages[0].at === T2, '對照:同一版還沒有那一筆 → 只有這一次的包、整筆 at = 這一次;不看帳本裡先合進來的列 → 看不到 G2 衝突')
    const taken = alignmentTable([{ pkg: 'a', raw: { goalAlignment: [{ goal: 'G2', verdict: '部分', ref: '還差', item: 'BL-NEW-1' }] } }, { pkg: 'b', raw: { goalAlignment: [{ goal: 'G2', verdict: '部分', ref: '還差', item: 'BL-NEW-1' }] } }], new Map([['a', new Map([['BL-NEW-1', fid(901)]])], ['b', new Map([['BL-NEW-1', fid(902)]])]]))
    expect(taken.packages[0].items.G2 === fid(901) && taken.conflicts.length === 1, `包 × 目標表:草稿佔號換成取到的號,兩包各自的新項第一號不會被當成同一項(實得 ${JSON.stringify(taken.conflicts)})`)
    const again = accumulateAlignment({ ...priorA, packages: joined.packages }, alignmentTable([{ pkg: 'a', raw: { goalAlignment: [{ goal: 'G2', verdict: '部分', ref: '還差', item: fid(902) }] } }]), T2)
    expect(again.packages.filter((entry) => entry.pkg === 'a').length === 1 && again.packages.find((entry) => entry.pkg === 'a').at === T2 && again.conflicts.length === 0, '包 × 目標累加:同一包再套一次 → 換掉它自己那一列(at 換新)、不重複(改指同一項後衝突消失)')
    // 59 次套用的實況(0.1.0-beta.168):每次一包,舊寫法帳本只剩最後 1 包;累加後每包一列、列照包名排序(交錯套也一樣)
    {
      const one = (pkg) => alignmentTable([{ pkg, raw: { goalAlignment: [{ goal: 'G2', verdict: '滿足', ref: '本包照做' }] } }])
      let acc = null
      for (const [i, pkg] of ['m', 'c', 'x', 'c', 'a'].entries()) acc = { version: '0.0.0-selftest', ...accumulateAlignment(acc, one(pkg), `2026-01-0${i + 1}T00:00:00.000Z`) }
      const legacy = { packages: one('a').packages } // 改前:每次整筆換成那一次的包
      expect(acc.packages.map((entry) => entry.pkg).join() === 'a,c,m,x' && acc.packages.find((entry) => entry.pkg === 'c').at === '2026-01-04T00:00:00.000Z' && legacy.packages.length === 1, `包 × 目標累加:一次一包套 5 次(c 套兩次)→ 4 包各一列、c 取第 2 次;改前寫法只剩 1 包(實得 ${acc.packages.map((entry) => entry.pkg).join()})`)
      // 就地換、不搬家;同版重複筆收成一筆;沒有就接在最後
      const others = [{ version: '0.0.0-old', packages: [] }, { version: '0.0.0-selftest', packages: [] }, { version: '0.0.0-older', packages: [] }]
      const placed = withAlignmentEntry([...others, { version: '0.0.0-selftest', packages: [{ pkg: 'dup' }] }], { version: '0.0.0-selftest', packages: acc.packages })
      expect(placed.map((entry) => entry.version).join() === '0.0.0-old,0.0.0-selftest,0.0.0-older' && placed[1].packages.length === 4 && withAlignmentEntry(others.slice(0, 1), { version: 'v-new' }).at(-1).version === 'v-new', `帳本 alignments:同一版就地換(位置不動、重複筆拿掉);沒有就接在最後(實得 ${placed.map((entry) => entry.version).join()})`)
      expect(priorAlignmentOf({ alignments: [{ version: 'v', n: 1 }, { version: 'v', n: 2 }] }, 'v')?.n === 2 && priorAlignmentOf({}, 'v') === null, 'priorAlignmentOf:同一版取最後一筆(與讀者 alignmentReadings 同一個取法);沒有 = null')
      // 兩條分支各套一次再合併(evidence[1]:168-mp45 與 mp44 修正輪;舊寫法整筆換、搬到最後、at 換新 → 必衝突):
      // 累加寫法兩邊各在自己包名的位置加一列,git merge-file 自動合、兩包都在;對照組用舊寫法 → 有衝突
      const { ledgerText: realText } = await import('../../tools/agent-token-readback.mjs')
      const ledgerText = (alignments) => realText({ schemaVersion: 1, merges: [], alignments })
      const baseEntry = { version: '0.0.0-selftest', at: T1, goals: ['G2'], ...accumulateAlignment(null, alignmentTable([{ pkg: 'a', raw: { goalAlignment: [{ goal: 'G2', verdict: '滿足', ref: '本包照做' }] } }, { pkg: 'm', raw: { goalAlignment: [{ goal: 'G2', verdict: '滿足', ref: '本包照做' }] } }]), T1) }
      const sideNew = (pkg, at) => { const t = accumulateAlignment(baseEntry, one(pkg), at); return withAlignmentEntry([{ version: '0.0.0-older', packages: [] }, baseEntry], { version: baseEntry.version, at: t.at, goals: ['G2'], packages: t.packages, conflicts: t.conflicts }) }
      const sideOld = (pkg, at) => [{ version: '0.0.0-older', packages: [] }, { version: baseEntry.version, at, goals: ['G2'], ...one(pkg) }]
      const mergeFile = (ours, base, theirs) => {
        const dir = mkdtempSync(join(tmpdir(), 'mp-align-merge-'))
        for (const [name, text] of [['o', ours], ['b', base], ['t', theirs]]) writeFileSync(join(dir, name), text)
        const r = spawnSync('git', ['merge-file', '-p', join(dir, 'o'), join(dir, 'b'), join(dir, 't')], { encoding: 'utf8' })
        return { conflicts: r.status, text: r.stdout }
      }
      const baseText = ledgerText([{ version: '0.0.0-older', packages: [] }, baseEntry])
      const merged = mergeFile(ledgerText(sideNew('c', T2)), baseText, ledgerText(sideNew('x', '2026-01-03T00:00:00.000Z')))
      let mergedPkgs = null
      try { mergedPkgs = JSON.parse(merged.text).alignments.find((entry) => entry.version === '0.0.0-selftest').packages.map((entry) => entry.pkg).join() } catch { mergedPkgs = null }
      const mergedOld = mergeFile(ledgerText(sideOld('c', T2)), baseText, ledgerText(sideOld('x', '2026-01-03T00:00:00.000Z')))
      expect(merged.conflicts === 0 && mergedPkgs === 'a,c,m,x' && mergedOld.conflicts > 0, `包 × 目標累加:兩條分支各套一包再 git merge-file → 自動合、a,c,m,x 都在;對照組(改前整筆換)→ ${mergedOld.conflicts} 處衝突(實得 新寫法 ${merged.conflicts} 處 / ${mergedPkgs ?? '合不出 JSON'})`)
    }
    // 判部分 / 違反的列要指到未結項(work-process.md v20「合回點」;alignmentOpenItemProblems)。同目標不同項只標出、不擋:
    // G1… 是大目標,底下本來就有多個不同缺口(0.1.0-beta.167 合回點 8 個目標 8/8 誤擋,逐條比過都是不同缺口);同一個缺口開兩項由新項同族擋
    const doneItem = items.find((it) => it.status === 'done')
    const droppedItem = items.find((it) => it.status === 'dropped')
    const otherOpen = items.find((it) => it.kind === 'engineering' && OPEN.has(it.status) && it.id !== engOpen.id)
    const partialTo = (item, verdict = '部分') => swap({ goal: first, verdict, ref: '還差一塊沒做到', item })
    const aop = (rows, doc = inputs.itemsDoc, idMaps = new Map()) => alignmentOpenItemProblems([{ pkg: 'syn', raw: { goalAlignment: rows } }], doc, idMaps)
    expect(aop(partialTo(doneItem.id)).some((p) => p.includes(`指到 ${doneItem.id},套上草稿後是 done`)) && aop(partialTo(droppedItem.id, '違反')).some((p) => p.includes(`指到 ${droppedItem.id},套上草稿後是 dropped`)), `指到未結項:部分指到 done 項 ${doneItem.id}、違反指到 dropped 項 ${droppedItem.id} → 紅並指名`)
    expect(aop(partialTo(engOpen.id)).length === 0 && aop(swap({ goal: first, verdict: '滿足', ref: '本包照做', item: doneItem.id })).length === 0, `指到未結項(對照):部分指到未結項 ${engOpen.id} → 綠;判滿足的列不管 item`)
    // 佔號取號後(applyDrafts 回傳的 idMaps):新項 done → 紅;同一個佔號新項 open → 綠;familyOf 併進未結項 → 綠
    const phDraft = (extra) => withAlign({ goalAlignment: partialTo('BL-NEW-1'), newItems: [{ ...newBase, id: 'BL-NEW-1', ...extra }] })
    const phCase = (extra) => { const draft = phDraft(extra); const r = run(draft); return { id: r.idMaps?.get('syn')?.get('BL-NEW-1'), problems: alignmentOpenItemProblems([{ pkg: 'syn', raw: draft }], r.doc, r.idMaps) } }
    const phDone = phCase({ notFamily: '不同的判定函式', status: 'done', doneRef: THIS_VERSION_TOKEN })
    const phOpen = phCase({ notFamily: '不同的判定函式' })
    const phFamily = phCase({ familyOf: engOpen.id })
    expect(phDone.id && phDone.problems.some((p) => p.includes(`BL-NEW-1(取號 ${phDone.id}),套上草稿後是 done`)) && phOpen.problems.length === 0 && phFamily.id === engOpen.id && phFamily.problems.length === 0, `指到未結項:佔號 BL-NEW-1 取號 ${phDone.id} 後是 done → 紅;新項 open → 綠;familyOf 併進 ${engOpen.id}(未結)→ 綠`)
    // 端到端(真正本、--dry-run;改前 v20 證據檔的對照組:不同項 exit 1、指到 done / dropped exit 0)
    const applyPkgs = async (pkgs) => {
      pkgs.forEach((entry, i) => writeFileSync(join(mdir, `ga${i}.json`), JSON.stringify(entry.raw)))
      writeFileSync(join(mdir, 'gam.json'), JSON.stringify({ version, sessions: [{ session: 'ffffffff', quotesUnverified: 'selftest:這一段只驗包 × 目標表' }], drafts: pkgs.map((entry, i) => ({ pkg: entry.pkg, path: `ga${i}.json`, localChecksWaiver: 'selftest:只驗包 × 目標表', noReport: 'selftest:只驗包 × 目標表' })) }))
      const said = []
      const code = await runApply({ repo: ROOT, manifestPath: join(mdir, 'gam.json'), dryRun: true, generate: false, verifiedAt: '0000000', recordCheck: RECORDED_STUB, transcriptRoots: [], out: (m) => said.push(m), err: (m) => said.push(m) })
      return { code, said: said.join('\n') }
    }
    let gr = await applyPkgs([{ pkg: 'syn', raw: withAlign({ goalAlignment: partialTo(engOpen.id) }) }, { pkg: 'syn2', raw: withAlign({ goalAlignment: partialTo(otherOpen.id) }) }])
    // 預期的 ⚠ 那一行從真帳本推,逐字比整行:端到端 --apply 會把真帳本同一版已套過的包一起累加(BL-707,下一格驗),真帳本裡同一個目標
    // 已有別包指到項時,那幾包也在同一行、照包名排序(accumulateAlignment)。錨:0.1.0-beta.168 合回點 mpprod 起真帳本 prod→BL-626、
    // wc→BL-NEW-1 都判 G1 部分,舊寫法要 syn 緊接在「⚠ G1:」後面 → CI ce3dfad60 紅,被驗的性質沒壞(M37:拿「帳本這一版剛好沒有別包」代替性質)。
    const priorOnFirst = (priorAlignmentOf(JSON.parse(readText(ROOT, MERGE_POINT_LEDGER_PATH)), version)?.packages ?? [])
      .filter((entry) => entry.pkg !== 'syn' && entry.pkg !== 'syn2' && typeof entry.items?.[first] === 'string')
      .map((entry) => ({ pkg: entry.pkg, item: entry.items[first] }))
    const wantFlag = `⚠ ${first}:${[...priorOnFirst, { pkg: 'syn', item: engOpen.id }, { pkg: 'syn2', item: otherOpen.id }].sort((a, b) => (a.pkg < b.pkg ? -1 : a.pkg > b.pkg ? 1 : 0)).map((x) => `${x.pkg}→${x.item}`).join('、')} —— `
    const flagLine = gr.said.split('\n').find((line) => line.trimStart().startsWith(`⚠ ${first}:`)) ?? ''
    expect(gr.code === 0 && flagLine.trimStart().startsWith(wantFlag) && flagLine.includes('只標出、不擋'), `合回:兩包同一個目標 ${first} 指到不同的未結項 → 表上標 ⚠、不擋(真帳本這一版已指到 ${first} 的包 ${priorOnFirst.length} 個;改前 exit 1;實得 exit ${gr.code}、${flagLine.trim().slice(0, 160) || '沒有 ⚠ 那一行'})`)
    gr = await applyPkgs([{ pkg: 'syn', raw: withAlign({ goalAlignment: partialTo(doneItem.id) }) }])
    expect(gr.code === 1 && gr.said.includes(`指到 ${doneItem.id},套上草稿後是 done`), `合回:部分指到 done 項 → 拒收並指名(改前 exit 0;實得 exit ${gr.code})`)
    gr = await applyPkgs([{ pkg: 'syn', raw: withAlign({ goalAlignment: partialTo(droppedItem.id, '違反') }) }])
    expect(gr.code === 1 && gr.said.includes(`指到 ${droppedItem.id},套上草稿後是 dropped`), `合回:違反指到 dropped 項 → 拒收並指名(改前 exit 0;實得 exit ${gr.code})`)
    gr = await applyPkgs([{ pkg: 'syn', raw: withAlign({ goalAlignment: partialTo(engOpen.id) }) }])
    expect(gr.code === 0, `合回對照:部分指到未結項 → 收(實得 exit ${gr.code})`)
    // 端到端累加(BL-707):真帳本同一版已有的包,這一次只套 syn 也照樣印在表上(改前只有 --only 才讀帳本)
    {
      const realPrior = priorAlignmentOf(JSON.parse(readText(ROOT, MERGE_POINT_LEDGER_PATH)), version)
      const priorPkgs = (realPrior?.packages ?? []).map((entry) => entry.pkg).filter((pkg) => pkg !== 'syn')
      const shown = priorPkgs.filter((pkg) => gr.said.includes(`\n  ${pkg.padEnd(10)} `))
      expect(realPrior ? gr.said.includes('逐包累加') && shown.length === priorPkgs.length : !gr.said.includes('逐包累加'), `合回端到端:真帳本 ${version} 那一筆已有 ${priorPkgs.length} 包(${priorPkgs.join('、') || '無'}),這一次只套 syn → 表上照樣印出那幾包(印出 ${shown.length} 包)`)
    }
    const cd = await checkWith({ ...noReceipt, goalAlignment: partialTo(doneItem.id) })
    expect(cd.code === 1 && cd.said.includes(`指到 ${doneItem.id},套上草稿後是 done`), `交件:部分指到 done 項 → 紅(--check-draft 與 --apply 同一套;實得 exit ${cd.code})`)
    // 正本直接改的分辨(C4):搬段落一起改落地處 → 不算違規;其餘 → 紅
    const landedItem = { id: fid(950), title: 't', quoteCoverage: [{ source: 0, sentence: 's', state: 'landed', landed: [{ at: 'docs/old.md:2', anchor: '規則' }] }] }
    const moveTo = (at) => ({ items: [{ ...landedItem, quoteCoverage: [{ ...landedItem.quoteCoverage[0], landed: [{ at, anchor: '規則' }] }] }] })
    const baseD = { items: [landedItem] }
    let de = itemsDirectEditProblems(baseD, moveTo('docs/new.md:3'), ['docs/old.md', 'docs/new.md', ITEMS_PATH], { oldStillThere: () => false })
    expect(de.problems.length === 0 && de.moved.length === 1, '正本直接改:搬段落(舊落地處的檔這一包有動、舊句已不在)一起改落地處 → 不算違規、記一筆')
    expect(itemsDirectEditProblems(baseD, moveTo('docs/new.md:3'), ['docs/old.md', 'docs/new.md', ITEMS_PATH]).problems.some((p) => p.includes('量不到')), '正本直接改:沒給「舊句還在不在」的讀法 → 紅(量不到不是搬段落)')
    de = itemsDirectEditProblems(baseD, moveTo('docs/new.md:3'), ['docs/new.md', ITEMS_PATH])
    expect(de.problems.some((p) => p.includes('不是搬段落')), '正本直接改:舊落地處的檔沒動卻改落地處 → 紅')
    de = itemsDirectEditProblems(baseD, { items: [{ ...landedItem, title: '改了標題' }] }, [ITEMS_PATH])
    expect(de.problems.some((p) => p.includes('落地處以外的欄位')) && itemsDirectEditProblems(baseD, { items: [landedItem, { id: fid(951) }] }, [ITEMS_PATH]).problems.some((p) => p.includes('直接新增')), '正本直接改:改標題、直接新增項 → 紅')
    // 落地處逐處判(landingMoveProblems;正本直接改與 --apply-landing 同一支,0.1.0-beta.167 規格核對第二輪 (f) 的 9 格)
    {
      const L = (at, anchor) => ({ at, anchor })
      const covRow = (landed) => ({ source: 0, sentence: 's', state: 'landed', reason: 'r', landed })
      const unitDoc = (landed) => ({ items: [{ id: fid(960), title: 't', quoteCoverage: [covRow(landed)] }] })
      const base3 = [L('a/moved.md:3', '舊句'), L('b/same.md:5', '不動句'), L('c/same.md:7', '不動句二')]
      const gone = (sentences) => (landing) => !sentences.includes(landing.anchor) // oldStillThere:列出的句子已搬走,其餘還在原檔
      const cases = [
        ['(1) 只搬一處(a 有動、舊句不在),b、c 原封', [L('a/moved.md:4', '新句'), base3[1], base3[2]], ['a/moved.md'], gone(['舊句']), true],
        ['(2) 搬 a、b 只改行號(b 沒動)', [L('a/moved.md:4', '新句'), L('b/same.md:6', '不動句'), base3[2]], ['a/moved.md'], gone(['舊句']), false],
        ['(3) a 不變、改 b 的錨點(b 沒動)', [base3[0], L('b/same.md:5', '改寫'), base3[2]], [], gone([]), false],
        ['(4) 三處都搬、三檔都動', [L('a/moved.md:4', 'x'), L('b/same.md:6', 'y'), L('c/same.md:8', 'z')], ['a/moved.md', 'b/same.md', 'c/same.md'], gone(['舊句', '不動句', '不動句二']), true],
        ['(5) 搬 a、拿掉 c(c 沒動)', [L('a/moved.md:4', '新句'), base3[1]], ['a/moved.md'], gone(['舊句']), false],
        ['(6) 搬 a、另新增 d', [L('a/moved.md:4', '新句'), base3[1], base3[2], L('d/new.md:1', '新增')], ['a/moved.md', 'd/new.md'], gone(['舊句']), false],
        ['(7) 搬 a、b c 調換順序', [L('a/moved.md:4', '新句'), base3[2], base3[1]], ['a/moved.md'], gone(['舊句']), true],
        ['(8) a 有動但舊句還在 a、改指 a 另一句', [L('a/moved.md:9', '另一句'), base3[1], base3[2]], ['a/moved.md'], gone([]), false],
      ]
      for (const [label, landed, files, still, green] of cases) {
        const direct = itemsDirectEditProblems(unitDoc(base3), unitDoc(landed), [...files, ITEMS_PATH], { oldStillThere: still })
        expect((direct.problems.length === 0) === green, `落地處逐處判 ${label} → 正本直接改${green ? '綠' : '紅'}(實得 ${direct.problems.length ? direct.problems[0].slice(0, 90) : '綠'})`)
        const applied = landingUpdates(unitDoc(base3), { backlog: [{ id: fid(960), quoteCoverage: [covRow(landed)] }] }, { oldStillThere: still, changed: [...files, ITEMS_PATH] })
        expect((applied.changes.length === 1) === green, `落地處逐處判 ${label} → --apply-landing ${green ? '套' : '不套'}(與正本直接改同一判定;實得 ${applied.changes.length ? '套' : applied.left.map((l) => l.why.slice(0, 60)).join('|')})`)
      }
      const two = [L('a/moved.md:3', '舊句'), L('b/same.md:5', '不動句')]
      const nine = landingUpdates(unitDoc(two), { backlog: [{ id: fid(960), quoteCoverage: [covRow([L('a/moved.md:4', '新句'), L('b/same.md:5', '把 b 換成別句')])] }] }, { oldStillThere: gone(['舊句']), changed: ['a/moved.md', 'b/same.md'] })
      expect(nine.changes.length === 0 && nine.left.some((l) => l.why.includes('b/same.md:5') && l.why.includes('還在')), '落地處逐處判 (9) --apply-landing:a 真搬、b 句子還在原檔卻改成別句 → 這一列不套,指名 b(原本整列 every 判 → 照套)')
      expect(landingMoveProblems(base3, [L('a/moved.md:4', '新句'), base3[1], base3[2]], { changed: null, oldStillThere: gone(['舊句']) }).some((p) => p.includes('量不到')) && landingMoveProblems(base3, [L('a/moved.md:4', '新句'), base3[1], base3[2]], { changed: ['a/moved.md'] }).some((p) => p.includes('量不到')), '落地處逐處判:改動清單或「舊句還在不在」量不到 → 紅(量不到不是搬)')
    }
    // 目標缺口表手段引用遷移成錨點(meansRefReplace)
    const firstMean = coverageNow.blocks.flatMap((block) => block.components ?? []).flatMap((component) => component.means ?? [])[0]
    const meanPath = firstMean.ref.split(':')[0]
    const mr = run(withAlign({ meansRefReplace: [{ from: firstMean.ref, to: `${firstMean.ref} 「selftest 句子」` }] }))
    expect(mr.coverageText.includes(`"${firstMean.ref} 「selftest 句子」"`) && !mr.problems.some((p) => p.includes('meansRefReplace')), 'meansRefReplace:恰好相等的 ref 換成 檔 「句」')
    expect(has(run(withAlign({ meansRefReplace: [{ from: 'nope.md:1', to: 'nope.md:1 「x」' }] })), '不是任何手段的 ref') && has(run(withAlign({ meansRefReplace: [{ from: firstMean.ref, to: `other/${meanPath} 「x」` }] })), '同一個檔'), 'meansRefReplace:from 不存在 → 紅;to 換了檔 → 紅')
    const nested = run(withAlign({ meansRefReplace: [{ from: firstMean.ref, to: `${firstMean.ref} 「句子裡有「巢狀」引號」` }] }))
    expect(nested.coverageText.includes('句子裡有「巢狀」引號') && !nested.problems.some((p) => p.includes('meansRefReplace')) && has(run(withAlign({ meansRefReplace: [{ from: firstMean.ref, to: `${meanPath}.bak 「x」` }] })), '同一個檔'), 'meansRefReplace:句子裡有巢狀「」照收(同 parseAnchoredRef);檔名只是前綴相同 → 紅')
    // 缺口表過時說明換句(coverageTextReplace;BL-518)
    const textGap = coverageNow.gaps[0], textFrom = textGap.plain.slice(0, 12)
    const tr = run(withAlign({ coverageTextReplace: [{ in: textGap.id, from: textFrom, to: '夾具:換過的說明' }] }))
    expect(JSON.parse(tr.coverageText).gaps[0].plain === `夾具:換過的說明${textGap.plain.slice(12)}` && !has(tr, 'coverageTextReplace'), 'coverageTextReplace:只換那一個缺口的那一句')
    // 換成的字裡有佔號:自己這份草稿取到號的 → 換成正式編號、正本不留佔號;不是自己的 → 紅
    const textItem = { id: 'BL-NEW-1', oldIds: [], title: 'selftest 新項:說明裡提到', kind: 'engineering', rootCause: 'selftest-merge-point-text-placeholder', status: 'open', valueGate: 'recordOnly', orderReason: `排 ${version}`, suggestion: 'selftest 建議一句', evidence: ['selftest 證據一句'], notFamily: 'selftest 合成項,不碰任何檔' }
    const textRun = run(withAlign({ newItems: [textItem], coverageTextReplace: [{ in: textGap.id, from: textFrom, to: '夾具:接手 BL-NEW-1' }] }))
    const textId = textRun.idLog?.find((line) => line.startsWith('syn BL-NEW-1 → '))?.split(' → ')[1]
    expect(textId && JSON.parse(textRun.coverageText).gaps[0].plain.startsWith(`夾具:接手 ${textId}`) && !textRun.coverageText.includes('BL-NEW-1'), `coverageTextReplace:換成的字裡有佔號 → 換成取到的號(實得 ${JSON.parse(textRun.coverageText).gaps[0].plain.slice(0, 20)})`)
    expect(has(run(withAlign({ coverageTextReplace: [{ in: textGap.id, from: textFrom, to: '夾具:接手 BL-NEW-7' }] })), '不是這份草稿取到號'), 'coverageTextReplace:佔號不是這份草稿的 → 紅')
    expect(has(run(withAlign({ coverageTextReplace: [{ in: textGap.id, from: '這句不在缺口說明裡', to: '夾具:換過的說明' }] })), '不是恰好出現一次') && has(run(withAlign({ coverageTextReplace: [{ in: 'G-99999', from: textFrom, to: '夾具:換過的說明' }] })), '正本沒有這個缺口'), 'coverageTextReplace:from 找不到、或 id 不存在 → 紅')
    // 拿掉頂層已退場欄位(coverageFieldRemove;0.1.0-beta.168 BL-753 ①):正本合回前後都要能跑 —— 正本沒有那一欄時先塞回一行再判
    {
      const lines = inputs.coverageText.split('\n')
      const withField = 'reviewerModel' in coverageNow ? inputs.coverageText : [lines[0], '  "reviewerModel": "selftest-model",', ...lines.slice(1)].join('\n')
      // 正本裡錨在 goal-coverage.json「reviewerModel」的落地先拿掉(這幾格只驗就地刪欄;錨點那一面在下面另做兩面,不綁正本現在有沒有人錨它)
      const unanchored = structuredClone(inputs.itemsDoc)
      const unitsOf = (doc) => doc.items.flatMap((it) => (it.quoteCoverage ?? []).flatMap((row) => [row, ...(row.parts ?? [])]))
      for (const u of unitsOf(unanchored)) if (Array.isArray(u.landed)) u.landed = u.landed.filter((l) => !(String(l.at).startsWith(`${GOAL_COVERAGE_PATH}:`) && String(l.anchor).includes('reviewerModel')))
      const rmOn = (coverageText, raw, coverageSchema = base.coverageSchema, itemsDoc = unanchored) => applyDrafts({ ...base, itemsDoc, coverageText, coverageSchema, drafts: [{ pkg: 'syn', raw: structuredClone(withAlign(raw)) }] })
      const removed = rmOn(withField, { coverageFieldRemove: ['reviewerModel'] })
      const want = JSON.parse(withField); delete want.reviewerModel
      expect(!removed.problems.length && isDeepStrictEqual(JSON.parse(removed.coverageText), want) && removed.coverageText.split('\n').length === withField.split('\n').length - 1, `coverageFieldRemove:已退場的 reviewerModel → 就地刪那一行、其餘不變、綠(實得 ${removed.problems.slice(0, 1).join('') || '綠'})`)
      expect(rmOn(removed.coverageText, { coverageFieldRemove: ['reviewerModel'] }).logs.some((line) => line.includes('已套過')), 'coverageFieldRemove:正本已經沒有那一欄 → 已套過')
      expect(has(rmOn(withField, { coverageFieldRemove: ['goalLimit'] }), '沒把這一欄標 deprecated'), 'coverageFieldRemove:還在 required 的欄(goalLimit)→ 紅,不准拿掉')
      const notRetired = structuredClone(base.coverageSchema); delete notRetired.properties.reviewerModel.deprecated
      expect(has(rmOn(withField, { coverageFieldRemove: ['reviewerModel'] }, notRetired), '沒把這一欄標 deprecated'), 'coverageFieldRemove:schema 沒標 deprecated → 紅(兩面:同一欄標了才准)')
      expect(rmOn(inputs.coverageText, {}, base.coverageSchema, inputs.itemsDoc).problems.length === run(withAlign({})).problems.length, 'coverageFieldRemove:沒寫這個操作 → 正本不動(對照組)')
      // 套用後的錨點讀套用後的缺口表(規格核對必修 2):某一列錨在被拿掉的那一欄 → 紅;同一列錨在別處 → 綠
      const anchoredDoc = structuredClone(unanchored)
      const row = unitsOf(anchoredDoc).find((u) => u.state === 'landed' && Array.isArray(u.landed) && u.landed.length)
      expect(Boolean(row), '對照組前提:正本有一段已落地的覆蓋列')
      if (row) {
        row.landed.push({ at: `${GOAL_COVERAGE_PATH}:2`, anchor: 'reviewerModel' })
        const lost = rmOn(withField, { coverageFieldRemove: ['reviewerModel'] }, base.coverageSchema, anchoredDoc)
        expect(lost.problems.some((p) => p.includes('套用後才有的問題') && p.includes('錨點「reviewerModel」')), `coverageFieldRemove:有一列錨在拿掉的那一欄 → 紅(實得 ${lost.problems.slice(0, 1).join('') || '綠'})`)
        expect(!rmOn(withField, {}, base.coverageSchema, anchoredDoc).problems.some((p) => p.includes('錨點「reviewerModel」')), '對照組:同一份(有那個錨點)、不拿掉欄位 → 不紅')
        row.landed[row.landed.length - 1] = { at: `${GOAL_COVERAGE_PATH}:2`, anchor: '"goals"' }
        expect(!rmOn(withField, { coverageFieldRemove: ['reviewerModel'] }, base.coverageSchema, anchoredDoc).problems.length, '對照組:錨點不在拿掉的那一欄 → 綠')
        // 錨在變更帳本 / 待辦正本自己的列(BL-779):這兩份也是草稿改的,一樣要讀套用後的
        const lastEntry = JSON.parse(base.ledgerText).releases[version].changes.find((x) => x?.id)
        const titled = anchoredDoc.items.find((it) => it.kind === 'engineering' && OPEN.has(it.status) && it.title.length > 12 && !/["\\]/.test(it.title) && JSON.stringify(anchoredDoc).split(it.title).length === 2)
        const selfAnchored = (path, anchor, raw) => {
          row.landed[row.landed.length - 1] = { at: `${path}:1`, anchor }
          return applyDrafts({ ...base, itemsDoc: anchoredDoc, drafts: [{ pkg: 'self', raw }] }).problems.filter((p) => p.includes('套用後才有的問題') && p.includes(`錨點「${anchor}」`)) // 只數這一列的:真的待辦也可能錨在同一條帳上
        }
        const ledgerAnchor = `"id":${JSON.stringify(lastEntry.id)}`
        const titleAnchor = `"title": ${JSON.stringify(titled.title)}`
        expect(selfAnchored(LEDGER_PATH, ledgerAnchor, { dsChangesRemove: [{ section: 'changes', id: lastEntry.id, reason: 'selftest:這一版不出貨' }] }).length === 1 && !selfAnchored(LEDGER_PATH, ledgerAnchor, {}).length, '錨在變更帳本的一條、草稿拿掉那一條 → 紅;沒拿掉 → 綠')
        expect(selfAnchored(ITEMS_PATH, titleAnchor, { backlog: [{ id: titled.id, title: 'selftest:換過的題目,原來那一句不在了' }] }).length === 1 && !selfAnchored(ITEMS_PATH, titleAnchor, {}).length, '錨在待辦正本的一個題目、草稿換掉題目 → 紅;沒換 → 綠')
      }
    }
    // 目標句整列取代 / 塊引文整組取代(goalRowReplace / blockQuotesReplace;0.1.0-beta.167 quotes 包):也出自指到這份草稿才登記的原話 → 只能同一次合回套
    const holder =items.find((it) => (it.kind === 'consumer-report' || it.kind === 'engineering') && OPEN.has(it.status) && (it.source ?? []).length)
    const g1 = coverageNow.goals.find((goal) => goal.id === 'G1')
    expect(Boolean(holder && g1), `對照組前提:正本有帶 source 的未結工程 / 下游回報項(${holder?.id})、goals 有 G1`)
    if (holder && g1) {
      const said = 'selftest 合回才登記的一則原話,意思同 G1'
      const newRef = `${holder.id} source[${holder.source.length}]`
      const addSource = { id: holder.id, sourceAdd: [{ date: '2026-12-16', quote: said, ref: 'selftest', goal: 'G1' }], quoteCoverage: coverageWith(holder, [{ date: '2026-12-16', quote: said, ref: 'selftest' }]) }
      const g1Row = { ...g1, alsoFrom: [...(g1.alsoFrom ?? []), { from: newRef, text: said, same: 'selftest:同一句' }] }
      const without = run(withAlign({ backlog: [addSource] }))
      expect(has(without, 'G1'), `goalRowReplace:原話判 G1、G1 那一列沒列它 → 紅(實得 ${without.problems.filter((p) => p.includes('G1')).slice(0, 1).join('') || '綠'})`)
      const withRow = run(withAlign({ backlog: [addSource], goalRowReplace: [g1Row] }))
      expect(!withRow.problems.length && JSON.parse(withRow.coverageText).goals.find((goal) => goal.id === 'G1').alsoFrom.some((entry) => entry.from === newRef), `goalRowReplace:同一份草稿登記原話 + 整列取代 G1 → 綠、套上去(實得 ${withRow.problems.slice(0, 2).join(' | ')})`)
      expect(has(run(withAlign({ backlog: [addSource], goalRowReplace: [{ ...g1Row, alsoFrom: [...(g1.alsoFrom ?? []), { from: newRef, text: 'selftest 不是逐字的一句', same: 'selftest:同一句' }] }] })), newRef), 'goalRowReplace:也出自的字不是那一則的逐字片段 → 紅(同一套 goalCoverageProblems)')
      expect(has(run(withAlign({ goalRowReplace: [{ ...g1, id: 'G99' }] })), 'goals 沒有這一列'), 'goalRowReplace:取代不存在的列 → 紅(新目標句不走這裡)')
      const speed = coverageNow.blocks.find((block) => (block.quotes ?? []).some((quote) => quote.goal === 'G1'))
      const bq = (quotes) => run(withAlign({ blockQuotesReplace: [{ block: speed.id, quotes }] }))
      expect(!bq(speed.quotes.filter((quote) => quote.goal !== 'G1').concat(speed.quotes.filter((quote) => quote.goal === 'G1'))).problems.length, 'blockQuotesReplace:換成同一組(順序不同)→ 綠')
      expect(bq(speed.quotes.map((quote) => (quote.goal === 'G1' ? { ...quote, text: 'selftest 不在目標句裡' } : quote))).problems.length > 0, 'blockQuotesReplace:塊引文不是目標句的逐字片段 → 紅(同一套判定)')
    }
    // 缺口列的接手待辦整組取代(gapBacklogReplace;0.1.0-beta.168):新開的項對到沒手段的組成 → 要進那個組成的缺口;分支上指不到佔號,只能草稿交、合回套
    const bare = coverageNow.blocks.flatMap((block) => (block.components ?? []).filter((component) => !component.means?.length && (component.gaps ?? []).length).map((component) => ({ block: block.id, component: component.id, gap: component.gaps[0] })))[0]
    const bareGap = bare && coverageNow.gaps.find((entry) => entry.id === bare.gap)
    expect(Boolean(bareGap), `對照組前提:缺口表有沒手段、掛著缺口的組成(${bare?.component} / ${bare?.gap})`)
    if (bareGap) {
      const joiner = { id: 'BL-NEW-1', oldIds: [], title: 'selftest 新項:進缺口', kind: 'engineering', rootCause: 'selftest-merge-point-gap-backlog', status: 'open', valueGate: '②', goalLink: { block: bare.block, component: bare.component }, suggestion: 'selftest 建議一句', evidence: ['selftest 證據一句'], notFamily: 'selftest 合成項,不碰任何檔' }
      const gb = (swap) => run(withAlign({ newItems: [joiner], ...(swap ? { gapBacklogReplace: swap } : {}) }))
      const without = gb(null)
      expect(has(without, '要進缺口表'), `gapBacklogReplace:新項對到沒手段的組成、沒進缺口 → 紅(實得 ${without.problems.slice(0, 1).join('') || '綠'})`)
      const joined = gb([{ gap: bareGap.id, backlog: [...bareGap.backlog, 'BL-NEW-1'] }])
      const joinedId = joined.idLog?.find((line) => line.startsWith('syn BL-NEW-1 → '))?.split(' → ')[1]
      const joinedGap = JSON.parse(joined.coverageText).gaps.find((entry) => entry.id === bareGap.id)
      expect(!joined.problems.length && joinedId && isDeepStrictEqual(joinedGap.backlog, [...bareGap.backlog, joinedId]) && !joined.coverageText.includes('BL-NEW-1'), `gapBacklogReplace:同一份草稿把佔號放進 ${bareGap.id} → 綠、套上去換成 ${joinedId}(實得 ${joined.problems.slice(0, 2).join(' | ')})`)
      expect(has(gb([{ gap: 'G-999', backlog: ['BL-NEW-1'] }]), 'gaps 沒有這個缺口'), 'gapBacklogReplace:缺口不存在 → 紅(新缺口不走這裡)')
      expect(has(gb([{ gap: bareGap.id, backlog: [...bareGap.backlog, 'BL-NEW-7'] }]), '不是這份草稿取到號'), 'gapBacklogReplace:佔號不是這份草稿的 → 紅')
      const doneItem = items.find((it) => it.status === 'done')
      expect(has(gb([{ gap: bareGap.id, backlog: [...bareGap.backlog, 'BL-NEW-1', doneItem.id] }]), `指向 ${doneItem.id}`), `gapBacklogReplace:換進已 done 的 ${doneItem.id} → 紅(同一套缺口表判定)`)
      // 緊湊排版(正本 G-33 / G-34 那種 {"id":"G-34",…,"backlog":["BL-576"],…}):同一列改寫成緊湊的,也要就地換、換完仍緊湊、其他行逐字不變
      const covLines = inputs.coverageText.split('\n')
      const gapLine = covLines.findIndex((line) => [`"id": ${JSON.stringify(bareGap.id)}`, `"id":${JSON.stringify(bareGap.id)}`].some((needle) => line.includes(needle)))
      const compactLine = covLines[gapLine].replace(/\{.*\}/, () => JSON.stringify(bareGap))
      const withGapLine = (line) => covLines.map((entry, index) => (index === gapLine ? line : entry)).join('\n')
      expect(isDeepStrictEqual(JSON.parse(withGapLine(compactLine)), coverageNow) && compactLine.includes(`"backlog":${JSON.stringify(bareGap.backlog)}`), `對照組前提:${bareGap.id} 那一列改寫成緊湊排版,解析結果不變`)
      const gbOn = (line, swap) => applyDrafts({ ...base, coverageText: withGapLine(line), drafts: [{ pkg: 'syn', raw: structuredClone(withAlign({ newItems: [joiner], gapBacklogReplace: swap })) }] })
      const compact = gbOn(compactLine, [{ gap: bareGap.id, backlog: [...bareGap.backlog, 'BL-NEW-1'] }])
      const compactId = compact.idLog?.find((line) => line.startsWith('syn BL-NEW-1 → '))?.split(' → ')[1]
      const compactOut = compact.coverageText?.split('\n') ?? []
      const compactWant = compactLine.replace(`"backlog":${JSON.stringify(bareGap.backlog)}`, () => `"backlog":${JSON.stringify([...bareGap.backlog, compactId])}`)
      expect(!compact.problems.length && compactId && compactOut.length === covLines.length && compactOut[gapLine] === compactWant && compactOut.every((line, index) => index === gapLine || line === covLines[index]), `gapBacklogReplace:緊湊排版的 ${bareGap.id} → 綠、就地換成緊湊的 "backlog":[…,"${compactId}"]、其他行逐字不變(實得 ${compact.problems.slice(0, 2).join(' | ') || compactOut[gapLine]?.slice(-80)})`)
      // 同一行出現兩次(重複鍵,JSON 合法、解析結果不變):兩處都緊湊、一處緊湊一處帶空格 → 仍紅,不挑一處換
      const twice = (extra) => gbOn(compactLine.replace(/\}(?=[^}]*$)/, () => `,${extra}}`), [{ gap: bareGap.id, backlog: [...bareGap.backlog, 'BL-NEW-1'] }])
      const twiceCompact = twice(`"backlog":${JSON.stringify(bareGap.backlog)}`)
      const twiceMixed = twice(`"backlog": ${JSON.stringify(bareGap.backlog).replace(/","/g, '", "')}`)
      expect(has(twiceCompact, '不是一行一列、backlog 一行的排版') && has(twiceMixed, '不是一行一列、backlog 一行的排版'), `gapBacklogReplace:同一行 backlog 出現兩次(緊湊 ×2、緊湊 + 帶空格)→ 仍紅「不就地換」(實得 ${twiceCompact.problems.slice(0, 1).join('') || '綠'} | ${twiceMixed.problems.slice(0, 1).join('') || '綠'})`)
    }
  }
  cr = await checkWith({ ...goodCd, localChecks: buildReceipt({ base: rootHead, head: rootHead, dirty: false, files: 1, results: okRun, exitCode: 0 }) }, hookBindingProblems.bind(null, dir))
  expect(cr.code === 1 && cr.said.includes(`syn 工作樹:`) && cr.said.includes(HOOK_SETUP_COMMAND), `交件:同一份合格草稿,工作樹沒接上 commit 前檢查 → 拒收並給指令(實得 exit ${cr.code})`)
  // 工作樹的 commit 前檢查(BL-552):臨時 repo 是 git init 出來的,跟 git clone 開的副本一樣沒有 core.hooksPath
  const hooked = () => hookBindingProblems(dir)
  expect(hooked().length === 1 && hooked()[0].includes('沒設') && hooked()[0].includes(HOOK_SETUP_COMMAND), `沒設 core.hooksPath(git clone 開的副本)→ 紅,給 setup 指令(實得 ${hooked().join(' | ')})`)
  g('config', 'core.hooksPath', '.husky')
  expect(!existsSync(join(dir, '.husky', 'pre-commit')) && hooked().length === 1 && hooked()[0].includes('.husky/pre-commit 不在') && !hooked()[0].includes('應為 .husky'), `core.hooksPath = .husky 但 .husky/pre-commit 不在 → 紅並指名檔不在,不印「= .husky,應為 .husky」(實得 ${hooked().join(' | ')})`)
  g('config', '--unset', 'core.hooksPath')
  write({ '.husky/pre-commit': '#!/usr/bin/env sh\nexit 0\n' })
  g('config', 'core.hooksPath', '/dev/null')
  expect(hooked().length === 1 && hooked()[0].includes('/dev/null'), `core.hooksPath 指到別處(/dev/null)→ 紅並印出現值(實得 ${hooked().join(' | ')})`)
  g('config', 'core.hooksPath', '.husky')
  expect(hooked().length === 0, `core.hooksPath = .husky、.husky/pre-commit 在 → 收(實得 ${hooked().join(' | ')})`)
  g('config', '--unset', 'core.hooksPath')
  expect(hooked().length === 1, '對照:拿掉設定 → 回到紅')
  // 開副本(S6):從臨時 repo clone,setup 一步換成替身(真的 setup 驗的是 repo 自己那份 .husky/pre-commit;它的兩面在 test-setup-governance-hooks.mjs),
  // 讀回用同一個 hookBindingProblems
  g('commit', '-q', '-m', 'husky')
  const huskyBranch = g('rev-parse', '--abbrev-ref', 'HEAD')
  const nmSource = mkdtempSync(join(tmpdir(), 'merge-point-nm-'))
  mkdirSync(join(nmSource, 'node_modules', 'pkg'), { recursive: true }); writeFileSync(join(nmSource, 'node_modules', 'pkg', 'index.js'), 'x')
  mkdirSync(join(nmSource, 'scripts', 'data', 'node_modules'), { recursive: true })
  mkdirSync(join(nmSource, 'nowhere', 'node_modules'), { recursive: true })
  const copyRoot = mkdtempSync(join(tmpdir(), 'merge-point-copies-'))
  // BL-622:來源只有 refs/remotes/origin/main、沒有本地 main(整合副本 pkg/<版號> 的形狀)—— clone 不會把它搬過去
  const huskyHead = g('rev-parse', 'HEAD')
  g('update-ref', 'refs/remotes/origin/main', huskyHead)
  const open = (name, setupHooks) => { const said = []; const code = runOpenCopy({ dir: join(copyRoot, name), from: dir, branch: `pkg/t-${name}`, base: `origin/${huskyBranch}`, nodeModulesFrom: nmSource, setupHooks, out: (m) => said.push(m), err: (m) => said.push(m) }); return { code, said: said.join('\n'), target: join(copyRoot, name) } }
  let oc = open('ok', (target) => { git(target, ['config', 'core.hooksPath', '.husky']) })
  expect(oc.code === 0 && hookBindingProblems(oc.target).length === 0 && git(oc.target, ['branch', '--show-current']).out.trim() === 'pkg/t-ok', `開副本:setup 接上 → exit 0、分支開好、讀回收(實得 exit ${oc.code}:${oc.said})`)
  expect(existsSync(join(oc.target, 'node_modules', 'pkg', 'index.js')) && existsSync(join(oc.target, 'scripts', 'data', 'node_modules')) && !existsSync(join(oc.target, 'nowhere')), '開副本:照搬 node_modules(副本沒有上層資料夾的那份不搬)')
  {
    // BL-622 兩面:開好的副本有 origin/main = 來源 main 與基底的 merge-base,verifiedAt 照它取;拿掉參照(舊版開的副本)→ 儀器失效、不退到 HEAD
    const pinnedMain = git(oc.target, ['rev-parse', '--verify', '-q', 'refs/remotes/origin/main']).out.trim()
    expect(pinnedMain === huskyHead && defaultVerifiedAt(oc.target).ref === 'origin/main' && oc.said.includes(`origin/main = ${huskyHead.slice(0, 9)}`), `開副本:來源只有 refs/remotes/origin/main → 副本補上 origin/main(實得 ${pinnedMain || '沒有'}),verifiedAt 照它取`)
    // BL-668 兩面:開副本記下派工時的基底;交件基底 = 它 → 不印;換到之後的 commit → 印提醒並寫在它之後幾個;沒有紀錄 → 量不到那一句
    const recorded = git(oc.target, ['config', '--local', '--get', DISPATCH_BASE_KEY]).out.trim()
    expect(recorded === git(oc.target, ['rev-parse', 'HEAD']).out.trim() && dispatchBaseNotice(oc.target, recorded) === null, `開副本記下派工時的基底(git config ${DISPATCH_BASE_KEY} = ${recorded.slice(0, 9) || '沒有'});交件基底沒換 → 不印`)
    // 副本是 git clone 開的,clone 不帶來源的 --local 設定(user.name / user.email):CI runner 沒有全域身分,不帶 -c 這一筆 commit 會失敗、
    // HEAD 不動,交件基底 = 派工基底而「沒印」(0.1.0-beta.168 CI 225845b50 起紅、本機有全域身分而綠)。身分照本檔其他臨時 repo 用 -c 帶,
    // 而且 commit 沒成、HEAD 沒動就當量具壞了,不拿來判提醒有沒有印(M37「沒觀察到 ≠ 沒發生」)。
    const pkgCommit = git(oc.target, ['-c', 'user.name=selftest', '-c', 'user.email=selftest@example.invalid', '-c', 'commit.gpgsign=false', 'commit', '-q', '--allow-empty', '-m', 'pkg commit'])
    const laterBase = git(oc.target, ['rev-parse', 'HEAD']).out.trim()
    expect(pkgCommit.ok && laterBase !== recorded, `量具前提:副本裡多一個 commit(不靠全域 git 身分;實得 ${pkgCommit.ok ? 'commit 成功' : `commit 失敗:${pkgCommit.err.trim().split('\n')[0]}`}、HEAD ${laterBase === recorded ? '沒動' : '動了'})`)
    const moved = dispatchBaseNotice(oc.target, laterBase) ?? ''
    expect(moved.includes(`不是派工時的基底 ${recorded.slice(0, 9)}`) && moved.includes('在它之後 1 個 commit') && moved.includes('由協調者判'), `交件基底換到之後的 commit → 印提醒(實得 ${moved || '沒印'})`)
    expect((dispatchBaseNotice(dir, laterBase) ?? '').includes('沒有派工時基底的紀錄'), '沒有紀錄的工作樹(不是 --open-copy 開的)→ 量不到那一句,不是沒換')
    git(oc.target, ['update-ref', '-d', 'refs/remotes/origin/main'])
    let thrown = null
    try { defaultVerifiedAt(oc.target) } catch (e) { thrown = e }
    expect(thrown instanceof InstrumentError && thrown.message.includes('refs/remotes/origin/main') && thrown.message.includes('不退到 HEAD'), `沒有 origin/main 的副本 → 儀器失效並說怎麼補(舊版靜默取 HEAD = 包自己的 commit,R3 紅;實得 ${thrown?.message ?? '沒丟'})`)
    // 來源的 main 比基底新(整合分支開出後 main 又進了 hotfix):origin/main 取 merge-base(基底的祖先),不是 main 尖端
    const ahead = mkdtempSync(join(tmpdir(), 'merge-point-ahead-'))
    const ga = (...a) => { const r = git(ahead, a); if (!r.ok) throw new Error(`git ${a.join(' ')}:${r.err}`); return r.out.trim() }
    ga('init', '-q'); ga('config', 'user.email', 'selftest@example.invalid'); ga('config', 'user.name', 'selftest'); ga('commit', '-q', '--allow-empty', '-m', 'root')
    const forkPoint = ga('rev-parse', 'HEAD')
    ga('switch', '-q', '-c', 'pkg/b999'); ga('commit', '-q', '--allow-empty', '-m', 'integration')
    ga('update-ref', 'refs/remotes/origin/main', forkPoint)
    ga('switch', '-q', '--detach', forkPoint); ga('commit', '-q', '--allow-empty', '-m', 'hotfix on main')
    ga('update-ref', 'refs/remotes/origin/main', ga('rev-parse', 'HEAD')); ga('switch', '-q', 'pkg/b999')
    // 改成「看不到」的證據:在這條上 → 收;別條的 commit 才說不在這條分支上;沒有的 commit 說讀不到,不讓人往分支的方向查
    const hiddenRef = hiddenRefProblem(ahead, () => null), otherTip = ga('rev-parse', 'refs/remotes/origin/main'), missing = 'f'.repeat(40)
    const refSaid = [forkPoint, otherTip, missing].map(hiddenRef)
    expect(refSaid[0] === null && refSaid[1]?.includes('不在這條分支上') && refSaid[2]?.includes('讀不到 commit') && !refSaid[2].includes('不在這條分支上'), `「看不到」的證據:讀不到 commit 要說讀不到,不說不在分支上(實得 ${JSON.stringify(refSaid)})`)
    const said = []
    const code = runOpenCopy({ dir: join(copyRoot, 'ahead'), from: ahead, branch: 'pkg/t-ahead', base: 'origin/pkg/b999', setupHooks: (target) => { git(target, ['config', 'core.hooksPath', '.husky']) }, out: (m) => said.push(m), err: (m) => said.push(m) })
    const aheadMain = git(join(copyRoot, 'ahead'), ['rev-parse', '--verify', '-q', 'refs/remotes/origin/main']).out.trim()
    expect(aheadMain === forkPoint, `開副本:來源 main 比基底新 → origin/main 取 merge-base(實得 ${aheadMain.slice(0, 9)}、要 ${forkPoint.slice(0, 9)};exit ${code};${said.join(' | ')})`)
    // 來源沒有任何 main → exit 1 並指名(不默默開一個交件時量不到 verifiedAt 的副本)
    const bare = mkdtempSync(join(tmpdir(), 'merge-point-nomain-'))
    const gb = (...a) => { const r = git(bare, a); if (!r.ok) throw new Error(`git ${a.join(' ')}:${r.err}`); return r.out.trim() }
    gb('init', '-q', '-b', 'pkg/b999'); gb('config', 'user.email', 'selftest@example.invalid'); gb('config', 'user.name', 'selftest'); gb('commit', '-q', '--allow-empty', '-m', 'root')
    const said2 = []
    const code2 = runOpenCopy({ dir: join(copyRoot, 'nomain'), from: bare, branch: 'pkg/t-nomain', base: 'origin/pkg/b999', setupHooks: () => {}, out: (m) => said2.push(m), err: (m) => said2.push(m) })
    expect(code2 === 1 && said2.join(' ').includes('沒有 origin/main 也沒有本地 main'), `開副本:來源沒有 main → exit 1 並指名(實得 exit ${code2}:${said2.join(' | ')})`)
  }
  oc = open('nohook', () => {})
  expect(oc.code === 1 && oc.said.includes('沒接上') && oc.said.includes(HOOK_SETUP_COMMAND), `開副本:setup 那一步沒接上 → 讀回紅(exit 1)並給指令(實得 exit ${oc.code})`)
  oc = open('ok', () => {})
  expect(oc.code === 2 && oc.said.includes('已存在'), '開副本:資料夾已存在 → 不覆蓋(exit 2)')
  // 來源的 node_modules 是連結(0.1.0-beta.168 ds168-fix 的形狀:根目錄與子資料夾的 node_modules 都 ln -s 到另一份):跟到真資料夾照搬、
  // 搬成副本自己的資料夾(不是連結);對照:舊寫法 Dirent.isDirectory() 跳過連結 → 一份都沒搬也 exit 0(下面第一格紅)
  const nmReal = mkdtempSync(join(tmpdir(), 'merge-point-nm-real-'))
  mkdirSync(join(nmReal, 'root', 'pkg'), { recursive: true }); writeFileSync(join(nmReal, 'root', 'pkg', 'index.js'), 'linked')
  mkdirSync(join(nmReal, 'data', 'dep'), { recursive: true }); writeFileSync(join(nmReal, 'data', 'dep', 'index.js'), 'linked-data')
  const nmLinked = mkdtempSync(join(tmpdir(), 'merge-point-nm-linked-'))
  symlinkSync(join(nmReal, 'root'), join(nmLinked, 'node_modules'))
  mkdirSync(join(nmLinked, 'scripts', 'data'), { recursive: true }); symlinkSync(join(nmReal, 'data'), join(nmLinked, 'scripts', 'data', 'node_modules'))
  const openFrom = (name, from) => { const said = []; let code; try { code = runOpenCopy({ dir: join(copyRoot, name), from: dir, branch: `pkg/t-${name}`, base: `origin/${huskyBranch}`, nodeModulesFrom: from, setupHooks: (target) => { git(target, ['config', 'core.hooksPath', '.husky']) }, out: (m) => said.push(m), err: (m) => said.push(m) }) } catch (e) { code = 'throw'; said.push(e.message) } return { code, said: said.join('\n'), target: join(copyRoot, name) } }
  oc = openFrom('linked', nmLinked)
  const linkedRoot = join(oc.target, 'node_modules')
  expect(oc.code === 0 && existsSync(join(linkedRoot, 'pkg', 'index.js')) && readFileSync(join(linkedRoot, 'pkg', 'index.js'), 'utf8') === 'linked' && existsSync(join(oc.target, 'scripts', 'data', 'node_modules', 'dep', 'index.js')) && oc.said.includes('照搬 node_modules 2 份'), `開副本:來源 node_modules 是連結 → 跟到真資料夾照搬兩份(實得 exit ${oc.code}:${oc.said})`)
  expect(existsSync(linkedRoot) && !lstatSync(linkedRoot).isSymbolicLink() && !lstatSync(join(oc.target, 'scripts', 'data', 'node_modules')).isSymbolicLink(), '開副本:搬成副本自己的資料夾,不是連到來源的連結(兩份副本不共用)')
  const nmBroken = mkdtempSync(join(tmpdir(), 'merge-point-nm-broken-'))
  symlinkSync(join(nmBroken, 'gone'), join(nmBroken, 'node_modules'))
  oc = openFrom('broken', nmBroken)
  expect(oc.code === 'throw' && oc.said.includes('指到的地方不存在'), `開副本:來源 node_modules 連結斷了 → 明確報錯(實得 ${oc.code}:${oc.said})`)
  oc = openFrom('none', mkdtempSync(join(tmpdir(), 'merge-point-nm-none-')))
  expect(oc.code === 'throw' && oc.said.includes('找不到任何 node_modules'), `開副本:--node-modules-from 底下一份 node_modules 都沒有 → 明確報錯,不默默開沒有依賴的副本(實得 ${oc.code}:${oc.said})`)
  // BL-726:來源給錯 → 結束碼非 0 而且目標資料夾不存在(先驗來源、再 clone;舊版先 clone 留下半成品,重跑被「已存在」擋)
  expect(oc.code !== 0 && !existsSync(oc.target), `開副本:來源一份 node_modules 都沒有 → 不建副本(目標資料夾不存在;實得 exit ${oc.code}、${existsSync(oc.target) ? '目標已建' : '目標不在'})`)
  oc = openFrom('missing', join(tmpdir(), `merge-point-nm-missing-${process.pid}-${Date.now()}`))
  expect(oc.code !== 0 && oc.said.includes('讀不到') && !existsSync(oc.target), `開副本:--node-modules-from 指到不存在的資料夾 → 明確報錯、不建副本(實得 exit ${oc.code}:${oc.said}、${existsSync(oc.target) ? '目標已建' : '目標不在'})`)
  const rerun = openFrom('rerun', nmLinked)
  expect(rerun.code === 0, `開副本:同一個目標在來源給錯之後改對重跑 → 開得起來(BL-726 舊版會被「已存在」擋;實得 exit ${rerun.code}:${rerun.said})`)

  // ── 回寫(item 3):677f4612 R1 BL-527 那一型 —— 包的 commit 提到未結項、待辦正本沒回寫 → 整合分支 CI 紅;交件時套上草稿再判(兩面)
  {
    const wb = mkdtempSync(join(tmpdir(), 'merge-point-writeback-'))
    const w = (...a) => { const r = spawnSync('git', a, { cwd: wb, encoding: 'utf8' }); if (r.status !== 0) throw new Error(r.stderr); return r.stdout.trim() }
    const item = (status, evidence = []) => ({ id: 'BL-527', title: 'hook 測試只跑改到的那幾支', status, evidence })
    w('init', '-q'); w('config', 'user.email', 's@t'); w('config', 'user.name', 's')
    mkdirSync(join(wb, dirname(ITEMS_PATH)), { recursive: true })
    writeFileSync(join(wb, ITEMS_PATH), JSON.stringify({ items: [item('open')] }))
    w('add', '-A'); w('commit', '-q', '-m', 'base')
    const wbBase = w('rev-parse', 'HEAD')
    writeFileSync(join(wb, 'x.txt'), '1'); w('add', '-A'); w('commit', '-q', '-m', 'hook 測試只跑改到的那幾支(BL-527)')
    const asIs = await draftWriteBackProblems({ repo: wb, base: wbBase, doc: { items: [item('open')] } })
    expect(asIs.some((e) => e.startsWith('R1 BL-527')), `回寫:commit 提到 BL-527、草稿沒回寫 → 紅(677f4612 那一型;實得 ${asIs.join(' | ')})`)
    const applied = await draftWriteBackProblems({ repo: wb, base: wbBase, doc: { items: [item('done', ['167 做完'])] } })
    expect(applied.length === 0, `回寫:草稿套上去 BL-527 有回寫 → 綠(實得 ${applied.join(' | ')})`)
  }

  // ── 派工前手寫檔交集(BL-322):b161 cost 那一型(兩包都改 defense-health.mjs)→ 指名;只碰共用檔 / 生成檔 → 不算;資料夾對檔 → 算(兩面)
  const genStub = (path) => path.startsWith('.claude/') || path === 'governance/generated/control-plane.json'
  let ov = handwrittenOverlap({ isGenerated: genStub, packages: [
    { pkg: 'cost', files: ['scripts/lib/defense-health.mjs', ITEMS_PATH, '.claude/rules/work-process.md'] },
    { pkg: 'trig2c', files: ['scripts/lib/defense-health.mjs', 'scripts/tools/release-orchestrator.mjs', ITEMS_PATH] },
    { pkg: 'lists', files: [ITEMS_PATH, LEDGER_PATH, '.claude/rules/work-process.md', 'governance/generated/control-plane.json'] },
  ] })
  expect(ov.pairs.length === 1 && ov.pairs[0].a === 'cost' && ov.pairs[0].b === 'trig2c' && ov.pairs[0].files.join() === 'scripts/lib/defense-health.mjs', `交集:兩包都改同一支手寫檔 → 只指名那一對那一檔(實得 ${JSON.stringify(ov.pairs)})`)
  expect(ov.excluded.some((x) => x.path === ITEMS_PATH) && ov.excluded.some((x) => x.path === '.claude/rules/work-process.md'), '交集:共用檔與生成檔不算,並列出不算的理由')
  ov = handwrittenOverlap({ isGenerated: () => false, packages: [{ pkg: 'a', files: ['packages/design-system/ds-canonical/rules/'] }, { pkg: 'b', files: ['packages/design-system/ds-canonical/rules/work-process.md'] }] })
  expect(ov.pairs.length === 1 && ov.pairs[0].files[0] === 'packages/design-system/ds-canonical/rules/work-process.md', '交集:一包寫資料夾、另一包寫它底下的檔 → 算,印較具體的檔')
  ov = handwrittenOverlap({ isGenerated: () => false, packages: [{ pkg: 'a', files: ['scripts/lib/a.mjs'] }, { pkg: 'b', files: ['scripts/lib/ab.mjs', 'scripts/lib/a.mjs.bak'] }] })
  expect(ov.pairs.length === 0, '交集:只是路徑前綴相同的不同檔 → 不算(對照組)')
  {
    const said = []
    const planFile = join(mkdtempSync(join(tmpdir(), 'merge-point-overlap-')), 'plan.json')
    writeFileSync(planFile, JSON.stringify({ packages: [{ pkg: 'x', files: ['scripts/lib/defense-health.mjs'] }, { pkg: 'y', files: ['scripts/lib/defense-health.mjs'] }] }))
    let oc = await runOverlap({ repo: ROOT, planPath: planFile, isGenerated: () => false, out: (m) => said.push(m), err: (m) => said.push(m) })
    expect(oc === 1 && said.some((l) => l.includes('✗ x × y:1 檔')), `--overlap 端到端:有交集 → exit 1 並指名(實得 exit ${oc})`)
    writeFileSync(planFile, JSON.stringify({ packages: [{ pkg: 'x', files: ['scripts/lib/a.mjs'] }, { pkg: 'y', files: ['scripts/lib/b.mjs'] }] }))
    oc = await runOverlap({ repo: ROOT, planPath: planFile, isGenerated: () => false, out: () => {}, err: () => {} })
    expect(oc === 0, `--overlap 端到端:沒有交集 → exit 0(實得 exit ${oc})`)
    writeFileSync(planFile, JSON.stringify({ packages: [{ pkg: 'x', files: ['scripts/lib/a.mjs'] }] }))
    oc = await runOverlap({ repo: ROOT, planPath: planFile, isGenerated: () => false, out: () => {}, err: () => {} })
    expect(oc === 2, `--overlap:只有一包 / 形狀不對 → 用法錯 exit 2,不當成沒有交集(實得 exit ${oc})`)
    // 分支比對(BL-663):a 把檔改名、b 改同一支舊檔 —— 改名偵測只列 a 的新路徑,就漏掉這對交集
    {
      const odir = mkdtempSync(join(tmpdir(), 'merge-point-overlap-'))
      const og = (...a) => { const r = git(odir, ['-c', 'user.name=selftest', '-c', 'user.email=selftest@example.invalid', '-c', 'commit.gpgsign=false', ...a]); if (!r.ok) throw new Error(`git ${a.join(' ')}:${r.err}`) }
      og('init', '-q', '-b', 'main'); og('config', 'diff.renames', 'true')
      writeFileSync(join(odir, 'old.mjs'), 'export const a = 1\nexport const b = 2\n'); og('add', '-A'); og('commit', '-q', '-m', 'base')
      og('switch', '-q', '-c', 'a'); og('mv', 'old.mjs', 'new.mjs'); og('commit', '-q', '-m', 'a')
      og('switch', '-q', '-c', 'b', 'main'); writeFileSync(join(odir, 'old.mjs'), 'export const a = 1\nexport const b = 3\n'); og('commit', '-q', '-am', 'b')
      const lines = []
      oc = await runOverlap({ repo: odir, base: 'main', branches: ['a', 'b'], isGenerated: () => false, out: (m) => lines.push(m), err: (m) => lines.push(m) })
      expect(oc === 1 && lines.some((l) => l.includes('✗ a × b:1 檔') && l.includes('old.mjs')) && !git(odir, ['diff', '--name-only', 'main...a']).out.includes('old.mjs'), `--overlap:一包改名、另一包改舊檔 → 算交集並指名舊檔(預設的改名偵測看不到;實得 exit ${oc}:${lines.join(' | ')})`)
    }
    const gen = await generatedPredicate(ROOT)
    expect(gen('.claude/rules/work-process.md') && !gen('scripts/lib/defense-health.mjs'), '--overlap 量具拿得到資料:真 build graph 認得生成檔(.claude 規則檢視)、不把手寫檔當生成檔')
  }

  // BL-621:值旗標空一格 / 多出來的位置參數 → 用法錯 exit 2、指名哪個參數(兩面;真的跑一次命令列)
  {
    expect(cliProblems(['--check-draft', 'd.json', '--report', 'r.md']).some((p) => p.startsWith('--report 要寫成 --report=<值>') && p.includes('「r.md」')), '參數:--report 空一格 → 指名 --report 與讀不到的值')
    expect(cliProblems(['--check-draft', 'd.json', '--report=r.md', '--pkg=writers']).length === 0, '參數對照組:--report=<值> → 形狀對')
    expect(cliProblems(['--check-draft', 'd.json', 'e.json']).some((p) => p.includes('多出來的位置參數:e.json')), '參數:--check-draft 多一個位置參數 → 指名')
    expect(cliProblems(['--check-draft', 'd.json', '--reprot=r.md']).some((p) => p.includes('不認得的參數 --reprot')), '參數:打錯字的旗標 → 指名(不當成沒給)')
    expect(cliProblems(['--check-draft', 'd.json', '--report=']).some((p) => p.includes('--report= 沒給值')), '參數:--report= 空值 → 指名')
    expect(cliProblems(['--dry-run=1', '--apply', 'm.json']).some((p) => p.includes('--dry-run 不收值')), '參數:開關帶值 → 指名')
    expect(cliProblems(['--overlap', '--base=abc', 'pkg/a', 'pkg/b', 'pkg/c']).length === 0 && cliProblems(['--resolutions', 'auto']).length === 0 && cliProblems(['--resolutions', '--staged']).length === 0
      && cliProblems(['--selftest']).length === 0 && cliProblems(['--open-copy', '/tmp/x', '--from=a', '--branch=b', '--base=c']).length === 0, '參數對照組:現行用法(--overlap 多包、--resolutions auto / --staged、--open-copy)形狀都對')
    const tdir = mkdtempSync(join(tmpdir(), 'merge-point-args-'))
    writeFileSync(join(tdir, 'd.json'), JSON.stringify(trackDraft))
    writeFileSync(join(tdir, 'r.md'), trackReport)
    const spaced = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--check-draft', join(tdir, 'd.json'), '--report', join(tdir, 'r.md')], { cwd: ROOT, encoding: 'utf8' })
    expect(spaced.status === 2 && /--report 要寫成 --report=<值>/.test(spaced.stderr) && !/PASS/.test(spaced.stdout), `命令列:--report 空一格 → exit 2、指名 --report、不印 PASS(實得 exit ${spaced.status})`)
    const joined = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--check-draft', join(tdir, 'd.json'), `--report=${join(tdir, 'r.md')}`], { cwd: ROOT, encoding: 'utf8' })
    expect(joined.status === 1 && /r\.md:5 /.test(`${joined.stdout}${joined.stderr}`), `命令列對照組:--report=<值> → 照比報告(r.md:5 那一行紅,exit 1;實得 exit ${joined.status})`)
  }

  {
    // BL-773 合回當下擋漏記(mergePointRecordCheck → scripts/lib/defense-health.mjs pushedMergePointGap;暫存 repo、refs/remotes 用 update-ref 造)
    const kdir = mkdtempSync(join(tmpdir(), 'merge-point-record-'))
    if (!kdir || !existsSync(kdir)) throw new Error('mktemp 失敗')
    const kg = (...a) => { const r = git(kdir, ['-c', 'user.name=selftest', '-c', 'user.email=selftest@example.invalid', '-c', 'commit.gpgsign=false', ...a]); if (!r.ok) throw new Error(`git ${a.join(' ')}:${r.err}`); return r.out.trim() }
    const commitFile = (name) => { writeFileSync(join(kdir, name), `${name}\n`); kg('add', name); kg('commit', '-q', '-m', name); return kg('rev-parse', 'HEAD') }
    kg('init', '-q', '-b', 'main')
    kg('remote', 'add', 'origin', 'https://example.invalid/selftest/ds.git') // 只看網址形狀,不連線
    const base0 = commitFile('base.txt')
    kg('update-ref', 'refs/remotes/origin/main', base0)
    kg('checkout', '-q', '-b', 'pkg1'); const p1 = commitFile('p1.txt')
    kg('checkout', '-q', '-b', 'stage', base0); kg('merge', '-q', '--no-ff', '-m', 'Merge pkg1', 'pkg1'); const m1 = kg('rev-parse', 'HEAD')
    const check = (ledger, extra = {}) => mergePointRecordCheck({ repo: kdir, version: '9.9.9', deps: { ledgerText: typeof ledger === 'string' ? ledger : JSON.stringify(ledger), ...extra } })
    const empty = { trackFrom: null, merges: [] }
    // 還沒推送:包分支推過(origin/pkg1 = p1,在第二父鏈上)、本機取來的 bundle(refs/remotes/local/stage = m1,不是 origin)都不算這條分支推過
    kg('update-ref', 'refs/remotes/origin/pkg1', p1); kg('update-ref', 'refs/remotes/local/stage', m1)
    let rc = await check(empty)
    expect(rc.problems.length === 0 && !rc.instrument && rc.logs.some((l) => l.includes('還沒推送過')), `合回點紀錄:只有包分支(第二父鏈)與非 origin 的 ref 指到 → 判還沒推送、不擋(實得 ${rc.problems.join(' | ') || rc.logs.join(' | ')})`)
    // 推上去了(origin/pkg/b = m1),之後這一輪又合了一包(m2,還沒推)
    kg('update-ref', 'refs/remotes/origin/pkg/b', m1)
    kg('checkout', '-q', '-b', 'pkg2', base0); commitFile('p2.txt'); kg('checkout', '-q', 'stage'); kg('merge', '-q', '--no-ff', '-m', 'Merge pkg2', 'pkg2'); const m2 = kg('rev-parse', 'HEAD')
    rc = await check(empty)
    const gapText = rc.problems.join('\n')
    expect(!rc.instrument && rc.problems.length === 1 && gapText.includes(m1.slice(0, 8)) && gapText.includes(`--head=${m1}`) && gapText.includes('--record=') && !gapText.includes(m2.slice(0, 8)),
      `合回點紀錄:帳本少一筆 → 紅,指名已推送的 ${m1.slice(0, 8)} 並印 --record … --head=<那個 commit>;這一輪還沒推的 ${m2.slice(0, 8)} 不算漏(實得 ${gapText.slice(0, 200)})`)
    rc = await check({ trackFrom: null, merges: [{ id: 'mp1', version: '9.9.9', covers: [m1], packages: [] }] })
    expect(rc.problems.length === 0 && !rc.instrument && rc.logs.some((l) => l.includes('pkg/b') && l.includes('1 個合回 merge commit')), `合回點紀錄對照組:補上那一筆(covers = ${m1.slice(0, 8)})→ 綠;還沒推的 ${m2.slice(0, 8)} 照樣不算(實得 ${rc.problems.join(' | ') || rc.logs.join(' | ')})`)
    rc = await check({ trackFrom: null, merges: [{ id: 'old', version: '9.9.8', covers: [m1], packages: [] }] })
    expect(rc.problems.some((p) => p.includes('這一版 9.9.9 沒有任何合回點紀錄')), '合回點紀錄:涵蓋了但記在別的版號 → 紅(同一支 classifyMergePoints 判「這一版至少一筆」)')
    // 推到第二個合回點之後,只記了第一個 → 指名第二個
    kg('update-ref', 'refs/remotes/origin/pkg/b', m2)
    rc = await check({ trackFrom: null, merges: [{ id: 'mp1', version: '9.9.9', covers: [m1], packages: [] }] })
    expect(rc.problems.length === 1 && rc.problems[0].includes(m2.slice(0, 8)) && rc.problems[0].includes(`--head=${m2}`) && !rc.problems[0].includes(`${m1.slice(0, 8)}「`), `合回點紀錄:推了第二個合回點、只記了第一個 → 只指名第二個(實得 ${rc.problems.join(' | ').slice(0, 200)})`)
    // 量不到:git 讀不到、帳本不是 JSON → instrument(exit 2),不當成通過
    rc = await check(empty, { git: () => ({ ok: false, stdout: '' }) })
    expect(rc.instrument && rc.problems.some((p) => p.includes('量不到')), '合回點紀錄:git 讀不到 → 儀器失效,不放行')
    rc = await check('{ 不是 JSON')
    expect(rc.instrument && rc.problems.some((p) => p.includes('讀不到 governance/merge-points/ledger.json')), '合回點紀錄:帳本讀不到 → 儀器失效,不放行')
    // 從另一份本機副本 clone 的(origin = 本機路徑):refs/remotes/origin/* 是那份副本的分支、不是推上去的 → 量不到,就算帳本齊全也不讀成推過
    kg('remote', 'set-url', 'origin', kdir)
    rc = await check({ trackFrom: null, merges: [{ id: 'mp1', version: '9.9.9', covers: [m1, m2], packages: [] }] })
    expect(rc.instrument && rc.problems.some((p) => p.includes('指到本機路徑') && !p.includes(kdir)), `合回點紀錄:origin 指到本機路徑 → 儀器失效、不印網址(實得 ${rc.problems.join(' | ').slice(0, 160) || rc.logs.join(' | ')})`)
  }

  // 紅的那幾組在總結行之後再印一次:CI 註記只收最後幾行(ci-tail-keep-annotations),自測紅時要讀得到是哪一組,不必讀步驟日誌
  for (const label of fails) console.log(`  ✗ ${String(label).slice(0, 300)}`)
  console.log(fails.length ? `merge-point selftest FAIL:${fails.length} 組不如預期(見上方 ✗ 列)` : 'merge-point selftest PASS')
  return fails.length ? 1 : 0
}

/**
 * 命令列參數的形狀(BL-621;純函式)。值旗標只認「--<名>=<值>」;寫成「--<名> <值>」(空一格)時 flag() 讀不到、值落成多出來的位置參數,
 * 舊行為是兩者都不報錯 —— 例:--check-draft 的 --report 空一格時報告比對靜靜略過、照樣印 PASS(0.1.0-beta.168 upgbase / bcrumb 實測)。
 * 回問題清單(空 = 形狀對):值旗標沒用等號 / 值是空的、不認得的旗標、位置參數比這個模式收的多;呼叫端 exit 2 並指名,不默默略過。
 */
export const CLI_VALUE_FLAGS = ['repo', 'pkg', 'base', 'others', 'report', 'only', 'verified-at', 'message', 'from', 'branch', 'node-modules-from', 'transcript']
export const CLI_SWITCHES = ['selftest', 'check-draft', 'apply', 'apply-landing', 'format-ledger', 'resolutions', 'overlap', 'open-copy', 'dry-run', 'no-generate', 'staged']
export function cliProblems(args) {
  const problems = []
  for (const [index, arg] of args.entries()) {
    if (!arg.startsWith('--')) continue
    const [name, ...rest] = arg.slice(2).split('=')
    if (CLI_VALUE_FLAGS.includes(name)) {
      if (!rest.length) problems.push(`--${name} 要寫成 --${name}=<值>(空一格寫的${args[index + 1] && !args[index + 1].startsWith('--') ? `「${args[index + 1]}」` : '值'}讀不到,不會默默略過)`)
      else if (!rest.join('=')) problems.push(`--${name}= 沒給值`)
    } else if (CLI_SWITCHES.includes(name)) {
      if (rest.length) problems.push(`--${name} 不收值(寫成 --${name}=…)`)
    } else problems.push(`不認得的參數 ${arg.split('=')[0]}`)
  }
  if (problems.length) return problems
  const has = (name) => args.includes(`--${name}`)
  const positional = args.filter((arg) => !arg.startsWith('--'))
  const max = has('selftest') || has('format-ledger') ? 0
    : has('check-draft') || has('apply') || has('apply-landing') || has('open-copy') ? 1
      : has('resolutions') ? (has('staged') ? 0 : 1)
        : has('overlap') ? (args.some((arg) => arg.startsWith('--base=')) ? Infinity : 1)
          : Infinity
  if (positional.length > max) problems.push(`多出來的位置參數:${positional.slice(max).join('、')}(這個模式${max ? `只收 ${max} 個` : '不收位置參數'};值旗標要寫成 --<名>=<值>)`)
  return problems
}

const isMain = isDirectRun(import.meta.url)
if (isMain) {
  const args = process.argv.slice(2)
  const argProblems = cliProblems(args)
  if (argProblems.length) {
    console.error(`merge-point 用法錯(參數讀不到就不跑,免得照樣印 PASS):\n  ${argProblems.join('\n  ')}`)
    process.exit(2)
  }
  const flag = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3)
  const positional = args.filter((a) => !a.startsWith('--'))
  const transcripts = args.filter((a) => a.startsWith('--transcript=')).map((a) => resolve(a.slice('--transcript='.length)))
  const repo = flag('repo') ? resolve(flag('repo')) : ROOT
  let code = 2
  try {
    if (args.includes('--selftest')) code = await selftest()
    else if (args.includes('--check-draft') && positional[0]) code = await runCheckDraft({ repo, file: positional[0], pkg: flag('pkg'), base: flag('base') ?? null, others: (flag('others') ?? '').split(',').filter(Boolean), transcripts, report: flag('report') ?? null })
    else if (args.includes('--apply') && positional[0]) code = await runApply({ repo, manifestPath: resolve(positional[0]), only: flag('only') ?? null, dryRun: args.includes('--dry-run'), generate: !args.includes('--no-generate'), verifiedAt: flag('verified-at') ?? null, messageFile: flag('message') ?? null, transcripts })
    else if (args.includes('--apply-landing') && positional[0]) code = runApplyLanding({ repo, file: positional[0], generate: !args.includes('--no-generate') })
    else if (args.includes('--format-ledger')) code = runFormatLedger({ repo, base: flag('base') ?? 'HEAD' })
    else if (args.includes('--resolutions')) code = await runResolutions({ repo, spec: args.includes('--staged') ? '--staged' : positional[0] ?? 'auto' })
    else if (args.includes('--overlap')) code = await runOverlap({ repo, planPath: flag('base') ? null : (positional[0] ? resolve(positional[0]) : null), base: flag('base') ?? null, branches: flag('base') ? positional : [] })
    else if (args.includes('--open-copy')) code = runOpenCopy({ dir: positional[0], from: flag('from'), branch: flag('branch'), base: flag('base'), nodeModulesFrom: flag('node-modules-from') ?? null })
    else console.error('用法:見 scripts/gates/static/merge-point.mjs 檔頭(--check-draft / --apply / --apply-landing / --format-ledger / --resolutions / --overlap / --open-copy / --selftest)')
  } catch (e) {
    if (e instanceof InstrumentError) { console.error(`merge-point 儀器失效:${e.message}`); code = 2 } else throw e
  }
  process.exit(code)
}
