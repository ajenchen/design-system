import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { arch as hostArchitecture, cpus, tmpdir } from 'node:os'
import { delimiter, dirname, join, resolve, win32 } from 'node:path'
import test from 'node:test'
import {
  PLAYWRIGHT_BROWSER_INSTALL_COMMAND,
  PLAYWRIGHT_BROWSER_NOTICE_CODE,
  isDistroSignedAptSource,
  playwrightBrowserCacheCandidate,
  provisionPlaywrightBrowsers,
  resolveProvisionedPlaywrightRuntime,
} from '../lib/playwright-runtime.mjs'
import { ensurePlaywrightBrowsers, verifyPlaywrightBrowserReadback } from '../../../scripts/gates/static/ensure-playwright-browsers.mjs'
import { verifiedNodeTrustArgs } from '../../../scripts/lib/verified-exact-npm-runtime.mjs'

const BROWSER_VERSION = '147.0.7727.15'

function effectiveArchitecture(platform = process.platform) {
  if (platform === 'win32') return 'x64'
  if (platform === 'darwin' && cpus().some(cpu => cpu.model.includes('Apple'))) return 'arm64'
  return hostArchitecture()
}

function executableRelativePaths(platform = process.platform, architecture = effectiveArchitecture(platform)) {
  const layouts = {
    darwin: {
      x64: {
        chromium: ['chrome-mac-x64', 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing'],
        headlessShell: ['chrome-headless-shell-mac-x64', 'chrome-headless-shell'],
      },
      arm64: {
        chromium: ['chrome-mac-arm64', 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing'],
        headlessShell: ['chrome-headless-shell-mac-arm64', 'chrome-headless-shell'],
      },
    },
    linux: {
      x64: { chromium: ['chrome-linux64', 'chrome'], headlessShell: ['chrome-headless-shell-linux64', 'chrome-headless-shell'] },
      arm64: { chromium: ['chrome-linux', 'chrome'], headlessShell: ['chrome-linux', 'headless_shell'] },
    },
    win32: {
      x64: { chromium: ['chrome-win64', 'chrome.exe'], headlessShell: ['chrome-headless-shell-win64', 'chrome-headless-shell.exe'] },
    },
  }
  return layouts[platform][architecture]
}

function writeJson(path, value) {
  mkdirSync(resolve(path, '..'), { recursive: true })
  writeFileSync(path, `${JSON.stringify(value)}\n`)
}

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'playwright-runtime-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  writeJson(join(root, 'package-lock.json'), {
    lockfileVersion: 3,
    packages: {
      'node_modules/playwright': { version: '1.59.1' },
      'node_modules/playwright-core': { version: '1.59.1' },
    },
  })
  writeJson(join(root, 'node_modules/playwright/package.json'), { version: '1.59.1' })
  writeJson(join(root, 'node_modules/playwright-core/package.json'), { version: '1.59.1' })
  writeJson(join(root, 'node_modules/playwright-core/browsers.json'), {
    browsers: [
      { name: 'chromium', revision: '1217', browserVersion: BROWSER_VERSION, installByDefault: true },
      { name: 'chromium-headless-shell', revision: '1217', browserVersion: BROWSER_VERSION, installByDefault: true },
    ],
  })
  return root
}

function provision(root, { platform = process.platform, architecture = effectiveArchitecture(platform) } = {}) {
  const layout = executableRelativePaths(platform, architecture)
  const paths = {}
  for (const name of ['chromium-1217', 'chromium_headless_shell-1217']) {
    const directory = join(root, name)
    mkdirSync(directory, { recursive: true })
    writeFileSync(join(directory, 'INSTALLATION_COMPLETE'), '')
  }
  for (const [key, parts] of Object.entries(layout)) {
    const directory = key === 'chromium' ? 'chromium-1217' : 'chromium_headless_shell-1217'
    const executable = join(root, directory, ...parts)
    mkdirSync(dirname(executable), { recursive: true })
    writeFileSync(executable, `fixture ${key}\n`)
    chmodSync(executable, 0o755)
    paths[key] = executable
  }
  return paths
}

test('portable cache candidates honor platform defaults, XDG/LOCALAPPDATA and hermetic 0', () => {
  const repoRoot = '/workspace/repo'
  assert.equal(
    playwrightBrowserCacheCandidate({ repoRoot, platform: 'darwin', environment: { HOME: '/Users/test' } }).path,
    '/Users/test/Library/Caches/ms-playwright',
  )
  assert.equal(
    playwrightBrowserCacheCandidate({ repoRoot, platform: 'linux', environment: { HOME: '/home/test', XDG_CACHE_HOME: '/cache/test' } }).path,
    '/cache/test/ms-playwright',
  )
  assert.equal(
    playwrightBrowserCacheCandidate({ repoRoot, platform: 'win32', environment: { USERPROFILE: 'C:\\Users\\test', LOCALAPPDATA: 'D:\\Cache' } }).path,
    win32.join('D:\\Cache', 'ms-playwright'),
  )
  assert.deepEqual(
    playwrightBrowserCacheCandidate({ repoRoot, platform: 'linux', environment: { PLAYWRIGHT_BROWSERS_PATH: '0' } }),
    { explicit: true, path: '/workspace/repo/node_modules/playwright-core/.local-browsers', environmentValue: '0' },
  )
  assert.throws(
    () => playwrightBrowserCacheCandidate({ repoRoot, platform: 'linux', environment: { PLAYWRIGHT_BROWSERS_PATH: 'relative/cache' } }),
    /must be absolute or the literal 0/,
  )
})

test('resolver accepts only exact lock-matched Chromium and headless-shell markers', t => {
  const root = fixture(t)
  const cache = join(root, 'browser-cache')
  provision(cache)
  const runtime = resolveProvisionedPlaywrightRuntime({
    repoRoot: root,
    platform: process.platform,
    environment: { PLAYWRIGHT_BROWSERS_PATH: cache },
  })
  assert.equal(runtime.playwrightVersion, '1.59.1')
  assert.equal(runtime.playwrightCoreVersion, '1.59.1')
  assert.equal(runtime.chromiumRevision, '1217')
  assert.equal(runtime.headlessShellRevision, '1217')
  assert.equal(runtime.browserVersion, BROWSER_VERSION)
  assert.equal(runtime.platform, process.platform)
  assert.equal(runtime.architecture, effectiveArchitecture())
  assert.equal(runtime.chromiumExecutablePath, join(realpathSync(cache), 'chromium-1217', ...executableRelativePaths().chromium))
  assert.equal(runtime.headlessShellExecutablePath, join(realpathSync(cache), 'chromium_headless_shell-1217', ...executableRelativePaths().headlessShell))
  assert.equal(runtime.canonicalRoot, realpathSync(cache))
  assert.equal(runtime.environmentValue, realpathSync(cache))

  unlinkSync(join(cache, 'chromium_headless_shell-1217', 'INSTALLATION_COMPLETE'))
  assert.throws(
    () => resolveProvisionedPlaywrightRuntime({ repoRoot: root, environment: { PLAYWRIGHT_BROWSERS_PATH: cache } }),
    /browser marker is unsafe|ENOENT/,
  )
  assert.equal(resolveProvisionedPlaywrightRuntime({ repoRoot: root, environment: { HOME: join(root, 'missing-home') } }), null)
})

test('resolver rejects lock drift and redirected markers, and supports package-local browsers', t => {
  const root = fixture(t)
  const local = join(root, 'node_modules/playwright-core/.local-browsers')
  provision(local)
  const hermetic = resolveProvisionedPlaywrightRuntime({
    repoRoot: root,
    environment: { PLAYWRIGHT_BROWSERS_PATH: '0' },
  })
  assert.equal(hermetic.environmentValue, '0')
  assert.equal(hermetic.canonicalRoot, realpathSync(local))
  const preferredHermetic = resolveProvisionedPlaywrightRuntime({
    repoRoot: root,
    environment: { HOME: join(root, 'empty-home') },
  })
  assert.equal(preferredHermetic.environmentValue, '0')
  assert.equal(preferredHermetic.canonicalRoot, realpathSync(local))

  const marker = join(local, 'chromium-1217', 'INSTALLATION_COMPLETE')
  unlinkSync(marker)
  const target = join(root, 'marker-target')
  writeFileSync(target, '')
  symlinkSync(target, marker)
  assert.throws(
    () => resolveProvisionedPlaywrightRuntime({ repoRoot: root, environment: { PLAYWRIGHT_BROWSERS_PATH: '0' } }),
    /browser marker is unsafe/,
  )
  unlinkSync(marker)
  writeFileSync(marker, '')
  chmodSync(marker, 0o644)
  writeJson(join(root, 'node_modules/playwright/package.json'), { version: '1.59.0' })
  assert.throws(
    () => resolveProvisionedPlaywrightRuntime({ repoRoot: root, environment: { PLAYWRIGHT_BROWSERS_PATH: '0' } }),
    /differs from package-lock/,
  )
})

test('resolver rejects missing, symlink-escaped and non-executable browser payloads despite valid markers', t => {
  const root = fixture(t)
  const cache = join(root, 'browser-cache')
  const executables = provision(cache)
  const resolveExplicit = () => resolveProvisionedPlaywrightRuntime({
    repoRoot: root,
    environment: { PLAYWRIGHT_BROWSERS_PATH: cache },
  })

  unlinkSync(executables.headlessShell)
  assert.throws(resolveExplicit, /explicit browser runtime is invalid:.*ENOENT/)
  writeFileSync(executables.headlessShell, 'restored headless shell\n')
  chmodSync(executables.headlessShell, 0o755)

  unlinkSync(executables.chromium)
  const outside = join(root, 'outside-chromium')
  writeFileSync(outside, 'outside\n')
  chmodSync(outside, 0o755)
  symlinkSync(outside, executables.chromium)
  assert.throws(resolveExplicit, /Chromium executable must be one regular no-link file/)
  unlinkSync(executables.chromium)
  writeFileSync(executables.chromium, 'restored chromium\n')
  chmodSync(executables.chromium, 0o755)

  if (process.platform !== 'win32') {
    chmodSync(executables.headlessShell, 0o644)
    assert.throws(resolveExplicit, /Chromium headless-shell executable has no execute permission/)
  }
})

test('resolver binds cache payloads to the requested platform and rejects host-platform overrides', t => {
  const root = fixture(t)
  const cache = join(root, 'linux-x64-cache')
  provision(cache, { platform: 'linux', architecture: 'x64' })
  const linux = resolveProvisionedPlaywrightRuntime({
    repoRoot: root,
    environment: { PLAYWRIGHT_BROWSERS_PATH: cache },
    platform: 'linux',
    architecture: 'x64',
  })
  assert.equal(linux.platform, 'linux')
  assert.equal(linux.architecture, 'x64')
  assert.match(linux.chromiumExecutablePath, /chrome-linux64[/\\]chrome$/)
  assert.throws(
    () => resolveProvisionedPlaywrightRuntime({
      repoRoot: root,
      environment: { PLAYWRIGHT_BROWSERS_PATH: cache },
      platform: 'darwin',
      architecture: 'arm64',
    }),
    /explicit browser runtime is invalid:.*ENOENT/,
  )
  assert.throws(
    () => resolveProvisionedPlaywrightRuntime({
      repoRoot: root,
      environment: { PLAYWRIGHT_BROWSERS_PATH: cache, PLAYWRIGHT_HOST_PLATFORM_OVERRIDE: 'ubuntu20.04-x64' },
      platform: 'linux',
      architecture: 'x64',
    }),
    /PLAYWRIGHT_HOST_PLATFORM_OVERRIDE is not allowed/,
  )
})

test('setup is hermetic, strips hostile Playwright overrides, and never skips Linux dependency setup', t => {
  const root = fixture(t)
  const local = join(root, 'node_modules/playwright-core/.local-browsers')
  provision(local)
  writeFileSync(join(root, 'node_modules/playwright/cli.js'), '')
  const calls = []
  const result = ensurePlaywrightBrowsers({
    root,
    args: ['--with-deps'],
    registryPolicy: { closedNetwork: false },
    // 沒有發行版簽章來源的資料夾 = 照 Playwright 原本的 --with-deps(與主機的 /etc/apt 無關;選來源那條路在下面「BL-587 同族」)
    aptSourcePartsDir: join(root, 'no-apt-sources'),
    environment: {
      HOME: join(root, 'poison-home'),
      PLAYWRIGHT_BROWSERS_PATH: join(root, 'poison-cache'),
      PLAYWRIGHT_DOWNLOAD_HOST: 'https://unreviewed.invalid',
      PLAYWRIGHT_CHROMIUM_DOWNLOAD_HOST: 'https://unreviewed.invalid',
      PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD: '1',
      PLAYWRIGHT_HOST_PLATFORM_OVERRIDE: 'ubuntu20.04-x64',
      NODE_OPTIONS: '--require=/tmp/poison.cjs',
    },
    runner(command, args, options) {
      calls.push({ command, args, options })
      if (args[0] === '--version') return { status: 0, stdout: `Google Chrome for Testing ${BROWSER_VERSION}\n`, stderr: '' }
      return { status: 0 }
    },
  })
  assert.equal(result.status, 'ready')
  const { runtime } = result
  assert.equal(runtime.environmentValue, '0')
  assert.equal(calls.length, 3, '--with-deps plus two browser readbacks must execute even when exact markers already exist')
  assert.equal(calls[0].command, process.execPath)
  assert.deepEqual(verifiedNodeTrustArgs(), ['--use-system-ca'], 'this test runner must exercise the system trust-store path')
  assert.deepEqual(calls[0].args, [...verifiedNodeTrustArgs(), join(realpathSync(root), 'node_modules/playwright/cli.js'), 'install', '--with-deps', 'chromium'])
  assert.equal(calls[0].options.shell, false)
  assert.equal(calls[0].options.env.PLAYWRIGHT_BROWSERS_PATH, '0')
  assert.equal(Object.hasOwn(calls[0].options.env, 'PLAYWRIGHT_DOWNLOAD_HOST'), false)
  assert.equal(Object.hasOwn(calls[0].options.env, 'PLAYWRIGHT_CHROMIUM_DOWNLOAD_HOST'), false)
  assert.equal(Object.hasOwn(calls[0].options.env, 'PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD'), false)
  assert.equal(Object.hasOwn(calls[0].options.env, 'PLAYWRIGHT_HOST_PLATFORM_OVERRIDE'), false)
  assert.equal(Object.hasOwn(calls[0].options.env, 'NODE_OPTIONS'), false)
  assert.equal(calls[1].command, runtime.chromiumExecutablePath)
  assert.equal(calls[2].command, runtime.headlessShellExecutablePath)
  for (const call of calls.slice(1)) {
    assert.deepEqual(call.args, ['--version'])
    assert.equal(call.options.shell, false)
    assert.equal(call.options.timeout, 15_000)
    assert.equal(call.options.maxBuffer, 1024 * 1024)
    assert.equal(Object.hasOwn(call.options.env, 'NODE_OPTIONS'), false)
    assert.equal(Object.hasOwn(call.options.env, 'PLAYWRIGHT_HOST_PLATFORM_OVERRIDE'), false)
  }
})

test('BL-576 第 6 點:宣告 playwrightBrowserMirror → 安裝程式拿到 PLAYWRIGHT_DOWNLOAD_HOST = 那個鏡像(環境裡的同名變數照舊剝掉);沒宣告 → 不帶', t => {
  const mirror = 'http://artifacts.corp.example/playwright'
  const installEnv = (registryPolicy) => {
    // 每次一個還沒裝瀏覽器的 repo;假安裝程式被叫到才把瀏覽器放進 node_modules(之後照舊讀回確切版本)
    const root = fixture(t)
    writeFileSync(join(root, 'node_modules/playwright/cli.js'), '')
    const calls = []
    const result = provisionPlaywrightBrowsers({
      root,
      withDeps: false,
      environment: { HOME: join(root, 'home'), PLAYWRIGHT_DOWNLOAD_HOST: 'https://unreviewed.invalid' },
      trustArgs: [],
      registryPolicy,
      runner(command, args, options) {
        calls.push({ command, args, options })
        if (args[0] === '--version') return { status: 0, stdout: `Google Chrome for Testing ${BROWSER_VERSION}\n`, stderr: '' }
        provision(join(root, 'node_modules/playwright-core/.local-browsers'))
        return { status: 0 }
      },
    })
    assert.equal(result.status, 'ready')
    assert.deepEqual(calls[0].args.slice(-2), ['install', 'chromium'])
    return calls[0].options.env
  }
  assert.equal(installEnv({ closedNetwork: true, playwrightBrowserMirror: mirror }).PLAYWRIGHT_DOWNLOAD_HOST, mirror, '宣告了鏡像:從鏡像裝')
  assert.equal(Object.hasOwn(installEnv({ closedNetwork: true }), 'PLAYWRIGHT_DOWNLOAD_HOST'), false, '沒宣告:不帶(環境裡的也剝掉)')
})

test('browser smoke readback fails closed on version drift and launch errors', () => {
  const runtime = {
    browserVersion: BROWSER_VERSION,
    chromiumExecutablePath: '/controlled/chromium',
    headlessShellExecutablePath: '/controlled/headless-shell',
  }
  assert.throws(
    () => verifyPlaywrightBrowserReadback({
      root: '/controlled',
      runtime,
      runner: () => ({ status: 0, stdout: `Google Chrome for Testing 1${BROWSER_VERSION}0\n`, stderr: '' }),
    }),
    /version readback does not match/,
  )
  assert.throws(
    () => verifyPlaywrightBrowserReadback({
      root: '/controlled',
      runtime,
      runner: () => ({ status: null, error: new Error('timed out') }),
    }),
    /version readback failed:timed out/,
  )
})

// ── BL-021 × BL-516:宣告封閉網路時,瀏覽器下載不到不讓 setup 失敗(取捨住 scripts/lib/playwright-runtime.mjs 檔頭)──
// 兩面:宣告了 → 回 unavailable + 一行提醒(不丟錯、不讀回);沒宣告 → 照舊丟錯(不自動降級)。只放寬「下載」:讀回對不上、CLI 不在照舊丟錯。
function downloadFailure(t, { registryPolicy, installResult = { status: 1 }, readback = null } = {}) {
  const root = fixture(t)
  writeFileSync(join(root, 'node_modules/playwright/cli.js'), '')
  const calls = []
  const run = () => provisionPlaywrightBrowsers({
    root,
    environment: { HOME: join(root, 'home'), PLAYWRIGHT_BROWSERS_PATH: join(root, 'image-cache') },
    trustArgs: verifiedNodeTrustArgs(),
    registryPolicy,
    runner(command, args, options) {
      calls.push({ command, args, options })
      if (args[0] === '--version') return readback ?? { status: 0, stdout: `Google Chrome for Testing ${BROWSER_VERSION}\n`, stderr: '' }
      if (installResult.status === 0) provision(join(root, 'node_modules/playwright-core/.local-browsers'))
      return installResult
    },
  })
  return { root, calls, run }
}

test('closed network declared + browser download fails → setup continues with one notice line naming the revision, audit:a11y and the fix', t => {
  for (const [label, installResult] of [
    ['non-zero exit', { status: 1 }],
    ['spawn error (CDN unreachable / timeout)', { status: null, error: Object.assign(new Error('getaddrinfo ENOTFOUND cdn.playwright.dev\nsecond line'), { code: 'ENOTFOUND' }) }],
  ]) {
    // 只看 closedNetwork,不另要求 mirror(官方 registry + 封閉網路也算宣告)
    const value = downloadFailure(t, { registryPolicy: { closedNetwork: true, mirror: false, configPath: 'governance/npm-registry.json' }, installResult })
    const result = value.run()
    assert.equal(result.status, 'unavailable', label)
    assert.equal(result.runtime, null, label)
    assert.equal(value.calls.length, 1, `${label}:download failed → no readback`)
    assert.deepEqual(value.calls[0].args.slice(-2), ['install', 'chromium'], label)
    assert.equal(value.calls[0].options.env.PLAYWRIGHT_BROWSERS_PATH, '0', label)
    assert.equal(result.notice.includes('\n'), false, `${label}:the notice is exactly one line`)
    for (const needle of [PLAYWRIGHT_BROWSER_NOTICE_CODE, 'governance/npm-registry.json', 'closedNetwork', 'revision 1217', '這次未安裝成功', 'npm run audit:a11y', PLAYWRIGHT_BROWSER_INSTALL_COMMAND]) {
      assert.ok(result.notice.includes(needle), `${label}:notice must name ${needle}\n${result.notice}`)
    }
  }
})

test('closed network NOT declared + browser download fails → setup still fails (no automatic downgrade)', t => {
  for (const registryPolicy of [{ closedNetwork: false }, { closedNetwork: false, mirror: true }, { closedNetwork: 'true' }]) {
    const value = downloadFailure(t, { registryPolicy })
    assert.throws(() => value.run(), (error) => {
      assert.match(error.message, /^Playwright setup failed:exit 1/)
      assert.match(error.message, /revision 1217/)
      assert.ok(error.message.includes('"closedNetwork": true'), error.message)
      assert.ok(error.message.includes(PLAYWRIGHT_BROWSER_INSTALL_COMMAND), error.message)
      return true
    }, JSON.stringify(registryPolicy))
  }
})

test('closed network only relaxes the download: a readback mismatch or a missing CLI still fails', t => {
  const mismatch = downloadFailure(t, {
    registryPolicy: { closedNetwork: true },
    installResult: { status: 0 },
    readback: { status: 0, stdout: 'Google Chrome for Testing 1.2.3.4\n', stderr: '' },
  })
  assert.throws(() => mismatch.run(), /version readback does not match/)
  const missingCli = downloadFailure(t, { registryPolicy: { closedNetwork: true } })
  rmSync(join(missingCli.root, 'node_modules/playwright/cli.js'))
  assert.throws(() => missingCli.run(), /installed lock-resolved CLI is missing/)
  assert.equal(missingCli.calls.length, 0)
  assert.throws(
    () => provisionPlaywrightBrowsers({ root: mismatch.root, trustArgs: [], runner: () => ({ status: 0 }) }),
    /registryPolicy is required/,
    'callers must pass the policy explicitly — a missing policy is never read as "not closed"',
  )
})

// ── BL-587 同族(0.1.0-beta.168):Linux 系統函式庫的 apt 只讀發行版自己簽章的來源 ──
// 假系統:apt 來源資料夾有 Ubuntu 簽章的 ubuntu.sources + 執行機內建、回 403 的 packages.microsoft.com;
// 假 sudo 照真的清掉 APT_CONFIG(env_reset)、之後的行程算 root;假 apt-get 照 APT_CONFIG 主設定檔的 Dir::Etc::sourceparts 選資料夾,
// update 讀到 packages.microsoft.com 就 403 → exit 100;假 Playwright CLI 照 dependencies.js:root 直接 sh -c,不是 root 走 sudo -- sh -c。
const UBUNTU_SOURCES = 'Types: deb\nURIs: http://archive.ubuntu.com/ubuntu/\nSuites: noble noble-updates\nComponents: main universe\nSigned-By: /usr/share/keyrings/ubuntu-archive-keyring.gpg\n\n# security\nTypes: deb\nURIs: http://security.ubuntu.com/ubuntu/\nSuites: noble-security\nComponents: main universe\nSigned-By: /usr/share/keyrings/ubuntu-archive-keyring.gpg\n'
const MICROSOFT_SOURCES = 'Types: deb\nURIs: https://packages.microsoft.com/ubuntu/24.04/prod\nSuites: noble\nComponents: main\nSigned-By: /usr/share/keyrings/microsoft-prod.gpg\n'
const FAKE_SUDO = `#!/usr/bin/env node
const { spawnSync } = require('node:child_process')
const args = process.argv.slice(2)
if (args[0] === '--') args.shift()
const env = { ...process.env, FAKE_ROOT: '1' }
delete env.APT_CONFIG
const result = spawnSync(args[0], args.slice(1), { stdio: 'inherit', env })
process.exit(result.status ?? 1)
`
const FAKE_APT_GET = `#!/usr/bin/env node
const { appendFileSync, readdirSync, readFileSync } = require('node:fs')
const { join } = require('node:path')
if (process.env.FAKE_ROOT !== '1') { console.error('E: Could not open lock file - are you root?'); process.exit(100) }
let parts = process.env.FAKE_APT_DEFAULT_PARTS
if (process.env.APT_CONFIG) {
  const match = readFileSync(process.env.APT_CONFIG, 'utf8').match(/^Dir::Etc::sourceparts "([^"]+)";$/m)
  if (match) parts = match[1]
}
const uris = readdirSync(parts).filter((name) => name.endsWith('.sources'))
  .flatMap((name) => readFileSync(join(parts, name), 'utf8').split('\\n').filter((line) => /^URIs:/i.test(line)).map((line) => line.replace(/^URIs:\\s*/i, '')))
const denied = uris.find((uri) => uri.includes('packages.microsoft.com'))
if (process.argv[2] === 'update' && denied) {
  console.error('E: Failed to fetch ' + denied + '/dists/noble/InRelease  403  Forbidden [IP: 13.107.246.1 443]')
  process.exit(100)
}
appendFileSync(process.env.FAKE_APT_LOG, process.argv.slice(2).join(' ') + ' | ' + uris.join(',') + '\\n')
`
const FAKE_PLAYWRIGHT_CLI = `const { spawnSync } = require('node:child_process')
const args = process.argv.slice(2)
if (args[0] === 'install-deps' || args.includes('--with-deps')) {
  const commands = 'apt-get update&& apt-get install -y --no-install-recommends libnss3 libasound2t64'
  const result = process.env.FAKE_ROOT === '1'
    ? spawnSync('sh', ['-c', commands], { stdio: 'inherit' })
    : spawnSync('sudo', ['--', 'sh', '-c', commands], { stdio: 'inherit' })
  if (result.status !== 0) { console.error('Installation process exited with code: ' + result.status); process.exit(1) }
}
`

const FAKE_DISPATCH = `import { spawnSync } from 'node:child_process'
const { command, args, cwd } = JSON.parse(process.env.FAKE_DISPATCH)
const env = { ...process.env }
delete env.FAKE_DISPATCH
const result = spawnSync(command, args, { cwd, env, stdio: 'inherit' })
if (result.error) console.error(result.error.message)
process.exit(result.status ?? 1)
`

function aptSystem(t, { sources = { 'ubuntu.sources': UBUNTU_SOURCES, 'microsoft-prod.sources': MICROSOFT_SOURCES }, sudo = true, root: asRoot = false } = {}) {
  const root = fixture(t)
  writeFileSync(join(root, 'node_modules/playwright/cli.js'), FAKE_PLAYWRIGHT_CLI)
  writeFileSync(join(root, 'dispatch.mjs'), FAKE_DISPATCH)
  const bin = join(root, 'fake-bin')
  mkdirSync(bin)
  for (const [name, body] of [['apt-get', FAKE_APT_GET], ...(sudo ? [['sudo', FAKE_SUDO]] : [])]) {
    writeFileSync(join(bin, name), body)
    chmodSync(join(bin, name), 0o755)
  }
  const parts = join(root, 'etc-apt-sources.list.d')
  mkdirSync(parts)
  for (const [name, body] of Object.entries(sources)) writeFileSync(join(parts, name), body)
  const aptLog = join(root, 'apt.log')
  writeFileSync(aptLog, '')
  // 沒有 sudo 那一格:PATH 只留假 apt-get 與 node 所在的資料夾(系統的 sudo 不在上面)
  const PATH = sudo ? [bin, process.env.PATH].join(delimiter) : [bin, dirname(process.execPath)].join(delimiter)
  const environment = { PATH, HOME: join(root, 'home'), FAKE_APT_DEFAULT_PARTS: parts, FAKE_APT_LOG: aptLog, ...(asRoot ? { FAKE_ROOT: '1' } : {}) }
  const calls = []
  const reports = []
  const run = ({ registryPolicy = { closedNetwork: false } } = {}) => provisionPlaywrightBrowsers({
    root,
    withDeps: true,
    environment,
    trustArgs: [],
    registryPolicy,
    aptSourcePartsDir: parts,
    uid: asRoot ? 0 : 1001,
    report: (line) => reports.push(line),
    runner(command, args, options) {
      calls.push({ command, args, options })
      if (args[0] === '--version') return { status: 0, stdout: `Google Chrome for Testing ${BROWSER_VERSION}\n`, stderr: '' }
      // 被測程式叫的只有兩種:node 本身與 sudo。經 fixture 裡的 dispatch.mjs 照原樣執行(以被測程式給的 env.PATH 找 sudo = 假 sudo)
      assert.ok(command === process.execPath || command === 'sudo', command)
      const result = spawnSync(process.execPath, ['dispatch.mjs'], {
        cwd: root,
        env: { ...options.env, FAKE_DISPATCH: JSON.stringify({ command, args, cwd: options.cwd }) },
        shell: false,
        stdio: 'pipe',
        encoding: 'utf8',
      })
      if (result.status === 0 && args.includes('install') && !args.includes('install-deps')) provision(join(root, 'node_modules/playwright-core/.local-browsers'))
      return result
    },
  })
  const before = () => spawnSync(process.execPath, ['node_modules/playwright/cli.js', 'install', '--with-deps', 'chromium'], { cwd: root, env: environment, shell: false, encoding: 'utf8' })
  return { root, calls, reports, run, before, aptLog: () => readFileSync(aptLog, 'utf8') }
}

test('BL-587 同族:發行版簽章來源的判定(同 DS CI 那段 awk,多認 Debian 金鑰)', () => {
  assert.equal(isDistroSignedAptSource(UBUNTU_SOURCES), true)
  assert.equal(isDistroSignedAptSource(MICROSOFT_SOURCES), false)
  assert.equal(isDistroSignedAptSource('Types: deb\nURIs: http://deb.debian.org/debian\nSuites: bookworm\nComponents: main\nSigned-By: /usr/share/keyrings/debian-archive-keyring.gpg\n'), true, 'node 官方映像(Debian)')
  assert.equal(isDistroSignedAptSource(UBUNTU_SOURCES + '\n' + MICROSOFT_SOURCES), false, '同一檔混了第三方那一段')
  assert.equal(isDistroSignedAptSource('Types: deb\nURIs: http://archive.ubuntu.com/ubuntu/\nSuites: noble\nComponents: main\n'), false, '沒寫 Signed-By(靠全域金鑰)不算')
  assert.equal(isDistroSignedAptSource('# Types: deb\n# Signed-By: /usr/share/keyrings/ubuntu-archive-keyring.gpg\n'), false, '整份註解掉 = 0 段')
  assert.equal(isDistroSignedAptSource('types: deb\nsigned-by: /usr/share/keyrings/ubuntu-archive-keyring.gpg  \r\n'), true, '欄名大小寫、行尾空白照 awk')
})

test('BL-587 同族:假 403 來源 —— 改前(Playwright 原本的 --with-deps)紅、改後(apt 只讀發行版簽章的來源)綠', t => {
  const system = aptSystem(t)
  const before = system.before()
  assert.notEqual(before.status, 0, `改前必須紅(不然這個假系統重現不了 403):\n${before.stdout}${before.stderr}`)
  assert.match(before.stderr, /packages\.microsoft\.com.*403/)

  const result = system.run()
  assert.equal(result.status, 'ready')
  assert.equal(system.calls[0].command, 'sudo', '不是 root:sudo 之後的 Playwright 是 root,直接 sh -c 呼叫 apt 並繼承 APT_CONFIG')
  const aptConfigArg = system.calls[0].args.find((arg) => arg.startsWith('APT_CONFIG='))
  assert.ok(aptConfigArg, JSON.stringify(system.calls[0].args))
  assert.deepEqual(system.calls[0].args.slice(0, 2), ['--', 'env'])
  assert.deepEqual(system.calls[0].args.slice(-2), ['install-deps', 'chromium'])
  assert.deepEqual(system.calls[1].args.slice(-2), ['install', 'chromium'], '系統函式庫裝好之後只下載,不再帶 --with-deps(那會再讀一次全部來源)')
  assert.equal(system.calls[1].args.includes('--with-deps'), false)
  const log = system.aptLog()
  assert.match(log, /^update \| http:\/\/archive\.ubuntu\.com\/ubuntu\/,http:\/\/security\.ubuntu\.com\/ubuntu\/$/m)
  assert.match(log, /^install -y --no-install-recommends libnss3 libasound2t64 \| /m)
  assert.doesNotMatch(log, /microsoft/)
  assert.equal(existsSync(aptConfigArg.slice('APT_CONFIG='.length)), false, '暫存的 apt 設定用完就刪')
  assert.match(system.reports.join('\n'), /apt 只讀發行版套件庫金鑰簽章的來源\(ubuntu\.sources\)/)
  assert.equal(readFileSync(join(system.root, 'etc-apt-sources.list.d/microsoft-prod.sources'), 'utf8'), MICROSOFT_SOURCES, '系統的來源設定不動')
})

test('BL-587 同族:root(容器)直接帶 APT_CONFIG;沒有發行版簽章來源 / 不是 root 又沒 sudo → 照原本的 --with-deps,closedNetwork 取捨不變', t => {
  const container = aptSystem(t, { root: true })
  assert.equal(container.run().status, 'ready')
  assert.equal(container.calls[0].command, process.execPath)
  assert.deepEqual(container.calls[0].args.slice(-2), ['install-deps', 'chromium'])
  assert.ok(container.calls[0].options.env.APT_CONFIG)
  assert.doesNotMatch(container.aptLog(), /microsoft/)

  // 只有第三方來源:選不出 → 照 Playwright 原本的 --with-deps(與改前相同),403 照舊紅;closedNetwork 照舊只提醒
  const thirdPartyOnly = aptSystem(t, { sources: { 'microsoft-prod.sources': MICROSOFT_SOURCES } })
  assert.throws(() => thirdPartyOnly.run(), /^Error: Playwright setup failed:exit 1/)
  assert.deepEqual(thirdPartyOnly.calls[0].args.slice(-3), ['install', '--with-deps', 'chromium'])
  assert.match(thirdPartyOnly.reports.join('\n'), /沒有每一段都由發行版套件庫金鑰簽章的 \.sources 檔.*照 Playwright 原本的 --with-deps/)
  const closed = aptSystem(t, { sources: { 'microsoft-prod.sources': MICROSOFT_SOURCES } })
  const closedResult = closed.run({ registryPolicy: { closedNetwork: true, configPath: 'governance/npm-registry.json' } })
  assert.equal(closedResult.status, 'unavailable')
  assert.match(closedResult.notice, new RegExp(PLAYWRIGHT_BROWSER_NOTICE_CODE))
  assert.match(closedResult.notice, /這次未安裝成功.*npm run audit:a11y 的實際結果為準/, '宣告封閉網路時照「下載不到不讓 setup 失敗」,但要印出沒裝成、量不量得到看 audit:a11y,不默默當綠(BL-589 (3))')

  // 改後那條路的系統函式庫失敗也照 closedNetwork 取捨:宣告了 → 提醒;沒宣告 → 丟錯並指名是哪一步
  const depsFailClosed = aptSystem(t, { sources: { 'ubuntu.sources': UBUNTU_SOURCES.replace('archive.ubuntu.com', 'packages.microsoft.com') } })
  const depsClosed = depsFailClosed.run({ registryPolicy: { closedNetwork: true } })
  assert.equal(depsClosed.status, 'unavailable')
  assert.match(depsClosed.failure, /^install-deps\(系統函式庫\)exit 1/)
  assert.equal(depsFailClosed.calls.length, 1, '系統函式庫沒裝成就不下載')
  const depsFailOpen = aptSystem(t, { sources: { 'ubuntu.sources': UBUNTU_SOURCES.replace('archive.ubuntu.com', 'packages.microsoft.com') } })
  assert.throws(() => depsFailOpen.run(), /^Error: Playwright setup failed:install-deps\(系統函式庫\)exit 1/)

  const noSudo = aptSystem(t, { sudo: false })
  assert.throws(() => noSudo.run(), /Playwright setup failed/)
  assert.deepEqual(noSudo.calls[0].args.slice(-3), ['install', '--with-deps', 'chromium'])
  assert.match(noSudo.reports.join('\n'), /不是 root、也沒有 sudo/)
})
