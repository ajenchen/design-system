/**
 * scripts/lib/registry-install-runner.mjs — 共用安裝驗證的執行面:「要發的套件」經各種 npm registry 形狀,在真斷網的環境裡建得起、跑得動、升得上去
 *
 * 0.1.0-beta.164(BL-514 第 1、2 點 + BL-516 第 7–9 點;協調者 2026-12-14 三次補充)。設計系統與產品(例 app-examples)跑**同一支**。
 * @implements packages/design-system/ds-canonical/references/props-naming.md#相容政策 「**只保證新出的這一版**」
 * 0.1.0-beta.166(BL-541、BL-525):縮成 repo 擁有者要的兩種環境(一般網路 / 只能經 http registry 網址安裝、此外完全斷網),
 *   每種形狀只驗它該驗的(建置類只在斷網那一格跑一次、a11y 在一般網路那一格跑),setup:all 已驗過的治理檢查不重跑。
 * 產品的一行呼叫(入口 scripts/verify-registry-install.mjs 只轉呼叫本檔 run();入口要先登記在 managed-repos.json 才放得進 scripts/ 第一層):
 *
 *   產品:  node scripts/verify-registry-install.mjs --candidate=<要發的.tgz> [--previous=<上一版.tgz>]
 *   設計系統:node scripts/gates/static/verify-fresh-consumer-from-packed-release.mjs --mode=<m> --round=<r>(打包三個套件後呼叫本檔)
 *   發布後:  … --published=<套件>@<版號>(npm 上已發布的那一版、真的 registry.npmjs.org、真簽章)
 *            每日排程另帶 --fail-on-unreviewed-advisory(沒逐則認列的弱點通報判失敗;沒帶 = 只提醒)
 *   CI 每格第一步:… --isolation-self-check --mode=<m>
 *   (入口登記之前,同一組參數可直接 node scripts/lib/registry-install-runner.mjs …)
 *
 * 參數的完整寫法在 scripts/lib/registry-install-verification.mjs parseVerifyArgs(純函式,逐格兩面測)。
 *
 * ── 產品怎麼指定 init / 升級 / 上一版 ──
 *   init:候選套件裡**唯一一個名字以 -init 結尾的 bin**(例 app-examples-init;設計系統 = qijenchen-ds-init),或 --init-bin=<名>。
 *         呼叫方式 = 使用者照 README 打的那一行:`npm exec --package=<套件>@<版號> -- <init bin> <目標資料夾>`(經受測的 registry)。
 *         約定:init bin 收一個參數 = 還不存在(或空的)目標資料夾。
 *   升級:候選套件裡**唯一一個名字以 -update 結尾的 bin**(例 app-examples-update),或 --update-bin=<名>;
 *         在上一版建出的 repo 根目錄、經受測的 registry 跑 `npm exec --package=<套件>@<候選版號> -- <update bin>`(不帶參數),
 *         跑完 `git add -A && git commit`,再跑那個 repo 自己的 CI 步驟。設計系統不收 --update-bin(升級交易見下)。
 *         同一個 bin 也是「前進」的升級程式(https-open 全新回合,沒給 --previous 也跑;見下「回合 fresh」):沒有這個 bin = 那一格指名紅。
 *   上一版:產品 = --previous=<上一版 .tgz>(與 init 套件同名、版號較舊;測試鏡像一起供應)。要跑升級回合卻沒給 = 儀器失效 exit 2;
 *         真的是第一版寫 --first-release,升級回合印 SKIPPED,**結果寫 skipped,不是通過**。設計系統 = npm 上比候選舊的最新一版(鏡像轉送上游)。
 *   CI 步驟:**從被測的那個 repo 自己的 workflow 讀**(建出來或升級後的 repo;--ci-workflow=<路徑> 指定,預設 .github/workflows/audit.yml,
 *         沒有就找唯一一支 pull_request 觸發的)。讀不到、讀不懂、有對不上的步驟 → 紅(不猜、不默默少跑)。設計系統建出的 repo = 範本 audit.yml。
 *
 * ── 模式 × 回合(INSTALL_MODES;兩格,每格全新 + 升級;每格各自一個全新專案、全新 npm 快取、全新 HOME)──
 *   | 模式        | registry 形狀                                                    | 消費端網路                       | 設定檔                          | 跑 CI 的哪幾步(ciScope)              |
 *   | https-open  | 發布前:本機 https 鏡像(不登入;供應候選、其餘轉送官方);       | 一般網路                         | registry                        | 安裝 + governance:check + audit:a11y  |
 *   |             | 發布後(--published):真的 registry.npmjs.org                  |                                  | (發布後不寫設定檔 = 預設官方)   | (與它要量的 build)                   |
 *   | http-closed | 明文 http 鏡像、要 token;全新那一輪鏡像只有套件(不轉送公鑰 /   | 真斷網(命名空間,只連得到鏡像) | registry + auth + closedNetwork | 全部 + 補跑 build / build-storybook;  |
 *   |             | attestation / 弱點端點),升級那一輪照轉送(= 只開 npm 的公司鏡像)|                                  |                                 | a11y 走宣告受限的跑法(BL-576)       |
 *   http-closed 的 a11y(BL-738):主機有 Chrome / Edge(GitHub ubuntu runner 內建 Chrome)→ 這一格就是「鎖定版缺席、用這台的 Chrome / Edge 量」的真機器量測,
 *   要印用哪一台與「UI 幾何量到」;沒有才要「沒量到」。判定 registry-install-verification.mjs judgeClosedCellA11y,結果摘要照實際輸出寫。
 *   repo 擁有者 2026-12-15(TT 轉述):「我只需要測試一般沒有限制的環境，以及只能透過終端機 registry http 網址安裝 npm package且此外完全沒有外網可連的環境
 *   / 就這兩個環境，ds也只需要確保這兩個環境即可」。0.1.0-beta.164 的 https-auth(要登入的 https 鏡像)、official-direct / official-proxy(只准連官方的
 *   兩種斷網形狀)在 0.1.0-beta.166 退場;--mode 寫舊代號 = 參數錯誤,訊息指名改用哪一個(registry-install-verification.mjs RETIRED_MODE_IDS)。
 *   Node 版本取被測 repo 自己的版本檔(它 CI 的 setup-node 寫的 node-version-file,例 scripts/.node-version):PATH 上的 node 不是那一版 → exit 2。
 *   回合 fresh:init(npm exec)→ 寫設定檔 → git init → 鎖檔缺設計系統自己的兩筆(或整份沒有)才 `npm install --package-lock-only`,補完要求其餘已鎖的版本不變(BL-592)→ commit → 那個 repo 自己的 CI 步驟(該格的 ciScope)。
 *     前進(https-open 發布前,INSTALL_MODES advance;BL-525 suggestion 1 括號「新版自帶的升級程式之後能把專案升到下一版(用候選版升到模擬的下一版驗)」):
 *       CI 步驟與對照組都過之後,候選位元組只改版號(最後一段數字 +1)重新打包、同一個鏡像送出,用候選建出的這個專案、候選自帶的升級程式升上去 ——
 *       設計系統 = 專案自己的 scripts/verify-upgrade-evidence.mjs(sync-all --apply 的同一支,停在弱點差集;裝進去的兩個套件要是模擬版的位元組),
 *       產品 = 唯一一個 -update bin(npm exec 模擬版那一份);結束碼 0 + 鏡像真的送出模擬版(advanceProblems)。
 *   回合 upgrade:上一版建出 base(同上一路)→ base 先做產品自己該做的相依修補(上一版範本釘的相依事後公布 critical 時,像產品一樣升到修法版號再 commit;
 *     判法 registry-install-verification.mjs ownCriticalRemediations,0.1.0-beta.168)→ 升到候選 → commit → 升級後那個 repo 自己的 CI 步驟(該格的 ciScope)。
 *     設計系統的升級 = 本 commit 的升級交易(scripts/verify-upgrade-evidence.mjs reconstructExpectedUpgrade,sync-all --apply 呼叫的同一支):
 *       http-closed(宣告 closedNetwork)整段跑完(出處 lane = npm-registry-signature,鏡像公鑰當內附清單傳入)→ patch 套在另一個分支提交
 *       → 產品自己的 sync-all --apply → commit → 兩份結果比對(同一棵樹就一起驗,不同就各跑一次)→ CI 步驟;
 *       https-open(一般網路、沒宣告)跑到弱點差集為止(dry-run)+ 對照組 (g)。
 *   發布後(--published):只跑 https-open 的 fresh,對真的 registry.npmjs.org、真簽章(一般網路從真 npm 安裝,BL-541)。
 *   各形狀裝出的套件內容一致(BL-525 第 3 點):每一格比 npm ci 實際裝的被測套件(node_modules/.package-lock.json)= 候選的位元組 / npm 讀回的 integrity
 *   (registry-install-verification.mjs installedCandidateProblems)—— 每格都等於同一個基準,所以封閉格建置的結論對一般網路那一格同樣成立。
 *   governance:check 不重跑(BL-541 第 6 點):setup:all 已用同一支 checker、同樣參數驗過、之後 git 看得到的工作樹沒變 → 不再跑一次,
 *   記「已由 setup:all 驗過」並附收據那兩行(registry-install-verification.mjs governanceCheckAlreadyVerified;任一條件不成立照跑)。
 *
 * ── 真斷網的做法(BL-516 第 7 點)──
 *   每個隔離模式一個 Linux network namespace(`sudo -n ip netns add`)+ 一對 veth(主機端 10.231.<n>.1/30、命名空間端 .2);命名空間沒有預設路由,
 *   /etc/netns/<名>/resolv.conf 指向沒人聽的 127.0.0.1(DNS 一律失敗),hosts 只有 localhost。https-open 的對照組 (offline) 也用同一種命名空間(它自己那一格的子網)。
 *   消費端每一步(init、建鎖檔、setup:all、CI 步驟、升級)都以 `sudo -n ip netns exec <名> setpriv --reuid=<原使用者> … env -i <只帶指定的環境>`
 *   在命名空間裡、以原使用者身分跑。鏡像在主機端,直接聽在主機端 veth 位址。
 *   鏡像要的上游套件:鏡像在主機端,經主機網路向上游轉送(= 公司鏡像自己有上游)。協調者 2026-12-14 建議 http-closed 改成「鏡像與消費端同在只有
 *   loopback 的命名空間、上游先在主機抓進鏡像」:沒改 —— 那要鏡像多一個離線快取,而且先在主機跑一遍拿到的請求要與斷網那一遍逐一相同(含
 *   setup:all 的弱點 POST 內容),漏一個就是假紅;veth 做法下消費端同樣只連得到鏡像一個位址,由隔離對照組逐格證明。
 *   測試 CA(https-open 發布前的 https 鏡像):本檔用 openssl 產生(CA 私鑰簽完 leaf 立刻刪)、放進系統憑證庫(/usr/local/share/ca-certificates + update-ca-certificates),
 *   結束(含 SIGINT / SIGTERM)時移除並 `update-ca-certificates --fresh`。leaf 的 SAN = 127.0.0.1、各模式主機端位址、localhost。
 *   使用者自己跑的 npm(init、建鎖檔)另給 NODE_EXTRA_CA_CERTS(信任公司 CA 的常見設定);setup:all 與 CI 步驟不給,只能經系統憑證庫信任。
 *   需要:Linux、免密碼 sudo、ip、setpriv、git、npm;發布前跑 https-open 另要 openssl、update-ca-certificates。缺一 → exit 2,訊息指名缺哪個。
 *
 * ── 對照組(每格各自必紅且指名;量不到對照組造成的結果 = 儀器失效)──
 *   isolation     http-closed 每回合開頭:同一支不吃代理的 node net.connect 探針,命名空間裡連 github.com(主機先解析的 IP:443)、Sigstore 信任根 IP:443、
 *                 Playwright CDN IP:443、以名字連這三台、直連 registry.npmjs.org:443 全部失敗;同一支探針在主機端連 github.com 必須成功。
 *                 反面(BL-541 第 5 點「讓命名空間連得到外網要紅」):同一組目標改在主機端(連得到外網)跑,同一支判定必須判不成立並逐一指名每個目標
 *                (registry-install-verification.mjs unnamedInReverseIsolation;沒指名 = 儀器失效;主機端沒連上的目標再量,最多 3 次,probeReachable)。CI 每格第一步 --isolation-self-check 跑同一段。
 *   offline       https-open 全新那一輪(含 --published;BL-541 第 5 點「① 把網路關掉要紅」):同一個 init(npm exec、同一個 registry 網址)改在沒有任何
 *                 外連的命名空間、全新 npm 快取裡跑 → 必須失敗,而且失敗的是連線(OFFLINE_FAILURE)。
 *   anonymous-401 要登入的鏡像(http-closed):不帶 token 的請求 → 401(① 要登入、② 匿名被拒)。
 *   h1 / h2 / h3  使用者的 npm 沒設 token 變數 → E401、不寫鎖檔、鏡像紀錄真的有 401;setup 沒設 → GOV-NPM-REGISTRY-001 指名變數、鏡像 0 個請求;
 *                 setup 給錯 → HTTP 401、鏡像紀錄真的有 401。全程輸出不得出現 token 值。
 *   c             設定檔網址帶帳密 → GOV-NPM-REGISTRY-001,輸出不得出現那串密碼。
 *   a             拿掉消費端副本裡現在放行的弱點豁免列 → 依賴檢查擋下、指名每一列 not-in-allowlist:<網址>(0.1.0-beta.166 以前發布後讀回另跑的 (f) 是同一支選法,
 *                 0.1.0-beta.167 起只留這一支,BL-559)。
 *   e             https-open 發布後(--published):設定檔網址改 ftp://(每一版都擋的非 http(s) scheme)→ GOV-NPM-REGISTRY-001。0.1.0-beta.167 起由發布後讀回
 *                 的 verify-fresh-consumer-from-packed-release.mjs 搬進這裡(BL-559;那支只留等傳播);0.1.0-beta.163 起 http:// 照收,所以不用 http。
 *   d             同網址改送竄改過的 npm tarball → 鎖檔 SHA-512 擋下;鏡像紀錄必須真的送出竄改版。
 *   i             http-closed(鏡像只有套件那一輪)拿掉 closedNetwork 宣告 → GOV-NPM-REGISTRY-002(沒宣告不會因為連不到就自動降級)。
 *   g             設計系統 https-open 升級:候選的 package.json 多一個有弱點的相依 → GOV-UPGRADE-DEPENDENCY-001 指名它。
 *   j             設計系統 http-closed 升級(鏡像照轉送公鑰,= 只開 npm):base 沒宣告 closedNetwork → 升級交易必紅,停在 `npm signature audit failed`
 *                (npm audit signatures 先取 Sigstore 信任根;npm 自己的訊息只寫「Failed to download」,不寫 Sigstore 這個字)。
 *                 另把內附的 npm 官方公鑰清單(verify-upgrade-provenance.mjs PINNED_NPM_REGISTRY_KEYS)對 registry.npmjs.org/-/npm/v1/keys 比。
 *   (0.1.0-beta.164 的 k「只准連官方拿掉 closedNetwork 宣告」隨 official-direct / official-proxy 退場。)
 *
 * ── TT 的六項(triage-tt-2026-12-14 第 24 行)在哪裡斷言 ──
 *   ① registry 要登入、② 匿名 401:anonymous-401 + h1/h3(http-closed 全新那一輪;BL-541:要登入的檢查留在這一格)。
 *   ③ 候選與設計系統的 tarball 都經這個 registry:assertLockThroughRegistry(鏡像紀錄有候選的本機 200 GET;鎖檔裡的設計系統 tarball 也在紀錄)。
 *      候選要在建出 repo 的鎖檔裡,唯一例外(candidateLockRole 'init-only'):產品的 init 套件、建出的 repo 沒宣告它 —— 產品的 init 只複製檔案,
 *      改看 npm exec 那一次(發布前 = 鏡像從本機送出候選;發布後 = _npx 裡那一份的 integrity = npm 讀回)。0.1.0-beta.166 起(BL-544)。
 *      npm ci 實際裝的 = 候選的位元組(installedCandidateProblems;'init-only' 不在 node_modules,由上一句的 npm exec 那一次判)。
 *   ④ 鎖檔每一筆 resolved 都經這個 registry 下載:lockDownloadReport(逐筆對本格鏡像紀錄的 200 GET,不抽樣;optional 而且 npm ci 實際沒裝的另列)。
 *      實際下載網址照 npm replace-registry-host 預設換算(registryDownloadPath):鎖檔記官方網址的照樣逐筆要鏡像 200 GET,不比字面網址(BL-544)。
 *   ⑤ init(npm exec)與 setup:all 都經這個 registry:buildRepo(init 那段時間的紀錄有 init 套件的 tarball)、runRepoCi(setup:all 那段時間有 tarball 下載)。
 *   ⑥ 建出的 repo 建得起來:runRepoCi(那個 repo 自己的 CI 步驟,含 npm run build,全過,且有 dist/index.html;typecheck / build-storybook 在 http-closed)。
 *   發布後模式沒有鏡像紀錄:③④ 改看 resolved 全在 registry.npmjs.org、鎖檔與 npm ci 實際裝的 integrity = npm 讀回。
 *
 * ── 極限(寫明,不冒充)──
 *   · 發布前的一般網路是本機 https 鏡像:候選還沒上 npm,鏡像供應候選、其餘轉送官方,候選的簽章是鏡像的測試金鑰。
 *     真的 registry.npmjs.org、真憑證鏈、真簽章由發布後模式(--published)驗。
 *   · 發布後模式抓到問題時版號已經發布(immutable),只能走下一個修補版;它是讀回,不是閘。
 *   · 設計系統 https-open 的升級停在弱點差集(出處驗證要 GitHub Release BOM + Sigstore attestation,發布前不存在),那一格升級後不跑 CI 步驟。
 *   · http-closed 的升級跑兩段(BL-1508):本 commit 的升級交易,再加上一版建的產品自己的 `npm run sync-all -- --apply --to <候選>`(改動由它套上)。
 *     後者是**已發布的上一版**的 sync-all:本 commit 若改壞 sync-all 自己那一段,這一格到下一版才看得到;當下由
 *     scripts/tests/test-sync-all-transaction.mjs「有設公司鏡像」那一輪擋。
 *   · 命名空間只切網路;檔案系統、行程、主機端 veth 位址上的其他服務仍看得到。主機端探針的 DNS 用主機的。
 *   · 只驗新出的版本(BL-525):升級回合 = 上一個 npm 版建的專案升到候選;更舊的版本建的專案不保證、不驗(props-naming.md「相容政策」的升級路徑)。
 *   · 只在 Linux + 免密碼 sudo 跑得起來(macOS 本機一律 exit 2);整段只有 CI 證得了。
 *
 * ── 世界級對照 ──(BL-514 第 5 點;2026-12-14 一手讀到,「」內逐字)
 *   真發真裝(候選發到本機 registry → 從它建新專案 → 建置):
 *   - Verdaccio https://verdaccio.org/docs/e2e「The way to find out is to publish for real and install for real.」
 *   - create-react-app https://raw.githubusercontent.com/facebook/create-react-app/main/tasks/e2e-simple.sh
 *     「startLocalRegistry "$root_path"/tasks/verdaccio.yaml」,之後 publishToLocalRegistry → npx create-react-app → npm run build。
 *   - Angular CLI https://raw.githubusercontent.com/angular/angular-cli/main/tests/e2e/utils/registry.ts「// Setup local package registry」(fork Verdaccio)。
 *   真斷網:
 *   - Bazel https://bazel.build/reference/be/common-definitions「`block-network` keyword blocks access to the external network from inside the sandbox.」
 *     (同段:只准連 localhost)。本檔的封閉格用 network namespace 達到同一件事,另以主機端探針證明「拿掉隔離就連得到」。
 *   簽章:
 *   - npm https://docs.npmjs.com/verifying-registry-signatures「Registry signatures can be verified using the following `audit` command:」(npm audit signatures)。
 *   沒有一手先例、自己設計的:一般網路 / 斷網 × 本機 registry 的兩模式 × 全新 / 升級矩陣;
 *   封閉網路下 npm audit signatures 取 Sigstore 信任根失敗的處理(改以內附的 npm 公鑰驗)。Nix 的 sandbox(私有 network namespace)
 *   這次沒讀到逐字原文,不列。
 *   先例:workspace-app-examples-release.yml@dee12d5f :222-229 以免密碼 sudo `unshare --net`(只有 loopback 的命名空間)
 *   跑安裝步驟、:229-235 自備測試 CA 放進系統憑證庫 —— 本檔把兩件事收進共用驗證,產品不必各自寫。
 *
 * @gate-contract
 *   保證: 這次要發的套件(--candidate)在兩種環境(上方模式表)各自真的建得起全新專案、升得上去:init 與 setup:all 都經那個 registry、
 *         鎖檔每一筆都經它下載、npm ci 實際裝的被測套件 = 候選的位元組、建出的 repo 跑它自己的 CI 步驟(該格的 ciScope)全過;
 *         封閉格真斷網(github.com / Sigstore 信任根 / Playwright CDN 證明連不到)且五項逐項斷言;一般網路那一格 audit:a11y 必過。
 *         --published 對真的 registry.npmjs.org 在一般網路再驗已發布的那一版。
 *   紅: 任一斷言不過 → exit 1,指名哪一格、哪一步(封閉格指名第幾項)、輸出最後幾行;每個對照組(上方清單)把被保證的東西弄壞一次,
 *       沒照預期紅也是 exit 1。環境不夠(非 Linux、沒有免密碼 sudo、缺指令)、隔離自檢不成立、對照組量不到結果、參數寫錯、讀不到候選
 *       = 儀器失效 exit 2(不冒充紅綠)。單步超過上限也是;前面已經有格子紅了,後面才儀器失效 → 仍 exit 1,沒量到的一起列出(judgeCell)。
 *   綠: 每個指定的 (模式, 回合) 都跑完、斷言全過、對照組全照預期紅 → exit 0;不是抽籤:鎖檔逐筆比對不抽樣、每格開頭的隔離對照組
 *       先證明儀器看得到「連不到」。產品標 --first-release 的升級回合印 SKIPPED(不算綠,摘要照列)。
 *   最後一行 `REGISTRY-INSTALL-RESULT {...}`(每格的結論);有 GITHUB_STEP_SUMMARY 就寫一張表。
 *
 * 出貨給產品 repo(與 registry-install-verification.mjs、fake-npm-mirror.mjs、worktree-fingerprint.mjs 同批受管;registry-egress-gateway.mjs 0.1.0-beta.166 起只剩退場說明);
 * 只 import 也出貨給產品的模組。「是不是被直接執行」照出貨檔的寫法自己判(realpath 相等)。
 */

import { spawnSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { lookup } from 'node:dns/promises'
import { accessSync, constants as fsConstants, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { delimiter, dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { readPackageJsonFromTarball, spawnFakeNpmMirror } from './fake-npm-mirror.mjs'
import { A11Y_NOT_MEASURED_RULE, CANONICAL_NPM_REGISTRY } from './npm-registry-mirror.mjs'
import { CONSUMER_RELEASE_ADVISORY_CODE, GOVERNANCE_AUDIT_TRANSIENT_BACKOFF_MS, GOVERNANCE_AUDIT_TRANSIENT_RETRY_LIMIT, isTransientAdvisoryEndpointFailure } from './governance-dependency-bootstrap.mjs'
import { summarizeOutput } from './failure-lines.mjs'
import { findSystemChromium } from './playwright-runtime.mjs'
import { captureGitVisibleWorktree } from './worktree-fingerprint.mjs'
import {
  ADVANCE_MODULE,
  CONNECT_PROBE_SOURCE,
  DESIGN_SYSTEM_PACKAGE,
  movedLockEntries,
  InstrumentFailure,
  PLAYWRIGHT_BROWSER_NOTICE_CODE,
  REQUIRED_DESIGN_SYSTEM_PACKAGES,
  UsageError,
  inNamespaceArgv,
  consumerA11yCoverage,
  judgeClosedCellA11y,
  judgeUnreviewedAdvisoryNotice,
  isolationPlan,
  isolationProbeTargets,
  isolationSetupCommands,
  isolationTeardownCommands,
  judgeIsolationProbes,
  leafCertificateExtensions,
  lockDownloadReport,
  lockRecordedThroughMirror,
  modeById,
  nodeVersionMatches,
  BLOCKED_HOSTS,
  CLOSED_NETWORK_ITEMS,
  advanceProblems,
  npmCacheHoldsIntegrity,
  advanceRuns,
  candidateLockRole,
  extraBuildScripts,
  gitlabNodeVersion,
  GITLAB_CI_FILE,
  governanceCheckAlreadyVerified,
  installedCandidateProblems,
  npxInstalledEntry,
  OFFLINE_FAILURE,
  ownCriticalRemediations,
  remediationCommands,
  parseVerifyArgs,
  pickCiWorkflow,
  planCandidates,
  planCiSteps,
  planPublished,
  previousPublishedVersion,
  closedUpgradeProvenanceProblems,
  productUpgradeProblems,
  trustRegistryTestKey,
  probeReachable,
  readCiWorkflowSteps,
  readGitlabCiJob,
  registryDownloadPath,
  requiredNodeVersion,
  selectAdvisoryControlRows,
  simulateNextManifests,
  unnamedInReverseIsolation,
  upgradeAuditSummary,
  upgradeDryRunProblems,
  verifyChecksOf,
  withoutDispositionRows,
} from './registry-install-verification.mjs'

const SCRIPTS_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const UPGRADE_TRANSACTION_MODULE = join(SCRIPTS_DIR, 'verify-upgrade-evidence.mjs')
const PROVENANCE_MODULE = join(SCRIPTS_DIR, 'verify-upgrade-provenance.mjs')
const DESIGN_SYSTEM_SOURCE = resolve(SCRIPTS_DIR, '../packages/design-system')
const ACCOUNTING_FILE = 'tools/codemods/accounting.mjs'
const MINUTE = 60_000
/** 本 commit 的升級程式升出來的結果放這個分支(產品自己的 sync-all 另開升級分支)。 */
const PROGRAM_UPGRADE_BRANCH = 'upgraded-by-this-commit'
const REGISTRY_CONFIG = 'governance/npm-registry.json'
/** 產品 repo 裡放 npm 官方簽章公鑰清單(PINNED_NPM_REGISTRY_KEYS)的那支檔。 */
const UPGRADE_KEYS_FILE = 'scripts/verify-upgrade-provenance.mjs'
/** 對照組 (e) 寫進設定檔的網址:非 http(s) scheme,≤ 0.1.0-beta.162(只收 https)與 ≥ 0.1.0-beta.163(收 https / http)都擋;port 9 = discard,不會真的連。 */
export const CONTROL_E_REGISTRY = 'ftp://127.0.0.1:9/'
const BOOTSTRAP_LIB = 'scripts/lib/governance-dependency-bootstrap.mjs'
const TOKEN_VARIABLE = 'REGISTRY_INSTALL_TOKEN'
export const RESULT_MARKER = 'REGISTRY-INSTALL-RESULT '
const UPGRADE_MARKER = 'UPGRADE-TRANSACTION-RESULT '
const CA_STORE_FILE = '/usr/local/share/ca-certificates/registry-install-verification-ca.crt'
export const UPGRADE_CONTROL_DEPENDENCY = Object.freeze({ name: 'minimist', version: '0.0.8' })
const GIT_IDENTITY = ['-c', 'user.name=registry-install', '-c', 'user.email=registry-install@invalid', '-c', 'commit.gpgsign=false']

const sha512 = (bytes) => `sha512-${createHash('sha512').update(bytes).digest('base64')}`
/** 只給短訊息用(幾行就講完的工具);一整步失敗用 failureExcerpt */
const tail = (text, lines) => String(text || '').split('\n').slice(-lines).join('\n')
/** 失敗的一步要印的:每一條失敗行與它底下的原因 + 最後 40 行。只印最後幾行時,標準錯誤裡的打包提醒會把真正的錯整段擠掉(產品 repo 發布後檢查,2026-12-31)。 */
/** 印出來的失敗行上限,不參與判定 @value-role: output-cap */
const EXCERPT_LINES = 240
export const failureExcerpt = (text) => summarizeOutput(text, { tailLines: 40, maxLines: EXCERPT_LINES }).lines.join('\n')
const instrument = (message) => { throw new InstrumentFailure(message) }
const decodePath = (value) => { try { return decodeURIComponent(value) } catch { return value } }
const tarballPath = (name, version) => `/${name}/-/${name.split('/').at(-1)}-${version}.tgz`
const listDirs = (path) => { try { return readdirSync(path, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name) } catch { return [] } }

// ─────────────────────────────────────────────────────────────────────────────
// 執行
// ─────────────────────────────────────────────────────────────────────────────

/** PATH 上找得到的可執行檔(命名空間裡 env -i 之後仍給絕對路徑,不靠 sudo 的 secure_path)。 */
export function which(name, path = process.env.PATH || '') {
  if (name.includes('/')) return name
  for (const dir of [...path.split(delimiter), '/usr/sbin', '/sbin', '/usr/bin', '/bin']) {
    if (!dir) continue
    const candidate = join(dir, name)
    try { accessSync(candidate, fsConstants.X_OK); return candidate } catch { /* next */ }
  }
  return null
}

let logDir = null
let logSequence = 0
function run(label, argv, { cwd, env = process.env, timeoutMs = 10 * MINUTE, input } = {}) {
  const started = Date.now()
  const result = spawnSync(argv[0], argv.slice(1), { cwd, env, input, encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, timeout: timeoutMs })
  const stdout = result.stdout || ''
  const stderr = result.stderr || ''
  logSequence += 1
  if (logDir) writeFileSync(join(logDir, `${String(logSequence).padStart(3, '0')}-${label.replace(/[^A-Za-z0-9._-]+/g, '_').slice(0, 100)}.log`), `$ ${argv.join(' ')}\n${stdout}\n--- stderr ---\n${stderr}`)
  const seconds = ((Date.now() - started) / 1000).toFixed(0)
  const outcome = result.error ? `spawn ${result.error.code || result.error.message}` : result.signal ? `signal ${result.signal}` : `exit ${result.status}`
  console.log(`${result.status === 0 ? '·' : '!'} ${label}(${outcome},${seconds} 秒)`)
  return { status: result.status, stdout, stderr, output: `${stdout}\n${stderr}`, error: result.error }
}

const sudo = (label, argv, options = {}) => run(label, ['sudo', '-n', ...argv], options)

/** 一格(模式 × 回合)的狀態:失敗清單、筆記、消費端怎麼跑。 */
export class Cell {
  constructor({ mode, round, scratch }) {
    this.mode = mode
    this.round = round
    this.dir = join(scratch, `${mode.id}-${round}`)
    mkdirSync(this.dir, { recursive: true })
    this.failures = []
    this.notes = []
    this.plan = null
    this.skipped = null
    this.endpoints = mode.endpoints[round] ?? mode.endpoints.fresh
    this.items = []
    // 封閉格 audit:a11y 實際怎麼量的那一行(judgeClosedCellA11y 照輸出寫;BL-738 前是看到 skip 就寫「沒開瀏覽器」)
    this.a11ySummary = null
    this.a11yCoverage = new Set()
  }

  /** 封閉格的五項逐項斷言(CLOSED_NETWORK_ITEMS);失敗訊息指名第幾項。一般網路那一格不記。 */
  item(number, label, ok, detail) {
    if (!this.mode.closedNetwork) return
    this.items.push({ number, label, ok })
    const message = `封閉項目 ${number}「${CLOSED_NETWORK_ITEMS[number]}」(${label})${ok ? '過' : '沒過'}:${detail}`
    if (ok) this.note(message)
    else this.fail(message)
  }

  /** 這一回合該有、卻沒記到的項目 → 紅(指名沒跑到)。 */
  requireItems(label, numbers) {
    if (!this.mode.closedNetwork) return
    for (const number of numbers) {
      if (!this.items.some((item) => item.number === number && item.label === label)) this.item(number, label, false, '沒跑到(前面的步驟已經失敗,或這一步不在流程裡)')
    }
  }

  get label() { return `${this.mode.id}/${this.round}` }

  fail(message) {
    this.failures.push(message)
    console.error(`❌ [${this.label}] ${message}`)
  }

  note(message) {
    this.notes.push(message)
    console.log(`✓ [${this.label}] ${message}`)
  }

  requireSuccess(step, label) {
    if (step.status === 0) return true
    this.fail(`${label} 失敗,失敗行與最後幾行:\n${failureExcerpt(step.output)}`)
    return false
  }

  /** 消費端的一步:隔離模式在命名空間裡以原使用者身分跑,其餘直接跑。env 只帶呼叫端給的(不繼承主機環境)。 */
  consumer(label, argv, { cwd, env, timeoutMs = 20 * MINUTE }) {
    const command = which(argv[0], env.PATH)
    if (!command) instrument(`找不到 ${argv[0]}(PATH=${env.PATH})`)
    const clean = Object.fromEntries(Object.entries(env).filter(([, value]) => value !== undefined && value !== null))
    const wrapped = this.plan ? inNamespaceArgv(this.plan, { uid: process.getuid(), gid: process.getgid(), env: clean, command, args: argv.slice(1) }) : [command, ...argv.slice(1)]
    return this.measured(label, timeoutMs, run(`${this.label} ${label}`, wrapped, { cwd, env: this.plan ? process.env : clean, timeoutMs }))
  }

  /** 逾時 = 這一步沒量到,不是產品的判定:儀器失效(照樣不放行)。對照組逾時也走這裡,不得當成「如預期紅」。 */
  measured(label, timeoutMs, step) {
    if (step.error?.code === 'ETIMEDOUT') instrument(`[${this.label}] ${label} 超過單步上限 ${timeoutMs / 1000} 秒${step.status === null ? ',沒跑完' : `(自己已用結束碼 ${step.status} 結束,但留下的背景程序占住輸出)`},這一步沒量到。最後幾行:\n${failureExcerpt(step.output)}`)
    return step
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 環境:前置條件、測試 CA、命名空間
// ─────────────────────────────────────────────────────────────────────────────

function assertPrerequisites({ needCa }) {
  if (process.platform !== 'linux') instrument(`需要 Linux(網路命名空間與系統憑證庫);這台是 ${process.platform}。真斷網的回合只在 Linux CI(或有免密碼 sudo 的 Linux)跑得起來`)
  if (typeof process.getuid !== 'function') instrument('讀不到目前使用者的 uid')
  const missing = ['sudo', 'ip', 'setpriv', 'git', 'npm', ...(needCa ? ['openssl', 'update-ca-certificates'] : [])].filter((name) => !which(name))
  if (missing.length) instrument(`缺指令:${missing.join(', ')}(需要 iproute2、util-linux 的 setpriv${needCa ? '、openssl、ca-certificates' : ''})`)
  const probe = run('sudo -n true', ['sudo', '-n', 'true'], { timeoutMs: 30_000 })
  if (probe.status !== 0) instrument(`需要免密碼 sudo(sudo -n true 失敗:${tail(probe.output, 3).trim()});建命名空間與放測試 CA 都要 root`)
}

let caInstalled = false
function removeTestCa() {
  if (!caInstalled) return
  caInstalled = false
  sudo('移除測試 CA', ['rm', '-f', CA_STORE_FILE])
  sudo('重建系統憑證庫', ['update-ca-certificates', '--fresh'], { timeoutMs: 5 * MINUTE })
}

/** 產生測試 CA + leaf(CA 私鑰簽完就刪)。回 { caPath, keyPath, certPath }。 */
function makeTestCertificates(dir, modes) {
  mkdirSync(dir, { recursive: true })
  const at = (name) => join(dir, name)
  const steps = [
    ['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', at('ca.key'), '-out', at('ca.pem'), '-days', '2',
      '-subj', '/CN=registry install verification test CA', '-addext', 'basicConstraints=critical,CA:TRUE', '-addext', 'keyUsage=critical,keyCertSign,cRLSign'],
    ['openssl', 'req', '-newkey', 'rsa:2048', '-nodes', '-keyout', at('leaf.key'), '-out', at('leaf.csr'), '-subj', '/CN=localhost'],
  ]
  for (const argv of steps) if (run('openssl', argv).status !== 0) instrument(`產生測試憑證失敗:${argv.slice(0, 3).join(' ')}`)
  writeFileSync(at('leaf.ext'), leafCertificateExtensions(modes))
  const sign = run('openssl x509 -req', ['openssl', 'x509', '-req', '-in', at('leaf.csr'), '-CA', at('ca.pem'), '-CAkey', at('ca.key'), '-CAcreateserial', '-out', at('leaf.pem'), '-days', '2', '-extfile', at('leaf.ext')])
  rmSync(at('ca.key'), { force: true })
  if (sign.status !== 0) instrument(`簽 leaf 憑證失敗:${tail(sign.output, 5)}`)
  return { caPath: at('ca.pem'), keyPath: at('leaf.key'), certPath: at('leaf.pem') }
}

/** 測試 CA 放進系統憑證庫(結束時 removeTestCa 移除)。 */
function installTestCa(dir, modes) {
  const tls = makeTestCertificates(dir, modes)
  caInstalled = true
  if (sudo('放入測試 CA', ['install', '-m', '644', tls.caPath, CA_STORE_FILE]).status !== 0) instrument('測試 CA 放不進 /usr/local/share/ca-certificates')
  if (sudo('update-ca-certificates', ['update-ca-certificates'], { timeoutMs: 5 * MINUTE }).status !== 0) instrument('update-ca-certificates 失敗')
  return tls
}

const activePlans = new Set()
function teardownIsolation(plan) {
  for (const argv of isolationTeardownCommands(plan)) sudo(`拆 ${plan.name}`, argv)
  activePlans.delete(plan)
}

function setupIsolation(plan, workDir) {
  activePlans.add(plan)
  for (const argv of isolationSetupCommands(plan)) {
    if (sudo(`建 ${plan.name}`, argv).status !== 0) instrument(`建網路命名空間失敗:${argv.join(' ')}`)
  }
  for (const [name, content] of [['hosts', plan.hostsFile], ['resolv.conf', plan.resolvConf]]) {
    const local = join(workDir, `${plan.name}-${name}`)
    writeFileSync(local, content)
    if (sudo(`寫 /etc/netns/${plan.name}/${name}`, ['install', '-D', '-m', '644', local, `/etc/netns/${plan.name}/${name}`]).status !== 0) instrument(`寫不進 /etc/netns/${plan.name}/${name}`)
  }
}

let probeAddresses = null
async function hostProbeAddresses() {
  if (probeAddresses) return probeAddresses
  try {
    const resolved = await Promise.all(BLOCKED_HOSTS.map((item) => lookup(item.host, { family: 4 })))
    probeAddresses = Object.fromEntries(BLOCKED_HOSTS.map((item, index) => [item.id, resolved[index].address]))
  } catch (error) {
    instrument(`主機端解析不到 ${BLOCKED_HOSTS.map((item) => item.host).join(' / ')}(${error.code || error.message}):主機看不到網路,隔離對照組做不出來`)
  }
  return probeAddresses
}

/**
 * 隔離對照組:命名空間裡與主機端各跑同一支探針,judgeIsolationProbes 判。不成立 = 儀器失效(後面的「斷網下通過」不能當證據)。
 * 反面(BL-541 第 5 點「讓命名空間連得到外網要紅」):命名空間那一組目標改在主機端(連得到外網)跑,同一支判定必須判不成立、逐一指名每個目標;
 * 判成立或少指名 = 判定看不出「連得到外網」,儀器失效。plan = 要量的命名空間(預設這一格的)。
 */
async function verifyIsolation(cell, { plan = cell.plan, label = '隔離對照組' } = {}) {
  const addresses = await hostProbeAddresses()
  const targets = isolationProbeTargets({ addresses })
  const parse = (step) => { try { return JSON.parse(step.stdout.trim().split('\n').at(-1)) } catch { return null } }
  const probe = (where, list) => parse(run(`${cell.label} isolation probe(${where})`, [process.execPath, '-e', CONNECT_PROBE_SOURCE, JSON.stringify(list)], { timeoutMs: MINUTE }))
  const saved = cell.plan
  cell.plan = plan
  let inside
  try {
    inside = parse(cell.consumer('isolation probe(命名空間)', ['node', '-e', CONNECT_PROBE_SOURCE, JSON.stringify(targets.inside)], { cwd: cell.dir, env: { PATH: process.env.PATH, HOME: cell.dir }, timeoutMs: MINUTE }))
  } finally {
    cell.plan = saved
  }
  const host = probeReachable((list) => probe('主機端', list), targets.host)
  const connected = probeReachable((list) => probe('主機端,反面', list), targets.inside)
  const verdict = judgeIsolationProbes({ inside, host })
  const reverse = judgeIsolationProbes({ inside: connected, host })
  const unnamed = unnamedInReverseIsolation(reverse)
  console.log(`  探針(命名空間):${JSON.stringify(inside)}\n  探針(主機端):${JSON.stringify(host)}\n  探針(主機端,反面):${JSON.stringify(connected)}`)
  if (!verdict.ok) instrument(`[${cell.label}] ${label}不成立:\n  ${verdict.problems.join('\n  ')}`)
  if (reverse.ok || !unnamed || unnamed.length) {
    instrument(`[${cell.label}] ${label}的反面沒有紅:同一組目標在連得到外網的主機端跑,判定${reverse.ok ? '仍判成立' : `沒有指名 ${unnamed?.join('、') ?? '(讀不到判定)'}`} —— 這支判定看不出「連得到外網」,命名空間那一面的綠不能當證據`)
  }
  const hosts = BLOCKED_HOSTS.map((item) => item.host).join(' / ')
  cell.note(`${label}:命名空間裡不吃代理的連線(IP:443 與以名字連)連不到 ${hosts} 與 registry.npmjs.org:443;同一支探針在主機端連得到 github.com;反面(同一組目標在主機端跑)照預期判不成立、逐一指名 ${reverse.problems.length} 個目標`)
}

// ─────────────────────────────────────────────────────────────────────────────
// 鏡像
// ─────────────────────────────────────────────────────────────────────────────

/** 一格的鏡像設定(同一格的竄改對照組以同一個 port 重開)。 */
function mirrorOptionsFor(cell, ctx, extraTarballs = []) {
  const { mode } = cell
  return {
    host: cell.plan ? cell.plan.hostAddress : '127.0.0.1',
    ...(mode.scheme === 'https' ? { tls: { keyPath: ctx.tls.keyPath, certPath: ctx.tls.certPath } } : {}),
    ...(mode.auth ? { requireToken: ctx.token } : {}),
    endpoints: { ...cell.endpoints },
    localTarballs: [...ctx.candidates.map((item) => item.path), ...extraTarballs],
    ...(ctx.plan.kind === 'design-system' && cell.round === 'upgrade' ? { upstreamVersions: true, advisorySnapshot: true } : {}),
    ...(quietsToolAdvisories(cell, ctx) ? { omitAdvisoriesFile: omitAdvisoriesFileOf(cell) } : {}),
  }
}

// 只有設計系統發版前裝全新專案這一關:只打在開發工具上的公告改成提醒(BL-1514)。發布後的讀回、升級回合、產品自己的 setup:all 不變
// 弱點端點沒開的那一格(http-closed 全新)本來就不查弱點:不稽核、不寫清單
export const quietsToolAdvisories = (cell, ctx) => ctx.plan.kind === 'design-system' && cell.round === 'fresh' && !ctx.published && cell.endpoints.advisories === true
const omitAdvisoriesFileOf = (cell) => join(cell.dir, 'omit-advisories.json')

/**
 * 全新專案建好、還沒跑 CI 步驟之前:稽核一次,交給設計系統自己那支判哪幾則只提醒、寫給鏡像拿掉,之後的 setup:all 就看不到它們。
 * 那支不出貨(產品 repo 沒有這一關),所以開子行程、不 import。稽核查不到 = auditBase 判儀器失效;那支結束碼非 0 = 紅。
 */
function quietPreReleaseToolAdvisories(cell, ctx, envs, state, repo) {
  if (!state.mirror || !quietsToolAdvisories(cell, ctx)) return
  const reportFile = join(cell.dir, 'fresh-audit.json')
  writeFileSync(reportFile, JSON.stringify(auditBase(cell, envs, state, repo, 'fresh npm audit(分出只提醒的開發工具公告)', { retryLimit: GOVERNANCE_AUDIT_TRANSIENT_RETRY_LIMIT })))
  const judge = resolve(dirname(fileURLToPath(import.meta.url)), '../gates/static/introduced-tool-advisories.mjs')
  const result = run(`${cell.label} 開發工具公告判定`, [process.execPath, judge, `--fresh-product=${repo.dir}`, `--report=${reportFile}`, `--omit=${omitAdvisoriesFileOf(cell)}`])
  if (result.status !== 0) cell.fail(`開發工具公告判定沒跑完(結束碼 ${result.status}):\n${failureExcerpt(result.output)}`)
  else for (const line of result.stdout.split('\n').filter(Boolean)) cell.note(line)
}

const startMirror = (cell, options) => spawnFakeNpmMirror(options, { workDir: cell.dir, env: { ...process.env, NODE_USE_ENV_PROXY: '1' } })

/** 不帶 token 的請求(主機端發;① ② 的對照組)。 */
function anonymousRequest(url, caPath) {
  return new Promise((done) => {
    const target = new URL(url)
    const options = { method: 'GET', headers: { accept: 'application/json' }, timeout: 30_000, ...(caPath && target.protocol === 'https:' ? { ca: readFileSync(caPath) } : {}) }
    const request = (target.protocol === 'https:' ? httpsRequest : httpRequest)(target, options, (response) => {
      response.resume()
      response.on('end', () => done({ status: response.statusCode }))
    })
    request.on('timeout', () => request.destroy(new Error('timeout')))
    request.on('error', (error) => done({ status: null, error: error.code || error.message }))
    request.end()
  })
}

async function controlAnonymous401(cell, ctx, mirror) {
  const before = mirror.requests().length
  const url = `${mirror.registry}${ctx.plan.init.package.replace('/', '%2f')}`
  const answer = await anonymousRequest(url, ctx.tls?.caPath)
  const logged = mirror.requests().slice(before).some((record) => record.status === 401 && !record.authorization)
  if (answer.status !== 401) cell.fail(`對照組 anonymous-401:不帶 token 的 GET ${url} 回 ${answer.status ?? answer.error}(應為 401)`)
  else if (!logged) instrument(`[${cell.label}] 對照組 anonymous-401 的鏡像紀錄沒有那個 401 —— 量不到就不能說擋下的是認證`)
  else cell.note('對照組 anonymous-401:不帶 token 的請求被鏡像以 401 拒絕(① 要登入、② 匿名被拒)')
}

// ─────────────────────────────────────────────────────────────────────────────
// 消費端的一個 repo:建、跑 CI、斷言
// ─────────────────────────────────────────────────────────────────────────────

/** 消費端環境(不繼承主機的;每格全新 HOME 與 npm 快取)。user = 使用者自己跑的 npm(init、建鎖檔)另加 NODE_EXTRA_CA_CERTS。 */
function consumerEnvironments(cell, ctx) {
  const home = join(cell.dir, 'home')
  mkdirSync(home, { recursive: true })
  const userNpmrc = join(cell.dir, 'user.npmrc')
  if (!existsSync(userNpmrc)) writeFileSync(userNpmrc, '')
  const base = {
    PATH: process.env.PATH,
    HOME: home,
    LANG: 'C.UTF-8',
    TERM: 'dumb',
    ...(process.env.CI ? { CI: process.env.CI } : {}),
    npm_config_cache: join(cell.dir, 'npm-cache'),
    npm_config_userconfig: userNpmrc,
    npm_config_update_notifier: 'false',
    npm_config_fund: 'false',
  }
  if (!cell.plan) {
    // 一般網路那一格:主機有代理(沙箱 / 公司網路)就照用,本機鏡像直連
    const hostProxy = process.env.HTTPS_PROXY || process.env.https_proxy
    if (hostProxy) Object.assign(base, { HTTPS_PROXY: hostProxy, NO_PROXY: ['127.0.0.1', 'localhost', process.env.NO_PROXY || process.env.no_proxy].filter(Boolean).join(',') })
  }
  const withToken = (env, value = ctx.token) => (cell.mode.auth ? { ...env, [TOKEN_VARIABLE]: value } : env)
  const user = withToken({ ...base, ...(ctx.tls ? { NODE_EXTRA_CA_CERTS: ctx.tls.caPath } : {}) })
  return { base, user, setup: withToken(base), withToken, userNpmrc }
}

/**
 * 消費端的 governance/npm-registry.json。官方網址又沒宣告 closedNetwork = 不寫(預設就是官方;GOV-NPM-REGISTRY-001 不收「官方網址 + 沒宣告」,
 * 那是發布後一般網路那一格的真實形狀)。回有沒有寫。
 */
function writeRegistryConfig(dir, cell, registry, { closedNetwork = cell.mode.closedNetwork } = {}) {
  if (registry === CANONICAL_NPM_REGISTRY && !closedNetwork && !cell.mode.auth) return false
  const config = {
    schemaVersion: 1,
    registry,
    ...(cell.mode.auth ? { auth: { kind: 'environment-variable', name: TOKEN_VARIABLE } } : {}),
    ...(closedNetwork ? { closedNetwork: true } : {}),
  }
  mkdirSync(join(dir, dirname(REGISTRY_CONFIG)), { recursive: true })
  writeFileSync(join(dir, REGISTRY_CONFIG), `${JSON.stringify(config, null, 2)}\n`)
  return true
}

function gitCommit(cell, dir, env, message) {
  if (!cell.requireSuccess(cell.consumer('git add', ['git', 'add', '-A'], { cwd: dir, env }), 'git add')) return null
  if (!cell.requireSuccess(cell.consumer('git commit', ['git', ...GIT_IDENTITY, 'commit', '-q', '--allow-empty', '-m', message], { cwd: dir, env }), 'git commit')) return null
  const head = run(`${cell.label} git rev-parse`, ['git', 'rev-parse', 'HEAD'], { cwd: dir })
  const sha = head.stdout.trim()
  if (!/^[0-9a-f]{40}$/.test(sha)) instrument(`讀不到 ${dir} 的 commit`)
  return sha
}

function assertCleanWorktree(cell, dir, label) {
  const status = run(`${cell.label} git status`, ['git', 'status', '--porcelain', '--untracked-files=all'], { cwd: dir })
  if (status.status !== 0) instrument(`git status 失敗:${status.stderr}`)
  if (status.stdout.trim()) cell.fail(`${label}後 worktree 不乾淨:\n${tail(status.stdout, 20)}`)
}

/**
 * init(npm exec,經受測的 registry)→ 設定檔 → git init → 沒有鎖檔才建 → commit。回 { dir, sha } 或 null(已記失敗)。
 * version = init 套件要裝的版號(fresh = 候選;upgrade 的 base = 上一版)。
 */
function buildRepo(cell, ctx, envs, state, { dir, version, closedNetwork, label }) {
  const { mirror, registry } = state
  const before = mirror ? mirror.requests().length : 0
  const init = cell.consumer(`${label} npm exec ${ctx.plan.init.bin}`, ['npm', 'exec', '--yes', `--registry=${registry}`, `--package=${ctx.plan.init.package}@${version}`, '--', ctx.plan.init.bin, dir], { cwd: cell.dir, env: envs.user })
  if (!cell.requireSuccess(init, `(${label})npm exec --package=${ctx.plan.init.package}@${version} -- ${ctx.plan.init.bin}`)) return null
  if (mirror) {
    const file = tarballPath(ctx.plan.init.package, version)
    if (!mirror.requests().slice(before).some((record) => record.method === 'GET' && record.status === 200 && decodePath(record.path) === file)) {
      cell.fail(`⑤(${label})init 那段時間鏡像沒有送出 ${file} —— npm exec 拿到的不是經這個 registry 的套件`)
    } else cell.note(`⑤(${label})init(npm exec)經這個 registry 拿到 ${file}`)
  } else cell.note(`⑤(${label})init(npm exec --registry=${registry})結束碼 0(發布後一般網路沒有鏡像紀錄;裝到的位元組由 ③ 的 integrity 比對)`)
  if (!writeRegistryConfig(dir, cell, registry, { closedNetwork })) cell.note(`(${label})不寫 ${REGISTRY_CONFIG}:預設就是 ${registry}`)
  if (!existsSync(join(dir, '.git')) && !cell.requireSuccess(cell.consumer(`${label} git init`, ['git', 'init', '-q'], { cwd: dir, env: envs.base }), 'git init')) return null
  // 沒有鎖檔(上一版)或鎖檔缺設計系統自己的兩筆(BL-592:套件附的相依鎖)→ 補齊;產品自己的 init 帶完整的鎖就不動它
  const lockPath = join(dir, 'package-lock.json')
  const shippedLock = existsSync(lockPath) ? JSON.parse(readFileSync(lockPath, 'utf8')).packages : null
  if (!shippedLock?.[`node_modules/${DESIGN_SYSTEM_PACKAGE}`]) {
    const lock = cell.consumer(`${label} npm install --package-lock-only`, ['npm', 'install', '--package-lock-only', '--no-audit', '--no-fund', `--registry=${registry}`], { cwd: dir, env: envs.user })
    if (!cell.requireSuccess(lock, `(${label})npm install --package-lock-only(經受測的 registry)`)) return null
    if (shippedLock) {
      const moved = movedLockEntries(shippedLock, JSON.parse(readFileSync(lockPath, 'utf8')).packages)
      if (moved.length) cell.fail(`(${label})補上設計系統兩筆時動到 ${moved.length} 筆已鎖的版本(同一版不同天建出的專案會不同):\n  ${moved.join('\n  ')}`)
      else cell.note(`(${label})套件附的相依鎖 ${Object.keys(shippedLock).length} 筆補上設計系統兩筆後版本與 integrity 全部不變`)
    }
  }
  const sha = gitCommit(cell, dir, envs.base, `${label}: ${ctx.plan.init.package}@${version}`)
  return sha ? { dir, sha } : null
}

/**
 * 這個 repo 自己的 CI → 計畫。讀不到 = 紅(回 null)。
 * 一般網路那一格讀 .github/workflows(GitHub);斷網那一格(BL-576 第 5 點)有 .gitlab-ci.yml 就照它跑(地端 GitLab 的同一串指令),
 * 而且它展開後的檢查要與 GitHub 那份逐項相同(verifyChecksOf;清單只住 package.json 的 verify:consumer,兩份設定都只呼叫它)。
 * 沒有 .gitlab-ci.yml(上一版建的 repo 升級後:它是範本專屬檔,升級不帶進去)→ 照 GitHub 那份跑並記一行。
 */
function repoCiPlan(cell, ctx, dir) {
  const workflowDir = join(dir, '.github/workflows')
  let files = []
  try {
    files = readdirSync(workflowDir).filter((name) => /\.ya?ml$/.test(name)).map((name) => ({ path: `.github/workflows/${name}`, text: readFileSync(join(workflowDir, name), 'utf8') }))
  } catch { /* 沒有 workflows → pickCiWorkflow 丟錯 */ }
  try {
    let packageScripts = null
    try { packageScripts = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).scripts ?? null } catch { packageScripts = null }
    const readRepoFile = (relative) => readFileSync(join(dir, relative), 'utf8')
    const planOptions = { closedNetwork: cell.mode.closedNetwork, scope: cell.mode.ciScope, packageScripts }
    const workflow = pickCiWorkflow(files, ctx.options.ciWorkflow)
    const { job, steps } = readCiWorkflowSteps(workflow.text)
    const githubPlan = planCiSteps(steps, planOptions)
    const gitlab = cell.mode.closedNetwork && !ctx.options.ciWorkflow && existsSync(join(dir, GITLAB_CI_FILE))
      ? readGitlabCiJob(readRepoFile(GITLAB_CI_FILE))
      : null
    const required = gitlab ? gitlabNodeVersion(gitlab.image, readRepoFile) : requiredNodeVersion(steps, readRepoFile)
    const running = pathNodeVersion()
    if (!nodeVersionMatches(required.version, running)) {
      instrument(`[${cell.label}] 這個 repo 的 CI 用 Node ${required.version}(${required.source}),PATH 上的 node 是 ${running}:用那一版重跑(CI 的 setup-node 讀同一個版本檔)`)
    }
    let plan = githubPlan
    let source = `${workflow.path} job ${job}`
    if (gitlab) {
      plan = planCiSteps(gitlab.steps, planOptions)
      source = `${GITLAB_CI_FILE} job ${gitlab.job}`
      const githubChecks = verifyChecksOf(githubPlan).join(' → ')
      const gitlabChecks = verifyChecksOf(plan).join(' → ')
      if (githubChecks !== gitlabChecks) {
        cell.fail(`${GITLAB_CI_FILE} 與 ${workflow.path} 跑的檢查不是同一串(BL-576:清單只住 package.json 的 verify:consumer):GitLab ${gitlabChecks};GitHub ${githubChecks}`)
        return null
      }
      cell.note(`${GITLAB_CI_FILE}(地端 GitLab)與 ${workflow.path} 展開後是同一串檢查:${gitlabChecks};這一格照 GitLab 那份跑`)
    } else if (cell.mode.closedNetwork) cell.note(`這個 repo 沒有 ${GITLAB_CI_FILE}(範本專屬檔,升級不帶進去):照 ${workflow.path} 跑`)
    console.log(`  CI 步驟(${source};Node ${running} = ${required.source} 的 ${required.version}):${plan.map((step) => step.label + (step.skip ? '(跳過)' : '')).join(' → ')}`)
    return { workflow: gitlab ? GITLAB_CI_FILE : workflow.path, plan }
  } catch (error) {
    if (error instanceof InstrumentFailure) throw error
    cell.fail(`讀不到這個 repo 自己的 CI 步驟:${error.message}`)
    return null
  }
}

let pathNode = null
/** PATH 上那支 node 的版本(消費端每一步跑的就是它)。 */
function pathNodeVersion() {
  if (pathNode) return pathNode
  const node = which('node')
  const step = node ? run('node --version', [node, '--version'], { timeoutMs: 30_000 }) : null
  pathNode = step?.status === 0 ? step.stdout.trim() : instrument('PATH 上找不到可執行的 node')
  return pathNode
}

/**
 * provider CLI 那一段(setup:all 裡的 setup-provider-cli-toolchain.mjs)有沒有走這一格的 registry、而且照封閉網路的規則跑。
 * before = 從鏡像的哪一筆請求算起。sync-all 升級時已把它裝好,setup:all 只驗不再下載,所以升級那一輪從 sync-all 開始算。
 */
function providerCliEvidence(cell, dir, setup, mirror, before) {
  const done = /✅ provider CLI toolchain \S+:/.exec(setup.output)?.[0] ?? null
  if (!done) return { ok: false, detail: 'setup:all 輸出沒有「✅ provider CLI toolchain …」完成行' }
  let names = []
  try {
    const lock = JSON.parse(readFileSync(join(dir, 'governance/provider-cli-toolchain.package-lock.json'), 'utf8'))
    names = Object.keys(lock.packages || {}).filter((key) => key.startsWith('node_modules/')).map((key) => key.slice('node_modules/'.length))
  } catch (error) {
    return { ok: false, detail: `讀不到 governance/provider-cli-toolchain.package-lock.json(${error.message})` }
  }
  if (!names.length) return { ok: false, detail: 'provider CLI 鎖檔沒有任何套件' }
  if (mirror) {
    const downloaded = mirror.requests().slice(before).filter((record) => record.method === 'GET' && record.status === 200)
      .map((record) => decodePath(record.path)).filter((file) => names.some((name) => file.startsWith(`/${name}/-/`)))
    if (!downloaded.length) return { ok: false, detail: `安裝那段時間這一格的 registry 沒有送出任何 provider CLI 套件(${names.slice(0, 3).join('、')}…)的 tarball —— 不是經這條封閉的路裝的` }
    return { ok: true, detail: `${done};provider CLI 套件經這一格的 registry 下載 ${downloaded.length} 個(例 ${downloaded[0]})` }
  }
  return { ok: false, detail: '封閉格沒有鏡像紀錄(量不到 provider CLI 走哪個 registry)' }
}

/**
 * governance:check 那一步(CI 寫的,或封閉格補跑):setup:all 已用同一支 checker 在同一棵樹上驗過 → 不重跑,記「已由 setup:all 驗過」;
 * 否則照跑(BL-541 第 6 點;判定在 registry-install-verification.mjs governanceCheckAlreadyVerified)。回 { ran, ok }。
 */
function governanceCheckStep(cell, dir, envs, setup, { label, source }) {
  let packageJson = null
  try { packageJson = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) } catch { packageJson = null }
  let worktreeNow = null
  try { worktreeNow = captureGitVisibleWorktree(dir) } catch (error) { console.log(`  量不到 git 看得到的工作樹:${error.message}`) }
  const decision = governanceCheckAlreadyVerified({ setupStatus: setup?.status, setupOutput: setup?.output, packageJson, worktreeNow })
  if (decision.verified) {
    const detail = `${source}:已由 setup:all 驗過,不重跑(同一支 checker、--hooks-off、同一棵 git 看得到的樹;收據:${decision.evidence.replace(/\n/g, ' ⏎ ')})`
    cell.note(`(${label})${detail}`)
    cell.item(2, label, true, detail)
    return { ran: false, ok: true }
  }
  console.log(`  (${label})governance:check 照跑:${decision.reasons.join(';')}`)
  const check = cell.consumer(`${label} npm run governance:check`, ['npm', 'run', 'governance:check'], { cwd: dir, env: envs.setup, timeoutMs: 20 * MINUTE })
  cell.item(2, label, check.status === 0, `${source}:結束碼 ${check.status}(照跑的原因:${decision.reasons.join(';')})${check.status === 0 ? '' : `\n${failureExcerpt(check.output)}`}`)
  if (check.status === 0) cell.note(`(${label})${source} 通過(照跑:${decision.reasons.join(';')})`)
  else if (!cell.mode.closedNetwork) cell.fail(`(${label})${source} 沒過:\n${failureExcerpt(check.output)}`)
  return { ran: true, ok: check.status === 0, output: check.output }
}

/** 跑這個 repo 自己的 CI 步驟(該格的 ciScope;封閉格另補 build / build-storybook、逐項記五項)。回 { setup } 或 null。 */
function runRepoCi(cell, ctx, envs, dir, options) {
  const { label } = options
  const result = runRepoCiSteps(cell, ctx, envs, dir, options)
  cell.requireItems(label, [1, 2, 3, 5])
  return result
}

function runRepoCiSteps(cell, ctx, envs, dir, { mirror, label, providerCliSince = null }) {
  const ci = repoCiPlan(cell, ctx, dir)
  if (!ci) return null
  let setup = null
  let governanceChecked = false
  const governanceOutputs = []
  for (const step of ci.plan) {
    if (step.skip) {
      cell.note(`(${label})${step.label}:${step.skip}`)
      continue
    }
    if (step.args?.[0] === 'run' && step.args?.[1] === 'governance:check') {
      governanceChecked = true
      const check = governanceCheckStep(cell, dir, envs, setup, { label, source: `CI 的「${step.source}」` })
      if (check.output) governanceOutputs.push(check.output)
      if (!check.ok) return null
      continue
    }
    const before = mirror ? mirror.requests().length : 0
    const argv = step.npx ? ['npx', ...step.source.split(/\s+/).slice(1)] : ['npm', ...step.args]
    const run = () => cell.consumer(`${label} ${step.label}`, argv, { cwd: dir, env: envs.setup, timeoutMs: 20 * MINUTE })
    const result = step.kind === 'a11y' ? measureConsumer(ctx, cell, dir, label, run) : run()
    if (step.kind === 'install') {
      setup = result
      const finished = result.status === 0 && result.output.includes('scope=local-bootstrap')
      cell.item(1, label, finished, finished ? `${step.label}(CI 的「${step.source}」)結束碼 0、印出 scope=local-bootstrap 完成行` : `${step.label} 結束碼 ${result.status}${result.status === 0 ? '、卻沒有 scope=local-bootstrap 完成行' : `,輸出最後幾行:\n${failureExcerpt(result.output)}`}`)
      const notice = result.output.includes(PLAYWRIGHT_BROWSER_NOTICE_CODE)
      cell.item(5, label, notice && result.status === 0, notice ? (result.status === 0 ? `setup:all 印出 ${PLAYWRIGHT_BROWSER_NOTICE_CODE} 而且結束碼 0` : `印了 ${PLAYWRIGHT_BROWSER_NOTICE_CODE},但 setup:all 結束碼 ${result.status}`) : `setup:all 輸出沒有 ${PLAYWRIGHT_BROWSER_NOTICE_CODE}(BL-021:封閉網路裝不到瀏覽器要照實提醒、不得讓 setup:all 失敗)`)
      if (cell.mode.closedNetwork) {
        const provider = providerCliEvidence(cell, dir, result, mirror, providerCliSince ?? before)
        cell.item(3, label, provider.ok, provider.detail)
      }
      if (!cell.requireSuccess(result, `(${label})${step.label}(CI 的「${step.source}」;鎖定安裝 + 簽章 + 弱點 + 治理檢查)`)) return null
      if (!result.output.includes('scope=local-bootstrap')) cell.fail(`(${label})setup:all 結束碼 0 卻沒有印出 scope=local-bootstrap 的完成行`)
      // 消費端政策(governance-dependency-bootstrap.mjs CONSUMER_RELEASE_VULNERABILITY_POLICY):只提醒;每日排程帶 --fail-on-unreviewed-advisory 才判失敗(開 issue)
      const advisory = judgeUnreviewedAdvisoryNotice(result.output, { code: CONSUMER_RELEASE_ADVISORY_CODE, failOnUnreviewedAdvisory: ctx.options.failOnUnreviewedAdvisory })
      if (advisory?.fail) cell.fail(`(${label})已發布的這一版對治理用 npm 樹有沒逐則認列的弱點通報,要在下一版認列或換 npm:\n${advisory.notice}`)
      else if (advisory) cell.note(`(${label})這一版有沒逐則認列的弱點通報(只提醒,不擋發版):\n${advisory.notice}`)
      if (mirror) {
        if (!mirror.requests().slice(before).some((record) => record.method === 'GET' && record.status === 200 && /\/-\/[^/]+\.tgz$/.test(decodePath(record.path)))) {
          cell.fail(`⑤(${label})setup:all 那段時間鏡像沒有送出任何 tarball —— 鎖定安裝沒有經這個 registry`)
        } else cell.note(`⑤(${label})setup:all 的鎖定安裝經這個 registry 下載`)
      }
      continue
    }
    if (step.mustPass) { if (!cell.requireSuccess(result, `(${label})${step.label}`)) return null; continue }
    if (result.status === 0) cell.note(`(${label})${step.label} 通過`)
    else cell.fail(`(${label})${step.label} 沒過:\n${failureExcerpt(result.output)}`)
  }
  if (cell.mode.closedNetwork && !governanceChecked) {
    // 這個 repo 的 CI 沒有 governance:check:照樣驗一次(第 2 項不得因為 CI 沒寫就不驗;setup:all 已驗過同一棵樹就記收據、不重跑)
    const check = governanceCheckStep(cell, dir, envs, setup, { label, source: 'CI 步驟裡沒有 governance:check(補驗)' })
    if (check.output) governanceOutputs.push(check.output)
  }
  if (cell.mode.closedNetwork) {
    // BL-576 第 8 點後半:這一格宣告了 closedNetwork、沒宣告 playwrightBrowserMirror(writeRegistryConfig 不寫它)→ 同一支 checker
    // 檢查有列出設定提示。瀏覽器是否執行由實際 audit:a11y 輸出判斷。
    const named = [setup?.output, ...governanceOutputs].some((output) => String(output ?? '').includes(A11Y_NOT_MEASURED_RULE))
    if (named) cell.note(`(${label})governance:check 指名 ${A11Y_NOT_MEASURED_RULE}（封閉網路未宣告瀏覽器鏡像）`)
    else cell.fail(`(${label})宣告了 closedNetwork，未宣告 playwrightBrowserMirror，setup:all 與 governance:check 的輸出都缺少 ${A11Y_NOT_MEASURED_RULE}`)
  }
  if (cell.mode.closedNetwork) {
    // TT 六條第 ⑥ 條:封閉格確定 build 與 build-storybook 都跑過(package.json 有才跑;CI 步驟已含就不重複)
    let packageJson = null
    try { packageJson = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) } catch (error) { cell.fail(`(${label})讀不到 package.json:${error.message}`) }
    for (const script of packageJson ? extraBuildScripts(packageJson, ci.plan) : []) {
      const extra = cell.consumer(`${label} npm run ${script}(補跑)`, ['npm', 'run', script], { cwd: dir, env: envs.setup, timeoutMs: 20 * MINUTE })
      if (cell.requireSuccess(extra, `⑥(${label})npm run ${script}(CI 步驟沒有、package.json 有,封閉格補跑)`)) cell.note(`⑥(${label})npm run ${script} 通過(CI 步驟沒有,封閉格補跑)`)
    }
    if (packageJson && !packageJson.scripts?.['build-storybook']) cell.note(`⑥(${label})package.json 沒有 build-storybook,不跑`)
    // BL-576(user 2026-12-16「應該不會硬擋天生有環境限制的消費者？」)+ BL-738:宣告 closedNetwork、鎖定版下載不到的這一格,CI 的 a11y 那一步
    // 照實跑一次,判定 judgeClosedCellA11y:主機有 Chrome / Edge(GitHub ubuntu runner 內建 Chrome)→ 要用它量到(印用哪一台、UI 幾何量到);
    // 沒有 → 結束碼 0、印「沒量到」那一行(原因 = 宣告),不得以缺瀏覽器讓整串紅(audit-consumer-a11y.mjs browserMeasurementPlan)。
    // 摘要那一行照實際輸出寫(794ff5b10 前是看到 skip 就寫「沒開瀏覽器」,同一份輸出卻是開了 Chrome 的 INSTRUMENT-FAIL)。
    // 同一格「宣告 closedNetwork + 檢查有錯 → 紅」由 controlVerifyConsumerViolation 跑。
    const hostSystemBrowser = findSystemChromium()
    for (const step of ci.plan.filter((item) => item.kind === 'a11y' && item.skip)) {
      const a11y = measureConsumer(ctx, cell, dir, label, () => cell.consumer(`${label} ${step.label}(宣告受限)`, ['npm', ...step.args], { cwd: dir, env: envs.setup, timeoutMs: 20 * MINUTE }))
      const verdict = judgeClosedCellA11y({ status: a11y.status, output: a11y.output, hostSystemBrowser })
      if (verdict.ok) {
        cell.a11ySummary = verdict.summary
        cell.note(`(${label})${step.label}:${verdict.summary}`)
      } else cell.fail(`(${label})${step.label} 在宣告 closedNetwork 的這一格沒過:${verdict.why}:\n${failureExcerpt(a11y.output)}`)
    }
  }
  const buildRan = cell.mode.closedNetwork || ci.plan.some((step) => step.label === 'npm run build' && !step.skip)
  const built = ['dist/index.html', ...listDirs(join(dir, 'apps')).map((name) => `apps/${name}/dist/index.html`)].filter((path) => existsSync(join(dir, path)))
  if (!buildRan) cell.note(`⑥(${label})這一格只驗安裝(CI 沒有 audit:a11y,a11y 要量的 build 也不跑);建得起來在 http-closed 那一格驗`)
  else if (!built.length) cell.fail(`⑥(${label})CI 步驟全過,卻找不到任何 dist/index.html(建出來的東西在哪?)`)
  else cell.note(`⑥(${label})這個 repo 自己的 CI(${ci.workflow};這一格跑的步驟)全過,建出 ${built.join('、')}`)
  if (buildRan && built.length) verifyStarterNotices(cell, ctx, dir, label)
  return { setup }
}

// 一般與封網都從同一次稽核讀取涵蓋範圍，不多開一次瀏覽器。
function measureConsumer(ctx, cell, dir, label, run) {
  return withStarterMenuChecks(ctx, dir, label, (states) => {
    const result = run()
    cell.a11yCoverage.add(consumerA11yCoverage(result, states))
    return result
  })
}

// Only the DS release fixture owns this demo. Consumers replacing the page
// must never inherit these clicks. Reuse the existing audit and its restrictions.
export function withStarterMenuChecks(ctx, dir, label, run) {
  if (label !== 'fresh' || ctx.plan.kind !== 'design-system') return run()
  const file = join(dir, 'apps/template/audit-states.json')
  if (existsSync(file)) return run()
  const menu = (id, name) => ({ id, role: 'menu', trigger: name, name })
  const states = [
    menu('account', '林雅婷,帳號與設定'),
    ...['訂單編號', '客戶', '件數', '金額', '下單時間'].map((name, index) => menu('column-' + index, name + ' 欄位選單')),
  ]
  writeFileSync(file, JSON.stringify(states), { flag: 'wx' })
  try { return run(states) } finally { rmSync(file) }
}

// The shipped DS starter imports DS and enables its notice plugin. Check that
// this wiring survived npm pack, init and Vite. Existing apps own their Vite
// configuration. Do not infer that upgrading a dependency migrated that file.
export function verifyStarterNotices(cell, ctx, dir, label) {
  if (label !== 'fresh' || ctx.plan.kind !== 'design-system') return
  const output = 'apps/template/dist/THIRD_PARTY_NOTICES.txt'
  try {
    const source = readFileSync(join(dir, 'node_modules', ctx.plan.init.package, 'THIRD_PARTY_NOTICES.md'), 'utf8')
    const text = readFileSync(join(dir, output), 'utf8')
    if (!source.trim() || !text.includes(source)) {
      cell.fail(`(fresh) ${output} 缺少本次安裝的 DS 第三方聲明全文`)
    } else cell.note(`(fresh) ${output} 含本次安裝的 DS 第三方聲明全文`)
  } catch (error) {
    cell.fail(`(fresh) 無法核對 ${output} 與 DS 第三方聲明：${error.message}`)
  }
}

/** setup:all 的安裝提醒(明文 http、封閉網路沒驗的項目)。 */
function assertInstallNotices(cell, setup, label) {
  const output = setup?.output ?? ''
  if (cell.mode.scheme === 'http') {
    for (const needle of ['GOV-NPM-REGISTRY-NOTICE', '明文 http']) if (!output.includes(needle)) cell.fail(`(${label})安裝提醒沒有「${needle}」`)
  }
  if (!cell.endpoints.keys) {
    for (const needle of ['這次沒有驗簽章', '這次沒有查弱點通報']) if (!output.includes(needle)) cell.fail(`(${label})安裝提醒沒有列出「${needle}」`)
  }
}

const servedLocally = (mirror, file) => mirror.requests().some((record) => record.method === 'GET' && record.status === 200 && record.local === true && decodePath(record.path) === file)

/** 各個 npm exec 安裝資料夾(<npm 快取>/_npx/<雜湊>/package-lock.json)的內容;讀不懂的略過(找不到 = 呼叫端判儀器失效)。 */
function readNpxLocks(npmCache) {
  const root = join(npmCache, '_npx')
  return listDirs(root).flatMap((name) => {
    try { return [JSON.parse(readFileSync(join(root, name, 'package-lock.json'), 'utf8'))] } catch { return [] }
  })
}

/**
 * ③ 的 'init-only'(candidateLockRole):產品的 init 套件、建出的 repo 沒宣告它 → 改看 npm exec 那一次拿到的是不是候選。
 * 發布前:鏡像紀錄必須有候選 tarball 的本機 200 GET(鏡像送的就是候選檔的位元組)。發布後(沒有鏡像紀錄):npm exec 裝進 _npx 的那一份
 * 版號相同、來自這個 registry、integrity = npm 讀回;找不到那一份 = 儀器失效(量不到 init 拿到哪一份,不冒充紅綠)。
 */
function assertInitOnlyCandidate(cell, item, { mirror, registry, label, npmCache }) {
  const why = `${item.name} 只用來建 repo(npm exec),建出的 repo 沒有宣告它、不在鎖檔`
  if (mirror) {
    const file = tarballPath(item.name, item.version)
    if (!servedLocally(mirror, file)) cell.fail(`③(${label})${why};鏡像紀錄卻沒有從本機送出 ${file} —— npm exec 拿到的不是這次的候選`)
    else cell.note(`③(${label})${why};候選由鏡像從本機送出 ${file}`)
    return
  }
  if (!npmCache) instrument(`[${cell.label}](${label})發布後模式判 ${item.name} 要 npm exec 用的 npm 快取位置`)
  const installed = npxInstalledEntry(readNpxLocks(npmCache), item)
  if (!installed) instrument(`[${cell.label}](${label})${why};npm exec 的安裝資料夾 ${join(npmCache, '_npx')} 也找不到 ${item.name}@${item.version} —— 量不到 init 拿到的是哪一份`)
  if (typeof installed.resolved !== 'string' || registryDownloadPath(installed.resolved, registry).path === null) cell.fail(`③(${label})npm exec 裝的 ${item.name}@${item.version} 來自 ${installed.resolved},不在 ${registry} 底下`)
  else if (item.integrity && installed.integrity !== item.integrity) cell.fail(`③(${label})npm exec 裝的 ${item.name}@${item.version} integrity ≠ ${item.source}(拿到的不是這次的套件)`)
  else cell.note(`③(${label})${why};npm exec 裝進 _npx 的 ${item.name}@${item.version} 來自 ${registry}、integrity = ${item.source}`)
}

/**
 * ③ ④:鎖檔逐筆對本格鏡像紀錄;候選與設計系統的 tarball 經這個 registry。發布後模式沒有鏡像:resolved 全在官方 + integrity = npm 讀回。
 * npmCache = 消費端的 npm 快取(npm_config_cache;發布後的 'init-only' 要讀 npm exec 的 _npx)。
 * 匯出給 scripts/tests/lib/test-registry-install-verification.mjs 以設計系統與產品兩種角色的鎖檔兩面對照(BL-544)。
 */
export function assertLockThroughRegistry(cell, ctx, dir, { registry, mirror, label, npmCache = null }) {
  const lock = JSON.parse(readFileSync(join(dir, 'package-lock.json'), 'utf8'))
  // npm ci 實際裝了什麼(npm 寫出的隱藏鎖檔):optional 而且沒裝的才不算漏
  const hiddenLock = join(dir, 'node_modules', '.package-lock.json')
  if (!existsSync(hiddenLock)) instrument(`[${cell.label}](${label})沒有 node_modules/.package-lock.json —— 讀不到 npm ci 實際裝了什麼`)
  const installed = JSON.parse(readFileSync(hiddenLock, 'utf8')).packages
  const report = lockDownloadReport({ lock, registry, requests: mirror ? mirror.requests() : [], installed })
  if (report.checked < 50) instrument(`[${cell.label}](${label})鎖檔只有 ${report.checked} 筆 resolved(全新專案應有數百筆)—— 不是真的安裝結果`)
  if (report.outside.length) cell.fail(`④(${label})鎖檔有 ${report.outside.length} 筆的實際下載網址不在 ${registry} 底下:\n  ${report.outside.join('\n  ')}`)
  if (mirror) {
    const replaced = report.replaced ? `(其中 ${report.replaced} 筆鎖檔記 ${CANONICAL_NPM_REGISTRY} 的網址,npm 預設 replace-registry-host 改向這個 registry 同一段路徑)` : ''
    if (report.missing.length) cell.fail(`④(${label})鎖檔有 ${report.missing.length} 筆在本格鏡像紀錄裡沒有 200 下載:\n  ${report.missing.join('\n  ')}`)
    else cell.note(`④(${label})鎖檔 ${report.checked} 筆 resolved 逐筆比對:${report.downloaded} 筆經這個 registry 下載${replaced}、${report.optionalSkipped.length} 筆是 optional、npm ci 實際沒裝的 optional`)
  } else if (!report.outside.length) cell.note(`④(${label})鎖檔 ${report.checked} 筆 resolved 全在 ${registry} 底下(發布後一般網路沒有鏡像紀錄)`)
  let manifest = null
  try { manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) } catch { /* 只有產品的 init 套件不在鎖檔時才要它;那時 candidateLockRole 判儀器失效 */ }
  for (const item of ctx.expected) {
    const entry = lock.packages?.[`node_modules/${item.name}`]
    const role = candidateLockRole({ kind: ctx.plan.kind, initPackage: ctx.plan.init.package, item, entry, manifest })
    if (role === 'absent') continue
    if (role === 'missing') { cell.fail(`③(${label})鎖檔沒有 node_modules/${item.name}`); continue }
    if (role === 'init-only') { assertInitOnlyCandidate(cell, item, { mirror, registry, label, npmCache }); continue }
    if (entry.version !== item.version) cell.fail(`③(${label})鎖檔 ${item.name} 版號 ${entry.version} ≠ ${item.version}`)
    if (item.integrity && entry.integrity !== item.integrity) cell.fail(`③(${label})鎖檔 ${item.name} integrity ≠ ${item.source}(裝到的不是這次的套件)`)
    if (mirror && item.local) {
      const file = tarballPath(item.name, item.version)
      if (!servedLocally(mirror, file)) cell.fail(`③(${label})鏡像沒有從本機送出 ${file}`)
    }
  }
  const designSystem = lock.packages?.[`node_modules/${DESIGN_SYSTEM_PACKAGE}`]
  if (designSystem?.resolved && mirror) {
    // 與 ④ 同一支換算:產品鎖檔記官方網址時,npm 向這個 registry 同一段路徑取設計系統的 tarball
    const { path: file } = registryDownloadPath(designSystem.resolved, registry)
    if (file === null || !mirror.requests().some((record) => record.method === 'GET' && record.status === 200 && decodePath(record.path) === file)) cell.fail(`③(${label})鏡像紀錄沒有設計系統的 tarball ${file ?? designSystem.resolved}`)
    else cell.note(`③(${label})候選與設計系統(${designSystem.version})的 tarball 都經這個 registry`)
  }
}

/**
 * 各形狀裝出的是同一份位元組(BL-525 第 3 點;判定 registry-install-verification.mjs installedCandidateProblems):npm ci 實際裝進
 * node_modules 的被測套件(隱藏鎖檔)= 候選位元組 / npm 讀回的 integrity。放在 assertLockThroughRegistry 之外、緊接它呼叫,讀同一份隱藏鎖檔。
 */
function assertInstalledCandidate(cell, ctx, dir, label) {
  const hiddenLock = join(dir, 'node_modules', '.package-lock.json')
  if (!existsSync(hiddenLock)) instrument(`[${cell.label}](${label})沒有 node_modules/.package-lock.json —— 讀不到 npm ci 實際裝了什麼`)
  const installed = JSON.parse(readFileSync(hiddenLock, 'utf8')).packages
  const lock = JSON.parse(readFileSync(join(dir, 'package-lock.json'), 'utf8'))
  let manifest = null
  try { manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) } catch { /* 只有產品的 init 套件沒裝時才要它;那時 candidateLockRole 判儀器失效 */ }
  // 產品的 init 套件('init-only',BL-544)不在 node_modules:與 assertLockThroughRegistry 同一支 candidateLockRole 判,位元組由 npm exec 那一次判
  const problems = installedCandidateProblems({ installed, expected: ctx.expected, kind: ctx.plan.kind, initPackage: ctx.plan.init.package, lock, manifest })
  for (const problem of problems) cell.fail(`③(${label})${problem}`)
  if (!problems.length) cell.note(`③(${label})npm ci 實際裝進 node_modules 的 ${ctx.expected.filter((item) => installed[`node_modules/${item.name}`]).map((item) => `${item.name}@${item.version}`).join('、')} = ${ctx.expected[0]?.source ?? '基準'}(各形狀裝出的是同一份位元組)`)
}

/** 鏡像的稽核端點:有轉送 = 200;沒轉送(closed)= 404,而且安裝真的先問過。 */
function assertAuditRoutes(cell, mirror, label) {
  const requests = mirror.requests()
  const status = cell.endpoints.keys ? 200 : 404
  const asked = (predicate) => requests.some((record) => record.status === status && predicate(record))
  if (!asked((record) => record.path === '/-/npm/v1/keys')) cell.fail(`(${label})鏡像紀錄沒有回 ${status} 的 /-/npm/v1/keys(簽章稽核沒有先問這個 registry)`)
  if (!asked((record) => record.method === 'POST' && record.path.startsWith('/-/npm/v1/security/advisories/'))) cell.fail(`(${label})鏡像紀錄沒有回 ${status} 的弱點端點(弱點稽核沒有先問這個 registry)`)
}

// ─────────────────────────────────────────────────────────────────────────────
// 對照組
// ─────────────────────────────────────────────────────────────────────────────

function expectRed(cell, step, label, { needles = [], pattern = null, secrets = [] }) {
  if (step.status === 0) { cell.fail(`對照組 ${label} 應該紅卻綠了`); return false }
  const missing = needles.filter((needle) => !step.output.includes(needle))
  const matched = pattern ? step.output.match(pattern)?.[0] ?? null : true
  const leaked = secrets.filter((secret) => secret && step.output.includes(secret))
  if (missing.length || !matched) { cell.fail(`對照組 ${label} 紅了,但沒有指名 ${[...missing, ...(matched ? [] : [String(pattern)])].join(' / ')}:\n${tail(step.output, 30)}`); return false }
  if (leaked.length) { cell.fail(`對照組 ${label} 的輸出洩漏了 ${leaked.length} 個祕密值`); return false }
  cell.note(`對照組 ${label}:照預期紅,指名 ${[...needles, ...(pattern ? [matched] : [])].join(' / ')}`)
  return true
}

const dependenciesOnly = (cell, dir, env, label) => cell.consumer(label, ['node', join(dir, 'scripts/setup-governance.mjs'), '--dependencies-only', '--root', dir], { cwd: dir, env, timeoutMs: 20 * MINUTE })

/**
 * 對照組 (offline)(BL-541 第 5 點「① 把網路關掉要紅」):同一個 init(npm exec、同一個 registry 網址)改在沒有任何外連的命名空間
 * (這一格自己的子網;先跑隔離對照組證明它真的斷網)、全新 npm 快取、不帶主機代理裡跑 → 必須失敗,而且失敗的是連線(OFFLINE_FAILURE)。
 */
async function controlOffline(cell, ctx, envs, state) {
  const plan = isolationPlan({ index: cell.mode.index, tag: planTag })
  setupIsolation(plan, cell.dir)
  try {
    await verifyIsolation(cell, { plan, label: '(offline) 用的命名空間' })
    const env = { ...envs.user, npm_config_cache: join(cell.dir, 'control-offline-cache'), npm_config_fetch_retries: '0', HTTPS_PROXY: undefined, NO_PROXY: undefined }
    const saved = cell.plan
    cell.plan = plan
    let step
    try {
      step = cell.consumer('control-offline npm exec', ['npm', 'exec', '--yes', `--registry=${state.registry}`, `--package=${ctx.plan.init.package}@${ctx.plan.init.version}`, '--', ctx.plan.init.bin, join(cell.dir, 'control-offline')], { cwd: cell.dir, env, timeoutMs: 5 * MINUTE })
    } finally {
      cell.plan = saved
    }
    expectRed(cell, step, '(offline) 同一個 init 在斷網的命名空間、全新快取裡跑', { pattern: OFFLINE_FAILURE })
  } finally {
    teardownIsolation(plan)
  }
}

async function freshControls(cell, ctx, envs, repo, state) {
  const { dir } = repo
  const configPath = join(dir, REGISTRY_CONFIG)
  // 發布後一般網路那一格沒有設定檔(預設官方):還原 = 刪掉對照組寫的那一份
  const configBytes = existsSync(configPath) ? readFileSync(configPath) : null
  const restoreConfig = () => { if (configBytes) writeFileSync(configPath, configBytes); else rmSync(configPath, { force: true }) }
  const controls = cell.mode.controls[ctx.published ? 'published' : 'fresh']
  if (controls.includes('offline')) await controlOffline(cell, ctx, envs, state)
  const secrets = [ctx.token, ctx.wrongToken]
  if (controls.includes('h1')) {
    const bare = join(cell.dir, 'control-h1')
    mkdirSync(bare)
    writeFileSync(join(bare, 'package.json'), readFileSync(join(dir, 'package.json')))
    const before = state.mirror.requests().length
    const step = cell.consumer('control-h1', ['npm', 'install', '--package-lock-only', '--no-audit', '--no-fund', `--registry=${state.registry}`], { cwd: bare, env: { ...envs.user, [TOKEN_VARIABLE]: undefined }, timeoutMs: 5 * MINUTE })
    expectRed(cell, step, `(h1) 使用者的 npm 沒設 ${TOKEN_VARIABLE}`, { needles: ['E401'], secrets })
    if (existsSync(join(bare, 'package-lock.json'))) cell.fail('對照組 (h1) 沒帶 token 卻寫出了 package-lock.json')
    if (!state.mirror.requests().slice(before).some((record) => record.status === 401)) instrument(`[${cell.label}] 對照組 (h1) 的鏡像紀錄沒有 401`)
  }
  if (controls.includes('h2')) {
    const before = state.mirror.requests().length
    expectRed(cell, dependenciesOnly(cell, dir, envs.base, 'control-h2'), `(h2) setup 沒設 ${TOKEN_VARIABLE}`, { needles: ['GOV-NPM-REGISTRY-001', TOKEN_VARIABLE], secrets })
    const sent = state.mirror.requests().length - before
    if (sent) cell.fail(`對照組 (h2) 沒給 token 卻有 ${sent} 個請求送到鏡像 —— 應該在連網前就停下`)
  }
  if (controls.includes('h3')) {
    const before = state.mirror.requests().length
    expectRed(cell, dependenciesOnly(cell, dir, envs.withToken(envs.base, ctx.wrongToken), 'control-h3'), '(h3) setup 給錯的 token', { needles: ['HTTP 401'], secrets })
    if (!state.mirror.requests().slice(before).some((record) => record.status === 401)) instrument(`[${cell.label}] 對照組 (h3) 的鏡像紀錄沒有 401`)
  }
  if (controls.includes('c')) {
    const secret = `s3cret-${randomBytes(6).toString('hex')}`
    writeFileSync(configPath, `${JSON.stringify({ schemaVersion: 1, registry: state.registry.replace('://', `://ci-user:${secret}@`) }, null, 2)}\n`)
    expectRed(cell, dependenciesOnly(cell, dir, envs.setup, 'control-c'), '(c) registry 網址帶帳密', { needles: ['GOV-NPM-REGISTRY-001'], secrets: [secret, ...secrets] })
    restoreConfig()
  }
  if (controls.includes('a')) await controlAdvisoryRows(cell, dir, envs.setup)
  if (controls.includes('e')) {
    writeFileSync(configPath, `${JSON.stringify({ schemaVersion: 1, registry: CONTROL_E_REGISTRY }, null, 2)}\n`)
    expectRed(cell, dependenciesOnly(cell, dir, envs.setup, 'control-e'), '(e) registry 網址改 ftp://(每一版都擋的 scheme)', { needles: ['GOV-NPM-REGISTRY-001'] })
    restoreConfig()
  }
  if (controls.includes('i')) {
    writeRegistryConfig(dir, cell, state.registry, { closedNetwork: false })
    expectRed(cell, dependenciesOnly(cell, dir, envs.setup, 'control-i'), '(i) 封閉網路拿掉 closedNetwork 宣告', { needles: ['GOV-NPM-REGISTRY-002'] })
    restoreConfig()
  }
  if (controls.includes('d')) {
    await state.mirror.stop()
    state.mirror = await startMirror(cell, { ...state.mirrorOptions, tamper: ['npm'] })
    expectRed(cell, dependenciesOnly(cell, dir, envs.setup, 'control-d'), '(d) 同網址改送竄改過的 npm tarball', { needles: ['SHA-512 differs from the committed lock'] })
    const lockedNpm = JSON.parse(readFileSync(join(dir, 'package-lock.json'), 'utf8')).packages?.['node_modules/npm']?.version
    if (!state.mirror.requests().some((record) => record.tampered === true && record.path === `/npm/-/npm-${lockedNpm}.tgz`)) instrument(`[${cell.label}] 對照組 (d) 的鏡像紀錄沒有送出竄改過的 npm tarball`)
  }
  assertCleanWorktree(cell, dir, '對照組還原')
}

/**
 * 對照組 (a):拿掉消費端副本裡現在放行的弱點豁免列 → 逐列指名。消費端政策下,這幾列打的若整筆關在治理用 npm 樹(修補層別名已驗),
 * 結果是「結束碼 0 + CONSUMER_RELEASE_ADVISORY_CODE 提醒逐列指名」(上面 setup:all 那一步看到這個代號就判失敗,發版閘一樣擋);否則照舊紅。兩種都要逐列指名。
 */
async function controlAdvisoryRows(cell, dir, env) {
  const bootstrapPath = join(dir, BOOTSTRAP_LIB)
  const bytes = readFileSync(bootstrapPath)
  const module = await import(`${pathToFileURL(bootstrapPath).href}?control-a=${Date.now()}`)
  const rows = selectAdvisoryControlRows(module.TAR_ADVISORY_DISPOSITIONS, new Date().toISOString().slice(0, 10))
  if (!rows.length) instrument(`[${cell.label}] 對照組 (a) 做不出來:消費端副本沒有現在放行的豁免列`)
  writeFileSync(bootstrapPath, withoutDispositionRows(bytes.toString('utf8'), rows, '(a)'))
  try {
    const step = dependenciesOnly(cell, dir, env, 'control-a')
    const needles = rows.map((row) => `not-in-allowlist:${row.url}`)
    if (step.status === 0) {
      const missing = [CONSUMER_RELEASE_ADVISORY_CODE, ...needles].filter((needle) => !step.output.includes(needle))
      if (missing.length) cell.fail(`對照組 (a) 拿掉 ${rows.length} 列現在放行的弱點豁免:結束碼 0,但沒有指名 ${missing.join(' / ')}:\n${tail(step.output, 30)}`)
      else cell.note(`對照組 (a) 拿掉 ${rows.length} 列現在放行的弱點豁免:照預期印 ${CONSUMER_RELEASE_ADVISORY_CODE} 並逐列指名`)
    } else expectRed(cell, step, `(a) 拿掉 ${rows.length} 列現在放行的弱點豁免`, { needles })
  } finally {
    writeFileSync(bootstrapPath, bytes)
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 回合
// ─────────────────────────────────────────────────────────────────────────────

function authLine(cell, envs, registry) {
  if (cell.mode.auth) writeFileSync(envs.userNpmrc, `${registry.replace(/^https?:/, '')}:_authToken=\${${TOKEN_VARIABLE}}\n`)
}

/**
 * BL-576 第 4 點(兩面,斷網格全新回合):上面那個 repo 的 CI 步驟全綠(= 修好的那一面)之後,放一個故意違規的產品檔,
 * 照文件那一行 npm run verify:consumer 跑 → 必須非 0、輸出指名那個檔,而且紅在 typecheck(tsc 的 TS2322)——
 * 這一格宣告了 closedNetwork,同時是協調者 2026-12-16 要的「宣告受限 + typecheck 錯 → 紅」那一面(user:「應該不會硬擋天生有環境限制的消費者？」
 * 只放寬天生做不到的瀏覽器量測,環境做得到的照擋)。違規內容只有型別錯(數字型別給布林值),不碰字串與 import,
 * 免得前面的 governance:check 先因別的規則紅、量不到 typecheck(M37:要證的是 typecheck 擋,不是「有東西紅」)。
 * 跑完一定刪掉並確認工作樹回到乾淨。package.json 沒有 verify:consumer(產品自己的範本沒有)→ 記一行不跑。
 */
export function controlVerifyConsumerViolation(cell, envs, dir) {
  let scripts = {}
  try { scripts = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).scripts ?? {} } catch { scripts = {} }
  if (typeof scripts['verify:consumer'] !== 'string') { cell.note('(fresh)package.json 沒有 verify:consumer:不跑違規對照組'); return }
  const app = listDirs(join(dir, 'apps')).find((name) => existsSync(join(dir, 'apps', name, 'src')))
  if (!app) { cell.fail('(fresh)verify:consumer 違規對照組找不到 apps/<名稱>/src 放違規檔'); return }
  const relativePath = `apps/${app}/src/verify-consumer-control.ts`
  writeFileSync(join(dir, relativePath), 'export const verifyConsumerControl: number = true\n')
  let result
  try {
    result = cell.consumer('fresh npm run verify:consumer(違規對照組)', ['npm', 'run', 'verify:consumer'], { cwd: dir, env: envs.setup, timeoutMs: 20 * MINUTE })
  } finally {
    rmSync(join(dir, relativePath), { force: true })
  }
  const output = String(result?.output ?? '')
  const named = output.includes('verify-consumer-control.ts')
  // tsc 兩種輸出格式:非終端機「檔(行,欄): error TS…」、--pretty「檔:行:欄 - error TS…」
  const typecheck = /verify-consumer-control\.ts(?:\(\d+,\d+\):|:\d+:\d+ -) error TS2322/.test(output)
  if (result?.status !== 0 && named && typecheck) cell.note(`(fresh)違規對照組:放了 ${relativePath}(型別錯)→ npm run verify:consumer 結束碼 ${result.status},紅在 typecheck(TS2322)並指名該檔;拿掉後(上面 CI 步驟)全綠`)
  else cell.fail(`(fresh)違規對照組:放了 ${relativePath}(型別錯),npm run verify:consumer 結束碼 ${result?.status}${named ? '' : '、輸出沒有指名該檔'}${typecheck ? '' : '、不是紅在 typecheck(找不到 TS2322)'}(必須紅在 typecheck 並指名):\n${failureExcerpt(output)}`)
  assertCleanWorktree(cell, dir, 'verify:consumer 違規對照組')
}

async function freshRound(cell, ctx, state) {
  const envs = consumerEnvironments(cell, ctx)
  authLine(cell, envs, state.registry)
  const repo = buildRepo(cell, ctx, envs, state, { dir: join(cell.dir, 'repo'), version: ctx.plan.init.version, closedNetwork: cell.mode.closedNetwork, label: 'fresh' })
  if (!repo) { cell.requireItems('fresh', [1, 2, 3, 5]); return }
  quietPreReleaseToolAdvisories(cell, ctx, envs, state, repo)
  const ci = runRepoCi(cell, ctx, envs, repo.dir, { mirror: state.mirror, label: 'fresh' })
  if (!ci) return
  assertInstallNotices(cell, ci.setup, 'fresh')
  if (state.mirror) assertAuditRoutes(cell, state.mirror, 'fresh')
  assertLockThroughRegistry(cell, ctx, repo.dir, { registry: state.registry, mirror: state.mirror, label: 'fresh', npmCache: envs.base.npm_config_cache })
  assertInstalledCandidate(cell, ctx, repo.dir, 'fresh')
  assertCleanWorktree(cell, repo.dir, 'CI 步驟')
  if (cell.failures.length) return
  if (cell.mode.closedNetwork) controlVerifyConsumerViolation(cell, envs, repo.dir)
  if (cell.failures.length) return
  await freshControls(cell, ctx, envs, repo, state)
  if (cell.failures.length || !advanceRuns(cell.mode, { round: 'fresh', published: Boolean(ctx.published) })) return
  await advanceToSimulatedNext(cell, ctx, envs, repo, state)
}

/**
 * 前進(BL-525 suggestion 1 括號;判定與模擬版號在 registry-install-verification.mjs advanceRuns / simulateNextManifests / advanceProblems):
 * 候選建出、CI 步驟與對照組都過的全新專案,用候選自帶的升級程式升到模擬的下一版(候選位元組只改版號重新打包,同一個鏡像送出)。
 */
async function advanceToSimulatedNext(cell, ctx, envs, repo, state) {
  const { advance } = ctx.plan
  const from = ctx.plan.init.version
  if (advance.kind === 'missing') { cell.fail(`前進:${advance.reason}`); return }
  const designSystem = ctx.plan.kind === 'design-system'
  const modulePath = join(repo.dir, ADVANCE_MODULE)
  if (designSystem && !existsSync(modulePath)) { cell.fail(`前進:候選建出的專案沒有 ${ADVANCE_MODULE}(sync-all --apply 呼叫的升級交易)`); return }
  const simulated = packSimulatedNext(cell, ctx, envs)
  const target = designSystem ? DESIGN_SYSTEM_PACKAGE : advance.package
  const to = simulated.find((item) => item.name === target)?.version
  if (!to) instrument(`[${cell.label}] 前進:模擬的下一版裡沒有 ${target}`)
  await state.mirror.stop()
  state.mirror = await startMirror(cell, { ...state.mirrorOptions, localTarballs: [...state.mirrorOptions.localTarballs, ...simulated.map((item) => item.path)] })
  let step
  let result = null
  let program
  if (designSystem) {
    program = `建出的專案自己的 ${ADVANCE_MODULE}(sync-all --apply 的同一支,一般網路停在弱點差集)`
    ;({ result, ...step } = runUpgradeTransaction(cell, 'advance', { dir: repo.dir, baseSha: repo.sha, candidate: to, env: envs.setup, module: modulePath }))
  } else {
    program = `${advance.bin}(npm exec --package=${target}@${to})`
    step = cell.consumer(`advance ${advance.bin}`, ['npm', 'exec', '--yes', `--registry=${state.registry}`, `--package=${target}@${to}`, '--', advance.bin], { cwd: repo.dir, env: envs.user })
  }
  const file = tarballPath(target, to)
  const served = state.mirror.requests().some((record) => record.method === 'GET' && record.status === 200 && decodePath(record.path) === file)
  if (designSystem) cell.upgradeAudit = upgradeAuditSummary(result)
  const problems = advanceProblems({ kind: ctx.plan.kind, from, to, program, step, served, result, simulated })
  for (const problem of problems) cell.fail(`前進:${problem}`)
  if (problems.length && step.status !== 0) cell.fail(`前進的升級程式輸出(失敗行與最後幾行):\n${failureExcerpt(step.output)}`)
  if (!problems.length) cell.note(`前進:候選 ${from} 建的全新專案,用${program}升到模擬的下一版 ${to}(候選位元組只改版號重新打包、鏡像送出 ${file})結束碼 0${designSystem ? ';裝進去的兩個套件 = 模擬版的位元組' : ''}`)
}

/** 模擬的下一版:每個候選解開、package.json 照 simulateNextManifests 改、npm pack 重打。回 [{ name, version, path, integrity }]。 */
function packSimulatedNext(cell, ctx, envs) {
  const root = join(cell.dir, 'advance')
  const destination = join(root, 'packed')
  mkdirSync(destination, { recursive: true })
  const simulated = simulateNextManifests(ctx.candidates.map((item) => item.manifest))
  // 重打用自己的快取:npm pack 會把打出來的位元組寫進它用的那份快取;寫進受測專案的快取(envs.base)→ 升級拿同一個 integrity 直接讀快取、
  // 鏡像收不到 tarball,「鏡像送出下一版」永遠驗不到(0.1.0-beta.167 候選 TT 實測 https-open 前進誤紅)
  const packEnv = { ...envs.base, npm_config_cache: join(root, 'pack-cache') }
  return simulated.map((entry, index) => {
    const candidate = ctx.candidates[index]
    const source = join(root, `source-${index}`)
    extractTarball(readFileSync(candidate.path), source)
    const manifestPath = join(source, 'package', 'package.json')
    if (JSON.parse(readFileSync(manifestPath, 'utf8')).name !== entry.name) instrument(`[${cell.label}] 前進:解開的 ${candidate.path} 不是 ${entry.name}`)
    writeFileSync(manifestPath, `${JSON.stringify(entry.manifest, null, 2)}\n`)
    const before = new Set(readdirSync(destination))
    const pack = run(`pack advance ${entry.name}`, [which('npm'), 'pack', join(source, 'package'), '--pack-destination', destination, '--json', '--ignore-scripts'], { cwd: cell.dir, env: packEnv })
    const packed = readdirSync(destination).filter((name) => name.endsWith('.tgz') && !before.has(name))
    if (pack.status !== 0 || packed.length !== 1) instrument(`[${cell.label}] 前進:${entry.name}@${entry.to} 重新打包失敗:\n${tail(pack.output, 20)}`)
    const path = join(destination, packed[0])
    const integrity = sha512(readFileSync(path))
    if (integrity === candidate.integrity) instrument(`[${cell.label}] 前進:${entry.name} 重打的位元組與候選相同 —— 沒有造出下一版`)
    if (npmCacheHoldsIntegrity(envs.base.npm_config_cache, integrity, { exists: existsSync }) !== false) instrument(`[${cell.label}] 前進:${entry.name}@${entry.to} 重打的位元組已在受測專案的 npm 快取裡(或判不出)—— 升級會直接讀快取、鏡像收不到 tarball,前進驗不到`)
    return Object.freeze({ name: entry.name, version: entry.to, path, integrity })
  })
}

/** base 的 `npm audit --json`(經受測的 registry;只讀鎖檔)。回不出合格報告 = 儀器失效(判不了,不是被測物的錯)。 */
function auditBase(cell, envs, state, base, label, { retryLimit = 1 } = {}) {
  let step
  let report = null
  // 弱點端點暫時性的 502 / 503 / 504、逾時:次數與退避同鎖定安裝的稽核;其他失敗不重試
  for (let attempt = 1; ; attempt += 1) {
    step = cell.consumer(label, ['npm', 'audit', '--json', '--package-lock-only', `--registry=${state.registry}`], { cwd: base.dir, env: envs.user })
    try { report = JSON.parse(step.stdout) } catch { report = null }
    if (report?.auditReportVersion === 2 || attempt >= retryLimit || !isTransientAdvisoryEndpointFailure(new Error(`npm audit advisory endpoint failed:${step.output}`))) break
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, GOVERNANCE_AUDIT_TRANSIENT_BACKOFF_MS * attempt)
  }
  if (![0, 1].includes(step.status) || report?.auditReportVersion !== 2) {
    instrument(`[${cell.label}] (${label})npm audit 沒回合格的報告(結束碼 ${step.status}):\n${tail(step.output, 5)}`)
  }
  return report
}

/**
 * 升級回合的 base = 上一版 + 產品自己該做的相依修補(判法與理由見 registry-install-verification.mjs ownCriticalRemediations):
 * 像真的產品一樣 `npm install --save-exact [--save-dev] [--workspace=<w>… --include-workspace-root] <名字>@<修法版號>`(修法在宣告範圍內的用 `npm update`),
 * commit 後 base.sha 換成這一筆。位置 = 根目錄 + 鎖檔裡的 workspace(packages 的鍵不含 node_modules/ 的那幾個)。
 * 同一個套件的所有宣告處放在同一條指令(本機實跑 npm 11.9.0、上一版範本:先升根目錄、再另下 --workspace=apps/template 那一條,
 * npm 回「up to date」不改 apps/template/package.json,鎖檔留著 apps/template/node_modules/vite 6.4.5;同一條就兩處都改、鎖檔收成一份 6.4.6)。
 * 宣告處不同的套件分開下(合在一起會把套件加進沒宣告它的位置)。
 * 修完再稽核一次,修過的還是 critical = 紅(修補沒生效,不往下升)。沒有要修的只記一行。回 false = 已記紅,不往下跑。
 * 匯出只給本機兩面對照用(假的 cell 直接跑,真 npm、真的上一版範本);正式只由 upgradeRound 呼叫。
 */
export function remediateBaseOwnCritical(cell, envs, state, base, ctx) {
  const before = auditBase(cell, envs, state, base, 'upgrade base npm audit')
  const lock = JSON.parse(readFileSync(join(base.dir, 'package-lock.json'), 'utf8'))
  const locations = ['', ...Object.keys(lock.packages || {}).filter((key) => key && !key.split('/').includes('node_modules'))]
  const manifests = Object.fromEntries(locations.map((location) => [location, JSON.parse(readFileSync(join(base.dir, location, 'package.json'), 'utf8'))]))
  const { fixes, left } = ownCriticalRemediations(before, manifests, { candidates: ctx.expected.map((item) => item.name), lock })
  for (const item of left) cell.note(`upgrade base 不代修 critical ${item.name}:${item.reason}(由升級演練或升級後的 CI 核對候選)`)
  if (!fixes.length) { cell.note('upgrade base 沒有產品自己要先修的 critical'); return true }
  const common = ['--package-lock-only', '--no-audit', '--no-fund', '--ignore-scripts', `--registry=${state.registry}`]
  for (const argv of remediationCommands(fixes, { options: common })) {
    if (!cell.requireSuccess(cell.consumer(`upgrade base npm ${argv[1]}`, argv, { cwd: base.dir, env: envs.user }), `(upgrade base)產品自己先修 critical:${argv.join(' ')}`)) return false
  }
  const after = auditBase(cell, envs, state, base, 'upgrade base npm audit(修後)')
  const still = fixes.filter((fix) => after.vulnerabilities?.[fix.name]?.severity === 'critical').map((fix) => fix.name)
  if (still.length) { cell.fail(`upgrade base 照修法升了,${still.join(', ')} 還是 critical`); return false }
  const described = fixes.map((fix) => `${fix.name}${fix.version ? ` → ${fix.version}` : '(範圍內更新)'}(${fix.targets.map((target) => target.location || '根目錄').join('、')})`).join(';')
  const sha = gitCommit(cell, base.dir, envs.base, `product: fix own critical dependencies before upgrading (${described})`)
  if (!sha) return false
  base.sha = sha
  cell.note(`upgrade base 先做產品自己該做的相依修補:${described}(上一版範本釘的相依事後公布 critical;修後稽核不再是 critical),protected base 換成 ${sha.slice(0, 12)}`)
  return true
}

const NOTICES_PLUGIN_IMPORT = "import { thirdPartyNoticesPlugin } from '@qijenchen/storybook-config/addons/third-party-notices/preset'"
/**
 * 升級說明教產品自己做的那一步(@qijenchen/storybook-config README「一般 Vite 網站要隨建置附上聲明時」):保留原有設定與外掛,只加匯入與呼叫。
 * 回加好的全文;已經有 → null;找不到 plugins 陣列 → 丟例外(不猜)。
 */
export function withNoticesPlugin(source) {
  if (/\bthirdPartyNoticesPlugin\s*\(/.test(source)) return null
  const open = /\bplugins\s*:\s*\[/.exec(source)
  let end = -1
  for (let index = open ? open.index + open[0].length : source.length, depth = 1; index < source.length; index++) {
    if ('[({'.includes(source[index])) depth++
    else if ('])}'.includes(source[index]) && --depth === 0) { end = index; break }
  }
  if (end < 0) throw new Error('找不到 plugins 陣列')
  const plugins = source.slice(0, end).trimEnd()
  const glue = /[[,]$/.test(plugins) ? (plugins.endsWith(',') ? ' ' : '') : ', '
  return `${NOTICES_PLUGIN_IMPORT}\n${plugins}${glue}thirdPartyNoticesPlugin()${source.slice(plugins.length)}`
}

/**
 * 升級說明教產品自己做的另一步(變更帳本 `title-row-ui-rules`):標題列的標題截斷時要讀得到全文,`truncate` 換成包一層 TruncatedText。
 * 只改「標題元素、class 是一段字、內容只有一個變數」這一種(上一版範本的寫法);回改好的全文,沒有這種寫法 → null。
 */
export function withReadableTitles(source) {
  let next = source.replace(/<(h[1-6]) className="([^"]*)">(\{\w+\})<\/\1>/g, (whole, tag, className, title) => {
    const names = className.split(/\s+/)
    return names.includes('truncate')
      ? `<${tag} className="${names.filter((name) => name !== 'truncate').join(' ')}"><TruncatedText display="block">${title}</TruncatedText></${tag}>`
      : whole
  })
  if (next === source) return null
  if (!/^\s*TruncatedText,$/m.test(next)) {
    const imported = next.replace(/,?\n\} from '@qijenchen\/design-system'/, ",\n  TruncatedText,\n} from '@qijenchen/design-system'")
    if (imported === next) throw new Error('找不到 @qijenchen/design-system 的匯入')
    next = imported
  }
  return next
}

/** 產品檔不由 sync-all 代寫,所以升級說明寫了要產品自己改的,升級回合照說明改。 */
const UPGRADE_NOTES = [
  // 上一版範本沒有這個外掛,少了它 audit:a11y 會以 third-party-notices 擋下(audit-consumer-a11y.mjs buildNoticesViolations)
  { what: '補聲明外掛', files: (app) => [`${app}/vite.config.ts`], apply: withNoticesPlugin },
  // 上一版範本的頁首標題只截斷,lint:imports 以 truncated-label 擋下
  { what: '讓頁首標題讀得到全文', files: (app) => [`${app}/src/App.tsx`, `${app}/src/PrimaryHeaderApp.tsx`], apply: withReadableTitles },
]

/** 升級回合代替產品照說明改並提交,再跑它的 CI 步驟:擋下它的那些判定是對的,不放寬。 */
function applyUpgradeNotes(cell, dir, env) {
  const done = []
  for (const { what, files, apply } of UPGRADE_NOTES) {
    for (const path of listDirs(join(dir, 'apps')).flatMap((name) => files(`apps/${name}`))) {
      if (!existsSync(join(dir, path))) continue
      try {
        const next = apply(readFileSync(join(dir, path), 'utf8'))
        if (next === null) continue
        writeFileSync(join(dir, path), next)
        done.push(`${path}(${what})`)
      } catch (error) { cell.fail(`(upgrade)照升級說明${what}失敗:${path} ${error.message}`); return false }
    }
  }
  if (!done.length) { cell.note('(upgrade)上一版範本已照升級說明寫,不用改'); return true }
  if (!gitCommit(cell, dir, env, 'product: apply the upgrade notes')) return false
  cell.note(`(upgrade)照升級說明改了 ${done.join('、')} 並提交,再跑 CI 步驟`)
  return true
}

/**
 * 升版逐條交代用哪一支程式。設計系統的 repo 有原始碼,用原始碼那一支;產品的 repo 沒有(只有這支驗證會出貨過去),用候選套件自己帶的那一支。
 * 不用受測專案或這個 repo 裝的那一份:受測專案這時還沒 npm ci,這個 repo 裝的可能是別的版本(程式照自己那份套件的帳本列要交代的條目,版本不同就少列)。
 * 解在這一格的暫存資料夾;它唯一的外部相依 typescript 借跑驗證的這個 repo 裝的(找不到就丟錯,那一格紅)。
 */
export function accountingProgram({ tarball = null, scratch = null, source = DESIGN_SYSTEM_SOURCE } = {}) {
  const own = join(source, ACCOUNTING_FILE)
  if (existsSync(own)) return own
  if (!tarball || !scratch) throw new Error(`這個 repo 沒有設計系統原始碼(${own}),也沒有給候選套件`)
  const home = join(scratch, 'account-program')
  extractTarball(readFileSync(tarball), home)
  mkdirSync(join(home, 'node_modules'), { recursive: true })
  symlinkSync(dirname(createRequire(import.meta.url).resolve('typescript/package.json')), join(home, 'node_modules/typescript'), 'dir')
  return join(home, 'package', ACCOUNTING_FILE)
}

/**
 * 升級回合代替產品逐條交代並提交(沒有紀錄的升級由 governance:check 的 GOV-DS-UPGRADE-002 擋)。
 * 用這一版出貨的同一支 account(accountingProgram),不另寫格式;上一版範本只有起始畫面、沒有產品自己的內容,機器答不出來的一律記不適用。
 * 回 { to, answered };交代完還不算完成 → 丟錯。
 */
export async function accountForUpgrade(dir, from, program = accountingProgram()) {
  const { ACCOUNT_PATH, accountUpgrade } = await import(pathToFileURL(program).href)
  const first = accountUpgrade({ repoRoot: dir, from })
  const path = join(dir, ACCOUNT_PATH)
  const document = JSON.parse(readFileSync(path, 'utf8'))
  document.dsUpgrade.entries = first.account.entries.map(({ id }) => ({ id, outcome: 'not-applicable', note: '安裝驗證用的專案,只有範本的起始畫面' }))
  writeFileSync(path, `${JSON.stringify(document, null, 2)}\n`)
  const done = accountUpgrade({ repoRoot: dir, from })
  if (!done.complete) throw new Error([...done.problems].map(([id, problem]) => `${id}:${problem}`).slice(0, 5).join(';') || '沒看完整個專案')
  return { to: done.account.to, answered: done.account.entries.length }
}

async function commitUpgradeAccount(cell, ctx, dir, env) {
  let record
  try {
    const candidate = ctx.candidates.find((item) => item.name === DESIGN_SYSTEM_PACKAGE)
    record = await accountForUpgrade(dir, ctx.previousVersion, accountingProgram({ tarball: candidate.path, scratch: cell.dir }))
  } catch (error) { cell.fail(`(upgrade)升版逐條交代失敗:${error.message}`); return false }
  if (record.to !== ctx.plan.init.version) { cell.fail(`(upgrade)交代到 ${record.to},不是候選 ${ctx.plan.init.version}`); return false }
  if (!gitCommit(cell, dir, env, 'product: account for the upgrade')) return false
  cell.note(`(upgrade)升版逐條交代 ${record.answered} 條並提交`)
  return true
}

async function upgradeRound(cell, ctx, state) {
  const envs = consumerEnvironments(cell, ctx)
  authLine(cell, envs, state.registry)
  const designSystem = ctx.plan.kind === 'design-system'
  // (j) 只對設計系統的升級交易有意義(產品的升級是它自己的更新指令):產品的 base 照該格宣告 closedNetwork
  const npmOnlyControl = designSystem && cell.mode.controls.upgrade.includes('j')
  const base = buildRepo(cell, ctx, envs, state, {
    dir: join(cell.dir, 'base'), version: ctx.previousVersion, label: 'upgrade base',
    closedNetwork: cell.mode.closedNetwork && !npmOnlyControl,
  })
  if (!base) { cell.requireItems('upgrade', [4]); return }
  const baseLock = JSON.parse(readFileSync(join(base.dir, 'package-lock.json'), 'utf8'))
  if (baseLock.packages?.[`node_modules/${ctx.plan.init.package}`]?.version !== ctx.previousVersion && designSystem) cell.fail(`base 鎖檔的 ${ctx.plan.init.package} 不是上一版 ${ctx.previousVersion}`)
  if (designSystem && cell.mode.closedNetwork) {
    const { lock, moved } = lockRecordedThroughMirror(baseLock, state.registry)
    if (!moved || !lock.packages['node_modules/npm']?.resolved?.startsWith(state.registry)) instrument(`[${cell.label}] base 的鎖檔換不成記鏡像網址的樣子(改了 ${moved} 筆,npm = ${lock.packages['node_modules/npm']?.resolved})`)
    writeFileSync(join(base.dir, 'package-lock.json'), `${JSON.stringify(lock, null, 2)}\n`)
    base.sha = gitCommit(cell, base.dir, envs.base, 'lock recorded through the company mirror')
    if (!base.sha) return
    cell.note(`upgrade base 的鎖檔是經公司鏡像產生的樣子:${moved} 筆記這個 registry 的網址`)
  }
  if (cell.failures.length) return
  if (!remediateBaseOwnCritical(cell, envs, state, base, ctx)) return
  console.log(`· [${cell.label}] base:${ctx.plan.init.package}@${ctx.previousVersion},protected base ${base.sha.slice(0, 12)}`)
  if (!designSystem) {
    const update = cell.consumer(`upgrade ${ctx.plan.update.bin}`, ['npm', 'exec', '--yes', `--registry=${state.registry}`, `--package=${ctx.plan.update.package}@${ctx.plan.update.version}`, '--', ctx.plan.update.bin], { cwd: base.dir, env: envs.user })
    const updated = update.status === 0
    cell.item(4, 'upgrade', updated, updated ? `產品升級指令 ${ctx.plan.update.bin}(${ctx.previousVersion} → ${ctx.plan.update.version})結束碼 0` : `產品升級指令 ${ctx.plan.update.bin} 結束碼 ${update.status}:\n${failureExcerpt(update.output)}`)
    if (!cell.requireSuccess(update, `產品升級指令 ${ctx.plan.update.bin}(${ctx.previousVersion} → ${ctx.plan.update.version})`)) return
    if (!gitCommit(cell, base.dir, envs.base, `upgrade to ${ctx.plan.update.version}`)) return
  } else if (!cell.mode.closedNetwork) {
    await designSystemDryRun(cell, ctx, state, envs, base)
    return
  } else {
    const upgraded = await designSystemFullUpgrade(cell, ctx, state, envs, base, { npmOnlyControl })
    cell.item(4, 'upgrade', upgraded, upgraded
      ? `${ctx.previousVersion} 建的產品跑它自己的 npm run sync-all -- --apply --to ${ctx.plan.init.version} 整支跑完,出處車道 npm-registry-signature、兩個套件 integrity = 候選、改動已提交`
      : `${ctx.previousVersion} 建的產品沒有升上 ${ctx.plan.init.version}(原因見上面的失敗)`)
    if (!upgraded) return
  }
  if (!await verifyUpgradedRepo(cell, ctx, envs, state, base, 'upgrade') || !state.programUpgradeDiffers) return
  if (!cell.requireSuccess(cell.consumer('git switch(本 commit 的升級結果)', ['git', 'switch', '-q', PROGRAM_UPGRADE_BRANCH], { cwd: base.dir, env: envs.base }), '切到本 commit 的升級結果')) return
  await verifyUpgradedRepo(cell, ctx, envs, state, base, 'upgrade(本 commit 的升級程式)')
}

/** 升級後的 repo:照升級說明補完、逐條交代(設計系統),再跑它自己的 CI 步驟與裝到什麼的斷言。回跑完了沒有(紅在 cell.failures)。 */
async function verifyUpgradedRepo(cell, ctx, envs, state, base, label) {
  if (ctx.plan.kind === 'design-system') {
    if (!applyUpgradeNotes(cell, base.dir, envs.base)) return false
    if (!await commitUpgradeAccount(cell, ctx, base.dir, envs.base)) return false
  }
  const ci = runRepoCi(cell, ctx, envs, base.dir, { mirror: state.mirror, label, providerCliSince: state.providerCliSince })
  if (!ci) return false
  assertInstallNotices(cell, ci.setup, label)
  assertLockThroughRegistry(cell, ctx, base.dir, { registry: state.registry, mirror: state.mirror, label, npmCache: envs.base.npm_config_cache })
  assertInstalledCandidate(cell, ctx, base.dir, label)
  assertCleanWorktree(cell, base.dir, `(${label})升級後的 CI 步驟`)
  return true
}

/** 在消費端跑升級交易本身(sync-all --apply 呼叫的 reconstructExpectedUpgrade)。full = 整段跑完寫 patch;否則停在弱點差集。 */
function runUpgradeTransaction(cell, label, { dir, baseSha, candidate, env, full = null, module = UPGRADE_TRANSACTION_MODULE }) {
  const driver = [
    'const [repository, expectedBaseSha, expectedVersion, moduleUrl, patchPath, keysJson] = process.argv.slice(1)',
    'const { writeFileSync } = await import("node:fs")',
    'const { reconstructExpectedUpgrade } = await import(moduleUrl)',
    'const full = Boolean(patchPath)',
    'const result = await reconstructExpectedUpgrade({ repository, expectedBaseSha, expectedVersion, stopAfterDependencyAudit: !full, ...(full ? { npmReleaseKeys: JSON.parse(keysJson) } : {}) })',
    'if (full) writeFileSync(patchPath, result.patchBytes)',
    `console.log(${JSON.stringify(UPGRADE_MARKER)} + JSON.stringify(full ? { provenance: result.authority.provenance, paths: result.paths, treeSha256: result.treeSha256 } : result))`,
  ].join('\n')
  const extra = full ? [full.patchPath, JSON.stringify(full.npmReleaseKeys)] : []
  const step = cell.consumer(label, ['node', '--input-type=module', '-e', driver, '--', dir, baseSha, candidate, pathToFileURL(module).href, ...extra], { cwd: dir, env, timeoutMs: 25 * MINUTE })
  const line = step.stdout.split('\n').find((text) => text.startsWith(UPGRADE_MARKER))
  let result = null
  if (line) { try { result = JSON.parse(line.slice(UPGRADE_MARKER.length)) } catch { result = null } }
  return { ...step, result }
}

async function designSystemDryRun(cell, ctx, state, envs, base) {
  const candidate = ctx.plan.init.version
  const green = runUpgradeTransaction(cell, 'upgrade dry-run', { dir: base.dir, baseSha: base.sha, candidate, env: envs.setup })
  if (!cell.requireSuccess(green, `升級 dry-run(${ctx.previousVersion} → ${candidate})`)) return
  cell.upgradeAudit = upgradeAuditSummary(green.result)
  for (const problem of upgradeDryRunProblems(green.result, { candidate, packed: ctx.candidates })) cell.fail(problem)
  if (cell.failures.length) return
  cell.note(`升級 dry-run:${ctx.previousVersion} → ${candidate}(候選位元組、弱點差集沒有新引入;一般網路沒宣告封閉網路,出處驗證要已發布的 Release,停在差集 —— 這一格升級後不跑 CI 步驟)`)
  if (!cell.mode.controls.upgrade.includes('g')) return
  // 對照組 (g):候選的 design-system package.json 多一個有弱點的相依,同網址換成這一份 → 差集必須擋且指名
  const designSystem = ctx.candidates.find((item) => item.name === DESIGN_SYSTEM_PACKAGE)
  const controlDir = join(cell.dir, 'control-g')
  const controlPack = join(cell.dir, 'control-g-pack')
  mkdirSync(controlPack, { recursive: true })
  extractTarball(readFileSync(designSystem.path), controlDir)
  const manifestPath = join(controlDir, 'package', 'package.json')
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  if (manifest.dependencies?.[UPGRADE_CONTROL_DEPENDENCY.name] !== undefined) instrument(`對照組 (g) 做不出來:候選已經直接依賴 ${UPGRADE_CONTROL_DEPENDENCY.name}`)
  manifest.dependencies = { ...(manifest.dependencies || {}), [UPGRADE_CONTROL_DEPENDENCY.name]: UPGRADE_CONTROL_DEPENDENCY.version }
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
  // 重打用自己的快取(npm pack 會把打出來的位元組寫進它用的快取;同前進,0.1.0-beta.167 TT 回報)
  const pack = run('pack control-g', [which('npm'), 'pack', join(controlDir, 'package'), '--pack-destination', controlPack, '--json', '--ignore-scripts'], { cwd: cell.dir, env: { ...envs.base, npm_config_cache: join(cell.dir, 'control-g-pack-cache') } })
  const packed = readdirSync(controlPack).filter((name) => name.endsWith('.tgz'))
  if (pack.status !== 0 || packed.length !== 1) instrument(`對照組 (g) 重新打包失敗:\n${tail(pack.output, 20)}`)
  const controlIntegrity = sha512(readFileSync(join(controlPack, packed[0])))
  if (controlIntegrity === designSystem.integrity) instrument('對照組 (g) 重打的位元組與候選相同 —— 沒有造出差異')
  // 同前進(packSimulatedNext):重打用自己的快取,受測專案的快取不得先有這份位元組,否則升級讀快取、下面「鏡像送出」那條驗不到
  if (npmCacheHoldsIntegrity(envs.base.npm_config_cache, controlIntegrity, { exists: existsSync }) !== false) instrument(`[${cell.label}] 對照組 (g) 重打的位元組已在受測專案的 npm 快取裡(或判不出)—— 升級會直接讀快取、鏡像收不到 tarball`)
  await state.mirror.stop()
  state.mirror = await startMirror(cell, { ...state.mirrorOptions, localTarballs: [join(controlPack, packed[0]), ...ctx.candidates.filter((item) => item.name !== DESIGN_SYSTEM_PACKAGE).map((item) => item.path)] })
  const control = runUpgradeTransaction(cell, 'control-g', { dir: base.dir, baseSha: base.sha, candidate, env: envs.setup })
  expectRed(cell, control, `(g) 候選多一個 ${UPGRADE_CONTROL_DEPENDENCY.name}@${UPGRADE_CONTROL_DEPENDENCY.version}`, { needles: ['GOV-UPGRADE-DEPENDENCY-001', UPGRADE_CONTROL_DEPENDENCY.name] })
  if (!state.mirror.requests().some((record) => record.status === 200 && record.local === true && decodePath(record.path) === tarballPath(DESIGN_SYSTEM_PACKAGE, candidate))) instrument(`[${cell.label}] 對照組 (g) 的鏡像紀錄沒有送出重打的候選`)
  assertCleanWorktree(cell, base.dir, '升級 dry-run 與對照組 (g)')
}

/** npm 官方 -/npm/v1/keys 與內附清單比(主機端讀;讀不到 = 儀器失效)。 */
async function assertPinnedNpmRegistryKeysCurrent(cell) {
  const { pinnedNpmRegistryKeysProblems } = await import(pathToFileURL(PROVENANCE_MODULE).href)
  let live
  try {
    const response = await fetch(`${CANONICAL_NPM_REGISTRY}-/npm/v1/keys`, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(30_000) })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    live = (await response.json())?.keys
  } catch (error) {
    instrument(`讀不到 ${CANONICAL_NPM_REGISTRY}-/npm/v1/keys(${error.message}):不能說內附的 npm 公鑰清單是最新的`)
  }
  const problems = pinnedNpmRegistryKeysProblems(live)
  for (const problem of problems) cell.fail(`只連得到 npm 的升級車道:${problem} —— 下一版把新金鑰加進 PINNED_NPM_REGISTRY_KEYS`)
  if (!problems.length) cell.note(`內附的 npm 官方公鑰清單與 ${CANONICAL_NPM_REGISTRY}-/npm/v1/keys 一致`)
}

/** 宣告封閉網路的設計系統升級:本 commit 的整段交易(結果提交在 PROGRAM_UPGRADE_BRANCH)→ 產品自己的 sync-all --apply → commit → 比對兩份結果(之後由呼叫端跑 CI 步驟)。npm-only 先跑 (j)。 */
async function designSystemFullUpgrade(cell, ctx, state, envs, base, { npmOnlyControl }) {
  const candidate = ctx.plan.init.version
  const patchPath = join(cell.dir, 'upgrade.patch')
  const keys = [state.mirror.signingKey]
  let baseSha = base.sha
  if (npmOnlyControl) {
    await assertPinnedNpmRegistryKeysCurrent(cell)
    const undeclared = runUpgradeTransaction(cell, 'control-j', { dir: base.dir, baseSha, candidate, env: envs.setup, full: { patchPath, npmReleaseKeys: keys } })
    expectRed(cell, undeclared, '(j) 沒宣告 closedNetwork、只連得到 npm 的升級', { needles: ['npm signature audit failed'] })
    if (existsSync(patchPath)) cell.fail('對照組 (j) 紅了卻寫出了 patch')
    assertCleanWorktree(cell, base.dir, '對照組 (j)')
    writeRegistryConfig(base.dir, cell, state.registry, { closedNetwork: true })
    baseSha = gitCommit(cell, base.dir, envs.base, 'declare closedNetwork: only npm is reachable')
    if (!baseSha) return false
  }
  const green = runUpgradeTransaction(cell, 'upgrade transaction', { dir: base.dir, baseSha, candidate, env: envs.setup, full: { patchPath, npmReleaseKeys: keys } })
  if (!cell.requireSuccess(green, `升級交易 ${ctx.previousVersion} → ${candidate}(宣告 closedNetwork,整段)`)) return false
  const expectedProvenance = { version: candidate, registry: state.registry, keyid: state.mirror.signingKey.keyid, packed: ctx.candidates }
  for (const problem of closedUpgradeProvenanceProblems(green.result?.provenance, expectedProvenance)) cell.fail(problem)
  for (const needle of ['GOV-NPM-REGISTRY-NOTICE', '設計系統的發布來源', 'tuf-repo-cdn.sigstore.dev']) {
    if (!green.output.includes(needle)) cell.fail(`升級輸出沒有「${needle}」(沒驗的 GitHub / Sigstore 要照實列出)`)
  }
  if (!existsSync(patchPath)) { cell.fail('升級交易成功卻沒有寫出 patch'); return false }
  if (cell.failures.length) return false
  const git = (label, ...args) => cell.requireSuccess(cell.consumer(label, ['git', ...args], { cwd: base.dir, env: envs.base }), label)
  if (!git('git switch(本 commit 的升級結果)', 'switch', '-q', '-c', PROGRAM_UPGRADE_BRANCH)) return false
  if (!git('git apply 重建的 patch', 'apply', '--binary', '--index', patchPath)) return false
  const programSha = gitCommit(cell, base.dir, envs.base, `upgrade ${ctx.previousVersion} → ${candidate}(this commit's upgrade program)`)
  if (!programSha || !git('git switch(回升級前)', 'switch', '-q', '-')) return false
  const productSha = productOwnUpgrade(cell, ctx, state, envs, base, expectedProvenance)
  if (!productSha) return false
  // 結束碼 0、套得上都不等於內容對。同一棵樹 = 之後的 CI 步驟一次驗到兩份;不同(這一版改了升級內容,或改壞了)= 兩份都跑,由 CI 步驟判。
  const differs = run(`${cell.label} git diff(兩份升級結果)`, ['git', 'diff', '--name-only', programSha, productSha], { cwd: base.dir })
  if (differs.status !== 0) instrument(`[${cell.label}] 比不出兩份升級結果差在哪:${failureExcerpt(differs.output)}`)
  const paths = differs.stdout.split('\n').filter(Boolean)
  state.programUpgradeDiffers = paths.length > 0
  cell.note(paths.length
    ? `本 commit 的升級程式與 ${ctx.previousVersion} 的 sync-all 升出來不同(${paths.length} 檔:${paths.slice(0, 10).join('、')}):兩份各跑一次 CI 步驟`
    : `本 commit 的升級程式與 ${ctx.previousVersion} 的 sync-all 升出來是同一棵樹:CI 步驟一次驗到兩份`)
  return true
}

/**
 * 產品自己的升級指令(BL-1508):上一版建的產品在斷網裡跑它自己的 `npm run sync-all -- --apply --to <候選>`,改動留在它的工作樹、提交。
 * 回升級後的 commit,失敗回 null。
 * 上面那一段跑的是本 commit 的交易主體,看不到 sync-all 自己另做的那份副本;那份副本漏帶 governance/npm-registry.json 就是這樣漏掉的(BL-217)。
 * 產品 repo 只多一件真產品沒有的事:提交的公鑰清單加鏡像的測試金鑰(候選還沒發布,npm 官方金鑰簽不了)。整支檔升級時會換成候選的,下面核對沒留下來。
 */
function productOwnUpgrade(cell, ctx, state, envs, base, expectedProvenance) {
  const from = ctx.previousVersion
  const to = expectedProvenance.version
  // 真產品升級前本來就裝好了,sync-all 先核對目前裝的那一版
  const install = cell.consumer('upgrade base npm ci', ['npm', 'ci', '--legacy-peer-deps', '--ignore-scripts', '--no-audit', '--no-fund', `--registry=${state.registry}`], { cwd: base.dir, env: envs.user })
  if (!cell.requireSuccess(install, `(upgrade base)npm ci(${from} 的鎖檔)`)) return null
  const keysPath = join(base.dir, UPGRADE_KEYS_FILE)
  writeFileSync(keysPath, trustRegistryTestKey(readFileSync(keysPath, 'utf8'), state.mirror.signingKey))
  if (!gitCommit(cell, base.dir, envs.base, 'test only: trust the key that signed the unpublished candidate')) return null
  // sync-all 不在 main 上套升級(GOV-UPGRADE-009),照升級文件開專用分支
  if (!cell.requireSuccess(cell.consumer('upgrade branch', ['git', 'switch', '-q', '-c', `automation/design-system-${to}`], { cwd: base.dir, env: envs.base }), '開升級分支')) return null
  state.providerCliSince = state.mirror.requests().length
  const step = cell.consumer('upgrade sync-all --apply', ['npm', 'run', '--silent', 'sync-all', '--', '--apply', '--to', to, '--json'], { cwd: base.dir, env: envs.setup, timeoutMs: 25 * MINUTE })
  const problems = productUpgradeProblems(step, { from, ...expectedProvenance })
  for (const problem of problems) cell.fail(problem)
  if (problems.length) return null
  if (readFileSync(keysPath, 'utf8').includes(state.mirror.signingKey.keyid)) { cell.fail(`升級後 ${UPGRADE_KEYS_FILE} 還留著測試金鑰 —— 不是候選出貨的那一份`); return null }
  const sha = gitCommit(cell, base.dir, envs.base, `upgrade ${from} → ${to}`)
  if (!sha) return null
  cell.note(`升級:${from} 建的產品跑它自己的 npm run sync-all -- --apply --to ${to} 結束碼 0(出處 npm-registry-signature、integrity 相符),改動已提交`)
  return sha
}

/** npm tarball(gzip 的 tar)解到 dir(只處理一般檔案與資料夾;對照組 (g) 重打用)。 */
export function extractTarball(bytes, dir) {
  const archive = gunzipSync(bytes)
  const root = resolve(dir)
  let offset = 0
  while (offset + 512 <= archive.length) {
    const header = archive.subarray(offset, offset + 512)
    offset += 512
    if (header.every((byte) => byte === 0)) break
    const field = (start, length) => header.subarray(start, start + length).toString('utf8').replace(/\0[\s\S]*$/, '')
    const name = field(0, 100)
    const prefix = field(345, 155)
    const size = Number.parseInt(field(124, 12).trim() || '0', 8)
    const type = header[156] === 0 ? '0' : String.fromCharCode(header[156])
    const path = resolve(root, prefix ? `${prefix}/${name}` : name)
    if (!path.startsWith(`${root}/`)) instrument(`tarball 裡有跳出資料夾的路徑:${name}`)
    if (type === '5') mkdirSync(path, { recursive: true })
    else if (type === '0') {
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, archive.subarray(offset, offset + size))
    }
    offset += Math.ceil(size / 512) * 512
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 一格
// ─────────────────────────────────────────────────────────────────────────────

let planTag = null
async function runCell(cell, ctx) {
  const { mode } = cell
  const published = Boolean(ctx.published)
  if (cell.round === 'upgrade' && ctx.plan.previous.source === 'first-release') {
    cell.skipped = '產品標 --first-release(第一版沒有上一版):升級回合跳過,不是通過'
    console.log(`SKIPPED [${cell.label}] ${cell.skipped}`)
    return
  }
  const state = { mirror: null, mirrorOptions: null, registry: null }
  try {
    if (mode.isolation === 'namespace') {
      cell.plan = isolationPlan({ index: mode.index, tag: planTag })
      setupIsolation(cell.plan, cell.dir)
    }
    if (!published) {
      state.mirrorOptions = mirrorOptionsFor(cell, ctx, ctx.previousTarball ? [ctx.previousTarball] : [])
      state.mirror = await startMirror(cell, state.mirrorOptions)
      state.mirrorOptions.port = state.mirror.port
    }
    state.registry = published ? CANONICAL_NPM_REGISTRY : state.mirror.registry
    console.log(`· [${cell.label}] ${mode.label};registry ${state.registry}`)
    if (cell.plan) await verifyIsolation(cell)
    if (mode.auth && mode.controls[cell.round].includes('anonymous-401')) await controlAnonymous401(cell, ctx, state.mirror)
    if (cell.round === 'fresh') await freshRound(cell, ctx, state)
    else await upgradeRound(cell, ctx, state)
    // 封閉格:這一回合該有的項目(全新 1/2/3/5;升級 1–5)每一項都要有一個斷言;前面提早結束的,沒記到的那幾項指名紅
    cell.requireItems(cell.round, cell.round === 'upgrade' ? [1, 2, 3, 4, 5] : [1, 2, 3, 5])
  } finally {
    if (state.mirror) await state.mirror.stop()
    if (cell.plan) teardownIsolation(cell.plan)
  }
}

/**
 * --isolation-self-check:只建命名空間、跑探針(含反面)、拆掉(CI 每格第一步,一分鐘內知道隔離成不成立)。
 * 一般網路那一格本身不隔離,但對照組 (offline) 要同一種命名空間,所以也量一次。
 */
async function isolationSelfCheck(options, scratch) {
  assertPrerequisites({ needCa: false })
  planTag = randomBytes(2).toString('hex')
  for (const id of options.modes) {
    const mode = modeById(id)
    const cell = new Cell({ mode, round: 'self-check', scratch })
    const plan = isolationPlan({ index: mode.index, tag: planTag })
    try {
      setupIsolation(plan, cell.dir)
      await verifyIsolation(cell, { plan, label: mode.isolation === 'namespace' ? '隔離對照組' : '(offline) 用的命名空間' })
    } finally {
      teardownIsolation(plan)
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 進入點
// ─────────────────────────────────────────────────────────────────────────────

function readCandidates(paths) {
  return paths.map((path) => {
    const absolute = resolve(path)
    let bytes
    try { bytes = readFileSync(absolute) } catch (error) { throw new UsageError(`讀不到 ${path}:${error.message}`) }
    let manifest
    try { manifest = readPackageJsonFromTarball(bytes) } catch (error) { throw new UsageError(`${path} 不是 npm pack 出來的套件:${error.message}`) }
    return Object.freeze({ name: manifest.name, version: manifest.version, path: absolute, integrity: sha512(bytes), manifest })
  })
}

function npmView(spec, field = null) {
  const npm = which('npm')
  if (!npm) instrument('找不到 npm')
  const step = run(`npm view ${spec}`, [npm, 'view', spec, ...(field ? [field] : []), '--json', `--registry=${CANONICAL_NPM_REGISTRY}`], { timeoutMs: 2 * MINUTE })
  if (step.status !== 0) instrument(`讀不到 npm 上的 ${spec}:\n${tail(step.output, 8)}`)
  try { return JSON.parse(step.stdout) } catch { return instrument(`npm view ${spec} 的輸出讀不懂`) }
}

/** 跑一次(argv = 參數);回 { cells, scratch }。丟 InstrumentFailure = exit 2。 */
export async function verifyRegistryInstall(argv) {
  const options = parseVerifyArgs(argv)
  const scratch = realpathSync(mkdtempSync(join(realpathSync(tmpdir()), 'registry-install-')))
  logDir = join(scratch, 'logs')
  mkdirSync(logDir)
  console.log(`暫存資料夾:${scratch}(logs/ 有每一步的完整輸出)`)
  if (options.isolationSelfCheck) {
    await isolationSelfCheck(options, scratch)
    console.log('✓ 隔離自檢通過')
    return { cells: [], scratch }
  }
  const { published } = options
  const ctx = { options, published, token: `rit-${randomBytes(18).toString('hex')}`, wrongToken: `rit-${randomBytes(18).toString('hex')}`, tls: null, candidates: [], previousTarball: null }
  if (published) {
    const manifest = npmView(`${published.package}@${published.version}`)
    const plan = planPublished({ manifest, published, initBin: options.initBin })
    ctx.plan = { kind: plan.kind, init: { package: plan.package, version: plan.version, bin: plan.bin }, update: null, previous: { source: 'none', version: null } }
    ctx.expected = [{ name: manifest.name, version: manifest.version, integrity: manifest.dist?.integrity ?? null, source: 'npm 讀回的 integrity', required: true }]
    if (plan.kind === 'design-system') {
      ctx.expected.push({ name: '@qijenchen/storybook-config', version: published.version, integrity: npmView(`@qijenchen/storybook-config@${published.version}`, 'dist.integrity'), source: 'npm 讀回的 integrity', required: true })
    }
  } else {
    ctx.candidates = readCandidates(options.candidates)
    const previous = options.previous ? readCandidates([options.previous])[0] : null
    ctx.plan = planCandidates({ manifests: ctx.candidates.map((item) => item.manifest), previousManifest: previous?.manifest ?? null, initBin: options.initBin, updateBin: options.updateBin, firstRelease: options.firstRelease, rounds: options.rounds })
    ctx.previousTarball = previous?.path ?? null
    ctx.expected = ctx.candidates.map((item) => ({
      name: item.name, version: item.version, integrity: item.integrity, source: '候選的位元組', local: true,
      required: ctx.plan.kind === 'design-system' ? REQUIRED_DESIGN_SYSTEM_PACKAGES.includes(item.name) : item.name === ctx.plan.init.package,
    }))
  }
  const modes = options.modes.map(modeById)
  const needCa = !published && modes.some((mode) => mode.scheme === 'https')
  assertPrerequisites({ needCa })
  planTag = randomBytes(2).toString('hex')
  const cleanup = () => { for (const plan of [...activePlans]) teardownIsolation(plan); removeTestCa() }
  const onSignal = (signal) => { cleanup(); process.exit(signal === 'SIGINT' ? 130 : 143) }
  process.once('SIGINT', onSignal)
  process.once('SIGTERM', onSignal)
  const cells = []
  try {
    if (needCa) ctx.tls = installTestCa(join(scratch, 'tls'), modes)
    if (options.rounds.includes('upgrade') && ctx.plan.previous.source === 'npm') {
      const versions = run('npm view versions', [which('npm'), 'view', ctx.plan.init.package, 'versions', '--json', `--registry=${CANONICAL_NPM_REGISTRY}`], { timeoutMs: 2 * MINUTE })
      ctx.previousVersion = previousPublishedVersion(versions.stdout, ctx.plan.init.version)
      if (!ctx.previousVersion) instrument(`npm 上沒有比候選 ${ctx.plan.init.version} 舊的 ${ctx.plan.init.package}:沒有可以升級的 base`)
    } else if (ctx.plan.previous.source === 'tarball') ctx.previousVersion = ctx.plan.previous.version
    for (const mode of modes) {
      for (const round of options.rounds) {
        const cell = new Cell({ mode, round, scratch })
        cells.push(cell)
        console.log(`\n── ${cell.label}:${mode.label} ──`)
        await judgeCell(cell, cells, () => runCell(cell, ctx))
      }
    }
  } finally {
    cleanup()
    process.off('SIGINT', onSignal)
    process.off('SIGTERM', onSignal)
  }
  return { cells, scratch }
}

/** 量到一半儀器失效:已經有格子記到失敗 → 仍判紅(exit 1),把沒量到的那一步也列出來;都沒有失敗才交給 runCli 判 exit 2。 */
export async function judgeCell(cell, cells, work) {
  try { await work() } catch (error) {
    if (!(error instanceof InstrumentFailure) || !cells.some((item) => item.failures.length)) throw error
    cell.fail(`沒量到:${error.message}`)
  }
}

export function summarize(cells) {
  const itemsOf = (cell) => Object.fromEntries(Object.keys(CLOSED_NETWORK_ITEMS).map((number) => {
    const marks = cell.items.filter((item) => String(item.number) === number)
    return [number, marks.length ? (marks.every((item) => item.ok) ? 'pass' : 'fail') : null]
  }).filter(([, value]) => value !== null))
  const rows = cells.map((cell) => ({
    cell: cell.label, result: cell.skipped ? 'skipped' : cell.failures.length ? 'red' : 'green', failures: cell.failures.length, checks: cell.notes.length,
    ...(cell.skipped ? { why: cell.skipped } : {}),
    ...(cell.items.length ? { items: itemsOf(cell) } : {}),
    // 同一格可驗數個專案。不可讓最後一次有量到蓋掉前面缺量的結果。
    a11yCoverage: !cell.a11yCoverage?.size ? 'not-run' : cell.a11yCoverage.size > 1 ? 'mixed' : [...cell.a11yCoverage][0],
    ...(cell.upgradeAudit ? { upgradeAudit: cell.upgradeAudit } : {}),
    ...(cell.a11ySummary ? { a11y: cell.a11ySummary } : {}),
  }))
  for (const row of rows) {
    if (row.items) console.log(`  [${row.cell}] 封閉項目:${Object.entries(row.items).map(([number, value]) => `${number}「${CLOSED_NETWORK_ITEMS[number]}」${value === 'pass' ? '過' : '沒過'}`).join(';')}`)
    if (row.a11y) console.log(`  [${row.cell}] ${row.a11y}`)
  }
  console.log(`${RESULT_MARKER}${JSON.stringify(rows)}`)
  if (process.env.GITHUB_STEP_SUMMARY) {
    const table = ['| 格 | 安裝驗證 | UI 量測 | 失敗 | 通過的斷言 / 對照組 | 封閉項目 1–5 | 備註 |', '|---|---|---|---|---|---|---|', ...rows.map((row) => `| ${row.cell} | ${row.result} | ${row.a11yCoverage} | ${row.failures} | ${row.checks} | ${row.items ? Object.entries(row.items).map(([number, value]) => `${number}${value === 'pass' ? '✓' : '✗'}`).join(' ') : '—'} | ${[row.why, row.a11y, row.upgradeAudit].filter(Boolean).join(';') || ''} |`)].join('\n')
    writeFileSync(process.env.GITHUB_STEP_SUMMARY, `### 共用安裝驗證\n\n${table}\n\n封閉項目:${Object.entries(CLOSED_NETWORK_ITEMS).map(([number, text]) => `${number} = ${text}`).join(';')}\n`, { flag: 'a' })
  }
  return rows
}

/** CLI:跑完設 exit code(0 綠 / 1 紅 / 2 儀器失效)。入口 scripts/verify-registry-install.mjs 只呼叫這支。 */
export async function runCli(argv = process.argv.slice(2)) {
  try {
    const { cells } = await verifyRegistryInstall(argv)
    const rows = summarize(cells)
    const red = rows.filter((row) => row.result === 'red')
    if (red.length) {
      console.error(`\n❌ ${red.length} 格紅:${red.map((row) => row.cell).join('、')}`)
      return 1
    }
    const skipped = rows.filter((row) => row.result === 'skipped')
    console.log(`\n✓ 安裝驗證 ${rows.length - skipped.length} 格通過，實際完成瀏覽器量測 ${rows.filter((row) => row.result === 'green' && row.a11yCoverage === 'browser').length} 格${skipped.length ? `;${skipped.length} 格 SKIPPED(${skipped.map((row) => row.cell).join('、')},不算通過)` : ''}`)
    return 0
  } catch (error) {
    removeTestCa()
    const message = error instanceof InstrumentFailure ? error.message : `未預期的錯誤:${error?.stack || error}`
    console.error(`\n⚠️  儀器失效(exit 2):${message}`)
    console.log(`${RESULT_MARKER}${JSON.stringify([{ cell: 'all', result: 'instrument', why: String(message).split('\n')[0] }])}`)
    return 2
  }
}

const invokedDirectly = (() => {
  try { return Boolean(process.argv[1]) && realpathSync(resolve(process.argv[1])) === realpathSync(fileURLToPath(import.meta.url)) } catch { return false }
})()
if (invokedDirectly) runCli().then((code) => process.exit(code))
