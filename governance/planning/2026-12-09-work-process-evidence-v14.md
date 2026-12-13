<!-- Authority/status: governance/planning/registry.json -->
# 多包 / 多步工作流程 v14 的證據(2026-12-09)

> 用途:`packages/design-system/ds-canonical/rules/work-process.md` v14「合回點」一句的出處 —— 「CI 每個 PR 都跑全套」改成「草稿 PR 依改動選 job,合併前 exact head 要有一次全套綠(release:auto 把關)」。只當出處,不是規則;流程只寫在 work-process.md。
> 證據類別:實測(GitHub API 唯讀 GET:check-runs / jobs / compare,不下載日誌)+ 同一份對照在近 24 次推送上回放。待辦:BL-340。

## 1. 改之前:不論改什麼都跑全套

- BL-340 evidence[1]:check-runs:f3525712 90 個(產品類 76 / 約 871 機器分鐘;治理類約 14 / 約 42 機器分鐘);1fc18be7(只改待辦)90 個、48a360de(只改待辦)89 個。
- 2026-12-08 全套綠的 run 48017343495(de152c41):87 個 job,逐 job 機器分鐘(completed_at − started_at)合計 878 分,其中 34 個瀏覽器 job(71 個實例)811 分。

## 2. 改了什麼、全套的保證怎麼留住

- 選 job 的對照只有一份:`scripts/gates/static/ci-steps-for-changes.mjs`(本機清單已在用),CI 的 ci-scope job 跑它的 `--scope --ci`。分類不到的路徑、lock / .node-version、package.json 的 scripts 以外、ci.yml 的 jobs 以外與 ci-scope / verify、選 job 的程式本身 → 全套。
- 只有草稿 PR 依改動選;push 到 main、手動、正式 PR、草稿轉正式(ready_for_review)一律全套。治理類 job 每次都跑。
- 必過的 Verify 逐個判(`--fan-in`):略過的必須正好是 ci-scope 點名的、結果是 skipped,印「依改動略過:理由」;沒被點名卻 skipped = 紅。
- 合併前 exact head 一定要有一次全套綠:release:auto 的 pr-checks 完成條件 `exact-head-full-ci-green`(`infra/governance/release-workflow.json`),判法 `scripts/lib/ci-full-suite.mjs`(run 與每個 job 的 head_sha 都是這個 head、ci.yml 展開的每個 job 名都在而且都跑了,一個 skipped 都不准;餵進必過檢查的那一組 —— verify、full-suite 與它們 needs 的閉包 —— 全 success。提示性的 verify-authority-candidate 要跑過、結論不擋,規格核對 R1);沒有就把 PR 轉正式觸發全套並等,紅或讀不到就不合併。
- 同一個保證也放進 GitHub 的必過檢查(選項 B,user 2026-12-09 授權):ci.yml 的 full-suite job 名字依 ci-scope 的 mode 分流,只有全套那一輪叫必過的「Full suite(合併前 exact head 全套)」而且綠;ruleset 由協調者在 0.1.0-beta.162 合併、main 讀回之後加上(以寫之前讀回的 ruleset 為底只加這一筆,寫後讀回;reconcile `--apply` 被既有條件擋)。
- v4 證據的「為什麼品質不降」(CI 每個 PR 都跑全套)改成:中間的推送沒碰到某個瀏覽器 job 讀的範圍時那個 job 不跑,它的紅最晚在合併前那一次全套看到;進 main 的每個 commit 仍跑過全套。

## 3. 回放:近 24 次推送(0.1.0-beta.161 PR、0.1.0-beta.162 PR #190)

做法:每個瀏覽器 job 跟它自己上一次 success 的推送比(沒有就跟 main 比),改到的檔用 GET compare 讀;ci.yml 有改就當 jobs 以外改了、package.json 有改就當 scripts 以外改了(都往全套那邊估);選法用現在的 `selectForGroups`。省下的分鐘照 run 48017343495 的逐 job 機器分鐘算,另列那幾輪實際花在被略過的 job 上的分鐘。

| # | run | commit | 實際結論 | 這次推送改了什麼(跟同 PR 前一次推送比) | 選法 | 要跑的瀏覽器 job(key / 實例) | 依改動略過(key / 實例) | 省下機器分鐘:照全套算 / 照那一輪實花 | 備註 |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 47789207255 | d3173d3e | failure | 300 檔:DS 規則/技能 156、說明文字 71、其他 19、治理帳/計畫 17、治理程式(infra) 16、workflow 15、待辦 3、lock/package.json 2、產品原始碼/範例 1 | 全套 | 34 / 71 | 0 / 0 | 0 / 0 | 跟main比:共用設定改了(package-lock.json) |
| 2 | 47801658351 | f3525712 | failure | 10 檔:治理帳/計畫 3、治理程式(infra) 3、DS 規則/技能 2、閘腳本/共用 lib 2 | 依改動 | 8 / 17 | 26 / 54 | 641 / 650 |  |
| 3 | 47815720868 | 1fc18be7 | cancelled | 6 檔:治理帳/計畫 4、待辦 2 | 依改動 | 0 / 0 | 34 / 71 | 811 / 566 |  |
| 4 | 47817913329 | 73373b97 | cancelled | 2 檔:待辦 2 | 依改動 | 0 / 0 | 34 / 71 | 811 / 131 |  |
| 5 | 47819115335 | d43641c5 | cancelled | 2 檔:待辦 2 | 依改動 | 0 / 0 | 34 / 71 | 811 / 394 |  |
| 6 | 47820115373 | 48a360de | cancelled | 1 檔:待辦 1 | 依改動 | 0 / 0 | 34 / 71 | 811 / 387 |  |
| 7 | 47821931857 | ae31c1a2 | cancelled | 2 檔:待辦 2 | 依改動 | 0 / 0 | 34 / 71 | 811 / 12 |  |
| 8 | 47822831494 | feae0836 | failure | 2 檔:待辦 2 | 依改動 | 0 / 0 | 34 / 71 | 811 / 846 |  |
| 9 | 47829967345 | 9ecb3caa | cancelled | 1 檔:待辦 1 | 依改動 | 0 / 0 | 34 / 71 | 811 / 729 | 略過的 verify-browser-datatable-perception、verify-browser-range-latest 這一輪實際紅(這段只改待辦、同 job 上一輪綠 → 偶發;合併前 exact head 全套會再跑) |
| 10 | 47834495417 | c7c5bf05 | failure | 2 檔:待辦 2 | 依改動 | 2 / 2 | 32 / 69 | 782 / 817 |  |
| 11 | 47969647319 | 9c0b3fa2 | failure | 35 檔:治理帳/計畫 9、其他 8、產品原始碼/範例 7、DS 規則/技能 4、閘腳本/共用 lib 4、待辦 2、lock/package.json 1 | 全套 | 34 / 71 | 0 / 0 | 0 / 0 | 跟main比:共用設定改了(package-lock.json) |
| 12 | 47986541857 | 18e6a260 | failure | 136 檔:DS 規則/技能 41、閘腳本/共用 lib 41、說明文字 19、產品原始碼/範例 12、治理帳/計畫 9、治理程式(infra) 6、待辦 4、其他 3、workflow 1 | 全套 | 34 / 71 | 0 / 0 | 0 / 0 | 跟main比:共用設定改了(package-lock.json) |
| 13 | 47994470964 | 3d8b02a1 | failure | 15 檔:治理帳/計畫 3、治理程式(infra) 3、DS 規則/技能 3、待辦 2、產品原始碼/範例 2、其他 1、閘腳本/共用 lib 1 | 全套 | 34 / 71 | 0 / 0 | 0 / 0 |  |
| 14 | 48010296584 | 4ff89840 | failure | 126 檔:閘腳本/共用 lib 43、DS 規則/技能 38、產品原始碼/範例 19、治理帳/計畫 6、說明文字 5、治理程式(infra) 5、待辦 4、其他 3、workflow 3 | 全套 | 34 / 71 | 0 / 0 | 0 / 0 | 跟S 3d8b02a1比:ci.yml 的 jobs 以外改了 |
| 15 | 48016383797 | 2436c080 | cancelled | 7 檔:治理帳/計畫 3、待辦 2、閘腳本/共用 lib 2 | 依改動 | 8 / 20 | 26 / 51 | 593 / 298 |  |
| 16 | 48017343495 | de152c41 | success | 3 檔:治理帳/計畫 3 | 依改動 | 8 / 20 | 26 / 51 | 593 / 593 |  |
| 17 | 48080114709 | 50072bef | failure | 140 檔:產品原始碼/範例 71、閘腳本/共用 lib 28、DS 規則/技能 16、說明文字 9、治理帳/計畫 4、治理程式(infra) 4、其他 3、workflow 2、待辦 2、lock/package.json 1 | 全套 | 34 / 71 | 0 / 0 | 0 / 0 | 跟S de152c41比:package.json 的 scripts 以外欄位改了 |
| 18 | 48123080810 | eefd50dc | failure | 27 檔:閘腳本/共用 lib 11、產品原始碼/範例 6、治理程式(infra) 5、治理帳/計畫 3、待辦 1、其他 1 | 全套 | 34 / 71 | 0 / 0 | 0 / 0 | 跟S de152c41比:package.json 的 scripts 以外欄位改了 |
| 19 | 48134607415 | 89b84eac | failure | 18 檔:產品原始碼/範例 6、閘腳本/共用 lib 5、治理帳/計畫 3、待辦 2、治理程式(infra) 1、其他 1 | 全套 | 34 / 71 | 0 / 0 | 0 / 0 | 跟main比:共用設定改了(package-lock.json) |
| 20 | 48154705957 | 49da24eb | failure | 31 檔:產品原始碼/範例 9、閘腳本/共用 lib 5、治理程式(infra) 4、治理帳/計畫 3、其他 2、workflow 2、待辦 2、DS 規則/技能 2、說明文字 1、lock/package.json 1 | 全套 | 34 / 71 | 0 / 0 | 0 / 0 | 跟S 89b84eac比:共用設定改了(package-lock.json) |
| 21 | 48178212748 | 47be2386 | cancelled | 31 檔:產品原始碼/範例 18、DS 規則/技能 5、治理帳/計畫 3、待辦 2、其他 2、閘腳本/共用 lib 1 | 全套 | 34 / 71 | 0 / 0 | 0 / 0 | 跟S 89b84eac比:共用設定改了(package-lock.json) |
| 22 | 48179778002 | a777ce0e | failure | 15 檔:DS 規則/技能 4、產品原始碼/範例 4、治理帳/計畫 3、待辦 2、其他 2 | 全套 | 34 / 71 | 0 / 0 | 0 / 0 | 跟S 89b84eac比:共用設定改了(package-lock.json) |
| 23 | 48204062598 | 47d568b4 | failure | 34 檔:DS 規則/技能 15、說明文字 8、產品原始碼/範例 5、治理帳/計畫 3、待辦 1、閘腳本/共用 lib 1、其他 1 | 全套 | 34 / 71 | 0 / 0 | 0 / 0 | 跟main比:共用設定改了(package-lock.json) |
| 24 | 48215335970 | 97482f79 | queued | 9 檔:治理帳/計畫 3、治理程式(infra) 2、閘腳本/共用 lib 2、workflow 1、待辦 1 | 全套 | 34 / 71 | 0 / 0 | 0 / 0 | 跟S 47d568b4比:ci.yml 的 jobs 以外改了 |

合計 24 次推送(pkg/b161 10 次、pkg/b162 14 次):那 24 輪實際花 16637 機器分鐘(被取消的只算到取消為止)。依改動略過的瀏覽器 job:照全套 run 48017343495 的逐 job 機器分鐘算省 8286 分(每次推送平均 345 分;全套瀏覽器 job 811 分 / 全部 878 分);只算那幾輪實際花在被略過的 job 上的 5423 分。

讀法:省下來的集中在「只改待辦 / 計畫」的推送(第 3–10 列,每次 782–811 分);改到 lock、ci.yml 的 jobs 以外、產品原始碼的推送照樣全套。合併前 exact head 那一次全套每次合併多一輪(約 878 分),兩個 PR 各多一輪時兩種算法並列:照全套算 8,286 − 2 × 878 = 6,530 分;照那幾輪實花算 5,423 − 2 × 878 = 3,667 分(那 11 輪裡 7 輪被取消,被略過的 job 實際只花 5,423 分)。每個 PR 多出的全套輪數以實際觸發次數為準 —— 全套紅了修好再推,每個新 head 都要再觸發一次;ci-scope 每輪多一個 job(安裝約 25 秒 + 完整歷史簽出)也沒算進去。第 9 列 9ecb3caa:這段只改待辦,略過的兩個 job 在那一輪實際紅了(同一個 job 上一輪綠)—— 偶發,依改動略過時看不到,合併前 exact head 那一次全套會再跑到。這是「在被略過的 job 有跑完的那幾輪裡」唯一一次;第 3–7、15 列的 run 有 47–83 個 job 被取消(第 3 列 47 個、第 4–7 列各 81–83 個、第 15 列 76 個),那幾輪被略過的 job 大多沒跑完,看不到會不會紅。

回放程式沒入庫(一次性量測,24 列無法逐列重現)。資料來源(都是 GitHub API 唯讀 GET):0.1.0-beta.161 PR 與 PR #190 每次推送的 ci.yml run(上表 run 欄);逐 job 結論與機器分鐘(completed_at − started_at)= GET `actions/runs/<id>/jobs`;改到的檔 = GET compare;逐 job 機器分鐘的基準 = run 48017343495 的同一個 jobs GET。被取消的 job 數(上一段)= GET `actions/runs/<id>/jobs?filter=latest`(規格核對 2026-12-09 讀回)。

## 4. 開場固定載入的代價

work-process.md 每個 session 開場都載入(`scripts/gates/static/check-agents-bootstrap.mjs` A6)。v14 改一句「合回點」(把全套的保證從「每個 PR」改成「合併前 exact head」並指向 release:auto)與版本紀錄一列,合計 +185 bytes;改前開場正好等於上限 82,182。這一句不改,開場讀到的就是錯的保證(以為每個 PR 推送都跑全套)。
**開場固定載入上限 = 82367 bytes**:改後實量,照 A6 慣例釘回實量、不留空位。
