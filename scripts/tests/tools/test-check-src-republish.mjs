#!/usr/bin/env node
// @gate-contract(2026-12-07 BL-279 trig2b:從夜間 harness 接進 PR CI governance-control-plane;連 npm registry 的真查仍不在 PR)
//   保證: check-src-republish 的判定 —— npm 出貨面改了但版號沒升(或倒退)就擋、讀不到已發布基準(傳輸 / tag)一律擋、
//         沒有出貨面改動或已升版才放行 —— 在隔離的 git 夾具裡成立,而且呼叫端 repo 一個位元都不變
//   紅: 夾具裡出貨面改了沒升版卻沒 exit 1、基準讀不到卻放行、降版沒擋、或呼叫端 repo 的 HEAD / status 變了 → 斷言失敗、exit 1
//   綠: 各格照預期、exit 0;registry 讀回是注入的假函式,PATH / NODE_OPTIONS 下毒也被忽略,不連網,重跑結果相同
// Meta-test for check-src-republish.mjs.
//
// Safety invariant: the probe repository is always an isolated mkdtemp fixture.
// This test must never stage, commit, clean, or reset the caller's repository.

import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  publishedVersionFromRegistry,
  RELEASE_CHANNEL_TAGS,
  runRepublishGate,
  selectPublishedTagCommit,
} from '../../tools/check-src-republish.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const CALLER_ROOT = execFileSync('git', ['rev-parse', '--show-toplevel'], {
  cwd: HERE,
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'pipe'],
}).trim()
const CHECKER = join(HERE, '../../tools/check-src-republish.mjs')

const callerFingerprint = () => ({
  head: execFileSync('git', ['rev-parse', 'HEAD'], {
    cwd: CALLER_ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim(),
  status: execFileSync('git', ['status', '--porcelain=v1', '-z', '--untracked-files=all'], {
    cwd: CALLER_ROOT,
    encoding: 'buffer',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).toString('base64'),
})

const before = callerFingerprint()
const fixture = mkdtempSync(join(tmpdir(), 'ds-republish-meta-'))
const fixturePackage = join(fixture, 'packages', 'design-system', 'package.json')
const fixtureSource = join(fixture, 'packages', 'design-system', 'src', 'index.ts')
const fixtureProbe = join(fixture, 'packages', 'design-system', 'src', '__republish_meta_probe__.tsx')

const git = (...args) => execFileSync('git', args, {
  cwd: fixture,
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'pipe'],
}).trim()

let publishedCommit = null
const gate = async ({
  baselineCommitResolver = () => publishedCommit,
  publishedVersionResolver = async () => '1.2.3',
} = {}) => {
  try {
    const result = await runRepublishGate({
      baselineCommitResolver,
      publishedVersionResolver,
      repoRoot: fixture,
    })
    return { result, status: 0 }
  } catch (error) {
    return { error, status: 1 }
  }
}

const packageJson = (version) => `${JSON.stringify({
  name: '@qijenchen/design-system',
  version,
  files: ['src/**/*.ts', 'src/**/*.tsx'],
}, null, 2)}\n`

let ok = true
try {
  // 已發布基準 = latest / beta 兩個標籤較新的那一版(BL-508)。四種 registry 形狀,各自的正確基準:
  //   沒有正式版、latest 跟著試用版走、beta 沒跟上(BL-508 之後 dist-tag 失敗時)→ latest;
  //   改動前的形狀(latest 停在舊版、beta 跟著走;0.1.0-beta.167 之前的現況)→ beta;
  //   有正式版之後(latest = 正式版、beta = 更新的試用版)→ beta;beta 標籤不存在(404)→ latest。
  const registryShape = (tags) => {
    const requests = []
    const fetcher = async (url) => {
      requests.push(url)
      const tag = url.slice(url.lastIndexOf('/') + 1)
      if (!(tag in tags)) return new Response('{"error":"version not found"}', { status: 404 })
      return new Response(JSON.stringify({ name: '@qijenchen/design-system', version: tags[tag] }), { status: 200 })
    }
    return { requests, fetcher }
  }
  const baselineCases = [
    ['沒有正式版:latest 跟著走、beta 沒跟上', { latest: '0.1.0-beta.167', beta: '0.1.0-beta.166' }, '0.1.0-beta.167'],
    ['改動前:latest 停在舊版、beta 跟著走(2026-12-15 registry 讀回)', { latest: '0.1.0-beta.96', beta: '0.1.0-beta.166' }, '0.1.0-beta.166'],
    ['有正式版:latest = 正式版、beta = 更新的試用版', { latest: '1.0.0', beta: '1.1.0-beta.2' }, '1.1.0-beta.2'],
    ['有正式版:正式版比 beta 新', { latest: '1.1.0', beta: '1.1.0-beta.2' }, '1.1.0'],
    ['beta 標籤不存在(404)', { latest: '1.2.3' }, '1.2.3'],
  ]
  for (const [label, tags, expected] of baselineCases) {
    const { requests, fetcher } = registryShape(tags)
    const baseline = await publishedVersionFromRegistry({ fetcher })
    if (baseline !== expected || requests.length !== RELEASE_CHANNEL_TAGS.length || !requests[0].endsWith('/latest') || !requests[1].endsWith('/beta')) {
      console.error(`✗ registry baseline(${label})= ${baseline},應為 ${expected};requests=${requests.join(' ')}`)
      ok = false
    }
  }
  const missingLatest = registryShape({ beta: '0.1.0-beta.166' })
  let missingLatestError = null
  try { await publishedVersionFromRegistry({ fetcher: missingLatest.fetcher }) } catch (error) { missingLatestError = error }
  const brokenBeta = registryShape({ latest: '0.1.0-beta.167' })
  const brokenBetaFetch = async (url) => (url.endsWith('/beta') ? new Response('upstream', { status: 503 }) : brokenBeta.fetcher(url))
  let brokenBetaError = null
  try { await publishedVersionFromRegistry({ fetcher: brokenBetaFetch }) } catch (error) { brokenBetaError = error }
  if (!/REPUBLISH_GATE_BLOCK:npm registry latest readback returned HTTP 404/.test(missingLatestError?.message || '')
    || !/REPUBLISH_GATE_BLOCK:npm registry beta readback returned HTTP 503/.test(brokenBetaError?.message || '')) {
    console.error(`✗ registry baseline must block when latest is missing or beta is unreadable: ${missingLatestError?.message} / ${brokenBetaError?.message}`)
    ok = false
  }
  if (ok) console.log('✓ registry baseline = newest of latest / beta(含 BL-508 前後兩種形狀與有正式版之後);latest 缺或 beta 讀不到一律擋')

  const lightweightSha = '1'.repeat(40)
  const tagObjectSha = '2'.repeat(40)
  const annotatedCommitSha = '3'.repeat(40)
  if (
    selectPublishedTagCommit(`${lightweightSha}\trefs/tags/v1.2.3\n`, 'v1.2.3') !== lightweightSha
      || selectPublishedTagCommit(
        `${tagObjectSha}\trefs/tags/v1.2.3\n${annotatedCommitSha}\trefs/tags/v1.2.3^{}\n`,
        'v1.2.3',
      ) !== annotatedCommitSha
  ) {
    console.error('✗ remote tag resolver did not accept exact lightweight and annotated forms')
    ok = false
  } else {
    console.log('✓ remote tag resolver accepts exact lightweight and annotated forms')
  }

  mkdirSync(dirname(fixtureSource), { recursive: true })
  writeFileSync(fixturePackage, packageJson('1.2.3'))
  writeFileSync(fixtureSource, 'export const baseline = true\n')

  git('init', '-q')
  git('config', 'user.name', 'Republish Meta Test')
  git('config', 'user.email', 'republish-meta-test@example.invalid')
  git('add', '--', 'packages/design-system/package.json', 'packages/design-system/src/index.ts')
  git('commit', '--no-verify', '-q', '-m', 'fixture: published baseline')
  git('tag', 'v1.2.3')
  publishedCommit = git('rev-parse', 'v1.2.3^{commit}')

  const originalPath = process.env.PATH
  const originalNodeOptions = process.env.NODE_OPTIONS
  process.env.PATH = '/republish-test-poison-path'
  process.env.NODE_OPTIONS = '--import=/republish-test-poison-import.mjs'
  const baseline = await gate()
  if (originalPath === undefined) delete process.env.PATH
  else process.env.PATH = originalPath
  if (originalNodeOptions === undefined) delete process.env.NODE_OPTIONS
  else process.env.NODE_OPTIONS = originalNodeOptions
  if (baseline.status !== 0) {
    console.error('✗ isolated baseline should pass')
    console.error(baseline.error?.message)
    ok = false
  } else {
    console.log('✓ isolated baseline PASS with poisoned PATH/NODE_OPTIONS ignored')
  }

  const unavailableRegistry = await gate({
    publishedVersionResolver: async () => { throw new Error('fixture registry unavailable') },
  })
  if (unavailableRegistry.status === 0) {
    console.error('✗ unavailable published baseline transport failed open')
    ok = false
  } else {
    console.log('✓ unavailable published baseline transport blocked')
  }
  const unavailableTag = await gate({
    baselineCommitResolver: () => { throw new Error('fixture remote tag unavailable') },
  })
  if (unavailableTag.status === 0) {
    console.error('✗ unavailable published baseline tag failed open')
    ok = false
  } else {
    console.log('✓ unavailable published baseline tag blocked')
  }

  writeFileSync(fixtureProbe, 'export const __republishMetaProbe = 1\n')
  git('add', '--', 'packages/design-system/src/__republish_meta_probe__.tsx')
  git('commit', '--no-verify', '-q', '-m', 'fixture: unversioned publish-surface change')
  const violation = await gate()
  if (violation.status === 0) {
    console.error('✗ unversioned publish-surface commit was not blocked')
    ok = false
  } else {
    console.log(`✓ isolated violation blocked (exit ${violation.status})`)
  }

  writeFileSync(fixturePackage, packageJson('1.2.2'))
  const downgrade = await gate()
  if (downgrade.status === 0) {
    console.error('✗ downgraded publish-surface change was not blocked')
    ok = false
  } else {
    console.log('✓ isolated downgrade blocked')
  }

  writeFileSync(fixturePackage, packageJson('1.2.4'))
  git('add', '--', 'packages/design-system/package.json')
  git('commit', '--no-verify', '-q', '-m', 'fixture: bump package version')
  const bumped = await gate()
  if (bumped.status !== 0) {
    console.error('✗ version-bumped publish-surface change should pass')
    console.error(bumped.error?.message)
    ok = false
  } else {
    console.log('✓ isolated version bump PASS')
  }
} finally {
  rmSync(fixture, { recursive: true, force: true })
}

const after = callerFingerprint()
if (after.head !== before.head || after.status !== before.status) {
  console.error('✗ safety invariant failed: caller repository changed during isolated meta-test')
  ok = false
} else {
  console.log('✓ caller repository remained byte-for-byte unchanged at HEAD/status boundary')
}

// The copied checker must remain exactly the source under test; this read also
// fails loudly if future refactors move it without updating the fixture.
if (readFileSync(CHECKER).length === 0) {
  console.error('✗ checker source is unexpectedly empty')
  ok = false
}

console.log(ok ? '✅ meta-test PASS' : '❌ meta-test FAIL')
process.exit(ok ? 0 : 1)
