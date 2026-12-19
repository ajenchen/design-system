#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/skills/standard-release/SKILL.md#Standard release 「從 protected main 自動發布 immutable exact version」 sha:798549344510
// @implements-reviewed 2026-12-15: 五步表、1.5 發版同意、公開入口與禁止清單逐字搬到 「standard-release/SKILL.md」(BL-496;AGENTS.md 該段只留一句指向,語意一字未改);宣告改指新住處、引文不變,判定不用改
// @implements-reviewed 2026-12-16: standard-release 五步表加了 1.6 產品候選驗證、merge 那一列句尾加「產品在等的版本另要 1.6 的候選驗證收據」、readback 那一列加「發布後 session 專案資料夾以兩樹更新同步到發布的 commit」(機器正本早有的 session-project-folder-synced)、公開入口改成「公開入口只有四支」(加 release:candidate);本檔引的那一句一字未改,本檔的判定不用改(候選驗證的判定在 release-orchestrator.mjs productCandidateCoverage)
// @implements-reviewed 2026-12-18: 公開入口的手動落地改成帶 「--session-id <本 session 對話紀錄檔名>」(來源核對:依原話在那份對話紀錄找 user 打的那一則);本檔引的「從 protected main 自動發布 immutable exact version」那一句一字未改,發布物清單的判定不受影響
// @implements infra/governance/release-workflow.json#steps.id=publish 「npm-publish-success」 sha:b07e5f5bdaee
// @implements infra/governance/release-workflow.json#steps.id=readback 「github-release-readback」 sha:df23858d45ae
// @implements-reviewed 2026-12-15: readback 的完成條件加了「session-project-folder-synced」(BL-542 第 1 點;執行面 release-orchestrator.mjs sessionFolderSyncPlan / syncSessionFolder);本檔實作的那一條沒變,判定不用改
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import test from 'node:test'
import { compareReleaseAssets } from '../tools/release-github-release.mjs'
import {
  assertTokenlessNpmEnvironment,
  clearSetupNodeRegistryPlaceholder,
  describeReleaseChannelLag,
  followReleaseChannelTags,
  NPM_DIST_TAG_RUNTIME,
  PRERELEASES_MOVE_LATEST,
  PUBLISHED_PACKAGE_READBACK_ATTEMPTS,
  readReleaseChannelLag,
  releaseDistTagProblem,
  releaseFollowTags,
  releaseNpmDistTag,
  reportReleaseChannelLag,
} from '../tools/release-npm-lib.mjs'

const workflow = readFileSync('.github/workflows/release.yml', 'utf8')
const npmPublisher = readFileSync('scripts/tools/release-npm-publish.mjs', 'utf8')
const githubPublisher = readFileSync('scripts/tools/release-github-release.mjs', 'utf8')
const bomBuilder = readFileSync('scripts/tools/build-release-bom.mjs', 'utf8')
const npmReadback = readFileSync('scripts/tools/release-npm-readback.mjs', 'utf8')

// 0.1.0-beta.164 hotfix(BL-514 規格核對必修):打包 → matrix 共用安裝驗證(0.1.0-beta.166 起四格)→ npm 發布 → GitHub Release,拆成五個 job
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
  // 2026-12-15 registry 讀回的形狀(166 hotfix 發布之後):三包只有試用版,latest 停在 0.1.0-beta.96、beta 在 0.1.0-beta.166
  const published = ['0.1.0-beta.94', '0.1.0-beta.96', '0.1.0-beta.165', '0.1.0-beta.166']
  assert.equal(releaseNpmDistTag('0.1.0-beta.167', { prereleasesMoveLatest: true }), 'latest')
  assert.equal(releaseDistTagProblem({ targetVersion: '0.1.0-beta.167', targetTag: 'latest', publishedVersions: published }), null)
  // 改動前的決定(試用版只掛 beta)= BL-508 的錯:latest 停在舊版 → 發布前就擋
  assert.match(
    releaseDistTagProblem({ targetVersion: '0.1.0-beta.167', targetTag: 'beta', publishedVersions: published }),
    /no stable release is published yet, so latest must follow 0\.1\.0-beta\.167/,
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
  const published = ['0.1.0-beta.166', '0.1.0-beta.170', '0.1.0']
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

// ── 通道標籤跟上(0.1.0-beta.167):發布後試用版的 beta 也要指向這一版 ──────────────────────────────
// 兩支假 npm(真的開子行程,走 npmResult / npmView / classifyNpmViewResult 同一條讀法):
//   publish 那支(11.19.0 的角色)只答 `npm view <pkg>@<tag> version`;dist-tag 那支(11.21.3 的角色)只做 `dist-tag add`,
//   可注入「哪幾包的 dist-tag 失敗」「registry 生效要再讀幾次」「讀 registry 失敗」。兩支共用一份 registry 狀態檔。
// 起始狀態照 2026-12-15 registry 讀回:latest 由發布移到 167(--tag latest),beta 還在 166。
const TRAIN = ['@qijenchen/design-system', '@qijenchen/storybook-config', '@qijenchen/governance'].map(name => ({ name }))
function fakeNpmRegistry(t, { latest = '0.1.0-beta.167', beta = '0.1.0-beta.166', failDistTag = [], lagReads = 0, viewFailsAfter = null, seed = null }) {
  const dir = mkdtempSync(join(tmpdir(), 'channel-follow-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const state = join(dir, 'registry.json')
  writeFileSync(state, JSON.stringify(seed || {
    tags: Object.fromEntries(TRAIN.map(({ name }) => [name, { latest, beta }])),
    pending: {},
    calls: [],
  }))
  const common = `const fs = require('fs'); const file = ${JSON.stringify(state)}
const load = () => JSON.parse(fs.readFileSync(file, 'utf8')); const save = (s) => fs.writeFileSync(file, JSON.stringify(s))
const args = process.argv.slice(2); const s = load(); s.calls.push(args.join(' ')); save(s)
const split = (spec) => { const at = spec.lastIndexOf('@'); return [spec.slice(0, at), spec.slice(at + 1)] }
`
  const publishCli = join(dir, 'npm-publish-cli')
  writeFileSync(publishCli, `#!/usr/bin/env node
${common}
if (args[0] !== 'view' || args[2] !== 'version') { process.stderr.write('unexpected publish-cli call ' + args.join(' ')); process.exit(9) }
const views = load().calls.filter((call) => call.startsWith('view ')).length
if (${JSON.stringify(viewFailsAfter)} !== null && views > ${JSON.stringify(viewFailsAfter)}) { process.stderr.write('npm error code ECONNRESET\\nnpm error network aborted\\n'); process.exit(1) }
const [name, tag] = split(args[1]); const now = load()
const pending = now.pending[name + ' ' + tag]
if (pending) { if (pending.reads <= 0) { now.tags[name][tag] = pending.version; delete now.pending[name + ' ' + tag] } else pending.reads -= 1; save(now) }
const version = now.tags[name]?.[tag]
if (!version) { process.stderr.write('npm error code E404\\n'); process.exit(1) }
process.stdout.write(JSON.stringify(version))
`)
  const distTagCli = join(dir, 'npm-dist-tag-cli')
  writeFileSync(distTagCli, `#!/usr/bin/env node
${common}
if (args[0] !== 'dist-tag' || args[1] !== 'add' || !/^--registry=https:\\/\\/registry\\.npmjs\\.org$/.test(args[4] || '')) { process.stderr.write('unexpected dist-tag-cli call ' + args.join(' ')); process.exit(9) }
const [name, version] = split(args[2]); const tag = args[3]
if (${JSON.stringify(failDistTag)}.includes(name)) {
  process.stderr.write('npm error code E403\\nnpm error 403 Forbidden - PUT https://registry.npmjs.org/-/package/' + name.replace('/', '%2f') + '/dist-tags/' + tag + ' - You do not have permission to modify dist-tags\\n')
  process.exit(1)
}
const now = load(); now.pending[name + ' ' + tag] = { version, reads: ${lagReads} }; save(now)
process.stdout.write('+' + tag + ': ' + name + '@' + version + '\\n')
`)
  chmodSync(publishCli, 0o755)
  chmodSync(distTagCli, 0o755)
  const prepared = []
  return {
    publishCli,
    prepareDistTagCli: async () => {
      prepared.push('prepare')
      return { cli: distTagCli, cleanup: () => prepared.push('cleanup') }
    },
    prepared,
    read: () => JSON.parse(readFileSync(state, 'utf8')),
  }
}
const followArgs = (registry, extra = {}) => ({
  npmCli: registry.publishCli,
  ordered: TRAIN,
  targetVersion: '0.1.0-beta.167',
  targetTag: 'latest',
  prepareDistTagCli: registry.prepareDistTagCli,
  wait: async () => {},
  ...extra,
})
// 沒跟上的說明共同的三件事:指名「beta 標籤沒跟上」、講明版號已發布且不擋後面的步驟、附恢復方法
function assertNamedLagNotUnpublished(message) {
  assert.match(message, /^GOV-NPM-CHANNEL-LAG:npm beta 標籤沒跟上 0\.1\.0-beta\.167。0\.1\.0-beta\.167 本身已發布、npm latest 已指向它 —— 不是發布失敗,不要重發、不要升版號;也不擋 GitHub Release、範本同步與 consumer/)
  assert.match(message, /恢復方法:\n  1\. npmjs\.com → 上面每個套件 → Settings → Trusted publishing:release\.yml 那一筆要勾「Allow npm dist-tag」。/)
  assert.match(message, /`npm dist-tag add <套件>@0\.1\.0-beta\.167 beta`/)
}

test('channel follow: which tags must point at a release, and the pinned dist-tag npm', () => {
  // 還沒有正式版:試用版用 latest 發布,beta 另外跟上
  assert.deepEqual(releaseFollowTags('0.1.0-beta.167', 'latest'), ['latest', 'beta'])
  // 有正式版之後:試用版本來就用 beta 發布,不另移;正式版只有 latest(beta 留在最後一個試用版)
  assert.deepEqual(releaseFollowTags('0.2.0-beta.1', 'beta'), ['beta'])
  assert.deepEqual(releaseFollowTags('0.2.0', 'latest'), ['latest'])
  // 只准 beta / latest(BOM 的封閉集合);發布器在第一個 npm publish 之前就呼叫它
  assert.throws(() => releaseFollowTags('0.2.0-rc.1', 'latest'), /release channel rc is unsupported/)
  const followGuard = npmPublisher.indexOf('releaseFollowTags(context.targetVersion, context.targetTag)')
  assert.ok(followGuard > 0 && followGuard < npmPublisher.indexOf("'publish', archive,"), 'unsupported follow tags must stop before the first npm publish')
  // dist-tag 用的 npm:鎖死的 exact 版號與 SHA-512,網址綁版號。BL-582(0.1.0-beta.167)起 DS 自己鎖的治理版 npm 也是 11.21.3(同版、同位元組),
  // 這一份照舊另鎖、不套修補層,只做 dist-tag
  assert.deepEqual(NPM_DIST_TAG_RUNTIME, {
    version: '11.21.3',
    resolved: 'https://registry.npmjs.org/npm/-/npm-11.21.3.tgz',
    integrity: 'sha512-5Cf+jE+XctbhH/zjOOqXC+ity7eec/Tkk4Ql38tf6w+1htp2wYPHmE4c1R1Es3DY227Ac14+SLrlYJwkBicbTg==',
  })
  const lockedNpm = JSON.parse(readFileSync('package-lock.json', 'utf8')).packages['node_modules/npm']
  assert.deepEqual({ version: lockedNpm.version, resolved: lockedNpm.resolved, integrity: lockedNpm.integrity }, NPM_DIST_TAG_RUNTIME)
})

test('channel follow: beta moves to the new release for all three packages and is read back', async (t) => {
  const registry = fakeNpmRegistry(t, {})
  assert.deepEqual(await followReleaseChannelTags(followArgs(registry)), { followed: [{ tag: 'beta', moved: TRAIN.map(({ name }) => name) }], message: null })
  const after = registry.read()
  for (const { name } of TRAIN) assert.deepEqual(after.tags[name], { latest: '0.1.0-beta.167', beta: '0.1.0-beta.167' })
  assert.deepEqual(after.calls.filter(call => call.startsWith('dist-tag')), TRAIN.map(({ name }) => `dist-tag add ${name}@0.1.0-beta.167 beta --registry=https://registry.npmjs.org`))
  assert.deepEqual(registry.prepared, ['prepare', 'cleanup'])
})

test('channel follow: a rerun where beta already follows touches nothing and never builds the dist-tag npm', async (t) => {
  const registry = fakeNpmRegistry(t, { beta: '0.1.0-beta.167' })
  assert.deepEqual(await followReleaseChannelTags(followArgs(registry)), { followed: [{ tag: 'beta', moved: [] }], message: null })
  assert.deepEqual(registry.prepared, [])
  assert.equal(registry.read().calls.some(call => call.startsWith('dist-tag')), false)
})

test('channel follow: an injected npm dist-tag failure is named as a lagging beta tag, never as an unpublished version, and does not stop the release', async (t) => {
  const registry = fakeNpmRegistry(t, { failDistTag: ['@qijenchen/storybook-config'] })
  let readbackWaits = 0
  const result = await followReleaseChannelTags(followArgs(registry, { wait: async () => { readbackWaits += 1 } }))
  // 不丟錯:回傳說明交呼叫端印,發布器照樣 exit 0(GitHub Release、範本同步、consumer 照走)
  assertNamedLagNotUnpublished(result.message)
  assert.match(result.message, /\n  @qijenchen\/storybook-config:beta = 0\.1\.0-beta\.166,應為 0\.1\.0-beta\.167\n/)
  assert.match(result.message, /@qijenchen\/storybook-config:npm dist-tag add 失敗:exit 1:npm error code E403/)
  assert.doesNotMatch(result.message, /@qijenchen\/design-system:beta/, '只列沒跟上的那一包')
  assert.deepEqual(result.followed, [{ tag: 'beta', moved: ['@qijenchen/design-system', '@qijenchen/governance'] }])
  assert.equal(readbackWaits, 0, '指令本身失敗就不輪詢(等不到的事不等)')
  // 失敗不碰版號與 latest;另外兩包照樣跟上
  const after = registry.read()
  for (const { name } of TRAIN) assert.equal(after.tags[name].latest, '0.1.0-beta.167')
  assert.equal(after.tags['@qijenchen/design-system'].beta, '0.1.0-beta.167')
  assert.equal(after.tags['@qijenchen/storybook-config'].beta, '0.1.0-beta.166')
  // 恢復(權限補上了):同一份狀態重跑只補還沒跟上的那一包
  const rerun = fakeNpmRegistry(t, { seed: { ...after, calls: [] } })
  assert.deepEqual(await followReleaseChannelTags(followArgs(rerun)), { followed: [{ tag: 'beta', moved: ['@qijenchen/storybook-config'] }], message: null })
  assert.deepEqual(rerun.read().calls.filter(call => call.startsWith('dist-tag')), ['dist-tag add @qijenchen/storybook-config@0.1.0-beta.167 beta --registry=https://registry.npmjs.org'])
})

test('channel follow: the dist-tag npm cannot be built, or the registry cannot be read → the same named, non-blocking report', async (t) => {
  const registry = fakeNpmRegistry(t, {})
  const unbuilt = await followReleaseChannelTags(followArgs(registry, {
    prepareDistTagCli: async () => { throw new Error('GOV-NPM-RUNTIME-001:npm tarball SHA-512 differs from the committed lock') },
  }))
  assertNamedLagNotUnpublished(unbuilt.message)
  assert.match(unbuilt.message, /npm dist-tag add 失敗:建不起 dist-tag 用的 npm 11\.21\.3:GOV-NPM-RUNTIME-001:npm tarball SHA-512 differs/)
  assert.equal(registry.read().calls.some(call => call.startsWith('dist-tag')), false)
  // 讀不到 ≠ 沒跟上:講讀不到,同樣不丟錯
  const unreadable = await followReleaseChannelTags(followArgs(fakeNpmRegistry(t, { viewFailsAfter: 0 })))
  assert.match(unreadable.message, /^GOV-NPM-CHANNEL-LAG:讀不到 npm beta 標籤,無法確認它有沒有跟上 0\.1\.0-beta\.167\(讀不到 ≠ 沒跟上\):npm view failed \(exit 1\): npm error code ECONNRESET \/ npm error network aborted。0\.1\.0-beta\.167 本身已發布、npm latest 已指向它/)
  assert.deepEqual(unreadable.followed, [])
})

test('channel follow: registry propagation delay is waited out; a tag that never shows up is still named', async (t) => {
  const slow = fakeNpmRegistry(t, { lagReads: 2 })
  let waits = 0
  assert.deepEqual(await followReleaseChannelTags(followArgs(slow, { wait: async () => { waits += 1 } })), { followed: [{ tag: 'beta', moved: TRAIN.map(({ name }) => name) }], message: null })
  assert.ok(waits >= 1 && waits < 24, `waited ${waits} times`)
  const stuck = await followReleaseChannelTags(followArgs(fakeNpmRegistry(t, { lagReads: 1000 }), { readbackAttempts: 3 }))
  assertNamedLagNotUnpublished(stuck.message)
  assert.match(stuck.message, /@qijenchen\/governance:beta = 0\.1\.0-beta\.166,應為 0\.1\.0-beta\.167/)
  assert.deepEqual(stuck.followed, [{ tag: 'beta', moved: [] }])
})

test('channel follow: the report is a CI warning and never an exit code; publisher and readback are wired after the version and latest readback', (t) => {
  const registry = fakeNpmRegistry(t, {})
  const lag = readReleaseChannelLag({ npmCli: registry.publishCli, ordered: TRAIN, targetVersion: '0.1.0-beta.167', targetTag: 'latest' })
  assert.deepEqual(lag, [{ tag: 'beta', lagging: TRAIN.map(({ name }) => ({ name, current: '0.1.0-beta.166' })) }])
  const message = describeReleaseChannelLag({ targetVersion: '0.1.0-beta.167', targetTag: 'latest', ...lag[0] })
  assertNamedLagNotUnpublished(message)
  assert.deepEqual(readReleaseChannelLag({ npmCli: fakeNpmRegistry(t, { beta: '0.1.0-beta.167' }).publishCli, ordered: TRAIN, targetVersion: '0.1.0-beta.167', targetTag: 'latest' }), [])
  // CI:warning 註記(多行編碼)+ step summary;本機只印;沒說明不印
  const written = []
  const summaries = []
  assert.equal(reportReleaseChannelLag(message, { env: { GITHUB_ACTIONS: 'true', GITHUB_STEP_SUMMARY: '/summary.md' }, write: text => written.push(text), appendSummary: (path, text) => summaries.push([path, text]) }), true)
  assert.match(written[1], /^::warning title=GOV-NPM-CHANNEL-LAG::GOV-NPM-CHANNEL-LAG:npm beta 標籤沒跟上[^\n]*%0A[^\n]*\n$/)
  assert.equal(summaries[0][0], '/summary.md')
  assert.equal(reportReleaseChannelLag(null, { write: text => written.push(text) }), false)
  // 發布器:latest 讀回之後才移 beta;說明交 reportReleaseChannelLag,不丟錯、不設 exitCode
  const follow = npmPublisher.indexOf('await followReleaseChannelTags({')
  assert.ok(follow > npmPublisher.indexOf('readTagVersions(npmCli, context.ordered, context.targetTag)'), 'beta may move only after the version and latest are read back')
  assert.match(npmPublisher, /prepareDistTagCli: \(\) => prepareDistTagNpmRuntime\(\),/)
  assert.match(npmPublisher, /reportReleaseChannelLag\(channel\.message\)/)
  const publisherTail = npmPublisher.slice(follow, npmPublisher.indexOf('} finally {', follow))
  assert.doesNotMatch(publisherTail, /throw |exitCode/, 'a lagging beta tag must not fail the publish job')
  // 讀回(範本同步之前那一支):版號、latest、BL-508 判定之後才看 beta;沒跟上 / 讀不到都只報不擋
  const readbackLag = npmReadback.indexOf('readReleaseChannelLag({')
  assert.ok(readbackLag > npmReadback.indexOf('if (channelProblem) throw new Error'), 'readback must check the follow tags after the version and latest readback')
  const readbackTail = npmReadback.slice(readbackLag, npmReadback.indexOf('} finally {', readbackLag))
  assert.match(readbackTail, /reportReleaseChannelLag\(lagMessage\)/)
  assert.doesNotMatch(readbackTail, /throw |exitCode/, 'a lagging beta tag must not stop the template mirror')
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
