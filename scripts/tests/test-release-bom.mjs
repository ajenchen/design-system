#!/usr/bin/env node
// @implements AGENTS.md#Git / release canonical 「從 protected main 自動發布 immutable exact version」 sha:457a92f9222c
// @implements-reviewed 2026-12-12: 這段改了 1.5 發版同意的覆蓋範圍 —— 「必須重新確認」改成「從同意那版起算的成品頁(含待決題)0 項才免重新確認」(BL-458,含同日規格核對改寫實;判定在 release-orchestrator.mjs consentReviewCoverage),另刪了退役清單那句重複的檔案指標;本處實作的那一句字沒變、意思沒變,判定不用改。
// @implements infra/governance/release-workflow.json#steps.id=publish 「npm-publish-success」 sha:b07e5f5bdaee
// @implements infra/governance/release-workflow.json#steps.id=readback 「github-release-readback」 sha:adbe21f60090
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
  PRERELEASES_MOVE_LATEST,
  PUBLISHED_PACKAGE_READBACK_ATTEMPTS,
  releaseDistTagProblem,
  releaseNpmDistTag,
} from '../tools/release-npm-lib.mjs'

const workflow = readFileSync('.github/workflows/release.yml', 'utf8')
const npmPublisher = readFileSync('scripts/tools/release-npm-publish.mjs', 'utf8')
const githubPublisher = readFileSync('scripts/tools/release-github-release.mjs', 'utf8')
const bomBuilder = readFileSync('scripts/tools/build-release-bom.mjs', 'utf8')
const npmReadback = readFileSync('scripts/tools/release-npm-readback.mjs', 'utf8')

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

// BL-508:發版掛哪個 npm dist-tag。兩面 —— 沒有正式版(現況:0.1.0-beta.N,registry 三包 0 個正式版)/ 有正式版之後。
test('BL-508 no stable release yet: every prerelease is published with latest', () => {
  // 2026-12-14 / 12-15 registry 讀回的形狀:三包只有試用版,latest 停在 0.1.0-beta.96、beta 在 0.1.0-beta.165
  const published = ['0.1.0-beta.94', '0.1.0-beta.96', '0.1.0-beta.165']
  assert.equal(releaseNpmDistTag('0.1.0-beta.166', { prereleasesMoveLatest: true }), 'latest')
  assert.equal(releaseDistTagProblem({ targetVersion: '0.1.0-beta.166', targetTag: 'latest', publishedVersions: published }), null)
  // 改動前的決定(試用版只掛 beta)= BL-508 的錯:latest 停在舊版 → 發布前就擋
  assert.match(
    releaseDistTagProblem({ targetVersion: '0.1.0-beta.166', targetTag: 'beta', publishedVersions: published }),
    /no stable release is published yet, so latest must follow 0\.1\.0-beta\.166/,
  )
  // 套件從沒發布過(registry 0 筆)也一樣:latest
  assert.equal(releaseDistTagProblem({ targetVersion: '0.1.0-beta.1', targetTag: 'latest', publishedVersions: [] }), null)
  // 第一個正式版:常數還是 true 就丟錯(要在同一個 commit 改成 false);改了之後掛 latest、registry 判定也是 latest
  assert.throws(() => releaseNpmDistTag('0.1.0', { prereleasesMoveLatest: true }), /set it to false/)
  assert.equal(releaseNpmDistTag('0.1.0', { prereleasesMoveLatest: false }), 'latest')
  assert.equal(releaseDistTagProblem({ targetVersion: '0.1.0', targetTag: 'latest', publishedVersions: published }), null)
  assert.match(releaseDistTagProblem({ targetVersion: '0.1.0', targetTag: 'beta', publishedVersions: published }), /stable release and must be published with latest/)
})

test('BL-508 after a stable release: prereleases go back to beta and latest stays on the stable', () => {
  const published = ['0.1.0-beta.165', '0.1.0-beta.170', '0.1.0']
  assert.equal(releaseNpmDistTag('0.2.0-beta.1', { prereleasesMoveLatest: false }), 'beta')
  assert.equal(releaseDistTagProblem({ targetVersion: '0.2.0-beta.1', targetTag: 'beta', publishedVersions: published }), null)
  // 常數忘了改(試用版仍要拿 latest)→ registry 已有正式版,發布前就擋
  assert.match(
    releaseDistTagProblem({ targetVersion: '0.2.0-beta.1', targetTag: 'latest', publishedVersions: published }),
    /stable 0\.1\.0 is already published, so prerelease 0\.2\.0-beta\.1 must use beta/,
  )
  // 之後的正式版照樣掛 latest
  assert.equal(releaseNpmDistTag('0.2.0', { prereleasesMoveLatest: false }), 'latest')
  assert.equal(releaseDistTagProblem({ targetVersion: '0.2.0', targetTag: 'latest', publishedVersions: [...published, '0.2.0-beta.1'] }), null)
})

test('BL-508 the declared channel matches this repository version and is wired into BOM, publish, and readback', () => {
  const version = JSON.parse(readFileSync('packages/design-system/package.json', 'utf8')).version
  // 版號改成正式版卻沒同時把 PRERELEASES_MOVE_LATEST 改成 false → 這裡紅(PR 的 CI 就擋,不等發布)
  assert.doesNotThrow(() => releaseNpmDistTag(version), `版號 ${version} 與 PRERELEASES_MOVE_LATEST=${PRERELEASES_MOVE_LATEST} 不相容`)
  if (version.includes('-') && PRERELEASES_MOVE_LATEST) assert.equal(releaseNpmDistTag(version), 'latest')
  // 反方向(太早改成 false → 試用版回到只掛 beta,latest 又停住 = BL-508 的錯):變更帳本(每一版一節)沒有任何正式版那一節就紅。
  // 真正的判定是發布前讀 registry(releaseDistTagProblem);這裡只是讓 PR 的 CI 先看到。
  const ledgerVersions = Object.keys(JSON.parse(readFileSync('packages/design-system/ds-changes.json', 'utf8')).releases)
  if (!PRERELEASES_MOVE_LATEST) assert.ok(ledgerVersions.some((key) => !key.includes('-')), 'PRERELEASES_MOVE_LATEST=false 只在已有正式版之後才成立')
  assert.match(bomBuilder, /npmDistTag: releaseNpmDistTag\(releaseVersion\),/)
  assert.doesNotMatch(bomBuilder, /npmDistTag: releaseVersion\.includes/)
  // 發布器:registry 判定在第一個 npm publish 之前
  const guard = npmPublisher.indexOf('releaseDistTagProblem({')
  assert.ok(guard > 0 && guard < npmPublisher.indexOf("'publish', archive,"), 'release channel registry check must run before the first npm publish')
  assert.match(npmPublisher, /publishedVersions: readPublishedVersions\(npmCli, context\.ordered\)/)
  assert.match(npmPublisher, /if \(channelProblem\) throw new Error/)
  assert.match(npmReadback, /readTagVersions\(runtime\.cli, context\.ordered, context\.targetTag\)/)
  assert.match(npmReadback, /publishedVersions: readPublishedVersions\(runtime\.cli, context\.ordered\)/)
  assert.match(npmReadback, /if \(channelProblem\) throw new Error/)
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
