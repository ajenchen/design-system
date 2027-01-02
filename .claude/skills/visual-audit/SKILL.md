---
name: visual-audit
description: Pixel-level audit of a rendered screen — uneven padding, overlay position, gaps eaten by hover backgrounds, icon/text misalignment, covered content, zoom jumps, dark-mode contrast. Needs an image: the user's screenshot, or one it captures first. Invoke via /visual-audit when user says「視覺對齊不對」「排版有問題」「gap 好像錯了」「看起來歪了」or uploads a screenshot asking「這樣對嗎」,auto-invoked by `/component-quality-gate` Ship phase (D5) and `/design-system-audit` Phase 3.5. Not for keyboard/focus (/ux-audit) or code (/product-ui-audit).
---

<!-- _generated: scripts/tools/gen-codex-adapter.mjs; source: packages/design-system/ds-canonical/skills/visual-audit/SKILL.md; provider: claude; do not edit this adapter view. -->

<!-- provider-binding: profile=repository-legacy-surfaces-v1; provider=claude; strategy=generated-binding-header; assumptionCount=2; assumptionFingerprint=sha256:c5b5780cf03810b7c2802a0afb5060f924c54a02fa1601c246b885ed35f226ce; evidence=packages/governance/canonical/providers.json#claude -->

## Provider binding contract

This canonical workflow contains a committed inventory of legacy assumptions. Resolve them exactly as follows; an unavailable resolution or inventory drift is `ADAPTER-BLOCKED`:

- `provider-surface-path`: Resolve legacy repository paths through generated views while treating ds-canonical as the semantic owner.
<!-- @implements AGENTS.md#稽核 canonical 「| 2 Daily dev | bug / refactor / 文字改 | git diff + direct consumer | `visual-audit --scope=changed`(default) |」 -->
<!-- @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M13 「當 user 就同一視覺 / 行為主題第 2 次問 / 糾正,AI 必 invoke 截圖 verify」 -->

# Visual Audit — 看畫面的視覺稽核

程式、規格、token 都對,組合起來的畫面仍可能錯:四邊內距不等、浮層離觸發點太遠、間距被滑過底色吃掉、箭頭壓到內容、深色主題看不清。這支技能只量畫面:不讀程式猜原因,不改程式、規格或 story,把量到的事實交回呼叫的人。缺的場景與斷言也只列出來,由接手修的人補。像素差比對由 `visual-regression` CI 做(DS repo 專用;使用端用自己的截圖基準),本技能不取代它。只查網頁;別的平台的畫面交給那個平台元件庫附的技能,怎麼認照 `/ui-flow`「先認要做哪個平台」。

## 要不要跑

新畫面、或版面有改 → 看誰會看到,用前兩列。已經上線的畫面只改字或小修 → 用第三列。跟畫面大小、欄位多少無關。

| 情況 | 跑什麼 |
|---|---|
| 要給 stakeholder 或使用者看的畫面(原型、新元件、產品 demo、要上線的頁面) | 兩層都跑 |
| 只給工程師或管理員看的內部畫面 | 第一層照跑;第二層可以只看改到的部分,縮小的理由寫進報告 |
| 日常修 bug、重構、改字 | 第一層只跑改到的部分(`--scope=changed`);使用者指出視覺問題、或同一個主題第二次提問時,加第二層 |

同一個問題另一支稽核也看得到時由誰報:`packages/design-system/ds-canonical/skills/product-ui-audit/SKILL.md`「同一個問題誰報」。

**兩層**:第一層是機器量(對比、幾何斷言、截圖),第二層是本技能看圖。先跑第一層,第二層讀它的 `report.json` 與截圖,不重量它量過的。指令、輸出位置、使用端沒有這支指令時怎麼做、哪些互動狀態拍得到:[references/audit-architecture.md](references/audit-architecture.md)。

## Baseline 更新鐵律(2026-07-07 軌道 5 codify)

**覆蓋任何 `infra/governance/baseline/visual/curated/*.png`(DS repo 專用的基準圖資料夾;使用端覆蓋自己的截圖基準時照同一句做)前,模型必 Read 新舊兩張圖並寫出「觀察到的具體差異」**。差異百分比只是訊號,不能只看數字就覆蓋。各家 AI 工具自己的資料夾裡如果也有基準圖,那是產生器從這裡複製過去的副本:不要改,也不要拿來蓋回這裡。
理由:有一次把範例的日期固定住再重拍,差異百分比跟固定前一模一樣,看圖才發現「今天」的圈還畫在真實日期上。另一次差 40.3%,看圖才知道是縮放倍率從 94% 變成 100%,不是畫面壞掉。

## Evidence preflight(硬規則)

1. **定目標**:從使用者指的畫面、這次改到的檔、第一層的 `report.json` 與 story 清單找。查得到就不問使用者。
2. **沒有截圖就自己拍**:用既有的 Storybook 或產品截圖流程。視窗大小、密度、主題、元件尺寸取自同一次拍攝的紀錄,不用猜的。
3. **真的拿不到圖,而且擋在只有本人能做的事**(例:要本人登入;沒有瀏覽器這種工程問題自己解決;完整清單在 `AGENTS.md` 的 `canonical-decision-authority` 區塊「Human-only boundaries」):先做完其他準備,只請使用者做那一件事。拿到之前,量不到的項目記「無法判定」並寫缺哪張圖,結論寫「證據不足」,不寫通過。不需要畫面的稽核照跑。
4. **規格沒寫這個值**:這一項記「規格缺口」,附上至少一家世界級系統怎麼做(寫出來源;只當參考,不取代規格),由接手修的人補進該寫它的那份規格,算 P2E(使用端缺的是 DS 的規格 → 回報 DS repo);補哪個值會造成產品／UI／UX 真取捨時才算 P2H。P2E 是自己修,P2H 是交使用者決定,判法見 `packages/design-system/ds-canonical/skills/product-ui-audit/references/report-template.md`「Severity 分類」。

「看起來有點歪」不是稽核結論,每一條都要有量到的數字或指得出來的位置。

## Workflow

### Phase 0 — Setup + evidence gate

1. 讀 `packages/design-system/ds-canonical/rules/ui-development.md`「建立 UI 前必讀」,再讀這個元件的 `{name}.spec.md`,記下它宣告的內距、間距、高度當對照值。
2. 照「Evidence preflight(硬規則)」定目標、拿到圖。
3. 13 項逐項記結果,不跳項。

### Phase 1 — 逐項量(13 項)

照 [references/visual-checklist.md](references/visual-checklist.md) 逐項量;怎麼量與合格線只住那裡。每項記一個結果:

- `PASS`:量到的值等於合格線(在容差內)。
- `FAIL`:寫量到的值、應該的值、差多少、對應哪一條規則。
- `規格缺口`:規格沒寫合格線。寫量到的值,與該由哪一份規格補。
- `無法判定`:寫還缺什麼圖。
- `沒有這一項`:這個畫面上沒有要量的東西(例:設定頁沒有縮放)。

量的時候:

- 只寫看得到的事實(「欄位高度差 4px」),不推測程式(「變體的尺寸寫錯」)。
- 圖上沒有的狀態不推測。亮、暗兩套都要看。
- 同一個元件放在不同容器,內距可能本來就不同,先看規格有沒有依容器分。

### 改到的畫面:照問法親手操作(看圖之外)

每一包合回前(`rules/work-process.md`「每一包」第 2 點),沒參與實作的人把**改到的每個畫面**親手操作一遍:每個畫面十題逐題記「沒事 / 不合理(附圖、附規格 檔:行)/ 量不到 / 不適用」,不留空。核對報告每個畫面寫一行「畫面問答:<畫面,寫出元件資料夾名>」,下面每題一行「<題號>. <答案> <說明>」;改到看得見的元件卻沒記或沒記全,合回時 `merge-point.mjs --apply` 紅(DS repo 專用)。改到的元件規格裡,我們自己推的、會讓使用者不能做某件事的規則逐條重看:指得出使用者原話或同類產品理由的留下,指不出的列給協調者改。括號裡是歸出這一題的待辦(「使用者追問才查出」);新冒出一類漏掉的,補成一題或併進既有的題(最多 10 題)。

1. 看起來能點的都點過了嗎:點了有反應、收得回、選完該收的有收;快速收起再打開也一樣(BL-1499、BL-1522)。
2. 停用、唯讀、鎖住時:內容還看得到、該打開的打得開,不該能按的按不掉(BL-961)。
3. 變窄(含 390 寬)時:字有沒有被切、按鈕有沒有整顆跑出畫面、截掉的看得到全文嗎(BL-629)。
4. 最長、最多、空的、打不開的內容:版面撐得住、說得清楚是什麼、下一步是什麼(BL-984、BL-986)。
5. 在浮層裡、疊兩層、關掉之後:蓋得對、捲得動、焦點回到原處(BL-895、BL-1016)。
6. 打字、切換、載入完、展開時:版面跳不跳、有沒有蓋住或透出別的東西(BL-902、BL-1020)。
7. 旁邊的同類:間距、大小、圖示、底色、分隔線、寫法一致嗎(BL-1342、BL-961、BL-1543)。
8. 只用鍵盤與讀屏:走得到、看得到焦點;念得出畫面上有的資訊,寫法前後一致(BL-1492)。
9. 深色、強制色、寬鬆密度:還分得出狀態嗎(BL-1528、BL-510)。
10. 使用者看得出這是什麼嗎:沒有只對做的人有意義的編號、預設色、為做而做的客製(BL-1344、BL-1521)。

### Phase 2 — 輸出 report(固定格式)

寫到 `<absolute-git-dir>/governance-runtime/evidence/visual/manual-audit/{YYYYMMDD}-{component}-visual-audit.md`(元件名用 kebab-case;同一天再跑加 `-v2`、`-v3`)。

寫之前先用指令取得位置。不要自己拼 `.git` 的路徑,也不要寫進 AI 工具自己的設定資料夾:

- DS repo 專用:跑 `node scripts/lib/governance-runtime-evidence.mjs --repo-root "$PWD" --path "visual/manual-audit/{filename}" --prepare-file`,寫到它印出的位置。
- 使用端沒有這支:用 `git rev-parse --absolute-git-dir` 取得 git 資料夾,在它底下建 `governance-runtime/evidence/visual/manual-audit/` 再寫。

```markdown
# Visual Audit — {Component} — {YYYY-MM-DD}

目標:{story 路徑 / 網址 / 說明}
截圖:{檔名;使用者給的或自己拍的}
畫面條件:{容器寬 / 視窗 / 密度 / 主題}
規格:{用到的 *.spec.md}

13 項:PASS N · FAIL M · 規格缺口 G · 無法判定 K · 沒有這一項 X(加起來 13)
13 項以外:FAIL E 條 · 額外觀察 P 條

## 1. 4 邊邊距對稱 — FAIL
- 量到:上 12、右 12、下 8、左 12
- 應該:四邊相等(規格沒寫不對稱)
- 差:下邊少 4px
- 規則:{規格段名或 token}

(每項都列;PASS 與沒有這一項的,寫一行就好)

## 13 項以外
- FAIL:{規格寫了值、量到超出容差的:量到、應該、差、規則}
- 額外觀察:{規格沒寫、只是看起來怪的:截圖座標 + 描述}

## 下一步
- 先修第 1、3、4 項,再修其他項
- 無法判定的要補:{哪張圖};規格缺口要補:{哪份規格、哪個值}
- 第一層缺的:{哪個元件、哪個狀態的場景,或哪個數字的斷言}
```

### Phase 3 — Read-only handoff(skill boundary，不是 user approval checkpoint)

把報告位置、每種結果的數字與 FAIL 摘要交回呼叫的人,由接手的人做:

1. FAIL 有現成規則可循,或只是工程／治理原因還沒查清 → P2E,自己修完再驗。查不清就回報卡在哪裡,不把它標成通過。
2. 要改產品／UI／UX SSOT、而且收斂後仍有真取捨 → P2H:題目備妥就先送(稽核還沒跑完也一樣;由整庫稽核叫的除外,全掃完一次給),其餘照做不等(`propose-options`「給 user 的決策頁」);決定之前,那一項不改(哪些算,照 `AGENTS.md` 的 `canonical-decision-authority` 區塊)。
3. 「第一層缺的」場景與斷言 → P2E,接手的人補。額外觀察留在報告裡;要加成新的查核項時,照第 2 點判。
