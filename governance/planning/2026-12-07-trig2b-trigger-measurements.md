<!-- Authority/status: governance/planning/registry.json -->
# BL-279 trig2b 實測紀錄(2026-12-07,0.1.0-beta.161)

本檔是 BL-279 凍結名單(`scripts/data/gate-reachability-baseline.json`)裡 deep audit `--from-ci` 對不上的 11 條、`triggerDeviations` 5 列、`nightlyOnly` 9 支這一包(trig2b)的實測出處。`failure-class-registry.json` 對應列的 `postSubmitWhy` / `deviation` 與 `.github/workflows/ci.yml` 新接步驟的秒數都指這裡。量的樹:`80023e655c3aa282f00fc3058fcfeded73461915`(ds161 HEAD)加本包未提交的改動;機器:本機 macOS,同機另有多個代理在跑,負載寫在每一筆旁邊。CI 數字只讀 GitHub API 的 run / job / step 結論與起訖時間(`gh api`,唯讀),**沒有下載任何日誌或 artifact**。

## 一、本機耗時(結束碼 / 秒)

| 指令 | 結束碼 | 秒 | 負載(1 分鐘) | 用在哪 |
|---|---|---|---|---|
| `npm run build:lib` | 0 | 44 | 6–12 | dim 50 前置(PR verify-static 已跑) |
| `npm run --silent build`(根目錄 production app) | 0 | 8 | 6–12 | 新接進 ci.yml verify-static「Root production app build」 |
| `npx --no-install size-limit` | 1 | 3–5 | 6–12 | dim 50;紅的三項見第三節 |
| `npm run build-storybook` | 0 | 79 | 6–12 | dim 51 前置(PR 已跑) |
| `node scripts/generators/sync-ds-canonical.mjs --check` | 0 | 2 | 6–12 | 新接進 ci.yml governance-control-plane(與計畫 canonical-mirror-freshness 逐字相同) |
| `npm run --silent test:setup-governance` | 0 | 35 | 6–12 | dim 75(計畫指令) |
| `node scripts/gates/static/compile-stories.mjs --all --check` | 0 | 2 | 9 | dim 23 / 45(計畫指令;輸出「67 … aligned; 2 skipped(migration 未做)」) |
| `node scripts/gates/static/compile-stories.mjs --all --check --migration-debt-ratchet` | 0 | 2 | 9 | PR CI 那一行(「2 skipped … 與凍結名單 2 支相符」) |
| `node scripts/gates/browser/visual-audit.mjs --static --scope=all --matrix=theme-density` | 1 | 997 | 9 → 66 | dim 51 計畫指令;145 個情境 × 4 格 = 580 張 |
| `node scripts/tests/tools/test-audit-hook-quality.mjs` | 0 | 4 | 45–88 | 新接 PR(nightlyOnly) |
| `node scripts/tests/tools/test-check-branch-protection.mjs` | 0 | 1 | 45–88 | 同上 |
| `node scripts/tests/tools/test-check-codex-freshness.mjs` | 0 | 7 | 45–88 | 同上 |
| `node scripts/tests/test-check-codex-freshness-authorization.mjs` | 0 | 0 | 45–88 | 同上 |
| `node scripts/tests/test-check-plugin-installed.mjs` | 0 | 0 | 45–88 | 同上 |
| `node scripts/tests/tools/test-check-src-republish.mjs` | 0 | 1 | 45–88 | 同上 |
| `node scripts/tests/test-neutral-audit-evidence.mjs` | 0 | 3 | 45–88 | 同上 |
| `node scripts/tests/test-run-gate-meta-tests-isolation.mjs` | 0 | 26 | 45–88 | 同上 |
| `node scripts/tests/tools/test-verify-deep-audit-coverage.mjs` | 0 | 32 | 9–40 | 同上(prepare-deep-audit-run;CI_ATTESTED 驗收不在這支,由 test-deep-audit-ci-attestation 守) |

## 二、CI 讀回(API 結論與起訖時間)

- main run 47612195089(push,eae977678):job「Verify static(tsc + tests + build)」600 秒(不在關鍵路徑上:同一次 74 個 job 裡最長的是「Verify browser(escape and focus contract control group) (0/4)」1432 秒,規格核對以 GitHub API 的 job 起訖時間讀回);「Governance control plane」205 秒,其中「Slow static gates that used to run only nightly」53 秒。本包新接的 meta-test(本機合計約 74 秒)放在後者。
- a11y-and-size.yml 排程最近 6 趟:47634963801(12-06)紅在「Run size-limit」(build:lib 20 秒、build 5 秒、size-limit 3 秒,整支 74 秒);47507395789(12-05)、47254200805(12-04)、46997111977(12-02)、46715152670(12-01)紅在「Run npm run --silent setup:dependencies」;46404587184(11-30)綠,build:lib 14 秒、build 3 秒、size-limit 2 秒。check-run 146035860391 的 annotation 只有「Process completed with exit code 1」,超出量以第三節本機數字為準。
- visual-regression.yml 最近 10 次排程:綠 1 次(45620659255,11-25);紅的步驟 ——「Resolve reference ref」6 次(36698459818、37607003018、38537892083、39571183876、40667198192、41818735484,09-30 – 11-04)、「Install and audit with the lock-verified npm runtime」2 次(44298850362 11-18、47021000950 12-03)、「Visual regression diff(scope=all)」1 次(43009579040,11-11)。
- PR run 47721995758(pull_request,head 80023e65):`pull_requests` = [#189,head 01039fd0…(PR 已往前推),base eae97767…]。用於第五節。

## 三、size-limit 紅的三項(本機,80023e65 的 build:lib + build)

Button 超 6.88 kB(41.4 → 48.28 kB)、AppShell 超 4.16 kB(56.2 → 60.36 kB)、Dialog 超 2.83 kB(66.3 → 69.13 kB);其餘 9 項在預算內。上限來源 `packages/design-system/bundle-budget.json` 的 sizeLimit 段。

歸因(規格核對的 esbuild 歸因與替身對照;本包複核了 import 本身):BL-270(`058858a2`)在 tokens/uiSize/icon-size.ts 加了從 item-anatomy 取 `ICON_SIZE` 的 import 並在模組層取值,`button → icon-size → item-anatomy → Avatar → HoverCard → @radix-ui/react-hover-card` 因此進了三個入口;把那個取值換成常數,Button 48115 → 38432 B、Dialog 69146 → 61335 B、AppShell 60219 → 52048 B(gzip),三項回到預算內。這是工程回歸、不是產品取捨,修法在 DS 原始碼(PRODUCT_VISIBLE),交協調者。

## 四、視覺矩陣紅的組成(997 秒那一趟的 report.json)

- 幾何違規 10 筆,全在「寫死單一格的值套到別格」:`scripts/data/visual-assertions.json` 的 field-vertical 欄位間距 expected 16(md 值,:497 / :782 深色版)只在 light-lg / dark-lg 兩格紅、量到 24px;contextmenu-view-tabs 選中字色 expected #262626(淺色值,:886)只在 dark-md / dark-lg 紅、量到 #ffffff。
- render error 72 筆全是 `INSTRUMENT-FAIL … 圖片載入失敗(環境性)`,涉及 16 個 story:14 個各 4 筆(每格一筆),datatable pinned-columns 與 sidebar icon-collapse 各 8 筆(各有兩個情境指向同一 story):本機沙箱不放行外部圖片。
- 對比 0、a11y 0、像素 diff 不適用(矩陣模式固定 noDiff)。

## 五、`--from-ci` 綁被驗的那棵樹(接受規則 6)—— 真資料兩面

> 2026-12-07 規格核對必修 1 更正:下表 B 列用的是 PR 物件的 `base.sha`,那個值開 PR 時寫入、main 前進時不更新(PR #173:`base.sha` 8eb473c7 是 head 的祖先,merge ref 卻已併進更新的 50cb44a4,合併樹 ≠ head 樹),B 列的「接受」因此不足以證明合併樹 = head 樹。規則 6 已改成量 base 分支讀取當下的 tip(`readBaseBranchTips`,GET `git/ref/heads/<ref>`),兩面對照見第八節;下表留作舊版判法的紀錄。

用第二節 PR run 47721995758 的讀回 + 本機 `git merge-base --is-ancestor`(`measureBaseAncestry`):

| 情境 | 祖先關係 | 判定 |
|---|---|---|
| A 原樣(PR 已往前推,`pull_requests[].head` ≠ run head) | 不量 | 擋:讀不到這個 head 的 PR |
| B run 當下(head 對上),base = eae977678 | true | 接受 `{kind: pull-request-base-ancestor, base: eae97767…}` |
| C base = 本機以 `git commit-tree HEAD^{tree} -p eae977678` 造的 7a6e50e1(不是 head 的祖先) | false | 擋:合併結果不是稽核的樹 |
| D base = 本機沒有的 commit | null | 擋:量不到 |
| E 事件改成 schedule | 不量 | 擋:只收 push / workflow_dispatch / pull_request |

## 六、接受規則 7 的依據(CI 讀回只有結束碼)

- `node scripts/gates/static/compile-stories.mjs --all --check` 結束碼 0、輸出「; 2 skipped」—— 計畫拒絕任何 skipped,結束碼 0 不等於完成。
- `node --test <只有 test(..., { skip: true }) 的檔>`(Node v24.14.0)結束碼 0、「ℹ pass 0」—— 計畫 consumer-setup-governance 要「ℹ pass ≥ 1」,結束碼 0 不等於完成。

## 七、兩面對照(突變 → 跑 `node --test scripts/tests/lib/test-deep-audit-ci-attestation.mjs` → 還原並逐位元比對)

| 突變 | 結束碼 | 紅的題 |
|---|---|---|
| B1 寫入端不看綁定 | 1 | runner --from-ci / 接受規則 6 判定表 |
| B2 祖先量不到也收 | 1 | 接受規則 6 判定表 |
| B3 其他事件也收 | 1 | 接受規則 6 判定表 |
| B4 驗收端祖先量不到也收 | 1 | verify:CI_ATTESTED 收據綁 commit… |
| B5 契約層不叫共用判法 | 1 | 接受規則 6 的收據形狀(ciTreeBindingMatchesEvent) |
| B6 共用判法對 pull_request 一律收 | 1 | verify… / 接受規則 6 的收據形狀 |
| B7 驗收端不叫共用判法 | 1 | verify… / 接受規則 6 的收據形狀 |
| S1 分片少一格也收 | 1 | matrix:只在某一格跑的 step… |
| S2 只跑一格的 step 不跳過其他格 | 1 | 同上 |
| S3 沒有那一格也收 | 1 | 同上 |
| C1 非預設簽出的 job 也算 | 1 | 對應的等價寫法…簽出別棵樹的 job 不算 |
| R7a 看輸出的指令也由 CI 作證 | 1 | 接受規則 7 |
| R7b 出處表引句對不上 | 1 | 接受規則 7 |
| 全部還原後 | 0 | —(每次還原都與原檔逐位元相同) |

第一版 B6(`binding.kind !== 'x'`)結束碼 0:那個突變對判定表每一格都等價(head-checkout 只有 1 個鍵,仍過不了「2 個鍵」那一條),不是漏測;換成「pull_request 一律收」後紅。

## 八、規格核對必修修正(2026-12-07)

| 項目 | 指令 | 結束碼 | 說明 |
|---|---|---|---|
| 規則 6 改量 base 分支當下的 tip | `node --test scripts/tests/lib/test-deep-audit-ci-attestation.mjs` | 0(14 題) | 判定表新增:PR 物件 base 陳舊且是祖先、tip 不是祖先 → 擋;tip 讀不到 → 擋;寫入端 main 前進到非祖先 → 擋;tip 讀取函式 6 格 |
| 突變 T1 綁樹改回看 PR 物件的 base.sha | 同上 | 1 | 4 題紅;還原逐位元相同 |
| 突變 T2 寫入端不讀 tip(改用 PR 物件 base) | 同上 | 1 | runner --from-ci 那題紅 |
| 突變 T3 tip 讀回不核對 ref | 同上 | 1 | 補 tip 讀取那題之前是 0(漏測),補題後紅 |
| consumer-setup-governance 0 題守門 | `npm run --silent test:setup-governance` | 0 | ℹ pass 95,本機 75 秒(負載 49–55) |
| 守門紅面 | `node --test --test-name-pattern='^no-such$' scripts/tests/test-setup-governance.mjs` | 1 | 印「0 題跑完」,2 秒;同一個紅面也寫進 test-deep-audit-ci-attestation 接受規則 7 那題 |
| 守門紅面(直接 node 跑) | `node --test-name-pattern='^no-such$' -- scripts/tests/test-setup-governance.mjs` | 1 | 第一版只靠 after 斷言時是 0(直接 node 跑,after 失敗不改結束碼),補 `process.exitCode = 1` 後 1 |
| 矩陣模式寫死值只在它寫給的那一格驗 | `node scripts/tests/gates/browser/test-visual-audit.mjs` | 0(84 題) | 判定表 7 題(含 field-vertical lg、contextmenu-view-tabs 深色兩個形狀)+ 初始 globals 與 preview.tsx 逐字一致 + 接線 |
| 突變 M1 每格都套寫死值 / M2 顏色也按密度判 / M3 引擎不消費篩選結果 | 同上 | 1 / 1 / 1 | M3 在補接線題之前是 0,補題後紅;還原逐位元相同 |
