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
//   換下載來源不換完整性:每個 tarball 照舊比 lock 的 SHA-512(npm ci / pacote),DS 自家套件另比 release BOM;
//   鏡像回竄改過的 tarball 一律 EINTEGRITY。網址判定只決定「是不是 registry 形狀的精確 tarball」,不新增信任。
//   npm 讀到 lock 裡官方網址時,預設把主機換成設定的 registry 再下載(replace-registry-host 預設 npmjs:
//  「The default behavior is to replace package dist URLs from the default registry」,
//   https://docs.npmjs.com/cli/v11/using-npm/config#replace-registry-host;實作 npm 11.19.0 內建
//   @npmcli/arborist lib/arborist/reify.js #registryResolved 與 pacote lib/remote.js),所以 lock 可以維持官方網址;
//   在鏡像後面新產生的 lock 則記鏡像回給 npm 的 dist.tarball(arborist shrinkwrap.js 照 manifest 寫 resolved,沒有改回官方)。
//   兩種形狀都接受,見 registryTarballCandidates。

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
 * 鏡像網址正規化:只收 https、不帶帳密、不帶 query / fragment、路徑不含 . / .. / 空段;結尾補斜線。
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
  if (url.protocol !== 'https:') fail(`${label} must use https:// (plain http is refused; TLS is verified against the bundled and host system trust store)`)
  if (url.username || url.password || /^https:\/\/[^/]*@/i.test(value)) fail(`${label} must not embed credentials; use the auth reference in ${NPM_REGISTRY_CONFIG_PATH} instead`)
  if (!url.hostname) fail(`${label} has no host`)
  const rawPath = value.replace(/^https:\/\/[^/]*/i, '') || '/'
  const segments = rawPath.split('/').slice(1)
  if (segments.slice(0, -1).some((segment) => segment === '' || segment === '.' || segment === '..')) {
    fail(`${label} path must not contain empty, "." or ".." segments`)
  }
  if (segments.at(-1) === '.' || segments.at(-1) === '..') fail(`${label} path must not end in "." or ".."`)
  const pathname = url.pathname.endsWith('/') ? url.pathname : `${url.pathname}/`
  return `${url.origin}${pathname}`
}

/** 純函式:設定檔內容 → 凍結的設定。閉合 schema;官方網址本身不算鏡像(刪掉這個檔即可)。 */
export function parseNpmRegistryConfig(value) {
  exactKeys(value, ['schemaVersion', 'registry'], ['$schema', 'auth'], NPM_REGISTRY_CONFIG_PATH)
  if (value.schemaVersion !== NPM_REGISTRY_CONFIG_SCHEMA_VERSION) fail(`${NPM_REGISTRY_CONFIG_PATH} schemaVersion must be ${NPM_REGISTRY_CONFIG_SCHEMA_VERSION}`)
  if (value.$schema !== undefined && typeof value.$schema !== 'string') fail(`${NPM_REGISTRY_CONFIG_PATH} $schema must be a string`)
  const registry = normalizeNpmRegistryUrl(value.registry, `${NPM_REGISTRY_CONFIG_PATH} registry`)
  if (registry === CANONICAL_NPM_REGISTRY) fail(`${NPM_REGISTRY_CONFIG_PATH} names the official registry; delete the file to use the official registry`)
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
  return Object.freeze({ schemaVersion: NPM_REGISTRY_CONFIG_SCHEMA_VERSION, registry, auth })
}

function policyFrom(registry, { mirror, configPath = null, auth = null }) {
  const url = new URL(registry)
  return Object.freeze({
    mirror,
    registry,
    origin: url.origin,
    host: url.host,
    pathname: url.pathname,
    configPath,
    auth,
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
  return policyFrom(config.registry, { mirror: true, configPath: NPM_REGISTRY_CONFIG_PATH, auth: config.auth })
}

/** 給日誌看的一行(不含任何憑證)。 */
export function describeNpmRegistryPolicy(policy) {
  return policy?.mirror
    ? `鏡像 ${policy.registry}(${policy.configPath}${policy.auth ? `,憑證來自 ${policy.auth.kind === 'environment-variable' ? `環境變數 ${policy.auth.name}` : '使用者 ~/.npmrc 該主機那一行'}` : ''})`
    : `官方 registry ${CANONICAL_NPM_REGISTRY}`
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
