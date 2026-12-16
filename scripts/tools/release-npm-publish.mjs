#!/usr/bin/env node
// @implements infra/governance/release-workflow.json#steps.id=publish 「npm-publish-success」 sha:b07e5f5bdaee
// Publish the exact release train directly through npm Trusted Publishing, then read it back.

import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { NPM_RUNTIME_CURRENT_NPM_VERSION, prepareVerifiedExactNpmRuntime } from '../lib/verified-exact-npm-runtime.mjs'
import {
  assertTokenlessNpmEnvironment,
  clearSetupNodeRegistryPlaceholder,
  followReleaseChannelTags,
  loadReleaseContext,
  npmRegistry,
  npmResult,
  npmView,
  prepareDistTagNpmRuntime,
  readPublishedVersions,
  readTagVersions,
  releaseDistTagProblem,
  releaseFollowTags,
  reportReleaseChannelLag,
  validateRegistryPackage,
  waitForPublishedPackage,
} from './release-npm-lib.mjs'
import { isDirectRun } from '../lib/direct-run.mjs'

const OBJECT_ID = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/

function parseArgs(argv) {
  const allowed = new Set([
    '--artifacts', '--bom', '--repository', '--tag', '--git-head', '--github-token-env',
  ])
  const values = {}
  for (let index = 0; index < argv.length; index += 2) {
    const name = argv[index]
    const value = argv[index + 1]
    if (!allowed.has(name) || !value || value.startsWith('--')) throw new Error(`invalid argument: ${name || '<missing>'}`)
    values[name] = value
  }
  for (const required of allowed) {
    if (!values[required]) throw new Error(`${required} is required`)
  }
  if (!OBJECT_ID.test(values['--git-head'])) throw new Error('--git-head must be a full Git object ID')
  return values
}

async function requestGitHubJson(token, path) {
  const response = await fetch(`https://api.github.com${path}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'User-Agent': 'design-system-direct-npm-release',
      'X-GitHub-Api-Version': '2026-03-10',
    },
    signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok) {
    const body = (await response.text()).slice(0, 1000)
    throw new Error(`GitHub identity API ${path} failed with HTTP ${response.status}: ${body}`)
  }
  return response.json()
}

async function resolveTagCommit(token, repository, tag) {
  const encoded = tag.split('/').map(encodeURIComponent).join('/')
  const path = `/repos/${repository}/git/ref/tags/${encoded}`
  const reference = await requestGitHubJson(token, path)
  let commit
  if (reference?.object?.type === 'commit') {
    commit = reference.object.sha
  } else if (reference?.object?.type === 'tag' && OBJECT_ID.test(reference.object.sha || '')) {
    const tagObject = await requestGitHubJson(token, `/repos/${repository}/git/tags/${reference.object.sha}`)
    if (tagObject?.tag !== tag || tagObject?.object?.type !== 'commit') {
      throw new Error(`release tag ${tag} does not directly target a commit`)
    }
    commit = tagObject.object.sha
  } else {
    throw new Error(`release tag ${tag} has an unsupported Git object type`)
  }
  const confirmed = await requestGitHubJson(token, path)
  if (confirmed?.object?.type !== reference.object.type || confirmed?.object?.sha !== reference.object.sha) {
    throw new Error(`release tag ${tag} moved during remote verification`)
  }
  if (!OBJECT_ID.test(commit || '')) throw new Error(`release tag ${tag} did not resolve to a full commit ID`)
  return commit
}

async function assertStableReleaseTag({ token, repository, tag, gitHead }) {
  const tagCommit = await resolveTagCommit(token, repository, tag)
  if (tagCommit !== gitHead) throw new Error(`release tag ${tag} targets ${tagCommit}, expected release commit ${gitHead}`)
}

function assertTrustedPublisherRuntime(npmCli) {
  const version = execFileSync(npmCli, ['--version'], { encoding: 'utf8' }).trim()
  // 發布用 DS 自己鎖的那一版 npm(BL-582 起 11.21.3;版本住 verified-exact-npm-runtime.mjs NPM_RUNTIME_CURRENT_NPM_VERSION)。
  if (version !== NPM_RUNTIME_CURRENT_NPM_VERSION) throw new Error(`lock-bound npm ${NPM_RUNTIME_CURRENT_NPM_VERSION} is required for Trusted Publishing; found ${version}`)
  if (process.env.GITHUB_ACTIONS !== 'true' || process.env.RUNNER_ENVIRONMENT !== 'github-hosted') {
    throw new Error('OIDC Trusted Publishing is restricted to a GitHub-hosted Actions runner')
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  clearSetupNodeRegistryPlaceholder(process.env)
  assertTokenlessNpmEnvironment(process.env)
  const githubToken = process.env[args['--github-token-env']]
  if (!githubToken) throw new Error(`GitHub token environment variable is empty: ${args['--github-token-env']}`)

  const repositoryRoot = resolve(fileURLToPath(new URL('../..', import.meta.url)))
  const npmRuntime = await prepareVerifiedExactNpmRuntime({ repositoryRoot })
  const npmCli = npmRuntime.cli
  try {
    assertTrustedPublisherRuntime(npmCli)
    const context = loadReleaseContext({
      artifacts: resolve(args['--artifacts']),
      bomPath: resolve(args['--bom']),
      repository: args['--repository'],
      tag: args['--tag'],
      gitHead: args['--git-head'],
    })

    await assertStableReleaseTag({
      token: githubToken,
      repository: context.identity.repository,
      tag: context.identity.tag,
      gitHead: context.identity.gitHead,
    })

    // BL-508:這一版掛的標籤(BOM npmDistTag,來自 releaseNpmDistTag 的常數宣告)要與 registry 真實狀態相符 ——
    // 還沒有正式版就必須是 latest,已有正式版的試用版不得拿走 latest。不符就一包都不發。
    const channelProblem = releaseDistTagProblem({
      targetVersion: context.targetVersion,
      targetTag: context.targetTag,
      publishedVersions: readPublishedVersions(npmCli, context.ordered),
    })
    if (channelProblem) throw new Error(`release channel does not match the registry: ${channelProblem}`)
    // 發布後要跟上的標籤(試用名)只准 beta / latest:不合就在第一個 npm publish 之前擋,不留到發布之後
    releaseFollowTags(context.targetVersion, context.targetTag)

    for (const item of context.ordered) {
      const existing = npmView(npmCli, `${item.name}@${item.version}`, 'dist')
      if (existing.kind === 'found') {
        await validateRegistryPackage(npmCli, item, context.identity)
        console.log(`ℹ️ ${item.name}@${item.version} already exists with the expected integrity and provenance`)
        continue
      }
      if (existing.kind !== 'missing') throw new Error(`${item.name}@${item.version}: registry state is not safe to publish`)

      await assertStableReleaseTag({
        token: githubToken,
        repository: context.identity.repository,
        tag: context.identity.tag,
        gitHead: context.identity.gitHead,
      })
      const archive = resolve(context.releaseSet.artifacts, item.file)
      const published = npmResult(npmCli, [
        'publish', archive,
        '--access', 'public',
        '--tag', context.targetTag,
        '--provenance',
        '--ignore-scripts',
        '--json',
        `--registry=${npmRegistry}`,
      ])
      if (published.status !== 0) {
        const detail = (published.stderr || published.stdout || '').trim()
        // E409「previously staged」= 前一次上傳仍在 npm 端非同步轉正(2026-08-28 beta.126 事故)。
        // 不當場判死:交給下方讀回輪詢做最終判定——同 run 位元組會 match,跨 run 殘留的 staged 版本
        // 轉正後會以 digest mismatch 精確失敗,而非誤導性的 publish crash。
        if (/previously staged/iu.test(detail)) {
          console.log(`ℹ️ ${item.name}@${item.version}: 前次上傳仍在 npm 端轉正中(E409 previously-staged),進入讀回等待`)
        } else {
          throw new Error(`${item.name}@${item.version}: npm publish failed (exit ${published.status ?? 'unknown'}): ${detail.slice(0, 2000)}`)
        }
      }
      await waitForPublishedPackage(npmCli, item, context.identity)
      console.log(`✅ published and verified ${item.name}@${item.version}`)
    }

    for (const item of context.ordered) await validateRegistryPackage(npmCli, item, context.identity)
    const targetTags = readTagVersions(npmCli, context.ordered, context.targetTag)
    for (const item of context.ordered) {
      if (targetTags[item.name] !== context.targetVersion) {
        throw new Error(`${item.name}: npm ${context.targetTag} tag is ${targetTags[item.name] || '<missing>'}, expected ${context.targetVersion}`)
      }
    }
    console.log(`✅ exact three-package ${context.targetTag} train and npm provenance read back successfully`)
    // 試用版的 beta 也要指向這一版(latest 發布不動它)。版號與發布標籤上面已讀回、已是發布完成;這一步沒跟上
    // 只印指名的說明與恢復方法(GOV-NPM-CHANNEL-LAG),不改 exit code —— 不是 publish / readback / consumer 的完成條件,
    // 停在這裡反而擋住 GitHub Release、範本同步與 consumer(理由見 release-npm-lib.mjs describeReleaseChannelLag 上方)。
    const channel = await followReleaseChannelTags({
      npmCli,
      ordered: context.ordered,
      targetVersion: context.targetVersion,
      targetTag: context.targetTag,
      prepareDistTagCli: () => prepareDistTagNpmRuntime(),
    })
    for (const { tag, moved } of channel.followed) {
      if (!channel.message) console.log(`✅ npm ${tag} tag ${moved.length ? `moved to ${context.targetVersion} (${moved.join(', ')})` : `already pointed to ${context.targetVersion}`}; read back for all three packages`)
    }
    reportReleaseChannelLag(channel.message)
  } finally {
    npmRuntime.cleanup?.()
  }
}

if (isDirectRun(import.meta.url)) {
  main().catch((error) => {
    console.error(`❌ ${error.message}`)
    process.exitCode = 1
  })
}
