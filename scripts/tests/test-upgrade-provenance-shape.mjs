#!/usr/bin/env node
// Focused shape tests for verifiedProvenanceStatement against the REAL npm 11.19
// `audit signatures --json` output ({invalid, missing} only — no verified array)
// plus the canonical-registry attestation readback route. This is the exact
// surface whose untested hypothesized shape blocked every consumer sync-all
// upgrade at GOV-SUPPLY-002 (2026-08-05, WM beta.110 hop).
import assert from 'node:assert/strict'
import test from 'node:test'
import { githubReadAccessHint, verifiedProvenanceStatement, PROVENANCE_TYPE } from '../verify-upgrade-provenance.mjs'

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
