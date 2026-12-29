#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M37 「量測拿到 `NaN`／空集合／零筆,代表的是「這次沒看到」,不是「那件事沒發生」」
// @implements infra/governance/providers/harness-authority-contracts.json#entries.entryId=evidence-provenance-and-parity 「unsigned approval, cross-repository replay, arbitrary callbacks, policy/issuer/image substitution, links, contention and partial publication fail closed」
// @implements infra/governance/providers/harness-authority-contracts.json#entries.entryId=evidence-provenance-and-parity 「this tool version rejects every managed-broker activation attempt until canonical signed broker/model-authority receipt validators are reused」
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { generateKeyPairSync, sign } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'
import {
  applyReviewedVisualBaseline,
  checkVisualBaseline,
  expectedVisualReviewImages,
  planVisualBaseline,
  validateVisualBaselineReview,
} from '../../packages/design-system/tools/visual-baseline/index.mjs'
import { runVisualBaselineCli } from '../../packages/design-system/tools/visual-baseline/cli.mjs'
import {
  compareUtf8Bytes,
  sha256,
  stableStringify,
} from '../../packages/design-system/tools/shared/safe-filesystem.mjs'
import { emptyScopeVerdict, largestDiffBlock, pixelDiffExceedsBudget, VISUAL_AUDIT_JUDGEMENTS, visualAuditExitCode } from '../lib/visual-audit-exit-policy.mjs'
import { ANNOTATION_LIMIT, escapeWorkflowCommandData, formatInstrumentFailureAnnotation, formatVisualAuditAnnotations, inGitHubActions, visualAuditFailureItems, visualAuditReportFile } from '../lib/visual-audit-annotations.mjs'

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

function withAdversarialLocaleCompare(locale, callback) {
  const descriptor = Object.getOwnPropertyDescriptor(String.prototype, 'localeCompare')
  assert.ok(descriptor)
  const collator = new Intl.Collator(locale, { usage: 'sort', sensitivity: 'variant' })
  Object.defineProperty(String.prototype, 'localeCompare', {
    ...descriptor,
    value(other) {
      return collator.compare(String(this), String(other))
    },
  })
  try {
    return callback()
  } finally {
    Object.defineProperty(String.prototype, 'localeCompare', descriptor)
  }
}

function png(body) {
  const digest = Buffer.from(sha256(body), 'hex')
  const image = new PNG({ width: 1, height: 1 })
  image.data[0] = digest[0]
  image.data[1] = digest[1]
  image.data[2] = digest[2]
  image.data[3] = 255
  return PNG.sync.write(image)
}

function writeJson(path, value) {
  const bytes = Buffer.from(`${JSON.stringify(value, null, 2)}\n`)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, bytes)
  return sha256(bytes)
}

function fixture({ candidate, baseline }) {
  const root = mkdtempSync(join(tmpdir(), 'visual-baseline-review-'))
  for (const [directory, files] of [['candidate', candidate], ['baseline', baseline]]) {
    mkdirSync(join(root, directory), { recursive: true })
    for (const [path, body] of Object.entries(files)) {
      const target = join(root, directory, path)
      mkdirSync(dirname(target), { recursive: true })
      writeFileSync(target, png(body))
    }
  }
  execFileSync('git', ['init', '--quiet'], { cwd: root, stdio: 'pipe' })
  execFileSync('git', ['remote', 'add', 'origin', `https://github.com/qijenchen-visual-fixtures/${basename(root).toLowerCase()}.git`], { cwd: root, stdio: 'pipe' })
  execFileSync('git', ['add', '--', 'candidate', 'baseline'], { cwd: root, stdio: 'pipe' })
  execFileSync('git', ['-c', 'user.name=Visual Fixture', '-c', 'user.email=visual-fixture@example.invalid', '-c', 'commit.gpgsign=false', 'commit', '--quiet', '-m', 'visual fixture base'], { cwd: root, stdio: 'pipe' })
  return root
}

test('Unicode visual paths and proposal digests use UTF-8 byte order under adversarial Intl locales', () => {
  const root = fixture({
    candidate: {
      'ä-image.png': 'new umlaut image',
      'z-image.png': 'new z image',
    },
    baseline: {
      'ä-image.png': 'old umlaut image',
      'z-image.png': 'old z image',
    },
  })
  const names = ['z-image.png', 'ä-image.png']
  const locales = ['en-US', 'sv-SE']
  const localeOrders = locales.map((locale) => [...names].sort(new Intl.Collator(locale).compare))
  assert.notDeepEqual(localeOrders[0], localeOrders[1])
  const statements = {
    'ä-image.png': 'Reviewed the Unicode umlaut image replacement.',
    'z-image.png': 'Reviewed the ASCII z image replacement.',
  }
  const proposals = locales.map((locale) => withAdversarialLocaleCompare(locale, () => planVisualBaseline({
    repoRoot: root,
    authorIdentity: 'unicode-order-audit',
    candidateRoot: 'candidate',
    baselineRoot: 'baseline',
    statements,
  })))
  assert.deepEqual(proposals[0], proposals[1])
  assert.equal(proposals[0].proposalDigest, proposals[1].proposalDigest)

  const expectedPaths = ['ä-image.png', 'z-image.png'].sort(compareUtf8Bytes)
  assert.deepEqual(proposals[0].candidateInventory.map((row) => row.path), expectedPaths)
  assert.deepEqual(proposals[0].baselineInventory.map((row) => row.path), expectedPaths)
  assert.deepEqual(proposals[0].images.map((row) => row.path), expectedPaths)
})

function activateTrust(root, { human = null, managed = null, role = 'consumer' } = {}) {
  const governanceRoot = role === 'authority' ? 'infra/governance' : role === 'consumer' ? 'governance' : null
  assert.ok(governanceRoot, `unsupported visual review trust role:${role}`)
  const issuers = [human, managed].filter(Boolean).map((row) => ({
    keyId: row.keyId,
    subject: row.subject,
    publicKeySpki: row.publicKey.export({ format: 'der', type: 'spki' }).toString('base64'),
    roles: [row.role],
    status: 'active',
    notBefore: '2026-07-22T00:00:00.000Z',
    notAfter: '2026-07-23T00:00:00.000Z',
    revokedAt: null,
  }))
  const registry = { $schema: '../schemas/issuer-registry.schema.json', schemaVersion: 1, algorithm: 'ed25519', issuers }
  const issuerRegistrySha256 = writeJson(join(root, governanceRoot, 'trust/issuers.json'), registry)
  let activationEvidencePath = null
  let activationEvidenceSha256 = null
  let modelAuthorityPolicyDigest = null
  let brokerPolicyDigest = null
  let activation = null
  if (managed) {
    modelAuthorityPolicyDigest = sha256('model-authority-policy')
    brokerPolicyDigest = sha256('broker-policy')
    activation = {
      schemaVersion: 1,
      kind: 'managed-model-broker-activation-readback',
      status: 'active',
      executionClass: 'model-broker',
      activationBundleDigest: sha256('activation-bundle'),
      managedReceiptDigest: sha256('managed-receipt'),
      modelAuthorityPolicyDigest,
      brokerPolicyDigest,
      issuerRegistryDigest: issuerRegistrySha256,
      signedReadbackDigest: sha256('signed-readback'),
    }
    activationEvidencePath = 'visual-baseline-managed-broker-activation.json'
    activationEvidenceSha256 = writeJson(join(root, governanceRoot, activationEvidencePath), activation)
  }
  const policy = {
    $schema: './schemas/visual-baseline-review-policy.schema.json',
    schemaVersion: 1,
    kind: 'visual-baseline-review-trust-policy',
    status: human ? 'active' : 'not-activated',
    issuerRegistryPath: 'trust/issuers.json',
    issuerRegistrySha256,
    human: { status: human ? 'active' : 'not-activated', allowedKeyIds: human ? [human.keyId] : [] },
    managedBroker: {
      status: managed ? 'active' : 'not-activated',
      allowedKeyIds: managed ? [managed.keyId] : [],
      activationEvidencePath,
      activationEvidenceSha256,
      modelAuthorityPolicyDigest,
      brokerPolicyDigest,
    },
  }
  writeJson(join(root, governanceRoot, 'visual-baseline-review-policy.json'), policy)
  return { policy, registry, activation }
}

function signedHumanReview(proposal, authority, reviewedAt = '2026-07-22T01:00:00.000Z') {
  const review = {
    schemaVersion: 1,
    kind: 'human-visual-baseline-review',
    proposalDigest: proposal.proposalDigest,
    decision: 'approved',
    reviewer: authority.subject,
    reviewedAt,
    images: expectedVisualReviewImages(proposal),
    attestation: null,
  }
  const core = structuredClone(review)
  delete core.attestation
  const unsigned = {
    schemaVersion: 1,
    kind: 'human-visual-baseline-review-attestation',
    algorithm: 'ed25519',
    reviewDomain: proposal.reviewDomain,
    repositoryIdentity: proposal.repository.identity,
    baseCommit: proposal.repository.headCommit,
    baseTree: proposal.repository.headTree,
    proposalDigest: proposal.proposalDigest,
    reviewDigest: sha256(stableStringify(core)),
    authorIdentity: proposal.authorIdentity,
    issuerRegistryDigest: proposal.reviewTrust.issuerRegistrySha256,
    policyDigest: proposal.reviewTrust.policySha256,
    issuedAt: reviewedAt,
    expiresAt: '2026-07-22T01:20:00.000Z',
    signerKeyId: authority.keyId,
    subject: authority.subject,
  }
  review.attestation = { ...unsigned, signature: sign(null, Buffer.from(stableStringify(unsigned)), authority.privateKey).toString('base64url') }
  return review
}

function authority(keyId, subject, role) {
  const pair = generateKeyPairSync('ed25519')
  return { ...pair, keyId, subject, role }
}

test('one canonical trust-policy byte image resolves mechanically in authority and BOM-projected consumer roles', () => {
  const canonicalRoot = join(REPO_ROOT, 'infra/governance')
  const files = [
    'visual-baseline-review-policy.json',
    'schemas/visual-baseline-review-policy.schema.json',
    'schemas/issuer-registry.schema.json',
    'trust/issuers.json',
  ]
  for (const role of ['authority', 'consumer']) {
    const root = fixture({ candidate: { 'image.png': 'new' }, baseline: { 'image.png': 'old' } })
    const projectionRoot = role === 'authority' ? 'infra/governance' : 'governance'
    for (const path of files) {
      const destination = join(root, projectionRoot, path)
      mkdirSync(dirname(destination), { recursive: true })
      writeFileSync(destination, readFileSync(join(canonicalRoot, path)))
    }
    const policyPath = join(root, projectionRoot, 'visual-baseline-review-policy.json')
    const policy = JSON.parse(readFileSync(policyPath, 'utf8'))
    const registry = JSON.parse(readFileSync(join(root, projectionRoot, policy.issuerRegistryPath), 'utf8'))
    assert.ok(existsSync(resolve(dirname(policyPath), policy.$schema)))
    assert.ok(existsSync(resolve(dirname(join(root, projectionRoot, 'trust/issuers.json')), registry.$schema)))
    const proposal = planVisualBaseline({
      repoRoot: root,
      authorIdentity: 'portable-policy-audit-label',
      candidateRoot: 'candidate',
      baselineRoot: 'baseline',
      statements: { 'image.png': 'Reviewed the role-portable visual candidate bytes.' },
    })
    assert.equal(proposal.reviewTrust.status, 'not-activated')
    assert.equal(proposal.reviewTrust.policyPath, `${projectionRoot}/visual-baseline-review-policy.json`)
    assert.equal(proposal.reviewTrust.issuerRegistryPath, `${projectionRoot}/trust/issuers.json`)
  }
})

test('ambient Git config injection cannot substitute the proposal repository identity', () => {
  const root = fixture({ candidate: { 'image.png': 'new' }, baseline: { 'image.png': 'old' } })
  const poisoned = {
    GIT_CONFIG_COUNT: process.env.GIT_CONFIG_COUNT,
    GIT_CONFIG_KEY_0: process.env.GIT_CONFIG_KEY_0,
    GIT_CONFIG_VALUE_0: process.env.GIT_CONFIG_VALUE_0,
    GIT_CONFIG_PARAMETERS: process.env.GIT_CONFIG_PARAMETERS,
  }
  try {
    process.env.GIT_CONFIG_COUNT = '1'
    process.env.GIT_CONFIG_KEY_0 = 'remote.origin.url'
    process.env.GIT_CONFIG_VALUE_0 = 'https://github.com/attacker/substituted.git'
    process.env.GIT_CONFIG_PARAMETERS = "'remote.origin.url=https://github.com/attacker/parameters.git'"
    const proposal = planVisualBaseline({
      repoRoot: root,
      authorIdentity: 'git-environment-negative-probe',
      candidateRoot: 'candidate',
      baselineRoot: 'baseline',
      statements: { 'image.png': 'Verified repository identity ignores ambient Git injection.' },
    })
    assert.match(proposal.repository.identity, /^github\.com\/qijenchen-visual-fixtures\//)
    assert.doesNotMatch(proposal.repository.identity, /attacker/)
  } finally {
    for (const [key, value] of Object.entries(poisoned)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
})

test('allowlisted signed human review atomically replaces, creates, and deletes exact decoded PNGs', () => {
  const root = fixture({ candidate: { 'same.png': 'same', 'replace.png': 'new', 'nested/create.png': 'create' }, baseline: { 'same.png': 'same', 'replace.png': 'old', 'delete.png': 'delete' } })
  const reviewer = authority('human-reviewer', 'trusted-human-reviewer', 'visual-baseline-reviewer')
  activateTrust(root, { human: reviewer })
  const proposal = planVisualBaseline({
    repoRoot: root,
    authorIdentity: 'proposal-author',
    candidateRoot: 'candidate',
    baselineRoot: 'baseline',
    statements: {
      'delete.png': 'Removed the obsolete legacy state snapshot.',
      'nested/create.png': 'Added the reviewed nested empty-state snapshot.',
      'replace.png': 'Primary control spacing and border changed intentionally.',
    },
  })
  const review = signedHumanReview(proposal, reviewer)
  const now = new Date('2026-07-22T01:05:00.000Z')
  assert.equal(checkVisualBaseline({ repoRoot: root, proposal, review, now }).state, 'pending')
  const before = readFileSync(join(root, 'baseline/replace.png'))
  writeFileSync(join(root, 'baseline/.qijenchen-visual-baseline.lock'), 'first-writer\n')
  assert.throws(() => applyReviewedVisualBaseline({ repoRoot: root, proposal, review, now, expectedProposalDigest: proposal.proposalDigest }), /another tool transaction is active/)
  assert.deepEqual(readFileSync(join(root, 'baseline/replace.png')), before)
  unlinkSync(join(root, 'baseline/.qijenchen-visual-baseline.lock'))
  assert.equal(applyReviewedVisualBaseline({ repoRoot: root, proposal, review, now, expectedProposalDigest: proposal.proposalDigest }).changed, 3)
  assert.equal(checkVisualBaseline({ repoRoot: root, proposal, review, now }).state, 'applied')
  assert.deepEqual(readFileSync(join(root, 'baseline/replace.png')), readFileSync(join(root, 'candidate/replace.png')))
  assert.equal(applyReviewedVisualBaseline({ repoRoot: root, proposal, review, now, expectedProposalDigest: proposal.proposalDigest }).changed, 0)
})

test('a valid signed review cannot replay across repositories with identical image and trust bytes', () => {
  const reviewer = authority('human-reviewer', 'trusted-human-reviewer', 'visual-baseline-reviewer')
  const first = fixture({ candidate: { 'image.png': 'new' }, baseline: { 'image.png': 'old' } })
  const second = fixture({ candidate: { 'image.png': 'new' }, baseline: { 'image.png': 'old' } })
  activateTrust(first, { human: reviewer })
  activateTrust(second, { human: reviewer })
  const proposal = planVisualBaseline({
    repoRoot: first,
    authorIdentity: 'proposal-author',
    candidateRoot: 'candidate',
    baselineRoot: 'baseline',
    statements: { 'image.png': 'Reviewed the exact shared image bytes for repository one.' },
  })
  const review = signedHumanReview(proposal, reviewer)
  assert.throws(() => validateVisualBaselineReview({
    repoRoot: second,
    proposal,
    review,
    now: new Date('2026-07-22T01:05:00.000Z'),
  }), /repository origin\/HEAD commit\/tree differs from the proposal trust domain/)
})

test('unsigned/self-reported human review, forged review, and caller callbacks fail closed', () => {
  const root = fixture({ candidate: { 'image.png': 'new' }, baseline: { 'image.png': 'old' } })
  const proposal = planVisualBaseline({ repoRoot: root, authorIdentity: 'proposal-author', candidateRoot: 'candidate', baselineRoot: 'baseline', statements: { 'image.png': 'Changed the selected row emphasis intentionally.' } })
  writeJson(join(root, 'proposal.json'), proposal)
  assert.throws(() => runVisualBaselineCli(['check', '--root', root, '--proposal', 'proposal.json']), /pending visual changes require --review/)
  const selfReport = {
    schemaVersion: 1,
    kind: 'human-visual-baseline-review',
    proposalDigest: proposal.proposalDigest,
    decision: 'approved',
    reviewer: 'made-up-reviewer',
    reviewedAt: '2026-07-22T01:00:00.000Z',
    images: expectedVisualReviewImages(proposal),
    attestation: {},
  }
  assert.throws(() => validateVisualBaselineReview({ repoRoot: root, proposal, review: selfReport, now: new Date('2026-07-22T01:05:00.000Z') }), /not activated/)
  assert.throws(() => applyReviewedVisualBaseline({ repoRoot: root, proposal, review: selfReport, expectedProposalDigest: proposal.proposalDigest, modelVerifier: () => true }), /rejects caller callbacks/)
})

test('proposal, trust-policy, issuer, rogue/missing image, mode, symlink, and corrupt PNG substitution fail closed', () => {
  const root = fixture({ candidate: { 'image.png': 'new' }, baseline: { 'image.png': 'old' } })
  const reviewer = authority('human-reviewer', 'trusted-human-reviewer', 'visual-baseline-reviewer')
  activateTrust(root, { human: reviewer })
  const proposal = planVisualBaseline({ repoRoot: root, authorIdentity: 'proposal-author', candidateRoot: 'candidate', baselineRoot: 'baseline', statements: { 'image.png': 'Updated the reviewed field focus treatment.' } })
  writeFileSync(join(root, 'candidate/rogue.png'), png('rogue'))
  assert.throws(() => checkVisualBaseline({ repoRoot: root, proposal }), /candidate inventory changed/)

  const poisoned = fixture({ candidate: { 'image.png': 'new' }, baseline: { 'image.png': 'old' } })
  symlinkSync(join(poisoned, 'candidate/image.png'), join(poisoned, 'candidate/alias.png'))
  assert.throws(() => planVisualBaseline({ repoRoot: poisoned, authorIdentity: 'proposal-author', candidateRoot: 'candidate', baselineRoot: 'baseline', statements: {} }), /symbolic link/)

  const corrupt = fixture({ candidate: { 'image.png': 'new' }, baseline: { 'image.png': 'old' } })
  writeFileSync(join(corrupt, 'candidate/image.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]))
  assert.throws(() => planVisualBaseline({ repoRoot: corrupt, authorIdentity: 'proposal-author', candidateRoot: 'candidate', baselineRoot: 'baseline', statements: { 'image.png': 'Corrupt candidate must never be accepted.' } }), /complete CRC-valid decodable PNG/)

  const swapped = fixture({ candidate: { 'image.png': 'new' }, baseline: { 'image.png': 'old' } })
  activateTrust(swapped, { human: reviewer })
  const swappedProposal = planVisualBaseline({ repoRoot: swapped, authorIdentity: 'proposal-author', candidateRoot: 'candidate', baselineRoot: 'baseline', statements: { 'image.png': 'Updated the reviewed content hierarchy and spacing.' } })
  chmodSync(join(swapped, 'baseline/image.png'), 0o700)
  assert.throws(() => checkVisualBaseline({ repoRoot: swapped, proposal: swappedProposal }), /partial, rogue, missing, or concurrently changed/)
  chmodSync(join(swapped, 'baseline/image.png'), 0o644)
  writeFileSync(join(swapped, 'governance/visual-baseline-review-policy.json'), '{}\n')
  assert.throws(() => validateVisualBaselineReview({ repoRoot: swapped, proposal: swappedProposal, review: signedHumanReview(swappedProposal, reviewer), now: new Date('2026-07-22T01:05:00.000Z') }), /invalid or open shape/)
})

test('digest-only pseudo activation cannot enable managed model review', () => {
  const root = fixture({ candidate: { 'image.png': 'new' }, baseline: { 'image.png': 'old' } })
  const managed = authority('managed-runtime', 'managed-runtime-subject', 'runtime-evidence-issuer')
  activateTrust(root, { managed, role: 'authority' })
  assert.throws(() => planVisualBaseline({
    repoRoot: root,
    authorIdentity: 'proposal-author',
    candidateRoot: 'candidate',
    baselineRoot: 'baseline',
    statements: { 'image.png': 'Digest strings cannot activate managed visual review.' },
  }), /reserved but not activated.*canonical signed model-broker receipt validators/)
})

// 2026-09-23 run #293:重拍模式下 pixel diff 是對「正要被取代的 baseline」算的,破預算是必然不是訊號;
// 舊版把它算成失敗,參考 commit 的重拍寫完 baseline 卻 exit 1。判定表:一般模式五個計數任一 > 0 → 1;
// 重拍模式只有 render error → 1;負數 / 非整數 → 拒絕。
test('visual-audit exit policy:一般模式五計數任一即紅,重拍模式只有 render error 才紅', () => {
  const zero = { contrastViolations: 0, geometryViolations: 0, diffBudgetBreached: 0, renderErrors: 0, diffErrors: 0 }
  assert.equal(visualAuditExitCode({ ...zero }), 0)
  assert.equal(visualAuditExitCode({ ...zero, updateBaseline: true }), 0)
  for (const key of ['contrastViolations', 'geometryViolations', 'diffBudgetBreached', 'renderErrors', 'diffErrors']) {
    assert.equal(visualAuditExitCode({ ...zero, [key]: 1 }), 1, `一般模式 ${key}=1 必紅`)
    assert.equal(visualAuditExitCode({ ...zero, [key]: 1, updateBaseline: true }), key === 'renderErrors' ? 1 : 0, `重拍模式 ${key}=1`)
  }
  // 重拍時 124 張全破預算(換了渲染器)+ 少數 contrast 違規:寫 baseline 仍要放行;但只要一個 story 404 就不准
  assert.equal(visualAuditExitCode({ ...zero, updateBaseline: true, diffBudgetBreached: 124, contrastViolations: 3, diffErrors: 2 }), 0)
  assert.equal(visualAuditExitCode({ ...zero, updateBaseline: true, diffBudgetBreached: 124, renderErrors: 1 }), 1)
  assert.equal(visualAuditExitCode({ ...zero, updateBaseline: 'true' }), 0, 'updateBaseline 只認布林 true(字串不算),其餘走一般模式 —— 零計數仍是 0')
  assert.equal(visualAuditExitCode({ ...zero, updateBaseline: 'true', diffBudgetBreached: 1 }), 1, '字串 "true" 不是重拍模式 → 一般模式必紅')
  assert.throws(() => visualAuditExitCode({ ...zero, renderErrors: -1 }), /must be a non-negative integer/)
  assert.throws(() => visualAuditExitCode({ ...zero, diffErrors: 1.5 }), /must be a non-negative integer/)
  assert.equal(visualAuditExitCode({ ...zero, contrastViolations: undefined }), 0, '省略的計數走預設 0(解構預設值),不是錯誤')
  assert.throws(() => visualAuditExitCode({ ...zero, contrastViolations: '3' }), /must be a non-negative integer/, '字串數字不算整數')
  assert.throws(() => visualAuditExitCode({ ...zero, geometryViolations: null }), /must be a non-negative integer/, 'null 不走預設值,必須拒絕')
})

// BL-308:重拍 job 把「儀器穩不穩」與「內容對不對」分成兩步判。兩半合起來要剛好等於原本的五個計數 —— 少一個 = 放寬,重疊 = 又連坐。
test('visual-audit 兩個判定:穩定性與內容各看一半,合起來等於一般模式', () => {
  const zero = { contrastViolations: 0, geometryViolations: 0, diffBudgetBreached: 0, renderErrors: 0, diffErrors: 0 }
  const { all, stability, content } = VISUAL_AUDIT_JUDGEMENTS
  assert.deepEqual([...stability, ...content].sort(), [...all].sort())
  assert.deepEqual([...all].sort(), Object.keys(zero).sort())
  for (const key of all) {
    const verdicts = ['stability', 'content'].map((judge) => visualAuditExitCode({ ...zero, [key]: 1, judge }))
    assert.deepEqual(verdicts, content.includes(key) ? [0, 1] : [1, 0], `${key}=1 只有一半紅`)
  }
  assert.throws(() => visualAuditExitCode({ ...zero, judge: 'pixels' }), /judge must be one of/)
  const results = [
    { id: 'a', geometryViolations: [{ assertion: 'x', type: 'gap', index: 0, actual: 4, expected: 8 }], contrast: { violations: [{ ratio: 3, threshold: 4.5 }] } },
    { id: 'b', error: 'story 404', diff: { error: 'baseline missing' } },
    { id: 'c', diff: { pct: 1, diffPixels: 9, exceedBudget: true } },
  ]
  const kinds = (judge) => visualAuditFailureItems(results, { judge, budgetPct: 0.5 }).map((item) => item.kind).sort()
  assert.deepEqual(kinds('stability'), ['diff-error', 'pixel-diff', 'render-error'], '指名行跟著那一半走')
  assert.deepEqual(kinds('content'), ['contrast', 'geometry:gap'])
  assert.deepEqual(kinds('all'), [...kinds('stability'), ...kinds('content')].sort())
})

// 只看「佔整張幾 %」時,小元件整個換掉也佔不到 0.5%:165 張基準圖有 62 張跟畫面不同,只有 1 張紅。加看最大一塊相連的差異。
test('visual-audit 破預算:小元件整個換掉要紅,沒改、顏色只差一點、散落的零星點不紅', () => {
  const page = (paint) => { const p = new PNG({ width: 1440, height: 900 }); p.data.fill(255); paint?.((x, y, w, h, v = 0) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) p.data.fill(v, (j * 1440 + i) * 4, (j * 1440 + i) * 4 + 3) }); return p }
  const judge = (before, after) => {
    const pct = pixelmatch(before.data, after.data, null, 1440, 900, { threshold: 0.1 }) / (1440 * 900) * 100
    const largestBlock = largestDiffBlock(before, after, pixelmatch)
    return { pct, largestBlock, red: pixelDiffExceedsBudget({ pct, largestBlock }), oldRed: pct > 0.5 }
  }
  const icon = page((box) => box(700, 400, 16, 16))
  const swapped = judge(icon, page((box) => { box(700, 400, 16, 4); box(700, 412, 16, 4) }))
  assert.deepEqual([swapped.red, swapped.oldRed], [true, false], '16px 圖示換一個:新判定紅、只看百分比不紅')
  assert.equal(swapped.largestBlock, 128)
  assert.equal(judge(icon, page((box) => box(700, 400, 16, 16))).largestBlock, 0, '沒改 → 0')
  assert.equal(judge(icon, page((box) => box(700, 400, 16, 16, 3))).largestBlock, 0, '顏色差 3 階看不出來')
  // 淺色的一整塊不見:百分比那條的顏色門檻(0.1)都看不到,最大一塊要看到
  for (const [what, color, h] of [['骨架 #f5f5f5', 245, 30], ['整列的滑過底色 #fafafa', 250, 40]]) {
    const gone = judge(page((box) => box(100, 600, 1000, h, color)), page())
    assert.deepEqual([gone.pct, gone.largestBlock, gone.red], [0, 1000 * h, true], `${what} 整塊不見`)
  }
  // 圓弧細線的圖示(button-icon-only 那張裡的放大鏡,14×14 灰階):幾乎每一點都被 pixelmatch 當反鋸齒,不算進去就只剩 15 點
  const magnifier = 'ffffffffeab99ec9f7ffffffffff ffffef774c788c6e3fa7ffffffff ffeb3a86fcffffffe64e70ffffff ff6c77fffffffffffff33cb8ffff d332f4ffffffffffffffb646ffff a260fffffffffffffffff226eeff 8d74fffffffffffffffffd2bd7ff b24bffffffffffffffffd927faff db26d2ffffffffffffff824effff ff6e4ef7ffffffffffbd27bbffff fff6613fbbe5f9db962c28b8ffff ffffffac4726262b5fd9b529b1ff ffffffffffefd4faffffffac26ba ffffffffffffffffffffffffb7c7'.split(' ')
  const lens = judge(page((box) => magnifier.forEach((row, y) => row.match(/../g).forEach((v, x) => box(700 + x, 400 + y, 1, 1, parseInt(v, 16))))), page())
  assert.deepEqual([lens.largestBlock, lens.red], [83, true], '放大鏡整顆不見')
  // 一行字:每個字 6×2 = 12 點,字距 4px,彼此不相連也算同一塊;同樣 12 點、隔 40px 一個的零星點各算各的
  const glyphs = (step) => judge(page(), page((box) => { for (let k = 0; k < 10; k++) box(100 + k * step, 200, 6, 2) }))
  assert.deepEqual([glyphs(10).largestBlock, glyphs(10).red], [120, true], '換掉一行字')
  assert.deepEqual([glyphs(40).largestBlock, glyphs(40).red], [12, false], '零星點')
  // 左右緣不相接:貼右緣的一塊與下一列貼左緣的一塊不是同一塊
  assert.equal(judge(page(), page((box) => { box(1438, 8, 2, 5); box(0, 16, 2, 5) })).largestBlock, 10)
  // 只准變嚴:超過 0.5% 的照舊紅,不管散成幾塊
  assert.equal(pixelDiffExceedsBudget({ pct: 0.51, largestBlock: 1 }), true)
})

// 2026-09-25(待辦總帳 C5):0 個 scenario 原本一律 exit 0 ——`--scope=all` 在斷言檔讀成空時一張圖都沒截就綠了。
// 只有 scope=changed 可以合法地不適用;all / component:X / 未知 scope / --urls 的 0 都是儀器失效。
test('visual-audit 0 個 scenario:只有 scope=changed 放行,其餘儀器失效', () => {
  assert.equal(emptyScopeVerdict({ scope: 'changed' }).exitCode, 0)
  assert.equal(emptyScopeVerdict({}).exitCode, 0, '預設 scope 就是 changed(與 visual-audit.mjs 的預設同一個)')
  assert.equal(emptyScopeVerdict({ scope: 'all' }).exitCode, 1)
  assert.equal(emptyScopeVerdict({ scope: 'component:buton' }).exitCode, 1, '元件名打錯不得綠')
  assert.equal(emptyScopeVerdict({ scope: 'whatever' }).exitCode, 1, '未知 scope 退回 all,0 個同樣紅')
  assert.equal(emptyScopeVerdict({ scope: 'changed', urls: 'http://x' }).exitCode, 1, '--urls 優先於 scope,給了卻 0 個 = 解析壞了')
  assert.match(emptyScopeVerdict({ scope: 'all' }).reason, /什麼都沒截/)
})

// 2026-12-07(0.1.0-beta.161 vis2):重拍 job 第 17 步紅兩次,check-run 註解只有「exit code 1」。GitHub Actions 下 visual-audit
// 把讓結束碼變 1 的每一項印成 `::error title=visual-audit::<名稱> <種類> <數字>`(lib/visual-audit-annotations.mjs)。
// 不變式:指名項數 = 結束碼政策看的那幾個計數相加(所以「有指名 ⇔ 結束碼 1」);重拍模式只指名 render error。
test('visual-audit 指名行:項數 = 結束碼看的計數;重拍模式只指名 render error;上限 20 行 + 彙總;跳脫', () => {
  const results = [
    { id: 'chip-展示--default', geometryViolations: [{ assertion: 'ChipGroup chip 間距 = gap-2(8px)', type: 'selectorMissing', selector: '#storybook-root [role="group"]', error: 'gap: 選不到任何元素' }] },
    { id: 'accountmenu-展示--open-snapshot', geometryViolations: [{ assertion: 'AccountMenu 標題列與選項列等高', type: 'equalHeight', matched: 5, expected: 161, actual: [161, 32, 32, 32, 32] }] },
    { id: 'button-展示--default', contrast: { violations: [{ ratio: 3.98, threshold: 4.5 }] }, diff: { diffPixels: 812, total: 100000, pct: 0.812, exceedBudget: true } },
    { id: 'tag-展示--default', diff: { error: 'dimension mismatch(current 800×600 vs baseline 800×612)' } },
    { id: 'dialog-展示--open', error: 'story 404', instrumentKind: 'navigation' },
    { id: 'clean', geometryViolations: [], contrast: { violations: [] }, diff: { diffPixels: 0, total: 1, pct: 0, exceedBudget: false } },
  ]
  const counts = { contrastViolations: 1, geometryViolations: 2, diffBudgetBreached: 1, renderErrors: 1, diffErrors: 1 }
  const items = visualAuditFailureItems(results, { budgetPct: 0.5 })
  assert.equal(items.length, Object.values(counts).reduce((a, b) => a + b, 0), '一般模式:指名項數 = 五個計數相加')
  assert.equal(visualAuditExitCode(counts), 1)
  const lines = formatVisualAuditAnnotations(items)
  assert.ok(lines.every((l) => l.startsWith('::error title=visual-audit::')))
  assert.ok(lines.some((l) => l.includes('chip-展示--default ChipGroup chip 間距 = gap-2(8px) geometry:selectorMissing matched=0')), lines.join('\n'))
  assert.ok(lines.some((l) => l.includes('geometry:equalHeight actual=[161,32,32,32,32] expected=161')), lines.join('\n'))
  assert.ok(lines.some((l) => l.includes('button-展示--default pixel-diff 0.81%25 > 0.5%25 diffPixels=812')), '% 要跳脫成 %25')
  assert.equal(visualAuditFailureItems([{ id: 'x', diff: { diffPixels: 128, pct: 0.01, largestBlock: 128, exceedBudget: true } }], { budgetPct: 0.5 })[0].value, 'largestBlock=128 > 16 diffPixels=128', '百分比沒超過時指名的是最大一塊')
  assert.ok(lines.some((l) => l.includes('contrast ratio=3.98 threshold=4.5')))
  assert.ok(lines.some((l) => l.includes('tag-展示--default diff-error 800×600 vs 800×612')))
  assert.ok(lines.some((l) => l.includes('dialog-展示--open render-error navigation')))
  // 重拍模式:結束碼只看 render error → 只指名它
  const rebake = visualAuditFailureItems(results, { updateBaseline: true, budgetPct: 0.5 })
  assert.deepEqual(rebake.map((i) => i.kind), ['render-error'])
  assert.equal(visualAuditExitCode({ ...counts, updateBaseline: true }), 1)
  // 全乾淨:0 項 ⇔ 結束碼 0(兩種模式)
  assert.equal(visualAuditFailureItems([results[5]], { budgetPct: 0.5 }).length, 0)
  assert.equal(visualAuditExitCode({ contrastViolations: 0, geometryViolations: 0, diffBudgetBreached: 0, renderErrors: 0, diffErrors: 0 }), 0)
  assert.equal(visualAuditFailureItems(results.slice(0, 4), { updateBaseline: true, budgetPct: 0.5 }).length, 0, '重拍模式沒有 render error → 0 項(結束碼 0)')
  // 上限(GitHub 每步每種只存前 10 則):25 項 → 9 行指名 + 1 行彙總,彙總那一行一定存得進去
  const many = Array.from({ length: 25 }, (_, i) => ({ name: `s${i}`, kind: 'pixel-diff', value: '1% > 0.5%' }))
  const capped = formatVisualAuditAnnotations(many)
  assert.equal(ANNOTATION_LIMIT, 10)
  assert.equal(capped.length, ANNOTATION_LIMIT)
  assert.match(capped.at(-1), /另有 16 項未逐行列出\(共 25 項/)
  assert.equal(formatVisualAuditAnnotations(many.slice(0, 10)).length, 10)
  assert.ok(formatVisualAuditAnnotations(many.slice(0, 10)).every((l) => !l.includes('另有')), '剛好 10 項不加彙總行')
  // BL-320:同一個 job 先跑像素比對、再跑矩陣 —— 兩趟的報告檔名必須不同,否則失敗上傳的 artifact 看不到像素差
  assert.equal(visualAuditReportFile(), 'report.json')
  assert.notEqual(visualAuditReportFile('theme-density'), visualAuditReportFile(), '矩陣那一趟不得蓋掉像素比對的報告')
  assert.match(formatVisualAuditAnnotations(many, { reportFile: visualAuditReportFile('theme-density') }).at(-1), /全部在 report-matrix\.json/)
  // 換行與 % 跳脫(一行不得被拆成兩行指名)
  assert.equal(escapeWorkflowCommandData('a%b\r\nc'), 'a%25b%0D%0Ac')
  assert.match(formatInstrumentFailureAnnotation('first line\nsecond'), /^::error title=visual-audit::instrument-fail first line$/)
  // 只在 GitHub Actions 下印
  assert.equal(inGitHubActions({ GITHUB_ACTIONS: 'true' }), true)
  assert.equal(inGitHubActions({}), false)
  assert.equal(inGitHubActions({ GITHUB_ACTIONS: '1' }), false, 'GitHub 設的是字串 true;其他值不算')
})
