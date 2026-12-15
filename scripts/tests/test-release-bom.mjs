#!/usr/bin/env node
// @implements AGENTS.md#Git / release canonical 「從 protected main 自動發布 immutable exact version」 sha:457a92f9222c
// @implements-reviewed 2026-12-12: 這段改了 1.5 發版同意的覆蓋範圍 —— 「必須重新確認」改成「從同意那版起算的成品頁(含待決題)0 項才免重新確認」(BL-458,含同日規格核對改寫實;判定在 release-orchestrator.mjs consentReviewCoverage),另刪了退役清單那句重複的檔案指標;本處實作的那一句字沒變、意思沒變,判定不用改。
// @implements infra/governance/release-workflow.json#steps.id=publish 「npm-publish-success」 sha:b07e5f5bdaee
// @implements infra/governance/release-workflow.json#steps.id=readback 「github-release-readback」 sha:df23858d45ae
// @implements-reviewed 2026-12-15: readback 的完成條件加了「session-project-folder-synced」(BL-542 第 1 點;執行面 release-orchestrator.mjs sessionFolderSyncPlan / syncSessionFolder);本檔實作的那一條沒變,判定不用改
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import test from 'node:test'
import { compareReleaseAssets } from '../tools/release-github-release.mjs'
import {
  assertTokenlessNpmEnvironment,
  clearSetupNodeRegistryPlaceholder,
  PUBLISHED_PACKAGE_READBACK_ATTEMPTS,
} from '../tools/release-npm-lib.mjs'

const workflow = readFileSync('.github/workflows/release.yml', 'utf8')
const npmPublisher = readFileSync('scripts/tools/release-npm-publish.mjs', 'utf8')
const githubPublisher = readFileSync('scripts/tools/release-github-release.mjs', 'utf8')

// 0.1.0-beta.164 hotfix(BL-514 規格核對必修):打包 → 八格 matrix 共用安裝驗證 → npm 發布 → GitHub Release,拆成五個 job
//(形狀與兩面由 scripts/gates/static/audit-workflow-security.mjs WF-RELEASE-* 與 scripts/tests/test-workflow-security.mjs 守)。
test('release is a protected-default five-job workflow', () => {
  assert.match(workflow, /on:\n  repository_dispatch:\n[\s\S]*types: \[stage-protected-release\]/)
  assert.doesNotMatch(workflow, /^  (?:push|workflow_dispatch|pull_request):/m)
  const jobs = [...workflow.matchAll(/^  ([a-z][a-z0-9-]+):\n    name:/gm)].map(match => match[1])
  assert.deepEqual(jobs, ['resolve-release-request', 'pack-release', 'verify-release-install', 'publish-npm', 'publish-github-release'])
  assert.match(workflow, /test "\$event_commit" = "\$main_commit"/)
  assert.match(workflow, /test "\$tag_commit" = "\$main_commit"/)
})

test('release separates npm OIDC from GitHub contents authority', () => {
  const packJob = workflow.slice(workflow.indexOf('\n  pack-release:\n'), workflow.indexOf('\n  verify-release-install:\n'))
  const verifyJob = workflow.slice(workflow.indexOf('\n  verify-release-install:\n'), workflow.indexOf('\n  publish-npm:\n'))
  const npmJob = workflow.slice(workflow.indexOf('\n  publish-npm:\n'), workflow.indexOf('\n  publish-github-release:\n'))
  for (const job of [packJob, verifyJob]) {
    assert.match(job, /contents: read/)
    assert.doesNotMatch(job, /id-token: write|contents: write|attestations: write|environment:/)
  }
  const githubJob = workflow.slice(workflow.indexOf('  publish-github-release:'))
  assert.match(npmJob, /environment:\n      name: npm-release/)
  assert.match(npmJob, /contents: read/)
  assert.match(npmJob, /id-token: write/)
  assert.doesNotMatch(npmJob, /contents: write|attestations: write/)
  assert.match(githubJob, /actions: read/)
  assert.match(githubJob, /contents: write/)
  assert.doesNotMatch(githubJob, /id-token: write|attestations: write/)
})

test('release builds and binds exactly six artifacts once', () => {
  assert.equal((workflow.match(/run-verified-npm\.mjs -- pack \.\/packages\//g) || []).length, 3)
  assert.equal((workflow.match(/node scripts\/tools\/release-sbom\.mjs/g) || []).length, 1)
  assert.match(workflow, /product-template-scaffold-lock\.mjs[\s\S]*build-release-bom\.mjs/)
  assert.match(workflow, /release_set_sha256: \$\{\{ steps\.release_set\.outputs\.sha256 \}\}/)
  assert.match(workflow, /release-set\.mjs[\s\S]*--expected "\$\{\{ needs\.pack-release\.outputs\.release_set_sha256 \}\}"/)
})

test('governance package contains the canonical closed-tool runtime', () => {
  const output = mkdtempSync(join(tmpdir(), 'governance-pack-'))
  const governancePackage = 'packages/governance'
  try {
    const [packed] = JSON.parse(execFileSync(process.execPath, [
      '--',
      'node_modules/npm/bin/npm-cli.js',
      'pack',
      `./${governancePackage}`,
      '--pack-destination',
      output,
      '--json',
      '--ignore-scripts',
    ], { encoding: 'utf8', shell: false }))
    assert.ok(packed.files.some(file => file.path === 'src/closed-tool-execution.mjs'))
  } finally {
    rmSync(output, { recursive: true, force: true })
  }
})

test('npm publisher is tokenless, direct, resumable, and closes all three packages', () => {
  assert.match(npmPublisher, /assertTokenlessNpmEnvironment/)
  assert.match(npmPublisher, /npmResult\(npmCli, \[[\s\S]*'publish', archive,[\s\S]*'--provenance'/)
  assert.match(npmPublisher, /existing\.kind === 'found'[\s\S]*validateRegistryPackage[\s\S]*continue/)
  assert.match(npmPublisher, /existing\.kind !== 'missing'/)
  assert.match(npmPublisher, /waitForPublishedPackage/)
  assert.match(npmPublisher, /for \(const item of context\.ordered\) await validateRegistryPackage/)
  assert.match(npmPublisher, /readTagVersions\(npmCli, context\.ordered, context\.targetTag\)/)
  assert.doesNotMatch(npmPublisher, /git\/ref\/heads\/main|protected main moved/, 'main may advance after the immutable release tag is bound')
  assert.doesNotMatch(npmPublisher, /NPM_TOKEN|NODE_AUTH_TOKEN|_authToken|stage publish/)
})

test('setup-node registry placeholder is cleared without allowing a real npm credential', () => {
  const placeholder = { NODE_AUTH_TOKEN: 'XXXXX-XXXXX-XXXXX-XXXXX' }
  assert.equal(clearSetupNodeRegistryPlaceholder(placeholder), true)
  assert.equal(placeholder.NODE_AUTH_TOKEN, '')
  assert.doesNotThrow(() => assertTokenlessNpmEnvironment(placeholder))
  assert.throws(
    () => assertTokenlessNpmEnvironment({ NODE_AUTH_TOKEN: 'npm_real_credential' }),
    /NODE_AUTH_TOKEN/,
  )
})

test('npm provenance readback tolerates normal registry propagation delay', () => {
  assert.equal(PUBLISHED_PACKAGE_READBACK_ATTEMPTS, 180)
})

test('retired staging and finalizer gates are absent from release', () => {
  assert.equal(existsSync('.github/workflows/release-finalize.yml'), false)
  assert.doesNotMatch(workflow, /trust-preflight|release-finalize|release-npm-(?:approve|promote)|actions\/attest@|test:governance-harnesses|build-storybook/)
})

test('GitHub Release helper reads back the exact asset name, size, and digest', () => {
  assert.match(githubPublisher, /release', 'create'/)
  assert.match(githubPublisher, /release', 'upload'/)
  assert.match(githubPublisher, /release', 'edit'/)
  assert.match(githubPublisher, /observed\.digest !== wanted\.digest \|\| observed\.size !== wanted\.size/)
  assert.match(githubPublisher, /state\.isImmutable !== true/)
  assert.match(readFileSync('scripts/tools/release-orchestrator.mjs', 'utf8'), /repos\/\$\{repository\}\/immutable-releases/)

  const files = Array.from({ length: 6 }, (_, index) => ({
    name: `asset-${index}`,
    size: 100 + index,
    sha256: `${index}`.repeat(64),
  }))
  const state = {
    assets: files.map(item => ({ name: item.name, size: item.size, digest: `sha256:${item.sha256}` })),
  }
  assert.deepEqual(compareReleaseAssets(state, files), [])
  assert.deepEqual(compareReleaseAssets({ assets: state.assets.slice(1) }, files), [files[0]])
  assert.throws(() => compareReleaseAssets({ assets: [{ ...state.assets[0], size: 999 }, ...state.assets.slice(1)] }, files), /readback differs/)
  assert.throws(() => compareReleaseAssets({ assets: [{ ...state.assets[0], digest: 'sha256:bad' }, ...state.assets.slice(1)] }, files), /readback differs/)
  assert.throws(() => compareReleaseAssets({ assets: [...state.assets, { name: 'extra', size: 1, digest: 'sha256:x' }] }, files), /unexpected assets/)
})
