// scripts/lib/npm-registry-mirror.mjs — 產品 repo 的 npm 下載來源(官方 registry 或產品自己提交的鏡像)唯一解析處
//
// 0.1.0-beta.160(BL-217;user 2026-12-03:「npm package 是否可以支援可設定的 registry mirror，若可以這件事情要優先做」)。
// DS 與範本共用這一份(受管出貨 scripts/lib/npm-registry-mirror.mjs,fork corpus 另帶 consumer/lib/npm-registry-mirror.mjs
// 給 governance-check.mjs);任何寫死 https://registry.npmjs.org/ 的下游路徑一律改呼叫這裡,不另寫第二份判定(M17)。
//
// ── 設定入口:為什麼是 governance/npm-registry.json,不是專案 .npmrc 的 registry= ──
//   npm / pnpm / Artifactory / Nexus 的標準作法都是 `registry=` 寫進 .npmrc:
//     · npm:「registry — The base URL of the npm registry.」預設 https://registry.npmjs.org/
//       (https://docs.npmjs.com/cli/v11/using-npm/config#registry)
//     · JFrog Artifactory:「registry=https://[JFrogPlatformURL]/artifactory/api/npm/<REPO_NAME>/」,另加
//       「//[JFrogPlatformURL]/artifactory/api/npm/<REPO_NAME>/:_authToken=<TOKEN>」(https://docs.jfrog.com/artifactory/docs/npm-repositories)
//     · Sonatype Nexus:「registry = http://localhost:8081/repository/npm-all/」(https://help.sonatype.com/en/configuring-npm.html)
//     · pnpm:同一個 .npmrc 格式,但專案 .npmrc 的 `registry` / `@scope:registry` 不展開環境變數(https://pnpm.io/npmrc)
//     · Yarn Berry 另起一個鍵 npmRegistryServer,而且「The url must use HTTPS by default」(https://yarnpkg.com/configuration/yarnrc#npmRegistryServer)
//   本 repo 的專案 .npmrc 是受管檔:BOM 綁位元組、assertClosedProjectNpmConfig 要求逐行等於 canonical 兩行
//  (governance-dependency-bootstrap.mjs;test-setup-governance.mjs 明定 `registry=` 混進去必紅)。在那裡開一行例外
//   會讓受管檔變成半受管,所以設定放產品自有的固定住處 governance/npm-registry.json(與 content-debt-baseline.json /
//   a11y-debt-baseline.json 同類:managed-repos.json consumer-owned、sync-all 不覆寫),經 PR 審查才生效。
//   沒有這個檔 = 官方 registry,行為逐位元不變。
//
// ── 不從環境變數讀來源 ──
//   鎖定安裝鏈把 NPM_CONFIG_* / npm_config_* 整族剝除(governance-dependency-bootstrap.mjs HOSTILE_NAME),防的就是
//   「環境改寫下載來源」。鏡像網址只認 repo 裡提交的那一份;環境變數只能提供**憑證**,而且變數名要寫在設定檔裡(見 auth)。
//
// ── 完整性邊界不變 ──
//   換下載來源不換完整性:每個 tarball 照舊比 lock 的 SHA-512(npm ci / pacote),DS 自家套件在升級時另比 release BOM
//  (verify-upgrade-provenance.mjs,從 GitHub Release 讀);
//   鏡像回竄改過的 tarball 一律 EINTEGRITY。網址判定只決定「是不是 registry 形狀的精確 tarball」,不新增信任。
//   npm 讀到 lock 裡官方網址時,預設把主機換成設定的 registry 再下載(replace-registry-host 預設 npmjs:
//  「The default behavior is to replace package dist URLs from the default registry」,
//   https://docs.npmjs.com/cli/v11/using-npm/config#replace-registry-host;實作 npm 11.19.0 內建
//   @npmcli/arborist lib/arborist/reify.js #registryResolved 與 pacote lib/remote.js),所以 lock 可以維持官方網址;
//   在鏡像後面新產生的 lock 則記鏡像回給 npm 的 dist.tarball(arborist shrinkwrap.js 照 manifest 寫 resolved,沒有改回官方)。
//   兩種形狀都接受,見 registryTarballCandidates。
//
// ── 明文 http 的鏡像:照收,安裝時印提醒(BL-511,0.1.0-beta.163 hotfix)──
//   已有消費者的公司 registry 在封閉網路裡、只提供 http。user 2026-12-14:「但http那個消費者就是在封閉的網路環境啊，如果不會傷害到我們
//   也不會造成法律問題就不要擋」。兩個條件都成立:本 repo 沒有 governance/npm-registry.json,DS 自己的 CI 與發版只走官方 https;授權 MIT
//  (LICENSE「AS IS」不負責條款)。所以 `registry` 寫 http:// 照收,不另設放行名單、不要求確認;每次安裝印一段提醒(npmRegistryInstallNotices)。
//   照舊不放寬:網址帶帳密 / query / fragment / 非 http(s) 的 scheme 一律 GOV-NPM-REGISTRY-001;https 的 TLS 驗證方式不變;lock 的 SHA-512 照比。
//   http 只用在這個鏡像:官方 registry、Sigstore、GitHub 的讀取照舊只走 https(verified-exact-npm-runtime.mjs verifiedRegistryRequest)。
//   各家作法(本檔採 npm / pnpm 的「放行」,加 Yarn 沒有的「每次安裝提醒」):
//     · npm:不分 http / https,沒有放行名單也不提醒 ——`registry`「The base URL of the npm registry.」;strict-ssl 只管
//      「when making requests to the registry via https」(https://docs.npmjs.com/cli/v11/using-npm/config#registry、#strict-ssl)。
//     · pnpm:同 npm,兩種都收 ——「Each top-level key is an `http` or `https` registry URL, with no credentials, query string, or fragment.」
//      (https://pnpm.io/npmrc);strictSsl 只管「making requests to the registry via HTTPS」(https://pnpm.io/settings/network#strictssl)。
//     · Yarn Berry:預設擋、逐主機放行 ——「unsafeHttpWhitelist — Array of hostname glob patterns for which using the HTTP protocol is allowed.」;
//       npmRegistryServer「The url must use HTTPS by default, but this can be changed by adding it to the `unsafeHttpWhitelist`.」
//      (https://yarnpkg.com/configuration/yarnrc#unsafeHttpWhitelist)。
//     · Sonatype Nexus:官方設定範例本身就是 http ——「npm config set registry http://localhost:8081/repository/npm-all/」
//      (https://help.sonatype.com/en/configuring-npm.html)。
//     · JFrog Artifactory:範例用 https;給 Yarn Berry 的步驟另寫「Optionally, enable non-secure HTTP interaction by running this command:」
//       `yarn config set unsafeHttpWhitelist --home --json '["<HOSTNAME>"]'`(https://docs.jfrog.com/artifactory/docs/npm-repositories)。
//   限制(每一點在 http 上怎麼處理;setup 每次把適用的幾點印進同一個提醒區塊(npmRegistryInstallNotices),
//   給使用者看的同一段在範本 README「Company npm registry mirror」):
//     (1) 已鎖在 package-lock.json 的套件:每個 tarball 照比 lock 的 SHA-512(npm ci / pacote EINTEGRITY;npm 執行檔本身由
//         verified-exact-npm-runtime.mjs 比);設計系統三個套件在升級時另比 release BOM(從 GitHub 經 https 讀)。鏡像或路上改了位元組 → 安裝失敗,
//         與 https 相同。兩面:CI 全新消費端 http 與封閉網路兩輪(scripts/lib/registry-install-runner.mjs
//         對照組 d)同網址改送竄改過的 npm tarball → 必紅指名 SHA-512。
//     (2) 新增 / 升級套件時寫進 lock 的雜湊:由 `npm install` 當下從 registry 拿到的 packument 而來 —— 走 http 時,這個雜湊本身就是
//         明文傳來的,路上可以換成別的套件與它的雜湊,之後 (1) 只會忠實地比對這個被換過的值。不靠本檔解決;作法:在連得到
//         https://registry.npmjs.org/ 的機器建 / 更新鎖檔(鎖檔記官方網址;npm 的 replace-registry-host 預設把下載轉到設定的鏡像,
//         registryTarballCandidates 兩種都收),http 鏡像之後就只能造成 (1) 的失敗、換不了內容。
//     (3) `npm audit signatures` 的公鑰(`-/npm/v1/keys`)與簽章、`npm audit` 的弱點通報(`-/npm/v1/security/advisories/bulk`)、
//         attestation 清單:都經同一條明文連線,路上可以把公鑰與簽章一起換掉(簽章檢查照樣綠)、把通報藏起來(弱點檢查照樣綠)、
//         把 attestation 拿掉(少驗,不會驗錯 —— 拿到的 bundle 仍由 Sigstore 以 https 取得的信任根驗)。沒宣告封閉網路時這幾項照跑
//        (連得到官方與 Sigstore 的環境),但信任來源只到「這條網路路徑」為止;要它真的擋住中間人,鏡像改 https。
//         宣告了封閉網路時哪幾項不做,見下一段。
//     (4) registry 要登入時:token 照 npm 的 nerf-dart 那一行送出(使用者 npmrc 與本檔的 Authorization 標頭),走 http 就是明文,
//         路上看得到。照 user 2026-12-14 的裁示不擋,setup 印出這一點;要登入的鏡像請用 https。
//   代理照舊只轉送 HTTPS_PROXY:http 的鏡像一律直連(與鎖定 npm 子行程一致 —— 它拿不到 http_proxy;
//   verified-exact-npm-runtime.mjs resolveGovernanceProxyRoute)。
//
// ── 封閉網路宣告 closedNetwork(BL-511,0.1.0-beta.163 hotfix)──
//   實測(BL-511 交接):完全封閉的網路裡,鏡像有轉送公鑰時 `npm audit signatures` 仍失敗 —— npm 一律先向 Sigstore TUF CDN 取信任根
//  (npm 11.19.0 lib/utils/verify-signatures.js:37-41 initTUF;@sigstore/tuf dist/index.js:51 forceCache 預設 false);鏡像沒轉送公鑰 /
//   弱點端點時,退回官方也連不到 → GOV-NPM-REGISTRY-002。兩者都與 http 無關,https 鏡像在同一個網路一樣撞上。
//   user 的目標是讓封閉網路的消費者裝得起來、建得出等價環境,所以:`"closedNetwork": true`(只收 true;沒寫 = 上面的行為,一律不變)。
//   不做「連不到就自動降級」—— 那樣有人只要擋掉端點,就能讓所有人的檢查默默失效;只有消費者在本檔明寫才生效。宣告之後(setup 兩段:
//   governance-dependency-bootstrap.mjs 鎖定安裝、setup-provider-cli-toolchain.mjs;0.1.0-beta.164 起升級重建也算,見下一段):
//     · 不連 Sigstore;經鏡像時也不連官方(registry 寫官方網址的「直連官方」宣告,下一段)。
//     · registry 簽章:registry 有 -/npm/v1/keys → 用它自己的公鑰在本行程驗(verifyLockRegistrySignatures;鏡像 keySource=mirror、直連官方
//       keySource=official;npm 對非官方 registry 本來就用 registry 自己的公鑰 —— 同檔 setKeys 在 TUF 找不到時退回 -/npm/v1/keys),
//       簽章被改照樣紅;沒有 → 不擋,提醒「這次沒有驗簽章」。
//     · 來源證明(attestation):要 Sigstore 信任根,封閉網路取不到 → 不擋,提醒幾個套件沒驗。
//     · 弱點通報:先問 registry 的 -/npm/v1/security/advisories/bulk(probeMirrorAdvisoryEndpoint)。在 → 照跑、真弱點照擋;不在 → 不擋,提醒「這次沒有查弱點通報」。
//     · 鎖檔 SHA-512:照比,不放寬。
//     · Playwright 瀏覽器(setup:all 最後一步,0.1.0-beta.164 起,BL-021):從 Playwright CDN 下載、不經鏡像;下載不到不讓 setup 失敗,
//       改印一行 GOV-PLAYWRIGHT-NOTICE(沒量到:這台機器上 audit:a11y 的瀏覽器量測、補裝指令)。取捨唯一住處:scripts/lib/playwright-runtime.mjs 檔頭。
//   這次沒做的檢查逐項列進安裝提醒,與明文 http 那幾點同一個區塊(npmRegistryInstallNotices)。
//
// ── 只連得到 npm 的環境也能升級(BL-516,0.1.0-beta.164 hotfix)──
//   user 2026-12-14:「有一個真實環境是只能安裝外部的 npm package,其他外網都是無法存取的」。163 的宣告只管安裝,升級(sync-all)
//   仍要 GitHub 與 Sigstore。164 起同一個 `closedNetwork: true` 也管升級,兩種環境都能宣告:
//     · 經內部鏡像:registry = 鏡像網址(上一段)。
//     · 直連官方:registry = https://registry.npmjs.org/ 且 closedNetwork: true(只有這個組合收官方網址;官方不收 auth、不收 http)。
//       政策 = mirror:false + closedNetwork:true —— 下載、鎖檔網址與沒宣告時相同,只差「不連 Sigstore / GitHub」。
//   升級時每一個外連各自保證什麼、宣告封閉網路後由什麼補上(升級交易 verify-upgrade-evidence.mjs reconstructExpectedUpgrade;
//   升級與 CI 的升級證據驗證走同一支,所以兩邊同一條規則):
//     (1) api.github.com / github.com(不可變 GitHub Release 的 release BOM、tag → commit → tree):保證 DS 發版流程把這兩個套件的
//         SHA-512 記在綁定該 commit 的不可變 release 裡 —— 也就是「npm 之外的第二個系統也同意這是正式發布的位元組」。
//         宣告後改由:兩個升級套件(design-system / storybook-config)的 npm registry 簽章(`<name>@<version>:<integrity>`),
//         以 **DS 程式內附的 npm 官方公鑰**驗(verify-upgrade-provenance.mjs PINNED_NPM_REGISTRY_KEYS;不取鏡像回的公鑰 ——
//         鏡像或路上的人造不出 npm 的簽章,所以換不掉 DS 的套件;npm 的版號發布後不可覆寫,DS 只經 npm Trusted Publishing 由
//         release.yml 發布)。補不上的:第二個系統的獨立確認與 commit / tree 綁定;收據的出處改記 lane `npm-registry-signature`
//         (不帶 commit / tree / BOM),誰都看得出這次升級是哪一種驗法。npm 換簽章金鑰時(上一次 2025-01-29),內附清單沒有新 keyid
//         → 升級紅、指名 keyid,那一次升級要在連得到 GitHub / Sigstore 的機器做;DS CI 對 registry.npmjs.org/-/npm/v1/keys 比內附清單,
//         npm 一加新金鑰就紅(scripts/lib/registry-install-runner.mjs 對照組 j 那一段)。
//     (2) tuf-repo-cdn.sigstore.dev(Sigstore 信任根):保證 npm 套件的 SLSA 來源證明真的由 ajenchen/design-system 的 release.yml
//         在該 tag 建出(簽章、憑證鏈、透明紀錄)。宣告後:不驗,照安裝的規則列進提醒(升級的 GOV-NPM-REGISTRY-NOTICE 區塊)。
//         沒有替代:registry 套件資料裡的 dist.attestations 只是沒簽的標記,鏡像可以照抄也可以拿掉,不拿來當證據。
//     (3) registry.npmjs.org(鏡像沒轉送 -/npm/v1/keys / attestation / 弱點端點時的退路):宣告後不退回官方;整棵樹的簽章與弱點照上一段
//         安裝的規則(registry 自己的公鑰 / 弱點端點,沒有就提醒);DS 兩個套件不靠鏡像的公鑰,見 (1)。
//     (4) GitHub releases 清單(只在跳版失敗時用來指名下一版,sync-all.mjs listPublishedDesignSystemVersions):宣告後改讀 registry 的
//         套件資料(versions)。
//   不變:鎖檔 SHA-512、DS 兩個套件的 integrity 等於 registry 簽過的值、升級只執行 protected main 上既有的程式(所以 0.1.0-beta.163
//   以前建的 repo,第一次升到 164 仍要在連得到外網的機器上做 —— 範本 README.md「Company npm registry mirror」、docs/04-ds-upgrade.md)。
//   沒宣告照舊:GitHub、Sigstore 任一連不到就 fail closed,不自動降級。

import { lstatSync, readFileSync, realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

export const CANONICAL_NPM_REGISTRY = 'https://registry.npmjs.org/'
export const NPM_REGISTRY_CONFIG_PATH = 'governance/npm-registry.json'
export const NPM_REGISTRY_CONFIG_SCHEMA_VERSION = 1
// 讀取上限:設定檔只有幾行;使用者 npmrc 只為了取一行憑證。
const MAX_CONFIG_BYTES = 16 * 1024
const MAX_USER_NPMRC_BYTES = 256 * 1024
const MAX_URL_LENGTH = 2048
// 只收大寫的一般環境變數名;npm 自己會讀的 NPM_CONFIG_* / npm_config_* 不可拿來當憑證參照(那一族在子行程一律剝除,
// 允許它就等於讓 npm 設定經環境進來)。
const CREDENTIAL_VARIABLE_NAME = /^[A-Z][A-Z0-9_]{0,63}$/
const FORBIDDEN_CREDENTIAL_VARIABLE = /^NPM_CONFIG_/
const AUTH_KINDS = Object.freeze(['environment-variable', 'user-npmrc'])

function fail(message) {
  throw new Error(`GOV-NPM-REGISTRY-001:${message}`)
}

function exactKeys(value, required, optional, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(`${label} must be a JSON object`)
  const allowed = new Set([...required, ...optional])
  for (const key of Object.keys(value)) if (!allowed.has(key)) fail(`${label} has an unknown key:${key}`)
  for (const key of required) if (!(key in value)) fail(`${label} is missing ${key}`)
}

/**
 * 鏡像網址正規化:只收 https 與 http(http 照收,安裝時印提醒,見檔頭)、不帶帳密、不帶 query / fragment、路徑不含 . / .. / 空段;結尾補斜線。
 * 回傳 `${origin}${pathname}`(主機小寫、預設埠省略)。任何一項不合 → 丟錯,訊息只指名哪一條,不回顯整串網址以外的東西。
 */
export function normalizeNpmRegistryUrl(value, label = 'npm registry') {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_URL_LENGTH) fail(`${label} must be a non-empty URL string`)
  // 空白與控制字元(U+0000–U+001F、U+007F)逐字元判,不用含控制字元範圍的 regex(免 eslint no-control-regex 豁免)
  if ([...value].some((ch) => /\s/.test(ch) || ch.codePointAt(0) <= 0x1f || ch.codePointAt(0) === 0x7f)) {
    fail(`${label} must not contain whitespace or control characters`)
  }
  if (value.includes('?') || value.includes('#')) fail(`${label} must not carry a query or fragment`)
  let url
  try { url = new URL(value) } catch { fail(`${label} is not a valid absolute URL`) }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') fail(`${label} must use https:// or http:// (TLS for https is verified against the bundled and host system trust store)`)
  if (url.username || url.password || /^https?:\/\/[^/]*@/i.test(value)) fail(`${label} must not embed credentials; use the auth reference in ${NPM_REGISTRY_CONFIG_PATH} instead`)
  if (!url.hostname) fail(`${label} has no host`)
  const rawPath = value.replace(/^https?:\/\/[^/]*/i, '') || '/'
  const segments = rawPath.split('/').slice(1)
  if (segments.slice(0, -1).some((segment) => segment === '' || segment === '.' || segment === '..')) {
    fail(`${label} path must not contain empty, "." or ".." segments`)
  }
  if (segments.at(-1) === '.' || segments.at(-1) === '..') fail(`${label} path must not end in "." or ".."`)
  const pathname = url.pathname.endsWith('/') ? url.pathname : `${url.pathname}/`
  return `${url.origin}${pathname}`
}

/**
 * 純函式:設定檔內容 → 凍結的設定。閉合 schema;官方網址本身不算鏡像(要官方就刪掉這個檔)——
 * 唯一的例外是「直連官方、宣告封閉網路」(BL-516):registry 寫 https://registry.npmjs.org/ 且 closedNetwork: true,不帶 auth。
 */
export function parseNpmRegistryConfig(value) {
  exactKeys(value, ['schemaVersion', 'registry'], ['$schema', 'auth', 'closedNetwork', 'playwrightBrowserMirror'], NPM_REGISTRY_CONFIG_PATH)
  // 封閉網路宣告(BL-511):只收 true;沒寫 = 現行行為。寫 false 也擋 —— 一個看起來「關掉」卻其實什麼都沒做的鍵只會讓人誤讀。
  if (value.closedNetwork !== undefined && value.closedNetwork !== true) fail(`${NPM_REGISTRY_CONFIG_PATH} closedNetwork must be true (delete the key for the default)`)
  if (value.schemaVersion !== NPM_REGISTRY_CONFIG_SCHEMA_VERSION) fail(`${NPM_REGISTRY_CONFIG_PATH} schemaVersion must be ${NPM_REGISTRY_CONFIG_SCHEMA_VERSION}`)
  if (value.$schema !== undefined && typeof value.$schema !== 'string') fail(`${NPM_REGISTRY_CONFIG_PATH} $schema must be a string`)
  const registry = normalizeNpmRegistryUrl(value.registry, `${NPM_REGISTRY_CONFIG_PATH} registry`)
  // 官方 registry 寫成 http:// 一律擋:官方只走 https。寫官方網址只在宣告封閉網路時收(BL-516 直連官方),其餘要官方就刪掉設定檔
  if (registry.replace(/^http:/, 'https:') === CANONICAL_NPM_REGISTRY) {
    if (registry !== CANONICAL_NPM_REGISTRY || value.closedNetwork !== true) {
      fail(`${NPM_REGISTRY_CONFIG_PATH} names the official registry; delete the file to use the official registry, or keep it at ${CANONICAL_NPM_REGISTRY} with "closedNetwork": true when only npm is reachable`)
    }
    if (value.auth !== undefined) fail(`${NPM_REGISTRY_CONFIG_PATH} names the official registry, which takes no auth`)
  }
  let auth = null
  if (value.auth !== undefined) {
    exactKeys(value.auth, ['kind'], ['name'], `${NPM_REGISTRY_CONFIG_PATH} auth`)
    if (!AUTH_KINDS.includes(value.auth.kind)) fail(`${NPM_REGISTRY_CONFIG_PATH} auth.kind must be one of ${AUTH_KINDS.join(' / ')}`)
    if (value.auth.kind === 'environment-variable') {
      if (typeof value.auth.name !== 'string' || !CREDENTIAL_VARIABLE_NAME.test(value.auth.name) || FORBIDDEN_CREDENTIAL_VARIABLE.test(value.auth.name)) {
        fail(`${NPM_REGISTRY_CONFIG_PATH} auth.name must be an upper-case environment variable name outside NPM_CONFIG_*`)
      }
      auth = Object.freeze({ kind: 'environment-variable', name: value.auth.name })
    } else {
      if (value.auth.name !== undefined) fail(`${NPM_REGISTRY_CONFIG_PATH} auth.kind user-npmrc takes no name`)
      auth = Object.freeze({ kind: 'user-npmrc' })
    }
  }
  // 公司內部的 Playwright 瀏覽器鏡像(BL-576 第 6 點):照 Playwright CDN 的路徑排(<網址>/builds/chromium/<revision>/…);
  // setup 以 PLAYWRIGHT_DOWNLOAD_HOST 交給 Playwright 安裝程式(playwright-core registry _downloadURLs:「${mirror}/${downloadPath}」),
  // 裝完照舊讀回確切版本(playwright-runtime.mjs verifyPlaywrightBrowserReadback)。網址規則與 registry 相同(不帶帳密 / query / fragment)。
  const playwrightBrowserMirror = value.playwrightBrowserMirror === undefined
    ? null
    : normalizeNpmRegistryUrl(value.playwrightBrowserMirror, `${NPM_REGISTRY_CONFIG_PATH} playwrightBrowserMirror`).replace(/\/$/, '')
  return Object.freeze({ schemaVersion: NPM_REGISTRY_CONFIG_SCHEMA_VERSION, registry, auth, closedNetwork: value.closedNetwork === true, playwrightBrowserMirror })
}

function policyFrom(registry, { mirror, configPath = null, auth = null, closedNetwork = false, playwrightBrowserMirror = null }) {
  const url = new URL(registry)
  return Object.freeze({
    mirror,
    registry,
    origin: url.origin,
    host: url.host,
    pathname: url.pathname,
    // 明文 http 的鏡像(BL-511):照收,安裝時印 npmRegistryInstallNotices;本行程只對這個鏡像底下的網址用 http
    plainHttp: url.protocol === 'http:',
    // 消費者宣告「封閉網路」(BL-511;BL-516 起也可直連官方、也管升級):鏈內不連 Sigstore / GitHub(經鏡像時也不連官方);
    // registry 沒提供的簽章、弱點檢查不擋、逐項列進提醒。不看 mirror —— 直連官方的宣告 = mirror:false + closedNetwork:true
    closedNetwork: Boolean(closedNetwork),
    configPath,
    auth,
    // 公司內部的 Playwright 瀏覽器鏡像(BL-576;沒宣告 = null,瀏覽器照舊從 Playwright CDN 下載)
    playwrightBrowserMirror,
  })
}

/** 沒有設定時的來源:官方 registry。 */
export const CANONICAL_NPM_REGISTRY_POLICY = policyFrom(CANONICAL_NPM_REGISTRY, { mirror: false })

/**
 * 讀產品 repo 提交的設定(只讀 `<root>/governance/npm-registry.json`,不讀任何環境變數)。
 * 檔案不存在 → 官方;存在就必須是單一連結的一般檔、閉合 schema,任何不合一律 fail closed。
 */
export function readNpmRegistryPolicy(repositoryRoot) {
  const root = realpathSync(resolve(repositoryRoot))
  const path = join(root, NPM_REGISTRY_CONFIG_PATH)
  let info
  try {
    info = lstatSync(path)
  } catch (error) {
    if (error?.code === 'ENOENT') return CANONICAL_NPM_REGISTRY_POLICY
    throw error
  }
  if (!info.isFile() || info.isSymbolicLink() || info.nlink !== 1 || info.size > MAX_CONFIG_BYTES) {
    fail(`${NPM_REGISTRY_CONFIG_PATH} must be one bounded single-link regular file`)
  }
  let parsed
  try {
    parsed = JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    fail(`${NPM_REGISTRY_CONFIG_PATH} is not valid JSON:${error.message}`)
  }
  const config = parseNpmRegistryConfig(parsed)
  // 直連官方、宣告封閉網路(BL-516):不是鏡像(下載、鎖檔網址、憑證與沒有設定檔時相同),只多 closedNetwork
  if (config.registry === CANONICAL_NPM_REGISTRY) {
    return policyFrom(CANONICAL_NPM_REGISTRY, { mirror: false, configPath: NPM_REGISTRY_CONFIG_PATH, closedNetwork: true, playwrightBrowserMirror: config.playwrightBrowserMirror })
  }
  return policyFrom(config.registry, { mirror: true, configPath: NPM_REGISTRY_CONFIG_PATH, auth: config.auth, closedNetwork: config.closedNetwork, playwrightBrowserMirror: config.playwrightBrowserMirror })
}

/** a11y 的瀏覽器量測只剩各台機器自己的 Chrome / Edge 時 governance:check 列的那一句的代號(BL-576 第 6、9(d) 點)。 */
export const A11Y_NOT_MEASURED_RULE = 'GOV-A11Y-COVERAGE-001'
/**
 * 宣告受限、瀏覽器量測沒跑時 audit:a11y 印的那一行的開頭(scripts/audit-consumer-a11y.mjs 印、共用安裝驗證比對)。
 * 住在這支不依賴任何套件的檔:共用安裝驗證(registry-install-runner.mjs)的隔離自檢排在裝依賴之前,
 * 從 audit-consumer-a11y.mjs 取會連帶載入 playwright → ERR_MODULE_NOT_FOUND(0.1.0-beta.168 整合分支 d9a553ead 的 Verify fresh consumer 四格)。
 */
export const DECLARED_UNMEASURED_MARKER = '沒量到:'

/**
 * a11y 的瀏覽器量測只剩各台機器自己的 Chrome / Edge 嗎(BL-576 第 6 點;governance:check 以 WARNING 列出,不靜默):宣告了封閉網路(連不到 Playwright CDN,
 * 也連不到 GitHub —— 沒有 GitHub 的 Verify consumer 替它量)、又沒宣告公司內部的瀏覽器鏡像 → 每一台機器的 setup 都裝不到瀏覽器,
 * npm run audit:a11y(也就是 npm run verify:consumer 的最後一項)只剩那台機器自己裝的 Chrome / Edge 可用(0.1.0-beta.168 系統瀏覽器;都沒有就「沒量到」)。回那一句;量得到回 null。
 * 一般網路(沒宣告 closedNetwork)不列:任何 CI 或本機都下載得到瀏覽器。
 */
export function a11yNotMeasuredNotice(policy) {
  if (!policy?.closedNetwork || policy.playwrightBrowserMirror) return null
  return `a11y 的瀏覽器量測只能靠每台機器自己裝好的 Chrome / Edge:${policy.configPath ?? NPM_REGISTRY_CONFIG_PATH} 宣告了 closedNetwork(連不到 Playwright CDN,也沒有 GitHub 的 Verify consumer),`
    + '又沒有宣告 playwrightBrowserMirror(公司內部的 Playwright 瀏覽器鏡像)—— setup 裝不到瀏覽器;npm run verify:consumer 的 audit:a11y 只能靠那台機器自己裝好的 '
    + 'Google Chrome / Microsoft Edge(有就用它量 axe 與 DS UI 幾何),都沒有就列一行「沒量到」、'
    + '只量四條不需瀏覽器的靜態規則(lang / title / viewport),不讓整串紅(其他檢查照擋)。'
    + '要量:在這個檔加 "playwrightBrowserMirror": "<照 Playwright CDN 路徑排的內部網址>" 後重跑 npm run setup:all(README「Company npm registry mirror」)'
}

/** 給日誌看的一行(不含任何憑證)。 */
export function describeNpmRegistryPolicy(policy) {
  return policy?.mirror
    ? `鏡像 ${policy.registry}(${policy.configPath}${policy.plainHttp ? ',明文 http' : ''}${policy.closedNetwork ? ',封閉網路' : ''}${policy.auth ? `,憑證來自 ${policy.auth.kind === 'environment-variable' ? `環境變數 ${policy.auth.name}` : '使用者 ~/.npmrc 該主機那一行'}` : ''})`
    : `官方 registry ${CANONICAL_NPM_REGISTRY}${policy?.closedNetwork ? `(${policy.configPath},封閉網路:不連 Sigstore / GitHub)` : ''}`
}

/**
 * 安裝提醒(BL-511;不擋、不要求確認):明文 http 的限制,與封閉網路宣告下「這次沒做的檢查」合在同一個區塊。
 * skipped = 這次沒做的檢查(每項一句,由 runPolicyRegistrySignatureAudit / runPolicyVulnerabilityAudit 回報)。
 * 都沒有 → 空陣列。每行不含憑證。內容與檔頭「限制」、範本 README「Company npm registry mirror」同一段;改一處三處一起改。
 */
export function npmRegistryInstallNotices(policy, { skipped = [] } = {}) {
  if (!policy?.mirror && !policy?.closedNetwork) return []
  const http = policy.plainHttp
    ? [
        `   明文 http:鏡像 ${policy.registry} 沒有 TLS,路上的人看得到也改得了傳輸內容。`,
        '   · 已記在 package-lock.json 的套件:下載回來照比鎖檔的 SHA-512;鏡像或路上改了內容 → 安裝失敗。',
        '   · 新增或升級套件時寫進鎖檔的雜湊,本身就是經 http 傳來的;路上換掉的話,之後只會照這個被換過的值比對。'
          + `要避免:在連得到 ${CANONICAL_NPM_REGISTRY} 的機器建 / 更新鎖檔。`,
        '   · 簽章檢查用的公鑰與簽章、弱點檢查的通報與來源證明(attestation)清單,也經這條 http 來:路上可以一起換掉或藏起來,檢查照樣通過。',
        ...(policy.auth ? ['   · 這個鏡像要登入:token 以明文送出,路上看得到。'] : []),
      ]
    : []
  const closed = skipped.length
    ? [`   封閉網路(${policy.configPath} closedNetwork):這次沒做的檢查 ——`, ...skipped.map((line) => `   · ${line}`)]
    : []
  if (!http.length && !closed.length) return []
  return [
    `⚠️  GOV-NPM-REGISTRY-NOTICE:${policy.mirror ? 'npm 鏡像' : '官方 registry'} ${policy.registry}(${policy.configPath})。照常進行,但請知道這幾點:`,
    ...http,
    ...closed,
    (policy.mirror
      ? '   鎖檔 SHA-512 照比、沒有放寬;要讓上面這些也擋得住,鏡像改用 https 並轉送 -/npm/v1/keys 與 -/npm/v1/security/advisories/bulk'
        // 宣告封閉網路時 setup 一律不驗來源證明(governance-dependency-bootstrap.mjs runPolicyRegistrySignatureAudit 封閉網路分支):
        // 它要的 Sigstore 信任根不在鏡像上,鏡像怎麼改都補不了 —— 只在這時多說這一句,沒宣告時 attestation 照常驗、不提。
        + (policy.closedNetwork ? ';來源證明(attestation)另要連得到 Sigstore 信任根 tuf-repo-cdn.sigstore.dev,鏡像怎麼設都補不了' : '')
      // 直連官方的封閉網路宣告(BL-516):沒有鏡像可改,只剩 Sigstore 那一句
      : '   鎖檔 SHA-512 照比、沒有放寬;來源證明(attestation)要連得到 Sigstore 信任根 tuf-repo-cdn.sigstore.dev 才驗得到')
      + '(README「Company npm registry mirror」)。',
  ]
}

/** 這個網址是不是落在設定的明文 http 鏡像底下(本行程只對這種網址用 http;官方 / Sigstore / GitHub 一律 https)。 */
export function isPlainHttpMirrorUrl(policy, url) {
  return Boolean(policy?.mirror && policy.plainHttp && typeof url === 'string' && url.startsWith(policy.registry))
}

/** registry 底下的相對路徑(不含開頭斜線)→ 絕對網址。 */
export function npmRegistryUrl(policy, relativePath) {
  if (typeof relativePath !== 'string' || relativePath.startsWith('/') || relativePath.includes('://')) fail('registry-relative path is invalid')
  return `${policy.registry}${relativePath}`
}

/**
 * 某個套件某個版本可接受的 lock `resolved`:官方精確 tarball,加上設定鏡像底下同名同版的 tarball。
 * 鏡像形狀接受兩種檔名(同一個 name@version):
 *   `<registry><name>/-/<unscoped>-<version>.tgz`(npm 官方形狀,鏡像只換 origin 與路徑前綴)
 *   `<registry><name>/-/<name>-<version>.tgz`(scoped 套件把整個名字放進檔名的形狀)
 * 套件身分由 lock 的 SHA-512(DS 套件另有 release BOM)綁定,網址只用來確認「這是 registry 的精確 tarball」。
 */
export function registryTarballCandidates(policy, name, version) {
  if (typeof name !== 'string' || !name || typeof version !== 'string' || !version) return []
  const unscoped = name.split('/').at(-1)
  const official = `${CANONICAL_NPM_REGISTRY}${name}/-/${unscoped}-${version}.tgz`
  if (!policy?.mirror) return [official]
  const mirror = [`${policy.registry}${name}/-/${unscoped}-${version}.tgz`]
  if (name.startsWith('@')) mirror.push(`${policy.registry}${name}/-/${name}-${version}.tgz`)
  return [official, ...mirror]
}

export function isRegistryTarballForPolicy(policy, resolved, name, version) {
  return typeof resolved === 'string' && registryTarballCandidates(policy, name, version).includes(resolved)
}

/**
 * 官方網址 → 實際下載網址:與 npm replace-registry-host 預設(npmjs)同一個語意 —— 官方 registry 底下的路徑原樣接到設定的
 * registry 底下(實測 npm 11.19.0:lock 記官方網址、`--registry=<鏡像>/artifactory/api/npm/npm-remote/` 時,npm ci 向
 * `<鏡像>/artifactory/api/npm/npm-remote/<name>/-/<file>.tgz` 取檔,lock 不改寫)。不是官方網址的原樣回傳。
 */
export function replaceRegistryHost(policy, url) {
  const value = String(url)
  if (!policy?.mirror || !value.startsWith(CANONICAL_NPM_REGISTRY)) return value
  return `${policy.registry}${value.slice(CANONICAL_NPM_REGISTRY.length)}`
}

/** 一個網址是不是落在官方或設定鏡像的 registry 底下(給下載前的白名單用)。 */
export function isUnderPolicyRegistry(policy, url) {
  const value = String(url)
  return value.startsWith(CANONICAL_NPM_REGISTRY) || Boolean(policy?.mirror && value.startsWith(policy.registry))
}

/** npm 的 nerf-dart(`//host[:port]/path/`):npmrc 憑證行的鍵。 */
export function npmRegistryNerfDart(policy) {
  return `//${policy.host}${policy.pathname}`
}

function readUserNpmrc({ home = homedir(), readFile = readFileSync, lstat = lstatSync } = {}) {
  const path = join(home, '.npmrc')
  let info
  try { info = lstat(path) } catch (error) {
    if (error?.code === 'ENOENT') return null
    throw error
  }
  if (!info.isFile() || info.size > MAX_USER_NPMRC_BYTES) fail('~/.npmrc must be one bounded regular file')
  return String(readFile(path, 'utf8'))
}

/**
 * 鏡像要認證時,取出**一行** npmrc 憑證(`//host/path/:_authToken=…` 或 `…:_auth=…`),只寫進隔離的使用者 npmrc。
 *   auth.kind = environment-variable:值來自設定檔指名的那一個環境變數(變數名進 repo,值不進);
 *   auth.kind = user-npmrc:從使用者 ~/.npmrc(固定 os.homedir(),不讀 NPM_CONFIG_USERCONFIG)取 nerf-dart 完全相同的那一行。
 * 回傳 { line, secret } 或 null(沒設定 auth);secret 只給呼叫端遮罩日誌用,任何錯誤訊息都只指名來源,不帶值。
 */
export function resolveNpmRegistryCredential(policy, {
  environment = process.env,
  home = homedir(),
  readFile = readFileSync,
  lstat = lstatSync,
} = {}) {
  if (!policy?.mirror || !policy.auth) return null
  const nerf = npmRegistryNerfDart(policy)
  if (policy.auth.kind === 'environment-variable') {
    const value = environment?.[policy.auth.name]
    if (typeof value !== 'string' || value.length === 0) {
      fail(`${policy.configPath} auth names environment variable ${policy.auth.name}, but it is not set in this shell`)
    }
    if (/[\s\u0000-\u001f\u007f]/.test(value)) fail(`environment variable ${policy.auth.name} must hold one token without whitespace`)
    return Object.freeze({ line: `${nerf}:_authToken=${value}`, header: `Bearer ${value}`, secret: value, source: `environment variable ${policy.auth.name}` })
  }
  const text = readUserNpmrc({ home, readFile, lstat })
  if (text === null) fail(`${policy.configPath} auth reads ~/.npmrc, but ~/.npmrc does not exist`)
  const matches = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#') || line.startsWith(';')) continue
    const match = /^(\/\/[^\s=]+):(_authToken|_auth)\s*=\s*(.+)$/.exec(line)
    if (!match || match[1] !== nerf) continue
    const value = match[3].trim().replace(/^"(.*)"$/, '$1')
    if (/\$\{/.test(value)) fail(`~/.npmrc ${nerf}:${match[2]} uses \${…} interpolation; governance does not expand environment variables in npmrc`)
    if (!value || /\s/.test(value)) fail(`~/.npmrc ${nerf}:${match[2]} is empty or malformed`)
    matches.push({ key: match[2], value })
  }
  if (matches.length !== 1) fail(`~/.npmrc must contain exactly one ${nerf}:_authToken or :_auth line for the configured mirror (found ${matches.length})`)
  const [{ key, value }] = matches
  return Object.freeze({
    line: `${nerf}:${key}=${value}`,
    header: key === '_authToken' ? `Bearer ${value}` : `Basic ${value}`,
    secret: value,
    source: '~/.npmrc',
  })
}

/** 把任何要印出來的文字裡的憑證換成 ***(npm 本身不印 token;這是給自己的錯誤訊息再加一道)。 */
export function redactNpmRegistryCredential(text, credential) {
  const value = String(text ?? '')
  return credential?.secret ? value.split(credential.secret).join('***') : value
}
