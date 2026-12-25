<!-- Authority/status: governance/planning/registry.json -->
# 多包 / 多步工作流程 v20 的證據(2026-12-16)

> 用途:`packages/design-system/ds-canonical/rules/work-process.md` v20 ——「合回點」包 × 目標表那一句:同一個目標指到不同項的只標出、不擋;同一個缺口開兩項由「每一包」第 6 點的同族判定擋;判部分 / 違反的列要指到未結項。`scripts/gates/static/merge-point.mjs` 同步改判定。
> 證據類別:0.1.0-beta.167 合回點實測(協調者 dry-run 被這條擋下的 8 個目標,本包逐條讀正本比對)+ 改前 / 改後同一組案例的對照組(品質;AI 判讀,不是 user 決定)。
> 待辦:沒有單獨的待辦編號(協調者在 0.1.0-beta.167 合回點派工;根因 = meta-patterns M37 代理)。

## 1. 量到的問題(0.1.0-beta.167 合回點,協調者 dry-run)

協調者在整合分支跑 `node scripts/gates/static/merge-point.mjs --apply tmp/merge167/manifest.json --dry-run`,「同一個目標兩包以上指到不同項」這條擋下 8 個目標(各包判部分 / 違反的列指到的項):

| 目標 | 各包指到的項 |
|---|---|
| G2 | BL-540(release、defer、coord)、BL-311(ssot311)、BL-314(tokens、cites) |
| G4 | BL-542(release)、BL-490(prune、coord)、BL-537(govdocs)、cisteps 新項、BL-314(cites)、install 新項、placement 新項 |
| G5 | quotes 新項、BL-542(release)、BL-340(relflow) |
| G7 | BL-540(release、defer)對 BL-314(cites、coord) |
| G12 | BL-526(ciaccel)、BL-540(defer)、cisteps 新項、BL-274(hooks) |
| G15 | hooks 新項 對 install 新項 |
| G16 | BL-526(cost)、BL-314(defer)、placement 新項 |
| G17 | BL-533(govdocs)對 install 新項 |

目標對齊代理逐條比過,8 條全是不同缺口。

## 2. 逐條確認(本包讀 `governance/backlog/items.json` 的標題與 rootCause;新項照派工不查)

| 項 | 狀態 | rootCause | 缺口一句話 |
|---|---|---|---|
| BL-540 | open | review-page-decision-list-spans-whole-backlog-not-this-release | 成品頁「要你決定」沒標目標版本,協調者轉述前沒篩 |
| BL-311 | in-progress | rule-text-change-not-propagated-to-implementing-checks | 規則文字改了,實作它的檢查不會跟著紅 |
| BL-314 | in-progress | user-verbatim-narrowed-between-source-and-review | 原話 → 正本 → 規格 → 派工 → 核對之間被縮窄 |
| BL-542 | open | session-project-folder-not-synced-after-release-so-shipped-governance-fixes-not-active | 主資料夾發版後沒跟上 main,已出貨的治理修正不生效 |
| BL-490 | open | defense-health-keep-verdict-not-recorded | 零捕獲 / 重疊判「留」之後沒有地方記 |
| BL-537 | open | review-nonblocking-findings-and-version-plan-outside-backlog | 非必修發現只在散文、版本計畫只在交接檔 |
| BL-340 | in-progress | pr-ci-runs-full-suite-for-any-change | PR CI 不論改什麼都跑全套 |
| BL-526 | open | governance-overhead-no-recurring-cost-readout | 治理開銷沒有定期讀數 |
| BL-274 | in-progress | substantive-edit-gate-keyword-guessing-self-lock | 還原成已提交內容要不要另開放行 |
| BL-533 | open | b165-canonical-review-nonblocking-findings | 165 治理正本唯讀審查的非必修發現 |

逐目標判定(同一列兩項以上 = 同一個目標底下不同的缺口):G2 三項、G4 四項(BL 部分)、G5 兩項(BL 部分)、G7 兩項、G12 三項(BL 部分)、G16 兩項(BL 部分)的 rootCause 都不同、改的東西也不同 —— 沒有兩項是同一個缺口。G15 兩邊都是新項、G17 對的是 install 新項,照派工不查。

項與項之間有互相提到的,逐處讀過、都不是同一缺口開兩項:BL-540 的覆蓋表有兩列(「曲解原話」「邏輯不好」)理由寫「同族根因 … 在 BL-314」—— 那是把轉述失真那一塊交給 BL-314 承接,BL-540 本身的缺口(成品頁題目沒標版本)沒有重開;BL-311 覆蓋表第 7 列 out-of-scope → BL-314(「做去別的地方」由 BL-314 承接);BL-537 的證據只是列舉 BL-314 是「把已出貨版本當目標」的 11 條之一。

結果:8 / 8 誤擋(擋下的全不是真問題)。另外看到這條沒擋、新判定會擋的(見第 6 節重放):install 包 G4 那一列判「部分」指到自己的 BL-NEW-2(取號 BL-560),那一項草稿裡是 dropped;多包判部分 / 違反指到的 BL-540、BL-542、BL-526、BL-537,被同一次合回的 coord 草稿標成 done。

## 3. 為什麼是代理(M37)

這條要保證的性質逐字是「同一個缺口不開兩項」;實際拿來判的值是「同一個目標」。G1–G18 是很大的 user 目標(例:G4「確保做完會是一個可以自動永續發展且確保SSOT的最佳實務…」),底下本來就有多個不同缺口 —— 兩者在「一個目標有兩個以上缺口」時就分開,這次 8 條全是這種。真正要防的「同一個缺口開兩項」,新項建立時由「每一包」第 6 點的同族判定(`merge-point.mjs` familyProblems:碰到同一批檔要寫 familyOf / notFamily)擋;正本裡既有的不同 BL 項本身就是不同缺口。

## 4. v19 的依據撐得起哪一半

v19 證據檔(`governance/planning/2026-12-15-work-process-evidence-v19.md`)第 21 行原句:

> - NASA SE Handbook 6.2 Requirements Management(https://www.nasa.gov/reference/6-2-requirements-management/):雙向追溯要持續維護,變更要附理由與處置。對應:每個合回點彙包 × 目標表,判部分 / 違反的列要指到一個項。

它撐得起「判部分 / 違反的列要指到一個項」(往下追得到承接的項),撐不起「一個目標只准一項」。v20 留前半、拿掉後半,並把「一個項」收緊成「未結項」:指到已 done / dropped 的項等於沒有人承接那一塊。

## 5. 對照「檢查的帳」(`packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md`)

逐字引:

> - 每道防線(`failure-class-registry.json` `defenses` 每一列、`stopChecks` 每一支)由機器記三個讀數:**真擋**(擋下後交付物有改;CI = 那個 job 紅過而且不是重跑就綠)、**誤擋**(擋下後只改了說法;CI = 重跑就綠)、**花費**(CI 機器分鐘;被擋多出的回合與 token;技能一次執行的 token)。

> - 被點名的防線三選一:改成查交付物、放寬、移除(退場判法照 `/knowledge-prune`「只移除有證據的噪音」)。

> - 門檻(過半、10 次、2 版)是 AI 推導的初值:過半 = 這道檢查製造的重工比它擋下的多;2 版沿用「觸發層級」的連續 2 次;兩版實測後重定,改值只改本節。

這次 8 次擋下全是誤擋(要過關只能把不同缺口硬寫成 familyOf,交付物不變、只改說法),過半;樣本 8 次,不滿該節「樣本至少 10 次」,所以不是防線健康會自動點名的那一型 —— 改它的理由是第 3 節的根因(代理),8 / 8 是佐證。照三選一:「同目標不同項」放寬成只標出(表上 ⚠、照舊寫進合回點帳本,`scripts/lib/defense-health.mjs` 照舊印「同目標不同項 N 個」讀數);同時補一條查交付物的:判部分 / 違反的列指到的項,套上草稿後要是未結項。

## 6. 改了什麼、對照組

- `work-process.md`「合回點」那一句改成:「每個合回點把各包草稿的 `goalAlignment` 彙成包 × 目標表(`--apply` 印出並寫進合回點帳本),同目標不同項只標出(同缺口開兩項由第 6 點同族判定擋);判部分 / 違反的列要指到未結項。」檔頭 v20、版本紀錄一列。
- `merge-point.mjs`:`alignmentConflicts` 照舊算、照舊印 ⚠ 與寫帳本,不再進 problems;新純函式 `alignmentOpenItemProblems`(套上草稿之後的正本;佔號照 `applyDrafts` 回傳的 `idMaps` 取號後再判,同族併進去的那一項也算),`--check-draft` 與 `--apply` 同一套。
- 對照組(同一組端到端案例,`runApply --dry-run`、真正本,改前 = 整合分支 80f78fd3、改後 = 本包):

| 案例 | 期待 | 改前 | 改後 |
|---|---|---|---|
| C1 兩包同一個目標指到不同的未結項(BL-035 / BL-021) | 表上 ⚠、不擋 | exit 1(擋) | exit 0、印 ⚠ |
| C2 部分指到 done 項 BL-001 | 紅並指名 | exit 0(漏) | exit 1、指名 BL-001 是 done |
| C3 違反指到 dropped 項 BL-012 | 紅並指名 | exit 0(漏) | exit 1、指名 BL-012 是 dropped |
| C4 部分指到未結項 BL-035 | 綠 | exit 0 | exit 0 |
| C5 部分指到本包佔號、新項 done(取號 BL-546) | 紅 | exit 0(漏) | exit 1、指名取號後是 done |

同一組案例寫進 `merge-point.mjs --selftest` (g) 段(另加純函式兩面:佔號新項 open → 綠、familyOf 併進未結項 → 綠;交件 `--check-draft` 部分指到 done → 紅)。

「未結」以套上全部草稿之後的正本判(BL 項與佔號同一套):要防的是「合回之後沒有未結項承接那一塊」,只看合回前的正本,別包同一次把那一項結掉就看不到(M37 代理)。

重放(本包的程式、協調者的真實 manifest `tmp/merge167/manifest.json`、`--dry-run`、19 份草稿):

- 「同目標不同項」8 個目標(G2、G4、G5、G7、G12、G15、G16、G17)都只在表上標 ⚠,沒有一條進問題清單(改前:同樣 8 條全擋)。
- 新判定擋 12 列:11 列判部分 / 違反指到 BL-540、BL-542、BL-526、BL-537 —— 這四項在同一次合回由 coord 草稿標成 done(release G2 違反 / G4 / G5 / G7、ciaccel G12、cost G16、govdocs G4、defer G2 / G7 / G12、coord G2);1 列是 install G4 指到自己的 BL-NEW-2(取號 BL-560),草稿裡 dropped。每一列要嘛那一塊已由結掉的項補上(判定改成滿足),要嘛改指還沒結的承接項 —— 由協調者逐列判,本包不改草稿。
- quotes 草稿 G9 那一列的錨點引了本檔改掉的舊句「同一個目標兩包以上指到不同項 → 停(先收成一份)」,改後驗不過(那句已不成立,錨點要照現行原文更新)。
- 其餘 5 條(目標缺口表 G-09 / G-22 / G-32 四處指到套用後已 done 的項、BL-573 的組成要進缺口表)是既有的目標缺口表判定,跟本包無關。合計 18 條 = 12 + 1 + 5,一個檔都沒寫。

## 7. 開場固定載入

改前實量 83,396 bytes(= `check-agents-bootstrap.mjs` A6 上限;整合分支 pkg/b166 80f78fd3):work-process.md 14,018、AGENTS.md 20,119、CLAUDE.md 3,191、meta-patterns.md 46,068。本包改後 work-process.md 14,217(+199):「合回點」那一句 194 → 235(+41;多寫「判部分 / 違反的列要指到未結項」與同族判定的指向,拿掉「一張」「兩包以上」「先收成一份再合回」抵掉一部分),版本紀錄一列 +158(W1 每版一列、必附證據檔,不能省);檔頭 v19 → v20 位元組不變。其餘三檔沒變。

**合回點(0.1.0-beta.167 pkg/b166,align 包 v20 改後)開場固定載入上限 = 83595 bytes**:照 A6 慣例釘回實量、不留空位。
