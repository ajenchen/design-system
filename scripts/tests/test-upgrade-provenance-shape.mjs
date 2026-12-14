#!/usr/bin/env node
// Focused shape tests for verifiedProvenanceStatement against the REAL npm 11.19
// `audit signatures --json` output ({invalid, missing} only — no verified array)
// plus the canonical-registry attestation readback route. This is the exact
// surface whose untested hypothesized shape blocked every consumer sync-all
// upgrade at GOV-SUPPLY-002 (2026-08-05, WM beta.110 hop).
import assert from 'node:assert/strict'
import { createHash, createSign, generateKeyPairSync } from 'node:crypto'
import test from 'node:test'
import {
  NPM_REGISTRY_RELEASE_LANE,
  PINNED_NPM_REGISTRY_KEYS,
  PROVENANCE_TYPE,
  githubReadAccessHint,
  pinnedNpmRegistryKeysProblems,
  verifiedProvenanceStatement,
  verifyNpmRegistryRelease,
} from '../verify-upgrade-provenance.mjs'

const expected = { name: '@qijenchen/design-system', version: '0.1.0-beta.110' }
const provenancePayload = Buffer.from(JSON.stringify({
  _type: 'https://in-toto.io/Statement/v1',
  predicateType: PROVENANCE_TYPE,
  subject: [{ name: 'pkg:npm/%40qijenchen/design-system@0.1.0-beta.110' }],
  predicate: {},
})).toString('base64')
const publishPayload = Buffer.from(JSON.stringify({
  _type: 'https://in-toto.io/Statement/v1',
  predicateType: 'https://github.com/npm/attestation/tree/main/specs/publish/v0.1',
  subject: [{ name: 'pkg:npm/%40qijenchen/design-system@0.1.0-beta.110' }],
  predicate: {},
})).toString('base64')
const readback = (attestations) => ({ registry: 'https://registry.npmjs.org/', attestations })
const bundles = [
  { predicateType: 'https://github.com/npm/attestation/tree/main/specs/publish/v0.1', bundle: { dsseEnvelope: { payload: publishPayload, payloadType: 'application/vnd.in-toto+json', signatures: [{ sig: 'x' }] }, verificationMaterial: { x509CertificateChain: {} } } },
  { predicateType: PROVENANCE_TYPE, bundle: { dsseEnvelope: { payload: provenancePayload, payloadType: 'application/vnd.in-toto+json', signatures: [{ sig: 'x' }] }, verificationMaterial: { x509CertificateChain: {} } } },
]
const cleanAudit = { invalid: [], missing: [] }

test('real npm 11.19 signature-audit shape plus registry attestation readback yields exactly one SLSA statement', () => {
  const statement = verifiedProvenanceStatement(cleanAudit, expected, readback(bundles))
  assert.equal(statement.predicateType, PROVENANCE_TYPE)
  assert.equal(statement.subject[0].name, 'pkg:npm/%40qijenchen/design-system@0.1.0-beta.110')
})

test('failure sets, foreign registry, empty and duplicated attestations all fail closed', () => {
  assert.throws(
    () => verifiedProvenanceStatement({ invalid: [{}], missing: [] }, expected, readback(bundles)),
    /invalid or missing registry evidence/,
  )
  assert.throws(
    () => verifiedProvenanceStatement({ invalid: [], missing: [{}] }, expected, readback(bundles)),
    /invalid or missing registry evidence/,
  )
  assert.throws(
    () => verifiedProvenanceStatement({}, expected, readback(bundles)),
    /invalid closed result shape/,
  )
  assert.throws(
    () => verifiedProvenanceStatement(cleanAudit, expected, { registry: 'https://example.com/', attestations: bundles }),
    /non-canonical registry/,
  )
  assert.throws(
    () => verifiedProvenanceStatement(cleanAudit, expected, readback([])),
    /no attestation bundles/,
  )
  assert.throws(
    () => verifiedProvenanceStatement(cleanAudit, expected, readback(undefined)),
    /no attestation bundles/,
  )
  const secondProvenance = Buffer.from(JSON.stringify({
    _type: 'https://in-toto.io/Statement/v1',
    predicateType: PROVENANCE_TYPE,
    subject: [{ name: 'pkg:npm/%40qijenchen/design-system@0.1.0-beta.111' }],
    predicate: {},
  })).toString('base64')
  assert.throws(
    () => verifiedProvenanceStatement(cleanAudit, expected, readback([...bundles, { predicateType: PROVENANCE_TYPE, bundle: { dsseEnvelope: { payload: secondProvenance, payloadType: 'application/vnd.in-toto+json', signatures: [{ sig: 'y' }] }, verificationMaterial: { x509CertificateChain: {} } } }])),
    /exactly one verified SLSA provenance statement/,
  )
  assert.throws(
    () => verifiedProvenanceStatement(cleanAudit, expected, readback([bundles[0]])),
    /exactly one verified SLSA provenance statement/,
  )
})

// BL-210(2026-12-02 workspace run 46901419247):限流的 403 不再被說成「雲端 session 代理」。判定看回應的限流標頭。
test('GitHub read hint: rate-limited 403/429 names the rate limit, other 401/403 keep the cloud-proxy hint', () => {
  const release = 'https://api.github.com/repos/ajenchen/design-system/releases/tags/v0.1.0-beta.159'
  const headers = (entries) => new Headers(entries)
  const saved = { GITHUB_TOKEN: process.env.GITHUB_TOKEN, GH_TOKEN: process.env.GH_TOKEN }
  delete process.env.GITHUB_TOKEN
  delete process.env.GH_TOKEN
  try {
    const limited = githubReadAccessHint(release, 403, headers({ 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1796300000' }))
    assert.match(limited, /rate limit exhausted/)
    assert.match(limited, /anonymous/)
    assert.match(limited, /2026-12-03T/)
    assert.doesNotMatch(limited, /Claude Code cloud session/)
    assert.match(githubReadAccessHint(release, 429, headers({ 'x-ratelimit-remaining': '0' })), /rate limit exhausted/)
    // 對照組:同一個 403 但限流還有餘額 → 照舊是雲端代理的提示;401 同樣。
    for (const [status, entries] of [[403, { 'x-ratelimit-remaining': '57' }], [403, {}], [401, { 'x-ratelimit-remaining': '0' }]]) {
      const hint = githubReadAccessHint(release, status, headers(entries))
      assert.match(hint, /Claude Code cloud session/, `${status} ${JSON.stringify(entries)}`)
      assert.doesNotMatch(hint, /rate limit/)
    }
    assert.equal(githubReadAccessHint(release, 429, headers({})), '')
    assert.equal(githubReadAccessHint('https://registry.npmjs.org/-/npm/v1/attestations/x@1.0.0', 403, headers({ 'x-ratelimit-remaining': '0' })), '')
    assert.equal(githubReadAccessHint(release, 404, headers({ 'x-ratelimit-remaining': '0' })), '')
    process.env.GITHUB_TOKEN = 'test-token-value'
    const authenticated = githubReadAccessHint(release, 403, headers({ 'x-ratelimit-remaining': '0' }))
    assert.match(authenticated, /was authenticated/)
    assert.doesNotMatch(authenticated, /test-token-value/)
  } finally {
    for (const [name, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  }
})

// ── BL-516 只連得到 npm 的升級車道 ──────────────────────────────────────────────────────────────────────
// 兩個升級套件以 npm registry 簽章、內附的 npm 官方公鑰驗(verifyNpmRegistryRelease)。正面用 npm 上 0.1.0-beta.162 的真實
// 簽章(2026-12-14 讀自 https://registry.npmjs.org/@qijenchen%2fdesign-system 與 %2fstorybook-config,逐字),證明內附清單
// 驗得過 DS 經 Trusted Publishing 發布的位元組;反面以自產金鑰造各種壞資料。
const REAL_162 = {
  version: '0.1.0-beta.162',
  '@qijenchen/design-system': {
    integrity: 'sha512-DUJGpfGi9e4MobwXFQ9PJE6o5fXsnoKSvUwPRyp70XAJv5V2EcfJ+ceJh8J+gLoEqWwrbmcu3g8HrMz5NoyrpA==',
    time: '2026-12-13T04:43:37.246Z',
    signatures: [
      { sig: 'MEUCIFhXD9o+Qbe+BRmoN+jukxcCE3Cdx87Arf0GQb33/VK3AiEAt72/ELWvEAj/+VDorlmfgfLhtEQdssPm+oUWipDUMM4=', keyid: 'SHA256:DhQ8wR5APBvFHLF/+Tc+AYvPOdTpcIDqOhxsBHRwC7U' },
      { sig: 'MEUCIENo3csaRX4WgbyVIIM2rYc+U4wbqIg1Mg2kbFYOT0QPAiEAxBAWOxU91oOLfpGxGPJPhs+wRkvz0TfGST3sKppBQj4=', keyid: 'SHA256:DhQ8wR5APBvFHLF/+Tc+AYvPOdTpcIDqOhxsBHRwC7U' },
    ],
  },
  '@qijenchen/storybook-config': {
    integrity: 'sha512-SYNRQYa6myjlLnBnPQm/VUb2WGRVUSjf1KlV6whnpQ1Q1lWHYrCOkwJMwfKwWeC4Yhyqd92bOyIh03JNtQ8RJA==',
    time: '2026-12-13T04:38:08.325Z',
    signatures: [
      { sig: 'MEUCIFEItjQkPAop+EBRt+Cu7KekcVEonlhUm+9fKcVBwsyUAiEAg11dwPDeCedLsU6rEsxVG1GQ1j5jq51WuCLXFvsHVtY=', keyid: 'SHA256:DhQ8wR5APBvFHLF/+Tc+AYvPOdTpcIDqOhxsBHRwC7U' },
      { sig: 'MEUCIBs16WpkRJ7U7mD1WkSkqbTVVBM8VIaTW+/qvxcuq3AyAiEAmyBtLyC6GjH3npkh42pw6sPYRYVPM3jtOTUVZU4tSro=', keyid: 'SHA256:DhQ8wR5APBvFHLF/+Tc+AYvPOdTpcIDqOhxsBHRwC7U' },
    ],
  },
}
const trustPolicy = {
  schemaVersion: 1,
  repository: 'ajenchen/design-system',
  workflow: '.github/workflows/release.yml',
  workflowRef: 'refs/heads/main',
  provenancePredicate: PROVENANCE_TYPE,
  builderId: 'https://github.com/actions/runner/github-hosted',
  immutableRelease: true,
  releaseBomAsset: 'release-bom.json',
  upgradePackages: ['@qijenchen/design-system', '@qijenchen/storybook-config'],
  releasePackages: ['@qijenchen/design-system', '@qijenchen/governance', '@qijenchen/storybook-config'],
}
const closedOfficial = { registry: 'https://registry.npmjs.org/', mirror: false, closedNetwork: true }
const closedHttpMirror = { registry: 'http://10.0.0.5:8081/repository/npm-all/', mirror: true, plainHttp: true, closedNetwork: true }
const packumentFrom = (data, version) => async (name) => ({
  name,
  versions: { [version]: { name, version, dist: { integrity: data[name].integrity, signatures: data[name].signatures } } },
  time: { [version]: data[name].time },
})
const realPackages = () => trustPolicy.upgradePackages.map((name) => ({ name, version: REAL_162.version, integrity: REAL_162[name].integrity }))

test('BL-516: the pinned npm keys verify the real 0.1.0-beta.162 registry signatures; the receipt names the lane, registry and keyids', async () => {
  for (const registryPolicy of [closedOfficial, closedHttpMirror]) {
    const seen = []
    const result = await verifyNpmRegistryRelease({
      packages: realPackages(),
      version: REAL_162.version,
      policy: trustPolicy,
      registryPolicy,
      readPackument: async (name, options) => { seen.push([name, options.registryPolicy.registry]); return packumentFrom(REAL_162, REAL_162.version)(name) },
    })
    assert.deepEqual(result, {
      lane: NPM_REGISTRY_RELEASE_LANE,
      repository: 'ajenchen/design-system',
      workflow: '.github/workflows/release.yml',
      tag: 'v0.1.0-beta.162',
      registry: registryPolicy.registry,
      keyids: ['SHA256:DhQ8wR5APBvFHLF/+Tc+AYvPOdTpcIDqOhxsBHRwC7U'],
      packages: realPackages(),
    })
    assert.deepEqual(seen.map(([name]) => name), trustPolicy.upgradePackages, '兩個升級套件都讀了自己的 packument')
  }
})

test('BL-516: the npm-only lane fails closed — tampered bytes, a mirror-made signature, an unknown npm key, an undeclared network, a wrong package set, an unreadable packument', async () => {
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
  const spki = publicKey.export({ type: 'spki', format: 'der' })
  const keyid = `SHA256:${createHash('sha256').update(spki).digest('base64').replace(/=+$/, '')}`
  const sign = (message) => { const signer = createSign('SHA256'); signer.update(message); signer.end(); return signer.sign(privateKey, 'base64') }
  const base = { packages: realPackages(), version: REAL_162.version, policy: trustPolicy, registryPolicy: closedHttpMirror }
  // 被換掉的位元組:鏡像回的 integrity 與鎖檔不同 → 紅
  const otherIntegrity = `sha512-${createHash('sha512').update('mirror swapped the tarball').digest('base64')}`
  await assert.rejects(verifyNpmRegistryRelease({
    ...base,
    readPackument: packumentFrom({ ...REAL_162, '@qijenchen/design-system': { ...REAL_162['@qijenchen/design-system'], integrity: otherIntegrity } }, REAL_162.version),
  }), /GOV-SUPPLY-002:@qijenchen\/design-system@0\.1\.0-beta\.162: registry integrity .* differs from the lock/)
  // 鏡像自己簽、自己的 keyid:內附清單沒有 → 紅(不取鏡像回的公鑰),訊息指名在連得到 GitHub / Sigstore 的機器升這一次
  const forged = Object.fromEntries(trustPolicy.upgradePackages.map((name) => [name, {
    ...REAL_162[name],
    signatures: [{ keyid, sig: sign(`${name}@${REAL_162.version}:${REAL_162[name].integrity}`) }],
  }]))
  await assert.rejects(verifyNpmRegistryRelease({ ...base, readPackument: packumentFrom(forged, REAL_162.version) }),
    (error) => /GOV-SUPPLY-002:.*signature keyid SHA256:.* has no official public key/.test(error.message)
      && /npm public keys shipped in this repository's scripts/.test(error.message)
      && /tuf-repo-cdn\.sigstore\.dev/.test(error.message) && /docs\/04-ds-upgrade\.md/.test(error.message))
  // 同一份偽簽,測試把那把金鑰當成內附 → 過(證明上一段紅是金鑰來源,不是別的欄位)
  assert.equal((await verifyNpmRegistryRelease({ ...base, keys: [{ keyid, key: spki.toString('base64'), expires: null }], readPackument: packumentFrom(forged, REAL_162.version) })).keyids[0], keyid)
  // 真簽章、但被改一個位元 → 紅
  const flipped = { ...REAL_162, '@qijenchen/storybook-config': { ...REAL_162['@qijenchen/storybook-config'], signatures: [{ ...REAL_162['@qijenchen/storybook-config'].signatures[0], sig: `${REAL_162['@qijenchen/storybook-config'].signatures[0].sig.slice(0, -6)}AAAAA=` }] } }
  await assert.rejects(verifyNpmRegistryRelease({ ...base, readPackument: packumentFrom(flipped, REAL_162.version) }), /registry signature SHA256:DhQ8.* is invalid/)
  // 沒有簽章 → 紅
  await assert.rejects(verifyNpmRegistryRelease({ ...base, readPackument: packumentFrom({ ...REAL_162, '@qijenchen/design-system': { ...REAL_162['@qijenchen/design-system'], signatures: [] } }, REAL_162.version) }), /registry signature is missing/)
  // 沒宣告封閉網路 → 這條車道不開(沒宣告照舊走 GitHub / Sigstore,不自動降級)
  await assert.rejects(verifyNpmRegistryRelease({ ...base, registryPolicy: { ...closedHttpMirror, closedNetwork: false }, readPackument: packumentFrom(REAL_162, REAL_162.version) }), /requires "closedNetwork": true/)
  // 套件集合 / 順序 / 版號不對 → 紅
  await assert.rejects(verifyNpmRegistryRelease({ ...base, packages: realPackages().reverse(), readPackument: packumentFrom(REAL_162, REAL_162.version) }), /package order\/set differs/)
  await assert.rejects(verifyNpmRegistryRelease({ ...base, packages: realPackages().slice(0, 1), readPackument: packumentFrom(REAL_162, REAL_162.version) }), /exact trusted package set/)
  await assert.rejects(verifyNpmRegistryRelease({ ...base, version: '0.1.0-beta.161', readPackument: packumentFrom(REAL_162, REAL_162.version) }), /upgrade npm identity is invalid/)
  // packument 讀不到 → 紅,說明這條車道只認 registry 簽章
  await assert.rejects(verifyNpmRegistryRelease({ ...base, readPackument: async () => { throw new Error('HTTP 503') } }), /packument read failed \(HTTP 503\); the npm-only upgrade lane verifies the release only through the registry signature/)
  // 空金鑰清單 → 紅
  await assert.rejects(verifyNpmRegistryRelease({ ...base, keys: [], readPackument: packumentFrom(REAL_162, REAL_162.version) }), /keys are missing/)
})

test('BL-516: pinned npm key freshness — a new npm key or a changed key/expiry is a problem; the 2026-12-14 endpoint shape is clean', () => {
  // 2026-12-14 https://registry.npmjs.org/-/npm/v1/keys 的內容 = 內附清單本身
  assert.deepEqual(pinnedNpmRegistryKeysProblems(PINNED_NPM_REGISTRY_KEYS.map((key) => ({ ...key }))), [])
  assert.deepEqual(PINNED_NPM_REGISTRY_KEYS.map((key) => key.keyid), ['SHA256:jl3bwswu80PjjokCgh0o2w5c2U4LhQAE57gj9cz1kzA', 'SHA256:DhQ8wR5APBvFHLF/+Tc+AYvPOdTpcIDqOhxsBHRwC7U'])
  const rotated = [...PINNED_NPM_REGISTRY_KEYS, { keyid: 'SHA256:newKey', key: 'MFkw', expires: null }]
  assert.match(pinnedNpmRegistryKeysProblems(rotated).join('\n'), /新的簽章公鑰 SHA256:newKey/)
  assert.match(pinnedNpmRegistryKeysProblems([{ ...PINNED_NPM_REGISTRY_KEYS[1], expires: '2027-01-01T00:00:00.000Z' }]).join('\n'), /公鑰或到期日與內附清單不同/)
  assert.match(pinnedNpmRegistryKeysProblems([{ ...PINNED_NPM_REGISTRY_KEYS[1], key: 'MFkwOTHER' }]).join('\n'), /公鑰或到期日與內附清單不同/)
  assert.match(pinnedNpmRegistryKeysProblems([]).join('\n'), /沒有回任何公鑰/)
  assert.match(pinnedNpmRegistryKeysProblems(undefined).join('\n'), /沒有回任何公鑰/)
})
