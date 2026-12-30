#!/usr/bin/env node
// BL-217:可設定的 npm registry 鏡像 —— 解析、比對、憑證、隔離環境、簽章 / 稽核 / 來源證明的退路,逐項兩面對照。
// 不連網:鏡像與官方都以注入的假函式或本機假鏡像(scripts/lib/fake-npm-mirror.mjs,http 只在這裡用)代替。
// 連網的端到端在 CI 的共用安裝驗證 scripts/lib/registry-install-runner.mjs(.github/workflows/ci.yml
// verify-fresh-consumer job):全新專案經 TLS 假鏡像 npm 安裝 + setup:all + build + 三個對照組,另有要 token 的鏡像、
// 明文 http、封閉網路各一輪(各一個全新專案),每一輪的對照組列在該閘檔頭 @gate-contract。

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash, createSign, generateKeyPairSync } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import {
  A11Y_NOT_MEASURED_RULE,
  CANONICAL_NPM_REGISTRY,
  CANONICAL_NPM_REGISTRY_POLICY,
  NPM_REGISTRY_CONFIG_PATH,
  a11yNotMeasuredNotice,
  describeNpmRegistryPolicy,
  isRegistryTarballForPolicy,
  normalizeNpmRegistryUrl,
  npmRegistryInstallNotices,
  parseNpmRegistryConfig,
  readNpmRegistryPolicy,
  redactNpmRegistryCredential,
  replaceRegistryHost,
  resolveNpmRegistryCredential,
} from '../../lib/npm-registry-mirror.mjs'
import {
  GOVERNANCE_DEPENDENCY_NPM_STEPS,
  NPM_ATTESTATION_NON_JSON_RULE,
  attestationResponseDiagnosis,
  attestationUrlFromNpmError,
  confirmMissingPublishAttestations,
  readVerifiedAttestations,
  checkNpmAttestationBundles,
  createIsolatedGovernanceNpmEnvironment,
  npmPackagePurl,
  governanceDependencyNpmSteps,
  probeMirrorAdvisoryEndpoint,
  readRegistrySigningKeys,
  registryLockedPackages,
  runPolicyRegistrySignatureAudit,
  runPolicyVulnerabilityAudit,
  runSignatureAuditWithDiagnosis,
  verifyLockRegistryAttestations,
  verifyLockRegistrySignatures,
  verifyRegistrySignature,
} from '../../lib/governance-dependency-bootstrap.mjs'
import { fetchNpmAttestationReadback, verifiedProvenanceStatement } from '../../verify-upgrade-provenance.mjs'

const MIRROR = 'https://artifactory.example.com/artifactory/api/npm/npm-remote/'
const scratch = () => realpathSync(mkdtempSync(join(tmpdir(), 'npm-registry-mirror-test-')))
const MIRROR_PROGRAM = fileURLToPath(new URL('../../lib/fake-npm-mirror.mjs', import.meta.url))
const repoWith = (config) => {
  const root = scratch()
  if (config !== undefined) {
    mkdirSync(join(root, 'governance'))
    writeFileSync(join(root, NPM_REGISTRY_CONFIG_PATH), typeof config === 'string' ? config : JSON.stringify(config))
  }
  return root
}
const mirrorPolicy = (extra = {}) => readNpmRegistryPolicy(repoWith({ schemaVersion: 1, registry: MIRROR, ...extra }))

test('registry URL normalization: https or http (BL-511), no credentials / query / fragment / dot segments / other schemes, trailing slash added', () => {
  assert.equal(normalizeNpmRegistryUrl('https://Nexus.Example.com/repository/npm-all'), 'https://nexus.example.com/repository/npm-all/')
  assert.equal(normalizeNpmRegistryUrl('https://npm.example.com:8443/'), 'https://npm.example.com:8443/')
  assert.equal(normalizeNpmRegistryUrl('https://npm.example.com:443/x/'), 'https://npm.example.com/x/')
  // BL-511:http 照收(封閉網路的公司 registry),同一套正規化
  assert.equal(normalizeNpmRegistryUrl('http://Nexus.Example.com:8081/repository/npm-all'), 'http://nexus.example.com:8081/repository/npm-all/')
  assert.equal(normalizeNpmRegistryUrl('http://npm.example.com:80/x/'), 'http://npm.example.com/x/')
  for (const [value, pattern] of [
    ['ftp://nexus.example.com/repository/npm-all/', /must use https:\/\/ or http:\/\//],
    ['file:///srv/npm/', /must use https:\/\/ or http:\/\//],
    ['https://user:secret@nexus.example.com/repository/', /must not embed credentials/],
    ['http://user:secret@nexus.example.com:8081/repository/', /must not embed credentials/],
    ['http://token@nexus.example.com/repository/', /must not embed credentials/],
    ['http://nexus.example.com/repository/?a=1', /query or fragment/],
    ['https://token@nexus.example.com/repository/', /must not embed credentials/],
    ['https://nexus.example.com/repository/?a=1', /query or fragment/],
    ['https://nexus.example.com/repository/#x', /query or fragment/],
    ['https://nexus.example.com/a/../b/', /segments/],
    ['https://nexus.example.com//npm/', /segments/],
    ['https://nexus.example.com/ npm/', /whitespace/],
    ['', /non-empty/],
  ]) {
    assert.throws(() => normalizeNpmRegistryUrl(value), (error) => pattern.test(error.message) && error.message.startsWith('GOV-NPM-REGISTRY-001:'), value)
    // 錯誤訊息不得回顯帳密
    assert.throws(() => normalizeNpmRegistryUrl(value), (error) => !error.message.includes('secret'))
  }
})

test('a long mirror URL is bounded by the config file size, not by a second URL limit', () => {
  // 網址只來自設定檔:放得進檔案上限的長網址照收,把檔撐過上限的擋
  const longUrl = (length) => `https://nexus.example.com/${'a'.repeat(length)}/`
  assert.equal(readNpmRegistryPolicy(repoWith({ schemaVersion: 1, registry: longUrl(3000) })).registry, longUrl(3000))
  assert.throws(() => readNpmRegistryPolicy(repoWith({ schemaVersion: 1, registry: longUrl(17000) })), /bounded single-link regular file/)
  assert.throws(() => normalizeNpmRegistryUrl(42), /non-empty URL string/)
})

test('config schema is closed; the official registry is refused unless it declares a closed network (BL-516); auth references only a name, never a value', () => {
  assert.deepEqual(parseNpmRegistryConfig({ schemaVersion: 1, registry: MIRROR }), { schemaVersion: 1, registry: MIRROR, auth: null, closedNetwork: false, playwrightBrowserMirror: null })
  assert.equal(parseNpmRegistryConfig({ schemaVersion: 1, registry: MIRROR, closedNetwork: true }).closedNetwork, true)
  // BL-516 直連官方、只連得到 npm:只有「https 官方網址 + closedNetwork: true、不帶 auth」這一個組合收
  assert.deepEqual(parseNpmRegistryConfig({ schemaVersion: 1, registry: 'https://registry.npmjs.org', closedNetwork: true }), { schemaVersion: 1, registry: CANONICAL_NPM_REGISTRY, auth: null, closedNetwork: true, playwrightBrowserMirror: null })
  assert.equal(parseNpmRegistryConfig({ schemaVersion: 1, registry: MIRROR, auth: { kind: 'environment-variable', name: 'ARTIFACTORY_NPM_TOKEN' } }).auth.name, 'ARTIFACTORY_NPM_TOKEN')
  assert.equal(parseNpmRegistryConfig({ schemaVersion: 1, registry: MIRROR, auth: { kind: 'user-npmrc' } }).auth.kind, 'user-npmrc')
  for (const [value, pattern] of [
    [{ schemaVersion: 1, registry: MIRROR, token: 'x' }, /unknown key:token/],
    [{ schemaVersion: 2, registry: MIRROR }, /schemaVersion must be 1/],
    [{ registry: MIRROR }, /missing schemaVersion/],
    [{ schemaVersion: 1, registry: 'https://registry.npmjs.org' }, /names the official registry/],
    [{ schemaVersion: 1, registry: 'http://registry.npmjs.org/' }, /names the official registry/],
    // 對照組(BL-516):官方網址 + 宣告,但寫成 http → 照擋(官方只走 https);帶 auth → 擋(官方不收登入)
    [{ schemaVersion: 1, registry: 'http://registry.npmjs.org/', closedNetwork: true }, /names the official registry; delete the file .* "closedNetwork": true when only npm is reachable/],
    [{ schemaVersion: 1, registry: 'https://registry.npmjs.org/', closedNetwork: true, auth: { kind: 'user-npmrc' } }, /names the official registry, which takes no auth/],
    // BL-511 只放寬 scheme,不加任何新鍵(不設放行名單)
    [{ schemaVersion: 1, registry: 'http://nexus.example.com:8081/', unsafeHttpAllowlist: ['nexus.example.com:8081'] }, /unknown key:unsafeHttpAllowlist/],
    [{ schemaVersion: 1, registry: MIRROR, auth: { kind: 'environment-variable', name: 'npm_config_token' } }, /upper-case environment variable/],
    [{ schemaVersion: 1, registry: MIRROR, auth: { kind: 'environment-variable', name: 'NPM_CONFIG__AUTH' } }, /outside NPM_CONFIG_/],
    [{ schemaVersion: 1, registry: MIRROR, auth: { kind: 'environment-variable', name: 'TOKEN', value: 'secret' } }, /unknown key:value/],
    [{ schemaVersion: 1, registry: MIRROR, auth: { kind: 'user-npmrc', name: 'X' } }, /takes no name/],
    [{ schemaVersion: 1, registry: MIRROR, auth: { kind: 'inline' } }, /auth.kind must be one of/],
  ]) assert.throws(() => parseNpmRegistryConfig(value), pattern, JSON.stringify(value))
})

test('the policy is read only from the committed file: absent = official (byte-identical steps), present = mirror, unsafe files fail closed', () => {
  const previous = process.env.NPM_CONFIG_REGISTRY
  process.env.NPM_CONFIG_REGISTRY = 'https://attacker.example/'
  try {
    assert.equal(readNpmRegistryPolicy(repoWith()), CANONICAL_NPM_REGISTRY_POLICY, '環境變數不得改變來源')
  } finally {
    if (previous === undefined) delete process.env.NPM_CONFIG_REGISTRY
    else process.env.NPM_CONFIG_REGISTRY = previous
  }
  // 沒設定時的三步與修前逐字相同
  assert.deepEqual(GOVERNANCE_DEPENDENCY_NPM_STEPS, [
    ['ci', '--legacy-peer-deps', '--ignore-scripts', '--registry=https://registry.npmjs.org/'],
    ['audit', 'signatures', '--json', '--include-attestations', '--registry=https://registry.npmjs.org/'],
    ['audit', '--audit-level=high', '--json', '--registry=https://registry.npmjs.org/'],
  ])
  const policy = mirrorPolicy()
  assert.equal(policy.mirror, true)
  assert.equal(policy.registry, MIRROR)
  assert.deepEqual(governanceDependencyNpmSteps(policy.registry).map((step) => step.at(-1)), Array(3).fill(`--registry=${MIRROR}`))
  assert.throws(() => readNpmRegistryPolicy(repoWith('{not json')), /not valid JSON/)
  // BL-511:http 鏡像照收(mirror + plainHttp),不再 GOV-NPM-REGISTRY-001;https 鏡像與官方都不是 plainHttp
  const http = readNpmRegistryPolicy(repoWith({ schemaVersion: 1, registry: 'http://127.0.0.1:4873/' }))
  assert.equal(http.mirror, true)
  assert.equal(http.plainHttp, true)
  assert.equal(http.registry, 'http://127.0.0.1:4873/')
  assert.deepEqual(governanceDependencyNpmSteps(http.registry).map((step) => step.at(-1)), Array(3).fill('--registry=http://127.0.0.1:4873/'))
  assert.equal(policy.plainHttp, false)
  assert.equal(CANONICAL_NPM_REGISTRY_POLICY.plainHttp, false)
  assert.throws(() => readNpmRegistryPolicy(repoWith({ schemaVersion: 1, registry: 'ftp://127.0.0.1:4873/' })), /must use https:\/\/ or http:\/\//)
  const linked = repoWith()
  mkdirSync(join(linked, 'governance'))
  const outside = join(scratch(), 'npm-registry.json')
  writeFileSync(outside, JSON.stringify({ schemaVersion: 1, registry: MIRROR }))
  symlinkSync(outside, join(linked, NPM_REGISTRY_CONFIG_PATH))
  assert.throws(() => readNpmRegistryPolicy(linked), /single-link regular file/)
})

test('lock resolved: official always, the configured mirror path for the same name@version, nothing else', () => {
  const policy = mirrorPolicy()
  const official = `${CANONICAL_NPM_REGISTRY}@qijenchen/design-system/-/design-system-0.1.0-beta.160.tgz`
  assert.equal(isRegistryTarballForPolicy(CANONICAL_NPM_REGISTRY_POLICY, official, '@qijenchen/design-system', '0.1.0-beta.160'), true)
  assert.equal(isRegistryTarballForPolicy(CANONICAL_NPM_REGISTRY_POLICY, `${MIRROR}@qijenchen/design-system/-/design-system-0.1.0-beta.160.tgz`, '@qijenchen/design-system', '0.1.0-beta.160'), false, '沒設定鏡像時鏡像網址必紅')
  for (const value of [
    official,
    `${MIRROR}@qijenchen/design-system/-/design-system-0.1.0-beta.160.tgz`,
    `${MIRROR}@qijenchen/design-system/-/@qijenchen/design-system-0.1.0-beta.160.tgz`,
  ]) assert.equal(isRegistryTarballForPolicy(policy, value, '@qijenchen/design-system', '0.1.0-beta.160'), true, value)
  for (const value of [
    `${MIRROR}@qijenchen/design-system/-/design-system-0.1.0-beta.159.tgz`,
    'https://artifactory.example.com/other/@qijenchen/design-system/-/design-system-0.1.0-beta.160.tgz',
    'https://evil.example/artifactory/api/npm/npm-remote/@qijenchen/design-system/-/design-system-0.1.0-beta.160.tgz',
    `${MIRROR}@qijenchen/storybook-config/-/storybook-config-0.1.0-beta.160.tgz`,
    undefined,
  ]) assert.equal(isRegistryTarballForPolicy(policy, value, '@qijenchen/design-system', '0.1.0-beta.160'), false, String(value))
  assert.equal(isRegistryTarballForPolicy(policy, `${MIRROR}npm/-/npm-11.19.0.tgz`, 'npm', '11.19.0'), true)
  // replace-registry-host 的語意:官方網址換到鏡像同路徑,其餘原樣
  assert.equal(replaceRegistryHost(policy, `${CANONICAL_NPM_REGISTRY}npm/-/npm-11.19.0.tgz`), `${MIRROR}npm/-/npm-11.19.0.tgz`)
  assert.equal(replaceRegistryHost(CANONICAL_NPM_REGISTRY_POLICY, `${CANONICAL_NPM_REGISTRY}npm/-/npm-11.19.0.tgz`), `${CANONICAL_NPM_REGISTRY}npm/-/npm-11.19.0.tgz`)
})

test('credential: only the referenced source, one npmrc line, never echoed in errors', () => {
  const envPolicy = mirrorPolicy({ auth: { kind: 'environment-variable', name: 'ARTIFACTORY_NPM_TOKEN' } })
  assert.equal(resolveNpmRegistryCredential(mirrorPolicy(), { environment: { ARTIFACTORY_NPM_TOKEN: 't' } }), null, '沒設定 auth 就不帶憑證')
  const credential = resolveNpmRegistryCredential(envPolicy, { environment: { ARTIFACTORY_NPM_TOKEN: 'tok-123' } })
  assert.equal(credential.line, '//artifactory.example.com/artifactory/api/npm/npm-remote/:_authToken=tok-123')
  assert.equal(credential.header, 'Bearer tok-123')
  assert.throws(() => resolveNpmRegistryCredential(envPolicy, { environment: {} }), /ARTIFACTORY_NPM_TOKEN, but it is not set/)
  assert.equal(redactNpmRegistryCredential('401 for tok-123 at x', credential), '401 for *** at x')

  const home = scratch()
  const npmrcPolicy = mirrorPolicy({ auth: { kind: 'user-npmrc' } })
  writeFileSync(join(home, '.npmrc'), [
    '//registry.npmjs.org/:_authToken=official-token',
    '//artifactory.example.com/artifactory/api/npm/npm-remote/:_authToken=mirror-token',
    '',
  ].join('\n'))
  const fromNpmrc = resolveNpmRegistryCredential(npmrcPolicy, { home })
  assert.equal(fromNpmrc.line, '//artifactory.example.com/artifactory/api/npm/npm-remote/:_authToken=mirror-token', '只取鏡像那一行,官方 token 不帶')
  writeFileSync(join(home, '.npmrc'), '//artifactory.example.com/artifactory/api/npm/npm-remote/:_auth=YmFzaWM=\n')
  assert.equal(resolveNpmRegistryCredential(npmrcPolicy, { home }).header, 'Basic YmFzaWM=')
  for (const [body, pattern] of [
    ['//registry.npmjs.org/:_authToken=official-token\n', /found 0/],
    ['//artifactory.example.com/artifactory/api/npm/npm-remote/:_authToken=a\n//artifactory.example.com/artifactory/api/npm/npm-remote/:_authToken=b\n', /found 2/],
    ['//artifactory.example.com/artifactory/api/npm/npm-remote/:_authToken=${NPM_TOKEN}\n', /interpolation/],
  ]) {
    writeFileSync(join(home, '.npmrc'), body)
    assert.throws(() => resolveNpmRegistryCredential(npmrcPolicy, { home }), (error) => pattern.test(error.message) && !/official-token|=a\b|=b\b/.test(error.message))
  }
})

test('isolated npm environment: mirror registry everywhere, the credential only in the 0600 user npmrc, never in env', () => {
  const policy = mirrorPolicy({ auth: { kind: 'environment-variable', name: 'ARTIFACTORY_NPM_TOKEN' } })
  const credential = resolveNpmRegistryCredential(policy, { environment: { ARTIFACTORY_NPM_TOKEN: 'tok-xyz' } })
  const isolated = createIsolatedGovernanceNpmEnvironment({ PATH: process.env.PATH, ARTIFACTORY_NPM_TOKEN: 'tok-xyz' }, { registryPolicy: policy, registryCredential: credential })
  try {
    assert.equal(isolated.env.NPM_CONFIG_REGISTRY, MIRROR)
    assert.equal(Object.values(isolated.env).some((value) => String(value).includes('tok-xyz')), false, 'token 不得進環境變數')
    const user = readFileSync(isolated.env.NPM_CONFIG_USERCONFIG, 'utf8')
    const global = readFileSync(isolated.env.NPM_CONFIG_GLOBALCONFIG, 'utf8')
    assert.match(user, new RegExp(`^registry=${MIRROR.replaceAll('/', '\\/')}$`, 'm'))
    assert.match(user, /:_authToken=tok-xyz$/m)
    assert.doesNotMatch(global, /tok-xyz/)
  } finally {
    isolated.cleanup()
  }
  assert.throws(() => createIsolatedGovernanceNpmEnvironment({}, { registryCredential: credential }), /only valid for a configured mirror/)
  const plain = createIsolatedGovernanceNpmEnvironment({ PATH: process.env.PATH })
  try {
    assert.equal(plain.env.NPM_CONFIG_REGISTRY, CANONICAL_NPM_REGISTRY)
    assert.equal(readFileSync(plain.env.NPM_CONFIG_USERCONFIG, 'utf8'), `registry=${CANONICAL_NPM_REGISTRY}\nignore-scripts=true\nstrict-ssl=true\nalways-auth=false\n`)
  } finally {
    plain.cleanup()
  }
})

function signingFixture() {
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
  const spki = publicKey.export({ type: 'spki', format: 'der' })
  const keyid = `SHA256:${createHash('sha256').update(spki).digest('base64').replace(/=+$/, '')}`
  const sign = (message) => { const signer = createSign('SHA256'); signer.update(message); signer.end(); return signer.sign(privateKey, 'base64') }
  return { key: { keyid, key: spki.toString('base64'), expires: null }, sign }
}

test('in-process registry signature check (pacote algorithm): valid passes; tampered integrity / foreign key / expired key fail', () => {
  const { key, sign } = signingFixture()
  const integrity = `sha512-${createHash('sha512').update('pkg').digest('base64')}`
  const dist = { integrity, signatures: [{ keyid: key.keyid, sig: sign(`left-pad@1.3.0:${integrity}`) }] }
  const base = { name: 'left-pad', version: '1.3.0', integrity, dist, publishedAt: '2024-01-01T00:00:00.000Z', keys: [key] }
  assert.equal(verifyRegistrySignature(base), null)
  assert.match(verifyRegistrySignature({ ...base, integrity: `sha512-${createHash('sha512').update('other').digest('base64')}` }), /differs from the lock/)
  assert.match(verifyRegistrySignature({ ...base, dist: { ...dist, signatures: [{ keyid: key.keyid, sig: sign(`left-pad@1.3.1:${integrity}`) }] } }), /is invalid/)
  assert.match(verifyRegistrySignature({ ...base, keys: [signingFixture().key] }), /has no official public key/)
  assert.match(verifyRegistrySignature({ ...base, keys: [{ ...key, expires: '2023-01-01T00:00:00.000Z' }] }), /expired/)
  assert.match(verifyRegistrySignature({ ...base, dist: { integrity } }), /signature is missing/)
})

test('lock signature verification reads packuments from the mirror and fails closed on any unsigned package', async () => {
  const { key, sign } = signingFixture()
  const root = scratch()
  const policy = mirrorPolicy()
  const integrity = (text) => `sha512-${createHash('sha512').update(text).digest('base64')}`
  writeFileSync(join(root, 'package-lock.json'), JSON.stringify({
    lockfileVersion: 3,
    packages: {
      '': { name: 'p' },
      'node_modules/a': { version: '1.0.0', resolved: `${CANONICAL_NPM_REGISTRY}a/-/a-1.0.0.tgz`, integrity: integrity('a') },
      'node_modules/@s/b': { version: '2.0.0', resolved: `${MIRROR}@s/b/-/b-2.0.0.tgz`, integrity: integrity('b') },
      'node_modules/linked': { link: true, resolved: 'apps/x' },
      'node_modules/npm/node_modules/inner': { version: '1.0.0', inBundle: true, resolved: `${CANONICAL_NPM_REGISTRY}inner/-/inner-1.0.0.tgz`, integrity: integrity('i') },
    },
  }))
  assert.deepEqual(registryLockedPackages(JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8')), policy).map((item) => item.name), ['a', '@s/b'])
  const packument = (name, version, text, signed = true) => ({
    versions: { [version]: { dist: { integrity: integrity(text), signatures: signed ? [{ keyid: key.keyid, sig: sign(`${name}@${version}:${integrity(text)}`) }] : [] } } },
    time: { [version]: '2024-01-01T00:00:00.000Z' },
  })
  const urls = []
  const request = (signedB) => async (url) => {
    urls.push(url)
    const body = url.endsWith('/a') ? packument('a', '1.0.0', 'a') : packument('@s/b', '2.0.0', 'b', signedB)
    return { body: Buffer.from(JSON.stringify(body)) }
  }
  const receipt = await verifyLockRegistrySignatures({ root, policy, keys: [key], request: request(true) })
  assert.equal(receipt.verified, 2)
  assert.ok(urls.every((url) => url.startsWith(MIRROR)), 'packument 一律向設定的鏡像讀')
  assert.ok(urls.includes(`${MIRROR}@s%2Fb`))
  await assert.rejects(verifyLockRegistrySignatures({ root, policy, keys: [key], request: request(false) }), /GOV-NPM-REGISTRY-002:.*@s\/b@2.0.0: registry signature is missing/s)
})

test('signature audit: mirror serves keys → npm against the mirror; mirror lacks keys → official keys in-process; both missing → fail closed naming the endpoint', async () => {
  const policy = mirrorPolicy()
  const calls = []
  const common = { root: '/r', cli: '/cli', environment: {}, runner: null, errorPrefix: 'T', registryPolicy: policy, registryCredential: null, baseEnvironment: {}, report: () => {} }
  const runSignatureAudit = (registry) => { calls.push(['npm', registry]); return { invalid: [], missing: [] } }
  const verifyLock = async ({ keys, verifyAttestations }) => {
    // 必修 4(2026-12-03):官方公鑰那條路一定帶 attestation 驗證器,不能只驗簽章
    assert.equal(typeof verifyAttestations, 'function', 'the official-keys path must verify attestations too')
    calls.push(['verify', keys.length])
    return { verified: 1, attestedPackages: 0, verifiedAttestationBundles: 0 }
  }
  let result = await runPolicyRegistrySignatureAudit({ ...common, runSignatureAudit, verifyLock, readKeys: async () => ({ ok: true, keys: [{}] }) })
  assert.equal(result.source, 'mirror')
  assert.deepEqual(calls.splice(0), [['npm', MIRROR]])
  result = await runPolicyRegistrySignatureAudit({
    ...common,
    runSignatureAudit,
    verifyLock,
    readKeys: async (registry) => registry === MIRROR ? { ok: false, reason: 'HTTP 404' } : { ok: true, keys: [{}, {}] },
  })
  assert.equal(result.source, 'official-keys+mirror-packuments')
  assert.deepEqual(result.result, { invalid: [], missing: [] })
  assert.deepEqual(calls.splice(0), [['verify', 2]], 'npm audit signatures 不得在鏡像沒有公鑰時執行(它會把整個 registry 當成未簽而跳過)')
  await assert.rejects(runPolicyRegistrySignatureAudit({
    ...common,
    runSignatureAudit,
    verifyLock,
    readKeys: async () => ({ ok: false, reason: 'HTTP 404' }),
  }), /GOV-NPM-REGISTRY-002:.*does not serve -\/npm\/v1\/keys.*never skipped/s)
  assert.deepEqual(calls, [])
  // 沒設定鏡像:照舊只跑一次 npm,對官方
  result = await runPolicyRegistrySignatureAudit({ ...common, registryPolicy: CANONICAL_NPM_REGISTRY_POLICY, runSignatureAudit, verifyLock, readKeys: async () => { throw new Error('must not probe') } })
  assert.deepEqual(calls.splice(0), [['npm', CANONICAL_NPM_REGISTRY]])
})

test('vulnerability audit: mirror advisory endpoint failure → official once; a real finding is never retried away; both down → fail closed', () => {
  const policy = mirrorPolicy()
  const endpointDown = new Error('GOV-DEPENDENCY-BOOTSTRAP-001:npm audit advisory endpoint failed:404 Not Found - POST …/advisories/bulk')
  const seen = []
  assert.equal(runPolicyVulnerabilityAudit({ registryPolicy: policy, report: () => {}, run: (registry) => { seen.push(registry); if (registry === MIRROR) throw endpointDown; return 'ok' } }), 'ok')
  assert.deepEqual(seen.splice(0), [MIRROR, CANONICAL_NPM_REGISTRY])
  const finding = new Error('GOV-SUPPLY-005:high vulnerability')
  assert.throws(() => runPolicyVulnerabilityAudit({ registryPolicy: policy, report: () => {}, run: (registry) => { seen.push(registry); throw finding } }), /GOV-SUPPLY-005/)
  assert.deepEqual(seen.splice(0), [MIRROR], '真的弱點不得改問官方來洗掉')
  assert.throws(() => runPolicyVulnerabilityAudit({ registryPolicy: policy, report: () => {}, run: () => { throw endpointDown } }), /GOV-NPM-REGISTRY-002:npm audit failed against both advisory endpoints.*never skipped/s)
  assert.equal(runPolicyVulnerabilityAudit({ registryPolicy: CANONICAL_NPM_REGISTRY_POLICY, run: (registry) => registry }), CANONICAL_NPM_REGISTRY)
})

test('provenance readback: mirror first, official when the mirror does not forward, both down fails closed; only official or the configured mirror is accepted', async () => {
  const policy = mirrorPolicy()
  const ok = (body) => ({ ok: true, status: 200, json: async () => body })
  const bundle = { attestations: [{ predicateType: 'https://slsa.dev/provenance/v1' }] }
  const seen = []
  const fetchVia = (mirrorOk, officialOk) => async (url, options) => {
    seen.push([url, options.headers.Authorization ?? null])
    if (url.startsWith(MIRROR)) return mirrorOk ? ok(bundle) : { ok: false, status: 404 }
    return officialOk ? ok(bundle) : { ok: false, status: 503 }
  }
  const item = { name: '@qijenchen/design-system', version: '0.1.0-beta.160' }
  assert.equal((await fetchNpmAttestationReadback(item, { fetchImpl: fetchVia(true, true), registryPolicy: policy, authorization: 'Bearer m' })).registry, MIRROR)
  assert.deepEqual(seen.splice(0), [[`${MIRROR}-/npm/v1/attestations/%40qijenchen%2Fdesign-system@0.1.0-beta.160`, 'Bearer m']])
  assert.equal((await fetchNpmAttestationReadback(item, { fetchImpl: fetchVia(false, true), registryPolicy: policy, authorization: 'Bearer m' })).registry, CANONICAL_NPM_REGISTRY)
  assert.equal(seen.splice(0)[1][1], null, '鏡像的憑證不得送往官方')
  await assert.rejects(fetchNpmAttestationReadback(item, { fetchImpl: fetchVia(false, false), registryPolicy: policy }), /attestation readback is unavailable.*HTTP 404.*HTTP 503.*never skipped/s)
  seen.splice(0)
  assert.equal((await fetchNpmAttestationReadback(item, { fetchImpl: fetchVia(false, true) })).registry, CANONICAL_NPM_REGISTRY)
  assert.equal(seen.splice(0).length, 1, '沒設定鏡像時只問官方一次')

  const audit = { invalid: [], missing: [] }
  const expected = { name: item.name, version: item.version }
  assert.throws(() => verifiedProvenanceStatement(audit, expected, { registry: MIRROR, attestations: [] }), /non-canonical registry/, '沒設定鏡像時鏡像回的證明必紅')
  assert.throws(() => verifiedProvenanceStatement(audit, expected, { registry: MIRROR, attestations: [] }, { registryPolicy: policy }), /no attestation bundles/, '設定的鏡像通過 registry 檢查')
  assert.throws(() => verifiedProvenanceStatement(audit, expected, { registry: 'https://evil.example/', attestations: [] }, { registryPolicy: policy }), /non-canonical registry/)
})

// ── 必修 4(2026-12-03 規格核對):鏡像不轉送公鑰時,attestation 照驗(與 npm audit signatures 同一組檢查)──
// 真網路的兩面(vite@6.4.5 真 bundle:原樣 → 綠、DSSE 簽章改一個字 → sigstore「tlog entry signature mismatch」紅、
// subject sha512 改掉 → 本行程紅)記在實作報告;這裡是不連網的部分:資料比對逐條兩面,sigstore 那一步以替身驗接線。
const NPM_PUBLISH = 'https://github.com/npm/attestation/tree/main/specs/publish/v0.1'
const attestationFixture = ({ name = '@s/b', version = '2.0.0', text = 'b', keyid = 'SHA256:k', predicateType = NPM_PUBLISH, subjectName, digest, integratedTime = 1_700_000_000 } = {}) => {
  const integrity = `sha512-${createHash('sha512').update(text).digest('base64')}`
  const statement = { subject: [{ name: subjectName ?? npmPackagePurl(name, version), digest: { sha512: digest ?? createHash('sha512').update(text).digest('hex') } }] }
  const bundle = {
    dsseEnvelope: { payload: Buffer.from(JSON.stringify(statement)).toString('base64'), signatures: [{ keyid, sig: 'c2ln' }] },
    verificationMaterial: { tlogEntries: [{ integratedTime: String(integratedTime) }] },
  }
  return { name, version, integrity, body: { attestations: [{ predicateType, bundle }] } }
}

// BL-1294:鎖定的 npm 只驗回來的那幾份,少了什麼都不說 → 一份都沒回要擋,只少發布證明要列出來、不擋(CDN 存了發布後幾秒的回應,重跑不會好)。
test('BL-1294: a declared package with no attestation at all is rejected; one that only lacks the publish attestation is named, not blocked, on both paths', async () => {
  const key = { keyid: 'SHA256:k', key: 'AAAA', expires: null }
  const publish = attestationFixture()
  const [entry] = publish.body.attestations
  const provenance = attestationFixture({ keyid: '', predicateType: 'https://slsa.dev/provenance/v1' }).body.attestations[0]
  const unsignedPublish = attestationFixture({ keyid: '' }).body.attestations[0]
  const viaNpm = (attestationBundles) => readVerifiedAttestations(JSON.stringify({ invalid: [], missing: [], verified: [{ name: '@s/b', version: '2.0.0', attestationBundles }] }))
  const reported = []
  const inProcess = (attestations) => verifyLockRegistryAttestations({
    packages: [{ ...publish, body: undefined, attestations: { url: `${CANONICAL_NPM_REGISTRY}-/npm/v1/attestations/@s%2fb@2.0.0` } }],
    policy: mirrorPolicy(), keys: [key], cli: stubNpmRuntime(), root: scratch(), childEnvironment: { ...process.env, STUB_TUF_DOWN: '0' },
    request: async () => ({ body: Buffer.from(JSON.stringify({ attestations })) }), report: (line) => reported.push(line),
  })
  assert.deepEqual(viaNpm([entry, provenance]).lackingPublish, [])
  assert.deepEqual(await inProcess([entry, provenance]), { verified: 1, bundles: 2 })
  assert.deepEqual(reported.splice(0), [], '兩份都在 → 不多話')
  for (const lacking of [[provenance], [provenance, unsignedPublish]]) {
    assert.deepEqual(viaNpm(lacking).lackingPublish.map(({ id }) => id), ['@s/b@2.0.0'])
    assert.equal((await inProcess(lacking)).verified, 1)
    assert.match(reported.splice(0).join('\n'), /GOV-NPM-REGISTRY-004: .*no publish attestation for 1 package\(s\): @s\/b@2\.0\.0\. Not blocked/)
  }
  // 說「少了」之前換網址再問:另一種網址有、而且內容雜湊相符 → 不算少;雜湊不符、問不到 → 還是少;我們自己的仍少 → 擋
  const asked = []
  const answer = (attestations) => async (url) => { asked.push(url.slice(url.indexOf('attestations/') + 13)); if (!attestations) throw new Error('HTTP 502'); return { body: Buffer.from(JSON.stringify({ attestations })) } }
  const lackingOne = [{ id: '@s/b@2.0.0', attestations: [provenance] }]
  assert.deepEqual(await confirmMissingPublishAttestations(lackingOne, { request: answer([entry, provenance]) }), [])
  assert.deepEqual(asked.splice(0), ['@s/b@2.0.0'])
  const otherContent = attestationFixture({ digest: '0'.repeat(128) }).body.attestations[0]
  for (const attestations of [[otherContent], [provenance], null]) assert.deepEqual(await confirmMissingPublishAttestations(lackingOne, { request: answer(attestations) }), ['@s/b@2.0.0'])
  assert.deepEqual([...new Set(asked.splice(0))], ['@s/b@2.0.0'])
  assert.deepEqual(await confirmMissingPublishAttestations([{ id: 'caniuse-lite@1.0.0', attestations: [provenance] }], { request: answer([entry]) }), ['caniuse-lite@1.0.0'])
  assert.deepEqual(asked, [], '沒有 scope 的只有一種網址,不重問')
// 我們自己的套件:少了建置來源 → 兩條路都擋;只少發布證明 → 跟別人一樣只列名
  const ownNpm = (attestationBundles) => readVerifiedAttestations(JSON.stringify({ invalid: [], missing: [], verified: [{ name: '@qijenchen/design-system', version: '9.9.9', attestationBundles }] }))
  assert.deepEqual(ownNpm([provenance]).lackingPublish.map(({ id }) => id), ['@qijenchen/design-system@9.9.9'])
  assert.throws(() => ownNpm([entry]), /GOV-NPM-REGISTRY-004: @qijenchen\/design-system@9\.9\.9 declares npm attestations but the registry returned no build provenance/)
  const ownFixture = (more) => attestationFixture({ name: '@qijenchen/design-system', version: '9.9.9', ...more })
  assert.match(checkNpmAttestationBundles({ ...ownFixture(), keys: [key] }).failures.join(), /returned no build provenance/)
  assert.deepEqual(checkNpmAttestationBundles({ ...ownFixture({ keyid: '', predicateType: 'https://slsa.dev/provenance/v1' }), keys: [key] }).failures, [])
  assert.deepEqual(viaNpm([entry]).lackingPublish, [], '別的套件不受這一條影響')
  assert.throws(() => viaNpm([]), /GOV-NPM-REGISTRY-004: 1 package\(s\) declare npm attestations but the registry returned none.*@s\/b@2\.0\.0/)
  await assert.rejects(inProcess([]), /lists no attestation/)
  // 看不到證明清單(參數被拿掉、輸出讀不懂)不得當成都有
  for (const output of ['', 'audited 3 packages', JSON.stringify({ invalid: [], missing: [] })]) assert.throws(() => readVerifiedAttestations(output), /did not report the attestations it verified; verification is never skipped/)
  assert.ok(['--json', '--include-attestations'].every((flag) => governanceDependencyNpmSteps()[1].includes(flag)))
})

test('attestation data checks (pacote algorithm): subject name / sha512 / keyid / key expiry each fail closed, a matching bundle is passed on', () => {
  const key = { keyid: 'SHA256:k', key: 'AAAA', expires: null }
  const ok = checkNpmAttestationBundles({ ...attestationFixture(), keys: [key] })
  assert.deepEqual(ok.failures, [])
  assert.equal(ok.items.length, 1)
  assert.equal(npmPackagePurl('@s/b', '2.0.0'), 'pkg:npm/%40s/b@2.0.0')
  const fail = (fixture, keys, pattern) => {
    const result = checkNpmAttestationBundles({ ...fixture, keys })
    assert.equal(result.items.length, 0)
    assert.match(result.failures.join('\n'), pattern)
  }
  fail(attestationFixture({ subjectName: 'pkg:npm/%40s/b@2.0.1' }), [key], /signed subject pkg:npm\/%40s\/b@2\.0\.1 is not pkg:npm\/%40s\/b@2\.0\.0/)
  fail(attestationFixture({ digest: '0'.repeat(128) }), [key], /differs from the lock integrity/)
  fail(attestationFixture({ keyid: 'SHA256:other' }), [key], /keyid SHA256:other has no official public key/)
  fail(attestationFixture({ keyid: 'SHA256:k' }), [{ ...key, expires: '2020-01-01T00:00:00.000Z' }], /expired/)
  fail({ ...attestationFixture(), body: { attestations: [] } }, [key], /lists no attestation/)
  const malformed = attestationFixture()
  malformed.body.attestations[0].bundle.dsseEnvelope.payload = 'not-json'
  fail(malformed, [key], /malformed DSSE envelope/)
})

const stubNpmRuntime = () => {
  // npm runtime 替身:只放一個 sigstore,createVerifier 依 tufCachePath 與 bundle 標記決定結果(驗接線,不驗密碼學)
  const root = scratch()
  const sigstore = join(root, 'npm/node_modules/sigstore')
  mkdirSync(sigstore, { recursive: true })
  mkdirSync(join(root, 'npm/bin'), { recursive: true })
  writeFileSync(join(root, 'npm/package.json'), JSON.stringify({ name: 'npm', version: '11.19.0' }))
  writeFileSync(join(sigstore, 'package.json'), JSON.stringify({ name: 'sigstore', main: 'index.js' }))
  writeFileSync(join(sigstore, 'index.js'), `
exports.createVerifier = async ({ tufCachePath, keySelector }) => {
  if (process.env.STUB_TUF_DOWN === '1') throw new Error('error refreshing TUF metadata')
  if (!require('node:fs').existsSync(tufCachePath)) throw new Error('tuf cache path missing')
  return { verify: (bundle) => {
    const keyid = bundle.dsseEnvelope.signatures[0].keyid
    if (keyid && !keySelector(keyid)) throw new Error('no key for ' + keyid)
    if (bundle.tampered) throw new Error('signature verification failed')
  } }
}
`)
  return join(root, 'npm/bin/npm-cli.js')
}

test('attestation verification: mirror first, official when the mirror does not forward, sigstore rejects a tampered bundle, a missing trust root fails closed', async () => {
  const policy = mirrorPolicy()
  const cli = stubNpmRuntime()
  const key = { keyid: 'SHA256:k', key: 'AAAA', expires: null }
  const fixture = attestationFixture({ keyid: 'SHA256:k' })
  const item = { name: fixture.name, version: fixture.version, integrity: fixture.integrity, attestations: { url: `${CANONICAL_NPM_REGISTRY}-/npm/v1/attestations/@s%2fb@2.0.0` } }
  const urls = []
  const request = ({ mirror = true, official = true, tampered = false } = {}) => async (url) => {
    urls.push(url)
    if ((url.startsWith(MIRROR) && !mirror) || (url.startsWith(CANONICAL_NPM_REGISTRY) && !official)) throw new Error('HTTP 404')
    const body = structuredClone(fixture.body)
    if (tampered) body.attestations[0].bundle.tampered = true
    return { body: Buffer.from(JSON.stringify(body)) }
  }
  const common = { packages: [item], policy, keys: [key], cli, root: scratch(), childEnvironment: { ...process.env, STUB_TUF_DOWN: '0' } }
  // 綠:鏡像有轉送 → 只讀鏡像
  assert.deepEqual(await verifyLockRegistryAttestations({ ...common, request: request() }), { verified: 1, bundles: 1 })
  assert.deepEqual(urls.splice(0), [`${MIRROR}-/npm/v1/attestations/@s%2fb@2.0.0`])
  // 綠:鏡像沒轉送 → 直連官方只讀那一份
  assert.deepEqual(await verifyLockRegistryAttestations({ ...common, request: request({ mirror: false }) }), { verified: 1, bundles: 1 })
  assert.deepEqual(urls.splice(0), [`${MIRROR}-/npm/v1/attestations/@s%2fb@2.0.0`, `${CANONICAL_NPM_REGISTRY}-/npm/v1/attestations/@s%2fb@2.0.0`])
  // 紅:bundle 被竄改 → sigstore 拒絕,指名套件
  await assert.rejects(verifyLockRegistryAttestations({ ...common, request: request({ tampered: true }) }), /GOV-NPM-REGISTRY-002:npm attestation verification failed for 1 bundle\(s\):\n {2}@s\/b@2\.0\.0 attestation 1 .*signature verification failed/s)
  // 紅:兩邊都讀不到 → 指名兩個端點
  await assert.rejects(verifyLockRegistryAttestations({ ...common, request: request({ mirror: false, official: false }) }), /attestations unavailable from the mirror and from https:\/\/registry\.npmjs\.org\/ \(mirror .*; official .*\)/s)
  // 紅:Sigstore 信任根取不到 → fail closed,不當成驗過
  await assert.rejects(verifyLockRegistryAttestations({ ...common, childEnvironment: { ...process.env, STUB_TUF_DOWN: '1' }, request: request() }), /Sigstore trusted root is unavailable.*never skipped/s)
  // 紅(BL-485):兩邊都回 CDN 快取的「OK」→ 訊息具名並列出狀態碼、內容型別與 cf 欄位,不只是 JSON.parse 的原文
  const cachedOk = async (url) => { urls.push(url); return { status: 200, headers: { 'content-type': 'text/plain', 'cf-ray': 'a6cd2f774fba8285-TPE', 'cf-cache-status': 'HIT', age: '2280069' }, body: Buffer.from('OK\r\n') } }
  await assert.rejects(verifyLockRegistryAttestations({ ...common, request: cachedOk }), (error) => {
    assert.match(error.message, /GOV-NPM-REGISTRY-002:npm attestation verification failed/)
    assert.match(error.message, /mirror .*GOV-NPM-REGISTRY-003: instrument failure, not a broken package.*HTTP 200, content-type text\/plain, 4 bytes starting "OK\\r\\n", cf-ray a6cd2f774fba8285-TPE \(node TPE\), cf-cache-status HIT, age 2280069/s)
    return true
  })
})

// BL-485:npm audit signatures 讀 attestations 端點讀不成 JSON(2026-12-13 台北節點把 esbuild@0.28.2 快取成「OK」)→ DS 讀回那個網址、具名說明;照舊不跳過。
// 夾具的標頭與內容 = 2026-12-20 經 sandbox 代理實讀 https://registry.npmjs.org/-/npm/v1/attestations/esbuild@0.28.2 的回應(對照組 0.28.1 回 14KB JSON)。
const NPM_ATTESTATION_FETCH_ERROR = 'npm error code FETCH_ERROR\nnpm error errno FETCH_ERROR\nnpm error invalid json response body at https://registry.npmjs.org/-/npm/v1/attestations/esbuild@0.28.2 reason: Unexpected token \'O\', "OK\r\n" is not valid JSON\n'
const CACHED_OK_RESPONSE = { status: 200, headers: { 'content-type': 'text/plain', 'cf-ray': 'a6cd2f774fba8285-TPE', 'cf-cache-status': 'HIT', age: '2280069' }, body: Buffer.from('OK\r\n') }

test('BL-485: an attestations URL npm could not parse is named from npm\'s own output; other npm errors are not', () => {
  assert.equal(attestationUrlFromNpmError(NPM_ATTESTATION_FETCH_ERROR), 'https://registry.npmjs.org/-/npm/v1/attestations/esbuild@0.28.2')
  assert.equal(attestationUrlFromNpmError(`npm error invalid json response body at ${MIRROR}-/npm/v1/attestations/@s%2fb@2.0.0 reason: x`), `${MIRROR}-/npm/v1/attestations/@s%2fb@2.0.0`)
  assert.equal(attestationUrlFromNpmError('npm error invalid json response body at https://registry.npmjs.org/esbuild reason: x'), null, 'a packument, not the attestations endpoint')
  assert.equal(attestationUrlFromNpmError('npm error code EINTEGRITY'), null)
  assert.equal(attestationUrlFromNpmError(undefined), null)
})

test('BL-485: a cached non-JSON attestations response is a named instrument failure listing status, type, size, cf-ray node, cache status and age; JSON is not', () => {
  const url = 'https://registry.npmjs.org/-/npm/v1/attestations/esbuild@0.28.2'
  const message = attestationResponseDiagnosis({ url, ...CACHED_OK_RESPONSE })
  assert.match(message, new RegExp(`^${NPM_ATTESTATION_NON_JSON_RULE}: instrument failure, not a broken package`))
  for (const part of ['HTTP 200', 'content-type text/plain', '4 bytes starting "OK\\r\\n"', 'cf-ray a6cd2f774fba8285-TPE (node TPE)', 'cf-cache-status HIT', 'age 2280069', 'never skipped', 'another network', 'npm purges']) {
    assert.ok(message.includes(part), `missing ${part}: ${message}`)
  }
  // 沒有 cf 標頭(公司鏡像)→ 照實寫 (none),不編節點
  assert.match(attestationResponseDiagnosis({ url, status: 502, headers: {}, body: Buffer.from('<html>bad gateway</html>') }), /HTTP 502, content-type \(none\), 24 bytes starting "<html>bad gateway<\/html>", cf-ray \(none\), cf-cache-status \(none\), age \(none\)\./)
  // 對照組:讀得成 JSON 的回應(同一節點的 esbuild@0.28.1)→ null
  assert.equal(attestationResponseDiagnosis({ url, status: 200, headers: { 'content-type': 'application/json' }, body: Buffer.from('{"attestations":[]}') }), null)
})

test('BL-485: a failed npm audit signatures is re-read and named only when npm pointed at an unparsable attestations URL; success and other failures are untouched', async () => {
  const original = new Error('GOV-DEPENDENCY-BOOTSTRAP-001:node npm-cli.js audit signatures failed with exit 1')
  const failing = (stderr) => (onResult) => { onResult({ status: 1, stderr }); throw original }
  const reads = []
  const request = (response) => async (url, options) => { reads.push({ url, options }); if (response instanceof Error) throw response; return response }
  // 紅:快取的「OK」→ 具名、附原錯誤,讀回的是 npm 指名的那個網址、沒帶憑證
  await assert.rejects(runSignatureAuditWithDiagnosis(failing(NPM_ATTESTATION_FETCH_ERROR), { request: request(CACHED_OK_RESPONSE) }), (error) => {
    assert.match(error.message, /^GOV-NPM-REGISTRY-003: instrument failure.*node TPE.*\n {2}\(GOV-DEPENDENCY-BOOTSTRAP-001:.*audit signatures failed with exit 1\)$/s)
    return true
  })
  assert.deepEqual(reads.splice(0).map(({ url, options }) => [url, options.authorization, options.accept]), [['https://registry.npmjs.org/-/npm/v1/attestations/esbuild@0.28.2', null, 'application/json']])
  // 重讀回 JSON(快取已清)→ 照 npm 原文丟
  await assert.rejects(runSignatureAuditWithDiagnosis(failing(NPM_ATTESTATION_FETCH_ERROR), { request: request({ status: 200, headers: {}, body: Buffer.from('{"attestations":[]}') }) }), (error) => error === original)
  // 重讀本身失敗 → 具名但照實說重讀也失敗,不猜原因
  await assert.rejects(runSignatureAuditWithDiagnosis(failing(NPM_ATTESTATION_FETCH_ERROR), { request: request(new Error('getaddrinfo ENOTFOUND registry.npmjs.org')) }), /GOV-NPM-REGISTRY-003: npm could not read .*esbuild@0\.28\.2 as JSON, and re-reading it .* also failed \(getaddrinfo ENOTFOUND registry\.npmjs\.org\); verification is not skipped/s)
  reads.splice(0)
  // 別種失敗(簽章不符)→ 不讀網路、原錯誤照丟
  await assert.rejects(runSignatureAuditWithDiagnosis(failing('npm error 1 package has an invalid registry signature'), { request: request(CACHED_OK_RESPONSE) }), (error) => error === original)
  assert.equal(reads.length, 0)
  // 鏡像底下的網址才送憑證
  const mirrorError = `npm error invalid json response body at ${MIRROR}-/npm/v1/attestations/b@2.0.0 reason: x`
  await assert.rejects(runSignatureAuditWithDiagnosis(failing(mirrorError), { request: request(CACHED_OK_RESPONSE), registryPolicy: mirrorPolicy(), authorization: 'Bearer t' }), /GOV-NPM-REGISTRY-003/)
  assert.equal(reads.splice(0)[0].options.authorization, 'Bearer t')
  // 綠:成功照回結果
  assert.deepEqual(await runSignatureAuditWithDiagnosis((onResult) => { onResult({ status: 0 }); return { status: 0 } }, { request: request(CACHED_OK_RESPONSE) }), { status: 0 })
  assert.equal(reads.length, 0)
})

test('lock verification never drops attestations: attested packages go to the verifier, and without one it fails closed', async () => {
  const { key, sign } = signingFixture()
  const root = scratch()
  const policy = mirrorPolicy()
  const integrity = `sha512-${createHash('sha512').update('b').digest('base64')}`
  writeFileSync(join(root, 'package-lock.json'), JSON.stringify({ lockfileVersion: 3, packages: { '': { name: 'p' }, 'node_modules/b': { version: '2.0.0', resolved: `${MIRROR}b/-/b-2.0.0.tgz`, integrity } } }))
  const attestations = { url: `${CANONICAL_NPM_REGISTRY}-/npm/v1/attestations/b@2.0.0`, provenance: { predicateType: 'https://slsa.dev/provenance/v1' } }
  const request = async () => ({ body: Buffer.from(JSON.stringify({ versions: { '2.0.0': { dist: { integrity, signatures: [{ keyid: key.keyid, sig: sign(`b@2.0.0:${integrity}`) }], attestations } } }, time: { '2.0.0': '2024-01-01T00:00:00.000Z' } })) })
  const seen = []
  const receipt = await verifyLockRegistrySignatures({ root, policy, keys: [key], request, verifyAttestations: async (packages) => { seen.push(...packages); return { verified: packages.length, bundles: 2 } } })
  assert.deepEqual(seen.map((item) => `${item.name}@${item.version}`), ['b@2.0.0'])
  assert.equal(seen[0].attestations.url, attestations.url)
  assert.equal(receipt.attestedPackages, 1)
  assert.equal(receipt.verifiedAttestationBundles, 2)
  await assert.rejects(verifyLockRegistrySignatures({ root, policy, keys: [key], request }), /1 package\(s\) carry npm attestations but no attestation verifier was given/)
})

// BL-197:升級 dry-run 的 base 專案要裝 npm 上的上一版、候選是本機打包的這一版 —— 同名套件的舊版照樣轉送(Artifactory virtual repo
// 「local 先、remote 後」);預設關,全新專案那一段(BL-220)只看得到本機版本,行為不變。兩面對照,不連網(上游是注入的假函式)。
// 只有 package/package.json 的最小 npm tarball(假鏡像用它辨認本機套件)
const tarball = (name, version, extra = '') => {
  const body = Buffer.from(`${JSON.stringify({ name, version, description: extra })}\n`)
  const header = Buffer.alloc(512)
  header.write('package/package.json', 0)
  header.write('0000644\0', 100)
  header.write('0000000\0', 108)
  header.write('0000000\0', 116)
  header.write(`${body.length.toString(8).padStart(11, '0')}\0`, 124)
  header.write('00000000000\0', 136)
  header.fill(0x20, 148, 156)
  header.write('0', 156)
  header.write('ustar\0', 257)
  header.write('00', 263)
  header.write(`${[...header].reduce((sum, byte) => sum + byte, 0).toString(8).padStart(6, '0')}\0 `, 148, 8, 'ascii')
  return gzipSync(Buffer.concat([header, body, Buffer.alloc(512 - (body.length % 512)), Buffer.alloc(1024)]))
}
const sri = (bytes) => `sha512-${createHash('sha512').update(bytes).digest('base64')}`

// BL-511:http 鏡像照收、每次安裝印提醒。本行程對 http 的讀取只限設定的鏡像底下;鏡像有沒有轉送公鑰兩面都量(真的 http 假鏡像)。
test('plain http mirror: the reminder lists the limits (token line only with auth); http reads only under the configured mirror; keys forwarded vs not', async () => {
  const httpPolicyAt = (registry, extra = {}) => readNpmRegistryPolicy(repoWith({ schemaVersion: 1, registry, ...extra }))
  const plain = httpPolicyAt('http://nexus.corp.example:8081/repository/npm-all/')
  const lines = npmRegistryInstallNotices(plain)
  assert.ok(lines[0].startsWith('⚠️  GOV-NPM-REGISTRY-NOTICE:npm 鏡像 http://nexus.corp.example:8081/repository/npm-all/'), lines[0])
  assert.ok(lines[0].includes('governance/npm-registry.json'), lines[0])
  assert.match(lines.join('\n'), /明文 http:鏡像 http:\/\/nexus/)
  assert.match(lines.join('\n'), /SHA-512/)
  assert.match(lines.join('\n'), /新增或升級套件時寫進鎖檔的雜湊/)
  assert.match(lines.join('\n'), /公鑰與簽章、弱點檢查的通報/)
  assert.doesNotMatch(lines.join('\n'), /token 以明文送出/, '沒設定登入就不提 token')
  assert.doesNotMatch(lines.join('\n'), /封閉網路/, '沒宣告封閉網路、也沒有沒做的檢查 → 不提')
  const withAuth = httpPolicyAt('http://nexus.corp.example:8081/repository/npm-all/', { auth: { kind: 'environment-variable', name: 'NEXUS_TOKEN' } })
  assert.match(npmRegistryInstallNotices(withAuth).join('\n'), /token 以明文送出/)
  assert.doesNotMatch(npmRegistryInstallNotices(withAuth).join('\n'), /NEXUS_TOKEN=|tok-/, '提醒不帶任何憑證值')
  assert.deepEqual(npmRegistryInstallNotices(mirrorPolicy()), [], 'https 鏡像、沒有沒做的檢查 → 不提醒')
  assert.deepEqual(npmRegistryInstallNotices(CANONICAL_NPM_REGISTRY_POLICY, { skipped: ['x'] }), [], '官方不提醒')
  // 封閉網路的「這次沒做的檢查」與 http 的限制合在同一個區塊(同一個標題、同一段結尾)
  const both = npmRegistryInstallNotices(httpPolicyAt('http://nexus.corp.example:8081/', { closedNetwork: true }), { skipped: ['弱點通報:…這次沒有查弱點通報'] })
  assert.equal(both.filter((line) => line.startsWith('⚠️')).length, 1)
  assert.ok(both.findIndex((line) => line.includes('明文 http')) < both.findIndex((line) => line.includes('這次沒做的檢查')))
  assert.match(both.join('\n'), /· 弱點通報:…這次沒有查弱點通報/)
  const httpsClosed = npmRegistryInstallNotices(readNpmRegistryPolicy(repoWith({ schemaVersion: 1, registry: 'https://nexus.corp.example/', closedNetwork: true })), { skipped: ['registry 簽章:…'] })
  assert.doesNotMatch(httpsClosed.join('\n'), /明文 http/, 'https 鏡像只列沒做的檢查')
  assert.match(httpsClosed.join('\n'), /這次沒做的檢查/)
  // 結尾句:「改 https 並轉送 keys / advisories」補不了封閉網路的來源證明 —— 宣告封閉網路才多說 Sigstore 那一句,沒宣告不說(兩面)
  assert.match(both.at(-1), /來源證明\(attestation\)另要連得到 Sigstore 信任根 tuf-repo-cdn\.sigstore\.dev/)
  assert.match(httpsClosed.at(-1), /tuf-repo-cdn\.sigstore\.dev/)
  assert.doesNotMatch(lines.at(-1), /tuf-repo-cdn|來源證明/, '沒宣告封閉網路時 attestation 照常驗,結尾不提')
  const isolated = createIsolatedGovernanceNpmEnvironment({ PATH: process.env.PATH }, { registryPolicy: plain })
  try {
    assert.equal(isolated.env.NPM_CONFIG_REGISTRY, plain.registry)
  } finally {
    isolated.cleanup()
  }

  const { startFakeNpmMirror } = await import('../../lib/fake-npm-mirror.mjs')
  const bytes = tarball('@corp/pkg', '1.0.0')
  const upstream = 'https://upstream.invalid/'
  const upstreamFetch = async (url) => url === `${upstream}-/npm/v1/keys`
    ? new Response(JSON.stringify({ keys: [] }), { status: 200, headers: { 'content-type': 'application/json' } })
    : new Response('{}', { status: 404 })
  for (const forwardKeys of [true, false]) {
    const mirror = await startFakeNpmMirror({ upstream, upstreamFetch, localPackages: [{ bytes }], requireToken: 'tok-http', endpoints: { keys: forwardKeys } })
    try {
      assert.match(mirror.registry, /^http:\/\/127\.0\.0\.1:\d+\/$/)
      const policy = httpPolicyAt(mirror.registry)
      const keys = await readRegistrySigningKeys(mirror.registry, { registryPolicy: policy, authorization: 'Bearer tok-http' })
      if (forwardKeys) {
        assert.deepEqual(keys, { ok: true, keys: [mirror.signingKey] })
        // 登入用的 token 在 http 上就是明文:鏡像(一般 http 伺服器)直接讀到 Authorization 標頭
        assert.equal(mirror.requests.at(-1).authorization, true)
        assert.equal(mirror.requests.at(-1).status, 200)
        // 公鑰與套件簽章都從同一條 http 來:用鏡像回的公鑰驗鏡像回的簽章 → 通過(驗的是一致性,不是來源)
        const root = scratch()
        writeFileSync(join(root, 'package-lock.json'), JSON.stringify({
          lockfileVersion: 3,
          packages: { '': { name: 'p' }, 'node_modules/@corp/pkg': { version: '1.0.0', resolved: `${mirror.registry}@corp/pkg/-/pkg-1.0.0.tgz`, integrity: sri(bytes) } },
        }))
        assert.equal((await verifyLockRegistrySignatures({ root, policy, keys: keys.keys, authorization: 'Bearer tok-http' })).verified, 1)
      } else {
        // 鏡像沒轉送公鑰 → 讀不到(404);bootstrap 之後改直連官方讀公鑰(runPolicyRegistrySignatureAudit,上一則測試的第二、三段)
        assert.equal(keys.ok, false)
        assert.match(keys.reason, /HTTP 404/)
      }
      // 沒有設定這個 http 鏡像 → 本行程不准走 http(官方 / Sigstore / GitHub 一律 https)
      const refused = await readRegistrySigningKeys(mirror.registry, { authorization: 'Bearer tok-http' })
      assert.equal(refused.ok, false)
      assert.match(refused.reason, /credential-free https URL/)
      assert.match((await readRegistrySigningKeys('http://127.0.0.1:9/', { registryPolicy: policy })).reason, /credential-free https URL/, '別的 http 主機也不准')
    } finally {
      await mirror.close()
    }
  }
})

// BL-511 封閉網路宣告:只有消費者明寫才生效;簽章改用鏡像自己的公鑰在本行程驗(不碰 TUF、不退回官方),
// 鏡像沒有的檢查不擋、逐項回報;弱點端點先探再跑。官方 / Sigstore 一律不連(注入的 readKeys 一叫到官方就丟錯)。
test('closed-network declaration: opt-in only; mirror keys verify signatures in-process (tamper red); missing keys / advisories are skipped and reported; never reaches official', async () => {
  // 設定:只收 true;沒寫 = 現行行為
  assert.equal(readNpmRegistryPolicy(repoWith({ schemaVersion: 1, registry: 'https://nexus.corp.example/' })).closedNetwork, false)
  assert.equal(readNpmRegistryPolicy(repoWith({ schemaVersion: 1, registry: 'https://nexus.corp.example/', closedNetwork: true })).closedNetwork, true)
  for (const value of [false, 'true', 1, null]) {
    assert.throws(() => readNpmRegistryPolicy(repoWith({ schemaVersion: 1, registry: 'https://nexus.corp.example/', closedNetwork: value })), /closedNetwork must be true/)
  }
  assert.match(describeNpmRegistryPolicy(readNpmRegistryPolicy(repoWith({ schemaVersion: 1, registry: 'http://10.0.0.5:8081/', closedNetwork: true }))), /明文 http,封閉網路/)

  const { startFakeNpmMirror } = await import('../../lib/fake-npm-mirror.mjs')
  const bytes = tarball('@corp/pkg', '1.0.0')
  const upstream = 'https://upstream.invalid/'
  const upstreamFetch = async (url, init) => {
    if (url === `${upstream}-/npm/v1/keys`) return new Response(JSON.stringify({ keys: [] }), { status: 200, headers: { 'content-type': 'application/json' } })
    if (url === `${upstream}-/npm/v1/security/advisories/bulk` && init?.method === 'POST') return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } })
    return new Response('{}', { status: 404 })
  }
  const officialUnreachable = async (registry, options) => {
    if (registry === CANONICAL_NPM_REGISTRY) throw new Error('closed network: the official registry must not be contacted')
    return readRegistrySigningKeys(registry, options)
  }
  const lockFor = (mirror, integrity = sri(bytes)) => {
    const root = scratch()
    writeFileSync(join(root, 'package-lock.json'), JSON.stringify({
      lockfileVersion: 3,
      packages: { '': { name: 'p' }, 'node_modules/@corp/pkg': { version: '1.0.0', resolved: `${mirror.registry}@corp/pkg/-/pkg-1.0.0.tgz`, integrity } },
    }))
    return root
  }
  const audit = (policy, root, extra = {}) => runPolicyRegistrySignatureAudit({
    root, cli: '/nonexistent/npm-cli.js', environment: {}, runner: null, errorPrefix: 'TEST', registryPolicy: policy, registryCredential: null,
    baseEnvironment: process.env, report: () => {}, readKeys: officialUnreachable,
    runSignatureAudit: () => { throw new Error('closed network: npm audit signatures (Sigstore TUF) must not run') },
    ...extra,
  })

  // 鏡像有公鑰與弱點端點
  let mirror = await startFakeNpmMirror({ upstream, upstreamFetch, localPackages: [{ bytes }] })
  try {
    const closed = readNpmRegistryPolicy(repoWith({ schemaVersion: 1, registry: mirror.registry, closedNetwork: true }))
    const green = await audit(closed, lockFor(mirror), { allowClosedNetworkSkips: true })
    assert.equal(green.source, 'closed-network-mirror-keys')
    assert.equal(green.receipt.keySource, 'mirror')
    assert.equal(green.receipt.verified, 1)
    assert.deepEqual(green.skipped, [])
    // 簽章被改(鎖檔的 integrity 不是鏡像簽過的那一個)→ 紅,指名鏡像公鑰
    await assert.rejects(
      audit(closed, lockFor(mirror, sri(Buffer.from('other bytes'))), { allowClosedNetworkSkips: true }),
      /against the configured mirror's own keys failed for 1 package/,
    )
    // 弱點端點:先探;在 → 照跑、真弱點照擋(不退回官方、不跳過)
    const probe = await probeMirrorAdvisoryEndpoint(closed)
    assert.deepEqual(probe, { ok: true })
    assert.equal(mirror.requests.at(-1).path, '/-/npm/v1/security/advisories/bulk')
    const ran = []
    assert.equal(runPolicyVulnerabilityAudit({ registryPolicy: closed, closedNetworkAdvisories: probe, run: (registry) => { ran.push(registry); return 'clean' } }), 'clean')
    assert.deepEqual(ran, [closed.registry])
    assert.throws(() => runPolicyVulnerabilityAudit({
      registryPolicy: closed,
      closedNetworkAdvisories: probe,
      run: () => { throw new Error('GOV-DEPENDENCY-BOOTSTRAP-001:npm audit advisory endpoint failed:503') },
    }), /advisory endpoint failed:503/, '探過在、跑時失敗 → 照擋,不改問官方')
  } finally {
    await mirror.close()
  }

  // 鏡像沒有公鑰、沒有弱點端點
  mirror = await startFakeNpmMirror({ upstream, upstreamFetch, localPackages: [{ bytes }], endpoints: { keys: false, advisories: false } })
  try {
    const closed = readNpmRegistryPolicy(repoWith({ schemaVersion: 1, registry: mirror.registry, closedNetwork: true }))
    const skipped = await audit(closed, lockFor(mirror), { allowClosedNetworkSkips: true })
    assert.equal(skipped.mode, 'skipped')
    assert.match(skipped.skipped.join('\n'), /registry 簽章:鏡像沒有提供 -\/npm\/v1\/keys(.*HTTP 404.*),這次沒有驗簽章/)
    const probe = await probeMirrorAdvisoryEndpoint(closed)
    assert.equal(probe.ok, false)
    assert.match(probe.reason, /HTTP 404/)
    const vulnerability = runPolicyVulnerabilityAudit({ registryPolicy: closed, closedNetworkAdvisories: probe, run: () => { throw new Error('must not run when the endpoint is absent') } })
    assert.equal(vulnerability.status, 'skipped-closed-network')
    assert.match(vulnerability.skipped.join('\n'), /弱點通報:鏡像沒有提供 -\/npm\/v1\/security\/advisories\/bulk(.*),這次沒有查弱點通報/)
    // 對照組:同一個鏡像、沒有宣告 → 照舊改讀官方,連不到 → GOV-NPM-REGISTRY-002(沒有自動降級)
    const declared = readNpmRegistryPolicy(repoWith({ schemaVersion: 1, registry: mirror.registry }))
    await assert.rejects(audit(declared, lockFor(mirror), {
      allowClosedNetworkSkips: true,
      readKeys: async (registry, options) => registry === CANONICAL_NPM_REGISTRY ? { ok: false, reason: 'getaddrinfo ENOTFOUND registry.npmjs.org' } : readRegistrySigningKeys(registry, options),
    }), /GOV-NPM-REGISTRY-002/)
    // 對照組:有宣告、但呼叫端沒開(升級重建)→ 照舊,不跳過
    await assert.rejects(audit(closed, lockFor(mirror)), /closed network: the official registry must not be contacted/)
    // 鏡像要登入、沒給 token:401 也只算「這次沒驗」,訊息不帶任何憑證值
  } finally {
    await mirror.close()
  }
})

// BL-516 直連官方、只連得到 npm:registry 寫官方網址 + closedNetwork。下載、鎖檔網址、憑證與沒有設定檔時相同(mirror:false),
// 只多「不連 Sigstore / GitHub」:簽章以官方 -/npm/v1/keys 在本行程驗(不跑 npm audit signatures —— 它一律先取 TUF 信任根),
// 弱點端點先探,提醒標「官方 registry」。沒宣告(沒有設定檔)照舊跑 npm audit signatures,連不到 Sigstore 就紅。
test('closed network on the official registry (BL-516): same downloads as no file; in-process official keys instead of TUF; notices name the official registry; undeclared stays npm audit signatures', async () => {
  const policy = readNpmRegistryPolicy(repoWith({ schemaVersion: 1, registry: 'https://registry.npmjs.org/', closedNetwork: true }))
  assert.equal(policy.mirror, false)
  assert.equal(policy.closedNetwork, true)
  assert.equal(policy.registry, CANONICAL_NPM_REGISTRY)
  assert.equal(policy.plainHttp, false)
  assert.equal(policy.configPath, NPM_REGISTRY_CONFIG_PATH)
  assert.equal(policy.auth, null)
  assert.equal(describeNpmRegistryPolicy(policy), '官方 registry https://registry.npmjs.org/(governance/npm-registry.json,封閉網路:不連 Sigstore / GitHub)')
  assert.equal(describeNpmRegistryPolicy(CANONICAL_NPM_REGISTRY_POLICY), '官方 registry https://registry.npmjs.org/', '沒有設定檔的字不變')
  // 下載與鎖檔網址:與沒有設定檔時逐項相同
  const official = `${CANONICAL_NPM_REGISTRY}@qijenchen/design-system/-/design-system-0.1.0-beta.160.tgz`
  for (const candidate of [official, `${MIRROR}@qijenchen/design-system/-/design-system-0.1.0-beta.160.tgz`]) {
    assert.equal(isRegistryTarballForPolicy(policy, candidate, '@qijenchen/design-system', '0.1.0-beta.160'), isRegistryTarballForPolicy(CANONICAL_NPM_REGISTRY_POLICY, candidate, '@qijenchen/design-system', '0.1.0-beta.160'))
  }
  assert.equal(replaceRegistryHost(policy, official), official)
  assert.equal(resolveNpmRegistryCredential(policy), null)
  assert.deepEqual(governanceDependencyNpmSteps(policy.registry), GOVERNANCE_DEPENDENCY_NPM_STEPS)
  const isolated = createIsolatedGovernanceNpmEnvironment({ PATH: process.env.PATH }, { registryPolicy: policy })
  try {
    assert.equal(isolated.env.NPM_CONFIG_REGISTRY, CANONICAL_NPM_REGISTRY)
  } finally {
    isolated.cleanup()
  }

  // 提醒:沒有沒做的檢查 → 不提醒;有 → 標「官方 registry」,不提鏡像該怎麼改,只留 Sigstore 那一句
  assert.deepEqual(npmRegistryInstallNotices(policy), [])
  const lines = npmRegistryInstallNotices(policy, { skipped: ['來源證明(attestation):3 個套件…這次沒有驗'] })
  assert.equal(lines[0], '⚠️  GOV-NPM-REGISTRY-NOTICE:官方 registry https://registry.npmjs.org/(governance/npm-registry.json)。照常進行,但請知道這幾點:')
  assert.match(lines.join('\n'), /· 來源證明\(attestation\):3 個套件…這次沒有驗/)
  assert.doesNotMatch(lines.join('\n'), /鏡像改用 https|明文 http|npm 鏡像/)
  assert.match(lines.at(-1), /鎖檔 SHA-512 照比、沒有放寬;來源證明\(attestation\)要連得到 Sigstore 信任根 tuf-repo-cdn\.sigstore\.dev 才驗得到/)
  assert.deepEqual(npmRegistryInstallNotices(CANONICAL_NPM_REGISTRY_POLICY, { skipped: ['x'] }), [], '沒宣告的官方照舊不提醒')

  // 簽章:宣告 → 讀官方公鑰(不帶鏡像的政策、不帶憑證)、本行程驗、keySource=official,不跑 npm audit signatures
  const root = scratch()
  writeFileSync(join(root, 'package-lock.json'), JSON.stringify({ lockfileVersion: 3, packages: { '': { name: 'p' } } }))
  const keysRead = []
  const verified = []
  const officialKey = { keyid: 'SHA256:DhQ8wR5APBvFHLF/+Tc+AYvPOdTpcIDqOhxsBHRwC7U', key: 'MFkw', expires: null }
  const common = {
    root, cli: '/nonexistent/npm-cli.js', environment: {}, runner: null, errorPrefix: 'TEST', registryCredential: null, baseEnvironment: process.env, report: () => {},
    readKeys: async (registry, options) => { keysRead.push([registry, options]); return { ok: true, keys: [officialKey] } },
    verifyLock: async (options) => { verified.push(options); return { verified: 7, skippedAttestationPackages: 2 } },
    runSignatureAudit: () => { throw new Error('closed network: npm audit signatures (Sigstore TUF) must not run') },
  }
  const closedResult = await runPolicyRegistrySignatureAudit({ ...common, registryPolicy: policy, allowClosedNetworkSkips: true })
  assert.equal(closedResult.mode, 'in-process')
  assert.equal(keysRead.length, 1)
  assert.equal(keysRead[0][0], CANONICAL_NPM_REGISTRY)
  assert.equal(keysRead[0][1].registryPolicy, undefined, '官方不是鏡像:不帶鏡像政策,本行程只走 https')
  assert.equal(keysRead[0][1].authorization, null)
  assert.equal(verified[0].keySource, 'official')
  assert.deepEqual(verified[0].keys, [officialKey])
  assert.equal(verified[0].policy, policy)
  assert.match(closedResult.skipped.join('\n'), /來源證明\(attestation\):2 個套件帶 attestation.*tuf-repo-cdn\.sigstore\.dev/)
  // 官方沒回公鑰(不會發生,但照規則)→ 不擋、提醒寫「官方 registry」
  const noKeys = await runPolicyRegistrySignatureAudit({ ...common, registryPolicy: policy, allowClosedNetworkSkips: true, readKeys: async () => ({ ok: false, reason: 'HTTP 503' }) })
  assert.match(noKeys.skipped.join('\n'), /registry 簽章:官方 registry 沒有提供 -\/npm\/v1\/keys\(HTTP 503\),這次沒有驗簽章/)
  // 對照組:沒有設定檔(沒宣告)→ 照舊 npm audit signatures(連不到 Sigstore 就紅,不自動降級)
  await assert.rejects(runPolicyRegistrySignatureAudit({ ...common, registryPolicy: CANONICAL_NPM_REGISTRY_POLICY, allowClosedNetworkSkips: true }), /npm audit signatures \(Sigstore TUF\) must not run/)
  // 對照組:有宣告、呼叫端沒開 → 照舊 npm audit signatures
  await assert.rejects(runPolicyRegistrySignatureAudit({ ...common, registryPolicy: policy }), /npm audit signatures \(Sigstore TUF\) must not run/)

  // 弱點:宣告 + 官方端點在 → 照跑官方;探不到 → 略過並提醒「官方 registry」;沒宣告 → 照跑(探測結果不看)
  assert.equal(runPolicyVulnerabilityAudit({ registryPolicy: policy, closedNetworkAdvisories: { ok: true }, run: (registry) => registry }), CANONICAL_NPM_REGISTRY)
  const skippedAdvisories = runPolicyVulnerabilityAudit({ registryPolicy: policy, closedNetworkAdvisories: { ok: false, reason: 'HTTP 404' }, run: () => { throw new Error('must not run') } })
  assert.equal(skippedAdvisories.status, 'skipped-closed-network')
  assert.match(skippedAdvisories.skipped.join('\n'), /弱點通報:官方 registry 沒有提供 -\/npm\/v1\/security\/advisories\/bulk\(HTTP 404\),這次沒有查弱點通報/)
  assert.equal(runPolicyVulnerabilityAudit({ registryPolicy: CANONICAL_NPM_REGISTRY_POLICY, closedNetworkAdvisories: { ok: false, reason: 'x' }, run: (registry) => registry }), CANONICAL_NPM_REGISTRY)
})

test('fake mirror upstreamVersions: local version wins, other versions of the same package come from upstream; off by default', async () => {
  const { startFakeNpmMirror } = await import('../../lib/fake-npm-mirror.mjs')
  const name = '@s/pkg'
  const upstream = 'https://upstream.invalid/'
  const oldBytes = tarball(name, '1.0.0', 'old')
  const registryCandidateBytes = tarball(name, '2.0.0', 'registry')
  const localBytes = tarball(name, '2.0.0', 'this commit')
  const upstreamPackument = {
    name,
    'dist-tags': { beta: '2.0.0' },
    versions: Object.fromEntries([['1.0.0', oldBytes], ['2.0.0', registryCandidateBytes]].map(([version, bytes]) => [version, { name, version, dist: { tarball: `${upstream}@s/pkg/-/pkg-${version}.tgz`, integrity: sri(bytes) } }])),
    time: { '1.0.0': '2026-01-01T00:00:00.000Z', '2.0.0': '2026-01-02T00:00:00.000Z' },
  }
  const upstreamFetch = async (url) => {
    const path = url.slice(upstream.length)
    if (path.toLowerCase() === '@s%2fpkg') return new Response(JSON.stringify(upstreamPackument), { status: 200, headers: { 'content-type': 'application/json' } })
    if (path === '@s/pkg/-/pkg-1.0.0.tgz') return new Response(oldBytes, { status: 200 })
    if (path === '@s/pkg/-/pkg-2.0.0.tgz') return new Response(registryCandidateBytes, { status: 200 })
    return new Response('{}', { status: 404 })
  }
  for (const upstreamVersions of [false, true]) {
    const mirror = await startFakeNpmMirror({ upstream, upstreamFetch, localPackages: [{ bytes: localBytes }], upstreamVersions })
    try {
      const packument = await (await fetch(`${mirror.registry}@s%2fpkg`)).json()
      const local = await fetch(`${mirror.registry}@s/pkg/-/pkg-2.0.0.tgz`)
      const old = await fetch(`${mirror.registry}@s/pkg/-/pkg-1.0.0.tgz`)
      // 同版號一律是本機那一份(本 commit 的位元組、鏡像簽章),不是上游同版號的那一份
      assert.equal(packument.versions['2.0.0'].dist.integrity, sri(localBytes))
      assert.equal(packument.versions['2.0.0'].dist.signatures[0].keyid, mirror.signingKey.keyid)
      assert.ok(Buffer.from(await local.arrayBuffer()).equals(localBytes))
      if (upstreamVersions) {
        assert.deepEqual(Object.keys(packument.versions).sort(), ['1.0.0', '2.0.0'])
        assert.equal(packument.versions['1.0.0'].dist.tarball, `${mirror.registry}@s/pkg/-/pkg-1.0.0.tgz`, '上游版本的 tarball 網址改寫成鏡像')
        assert.equal(old.status, 200)
        assert.ok(Buffer.from(await old.arrayBuffer()).equals(oldBytes))
      } else {
        assert.deepEqual(Object.keys(packument.versions), ['2.0.0'], '預設:本機套件只看得到本機版本(全新專案那一段不變)')
        assert.equal(old.status, 404)
      }
    } finally {
      await mirror.close()
    }
  }
})

test('fake mirror advisorySnapshot(BL-1508):上游兩次答得不一樣,沒動過的套件照回第一次那份;版本換了才重問;上游回錯不記', async () => {
  const { startFakeNpmMirror } = await import('../../lib/fake-npm-mirror.mjs')
  const questions = []
  let down = false
  // 上游每問一次就換一個通報編號
  const upstreamFetch = async (url, init) => {
    if (down) return new Response('{}', { status: 503 })
    const asked = JSON.parse(init.body)
    questions.push(asked)
    return new Response(JSON.stringify(Object.fromEntries(Object.keys(asked).filter((name) => name !== 'clean').map((name) => [name, [{ id: questions.length }]]))), { status: 200 })
  }
  for (const advisorySnapshot of [true, false]) {
    questions.length = 0
    const mirror = await startFakeNpmMirror({ upstream: 'https://upstream.invalid/', upstreamFetch, advisorySnapshot })
    const ask = async (body, encode = (text) => text, headers = {}) => {
      const response = await fetch(`${mirror.registry}-/npm/v1/security/advisories/bulk`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: encode(JSON.stringify(body)) })
      return response.ok ? response.json() : response.status
    }
    try {
      const before = await ask({ left: ['1.0.0', '2.0.0'], clean: ['1.0.0'], moved: ['1.0.0'] })
      if (!advisorySnapshot) {
        assert.notDeepEqual(await ask({ left: ['1.0.0', '2.0.0'], clean: ['1.0.0'], moved: ['1.0.0'] }), before, '預設照舊每次轉送')
        continue
      }
      down = true
      assert.equal(await ask({ left: ['1.0.0', '2.0.0'], moved: ['2.0.0'] }), 503, '要問新的而上游回錯:照原樣轉回')
      down = false
      const after = await ask({ left: ['2.0.0', '1.0.0'], clean: ['1.0.0'], moved: ['2.0.0'] }, gzipSync, { 'content-encoding': 'gzip' })
      assert.deepEqual(before, { left: [{ id: 1 }], moved: [{ id: 1 }] })
      assert.deepEqual(after, { left: [{ id: 1 }], moved: [{ id: 2 }] })
      assert.deepEqual(questions[1], { moved: ['2.0.0'] }, '只問沒問過的')
    } finally {
      await mirror.close()
    }
  }
})

// 設定檔入口以前逐個抄鍵:rewriteTarballs 沒抄到,寫了不生效也不報錯,照它量的升級結果因此相反。
test('fake mirror 設定檔:寫的鍵都生效;不認得的鍵、型別不對的開關、傳不過去的函式都停下', async () => {
  const { spawnFakeNpmMirror, startFakeNpmMirror } = await import('../../lib/fake-npm-mirror.mjs')
  const { createServer } = await import('node:http')
  const tarball = (origin) => `${origin}left/-/left-1.0.0.tgz`
  let upstream
  const server = createServer((request, response) => {
    response.setHeader('content-type', 'application/json')
    response.end(JSON.stringify({ name: 'left', versions: { '1.0.0': { name: 'left', version: '1.0.0', dist: { tarball: tarball(upstream) } } } }))
  })
  await new Promise((done) => { server.listen(0, '127.0.0.1', done) })
  upstream = `http://127.0.0.1:${server.address().port}/`
  try {
    for (const [option, rewritten] of [[{}, true], [{ rewriteTarballs: true }, true], [{ rewriteTarballs: false }, false]]) {
      const mirror = await spawnFakeNpmMirror({ upstream, ...option }, { workDir: scratch() })
      try {
        const body = await (await fetch(`${mirror.registry}left`)).json()
        assert.equal(body.versions['1.0.0'].dist.tarball, tarball(rewritten ? mirror.registry : upstream), JSON.stringify(option))
      } finally {
        await mirror.stop()
      }
    }
  } finally {
    server.closeAllConnections()
    await new Promise((done) => { server.close(done) })
  }

  const runConfig = (config) => {
    const dir = scratch()
    const path = join(dir, 'config.json')
    writeFileSync(path, JSON.stringify({ upstream: null, readyFile: join(dir, 'ready.json'), ...config }))
    // 沒停下的話會一直開著,時限到由 spawnSync 收掉,結束碼就不是 1
    return spawnSync(process.execPath, ['--', MIRROR_PROGRAM, '--config', path], { encoding: 'utf8', timeout: 5_000 })
  }
  for (const [config, needle] of [
    [{ rewriteTarball: false }, /不認得這些鍵:rewriteTarball/],
    [{ endpoints: { advisory: false } }, /endpoints 不認得這些鍵:advisory/],
    [{ tls: { key: 'x' } }, /tls 不認得這些鍵:key/],
    [{ localPackages: [] }, /設定檔不認得這些鍵:localPackages/],
    [{ rewriteTarballs: 'false' }, /rewriteTarballs 只收 true \/ false/],
    [{ endpoints: { keys: 0 } }, /endpoints\.keys 只收 true \/ false/],
  ]) {
    const result = runConfig(config)
    assert.equal(result.status, 1, JSON.stringify(config))
    assert.match(result.stderr, needle)
  }
  assert.equal(spawnSync(process.execPath, ['--', MIRROR_PROGRAM, '--config', 'x.json', '--keep'], { encoding: 'utf8', timeout: 5_000 }).status, 2, '命令列多出來的參數')
  // 沒停下就先把開起來的鏡像收掉再判紅,不然測試會一直等它
  const stops = async (starting, needle) => {
    const mirror = await starting.catch((error) => { assert.match(error.message, needle) })
    if (!mirror) return
    await (mirror.stop ?? mirror.close)()
    assert.fail(`沒有停下:${needle}`)
  }
  await stops(startFakeNpmMirror({ upstream: null, rewriteTarball: false }), /不認得這些鍵:rewriteTarball/)
  await stops(spawnFakeNpmMirror({ upstream: null, upstreamFetch: () => {} }, { workDir: scratch() }), /子行程收不到函式:upstreamFetch/)
})

// 0.1.0-beta.164(BL-514):鏡像在子行程(spawnFakeNpmMirror)時,每筆請求的紀錄要在回應送出前寫進紀錄檔 —— 共用安裝驗證的對照組
// (scripts/lib/registry-install-runner.mjs controlAnonymous401 等)都是用戶端讀完回應就讀紀錄檔。修前紀錄等回應的 close 才寫:
// 本機連打 300 次漏 3–6 次,main CI 的 http-closed/fresh 漏一次就判儀器失效、擋下發布。這裡連打 400 次,一次都不准漏
//(修前的寫法在 400 次裡沒漏的機率約千分之二;兩面對照的實跑紀錄在 BL-514 evidence)。
test('spawned mirror: a request is already in the log when the client has read the response (400 anonymous 401s in a row)', async () => {
  const { spawnFakeNpmMirror } = await import('../../lib/fake-npm-mirror.mjs')
  const { request } = await import('node:http')
  const mirror = await spawnFakeNpmMirror({ upstream: null, requireToken: 'log-before-send-token' }, { workDir: scratch() })
  const anonymousGet = (url) => new Promise((done) => {
    const handle = request(url, { agent: false }, (response) => { response.resume(); response.on('end', () => done(response.statusCode)) })
    handle.on('error', (error) => done(error.code || error.message))
    handle.end()
  })
  try {
    const missing = []
    for (let attempt = 0; attempt < 400; attempt += 1) {
      const before = mirror.requests().length
      const status = await anonymousGet(`${mirror.registry}@qijenchen%2fdesign-system`)
      assert.equal(status, 401, '不帶 token 的請求要被要登入的鏡像拒絕')
      if (!mirror.requests().slice(before).some((record) => record.status === 401 && !record.authorization)) missing.push(attempt)
    }
    assert.deepEqual(missing, [], '用戶端讀完回應時,紀錄檔裡已經有那筆 401(第幾次漏記)')
  } finally {
    await mirror.stop()
  }
})

test('BL-576 第 6、8 點:封閉網路缺瀏覽器鏡像設定時，提醒核對實測結果，不預判本機能力', () => {
  const browserMirror = 'http://artifacts.corp.example/playwright/'
  const parsed = parseNpmRegistryConfig({ schemaVersion: 1, registry: MIRROR, closedNetwork: true, playwrightBrowserMirror: browserMirror })
  assert.equal(parsed.playwrightBrowserMirror, 'http://artifacts.corp.example/playwright', 'Playwright 自己接「/builds/…」:結尾斜線拿掉,免得變成 //builds')
  for (const bad of ['ftp://artifacts.corp.example/', 'https://user:pw@artifacts.corp.example/', 'https://artifacts.corp.example/?x=1', '']) {
    assert.throws(() => parseNpmRegistryConfig({ schemaVersion: 1, registry: MIRROR, playwrightBrowserMirror: bad }), /GOV-NPM-REGISTRY-001:.*playwrightBrowserMirror/, bad)
  }
  const declared = readNpmRegistryPolicy(repoWith({ schemaVersion: 1, registry: MIRROR, closedNetwork: true, playwrightBrowserMirror: browserMirror }))
  const undeclared = readNpmRegistryPolicy(repoWith({ schemaVersion: 1, registry: MIRROR, closedNetwork: true }))
  assert.equal(declared.playwrightBrowserMirror, 'http://artifacts.corp.example/playwright')
  assert.equal(undeclared.playwrightBrowserMirror, null)
  // 兩面:封閉網路 + 沒宣告 → 列;宣告了 → 不列;一般網路(沒宣告 closedNetwork / 沒有設定檔)→ 不列(任何 CI 都下載得到瀏覽器)
  const notice = a11yNotMeasuredNotice(undeclared)
  assert.match(notice, /closedNetwork.*playwrightBrowserMirror/)
  assert.match(notice, /audit:a11y.*鎖定版.*Chrome.*Edge/)
  assert.match(notice, /DS_REQUIRE_BROWSER=1/)
  assert.doesNotMatch(notice, /只能靠|只剩|這台已|這台沒有/)
  assert.equal(a11yNotMeasuredNotice(declared), null)
  assert.equal(a11yNotMeasuredNotice(readNpmRegistryPolicy(repoWith({ schemaVersion: 1, registry: MIRROR }))), null)
  assert.equal(a11yNotMeasuredNotice(CANONICAL_NPM_REGISTRY_POLICY), null)
  assert.match(a11yNotMeasuredNotice(readNpmRegistryPolicy(repoWith({ schemaVersion: 1, registry: 'https://registry.npmjs.org/', closedNetwork: true }))), /closedNetwork.*playwrightBrowserMirror/, '直連官方的封閉網路同樣列')
  // 已安裝的 checker 真的呼叫這支判定、以 WARNING 列(M37:純函式要有人消費;不擋)
  const checker = readFileSync(new URL('../../governance-check.mjs', import.meta.url), 'utf8')
  assert.match(checker, /const a11yCoverage = a11yNotMeasuredNotice\(npmRegistryPolicy\)\nif \(a11yCoverage\) add\(A11Y_NOT_MEASURED_RULE, 'WARNING', a11yCoverage\)/)
  assert.equal(A11Y_NOT_MEASURED_RULE, 'GOV-A11Y-COVERAGE-001')
})
