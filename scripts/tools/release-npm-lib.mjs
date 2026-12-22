#!/usr/bin/env node
// Provider-neutral npm release primitives shared by release-npm-publish and release-npm-readback(標準五步的 publish / readback)。

import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { appendFileSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { inspectReleaseSet } from './release-set.mjs'
import { downloadCanonicalNpmTarball, materializeVerifiedExactNpmRuntime } from '../lib/verified-exact-npm-runtime.mjs'
import { assertReleaseBomSchemaMirror, validateReleaseBom } from '../release-bom-contract.mjs'
import { validateProvenanceStatement } from '../verify-upgrade-provenance.mjs'

export const npmRegistry = 'https://registry.npmjs.org'
// 180 × 5s = 15 分鐘上限。2026-08-28 beta.126 事故:大套件(design-system tarball)在 npm 端
// 走非同步 staged 轉正,實測 >10 分鐘才 live;原 24 × 5s = 2 分鐘窗先到期 → run 判死 →
// 重跑撞 E409(previously staged)→ 跨 run 重建位元組不同 → digest mismatch 永久卡死,
// 版號被迫燒掉。讀回成功即刻返回,常態發布不受影響。
export const PUBLISHED_PACKAGE_READBACK_ATTEMPTS = 180

const sleep = (milliseconds) => new Promise((done) => setTimeout(done, milliseconds))

function parseSemver(version) {
  const match = String(version).match(
    /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/,
  )
  if (!match) throw new Error(`invalid semantic version: ${version}`)
  return {
    core: match.slice(1, 4).map(Number),
    prerelease: match[4] ? match[4].split('.') : [],
  }
}

export function compareReleaseVersions(left, right) {
  const a = parseSemver(left)
  const b = parseSemver(right)
  for (let index = 0; index < 3; index += 1) {
    if (a.core[index] !== b.core[index]) return a.core[index] > b.core[index] ? 1 : -1
  }
  if (!a.prerelease.length || !b.prerelease.length) {
    if (a.prerelease.length === b.prerelease.length) return 0
    return a.prerelease.length ? -1 : 1
  }
  const length = Math.max(a.prerelease.length, b.prerelease.length)
  for (let index = 0; index < length; index += 1) {
    const leftIdentifier = a.prerelease[index]
    const rightIdentifier = b.prerelease[index]
    if (leftIdentifier === undefined) return -1
    if (rightIdentifier === undefined) return 1
    if (leftIdentifier === rightIdentifier) continue
    const leftNumeric = /^\d+$/.test(leftIdentifier)
    const rightNumeric = /^\d+$/.test(rightIdentifier)
    if (leftNumeric && rightNumeric) return BigInt(leftIdentifier) > BigInt(rightIdentifier) ? 1 : -1
    if (leftNumeric !== rightNumeric) return leftNumeric ? -1 : 1
    return leftIdentifier > rightIdentifier ? 1 : -1
  }
  return 0
}

// ── 發布通道:一版發布時掛哪個 npm dist-tag(BL-508,0.1.0-beta.167)────────────────────────────────
// `npm install <套件>` 不指定版本 = 裝 latest 標籤指的那一版;一般只把 latest 給正式版、試用版掛別的標籤
// (npm/cli v11.19.0 docs/lib/content/commands/npm-dist-tag.md:50-51)。本套件一個正式版都還沒發過,
// 原本試用版只掛 beta,latest 停在 0.1.0-beta.96(2026-07-29)——照 README 不指定版本裝會裝到幾十版前的舊版。
// 規則:還沒有任何正式版(版號不帶 -)之前,試用版也用 latest 發布;有正式版之後回到一般做法 ——
// latest 只給正式版,試用版掛它的試用名(0.2.0-beta.1 → beta)。
// `npm publish --tag` 一次只設一個標籤;beta 也跟著走由發布後另做的 `npm dist-tag add` 負責(下面「通道標籤跟上」,
// 與本規則同在 0.1.0-beta.167 生效)。說明文件不教 @beta(README、docs/figma-make-setup.md、CONTRIBUTING.md)。
//
// 第一個正式版的那個 commit 必須同時把它改成 false:releaseNpmDistTag 對正式版版號且常數仍為 true 直接丟錯,
// scripts/tests/test-release-bom.mjs 以 packages/design-system 目前的版號在 PR 的 CI 就擋。常數只是宣告;
// 發布前與讀回時另以 registry 的真實狀態(三包是否已有正式版)再判一次(releaseDistTagProblem),不一致就不發。
export const PRERELEASES_MOVE_LATEST = true

export function releaseNpmDistTag(version, { prereleasesMoveLatest = PRERELEASES_MOVE_LATEST } = {}) {
  const { prerelease } = parseSemver(version)
  if (!prerelease.length) {
    if (prereleasesMoveLatest) {
      throw new Error(
        `${version} is a stable release while PRERELEASES_MOVE_LATEST is still true: set it to false `
        + '(scripts/tools/release-npm-lib.mjs) in this same commit, otherwise the next prerelease would take latest away from this stable version',
      )
    }
    return 'latest'
  }
  return prereleasesMoveLatest ? 'latest' : String(prerelease[0])
}

// 以 registry 的真實狀態判這一版該掛的標籤:三包任一已有正式版 = 已有正式版。回傳問題字串,沒問題回 null。
export function releaseDistTagProblem({ targetVersion, targetTag, publishedVersions }) {
  if (!Array.isArray(publishedVersions)) throw new Error('published version list is missing')
  const stableVersions = publishedVersions
    .filter((version) => !parseSemver(version).prerelease.length)
    .sort(compareReleaseVersions)
  const target = parseSemver(targetVersion)
  const expected = target.prerelease.length && stableVersions.length === 0
    ? 'latest'
    : releaseNpmDistTag(targetVersion, { prereleasesMoveLatest: false })
  if (targetTag === expected) return null
  if (expected === 'latest' && !target.prerelease.length) {
    return `${targetVersion} is a stable release and must be published with latest, not ${targetTag}`
  }
  if (expected === 'latest') {
    return `no stable release is published yet, so latest must follow ${targetVersion} `
      + `(planned tag ${targetTag} would leave npm install without a version on an older release); keep PRERELEASES_MOVE_LATEST = true`
  }
  return `stable ${stableVersions.at(-1)} is already published, so prerelease ${targetVersion} must use ${expected}, `
    + `not ${targetTag} (it would take latest away from the stable release); set PRERELEASES_MOVE_LATEST = false`
}

// ── 通道標籤跟上(0.1.0-beta.167)────────────────────────────────────────────────────────────────
// 一版發布後必須指向它的標籤 = 發布時掛的那個(BOM npmDistTag)+ 試用版自己的試用名(0.1.0-beta.167 → beta)。
// 還沒有正式版之前試用版用 latest 發布,`npm publish --tag latest` 不動 beta,要發布身分另做 `npm dist-tag add`;
// 有正式版之後試用版本來就用 beta 發布,這裡只回一個。正式版只有 latest(beta 留在最後一個試用版)。
export function releaseFollowTags(targetVersion, targetTag) {
  const channel = releaseNpmDistTag(targetVersion, { prereleasesMoveLatest: false })
  const tags = channel === targetTag ? [targetTag] : [targetTag, channel]
  for (const tag of tags) {
    if (!['beta', 'latest'].includes(tag)) throw new Error(`release channel ${tag} is unsupported; governed trains may move only beta/latest`)
  }
  return tags
}

// 發布身分用 OIDC 做 dist-tag 要 npm ≥ 11.21.0:npm/cli v11.21.0 release notes「dist-tag: support OIDC authentication
// (#10056)」;docs.npmjs.com/trusted-publishers「Managing dist-tags with trusted publishing」另要套件的 trusted publisher
// 勾「Allow npm dist-tag」(預設關,帳號擁有人在 npmjs.com 設)。寫這份時全 repo 仍釘 11.19.0,所以另鎖一份;BL-582(0.1.0-beta.167)
// 起 DS 自己鎖的 npm 也是 11.21.3(NPM_RUNTIME_CURRENT_NPM_VERSION),這一份與它同版但不套修補層,只在發布後補標籤時用:
// 版本、網址、SHA-512 鎖死(registry 讀回 2026-12-15),由 verified-exact-npm-runtime 同一套下載、驗 SHA-512、
// 自家封閉解壓(不經 npm 的 tar)與版本探測建出。dist-tag 不解任何封存;它帶的 tar 7.5.22 在這條指令不會被載入(實測見 BL 證據)。
export const NPM_DIST_TAG_RUNTIME = Object.freeze({
  version: '11.21.3',
  resolved: 'https://registry.npmjs.org/npm/-/npm-11.21.3.tgz',
  integrity: 'sha512-5Cf+jE+XctbhH/zjOOqXC+ity7eec/Tkk4Ql38tf6w+1htp2wYPHmE4c1R1Es3DY227Ac14+SLrlYJwkBicbTg==',
})

export async function prepareDistTagNpmRuntime({
  parentDirectory = tmpdir(),
  env = process.env,
  download = downloadCanonicalNpmTarball,
  runner,
} = {}) {
  const tarballBytes = await download(NPM_DIST_TAG_RUNTIME.resolved, { environment: env })
  return materializeVerifiedExactNpmRuntime({
    artifact: NPM_DIST_TAG_RUNTIME,
    tarballBytes,
    parentDirectory,
    env,
    ...(runner ? { runner } : {}),
  })
}

// 每個要跟上的標籤(發布標籤本身由呼叫端先讀回,這裡不重判)目前還沒指向這一版的套件。讀不到照樣丟錯(讀不到 ≠ 沒跟上)。
export function readReleaseChannelLag({ npmCli, ordered, targetVersion, targetTag, readTags = readTagVersions }) {
  return releaseFollowTags(targetVersion, targetTag)
    .filter((tag) => tag !== targetTag)
    .map((tag) => {
      const tagVersions = readTags(npmCli, ordered, tag)
      const lagging = ordered
        .filter((item) => tagVersions[item.name] !== targetVersion)
        .map((item) => ({ name: item.name, current: tagVersions[item.name] ?? null }))
      return { tag, lagging }
    })
    .filter(({ lagging }) => lagging.length)
}

// 標籤沒跟上 ≠ 沒發布,也不擋後面的步驟:release-workflow.json 的 publish / readback / consumer 完成條件只認 exact 版號
//(npm-publish-success、npm-exact-version-readback、template-main-exact-version),受治理 consumer 一律釘 exact 版號,
// 沒有人經 beta 標籤安裝。所以這裡只產一段指名的說明與恢復方法,由三個讀回面(發布器、範本同步前的讀回、release:status)照樣印出、不停。
export const RELEASE_CHANNEL_LAG_CODE = 'GOV-NPM-CHANNEL-LAG'

export function describeReleaseChannelLag({ targetVersion, targetTag, tag, lagging = [], failures = [], unreadable = null }) {
  const oneLine = (text) => String(text).replace(/\s*\n\s*/g, ' / ').trim()
  const head = unreadable
    ? `${RELEASE_CHANNEL_LAG_CODE}:讀不到 npm ${tag} 標籤,無法確認它有沒有跟上 ${targetVersion}(讀不到 ≠ 沒跟上):${oneLine(unreadable)}。`
    : `${RELEASE_CHANNEL_LAG_CODE}:npm ${tag} 標籤沒跟上 ${targetVersion}。`
  return [
    `${head}${targetVersion} 本身已發布、npm ${targetTag} 已指向它 —— 不是發布失敗,不要重發、不要升版號;`
      + `也不擋 GitHub Release、範本同步與 consumer(它們只認 exact 版號)。`,
    ...lagging.map(({ name, current }) => `  ${name}:${tag} = ${current || '<沒有>'},應為 ${targetVersion}`),
    ...failures.map(({ name, detail }) => `  ${name ? `${name}:` : ''}npm dist-tag add 失敗:${oneLine(detail)}`),
    '恢復方法:',
    '  1. npmjs.com → 上面每個套件 → Settings → Trusted publishing:release.yml 那一筆要勾「Allow npm dist-tag」。',
    `  2. 套件擁有人登入 npm 後,對上面每個套件跑 \`npm dist-tag add <套件>@${targetVersion} ${tag}\`;`
      + `或不動它 —— 第 1 步做好後,下一版發布時 ${tag} 會自動移到那一版。`,
  ].join('\n')
}

export const CHANNEL_TAG_READBACK_ATTEMPTS = 24

// 發布後把試用版的 beta 移到這一版。已指向的套件不動(重跑只補還沒跟上的);dist-tag 用的 npm 只在真的要移時才建。
// 移完以發布用的 npm 讀回(與 latest 讀回同一條路),registry 生效有延遲 → 有界輪詢(24 × 5s)。
// 不丟錯:版號與發布標籤在呼叫前已讀回,這一步任何失敗(建不起 npm、指令失敗、讀不到、讀回仍落後)都只回傳一段
// describeReleaseChannelLag 的說明(message),由呼叫端照樣印、不停。
export async function followReleaseChannelTags({
  npmCli,
  ordered,
  targetVersion,
  targetTag,
  prepareDistTagCli,
  run = npmResult,
  readTags = readTagVersions,
  wait = sleep,
  readbackAttempts = CHANNEL_TAG_READBACK_ATTEMPTS,
}) {
  const followTags = releaseFollowTags(targetVersion, targetTag).filter((tag) => tag !== targetTag)
  const lagOf = () => readReleaseChannelLag({ npmCli, ordered, targetVersion, targetTag, readTags })
  const unreadableMessage = (error) => followTags.map((tag) => describeReleaseChannelLag({
    targetVersion, targetTag, tag, unreadable: String(error?.message || error).slice(0, 1000),
  })).join('\n')
  let before
  try { before = lagOf() } catch (error) { return { followed: [], message: unreadableMessage(error) } }
  const followed = followTags.map((tag) => ({
    tag,
    moved: (before.find((entry) => entry.tag === tag)?.lagging || []).map(({ name }) => name),
  }))
  if (!before.length) return { followed, message: null }
  const failures = []
  let runtime
  try {
    runtime = await prepareDistTagCli()
    for (const { tag, lagging } of before) {
      for (const { name } of lagging) {
        const added = run(runtime.cli, ['dist-tag', 'add', `${name}@${targetVersion}`, tag, `--registry=${npmRegistry}`])
        if (added?.status !== 0) {
          // 只留 npm 自己的錯誤行(去掉本機雜訊與 debug log 路徑);沒有就整段
          const text = String(added?.error?.message || added?.stderr || added?.stdout || '').trim()
          const npmLines = text.split(/\r?\n/).filter((line) => /^npm (?:error|ERR!)/.test(line) && !/complete log of this run/.test(line))
          const detail = npmLines.length ? npmLines.join('\n') : text
          failures.push({ tag, name, detail: `exit ${added?.status ?? 'unknown'}${detail ? `:${detail.slice(0, 1000)}` : ''}` })
        }
      }
    }
  } catch (error) {
    failures.push({ tag: null, name: null, detail: `建不起 dist-tag 用的 npm ${NPM_DIST_TAG_RUNTIME.version}:${error?.message || error}` })
  } finally {
    runtime?.cleanup?.()
  }
  let after
  try {
    after = lagOf()
    for (let attempt = 1; after.length && !failures.length && attempt < readbackAttempts; attempt += 1) {
      await wait(5_000)
      after = lagOf()
    }
  } catch (error) {
    return { followed: followed.map(({ tag }) => ({ tag, moved: [] })), message: unreadableMessage(error) }
  }
  const message = after.map(({ tag, lagging }) => describeReleaseChannelLag({
    targetVersion,
    targetTag,
    tag,
    lagging,
    failures: failures.filter((failure) => failure.tag === tag || failure.tag === null),
  })).join('\n') || null
  return {
    followed: followed.map(({ tag, moved }) => {
      const still = new Set((after.find((entry) => entry.tag === tag)?.lagging || []).map(({ name }) => name))
      return { tag, moved: moved.filter((name) => !still.has(name)) }
    }),
    message,
  }
}

// 標籤沒跟上的說明印在哪:CI 上另加一條 warning 註記與 step summary(在 run 頁面看得到),本身不改 exit code。
export function reportReleaseChannelLag(message, { env = process.env, write = (text) => process.stderr.write(text), appendSummary = appendFileSync } = {}) {
  if (!message) return false
  write(`⚠️ ${message}\n`)
  if (env.GITHUB_ACTIONS === 'true') {
    const encoded = message.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A')
    write(`::warning title=${RELEASE_CHANNEL_LAG_CODE}::${encoded}\n`)
    if (env.GITHUB_STEP_SUMMARY) appendSummary(env.GITHUB_STEP_SUMMARY, `### ⚠️ ${RELEASE_CHANNEL_LAG_CODE}\n\n\`\`\`\n${message}\n\`\`\`\n`)
  }
  return true
}

export function classifyNpmViewResult(result) {
  const stdout = result.stdout || ''
  const stderr = result.stderr || ''
  let parsed
  try { parsed = stdout.trim() ? JSON.parse(stdout) : null } catch { parsed = null }
  if (result.status === 0) return { kind: 'found', value: parsed }
  const canonicalStderr404 = stderr.split(/\r?\n/).some((line) => line.trim() === 'npm error code E404')
  if (parsed?.error?.code === 'E404' || (!parsed && canonicalStderr404)) return { kind: 'missing' }
  return {
    kind: 'error',
    message: `npm view failed (exit ${result.status ?? 'unknown'}): ${(stderr || stdout).trim().slice(0, 1500)}`,
  }
}

const forbiddenNpmCredentialNames = (environment) => Object.entries(environment)
  .filter(([name, value]) => {
    if (!String(value || '').trim()) return false
    const normalized = name.toLowerCase()
    return normalized === 'npm_token'
      || normalized === 'node_auth_token'
      || normalized === 'npm_otp'
      || (normalized.startsWith('npm_config_') && /(?:auth.?token|_authtoken|otp)/.test(normalized))
  })
  .map(([name]) => name)
  .sort()

const SETUP_NODE_REGISTRY_PLACEHOLDER = 'XXXXX-XXXXX-XXXXX-XXXXX'

export function clearSetupNodeRegistryPlaceholder(environment) {
  if (environment.NODE_AUTH_TOKEN === SETUP_NODE_REGISTRY_PLACEHOLDER) {
    environment.NODE_AUTH_TOKEN = ''
    return true
  }
  return false
}

export function assertTokenlessNpmEnvironment(environment) {
  const present = forbiddenNpmCredentialNames(environment)
  if (present.length) {
    throw new Error(`long-lived or injected npm write credentials are forbidden; remove: ${present.join(', ')}`)
  }
}

export function npmResult(npmCli, args, options = {}) {
  return spawnSync(npmCli, args, {
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
    env: {
      ...process.env,
      npm_config_registry: npmRegistry,
      npm_config_ignore_scripts: 'true',
    },
    ...options,
  })
}

export function npmView(npmCli, spec, field) {
  const result = npmResult(npmCli, ['view', spec, field, '--json', `--registry=${npmRegistry}`])
  const classified = classifyNpmViewResult(result)
  if (classified.kind === 'error') throw new Error(classified.message)
  return classified
}

export function readTagVersions(npmCli, ordered, tag) {
  return Object.fromEntries(ordered.map((item) => {
    const state = npmView(npmCli, `${item.name}@${tag}`, 'version')
    if (state.kind === 'missing') return [item.name, null]
    if (state.kind !== 'found' || typeof state.value !== 'string') {
      throw new Error(`${item.name}: dist-tag ${tag} returned an unexpected value`)
    }
    return [item.name, state.value]
  }))
}

// 三包在 registry 上已發布的所有版號(releaseDistTagProblem 的輸入)。套件從沒發布過(E404)= 空;其他讀不到一律丟錯。
export function readPublishedVersions(npmCli, ordered) {
  return ordered.flatMap((item) => {
    const state = npmView(npmCli, item.name, 'versions')
    if (state.kind === 'missing') return []
    const versions = typeof state.value === 'string' ? [state.value] : state.value
    if (state.kind !== 'found' || !Array.isArray(versions) || !versions.length || versions.some((version) => typeof version !== 'string')) {
      throw new Error(`${item.name}: published version list returned an unexpected value`)
    }
    return versions
  })
}

export async function validateRegistryPackage(npmCli, item, identity, { fetchImpl = fetch } = {}) {
  const found = npmView(npmCli, `${item.name}@${item.version}`, 'dist')
  if (found.kind !== 'found' || !found.value || typeof found.value !== 'object') {
    throw new Error(`${item.name}@${item.version}: registry read-back is missing`)
  }
  const dist = found.value
  if (dist.integrity !== item.integrity || dist.shasum !== item.shasum) {
    throw new Error(
      `${item.name}@${item.version}: registry digest mismatch `
      + `(integrity=${dist.integrity || '<missing>'}, shasum=${dist.shasum || '<missing>'})`,
    )
  }
  if (dist.attestations?.provenance?.predicateType !== provenanceType || !dist.attestations?.url) {
    throw new Error(`${item.name}@${item.version}: trusted-publishing provenance is missing`)
  }
  const attestationUrl = new URL(dist.attestations.url)
  if (attestationUrl.origin !== npmRegistry || !attestationUrl.pathname.startsWith('/-/npm/v1/attestations/')) {
    throw new Error(`${item.name}@${item.version}: npm attestation URL is not canonical`)
  }
  const response = await fetchImpl(attestationUrl, { signal: AbortSignal.timeout(15_000) })
  if (!response.ok) throw new Error(`${item.name}@${item.version}: attestation fetch failed with HTTP ${response.status}`)
  const envelope = await response.json()
  const provenance = envelope.attestations?.find((entry) => entry.predicateType === provenanceType)
  const payload = provenance?.bundle?.dsseEnvelope?.payload
  if (!payload) throw new Error(`${item.name}@${item.version}: signed provenance payload is missing`)
  let statement
  try { statement = JSON.parse(Buffer.from(payload, 'base64').toString('utf8')) } catch {
    throw new Error(`${item.name}@${item.version}: signed provenance payload is invalid`)
  }
  validateProvenanceStatement(statement, { ...item, ...identity })
  return Object.freeze({
    name: item.name,
    version: item.version,
    integrity: dist.integrity,
    shasum: dist.shasum,
    tarball: dist.tarball,
    attestationUrl: attestationUrl.href,
    provenancePredicate: provenanceType,
    provenancePayloadSha256: createHash('sha256').update(Buffer.from(payload, 'base64')).digest('hex'),
    repository: identity.repository,
    workflow: identity.workflow,
    workflowRef: identity.workflowRef,
    gitCommit: identity.gitHead,
    builderId: identity.builderId,
  })
}

export async function waitForPublishedPackage(npmCli, item, identity) {
  let lastError
  for (let attempt = 1; attempt <= PUBLISHED_PACKAGE_READBACK_ATTEMPTS; attempt += 1) {
    try {
      await validateRegistryPackage(npmCli, item, identity)
      return
    } catch (error) {
      lastError = error
      if (attempt < PUBLISHED_PACKAGE_READBACK_ATTEMPTS) await sleep(5_000)
    }
  }
  throw lastError
}

export function loadReleaseContext({ artifacts, bomPath, repository, tag, gitHead }) {
  const canonicalBom = resolve(artifacts, 'release-bom.json')
  if (resolve(bomPath) !== canonicalBom) throw new Error('--bom must be release-bom.json inside --artifacts')
  const bom = JSON.parse(readFileSync(canonicalBom, 'utf8'))
  assertReleaseBomSchemaMirror()
  validateReleaseBom(bom, { requireSbom: true })
  const releaseSet = inspectReleaseSet(artifacts)
  if (bom.source?.repository !== repository || bom.source?.tag !== tag || bom.source?.gitCommit !== gitHead) {
    throw new Error('release BOM identity does not match repository/tag/commit arguments')
  }
  const packagesByName = new Map(bom.packages.map((item) => [item.name, item]))
  const ordered = bom.publishOrder.map((name) => packagesByName.get(name))
  if (ordered.some((item) => !item) || new Set(ordered).size !== 3) throw new Error('release BOM publish order is incomplete')
  if (new Set(ordered.map((item) => item.version)).size !== 1) {
    throw new Error('release BOM packages are not on one exact version train')
  }
  if (!['beta', 'latest'].includes(bom.npmDistTag)) {
    throw new Error(`release BOM channel ${bom.npmDistTag} is unsupported; governed trains may target only beta/latest`)
  }
  for (const item of ordered) {
    if (!/^[0-9a-f]{40}$/.test(item.shasum || '')) throw new Error(`${item.name}: release BOM is missing npm SHA-1 shasum`)
  }
  return {
    releaseSet,
    bom,
    bomPath: canonicalBom,
    ordered,
    targetVersion: ordered[0].version,
    targetTag: bom.npmDistTag,
    identity: { repository, tag, gitHead },
  }
}
