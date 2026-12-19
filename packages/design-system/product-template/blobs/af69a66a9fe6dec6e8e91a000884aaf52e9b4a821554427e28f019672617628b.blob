# Troubleshooting

常見問題 + fix。

## Install / Build

| 症狀 | 修法 |
|---|---|
| `npm ci` ERESOLVE peer dep | 加 `--legacy-peer-deps`(`.npmrc` 已配)|
| `Failed to resolve "lucide-react"` / `react-is` | 用 `sync-all --apply --to <known-good-exact-version>` 開 upgrade PR；不要安裝 `@beta` |
| `npm run build` TS5062 path substitution | Root tsconfig 不要 paths 用 `*`,per-app tsconfig 才宣告 `@/*: ./src/*` |
| Tailwind class 不生效(Button 純文字無樣式)| globals.css 漏 `@source '../node_modules/@qijenchen/design-system/src/**/*'` directive |
| 公司網路只連得到內部 npm 鏡像(Artifactory / Nexus),`setup:all` 連 `registry.npmjs.org` 失敗 | 提交 `governance/npm-registry.json`(README「Company npm registry mirror」);自己跑的 `npm install` 另在使用者 `~/.npmrc` 設同一個 `registry=` |
| `GOV-NPM-REGISTRY-001` | `governance/npm-registry.json` 格式不對:收 `https://` 或 `http://`、網址不帶帳密 / query / fragment;`closedNetwork` 只收 `true`(不要就刪掉這個鍵);官方網址 `https://registry.npmjs.org/` 只在同時寫 `"closedNetwork": true`、不帶 `auth` 時收(只連得到 npm 本身的網路,0.1.0-beta.164 起),其餘要官方就刪掉這個檔;token 放環境變數(`auth.kind: environment-variable` 指名變數)或使用者 `~/.npmrc` 那一行,不寫進 repo |
| `GOV-NPM-REGISTRY-002` | 鏡像沒轉送訊息裡指名的端點(`-/npm/v1/keys` / `-/npm/v1/attestations/…` / `-/npm/v1/security/advisories/bulk`),直連官方也不通:請鏡像管理者轉送該端點,或放行直連 `registry.npmjs.org` 讀那一份。整個網路本來就連不到官方與 `tuf-repo-cdn.sigstore.dev`(封閉網路):在 `governance/npm-registry.json` 寫 `"closedNetwork": true`(README「Company npm registry mirror」),鏡像沒提供的檢查改成提醒;沒寫就不會自動跳過。0.1.0-beta.164 起升級(`sync-all`)也照這個宣告,只要連得到 npm(`docs/04-ds-upgrade.md`「Networks that reach only npm」) |
| `setup:all` 停在 `GOV-SETUP-001:… audit signatures … failed with exit 1`,或升級停在 `npm signature audit failed`;兩者訊息都只有 `npm error Failed to download` | 簽章檢查要先向 `tuf-repo-cdn.sigstore.dev` 取 Sigstore 信任根,這台機器連不到。網路本來就只連得到 npm(經公司鏡像或直連官方):照 [04](04-ds-upgrade.md)「Networks that reach only npm」在 `governance/npm-registry.json` 宣告 `"closedNetwork": true`;不是這種網路就放行那個網址。 |
| `GOV-NPM-REGISTRY-NOTICE`(安裝 / 升級照常完成) | 不是錯誤:鏡像是明文 `http://`,或宣告了 `closedNetwork`。區塊逐項列出這次沒保護到 / 沒做的檢查(升級時另列設計系統套件只以 npm 簽章確認、沒讀 GitHub Release 與 Sigstore);要讓它們也擋得住,鏡像改 `https://` 並轉送 `-/npm/v1/keys` 與 `-/npm/v1/security/advisories/bulk`;宣告了 `closedNetwork` 時,來源證明(attestation)另要連得到 `tuf-repo-cdn.sigstore.dev`,鏡像怎麼設都補不了 |
| `GOV-SUPPLY-001 … resolved URL is not the canonical exact npm registry tarball` | 鎖檔記的下載網址不是官方、也不是 `governance/npm-registry.json` 設定的鏡像:用設定的鏡像重跑 `npm install --package-lock-only` |

## Playwright 瀏覽器

`npm run audit:a11y` 用 Playwright 的 Chromium 量(axe 的 WCAG 2 A + AA,加上 DS 的 UI 幾何:頁首高 / 側欄列高 / 搜尋框、下拉、頁首標題到後面第一個操作的間距 / 圓角照用途,判準讀安裝的 DS `tools/ui-geometry/contract.json`)。`npm run setup:all` 會裝 `package-lock.json` 鎖定的那一版 Chromium 到 `node_modules`(`PLAYWRIGHT_BROWSERS_PATH=0`;唯讀的雲端映像也裝得進去),裝完讀回確切版本;Linux 上連 Chromium 要的系統函式庫一起裝(`--with-deps`,需要 root 或免密碼 sudo,devcontainer 已具備)。`audit:a11y` 啟動時依序找 setup 裝的那一份 → 環境變數 `PLAYWRIGHT_BROWSERS_PATH` 指的那一份 → 使用者快取,第一個版本對得上的就用它;映像預設的別版瀏覽器不會再讓整批量不到。三處都沒有時,改找這台裝好的 Google Chrome / Microsoft Edge(Playwright channel `chrome` / `msedge` 的固定安裝位置;不是鎖定版,版本可能不同),找到就先用同一台、同樣的參數開一頁對照頁(印「對照頁:這台裝好的 … 開得出來 / 開不出來 —— 原因」),開得出來才用它量全部;開不出來 = 這台的瀏覽器在這裡量不了,當成沒有。每次開頭印一行「瀏覽器:<哪一個> <版本>」。

**取捨(封閉網路)**:瀏覽器從 Playwright 的 CDN 下載,不經 npm registry、也不經 `governance/npm-registry.json` 的鏡像,只開 npm 的網路連不到。所以 `governance/npm-registry.json` 宣告了 `"closedNetwork": true` 時,瀏覽器沒裝成**不讓 `setup:all` 失敗**,只印一行 `GOV-PLAYWRIGHT-NOTICE`:沒量到這台機器上 `audit:a11y` 的瀏覽器量測。有 GitHub 時 PR 的 `Verify consumer` 照常在 CI 量;沒有 GitHub 時沒有 CI 替它量,只剩各台機器自己裝好的 Chrome / Edge(下面說明)—— 在同一個檔宣告 `"playwrightBrowserMirror"`(公司內部、照 Playwright CDN 路徑排的瀏覽器鏡像,README「Company npm registry mirror」),`setup:all` 就從那裡裝、照舊讀回確切版本;沒宣告時 `governance:check` 列 `GOV-A11Y-COVERAGE-001`「a11y 的瀏覽器量測只能靠每台機器自己裝好的 Chrome / Edge」;`audit:a11y` 先找這台裝好的 Chrome / Edge(封閉網路的開發機多半有公司裝的),找到而且開得出對照頁就用它量全部,都沒有(或開不出對照頁)才印一行「沒量到:audit:a11y 的瀏覽器量測…原因 <宣告>」(開不出對照頁時原因另指名那一台、哪一步)、只量四條不需瀏覽器的規則(`html-has-lang` / `html-lang-valid` / `document-title` / `meta-viewport`,看建出來的 `dist/index.html`),不因缺瀏覽器讓 `npm run verify:consumer` 紅(其他檢查有錯照擋;這不是 WCAG 通過)。沒宣告 `closedNetwork` 卻找不到瀏覽器(鎖定版與 Chrome / Edge 都沒有,或 Chrome / Edge 開不出對照頁)→ `audit:a11y` 照舊 `INSTRUMENT-FAIL` 紅,不靠「裝不起來」推斷受限。對照頁開得出來、app 的頁面卻沒渲染 → 不論有沒有宣告都 `INSTRUMENT-FAIL` 紅(那不是環境限制)。沒宣告時下載失敗照舊讓 `setup:all` 失敗 —— 不做「連不到就自動略過」,免得網路一擋,本機的 a11y 量具就默默不見。宣告了也只放寬下載這一步:裝了但版本讀回對不上,照舊失敗。

| 症狀 | 修法 |
|---|---|
| `audit:a11y` 印 `INSTRUMENT-FAIL … 找不到 Playwright <版本> 鎖定的 Chromium …(headless shell revision <N>)` | 本機沒有對版的瀏覽器。在 repo 根目錄跑 `PLAYWRIGHT_BROWSERS_PATH=0 npx --no-install playwright install chromium`(只寫 `node_modules`),或重跑 `npm run setup:all` |
| `GOV-PLAYWRIGHT-NOTICE`(`setup:all` 照常完成) | 宣告了封閉網路、瀏覽器這次沒裝成。相依套件與治理檢查都好了,只是這台機器上 `audit:a11y` 的瀏覽器量測沒量到(`audit:a11y` 只印「沒量到」、量四條靜態規則)。要補:在連得到 Playwright CDN 的網路,於 repo 根目錄跑上一列那一行;公司若有 Playwright 瀏覽器的內部鏡像,在 `governance/npm-registry.json` 寫 `"playwrightBrowserMirror": "<網址>"` 後重跑 `npm run setup:all`([Playwright 文件「Browsers」](https://playwright.dev/docs/browsers));`setup:all` 會剝掉環境裡的 `PLAYWRIGHT_*` 變數,只認這個檔 |
| `GOV-A11Y-COVERAGE-001`(`governance:check` 的 WARNING,不擋) | 宣告了 `closedNetwork`、沒宣告 `playwrightBrowserMirror`:setup 裝不到瀏覽器,也沒有 GitHub 的 `Verify consumer` 替它量 —— `audit:a11y` 只能用那台機器自己裝好的 Google Chrome / Microsoft Edge 量(印「瀏覽器:這台裝好的 …」);那台兩種都沒有時只量四條靜態規則並印「沒量到」。要每台都量得到:照上一列宣告內部瀏覽器鏡像 |
| `audit:a11y` 印「沒量到:audit:a11y 的瀏覽器量測 …,原因 governance/npm-registry.json 宣告 closedNetwork …」 | 同上一列:宣告受限、這台沒有 Playwright 瀏覽器,也沒有 Chrome / Edge 或有但開不出對照頁(原因在「對照頁:這台裝好的 … 開不出來 —— …」那一行),只量了四條靜態規則(那四條有錯照樣紅)。要量全部:這台裝 Google Chrome 或 Microsoft Edge(或讓已裝的那一台開得起來),或宣告 `playwrightBrowserMirror` 後重跑 `npm run setup:all` |
| `audit:a11y` 印「瀏覽器:這台裝好的 Google Chrome …(不是鎖定版)」 | 鎖定版 Chromium 沒裝成,改用這台的 Chrome / Edge 量;結果照樣算數。想用鎖定版:照第一列那一行裝,或宣告 `playwrightBrowserMirror` 後重跑 `npm run setup:all` |
| `audit:a11y` 列 `ui-geometry-<規則>`(例 `ui-geometry-chrome-header-height`、`ui-geometry-sidebar-row-height`、`ui-geometry-compressible-action-gap`、`ui-geometry-radius-r3`) | 建出來的頁面在 1440 / 1024 兩種寬度量到的尺寸與 DS 規格不符;每筆印量到幾 px、應為幾 px、哪個元素、DS 規格哪一段。常見原因是在 DS 元件上蓋了 `h-*` / `gap-*` / `rounded-lg` 這類 class:拿掉,改用元件自己的尺寸。產品確定要保留 → `npm run audit:a11y -- --record --by <who> --reason <why>`(`governance/consumer-governance.md`「Recorded a11y debt」) |
| `audit:a11y` 印 `INSTRUMENT-FAIL DS UI 幾何量具讀不到` | 安裝的 `@qijenchen/design-system` 缺 `tools/ui-geometry/`(版本太舊或安裝不完整)。重跑 `npm run setup:all` |
| `GOV-PRE-PUSH-001`(`governance:check` 的 WARNING,不擋) | 推到 GitHub 以外的遠端的 commit 在這個 clone 沒有 `npm run verify:consumer` 通過紀錄(`git push --no-verify`、別台機器推的,或 pre-push 關卡沒裝)。在那個 commit 上跑一次 `npm run verify:consumer`;關卡沒裝就重跑 `npm run setup:all`([01](01-first-time-setup.md)「Without GitHub」) |
| `GOV-SETUP-001:Playwright 瀏覽器這一步沒過 … Playwright setup failed` | 沒宣告封閉網路,但瀏覽器沒裝成(連不到 Playwright CDN,或 Linux 上裝系統函式庫沒有 root / sudo)。相依套件已裝好、治理檢查已通過,`node_modules` 不還原。網路本來就只開 npm → 在 `governance/npm-registry.json` 寫 `"closedNetwork": true`(README「Company npm registry mirror」)後重跑;否則修好網路 / 權限後重跑 `npm run setup:all` |
| `Playwright setup failed:install-deps(系統函式庫)…`,或 `apt-get update` 印某個來源 `403 Forbidden` | Linux 上 `setup:all` 裝 Chromium 的系統函式庫時,apt 只讀發行版(Ubuntu / Debian)套件庫金鑰簽章的 `.sources` 檔(印「· Chromium 的系統函式庫:apt 只讀…」;不改系統的 apt 設定),執行機內建、用不到的第三方來源(例 `packages.microsoft.com`)回 403 不影響。還是失敗 = 發行版自己的來源連不到,修網路後重跑;印 `ℹ️ … 照 Playwright 原本的 --with-deps 裝` 時(舊式一行 `sources.list`、非 Debian 系,或不是 root 又沒有 sudo)apt 讀全部來源,任一個回錯就會失敗:修好或停用那個來源後重跑 `npm run setup:all` |
| `Playwright setup blocked:Chromium … version readback failed`(訊息帶 `ETIMEDOUT`) | 裝好的瀏覽器跑 `--version` 讀回版本,每支最多等 15 秒,超過就算沒裝成(不讀成「裝好了」)。機器很忙或防毒軟體攔下新的執行檔時會這樣:等機器空下來重跑 `npm run setup:all`;一直如此就照第一列那一行重裝 |

## Render

| 症狀 | 修法 |
|---|---|
| iconOnly Button 卡 / warn | App root 缺 `<TooltipProvider>` |
| Sidebar selection 行為怪 | 用 `<SidebarProvider activeId={...}>` 不要 `isActive` prop |
| Dark mode 不切 | `<html data-theme="dark">`(attribute 不是 class)|
| Dialog content 空 | Dialog 需 `<DialogPrimitive.Trigger>` 或 `open` prop |
| Chart 不 render(width(-1) warning)| Chart container 要 explicit width / height(或 aspect ratio)|

## Governance / provider session

| 症狀 | 修法 |
|---|---|
| 治理狀態不明 / native hook 沒 fire | 先跑 `npm run governance:check -- --hooks-off`。若失敗，依 rule ID 修 lock/BOM/payload；若通過，native hook 只是該 provider 的 trust/discovery 問題，不影響 hard-gate 結果 |
| `GOVERNANCE-DEPS-MISSING` | session 不會自動修；結束或暫停工作，在 repo root 執行 `npm run setup:all`，任一 install/signature/check/provider-toolchain 階段失敗都不可繼續宣稱 compliant |
| Claude 每個 prompt 都顯示 `TRANSCRIPT_SIZE_OR_TYPE_INVALID` | 這是舊 DS-author/plugin adapter 對 provider 逐字稿檔名、檔案型別或**整份檔案大小**的錯誤假設；長期 session 即使只輸入 `Hi` 也可能在 prompt 送出前被擋。新版 runner 不讀取整份逐字稿，只會從穩定 regular file 驗證並複製有上限的 JSONL 尾端，過大單筆、替換或非檔案輸入仍 fail closed。不要改名、截斷或手動操作 Claude session 檔；先記錄錯誤中的實際 hook command。若 command 指向 repo 的 `scripts/run-provider-hook.mjs`，以受審 release 執行 `npm run setup:all`（升級走 `npm run sync-all` reviewed 流程）。若 command 含 `${CLAUDE_PLUGIN_ROOT}`，package sync 不會更新獨立的 Claude plugin cache；請把 marketplace/plugin 更新到修正版，或從 product 移除這個不必要的 optional plugin（managed endpoint 由管理員改 policy）。更新後須**完整退出所有 Claude Code 程序再重開**，不可只開新 tab 或沿用舊的 `--continue` process。Product dispatcher 本身不應包含 `check_propose_without_benchmark.sh`。 |
| Claude/Codex skill 不一致 | 不要手改 generated view；從 canonical release 重跑 exact upgrade。產品自有 skill 必同時提供 `.claude/skills` 與 `.agents/skills` 等價內容 |
| Codex hooks 未執行 | Codex repo hook 需要信任；完成 trust 後重試。CI/hook-off checker 仍為 authority，不可把未 trust 誤報成 compliant |
| Upgrade 報 `GOV-UPGRADE-PATH-*` / managed body missing | 不要手抄 workflow 或腳本(這一版也沒有任何要手動複製的 workflow:接收升級 workflow 還沒出貨,升級在本機跑 `sync-all`,`docs/04-ds-upgrade.md`)。該 exact release 的 corpus／BOM 不完整或 patch 超出封閉 materialization policy；停止合併並回 DS authority 修正、重發更高版本 |
| Upgrade 印 `GOV-UPGRADE-BOOTSTRAP-001/002` | 這兩個 ID 2026-08-12 已退役，現在只印一行 `INFO`：代表 exact release 改到 workflow、可執行腳本、`.npmrc`、`governance/bin` 或 `package.json#scripts`，這些改動以資料進同一個升級 PR、交易期間不執行、合併後才生效，不必改走別的流程(`docs/04-ds-upgrade.md`)；只有仍在 `legacy-bootstrap-v2` 的舊 consumer 才走一次性 bootstrap |
| 上游 template PR 未出現 | 在 design-system release SSOT 檢查 mirror readback；template 本身沒有 release-dispatch/updater workflow，也不需要 Governance App environment。產品 repo 的接收升級 workflow 這一版不出貨，產品升級在本機跑 `sync-all` |
| PR 存在但沒有 `Verify consumer` | 確認 `audit.yml` 存在於 candidate、Actions 可執行，並重新跑唯一 required job；不要以 preview/a11y/visual/canary context 取代它 |
| 已合併的 DS release 有問題 | 不移動 dist-tag、不降版、不只回一包。保留證據並由 DS authority 發布更高的 corrected exact release，再走正常 upgrade PR |

## Netlify deploy

| 症狀 | 修法 |
|---|---|
| Deploy 404 | 第一次 deploy 還沒成功 → 看 Netlify build log debug |
| ERESOLVE during deploy | `.npmrc` legacy-peer-deps=true 已配,確認 file 在 repo root |
| Build 過但 site 純白 | SPA root `<div id="root">` 沒 hydrate,看 console JS error(F12)|
| 協作者的預覽沒出來,Deploys 頁顯示 Pending approval / deploy log 寫 Deploy request is pending review | 私有 repo 裡不是 Netlify 團隊成員的人推的變更要 Team Owner 放行 → `docs/03-co-edit-workflow.md`「多人協作的私有 repo:協作者的預覽建置」 |

## Misc

| 症狀 | 修法 |
|---|---|
| `npm run lint:imports` 報內部路徑 | 改 import 為 top barrel `from '@qijenchen/design-system'` |
| 改 DS 想 fix bug 怎麼辦? | **不改 node_modules**。Open issue / PR to `ajenchen/design-system` repo |
| 找不到某 component | Storybook https://ajenchen-design-system.netlify.app/ 全覽 |

## Get help

- DS Storybook: https://ajenchen-design-system.netlify.app/
- DS repo issues: https://github.com/ajenchen/design-system/issues
- Claude/Codex 的 skill 列表應涵蓋 committed classified skills；最終以 `governance:check` 證據為準
