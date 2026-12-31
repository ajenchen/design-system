<!-- Authority/status: governance/planning/registry.json -->
# npm 內建套件的通報:逐則認列的經過與證據(2026-08-04 至 2026-12-22)

判法與認列清單住 `scripts/lib/governance-dependency-bootstrap.mjs`(`NPM_BUNDLED_TRIAGED_FINDINGS`、`NPM_METAVULNERABILITY_VIA_CEILING`、`assertRemediatedFinding`)。
本檔收的是那支程式註解裡只剩經過的部分,2026-12-22 逐字搬來;文中說的「逐字比整組 / 形狀漂移就擋 / 少一則也擋」是當時的判法,現行判法見下一段。tar 與 semver 的逐則證據另有檔:`2026-12-02-tar-advisories-evidence.md`、`2026-12-16-semver-advisory-evidence.md`。

## 2026-12-22 改成「認列清單 = 上限」

- 起因:上游 2026-12-21 撤回 glob 的 GHSA-c6wh-w8c3-cv3g。已發布的 0.1.0-beta.167 逐字比整組通報,少一則就對不上 → 產品 repo 全新 `setup:all` 失敗、相依資料夾被移除、雲端 session 開不起來(實際形狀 `range=9.0.0 - 14.0.5 … via=GHSA-3g3m|GHSA-qxr8|minimatch`,認列的是三則)。同一天 GHSA-9239-v992-p74f 只換了 npm 內部紀錄號(1251643 → 1253684),main 的三支排程也停在同一步(run 50777519644 / 50771629038 / 50758824716)。
- 現行判法:每一則通報仍逐欄相同(網址、嚴重度、範圍)、節點仍只准 npm 內建那一份;回來的是認列過那組的任一子集就放行。多一則、換節點、任一則內容變了、嚴重度比它自己的通報高,照擋。整筆發現的 range 由這些通報算出,不另外釘。npm 那筆的 via 名單同一條。
- 為什麼「via 與 effects 對不上」仍擋、又不會誤擋撤回:npm 的 `@npmcli/arborist/lib/vuln.js` `addVia` 一次寫兩邊(`this.via.add(v)`、`v.effects.add(this)`),`audit-report.js` 在算完之後才統一建立這組關係,所以上游撤回任何一則之後兩邊仍一致;對不上代表報告不完整。
- 原本「只經 tar 受影響時,下一個 patch 版不得在範圍內」一條退役:其餘通報撤回後,npm 那筆就是只經 tar、範圍一路開到最新版(沒有任何 npm 帶 tar 8),這一條會把撤回擋下來;tar 的每一則另由 tar 分支逐則判。
- 實跑(2026-12-22T01:40Z,治理版 npm 11.21.3、全新快取、正式 argv 對本 repo 鎖檔):glob 回兩則 + 經 minimatch、range `9.0.0 - 14.0.5`;minimatch 回兩則;npm 內建的 brace-expansion 5.0.12、ip-address 10.7.5、undici 6.29.1、http-cache-semantics 4.3.0、postcss-selector-parser 7.1.6、semver 7.8.6 都已在修正版,報告裡沒有它們 —— 這六個的認列只服務仍裝著 11.19.0 的使用端。

## promzard GHSA-fc4x-77cm-c82f(2026-12-22 認列,exposure-0)

- 通報:high、CWE-94、範圍 `<=4.0.0`(4.0.0 是最新版,2026-05-18 發布)= 沒有修正版,換 npm 版本也沒用。registry 紀錄號 1253802,標題 `promzard context property names allow JavaScript code injection`。實際形狀:promzard `range=*`、影響 init-package-json;init-package-json `range=*`、只經 promzard、影響 npm;npm `range=>=1.1.70`、經由多了 init-package-json。它讓設計系統 CI 整輪停在安裝步驟(run 50945770659)。
- 為什麼是名字的問題:promzard 用 `(function(${Object.keys(ctx).join(', ')}) {…})` 組出程式再執行,呼叫端把外來字串當**屬性名**傳進 context 才會執行到外來程式。
- 誰會走到:npm 11.19.0 與 11.21.3 都內建 promzard 3.0.1、init-package-json 8.2.5(兩版內容逐檔相同);npm 的 `lib` 只有 `lib/commands/init.js` 載入 init-package-json(設定說明檔另有一句文字提到它的網址)。init-package-json 傳的 context 是寫死的屬性名。
- 實跑(2026-12-22T01:47Z,Linux、Node 24.14.0,兩個 npm 版本各一輪;以 `--require` 記錄 `Module._load` 與 `vm.runInThisContext` 收到的參數名;專案的 package.json 帶會注入的欄位名與 config 名):

| 指令 | 載入 promzard / init-package-json | 注入的程式跑了嗎 |
|---|---|---|
| `install --ignore-scripts`、`ci --ignore-scripts`、`audit --json --package-lock-only`、`audit signatures`、`pack --dry-run`、`publish --dry-run`、`sbom --package-lock-only`、`view`、`ls` | 沒有 | 沒有 |
| `init -y` | 有;參數名固定是 `yes, config, filename, dirname, basename, package, prompt, __filename, __dirname, __basename, module, require, exports` | 沒有(資料夾名稱換成注入字串也一樣) |
| 對照組:直接呼叫 promzard,context 的屬性名是 `a){}(__w())),(function(b` | — | **有**(同一呼叫換成一般屬性名 → 沒有) |

- 我們的用法:全庫(含範本、使用端腳本、文件、workflow)搜 `npm init` / `npm create` / `npx create-*` 與陣列寫法,只有 `scripts/gates/static/dogfood-prepublish-verify.mjs` 一處跑 `npm init -y`(同一種寫法搜 `ci` / `pack` 找得到 469 處 = 搜法沒壞)。那一處只是要一個空的 package.json,同一個 commit 改成直接寫檔,之後沒有任何地方跑它。
- 結論:打不到,列 exposure-0(工程判定)。只認 npm 內建那一份;專案自己的相依出現 promzard、範圍或嚴重度改變,照擋。上游出修正版、npm 帶上之後這一列就不再被報出。

## postcss-selector-parser GHSA-67xj-gfww-g738(2026-12-22 認列,exposure-0)

- 通報:moderate、CVE-2026-144684、CWE-407 / CWE-1333,標題 `Quadratic complexity in selector parsing allows CPU exhaustion`;範圍 `>=7.0.0 <7.1.8` 與 6.x 線 `<6.1.6`,修在 7.1.8 / 6.1.6。registry 紀錄號 1254466。GitHub 頁面寫 2026-11-08 公布、2026-12-22 更新;npm registry 的稽核端點 2026-12-22T20:29Z 起開始回這一則(同一時間三次查詢,一次還是空的 = 各節點還沒同步),設計系統 CI 之後開始的 job 全部停在安裝步驟(run 51159616694)。
- 為什麼不能換成修正版:npm 11.21.3(最新的 11.x)與 12.2.3(最新版)內建的都是 7.1.6,都在範圍內;npm 內建的套件不受專案的 overrides 管。
- 誰會走到:npm 內只有 `@npmcli/query` 載入它,`@npmcli/arborist/lib/query-selector-all.js` 再載入 `@npmcli/query`,所以多數指令會**載入**它;真的拿字串去解析的只有 `npm query` 與 `npm sbom`。
- 實跑(2026-12-22T20:44Z,Linux、Node 24.14.0,npm 11.19.0 與 11.21.3 各一輪;以 `--require` 包住它的 `processor` 每個入口、記錄收到的字串;專案的 config 名與 keywords 帶長串選擇器樣子的字):

| 指令 | 解析了選擇器嗎 |
|---|---|
| `install --ignore-scripts`、`ci --ignore-scripts`、`audit --json --package-lock-only`、`audit signatures`、`pack --dry-run`、`publish --dry-run`、`ls` | 沒有(只載入) |
| `view` | 沒有(連載入都沒有) |
| `sbom --package-lock-only` | 有,固定字串 `:root,:root *,:extraneous`(25 字) |
| `sbom --workspaces --package-lock-only`(發版唯一的用法,argv 鎖在 `scripts/tools/run-verified-npm.mjs`) | 有,由 npm 依我們自己的 workspace 資料夾名稱組出;本 repo 實跑是 123 字 |
| 對照組:`query '.workspace'` | 有,就是傳進去的字串 |

- 量得到慢的對照組(同一台、同一個 Node):7.1.6 解析 `/**/ ` 重複 4000 / 8000 / 16000 次(2 / 4 / 8 萬字)是 39 / 60 / 342 毫秒,7.1.8 是 11 / 19 / 10 毫秒;我們的 123 字兩版都是 1.3 毫秒。
- 結論:外來的字串進不到解析器,打不到,列 exposure-0(工程判定)。只認 npm 內建那一份;專案自己的相依出現它、範圍或嚴重度改變,照擋。npm 帶上 7.1.8 以後這一列就不再被報出。

## 2026-12-22 消費端政策補上「中間那一層」

- 政策(user 2026-12-16 採甲)是「發版後才公布、使用端自己處理不了的新通報只提醒」。原本的判式只認「自己帶新通報」的發現與 npm 那一筆;新通報打在 npm 內建樹更裡面一層時,夾在中間的套件(自己沒有通報,例:init-package-json)判不到新的一則 → 使用端照樣被擋。promzard 對沒認列它的版本就是這個形狀;2026-12-22 產品端用 0.1.0-beta.168 候選實跑 `setup:all` 就停在 init-package-json。
- 改成沿經由往外連:一路找得到新一則就跟著提醒,找不到照擋;已認列的通報被改了、出了 npm 樹、critical、已到期的,照擋不變。
- 同一份真實報告(22 筆發現)兩面實跑:本版認列後,設計系統與使用端都通過;拿掉 promzard 兩列重現「發版時還沒認列」,設計系統照擋、使用端放行並提醒 init-package-json / npm / promzard。

## brace-expansion
Exactly the advisory set the registry serves today for the copy bundled inside npm 11.19.0.
The disk copy is replaced with the fixed 5.0.12 by the security overlay; npm audit reads the
LOCK, which still records the bundled 5.0.7, so the finding itself never disappears — it is
acknowledged here in exact shape and any drift (another advisory, a new node) fails closed.
2026-08-04: GHSA-rgw5-rvv9-x895 landed (<5.0.9); overlay bumped 5.0.8 → 5.0.9 the same day.
2026-09-30: upstream published GHSA-6j4f-fj2g-mc7p (high, <5.0.10), GHSA-qhr7-859c-m2p7 (high, <5.0.11)
and GHSA-q2hr-2g5m-vwhr (moderate, <5.0.12) at 2026-09-29T23:44Z. The 5.0.9 overlay AND the hoisted
top-level copy were inside the new ranges, so this is a real remediation, not an acknowledgement:
overlay + hoisted copy → 5.0.12 (published 2026-09-14). After the bump the only node left in the finding
is npm's bundled copy that the overlay replaces on disk; minimatch is no longer an effect.

## ip-address
Bundled inside npm 11.19.0 and NOT yet overlaid — unlike brace-expansion/tar, the disk copy
is still the vulnerable version. Acknowledged in exact shape only because no 11.x npm ships a
fix and the overlay machinery has no third slot yet; the fixed 10.4.0 exists, and extending
the overlay (or moving to npm 12) is tracked in the cloud-compat baton as the next branch.
DoS-class parsing advisories in dev-only npm CLI internals; nothing ships to production from
this tree. Any drift — a sixth advisory, a new node, a severity change — fails closed here.
2026-09-29(待辦總帳 OE15):上游 2026-09-28 又發兩則 moderate(GHSA-rpw4-54j3-4h4q `Address6.isLinkLocal()`
誤認 fe80::/64、GHSA-2vr4-cq9g-pvrc 沒有分類器認得 NAT64 64:ff9b::/96;都修在 10.5.1),finding.range 隨之
從 <=10.3.0 變成 <=10.5.0、via 從 3 則變 5 則 —— 這道 exact-shape 認列當場把 CI 每個 job 都擋在
「Install locked dependencies once」(這正是 OE6「新弱點通報會卡住所有 PR」的形狀)。bundled 的仍是 10.2.0、
npm 11.x 仍沒有帶 10.5.1 的版本,曝險與 08-03 那三則同類(dev-only CLI 內部的位址解析),所以只把新形狀認列進來;
註:consumer 的同步永遠跑自己 protected main 上的這份腳本,新認列要靠受管檔案更新才會抵達 consumer。
2026-09-30:上游 2026-09-29T23:46Z 再發兩則 moderate(GHSA-j6r3-76f7-8jcv isInSubnet 跨位址族比較、
GHSA-h3mg-xc3c-68pw Address6 解析診斷字串無長度上限;都修在 10.7.1),range 從 <=10.5.0 變 <=10.7.0、
via 從 5 則變 7 則。bundled 仍是 10.2.0、npm 11.x 仍無帶修正版的 release、修補層沒有這個 slot,
曝險同類(dev-only CLI 內部的位址解析),照同一套只認列新形狀;舊的 5 則形狀由對照組判漂移。
2026-10-27:上游 2026-10-22T16:19Z 再發 GHSA-rxp7-6hxx-x8q5(moderate,Address6 比對 zone identifier 是平方時間,
<=10.7.3,修在 10.7.4),range 從 <=10.7.0 變 <=10.7.3、via 從 7 則變 8 則 —— PR #169 的 CI(10-22 之後每一輪)會死在
「Install locked dependencies once」。bundled 仍是 10.2.0;npm 最新的 11.21.1 / 12.2.1 內建 10.7.2,仍在範圍。
npm 內唯一用到 ip-address 的是 socks(@npmcli/agent 的 proxy.js 只在設定 socks 代理時才走到);本檔的 npm 執行
只會帶到 http: / https: 的代理(2026-11-26 起轉送不帶帳密的 HTTPS_PROXY,scheme 不是 http(s) 一律剝除,
見 verified-exact-npm-runtime.mjs「代理轉送」;user/global npmrc 只寫 registry 等四行),socks 走不到。照舊只認列新形狀。

## undici
Same situation as ip-address: bundled in npm 11.19.0, no overlay slot yet, fixed 6.28.0
exists. Tracked in the cloud-compat baton; exact-shape acknowledgment, drift fails closed.
2026-09-29(待辦總帳 OE15):上游 2026-09-28 再發 GHSA-3wwx-pv8p-q78v(moderate,DoS via unhandled error,
>=6.25.0 <6.28.1,修在 6.28.1),finding.range 從 <=6.27.0 變 <=6.28.0、via 從 3 則變 4 則 —— 與 ip-address 同一天
同一種形狀,同樣只把新形狀認列進來(bundled 的 undici 仍是舊版、npm 11.x 沒有帶修正版的 release)。
2026-09-30:上游 2026-09-29T18:21Z 又發兩則(GHSA-rfgv-xxqx-mfg5 **high**,DoS via unrequested WebSocket
subprotocol,>=6.7.0 <6.28.1;GHSA-r53p-7pc4-xj5r low,downstream response splitting via retry interceptor,
<6.28.1;都修在 6.28.1),finding.severity 隨之從 moderate 變 high、via 從 4 則變 6 則,range 不變 ——
#167 合併進 main 的那一輪(2eb5b433)16 個 job 全死在「Install locked dependencies once」,發布被 fail closed 擋下。
曝險不變:bundled 6.27.0 只被 npm CLI 內部用、不進產品;仍只認列 exact shape,下一則再發照樣紅。
根治(換到帶 undici ≥6.28.1 / ip-address ≥10.5.1 的 npm runtime,或給 overlay 加第三、四個 slot)在 cloud-compat baton。
2026-10-06 同類再加兩筆(http-cache-semantics、postcss-selector-parser,見下方兩段),處置同 OE15:認列即緩解。
2026-10-27:上游 2026-10-23T22:13Z / 22:14Z 再發兩則(GHSA-4qv8-2p9j-2685 moderate,EventSource 解析器記憶體無上限,
>=6.5.0 <6.29.1;GHSA-xjj6-f33q-929c **high**,過多 content-encoding 觸發未處理錯誤,>=6.23.0 <6.29.1;都修在 6.29.1),
range 從 <=6.28.0 變 <=6.29.0、via 從 6 則變 8 則,severity 仍 high。bundled 仍是 6.27.0;npm 最新的 11.21.1 / 12.2.1
內建 6.29.0,仍在範圍。npm 內唯一 require('undici') 的是 node-gyp/lib/download.js(編原生模組時下載 Node 標頭檔),
而我們的 npm 一律 ignore-scripts=true(.npmrc + 隔離 npmrc + NPM_CONFIG_IGNORE_SCRIPTS),node-gyp 不會被叫起。
(同日查:npm 11.21.1 / 12.2.1 內建的 http-cache-semantics 4.3.0、postcss-selector-parser 7.1.6、tar 7.5.22、
  brace-expansion 5.0.12 都已在修正版 —— 換 runtime 可一次清掉那四筆;undici / ip-address 兩筆仍要等上游 npm。)
2026-10-28:上游 2026-10-27T19:02Z 一次再發三則(GHSA-9fm3-97px-rjf6 moderate,WebSocket 客戶端自動回 PONG 不理背壓、
記憶體無上限,>=5.15.0 <6.29.1;GHSA-qrxm-fqhp-jwvm **high**,TLS 1.2 重新協商換成不符主機名的憑證時 assert 讓程序崩潰,
>=4.2.1 <6.29.1;GHSA-2m5v-pch6-74hx **high**,Agent 用 JSON 深拷貝選項、丟掉 tls.checkServerIdentity 回呼,>=4.0.0 <6.29.1;
都修在 6.29.1),range 仍 <=6.29.0、via 從 8 則變 11 則、severity 仍 high —— PR #169 82490733 那一輪 CI 每個 job 都死在
「Install locked dependencies once」(7c9a2a88 那輪 08:49Z 還綠)。bundled 仍是 6.27.0;npm 內唯一 require('undici') 的仍只有
node-gyp/lib/download.js,我們的 npm 一律 ignore-scripts=true,node-gyp 不會被叫起 —— 三則都要 undici 真的發出連線(Agent / TLS /
WebSocket)才觸發,曝險與前幾則同類;照舊只認列新形狀,10-27 的八則形狀由對照組判漂移。

## http-cache-semantics
2026-10-06 認列(PR #169 head 849d8667 每個 job 紅在「Install locked dependencies once」;10-01 的 7065fd49 那輪還綠):
GHSA-ch52-4w7c-c8xp(high,<=4.2.0,max-stale 讓**共用快取**把別的使用者被刻意歸零的回應交出去)。與 ip-address / undici
同一種處境:只存在於 npm 11.19.0 內建的 4.2.0;npm 最新的 11.21.0 與 12.2.0 內建的仍是 4.2.0;修補層沒有這個 slot。
曝險:npm 只經 make-fetch-happen 用它管自己的本機快取,而 make-fetch-happen 以 `shared: false`(私有快取)建 policy
(npm/node_modules/make-fetch-happen/lib/cache/policy.js);我們的 npm 執行不帶任何憑證(憑證變數全剝除、always-auth=false),
CI 每個 job 都是全新 HOME —— 不存在「別的使用者的回應」可被交出。dev-only CLI 內部,不進產品。
只認列 exact shape(一則、<=4.2.0、只在 npm 內建的那一份節點);再多一則、換節點、換範圍都 fail closed。

## postcss-selector-parser
2026-10-06(同一輪):GHSA-rj75-hqrm-r3gf(moderate,<7.1.6,扁平選擇器 `.a.a.a…` 解析是平方時間,CPU 耗盡)。
只存在於 npm 11.19.0 內建的 7.1.4(修在 7.1.6;npm 最新的 11.21.0 與 12.2.0 內建的仍是 7.1.4);修補層沒有這個 slot。
曝險:npm 只在 `npm query` / `npm sbom` 經 @npmcli/query 解析選擇器。我們唯一會跑到的是發版的
`npm sbom --workspaces --package-lock-only --sbom-format=cyclonedx`(scripts/tools/run-verified-npm.mjs 鎖死 argv),
選擇器由 npm 依我們自己的 workspace 名稱在內部組出(npm/lib/commands/sbom.js #buildSelector),沒有外部輸入。
通報原文明說「Ordinary build-time use on trusted sources is not affected」。dev-only CLI 內部,不進產品。
只認列 exact shape;再多一則、換節點、換範圍、嚴重度改變都 fail closed。
2026-10-27:上游 2026-10-26T14:07Z 改版同一則通報(加列 6.x 線 <6.1.5),registry 隨之換號 1241232 → 1243380、
這一則對 7.x 的範圍改寫成 >=7.0.0 <7.1.6、finding.range 從 <7.1.6 變 7.0.0 - 7.1.5;內容與曝險不變(bundled 仍是 7.1.4)。
舊形狀由對照組判漂移。

## minimatch
2026-11-05:見 NPM_BUNDLED_GLOB_ADVISORY_CLOSURE 上方說明。只認列 npm 內建那一份(根樹那份已真升到 11.0.31);
根樹再出現 minimatch 節點(overrides 被拿掉、某個相依改釘)= 專案自己的相依又受影響 → 必紅。
2026-12-05:上游 2026-12-04T21:52Z 發 GHSA-3924-r96c-gp9w(low,>=11.0.6 <=11.0.9,修正 11.0.10,registry source 1251593,
`__proto__` 選項污染 minimatch 共用快取)打到根樹的 11.0.9 → 這筆多出根樹節點、本分支擋下(這道閘當場抓到,不認列):
根與範本 overrides 真升 11.0.10(glob 14.0.6 要 ^11.0.5)。內建 10.2.5 不在範圍,via 照舊兩則。
2026-12-30:上游發 GHSA-p9q2-3w37-w9wr(moderate,>=11.0.0 <11.0.25,修正 11.0.25,registry source 1255162,
合併規則列時重算鍵值,編譯時間超線性)打到根樹的 11.0.10 → `setup:dependencies` 停在 @eslint/config-array(經 minimatch),不認列:
根與範本 overrides 真升 11.0.25,相依跟著要 brace-expansion ^5.1.6、@isaacs/nonrecursive-glob-match ^1.1.13。內建 10.2.5 不在範圍,via 照舊兩則。
2026-12-30:根與範本樹的 glob 14.0.6 落在 GHSA-c2rc-mfgr-7g6v(>=14.0.0 <14.0.9)與 GHSA-hp5p-9wvv-f553(>=14.0.6 <14.0.8)→ 不認列,overrides 真升 14.0.9;
同一次根鎖檔的 js-yaml 4.3.2 → 4.3.3(GHSA-2xrw-5p2q-h55j)、ws 8.23.1 → 8.23.2(GHSA-rx28-c24h-x234)。同日上游再發 GHSA-ph72-6qx5-m2gq(moderate,>=10.4.0 <=15.0.4,registry source 1255212),14.0.9 也中 → 根與範本 overrides 改真升 glob 15.0.5
(path-scurry 跟著到 4.1.2)。
npm 內建的 glob 13.0.6 也中這一則,沒有可升的修正版(同 c6wh 的做法認列,只認 npm 內建那一份節點)。曝險查法(npm 11.19.0 與 11.21.3 各一份):
公告條件是呼叫端帶 `includeChildMatches: false`;內建樹裡 import glob 的只有 5 支(cacache `lib/util/glob.js`、`@npmcli/package-json`
`lib/normalize.js`、`@npmcli/map-workspaces` `lib/index.js`、`lib/commands/help.js`、`lib/commands/help-search.js`),
`grep -r includeChildMatches` 除 glob 自己外沒有任何命中 → 條件不成立。
範圍蓋到整個 glob 13,經 glob 受影響的內建套件因此多出 12 個只有名字經由的項目,一併列入准許名單。
2026-12-31:上游再發 GHSA-w4g8-mp59-hhc3(glob,low,>=9.2.0 <15.0.14,registry source 1255221)與 ws 兩則 high(GHSA-8862-65x6-997w、GHSA-25qv-j4h4-x525,
>=8.0.0 <8.23.4)→ 根與範本 overrides 真升 glob 15.0.20、minimatch 11.0.31(glob 要 ^11.0.31),path-scurry 跟著 4.1.8;根鎖檔 ws 8.23.4(範本鎖檔早就是)。
範本相依鎖只換這三個套件的條目:整份重解會連產品用的元件套件一起換到沒測過的新版。
npm 內建的 glob 13.0.6 認列這一則。公告的條件是呼叫端給 `ignore`,真的繞得過的是自己寫的物件(帶 `childrenIgnored`);給字串樣式時結果照樣濾掉,只多讀幾個資料夾。
查法(npm 11.21.3):5 支用到 glob 的檔裡只有 `@npmcli/map-workspaces` 給 `ignore`,給的是字串陣列;全樹除 glob 自己外沒有 `childrenIgnored` → 條件不成立。
2026-12-02:上游 2026-12-01T18:06Z 發 GHSA-c859-jr93-m5j4(minimatch,moderate,>=7.4.0 <=11.0.7,修正 11.0.8):
`minimatch.escape()` 的輸出比對到的比字面多或少(開頭 ! / #、跳脫的反斜線遇到大括號展開、windowsPathsNoEscape + magicalBraces)。
根樹 minimatch 已是 11.0.9(package-lock.json `node_modules/minimatch`,≥ 修正版)→ 不認列;只剩 npm 11.19.0 內建的 10.2.5。
曝險 = 0:這則只在呼叫 `escape()` 時成立,而 npm 內建樹裡 import minimatch / glob 的 11 支檔(npm lib 的 get-workspaces / help / help-search、
libnpmdiff untar、@tufjs/models role、ignore-walk、cacache util/glob、@npmcli/arborist release-age-exclude 與 query-selector-all、
@npmcli/package-json normalize、@npmcli/map-workspaces)一處都沒有出現 `escape` 這個字(協調者 2026-12-02 逐檔 grep,
先用含 `{ escape }` 與 `minimatch.escape(` 的對照檔證明同一條 grep 抓得到)。順序 = CI 的 npm audit 回傳順序(g3hv、c859)。
DS PR #185 f19471fe 每個 job 在 setup:dependencies 停下的那一句:range=7.0.0 - 11.0.7、via=GHSA-g3hv|GHSA-c859。

## glob
2026-11-05:同上;npm 內建的 glob 13.0.6 自己有通報,另外經內建 minimatch 受影響(via 多一個名字)。
2026-12-01:自己的通報 = GHSA-3g3m 改版後含 13.0.6 的那一段 + 新發的 GHSA-qxr8(見常數上方說明),順序 = npm audit 回傳順序。
根樹再出現 glob 節點(overrides 被拿掉、14.0.6 以下;現在釘 15.0.20)= 專案自己的相依受影響 → nodes 不符,必紅。
2026-12-05(DS 0.1.0-beta.160 pkg/b160 c3ed2c36d 的 CI 65 個 job 全停在 setup:dependencies):上游 2026-12-04T21:47Z 新發
GHSA-c6wh-w8c3-cv3g(glob,moderate,<=14.0.5,只修在 14.0.6,registry source 1251594):`root` / `cwd` 路徑含大括號時,
**絕對路徑**的 ignore 樣式被大括號展開、比對不到真路徑而被略過。根樹 glob 已是 14.0.6(不受影響);npm 11.19.0 內建的 13.0.6
沒有修正版(13 線沒有,npm 最新 11.21.3 / 12.2.3 仍宣告 glob ^13.0.6,registry 讀回 2026-12-05),只能照舊逐字認列。
曝險 = 0:npm 內建樹裡 import glob 的 5 支檔(npm lib 的 help / help-search、cacache util/glob、@npmcli/package-json normalize、
@npmcli/map-workspaces)只有 map-workspaces 帶 ignore,內容是 `**/node_modules/**` 加 workspaces 裡的否定樣式(我們的 workspaces
是 packages/* / apps/*,範本是 apps/*,沒有否定樣式)—— 沒有任何絕對路徑的 ignore 樣式,通報的條件不成立;而且這份 ignore 只是
省走訪,不是排除機密的安全邊界。形狀照 2026-12-05 以治理版 npm 11.19.0、全新快取對本 commit 鎖檔實跑(與正式檢查同 argv):
三則 + 經 minimatch,range 由 `9.0.0 - 14.0.5` 變 `<=14.0.5`(c6wh 沒有下限),順序 = npm audit 回傳順序。
2026-12-21:上游不再回 GHSA-c6wh-w8c3-cv3g(registry 的 advisories/bulk 對 glob 13.0.6 只回 source 1250742 / 1250818,
21:00Z 前後讀回;同一天 workspace 與本 repo 全新 `bash scripts/cloud-setup.sh` 都停在這裡,實際形狀 =
`range=9.0.0 - 14.0.5 … via=GHSA-3g3m|GHSA-qxr8|minimatch`)→ 認列回兩則(值同 12-01 那一版);c6wh 再出現 = 沒見過的形狀,照擋。

## 只經 minimatch / glob 受影響的內建套件
2026-11-05:上游 2026-10-30T23:09Z 發 GHSA-g3hv-75wg-m249(minimatch,moderate,>=7.0.0 <11.0.1)與
GHSA-3g3m-2fjr-6pw4(glob,moderate,>=9.0.0 <=14.0.1),修正只在新大版(minimatch 11.0.1 / glob 14.0.2)。
專案自己樹上的 minimatch 10.2.5 / glob 13.0.6 已用 package.json overrides 真升到 11.0.4 / 14.0.3(不認列;2026-12-01 再升 11.0.9 / 14.0.6,見下段)。
剩下的是 npm 11.19.0 **內建**的那兩份:npm 最新 11.21.2 / 12.2.2(2026-11-04)仍宣告 minimatch ^10.2.5、glob ^13.0.6,
沒有任何 npm release 帶修正版;修補層換成 minimatch 11 會讓 npm 自己的 glob 13 壞掉(11 拿掉 makeRe / regexp / AST,
glob 13 的 Pattern 依賴它們),所以只能逐字認列。曝險:minimatch 那則要「攻擊者能提供 glob 樣式」且 optimizationLevel >= 2;
npm 內用到樣式的是 map-workspaces(我們自己 package.json 的 workspaces)、ignore-walk / npm-packlist(我們自己套件的
files / .npmignore,只在 pack / publish 我們自己的套件時跑)、@tufjs/models(sigstore TUF 已簽章中繼資料的委派路徑),
沒有外部可控的樣式;glob 那則只影響「靠 AbortSignal 限制走訪成本」的呼叫者,npm 內沒有人這樣用。dev-only CLI,不進產品。
這兩則讓 npm 內 29 個套件變成「只因它們而受影響」的 metavulnerability(自己沒有任何 advisory,via 全是名字;2026-12-01 縮成 16 個,見下段)。
要保證的性質不是那 29 條 range 字串(registry 依各套件版本清單算出,上游一發版就變,M37),而是:
(1) 只存在於 npm 內建的那一份節點;(2) 沒有自己的 advisory;(3) via 只指向本清單或兩個根(minimatch / glob),
而且那些名字真的在同一份報告裡、各自也通過認列;(4) effects 不離開 npm 的內建樹。名字清單逐字釘(npm 是 exact 11.19.0,
內部相依圖不會自己變),多一個、少一個節點、帶自己的 advisory、via 指到清單外 —— 一律 fail closed。

2026-12-01(DS PR #185 run 46568359649 的 36 個 job 與 workspace 0.1.0-beta.157 setup:all 全紅在 glob 這一筆):
上游兩次改動,GitHub advisory API 與 registry bulk 端點讀回:
  ① 2026-11-30T15:53Z 改 GHSA-3g3m-2fjr-6pw4:拆成兩段 —— >=9.0.0 <13.0.7(修在 13.0.7,registry source 1250742)與
     >=14.0.0 <=14.0.1(修在 14.0.2,source 1250743;不含 13.0.6,所以不進這筆 via)。舊的 1244013 / <=14.0.1 一段不再供應。
  ② 2026-12-01T01:39Z 新發 GHSA-qxr8-q827-836c(glob 的 `ignore` 樣式沒帶 braceExpandMax,moderate,>=13.0.5 <=14.0.5,
     **只修在 14.0.6**,source 1250818)。它同時打到專案自己樹上的 glob 14.0.3 → 根樹那份真升:overrides glob 14.0.3 → 14.0.6、
     minimatch 11.0.4 → 11.0.9(glob 14.0.6 要 ^11.0.5;兩者都是發布滿兩週、已含修正的版本),不認列。
npm 內建那份仍是 13.0.6。為何不用修補層換成 13.0.7:13 線沒有任何版本修 ②(13.0.7 仍在 >=13.0.5 範圍,glob 的 v13-legacy 就是 13.0.7),
換成 13.0.7 也拿不掉這筆;換 14.0.6 要 minimatch ^11 / path-scurry ^3,npm 11.19.0 內建的是 10.2.5 / 2.0.2,而 minimatch 11 會讓
npm 其餘用 minimatch 的內建套件壞掉(上段);修補層多一個 slot 也要 consumer 的 package.json 多一個 alias,升級交易不改 consumer 的
devDependencies(sync-all 只改 DS 版號),等於把正在等 158 解鎖的 workspace 再鎖一次。所以照舊逐字認列,只認 npm 內建那一份。
曝險:① 只影響「靠 AbortSignal 限制走訪成本」的呼叫者,npm 內沒有人這樣用;② 要「攻擊者能提供 ignore 樣式」,npm 內用 glob 的
map-workspaces(我們自己 package.json 的 workspaces)、cacache(固定樣式)、@npmcli/package-json(我們自己套件的 directories)都沒有
外部可控的 ignore 樣式,而且內建的 minimatch 10.2.5 本來就沒有 braceExpandMax(它的放大另由 GHSA-g3hv 那則認列)。
這兩則之後只經 minimatch / glob 受影響的內建套件從 29 個縮成 16 個(registry 依新的版本範圍重算;cacache、make-fetch-happen、
npm-registry-fetch 那一串不再受影響),npm 那筆的 via 從 26 個名字縮成 14 個。兩份清單照 2026-12-01 以治理版 npm 11.19.0 對本 commit
鎖檔實跑的報告逐字釘(本機 `npm audit --json --package-lock-only`,與 11-27 已比對過的 CI 形狀同一個讀法)。

npm 那筆 metavulnerability 在這兩則之後的 via(npm 的直接相依裡受影響的那些)= tar + 上面兩個根 + 清單中 npm 直接依賴的 11 個。

2026-11-05:npm 內建、只經 minimatch / glob 受影響的套件(見常數上方說明;2026-12-01 起 16 個)。range 不釘(上游發版就變)。

## npm 那一筆(metavulnerability)
2026-12-16 semver 根(GHSA-rfgr-cjwv-66j6,說明在 SEMVER_ADVISORY_DISPOSITIONS 上方):npm 自己 bundle semver,registry 算 metavulnerability 時
對 bundle 進來的相依只看範圍有沒有交集,所以 npm 那筆的 via 多一個 'semver';其餘內建套件宣告的 semver 範圍都容得下已修的 7.8.6,不算受影響。
以治理版 npm 11.19.0、全新快取、正式 argv 對本 commit 鎖檔實跑(證據檔「CI 形狀」):25 筆、semver 那筆 effects 只有 npm、npm 那筆 via = 上面 14 個 + semver、
range `*`(與 CI 那一句的嚴重度、range、前 6 個名字相同)。semver 根只在同一份報告裡有 semver 那筆時才算進 via(那一筆另由 semver 分支逐則判):
上游 12-15T21:16Z 之前、或換成內建 semver ≥ 7.8.6 的 npm 之後,報告沒有 semver 那筆,npm 的 via 就是上面 14 個名字。

2026-09-23:npm 那筆 metavulnerability 的 range 是 registry 依 npm 的**版本清單**算出來的,上游每發一個版本,
字串就變 —— 12.1.0 於 17:11Z 發布(帶修好的 tar),尾巴從 `>=12.0.0-pre.0.0` 變成 `12.0.0-pre.0.0 - 12.0.2`,
17:16Z 起 main 與每一支 PR 的 CI 全紅,直到有人重釘。整條字串是「當下剛好成立的觀察量」(M37),要保證的
性質只有三件:(1) 我們治理的 exact npm 仍被列為受影響(所以 overlay 必要);(2) 它的下一個 patch 不在範圍內
(修好的 npm 存在,升級路徑仍成立);(3) 只經 tar 受影響(via)。下面直接驗這三件,不再釘與我們無關的 12.x 尾巴。
只接受 npm 產生 metavuln range 時會用到的子句形狀(`<=X` `<X` `>=X` `>X` `=X` `X` `A - B` `*`,子句間以 `||`
相接,子句內以空白相接),其他形狀一律 fail closed —— 這不是通用 semver,是這一筆稽核用得到的最小子集。

Follows the tar re-score; npm 11.19.1 ships fixed tar, so the governed 11.19.0 must still be
listed and its next patch must not be (the fixed upgrade path exists). Moving to a fixed npm
stays tracked in the cloud-compat baton alongside ip-address/undici. The rest of the range
(10.x / 12.x clauses) describes versions we do not run and changes with every upstream
release — see the 2026-09-23 note above metavulnerabilityRangeCovers.

2026-11-05:minimatch / glob 兩則之後 via 變成 tar + 26 個名字,range 變 `*`(沒有任何 npm release 帶修正版的
minimatch / glob,所以「下一個 patch 不在範圍」這條在這個形狀下不可能成立)。只接受兩種形狀:
  (A) 只經 tar:原本三件性質照驗;
  (B) via 剛好等於 NPM_METAVULNERABILITY_VIA_WITH_GLOB_CLOSURE,而且 via 的每個名字都在同一份報告裡(各自另有認列):
      治理版仍被列為受影響;不再要求下一個 patch 不在範圍。多一條、少一條 via 都 fail closed。

2026-11-27(產品 canary workspace 以 0.1.0-beta.151 跑 setup:all,exit 1):「npm metavulnerability differs from the
verified tar overlay closure(severity=moderate range=6.6.0-next.0 - 6.10.1 || 7.21.0 - 8.5.4 || 8.19.0 - 8.19.2 ||
>=9.0.0-pre.0 nodes=node_modules/npm effects=<none> via=@npmcli/arborist|…)」。不是新通報:同一天以治理版 npm 11.19.0
對 DS 與 workspace 已提交的鎖檔實跑,回的都是 (B);把鎖檔裡 npm 內建 tar 那一列(node_modules/npm/node_modules/tar)
從 7.5.19 改成修補層的 7.5.22 再跑,回的就逐字是上面那一筆。成因也實測過:修補層把 npm 內建的 tar 目錄整個換成
7.5.22 之後,在同一棵樹再跑一次一般的 `npm install`(例如手動升 DS 版本),npm 讀磁碟,把 7.5.22 寫回 package-lock.json
—— 之後 audit 讀鎖檔就看不到受影響的 tar(GHSA-r292-9mhp-454m,<=7.5.20),npm 那筆少了 tar 這條 via,
嚴重度只剩 minimatch / glob 兩則的 moderate(GHSA-g3hv-75wg-m249、GHSA-3g3m-2fjr-6pw4),range 也不再是 `*`。
換 npm 版本解不了:那份 range 自己就列到 >=9.0.0-pre.0;npm 最新的 11.21.3 / 12.2.3(2026-11-18)仍宣告
minimatch ^10.2.5、glob ^13.0.6,都在兩則的受影響範圍(修正只在 minimatch 11.0.1 / glob 14.0.2)。
曝險與 (B) 相同:磁碟上的 tar 本來就是修補層的 7.5.22(呼叫本檔之前 installedOverlayReceipt 已驗過),只是鎖檔也這樣寫了。
  (C) 嚴重度剛好 moderate、via 剛好等於 (B) 拿掉 tar、via 的每個名字都在同一份報告裡(各自另有認列)、
      同一份報告裡**沒有** tar 那筆(有 tar 卻不在 npm 的 via = 形狀自相矛盾)、治理版仍被列為受影響。
      多一條 / 少一條 via、嚴重度不是 moderate、報告裡仍有 tar —— 一律 fail closed。
2026-12-01:(B) 的 via 隨 glob 兩則重算從 26 個名字縮成 14 個(見 NPM_METAVULNERABILITY_VIA_WITH_GLOB_CLOSURE 上方說明);
(C) 照舊由 (B) 拿掉 tar 推導。本機以治理版 npm 對鎖檔實跑:原鎖檔 = (B)(high、`*`);把內建 tar 記成 7.5.22(另一變體
再加 brace-expansion 5.0.12)= (C)(moderate、`7.21.0 - 8.5.4 || 8.19.0 - 8.19.2 || >=9.0.0-pre.0`)。
2026-12-02:GHSA-25mm(>=7.5.22 <8.0.0)發布後,同兩個變體再以治理版 npm 對鎖檔實跑:鎖檔記 7.5.22 的 tar(內建那份與
修補層那份)都落在 25mm 範圍,報告裡多了 tar 那筆(由 tar 分支逐則判),npm 這筆隨之回到
high、via = (B) 的 14 個名字(含 tar)、range 仍是上面那串 —— 走 (B),不是 (C)。(C) 的條件一字不改:它描述的是
「報告裡沒有 tar」那一種,只在 25mm 撤回或修補層換成範圍外版本時才會再出現。
2026-12-16(DS PR #199 run 49678596793 的 19 個 job 停在這一句:severity=high range=* … via=@npmcli/arborist|@npmcli/config|
@npmcli/map-workspaces|@npmcli/metavuln-calculator|@sigstore/tuf|glob):GHSA-rfgr 之後 (B) / (C) 的 via 多一個 semver 根,由
npmMetavulnerabilityViaWithBundledRoots 依同一份報告有沒有 semver 那筆推導(說明在該函式上方)。range 空字串 = npm 沒拿到 packument
(例:快取目錄不可寫),每一筆的 range 都會是空字串、npm 內建樹的受影響名單也會被高估成 32 個(registry 不給版本清單時,
metavuln-calculator 把每個相依 semver 的套件都當成受影響)—— 那是量具失效,不是新形狀:metavulnerabilityRangeCovers 對空字串照舊擋
(npm audit range must be a non-empty string),不放寬;CI 的 closed 安裝每次是全新可寫快取,回的是 `*`。
2026-12-16(BL-582,治理版 npm 換 11.21.3):以 11.21.3、全新可寫快取、正式 argv 對新鎖檔實跑 = (B):high、range
`7.21.0 - 8.5.4 || 8.19.0 - 8.19.2 || >=9.0.0-pre.0`、via = 上面 14 個名字(沒有 semver 那筆,semver 根自動退出);
證據檔 governance/planning/2026-12-16-semver-advisory-evidence.md「BL-582:換 npm 11.21.3 後的實跑形狀」。
「治理版仍被列為受影響」要問的是**實際裝上的那一版**(receipt 的 npmVersion;DS 是 11.21.3、消費端本版仍是 11.19.0),
不是本檔的現行常數(M37:常數只在只認一個 npm 時剛好等於裝上的版本)。
