---
paths:
  - "**/*"
---

# Self-verify canonical(path-scoped)

改檔前、中、後該驗什麼的唯一住處(M10 / M11 / M20 / M32 的落地)。

## 修元件的 bug:先看同類,再提交

只有一個錯也一樣。改到元件程式或共用樣式的修正(主旨 `fix` 或「修正:」),commit 訊息要有這一段,沒有就提交不了(CI 會再判一次):

```
同類元件:
- <元件> — <這次修的是哪一種情況,例:載入中> — 有 / 沒有同樣的錯 — <檔>:<行>「<那一行的原文>」
```

- 同類 = 長得像,或用到同一支共用程式。用出錯的那段寫法搜全庫,一個一個打開,找它處理**同一種情況**的那一行抄上來;抄不出來就是它也有同樣的錯,這次一起修。提交時檢查點名的檔也各要一列。
- 「先量好記著、之後變了沒重量」這類跟時機有關的錯:動手前先照 `/scan-similar-bugs` Phase 0.5 列出什麼時候會發生。
- 真的沒有同類,寫一列「沒有同類 — <怎麼找的、搜尋字>」。
- 補弄壞會紅的檢查:先擴既有的,小修不新寫一支(`AGENTS.md`「分診與預算」);做不到寫原因。

### 檢查紅了,要說「元件沒錯、是檢查量錯」之前

量的是寬窄、截字、露幾個時,下面三樣都量過才能這樣說;其他檢查(焦點、鍵盤、讀屏、快慢)要第三樣。只在檢查自己的範例上量不算【AI 推導 2026-12-27】:

- **塞滿的資料**:8–12 人、長標籤、長檔名。一到三筆看不出「放得下卻收起來」。
- **真的使用位置**:真的 `DataTable` 格子、寬由內容決定的容器(`w-fit`、格線的 `auto` 欄)、資料晚到的對話框。
- **跟上一個已發布版並排**:不一樣,要找得到規格 `檔:行` 說該這樣;找不到就是退步。

請人複查時只給怎麼重現、要看什麼,不先寫結論。錨例 → historical-bugs.md「M32 儀器錨例」

## 4 階段強制(每階段 fail 任一 → STOP)

| 階段 | 動作 | 工具 / cmd |
|---|---|---|
| **Pre-edit** | (1) M29 3-column owner table(grep `*.spec.md` 找 anchor)(2) M23 既有 canonical 優先(`# SSOT 消費 canonical` 清單)(3) Touched file inventory + Read 真讀(非憑記憶)(4) 照 AGENTS.md「canonical-decision-authority」分:純工程自動做;只有產品／UI／UX SSOT 真取捨才停下,用中文寫出要決定的是哪一件 | grep / Read / propose-options skill |
| **Mid-edit** | (1) 每 5-8 個檔案或跨新 domain 跑 scoped invariant grep(2) 發現 spec/code 衝突先以 owner/evidence/tests 收斂；task／deliverable 明確要求時才加 independent review。唯一工程解 AUTO，產品／UI／UX真取捨才 STOP，unknown fail closed(3) Hook 自動 intercept(check_substantive_edit_approval_preflight / check_solo_workflow / check_story_invariants 等)| auto-fire hooks |
| **Post-edit** | (1) **任何 tsx/ts 改動的型別證明一律 = `npm run build:lib` exit 0**,動 export／型別 surface 更是如此;它不檢查範例(`*.stories.tsx`、`stories-helpers/`)與 `apps/`:改範例加跑 `npm run typecheck:stories`,改 `apps/{app}` 到該資料夾加跑 `npm run build`(DS repo 專用);`npx tsc -b` 只是跑得快的煙霧測試,綠了不算證明;根目錄 `npx tsc --noEmit` 檢查 0 個檔,永遠綠。原因與錨例 → historical-bugs.md「`tsc -b` 在本 repo 的 composite 設定下根本不檢查 DS 原始碼」(2) 相關 invariant script(要瀏覽器的,例:動 DataTable 的 `node scripts/gates/browser/data-table-invariants.mjs`,在本機跑還是交 CI 照 work-process.md「本機檢查」/ `node scripts/gates/static/audit-content-quality.mjs --check` 若動 spec / `npm run hooks:test -- <改到的 test_*.sh>` 若動 hook)(3) M10 proactive scan:batch-end 跑一次(meta-patterns M10;`/scan-similar-bugs` 或 manual grep 同 pattern DS-wide);修元件的 bug 照本檔最前面那一段(4) UI 改動加 visual probe:有 CI 時讀同一個 commit 的 CI 結果;要看圖或對比數字才在本機拍(`/visual-audit --scope=changed` 或 Playwright screenshot;M13 第 2 次提問照樣截圖)(5) M14 五層裡該動的同步| `npm run build:lib` / `*.mjs` 腳本 / visual-audit |
| **Pre-commit / Pre-final** | (0) **M10 自檢**(每次:逐句證據 / 結論兩兩相容並登記總帳;目標覆蓋每版做一次;內容只住 meta-patterns M10「自檢不得只做單句層級」)(1) Claim-verify table:每「已修」「已驗」對應具體 command + artifact + file:line(2) 過 `scripts/gates/static/audit-content-quality.mjs --check`(3) 結束前檢查沒有擋(擋了就先清掉,再說完成)(4) **只在 M31 已啟動(task 明確要求 independent review)的 peer 協作 commit**:commit message 指到審查收據(`provider-review-binding` 只驗選了哪一家審,不驗審查有沒有做;有沒有做由提交的人對著收據自查);一般 commit 不寫 approve / synthesize 這類字,免得在 git log 造出假的審查證據 | claim-verify table + content-quality + stop hook |

## 強制 trigger condition(滿足任一 → 整 4 階段必跑)

- 動 `packages/design-system/src/**`(production code)
- 動 `*.spec.md`(canonical text)
- 動 `packages/design-system/ds-canonical/{rules,skills,hooks,references,commands}/**` 或 `governance/memory/**`(governance canonical owner；generated provider views 禁手改)
- 動 `AGENTS.md`
- 動 token(`packages/design-system/src/tokens/**`)
- 動 component primitive consumer 行為

## 例外 escape(明寫,**不**靠記憶)

- Typo fix(無語意改變)→ Pre-edit + `npm run build:lib`(有動 ts/tsx 才需要)即可
- 純 markdown layout / 標點 → content-quality 即可(沒動 ts/tsx 就不需要 `build:lib`)
- Hook 內部整理(擋不擋的判定沒變)→ Pre-edit + smoke test(`bash -n` + `echo {} | bash hook.sh`);交件前要跑的檢查另照 work-process.md「本機檢查」
- Audit / explore agent dispatch(不動 file)→ Pre-edit 即可

## Mechanical enforcement

- **Pre-edit**:`check_substantive_edit_approval_preflight.sh`(production code)(spec.md / canonical 的改動沒有寫入前的機器檢查,自己先核對授權)+ `check_ds_anchor_preflight.sh`(M29 anchor)
- **Post-edit**:`stop_self_audit.sh` Mechanism 1(claim-verify-gap)BLOCKER
- **Pre-final(宣告完成前)**:`stop_self_audit.sh` Mechanism 7(完整性宣告閘)BLOCKER — 宣告「全做完 / 全部完成」+ 本 turn 實質改動但**無全庫 stale-ref 掃描證據** → block。**觸發器 = 「宣告完成」本身,非等 user 問第二次**(2026-06-03 user-authorized,根治重複 failure)
- **Pre-commit / release gate**:`scripts/gates/static/audit-content-quality.mjs --check` 由 current required CI / deterministic audit chain fail closed；Stop hook 每 turn跑相關檢查僅報告時不得冒充 CI。

## Anti-pattern(永久 ban)

- ❌ 四階段表裡該跑的沒跑就說做完(「我感覺修好了」、只跑 `tsc -b`、「下個 session 補」)
- ❌ 把子代理或別家的提案原樣轉交,自己沒先做一版來比
- ❌ 宣告「全做完 / 全部完成」前沒自己掃全庫有沒有指到舊名、舊檔的地方(AGENTS.md mindset 第 3 條),等 user 問「真的做完?」才補(`stop_self_audit.sh` Mechanism 7 會擋)
- ❌ **重大 / SSOT / 模型改動只靠自 grep 就宣告完成** → 漏 fragility / 沒貫徹到 consumer。必跑 target-specific deterministic tests、required CI 與 applicable live readback(independent review 何時 required → AGENTS.md「Independent second opinion」)
