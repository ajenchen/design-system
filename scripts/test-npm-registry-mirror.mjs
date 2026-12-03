#!/usr/bin/env node
// BL-217:可設定的 npm registry 鏡像 —— 解析、比對、憑證、隔離環境、簽章 / 稽核 / 來源證明的退路,逐項兩面對照。
// 不連網:鏡像與官方都以注入的假函式或本機假鏡像(scripts/lib/fake-npm-mirror.mjs,http 只在這裡用)代替。
// 連網的端到端(全新專案經 TLS 假鏡像 npm 安裝 + setup:all + build + 四個對照組)在 CI 的
// scripts/verify-fresh-consumer-from-packed-release.mjs(.github/workflows/ci.yml verify-fresh-consumer job)。

import assert from 'node:assert/strict'
import { createHash, createSign, generateKeyPairSync } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import {
  CANONICAL_NPM_REGISTRY,
  CANONICAL_NPM_REGISTRY_POLICY,
  NPM_REGISTRY_CONFIG_PATH,
  isRegistryTarballForPolicy,
  normalizeNpmRegistryUrl,
  parseNpmRegistryConfig,
  readNpmRegistryPolicy,
  redactNpmRegistryCredential,
  replaceRegistryHost,
  resolveNpmRegistryCredential,
} from './lib/npm-registry-mirror.mjs'
import {
  GOVERNANCE_DEPENDENCY_NPM_STEPS,
  createIsolatedGovernanceNpmEnvironment,
  governanceDependencyNpmSteps,
  registryLockedPackages,
  runPolicyRegistrySignatureAudit,
  runPolicyVulnerabilityAudit,
  verifyLockRegistrySignatures,
  verifyRegistrySignature,
} from './lib/governance-dependency-bootstrap.mjs'
import { fetchNpmAttestationReadback, verifiedProvenanceStatement } from './verify-upgrade-provenance.mjs'

const MIRROR = 'https://artifactory.example.com/artifactory/api/npm/npm-remote/'
const scratch = () => realpathSync(mkdtempSync(join(tmpdir(), 'npm-registry-mirror-test-')))
const repoWith = (config) => {
  const root = scratch()
  if (config !== undefined) {
    mkdirSync(join(root, 'governance'))
    writeFileSync(join(root, NPM_REGISTRY_CONFIG_PATH), typeof config === 'string' ? config : JSON.stringify(config))
  }
  return root
}
const mirrorPolicy = (extra = {}) => readNpmRegistryPolicy(repoWith({ schemaVersion: 1, registry: MIRROR, ...extra }))

test('registry URL normalization: https only, no credentials / query / fragment / dot segments, trailing slash added', () => {
  assert.equal(normalizeNpmRegistryUrl('https://Nexus.Example.com/repository/npm-all'), 'https://nexus.example.com/repository/npm-all/')
  assert.equal(normalizeNpmRegistryUrl('https://npm.example.com:8443/'), 'https://npm.example.com:8443/')
  assert.equal(normalizeNpmRegistryUrl('https://npm.example.com:443/x/'), 'https://npm.example.com/x/')
  for (const [value, pattern] of [
    ['http://nexus.example.com/repository/npm-all/', /must use https/],
    ['https://user:secret@nexus.example.com/repository/', /must not embed credentials/],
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

test('config schema is closed; the official registry itself is refused; auth references only a name, never a value', () => {
  assert.deepEqual(parseNpmRegistryConfig({ schemaVersion: 1, registry: MIRROR }), { schemaVersion: 1, registry: MIRROR, auth: null })
  assert.equal(parseNpmRegistryConfig({ schemaVersion: 1, registry: MIRROR, auth: { kind: 'environment-variable', name: 'ARTIFACTORY_NPM_TOKEN' } }).auth.name, 'ARTIFACTORY_NPM_TOKEN')
  assert.equal(parseNpmRegistryConfig({ schemaVersion: 1, registry: MIRROR, auth: { kind: 'user-npmrc' } }).auth.kind, 'user-npmrc')
  for (const [value, pattern] of [
    [{ schemaVersion: 1, registry: MIRROR, token: 'x' }, /unknown key:token/],
    [{ schemaVersion: 2, registry: MIRROR }, /schemaVersion must be 1/],
    [{ registry: MIRROR }, /missing schemaVersion/],
    [{ schemaVersion: 1, registry: 'https://registry.npmjs.org' }, /names the official registry/],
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
    ['audit', 'signatures', '--registry=https://registry.npmjs.org/'],
    ['audit', '--audit-level=high', '--json', '--registry=https://registry.npmjs.org/'],
  ])
  const policy = mirrorPolicy()
  assert.equal(policy.mirror, true)
  assert.equal(policy.registry, MIRROR)
  assert.deepEqual(governanceDependencyNpmSteps(policy.registry).map((step) => step.at(-1)), Array(3).fill(`--registry=${MIRROR}`))
  assert.throws(() => readNpmRegistryPolicy(repoWith('{not json')), /not valid JSON/)
  assert.throws(() => readNpmRegistryPolicy(repoWith({ schemaVersion: 1, registry: 'http://127.0.0.1:4873/' })), /must use https/)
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
  const verifyLock = async ({ keys }) => { calls.push(['verify', keys.length]); return { verified: 1 } }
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
