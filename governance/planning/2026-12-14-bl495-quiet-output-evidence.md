<!-- Authority/status: governance/planning/registry.json -->
# BL-495 冗長輸出先摘要再進 context:實測證據(0.1.0-beta.165)

量測日期 2026-12-14,分支 pkg/b165-quietout(基準 de09acec)。規格 = `node scripts/generators/backlog.mjs --brief BL-495`;研究出處 = `governance/planning/2026-12-13-bl488-repo-and-harness-slimming-research.md` §4 C3、§8 T3。

## 1. 做了什麼

- 摘要器 `scripts/lib/output-summary.mjs`:保留每一條失敗行、它前一行(段落標題)與底下縮排 / 條列的子行(上限 60 行)、加上最後 15 行;憑證雜訊行(`ERROR: failed to copy trust settings …`)只計數;連續重複合併;總長上限 400 行(前後各半,標頭寫明另略幾行)。第一行永遠是「全文 N 行,在 <路徑>」。
- 套用處(本機預設摘要;`CI` 有值或 `GOVERNANCE_FULL_OUTPUT=1` 照舊全文 —— CI 判定一律讀全文):
  - `scripts/gates/static/ci-steps-for-changes.mjs --run`:FAIL 那步原本印最後 5 行,改印摘要(全文日誌原本就寫檔)。
  - `npm run hooks:test`(`packages/design-system/ds-canonical/hooks/tests/run-all.sh`):每支 suite 照印「▶ Running:」;過的一行「通過(全文 <檔>)」,紅的印摘要。
  - `npm run release:status`:五步狀態、🔴 / 🚫 / ⚠️ / 🔔 / ✗ 行與其子行(含待辦鍵 `defense-health/…`)、認不得記號的行照印;ⓘ / ✓ / · 資訊行與其子行只計數,全文寫檔印路徑;`--full` 照舊全文。`--json` 與 `release:auto` 不變。
- `.ignore`(repo 根):分類檔推導後(含 provider 生成視圖)所有 `generated-output` 路徑,rg 預設略過。內容由 `scripts/lib/governance-protected-roots.mjs` `renderGeneratedOutputIgnore` 產生、`repository-hygiene-invariant.mjs` R11 逐字比對(不等就紅)。生成樹若排除了非生成的子路徑,產生器丟錯(.ignore 不得連正本一起藏)。
- M10「掃描不得截斷」加一句:盤讀者時 rg 一律 `--no-ignore`(或不讀 `.ignore` 的 `git grep`)。

## 2. 讀這些輸出的程式(全列,grep 未截斷)

| 輸出 | 讀者 | 讀什麼 | 改後 |
|---|---|---|---|
| run-all.sh | `.github/workflows/ci.yml`(`npm run hooks:test`) | 結束碼與全文 | CI 有 `CI` → 全文,不變 |
| run-all.sh | `scripts/tools/produce-hook-enforced-evidence.mjs` | `▶ Running: test_….sh` | 兩種模式都印 |
| run-all.sh | `scripts/tests/gates/static/test-hook-test-fixture-guard-invariant.mjs` | 每支 suite 段落、Failed suites、SUBSET、REFUSED | 既有各格設 `GOVERNANCE_FULL_OUTPUT=1`;新增 B15 摘要模式兩面 |
| run-all.sh | `infra/governance/bin/run-harness-suite.mjs` | 只存 stdout | 不解析 |
| ci-steps --run | `scripts/tests/gates/static/test-ci-steps-for-changes.mjs` | OK / FAIL / SKIP 行與日誌路徑 | 不變;新增「FAIL 那步印摘要、指向全文」一格 |
| release:status 文字 | 無程式解析(`--json` 才是機器介面) | — | 只改本機文字;`release:auto` 不變 |

## 3. 20 筆已知紅的歷史輸出

來源 = 本機 `ci-steps-for-changes --run` 標 FAIL 的步驟日誌(`$TMPDIR` 底下,3 天沒存取會被清,所以附 sha256 前 12 碼)。每筆讀過失敗段落後人工寫錨標出失敗行(錨寫在量測腳本裡,不靠摘要器自己的判定)。

| # | 來源(步驟日誌) | sha256 前 12 碼 | 全文 | 摘要 | 標註失敗行 | 摘要保住 | 舊「最後 5 行」保住 | 最後 100 行保住 |
|---|---|---|---|---|---|---|---|---|
| 01 | `$TMPDIR/ds164-work/ci-logs-dt4/005.log` | 72d1eee7a908 | 128999 B / 1286 行 | 28297 B / 284 行 | 3 | 3 | 1 | 3 |
| 02 | `$TMPDIR/ds163-work/prune-checks/logs/004.log` | 94ec81df7d02 | 1370 B / 21 行 | 483 B / 7 行 | 1 | 1 | 1 | 1 |
| 03 | `$TMPDIR/ds164-work/ci-logs-dt4/009.log` | bdfef31f8980 | 33787 B / 387 行 | 1089 B / 16 行 | 5 | 5 | 5 | 5 |
| 04 | `$TMPDIR/ci-steps-run-h8JtPo/006.log` | 8b399346f96f | 96632 B / 716 行 | 51960 B / 284 行 | 9 | 9 | 3 | 9 |
| 05 | `$TMPDIR/ci3/006.log` | c3fe65e8e34f | 29368 B / 354 行 | 3142 B / 47 行 | 1 | 1 | 1 | 1 |
| 06 | `$TMPDIR/vs-run/008.log` | 0eab6b5ed8f7 | 15442 B / 203 行 | 4227 B / 29 行 | 15 | 15 | 3 | 15 |
| 07 | `$TMPDIR/deliver-chk3/015.log` | 7652bb36baf3 | 7901 B / 125 行 | 914 B / 23 行 | 4 | 4 | 0 | 4 |
| 08 | `$TMPDIR/ci-steps-run-Oz3zTn/014.log` | 5fadff727619 | 1990 B / 24 行 | 1523 B / 16 行 | 5 | 5 | 5 | 5 |
| 09 | `$TMPDIR/deliver-chk3/011.log` | 343def024ad5 | 95 B / 2 行 | 197 B / 3 行 | 2 | 2 | 2 | 2 |
| 10 | `$TMPDIR/ci-steps-run-h8JtPo/023.log` | 427874ff15bc | 174683 B / 2187 行 | 2187 B / 24 行 | 4 | 4 | 1 | 4 |
| 11 | `$TMPDIR/deliver-chk3/023.log` | 8c63dce9e7b4 | 720 B / 17 行 | 773 B / 16 行 | 1 | 1 | 0 | 1 |
| 12 | `$TMPDIR/deliver-chk3/024.log` | e862abec52ca | 739 B / 17 行 | 792 B / 16 行 | 1 | 1 | 0 | 1 |
| 13 | `$TMPDIR/final2/cilog/002.log` | 6be43a205e6c | 10447 B / 53 行 | 3010 B / 16 行 | 1 | 1 | 1 | 1 |
| 14 | `$TMPDIR/ci-steps-run-h8JtPo/010.log` | bc70cee764e4 | 922 B / 15 行 | 1027 B / 16 行 | 5 | 5 | 0 | 5 |
| 15 | `$TMPDIR/<scratchpad>/pointers/ht-tmp/ci-steps-run-c2d7qu/046.log` | 820304925e99 | 6860 B / 107 行 | 955 B / 17 行 | 1 | 1 | 0 | 1 |
| 16 | `$TMPDIR/<scratchpad>/logs/ci-run/014.log` | e87532cdcc90 | 45283 B / 391 行 | 1933 B / 17 行 | 1 | 1 | 1 | 1 |
| 17 | `$TMPDIR/<scratchpad>/scriptsia/run2-logs/021.log` | a2f9d35640e0 | 6517 B / 79 行 | 3415 B / 36 行 | 5 | 5 | 1 | 5 |
| 18 | `$TMPDIR/<scratchpad>/linkcal-review/ci-logs/037.log` | 656314eff593 | 27958 B / 196 行 | 2238 B / 16 行 | 1 | 1 | 1 | 1 |
| 19 | `$TMPDIR/<scratchpad>/linkcal-review/ci-logs/043.log` | 96d71f356212 | 36021 B / 393 行 | 2827 B / 30 行 | 14 | 14 | 3 | 14 |
| 20 | `$TMPDIR/<scratchpad>/pointers/ht-tmp/ci-steps-run-c2d7qu/025.log` | 68d73fcc99b9 | 29288 B / 300 行 | 17019 B / 134 行 | 117 | 117 | 1 | 88 |

- 合計:全文 655,022 B → 摘要 128,008 B(19.5%)。04 號是 236 條真紅的 size-limit 行,摘要照留(52 KB);20 號 117 條真紅。
- 失敗行:**196 條標註、摘要 196 條全保住,20/20 筆全保住**。
- 對照組(舊做法 ci-steps --run 只印最後 5 行):196 條只保住 30 條,**12/20 筆漏**(共漏 166 條)。例:06 號 repository-hygiene 違規清單 14 條,最後 5 行看不到。
- 摘要器丟掉、但字面像失敗的行逐條人工看過:全是 PASS / ✅ / 「FAIL: 0」/ npm notice / JSON,沒有真失敗。

## 4. updatedInput 截斷(規格「先量再判」)

假設 hook 用 updatedInput 把指令改成接最後 100 行:同一組標註失敗行,**1/20 筆漏(20 號漏 29 / 117 條)**。判定:**不採用**。理由:截斷是無條件丟行,而且沒有閘守著;摘要器保證每條失敗行都在、全文另存檔。

## 5. release:status

兩份歷史輸出重放(`summarizeReleaseReport`):

| 檔 | 全文 | 摘要 | 要處理的行(🔴 🚫 ⚠️ 🔔 ✗ ❌) | 漏 | 待辦鍵行 | 漏 |
|---|---|---|---|---|---|---|
| `ds163-work/relstatus163.log` | 17,998 B / 134 行 | 8,527 B / 65 行(47.4%) | 34 | 0 | 2 | 0 |
| `ds163-work/goalreview-relstatus.log` | 16,503 B / 127 行 | 7,308 B / 54 行(44.3%) | 24 | 0 | 5 | 0 |

## 6. 紅的時候看得到原因(現場造紅)

- `test-hook-test-fixture-guard-invariant.mjs` B15:一支 suite 先印 30 行填充、一行「✗ B15 這一格紅:期望 A 實得 B」、再 20 行填充、exit 1。摘要模式印得到 ✗ 原因與全文路徑、沒印前段填充、全文檔完整、Failed suites 照列;對照組 `GOVERNANCE_FULL_OUTPUT=1` 照舊即時印全文。
- `test-ci-steps-for-changes.mjs`:FAIL 那步印「全文 N 行,在 <該步日誌>」,OK 那步不印。
- `repository-hygiene-invariant.mjs` R11:`.ignore` 拿掉 `/CLAUDE.md` 一行 → exit 1,指名「少 1 條(/CLAUDE.md)」;還原 → exit 0。

## 7. M10 盤點兩面

同一個識別字 `check_solo_workflow.sh`(ripgrep 14.1.1,`--hidden`):

| 查法 | 命中檔數 |
|---|---|
| `rg -l`(讀 .ignore) | 25 |
| `rg -l --no-ignore` | 34 |
| `git grep -l`(不讀 .ignore) | 34 |

被略過的 9 個檔全是 `.ignore` 列的生成輸出(`.claude/references`、`.claude/rules`、`generated/governance`、`packages/design-system/ds-canonical/fork`、`product-template`、`template/ds-product-template/governance`);預設 rg 結果裡沒有任何生成輸出。其中 `generated/governance/provider-hook-coverage.json` 是真讀者 —— 盤讀者不加 `--no-ignore` 就會漏,所以 M10 子規則要寫。

省量(同一查詢的輸出位元組,預設 vs `--no-ignore-dot`):`release:status` 144,845 vs 219,048;`M10` 193,086 vs 258,399;`check_solo_workflow` 14,098 vs 18,653(約省 22–34%)。

## 8. 沒做 / 差異

- `release:auto` 的同一份報告文字照舊全文(本包只改 status);是否也摘要,記為非必修後續。
- 研究 §4 C3 說 fork 與 template 不是生成輸出,但分類檔把 `packages/design-system/ds-canonical/fork`、`packages/design-system/product-template` 判為 generated-output;規格寫「依分類檔」,照分類檔。
