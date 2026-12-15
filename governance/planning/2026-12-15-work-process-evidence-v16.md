<!-- Authority/status: governance/planning/registry.json -->
# 多包 / 多步工作流程 v16 的證據(2026-12-15)

> 用途:`packages/design-system/ds-canonical/rules/work-process.md` v16 兩處改動的出處 ——「每一包」第 6 點(非必修發現以合回草稿交件、報告標「記追蹤」的每條寫草稿裡的編號,`scripts/gates/static/merge-point.mjs --check-draft --report` 逐行對)與「適用」一句(版本計畫只住待辦正本,交接檔只引編號)。只當出處,不是規則;流程只寫在 work-process.md。
> 證據類別:實測漏記數(品質)+ 新檢查在合成報告上的兩面對照。待辦:BL-537(user 2026-12-15 原話「確保待辦和版本內容整理乾淨」)。

## 1. 實測:非必修發現只寫在散文

0.1.0-beta.165 的審查與核對報告裡寫了要記追蹤的發現,**7 件**沒有進待辦正本(協調者 2026-12-15 自查,`governance/backlog/items.json` BL-537 evidence[0]):public-surface 本機假紅、M10 rg -uu、主資料夾設定被鎖、BL-526 的 BL-499 補量、165 非必修追蹤項的 upcompat 兩條、BL-508 排 166。這 7 件在 165 收尾才由協調者手動補登(BL-533 / BL-534 / BL-535 等)。

v15 第 6 點只寫「寫進追蹤」,沒有說寫進哪裡;報告是散文,合回點只套草稿,散文裡的發現沒有任何一步會被機器讀到。

## 2. 實測:版本計畫只寫在交接檔

- 版本計畫(0.1.0-beta.166 檢查的檢查、167 表格版)只寫在協調者交接檔,165 收尾前才寫進各項 `orderReason` / `evidence`(BL-537 evidence[0]);BL-537 標題記的是對 user 說錯版本內容 3 次。
- 165 清理後協調者又掃到 **11 條**未結項把已出貨版本(≤ 164)當目標:`orderReason` 8 條、`suggestion` 2 條,另補 BL-507 的排程與原話(BL-537 evidence[2];verclean 包改成現行排程或「未排版本」)。

## 3. 改了什麼

- work-process.md「每一包」第 6 點:非必修發現以合回草稿交件;報告標「記追蹤」的每條寫草稿裡的編號。
- work-process.md「適用」:版本計畫只住待辦項 `orderReason` 的「排 <版號>」,交接檔只引編號。初稿寫「`orderReason` / `evidence` 都可以」,0.1.0-beta.167 全盤稽核(協調者交接資料夾裡的稽核報告,P1)指出這讓版本計畫有兩個欄、跟只讀 `orderReason` 的那支讀法不一致,改成只認 `orderReason`。
- `scripts/gates/static/merge-point.mjs --check-draft <草稿> --report=<報告>`(`reportTrackingProblems`):報告裡每一行標了「記追蹤」的,要寫一個這份草稿 `backlog[].id` 或 `newItems[].id` 裡有的編號(佔號 BL-NEW-<n> 也算);沒寫或寫的不在草稿 → 紅並指名行號。

## 4. 新檢查的兩面對照(`node scripts/gates/static/merge-point.mjs --selftest`)

合成報告 6 行、其中 4 行標了「記追蹤」:對到草稿既有項、對到草稿佔號的兩行綠;只寫「記追蹤」沒寫編號(第 4 行)、寫了草稿裡沒有的編號(第 5 行)兩行紅並指名行號;同一份報告把「記追蹤」換成「已修」→ 0 條;`runCheckDraft` 帶 `--report` 時把第 4 行的問題印出來(接線)。165 的報告原文不在 repo,沒有拿它回放。

## 5. 開場固定載入

work-process.md 每個 session 都載入。v16 兩句加版本紀錄一列,開場固定載入 81,461 → 81,820 bytes(+359;`node scripts/gates/static/check-agents-bootstrap.mjs --check` 的 A6 實量)。縮短過一次:第 6 點不寫草稿欄位怎麼填(住 merge-point.mjs 檔頭),版本紀錄那列只寫兩件事。同一版全盤稽核後再改兩處(上一節「適用」只認 `orderReason`;兩句都標「DS repo 專用」並寫使用端做法,因為本檔隨套件出貨、使用端沒有待辦的 `orderReason` 與 merge-point)→ 81,937 bytes(+117,同一支 A6 實量;已縮短過一次)。

**開場固定載入上限 = 81937 bytes**:v16 兩句、版本紀錄一列與全盤稽核後的兩處改句加上後實量,照 A6 慣例釘回實量、不留空位。

**合回點(0.1.0-beta.167 pkg/b166,govdocs 與 tokens 都合進後)開場固定載入上限 = 79419 bytes**:tokens 的 BL-496 把 AGENTS.md「# Git / release canonical」逐字搬到 standard-release/SKILL.md(81,467 → 78,940),本包 v16 的增量(+470)疊上去後 A6 實量;照 A6 慣例釘回實量、不留空位。之後再合進改到開場檔的包(relflow、placement、quotes)要再量。

## 6. 不改的

- 第 3 點「必修只限四種」、第 4 點與第 7 點(不另加審查輪數)不動;「記追蹤」只改「寫到哪裡」,不改「什麼該記」。
- 合回點(`--apply`)不另驗報告:核對者的報告對協調者的草稿跑同一條 `--check-draft --report`。
