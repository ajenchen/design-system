<!-- Authority/status: governance/planning/registry.json -->
# tar 通報逐則證據(2026-12-02,DS PR #185 / 0.1.0-beta.158)

本檔是 `scripts/lib/governance-dependency-bootstrap.mjs` 的 `TAR_ADVISORY_DISPOSITIONS` 每一列的證據住處。產生惡意封存的程式**不進 repo**;下面只寫方法、輸入特徵、結果與腳本的 sha256(腳本留在 PR #185 查證的 scratchpad)。

## 逐則表

npm audit(治理版 npm 11.19.0,`audit --package-lock-only`,2026-12-02)對 DS / workspace / 範本鎖檔回的 tar 發現:19 則、合併範圍 `<=8.0.1`。

| source | 通報 | 嚴重度 | 範圍 | 修正版 | 經 npm 11.19.0 的 pacote 實跑 | 處置 |
|---|---|---|---|---|---|---|
| 1145647 | GHSA-r292-9mhp-454m | high | `<=7.5.20` | 7.5.21 | — | 修補層已修(7.5.22 不在範圍) |
| 1251052 | GHSA-25mm-r35j-6hgm | high | `>=7.5.22 <8.0.0` | 8.0.0 | npm 11.19.0 不用同步串流解開(round1 逐檔 grep) | exposure-0 |
| 1251100 | GHSA-mhqm-9wj8-w7r4 | high | `<8.0.0` | 8.0.0 | 經 pacote 0 個 symlink、0 逃出(round3) | exposure-0 |
| 1251101 | GHSA-jmj2-9c5q-vw73 | high | `>=7.5.5 <8.0.0` | 8.0.0 | 經 pacote 0 個 symlink、0 逃出(round3) | exposure-0 |
| 1251102 | GHSA-hqgx-p3r3-2cfg | high | `<8.0.0` | 8.0.0 | 經 pacote 0 個 symlink、0 逃出(round3) | exposure-0 |
| 1251103 | GHSA-gvrf-jx37-rjv5 | high | `<8.0.0` | 8.0.0 | 經 pacote 0 個 symlink、0 逃出(round3) | exposure-0 |
| 1251104 | GHSA-6wwr-g865-f46r | high | `>=7.5.22 <8.0.0` | 8.0.0 | 經 pacote 0 個 symlink、0 逃出(round3) | exposure-0 |
| 1251105 | GHSA-4pf9-5fpx-xmr6 | high | `>=7.5.5 <8.0.0` | 8.0.0 | 經 pacote 0 個 symlink、0 逃出(round3) | exposure-0 |
| 1251106 | GHSA-3wwj-8j6r-q339 | high | `>=7.5.5 <8.0.0` | 8.0.0 | 經 pacote 0 個 symlink、0 逃出(round3) | exposure-0 |
| 1251107 | GHSA-98v3-7xjr-fg83 | high | `>=7.5.22 <8.0.0` | 8.0.0 | 直接解卡住;經 pacote:Link 類不卡,PAX linkpath 掛在一般檔上會卡(rv-tar3) | accepted-risk(到期 2026-12-16) |
| 1251110 | GHSA-wpwg-r92p-fjjh | high | `<8.0.0` | 8.0.0 | 解析器層,依通報原文研判打得到 pacote(filter 之前) | accepted-risk(到期 2026-12-16) |
| 1251111 | GHSA-rgjp-p5j7-w36x | high | `>=7.5.0 <8.0.0` | 8.0.0 | 解析器層,依通報原文研判打得到 pacote(filter 之前) | accepted-risk(到期 2026-12-16) |
| 1251112 | GHSA-qv2w-fc3h-pm27 | high | `<8.0.0` | 8.0.0 | 解析器層,依通報原文研判打得到 pacote(filter 之前) | accepted-risk(到期 2026-12-16) |
| 1251113 | GHSA-p96f-8xj2-g85p | moderate | `>=7.0.0 <8.0.0` | 8.0.0 | 經 pacote 寫出偷渡檔(round4) | accepted-risk(到期 2026-12-16) |
| 1251114 | GHSA-mpg7-vg3p-wc3m | high | `<8.0.0` | 8.0.0 | 解析器層,依通報原文研判打得到 pacote(filter 之前) | accepted-risk(到期 2026-12-16) |
| 1251115 | GHSA-ffhw-4r4q-5cwv | high | `<8.0.0` | 8.0.0 | 解析器層,依通報原文研判打得到 pacote(filter 之前) | accepted-risk(到期 2026-12-16) |
| 1251116 | GHSA-7c32-79xj-j3jp | high | `<8.0.2` | 8.0.2 | 解析器層,依通報原文研判打得到 pacote(filter 之前) | accepted-risk(到期 2026-12-16) |
| 1251117 | GHSA-72fp-85cc-g945 | high | `>=7.5.22 <8.0.0` | 8.0.0 | 解析器層,依通報原文研判打得到 pacote(filter 之前) | accepted-risk(到期 2026-12-16) |
| 1251118 | GHSA-ph3c-p786-j4rp | high | `>=7.0.0 <7.5.24` | 7.5.24 | 7.5.19 / 7.5.22 經 pacote 丟檔、7.5.24 不丟(round4) | accepted-risk(到期 2026-12-16) |
| 1251319 | GHSA-xm6h-2993-3ch9 | high | `<8.0.0` | 8.0.0 | 7.5.19 / 7.5.22 經 pacote OOM 崩潰、8.0.5 直解正常(round9) | accepted-risk(到期 2026-12-16) |
| 1251320 | GHSA-9hmx-4f52-v64x | high | `<8.0.0` | 8.0.0 | 7.5.19 / 7.5.22 經 pacote OOM 崩潰、8.0.5 直解正常(round9) | accepted-risk(到期 2026-12-16) |

處置的意思與判法:見 `TAR_ADVISORY_DISPOSITIONS` 上方說明。accepted-risk 的 user 原話(逐字):9 則「然後如果你確保這次發版下游依然可以正常安裝就照你建議」;ph3c「確保不影響下游安裝就照你建議」(2026-12-02 DS session);xm6h / 9hmx「可以正常建置不會因此被阻擋就照你建議」(2026-12-03 DS 160 session)。三句都是**有條件**的同意,條件的實證見「下游安裝實證」。

表內「到期 2026-12-16」是當時的紀錄,照留;2026-12-06 起 accepted-risk 各列(含 9239 與 ph3c 歷史列)到期改 2027-01-13,user 原話與兩面對照見「round13」;2026-12-22 起本版清單的 14 列再改 2027-04-13(ph3c 歷史列不延),見「round15」。

## GHSA-25mm
方法:通報原文的重現程式(一個 hardlink 指向不存在目標的 512 位元組項目,經 `x({ sync: true })` 串流),對 tar 7.5.19 / 7.5.21 / 7.5.22 / 7.5.24 各跑一次,另以「正常封存」當對照組。結果:四版都卡住、對照組每版都正常結束;7.5.21 與 7.5.22 的 62 支 `.js` 逐位元組相同。npm 11.19.0 內建樹沒有任何同步串流解開(tar 套件以外 grep `UnpackSync` / `sync: true` 0 處,同一條 grep 在 tar 自己的 extract.js 抓得到)。

## symlink / hardlink 類(round3)
方法:每則一份最小惡意封存(輸入特徵:同一封存先建一個指向 `.` 或 `..` 的 symlink,再建一個經過它加 `..` 的 linkpath;`x/.` 結尾的項目路徑;linkpath 內含反斜線分段),同一份封存分兩條路解:tar 預設選項直接 `tar.x`(對照組),以及 npm 11.19.0 真正的 `pacote.extract`(以 preload 把 `require('tar')` 導到 7.5.19 / 7.5.22 / 7.5.24)。逃出與否用作業系統的 realpath 判(Node 的 JS realpath 會在字面上折疊 `..`,量不到)。
結果:直接解 7 則在三個版本都建出逃出解開目錄的 symlink;經 pacote 0 個 symlink、0 逃出 —— pacote 的 `#tarxOptions` filter 對 `/Link$/` 一律回 false(`pacote/lib/fetcher.js:427–429`),tar 在 `parse.js:236` 依 filter 把項目標成略過。

## 解析器類(round4 / rv-tar3)
方法同上,輸入特徵:連續兩個 PAX 標頭、第二個的本體藏一個合法項目標頭(p96f);PAX `size=Infinity`(ph3c);PAX linkpath 掛在一般檔上(98v3,複驗者 rv-tar3)。結果:經 pacote p96f 寫出別的工具看不到的檔、ph3c 在 7.5.19 / 7.5.22 丟檔(7.5.24 不丟)、98v3 會卡住 —— 解析發生在 filter 之前,pacote 的防線擋不到。其餘解析器類(mpg7 / rgjp / qv2w / wpwg / 7c32 / ffhw / 72fp)依通報原文研判同路徑打得到(72fp 只在沒有原生 zstd 的 Node 上,CI 的 24.14.0 有)。

## tar 8 不相容(round5)
npm 11.19.0 的四個呼叫點以 preload 導到 tar 8.0.5 實跑,全部失敗(7.5.22 / 7.5.24 全通過):

- pacote `fetcher.js:385`(tar.x 串流):`this.dest.on is not a function`;一起跑時另有未攔截的 `TypeError: extract needs input or file`
- pacote `dir.js:81`(tar.c):`tar.c(...).on is not a function`
- libnpmdiff `untar.js:11`(tar.list):`tar.list(...).on is not a function`
- npm `lib/utils/tar.js`(tar.t):`stream.end is not a function`

## 為什麼本版不升 7.5.24(round6)
7.5.24 真修 ph3c、四個呼叫點相容(round5),但 sync-all 不會把下游 package.json / 鎖檔的修補層一起遷移(待辦 BL-194):

| 程式 | 對象 | 修補層契約 |
|---|---|---|
| 升 7.5.24 的 158 | workspace main 4b30f9ec(7.5.22) | 失敗:`GOV-NPM-RUNTIME-001:package.json must pin the exact dev-only npm security overlay aliases` |
| workspace 現行 156 | 同一份 | 通過 |

## 下游安裝實證
全部用本版正式常數(原話已填)、治理版 npm 11.19.0 實跑稽核,「12-17」= 把判定的現在設成 2026-12-17T00:00:01Z。

| 對象 | (a) 修補層契約 | (b) 判定:今天 / 12-16T23:00Z / 12-17 |
|---|---|---|
| workspace PR #48 head 6229e832(overrides glob 14.0.6 / minimatch 11.0.9、tar 7.5.22) | 通過 | 放行 24 筆 / 放行 / 擋 10 則到期 |
| 範本 repo 19599edf 鎖檔換上 158 範本的 overrides(有 143 個內建子套件) | 通過 | 放行 24 筆 / — / 擋 10 則到期 |
| 範本 mirror(158 範本 package.json + mirror 同一組 `install --package-lock-only` 從零產生,沒有內建子套件;tar 只剩修補層節點、effects []) | 通過 | 放行 1 筆 / — / 擋 10 則到期 |
| DS 本身 | 通過 | 放行 24 筆 / 放行 / 擋 10 則到期 |

- 對照:workspace 現行 156 的判定對 PR #48 鎖檔擋在 npm 自帶的 glob(`range=9.0.0 - 14.0.5 nodes=node_modules/npm/node_modules/glob … via=GHSA-3g3m|GHSA-qxr8|minimatch`),與 workspace session 回報的那一句相同;本版判定放行同一形狀(DS 鎖檔的 glob 發現與它逐字相同)。
- (c) 升級差集:以 workspace 現行 156 的 `diffAuditFindings` / `assertNoIntroducedAuditFindings`,base = PR #48 鎖檔、candidate = mirror 鎖檔 → 不擋(新增 0、繼承 1、修掉 22);candidate = base(交易在 base 樹上只換 DS 套件)→ 不擋(新增 0)。本版程式同樣不擋。`install-candidate-dependencies.mjs` 在 workspace 沒有(API 404),差集只用 156 的 bootstrap 函式跑。
- (d) 範本 CI(`audit.yml`:`npm ci --ignore-scripts` + `governance:check`):consumer 的 `governance-check.mjs` 沒有任何弱點稽核呼叫(grep 0 處;它只 spawn hook 重播),不跑 tar 判定。
- 前提:workspace 要先合併 PR #48(overrides 升 glob 14.0.6 / minimatch 11.0.9);範本 repo 由 158 的 mirror 帶上新 overrides。現行 workspace main 與範本 main(glob 14.0.3 / minimatch 11.0.4)不論新舊判定都擋在 glob(12-01 上游 GHSA-qxr8),與 tar 無關(round7)。

## round9(2026-12-03 晚間兩則)
上游 2026-12-02T18:28Z / 18:33Z 新發 GHSA-9hmx-4f52-v64x(source 1251320)、GHSA-xm6h-2993-3ch9(source 1251319),都是 tar `<8.0.0`、只在 8.0.0 修;159 的 CI 綠在公告之前,之後 main 排程與新 PR 的依賴檢查都擋在 not-in-allowlist(待辦 BL-212)。
方法同 round3 / round4:每則一份最小封存,分兩條路解 —— tar 預設選項直接 `x({ file })`(對照組),與 npm 11.19.0 真正的 `pacote.extract`(以 preload 把 `require('tar')` 導到 7.5.19 原裝 / 7.5.22 修補層);heap 上限 512 MB,另加一份正常封存當對照組。輸入特徵:xm6h = 一般檔掛 PAX linkpath(30001 段,封存 303 位元組);9hmx = 40 萬個零長度項目(封存 2.5 MB)。
結果:兩則在 7.5.19 與 7.5.22、直解與經 pacote 四種組合**全部 OOM 崩潰**(V8 heap limit,攔不到);正常封存四種組合全通過;反向對照 tar 8.0.5 直解兩份惡意封存都正常(xm6h 14 ms / 55 MB、9hmx 40 萬檔 190 MB)。→ 打得到 pacote,不能 exposure-0。
沒有工程替代路:tar 8 與 npm 11.19.0 不相容(round5);npm 最新 12.2.3 / 11.21.3 與 pacote 22.0.2 仍依賴 tar 7(registry 讀回 2026-12-03)。影響:安裝到被竄改的封存時安裝程序崩潰(拒絕服務),不寫出解開目錄、不執行程式。處置:accepted-risk 到 2026-12-16(與其餘 10 則同一天,BL-193 每週查上游),user 原話見上。
判定的兩面對照(`judge.mjs`):本機以鎖檔實跑 `audit --package-lock-only` 的形狀與正式檢查(裝好套件、套上修補層後稽核)不同,會先擋在經由 npm 內建子套件的連帶條目,不能拿來代替正式路徑 —— 正式路徑的結果以 160 PR 的 CI 讀回為準;50 個通報編號逐一比對,全部已在判定程式內(未認得 0)。單元層:`scripts/tests/test-setup-governance.mjs` 夾具加這兩則,到期擋下 / 原話空白 / mirror 形狀三格的筆數改由常數推導(原本寫死 10 / 10 / 18,新增通報就假紅)。

## round10(2026-12-03,0.1.0-beta.160:先出遷移,修補層下一版再升)
BL-194 的遷移在 160 落地:升級交易重建時,範本管的安全釘版(`overrides` 與 `npm-runtime-*-patch`)三方對照 —— base 已裝 DS 帶的範本(B)、目標版範本(C)、consumer 現值(X):X = B 改成 C、範本新給的補上、範本不再給且 X = B 的移除、consumer 自己改過或刪過的保留並印 `INFO: security pins:`;修補層釘版只在 C 是 protected base 的 runtime 認證的那一份時才改。改了就以候選同一條 install 指令重算鎖檔,之後才套修補層、跑簽章與差集稽核(`scripts/verify-upgrade-evidence.mjs` `alignTemplateSecurityPins` / `readInstalledTemplatePackageManifest`;判定表與原始碼順序在 `scripts/tests/test-verify-upgrade-evidence.mjs`)。

端到端(真發布版,npm 11.19.0;腳本 `round10/migrate.mjs`,sha256 見文末):consumer 依賴 DS 0.1.0-beta.157、overrides 照 157 範本(glob 14.0.3 / minimatch 11.0.4),另有 consumer 自己的 react 與 `@tanstack/react-virtual` 釘版(後者是當下上游 react-virtual 3.14.32 引用尚未上架的 virtual-core 3.19.17,14:03Z 起 ETARGET,只為裝得起來)。升 158 後:

| 臂 | package.json overrides | 鎖檔 glob / minimatch | npm audit(--audit-level=high) |
|---|---|---|---|
| 有遷移 | glob 14.0.6、minimatch 11.0.9、補 cross-spawn 7.1.2;react / react-virtual 原樣 | 14.0.6 / 11.0.9 | 0 筆 |
| 對照(現行交易,不對齊) | 原樣 14.0.3 / 11.0.4 | 14.0.3 / 11.0.4 | 3 筆(docgen 外掛、glob、minimatch) |

為什麼 160 不同時把修補層升 7.5.24:consumer 升級時跑的是它 protected main 上的程式,159 → 160 由 159 的程式執行,裡面沒有遷移,下游 package.json 會停在 `npm:tar@7.5.22`;160 的 runtime 若只認 7.5.24,合併後 `setup:all` 就是 round6 那句 GOV-NPM-RUNTIME-001。所以順序是:160 出遷移(本段);161 把修補層升 7.5.24,同時接受 7.5.22 為歷史釘版,判定改依「實際裝上的修補層版本」;160 → 161 由 160 的程式執行,base runtime 不認 7.5.24,釘版保留 7.5.22(由 161 接受);161 → 162 起釘版跟著範本升。ph3c 在 160 照舊 accepted-risk(到期 2026-12-16,與其餘 11 則同一天;12-17 起的擋下由 xm6h / 9hmx 決定,它們在 tar 7 沒有修正版,升 7.5.24 不改變這一天)。

## round11(2026-12-05,GHSA-9239:打得到 pacote,user 同意限期接受)
上游 2026-12-05T00:16Z 新發 GHSA-9239-v992-p74f(registry source 1251643,high,tar `<8.0.0`,只在 8.0.0 修):`maxDecompressionRatio` 在 zlib 已把整段解壓輸出放進記憶體**之後**才檢查,zstd(以 4 位元組魔術字自動辨識、不需呼叫端開啟)一個壓縮塊就能展開到標頭宣告的大小。pkg/b160 c3ed2c36d 的 CI 65 個 job 全停在 setup:dependencies;同一天另有 glob GHSA-c6wh 與 minimatch GHSA-3924 兩則(不是 tar,處理寫在 `governance-dependency-bootstrap.mjs` glob / minimatch 兩個分支的註解)。
方法同 round9:照通報原文的 PoC 造封存(一個 ustar 一般檔標頭宣告 N 位元組、本體全 0、zstd 壓縮;副檔名用 .tgz,pacote 只認副檔名、tar 看內容),分兩條路解 —— npm 11.19.0 真正的 `pacote.extract('file:…')`(以 preload 把 `require('tar')` 導到 7.5.19 原裝 / 7.5.22 修補層),與 tar 直接 `x({ file })`(對照組);峰值 RSS 每 5 ms 取樣;另加一份正常小封存當對照組,反向對照 tar 8.1.3 直解。

| 封存(輸入大小) | 經 pacote,7.5.19 | 經 pacote,7.5.22 | 直解 7.5.22 | 直解 8.1.3 |
|---|---|---|---|---|
| 正常小套件(138 B) | 通過,75 MiB | 通過,75 MiB | — | 通過,49 MiB |
| 宣告 256 MiB(8,275 B) | 擋下比例錯誤,**349 MiB** | 擋下比例錯誤,**345 MiB** | 擋下,327 MiB | 擋下,58 MiB |
| 宣告 1 GiB(32,848 B) | — | 擋下比例錯誤,**1,153 MiB** | 擋下,1,125 MiB | 擋下,69 MiB |

判讀:7.x 的比例守門確實會報錯,但報錯之前記憶體已漲到宣告大小,且隨攻擊者宣告的大小線性增加(32 KB 輸入 → 1.1 GB);8.1.3 在同一份封存上只到 69 MiB。→ 經 pacote 打得到,不能 exposure-0。
沒有工程替代路:tar 7.x 最新仍是 7.5.24(2026-11-26,在範圍內);npm 最新 12.2.3 / 11.21.3 仍宣告 tar ^7.5.22(registry 讀回 2026-12-05);tar 8 與 npm 11.19.0 不相容 —— round5 的 8.0.5 之外,這次再以 preload 把 pacote 導到 8.1.3 解正常小封存,同樣 `this.dest.on is not a function`。影響與 xm6h / 9hmx 同類:安裝到被竄改的封存時安裝程序記憶體暴增或崩潰(拒絕服務),不執行程式。
處置:照 `TAR_ADVISORY_DISPOSITIONS` 的規則,accepted-risk 要 user 原話(AI 不得代填)。協調者提案「tar 那則安全公告，同不同意比照前兩次，限期接受到 12/16，到期自動擋下。你回「同意」或「不同意」就好」,user 2026-12-05 回(逐字):「同意」→ 加一列 accepted-risk(source 1251643、high、到期同其餘 12 則 2026-12-16),測試夾具 tar via 補上這一則。到期後閘自動擋;BL-193 每週上游檢查照舊。
判定的兩面對照(`judge.mjs` / `judge-with-9239.mjs`,正式 evaluator、受測 commit 的鎖檔):c3ed2c36d 的程式 + 鎖檔 → 擋在 glob(c6wh 不認得);新程式 + c3ed2c36d 鎖檔 → 擋在 minimatch(根樹 11.0.9 被 3924 打到);新程式 + 新鎖檔 → 只剩 `not-in-allowlist:GHSA-9239`;同一份報告注入一列 9239(佔位原話,只在測試)→ 24 筆全放行;把現在設成 2026-12-17T00:00:01Z → 13 則 accepted-risk-expired。
量具注意(M32):本機以共用的 npm 快取跑稽核,`@npmcli/metavuln-calculator` 讀到舊的計算結果,npm 那筆回 `range=''`、moderate、via 少了 glob / minimatch / tar,tar 那筆 effects 變 [](與 CI 形狀不同);換成全新的空快取目錄才回到 (B) 形狀(high、`*`、14 個名字)。本機判形狀一律用全新快取。

## round12(0.1.0-beta.161:修補層升 7.5.24)
落地(BL-194 第二步):修補層 `npm:tar@7.5.24`(真修 ph3c);7.5.22 是歷史釘版,每一種政策都接受(`scripts/lib/verified-exact-npm-runtime.mjs` `NPM_RUNTIME_SECONDARY_OVERLAY_HISTORICAL_VERSIONS`)。契約依 package.json 宣告的版本選、相容探針比契約版本;tar 逐則判定、差集 slot 都讀已驗安裝 receipt 的 `secondaryVersion`(與磁碟閉包的 npm 內建 tar 那列一致才判)。ph3c 移出 `TAR_ADVISORY_DISPOSITIONS`,同一列(原話、到期日不變)搬到 `TAR_HISTORICAL_OVERLAY_ADVISORY_DISPOSITIONS['7.5.22']`,只給還裝著 7.5.22 的下游。升級交易把歷史釘版當成範本給過的值(`NPM_RUNTIME_HISTORICAL_OVERLAY_PINS`),161 → 162 起跟上範本。對照組 (f) 採「升版時拿掉不再被報出的列」,由 `scripts/tests/test-setup-governance.mjs` 的範圍檢查(PR CI)與 `scripts/gates/static/check-tar-upstream.mjs` 的 `stale-accepted-row`(每週,通報 API 即時範圍)守。

端到端(2026-12-06,治理版 npm 11.19.0;workspace main 74d638e 的 package.json / 鎖檔以 GitHub contents API 唯讀取回;160 程式 = eae97767):

| 量什麼 | 161 程式 | 160 程式(對照) |
|---|---|---|
| 套修補層(`prepareVerifiedExactNpmRuntime`,鎖檔 SHA-512 + 探針) | DS 鎖檔 7.5.24 過;workspace 7.5.22 過;改釘 7.5.21 → GOV-NPM-RUNTIME-001 | DS 161 鎖檔 → GOV-NPM-RUNTIME-001;workspace 過 |
| 釘版對齊(`alignTemplateSecurityPins`) | 161 → 162 形狀:7.5.22 → 7.5.24 | 160 → 161 實際路徑:保留 7.5.22(「does not certify」);161 → 162 形狀:永遠留在 7.5.22(「changed it」) |
| 弱點判定(正式 evaluator、真稽核輸出) | DS 7.5.24 鎖檔 24 筆全放行;workspace + 7.5.22 receipt 24 筆全放行;拿掉歷史列 → 只擋 ph3c;12-16 23:00Z 兩邊放行,12-17 擋 12 / 13 則(workspace 多 ph3c);receipt 7.5.21 → 不判 | — |

DS 7.5.24 鎖檔的真稽核:tar 仍 22 則(npm 內建那份鎖檔記 7.5.19,ph3c / r292 的範圍含它 → 判成修補層已修),本版清單 20 列的範圍全部涵蓋 7.5.24。

12-05 之後的新通報(BL-212 (a),GitHub advisories API 依 published / updated 篩 npm 生態系,對照查詢 12-04 起回 13 則,證明查得到資料):12-05 之後新發只有 GHSA-9239(round11 已處理);12-05 之後更新的另 2 則(n8n、openlearnx)不在 DS / workspace 的依賴樹。DS 6fa5c6ff 與 workspace 74d638e 鎖檔以全新快取 `npm audit --json --package-lock-only`:各 24 筆,通報全部已知。上游(`check-tar-upstream.mjs` 實跑):tar 7.x 最新仍 7.5.24、8.x 最新 8.1.3,npm latest / next-11 仍宣告 `^7.5.22`,限期接受的 12 則修正版都在 8.x。

規格核對補記(2026-12-06,BL-194 必修 1):上表「釘版對齊」只跑了純函式。整條升級交易(`scripts/verify-upgrade-evidence.mjs` `reconstructExpectedUpgrade`)的 runtime 依 protected base 建(下游 7.5.22 → 契約 7.5.22),釘版遷移到 7.5.24 並重算鎖檔之後仍拿它套修補層 → `GOV-NPM-RUNTIME-001:installed npm audit-closure package drifted:node_modules/npm-runtime-tar-patch`(核對者以真 runtime 三面實跑重現:遷移後套用擋、沒遷移過、依遷移後的 package.json 建 runtime 過)。所以上面「161 → 162 起跟上範本」在修之前不成立。修法:`scripts/lib/verified-exact-npm-runtime.mjs` `verifiedRuntimeForInstalledTree` 比遷移後的樹與手上 runtime 的契約身分,不同就依遷移後的樹另建已驗 runtime(npm 本體不准變),交易用它套修補層。兩面對照:`scripts/tests/lib/test-verified-exact-npm-runtime.mjs`「BL-194: after a pin migration …」(base runtime 套遷移後的樹擋、依樹另建的 7.5.24 過、沒遷移沿用;把它改成永遠沿用 → 該格紅)。整條交易(npm 上 160 → 本版候選的升級 dry-run)只在 CI 有網路的 job 跑,待讀回。

## round13(2026-12-06,user 同意延期到 2027-01-13)
提案(協調者,逐字):「我建議:161 把期限延到 2027/1/13(四週)。每週上游檢查照舊,npm 一換 tar 8 就移除;到期一樣自動擋、到時再問你。」提案說的「那 13 則」= `TAR_ADVISORY_DISPOSITIONS` 的 12 列 accepted-risk + `TAR_HISTORICAL_OVERLAY_ADVISORY_DISPOSITIONS['7.5.22']` 的 ph3c。user 2026-12-06 在 DS 161 session 回(逐字,協調者轉達):「我同意「我建議:161 把期限延到 2027/1/13(四週)。」」

落地:這 13 列 `expiresOn` 由 2026-12-16 改 2027-01-13;各列 `userQuote` 與 `quoteSource` 前段(最初接受的原話與出處)不動,延期的原話與提案接在 `quoteSource` 後段(同一句常數 `TAR_ACCEPTED_RISK_EXTENSION_2026_12_06`);exposure-0 列不動。判法不變:今天(UTC)晚於 `expiresOn` 才擋 → 2027-01-13 當天放行、2027-01-14 起擋。每週上游檢查(`check-tar-upstream.mjs`)照舊,提前 7 天警示由常數推導 → 2027-01-06 起紅;它的自測與配對 meta-test 原本寫死 2026-12-09 / 12-08 / 12-17 / 12-03,改成由常數最早到期日推導(對照:舊自測放在新常數上,紅在「離到期 7 天 → 紅:verdict」)。

同族(全 repo grep `2026-12-16`,逐處判):`governance-dependency-bootstrap.mjs` 13 列到期改、前段出處裡的「限期接受到 2026-12-16」是當時提案原文照留;消費端與範本副本(fork managed-files / product-template blobs)由 `governance:generate` 重生;`release-workflow.test.mjs` 對照組 (f) 夾具寫死 2026-12-04 / 12-16 / 12-17 → 改相對現在並以一行 assert 守;發布後對照組 (a) 的 round9 兩列(xm6h / 9hmx)仍在 accepted-risk、到期同步延,不需換列;`test-setup-governance.mjs` 的日期本來就由常數或現在推導,只改註解;0.1.0-beta.158 / 160 的發版說明與本檔舊段落是歷史紀錄,不改。

兩面對照(正式 evaluator,`judge.mjs`;稽核輸出與 round12 同一份:DS 鎖檔維護後 7.5.24、workspace 74d638e + 7.5.22 receipt):

| 對象 | 2026-12-17T00:00:01Z | 2027-01-13T23:00Z | 2027-01-14T00:00:01Z | 延期前的程式(0efb2bfb)於 2026-12-17 |
|---|---|---|---|---|
| DS(修補層 7.5.24) | 放行(24 筆) | 放行 | 擋 12 則 accepted-risk-expired | 擋 12 則 |
| 下游 7.5.22(160 → 161 之後) | 放行(24 筆) | 放行 | 擋 13 則(多 ph3c) | 擋 13 則 |

## round14(2026-12-08,GHSA-5qxq / GHSA-343g:同一個落點換一般檔就打得到 pacote)
上游 2026-12-07T15:34Z 新發 GHSA-5qxq-cgm8-6j7r(registry source 1251785)與 GHSA-343g-5v7x-x325(source 1251786),都是 high、tar `<8.0.0`、只在 8.0.0 修(CWE-400 / 407)。兩則講同一個毛病:`entry.linkpath` 的段數不受 `maxDepth` 限制,非同步解開把它送進 `PathReservations.getDirs()` 平方級展開 → 攔不到的 OOM。5qxq 的示範是 symlink 項目掛 PAX linkpath,343g 是 GNU 'K' 長 linkpath 後接 hardlink 項目。這和 round9 的 xm6h 是同一個落點(該列 mechanism 已寫「PAX linkpath 掛一般檔即可經 pacote 進保留路徑」)。0.1.0-beta.162 PR #190 CI 第 1 輪(run 47969647319,head 9c0b3fa2)84 個 job 有 83 個停在「Install locked dependencies once」:`not-in-allowlist:…GHSA-5qxq-cgm8-6j7r(high <8.0.0); not-in-allowlist:…GHSA-343g-5v7x-x325(high <8.0.0)`(待辦 BL-212)。

方法同 round9 / round11:每份封存的第一個項目是合法的 `package/package.json`,都 gzip、副檔名 .tgz;linkpath = `a/a/…/a` 30,001 段(60,001 位元組)。同一份封存分兩條路解:npm 11.19.0 真正的 `pacote.extract('file:…')`(以 preload 把 `require('tar')` 導到 7.5.22 歷史修補層 / 7.5.24 現行修補層,依賴用 npm 內建那份),與 tar 直接 `x({ file })`。每格一個獨立 node 程序、heap 上限 512 MB,外層 `/usr/bin/time -l` 量峰值 RSS(程序被中止也量得到)。另有正常小套件當對照組,反向對照 tar 8.1.5(目前 8.x 最新)直解。

| 封存(gzip 後大小) | 經 pacote,7.5.22 | 經 pacote,7.5.24 | 直解 7.5.22 | 直解 7.5.24 | 直解 8.1.5 |
|---|---|---|---|---|---|
| 正常小套件(190 B) | 通過,75 MiB | 通過,76 MiB | 通過,51 MiB | 通過,51 MiB | 通過,50 MiB |
| 5qxq 原文:symlink + PAX linkpath(340 B) | 通過,76 MiB(symlink 被略過) | 通過,77 MiB(同左) | OOM 中止(SIGABRT),639 MiB | OOM 中止,643 MiB | 通過,57 MiB |
| 343g 原文:GNU 'K' + hardlink(359 B) | 通過,76 MiB(hardlink 被略過) | 通過,76 MiB(同左) | OOM 中止,648 MiB | OOM 中止,643 MiB | 通過,56 MiB |
| 同落點:一般檔 + PAX linkpath(347 B) | **OOM 中止,687 MiB** | **OOM 中止,671 MiB** | OOM 中止,657 MiB | OOM 中止,645 MiB | 通過,56 MiB |
| 同落點:GNU 'K' + 一般檔(331 B) | **OOM 中止,689 MiB** | **OOM 中止,677 MiB** | OOM 中止,647 MiB | OOM 中止,642 MiB | 通過,57 MiB |

不設 heap 上限(本機預設)再跑經 pacote 的四份惡意封存:原文兩份照樣 76 MiB 通過;一般檔兩份全部 OOM 中止 —— PAX:7.5.22 43.7 秒 / 2,778 MiB、7.5.24 39.5 秒 / 3,014 MiB;GNU 'K':7.5.22 50.8 秒 / 3,787 MiB、7.5.24 54.6 秒 / 4,213 MiB。

判讀:通報原文的示範(symlink / hardlink 項目)經 pacote 打不到 —— pacote 的 filter 對 `/Link$/` 回 false(`pacote/lib/fetcher.js:428`),項目在解析時就被略過,不進保留路徑。但同一個落點換成一般檔帶 linkpath(PAX 與 GNU 'K' 兩種寫法都行),就經 pacote 進了保留路徑,7.5.22 / 7.5.24 都崩潰。比照 98v3(rv-tar3:「Link 類不卡,PAX linkpath 掛在一般檔上會卡」→ accepted-risk)與 xm6h 的判法 → 打得到,不能 exposure-0。
沒有工程替代路:registry 讀回 2026-12-08,tar 7.x 最新仍 7.5.24(在範圍內)、8.x 最新 8.1.5;npm 最新 12.2.3 / next-11 11.21.3 仍宣告 tar `^7.5.22`,pacote 22.0.2 宣告 `^7.4.3`;tar 8 與 npm 11.19.0 不相容(round5 / round11)。影響與 xm6h / 9hmx / 9239 同類:安裝到被竄改的套件封存時,安裝程序記憶體爆掉崩潰(拒絕服務),不執行程式。
處置:照 `TAR_ADVISORY_DISPOSITIONS` 的規則,accepted-risk 要 user 原話(AI 不得代填)。協調者提案「tar 又出了兩則安全公告(跟 12/3 那兩則同一個毛病:遇到被竄改的套件檔,安裝程序會記憶體爆掉當掉,不會執行程式),同不同意比照前幾次,限期接受到 2027/1/13,到期自動擋下。你回「同意」或「不同意」就好」,user 2026-12-08 在 DS 162 session 回(逐字,協調者轉達):「tar 那題目我同意」→ 加兩列 accepted-risk(source 1251785 / 1251786、high、到期同其餘 13 列 2027-01-13),測試夾具 tar via 補上這兩則。到期後閘自動擋;BL-193 每週上游檢查照舊。

判定的兩面對照(`judge.mjs`:正式 evaluator `evaluateVerifiedHighVulnerabilityAudit`,receipt 照實給修補層版本;稽核 = 治理版 npm 11.19.0、全新快取 `npm audit --json --package-lock-only`):

| 鎖檔 | 稽核筆數 | 現行程式(01bac82a,與 161 同) | 同一份報告注入這兩列(佔位原話,只在測試) |
|---|---|---|---|
| DS 01bac82a(修補層 7.5.24) | 24(19 moderate / 5 high),tar 24 則 | 擋:not-in-allowlist 5qxq、343g(與 CI 那句逐字同) | 24 筆全放行 |
| workspace main c5e027a33(DS 161、修補層 7.5.22) | 24,tar 24 則 | 擋:同上 | 24 筆全放行(含歷史列 ph3c) |
| 範本鏡像(範本 package.json,DS 兩個套件換成已發布的 0.1.0-beta.161,全新產生鎖檔) | 1(只剩 tar、22 則、只有修補層節點) | 擋:同上 | 放行 |

依賴檢查只報第一個不認得的;注入這兩列後三份都全放行 → 除了這兩則,沒有別的不認得。
12-06 之後的新通報(GitHub advisories API,npm 生態系;對照查詢 published = 2026-12-05 回 GHSA-9239,證明查得到資料):published ≥ 12-06 共 5 則 —— tar 這兩則,另 whatsapp-api-js、express-restify-mongoose、unzipper;updated ≥ 12-06 另 3 則(node-forge、probe-image-size、@frontmcp/adapters)。這 6 個套件在三份鎖檔都沒有(同一支比對在 DS / workspace 鎖檔找得到 tar,證明比得到)。

## round15(2026-12-22,user 同意延期到 2027-04-13)
題目「安裝工具的安全例外要不要延期」。user 回(逐字,2026-12-22T15:03Z 送出,DS 168 規格 session):

> 「要你決定： 1 題，安裝工具的安全例外要不要延期。其他題目還在等文字。
> • 請你說「可以改」： 2 組新元件。」第一題照你建議，兩組新元件可以改

那時的題目只有引號裡那一句,沒寫日期。同日把日期(2027-04-13,約三個月)與「產品最晚 2027-01-06 要升到這一版,隔天起上一版的安裝會被擋」都寫出來再問,user 2026-12-22 同意到 2027-04-13。每週上游檢查照舊、上游一換就移除。

落地:`TAR_ADVISORY_DISPOSITIONS` 的 14 列 accepted-risk `expiresOn` 由 2027-01-13 改 2027-04-13;`userQuote` 與 `quoteSource` 前段不動,這次的原話接在後段(`TAR_ACCEPTED_RISK_EXTENSION_2026_12_22`,`scripts/lib/governance-dependency-bootstrap.mjs:462`)。判法不變:今天(UTC)晚於 `expiresOn` 才擋。

**歷史列 ph3c(只給還裝著修補層 7.5.22 的產品)不延,照舊 2027-01-13 到期。** 延期的理由是「上游還沒有能用的修正」,ph3c 不成立:7.5.24 已修,升級就是真修。範本與已知的產品都已是 7.5.24。還停在 npm 11.19.0 的舊產品本來就先被 semver 那一列(2027-01-06 到期,BL-591)擋下,多延這一列也裝不起來。
到期日從此有兩個,所以 `check-tar-upstream.mjs` 改成逐個日期提醒並指名是哪幾則;只剩歷史列到期時說「拿掉這幾列」,過期的歷史列不蓋掉本版清單的提醒(自測加兩格)。

還沒有工程替代路:registry 讀回 2026-12-22,tar 7.x 最新仍 7.5.24,npm latest / next-11 仍宣告 tar `^7.5.22`;同日 `npm audit` 回的 tar 通報嚴重度與範圍與清單逐字相同。加一層轉接讓 npm 用 tar 8 的做法可行但沒測完,見待辦 BL-193。

兩面對照(正式 evaluator,`judge.mjs`;2026-12-22 以各自鎖檔實跑 `npm audit --json --package-lock-only`;產品用使用端政策判):

| 對象 | 2027-01-06 | 2027-01-07 | 2027-01-13 | 2027-01-14 | 2027-04-13 | 2027-04-14 | 延期前的程式於 2027-01-14 |
|---|---|---|---|---|---|---|---|
| DS(npm 11.21.3、修補層 7.5.24) | 放行(22 筆) | 放行 | 放行 | 放行 | 放行 | 擋 14 則 accepted-risk-expired | 擋 14 則 |
| 產品,還在 0.1.0-beta.167(npm 11.19.0、7.5.24) | 放行(27 筆) | 擋 1 則:semver rfgr | 擋同左 | 擋同左 | 擋同左 | 擋同左 | 擋同左 |

第二列說明:產品要在 **2027-01-06 前**升到 0.1.0-beta.168(內建 npm 11.21.3),這次延期才用得到;比 tar 原本的 2027-01-13 早一週。

## round16(2026-12-29 起連續新發:都打得到 npm)
上游 2026-12-29 分批把 node-tar 的通報放進資料庫(先兩則,約 20 分鐘後再兩則;四頁都讀過)。前四則範圍都含修補層 7.5.24:

| 通報 | registry source | 嚴重度 / CVSS 4.0 | 範圍 | 修正版 | 內容 |
|---|---|---|---|---|---|
| GHSA-hjrx-998g-jwmr | 1255020 | low 2.0 | `<8.1.1` | 8.1.1 | GNU 稀疏檔標了還有延續區塊時,node-tar 不跳過那一塊,藏在資料裡的表頭被當成另一個檔 |
| GHSA-9pfw-68pj-348w | 1255021 | low 2.0 | `<=8.1.2` | 8.1.3 | PAX 欄位名前面多一個空白時 node-tar 忽略、GNU tar 照用;同一個檔兩邊讀到不同檔名 |
| GHSA-2h56-6pjq-xv8m | 1255028 | low 2.0 | `<=8.1.5` | 8.1.6 | 檢查碼寫滿 8 位數時 node-tar 判成壞表頭,接著把檔案內容當表頭讀 |
| GHSA-5vw7-xqq4-x9hg | 1255029 | moderate 6.8 | `>=7.0.0 <8.1.4` | 8.1.4 | 重新編碼表頭時對路徑深度平方級;通報的入口是 `delete` 與 `create` 的 `@archive` |

四頁都沒有列 7.x 的修正版。安裝步驟停在 `not-in-allowlist:…`,本機以 `npm run setup:dependencies` 重現。

實跑:同一份封存分別由 GNU tar 1.35、npm 11.21.3 內建的 pacote 21.5.2(磁碟上的 tar 是修補層 7.5.24)、直接 `x({ file })` 解開。表內是除了 package.json 以外解出來的檔:

| 封存 | GNU tar 1.35 | 經 pacote(7.5.24) | 直解 7.5.24 | 有修正的 8.x 直解 |
|---|---|---|---|---|
| 對照:正常 PAX path | pax-ok | pax-ok | pax-ok | pax-ok(8.1.3) |
| 對照:稀疏檔、沒有延續區塊 | sp、x | x | x | x(8.1.1) |
| hjrx | sp、x | **smuggled**、x | **smuggled**、x | x(8.1.1) |
| 9pfw | LEADSPACE | **hdrname** | **hdrname** | 拒收(8.1.3) |
| 2h56 | carrier | **hidden** | **hidden** | carrier(8.1.6) |

5vw7:安裝碰不到(同一份封存經 pacote 解開 0.24 秒),`npm diff` 碰得到。libnpmdiff 比對 node_modules 裡的套件時把檔名直接交給 `tar.c`,`@` 開頭的檔名會被當成另一個封存讀進來重新打包。真的 npm 11.21.3 跑 `npm diff`:路徑深 0 層 0.3 秒、16,000 層 4.3 秒;npm 11.19.0 另一人重跑是 0.4 / 4.1 秒。直接用 7.5.24 重新打包 30,000 層是 14.7 秒。安裝、`npm pack` 不受影響;設計系統與範本的流程有沒有人跑 `npm diff`,不影響這裡的分類(清單的定義是 npm 的用法打不到才算 exposure-0)。

判讀:hjrx / 9pfw / 2h56 都經 pacote 走得到,5vw7 經 `npm diff` 走得到,都不能列 exposure-0。前三則的影響限於「拿別的工具檢查過的封存,npm 解出來的內容不一樣」:檔案仍在解開的目錄裡,解開時不執行程式。鎖檔的 SHA-512 擋得下事後被換掉的封存,擋不下登錄處上原本就這樣做的套件。與已限期接受的 p96f 同類。5vw7 只讓那一次 `npm diff` 變慢。

沒有工程替代路:registry 讀回 2026-12-29,tar 7.x 最新仍 7.5.24、8.x 最新 8.2.3;npm latest 12.2.3 與 next-11 11.21.3 仍宣告 tar `^7.5.22`;tar 8 與治理版 npm 不相容(round5 / round11)。

隨後又進稽核的 6 則,也都經安裝走得到:

| 通報 | registry source | 嚴重度 | 範圍 | 修正版(2027-01-02 讀公告頁) | 影響 |
|---|---|---|---|---|---|
| GHSA-5mp5-f8vr-fwgg | 1255070 | moderate | `<=8.0.3` | 8.0.4 | 檔名與別的工具讀到的不同 |
| GHSA-qm2x-gh7j-rqqf | 1255071 | moderate | `<=8.0.2` | 8.0.3 | 解出別的工具看不到的檔 |
| GHSA-8282-h5g3-523j | 1255082 | moderate | `<=8.0.4` | 8.0.5 | 檔名少讀前半段路徑 |
| GHSA-844h-fxvq-x544 | 1255083 | moderate | `<=8.0.4` | 8.0.5 | 檔名與別的工具讀到的不同 |
| GHSA-p4w4-63wp-74wq | 1255085 | moderate | `<=8.0.4` | 8.0.5 | 解出別的工具看不到的檔 |
| GHSA-fv35-hr65-fh5c | 1255091 | moderate | `>=6.1.9 <8.0.0` | 8.0.0 | 很小的封存讓安裝卡住(實測最長 36 秒) |

實跑:fv35 用 npm 11.21.3 內建的 pacote,其餘用 npm 11.19.0 內建的 pacote,磁碟上的 tar 都是 7.5.24;都沒有寫到安裝資料夾外。

處置:清單裡這一輪加的每一列都是 accepted-risk,到期同其餘列 2027-04-13。

使用端政策(`--vulnerability-policy=enforce-consumer-release`,真的安裝):沒有這幾列的程式 → 安裝成功、印 `GOV-CONSUMER-RELEASE-ADVISORY`(發版前的全新安裝格看到它就判紅);每一列都在 → 安裝成功、不印。

user 決定(2026-12-30T00:09:27.041Z,逐字):

> 可以

回覆的題目(逐字):

> **`tar` 那題要更正，還是同樣 11 則：有 2 則剛進公告庫，等級是「中」，我先前寫成「低」。請改回這一題，前面的都不用回。**
>
> 台灣 08:06 起，擋住安裝的從 4 則變成 6 則。這 11 則都實際試過，碰得到我們用的 npm：
>
> | 狀態 | 等級 | 公告 | 遇到被動過手腳的套件時 |
> |---|---|---|---|
> | 現在擋住發版 | 低，3 則 | GHSA-hjrx-998g-jwmr、GHSA-9pfw-68pj-348w、GHSA-2h56-6pjq-xv8m | 裝進來的檔案或檔名，跟掃描工具看到的不一樣 |
> | 現在擋住發版（剛進來） | 中，2 則 | GHSA-5mp5-f8vr-fwgg、GHSA-qm2x-gh7j-rqqf | 同上 |
> | 現在擋住發版 | 中，1 則 | GHSA-5vw7-xqq4-x9hg | 用 `npm diff` 比對它時會卡幾秒、檔案清單不準；安裝不受影響 |
> | 還沒進公告庫，進了會再擋 | 作者標低，公告庫可能標中，3 則 | GHSA-p4w4-63wp-74wq、GHSA-844h-fxvq-x544、GHSA-8282-h5g3-523j | 裝進來的檔案或檔名，跟掃描工具看到的不一樣 |
> | 同上 | 中，1 則 | GHSA-fv35-hr65-fh5c | 安裝卡住，實測約 36 秒 |
> | 同上 | 高，1 則 | GHSA-xv7h-rgq8-7m7v | 安裝程式當掉，要重裝 |
>
> - **影響**：正常套件不受影響。實測都沒有執行外來程式，也沒有寫到安裝資料夾外面。
> - **為什麼不直接修**：我們用的舊版 `tar` 沒有修正版，npm 最新版也還沒換成新版 `tar`。
> - **範圍**：第四列那 3 則，公告庫標成低或中都算在這次裡，因為實測的影響一樣。除此之外等級或範圍有變，或又出現新的，我會另外問你。
>
> **我建議 11 則都接受到 2027-04-13**，跟你先前同意的 14 則同一天到期，過期就自動擋下。
>
> - **只同意現在擋住的 6 則**：這版也能發，但其他 5 則進公告庫後，安裝會再被擋一次。
> - **都不同意**：這版要等 npm 換掉 `tar` 才能發，時間說不準。
>
> 你回覆後大約 1 小時 20 分看得到整輪檢查結果，全過再請你說「發版」。台灣 08:30 前回覆，11:00 前還來得及發完。
>
> 可以讓我把上面 11 則 `tar` 公告都先接受到 2027-04-13，過期就自動擋下嗎？

**作者頁已公布、npm 稽核還沒回的 1 則**,範圍都含 7.5.24、都打得到。上面那次一併問了、同樣到 2027-04-13:進稽核時照報告加列,不必再問;範圍跟下表不同,或等級不同,要再問。p4w4 / 844h / 8282 三則當時作者標 low、題目寫明公告庫標 low 或 moderate 都算在內;2026-12-30 進稽核時都是 moderate、範圍相同,已列在上表。加列時照公告庫實際的等級寫,逐字比對不放寬。

| 通報 | 嚴重度 | 作者頁的範圍 | 影響 |
|---|---|---|---|
| GHSA-xv7h-rgq8-7m7v | high | `>=7.5.17 <8.0.0` | 安裝程序直接結束(接不到的例外),與 wpwg 同類 |

實跑同一種做法,都沒有寫到安裝資料夾外。

作者頁另有的幾則沒有實跑,當時沒有列進清單;後來另外問過,見下面「round17」。

同一批、範圍不含 7.x 而不用列的:GHSA-qxp6-2fh7-hvwj、GHSA-q6pp-gp3x-fc7h、GHSA-h4px-73qx-fmc4、GHSA-4fq2-59rh-c7cw。

## 實跑腳本 sha256(腳本不進 repo)
```
fa67163cb3e8f2324616ff58800714dbf57c1d51549d97cfc37291894e2c3f60  round3/poc.cjs
be348c9f66a8c2dd93ffb437d625fc31ee4f63840d95be3e1dfbb4a494403451  round4/parser-poc.cjs
88abb69dfe1b54a93d82a531e1a15c00329883c5d2d03d3542ebec5ac29c5779  round5/compat805.cjs
0175546e603431ebe3c00fe7a48f7818eb04d9ff01d64e705647bf609c1ca922  round6/contract-check.mjs
1ab4645980f3136cb8a4df685496dfb8a1adff6ffafe4e541dfac1cd3b4fd26f  round8/diff156.mjs
43ffc3603c58d472f2bd66081d222ed817c9c67f8f34dc8a15e4f373bdf50afa  round9/poc.cjs
2b7244cd3116b4c1bd3cda2e2b8b0ec1604545f79634a9156be8525d4ab0e2c0  round9/preload.cjs
76b5ed133cfa8437f1aef550a3408659ca8c504be90b18062223b84174677787  round9/judge.mjs
1ac035ae57e1c9ac113087b0cfe78cd62e7a9ffa5d713e8e3606648e0edf68ee  round10/migrate.mjs
8ffde1728d58c2cd3c91a8078ad8cef339b3af4ee60b702b93112103f2314bcb  round11/build-9239.cjs
bfca6c719945230397b45bd7d0ee7708001717e13af45b98cf1719e9c5a312f5  round11/preload-tar.cjs
f8a6ce75c72b6a2fc1ec0232a09910336165ee7d8ed580101b7c2207cbcc09db  round11/pacote-extract.cjs
515d95daaf4c7b7cc7104f5d7602fa2d248a80642b0d236ca5435df883a5edef  round11/tar-direct.cjs
741da8327f7b6d584c046dc4dd8f3fe377ca687c9d0eb585b61ee6f6408255e1  round11/audit.sh
18a5b68675230fb4632c341f99141100022dfbde91694a1cfff97bee7d86e83a  round11/judge.mjs
792d6cbddf0f076ebf3de3b2c5640da496400135da85d3bd027aa7e4b6578847  round11/judge-with-9239.mjs
79e00d4a34f41e4e70b08310bdad0073f629bb5343514b18546398b3abb64ab4  round12/materialize.mjs
1dd127b9a212dff5b949c68c1461d9699328fc37cbb58703124413447fbf1c32  round12/align.mjs
97b0a6c16d91c2cd9cc44b6b2d02c07d7900d59435431cd7cbceca0716db2b12  round12/judge.mjs
83a39f6ece17ab31ccfa3caa1a01d22229274a4321ca6827b3d0ef1450e10dfe  round12/q.sh
48bc189c52a232e6e5273408aad0518d4222dd29296dd8bcf6eca7e733e54a60  round12/ws.sh
8593a6cfb76233ec50342a543757a77d82c31fd251a9794e6b85378f122fa5a2  round14/build-archives.cjs
a2a0b5196aecd9fd2065014b2bafad278d6eb810e5cae6d6bcb22b459892c07c  round14/run-matrix.mjs
1d92535cf54ba970d06d1f80a67f1bc91fa3ad7fe37e42331ba72b349bedbbfa  round14/judge.mjs
ab742bbe63472ccff18e7d23a43429447606c32d28dc355e0bb90cc1772c0842  round14/list.cjs
f4ae44743bead0299e16dffc1ca7cfe596c5b0f4dd817b3abb75c69da67fd31d  round15/judge.mjs
4a86cb413b070a9f4a17f397c7c5229ba916c49e436b9923c6ec402d4dab4807  round16/build.py
2e0c9fdc4b0a192ff6efe2a3b52346c209dceb9fa2ae0df2f6292e8134964023  round16/build2.py
c69cc14f2786c87bfe0aafbfa657b85b1a4fe6212665d785ed775ef5610dedc4  round16/build4.py
b2e48355a737e53305f4e514a55067e53331fec9821c6ea504c53e16921ea726  round16/run.cjs
db862c2835239ed12c345f68ca7f5759ad6a132b25613039c16607b7fcbbfda3  round16/enc.cjs
```
round14 的 preload / pacote 解開 / tar 直解三支與 round11 的 `preload-tar.cjs` / `pacote-extract.cjs` / `tar-direct.cjs` 逐位元組相同(sha256 同上)。

## round17(2026-12-30 新發一則:沒有實跑)

| 通報 | registry source | 嚴重度 / CVSS 3.1 | 範圍 | 通報標題(原文) |
|---|---|---|---|---|
| GHSA-q375-c72j-q2hj | 1255163 | low 2.5 | `<=8.2.0` | node-tar: Windows Drive Root Bypasses preservePaths False in PackBase.#finish() via Post-Strip winchars.decode() |

2026-12-30T03:02Z 起公告庫開始回這一則,範圍含修補層 7.5.24。它不在 round16 那次問的 11 則裡,另外問;同一次也問了作者頁已公布、公告庫還沒回的三則。

**沒有實跑,打不打得到不知道。** 不列 exposure-0;照打得到處理,列 accepted-risk,到期同其餘列 2027-04-13。

**還沒回的三則**,同樣沒有實跑、同樣到 2027-04-13:進公告庫時等級與範圍都相同才照這次加列;有一項不同要再問。

| 通報 | 嚴重度 | 範圍 |
|---|---|---|
| GHSA-xgqw-r6hj-48hf | moderate | `>=7.5.22 <8.0.0` |
| GHSA-wq85-w9p7-pgrm | moderate | `>=7.5.5 <8.0.0` |
| GHSA-276f-qhr9-5cp8 | moderate | `>=7.5.5 <8.0.0` |

問題全文:

> **合併先停下來了，12:00 前發布趕不上，新的估計是台灣 13:30 前。** 你在 11:30 前回覆就趕得上，再晚就順延。
>
> 設計系統最後一輪在 10:59 全部通過，但 11:02 又有一則新的 `tar`（npm 用來打包、解壓的套件）漏洞公告上架，不在你同意過的 11 則裡。我用我們的檢查程式確認過，只有它會被擋。現在合併的話，安裝步驟會是紅的。
>
> 我也看完作者公布的全部 62 則，除了你同意過的，還有 3 則也影響我們用的版本，只是還沒上架。這次一起問，免得之後又停一次：
>
> | 公告 | 等級 | 受影響版本 | 什麼時候會碰到 | 現況 |
> |---|---|---|---|---|
> | GHSA-q375-c72j-q2hj | 低 | `<=8.2.0` | 在 Windows 上打包檔案 | 已上架，現在會擋 |
> | GHSA-xgqw-r6hj-48hf | 中 | `>=7.5.22 <8.0.0` | 把別的封存檔重新打包 | 還沒上架 |
> | GHSA-wq85-w9p7-pgrm | 中 | `>=7.5.5 <8.0.0` | 解開含有連結的封存檔 | 還沒上架 |
> | GHSA-276f-qhr9-5cp8 | 中 | `>=7.5.5 <8.0.0` | 解開含有連結的封存檔 | 還沒上架 |
>
> - **跟上次不同**：這 4 則都沒有實際試過，我不知道我們會不會受影響。
> - **為什麼不直接修**：修正只在 8.x，目前的 npm 還不能換用。
> - **我的建議**：4 則都接受，跟之前的同一天到期。等級或範圍有變，或又有新的，我會另外問你。
> - **不同意的話**：這版要等 npm 換掉舊的 `tar` 才能發，時間說不準。
>
> 你同意後，我會補上這一則，再重跑一次整輪，約 1 小時。畫面和元件都不變，所以不用再說一次「發版」。補丁已經請人先備好，只差你的回覆。
>
> 可以讓我把上面這 4 則 `tar` 公告都先接受到 2027-04-13，過期就自動擋下嗎？

user 回覆(2026-12-30T03:11:07.100Z,該則開頭的回答;其後是對發版流程的意見):

> 可以
