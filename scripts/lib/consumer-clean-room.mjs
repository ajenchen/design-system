// 產品治理檢查(scripts/governance-check.mjs)的乾淨夾具:發布出去的範本 + 已安裝的設計系統,放在暫存資料夾裡,不碰本 repo。
// scripts/tests/test-consumer-governance.mjs 與 scripts/tests/test-consumer-content-debt.mjs 各建一份、各跑自己的那幾格(拆成兩支才能分到兩台機器)。
// 每次檢查前後比對整個夾具:檢查改了任何一個檔就丟錯(GOV-CHECK-PURITY)。
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { compareVersions } from '../../packages/design-system/tools/changes/ledger.mjs'
import { installProductThemeToolchain, installShippedDsSources, installShippedTokenFiles } from './shipped-token-files.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')

/** 建一份夾具。回路徑、跑檢查的函式與 cleanup;建到一半失敗會自己清掉。呼叫端用完一定要 cleanup */
export function createConsumerCleanRoom() {
  // 雲端容器設了 NODE_PATH 指向全域套件(裡面有 typescript),「專案裡沒裝 typescript」那一格就造不出來:夾具只准從自己的 node_modules 解析
  delete process.env.NODE_PATH
  const temp = realpathSync(mkdtempSync(join(realpathSync(tmpdir()), 'consumer-governance-')))
  const mirror = join(temp, 'repo')
  const checkScript = join(mirror, 'node_modules/@qijenchen/design-system/ds-canonical/fork/consumer/governance-check.mjs')
  const debtWriter = join(mirror, 'node_modules/@qijenchen/design-system/ds-canonical/fork/consumer/governance-content-debt.mjs')
  const privateCheckerRoot = join(temp, 'private-checker')
  const privateCheckScript = join(privateCheckerRoot, 'fork/consumer/governance-check.mjs')
  const sha = (buf) => createHash('sha256').update(buf).digest('hex')
  const snapshot = (dir) => {
    const rows = []
    const walk = (abs, rel = '') => {
      for (const name of readdirSync(abs).sort()) {
        const path = join(abs, name)
        const key = rel ? `${rel}/${name}` : name
        const st = statSync(path)
        if (st.isDirectory()) walk(path, key)
        else rows.push(`${key}:${st.mode & 0o777}:${sha(readFileSync(path))}`)
      }
    }
    walk(dir)
    return { digest: sha(rows.join('\n')), rows }
  }
  const runCheck = ({
    usePrivateChecker = false,
    injectPayloadEnvironmentAfterLaunch = false,
    injectLiveHookSwapAfterSnapshot = false,
    injectLiveSourceSwapAfterCapture = false,
    injectTransientReplayTimeoutAfterLaunch = false,
    injectPersistentReplayTimeoutAfterLaunch = false,
    splitReplayOutput = false,
    allowExpectedFixtureMutation = false,
    replayConcurrency = null,
    countReplayConcurrency = false,
    replayReference = false,
    previewChanges = false,
  } = {}) => {
    const before = snapshot(mirror)
    const useWrapper = (
      countReplayConcurrency
      || injectPayloadEnvironmentAfterLaunch
      || injectLiveHookSwapAfterSnapshot
      || injectLiveSourceSwapAfterCapture
      || injectTransientReplayTimeoutAfterLaunch
      || injectPersistentReplayTimeoutAfterLaunch
      || splitReplayOutput
    )
    const entrypoint = usePrivateChecker
      ? privateCheckScript
      : useWrapper
        ? join(root, 'scripts/test-fixtures/consumer-governance-payload-environment-wrapper.mjs')
        : checkScript
    const liveSwapRecord = join(temp, 'live-swap-record.json')
    rmSync(liveSwapRecord, { force: true })
    const concurrencyRecord = join(temp, 'replay-concurrency-record.json')
    rmSync(concurrencyRecord, { force: true })
    const run = spawnSync(process.execPath, [
      '--',
      entrypoint,
      '--repo',
      mirror,
      '--json',
      '--hooks-off',
      ...(injectTransientReplayTimeoutAfterLaunch ? ['--test-transient-replay-timeout'] : []),
      ...(splitReplayOutput ? ['--test-split-replay-output'] : []),
      ...(injectPersistentReplayTimeoutAfterLaunch ? ['--test-persistent-replay-timeout'] : []),
      ...(injectLiveHookSwapAfterSnapshot ? ['--test-live-hook-swap-after-snapshot'] : []),
      ...(injectLiveSourceSwapAfterCapture ? ['--test-live-source-swap-after-capture'] : []),
      ...(countReplayConcurrency ? ['--test-count-replay-concurrency'] : []),
      ...(replayConcurrency === null ? [] : ['--replay-concurrency', String(replayConcurrency)]),
      ...(replayReference ? ['--replay-reference'] : []),
      ...(previewChanges ? ['--preview-changes'] : []),
    ], {
      cwd: useWrapper ? mirror : root,
      encoding: 'utf8',
      env: {
        ...process.env,
        ...(previewChanges ? { CI: '', GITHUB_ACTIONS: '', GITLAB_CI: '' } : {}),
        TEST_LIVE_SWAP_RECORD: liveSwapRecord,
        TEST_REPLAY_CONCURRENCY_RECORD: concurrencyRecord,
      },
    })
    let concurrency = null
    if (existsSync(concurrencyRecord)) {
      concurrency = JSON.parse(readFileSync(concurrencyRecord, 'utf8'))
      rmSync(concurrencyRecord)
    }
    if (existsSync(liveSwapRecord)) {
      const record = JSON.parse(readFileSync(liveSwapRecord, 'utf8'))
      writeFileSync(record.path, Buffer.from(record.body, 'base64'))
      rmSync(liveSwapRecord)
    }
    const after = snapshot(mirror)
    if (before.digest !== after.digest && !allowExpectedFixtureMutation) {
      const beforeSet = new Set(before.rows)
      const afterSet = new Set(after.rows)
      const changed = [...before.rows.filter((row) => !afterSet.has(row)), ...after.rows.filter((row) => !beforeSet.has(row))].slice(0, 20)
      throw new Error(`GOV-CHECK-PURITY: check mutated fixture\n${changed.join('\n')}`)
    }
    let report = null
    try { report = JSON.parse(run.stdout) } catch { throw new Error(`governance check emitted invalid JSON:${run.stdout}\n${run.stderr}`) }
    return { status: run.status, report, stderr: run.stderr, concurrency }
  }
  const expectFailure = (ruleId) => {
    const result = runCheck()
    if (result.status === 0 || !result.report.diagnostics.some((d) => d.ruleId === ruleId)) {
      throw new Error(`expected ${ruleId} failure; got status=${result.status} diagnostics=${JSON.stringify(result.report.diagnostics)}`)
    }
    return result
  }
  /** 直接跑已裝的檢查器(不經 runCheck 的前後比對),要看原樣輸出、或它自己該拒絕的參數時用 */
  const runCheckScript = (args = [], options = {}) => spawnSync(process.execPath, ['--', checkScript, '--repo', mirror, '--hooks-off', ...args], { cwd: root, encoding: 'utf8', ...options })
  /** 內容欠債的登記工具(產品的 npm run governance:debt) */
  const runDebt = (...args) => spawnSync(process.execPath, ['--', debtWriter, '--repo', mirror, ...args], { cwd: root, encoding: 'utf8' })
  const cleanup = () => rmSync(temp, { recursive: true, force: true })
  try {
    const build = spawnSync(process.execPath, ['--', join(root, 'scripts/tools/build-published-template-mirror.mjs'), `--out=${mirror}`], { cwd: root, encoding: 'utf8' })
    if (build.status !== 0) throw new Error(`mirror build failed:${build.stdout}\n${build.stderr}`)

    const dsVersion = JSON.parse(readFileSync(join(root, 'packages/design-system/package.json'), 'utf8')).version
    const sbVersion = JSON.parse(readFileSync(join(root, 'packages/storybook-config/package.json'), 'utf8')).version
    const dsDest = join(mirror, 'node_modules/@qijenchen/design-system')
    const sbDest = join(mirror, 'node_modules/@qijenchen/storybook-config')
    mkdirSync(dsDest, { recursive: true })
    mkdirSync(join(dsDest, 'src/tokens'), { recursive: true })
    mkdirSync(sbDest, { recursive: true })
    cpSync(join(root, 'packages/design-system/package.json'), join(dsDest, 'package.json'))
    cpSync(join(root, 'packages/design-system/ds-canonical'), join(dsDest, 'ds-canonical'), { recursive: true })
    // 已安裝套件裡 hook 會讀的發布檔,放在跟 npm 包一樣的相對路徑 —— 清單與理由只住 scripts/lib/shipped-token-files.mjs,
    // 假 fork 夾具(test-fork-governance.mjs)取同一份(2026-11-20 A121-F7:A76 只補了 fork 夾具,這裡手抄的那份少了 layoutSpace.css →
    // GOV-CONTENT-002「layout-space token SSOT unavailable」,夜間 consumer-clean-room 因此紅;A123 r1 改成單一來源)。
    installShippedTokenFiles({ sourceDsRoot: join(root, 'packages/design-system'), installedDsRoot: dsDest })
    // 範本裡的 `@story-baseline:` 標記要在已安裝套件裡找得到範例(BL-715;清單與理由同住 scripts/lib/shipped-token-files.mjs)
    installShippedDsSources({ sourceDsRoot: join(root, 'packages/design-system'), installedDsRoot: dsDest })
    // 變更帳本(npm 包裡的 ds-changes.json):產品端「DS 待辦與暫時做法」檢查讀它的 backlog(2026-12-01,BL-066)。
    // 檢查器只算「≤ 已裝版本」的節;開版前(下一版的節比 package.json 新)把那一節併進已裝版本那一節 —— 出貨的套件兩者同版,
    // 這樣夾具帶到的是真實的補登資料,而不是被略過的一節。
    {
      const ledger = JSON.parse(readFileSync(join(root, 'packages/design-system/ds-changes.json'), 'utf8'))
      for (const [version, section] of Object.entries({ ...ledger.releases })) {
        if (compareVersions(version, dsVersion) <= 0) continue
        const target = (ledger.releases[dsVersion] ??= { changes: [] })
        for (const [key, list] of Object.entries(section)) if (Array.isArray(list)) target[key] = [...(target[key] || []), ...list]
        delete ledger.releases[version]
      }
      writeFileSync(join(dsDest, 'ds-changes.json'), JSON.stringify(ledger, null, 2) + '\n')
    }
    cpSync(join(root, 'packages/storybook-config/package.json'), join(sbDest, 'package.json'))
    const mirrorPkg = JSON.parse(readFileSync(join(mirror, 'package.json'), 'utf8'))
    const exactNpmVersion = mirrorPkg.devDependencies?.npm
    if (!/^\d+\.\d+\.\d+$/.test(exactNpmVersion || '')) throw new Error('mirror fixture must pin an exact npm runtime')
    writeFileSync(join(mirror, 'package-lock.json'), JSON.stringify({
      name: mirrorPkg.name,
      version: mirrorPkg.version,
      lockfileVersion: 3,
      requires: true,
      packages: {
        '': {
          name: mirrorPkg.name,
          version: mirrorPkg.version,
          dependencies: mirrorPkg.dependencies,
          devDependencies: mirrorPkg.devDependencies,
          engines: mirrorPkg.engines,
        },
        'node_modules/@qijenchen/design-system': {
          version: dsVersion,
          resolved: `https://registry.npmjs.org/@qijenchen/design-system/-/design-system-${dsVersion}.tgz`,
          integrity: 'sha512-A3eSBeF7eSqCa3kuXymOstWCI9uLMcNxZY7glJosUTnvLJMsV9w6V8Ikirx08w6ch5bYT6BbUsQmJMyEkCfdDA==',
        },
        'node_modules/@qijenchen/storybook-config': {
          version: sbVersion,
          resolved: `https://registry.npmjs.org/@qijenchen/storybook-config/-/storybook-config-${sbVersion}.tgz`,
          integrity: 'sha512-iHw7rkpzKfsxCJdM+OBajcDn2RlUg+7WkGHW+jT2e1LNaAwWFCNgrnBQzvCeVOs7n+nsqWanrOxjRW2CaC9S3Q==',
        },
        'node_modules/npm': {
          version: exactNpmVersion,
          resolved: `https://registry.npmjs.org/npm/-/npm-${exactNpmVersion}.tgz`,
          integrity: 'sha512-A3eSBeF7eSqCa3kuXymOstWCI9uLMcNxZY7glJosUTnvLJMsV9w6V8Ikirx08w6ch5bYT6BbUsQmJMyEkCfdDA==',
          dev: true,
          bin: { npm: 'bin/npm-cli.js' },
        },
      },
    }, null, 2) + '\n')

    // BL-431:GOV-UNDEFINED-UTILITY-001 用產品 repo 自己裝的 typescript / Tailwind 編譯器與已裝 DS 的主題 CSS(清單與理由只住
    // scripts/lib/shipped-token-files.mjs)。
    installProductThemeToolchain({ sourceRepoRoot: root, productRoot: mirror, installedDsRoot: dsDest })
    return { root, temp, mirror, dsDest, dsVersion, checkScript, privateCheckerRoot, sha, runCheck, runCheckScript, runDebt, expectFailure, cleanup }
  } catch (error) {
    cleanup()
    throw error
  }
}
