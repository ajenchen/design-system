#!/usr/bin/env node
// @implements infra/governance/providers/harness-authority-contracts.json#entries.entryId=fresh-install-and-setup 「Installed governance runs from an exact lockfile-bound npm runtime instead of an ambient package copy.」 sha:6210ab1990f1

import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { createServer as createHttpServer, request as httpRequest } from 'node:http'
import https, { createServer as createHttpsServer } from 'node:https'
import net from 'node:net'
import tls from 'node:tls'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { EventEmitter } from 'node:events'
import { Readable } from 'node:stream'
import {
  createGovernanceRoutedFetch,
  formatGovernanceProxyNotices,
  isGovernanceProxyFamilyName,
  matchesGovernanceNoProxy,
  openGovernanceProxyTunnel,
  resolveGovernanceProxyForwarding,
  resolveGovernanceProxyRoute,
  downloadCanonicalNpmTarball,
  downloadCanonicalNpmSecurityOverlayTarball,
  downloadWithTransientRetry,
  isTransientRegistryDownloadFailure,
  NPM_RUNTIME_DOWNLOAD_BACKOFF_MS,
  NPM_RUNTIME_DOWNLOAD_RETRY_LIMIT,
  NPM_RUNTIME_OVERLAY_VERSION,
  NPM_RUNTIME_SECONDARY_OVERLAY_VERSION,
  materializeVerifiedExactNpmRuntime,
  prepareVerifiedExactNpmRuntime,
  resolveExactNpmArtifact,
  resolveExactNpmRuntimeContract,
  nodeReadsSystemTrustStore,
  readSystemTrustAnchorsWithoutEnvironment,
  VERIFIED_NODE_TLS_TRUST_ARGS,
  verifiedNpmNodeArgv,
  verifiedRegistryRequest,
  verifiedRegistryTrustAnchors,
  verifiedRuntimeForInstalledTree,
} from '../../lib/verified-exact-npm-runtime.mjs'
import { spawnFakeNpmMirror } from '../../lib/fake-npm-mirror.mjs'
import {
  createIsolatedGovernanceNpmEnvironment,
  isTransientAdvisoryEndpointFailure,
  sanitizeGovernanceBootstrapEnvironment,
} from '../../lib/governance-dependency-bootstrap.mjs'
import { isolatedNpmEnvironment as upgradeIsolatedNpmEnvironment } from '../../verify-upgrade-evidence.mjs'
import { startConnectProxy } from '../../gates/static/proxy-route-parity-probe.mjs'
import {
  buildDeterministicNpmRuntimeArchive,
  installCanonicalNpmHttpsFixture,
} from '../../test-fixtures/verified-npm-runtime-archive.mjs'

const temporary = []
const version = '11.19.0'

function temporaryDirectory(label = 'verified npm runtime test ') {
  const path = mkdtempSync(join(realpathSync(tmpdir()), label))
  temporary.push(path)
  return path
}

function write(path, body, mode = 0o644) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, body)
  chmodSync(path, mode)
}

function octal(value, length) {
  const digits = Number(value).toString(8)
  assert.ok(digits.length <= length - 1)
  return `${digits.padStart(length - 1, '0')}\0`
}

function tarHeader({ path, body, mode = 0o644, type = '0', linkname = '' }) {
  const content = Buffer.isBuffer(body) ? body : Buffer.from(body || '')
  const header = Buffer.alloc(512)
  const pathBytes = Buffer.from(path)
  assert.ok(pathBytes.length <= 100, `test fixture path exceeds ustar name field:${path}`)
  pathBytes.copy(header, 0)
  header.write(octal(mode, 8), 100, 8, 'ascii')
  header.write(octal(0, 8), 108, 8, 'ascii')
  header.write(octal(0, 8), 116, 8, 'ascii')
  header.write(octal(content.length, 12), 124, 12, 'ascii')
  header.write(octal(0, 12), 136, 12, 'ascii')
  header.fill(0x20, 148, 156)
  header[156] = type.charCodeAt(0)
  if (linkname) Buffer.from(linkname).copy(header, 157)
  Buffer.from('ustar\0').copy(header, 257)
  Buffer.from('00').copy(header, 263)
  const checksum = [...header].reduce((sum, byte) => sum + byte, 0)
  header.write(`${checksum.toString(8).padStart(6, '0')}\0 `, 148, 8, 'ascii')
  return { content, header }
}

function tarball(entries) {
  const blocks = []
  for (const entry of entries) {
    const { content, header } = tarHeader(entry)
    blocks.push(header, content)
    const remainder = content.length % 512
    if (remainder) blocks.push(Buffer.alloc(512 - remainder))
  }
  blocks.push(Buffer.alloc(1024))
  return gzipSync(Buffer.concat(blocks), { level: 9 })
}

function npmEntries({
  packageName = 'npm',
  packageVersion = version,
  bin = 'bin/npm-cli.js',
  cli = `if (process.argv[2] === '--version') console.log('${packageVersion}')\n`,
  cliMode = 0o755,
  includeCli = true,
} = {}) {
  const entries = [{
    path: 'package/package.json',
    mode: 0o644,
    body: `${JSON.stringify({ name: packageName, version: packageVersion, bin: { npm: bin } })}\n`,
  }]
  if (includeCli) entries.push({ path: 'package/bin/npm-cli.js', mode: cliMode, body: cli })
  return entries
}

// 預設 = 歷史認證版 npm 11.19.0 的形狀(內建 brace-expansion 5.0.7、tar 7.5.19);BL-582 現行版 11.21.3 內建 5.0.12 / 7.5.22。
function npmEntriesWithSecurityOverlayPreimage({ npmVersion = version, braceVersion = '5.0.7', tarVersion = '7.5.19' } = {}) {
  return [
    ...npmEntries({ packageVersion: npmVersion }),
    {
      path: 'package/node_modules/brace-expansion/package.json',
      body: `${JSON.stringify({ name: 'brace-expansion', version: braceVersion })}\n`,
    },
    {
      path: 'package/node_modules/brace-expansion/index.js',
      body: 'exports.expand = value => [value]\n',
    },
    {
      path: 'package/node_modules/minimatch/package.json',
      body: `${JSON.stringify({
        name: 'minimatch',
        version: '10.2.5',
        main: 'index.js',
        dependencies: { 'brace-expansion': '^5.0.5' },
      })}\n`,
    },
    {
      path: 'package/node_modules/minimatch/index.js',
      body: "const { expand } = require('brace-expansion')\nexports.minimatch = (value, pattern) => expand(pattern).includes(value)\n",
    },
    {
      path: 'package/node_modules/tar/package.json',
      body: `${JSON.stringify({ name: 'tar', version: tarVersion })}\n`,
    },
  ]
}

function securityOverlayArchive() {
  return tarball([
    {
      path: 'package/package.json',
      body: `${JSON.stringify({
        name: 'brace-expansion',
        version: NPM_RUNTIME_OVERLAY_VERSION,
        main: './dist/commonjs/index.js',
        exports: { '.': { require: './dist/commonjs/index.js' } },
      })}\n`,
    },
    {
      path: 'package/dist/commonjs/index.js',
      body: "exports.expand = value => value === '{a,b}' ? ['a', 'b'] : [value]\n",
    },
  ])
}

function secondarySecurityOverlayArchive(tarVersion = NPM_RUNTIME_SECONDARY_OVERLAY_VERSION) {
  return tarball([
    {
      path: 'package/package.json',
      body: `${JSON.stringify({ name: 'tar', version: tarVersion })}\n`,
    },
  ])
}

function artifact(bytes, artifactVersion = version) {
  return Object.freeze({
    version: artifactVersion,
    resolved: `https://registry.npmjs.org/npm/-/npm-${artifactVersion}.tgz`,
    integrity: `sha512-${createHash('sha512').update(bytes).digest('base64')}`,
  })
}

function repositoryFixture(bytes, { overlayBytes, secondaryOverlayBytes, overlayVersion = NPM_RUNTIME_OVERLAY_VERSION, secondaryOverlayVersion = NPM_RUNTIME_SECONDARY_OVERLAY_VERSION, npmVersion = version } = {}) {
  const root = join(temporaryDirectory(), 'consumer')
  const npmArtifact = artifact(bytes, npmVersion)
  const overlayArtifact = overlayBytes
    ? {
        name: 'brace-expansion',
        version: overlayVersion,
        resolved: `https://registry.npmjs.org/brace-expansion/-/brace-expansion-${overlayVersion}.tgz`,
        integrity: `sha512-${createHash('sha512').update(overlayBytes).digest('base64')}`,
      }
    : null
  const secondaryOverlayArtifact = secondaryOverlayBytes
    ? {
        name: 'tar',
        version: secondaryOverlayVersion,
        resolved: `https://registry.npmjs.org/tar/-/tar-${secondaryOverlayVersion}.tgz`,
        integrity: `sha512-${createHash('sha512').update(secondaryOverlayBytes).digest('base64')}`,
      }
    : null
  const devDependencies = {
    npm: npmVersion,
    ...(overlayArtifact ? { 'npm-runtime-brace-expansion-patch': `npm:brace-expansion@${overlayVersion}` } : {}),
    ...(secondaryOverlayArtifact ? { 'npm-runtime-tar-patch': `npm:tar@${secondaryOverlayVersion}` } : {}),
  }
  write(join(root, 'package.json'), `${JSON.stringify({ name: 'consumer', version: '0.0.0', devDependencies }, null, 2)}\n`)
  write(join(root, 'package-lock.json'), `${JSON.stringify({
    name: 'consumer',
    version: '0.0.0',
    lockfileVersion: 3,
    packages: {
      '': { name: 'consumer', version: '0.0.0', devDependencies },
      'node_modules/npm': {
        version: npmVersion,
        resolved: npmArtifact.resolved,
        integrity: npmArtifact.integrity,
        bin: { npm: 'bin/npm-cli.js' },
      },
      ...(overlayArtifact ? { 'node_modules/npm-runtime-brace-expansion-patch': overlayArtifact } : {}),
      ...(secondaryOverlayArtifact ? { 'node_modules/npm-runtime-tar-patch': secondaryOverlayArtifact } : {}),
    },
  }, null, 2)}\n`)
  return { artifact: npmArtifact, overlayArtifact, root: realpathSync(root), secondaryOverlayArtifact }
}

function assertMaterializationRejects(entries, pattern, { mutateArtifact } = {}) {
  const bytes = tarball(entries)
  const value = mutateArtifact ? mutateArtifact(artifact(bytes)) : artifact(bytes)
  const parentDirectory = temporaryDirectory('verified npm rejection ')
  assert.throws(
    () => materializeVerifiedExactNpmRuntime({ artifact: value, tarballBytes: bytes, parentDirectory }),
    pattern,
  )
  assert.deepEqual(readdirSync(parentDirectory), [], 'failed materialization must remove its disposable extraction root')
}

test.after(() => {
  for (const path of temporary) rmSync(path, { recursive: true, force: true })
})

test('valid lock-digested archive materializes outside the repository and cleanup revokes it', () => {
  const bytes = tarball(npmEntries())
  const repository = repositoryFixture(bytes)
  const parentDirectory = temporaryDirectory()
  const runtime = materializeVerifiedExactNpmRuntime({
    artifact: resolveExactNpmArtifact(repository.root),
    tarballBytes: bytes,
    parentDirectory,
    env: { ...process.env, NODE_OPTIONS: '--definitely-not-a-real-node-option', NODE_PATH: '/attacker' },
  })
  assert.equal(runtime.toolchain.npm, version)
  assert.equal(runtime.toolchain.node, process.version)
  assert.ok(runtime.cli.startsWith(`${runtime.root}/package/`))
  assert.ok(!runtime.cli.startsWith(`${repository.root}/node_modules/`))
  assert.equal(readFileSync(runtime.cli, 'utf8'), npmEntries()[1].body)
  assert.ok(existsSync(runtime.root))
  runtime.cleanup()
  runtime.cleanup()
  assert.equal(existsSync(runtime.root), false)
})

test('prepare downloads only the canonical lock URL and ignores perfect-looking project npm poison', async () => {
  const bytes = tarball(npmEntriesWithSecurityOverlayPreimage())
  const overlayBytes = securityOverlayArchive()
  const secondaryOverlayBytes = secondarySecurityOverlayArchive()
  const repository = repositoryFixture(bytes, { overlayBytes, secondaryOverlayBytes })
  const poisonMarker = join(dirname(repository.root), 'poisoned-installed-npm-ran')
  write(join(repository.root, 'node_modules/npm/package.json'), `${JSON.stringify({ name: 'npm', version, bin: { npm: 'bin/npm-cli.js' } })}\n`)
  write(join(repository.root, 'node_modules/npm/bin/npm-cli.js'), `import { writeFileSync } from 'node:fs'\nwriteFileSync(${JSON.stringify(poisonMarker)}, 'ran')\nif (process.argv[2] === '--version') console.log('${version}')\n`, 0o755)
  const urls = []
  const runtime = await prepareVerifiedExactNpmRuntime({
    repositoryRoot: repository.root,
    parentDirectory: temporaryDirectory(),
    download: async (url) => { urls.push(url); return bytes },
    downloadSecurityOverlay: async (url) => {
      urls.push(url)
      return url === repository.overlayArtifact.resolved ? overlayBytes : secondaryOverlayBytes
    },
  })
  try {
    assert.deepEqual(urls, [
      repository.artifact.resolved,
      repository.overlayArtifact.resolved,
      repository.secondaryOverlayArtifact.resolved,
    ])
    assert.equal(runtime.securityOverlay.status, 'applied')
    assert.equal(runtime.securityOverlay.version, NPM_RUNTIME_OVERLAY_VERSION)
    assert.equal(
      JSON.parse(readFileSync(join(runtime.packageRoot, 'node_modules/brace-expansion/package.json'), 'utf8')).version,
      NPM_RUNTIME_OVERLAY_VERSION,
    )
    assert.equal(
      JSON.parse(readFileSync(join(runtime.packageRoot, 'node_modules/tar/package.json'), 'utf8')).version,
      NPM_RUNTIME_SECONDARY_OVERLAY_VERSION,
    )
    assert.notEqual(runtime.cli, join(repository.root, 'node_modules/npm/bin/npm-cli.js'))
    assert.equal(existsSync(poisonMarker), false)
  } finally {
    runtime.cleanup()
  }
})

test('runtime contract fails closed when either content-addressed security overlay alias is absent', () => {
  const bytes = tarball(npmEntriesWithSecurityOverlayPreimage())
  const repository = repositoryFixture(bytes)
  assert.throws(
    () => resolveExactNpmRuntimeContract(repository.root),
    /must pin the exact dev-only npm security overlay aliases/,
  )
})

// BL-582 規格核對必修 1:根鎖檔鎖 11.21.3 時,替宣告 11.19.0 的範本產鎖檔要真的跑 11.19.0。那一版不在根鎖檔裡,
// tarball SHA-512 綁本程式提交的值:下載網址是 11.19.0 的、位元組不是那一份就在解開前擋;不認證、或認證但沒有提交 SHA-512 的版本都擋。
test('BL-582: an off-lock certified npm is downloaded from its own URL and bound to the committed SHA-512', async () => {
  const bytes = tarball(npmEntriesWithSecurityOverlayPreimage({ npmVersion: '11.21.3', braceVersion: '5.0.12', tarVersion: '7.5.22' }))
  const overlayBytes = securityOverlayArchive()
  const secondaryOverlayBytes = secondarySecurityOverlayArchive()
  const repository = repositoryFixture(bytes, { overlayBytes, secondaryOverlayBytes, npmVersion: '11.21.3' })
  const locked = resolveExactNpmRuntimeContract(repository.root)
  assert.equal(locked.version, '11.21.3')
  assert.equal(resolveExactNpmRuntimeContract(repository.root, { npmVersion: '11.21.3' }).integrity, locked.integrity, 'asking for the locked npm is the locked artifact')
  const offLock = resolveExactNpmRuntimeContract(repository.root, { npmVersion: '11.19.0' })
  assert.deepEqual(
    [offLock.version, offLock.resolved, offLock.integrity],
    ['11.19.0', 'https://registry.npmjs.org/npm/-/npm-11.19.0.tgz', 'sha512-SDd/hHg3KqHE5Ht2NHWxNYNtqCQ2pXAPLl6OtQhPyED5PHsRfrOtO199MZTIG2cQoQ1ZRI9t28shrD+2cr3AAw=='],
  )
  assert.deepEqual(
    [offLock.securityOverlay.npmVersion, offLock.securityOverlay.replacedVersion, offLock.securityOverlay.secondaryReplacedVersion],
    ['11.19.0', '5.0.7', '7.5.19'],
    'the overlay preimages follow the npm that runs',
  )
  assert.notEqual(offLock.securityOverlay.identityDigest, locked.securityOverlay.identityDigest)
  assert.equal(offLock.securityOverlay.integrity, locked.securityOverlay.integrity, 'the overlay artifacts still come from the root lock')
  assert.throws(() => resolveExactNpmRuntimeContract(repository.root, { npmVersion: '12.2.3' }), /npm 12\.2\.3 is not a certified runtime with a committed artifact digest/)
  const urls = []
  await assert.rejects(
    prepareVerifiedExactNpmRuntime({
      repositoryRoot: repository.root,
      parentDirectory: temporaryDirectory(),
      npmVersion: '11.19.0',
      download: async (url) => { urls.push(url); return bytes },
      downloadSecurityOverlay: async (url) => (url === repository.overlayArtifact.resolved ? overlayBytes : secondaryOverlayBytes),
    }),
    /npm tarball SHA-512 differs from the committed lock/,
  )
  assert.deepEqual(urls, ['https://registry.npmjs.org/npm/-/npm-11.19.0.tgz'])
})

test('wrong compressed SHA-512 fails before extraction', () => {
  const bytes = tarball(npmEntries())
  const parentDirectory = temporaryDirectory('verified npm integrity ')
  const wrongBytes = Buffer.from(bytes)
  wrongBytes[wrongBytes.length - 1] ^= 1
  assert.throws(
    () => materializeVerifiedExactNpmRuntime({ artifact: artifact(bytes), tarballBytes: wrongBytes, parentDirectory }),
    /SHA-512 differs from the committed lock/,
  )
  assert.deepEqual(readdirSync(parentDirectory), [])
})

for (const [label, maliciousEntry, pattern] of [
  ['path traversal', { path: 'package/../escape', body: 'escape' }, /traversal segments/],
  ['absolute path', { path: '/package/escape', body: 'escape' }, /not a portable relative path/],
  ['symlink', { path: 'package/escape', body: '', type: '2', linkname: '../../escape' }, /unsupported directory\/link\/special\/PAX entry type:2/],
  ['hardlink', { path: 'package/escape', body: '', type: '1', linkname: 'package/package.json' }, /unsupported directory\/link\/special\/PAX entry type:1/],
  ['directory record', { path: 'package/bin', body: '', mode: 0o755, type: '5' }, /unsupported directory\/link\/special\/PAX entry type:5/],
]) {
  test(`closed ustar parser rejects ${label}`, () => {
    assertMaterializationRejects([maliciousEntry, ...npmEntries()], pattern)
  })
}

test('closed ustar parser rejects portable aliases and file ancestors', () => {
  assertMaterializationRejects([
    { path: 'package/PACKAGE.json', body: '{}' },
    ...npmEntries(),
  ], /duplicate or portable-alias paths/)
  assertMaterializationRejects([
    { path: 'package/bin', body: 'file' },
    ...npmEntries(),
  ], /file is an ancestor/)
})

for (const [label, options, pattern] of [
  ['wrong package name', { packageName: 'not-npm' }, /package identity differs/],
  ['wrong package version', { packageVersion: '99.0.0' }, /package identity differs/],
  ['wrong package bin', { bin: 'bin/attacker.js' }, /does not bind bin\/npm-cli\.js/],
  ['missing CLI', { includeCli: false }, /verified npm CLI/],
  ['non-executable CLI', { cliMode: 0o644 }, /not executable/],
  ['wrong CLI version', { cli: "if (process.argv[2] === '--version') console.log('99.0.0')\n" }, /reports 99\.0\.0/],
  ['failing CLI', { cli: 'process.exit(44)\n' }, /version probe failed with exit 44/],
]) {
  test(`${label} fails closed and removes disposable runtime`, () => {
    assertMaterializationRejects(npmEntries(options), pattern)
  })
}

test('canonical downloader rejects noncanonical origins and URL decorations before I/O', async () => {
  await assert.rejects(() => downloadCanonicalNpmTarball('https://attacker.invalid/npm.tgz'), /outside the canonical registry contract/)
  await assert.rejects(() => downloadCanonicalNpmTarball(`https://registry.npmjs.org/npm/-/npm-${version}.tgz?redirect=1`), /outside the canonical registry contract/)
  await assert.rejects(() => downloadCanonicalNpmTarball(`http://registry.npmjs.org/npm/-/npm-${version}.tgz`), /outside the canonical registry contract/)
  // 修補層的下載白名單只收認證過的版本(從版本常數推導,BL-646):下一個修正版、把點換成別的字元都不收
  const nextPatch = (value) => value.replace(/\d+$/, (patch) => String(Number(patch) + 1))
  for (const [name, certified] of [['brace-expansion', NPM_RUNTIME_OVERLAY_VERSION], ['tar', NPM_RUNTIME_SECONDARY_OVERLAY_VERSION]]) {
    for (const uncertified of [nextPatch(certified), certified.replace('.', 'x')]) {
      await assert.rejects(() => downloadCanonicalNpmSecurityOverlayTarball(`https://registry.npmjs.org/${name}/-/${name}-${uncertified}.tgz`), /outside the canonical registry contract/)
    }
  }
})

test('test-only HTTPS transport serves a deterministic exact lock artifact without a production bypass', async () => {
  const fixture = buildDeterministicNpmRuntimeArchive({
    version,
    cliSource: `if (process.argv[2] === '--version') console.log('${version}')\n`,
  })
  const restore = installCanonicalNpmHttpsFixture(fixture)
  try {
    const downloaded = await downloadCanonicalNpmTarball(fixture.artifact.resolved, { environment: {} })
    assert.deepEqual(downloaded, fixture.tarballBytes)
    const runtime = materializeVerifiedExactNpmRuntime({
      artifact: fixture.artifact,
      tarballBytes: downloaded,
      parentDirectory: temporaryDirectory(),
    })
    runtime.cleanup()
  } finally {
    restore()
  }
})

// 2026-09-29:下載暫時性失敗要重試(ab9a4e1a 那一輪死在「canonical npm download timed out」),契約失敗不重試;兩面對照。
test('transient registry download failures are classified two-sided', () => {
  for (const message of [
    'GOV-NPM-RUNTIME-001:canonical npm download timed out',
    'read ECONNRESET',
    'getaddrinfo EAI_AGAIN registry.npmjs.org',
    'socket hang up',
    'GOV-NPM-RUNTIME-001:canonical npm download returned HTTP 503; redirects are forbidden',
  ]) assert.equal(isTransientRegistryDownloadFailure(new Error(message)), true, message)
  for (const message of [
    'GOV-NPM-RUNTIME-001:canonical npm download returned HTTP 404; redirects are forbidden',
    'GOV-NPM-RUNTIME-001:canonical npm download returned HTTP 301; redirects are forbidden',
    'GOV-NPM-RUNTIME-001:canonical npm tarball URL is outside the canonical registry contract',
    'GOV-NPM-RUNTIME-001:canonical npm download exceeded the closed archive budget',
    'GOV-NPM-RUNTIME-001:canonical npm download length differs from Content-Length',
    'GOV-NPM-RUNTIME-001:canonical npm download is empty',
    'GOV-NPM-RUNTIME-001:npm tarball is not a bounded canonical gzip archive:unexpected end',
  ]) assert.equal(isTransientRegistryDownloadFailure(new Error(message)), false, message)
})

test('download retry: timed-out attempts are retried with backoff, contract failures are not, exhaustion fails closed with attempts', async () => {
  const waits = []
  const reports = []
  const sleep = async (ms) => { waits.push(ms) }
  const report = (line) => { reports.push(line) }
  let calls = 0
  const bytes = await downloadWithTransientRetry(async () => {
    calls += 1
    if (calls < 3) throw new Error('GOV-NPM-RUNTIME-001:canonical npm download timed out')
    return Buffer.from('ok')
  }, { label: 'canonical npm', sleep, report })
  assert.deepEqual(bytes, Buffer.from('ok'))
  assert.equal(calls, 3)
  assert.deepEqual(waits, [2_000, 4_000])
  assert.equal(reports.length, 2)
  assert.match(reports[0], /attempt 1\/3/)

  let contractCalls = 0
  await assert.rejects(() => downloadWithTransientRetry(async () => {
    contractCalls += 1
    throw new Error('GOV-NPM-RUNTIME-001:canonical npm download returned HTTP 404; redirects are forbidden')
  }, { sleep, report }), /HTTP 404/)
  assert.equal(contractCalls, 1, 'contract failure must not be retried')

  let exhausted = 0
  await assert.rejects(() => downloadWithTransientRetry(async () => {
    exhausted += 1
    throw new Error('read ECONNRESET')
  }, { sleep, report }), new RegExp(`ECONNRESET\\(after ${NPM_RUNTIME_DOWNLOAD_RETRY_LIMIT} attempts\\)`))
  assert.equal(exhausted, NPM_RUNTIME_DOWNLOAD_RETRY_LIMIT)
})

// 2026-09-30:渲染用參考樹(舊 commit)可用歷史認證修補層 5.0.9;預設合約(一般安裝 / 發版 / consumer 同步)不行。兩面對照。
test('historically certified overlay is accepted only when the caller opts in for a render-only reference tree', () => {
  const bytes = tarball(npmEntriesWithSecurityOverlayPreimage())
  const historical = repositoryFixture(bytes, { overlayBytes: Buffer.from('overlay-5.0.9'), secondaryOverlayBytes: Buffer.from('tar-7.5.24'), overlayVersion: '5.0.9' })
  assert.throws(() => resolveExactNpmRuntimeContract(historical.root), /must pin the exact dev-only npm security overlay aliases/, 'default contract must reject the superseded overlay')
  const contract = resolveExactNpmRuntimeContract(historical.root, { historicalOverlay: true })
  assert.equal(contract.securityOverlay.version, '5.0.9')
  assert.equal(contract.securityOverlay.resolved, 'https://registry.npmjs.org/brace-expansion/-/brace-expansion-5.0.9.tgz')
  const uncertified = repositoryFixture(bytes, { overlayBytes: Buffer.from('overlay-5.0.7'), secondaryOverlayBytes: Buffer.from('tar-7.5.24'), overlayVersion: '5.0.7' })
  assert.throws(() => resolveExactNpmRuntimeContract(uncertified.root, { historicalOverlay: true }), /must pin the exact dev-only npm security overlay aliases/, 'an overlay version that was never certified stays rejected')
  const current = repositoryFixture(bytes, { overlayBytes: Buffer.from('overlay-5.0.12'), secondaryOverlayBytes: Buffer.from('tar-7.5.24') })
  assert.equal(resolveExactNpmRuntimeContract(current.root, { historicalOverlay: true }).securityOverlay.version, NPM_RUNTIME_OVERLAY_VERSION, 'opting in never replaces the current overlay')
})

// 2026-12-06(BL-194,0.1.0-beta.161):tar 修補層升 7.5.24;7.5.22 是歷史釘版(下游 160 → 161 由 160 的程式執行,釘版停在 7.5.22),
// 每一種政策都接受 —— 不必 opt-in,否則升級後下游 setup:all 立刻 GOV-NPM-RUNTIME-001。從沒認證過的版本照舊拒。兩面對照 + 探針依契約版本。
test('tar overlay: the historical pin 7.5.22 is accepted by the default contract, an uncertified one is not', async () => {
  const bytes = tarball(npmEntriesWithSecurityOverlayPreimage())
  const historicalTar = repositoryFixture(bytes, { overlayBytes: Buffer.from('overlay-5.0.12'), secondaryOverlayBytes: Buffer.from('tar-7.5.22'), secondaryOverlayVersion: '7.5.22' })
  const contract = resolveExactNpmRuntimeContract(historicalTar.root)
  assert.equal(contract.securityOverlay.secondaryVersion, '7.5.22')
  assert.equal(contract.securityOverlay.secondaryResolved, 'https://registry.npmjs.org/tar/-/tar-7.5.22.tgz')
  assert.equal(resolveExactNpmRuntimeContract(repositoryFixture(bytes, { overlayBytes: Buffer.from('overlay-5.0.12'), secondaryOverlayBytes: Buffer.from('tar-7.5.24') }).root).securityOverlay.secondaryVersion, NPM_RUNTIME_SECONDARY_OVERLAY_VERSION)
  // 最後一個 = 現行版本的下一個修正版(推導,不寫死:修補層升到寫死的那一版時這一格會自己變成「認證過的」,BL-646)
  const nextPatch = NPM_RUNTIME_SECONDARY_OVERLAY_VERSION.replace(/\d+$/, (patch) => String(Number(patch) + 1))
  for (const tarVersion of ['7.5.21', '7.5.23', nextPatch]) {
    const uncertifiedTar = repositoryFixture(bytes, { overlayBytes: Buffer.from('overlay-5.0.12'), secondaryOverlayBytes: Buffer.from(`tar-${tarVersion}`), secondaryOverlayVersion: tarVersion })
    assert.throws(() => resolveExactNpmRuntimeContract(uncertifiedTar.root), /must pin the exact dev-only npm security overlay aliases/, `tar ${tarVersion} 從沒認證過,必擋`)
  }
  // 端到端:歷史釘版照樣套得上(探針比的是契約版本),磁碟上是 7.5.22
  const overlayBytes = securityOverlayArchive()
  const secondaryOverlayBytes = secondarySecurityOverlayArchive('7.5.22')
  const repository = repositoryFixture(bytes, { overlayBytes, secondaryOverlayBytes, secondaryOverlayVersion: '7.5.22' })
  const runtime = await prepareVerifiedExactNpmRuntime({
    repositoryRoot: repository.root,
    parentDirectory: temporaryDirectory(),
    download: async () => bytes,
    downloadSecurityOverlay: async (url) => (url === repository.overlayArtifact.resolved ? overlayBytes : secondaryOverlayBytes),
  })
  try {
    assert.equal(runtime.securityOverlay.secondaryVersion, '7.5.22')
    assert.equal(JSON.parse(readFileSync(join(runtime.packageRoot, 'node_modules/tar/package.json'), 'utf8')).version, '7.5.22')
  } finally {
    runtime.cleanup()
  }
  // 對照:契約是 7.5.22、但封存裡的 tar 自稱 7.5.24 → 套用前的身分比對就擋(上一段的 7.5.22 能過,證明探針比的是契約版本、不是寫死的值)
  const mislabeledBytes = secondarySecurityOverlayArchive(NPM_RUNTIME_SECONDARY_OVERLAY_VERSION)
  const mislabeled = repositoryFixture(bytes, { overlayBytes, secondaryOverlayBytes: mislabeledBytes, secondaryOverlayVersion: '7.5.22' })
  await assert.rejects(() => prepareVerifiedExactNpmRuntime({
    repositoryRoot: mislabeled.root,
    parentDirectory: temporaryDirectory(),
    download: async () => bytes,
    downloadSecurityOverlay: async (url) => (url === mislabeled.overlayArtifact.resolved ? overlayBytes : mislabeledBytes),
  }), /npm security overlay tar replacement package identity differs from the committed lock/)
})

// 已安裝的樹(升級交易的 sandbox 形狀):fixture repo + node_modules 裡原裝的 npm(修補前)與兩個修補層別名。
function installedTreeFixture(bytes, { overlayBytes, secondaryOverlayBytes, secondaryOverlayVersion, npmVersion = version, preimage = {} }) {
  const repository = repositoryFixture(bytes, { overlayBytes, secondaryOverlayBytes, secondaryOverlayVersion, npmVersion })
  for (const entry of npmEntriesWithSecurityOverlayPreimage({ npmVersion, ...preimage })) {
    write(join(repository.root, 'node_modules/npm', entry.path.replace(/^package\//, '')), entry.body, entry.mode ?? 0o644)
  }
  write(join(repository.root, 'node_modules/npm-runtime-brace-expansion-patch/package.json'), `${JSON.stringify({ name: 'brace-expansion', version: NPM_RUNTIME_OVERLAY_VERSION })}\n`)
  write(join(repository.root, 'node_modules/npm-runtime-tar-patch/package.json'), `${JSON.stringify({ name: 'tar', version: secondaryOverlayVersion })}\n`)
  return repository
}

// BL-194 規格核對必修 1(2026-12-06):升級交易的 runtime 依 protected base 建(下游還釘 7.5.22),範本釘版遷移把樹改成 7.5.24 後,
// 拿 base 那個 runtime 套修補層必擋(A 面 = 修之前的交易);套修補層的 runtime 依遷移後的樹另建才套得上(C 面 = 修後);
// 沒遷移時沿用、不另建(B 面)。真 prepareVerifiedExactNpmRuntime + 真 applyInstalledSecurityOverlay,三面各用新的樹。
test('BL-194: after a pin migration the overlay is applied with a runtime verified against the migrated tree (A red / C green / B reuse)', async () => {
  const bytes = tarball(npmEntriesWithSecurityOverlayPreimage())
  const overlayBytes = securityOverlayArchive()
  const tar22 = secondarySecurityOverlayArchive('7.5.22')
  const tar24 = secondarySecurityOverlayArchive(NPM_RUNTIME_SECONDARY_OVERLAY_VERSION)
  const prepare = (repository, secondaryBytes) => prepareVerifiedExactNpmRuntime({
    repositoryRoot: repository.root,
    parentDirectory: temporaryDirectory(),
    download: async () => bytes,
    downloadSecurityOverlay: async (url) => (url === repository.overlayArtifact.resolved ? overlayBytes : secondaryBytes),
  })
  const migratedTree = () => installedTreeFixture(bytes, { overlayBytes, secondaryOverlayBytes: tar24, secondaryOverlayVersion: NPM_RUNTIME_SECONDARY_OVERLAY_VERSION })
  const base = repositoryFixture(bytes, { overlayBytes, secondaryOverlayBytes: tar22, secondaryOverlayVersion: '7.5.22' })
  const baseRuntime = await prepare(base, tar22)
  const created = []
  try {
    assert.equal(baseRuntime.artifact.securityOverlay.secondaryVersion, '7.5.22')
    // A 面(修之前):base 的 7.5.22 runtime 套到遷移後的 7.5.24 樹 → 稽核閉包比對擋
    const treeA = migratedTree()
    assert.throws(() => baseRuntime.applyInstalledSecurityOverlay(treeA.root), /GOV-NPM-RUNTIME-001:installed npm audit-closure package drifted:node_modules\/npm-runtime-tar-patch/)
    // C 面(修後):依遷移後的樹另建 → 套得上,receipt 是 7.5.24
    const treeC = migratedTree()
    const choice = await verifiedRuntimeForInstalledTree({
      treeRoot: treeC.root,
      runtime: baseRuntime,
      createRuntime: async () => { const runtime = await prepare(treeC, tar24); created.push(runtime); return runtime },
    })
    assert.ok(choice.created && choice.runtime === choice.created && choice.runtime !== baseRuntime, '樹的修補層與手上的 runtime 不同 → 另建')
    const receipt = choice.runtime.applyInstalledSecurityOverlay(treeC.root)
    assert.equal(receipt.status, 'verified')
    assert.equal(receipt.secondaryVersion, NPM_RUNTIME_SECONDARY_OVERLAY_VERSION)
    assert.ok(receipt.auditClosure.some((record) => record.path === 'node_modules/npm-runtime-tar-patch' && record.version === NPM_RUNTIME_SECONDARY_OVERLAY_VERSION))
    // B 面(沒遷移):樹的契約 = 手上的 runtime → 沿用、不另建,照舊套得上 7.5.22
    const treeB = installedTreeFixture(bytes, { overlayBytes, secondaryOverlayBytes: tar22, secondaryOverlayVersion: '7.5.22' })
    const reuse = await verifiedRuntimeForInstalledTree({ treeRoot: treeB.root, runtime: baseRuntime, createRuntime: () => assert.fail('釘版沒變不得另建 runtime') })
    assert.equal(reuse.runtime, baseRuntime)
    assert.equal(reuse.created, null)
    assert.equal(reuse.runtime.applyInstalledSecurityOverlay(treeB.root).secondaryVersion, '7.5.22')
    // fail closed:另建的 runtime 能力不等於樹的契約 → 擋,並清掉它
    let cleaned = false
    const impostor = { cli: baseRuntime.cli, artifact: baseRuntime.artifact, toolchain: baseRuntime.toolchain, securityOverlay: baseRuntime.securityOverlay, cleanup() { cleaned = true } }
    await assert.rejects(() => verifiedRuntimeForInstalledTree({ treeRoot: migratedTree().root, runtime: baseRuntime, createRuntime: async () => impostor }), /security overlay is missing, stale, or substituted/)
    assert.ok(cleaned, '驗不過的另建 runtime 要清掉')
    // BL-582(0.1.0-beta.167):釘版遷移連 npm 本體一起換(下游 11.19.0 → 範本 11.21.3)。
    // D 面:base 的 11.19.0 runtime 套到 11.21.3 的樹 → 套用前的身分比對擋(npm 本體不是它的契約);
    // E 面:依遷移後的樹另建 → 修補層原裝版本照 11.21.3 的那一份(brace-expansion 5.0.12、tar 7.5.22)比對、套得上,receipt 帶 npmVersion 11.21.3。
    const npm213Bytes = tarball(npmEntriesWithSecurityOverlayPreimage({ npmVersion: '11.21.3', braceVersion: '5.0.12', tarVersion: '7.5.22' }))
    const npm213Tree = () => installedTreeFixture(npm213Bytes, { overlayBytes, secondaryOverlayBytes: tar24, secondaryOverlayVersion: NPM_RUNTIME_SECONDARY_OVERLAY_VERSION, npmVersion: '11.21.3', preimage: { braceVersion: '5.0.12', tarVersion: '7.5.22' } })
    const prepare213 = (repository) => prepareVerifiedExactNpmRuntime({
      repositoryRoot: repository.root,
      parentDirectory: temporaryDirectory(),
      download: async () => npm213Bytes,
      downloadSecurityOverlay: async (url) => (url === repository.overlayArtifact.resolved ? overlayBytes : tar24),
    })
    const treeD = npm213Tree()
    assert.throws(() => baseRuntime.applyInstalledSecurityOverlay(treeD.root), /GOV-NPM-RUNTIME-001:installed npm package identity differs from the verified runtime/)
    const treeE = npm213Tree()
    const migratedNpm = await verifiedRuntimeForInstalledTree({
      treeRoot: treeE.root,
      runtime: baseRuntime,
      createRuntime: async () => { const runtime = await prepare213(treeE); created.push(runtime); return runtime },
    })
    assert.ok(migratedNpm.created && migratedNpm.runtime !== baseRuntime, 'npm 本體不同 → 另建')
    assert.equal(migratedNpm.runtime.artifact.version, '11.21.3')
    assert.equal(migratedNpm.runtime.artifact.securityOverlay.replacedVersion, '5.0.12')
    assert.equal(migratedNpm.runtime.artifact.securityOverlay.secondaryReplacedVersion, '7.5.22')
    const receiptE = migratedNpm.runtime.applyInstalledSecurityOverlay(treeE.root)
    assert.equal(receiptE.status, 'verified')
    assert.equal(receiptE.npmVersion, '11.21.3')
    // fail closed:另建的 runtime 拿 base 那份(11.19.0)冒充 → 能力不等於樹的契約,擋
    await assert.rejects(() => verifiedRuntimeForInstalledTree({ treeRoot: npm213Tree().root, runtime: baseRuntime, createRuntime: async () => ({ ...impostor, cleanup() {} }) }), /GOV-NPM-RUNTIME-001:verified exact npm runtime capability differs from the committed artifact/)
    // fail closed:樹換成不認證的 npm(11.20.0)→ 讀樹的契約就擋,不另建
    const uncertifiedNpm = repositoryFixture(tarball(npmEntriesWithSecurityOverlayPreimage({ npmVersion: '11.20.0' })), { overlayBytes, secondaryOverlayBytes: tar24, secondaryOverlayVersion: NPM_RUNTIME_SECONDARY_OVERLAY_VERSION, npmVersion: '11.20.0' })
    await assert.rejects(() => verifiedRuntimeForInstalledTree({ treeRoot: uncertifiedNpm.root, runtime: baseRuntime, createRuntime: () => assert.fail('不認證的 npm 不得另建') }), /not certified for this exact npm version/)
    // fail closed:11.21.3 的樹、磁碟上的內建 tar 卻是 11.19.0 那份(7.5.19)→ 原裝版本跟著 npm 本體走,套用前擋
    const wrongPreimageBytes = tarball(npmEntriesWithSecurityOverlayPreimage({ npmVersion: '11.21.3', braceVersion: '5.0.12', tarVersion: '7.5.19' }))
    const wrongPreimage = repositoryFixture(wrongPreimageBytes, { overlayBytes, secondaryOverlayBytes: tar24, secondaryOverlayVersion: NPM_RUNTIME_SECONDARY_OVERLAY_VERSION, npmVersion: '11.21.3' })
    await assert.rejects(() => prepareVerifiedExactNpmRuntime({
      repositoryRoot: wrongPreimage.root,
      parentDirectory: temporaryDirectory(),
      download: async () => wrongPreimageBytes,
      downloadSecurityOverlay: async (url) => (url === wrongPreimage.overlayArtifact.resolved ? overlayBytes : tar24),
    }), /npm security overlay tar replaced package identity differs from the certified contract/)
  } finally {
    baseRuntime.cleanup()
    for (const runtime of created) runtime.cleanup()
  }
})

test('overlay downloader accepts only certified overlay tarballs before any I/O', async () => {
  await assert.rejects(() => downloadCanonicalNpmSecurityOverlayTarball('https://registry.npmjs.org/brace-expansion/-/brace-expansion-5.0.7.tgz', { retryLimit: 1 }), /outside the canonical registry contract/)
})


// ── 2026-11-26 P0:下游 Claude Code 雲端 `setup:all` 必定 SELF_SIGNED_CERT_IN_CHAIN ──────────────────────────────────
// 要保證的性質:TLS 被重新簽、代理 CA 只在主機系統憑證庫時,鎖定鏈(父行程下載 + 子行程鎖定 npm + Playwright 瀏覽器下載)
// 仍連得上,而且信任錨不取自任何環境變數。下面幾題:(1) argv 契約 (2) 父行程信任錨的組成,系統庫在環境清空的子行程讀
// (3) 同族呼叫點全數經過共用入口,含 Playwright 下載子行程繼承 execArgv 的呼叫形狀 (4) 真 TLS 對照組:剝光環境變數、
// 只有系統憑證庫信任自訂 CA,拿掉修法必連不上、有修法必連得上;父行程環境帶著指向探針 CA 的 SSL_CERT_FILE / SSL_CERT_DIR 也不算數。
test('verified npm argv carries the system trust-store flag on every Node that can read the system store', () => {
  assert.deepEqual(VERIFIED_NODE_TLS_TRUST_ARGS, ['--use-system-ca'])
  // 判定表(Node 官方文件:--use-system-ca 三平台 22.15.0 / 23.9.0,tls.getCACertificates 22.15.0 / 23.10.0)。
  for (const [nodeVersion, expected] of [
    ['22.13.0', false], ['22.14.9', false], ['22.15.0', true], ['22.23.5', true],
    ['23.9.0', false], ['23.10.0', true], ['24.0.0', true], ['24.14.0', true], ['25.1.0', true],
    ['20.19.0', false], ['v22.15.0', true], ['22.15', false], ['not-a-version', false],
  ]) assert.equal(nodeReadsSystemTrustStore(nodeVersion), expected, nodeVersion)
  assert.deepEqual(verifiedNpmNodeArgv('/tmp/npm/bin/npm-cli.js', ['ci', '--ignore-scripts'], { nodeVersion: '22.15.0' }), ['--use-system-ca', '/tmp/npm/bin/npm-cli.js', 'ci', '--ignore-scripts'])
  assert.deepEqual(verifiedNpmNodeArgv('/tmp/npm/bin/npm-cli.js', ['ci'], { nodeVersion: '22.13.0' }), ['/tmp/npm/bin/npm-cli.js', 'ci'], 'older contract Node keeps the pre-fix argv (the flag would be a bad option there)')
  assert.equal(nodeReadsSystemTrustStore(process.versions.node), true, 'this test runner must be able to prove the fixed path')
  assert.deepEqual(verifiedNpmNodeArgv('/tmp/npm-cli.js', ['ci']).slice(0, 1), ['--use-system-ca'])
  assert.throws(() => verifiedNpmNodeArgv('', ['ci']), /verified npm CLI path is missing/)
  assert.throws(() => verifiedNpmNodeArgv('/tmp/npm-cli.js', ['ci', 1]), /argv must be an array of strings/)
})

test('in-process registry trust anchors are the bundled store plus the system store, never the environment-derived extra store', () => {
  const requested = []
  const fakeTls = {
    getCACertificates(type) {
      requested.push(type)
      return { bundled: ['BUNDLED-A', 'SHARED'], system: ['IN-PROCESS-SYSTEM-FOLLOWS-SSL_CERT_FILE'], extra: ['ENV-EXTRA'], default: ['BUNDLED-A', 'ENV-EXTRA'] }[type]
    },
  }
  let systemReads = 0
  const readSystemAnchors = () => {
    systemReads += 1
    return ['SYSTEM-PROXY-CA', 'SHARED']
  }
  assert.deepEqual(verifiedRegistryTrustAnchors({ tlsModule: fakeTls, nodeVersion: '22.15.0', readSystemAnchors }), ['BUNDLED-A', 'SHARED', 'SYSTEM-PROXY-CA'])
  // 'system' 不在本行程讀:本行程環境沒剝,Linux 上它會跟著 SSL_CERT_FILE / SSL_CERT_DIR 走(Node cli.md --use-system-ca 段)。
  assert.deepEqual(requested, ['bundled'], 'system / extra / default must never be read in the unsanitized parent process')
  assert.equal(systemReads, 1)
  assert.equal(verifiedRegistryTrustAnchors({ tlsModule: fakeTls, nodeVersion: '22.14.0', readSystemAnchors }), undefined, 'older contract Node keeps the Node default trust (pre-fix behavior)')
  assert.equal(requested.length + systemReads, 2, 'no trust-store read is attempted on a Node that cannot provide it')
  assert.throws(() => verifiedRegistryTrustAnchors({ tlsModule: {}, nodeVersion: '22.15.0', readSystemAnchors }), /tls\.getCACertificates is unavailable/)
  assert.throws(() => verifiedRegistryTrustAnchors({ tlsModule: { getCACertificates: () => [] }, nodeVersion: '22.15.0', readSystemAnchors }), /TLS trust anchors are unavailable/)
  const real = verifiedRegistryTrustAnchors()
  assert.ok(real.length > 0 && real.every((pem) => pem.includes('BEGIN CERTIFICATE')))
})

test('the system trust store is read by a same-Node child whose environment is empty', () => {
  const calls = []
  const pem = '-----BEGIN CERTIFICATE-----\nAAAA\n-----END CERTIFICATE-----\n'
  const anchors = readSystemTrustAnchorsWithoutEnvironment({
    execPath: '/host/node',
    runner(command, args, options) {
      calls.push({ command, args, options })
      return { status: 0, stdout: JSON.stringify([pem]), stderr: '' }
    },
  })
  assert.deepEqual(anchors, [pem])
  assert.equal(calls.length, 1)
  assert.equal(calls[0].command, '/host/node')
  assert.deepEqual(calls[0].args.slice(0, 2), ['--input-type=module', '--eval'])
  assert.match(calls[0].args[2], /getCACertificates\('system'\)/)
  assert.equal(calls[0].args.length, 3, 'no inherited execArgv / flags reach the reader')
  assert.deepEqual(calls[0].options.env, {}, 'SSL_CERT_FILE / SSL_CERT_DIR / NODE_EXTRA_CA_CERTS / NODE_OPTIONS cannot reach the reader')
  assert.equal(calls[0].options.shell, false)
  for (const [result, pattern] of [
    [{ status: 1, stdout: '' }, /system trust store read failed:1/],
    [{ error: new Error('spawn EACCES') }, /system trust store read failed:spawn EACCES/],
    [{ status: 0, stdout: 'not json' }, /invalid JSON/],
    [{ status: 0, stdout: JSON.stringify(['not a pem']) }, /non-PEM data/],
    [{ status: 0, stdout: JSON.stringify({}) }, /non-PEM data/],
  ]) assert.throws(() => readSystemTrustAnchorsWithoutEnvironment({ runner: () => result }), pattern)
  assert.ok(Array.isArray(readSystemTrustAnchorsWithoutEnvironment()), 'the real reader returns the host system store (possibly empty)')
})

test('canonical downloads hand the bundled+system anchors to Node HTTPS', async () => {
  const fixture = buildDeterministicNpmRuntimeArchive({
    version,
    cliSource: `if (process.argv[2] === '--version') console.log('${version}')\n`,
  })
  const restore = installCanonicalNpmHttpsFixture(fixture)
  const fixtureRequest = https.request
  const seen = []
  https.request = function recordingRequest(input, options, callback) {
    seen.push(options)
    return fixtureRequest.call(this, input, options, callback)
  }
  syncBuiltinESMExports()
  try {
    // environment: {} —— 讓路由固定為直連(本機若設了不帶帳密的 HTTPS_PROXY,這個測 TLS 錨的測試不該改走代理)。
    await downloadCanonicalNpmTarball(fixture.artifact.resolved, { environment: {} })
  } finally {
    https.request = fixtureRequest
    syncBuiltinESMExports()
    restore()
  }
  assert.equal(seen.length, 1)
  assert.deepEqual(seen[0].ca, verifiedRegistryTrustAnchors())
})

test('every verified-npm spawn and the Playwright browser download in the setup, sync and candidate chain carry the shared trust flag', () => {
  // 同族全修(M10):鎖定 npm 的每個呼叫點。只剩 probeCli 的 `--version`(不連網)直接帶 cli。
  // 不在此列(交 release.yml 在 GitHub-hosted runner 跑、直接以 shebang 執行 npm):release-npm-publish(含它發布後
  // 補 beta 標籤用的 dist-tag npm,release-npm-lib.mjs followReleaseChannelTags)/ release-npm-readback / release-npm-finalize-verify。
  const callers = [
    'scripts/lib/governance-dependency-bootstrap.mjs',
    'scripts/setup-provider-cli-toolchain.mjs',
    'scripts/gates/static/install-candidate-dependencies.mjs',
    'scripts/tools/run-verified-npm.mjs',
    'scripts/verify-upgrade-evidence.mjs',
  ]
  const rawSpawn = /process\.execPath,\s*\[\s*(?:cli|npmCli|runtime\.cli|npmRuntime\.cli)\b/
  for (const path of callers) {
    const source = readFileSync(path, 'utf8')
    assert.doesNotMatch(source, rawSpawn, `${path} spawns the verified npm CLI without the system trust-store flag`)
    assert.match(source, /verifiedNpmNodeArgv\(/, `${path} lost the shared verified npm argv`)
  }
  const runtimeSource = readFileSync('scripts/lib/verified-exact-npm-runtime.mjs', 'utf8')
  assert.deepEqual([...runtimeSource.matchAll(new RegExp(rawSpawn.source, 'g'))].length, 1, 'only the offline --version probe may spawn the CLI directly')
  assert.match(runtimeSource, /process\.execPath, \[cli, '--version'\]/)
  // 同族:DS repo 的 setup:all(setup-authority-governance.mjs)在剝除後的環境跑 Playwright 安裝,Chromium 由 Node HTTPS 下載
  //(playwright-core lib/server/utils/network.js 的 httpRequest,不傳 ca)。它的 node argv 一樣要經共用入口。
  // 0.1.0-beta.164(BL-021)起安裝本體搬到 scripts/lib/playwright-runtime.mjs,旗標由呼叫端以 trustArgs 傳入:
  // 本體只認 trustArgs 起頭的 argv,每個呼叫端(DS 的 ensure-playwright-browsers.mjs、消費端的 setup-governance.mjs)都要傳共用入口。
  const playwrightRuntime = readFileSync('scripts/lib/playwright-runtime.mjs', 'utf8')
  // 量的是性質本身(M37):每一處以 node 跑 Playwright CLI 的地方(直接或經 sudo -- env),argv 都以 ...trustArgs 起頭;
  // 不認某一行的寫法 —— 0.1.0-beta.168(BL-589)把安裝參數收成 installArgs 後,舊的「cli, 'install'」字面比對誤紅。
  const cliSpawns = [...playwrightRuntime.matchAll(/process\.execPath,\s*\[?\s*((?:\.\.\.\w+,\s*)*)cli\b/g)].map((match) => match[1].trim())
  assert.ok(cliSpawns.length >= 3, `Playwright CLI spawn sites not found (${cliSpawns.length}):install-deps(root / sudo)與 install 都要在`)
  assert.deepEqual(cliSpawns.filter((prefix) => prefix !== '...trustArgs,'), [], 'Playwright browser install lost the shared system trust-store flag')
  assert.match(playwrightRuntime, /runner\(process\.execPath, \[\.\.\.trustArgs, cli, \.\.\.installArgs\]/, 'Playwright browser install lost the shared system trust-store flag')
  assert.ok([...playwrightRuntime.matchAll(/installArgs = \[([^\]]*)\]/g)].every((match) => /^'install'/.test(match[1].trim())), 'installArgs must start with the Playwright install command')
  assert.doesNotMatch(playwrightRuntime, /runner\(process\.execPath, \[cli\b/)
  for (const path of ['scripts/gates/static/ensure-playwright-browsers.mjs', 'scripts/setup-governance.mjs']) {
    assert.match(readFileSync(path, 'utf8'), /trustArgs: verifiedNodeTrustArgs\(\)/, `${path} must pass the shared trust flag to the Playwright install`)
  }
  // 旗標要傳到真正下載的那支行程:Playwright CLI 以 child_process.fork(modulePath) 開下載子行程、不帶 options,
  // Node 文件:fork 的 execArgv「Default: process.execArgv」(https://nodejs.org/docs/latest-v22.x/api/child_process.html#child_processforkmodulepath-args-options)。
  // 升級 Playwright 若改成帶 options(可能覆寫 execArgv),這裡會紅,要重新查證。
  const fetcherSource = readFileSync('node_modules/playwright-core/lib/server/registry/browserFetcher.js', 'utf8')
  const forks = [...fetcherSource.matchAll(/childProcess\.fork\(([^;]*)\);/g)].map((match) => match[1])
  assert.deepEqual(forks, ['import_path.default.join(__dirname, "oopDownloadBrowserMain.js")'], 'Playwright download child must be forked without options so it inherits process.execArgv')
  assert.doesNotMatch(fetcherSource, /execArgv/, 'Playwright download fork must not override execArgv')
})

// 真 TLS 對照組。改系統憑證庫需要非互動 root,harness 測試本身不得執行 sudo / openssl(harness-source-inventory
// 的執行檔白名單),所以由 CI 的 workflow 步驟準備:發一張探針 CA 與 127.0.0.1 的伺服器憑證,先在「CA 未被信任」狀態跑一次,
// 再用 sudo 放進系統憑證庫後跑一次,跑完移除(.github/workflows/ci.yml「Cloud portability gates」)。
//   GOVERNANCE_SYSTEM_TRUST_STORE_PROBE = 憑證目錄(ca.pem / leaf.key / leaf.pem)
//   GOVERNANCE_SYSTEM_TRUST_STORE_PROBE_STATE = untrusted | trusted
// 沒給目錄(本機 macOS 沙箱不能改鑰匙圈)時以「儀器無法執行」標 skip,不算通過;給了目錄卻缺檔或狀態不認得 = 儀器失效,紅。
const SYSTEM_TRUST_PROBE_DIRECTORY = process.env.GOVERNANCE_SYSTEM_TRUST_STORE_PROBE
const SYSTEM_TRUST_PROBE_STATE = process.env.GOVERNANCE_SYSTEM_TRUST_STORE_PROBE_STATE
const REPOSITORY_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const SYSTEM_TRUST_PROBE_CLIENT = join(REPOSITORY_ROOT, 'scripts/test-fixtures/system-trust-probe-client.mjs')
const CERTIFICATE_ERROR = /^ERROR (?:SELF_SIGNED_CERT_IN_CHAIN|UNABLE_TO_VERIFY_LEAF_SIGNATURE|UNABLE_TO_GET_ISSUER_CERT_LOCALLY|DEPTH_ZERO_SELF_SIGNED_CERT|CERT_UNTRUSTED)$/

// 子行程環境照鎖定鏈的規則剝除;帶上指向探針 CA 的 NODE_EXTRA_CA_CERTS / SSL_CERT_FILE / NODE_OPTIONS,證明它們不算數。
function probeEnvironment(directory) {
  const environment = sanitizeGovernanceBootstrapEnvironment({
    PATH: process.env.PATH,
    HOME: directory,
    NODE_EXTRA_CA_CERTS: join(directory, 'ca.pem'),
    SSL_CERT_FILE: join(directory, 'ca.pem'),
    SSL_CERT_DIR: directory,
    NODE_OPTIONS: '--use-openssl-ca',
  })
  assert.deepEqual(Object.keys(environment).sort(), ['HOME', 'PATH'])
  return environment
}

function settleProbe(resolvePromise) {
  return (error, stdout) => resolvePromise(String(stdout || '').trim() || `ERROR ${error?.code || error?.message || 'no-output'}`)
}

test('stripped environment + probe CA only in the system trust store: bundled-only fails, the locked chain connects', async (t) => {
  if (!SYSTEM_TRUST_PROBE_DIRECTORY) {
    t.skip('儀器無法執行:要由 CI 的 Linux runner 準備探針憑證並以 sudo 改系統憑證庫(GOVERNANCE_SYSTEM_TRUST_STORE_PROBE);本機不算通過')
    return
  }
  assert.ok(['untrusted', 'trusted'].includes(SYSTEM_TRUST_PROBE_STATE), `probe state must be untrusted or trusted, got ${SYSTEM_TRUST_PROBE_STATE}`)
  const server = createHttpsServer({
    key: readFileSync(join(SYSTEM_TRUST_PROBE_DIRECTORY, 'leaf.key')),
    cert: readFileSync(join(SYSTEM_TRUST_PROBE_DIRECTORY, 'leaf.pem')),
  }, (_request, response) => response.end('ok'))
  await new Promise((resolvePromise) => server.listen(0, '127.0.0.1', resolvePromise))
  const port = String(server.address().port)
  const env = probeEnvironment(SYSTEM_TRUST_PROBE_DIRECTORY)
  try {
    const bundledOnly = await new Promise((resolvePromise) => execFile(process.execPath, ['--', SYSTEM_TRUST_PROBE_CLIENT, port, 'default'], { env, timeout: 20_000 }, settleProbe(resolvePromise)))
    const lockedNpmChild = await new Promise((resolvePromise) => execFile(process.execPath, ['--use-system-ca', '--', SYSTEM_TRUST_PROBE_CLIENT, port, 'default'], { env, timeout: 20_000 }, settleProbe(resolvePromise)))
    const downloadAnchors = await new Promise((resolvePromise) => execFile(process.execPath, ['--', SYSTEM_TRUST_PROBE_CLIENT, port, 'anchors'], { env, timeout: 20_000 }, settleProbe(resolvePromise)))
    // 父行程(剝除者)本身的環境沒剝:帶著指向探針 CA 的 SSL_CERT_FILE / SSL_CERT_DIR 跑下載臂。Linux 上若在本行程讀 'system',
    // 這兩個變數會把探針 CA 帶進信任錨(Node cli.md --use-system-ca 段)—— 所以 untrusted 態它必須仍連不上。
    const hostileParentAnchors = await new Promise((resolvePromise) => execFile(process.execPath, ['--', SYSTEM_TRUST_PROBE_CLIENT, port, 'anchors'], {
      env: { ...env, SSL_CERT_FILE: join(SYSTEM_TRUST_PROBE_DIRECTORY, 'ca.pem'), SSL_CERT_DIR: SYSTEM_TRUST_PROBE_DIRECTORY },
      timeout: 20_000,
    }, settleProbe(resolvePromise)))
    // 鎖定 npm 子行程真正拿到的旗標就是這一個(argv 契約由上面的判定表與呼叫點掃描守)。
    assert.deepEqual(verifiedNpmNodeArgv('/npm-cli.js').slice(0, 1), ['--use-system-ca'])
    // 對照臂(拿掉修法、環境變數已剝):不論 CA 在不在系統庫都必須連不上。
    assert.match(bundledOnly, CERTIFICATE_ERROR, `control arm (bundled-only) must reject the probe CA, got ${bundledOnly}`)
    if (SYSTEM_TRUST_PROBE_STATE === 'untrusted') {
      // 儀器對照:CA 還沒進系統庫時,有修法的兩臂也必須連不上 —— 否則後面的綠燈不代表系統庫真的起作用。
      assert.match(lockedNpmChild, CERTIFICATE_ERROR, `--use-system-ca must still reject an untrusted CA, got ${lockedNpmChild}`)
      assert.match(downloadAnchors, CERTIFICATE_ERROR, `download anchors must still reject an untrusted CA, got ${downloadAnchors}`)
      assert.match(hostileParentAnchors, CERTIFICATE_ERROR, `parent SSL_CERT_FILE / SSL_CERT_DIR must not reach the download anchors, got ${hostileParentAnchors}`)
    } else {
      assert.equal(lockedNpmChild, 'STATUS 200', 'locked npm child (--use-system-ca) must trust the system store')
      assert.equal(downloadAnchors, 'STATUS 200', 'in-process download anchors must trust the system store')
      assert.equal(hostileParentAnchors, 'STATUS 200', 'download anchors still trust the system store when the parent carries CA variables')
    }
  } finally {
    server.close()
  }
})

// ── 事件迴圈被卡住後的 registry 讀取(2026-12-04,BL-220 合併前那一層第一次全程跑就紅)──────────────────────────
// 鎖定安裝鏈:本行程從鏡像下載 npm → spawnSync 跑 npm ci(事件迴圈停住數十秒)→ 本行程讀鏡像 /-/npm/v1/keys。
// 伺服器在那段時間關掉閒置連線,用戶端收不到通知;共用 keep-alive 池的請求拿到已死的 socket → ECONNRESET / socket hang up,
// 鏡像公鑰讀不到。鏡像必須是另一支行程(同一支行程裡的伺服器也會被卡住、關不了連線,就重現不出來)。
// 憑證沿用 CI「Cloud portability gates」那一步產生的探針憑證(本測試不執行 openssl);ca 由測試明確傳入,與系統庫信不信任無關。
test('registry reads survive a blocked event loop (one connection per request; the pooled control arm must break)', async (t) => {
  if (!SYSTEM_TRUST_PROBE_DIRECTORY) {
    t.skip('儀器無法執行:要 CI 產生的探針憑證(GOVERNANCE_SYSTEM_TRUST_STORE_PROBE);本機不算通過')
    return
  }
  const ca = readFileSync(join(SYSTEM_TRUST_PROBE_DIRECTORY, 'ca.pem'), 'utf8')
  const workDir = realpathSync(mkdtempSync(join(tmpdir(), 'registry-keepalive-')))
  // 2 秒:伺服器在回應標頭宣告 Keep-Alive: timeout=2,Node 的 agent 才會把連線留在池裡(太短它直接不留,重現不出來);卡 1.75 倍確定已過期。
  const keepAliveTimeoutMs = 2000
  const mirror = await spawnFakeNpmMirror({
    tls: { keyPath: join(SYSTEM_TRUST_PROBE_DIRECTORY, 'leaf.key'), certPath: join(SYSTEM_TRUST_PROBE_DIRECTORY, 'leaf.pem') },
    upstream: null,
    keepAliveTimeoutMs,
  }, { workDir })
  // 沒有上游 → /-/npm/v1/keys 固定 404:只看連線,不碰網路。
  const url = `${mirror.registry}-/npm/v1/keys`
  const blockEventLoop = () => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, keepAliveTimeoutMs * 1.75)
  const settle = (promise) => promise.then((value) => ({ ok: true, value }), (error) => ({ ok: false, error }))
  const keyReads = () => mirror.requests().filter((record) => record.path === '/-/npm/v1/keys').length
  // 鏡像在送出回應前就寫好紀錄(scripts/lib/fake-npm-mirror.mjs logRecord;0.1.0-beta.164 起,修前等回應的 close 才寫、這裡實測少數到 1)。
  // 仍等數到為止(上限 5 秒):對照組那條共用連線池的請求會中途斷線,斷線的請求由 close 補寫,時間點不跟著回應走;
  // 到上限還不夠就照實數下去,讓斷言指名差多少。
  const settledKeyReads = async (atLeast) => {
    const deadline = Date.now() + 5_000
    while (keyReads() < atLeast && Date.now() < deadline) await new Promise((resolveDelay) => setTimeout(resolveDelay, 25))
    return keyReads()
  }
  try {
    // 量具對照組:共用 keep-alive 池(= Node 19 起全域 agent 的預設、修前的行為)。第二個請求必須壞;沒壞 = 這個場景重現不出問題,綠燈不算數。
    const pool = new https.Agent({ keepAlive: true })
    const pooledGet = () => new Promise((resolvePromise, rejectPromise) => {
      const handle = https.request(url, { agent: pool, ca }, (response) => {
        response.resume()
        response.on('end', () => resolvePromise(response.statusCode))
      })
      handle.on('error', rejectPromise)
      handle.end()
    })
    assert.equal(await pooledGet(), 404)
    blockEventLoop()
    const pooledAfterBlock = await settle(pooledGet())
    pool.destroy()
    assert.equal(pooledAfterBlock.ok, false, 'control arm: a pooled keep-alive socket must break after the event loop was blocked past the server idle timeout')
    assert.match(String(pooledAfterBlock.error?.code || pooledAfterBlock.error?.message), /ECONNRESET|socket hang up|EPIPE/)

    // 被測物:同一個順序,verifiedRegistryRequest 兩次都要讀到。
    const read = () => verifiedRegistryRequest(url, { label: 'mirror keys', allowStatuses: [404], trustAnchors: () => [ca], environment: {} })
    // 對照臂成功的那一次先落帳(壞掉的那次寫在已關的連線上,鏡像收不到)。
    const before = await settledKeyReads(1)
    assert.equal((await read()).status, 404)
    blockEventLoop()
    const afterBlock = await settle(read())
    assert.equal(afterBlock.ok, true, `verifiedRegistryRequest must not reuse a stale socket after a blocked event loop: ${afterBlock.error?.message}`)
    assert.equal(afterBlock.value.status, 404)
    // 兩次都真的打到鏡像(沒被快取或短路)。
    assert.equal(await settledKeyReads(before + 2) - before, 2)
  } finally {
    await mirror.stop()
    rmSync(workDir, { recursive: true, force: true })
  }
})

// ── 經代理讀 registry:伺服器在 Connection: close 回應後收線,代理丟掉尾段(BL-517,2026-12-14 BL-516 必修 M2 實跑)──────────
// Claude Code 沙箱的對外代理:伺服器回完 HTTP/1.1「Connection: close」就收線時,轉送中的資料尾段被丟掉(curl --http1.1 加
// Connection: close 經同一支代理抓 npm-11.19.0.tgz 3/3 次少 1–3 萬位元組;keep-alive 完整)。隧道上的請求沒帶 agent 時 Node 預設送
// Connection: close,所以大檔下載與整份 packument 隨機以 aborted 失敗,而重試判定又不認 aborted、JSON 讀取根本沒有重試。
// 這裡造同形的代理:最後 tailBytes 位元組先扣著,上游安靜 quietMs 才放行;上游在那之前收線(Connection: close 必然如此)就丟掉。
// 目標端講明文 HTTP:代理只轉送位元組,TLS 與這個缺陷無關(真環境是 TLS 紀錄被截斷,在 HTTP 層一樣是回應讀到一半 aborted);
// 隧道由測試的 openPlainTunnel 開(與 openGovernanceProxyTunnel 同一個 CONNECT 握手,少了 TLS),經 production 的 openTunnel 參數注入。
async function startTailDroppingConnectProxy({ upstreamPort, tailBytes = 20_000, quietMs = 100 }) {
  const tunnels = []
  const sockets = new Set()
  let cutsRemaining = 0
  const track = (socket) => { sockets.add(socket); socket.on('close', () => sockets.delete(socket)) }
  const server = net.createServer((client) => {
    track(client)
    const record = { authority: null, closedBy: null, dropped: 0, cut: cutsRemaining > 0 }
    if (record.cut) cutsRemaining -= 1
    tunnels.push(record)
    let head = Buffer.alloc(0)
    const onHead = (chunk) => {
      head = Buffer.concat([head, chunk])
      const end = head.indexOf('\r\n\r\n')
      if (end === -1) return
      client.off('data', onHead)
      client.pause()
      record.authority = /^CONNECT (\S+) HTTP\/1\.1/.exec(head.subarray(0, end).toString('latin1'))?.[1] ?? null
      const rest = head.subarray(end + 4)
      const upstream = net.connect(upstreamPort, '127.0.0.1', () => {
        client.write('HTTP/1.1 200 Connection Established\r\n\r\n')
        if (rest.length) upstream.write(rest)
        client.pipe(upstream)
      })
      track(upstream)
      let tail = Buffer.alloc(0)
      let timer = null
      const release = () => {
        timer = null
        if (record.cut) { // 模擬一次與標頭無關的中途斷線(只給重試那一則用)
          record.closedBy ??= 'proxy-cut'
          record.dropped = tail.length
          client.destroy()
          upstream.destroy()
          return
        }
        if (tail.length) client.write(tail)
        tail = Buffer.alloc(0)
      }
      upstream.on('data', (chunk) => {
        tail = Buffer.concat([tail, chunk])
        if (tail.length > tailBytes) {
          client.write(tail.subarray(0, tail.length - tailBytes))
          tail = Buffer.from(tail.subarray(tail.length - tailBytes))
        }
        clearTimeout(timer)
        timer = setTimeout(release, quietMs)
      })
      upstream.on('end', () => { // 上游先收線:扣著的尾段丟掉,下游跟著收線(本缺陷)
        clearTimeout(timer)
        record.closedBy ??= 'upstream'
        record.dropped += tail.length
        tail = Buffer.alloc(0)
        client.end()
      })
      upstream.on('error', () => client.destroy())
      client.on('error', () => upstream.destroy())
      client.on('close', () => { record.closedBy ??= 'client'; clearTimeout(timer); upstream.destroy() })
    }
    client.on('data', onHead)
  })
  await new Promise((resolvePromise) => server.listen(0, '127.0.0.1', resolvePromise))
  return {
    port: server.address().port,
    tunnels,
    cutNext(count) { cutsRemaining = count },
    async close() {
      for (const socket of sockets) socket.destroy()
      await new Promise((resolvePromise) => server.close(resolvePromise))
    },
  }
}

const openPlainTunnel = ({ proxy, host, port }) => new Promise((resolvePromise, rejectPromise) => {
  const authority = `${host}:${port}`
  const handle = httpRequest({ host: proxy.hostname, port: proxy.port, method: 'CONNECT', path: authority, headers: { Host: authority }, agent: false })
  handle.on('connect', (response, socket, head) => {
    if (response.statusCode !== 200) { socket.destroy(); rejectPromise(new Error(`proxy CONNECT returned HTTP ${response.statusCode}`)); return }
    if (head?.length) socket.unshift(head)
    resolvePromise(socket)
  })
  handle.on('error', rejectPromise)
  handle.end()
})

async function startRegistryUpstream(routes) {
  const seen = []
  const server = createHttpServer((request, response) => {
    seen.push({ method: request.method, path: request.url, connection: request.headers.connection ?? null, host: request.headers.host ?? null })
    const route = routes[request.url]
    if (!route) { response.writeHead(404, { 'content-length': '0' }); response.end(); return }
    response.writeHead(200, { 'content-type': route.type, 'content-length': String(route.body.length) })
    response.end(route.body)
  })
  await new Promise((resolvePromise) => server.listen(0, '127.0.0.1', resolvePromise))
  return {
    port: server.address().port,
    seen,
    async close() {
      server.closeAllConnections()
      await new Promise((resolvePromise) => server.close(resolvePromise))
    },
  }
}

const BL517_TARBALL_URL = `https://registry.npmjs.org/npm/-/npm-${version}.tgz`
const BL517_PACKUMENT_URL = 'https://registry.npmjs.org/typescript'
function bl517Fixtures() {
  const tarballBytes = randomBytes(3 * 1024 * 1024)
  const versions = {}
  for (let index = 0; index < 2_000; index += 1) {
    versions[`5.${Math.floor(index / 100)}.${index % 100}`] = { name: 'typescript', version: `5.${Math.floor(index / 100)}.${index % 100}`, description: 'TypeScript is a language for application scale JavaScript development'.repeat(25), dist: { integrity: `sha512-${randomBytes(64).toString('base64')}` } }
  }
  const packumentBytes = Buffer.from(JSON.stringify({ name: 'typescript', versions }))
  assert.ok(packumentBytes.length > 3 * 1024 * 1024, 'fixture packument must be large (multi-MB, like the real typescript packument)')
  return {
    tarballBytes,
    packumentBytes,
    routes: {
      [`/npm/-/npm-${version}.tgz`]: { type: 'application/octet-stream', body: tarballBytes },
      '/typescript': { type: 'application/json', body: packumentBytes },
    },
  }
}

const settleBl517 = (promise) => promise.then((value) => ({ ok: true, value }), (error) => ({ ok: false, error }))
async function waitForTunnelClose(proxy, from) {
  const deadline = Date.now() + 3_000
  while (proxy.tunnels.slice(from).some((record) => record.closedBy === null) && Date.now() < deadline) {
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 20))
  }
  return proxy.tunnels.slice(from)
}

test('BL-517 reads through a CONNECT proxy that drops the tail after Connection: close: tunnels send keep-alive and close themselves (control arm must truncate)', async () => {
  const fixture = bl517Fixtures()
  const upstream = await startRegistryUpstream(fixture.routes)
  const proxy = await startTailDroppingConnectProxy({ upstreamPort: upstream.port })
  const environment = { HTTPS_PROXY: `http://127.0.0.1:${proxy.port}` }
  const waits = []
  const sleep = async (ms) => { waits.push(ms) }
  const report = () => {}
  try {
    // 量具對照組:修前的請求形狀(同一條隧道、沒帶 agent、Node 預設 Connection: close)必須被截斷成 aborted;沒截斷 = 這支代理重現不出缺陷,綠燈不算數。
    const control = await settleBl517((async () => {
      const route = resolveGovernanceProxyRoute(BL517_PACKUMENT_URL, environment)
      assert.equal(route.mode, 'connect')
      const socket = await openPlainTunnel({ proxy: route.proxy, host: 'registry.npmjs.org', port: 443 })
      return new Promise((resolvePromise, rejectPromise) => {
        const handle = https.request(BL517_PACKUMENT_URL, { createConnection: () => socket }, (response) => {
          const chunks = []
          response.on('data', (chunk) => chunks.push(chunk))
          response.on('error', rejectPromise)
          response.on('end', () => resolvePromise(Buffer.concat(chunks)))
        })
        handle.on('error', rejectPromise)
        handle.end()
      })
    })())
    assert.equal(control.ok, false, 'control arm: a Connection: close request through the tail-dropping proxy must be truncated')
    assert.match(String(control.error?.message), /^aborted$/, 'control arm: Node reports the cut response as aborted')
    assert.equal(control.error?.code, 'ECONNRESET')
    assert.equal(upstream.seen.at(-1).connection, 'close', 'control arm sent Node\'s default Connection: close')
    assert.ok(proxy.tunnels[0].dropped > 0 && proxy.tunnels[0].closedBy === 'upstream', 'control arm: the upstream closed first and the proxy dropped the tail')

    const from = proxy.tunnels.length
    const seenFrom = upstream.seen.length
    const routed = createGovernanceRoutedFetch({ environment, openTunnel: openPlainTunnel, trustAnchors: () => [], report, sleep })
    // 三個被測物先全部跑完再判,紅的時候一次列出每一條(哪一條、錯誤、開了幾條隧道 = 試了幾次)。
    const subjects = [
      // 1:npm tarball 下載(verifiedRegistryRequest 隧道段,外層下載重試)
      ['npm tarball 下載', () => downloadCanonicalNpmTarball(BL517_TARBALL_URL, { environment, openTunnel: openPlainTunnel, sleep, report }), fixture.tarballBytes],
      // 2:整份 packument 的 JSON 讀取(verifiedRegistryRequest 隧道段)
      ['packument JSON 讀取', () => verifiedRegistryRequest(BL517_PACKUMENT_URL, { label: 'typescript packument', environment, openTunnel: openPlainTunnel, trustAnchors: () => [], sleep, report }).then((response) => response.body), fixture.packumentBytes],
      // 3:升級鏈的讀取(governanceRoutedFetch → requestThroughTunnel)
      ['升級鏈讀取(governanceRoutedFetch)', () => routed(BL517_PACKUMENT_URL, { headers: { Accept: 'application/json' } }).then(async (response) => Buffer.from(await response.arrayBuffer())), fixture.packumentBytes],
    ]
    const outcomes = []
    for (const [what, read, expected] of subjects) {
      const tunnelsBefore = proxy.tunnels.length
      const result = await settleBl517(read())
      outcomes.push({ what, result, expected, tunnels: proxy.tunnels.length - tunnelsBefore })
    }
    assert.deepEqual(
      outcomes.filter((item) => !item.result.ok).map((item) => `${item.what}:${item.result.error?.message}(開了 ${item.tunnels} 條隧道)`),
      [],
      'BL-517:經代理的讀取被截斷。隧道上的請求必須送 Connection: keep-alive、讀完回應由本端關掉隧道,伺服器才不會先收線(這支代理會丟掉收線前的尾段)',
    )
    for (const { what, result, expected } of outcomes) assert.ok(Buffer.from(result.value).equals(expected), `${what}:位元組必須完整`)
    assert.equal(Object.keys(JSON.parse(outcomes[1].result.value.toString('utf8')).versions).length, 2_000)

    assert.deepEqual(waits, [], 'BL-517:keep-alive 一次就讀得完,不該靠重試撐過去')
    assert.deepEqual(upstream.seen.slice(seenFrom).map((item) => item.connection), ['keep-alive', 'keep-alive', 'keep-alive'], 'BL-517:三條隧道上的請求都必須送 Connection: keep-alive')
    const closed = await waitForTunnelClose(proxy, from)
    assert.equal(closed.length, 3, 'one tunnel per read (no pooling, no retry)')
    assert.deepEqual(closed.map((record) => record.authority), ['registry.npmjs.org:443', 'registry.npmjs.org:443', 'registry.npmjs.org:443'])
    assert.deepEqual(closed.map((record) => record.closedBy), ['client', 'client', 'client'], 'BL-517:keep-alive 的隧道必須在回應讀完後由本端關掉(不得留著、也不得等伺服器收線)')
    assert.deepEqual(closed.map((record) => record.dropped), [0, 0, 0])
    // Host 標頭(BL-517 同族):隧道上沒有 agent 時 Node 不知道預設埠,修前會補成 registry.npmjs.org:80(api.github.com 因此回 400)。
    // 隧道裡實際收到的 Host 必須等於 url.host:預設埠不帶,非預設埠照帶。
    assert.deepEqual(upstream.seen.slice(seenFrom).map((item) => item.host), ['registry.npmjs.org', 'registry.npmjs.org', 'registry.npmjs.org'], 'BL-517:隧道上的 Host 標頭必須等於 url.host(不得補上 :80 / :443)')
    const explicitPortFrom = upstream.seen.length
    const explicitPort = 'https://registry.npmjs.org:8443/typescript'
    await verifiedRegistryRequest(explicitPort, { environment, openTunnel: openPlainTunnel, trustAnchors: () => [], sleep, report })
    await routed(explicitPort)
    assert.deepEqual(upstream.seen.slice(explicitPortFrom).map((item) => item.host), ['registry.npmjs.org:8443', 'registry.npmjs.org:8443'], 'a non-default port stays in the Host header (= url.host)')
  } finally {
    await proxy.close()
    await upstream.close()
  }
})

test('BL-517 a mid-response cut (aborted) is retried with the shared backoff by downloads, registry JSON reads and routed reads; contract failures stay single-shot', async () => {
  const fixture = bl517Fixtures()
  const upstream = await startRegistryUpstream(fixture.routes)
  const proxy = await startTailDroppingConnectProxy({ upstreamPort: upstream.port })
  const environment = { HTTPS_PROXY: `http://127.0.0.1:${proxy.port}` }
  const report = () => {}
  const subjects = [
    ['npm tarball 下載', (sleep) => downloadCanonicalNpmTarball(BL517_TARBALL_URL, { environment, openTunnel: openPlainTunnel, sleep, report }), fixture.tarballBytes],
    ['registry JSON 讀取', (sleep) => verifiedRegistryRequest(BL517_PACKUMENT_URL, { label: 'typescript packument', environment, openTunnel: openPlainTunnel, trustAnchors: () => [], sleep, report }).then((response) => response.body), fixture.packumentBytes],
    ['升級鏈讀取', (sleep) => createGovernanceRoutedFetch({ environment, openTunnel: openPlainTunnel, trustAnchors: () => [], report, sleep })(BL517_PACKUMENT_URL).then(async (response) => Buffer.from(await response.arrayBuffer())), fixture.packumentBytes],
  ]
  try {
    const outcomes = []
    for (const [what, read, expected] of subjects) {
      const waits = []
      const sleep = async (ms) => { waits.push(ms) }
      proxy.cutNext(1)
      const from = proxy.tunnels.length
      const result = await settleBl517(read(sleep))
      outcomes.push({ what, result, expected, waits, cuts: proxy.tunnels.slice(from).map((record) => record.cut) })
    }
    assert.deepEqual(
      outcomes.filter((item) => !item.result.ok).map((item) => `${item.what}:${item.result.error?.message}(試了 ${item.cuts.length} 次)`),
      [],
      'BL-517:遇到一次回應中途斷線(aborted)必須以同一份重試再讀一次',
    )
    for (const { what, result, expected, waits, cuts } of outcomes) {
      assert.ok(Buffer.from(result.value).equals(expected), `${what}:重試後的位元組必須完整`)
      assert.deepEqual(waits, [NPM_RUNTIME_DOWNLOAD_BACKOFF_MS], `BL-517:${what}只重試一次,退避取同一份常數`)
      assert.deepEqual(cuts, [true, false], `${what}:第一條隧道被切斷、第二條完整`)
    }
    // 契約失敗(HTTP 404)照舊只送一次,不重試。
    const waits = []
    const seenFrom = upstream.seen.length
    await assert.rejects(
      verifiedRegistryRequest('https://registry.npmjs.org/no-such-package', { environment, openTunnel: openPlainTunnel, trustAnchors: () => [], sleep: async (ms) => { waits.push(ms) }, report }),
      /download returned HTTP 404/,
    )
    assert.deepEqual(waits, [], 'contract failures (HTTP 404) must never be retried')
    assert.equal(upstream.seen.length - seenFrom, 1)
  } finally {
    await proxy.close()
    await upstream.close()
  }
})

// 判定表三面(BL-517):aborted(Node 的形狀與只剩訊息的形狀)/ 只有 ECONNRESET 錯誤碼、訊息不含 / 契約失敗不重試。下載與 npm audit 弱點端點同族。
test('BL-517 transient judgement reads both error.code and the message: aborted and code-only ECONNRESET retry; contract failures and caller aborts never do', () => {
  const withCode = (message, code) => Object.assign(new Error(message), { code })
  const download = [
    [withCode('aborted', 'ECONNRESET'), true, 'Node 回應中途斷線(訊息 aborted、碼 ECONNRESET)'],
    [new Error('aborted'), true, 'aborted(只剩訊息、沒有碼,例如包過一層)'],
    [withCode('GOV-NPM-RUNTIME-001:registry read failed', 'ECONNRESET'), true, '只有 ECONNRESET 錯誤碼、訊息不含'],
    [withCode('connect failed', 'ETIMEDOUT'), true, '只有 ETIMEDOUT 錯誤碼'],
    [withCode('GOV-NPM-RUNTIME-001:canonical npm download length differs from Content-Length', 'ECONNRESET'), false, '契約失敗(長度不符)即使帶暫時性碼也不重試'],
    [new Error('GOV-NPM-RUNTIME-001:canonical npm download returned HTTP 404; redirects are forbidden'), false, '契約失敗(HTTP 404)'],
    [new DOMException('This operation was aborted', 'AbortError'), false, '呼叫端自己中止(AbortError)'],
    [new DOMException('The operation was aborted due to timeout', 'TimeoutError'), false, '呼叫端的逾時(TimeoutError)'],
  ]
  for (const [error, expected, why] of download) {
    assert.equal(isTransientRegistryDownloadFailure(error), expected, `BL-517 下載判定:${why} 應為 ${expected ? '暫時性(重試)' : '不重試'}`)
  }
  const advisory = 'GOV-DEPENDENCY-BOOTSTRAP-001:npm audit advisory endpoint failed:'
  const advisoryRows = [
    [new Error(`${advisory}Invalid response body while trying to fetch https://registry.npmjs.org/-/npm/v1/security/advisories/bulk: aborted`), true, 'npm 印出的 aborted'],
    [withCode(`${advisory}request failed`, 'ECONNRESET'), true, '只有 ECONNRESET 錯誤碼、訊息不含'],
    [new Error(`${advisory}401 Unauthorized - POST x`), false, '契約失敗(401)'],
    [new Error('aborted'), false, '不是弱點端點的失敗'],
  ]
  for (const [error, expected, why] of advisoryRows) {
    assert.equal(isTransientAdvisoryEndpointFailure(error), expected, `BL-517 弱點端點判定:${why} 應為 ${expected ? '暫時性(重試)' : '不重試'}`)
  }
})

// ── 代理轉送(2026-11-26):判定表、npm 原始碼對照、呼叫端真的消費同一支判定 ──────────────────────────────
// 雲端 setup:all 在 npm ci 之後死在 audit signatures → ENOTFOUND tuf-repo-cdn.sigstore.dev(代理變數被剝光)。
// 規則只住 resolveGovernanceProxyForwarding:不帶帳密的 http(s) 代理只用來路由;其餘照舊剝除並印原因(不印值)。

test('proxy forwarding decision table: only credential-free http(s) HTTPS_PROXY / NO_PROXY are forwarded, with reasons and no values printed', () => {
  const cloudNoProxy = 'localhost,127.0.0.1,registry.npmjs.org'
  const rows = [
    // [環境, 轉送結果, 剝除原因(null = 沒有剝除), 路由用的 proxy 欄位]
    [{}, {}, null, null],
    [{ HTTPS_PROXY: 'http://proxy.internal:3128', NO_PROXY: cloudNoProxy }, { HTTPS_PROXY: 'http://proxy.internal:3128', NO_PROXY: cloudNoProxy }, null, { hostname: 'proxy.internal', port: 3128, protocol: 'http:' }],
    [{ https_proxy: 'https://proxy.internal' }, { HTTPS_PROXY: 'https://proxy.internal' }, null, { hostname: 'proxy.internal', port: 443, protocol: 'https:' }],
    [{ HTTPS_PROXY: 'http://proxy.internal' }, { HTTPS_PROXY: 'http://proxy.internal' }, null, { hostname: 'proxy.internal', port: 80, protocol: 'http:' }],
    [{ HTTPS_PROXY: 'http://[::1]:3128' }, { HTTPS_PROXY: 'http://[::1]:3128' }, null, { hostname: '[::1]', port: 3128, protocol: 'http:' }],
    [{ HTTPS_PROXY: 'http://proxy.internal:3128/some/path?q=1#x' }, { HTTPS_PROXY: 'http://proxy.internal:3128' }, null, { hostname: 'proxy.internal', port: 3128, protocol: 'http:' }],
    [{ HTTPS_PROXY: '  http://proxy.internal:3128  ' }, { HTTPS_PROXY: 'http://proxy.internal:3128' }, null, { hostname: 'proxy.internal', port: 3128, protocol: 'http:' }],
    // 帶帳密(帳號、密碼、兩者)→ 剝除;NO_PROXY 跟著不轉送(沒有代理就沒有要繞過的)。
    [{ HTTPS_PROXY: 'http://user:secret@proxy.internal:3128', NO_PROXY: cloudNoProxy }, {}, 'credentials', null],
    [{ HTTPS_PROXY: 'http://user@proxy.internal:3128' }, {}, 'credentials', null],
    [{ HTTPS_PROXY: 'http://:secret@proxy.internal:3128' }, {}, 'credentials', null],
    // 無法解析 / scheme 不支援。
    [{ HTTPS_PROXY: '127.0.0.1:3128' }, {}, 'unparseable', null],
    [{ HTTPS_PROXY: 'not a url' }, {}, 'unparseable', null],
    [{ HTTPS_PROXY: 'proxy.internal:3128' }, {}, 'unsupported-scheme', null],
    [{ HTTPS_PROXY: 'socks5://proxy.internal:1080' }, {}, 'unsupported-scheme', null],
    [{ HTTPS_PROXY: 'file:///etc/passwd' }, {}, 'unsupported-scheme', null],
    // 不轉送的代理名照舊剝除、不當候選。
    [{ HTTP_PROXY: 'http://proxy.internal:3128', http_proxy: 'http://proxy.internal:3128', ALL_PROXY: 'http://proxy.internal:3128', all_proxy: 'http://p:1', proxy: 'http://p:1', NOPROXY: 'x' }, {}, null, null],
    // 大小寫並存:照 curl 慣例取小寫;小寫帶帳密就剝除,不退回大寫(curl 也不會退回)。
    [{ https_proxy: 'http://lower.internal:1', HTTPS_PROXY: 'http://upper.internal:2' }, { HTTPS_PROXY: 'http://lower.internal:1' }, null, { hostname: 'lower.internal', port: 1, protocol: 'http:' }],
    [{ https_proxy: 'http://user:secret@lower.internal:1', HTTPS_PROXY: 'http://upper.internal:2' }, {}, 'credentials', null],
    [{ https_proxy: '', HTTPS_PROXY: 'http://upper.internal:2' }, { HTTPS_PROXY: 'http://upper.internal:2' }, null, { hostname: 'upper.internal', port: 2, protocol: 'http:' }],
    [{ HTTPS_PROXY: 'http://p.internal:1', no_proxy: 'lower.example', NO_PROXY: 'upper.example' }, { HTTPS_PROXY: 'http://p.internal:1', NO_PROXY: 'lower.example' }, null, { hostname: 'p.internal', port: 1, protocol: 'http:' }],
    // NO_PROXY 有控制字元 → 只剝 NO_PROXY,代理照轉。
    [{ HTTPS_PROXY: 'http://p.internal:1', NO_PROXY: 'a.example\nb.example' }, { HTTPS_PROXY: 'http://p.internal:1' }, 'unparseable', { hostname: 'p.internal', port: 1, protocol: 'http:' }],
  ]
  for (const [environment, forwarded, reason, proxy] of rows) {
    const label = JSON.stringify(environment)
    const decision = resolveGovernanceProxyForwarding(environment)
    assert.deepEqual({ ...decision.forwarded }, forwarded, label)
    assert.equal(decision.notices.find((notice) => notice.kind === 'dropped')?.reason ?? null, reason, label)
    if (proxy) {
      assert.equal(decision.proxy.hostname, proxy.hostname, label)
      assert.equal(decision.proxy.port, proxy.port, label)
      assert.equal(decision.proxy.protocol, proxy.protocol, label)
    } else {
      assert.equal(decision.proxy, null, label)
    }
    for (const line of formatGovernanceProxyNotices(decision)) {
      assert.doesNotMatch(line, /secret|user@|proxy\.internal|lower\.internal|upper\.internal|p\.internal|3128|example|::1|passwd/, `notice prints a value:${line}`)
    }
  }
  // 原因字串逐字(spec:只印「帶帳密 / 無法解析 / scheme 不支援」)。
  assert.match(formatGovernanceProxyNotices(resolveGovernanceProxyForwarding({ HTTPS_PROXY: 'http://u:p@h:1' })).join('\n'), /GOV-PROXY-FORWARD:HTTPS_PROXY 帶帳密/)
  assert.match(formatGovernanceProxyNotices(resolveGovernanceProxyForwarding({ https_proxy: '127.0.0.1:1' })).join('\n'), /GOV-PROXY-FORWARD:https_proxy 無法解析/)
  assert.match(formatGovernanceProxyNotices(resolveGovernanceProxyForwarding({ HTTPS_PROXY: 'socks5://h:1' })).join('\n'), /GOV-PROXY-FORWARD:HTTPS_PROXY scheme 不支援/)
  assert.match(formatGovernanceProxyNotices(resolveGovernanceProxyForwarding({ https_proxy: 'http://a:1', HTTPS_PROXY: 'http://b:2' })).join('\n'), /https_proxy 與 HTTPS_PROXY 同時存在且不同,照 curl 慣例取小寫/)
  assert.match(formatGovernanceProxyNotices(resolveGovernanceProxyForwarding({ HTTPS_PROXY: 'http://h:1', NO_PROXY: 'x' })).join('\n'), /轉送 HTTPS_PROXY\(來源 HTTPS_PROXY,scheme=http:,帳密=無\)、NO_PROXY=有/)
  // 代理家族名不分大小寫(@npmcli/agent proxy.js 不分大小寫讀)。
  for (const name of ['HTTPS_PROXY', 'https_proxy', 'Https_Proxy', 'HTTP_PROXY', 'proxy', 'PROXY', 'ALL_PROXY', 'no_proxy', 'NO_PROXY', 'NoProxy', 'NOPROXY']) assert.equal(isGovernanceProxyFamilyName(name), true, name)
  for (const name of ['PATH', 'HOME', 'PROXY_HOST', 'MY_HTTPS_PROXY_URL', 'NODE_EXTRA_CA_CERTS']) assert.equal(isGovernanceProxyFamilyName(name), false, name)
})

test('NO_PROXY matching mirrors the exact @npmcli/agent bundled in npm 11.19.0, row by row', async () => {
  // 對照組直接載入 npm 11.19.0 內建的 @npmcli/agent lib/proxy.js(鎖定 npm 子行程用它判定),兩邊逐格必須相同。
  // proxy.js 載入時抄一份環境的 no_proxy,noProxy 空字串那一格會退回用它;這台機器自己設了代理(雲端容器的 NO_PROXY 就含 npmjs)
  // 那一格就量到機器、不是量到 npm。載入前先拿掉代理家族的變數,載入後還原。
  const machineProxy = Object.entries(process.env).filter(([name]) => isGovernanceProxyFamilyName(name))
  for (const [name] of machineProxy) delete process.env[name]
  const { default: agentProxy } = await import('../../../node_modules/npm/node_modules/@npmcli/agent/lib/proxy.js').finally(() => Object.assign(process.env, Object.fromEntries(machineProxy)))
  assert.equal(JSON.parse(readFileSync(join(REPOSITORY_ROOT, 'node_modules/npm/node_modules/@npmcli/agent/package.json'), 'utf8')).version, '4.0.2', '@npmcli/agent moved — re-read proxy.js before trusting this mirror')
  const rows = [
    ['https://registry.npmjs.org/x', 'localhost,127.0.0.1,registry.npmjs.org', true],
    ['https://tuf-repo-cdn.sigstore.dev/timestamp.json', 'localhost,127.0.0.1,registry.npmjs.org', false],
    ['https://registry.npmjs.org/x', '.npmjs.org', true],
    ['https://registry.npmjs.org/x', 'npmjs.org', true],
    ['https://registry.npmjs.org/x', 'org', true],
    ['https://registry.npmjs.org/x', 'pmjs.org', false],
    ['https://registry.npmjs.org/x', '*', false],
    ['https://registry.npmjs.org/x', 'registry.npmjs.org:443', false],
    ['https://registry.npmjs.org/x', '  other.example ,  registry.npmjs.org  ', true],
    ['https://registry.npmjs.org/x', '', false],
    ['https://registry.npmjs.org/x', ',,', false],
    ['https://[::1]:8443/x', '[::1]', true],
    ['https://[::1]:8443/x', '::1', false],
    ['https://127.0.0.1/x', '127.0.0.1', true],
    ['https://127.0.0.1/x', '0.0.1', true],
  ]
  for (const [url, noProxy, expectedDirect] of rows) {
    const agentDirect = agentProxy.getProxy(url, { proxy: 'http://proxy.internal:3128', noProxy }) === null
    assert.equal(agentDirect, expectedDirect, `@npmcli/agent itself:${url} ${noProxy}`)
    assert.equal(matchesGovernanceNoProxy(new URL(url).hostname, noProxy), expectedDirect, `mirror:${url} ${noProxy}`)
    const route = resolveGovernanceProxyRoute(url, { HTTPS_PROXY: 'http://proxy.internal:3128', NO_PROXY: noProxy })
    assert.equal(route.mode, expectedDirect ? 'direct' : 'connect', `route:${url} ${noProxy}`)
  }
  assert.equal(resolveGovernanceProxyRoute('https://registry.npmjs.org/x', {}).mode, 'direct')
  assert.equal(resolveGovernanceProxyRoute('https://registry.npmjs.org/x', { HTTPS_PROXY: 'http://u:p@proxy.internal:3128' }).mode, 'direct')
})

test('npm reads the forwarded proxy only from the environment, including the TUF fetch path (source pins)', () => {
  // 以 npm 11.19.0 實際原始碼為準:環境變數同時涵蓋 registry 與 TUF 兩條路;npmrc 的 https-proxy 到不了 TUF。
  // 任何一處改寫(升級 npm)這裡就紅,要重新查證再改「代理轉送」段的出處。
  const npmRoot = join(REPOSITORY_ROOT, 'node_modules/npm')
  const proxySource = readFileSync(join(npmRoot, 'node_modules/@npmcli/agent/lib/proxy.js'), 'utf8')
  assert.match(proxySource, /const PROXY_ENV_KEYS = new Set\(\['https_proxy', 'http_proxy', 'proxy', 'no_proxy'\]\)/)
  assert.match(proxySource, /key = key\.toLowerCase\(\)/)
  assert.match(proxySource, /\? PROXY_ENV\.https_proxy\n/)
  assert.match(proxySource, /noProxy = PROXY_ENV\.no_proxy/)
  const registryFetch = readFileSync(join(npmRoot, 'node_modules/npm-registry-fetch/lib/index.js'), 'utf8')
  assert.match(registryFetch, /proxy: opts\.httpsProxy \|\| opts\.proxy,/)
  const verifySignatures = readFileSync(join(npmRoot, 'lib/utils/verify-signatures.js'), 'utf8')
  assert.match(verifySignatures, /tufClient\.initTUF\(\{\n\s+cachePath: this\.opts\.tufCache,\n\s+retry: this\.opts\.retry,\n\s+timeout: this\.opts\.timeout,\n\s+\}\)/, 'initTUF must still receive no proxy option (so only the environment reaches it)')
  const tufFetcher = readFileSync(join(npmRoot, 'node_modules/tuf-js/dist/fetcher.js'), 'utf8')
  assert.match(tufFetcher, /make_fetch_happen_1\.default\)\(url, \{\n\s+headers: \{\n\s+\[USER_AGENT_HEADER\]: this\.userAgent \|\| '',\n\s+\},\n\s+timeout: this\.timeout,\n\s+retry: this\.retry,\n\s+\}\)/)
  const remote = readFileSync(join(npmRoot, 'node_modules/make-fetch-happen/lib/remote.js'), 'utf8')
  assert.match(remote, /const agent = getAgent\(request\.url, \{ \.\.\.options, signal: undefined \}\)/)
  assert.equal(existsSync(join(npmRoot, 'node_modules/tuf-js/node_modules/make-fetch-happen')), false, 'tuf-js must use the hoisted make-fetch-happen → @npmcli/agent')
  assert.equal(existsSync(join(npmRoot, 'node_modules/make-fetch-happen/node_modules/@npmcli/agent')), false, 'make-fetch-happen must use the hoisted @npmcli/agent')
})

test('npm_config_* is stripped case-insensitively, exactly as the bundled @npmcli/config reads it (BL-225)', async () => {
  // 對照組直接用治理版 npm(BL-582 起 11.21.3)內建的 @npmcli/config 讀「環境變數那一層」:先證明混寫大小寫的名字 npm 真的會讀(威脅是真的),
  // 再證明剝除之後 npm 一個設定都讀不到;也證明剝除沒有多吃 npm 不讀的名字。
  // 載入用靜態路徑的 import():harness 來源清單禁止 createRequire(harness-source-inventory.mjs forbiddenOriginName),
  // 而 npm 內建的 @npmcli/config 沒有被提升到根 node_modules,只能直接指到 npm 自己的 node_modules。
  const npmConfigRoot = join(REPOSITORY_ROOT, 'node_modules/npm/node_modules/@npmcli/config')
  // 10.14.1 = npm 11.21.3 內建(BL-582,2026-12-16 重讀 lib/index.js loadEnv:仍是 `/^npm_config_/i.test(envKey)`,與 10.12.0 相同)
  assert.equal(JSON.parse(readFileSync(join(npmConfigRoot, 'package.json'), 'utf8')).version, '10.14.1', '@npmcli/config moved — re-read lib/index.js loadEnv before trusting this mirror')
  const { default: NpmConfig } = await import('../../../node_modules/npm/node_modules/@npmcli/config/lib/index.js')
  const { default: { definitions, shorthands, flatten } } = await import('../../../node_modules/npm/node_modules/@npmcli/config/lib/definitions/index.js')
  const npmEnvironmentLayer = (env) => {
    const config = new NpmConfig({ definitions, shorthands, flatten, npmPath: join(REPOSITORY_ROOT, 'node_modules/npm'), env, argv: [], cwd: REPOSITORY_ROOT, platform: process.platform, execPath: process.execPath })
    config.loadEnv()
    return { ...config.data.get('env').data }
  }
  const mixedCase = {
    Npm_Config_Https_Proxy: 'http://mixed.internal:1',
    npm_Config_proxy: 'http://bare.internal:1',
    Npm_Config_Cafile: '/tmp/attacker-ca.pem',
    NPM_CONFIG_REGISTRY: 'https://evil.example/',
    npm_config_ignore_scripts: 'false',
  }
  const lookalikes = { MY_NPM_CONFIG_NOTE: 'kept', NPMCONFIG_X: 'kept', npm_configx: 'kept' }
  const hostile = { PATH: '/usr/bin:/bin', HOME: '/home/runner', ...mixedCase, ...lookalikes }
  // 威脅是真的:npm 自己把五個名字全讀成設定(含三個混寫大小寫的),長得像但不是 npm_config_ 前綴的一個都不讀
  assert.deepEqual(Object.keys(npmEnvironmentLayer(hostile)).sort(), ['cafile', 'https-proxy', 'ignore-scripts', 'proxy', 'registry'])
  assert.deepEqual(npmEnvironmentLayer({ PATH: '/usr/bin:/bin', ...lookalikes }), {})
  // 剝除之後:npm 讀不到任何一個;只留下不是 npm 設定的名字
  const sanitized = sanitizeGovernanceBootstrapEnvironment(hostile, { report: () => {} })
  assert.deepEqual(npmEnvironmentLayer(sanitized), {}, 'npm still reads a config value from the sanitized environment')
  assert.deepEqual(Object.keys(sanitized).sort(), ['HOME', 'MY_NPM_CONFIG_NOTE', 'NPMCONFIG_X', 'PATH', 'npm_configx'])
  for (const name of Object.keys(mixedCase)) assert.equal(sanitized[name], undefined, `${name} survived the strip`)
})

test('every locked-chain environment builder consumes the shared proxy decision (sanitize, isolated npm env, upgrade reconstruction)', () => {
  const reported = []
  const hostile = {
    PATH: '/usr/bin:/bin',
    HOME: '/home/runner',
    HTTPS_PROXY: 'http://proxy.internal:3128',
    NO_PROXY: 'localhost,registry.npmjs.org',
    HTTP_PROXY: 'http://proxy.internal:3128',
    ALL_PROXY: 'http://proxy.internal:3128',
    Https_Proxy: 'http://mixed.internal:1',
    proxy: 'http://bare.internal:1',
    NODE_EXTRA_CA_CERTS: '/tmp/ca.pem',
    SSL_CERT_FILE: '/tmp/ca.pem',
    NODE_OPTIONS: '--use-openssl-ca',
    NPM_CONFIG_HTTPS_PROXY: 'http://npmrc.internal:1',
    npm_config_noproxy: '*',
  }
  const sanitized = sanitizeGovernanceBootstrapEnvironment(hostile, { report: (decision) => reported.push(decision) })
  assert.deepEqual(sanitized, { PATH: '/usr/bin:/bin', HOME: '/home/runner', HTTPS_PROXY: 'http://proxy.internal:3128', NO_PROXY: 'localhost,registry.npmjs.org' })
  assert.equal(reported.length, 1)
  assert.equal(reported[0].notices.at(-1).kind, 'forwarded')
  const credentialed = sanitizeGovernanceBootstrapEnvironment({ ...hostile, HTTPS_PROXY: 'http://user:secret@proxy.internal:3128' }, { report: (decision) => reported.push(decision) })
  assert.deepEqual(credentialed, { PATH: '/usr/bin:/bin', HOME: '/home/runner' })
  assert.deepEqual(reported[1].notices.map((notice) => notice.reason), ['credentials'])

  const isolated = createIsolatedGovernanceNpmEnvironment({ PATH: '/usr/bin:/bin', HOME: '/home/runner', HTTPS_PROXY: 'http://proxy.internal:3128', NO_PROXY: 'registry.npmjs.org', HTTP_PROXY: 'http://x:1' })
  try {
    assert.equal(isolated.env.HTTPS_PROXY, 'http://proxy.internal:3128')
    assert.equal(isolated.env.NO_PROXY, 'registry.npmjs.org')
    assert.equal(isolated.env.HTTP_PROXY, undefined)
    assert.equal(readFileSync(isolated.env.NPM_CONFIG_USERCONFIG, 'utf8'), 'registry=https://registry.npmjs.org/\nignore-scripts=true\nstrict-ssl=true\nalways-auth=false\n', 'npmrc stays closed: proxy routing is environment-only')
  } finally {
    isolated.cleanup()
  }

  const upgradeRoot = temporaryDirectory('upgrade npm env ')
  const upgrade = upgradeIsolatedNpmEnvironment(upgradeRoot, { HTTPS_PROXY: 'http://proxy.internal:3128', NO_PROXY: 'registry.npmjs.org', HTTP_PROXY: 'http://x:1', NODE_OPTIONS: '--x' })
  assert.equal(upgrade.HTTPS_PROXY, 'http://proxy.internal:3128')
  assert.equal(upgrade.NO_PROXY, 'registry.npmjs.org')
  assert.equal(upgrade.HTTP_PROXY, undefined)
  assert.equal(upgrade.NODE_OPTIONS, undefined)
  const upgradeCredentialed = upgradeIsolatedNpmEnvironment(temporaryDirectory('upgrade npm env '), { HTTPS_PROXY: 'http://u:p@proxy.internal:3128' })
  assert.equal(Object.keys(upgradeCredentialed).some((name) => isGovernanceProxyFamilyName(name)), false)

  // 呼叫點掃描(同族全修 M10):鎖定 npm 子行程的環境一律出自共用剝除 / 共用判定,不得自己拼代理變數。
  for (const [path, pattern] of [
    ['scripts/lib/governance-dependency-bootstrap.mjs', /const forwarding = resolveGovernanceProxyForwarding\(baseEnvironment\)/],
    ['scripts/verify-upgrade-evidence.mjs', /const forwarding = resolveGovernanceProxyForwarding\(baseEnvironment\)/],
    ['scripts/tools/run-verified-npm.mjs', /sanitizeGovernanceBootstrapEnvironment\(environment\)/],
    ['scripts/gates/static/install-candidate-dependencies.mjs', /createIsolatedGovernanceNpmEnvironment\(environment,/],
    ['scripts/setup-provider-cli-toolchain.mjs', /createIsolatedGovernanceNpmEnvironment\(baseEnvironment,/],
    ['scripts/gates/static/setup-authority-governance.mjs', /sanitizeGovernanceBootstrapEnvironment\(baseEnvironment\)/],
    ['scripts/setup-governance.mjs', /sanitizeGovernanceBootstrapEnvironment\(baseEnvironment\)/],
  ]) {
    const source = readFileSync(join(REPOSITORY_ROOT, path), 'utf8')
    assert.match(source, pattern, `${path} no longer builds its npm environment through the shared proxy decision`)
    assert.doesNotMatch(source, /\b(?:HTTPS_PROXY|https_proxy|NO_PROXY|no_proxy)\s*:/, `${path} hand-writes a proxy variable`)
  }
  const runtimeSource = readFileSync(join(REPOSITORY_ROOT, 'scripts/lib/verified-exact-npm-runtime.mjs'), 'utf8')
  assert.match(runtimeSource, /const route = resolveGovernanceProxyRoute\(target\.href, environment\)/, 'the in-process download lost the shared route decision')
  // BL-217:下載網址經 replaceRegistryHost(官方或產品設定的鏡像),路由環境照舊是同一份 env(via.environment)。
  assert.match(runtimeSource, /const via = \{ environment: env, /)
  assert.match(runtimeSource, /await download\(replaceRegistryHost\(policy, artifact\.resolved\), via\)/)
  assert.equal([...runtimeSource.matchAll(/await downloadSecurityOverlay\(replaceRegistryHost\(policy, artifact\.securityOverlay\.(?:secondaryResolved|resolved)\), via\)/g)].length, 2)
})

test('canonical downloads take the shared route: NO_PROXY hit goes direct, otherwise a CONNECT tunnel to the forwarded proxy with the same trust anchors', async () => {
  const fixture = buildDeterministicNpmRuntimeArchive({ version, cliSource: `if (process.argv[2] === '--version') console.log('${version}')\n` })
  const tunnels = []
  const refuse = async (options) => {
    tunnels.push(options)
    throw new Error('GOV-NPM-RUNTIME-001:test tunnel refused')
  }
  // 經代理:主機不在 NO_PROXY → 一定先開隧道(這裡拒絕),帶的是轉送的代理與同一組 ca。
  await assert.rejects(
    downloadCanonicalNpmTarball(fixture.artifact.resolved, { environment: { HTTPS_PROXY: 'http://proxy.internal:3128', NO_PROXY: 'example.com' }, openTunnel: refuse, retryLimit: 1 }),
    /test tunnel refused/,
  )
  assert.equal(tunnels.length, 1)
  assert.equal(tunnels[0].host, 'registry.npmjs.org')
  assert.equal(tunnels[0].port, 443)
  assert.equal(tunnels[0].proxy.origin, 'http://proxy.internal:3128')
  assert.deepEqual(tunnels[0].ca, verifiedRegistryTrustAnchors())
  // 帶帳密 → 不轉送 → 直連(不開隧道);registry 在 NO_PROXY → 直連。兩者都由 https fixture 直接回應。
  const restore = installCanonicalNpmHttpsFixture(fixture)
  try {
    for (const environment of [
      { HTTPS_PROXY: 'http://user:secret@proxy.internal:3128' },
      { HTTPS_PROXY: 'http://proxy.internal:3128', NO_PROXY: 'localhost,registry.npmjs.org' },
    ]) {
      assert.deepEqual(await downloadCanonicalNpmTarball(fixture.artifact.resolved, { environment, openTunnel: refuse, retryLimit: 1 }), fixture.tarballBytes)
    }
  } finally {
    restore()
  }
  assert.equal(tunnels.length, 1, 'direct routes must never open a tunnel')
})

// TRACKER R74(workspace 2026-11-27 雲端 session 實測):DS repo 掛到 session 之後 sync-all 仍 HTTP 401 —— 內建 fetch 不讀
// HTTPS_PROXY、直連 api.github.com。升級鏈讀 GitHub Release / npm attestation 的預設 fetch 改走同一支路由判定。兩面:
// 不帶帳密的代理 → CONNECT 隧道(同一組錨、重導向逐跳重判、跨 origin 不帶 Authorization);沒代理 / 帶帳密 / NO_PROXY → 內建 fetch。
test('upgrade-chain reads take the shared route: a credential-free HTTPS_PROXY tunnels (same anchors, per-hop redirects); no proxy, a credentialed proxy, or a NO_PROXY hit stay on the built-in fetch', async () => {
  const tunnels = []
  const requests = []
  const directCalls = []
  const anchors = Object.freeze(['TEST-ANCHOR'])
  const openTunnel = async (options) => {
    tunnels.push(options)
    return { destroyed: false, destroy() { this.destroyed = true } }
  }
  const release = 'https://api.github.com/repos/ajenchen/design-system/releases/tags/v0.1.0-beta.152'
  const asset = 'https://release-assets.example.com/bom.json?sig=1'
  const replies = {
    [release]: { status: 302, headers: { location: asset } },
    [asset]: { status: 200, headers: { 'content-type': 'application/json' }, body: '{"ok":true}' },
  }
  const requestImpl = (url, options, onResponse) => {
    requests.push({ url: url.href, method: options.method, headers: options.headers, ca: options.ca, socket: options.createConnection() })
    const handle = new EventEmitter()
    handle.destroy = () => {}
    handle.end = () => {
      const reply = replies[url.href]
      const response = Readable.from(reply.body ? [Buffer.from(reply.body)] : [])
      Object.assign(response, { statusCode: reply.status, statusMessage: '', headers: reply.headers })
      onResponse(response)
    }
    return handle
  }
  const directFetch = async (url, options) => {
    directCalls.push({ url, options })
    return new Response('direct', { status: 200 })
  }
  const routed = (environment) => createGovernanceRoutedFetch({ environment, directFetch, openTunnel, trustAnchors: () => anchors, requestImpl, report: () => {} })
  const proxied = routed({ HTTPS_PROXY: 'http://proxy.internal:3128', NO_PROXY: 'registry.npmjs.org' })

  const response = await proxied(release, { headers: { Authorization: 'Bearer test-token', Accept: 'application/vnd.github+json' } })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { ok: true })
  assert.deepEqual(tunnels.map((item) => [item.proxy.origin, item.host, item.port, item.ca]), [
    ['http://proxy.internal:3128', 'api.github.com', 443, anchors],
    ['http://proxy.internal:3128', 'release-assets.example.com', 443, anchors],
  ])
  assert.equal(requests[0].headers.authorization, 'Bearer test-token')
  assert.equal(requests[0].headers['accept-encoding'], 'identity')
  assert.ok(requests[0].headers['user-agent'], 'GitHub refuses API reads without a User-Agent')
  assert.equal(requests[1].headers.authorization, undefined, 'a cross-origin redirect must not carry Authorization')
  assert.equal(requests[0].ca, anchors)
  assert.equal(directCalls.length, 0, 'a proxied route must never fall back to a direct read')
  await assert.rejects(proxied(release, { redirect: 'error' }), /redirect refused/)

  // NO_PROXY 命中 → 內建 fetch;沒有代理 / 帶帳密的代理(不轉送)→ 內建 fetch。三者都不開隧道。
  const tunnelsBefore = tunnels.length
  assert.equal(await (await proxied('https://registry.npmjs.org/-/npm/v1/attestations/x@1', {})).text(), 'direct')
  for (const environment of [{}, { HTTPS_PROXY: 'http://user:secret@proxy.internal:3128' }]) {
    assert.equal(await (await routed(environment)(release, {})).text(), 'direct')
  }
  assert.equal(directCalls.length, 3)
  assert.deepEqual(directCalls.map((call) => call.url), ['https://registry.npmjs.org/-/npm/v1/attestations/x@1', release, release])
  assert.equal(tunnels.length, tunnelsBefore, 'direct routes must never open a tunnel')

  // 呼叫點(同族全修 M10):升級鏈兩個讀網路的預設 fetch 都是這一支,不再是裸的內建 fetch。
  const provenance = readFileSync(join(REPOSITORY_ROOT, 'scripts/verify-upgrade-provenance.mjs'), 'utf8')
  assert.equal([...provenance.matchAll(/fetchImpl = governanceRoutedFetch\b/g)].length, 2)
  assert.doesNotMatch(provenance, /fetchImpl = (?:globalThis\.)?fetch\b/)
})

test('prepare hands its npm environment to every canonical download, so the download and the locked npm child route alike', async () => {
  const bytes = tarball(npmEntriesWithSecurityOverlayPreimage())
  const overlayBytes = securityOverlayArchive()
  const secondaryOverlayBytes = secondarySecurityOverlayArchive()
  const repository = repositoryFixture(bytes, { overlayBytes, secondaryOverlayBytes })
  const env = { PATH: process.env.PATH, HTTPS_PROXY: 'http://proxy.internal:3128', NO_PROXY: 'registry.npmjs.org' }
  const seen = []
  const runtime = await prepareVerifiedExactNpmRuntime({
    repositoryRoot: repository.root,
    parentDirectory: temporaryDirectory(),
    env,
    download: async (url, options) => { seen.push(options?.environment); return bytes },
    downloadSecurityOverlay: async (url, options) => {
      seen.push(options?.environment)
      return url === repository.overlayArtifact.resolved ? overlayBytes : secondaryOverlayBytes
    },
  })
  runtime.cleanup()
  assert.equal(seen.length, 3)
  for (const environment of seen) assert.equal(environment, env)
})

test('CONNECT tunnel through a credential-free local proxy: TLS is verified with the caller anchors only (probe certificates from CI)', async (t) => {
  if (!SYSTEM_TRUST_PROBE_DIRECTORY) {
    t.skip('儀器無法執行:要由 CI 的 Linux runner 準備探針憑證(GOVERNANCE_SYSTEM_TRUST_STORE_PROBE);本機不算通過')
    return
  }
  const probeCa = readFileSync(join(SYSTEM_TRUST_PROBE_DIRECTORY, 'ca.pem'), 'utf8')
  const server = createHttpsServer({
    key: readFileSync(join(SYSTEM_TRUST_PROBE_DIRECTORY, 'leaf.key')),
    cert: readFileSync(join(SYSTEM_TRUST_PROBE_DIRECTORY, 'leaf.pem')),
    // 握手失敗的伺服器端 socket 預設要等 handshakeTimeout(120 秒)才收;測試自己追蹤並在 finally 收掉,失敗時才不會掛著。
    handshakeTimeout: 10_000,
  }, (_request, response) => response.end('tunnel-ok'))
  const serverSockets = new Set()
  server.on('connection', (socket) => {
    serverSockets.add(socket)
    socket.on('close', () => serverSockets.delete(socket))
  })
  await new Promise((resolvePromise) => server.listen(0, '127.0.0.1', resolvePromise))
  const port = server.address().port
  const records = []
  const proxy = await startConnectProxy({ allowPorts: [port], onRecord: (record) => records.push(record) })
  const route = resolveGovernanceProxyRoute(`https://127.0.0.1:${port}/`, { HTTPS_PROXY: `http://127.0.0.1:${proxy.port}` })
  assert.equal(route.mode, 'connect')
  const get = (socket) => new Promise((resolvePromise, rejectPromise) => {
    const handle = https.request({ host: '127.0.0.1', port, path: '/', createConnection: () => socket }, (response) => {
      let body = ''
      response.setEncoding('utf8')
      response.on('data', (chunk) => { body += chunk })
      response.on('end', () => resolvePromise(body))
    })
    handle.on('error', rejectPromise)
    handle.end()
  })
  try {
    // 與 caller 給的錨相同 → 通;代理只看到 CONNECT。
    const socket = await openGovernanceProxyTunnel({ proxy: route.proxy, host: '127.0.0.1', port, ca: [probeCa], timeoutMs: 10_000 })
    assert.equal(await get(socket), 'tunnel-ok')
    assert.ok(records.some((record) => record.method === 'CONNECT' && record.port === port && record.status === 200))
    // 對照:同一條隧道、錨只有內建 bundle(探針 CA 不在裡面)→ 必須拒絕。代理不新增任何信任。
    await assert.rejects(
      openGovernanceProxyTunnel({ proxy: route.proxy, host: '127.0.0.1', port, ca: tls.getCACertificates('bundled'), timeoutMs: 10_000 }),
      (error) => /SELF_SIGNED_CERT_IN_CHAIN|UNABLE_TO_VERIFY_LEAF_SIGNATURE|UNABLE_TO_GET_ISSUER_CERT_LOCALLY|self-signed|unable to (?:verify|get)/i.test(`${error.code} ${error.message}`),
    )
    // 代理拒絕(非白名單埠)→ 隧道失敗、不退回直連。
    await assert.rejects(
      openGovernanceProxyTunnel({ proxy: route.proxy, host: '127.0.0.1', port: 443, ca: [probeCa], timeoutMs: 10_000 }),
      /proxy CONNECT returned HTTP 403/,
    )
  } finally {
    await proxy.close()
    for (const socket of serverSockets) socket.destroy()
    server.close()
  }
})
