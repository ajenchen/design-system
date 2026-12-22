import { spawnSync } from 'node:child_process'
import { createHash, createVerify } from 'node:crypto'
import { lstatSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import {
  NPM_RUNTIME_DOWNLOAD_BACKOFF_MS,
  NPM_RUNTIME_DOWNLOAD_RETRY_LIMIT,
  NPM_RUNTIME_SECONDARY_OVERLAY_ACCEPTED_VERSIONS,
  NPM_RUNTIME_CERTIFIED_NPM_VERSIONS,
  NPM_RUNTIME_CURRENT_NPM_VERSION,
  NPM_RUNTIME_SECONDARY_OVERLAY_ALIAS,
  NPM_RUNTIME_SECONDARY_OVERLAY_VERSION,
  assertVerifiedExactNpmRuntimeCapability,
  isGovernanceProxyFamilyName,
  isTransientTransportFailure,
  npmBundledSecurityOverlaySlots,
  npmRuntimeBundledPreimage,
  prepareVerifiedExactNpmRuntime,
  reportGovernanceProxyNoticesOnce,
  resolveExactNpmRuntimeContract,
  resolveGovernanceProxyForwarding,
  verifiedNodeTrustArgs,
  verifiedNpmNodeArgv,
  verifiedRegistryRequest,
} from './verified-exact-npm-runtime.mjs'
import {
  materializeClosedHookToolProfile,
} from './closed-tool-execution.mjs'
import {
  CANONICAL_NPM_REGISTRY_POLICY,
  describeNpmRegistryPolicy,
  isUnderPolicyRegistry,
  npmRegistryInstallNotices,
  npmRegistryUrl,
  readNpmRegistryPolicy,
  redactNpmRegistryCredential,
  resolveNpmRegistryCredential,
} from './npm-registry-mirror.mjs'

export const GOVERNANCE_DEPENDENCY_REGISTRY = 'https://registry.npmjs.org/'
export const GOVERNANCE_DEPENDENCY_MINIMUM_NODE_VERSION = '22.13.0'
// 治理版 npm(BL-582,0.1.0-beta.167 起 11.21.3):DS 自己(authority)鎖的那一版;鎖定安裝接受的是認證清單
//(現行 + 歷史認證版 11.19.0;消費端契約 0.1.0-beta.168 起也是 11.21.3,11.19.0 留給還沒升上來的下游,理由住 verified-exact-npm-runtime.mjs NPM_RUNTIME_CERTIFIED_NPM_VERSIONS 上方)。
export const GOVERNANCE_DEPENDENCY_EXACT_NPM_VERSION = NPM_RUNTIME_CURRENT_NPM_VERSION
export const GOVERNANCE_DEPENDENCY_CERTIFIED_NPM_VERSIONS = NPM_RUNTIME_CERTIFIED_NPM_VERSIONS
export const GOVERNANCE_CLOSED_PROJECT_NPM_CONFIG_LINES = Object.freeze([
  'legacy-peer-deps=true',
  'ignore-scripts=true',
])
export const GOVERNANCE_DEPENDENCY_REQUIRED_EXECUTABLES = Object.freeze(['bash', 'git', 'jq', 'python3'])
// 鎖定安裝的三步;registry 預設官方,產品 repo 提交 governance/npm-registry.json 時換成那個鏡像(BL-217,
// scripts/lib/npm-registry-mirror.mjs 是唯一解析處)。沒設定時與修前逐位元相同。
export function governanceDependencyNpmSteps(registry = GOVERNANCE_DEPENDENCY_REGISTRY) {
  return Object.freeze([
    Object.freeze(['ci', '--legacy-peer-deps', '--ignore-scripts', `--registry=${registry}`]),
    Object.freeze(['audit', 'signatures', `--registry=${registry}`]),
    Object.freeze(['audit', '--audit-level=high', '--json', `--registry=${registry}`]),
  ])
}
export const GOVERNANCE_DEPENDENCY_NPM_STEPS = governanceDependencyNpmSteps()

// 2026-09-23:歷史參考樹(視覺回歸重拍把 8/5 的 commit 放到同一個容器重拍,run #291)永遠無法滿足「今天」的弱點
// 資料庫 —— 那棵樹的相依是八月鎖定的,之後才登記的 advisory(baseline-browser-mapping 2.10.43)它不可能修。
// 完整性(lock 精確安裝 / 簽章 / attestation)照舊 fail closed;只有弱點稽核在「只報告」政策下改為「跑、印、記進 receipt、不擋」。
// 每個只報告政策都要說出**為什麼這棵樹可以不擋**,receipt 與 log 印的是那個理由,不得借用別的政策名(2026-09-29 OE6:anchor
// 借 render-only 的名字,receipt 就會寫「歷史參考樹、渲染容器」,而它裝的其實是 protected main 的樹)。預設仍是 enforce。
//   report-render-only-reference:歷史參考樹,無憑證、用完即丟的渲染容器(視覺回歸重拍,workflow 明文指定)。
//   report-protected-base-verifier:ci.yml verify-authority-candidate(2026-12-04 前是 governance-anchor,BL-230 退役)裝 protected main 的相依樹只為執行驗證程式;這棵樹的弱點 base 自己的
//     required CI 已擋過,而候選**新增**的弱點由 install-candidate-dependencies.mjs 對 base / 候選各跑 npm audit 取差集
//     (GOV-CANDIDATE-DEPS-002)來擋 —— 在這裡 enforce 只會讓「認列新 advisory 形狀」的修復 PR 自己過不了(自鎖,M36(b))。
const REPORT_ONLY_VULNERABILITY_POLICIES = Object.freeze({
  'report-render-only-reference': Object.freeze({
    marker: 'GOV-RENDER-ONLY-REFERENCE',
    kind: 'render-only-reference-vulnerability-audit-receipt',
    why: '歷史參考樹,無憑證、用完即丟的渲染容器',
  }),
  'report-protected-base-verifier': Object.freeze({
    marker: 'GOV-PROTECTED-BASE-VERIFIER',
    kind: 'protected-base-verifier-vulnerability-audit-receipt',
    why: 'protected main 的相依樹只供驗證程式執行,候選新增的弱點另由 GOV-CANDIDATE-DEPS-002 差集擋',
  }),
})
// 2026-12-16(rec 包;workspace 回報 0.1.0-beta.162 / 163 / 166 全新 clone 的 setup:all 全紅在 npm 那筆 metavulnerability):
// 消費端 setup 跑的是**已發布、不可變**那一版的腳本,它只認得發版當時逐則認列過的通報。上游 2026-12-15T21:16:58Z 對 npm 內建的
// semver 7.8.5 發 GHSA-rfgr-cjwv-66j6(166 發布於 12-15T09:46Z、167 於 12-16T07:45Z),之後 162–166 的 setup:all 永遠起不來,
// setup 失敗又把 node_modules 還原掉,sync-all 讀不到已安裝的上一版(GOV-UPGRADE-008)—— 升級這條唯一的修法也一起被鎖住。
// 要保證的性質是「專案自己改得到的樹沒有未處理的弱點、治理工具的樹沒被換掉」,不是「今天的通報資料庫剛好等於發版當時認列的形狀」
//(M37:後者只在發版那一刻成立)。同族先例:2026-09-29 anchor 改差集(本檔「差集式弱點稽核」)、升級交易的差集(verify-upgrade-evidence.mjs)。
// 消費端政策 enforce-consumer-release:判法與 enforce 逐字相同,只差一種情形 —— 沒過認列的那一筆裡有**本版沒認列的新一則**
//(url 與 source 都不在本版認列表上:releaseTriagedAdvisoryRows / classifyAdvisoryAgainstRelease)、沒有任何一則已認列的通報被改了
// 嚴重度或範圍、**整筆關在治理工具 npm 的樹裡**(governanceNpmRuntimeConfinedFindings:節點只在 npm 內建樹或已驗的修補層別名、
// 影響與經由都不出這個集合)、不是 critical,而且不是「user 同意過、已到期」的那幾則 → 不擋,印 GOV-CONSUMER-RELEASE-ADVISORY
// 並指向升級(那一版改不了,只有設計系統的新版能修)。
// 照舊紅:已認列通報的嚴重度或範圍改變(user 同意 semver 認列時的原句「嚴重度或範圍改變」照擋)、專案自己的樹(根節點)、critical、
// 已到期的 accepted-risk(user 2026-12-16「到期前沒換好，檢查會自動擋」)、
// 收據對不上、筆數 / 結束碼不符、形狀出界。設計系統自己(setup-authority-governance.mjs)與發版前的消費端驗證格
//(registry-install-runner.mjs 看到這個代號就判失敗)仍照 enforce,新的一則照舊在發版前擋下、逐則認列。
// 這個範圍是 user 決定的:協調者問「已發布版本遇到發版後才公布的新通報,你選甲(只提醒)還是乙(維持照擋)?」(甲 = 發版後才公布、
// 使用端自己處理不了的新通報只提醒,設計系統發版前那道閘仍然逐則擋),user 2026-12-16T12:30:33.065Z 回「照你建議」(session 52112fe1-170c-4504-bbc9-1b6da4397703)。
// 甲只問到「新的一則」;已認列通報的嚴重度或範圍改變沒問到,協調者 12-16 決定照 user 原句照擋、不另問(本段的程式就是這個範圍)。
export const CONSUMER_RELEASE_VULNERABILITY_POLICY = 'enforce-consumer-release'
export const CONSUMER_RELEASE_ADVISORY_CODE = 'GOV-CONSUMER-RELEASE-ADVISORY'
export const GOVERNANCE_VULNERABILITY_POLICIES = Object.freeze(['enforce', CONSUMER_RELEASE_VULNERABILITY_POLICY, ...Object.keys(REPORT_ONLY_VULNERABILITY_POLICIES)])

// setup 與發版前的 HTTPS 升級演練共用。產品的一般升級仍只裁決差集。
export function isCriticalAuditFinding(finding) {
  return finding?.severity === 'critical'
}

export function runVulnerabilityAuditUnderPolicy(policy, run, {
  errorPrefix = 'GOV-DEPENDENCY-BOOTSTRAP-001',
  report = (line) => console.error(line),
} = {}) {
  invariant(GOVERNANCE_VULNERABILITY_POLICIES.includes(policy), `unsupported vulnerability policy:${String(policy)}`, errorPrefix)
  invariant(typeof run === 'function', 'vulnerability audit runner must be callable', errorPrefix)
  if (policy === 'enforce' || policy === CONSUMER_RELEASE_VULNERABILITY_POLICY) return run()
  const reportOnly = REPORT_ONLY_VULNERABILITY_POLICIES[policy]
  try {
    return run()
  } catch (error) {
    // 理由照原樣、不截斷(BL-645;同族 41635a43a 修的是收據那一處):裡面是逐則的「為什麼沒過」(not-in-allowlist:<網址> …),
    // 原本截在 600 字,拿掉 22 列 tar 豁免時只看得到前 6 則(test-setup-governance.mjs 同一組選列的兩面對照)。收據的 reason 同一個值。
    const reason = String(error?.message || error)
    report(`⚠️  ${reportOnly.marker}:弱點稽核只報告、不擋(${reportOnly.why}):${reason}`)
    return Object.freeze({
      schemaVersion: 1,
      kind: reportOnly.kind,
      status: 'reported-not-enforced',
      policy,
      reason,
    })
  }
}

/** 純函式:消費端政策放行的那幾筆印成看得見的提醒(沒有就回空陣列)。代號 CONSUMER_RELEASE_ADVISORY_CODE 也是發版前驗證格判失敗的依據。 */
export function consumerReleaseAdvisoryNotice(receipt) {
  const items = Array.isArray(receipt?.untriagedRuntimeFindings) ? receipt.untriagedRuntimeFindings : []
  if (!items.length) return []
  return [
    `⚠️  ${CONSUMER_RELEASE_ADVISORY_CODE}:這一版的設計系統發布之後,上游對治理用的 npm(只在 setup、治理檢查、升級時執行,不進產品)內建的套件新登記了弱點通報,這一版沒有逐則認列過;只有設計系統的新版改得到,所以這次不擋、照常完成:`,
    ...items.map((item) => `   · ${item.name} ${item.severity} ← ${item.advisories.join(', ') || '(經由其他套件)'}(${item.reason})`),
    '   請升級到下一版(npm run sync-all -- --apply --to <下一版>,一次一版;docs/04-ds-upgrade.md「Releases that setup no longer accepts」)。專案自己的相依、critical、到期的接受風險照舊擋。',
  ]
}

const CREDENTIAL_NAME = /(?:^|_)(?:TOKEN|SECRET|PASSWORD|PRIVATE_KEY|CLIENT_SECRET|API_KEY|ACCESS_KEY(?:_ID)?|AUTH_TOKEN)$/i
const HOSTILE_NAME = /^(?:ALL_PROXY|BASH_ENV|CURL_HOME|DYLD_|ENV$|GIT_|GH_|HTTPS?_PROXY|LD_|NETRC$|NODE_AUTH_TOKEN$|NODE_EXTRA_CA_CERTS$|NODE_OPTIONS$|NODE_PATH$|NODE_TLS_REJECT_UNAUTHORIZED$|NO_PROXY$|NPM_TOKEN$|OPENAI_API_KEY$|ANTHROPIC_API_KEY$|PERL5OPT$|PLAYWRIGHT_|PYTHONHOME$|PYTHONPATH$|RUBYOPT$|SSH_|SSL_CERT_DIR$|SSL_CERT_FILE$|all_proxy$|https?_proxy$|no_proxy$)/

// npm_config_* 整族(BL-225,2026-12-05):npm 讀環境變數時前綴**不分大小寫**(npm 11.19.0 內建 @npmcli/config 10.12.0
// lib/index.js:346 `if (!/^npm_config_/i.test(envKey) …)`,取前綴之後的鍵再轉小寫),所以 `Npm_Config_Https_Proxy` /
// `npm_Config_proxy` / `Npm_Config_Cafile` 一樣會被 npm 讀成 https-proxy / proxy / cafile。剝除必須用 npm 自己的比對式;
// 原本寫在上面那條區分大小寫的 HOSTILE_NAME 裡(只認 NPM_CONFIG_ 與 npm_config_ 兩種寫法),混寫大小寫的直接進 npm 子行程。
// 對照組直接拿 npm 內建的 @npmcli/config 讀剝除前後的環境(scripts/tests/lib/test-verified-exact-npm-runtime.mjs)。
const NPM_CONFIG_NAME = /^npm_config_/i

function invariant(condition, message, prefix = 'GOV-DEPENDENCY-BOOTSTRAP-001') {
  if (!condition) throw new Error(`${prefix}:${message}`)
}

function stableVersionAtLeast(value, minimum) {
  const parse = (version) => typeof version === 'string'
    ? version.match(/^(\d+)\.(\d+)\.(\d+)(?:\+[0-9A-Za-z.-]+)?$/)?.slice(1, 4).map(Number)
    : null
  const observed = parse(value)
  const required = parse(minimum)
  if (!observed || !required) return false
  for (let index = 0; index < 3; index += 1) {
    if (observed[index] !== required[index]) return observed[index] > required[index]
  }
  return true
}

function regularBytes(root, path, prefix) {
  const absolute = join(root, path)
  const info = lstatSync(absolute)
  invariant(
    info.isFile() && !info.isSymbolicLink() && info.nlink === 1 && realpathSync(absolute) === absolute,
    `bootstrap authority path must be one regular no-link file:${path}`,
    prefix,
  )
  return readFileSync(absolute)
}

export function assertClosedProjectNpmConfig(rootPath, expectedLines, { errorPrefix } = {}) {
  const root = realpathSync(resolve(rootPath))
  invariant(Array.isArray(expectedLines) && expectedLines.length > 0 && expectedLines.every((line) => typeof line === 'string' && line.length > 0), '.npmrc expected lines are invalid', errorPrefix)
  const lines = regularBytes(root, '.npmrc', errorPrefix).toString('utf8')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
  invariant(JSON.stringify(lines) === JSON.stringify(expectedLines), `.npmrc must contain only the canonical settings:${expectedLines.join(',')}`, errorPrefix)
  return lines
}

export function assertNoRootNpmShrinkwrap(rootPath, { errorPrefix = 'GOV-DEPENDENCY-LOCK-001' } = {}) {
  const root = realpathSync(resolve(rootPath))
  const shrinkwrap = join(root, 'npm-shrinkwrap.json')
  let present = false
  try {
    lstatSync(shrinkwrap)
    present = true
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error
  }
  invariant(
    !present,
    'root npm-shrinkwrap.json is forbidden; authenticated package-lock.json is the sole dependency lock authority',
    errorPrefix,
  )
  return root
}

// 代理變數(2026-11-26):整族不分大小寫剝除,再只放回 resolveGovernanceProxyForwarding 判定「不帶帳密」的 HTTPS_PROXY / NO_PROXY
//(判定表與 npm 讀代理的原始碼出處都在 verified-exact-npm-runtime.mjs「代理轉送」段)。只用來路由、不新增信任:CA 類
//(NODE_EXTRA_CA_CERTS / SSL_CERT_FILE / SSL_CERT_DIR)、NODE_OPTIONS、NPM_CONFIG_*、ALL_PROXY、HTTP_PROXY 照舊剝除。
export function sanitizeGovernanceBootstrapEnvironment(baseEnvironment = process.env, {
  report = reportGovernanceProxyNoticesOnce,
} = {}) {
  const forwarding = resolveGovernanceProxyForwarding(baseEnvironment)
  report(forwarding)
  return {
    ...Object.fromEntries(Object.entries(baseEnvironment).filter(([name, value]) => (
      value !== undefined && !CREDENTIAL_NAME.test(name) && !HOSTILE_NAME.test(name) && !NPM_CONFIG_NAME.test(name) && !isGovernanceProxyFamilyName(name)
    ))),
    ...forwarding.forwarded,
  }
}

export function assertGovernanceBootstrapRuntime({
  platform = process.platform,
  nodeVersion = process.versions.node,
  runner = spawnSync,
  nodeExecutable = process.execPath,
  repoRoot,
  toolProfileFactory = materializeClosedHookToolProfile,
  errorPrefix,
} = {}) {
  invariant(platform === 'darwin' || platform === 'linux', 'native Windows is unsupported; use WSL2 or the committed Linux dev container', errorPrefix)
  invariant(stableVersionAtLeast(nodeVersion, GOVERNANCE_DEPENDENCY_MINIMUM_NODE_VERSION), `Node.js ${GOVERNANCE_DEPENDENCY_MINIMUM_NODE_VERSION} or newer is required; received ${String(nodeVersion)}`, errorPrefix)
  const profile = toolProfileFactory({
    nodeExecutable,
    ...(repoRoot === undefined ? {} : { repoRoot: realpathSync(resolve(repoRoot)) }),
    runtimePlatform: platform,
  })
  invariant(profile && typeof profile.verify === 'function', 'closed prerequisite tool profile is unavailable', errorPrefix)
  profile.verify()
  const closedEnvironment = {
    HOME: profile.homeDirectory,
    LANG: 'C',
    LC_ALL: 'C',
    NO_COLOR: '1',
    PATH: profile.executablePath,
    PYTHONDONTWRITEBYTECODE: '1',
    PYTHONNOUSERSITE: '1',
    TMPDIR: profile.tempDirectory,
    XDG_CONFIG_HOME: profile.homeDirectory,
  }
  const missing = []
  for (const executable of GOVERNANCE_DEPENDENCY_REQUIRED_EXECUTABLES) {
    const capability = profile.executables?.[executable]
    if (typeof capability !== 'string' || !capability.startsWith(`${profile.root}/`)) {
      missing.push(executable)
      continue
    }
    profile.verify()
    const result = runner(capability, ['--version'], {
      env: closedEnvironment,
      shell: false,
      stdio: 'ignore',
      timeout: 5_000,
      windowsHide: true,
    })
    profile.verify()
    if (result?.error || result?.status !== 0) missing.push(executable)
  }
  invariant(missing.length === 0, `missing required setup executables: ${missing.join(', ')}`, errorPrefix)
  const result = {
    platform,
    nodeVersion,
    executables: [...GOVERNANCE_DEPENDENCY_REQUIRED_EXECUTABLES],
  }
  Object.defineProperty(result, 'toolProfile', {
    enumerable: false,
    value: profile,
  })
  return Object.freeze(result)
}

export function captureBootstrapAuthority(rootPath, paths, { errorPrefix } = {}) {
  const root = realpathSync(resolve(rootPath))
  invariant(Array.isArray(paths) && paths.length > 0 && new Set(paths).size === paths.length, 'bootstrap authority paths are invalid', errorPrefix)
  return Object.freeze(paths.map((path) => Object.freeze({ path, bytes: regularBytes(root, path, errorPrefix) })))
}

export function assertBootstrapAuthorityUnchanged(rootPath, snapshot, { errorPrefix } = {}) {
  const root = realpathSync(resolve(rootPath))
  for (const entry of snapshot) {
    invariant(regularBytes(root, entry.path, errorPrefix).equals(entry.bytes), `bootstrap install mutated committed setup authority:${entry.path}`, errorPrefix)
  }
}

// registryPolicy / registryCredential(BL-217):鏡像網址只來自產品 repo 提交的設定;要認證時只把**那一行**憑證寫進這份
// 隔離的使用者 npmrc(0600、用完即刪),全域 npmrc 與環境變數都不帶 token。
export function createIsolatedGovernanceNpmEnvironment(baseEnvironment = process.env, {
  errorPrefix = 'GOV-DEPENDENCY-BOOTSTRAP-001',
  toolProfile,
  registryPolicy = CANONICAL_NPM_REGISTRY_POLICY,
  registryCredential = null,
} = {}) {
  // https,或產品 repo 設定的明文 http 鏡像(BL-511;strict-ssl 只管 https,對 http 鏡像沒有作用)
  invariant(
    typeof registryPolicy?.registry === 'string'
      && (registryPolicy.registry.startsWith('https://') || (registryPolicy.mirror && registryPolicy.plainHttp && registryPolicy.registry.startsWith('http://'))),
    'npm registry policy is invalid',
    errorPrefix,
  )
  invariant(registryCredential === null || (registryPolicy.mirror && typeof registryCredential?.line === 'string' && !registryCredential.line.includes('\n')), 'npm registry credential is only valid for a configured mirror', errorPrefix)
  const configRoot = mkdtempSync(join(realpathSync(tmpdir()), 'qijenchen-governance-dependency-'))
  const userConfig = join(configRoot, 'user.npmrc')
  const globalConfig = join(configRoot, 'global.npmrc')
  try {
    const config = `registry=${registryPolicy.registry}\nignore-scripts=true\nstrict-ssl=true\nalways-auth=false\n`
    writeFileSync(userConfig, registryCredential ? `${config}${registryCredential.line}\n` : config, { flag: 'wx', mode: 0o600 })
    writeFileSync(globalConfig, config, { flag: 'wx', mode: 0o600 })
  } catch (error) {
    rmSync(configRoot, { recursive: true, force: true })
    throw error
  }
  const inherited = sanitizeGovernanceBootstrapEnvironment(baseEnvironment)
  if (toolProfile !== undefined) {
    invariant(toolProfile && typeof toolProfile.verify === 'function', 'closed prerequisite tool profile is invalid', errorPrefix)
    toolProfile.verify()
    inherited.HOME = toolProfile.homeDirectory
    inherited.PATH = toolProfile.executablePath
    inherited.TMPDIR = toolProfile.tempDirectory
    inherited.XDG_CONFIG_HOME = toolProfile.homeDirectory
  }
  invariant(typeof inherited.PATH === 'string' && inherited.PATH.length > 0, 'sanitized setup environment has no closed PATH', errorPrefix)
  return {
    env: {
      ...inherited,
      NPM_CONFIG_USERCONFIG: userConfig,
      NPM_CONFIG_GLOBALCONFIG: globalConfig,
      NPM_CONFIG_REGISTRY: registryPolicy.registry,
      NPM_CONFIG_IGNORE_SCRIPTS: 'true',
      NPM_CONFIG_STRICT_SSL: 'true',
      NPM_CONFIG_ALWAYS_AUTH: 'false',
      NPM_CONFIG_AUDIT_LEVEL: 'high',
    },
    cleanup: () => rmSync(configRoot, { recursive: true, force: true }),
  }
}

/**
 * 單一步驟的牆鐘上限。npm ci 正常很快(2026-12-22 實測:CI 十輪 867 次「Install locked dependencies once」整步中位 25 秒、最長 37 秒;
 * 雲端容器 4 核、冷快取 90 MB 一次 14.7 秒),但不能照這個數字收緊:連線閒置時 npm 自己要等 fetch-timeout(5 分)再重連,
 * main run 46884480200 兩個 job 是 326 秒與 592 秒之後才回報 EIDLETIMEOUT —— 上限短於這段,npm 還沒回報就被砍,
 * runClosedInstallStepWithTransientRetry 便沒有錯誤碼可判、重試也跟著失效(BL-121)。15 分 = 實測最長一次的 1.5 倍(BL-190)。
 */
export const BOOTSTRAP_STEP_TIMEOUT_MS = 15 * 60 * 1_000

export function runClosedBootstrapStep(command, args, {
  root,
  environment,
  runner = spawnSync,
  errorPrefix,
  timeoutMs = BOOTSTRAP_STEP_TIMEOUT_MS,
  captureStderr = false,
  forwardStderr = (text) => process.stderr.write(text),
  onResult = () => {},
} = {}) {
  invariant(Number.isInteger(timeoutMs) && timeoutMs >= 1_000, 'bootstrap step timeout must be at least 1000ms', errorPrefix)
  const options = {
    cwd: root,
    env: environment,
    shell: false,
    // npm progress lines are diagnostics, not program output. Callers such as
    // `sync-all.mjs --json` promise a machine-readable stdout, and an inherited fd 1 would
    // interleave npm chatter with that report (2026-08-06: a consumer upgrade applied
    // cleanly yet its workflow died on `jq: Invalid numeric literal` because `npm warn` and
    // `added 4 packages` landed in the report file). Route child stdout to this process's
    // stderr so the logs stay visible while stdout stays a closed machine channel.
    stdio: ['inherit', 2, 'inherit'],
    timeout: timeoutMs,
    windowsHide: true,
  }
  // BL-121(2026-12-04):npm ci 的暫時性網路錯誤只寫在 stderr,要接住才分得出來 —— 只有
  // runClosedInstallStepWithTransientRetry 會要求;接住的 stderr 原樣轉印到 stderr(stdout 照舊走 fd 2)。
  if (captureStderr) Object.assign(options, { stdio: ['inherit', 2, 'pipe'], encoding: 'utf8' })
  const result = runner(command, args, options)
  if (captureStderr && typeof result?.stderr === 'string' && result.stderr) forwardStderr(result.stderr)
  onResult(result)
  if (result?.error) throw result.error
  invariant(Number.isInteger(result?.status), `${command} did not return an exit status`, errorPrefix)
  invariant(result.status === 0, `${command} ${args.join(' ')} failed with exit ${result.status}`, errorPrefix)
  return result
}

function exactArray(value, expected) {
  return Array.isArray(value)
    && value.length === expected.length
    && value.every((entry, index) => entry === expected[index])
}

// Exactly the advisory set the registry serves today for the copy bundled inside npm 11.19.0.
// The disk copy is replaced with the fixed 5.0.12 by the security overlay; npm audit reads the
// LOCK, which still records the bundled 5.0.7, so the finding itself never disappears — it is
// acknowledged here in exact shape and any drift (another advisory, a new node) fails closed.
// 2026-08-04: GHSA-rgw5-rvv9-x895 landed (<5.0.9); overlay bumped 5.0.8 → 5.0.9 the same day.
// 2026-09-30: upstream published GHSA-6j4f-fj2g-mc7p (high, <5.0.10), GHSA-qhr7-859c-m2p7 (high, <5.0.11)
// and GHSA-q2hr-2g5m-vwhr (moderate, <5.0.12) at 2026-09-29T23:44Z. The 5.0.9 overlay AND the hoisted
// top-level copy were inside the new ranges, so this is a real remediation, not an acknowledgement:
// overlay + hoisted copy → 5.0.12 (published 2026-09-14). After the bump the only node left in the finding
// is npm's bundled copy that the overlay replaces on disk; minimatch is no longer an effect.
const VERIFIED_BRACE_EXPANSION_AUDIT_PREIMAGES = Object.freeze([
  Object.freeze({
    findingRange: '4.0.0 - 5.0.11',
    advisories: Object.freeze([
      Object.freeze({ source: 1130591, range: '>=4.0.0 <5.0.8', url: 'https://github.com/advisories/GHSA-mh99-v99m-4gvg', severity: 'high' }),
      Object.freeze({ source: 1130734, range: '>=4.0.0 <5.0.9', url: 'https://github.com/advisories/GHSA-rgw5-rvv9-x895', severity: 'high' }),
      Object.freeze({ source: 1240103, range: '>=4.0.0 <5.0.12', url: 'https://github.com/advisories/GHSA-q2hr-2g5m-vwhr', severity: 'moderate' }),
      Object.freeze({ source: 1240107, range: '>=4.0.0 <5.0.11', url: 'https://github.com/advisories/GHSA-qhr7-859c-m2p7', severity: 'high' }),
      Object.freeze({ source: 1240111, range: '>=4.0.0 <5.0.10', url: 'https://github.com/advisories/GHSA-6j4f-fj2g-mc7p', severity: 'high' }),
    ]),
  }),
])

/**
 * 純函式:報告裡這一則是不是認列過的那一則 —— 同一個公告網址(GHSA)、嚴重度與受影響範圍都沒變(M37:直接比要保證的性質)。
 * 不比 `source`:那是 npm registry 的內部紀錄號,上游每編輯一次公告就重發一個新號。2026-12-21 GHSA-9239 的號碼從 1251643 變成
 * 1253684、嚴重度與範圍都沒變,main 的三支排程就全停在安裝步驟(run 50777519644 / 50771629038 / 50758824716);號碼變了不代表內容變了,
 * 內容變了(嚴重度 / 範圍)這裡照擋。各表的 `source` 只供查證與指名(classifyAdvisoryAgainstRelease 用它認出「同號換網址」)。
 */
export function sameAdvisoryContent(via, row) {
  return Boolean(via && row) && via.url === row.url && via.severity === row.severity && via.range === row.range
}

/**
 * 純函式:這筆發現裡的每一則通報都認列過(不重複、至少一則)。順序不比 —— npm 依 `source` 排 via(arborist lib/vuln.js),換號就換位置。
 * 少了認列過的某一則 = 上游撤回,風險只減不增,照放行(2026-12-21 上游撤回 glob 的 GHSA-c6wh,已發布的 0.1.0-beta.167 全新 setup:all 就停在這一筆);
 * 整筆 range 由這些通報算出,只在全部都在時才逐字比。多一則沒見過的、或任何一則的嚴重度 / 範圍改了 → 不是。
 */
function matchesTriagedAdvisories(finding, name, advisories, fullRange) {
  return Array.isArray(finding.via)
    && finding.via.length > 0
    && new Set(finding.via.map((via) => via?.url)).size === finding.via.length
    && finding.via.every((via) => via?.name === name && via?.dependency === name && advisories.some((row) => sameAdvisoryContent(via, row)))
    && (finding.via.length < advisories.length || finding.range === fullRange)
}

// tar 逐則認列(2026-12-02 第三版,M37):要保證的性質是「tar 這筆發現裡的每一則通報都逐則處理過」,不是「整筆 range + via
// 清單逐字相等」—— 上游 12-01T19:27Z 起一連發了 19 則、還在改範圍,同一時間不同機器(CDN)回的子集與合併出來的 range 都不同
//(CI 7cb1e0a0:6 則 / <=7.5.24;CI b0e75479:6 則 / <=8.0.1;本機:19 則),整筆比對追不上。判法(assertRemediatedFinding 的 tar 分支):
//   1. 節點 / isDirect / effects 照 tarFindingOnOurNodes 的性質判(兩個已知節點的非空子集,不列舉形狀)。
//   2. finding.range 要涵蓋我們節點上的版本(修補層 = **實際裝上的**修補層版本,由已驗的安裝 receipt 的 secondaryVersion 給;
//      內建那份鎖檔記原裝版本(裝上的 npm 內建的那一份,npmRuntimeBundledPreimage;BL-582)或修補層版本)—— 否則報告講的不是我們這兩份;range 字串本身不比。
//   3. 每一則 via 都必須是通報物件(字串 = 經由別的套件,不該出現在 tar 這筆),而且:
//      - 範圍不含修補層版本(只因鎖檔記原裝才報;磁碟上是修補層)→ 修補層已修,不需白名單(r292;修補層 7.5.24 起 ph3c 也是);
//      - 否則必須在 tarAdvisoryDispositionsFor(裝上的修補層版本) 回的清單裡(TAR_ADVISORY_DISPOSITIONS,加上該版若是歷史釘版
//        才有的 TAR_HISTORICAL_OVERLAY_ADVISORY_DISPOSITIONS),url / 嚴重度 / 範圍逐字相符(sameAdvisoryContent),並依 disposition:
//          exposure-0    逐則實跑過、npm 11.19.0 的用法打不到(證據寫在該列);
//          accepted-risk 實跑打得到 pacote 那條路、本版沒有可用的修正版;必須有 user 原話(userQuote 非空)且今天 ≤ expiresOn(以呼叫時的
//                        「現在」判),兩者缺一 → 擋。原話只能由 user 給,AI 不得代填。
//      不在白名單的新的一則一律擋:先照 round3 / round4 的方式逐則實跑,再決定放哪一類。
//   4. finding.severity = via 裡最高的嚴重度(CDN 只回子集時跟著變)。
// 修補層 0.1.0-beta.161 起 7.5.24(BL-194;真修 GHSA-ph3c),7.5.22 是歷史釘版(verified-exact-npm-runtime.mjs
// NPM_RUNTIME_SECONDARY_OVERLAY_HISTORICAL_VERSIONS,理由寫在那裡:下游 160 → 161 由 160 的程式執行,釘版停在 7.5.22)。
// TAR_ADVISORY_DISPOSITIONS 只收「對現行修補層仍會被報出」的列 —— 每一列的範圍都必須涵蓋現行修補層版本(scripts/tests/test-setup-governance.mjs
// 以真實稽核形狀的夾具逐列驗);修補層升版後不再被報出的列移到 TAR_HISTORICAL_OVERLAY_ADVISORY_DISPOSITIONS、掛在仍會被報出的那個
// 歷史版本底下。共用安裝驗證的對照組 (a)(registry-install-verification.mjs selectAdvisoryControlRows;0.1.0-beta.166 以前發布後讀回另跑的 (f) 是同一支)只拿本清單的放行列,
// 所以拿掉的每一列在現行修補層上都會被報出 —— 不會出現「列還在、但已不被報出」而應紅卻綠(BL-194 第二步)。
// tar 8.x 不可行(round5:npm 11.19.0 的 pacote / libnpmdiff / lib/utils/tar.js 用的 7.x 串流 API 在 8.0.5 全部失敗)。
// 每列的證據在 governance/planning/2026-12-02-tar-advisories-evidence.md(逐則表、各輪實跑方法與結果、下游安裝實證);產生惡意封存的程式不進 repo。
// accepted-risk:user 2026-12-02(10 則)、2026-12-03(xm6h / 9hmx,待辦 BL-212)、2026-12-05(9239)與 2026-12-08(5qxq / 343g)的原話見各列 userQuote /
// quoteSource 前段(都是有條件的同意);到期 2027-01-13 自動擋(待辦 BL-193)。原本到期 2026-12-16,2026-12-06 user 同意延四週,
// 延期的原話接在每列 quoteSource 後段(TAR_ACCEPTED_RISK_EXTENSION_2026_12_06),舊原話與出處照舊不動。
const TAR_OVERLAY_ALIAS_NODE = `node_modules/${NPM_RUNTIME_SECONDARY_OVERLAY_ALIAS}`
const TAR_BUNDLED_NODE = 'node_modules/npm/node_modules/tar'
const TAR_KNOWN_NODES = Object.freeze([TAR_OVERLAY_ALIAS_NODE, TAR_BUNDLED_NODE])
// 節點性質(M37,不列舉形狀):nodes 是 {修補層那份, npm 內建那份} 的非空子集、不重複、沒有其他節點;isDirect 恰好等於
//「修補層那份在 nodes 裡」(它是根目錄 devDependency);effects 只能是 [] 或 ['npm'],內建那份在 nodes 裡時必須是 ['npm']。
// 只有修補層那份(effects [])= 用 `--package-lock-only` 從零產生、沒記 npm 內建子套件的鎖檔(範本 mirror,round8 實跑)。
function tarFindingOnOurNodes(finding) {
  const nodes = Array.isArray(finding.nodes) ? finding.nodes : []
  if (nodes.length === 0 || new Set(nodes).size !== nodes.length || !nodes.every((node) => TAR_KNOWN_NODES.includes(node))) return false
  if (finding.isDirect !== nodes.includes(TAR_OVERLAY_ALIAS_NODE)) return false
  const effects = Array.isArray(finding.effects) ? finding.effects : null
  if (!effects || !(exactArray(effects, []) || exactArray(effects, ['npm']))) return false
  return !nodes.includes(TAR_BUNDLED_NODE) || exactArray(effects, ['npm'])
}
// 2026-12-06 延期(DS 0.1.0-beta.161 session,協調者轉達 user 原話;提案說「那 13 則」= 本版清單 12 列 accepted-risk + 歷史清單 7.5.22 的 ph3c):
// 到期由 2026-12-16 改 2027-01-13。這一句接在那 13 列 quoteSource 的後段;前段是最初接受時的原話與出處,不改。
const TAR_ACCEPTED_RISK_EXTENSION_2026_12_06 = ';2026-12-06 DS 161 session 到期由 2026-12-16 延到 2027-01-13:user 原話「我同意「我建議:161 把期限延到 2027/1/13(四週)。」」,回覆提案「我建議:161 把期限延到 2027/1/13(四週)。每週上游檢查照舊,npm 一換 tar 8 就移除;到期一樣自動擋、到時再問你。」;兩面對照見 governance/planning/2026-12-02-tar-advisories-evidence.md「round13(2026-12-06,user 同意延期到 2027-01-13)」'
// 2026-12-08(DS 0.1.0-beta.162 session,協調者轉達 user 原話):12-07 新發的 GHSA-5qxq / GHSA-343g 兩列共用的出處(到期同其餘 13 列)。
const TAR_ACCEPTED_RISK_2026_12_08_SOURCE = '2026-12-08 DS 162 session(協調者轉達);回覆提案「tar 又出了兩則安全公告(跟 12/3 那兩則同一個毛病:遇到被竄改的套件檔,安裝程序會記憶體爆掉當掉,不會執行程式),同不同意比照前幾次,限期接受到 2027/1/13,到期自動擋下。你回「同意」或「不同意」就好」;條件實證見 governance/planning/2026-12-02-tar-advisories-evidence.md「round14」'
export const TAR_ADVISORY_DISPOSITIONS = Object.freeze([
  Object.freeze({ source: 1251052, url: 'https://github.com/advisories/GHSA-25mm-r35j-6hgm', severity: 'high', range: '>=7.5.22 <8.0.0', disposition: 'exposure-0',
    mechanism: 'UnpackSync 遇到失敗項目串流永不結束(只在 x({ sync: true }) 不帶 file / new UnpackSync())',
    evidence: 'governance/planning/2026-12-02-tar-advisories-evidence.md「GHSA-25mm」' }),
  Object.freeze({ source: 1251100, url: 'https://github.com/advisories/GHSA-mhqm-9wj8-w7r4', severity: 'high', range: '<8.0.0', disposition: 'exposure-0',
    mechanism: 'symlink 經同封存先建的 symlink 再 `..` 逃出解開目錄',
    evidence: 'governance/planning/2026-12-02-tar-advisories-evidence.md「symlink / hardlink 類(round3)」' }),
  Object.freeze({ source: 1251101, url: 'https://github.com/advisories/GHSA-jmj2-9c5q-vw73', severity: 'high', range: '>=7.5.5 <8.0.0', disposition: 'exposure-0',
    mechanism: '項目路徑以 `/.` 結尾,linkpath 檢查基準淺一層',
    evidence: 'governance/planning/2026-12-02-tar-advisories-evidence.md「symlink / hardlink 類(round3)」' }),
  Object.freeze({ source: 1251102, url: 'https://github.com/advisories/GHSA-hqgx-p3r3-2cfg', severity: 'high', range: '<8.0.0', disposition: 'exposure-0',
    mechanism: 'linkpath 反斜線分段差異逃出解開目錄',
    evidence: 'governance/planning/2026-12-02-tar-advisories-evidence.md「symlink / hardlink 類(round3)」' }),
  Object.freeze({ source: 1251103, url: 'https://github.com/advisories/GHSA-gvrf-jx37-rjv5', severity: 'high', range: '<8.0.0', disposition: 'exposure-0',
    mechanism: '`l1->.` 之後 `esc->l1/../x` 字面檢查通過',
    evidence: 'governance/planning/2026-12-02-tar-advisories-evidence.md「symlink / hardlink 類(round3)」' }),
  Object.freeze({ source: 1251104, url: 'https://github.com/advisories/GHSA-6wwr-g865-f46r', severity: 'high', range: '>=7.5.22 <8.0.0', disposition: 'exposure-0',
    mechanism: '巢狀 symlink 加 `..` 逃出解開目錄',
    evidence: 'governance/planning/2026-12-02-tar-advisories-evidence.md「symlink / hardlink 類(round3)」' }),
  Object.freeze({ source: 1251105, url: 'https://github.com/advisories/GHSA-4pf9-5fpx-xmr6', severity: 'high', range: '>=7.5.5 <8.0.0', disposition: 'exposure-0',
    mechanism: '`x/y->..` 之後 `l->x/y/../secret` 逃出解開目錄',
    evidence: 'governance/planning/2026-12-02-tar-advisories-evidence.md「symlink / hardlink 類(round3)」' }),
  Object.freeze({ source: 1251106, url: 'https://github.com/advisories/GHSA-3wwj-8j6r-q339', severity: 'high', range: '>=7.5.5 <8.0.0', disposition: 'exposure-0',
    mechanism: '`sub/up->..` 之後 `esc->sub/up/..` 逃出解開目錄',
    evidence: 'governance/planning/2026-12-02-tar-advisories-evidence.md「symlink / hardlink 類(round3)」' }),
  Object.freeze({ source: 1251107, url: 'https://github.com/advisories/GHSA-98v3-7xjr-fg83', severity: 'high', range: '>=7.5.22 <8.0.0', disposition: 'accepted-risk', expiresOn: '2027-01-13', userQuote: '然後如果你確保這次發版下游依然可以正常安裝就照你建議',
    quoteSource: '2026-12-02 DS session;回覆協調者提案「限期接受到 2026-12-16、到期自動擋」;條件「下游依然可以正常安裝」的實證見 governance/planning/2026-12-02-tar-advisories-evidence.md「下游安裝實證」' + TAR_ACCEPTED_RISK_EXTENSION_2026_12_06,
    mechanism: 'linkpath 是自己路徑上下層時路徑保留佇列互等,非同步解開永久卡住(PAX linkpath 可掛在一般檔上)',
    evidence: 'governance/planning/2026-12-02-tar-advisories-evidence.md「解析器類(round4 / rv-tar3)」' }),
  Object.freeze({ source: 1251113, url: 'https://github.com/advisories/GHSA-p96f-8xj2-g85p', severity: 'moderate', range: '>=7.0.0 <8.0.0', disposition: 'accepted-risk', expiresOn: '2027-01-13', userQuote: '然後如果你確保這次發版下游依然可以正常安裝就照你建議',
    quoteSource: '2026-12-02 DS session;回覆協調者提案「限期接受到 2026-12-16、到期自動擋」;條件「下游依然可以正常安裝」的實證見 governance/planning/2026-12-02-tar-advisories-evidence.md「下游安裝實證」' + TAR_ACCEPTED_RISK_EXTENSION_2026_12_06,
    mechanism: '連續 PAX 標頭把項目藏在中繼資料裡,node-tar 會解出別的工具看不到的檔',
    evidence: 'governance/planning/2026-12-02-tar-advisories-evidence.md「解析器類(round4 / rv-tar3)」' }),
  Object.freeze({ source: 1251114, url: 'https://github.com/advisories/GHSA-mpg7-vg3p-wc3m', severity: 'high', range: '<8.0.0', disposition: 'accepted-risk', expiresOn: '2027-01-13', userQuote: '然後如果你確保這次發版下游依然可以正常安裝就照你建議',
    quoteSource: '2026-12-02 DS session;回覆協調者提案「限期接受到 2026-12-16、到期自動擋」;條件「下游依然可以正常安裝」的實證見 governance/planning/2026-12-02-tar-advisories-evidence.md「下游安裝實證」' + TAR_ACCEPTED_RISK_EXTENSION_2026_12_06,
    mechanism: 'PAX 值夾換行可偽造 path / size / linkpath',
    evidence: 'governance/planning/2026-12-02-tar-advisories-evidence.md「解析器類(round4 / rv-tar3)」' }),
  Object.freeze({ source: 1251111, url: 'https://github.com/advisories/GHSA-rgjp-p5j7-w36x', severity: 'high', range: '>=7.5.0 <8.0.0', disposition: 'accepted-risk', expiresOn: '2027-01-13', userQuote: '然後如果你確保這次發版下游依然可以正常安裝就照你建議',
    quoteSource: '2026-12-02 DS session;回覆協調者提案「限期接受到 2026-12-16、到期自動擋」;條件「下游依然可以正常安裝」的實證見 governance/planning/2026-12-02-tar-advisories-evidence.md「下游安裝實證」' + TAR_ACCEPTED_RISK_EXTENSION_2026_12_06,
    mechanism: 'PAX 以換行切分、不依長度,可注入任意欄位',
    evidence: 'governance/planning/2026-12-02-tar-advisories-evidence.md「解析器類(round4 / rv-tar3)」' }),
  Object.freeze({ source: 1251112, url: 'https://github.com/advisories/GHSA-qv2w-fc3h-pm27', severity: 'high', range: '<8.0.0', disposition: 'accepted-risk', expiresOn: '2027-01-13', userQuote: '然後如果你確保這次發版下游依然可以正常安裝就照你建議',
    quoteSource: '2026-12-02 DS session;回覆協調者提案「限期接受到 2026-12-16、到期自動擋」;條件「下游依然可以正常安裝」的實證見 governance/planning/2026-12-02-tar-advisories-evidence.md「下游安裝實證」' + TAR_ACCEPTED_RISK_EXTENSION_2026_12_06,
    mechanism: '中繼項目套用 PAX size,框架判讀與其他工具不同',
    evidence: 'governance/planning/2026-12-02-tar-advisories-evidence.md「解析器類(round4 / rv-tar3)」' }),
  Object.freeze({ source: 1251110, url: 'https://github.com/advisories/GHSA-wpwg-r92p-fjjh', severity: 'high', range: '<8.0.0', disposition: 'accepted-risk', expiresOn: '2027-01-13', userQuote: '然後如果你確保這次發版下游依然可以正常安裝就照你建議',
    quoteSource: '2026-12-02 DS session;回覆協調者提案「限期接受到 2026-12-16、到期自動擋」;條件「下游依然可以正常安裝」的實證見 governance/planning/2026-12-02-tar-advisories-evidence.md「下游安裝實證」' + TAR_ACCEPTED_RISK_EXTENSION_2026_12_06,
    mechanism: '名稱 NUL 截斷不完整,非同步解開程序崩潰',
    evidence: 'governance/planning/2026-12-02-tar-advisories-evidence.md「解析器類(round4 / rv-tar3)」' }),
  Object.freeze({ source: 1251116, url: 'https://github.com/advisories/GHSA-7c32-79xj-j3jp', severity: 'high', range: '<8.0.2', disposition: 'accepted-risk', expiresOn: '2027-01-13', userQuote: '然後如果你確保這次發版下游依然可以正常安裝就照你建議',
    quoteSource: '2026-12-02 DS session;回覆協調者提案「限期接受到 2026-12-16、到期自動擋」;條件「下游依然可以正常安裝」的實證見 governance/planning/2026-12-02-tar-advisories-evidence.md「下游安裝實證」' + TAR_ACCEPTED_RISK_EXTENSION_2026_12_06,
    mechanism: '路徑保留記帳讓小封存吃光記憶體或 CPU(修正在 8.0.2)',
    evidence: 'governance/planning/2026-12-02-tar-advisories-evidence.md「解析器類(round4 / rv-tar3)」' }),
  Object.freeze({ source: 1251115, url: 'https://github.com/advisories/GHSA-ffhw-4r4q-5cwv', severity: 'high', range: '<8.0.0', disposition: 'accepted-risk', expiresOn: '2027-01-13', userQuote: '然後如果你確保這次發版下游依然可以正常安裝就照你建議',
    quoteSource: '2026-12-02 DS session;回覆協調者提案「限期接受到 2026-12-16、到期自動擋」;條件「下游依然可以正常安裝」的實證見 governance/planning/2026-12-02-tar-advisories-evidence.md「下游安裝實證」' + TAR_ACCEPTED_RISK_EXTENSION_2026_12_06,
    mechanism: '全域 PAX 把 linkpath 注入每個項目(餵給 7c32 那條保留路徑)',
    evidence: 'governance/planning/2026-12-02-tar-advisories-evidence.md「解析器類(round4 / rv-tar3)」' }),
  Object.freeze({ source: 1251117, url: 'https://github.com/advisories/GHSA-72fp-85cc-g945', severity: 'high', range: '>=7.5.22 <8.0.0', disposition: 'accepted-risk', expiresOn: '2027-01-13', userQuote: '然後如果你確保這次發版下游依然可以正常安裝就照你建議',
    quoteSource: '2026-12-02 DS session;回覆協調者提案「限期接受到 2026-12-16、到期自動擋」;條件「下游依然可以正常安裝」的實證見 governance/planning/2026-12-02-tar-advisories-evidence.md「下游安裝實證」' + TAR_ACCEPTED_RISK_EXTENSION_2026_12_06,
    mechanism: '沒有原生 zstd 的 Node 遇 4 位元組 zstd 魔術字程序崩潰(我們的 Node 24.14.0 有原生 zstd)',
    evidence: 'governance/planning/2026-12-02-tar-advisories-evidence.md「解析器類(round4 / rv-tar3)」' }),
  Object.freeze({ source: 1251319, url: 'https://github.com/advisories/GHSA-xm6h-2993-3ch9', severity: 'high', range: '<8.0.0', disposition: 'accepted-risk', expiresOn: '2027-01-13', userQuote: '可以正常建置不會因此被阻擋就照你建議',
    quoteSource: '2026-12-03 DS 160 session;回覆提案「這兩則照 12-02 那 10 則限期接受到 2026-12-16、到期自動擋」;條件「可以正常建置不會因此被阻擋」的實證見 governance/planning/2026-12-02-tar-advisories-evidence.md「round9(2026-12-03 晚間兩則)」' + TAR_ACCEPTED_RISK_EXTENSION_2026_12_06,
    mechanism: 'linkpath 段數不受 maxDepth 限制,PathReservations.getDirs() 平方級展開 → 無法攔截的 OOM(PAX linkpath 掛一般檔即可經 pacote 進保留路徑)',
    evidence: 'governance/planning/2026-12-02-tar-advisories-evidence.md「round9(2026-12-03 晚間兩則)」' }),
  Object.freeze({ source: 1251320, url: 'https://github.com/advisories/GHSA-9hmx-4f52-v64x', severity: 'high', range: '<8.0.0', disposition: 'accepted-risk', expiresOn: '2027-01-13', userQuote: '可以正常建置不會因此被阻擋就照你建議',
    quoteSource: '2026-12-03 DS 160 session;回覆提案「這兩則照 12-02 那 10 則限期接受到 2026-12-16、到期自動擋」;條件「可以正常建置不會因此被阻擋」的實證見 governance/planning/2026-12-02-tar-advisories-evidence.md「round9(2026-12-03 晚間兩則)」' + TAR_ACCEPTED_RISK_EXTENSION_2026_12_06,
    mechanism: '比例上限內的解壓輸出無背壓緩衝、零長度項目無上限排隊 → 小封存吃光記憶體',
    evidence: 'governance/planning/2026-12-02-tar-advisories-evidence.md「round9(2026-12-03 晚間兩則)」' }),
  Object.freeze({ source: 1253684, url: 'https://github.com/advisories/GHSA-9239-v992-p74f', severity: 'high', range: '<8.0.0', disposition: 'accepted-risk', expiresOn: '2027-01-13', userQuote: '同意',
    quoteSource: '2026-12-05 DS 160 session;回覆提案「tar 那則安全公告，同不同意比照前兩次，限期接受到 12/16，到期自動擋下。你回「同意」或「不同意」就好」;條件實證見 governance/planning/2026-12-02-tar-advisories-evidence.md「round11」' + TAR_ACCEPTED_RISK_EXTENSION_2026_12_06,
    mechanism: 'zstd / brotli 解壓在比例守門之前就把整段輸出配置進記憶體(tar 7.x 以魔術字自動辨識 zstd)→ 小封存吃到宣告大小的記憶體',
    evidence: 'governance/planning/2026-12-02-tar-advisories-evidence.md「round11(2026-12-05,GHSA-9239:打得到 pacote,user 同意限期接受)」' }),
  Object.freeze({ source: 1251785, url: 'https://github.com/advisories/GHSA-5qxq-cgm8-6j7r', severity: 'high', range: '<8.0.0', disposition: 'accepted-risk', expiresOn: '2027-01-13', userQuote: 'tar 那題目我同意',
    quoteSource: TAR_ACCEPTED_RISK_2026_12_08_SOURCE,
    mechanism: 'linkpath 段數不受 maxDepth 限制,getDirs() 平方級展開 → 攔不到的 OOM(通報示範的 symlink 被 pacote 略過;同一個落點換成一般檔掛 PAX linkpath 就經 pacote 進保留路徑)',
    evidence: 'governance/planning/2026-12-02-tar-advisories-evidence.md「round14(2026-12-08,GHSA-5qxq / GHSA-343g:同一個落點換一般檔就打得到 pacote)」' }),
  Object.freeze({ source: 1251786, url: 'https://github.com/advisories/GHSA-343g-5v7x-x325', severity: 'high', range: '<8.0.0', disposition: 'accepted-risk', expiresOn: '2027-01-13', userQuote: 'tar 那題目我同意',
    quoteSource: TAR_ACCEPTED_RISK_2026_12_08_SOURCE,
    mechanism: 'GNU K 長 linkpath(上限 1 MiB)段數不受限,非同步保留路徑 getDirs() 平方級展開 → 攔不到的 OOM(通報示範的 hardlink 被 pacote 略過;K 後接一般檔就經 pacote 進保留路徑)',
    evidence: 'governance/planning/2026-12-02-tar-advisories-evidence.md「round14(2026-12-08,GHSA-5qxq / GHSA-343g:同一個落點換一般檔就打得到 pacote)」' }),
])
// 歷史釘版才會被報出的列(鍵 = 歷史修補層版本;BL-194,0.1.0-beta.161)。修補層 7.5.24 真修 ph3c(範圍 >=7.0.0 <7.5.24),
// 現行修補層上不再被報出,所以移出 TAR_ADVISORY_DISPOSITIONS;但下游 160 → 161 的升級交易跑 160 的程式、釘版留在 7.5.22,
// 合併後 setup:all 以 161 的程式判,裝上的仍是 7.5.22 → ph3c 照樣被報出,必須照舊限期接受(同一句 user 原話、同一個到期日),
// 否則就是升級後下游被擋(與該原話的條件「不影響下游安裝」相反)。161 → 162 由 161 的程式把釘版升到 7.5.24(升級交易依遷移後的樹建 runtime 套修補層,
// verify-upgrade-evidence.mjs)之後,這一列不再被讀到。
export const TAR_HISTORICAL_OVERLAY_ADVISORY_DISPOSITIONS = Object.freeze({
  '7.5.22': Object.freeze([
    Object.freeze({ source: 1251118, url: 'https://github.com/advisories/GHSA-ph3c-p786-j4rp', severity: 'high', range: '>=7.0.0 <7.5.24', disposition: 'accepted-risk', expiresOn: '2027-01-13', userQuote: '確保不影響下游安裝就照你建議',
      quoteSource: '2026-12-02 DS session,回覆協調者:ph3c 要不要也限期接受到 12/16;條件「不影響下游安裝」的實證見 governance/planning/2026-12-02-tar-advisories-evidence.md「下游安裝實證」' + TAR_ACCEPTED_RISK_EXTENSION_2026_12_06,
      mechanism: 'PAX size=Infinity 讓後面的項目消失 / 重新打包時拋錯(修正在 7.5.24;現行修補層 7.5.24 已修,本列只給仍裝著歷史修補層 7.5.22 的下游)',
      evidence: 'governance/planning/2026-12-02-tar-advisories-evidence.md「解析器類(round4 / rv-tar3)」與「round12(0.1.0-beta.161:修補層升 7.5.24)」' }),
  ]),
})
/** 純函式:裝上的修補層版本適用的逐則清單 = 本版清單 + 該版若是歷史釘版才有的列(兩份都可注入,只給測試)。 */
export function tarAdvisoryDispositionsFor(overlayVersion, {
  dispositions = TAR_ADVISORY_DISPOSITIONS,
  historical = TAR_HISTORICAL_OVERLAY_ADVISORY_DISPOSITIONS,
} = {}) {
  return [...dispositions, ...(Object.hasOwn(historical, overlayVersion) ? historical[overlayVersion] : [])]
}
const ADVISORY_SEVERITY_RANK = Object.freeze({ info: 0, low: 1, moderate: 2, high: 3, critical: 4 })
const rangeCoversOrStrict = (range, version) => {
  try { return metavulnerabilityRangeCovers(range, version) } catch { return true }
}

// 純函式:一則 tar 通報的判定。today = 'YYYY-MM-DD'(呼叫端由「現在」算,不寫死);overlayVersion = 實際裝上的修補層版本
//(呼叫端由已驗的安裝 receipt 取,預設現行版);replacedVersion = 裝上的 npm 內建、被修補層換掉的原裝 tar 版本(BL-582:跟著 npm 本體走,
// 呼叫端由 receipt 的 npmVersion 經 npmRuntimeBundledPreimage 取,預設現行 npm 的那一版)。回 null = 通過,否則回擋下的理由。
const CURRENT_NPM_BUNDLED_TAR_VERSION = npmRuntimeBundledPreimage(NPM_RUNTIME_CURRENT_NPM_VERSION).secondaryReplacedVersion
export function judgeTarAdvisory(via, { today, dispositions = TAR_ADVISORY_DISPOSITIONS, overlayVersion = NPM_RUNTIME_SECONDARY_OVERLAY_VERSION, replacedVersion = CURRENT_NPM_BUNDLED_TAR_VERSION } = {}) {
  if (!via || typeof via !== 'object') return `indirect-via:${String(via)}`
  const url = typeof via.url === 'string' ? via.url : `source:${via.source}`
  if (via.name !== 'tar' || via.dependency !== 'tar' || typeof via.range !== 'string' || !via.range.trim()) return `malformed:${url}`
  if (!NPM_RUNTIME_SECONDARY_OVERLAY_ACCEPTED_VERSIONS.includes(overlayVersion)) return `uncertified-overlay:${url}(${String(overlayVersion)})`
  const coversOverlay = rangeCoversOrStrict(via.range, overlayVersion)
  const coversReplaced = rangeCoversOrStrict(via.range, replacedVersion)
  if (!coversOverlay && !coversReplaced) return `not-our-version:${url}(${via.range})`
  if (!coversOverlay) return null
  return judgeAdvisoryDisposition(via, url, { today, dispositions })
}

// 逐則認列的共用判定(tar 與 semver 同一支,2026-12-16 由 judgeTarAdvisory 抽出,):這一則必須在處置清單裡、嚴重度與範圍逐字相符(sameAdvisoryContent;不比 npm 內部紀錄號),
// exposure-0 直接放行;accepted-risk 要有 user 原話(AI 不得代填)而且今天 ≤ expiresOn。回 null = 通過,否則回擋下的理由(訊息格式兩種套件相同)。
function judgeAdvisoryDisposition(via, url, { today, dispositions }) {
  const entry = dispositions.find((candidate) => candidate.url === via.url)
  if (!entry) return `not-in-allowlist:${url}(${via.severity} ${via.range})`
  if (!sameAdvisoryContent(via, entry)) return `drifted:${url}(severity=${via.severity} range=${via.range})`
  if (entry.disposition === 'exposure-0') return null
  if (entry.disposition !== 'accepted-risk') return `unknown-disposition:${url}`
  if (typeof entry.userQuote !== 'string' || !entry.userQuote.trim()) return `awaiting-user-decision:${url}`
  if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.expiresOn || '') || today > entry.expiresOn) return `accepted-risk-expired:${url}(expiresOn=${entry.expiresOn})`
  return null
}

// semver 逐則認列(2026-12-16,DS 0.1.0-beta.167 PR #199 run 49678596793 head 2cdac9d0 的 19 個 job 全停在 setup:dependencies):
// 上游 2026-12-15T21:16Z 新發 GHSA-rfgr-cjwv-66j6(semver 範圍解析 ReDoS,moderate,CVSS 6.2 AV:L/A:H;7.x 修在 7.8.6,另有 <5.7.3、
// >=6.0.0 <6.3.2 兩段;registry source 1253088)。只打到 npm 11.19.0 內建的那一份(node_modules/npm/node_modules/semver 7.8.5);
// 專案自己樹上的 semver 是 7.8.6 與 6.3.2,不受影響。修補層多換一個套件不可行(下游 package.json 要多一個別名、升級交易不改
// devDependencies,同 glob 那段與 BL-129 的理由);npm 11.21.3 / 12.2.3 內建 7.8.6,換治理版 npm 另排待辦 —— 下游最早在 167 → 168
// 才換 npm,所以 167 出貨的閘仍要能判 11.19.0 內建的 7.8.5。判法照 tar 的逐則認列(assertRemediatedFinding 的 semver 分支):
//   1. 節點只准 npm 內建那一份、isDirect false、effects 不出 npm 內建封閉集合;根樹的 semver 帶這則 = 專案自己的相依受影響 → 擋(只能真升版)。
//   2. 每一則 via 都必須是 semver 的通報物件(字串 = 經由別的套件,不該出現在 semver 這筆),並在 SEMVER_ADVISORY_DISPOSITIONS 裡
//      (judgeAdvisoryDisposition,url / 嚴重度 / 範圍逐字;disposition 同 tar 兩類)。不在清單的新的一則一律擋:先照證據檔的方法逐則實跑,再決定放哪一類。
//      (0.1.0-beta.168 起「新的一則一律擋」只限設計系統自己與發版閘;已發布版本的使用端 setup 對本版沒認列、整筆關在治理用 npm 樹、
//      非 critical 的新一則只提醒;已認列那一則的嚴重度或範圍改變,使用端也照擋 —— 決定見本檔 CONSUMER_RELEASE_VULNERABILITY_POLICY 上方註解。)
//   3. finding.severity = via 裡最高的嚴重度;finding.range 不可是空字串(空字串 = npm 沒拿到 packument、算不出範圍,是量具失效,見 npm 分支)。
// 曝險(逐則實跑,governance/planning/2026-12-16-semver-advisory-evidence.md):打得到 —— 第三方套件作者寫在自己 package.json 的相依範圍 / engines,
// 經鎖檔或 registry packument 不設長度上限地進 7.8.5 的範圍解析(npm ci / install / audit signatures / audit 都會解;pack / publish 不讀樹,打不到)。
// 4 萬字的範圍解析一次約 5 秒(7.8.6 上 0.07 秒),平方成長、只吃 CPU,不寫檔、不執行程式;步驟逾時即 fail closed。
// 所以是 accepted-risk:userQuote 只能由 user 給(協調者轉問),空著 = 照設計擋在 awaiting-user-decision。user 2026-12-16 同意(原話與提案全文見該列)。
// 建議到期 2027-01-06:換 npm 排 0.1.0-beta.168(近幾版間隔 2–6 天,估 12-23 前發布),下游的 168 升級 PR 再留約兩週;
// 刻意不與 tar 那幾列同一天(2027-01-13),免得到期擠在同一天一起卡住發版(目標缺口 G-15)。
const SEMVER_BUNDLED_NODE = 'node_modules/npm/node_modules/semver'
export const SEMVER_ADVISORY_DISPOSITIONS = Object.freeze([
  Object.freeze({ source: 1253088, url: 'https://github.com/advisories/GHSA-rfgr-cjwv-66j6', severity: 'moderate', range: '>=7.0.0 <7.8.6', disposition: 'accepted-risk', expiresOn: '2027-01-06', userQuote: '同意',
    quoteSource: '2026-12-16 DS 0.1.0-beta.167 session(ad1ba21e);回覆協調者提案「我建議：在安裝依賴的供應鏈檢查裡，限期接受 npm 11.19.0 內建那一份 semver 7.8.5 的 GHSA-rfgr-cjwv-66j6(範圍字串超長時吃 CPU 的阻斷服務，不寫檔、不執行程式),到 2027-01-06 為止。只放行這一份、這一則；我們自己的 semver 出現這則、嚴重度或範圍改變、或出現新的一則，都照擋。0.1.0-beta.168 把治理用的 npm 換成內建修正版之後，移除這一筆；到期前沒換好，檢查會自動擋。」(scope legal-account-organization-business-decision);實跑證據 governance/planning/2026-12-16-semver-advisory-evidence.md',
    mechanism: '範圍字串裡一長串 v / = 讓 COMPARATORTRIM 正則平方回溯(npm 11.19.0 內建 7.8.5;第三方 package.json 的相依範圍 / engines 經鎖檔或 packument 進解析,沒有長度上限)',
    evidence: 'governance/planning/2026-12-16-semver-advisory-evidence.md「逐則實跑」' }),
])

/** 純函式:一則 semver 通報的判定(today = 'YYYY-MM-DD',呼叫端由「現在」算)。回 null = 通過,否則回擋下的理由。 */
export function judgeSemverAdvisory(via, { today, dispositions = SEMVER_ADVISORY_DISPOSITIONS } = {}) {
  if (!via || typeof via !== 'object') return `indirect-via:${String(via)}`
  const url = typeof via.url === 'string' ? via.url : `source:${via.source}`
  if (via.name !== 'semver' || via.dependency !== 'semver' || typeof via.range !== 'string' || !via.range.trim()) return `malformed:${url}`
  // 嚴重度與通報範圍逐字比(user 2026-12-16 同意的提案「嚴重度或範圍改變…都照擋」):上游改了 = 曝險前提變了,要重新逐則實跑再決定。
  return judgeAdvisoryDisposition(via, url, { today, dispositions })
}

// 本版逐則認列過、整組逐字比對的 npm 內建套件通報(原本寫在 assertRemediatedFinding 各分支裡;2026-12-16 rec 包搬到這一張表,值不變),
// 讓消費端政策判得出「已認列的通報被改了」(releaseTriagedAdvisoryRows)。
const NPM_BUNDLED_EXACT_ADVISORY_SETS = Object.freeze({
  'ip-address': Object.freeze([
    Object.freeze({ source: 1130722, range: '<=10.3.0', url: 'https://github.com/advisories/GHSA-mwp4-54f8-5fhr', severity: 'high' }),
    Object.freeze({ source: 1130723, range: '>=10.1.1 <=10.2.1', url: 'https://github.com/advisories/GHSA-4xrf-jv44-h6hh', severity: 'moderate' }),
    Object.freeze({ source: 1130724, range: '>=10.1.1 <=10.2.0', url: 'https://github.com/advisories/GHSA-22jq-vg5j-6vgg', severity: 'moderate' }),
    Object.freeze({ source: 1239948, range: '<=10.5.0', url: 'https://github.com/advisories/GHSA-rpw4-54j3-4h4q', severity: 'moderate' }),
    Object.freeze({ source: 1239949, range: '>=10.2.0 <=10.5.0', url: 'https://github.com/advisories/GHSA-2vr4-cq9g-pvrc', severity: 'moderate' }),
    Object.freeze({ source: 1240097, range: '<=10.7.0', url: 'https://github.com/advisories/GHSA-j6r3-76f7-8jcv', severity: 'moderate' }),
    Object.freeze({ source: 1240098, range: '<=10.7.0', url: 'https://github.com/advisories/GHSA-h3mg-xc3c-68pw', severity: 'moderate' }),
    Object.freeze({ source: 1242883, range: '<=10.7.3', url: 'https://github.com/advisories/GHSA-rxp7-6hxx-x8q5', severity: 'moderate' }),
  ]),
  'undici': Object.freeze([
    Object.freeze({ source: 1130716, range: '<6.28.0', url: 'https://github.com/advisories/GHSA-8xcm-r25x-g524', severity: 'moderate' }),
    Object.freeze({ source: 1130727, range: '<6.28.0', url: 'https://github.com/advisories/GHSA-m8rv-5g2x-5cg5', severity: 'moderate' }),
    Object.freeze({ source: 1130732, range: '<6.28.0', url: 'https://github.com/advisories/GHSA-v3r7-h72x-cjcm', severity: 'moderate' }),
    Object.freeze({ source: 1239934, range: '>=6.25.0 <6.28.1', url: 'https://github.com/advisories/GHSA-3wwx-pv8p-q78v', severity: 'moderate' }),
    Object.freeze({ source: 1240039, range: '<6.28.1', url: 'https://github.com/advisories/GHSA-r53p-7pc4-xj5r', severity: 'low' }),
    Object.freeze({ source: 1240042, range: '>=6.7.0 <6.28.1', url: 'https://github.com/advisories/GHSA-rfgv-xxqx-mfg5', severity: 'high' }),
    Object.freeze({ source: 1243079, range: '>=6.5.0 <6.29.1', url: 'https://github.com/advisories/GHSA-4qv8-2p9j-2685', severity: 'moderate' }),
    Object.freeze({ source: 1243114, range: '>=6.23.0 <6.29.1', url: 'https://github.com/advisories/GHSA-xjj6-f33q-929c', severity: 'high' }),
    Object.freeze({ source: 1243476, range: '>=4.0.0 <6.29.1', url: 'https://github.com/advisories/GHSA-2m5v-pch6-74hx', severity: 'high' }),
    Object.freeze({ source: 1243479, range: '>=4.2.1 <6.29.1', url: 'https://github.com/advisories/GHSA-qrxm-fqhp-jwvm', severity: 'high' }),
    Object.freeze({ source: 1243482, range: '>=5.15.0 <6.29.1', url: 'https://github.com/advisories/GHSA-9fm3-97px-rjf6', severity: 'moderate' }),
  ]),
  'http-cache-semantics': Object.freeze([
    Object.freeze({ source: 1240991, range: '<=4.2.0', url: 'https://github.com/advisories/GHSA-ch52-4w7c-c8xp', severity: 'high' }),
  ]),
  'postcss-selector-parser': Object.freeze([
    Object.freeze({ source: 1243380, range: '>=7.0.0 <7.1.6', url: 'https://github.com/advisories/GHSA-rj75-hqrm-r3gf', severity: 'moderate' }),
  ]),
  'minimatch': Object.freeze([
    Object.freeze({ source: 1244623, range: '>=7.0.0 <11.0.1', url: 'https://github.com/advisories/GHSA-g3hv-75wg-m249', severity: 'moderate' }),
    Object.freeze({ source: 1251034, range: '>=7.4.0 <=11.0.7', url: 'https://github.com/advisories/GHSA-c859-jr93-m5j4', severity: 'moderate' }),
  ]),
  'glob': Object.freeze([
    Object.freeze({ source: 1250742, range: '>=9.0.0 <13.0.7', url: 'https://github.com/advisories/GHSA-3g3m-2fjr-6pw4', severity: 'moderate' }),
    Object.freeze({ source: 1250818, range: '>=13.0.5 <=14.0.5', url: 'https://github.com/advisories/GHSA-qxr8-q827-836c', severity: 'moderate' }),
  ]),
})

/** 純函式:本版逐則認列過的通報列(url / severity / range,加上只供指名的 source)。消費端政策用它分「新的一則」與「已認列的被改了」。 */
export function releaseTriagedAdvisoryRows({
  tarAdvisoryDispositions = TAR_ADVISORY_DISPOSITIONS,
  tarHistoricalAdvisoryDispositions = TAR_HISTORICAL_OVERLAY_ADVISORY_DISPOSITIONS,
  semverAdvisoryDispositions = SEMVER_ADVISORY_DISPOSITIONS,
} = {}) {
  return Object.freeze([
    ...tarAdvisoryDispositions,
    ...Object.values(tarHistoricalAdvisoryDispositions || {}).flat(),
    ...semverAdvisoryDispositions,
    ...VERIFIED_BRACE_EXPANSION_AUDIT_PREIMAGES.flatMap((preimage) => preimage.advisories),
    ...Object.values(NPM_BUNDLED_EXACT_ADVISORY_SETS).flat(),
  ])
}

/**
 * 純函式:一則通報對本版認列表的判定 —— 'new' = 本版沒認列(url 與 source 都不在表上);'known' = 與某一列內容相同
 *(sameAdvisoryContent);'changed' = 同一則(url 或 source 相同)但嚴重度、範圍或網址不同。只換了 npm 內部紀錄號 = 'known'。
 */
export function classifyAdvisoryAgainstRelease(via, rows) {
  const related = rows.filter((row) => row.url === via?.url || row.source === via?.source)
  if (!related.length) return 'new'
  return related.some((row) => sameAdvisoryContent(via, row)) ? 'known' : 'changed'
}

function matchesVerifiedBraceExpansionAuditPreimage(finding) {
  return VERIFIED_BRACE_EXPANSION_AUDIT_PREIMAGES.some((preimage) => (
    matchesTriagedAdvisories(finding, 'brace-expansion', preimage.advisories, preimage.findingRange)
  ))
}

// 2026-11-05:上游 2026-10-30T23:09Z 發 GHSA-g3hv-75wg-m249(minimatch,moderate,>=7.0.0 <11.0.1)與
// GHSA-3g3m-2fjr-6pw4(glob,moderate,>=9.0.0 <=14.0.1),修正只在新大版(minimatch 11.0.1 / glob 14.0.2)。
// 專案自己樹上的 minimatch 10.2.5 / glob 13.0.6 已用 package.json overrides 真升到 11.0.4 / 14.0.3(不認列;2026-12-01 再升 11.0.9 / 14.0.6,見下段)。
// 剩下的是 npm 11.19.0 **內建**的那兩份:npm 最新 11.21.2 / 12.2.2(2026-11-04)仍宣告 minimatch ^10.2.5、glob ^13.0.6,
// 沒有任何 npm release 帶修正版;修補層換成 minimatch 11 會讓 npm 自己的 glob 13 壞掉(11 拿掉 makeRe / regexp / AST,
// glob 13 的 Pattern 依賴它們),所以只能逐字認列。曝險:minimatch 那則要「攻擊者能提供 glob 樣式」且 optimizationLevel >= 2;
// npm 內用到樣式的是 map-workspaces(我們自己 package.json 的 workspaces)、ignore-walk / npm-packlist(我們自己套件的
// files / .npmignore,只在 pack / publish 我們自己的套件時跑)、@tufjs/models(sigstore TUF 已簽章中繼資料的委派路徑),
// 沒有外部可控的樣式;glob 那則只影響「靠 AbortSignal 限制走訪成本」的呼叫者,npm 內沒有人這樣用。dev-only CLI,不進產品。
// 這兩則讓 npm 內 29 個套件變成「只因它們而受影響」的 metavulnerability(自己沒有任何 advisory,via 全是名字;2026-12-01 縮成 16 個,見下段)。
// 要保證的性質不是那 29 條 range 字串(registry 依各套件版本清單算出,上游一發版就變,M37),而是:
// (1) 只存在於 npm 內建的那一份節點;(2) 沒有自己的 advisory;(3) via 只指向本清單或兩個根(minimatch / glob),
// 而且那些名字真的在同一份報告裡、各自也通過認列;(4) effects 不離開 npm 的內建樹。名字清單逐字釘(npm 是 exact 11.19.0,
// 內部相依圖不會自己變),多一個、少一個節點、帶自己的 advisory、via 指到清單外 —— 一律 fail closed。
//
// 2026-12-01(DS PR #185 run 46568359649 的 36 個 job 與 workspace 0.1.0-beta.157 setup:all 全紅在 glob 這一筆):
// 上游兩次改動,GitHub advisory API 與 registry bulk 端點讀回:
//   ① 2026-11-30T15:53Z 改 GHSA-3g3m-2fjr-6pw4:拆成兩段 —— >=9.0.0 <13.0.7(修在 13.0.7,registry source 1250742)與
//      >=14.0.0 <=14.0.1(修在 14.0.2,source 1250743;不含 13.0.6,所以不進這筆 via)。舊的 1244013 / <=14.0.1 一段不再供應。
//   ② 2026-12-01T01:39Z 新發 GHSA-qxr8-q827-836c(glob 的 `ignore` 樣式沒帶 braceExpandMax,moderate,>=13.0.5 <=14.0.5,
//      **只修在 14.0.6**,source 1250818)。它同時打到專案自己樹上的 glob 14.0.3 → 根樹那份真升:overrides glob 14.0.3 → 14.0.6、
//      minimatch 11.0.4 → 11.0.9(glob 14.0.6 要 ^11.0.5;兩者都是發布滿兩週、已含修正的版本),不認列。
// npm 內建那份仍是 13.0.6。為何不用修補層換成 13.0.7:13 線沒有任何版本修 ②(13.0.7 仍在 >=13.0.5 範圍,glob 的 v13-legacy 就是 13.0.7),
// 換成 13.0.7 也拿不掉這筆;換 14.0.6 要 minimatch ^11 / path-scurry ^3,npm 11.19.0 內建的是 10.2.5 / 2.0.2,而 minimatch 11 會讓
// npm 其餘用 minimatch 的內建套件壞掉(上段);修補層多一個 slot 也要 consumer 的 package.json 多一個 alias,升級交易不改 consumer 的
// devDependencies(sync-all 只改 DS 版號),等於把正在等 158 解鎖的 workspace 再鎖一次。所以照舊逐字認列,只認 npm 內建那一份。
// 曝險:① 只影響「靠 AbortSignal 限制走訪成本」的呼叫者,npm 內沒有人這樣用;② 要「攻擊者能提供 ignore 樣式」,npm 內用 glob 的
// map-workspaces(我們自己 package.json 的 workspaces)、cacache(固定樣式)、@npmcli/package-json(我們自己套件的 directories)都沒有
// 外部可控的 ignore 樣式,而且內建的 minimatch 10.2.5 本來就沒有 braceExpandMax(它的放大另由 GHSA-g3hv 那則認列)。
// 這兩則之後只經 minimatch / glob 受影響的內建套件從 29 個縮成 16 個(registry 依新的版本範圍重算;cacache、make-fetch-happen、
// npm-registry-fetch 那一串不再受影響),npm 那筆的 via 從 26 個名字縮成 14 個。兩份清單照 2026-12-01 以治理版 npm 11.19.0 對本 commit
// 鎖檔實跑的報告逐字釘(本機 `npm audit --json --package-lock-only`,與 11-27 已比對過的 CI 形狀同一個讀法)。
const NPM_BUNDLED_GLOB_ADVISORY_ROOTS = Object.freeze(['glob', 'minimatch'])
const NPM_BUNDLED_GLOB_ADVISORY_CLOSURE = Object.freeze([
  '@npmcli/arborist', '@npmcli/config', '@npmcli/map-workspaces', '@npmcli/metavuln-calculator',
  '@sigstore/tuf', '@tufjs/models', 'ignore-walk', 'libnpmdiff', 'libnpmexec', 'libnpmfund',
  'libnpmpack', 'libnpmpublish', 'npm-packlist', 'pacote', 'sigstore', 'tuf-js',
])
// npm 那筆 metavulnerability 在這兩則之後的 via(npm 的直接相依裡受影響的那些)= tar + 上面兩個根 + 清單中 npm 直接依賴的 11 個。
const NPM_METAVULNERABILITY_VIA_WITH_GLOB_CLOSURE = Object.freeze([
  '@npmcli/arborist', '@npmcli/config', '@npmcli/map-workspaces', '@npmcli/metavuln-calculator',
  '@sigstore/tuf', 'glob', 'libnpmdiff', 'libnpmexec', 'libnpmfund', 'libnpmpack', 'libnpmpublish',
  'minimatch', 'pacote', 'tar',
])
// 2026-12-16 semver 根(GHSA-rfgr-cjwv-66j6,說明在 SEMVER_ADVISORY_DISPOSITIONS 上方):npm 自己 bundle semver,registry 算 metavulnerability 時
// 對 bundle 進來的相依只看範圍有沒有交集,所以 npm 那筆的 via 多一個 'semver';其餘內建套件宣告的 semver 範圍都容得下已修的 7.8.6,不算受影響。
// 以治理版 npm 11.19.0、全新快取、正式 argv 對本 commit 鎖檔實跑(證據檔「CI 形狀」):25 筆、semver 那筆 effects 只有 npm、npm 那筆 via = 上面 14 個 + semver、
// range `*`(與 CI 那一句的嚴重度、range、前 6 個名字相同)。semver 根只在同一份報告裡有 semver 那筆時才算進 via(那一筆另由 semver 分支逐則判):
// 上游 12-15T21:16Z 之前、或換成內建 semver ≥ 7.8.6 的 npm 之後,報告沒有 semver 那筆,npm 的 via 就是上面 14 個名字。
const NPM_BUNDLED_SEMVER_ADVISORY_ROOTS = Object.freeze(['semver'])
// 形狀 (B) 的 via = 上面 14 個 + 報告裡出現的 semver 根;形狀 (C) = (B) 拿掉 tar(見 npm 分支 2026-11-27 說明)。由同一份清單推導,不另抄名單。
function npmMetavulnerabilityViaWithBundledRoots(findings, { lockedFixedTar = false } = {}) {
  const via = [
    ...NPM_METAVULNERABILITY_VIA_WITH_GLOB_CLOSURE,
    ...NPM_BUNDLED_SEMVER_ADVISORY_ROOTS.filter((root) => Object.hasOwn(findings, root)),
  ]
  return lockedFixedTar ? via.filter((name) => name !== 'tar') : via
}

function sameNameSet(value, expected) {
  return Array.isArray(value)
    && value.every((entry) => typeof entry === 'string')
    && value.length === expected.length
    && [...value].sort().every((entry, index) => entry === [...expected].sort()[index])
}

function isBundledGlobClosureName(name) {
  return NPM_BUNDLED_GLOB_ADVISORY_CLOSURE.includes(name) || NPM_BUNDLED_GLOB_ADVISORY_ROOTS.includes(name)
}

// via 裡的 advisory 物件逐字比,名字(metavulnerability 指標)另比;兩者都要剛好。
function matchesAdvisoriesAndNameVia(finding, name, advisories, nameVia, fullRange) {
  if (!Array.isArray(finding.via)) return false
  const objects = finding.via.filter((entry) => typeof entry !== 'string')
  const names = finding.via.filter((entry) => typeof entry === 'string')
  return matchesTriagedAdvisories({ via: objects, range: finding.range }, name, advisories, fullRange) && sameNameSet(names, nameVia)
}

function effectsStayInsideBundledGlobClosure(finding) {
  return Array.isArray(finding.effects)
    && finding.effects.every((effect) => effect === 'npm' || isBundledGlobClosureName(effect))
}

// 帶出實際形狀(2026-09-04 立、2026-09-23 擴到每一個分支):只印名字的話,判斷「該修版本、該擴 overlay、
// 還是誤報」需要在本機重建一次同樣的樹才看得到 range 與路徑,而 CI 與本機的樹常常不一樣(fast-uri 就是這樣:
// 同一個 commit,`Verify` 5 筆、authority candidate 6 筆,多的那筆只有 CI 看得到)。2026-09-22 再一次:npm 那筆
// 的 range 字串因上游發版而變,閘只印「differs from the verified tar overlay closure」,本機系統 npm 的 audit
// 對這幾筆回的 range 是空字串,整個新字串只有 closed 安裝才看得到。這些欄位是版本範圍與 node_modules 路徑,不含憑證。
function describeFindingShape(finding) {
  return [
    `severity=${finding.severity}`,
    `range=${String(finding.range).slice(0, 120)}`,
    `nodes=${(Array.isArray(finding.nodes) ? finding.nodes : []).slice(0, 4).join('|') || '<none>'}`,
    `effects=${(Array.isArray(finding.effects) ? finding.effects : []).slice(0, 6).join('|') || '<none>'}`,
    `via=${(Array.isArray(finding.via) ? finding.via : []).map((v) => (typeof v === 'string' ? v : v?.url)).filter(Boolean).slice(0, 6).join('|') || '<none>'}`,
  ].join(' ')
}

// 2026-09-23:npm 那筆 metavulnerability 的 range 是 registry 依 npm 的**版本清單**算出來的,上游每發一個版本,
// 字串就變 —— 12.1.0 於 17:11Z 發布(帶修好的 tar),尾巴從 `>=12.0.0-pre.0.0` 變成 `12.0.0-pre.0.0 - 12.0.2`,
// 17:16Z 起 main 與每一支 PR 的 CI 全紅,直到有人重釘。整條字串是「當下剛好成立的觀察量」(M37),要保證的
// 性質只有三件:(1) 我們治理的 exact npm 仍被列為受影響(所以 overlay 必要);(2) 它的下一個 patch 不在範圍內
//(修好的 npm 存在,升級路徑仍成立);(3) 只經 tar 受影響(via)。下面直接驗這三件,不再釘與我們無關的 12.x 尾巴。
// 只接受 npm 產生 metavuln range 時會用到的子句形狀(`<=X` `<X` `>=X` `>X` `=X` `X` `A - B` `*`,子句間以 `||`
// 相接,子句內以空白相接),其他形狀一律 fail closed —— 這不是通用 semver,是這一筆稽核用得到的最小子集。
const GOVERNED_VERSION_PATTERN = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/
const GOVERNED_COMPARATOR_PATTERN = /^(<=|>=|<|>|=)?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/

export function parseGovernedVersion(text) {
  const match = GOVERNED_VERSION_PATTERN.exec(String(text).trim())
  invariant(match, `unsupported version in npm audit range:${String(text).slice(0, 40)}`)
  return {
    core: [Number(match[1]), Number(match[2]), Number(match[3])],
    prerelease: match[4] === undefined ? null : match[4].split('.'),
  }
}

function comparePrereleaseIdentifiers(left, right) {
  const length = Math.max(left.length, right.length)
  for (let index = 0; index < length; index += 1) {
    if (left[index] === undefined) return -1
    if (right[index] === undefined) return 1
    const leftNumeric = /^\d+$/.test(left[index])
    const rightNumeric = /^\d+$/.test(right[index])
    if (leftNumeric && rightNumeric) {
      const delta = Number(left[index]) - Number(right[index])
      if (delta !== 0) return delta < 0 ? -1 : 1
    } else if (leftNumeric !== rightNumeric) {
      return leftNumeric ? -1 : 1
    } else if (left[index] !== right[index]) {
      return left[index] < right[index] ? -1 : 1
    }
  }
  return 0
}

export function compareGovernedVersions(leftText, rightText) {
  const left = parseGovernedVersion(leftText)
  const right = parseGovernedVersion(rightText)
  for (let index = 0; index < 3; index += 1) {
    if (left.core[index] !== right.core[index]) return left.core[index] < right.core[index] ? -1 : 1
  }
  if (left.prerelease === null && right.prerelease === null) return 0
  if (left.prerelease === null) return 1
  if (right.prerelease === null) return -1
  return comparePrereleaseIdentifiers(left.prerelease, right.prerelease)
}

function comparatorCovers(comparator, version) {
  const match = GOVERNED_COMPARATOR_PATTERN.exec(comparator)
  invariant(match, `unsupported comparator in npm audit range:${comparator.slice(0, 40)}`)
  const delta = compareGovernedVersions(version, match[2])
  switch (match[1] ?? '=') {
    case '<=': return delta <= 0
    case '<': return delta < 0
    case '>=': return delta >= 0
    case '>': return delta > 0
    default: return delta === 0
  }
}

export function metavulnerabilityRangeCovers(range, version) {
  invariant(typeof range === 'string' && range.trim().length > 0, 'npm audit range must be a non-empty string')
  return range.split('||').some((clause) => {
    const text = clause.trim()
    if (text === '*') return true
    const hyphen = /^(\S+)\s+-\s+(\S+)$/.exec(text)
    const comparators = hyphen ? [`>=${hyphen[1]}`, `<=${hyphen[2]}`] : text.split(/\s+/)
    return comparators.every((comparator) => comparatorCovers(comparator, version))
  })
}

export function nextPatchVersion(text) {
  const { core } = parseGovernedVersion(text)
  return `${core[0]}.${core[1]}.${core[2] + 1}`
}

function assertRemediatedFinding(name, finding, findings = {}, context = {}) {
  invariant(finding && typeof finding === 'object' && !Array.isArray(finding), `npm audit finding is malformed:${name}`)
  invariant(finding.name === name, `npm audit finding identity drifted:${name}`)
  const shape = describeFindingShape(finding)
  if (name === 'brace-expansion') {
    invariant(
      finding.severity === 'high'
        && finding.isDirect === false
        && exactArray(finding.nodes, ['node_modules/npm/node_modules/brace-expansion'])
        && Array.isArray(finding.effects)
        && finding.effects.length <= 1
        && finding.effects.every((effect) => effect === 'minimatch')
        && matchesVerifiedBraceExpansionAuditPreimage(finding),
      `npm audit brace-expansion finding differs from the exact remediated bundled preimage(${shape})`,
    )
    return
  }
  if (name === 'ip-address') {
    // Bundled inside npm 11.19.0 and NOT yet overlaid — unlike brace-expansion/tar, the disk copy
    // is still the vulnerable version. Acknowledged in exact shape only because no 11.x npm ships a
    // fix and the overlay machinery has no third slot yet; the fixed 10.4.0 exists, and extending
    // the overlay (or moving to npm 12) is tracked in the cloud-compat baton as the next branch.
    // DoS-class parsing advisories in dev-only npm CLI internals; nothing ships to production from
    // this tree. Any drift — a sixth advisory, a new node, a severity change — fails closed here.
    // 2026-09-29(待辦總帳 OE15):上游 2026-09-28 又發兩則 moderate(GHSA-rpw4-54j3-4h4q `Address6.isLinkLocal()`
    // 誤認 fe80::/64、GHSA-2vr4-cq9g-pvrc 沒有分類器認得 NAT64 64:ff9b::/96;都修在 10.5.1),finding.range 隨之
    // 從 <=10.3.0 變成 <=10.5.0、via 從 3 則變 5 則 —— 這道 exact-shape 認列當場把 CI 每個 job 都擋在
    // 「Install locked dependencies once」(這正是 OE6「新弱點通報會卡住所有 PR」的形狀)。bundled 的仍是 10.2.0、
    // npm 11.x 仍沒有帶 10.5.1 的版本,曝險與 08-03 那三則同類(dev-only CLI 內部的位址解析),所以只把新形狀認列進來;
    // 註:consumer 的同步永遠跑自己 protected main 上的這份腳本,新認列要靠受管檔案更新才會抵達 consumer。
    // 2026-09-30:上游 2026-09-29T23:46Z 再發兩則 moderate(GHSA-j6r3-76f7-8jcv isInSubnet 跨位址族比較、
    // GHSA-h3mg-xc3c-68pw Address6 解析診斷字串無長度上限;都修在 10.7.1),range 從 <=10.5.0 變 <=10.7.0、
    // via 從 5 則變 7 則。bundled 仍是 10.2.0、npm 11.x 仍無帶修正版的 release、修補層沒有這個 slot,
    // 曝險同類(dev-only CLI 內部的位址解析),照同一套只認列新形狀;舊的 5 則形狀由對照組判漂移。
    // 2026-10-27:上游 2026-10-22T16:19Z 再發 GHSA-rxp7-6hxx-x8q5(moderate,Address6 比對 zone identifier 是平方時間,
    // <=10.7.3,修在 10.7.4),range 從 <=10.7.0 變 <=10.7.3、via 從 7 則變 8 則 —— PR #169 的 CI(10-22 之後每一輪)會死在
    // 「Install locked dependencies once」。bundled 仍是 10.2.0;npm 最新的 11.21.1 / 12.2.1 內建 10.7.2,仍在範圍。
    // npm 內唯一用到 ip-address 的是 socks(@npmcli/agent 的 proxy.js 只在設定 socks 代理時才走到);本檔的 npm 執行
    // 只會帶到 http: / https: 的代理(2026-11-26 起轉送不帶帳密的 HTTPS_PROXY,scheme 不是 http(s) 一律剝除,
    // 見 verified-exact-npm-runtime.mjs「代理轉送」;user/global npmrc 只寫 registry 等四行),socks 走不到。照舊只認列新形狀。
    invariant(
      finding.severity === 'high'
        && finding.isDirect === false
        && exactArray(finding.nodes, ['node_modules/npm/node_modules/ip-address'])
        && exactArray(finding.effects, [])
        && matchesTriagedAdvisories(finding, 'ip-address', NPM_BUNDLED_EXACT_ADVISORY_SETS['ip-address'], '<=10.7.3'),
      `npm audit ip-address finding differs from the acknowledged bundled preimage(${shape})`,
    )
    return
  }
  if (name === 'undici') {
    // Same situation as ip-address: bundled in npm 11.19.0, no overlay slot yet, fixed 6.28.0
    // exists. Tracked in the cloud-compat baton; exact-shape acknowledgment, drift fails closed.
    // 2026-09-29(待辦總帳 OE15):上游 2026-09-28 再發 GHSA-3wwx-pv8p-q78v(moderate,DoS via unhandled error,
    // >=6.25.0 <6.28.1,修在 6.28.1),finding.range 從 <=6.27.0 變 <=6.28.0、via 從 3 則變 4 則 —— 與 ip-address 同一天
    // 同一種形狀,同樣只把新形狀認列進來(bundled 的 undici 仍是舊版、npm 11.x 沒有帶修正版的 release)。
    // 2026-09-30:上游 2026-09-29T18:21Z 又發兩則(GHSA-rfgv-xxqx-mfg5 **high**,DoS via unrequested WebSocket
    // subprotocol,>=6.7.0 <6.28.1;GHSA-r53p-7pc4-xj5r low,downstream response splitting via retry interceptor,
    // <6.28.1;都修在 6.28.1),finding.severity 隨之從 moderate 變 high、via 從 4 則變 6 則,range 不變 ——
    // #167 合併進 main 的那一輪(2eb5b433)16 個 job 全死在「Install locked dependencies once」,發布被 fail closed 擋下。
    // 曝險不變:bundled 6.27.0 只被 npm CLI 內部用、不進產品;仍只認列 exact shape,下一則再發照樣紅。
    // 根治(換到帶 undici ≥6.28.1 / ip-address ≥10.5.1 的 npm runtime,或給 overlay 加第三、四個 slot)在 cloud-compat baton。
    // 2026-10-06 同類再加兩筆(http-cache-semantics、postcss-selector-parser,見下方兩段),處置同 OE15:認列即緩解。
    // 2026-10-27:上游 2026-10-23T22:13Z / 22:14Z 再發兩則(GHSA-4qv8-2p9j-2685 moderate,EventSource 解析器記憶體無上限,
    // >=6.5.0 <6.29.1;GHSA-xjj6-f33q-929c **high**,過多 content-encoding 觸發未處理錯誤,>=6.23.0 <6.29.1;都修在 6.29.1),
    // range 從 <=6.28.0 變 <=6.29.0、via 從 6 則變 8 則,severity 仍 high。bundled 仍是 6.27.0;npm 最新的 11.21.1 / 12.2.1
    // 內建 6.29.0,仍在範圍。npm 內唯一 require('undici') 的是 node-gyp/lib/download.js(編原生模組時下載 Node 標頭檔),
    // 而我們的 npm 一律 ignore-scripts=true(.npmrc + 隔離 npmrc + NPM_CONFIG_IGNORE_SCRIPTS),node-gyp 不會被叫起。
    // (同日查:npm 11.21.1 / 12.2.1 內建的 http-cache-semantics 4.3.0、postcss-selector-parser 7.1.6、tar 7.5.22、
    //   brace-expansion 5.0.12 都已在修正版 —— 換 runtime 可一次清掉那四筆;undici / ip-address 兩筆仍要等上游 npm。)
    // 2026-10-28:上游 2026-10-27T19:02Z 一次再發三則(GHSA-9fm3-97px-rjf6 moderate,WebSocket 客戶端自動回 PONG 不理背壓、
    // 記憶體無上限,>=5.15.0 <6.29.1;GHSA-qrxm-fqhp-jwvm **high**,TLS 1.2 重新協商換成不符主機名的憑證時 assert 讓程序崩潰,
    // >=4.2.1 <6.29.1;GHSA-2m5v-pch6-74hx **high**,Agent 用 JSON 深拷貝選項、丟掉 tls.checkServerIdentity 回呼,>=4.0.0 <6.29.1;
    // 都修在 6.29.1),range 仍 <=6.29.0、via 從 8 則變 11 則、severity 仍 high —— PR #169 82490733 那一輪 CI 每個 job 都死在
    // 「Install locked dependencies once」(7c9a2a88 那輪 08:49Z 還綠)。bundled 仍是 6.27.0;npm 內唯一 require('undici') 的仍只有
    // node-gyp/lib/download.js,我們的 npm 一律 ignore-scripts=true,node-gyp 不會被叫起 —— 三則都要 undici 真的發出連線(Agent / TLS /
    // WebSocket)才觸發,曝險與前幾則同類;照舊只認列新形狀,10-27 的八則形狀由對照組判漂移。
    invariant(
      finding.severity === 'high'
        && finding.isDirect === false
        && exactArray(finding.nodes, ['node_modules/npm/node_modules/undici'])
        && exactArray(finding.effects, [])
        && matchesTriagedAdvisories(finding, 'undici', NPM_BUNDLED_EXACT_ADVISORY_SETS['undici'], '<=6.29.0'),
      `npm audit undici finding differs from the acknowledged bundled preimage(${shape})`,
    )
    return
  }
  if (name === 'http-cache-semantics') {
    // 2026-10-06 認列(PR #169 head 849d8667 每個 job 紅在「Install locked dependencies once」;10-01 的 7065fd49 那輪還綠):
    // GHSA-ch52-4w7c-c8xp(high,<=4.2.0,max-stale 讓**共用快取**把別的使用者被刻意歸零的回應交出去)。與 ip-address / undici
    // 同一種處境:只存在於 npm 11.19.0 內建的 4.2.0;npm 最新的 11.21.0 與 12.2.0 內建的仍是 4.2.0;修補層沒有這個 slot。
    // 曝險:npm 只經 make-fetch-happen 用它管自己的本機快取,而 make-fetch-happen 以 `shared: false`(私有快取)建 policy
    //(npm/node_modules/make-fetch-happen/lib/cache/policy.js);我們的 npm 執行不帶任何憑證(憑證變數全剝除、always-auth=false),
    // CI 每個 job 都是全新 HOME —— 不存在「別的使用者的回應」可被交出。dev-only CLI 內部,不進產品。
    // 只認列 exact shape(一則、<=4.2.0、只在 npm 內建的那一份節點);再多一則、換節點、換範圍都 fail closed。
    invariant(
      finding.severity === 'high'
        && finding.isDirect === false
        && exactArray(finding.nodes, ['node_modules/npm/node_modules/http-cache-semantics'])
        && exactArray(finding.effects, [])
        && matchesTriagedAdvisories(finding, 'http-cache-semantics', NPM_BUNDLED_EXACT_ADVISORY_SETS['http-cache-semantics'], '<=4.2.0'),
      `npm audit http-cache-semantics finding differs from the acknowledged bundled preimage(${shape})`,
    )
    return
  }
  if (name === 'postcss-selector-parser') {
    // 2026-10-06(同一輪):GHSA-rj75-hqrm-r3gf(moderate,<7.1.6,扁平選擇器 `.a.a.a…` 解析是平方時間,CPU 耗盡)。
    // 只存在於 npm 11.19.0 內建的 7.1.4(修在 7.1.6;npm 最新的 11.21.0 與 12.2.0 內建的仍是 7.1.4);修補層沒有這個 slot。
    // 曝險:npm 只在 `npm query` / `npm sbom` 經 @npmcli/query 解析選擇器。我們唯一會跑到的是發版的
    // `npm sbom --workspaces --package-lock-only --sbom-format=cyclonedx`(scripts/tools/run-verified-npm.mjs 鎖死 argv),
    // 選擇器由 npm 依我們自己的 workspace 名稱在內部組出(npm/lib/commands/sbom.js #buildSelector),沒有外部輸入。
    // 通報原文明說「Ordinary build-time use on trusted sources is not affected」。dev-only CLI 內部,不進產品。
    // 只認列 exact shape;再多一則、換節點、換範圍、嚴重度改變都 fail closed。
    // 2026-10-27:上游 2026-10-26T14:07Z 改版同一則通報(加列 6.x 線 <6.1.5),registry 隨之換號 1241232 → 1243380、
    // 這一則對 7.x 的範圍改寫成 >=7.0.0 <7.1.6、finding.range 從 <7.1.6 變 7.0.0 - 7.1.5;內容與曝險不變(bundled 仍是 7.1.4)。
    // 舊形狀由對照組判漂移。
    invariant(
      finding.severity === 'moderate'
        && finding.isDirect === false
        && exactArray(finding.nodes, ['node_modules/npm/node_modules/postcss-selector-parser'])
        && exactArray(finding.effects, [])
        && matchesTriagedAdvisories(finding, 'postcss-selector-parser', NPM_BUNDLED_EXACT_ADVISORY_SETS['postcss-selector-parser'], '7.0.0 - 7.1.5'),
      `npm audit postcss-selector-parser finding differs from the acknowledged bundled preimage(${shape})`,
    )
    return
  }
  if (name === 'minimatch') {
    // 2026-11-05:見 NPM_BUNDLED_GLOB_ADVISORY_CLOSURE 上方說明。只認列 npm 內建那一份(根樹那份已真升到 11.0.10);
    // 根樹再出現 minimatch 節點(overrides 被拿掉、某個相依改釘)= 專案自己的相依又受影響 → 必紅。
    // 2026-12-05:上游 2026-12-04T21:52Z 發 GHSA-3924-r96c-gp9w(low,>=11.0.6 <=11.0.9,修正 11.0.10,registry source 1251593,
    // `__proto__` 選項污染 minimatch 共用快取)打到根樹的 11.0.9 → 這筆多出根樹節點、本分支擋下(這道閘當場抓到,不認列):
    // 根與範本 overrides 真升 11.0.10(glob 14.0.6 要 ^11.0.5)。內建 10.2.5 不在範圍,via 照舊兩則。
    // 2026-12-02:上游 2026-12-01T18:06Z 發 GHSA-c859-jr93-m5j4(minimatch,moderate,>=7.4.0 <=11.0.7,修正 11.0.8):
    // `minimatch.escape()` 的輸出比對到的比字面多或少(開頭 ! / #、跳脫的反斜線遇到大括號展開、windowsPathsNoEscape + magicalBraces)。
    // 根樹 minimatch 已是 11.0.9(package-lock.json `node_modules/minimatch`,≥ 修正版)→ 不認列;只剩 npm 11.19.0 內建的 10.2.5。
    // 曝險 = 0:這則只在呼叫 `escape()` 時成立,而 npm 內建樹裡 import minimatch / glob 的 11 支檔(npm lib 的 get-workspaces / help / help-search、
    // libnpmdiff untar、@tufjs/models role、ignore-walk、cacache util/glob、@npmcli/arborist release-age-exclude 與 query-selector-all、
    // @npmcli/package-json normalize、@npmcli/map-workspaces)一處都沒有出現 `escape` 這個字(協調者 2026-12-02 逐檔 grep,
    // 先用含 `{ escape }` 與 `minimatch.escape(` 的對照檔證明同一條 grep 抓得到)。順序 = CI 的 npm audit 回傳順序(g3hv、c859)。
    // DS PR #185 f19471fe 每個 job 在 setup:dependencies 停下的那一句:range=7.0.0 - 11.0.7、via=GHSA-g3hv|GHSA-c859。
    invariant(
      finding.severity === 'moderate'
        && finding.isDirect === false
        && exactArray(finding.nodes, ['node_modules/npm/node_modules/minimatch'])
        && matchesTriagedAdvisories(finding, 'minimatch', NPM_BUNDLED_EXACT_ADVISORY_SETS['minimatch'], '7.0.0 - 11.0.7')
        && effectsStayInsideBundledGlobClosure(finding),
      `npm audit minimatch finding differs from the acknowledged bundled preimage(${shape})`,
    )
    return
  }
  if (name === 'glob') {
    // 2026-11-05:同上;npm 內建的 glob 13.0.6 自己有通報,另外經內建 minimatch 受影響(via 多一個名字)。
    // 2026-12-01:自己的通報 = GHSA-3g3m 改版後含 13.0.6 的那一段 + 新發的 GHSA-qxr8(見常數上方說明),順序 = npm audit 回傳順序。
    // 根樹再出現 glob 節點(overrides 被拿掉、14.0.6 以下)= 專案自己的相依受影響 → nodes 不符,必紅。
    // 2026-12-05(DS 0.1.0-beta.160 pkg/b160 c3ed2c36d 的 CI 65 個 job 全停在 setup:dependencies):上游 2026-12-04T21:47Z 新發
    // GHSA-c6wh-w8c3-cv3g(glob,moderate,<=14.0.5,只修在 14.0.6,registry source 1251594):`root` / `cwd` 路徑含大括號時,
    // **絕對路徑**的 ignore 樣式被大括號展開、比對不到真路徑而被略過。根樹 glob 已是 14.0.6(不受影響);npm 11.19.0 內建的 13.0.6
    // 沒有修正版(13 線沒有,npm 最新 11.21.3 / 12.2.3 仍宣告 glob ^13.0.6,registry 讀回 2026-12-05),只能照舊逐字認列。
    // 曝險 = 0:npm 內建樹裡 import glob 的 5 支檔(npm lib 的 help / help-search、cacache util/glob、@npmcli/package-json normalize、
    // @npmcli/map-workspaces)只有 map-workspaces 帶 ignore,內容是 `**/node_modules/**` 加 workspaces 裡的否定樣式(我們的 workspaces
    // 是 packages/* / apps/*,範本是 apps/*,沒有否定樣式)—— 沒有任何絕對路徑的 ignore 樣式,通報的條件不成立;而且這份 ignore 只是
    // 省走訪,不是排除機密的安全邊界。形狀照 2026-12-05 以治理版 npm 11.19.0、全新快取對本 commit 鎖檔實跑(與正式檢查同 argv):
    // 三則 + 經 minimatch,range 由 `9.0.0 - 14.0.5` 變 `<=14.0.5`(c6wh 沒有下限),順序 = npm audit 回傳順序。
    // 2026-12-21:上游不再回 GHSA-c6wh-w8c3-cv3g(registry 的 advisories/bulk 對 glob 13.0.6 只回 source 1250742 / 1250818,
    // 21:00Z 前後讀回;同一天 workspace 與本 repo 全新 `bash scripts/cloud-setup.sh` 都停在這裡,實際形狀 =
    // `range=9.0.0 - 14.0.5 … via=GHSA-3g3m|GHSA-qxr8|minimatch`)→ 認列回兩則(值同 12-01 那一版);c6wh 再出現 = 沒見過的形狀,照擋。
    invariant(
      finding.severity === 'moderate'
        && finding.isDirect === false
        && exactArray(finding.nodes, ['node_modules/npm/node_modules/glob'])
        && matchesAdvisoriesAndNameVia(finding, 'glob', NPM_BUNDLED_EXACT_ADVISORY_SETS['glob'], ['minimatch'], '9.0.0 - 14.0.5')
        && Object.hasOwn(findings, 'minimatch')
        && effectsStayInsideBundledGlobClosure(finding),
      `npm audit glob finding differs from the acknowledged bundled preimage(${shape})`,
    )
    return
  }
  if (NPM_BUNDLED_GLOB_ADVISORY_CLOSURE.includes(name)) {
    // 2026-11-05:npm 內建、只經 minimatch / glob 受影響的套件(見常數上方說明;2026-12-01 起 16 個)。range 不釘(上游發版就變)。
    invariant(
      finding.severity === 'moderate'
        && finding.isDirect === false
        && exactArray(finding.nodes, [`node_modules/npm/node_modules/${name}`])
        && Array.isArray(finding.via)
        && finding.via.length > 0
        && finding.via.every((entry) => typeof entry === 'string' && isBundledGlobClosureName(entry) && Object.hasOwn(findings, entry))
        && effectsStayInsideBundledGlobClosure(finding),
      `npm audit ${name} finding differs from the acknowledged bundled minimatch/glob closure(${shape})`,
    )
    return
  }
  if (name === 'tar') {
    // 2026-08-28 upstream re-score: GHSA-r292-9mhp-454m moderate→high (CVSS 7.5), advisory source
    // renumbered 1124287→1145647, patched tar = 7.5.21; the security overlay is past it.
    // 2026-12-02 第三版:逐則判(說明在 TAR_ADVISORY_DISPOSITIONS 上方);整筆形狀不再逐字比。
    invariant(
      tarFindingOnOurNodes(finding)
        && Array.isArray(finding.via)
        && finding.via.length > 0,
      `npm audit tar finding is not on the verified overlay nodes(${shape})`,
    )
    // 修補層版本 = 實際裝上的那一份(evaluateVerifiedHighVulnerabilityAudit 由已驗的安裝 receipt 取;BL-194)。
    // 原裝版本 = 裝上的 npm 內建的那一份(BL-582:receipt 的 npmVersion 經 npmRuntimeBundledPreimage;11.19.0 → 7.5.19、11.21.3 → 7.5.22)。
    const overlayVersion = context.tarOverlayVersion
    const replacedVersion = context.tarReplacedVersion
    invariant(NPM_RUNTIME_SECONDARY_OVERLAY_ACCEPTED_VERSIONS.includes(overlayVersion), `npm audit tar finding cannot be judged without the verified installed tar overlay version(${shape})`)
    invariant(typeof replacedVersion === 'string', `npm audit tar finding cannot be judged without the certified npm runtime version(${shape})`)
    invariant(
      typeof finding.range === 'string'
        && (!finding.nodes.includes(TAR_OVERLAY_ALIAS_NODE) || rangeCoversOrStrict(finding.range, overlayVersion))
        && (!finding.nodes.includes(TAR_BUNDLED_NODE)
          || rangeCoversOrStrict(finding.range, replacedVersion)
          || rangeCoversOrStrict(finding.range, overlayVersion)),
      `npm audit tar finding range does not cover the tar versions on our nodes(${shape})`,
    )
    const dispositions = tarAdvisoryDispositionsFor(overlayVersion, { dispositions: context.tarAdvisoryDispositions, historical: context.tarHistoricalAdvisoryDispositions })
    const blocked = finding.via.map((via) => judgeTarAdvisory(via, { today: context.today, dispositions, overlayVersion, replacedVersion })).filter(Boolean)
    invariant(blocked.length === 0, `npm audit tar finding has advisories that are not verified:${blocked.join('; ')}(${shape})`)
    const highest = Math.max(...finding.via.map((via) => ADVISORY_SEVERITY_RANK[via.severity] ?? -1))
    invariant(ADVISORY_SEVERITY_RANK[finding.severity] === highest, `npm audit tar finding severity differs from its advisories(${shape})`)
    return
  }
  if (name === 'semver') {
    // 2026-12-16:逐則判(說明在 SEMVER_ADVISORY_DISPOSITIONS 上方)。根樹的 semver 節點出現 = 專案自己的相依受影響,不認列(nodes 不符,必紅)。
    invariant(
      finding.isDirect === false
        && exactArray(finding.nodes, [SEMVER_BUNDLED_NODE])
        && effectsStayInsideBundledGlobClosure(finding)
        && typeof finding.range === 'string'
        && finding.range.trim().length > 0
        && Array.isArray(finding.via)
        && finding.via.length > 0,
      `npm audit semver finding is not on the npm-bundled semver node(${shape})`,
    )
    const blocked = finding.via.map((via) => judgeSemverAdvisory(via, { today: context.today, dispositions: context.semverAdvisoryDispositions })).filter(Boolean)
    invariant(blocked.length === 0, `npm audit semver finding has advisories that are not verified:${blocked.join('; ')}(${shape})`)
    const highest = Math.max(...finding.via.map((via) => ADVISORY_SEVERITY_RANK[via.severity] ?? -1))
    invariant(ADVISORY_SEVERITY_RANK[finding.severity] === highest, `npm audit semver finding severity differs from its advisories(${shape})`)
    return
  }
  if (name === 'npm') {
    // Follows the tar re-score; npm 11.19.1 ships fixed tar, so the governed 11.19.0 must still be
    // listed and its next patch must not be (the fixed upgrade path exists). Moving to a fixed npm
    // stays tracked in the cloud-compat baton alongside ip-address/undici. The rest of the range
    // (10.x / 12.x clauses) describes versions we do not run and changes with every upstream
    // release — see the 2026-09-23 note above metavulnerabilityRangeCovers.
    //
    // 2026-11-05:minimatch / glob 兩則之後 via 變成 tar + 26 個名字,range 變 `*`(沒有任何 npm release 帶修正版的
    // minimatch / glob,所以「下一個 patch 不在範圍」這條在這個形狀下不可能成立)。只接受兩種形狀:
    //   (A) 只經 tar:原本三件性質照驗;
    //   (B) via 剛好等於 NPM_METAVULNERABILITY_VIA_WITH_GLOB_CLOSURE,而且 via 的每個名字都在同一份報告裡(各自另有認列):
    //       治理版仍被列為受影響;不再要求下一個 patch 不在範圍。多一條、少一條 via 都 fail closed。
    //
    // 2026-11-27(產品 canary workspace 以 0.1.0-beta.151 跑 setup:all,exit 1):「npm metavulnerability differs from the
    // verified tar overlay closure(severity=moderate range=6.6.0-next.0 - 6.10.1 || 7.21.0 - 8.5.4 || 8.19.0 - 8.19.2 ||
    // >=9.0.0-pre.0 nodes=node_modules/npm effects=<none> via=@npmcli/arborist|…)」。不是新通報:同一天以治理版 npm 11.19.0
    // 對 DS 與 workspace 已提交的鎖檔實跑,回的都是 (B);把鎖檔裡 npm 內建 tar 那一列(node_modules/npm/node_modules/tar)
    // 從 7.5.19 改成修補層的 7.5.22 再跑,回的就逐字是上面那一筆。成因也實測過:修補層把 npm 內建的 tar 目錄整個換成
    // 7.5.22 之後,在同一棵樹再跑一次一般的 `npm install`(例如手動升 DS 版本),npm 讀磁碟,把 7.5.22 寫回 package-lock.json
    // —— 之後 audit 讀鎖檔就看不到受影響的 tar(GHSA-r292-9mhp-454m,<=7.5.20),npm 那筆少了 tar 這條 via,
    // 嚴重度只剩 minimatch / glob 兩則的 moderate(GHSA-g3hv-75wg-m249、GHSA-3g3m-2fjr-6pw4),range 也不再是 `*`。
    // 換 npm 版本解不了:那份 range 自己就列到 >=9.0.0-pre.0;npm 最新的 11.21.3 / 12.2.3(2026-11-18)仍宣告
    // minimatch ^10.2.5、glob ^13.0.6,都在兩則的受影響範圍(修正只在 minimatch 11.0.1 / glob 14.0.2)。
    // 曝險與 (B) 相同:磁碟上的 tar 本來就是修補層的 7.5.22(呼叫本檔之前 installedOverlayReceipt 已驗過),只是鎖檔也這樣寫了。
    //   (C) 嚴重度剛好 moderate、via 剛好等於 (B) 拿掉 tar、via 的每個名字都在同一份報告裡(各自另有認列)、
    //       同一份報告裡**沒有** tar 那筆(有 tar 卻不在 npm 的 via = 形狀自相矛盾)、治理版仍被列為受影響。
    //       多一條 / 少一條 via、嚴重度不是 moderate、報告裡仍有 tar —— 一律 fail closed。
    // 2026-12-01:(B) 的 via 隨 glob 兩則重算從 26 個名字縮成 14 個(見 NPM_METAVULNERABILITY_VIA_WITH_GLOB_CLOSURE 上方說明);
    // (C) 照舊由 (B) 拿掉 tar 推導。本機以治理版 npm 對鎖檔實跑:原鎖檔 = (B)(high、`*`);把內建 tar 記成 7.5.22(另一變體
    // 再加 brace-expansion 5.0.12)= (C)(moderate、`7.21.0 - 8.5.4 || 8.19.0 - 8.19.2 || >=9.0.0-pre.0`)。
    // 2026-12-02:GHSA-25mm(>=7.5.22 <8.0.0)發布後,同兩個變體再以治理版 npm 對鎖檔實跑:鎖檔記 7.5.22 的 tar(內建那份與
    // 修補層那份)都落在 25mm 範圍,報告裡多了 tar 那筆(由 tar 分支逐則判),npm 這筆隨之回到
    // high、via = (B) 的 14 個名字(含 tar)、range 仍是上面那串 —— 走 (B),不是 (C)。(C) 的條件一字不改:它描述的是
    //「報告裡沒有 tar」那一種,只在 25mm 撤回或修補層換成範圍外版本時才會再出現。
    // 2026-12-16(DS PR #199 run 49678596793 的 19 個 job 停在這一句:severity=high range=* … via=@npmcli/arborist|@npmcli/config|
    // @npmcli/map-workspaces|@npmcli/metavuln-calculator|@sigstore/tuf|glob):GHSA-rfgr 之後 (B) / (C) 的 via 多一個 semver 根,由
    // npmMetavulnerabilityViaWithBundledRoots 依同一份報告有沒有 semver 那筆推導(說明在該函式上方)。range 空字串 = npm 沒拿到 packument
    //(例:快取目錄不可寫),每一筆的 range 都會是空字串、npm 內建樹的受影響名單也會被高估成 32 個(registry 不給版本清單時,
    // metavuln-calculator 把每個相依 semver 的套件都當成受影響)—— 那是量具失效,不是新形狀:metavulnerabilityRangeCovers 對空字串照舊擋
    //(npm audit range must be a non-empty string),不放寬;CI 的 closed 安裝每次是全新可寫快取,回的是 `*`。
    // 2026-12-16(BL-582,治理版 npm 換 11.21.3):以 11.21.3、全新可寫快取、正式 argv 對新鎖檔實跑 = (B):high、range
    // `7.21.0 - 8.5.4 || 8.19.0 - 8.19.2 || >=9.0.0-pre.0`、via = 上面 14 個名字(沒有 semver 那筆,semver 根自動退出);
    // 證據檔 governance/planning/2026-12-16-semver-advisory-evidence.md「BL-582:換 npm 11.21.3 後的實跑形狀」。
    // 「治理版仍被列為受影響」要問的是**實際裝上的那一版**(receipt 的 npmVersion;DS 是 11.21.3、消費端本版仍是 11.19.0),
    // 不是本檔的現行常數(M37:常數只在只認一個 npm 時剛好等於裝上的版本)。
    const governed = context.npmVersion
    invariant(GOVERNANCE_DEPENDENCY_CERTIFIED_NPM_VERSIONS.includes(governed), `npm audit npm metavulnerability cannot be judged without the certified installed npm version(${shape})`)
    const shared = finding.isDirect === true
      && exactArray(finding.nodes, ['node_modules/npm'])
      && exactArray(finding.effects, [])
      && typeof finding.range === 'string'
      && metavulnerabilityRangeCovers(finding.range, governed)
    const common = shared && finding.severity === 'high'
    const tarOnly = common
      && exactArray(finding.via, ['tar'])
      && !metavulnerabilityRangeCovers(finding.range, nextPatchVersion(governed))
    const withGlobClosure = common
      && sameNameSet(finding.via, npmMetavulnerabilityViaWithBundledRoots(findings))
      && finding.via.every((entry) => Object.hasOwn(findings, entry))
    const withGlobClosureLockedFixedTar = shared
      && finding.severity === 'moderate'
      && sameNameSet(finding.via, npmMetavulnerabilityViaWithBundledRoots(findings, { lockedFixedTar: true }))
      && finding.via.every((entry) => Object.hasOwn(findings, entry))
      && !Object.hasOwn(findings, 'tar')
    invariant(
      tarOnly || withGlobClosure || withGlobClosureLockedFixedTar,
      `npm audit npm metavulnerability differs from the verified tar overlay closure(${shape})`,
    )
    return
  }
  invariant(false, `npm audit contains an unremediated high/moderate finding:${name}(${shape})`)
}

const NPM_RUNTIME_ROOT_NODE = 'node_modules/npm'

/**
 * 純函式(2026-12-16,說明在 CONSUMER_RELEASE_VULNERABILITY_POLICY 上方):回傳整筆關在治理工具 npm 的樹裡的發現名稱。
 * 一筆算在裡面 = 節點全部是 npm 內建樹(node_modules/npm/node_modules/…)或 aliasNodes(已驗的修補層別名,由呼叫端從安裝 receipt 推導);
 * npm 本身那筆只准剛好 node_modules/npm、直接相依、effects 為空;其餘非直接相依(節點含修補層別名的除外,別名本身是直接 devDependency)。via 的通報物件必須是這個套件自己的,
 * effects 與經由的名字都必須同樣在裡面(反覆剔除到穩定;一個出界,牽連到的全部出界)。形狀不完整的一律不算(fail closed)。
 */
export function governanceNpmRuntimeConfinedFindings(findings, { aliasNodes = [] } = {}) {
  const runtimeNode = (node) => typeof node === 'string' && (node.startsWith(`${NPM_RUNTIME_ROOT_NODE}/node_modules/`) || aliasNodes.includes(node))
  const confined = new Set()
  for (const [name, finding] of Object.entries(findings && typeof findings === 'object' ? findings : {})) {
    if (!finding || typeof finding !== 'object' || finding.name !== name
      || !Array.isArray(finding.nodes) || finding.nodes.length === 0 || !Array.isArray(finding.effects) || !Array.isArray(finding.via) || finding.via.length === 0) continue
    if (!finding.via.every((via) => typeof via === 'string' || (via && typeof via === 'object' && via.name === name))) continue
    const shaped = name === 'npm'
      ? exactArray(finding.nodes, [NPM_RUNTIME_ROOT_NODE]) && finding.isDirect === true && finding.effects.length === 0
      // 修補層別名(node_modules/npm-runtime-*-patch)是範本管的直接 devDependency,只有它在節點裡時才准 isDirect
      : finding.nodes.every(runtimeNode) && (finding.isDirect === false || (finding.isDirect === true && finding.nodes.some((node) => aliasNodes.includes(node))))
    if (shaped) confined.add(name)
  }
  for (let changed = true; changed;) {
    changed = false
    for (const name of [...confined]) {
      const finding = findings[name]
      const edges = [...finding.effects, ...finding.via.filter((via) => typeof via === 'string')]
      if (edges.every((edge) => typeof edge === 'string' && confined.has(edge))) continue
      confined.delete(name)
      changed = true
    }
  }
  return confined
}

export function evaluateVerifiedHighVulnerabilityAudit({
  stdout,
  exitStatus,
  npmRuntime,
  installedOverlayReceipt,
  now = new Date(),
  // 'fail'(預設,enforce)/ 'report'(消費端政策 enforce-consumer-release):沒過認列、整筆關在治理工具 npm 樹裡的發現改列進收據、不擋
  untriagedRuntimeAdvisories = 'fail',
  // 只給測試注入(例:暫填 user 原話、到期日相對於 now);正式呼叫端一律用預設的 TAR_ADVISORY_DISPOSITIONS、
  // TAR_HISTORICAL_OVERLAY_ADVISORY_DISPOSITIONS 與 SEMVER_ADVISORY_DISPOSITIONS。
  tarAdvisoryDispositions = TAR_ADVISORY_DISPOSITIONS,
  tarHistoricalAdvisoryDispositions = TAR_HISTORICAL_OVERLAY_ADVISORY_DISPOSITIONS,
  semverAdvisoryDispositions = SEMVER_ADVISORY_DISPOSITIONS,
} = {}) {
  invariant(now instanceof Date && !Number.isNaN(now.getTime()), 'npm audit evaluator needs a valid clock')
  const today = now.toISOString().slice(0, 10)
  invariant(
    npmRuntime?.securityOverlay?.status === 'applied'
      && installedOverlayReceipt?.status === 'verified'
      && installedOverlayReceipt.identityDigest === npmRuntime.securityOverlay.identityDigest
      && installedOverlayReceipt.treeDigest === npmRuntime.securityOverlay.treeDigest
      && /^[a-f0-9]{64}$/.test(installedOverlayReceipt.auditClosureDigest || '')
      && Array.isArray(installedOverlayReceipt.auditClosure),
    'npm audit cannot use the overlay evaluator without matching runtime and installed-tree receipts',
  )
  // BL-194:tar 逐則判定依**實際裝上的**修補層版本(現行 7.5.24 或歷史釘版 7.5.22)。來源 = 已驗的安裝 receipt:
  // secondaryVersion(verifyAppliedNpmRuntimeSecurityOverlay 讀磁碟比對過)與 auditClosure 裡 npm 內建 tar 那一列
  //(verifyInstalledNpmAuditClosure 逐檔讀磁碟)必須一致,而且是本版接受的版本;缺任一項 → null,
  // 報告裡一出現 tar 那筆就不判(assertRemediatedFinding 的 tar 分支 fail closed);沒有 tar 那筆的報告用不到它。
  const bundledTarRecord = installedOverlayReceipt.auditClosure.find((record) => record?.path === TAR_BUNDLED_NODE)
  const tarOverlayVersion = NPM_RUNTIME_SECONDARY_OVERLAY_ACCEPTED_VERSIONS.includes(installedOverlayReceipt.secondaryVersion)
    && bundledTarRecord?.name === 'tar'
    && bundledTarRecord.version === installedOverlayReceipt.secondaryVersion
    ? installedOverlayReceipt.secondaryVersion
    : null
  // BL-582:裝上的 npm 本體(現行 11.21.3 或歷史認證版 11.19.0)。來源 = 已驗的安裝 receipt 的 npmVersion(verifyAppliedNpmRuntimeSecurityOverlay
  // 讀磁碟上 node_modules/npm/package.json 比對過;它與 runtime receipt 共用的 identityDigest 本身含 npmVersion)。不認證 → null,
  // 報告裡出現 tar / npm 那筆就不判(fail closed)。npm 內建的原裝 tar 版本跟著它走。
  const npmVersion = GOVERNANCE_DEPENDENCY_CERTIFIED_NPM_VERSIONS.includes(installedOverlayReceipt.npmVersion) ? installedOverlayReceipt.npmVersion : null
  const tarReplacedVersion = npmVersion ? npmRuntimeBundledPreimage(npmVersion).secondaryReplacedVersion : null
  invariant(exitStatus === 0 || exitStatus === 1, `npm audit returned an invalid exit status:${String(exitStatus)}`)
  let report
  try { report = JSON.parse(String(stdout || '')) } catch {
    throw new Error('GOV-DEPENDENCY-BOOTSTRAP-001:npm audit did not produce closed JSON')
  }
  // 沒有 `auditReportVersion` 的東西一律**帶著實際內容**報,不要只說「schema is unsupported」
  // (2026-09-04):registry 的 advisory 服務掛掉時 `npm audit --json` 吐的是錯誤物件,例如
  // `{"message":"503 Service Unavailable - POST .../security/advisories/bulk","method":"POST","uri":...}`
  // —— 這個 JSON **parse 得過**,只是沒有 `auditReportVersion`,於是舊版一律報「格式不支援」,
  // 把基礎設施故障誤診成格式問題,下一個人會去查 npm 版本而不是重跑。
  // 這裡把「認得的錯誤形狀」與「認不得的東西」都變成可診斷的訊息:前者直接指名端點故障,
  // 後者附上頂層鍵名與有界前綴(稽核輸出是漏洞報告或錯誤物件,不含憑證;長度夾在 200 字元)。
  // 仍然 fail closed —— 沒有合格的稽核結果就不放行,改變的只有診斷品質。
  if (report && typeof report === 'object' && !Array.isArray(report) && report.auditReportVersion === undefined) {
    const summary = typeof report.message === 'string'
      ? `advisory endpoint failed:${report.message.slice(0, 200)}`
      : `unrecognised audit payload(keys:${Object.keys(report).slice(0, 12).join(',') || '<none>'})`
    throw new Error(`GOV-DEPENDENCY-BOOTSTRAP-001:npm audit ${summary}`)
  }
  invariant(
    report?.auditReportVersion === 2
      && report.vulnerabilities
      && typeof report.vulnerabilities === 'object'
      && !Array.isArray(report.vulnerabilities)
      && report.metadata?.vulnerabilities
      && typeof report.metadata.vulnerabilities === 'object',
    'npm audit JSON schema is unsupported',
  )
  invariant(['fail', 'report'].includes(untriagedRuntimeAdvisories), `unsupported untriaged runtime advisory mode:${String(untriagedRuntimeAdvisories)}`)
  const entries = Object.entries(report.vulnerabilities)
  // 消費端政策(說明在 CONSUMER_RELEASE_VULNERABILITY_POLICY 上方):只在裝上的 npm 是認證版時才分流;修補層別名節點由已驗的安裝 receipt 推導
  //(推不出來 = 只認 npm 內建樹,範圍只會更窄)。
  let confinedToRuntime = new Set()
  if (untriagedRuntimeAdvisories === 'report' && npmVersion) {
    let aliasNodes = []
    try { aliasNodes = npmBundledSecurityOverlaySlots(installedOverlayReceipt).map((slot) => slot.aliasNode).filter(Boolean) } catch { aliasNodes = [] }
    confinedToRuntime = governanceNpmRuntimeConfinedFindings(report.vulnerabilities, { aliasNodes })
  }
  const acceptedRiskRows = [...tarAdvisoryDispositions, ...Object.values(tarHistoricalAdvisoryDispositions || {}).flat(), ...semverAdvisoryDispositions]
    .filter((entry) => entry?.disposition === 'accepted-risk')
  // user 同意過、已到期的那幾則照擋(user 2026-12-16「到期前沒換好，檢查會自動擋」):消費端政策也不改這一條。
  const carriesExpiredAcceptance = (finding) => finding.via.some((via) => via && typeof via === 'object'
    && acceptedRiskRows.some((entry) => entry.url === via.url && /^\d{4}-\d{2}-\d{2}$/.test(entry.expiresOn || '') && today > entry.expiresOn))
  const counted = { critical: 0, high: 0, moderate: 0 }
  const remediated = []
  const untriaged = []
  const failures = []
  for (const [name, finding] of entries) {
    if (isCriticalAuditFinding(finding)) {
      counted.critical += 1
      invariant(false, `npm audit contains an unremediated critical finding:${name}`)
    }
    if (finding?.severity === 'high') counted.high += 1
    else if (finding?.severity === 'moderate') counted.moderate += 1
    else continue
    try {
      assertRemediatedFinding(name, finding, report.vulnerabilities, { today, tarAdvisoryDispositions, tarHistoricalAdvisoryDispositions, tarOverlayVersion, tarReplacedVersion, npmVersion, semverAdvisoryDispositions })
      remediated.push(name)
    } catch (error) {
      if (untriagedRuntimeAdvisories !== 'report' || !confinedToRuntime.has(name) || carriesExpiredAcceptance(finding)) throw error
      failures.push({ name, finding, error })
    }
  }
  // 只有「本版沒認列的新一則」才提醒(user 12-16 採甲的範圍):同一筆裡只要有一則已認列的通報被改了嚴重度或範圍
  //(user 原句「嚴重度或範圍改變…都照擋」)、或沒有任何新的一則(形狀變了),照擋。npm 那筆 metavulnerability 沒有通報物件,
  // 只在它多出來的經由全是這一輪判成「新一則」的發現時才提醒;其餘照擋。
  const triagedRows = releaseTriagedAdvisoryRows({ tarAdvisoryDispositions, tarHistoricalAdvisoryDispositions, semverAdvisoryDispositions })
  const advisoryClasses = (finding) => finding.via.filter((via) => via && typeof via === 'object').map((via) => classifyAdvisoryAgainstRelease(via, triagedRows))
  const newAdvisoryNames = new Set()
  const recordUntriaged = ({ name, finding, error }) => untriaged.push(Object.freeze({
    name,
    severity: finding.severity,
    advisories: Object.freeze(finding.via.filter((via) => via && typeof via === 'object').map((via) => String(via.url || `source:${via.source}`))),
    // 理由照原樣、不截斷(2026-12-16):裡面是逐則的「為什麼沒過」(not-in-allowlist:<網址> …),提醒要讓使用端看到每一則沒認列的;
    // 原本截在 400 字,22 則 tar 只印得出前 4 則(整合分支 2b55fa96b Verify fresh consumer 對照組 (a) 指名不到其餘 18 則)。
    reason: String(error?.message || error).replace(/^GOV-DEPENDENCY-BOOTSTRAP-001:/, ''),
  }))
  for (const failure of failures.filter((item) => item.name !== 'npm')) {
    const classes = advisoryClasses(failure.finding)
    if (classes.includes('changed') || !classes.includes('new')) throw failure.error
    newAdvisoryNames.add(failure.name)
    recordUntriaged(failure)
  }
  const npmFailure = failures.find((item) => item.name === 'npm')
  if (npmFailure) {
    const viaNames = npmFailure.finding.via.filter((via) => typeof via === 'string')
    if (
      advisoryClasses(npmFailure.finding).includes('changed')
      || !viaNames.some((viaName) => newAdvisoryNames.has(viaName))
      || !viaNames.every((viaName) => newAdvisoryNames.has(viaName) || remediated.includes(viaName))
    ) throw npmFailure.error
    recordUntriaged(npmFailure)
  }
  invariant(
    report.metadata.vulnerabilities.critical === counted.critical
      && report.metadata.vulnerabilities.high === counted.high
      && report.metadata.vulnerabilities.moderate === counted.moderate,
    'npm audit metadata severity counts differ from the finding set',
  )
  invariant(
    (counted.high === 0 && exitStatus === 0) || (counted.high > 0 && exitStatus === 1),
    'npm audit exit status differs from its high-severity finding set',
  )
  const rawBytes = Buffer.from(String(stdout || ''))
  return Object.freeze({
    schemaVersion: 1,
    kind: 'verified-high-vulnerability-audit-receipt',
    status: untriaged.length ? 'passed-with-untriaged-runtime-advisories' : 'passed',
    untriagedRuntimeFindings: Object.freeze(untriaged.sort((left, right) => (left.name < right.name ? -1 : left.name > right.name ? 1 : 0))),
    rawAuditSha256: createHash('sha256').update(rawBytes).digest('hex'),
    runtimeOverlayIdentity: npmRuntime.securityOverlay.identityDigest,
    runtimeOverlayTreeDigest: npmRuntime.securityOverlay.treeDigest,
    installedOverlayTreeDigest: installedOverlayReceipt.treeDigest,
    installedAuditClosureDigest: installedOverlayReceipt.auditClosureDigest,
    remediatedFindings: Object.freeze(remediated.sort()),
    effectiveCritical: 0,
    effectiveHigh: untriaged.filter((item) => item.severity === 'high').length,
    effectiveModerate: untriaged.filter((item) => item.severity === 'moderate').length,
  })
}

// 2026-09-24:`npm audit` 對 registry 的 advisory 端點是一次網路呼叫,共享 runner 上偶發 `read ECONNRESET` / 503
//(main d93284c1 那一輪的 dpr2 job 在任何閘跑之前就死在這一步;PAT 沒有 actions:write,不能重跑,只能再開一個 PR 合併
// 才有新的一輪)。只對「advisory 端點的暫時性網路錯誤」重試,上限 3 次、退避 2s/4s;真正的漏洞發現、格式錯誤、
// spawn 錯誤一律不重試;用盡仍 fail closed,訊息帶 attempts。判定抽成純函式 `isTransientAdvisoryEndpointFailure`,
// 測試兩面對照(該重試的一筆、不該重試的一筆)。
// 上限與退避只住 verified-exact-npm-runtime.mjs 的下載重試那一份(那邊旁註:與 09-24 npm audit 的 ECONNRESET 同一族;
// 0.1.0-beta.161 trig2c,BL-279 同值只留一份)。依賴邊本來就在(上方 import),不是新的
export const GOVERNANCE_AUDIT_TRANSIENT_RETRY_LIMIT = NPM_RUNTIME_DOWNLOAD_RETRY_LIMIT
export const GOVERNANCE_AUDIT_TRANSIENT_BACKOFF_MS = NPM_RUNTIME_DOWNLOAD_BACKOFF_MS
// 傳輸那一側(錯誤碼或訊息;含回應中途斷線 aborted)與下載重試共用 verified-exact-npm-runtime.mjs 的 isTransientTransportFailure
//(BL-517 同族一起改:npm 把它印成 'Invalid response body while trying to fetch …: aborted',舊判定不認);
// 這裡只另收弱點端點特有的兩種:npm 的 'network timeout' 與上游 502 / 503 / 504。
const TRANSIENT_ADVISORY_REASON = /network timeout|\b50[234]\b/i
export function isTransientAdvisoryEndpointFailure(error) {
  const text = String(error?.message || '')
  return text.includes('npm audit advisory endpoint failed:') && (isTransientTransportFailure(error) || TRANSIENT_ADVISORY_REASON.test(text))
}
const sleepSync = (ms) => { if (ms > 0) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms) }

// BL-121(2026-12-04):main CI 兩次(0.1.0-beta.157、159)在任何閘跑之前就死在「Install locked dependencies once」
// 的 npm ci(registry 連線閒置逾時 EIDLETIMEOUT),那一輪沒有裁決、release:auto 又不能重跑。npm ci 開頭會整個清掉
// node_modules 再裝,重跑一次與第一次等價,所以只對「npm ci 自己回報的暫時性網路錯誤」重試(上限同 audit 3 次、
// 退避 2s / 4s);鎖檔與 package.json 對不上、完整性不符、權限 / 找不到套件這些**不是網路**的錯一律不重試,
// spawn 錯誤(含 15 分鐘逾時)也不重試 —— 用盡仍 fail closed。判定只看 npm 印在 stderr 的錯誤碼,抽成純函式
// `isTransientInstallFailure`,測試兩面對照(該重試的一筆、不該重試的一筆)。
export const GOVERNANCE_INSTALL_TRANSIENT_RETRY_LIMIT = GOVERNANCE_AUDIT_TRANSIENT_RETRY_LIMIT
const TRANSIENT_INSTALL_REASON = /\bE(?:IDLETIMEOUT|CONNRESET|CONNREFUSED|TIMEDOUT|AI_AGAIN|PIPE|50[234])\b|socket hang up|network timeout|\b50[234] (?:Bad Gateway|Service Unavailable|Gateway Time-?out)\b/i
const NON_TRANSIENT_INSTALL_REASON = /\bE(?:INTEGRITY|USAGE|LOCKVERIFY|40[134]|NOTARGET|BADPLATFORM|ENOENT)\b|can only install packages when your package\.json and package-lock\.json/i
export function isTransientInstallFailure(result) {
  if (!result || result.error || !Number.isInteger(result.status) || result.status === 0) return false
  const text = String(result.stderr || '')
  return TRANSIENT_INSTALL_REASON.test(text) && !NON_TRANSIENT_INSTALL_REASON.test(text)
}

export function runClosedInstallStepWithTransientRetry(command, args, {
  label = 'npm ci',
  retryLimit = GOVERNANCE_INSTALL_TRANSIENT_RETRY_LIMIT,
  backoffMs = GOVERNANCE_AUDIT_TRANSIENT_BACKOFF_MS,
  sleep = sleepSync,
  report = (line) => process.stderr.write(`${line}\n`),
  ...options
} = {}) {
  for (let attempt = 1; ; attempt += 1) {
    let last = null
    try {
      return runClosedBootstrapStep(command, args, { ...options, captureStderr: true, onResult: (result) => { last = result } })
    } catch (error) {
      const transient = isTransientInstallFailure(last)
      if (!transient || attempt >= retryLimit) {
        if (transient) report(`❌ ${options.errorPrefix}:${label} 的暫時性網路錯誤重試 ${attempt} 次仍失敗,停下(fail closed)`)
        throw error
      }
      const wait = backoffMs * attempt
      const code = String(last.stderr).match(TRANSIENT_INSTALL_REASON)?.[0] || 'transient'
      report(`⚠️  ${options.errorPrefix}:${label} 暫時性網路錯誤 ${code}(第 ${attempt}/${retryLimit} 次),${wait}ms 後重試`)
      sleep(wait)
    }
  }
}

export function runVerifiedHighVulnerabilityAudit(command, args, {
  root,
  environment,
  runner = spawnSync,
  npmRuntime,
  installedOverlayReceipt,
  errorPrefix = 'GOV-DEPENDENCY-BOOTSTRAP-001',
  timeoutMs = 15 * 60 * 1_000,
  retryLimit = GOVERNANCE_AUDIT_TRANSIENT_RETRY_LIMIT,
  backoffMs = GOVERNANCE_AUDIT_TRANSIENT_BACKOFF_MS,
  sleep = sleepSync,
  report = (line) => console.error(line),
  registry = GOVERNANCE_DEPENDENCY_REGISTRY,
  untriagedRuntimeAdvisories = 'fail',
} = {}) {
  const trustArgs = verifiedNodeTrustArgs()
  const trustArgCount = trustArgs.length
  invariant(
    Array.isArray(args)
      && exactArray(args.slice(0, trustArgCount), trustArgs)
      && typeof args[trustArgCount] === 'string'
      && exactArray(args.slice(trustArgCount + 1), ['audit', '--audit-level=high', '--json', `--registry=${registry}`]),
    'npm high-vulnerability audit argv differs from the closed overlay-aware contract',
    errorPrefix,
  )
  invariant(Number.isInteger(retryLimit) && retryLimit >= 1, 'npm audit retry limit must be a positive integer', errorPrefix)
  for (let attempt = 1; ; attempt += 1) {
    const result = runner(command, args, {
      cwd: root,
      env: environment,
      encoding: 'utf8',
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: timeoutMs,
      windowsHide: true,
    })
    if (result?.error) throw result.error
    invariant(Number.isInteger(result?.status), `${command} did not return an exit status`, errorPrefix)
    try {
      return evaluateVerifiedHighVulnerabilityAudit({
        stdout: result.stdout,
        exitStatus: result.status,
        npmRuntime,
        installedOverlayReceipt,
        untriagedRuntimeAdvisories,
      })
    } catch (error) {
      if (!isTransientAdvisoryEndpointFailure(error)) throw error
      if (attempt >= retryLimit) {
        throw new Error(`${String(error.message)}(after ${attempt} attempts)`)
      }
      const wait = backoffMs * attempt
      report(`⚠️  ${errorPrefix}:npm audit advisory endpoint transient failure(attempt ${attempt}/${retryLimit}),retrying in ${wait}ms:${String(error.message).slice(0, 240)}`)
      sleep(wait)
    }
  }
}

// 渲染用參考樹(舊 commit、無憑證、用完即丟)可用它當時認證過的修補層版本;其餘政策 —— 一般安裝、
// protected-base verifier、consumer 同步 —— 一律只接受現行版本(verified-exact-npm-runtime.mjs 的歷史清單)。
// 判定表在 scripts/tests/test-setup-governance.mjs。
export function acceptsHistoricalNpmOverlay(vulnerabilityPolicy) {
  return vulnerabilityPolicy === 'report-render-only-reference'
}

// ── 鏡像的唯讀端點(BL-217 (4))──────────────────────────────────────────────────────────────────────────
// npm audit signatures 怎麼取公鑰(npm 11.19.0 lib/utils/verify-signatures.js setKeys):先問 Sigstore TUF 的
// `<host><path>/keys.json`(只有官方 registry 有),沒有就讀 `<registry>/-/npm/v1/keys`;那裡回 404 / 400 時把整個 registry
// 當成「沒提供公鑰」,其下套件**不驗簽章**,整棵樹都沒驗到才報錯 —— 只要有一個套件帶 attestation 就會綠。
// npm 文件:「Public signing keys are provided at `registry-host.tld/-/npm/v1/keys`」、「The npm CLI supports registry
// signatures and signing keys provided by any registry」(https://docs.npmjs.com/cli/v11/commands/npm-audit)。
// JFrog:「When running `npm audit signatures` from a remote repository, the signature process is up to the upstream
// registry.」(https://docs.jfrog.com/artifactory/docs/npm-repositories)。所以鏡像模式先自己讀公鑰端點:
//   · 鏡像有轉送(200 + keys 非空)→ 照 npm 原生方式對鏡像跑 audit signatures(公鑰與簽章都經設定的鏡像);
//   · 鏡像沒轉送 → 直連官方只讀 `/-/npm/v1/keys`(一份小 JSON),驗的項目與 `npm audit signatures` 相同,一項都不少:
//     (1) 在本行程以官方公鑰逐一驗鏡像回的 dist.signatures(演算法照 npm 11.19.0 內建 pacote lib/registry.js:訊息
//         `<name>@<version>:<integrity>`、ECDSA / SHA-256、公鑰到期以 packument time 判;dist.integrity 必須等於 lock);
//     (2) 帶 dist.attestations 的每個套件驗 attestation(同一支 pacote 的檢查,verifyLockRegistryAttestations):
//         bundle 先向鏡像讀、鏡像沒轉送再直連官方只讀那一份;statement 的 subject 必須是這個 name@version、sha512 必須等於
//         lock 的 integrity;有 keyid 的發布 attestation 要有對得上、沒過期的官方公鑰;DSSE 簽章 / 憑證鏈 / 透明紀錄交給
//         已驗證的 npm runtime 內附的 sigstore(npm 自己用的那一份),在帶隔離環境的子行程跑(TUF 取 Sigstore 信任根,
//         與 npm audit signatures 同一條網路路徑);
//   · 任一條讀不到或驗不過 → fail closed,訊息指名缺的端點與兩邊的狀態,不默默跳過。
// 2026-12-03 規格核對必修 4:這一段原本只做 (1),回傳卻是 npm audit signatures 的成功形狀,下游(升級的來源證明)
// 當成 attestation 也驗過了 —— 鏡像不轉送公鑰的分支等於沒驗出處。
export const NPM_REGISTRY_KEYS_PATH = '-/npm/v1/keys'
const PACKUMENT_MISSING_TIME_CUTOFF = '2015-01-01T00:00:00.000Z'

export async function readRegistrySigningKeys(registry, {
  request = verifiedRegistryRequest,
  environment = process.env,
  authorization = null,
  // 設定的鏡像(明文 http 鏡像要靠它才准走 http,BL-511);讀官方時不給
  registryPolicy = null,
} = {}) {
  try {
    const response = await request(`${registry}${NPM_REGISTRY_KEYS_PATH}`, {
      label: `${registry}${NPM_REGISTRY_KEYS_PATH}`,
      accept: 'application/json',
      authorization,
      maxBytes: 1024 * 1024,
      environment,
      registryPolicy,
    })
    const body = JSON.parse(response.body.toString('utf8'))
    const keys = Array.isArray(body?.keys) ? body.keys.filter((key) => typeof key?.keyid === 'string' && typeof key?.key === 'string') : []
    if (!keys.length) return { ok: false, reason: 'HTTP 200 without signing keys' }
    return { ok: true, keys }
  } catch (error) {
    return { ok: false, reason: String(error?.message || error).replace(/^GOV-NPM-RUNTIME-001:/, '').slice(0, 300) }
  }
}

export const NPM_REGISTRY_ADVISORIES_PATH = '-/npm/v1/security/advisories/bulk'

/**
 * 封閉網路宣告下先問鏡像有沒有弱點端點(BL-511):送一個空的 bulk 查詢(`{}`,npm audit 沒有相依時送的也是它),
 * 200 且回 JSON 物件 = 在。只問設定的鏡像,不碰官方。結果交給 runPolicyVulnerabilityAudit 的 closedNetworkAdvisories。
 */
export async function probeMirrorAdvisoryEndpoint(policy, {
  request = verifiedRegistryRequest,
  environment = process.env,
  authorization = null,
} = {}) {
  try {
    const response = await request(`${policy.registry}${NPM_REGISTRY_ADVISORIES_PATH}`, {
      label: `${policy.registry}${NPM_REGISTRY_ADVISORIES_PATH}`,
      method: 'POST',
      body: '{}',
      contentType: 'application/json',
      accept: 'application/json',
      authorization,
      maxBytes: 1024 * 1024,
      environment,
      registryPolicy: policy,
    })
    const body = JSON.parse(response.body.toString('utf8'))
    if (!body || typeof body !== 'object' || Array.isArray(body)) return { ok: false, reason: 'HTTP 200 without a JSON object' }
    return { ok: true }
  } catch (error) {
    return { ok: false, reason: String(error?.message || error).replace(/^GOV-NPM-RUNTIME-001:/, '').slice(0, 300) }
  }
}

function encodeRegistryPackageName(name) {
  return name.startsWith('@') ? `@${encodeURIComponent(name.slice(1))}` : encodeURIComponent(name)
}

/** lock 裡由 registry 供應的每一個 (name, version, integrity);link / 內建(inBundle)/ 非 registry 來源不算。 */
export function registryLockedPackages(lock, policy) {
  const out = []
  for (const [path, entry] of Object.entries(lock?.packages || {})) {
    if (!path || !entry || entry.link || entry.inBundle || typeof entry.resolved !== 'string' || typeof entry.integrity !== 'string') continue
    if (!isUnderPolicyRegistry(policy, entry.resolved)) continue
    const name = typeof entry.name === 'string' ? entry.name : path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length)
    out.push({ path, name, version: entry.version, integrity: entry.integrity })
  }
  return out
}

/** 純函式:一個版本的 dist 與公鑰 → 驗證結果字串(null = 通過)。演算法與 pacote 相同。 */
export function verifyRegistrySignature({ name, version, integrity, dist, publishedAt, keys }) {
  if (!dist || dist.integrity !== integrity) return `${name}@${version}: registry integrity ${dist?.integrity || 'missing'} differs from the lock`
  if (!Array.isArray(dist.signatures) || dist.signatures.length === 0) return `${name}@${version}: registry signature is missing`
  const message = `${name}@${version}:${integrity}`
  const published = Date.parse(publishedAt || PACKUMENT_MISSING_TIME_CUTOFF)
  for (const signature of dist.signatures) {
    const key = keys.find((candidate) => candidate.keyid === signature?.keyid)
    if (!key) return `${name}@${version}: signature keyid ${signature?.keyid} has no official public key`
    if (key.expires && !(published < Date.parse(key.expires))) return `${name}@${version}: signature keyid ${key.keyid} expired ${key.expires}`
    const verifier = createVerify('SHA256')
    verifier.write(message)
    verifier.end()
    let valid = false
    try { valid = verifier.verify(`-----BEGIN PUBLIC KEY-----\n${key.key}\n-----END PUBLIC KEY-----`, String(signature.sig || ''), 'base64') } catch { valid = false }
    if (!valid) return `${name}@${version}: registry signature ${key.keyid} is invalid`
  }
  return null
}

export async function verifyLockRegistrySignatures({
  root,
  policy,
  keys,
  authorization = null,
  environment = process.env,
  request = verifiedRegistryRequest,
  concurrency = 8,
  errorPrefix = 'GOV-NPM-REGISTRY-002',
  // 帶 dist.attestations 的套件交給它驗(runPolicyRegistrySignatureAudit 一律傳);沒傳 = 呼叫端明說只驗簽章,
  // 而且帶 attestation 的套件存在時照樣 fail closed,不默默少驗。封閉網路宣告下由呼叫端傳一支「記下沒驗」的函式(回 skippedPackages)。
  verifyAttestations = null,
  // 公鑰從哪來:官方(預設)或封閉網路宣告下的鏡像自己(BL-511)。只影響收據與錯誤訊息的字。
  keySource = 'official',
}) {
  invariant(keySource === 'official' || keySource === 'mirror', `unknown registry key source:${String(keySource)}`, errorPrefix)
  const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'))
  const locked = registryLockedPackages(lock, policy)
  invariant(locked.length > 0, 'package-lock.json lists no registry packages to verify', errorPrefix)
  const names = [...new Set(locked.map((item) => item.name))].sort()
  const packuments = new Map()
  const failures = []
  let cursor = 0
  const worker = async () => {
    while (cursor < names.length) {
      const name = names[cursor++]
      try {
        const response = await request(npmRegistryUrl(policy, encodeRegistryPackageName(name)), {
          label: `${name} packument`,
          accept: 'application/json',
          authorization,
          environment,
          registryPolicy: policy,
        })
        packuments.set(name, JSON.parse(response.body.toString('utf8')))
      } catch (error) {
        failures.push(`${name}: packument read failed:${String(error?.message || error).slice(0, 200)}`)
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, names.length) }, worker))
  const attested = []
  for (const item of locked) {
    const packument = packuments.get(item.name)
    if (!packument) continue
    const dist = packument.versions?.[item.version]?.dist
    const verdict = verifyRegistrySignature({
      ...item,
      dist,
      publishedAt: packument.time?.[item.version],
      keys,
    })
    if (verdict) failures.push(verdict)
    else if (dist?.attestations) attested.push({ name: item.name, version: item.version, integrity: item.integrity, attestations: dist.attestations })
  }
  invariant(
    failures.length === 0,
    `registry signature verification against the ${keySource === 'mirror' ? "configured mirror's own" : 'official npm'} keys failed for ${failures.length} package(s):\n  ${failures.slice(0, 20).join('\n  ')}`,
    errorPrefix,
  )
  invariant(
    attested.length === 0 || typeof verifyAttestations === 'function',
    `${attested.length} package(s) carry npm attestations but no attestation verifier was given; attestation verification is never skipped`,
    errorPrefix,
  )
  const attestationReceipt = attested.length ? await verifyAttestations(attested) : { verified: 0, bundles: 0 }
  return Object.freeze({
    schemaVersion: 2,
    kind: 'mirror-registry-signature-receipt',
    verified: locked.length,
    packages: names.length,
    keySource,
    attestedPackages: attested.length,
    verifiedAttestationBundles: attestationReceipt.bundles,
    ...(attestationReceipt.skippedPackages ? { skippedAttestationPackages: attestationReceipt.skippedPackages } : {}),
  })
}

// ── attestation(npm 的 provenance / publish attestation)────────────────────────────────────────────────────
// 檢查項目逐條照 npm 11.19.0 內建 pacote 21.5.1 lib/registry.js(verifyAttestations 分支):
//   bundle 的 statement subject[0].name = 這個版本的 purl、subject[0].digest.sha512 = integrity 的 hex;
//   有 keyid(publish attestation)→ 官方公鑰裡要有同 keyid,而且 tlog integratedTime 早於公鑰到期;
//   最後 sigstore.verify(bundle, { keySelector })(DSSE 簽章、Fulcio 憑證鏈、Rekor 透明紀錄,信任根由 TUF 取)。
// 前面幾條是純資料比對,在本行程做;sigstore 那一步在子行程用已驗證的 npm runtime 內附的 sigstore 跑,環境用隔離的那一份。
const NPM_ATTESTATIONS_PATH_PREFIX = '/-/npm/v1/attestations/'

// ── 簽章證明端點回了快取的非 JSON(BL-485,0.1.0-beta.168)──
// 2026-12-13 消費端回報:台灣網路跑全新專案的 setup:all,npm audit signatures 停在
// 「invalid json response body at https://registry.npmjs.org/-/npm/v1/attestations/esbuild@0.28.2 reason: Unexpected token 'O', "OK" is not valid JSON」。
// 163 session 同一台機器重讀:HTTP 200 text/plain 4 bytes「OK」、cf-ray …-TPE、cf-cache-status HIT、一年期快取 —— 壞的是 npm 那家 CDN
// 在這個網路節點的快取,不是套件(同一版在別的節點回 14KB JSON)。要保證的仍是「每個帶來源證明的套件都驗過」,所以不跳過(fail closed);
// DS 能做的是說清楚壞在哪一層、能做什麼:npm 的失敗訊息指到某個 attestations 網址讀不成 JSON 時,DS 自己再讀一次那個網址,
// 把狀態碼、內容型別、大小與開頭、cf-ray(節點)、cf-cache-status、age 印出來,歸成具名的儀器失效 NPM_ATTESTATION_NON_JSON_RULE。
// 鏡像沒轉送公鑰、DS 自己讀來源證明的那條路(verifyLockRegistryAttestations)同一支判定(attestationResponseDiagnosis)。
// 不鎖 esbuild:為了單一 CDN 節點的快取去改所有消費端的依賴不通用,下一個被快取壞的版本照樣卡。
export const NPM_ATTESTATION_NON_JSON_RULE = 'GOV-NPM-REGISTRY-003'
const NPM_INVALID_JSON_ATTESTATION = /invalid json response body at (\S+?\/-\/npm\/v1\/attestations\/\S+?)(?=\s|$)/

/** npm 的錯誤輸出裡「讀不成 JSON」的 attestations 網址;沒有 → null。 */
export function attestationUrlFromNpmError(text) {
  return NPM_INVALID_JSON_ATTESTATION.exec(String(text ?? ''))?.[1] ?? null
}

/**
 * 純函式:attestations 端點的一份回應 → 讀得成 JSON 就 null;讀不成 → 具名的儀器失效訊息(狀態碼、內容型別、大小與開頭、
 * cf-ray 與節點、cf-cache-status、age,以及可做的事)。headers 是 Node 的小寫鍵。
 */
export function attestationResponseDiagnosis({ url, status, headers = {}, body }) {
  const bytes = Buffer.isBuffer(body) ? body : Buffer.from(String(body ?? ''), 'utf8')
  try { JSON.parse(bytes.toString('utf8')); return null } catch { /* 下面說明 */ }
  const header = (name) => {
    const value = headers?.[name]
    return Array.isArray(value) ? value.join(', ') : value === undefined || value === null || value === '' ? '(none)' : String(value)
  }
  const ray = header('cf-ray')
  const pop = /-([A-Z]{3})$/.exec(ray)?.[1] ?? null
  const preview = JSON.stringify(bytes.subarray(0, 40).toString('utf8'))
  return `${NPM_ATTESTATION_NON_JSON_RULE}: instrument failure, not a broken package — the provenance endpoint ${url} answered`
    + ` this network's CDN node with a response that is not JSON: HTTP ${status}, content-type ${header('content-type')},`
    + ` ${bytes.length} bytes starting ${preview}, cf-ray ${ray}${pop ? ` (node ${pop})` : ''}, cf-cache-status ${header('cf-cache-status')},`
    + ` age ${header('age')}. Signature and provenance verification are never skipped. What you can do: run setup again from another`
    + ' network (it reaches another CDN node), or wait until npm purges this cached response.'
}

/**
 * npm audit signatures 失敗之後:輸出指到某個 attestations 網址讀不成 JSON → 再讀一次那個網址並判定(attestationResponseDiagnosis)。
 * 回具名訊息;輸出不是這一種、或這次重讀回的是 JSON → null(照 npm 原文);重讀本身失敗 → 說明重讀失敗的訊息(不猜原因)。
 * authorization 只在網址落在設定的鏡像底下時送(同 verifiedRegistryRequest 的規則:憑證只送往鏡像本身)。
 */
export async function diagnoseNpmAttestationFailure(npmOutput, {
  request = verifiedRegistryRequest,
  environment = process.env,
  registryPolicy = null,
  authorization = null,
} = {}) {
  const url = attestationUrlFromNpmError(npmOutput)
  if (!url) return null
  const underMirror = Boolean(registryPolicy?.mirror && url.startsWith(registryPolicy.registry))
  let response
  try {
    response = await request(url, {
      label: 'attestations endpoint re-read',
      accept: 'application/json',
      allowStatuses: Array.from({ length: 500 }, (_, index) => index + 100),
      authorization: underMirror ? authorization : null,
      environment,
      registryPolicy: underMirror ? registryPolicy : null,
    })
  } catch (error) {
    return `${NPM_ATTESTATION_NON_JSON_RULE}: npm could not read ${url} as JSON, and re-reading it to see which layer failed also failed`
      + ` (${String(error?.message || error).replace(/^GOV-NPM-RUNTIME-001:/, '').slice(0, 200)}); verification is not skipped`
  }
  return attestationResponseDiagnosis({ url, status: response.status, headers: response.headers, body: response.body })
}

/**
 * 跑一次 npm audit signatures(run(onResult) = 呼叫端那一支 runClosedBootstrapStep,要帶 captureStderr 與 onResult);
 * 失敗時照 diagnoseNpmAttestationFailure 換成具名訊息,其餘照原錯誤丟。
 */
export async function runSignatureAuditWithDiagnosis(run, options = {}) {
  let last = null
  try {
    return run((result) => { last = result })
  } catch (error) {
    const diagnosis = await diagnoseNpmAttestationFailure(`${last?.stderr ?? ''}\n${last?.stdout ?? ''}`, options)
    if (!diagnosis) throw error
    throw new Error(`${diagnosis}\n  (${String(error?.message || error)})`)
  }
}

export function npmPackagePurl(name, version) {
  // npm-package-arg toPurl:scope 開頭的 @ 編成 %40
  return `pkg:npm/${String(name).replace(/^@/, '%40')}@${version}`
}

function sha512HexFromIntegrity(integrity) {
  const sha512 = String(integrity || '').split(/\s+/).find((part) => part.startsWith('sha512-'))
  return sha512 ? Buffer.from(sha512.slice('sha512-'.length), 'base64').toString('hex') : null
}

/** 純函式:一份 attestations 回應 + 官方公鑰 → { items(要交給 sigstore 的 bundle), failures(字串) }。 */
export function checkNpmAttestationBundles({ name, version, integrity, body, keys }) {
  const failures = []
  const items = []
  const id = `${name}@${version}`
  const list = Array.isArray(body?.attestations) ? body.attestations : null
  if (!list || list.length === 0) return { items, failures: [`${id}: attestations response lists no attestation`] }
  const expectedDigest = sha512HexFromIntegrity(integrity)
  if (!expectedDigest) return { items, failures: [`${id}: lock integrity has no sha512 digest to compare attestations against`] }
  for (const [index, entry] of list.entries()) {
    const label = `${id} attestation ${index + 1} (${entry?.predicateType || 'unknown predicate'})`
    const envelope = entry?.bundle?.dsseEnvelope
    const signature = Array.isArray(envelope?.signatures) ? envelope.signatures[0] : null
    let statement = null
    try { statement = JSON.parse(Buffer.from(String(envelope?.payload || ''), 'base64').toString('utf8')) } catch { statement = null }
    if (!signature || !statement) { failures.push(`${label}: malformed DSSE envelope`); continue }
    const subject = Array.isArray(statement.subject) ? statement.subject[0] : null
    if (subject?.name !== npmPackagePurl(name, version)) {
      failures.push(`${label}: signed subject ${subject?.name || 'missing'} is not ${npmPackagePurl(name, version)}`)
      continue
    }
    if (subject?.digest?.sha512 !== expectedDigest) {
      failures.push(`${label}: signed sha512 ${subject?.digest?.sha512 || 'missing'} differs from the lock integrity`)
      continue
    }
    const keyid = typeof signature.keyid === 'string' && signature.keyid ? signature.keyid : null
    if (keyid) {
      const key = keys.find((candidate) => candidate.keyid === keyid)
      if (!key) { failures.push(`${label}: keyid ${keyid} has no official public key`); continue }
      const integratedTime = Number(entry.bundle?.verificationMaterial?.tlogEntries?.[0]?.integratedTime) * 1000
      if (key.expires && !(integratedTime < Date.parse(key.expires))) {
        failures.push(`${label}: keyid ${keyid} expired ${key.expires}`)
        continue
      }
    }
    items.push({ id: label, keyid, bundle: entry.bundle })
  }
  return { items, failures }
}

// 子行程本體(--eval,CommonJS):讀 stdin 的 { npmRoot, tufCachePath, keys, items },用 npm runtime 內附的 sigstore 驗每個 bundle,
// stdout 只寫一行 JSON:{ verified, failures: [{ id, message }] } 或 { fatal }(信任根取不到)。
export const NPM_ATTESTATION_VERIFIER_SOURCE = `
const { createRequire } = require('node:module')
const { join } = require('node:path')
let input = ''
process.stdin.setEncoding('utf8')
process.stdin.on('data', (chunk) => { input += chunk })
process.stdin.on('end', async () => {
  const { npmRoot, tufCachePath, keys, items } = JSON.parse(input)
  const sigstore = createRequire(join(npmRoot, 'package.json'))('sigstore')
  const pem = new Map(keys.map((key) => [key.keyid, '-----BEGIN PUBLIC KEY-----\\n' + key.key + '\\n-----END PUBLIC KEY-----']))
  let verifier
  try {
    verifier = await sigstore.createVerifier({ tufCachePath, tufForceCache: false, keySelector: (hint) => pem.get(hint) })
  } catch (error) {
    process.stdout.write(JSON.stringify({ fatal: String((error && error.message) || error) }) + '\\n')
    return
  }
  const failures = []
  for (const item of items) {
    try { await verifier.verify(item.bundle) } catch (error) { failures.push({ id: item.id, message: String((error && error.message) || error) }) }
  }
  process.stdout.write(JSON.stringify({ verified: items.length - failures.length, failures }) + '\\n')
})
`

export async function verifyLockRegistryAttestations({
  packages,
  policy,
  keys,
  cli,
  root,
  authorization = null,
  environment = process.env,
  childEnvironment,
  request = verifiedRegistryRequest,
  runner = spawnSync,
  errorPrefix = 'GOV-NPM-REGISTRY-002',
  timeoutMs = 10 * 60 * 1_000,
}) {
  const failures = []
  const items = []
  for (const item of packages) {
    let pathname = null
    try { pathname = new URL(item.attestations?.url).pathname } catch { pathname = null }
    if (!pathname || !pathname.startsWith(NPM_ATTESTATIONS_PATH_PREFIX)) {
      failures.push(`${item.name}@${item.version}: dist.attestations.url is not an npm attestations endpoint`)
      continue
    }
    const endpoint = pathname.slice(1)
    let body = null
    const tried = []
    for (const [source, url, auth] of [
      ['mirror', npmRegistryUrl(policy, endpoint), authorization],
      ['official', `${GOVERNANCE_DEPENDENCY_REGISTRY}${endpoint}`, null],
    ]) {
      if (source === 'official' && policy.registry === GOVERNANCE_DEPENDENCY_REGISTRY) break
      try {
        const response = await request(url, { label: `${item.name}@${item.version} attestations (${source})`, accept: 'application/json', authorization: auth, environment, registryPolicy: source === 'mirror' ? policy : null })
        // 讀不成 JSON → 具名的儀器失效(BL-485:CDN 節點快取了非 JSON),換下一個來源;都不通時訊息照實列出
        const diagnosis = attestationResponseDiagnosis({ url, status: response.status, headers: response.headers, body: response.body })
        if (diagnosis) throw new Error(diagnosis)
        body = JSON.parse(response.body.toString('utf8'))
        break
      } catch (error) {
        const message = String(error?.message || error).replace(/^GOV-NPM-RUNTIME-001:/, '')
        tried.push(`${source} ${url}: ${message.startsWith(NPM_ATTESTATION_NON_JSON_RULE) ? message : message.slice(0, 160)}`)
      }
    }
    if (!body) {
      failures.push(`${item.name}@${item.version}: attestations unavailable from the mirror and from ${GOVERNANCE_DEPENDENCY_REGISTRY} (${tried.join('; ')})`)
      continue
    }
    const checked = checkNpmAttestationBundles({ ...item, body, keys })
    failures.push(...checked.failures)
    items.push(...checked.items)
  }
  invariant(
    failures.length === 0,
    `npm attestation verification failed for ${failures.length} item(s):\n  ${failures.slice(0, 20).join('\n  ')}`,
    errorPrefix,
  )
  const npmRoot = resolve(cli, '..', '..')
  const tufCachePath = mkdtempSync(join(tmpdir(), 'governance-sigstore-tuf-'))
  try {
    const result = runner(process.execPath, [...verifiedNodeTrustArgs(), '--eval', NPM_ATTESTATION_VERIFIER_SOURCE], {
      cwd: root,
      env: childEnvironment,
      input: JSON.stringify({ npmRoot, tufCachePath, keys, items }),
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
      shell: false,
      timeout: timeoutMs,
      windowsHide: true,
    })
    if (result?.error) throw result.error
    invariant(result?.status === 0, `npm attestation verifier exited ${result?.status}: ${String(result?.stderr || '').slice(-400)}`, errorPrefix)
    let verdict = null
    try { verdict = JSON.parse(String(result.stdout || '').trim().split('\n').at(-1)) } catch { verdict = null }
    invariant(verdict && typeof verdict === 'object', 'npm attestation verifier returned no verdict', errorPrefix)
    invariant(
      !verdict.fatal,
      `Sigstore trusted root is unavailable, so npm attestations cannot be verified (${String(verdict.fatal).slice(0, 300)}); attestation verification is never skipped — allow the Sigstore TUF CDN (tuf-repo-cdn.sigstore.dev) that npm audit signatures also reads`,
      errorPrefix,
    )
    const rejected = Array.isArray(verdict.failures) ? verdict.failures : [{ id: 'verifier', message: 'malformed verdict' }]
    invariant(
      rejected.length === 0 && verdict.verified === items.length,
      `npm attestation verification failed for ${rejected.length} bundle(s):\n  ${rejected.slice(0, 20).map((entry) => `${entry.id}: ${String(entry.message).slice(0, 200)}`).join('\n  ')}`,
      errorPrefix,
    )
    return { verified: packages.length, bundles: items.length }
  } finally {
    rmSync(tufCachePath, { recursive: true, force: true })
  }
}

export async function runPolicyRegistrySignatureAudit({
  root,
  cli,
  environment,
  runner,
  errorPrefix,
  registryPolicy,
  registryCredential,
  baseEnvironment,
  timeoutMs,
  // 呼叫端要 `--json` 結果時(升級重建要 {invalid, missing})自己給:registry → 結果。預設是鎖定安裝的那一步。
  runSignatureAudit,
  readKeys = readRegistrySigningKeys,
  verifyLock = verifyLockRegistrySignatures,
  verifyAttestations = verifyLockRegistryAttestations,
  report = (line) => console.error(line),
  // 封閉網路宣告(BL-511)由呼叫端明說才生效(它們把回傳的 skipped 印進提醒):setup 的兩個呼叫端,0.1.0-beta.164 起加上升級重建
  //(verify-upgrade-evidence.mjs reconstructExpectedUpgrade,BL-516)。沒傳 → 照舊(連不到就 fail closed)。
  allowClosedNetworkSkips = false,
}) {
  const step = { root, environment, runner, errorPrefix, ...(timeoutMs === undefined ? {} : { timeoutMs }) }
  // 預設那一支失敗時照 runSignatureAuditWithDiagnosis 換成具名訊息(BL-485);呼叫端自己給的照它的
  const runNpm = runSignatureAudit
    ?? ((registry) => runSignatureAuditWithDiagnosis(
      (onResult) => runClosedBootstrapStep(process.execPath, verifiedNpmNodeArgv(cli, governanceDependencyNpmSteps(registry)[1]), { ...step, captureStderr: true, onResult }),
      { environment: baseEnvironment, registryPolicy, authorization: registryCredential?.header ?? null },
    ))
  // 直連官方也能宣告封閉網路(BL-516):政策是 mirror:false + closedNetwork:true,要先於「沒有鏡像 → npm audit signatures」那條分出來 ——
  // npm audit signatures 一律先取 Sigstore 信任根,只開 npm 的環境必失敗。
  const closedNetwork = Boolean(allowClosedNetworkSkips && registryPolicy.closedNetwork)
  if (!registryPolicy.mirror && !closedNetwork) {
    return { source: 'official', mode: 'npm-audit-signatures', result: await runNpm(registryPolicy.registry) }
  }
  const authorization = registryCredential?.header ?? null
  const mirrorKeys = await readKeys(registryPolicy.registry, {
    environment: baseEnvironment,
    authorization,
    ...(registryPolicy.mirror ? { registryPolicy } : {}),
  })
  if (closedNetwork) {
    // 消費者宣告封閉網路(BL-511;user 2026-12-14「如果不會傷害到我們也不會造成法律問題就不要擋」):
    // · 不跑 `npm audit signatures`:它一律先向 Sigstore TUF CDN 取信任根(npm 11.19.0 lib/utils/verify-signatures.js:37-41
    //   initTUF;@sigstore/tuf dist/index.js:51 forceCache 預設 false),封閉網路必失敗;也不退回官方(連不到)。
    // · registry 有 -/npm/v1/keys → 用它自己的公鑰,在本行程以同一支 verifyLock(pacote 演算法)驗每個套件的 registry 簽章 ——
    //   npm 對非官方 registry 本來就是這樣:TUF 裡沒有那台 registry 的公鑰就退回它自己的 -/npm/v1/keys(同檔 setKeys)。
    //   信任來源 = 鏡像本身(經鏡像)或官方 registry 經 https(直連官方,BL-516);簽章被改照樣紅。
    // · attestation 要 Sigstore 信任根,封閉網路取不到 → 不擋,記下幾個套件沒驗。鏡像沒有公鑰 → 不擋,記下這次沒驗簽章。
    // 不做「連不到就自動降級」:只有消費者在 governance/npm-registry.json 明寫 closedNetwork 才走這條。
    if (!mirrorKeys.ok) {
      return Object.freeze({
        source: 'closed-network',
        mode: 'skipped',
        skipped: Object.freeze([`registry 簽章:${registryPolicy.mirror ? '鏡像' : '官方 registry '}沒有提供 ${NPM_REGISTRY_KEYS_PATH}(${redactNpmRegistryCredential(mirrorKeys.reason, registryCredential)}),這次沒有驗簽章`]),
      })
    }
    const receipt = await verifyLock({
      root,
      policy: registryPolicy,
      keys: mirrorKeys.keys,
      keySource: registryPolicy.mirror ? 'mirror' : 'official',
      authorization,
      environment: baseEnvironment,
      verifyAttestations: (packages) => Object.freeze({ verified: 0, bundles: 0, skippedPackages: packages.length }),
    })
    report(`ℹ️  封閉網路:以${registryPolicy.mirror ? '鏡像自己' : '官方 registry'}的公鑰驗過 ${receipt.verified} 個套件的 registry 簽章`)
    return Object.freeze({
      source: 'closed-network-mirror-keys',
      mode: 'in-process',
      receipt,
      skipped: Object.freeze(receipt.skippedAttestationPackages
        ? [`來源證明(attestation):${receipt.skippedAttestationPackages} 個套件帶 attestation,驗它要 Sigstore 信任根(tuf-repo-cdn.sigstore.dev),封閉網路取不到,這次沒有驗`]
        : []),
    })
  }
  if (mirrorKeys.ok) {
    return { source: 'mirror', mode: 'npm-audit-signatures', result: await runNpm(registryPolicy.registry) }
  }
  report(`ℹ️  GOV-NPM-REGISTRY-002:鏡像沒有轉送 ${NPM_REGISTRY_KEYS_PATH}(${redactNpmRegistryCredential(mirrorKeys.reason, registryCredential)});改直連官方只讀公鑰`)
  const officialKeys = await readKeys(GOVERNANCE_DEPENDENCY_REGISTRY, { environment: baseEnvironment })
  invariant(
    officialKeys.ok,
    `npm registry signing keys are unavailable: the configured mirror ${registryPolicy.registry} does not serve ${NPM_REGISTRY_KEYS_PATH} (${redactNpmRegistryCredential(mirrorKeys.reason, registryCredential)}) and ${GOVERNANCE_DEPENDENCY_REGISTRY}${NPM_REGISTRY_KEYS_PATH} is unreachable (${officialKeys.reason}); signature verification is never skipped — let the mirror forward ${NPM_REGISTRY_KEYS_PATH} or allow a direct read of that one endpoint`,
    'GOV-NPM-REGISTRY-002',
  )
  const receipt = await verifyLock({
    root,
    policy: registryPolicy,
    keys: officialKeys.keys,
    authorization,
    environment: baseEnvironment,
    verifyAttestations: (packages) => verifyAttestations({
      packages,
      policy: registryPolicy,
      keys: officialKeys.keys,
      cli,
      root,
      authorization,
      environment: baseEnvironment,
      childEnvironment: environment,
      ...(runner ? { runner } : {}),
      errorPrefix: 'GOV-NPM-REGISTRY-002',
    }),
  })
  report(`ℹ️  GOV-NPM-REGISTRY-002:以官方公鑰驗過 ${receipt.verified} 個套件的 registry 簽章、${receipt.attestedPackages} 個套件的 attestation(${receipt.verifiedAttestationBundles} 份 bundle)`)
  // 簽章與 attestation 有任何一筆不過就丟錯;走到這裡 = 兩者都驗過、0 筆 invalid / missing,與 `npm audit signatures --json`
  // 驗過同樣兩件事之後的成功形狀相同。
  return { source: 'official-keys+mirror-packuments', mode: 'in-process', receipt, result: Object.freeze({ invalid: [], missing: [] }) }
}

// npm audit 的 advisory 端點(`/-/npm/v1/security/advisories/bulk`)同一個模式:先問設定的鏡像;鏡像沒轉送(端點錯誤)
// 就直連官方只送這一個 POST;兩條都不通 → fail closed 並指名端點。判定照舊是同一支 evaluateVerifiedHighVulnerabilityAudit。
const ADVISORY_ENDPOINT_FAILURE = 'npm audit advisory endpoint failed:'
export function isAdvisoryEndpointFailure(error) {
  return String(error?.message || '').includes(ADVISORY_ENDPOINT_FAILURE)
}

// fallbackOn:哪一種失敗可以改問官方。鎖定安裝的 --json 稽核能分辨「端點壞了」與「真的有弱點」,只在前者改問;
// provider CLI 的稽核只有結束碼,任何失敗都改問官方一次 —— 真有弱點時官方同樣失敗,照樣擋。
export function runPolicyVulnerabilityAudit({
  registryPolicy,
  run,
  fallbackOn = isAdvisoryEndpointFailure,
  report = (line) => console.error(line),
  // 封閉網路宣告(BL-511):呼叫端先以 probeMirrorAdvisoryEndpoint 問過鏡像的弱點端點,把結果傳進來。
  // 端點在 → 照跑、任何失敗照擋(不退回官方);端點不在 → 不跑、不擋,回 skipped 讓呼叫端印進安裝提醒。
  // 先探再跑,而不是「跑失敗再看像不像端點錯誤」:provider CLI 的稽核只有結束碼,分不出真弱點與端點不在,不能拿失敗當不在。
  closedNetworkAdvisories = null,
}) {
  // 不看 mirror:直連官方的封閉網路宣告(BL-516)同一條 —— 官方的弱點端點在 npm 那台,只開 npm 也連得到,探到就照跑。
  if (closedNetworkAdvisories && registryPolicy.closedNetwork) {
    if (closedNetworkAdvisories.ok) return run(registryPolicy.registry)
    return Object.freeze({
      schemaVersion: 1,
      kind: 'closed-network-vulnerability-audit',
      status: 'skipped-closed-network',
      skipped: Object.freeze([`弱點通報:${registryPolicy.mirror ? '鏡像' : '官方 registry '}沒有提供 ${NPM_REGISTRY_ADVISORIES_PATH}(${String(closedNetworkAdvisories.reason).slice(0, 200)}),這次沒有查弱點通報`]),
    })
  }
  if (!registryPolicy.mirror) return run(GOVERNANCE_DEPENDENCY_REGISTRY)
  try {
    return run(registryPolicy.registry)
  } catch (mirrorError) {
    if (!fallbackOn(mirrorError)) throw mirrorError
    report(`ℹ️  GOV-NPM-REGISTRY-002:鏡像的 advisory 端點不通(${String(mirrorError.message).slice(0, 200)});改直連官方只送 -/npm/v1/security/advisories/bulk`)
    try {
      return run(GOVERNANCE_DEPENDENCY_REGISTRY)
    } catch (officialError) {
      if (!fallbackOn(officialError)) throw officialError
      throw new Error(`GOV-NPM-REGISTRY-002:npm audit failed against both advisory endpoints: the configured mirror ${registryPolicy.registry}-/npm/v1/security/advisories/bulk (${String(mirrorError.message).slice(0, 200)}) and ${GOVERNANCE_DEPENDENCY_REGISTRY}-/npm/v1/security/advisories/bulk (${String(officialError.message).slice(0, 200)}); the vulnerability audit is never skipped`)
    }
  }
}

export async function runVerifiedGovernanceDependencyBootstrap({
  root: rootPath,
  platform = process.platform,
  nodeVersion = process.versions.node,
  baseEnvironment = process.env,
  runner = spawnSync,
  runtimeFactory = prepareVerifiedExactNpmRuntime,
  authorityPaths,
  expectedNpmrcLines,
  validateRoleRepository = () => {},
  afterStage = () => {},
  errorPrefix = 'GOV-DEPENDENCY-BOOTSTRAP-001',
  vulnerabilityPolicy = 'enforce',
  report = (line) => console.error(line),
} = {}) {
  invariant(GOVERNANCE_VULNERABILITY_POLICIES.includes(vulnerabilityPolicy), `unsupported vulnerability policy:${String(vulnerabilityPolicy)}`, errorPrefix)
  const root = realpathSync(resolve(rootPath))
  assertNoRootNpmShrinkwrap(root, { errorPrefix })
  const bootstrapRuntime = assertGovernanceBootstrapRuntime({
    platform,
    nodeVersion,
    runner,
    nodeExecutable: process.execPath,
    repoRoot: root,
    errorPrefix,
  })
  assertClosedProjectNpmConfig(root, expectedNpmrcLines, { errorPrefix })
  await validateRoleRepository(root)
  // 下載來源(BL-217):只讀 repo 提交的 governance/npm-registry.json;憑證從**原始**環境依設定指名的那一個來源取。
  const registryPolicy = readNpmRegistryPolicy(root)
  const registryCredential = resolveNpmRegistryCredential(registryPolicy, { environment: baseEnvironment })
  if (registryPolicy.mirror || registryPolicy.closedNetwork) report(`ℹ️  npm 下載來源:${describeNpmRegistryPolicy(registryPolicy)}`)
  // 明文 http 的限制與封閉網路宣告下「這次沒做的檢查」(BL-511):不擋、不要求確認,收在一起,步驟跑完(成敗都)印成同一個區塊
  const skippedChecks = []
  const npmSteps = governanceDependencyNpmSteps(registryPolicy.registry)
  const historicalOverlay = acceptsHistoricalNpmOverlay(vulnerabilityPolicy)
  const expectedNpm = resolveExactNpmRuntimeContract(root, { historicalOverlay, registryPolicy })
  // 認證清單(BL-582):DS 鎖現行 11.21.3、消費端契約本版仍是 11.19.0;兩者都由 resolveExactNpmRuntimeContract 綁修補層原裝版本。
  invariant(GOVERNANCE_DEPENDENCY_CERTIFIED_NPM_VERSIONS.includes(expectedNpm.version), `npm runtime must be one certified exact version(${GOVERNANCE_DEPENDENCY_CERTIFIED_NPM_VERSIONS.join(' / ')}); found ${expectedNpm.version}`, errorPrefix)
  const snapshot = captureBootstrapAuthority(root, authorityPaths, { errorPrefix })
  const isolated = createIsolatedGovernanceNpmEnvironment(baseEnvironment, {
    errorPrefix,
    toolProfile: bootstrapRuntime.toolProfile,
    registryPolicy,
    registryCredential,
  })
  let npmRuntime = null
  let installedOverlayReceipt = null
  let auditReceipt = null
  let signatureReceipt = null
  try {
    npmRuntime = await runtimeFactory({
      repositoryRoot: root,
      env: isolated.env,
      runner,
      historicalOverlay,
      ...(registryPolicy.mirror ? { registryPolicy, registryCredential } : {}),
    })
    try { assertVerifiedExactNpmRuntimeCapability(npmRuntime, expectedNpm) } catch (error) {
      invariant(false, error?.message || 'verified exact npm runtime factory returned an invalid capability', errorPrefix)
    }
    for (let index = 0; index < npmSteps.length; index += 1) {
      const args = npmSteps[index]
      if (index === 2) {
        const closedNetworkAdvisories = registryPolicy.closedNetwork
          ? await probeMirrorAdvisoryEndpoint(registryPolicy, { environment: baseEnvironment, authorization: registryCredential?.header ?? null })
          : null
        auditReceipt = runVulnerabilityAuditUnderPolicy(vulnerabilityPolicy, () => runPolicyVulnerabilityAudit({
          registryPolicy,
          report,
          closedNetworkAdvisories,
          run: (registry) => runVerifiedHighVulnerabilityAudit(process.execPath, verifiedNpmNodeArgv(npmRuntime.cli, governanceDependencyNpmSteps(registry)[2]), {
            root,
            environment: isolated.env,
            runner,
            npmRuntime,
            installedOverlayReceipt,
            errorPrefix,
            registry,
            untriagedRuntimeAdvisories: vulnerabilityPolicy === CONSUMER_RELEASE_VULNERABILITY_POLICY ? 'report' : 'fail',
          }),
        }), { errorPrefix })
        skippedChecks.push(...(auditReceipt?.skipped ?? []))
        for (const line of consumerReleaseAdvisoryNotice(auditReceipt)) report(line)
      } else if (index === 1 && (registryPolicy.mirror || registryPolicy.closedNetwork)) {
        // 直連官方的封閉網路宣告(BL-516)也走這條:runPolicyRegistrySignatureAudit 封閉網路分支(不跑要 Sigstore 的 npm audit signatures)
        signatureReceipt = await runPolicyRegistrySignatureAudit({
          root,
          cli: npmRuntime.cli,
          environment: isolated.env,
          runner,
          errorPrefix,
          registryPolicy,
          registryCredential,
          baseEnvironment,
          report,
          allowClosedNetworkSkips: true,
        })
        skippedChecks.push(...(signatureReceipt?.skipped ?? []))
      } else if (index === 0) {
        // npm ci:暫時性網路錯誤重試(BL-121;判法見 isTransientInstallFailure)
        runClosedInstallStepWithTransientRetry(process.execPath, verifiedNpmNodeArgv(npmRuntime.cli, args), { root, environment: isolated.env, runner, errorPrefix })
        installedOverlayReceipt = npmRuntime.applyInstalledSecurityOverlay(root)
      } else if (index === 1) {
        // 官方 registry 的 npm audit signatures:失敗時讀回 attestations 端點、換成具名訊息(BL-485);照舊不跳過
        await runSignatureAuditWithDiagnosis(
          (onResult) => runClosedBootstrapStep(process.execPath, verifiedNpmNodeArgv(npmRuntime.cli, args), { root, environment: isolated.env, runner, errorPrefix, captureStderr: true, onResult }),
          { environment: baseEnvironment },
        )
      } else {
        runClosedBootstrapStep(process.execPath, verifiedNpmNodeArgv(npmRuntime.cli, args), { root, environment: isolated.env, runner, errorPrefix })
      }
      assertBootstrapAuthorityUnchanged(root, snapshot, { errorPrefix })
      assertClosedProjectNpmConfig(root, expectedNpmrcLines, { errorPrefix })
      await validateRoleRepository(root)
      await afterStage({ index, args: [...args], root })
    }
    return {
      root,
      toolchain: npmRuntime.toolchain,
      securityOverlay: installedOverlayReceipt,
      vulnerabilityAudit: auditReceipt,
      ...(registryPolicy.mirror ? { registry: Object.freeze({
        mirror: registryPolicy.registry,
        signatures: Object.freeze({
          source: signatureReceipt?.source,
          mode: signatureReceipt?.mode,
          ...(signatureReceipt?.receipt ? { receipt: signatureReceipt.receipt } : {}),
        }),
      }) } : {}),
      steps: ['verified-exact-npm-runtime', 'locked-install', 'signature-audit', 'vulnerability-audit'],
      ...(skippedChecks.length ? { skippedChecks: Object.freeze([...skippedChecks]) } : {}),
    }
  } finally {
    for (const line of npmRegistryInstallNotices(registryPolicy, { skipped: skippedChecks })) report(line)
    try { npmRuntime?.cleanup?.() } finally { isolated.cleanup() }
  }
}

// ── 差集式弱點稽核(2026-09-29 OE6 立於 install-candidate-dependencies.mjs;2026-09-30 搬來共用 lib,consumer 升級交易也用)────────────────────────────────────────────────
//
// 原本這裡對候選跑 enforce 稽核(exact-shape 認列;任何新 advisory 一律 fail closed)。那道判準的 owner 是 protected main
// 自己的 CI(lib/governance-dependency-bootstrap.mjs);放在 anchor 裡有一個結構性後果:anchor 執行的是 **base 的**腳本,
// base 不可能認得之後才登記的 advisory —— 上游 2026-09-28 對 npm 內建 ip-address / undici 發新通報那天,每個 PR 的 anchor 都紅,
// 連「把新形狀認列進 bootstrap」的修復 PR 也被 anchor 擋住(它的候選樹跟 main 一模一樣,只是 base 的 exact-shape 不認得)。
// anchor 要回答的問題只有一個:**候選相對 protected main 有沒有新增弱點**。所以改成兩棵樹各跑一次同樣的 `npm audit --json`
// (同一時刻、同一份 advisory 資料庫、同一個 verified npm),取差集:
//   · 候選有、base 沒有的(套件 × advisory)→ 擋(GOV-CANDIDATE-DEPS-002,逐筆點名 advisory URL);
//   · 兩邊都有的 → 繼承自 main,印出、進 receipt、不擋(main 的既有狀態由 main 自己的 CI 與 OE15 認列 / overlay 負責);
//   · base 有、候選沒有的 → 修好了,印出。
// **任一邊的稽核結果不是合格的報告(非 JSON / advisory 端點錯誤 / schema 不對 / 退出碼不是 0|1)→ 一律紅**:
// base 壞掉不得讀成「base 沒有弱點」(那會把候選的每一筆都判成新增),也不得讀成略過(M37)。
// 差集只用本檔(base 的腳本)算;候選程式碼一行都不執行(它只是被 audit 的資料)。
const differentialAuditArgs = (registry) => Object.freeze(['audit', '--audit-level=high', '--json', `--registry=${registry}`])
export const DIFFERENTIAL_AUDIT_DEFAULT_PREFIX = 'GOV-CANDIDATE-DEPS-002'

/**
 * 純函式:`npm audit --json`(auditReportVersion 2)→ Map<套件, {severity, range, advisories:Set<advisory URL 或 source>,
 * advisoryRanges:Map<同一個鍵, 該則通報的受影響範圍>, nodes:節點路徑, viaNames:經由哪些套件受影響}>。
 * nodes / advisoryRanges / viaNames 只給 diffAuditFindings 的修補層口徑用(見該函式說明)。
 */
export function parseAuditFindings(stdout, label = 'candidate', prefix = DIFFERENTIAL_AUDIT_DEFAULT_PREFIX) {
  let report
  try { report = JSON.parse(String(stdout || '')) } catch {
    throw new Error(`${prefix}:${label} npm audit did not produce JSON`)
  }
  if (!report || typeof report !== 'object' || Array.isArray(report)) throw new Error(`${prefix}:${label} npm audit did not produce a JSON object`)
  if (report.auditReportVersion === undefined) {
    // registry 的 advisory 服務掛掉時吐的是錯誤物件(parse 得過、沒有 auditReportVersion);訊息形狀對齊 bootstrap,
    // 讓 isTransientAdvisoryEndpointFailure 認得出「暫時性網路錯誤」而重試。
    const summary = typeof report.message === 'string'
      ? `advisory endpoint failed:${report.message.slice(0, 200)}`
      : `unrecognised audit payload(keys:${Object.keys(report).slice(0, 12).join(',') || '<none>'})`
    throw new Error(`${prefix}:${label} npm audit ${summary}`)
  }
  if (report.auditReportVersion !== 2 || !report.vulnerabilities || typeof report.vulnerabilities !== 'object' || Array.isArray(report.vulnerabilities)) {
    throw new Error(`${prefix}:${label} npm audit JSON schema is unsupported`)
  }
  const findings = new Map()
  for (const [name, finding] of Object.entries(report.vulnerabilities)) {
    if (!finding || typeof finding !== 'object' || finding.name !== name || !Array.isArray(finding.via)) {
      throw new Error(`${prefix}:${label} npm audit finding is malformed:${name}`)
    }
    const advisories = new Set()
    const advisoryRanges = new Map()
    const viaNames = []
    for (const via of finding.via) {
      if (typeof via === 'string') { // 經由別的套件傳染:那個套件自己有一筆,advisory 記在它那裡
        viaNames.push(via)
        continue
      }
      if (!via || typeof via !== 'object' || (!Number.isInteger(via.source) && typeof via.url !== 'string')) {
        throw new Error(`${prefix}:${label} npm audit advisory is malformed:${name}`)
      }
      const key = typeof via.url === 'string' && via.url ? via.url : `source:${via.source}`
      advisories.add(key)
      if (typeof via.range === 'string') advisoryRanges.set(key, via.range)
    }
    const nodes = Array.isArray(finding.nodes) ? finding.nodes.filter((node) => typeof node === 'string') : []
    findings.set(name, { severity: String(finding.severity ?? 'unknown'), range: String(finding.range ?? ''), advisories, advisoryRanges, nodes, viaNames })
  }
  return findings
}

// ── 修補層口徑(2026-11-28,workspace 0.1.0-beta.151 → 152 升級被誤擋)────────────────────────────────────────────
// npm audit 讀的是**鎖檔**(arborist loadVirtual),不是磁碟。npm 內附的 tar / brace-expansion 在磁碟上一律被修補層換成
// 修過的版本(verified-exact-npm-runtime.mjs 的 NPM_RUNTIME_*OVERLAY_* 常數;setup:all、升級交易、anchor 都套同一份),
// 鎖檔記哪個版本卻取決於「最後一次 npm install 時磁碟上是什麼」:原裝磁碟上跑 → 記原裝(7.5.19 / 5.0.7);套過修補層的
// 磁碟上跑(setup:all 或 sync-all 發佈的 node_modules 之後再一般 npm install)→ 記修補層版本(7.5.22 / 5.0.12)。
// 升級交易的 base 稽核讀 consumer 的鎖檔、candidate 稽核讀交易在原裝磁碟上重算的鎖檔,於是同一份磁碟內容被比成
// 「base 沒有、candidate 有」→ GOV-UPGRADE-DEPENDENCY-001 package-not-vulnerable-in-base。
// 要保證的性質是「這次升級讓**實際裝出來的樹**多了弱點嗎」(M37:鎖檔記的內附版本只是代理)。所以兩邊用同一個口徑:
// 只對「修補層那幾個 slot」—— 節點**剛好只有** npm 內附那一份(node_modules/npm/<slot target>)—— 拿掉範圍不含修補層版本的
// 那幾則通報(磁碟上就是那個版本,已修);範圍含修補層版本的通報照留(修補層沒修到,照舊比)。拿完沒有通報、也沒有
// 經由別的套件受影響 → 整筆移出比較,另列 overlayRemediated 印出。其餘一律照舊嚴格:別的套件、同名但有別的節點
//(一般相依那份)、範圍解析不了(當成含修補層版本)。slot 只在 diffAuditFindings 內由已驗過的安裝 receipt 推導
//(verified-exact-npm-runtime.mjs npmBundledSecurityOverlaySlots),呼叫端不能自帶清單,本檔也不另寫一份。
// base 那邊在交易裡稽核時磁碟還沒套修補層,但對 base 正規化只會從 base 拿掉通報 —— 只會讓候選更容易被判「新增」,不會放寬;
// 放寬只發生在候選那邊,而候選的修補層在稽核前已套上並驗過(installedOverlayReceipt)。
function overlayExcludes(range, version) {
  if (typeof range !== 'string' || !range.trim()) return false
  try { return !metavulnerabilityRangeCovers(range, version) } catch { return false }
}

// 2026-12-02(GHSA-25mm):tar 那筆的節點變成「修補層那份(node_modules/npm-runtime-tar-patch)+ npm 內附那份」兩個。
// 不認這個形狀的話:base 鎖檔記修補層版本(25mm 一則)、候選記原裝(r292 + 25mm)→ r292 被判 new-advisory 誤擋(11-28 錨例
// 重現)。兩節點只在 slot.aliasNode 存在(receipt 的 auditClosure 驗過修補層那份在磁碟上剛好是修補層版本)時才認,
// 節點集合必須剛好是 { aliasNode, node };多一個、換一個、或 receipt 沒驗過修補層那份 → 照舊嚴格。
function isOverlaySlotNodeSet(nodes, slot) {
  if (nodes.length === 1) return nodes[0] === slot.node
  return typeof slot.aliasNode === 'string'
    && nodes.length === 2
    && nodes.includes(slot.node)
    && nodes.includes(slot.aliasNode)
}

function normalizeOverlaySlotFindings(findings, overlaySlots) {
  const normalized = new Map()
  const remediated = []
  for (const [name, finding] of findings) {
    const slot = overlaySlots.find((entry) => entry.package === name)
    const nodes = Array.isArray(finding.nodes) ? finding.nodes : []
    if (!slot || !isOverlaySlotNodeSet(nodes, slot)) {
      normalized.set(name, finding)
      continue
    }
    const kept = new Set()
    const fixed = []
    for (const advisory of finding.advisories) {
      if (overlayExcludes(finding.advisoryRanges?.get(advisory), slot.version)) fixed.push(advisory)
      else kept.add(advisory)
    }
    if (fixed.length) remediated.push({ name, node: slot.node, overlayVersion: slot.version, severity: finding.severity, range: finding.range, advisories: fixed.sort() })
    if (kept.size === 0 && fixed.length && !(finding.viaNames?.length)) continue
    normalized.set(name, fixed.length ? { ...finding, advisories: kept } : finding)
  }
  return { findings: normalized, remediated }
}

/**
 * 純函式:候選相對 base 的差集。只有 introduced 會擋。
 * installedOverlayReceipt(選填):候選樹上 applyInstalledSecurityOverlay / verifyInstalledSecurityOverlay 回的已驗 receipt。
 * 有傳 → slot 由 npmBundledSecurityOverlaySlots 從它推導(不是現行修補層就 fail closed),兩邊先用同一個修補層口徑正規化
 *(見上方「修補層口徑」),修補層已修的通報列進 overlayRemediated(只印不擋)。不傳 = 不正規化(舊行為)。
 */
export function diffAuditFindings(base, candidate, { installedOverlayReceipt } = {}) {
  const overlaySlots = installedOverlayReceipt === undefined ? [] : npmBundledSecurityOverlaySlots(installedOverlayReceipt)
  const byName = (left, right) => (left.name < right.name ? -1 : left.name > right.name ? 1 : 0)
  const baseSide = normalizeOverlaySlotFindings(base, overlaySlots)
  const candidateSide = normalizeOverlaySlotFindings(candidate, overlaySlots)
  base = baseSide.findings
  candidate = candidateSide.findings
  const introduced = []
  const inherited = []
  for (const [name, finding] of candidate) {
    const baseline = base.get(name)
    const advisories = [...finding.advisories].sort()
    if (!baseline) {
      introduced.push({ name, severity: finding.severity, range: finding.range, advisories, reason: 'package-not-vulnerable-in-base' })
      continue
    }
    const fresh = advisories.filter((advisory) => !baseline.advisories.has(advisory))
    if (fresh.length) introduced.push({ name, severity: finding.severity, range: finding.range, advisories: fresh, reason: 'new-advisory' })
    else inherited.push({ name, severity: finding.severity, range: finding.range, advisories })
  }
  const resolved = [...base.keys()].filter((name) => !candidate.has(name)).sort()
  return Object.freeze({
    introduced: introduced.sort(byName),
    inherited: inherited.sort(byName),
    resolved,
    overlayRemediated: candidateSide.remediated.sort(byName),
  })
}

export function runAuditFindingsJson(cli, root, {
  environment,
  runner = spawnSync,
  label,
  prefix = DIFFERENTIAL_AUDIT_DEFAULT_PREFIX,
  retryLimit = GOVERNANCE_AUDIT_TRANSIENT_RETRY_LIMIT,
  backoffMs = GOVERNANCE_AUDIT_TRANSIENT_BACKOFF_MS,
  sleep = sleepSync,
  report = (line) => console.error(line),
  registry = GOVERNANCE_DEPENDENCY_REGISTRY,
} = {}) {
  for (let attempt = 1; ; attempt += 1) {
    const result = runner(process.execPath, verifiedNpmNodeArgv(cli, differentialAuditArgs(registry)), {
      cwd: root,
      env: { ...environment, NPM_CONFIG_REGISTRY: registry, NPM_CONFIG_IGNORE_SCRIPTS: 'true', NPM_CONFIG_STRICT_SSL: 'true' },
      encoding: 'utf8',
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 30 * 60 * 1_000,
      windowsHide: true,
    })
    if (result?.error) throw result.error
    if (!Number.isInteger(result?.status) || (result.status !== 0 && result.status !== 1)) {
      throw new Error(`${prefix}:${label} npm audit returned an invalid exit status:${String(result?.status)}`)
    }
    try {
      const findings = parseAuditFindings(result.stdout, label, prefix)
      return { findings, rawAuditSha256: createHash('sha256').update(Buffer.from(String(result.stdout || ''))).digest('hex') }
    } catch (error) {
      if (!isTransientAdvisoryEndpointFailure(error) || attempt >= retryLimit) throw error
      const wait = backoffMs * attempt
      report(`⚠️  ${prefix}:${label} npm audit advisory endpoint transient failure(attempt ${attempt}/${retryLimit}),retrying in ${wait}ms`)
      sleep(wait)
    }
  }
}

/**
 * 差集的裁決與報告(兩個呼叫端共用):inherited / resolved 只印不擋,introduced 逐筆點名後擋。
 * 呼叫端:DS 的 anchor 候選安裝(本檔 runDifferentialVulnerabilityAudit)與 consumer 升級交易的重建
 *(verify-upgrade-evidence.mjs reconstructExpectedUpgrade)。
 */
export function assertNoIntroducedAuditFindings(diff, {
  prefix = DIFFERENTIAL_AUDIT_DEFAULT_PREFIX,
  subject = 'candidate',
  baseLabel = 'protected main',
  report = (line) => console.error(line),
} = {}) {
  for (const item of diff.inherited) report(`·  繼承自 ${baseLabel}(不擋;owner 是 ${baseLabel} 自己的 CI / 安全更新):${item.name} ${item.severity} ${item.range} ← ${item.advisories.join(', ')}`)
  for (const item of diff.overlayRemediated || []) report(`·  修補層已修(不擋;${item.node} 在磁碟上是 ${item.overlayVersion},兩邊同一口徑):${item.name} ${item.severity} ${item.range} ← ${item.advisories.join(', ')}`)
  for (const name of diff.resolved) report(`·  ${subject} 已修掉:${name}`)
  if (diff.introduced.length) {
    const lines = diff.introduced.map((item) => `${item.name} ${item.severity} ${item.range}(${item.reason})← ${item.advisories.join(', ') || '(經由其他套件)'}`)
    throw new Error(`${prefix}:${subject} introduces ${diff.introduced.length} vulnerability finding(s) that ${baseLabel} does not have:\n  ${lines.join('\n  ')}`)
  }
}

export function runDifferentialVulnerabilityAudit({
  cli,
  trustedRoot,
  candidate,
  environment,
  runner = spawnSync,
  retryLimit = GOVERNANCE_AUDIT_TRANSIENT_RETRY_LIMIT,
  backoffMs = GOVERNANCE_AUDIT_TRANSIENT_BACKOFF_MS,
  sleep = sleepSync,
  report = (line) => console.error(line),
} = {}) {
  const common = { environment, runner, retryLimit, backoffMs, sleep, report }
  const base = runAuditFindingsJson(cli, trustedRoot, { ...common, label: 'protected-base' })
  const head = runAuditFindingsJson(cli, candidate, { ...common, label: 'candidate' })
  const diff = diffAuditFindings(base.findings, head.findings)
  assertNoIntroducedAuditFindings(diff, { report })
  return Object.freeze({
    schemaVersion: 1,
    kind: 'candidate-differential-vulnerability-audit-receipt',
    status: 'passed',
    policy: 'block-only-findings-introduced-relative-to-protected-base',
    base: Object.freeze({ root: trustedRoot, findings: base.findings.size, rawAuditSha256: base.rawAuditSha256 }),
    candidate: Object.freeze({ root: candidate, findings: head.findings.size, rawAuditSha256: head.rawAuditSha256 }),
    introduced: Object.freeze([]),
    inherited: Object.freeze(diff.inherited.map((item) => Object.freeze({ ...item, advisories: Object.freeze(item.advisories) }))),
    resolved: Object.freeze(diff.resolved),
  })
}
