---
name: scan-similar-bugs
description: 一批 bug 修完後跑一次:從每個修正 commit 抽出根因寫法,全庫找同樣寫法、一起修並驗證。release:status「防線健康」列出它(這條分支 ≥ 2 個修正 commit 還沒掃),或 user 說「掃同類 bug」「看其他元件有沒有」時用。修「先量好記著、之後變了沒重量」這類跟時機有關的錯之前也用,只做 Phase 0.5。只有一個修正時照 self-verify 最前面那一段做,不用跑整支。不適用:純重構、只改文件;修的過程照 bug-fix-rhythm。
---

<!-- _generated: canonical provider skill projection; source: skills/scan-similar-bugs/SKILL.md; provider: claude; do not edit this adapter view. -->

> **Product-role projection(build 自動)**:本 skill 的執行步驟已只保留本 product repo 實際存在的指令。DS-author-only executor 會被改寫為 browser/manual/product-CI 等價驗證,不得在 product 中嘗試不存在的腳本。
<!-- @implements node_modules/@qijenchen/design-system/ds-canonical/rules/meta-patterns.md#M10 「batch-end(session ≥2 fix commits)跑一次 `/scan-similar-bugs` grep DS-wide」 -->
<!-- @implements node_modules/@qijenchen/design-system/ds-canonical/rules/meta-patterns.md#M10 「修任一條有同族的缺陷時,**必當場列出同族全部呼叫點逐一判定**,不得只改觸發的那一個」 -->

# /scan-similar-bugs — Fix-time DS-wide Exhaustive Scan

**目的**:一批 bug 修完後,照根因的寫法把全庫同樣的地方找出來一起修,不靠記得。這是 `node_modules/@qijenchen/design-system/ds-canonical/rules/meta-patterns.md` M10 的執行步驟(M10 列裡的發版狀態與目標缺口檔是 DS repo 專用;使用端以本 skill 當 M10 的執行面)。

## When to invoke

**要跑(整批修完跑一次,不是每修一個跑一次)**:
- 這條分支有 ≥ 2 個修正 commit(標題含「修」或 fix)、還沒掃過。DS repo 專用:由 `run the product-specific release:status check only when package.json defines it`「防線健康」列成到期,判定在 `scripts/lib/defense-health.mjs` 的 `isFixCommit` / `recordsSimilarBugsScan`;使用端沒有這個提醒,自己數。純視覺的修正也算:同一類要一次找完(user 2026-12-17 看到選單捲動區的邊距被切掉時問:「整個ds到底有多少這樣的情況？root cause是什麼？」)。
- user 說「掃同類 bug / 看其他元件有沒有 / 全 DS scan」
- 動手修「先量好記著、之後變了沒重量」這類跟時機有關的錯之前:只有一個修正也要先做 Phase 0.5

跑完在 commit 訊息加獨立一行 `Similar-Bugs-Scan: <範圍與結果>`,只提到技能名不算掃過。提醒只看標題,分不出下面「不跑」那幾種;照樣列出來時,這一行寫「不適用」和原因【AI 推導 2026-12-24】。

**不跑**:
- 純重構、只改文件、錯字、import 整理

**不是本 skill 的事**:全面稽核用 `/design-system-audit`(DS repo 專用;使用端用 `/product-ui-audit`);一張畫面的像素對齊用 `/visual-audit`。

---

## Workflow

### Phase 0 — 抓 root-cause anti-pattern

```bash
# 這條分支還沒掃過的每一個修正 commit,不是只看最後一個(標題含「修」或 fix)
git fetch -q origin main
git log origin/main..HEAD --format='%h %s' | grep -iE '修|\bfix(e[sd])?\b'
git show <每一個 hash>
```

使用端的主分支不叫 main 就換成它的名字。逐個從 commit message + diff 抽出 grep-able pattern。常見類型:

| Bug 類型 | Anti-pattern grep target |
|---|---|
| Padding / sizing 公式錯 | `calc((var(--field-height-X) - <num>px) / 2)` etc |
| Token leak / shadcn alias | `bg-popover / text-muted-foreground / bg-accent` |
| 硬寫 magic number | `text-[14px] / shadow-[0_2px_8px_...]` |
| API mis-use(prop combo)| `iconOnly + endIcon` / `loading + disabled` |
| a11y missing | `<button>` 無 `aria-label` 又無 children |
| Symbol mis-import | `from 'shadcn/ui/X'` |
| CSS w/h asymmetric | SVG 量測 width !== height |

**Output**: `ANTI_PATTERN`(grep regex / Playwright assertion)。

### Phase 0.5 — 跟時機有關的錯:先列「什麼時候會發生」,列完才修

尺寸、數量量好就記著,之後變了沒有重量:這種錯找寫法相同的地方不夠,同一處還有別的時機會錯。列一張表:

- **直的 = 哪裡記著**(檔:行);**橫的 = 什麼時候會變**:內容變長變短、展開收起、錯誤訊息出現消失、資料晚到或增刪、捲走再捲回、藏起來再打開、外框變寬變窄或變高變矮、旁邊的東西變大變小、換定位或換父層、換密度或深淺色、停用或唯讀切換,再加這個元件自己的。
- **每一格寫一種**:已有檢查(檔:行)/ 實測過(結果)/ 不成立(這種情境為什麼不會發生,或規格 檔:行 寫明不建議)。產品或範例搜到 0 處不算不成立(共同 bootstrap「分診與預算」)。
- 沒有空格了才動手,紅的格一起修;修完重測整張表,不是只測剛修的那一格。

例:0.1.0-beta.168 表格的填滿高度(BL-1237),外框變高、列數變多、換定位、換父層各在不同的 commit 補,每次只補剛碰到的那一個。

### Phase 1 — DS-wide grep / visual scan

**搜得到的寫法**(token、class、API 用錯):
```bash
grep -rnE "$ANTI_PATTERN" node_modules/@qijenchen/design-system/src/ --include="*.tsx"
```
範例(`*.stories.tsx`)也要掃,讀者會照抄;使用端把路徑換成自己的畫面資料夾。

**搜不到、要量的**(幾何、讀屏、互動):開瀏覽器逐一量。DS repo 專用:`use the active browser/Storybook screenshot workflow and preserve visual evidence` 是現成的一支(量範例裡的圖示寬高相不相等),要量別的照它寫。

**Output**:候選清單(檔:行 + 樣本)。

### Phase 1.5 — Authority classification + triage receipt

每一筆候選判一種,連同證據寫進收據;筆數多不是問 user 的理由,也不准默默略過:
- **同一個錯** → 這次全部修
- **像、但規格寫明是例外** → 不修,附規格的 檔:行
- **是錯、但不在這次範圍** → 記進待辦,附證據與理由;在範圍內的不准用「之後再修」推掉
- **每一筆都違反同一條規則,像是規則過時** → 先查那條規則。工程或治理的規則照 `/ensure-canonical` 的步驟自己改(DS repo 專用;使用端回報 DS repo);改了會變動產品／UI／UX SSOT、而且仍有真取捨的,題目備妥就先送 user(`propose-options`「給 user 的決策頁」;類別照共同 bootstrap `canonical-decision-authority` 區塊)

### Phase 2 — 批量 / 個別 fix

逐檔用局部編輯修(不整檔重寫),修完全庫再搜一次同樣寫法:除了規格寫明的例外與記進待辦的,應該是 0。型別留到 Phase 3 一次驗。

### Phase 3 — Visual / unit verify

- 型別:使用端跑 `npm run typecheck`;DS repo 專用:`npm run build`(本庫的 `tsc -b` 不檢查 DS 原始碼,不算)。根目錄 tsconfig 是 `files: []` 時 `npx tsc --noEmit` 一個檔都不檢查,也不算。
- 測試:只跑改到的,全套由 CI 跑。DS repo 專用:改到 hook 就 `npm run governance:check`。
- 畫面:看得到的改動,同一張畫面比前後,量得到的附數字。

全綠才繼續。

### Phase 4 — Final report + memory + new defense

```markdown
## Scan-similar-bugs report
- 根因(每個修正 commit `<hash>` 一段):寫法 {ANTI_PATTERN} / 第一次出現在 {檔}
- 全庫:找到 {N} / 這次修 {M} / 不修 {K}(每筆附規格 檔:行 或待辦)
- 新防線:{檢查 / 測試 / 規格的哪一段;沒加就寫為什麼}
```

報告寫進 commit 訊息。新防線先選能自動擋的:
- 使用端:加到產品自己的 lint 或測試;錯在設計系統的,附最小重現回報上游。
- DS repo 專用:好搜的寫法加 the installed immutable governance checker(各供應方的檢視檔由產生器產生,不直接加),會再出現的根因照共同 bootstrap「失敗記憶索引」歸位,經過寫進 `node_modules/@qijenchen/design-system/ds-canonical/skills/design-system-audit/references/historical-bugs.md`。

## Self-improvement capture

可重複用的偵測寫法加進 Phase 0 的表;誤抓就改那一格的 regex;漏掃的位置補進 Phase 1 的範圍(使用端回報上游,不改本檔)。
