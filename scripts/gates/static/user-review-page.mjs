#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: 給 user 的檢視頁(決策頁 / 查證頁 / 研究頁 / 基準圖審核頁)只放機器算出的「給看」項目:候選由 PR 對上一個發布 tag 的差異算
 *        (改到預覽看得見的檔、*.spec.md 意思有變的段落 —— 只改行號 / 空白 / 指標(hook 名、檔案路徑、路徑後的段名、反引號指令裡的路徑、
 *        檔頭 script: 的路徑;大段落逐行比,BL-465)不算,拆檔原文搬家不算 ——、
 *        視覺基準圖),每個候選對到變更帳本涵蓋它的條目;條目的 reviewPage 欄寫了
 *        排除理由、而且理由機器驗得過才不上頁,驗不過或沒寫 → 一定上頁。頁面由本檔產生,AI 只補 ai-note 區塊的說明
 *   紅: --check:帳本「下一版」那一節的 reviewPage 欄形狀不對(ledger.mjs reviewPageProblems)→ exit 1;--verify-page 頁面多放項目 /
 *       骨架被改 / head 過期 /「要你看」有同機量測差異的項目頁上沒有它的前後圖、沒有圖的沒寫「沒有圖:<理由>」、有「要你看」卻沒有可用的
 *       同機量測 / 樣式不支援深色(淺色 / 深色 / 未設三種)→ exit 1;--selftest 對照組:每一種理由各拿掉一次 / 改壞一次 → 該候選被逼上頁;
 *       圖拿掉 → 紅、補回 → 綠;深色樣式拿掉 → 紅;只在滑過時有變的改動拿掉狀態圖 → 判成看不出(有狀態圖 → 上頁);範例檔改到元件、
 *       差異只在說明字 / 只改滑過樣子、狀態圖沒拍到 →「靜態圖拍不到」上頁(範例框裡拍到變化 → 照門檻)(BL-329);規格只換指標 → 不是候選、
 *       刪字 / 換元件名 / class / token → 是候選;拆檔(@split-from)原文搬家 → 不是候選、拿掉檔頭標記 → 每段都成候選、規則句指不過去(必修 3);
 *       反引號指令 / 檔頭 script: / 大段落只換路徑 → 不是候選、換了路徑以外的字 → 是候選;JSX 字裡的 // 不當註解(拿掉這個認法 → 判成只改註解)(BL-465)
 *       spec-restored 引的那一行是 frontmatter / 標題 / 程式碼框、引別的元件的規格、自己的規格但改動旁沒寫也沒指名、共用檔改動旁沒寫 → 上頁;
 *       對照組各一面:正文規則句 / 自己元件(或 @split-from 來源)的規格 + 改動旁寫規格檔名與「段名」或規則句原文、或規則句指名該元件 → 不上頁(BL-462)
 *       「改動旁」只認這一版新增或改到的行:舊註解剛好在改動旁、改動本身沒引 → 上頁;改動那幾行自己寫了引用 → 不上頁(BL-756)
 *       頁上的圖對不上拍圖紀錄(手排的、事後裁過的、從別則或別版拍的、為了拍圖改過別的範例檔、改過卻沒說)→ 不出頁;「現在」講到的操作在還沒改的那一版
 *       沒做過、或沒記看到什麼 → 不出頁;點名了畫面卻拿「畫面不會變」當沒圖的理由 → 不出頁;每一條各有拿掉就紅的對照(BL-889)
 *       起點在一版中途:起點之後有提交掛那個編號又改到元件程式、沒寫編號、登記改過、起點就是發布標籤 → 照列;起點就登記好又沒再動 → 不列,
 *       但它涵蓋的候選檔一個都不少;卡片頁只有標準圖的項目沒寫依據 → 不出頁(BL-1393)
 *   綠: 每個候選都有驗得過的理由 → 給看集合為空;不看時間、不抽樣,同一份輸入兩次結果相同
 *
 * 規則正本(本檔只照做,不重述):
 * 接手(meta-patterns M7 子規則「接手不取代」):這份頁原本由 AI 照下面那段規則手寫,改由本檔產生骨架後,那段每一句不是機器擋
 * (本檔 / review-page-guard.mjs 的 @implements 引文)就是 AI 仍要做(failure-class-registry.json textOnlyRules 帶 quote 的列)。
 * @takes-over packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「「要你看」只放元件畫面 / 互動、範例 UI 結構有變的項目」
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「只放這次因新規則或新決定而畫面改變、user 還沒看過成品的項目」
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「畫面沒變、照舊規則修的錯、user 看過同一張圖、同一件事第二次出現的一律不放」
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「字型邊緣差異由 AI 逐張自查後自己換,不放上頁、不問 user、也不請 user 順便一起答應。」
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「自查 = 同一台機器拍兩版,範例的樣子與結構都沒變才算;範例裡的元件變了就放上頁。」
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「元件畫面或互動有變、依據是 AI 從原話推的(不是 user 直接說的,也不是上一版就有的規則)→ 一定放進「要你看」,寫明「這是推的」與推的那一句。」
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「新的範例頁也要跟上一版同一個元件比,有變就寫出來。」
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「每張「之後」圖附量到的數字對規則」
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「圖只從讀者看得到的正式範例拍,圖旁寫是哪一則範例」
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「產生器拿紀錄對每一張圖,對不上就不出頁」
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「裁切也在拍的時候做」
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「為了拍圖改過範例,只准改那一則自己的檔,頁上寫改了什麼」
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「「現在」寫的每一種操作,先在還沒改的那一版真的做一次、記下看到什麼」
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「題目點名了畫面就要有圖,不拿「畫面不會變」當沒有圖的理由」
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「候選與分類由 `node scripts/gates/static/user-review-page.mjs` 從 PR 對上一個發布 tag 的差異機器算出,不給看的理由寫在帳本條目 `reviewPage` 欄、驗得過才不上頁(欄位 → `references/props-naming.md`「相容政策」發版說明登記規則第 6 條)。」
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「查證頁 / 對照頁 / 研究頁同一條範圍」
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「基準圖候選也由同一支 `scripts/gates/static/user-review-page.mjs` 算(上一個發布 tag 以來有變的每一張),不給看的理由同樣寫帳本 `reviewPage`。」
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「同一個原因的多項要併成一張看時加 `--cards=<json>`(一張卡一件事;沒放上卡片又改到元件程式的項目,要逐項寫不放的理由與依據:user 原話,或上一版就有的規則;沒寫、或依據是推的就紅)」
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「禁止只丟代號」
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「非寫不可的識別碼(檔名、編號、指令)緊跟中文解釋。」
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「檢視頁與決策頁的「要你決定」每一題標目標版本(這一版的改動由它代表 = 這一版;其餘照待辦那一項排程欄的「排 版號」;都沒有 = 沒標目標版本),頁上可以有別版的題目。」
 * 決策題只從待辦正本出(governance/backlog/README.md「決策頁只從正本出題」;那份不是 canonical 檔,不寫成 @implements)。
 * 頁上可以有別版的題目:BL-540 依 source[2] 撤回「別版的待決題不放」(判定在 decisionsByVersion / run(),selftest「BL-540」兩面)。
 *
 * 排除理由(帳本條目的 reviewPage 欄;形狀由 packages/design-system/tools/changes/ledger.mjs 的 reviewPageProblems 驗,寫法見
 * ds-canonical/references/props-naming.md「發版說明的登記規則」第 6 條),每一種怎麼驗:
 *   spec-restored  { skip, spec: "<repo 路徑>.spec.md:<行>" }   照舊規則修的錯:那一行所在的段落(空行分段)在上一個發布 tag 逐字存在
 *                  rule?: "<規則句>"                          (那一段這版補過說明時)改驗:規則句逐字在那一行、也逐字在上一個發布 tag 的同一檔
 *                                                               拆檔:新規格檔頭寫 `<!-- @split-from: <來源>.spec.md -->`、上一個發布 tag 還沒有這個檔時,
 *                                                               「上一個發布 tag 的同一檔」讀來源檔,新舊兩份算同一份(SPLIT_FROM;涵蓋來源檔的條目也涵蓋搬過來的段)
 *                                                               另驗引的規則跟這個候選有關(specRestoredRelation,BL-462):那一行是規則句(不在 frontmatter、
 *                                                               不是標題、不在程式碼框);程式 / 範例檔 / 基準圖要引所屬元件的規格(同元件目錄或 @split-from 來源),
 *                                                               而且這一版新增或改到的行裡寫了規則句(或規格檔名與「段名」)或規則句指名該元件;共用檔只驗改動本身
 *   decided        { skip, backlog: "BL-###", quote, seen }     user 已拍板、而且看過成品:待辦正本那一項 done;quote 逐字、完整子句出現在它的
 *                                                               source[].quote,而且所在那一句不是問句(scripts/lib/user-verbatim.mjs,與
 *                                                               apply-approved-baselines.mjs 同一支;寫在 evidence 的引號不算);seen = user
 *                                                               看過改動後畫面時說的原話(同一項、出處指向頁面或預覽,或寫明圖檔的對話截圖、日期晚於改到該檔的最後一個
 *                                                               commit;同一天要有時刻)—— 已拍板 ≠ 看過成品(SKILL 第 4 點)
 *   docs-only      { skip }                                     說明頁(非元件非範例):每個候選檔都是 *.anatomy / *.principles.stories.tsx /
 *                                                               *.mdx,改動的行不在元件標籤裡(<大寫開頭 … > 整段,含多行標籤只改屬性的那一行;
 *                                                               從 stories-helpers/ 匯入的說明排版標籤 Td / SpecLabel … 不算元件,它包的 DS 元件照算);
 *                                                               或只動了 test-only 範例;說明頁排版用的小工具(DOC_LAYOUT_MODULES);說明文字的共用樣式檔
 *                                                               (每一段都是 document-* 樣式,而且沒有元件用到,docStyleProblem);標準圖 = 同機量測兩份的範例
 *                                                               一個像素都沒變,跟換圖工具同一支判定(visual-baseline-diff-report.mjs captionOnlyOf;BL-1199):
 *                                                               範例只是換了位置 → 對齊重拍再比;元件或示範用字變了、少了一個、量不到 → 上頁
 *   imperceptible  { skip }                                     肉眼看不出:機器自己量,不收 AI 填的數字 —— 讀同機量測(--measure:同一台機器、
 *                                                               同一支 visual-audit 拍上一個發布 tag 與 head 的 Storybook 建置,commit 取建置自己的
 *                                                               build-info.json)兩份 PNG 算像素差。量哪幾張見 shotsFor(元件目錄 / 範例檔自己的場景,
 *                                                               共用層全部場景);head 那份可以早於 head,但中間只准改不進建置的檔(NON_RENDERING)。
 *                                                               門檻 = scripts/lib/visual-audit-exit-policy.mjs PIXEL_DIFF_PCT_BUDGET 0.5%(pixelmatch 0.1),或最大一塊
 *                                                               PIXEL_DIFF_BLOCK_BUDGET 16 個像素(與 visual-audit.mjs 同一組,「同渲染器下的殘餘噪音」)。沒有量測、沒拍 tag、head 那份
 *                                                               過期、兩份儀器不同、缺圖、沒有場景拍到它、超過門檻 → 上頁。
 *                                                               沒拍到 ≠ 沒變(BL-329):量的圖含每個場景逐列滑過「滑過才出現」那幾區拍的狀態圖
 *                                                               (BL-272 閘同一份量具;story 的 play 建立的狀態本來就在靜態那張裡,補拍涵蓋改到的
 *                                                               範例檔裡每一則讀者看得到的 story);改到的檔可能只在點了 / 用鍵盤時才看得到
 *                                                               (needsInteractionShots)的場景,另拍點擊與鍵盤聚焦的狀態圖(每塊範例 Tab 進去一次、
 *                                                               每一種可點的東西各點一次)。範例檔改到元件時,另要求至少一張圖在範例本身
 *                                                               的框裡(lib/example-roots-probe.mjs,逐塊比、不受說明字把範例往下推影響)拍到變化;
 *                                                               改到互動當下才畫得出來的樣子(interactionOnlyChanges:hover / focus / active / 點開
 *                                                               變體與偽類、滑過 / 聚焦事件)時,滑過類要有一張滑過狀態圖、聚焦類要有一張鍵盤聚焦狀態圖、
 *                                                               點開類要有一張圖在範例框裡拍到變化,按下類沒有量具;改到事件處理或狀態邏輯
 *                                                               (eventOrStateChanges)時要有一張點擊 / 鍵盤聚焦狀態圖在範例框裡拍到變化。
 *                                                               拍不到 =「靜態圖拍不到」→ 上頁並照實標,不當成看不出;
 *                                                               狀態圖在範例框裡變了、靜止那張沒變 = 只在滑過 / 點了 / 聚焦時有變 → 上頁(stateOnlyChanges,不套門檻)
 *   text-only      { skip }                                     只改註解:每個候選檔跟上一個發布 tag 只差註解與不改變意思的空白(判法只住
 *                                                               lib/mutant-list-changes.mjs changedCode:比語法樹,字串與畫面上的字多一個空白也算改,
 *                                                               讀不懂就當有改;merge-point 的逐狀態對照用同一支);規格段落不適用 ——
 *                                                               規格的字就是內容,字變了 = 意思可能變,改列決策題)
 *
 * 用法:
 *   node scripts/gates/static/user-review-page.mjs --measure --static-dir=<storybook-static> --out=<目錄> [--base=<ref>] [--head=<ref>]
 *                                                                               同機量測一份建置(tag 與 head 各跑一次、同一組範圍):curated 場景 +
 *                                                                               範圍內改到的範例檔的 story、每張記範例框、逐列滑過拍狀態圖;
 *                                                                               可能只在點了 / 用鍵盤時才看得到的改動,它的場景另拍點擊與鍵盤聚焦狀態圖
 *   node scripts/gates/static/user-review-page.mjs [--base=<ref>] [--head=<ref>] [--ledger=<草稿>] [--backlog=<草稿>] [--same-machine=<目錄>] [--json]
 *                                                                               候選與分類(預設 base = 上一個發布 tag、head = HEAD)
 *                                                                               --json 另是發版閘的輸入:release-orchestrator.mjs reviewSinceConsent 以
 *                                                                               --base=<同意當下那一版> 跑這一支,「要你看 / 要你決定 / 已定案」都 0 才覆蓋(BL-458);
 *                                                                               decisions = 目標是這一版的 + 沒標目標版本的決策題(decisionsByVersion,BL-540);
 *                                                                               目標是別版的在 otherDecisions,不擋這一版;每題的目標版本在 decisionVersions;
 *                                                                               carried = 起點在一版中途時,起點就登記好、之後沒再動、不再列的條目(BL-1393)
 *   node scripts/gates/static/user-review-page.mjs --page --out=<html> --same-machine=<目錄> (--asks=<清點檔,…> | --single-session) [--preview=<網址>]
 *                                                                               產生頁面骨架(只放給看的項目 + 正本的決策題)並寫 manifest;
 *                                                                               「要你看」每一項由產生器自己從同機量測放前後圖(pageFigures:
 *                                                                               超過門檻的場景與狀態圖,裁出變了的那塊、圖說寫差異 %
 *                                                                               與滑過第幾列 / 點了或聚焦),量不到 / 都在門檻內的寫一行「沒有圖:<機器理由>」;
 *                                                                               有一部分拍不到的(staticMissOf)寫「靜態圖拍不到:…」;
 *                                                                               圖是頁面旁的獨立檔 <頁面目錄>/img/<內容 sha256>.png(沒有整頁上限,
 *                                                                               同一張圖只放一次,後面的項目寫指向;發布時頁面與 img/ 一起用 publish_files);
 *                                                                               同機量測目錄裡另有 <commit>-repeat(同一份建置再量一次)→ 重拍差超過門檻的圖判「量具不穩」,
 *                                                                               改前改後點到的名字不同的狀態圖判「點的不是同一個」,都不當成畫面改動(BL-446)
 *   node scripts/gates/static/user-review-page.mjs --page --decisions-only --out=<html> (--asks=<清點檔,…> | --single-session) [--images=<json>] [--follows=<user 看過的上一份網址>]
 *                                                                               只出決策頁:正本的決策題(版本中途先問決策時;不限版本,逐題標是不是這一版改動碰到的,BL-540),不放「要你看」與「已定案」,頁首寫要你看的另出一頁
 *   node scripts/gates/static/user-review-page.mjs --page --cards=<json> --out=<html> (--asks=<清點檔,…> | --single-session)
 *                                                                               卡片頁:一張卡一件事,同一個原因的項目併成一張;清單與圖由作者給(形狀見 buildCards),
 *                                                                               給看的每一項要嘛在某張卡、要嘛有理由不放(cardCoverage;逐項寫進 <html>.left.json),不默默漏掉;
 *                                                                               決策題要寫是哪一項待辦(id 就是 BL-###,或另寫 backlog);有任何問題就不出頁
 *                                                                               圖用 scripts/tools/shoot-review-pictures.mjs 拍,清單檔的 records 指到它寫的 shots.json
 *   (三種頁有「要你決定」的題目時)--asks=[<名稱>=]<清點檔>,…            各台的使用者訊息清點(scripts/lib/session-asks.mjs):題目在裡面已有答覆 → 指名那一則、不出頁(BL-839);
 *                                                                               只有這一台在工作 → 改寫 --single-session。兩個都沒寫 → 停(沒讀清點不是沒答過)
 *   (三種頁)--removes-from=<上一份頁檔> --same-url=<那一頁的網址或編號>          他正在看的那一頁,把定案的題拿掉、用同一個網址重發:題目要是上一份的真子集、留下的一字不差
 *                                                                               (沒填的說明從上一份帶過來),不成立就不出頁;成立的把上一份的指紋寫進 manifest,發布時 hook 再比一次。
 *                                                                               上一份要給現在線上的那一個檔 —— 給成更早的一份,機器看不出來
 *   node scripts/gates/static/user-review-page.mjs --verify-page=<html>                      驗頁面:項目 ⊆ 給看集合、骨架沒被改、head 沒過期、要你看的前後圖或「沒有圖:理由」、
 *                                                                               圖檔都在頁面旁且內容雜湊 = 檔名、同一張圖只放一次
 *   node scripts/gates/static/user-review-page.mjs --check                                   CI:帳本 reviewPage 欄形狀 + 印分類結果
 *   node scripts/gates/static/user-review-page.mjs --selftest
 *   node scripts/gates/static/user-review-page.mjs --page --out=<html> --images=<json> --storybook=<建置> --records=<shots.json,…>
 *                                                                               {"<項目 id>": [{ "src", "story", "caption", "width"?, "before"?, "adapted"? }]}(width = 顯示寬,兩倍解析度的圖填像素寬的一半)
 *                                                                               補充的圖只能這樣放進骨架(ai-note 不准放圖);跟卡片同一條:拿拍圖紀錄對,對不上不出頁(BL-889)
 * 寫入當下另有 check_review_page_publish.sh(發布前同一套判定,hooks/lib/review-page-guard.mjs)。
 * 受保護的發布路:claude-artifacts publish_version / publish_files / edit_version、Claude Code 內建的 Artifact、Claude Docs batch / update / create、
 * 傳檔工具 SendUserFile(BL-725:像檢視頁的 .html 一律擋,產生器出的也擋 —— 手機的檔案檢視只顯示原始碼)。
 * 不受保護(寫明,不假裝有):聊天回覆裡的圖與連結(回覆文字沒有 PreToolUse 可掛;圖在送出前由沒參與做圖的代理用 shoot-review-pictures.mjs --check-pictures 對)、推播(只帶一句話與連結)、upload_asset 上傳的素材與傳檔送的圖
 * (只是圖檔,要進頁面仍得經產生器的 --images)、Netlify 預覽連結本身(那是產品,不是檢視頁)。hook 只在 Claude Code 生效,且要合進 main、
 * 主資料夾同步之後才生效;其他 provider 與這之前發的頁不受它保護。
 */
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync, realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ensureRuntimeEvidenceDirectory } from '../../lib/governance-runtime-evidence.mjs'
import { splitNulPaths } from '../../lib/git-nul-paths.mjs'
import { verifyBuildManifest } from '../../lib/storybook-static-snapshot.mjs'
import { PRODUCT_VISIBLE } from '../../tools/release-orchestrator.mjs'
import { lastReleaseTag, resolveCurrentVersion } from './public-surface-invariant.mjs'
import { decisionCandidates } from '../../generators/backlog.mjs'
import { createImportReach } from '../../lib/story-import-reach.mjs'
import { mergeRecords, noFigureProblem, operationsIn, recordLine, shotJudge } from '../../lib/review-shots.mjs'
import { scheduledVersionLabel } from '../../lib/schedule-deferral.mjs'
import { mayContainTestOnlyStory, readerVisibleStorySource } from '../../lib/reader-visible-story.mjs'
import { hasAnswerClause, verbatimOnRecord } from '../../lib/user-verbatim.mjs'
import { beforeAskingProblems, readAskFiles } from '../../lib/session-asks.mjs'
import { examplesKept } from '../../lib/example-kept.mjs'
import { DOC_LAYOUT_MODULES, docLayoutChunkPaths } from '../../lib/example-roots-probe.mjs'
import { decisionScope, pictureCommits } from '../../tools/apply-approved-baselines.mjs'
import { ALIGNED_FILE } from '../../lib/caption-only-change.mjs'
import { alignEntryOf, captionOnlyOf, PIXEL_DIFF_PCT_BUDGET, PIXELMATCH_THRESHOLD, CURATED, buildStoryTitleIndex, classifyDiff, componentDirForStoryId, readAligned, writeAlignPlan } from './visual-baseline-diff-report.mjs'
import { largestDiffBlock, PIXEL_DIFF_BLOCK_BUDGET } from '../../lib/visual-audit-exit-policy.mjs'
import pixelmatch from 'pixelmatch'
import { PNG as PngImage } from 'pngjs'
import {
  LEDGER_NOTE_KINDS, LEDGER_REPO_PATH, REVIEW_PAGE_SKIPS, ledgerShapeProblems, parseSpecRef, pathCovers, reviewPageProblems,
} from '../../../packages/design-system/tools/changes/ledger.mjs'
import {
  AI_NOTE_PLACEHOLDER, MANIFEST_RELATIVE, carryNotes, previousPage, removalProblems, REVIEW_PAGE_FORMAT, REVIEW_PAGE_MAX_BYTES, REVIEW_PAGE_MAX_DATA_URIS, decisionAskProblems, emptyAiNotes, jargonProblems, layoutProblems, pageProblems, parseMarker, sizeProblems, skeletonDigest, themeProblems,
} from '../../../packages/design-system/ds-canonical/hooks/lib/review-page-guard.mjs'
import { maskComments } from '../../lib/source-comments.mjs'
import { changedCode } from '../../lib/mutant-list-changes.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const PKG = 'packages/design-system'
const BACKLOG_PATH = 'governance/backlog/items.json'
export const BASELINE = /^infra\/governance\/baseline\/visual\/.*\.png$/
const SPEC = /\.spec\.md$/
const STORY = /\.stories\.(tsx?|jsx?)$/
const DOCS_PAGE = /\.(anatomy|principles)\.stories\.(tsx?|jsx?)$|\.mdx$/

// ── 文字工具(純函式)──────────────────────────────────────────────────────────────
/** 規格字的正規化:行號引用(檔名:行 / #L行)與空白不算意思;其餘一字不差。 */
export function normalizeProse(text) {
  return String(text)
    .replace(/(\.[A-Za-z]+):\d+(?:\s*[-–]\s*\d+)?/g, '$1:N')
    .replace(/#L\d+(?:-L?\d+)?/g, '#L')
    .replace(/\s+/g, ' ')
    .trim()
}

// ── 只改指標的段落不算改(2026-12-12 BL-373 拆檔 / BL-378 指標修正;規格核對 pointers-review.md 必修 3)────────────
// 指標 = 指向實作或文件的字:反引號裡的 hook 名(`useXxx`)、檔案路徑(反引號裡含 / 或以副檔名結尾;`x.spec.md` 不加反引號也算)、
// 緊跟在路徑後面的段名「…」。換掉、補上、拿掉這些字(連同只包著它們的括號與頓號),規則本身沒變 —— 與行號同理,不算段落改動。
// 元件名(`<Button>` / `FileUpload`)、常數、token、class、參數值、沒跟在路徑後面的段名都不算指標:換了可能就是換了做法 / 換了規則,照算改動。
// 逐字(中日韓字一字一格)比最長共同子序列,每一處差異拿掉指標後兩邊都只剩空白或括號頓號才算「只改指標」;差異區太大(> POINTER_DIFF_CELLS)照算改動。
const POINTER_TOKEN = /`[^`\n]*`|「[^」\n]*」|\s+|[A-Za-z0-9_$.\-/@~#:[\]]+|[\s\S]/gu
const HOOK_POINTER = /^`use[A-Z][A-Za-z0-9]*(?:\(\))?`$/
const PATH_POINTER = /^`(?:\.{1,2}\/)*(?:[\w@.~-]+\/)+[\w@.~[\]-]+(?:#[^`\s]*)?`$|^`[\w.-]+\.(?:tsx?|mjs|cjs|js|mdx?|css|json)(?:#[^`\s]*)?`$|^(?:\.{1,2}\/)*(?:[\w-]+\/)*[\w.-]+\.spec\.md$/
const POINTER_GLUE = /^(?:\s+|[()\uFF08\uFF09、,\uFF0C/])$/
export const POINTER_DIFF_CELLS = 2e7
const isPath = (tok) => PATH_POINTER.test(tok)
// 只改路徑的三種寫法(2026-12-19 BL-465;0.1.0-beta.162 有 7 段只換了腳本路徑仍被當成內容變更):
//   ① 反引號裡的指令(`node scripts/x.mjs --check`):整格不是單一指標,比的時候把格裡的路徑換成同一個記號再比 ——
//      只換了路徑 = 同一個指令(兩邊同一格);指令名、旗標、參數改了照算改動。路徑 = 含 / 而且以副檔名結尾,或單一檔名帶副檔名
//      (副檔名與 PATH_POINTER 同一組再加 .sh;只含 / 沒有副檔名的字(origin/main、--base=a/b)不算路徑,照比)
//   ② 檔頭 frontmatter 的路徑值(`script: scripts/gates/static/audit-orphan-tokens.mjs`):值整個是一個 repo 路徑時當指標,包成反引號再比
//   ③ 大段落:字格的 LCS 超過上限時不再一律算改動,改成逐行比(lineWisePointerless):沒變的行對齊,沒對上的每一塊行再照字格比
const CODE_EXT = '(?:tsx?|mjs|cjs|js|mdx?|css|json|sh)'
const PATH_IN_CODE = new RegExp(`(?:\\.{1,2}/)*(?:[\\w@.~-]+/)+[\\w@.~[\\]-]+\\.${CODE_EXT}(?:#[^\\s\`]*)?|(?<![\\w./-])[\\w-][\\w.-]*\\.${CODE_EXT}(?![\\w/])`, 'g')
const PATH_MARK = '\u0001'
const codeKey = (tok) => tok.replace(PATH_IN_CODE, PATH_MARK)
const FRONTMATTER = /^---\n[\s\S]*?\n---(?=\n|$)/
const FRONTMATTER_PATH_VALUE = new RegExp(`^(\\s*-?\\s*[\\w-]+:[ \\t]*)((?:\\.{1,2}/)*(?:[\\w@.~-]+/)+[\\w@.~[\\]-]+\\.${CODE_EXT})[ \\t]*$`, 'gm')
/** ② 檔頭 frontmatter 裡「整個值是一個 repo 路徑」的那幾行,值包成反引號(之後跟正文反引號裡的路徑同一套判定)。 */
export const pointerForm = (text) => String(text).replace(FRONTMATTER, (fm) => fm.replace(FRONTMATTER_PATH_VALUE, '$1`$2`'))
/** 一串字 → 字格;每格標記拿不拿得掉(指標、路徑後面的段名、括號頓號空白)與比對用的 key(① 反引號指令裡的路徑換成同一個記號)。 */
function pointerTokens(text) {
  const toks = String(text).match(POINTER_TOKEN) ?? []
  let lastSolid = ''
  return toks.map((tok) => {
    const droppable = HOOK_POINTER.test(tok) || isPath(tok) || POINTER_GLUE.test(tok) || (/^「/.test(tok) && isPath(lastSolid))
    if (!/^\s+$/.test(tok)) lastSolid = tok
    return { tok, key: !droppable && /^`/.test(tok) ? codeKey(tok) : tok, droppable }
  })
}
/** 兩段字是否只差指標(見上)。先比正規化後的字(行號、空白),一樣就是一樣。lines = false:不再退到逐行比(逐行比裡每一塊用的)。 */
export function samePointerless(a, b, { lines = true } = {}) {
  const na = normalizeProse(pointerForm(a))
  const nb = normalizeProse(pointerForm(b))
  if (na === nb) return true
  const x = pointerTokens(na)
  const y = pointerTokens(nb)
  let s = 0
  while (s < x.length && s < y.length && x[s].key === y[s].key) s++
  let e = 0
  while (e < x.length - s && e < y.length - s && x[x.length - 1 - e].key === y[y.length - 1 - e].key) e++
  const mx = x.slice(s, x.length - e)
  const my = y.slice(s, y.length - e)
  if (mx.every((k) => k.droppable) && my.every((k) => k.droppable)) return true
  if (mx.length * my.length > POINTER_DIFF_CELLS) return lines ? lineWisePointerless(a, b) : false
  // 最長共同子序列;沒對上的字格每一格都要拿得掉
  const n = mx.length
  const m = my.length
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = mx[i].key === my[j].key ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (mx[i].key === my[j].key) { i++; j++ } else if (dp[i + 1][j] >= dp[i][j + 1]) { if (!mx[i].droppable) return false; i++ } else { if (!my[j].droppable) return false; j++ }
  }
  return mx.slice(i).every((k) => k.droppable) && my.slice(j).every((k) => k.droppable)
}
/**
 * ③ 大段落逐行比(BL-465):空行不算(與 normalizeProse 把空白併掉同理);每一行先算「拿掉指標之後的字」(pointerTokens 裡拿不掉的字格,
 * 反引號指令用換掉路徑的 key),照這個逐行比最長共同子序列 —— 對上的兩行只差指標;沒對上的每一塊(兩邊相鄰的沒對上的行)接成一串
 * 再照字格比(samePointerless,不再退回逐行;例:一行拆成兩行)。每一塊都只差指標才算「只改指標」;行數多到比不了(> POINTER_DIFF_CELLS)照算改動。
 */
export function lineWisePointerless(a, b) {
  const rows = (t) => pointerForm(t).split('\n').map((l) => normalizeProse(l)).filter(Boolean)
  const x = rows(a)
  const y = rows(b)
  if (x.length * y.length > POINTER_DIFF_CELLS) return false
  const solid = (line) => pointerTokens(line).filter((k) => !k.droppable).map((k) => k.key).join('\u0002')
  const kx = x.map(solid)
  const ky = y.map(solid)
  const { removed, added } = changedLineIndices(kx, ky)
  // changedLineIndices 走同一條 LCS 路徑:沒對上的行在兩邊各自連成一段段,依對齊位置切成塊
  const rem = new Set(removed)
  const add = new Set(added)
  const blocks = []
  let i = 0
  let j = 0
  while (i < x.length || j < y.length) {
    if (i < x.length && j < y.length && !rem.has(i) && !add.has(j)) { i++; j++; continue }
    const block = { xs: [], ys: [] }
    while (i < x.length && rem.has(i)) block.xs.push(x[i++])
    while (j < y.length && add.has(j)) block.ys.push(y[j++])
    if (!block.xs.length && !block.ys.length) break
    blocks.push(block)
  }
  return blocks.every(({ xs, ys }) => samePointerless(xs.join(' '), ys.join(' '), { lines: false }))
}

// ── 拆檔(2026-12-12 BL-373;必修 3「排除理由跟著搬」)──────────────────────────────────────────────
// 新規格檔頭寫 `<!-- @split-from: <repo 路徑>.spec.md -->`(可多行)= 段落從那份規格原文搬來。上一個發布 tag 還沒有這個檔時:
// 段落改跟來源檔在 tag 的同名段比(標題層級不計;一樣 = 只是搬家,不是候選),來源檔裡搬走的段不當成刪掉;
// 涵蓋來源檔的條目也涵蓋搬過來的段,spec-restored 引新檔的行時,「上一個發布 tag 的同一檔」改讀來源檔。
export const SPLIT_FROM = /<!--\s*@split-from:\s*(\S+?\.spec\.md)\s*-->/g
export const splitSources = (text) => [...String(text ?? '').matchAll(SPLIT_FROM)].map((m) => m[1])
/** 那份規格在上一個發布 tag 的字:tag 有就是它;tag 還沒有、檔頭寫了拆檔來源 → 來源檔在 tag 的字(多個接起來);都沒有 → null */
export function baseSpecText(path, readBase, readHead) {
  const own = readBase(path)
  if (own !== null && own !== undefined) return own
  const parts = splitSources(readHead(path)).map((p) => readBase(p)).filter((x) => x !== null && x !== undefined)
  return parts.length ? parts.join('\n\n') : null
}
const headingText = (h) => String(h).replace(/^#+\s*/, '').trim()

/** spec.md 依標題切段(程式碼框裡的 # 不算標題);自動維護的「被引用」段不算內容。 */
export function specSections(text) {
  const out = []
  let cur = { heading: '(檔頭)', start: 1, lines: [] }
  let fence = false
  String(text).split('\n').forEach((line, i) => {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence
    if (!fence && /^#{1,6}\s/.test(line)) { out.push(cur); cur = { heading: line.trim(), start: i + 1, lines: [] } } else cur.lines.push(line)
  })
  out.push(cur)
  return out.filter((s) => !/auto-maintained/.test(s.heading)).map((s) => ({ heading: s.heading, start: s.start, body: s.lines.join('\n') }))
}

/** base → head 意思有變的段落(只改指標不算,見 samePointerless):[{ heading, start(head 行號;刪掉的段 = null), removed }] */
export function changedSpecSections(baseText, headText) {
  const key = (sections) => {
    const seen = new Map()
    return sections.map((s) => { const n = (seen.get(s.heading) ?? 0) + 1; seen.set(s.heading, n); return { ...s, key: `${s.heading}#${n}`, norm: normalizeProse(s.body) } })
  }
  const before = new Map(key(specSections(baseText ?? '')).map((s) => [s.key, s]))
  const after = key(specSections(headText ?? ''))
  const out = []
  for (const s of after) if (!before.has(s.key) || (before.get(s.key).norm !== s.norm && !samePointerless(before.get(s.key).body, s.body))) out.push({ heading: s.heading, start: s.start, removed: false, body: s.body, baseBody: before.get(s.key)?.body ?? '' })
  const afterKeys = new Set(after.map((s) => s.key))
  for (const [k, s] of before) if (!afterKeys.has(k)) out.push({ heading: s.heading, start: null, removed: true, body: '', baseBody: s.body })
  return out
}

/** 拆出去的新檔 vs 來源檔在上一個發布 tag 的同名段(標題層級不計):一樣 = 只是搬家;不一樣或 tag 沒有 = 候選。 */
export function splitSpecSections(sourceBaseTexts, headText) {
  const pool = sourceBaseTexts.flatMap((x) => specSections(x))
  const used = new Set()
  const out = []
  for (const s of specSections(headText ?? '')) {
    const k = pool.findIndex((b, i) => !used.has(i) && headingText(b.heading) === headingText(s.heading))
    if (k >= 0) used.add(k)
    const base = k >= 0 ? pool[k].body : null
    if (base !== null && samePointerless(base, s.body)) continue
    out.push({ heading: s.heading, start: s.start, removed: false, body: s.body, baseBody: base ?? '' })
  }
  return out
}

/** 某一行所在的段落(空行分段)。 */
export function paragraphAt(text, line) {
  const lines = String(text).split('\n')
  if (!Number.isInteger(line) || line < 1 || line > lines.length || !lines[line - 1].trim()) return null
  let a = line - 1
  let b = line - 1
  while (a > 0 && lines[a - 1].trim()) a--
  while (b < lines.length - 1 && lines[b + 1].trim()) b++
  return lines.slice(a, b + 1).join('\n')
}
export const paragraphs = (text) => String(text).split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)

/** 這支檔要不要認 JSX 字(stripComments 的 jsx 選項;呼叫端帶路徑判)。 */
export const hasJsx = (path) => /\.[jt]sx$/.test(String(path))
/**
 * 拿掉 JS / TS / CSS 註解(判法只住 scripts/lib/source-comments.mjs:字串裡的 // 與 /* 不算;jsx = true 時 JSX 字裡的也不算,BL-465 / BL-817 同族),空白併成一格。
 * keepLines = 保留換行(區塊註解換成它佔的換行數),只把行內空白併成一格 —— 給要逐行比的呼叫端(eventOrStateChanges)。
 */
export function stripComments(src, { css = false, keepLines = false, jsx = false } = {}) {
  const out = maskComments(String(src), { kind: css ? 'css' : jsx ? 'tsx' : 'ts' })
  return keepLines ? out.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).join('\n') : out.replace(/\s+/g, ' ').trim()
}

// ── 候選(純函式)────────────────────────────────────────────────────────────────
/**
 * changedFiles = base → head 不同的檔;readBase / readHead(path) 回文字或 null(不存在)。
 * 回 [{ id, type: 'file' | 'spec' | 'baseline', path, section?, start? }]
 */
export function computeCandidates({ changedFiles, readBase, readHead, patterns = PRODUCT_VISIBLE }) {
  const out = []
  const files = [...new Set(changedFiles)].sort()
  // 拆出去的新檔:來源檔 → 搬過去的段名(標題層級不計)
  const movedOut = new Map()
  const splitOf = new Map()
  for (const path of files) {
    if (!SPEC.test(path) || readBase(path) !== null) continue
    const sources = splitSources(readHead(path))
    if (!sources.length) continue
    splitOf.set(path, sources)
    for (const src of sources) {
      const set = movedOut.get(src) ?? new Set()
      for (const s of specSections(readHead(path) ?? '')) set.add(headingText(s.heading))
      movedOut.set(src, set)
    }
  }
  for (const path of files) {
    if (BASELINE.test(path)) { out.push({ id: `baseline:${path}`, type: 'baseline', path }); continue }
    if (SPEC.test(path)) {
      const sources = splitOf.get(path)
      const sections = sources ? splitSpecSections(sources.map((p) => readBase(p) ?? ''), readHead(path)) : changedSpecSections(readBase(path), readHead(path))
      for (const s of sections) {
        if (s.removed && movedOut.get(path)?.has(headingText(s.heading))) continue // 搬到拆出去的新檔,不是刪掉
        out.push({ id: `spec:${path}#${s.heading}`, type: 'spec', path, section: s.heading, start: s.start, removed: s.removed, body: s.body, baseBody: s.baseBody, ...(sources ? { splitFrom: sources } : {}) })
      }
      continue
    }
    if (!patterns.some((re) => re.test(path))) continue
    if (STORY.test(path) && !readerVisibleChanged(readBase(path), readHead(path), path)) continue
    out.push({ id: `file:${path}`, type: 'file', path })
  }
  return out
}

/** story 檔讀者看得到的部分有沒有變(test-only 範例不算;同 release-orchestrator 產品指紋的 reader-visible-stories-v1)。 */
export function readerVisibleChanged(baseText, headText, path) {
  const view = (text) => {
    if (text === null || text === undefined) return null
    if (!mayContainTestOnlyStory(text)) return text
    const v = readerVisibleStorySource(text, path)
    if (!v) return text // 解析不了 → 照整檔比(判不準只會多上頁)
    return v.hidden ? '' : v.source
  }
  return view(baseText) !== view(headText)
}

// ── 帳本條目 ↔ 候選 ──────────────────────────────────────────────────────────────
/** 一節裡每一條:{ id, kind, entry }(noVisibleChange 沒有 id,用位置當 id) */
export function sectionEntries(section, version) {
  const rows = []
  for (const e of section.changes ?? []) rows.push({ id: e.id, kind: 'changes', entry: e })
  for (const kind of Object.keys(LEDGER_NOTE_KINDS)) for (const e of section[kind] ?? []) rows.push({ id: e.id, kind, entry: e })
  ;(section.noVisibleChange ?? []).forEach((e, i) => rows.push({ id: `${version}/noVisibleChange[${i}]`, kind: 'noVisibleChange', entry: e }))
  return rows
}

/** 涵蓋候選的條目:paths 涵蓋那個檔;規格段落另認 spec 欄指到同一檔、段名是那一段的標題或寫在那一段裡(粗體小標)的條目。 */
export function coveringRows(candidate, rows) {
  // 拆出去的段:涵蓋來源檔的條目也涵蓋它(內容是從那裡搬來的)
  const where = [candidate.path, ...(candidate.splitFrom ?? [])]
  return rows.filter(({ entry }) => {
    if ((entry.paths ?? []).some((p) => where.some((w) => pathCovers(p, w)))) return true
    if (candidate.type !== 'spec') return false
    const ref = parseSpecRef(entry.spec)
    return Boolean(ref && where.includes(`${PKG}/${ref.path}`) && (candidate.section.includes(ref.section) || String(candidate.body ?? '').includes(ref.section)))
  })
}

/** 元件程式:會進建置、又不是範例 / 說明頁 / 展示站設定的檔。 */
export const isComponentCode = (path) => PRODUCT_VISIBLE.some((re) => re.test(path)) && !CARD_TEXT_FILE.test(path)
/**
 * 比較起點在一版中途時,起點就登記好、之後沒再動的條目(BL-1393)。三件都成立才算,少一件就照列:
 *   條目在起點那份帳本同一節就一字不差(比種類與整條內容;noVisibleChange 沒有 id,不比位置);
 *   條目寫了待辦編號(沒寫就查不了後續提交);
 *   起點之後沒有提交寫到那幾個編號、又改到元件程式(只看登記有沒有變會漏掉補修;說明任何一處提到就算,判不準只會多列)。
 * 起點就是發布標籤(releaseCommit)→ 一條都不算:那一版的東西還沒有人看過。
 */
export function carriedRows({ rows, baseRows, codeCommits, baseCommit, releaseCommit }) {
  if (baseCommit === releaseCommit) return new Set()
  const key = (row) => JSON.stringify([row.kind, row.entry])
  const had = new Set(baseRows.map(key))
  const moved = (id) => codeCommits.some((message) => namesBacklog(message, id))
  return new Set(rows.filter((row) => had.has(key(row)) && row.entry.backlog?.length && !row.entry.backlog.some(moved)))
}
/** git log(每筆 \x1e 說明 \0 檔名清單)→ 改到元件程式的那幾筆的說明全文。 */
export const componentCommits = (log) => log.split('\x1e').slice(1).map((s) => s.split('\0')).filter(([, files]) => files.split('\n').some(isComponentCode)).map(([message]) => message)
function namesBacklog(text, id) { return new RegExp(`${id}(?!\\d)`).test(text) }

// ── 理由驗證(純函式;ctx 提供讀檔與 git 查詢)──────────────────────────────────────
// 規格還原類(BL-328 parts 4;錨例 161 BL-303 / BL-306):依賴升版的回歸在同一版修回、畫面回到上一版,但規則句是這一版才寫進規格
// —— spec-restored 證的是「規則上一版就有」,這類證不出(上一版沒有那句)。能證「畫面跟上一版一樣」的只有同機量測:
// imperceptible(拍得到那個畫面或互動的場景、前後差異 ≤ 門檻)。驗不過的明細指出這條路,不另開一種不量就放行的理由。
// spec-restored 引的規則要跟被排除的那個候選有關(2026-12-19 BL-462;錨例:162 FileItem.outer-style-merge 引 file-item.spec.md:127
// 同時涵蓋 DataTable / DropdownMenu / Sidebar / Textarea 四個檔、審查者 e3 引檔頭 frontmatter 那一行就過)。照 BL-462 suggestion 兩句都要:
//   (0) 引的那一行要是規則句:不在檔頭 frontmatter、不是標題、不在程式碼框裡(那幾行很少改,引了就「段落未變」,證不出任何規則);
//   (1) 引的規格檔要是被排除候選所屬元件 / 範例的規格 —— 同一個元件目錄(src/components|patterns|tokens/<X>/),或那份規格檔頭
//       @split-from 的來源在這個目錄;基準圖的所屬元件照 curated 場景對照(shotsFor 同一份,ctx.shots)。
//       共用規格(src/patterns、src/tokens 底下)本來就管好幾個元件,不要求同一個目錄,只驗 (2)(BL-1393);別的元件的規格照樣不收;
//   (2) 規則句(rule,沒寫就是引的那一行)要出現在該候選的改動裡,或指名該元件(目錄名 <X>,或那個目錄匯出的元件名,BL-1393)。「改動裡」= 這一版新增或改到的行
//       (連續的一段算一處)自己寫了那句規則,或同時寫了那份規格的檔名與引的那一段的段名「…」(本 repo 程式註解引規格的寫法);基準圖沒有字,只能指名。
//       舊註解剛好在改動旁不算(BL-756;錨例:0.1.0-beta.168 dialog.tsx 對 167 的 10 行改動只有 :384-385 命中,那是 Popover 條目的改動,
//       命中的是 :389-390 的舊註解;Dialog 條目自己的 :92-94、:372-374 沒引那句規則。舊版「改到的行前後 8 行」的固定視窗把別的條目的改動旁的
//       舊引用也算進來,同 hover-instant-invariant.mjs 由「上下 8 行」改「同一個宣告單位」那一型)。
// 共用檔(lib、hooks、styles …,不在任何元件目錄)沒有「所屬元件」,(1) 沒有對象可比,只驗 (2) 的「附近」—— 這是對 suggestion 的推導,
// 不是原文;若改成共用檔一律上頁,這一版 Dialog.content-above-mask-operable 的 lib/overlay-modal-mask.ts(改動旁就寫著引的那一段)會被誤擋。
// 判不準只會讓它上頁。規格段落的候選另有同一份規格的判定(sameSpec,verifyReason),不走 (1)(2)。
const OWN_DIR = /^((?:packages\/[^/]+\/)?src\/(?:components|patterns|tokens)\/[^/]+)\//
/** 管好幾個元件的共用規格。 */
const SHARED_SPEC = /^(?:packages\/[^/]+\/)?src\/(?:patterns|tokens)\//
/** 候選檔所屬元件的目錄(src/components|patterns|tokens/<X>);共用檔回 null。 */
export const componentDirOf = (path) => OWN_DIR.exec(String(path))?.[1] ?? null
const dirOf = (path) => String(path).split('/').slice(0, -1).join('/')
/** 規格檔第 line 行是哪一種:frontmatter / heading / code / prose(空行由呼叫端先擋)。 */
export function specLineKind(text, line) {
  const lines = String(text).split('\n')
  if (lines[0] === '---') { const end = lines.indexOf('---', 1); if (end > 0 && line <= end + 1) return 'frontmatter' }
  let fence = false
  for (let k = 0; k < line - 1; k++) if (/^\s*(```|~~~)/.test(lines[k])) fence = !fence
  if (fence || /^\s*(```|~~~)/.test(lines[line - 1] ?? '')) return 'code'
  return /^#{1,6}\s/.test(lines[line - 1] ?? '') ? 'heading' : 'prose'
}
const squash = (t) => String(t).replace(/\s+/g, ' ').trim()
const escapeRe = (t) => String(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** 引的規則句寫在候選的改動裡嗎(BL-462 (2);BL-756:只認這一版新增或改到的行,連續的一段算一處;候選檔讀不到 → 不算)。 */
function ruleNearChange({ candidate, ctx, ruleText, files, heading }) {
  const head = ctx.readHead(candidate.path)
  if (head === null || head === undefined) return false
  const y = String(head).split('\n')
  const { added } = changedLineIndices(String(ctx.readBase(candidate.path) ?? '').split('\n'), y)
  const hunks = []
  for (const k of [...added].sort((a, b) => a - b)) { const last = hunks.at(-1); if (last && k === last[1] + 1) last[1] = k; else hunks.push([k, k]) }
  return hunks.some(([a, b]) => {
    const text = squash(y.slice(a, b + 1).join('\n'))
    return (ruleText.length >= 4 && text.includes(ruleText)) || (files.some((f) => text.includes(f)) && text.includes(heading))
  })
}
/** 一支 .tsx 匯出的元件名(大寫開頭、不是全大寫的常數)。 */
export function componentExports(source) {
  const direct = [...source.matchAll(/^export (?:default )?(?:function|const|class) (\w+)/gm)].map((m) => m[1])
  const listed = [...source.matchAll(/^export \{([^}]*)\}/gm)].flatMap((m) => m[1].split(',').map((x) => x.trim().split(/\s+as\s+/).pop()))
  return [...new Set([...direct, ...listed])].filter((x) => /^[A-Z]\w*[a-z]\w*$/.test(x))
}
/** BL-462 (0)–(2):回 null(有關)或一句沒過的原因。 */
export function specRestoredRelation({ specPath, line, specHead, rule, candidate, ctx }) {
  const kind = specLineKind(specHead, line)
  if (kind !== 'prose') return `${specPath}:${line} ${({ frontmatter: '在檔頭 frontmatter 裡', heading: '是標題', code: '在程式碼框裡' })[kind]},不是規則句 —— 引規則所在的那一行`
  if (candidate.type === 'spec') return null
  const ruleText = squash(rule ?? String(specHead).split('\n')[line - 1])
  const file = specPath.split('/').pop()
  // 拆檔:改動旁的註解可能還寫著來源檔的檔名(規則句是從那裡原文搬來的),一起認
  const files = [specPath, ...splitSources(specHead)].map((x) => x.split('/').pop())
  const section = specSections(specHead).filter((x) => x.start <= line).pop()
  const heading = `「${String(section?.heading ?? '').replace(/^#+\s*/, '').replace(/[(（].*$/, '').trim()}」`
  const isImage = candidate.type === 'baseline'
  const own = isImage ? ((ctx.shots?.() ?? []).find((s) => s.file === candidate.path.split('/').pop())?.dir ?? null) : componentDirOf(candidate.path)
  if (!own) {
    if (isImage) return `判不出 ${candidate.path} 屬於哪個元件(curated 場景對不到元件目錄)—— 證不出引的規格是它的`
    return ruleNearChange({ candidate, ctx, ruleText, files, heading })
      ? null
      : `${candidate.path} 是共用檔(沒有所屬元件),這一版改到的行裡沒有那句規則、也沒有寫 ${file}${heading}(舊註解剛好在旁邊不算)—— 證不出這個改動照的是那一條`
  }
  const name = own.split('/').pop()
  if (!SHARED_SPEC.test(specPath) && ![specPath, ...splitSources(specHead)].map(dirOf).includes(own)) return `${specPath} 不是 ${name} 的規格(不在 ${own}/,檔頭也沒有從那裡拆出來的 @split-from)—— 引 ${name} 自己規格裡的那一句`
  if ([name, ...(ctx.exportedNames?.(own) ?? [])].some((x) => new RegExp(`(^|[^A-Za-z0-9_-])${escapeRe(x)}($|[^A-Za-z0-9_-])`).test(ruleText))) return null
  if (!isImage && ruleNearChange({ candidate, ctx, ruleText, files, heading })) return null
  return isImage
    ? `規則句沒指名 ${name}(基準圖沒有字可比「附近」)—— 規則句要寫出它管的是 ${name}`
    : `規則句沒出現在 ${candidate.path} 這一版改到的行裡(也沒寫 ${file}${heading};舊註解剛好在旁邊不算),也沒指名 ${name} —— 在改動那幾行的註解寫 ${file}${heading},或引指名 ${name} 的那一句`
}

/** 引的那一句是不是 AI 推的:有寫 rule → 看含 rule 的那一句(到句號為止);沒寫 → 看整行。 */
export function inferredRule(specText, line, rule) {
  const text = String(specText).split('\n')[line - 1] ?? ''
  if (rule === undefined) return text.includes('【AI 推導')
  const at = text.indexOf(rule)
  if (at < 0) return false
  // 句子到句號為止;句號後面緊接著的括號、來源註記還是在講這一句(「…撐滿。(【AI 推導】…)」)
  const stop = text.indexOf('。', at + rule.length)
  const tail = stop < 0 ? '' : /^\s*(?:[(（【][^。]*。?)*/.exec(text.slice(stop + 1))[0]
  if ((text.slice(text.lastIndexOf('。', at) + 1, stop < 0 ? text.length : stop + 1) + tail).includes('【AI 推導')) return true
  // 標記寫在外層或這一段的開頭:同一節裡上面的引言(>)或「本段 / 以下…」那一行、父項清單、這一節與上層的標題
  const lines = String(specText).split('\n')
  const marked = (l) => l.includes('【AI 推導')
  const indent = (l) => /^\s*/.exec(l)[0].length
  let deep = indent(text)
  let level = 7
  for (let k = line - 2; k >= 0; k--) {
    const l = lines[k]
    const h = /^(#{1,6})\s/.exec(l)?.[1].length
    if (h) { if (h < level) { level = h; if (marked(l)) return true } continue }
    if (level < 7 || !l.trim()) continue
    if (marked(l) && (l.startsWith('>') || /(?:本段|本節|以下|下列|下面|這一?[段節])/.test(l))) return true
    if (indent(l) < deep && /^\s*(?:[-*+]|\d+\.)\s/.test(l)) { deep = indent(l); if (marked(l)) return true }
  }
  return false
}
export const RESTORED_ROUTE = '畫面回到上一版(例:依賴升版的回歸在這版修回)要證就寫 imperceptible:同機量測拍得到那個畫面或互動的場景(scripts/data/visual-assertions.json)、前後差異 ≤ 門檻才不上頁;拍不到就上頁'
/**
 * ctx = { readBase(path), readHead(path), backlog: Map<id, item>, commitsTouching(path) → [{ sha, message }] }
 * 回 { ok, detail }
 */
export function verifyReason(reviewPage, candidate, ctx) {
  if (!reviewPage) return { ok: false, detail: '條目沒有 reviewPage 排除理由' }
  const shape = reviewPageProblems(reviewPage, 'reviewPage')
  if (shape.length) return { ok: false, detail: shape.join(';') }
  const kind = reviewPage.skip
  if (candidate.type === 'spec' && kind !== 'decided' && kind !== 'asked') {
    // 規格段落本身就是內容:這一段這版多了【AI 推導】= 新推出的規則,只有 user 拍板(decided)或改成問 user 的一題(asked)能排除
    const marks = (t) => String(t ?? '').split('【AI 推導').length - 1
    if (marks(candidate.body) > marks(candidate.baseBody)) {
      const line = changedParagraphs(candidate, ctx).find((p) => p.includes('【AI 推導')) ?? ''
      return { ok: false, detail: `這一段這版多了【AI 推導】(新推出的規則,不是照舊):${line.slice(0, 60)}…` }
    }
  }
  if (kind === 'spec-restored') {
    const m = /^(.+\.spec\.md):(\d+)$/.exec(reviewPage.spec)
    const head = ctx.readHead(m[1])
    if (head === null) return { ok: false, detail: `${m[1]} 在 head 不存在` }
    const para = paragraphAt(head, Number(m[2]))
    if (!para) return { ok: false, detail: `${reviewPage.spec} 是空行或超出檔尾` }
    // 依據是 AI 從原話推的,不是 user 說的:畫面照它改,user 一定要看(user 2026-12-22 在頁上抓到主頁首的分隔線;BL-540)
    if (candidate.type !== 'spec' && inferredRule(head, Number(m[2]), reviewPage.rule)) return { ok: false, detail: `${reviewPage.spec} 那條規則標了【AI 推導】—— 是推的,不是 user 說的,畫面要給 user 看` }
    // 拆出去的新檔在上一個發布 tag 不存在:改讀檔頭 @split-from 的來源檔(規則句是從那裡原文搬來的)
    const base = baseSpecText(m[1], ctx.readBase, ctx.readHead)
    if (base === null) return { ok: false, detail: `${m[1]} 在上一個發布 tag 不存在 —— 新規格不是「修回」` }
    // BL-462:引的規則要跟這個候選有關;放在「規則照舊」驗完之後 —— 規則這版才寫的,明細先指出同機量測那條路
    const related = (ok) => { const why = specRestoredRelation({ specPath: m[1], line: Number(m[2]), specHead: head, rule: reviewPage.rule, candidate, ctx }); return why ? { ok: false, detail: why } : ok }
    if (candidate.type === 'spec') {
      // 規格段落的改動:引的規則要在同一份規格(拆檔的新舊兩份算同一份),而且改動的每一段都要含那句規則、或用「段名」指回規則所在的那一段
      const sameSpec = m[1] === candidate.path || (candidate.splitFrom ?? []).includes(m[1]) || splitSources(head).includes(candidate.path)
      if (!sameSpec) return { ok: false, detail: `規格段落的改動要引同一份規格(${candidate.path})裡沒變的規則` }
      const ruleSection = specSections(head).filter((x) => x.start <= Number(m[2])).pop()
      const pointer = `「${String(ruleSection?.heading ?? '').replace(/^#+\s*/, '').replace(/[(（].*$/, '').trim()}」`
      const loose = changedParagraphs(candidate, ctx).filter((p) => !(reviewPage.rule && p.includes(reviewPage.rule)) && !p.includes(pointer))
      if (loose.length) return { ok: false, detail: `改動的段落沒有那句規則、也沒指回 ${pointer}:${loose[0].slice(0, 60)}…` }
    }
    if (reviewPage.rule !== undefined) {
      // 那一段這版補了說明(例:依賴版本註記),但規則句本身沒變:規則句要逐字在那一行、也逐字在上一個發布 tag 的同一檔
      if (!String(head.split('\n')[Number(m[2]) - 1]).includes(reviewPage.rule)) return { ok: false, detail: `${reviewPage.spec} 那一行沒有規則句「${reviewPage.rule.slice(0, 40)}」` }
      if (!base.includes(reviewPage.rule)) return { ok: false, detail: `規則句「${reviewPage.rule.slice(0, 40)}」上一個發布 tag 沒有 —— 這版新寫的規則不是「修回」;${RESTORED_ROUTE}` }
      return related({ ok: true, detail: `${reviewPage.spec} 的規則句相對上一個發布 tag 未變` })
    }
    const norm = normalizeProse(para)
    if (!paragraphs(base).some((p) => normalizeProse(p) === norm)) {
      const line = normalizeProse(head.split('\n')[Number(m[2]) - 1] ?? '')
      const isNew = line && !normalizeProse(base).includes(line)
      return { ok: false, detail: `${reviewPage.spec} 所在的段落這一版改過 —— 不是照舊規則${isNew ? `;那一行是這一版才寫的(上一個發布 tag 沒有)—— 這版新寫的規則不是「修回」;${RESTORED_ROUTE}` : ''}` }
    }
    return related({ ok: true, detail: `${reviewPage.spec} 段落相對上一個發布 tag 未變` })
  }
  if (kind === 'decided') return verifyDecided(reviewPage, candidate, ctx)
  if (kind === 'asked') {
    // 不是排除:這條改動改由待辦正本那一項代表,「要你看」不重出 —— 還在問 → 頁面「要你決定」(decisionCandidates 同一支);
    // user 已答、下一版做 → 頁面「已定案、下一版做」一行(userAnswer)。兩種都不是 → 沒有東西代表它,照常上頁
    const id = reviewPage.backlog
    const item = ctx.backlog.get(id)
    if (!item) return { ok: false, detail: `待辦正本沒有 ${id}` }
    if (decisionCandidates({ items: [item] }).length) return { ok: true, asked: id, detail: `改由決策題 ${id} 代表(頁面「要你決定」)` }
    const answer = userAnswer(item)
    if (answer) return { ok: true, settled: id, detail: `${id} user 已答(${answer.date ?? '日期未寫'}「${answer.quote.slice(0, 30)}…」),下一版做(頁面「已定案、下一版做」)` }
    return { ok: false, detail: `${id} 不是決策題(open / in-progress、不是 userHold、user-decision 或 askUser),也不是 user 已答的未結 user 類待辦(source 要有一則不全是問句的原話)—— 沒有東西代表它就照常上頁` }
  }
  if (kind === 'docs-only') {
    if (candidate.type === 'baseline') return verifyDocsBaseline(candidate, ctx)
    if (candidate.type !== 'file') return { ok: false, detail: 'docs-only 只用在說明頁、說明頁共用的樣式與標準圖' }
    if (DOC_LAYOUT_MODULES.test(candidate.path)) return { ok: true, detail: '說明頁排版用的小工具(DOC_LAYOUT_MODULES),不是元件也不是範例' }
    if (DOC_STYLE_FILE.test(candidate.path)) {
      const why = docStyleProblem(ctx.readBase(candidate.path), ctx.readHead(candidate.path), ctx.styleUsers)
      return why ? { ok: false, detail: `${candidate.path}:${why}` } : { ok: true, detail: '只定義說明文字的樣式,元件與範例都沒用到' }
    }
    if (STORY.test(candidate.path) && !readerVisibleChanged(ctx.readBase(candidate.path), ctx.readHead(candidate.path), candidate.path)) return { ok: true, detail: '只動 test-only 範例' }
    if (!DOCS_PAGE.test(candidate.path)) return { ok: false, detail: `${candidate.path} 不是說明頁(*.anatomy / *.principles.stories.tsx / *.mdx)` }
    const touched = componentLinesTouched(ctx.readBase(candidate.path), ctx.readHead(candidate.path))
    if (touched.length) return { ok: false, detail: `改到元件標籤或它的屬性(範例本身變了):${touched[0].trim().slice(0, 80)}` }
    return { ok: true, detail: '說明頁、改動的行都不在元件標籤裡' }
  }
  if (kind === 'imperceptible') return verifyImperceptible(candidate, ctx)
  if (kind === 'text-only') {
    if (candidate.type !== 'file') return { ok: false, detail: '規格與基準圖的字就是內容,text-only 只用在程式 / 範例檔(字的意思變了改列決策題)' }
    const a = ctx.readBase(candidate.path)
    const b = ctx.readHead(candidate.path)
    if (a === null || b === null) return { ok: false, detail: '新增或刪除的檔不是只改註解' }
    const changed = changedCode(a, b, candidate.path)
    if (changed === null) return { ok: false, detail: '讀不懂這份檔(語法錯,或不是程式與樣式檔),分不出是不是只改註解' }
    return changed.length
      ? { ok: false, detail: '拿掉註解後仍有差異(程式或字串改了)' }
      : { ok: true, detail: '拿掉註解後與上一個發布 tag 相同' }
  }
  return { ok: false, detail: `不認得的理由 ${kind}` }
}

// ── 說明文字的共用樣式與標準圖(docs-only 的另外兩種檔;BL-540)────────────────────────────────
// 起因:docs-only 原本只收說明頁檔本身,共用樣式檔與標準圖都收不進來,「說明頁的字變大」因此被逼上頁
//(user 2026-12-22 在頁上問「非元件也非元件範例的地方…按照規範不需要給我看吧」)。
/** 說明頁共用的樣式檔。內容由 docStyleProblem 驗,不是靠檔名放行。 */
export const DOC_STYLE_FILE = /(^|\/)stories-helpers\/[^/]+\.css$/
const DOC_STYLE_NAME = /^document-[a-z0-9-]+$/
/** 樣式檔最外層的每一段:[選擇器或 at-rule, 內容]。 */
function cssBlocks(text) {
  const s = stripComments(String(text ?? ''), { css: true })
  const out = []
  let depth = 0
  let start = 0
  let head = ''
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '{') { if (depth === 0) { head = s.slice(start, i).trim(); start = i + 1 } depth += 1 }
    else if (s[i] === '}') { depth -= 1; if (depth === 0) { out.push([head, s.slice(start, i)]); start = i + 1 } }
    else if (s[i] === ';' && depth === 0) { const rule = s.slice(start, i).trim(); if (rule) out.push([rule, '']); start = i + 1 }
  }
  return out
}
const DOC_TAG = /^(?:a|p|h[1-6]|ul|ol|li|code|pre|kbd|strong|em|blockquote|hr|table|caption|thead|tbody|tfoot|tr|th|td|figcaption)$/
const SPACING_ONLY = (decls) => decls.split(';').map((d) => d.trim()).filter(Boolean).every((d) => /^margin(-[a-z-]+)?\s*:/.test(d) || /^@apply(\s+document-[a-z0-9-]+)+$/.test(d))
/** 拿掉 `:not(…)`(裡面可以再有括號):它只縮小對象,不加對象。 */
function withoutNot(selector) {
  let s = selector
  for (let at = s.indexOf(':not('); at !== -1; at = s.indexOf(':not(', at)) {
    let end = at + 5
    for (let depth = 1; end < s.length && depth > 0; end++) depth += s[end] === '(' ? 1 : s[end] === ')' ? -1 : 0
    s = s.slice(0, at) + s.slice(end)
  }
  return s
}
/**
 * 說明樣式裡的巢狀規則會套到放在說明版面裡的元件:對象要是說明文字的標籤(段落、清單、表格格子…)或 document-* 的節點;
 * 只排間距的不限對象(範例被推開,樣子沒變)。回第一條不合的選擇器;都合回 null。
 */
function nestedLeak(body) {
  for (const [head, inner] of cssBlocks(body)) {
    if (!inner) continue
    const selector = head.split(';').pop().trim()
    const deeper = nestedLeak(inner)
    if (deeper) return deeper
    if (/^@(media|supports)\b/.test(selector) || /^@variant\s+(?:(?:max|min)-)?(?:sm|md|lg|xl|2xl)$/.test(selector)) continue // 只是寬度條件,裡面的規則上面已逐條看過
    let depth = 0
    const parts = ['']
    for (const ch of selector) { if (ch === '(') depth += 1; if (ch === ')') depth -= 1; if (depth === 0 && /[\s>+~]/.test(ch)) { if (parts.at(-1)) parts.push('') } else parts[parts.length - 1] += ch }
    const compounds = parts.filter(Boolean)
    if (compounds.length === 1 && compounds[0].startsWith('&')) continue // 自己(&:is(ol)、&::before)
    const own = inner.replace(/[^;{}]*\{[^{}]*\}/g, '')
    if (SPACING_ONLY(own)) continue
    const names = (c) => [...withoutNot(c.replace(/\[[^\]]*\]/g, '')).replace(/::?[a-z-]+/g, ' ').matchAll(/[.#]?[A-Za-z][\w-]*/g)].map((m) => m[0])
    const attrs = (selector.match(/\[[^\]]*\]/g) ?? []).filter((a) => !a.startsWith('[data-document-'))
    const isDoc = (n) => DOC_TAG.test(n) || n.startsWith('.document-')
    const last = names(compounds.at(-1))
    const inTable = compounds.slice(0, -1).flatMap(names).some((n) => /^(thead|tbody|tfoot|tr)$/.test(n))
    if (attrs.length || last.some((n) => !isDoc(n)) || (!last.length && !inTable)) return selector
  }
  return null
}
/**
 * 這份樣式檔是不是只給說明文字用:每一段都是 `@utility document-*`,或 :root 裡只有 --document-* 變數;而且元件、範例檔沒有用到這些樣式名
 *(styleUsers = 用到的元件程式檔;說明頁排版模組與範例檔不列 —— 範例檔自己用到的那幾處由標準圖的範例骨架比)。回 null 或原因。
 */
export function docStyleProblem(baseText, headText, styleUsers) {
  const names = new Set()
  for (const text of [baseText, headText]) for (const [head, body] of cssBlocks(text)) {
    const utility = /^@utility\s+(\S+)$/.exec(head)?.[1]
    if (utility && DOC_STYLE_NAME.test(utility)) {
      const token = /(?:^|[;{\s])(--(?!document-)[a-z0-9-]+)\s*:/.exec(body)?.[1]
      if (token) return `${utility} 裡改了 ${token} —— 放在裡面的元件會跟著變`
      const leak = nestedLeak(body)
      if (leak) return `${utility} 裡的「${leak.slice(0, 40)}」不是說明文字的節點 —— 可能改到放在裡面的元件`
      names.add(utility)
      continue
    }
    if (head === ':root') {
      const other = body.split(';').map((d) => d.trim()).filter(Boolean).find((d) => !d.startsWith('--document-'))
      if (!other) continue
      return `:root 裡有不是 --document-* 的宣告(${other.slice(0, 40)})—— 會改到元件`
    }
    return `有不是說明文字樣式的規則(${head.slice(0, 60)})—— 證不出只影響說明文字`
  }
  if (typeof styleUsers !== 'function') return '查不到哪些元件用到這些樣式名(量不到不當成沒有)'
  const users = styleUsers([...names])
  if (!Array.isArray(users)) return '查不到哪些元件用到這些樣式名(量不到不當成沒有)'
  return users.length ? `元件用到了說明文字的樣式(${users.slice(0, 2).join('、')})—— 改它會改到元件` : null
}
/** 一份量測裡的一張圖,寫成歸因報告那支判定(captionOnlyOf)吃的樣子。aligned = 這一對的對齊重拍,沒有就不帶。 */
function captionSide(record, file, aligned = null) {
  const bytes = record.read(file)
  const measure = record.outlineOf?.(file)
  return { bytes, png: PngImage.sync.read(bytes), blocks: measure ? { [file]: { ...measure, pngSha256: createHash('sha256').update(bytes).digest('hex') } } : null, aligned }
}
/** 標準圖:同一台機器量的兩份,元件一個像素都沒變、差別只在說明文字。跟換圖工具同一支判定,不另寫一份。量不到不當成沒變。 */
function verifyDocsBaseline(candidate, ctx) {
  const file = candidate.path.split('/').pop()
  const pair = measurementPair(ctx)
  if (pair.problem) return { ok: false, detail: pair.problem }
  if (!pair.base.read(file)) return { ok: false, detail: `上一版沒有 ${file} 這一則 —— 新的範例,不是只有說明字變` }
  if (!pair.head.read(file)) return { ok: false, detail: `${file} 這一版沒拍到(量不到不當成沒變)` }
  const aligned = ctx.sameMachine.alignedOf?.(pair.base.commit, pair.head.commit) ?? null
  const [old, head] = [captionSide(pair.base, file, aligned?.old), captionSide(pair.head, file, aligned?.new)]
  // 兩份圖一樣(標準圖落後才換的):看得到的部分沒變;畫面外的靠骨架
  if (old.png.width === head.png.width && old.png.height === head.png.height && old.png.data.equals(head.png.data)) {
    const kept = examplesKept(pair.base.outlineOf?.(file) ?? null, pair.head.outlineOf?.(file) ?? null)
    return kept.kept === true ? { ok: true, detail: `標準圖:同一台機器拍的兩版逐像素相同,${kept.detail}` } : { ok: false, detail: `${file}:${kept.detail}` }
  }
  const proof = captionOnlyOf(file, old, head)
  return proof.proven ? { ok: true, detail: `標準圖只有說明文字不同:${proof.blocks.length} 塊範例逐像素沒變` } : { ok: false, detail: `${file}:${proof.reason}` }
}

/** seen 那則原話的出處要指向 user 看的頁面或預覽(網址,或寫明是哪一頁),或寫明圖檔的對話截圖(user 2026-12-12「有圖給我看就先給我，最後成品頁只放我沒確認過的」:
 *  對話裡傳的成品截圖也是看過成品的管道;只寫「對話」不算 —— 要寫出是哪幾張 .png,證得出看的是畫面、不是聽描述)。 */
const PAGE_REF = /https?:\/\/|檢視頁|發版前檢視|確認頁|總覽頁|預覽|審核頁|查證頁|對照頁|研究頁|deploy-preview|artifact|對話截圖[^\n]*?\.png/i
function placeOf(item, found) {
  const s = item.source[found.index]
  return { date: typeof s.date === 'string' ? s.date : null, text: `${s.ref ?? ''}` }
}

/**
 * user 已答、還沒做完的 user 類待辦:回最後一則「不全是問句」的 source(原話整則只有問句 = 還沒答,問句 ≠ 定案,M36)。
 * 判問句只用 lib/user-verbatim.mjs 的 hasAnswerClause,逐個子句判:
 * 「可以照你建議，但是…吧？」的「可以照你建議，」不是問句 → 算答了;「這樣可以嗎？」整則是問句 → 不算。
 */
const ANSWERED_KINDS = new Set(['user-directed', 'user-decision'])
const UNFINISHED = new Set(['open', 'in-progress', 'blocked'])
export function userAnswer(item) {
  if (!item || !ANSWERED_KINDS.has(item.kind) || !UNFINISHED.has(item.status) || item.userHold) return null
  const answers = (Array.isArray(item.source) ? item.source : []).filter((x) => typeof x?.quote === 'string' && hasAnswerClause(x.quote))
  return answers.length ? answers[answers.length - 1] : null
}

/**
 * 參考圖的「user 看過成品」(BL-446 (3)):比 user 看的那張與 repo 裡這張的內容雜湊,不比時間 —— 時間是代理(M37):
 * 審核頁上看圖的時刻早於寫回圖的 commit 照樣是同一張;看了之後又換了圖,時間可能還對得上、雜湊對不上。
 * user 看的那張 = 核准清單(APPROVALS_PATH,visual-approved-write-back.mjs 寫、artifact 位元組 sha256)那一筆的 reviewedAfterSha256;
 * 那一筆要是同一個檔、user 原話含 seen 那句。讀不到清單 / 讀不到 head 的圖 → 驗不過(量不到不當成看過)。
 */
export const APPROVALS_PATH = 'infra/governance/baseline/visual/approvals.json'
function seenBaseline(reviewPage, candidate, ctx, said) {
  let approvals = null
  try { approvals = JSON.parse(ctx.readHead(APPROVALS_PATH) ?? 'null')?.approvals } catch { approvals = null }
  if (!Array.isArray(approvals)) return { ok: false, detail: `讀不到 ${APPROVALS_PATH} 的核准清單 —— 證不了 user 看過這張(量不到不當成看過)` }
  const file = candidate.path.split('/').pop()
  const repoSha = ctx.blobSha256?.(candidate.path) ?? null
  if (!repoSha) return { ok: false, detail: `讀不到 head 的 ${candidate.path} —— 算不出內容雜湊(量不到不當成看過)` }
  const mine = approvals.filter((a) => a?.file === file && typeof a.userVerbatim === 'string' && a.userVerbatim.includes(reviewPage.seen))
  if (!mine.length) return { ok: false, detail: `${APPROVALS_PATH} 沒有 ${file} 而且 user 原話含 seen「${reviewPage.seen.slice(0, 20)}…」的一筆 —— 證不了 user 看過這張` }
  const same = mine.find((a) => a.reviewedAfterSha256 === repoSha)
  if (!same) return { ok: false, detail: `user 看的那張(sha256 ${mine.map((a) => String(a.reviewedAfterSha256).slice(0, 12)).join('、')})≠ repo 裡這張(${repoSha.slice(0, 12)})—— 看過之後圖換了,沒看過成品` }
  return { ok: true, detail: `${reviewPage.backlog} done,原話在案(${said.where})、不是問句;user 看的那張 = repo 裡這張(sha256 ${repoSha.slice(0, 12)},${APPROVALS_PATH} ${same.approvedAt ?? ''})` }
}

function verifyDecided(reviewPage, candidate, ctx) {
  const item = ctx.backlog.get(reviewPage.backlog)
  if (!item) return { ok: false, detail: `待辦正本沒有 ${reviewPage.backlog}` }
  if (item.status !== 'done') return { ok: false, detail: `${reviewPage.backlog} 狀態是 ${item.status},不是 done` }
  const said = verbatimOnRecord(item, reviewPage.quote)
  if (!said.ok) return { ok: false, detail: `${reviewPage.backlog} 的原話「${reviewPage.quote.slice(0, 30)}…」:${said.reason}` }
  // 已拍板 ≠ 看過成品(propose-options SKILL 第 4 點):要有 user 看過改動後畫面時的原話,而且那時改動已經在
  if (typeof reviewPage.seen !== 'string') {
    const unseen = `${reviewPage.backlog} 已拍板,但沒有 user 看過成品的證據(seen:user 看改動後畫面 / 預覽時說的原話)—— 已拍板 ≠ 看過成品`
    if (candidate.type !== 'baseline') return { ok: false, detail: unseen }
    // SKILL 第 5 點:已拍板決定造成、歸因只來自該決定 commit 的標準圖,AI 依決定自動套用、不上頁。判定與套圖同一支(decisionScope)
    const dir = (ctx.shots?.() ?? []).find((s) => s.file === candidate.path.split('/').pop())?.dir ?? null
    const commits = ctx.pictureCommits?.() ?? null
    if (!commits) return { ok: false, detail: `${unseen};也讀不到這一版改到畫面的 commit,證不出只來自這個決定` }
    const { problems } = decisionScope({ commits, backlogId: reviewPage.backlog, componentDir: dir })
    return problems.length
      ? { ok: false, detail: `${unseen};也證不出只來自這個決定:${problems[0].slice(0, 200)}` }
      : { ok: true, detail: `${reviewPage.backlog} 已拍板(${said.where}),這張的變動只來自列了它的 commit —— AI 自動套用,不用給看` }
  }
  if (candidate.type === 'baseline') return seenBaseline(reviewPage, candidate, ctx, said)
  const saw = verbatimOnRecord(item, reviewPage.seen)
  if (!saw.ok) return { ok: false, detail: `seen:${saw.reason}` }
  const place = placeOf(item, saw)
  if (!PAGE_REF.test(place.text)) return { ok: false, detail: `seen 那則原話(${saw.where})的出處沒有指向頁面或預覽(網址,或寫明哪一頁),也不是寫明圖檔的對話截圖` }
  if (!place.date) return { ok: false, detail: `seen 那則原話(${saw.where})沒有日期,證不了 user 看的時候改動已經在` }
  const commits = ctx.commitsTouching(candidate.path)
  if (!commits.length) return { ok: false, detail: `找不到改到 ${candidate.path} 的 commit(量不到不當成沒有)` }
  const last = commits.map((c) => c.date).sort().pop()
  const [lastDay, lastTime] = String(last).split('T')
  if (place.date < lastDay) return { ok: false, detail: `user 看的時候(${place.date})這個改動還沒做完(改到 ${candidate.path} 的最後一個 commit 在 ${last})—— 沒看過成品` }
  if (place.date === lastDay) {
    const dated = place.text.indexOf(place.date)
    const tm = /(\d{1,2}):(\d{2})/.exec(dated < 0 ? place.text : place.text.slice(dated + 10))
    const seenTime = tm ? `${tm[1].padStart(2, '0')}:${tm[2]}` : null
    if (!seenTime || seenTime < lastTime) return { ok: false, detail: `user 看的那天(${place.date})也是最後一個改動 commit 的日子(${last}),${seenTime ? `${seenTime} 早於它` : '原話沒有時刻'} —— 證不了看過成品` }
  }
  return { ok: true, detail: `${reviewPage.backlog} done,原話在案(${said.where})、不是問句;user ${place.date} 看過頁面 / 預覽(${saw.where}),晚於最後一個改動 ${last}` }
}

// ── 同機量測(SKILL 第 5 點「用同一台機器拍 main 與 PR 頭比對」)───────────────────────────────
/**
 * --measure 寫、imperceptible 讀的格式。一份量測 = 一個建置(build-info.json 的 commit)用同一支儀器拍的全部 curated 場景 + 補拍,
 * 每一張另記範例本身的框(review[檔].roots),每個場景另有狀態圖(states[場景檔] = [{ file, kind, key, label }];kind = hover 逐列滑過 /
 * focus 鍵盤 Tab 進範例 / click 點一種可點的東西;BL-329),interact = 另拍了點擊與鍵盤聚焦狀態圖的場景檔名。
 * v1(沒有框、沒有狀態圖)、v2(只有滑過狀態圖)不再收:只在點了 / 用鍵盤時才看得到的改動在舊格式裡量不出來,讀進來會被當成看不出。
 */
export const SAME_MACHINE_FORMAT = 'review-page-same-machine-v3'
/**
 * 不進 Storybook 建置的路徑:量測那一份的 commit 與 head 之間只差這些 → 那份量測仍是 head 的畫面(例:量完才補帳本 reviewPage)。
 * 其餘一律要重拍(含 package-lock / package.json / 建置設定 —— 依賴升版不動原始碼也會改畫面)。.md 不進建置(.mdx 才進;
 * 2026-12-07 grep 原始碼、.storybook、storybook-config 沒有 import .md 的);ds-canonical / tools / scripts 只被治理與閘讀。
 */
export const NON_RENDERING = [
  /^governance\//, /^infra\//, /^\.github\//, /^scripts\//, /^generated\//, /^tmp\//, /^\.claude\//, /^\.agents\//, /^\.codex\//,
  /^packages\/design-system\/ds-changes\.json$/, /^packages\/design-system\/ds-canonical\//, /^packages\/design-system\/tools\//,
  /\.md$/,
]
export const renderingChanges = (paths) => paths.filter((p) => !NON_RENDERING.some((re) => re.test(p)))
/**
 * 量到的場景圖能不能掛在這個候選下面(pageFigures 的歸屬;BL-446 核對第 6 點)。跟 NON_RENDERING 問的不是同一件事:
 * NON_RENDERING 答「這個檔改了要不要重拍」(進不進建置),這裡答「這張圖的差異是不是這個候選本身」。
 * 參考圖(BASELINE)不進建置,但它本身就是那個場景的圖(shotsFor 用同一個檔名對到)→ 能;
 * 其餘照 NON_RENDERING:規格說明等不進建置的字改不了畫面 → 不能(差異來自同目錄別的改動)。
 */
export const ownsPicture = (candidate) => BASELINE.test(candidate.path) || renderingChanges([candidate.path]).length > 0

/**
 * 一個候選要量哪幾張(curated 場景 { file, id, dir, story }):基準圖 = 同一個場景;範例檔 = 從這個檔出的場景;
 * 元件 / pattern 目錄裡的檔 = 這個目錄的場景;其餘(tokens / styles / lib / hooks / 套件入口 / .storybook / storybook-config)
 * 是共用層 = 全部場景。元件檔只量自己目錄的場景:被別的元件引用時,別的元件的畫面不在這個候選的量測裡(寫明,不假裝有)。
 */
const COMPONENT_FILE = /^packages\/[^/]+\/src\/(components|patterns)\//
/** 共用層 = 不是基準圖、不是範例檔、不在單一元件 / 樣式目錄下(token、全域 css、lib …):量全部 curated 場景。 */
export const isSharedLayer = (path) => !BASELINE.test(path) && !STORY.test(path) && !COMPONENT_FILE.test(path)
export function shotsFor(path, shots) {
  if (BASELINE.test(path)) { const f = path.split('/').pop(); return shots.filter((s) => s.file === f) }
  if (STORY.test(path)) return shots.filter((s) => s.story === path)
  // 補拍(extra)只為量那支範例檔自己:它的檔這版本來就改了,差異歸它,不拿來判元件檔或共用層
  const curated = shots.filter((s) => !s.extra)
  if (COMPONENT_FILE.test(path)) return curated.filter((s) => s.dir && path.startsWith(`${s.dir}/`))
  return curated
}

/**
 * 同機量測裡「上一個發布 tag」與「head」那兩份(imperceptible 驗證與檢視頁放圖共用同一支):
 * 回 { base, head } 或 { problem }(沒有量測 / 沒拍 tag / head 那份過期 / 儀器不同 —— 量不到不當成沒有)。
 */
export function measurementPair(ctx) {
  const sm = ctx.sameMachine
  if (!sm) return { problem: '沒有同機量測(--measure 拍上一個發布 tag 與 head 的建置,再帶 --same-machine=<目錄>)—— 量不到不當成看不出' }
  const firsts = sm.records.filter((r) => !r.repeat)
  const base = firsts.find((r) => r.commit === ctx.baseCommit)
  if (!base) return { problem: `同機量測裡沒有上一個發布 tag(${ctx.baseCommit.slice(0, 12)})的建置` }
  const head = firsts.find((r) => r.commit === ctx.headCommit)
    ?? firsts.filter((r) => r !== base).find((r) => ctx.renderingChangesBetween(r.commit, ctx.headCommit)?.length === 0)
  if (!head) {
    const near = firsts.filter((r) => r !== base).map((r) => [r, ctx.renderingChangesBetween(r.commit, ctx.headCommit)]).filter(([, ch]) => ch)
    const hint = near.length ? `;${near[0][0].commit.slice(0, 12)} 那一份之後又改了 ${near[0][1].length} 個會進建置的檔(例 ${near[0][1][0]})` : ''
    return { problem: `同機量測裡沒有 head(${ctx.headCommit.slice(0, 12)})的建置${hint} —— 要重拍` }
  }
  if (base.instrument !== head.instrument) return { problem: `兩份量測用的儀器不同(供檔方式 / visual-audit / 斷言檔 / scripts/lib 指紋 ${base.instrument.slice(0, 8)} ≠ ${head.instrument.slice(0, 8)})—— 不是同一支儀器` }
  // 重拍(同一份建置、同一支儀器再量一次;目錄 <commit>-repeat):有就拿來分「量具不穩」與畫面改動(BL-446 (2))
  const again = (rec) => sm.records.find((r) => r.repeat && r.commit === rec.commit && r.instrument === rec.instrument) ?? null
  return { base, head, repeats: { base: again(base), head: again(head) } }
}

/**
 * 一個候選在這對量測裡量哪幾張(curated + 那份量測的補拍;共用層扣掉範例檔這版自己改了的場景),
 * 每個場景再帶它的狀態圖(逐列滑過拍的,兩份量測任一份有就算 —— 只有一份有 = 另一份缺圖 = 量不到)。回 { shots, attributed }
 */
export function candidateShots(candidate, ctx, pair) {
  const { base, head } = pair
  const all = [...ctx.shots(), ...ctx.extraShots(head)]
  let shots = shotsFor(candidate.path, all)
  let attributed = 0
  if (isSharedLayer(candidate.path)) {
    // 共用層量全部場景,但範例檔本身這版也改了的場景,畫面差歸那個範例檔自己的條目(它另有候選、另驗理由),不算共用層的
    // (2026-12-07 161 實算:segmented-control 解剖頁改字 4.1%,把 base.css / uiSize.css 全卡住)。歸給別人的場景不算進這裡的證據。
    const before = shots.length
    shots = shots.filter((s) => !ctx.changedStories.has(s.story))
    attributed = before - shots.length
  }
  return { shots: withStates(shots, base, head), attributed }
}

/** 每個靜態場景後面接它的狀態圖({ ...場景, file: 狀態圖檔, scene: 靜態圖檔, state: { key, label, kind } });兩份量測的狀態圖取聯集。 */
export function withStates(shots, base, head) {
  const out = []
  for (const s of shots) {
    out.push(s)
    const states = new Map()
    const labels = new Map()
    for (const [side, rec] of [['base', base], ['head', head]]) for (const st of rec?.statesOf?.(s.file) ?? []) {
      if (!states.has(st.file)) states.set(st.file, st)
      labels.set(st.file, { ...labels.get(st.file), [side]: st.label })
    }
    for (const st of states.values()) out.push({ ...s, file: st.file, scene: s.file, state: { key: st.key, label: labels.get(st.file)?.head ?? st.label, kind: st.kind ?? 'hover', labels: labels.get(st.file) } })
  }
  return out
}

/** 範例檔改到了元件(componentLinesTouched:元件標籤或它的屬性那幾行;說明排版標籤裡的字不算)。新檔整檔都算。 */
export function exampleTouchesComponents(candidate, ctx) {
  if (candidate.type !== 'file' || !STORY.test(candidate.path)) return []
  return componentLinesTouched(ctx.readBase(candidate.path) ?? '', ctx.readHead(candidate.path) ?? '')
}

/**
 * 範例檔改到元件時,拍到的圖有沒有拍到元件本身的變化(BL-329:同機量測記下範例本身的框,逐塊比改前改後):
 * 任一張(靜態或狀態圖)有一塊範例框前後不同 → 拍到了;每一張的每一塊都相同(差異只在說明文字等框外,或整張一樣)→ 靜態圖拍不到;
 * 有圖量不到框 → 量不到。回 { verdict: 'captured' | 'missed' | 'unknown', touched, untouched, unknown, detail }
 */
export function componentCapture(shots, ctx, pair) {
  let touched = 0
  let untouched = 0
  const unknown = []
  for (const s of shots) {
    const t = ctx.touchShot(pair.base, pair.head, s.file)
    if (t.touched === true) touched += 1
    else if (t.touched === false) untouched += 1
    else unknown.push(`${s.file}(${t.detail})`)
  }
  const states = shots.filter((s) => s.state).length
  if (touched) return { verdict: 'captured', touched, untouched, unknown: unknown.length, detail: `${touched} 張拍到範例框裡的變化` }
  if (unknown.length) return { verdict: 'unknown', touched, untouched, unknown: unknown.length, detail: `${unknown.length} 張量不到範例框:${unknown.slice(0, 2).join('、')}` }
  return { verdict: 'missed', touched, untouched, unknown: 0, detail: `拍到的 ${shots.length} 張(含 ${states} 張滑過 / 點擊 / 鍵盤聚焦的狀態圖)裡,範例本身每一塊前後都一樣` }
}
export const STATIC_MISS = '靜態圖拍不到'

/**
 * 只在滑過 / 點了 / 聚焦時有變(BL-329):狀態圖在範例框裡前後不同,而同一個場景靜止那張的範例框前後一樣 —— 那個差異只有操作了才看得到。
 * 這種不套整張的門檻:滑過才出現的通常只是一顆小鈕(161 BL-272「列上的操作」多一顆「新增頁面」= 22 個像素、整張 0.002%),
 * 整張 0.5% 的門檻是給靜止畫面的殘餘噪音用的;同一台機器、同一支儀器拍兩份建置,沒改的畫面逐像素相同
 *(160 → 161 實量 353 張滑過狀態圖只有 5 張在範例框裡不同,全是 BL-272 的改動)。
 * 回 [{ file, scene, label, key, kind, still: false | null, detail }]:still false = 靜止那張範例框前後一樣(只在操作時有變);
 * null = 靜止那張量不到框(分不出,當成量不到);靜止那張本身就變了的不列(狀態圖的差異可能只是靜止的差異,照門檻)。
 */
export function stateOnlyChanges(shots, ctx, pair) {
  if (typeof ctx.touchShot !== 'function') return []
  const out = []
  for (const s of shots) {
    if (!s.state || shotTrouble(s, ctx, pair)) continue
    const t = ctx.touchShot(pair.base, pair.head, s.file)
    if (t.touched !== true) continue
    const still = ctx.touchShot(pair.base, pair.head, s.scene).touched
    if (still !== true) out.push({ file: s.file, scene: s.scene, label: s.state.label, key: s.state.key, kind: s.state.kind ?? 'hover', still, detail: t.detail })
  }
  return out
}
/** 狀態圖是怎麼拍的(判定理由與出處用;圖說另寫,不帶列名 / 按鈕名 —— 可能是檔名)。 */
const STATE_DOING = { hover: (l) => `滑過「${l}」那一列`, click: (l) => `點了「${l}」`, focus: (l) => `用鍵盤 Tab 到「${l}」` }
const STATE_WHEN = { hover: '滑過時', click: '點了以後', focus: '用鍵盤聚焦時' }
const doing = (state) => (STATE_DOING[state?.kind ?? 'hover'] ?? STATE_DOING.hover)(state?.label ?? '')

// 只在互動當下才畫得出來的樣子(BL-329):Tailwind 的滑過 / 聚焦 / 按下 / 點開變體(含 group- / peer- 與前綴鏈)、
// CSS 裡選擇器帶 :hover / :focus* / :active / 點開狀態([data-state=open]、[aria-expanded=true])的整條規則、滑鼠與指標進出 / 聚焦失焦事件
const TW_STATE = /(?<![\w-])(?:[\w-]+(?:\[[^\]\s]*\])?:)*(?:group-|peer-)?(?:hover|focus|focus-visible|focus-within|active|data-\[state=open\]|aria-expanded|aria-\[expanded=true\]|open)(?:\/[\w-]+)?:[^\s"'`]+/g
const CSS_STATE_RULE = /[^{};]*(?::(?:hover|focus|focus-visible|focus-within|active)\b|\[(?:data-state=["']?open["']?|aria-expanded=["']?true["']?)\])[^{};]*\{[^{}]*\}/g
const STATE_HANDLER = /\bon(?:Mouse(?:Enter|Leave|Over|Out)|Pointer(?:Enter|Leave|Over|Out)|Focus|Blur)\b/g
/** 聚焦類(要鍵盤聚焦狀態圖拍到)與按下類(:active 只在按住那一刻,同機量測沒有量具)。 */
const FOCUS_OR_PRESS = /focus|active|blur/i
const PRESS = /active/i
/** 點開類(選單 / 摺疊點開後的樣子):範例用 play 或預設打開時靜止那張拍得到,所以要「有一張圖在範例框裡拍到變化」。 */
const OPENED = /state=open|expanded|(?<![\w-])open:/
/**
 * 純函式:一個程式 / 樣式檔改前改後(拿掉註解)「互動當下才畫得出來」的記號,多重集合不同的那幾個(同一檔裡搬位置不算)。
 * 判不準的寫法兩邊同樣處理;多抓只會讓它上頁(靜態圖拍不到),不會漏給。
 */
export function interactionOnlyChanges(path, baseText, headText) {
  if (!/\.(tsx?|jsx?|css)$/.test(path)) return []
  const css = path.endsWith('.css')
  const tokens = (text) => {
    const src = stripComments(text ?? '', { css, jsx: hasJsx(path) })
    return css
      ? [...src.matchAll(CSS_STATE_RULE)].map((m) => m[0].trim())
      : [...[...src.matchAll(TW_STATE)].map((m) => m[0]), ...[...src.matchAll(STATE_HANDLER)].map((m) => m[0])]
  }
  const count = new Map()
  for (const t of tokens(baseText)) count.set(t, (count.get(t) ?? 0) - 1)
  for (const t of tokens(headText)) count.set(t, (count.get(t) ?? 0) + 1)
  return [...count].filter(([, n]) => n !== 0).map(([t]) => t).sort()
}

// 事件處理與狀態邏輯(BL-329):點了 / 按鍵 / 指標 / 聚焦時跑的程式、元件自己的狀態與它的副作用、依狀態決定畫不畫
//(return null、? null / : null、&& <…>)—— 改到這些,改動通常只在操作之後、或某種狀態下才畫得出來
const EVENT_OR_STATE = /\breturn null\b|[?:]\s*null\b|&&\s*\(?\s*<|\bon[A-Z]\w*|\bhandle[A-Z]\w*|\bset[A-Z]\w*\s*\(|\buse(?:State|Reducer|Effect|LayoutEffect|ControllableState|ImperativeHandle|SyncExternalStore)\b|\bdispatch\s*\(|\b(?:add|remove)EventListener\b|\b(?:Resize|Intersection|Mutation)Observer\b|\.(?:preventDefault|stopPropagation)\s*\(|\b(?:e|ev|evt|event)\.(?:key|code|target|currentTarget|relatedTarget|button|shiftKey|metaKey|ctrlKey|altKey|clientX|clientY)\b/
/**
 * 純函式:一個程式檔改前改後(拿掉註解)增刪的行裡,碰到事件處理或狀態邏輯的那幾行(EVENT_OR_STATE;同一檔裡搬位置不算 ——
 * 增刪同一行內容各一次互相抵掉)。只認得行上有這些字的;處理函式內部沒有這些字的行認不出來(多抓只會讓它上頁,漏的是這一種)。
 */
export function eventOrStateChanges(path, baseText, headText) {
  if (!/\.(tsx?|jsx?)$/.test(path)) return []
  const jsx = hasJsx(path)
  const x = stripComments(baseText ?? '', { keepLines: true, jsx }).split('\n')
  const y = stripComments(headText ?? '', { keepLines: true, jsx }).split('\n')
  const { removed, added } = changedLineIndices(x, y)
  const net = new Map()
  for (const i of removed) if (x[i]) net.set(x[i], (net.get(x[i]) ?? 0) - 1)
  for (const j of added) if (y[j]) net.set(y[j], (net.get(y[j]) ?? 0) + 1)
  return [...net].filter(([line, n]) => n !== 0 && EVENT_OR_STATE.test(line)).map(([line]) => line).sort()
}
/**
 * 量測時哪些候選檔的場景要另拍點擊與鍵盤聚焦的狀態圖(純函式):範例檔改到元件、改到互動當下才畫得出來的樣子、
 * 改到事件處理或狀態邏輯 —— 這三種改動可能只在點了 / 用鍵盤時才看得到。
 */
export function needsInteractionShots(path, baseText, headText) {
  if (STORY.test(path) && componentLinesTouched(baseText ?? '', headText ?? '').length) return true
  return interactionOnlyChanges(path, baseText, headText).length > 0 || eventOrStateChanges(path, baseText, headText).length > 0
}

/**
 * 這個候選有沒有一部分是靜態圖拍不到的(BL-329;M37 沒拍到 ≠ 沒變)。shots = 它量的圖(含狀態圖),每張都要在兩份量測裡。
 *   (1) 範例檔改到元件 → 至少一張(靜態或滑過狀態)要在範例框裡拍到變化(componentCapture)
 *   (2) 改到互動當下才畫得出來的樣子(interactionOnlyChanges)→ 按下類:同機量測沒有量具 → 一律拍不到;聚焦類:要有一張鍵盤聚焦狀態圖、
 *       點開類:要有一張圖(靜態或狀態)、滑過類:要有一張逐列滑過的狀態圖,在範例框裡拍到變化
 *   (3) 改到事件處理或狀態邏輯(eventOrStateChanges)→ 要有一張點擊或鍵盤聚焦的狀態圖在範例框裡拍到變化(靜態那張拍到的不算:
 *       操作之後的樣子沒拍到);場景沒拍點擊 / 聚焦狀態圖 → 拍不到
 * 回 null(拍得到)| { miss: '靜態圖拍不到:…', kind: 'example' | 'interaction' } | { unknown: '…' }(量不到框)
 */
export function staticMissOf(candidate, shots, ctx, pair) {
  const lines = exampleTouchesComponents(candidate, ctx)
  if (lines.length) {
    const cap = componentCapture(shots, ctx, pair)
    if (cap.verdict === 'missed') return { kind: 'example', miss: `${STATIC_MISS}:${candidate.path} 改到元件(例「${lines[0].trim().slice(0, 60)}」),${cap.detail}` }
    if (cap.verdict === 'unknown') return { unknown: `${candidate.path} 改到元件,但${cap.detail}` }
  }
  const before = candidate.type === 'file' ? ctx.readBase(candidate.path) : null
  const after = candidate.type === 'file' ? ctx.readHead(candidate.path) : null
  const tokens = candidate.type === 'file' ? interactionOnlyChanges(candidate.path, before, after) : []
  const logic = candidate.type === 'file' ? eventOrStateChanges(candidate.path, before, after) : []
  const of = (kind) => shots.filter((s) => s.state?.kind === kind)
  const touched = (list) => list.some((s) => ctx.touchShot(pair.base, pair.head, s.file).touched === true)
  const none = (list, what) => (list.length ? `${list.length} 張${what}裡沒有一張在範例框裡拍到變化` : `量的場景裡沒有${what}`)
  let why = null
  if (tokens.length) {
    const pressed = tokens.filter((t) => PRESS.test(t))
    const focused = tokens.filter((t) => FOCUS_OR_PRESS.test(t) && !PRESS.test(t))
    const opened = tokens.filter((t) => !FOCUS_OR_PRESS.test(t) && OPENED.test(t))
    const hovered = tokens.filter((t) => !FOCUS_OR_PRESS.test(t) && !OPENED.test(t))
    if (pressed.length) why = `改到按下當下才畫得出來的樣子(例「${pressed[0].slice(0, 60)}」;同機量測沒有按住不放的量具)`
    else if (focused.length && !touched(of('focus'))) why = `改到聚焦當下才畫得出來的樣子(例「${focused[0].slice(0, 60)}」),${none(of('focus'), '鍵盤聚焦的狀態圖')}`
    else if (opened.length && !touched(shots)) why = `改到點開以後才畫得出來的樣子(例「${opened[0].slice(0, 60)}」),拍到的 ${shots.length} 張裡沒有一張在範例框裡拍到變化`
    else if (hovered.length && !touched(of('hover'))) why = `改到滑過當下才畫得出來的樣子(例「${hovered[0].slice(0, 60)}」),${none(of('hover'), '逐列滑過的狀態圖')}`
  }
  if (!why && logic.length) {
    const acted = [...of('click'), ...of('focus')]
    if (!touched(acted)) why = `改到事件處理或狀態邏輯(例「${logic[0].slice(0, 60)}」),${none(acted, '點擊 / 鍵盤聚焦的狀態圖')}`
  }
  return why ? { kind: 'interaction', miss: `${STATIC_MISS}:${candidate.path} ${why}` } : null
}

/** 肉眼看不出:機器自己量 —— 讀同機量測的兩份 PNG(上一個發布 tag 的建置 ↔ head 的建置)算像素差,門檻與分類只住 visual-baseline-diff-report.mjs。 */
function verifyImperceptible(candidate, ctx) {
  const pair = measurementPair(ctx)
  if (pair.problem) return { ok: false, detail: pair.problem }
  const { base, head } = pair
  const { shots, attributed } = candidateShots(candidate, ctx, pair)
  if (!shots.length) return { ok: false, detail: `沒有 curated 場景拍到 ${candidate.path}(scripts/data/visual-assertions.json + story title 對不到)—— 量不到不當成看不出` }
  let worst = 0
  for (const shot of shots) {
    const { file } = shot
    const trouble = shotTrouble(shot, ctx, pair)
    if (trouble) return { ok: false, detail: `${trouble.detail} —— 量不到不當成看不出` }
    const d = ctx.diffShot(base, head, file)
    if (!d) return { ok: false, detail: `${file} 在其中一份量測裡沒有,或檔案與量測紀錄的 sha256 不符 —— 量不到` }
    if (d.verdict === 'dimension-mismatch') return { ok: false, detail: `${file} 前後尺寸不同,量不到` }
    if (d.verdict === 'content-change') return { ok: false, detail: `${file} ${overBudget(d)}(scripts/lib/visual-audit-exit-policy.mjs)` }
    worst = Math.max(worst, d.pct ?? 0)
  }
  // 狀態圖(滑過 / 點了 / 鍵盤聚焦)在範例框裡變了、靜止那張沒變 = 只在操作時有變,不套整張的門檻
  const acted = stateOnlyChanges(shots, ctx, pair)
  if (acted.length) {
    const h = acted.find((x) => x.still === false) ?? acted[0]
    const when = STATE_WHEN[h.kind] ?? STATE_WHEN.hover
    return { ok: false, detail: h.still === false
      ? `只在${when}有變:${h.file}(${doing(h)})${h.detail},靜止那張的範例框前後一樣 —— ${when}才看得到的改動,不當成看不出(整張 ${PIXEL_DIFF_PCT_BUDGET}% 的門檻是給靜止畫面的,不適用)`
      : `${h.file}(${doing(h)})${h.detail},但靜止那張量不到範例框,分不出是不是只在${when}有變 —— 量不到不當成看不出` }
  }
  // 整張差異在門檻內還不夠:範例檔改到元件 → 元件本身(範例框裡)要真的拍到變化;改到互動當下才畫得出來的樣子 → 要有狀態圖拍到。
  // 否則是「拍不到」不是「看不出」(M37 沒拍到 ≠ 沒變)
  const miss = staticMissOf(candidate, shots, ctx, pair)
  if (miss?.miss) return { ok: false, staticMiss: true, detail: `${miss.miss} —— 量不到不當成看不出` }
  if (miss?.unknown) return { ok: false, detail: `${miss.unknown} —— 量不到不當成看不出` }
  const states = shots.filter((s) => s.state).length
  return { ok: true, detail: `同機量測 ${base.commit.slice(0, 8)}(上一個發布 tag)↔ ${head.commit.slice(0, 8)}:${shots.length} 張(含 ${states} 張滑過 / 點擊 / 鍵盤聚焦的狀態圖)都 ≤ 門檻 ${PIXEL_DIFF_PCT_BUDGET}%、最大一塊 ≤ ${PIXEL_DIFF_BLOCK_BUDGET} 個像素(最大 ${worst}%;PIXEL_DIFF_PCT_BUDGET,pixelmatch 0.1,與 visual-audit.mjs 同一個)${attributed ? `;另 ${attributed} 張的範例檔這版自己改了,不算共用層的證據` : ''}` }
}

/**
 * 範例框逐塊比(純函式;兩張 PNG Buffer + 各自量到的框):框數或標籤不同 → 碰到;同一塊大小不同 → 碰到;
 * 同一塊在兩張圖裡都看得到的部分(各自從框的左上角算,吃得下上下位移 —— 說明字多一行、底下的範例整塊往下移不算範例變了)
 * 用 pixelmatch(PIXELMATCH_THRESHOLD,與 classifyDiff 同一個)比,有一個像素不同、或有一塊很淡的差異(largestDiffBlock)→ 碰到。框都是 null / 沒有框 → 量不到(null)。回 { touched: true | false | null, detail }
 */
export function rootsTouched(baseBuf, baseRoots, headBuf, headRoots) {
  if (!baseBuf || !headBuf) return { touched: null, detail: '缺圖' }
  if (!Array.isArray(baseRoots) || !Array.isArray(headRoots)) return { touched: null, detail: '量測沒記範例框' }
  if (!baseRoots.length && !headRoots.length) return { touched: null, detail: '畫面裡沒有量到範例框' }
  if (baseRoots.length !== headRoots.length) return { touched: true, detail: `範例框數不同(${baseRoots.length} → ${headRoots.length})` }
  const A = PngImage.sync.read(baseBuf)
  const B = PngImage.sync.read(headBuf)
  for (let i = 0; i < baseRoots.length; i++) {
    const a = baseRoots[i]
    const b = headRoots[i]
    if (a.tag !== b.tag || a.w !== b.w || a.h !== b.h) return { touched: true, detail: `第 ${i + 1} 塊範例框不同(${a.tag} ${a.w}×${a.h} → ${b.tag} ${b.w}×${b.h})` }
    // 框內座標 (u, v) 在兩張圖裡都落在圖內的範圍
    const u0 = Math.max(0, -a.x, -b.x)
    const v0 = Math.max(0, -a.y, -b.y)
    const u1 = Math.min(a.w, A.width - a.x, B.width - b.x)
    const v1 = Math.min(a.h, A.height - a.y, B.height - b.y)
    if (u1 <= u0 || v1 <= v0) continue
    const w = u1 - u0
    const h = v1 - v0
    const ca = new PngImage({ width: w, height: h })
    const cb = new PngImage({ width: w, height: h })
    PngImage.bitblt(A, ca, a.x + u0, a.y + v0, w, h, 0, 0)
    PngImage.bitblt(B, cb, b.x + u0, b.y + v0, w, h, 0, 0)
    const n = pixelmatch(ca.data, cb.data, null, w, h, { threshold: PIXELMATCH_THRESHOLD })
    if (n > 0) return { touched: true, detail: `第 ${i + 1} 塊範例框裡 ${n} 個像素不同` }
    const pale = largestDiffBlock(ca, cb, pixelmatch)
    if (pale > PIXEL_DIFF_BLOCK_BUDGET) return { touched: true, detail: `第 ${i + 1} 塊範例框裡有一塊 ${pale} 個像素顏色淡一點或深一點` }
  }
  // 每一塊內容都一樣,但有一塊移了位置:往左右移(說明字推不出左右位移),或上下移而框外沒有任何差異(沒有說明字把它推下去)
  // → 範例本身的位置變了(例:浮層 collisionPadding 12 → 8,名片卡整塊往左 4 像素),算碰到,不當成「只有說明字變」(BL-446 核對第 5 點實例)
  const moved = baseRoots.map((a, i) => ({ i, dx: headRoots[i].x - a.x, dy: headRoots[i].y - a.y })).filter((m) => m.dx || m.dy)
  if (moved.length) {
    const sideways = moved.find((m) => m.dx)
    const outside = sideways ? null : diffOutsideBoxes(A, B, [...baseRoots, ...headRoots])
    const m = sideways ?? (outside === 0 ? moved[0] : null)
    if (m) return { touched: true, detail: `第 ${m.i + 1} 塊範例整塊${moveWords(m.dx, m.dy)}、內容不變` }
  }
  return { touched: false, detail: `${baseRoots.length} 塊範例框前後都一樣` }
}
/** 兩張同尺寸圖在所有框以外的差異像素數(pixelmatch 判成差異色的);尺寸不同 → null。 */
function diffOutsideBoxes(A, B, boxes) {
  if (A.width !== B.width || A.height !== B.height) return null
  const out = new PngImage({ width: A.width, height: A.height })
  pixelmatch(A.data, B.data, out.data, A.width, A.height, { threshold: PIXELMATCH_THRESHOLD })
  let n = 0
  for (let y = 0; y < A.height; y++) for (let x = 0; x < A.width; x++) {
    const i = (y * A.width + x) * 4
    if (out.data[i] !== 255 || out.data[i + 1] !== 0 || out.data[i + 2] !== 0) continue
    if (!boxes.some((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h)) n++
  }
  return n
}
/** 位移的白話:dx < 0 往左、> 0 往右;dy < 0 往上、> 0 往下(像素)。 */
export const moveWords = (dx, dy) => [dx < 0 ? `往左 ${-dx} 像素` : dx > 0 ? `往右 ${dx} 像素` : '', dy < 0 ? `往上 ${-dy} 像素` : dy > 0 ? `往下 ${dy} 像素` : ''].filter(Boolean).join('、')
const PLACE = [['左上角', '上方中間', '右上角'], ['左側中間', '正中間', '右側中間'], ['左下角', '下方中間', '右下角']]
/**
 * 差異在畫面哪裡、是什麼形狀(BL-446 核對第 5 點:圖說只寫百分比看不出變在哪):先拿差異框,再試 ±maxShift 像素內的整塊位移,
 * 框裡每個像素都等於改前圖位移後的同一點(殘差 0)→ { kind: 'move', dx, dy };否則 { kind: 'region' }。where = 框中心在整張圖九宮格的哪一格。
 */
export function diffShape(baseBuf, headBuf, box, maxShift = 4) {
  if (!baseBuf || !headBuf || !box) return null
  const A = PngImage.sync.read(baseBuf)
  const B = PngImage.sync.read(headBuf)
  if (A.width !== B.width || A.height !== B.height) return null
  const cx = box.x + box.w / 2
  const cy = box.y + box.h / 2
  const third = (v, n) => (v < n / 3 ? 0 : v < (2 * n) / 3 ? 1 : 2)
  const where = box.w >= (A.width * 2) / 3 && box.h >= (A.height * 2) / 3 ? '大半個畫面' : `畫面${PLACE[third(cy, A.height)][third(cx, A.width)]}`
  const shifts = []
  for (let dy = -maxShift; dy <= maxShift; dy++) for (let dx = -maxShift; dx <= maxShift; dx++) if (dx || dy) shifts.push([dx, dy])
  shifts.sort((a, b) => Math.abs(a[0]) + Math.abs(a[1]) - Math.abs(b[0]) - Math.abs(b[1]))
  const same = (dx, dy) => {
    for (let y = box.y; y < box.y + box.h; y++) {
      const sy = y - dy
      if (sy < 0 || sy >= A.height) return false
      for (let x = box.x; x < box.x + box.w; x++) {
        const sx = x - dx
        if (sx < 0 || sx >= A.width) return false
        const i = (y * B.width + x) * 4
        const j = (sy * A.width + sx) * 4
        if (B.data[i] !== A.data[j] || B.data[i + 1] !== A.data[j + 1] || B.data[i + 2] !== A.data[j + 2] || B.data[i + 3] !== A.data[j + 3]) return false
      }
    }
    return true
  }
  // 「一整塊」要沿位移方向比位移長得多(> 2×位移 + 2):只有一條邊移了(元件長高 4 像素、底邊往下 4 像素)差異框只有薄薄一條,不說成整塊移
  const whole = (dx, dy) => (!dx || box.w > 2 * Math.abs(dx) + 2) && (!dy || box.h > 2 * Math.abs(dy) + 2)
  for (const [dx, dy] of shifts) if (whole(dx, dy) && same(dx, dy)) return { kind: 'move', dx, dy, where, w: box.w - Math.abs(dx), h: box.h - Math.abs(dy) }
  return { kind: 'region', where, w: box.w, h: box.h }
}
/** 圖說的形狀句。 */
export const shapeWords = (shape) => !shape ? ''
  : shape.kind === 'move' ? `變的是${shape.where}約 ${shape.w}×${shape.h} 像素的一整塊:整塊${moveWords(shape.dx, shape.dy)}、內容不變`
    : `變的地方在${shape.where}(約 ${shape.w}×${shape.h} 像素的一塊)`
/** 同一對量測、同一張圖的範例框比對只算一次。 */
export function makeTouchDiffer() {
  const cache = new Map()
  return (base, head, file) => {
    const key = `${base.id ?? base.commit}:${head.id ?? head.commit}:${file}`
    if (!cache.has(key)) cache.set(key, rootsTouched(base.read(file), base.roots?.(file) ?? null, head.read(file), head.roots?.(file) ?? null))
    return cache.get(key)
  }
}

/** 兩張 PNG(Buffer)的像素差,分類照 classifyDiff;box = pixelmatch 判成差異的像素外框(放圖時裁出變了的那塊用)。 */
export function pngDiffOf(baseBuf, headBuf) {
  if (!baseBuf || !headBuf) return null
  const a = PngImage.sync.read(baseBuf)
  const c = classifyDiff(a, PngImage.sync.read(headBuf))
  return { rebaked: !baseBuf.equals(headBuf), verdict: c.verdict, pct: c.pct, diffPixels: c.diffPixels, largestBlock: c.largestBlock, width: a.width, height: a.height, box: c.diff ? changedBox(c.diff) : null }
}

/** 破了哪一個門檻(content-change 才問):佔整張的百分比,或最大一塊 */
const overBudget = (d) => d.pct > PIXEL_DIFF_PCT_BUDGET ? `像素差 ${d.pct}% > 門檻 ${PIXEL_DIFF_PCT_BUDGET}%` : `最大一塊差 ${d.largestBlock} 個像素 > 門檻 ${PIXEL_DIFF_BLOCK_BUDGET}`

/** pixelmatch 差異圖裡標成差異色(預設 255,0,0;沒變的像素畫成灰階、反鋸齒畫成黃)的像素外框 { x, y, w, h };沒有 → null。 */
export function changedBox(diff) {
  const { width, data } = diff
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -1
  let y1 = -1
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] !== 255 || data[i + 1] !== 0 || data[i + 2] !== 0) continue
    const p = i / 4
    const x = p % width
    const y = (p - x) / width
    if (x < x0) x0 = x
    if (x > x1) x1 = x
    if (y < y0) y0 = y
    if (y > y1) y1 = y
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }
}

/** 裁切框:變了的外框四周留白 pad、至少 minW × minH(看得出在畫面哪裡),夾在圖內;裁完仍佔整張一半以上 → 整張。 */
export function cropBox(box, width, height, { pad = 32, minW = 360, minH = 200 } = {}) {
  if (!box) return { x: 0, y: 0, w: width, h: height }
  const grow = (start, size, min, limit) => {
    let a = start - pad
    let b = start + size + pad
    if (b - a < min) { const extra = (min - (b - a)) / 2; a -= Math.ceil(extra); b += Math.floor(extra) }
    if (a < 0) { b -= a; a = 0 }
    if (b > limit) { a -= b - limit; b = limit }
    return [Math.max(0, a), Math.min(limit, b)]
  }
  const [x, x2] = grow(box.x, box.w, minW, width)
  const [y, y2] = grow(box.y, box.h, minH, height)
  return (x2 - x) * (y2 - y) > width * height / 2 ? { x: 0, y: 0, w: width, h: height } : { x, y, w: x2 - x, h: y2 - y }
}

/** 從 PNG(Buffer)裁出 { x, y, w, h },回 PNG Buffer。 */
export function cropPng(buf, { x, y, w, h }) {
  const src = PngImage.sync.read(buf)
  if (x === 0 && y === 0 && w === src.width && h === src.height) return buf
  const out = new PngImage({ width: w, height: h })
  PngImage.bitblt(src, out, x, y, w, h, 0, 0)
  return PngImage.sync.write(out)
}

/**
 * 「要你看」每一項的前後圖(SKILL「給 user 的決策頁」:需要 user 用眼睛判斷的東西放前後圖;每張「之後」圖附量到的數字):
 * 該項每個候選量的場景(candidateShots,與 imperceptible 同一套;含逐列滑過的狀態圖)在同機量測裡超過門檻 / 尺寸不同的,放上一個發布 tag
 * 與 head 兩張(裁出變了的那塊;拍到範例本身變化的排前面);量不到 / 都在門檻內 → 一行機器理由「沒有圖:…」。
 * 有一部分靜態圖拍不到(staticMissOf:範例檔改到元件、範例本身沒拍到變化 / 改到互動當下才畫得出來的樣子、狀態圖沒拍到)
 * → staticMiss { kind, detail },頁上一行「靜態圖拍不到:…」(BL-329),項目照樣在頁上。
 * 圖是頁面旁的獨立檔(BL-446 (1);2026-12-12 前 data: URI 內嵌、整頁 48 張上限,0.1.0-beta.162 放到第 44 張就停):
 * before / after = { src: 'img/<內容 sha256>.png', bytes },檔名就是內容雜湊(驗頁比得出被換掉),同一份內容只存一個檔;沒有整頁上限,
 * 每項最多 FIGURES_PER_ITEM 張(其餘列檔名)。同一張場景圖被好幾項用到只放一次(SKILL「同一件事第二次出現的一律不放」):
 * 頁面順序第一個用到它的那一項放圖,後面的項寫指向(refs:{ file, item })。
 * 回 { figures: { [id]: { measured, shots, refs, omitted, none, staticMiss } }, sameMachine: { base, head } | { problem } | null }
 */
export const FIGURES_PER_ITEM = 4
export const REVIEW_IMAGE_DIR = 'img'
/**
 * 卡片與決策題的圖拍的是哪一則範例(這一版 Storybook 建置的 index.json entries)。回 { label } 或 { problem }。
 * 只給自動檢查用的(test-only)、側欄看不到的(標了 !dev,建置的 tags 沒有 dev:內部零件的範例)、不在建置裡的(自己另做的畫面)都不算正式範例(BL-889)。
 */
export function exampleOf(entries, id) {
  if (!id) return { problem: '沒寫拍的是哪一則範例(story: "<範例 id>")—— 另外做的畫面不能給 user 看' }
  if (!entries) return { problem: '沒寫 storybook(這一版建置的目錄),查不出拍的是不是正式範例' }
  const e = entries[id]
  if (!e || e.type !== 'story') return { problem: `「${id}」不在這一版的 Storybook —— 圖只從正式範例拍,拍不到就不放圖` }
  if ((e.tags ?? []).includes('test-only')) return { problem: `「${id}」是只給自動檢查用的畫面,不是範例 —— 換一則讀者看得到的,拍不到就不放圖` }
  if (!(e.tags ?? []).includes('dev')) return { problem: `「${id}」不在側欄(內部零件的範例,讀者找不到)—— 換一則用到它的公開元件範例` }
  return { label: `${String(e.title).split('/').slice(-2)[0]}「${e.name}」` }
}
export const imageAsset = (bytes) => ({ src: `${REVIEW_IMAGE_DIR}/${createHash('sha256').update(bytes).digest('hex')}.png`, bytes })
export function pageFigures(items, ctx) {
  const figures = {}
  if (!ctx.sameMachine) {
    for (const item of items) figures[item.id] = { measured: [], shots: [], refs: [], omitted: [], none: '沒有圖:沒有同機量測(--measure 拍上一個發布 tag 與 head 的建置,產生頁面時帶 --same-machine=<目錄>)—— 量不到不當成沒有' }
    return { figures, sameMachine: null }
  }
  const pair = measurementPair(ctx)
  if (pair.problem) {
    for (const item of items) figures[item.id] = { measured: [], shots: [], refs: [], omitted: [], none: `沒有圖:${pair.problem}` }
    return { figures, sameMachine: { problem: pair.problem } }
  }
  const { base, head } = pair
  const placed = new Map() // 場景圖檔名 → 放圖的那一項
  const later = [] // 先算完每項量到哪幾張,再判同一張圖的歸屬、放圖
  for (const item of items) {
    const seen = new Map()
    let staticMiss = null
    for (const c of item.candidates) {
      const own = candidateShots(c, ctx, pair).shots
      for (const s of own) { if (!seen.has(s.file)) seen.set(s.file, { ...s, via: [] }); seen.get(s.file).via.push(c) }
      // 範例檔改到元件、範例本身都沒拍到變化 / 改到互動當下才畫得出來的樣子、狀態圖沒拍到 → 照實標「靜態圖拍不到」(圖照放)
      // 點到不同鈕 / 量具不穩的圖不算「拍到變化」(BL-446 核對必修 1 同族):只拿能比的圖判靜態圖拍不到
      const comparable = own.filter((s) => !shotTrouble(s, ctx, pair))
      const miss = comparable.length && comparable.every((s) => ctx.diffShot(base, head, s.file)) ? staticMissOf(c, comparable, ctx, pair) : null
      if (miss?.miss && !staticMiss) staticMiss = { kind: miss.kind, detail: miss.miss }
    }
    // 歸屬(BL-446 核對第 6 點):規格說明等不進建置的檔(NON_RENDERING;.md 不進建置)改不了畫面 →
    // 只靠這種候選量到的圖,差異不會來自這一項,不掛在這一項。參考圖也不進建置,但它就是那張圖 → 照掛(ownsPicture)
    const seenAll = [...seen.values()]
    const shots = seenAll.filter((s) => s.via.some(ownsPicture))
    const judged = shots.map((s) => ({ ...s, d: ctx.diffShot(base, head, s.file), trouble: shotTrouble(s, ctx, pair) }))
    // 只在滑過 / 點了 / 聚焦時有變的狀態圖照放(就算整張差異在門檻內:滑過才出現的通常只是一顆小鈕)
    const stateOnly = new Set(judged.every((s) => s.d) ? stateOnlyChanges(shots, ctx, pair).filter((h) => h.still === false).map((h) => h.file) : [])
    const unmeasured = judged.filter((s) => !s.d).map((s) => s.file)
    // 先放拍到範例本身變化的(狀態圖常是這種),再照差異大小 —— 不讓「只拍到說明字」的那張排第一(161 BL-272)
    const differs = (s) => s.d && (s.d.verdict === 'content-change' || s.d.verdict === 'dimension-mismatch' || stateOnly.has(s.file))
    // 量具不穩 / 點的不是同一個:前後差異不當成畫面改動(BL-446 (2)),只寫一行理由;差異在門檻內也一樣不能比,
    // 不得落到「改前改後幾乎一樣」(BL-446 核對必修 1:0.217% 的點到不同鈕被印成幾乎一樣)
    const troubled = judged.filter((s) => s.trouble && s.d).map((s) => s.trouble)
    const differing = judged.filter((s) => !s.trouble && differs(s))
      .map((s) => ({ ...s, t: ctx.touchShot?.(base, head, s.file) ?? { touched: null }, stateOnly: stateOnly.has(s.file) }))
    // 範例框前後一樣、差異只在說明字(touched === false)→ 不上頁(propose-options SKILL「給 user 的決策頁」第 2 點:
    // 純文字改動不截圖、不產對照圖,只做規格一致性檢查);量不到(null)照放並在圖說標明
    const textOnly = differing.filter((s) => s.t.touched === false).map((s) => s.file)
    const measured = differing.filter((s) => s.t.touched !== false)
      .sort((a, b) => Number(b.t.touched === true) - Number(a.t.touched === true) || (b.d.pct ?? Infinity) - (a.d.pct ?? Infinity))
    const lost = unmeasured.length ? `另 ${unmeasured.length} 張在量測裡缺圖或 sha256 不符(量不到):${unmeasured.join('、')}` : ''
    let none = null
    if (!shots.length && seenAll.length) none = `沒有圖:改到的只有規格說明等不進建置的檔(${[...new Set(item.candidates.map((c) => c.path))].slice(0, 3).join('、')})—— 量到的 ${seenAll.length} 張畫面差異不會來自這項;純文字改動不放對照圖,只核對說明與規格一致`
    else if (!shots.length) none = `沒有圖:沒有量測場景拍到 ${item.candidates.map((c) => c.path).filter((p, i, a) => a.indexOf(p) === i).join('、')}(scripts/data/visual-assertions.json 的場景與補拍都對不到)—— 量不到,看預覽站`
    else if (!measured.length && troubled.length) none = `沒有圖:${troubled.length} 張圖不能拿來比(${troubleCounts(troubled)})—— ${troubled.slice(0, 3).map((t) => t.detail).join(';')}${troubled.length > 3 ? `;另 ${troubled.length - 3} 張同上` : ''},看預覽站`
    else if (!measured.length && textOnly.length) none = `沒有圖:${textOnly.length} 張有差異的圖都只在範例以外的說明字變了、範例框前後一樣(${textOnly.slice(0, 3).join('、')})—— 純文字改動不放對照圖,只核對說明與規格一致`
    else if (!measured.length) {
      const worst = Math.max(0, ...judged.filter((s) => s.d && !s.trouble).map((s) => s.d.pct ?? 0))
      const within = judged.length - unmeasured.length
      none = within
        ? `沒有圖:量到的 ${within} 張場景前後差異都 ≤ 門檻 ${PIXEL_DIFF_PCT_BUDGET}%、最大一塊 ≤ ${PIXEL_DIFF_BLOCK_BUDGET} 個像素(最大 ${worst}%)—— 改動不在這些靜態畫面上(互動 / 行為),看預覽站${lost ? `;${lost}` : ''}`
        : `沒有圖:${lost}`
    }
    const f = { measured: measured.map((s) => s.file), shots: [], refs: [], omitted: [], elsewhere: [], troubled: measured.length ? troubled : [], textOnly, none, staticMiss }
    figures[item.id] = f
    later.push({ item, f, measured })
  }
  // 同一張圖有好幾項量到(BL-446 核對第 6 點):判得出歸屬就只掛在造成它的那一項。判法 = 候選對到這張圖的方式:
  // 改到這個場景自己的範例檔 / 基準圖(最具體;candidateShots「共用層扣掉範例檔這版自己改了的場景,畫面差歸那個範例檔自己的條目」同一條)
  // 的只有一項 → 歸它;其餘(元件目錄、共用層)判不出 —— 量測只記範例框、沒記差異那一塊是哪個元件 —— 照舊掛,圖說寫「可能來自」
  const specific = (c, s) => (STORY.test(c.path) && c.path === s.story) || (BASELINE.test(c.path) && c.path.split('/').pop() === s.file)
  const claims = new Map()
  for (const { item, measured } of later) for (const s of measured) claims.set(s.file, [...(claims.get(s.file) ?? []), { id: item.id, specific: s.via.some((c) => specific(c, s)) }])
  const ownerOf = (file) => { const sp = (claims.get(file) ?? []).filter((x) => x.specific); return sp.length === 1 ? sp[0].id : null }
  for (const { item, f, measured } of later) {
    const mine = measured.filter((s) => !ownerOf(s.file) || ownerOf(s.file) === item.id)
      .sort((a, b) => Number(ownerOf(b.file) === item.id) - Number(ownerOf(a.file) === item.id))
    for (const s of measured) if (!mine.includes(s)) f.elsewhere.push({ file: s.file, item: ownerOf(s.file) })
    f.measured = mine.map((s) => s.file)
    mine.forEach((s, rank) => {
      if (rank >= FIGURES_PER_ITEM) { f.omitted.push(s.file); return }
      const first = placed.get(s.file)
      if (first) { f.refs.push({ file: s.file, item: first }); return }
      placed.set(s.file, item.id)
      const box = s.d.verdict === 'dimension-mismatch' ? null : cropBox(s.d.box, s.d.width, s.d.height)
      const pic = (rec) => { const buf = rec.read(s.file); return imageAsset(box ? cropPng(buf, box) : buf) }
      const shape = s.d.verdict === 'dimension-mismatch' ? null : diffShape(base.read(s.file), head.read(s.file), s.d.box)
      const maybe = ownerOf(s.file) ? [] : (claims.get(s.file) ?? []).map((x) => x.id)
      f.shots.push({ file: s.file, scene: s.id, verdict: s.d.verdict, pct: s.d.pct, width: s.d.width, height: s.d.height, box, before: pic(base), after: pic(head), state: s.state ?? null, touched: s.t.touched, stateOnly: s.stateOnly, shape, maybe })
    })
    if (!mine.length && f.elsewhere.length && !f.none) {
      f.none = `沒有圖:量到有差異的 ${f.elsewhere.length} 張圖歸別項(${[...new Set(f.elsewhere.map((e) => e.item))].join('、')}:那一項改到這個場景自己的範例檔)—— 這項本身沒有放圖的畫面`
    }
  }
  for (const { f } of later) for (const e of f.elsewhere) e.linked = placed.get(e.file) === e.item
  return { figures, sameMachine: { base: base.commit, head: head.commit, repeats: { base: Boolean(pair.repeats?.base), head: Boolean(pair.repeats?.head) } } }
}
/**
 * 一張圖在這對量測裡能不能拿來比(BL-446 (2),M32 儀器先有對照組、M37 同檔名 ≠ 同一個操作):
 * - 量具不穩:同一份建置重拍(measurementPair 的 repeats)那張與第一次差超過門檻 / 尺寸不同 → 前後差異分不出是畫面改了還是量具晃;
 * - 點的不是同一個:狀態圖改前改後點 / 聚焦到的東西名字不同(例 action-bar 第一顆鈕從「刪除」換成「分享」)→ 比的不是同一個操作。
 * 回 null(可以比)或 { kind: 'unstable' | 'mismatch', detail }。沒有重拍 → 不判不穩(manifest 的 sameMachine.repeats 照實記沒有重拍)。
 */
export function shotTrouble(shot, ctx, pair) {
  for (const side of ['base', 'head']) {
    const again = pair.repeats?.[side]
    if (!again) continue
    const d = ctx.diffShot(pair[side], again, shot.file)
    if (d && (d.verdict === 'content-change' || d.verdict === 'dimension-mismatch')) {
      return { kind: 'unstable', detail: `量具不穩:${shot.file} 同一份${side === 'base' ? '上一個發布 tag' : ' head'}建置拍兩次${d.verdict === 'dimension-mismatch' ? '尺寸不同' : overBudget(d)}—— 前後的差異分不出是畫面改了還是量具晃` }
    }
  }
  const l = shot.state?.labels
  if (l && typeof l.base === 'string' && typeof l.head === 'string' && l.base !== l.head) {
    return { kind: 'mismatch', detail: `點的不是同一個:${shot.file} 改前${doing({ ...shot.state, label: l.base })}、改後${doing({ ...shot.state, label: l.head })}—— 比的不是同一個操作` }
  }
  return null
}
/**
 * 一個帳本條目在頁面上的標題(白話):target 是機器識別欄(token 名、型別路徑…)不能為了白話改;target 本身過得了白話閘就用它,
 * 否則用說明句(note / do / reason)的第一句,識別碼只進出處段。沒有 target 的條目(noVisibleChange 只有 reason,
 * 0.1.0-beta.162 有 24 項因此整頁顯示「改動清單沒寫標題」)同樣用說明句的第一句;說明句也過不了白話閘 → null。
 */
export function plainTitleOf(entry) {
  const target = entry?.target
  const plain = (text) => !jargonProblems(`<p>${esc(text)}</p>`).length
  const firstPlain = () => {
    for (const text of [entry?.note, entry?.do, entry?.reason]) {
      const first = String(text ?? '').split(/[。;\uFF1B]/)[0].trim()
      if (first && plain(first)) return first.length > 60 ? `${first.slice(0, 60)}…` : first
    }
    return null
  }
  if (!target) { const title = firstPlain(); return title ? { title, id: null } : null }
  if (plain(target)) return { title: target, id: null }
  const title = firstPlain()
  return title ? { title, id: target } : { title: '這項改動(識別碼收在出處)', id: target }
}
/** 不能比的圖依原因分開數(BL-446 核對 N2):點到的不是同一個 / 量具不穩各幾張。 */
export function troubleCounts(troubled) {
  const n = (kind) => troubled.filter((t) => t.kind === kind).length
  return [n('mismatch') ? `點到的不是同一個 ${n('mismatch')} 張` : '', n('unstable') ? `量具不穩 ${n('unstable')} 張` : ''].filter(Boolean).join('、')
}
const troublePlain = (troubled) => {
  const n = (kind) => troubled.filter((t) => t.kind === kind).length
  return [n('mismatch') ? `改前改後點到的不是同一個按鈕 ${n('mismatch')} 張` : '', n('unstable') ? `拍照工具同一份程式拍兩次就不一樣 ${n('unstable')} 張` : ''].filter(Boolean).join('、')
}
/** 同一對量測、同一張圖只算一次(一個場景常被好幾個候選共用)。 */
export function makeShotDiffer() {
  const cache = new Map()
  return (base, head, file) => {
    const key = `${base.id ?? base.commit}:${head.id ?? head.commit}:${file}`
    if (!cache.has(key)) cache.set(key, pngDiffOf(base.read(file), head.read(file)))
    return cache.get(key)
  }
}

/** 讀 --measure 寫的目錄:每個子目錄一份 measure.json;read(file) 核對 sha256,不符 / 沒有 → null(量不到)。 */
export function loadSameMachine(dir) {
  const records = []
  for (const name of readdirSync(dir)) {
    const file = join(dir, name, 'measure.json')
    if (!existsSync(file)) continue
    const m = JSON.parse(readFileSync(file, 'utf8'))
    const repeat = name === `${m.commit}-repeat`
    if (m.format !== SAME_MACHINE_FORMAT || !/^[0-9a-f]{40}$/.test(m.commit ?? '') || (m.commit !== name && !repeat) || typeof m.instrument !== 'string' || !m.shots || typeof m.shots !== 'object'
      || !m.review || typeof m.review !== 'object' || !m.states || typeof m.states !== 'object' || !Array.isArray(m.interact)) {
      const old = { 'review-page-same-machine-v1': '範例框與狀態圖', 'review-page-same-machine-v2': '點擊與鍵盤聚焦的狀態圖' }[m.format]
      throw new Error(`${file} 不是 ${SAME_MACHINE_FORMAT}(或子目錄名 ≠ commit / <commit>-repeat)${old ? ` —— 舊格式沒有${old},用現行 --measure 重拍` : ''}`)
    }
    records.push({
      id: name, repeat,
      commit: m.commit, instrument: m.instrument, extras: m.extras ?? {}, interact: new Set(m.interact),
      roots: (shot) => (Array.isArray(m.review[shot]?.roots) ? m.review[shot].roots : null),
      outlineOf: (shot) => { const v = m.review[shot]; return v ? { roots: v.roots ?? null, outline: v.outline ?? null, census: v.census ?? null, boxes: v.boxes ?? null, texts: v.texts ?? null, docText: v.docText ?? 0 } : null },
      statesOf: (shot) => (Array.isArray(m.states[shot]) ? m.states[shot] : []),
      read: (shot) => {
        const want = m.shots[shot]
        const p = join(dir, name, shot)
        if (!want || !existsSync(p)) return null
        const buf = readFileSync(p)
        return createHash('sha256').update(buf).digest('hex') === want ? buf : null
      },
    })
  }
  // 這一對的對齊重拍(--measure 拍完第二份時寫);沒有 → null,那幾張證不出就照樣上頁
  const alignedOf = (base, head) => {
    const at = alignedDir(dir, base, head)
    return existsSync(join(at, 'old.json')) && existsSync(join(at, 'new.json')) ? { old: readAligned(join(at, 'old.json'), 'old'), new: readAligned(join(at, 'new.json'), 'new') } : null
  }
  return { records, alignedOf }
}
const alignedDir = (dir, base, head) => join(dir, `aligned-${base}-${head}`)

/**
 * 兩份量測都有了 → 把直接比證不出的標準圖,在兩份建置上各對齊重拍一次(lib/example-align.mjs;BL-1199)。
 * 另一份的建置已經不在、或換過內容、或不是同一支儀器 → 不拍(那幾張照樣上頁)。
 */
async function alignMeasured(outDir, thisCommit) {
  const { records } = loadSameMachine(outDir)
  const read = (commit) => JSON.parse(readFileSync(join(outDir, commit, 'measure.json'), 'utf8'))
  const mine = read(thisCommit)
  const baseCommit = mustGit(['rev-parse', `${mine.range.base}^{commit}`], 'base').trim()
  const builtFrom = (m) => { try { const { commit, manifest } = JSON.parse(readFileSync(join(m.staticDir, 'build-info.json'), 'utf8')); return commit === m.commit && manifest?.sha256 === m.buildManifestSha256 } catch { return false } }
  for (const other of records.filter((r) => !r.repeat && r.commit !== thisCommit)) {
    const theirs = read(other.commit)
    if (![thisCommit, other.commit].includes(baseCommit) || theirs.instrument !== mine.instrument || !builtFrom(theirs) || !builtFrom(mine)) continue
    const [base, head] = thisCommit === baseCommit ? [mine, theirs] : [theirs, mine]
    const record = (m) => records.find((r) => r.id === m.commit)
    const plan = {}
    for (const { file } of JSON.parse(readFileSync(join(ROOT, 'scripts/data/visual-assertions.json'), 'utf8')).scenarios) {
      if (!record(base).read(file) || !record(head).read(file)) continue
      const entry = alignEntryOf(file, captionSide(record(base), file), captionSide(record(head), file))
      if (entry) plan[file] = entry
    }
    const target = alignedDir(outDir, base.commit, head.commit)
    mkdirSync(target, { recursive: true })
    const planFile = join(target, 'plan.json')
    writeAlignPlan(planFile, plan)
    const evidence = ensureRuntimeEvidenceDirectory({ repoRoot: ROOT, relativePath: 'visual/visual-audit' })
    for (const [side, m] of [['old', base], ['new', head]]) {
      const code = await runVisualAudit([`--static-dir=${m.staticDir}`, '--no-diff', `--align-plan=${planFile}`, `--align-side=${side}`])
      if (code !== 0) throw new Error(`對齊重拍(${side})結束碼 ${code}`)
      copyFileSync(join(evidence, ALIGNED_FILE), join(target, `${side}.json`))
    }
    console.log(`對齊重拍:${base.commit.slice(0, 12)} → ${head.commit.slice(0, 12)},${Object.keys(plan).length} 張 → ${target}`)
  }
}
const runVisualAudit = (args) => new Promise((done) => { spawn(process.execPath, [join(ROOT, 'scripts/gates/browser/visual-audit.mjs'), ...args], { cwd: ROOT, stdio: 'inherit' }).on('close', done) })

/** --measure 量哪個範圍(與分類同一組 --base / --head;預設 head = HEAD、base = head 的上一個發布 tag)。 */
export function measureRange({ base = null, head = 'HEAD' } = {}) {
  const headSha = mustGit(['rev-parse', `${head}^{commit}`], 'head').trim()
  const baseRef = base ?? lastReleaseTag(headSha)
  if (!baseRef) throw new Error('找不到上一個發布的 tag(v*)—— 算不出要補拍哪些範例檔')
  return { baseRef, headSha }
}

/**
 * 補拍:範圍內讀者看得到的部分改了的範例檔(computeCandidates 的範例檔候選),那個檔裡讀者看得到、又不是 curated 場景的
 * 每一則 story(取這份建置的 index.json;標 test-only 的不拍)。161 前只補「整個檔沒有 curated 場景」的 —— 檔裡有一則 curated,
 * 這版改的那一則就沒拍(161 BL-272 tree-view.stories.tsx 的「列上的操作」);story 的 play 建立的狀態也要拍到才算數(BL-329)。
 * tag 與 head 兩次量測用同一組範圍,補拍的檔相同;某一則只在一邊的建置有 → 另一邊缺圖 = 量不到。
 */
function extraStoriesFor(staticDir, { baseRef, headSha }) {
  const changedFiles = mustGit(['diff', '--name-only', '--no-renames', '-z', baseRef, headSha, '--'], '差異').split('\0').filter(Boolean)
  const stories = new Set(computeCandidates({ changedFiles, readBase: showAt(baseRef), readHead: showAt(headSha) }).filter((c) => c.type === 'file' && STORY.test(c.path)).map((c) => c.path))
  const { curated } = shotMapAt(headSha)
  return extraStoriesFrom(Object.values(JSON.parse(readFileSync(join(staticDir, 'index.json'), 'utf8')).entries ?? {}), stories, curated.map((s) => s.id))
}
/** 純函式:建置 index.json 的 entries 裡,落在改到的範例檔(stories)、讀者看得到(非 test-only)、又不是 curated 場景的每一則 story。 */
export function extraStoriesFrom(entries, stories, curatedIds) {
  const curatedSet = new Set(curatedIds)
  return entries
    .filter((e) => e.type === 'story' && !(e.tags ?? []).includes('test-only') && !curatedSet.has(e.id) && stories.has(String(e.importPath ?? '').replace(/^\.\//, '')))
    .map((e) => ({ id: e.id, file: `extra--${e.id.replace(/[^A-Za-z0-9_-]/g, (ch) => `_${ch.codePointAt(0).toString(16)}`)}.png` }))
}

/**
 * 純函式:要另拍點擊與鍵盤聚焦狀態圖的場景檔名 —— 範圍內可能只在點了 / 用鍵盤時才看得到的候選檔(needsInteractionShots)
 * 量的那幾張(shotsFor,與判定同一支;共用層 = 全部 curated)。tag 與 head 兩次量測同一組範圍 → 同一組場景。
 */
export function interactFilesFrom({ candidates, readBase, readHead, shots }) {
  const files = new Set()
  for (const c of candidates) {
    if (c.type !== 'file' || !needsInteractionShots(c.path, readBase(c.path), readHead(c.path))) continue
    for (const s of shotsFor(c.path, shots)) files.add(s.file)
  }
  return [...files].sort()
}

/**
 * 說明版面模組在這份建置裡的 chunk(給 lib/example-roots-probe.mjs 分「說明字」與「範例」):範圍 = DOC_LAYOUT_MODULES
 *(與 docs-only 判「說明頁排版標籤」同一份),檔名取 head 的 stories-helpers(docLayoutChunkPaths)。
 */
function docLayoutChunks(staticDir, headSha) {
  const files = splitNulPaths(mustGit(['ls-tree', '-r', '-z', '--name-only', headSha, '--', `${PKG}/src/stories-helpers`], 'stories-helpers'))
  return docLayoutChunkPaths(files, readdirSync(join(staticDir, 'assets')))
}

/** 儀器指紋:供檔方式 + visual-audit.mjs + 斷言檔 + scripts/lib 全部 .mjs(任何一項變了 = 不同儀器;多算只會讓排除驗不過,不會漏給)。 */
function instrumentDigest(transport) {
  if (!['loopback-server', 'request-route'].includes(transport)) throw new Error(`visual-audit 的 report.json 沒寫供檔方式(transport = ${transport})—— 分不出這份量測用的是哪一種儀器`)
  const files = ['scripts/gates/browser/visual-audit.mjs', 'scripts/data/visual-assertions.json', ...readdirSync(join(ROOT, 'scripts/lib')).filter((f) => f.endsWith('.mjs')).sort().map((f) => `scripts/lib/${f}`)]
  const h = createHash('sha256')
  h.update(`transport\0${transport}\n`)
  for (const f of files) h.update(`${f}\0${createHash('sha256').update(readFileSync(join(ROOT, f))).digest('hex')}\n`)
  return h.digest('hex')
}

/**
 * --measure --static-dir=<storybook-static> --out=<目錄> [--base=<ref>] [--head=<ref>]:用本 repo 的 visual-audit 拍那份建置的全部
 * curated 場景 + 補拍,每一張記範例框、每個場景逐列滑過拍狀態圖(--review-states),存成 <out>/<commit>/(commit 取建置自己寫的
 * build-info.json,檔案清單先核對過 —— 不收人填的 commit)。上一個發布 tag 與 head 各拍一次(同一台機器、同一支儀器、同一組範圍),
 * 頁面產生時以 --same-machine=<out> 讀。拍第二份時兩份建置都要還在:接著把範例換了位置的標準圖對齊重拍(alignMeasured)。
 */
async function measure({ staticDir, outDir, base = null, head = 'HEAD' }) {
  const info = JSON.parse(readFileSync(join(staticDir, 'build-info.json'), 'utf8'))
  if (!/^[0-9a-f]{40}$/.test(info.commit ?? '')) throw new Error(`${staticDir}/build-info.json 沒有 40 碼 commit —— 證不了這份建置是哪個 commit`)
  if (verifyBuildManifest(staticDir, info.manifest).status !== 'verified') throw new Error(`${staticDir}/build-info.json 沒有檔案清單 —— 證不了建置完整`)
  const scenarios = JSON.parse(readFileSync(join(ROOT, 'scripts/data/visual-assertions.json'), 'utf8')).scenarios
  const range = measureRange({ base, head })
  const extras = extraStoriesFor(staticDir, range)
  const changedFiles = mustGit(['diff', '--name-only', '--no-renames', '-z', range.baseRef, range.headSha, '--'], '差異').split('\0').filter(Boolean)
  const readBase = showAt(range.baseRef)
  const readHead = showAt(range.headSha)
  const map = shotMapAt(range.headSha)
  const interact = interactFilesFrom({ candidates: computeCandidates({ changedFiles, readBase, readHead }), readBase, readHead,
    shots: [...map.curated, ...extras.map((x) => ({ ...map.shot(x), extra: true }))] })
  const docChunks = docLayoutChunks(staticDir, range.headSha)
  if (!docChunks.length) throw new Error(`${staticDir}/assets 找不到說明版面模組的 chunk(DOC_LAYOUT_MODULES)—— 分不出說明字與範例,量不到範例框`)
  const tmp = mkdtempSync(join(tmpdir(), 'review-page-extra-'))
  const extraFile = join(tmp, 'extra.json')
  writeFileSync(extraFile, JSON.stringify(extras))
  const statesFile = join(tmp, 'review-states.json')
  writeFileSync(statesFile, JSON.stringify({ docChunks, interact }))
  const evidence = ensureRuntimeEvidenceDirectory({ repoRoot: ROOT, relativePath: 'visual/visual-audit' })
  // 建置交給 visual-audit 自己服務(--static-dir):本機開不了連接埠時它改用瀏覽器請求攔截,攔截只在開瀏覽器的那個行程裡有效
  //(2026-12-13,lib/static-route-registry.mjs);供檔方式寫在 report.json 的 transport,算進儀器指紋 —— 兩份量測供檔方式不同 = 儀器不同。
  const started = Date.now()
  const code = await runVisualAudit([`--static-dir=${staticDir}`, '--scope=all', '--no-a11y', '--no-diff', `--extra-scenarios=${extraFile}`, `--review-states=${statesFile}`])
  const report = JSON.parse(readFileSync(join(evidence, 'report.json'), 'utf8'))
  if (Date.parse(report.generatedAt) < started) throw new Error(`visual-audit 沒寫出這一次的 report.json(結束碼 ${code})—— 拍到的不是這份建置`)
  const target = join(outDir, info.commit)
  mkdirSync(target, { recursive: true })
  const shots = {}
  const missing = []
  const review = {}
  const states = {}
  const stateErrors = {}
  const keep = (file) => {
    const p = join(evidence, file)
    if (!existsSync(p) || statSync(p).mtimeMs < started) return false
    copyFileSync(p, join(target, file))
    shots[file] = createHash('sha256').update(readFileSync(p)).digest('hex')
    return true
  }
  const byFile = new Map((report.scenarios ?? []).map((r) => [r.file, r]))
  for (const { file } of [...scenarios, ...extras]) {
    if (!keep(file)) { missing.push(file); continue }
    const r = byFile.get(file)?.review
    review[file] = { roots: r?.roots ?? null, outline: r?.outline ?? null, census: r?.census ?? null, boxes: r?.boxes ?? null, texts: r?.texts ?? null, docText: r?.docText ?? 0, ...(r?.rootsProblem || !r ? { problem: r?.rootsProblem ?? 'report.json 沒有這一張的範例框' } : {}) }
    // 狀態圖:滑不到 / 等不到的那一列照樣列進 states(檔不在 shots → 讀成缺圖 = 量不到;兩份都失敗也不會被當成「沒有這一列」)
    states[file] = (r?.states ?? []).map((st) => ({ file: st.file, kind: st.kind ?? 'hover', key: st.key, label: st.label }))
    if (r?.interactProblem) stateErrors[file] = r.interactProblem
    if (r?.statesProblem) stateErrors[file] = r.statesProblem
    for (const st of r?.states ?? []) {
      if (st.error || !keep(st.file)) { stateErrors[st.file] = st.error ?? '狀態圖沒寫出來'; continue }
      review[st.file] = { roots: st.roots ?? null, ...(st.problem ? { problem: st.problem } : {}) }
    }
  }
  const stateShots = Object.values(states).flat().filter((st) => shots[st.file])
  const byKind = (k) => stateShots.filter((st) => st.kind === k).length
  const record = { format: SAME_MACHINE_FORMAT, interact, commit: info.commit, staticDir, version: info.version ?? null, buildManifestSha256: info.manifest.sha256, capturedAt: new Date().toISOString(), instrument: instrumentDigest(report.transport), transport: report.transport, range: { base: range.baseRef, head: range.headSha }, visualAuditExit: code, renderErrors: report.totalRenderErrors ?? null, extras: Object.fromEntries(extras.map((x) => [x.file, x.id])), shots, missing, review, states, stateErrors }
  writeFileSync(join(target, 'measure.json'), `${JSON.stringify(record, null, 2)}\n`)
  console.log(`同機量測:${info.commit.slice(0, 12)}(curated ${scenarios.length} + 補拍 ${extras.length};範圍 ${range.baseRef} → ${range.headSha.slice(0, 12)})拍到 ${Object.keys(shots).length} 張(含狀態圖:滑過 ${byKind('hover')}、鍵盤聚焦 ${byKind('focus')}、點擊 ${byKind('click')} 張;另拍點擊 / 聚焦的場景 ${interact.length} 個)、缺 ${missing.length} 張、狀態圖量不到 ${Object.keys(stateErrors).length} 處 → ${target}`)
  await alignMeasured(outDir, info.commit)
}

/**
 * 一段 JSX / mdx 裡落在元件標籤(<大寫開頭 … > 或 </大寫開頭>,含跨行的屬性)裡的行號(0 起算)。
 * 大括號裡的 > 與字串裡的字不算結束;泛型(useState<Foo>)會被當成標籤 —— 多算只會多給看,不會漏。
 */
export function componentTagLineSet(text, docHelpers = new Set()) {
  const s = String(text ?? '')
  const lines = new Set()
  let line = 0
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (ch === '\n') { line++; continue }
    if (ch !== '<') continue
    const k = s[i + 1] === '/' ? i + 2 : i + 1
    if (!/[A-Z]/.test(s[k] ?? '')) continue
    const helper = docHelpers.has((/^[A-Za-z0-9_]+/.exec(s.slice(k)) ?? [''])[0])
    const startLine = line
    let depth = 0
    let quote = null
    let j = k
    for (; j < s.length; j++) {
      const c = s[j]
      if (c === '\n') line++
      if (quote) { if (c === '\\') { if (s[j + 1] === '\n') line++; j++ } else if (c === quote) quote = null; continue }
      if (c === '"' || c === "'" || c === '`') quote = c
      else if (c === '{') depth++
      else if (c === '}') depth--
      else if (c === '>' && depth <= 0) break
    }
    if (!helper) for (let n = startLine; n <= line; n++) lines.add(n)
    i = j
  }
  return lines
}

/** examples/ 裡的真實範例場景元件(不是說明排版)。新檔兩邊都沒列 → 自測紅:漏列會讓說明文字被當成範例(2026-12-22 漏了 document、section-heading)。 */
export const SCENE_MODULES = /(^|\/)stories-helpers\/examples\/(demo-actions)(\.tsx?)?$/
/**
 * 說明頁排版用的標籤名:只收說明頁版面模組匯入的(anatomy-utils 的 SpecLabel / Td / Th、document、section-heading、example-captions、tutorial-page 的
 * StoryLink / ExampleSection …)—— 說明頁的版面,不是元件也不是範例(user 原話「說明頁上非元件也非真實範例的內容」);
 * 它們裡面包的 DS 元件標籤照樣算元件。stories-helpers 的 scene/(DemoConversation、DataToolbar …)與 examples/demo-actions
 *(DemoToggle、ConfirmDelete …)是真實範例的場景元件,不收(收了會把範例改動當成說明、少給;規格核對 N8)。
 * 清單正本 = lib/example-roots-probe.mjs DOC_LAYOUT_MODULES。
 */
export function docHelperNames(text) {
  const names = new Set()
  for (const m of String(text ?? '').matchAll(/import\s+(?:type\s+)?([^;]*?)\s+from\s+['"]([^'"]+)['"]/g)) {
    if (!DOC_LAYOUT_MODULES.test(m[2])) continue
    const clause = m[1]
    const named = /\{([^}]*)\}/.exec(clause)
    for (const part of named ? named[1].split(',') : []) { const id = part.trim().replace(/^type\s+/, '').split(/\s+as\s+/).pop()?.trim(); if (id) names.add(id) }
    const def = /^([A-Za-z_$][\w$]*)/.exec(clause.trim())
    if (def && !clause.trim().startsWith('{')) names.add(def[1])
  }
  return names
}

/** 改動的行(刪掉的看舊檔、加上的看新檔)裡,落在元件標籤裡的那幾行(說明頁排版標籤不算,見 docHelperNames)。 */
export function componentLinesTouched(baseText, headText) {
  const a = String(baseText ?? '').split('\n')
  const b = String(headText ?? '').split('\n')
  const { removed, added } = changedLineIndices(a, b)
  const helpers = new Set([...docHelperNames(baseText), ...docHelperNames(headText)])
  const aTags = componentTagLineSet(baseText, helpers)
  const bTags = componentTagLineSet(headText, helpers)
  // 舊版另有一道「這一行字面上有 <大寫…」的備援;componentTagLineSet 掃每一個 < 已涵蓋,備援的突變存活(2026-12-07)= 死碼,拿掉
  return [...removed.filter((i) => aTags.has(i)).map((i) => a[i]), ...added.filter((i) => bTags.has(i)).map((i) => b[i])]
}

/** 規格候選那一段裡,上一個發布 tag 的同一檔沒有(正規化後)的行(清單項、表格列、長段落在 markdown 裡各是一行) */
export function changedParagraphs(candidate, ctx) {
  const lines = (t) => String(t ?? '').split('\n').map((l) => l.trim()).filter(Boolean)
  const before = new Set(lines(candidate.type === 'spec' ? baseSpecText(candidate.path, ctx.readBase, ctx.readHead) : ctx.readBase(candidate.path)).map(normalizeProse))
  return lines(candidate.body).filter((l) => !before.has(normalizeProse(l)))
}

/** 兩份行陣列之間刪掉(舊檔行號)與加上(新檔行號)的行(行為單位的最長共同子序列;檔案很大時退成整檔都算改過)。 */
export function changedLineIndices(x, y) {
  const n = x.length
  const m = y.length
  if (n * m > 4e7) return { removed: x.map((_, i) => i), added: y.map((_, j) => j) }
  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1))
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = x[i] === y[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
  const removed = []
  const added = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (x[i] === y[j]) { i++; j++ } else if (dp[i + 1][j] >= dp[i][j + 1]) { removed.push(i++) } else { added.push(j++) }
  }
  while (i < n) removed.push(i++)
  while (j < m) added.push(j++)
  return { removed, added }
}
/** 兩份文字之間增刪的行(內容)。 */
export function changedLines(a, b) {
  const x = String(a ?? '').split('\n')
  const y = String(b ?? '').split('\n')
  const { removed, added } = changedLineIndices(x, y)
  return [...removed.map((i) => x[i]), ...added.map((j) => y[j])]
}

// ── 分類 ─────────────────────────────────────────────────────────────────────────
/**
 * 每個候選:涵蓋它的每一條都要有驗得過的理由才不上頁(一個檔可能有好幾件事,每一件都要能排除)。
 * carried(carriedRows)= 起點就登記好、之後沒再動的條目:不再列成一項。給看的候選檔照樣一個都不少 —— 只剩這種條目涵蓋的,自己列一項。
 * 回 { candidates: [{ ...candidate, verdict: 'show' | 'skip', checks: [{ row, ok, detail }] }], items: [給看的頁面項目] }
 */
export function classify({ candidates, rows, ctx, carried = new Set() }) {
  const judged = candidates.map((c) => {
    const cover = coveringRows(c, rows)
    if (!cover.length) return { ...c, verdict: 'show', checks: [{ row: null, ok: false, detail: '帳本沒有條目涵蓋它(漏登記,先補帳本)' }] }
    const checks = cover.map((row) => ({ row: row.id, kind: row.entry.reviewPage?.skip, ...verifyReason(row.entry.reviewPage, c, ctx) }))
    // 一個檔同時被「只改註解」的條目與改程式的條目涵蓋:程式差異歸改程式那一條交代(它驗得過才不上頁、驗不過由它上頁),
    // 只改註解那一條不再要求整檔只差註解 —— 不然同一個檔會在「只改註解」那一項再出現一次(同一件事第二次出現)
    const otherCovers = (k) => checks.some((x) => x !== k && x.row && x.kind !== 'text-only')
    for (const k of checks) if (!k.ok && k.kind === 'text-only' && /拿掉註解後仍有差異/.test(k.detail) && otherCovers(k)) Object.assign(k, { ok: true, detail: '程式差異歸同一檔另一條條目(由那一條決定上不上頁);本條只改註解' })
    return { ...c, verdict: checks.every((k) => k.ok) ? 'skip' : 'show', checks }
  })
  // 頁面項目 = 一件事:同一個待辦編號(條目的 backlog)的條目併成一項(SKILL 第 4 點「同一件事第二次出現的一律不放」);沒登記待辦的條目各自一項
  const groupOf = (row) => (row?.entry?.backlog?.length ? [...row.entry.backlog].sort().join('+') : null)
  const items = new Map()
  for (const c of judged.filter((x) => x.verdict === 'show')) {
    const failing = c.checks.filter((k) => !k.ok).map((k) => ({ ...k, row: rows.find((r) => r.id === k.row) ?? null }))
    const fresh = failing.filter((k) => !carried.has(k.row))
    const left = { row: null, detail: `起點之後又改到它,這次的改動沒有登記:涵蓋它的 ${failing.map((k) => k.row?.id).join('、')} 起點就登記好、之後沒有提交再動到` }
    // 起點之後的改動有登記、理由也驗過:不是沒登記,照原本沒過的原因說
    const told = c.checks.some((k) => k.ok && !carried.has(rows.find((r) => r.id === k.row)))
    for (const { row, detail } of fresh.length ? fresh : told ? failing.map((k) => ({ ...k, row: null })) : [left]) {
      const id = groupOf(row) ?? row?.id ?? c.id
      if (!items.has(id)) items.set(id, { id, rows: [], candidates: [], reasons: [] })
      const item = items.get(id)
      if (row && !item.rows.includes(row)) item.rows.push(row)
      if (!item.candidates.includes(c)) item.candidates.push(c)
      if (!item.reasons.includes(detail)) item.reasons.push(detail)
    }
  }
  // 已定案、下一版做:asked 驗過、由 user 已答的待辦代表的(頁面一行一項)
  const settled = [...new Set(judged.flatMap((c) => c.checks.filter((k) => k.ok && k.settled).map((k) => k.settled)))]
  // 這次差異裡由決策題代表的改動(asked 驗過、那一項還在問):這幾題的目標版本就是這一版(BL-540,decisionVersion)
  const asked = [...new Set(judged.flatMap((c) => c.checks.filter((k) => k.ok && k.asked).map((k) => k.asked)))]
  return { candidates: judged, items: [...items.values()], settled, asked }
}

/**
 * BL-540:每一題決策題的目標版本(純函式;判定表在 --selftest「BL-540」)。
 * user 2026-12-15:「我要你給我當版的內容你他媽就給我當版的內容不要給我其他版的」,同日:「我他媽沒有說成品頁只能放當版的內容」
 *(待辦正本 BL-540 source[2])。所以頁上照舊放待辦正本全部的待決題,只是每題標目標版本;user 問「X 版有哪些要確認 / 決策」時,
 * 協調者只轉述目標是 X 的(propose-options SKILL「給 user 的決策頁」第 1 點)。改前沒標:165 的頁上 167 的 BL-507 看不出是 167 的。
 *   這一版的改動由它代表(這次差異裡帳本條目 reviewPage { skip: 'asked', backlog } 指到、驗得過;classify 的 asked)→ 這一版;
 *   否則 = 待辦那一項排程欄的「排 <版號>」(scripts/lib/schedule-deferral.mjs scheduledVersionLabel,預定版本的唯一讀法;
 *   待辦標題寫的版號不算);都沒有 → null(沒標目標版本:不知道是不是這一版的)。已定案那一行的預定版讀同一支。
 */
export function decisionVersion(item, { version, asked = [] } = {}) {
  if (asked.includes(item?.id)) return version
  return scheduledVersionLabel(item)
}

/**
 * 決策題照目標版本分三組(純函式):thisVersion(目標是這一版)/ unplanned(沒標)/ otherVersions(目標是別版);tagged = 全部,
 * 每題帶 targetVersion,順序 = 這一版 → 沒標 → 別版。發版閘(--json 的 decisions)算 thisVersion + unplanned:沒標的不知道屬哪一版,
 * 當成這一版的、不放行;別版的不算 —— 這一段是發版閘的工程判斷,理由寫在 release-orchestrator.mjs consentReviewCoverage。
 */
export function decisionsByVersion(candidates = [], { version, asked = [] } = {}) {
  const tagged = candidates.map((d) => ({ ...d, targetVersion: decisionVersion(d, { version, asked }) }))
  const thisVersion = tagged.filter((d) => d.targetVersion === version)
  const unplanned = tagged.filter((d) => d.targetVersion === null)
  const otherVersions = tagged.filter((d) => d.targetVersion !== null && d.targetVersion !== version)
  return { tagged: [...thisVersion, ...unplanned, ...otherVersions], thisVersion, unplanned, otherVersions }
}

// ── 頁面 ─────────────────────────────────────────────────────────────────────────
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
// 提示的開頭一律是 AI_NOTE_PLACEHOLDER:驗頁靠它認出沒填的區塊
const note = (id, hint) => `<div class="note"><!--ai-note:${id}--><p class="hint">${AI_NOTE_PLACEHOLDER}${esc(hint)}</p><!--/ai-note:${id}--></div>`
// 新成品接續哪一份舊頁(feedback_propose_discipline.md Sub-rule 10「頁上寫明是哪一份舊頁的後續」):--follows=<舊頁網址>[,<網址>…]。
// 產生器印舊頁網址,AI 在 follows 說明區塊寫這次改了什麼;沒帶 = 第一份,不印
export function followsBlock(follows = []) {
  const urls = follows.filter(Boolean)
  if (!urls.length) return ''
  // 連結字用白話(網址本身是識別碼,頁面正文不放;驗頁的「出處段以外不放路徑」照擋)
  return `<div class="follows"><p>這一頁接續${urls.map((u, i) => `<a href="${esc(u)}">上一份決策頁${urls.length > 1 ? ` ${i + 1}` : ''}</a>`).join('、')}(舊頁不再改)。</p>\n${note('follows', '請寫:和上一份比,這一頁改了什麼(class="change")')}</div>`
}

/**
 * 骨架樣式:淺色 / 深色 / 未設(跟系統)三種都讀得清楚 —— artifact 檢視器在根元素設 data-theme="dark" / "light" 或不設
 *(2026-12-07 user 原話「為什麼檢視頁不支援 dark mode？root cause?」:舊骨架寫死淺色字色與框線)。色值只住這兩組變數,
 * 規則一律 var();guard 的 themeProblems 驗頁面帶齊三種情況、沒有寫死色值;selftest 驗每組字色對底色 ≥ 4.5:1。
 */
export const PAGE_PALETTE = Object.freeze({
  light: Object.freeze({ bg: '#ffffff', fg: '#1f2328', muted: '#59636e', border: '#d0d7de', link: '#0969da', surface: '#f6f8fa', attention: '#fff8c5', attentionBorder: '#d4a72c' }),
  dark: Object.freeze({ bg: '#0d1117', fg: '#e6edf3', muted: '#9198a1', border: '#3d444d', link: '#4493f8', surface: '#151b23', attention: '#4d3a00', attentionBorder: '#d29922' }),
})
const vars = (p) => Object.entries(p).map(([k, v]) => `--${k}:${v}`).join(';')
export const PAGE_STYLE = [
  `:root{color-scheme:light dark;${vars(PAGE_PALETTE.light)}}`,
  `@media (prefers-color-scheme:dark){:root:not([data-theme=light]){${vars(PAGE_PALETTE.dark)}}}`,
  `:root[data-theme=dark]{color-scheme:dark;${vars(PAGE_PALETTE.dark)}}`,
  `:root[data-theme=light]{color-scheme:light;${vars(PAGE_PALETTE.light)}}`,
  // 字級:內文 16、小字 14(SKILL「給 user 的決策頁」第 6 點「字要夠大」;2026-12-19 user 指出 15 / 13 比以前手做的頁小)
  "body{font:16px/1.7 -apple-system,BlinkMacSystemFont,'PingFang TC','Noto Sans TC',system-ui,sans-serif;max-width:860px;margin:2rem auto;padding:0 1rem;background:var(--bg);color:var(--fg);overflow-wrap:anywhere}",
  'a{color:var(--link)}section{border:1px solid var(--border);border-radius:8px;padding:1rem;margin:1rem 0}dt{font-weight:600;margin-top:.5rem}.hint{color:var(--muted)}',
  '.shot{margin:1rem 0}.pair{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:.75rem;margin:0}.pair img{display:block;max-width:100%;border:1px solid var(--border);border-radius:4px;background:var(--surface)}',
  // <figure> 預設左右各 40px 邊距,手機上圖只剩約六成寬(2026-12-19 決策頁實測 375 寬時圖 229px)
  'figure{margin:1rem 0}figure img{display:block;height:auto;border:1px solid var(--border);border-radius:8px}figcaption{color:var(--muted);font-size:14px;margin-top:.25rem}.no-figure{color:var(--muted)}',
  // 層次(SKILL「給 user 的決策頁」第 6 點「重點要一眼看得到」;2026-12-19 user:以前手做的頁有字體與區塊底色變化,產生器的頁整頁同一種純文字):
  // 標題分級、段與段之間有分隔線;AI 填的說明用 now(現在,灰底)/ change(改成,左邊色條)/ ask(要你回,黃底)/ why(為什麼不用你選,次要字色)
  'h1{font-size:24px;line-height:1.4}h2{font-size:21px;line-height:1.4;margin-top:2rem;padding-top:.75rem;border-top:2px solid var(--border)}h3{font-size:18px;line-height:1.5;margin:.25rem 0 .75rem}',
  '.now{background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:.5rem .75rem;margin:.5rem 0}.change{border-left:4px solid var(--link);padding:.25rem .75rem;margin:.75rem 0}.ask{background:var(--attention);border:1px solid var(--attentionBorder);border-radius:8px;padding:.5rem .75rem;margin:.75rem 0;font-weight:600}.why{color:var(--muted)}.now p,.change p,.ask p,.why p{margin:.25rem 0}',
  // 情境表(memory feedback_propose_discipline.md Sub-rule 4「具體情境 → 具體結果」要表、放在規則正上方或正下方):
  // 2026-12-19 核對代理發現頁面樣式沒有表格,AI 只好寫成清單;灰底「現在」對頁面底色只有 1.06,加框線才分得出。
  // 格子改回 overflow-wrap:normal:整頁的 overflow-wrap:anywhere 讓格子縮到一字寬,375 寬時答案欄只剩 49、每格拆成三行(同日複查實測);
  // 短答案的格子加 class="nowrap" 不換行(375 寬實測三欄 62 / 78 / 148、無橫向捲動);word-break:keep-all 會撐出橫向捲動,不用
  'table{border-collapse:collapse;width:100%;margin:.5rem 0}th,td{border:1px solid var(--border);padding:.35rem .5rem;text-align:left;vertical-align:top;overflow-wrap:normal}.nowrap{white-space:nowrap}th{background:var(--surface);font-weight:600}',
  '.source{margin-top:.75rem;color:var(--muted);font-size:14px}.source summary{cursor:pointer}.source ul{margin:.25rem 0;padding-left:1.25rem}',
  // 手機規則放最後:放前面會被後面同權重的 section{padding:1rem} 蓋掉(2026-12-19 實測手機框內留白仍是 16);圖吃掉框內左右留白,手機上 1:1 顯示;圖說留回留白,不貼框邊
  '@media (max-width:600px){body{margin:1rem auto}section{padding:.75rem}dd{margin-left:0}section figure,section figure.shot{margin-left:-.75rem;margin-right:-.75rem}section figcaption,section .cap{padding:0 .75rem}}',
].join('')

// 只有選擇題的一頁:「現在」灰底、「建議」左邊色條(跟 now / change 同一套),另一種是一般字;手機上滿版的圖不畫左右框線,才不會蓋住卡片的框
const CHOICES_STYLE = '.suggest,.pick{border-left:4px solid var(--link)}.suggest{padding:.25rem .75rem;margin:.75rem 0}.cap.was,.cap.pick{width:fit-content;max-width:100%;margin-bottom:.4rem;color:var(--fg);padding:0 .5rem}.cap.pick,.cap.other{padding-top:1px;padding-bottom:1px}.cap.other{margin-bottom:.4rem}.was{background:var(--surface);border:1px solid var(--border);border-radius:6px}.pick{font-weight:600}figcaption{color:var(--fg)}'
  + '@media (max-width:600px){body{padding:0 .4rem}h1,.lead,h2,h2+p{padding-left:.5rem;padding-right:.5rem}section figure img{border-left:0;border-right:0;border-radius:0}section figure img.in{margin-left:var(--in);border:1px solid var(--border);border-radius:4px}section .cap.was,section .cap.pick{margin-left:.75rem;margin-right:.75rem;padding:0 .5rem}}'

// ── 給 user 看的字(白話;SKILL「給 user 的決策頁」第 3、6 點,BL-328)──────────────────────
// 檔名、編號、指令、機器理由一律收進每項最後的「出處」摺疊段(<details data-review-source>);出處段以外的字由
// review-page-guard.mjs jargonProblems 擋(發布 hook 與 --verify-page 同一支)。
const AREA_KIND = { components: '元件', patterns: '模式', tokens: '設計變數', lib: '共用程式', explorations: '比稿' }
/**
 * 規格段名(白話):段名是規格作者寫的,常帶來源連結、待辦編號、`--變數` 與檔名;這些收進出處段,「改在哪裡」只留字面
 *(2026-12-12 BL-446 最終頁:AppShell「API skeleton(…)([來源](https://github.com/…))」等 123 處擋下 --verify-page)。
 */
export function plainHeading(heading) {
  return String(heading ?? '')
    .replace(/^#+\s*/, '')
    .replace(/[(（]\s*\[[^\]]*\]\([^)]*\)\s*[)）]/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<?https?:\/\/[^\s)）>]+>?/g, '')
    .replace(/(?:[\w.-]+\/){2,}([\w.-]+)/g, '$1')
    .replace(/\bfrontmatter\b/gi, '檔頭')
    .replace(/\b([\w-]+)(\.spec)?\.(?:tsx?|jsx?|mjs|cjs|json|mdx?|png|css|html|sh|ya?ml)\b/g, (_, base, spec) => (spec ? `${base} 規格` : base))
    .replace(/(?<![\w-])--([a-z][\w-]*)/g, '$1')
    .replace(/\s*[,，;；、]?\s*BL-\d+(?:\s*[,，、]\s*BL-\d+)*/g, '')
    .replace(/[(（]\s*[,，;；、]\s*/g, (m) => m[0])
    .replace(/\s*[,，;；、]\s*(?=[)）])/g, '')
    .replace(/[(（]\s*[)）]/g, '')
    .replace(/`+/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
}
/** 候選在哪(白話):元件 / 模式 / 設計變數名 + 規格某段 / 範例 / 說明頁 / 基準截圖 / 本身。 */
export function plainWhere(c) {
  const path = String(c?.path ?? '')
  const m = /(?:^|\/)(components|patterns|tokens|lib|explorations)\/([^/]+)/.exec(path)
  const shot = BASELINE.test(path) ? /components-([a-z0-9]+(?:-[a-z0-9]+)*?)--/.exec(path) : null
  const subject = m ? `${m[2].replace(/(?:\.spec)?\.[a-z]+$/i, "")} ${AREA_KIND[m[1]]}` : shot ? `${shot[1]} 元件` : '設計系統的共用部分'
  if (c?.type === 'spec') return `${subject}的規格「${plainHeading(c.section)}」`
  if (BASELINE.test(path)) return `${subject}的基準截圖`
  if (DOCS_PAGE.test(path)) return `${subject}的說明頁`
  if (STORY.test(path)) return `${subject}的範例`
  return `${subject}本身`
}
/** 為什麼要你看(白話);機器的逐條理由進出處。 */
export function plainWhy(item) {
  const reasons = item?.reasons ?? []
  if (reasons.some((r) => /沒有條目涵蓋它|這次的改動沒有登記/.test(r))) return '這項改動沒有登記在這一版的改動清單裡,機器不知道它改了什麼,所以請你看一下。'
  if (reasons.some((r) => /沒有 reviewPage 排除理由/.test(r))) return '這項改動可能改變畫面,而且沒有寫明可以不給你看的理由,所以請你看一下。'
  if (reasons.some((r) => /這版新寫的規則不是「修回」/.test(r))) return '理由寫的是「照原本的規則修回來」,但那條規則是這一版才寫進規格的,機器證不出畫面和上一版一樣,所以請你看一下。'
  return '有寫不用給你看的理由,但機器核對不過,所以仍請你看一下。'
}
/** 「沒有圖:」那一行(白話);機器原句進出處。 */
export function plainNone(none) {
  const raw = String(none ?? '')
  if (raw.startsWith('沒有圖:沒有同機量測')) return '這次沒有拍改前改後的畫面來比,請直接打開預覽站看。'
  if (raw.startsWith('沒有圖:沒有量測場景拍到')) return '自動拍照沒有拍到這個改動的畫面,請直接打開預覽站看。'
  if (/^沒有圖:\d+ 張圖不能拿來比/.test(raw)) {
    const m = (re) => Number(re.exec(raw)?.[1] ?? 0)
    const parts = [m(/點到的不是同一個 (\d+) 張/) ? `改前改後點到的不是同一個按鈕 ${m(/點到的不是同一個 (\d+) 張/)} 張` : '', m(/量具不穩 (\d+) 張/) ? `拍照工具同一份程式拍兩次就不一樣 ${m(/量具不穩 (\d+) 張/)} 張` : ''].filter(Boolean)
    return `拍到的畫面這次比不出改前改後(${parts.join('、')}),請直接打開預覽站看。`
  }
  if (raw.startsWith('沒有圖:改到的只有規格說明等不進建置的檔')) return '這一項只改到規格說明文字,不會改變畫面;量到的畫面差異來自別的改動,照規則不放對照圖,只核對說明與規格一致。'
  if (raw.startsWith('沒有圖:量到有差異的') && raw.includes('歸別項')) return '這一項量到的畫面差異歸別的項目(那一項改到這個畫面自己的範例),這一項本身沒有放圖的畫面。'
  if (raw.startsWith('沒有圖:') && raw.includes('只在範例以外的說明字變了')) return '這個改動只改到說明文字,範例畫面改前改後一樣;純文字改動不放對照圖,只核對說明與規格一致。'
  if (raw.startsWith('沒有圖:量到的')) return '拍到的畫面改前改後幾乎一樣(差異小到看不出來),改動可能在互動或行為上,請打開預覽站操作看看。'
  return '改前改後的畫面這次比不了,請直接打開預覽站看。'
}
const sourceBlock = (lines, label = '出處(檔案、編號與機器紀錄)') => `<details class="source" data-review-source><summary>${label}</summary><ul>${lines.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></details>`

/** 頁內錨點:場景圖檔名的雜湊(檔名可能有中文或符號)。 */
export const shotAnchor = (file) => `shot-${createHash('sha256').update(String(file)).digest('hex').slice(0, 16)}`
/** 一項的量測圖(pageFigures 算的):前後兩張 + 白話圖說(差異 %);場景名、檔名與儀器進出處(src);沒有圖 → 一行白話理由。 */
function measuredFigures(f, sameMachine, src, titleOf = () => '') {
  if (!f) return ''
  const shots = (f.shots ?? []).map((s) => {
    const kind = s.state?.kind ?? 'hover'
    const when = STATE_WHEN[kind] ?? STATE_WHEN.hover
    const diff = s.verdict === 'dimension-mismatch' ? '改前改後的畫面大小不一樣,整張放上來'
      : s.stateOnly && s.verdict !== 'content-change' ? `靜止時這個範例前後一樣,${when}不一樣(變的地方很小,但只在${when}看得到)`
        : s.pct > PIXEL_DIFF_PCT_BUDGET ? `改前改後有 ${s.pct}% 的畫面不一樣(超過肉眼看得出來的門檻 ${PIXEL_DIFF_PCT_BUDGET}%)`
          : '改前改後有一小塊不一樣(佔整張很少)'
    // 狀態圖:列名 / 按鈕名可能是檔名(樹狀範例的「README.md」),圖說不寫名字,名字進出處
    const row = s.state ? Number(/-(\d+)$/.exec(s.state.key)?.[1] ?? 0) + 1 : null
    const how = !s.state ? '' : kind === 'click' ? '點了範例裡的一個按鈕或選項之後拍的(點了哪一個寫在出處):'
      : kind === 'focus' ? '用鍵盤 Tab 進範例、停在第一個可以操作的地方時拍的:' : `滑過範例裡第 ${row} 列時拍的:`
    const shape = shapeWords(s.shape)
    const others = (s.maybe ?? []).length > 1 ? `;差異可能來自:${s.maybe.map((id) => `「${titleOf(id)}」`).join('、')}(這幾項都改到這個範例會用到的檔;量測沒記差異那一塊是哪個元件,判不出是哪一項)` : ''
    const what = `${how}${diff}${shape ? `;${shape}` : ''}${others}`
    const cropped = s.box && (s.box.w !== s.width || s.box.h !== s.height)
    src.push(`拍的畫面:${s.scene}${s.state ? ` ${doing(s.state)}(${s.state.key})` : ''}(${s.file};${s.verdict === 'dimension-mismatch' ? '前後尺寸不同' : `像素差 ${s.pct}%,pixelmatch 0.1,同 visual-audit.mjs`}${s.touched === true ? ';範例框裡有變化' : s.touched === false ? ';範例框前後一樣' : ';範例框量不到'}${s.stateOnly ? `;靜止那張範例框前後一樣 = 只在${when}有變` : ''}${cropped ? `;裁出 x${s.box.x} y${s.box.y} ${s.box.w}×${s.box.h},整張 ${s.width}×${s.height}` : ''};改前 ${String(sameMachine?.base ?? '').slice(0, 8)} 建置、改後 ${String(sameMachine?.head ?? '').slice(0, 8)} 建置)`)
    return `<figure class="shot" id="${shotAnchor(s.file)}" data-review-shot="${esc(s.file)}">
<div class="pair"><div><p class="hint">改之前</p><img src="${esc(s.before.src)}" alt="改之前的畫面"></div><div><p class="hint">改之後</p><img src="${esc(s.after.src)}" alt="改之後的畫面"></div></div>
<figcaption>${esc(what)}${cropped ? ';只截出變了的那一塊' : ''}</figcaption>
</figure>`
  })
  // 同一張場景圖已經放在前面某一項:只寫指向,不再放一次(SKILL「同一件事第二次出現的一律不放」)
  // 指向那一句不得說「這一項也改到同一個畫面」:refs 是「候選檔也是這個場景的輸入」,不是「這一項造成了那張圖的差異」——
  // 0.1.0-beta.162 成品頁兩項(清單列頭像、選單頭像尺寸)的指向因此帶到無關的按鈕連結 / 焦點框圖(M37:用場景輸入代替差異歸屬)
  for (const e of f.elsewhere ?? []) {
    shots.push(`<p class="hint" data-elsewhere-shot>這一項也量到一個有變的畫面,但差異歸「${esc(titleOf(e.item))}」那一項(那一項改到這個場景自己的範例檔)${e.linked ? `,<a href="#${shotAnchor(e.file)}">圖放在那裡</a>` : ''}。</p>`)
    src.push(`歸別項的圖:${e.file}(歸項目 ${e.item};判法:改到場景自己範例檔的只有那一項)`)
  }
  for (const r of f.refs ?? []) {
    shots.push(`<p class="hint" data-review-shot-ref="${esc(r.file)}">這一項改到的檔也用在同一個畫面(那張圖的差異是不是這一項造成的,量測判不出),前後圖放在「${esc(titleOf(r.item))}」那一項,<a href="#${shotAnchor(r.file)}">跳到那張圖</a>。</p>`)
    src.push(`同一張圖:${r.file}(前後圖放在項目 ${r.item})`)
  }
  if (f.troubled?.length) {
    shots.push(`<p class="hint" data-troubled-shots>另外 ${f.troubled.length} 個畫面不能拿來比(${troublePlain(f.troubled)}),沒有放圖。</p>`)
    for (const t of f.troubled) src.push(t.detail)
  }
  if (f.textOnly?.length && (f.shots?.length || f.refs?.length || f.omitted?.length)) {
    shots.push(`<p class="hint" data-text-only-shots>另外 ${f.textOnly.length} 個畫面只有範例以外的說明字變了、範例本身前後一樣,照規則不放對照圖。</p>`)
    for (const file of f.textOnly) src.push(`只有說明字變了(範例框前後一樣):${file}`)
  }
  if (f.omitted?.length) {
    shots.push(`<p class="hint" data-omitted-shots>另外 ${f.omitted.length} 個畫面也有變,頁面放不下(每項最多 ${FIGURES_PER_ITEM} 張),請到預覽站看。</p>`)
    src.push(`沒放圖的畫面:${f.omitted.join('、')}`)
  }
  if (f.none) {
    shots.push(`<p class="no-figure" data-no-figure>沒有圖:${esc(plainNone(f.none))}</p>`)
    src.push(`機器的「沒有圖」理由:${f.none.replace(/^沒有圖:/, '')}`)
  }
  if (f.staticMiss) {
    const what = f.staticMiss.kind === 'example'
      ? `這個範例改到了元件,但自動拍的畫面(包括滑過、點擊、鍵盤聚焦的狀態)裡元件本身前後一樣${f.shots?.length || f.textOnly?.length ? ',拍到的差異只在說明文字等其他地方' : ''};改動可能要其他操作(拖拉、連續幾步)才看得到`
      : `這項改到了滑過、點開、聚焦、按下或點了以後才出現的樣子,自動拍的畫面沒拍到${f.shots?.length ? '(上面的圖是拍到的其他差異)' : ''}`
    shots.push(`<p class="no-figure" data-static-miss>${STATIC_MISS}:${what},請打開預覽站操作看看。</p>`)
    src.push(`機器的「靜態圖拍不到」理由:${f.staticMiss.detail.replace(new RegExp(`^${STATIC_MISS}:`), '')}`)
  }
  return shots.join('\n')
}

// ── 卡片式檢視頁(2026-12-12 改版,樣本階段):一個看得到的變化 = 一張卡 ────────────────────────────────
// 規則正本 = propose-options SKILL「給 user 的決策頁」第 2–4 點:只放元件畫面 / 互動有變的;每項帶脈絡(在哪、改前改後各是什麼、
// 量到的數字);同一件事第二次出現的不放。卡只有:標題、一句「看這裡」(位置 + 從什麼變什麼 + 數字)、裁到差異區並標框的前後圖、
// 至多一行「為什麼」;檔名、編號、拍法、像素 % 只進預設收合的「出處」。
/** 範例框逐塊(同序號)的位置 / 大小改變:[{ i, a, b }];框數不同時只比兩邊都有的序號。 */
export function rootChanges(baseRoots, headRoots) {
  if (!Array.isArray(baseRoots) || !Array.isArray(headRoots)) return []
  const n = Math.min(baseRoots.length, headRoots.length)
  const out = []
  for (let i = 0; i < n; i++) {
    const a = baseRoots[i]
    const b = headRoots[i]
    if (a.x !== b.x || a.y !== b.y || a.w !== b.w || a.h !== b.h) out.push({ i, a, b })
  }
  return out
}
/** 一塊框在整張圖九宮格的哪一格(白話)。 */
export const screenPlaceOf = (box, width, height) => {
  const third = (v, n) => (v < n / 3 ? 0 : v < (2 * n) / 3 ? 1 : 2)
  return `畫面${PLACE[third(box.y + box.h / 2, height)][third(box.x + box.w / 2, width)]}`
}
const STATE_LEAD = { focus: (s) => `鍵盤停在「${s.label}」時,`, click: (s) => `點了「${s.label}」之後,`, hover: (s) => `滑過第 ${Number(/-(\d+)$/.exec(s.key)?.[1] ?? 0) + 1} 列時,` }
/**
 * 規則 A(拍對狀態):改後範例框幾乎只剩觸發鈕(高度 ≤ 改前的 30%),而改後點了它會跳出一大塊(≥ 改前範例面積的一半)
 * → 改後一律用打開那張,跟改前預設畫面並排;回 { state, dialog } 或 null。點到的按鈕改前改後不同不算「不能比」:結構改版本來就不同。
 */
export function openPair({ baseRoots, headRoots, headStates }) {
  if (!baseRoots?.length || !headRoots?.length) return null
  const area = (rs) => rs.reduce((n, r) => n + r.w * r.h, 0)
  const tall = (rs) => Math.max(...rs.map((r) => r.y + r.h)) - Math.min(...rs.map((r) => r.y))
  if (tall(headRoots) > 0.3 * tall(baseRoots)) return null
  for (const st of headStates ?? []) {
    if (st.state?.kind !== 'click' || !Array.isArray(st.roots)) continue
    const popups = st.roots.slice(headRoots.length).filter((r) => r.w * r.h < 0.9 * st.width * st.height) // 蓋滿整頁的遮罩不算
    const dialog = popups.sort((p, q) => q.w * q.h - p.w * p.h)[0]
    if (dialog && dialog.w * dialog.h >= 0.5 * area(baseRoots)) return { state: st, dialog }
  }
  return null
}
/**
 * 「看這裡」:位置 + 從什麼變什麼 + 量到的數字,全部從量測來(範例框前後的位置大小、差異框、整塊位移、狀態圖點 / 停在哪個名字)。
 * 產生不出位置或 A→B → text = null、missing 寫缺什麼(驗頁紅,列給協調者寫進 notes.json;不准用空泛句頂替)。
 */
export function lookHere({ state = null, baseRoots, headRoots, staticCount = null, shape = null, width, height, open = null }) {
  if (open) {
    const a = Math.max(...baseRoots.map((r) => r.y + r.h)) - Math.min(...baseRoots.map((r) => r.y))
    const b = Math.max(...headRoots.map((r) => r.y + r.h)) - Math.min(...headRoots.map((r) => r.y))
    return { text: `改前範例直接展開;改後只剩「${open.state.state.label}」按鈕(範例高 ${a}→${b} 像素),點了才在${screenPlaceOf(open.dialog, width, height)}開 ${open.dialog.w}×${open.dialog.h} 的對話框`, missing: [] }
  }
  const lead = state ? (STATE_LEAD[state.kind] ?? STATE_LEAD.hover)(state) : ''
  const all = rootChanges(baseRoots, headRoots)
  const sized = all.some((c) => c.a.w !== c.b.w || c.a.h !== c.b.h)
  const parts = []
  for (const c of all) {
    const popup = staticCount !== null && c.i >= staticCount
    const where = screenPlaceOf(c.b, width, height)
    const who = popup ? `跳出的那一塊(${where})` : `${where}那一塊`
    const vals = []
    if (c.a.w !== c.b.w) vals.push(['寬', c.a.w, c.b.w])
    if (c.a.h !== c.b.h) vals.push(['高', c.a.h, c.b.h])
    if (!vals.length && (popup || !sized)) {
      if (c.a.x !== c.b.x) vals.push(['離畫面左邊', c.a.x, c.b.x])
      if (c.a.y !== c.b.y) vals.push(['離畫面上緣', c.a.y, c.b.y])
    }
    if (!vals.length) continue
    const prev = parts.at(-1)
    if (prev && prev.who === who && prev.vals.map((v) => v[0]).join() === vals.map((v) => v[0]).join()) { prev.more.push(vals); continue }
    parts.push({ who, vals, more: [] })
  }
  const say = (p) => {
    const n = p.more.length + 1
    const props = p.vals.map(([k], j) => `${k} ${[p.vals, ...p.more].map((v) => `${v[j][1]}→${v[j][2]}`).join('、')} 像素`)
    return `${n > 1 ? p.who.replace('那一塊', ` ${n} 塊`) : p.who}${props.join('、')}`
  }
  let text = parts.slice(0, 2).map(say).join(';')
  if (shape?.kind === 'move' && text) text += `,整塊${moveWords(shape.dx, shape.dy)}、內容不變`
  const missing = []
  if (!text) missing.push(shape ? `沒有範例框改了位置或大小(差異在${shape.where},約 ${shape.w}×${shape.h} 像素),量不到「從什麼變什麼」` : '量不到差異在哪')
  return { text: text ? `${lead}${text}` : null, missing }
}
/** 範例名(story id 最後一段,kebab)→ 匯出名(Pascal):row-removal-focus → RowRemovalFocus。 */
export const storyExportOf = (sceneId) => String(sceneId).split('--').pop().split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('')
/**
 * 規則 B(歸對項目):改到這支範例(匯出的那個物件)的 commit → 帳本項。歸給唯一一項要兩條都成立:
 * (1) 對到的項目剛好一項 —— 對到 = commit 訊息裡的待辦編號是該項 backlog 之一,或 commit 的 sha 與該項 commits 裡某一筆互為前綴;
 * (2) 每個 commit 的訊息都含某一項的某個待辦編號(unexplained 用字串包含比,只看待辦編號、不看 sha)。
 * 所以只靠 sha 對到、訊息沒有待辦編號的 commit 一律算沒交代,整支落到「可能來自」;sha 對到只會讓對到的項目變多,不會單獨促成歸屬。
 * 不成立 → owner null、maybe = 依改動行數排的 commit(sha / 標題 / 行數,寫「可能來自」)。
 * commits = [{ sha, subject, message, lines }](git log -L 那支範例的範圍,呼叫端給);
 * items = [{ id, backlog: [待辦編號], commits?: [sha 或其前綴] }](commits 由呼叫端給,例如從待辦 evidence 取出的 sha;本函式不讀待辦正本)
 */
export function exampleSources(commits, items) {
  const hit = new Set()
  for (const c of commits) {
    const ids = new Set(String(c.message ?? '').match(/BL-[0-9A-Z-]+/g) ?? [])
    for (const it of items) if ((it.backlog ?? []).some((b) => ids.has(b)) || (it.commits ?? []).some((s) => c.sha.startsWith(s) || s.startsWith(c.sha))) hit.add(it.id)
  }
  const unexplained = commits.filter((c) => !items.some((it) => (it.backlog ?? []).some((b) => String(c.message ?? '').includes(b))))
  if (hit.size === 1 && !unexplained.length) return { owner: [...hit][0], maybe: [] }
  return { owner: null, maybe: [...commits].sort((a, b) => b.lines - a.lines).map((c) => ({ sha: c.sha, subject: c.subject, lines: c.lines })) }
}
/** git log -L 的輸出 → [{ sha, subject, message, lines }](lines = 該 commit 在這段範圍改的行數)。 */
export function parseLogL(out) {
  const commits = []
  for (const chunk of String(out).split('\x1e').map((s) => s.trim()).filter(Boolean)) {
    const [sha, subject, rest = ''] = chunk.split('\0')
    const lines = rest.split('\n').filter((l) => /^[+-]/.test(l) && !/^(\+\+\+|---) /.test(l)).length
    commits.push({ sha, subject, message: `${subject}\n${rest.split('\ndiff --git')[0]}`, lines })
  }
  return commits
}
/** 裁到差異區(cropBox)並在差異框畫 2 像素紅框(標框)。 */
export function framedCrop(buf, diffBox) {
  const src = PngImage.sync.read(buf)
  const crop = cropBox(diffBox, src.width, src.height)
  const out = PngImage.sync.read(cropPng(buf, crop))
  const x0 = diffBox.x - crop.x
  const y0 = diffBox.y - crop.y
  for (let y = y0 - 2; y < y0 + diffBox.h + 2; y++) for (let x = x0 - 2; x < x0 + diffBox.w + 2; x++) {
    if (x < 0 || y < 0 || x >= out.width || y >= out.height) continue
    if (x >= x0 && x < x0 + diffBox.w && y >= y0 && y < y0 + diffBox.h) continue
    const i = (y * out.width + x) * 4
    out.data[i] = 220; out.data[i + 1] = 38; out.data[i + 2] = 38; out.data[i + 3] = 255
  }
  return PngImage.sync.write(out)
}
export const CARD_BODY_MAX = 120
/** 「量到」那一行另計(數字對規則),不佔正文。 */
export const CARD_MEASURED_MAX = 60
/** 決策題要講清楚選與不選的後果,放寬到這個字數。 */
export const CARD_DECISION_MAX = 200
/**
 * 卡片頁(--page --cards=<json>):一張卡 = 一件看得見的改動,同一個原因的改動併成一張。要你決定(最上)→ 請你說「可以改」的基準圖 → 要你看 → 頁尾。
 * 樣式、標記、圖檔規則跟逐項頁同一套(PAGE_STYLE、ds-review-page、img/<sha256>.png),所以發布前的檢查不用另寫一套。
 * 清單檔另寫 storybook(這一版建置的目錄);shots 每一組寫 story(範例 id),由 exampleOf 驗是讀者看得到的範例。
 * 清單檔另寫 records(拍圖紀錄 shots.json 的路徑,可以好幾份):每一張圖拿 sha256 對紀錄(lib/review-shots.mjs shotJudge)——
 *   沒有紀錄(手排的、事後裁過的)、範例跟頁上寫的不同、版本不對、為了拍圖改過別的範例檔、改過範例卻沒寫 adapted → 不出頁(BL-889)。
 *   「現在」講到的操作,要在還沒改的那一版真的做過、記了看到什麼:左邊那張圖的紀錄,或 nowFrom: ['<只操作不拍的那一筆>']。
 *   noFigure(為什麼沒有圖)不收「畫面不會變」,只要題目點名了畫面。
 * card = { id, title, where, now, change, why?, basis(依據,見 cardJudge), compared?(新範例沒有前後圖時,跟上一版同一個元件比出什麼), measured?(量到的數字對哪一條規則,白話), noBefore?, shots: [{ before?, after, caption, beforeLabel?, afterLabel?, width?(圖畫幾像素寬;圖比手機寬就縮到頁寬) }], source: [字串] };
 * against = { label, commit }:左邊的圖不是上一版、是這一版開發途中的某一份時寫(例:上一版沒有這個功能,只能跟途中的樣子比)。label = 一句白話,印在那張卡片與圖的標籤上;commit = 拍那張圖(或那筆 nowFrom 操作紀錄)的提交,跟拍圖紀錄對不上就紅;沒有左邊的圖、也沒有操作紀錄,或放在選擇題的頁,寫了就紅。
 * before 不給 = 上一版沒有得比,只放一張(noBefore 寫原因,預設「那時還沒有這個」)。
 * shots[].adapted = 照那則範例改了哪裡(選項還沒做出來、範例裡沒有那種資料時;一句白話),接在圖旁的範例名稱後面。
 * nowLabel / changeLabel = 兩段開頭的字;決策題比兩個做法時寫「甲」「乙」,圖的 beforeLabel / afterLabel 也用同一組字。
 * decisions = [{ id, title, now, change, why?, ask }](字由協調者給;沒有就寫「還在整理」或「沒有」)。
 * choicesOnly = 只有選擇題的一頁:一題 = 一句題目(title)、一句建議(suggest)、左現在右建議的圖;怎麼回只在最上面寫一次,目標版本收進出處。
 *   lead = 標題下面的一句話(例:接續哪一份);replyExample = 「怎麼回」裡的例子(照這一頁真的有的選項寫);suggestLabel = 建議那一段開頭的字(他已經選好的題寫「已選」)。
 *   askText = 換掉最上面「怎麼回」那一句(整頁只問一句「這些圖照這樣更新，可以改嗎」時用);footNote = 最後一句(例:還有幾張,做好另外給)。
 *   list = 建議下面逐條列的幾處;fyi = 不用選、會跟著變的卡片,放在題目後面(標題 fyiHeading)。
 *   圖的 pick: 'before' = 建議的是左邊(現在)那張。product = 產品的題目:圖拍產品畫面,寫 screen(哪個畫面、怎麼打開),不對待辦編號。
 *   「要你看」與「可以改」另出一頁,所以不對帳沒放上卡片的項目。
 */
export function renderCards({ heading, version = '', base = '', head = '', repo = '', decisions = [], decisionsPending = false, approve = [], cards, textOnlyCount = 0, operate = [], notes = [], choicesOnly = false, lead = '', replyExample = '3 用另一種，9 維持現在', askText = '', footNote = '', fyi = [], fyiHeading = '' }) {
  const block = (cls, label, text) => (text ? `<div class="${cls}"><strong>${label}</strong> ${esc(text)}</div>` : '')
  const said = (c) => `<div class="note"><!--ai-note:${esc(c.id)}-->${block('now', c.nowLabel ?? '現在', c.now)}${block('change', c.changeLabel ?? '改成', c.change)}${block('why', '為什麼', c.why)}${basisList(c.basis).filter((b) => b.inferred).map((b) => block('why inferred', '這是推的，不是你說的', b.inferred)).join('')}${block('why', '跟上一版比', c.compared)}${block('measured hint', '量到', c.measured)}${block('suggest', c.suggestLabel ?? '建議', c.suggest)}${(c.list ?? []).length ? `<ul>${c.list.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}${block('ask', '要你回', c.ask)}<!--/ai-note:${esc(c.id)}--></div>`
  // 選擇題的一頁,手機上卡片裡面寬 360:圖剛好 360 就滿版;窄一點的往內縮(最多 12 = 字的左緣),不貼著框的一邊
  const inset = (w) => (choicesOnly && w < 360 ? ` class="in" style="--in:${Math.max(0, Math.min(12, Math.floor((358 - w) / 2)))}px"` : '')
  const size = (s) => (Number.isFinite(s.width) && s.width > 0 ? ` width="${Math.round(s.width)}"${inset(Math.round(s.width))}` : '')
  // 標籤一律在圖的上方:手機上前後圖上下排,寫在下方會像是下一張的標題
  const cap = (text, cls = '') => `<p class="cap${choicesOnly && cls ? ` ${cls}` : ''}">${esc(text)}</p>`
  const [strong, unstrong] = choicesOnly ? ['', ''] : ['<strong>', '</strong>']
  const [beforeText, afterText, beforeOf, afterOf] = choicesOnly ? ['現在', '建議', '', ''] : ['改之前', '改之後', '(上一版)', '(這一版)']
  // 選擇題的一頁:同一題的幾張圖拍同一則範例時,範例名稱只在第一張寫一次
  const from = (s, prev) => (s.example && !(choicesOnly && prev?.example === s.example) ? cap(`${s.screen ? '畫面' : '範例'}：${s.example}`) : '')
  const figure = (s, i, all) => (s.before
    ? `<figure class="shot" data-review-shot="${esc(s.file)}">${s.caption ? `<figcaption><strong>${esc(s.caption)}</strong></figcaption>` : ''}${from(s, all[i - 1])}<div class="pair"><div>${cap(s.beforeLabel ?? `${beforeText}${beforeOf}`, s.pick === 'before' ? 'pick' : 'was')}<img src="${esc(s.before.src)}" alt="${esc(s.beforeLabel ?? beforeText)}"${size(s)}></div><div>${cap(s.afterLabel ?? `${afterText}${afterOf}`, s.pick === 'before' ? 'other' : 'pick')}<img src="${esc(s.after.src)}" alt="${esc(s.afterLabel ?? afterText)}"${size(s)}></div></div></figure>`
    : `<figure class="shot" data-new-shot="${esc(s.file)}"><figcaption>${strong}${esc(s.caption ?? '這一版新增')}${unstrong}</figcaption>${from(s, all[i - 1])}<img src="${esc(s.after.src)}" alt="${esc(s.caption ?? '這一版新增')}"${size(s)}></figure>`)
  const card = (c, decision = false) => `<section ${'data-review-item'}="${esc(c.id)}" ${decision !== true ? 'data-card' : choicesOnly ? 'data-card data-decision data-choice' : 'data-card data-decision'}>
<h3>${esc(c.title ?? '(標題待補)')}</h3>
${decision === true && !choicesOnly ? `<p class="hint">目標版本：${esc(c.version ?? `${version}(這一版)`)}</p>` : ''}
${c.where ? `<p class="hint">在哪裡看：${esc(c.where)}</p>` : ''}
${c.against ? `<p class="hint" data-against>這一張的「現在」和「改之前」是${esc(c.against.label)}，不是上一版。</p>` : ''}
${said(c)}
${c.noFigure ? `<p class="hint" data-no-figure>沒有圖：${esc(c.noFigure)}</p>` : (c.shots ?? []).length && c.shots.every((s) => !s.before) ? `<p class="hint">上一版<span data-no-figure>沒有圖：${esc(c.noBefore ?? '那時還沒有這個')}</span></p>` : ''}
${(c.shots ?? []).map(figure).join('\n')}
${sourceBlock([...(decision === true && choicesOnly ? [`目標版本:${c.version ?? `${version}(這一版)`}`] : []), ...(c.source ?? [])], ...(choicesOnly ? ['出處'] : []))}
</section>`
  const decide = decisions.length
    ? decisions.map((d) => card(d, true)).join('\n') + (decisionsPending ? '\n<p>其他題目還在整理，定稿前會補上。</p>' : '')
    : `<p>${decisionsPending ? '題目還在整理，定稿前會補上。' : '這次沒有要你決定的。'}</p>`
  const draft = `<!DOCTYPE html>
<html lang="zh-Hant"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="ds-review-page" content="${REVIEW_PAGE_FORMAT};repo=${esc(repo)};head=${esc(head)};digest=">
<title>${esc(heading)}</title>
<style>${PAGE_STYLE}.shot img{max-width:100%}.cap{color:var(--muted);font-size:14px;margin:.25rem 0 0}${choicesOnly ? CHOICES_STYLE : ''}</style>
</head><body>
<h1>${esc(heading)}</h1>
${choicesOnly ? `${lead ? `<p class="lead">${esc(lead)}</p>\n` : ''}<div class="ask">${esc(askText || `都照建議，就回一句「都照建議」。哪一題不照，回題號和你要的，例：「${replyExample}」。`)}</div>
${decide}` : `<p>只放畫面真的有變、你還沒看過成品的。「現在」和「改之前」是上一版${[...decisions, ...approve, ...cards].some((c) => c.against) ? '（有幾張卡片跟別的畫面比，那張卡片上會寫明）' : ''}，「改成」和「改之後」是這一版。數字的單位都是像素。</p>
<p class="hint">「在哪裡看」是展示站左邊選單的位置。</p>
<h2>要你決定</h2>
${decide}
`}${approve.length ? `<h2>請你說「可以改」(${approve.length} 組)</h2>\n<div class="ask">每次改版，電腦會拿新畫面跟存好的「標準圖」比，不一樣就提醒。看過下面 ${approve.length} 組沒問題，請回「可以改」，我們才換這幾組的標準圖。哪一組不對，請回那一組的標題和哪裡不對。</div>\n${approve.map(card).join('\n')}` : ''}
${choicesOnly && fyi.length ? `<h2>${esc(fyiHeading || '會跟著變，不用選')}</h2>\n<p>沒問題不用回。哪一件不對，請回標題和哪裡不對。</p>\n${fyi.map((c) => card(c, 'fyi')).join('\n')}\n` : ''}${choicesOnly && footNote ? `<p class="lead">${esc(footNote)}</p>\n` : ''}${choicesOnly ? '' : `<h2>要你看(${cards.length} 件)</h2>
<p>看完沒問題不用回。哪一件不對，請回標題和哪裡不對。</p>
${cards.map(card).join('\n') || '<p>沒有。</p>'}
`}<footer>
${operate.length ? `<h2>圖拍不到、要操作才看得到</h2><ul>${operate.map((o) => `<li data-operate>${esc(o)}</li>`).join('')}</ul>` : ''}
${textOnlyCount ? `<p data-text-only-count>另有 ${textOnlyCount} 項不用你看：文字與說明頁、操作與朗讀軟體的修正、照既有規則的小修，還有你已經看過的。</p>` : ''}
${sourceBlock([`比較範圍:${base} → ${head.slice(0, 12)}`, `版本:${version}`, '產生這一頁的程式:scripts/gates/static/user-review-page.mjs --page --cards', ...notes])}
</footer>
</body></html>
`
  const digest = skeletonDigest(draft)
  return draft.replace(';digest=">', `;digest=${digest}">`)
}
/** 看得見的檔分類:只有範例、說明頁或它們的共用零件,不是元件程式(沒放上卡片的項目,機器先替它寫理由)。 */
const CARD_TEXT_FILE = /\.stories\.tsx$|\.mdx$|\/stories-helpers\/|^\.storybook\/|^packages\/storybook-config\/|\/_[^/]+\.(?:tsx?|css)$/
/**
 * 卡片涵蓋對帳(純函式):給看集合的每一項,要嘛在某張卡的 items,要嘛有理由不放 —— 不默默漏掉。
 * 機器自己判得出的理由只有一種:候選全是規格文字或範例 / 說明頁(沒有元件程式)。碰到元件程式的要在 left[項目] 寫 { why, basis };
 * 沒寫、依據不成立、或依據是推的 → problems(畫面看不出有變的只寫一句理由就好,cardJudge 的 unseen)。
 * 「可以改」那一區的標準圖可以跟這一版的改動無關(以前沒存過的圖),卡片寫 baseline: [圖檔名] 就不用寫 items。
 * 回 { left: [{ id, why, by }], problems }。
 */
export function cardCoverage(items, cards, left = {}, judge) {
  const shown = new Set(cards.flatMap((c) => c.items ?? []))
  const known = new Set(items.map((i) => i.id))
  const problems = [...shown].filter((id) => !known.has(id)).map((id) => `卡片指到不在給看集合的項目「${id}」`)
  problems.push(...cards.filter((c) => !(c.items ?? []).length && !c.baseline).map((c) => `卡片「${c.id}」沒寫涵蓋哪幾項(items);只換標準圖的寫 baseline`))
  problems.push(...Object.keys(left).filter((id) => !known.has(id)).map((id) => `left 指到不在給看集合的項目「${id}」`))
  const rest = []
  for (const item of items) {
    if (shown.has(item.id)) continue
    const given = left[item.id]
    const why = (typeof given === 'string' ? given : given?.why ?? '').trim()
    const code = item.candidates.filter((c) => c.type !== 'spec' && !CARD_TEXT_FILE.test(c.path))
    if (why && code.length && !judge.unseen(item)) {
      // 元件畫面有變又不給看,要寫得出依據:user 說過的,或上一版就有的規則。寫不出 = 推的 → 一定放進「要你看」
      const basis = basisList(given.basis)
      const wrong = basis.map((b) => (b.inferred ? '依據寫的是推的' : judge.basis(b, [item]))).filter(Boolean)
      if (!basis.length || wrong.length) {
        problems.push(`「${item.id}」改到元件畫面卻不給看,${wrong.length ? wrong[0] : '只寫了理由、沒寫依據'} —— 有 user 原話就寫 basis: { said: "BL-###", quote };照上一版就有的規則修就寫 basis: { rule: "<檔>.spec.md", quote };都沒有 = 是推的,放進「要你看」並在卡片寫 basis: { inferred: "<推的那一句>" }`)
        continue
      }
    }
    if (why) rest.push({ id: item.id, why, by: 'left' })
    else if (!code.length) rest.push({ id: item.id, why: '只改規格文字、範例或說明頁,沒有元件程式', by: 'machine' })
    else problems.push(`「${item.id}」改到元件程式或標準圖(${code.slice(0, 2).map((c) => c.path).join('、')}),沒放上卡片也沒寫理由 —— 放進某張卡的 items,或在 left 寫為什麼不放`)
  }
  return { left: rest, problems }
}
const basisList = (basis) => (Array.isArray(basis) ? basis : basis ? [basis] : [])
/**
 * 卡片頁要問機器的四件事(2026-12-22 user 在頁上抓到的兩種漏法:說明頁的字不該給他看卻給了;主頁首的分隔線是 AI 推的卻沒給他看。BL-540):
 *   basis(b)      這個依據成不成立(null = 成立):{ said: "BL-###", quote } = user 原話逐字在案、不是問句;{ rule: "<檔>.spec.md", quote } = 那句規則
 *                 上一個發布 tag 就有,而且沒標【AI 推導】;{ inferred: "<推的那一句>" } = 推的,只准寫在卡片上(頁上會印「這是推的」)
 *   unseen(item)  機器量得出看不見(同機量測在門檻內、只改註解,標準圖另認只有說明字變)→ 不用寫依據;程式檔與標準圖每一個都要驗過
 *   existed(item) 這一項的元件上一版就有(新範例不等於新元件:沒有前後圖也要說跟上一版比出什麼)
 *   baseline(file)「請你說可以改」的標準圖該不該給看:{ show, detail };說明文字、看不出、已拍板決定造成的都不該問 user,沒帶同機量測 = 判不出 → 擋
 */
export function cardJudge({ ctx, rows = [] }) {
  const code = (item) => item.candidates.filter((c) => c.type === 'file' && !CARD_TEXT_FILE.test(c.path))
  return {
    basis: (b, items = null) => {
      if (typeof b?.inferred === 'string' && b.inferred.trim()) return null
      if (typeof b?.quote !== 'string' || b.quote.trim().length < 2) return '依據沒寫 quote(逐字)'
      const touched = (items ?? []).flatMap(code)
      if (b.said) {
        const item = ctx.backlog.get(b.said)
        if (!item) return `依據寫的 ${b.said} 不在待辦正本`
        const said = verbatimOnRecord(item, b.quote)
        if (!said.ok) return `${b.said}:${said.reason}`
        // 別項的原話不能拿來當這一項的依據:帳本條目寫了那個編號,或改到這些檔的 commit 寫了
        const named = (text) => namesBacklog(text, b.said)
        // 只有標準圖的項目沒有程式檔可查 commit:原話那一項的標題或佐證要提到圖上那個元件
        const drawn = (items ?? []).flatMap((i) => i.candidates.filter((c) => c.type === 'baseline').map((c) => c.path.split('/').pop().split('-')[0]))
        const about = [item.title, item.suggestion, ...(item.evidence ?? []), ...(item.source ?? []).map((s) => s.quote)].join('\n').toLowerCase() // 只看內容,不看欄位名(date、source …)
        const related = (!touched.length && !drawn.length) || drawn.some((name) => about.includes(name)) || (items ?? []).some((i) => i.id === b.said || named(JSON.stringify((i.rows ?? []).map((r) => r.entry ?? {})))) || touched.some((c) => (ctx.commitsTouching?.(c.path) ?? []).some((m) => named(m.message)))
        return related ? null : `${b.said} 跟這一項對不起來(帳本條目${touched.length ? `與改到 ${touched[0].path} 的 commit ` : '與標準圖的元件名'}都對不到 ${b.said})`
      }
      if (b.rule) {
        if (!/\.spec\.md$/.test(b.rule)) return `${b.rule} 不是規格檔 —— 規則要引 <檔>.spec.md 裡的那一句`
        const base = ctx.readBase(b.rule)
        const line = base === null ? -1 : base.split('\n').findIndex((l) => l.includes(b.quote))
        if (line < 0) return `${b.rule} 上一版沒有「${b.quote.slice(0, 20)}…」這句 —— 這一版才寫的規則不能當依據`
        if (inferredRule(base, line + 1, b.quote)) return `${b.rule} 那句規則標了【AI 推導】—— 是推的`
        if (!touched.length) return null
        const now = ctx.readHead(b.rule)
        const at = now === null ? -1 : now.split('\n').findIndex((l) => l.includes(b.quote))
        if (at < 0) return `${b.rule} 這一版拿掉了「${b.quote.slice(0, 20)}…」這句 —— 規則改了就不是照舊`
        const why = touched.map((candidate) => specRestoredRelation({ specPath: b.rule, line: at + 1, specHead: now, rule: b.quote, candidate, ctx }))
        return why.includes(null) ? null : why[0]
      }
      return '依據要寫 said(user 原話)、rule(上一版就有的規則)或 inferred(推的)'
    },
    unseen: (item) => [...code(item), ...item.candidates.filter((c) => c.type === 'baseline')].every((c) => ['text-only', 'imperceptible', 'docs-only'].some((skip) => verifyReason({ skip }, c, ctx).ok)),
    existed: (item) => code(item).some((c) => ctx.readBase(c.path) !== null),
    baseline: (file) => {
      const path = `${CURATED}/${file}`
      if (!(ctx.shots() ?? []).some((s) => s.file === file)) return { show: false, detail: `${file} 不是標準圖的檔名(要逐張寫)` }
      const pair = measurementPair(ctx)
      if (pair.problem) return { show: false, detail: `${file}:${pair.problem}` }
      if (!pair.base.read(file)) return { show: true, detail: '上一版沒有這一則' }
      const candidate = { id: `baseline:${path}`, type: 'baseline', path }
      const reasons = [{ skip: 'imperceptible' }, { skip: 'docs-only' }, ...coveringRows(candidate, rows).map((row) => row.entry?.reviewPage).filter(Boolean)]
      const hit = reasons.map((rp) => verifyReason(rp, candidate, ctx)).find((v) => v.ok)
      return hit ? { show: false, detail: `${file} 不用問 user,AI 自己換:${hit.detail}` } : { show: true, detail: '範例的樣子或結構變了' }
    },
  }
}
const BACKLOG_REF = /^BL-\d+$/
/** 卡片頁的決策題對到哪一項待辦:出題前拿它去各台清點查「使用者答過沒有」(askedBefore)。 */
const cardBacklogId = (d) => String(d.backlog ?? d.id)
/**
 * 讀卡片清單與圖(圖的路徑相對清單檔),比過前後圖再組頁。前後一樣的圖不放(touched = 有像素變)。
 * 回 { html, assets, manifest, coverage, problems }。
 */
export function buildCards({ spec, readImage, items, version, base, head, repo, sameMachine, judge, stories = null, shots: shotSource = { records: null, builds: null } }) {
  const all = [...(spec.approve ?? []), ...(spec.cards ?? [])]
  const asked = spec.decisions ?? []
  const problems = []
  const choicesOnly = spec.choicesOnly === true
  if (choicesOnly && (all.length || !asked.length)) problems.push('只有選擇題的頁(choicesOnly)要有題目,而且不放「可以改」與「要你看」—— 那兩區另出一頁')
  const fyiSpec = spec.fyi ?? []
  if (fyiSpec.length && !choicesOnly) problems.push('fyi(不用選的卡片)只放在選擇題的頁(choicesOnly);檢視頁用 cards')
  if (spec.product && !choicesOnly) problems.push('product(產品的題目)只用在選擇題的頁(choicesOnly)')
  const dup = [...asked, ...all, ...fyiSpec].map((c) => c.id).filter((id, i, a) => a.indexOf(id) !== i)
  if (dup.length) problems.push(`卡片 id 重複:${dup.join('、')}`)
  const assets = new Map()
  const pictures = shotJudge(shotSource)
  const put = (file) => {
    const buf = readImage(file)
    if (!buf) { problems.push(`讀不到圖 ${file}`); return null }
    const src = `${REVIEW_IMAGE_DIR}/${createHash('sha256').update(buf).digest('hex')}.png`
    assets.set(src, buf)
    return { src, buf }
  }
  const touched = {}
  // 標準圖那一區不驗範例:圖就是那個標準圖場景本身
  const place = (c, i0, all0, baseline = false) => ({ ...c, shots: (c.shots ?? []).flatMap((s, i) => {
    const example = baseline ? {} : spec.product ? (s.screen ? { label: s.screen } : { problem: '沒寫拍的是哪個產品畫面(screen)' }) : exampleOf(stories, s.story)
    if (example.problem) problems.push(`「${c.id}」第 ${i + 1} 組圖:${example.problem}`)
    const after = put(s.after)
    const before = s.before ? put(s.before) : undefined
    if (!after || before === null) return []
    for (const [side, image] of [['before', before], ['after', after]]) if (image) problems.push(...pictures.picture({ bytes: image.buf, story: s.story, screen: s.screen, side, choices: choicesOnly, adapted: s.adapted, against: c.against, said: [s.caption, side === 'before' ? s.beforeLabel : s.afterLabel, s.adapted].filter(Boolean).join(' ') }).map((p) => `「${c.id}」第 ${i + 1} 組圖的${side === 'before' ? '左邊(改之前)' : '右邊(改之後)'}:${p}`))
    const file = `${c.id}-${i + 1}`
    const d = before ? pngDiffOf(before.buf, after.buf) : null
    // 產品的題目是同一處 1:1 裁的兩張,差別可以只是整片底色淡一階(pixelmatch 的容許值看不出來)→ 改比每個像素的值
    const faint = () => spec.product === true && !PngImage.sync.read(before.buf).data.equals(PngImage.sync.read(after.buf).data)
    touched[file] = before ? d.verdict === 'dimension-mismatch' || d.verdict === 'content-change' || d.diffPixels > 0 || faint() : null
    if (touched[file] === false) problems.push(`卡片「${c.id}」第 ${i + 1} 組圖前後一樣 —— 不放`)
    return [{ file, caption: s.caption, example: s.adapted && example.label ? `${example.label}，${s.adapted}` : example.label, beforeLabel: s.beforeLabel ?? (c.against ? `改之前(${c.against.label})` : undefined), afterLabel: s.afterLabel, pick: s.pick, screen: spec.product ? s.screen : undefined, width: s.width, after: { src: after.src }, ...(before ? { before: { src: before.src } } : {}) }]
  }) })
  // 「現在」寫的樣子與操作,要有還沒改的那一版的圖或操作紀錄;runs 印給核對的人逐句對
  const evidence = []
  for (const c of [...asked, ...all, ...fyiSpec]) {
    const lefts = (c.shots ?? []).filter((s) => s.before)
    const texts = [c.now, ...lefts.flatMap((s) => [s.beforeLabel, s.caption]), ...(asked.includes(c) && lefts.length ? [c.title] : [])]
    // 這一版才有的東西,「現在」寫「沒有這個」就好;講到操作、或寫了跟上一版比出什麼的,照樣要依據
    const claims = lefts.length || (c.nowFrom ?? []).length || c.compared || operationsIn(c.now).length
    const { problems: missing, runs } = !claims ? { problems: [], runs: [] } : pictures.now({ texts, befores: lefts.map((s) => readImage(s.before)).filter(Boolean), from: c.nowFrom ?? [], choices: choicesOnly, screen: Boolean(spec.product) })
    problems.push(...missing.map((p) => `「${c.id}」${p}`))
    if (runs.length) evidence.push({ id: c.id, texts: texts.filter(Boolean), runs })
    if (!choicesOnly) problems.push(...pictures.origin({ hasBefore: lefts.length > 0, from: c.nowFrom, against: c.against }).map((p) => `「${c.id}」${p}`))
    const none = c.noFigure && !(c.shots ?? []).length ? noFigureProblem([c.title, c.now, c.suggest, ...(c.list ?? [])].filter(Boolean).join(' '), c.noFigure) : null
    if (none) problems.push(`「${c.id}」${none}`)
  }
  for (const c of [...asked, ...all, ...fyiSpec]) if (c.against && !(String(c.against.label ?? '').trim() && /^[0-9a-f]{7,40}$/.test(c.against.commit ?? ''))) problems.push(`「${c.id}」的 against 要有 label(跟哪一份比,一句白話)與 commit(拍那張圖的提交)`)
  for (const c of [...asked, ...all, ...fyiSpec]) if (c.against && (c.shots ?? []).some((s) => String(s.beforeLabel ?? '').includes('上一版'))) problems.push(`「${c.id}」寫了 against(不是上一版),左邊圖的標籤 beforeLabel 又寫「上一版」—— 兩句對不上,拿掉 beforeLabel 就會照 against 寫`)
  if (choicesOnly) problems.push(...[...asked, ...fyiSpec].filter((c) => c.against).map((c) => `「${c.id}」選擇題的頁不用 against:左邊寫的是「現在」,不說是上一版`))
  const decisions = asked.map((d) => place(d))
  const fyi = fyiSpec.map((c) => place(c))
  problems.push(...[...asked, ...fyiSpec].filter((d) => spec.product && !(d.source ?? []).length).map((d) => `產品的題目「${d.id}」沒寫出處(source)`))
  problems.push(...asked.filter((d) => !spec.product && !BACKLOG_REF.test(cardBacklogId(d))).map((d) => `決策題「${d.id}」沒寫是哪一項待辦 —— id 用 BL-###,或另寫 backlog(清點靠它認出使用者答過沒有)`))
  problems.push(...asked.filter((d) => !(d.shots ?? []).length && !d.noFigure).map((d) => `決策題「${d.id}」沒有圖也沒寫為什麼沒有(noFigure)`))
  const approve = (spec.approve ?? []).map((c, i, a) => place(c, i, a, true))
  const cards = (spec.cards ?? []).map((c) => place(c))
  const byId = new Map(items.map((i) => [i.id, i]))
  if (spec.alsoApprove?.length) problems.push('alsoApprove 不收了:外觀沒變、只有說明字變的標準圖由 AI 自己換,不放上頁、也不順便問')
  for (const c of spec.approve ?? []) {
    if (!(c.baseline ?? []).length) problems.push(`「請你說可以改」的「${c.id}」沒寫是哪幾張標準圖(baseline: [檔名])`)
    for (const file of c.baseline ?? []) { const v = judge.baseline(file); if (!v.show) problems.push(`「請你說可以改」的「${c.id}」:${v.detail}`) }
  }
  for (const c of all) {
    const basis = basisList(c.basis)
    if (!basis.length) problems.push(`卡片「${c.id}」沒寫依據(basis):user 原話、上一版就有的規則,或寫明是推的`)
    for (const b of basis) { const why = judge.basis(b, [...(c.items ?? []).map((id) => byId.get(id)).filter(Boolean), ...(c.baseline ?? []).map((file) => ({ id: file, candidates: [{ type: 'baseline', path: file }] }))]); if (why) problems.push(`卡片「${c.id}」:${why}`) }
    if ((c.shots ?? []).length && c.shots.every((s) => !s.before) && !c.compared && (c.items ?? []).some((id) => byId.has(id) && judge.existed(byId.get(id)))) {
      problems.push(`卡片「${c.id}」只有這一版的圖,可是元件上一版就有 —— 放改之前的圖,或在 compared 寫跟上一版同一個元件比出什麼(有哪些線、間距、顏色也變了)`)
    }
  }
  const coverage = choicesOnly ? { left: [], problems: [] } : cardCoverage(items, all, spec.left, judge)
  problems.push(...coverage.problems)
  const html = renderCards({ heading: spec.heading ?? `${version} 請你看`, version, base, head, repo, decisions, decisionsPending: spec.decisionsPending === true, approve, cards, textOnlyCount: coverage.left.length, operate: spec.operate ?? [], notes: spec.notes ?? [], choicesOnly, lead: spec.lead ?? '', replyExample: spec.replyExample, askText: spec.askText ?? '', footNote: spec.footNote ?? '', fyi, fyiHeading: spec.fyiHeading ?? '' })
  const placed = [...decisions, ...fyi, ...approve, ...cards]
  const ids = placed.map((c) => c.id)
  const figures = Object.fromEntries(placed.map((c) => {
    const pairs = c.shots.filter((s) => s.before).map((s) => s.file)
    return [c.id, { measured: pairs, shown: pairs, refs: [], none: pairs.length ? null : `沒有圖:${c.noFigure ?? c.noBefore ?? '那時還沒有這個'}` }]
  }))
  const cardState = Object.fromEntries(placed.map((c) => [c.id, { touched: c.shots.some((s) => touched[s.file] !== false), isNew: c.shots.every((s) => !s.before) }]))
  // 頁上每一張圖從哪裡拍的(寫進 manifest,核對的人對得到)
  const shotOf = Object.fromEntries([...assets].map(([src, buf]) => [src, pictures.find(buf)]).filter(([, r]) => r).map(([src, r]) => [src, recordLine(r)]))
  return { html, assets, coverage, problems, evidence, manifest: { head, ids, look: Object.keys(figures), figures, cards: cardState, sameMachine, shots: shotOf, skeletonDigest: skeletonDigest(html) } }
}
/** 範例檔(會改到範例長相的檔):範例本身、範例共用的小零件、展示站的設定。 */
const EXAMPLE_FILE = /\.stories\.[jt]sx?$|(?:^|\/)stories-helpers\/|^(?:\.storybook|packages\/storybook-config|apps\/template\/\.storybook)\//
/**
 * 拍圖紀錄的提交在哪一版、那一版另外改了哪些檔(lib/review-shots.mjs shotJudge 的 builds)。
 * base = 上一個發布版、head = 這一頁的提交(都是完整 sha);改了哪些檔 = 分支自己改的 + 建置當時沒提交的,只算進得了建置的檔。
 */
export function shotBuilds({ base, head, git, tryGit }) {
  const lines = (...a) => git(a).split('\n').filter(Boolean)
  const memo = (fn) => { const seen = new Map(); return (key) => { if (!seen.has(key)) seen.set(key, fn(key)); return seen.get(key) } }
  const whereIs = memo((commit) => {
    if (!tryGit(['cat-file', '-e', `${commit}^{commit}`])) return null
    if (commit === base) return 'last'
    if (commit === head) return 'head'
    if (!tryGit(['merge-base', '--is-ancestor', commit, head])) return 'trial'
    return renderingChanges(lines('-c', 'core.quotePath=false', 'diff', '--name-only', commit, head)).length ? 'earlier' : 'head'
  })
  const branchChanges = memo((commit) => (whereIs(commit) === 'trial' ? lines('-c', 'core.quotePath=false', 'diff', '--name-only', git(['merge-base', head, commit]).trim(), commit) : []))
  const treeOf = memo((commit) => { const files = new Set(lines('-c', 'core.quotePath=false', 'ls-tree', '-r', '--name-only', commit)); return { has: (p) => files.has(p), read: memo((p) => git(['show', `${commit}:${p}`])) } })
  const uses = (r, file) => /^(?:\.storybook|packages\/storybook-config|apps\/template\/\.storybook)\//.test(file) || createImportReach(treeOf(r.commit), (p) => p === file)(r.storyFile).reaches
  return {
    where: (r) => whereIs(r.commit),
    edits: (r) => {
      const changed = [...new Set([...branchChanges(r.commit), ...renderingChanges(r.dirty ?? [])])].filter((p) => renderingChanges([p]).length)
      const example = changed.filter((p) => EXAMPLE_FILE.test(p))
      return { own: example.includes(r.storyFile), others: example.filter((p) => p !== r.storyFile && uses(r, p)), parts: changed.filter((p) => !EXAMPLE_FILE.test(p)) }
    },
  }
}
/** 逐項頁補充的圖(--images)跟卡片走同一條:寫 story,拿拍圖紀錄對。回 problems。 */
export function extraImageProblems(images, { readImage, stories, shots }) {
  const { picture } = shotJudge(shots)
  return Object.entries(images).flatMap(([id, list]) => list.flatMap((im, i) => {
    const at = `「${id}」補充的第 ${i + 1} 張圖`
    const bytes = readImage(im.src)
    if (!bytes) return [`${at}讀不到 ${im.src}`]
    const example = exampleOf(stories, im.story)
    return [...(example.problem ? [example.problem] : []), ...picture({ bytes, story: im.story, side: im.before ? 'before' : 'after', adapted: im.adapted, said: [im.caption, im.adapted].filter(Boolean).join(' ') })].map((p) => `${at}:${p}`)
  }))
}
/**
 * 卡片頁驗頁(版型共用的檢查 —— 標記、深色、手機、白話、圖檔 —— 在 review-page-guard.mjs pageProblems)。下面量的是字面形狀,綠燈只代表形狀對、不代表內容對:
 * - 每張卡「現在」「改成」都有字,而且說得出在哪裡看;
 * - 圖真的有變:manifest.cards[id].touched(buildCards 比過前後圖寫的),新增的卡 isNew;
 * - 同一張圖只出現一次(數 <img src>);
 * - 正文(標題 + 現在 + 改成 + 為什麼,不含標籤字、圖說與出處)≤ CARD_BODY_MAX 字;「量到」那一行 ≤ CARD_MEASURED_MAX 字。
 */
export function cardProblems(html, manifest) {
  const out = []
  const seen = new Map()
  const inner = (s) => String(s ?? '').replace(/<strong>[^<]*<\/strong>/g, '').replace(/<[^>]+>/g, '').replace(/\s+/g, '')
  for (const sec of String(html).split('<section data-review-item="').slice(1).map((s) => s.slice(0, s.indexOf('</section>'))).filter((s) => /^[^"]*" data-card(?: data-decision(?: data-choice)?)?>/.test(s))) {
    const id = sec.slice(0, sec.indexOf('"'))
    const choice = /^[^"]*" data-card data-decision data-choice>/.test(sec)
    const decision = choice || /^[^"]*" data-card data-decision>/.test(sec)
    const part = (cls) => inner(new RegExp(`<div class="${cls}">([\\s\\S]*?)</div>`).exec(sec)?.[1])
    const title = inner(/<h3>([\s\S]*?)<\/h3>/.exec(sec)?.[1])
    if (!choice && (!part('now') || !part('change'))) out.push(`「${id}」要寫「現在」和「改成」`)
    if (choice && !part('suggest')) out.push(`選擇題「${id}」要寫一句「建議」`)
    if (!sec.includes('在哪裡看：') && !decision) out.push(`「${id}」沒寫在哪裡看`)
    if (decision && !choice && (!part('suggest') || !part('ask'))) out.push(`決策題「${id}」要寫「建議」和「要你回」`)
    const max = decision ? CARD_DECISION_MAX : CARD_BODY_MAX
    const length = [...`${title}${part('now')}${part('change')}${part('why')}${choice ? part('suggest') : ''}`].length
    if (length > max) out.push(`「${id}」正文 ${length} 字 > ${max}`)
    const measured = [...part('measured hint')].length
    if (measured > CARD_MEASURED_MAX) out.push(`「${id}」「量到」那一行 ${measured} 字 > ${CARD_MEASURED_MAX}`)
    for (const m of sec.matchAll(/<img src="([^"]+)"/g)) seen.set(m[1], (seen.get(m[1]) ?? 0) + 1)
    const m = manifest?.cards?.[id]
    if (!m) out.push(`manifest 沒有「${id}」`)
    else if (m.touched !== true && !m.isNew) out.push(`「${id}」的圖前後一樣(touched ${m.touched})—— 不放`)
  }
  for (const [src, n] of seen) if (n > 1) out.push(`同一張圖 ${src} 出現 ${n} 次`)
  return out
}

/**
 * 產生頁面(純函式)。回 { html, ids, skeletonDigest, manifest } —— html 的標記已帶 digest;manifest = 驗頁要的部分(CLI 另補 base / version / pageSha256)。
 * figures / sameMachine = pageFigures 的結果;沒給 → 每一項寫「沒有圖:…」、manifest.sameMachine = null(驗頁紅:量不到不當成沒有)。
 * decisionsOnly = 只出決策題的決策頁(--decisions-only):不放「要你看」與「已定案」兩區,頁首照實寫「要你看的另出一頁」,
 * 免得版本中途先問決策時,頁上的「要你看:沒有」被讀成這一版沒有要看的(2026-12-12,0.1.0-beta.162 第一份決策頁)。
 */
export function renderPage({ version, base, head, repo, items, decisions, settled = [], preview, images = {}, figures = null, sameMachine = null, decisionsOnly = false, follows = [] }) {
  if (decisionsOnly) { items = []; settled = [] }
  const ids = [...items.map((i) => i.id), ...decisions.map((d) => d.id)]
  // 圖只能經產生器放進骨架(ai-note 不准放圖):只收給看項目的 id,其餘一律拒絕
  const stray = Object.keys(images).filter((id) => !ids.includes(id))
  if (stray.length) throw new Error(`--images 有不在給看集合的項目:${stray.join('、')}`)
  const fig = figures ?? pageFigures(items, { sameMachine: null }).figures
  const figs = (id) => (images[id] ?? []).map((im) => `<figure><img src="${esc(im.src)}" alt="${esc(im.caption ?? '')}"${Number.isFinite(im.width) && im.width > 0 ? ` width="${Math.round(im.width)}"` : ''} style="max-width:100%"><figcaption>${esc(im.caption ?? '')}</figcaption></figure>`).join('\n')
  const titleOfItem = (item) => { const t = (item?.rows ?? []).map((r) => plainTitleOf(r.entry)?.title).filter(Boolean); return t.length ? t.join('、') : '這項改動(改動清單沒寫標題)' }
  const byId = new Map(items.map((i) => [i.id, i]))
  const look = items.map((item) => {
    const es = (item.rows ?? []).map((r) => r.entry ?? {})
    const backlog = [...new Set(es.flatMap((e) => e.backlog ?? []))]
    const titled = es.map(plainTitleOf).filter(Boolean)
    const title = titled.map((x) => x.title)
    const specs = [...new Set(es.map((e) => e.spec).filter(Boolean))]
    const where = [...new Set(item.candidates.map(plainWhere))]
    const src = item.candidates.map((c) => (c.type === 'spec' ? `改到的檔:${c.path}「${c.section.replace(/^#+\s*/, '')}」` : `改到的檔:${c.path}`))
    if (specs.length) src.push(`規格出處:${specs.join('、')}`)
    if (backlog.length) src.push(`待辦編號:${backlog.join('、')}`)
    for (const x of titled) if (x.id) src.push(`識別碼:${x.id}`)
    src.push(`項目編號:${item.id}`, ...item.reasons.map((r) => `機器判斷:${r}`))
    const shots = measuredFigures(fig[item.id], sameMachine, src, (id) => titleOfItem(byId.get(id)))
    return `<section ${'data-review-item'}="${esc(item.id)}">
<h3>${esc(title.length ? title.join('、') : '這項改動(改動清單沒寫標題)')}</h3>
<dl>
<dt>改在哪裡</dt><dd>${where.map(esc).join('<br>')}</dd>
<dt>為什麼改</dt><dd>${es.length ? es.map((e) => esc(e.note ?? e.do ?? e.reason ?? '')).join('<br>') : '改動清單沒有登記這一項'}</dd>
<dt>為什麼要你看</dt><dd>${esc(plainWhy(item))}</dd>
</dl>
${shots}
${figs(item.id)}
${note(item.id, '改之前是什麼樣子、改之後是什麼樣子;有圖的話寫量到的數字對照規則(自己推的加註【AI 推導】)')}
${sourceBlock(src)}
</section>`
  }).join('\n')
  // BL-540:檢視頁與決策頁都放待辦正本全部的待決題(不限這一版),每題標目標版本(targetVersion,decisionsByVersion 帶;
  // 沒帶 = 舊呼叫端,不標)。每題的出處段寫它代表的改動改的規格(specs,帳本條目 spec 欄)。
  const versionLabel = (d) => d.targetVersion === version
    ? `<dd data-decision-version="this">${esc(version)}(這一版)</dd>`
    : d.targetVersion
      ? `<dd data-decision-version="other">${esc(d.targetVersion)} —— 不是 ${esc(version)} 這一版要確認的題目</dd>`
      : `<dd data-decision-version="unplanned">沒標目標版本(待辦排程欄沒寫「排 版號」)—— 不知道是不是 ${esc(version)} 這一版的</dd>`
  const decide = decisions.map((d) => `<section ${'data-review-item'}="${esc(d.id)}">
<h3>${esc(d.title)}</h3>
${note(d.id, '畫面上現在是什麼問題(class="now")、改成什麼樣子(class="change")、為什麼不用你選(class="why")、要你回什麼(class="ask",必填);先過四道篩:答案推得出來的不當選擇題')}
${figs(d.id)}
<dl><dt>你說過的話</dt><dd>${(d.source ?? []).map((s) => `${esc(s.date)}「<span data-user-quote>${esc(s.quote)}</span>」`).join('<br>') || '(待辦裡沒有記到原話)'}</dd>${'targetVersion' in d
    ? `<dt>目標版本</dt>${versionLabel(d)}`
    : ''}</dl>
${sourceBlock([`待辦編號:${d.id}(${backlogKindLabel(d)})`, ...(d.specs?.length ? [`它改的規格:${d.specs.join('、')}`] : [])])}
</section>`).join('\n')
  // 已定案、下一版做:每項一行 = 標題 + user 原話逐字 + 預定版(待辦排程欄的「排 版號」,scheduledVersionLabel;沒寫照實寫);編號進出處
  const done = settled.map((d) => {
    const answer = userAnswer(d)
    const target = scheduledVersionLabel(d)
    return `<li data-settled-item="${esc(d.id)}">${esc(d.title)} —— 你 ${esc(answer?.date ?? '')} 說「<span data-user-quote>${esc(answer?.quote ?? '')}</span>」—— 預定在 ${esc(target ?? '(待辦排程欄沒寫哪一版)')} 做${sourceBlock([`待辦編號:${d.id}`])}</li>`
  }).join('\n')
  const empty = !items.length && !decisions.length
  const draft = `<!DOCTYPE html>
<html lang="zh-Hant"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="ds-review-page" content="${REVIEW_PAGE_FORMAT};repo=${esc(repo)};head=${esc(head)};digest=">
<title>${esc(version)} ${decisionsOnly ? '決策頁' : '檢視頁'}</title>
<meta name="claude:search" content="${decisionsOnly
    ? '設計系統一個版本的決策頁:每一題列出使用者說過的話、幾個選項的前後對照截圖與量到的數字,以及建議選哪一個。看完圖回覆選項即可。單欄文件版面,手機也能讀。'
    : '設計系統一個版本的檢視頁:列出這一版要使用者決定的題目與要用眼睛確認的畫面改動,每項附前後對照截圖、量到的數字與出處。單欄文件版面,手機也能讀。'}">
<style>${PAGE_STYLE}</style>
</head><body>
<h1>${esc(version)} ${decisionsOnly ? '決策頁' : '檢視頁'}</h1>
${decisionsOnly
    ? `<p>這一頁只放要你決定的事。每題先寫要你決定什麼,再放改前改後的圖。這一版要你看的畫面改動另外一頁給你。</p>`
    : `<p>這一頁放這一版(和上一版 ${esc(base)} 相比)需要你用眼睛看一下的改動,與待辦裡還沒定的題目(每題標目標版本,${esc(version)} 這一版的排在前面)。不用給你看的,機器已經先濾掉。</p>`}
${preview ? `<p><a href="${esc(preview)}">打開預覽站</a></p>` : ''}
${followsBlock(follows)}
<h2>要你決定</h2>
${decide || '<p>沒有。</p>'}
${decisionsOnly ? '' : `<h2>要你看</h2>\n${look || '<p>沒有。</p>'}`}
${done ? `<h2>已定案、下一版做</h2>\n<p>這一版的相關改動不再列進「要你看」:你已經答過,改由下列待辦在下一版做。</p>\n<ul>\n${done}\n</ul>` : ''}
${empty && !decisionsOnly ? '<p>這一版沒有要你看或決定的項目;看過預覽站沒問題,說「發版」即可。</p>' : ''}
${sourceBlock(decisionsOnly
    ? [`程式版本:${head.slice(0, 12)}`, '題目來源:node scripts/generators/backlog.mjs --decisions(待辦正本裡還沒定的決策題)', '產生這一頁的程式:scripts/gates/static/user-review-page.mjs --decisions-only']
    : [`比較範圍:${base} → ${head.slice(0, 12)}`, `預覽站:${preview || '(沒給)'}`, '產生這一頁的程式:scripts/gates/static/user-review-page.mjs(從差異算出,只放排除理由驗不過或沒寫的項目)',
      `要你決定:待辦正本全部的待決題,每題標目標版本(這一版帳本條目 reviewPage asked 指到的 = 這一版;其餘照待辦排程欄的「排 版號」);${esc(version)} 這一版 ${decisions.filter((d) => d.targetVersion === version).length} 題、沒標目標版本 ${decisions.filter((d) => d.targetVersion === null).length} 題、別版 ${decisions.filter((d) => d.targetVersion && d.targetVersion !== version).length} 題`])}
</body></html>
`
  const digest = skeletonDigest(draft)
  const html = draft.replace(';digest=">', `;digest=${digest}">`)
  const lookFigures = Object.fromEntries(items.map((i) => [i.id, { measured: fig[i.id]?.measured ?? [], shown: (fig[i.id]?.shots ?? []).map((s) => s.file), refs: (fig[i.id]?.refs ?? []).map((r) => r.file), none: fig[i.id]?.none ?? null, staticMiss: fig[i.id]?.staticMiss ?? null }]))
  // 圖檔(頁面旁的 img/<內容 sha256>.png):同一份內容只一個檔
  const assets = new Map()
  for (const i of items) for (const s of fig[i.id]?.shots ?? []) for (const a of [s.before, s.after]) if (a?.src && a.bytes) assets.set(a.src, a.bytes)
  return { html, ids, skeletonDigest: digest, assets, manifest: { head, ids, look: items.map((i) => i.id), figures: lookFigures, sameMachine, skeletonDigest: digest } }
}

// ── git / 執行面 ─────────────────────────────────────────────────────────────────
const git = (args) => spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
function mustGit(args, what) {
  const r = git(args)
  if (r.status !== 0) throw new Error(`${what} 失敗(git ${args.join(' ')}):${String(r.stderr).trim().slice(0, 200)}`)
  return r.stdout
}
const showAt = (ref) => (path) => {
  const r = git(['show', `${ref}:${path}`])
  return r.status === 0 ? r.stdout : null
}
export function buildContext({ base, head, sameMachineDir = null, backlogFile = null }) {
  let shots = null
  let commitsInRange = null
  // --backlog=<檔>:合回前試算(待辦草稿套上去之後的那份,不動 repo 裡的正本;同 --ledger);預設讀 head 那一份
  const backlogDoc = JSON.parse((backlogFile ? readFileSync(backlogFile, 'utf8') : showAt(head)(BACKLOG_PATH)) ?? 'null')
  if (!backlogDoc?.items?.length) throw new Error(`${head}:${BACKLOG_PATH} 讀不到待辦(量不到不當成沒有)`)
  return {
    readBase: showAt(base),
    readHead: showAt(head),
    // head 那份檔的位元組 sha256(參考圖 seen 比內容雜湊;showAt 是 utf8 字串,讀不出二進位)
    blobSha256: (path) => {
      const r = spawnSync('git', ['cat-file', 'blob', `${head}:${path}`], { cwd: ROOT, maxBuffer: 256 * 1024 * 1024 })
      return r.status === 0 ? createHash('sha256').update(r.stdout).digest('hex') : null
    },
    backlog: new Map(backlogDoc.items.map((i) => [i.id, i])),
    backlogDoc,
    commitsTouching: (path) => mustGit(['log', '--no-merges', '--date=format:%Y-%m-%dT%H:%M', '--format=%H%x00%cd%x00%B%x1e', `${base}..${head}`, '--', path], 'commit 歸因')
      .split('\x1e').map((s) => s.trim()).filter(Boolean).map((s) => { const [sha, date, message = ''] = s.split('\0'); return { sha, date, message } }),
    // 起點之後改到元件程式的提交說明(合併提交只算它自己改的檔)
    codeCommits: () => componentCommits(mustGit(['-c', 'core.quotePath=false', 'log', '-c', '--no-renames', '--name-only', '--format=%x1e%B%x00', `${base}..${head}`], '起點之後的提交')),
    baseCommit: mustGit(['rev-parse', `${base}^{commit}`], 'base commit').trim(),
    headCommit: mustGit(['rev-parse', `${head}^{commit}`], 'head commit').trim(),
    sameMachine: sameMachineDir ? loadSameMachine(sameMachineDir) : null,
    // 量測那一份與 head 之間改到、會進建置的檔;commit 不在這個 repo → null(量不到)
    renderingChangesBetween: (from, to) => {
      const r = git(['diff', '--name-only', '--no-renames', '-z', from, to, '--'])
      return r.status === 0 ? renderingChanges(r.stdout.split('\0').filter(Boolean)) : null
    },
    shots: loadShots,
    extraShots,
    diffShot: makeShotDiffer(),
    touchShot: makeTouchDiffer(),
    pictureCommits: () => (commitsInRange ??= pictureCommits(ROOT, base, head)),
    // 那個目錄匯出的元件名(head 那一份,範例檔不算)
    exportedNames: (dir) => splitNulPaths(mustGit(['ls-tree', '-r', '-z', '--name-only', head, '--', `${dir}/`], '元件目錄的檔'))
      .filter((p) => p.endsWith('.tsx') && !STORY.test(p)).flatMap((p) => componentExports(showAt(head)(p) ?? '')),
    // 用到說明文字樣式名的元件程式檔(head 那一份;範例檔、說明頁排版模組、說明文件不算)
    styleUsers: (names) => {
      const listed = git(['grep', '-l', '-z', '-e', 'document-', head, '--', `${PKG}/src`])
      if (listed.status > 1) return null
      const word = names.length ? new RegExp(`(?<![\\w-])(?:${names.map(escapeRe).join('|')})(?![\\w-])`) : /$^/
      return listed.stdout.split('\0').filter(Boolean).map((x) => x.slice(x.indexOf(':') + 1))
        .filter((f) => /\.(tsx?|css)$/.test(f) && !STORY.test(f) && !/\/stories-helpers\//.test(f) && word.test(stripComments(showAt(head)(f) ?? '', { css: /\.css$/.test(f), jsx: hasJsx(f) })))
    },
    changedStories: new Set(mustGit(['diff', '--name-only', '--no-renames', '-z', base, head, '--'], '差異').split('\0').filter((p) => STORY.test(p))),
  }
  // curated 場景 ↔ 元件目錄 / 範例檔(只在要驗 imperceptible 時才讀;title 對照與 visual-baseline-diff-report.mjs 同一支)
  function loadShots() {
    if (!shots) shots = shotMapAt(head)
    return shots.curated
  }
  // 量測補拍的場景(那份量測自己記的 extras:{ 檔名: story id }),對應方式與 curated 同一支
  function extraShots(record) {
    if (!shots) shots = shotMapAt(head)
    return Object.entries(record.extras ?? {}).map(([file, id]) => ({ ...shots.shot({ file, id }), extra: true }))
  }
}

/** curated 場景 ↔ 元件目錄 / 範例檔(title 對照與 visual-baseline-diff-report.mjs 同一支)。 */
function shotMapAt(head) {
  const scenarios = JSON.parse(showAt(head)('scripts/data/visual-assertions.json') ?? 'null')?.scenarios
  if (!Array.isArray(scenarios)) throw new Error(`${head}:scripts/data/visual-assertions.json 讀不到(量不到不當成沒有)`)
  const storyPaths = splitNulPaths(mustGit(['ls-tree', '-r', '-z', '--name-only', head, '--', `${PKG}/src`], 'story 清單')).filter((p) => /\.stories\.tsx$/.test(p))
  const files = storyPaths.map((p) => ({ path: p, source: showAt(head)(p) ?? '' }))
  const dirIndex = buildStoryTitleIndex(files)
  // 同一支 title 解析,值換成檔路徑(buildStoryTitleIndex 單檔呼叫拿到該檔的 slug)
  const fileIndex = new Map(files.flatMap((f) => [...buildStoryTitleIndex([f]).keys()].map((slug) => [slug, f.path])))
  const shot = (x) => ({ file: x.file, id: x.id, dir: componentDirForStoryId(x.id, dirIndex), story: componentDirForStoryId(x.id, fileIndex) })
  return { curated: scenarios.map(shot), shot }
}

export function run({ base = null, head = 'HEAD', ledgerFile = null, backlogFile = null, sameMachineDir = null } = {}) {
  const headSha = mustGit(['rev-parse', head], 'head').trim()
  const baseRef = base ?? lastReleaseTag(headSha)
  if (!baseRef) throw new Error('找不到上一個發布的 tag(v*)—— CI 要 fetch-depth: 0 帶 tag;沒比到不是通過')
  const changedFiles = mustGit(['diff', '--name-only', '--no-renames', '-z', baseRef, headSha, '--'], '差異').split('\0').filter(Boolean)
  // --ledger=<檔>:合回前試算(把帳本草稿寫在別處,不動 repo 裡的帳本);預設讀 head 那一份
  const ledgerText = ledgerFile ? readFileSync(ledgerFile, 'utf8') : showAt(headSha)(LEDGER_REPO_PATH)
  if (ledgerText === null) throw new Error(`${LEDGER_REPO_PATH} 讀不到`)
  const ledger = JSON.parse(ledgerText)
  const pkgVersion = JSON.parse(showAt(headSha)(`${PKG}/package.json`)).version
  const baseVersion = (lastReleaseTag(baseRef) ?? baseRef).replace(/^v/, '')
  const { version } = resolveCurrentVersion({ ledger, baseVersion, pkgVersion })
  const section = ledger.releases[version] ?? {}
  const rows = sectionEntries(section, version)
  const ctx = buildContext({ base: baseRef, head: headSha, sameMachineDir, backlogFile })
  const candidates = computeCandidates({ changedFiles, readBase: ctx.readBase, readHead: ctx.readHead })
  const baseTag = lastReleaseTag(baseRef)
  const carried = carriedRows({
    rows, codeCommits: ctx.codeCommits(), baseCommit: ctx.baseCommit, releaseCommit: baseTag && mustGit(['rev-parse', `${baseTag}^{commit}`], 'base tag').trim(),
    baseRows: sectionEntries(JSON.parse(ctx.readBase(LEDGER_REPO_PATH) ?? 'null')?.releases?.[version] ?? {}, version),
  })
  const result = classify({ candidates, rows, ctx, carried })
  // BL-540:待辦正本全部的待決題,每題標目標版本(decisionsByVersion)。頁面放全部(allDecisions);發版閘(--json 的 decisions)
  // 算目標是這一版的 + 沒標的,別版的(otherDecisions)不算
  const byVersion = decisionsByVersion(decisionCandidates(ctx.backlogDoc), { version, asked: result.asked })
  const allDecisions = byVersion.tagged
  const decisions = [...byVersion.thisVersion, ...byVersion.unplanned]
  const otherDecisions = byVersion.otherVersions
  const settled = result.settled.map((id) => ctx.backlog.get(id)).filter(Boolean)
  return { base: baseRef, head: headSha, version, ledger, section, rows, carried, ...result, settled, decisions, otherDecisions, allDecisions, ctx }
}

/**
 * --page --cards=<json>:寫卡片頁、圖檔、manifest,與 <頁面>.left.json(沒放上卡片的每一項與理由)。
 * 決策題先過各台清點(askedBefore,跟另外兩種頁同一道);有任何問題就印出來、一個檔都不寫、回 false —— 照寫的話,擋不住的那幾類會被拿去發布。
 */
/** 拍圖紀錄(shots.json,一份或好幾份)+ 每一筆在哪一版;沒寫 = 查不出圖從哪裡拍的(判定那邊擋)。 */
function shotSourceOf(r, records, dir) {
  const files = [records ?? []].flat().map((f) => resolve(dir, f))
  if (!files.length) return { records: null, builds: null }
  const sha = (ref) => mustGit(['rev-parse', `${ref}^{commit}`], ref).trim()
  return {
    records: mergeRecords(files.map((file) => ({ file, json: JSON.parse(readFileSync(file, 'utf8')) }))),
    builds: shotBuilds({ base: sha(r.base), head: sha(r.head), git: (a) => mustGit(a, '讀拍圖紀錄的提交'), tryGit: (a) => git(a).status === 0 }),
  }
}
/** 拿掉定案的題重發時,「已定案」只留上一份就有的那幾列:剛答完的題直接拿掉,不在同一頁補一行(SKILL「上一句的「各一行」只用在另開新頁時」)。previousHtml = null(新頁)→ 全列。 */
export const settledForPage = (settled, previousHtml = null) => (previousHtml === null ? settled : settled.filter((d) => previousHtml.includes(`data-settled-item="${esc(d.id)}"`)))
/** --removes-from / --same-url:回要寫出去的頁與 manifest 要多記的 previous;兩個都沒帶 = 原樣。只帶一個、讀不到、題目沒少、內容變了 → 丟錯(不出頁)。 */
export function asRemoval(html, { from, url, readFile = (p) => readFileSync(p, 'utf8') }) {
  if (!from && !url) return { html, extra: {} }
  if (!from || !url) throw new Error('--removes-from 與 --same-url 要一起帶')
  const before = readFile(from)
  const previous = previousPage(before, url)
  const carried = carryNotes(html, before)
  const problems = removalProblems(carried, previous, url)
  if (problems.length) throw new Error(`不能用同一個網址重發:${problems.join(';')}。改發成新的一頁(拿掉這兩個參數)`)
  return { html: carried, extra: { previous } }
}
function writeCardPage(r, cardsFile, out, { asks, single, manifest = manifestFile(), removal = {} }) {
  const spec = JSON.parse(readFileSync(cardsFile, 'utf8'))
  const readImage = (f) => { const file = resolve(dirname(cardsFile), f); return existsSync(file) ? readFileSync(file) : null }
  const index = spec.storybook ? join(resolve(dirname(cardsFile), spec.storybook), 'index.json') : null
  const stories = index && existsSync(index) ? JSON.parse(readFileSync(index, 'utf8')).entries : null
  const page = buildCards({ spec, readImage, stories, items: r.items, version: r.version, base: r.base, head: r.head, repo: ROOT, sameMachine: { base: r.base, head: r.head }, judge: cardJudge({ ctx: r.ctx, rows: r.rows }), shots: shotSourceOf(r, spec.records, dirname(cardsFile)) })
  const problems = [...askedBefore((spec.decisions ?? []).map(cardBacklogId), { asks, single }), ...page.problems, ...cardProblems(page.html, page.manifest)]
  for (const p of problems) console.error(`✘ ${p}`)
  if (problems.length) return false
  const { html, extra } = asRemoval(page.html, removal)
  // 給沒參與做頁的人逐句對:頁上寫的現況 ↔ 還沒改的那一版真的做了什麼、看到什麼(沒看到的結果不寫在頁上)
  for (const e of page.evidence) console.log(`核對\t${e.id}\t頁上寫:${e.texts.join(' / ')}\n${e.runs.map((x) => `\t做過:${recordLine(x)}\n\t看到:${x.saw?.length ? x.saw.join('、') : '(只看那張圖)'}`).join('\n')}`)
  writeFileSync(out, html)
  for (const [src, bytes] of page.assets) { const f = join(dirname(out), src); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, bytes) }
  mkdirSync(dirname(manifest), { recursive: true })
  writeFileSync(manifest, `${JSON.stringify({ schemaVersion: 1, format: REVIEW_PAGE_FORMAT, base: r.base, version: r.version, ...page.manifest, ...extra, pageSha256: createHash('sha256').update(html).digest('hex') }, null, 2)}\n`)
  const leftFile = `${out}.left.json`
  writeFileSync(leftFile, `${JSON.stringify(page.coverage.left, null, 1)}\n`)
  console.log(`卡片頁:${out}(${page.manifest.look.length} 張卡、${Buffer.byteLength(page.html)} bytes、圖檔 ${page.assets.size} 個);給看 ${r.items.length} 項裡沒放上卡片 ${page.coverage.left.length} 項,逐項理由:${leftFile};manifest:${manifest}`)
  return true
}

function manifestFile() {
  const common = mustGit(['rev-parse', '--path-format=absolute', '--git-common-dir'], 'git-common-dir').trim()
  return join(common, MANIFEST_RELATIVE)
}

function printTable(r) {
  console.log(`檢視頁候選:${r.base} → ${r.head.slice(0, 12)}(帳本 ${r.version} 節)`)
  for (const c of r.candidates) {
    console.log(`${c.verdict === 'show' ? '給看' : '不給'}\t${c.id}`)
    for (const k of c.checks) console.log(`\t${k.ok ? '✔' : '✘'} ${k.row ?? '(沒有條目)'}:${k.detail}`)
  }
  // BL-540:每一題標目標版本,寫出它代表的改動改的規格(帳本條目 spec 欄,Sub-rule 7「每項先寫出它改的 UI/UX 規格」);
  // user 問「X 版有哪些要確認 / 決策」時只轉述目標是 X 的,轉述前照「它改的規格」這一欄過
  for (const d of r.allDecisions) console.log(`決策題\t${d.id}\t目標版本:${d.targetVersion === r.version ? `${r.version}(這一版)` : d.targetVersion ?? '沒標(待辦排程欄沒寫「排 版號」)'}\t它改的規格:${decisionSpecs(d.id, r).join('、') || '(寫不出 —— AI 自查,不轉述給 user)'}`)
  if (r.carried.size) console.log(`起點就登記好、之後沒有提交再動到,不再列的登記 ${r.carried.size} 條:${[...r.carried].map((row) => row.id).join('、')}`)
  console.log(`候選 ${r.candidates.length} 個;給看 ${r.items.length} 項(${r.candidates.filter((c) => c.verdict === 'show').length} 個候選);決策題 ${r.allDecisions.length} 項(目標是這一版 ${r.allDecisions.filter((d) => d.targetVersion === r.version).length}、沒標 ${r.allDecisions.filter((d) => d.targetVersion === null).length}、別版 ${r.otherDecisions.length};發版閘算前兩類);已定案、下一版做 ${r.settled.length} 項`)
}

/** 這一題決策題代表的改動改的規格:這次差異裡 reviewPage { skip: 'asked', backlog: id } 驗得過的條目的 spec 欄(去重)。 */
export function decisionSpecs(id, { candidates = [], rows = [] } = {}) {
  const rowIds = new Set(candidates.flatMap((c) => (c.checks ?? []).filter((k) => k.ok && k.asked === id).map((k) => k.row)))
  return [...new Set(rows.filter((row) => rowIds.has(row.id)).map((row) => row.entry?.spec).filter(Boolean))]
}

// ── selftest(兩面對照:每一種理由各成立一次、各被拿掉 / 改壞一次)──────────────────────
// 待辦類別給 user 看的中文名:決策頁出處不印類別代碼(2026-12-19 交件前核對抓到「consumer-report,askUser」原樣上頁)。
// 新類別沒列 → 印「其他類別」,不把代碼漏上頁;selftest 逐一驗每個已知類別與 askUser
/** 純函式:頁面樣式有沒有表格框線與灰底「現在」的框線(情境表要看得出格子;灰底要分得出來) */
export function pageStyleTableProblems(css) {
  const out = []
  if (!/(?:^|\})th,td\{[^}]*border:1px solid/.test(css)) out.push('頁面樣式沒有表格框線:情境表會變成擠在一起的字')
  if (!/(?:^|\})th,td\{[^}]*overflow-wrap:normal/.test(css)) out.push('表格格子沒擋掉整頁的任意斷行:手機上答案欄會被擠成一字一行')
  if (!/\.now\{[^}]*border:1px solid/.test(css)) out.push('灰底「現在」沒有框線:淺色模式下跟頁面底色分不出來')
  return out
}

export const BACKLOG_KIND_LABEL = Object.freeze({ 'user-directed': 'user 交辦', engineering: '工程', 'user-decision': '要你決定', 'consumer-report': '產品端回報' })
export function backlogKindLabel(item) {
  const kind = BACKLOG_KIND_LABEL[item?.kind] ?? '其他類別'
  return item?.askUser ? `${kind}、要問你` : kind
}

/** stories-helpers/examples/ 現在有哪幾支(自測:每一支都要歸說明排版或真實範例)。 */
const exampleHelperFiles = () => readdirSync(join(ROOT, `${PKG}/src/stories-helpers/examples`)).filter((f) => /\.tsx?$/.test(f)).map((f) => `${PKG}/src/stories-helpers/examples/${f}`)

function selftest() {
  // 夾具待辦編號用拼的:原始碼裡寫成字面 BL 編號會被 backlog.mjs --check 當成指向待辦正本的引用
  const [B1, B2, B3, B4, B5, B6, B7, B8, B9] = [901, 902, 903, 904, 905, 906, 907, 908, 909].map((n) => `BL-${n}`)
  const results = []
  const rd = (...pgs) => (src) => { for (const pg of pgs) if (pg?.assets?.has(src)) return pg.assets.get(src); return null }
  // 說明填好的頁(產生器剛產出的頁還留著提示,驗頁會紅;那一條另有自己的兩面)
  const filled = (html) => html.replace(new RegExp(`<p class="hint">${AI_NOTE_PLACEHOLDER}[^<]*</p>`, 'g'), '<p>改之前高 24、改之後高 28</p>')
  const t = (name, fn) => { try { fn(); results.push([name, true]) } catch (e) { results.push([name, false, e.message]) } }
  const eq = (a, b, msg) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg}:期望 ${JSON.stringify(b)},實得 ${JSON.stringify(a)}`) }
  const SPEC_PATH = 'packages/design-system/src/components/X/x.spec.md'
  const TSX = 'packages/design-system/src/components/X/x.tsx'
  const ANAT = 'packages/design-system/src/components/X/x.anatomy.stories.tsx'
  const PNG = 'infra/governance/baseline/visual/curated/x.png'
  const baseFiles = {
    [SPEC_PATH]: '# X\n\n## 鍵盤\n\n按 Esc 只關最內層。\n\n## 尺寸\n\n高 24。\n',
    [TSX]: 'export const a = 1 // 舊註解\n',
    [ANAT]: 'export const A = () => <p>舊說明</p>\n',
  }
  const headFiles = {
    [SPEC_PATH]: '# X\n\n## 鍵盤\n\n按 Esc 只關最內層。\n\n## 尺寸\n\n高 28。\n',
    [TSX]: 'export const a = 1 // 新註解(照 x.spec.md「鍵盤」)\n',
    [ANAT]: 'export const A = () => <p>新說明</p>\n',
  }
  const backlog = new Map([
    [B1, { id: B1, title: 'Chip 的高度', status: 'done', source: [{ date: '2026-12-07', quote: '高度改成 28 就對了', ref: '對話' },
      { date: '2026-12-08', quote: '28 看起來對了', ref: '檢視頁 https://claude.ai/artifact/x 第 2 項(10:30)' }, { date: '2026-12-08', quote: '這個高度我同意', ref: '對話(10:00)' },
      { date: '2026-12-08', quote: '圖改後沒問題', ref: '對話截圖(協調者傳的 shots/after-28.png,拍改動後的建置;10:40)' }, { date: '2026-12-08', quote: '截圖都看了', ref: '對話截圖(10:45)' },
      { date: '2026-12-08', quote: '先看過了', ref: '10:50 檢視頁 https://claude.ai/artifact/x' }],
      evidence: ['2026-12-08 檢視頁 https://claude.ai/artifact/x 第 3 項:user 不同意「高度維持 24」(10:50)'] }],
    [B2, { id: B2, status: 'done', evidence: ['2026-12-06 決定:user 回「箭頭跟旁邊主圖示同粗就沒問題」(00:12)'] }],
    [B3, { id: B3, status: 'in-progress', source: [{ quote: '高度改成 28 就對了' }] }],
    [B5, { id: B5, status: 'open', kind: 'engineering', askUser: true, title: '不能搬的列:不出把手 vs 停用把手帶原因', source: [{ date: '2026-12-06', quote: '高度改成 28 就對了', ref: '對話' }] }],
    [B6, { id: B6, status: 'open', kind: 'engineering', title: '還沒決定要不要問' }],
    [B8, { id: B8, status: 'open', kind: 'user-directed', title: '不能搬的列改成停用把手帶原因', orderReason: '排 0.1.0-beta.10', source: [{ date: '2026-12-07', quote: '可以照你建議，但是b其實也是可以在選單出現移動的選項同時 disable並在hover選原因吧？所以沒啥代價？', ref: '對話' }] }],
    [B9, { id: B9, status: 'open', kind: 'user-directed', title: '只有問句', source: [{ date: '2026-12-07', quote: '這樣會不會像壞掉？選單也要停用嗎？', ref: '對話' }] }],
    [B4, { id: B4, status: 'done', source: [{ date: '2026-12-07', quote: '高度改成 28 就對了吧？你再研究一下', ref: '對話' }, { date: '2026-12-08', quote: '28 看起來對了', ref: '檢視頁 https://claude.ai/artifact/x' }] }],
  ])
  // 同機量測夾具:200×200 白圖塗黑 n 個像素(門檻 0.5% = 200 像素)。288 個以內兩點一組、隔 16px 散開:一塊都不超過,只有百分比在動
  const img = (n, size = 200) => {
    const p = new PngImage({ width: size, height: size }), wide = Math.floor(size / 16)
    p.data.fill(255)
    for (let i = 0; i < n; i++) { const g = i >> 1, at = n <= wide * wide * 2 ? (Math.floor(g / wide) * size + (g % wide)) * 16 + (i & 1) : i; p.data.fill(0, at * 4, at * 4 + 3) }
    return PngImage.sync.write(p)
  }
  const [BASE_SHA, HEAD_SHA, OLD_SHA] = ['b', 'e', 'f'].map((ch) => ch.repeat(40))
  const rec = (commit, buf, instrument = 'i'.repeat(64)) => ({ commit, instrument, read: (f) => (f === 'x.png' ? buf : null) })
  const SHOTS = [{ file: 'x.png', id: 'design-system-components-x--a', dir: 'packages/design-system/src/components/X', story: 'packages/design-system/src/components/X/x.stories.tsx' }]
  const ctx = (over = {}) => ({
    readBase: (p) => baseFiles[p] ?? null,
    readHead: (p) => headFiles[p] ?? null,
    backlog,
    commitsTouching: () => [{ sha: 'a'.repeat(40), date: '2026-12-07T15:00', message: `箭頭線粗(${B2})` }],
    baseCommit: BASE_SHA,
    headCommit: HEAD_SHA,
    sameMachine: { records: [rec(BASE_SHA, img(0)), rec(HEAD_SHA, img(150))] },
    renderingChangesBetween: () => [],
    shots: () => SHOTS,
    extraShots: (r) => Object.entries(r.extras ?? {}).map(([file, id]) => ({ file, id, dir: 'packages/design-system/src/components/X', story: ANAT, extra: true })),
    diffShot: makeShotDiffer(),
    changedStories: new Set(),
    ...over,
  })
  const changed = [SPEC_PATH, TSX, ANAT, PNG, 'scripts/x.mjs']
  const cands = computeCandidates({ changedFiles: changed, readBase: (p) => baseFiles[p] ?? null, readHead: (p) => headFiles[p] ?? null })

  t('候選:改到的規格段落(只「尺寸」那段)、預覽看得見的檔、基準圖;腳本不算', () => {
    eq(cands.map((c) => c.id).sort(), [`baseline:${PNG}`, `file:${ANAT}`, `file:${TSX}`, `spec:${SPEC_PATH}### 尺寸`].sort(), '候選')
  })
  t('規格只改行號引用 / 空白 → 不是候選', () => {
    eq(changedSpecSections('## a\n\n見 x.tsx:12。\n', '## a\n\n見  x.tsx:18。\n'), [], '行號')
    eq(changedSpecSections('## a\n\n高 24。\n', '## a\n\n高 28。\n').length, 1, '字變了')
  })
  t('規格只改指標(hook 名、檔案路徑、路徑後的段名)→ 不是候選;刪字、沒跟路徑的段名、class、元件名、token 換了 → 是候選(BL-373 / BL-378,必修 3)', () => {
    const sec = (body) => `## a\n\n${body}\n`
    eq(changedSpecSections(sec('需引入 `useControllableState` helper + 測試'), sec('需引入 `useControllable` helper(`hooks/use-controllable.ts`) + 測試')), [], 'hook 換名、補路徑')
    eq(changedSpecSections(sec('照「三個位置」放'), sec('照 `row-suffix.spec.md`「三個位置」放')), [], '同檔段名補上檔名')
    eq(changedSpecSections(sec('見 `../Popover/popover.spec.md`「SSOT 適用範圍」'), sec('見 `../../tokens/elevation/elevation.spec.md`「擺放 › 適用範圍」')), [], '路徑連同後面的段名一起換')
    eq(changedSpecSections(sec('需引入 `useControllableState` helper'), sec('需引入 `useControllable`')).length, 1, '刪了字(helper)')
    eq(changedSpecSections(sec('照「三個位置」放'), sec('照「兩個位置」放')).length, 1, '沒跟路徑的段名')
    eq(changedSpecSections(sec('高 `h-7`'), sec('高 `h-8`')).length, 1, 'class')
    eq(changedSpecSections(sec('用 `<Button>`'), sec('用 `<IconButton>`')).length, 1, '元件名')
    eq(changedSpecSections(sec('讀 `--item-px`'), sec('讀 `--field-px`')).length, 1, 'token')
    eq(changedSpecSections(sec('見 `a.spec.md`「X」,高 24'), sec('見 `b.spec.md`「Y」,高 28')).length, 1, '換指標之外還改了數字')
  })
  t('拆檔(@split-from):跟來源檔在 tag 的同名段比;原文搬家不是候選、搬了又改是候選;來源檔搬走的段不算刪掉;涵蓋來源檔的條目跟著涵蓋;spec-restored 引新檔的行改讀來源檔(必修 3)', () => {
    const SRC = 'packages/design-system/src/patterns/x/old.spec.md'
    const NEW = 'packages/design-system/src/patterns/x/new.spec.md'
    const X_TSX = 'packages/design-system/src/patterns/x/x.tsx'
    const baseT = { [SRC]: '# 舊\n\n## 留下\n\n不動。\n\n### 搬走原樣\n\n間距 = 列的右內距。\n\n### 搬走又改\n\n高 24。\n', [X_TSX]: 'export const gap = 0\n' }
    const newBody = '# 新\n\n## 搬走原樣\n\n間距 = 列的右內距。\n\n## 搬走又改\n\n高 28。\n'
    const run = (marker) => {
      const headT = { [SRC]: '# 舊\n\n## 留下\n\n不動。\n', [NEW]: (marker ? `<!-- @split-from: ${SRC} -->\n` : '') + newBody, [X_TSX]: 'export const gap = 4 // 間距 = 列的右內距\n' }
      const c = { readBase: (p) => baseT[p] ?? null, readHead: (p) => headT[p] ?? null }
      return { c, cs: computeCandidates({ changedFiles: [SRC, NEW], ...c }) }
    }
    const names = (cs, p) => cs.filter((x) => x.path === p).map((x) => x.section.replace(/^#+\s*/, ''))
    const { c, cs } = run(true)
    eq(names(cs, NEW).includes('搬走原樣'), false, '原文搬家')
    eq(names(cs, NEW).includes('搬走又改'), true, '搬了又改')
    eq(names(cs, SRC), [], '來源檔搬走的段不算刪掉')
    eq(cs.find((x) => x.path === NEW && x.section.includes('搬走又改')).splitFrom, [SRC], '記來源')
    const moved = cs.find((x) => x.path === NEW && x.section.includes('搬走又改'))
    eq(coveringRows(moved, [{ id: 'r', kind: 'updated', entry: { paths: [SRC] } }]).length, 1, '涵蓋來源檔的條目跟著涵蓋')
    eq(coveringRows(moved, [{ id: 'r', kind: 'updated', entry: { spec: 'src/patterns/x/old.spec.md「搬走又改」' } }]).length, 1, 'spec 指來源檔的同名段也算')
    const line = (c.readHead(NEW) ?? '').split('\n').findIndex((l) => l.includes('間距 = 列的右內距')) + 1
    const rp = { skip: 'spec-restored', spec: `${NEW}:${line}`, rule: '間距 = 列的右內距' }
    const fileCand = { id: `file:${X_TSX}`, type: 'file', path: X_TSX }
    eq(verifyReason(rp, fileCand, { ...c, backlog: new Map() }).ok, true, '規則句從來源檔搬來 → 照舊')
    // 對照組:沒寫 @split-from → 原行為(新檔每段都是候選、來源檔的段算刪掉、引新檔的行指不過去)
    const ctl = run(false)
    eq(names(ctl.cs, NEW).includes('搬走原樣'), true, '對照組:沒標拆檔 → 搬家也算新段')
    eq(names(ctl.cs, SRC).length, 2, '對照組:來源檔兩段算刪掉')
    eq(verifyReason(rp, fileCand, { ...ctl.c, backlog: new Map() }).ok, false, '對照組:新檔在 tag 不存在')
  })
  const rowsWith = (rp, paths = [SPEC_PATH, TSX, ANAT, PNG]) => [{ id: '9.9.9/x', kind: 'updated', entry: { id: '9.9.9/x', paths, reviewPage: rp } }]
  const label = { [SPEC_PATH]: 'spec', [TSX]: 'tsx', [ANAT]: 'anat', [PNG]: 'png' }
  const verdicts = (rp, c = ctx()) => Object.fromEntries(classify({ candidates: cands, rows: rowsWith(rp), ctx: c }).candidates.map((x) => [label[x.path], x.verdict]))
  t('BL-465 只改路徑的三種寫法:反引號指令裡的路徑 / 檔頭 script: / 大段落逐行比 → 不是候選;路徑以外的字改了 → 是候選(兩面)', () => {
    const sec = (body) => `## a\n\n${body}\n`
    // ① 反引號指令
    eq(changedSpecSections(sec('跑 `node scripts/audit-orphan-tokens.mjs --check` 才算'), sec('跑 `node scripts/gates/static/audit-orphan-tokens.mjs --check` 才算')), [], '指令只換路徑')
    eq(changedSpecSections(sec('跑 `node scripts/a.mjs --check`'), sec('跑 `node scripts/gates/static/a.mjs --fix`')).length, 1, '對照組:換路徑又改旗標')
    eq(changedSpecSections(sec('跑 `npm run lint`'), sec('跑 `npm run lint:imports`')).length, 1, '對照組:沒有路徑的指令照比')
    eq(changedSpecSections(sec('比 `git diff origin/main`'), sec('比 `git diff origin/dev`')).length, 1, '對照組:含 / 沒副檔名的字不算路徑')
    // ② 檔頭 frontmatter 的路徑值
    const fm = (script, title = 'X') => `---\nscript: ${script}\ntitle: ${title}\n---\n\n# X\n\n正文。\n`
    eq(changedSpecSections(fm('scripts/audit-orphan-tokens.mjs'), fm('scripts/gates/static/audit-orphan-tokens.mjs')), [], 'script: 只換路徑')
    eq(changedSpecSections(fm('scripts/a.mjs'), fm('scripts/gates/static/a.mjs', 'Y')).length, 1, '對照組:換路徑又改了別的欄位')
    eq(changedSpecSections(fm('scripts/a.mjs'), fm('lint')).length, 1, '對照組:值從路徑換成非路徑')
    // ③ 大段落(字格超過 LCS 上限):逐行比
    const big = (k0, word = '說明') => sec(Array.from({ length: 700 }, (_, k) => `- 第 ${k} 條:見 \`scripts/${k0}/tool-${k}.mjs\` 的${k === 350 ? word : '說明'}文字,照它跑。`).join('\n'))
    const tokens = (t) => (t.match(POINTER_TOKEN) ?? []).length
    if (tokens(big('a')) ** 2 <= POINTER_DIFF_CELLS) throw new Error('夾具太小,沒超過 POINTER_DIFF_CELLS(測不到大段落那條路)')
    eq(changedSpecSections(big('a'), big('gates/static')), [], '大段落只換路徑')
    eq(changedSpecSections(big('a'), big('gates/static', '規定')).length, 1, '對照組:大段落換路徑又改一個字')
    eq(lineWisePointerless('a\nb\nc', 'a\nc\nb'), false, '對照組:行搬位置不是只改指標')
  })
  t('BL-465 同族:JSX 字裡的 // 與 /* 是字,不是註解;JSX 運算式裡的註解照拿掉(兩面)', () => {
    const jsxA = 'export const A = () => <p>見 https://example.com/docs 的第一段</p>\n'
    const jsxB = 'export const A = () => <p>見 https://example.com/docs 的第二段</p>\n'
    eq(stripComments(jsxA, { jsx: true }) === stripComments(jsxB, { jsx: true }), false, 'JSX 字網址後面的字改了 → 有改')
    eq(stripComments(jsxA) === stripComments(jsxB), true, '對照組:不認 JSX 字(舊行為)→ 判成只改註解')
    eq(stripComments('const A = () => <div>{/* 舊 */}<b>x</b></div> // 舊', { jsx: true }), stripComments('const A = () => <div>{/* 新 */}<b>x</b></div> // 新', { jsx: true }), 'JSX 運算式與行尾註解照拿掉')
    eq(stripComments('<p>a /* b */ c</p>', { jsx: true }).includes('/* b */'), true, 'JSX 字裡的 /* 留著')
    eq(stripComments("const r = /\\/\\//g; const c = 'bg-a'") === stripComments("const r = /\\/\\//g; const c = 'bg-b'"), false, '正規式裡的 // 後面改了 → 有改(BL-817 同族)')
    const run = (b, h) => classify({ candidates: [{ id: `file:${ANAT}`, type: 'file', path: ANAT }], rows: rowsWith({ skip: 'text-only' }, [ANAT]), ctx: ctx({ readBase: () => b, readHead: () => h }) }).candidates[0].verdict
    eq(run(jsxA, jsxB), 'show', 'text-only:JSX 字改了 → 上頁')
    eq(run(jsxA.replace('\n', ' // 舊註解\n'), jsxA.replace('\n', ' // 新註解\n')), 'skip', '對照組:只改行尾註解 → 不上頁')
    // 空白也是字:字串裡多一格、標籤前換行(畫面少一格)都是改動;只動縮排不是
    eq(run(jsxA.replace('的第', '的 第'), jsxA.replace('的第', '的  第')), 'show', 'text-only:畫面上的字多一個空白 → 上頁')
    eq(run("export const a = 'x y'\n", "export const a = 'x  y'\n"), 'show', 'text-only:字串裡多一個空白 → 上頁')
    eq(run('export const A = () => <p>甲 <b>乙</b></p>\n', 'export const A = () => <p>甲\n  <b>乙</b></p>\n'), 'show', 'text-only:標籤前換行,畫面上少一個空白 → 上頁')
    eq(run('export const A = () => <p>甲</p>\n', 'export const A = () => <p>甲</div>\n'), 'show', 'text-only:讀不懂 → 上頁')
    eq(run('export const A = () => <p>甲</p>\n', 'export const A = () =>\n    <p>甲</p>\n'), 'skip', '對照組:只動縮排與換行 → 不上頁')
    eq(hasJsx('a.ts') || !hasJsx('a.tsx') || !hasJsx('a.jsx'), false, '.ts 不剖析 JSX(泛型 <T> 不是標籤)')
    // 另兩個呼叫端(互動當下才畫得出來的記號 / 事件與狀態邏輯)同一支:網址後面同一行的屬性不得被當註解拿掉
    const hov = (c) => `export const A = () => <p>見 https://example.com/docs <span className="hover:bg-${c}">x</span></p>\n`
    eq(interactionOnlyChanges(ANAT, hov('a'), hov('b')).length > 0, true, 'JSX 字網址後面的 hover: 改了 → 認得出')
    eq(interactionOnlyChanges(ANAT, hov('a'), hov('a')), [], '對照組:沒改 → 空')
    const ev = (f) => `export const A = () => <p>見 https://example.com/docs <button onClick={${f}}>x</button></p>\n`
    eq(eventOrStateChanges(ANAT, ev('go'), ev('stop')).length > 0, true, 'JSX 字網址後面的 onClick 改了 → 認得出')
    eq(eventOrStateChanges(ANAT, ev('go'), ev('go')), [], '對照組:沒改 → 空')
  })
  t('BL-462 spec-restored 引的規則要跟被排除的候選有關:規則句 / 所屬元件的規格 / 改動附近或指名該元件(兩面)', () => {
    const SPEC_Y = 'packages/design-system/src/components/Y/y.spec.md'
    const TSX_Y = 'packages/design-system/src/components/Y/y.tsx'
    const LIB = 'packages/design-system/src/lib/shared.ts'
    const xSpec = '---\ntitle: X\n---\n\n# X\n\n## 鍵盤\n\n按 Esc 只關最內層。\n\n```ts\nconst k = 1\n```\n\nX 的列高跟著密度。\n'
    const files = {
      base: { [SPEC_PATH]: xSpec, [SPEC_Y]: '# Y\n\n## 間距\n\n列距 8。\n', [TSX]: 'export const a = 1\n', [TSX_Y]: 'export const y = 1\n', [LIB]: 'export const s = 1\n' },
      head: { [SPEC_PATH]: xSpec, [SPEC_Y]: '# Y\n\n## 間距\n\n列距 8。\n', [TSX]: 'export const a = 2\n', [TSX_Y]: 'export const y = 2\n', [LIB]: 'export const s = 2\n' },
    }
    const c = (head = {}, base = {}) => ctx({ readBase: (p) => ({ ...files.base, ...base })[p] ?? null, readHead: (p) => ({ ...files.head, ...head })[p] ?? null })
    const lineOf = (text, needle) => text.split('\n').findIndex((l) => l.includes(needle)) + 1
    const v = (spec, cand, cx = c(), rule) => verifyReason({ skip: 'spec-restored', spec, ...(rule ? { rule } : {}) }, cand, cx)
    const file = (path) => ({ id: `file:${path}`, type: 'file', path })
    const at = (needle, spec = SPEC_PATH, text = xSpec) => `${spec}:${lineOf(text, needle)}`
    const near = { [TSX]: 'export const a = 2 // 照 x.spec.md「鍵盤」\n' }
    // (0) 規則句:frontmatter / 標題 / 程式碼框 → 不過;正文那一行 → 過
    eq(v(at('title: X'), file(TSX), c(near)).ok, false, 'frontmatter 那一行')
    eq(v(at('## 鍵盤'), file(TSX), c(near)).ok, false, '標題')
    eq(v(at('const k = 1'), file(TSX), c(near)).ok, false, '程式碼框裡')
    eq(v(at('按 Esc'), file(TSX), c(near)).ok, true, '對照組:正文規則句')
    // (1) 所屬元件的規格:Y 的檔引 X 的規格 → 不過(錨例 FileItem 規格涵蓋 DataTable 等四個檔);引 Y 自己的 → 過
    const nearY = { [TSX_Y]: 'export const y = 2 // 照 x.spec.md「鍵盤」;y.spec.md「間距」\n' }
    eq(v(at('按 Esc'), file(TSX_Y), c(nearY)).ok, false, '別的元件的規格(改動旁寫了也不算)')
    eq(v(`${SPEC_Y}:5`, file(TSX_Y), c(nearY)).ok, true, '對照組:自己元件的規格')
    // 共用規格(patterns / tokens)管好幾個元件:不要求同一個目錄,照樣要改動旁寫了、或指名該元件(BL-1393)
    for (const SHARED of ['packages/design-system/src/patterns/row/row.spec.md', 'packages/design-system/src/tokens/size/size.spec.md']) {
      const text = '# 列\n\n## 高度\n\n一行高 28。\n\nX 與 Y 的列高一樣。\n\nXItem 的字往左靠。\n'
      const shared = (needle, head = {}, over = {}) => v(at(needle, SHARED, text), file(TSX), { ...c({ [SHARED]: text, ...head }, { [SHARED]: text }), ...over }).ok
      eq([shared('一行高 28'), shared('一行高 28', { [TSX]: 'export const a = 2 // 照 row.spec.md「高度」、size.spec.md「高度」\n' }), shared('X 與 Y')], [false, true, true], `共用規格 ${SHARED}:沒指名也沒寫 → 不過;改動旁寫了 / 規則句指名 → 過`)
      eq([shared('XItem 的字'), shared('XItem 的字', {}, { exportedNames: () => ['X', 'XItem'] })], [false, true], '規則句寫的是那個目錄匯出的元件名 → 過;別的名字 → 不過')
    }
    eq(componentExports('export const XItem = 1\nexport function useX() {}\nexport const X_GAP = 4\nexport default function X() {}\nexport {\n  Inner as XPart,\n  xVariants,\n  type XProps,\n}\n'), ['XItem', 'XPart'], '只收元件名')
    // @split-from:規格放在別的目錄、檔頭寫明從 X 拆出來 → 算 X 的規格;拿掉標記 → 不算
    const split = (marker) => `${marker ? `<!-- @split-from: ${SPEC_PATH} -->\n` : ''}# Y2\n\n## 鍵盤\n\n按 Esc 只關最內層。\n`
    const SPEC_Y2 = 'packages/design-system/src/components/Y/y2.spec.md'
    eq(v(`${SPEC_Y2}:${lineOf(split(true), '按 Esc')}`, file(TSX), c({ ...near, [SPEC_Y2]: split(true) }, { [SPEC_Y2]: split(true) })).ok, true, '檔頭 @split-from 的來源在 X')
    eq(v(`${SPEC_Y2}:${lineOf(split(false), '按 Esc')}`, file(TSX), c({ ...near, [SPEC_Y2]: split(false) }, { [SPEC_Y2]: split(false) })).ok, false, '對照組:沒標拆檔')
    // (2) 改動附近或指名該元件:自己的規格但兩者都沒有 → 不過;改動旁寫規格檔名與段名 / 規則句原文 / 規則句指名 X → 過
    eq(v(at('按 Esc'), file(TSX)).ok, false, '自己的規格,但改動旁沒寫、規則句也沒指名 X')
    eq(v(at('按 Esc'), file(TSX), c(near)).ok, true, '對照組:改動旁寫 x.spec.md「鍵盤」')
    eq(v(at('按 Esc'), file(TSX), c({ [TSX]: '// 按 Esc 只關最內層。\nexport const a = 2\n' })).ok, true, '對照組:改動旁有規則句原文')
    eq(v(at('X 的列高'), file(TSX)).ok, true, '對照組:規則句指名 X')
    const far = (n) => `export const a = ${n}\n${'const pad = 0\n'.repeat(8)}// 照 x.spec.md「鍵盤」\n`
    eq(v(at('按 Esc'), file(TSX), c({ [TSX]: far(2) }, { [TSX]: far(1) })).ok, false, '寫在遠處(註解沒動、改的是遠處那一行)不算')
    // BL-756 兩面:舊註解就在改動的下一行、改動本身沒引 → 不算(舊版 8 行視窗算成有關);改動那幾行自己寫了引用 → 算
    const adjacent = (n) => `export const a = ${n}\n// 照 x.spec.md「鍵盤」\n`
    eq(v(at('按 Esc'), file(TSX), c({ [TSX]: adjacent(2) }, { [TSX]: adjacent(1) })).ok, false, 'BL-756:舊註解緊貼改動、改動本身沒引 → 不算(上頁)')
    eq(v(at('按 Esc'), file(TSX), c({ [TSX]: 'export const a = 2 // 照 x.spec.md「鍵盤」\n// 照 x.spec.md「鍵盤」\n' }, { [TSX]: adjacent(1) })).ok, true, 'BL-756 對照組:改動那一行自己寫了引用 → 算')
    eq(v(at('按 Esc'), file(LIB), c({ [LIB]: adjacent(2) }, { [LIB]: adjacent(1) })).ok, false, 'BL-756:共用檔同一型(舊註解緊貼改動)→ 不算')
    // 共用檔:沒有所屬元件,只看改動附近
    eq(v(at('按 Esc'), file(LIB)).ok, false, '共用檔改動旁沒寫')
    eq(v(at('按 Esc'), file(LIB), c({ [LIB]: 'export const s = 2 // 照 x.spec.md「鍵盤」\n' })).ok, true, '對照組:共用檔改動旁寫了')
    // 基準圖:所屬元件照 curated 場景對照;只能指名
    const png = { id: `baseline:${PNG}`, type: 'baseline', path: PNG }
    const why = (spec, cand, cx = c()) => specRestoredRelation({ specPath: spec.split(':')[0], line: Number(spec.split(':')[1]), specHead: cx.readHead(spec.split(':')[0]), candidate: cand, ctx: cx })
    eq(why(at('X 的列高'), png), null, '基準圖:X 的場景、規則句指名 X')
    eq(typeof why(at('按 Esc'), png), 'string', '對照組:沒指名')
    eq(typeof why(at('X 的列高'), png, ctx({ ...c(), shots: () => [] })), 'string', '對照組:場景對不到元件')
    eq(typeof why(`${SPEC_Y}:5`, png), 'string', '對照組:別的元件的規格')
  })

  t('BL-1393 起點在一版中途:起點就登記好、之後沒再動的條目不再列;補修過的、沒寫編號的、起點是發布標籤的照列;給看的候選檔一個都不少(兩面)', () => {
    const entry = (id, paths, over = {}) => ({ id, kind: 'updated', entry: { id, target: '標籤', note: '高 28', paths, backlog: [B1], ...over } })
    const old = entry('9.9.9/old', [TSX])
    const fresh = entry('9.9.9/new', [TSX], { backlog: [B2] })
    const log = (...commits) => commits.map(([message, ...files]) => `\x1e${message}\n\0\n${files.join('\n')}\n`).join('')
    const other = [`fix(x): 別件(${B2})`, TSX]
    const run = ({ rows = [old, fresh], baseRows = [old], commits = [other], releaseCommit = null, paths = [TSX] } = {}) => {
      const candidates = paths.map((path) => ({ id: `file:${path}`, type: 'file', path }))
      const go = (carried) => classify({ candidates, rows, ctx: ctx(), carried })
      const after = go(carriedRows({ rows, baseRows, codeCommits: componentCommits(log(...commits)), baseCommit: BASE_SHA, releaseCommit }))
      eq([...new Set(after.items.flatMap((i) => i.candidates.map((c) => c.id)))].sort(), candidates.map((c) => c.id).sort(), '給看的候選檔一個都不少')
      eq(after.candidates, go(new Set()).candidates, '每個候選的判定不變')
      return after.items.map((i) => i.id)
    }
    eq(run(), [B2], '舊登記、之後沒有提交再動到 → 不列,只列這次的')
    eq(run({ commits: [other, [`fix(x): 補修(${B1})`, SPEC_PATH, TSX]] }), [B1, B2], '後續提交掛這個編號又改到元件程式 → 照列')
    eq(run({ commits: [other, [`fix(x): 補修\n\n同一件:${B1}。`, TSX]] }), [B1, B2], '編號寫在提交說明內文也算')
    eq(run({ commits: [other, [`test(x): 補檢查(${B1})`, 'scripts/x.mjs', ANAT, SPEC_PATH, PNG], [`fix(x): 另一件(${B1}0)`, TSX]] }), [B2], '對照組:只改檢查、範例、規格、標準圖的提交,或別的編號 → 不算再動到')
    const noNumber = entry('9.9.9/none', [TSX], { backlog: undefined })
    eq(run({ rows: [noNumber, fresh], baseRows: [noNumber] }), ['9.9.9/none', B2], '沒寫編號 → 照列')
    eq(run({ baseRows: [entry('9.9.9/old', [TSX], { note: '高 24' })] }), [B1, B2], '登記改過 → 照列')
    eq(run({ baseRows: [{ ...old, kind: 'added' }] }), [B1, B2], '換了一類 → 照列')
    eq(run({ releaseCommit: BASE_SHA }), [B1, B2], '起點就是發布標籤 → 跟現在一樣')
    eq(run({ rows: [old] }), [`file:${TSX}`], '只剩舊登記涵蓋的候選 → 自己列一項,不跟著不見')
    eq(run({ rows: [old, fresh, entry('9.9.9/both', [ANAT], { backlog: [B1, B2] })], baseRows: [old, entry('9.9.9/both', [ANAT], { backlog: [B1, B2] })], paths: [TSX, ANAT] }), [B2, `${B1}+${B2}`], '寫兩個編號、其中一個有後續提交 → 照列')
    const shifted = { id: '9.9.9/noVisibleChange[1]', kind: 'noVisibleChange', entry: { paths: [TSX], reason: '看不到', backlog: [B1] } }
    eq(run({ rows: [shifted, fresh], baseRows: [{ ...shifted, id: '9.9.9/noVisibleChange[0]' }] }), [B2], '沒有 id 的條目只是位置往後移 → 還是同一條')
    const said = (rows) => { const { items } = classify({ candidates: cands.filter((c) => c.path === TSX), rows, ctx: ctx(), carried: new Set([old]) }); return items.map((i) => [i.id, /沒有登記/.test(plainWhy(i)), /沒有寫明可以不給你看的理由/.test(plainWhy(i))]) }
    eq(said([old]), [[`file:${TSX}`, true, false]], '頁上的白話原因:這次的改動沒有登記')
    eq(said([old, entry('9.9.9/ok', [TSX], { backlog: [B2], reviewPage: { skip: 'text-only' } })]), [[`file:${TSX}`, false, true]], '這次的改動有登記、理由也驗過 → 不說沒有登記,說舊登記沒寫理由')
  })
  t('沒有理由 → 全部上頁;沒有條目涵蓋 → 上頁', () => {
    eq(Object.values(verdicts(undefined)).sort(), ['show', 'show', 'show', 'show'], '無理由')
    eq(classify({ candidates: cands, rows: [], ctx: ctx() }).items.length, 4, '無條目')
  })
  t('(a) spec-restored:引的段落未變 → 不上頁;引的段落這版改過 → 上頁', () => {
    eq(verdicts({ skip: 'spec-restored', spec: `${SPEC_PATH}:5` }).tsx, 'skip', '鍵盤段未變')
    eq(verdicts({ skip: 'spec-restored', spec: `${SPEC_PATH}:9` }).tsx, 'show', '尺寸段改過')
    eq(verdicts({ skip: 'spec-restored', spec: `${SPEC_PATH}:4` }).tsx, 'show', '空行')
    eq(verdicts({ skip: 'spec-restored', spec: `${SPEC_PATH}:9`, rule: '高 28。' }).tsx, 'show', '規則句這版才有')
    // 規格還原類(BL-328 parts 4):規則句這版才寫 → 上頁,明細指出同機量測那條路,頁上白話說明(不是「沒寫理由」)
    const fresh = classify({ candidates: cands, rows: rowsWith({ skip: 'spec-restored', spec: `${SPEC_PATH}:9` }), ctx: ctx() }).items.find((i) => i.candidates.some((c) => c.path === TSX))
    eq(Boolean(fresh?.reasons.some((r) => r.includes(RESTORED_ROUTE))), true, '明細指出同機量測那條路')
    eq(plainWhy(fresh).includes('這一版才寫進規格'), true, '頁上白話:規則這版才寫')
    eq(classify({ candidates: cands, rows: rowsWith({ skip: 'spec-restored', spec: `${SPEC_PATH}:5` }), ctx: ctx() }).items.flatMap((i) => i.reasons).some((r) => r.includes(RESTORED_ROUTE)), false, '照舊規則驗得過的不帶這句')
    eq(plainWhy({ reasons: ['條目沒有 reviewPage 排除理由'] }).includes('沒有寫明可以不給你看的理由'), true, '沒寫理由另一句')
    eq(verdicts({ skip: 'spec-restored', spec: `${SPEC_PATH}:5`, rule: 'Esc 只關最內層' }).tsx, 'skip', '規則句未變')
  })
  t('規格段落:引同檔的規則句 / 指回規則段 → 不上頁;新段落沒指回 / 有【AI 推導】→ 上頁', () => {
    const specCand = (body) => [{ id: 's', type: 'spec', path: SPEC_PATH, section: '## 尺寸', body, baseBody: '\n高 24。\n' }]
    const run = (body, rp) => classify({ candidates: specCand(body), rows: rowsWith(rp, [SPEC_PATH]), ctx: ctx() }).candidates[0].verdict
    const rp = { skip: 'spec-restored', spec: `${SPEC_PATH}:5`, rule: 'Esc 只關最內層' }
    eq(run('\n高 28,照「鍵盤」同一套。\n', { skip: 'spec-restored', spec: `${SPEC_PATH}:5` }), 'skip', '指回規則段')
    eq(run('\n高 28;Esc 只關最內層。\n', rp), 'skip', '含規則句')
    eq(run('\n高 28,另外新規定:按兩下全關。\n', rp), 'show', '新段落沒指回')
    eq(run('\n高 28,照「鍵盤」同一套。【AI 推導 2026-12-07】\n', rp), 'show', 'AI 推導')
    eq(run('\n高 28,照「鍵盤」同一套。【AI 推導 2026-12-07】\n', { skip: 'decided', backlog: B1, quote: '高度改成 28 就對了', seen: '28 看起來對了' }), 'skip', 'user 拍板且看過的 AI 推導')
  })
  t('(b) decided:done + 原話在案 + 不是問句 + 看過成品 → 不上頁;缺任一 → 上頁', () => {
    const ok = { skip: 'decided', backlog: B1, quote: '高度改成 28 就對了', seen: '28 看起來對了' }
    eq(verdicts(ok).spec, 'skip', '拍板 + 看過')
    eq(verdicts({ ...ok, seen: undefined }).spec, 'show', '已拍板 ≠ 看過成品')
    eq(verdicts(ok, ctx({ commitsTouching: () => [{ sha: 'b'.repeat(40), date: '2026-12-09T09:00', message: 'x' }] })).spec, 'show', '看過之後又改了')
    eq(verdicts(ok, ctx({ commitsTouching: () => [{ sha: 'b'.repeat(40), date: '2026-12-08T09:00', message: 'x' }] })).spec, 'skip', '同一天、看的時刻較晚')
    eq(verdicts(ok, ctx({ commitsTouching: () => [{ sha: 'b'.repeat(40), date: '2026-12-08T11:00', message: 'x' }] })).spec, 'show', '同一天、看的時刻較早')
    eq(verdicts({ ...ok, backlog: B4, quote: '高度改成 28 就對了吧' }).spec, 'show', '引文截掉問號仍是問句')
    eq(verdicts({ ...ok, backlog: B4, quote: '高度改成 28 就對了吧' }, ctx({ commitsTouching: () => [{ sha: 'b'.repeat(40), date: '2026-12-01T09:00', message: 'x' }] })).spec, 'show', '問句,看過也不算拍板')
    eq(verdicts({ ...ok, backlog: B3 }).spec, 'show', 'in-progress')
    eq(verdicts({ ...ok, quote: '高度改成 30 就對了' }).spec, 'show', '原話不符')
    eq(verdicts({ ...ok, quote: '改成 28 就對了' }).spec, 'show', '半句(不是完整子句)')
    eq(verdicts({ ...ok, quote: '高度維持 24' }).spec, 'show', 'user 不同意的那句寫在 evidence 引號裡 → 不算拍板')
    eq(verdicts({ ...ok, seen: '高度維持 24' }).spec, 'show', '同一句也不能當「看過成品」')
    eq(verdicts({ ...ok, seen: '先看過了' }, ctx({ commitsTouching: () => [{ sha: 'b'.repeat(40), date: '2026-12-08T10:45', message: 'x' }] })).spec, 'skip', '同一天、時刻寫在出處最前面 → 讀得到')
    eq(verdicts({ ...ok, seen: '高度改成 28 就對了' }).spec, 'show', 'seen 的出處沒指向頁面或預覽')
    // 上頁的理由要對(不只結果對):每一道檢查各自擋得住,不靠後面那道兜底
    const why = (rp) => classify({ candidates: cands.filter((c) => c.path === SPEC_PATH), rows: rowsWith(rp), ctx: ctx() }).candidates[0].checks.map((k) => k.detail).join(' ; ')
    eq(verdicts({ ...ok, seen: '這個高度我同意' }).spec, 'show', 'seen 晚於改動、在案,但出處是對話不是頁面')
    eq(/出處沒有指向頁面或預覽/.test(why({ ...ok, seen: '這個高度我同意' })), true, '理由:出處不是頁面')
    eq(verdicts({ ...ok, seen: '圖改後沒問題' }).spec, 'skip', '對話截圖、寫明圖檔、晚於改動 → 看過成品(user 12-12「有圖給我看就先給我」)')
    eq(verdicts({ ...ok, seen: '截圖都看了' }).spec, 'show', '對話截圖沒寫是哪幾張圖 → 證不了看的是畫面')
    eq(verdicts({ ...ok, seen: '圖改後沒問題' }, ctx({ commitsTouching: () => [{ sha: 'b'.repeat(40), date: '2026-12-08T11:00', message: 'x' }] })).spec, 'show', '對話截圖早於最後一個改動 → 沒看過成品')
    eq(/沒有 user 看過成品的證據/.test(why({ ...ok, seen: undefined })), true, '理由:沒有 seen')
    eq(/^.*seen:/.test(why({ ...ok, seen: '我從來沒說過這句話' })), true, '理由:seen 不在案')
  })
  t('(b) decided 參考圖:user 看的那張 = repo 裡那張(內容雜湊)→ 不上頁;換了圖 / 清單沒有 / 讀不到 → 上頁;不比時間(BL-446 (3),M37)', () => {
    const sha = (buf) => createHash('sha256').update(buf).digest('hex')
    const [seenPng, otherPng] = [img(5), img(6)]
    const ok = { skip: 'decided', backlog: B1, quote: '高度改成 28 就對了', seen: '28 看起來對了' }
    // 看圖(核准)在 12-08,寫回圖的 commit 在 12-09:比時間必擋,比雜湊是同一張 → 看過
    const later = () => [{ sha: 'b'.repeat(40), date: '2026-12-09T09:00', message: 'x' }]
    const approvals = (after, verbatim = '可以改,28 看起來對了') => JSON.stringify({ approvals: [{ file: 'x.png', reviewedAfterSha256: after, userVerbatim: verbatim, approvedAt: '2026-12-08T10:30:00+08:00' }] })
    const c = ({ after = sha(seenPng), repo = seenPng, verbatim, list = true } = {}) => ctx({
      readHead: (p) => (p === APPROVALS_PATH ? (list ? approvals(after, verbatim) : null) : headFiles[p] ?? null),
      blobSha256: (p) => (p === PNG && repo ? sha(repo) : null),
      commitsTouching: later,
    })
    eq(verdicts(ok, c()).png, 'skip', '同一張(看的時刻早於寫回 commit 也算)')
    eq(verdicts(ok, c({ repo: otherPng })).png, 'show', '對照組:repo 裡換了一張')
    eq(verdicts(ok, c({ verbatim: '先這樣' })).png, 'show', '清單那一筆的原話不含 seen')
    eq(verdicts(ok, c({ list: false })).png, 'show', '讀不到核准清單')
    eq(verdicts(ok, c({ repo: null })).png, 'show', '讀不到 head 的圖')
    eq(verdicts(ok, c()).spec, 'show', '規格段照舊比時間:看過之後又改了')
    const why = (cx) => classify({ candidates: cands.filter((x) => x.path === PNG), rows: rowsWith(ok), ctx: cx }).candidates[0].checks.map((k) => k.detail).join(' ; ')
    eq(/user 看的那張 = repo 裡這張/.test(why(c())), true, '理由:同一張')
    eq(/≠ repo 裡這張/.test(why(c({ repo: otherPng }))), true, '理由:換了圖')
  })
  t('同一個網址重發:拿掉定案的題 → 出頁、說明照抄、manifest 記上一份;多一題、題目改字、一題沒少、檔不對、只帶一個參數 → 不出頁', () => {
    const q = (n, title = `合成題 ${n}`) => ({ ...backlog.get(B5), id: `${B5}${n}`, title })
    const page = (...decisions) => renderPage({ version: '9.9.9', base: 'v9.9.8', head: 'c'.repeat(40), repo: '/r', items: [], decisions, preview: '', decisionsOnly: true }).html
    const url = 'https://claude.ai/artifact/old'
    const before = page(q(1), q(2)).replace(/(<!--ai-note:([^>]+)-->)[\s\S]*?(<!--\/ai-note:\2-->)/g, '$1<div class="ask"><p>回甲或乙($2)</p></div>$3')
    const redo = (html, over = {}) => { try { return asRemoval(html, { from: 'before.html', url, readFile: () => before, ...over }) } catch (error) { return error.message } }
    const kept = redo(page(q(2)))
    eq([typeof kept, kept.html?.includes(`回甲或乙(${B5}2)`), Object.keys(kept.extra?.previous?.items ?? {}).length, kept.extra?.previous?.url].join(), `object,true,2,${url}`, '少一題')
    eq(/多了上一份沒有的題目/.test(redo(page(q(1), q(3)))), true, '換一題')
    eq(/多了上一份沒有的題目/.test(redo(page(q(1), q(2), q(3)))), true, '多一題')
    eq(/內容變了/.test(redo(page(q(2, '改過的題目')))), true, '留下的題目改字')
    eq(/一題都沒少/.test(redo(page(q(1), q(2)))), true, '一題都沒少')
    eq(/骨架跟標記的指紋不同/.test(redo(page(q(2)), { readFile: () => before.replace('合成題 1', '手改') })), true, '上一份被手改過')
    eq(/要一起帶/.test(redo(page(q(2)), { url: null })), true, '只帶一個參數')
    eq(redo(page(q(2)), { from: null, url: null }).html, page(q(2)), '兩個都沒帶 → 原樣')
    // 題目以外的字:新題不能從標題、頁首、怎麼回、要操作的清單、已定案那一區進來;件數與題目拿光的句子照常變
    const fill = (html) => html.replace(/(<!--ai-note:([^>]+)-->)[\s\S]*?(<!--\/ai-note:\2-->)/g, '$1<div class="ask"><p>回甲或乙</p></div>$3')
    const swap = (was, now, old = fill(was)) => {
      return redo(now, { readFile: () => old })
    }
    const swapCards = (was, now) => swap(was, now, was)
    const extra = /題目以外的字多了或改了/
    const full = (decisions, over = {}) => renderPage({ version: '9.9.9', base: 'v9.9.8', head: 'c'.repeat(40), repo: '/r', items: [], decisions, preview: '', ...over }).html
    eq(extra.test(swap(full([q(1), q(2)]), full([q(1)], { settled: [backlog.get(B8)] }))), true, '已定案多一列')
    const answered = [backlog.get(B8)]
    eq(typeof swap(full([q(1), q(2)]), full([q(1)], { settled: settledForPage(answered, full([q(1), q(2)])) })), 'object', '剛答完的題:產生器不補已定案那一列 → 放行')
    eq([settledForPage(answered, full([q(1)], { settled: answered })).length, settledForPage(answered).length].join(), '1,1', '上一份就有的那一列留著;新頁全列')
    eq(extra.test(swap(full([q(1), q(2)]), full([q(1)], { preview: 'https://x.test' }))), true, '頁首多一個連結')
    eq(typeof swap(full([q(1), q(2)]), full([])), 'object', '一般頁全部拿掉')
    const withNote = (decisions, note) => fill(renderPage({ version: '9.9.9', base: 'v9.9.8', head: 'c'.repeat(40), repo: '/r', items: [], decisions, preview: '', decisionsOnly: true, follows: ['https://claude.ai/artifact/z'] }).html).replace(/(<!--ai-note:follows-->)[\s\S]*?(<!--\/ai-note:follows-->)/, `$1<p>${note}</p>$2`)
    eq(/題目以外的說明變了:follows/.test(redo(withNote([q(1)], '另外請你決定表頭顏色'), { readFile: () => withNote([q(1), q(2)], '少了一題') })), true, '題目以外的說明變了')
    const card = (n, over = {}) => ({ id: `q${n}`, title: `${n}. 要不要`, now: '現在這樣', change: '改成那樣', why: '比較清楚', shots: [], ...over })
    const cards = (ns, over = {}) => renderCards({ heading: `${ns.length} 題請你選`, choicesOnly: true, cards: [], decisions: ns.map((n) => card(n)), replyExample: `${ns[0] ?? 1} 用另一種`, ...over })
    eq(typeof swapCards(cards([1, 2, 3]), cards([2, 3])), 'object', '卡片頁:件數與例子的題號跟著變')
    eq(typeof swapCards(cards([1, 2], { choicesOnly: false }), cards([], { choicesOnly: false })), 'object', '卡片頁全部拿掉')
    for (const [what, over] of Object.entries({ 標題: { heading: '2 題請你選,要不要砍掉日曆' }, 頁首: { lead: '另外請決定表頭顏色' }, 怎麼回: { askText: '沒回就當作同意' }, 頁尾: { footNote: '還有一題:日曆要不要拿掉週末' }, 要操作的清單: { operate: ['按住拖曳時會不會跳'] } })) eq(extra.test(swapCards(cards([1, 2, 3]), cards([1, 2], over))), true, `卡片頁${what}多了字`)
  })
  t('asked:改由決策題或 user 已答的待辦代表 → 不在「要你看」(含【AI 推導】的規格段);都不是 → 上頁', () => {
    eq(verdicts({ skip: 'asked', backlog: B5 }).tsx, 'skip', '決策題代表')
    eq(verdicts({ skip: 'asked', backlog: B6 }).tsx, 'show', '不是決策題')
    eq(verdicts({ skip: 'asked', backlog: B1 }).tsx, 'show', 'done 的不是決策題')
    eq(verdicts({ skip: 'asked', backlog: B7 }).tsx, 'show', '正本沒有')
    const specCand = [{ id: 's', type: 'spec', path: SPEC_PATH, section: '## 尺寸', body: '\n高 28。【AI 推導 2026-12-07】\n', baseBody: '\n高 24。\n' }]
    eq(classify({ candidates: specCand, rows: rowsWith({ skip: 'asked', backlog: B5 }, [SPEC_PATH]), ctx: ctx() }).candidates[0].verdict, 'skip', 'AI 推導的規格段改成問 user')
    eq(reviewPageProblems({ skip: 'asked' }, 'r').length > 0, true, '沒有 backlog')
    // user 已答、下一版做:原話有一個子句不是問句 → 不上「要你看」,列進「已定案」;原話拿掉 / 整則問句 / 做完 / 暫緩 → 上頁
    eq(verdicts({ skip: 'asked', backlog: B8 }).tsx, 'skip', 'user 已答(「可以照你建議，」不是問句)')
    eq(classify({ candidates: cands, rows: rowsWith({ skip: 'asked', backlog: B8 }), ctx: ctx() }).settled, [B8], '列進已定案')
    eq(verdicts({ skip: 'asked', backlog: B9 }).tsx, 'show', '原話整則是問句')
    const without = (over) => ctx({ backlog: new Map([...backlog, [B8, { ...backlog.get(B8), ...over }]]) })
    eq(verdicts({ skip: 'asked', backlog: B8 }, without({ source: [] })).tsx, 'show', '原話拿掉')
    eq(verdicts({ skip: 'asked', backlog: B8 }, without({ status: 'done' })).tsx, 'show', '做完的不是下一版做')
    eq(verdicts({ skip: 'asked', backlog: B8 }, without({ userHold: { date: '2026-12-07', quote: '先不做' } })).tsx, 'show', '暫緩的')
    eq(verdicts({ skip: 'asked', backlog: B8 }, without({ kind: 'engineering' })).tsx, 'show', '不是 user 類')
    const settledPage = renderPage({ version: '0.1.0-beta.9', base: 'v0.1.0-beta.8', head: 'c'.repeat(40), repo: '/r', items: [], decisions: [], settled: [backlog.get(B8)], preview: '' }).html
    eq(settledPage.includes('<h2>已定案、下一版做</h2>') && settledPage.includes('「<span data-user-quote>可以照你建議，但是b其實也是可以在選單出現移動的選項同時 disable並在hover選原因吧？所以沒啥代價？</span>」') && settledPage.includes('預定在 0.1.0-beta.10 做'), true, '頁面一行:標題 + 原話逐字 + 預定版(排程欄)')
    eq(renderPage({ version: '9.9.9', base: 'v9.9.8', head: 'c'.repeat(40), repo: '/r', items: [], decisions: [], preview: '' }).html.includes('已定案'), false, '沒有已定案就不出這一區')
    // --decisions-only:只放決策題;頁首寫「要你看的另出一頁」,不出「要你看:沒有」(會被讀成這一版沒有要看的)
    const fakeLook = { id: '9.9.9/x', candidates: [], reasons: [], rows: [] }
    const dOnly = renderPage({ version: '9.9.9', base: 'v9.9.8', head: 'c'.repeat(40), repo: '/r', items: [fakeLook], decisions: [backlog.get(B5)], settled: [backlog.get(B8)], preview: '', decisionsOnly: true })
    eq([dOnly.ids.join(','), dOnly.html.includes('<h2>要你看</h2>'), dOnly.html.includes('已定案'), dOnly.html.includes('另外一頁給你'), dOnly.html.includes('9.9.9 決策頁')].join('|'), `${B5}|false|false|true|true`, '只出決策題的頁')
    const full = renderPage({ version: '9.9.9', base: 'v9.9.8', head: 'c'.repeat(40), repo: '/r', items: [], decisions: [backlog.get(B5)], preview: '' })
    // 接續舊頁:帶 --follows → 頁首印舊網址與 follows 說明區塊;不帶 → 不印
    const withFollows = renderPage({ version: '9.9.9', base: 'v9.9.8', head: 'c'.repeat(40), repo: '/r', items: [], decisions: [backlog.get(B5)], preview: '', decisionsOnly: true, follows: ['https://claude.ai/artifact/old1'] })
    eq([withFollows.html.includes('這一頁接續<a href="https://claude.ai/artifact/old1">上一份決策頁</a>'), withFollows.html.includes('<!--ai-note:follows-->'), full.html.includes('這一頁接續')].join(','), 'true,true,false', '接續舊頁')
    // 情境表與灰底框線(兩面:現行樣式沒問題;拿掉表格與框線就指名兩條)
    eq([pageStyleTableProblems(PAGE_STYLE).length, pageStyleTableProblems(PAGE_STYLE.replace(/th,td\{[^}]*\}/, '').replace('.now{background:var(--surface);border:1px solid var(--border);', '.now{background:var(--surface);')).length, pageStyleTableProblems(PAGE_STYLE.replace(';overflow-wrap:normal}', '}')).length].join(','), '0,3,1', '頁面樣式有表格框線、格子不任意斷行、灰底「現在」有框線;拿掉會被指名')
    // 出處的類別:印中文、不印代碼;兩面 —— 每個已知類別都有中文名、未知類別不漏代碼
    eq([full.html.includes('工程、要問你'), /engineering|askUser/.test(full.html.replace(/<script[\s\S]*?<\/script>/g, ''))].join(','), 'true,false', '決策頁出處的類別是中文')
    eq(['user-directed', 'engineering', 'user-decision', 'consumer-report', 'x-new'].map((kind) => backlogKindLabel({ kind })).join('|'), 'user 交辦|工程|要你決定|產品端回報|其他類別', '類別中文名')
    eq([full.html.includes('<h2>要你看</h2>'), full.html.includes('另外一頁給你')].join('|'), 'true|false', '對照組:一般頁照舊有「要你看」')
    eq(reviewPageProblems({ skip: 'asked', backlog: B5, quote: 'x' }, 'r').length > 0, true, '多欄位')
  })
  t('BL-839:出決策頁之前先讀各台清點,答過的題不再問', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'review-asks-')), 'asks.json')
    const said = (row) => writeFileSync(file, JSON.stringify({ version: 1, session: 'aaaaaaaa', generatedAt: '2026-01-01T08:00:00Z', asks: [{ sentAt: '2026-01-01T02:00:00Z', at: '2026-01-01T07:00:00Z', quote: '合成的答覆:照第二個做法', backlog: [B5], ...row }] }))
    said({})
    const hit = askedBefore([B5, B8], { asks: `甲=${file}` })
    eq([hit.length, hit[0]?.includes(B5), hit[0]?.includes('「甲」說過(第 1 則'), hit[0]?.includes('合成的答覆')].join(), '1,true,true,false', '已有答覆 → 指名那一則並停,不印原話')
    eq(askedBefore([B8], { asks: file }).length, 0, '那一句答的是別題 → 放行')
    said({ quote: '這樣可以嗎？' })
    eq(askedBefore([B5], { asks: file }).length, 0, '只反問過 → 放行')
    eq([askedBefore([B5]).length, askedBefore([B5], { single: true }).length, askedBefore([]).length].join(), '1,0,0', '沒讀清點 → 停;只有一台、或沒有題目 → 不用讀')
    // 卡片頁是第三種頁,走同一道;有問題一個檔都不寫(manifest 指到暫存處,不碰真的那份)
    const dir = dirname(file)
    writeFileSync(join(dir, 'cards.json'), JSON.stringify({ decisions: [{ id: B5, title: '要不要', now: '甲', change: '乙', suggest: '甲', ask: '回甲或乙', noFigure: '跟畫面無關' }] }))
    const cardPage = (inventory) => [writeCardPage({ items: [], version: '9.9.9', base: 'v9', head: 'c'.repeat(40) }, join(dir, 'cards.json'), join(dir, 'page.html'), { ...inventory, manifest: join(dir, 'manifest.json') }), existsSync(join(dir, 'page.html')), existsSync(join(dir, 'manifest.json'))].join()
    eq(cardPage({}), 'false,false,false', '卡片頁有決策題、沒讀清點 → 停,不寫檔')
    said({})
    eq(cardPage({ asks: file }), 'false,false,false', '卡片頁的題已有答覆 → 停,不寫檔')
    eq(cardPage({ single: true }), 'true,true,true', '對照組:說了只有一台 → 出頁')
    let threw = false
    try { askedBefore([B5], { asks: `${file}.none` }) } catch { threw = true }
    eq(threw, true, '清點檔讀不到 → 丟錯,不當成沒答過')
  })
  t('BL-540:每題標目標版本(165 的頁上 167 的題看不出是 167 的);頁面照舊放全部,發版閘算這一版 + 沒標的、不算別版的', () => {
    const B10 = `BL-${910}`
    const B11 = `BL-${911}`
    const other = { id: B10, status: 'open', kind: 'engineering', askUser: true, title: '表格題', orderReason: '排 0.1.0-beta.167(表格版)', source: [] }
    const unplanned = { id: B11, status: 'open', kind: 'engineering', askUser: true, title: '沒寫哪一版的題', source: [] }
    const doc = { items: [...backlog.values(), other, unplanned] }
    const ids = (list) => list.map((d) => d.id)
    // 判定表:目標版本
    eq(scheduledVersionLabel({ orderReason: '排 0.1.0-beta.167' }), '0.1.0-beta.167', '排程欄寫「排 版號」→ 那一版')
    eq(scheduledVersionLabel({ title: '某題' }), null, '沒寫 → null(不猜)')
    eq(decisionVersion(other, { version: '0.1.0-beta.165', asked: [] }), '0.1.0-beta.167', '別版:照排程欄')
    eq(decisionVersion(other, { version: '0.1.0-beta.165', asked: [B10] }), '0.1.0-beta.165', '這一版的改動由它代表(asked)→ 這一版,蓋過排程欄')
    eq(decisionVersion(unplanned, { version: '0.1.0-beta.165', asked: [] }), null, '沒標、這一版也沒碰到 → null')
    eq(decisionVersion({ id: 'x', title: '某題', orderReason: '排 0.1.0-beta.165' }, { version: '0.1.0-beta.165', asked: [] }), '0.1.0-beta.165', '排程欄寫這一版、差異沒碰到 → 仍是這一版的題')
    // 分組:全部都在(頁面不只放這一版的,user 2026-12-15「我他媽沒有說成品頁只能放當版的內容」),這一版的在前
    const all = decisionCandidates(doc)
    eq(ids(all), [B5, B10, B11], '夾具:正本有三題決策題')
    const g = decisionsByVersion(all, { version: '0.1.0-beta.165', asked: [B5] })
    eq([ids(g.thisVersion), ids(g.unplanned), ids(g.otherVersions), ids(g.tagged)], [[B5], [B11], [B10], [B5, B11, B10]], '這一版 / 沒標 / 別版;tagged = 全部')
    eq(g.tagged.map((d) => d.targetVersion), ['0.1.0-beta.165', null, '0.1.0-beta.167'], '每題帶目標版本')
    eq(ids(decisionsByVersion(all, { version: '0.1.0-beta.165', asked: [] }).thisVersion), [], '這一版沒有題 → 0 題(165 那一格:答 165 時 0 題,不是 167 的那一題)')
    eq(ids(decisionsByVersion([], { version: '0.1.0-beta.165', asked: [B5] }).tagged), [], '正本沒有決策題 → 0 項')
    // classify 收 asked → decisionsByVersion(與 run() 同一條路):條目 asked B5 → B5 是這一版的;改成別的理由 → 不是
    const askedOf = (rp) => classify({ candidates: cands, rows: rowsWith(rp), ctx: ctx() }).asked
    eq(askedOf({ skip: 'asked', backlog: B5 }), [B5], 'asked 驗過 → 記下那一題')
    eq(ids(decisionsByVersion(all, { version: '0.1.0-beta.165', asked: askedOf({ skip: 'asked', backlog: B5 }) }).thisVersion), [B5], '整條:這一版的改動由 B5 代表')
    eq(askedOf({ skip: 'asked', backlog: B8 }), [], 'user 已答的(已定案)不算決策題')
    // 每題寫出它代表的改動改的規格(帳本條目 spec 欄;Sub-rule 7)
    const specRows = [{ id: '9.9.9/x', kind: 'updated', entry: { id: '9.9.9/x', paths: [SPEC_PATH, TSX, ANAT, PNG], spec: 'src/components/X/x.spec.md「列高」', reviewPage: { skip: 'asked', backlog: B5 } } }]
    const judged = classify({ candidates: cands, rows: specRows, ctx: ctx() })
    eq(decisionSpecs(B5, { candidates: judged.candidates, rows: specRows }), ['src/components/X/x.spec.md「列高」'], '它改的規格')
    eq(decisionSpecs(B10, { candidates: judged.candidates, rows: specRows }), [], '別的題目不沾這一條')
    // 頁面:檢視頁與決策頁都放全部、逐題標目標版本
    for (const decisionsOnly of [false, true]) {
      const page = renderPage({ version: '0.1.0-beta.165', base: 'v0.1.0-beta.164', head: 'c'.repeat(40), repo: '/r', items: [], decisions: g.tagged.map((d) => ({ ...d, specs: d.id === B5 ? ['src/components/X/x.spec.md「列高」'] : [] })), preview: '', decisionsOnly })
      eq([page.ids.join(','), page.html.includes('data-decision-version="this"'), page.html.includes('data-decision-version="other">0.1.0-beta.167 —— 不是 0.1.0-beta.165 這一版要確認的題目'), page.html.includes('data-decision-version="unplanned"'), page.html.includes('它改的規格:src/components/X/x.spec.md「列高」')].join('|'), `${B5},${B11},${B10}|true|true|true|true`, decisionsOnly ? '決策頁' : '檢視頁')
    }
    // run() 真的消費判定(--json 的 decisions 是發版閘的輸入:release-orchestrator.mjs reviewSinceConsent):這一版 + 沒標,不含別版
    const src = readFileSync(fileURLToPath(import.meta.url), 'utf8')
    const runBody = src.slice(src.indexOf('export function run('), src.indexOf('function manifestFile('))
    eq([/decisionsByVersion\(decisionCandidates\(ctx\.backlogDoc\), \{ version, asked: result\.asked \}\)/.test(runBody), /const decisions = \[\.\.\.byVersion\.thisVersion, \.\.\.byVersion\.unplanned\]/.test(runBody), /const allDecisions = byVersion\.tagged/.test(runBody)].join('|'), 'true|true|true', 'run() 用 decisionsByVersion:頁面放全部、發版閘算這一版 + 沒標')
  })
  t('預定版本只讀排程欄(標題寫的版號不算):同一題標題寫「目標 0.1.0-beta.166」、排程欄寫「排 0.1.0-beta.167」→ 167', () => {
    const conflicting = { id: 'x', status: 'open', kind: 'user-directed', title: '某題(目標 0.1.0-beta.166)', orderReason: '排 0.1.0-beta.167(表格版)', source: [{ date: '2026-12-07', quote: '可以照你建議', ref: '對話' }] }
    eq(decisionVersion(conflicting, { version: '0.1.0-beta.166', asked: [] }), '0.1.0-beta.167', '決策題的目標版本照排程欄,不照標題')
    eq(decisionVersion({ ...conflicting, orderReason: undefined }, { version: '0.1.0-beta.166', asked: [] }), null, '排程欄沒寫、只有標題寫 → 沒標目標版本')
    const page = renderPage({ version: '0.1.0-beta.166', base: 'v0.1.0-beta.165', head: 'c'.repeat(40), repo: '/r', items: [], decisions: [], settled: [conflicting], preview: '' }).html
    eq([page.includes('預定在 0.1.0-beta.167 做'), page.includes('預定在 0.1.0-beta.166 做')].join('|'), 'true|false', '已定案那一行的預定版照排程欄,不照標題')
  })
  t('(c) docs-only:說明頁只改字 → 不上頁;改到元件標籤 / 不是說明頁 → 上頁', () => {
    eq(verdicts({ skip: 'docs-only' }).tsx, 'show', 'x.tsx 不是說明頁')
    eq(verdicts({ skip: 'docs-only' }).anat, 'skip', '說明頁只改字')
    const only = classify({ candidates: cands.filter((c) => c.path === ANAT), rows: rowsWith({ skip: 'docs-only' }), ctx: ctx() }).candidates[0]
    eq(only.verdict, 'skip', '說明頁')
    const comp = { ...headFiles, [ANAT]: 'export const A = () => <Button size="lg">新說明</Button>\n' }
    eq(classify({ candidates: cands.filter((c) => c.path === ANAT), rows: rowsWith({ skip: 'docs-only' }), ctx: ctx({ readHead: (p) => comp[p] ?? null }) }).candidates[0].verdict, 'show', '元件標籤')
    // 反例(核對 G4 (f)):多行 JSX 只改屬性那一行(size="md" → "lg"),那一行沒有標籤,仍是元件改動
    const multi = (size, text) => `export const A = () => (\n  <div>\n    <Button\n      variant="primary"\n      size="${size}"\n    >\n      送出\n    </Button>\n    <p>${text}</p>\n  </div>\n)\n`
    const docsVerdict = (b, h) => classify({ candidates: [{ id: `file:${ANAT}`, type: 'file', path: ANAT }], rows: rowsWith({ skip: 'docs-only' }), ctx: ctx({ readBase: () => b, readHead: () => h }) }).candidates[0].verdict
    eq(docsVerdict(multi('md', '舊說明'), multi('lg', '舊說明')), 'show', '多行標籤只改屬性行')
    eq(docsVerdict(multi('md', '舊說明'), multi('md', '新說明')), 'skip', '只改說明文字')
    eq(docsVerdict(multi('md', '舊說明'), multi('md', '舊說明').replace('      size="md"\n', '      size="md"\n      disabled\n')), 'show', '多行標籤只加一行屬性')
    eq(docsVerdict(multi('md', '舊說明').replace('      size="md"\n', '      size="md"\n      disabled\n'), multi('md', '舊說明')), 'show', '多行標籤只刪一行屬性')
    eq(componentTagLineSet('<Button\n  size="lg"\n  onClick={() => a > b}\n>\n  x\n</Button>').has(2), true, '大括號裡的 > 不算標籤結束')
    // 說明頁排版標籤(從 stories-helpers/ 匯入的 Td 等)裡的字 = 說明文字;它包的 DS 元件仍算元件;同名但不是從 stories-helpers 匯入 → 算元件
    const helperPage = (cell, from = '@/design-system/stories-helpers/anatomy/anatomy-utils') => `import { SpecLabel, Td as Cell } from '${from}'\nimport { Button } from '@/design-system/components/Button'\nexport const A = () => (\n  <table><tbody><tr>\n    ${cell}\n  </tr></tbody></table>\n)\n`
    eq([...docHelperNames(helperPage('')).values()].sort(), ['Cell', 'SpecLabel'], 'stories-helpers 匯入名(含 as)')
    eq(docsVerdict(helperPage('<Cell mono>h-tag-md · rounded-full</Cell>'), helperPage('<Cell mono>h-[var(--tag-height-md)] · rounded-full</Cell>')), 'skip', '說明表格的字')
    eq(docsVerdict(helperPage('<Cell><Button size="md">送出</Button></Cell>'), helperPage('<Cell><Button size="lg">送出</Button></Cell>')), 'show', '說明表格裡包的元件改了')
    eq(docsVerdict(helperPage('<Cell mono>h-tag-md</Cell>', './local-cell'), helperPage('<Cell mono>h-[var(--tag-height-md)]</Cell>', './local-cell')), 'show', '不是 stories-helpers 匯入的標籤 = 元件')
    // N8:stories-helpers/scene 與 examples/demo-actions 是真實範例的場景元件 → 換參數算範例改動;tutorial-page 的版面標籤不算
    const scene = (from, a) => `import { DemoConversation as Cell } from '${from}'\nexport const A = () => (\n  <div>\n    <Cell messages={${a}} />\n  </div>\n)\n`
    eq(docsVerdict(scene('@/design-system/stories-helpers/scene/agent-demo', 'a'), scene('@/design-system/stories-helpers/scene/agent-demo', 'b')), 'show', 'scene 場景元件換參數')
    eq(docsVerdict(scene('@/design-system/stories-helpers/examples/demo-actions', 'a'), scene('@/design-system/stories-helpers/examples/demo-actions', 'b')), 'show', 'demo-actions 場景元件換參數')
    eq(docsVerdict(scene('@/design-system/stories-helpers/examples/tutorial-page', 'a'), scene('@/design-system/stories-helpers/examples/tutorial-page', 'b')), 'skip', 'tutorial-page 版面標籤換參數')
  })
  // BL-540(2026-12-22 user 在頁上問「非元件也非元件範例的地方…不需要給我看吧」):說明文字的共用樣式、排版小工具、標準圖都收得進 docs-only
  const REVIEW = (name) => `packages/design-system/src/stories-helpers/${name}`
  const docsOnly = (path, over = {}) => verifyReason({ skip: 'docs-only' }, { id: `file:${path}`, type: BASELINE.test(path) ? 'baseline' : 'file', path }, ctx(over))
  t('BL-540 docs-only 共用樣式:只有 document-* 而且元件沒用到 → 不上頁;混進別的規則、元件用到了、查不到 → 上頁', () => {
    const css = REVIEW('document.css')
    const good = ':root {\n  --document-measure: 760px;\n}\n/* 說明 */\n@utility document-text {\n  @apply text-body-lg;\n  & > a { color: red; }\n}\n'
    const run = (head, users = () => [], base = null) => docsOnly(css, { readBase: () => base, readHead: () => head, styleUsers: users }).ok
    eq(run(good), true, '只給說明文字用')
    eq(run(good.replace('document-text', 'text-body-lg')), false, '改到元件也用的樣式名')
    eq(run(`${good}.ds-button { color: red; }\n`), false, '混進元件的規則')
    eq(run(good.replace('--document-measure', '--field-height-md')), false, ':root 裡改到元件的變數')
    eq(run(good, () => ['packages/design-system/src/components/X/x.tsx']), false, '元件用到了說明文字的樣式')
    eq(run(good, () => null), false, '查不到誰在用(量不到不當成沒有)')
    eq(run(readFileSync(new URL(`../../../${css}`, import.meta.url), 'utf8')), true, '真的那一份樣式檔')
    eq(['& button { height: 99px; }', '& * { color: red; }', '& > [role="tab"] { color: red; }', '& .ds-chip { gap: 0; }', '& :not(p) { color: red; }', '--field-height-md: 99px;', '@variant max-md { & .ds-chip { gap: 0; } }', '@variant max-md { & .document-table td :not(p, :has(> a)) { color: red; } }', '@variant max-md { & button:not(.a, :has(> :not(b))) { color: red; } }'].map((rule) => run(good.replace('& > a { color: red; }', rule))), [false, false, false, false, false, false, false, false, false], '說明樣式裡的巢狀規則改到裡面的元件')
    eq(run(good.replace('& > a { color: red; }', '@variant max-md { & .document-table > tbody > tr > td:last-child:not(.font-mono, :has(> :not(code, a))) { min-inline-size: 160px; } }')), true, '手機寬才套、只加寬說明表格的格子')
    eq(run(good.replace('& > a { color: red; }', '& > :where(* + *) { margin-block-start: 8px; }')), true, '只排子元素的間距')
    eq(run(good, () => [], '@utility field-text {\n}\n'), false, '這一版拿掉了元件的樣式')
  })
  t('BL-540 docs-only 排版小工具:document / section-heading 算說明排版、demo-actions 不算;examples/ 的每一支都要歸一邊(新檔漏列 → 紅)', () => {
    eq([docsOnly(REVIEW('examples/document.tsx')).ok, docsOnly(REVIEW('examples/section-heading.tsx')).ok, docsOnly(REVIEW('examples/demo-actions.tsx')).ok, docsOnly(REVIEW('scene/agent-demo.tsx')).ok], [true, true, false, false], '哪些算說明排版')
    const files = exampleHelperFiles()
    eq(files.filter((f) => DOC_LAYOUT_MODULES.test(f) === SCENE_MODULES.test(f)), [], 'examples/ 有檔兩邊都沒列或兩邊都列')
  })
  t('BL-1199 docs-only 標準圖:跟換圖工具同一支判定 —— 元件逐像素沒變 → 不上頁;元件變了、示範用字換了、新範例、量不到 → 一定上頁', () => {
    // 一頁 = 一段說明字(上)+ 一塊範例(下);鈕 = 範例裡的元件的灰階,說明字變短時範例往上移
    const page = ({ said = 40, top = 30, tone = 90, part = '鈕', at = [10, top, 60, 20] } = {}) => {
      const png = new PngImage({ width: 100, height: 100 })
      png.data.fill(255)
      const paint = (x, y, w, h, shade) => { for (let r = y; r < y + h; r++) for (let c = x; c < x + w; c++) png.data.fill(shade, (r * 100 + c) * 4, (r * 100 + c) * 4 + 3) }
      paint(10, 10, said, 8, 60)
      paint(10, top, 60, 20, tone)
      const root = { x: 10, y: top, w: 60, h: 20, at, tag: 'button', part: { s: part } }
      return { buf: PngImage.sync.write(png), measure: { roots: [root], boxes: [root], outline: [[part, 1]], census: { button: 1 }, texts: [{ doc: true, lines: [[10, 10, said, 8]], under: [0xffffffff], clear: [true] }], docText: 1 } }
    }
    const run = (head, { base = page(), baseHas = true, aligned = null } = {}) => {
      const one = (commit, { buf, measure }, has = true) => ({ ...rec(commit, buf), read: (f) => (f === 'x.png' && has ? buf : null), outlineOf: () => measure })
      return docsOnly(PNG, { sameMachine: { records: [one(BASE_SHA, base, baseHas), one(HEAD_SHA, head)], alignedOf: () => aligned } }).ok
    }
    const shorter = { said: 25, top: 22 }
    eq(run(page(shorter)), true, '說明字變短、元件往上移、一個像素沒變')
    eq(run(page()), true, '兩版圖一樣、骨架一樣')
    eq(run({ ...page(), measure: page({ part: '別的' }).measure }), false, '圖一樣、畫面外的骨架變了')
    eq(run(page({ ...shorter, tone: 91 })), false, '元件差 1(骨架一樣也要上頁:以前只比骨架會漏)')
    eq(run({ ...page(shorter), measure: { ...page(shorter).measure, boxes: null, roots: null } }), false, '沒量到範例')
    eq(run(page(shorter), { base: { ...page(), measure: null } }), false, '上一版沒有量測')
    eq(run(page(shorter), { baseHas: false }), false, '上一版沒有這一則')
    // 換了小數位置、邊緣差幾點:對齊重拍兩邊一樣才不上頁
    const [old, moved] = [page({ at: [10, 30.5, 60, 20] }), page({ ...shorter, tone: 91 })]
    const [{ key }] = alignEntryOf('x.png', captionSide({ read: () => old.buf, outlineOf: () => old.measure }, 'x.png'), captionSide({ read: () => moved.buf, outlineOf: () => moved.measure }, 'x.png')).pairs
    const shots = (one, sha) => ({ 'x.png': { pngSha256: createHash('sha256').update(one.buf).digest('hex'), shots: { [key]: sha } } })
    eq(run(moved, { base: old, aligned: { old: shots(old, 'a'), new: shots(moved, 'a') } }), true, '對齊重拍兩邊一樣')
    eq(run(moved, { base: old, aligned: { old: shots(old, 'a'), new: shots(moved, 'b') } }), false, '對齊重拍不一樣')
    eq(run(moved, { base: old }), false, '沒有對齊重拍')
    eq(docsOnly(PNG, { sameMachine: null }).ok, false, '沒帶同機量測')
  })
  t('BL-540 已拍板決定造成的標準圖:只來自列了那個編號的 commit → 不上頁(跟套圖同一支判定);混了別的 commit、讀不到、不是標準圖 → 上頁', () => {
    const rp = { skip: 'decided', backlog: B1, quote: '高度改成 28 就對了' }
    const mine = { sha: 'a'.repeat(40), subject: 'x', message: `高度(${B1})`, picture: ['packages/design-system/src/components/X/x.tsx'] }
    const other = { sha: 'd'.repeat(40), subject: 'y', message: '別的事', picture: ['packages/design-system/src/components/Y/y.tsx'] }
    const run = (commits, candidate = { id: `baseline:${PNG}`, type: 'baseline', path: PNG }) => verifyReason(rp, candidate, ctx({ pictureCommits: () => commits })).ok
    eq(run([mine]), true, '只有這個決定')
    eq(run([mine, other]), false, '混了別的改動')
    eq(run([other]), false, '沒有這個決定的 commit')
    eq(run(null), false, '讀不到 commit')
    eq(run([mine], { id: `file:${TSX}`, type: 'file', path: TSX }), false, '元件檔照舊要看過成品')
  })
  t('BL-540 依據是推的:引的規則標【AI 推導】→ 一定上頁;同一行別句才有標 → 照舊', () => {
    const line = (text) => ({ readBase: (q) => (q === SPEC_PATH ? `# X\n\n## 線\n\n${text}\n` : baseFiles[q] ?? null), readHead: (q) => (q === SPEC_PATH ? `# X\n\n## 線\n\n${text}\n` : q === TSX ? '// X 的線撐滿頁首\nexport const a = 2\n' : headFiles[q] ?? null) })
    const run = (text) => verifyReason({ skip: 'spec-restored', spec: `${SPEC_PATH}:5`, rule: 'X 的線撐滿頁首' }, { id: `file:${TSX}`, type: 'file', path: TSX }, ctx(line(text))).ok
    eq(run('X 的線撐滿頁首。'), true, '一般規則')
    eq(run('X 的線撐滿頁首【AI 推導】。'), false, '推的規則')
    eq(run('X 的線撐滿頁首。別的線畫一半【AI 推導】。'), true, '推的是另一句')
    eq(run('X 的線撐滿頁首。(【AI 推導】照側欄推的)'), false, '標記寫在句號後面的括號')
    eq(inferredRule('## 線\n\n> 本段【AI 推導】\nX 的線撐滿頁首。', 4, 'X 的線撐滿頁首'), true, '標記寫在緊接上面的引言')
    eq(inferredRule('## 線【AI 推導】\n\nX 的線撐滿頁首。', 3, 'X 的線撐滿頁首'), true, '標記寫在這一節的標題')
    eq(['# X【AI 推導】\n\n## 線\n\nX 的線撐滿頁首。', '## 線\n\n> 【AI 推導】\n\nX 的線撐滿頁首。', '## 線\n\n以下【AI 推導】:\nX 的線撐滿頁首。', '## 線\n\n- 頁首【AI 推導】\n  - X 的線撐滿頁首。'].map((s) => inferredRule(s, s.split('\n').length, 'X 的線撐滿頁首')), [true, true, true, true], '標記寫在上層標題、隔一行的引言、「以下」那一行、父項')
    eq(['## 別節【AI 推導】\n\n## 線\n\nX 的線撐滿頁首。', '## 線\n\n- 別條【AI 推導】\n- X 的線撐滿頁首。'].map((s) => inferredRule(s, s.split('\n').length, 'X 的線撐滿頁首')), [false, false], '推的是別節、別條')
  })
  t('(d) imperceptible:同機量測 tag ↔ head 每張 ≤ 門檻 → 不上頁;超過 / 沒量測 / 沒拍 tag / head 那份過期 / 儀器不同 / 缺圖 / 沒場景 / 尺寸不同 → 上頁', () => {
    const rp = { skip: 'imperceptible' }
    const why = (c, path = TSX) => classify({ candidates: cands.filter((x) => x.path === path), rows: rowsWith(rp), ctx: c }).candidates[0].checks[0].detail
    eq(verdicts(rp).png, 'skip', '基準圖的場景 150 像素(0.375%)')
    eq(verdicts(rp).tsx, 'skip', '元件目錄的場景 ≤ 門檻')
    eq(verdicts(rp, ctx({ sameMachine: { records: [rec(BASE_SHA, img(0)), rec(HEAD_SHA, img(199))] } })).tsx, 'skip', '199 像素')
    eq(verdicts(rp, ctx({ sameMachine: { records: [rec(BASE_SHA, img(0)), rec(HEAD_SHA, img(201))] } })).tsx, 'show', '201 像素 > 門檻')
    eq(/門檻/.test(why(ctx({ sameMachine: { records: [rec(BASE_SHA, img(0)), rec(HEAD_SHA, img(201))] } }))), true, '理由:超過門檻')
    eq(verdicts(rp, ctx({ sameMachine: null })).tsx, 'show', '沒有同機量測')
    eq(/沒有同機量測/.test(why(ctx({ sameMachine: null }))), true, '理由:沒有量測')
    eq(verdicts(rp, ctx({ sameMachine: { records: [rec(HEAD_SHA, img(0))] } })).tsx, 'show', '沒拍上一個發布 tag')
    eq(/沒有上一個發布 tag/.test(why(ctx({ sameMachine: { records: [rec(HEAD_SHA, img(0))] } }))), true, '理由:沒拍 tag')
    const older = { records: [rec(BASE_SHA, img(0)), rec(OLD_SHA, img(0))] }
    eq(verdicts(rp, ctx({ sameMachine: older, renderingChangesBetween: () => [] })).tsx, 'skip', '量測那份之後只改了不進建置的檔(帳本)')
    eq(verdicts(rp, ctx({ sameMachine: older, renderingChangesBetween: () => ['packages/design-system/src/components/X/x.tsx'] })).tsx, 'show', '量測那份之後又改了會進建置的檔')
    eq(/要重拍/.test(why(ctx({ sameMachine: older, renderingChangesBetween: () => ['package-lock.json'] }))), true, '理由:要重拍')
    eq(verdicts(rp, ctx({ sameMachine: { records: [rec(BASE_SHA, img(0)), rec(HEAD_SHA, img(0), 'j'.repeat(64))] } })).tsx, 'show', '儀器不同')
    eq(/儀器不同/.test(why(ctx({ sameMachine: { records: [rec(BASE_SHA, img(0)), rec(HEAD_SHA, img(0), 'j'.repeat(64))] } }))), true, '理由:儀器不同')
    eq(verdicts(rp, ctx({ sameMachine: { records: [rec(BASE_SHA, img(0)), rec(HEAD_SHA, null)] } })).tsx, 'show', 'head 那份缺圖 / sha256 不符')
    eq(verdicts(rp, ctx({ shots: () => [] })).tsx, 'show', '沒有場景拍到它')
    eq(verdicts(rp, ctx({ sameMachine: { records: [rec(BASE_SHA, img(0)), rec(HEAD_SHA, img(0, 100))] } })).tsx, 'show', '尺寸不同')
    eq(verdicts(rp).anat, 'show', '範例檔只看從它出的場景;這支說明頁沒有場景')
    // 補拍:沒有 curated 場景的範例檔,量測補拍它的 story(記在那份量測的 extras)→ 量得到
    const withExtra = (headN) => ({ records: [
      { ...rec(BASE_SHA, img(0)), extras: { 'extra--a.png': 'x-anat--a' }, read: (f) => (f === 'x.png' || f === 'extra--a.png' ? img(0) : null) },
      { ...rec(HEAD_SHA, img(0)), extras: { 'extra--a.png': 'x-anat--a' }, read: (f) => (f === 'x.png' ? img(0) : f === 'extra--a.png' ? img(headN) : null) },
    ] })
    eq(verdicts(rp, ctx({ sameMachine: withExtra(0) })).anat, 'skip', '補拍的 story 沒變')
    eq(verdicts(rp, ctx({ sameMachine: withExtra(201) })).anat, 'show', '補拍的 story 超過門檻')
    eq(verdicts(rp, ctx({ sameMachine: withExtra(201) })).tsx, 'skip', '補拍只量範例檔自己;元件檔照 curated 場景')
    eq(verdicts(rp, ctx({ sameMachine: { records: [{ ...rec(BASE_SHA, img(0)), extras: {} }, { ...rec(HEAD_SHA, img(0)), extras: { 'extra--a.png': 'x-anat--a' } }] } })).anat, 'show', '補拍的只有 head 那份有 = 缺圖')
    // 每個候選量哪幾張
    const all = [...SHOTS, { file: 'y.png', id: 'y', dir: 'packages/design-system/src/components/Y', story: 'packages/design-system/src/components/Y/y.stories.tsx' }]
    eq(shotsFor(TSX, all).map((s) => s.file), ['x.png'], '元件目錄')
    eq(shotsFor('packages/design-system/src/components/Y/y.stories.tsx', all).map((s) => s.file), ['y.png'], '範例檔')
    eq(shotsFor('packages/design-system/src/tokens/uiSize/uiSize.css', all).length, 2, '共用層 = 全部')
    eq(shotsFor(PNG, all).map((s) => s.file), ['x.png'], '基準圖 = 同一個場景')
    // 共用層:範例檔這版自己改了的場景歸它自己的條目;沒改的場景照樣要 ≤ 門檻
    const CSS = { id: 'css', type: 'file', path: 'packages/design-system/src/styles/base.css' }
    const Y_STORY = 'packages/design-system/src/components/Y/y.stories.tsx'
    const two = [...SHOTS, { file: 'y.png', id: 'y', dir: 'packages/design-system/src/components/Y', story: Y_STORY }]
    const rec2 = (commit, x, y) => ({ commit, instrument: 'i'.repeat(64), read: (f) => ({ 'x.png': x, 'y.png': y })[f] ?? null })
    const shared = (x, changed) => classify({ candidates: [CSS], rows: rowsWith(rp, [CSS.path]), ctx: ctx({ shots: () => two, changedStories: new Set(changed), sameMachine: { records: [rec2(BASE_SHA, img(0), img(0)), rec2(HEAD_SHA, img(x), img(900))] } }) }).candidates[0].verdict
    eq(shared(0, []), 'show', '共用層:y 場景 900 像素、y 的範例檔沒改 → 上頁')
    eq(shared(0, [Y_STORY]), 'skip', '共用層:y 的範例檔這版自己改了 → 歸它;x 沒差')
    eq(shared(201, [Y_STORY]), 'show', '共用層:歸掉 y 之後 x 仍超過門檻')
    eq(renderingChanges(['packages/design-system/ds-changes.json', 'governance/backlog/items.json', 'scripts/x.mjs', 'packages/design-system/src/components/X/x.spec.md']), [], '不進建置')
    eq(renderingChanges(['package-lock.json', 'packages/design-system/src/components/X/x.tsx', '.storybook/preview.tsx']).length, 3, '進建置')
    // 讀量測目錄:sha256 核對;子目錄名 ≠ commit / 格式不對 → 丟出(不當成沒有)
    const dir = mkdtempSync(join(tmpdir(), 'review-page-sm-'))
    const write = (commit, buf, over = {}) => { mkdirSync(join(dir, commit), { recursive: true }); writeFileSync(join(dir, commit, 'x.png'), buf); writeFileSync(join(dir, commit, 'measure.json'), JSON.stringify({ format: SAME_MACHINE_FORMAT, commit, instrument: 'i'.repeat(64), shots: { 'x.png': createHash('sha256').update(buf).digest('hex') }, review: { 'x.png': { roots: [{ x: 0, y: 0, w: 10, h: 10, tag: 'div' }] } }, states: { 'x.png': [] }, interact: [], ...over })) }
    write(BASE_SHA, img(0))
    write(HEAD_SHA, img(201))
    const loaded = loadSameMachine(dir)
    eq(verdicts(rp, ctx({ sameMachine: loaded })).tsx, 'show', '讀進來的量測:201 像素')
    writeFileSync(join(dir, HEAD_SHA, 'x.png'), img(100))
    eq(loaded.records.find((r) => r.commit === HEAD_SHA).read('x.png'), null, '圖被換掉(sha256 不符)= 量不到')
    write(HEAD_SHA, img(100))
    eq(verdicts(rp, ctx({ sameMachine: loadSameMachine(dir) })).tsx, 'skip', '讀進來的量測:100 像素')
    write(HEAD_SHA, img(100), { extras: { 'extra--a.png': 'x-anat--a' } })
    eq(loadSameMachine(dir).records.find((r) => r.commit === HEAD_SHA).extras, { 'extra--a.png': 'x-anat--a' }, '補拍清單跟著量測讀進來')
    eq(loadSameMachine(dir).records.find((r) => r.commit === HEAD_SHA).roots('x.png'), [{ x: 0, y: 0, w: 10, h: 10, tag: 'div' }], '範例框跟著量測讀進來')
    // 舊格式(v1:沒有範例框、沒有狀態圖;v2:只有滑過狀態圖)→ 丟出並指名重拍(讀進來會把靜態圖拍不到的改動當成看不出)
    const oldThrew = (over) => { write(HEAD_SHA, img(100), over); try { loadSameMachine(dir); return '' } catch (e) { return e.message } }
    eq(/舊格式沒有範例框與狀態圖/.test(oldThrew({ format: 'review-page-same-machine-v1', review: undefined, states: undefined, interact: undefined })), true, 'v1 舊格式 → 丟出、指名重拍')
    eq(/舊格式沒有點擊與鍵盤聚焦的狀態圖/.test(oldThrew({ format: 'review-page-same-machine-v2', interact: undefined })), true, 'v2 舊格式 → 丟出、指名重拍')
    eq(loadSameMachine((write(HEAD_SHA, img(100), { interact: ['x.png'] }), dir)).records.find((r) => r.commit === HEAD_SHA).interact.has('x.png'), true, '另拍點擊 / 聚焦的場景跟著量測讀進來')
    // 標成現行格式、卻沒有範例框 / 狀態圖 / 點擊聚焦場景清單的紀錄(手改格式字串)→ 一樣丟出
    for (const drop of ['review', 'states', 'interact']) {
      write(HEAD_SHA, img(100), { [drop]: undefined })
      let thrown = false
      try { loadSameMachine(dir) } catch { thrown = true }
      eq(thrown, true, `現行格式缺 ${drop} → 丟出`)
    }
    write(HEAD_SHA, img(100))
    write(OLD_SHA, img(0), { commit: HEAD_SHA })
    let threw = false
    try { loadSameMachine(dir) } catch { threw = true }
    eq(threw, true, '子目錄名 ≠ commit')
    // 門檻接線:真的 PNG 走 classifyDiff
    eq(pngDiffOf(img(0), img(199)).verdict, 'within-budget', '199 像素')
    eq(pngDiffOf(img(0), img(201)).verdict, 'content-change', '201 像素')
  })
  // ── BL-329:範例框與逐列滑過的狀態圖(兩面:拿掉狀態圖 / 範例框 → 回到「只看整張靜態圖」的舊判定,必須看得出差別)──
  const paint = (rects, size = 200) => { const pg = new PngImage({ width: size, height: size }); pg.data.fill(255); for (const [x, y, w, h] of rects) for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) { if (xx < 0 || yy < 0 || xx >= size || yy >= size) continue; const k = (yy * size + xx) * 4; pg.data[k] = pg.data[k + 1] = pg.data[k + 2] = 0 } return PngImage.sync.write(pg) }
  const STORY_X = SHOTS[0].story
  const STATE = 'x--hover-r0-0.png'
  const ROOT = [{ x: 20, y: 100, w: 110, h: 40, tag: 'div' }]
  const TEXT = [20, 20, 50, 4] // 說明字 200 像素
  const COMP = [30, 110, 40, 10] // 範例裡的元件
  const rec3 = (commit, files, roots = {}, states = {}) => ({ commit, instrument: 'i'.repeat(64), read: (f) => files[f] ?? null, roots: (f) => roots[f] ?? null, statesOf: (f) => states[f] ?? [] })
  const exampleFiles = { base: 'export const A = () => <TreeView><TreeItem label="團隊" /></TreeView>\n', head: 'export const A = () => <TreeView><TreeItem label="團隊" inlineActions={acts} /></TreeView>\n' }
  const exCand = { id: `file:${STORY_X}`, type: 'file', path: STORY_X }
  const exCtx = (base, head) => ctx({ readBase: (q) => (q === STORY_X ? exampleFiles.base : baseFiles[q] ?? null), readHead: (q) => (q === STORY_X ? exampleFiles.head : headFiles[q] ?? null), sameMachine: { records: [base, head] }, touchShot: makeTouchDiffer() })
  const exJudge = (c, cand = exCand) => classify({ candidates: [cand], rows: rowsWith({ skip: 'imperceptible' }, [cand.path]), ctx: c }).candidates[0]
  t('BL-329 範例框:逐塊比改前改後;說明字多一行、範例整塊往下移 → 範例沒變;範例裡變了 / 框數不同 → 碰到;沒記框 → 量不到', () => {
    const base = paint([TEXT, COMP])
    eq(rootsTouched(base, ROOT, paint([[20, 20, 60, 4], COMP]), ROOT).touched, false, '只有說明字變')
    const shifted = [{ ...ROOT[0], y: 120 }]
    eq(rootsTouched(base, ROOT, paint([TEXT, [20, 30, 50, 4], [30, 130, 40, 10]]), shifted).touched, false, '說明字多一行、範例整塊下移 20')
    eq(rootsTouched(base, ROOT, paint([TEXT, COMP, [100, 110, 15, 10]]), ROOT).touched, true, '範例框裡多兩顆鈕')
    eq(rootsTouched(base, ROOT, paint([TEXT, COMP]), [...ROOT, { x: 0, y: 0, w: 5, h: 5, tag: 'div' }]).touched, true, '框數不同')
    eq(rootsTouched(base, ROOT, paint([TEXT, COMP]), [{ ...ROOT[0], h: 41 }]).touched, true, '框大小不同')
    eq(rootsTouched(base, null, paint([TEXT, COMP]), ROOT).touched, null, '沒記框 = 量不到')
    eq(rootsTouched(base, [], paint([TEXT, COMP]), []).touched, null, '畫面裡沒有範例框 = 量不到')
    const low = [{ x: 20, y: 180, w: 110, h: 40, tag: 'div' }]
    eq(rootsTouched(paint([[30, 185, 40, 10]]), low, paint([[20, 20, 50, 4], [30, 195, 40, 5]]), [{ ...low[0], y: 190 }]).touched, false, '下移後超出圖的部分不比,看得到的部分一樣(上方說明字多了一段)')
    // 核對第 5 點實例(名片卡整塊往左 4 像素):內容一樣但整塊左右移 / 上下移而框外沒有任何差異 → 範例本身移了,算碰到;對照組 = 上面「說明字多一行、範例整塊下移」→ 沒碰到
    const card = [{ x: 24, y: 100, w: 40, h: 20, tag: 'div' }]
    eq(rootsTouched(paint([TEXT, [30, 105, 20, 10]]), card, paint([TEXT, [26, 105, 20, 10]]), [{ ...card[0], x: 20 }]), { touched: true, detail: '第 1 塊範例整塊往左 4 像素、內容不變' }, '整塊往左 4 像素 → 碰到')
    eq(rootsTouched(paint([TEXT, [30, 105, 20, 10]]), card, paint([TEXT, [30, 109, 20, 10]]), [{ ...card[0], y: 104 }]).touched, true, '整塊往下、框外沒有差異 → 碰到')
  })
  t('BL-329 補拍:改到的範例檔裡每一則讀者看得到、不是 curated 的 story 都拍(檔裡有 curated 場景也一樣);test-only / curated / 沒改的檔不拍', () => {
    const F = './packages/design-system/src/components/X/x.stories.tsx'
    const entries = [
      { type: 'story', id: 'x--curated', importPath: F },
      { type: 'story', id: 'x--row-actions', importPath: F },
      { type: 'story', id: 'x--contract', importPath: F, tags: ['test-only', 'play-fn'] },
      { type: 'docs', id: 'x--docs', importPath: F },
      { type: 'story', id: 'y--other', importPath: './packages/design-system/src/components/Y/y.stories.tsx' },
    ]
    eq(extraStoriesFrom(entries, new Set([F.slice(2)]), ['x--curated']).map((x) => x.id), ['x--row-actions'], '同檔有 curated 場景,這版改的另一則照補拍(161 BL-272 那一則就是這樣漏的)')
    eq(extraStoriesFrom(entries, new Set(), ['x--curated']), [], '沒改到的檔不補拍')
  })
  t('BL-329 只在滑過時有變:靜態圖一樣、逐列滑過的狀態圖超過門檻 → 上頁;拿掉狀態圖(舊儀器)→ 判成看不出(兩面)', () => {
    const files = (state) => ({ 'x.png': paint([TEXT, COMP]), [STATE]: state })
    const states = { 'x.png': [{ file: STATE, key: 'r0-0', label: 'Engineering' }] }
    const roots = { 'x.png': ROOT, [STATE]: ROOT }
    const withState = ctx({ sameMachine: { records: [rec3(BASE_SHA, files(paint([TEXT, COMP])), roots, states), rec3(HEAD_SHA, files(paint([TEXT, COMP, [90, 105, 30, 30]])), roots, states)] }, touchShot: makeTouchDiffer() })
    const tsx = cands.filter((c) => c.path === TSX)
    const judge = (c) => classify({ candidates: tsx, rows: rowsWith({ skip: 'imperceptible' }, [TSX]), ctx: c }).candidates[0]
    eq(judge(withState).verdict, 'show', '滑過「Engineering」多兩顆鈕(900 像素)')
    eq(judge(withState).checks[0].detail.includes(STATE), true, '理由指名那張狀態圖')
    const noState = ctx({ sameMachine: { records: [rec3(BASE_SHA, files(null), roots), rec3(HEAD_SHA, files(null), roots)] }, touchShot: makeTouchDiffer() })
    eq(judge(noState).verdict, 'skip', '對照組:沒有狀態圖 → 舊判定看不出')
    // 狀態圖只在一份量測裡(另一份那一列滑不到)→ 缺圖 = 量不到,不當成看不出
    const oneSide = ctx({ sameMachine: { records: [rec3(BASE_SHA, files(null), roots), rec3(HEAD_SHA, files(paint([TEXT, COMP])), roots, states)] }, touchShot: makeTouchDiffer() })
    eq(judge(oneSide).verdict, 'show', '狀態圖只在一份量測裡')
    eq(withStates([SHOTS[0]], { statesOf: () => [] }, { statesOf: (f) => states[f] ?? [] }).map((x) => x.file), ['x.png', STATE], '狀態圖接在場景後面')
  })
  t('BL-329 範例檔改到元件:差異只在說明字(範例框前後一樣)→ 靜態圖拍不到、上頁;範例框裡拍到變化 → 照門檻;量不到框 → 上頁', () => {
    const roots = { 'x.png': ROOT }
    const textOnly = exCtx(rec3(BASE_SHA, { 'x.png': paint([TEXT, COMP]) }, roots), rec3(HEAD_SHA, { 'x.png': paint([[20, 20, 54, 4], COMP]) }, roots))
    const miss = exJudge(textOnly)
    eq(miss.verdict, 'show', '只有說明字變(16 像素,在門檻內)')
    eq(miss.checks[0].detail.startsWith(STATIC_MISS) && miss.checks[0].staticMiss === true, true, '理由:靜態圖拍不到')
    const inside = exCtx(rec3(BASE_SHA, { 'x.png': paint([TEXT, COMP]) }, roots), rec3(HEAD_SHA, { 'x.png': paint([[20, 20, 54, 4], COMP, [100, 110, 4, 4]]) }, roots))
    eq(exJudge(inside).verdict, 'skip', '範例框裡拍到 16 像素的變化(門檻內)= 看不出')
    const noRoots = exCtx(rec3(BASE_SHA, { 'x.png': paint([TEXT, COMP]) }), rec3(HEAD_SHA, { 'x.png': paint([[20, 20, 54, 4], COMP]) }))
    eq(exJudge(noRoots).verdict, 'show', '量不到範例框')
    eq(/量不到範例框/.test(exJudge(noRoots).checks[0].detail), true, '理由:量不到範例框')
    // 對照組:範例檔沒改到元件(只改 <p> 說明字)→ 不要求拍到範例框裡的變化
    const prose = { id: `file:${STORY_X}`, type: 'file', path: STORY_X }
    const proseCtx = ctx({ readBase: (q) => (q === STORY_X ? 'export const A = () => <p>舊</p>\n' : null), readHead: (q) => (q === STORY_X ? 'export const A = () => <p>新</p>\n' : null), sameMachine: textOnly.sameMachine, touchShot: makeTouchDiffer() })
    eq(exJudge(proseCtx, prose).verdict, 'skip', '對照組:沒改到元件的範例檔照門檻')
    // 小小一塊整個換掉、或很淡的一塊不見:佔整張都遠低於 0.5%,照樣上頁
    for (const [name, box, tone] of [['25 像素的小圖示', [100, 110, 5, 5], 0], ['很淡的一塊(#f5f5f5)', [100, 110, 12, 12], 0xf5]]) {
      const buf = paint([TEXT, COMP]), pg = PngImage.sync.read(buf), [x, y, w, h] = box
      for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) pg.data.fill(tone, (yy * pg.width + xx) * 4, (yy * pg.width + xx) * 4 + 3)
      const got = exJudge(exCtx(rec3(BASE_SHA, { 'x.png': buf }, roots), rec3(HEAD_SHA, { 'x.png': PngImage.sync.write(pg) }, roots)))
      eq([got.verdict, /最大一塊差 \d+ 個像素/.test(got.checks[0].detail)], ['show', true], name)
      eq(rootsTouched(buf, [ROOT].flat(), PngImage.sync.write(pg), [ROOT].flat()).touched, true, `${name}:範例框裡算碰到`)
    }
  })
  t('BL-329 互動當下才畫得出來的樣子:hover / focus / active 變體與偽類、滑過 / 聚焦事件的增刪改才算;靜止樣子、同檔搬位置、註解不算', () => {
    const X = 'a.tsx'
    eq(interactionOnlyChanges(X, '<b className="h-tag-sm hover:bg-a" />', '<b className="h-tag-md hover:bg-a" />'), [], '只改靜止的 class')
    eq(interactionOnlyChanges(X, '<b className="hover:bg-a" />', '<b className="hover:bg-b" />'), ['hover:bg-a', 'hover:bg-b'], '滑過的底色換了')
    eq(interactionOnlyChanges(X, '<b className="p-1" />', '<b className="p-1 group-hover/tree-item:hover-reveal-expanded" />'), ['group-hover/tree-item:hover-reveal-expanded'], '多了滑過才出現')
    eq(interactionOnlyChanges(X, '<b className="data-[state=open]:focus-visible:ring-1" />', '<b className="data-[state=open]:focus-visible:ring-2" />'), ['data-[state=open]:focus-visible:ring-1', 'data-[state=open]:focus-visible:ring-2'], '前綴鏈 + 聚焦')
    eq(interactionOnlyChanges(X, '<a className="hover:bg-a" /><b />', '<b /><a className="hover:bg-a" />'), [], '同檔搬位置')
    eq(interactionOnlyChanges(X, '// hover:bg-a\n<b />', '// hover:bg-b\n<b />'), [], '註解')
    eq(interactionOnlyChanges(X, '<b />', '<b onMouseEnter={f} />'), ['onMouseEnter'], '滑鼠進入事件')
    eq(interactionOnlyChanges('a.css', '.a:hover { color: red }\n.b { color: red }', '.a:hover { color: blue }\n.b { color: blue }'), ['.a:hover { color: blue }', '.a:hover { color: red }'], 'css:只算帶 :hover 的規則')
    eq(interactionOnlyChanges(X, '<b className="data-[state=open]:bg-a" />', '<b className="data-[state=open]:bg-b aria-expanded:rotate-180" />'), ['aria-expanded:rotate-180', 'data-[state=open]:bg-a', 'data-[state=open]:bg-b'], '點開以後的樣子')
    eq(interactionOnlyChanges('a.css', '[data-state="open"] > .c { color: red }', '[data-state="open"] > .c { color: blue }').length, 2, 'css:點開狀態的規則')
    eq(interactionOnlyChanges(X, '<b className="data-[state=closed]:bg-a" />', '<b className="data-[state=closed]:bg-b" />'), [], '收起(預設)的樣子靜止就拍得到,不算')
    eq(interactionOnlyChanges('a.spec.md', 'hover:bg-a', 'hover:bg-b'), [], '不是程式 / 樣式檔')
  })
  t('BL-329 元件檔只改滑過樣子:沒有狀態圖拍到 → 靜態圖拍不到;靜止一樣、狀態圖拍到 → 只在滑過時有變(不套門檻);靜止也變了 → 照門檻;聚焦 → 要鍵盤聚焦狀態圖;按下 → 一律上頁;只改靜止樣子 → 照舊', () => {
    const files = (b, h) => ({ readBase: (q) => (q === TSX ? b : baseFiles[q] ?? null), readHead: (q) => (q === TSX ? h : headFiles[q] ?? null) })
    const still = paint([TEXT, COMP])
    const roots = { 'x.png': ROOT, [STATE]: ROOT }
    const states = { 'x.png': [{ file: STATE, key: 'r0-0', label: 'Engineering' }] }
    const judge = (src, stateHead, staticHead = still) => {
      const c = ctx({ ...src, sameMachine: { records: [rec3(BASE_SHA, { 'x.png': still, ...(stateHead ? { [STATE]: still } : {}) }, roots, stateHead ? states : {}), rec3(HEAD_SHA, { 'x.png': staticHead, ...(stateHead ? { [STATE]: stateHead } : {}) }, roots, stateHead ? states : {})] }, touchShot: makeTouchDiffer() })
      const tsx = [{ id: `file:${TSX}`, type: 'file', path: TSX }]
      return classify({ candidates: tsx, rows: rowsWith({ skip: 'imperceptible' }, [TSX]), ctx: c }).candidates[0]
    }
    const hover = files('<b className="hover:bg-a" />', '<b className="hover:bg-b" />')
    const none = judge(hover, null)
    eq([none.verdict, none.checks[0].staticMiss, /改到滑過當下才畫得出來的樣子/.test(none.checks[0].detail)], ['show', true, true], '沒有狀態圖')
    eq(judge(hover, still).verdict, 'show', '有狀態圖、範例框裡沒拍到變化')
    const small = paint([TEXT, COMP, [100, 110, 4, 4]])
    const only = judge(hover, small)
    eq([only.verdict, only.checks[0].detail.startsWith('只在滑過時有變')], ['show', true], '靜止一樣、狀態圖在範例框裡拍到 16 像素(門檻內)= 只在滑過時有變')
    eq(judge(hover, small, small).verdict, 'skip', '對照組:靜止那張範例框也一樣變了(分不出是滑過才有的)→ 照門檻')
    const focus = judge(files('<b className="focus-visible:ring-1" />', '<b className="focus-visible:ring-2" />'), small, small)
    eq([focus.verdict, /改到聚焦當下才畫得出來的樣子.*量的場景裡沒有鍵盤聚焦的狀態圖/.test(focus.checks[0].detail)], ['show', true], '聚焦:只有滑過狀態圖拍到變化,沒有鍵盤聚焦狀態圖 → 上頁')
    const press = judge(files('<b className="active:bg-a" />', '<b className="active:bg-b" />'), small, small)
    eq([press.verdict, /改到按下當下才畫得出來的樣子/.test(press.checks[0].detail)], ['show', true], '按下:沒有按住不放的量具 → 一律上頁')
    eq(judge(files('<b className="h-tag-sm hover:bg-a" />', '<b className="h-tag-md hover:bg-a" />'), null).verdict, 'skip', '對照組:只改靜止樣子 → 照門檻')
    const open = files('<b className="data-[state=open]:bg-a" />', '<b className="data-[state=open]:bg-b" />')
    const openMiss = judge(open, null)
    eq([openMiss.verdict, /改到點開以後才畫得出來的樣子/.test(openMiss.checks[0].detail)], ['show', true], '點開:沒有一張拍到範例框裡的變化')
    eq(judge(open, null, small).verdict, 'skip', '點開:靜止那張(例:預設打開的範例)在範例框裡拍到變化(門檻內)→ 照門檻')
  })
  t('BL-329 只在滑過時有變:靜止那張範例框一樣、狀態圖範例框不同 → 上頁(整張門檻內也一樣);靜止那張量不到框 → 上頁;狀態圖一樣 → 照門檻', () => {
    const still = paint([TEXT, COMP])
    const states = { 'x.png': [{ file: STATE, key: 'r0-1', label: '2026 Q4 路線圖' }] }
    const judge = (stateHead, staticRoots = ROOT) => {
      const roots = (r) => ({ 'x.png': r, [STATE]: ROOT })
      const c = ctx({ sameMachine: { records: [rec3(BASE_SHA, { 'x.png': still, [STATE]: still }, roots(staticRoots), states), rec3(HEAD_SHA, { 'x.png': still, [STATE]: stateHead }, roots(staticRoots), states)] }, touchShot: makeTouchDiffer() })
      const tsx = cands.filter((x) => x.path === TSX)
      return classify({ candidates: tsx, rows: rowsWith({ skip: 'imperceptible' }, [TSX]), ctx: c }).candidates[0]
    }
    const plus = paint([TEXT, COMP, [110, 112, 4, 4]]) // 多一顆小鈕:16 像素,整張 0.04%
    const r = judge(plus)
    eq([r.verdict, /只在滑過時有變.*2026 Q4 路線圖/.test(r.checks[0].detail)], ['show', true], '多一顆小鈕(門檻內)')
    eq(/量不到/.test(judge(plus, null).checks[0].detail) && judge(plus, null).verdict === 'show', true, '靜止那張量不到框')
    eq(judge(still).verdict, 'skip', '對照組:狀態圖也一樣 → 照門檻')
  })
  t('BL-329 檢視頁的圖:拍到範例變化的狀態圖排第一、圖說寫滑過第幾列;只拍到說明字的那張照實寫;都沒拍到範例變化 → 「靜態圖拍不到」一行', () => {
    const HEAD40 = 'c'.repeat(40)
    const roots = { 'x.png': ROOT, [STATE]: ROOT }
    const states = { 'x.png': [{ file: STATE, key: 'r0-0', label: 'README.md' }] }
    const twoLines = paint([TEXT, [20, 30, 80, 4], COMP]) // 說明字多 320 像素(超過門檻),範例沒變
    const page = (base, head) => {
      const c = exCtx(base, head)
      const { items } = classify({ candidates: [exCand], rows: rowsWith(undefined, [STORY_X]), ctx: c })
      const sm = pageFigures(items, c)
      return { sm, f: sm.figures[items[0].id], pg: renderPage({ version: '9.9.9', base: 'v9.9.8', head: HEAD40, repo: '/r', items, decisions: [], preview: '', ...sm }) }
    }
    const both = page(rec3(BASE_SHA, { 'x.png': paint([TEXT, COMP]), [STATE]: paint([TEXT, COMP]) }, roots, states), rec3(HEAD_SHA, { 'x.png': twoLines, [STATE]: paint([TEXT, COMP, [100, 110, 15, 15]]) }, roots, states))
    eq([both.f.shots.map((x) => x.file), both.f.textOnly], [[STATE], ['x.png']], '拍到範例變化的狀態圖上頁;只拍到說明字的那張不上頁(SKILL 決策頁第 2 點)')
    eq(both.f.staticMiss, null, '有拍到 → 沒有「靜態圖拍不到」')
    eq([both.pg.html.includes('滑過範例裡第 1 列時拍的'), both.pg.html.includes('另外 1 個畫面只有範例以外的說明字變了')], [true, true], '圖說:滑過第幾列;只拍到說明字的那張照實寫一行')
    eq(jargonProblems(both.pg.html), [], '列名(README.md)只進出處,圖說白話')
    eq(both.pg.html.includes('滑過「README.md」'), true, '列名在出處')
    const textOnly = page(rec3(BASE_SHA, { 'x.png': paint([TEXT, COMP]) }, roots), rec3(HEAD_SHA, { 'x.png': twoLines }, roots))
    eq([textOnly.f.shots.length, textOnly.f.textOnly], [0, ['x.png']], '只拍到說明字的那張不放')
    eq(textOnly.f.staticMiss.kind === 'example' && textOnly.f.staticMiss.detail.startsWith(STATIC_MISS), true, '靜態圖拍不到(機器理由)')
    eq(/<p class="no-figure" data-static-miss>靜態圖拍不到:這個範例改到了元件[^<]*拍到的差異只在說明文字/.test(textOnly.pg.html), true, '頁上一行「靜態圖拍不到」')
    eq(pageProblems(filled(textOnly.pg.html), textOnly.pg.manifest, { currentHead: HEAD40, readImage: rd(textOnly.pg) }), [], '驗頁綠(骨架、白話、圖都對)')
    eq(pageProblems(textOnly.pg.html.replace(/<p class="no-figure" data-static-miss>[^<]*<\/p>/, ''), textOnly.pg.manifest, { currentHead: HEAD40 }).length > 0, true, '拿掉「靜態圖拍不到」那一行 → 驗頁紅(骨架被改)')
    eq(textOnly.pg.manifest.figures[Object.keys(textOnly.pg.manifest.figures)[0]].staticMiss !== null, true, 'manifest 記下靜態圖拍不到')
    // 核對必修 1 同族:狀態圖改前改後點到的不是同一個(名字不同)→ 不算「拍到範例變化」,照實寫靜態圖拍不到;對照組 = 上面 both(名字一樣、拍到 → 沒有這一行)
    const renamed = { 'x.png': [{ file: STATE, key: 'r0-0', label: '2026 Q4 路線圖' }] }
    const swappedState = page(rec3(BASE_SHA, { 'x.png': paint([TEXT, COMP]), [STATE]: paint([TEXT, COMP]) }, roots, states), rec3(HEAD_SHA, { 'x.png': paint([TEXT, COMP]), [STATE]: paint([TEXT, COMP, [100, 110, 15, 15]]) }, roots, renamed))
    eq([swappedState.f.shots.length, swappedState.f.staticMiss?.kind ?? null, /^沒有圖:1 張圖不能拿來比/.test(swappedState.f.none ?? '')], [0, 'example', true], '點到不同的狀態圖不算拍到 → 靜態圖拍不到 + 不能拿來比')
    // 只在滑過時有變、整張差異在門檻內(161 BL-272「列上的操作」多一顆小鈕):那張狀態圖照放,圖說照實寫
    const tiny = page(rec3(BASE_SHA, { 'x.png': paint([TEXT, COMP]), [STATE]: paint([TEXT, COMP]) }, roots, states), rec3(HEAD_SHA, { 'x.png': paint([TEXT, COMP]), [STATE]: paint([TEXT, COMP, [110, 112, 4, 4]]) }, roots, states))
    eq(tiny.f.shots.map((x) => [x.file, x.verdict, x.stateOnly]), [[STATE, 'within-budget', true]], '門檻內的滑過狀態圖照放')
    eq(tiny.pg.html.includes('靜止時這個範例前後一樣,滑過時不一樣'), true, '圖說:只在滑過時看得到')
    eq(pageProblems(filled(tiny.pg.html), tiny.pg.manifest, { currentHead: HEAD40, readImage: rd(tiny.pg) }), [], '驗頁綠')
    const block = page(rec3(BASE_SHA, { 'x.png': paint([TEXT, COMP]) }, roots), rec3(HEAD_SHA, { 'x.png': paint([TEXT, COMP, [100, 110, 10, 10]]) }, roots))
    eq(block.pg.html.includes('改前改後有一小塊不一樣'), true, '圖說:只有一塊超過門檻,不寫百分比超過')
  })
  t('BL-329 事件處理 / 狀態邏輯:改到的行碰到 on* / handle* / set*( / useState 等才算;只改 class、同檔搬位置、註解不算;哪些場景另拍點擊與鍵盤聚焦', () => {
    const X = 'a.tsx'
    eq(eventOrStateChanges(X, '<b onClick={() => setOpen(true)} />', '<b onClick={() => setOpen(false)} />'), ['<b onClick={() => setOpen(false)} />', '<b onClick={() => setOpen(true)} />'], '點了之後做的事換了')
    eq(eventOrStateChanges(X, 'const [open, setOpen] = useState(false)', 'const [open, setOpen] = useState(true)').length, 2, '狀態的初始值換了')
    eq(eventOrStateChanges(X, 'if (e.key === "Enter") go()', 'if (e.key === " ") go()').length, 2, '按哪個鍵換了')
    eq(eventOrStateChanges(X, 'new ResizeObserver(read)', 'new ResizeObserver(readAll)').length, 2, '量尺寸的副作用換了')
    eq(eventOrStateChanges(X, 'if (!c.canMove(id)) return null', 'if (!c.hasMoveItems(id)) return null').length, 2, '依狀態決定畫不畫(162 BL-316 列搬移鈕:不能搬的列改成照畫、項目停用帶原因)')
    eq(eventOrStateChanges(X, '{open && <Detail a />}', '{open && <Detail b />}').length, 2, '開著才畫的那一塊換了')
    eq(eventOrStateChanges(X, 'const c = locked ? null : <Menu />', 'const c = locked ? <Menu disabled /> : <Menu />'), ['const c = locked ? null : <Menu />'], '某種狀態下畫空的那一支拿掉了(刪掉的那一行就算)')
    eq(eventOrStateChanges(X, '<b className="p-1" onClick={go} />', '<b className="p-2" onClick={go} />').length, 2, '同一行有處理函式也算(行級,寧可多抓)')
    eq(eventOrStateChanges(X, '<b className="p-1" />', '<b className="p-2" />'), [], '只改 class')
    eq(eventOrStateChanges(X, 'a()\n<b onClick={go} />\nz()', 'z()\n<b onClick={go} />\na()'), [], '同檔搬位置')
    eq(eventOrStateChanges(X, '// onClick 舊說明\n<b />', '// onClick 新說明\n<b />'), [], '註解')
    eq(eventOrStateChanges('a.css', '.a { onClick: 1 }', '.a { onClick: 2 }'), [], '不是程式檔')
    eq(eventOrStateChanges(X, 'onClick={() => {\n  go(1)\n}}', 'onClick={() => {\n  go(2)\n}}'), [], '已知認不出:處理函式內部沒有這些字的行(寫在檔頭)')
    const TSX_X = SHOTS[0].dir + '/x.tsx'
    const shots = [...SHOTS, { file: 'y.png', id: 'y', dir: 'packages/design-system/src/components/Y', story: 'packages/design-system/src/components/Y/y.stories.tsx' }, { file: 'extra--x.png', id: 'x-2', dir: SHOTS[0].dir, story: STORY_X, extra: true }]
    const read = (m) => (q) => m[q] ?? null
    const files = (cs, b, h) => interactFilesFrom({ candidates: cs.map((path) => ({ id: path, type: 'file', path })), readBase: read(b), readHead: read(h), shots })
    eq(files([TSX_X], { [TSX_X]: '<b onClick={a} />' }, { [TSX_X]: '<b onClick={b} />' }), ['x.png'], '元件檔改到處理函式 → 它的 curated 場景')
    eq(files([TSX_X], { [TSX_X]: '<b className="p-1" />' }, { [TSX_X]: '<b className="p-2" />' }), [], '元件檔只改靜止樣子 → 不另拍')
    eq(files([STORY_X], { [STORY_X]: 'export const A = () => <X a />' }, { [STORY_X]: 'export const A = () => <X b />' }), ['extra--x.png', 'x.png'], '範例檔改到元件 → 那個檔的場景(含補拍)')
    eq(files(['packages/design-system/src/lib/overlay.ts'], { 'packages/design-system/src/lib/overlay.ts': 'el.addEventListener("a", f)' }, { 'packages/design-system/src/lib/overlay.ts': 'el.addEventListener("b", f)' }), ['x.png', 'y.png'], '共用層改到事件 → 全部 curated 場景')
    eq(needsInteractionShots('a.spec.md', 'onClick', 'onKeyDown'), false, '規格檔不另拍')
  })
  t('BL-329 改到事件處理 / 狀態邏輯:點擊 / 鍵盤聚焦狀態圖拍到 → 只在點了以後有變(上頁);沒拍到 / 沒拍點擊 → 靜態圖拍不到(上頁);舊儀器(只有靜態圖)→ 判成看不出的那一種現在上頁', () => {
    const CLICK = 'x--click-r0-9fec416c.png'
    const FOCUS = 'x--focus-r0.png'
    const still = paint([TEXT, COMP])
    const detail = paint([TEXT, COMP, [60, 115, 60, 20]]) // 點開的詳情(範例框裡 1200 像素;整張 3% 也是 —— 只看靜止那張的舊儀器看不到)
    const tiny = paint([TEXT, COMP, [100, 110, 4, 4]])
    const src = { readBase: (q) => (q === TSX ? '<Detail fields={all} onOpen={() => setShown(e)} />' : baseFiles[q] ?? null), readHead: (q) => (q === TSX ? '<Detail fields={pick(e)} onOpen={() => setShown(e)} />\nconst [shown, setShown] = useState(null)' : headFiles[q] ?? null) }
    const judge = (states, base, head, staticHead = still) => {
      const roots = Object.fromEntries(['x.png', ...states.map((x) => x.file)].map((f) => [f, ROOT]))
      const st = states.length ? { 'x.png': states } : {}
      const c = ctx({ ...src, sameMachine: { records: [rec3(BASE_SHA, { 'x.png': still, ...base }, roots, st), rec3(HEAD_SHA, { 'x.png': staticHead, ...head }, roots, st)] }, touchShot: makeTouchDiffer() })
      return classify({ candidates: [{ id: `file:${TSX}`, type: 'file', path: TSX }], rows: rowsWith({ skip: 'imperceptible' }, [TSX]), ctx: c }).candidates[0]
    }
    const clickState = [{ file: CLICK, kind: 'click', key: 'r0-9fec416c', label: '設計審查,上午10:00' }]
    const old = judge([], {}, {})
    eq([old.verdict, old.checks[0].staticMiss, /改到事件處理或狀態邏輯.*量的場景裡沒有點擊 \/ 鍵盤聚焦的狀態圖/.test(old.checks[0].detail)], ['show', true, true], '只有靜態圖(舊儀器量得到的全部)、靜止一樣 → 靜態圖拍不到(舊判定:看不出)')
    const big = judge(clickState, { [CLICK]: still }, { [CLICK]: detail })
    eq([big.verdict, big.checks[0].detail.startsWith(`${CLICK} 像素差`)], ['show', true], '點了事件、詳情整個變了(超過門檻)→ 上頁,理由指名那張點擊狀態圖')
    const caught = judge(clickState, { [CLICK]: still }, { [CLICK]: tiny })
    eq([caught.verdict, /只在點了以後有變.*點了「設計審查,上午10:00」/.test(caught.checks[0].detail)], ['show', true], '點了事件、詳情裡小小的變化(門檻內)→ 只在點了以後有變')
    const missed = judge(clickState, { [CLICK]: still }, { [CLICK]: still })
    eq([missed.verdict, /1 張點擊 \/ 鍵盤聚焦的狀態圖裡沒有一張在範例框裡拍到變化/.test(missed.checks[0].detail)], ['show', true], '點了但範例框前後一樣 → 靜態圖拍不到')
    eq(judge(clickState, { [CLICK]: tiny }, { [CLICK]: tiny }, tiny).verdict, 'show', '靜止那張變了(門檻內)、點擊狀態圖沒拍到操作後的變化 → 仍是拍不到')
    const focused = judge([{ file: FOCUS, kind: 'focus', key: 'r0', label: '上個月' }], { [FOCUS]: still }, { [FOCUS]: tiny }, tiny)
    eq(focused.verdict, 'skip', '鍵盤聚焦狀態圖與靜止那張都拍到門檻內的變化 → 照門檻(拍到了)')
    const hoverOnlyState = judge([{ file: STATE, kind: 'hover', key: 'r0-0', label: 'a' }], { [STATE]: still }, { [STATE]: tiny }, tiny)
    eq([hoverOnlyState.verdict, /沒有點擊 \/ 鍵盤聚焦的狀態圖/.test(hoverOnlyState.checks[0].detail)], ['show', true], '只有滑過狀態圖拍到 → 不算拍到點了以後的樣子')
    // 對照組:沒改到事件 / 狀態(只改靜止 class)→ 照門檻
    const plain = ctx({ readBase: (q) => (q === TSX ? '<b className="p-1" />' : baseFiles[q] ?? null), readHead: (q) => (q === TSX ? '<b className="p-2" />' : headFiles[q] ?? null), sameMachine: { records: [rec3(BASE_SHA, { 'x.png': still }, { 'x.png': ROOT }), rec3(HEAD_SHA, { 'x.png': still }, { 'x.png': ROOT })] }, touchShot: makeTouchDiffer() })
    eq(classify({ candidates: [{ id: `file:${TSX}`, type: 'file', path: TSX }], rows: rowsWith({ skip: 'imperceptible' }, [TSX]), ctx: plain }).candidates[0].verdict, 'skip', '對照組:只改靜止樣子、畫面一樣 → 看不出')
    // 頁上:點了以後才有的變化(門檻內)照放、排第一,圖說不寫按鈕名(進出處),驗頁綠
    const HEAD40 = 'c'.repeat(40)
    const roots = { 'x.png': ROOT, [CLICK]: ROOT }
    const st = { 'x.png': clickState }
    const c = ctx({ ...src, sameMachine: { records: [rec3(BASE_SHA, { 'x.png': still, [CLICK]: still }, roots, st), rec3(HEAD_SHA, { 'x.png': still, [CLICK]: tiny }, roots, st)] }, touchShot: makeTouchDiffer() })
    const { items } = classify({ candidates: [{ id: `file:${TSX}`, type: 'file', path: TSX }], rows: rowsWith(undefined, [TSX]), ctx: c })
    const sm = pageFigures(items, c)
    const f = sm.figures[items[0].id]
    eq(f.shots.map((x) => [x.file, x.stateOnly, x.state.kind]), [[CLICK, true, 'click']], '門檻內、只在點了以後有變的那張照放')
    const pg = renderPage({ version: '9.9.9', base: 'v9.9.8', head: HEAD40, repo: '/r', items, decisions: [], preview: '', ...sm })
    eq(pg.html.includes('點了範例裡的一個按鈕或選項之後拍的') && pg.html.includes('靜止時這個範例前後一樣,點了以後不一樣'), true, '圖說:點了以後才看得到')
    eq(pg.html.includes('點了「設計審查,上午10:00」'), true, '點了哪一個在出處')
    eq(pageProblems(filled(pg.html), pg.manifest, { currentHead: HEAD40, readImage: rd(pg) }), [], '驗頁綠')
  })
  t('卡片式檢視頁(樣本):看這裡從量測產生(位置 + A→B);規則 A 拍對狀態;規則 B 歸對項目;驗頁驗真正要的性質', () => {
    const W = 1440
    const H = 900
    const pop = lookHere({ state: { kind: 'focus', key: 'r0', label: 'Alice Chen' }, baseRoots: [{ x: 16, y: 68, w: 40, h: 40 }, { x: 12, y: 116, w: 322, h: 391 }], headRoots: [{ x: 16, y: 68, w: 40, h: 40 }, { x: 8, y: 116, w: 322, h: 391 }], staticCount: 1, shape: { kind: 'move', dx: -4, dy: 0 }, width: W, height: H })
    eq(pop.text, '鍵盤停在「Alice Chen」時,跳出的那一塊(畫面左側中間)離畫面左邊 12→8 像素,整塊往左 4 像素、內容不變', '名片卡左移:位置 + 12→8 + 整塊位移')
    const rows = lookHere({ baseRoots: [{ x: 16, y: 757, w: 576, h: 56 }, { x: 16, y: 850, w: 576, h: 57 }], headRoots: [{ x: 16, y: 757, w: 576, h: 51 }, { x: 16, y: 845, w: 576, h: 52 }], width: W, height: H })
    eq(rows.text, '畫面左下角 2 塊高 56→51、57→52 像素', '兩列變矮:同一區併成一句,跟著上移的位置不另寫')
    const nothing = lookHere({ baseRoots: [{ x: 0, y: 0, w: 10, h: 10 }], headRoots: [{ x: 0, y: 0, w: 10, h: 10 }], shape: { kind: 'region', where: '畫面正中間', w: 20, h: 20 }, width: W, height: H })
    eq([nothing.text, nothing.missing.length], [null, 1], '對照組:範例框都沒變 → 產生不出、寫缺什麼(不頂替)')
    // 規則 A(拍對狀態):改後範例只剩觸發鈕 → 改後用點開那張;對照組:改後範例還在 → 不換
    const clicked = [{ file: 'o.png', state: { kind: 'click', label: '分享' }, roots: [{ x: 16, y: 142, w: 1408, h: 32 }, { x: 0, y: 0, w: 1440, h: 900 }, { x: 480, y: 48, w: 480, h: 804 }], width: W, height: H }]
    const op = openPair({ baseRoots: [{ x: 16, y: 96, w: 1408, h: 318 }], headRoots: [{ x: 16, y: 142, w: 1408, h: 32 }], headStates: clicked })
    eq([op?.state.file, op?.dialog.w], ['o.png', 480], '規則 A:改後只剩觸發鈕 → 用點開那張(蓋滿整頁的遮罩不算對話框)')
    eq(openPair({ baseRoots: [{ x: 16, y: 96, w: 1408, h: 318 }], headRoots: [{ x: 16, y: 96, w: 1408, h: 300 }], headStates: clicked }), null, '規則 A 對照組:改後範例還在 → 不換')
    // 規則 B(歸對項目):改到這支範例的 commit 只對到一項 → 歸它;對照組:另有對不到項目的 commit → 判不出、列可能來自
    const its = [{ id: 'A', backlog: ['BL-1'] }, { id: 'B', backlog: ['BL-2'] }]
    eq(exampleSources([{ sha: 'a1', subject: 'x', message: 'x(BL-1)', lines: 5 }], its), { owner: 'A', maybe: [] }, '規則 B:唯一來源 → 歸它')
    eq(exampleSources([{ sha: 'a1', subject: 'x', message: 'x(BL-1)', lines: 5 }, { sha: 'b2', subject: 'y', message: 'y', lines: 9 }], its).maybe.map((m) => m.sha), ['b2', 'a1'], '規則 B 對照組:判不出 → 可能來自(改得多的在前)')
    eq(parseLogL('\x1eabc\x00標題\x00\n\ndiff --git a/f b/f\n--- a/f\n+++ b/f\n@@ -1 +1 @@\n-a\n+b\n').map((c) => [c.sha, c.subject, c.lines]), [['abc', '標題', 2]], 'git log -L 輸出 → 每個 commit 改了幾行')
    eq(storyExportOf('design-system-patterns-item-anatomy--row-removal-focus'), 'RowRemovalFocus', '範例名 → 匯出名')
  })
  t('卡片頁(--page --cards):一張卡一件事;每條一面紅、好卡一面綠;沒放上卡片的項目不默默漏掉', () => {
    const A = paint([TEXT, COMP])
    const B = paint([TEXT, COMP, [60, 115, 60, 20]])
    const files = { 'a.png': A, 'b.png': B, 'same.png': A, 'wide.png': framedCrop(A, { x: 0, y: 0, w: 20, h: 20 }), 'c.png': framedCrop(B, { x: 0, y: 0, w: 12, h: 12 }), 'faint.png': (() => { const p = PngImage.sync.read(A); for (let i = 0; i < p.data.length; i += 4) if (p.data[i] > 250) p.data[i] = 245; return PngImage.sync.write(p) })() }
    const items = [{ id: 'X', candidates: [{ type: 'file', path: TSX }] }, { id: 'Y', candidates: [{ type: 'spec', path: 'packages/design-system/src/components/Tag/tag.spec.md' }] }]
    const S = 'x-components-tag-展示--default'
    const stories = { [S]: { type: 'story', title: 'X/Components/Tag/展示', name: '預設', tags: ['dev'] }, 'x--probe': { type: 'story', title: 'X/Components/Tag/展示', name: '量測', tags: ['test-only'] }, 'x--internal': { type: 'story', title: 'X/Internal/Menu/展示', name: '內部零件', tags: ['test', 'manifest'] } }
    const good = { id: 'c1', items: ['X'], title: '標籤的叉叉變大', where: '標籤,有叉叉的那一種', now: '叉叉 12', change: '叉叉 16', why: '跟其他行尾圖示一樣大', shots: [{ story: S, before: 'a.png', after: 'b.png', caption: '同一個範例' }], source: ['tag.spec.md:12'], basis: { said: B1, quote: '高度改成 28 就對了' } }
    // 依據判定用正本那一支(cardJudge),看得見 / 上一版有沒有 / 標準圖這三件由各格指定
    const by = (id) => cardJudge({ ctx: ctx({ commitsTouching: () => [{ sha: 'a'.repeat(40), date: '2026-12-07T15:00', message: `高度(${id})` }] }) })
    const judge = { ...by(B1), unseen: () => false, existed: () => false, baseline: () => ({ show: true }) }
    // 拍圖紀錄:a = 上一版拍的,其餘 = 這一版拍的;recs 可以改某幾張、拿掉某幾張(對照組)
    const recordsOf = (over = {}) => Object.entries(files).map(([name, buf]) => ({ name, sha256: createHash('sha256').update(buf).digest('hex'), story: S, storyFile: 'packages/design-system/src/components/Tag/tag.stories.tsx', commit: 'c'.repeat(40), dirty: [], args: {}, steps: [], at: buf === A ? 'last' : 'head', own: false, others: [], parts: [], ...over[name] })).filter((x) => over[x.name] !== null)
      .concat({ name: 'old-run', sha256: null, story: S, storyFile: 'packages/design-system/src/components/Tag/tag.stories.tsx', commit: 'b'.repeat(40), dirty: [], args: {}, steps: [{ see: '叉叉' }], saw: ['看到「叉叉」'], at: 'last', own: false, others: [], parts: [], ...over['old-run'] })
    const shotsOf = (over) => ({ records: recordsOf(over), builds: { where: (x) => x.at, edits: (x) => ({ own: x.own, others: x.others, parts: x.parts }) } })
    const make = (over = {}, spec = {}) => buildCards({ spec: { cards: [{ ...good, ...over }], ...spec }, readImage: (f) => files[f] ?? null, stories: 'stories' in spec ? spec.stories : stories, items, version: '9.9.9', base: 'v9', head: 'c'.repeat(40), repo: '/r', sameMachine: { base: 'v9', head: 'c'.repeat(40) }, judge: { ...judge, ...(spec.judge ?? {}) }, shots: 'shots' in spec ? spec.shots : shotsOf(spec.recs) })
    const check = (r) => [...r.problems, ...cardProblems(r.html, r.manifest), ...pageProblems(r.html, r.manifest, { currentHead: 'c'.repeat(40), readImage: (src) => r.assets.get(src) ?? null })]
    const red = (r, word, why) => eq(check(r).some((p) => p.includes(word)), true, why)
    eq(check(make()), [], '好卡 → 綠(檔名只在出處)')
    eq(make().coverage.left.map((x) => [x.id, x.by]), [['Y', 'machine']], '只改規格文字的項目 → 機器寫理由,不擋')
    eq(make().html.includes('範例：Tag「預設」'), true, '圖旁寫是哪一則範例')
    red(make({ shots: [{ ...good.shots[0], story: undefined }] }), '沒寫拍的是哪一則範例', '沒寫範例(另外做的畫面)→ 紅')
    red(make({ shots: [{ ...good.shots[0], story: 'x--gone' }] }), '不在這一版的 Storybook', '範例不在建置裡 → 紅')
    red(make({ shots: [{ ...good.shots[0], story: 'x--probe' }] }), '只給自動檢查用', '拿自動檢查用的畫面當範例 → 紅')
    red(make({ shots: [{ ...good.shots[0], story: 'x--internal' }] }), '不在側欄', '側欄看不到的內部範例 → 紅')
    red(make({}, { stories: null }), '沒寫 storybook', '沒帶建置 → 查不出,紅')
    // BL-889 補洞(2026-12-24):範例名稱填對、圖卻不是從那一則拍的(選擇頁有一題是手排的畫面)
    const both = (n) => ({ 'a.png': n, 'same.png': n })
    red(make({}, { recs: { 'b.png': null } }), '沒有這張圖的拍圖紀錄', '範例名稱對、圖沒有拍圖紀錄(手排的)→ 紅')
    red(make({}, { shots: undefined }), '沒寫 records', '清單檔沒給拍圖紀錄 → 查不出,紅')
    red(make({}, { recs: { 'b.png': { story: 'x--other' } } }), '頁上寫', '圖是從別則拍的 → 紅')
    red(make({}, { recs: both({ at: 'trial' }) }), '不是從上一版拍的', '改之前放試做的圖 → 紅')
    red(make({}, { recs: { 'b.png': { at: 'earlier' } } }), '不是這一版的樣子', '改之後是舊的一版 → 紅')
    // BL-914:頁首寫「改之前是上一版」,左邊卻放這一版開發途中的畫面
    const midway = { recs: both({ at: 'earlier', commit: 'd'.repeat(40) }) }
    const against = { label: '這一版開發途中的畫面（上一版沒有流程畫布）', commit: 'd'.repeat(9) }
    red(make({}, midway), '這一版開發途中拍的', '左邊是開發途中的畫面、卡片沒寫 → 紅')
    red(make({ against: { ...against, commit: 'e'.repeat(9) } }, midway), '不是卡片 against 寫的', '卡片寫的跟拍的不是同一份 → 紅')
    red(make({ against }), '就是上一版拍的', '左邊明明是上一版還寫 against → 紅')
    red(make({ against: { label: '' } }, midway), 'against 要有 label', '沒寫跟哪一份比 → 紅')
    const other = make({ against }, midway)
    eq(check(other), [], '寫明跟哪一份比、圖也是那一份 → 綠')
    eq([other.html.includes('改之前(這一版開發途中的畫面'), other.html.includes('改之前(上一版)'), other.html.includes('不是上一版。</p>'), other.html.includes('那張卡片上會寫明'), make().html.includes('那張卡片上會寫明')], [true, false, true, true, false], '卡片、圖的標籤與頁首都照寫;沒有這種卡片時頁首不變')
    const labelled = (beforeLabel) => make({ against, shots: [{ ...good.shots[0], beforeLabel }] }, midway)
    red(labelled('改之前(上一版)'), '兩句對不上', '寫了 against、圖的標籤又自己寫上一版 → 紅')
    eq(check(labelled('改之前(開發途中)')), [], '標籤自己寫、沒說是上一版 → 綠')
    // 沒有左邊的圖:有開發途中的操作紀錄 → 同一條規則;什麼都沒有 → 不准寫(頁上會照印「不是上一版」,沒東西可核對)
    const rightOnly = { shots: [{ story: S, after: 'b.png', caption: '同一個範例' }] }
    const midwayRun = { recs: { 'old-run': { at: 'earlier', commit: 'd'.repeat(40) } } }
    const ran = { ...rightOnly, nowFrom: ['old-run'] }
    red(make({ ...rightOnly, against }), '可以核對', '只有改之後的圖、沒有操作紀錄,寫了 against → 紅')
    red(make(ran, midwayRun), '操作紀錄「old-run」是這一版開發途中拍的', '「現在」只靠開發途中的操作紀錄、沒寫 against → 紅')
    red(make({ ...ran, against: { ...against, commit: 'e'.repeat(9) } }, midwayRun), '操作紀錄「old-run」是提交', '寫的跟操作紀錄不是同一份 → 紅')
    red(make({ ...ran, against }), '操作紀錄「old-run」就是上一版拍的', '操作紀錄明明是上一版的還寫 against → 紅')
    eq([check(make({ ...ran, against }, midwayRun)), check(make(ran))], [[], []], '寫明是哪一份、跟操作紀錄對得上 → 綠;操作紀錄是上一版的、沒寫 → 綠')
    const choice = (card) => make({}, { cards: [], choicesOnly: true, decisions: [{ id: 'BL-9', title: '標籤的叉叉', now: '甲', change: '乙', suggest: '乙', ask: '好不好', noFigure: '正式範例拍不到' }], fyi: [{ ...good, id: 'f1', ...card }] }).problems.filter((p) => p.includes('against'))
    eq([choice({ against: { ...against, commit: 'e'.repeat(9) } }), choice({})], [['「f1」選擇題的頁不用 against:左邊寫的是「現在」,不說是上一版'], []], '選擇題的頁,不用選的卡片寫 against → 紅;沒寫 → 不擋')
    red(make({}, { recs: { 'b.png': { own: true } } }), '沒寫改了什麼', '為了拍圖改過範例、頁上沒說 → 紅')
    red(make({ shots: [{ ...good.shots[0], adapted: '標籤換成有顏色的' }] }, { recs: { ...both({ own: true }), 'b.png': { own: true, others: ['packages/design-system/src/stories-helpers/examples/demo.tsx'] } } }), '只准改這一則自己的檔', '還改了別的範例檔 → 紅')
    eq(check(make({ shots: [{ ...good.shots[0], adapted: '標籤換成有顏色的' }] }, { recs: { ...both({ own: true }), 'b.png': { own: true } } })), [], '只改這一則自己的檔、頁上寫了改什麼 → 綠')
    const forced = { recs: { ...both({ forcedColors: true }), 'b.png': { forcedColors: true } } }
    red(make({}, forced), '圖旁邊沒寫', '開 Windows 高對比拍的、圖說沒寫 → 紅')
    eq(check(make({ shots: [{ ...good.shots[0], caption: 'Windows 高對比:選中的那一列' }] }, forced)), [], '圖說寫了高對比 → 綠')
    red(make({ shots: [{ ...good.shots[0], afterLabel: '高對比' }] }), '拍的時候沒有開', '標籤寫高對比、不是那樣拍的 → 紅')
    // 「現在」沒操作過就寫(選擇頁第 2 題寫「整個檢視器關掉」,沒查打到一半的字有沒有存)
    const esc = { now: '打到一半按 Esc,整個檢視器關掉' }
    red(make(esc), '沒有這樣操作過', '現在講到按 Esc、上一版沒操作過 → 紅')
    red(make(esc, { recs: both({ steps: [{ type: '改到一半' }, { press: 'Escape' }] }) }), '沒記看到什麼', '按了、沒記看到什麼 → 紅')
    const did = both({ steps: [{ type: '改到一半' }, { press: 'Escape' }, { gone: '檢視器' }], saw: ['「檢視器」不在畫面上'] })
    eq(check(make(esc, { recs: did })), [], '上一版照做過、記了看到什麼 → 綠')
    eq(make(esc, { recs: did }).evidence.map((e) => [e.id, e.runs[0].saw]), [['c1', ['「檢視器」不在畫面上']]], '頁上寫的與看到的一起印給核對的人')
    red(make({ nowFrom: ['no-such'] }), '不在拍圖紀錄裡', '指到不存在的操作紀錄 → 紅')
    // 點名了畫面卻說「畫面不會變」不放圖(2026-12-24「平台和首頁的圓形和說明用的頁面,具體指的是什麼東西?」)
    const naked = (noFigure) => make({}, { decisions: [{ id: 'BL-9', title: '平台和首頁的圓形照舊', now: '照舊', change: '照舊', suggest: '照舊', ask: '好不好', noFigure }] })
    red(naked('畫面都不會變'), '點名了畫面', '點名畫面、拿不會變當理由 → 紅')
    eq(naked('正式範例拍不到').problems.some((x) => x.includes('點名了畫面')), false, '寫拍不到的原因 → 不擋')
    // 逐項頁補充的圖走同一條
    const extra = (im, over) => extraImageProblems({ X: [{ src: 'b.png', story: S, ...im }] }, { readImage: (f) => files[f] ?? null, stories, shots: shotsOf(over) })
    eq([extra({}), extra({ story: undefined }).length > 0, extra({}, { 'b.png': null }).length], [[], true, 1], '--images 的圖也要有範例與拍圖紀錄')
    eq([extra({}, { 'b.png': { forcedColors: true } }).length, extra({ caption: '高對比' }, { 'b.png': { forcedColors: true } })], [1, []], '--images 的圖開高對比拍的,圖說也要寫')
    red(make({ change: '' }), '要寫「現在」和「改成」', '沒寫改成 → 紅')
    red(make({ where: '' }), '沒寫在哪裡看', '沒寫位置 → 紅')
    red(make({ why: '見 avatar.spec.md' }), '檔案路徑', '出處以外有檔名 → 紅')
    red(make({ why: '很長'.repeat(60) }), '正文', '正文超過上限 → 紅')
    red(make({ shots: [{ story: S, before: 'a.png', after: 'same.png' }] }), '前後一樣', '前後同一張圖 → 紅')
    eq(check(make({ shots: [{ story: S, before: 'a.png', after: 'faint.png' }] })), [], '只有很淡的一塊不同 → 不算前後一樣,綠')
    red(make({ shots: [{ story: S, before: 'a.png', after: 'none.png' }] }), '讀不到圖', '圖檔不在 → 紅')
    eq(check(make({ shots: [{ story: S, before: 'a.png', after: 'wide.png' }] })), [], '前後尺寸不同 = 有變 → 綠')
    red(make({ shots: [...good.shots, ...good.shots] }), '出現 2 次', '同一張圖兩次 → 紅')
    red(make({ measured: '很長'.repeat(40) }), '「量到」那一行', '量到那一行超過上限 → 紅')
    red(make({}, { cards: [{ ...good, items: undefined }], left: { X: '看不出' } }), '沒寫涵蓋哪幾項', '卡片沒寫對到哪一項 → 紅')
    eq(check(make({}, { approve: [{ ...good, id: 'a1', items: undefined, baseline: ['chip-x.png'] }], cards: [], left: { X: '看不出' }, judge: { unseen: () => true } })), [], '只換標準圖的卡寫 baseline → 綠')
    red(make({ items: ['Z'] }), '不在給看集合', '指到機器沒算進給看的項目 → 紅')
    red(make({ items: ['Y'] }), '改到元件程式', '元件程式的項目沒放卡片也沒寫理由 → 紅')
    eq(check(make({ items: ['Y'] }, { left: { X: '只改讀屏名稱,畫面沒變' }, judge: { unseen: () => true } })), [], '機器量得出看不見 → 一句理由就好')
    // BL-540:元件畫面有變、不給看 → 要寫得出依據;推的一定給看,頁上寫明是推的
    const leave = (basis) => make({ items: ['Y'] }, { left: { X: { why: '照規則修', basis } } })
    red(make({ items: ['Y'] }, { left: { X: '線補滿(修錯)' } }), '沒寫依據', '只寫理由不寫依據 → 紅(主頁首分隔線就是這樣漏掉的)')
    red(leave({ inferred: '線要從頂畫到底' }), '依據寫的是推的', '推的不給看 → 紅')
    red(leave({ said: B1, quote: '線要撐滿' }), '原話不在該項', '原話對不上 → 紅')
    red(leave({ said: B1, quote: '高度維持 24' }), '原話不在該項', 'user 不同意的那句(寫在 evidence)→ 紅')
    red(leave({ said: B4, quote: '高度改成 28 就對了吧' }), '是問句', '問句不是拍板 → 紅')
    eq(by(B2).basis({ said: B1, quote: '高度改成 28 就對了' }, [items[0]])?.includes('跟這一項對不起來'), true, '拿別項的原話當依據 → 紅')
    eq(['tree-default.png', 'date-default.png'].map((path) => by(B1).basis({ said: B1, quote: '高度改成 28 就對了' }, [{ id: 'z', candidates: [{ type: 'baseline', path }] }])?.includes('對不到')), [true, true], '只有標準圖、圖上的元件跟那句原話無關(撞到欄位名也不算有關)→ 紅')
    red(leave({ rule: 'AGENTS.md', quote: '設計系統的規則' }), '不是規格檔', '隨便引一份文件 → 紅')
    red(leave({ rule: SPEC_PATH, quote: '高 28。' }), '上一版沒有', '這一版才寫的規則 → 紅')
    eq(check(leave({ rule: SPEC_PATH, quote: '按 Esc 只關最內層' })), [], '照上一版就有的規則修 → 綠')
    eq(check(leave({ said: B1, quote: '高度改成 28 就對了' })), [], 'user 說過 → 綠')
    // BL-1393:只有標準圖的項目也要寫依據;機器量得出看不出、或只有說明字變,才一句理由就好
    const pictureOnly = (over, left = '換圖') => cardCoverage([{ id: 'P', candidates: [{ id: `baseline:${PNG}`, type: 'baseline', path: PNG }] }], [], { P: left }, cardJudge({ ctx: ctx(over) })).problems
    const moved = { sameMachine: { records: [rec(BASE_SHA, img(0)), rec(HEAD_SHA, img(4000))] } }
    eq([pictureOnly(moved).some((p) => p.includes('沒寫依據')), pictureOnly({ sameMachine: null }).some((p) => p.includes('沒寫依據'))], [true, true], '只有標準圖、圖真的變了 / 沒量過 → 沒寫依據就紅')
    eq([pictureOnly({}), pictureOnly(moved, { why: '照你說的改', basis: { said: B1, quote: '高度改成 28 就對了' } }).some((p) => p.includes('沒寫依據'))], [[], false], '對照組:量得出看不出 → 綠;寫了依據 → 不再說沒寫')
    red(make({ basis: undefined }), '沒寫依據', '卡片沒寫依據 → 紅')
    const guess = make({ basis: { inferred: '線要跟側欄連成一線,所以畫滿整個頁首' } })
    eq([check(guess), guess.html.includes('<strong>這是推的，不是你說的</strong> 線要跟側欄連成一線')], [[], true], '推的放上頁 → 綠,而且頁上寫明是推的')
    red(make({ shots: [{ story: S, after: 'b.png' }] }, { judge: { existed: () => true } }), '元件上一版就有', '新範例沒跟上一版的元件比 → 紅')
    eq(check(make({ shots: [{ story: S, after: 'b.png' }], nowFrom: ['old-run'], compared: '分隔線 28 變 48，其他一樣' }, { judge: { existed: () => true } })), [], '寫了跟上一版比出什麼、「現在」指到上一版的操作紀錄 → 綠')
    red(make({ shots: [{ story: S, after: 'b.png' }], compared: '分隔線 28 變 48，其他一樣' }, { judge: { existed: () => true } }), '「現在」沒有依據', '只有這一版的圖、「現在」沒有上一版的紀錄 → 紅')
    red(make({ shots: [{ story: S, after: 'b.png' }], now: '點開之後要再按一次才會關' }), '「現在」沒有依據', '沒有改之前的圖、「現在」卻講到操作 → 紅')
    // BL-540:「請你說可以改」整組都不該給看 → 擋,不是照放;順便一起問的那種寫法也不收
    const ask = (over = {}, spec = {}) => make({}, { approve: [{ ...good, id: 'a1', items: undefined, baseline: ['chip-x.png'], nowFrom: ['old-run'], shots: [{ story: S, after: 'wide.png' }], ...over }], ...spec })
    eq(check(ask()), [], '範例真的變了的標準圖 → 綠')
    red(ask({}, { judge: { baseline: (f) => ({ show: false, detail: `${f} 不用問 user` }) } }), '不用問 user', '機器判得出不用問 → 紅')
    red(ask({ baseline: undefined, items: ['X'] }), '沒寫是哪幾張標準圖', '沒列檔名 → 紅')
    red(ask({}, { alsoApprove: ['外觀沒變的 3 張'] }), 'alsoApprove 不收', '順便一起問 → 紅')
    const real = (over) => cardJudge({ ctx: ctx(over) }).baseline('x.png')
    eq(real({}).show, false, '正本判定:看不出差別的標準圖 → 不問')
    eq(real({ sameMachine: { records: [rec(BASE_SHA, img(0)), rec(HEAD_SHA, img(4000))] } }).show, true, '正本判定:真的變了、證不出只有說明字 → 給看')
    eq([real({ sameMachine: null }).show, cardJudge({ ctx: ctx() }).baseline('沒這張.png').show], [false, false], '正本判定:沒帶同機量測、檔名不對 → 擋')
    eq(check(make({ shots: [{ story: S, after: 'b.png', caption: '新元件' }] })), [], '這一版新增、沒有上一版 → 綠(寫明沒有得比)')
    eq(/\.shot img\{max-width:100%\}/.test(make().html), true, '只放一張的圖也縮到頁寬(手機不橫向捲動)')
    const asked = { id: 'd1', backlog: B5, title: '要不要', now: '甲', change: '乙', suggest: '甲', ask: '回甲或乙', noFigure: '跟畫面無關' }
    const decide = (over = {}) => make({}, { decisions: [{ ...asked, ...over }] })
    eq(check(decide()), [], '決策題寫齊 → 綠')
    eq([decide().html.includes('class="ask"><strong>要你回'), decide().html.includes('目標版本：9.9.9(這一版)')], [true, true], '決策題的「要你回」放黃底區塊、標目標版本')
    red(decide({ suggest: '' }), '要寫「建議」和「要你回」', '決策題沒寫建議 → 紅')
    red(decide({ backlog: undefined }), '沒寫是哪一項待辦', '決策題認不出是哪一項待辦 → 紅')
    red(decide({ noFigure: undefined }), '沒有圖也沒寫為什麼沒有', '決策題沒圖又沒說原因 → 紅')
    red(decide({ change: '很長'.repeat(110) }), '正文', '決策題超過上限 → 紅')
    // 只有選擇題的一頁:一句題目、一句建議、左現在右建議;怎麼回只寫一次
    const choose = (over = {}, spec = {}) => make({}, { choicesOnly: true, cards: [], decisions: [{ id: 'q1', backlog: B5, title: '1. 要不要', suggest: '換成轉圈', shots: [{ story: S, before: 'a.png', after: 'b.png' }], ...over }], ...spec })
    const page = choose().html
    eq(check(choose()), [], '選擇題寫齊 → 綠(不用寫「現在」「改成」「要你回」,也不對帳沒放上卡片的項目)')
    eq([page.split('<div class="ask">').length - 1, page.includes('>現在</p>'), page.includes('>建議</p>'), /要你看|改之前|<p class="hint">目標版本/.test(page), page.includes('目標版本:9.9.9(這一版)')], [1, true, true, false, true], '怎麼回只寫一次、圖標「現在」「建議」、沒有「要你看」、目標版本在出處')
    const adapted = choose({ shots: [{ story: S, before: 'a.png', after: 'b.png', adapted: '換了欄位名稱' }, { story: S, after: 'wide.png', caption: '另一種', adapted: '換了欄位名稱' }] }, { recs: { ...both({ own: true }), 'b.png': { own: true }, 'wide.png': { own: true, at: 'trial', parts: ['packages/design-system/src/components/Tag/tag.tsx'] } } })
    eq(check(adapted), [], '照正式範例改過再拍的圖、右邊是試做的元件 → 綠')
    red(choose({}, { recs: both({ at: 'trial' }) }), '不是從還沒改的那一版拍的', '選擇題左邊放試做的圖 → 紅')
    red(choose({ title: '1. 打到一半按 Esc 要不要關' }), '沒有這樣操作過', '題目講到操作、左邊那張沒有照做 → 紅')
    eq(check(choose({}, { recs: both({ at: 'head' }) })), [], '還沒發布的這一版當「現在」→ 綠(選擇題)')
    eq(adapted.html.split('，換了欄位名稱</p>').length - 1, 1, '改了哪裡接在範例名稱後面;同一題拍同一則範例只寫一次')
    eq([page.includes('<p class="cap was">現在</p>'), page.includes('<p class="cap pick">建議</p>'), page.includes('<summary>出處</summary>'), page.includes('class="lead"')], [true, true, true, false], '「現在」與「建議」分得出來、出處只寫「出處」、沒給開頭就不放')
    const chosen = choose({ suggestLabel: '已選' }, { lead: '接續前一份' }).html
    eq([chosen.includes('<p class="lead">接續前一份</p>'), chosen.includes('<strong>已選</strong>'), adapted.html.includes('<strong>另一種</strong>')], [true, true, false], '開頭那一句、已選的題、另一種不用粗體')
    const listed = renderCards({ heading: '幾題', choicesOnly: true, cards: [], decisions: [{ id: 'q1', title: '1. 要不要', suggest: '可以', list: ['第一處', '第二處'], shots: [] }], fyi: [{ id: 'f1', title: '按鈕變灰框', shots: [] }], fyiHeading: '會跟著變' })
    eq([listed.includes('例：「3 用另一種，9 維持現在」'), renderCards({ heading: '一題', choicesOnly: true, cards: [], replyExample: '1 換成深灰', decisions: [{ id: 'q1', title: '1. 要不要', suggest: '不換', shots: [] }] }).includes('例：「1 換成深灰」')], [true, true], '怎麼回的例子可以照這一頁的選項寫')
    eq([listed.includes('<ul><li>第一處</li><li>第二處</li></ul>'), listed.indexOf('<h2>會跟著變</h2>') > listed.indexOf('第二處'), page.includes('會跟著變')], [true, true, false], '逐條列的幾處、不用選的放在題目後面;沒給就不放')
    const onScreens = (a, c) => ({ 'a.png': { screen: a }, 'same.png': { screen: a }, 'b.png': { screen: a }, 'faint.png': { screen: a }, 'c.png': { screen: c }, 'wide.png': { screen: c } })
    const product = (over = {}, spec = {}) => make({}, { recs: onScreens(over.shots?.[0]?.screen ?? 'Docs，按搜尋', 'Tasks'), choicesOnly: true, product: true, cards: [], decisions: [{ id: 'p1', title: '1. 要不要', suggest: '維持', source: ['產品分支的說明'], shots: [{ screen: 'Docs，按搜尋', before: 'a.png', after: 'b.png', pick: 'before' }], ...over }], fyi: [{ id: 'f1', title: '按鈕變灰框', where: 'Tasks', now: '藍色', change: '灰框', source: ['規格'], shots: [{ screen: 'Tasks', before: 'c.png', after: 'wide.png' }] }], ...spec })
    eq(check(product()), [], '產品的題目:圖拍產品畫面、不對待辦編號,不用選的卡片放在後面 → 綠')
    eq([product().html.includes('畫面：Docs，按搜尋'), product().html.includes('<p class="cap pick">現在</p>'), product().html.includes('<p class="cap other">建議</p>')], [true, true, true], '寫哪個畫面;建議左邊那張時色條在左邊')
    red(product({ shots: [{ before: 'a.png', after: 'b.png' }] }), '沒寫拍的是哪個產品畫面', '產品的圖沒寫畫面 → 紅')
    red(product({ source: [] }), '沒寫出處', '產品的題目沒出處 → 紅')
    red(product({}, { recs: { ...onScreens('Docs，按搜尋', 'Tasks'), 'b.png': null } }), '沒有這張圖的拍圖紀錄', '產品的圖沒有拍圖紀錄 → 紅')
    red(product({}, { recs: { ...onScreens('Docs，按搜尋', 'Tasks'), 'b.png': { screen: '首頁' } } }), '頁上寫「Docs，按搜尋」', '產品的圖拍的是別的畫面 → 紅')
    const twoShots = (after) => ({ shots: [{ screen: '首頁', before: 'a.png', after }] })
    eq(check(product(twoShots('faint.png'))), [], '產品的圖只差整片底色淡一階 → 綠')
    red(product(twoShots('same.png')), '前後一樣', '產品的圖兩張一模一樣 → 紅')
    red(make({}, { product: true }), '只用在選擇題的頁', '檢視頁不收產品的題目 → 紅')
    red(choose({ suggest: '' }), '要寫一句「建議」', '選擇題沒寫建議 → 紅')
    red(choose({ shots: undefined }), '沒有圖也沒寫為什麼沒有', '選擇題沒圖又沒說原因 → 紅')
    red(choose({ shots: [{ story: S, before: 'a.png', after: 'same.png' }] }), '前後一樣', '現在與建議同一張 → 紅')
    red(choose({ suggest: '很長'.repeat(110) }), '正文', '選擇題超過上限 → 紅')
    red(choose({}, { cards: [good] }), '另出一頁', '混進「要你看」→ 紅')
    red(choose({}, { decisions: [] }), '要有題目', '沒有題目 → 紅')
    const two = make({ shots: [{ story: S, after: 'wide.png', caption: '新元件' }] }, { decisions: [{ ...asked, nowLabel: '甲', changeLabel: '乙', noFigure: undefined, shots: [{ story: S, before: 'a.png', after: 'b.png', beforeLabel: '甲:直接開', afterLabel: '乙:先出選單' }] }] })
    eq(check(two), [], '決策題比兩個做法:文字與圖都標甲、乙 → 綠')
    eq([two.html.includes('<strong>甲</strong> 甲'), two.html.includes('<strong>乙</strong> 乙'), two.html.includes('alt="甲:直接開"'), two.html.includes('alt="改之前"')], [true, true, true, false], '甲、乙的字與圖的替代文字照給的寫,不寫成「改之前」')
    eq(make().html.indexOf('改之前(上一版)') < make().html.indexOf('alt="改之前"'), true, '前後標籤寫在圖的上方')
  })
  t('BL-446 (2) 量具不穩 / 點的不是同一個:同一份建置重拍差超過門檻 → 不當成畫面改動(不放圖、寫「不能拿來比」、看不出也不成立);重拍一樣 → 照放;改前改後點到的名字不同 → 不比', () => {
    const CLICK = 'x--click-r0-9fec416c.png'
    const still = paint([TEXT, COMP])
    const detail = paint([TEXT, COMP, [60, 115, 60, 20]])
    const other = paint([TEXT, COMP, [20, 20, 60, 60]])
    const HEAD40 = 'c'.repeat(40)
    const roots = { 'x.png': ROOT, [CLICK]: ROOT }
    const st = (label) => ({ 'x.png': [{ file: CLICK, kind: 'click', key: 'r0-9fec416c', label }] })
    const src = { readBase: (q) => baseFiles[q] ?? null, readHead: (q) => headFiles[q] ?? null }
    const build = ({ again = null, baseLabel = '設計審查', headLabel = '設計審查', head = detail, headStatic = still } = {}) => {
      const records = [rec3(BASE_SHA, { 'x.png': still, [CLICK]: still }, roots, st(baseLabel)), rec3(HEAD_SHA, { 'x.png': headStatic, [CLICK]: head }, roots, st(headLabel))]
      if (again) records.push({ ...rec3(HEAD_SHA, { 'x.png': still, [CLICK]: again }, roots, st(headLabel)), id: `${HEAD_SHA}-repeat`, repeat: true })
      const c = ctx({ ...src, sameMachine: { records }, touchShot: makeTouchDiffer() })
      const { items } = classify({ candidates: [{ id: `file:${TSX}`, type: 'file', path: TSX }], rows: rowsWith(undefined, [TSX]), ctx: c })
      const judged = classify({ candidates: [{ id: `file:${TSX}`, type: 'file', path: TSX }], rows: rowsWith({ skip: 'imperceptible' }, [TSX]), ctx: c }).candidates[0]
      const sm = pageFigures(items, c)
      return { items, judged, sm, f: sm.figures[items[0].id] }
    }
    // 重拍跟第一次不一樣(量具晃)→ 不放圖、none 寫量具不穩;看不出也不成立(量不到)
    const shaky = build({ again: other })
    eq([shaky.f.shots.length, shaky.f.measured, /^沒有圖:1 張圖不能拿來比\(量具不穩 1 張\)—— 量具不穩:x--click-r0-9fec416c\.png 同一份 head建置拍兩次(像素|最大一塊)差/.test(shaky.f.none ?? '')], [0, [], true], '量具不穩:不放圖、寫理由')
    eq([shaky.judged.verdict, /量具不穩/.test(shaky.judged.checks[0].detail)], ['show', true], '量具不穩 → 看不出不成立')
    eq(shaky.sm.sameMachine.repeats, { base: false, head: true }, 'manifest 照實記有沒有重拍')
    const shakyPage = renderPage({ version: '9.9.9', base: 'v9.9.8', head: HEAD40, repo: '/r', items: shaky.items, decisions: [], preview: '', ...shaky.sm })
    eq([shakyPage.html.includes('拍照工具同一份程式拍兩次就不一樣 1 張'), (shakyPage.html.match(/<figure class="shot"/g) ?? []).length], [true, 0], '頁上白話:拍照工具不穩(照原因寫張數)、沒有前後圖')
    eq(pageProblems(filled(shakyPage.html), shakyPage.manifest, { currentHead: HEAD40, readImage: rd(shakyPage) }), [], '量具不穩那項驗頁綠(有「沒有圖:理由」)')
    if (!pageProblems(shakyPage.html.replace(/<p class="no-figure" data-no-figure>[^<]*<\/p>/, ''), shakyPage.manifest, { currentHead: HEAD40, readImage: rd(shakyPage) }).length) throw new Error('拿掉量具不穩的理由沒紅')
    // 對照組:重拍跟第一次一樣 → 照放前後圖
    const steady = build({ again: detail })
    eq([steady.f.shots.map((x) => x.file), steady.f.none], [[CLICK], null], '重拍一樣 → 照放')
    eq(steady.judged.verdict, 'show', '重拍一樣、差異超過門檻 → 照常上頁')
    // 沒有重拍 → 不判不穩(照放),manifest 照實記沒有重拍(頁面不寫:BL-446 規格沒要求)
    const noRepeat = build()
    eq([noRepeat.f.shots.map((x) => x.file), noRepeat.sm.sameMachine.repeats], [[CLICK], { base: false, head: false }], '沒有重拍 → 照放、manifest 照實記')
    // 點的不是同一個(改前「刪除」、改後「分享」)→ 不放圖;名字一樣 → 照放(上面 steady)
    const swapped = build({ baseLabel: '刪除', headLabel: '分享', head: other })
    eq([swapped.f.shots.length, /點的不是同一個:x--click-r0-9fec416c\.png 改前點了「刪除」、改後點了「分享」/.test(swapped.f.none ?? '')], [0, true], '點的不是同一個 → 不比')
    eq(/點的不是同一個/.test(swapped.judged.checks[0].detail), true, '點的不是同一個 → 看不出不成立')
    // 核對必修 1:差異在門檻內(範例框裡 50 像素 = 0.125%)的點到不同鈕 / 量具不穩 → 仍寫「不能拿來比」,不得印成「幾乎一樣」;
    // 對照組:同一顆鈕、沒有重拍問題、同樣 0.125% → 照放(只在點了以後有變)
    const small = paint([TEXT, COMP, [80, 115, 10, 5]])
    const smallSwap = build({ baseLabel: '刪除', headLabel: '分享', head: small })
    eq([smallSwap.f.shots.length, /^沒有圖:1 張圖不能拿來比\(點到的不是同一個 1 張\)/.test(smallSwap.f.none ?? ''), plainNone(smallSwap.f.none).includes('幾乎一樣'), plainNone(smallSwap.f.none).includes('點到的不是同一個按鈕 1 張')], [0, true, false, true], '門檻內的點到不同鈕 → 不能拿來比')
    const smallShaky = build({ again: other, head: small })
    eq([smallShaky.f.shots.length, /^沒有圖:1 張圖不能拿來比\(量具不穩 1 張\)/.test(smallShaky.f.none ?? ''), plainNone(smallShaky.f.none).includes('幾乎一樣')], [0, true, false], '門檻內的量具不穩 → 不能拿來比')
    const smallOk = build({ head: small })
    eq([smallOk.f.shots.map((x) => x.file), smallOk.f.none], [[CLICK], null], '對照組:門檻內、能比 → 照放')
    // 核對 N2:頁上「不能拿來比」那行照原因分開數;對照組:改回固定句 → 紅(突變)
    const mixed = structuredClone(steady.sm)
    mixed.figures[steady.items[0].id].troubled = [{ kind: 'mismatch', detail: 'a' }, { kind: 'unstable', detail: 'b' }, { kind: 'mismatch', detail: 'c' }]
    const mixedPage = renderPage({ version: '9.9.9', base: 'v9.9.8', head: HEAD40, repo: '/r', items: steady.items, decisions: [], preview: '', ...mixed })
    eq([mixedPage.html.includes('另外 3 個畫面不能拿來比(改前改後點到的不是同一個按鈕 2 張、拍照工具同一份程式拍兩次就不一樣 1 張)'), troubleCounts(mixed.figures[steady.items[0].id].troubled)], [true, '點到的不是同一個 2 張、量具不穩 1 張'], '不能拿來比:原因分開寫、各寫幾張')
    // 核對第 4 點(propose-options SKILL「給 user 的決策頁」第 2 點):範例框前後一樣、只有說明字變(touched === false)→ 不放圖,
    // 寫「只改到說明文字」;對照組:範例框裡有變(touched === true)→ 照放
    const textOnly = build({ head: still, headStatic: paint([TEXT, COMP, [20, 40, 60, 10]]) })
    eq([textOnly.f.shots.length, /只在範例以外的說明字變了/.test(textOnly.f.none ?? ''), plainNone(textOnly.f.none).includes('只改到說明文字')], [0, true, true], '只有說明字變 → 不放圖、寫理由')
    const inFrame = build({ head: still, headStatic: detail })
    eq([inFrame.f.shots.map((x) => [x.file, x.touched]), inFrame.f.none], [[['x.png', true]], null], '對照組:範例框裡有變 → 照放')
    const textOnlyPage = renderPage({ version: '9.9.9', base: 'v9.9.8', head: HEAD40, repo: '/r', items: textOnly.items, decisions: [], preview: '', ...textOnly.sm })
    eq([(textOnlyPage.html.match(/<figure class="shot"/g) ?? []).length, pageProblems(filled(textOnlyPage.html), textOnlyPage.manifest, { currentHead: HEAD40, readImage: rd(textOnlyPage) })], [0, []], '只有說明字變那項:頁上 0 張圖、驗頁綠')
    // 標題:target 是機器識別碼(例 --table-cell-pb)→ 標題用說明句第一句、識別碼進出處;對照組:target 本身白話 → 照用
    const tItems = structuredClone(steady.items)
    tItems[0].rows = [{ ...(tItems[0].rows?.[0] ?? {}), entry: { ...(tItems[0].rows?.[0]?.entry ?? {}), target: '--table-cell-pb', do: '表格格底內距改掛到新的列屬性,表格畫面不變。自己寫的選擇器要跟著改。' } }]
    const tPage = renderPage({ version: '9.9.9', base: 'v9.9.8', head: HEAD40, repo: '/r', items: tItems, decisions: [], preview: '', ...steady.sm })
    eq([/<h3>表格格底內距改掛到新的列屬性,表格畫面不變<\/h3>/.test(tPage.html), tPage.html.includes('識別碼:--table-cell-pb'), jargonProblems(tPage.html)], [true, true, []], '識別碼標題 → 白話標題、識別碼進出處')
    eq([plainTitleOf({ target: 'AccountMenuUser.avatar.status', note: 'x' }), plainTitleOf({ target: '--x-y' }), plainTitleOf({})], [{ title: 'AccountMenuUser.avatar.status', id: null }, { title: '這項改動(識別碼收在出處)', id: '--x-y' }, null], '對照組:白話 target 照用;沒有說明句 → 固定句、識別碼進出處')
    eq([plainTitleOf({ reason: '拿掉只給自動量測用的探針。元件不變' }), plainTitleOf({ reason: '改 scripts/x.mjs:12。' })], [{ title: '拿掉只給自動量測用的探針', id: null }, null], '沒有 target(noVisibleChange 只有 reason):白話的第一句當標題;過不了白話閘 → null(頁面退回固定句)')
  })
  t('頁面項目 = 一件事:同一個待辦的條目併成一項;只改註解那條不因同檔另一條的程式差異再出一項', () => {
    const row = (id, paths, backlog) => ({ id, kind: 'updated', entry: { id, target: id, paths, ...(backlog ? { backlog } : {}) } })
    const both = classify({ candidates: cands, rows: [row('9.9.9/a', [SPEC_PATH], [B1]), row('9.9.9/b', [TSX, ANAT], [B1]), row('9.9.9/c', [PNG])], ctx: ctx() }).items
    eq(both.map((i) => i.id).sort(), ['9.9.9/c', B1].sort(), '同一個待辦併成一項')
    eq(both.find((i) => i.id === B1).rows.map((r) => r.id).sort(), ['9.9.9/a', '9.9.9/b'], '兩條條目都在那一項')
    const codeChanged = { ...headFiles, [TSX]: 'export const a = 2 // 新註解\n' }
    const textOnly = { id: '9.9.9/t', kind: 'noVisibleChange', entry: { paths: [TSX], reviewPage: { skip: 'text-only' } } }
    const r = classify({ candidates: cands.filter((c) => c.path === TSX), rows: [textOnly, row('9.9.9/d', [TSX], [B2])], ctx: ctx({ readHead: (p) => codeChanged[p] ?? null }) })
    eq(r.items.map((i) => i.id), [B2], '程式差異只出在改程式那一項')
  })
  t('(e) text-only:只改註解 → 不上頁;程式字串改了 / 規格段落 → 上頁', () => {
    eq(verdicts({ skip: 'text-only' }).anat, 'show', '說明頁改了 JSX 字 → 不是只改註解')
    eq(verdicts({ skip: 'text-only' }).tsx, 'skip', '只改註解')
    const tsxOnly = classify({ candidates: cands.filter((c) => c.path === TSX), rows: rowsWith({ skip: 'text-only' }), ctx: ctx() }).candidates[0]
    eq(tsxOnly.verdict, 'skip', '只改註解')
    eq(verdicts({ skip: 'text-only' }).spec, 'show', '規格')
    eq(stripComments("const u = 'https://x.y/z' /* a */ // b"), stripComments("const u = 'https://x.y/z' /* c */ // d"), '字串裡的 // 不是註解')
  })
  t('只改註解的條目 + 改程式且驗得過的條目涵蓋同一檔 → 不上頁;改程式那條沒理由 → 上頁', () => {
    const codeChanged = { ...headFiles, [TSX]: 'export const a = 2 // 新註解(照 x.spec.md「鍵盤」)\n' }
    const c2 = ctx({ readHead: (p) => codeChanged[p] ?? null })
    const tsxCand = cands.filter((c) => c.path === TSX)
    const textOnly = { id: '9.9.9/c', kind: 'noVisibleChange', entry: { paths: [TSX], reviewPage: { skip: 'text-only' } } }
    const code = (rp) => ({ id: '9.9.9/d', kind: 'updated', entry: { id: '9.9.9/d', paths: [TSX], reviewPage: rp } })
    eq(classify({ candidates: tsxCand, rows: [textOnly], ctx: c2 }).candidates[0].verdict, 'show', '只有只改註解那條,程式卻改了')
    eq(classify({ candidates: tsxCand, rows: [textOnly, code({ skip: 'spec-restored', spec: `${SPEC_PATH}:5` })], ctx: c2 }).candidates[0].verdict, 'skip', '另一條驗過')
    eq(classify({ candidates: tsxCand, rows: [textOnly, code(undefined)], ctx: c2 }).candidates[0].verdict, 'show', '另一條沒理由')
  })
  t('一個檔被兩條涵蓋:一條驗得過、一條沒理由 → 上頁', () => {
    const rows = [...rowsWith({ skip: 'text-only' }, [TSX]), { id: '9.9.9/y', kind: 'updated', entry: { id: '9.9.9/y', paths: [TSX] } }]
    eq(classify({ candidates: cands.filter((c) => c.path === TSX), rows, ctx: ctx() }).candidates[0].verdict, 'show', '兩條')
  })
  t('頁面:骨架 digest 自洽;多放項目 / 改骨架 / head 過期 → 驗頁紅;只改 ai-note → 綠', () => {
    const { items } = classify({ candidates: cands, rows: rowsWith(undefined), ctx: ctx() })
    const sm = pageFigures(items, ctx())
    const page = renderPage({ version: '9.9.9', base: 'v9.9.8', head: 'c'.repeat(40), repo: '/r', items, decisions: [], preview: '', ...sm })
    const { manifest } = page
    eq(pageProblems(filled(page.html), manifest, { currentHead: 'c'.repeat(40) }), [], '原樣')
    const blankNote = page.html.replace(new RegExp(`<p class="hint">${AI_NOTE_PLACEHOLDER}[^<]*</p>`, 'g'), '')
    eq([page.html, blankNote].map((h) => pageProblems(h, manifest, { currentHead: 'c'.repeat(40) }).some((p) => p.includes('說明還沒填'))), [true, true], '說明留著產生器的提示、或清成空的 → 紅')
    const noted = page.html.replace(/(<!--ai-note:9\.9\.9\/x-->)[\s\S]*?(<!--\/ai-note:9\.9\.9\/x-->)/, '$1<p>改前 24、改後 28</p>$2')
    eq(pageProblems(noted, manifest, { currentHead: 'c'.repeat(40) }), [], '只補說明')
    const extra = noted.replace('</body>', '<section data-review-item="9.9.9/z"><h3>手加的</h3></section></body>')
    const p1 = pageProblems(extra, manifest, { currentHead: 'c'.repeat(40) })
    if (!p1.some((p) => p.includes('9.9.9/z')) || !p1.some((p) => p.includes('骨架'))) throw new Error(`多放項目沒被指名:${p1}`)
    if (!pageProblems(noted, manifest, { currentHead: 'd'.repeat(40) }).some((p) => p.includes('重新產生'))) throw new Error('head 過期沒紅')
    if (!pageProblems(noted.replace('<h2>要你看</h2>', '<h2>要你看</h2><p>另外補充一項</p>'), manifest, { currentHead: 'c'.repeat(40) }).some((p) => p.includes('骨架'))) throw new Error('骨架外加字沒紅')
    eq(emptyAiNotes(noted), emptyAiNotes(page.html), 'emptyAiNotes')
    eq(parseMarker(page.html).digest, page.skeletonDigest, 'marker digest')
    // ai-note 裡放圖 / 連結 → 紅;圖只能經 --images 進骨架,而且只收給看的 id
    const withImg = page.html.replace(/(<!--ai-note:9\.9\.9\/x-->)[\s\S]*?(<!--\/ai-note:9\.9\.9\/x-->)/, '$1<img src="https://x/y.png">$2')
    if (!pageProblems(withImg, manifest, { currentHead: 'c'.repeat(40) }).some((p) => p.includes('圖或連結'))) throw new Error('ai-note 放圖沒紅')
    const withLink = page.html.replace(/(<!--ai-note:9\.9\.9\/x-->)[\s\S]*?(<!--\/ai-note:9\.9\.9\/x-->)/, '$1<p>見 https://x/y</p>$2')
    if (!pageProblems(withLink, manifest, { currentHead: 'c'.repeat(40) }).some((p) => p.includes('圖或連結'))) throw new Error('ai-note 放連結沒紅')
    const imgPage = renderPage({ version: '9.9.9', base: 'v9.9.8', head: 'c'.repeat(40), repo: '/r', items, decisions: [], preview: '', images: { '9.9.9/x': [{ src: 'https://x/after.png', caption: '改後高 28' }] }, ...sm })
    eq(pageProblems(filled(imgPage.html), imgPage.manifest, { currentHead: 'c'.repeat(40) }), [], '經產生器放的圖')
    let threw = false
    try { renderPage({ version: '9.9.9', base: 'v', head: 'c'.repeat(40), repo: '/r', items, decisions: [], preview: '', images: { '9.9.9/zz': [{ src: 'a.png' }] } }) } catch { threw = true }
    if (!threw) throw new Error('--images 收了不在給看集合的 id')
  })
  t('「要你看」的圖:量到差異 → 產生器自己放前後圖;拿掉圖 → 紅、補回 → 綠;沒圖要寫理由;沒有同機量測 → 紅;深色樣式拿掉 → 紅', () => {
    const HEAD40 = 'c'.repeat(40)
    const probs = (pg, m = pg.manifest) => pageProblems(filled(pg.html), m, { currentHead: HEAD40, readImage: rd(pg) })
    const render = (items, over = {}) => renderPage({ version: '9.9.9', base: 'v9.9.8', head: HEAD40, repo: '/r', items, decisions: [], preview: '', ...over })
    const over = ctx({ sameMachine: { records: [rec(BASE_SHA, img(0)), rec(HEAD_SHA, img(201))] } })
    const { items } = classify({ candidates: cands, rows: rowsWith(undefined), ctx: over })
    const sm = pageFigures(items, over)
    const f = sm.figures['9.9.9/x']
    eq([f.measured, f.shots.map((s) => s.file), f.none], [['x.png'], ['x.png'], null], '超過門檻的場景放圖')
    eq([/^img\/[0-9a-f]{64}\.png$/.test(f.shots[0].before.src), /^img\/[0-9a-f]{64}\.png$/.test(f.shots[0].after.src), f.shots[0].pct], [true, true, 0.502], '前後兩張是頁面旁的圖檔(檔名 = 內容雜湊)、差異 %')
    const page = render(items, sm)
    eq(probs(page), [], '有圖 → 綠')
    eq(/<figcaption>改前改後有 0\.502% 的畫面不一樣/.test(page.html) && /<details[^>]*data-review-source[^>]*>[\s\S]*拍的畫面:design-system-components-x--a/.test(page.html), true, '圖說白話寫差異 %、場景名在出處')
    // 拿掉圖(產生器退化:量到差異卻沒放)→ 紅並指名;手動從頁上刪 → 也紅;補回 → 綠
    const noFig = render(items, { ...sm, figures: { '9.9.9/x': { ...f, shots: [] } } })
    const p1 = probs(noFig)
    if (!p1.some((p) => p.includes('9.9.9/x') && p.includes('頁上沒有它的前後圖'))) throw new Error(`拿掉圖沒紅:${p1}`)
    const cut = page.html.replace(/<figure class="shot"[\s\S]*?<\/figure>/, '')
    if (!pageProblems(cut, page.manifest, { currentHead: HEAD40, readImage: rd(page) }).some((p) => p.includes('頁上沒有它的前後圖'))) throw new Error('從頁上刪圖沒紅')
    const oneImg = page.html.replace(/(<figure class="shot"[\s\S]*?)<img src="img\/[^"]+"[^>]*>/, '$1')
    if (!pageProblems(oneImg, page.manifest, { currentHead: HEAD40, readImage: rd(page) }).some((p) => p.includes('頁上沒有它的前後圖'))) throw new Error('只剩一張沒紅')
    eq(probs(render(items, sm)), [], '補回 → 綠')
    // 都在門檻內 → 一行「沒有圖:<理由>」;拿掉那一行 → 紅
    const within = pageFigures(items, ctx())
    eq(within.figures['9.9.9/x'].none.startsWith('沒有圖:量到的 1 張場景前後差異都 ≤ 門檻'), true, '門檻內的理由')
    eq(probs(render(items, within)), [], '沒圖但有理由 → 綠')
    const noReason = render(items, { ...within, figures: { '9.9.9/x': { ...within.figures['9.9.9/x'], none: null } } })
    if (!probs(noReason).some((p) => p.includes('沒寫機器理由'))) throw new Error('沒圖也沒理由沒紅')
    eq(pageFigures(items, ctx({ shots: () => [] })).figures['9.9.9/x'].none.startsWith('沒有圖:沒有量測場景拍到'), true, '沒有場景的理由')
    // 沒有同機量測 / 量測不能用 → 紅(量不到不當成沒有);沒有「要你看」→ 不要求
    if (!probs(render(items)).some((p) => p.includes('沒帶 --same-machine'))) throw new Error('沒有同機量測沒紅')
    const stale = pageFigures(items, ctx({ sameMachine: { records: [rec(HEAD_SHA, img(0))] } }))
    if (!probs(render(items, stale)).some((p) => p.includes('沒有上一個發布 tag'))) throw new Error('量測不能用沒紅')
    eq(probs(render([])), [], '沒有要你看 → 不要求量測')
    // 舊 manifest(沒有 look / figures)→ 紅
    if (!probs(page, { head: HEAD40, skeletonDigest: page.skeletonDigest, ids: page.ids }).some((p) => p.includes('舊版產生器'))) throw new Error('舊 manifest 沒紅')
    // 每項最多 FIGURES_PER_ITEM 張、沒有整頁上限(BL-446 (1):圖是頁面旁的獨立檔;0.1.0-beta.162 內嵌到第 44 張就停)
    const Y = 'packages/design-system/src/components/Y'
    const many = Array.from({ length: FIGURES_PER_ITEM + 2 }, (_, i) => ({ file: `x${i}.png`, id: `x--s${i}`, dir: 'packages/design-system/src/components/X', story: null }))
    const shotsAll = [...many, { file: 'y.png', id: 'y--s', dir: Y, story: null }]
    const recAll = (commit, n) => ({ commit, instrument: 'i'.repeat(64), read: (fl) => (shotsAll.some((s) => s.file === fl) ? img(n + Number(/\d+/.exec(fl)?.[0] ?? 0)) : null) })
    const cMany = ctx({ shots: () => shotsAll, sameMachine: { records: [recAll(BASE_SHA, 0), recAll(HEAD_SHA, 300)] } })
    const two = [{ id: 'A', candidates: [{ path: TSX }] }, { id: 'B', candidates: [{ path: `${Y}/y.tsx` }] }]
    const capped = pageFigures(two, cMany)
    eq([capped.figures.A.shots.length, capped.figures.A.omitted.length, capped.figures.B.shots.length], [FIGURES_PER_ITEM, 2, 1], '每項上限')
    const fifty = Array.from({ length: 30 }, (_, i) => ({ file: `z${i}.png`, id: `z--s${i}`, dir: `packages/design-system/src/components/Z${i}`, story: null }))
    const recZ = (commit, n) => ({ commit, instrument: 'i'.repeat(64), read: (fl) => (/^z\d+\.png$/.test(fl) ? img(n + Number(/\d+/.exec(fl)[0])) : null) })
    const cZ = ctx({ shots: () => fifty, sameMachine: { records: [recZ(BASE_SHA, 0), recZ(HEAD_SHA, 300)] } })
    const zItems = fifty.map((s, i) => ({ id: `Z${i}`, candidates: [{ path: `packages/design-system/src/components/Z${i}/z.tsx` }] }))
    const zFigs = pageFigures(zItems, cZ)
    eq(zItems.every((it) => zFigs.figures[it.id].shots.length === 1), true, '30 項 60 張圖全放(舊上限 48 張),沒有丟出')
    const zPage = render(zItems.map((it) => ({ ...it, reasons: ['條目沒有 reviewPage 排除理由'], rows: [] })), zFigs)
    eq([(zPage.html.match(/\bsrc="data:/g) ?? []).length, zPage.assets.size], [0, 60], '頁上不內嵌、60 個圖檔')
    eq(probs(zPage), [], '60 張圖的頁 → 綠')
    // 圖檔:不在 / 被換 / 沒給讀圖方法 → 紅;補回 → 綠
    const firstSrc = [...zPage.assets.keys()][0]
    if (!pageProblems(zPage.html, zPage.manifest, { currentHead: HEAD40, readImage: (src) => (src === firstSrc ? null : zPage.assets.get(src)) }).some((p) => p.includes(firstSrc) && p.includes('不在頁面旁'))) throw new Error('圖檔不在沒紅')
    if (!pageProblems(zPage.html, zPage.manifest, { currentHead: HEAD40, readImage: (src) => (src === firstSrc ? img(1) : zPage.assets.get(src)) }).some((p) => p.includes('雜湊 ≠ 檔名'))) throw new Error('圖檔被換沒紅')
    if (!pageProblems(zPage.html, zPage.manifest, { currentHead: HEAD40 }).some((p) => p.includes('讀不到圖檔'))) throw new Error('沒給讀圖方法沒紅')
    // 同一張圖只放一次:兩項量到同一個場景 → 第一項放圖、第二項寫指向;重複放 → 紅;拿掉那張 → 兩項都紅;補回 → 綠
    const shared = [{ id: 'P', candidates: [{ path: TSX }] }, { id: 'Q', candidates: [{ path: `packages/design-system/src/components/X/x2.tsx` }] }].map((it) => ({ ...it, reasons: ['條目沒有 reviewPage 排除理由'], rows: [{ entry: { target: `${it.id} 的改動` } }] }))
    const cShared = ctx({ sameMachine: { records: [rec(BASE_SHA, img(0)), rec(HEAD_SHA, img(201))] } })
    const sf = pageFigures(shared, cShared)
    eq([sf.figures.P.shots.map((x) => x.file), sf.figures.Q.shots.length, sf.figures.Q.refs], [['x.png'], 0, [{ file: 'x.png', item: 'P' }]], '第二項只寫指向')
    const sp = render(shared, sf)
    eq([(sp.html.match(/<figure class="shot"/g) ?? []).length, (sp.html.match(/data-review-shot-ref="x\.png"/g) ?? []).length, sp.html.includes('前後圖放在「P 的改動」那一項')], [1, 1, true], '頁上同一張圖只出現一次 + 一個指向')
    eq(probs(sp), [], '同圖一次 → 綠')
    // 核對第 6 點:兩項都只靠元件目錄量到(判不出)→ 照舊掛,圖說寫「可能來自」兩項
    eq([sf.figures.P.shots[0].maybe, sp.html.includes('差異可能來自:「P 的改動」、「Q 的改動」'), jargonProblems(sp.html)], [['P', 'Q'], true, []], '判不出 → 可能來自兩項')
    // 只改規格說明(.md 不進建置)的那一項:圖不掛在它下面、寫「只改到規格說明文字」;對照組 = 上面 Q 改的是 x2.tsx → 照舊掛
    const withSpec = [{ id: 'P', candidates: [{ path: TSX }] }, { id: 'S', candidates: [{ type: 'spec', path: SPEC_PATH, section: '## 尺寸' }] }].map((it) => ({ ...it, reasons: ['條目沒有 reviewPage 排除理由'], rows: [{ entry: { target: `${it.id} 的改動` } }] }))
    const ws = pageFigures(withSpec, cShared)
    eq([ws.figures.P.shots.map((x) => [x.file, x.maybe]), ws.figures.S.refs, ws.figures.S.measured, /^沒有圖:改到的只有規格說明等不進建置的檔/.test(ws.figures.S.none ?? '')], [[['x.png', ['P']]], [], [], true], '只改規格說明 → 圖不掛在它下面')
    const wsPage = render(withSpec, ws)
    eq([wsPage.html.includes('這一項只改到規格說明文字,不會改變畫面'), wsPage.html.includes('差異可能來自'), probs(wsPage)], [true, false, []], '規格那項寫理由、圖說不寫可能來自(只剩一項)、驗頁綠')
    // 兩面:只改參考圖的那一項 —— 參考圖不進建置(infra/),但它就是那張圖 → 要有前後圖,不得寫「只改到規格說明」
    // (0.1.0-beta.162 真量測:16 個參考圖項目全被當成規格說明、6 項的前後圖不見,驗頁 0 條);同一頁只改規格說明的那一項維持沒圖
    const withBaseline = [{ id: 'G', candidates: [{ type: 'baseline', path: PNG }] }, { id: 'S', candidates: [{ type: 'spec', path: SPEC_PATH, section: '## 尺寸' }] }].map((it) => ({ ...it, reasons: ['條目沒有 reviewPage 排除理由'], rows: [{ entry: { target: `${it.id} 的改動` } }] }))
    const wg = pageFigures(withBaseline, cShared)
    eq([wg.figures.G.shots.map((x) => [x.file, x.maybe]), wg.figures.G.none, wg.figures.S.shots.length, wg.figures.S.refs, /^沒有圖:改到的只有規格說明等不進建置的檔/.test(wg.figures.S.none ?? '')], [[['x.png', []]], null, 0, [], true], '只改參考圖 → 有前後圖;只改規格說明 → 維持沒圖')
    const wgPage = render(withBaseline, wg)
    eq([(wgPage.html.match(/<figure class="shot"/g) ?? []).length, (wgPage.html.match(/這一項只改到規格說明文字/g) ?? []).length, probs(wgPage)], [1, 1, []], '頁上:參考圖那項一張圖、規格那項一行理由、驗頁綠')
    // 判得出:改到這個場景自己的範例檔的只有一項 → 只掛在它下面;另一項寫「歸別項」;對照組 = 上面 P / Q(都不是範例檔)→ 判不出
    const withStory = [{ id: 'P', candidates: [{ path: TSX }] }, { id: 'V', candidates: [{ type: 'file', path: SHOTS[0].story }] }].map((it) => ({ ...it, reasons: ['條目沒有 reviewPage 排除理由'], rows: [{ entry: { target: `${it.id} 的改動` } }] }))
    const wv = pageFigures(withStory, cShared)
    eq([wv.figures.V.shots.map((x) => [x.file, x.maybe]), wv.figures.P.shots.length, wv.figures.P.refs, wv.figures.P.elsewhere, /^沒有圖:量到有差異的 1 張圖歸別項/.test(wv.figures.P.none ?? '')], [[['x.png', []]], 0, [], [{ file: 'x.png', item: 'V', linked: true }], true], '判得出 → 只掛在改到範例檔的那一項')
    const wvPage = render(withStory, wv)
    eq([(wvPage.html.match(/<figure class="shot"/g) ?? []).length, wvPage.html.includes('差異歸「V 的改動」那一項'), probs(wvPage)], [1, true, []], '歸別項:頁上一張圖、另一項寫歸誰、驗頁綠')
    // 核對第 5 點:圖說寫差異在哪、什麼形狀。整塊往左 4 像素(殘差 0)→ 寫位移;長高 4 像素(只有底邊移)→ 不說成整塊移,寫位置
    const blockBase = paint([TEXT, [30, 105, 20, 12]])
    const moveShape = diffShape(blockBase, paint([TEXT, [26, 105, 20, 12]]), pngDiffOf(blockBase, paint([TEXT, [26, 105, 20, 12]])).box)
    eq([moveShape.kind, moveShape.dx, moveShape.dy, shapeWords(moveShape)], ['move', -4, 0, '變的是畫面左側中間約 20×12 像素的一整塊:整塊往左 4 像素、內容不變'], '整塊往左 4 像素')
    const grow = paint([TEXT, [30, 105, 20, 16]])
    const growShape = diffShape(blockBase, grow, pngDiffOf(blockBase, grow).box)
    eq([growShape.kind, shapeWords(growShape)], ['region', '變的地方在畫面左側中間(約 20×4 像素的一塊)'], '對照組:長高(只有底邊移)→ 寫位置,不說整塊移')
    const moveCtx = ctx({ sameMachine: { records: [rec3(BASE_SHA, { 'x.png': paint([[20, 20, 160, 100], [30, 140, 60, 40]]) }), rec3(HEAD_SHA, { 'x.png': paint([[20, 20, 160, 100], [26, 140, 60, 40]]) })] } })
    const mf = pageFigures(shared.slice(0, 1), moveCtx)
    eq([mf.figures.P.none, render(shared.slice(0, 1), mf).html.includes('變的是畫面左下角約 60×40 像素的一整塊:整塊往左 4 像素、內容不變')], [null, true], '頁上圖說寫位移(差異 0.8% 的那張)')
    const fig1 = /<figure class="shot"[\s\S]*?<\/figure>/.exec(sp.html)[0]
    const dup = sp.html.replace(/(<p class="hint" data-review-shot-ref="x\.png">)/, `${fig1}$1`)
    if (!pageProblems(dup, sp.manifest, { currentHead: HEAD40, readImage: rd(sp) }).some((p) => p.includes('放了 2 次'))) throw new Error('同一張圖放兩次沒紅')
    const gone = pageProblems(sp.html.replace(fig1, ''), sp.manifest, { currentHead: HEAD40, readImage: rd(sp) })
    if (!['「P」', '「Q」'].every((w) => gone.some((p) => p.includes(w) && p.includes('頁上沒有它的前後圖')))) throw new Error(`拿掉那張圖,放圖與指向的兩項沒都紅:${gone}`)
    eq(probs(render(shared, sf)), [], '補回 → 綠')
    // 裁出變了的那塊:pixelmatch 差異框 + 留白,夾在圖內;太大 → 整張
    const square = () => { const p = new PngImage({ width: 1000, height: 800 }); p.data.fill(255); for (let y = 120; y < 130; y++) for (let x = 100; x < 110; x++) { const k = (y * 1000 + x) * 4; p.data[k] = p.data[k + 1] = p.data[k + 2] = 0 } return PngImage.sync.write(p) }
    const blank = (() => { const p = new PngImage({ width: 1000, height: 800 }); p.data.fill(255); return PngImage.sync.write(p) })()
    const d = pngDiffOf(blank, square())
    eq(d.box, { x: 100, y: 120, w: 10, h: 10 }, '差異框')
    const cb = cropBox(d.box, 1000, 800)
    eq(cb.x <= 100 && cb.y <= 120 && cb.x + cb.w >= 110 && cb.y + cb.h >= 130 && cb.w === 360 && cb.h === 200, true, `裁切框含差異框、最小 360×200(${JSON.stringify(cb)})`)
    const cropped = PngImage.sync.read(cropPng(square(), cb))
    eq([cropped.width, cropped.height], [360, 200], '裁出來的尺寸')
    eq(cropBox({ x: 0, y: 0, w: 900, h: 700 }, 1000, 800), { x: 0, y: 0, w: 1000, h: 800 }, '變了大半張 → 整張')
    // 深色:骨架樣式帶齊淺色 / 深色 / 未設;拿掉任何一條或寫死色值 → 紅(重算 digest 模擬產生器退化,不是骨架被改)
    const restyle = (css) => {
      const html0 = page.html.replace(`<style>${PAGE_STYLE}</style>`, `<style>${css}</style>`).replace(/;digest=[0-9a-f]+"/, ';digest="')
      const dg = skeletonDigest(html0)
      return { html: html0.replace(';digest="', `;digest=${dg}"`), manifest: { ...page.manifest, skeletonDigest: dg } }
    }
    eq(themeProblems(page.html), [], '產生器的樣式')
    if (!probs(restyle('body{font:15px/1.6 system-ui;color:#1f2328}section{border:1px solid #d0d7de}')).some((p) => p.includes('不支援深色'))) throw new Error('舊的寫死淺色樣式沒紅')
    for (const [cut2, what] of [[/@media \(prefers-color-scheme:dark\)\{[^{}]*\{[^{}]*\}\}/, 'prefers-color-scheme'], [/:root\[data-theme=dark\]\{[^}]*\}/, 'data-theme=dark'], [/:root\[data-theme=light\]\{[^}]*\}/, 'data-theme=light'], [/color-scheme:light dark;/, 'light dark']]) {
      const pg = restyle(PAGE_STYLE.replace(cut2, ''))
      if (!probs(pg).some((p) => p.includes('不支援深色') && p.includes(what))) throw new Error(`拿掉 ${what} 沒紅`)
    }
    if (!probs(restyle(PAGE_STYLE.replace('color:var(--fg)', 'color:#1f2328'))).some((p) => p.includes('寫死色值'))) throw new Error('寫死字色沒紅')
    // 白話(SKILL「給 user 的決策頁」第 3、6 點,BL-328):產生器的頁(候選帶路徑、編號、場景名)出處段以外沒有術語;
    // 產生器退化把路徑放回「改在哪裡」→ 紅;AI 在說明區塊寫術語 → 紅;user 原話裡的路徑照錄 → 不紅(兩面)
    eq(jargonProblems(page.html), [], '產生器的字白話(出處段以外)')
    // 規格段名帶來源連結 / 待辦編號 / --變數 / 檔名,共用程式主詞帶副檔名(BL-446 最終頁 123 處):plainWhere 之後白話;原樣段名 → 紅(兩面)
    {
      const raw = '## API skeleton(對齊 X)([來源](https://github.com/a/b/blob/82fb128c43f9927c1370a2732cd5aa9e6663ca11/c.mdx)) · `--item-px` · row-suffix.spec.md(2026-12-11,BL-427)· ds-canonical/references/hit-area.md · frontmatter'
      const where = plainWhere({ path: 'packages/design-system/src/lib/date-locale.ts', type: 'spec', section: raw })
      eq(jargonProblems(`<p>${esc(where)}</p>`), [], '規格段名與共用程式主詞白話')
      eq(where, 'date-locale 共用程式的規格「API skeleton(對齊 X) · item-px · row-suffix 規格(2026-12-11)· hit-area · 檔頭」', '段名只留字面')
      if (jargonProblems(`<p>${esc(raw)}</p>`).length < 4) throw new Error('原樣段名沒紅(對照組)')
    }
    const rejig = (html1) => { const h0 = html1.replace(/;digest=[0-9a-f]+"/, ';digest="'); const dg = skeletonDigest(h0); return { html: h0.replace(';digest="', `;digest=${dg}"`), manifest: { ...page.manifest, skeletonDigest: dg } } }
    if (!probs(rejig(page.html.replace('<dt>改在哪裡</dt><dd>', '<dt>改在哪裡</dt><dd>packages/design-system/src/components/X/x.tsx '))).some((p) => p.includes('檔案路徑'))) throw new Error('路徑放回出處段以外沒紅')
    if (!probs({ html: page.html.replace(/(<!--ai-note:9\.9\.9\/x-->)[\s\S]*?(<!--\/ai-note:9\.9\.9\/x-->)/, '$1<p>reviewPage 沒寫</p>$2'), manifest: page.manifest }).some((p) => p.includes('工程術語'))) throw new Error('說明區塊寫術語沒紅')
    eq(jargonProblems(rejig(page.html.replace('<dt>為什麼要你看</dt>', '<dt>你說過的話</dt><dd>「<span data-user-quote>scripts/a/b.mjs 怎麼了</span>」</dd><dt>為什麼要你看</dt>')).html), [], 'user 原話裡的路徑照錄')
    // 手機版面(SKILL「給 user 的決策頁」第 6 點,BL-328):產生器的頁有 viewport 與長字換行;拿掉任一 → 紅(兩面)
    eq(layoutProblems(page.html), [], '產生器的手機版面')
    if (!probs(restyle(PAGE_STYLE.replace(';overflow-wrap:anywhere', ''))).some((p) => p.includes('沒有手機版面') && p.includes('overflow-wrap'))) throw new Error('拿掉長字換行沒紅')
    // 層次(第 6 點「重點要一眼看得到」):決策題說明有 ask 區塊 → 綠;拿掉 → 紅(兩面)
    {
      const okNote = '<div class="now"><p>現在…</p></div><div class="ask"><p>可以就回「可以」</p></div>'
      const sec = (n) => `<section data-review-item="BL-9"><h3>t</h3><!--ai-note:BL-9-->${n}<!--/ai-note:BL-9--><dl><dd data-decision-version="this">9</dd></dl></section>`
      eq(decisionAskProblems(sec(okNote)), [], '決策題有要你回區塊')
      if (decisionAskProblems(sec(okNote.replace('class="ask"', 'class="why"'))).length !== 1) throw new Error('決策題拿掉要你回區塊沒紅')
      eq(decisionAskProblems(sec('<p>看圖</p>').replace('data-decision-version', 'data-x')), [], '不是決策題不判')
    }
    // 字級(第 6 點「字要夠大」;BL-725):內文改回 15、圖說改回 13 → 各自紅(兩面;產生器現行的樣式上面已判綠)
    if (!probs(restyle(PAGE_STYLE.replace('body{font:16px/', 'body{font:15px/'))).some((p) => p.includes('字太小') && p.includes('內文'))) throw new Error('內文 15px 沒紅')
    if (!probs(restyle(PAGE_STYLE.replace('figcaption{color:var(--muted);font-size:14px', 'figcaption{color:var(--muted);font-size:13px'))).some((p) => p.includes('字太小') && p.includes('13px'))) throw new Error('圖說 13px 沒紅')
    {
      const html0 = page.html.replace(/<meta name="viewport"[^>]*>\n/, '').replace(/;digest=[0-9a-f]+"/, ';digest="')
      const dg = skeletonDigest(html0)
      if (html0.includes('name="viewport"') || !probs({ html: html0.replace(';digest="', `;digest=${dg}"`), manifest: { ...page.manifest, skeletonDigest: dg } }).some((p) => p.includes('沒有手機版面') && p.includes('viewport'))) throw new Error('拿掉 viewport 沒紅')
    }
    // 對比:每組字色 / 連結 / 次要字對底色 ≥ 4.5:1(WCAG 1.4.3)
    const lum = (hex) => { const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2] }
    const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05) }
    for (const [mode, p] of Object.entries(PAGE_PALETTE)) for (const k of ['fg', 'muted', 'link']) if (ratio(p[k], p.bg) < 4.5) throw new Error(`${mode} ${k} 對比 ${ratio(p[k], p.bg).toFixed(2)} < 4.5`)
    for (const [mode, p] of Object.entries(PAGE_PALETTE)) for (const [k, b] of [['fg', 'surface'], ['muted', 'surface'], ['fg', 'attention']]) if (ratio(p[k], p[b]) < 4.5) throw new Error(`${mode} ${k} 對 ${b} 對比 ${ratio(p[k], p[b]).toFixed(2)} < 4.5`)
    // 大小與內嵌圖數上限
    eq(sizeProblems(`<img src="data:x">`.repeat(REVIEW_PAGE_MAX_DATA_URIS)), [], '49 個 data: URI')
    eq(sizeProblems(`<img src="data:x">`.repeat(REVIEW_PAGE_MAX_DATA_URIS + 1)).length, 1, '50 個 data: URI')
    eq(sizeProblems('x'.repeat(REVIEW_PAGE_MAX_BYTES + 1)).length, 1, '超過 4 MiB')
  })
  t('帳本形狀:reviewPage 欄寫錯 → ledgerShapeProblems 紅', () => {
    const bad = [
      { skip: 'nope' }, { skip: 'spec-restored', spec: 'x.md' }, { skip: 'decided', backlog: 'BL-1', quote: '好' },
      { skip: 'imperceptible', measure: { what: 'a', before: 1, after: 1, unit: 'px', how: 'b' } }, { skip: 'text-only', extra: 1 },
      { skip: 'decided', backlog: B1, quote: '高度改成 28', seen: 3 },
    ]
    for (const rp of bad) if (!reviewPageProblems(rp, 'r').length) throw new Error(`沒擋:${JSON.stringify(rp)}`)
    for (const rp of [{ skip: 'text-only' }, { skip: 'imperceptible' }, { skip: 'decided', backlog: B1, quote: '高度改成 28' }, { skip: 'decided', backlog: B1, quote: '高度改成 28', seen: '28 看起來對了' }]) eq(reviewPageProblems(rp, 'r'), [], JSON.stringify(rp))
    eq(REVIEW_PAGE_SKIPS.length, 6, '六種理由')
    const ledger = { releases: { '9.9.9': { changes: [], updated: [{ id: '9.9.9/x', target: 't', note: '一句。', spec: 'src/a.spec.md「b」', paths: ['a/b/c.tsx'], reviewPage: { skip: 'nope' } }] } } }
    if (!ledgerShapeProblems(ledger).some((p) => p.includes('reviewPage'))) throw new Error('ledgerShapeProblems 沒驗 reviewPage')
  })
  t('noVisibleChange 的 spec(一段):形狀對 → 綠、寫錯 → 紅;只涵蓋那一段,同檔別段不算(paths 會連別段一起算)(必修 3)', () => {
    const nvc = (e) => ledgerShapeProblems({ releases: { '9.9.9': { changes: [], noVisibleChange: [{ reason: '只改說法。', backlog: [B1], ...e }] } } })
    eq(nvc({ spec: 'src/components/X/x.spec.md「尺寸」' }), [], '一段')
    eq(nvc({ spec: 'src/components/X/x.spec.md' }).length > 0, true, '少段名')
    const sec = (heading, body) => ({ id: `spec:${SPEC_PATH}#${heading}`, type: 'spec', path: SPEC_PATH, section: heading, body })
    const row = { id: '9.9.9/noVisibleChange[0]', kind: 'noVisibleChange', entry: { spec: 'src/components/X/x.spec.md「尺寸」', reason: '只改說法。' } }
    const byPaths = { ...row, entry: { paths: [SPEC_PATH], reason: '只改說法。' } }
    eq(coveringRows(sec('### 尺寸', '高 28。'), [row]).length, 1, '那一段')
    eq(coveringRows(sec('### 鍵盤', 'Esc 只關最內層。'), [row]).length, 0, '同檔別段不算')
    eq(coveringRows(sec('### 鍵盤', 'Esc 只關最內層。'), [byPaths]).length, 1, '對照組:paths 連別段一起算')
  })
  const failed = results.filter((r) => !r[1])
  for (const [name, ok, msg] of results) console.log(`${ok ? '✔' : '✘'} ${name}${ok ? '' : `\n    ${msg}`}`)
  console.log(`\n═══ user-review-page selftest ${results.length - failed.length}/${results.length} PASS ═══`)
  return failed.length === 0
}

/** 出題前先讀各台清點(BL-839):題目已有答覆 → 指名那一則;沒給清點、也沒說只有一台 → 停。空 = 可以出頁。 */
export function askedBefore(ids, { asks = null, single = false } = {}) {
  if (!ids.length || (single && !asks)) return []
  if (!asks) return ['有「要你決定」的題目,卻沒讀各台的使用者訊息清點 —— 加 --asks=<各台的 user-asks.json,逗號分開>;只有這一台在工作就加 --single-session']
  const files = readAskFiles(asks.split(','))
  for (const f of files) console.log(`清點\t「${f.name}」到 ${f.generatedAt} 為止`)
  return beforeAskingProblems(ids, files)
}

// ── CLI ──────────────────────────────────────────────────────────────────────────
// 比 realpath 不比字面路徑:經 symlink(macOS /tmp → /private/tmp)呼叫時字面不等,main 會靜默不跑、結束碼 0 —— 那是假綠
const isMain = (() => { try { return Boolean(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)) } catch { return false } })()
if (isMain) {
  const args = process.argv.slice(2)
  const opt = (name) => { const a = args.find((x) => x.startsWith(`--${name}=`)); return a ? a.slice(name.length + 3) : null }
  try {
    if (args.includes('--selftest')) process.exit(selftest() ? 0 : 1)
    if (args.includes('--measure')) {
      if (!opt('static-dir') || !opt('out')) throw new Error('--measure 要給 --static-dir=<storybook-static> --out=<目錄>')
      await measure({ staticDir: resolve(opt('static-dir')), outDir: resolve(opt('out')), base: opt('base'), head: opt('head') ?? 'HEAD' })
      process.exit(0)
    }
    if (opt('verify-page')) {
      const html = readFileSync(opt('verify-page'), 'utf8')
      const file = manifestFile()
      const manifest = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null
      // 圖檔在頁面旁(img/<sha256>.png,相對頁面)
      const pageDir = dirname(resolve(opt('verify-page')))
      const readImage = (src) => { const f = join(pageDir, src); return existsSync(f) ? readFileSync(f) : null }
      const problems = pageProblems(html, manifest, { currentHead: mustGit(['rev-parse', 'HEAD'], 'HEAD').trim(), readImage })
      for (const p of problems) console.error(`✘ ${p}`)
      if (problems.length) process.exit(1)
      console.log('✔ 頁面項目 ⊆ 給看集合、骨架未改、head 未過期、要你看的前後圖(或「沒有圖:理由」)都在、圖檔都在且沒被換')
      process.exit(0)
    }
    const r = run({ base: opt('base'), head: opt('head') ?? 'HEAD', ledgerFile: opt('ledger'), backlogFile: opt('backlog'), sameMachineDir: opt('same-machine') ? resolve(opt('same-machine')) : null })
    if (args.includes('--check')) {
      const problems = []
      for (const { id, entry } of r.rows) if (entry.reviewPage !== undefined) problems.push(...reviewPageProblems(entry.reviewPage, id))
      printTable(r)
      for (const p of problems) console.error(`✘ 帳本 reviewPage:${p}`)
      process.exit(problems.length ? 1 : 0)
    }
    if (args.includes('--page')) {
      const out = opt('out')
      if (!out) throw new Error('--page 要給 --out=<html 路徑>')
      const inventory = { asks: opt('asks'), single: args.includes('--single-session') }
      const removal = { from: opt('removes-from') && resolve(opt('removes-from')), url: opt('same-url') }
      if (opt('cards')) process.exit(writeCardPage(r, resolve(opt('cards')), resolve(out), { ...inventory, removal }) ? 0 : 1)
      // 「要你看」每一項的前後圖由產生器自己從同機量測放(--images 只是補充);沒帶 --same-machine → 每項寫「沒有圖:沒有同機量測」,驗頁紅
      // --decisions-only:只出正本的決策題(版本中途先問決策;要你看的另出一頁),不量、不放「要你看」與「已定案」
      const decisionsOnly = args.includes('--decisions-only')
      const asked = askedBefore(r.allDecisions.map((d) => d.id), inventory)
      for (const p of asked) console.error(`✘ ${p}`)
      if (asked.length) process.exit(1)
      const { figures, sameMachine } = pageFigures(decisionsOnly ? [] : r.items, r.ctx)
      // BL-540:檢視頁與決策頁都放正本全部的決策題,逐題標目標版本(targetVersion,這一版的在前)。每題帶它改的規格(decisionSpecs)
      const pageDecisions = r.allDecisions.map((d) => ({ ...d, specs: decisionSpecs(d.id, r) }))
      const images = opt('images') ? JSON.parse(readFileSync(opt('images'), 'utf8')) : {}
      if (Object.keys(images).length) {
        const index = opt('storybook') ? join(resolve(opt('storybook')), 'index.json') : null
        const wrong = extraImageProblems(images, { readImage: (src) => { const f = join(dirname(resolve(out)), src); return existsSync(f) ? readFileSync(f) : null }, stories: index && existsSync(index) ? JSON.parse(readFileSync(index, 'utf8')).entries : null, shots: shotSourceOf(r, opt('records')?.split(','), process.cwd()) })
        for (const p of wrong) console.error(`✘ ${p}`)
        if (wrong.length) process.exit(1)
      }
      const page = renderPage({ version: r.version, base: r.base, head: r.head, repo: ROOT, items: r.items, decisions: pageDecisions, settled: settledForPage(r.settled, removal.from ? readFileSync(removal.from, 'utf8') : null), preview: opt('preview') ?? '', images, figures, sameMachine, decisionsOnly, follows: (opt('follows') ?? '').split(',').map((u) => u.trim()).filter(Boolean) })
      const { html, extra } = asRemoval(page.html, removal)
      writeFileSync(out, html)
      // 圖是頁面旁的獨立檔(BL-446):<頁面目錄>/img/<內容 sha256>.png;發布時頁面與 img/ 一起(publish_files)
      for (const [src, bytes] of page.assets) { const f = join(dirname(resolve(out)), src); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, bytes) }
      const file = manifestFile()
      mkdirSync(dirname(file), { recursive: true })
      writeFileSync(file, `${JSON.stringify({ schemaVersion: 1, format: REVIEW_PAGE_FORMAT, base: r.base, version: r.version, ...page.manifest, ...extra, pageSha256: createHash('sha256').update(html).digest('hex') }, null, 2)}\n`)
      printTable(r)
      for (const [id, f] of Object.entries(figures)) console.log(`圖\t${id}:${f.shots.length || f.refs.length ? `${f.shots.length} 張前後圖(${f.shots.map((s) => `${s.file} ${s.pct ?? '尺寸不同'}%`).join('、')})${f.refs.length ? `;${f.refs.length} 張同圖指向別項` : ''}` : f.none}${f.omitted.length ? `;另 ${f.omitted.length} 張沒放` : ''}${f.staticMiss ? `;${f.staticMiss.detail}` : ''}`)
      console.log(`頁面:${out}(${page.ids.length} 項,${Buffer.byteLength(page.html)} bytes);圖檔 ${page.assets.size} 個在 ${join(dirname(resolve(out)), REVIEW_IMAGE_DIR)}(發布時跟頁面一起);manifest:${file}`)
      process.exit(0)
    }
    if (args.includes('--json')) {
      // 寫完才結束:macOS 上 stdout 接管線(release-orchestrator.mjs reviewSinceConsent 的 spawnSync)是非同步寫,
      // console.log 之後立刻 process.exit(0) 會把大輸出截斷 → 發版閘讀到「不是 JSON」(165 的資料 ~40KB 實測截在第 105 行)
      const text = `${JSON.stringify({ base: r.base, head: r.head, version: r.version, candidates: r.candidates, items: r.items.map((i) => ({ id: i.id, reasons: i.reasons, candidates: i.candidates.map((c) => c.id) })), decisions: r.decisions.map((d) => d.id), otherDecisions: r.otherDecisions.map((d) => d.id), decisionVersions: Object.fromEntries(r.allDecisions.map((d) => [d.id, d.targetVersion])), settled: r.settled.map((d) => d.id), carried: [...r.carried].map((row) => row.id), titles: Object.fromEntries([...r.allDecisions, ...r.settled].map((d) => [d.id, d.title])) }, null, 2)}\n`
      process.stdout.write(text, () => process.exit(0))
    } else printTable(r)
  } catch (e) {
    console.error(`INSTRUMENT-FAIL user-review-page:${e.message}`)
    process.exit(2)
  }
}
