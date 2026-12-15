/**
 * scripts/lib/registry-install-runner.mjs — 共用安裝驗證的執行面:「要發的套件」經各種 npm registry 形狀,在真斷網的環境裡建得起、跑得動、升得上去
 *
 * 0.1.0-beta.164(BL-514 第 1、2 點 + BL-516 第 7–9 點;協調者 2026-12-14 三次補充)。設計系統與產品(例 app-examples)跑**同一支**。
 * 產品的一行呼叫(入口 scripts/verify-registry-install.mjs 只轉呼叫本檔 run();入口要先登記在 managed-repos.json 才放得進 scripts/ 第一層):
 *
 *   產品:  node scripts/verify-registry-install.mjs --candidate=<要發的.tgz> [--previous=<上一版.tgz>]
 *   設計系統:node scripts/gates/static/verify-fresh-consumer-from-packed-release.mjs --mode=<m> --round=<r>(打包三個套件後呼叫本檔)
 *   發布後:  … --published=<套件>@<版號>(npm 上已發布的那一版、真的 registry.npmjs.org、真簽章)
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
 *   上一版:產品 = --previous=<上一版 .tgz>(與 init 套件同名、版號較舊;測試鏡像一起供應)。要跑升級回合卻沒給 = 儀器失效 exit 2;
 *         真的是第一版寫 --first-release,升級回合印 SKIPPED,**結果寫 skipped,不是通過**。設計系統 = npm 上比候選舊的最新一版(鏡像轉送上游)。
 *   CI 步驟:**從被測的那個 repo 自己的 workflow 讀**(建出來或升級後的 repo;--ci-workflow=<路徑> 指定,預設 .github/workflows/audit.yml,
 *         沒有就找唯一一支 pull_request 觸發的)。讀不到、讀不懂、有對不上的步驟 → 紅(不猜、不默默少跑)。設計系統建出的 repo = 範本 audit.yml。
 *
 * ── 模式 × 回合(INSTALL_MODES;四格,每格全新 + 升級;每格各自一個全新專案、全新 npm 快取、全新 HOME)──
 *   | 模式            | registry 形狀                                                    | 消費端網路                                 | 設定檔                          |
 *   | https-auth      | https 鏡像、要 token                                             | 一般網路(唯一一格;audit:a11y 照跑必過)   | registry + auth                 |
 *   | http-closed     | 明文 http 鏡像、要 token;全新那一輪鏡像只有套件(不轉送公鑰 /   | 真斷網(命名空間,只連得到鏡像)           | registry + auth + closedNetwork |
 *   |                 | attestation / 弱點端點),升級那一輪照轉送(= 只開 npm 的公司鏡像)|                                            |                                 |
 *   | official-direct | 設定檔寫官方;防火牆直接放行 registry.npmjs.org                   | 真斷網,只有 registry.npmjs.org:443 連得到  | 官方 + closedNetwork            |
 *   | official-proxy  | 設定檔寫官方;公司攔截式代理(不帶帳密、以自己的 CA 重簽 TLS、     | 真斷網,只有主機端代理連得到                | 官方 + closedNetwork            |
 *   |                 | 只放行 registry.npmjs.org;CA 在系統憑證庫)                      | 消費端設 HTTPS_PROXY                       |                                 |
 *   Node 版本取被測 repo 自己的版本檔(它 CI 的 setup-node 寫的 node-version-file,例 scripts/.node-version):PATH 上的 node 不是那一版 → exit 2。
 *   回合 fresh:init(npm exec)→ 寫設定檔 → git init → 沒有鎖檔才 `npm install --package-lock-only` → commit → 那個 repo 自己的 CI 步驟。
 *   回合 upgrade:上一版建出 base(同上一路)→ 升到候選 → commit → 升級後那個 repo 自己的 CI 步驟。
 *     設計系統的升級 = 本 commit 的升級交易(scripts/verify-upgrade-evidence.mjs reconstructExpectedUpgrade,sync-all --apply 呼叫的同一支):
 *       宣告 closedNetwork 的模式整段跑完(出處 lane = npm-registry-signature,鏡像公鑰當內附清單傳入)→ git apply 重建的 patch → commit → CI 步驟;
 *       https-auth(一般網路、沒宣告)跑到弱點差集為止(dry-run)+ 對照組 (g)。
 *   發布後(--published):只跑 official-direct / official-proxy 的 fresh,對真的 registry.npmjs.org、真簽章。
 *
 * ── 真斷網的做法(BL-516 第 7 點)──
 *   每個隔離模式一個 Linux network namespace(`sudo -n ip netns add`)+ 一對 veth(主機端 10.231.<n>.1/30、命名空間端 .2);命名空間沒有預設路由,
 *   /etc/netns/<名>/resolv.conf 指向沒人聽的 127.0.0.1(DNS 一律失敗),hosts 只有 localhost(official-direct 另把 registry.npmjs.org 指到主機端位址)。
 *   消費端每一步(init、建鎖檔、setup:all、CI 步驟、升級)都以 `sudo -n ip netns exec <名> setpriv --reuid=<原使用者> … env -i <只帶指定的環境>`
 *   在命名空間裡、以原使用者身分跑。鏡像 / 出口(scripts/lib/registry-egress-gateway.mjs)在主機端:
 *     鏡像模式:鏡像直接聽在主機端 veth 位址;
 *     official-direct:鏡像(假扮 registry.npmjs.org)聽 127.0.0.1;命名空間的 nat 表把 10.231.5.1:443 轉到主機端 tcp-relay,relay 接到鏡像;
 *     official-proxy:主機端攔截式代理只放行 CONNECT registry.npmjs.org:443,回 200 後以測試 CA 簽的憑證跟消費端談 TLS、另開 TLS 到目標
 *       (發版前 = 鏡像;發布後 = 真的 registry.npmjs.org),其他主機一律 403;消費端設 HTTPS_PROXY(不設 NODE_USE_ENV_PROXY = 公司電腦的常見設定;
 *       不吃代理的程式、不信任系統憑證庫的程式就會在這格紅,這正是要抓的)。代理記下每個 CONNECT 的 Host 標頭與 TLS 裡第一個請求的 Host,印在該格結尾。
 *   鏡像要的上游套件:鏡像在主機端,經主機網路向上游轉送(= 公司鏡像自己有上游)。協調者 2026-12-14 建議 http-closed 改成「鏡像與消費端同在只有
 *   loopback 的命名空間、上游先在主機抓進鏡像」:沒改 —— 那要鏡像多一個離線快取,而且先在主機跑一遍拿到的請求要與斷網那一遍逐一相同(含
 *   setup:all 的弱點 POST 內容),漏一個就是假紅;veth 做法下消費端同樣只連得到鏡像一個位址,由隔離對照組逐格證明。
 *   測試 CA:本檔用 openssl 產生(CA 私鑰簽完 leaf 立刻刪)、放進系統憑證庫(/usr/local/share/ca-certificates + update-ca-certificates),
 *   結束(含 SIGINT / SIGTERM)時移除並 `update-ca-certificates --fresh`。leaf 的 SAN = 127.0.0.1、各模式主機端位址、localhost、registry.npmjs.org。
 *   使用者自己跑的 npm(init、建鎖檔)另給 NODE_EXTRA_CA_CERTS(信任公司 CA 的常見設定);setup:all 與 CI 步驟不給,只能經系統憑證庫信任。
 *   (發布後的 official-proxy 也要測試 CA:代理以它重簽 TLS。)
 *   需要:Linux、免密碼 sudo、ip、setpriv、iptables、openssl、update-ca-certificates。缺一 → exit 2,訊息指名缺哪個(不退回「代理指死埠」的模擬)。
 *
 * ── 對照組(每格各自必紅且指名;量不到對照組造成的結果 = 儀器失效)──
 *   isolation     每個隔離模式開頭:同一支不吃代理的 node net.connect 探針,命名空間裡連 github.com(主機先解析的 IP:443)、Sigstore 信任根 IP:443、
 *                 以名字連 github.com 全部失敗;http-closed 與 official-proxy 連 registry.npmjs.org:443 也失敗;official-direct 連 registry.npmjs.org:443 成功;
 *                 official-proxy 經代理 CONNECT registry.npmjs.org:443 = 200、CONNECT github.com:443 = 403;同一支探針在主機端連 github.com 必須成功。
 *   anonymous-401 要登入的鏡像:不帶 token 的請求 → 401(① 要登入、② 匿名被拒)。
 *   h1 / h2 / h3  使用者的 npm 沒設 token 變數 → E401、不寫鎖檔、鏡像紀錄真的有 401;setup 沒設 → GOV-NPM-REGISTRY-001 指名變數、鏡像 0 個請求;
 *                 setup 給錯 → HTTP 401、鏡像紀錄真的有 401。全程輸出不得出現 token 值。
 *   c             設定檔網址帶帳密 → GOV-NPM-REGISTRY-001,輸出不得出現那串密碼。
 *   a             拿掉消費端副本裡現在放行的弱點豁免列 → 依賴檢查擋下、指名每一列 not-in-allowlist:<網址>(與 --published 的 (f) 同一支選法)。
 *   d             同網址改送竄改過的 npm tarball → 鎖檔 SHA-512 擋下;鏡像紀錄必須真的送出竄改版。
 *   i             http-closed(鏡像只有套件那一輪)拿掉 closedNetwork 宣告 → GOV-NPM-REGISTRY-002(沒宣告不會因為連不到就自動降級)。
 *   k             只准連官方拿掉 closedNetwork 宣告(= 拿掉整份 governance/npm-registry.json,回到預設官方 registry)→ 必紅,停在 Sigstore 信任根取不到(GOV-NPM-REGISTRY-002 / npm signature audit failed /
 *                 tuf-repo-cdn.sigstore.dev 其一;setup 那條路則是 npm 自己印「Failed to download」後 GOV-SETUP-001 指名 audit signatures 失敗,
 *                 PR #197 CI 18c61a22 official-proxy 實測;印出命中哪一個)。
 *   g             設計系統 https-auth 升級:候選的 package.json 多一個有弱點的相依 → GOV-UPGRADE-DEPENDENCY-001 指名它。
 *   j             設計系統 http-closed 升級(鏡像照轉送公鑰,= 只開 npm):base 沒宣告 closedNetwork → 升級交易必紅,停在 `npm signature audit failed`
 *                (npm audit signatures 先取 Sigstore 信任根;npm 自己的訊息只寫「Failed to download」,不寫 Sigstore 這個字)。
 *                 另把內附的 npm 官方公鑰清單(verify-upgrade-provenance.mjs PINNED_NPM_REGISTRY_KEYS)對 registry.npmjs.org/-/npm/v1/keys 比。
 *
 * ── TT 的六項(triage-tt-2026-12-14 第 24 行)在哪裡斷言 ──
 *   ① registry 要登入、② 匿名 401:anonymous-401 + h1/h3(https-auth 與 http-closed 各一輪)。
 *   ③ 候選與設計系統的 tarball 都經這個 registry:assertLockThroughRegistry(鏡像紀錄有候選的本機 200 GET;鎖檔裡的設計系統 tarball 也在紀錄)。
 *      候選要在建出 repo 的鎖檔裡,唯一例外(candidateLockRole 'init-only'):產品的 init 套件、建出的 repo 沒宣告它 —— 產品的 init 只複製檔案,
 *      改看 npm exec 那一次(發布前 = 鏡像從本機送出候選;發布後 = _npx 裡那一份的 integrity = npm 讀回)。0.1.0-beta.166 起(BL-544)。
 *   ④ 鎖檔每一筆 resolved 都經這個 registry 下載:lockDownloadReport(逐筆對本格鏡像紀錄的 200 GET,不抽樣;optional 而且 npm ci 實際沒裝的另列)。
 *      實際下載網址照 npm replace-registry-host 預設換算(registryDownloadPath):鎖檔記官方網址的照樣逐筆要鏡像 200 GET,不比字面網址(BL-544)。
 *   ⑤ init(npm exec)與 setup:all 都經這個 registry:buildRepo(init 那段時間的紀錄有 init 套件的 tarball)、runRepoCi(setup:all 那段時間有 tarball 下載)。
 *   ⑥ 建出的 repo 建得起來:runRepoCi(那個 repo 自己的 CI 步驟,含 npm run build,全過,且有 dist/index.html)。
 *   發布後模式沒有鏡像紀錄:③④⑤ 改看 resolved 全在 registry.npmjs.org、鎖檔 integrity = npm 讀回、出口紀錄只有 registry.npmjs.org(隔離保證別處連不到)。
 *
 * ── 極限(寫明,不冒充)──
 *   · 發布前「只准連官方」是模擬:候選還沒上 npm,registry.npmjs.org 在命名空間裡指到本機測試鏡像(測試 CA 簽的憑證,SAN 含 registry.npmjs.org),
 *     鏡像轉送官方、供應候選,候選的簽章是鏡像的測試金鑰。真名字、真憑證鏈、真簽章由發布後模式(--published)驗。
 *   · 發布後模式抓到問題時版號已經發布(immutable),只能走下一個修補版;它是讀回,不是閘。
 *   · 設計系統 https-auth 的升級停在弱點差集(出處驗證要 GitHub Release BOM + Sigstore attestation,發布前不存在),那一格升級後不跑 CI 步驟。
 *   · 設計系統的升級跑的是**本 commit** 的升級交易 + git apply,不是 base repo 裡的 `npm run sync-all -- --apply`:base 由 npm 上的上一版建出,
 *     0.1.0-beta.163 以前的 sync-all 沒有封閉網路車道(那些 repo 第一次升到 164 要在連得到外網的機器做);sync-all --apply 另要 GitHub 遠端。
 *     上一版 ≥ 164 之後可改跑 base 自己的 sync-all(協調者 2026-12-14 第 4 點,記為後續)。
 *   · 命名空間只切網路;檔案系統、行程、主機端 veth 位址上的其他服務仍看得到。主機端探針與 relay / 代理的 DNS 用主機的。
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
 *   沒有一手先例、自己設計的:斷網 × 本機 registry 的四模式 × 全新 / 升級矩陣;「只准 registry.npmjs.org」的網域白名單;
 *   封閉網路下 npm audit signatures 取 Sigstore 信任根失敗的處理(改以內附的 npm 公鑰驗)。Nix 的 sandbox(私有 network namespace)
 *   這次沒讀到逐字原文,不列。
 *   先例:workspace-app-examples-release.yml@dee12d5f :222-229 以免密碼 sudo `unshare --net`(只有 loopback 的命名空間)
 *   跑安裝步驟、:229-235 自備測試 CA 放進系統憑證庫 —— 本檔把兩件事收進共用驗證,產品不必各自寫。
 *
 * @gate-contract
 *   保證: 這次要發的套件(--candidate)在四種 registry 形狀(上方模式表)各自真的建得起全新專案、升得上去:init 與 setup:all 都經那個 registry、
 *         鎖檔每一筆都經它下載、建出的 repo 跑它自己的 CI 步驟全過;封閉格真斷網(github.com / Sigstore 信任根 / Playwright CDN 證明連不到)
 *         且五項逐項斷言。--published 對真的 registry.npmjs.org 在兩種官方形狀再驗已發布的那一版。
 *   紅: 任一斷言不過 → exit 1,指名哪一格、哪一步(封閉格指名第幾項)、輸出最後幾行;每個對照組(上方清單)把被保證的東西弄壞一次,
 *       沒照預期紅也是 exit 1。環境不夠(非 Linux、沒有免密碼 sudo、缺指令)、隔離自檢不成立、對照組量不到結果、參數寫錯、讀不到候選
 *       = 儀器失效 exit 2(不冒充紅綠)。
 *   綠: 每個指定的 (模式, 回合) 都跑完、斷言全過、對照組全照預期紅 → exit 0;不是抽籤:鎖檔逐筆比對不抽樣、每格開頭的隔離對照組
 *       先證明儀器看得到「連不到」。產品標 --first-release 的升級回合印 SKIPPED(不算綠,摘要照列)。
 *   最後一行 `REGISTRY-INSTALL-RESULT {...}`(每格的結論);有 GITHUB_STEP_SUMMARY 就寫一張表。
 *
 * 出貨給產品 repo(與 registry-install-verification.mjs、fake-npm-mirror.mjs、registry-egress-gateway.mjs 同批受管);
 * 只 import 也出貨給產品的模組。「是不是被直接執行」照出貨檔的寫法自己判(realpath 相等)。
 */

import { spawnSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { lookup } from 'node:dns/promises'
import { accessSync, constants as fsConstants, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { delimiter, dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { readPackageJsonFromTarball, spawnFakeNpmMirror } from './fake-npm-mirror.mjs'
import { spawnEgressGateway } from './registry-egress-gateway.mjs'
import { CANONICAL_NPM_REGISTRY } from './npm-registry-mirror.mjs'
import {
  CONNECT_PROBE_SOURCE,
  DESIGN_SYSTEM_PACKAGE,
  InstrumentFailure,
  PLAYWRIGHT_BROWSER_NOTICE_CODE,
  REQUIRED_DESIGN_SYSTEM_PACKAGES,
  UsageError,
  inNamespaceArgv,
  isolationPlan,
  isolationProbeTargets,
  isolationSetupCommands,
  isolationTeardownCommands,
  judgeIsolationProbes,
  leafCertificateExtensions,
  lockDownloadReport,
  modeById,
  nodeVersionMatches,
  A11Y_NOT_RUN_LINE,
  BLOCKED_HOSTS,
  CLOSED_NETWORK_ITEMS,
  candidateLockRole,
  extraBuildScripts,
  npxInstalledEntry,
  officialRedirectCommand,
  parseVerifyArgs,
  pickCiWorkflow,
  planCandidates,
  planCiSteps,
  planPublished,
  previousPublishedVersion,
  readCiWorkflowSteps,
  registryDownloadPath,
  requiredNodeVersion,
  selectAdvisoryControlRows,
  upgradeDryRunProblems,
  withoutDispositionRows,
} from './registry-install-verification.mjs'

const SCRIPTS_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const UPGRADE_TRANSACTION_MODULE = join(SCRIPTS_DIR, 'verify-upgrade-evidence.mjs')
const PROVENANCE_MODULE = join(SCRIPTS_DIR, 'verify-upgrade-provenance.mjs')
const MINUTE = 60_000
const REGISTRY_CONFIG = 'governance/npm-registry.json'
const BOOTSTRAP_LIB = 'scripts/lib/governance-dependency-bootstrap.mjs'
const TOKEN_VARIABLE = 'REGISTRY_INSTALL_TOKEN'
export const RESULT_MARKER = 'REGISTRY-INSTALL-RESULT '
const UPGRADE_MARKER = 'UPGRADE-TRANSACTION-RESULT '
const CA_STORE_FILE = '/usr/local/share/ca-certificates/registry-install-verification-ca.crt'
export const UPGRADE_CONTROL_DEPENDENCY = Object.freeze({ name: 'minimist', version: '0.0.8' })
const GIT_IDENTITY = ['-c', 'user.name=registry-install', '-c', 'user.email=registry-install@invalid', '-c', 'commit.gpgsign=false']

const sha512 = (bytes) => `sha512-${createHash('sha512').update(bytes).digest('base64')}`
const tail = (text, lines = 40) => String(text || '').split('\n').slice(-lines).join('\n')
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
class Cell {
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
    this.a11yNotRun = null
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
    this.fail(`${label} 失敗,輸出最後幾行:\n${tail(step.output)}`)
    return false
  }

  /** 消費端的一步:隔離模式在命名空間裡以原使用者身分跑,其餘直接跑。env 只帶呼叫端給的(不繼承主機環境)。 */
  consumer(label, argv, { cwd, env, timeoutMs = 20 * MINUTE }) {
    const command = which(argv[0], env.PATH)
    if (!command) instrument(`找不到 ${argv[0]}(PATH=${env.PATH})`)
    const clean = Object.fromEntries(Object.entries(env).filter(([, value]) => value !== undefined && value !== null))
    if (!this.plan) return run(`${this.label} ${label}`, [command, ...argv.slice(1)], { cwd, env: clean, timeoutMs })
    const wrapped = inNamespaceArgv(this.plan, { uid: process.getuid(), gid: process.getgid(), env: clean, command, args: argv.slice(1) })
    return run(`${this.label} ${label}`, wrapped, { cwd, env: process.env, timeoutMs })
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 環境:前置條件、測試 CA、命名空間
// ─────────────────────────────────────────────────────────────────────────────

function assertPrerequisites({ needCa }) {
  if (process.platform !== 'linux') instrument(`需要 Linux(網路命名空間與系統憑證庫);這台是 ${process.platform}。真斷網的回合只在 Linux CI(或有免密碼 sudo 的 Linux)跑得起來`)
  if (typeof process.getuid !== 'function') instrument('讀不到目前使用者的 uid')
  const missing = ['sudo', 'ip', 'setpriv', 'iptables', 'git', 'npm', ...(needCa ? ['openssl', 'update-ca-certificates'] : [])].filter((name) => !which(name))
  if (missing.length) instrument(`缺指令:${missing.join(', ')}(需要 iproute2、util-linux 的 setpriv、iptables${needCa ? '、openssl、ca-certificates' : ''})`)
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
    ['openssl', 'req', '-newkey', 'rsa:2048', '-nodes', '-keyout', at('leaf.key'), '-out', at('leaf.csr'), '-subj', '/CN=registry.npmjs.org'],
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

/** 隔離對照組:命名空間裡與主機端各跑同一支探針,judgeIsolationProbes 判。不成立 = 儀器失效(後面的「斷網下通過」不能當證據)。 */
async function verifyIsolation(cell, { proxy = null } = {}) {
  const addresses = await hostProbeAddresses()
  const egress = cell.mode.registry === 'official' ? cell.mode.egress : 'none'
  const targets = isolationProbeTargets({ egress, addresses, proxy })
  const parse = (step) => { try { return JSON.parse(step.stdout.trim().split('\n').at(-1)) } catch { return null } }
  const inside = parse(cell.consumer('isolation probe(命名空間)', ['node', '-e', CONNECT_PROBE_SOURCE, JSON.stringify(targets.inside)], { cwd: cell.dir, env: { PATH: process.env.PATH, HOME: cell.dir }, timeoutMs: MINUTE }))
  const host = parse(run(`${cell.label} isolation probe(主機端)`, [process.execPath, '-e', CONNECT_PROBE_SOURCE, JSON.stringify(targets.host)], { timeoutMs: MINUTE }))
  const verdict = judgeIsolationProbes({ egress, inside, host })
  console.log(`  探針(命名空間):${JSON.stringify(inside)}\n  探針(主機端):${JSON.stringify(host)}`)
  if (!verdict.ok) instrument(`[${cell.label}] 隔離對照組不成立:\n  ${verdict.problems.join('\n  ')}`)
  const hosts = BLOCKED_HOSTS.map((item) => item.host).join(' / ')
  cell.note(`隔離對照組:命名空間裡不吃代理的連線(IP:443 與以名字連)連不到 ${hosts}${egress === 'direct' ? ',只有 registry.npmjs.org:443 連得到' : egress === 'proxy' ? `,registry.npmjs.org 只能經代理(CONNECT 200),代理拒絕 ${hosts}(403)` : ',連得到的只有鏡像'};同一支探針在主機端連得到 github.com`)
}

// ─────────────────────────────────────────────────────────────────────────────
// 鏡像與出口
// ─────────────────────────────────────────────────────────────────────────────

/** 一格的鏡像設定(同一格的竄改對照組以同一個 port 重開)。 */
function mirrorOptionsFor(cell, ctx, extraTarballs = []) {
  const { mode } = cell
  return {
    host: mode.registry === 'official' || !cell.plan ? '127.0.0.1' : cell.plan.hostAddress,
    ...(mode.scheme === 'https' ? { tls: { keyPath: ctx.tls.keyPath, certPath: ctx.tls.certPath } } : {}),
    ...(mode.auth ? { requireToken: ctx.token } : {}),
    endpoints: { ...cell.endpoints },
    localTarballs: [...ctx.candidates.map((item) => item.path), ...extraTarballs],
    ...(ctx.plan.kind === 'design-system' && cell.round === 'upgrade' ? { upstreamVersions: true } : {}),
    ...(mode.registry === 'official' ? { publicOrigin: CANONICAL_NPM_REGISTRY.replace(/\/$/, '') } : {}),
  }
}

const startMirror = (cell, options) => spawnFakeNpmMirror(options, { workDir: cell.dir, env: { ...process.env, NODE_USE_ENV_PROXY: '1' } })

/** official 模式的出口(主機端):direct = tcp-relay + 命名空間 nat 轉 443;proxy = CONNECT 代理。target = 鏡像或真的 registry.npmjs.org。 */
async function startEgress(cell, ctx, target, { upstreamTrustsTestCa }) {
  if (cell.mode.registry !== 'official') return null
  const kind = cell.mode.egress === 'direct' ? 'tcp-relay' : 'connect-proxy'
  const gateway = await spawnEgressGateway({
    kind,
    host: cell.plan.hostAddress,
    ...(kind === 'tcp-relay'
      ? { target }
      : {
        allow: { 'registry.npmjs.org:443': target },
        intercept: { keyPath: ctx.tls.keyPath, certPath: ctx.tls.certPath },
        ...(upstreamTrustsTestCa ? { upstreamCaPath: ctx.tls.caPath } : {}),
      }),
  }, { workDir: cell.dir })
  if (kind === 'tcp-relay') {
    const redirect = officialRedirectCommand(cell.plan, gateway.port)
    if (sudo(`${cell.label} nat 443 → relay`, redirect).status !== 0) { await gateway.stop(); instrument(`命名空間 nat 轉送設不起來:${redirect.join(' ')}`) }
  }
  return gateway
}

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
function consumerEnvironments(cell, ctx, { proxyUrl = null } = {}) {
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
    ...(proxyUrl ? { HTTPS_PROXY: proxyUrl } : {}),
  }
  if (!cell.plan && !proxyUrl) {
    // 一般網路那一格:主機有代理(沙箱 / 公司網路)就照用,本機鏡像直連
    const hostProxy = process.env.HTTPS_PROXY || process.env.https_proxy
    if (hostProxy) Object.assign(base, { HTTPS_PROXY: hostProxy, NO_PROXY: ['127.0.0.1', 'localhost', process.env.NO_PROXY || process.env.no_proxy].filter(Boolean).join(',') })
  }
  const withToken = (env, value = ctx.token) => (cell.mode.auth ? { ...env, [TOKEN_VARIABLE]: value } : env)
  // 發布後的 official-proxy 也給:代理以測試 CA 重簽,使用者的 npm 照公司電腦的常見設定信任它(setup:all 與 CI 步驟只經系統憑證庫)
  const user = withToken({ ...base, ...(ctx.tls ? { NODE_EXTRA_CA_CERTS: ctx.tls.caPath } : {}) })
  return { base, user, setup: withToken(base), withToken, userNpmrc }
}

function writeRegistryConfig(dir, cell, registry, { closedNetwork = cell.mode.closedNetwork } = {}) {
  const config = {
    schemaVersion: 1,
    registry,
    ...(cell.mode.auth ? { auth: { kind: 'environment-variable', name: TOKEN_VARIABLE } } : {}),
    ...(closedNetwork ? { closedNetwork: true } : {}),
  }
  mkdirSync(join(dir, dirname(REGISTRY_CONFIG)), { recursive: true })
  writeFileSync(join(dir, REGISTRY_CONFIG), `${JSON.stringify(config, null, 2)}\n`)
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
  const { mirror, gateway, registry } = state
  const before = mirror ? mirror.requests().length : 0
  const gatewayBefore = gateway ? gateway.log().length : 0
  const init = cell.consumer(`${label} npm exec ${ctx.plan.init.bin}`, ['npm', 'exec', '--yes', `--registry=${registry}`, `--package=${ctx.plan.init.package}@${version}`, '--', ctx.plan.init.bin, dir], { cwd: cell.dir, env: envs.user })
  if (!cell.requireSuccess(init, `(${label})npm exec --package=${ctx.plan.init.package}@${version} -- ${ctx.plan.init.bin}`)) return null
  if (mirror) {
    const file = tarballPath(ctx.plan.init.package, version)
    if (!mirror.requests().slice(before).some((record) => record.method === 'GET' && record.status === 200 && decodePath(record.path) === file)) {
      cell.fail(`⑤(${label})init 那段時間鏡像沒有送出 ${file} —— npm exec 拿到的不是經這個 registry 的套件`)
    } else cell.note(`⑤(${label})init(npm exec)經這個 registry 拿到 ${file}`)
  } else if (gateway && !gateway.log().slice(gatewayBefore).some((entry) => entry.allowed && (entry.status === 200 || entry.status === 'connected'))) {
    cell.fail(`⑤(${label})init 那段時間出口沒有任何經 registry.npmjs.org 的連線`)
  }
  writeRegistryConfig(dir, cell, registry, { closedNetwork })
  if (!existsSync(join(dir, '.git')) && !cell.requireSuccess(cell.consumer(`${label} git init`, ['git', 'init', '-q'], { cwd: dir, env: envs.base }), 'git init')) return null
  if (!existsSync(join(dir, 'package-lock.json'))) {
    const lock = cell.consumer(`${label} npm install --package-lock-only`, ['npm', 'install', '--package-lock-only', '--no-audit', '--no-fund', `--registry=${registry}`], { cwd: dir, env: envs.user })
    if (!cell.requireSuccess(lock, `(${label})npm install --package-lock-only(經受測的 registry)`)) return null
  }
  const sha = gitCommit(cell, dir, envs.base, `${label}: ${ctx.plan.init.package}@${version}`)
  return sha ? { dir, sha } : null
}

/** 這個 repo 自己的 CI(從它的 .github/workflows 讀)→ 計畫。讀不到 = 紅(回 null)。 */
function repoCiPlan(cell, ctx, dir) {
  const workflowDir = join(dir, '.github/workflows')
  let files = []
  try {
    files = readdirSync(workflowDir).filter((name) => /\.ya?ml$/.test(name)).map((name) => ({ path: `.github/workflows/${name}`, text: readFileSync(join(workflowDir, name), 'utf8') }))
  } catch { /* 沒有 workflows → pickCiWorkflow 丟錯 */ }
  try {
    const workflow = pickCiWorkflow(files, ctx.options.ciWorkflow)
    const { job, steps } = readCiWorkflowSteps(workflow.text)
    const required = requiredNodeVersion(steps, (relative) => readFileSync(join(dir, relative), 'utf8'))
    const running = pathNodeVersion()
    if (!nodeVersionMatches(required.version, running)) {
      instrument(`[${cell.label}] 這個 repo 的 CI 用 Node ${required.version}(${required.source}),PATH 上的 node 是 ${running}:用那一版重跑(CI 的 setup-node 讀同一個版本檔)`)
    }
    const plan = planCiSteps(steps, { closedNetwork: cell.mode.closedNetwork })
    console.log(`  CI 步驟(${workflow.path} job ${job};Node ${running} = ${required.source} 的 ${required.version}):${plan.map((step) => step.label + (step.skip ? '(跳過)' : '')).join(' → ')}`)
    return { workflow: workflow.path, plan }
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

/** provider CLI 那一段(setup:all 裡的 setup-provider-cli-toolchain.mjs)有沒有走這一格的 registry、而且照封閉網路的規則跑。 */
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
    if (!downloaded.length) return { ok: false, detail: `setup:all 那段時間這一格的 registry 沒有送出任何 provider CLI 套件(${names.slice(0, 3).join('、')}…)的 tarball —— 不是經這條封閉的路裝的` }
    return { ok: true, detail: `${done};provider CLI 套件經這一格的 registry 下載 ${downloaded.length} 個(例 ${downloaded[0]})` }
  }
  // 發布後(沒有鏡像紀錄):provider CLI 那一段也要印封閉網路提醒(鎖定安裝一次 + provider CLI 一次 = 至少兩個區塊)
  const notices = setup.output.split('GOV-NPM-REGISTRY-NOTICE').length - 1
  if (notices < 2) return { ok: false, detail: `setup:all 只印了 ${notices} 個 GOV-NPM-REGISTRY-NOTICE 區塊(provider CLI 那一段沒有照封閉網路的規則跑)` }
  return { ok: true, detail: `${done};provider CLI 那一段印了封閉網路提醒(共 ${notices} 個區塊;發布後沒有鏡像紀錄,別處連不到由隔離對照組保證)` }
}

/** 跑這個 repo 自己的 CI 步驟(封閉格另補 build / build-storybook、逐項記五項)。回 { setup } 或 null。 */
function runRepoCi(cell, ctx, envs, dir, { mirror, label }) {
  const result = runRepoCiSteps(cell, ctx, envs, dir, { mirror, label })
  cell.requireItems(label, [1, 2, 3, 5])
  return result
}

function runRepoCiSteps(cell, ctx, envs, dir, { mirror, label }) {
  const ci = repoCiPlan(cell, ctx, dir)
  if (!ci) return null
  let setup = null
  let governanceChecked = false
  for (const step of ci.plan) {
    if (step.skip) {
      cell.note(`(${label})${step.label}:${step.skip}`)
      continue
    }
    const before = mirror ? mirror.requests().length : 0
    const argv = step.npx ? ['npx', ...step.source.split(/\s+/).slice(1)] : ['npm', ...step.args]
    const result = cell.consumer(`${label} ${step.label}`, argv, { cwd: dir, env: envs.setup, timeoutMs: 20 * MINUTE })
    if (step.kind === 'install') {
      setup = result
      const finished = result.status === 0 && result.output.includes('scope=local-bootstrap')
      cell.item(1, label, finished, finished ? `${step.label}(CI 的「${step.source}」)結束碼 0、印出 scope=local-bootstrap 完成行` : `${step.label} 結束碼 ${result.status}${result.status === 0 ? '、卻沒有 scope=local-bootstrap 完成行' : `,輸出最後幾行:\n${tail(result.output)}`}`)
      const notice = result.output.includes(PLAYWRIGHT_BROWSER_NOTICE_CODE)
      cell.item(5, label, notice && result.status === 0, notice ? (result.status === 0 ? `setup:all 印出 ${PLAYWRIGHT_BROWSER_NOTICE_CODE} 而且結束碼 0` : `印了 ${PLAYWRIGHT_BROWSER_NOTICE_CODE},但 setup:all 結束碼 ${result.status}`) : `setup:all 輸出沒有 ${PLAYWRIGHT_BROWSER_NOTICE_CODE}(BL-021:封閉網路裝不到瀏覽器要照實提醒、不得讓 setup:all 失敗)`)
      if (cell.mode.closedNetwork) {
        const provider = providerCliEvidence(cell, dir, result, mirror, before)
        cell.item(3, label, provider.ok, provider.detail)
      }
      if (!cell.requireSuccess(result, `(${label})${step.label}(CI 的「${step.source}」;鎖定安裝 + 簽章 + 弱點 + 治理檢查)`)) return null
      if (!result.output.includes('scope=local-bootstrap')) cell.fail(`(${label})setup:all 結束碼 0 卻沒有印出 scope=local-bootstrap 的完成行`)
      if (mirror) {
        if (!mirror.requests().slice(before).some((record) => record.method === 'GET' && record.status === 200 && /\/-\/[^/]+\.tgz$/.test(decodePath(record.path)))) {
          cell.fail(`⑤(${label})setup:all 那段時間鏡像沒有送出任何 tarball —— 鎖定安裝沒有經這個 registry`)
        } else cell.note(`⑤(${label})setup:all 的鎖定安裝經這個 registry 下載`)
      }
      continue
    }
    if (step.args?.[0] === 'run' && step.args?.[1] === 'governance:check') {
      governanceChecked = true
      cell.item(2, label, result.status === 0, result.status === 0 ? `CI 的「${step.source}」結束碼 0` : `結束碼 ${result.status},輸出最後幾行:\n${tail(result.output)}`)
    }
    if (step.kind === 'a11y' && cell.mode.closedNetwork && result.status !== 0) {
      // 封閉網路:瀏覽器下載不到 → 沒跑(不是失敗);其他原因的失敗照紅
      const missingBrowser = /Executable doesn't exist|playwright install|browserType\.launch|GOV-PLAYWRIGHT/i.test(result.output)
      if (missingBrowser) {
        cell.a11yNotRun = A11Y_NOT_RUN_LINE
        cell.note(`(${label})${A11Y_NOT_RUN_LINE}`)
      } else cell.fail(`(${label})${step.label} 沒過,而且不是因為瀏覽器下載不到:\n${tail(result.output)}`)
      continue
    }
    if (step.mustPass) { if (!cell.requireSuccess(result, `(${label})${step.label}`)) return null; continue }
    if (result.status === 0) cell.note(`(${label})${step.label} 通過`)
    else cell.fail(`(${label})${step.label} 沒過:\n${tail(result.output)}`)
  }
  if (cell.mode.closedNetwork && !governanceChecked) {
    // 這個 repo 的 CI 沒有 governance:check:照樣跑一次(第 2 項不得因為 CI 沒寫就不驗)
    const check = cell.consumer(`${label} npm run governance:check(補跑)`, ['npm', 'run', 'governance:check'], { cwd: dir, env: envs.setup, timeoutMs: 20 * MINUTE })
    cell.item(2, label, check.status === 0, `CI 步驟裡沒有 governance:check,另外跑:結束碼 ${check.status}${check.status === 0 ? '' : `\n${tail(check.output)}`}`)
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
  }
  const built = ['dist/index.html', ...listDirs(join(dir, 'apps')).map((name) => `apps/${name}/dist/index.html`)].filter((path) => existsSync(join(dir, path)))
  if (!built.length) cell.fail(`⑥(${label})CI 步驟全過,卻找不到任何 dist/index.html(建出來的東西在哪?)`)
  else cell.note(`⑥(${label})這個 repo 自己的 CI(${ci.workflow})全過,建出 ${built.join('、')}`)
  return { setup }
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
  } else if (!report.outside.length) cell.note(`④(${label})鎖檔 ${report.checked} 筆 resolved 全在 ${registry} 底下(發布後模式沒有鏡像紀錄;別處連不到由隔離對照組保證)`)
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

async function freshControls(cell, ctx, envs, repo, state) {
  const { dir } = repo
  const configPath = join(dir, REGISTRY_CONFIG)
  const configBytes = readFileSync(configPath)
  const controls = cell.mode.controls[ctx.published ? 'published' : 'fresh']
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
    writeFileSync(configPath, configBytes)
  }
  if (controls.includes('a')) await controlAdvisoryRows(cell, dir, envs.setup)
  if (controls.includes('i') || controls.includes('k')) {
    // (k) 官方網址只在宣告 closedNetwork 時收(GOV-NPM-REGISTRY-001),所以「只准連官方、沒宣告」的真實形狀 = 沒有這份設定檔、
    // 回到預設的官方 registry;寫成「官方網址 + closedNetwork: false」會在連網前就被 001 擋下,量不到 Sigstore 那一段(PR #197 CI b46e29c2 實證)。
    if (controls.includes('k')) rmSync(configPath)
    else writeRegistryConfig(dir, cell, state.registry, { closedNetwork: false })
    if (controls.includes('i')) expectRed(cell, dependenciesOnly(cell, dir, envs.setup, 'control-i'), '(i) 封閉網路拿掉 closedNetwork 宣告', { needles: ['GOV-NPM-REGISTRY-002'] })
    else expectRed(cell, dependenciesOnly(cell, dir, envs.setup, 'control-k'), '(k) 只准連官方拿掉 closedNetwork 宣告', { pattern: /GOV-NPM-REGISTRY-002|npm signature audit failed|tuf-repo-cdn\.sigstore\.dev|npm error Failed to download[\s\S]*audit signatures --registry=\S+ failed/ })
    writeFileSync(configPath, configBytes)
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

/** 對照組 (a):拿掉消費端副本裡現在放行的弱點豁免列 → 依賴檢查擋下、逐列指名。 */
async function controlAdvisoryRows(cell, dir, env) {
  const bootstrapPath = join(dir, BOOTSTRAP_LIB)
  const bytes = readFileSync(bootstrapPath)
  const module = await import(`${pathToFileURL(bootstrapPath).href}?control-a=${Date.now()}`)
  const rows = selectAdvisoryControlRows(module.TAR_ADVISORY_DISPOSITIONS, new Date().toISOString().slice(0, 10))
  if (!rows.length) instrument(`[${cell.label}] 對照組 (a) 做不出來:消費端副本沒有現在放行的豁免列`)
  writeFileSync(bootstrapPath, withoutDispositionRows(bytes.toString('utf8'), rows, '(a)'))
  try {
    expectRed(cell, dependenciesOnly(cell, dir, env, 'control-a'), `(a) 拿掉 ${rows.length} 列現在放行的弱點豁免`, { needles: rows.map((row) => `not-in-allowlist:${row.url}`) })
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

async function freshRound(cell, ctx, state) {
  const envs = consumerEnvironments(cell, ctx, { proxyUrl: state.proxyUrl })
  authLine(cell, envs, state.registry)
  const repo = buildRepo(cell, ctx, envs, state, { dir: join(cell.dir, 'repo'), version: ctx.plan.init.version, closedNetwork: cell.mode.closedNetwork, label: 'fresh' })
  if (!repo) { cell.requireItems('fresh', [1, 2, 3, 5]); return }
  const ci = runRepoCi(cell, ctx, envs, repo.dir, { mirror: state.mirror, label: 'fresh' })
  if (!ci) return
  assertInstallNotices(cell, ci.setup, 'fresh')
  if (state.mirror) assertAuditRoutes(cell, state.mirror, 'fresh')
  assertLockThroughRegistry(cell, ctx, repo.dir, { registry: state.registry, mirror: state.mirror, label: 'fresh', npmCache: envs.base.npm_config_cache })
  assertCleanWorktree(cell, repo.dir, 'CI 步驟')
  if (cell.failures.length) return
  await freshControls(cell, ctx, envs, repo, state)
}

async function upgradeRound(cell, ctx, state) {
  const envs = consumerEnvironments(cell, ctx, { proxyUrl: state.proxyUrl })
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
  if (cell.failures.length) return
  console.log(`· [${cell.label}] base:${ctx.plan.init.package}@${ctx.previousVersion},protected base ${base.sha.slice(0, 12)}`)
  if (!designSystem) {
    const update = cell.consumer(`upgrade ${ctx.plan.update.bin}`, ['npm', 'exec', '--yes', `--registry=${state.registry}`, `--package=${ctx.plan.update.package}@${ctx.plan.update.version}`, '--', ctx.plan.update.bin], { cwd: base.dir, env: envs.user })
    const updated = update.status === 0
    cell.item(4, 'upgrade', updated, updated ? `產品升級指令 ${ctx.plan.update.bin}(${ctx.previousVersion} → ${ctx.plan.update.version})結束碼 0` : `產品升級指令 ${ctx.plan.update.bin} 結束碼 ${update.status}:\n${tail(update.output)}`)
    if (!cell.requireSuccess(update, `產品升級指令 ${ctx.plan.update.bin}(${ctx.previousVersion} → ${ctx.plan.update.version})`)) return
    if (!gitCommit(cell, base.dir, envs.base, `upgrade to ${ctx.plan.update.version}`)) return
  } else if (!cell.mode.closedNetwork) {
    await designSystemDryRun(cell, ctx, state, envs, base)
    return
  } else {
    const upgraded = await designSystemFullUpgrade(cell, ctx, state, envs, base, { npmOnlyControl })
    cell.item(4, 'upgrade', upgraded, upgraded
      ? `升級交易 ${ctx.previousVersion} → ${ctx.plan.init.version} 整段跑完,出處車道 npm-registry-signature、兩個套件 integrity = 候選、patch 已套上提交`
      : '升級交易沒有走完(原因見上面的失敗)')
    if (!upgraded) return
  }
  const ci = runRepoCi(cell, ctx, envs, base.dir, { mirror: state.mirror, label: 'upgrade' })
  if (!ci) return
  assertInstallNotices(cell, ci.setup, 'upgrade')
  assertLockThroughRegistry(cell, ctx, base.dir, { registry: state.registry, mirror: state.mirror, label: 'upgrade', npmCache: envs.base.npm_config_cache })
  assertCleanWorktree(cell, base.dir, '升級後的 CI 步驟')
}

/** 在消費端跑升級交易本身(sync-all --apply 呼叫的 reconstructExpectedUpgrade)。full = 整段跑完寫 patch;否則停在弱點差集。 */
function runUpgradeTransaction(cell, label, { dir, baseSha, candidate, env, full = null }) {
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
  const step = cell.consumer(label, ['node', '--input-type=module', '-e', driver, '--', dir, baseSha, candidate, pathToFileURL(UPGRADE_TRANSACTION_MODULE).href, ...extra], { cwd: dir, env, timeoutMs: 25 * MINUTE })
  const line = step.stdout.split('\n').find((text) => text.startsWith(UPGRADE_MARKER))
  let result = null
  if (line) { try { result = JSON.parse(line.slice(UPGRADE_MARKER.length)) } catch { result = null } }
  return { ...step, result }
}

async function designSystemDryRun(cell, ctx, state, envs, base) {
  const candidate = ctx.plan.init.version
  const green = runUpgradeTransaction(cell, 'upgrade dry-run', { dir: base.dir, baseSha: base.sha, candidate, env: envs.setup })
  if (!cell.requireSuccess(green, `升級 dry-run(${ctx.previousVersion} → ${candidate})`)) return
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
  const pack = run('pack control-g', [which('npm'), 'pack', join(controlDir, 'package'), '--pack-destination', controlPack, '--json', '--ignore-scripts'], { cwd: cell.dir, env: envs.base })
  const packed = readdirSync(controlPack).filter((name) => name.endsWith('.tgz'))
  if (pack.status !== 0 || packed.length !== 1) instrument(`對照組 (g) 重新打包失敗:\n${tail(pack.output, 20)}`)
  if (sha512(readFileSync(join(controlPack, packed[0]))) === designSystem.integrity) instrument('對照組 (g) 重打的位元組與候選相同 —— 沒有造出差異')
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

/** 宣告封閉網路的設計系統升級:整段交易 → git apply → commit(之後由呼叫端跑 CI 步驟)。npm-only 先跑 (j)。 */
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
  const provenance = green.result?.provenance
  if (provenance?.lane !== 'npm-registry-signature') cell.fail(`升級出處不是 npm-registry-signature 車道:${JSON.stringify(provenance)}`)
  if (provenance?.registry !== state.registry) cell.fail(`出處的 registry ${provenance?.registry} ≠ ${state.registry}`)
  if (JSON.stringify(provenance?.keyids) !== JSON.stringify([state.mirror.signingKey.keyid])) cell.fail(`出處的 keyids ${JSON.stringify(provenance?.keyids)} 不是鏡像替候選簽的那一把`)
  for (const name of REQUIRED_DESIGN_SYSTEM_PACKAGES) {
    const recorded = (provenance?.packages || []).find((item) => item?.name === name)
    const expected = ctx.candidates.find((item) => item.name === name)
    if (recorded?.version !== candidate || recorded?.integrity !== expected?.integrity) cell.fail(`出處的 ${name} ${recorded?.version}(${recorded?.integrity})不是候選的位元組`)
  }
  for (const needle of ['GOV-NPM-REGISTRY-NOTICE', '設計系統的發布來源', 'tuf-repo-cdn.sigstore.dev']) {
    if (!green.output.includes(needle)) cell.fail(`升級輸出沒有「${needle}」(沒驗的 GitHub / Sigstore 要照實列出)`)
  }
  if (!existsSync(patchPath)) { cell.fail('升級交易成功卻沒有寫出 patch'); return false }
  if (cell.failures.length) return false
  if (!cell.requireSuccess(cell.consumer('git apply', ['git', 'apply', '--binary', '--index', patchPath], { cwd: base.dir, env: envs.base }), 'git apply 重建的 patch')) return false
  if (!gitCommit(cell, base.dir, envs.base, `upgrade ${ctx.previousVersion} → ${candidate}`)) return false
  cell.note(`升級交易:${ctx.previousVersion} → ${candidate}(出處 npm-registry-signature、integrity 相符),patch 已套上提交`)
  return true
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
  const state = { mirror: null, mirrorOptions: null, gateway: null, registry: null, proxyUrl: null }
  try {
    if (mode.isolation === 'namespace') {
      cell.plan = isolationPlan({ index: mode.index, tag: planTag, official: mode.egress === 'direct' })
      setupIsolation(cell.plan, cell.dir)
    }
    if (!published) {
      state.mirrorOptions = mirrorOptionsFor(cell, ctx, ctx.previousTarball ? [ctx.previousTarball] : [])
      state.mirror = await startMirror(cell, state.mirrorOptions)
      state.mirrorOptions.port = state.mirror.port
    }
    state.gateway = await startEgress(cell, ctx, published ? { host: 'registry.npmjs.org', port: 443 } : { host: '127.0.0.1', port: state.mirror.port }, { upstreamTrustsTestCa: !published })
    if (state.gateway && mode.egress === 'proxy') state.proxyUrl = `http://${cell.plan.hostAddress}:${state.gateway.port}`
    state.registry = mode.registry === 'official' ? CANONICAL_NPM_REGISTRY : state.mirror.registry
    console.log(`· [${cell.label}] ${mode.label};registry ${state.registry}${state.mirror && mode.registry === 'official' ? `(本機測試鏡像 ${state.mirror.origin} 假扮)` : ''}${state.proxyUrl ? `;HTTPS_PROXY=${state.proxyUrl}` : ''}`)
    if (cell.plan) await verifyIsolation(cell, { proxy: state.proxyUrl ? { host: cell.plan.hostAddress, port: state.gateway.port } : null })
    if (mode.auth && mode.controls[cell.round].includes('anonymous-401')) await controlAnonymous401(cell, ctx, state.mirror)
    if (cell.round === 'fresh') await freshRound(cell, ctx, state)
    else await upgradeRound(cell, ctx, state)
    // 封閉格:這一回合該有的項目(全新 1/2/3/5;升級 1–5)每一項都要有一個斷言;前面提早結束的,沒記到的那幾項指名紅
    cell.requireItems(cell.round, cell.round === 'upgrade' ? [1, 2, 3, 4, 5] : [1, 2, 3, 5])
    if (state.gateway && mode.egress === 'proxy') {
      const entries = state.gateway.log()
      const denied = entries.filter((entry) => !entry.allowed)
      const allowed = entries.filter((entry) => entry.allowed && entry.status === 200)
      const hostHeaders = [...new Set(allowed.map((entry) => entry.hostHeader))]
      const innerHosts = [...new Set(entries.filter((entry) => entry.firstRequest).map((entry) => entry.innerHost))]
      const tlsErrors = entries.filter((entry) => entry.error)
      console.log(`  代理紀錄:放行 ${allowed.length} 個 CONNECT(CONNECT 的 Host 標頭:${hostHeaders.join(', ') || '無'};TLS 裡請求的 Host:${innerHosts.join(', ') || '無'}),拒絕 ${denied.length} 個${denied.length ? `(${[...new Set(denied.map((entry) => entry.request))].join('、')})` : ''}${tlsErrors.length ? `;TLS / 上游錯誤 ${tlsErrors.length} 個(${[...new Set(tlsErrors.map((entry) => entry.error))].join('、')})` : ''}`)
    }
  } finally {
    if (state.gateway) await state.gateway.stop()
    if (state.mirror) await state.mirror.stop()
    if (cell.plan) teardownIsolation(cell.plan)
  }
}

/** --isolation-self-check:只建命名空間、跑探針、拆掉(CI 每格第一步,一分鐘內知道隔離成不成立)。 */
async function isolationSelfCheck(options, scratch) {
  const modes = options.modes.map(modeById)
  const needCa = modes.some((mode) => mode.egress === 'proxy')
  assertPrerequisites({ needCa })
  planTag = randomBytes(2).toString('hex')
  // 攔截式代理要一張憑證才起得來;自檢只量 CONNECT 的放行 / 拒絕,不進系統憑證庫
  const ctx = { tls: needCa ? makeTestCertificates(join(scratch, 'tls'), modes) : null }
  for (const id of options.modes) {
    const mode = modeById(id)
    const cell = new Cell({ mode, round: 'self-check', scratch })
    if (mode.isolation !== 'namespace') { console.log(`· [${cell.label}] 一般網路,不隔離;沒有隔離對照組要跑`); continue }
    let dummy = null
    let gateway = null
    try {
      cell.plan = isolationPlan({ index: mode.index, tag: planTag, official: mode.egress === 'direct' })
      setupIsolation(cell.plan, cell.dir)
      if (mode.registry === 'official') {
        dummy = createServer((socket) => socket.destroy())
        await new Promise((done) => dummy.listen(0, '127.0.0.1', done))
        gateway = await startEgress(cell, ctx, { host: '127.0.0.1', port: dummy.address().port }, { upstreamTrustsTestCa: true })
      }
      await verifyIsolation(cell, { proxy: gateway && mode.egress === 'proxy' ? { host: cell.plan.hostAddress, port: gateway.port } : null })
    } finally {
      if (gateway) await gateway.stop()
      if (dummy) dummy.close()
      if (cell.plan) teardownIsolation(cell.plan)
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
  const needCa = modes.some((mode) => (!published && mode.scheme === 'https') || mode.egress === 'proxy')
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
        await runCell(cell, ctx)
      }
    }
  } finally {
    cleanup()
    process.off('SIGINT', onSignal)
    process.off('SIGTERM', onSignal)
  }
  return { cells, scratch }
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
    ...(cell.a11yNotRun ? { a11y: cell.a11yNotRun } : {}),
  }))
  for (const row of rows) {
    if (row.items) console.log(`  [${row.cell}] 封閉項目:${Object.entries(row.items).map(([number, value]) => `${number}「${CLOSED_NETWORK_ITEMS[number]}」${value === 'pass' ? '過' : '沒過'}`).join(';')}`)
    if (row.a11y) console.log(`  [${row.cell}] ${row.a11y}`)
  }
  console.log(`${RESULT_MARKER}${JSON.stringify(rows)}`)
  if (process.env.GITHUB_STEP_SUMMARY) {
    const table = ['| 格 | 結論 | 失敗 | 通過的斷言 / 對照組 | 封閉項目 1–5 | 備註 |', '|---|---|---|---|---|---|', ...rows.map((row) => `| ${row.cell} | ${row.result} | ${row.failures} | ${row.checks} | ${row.items ? Object.entries(row.items).map(([number, value]) => `${number}${value === 'pass' ? '✓' : '✗'}`).join(' ') : '—'} | ${[row.why, row.a11y].filter(Boolean).join(';') || ''} |`)].join('\n')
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
    console.log(`\n✓ ${rows.length - skipped.length} 格全過${skipped.length ? `;${skipped.length} 格 SKIPPED(${skipped.map((row) => row.cell).join('、')},不算通過)` : ''}`)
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
