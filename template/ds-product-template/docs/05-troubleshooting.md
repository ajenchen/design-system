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
| 安裝或升級停在 `npm signature audit failed`,訊息只有 `npm error Failed to download` | 簽章檢查要先向 `tuf-repo-cdn.sigstore.dev` 取 Sigstore 信任根,這台機器連不到。網路本來就只連得到 npm(經公司鏡像或直連官方):照 [04](04-ds-upgrade.md)「Networks that reach only npm」在 `governance/npm-registry.json` 宣告 `"closedNetwork": true`;不是這種網路就放行那個網址。 |
| `GOV-NPM-REGISTRY-NOTICE`(安裝 / 升級照常完成) | 不是錯誤:鏡像是明文 `http://`,或宣告了 `closedNetwork`。區塊逐項列出這次沒保護到 / 沒做的檢查(升級時另列設計系統套件只以 npm 簽章確認、沒讀 GitHub Release 與 Sigstore);要讓它們也擋得住,鏡像改 `https://` 並轉送 `-/npm/v1/keys` 與 `-/npm/v1/security/advisories/bulk`;宣告了 `closedNetwork` 時,來源證明(attestation)另要連得到 `tuf-repo-cdn.sigstore.dev`,鏡像怎麼設都補不了 |
| `GOV-SUPPLY-001 … resolved URL is not the canonical exact npm registry tarball` | 鎖檔記的下載網址不是官方、也不是 `governance/npm-registry.json` 設定的鏡像:用設定的鏡像重跑 `npm install --package-lock-only` |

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
