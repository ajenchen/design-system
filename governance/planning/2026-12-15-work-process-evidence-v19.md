<!-- Authority/status: governance/planning/registry.json -->
# 多包 / 多步工作流程 v19 的證據(2026-12-15)

> 用途:`packages/design-system/ds-canonical/rules/work-process.md` v19 ——「每一包」第 1、2、6 點加草稿三欄(goalAlignment / consumerImpact / basis)、核對逐列判、新項排程與同族;「合回點」加包 × 目標表與「搬段落時一併更新落地處」的共用檔例外。
> 證據類別:同一版 16 包的全盤目標對齊稽核(品質;唯讀,AI 稽核,不是 user 決定)+ 需求追溯的一手做法。待辦:BL-314(quotes 包)。協調者 2026-12-15 的派工:改句照稽核 §5 第 1–4 句;每版目標覆蓋核對保留「從全部目標重拆」,包 × 目標表是另加的輸入。版號是暫定的(同一版還有別包改本檔其他段)。
> 版號:本包原記 v18;協調者合回點排序 relflow v17、placement v18 先合,本包改記 v19(2026-12-16 第二輪核對指示),內容不變。

## 1. 量到的問題(0.1.0-beta.167 全盤目標對齊稽核,協調者交接夾 holistic-review-167.md)

- 範圍:這一版 16 包,一包都沒跳過;判準是同一版 goal-prepass 最終版的 G1–G17。
- 流程根因:派工只給各包規格,草稿 schema 與 `--check-draft` 沒有「目標對齊 / 使用端影響 / 最佳實務依據」三欄,目標核對排在整版最後;稽核把它排第 1,影響 16 包。
- 同族重複登記:同一個根因(暫存目錄上層剛好有 node_modules → 本機假紅)被 4 包登記成 4 個不同的 rootCause 字串,其中兩包用兩套修法改同一支檔;正本「同根因不准兩個未結項」的閘比的是字串,字串不同就騙過去了。
- 目標塊長不出新組成:正本 98 個 goalLink 有 43 個是 none。
- 主要決策只有 AI 推導、沒有機器追:9 包,共 13 個決策。
- 共用檔只交草稿,卻有人直接寫正本:一包搬 AGENTS.md 發版段落,pre-commit 逼它直接改 items.json 的落地處,規則沒寫這個例外。

## 2. 一手做法(需求追溯;2026-12-15 讀)

- NASA SWEHB SWE-052 Bidirectional Traceability(https://swehb.nasa.gov/display/SWEHBVD/SWE-052+-+Bidirectional+Traceability):需求往上追到來源、往下追到實作,追溯「不得有沒有來源的元素」。對應:每一包的 goalAlignment 往下追、goals[] 往上追到 user 原話。
- SEBoK Stakeholder Needs and Requirements(https://sebokwiki.org/wiki/Stakeholder_Needs_and_Requirements)與 System Requirements Definition(https://sebokwiki.org/wiki/System_Requirements_Definition):需求記在利害關係人名下、附理由與驗證方式。對應:basis 的 a / b / c、consumerImpact 的 verify。
- NASA SE Handbook 6.2 Requirements Management(https://www.nasa.gov/reference/6-2-requirements-management/):雙向追溯要持續維護,變更要附理由與處置。對應:每個合回點彙包 × 目標表,判部分 / 違反的列要指到一個項。
- npm package.json `files`(https://docs.npmjs.com/cli/v11/configuring-npm/package-json):發布內容由 files 欄決定,package.json / README / LICENSE 一律打包。對應:consumerImpact 讀 files 欄判「會不會發布」,不另抄清單。

## 3. 改了什麼

- 「每一包」第 1 點:交件草稿另填三欄,形狀住 `scripts/schemas/shared-drafts.schema.json`,`merge-point.mjs --check-draft` 驗(缺列 / 多列 / 錨點驗不過 / 部分或違反沒指到項 / 改到會發布的檔沒寫使用端 / c 沒寫 AI 推導 → 紅)。
- 第 2 點:規格核對同時逐列判三欄。
- 第 6 點:新項要寫排程並先查同族(比的是碰到的檔的交集,不比 rootCause 字串);同族寫 familyOf(合回時併成那一項的證據,不另開),不是寫 notFamily 理由。
- 「合回點」:包 × 目標表(`--apply` 印出並寫進合回點帳本);共用檔例外只限「本包搬動被引用段落時更新指向它的落地處」,合回工具分得出這一種,其餘直接改正本 → 紅。

## 4. 不改的

- 每版目標覆蓋核對仍由 reviewerModel 從全部目標句重拆;包 × 目標表只是輸入之一(協調者 2026-12-15 指定保留)。
- 不新增流程工具、不新增審查輪數(第 7 點):全部擴在既有的 `merge-point.mjs`。

## 5. 開場固定載入

改前實量 79803 bytes(上限 79803,整合分支 pkg/b166 9cc61f02):work-process.md 10425。本包改後 work-process.md 11436(+1011:第 1 點三欄、第 2 點逐列判、第 6 點排程與同族、合回點的搬段落例外與包 × 目標表、版本紀錄一列)。三欄各怎麼填、排程與同族判法、例外的細節只指向 `scripts/schemas/shared-drafts.schema.json` 與 `merge-point.mjs` 檔頭,不在本檔重述(規格核對第一版寫在本檔是 +1917,改指向後省 906)。

**quotes 包合進 pkg/b166 9cc61f02 後開場固定載入上限 = 80814 bytes**:照 A6 慣例釘回實量、不留空位。之後再合進改到開場檔的包要再量。

**合回點(0.1.0-beta.167 pkg/b166,quotes v19 合進已含 relflow v17、placement v18 的整合分支 bf9a3878 後)開場固定載入上限 = 83396 bytes**:整合分支 82,385 加上本包的 work-process.md +1,011(與上一段同一份增量;合回時共用檔那一句兩邊的話並存、版本紀錄 v19 列排在 v18 之後):work-process.md 13,007 → 14,018;AGENTS.md 20,119、CLAUDE.md 3,191、meta-patterns.md 46,068 沒變。照 A6 慣例釘回實量、不留空位。
