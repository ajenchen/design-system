#!/usr/bin/env node
// @implements AGENTS.md#本專案 AI 治理核心 「強制層 = provider-neutral governance verifier、受保護 CI 與外部 required check;只有這些控制實際啟用且證據綁定當次 commit 才可宣稱 compliant」
// Clean-room positive/negative fixtures for scripts/governance-check.mjs.

import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { runNodeWherePermissionBitsBind } from '../lib/permission-bits.mjs'
import { compareUtf8Bytes } from '../lib/provider-lifecycle.mjs'
import { compareVersions } from '../../packages/design-system/tools/changes/ledger.mjs'
import { installProductThemeToolchain, installShippedDsSources, installShippedTokenFiles, shippedDsSourceFilter } from '../lib/shipped-token-files.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
// 雲端容器設了 NODE_PATH 指向全域套件(裡面有 typescript),「專案裡沒裝 typescript」那一格就造不出來:夾具只准從自己的 node_modules 解析
delete process.env.NODE_PATH
const PROPOSED_REPLAY_SHELL_FIXTURE = join(
  root,
  'scripts/test-fixtures/transitive-execution/consumer-governance-proposed-replay.sh',
)
const PROPOSED_REPLAY_NODE_FIXTURE = join(
  root,
  'scripts/test-fixtures/transitive-execution/consumer-governance-proposed-replay.mjs',
)
const temp = realpathSync(mkdtempSync(join(realpathSync(tmpdir()), 'consumer-governance-')))
const mirror = join(temp, 'repo')
const checkScript = join(mirror, 'node_modules/@qijenchen/design-system/ds-canonical/fork/consumer/governance-check.mjs')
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
const freezePrivateCheckerSnapshot = (source, snapshotRoot) => {
  mkdirSync(snapshotRoot, { recursive: false })
  const snapshotFork = join(snapshotRoot, 'fork')
  cpSync(source, snapshotFork, { recursive: true })
  const directories = []
  const visit = path => {
    const info = lstatSync(path)
    if (info.isSymbolicLink()) throw new Error(`private checker fixture contains a symlink:${path}`)
    if (info.isDirectory()) {
      directories.push(path)
      for (const name of readdirSync(path)) visit(join(path, name))
      return
    }
    if (!info.isFile()) throw new Error(`private checker fixture contains an unsupported entry:${path}`)
    chmodSync(path, (info.mode & 0o111) === 0 ? 0o400 : 0o500)
  }
  visit(snapshotRoot)
  for (const directory of directories.reverse()) chmodSync(directory, 0o500)
  return {
    checker: join(snapshotFork, 'consumer/governance-check.mjs'),
    cleanup() {
      const thaw = path => {
        chmodSync(path, 0o700)
        for (const name of readdirSync(path)) {
          const child = join(path, name)
          if (lstatSync(child).isDirectory()) thaw(child)
        }
      }
      thaw(snapshotRoot)
      rmSync(snapshotRoot, { recursive: true, force: true })
    },
  }
}
const expectFailure = (ruleId) => {
  const result = runCheck()
  if (result.status === 0 || !result.report.diagnostics.some((d) => d.ruleId === ruleId)) {
    throw new Error(`expected ${ruleId} failure; got status=${result.status} diagnostics=${JSON.stringify(result.report.diagnostics)}`)
  }
  return result
}

// 對照組(0.1.0-beta.168 ci3 規格核對必修 1):夾具放哪些 DS 原始碼要跟著 package.json files 走,不得是平行抄本。
// 用真的 files 與 src 底下真的檔判一次;files 多一條排除(!src/**/*.stories.tsx)→ 夾具跟著少、而且少的正好是範例檔;
// files 寫法判讀不了 → 丟錯。三格都在建夾具之前、幾秒內判完,弄壞(例:filter 不看 files 的排除)只紅這裡。
{
  const dsRoot = join(root, 'packages/design-system')
  const files = JSON.parse(readFileSync(join(dsRoot, 'package.json'), 'utf8')).files
  const sources = []
  const walk = (abs, rel) => {
    for (const name of readdirSync(abs).sort()) {
      const childRel = `${rel}/${name}`
      if (statSync(join(abs, name)).isDirectory()) walk(join(abs, name), childRel)
      else sources.push(childRel)
    }
  }
  walk(join(dsRoot, 'src'), 'src')
  const placed = sources.filter(shippedDsSourceFilter(files))
  const stories = placed.filter((path) => path.endsWith('.stories.tsx'))
  if (!placed.includes('src/components/Button/button.tsx') || stories.length === 0) {
    throw new Error(`shipped DS source control: real files must place button.tsx and the stories(placed ${placed.length}, stories ${stories.length})`)
  }
  const narrowed = sources.filter(shippedDsSourceFilter([...files, '!src/**/*.stories.tsx']))
  const dropped = placed.filter((path) => !narrowed.includes(path))
  if (narrowed.length !== placed.length - stories.length || dropped.some((path) => !path.endsWith('.stories.tsx'))) {
    throw new Error(`shipped DS source control: one more files exclusion must drop exactly the ${stories.length} stories(placed ${placed.length} → ${narrowed.length}, dropped non-story ${dropped.filter((path) => !path.endsWith('.stories.tsx')).join(', ') || 'none'})`)
  }
  let unreadable = null
  try { shippedDsSourceFilter([...files, 'src/[ab].ts']) } catch (error) { unreadable = error }
  if (!unreadable) throw new Error('shipped DS source control: unreadable files entry must throw instead of guessing')
  console.log(`✅ control: fixture DS sources follow package.json files(${placed.length} 檔;多一條 !src/**/*.stories.tsx → ${narrowed.length},少 ${stories.length} 個範例檔;判讀不了的寫法丟錯)`)
}

// 升版逐條交代(dsUpgrade):沒寫完 / 沒做 → 擋(GOV-DS-UPGRADE-001 / 002)、形狀不對 → 擋(GOV-BACKLOG-001);寫完、沒升過版、退版 → 不擋。
// 單獨跑:--upgrade-account。每一格都有對照:交代完 → 沒有提醒;升過版沒紀錄 → 提醒,從沒升過 → 沒有。
const upgradeAccountCases = async (dsDest) => {
  const { runClosedGit } = await import('../lib/closed-tool-execution.mjs')
  const backlogPath = join(mirror, 'governance/backlog/items.json')
  const manifestPath = join(mirror, 'package.json')
  const seeded = readFileSync(backlogPath)
  const manifestBytes = readFileSync(manifestPath)
  const installed = JSON.parse(readFileSync(join(dsDest, 'package.json'), 'utf8')).version
  const write = (dsUpgrade) => writeFileSync(backlogPath, JSON.stringify({ schemaVersion: 1, items: [{ id: 'ORD-1', title: '北區訂單清單的列距', status: 'open' }], dsUpgrade }, null, 2) + '\n')
  const findings = (result) => result.report.diagnostics.filter((d) => d.ruleId.startsWith('GOV-DS-UPGRADE-'))
  const auto = { clear: [], checked: [] }
  const finished = [
    { id: '0.1.0-beta.2/order-list.rows', outcome: 'changed', note: 'apps/template/src/OrderList.tsx' },
    { id: '0.1.0-beta.2/panel.flush', outcome: 'not-applicable', note: '這個產品沒有整頁面板' },
    { id: '0.1.0-beta.2/map.zoom', outcome: 'backlog', item: 'ORD-1' },
  ]
  try {
    write({ from: '0.1.0-beta.1', to: installed, entries: finished, auto })
    const complete = runCheck()
    if (complete.status !== 0 || findings(complete).length || complete.report.evidence?.dsUpgradeAccount?.entries !== 3) {
      throw new Error(`a finished upgrade record must pass:${complete.status}\n${JSON.stringify(complete.report.diagnostics)}`)
    }
    write({ from: '0.1.0-beta.1', to: '0.1.0-beta.2', entries: [
      { id: '0.1.0-beta.2/order-list.rows', outcome: 'pending' },
      { id: '0.1.0-beta.2/panel.flush', outcome: 'not-applicable' },
      { ...finished[2], item: 'ORD-9' },
      { ...finished[0], id: '0.1.0-beta.2/notify.duration' },
    ], auto })
    const open = runCheck()
    const openIds = open.report.evidence?.dsUpgradeAccount?.unanswered
    const byRule = Object.fromEntries(findings(open).map((d) => [d.ruleId, d]))
    if (open.status === 0 || JSON.stringify(openIds) !== JSON.stringify(['0.1.0-beta.2/order-list.rows', '0.1.0-beta.2/panel.flush', '0.1.0-beta.2/map.zoom'])
      || byRule['GOV-DS-UPGRADE-001']?.severity !== 'BLOCKER' || !byRule['GOV-DS-UPGRADE-001'].message.includes('3 of 4')
      || !byRule['GOV-DS-UPGRADE-001'].message.includes('npm ci --legacy-peer-deps --ignore-scripts') || !byRule['GOV-DS-UPGRADE-002']?.message.includes('npm ci --legacy-peer-deps --ignore-scripts')
      || byRule['GOV-DS-UPGRADE-002']?.severity !== 'BLOCKER' || !byRule['GOV-DS-UPGRADE-002'].message.includes(installed)) {
      throw new Error(`unanswered entries and an outdated record must block:${open.status}\n${JSON.stringify(open.report.diagnostics)}\n${JSON.stringify(openIds)}`)
    }
    write({ from: '0.1.0-beta.1', to: '9.9.9', entries: [{ id: '9.9.9/order-list.rows', outcome: 'pending' }], auto })
    const rolledBack = runCheck()
    if (rolledBack.status !== 0 || findings(rolledBack).length) throw new Error(`a rollback below the recorded version has nothing to account for:${rolledBack.status}\n${JSON.stringify(rolledBack.report.diagnostics)}`)
    write({ from: '0.1.0-beta.1', to: installed, entries: [{ id: '0.1.0-beta.2/order-list.rows', outcome: 'later' }], auto })
    const shape = expectFailure('GOV-BACKLOG-001')
    if (!JSON.stringify(shape.report.diagnostics).includes('dsUpgrade.entries[0].outcome')) throw new Error(`a malformed upgrade record must block by field:${JSON.stringify(shape.report.diagnostics)}`)
    writeFileSync(backlogPath, seeded)

    const git = (...argv) => {
      const at = '2026-01-01T00:00:00Z'
      const result = runClosedGit(argv, { cwd: mirror, gitIdentity: { authorName: 'Template', committerName: 'Template', authorEmail: 'fixture@example.invalid', committerEmail: 'fixture@example.invalid', authorDate: at, committerDate: at } })
      if (result.status !== 0) throw new Error(`fixture git ${argv[0]} failed:${result.stderr}`)
      return result.stdout.trim()
    }
    const commit = (...parent) => { git('add', '-A'); const id = git('commit-tree', git('write-tree'), ...parent.flatMap((p) => ['-p', p]), '-m', 'fixture'); git('update-ref', 'HEAD', id); return id }
    git('init', '-q')
    try {
      const only = commit()
      const fresh = runCheck()
      if (findings(fresh).length || fresh.report.evidence.dsUpgradeUnseen) throw new Error(`a repository that never upgraded must not be blocked:${JSON.stringify(findings(fresh))}`)
      writeFileSync(manifestPath, manifestBytes.toString('utf8').replace(`"@qijenchen/design-system": "${installed}"`, '"@qijenchen/design-system": "0.1.0-beta.1"'))
      const old = commit(only)
      writeFileSync(manifestPath, manifestBytes)
      const bumped = commit(old)
      const upgraded = runCheck()
      const [finding] = findings(upgraded)
      if (fresh.status !== 0 || upgraded.status === 0 || finding?.ruleId !== 'GOV-DS-UPGRADE-002' || finding.severity !== 'BLOCKER' || !finding.message.includes('--from 0.1.0-beta.1')) {
        throw new Error(`an upgrade in Git history without a record must block and name its start version:${upgraded.status}\n${JSON.stringify(upgraded.report.diagnostics)}`)
      }
      // CI 的淺層簽出(.git/shallow 列出的 commit 看不到上層)
      const shallowCheck = (...boundary) => {
        writeFileSync(join(mirror, '.git/shallow'), `${boundary.join('\n')}\n`)
        try { return runCheck() } finally { rmSync(join(mirror, '.git/shallow'), { force: true }) }
      }
      const unseen = (result) => result.report.evidence.dsUpgradeUnseen
      const depthOne = shallowCheck(bumped)
      if (depthOne.status !== 0 || findings(depthOne).length || !unseen(depthOne)) throw new Error(`a checkout that cannot show the earlier version must pass and say it did not check:${depthOne.status}\n${JSON.stringify(depthOne.report.evidence.dsUpgradeUnseen)}`)
      writeFileSync(join(mirror, '.git/shallow'), `${bumped}\n`)
      const text = spawnSync(process.execPath, ['--', checkScript, '--repo', mirror, '--hooks-off'], { cwd: root, encoding: 'utf8' })
      rmSync(join(mirror, '.git/shallow'), { force: true })
      if (text.status !== 0 || !text.stdout.includes('這次看不到舊版號,沒有查升版交代')) throw new Error(`the text report must say the upgrade record was not checked:${text.status}\n${text.stdout}`)
      // 範本倉庫:程式檔全部跟已裝版本附的範本一字不差 → 沒有產品自己的程式要交代;多一個產品自己的檔、或清單是別的版本 → 照擋
      const shippedManifest = join(dsDest, 'product-template/manifest.json')
      const ownScreen = join(mirror, 'apps/template/src/OrderSummary.tsx')
      const hadManifest = existsSync(shippedManifest) ? readFileSync(shippedManifest) : null
      const shippedFiles = git('ls-files').split('\n').filter((path) => /\.(?:[cm]?[jt]sx?|css|html)$/.test(path) && !path.startsWith('node_modules/'))
        .map((path) => ({ path, sha256: sha(readFileSync(join(mirror, path))), mode: '644' }))
      const shipManifest = (designSystemVersion) => { mkdirSync(dirname(shippedManifest), { recursive: true }); writeFileSync(shippedManifest, JSON.stringify({ schemaVersion: 1, designSystemVersion, files: shippedFiles })) }
      try {
        shipManifest(installed)
        const templateOnly = runCheck()
        if (templateOnly.status !== 0 || findings(templateOnly).length || !templateOnly.report.evidence.dsUpgradeOnlyShippedTemplate) throw new Error(`the template repository itself has nothing to account for:${templateOnly.status}\n${JSON.stringify(templateOnly.report.diagnostics)}`)
        writeFileSync(ownScreen, 'export const OrderSummary = () => <p>北區訂單</p>\n')
        const ownCode = runCheck()
        if (ownCode.status === 0 || findings(ownCode)[0]?.ruleId !== 'GOV-DS-UPGRADE-002') throw new Error(`one product-owned file must bring the upgrade record back:${ownCode.status}\n${JSON.stringify(ownCode.report.diagnostics)}`)
        rmSync(ownScreen)
        shipManifest('0.1.0-beta.1')
        const otherVersion = runCheck()
        if (otherVersion.status === 0 || findings(otherVersion)[0]?.ruleId !== 'GOV-DS-UPGRADE-002') throw new Error(`a template list of another version proves nothing:${otherVersion.status}`)
      } finally {
        rmSync(ownScreen, { force: true })
        if (hadManifest) writeFileSync(shippedManifest, hadManifest)
        else rmSync(dirname(shippedManifest), { recursive: true, force: true })
      }
    } finally {
      rmSync(join(mirror, '.git'), { recursive: true, force: true })
    }
  } finally {
    writeFileSync(backlogPath, seeded)
    writeFileSync(manifestPath, manifestBytes)
  }
  console.log('✅ upgrade accounting: a finished record passes; unanswered / outdated / missing records block (GOV-DS-UPGRADE-001/002); a shallow checkout says it did not check; a repository that never upgraded, rolled back, or is still the shipped template passes; a malformed record blocks (GOV-BACKLOG-001)')
}

suite: try {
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

  // 2026-11-27(上游判定 B2(a) / B3):Verify consumer 的 timeout-minutes 要依一次 hooks-off 全量重播的實測秒數定,這裡印出來(template 規模)。
  // Opt-in local replay regression. Uses the same isolated template, shipped checker,
  // manifest and purity check as the full suite, without another release-gate run.
  if (process.argv.includes('--upgrade-account')) {
    await upgradeAccountCases(dsDest)
    break suite
  }
  if (process.argv.includes('--preview-smoke')) {
    const { default: assert } = await import('node:assert/strict')
    const { runClosedGit } = await import('../lib/closed-tool-execution.mjs')
    const { replayPathInScope } = await import('../lib/replay-path-scope.mjs')
    const git = (...argv) => {
      const result = runClosedGit(argv, {
        cwd: mirror,
        gitIdentity: {
          authorName: 'Template', committerName: 'Template',
          authorEmail: 'fixture@example.invalid', committerEmail: 'fixture@example.invalid',
          authorDate: '2026-01-01T00:00:00Z', committerDate: '2026-01-01T00:00:00Z',
        },
      })
      assert.equal(result.status, 0, result.stderr)
      return result.stdout.trim()
    }
    assert(!existsSync(join(mirror, '.git')))
    git('init', '-q')
    git('add', '-A')
    const head = git('commit-tree', git('write-tree'), '-m', 'disposable fixture')
    git('update-ref', 'HEAD', head)
    const app = 'apps/template/src/App.tsx'
    const extra = 'apps/template/src/試驗 檔案.tsx'
    const css = 'apps/template/src/樣式 案例.css'
    const cssExpected = JSON.parse(readFileSync(join(dsDest, 'ds-canonical/fork/manifest.json'), 'utf8')).ciReplay
      .filter(hook => replayPathInScope(css, hook.pathSuffixes)).map(hook => hook.event + ':' + (hook.sourceHook || hook.file)).sort()
    assert(cssExpected.length > 0)
    for (const [radius, status] of [['6px/4px', 1], ['var(--radius-md)', 3]]) {
      writeFileSync(join(mirror, css), '.probe { border-radius: ' + radius + '; }\n')
      if (status === 1) git('add', '--', css)
      const probe = runCheck({ previewChanges: true })
      assert.equal(probe.report.kind, 'governance-preview')
      assert.equal(probe.report.attestationDigest, null)
      assert.equal(probe.report.complete, false)
      assert.equal(probe.report.ok, false)
      assert.deepEqual(probe.report.files, [css])
      assert.deepEqual(probe.report.timing.replay.hooks.map(h => h.hook).sort(), cssExpected)
      assert.equal(probe.status, status, JSON.stringify(probe.report.diagnostics))
      assert.equal(probe.report.previewClean, status === 3)
      if (status === 1) assert(probe.report.diagnostics.some(d => d.severity === 'BLOCKER' && d.message.includes(css)))
      console.log(JSON.stringify({ radius, status, report: probe.report }))
    }
    git('restore', '--staged', '--', css)
    rmSync(join(mirror, css))
    const entry = 'apps/template/src/globals.css'
    const consumer = 'apps/template/src/InvoiceStatusRow.tsx'
    const theme = readFileSync(join(mirror, entry), 'utf8')
    const custom = theme + '\n@utility text-fg-placeholder { color: currentColor; }\n'
    assert(!existsSync(join(mirror, consumer)))
    writeFileSync(join(mirror, consumer), 'export const Status = () => <span className="text-fg-placeholder">Pending</span>\n')
    writeFileSync(join(mirror, entry), custom)
    git('add', '--', entry, consumer)
    const themed = git('commit-tree', git('write-tree'), '-p', head, '-m', 'theme and consumer')
    git('update-ref', 'HEAD', themed, head)
    for (const missing of [true, false]) {
      writeFileSync(join(mirror, entry), (missing ? theme : custom) + '\n/* test edit */\n')
      const result = runCheck({ previewChanges: true })
      console.log(JSON.stringify({ missing, status: result.status, report: result.report }))
      assert.deepEqual(result.report.files, [entry])
      assert.equal(result.report.kind, 'governance-preview')
      assert.equal(result.report.previewClean, !missing)
      assert.equal(result.report.attestationDigest, null)
      assert.equal(result.report.complete, false)
      assert.equal(result.report.ok, false)
      assert.equal(result.report.diagnostics.some(d => d.ruleId === 'GOV-UNDEFINED-UTILITY-001' && d.message.includes(consumer)), missing)
      assert.equal(result.status, missing ? 1 : 3, JSON.stringify(result.report.diagnostics))
    }
    git('update-ref', 'HEAD', head, themed)
    git('restore', '--source=HEAD', '--staged', '--worktree', '--', entry, consumer)
    writeFileSync(join(mirror, app), '\n// Local preview fixture.\n', { flag: 'a' })
    const check = () => runCheck({ previewChanges: true })
    const clean = check()
    assert.equal(clean.status, 3)
    assert.equal(clean.report.previewClean, true)
    assert.equal(clean.report.complete, false)
    assert.equal(clean.report.ok, false)
    assert.equal(clean.report.attestationDigest, null)
    assert.deepEqual(clean.report.files, [app])
    const manifest = JSON.parse(readFileSync(join(dsDest, 'ds-canonical/fork/manifest.json'), 'utf8'))
    const expected = manifest.ciReplay.filter(hook => replayPathInScope(app, hook.pathSuffixes))
      .map(hook => `${hook.event}:${hook.sourceHook || hook.file}`).sort()
    assert(expected.length > 0)
    assert.equal(clean.report.hookExecutions, expected.length)
    assert.deepEqual(clean.report.timing.replay.hooks.map(item => item.hook).sort(), expected)
    git('add', '--', app)
    writeFileSync(join(mirror, extra), 'export const bad: any = 42\n')
    const bad = check()
    assert.equal(bad.status, 1)
    assert.equal(bad.report.attestationDigest, null)
    assert.deepEqual(bad.report.files, [app, extra])
    assert(bad.report.diagnostics.some(d => d.severity === 'BLOCKER' && d.message.includes(extra)))
    // Unknown input invalidates the selection. The full report must match the
    // standard invocation even when it fails, with no preview receipt.
    writeFileSync(join(mirror, css), '.probe { border-radius: 6px/4px; }\n')
    writeFileSync(join(mirror, 'preview-probe.txt'), 'unscoped change\n')
    const fallback = check()
    const standard = runCheck()
    assert.equal(fallback.status, 1)
    assert.equal(fallback.status, standard.status)
    assert(standard.report.attestationDigest)
    assert(standard.report.diagnostics.some(d => d.severity === 'BLOCKER' && d.message.includes(css)))
    assert.equal(fallback.report.attestationDigest, standard.report.attestationDigest)
    assert.deepEqual(fallback.report.diagnostics, standard.report.diagnostics)
    assert.deepEqual(fallback.report.evidence.staticReplay, standard.report.evidence.staticReplay)
    console.log(`✅ consumer preview: ${expected.length} hook runs, staged + untracked violation, full fallback parity`)
    break suite
  }
  const positiveStarted = Date.now()
  const positive = runCheck()
  const positiveSeconds = ((Date.now() - positiveStarted) / 1000).toFixed(1)
  if (positive.status !== 0 || !positive.report.ok || positive.report.hooksRequired !== false) {
    throw new Error(`positive clean-room failed:${JSON.stringify(positive.report, null, 2)}`)
  }
  if (positive.report.evidence?.staticReplay?.skippedForPreexistingBlocker !== false
    || !(positive.report.evidence?.staticReplay?.hookExecutions > 0)) {
    throw new Error(`positive clean-room did not execute the complete replay:${JSON.stringify(positive.report.evidence?.staticReplay)}`)
  }
  console.log(`✅ positive: hooks-off immutable snapshot PASS(${positive.report.attestationDigest.slice(0, 16)})(一次全量重播 ${positiveSeconds} 秒、hook 執行 ${positive.report.evidence.staticReplay.hookExecutions} 次)`)

  const privateChecker = freezePrivateCheckerSnapshot(join(dsDest, 'ds-canonical/fork'), privateCheckerRoot)
  try {
    const privatePositive = runCheck({ usePrivateChecker: true })
    if (privatePositive.status !== 0 || !privatePositive.report.ok) {
      throw new Error(`authenticated private checker snapshot failed mode-aware provider skill parity:${JSON.stringify(privatePositive.report, null, 2)}`)
    }
    console.log(`✅ positive: authenticated private checker snapshot preserves provider skill mode parity(${privatePositive.report.attestationDigest.slice(0, 16)})`)
  } finally {
    privateChecker.cleanup()
  }

  const outputTransportPath = join(
    dsDest,
    'ds-canonical/fork/launchers/provider-hook-output-transport.mjs',
  )
  const outputTransportBytes = readFileSync(outputTransportPath)
  try {
    writeFileSync(
      outputTransportPath,
      Buffer.concat([
        outputTransportBytes,
        Buffer.from('\nprocess.stderr.write("UNVERIFIED_OUTPUT_TRANSPORT_EXECUTED\\\\n")\n'),
      ]),
    )
    const blockedTransport = runCheck()
    if (
      blockedTransport.status === 0
      || blockedTransport.report.ok
      || !blockedTransport.report.diagnostics.some((item) => item.ruleId === 'GOV-CORPUS-003')
      || blockedTransport.report.evidence?.staticReplay?.skippedForPreexistingBlocker !== true
      || blockedTransport.stderr.includes('UNVERIFIED_OUTPUT_TRANSPORT_EXECUTED')
    ) {
      throw new Error(
        `unverified output transport loaded before preexisting corpus blocker:${JSON.stringify({
          status: blockedTransport.status,
          report: blockedTransport.report,
          stderr: blockedTransport.stderr,
        })}`,
      )
    }
  } finally {
    writeFileSync(outputTransportPath, outputTransportBytes)
  }
  console.log('✅ negative: unverified output transport is never loaded before a preexisting corpus blocker')

  const liveHookSwap = runCheck({ injectLiveHookSwapAfterSnapshot: true })
  const liveHookSwapDiagnostic = liveHookSwap.report.diagnostics.find((item) => (
    item.ruleId === 'GOV-CONTENT-002'
    && item.evidence?.includes('live replay corpus changed after authenticated snapshot:')
  ))
  if (
    liveHookSwap.status === 0
    || liveHookSwap.report.ok
    || !liveHookSwapDiagnostic
    || liveHookSwap.stderr.includes('LIVE_HOOK_SWAP_EXECUTED')
  ) {
    throw new Error(
      `live hook swap did not execute only the authenticated snapshot and fail final CAS:${JSON.stringify({
        status: liveHookSwap.status,
        report: liveHookSwap.report,
        stderr: liveHookSwap.stderr,
      })}`,
    )
  }
  console.log('✅ negative: live hook swap cannot affect the authenticated replay snapshot and fails final CAS')

  const liveSourceSwap = runCheck({ injectLiveSourceSwapAfterCapture: true })
  const liveSourceSwapDiagnostic = liveSourceSwap.report.diagnostics.find((item) => (
    item.ruleId === 'GOV-CONTENT-002'
    && item.message.includes('changed after its authenticated replay')
  ))
  if (liveSourceSwap.status === 0 || liveSourceSwap.report.ok || !liveSourceSwapDiagnostic) {
    throw new Error(
      `live source swap after replay capture did not fail closed:${JSON.stringify({
        status: liveSourceSwap.status,
        report: liveSourceSwap.report,
        stderr: liveSourceSwap.stderr,
      })}`,
    )
  }
  console.log('✅ negative: live source swap after authenticated replay capture fails final source CAS')

  const shrinkwrapPath = join(mirror, 'npm-shrinkwrap.json')
  writeFileSync(shrinkwrapPath, '{"lockfileVersion":3,"packages":{}}\n')
  expectFailure('GOV-LOCK-001')
  rmSync(shrinkwrapPath)
  console.log('✅ negative: hooks-off gate rejects root npm shrinkwrap and preserves package-lock as the sole dependency SSOT')

  const payloadTransport = runCheck({ injectPayloadEnvironmentAfterLaunch: true })
  if (payloadTransport.status !== 0 || !payloadTransport.report.ok) {
    throw new Error(`payload-free child environment failed:${JSON.stringify(payloadTransport.report, null, 2)}`)
  }
  console.log('✅ positive: inherited payload, trust, runtime-state, provider, and hostile child-startup variables are scrubbed')

  const transientTimeout = runCheck({ injectTransientReplayTimeoutAfterLaunch: true, replayConcurrency: 2, countReplayConcurrency: true })
  if (
    transientTimeout.status !== 0
    || !transientTimeout.report.ok
    || transientTimeout.concurrency?.peak !== 2
    || transientTimeout.concurrency.children !== positive.report.evidence.staticReplay.hookExecutions + 1
    || transientTimeout.report.attestationDigest !== positive.report.attestationDigest
    || transientTimeout.stderr.trim() !== 'TEST_TRANSIENT_REPLAY_TIMEOUT_INJECTED'
  ) {
    throw new Error(
      `one bounded ETIMEDOUT retry was not deterministic:${JSON.stringify({
        status: transientTimeout.status,
        concurrency: transientTimeout.concurrency,
        ok: transientTimeout.report.ok,
        expectedDigest: positive.report.attestationDigest,
        actualDigest: transientTimeout.report.attestationDigest,
        diagnostics: transientTimeout.report.diagnostics,
        staticReplay: transientTimeout.report.evidence?.staticReplay,
        stderr: transientTimeout.stderr,
      })}`,
    )
  }
  console.log('✅ positive: one transient replay ETIMEDOUT is retried once without changing evidence')

  const persistentTimeout = runCheck({ injectPersistentReplayTimeoutAfterLaunch: true, replayConcurrency: 2 })
  const timeoutDiagnostic = persistentTimeout.report.diagnostics.find((diagnostic) => (
    diagnostic.ruleId === 'GOV-CONTENT-002'
    && diagnostic.message.startsWith('CI replay child execution failed for ')
  ))
  if (
    persistentTimeout.status === 0
    || persistentTimeout.report.ok
    || persistentTimeout.report.evidence?.staticReplay?.hookExecutions !== 1
    || persistentTimeout.stderr.trim() !== 'TEST_PERSISTENT_REPLAY_TIMEOUT_INJECTED=2'
    || !timeoutDiagnostic
    || !/^file=[^;]+;interpreter=(?:bash|python3|node);attempt=2\/2;timeoutMs=30000;error=ETIMEDOUT;signal=SIGKILL;executionIndex=1$/.test(
      timeoutDiagnostic.evidence || '',
    )
  ) {
    throw new Error(
      `persistent replay timeout did not fail closed after exactly two attempts:${JSON.stringify({
        status: persistentTimeout.status,
        report: persistentTimeout.report,
        stderr: persistentTimeout.stderr,
      })}`,
    )
  }
  console.log('✅ negative: persistent replay timeout fails closed after exactly one bounded retry with deterministic diagnostics')

  const overflow = runCheck({ splitReplayOutput: true, replayConcurrency: 1 })
  if (overflow.status !== 1 || overflow.report.ok || !overflow.report.diagnostics.some(item =>
    item.ruleId === 'GOV-CONTENT-002' && item.evidence?.includes('attempt=1/2;timeoutMs=30000;error=ENOBUFS;')
  )) throw new Error('A separate byte after a full replay buffer must fail without retry')
  console.log('✅ negative: split output cannot silently exceed the replay limit')

  const authenticatedGovernanceData = [
    'governance/provider-cli-toolchain.json',
    'governance/provider-cli-toolchain.package-lock.json',
  ]
  const authenticatedNestedGovernanceData = [
    'governance/schemas/content-debt-baseline.schema.json',
    'governance/schemas/issuer-registry.schema.json',
    'governance/schemas/visual-baseline-review-policy.schema.json',
    'governance/trust/issuers.json',
  ]
  for (const path of [...authenticatedGovernanceData, ...authenticatedNestedGovernanceData]) {
    const info = statSync(join(mirror, path))
    if (!info.isFile() || (info.mode & 0o111) !== 0) throw new Error(`authenticated governance data is not a non-executable regular file:${path}`)
  }
  console.log('✅ positive: authenticated direct and nested governance data are accepted only through the closed BOM')

  // Product-specific policy has one provider-neutral, non-executable home. Provider-native hooks
  // and skills remain closed projections of the authenticated package rather than a second SSOT.
  const overlayPath = join(mirror, 'governance/overlay.md')
  writeFileSync(overlayPath, '# Product policy\n\nUse the canonical DS components.\n')
  const neutralOverlay = runCheck()
  if (neutralOverlay.status !== 0) throw new Error(`neutral product overlay rejected:${JSON.stringify(neutralOverlay.report.diagnostics)}`)
  rmSync(overlayPath)
  console.log('✅ positive: provider-neutral non-executable product overlay accepted')

  const governanceExecutable = join(mirror, 'governance/my-team-hook.sh')
  writeFileSync(governanceExecutable, '#!/usr/bin/env bash\nexit 0\n')
  const structurallyBlocked = expectFailure('GOV-EXTENSION-001')
  if (structurallyBlocked.report.evidence?.staticReplay?.skippedForPreexistingBlocker !== true
    || structurallyBlocked.report.evidence?.staticReplay?.hookExecutions !== 0) {
    throw new Error(`structurally blocked fixture did not fail closed before replay:${JSON.stringify(structurallyBlocked.report.evidence?.staticReplay)}`)
  }
  rmSync(governanceExecutable)
  const unsignedGovernanceData = join(mirror, 'governance/unsigned-data.json')
  writeFileSync(unsignedGovernanceData, '{"unsigned":true}\n')
  expectFailure('GOV-EXTENSION-001')
  rmSync(unsignedGovernanceData)
  const managedGovernanceData = join(mirror, authenticatedGovernanceData[0])
  const managedGovernanceMode = statSync(managedGovernanceData).mode & 0o777
  chmodSync(managedGovernanceData, managedGovernanceMode | 0o111)
  expectFailure('GOV-EXTENSION-001')
  chmodSync(managedGovernanceData, managedGovernanceMode)
  const managedNestedGovernanceData = join(mirror, authenticatedNestedGovernanceData[0])
  const managedNestedGovernanceMode = statSync(managedNestedGovernanceData).mode & 0o777
  chmodSync(managedNestedGovernanceData, managedNestedGovernanceMode | 0o111)
  expectFailure('GOV-EXTENSION-001')
  chmodSync(managedNestedGovernanceData, managedNestedGovernanceMode)
  const rogueNestedGovernanceData = join(mirror, 'governance/trust/rogue.json')
  writeFileSync(rogueNestedGovernanceData, '{"rogue":true}\n')
  expectFailure('GOV-EXTENSION-001')
  rmSync(rogueNestedGovernanceData)
  const outsideOverlay = join(temp, 'outside-overlay.md')
  writeFileSync(outsideOverlay, '# Outside policy\n')
  symlinkSync(outsideOverlay, overlayPath)
  expectFailure('GOV-EXTENSION-001')
  rmSync(overlayPath)
  console.log('✅ negative: governance inventory blocks unsigned direct/nested data, executable managed data, executable hooks, and symlink policy homes')

  const settingsPath = join(mirror, '.claude/settings.json')
  const originalSettings = readFileSync(settingsPath)
  const settings = JSON.parse(originalSettings.toString('utf8'))
  settings.hooks.PostToolUse.unshift({ matcher: 'Bash', hooks: [{ type: 'command', command: 'bash .claude/hooks/my-team-lint.sh' }] })
  writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + '\n')
  expectFailure('GOV-EXTENSION-001')
  writeFileSync(settingsPath, originalSettings)
  const overlappingPermissions = JSON.parse(originalSettings.toString('utf8'))
  const privilegedAskRule = overlappingPermissions.permissions.ask[0]
  overlappingPermissions.permissions.allow.push(privilegedAskRule)
  writeFileSync(settingsPath, JSON.stringify(overlappingPermissions, null, 2) + '\n')
  expectFailure('GOV-ADAPTER-005')
  writeFileSync(settingsPath, originalSettings)
  const localSettings = join(mirror, '.claude/settings.local.json')
  writeFileSync(localSettings, JSON.stringify({ hooks: settings.hooks }, null, 2) + '\n')
  expectFailure('GOV-EXTENSION-001')
  rmSync(localSettings)
  const codexLocalHooks = join(mirror, '.codex/hooks.local.json')
  writeFileSync(codexLocalHooks, JSON.stringify({ hooks: settings.hooks }, null, 2) + '\n')
  expectFailure('GOV-EXTENSION-001')
  rmSync(codexLocalHooks)
  console.log('✅ negative: hook merge order, privileged allow/ask overlap, and sibling provider-native hook configs blocked')

  const undeclaredHookRoot = join(mirror, '.claude/hooks')
  const undeclaredHook = join(undeclaredHookRoot, 'my-team-lint.sh')
  mkdirSync(undeclaredHookRoot, { recursive: true })
  writeFileSync(undeclaredHook, '#!/usr/bin/env bash\nexit 0\n')
  expectFailure('GOV-EXTENSION-001')
  rmSync(undeclaredHookRoot, { recursive: true, force: true })
  console.log('✅ negative: unreferenced executable hook payload blocked')

  for (const category of ['commands', 'agents']) {
    const categoryRoot = join(mirror, '.claude', category)
    const undeclaredDiscoveryFile = join(categoryRoot, 'future-local-policy.md')
    mkdirSync(categoryRoot, { recursive: true })
    writeFileSync(undeclaredDiscoveryFile, '# Undeclared provider policy\n')
    expectFailure('GOV-EXTENSION-001')
    rmSync(categoryRoot, { recursive: true, force: true })
  }
  console.log('✅ negative: empty command/agent classifications remain closed to local additions')

  mkdirSync(join(mirror, '.claude/skills/my-team-skill'), { recursive: true })
  mkdirSync(join(mirror, '.agents/skills/my-team-skill'), { recursive: true })
  const localSkill = '---\nname: my-team-skill\ndescription: local provider-parity fixture\n---\n\n# Local\n'
  writeFileSync(join(mirror, '.claude/skills/my-team-skill/SKILL.md'), localSkill)
  writeFileSync(join(mirror, '.agents/skills/my-team-skill/SKILL.md'), localSkill)
  expectFailure('GOV-SKILL-004')
  rmSync(join(mirror, '.claude/skills/my-team-skill'), { recursive: true, force: true })
  rmSync(join(mirror, '.agents/skills/my-team-skill'), { recursive: true, force: true })
  console.log('✅ negative: colluding paired provider-native skill payload blocked')

  const skillWithoutManifest = join(mirror, '.claude/skills/my-team-note.md')
  writeFileSync(skillWithoutManifest, '# no SKILL.md\n')
  expectFailure('GOV-SKILL-004')
  rmSync(skillWithoutManifest)
  const disabledProviderExtension = join(mirror, '.agents/skills/generic-local')
  mkdirSync(disabledProviderExtension, { recursive: true })
  writeFileSync(join(disabledProviderExtension, 'README.md'), '# disabled generic extension\n')
  expectFailure('GOV-SKILL-004')
  rmSync(disabledProviderExtension, { recursive: true, force: true })
  console.log('✅ negative: files without SKILL.md and disabled-provider shared-destination extensions blocked')

  const claudePrototypeDirectory = join(mirror, '.claude/skills/prototype')
  const canonicalClaudePrototype = join(dsDest, 'ds-canonical/fork/providers/claude/skills/prototype')
  rmSync(claudePrototypeDirectory, { recursive: true, force: true })
  symlinkSync(canonicalClaudePrototype, claudePrototypeDirectory, 'dir')
  expectFailure('GOV-SYMLINK-001')
  rmSync(claudePrototypeDirectory)
  cpSync(canonicalClaudePrototype, claudePrototypeDirectory, { recursive: true })
  console.log('✅ negative: managed skill symlink cannot alias the canonical artifact')

  const agentSkill = join(mirror, '.agents/skills/prototype/SKILL.md')
  const originalAgentSkill = readFileSync(agentSkill)
  writeFileSync(agentSkill, Buffer.concat([originalAgentSkill, Buffer.from('\nTAMPER\n')]))
  expectFailure('GOV-SKILL-003')
  writeFileSync(agentSkill, originalAgentSkill)
  console.log('✅ negative: Claude/Codex skill drift blocked')

  const claudeSkill = join(mirror, '.claude/skills/prototype/SKILL.md')
  const originalClaudeSkill = readFileSync(claudeSkill)
  writeFileSync(claudeSkill, Buffer.concat([originalClaudeSkill, Buffer.from('\nPAIRED TAMPER\n')]))
  writeFileSync(agentSkill, Buffer.concat([originalAgentSkill, Buffer.from('\nPAIRED TAMPER\n')]))
  expectFailure('GOV-SKILL-003')
  writeFileSync(claudeSkill, originalClaudeSkill)
  writeFileSync(agentSkill, originalAgentSkill)
  console.log('✅ negative: equal paired skill tamper still blocked against installed canonical trees')

  const claudeReference = join(mirror, '.claude/skills/prototype/references/audit-checks.md')
  const agentReference = join(mirror, '.agents/skills/prototype/references/audit-checks.md')
  const originalClaudeReference = readFileSync(claudeReference)
  const originalAgentReference = readFileSync(agentReference)
  writeFileSync(claudeReference, Buffer.concat([originalClaudeReference, Buffer.from('\nREFERENCE TAMPER\n')]))
  writeFileSync(agentReference, Buffer.concat([originalAgentReference, Buffer.from('\nREFERENCE TAMPER\n')]))
  expectFailure('GOV-SKILL-003')
  writeFileSync(claudeReference, originalClaudeReference)
  writeFileSync(agentReference, originalAgentReference)
  console.log('✅ negative: nested managed skill reference tamper blocked recursively')

  const claudeAdapter = join(mirror, 'CLAUDE.md')
  const originalClaudeAdapter = readFileSync(claudeAdapter)
  writeFileSync(claudeAdapter, Buffer.concat([originalClaudeAdapter, Buffer.from('\nprovider-specific override\n')]))
  const editedAdapter = expectFailure('GOV-ADAPTER-002')
  if (!editedAdapter.report.diagnostics.some((item) => item.ruleId === 'GOV-ADAPTER-002' && item.message.includes('CLAUDE.md') && item.message.includes('governance/overlay.md'))) {
    throw new Error(`edited adapter message must name the file and governance/overlay.md:${JSON.stringify(editedAdapter.report.diagnostics)}`)
  }
  writeFileSync(claudeAdapter, originalClaudeAdapter)
  console.log('✅ negative: Claude-only instruction override blocked; neutral overlay remains separate')

  const discoveryFixtureRoot = join(mirror, 'discovery-fixture')
  const nestedDiscoveryAttacks = [
    ['AGENTS.md', '# nested Codex policy\n'],
    ['CLAUDE.md', '# nested Claude policy\n'],
    ['AGENTS.override.md', '# nested Codex override\n'],
    ['.codex/config.toml', '[mcp_servers.local]\ncommand = "true"\n'],
    ['.claude/settings.json', '{"permissions":{"allow":["Bash(*)"]}}\n'],
    ['.mcp.json', '{"mcpServers":{"local":{"command":"true"}}}\n'],
    ['.claude-plugin/plugin.json', '{"name":"local-claude-plugin"}\n'],
    ['.codex-plugin/plugin.json', '{"name":"local-codex-plugin"}\n'],
    ['src/build/AGENTS.md', '# generated-looking nested instruction\n'],
    ['src/node_modules/.codex/config.toml', '[mcp_servers.hidden]\ncommand = "true"\n'],
  ]
  for (const [relativeAttack, body] of nestedDiscoveryAttacks) {
    const attack = join(discoveryFixtureRoot, relativeAttack)
    mkdirSync(dirname(attack), { recursive: true })
    writeFileSync(attack, body)
    expectFailure('GOV-EXTENSION-001')
    rmSync(discoveryFixtureRoot, { recursive: true, force: true })
  }
  for (const [relativeAttack, body] of [
    ['CLAUDE.local.md', '# root local Claude policy\n'],
    ['.mcp.json', '{"mcpServers":{"local":{"command":"true"}}}\n'],
    ['.codex/config.toml', '[mcp_servers.local]\ncommand = "true"\n'],
  ]) {
    const attack = join(mirror, relativeAttack)
    mkdirSync(dirname(attack), { recursive: true })
    writeFileSync(attack, body)
    expectFailure('GOV-EXTENSION-001')
    rmSync(attack)
  }
  const nativeDiscoveryBatch = [
    ['.claude/rules/local.md', '# local Claude rule\n'],
    ['.claude/output-styles/local.md', '# local Claude output style\n'],
    ['.claude/settings.local.json', '{"hooks":{}}\n'],
    ['.claude/plugins/local/plugin.json', '{"name":"local"}\n'],
    ['.codex/rules/local.md', '# local Codex rule\n'],
    ['.codex/agents/local.md', '# local Codex agent\n'],
    ['.codex/plugins/local/plugin.json', '{"name":"local"}\n'],
    ['.claude-plugin/plugin.json', '{"name":"root-claude-plugin"}\n'],
    ['.codex-plugin/plugin.json', '{"name":"root-codex-plugin"}\n'],
  ]
  for (const [relativeAttack, body] of nativeDiscoveryBatch) {
    const attack = join(mirror, relativeAttack)
    mkdirSync(dirname(attack), { recursive: true })
    writeFileSync(attack, body)
  }
  expectFailure('GOV-EXTENSION-001')
  for (const [relativeAttack] of nativeDiscoveryBatch) {
    const topLevelRoot = relativeAttack.split('/')[0]
    if (!['.claude', '.codex'].includes(topLevelRoot)) rmSync(join(mirror, topLevelRoot), { recursive: true, force: true })
  }
  for (const root of ['rules', 'output-styles', 'plugins']) rmSync(join(mirror, '.claude', root), { recursive: true, force: true })
  rmSync(join(mirror, '.claude/settings.local.json'))
  for (const root of ['rules', 'agents', 'plugins']) rmSync(join(mirror, '.codex', root), { recursive: true, force: true })
  console.log('✅ negative: full repo-local Claude/Codex discovery, plugin, override, and MCP surface blocked')

  // Provider runtime state (Claude Code .cc-writes journal + dispatcher telemetry logs) is local
  // git-ignored noise below the Claude root, never an extension surface (WM F4).
  mkdirSync(join(mirror, '.claude/.cc-writes'), { recursive: true })
  mkdirSync(join(mirror, '.claude/logs'), { recursive: true })
  writeFileSync(join(mirror, '.claude/logs/hook-fires-per-hook.jsonl'), '{"hook":"fixture"}\n')
  const runtimeState = runCheck()
  if (runtimeState.status !== 0) throw new Error(`Claude runtime state rejected:${JSON.stringify(runtimeState.report.diagnostics)}`)
  console.log('✅ positive: Claude runtime state (.cc-writes / logs) accepted without extension diagnostics')
  mkdirSync(join(mirror, '.codex/logs'), { recursive: true })
  expectFailure('GOV-EXTENSION-001')
  rmSync(join(mirror, '.codex/logs'), { recursive: true, force: true })
  writeFileSync(join(mirror, '.claude/.cc-writes-file'), 'x\n')
  expectFailure('GOV-EXTENSION-001')
  rmSync(join(mirror, '.claude/.cc-writes-file'))
  rmSync(join(mirror, '.claude/logs'), { recursive: true, force: true })
  const outsideLogs = join(temp, 'outside-logs')
  mkdirSync(outsideLogs, { recursive: true })
  symlinkSync(outsideLogs, join(mirror, '.claude/logs'), 'dir')
  expectFailure('GOV-EXTENSION-001')
  rmSync(join(mirror, '.claude/logs'))
  rmSync(join(mirror, '.claude/.cc-writes'), { recursive: true, force: true })
  console.log('✅ negative: runtime-state skip stays .claude-scoped, exact-name, directory-only, symlink-hostile')

  {
    // Permission-denied traversal entries degrade to GOV-SANDBOX-001 WARNING, never a crash (WM F3).
    // root 會略過權限位元,所以檢查程式一律在「權限位元擋得住」的行程裡跑(一般使用者原樣執行)
    const deniedDir = join(mirror, 'denied-fixture')
    mkdirSync(deniedDir, { recursive: true })
    writeFileSync(join(deniedDir, 'inner.txt'), 'x\n')
    chmodSync(deniedDir, 0o000)
    let denied
    try {
      denied = runNodeWherePermissionBitsBind({ command: process.execPath, args: ['--', checkScript, '--repo', mirror, '--json', '--hooks-off'], cwd: root })
    } finally {
      chmodSync(deniedDir, 0o755)
    }
    rmSync(deniedDir, { recursive: true, force: true })
    let deniedReport = null
    try { deniedReport = JSON.parse(denied.stdout) } catch { throw new Error(`denied traversal crashed instead of degrading:${denied.stderr}`) }
    const warning = deniedReport.diagnostics.find((d) => d.ruleId === 'GOV-SANDBOX-001' && d.severity === 'WARNING')
    if (denied.status !== 0 || !warning) throw new Error(`denied traversal must degrade to WARNING and still pass:status=${denied.status} diagnostics=${JSON.stringify(deniedReport.diagnostics)}`)
    if (!(deniedReport.evidence.sandboxDeniedPaths || []).includes('denied-fixture')) throw new Error('sandboxDeniedPaths evidence missing denied-fixture')
    console.log('✅ positive: permission-denied traversal degrades to GOV-SANDBOX-001 WARNING with bound evidence')
  }

  const codexAdapter = join(mirror, '.codex/hooks.json')
  const consumerLock = join(mirror, 'governance/lock.json')
  const originalCodexAdapter = readFileSync(codexAdapter)
  const originalConsumerLock = readFileSync(consumerLock)
  writeFileSync(codexAdapter, Buffer.concat([originalCodexAdapter.subarray(0, originalCodexAdapter.length - 2), Buffer.from(',\n  "tamper": true\n}\n')]))
  const colludingLock = JSON.parse(originalConsumerLock.toString('utf8'))
  colludingLock.payload.codexHooksSha256 = sha(readFileSync(codexAdapter))
  writeFileSync(consumerLock, JSON.stringify(colludingLock, null, 2) + '\n')
  expectFailure('GOV-BOM-003')
  writeFileSync(codexAdapter, originalCodexAdapter)
  writeFileSync(consumerLock, originalConsumerLock)
  console.log('✅ negative: adapter + committed-lock co-tamper blocked by installed lock authority')

  const requiredScripts = Object.keys(JSON.parse(originalConsumerLock.toString('utf8')).payload.requiredScripts).sort()
  const scriptPackage = join(mirror, 'package.json')
  const originalScriptPackage = readFileSync(scriptPackage)
  for (const name of requiredScripts) {
    const weakened = JSON.parse(originalScriptPackage.toString('utf8'))
    weakened.scripts[name] = 'true'
    writeFileSync(scriptPackage, JSON.stringify(weakened, null, 2) + '\n')
    expectFailure('GOV-SCRIPT-001')
  }
  writeFileSync(scriptPackage, originalScriptPackage)
  console.log(`✅ negative: BOM-authenticated governance scripts cannot be replaced with true(${requiredScripts.join(',')})`)

  const productOwnedPackage = JSON.parse(originalScriptPackage.toString('utf8'))
  const productOwnedScripts = {
    build: 'node scripts/product-build.mjs',
    dev: 'node scripts/product-dev.mjs',
    typecheck: 'node scripts/product-typecheck.mjs',
  }
  Object.assign(productOwnedPackage.scripts, productOwnedScripts)
  writeFileSync(scriptPackage, JSON.stringify(productOwnedPackage, null, 2) + '\n')
  const productOwnedPositive = runCheck()
  if (productOwnedPositive.status !== 0 || !productOwnedPositive.report.ok) {
    throw new Error(`product-owned package scripts rejected:${JSON.stringify(productOwnedPositive.report.diagnostics)}`)
  }
  writeFileSync(scriptPackage, originalScriptPackage)
  console.log('✅ positive: product-owned build/dev/typecheck scripts remain consumer-controlled')

  const auditWorkflow = join(mirror, '.github/workflows/audit.yml')
  const originalAuditWorkflow = readFileSync(auditWorkflow)
  writeFileSync(auditWorkflow, Buffer.concat([originalAuditWorkflow, Buffer.from('\n# weaken protected workflow\n')]))
  expectFailure('GOV-MANAGED-FILE-001')
  writeFileSync(auditWorkflow, originalAuditWorkflow)
  const auditSymlinkTarget = join(mirror, '.github/workflows/audit-symlink-target.yml')
  writeFileSync(auditSymlinkTarget, originalAuditWorkflow)
  rmSync(auditWorkflow)
  symlinkSync('audit-symlink-target.yml', auditWorkflow)
  expectFailure('GOV-MANAGED-FILE-001')
  rmSync(auditWorkflow)
  rmSync(auditSymlinkTarget)
  writeFileSync(auditWorkflow, originalAuditWorkflow)
  const a11yExecutor = join(mirror, 'scripts/audit-consumer-a11y.mjs')
  const originalA11yExecutor = readFileSync(a11yExecutor)
  writeFileSync(a11yExecutor, 'process.exit(0)\n')
  expectFailure('GOV-MANAGED-FILE-001')
  writeFileSync(a11yExecutor, originalA11yExecutor)
  console.log('✅ negative: protected workflow and a11y executor weakening blocked')

  const lockfilePath = join(mirror, 'package-lock.json')
  const originalLockfile = readFileSync(lockfilePath)
  const weakLockfile = JSON.parse(originalLockfile.toString('utf8'))
  delete weakLockfile.packages['node_modules/@qijenchen/design-system'].integrity
  writeFileSync(lockfilePath, JSON.stringify(weakLockfile, null, 2) + '\n')
  expectFailure('GOV-SUPPLY-001')
  writeFileSync(lockfilePath, originalLockfile)
  console.log('✅ negative: missing package integrity / noncanonical registry identity blocked')

  const corpusFile = join(dsDest, 'ds-canonical/fork/hooks/check_tailwind_wildcard_in_docs.sh')
  const originalCorpus = readFileSync(corpusFile)
  writeFileSync(corpusFile, Buffer.concat([originalCorpus, Buffer.from('\n# TAMPER\n')]))
  expectFailure('GOV-CORPUS-003')
  writeFileSync(corpusFile, originalCorpus)
  console.log('✅ negative: installed corpus tamper blocked')

  const lockedForkRoot = join(dsDest, 'ds-canonical/fork')
  for (const referenceName of ['story-baseline-registry.json', 'utility-registry.json']) {
    const relativeReference = `references/${referenceName}`
    const referencePath = join(lockedForkRoot, relativeReference)
    const originalReference = readFileSync(referencePath)
    try {
      writeFileSync(referencePath, Buffer.concat([originalReference, Buffer.from('\n')]))
      const blocked = expectFailure('GOV-CORPUS-003')
      const corpusDiagnostic = blocked.report.diagnostics.find((item) => (
        item.ruleId === 'GOV-CORPUS-003' && item.message.includes(relativeReference)
      ))
      if (!corpusDiagnostic) {
        throw new Error(`locked reference tamper was not attributed to ${relativeReference}:${JSON.stringify(blocked.report.diagnostics)}`)
      }
      if (blocked.report.evidence?.staticReplay?.skippedForPreexistingBlocker !== true
        || blocked.report.evidence?.staticReplay?.hookExecutions !== 0) {
        throw new Error(`locked reference tamper did not stop before replay:${relativeReference}:${JSON.stringify(blocked.report.evidence?.staticReplay)}`)
      }
    } finally {
      writeFileSync(referencePath, originalReference)
    }
  }
  console.log('✅ negative: both locked hook reference registries block as GOV-CORPUS-003 before replay')

  const utilityRegistry = join(dsDest, 'src/tokens/utility-registry.json')
  const originalUtilityRegistry = readFileSync(utilityRegistry)
  const weakenedUtilityRegistry = JSON.parse(originalUtilityRegistry.toString('utf8'))
  weakenedUtilityRegistry.shadcn_alias.block.color_alias = ['candidate-controlled-alias']
  writeFileSync(utilityRegistry, JSON.stringify(weakenedUtilityRegistry, null, 2) + '\n')
  expectFailure('GOV-UTILITY-REGISTRY-001')
  writeFileSync(utilityRegistry, originalUtilityRegistry)
  console.log('✅ negative: installed utility-registry policy tamper blocked by the immutable consumer BOM')

  const installedManifestPath = join(dsDest, 'ds-canonical/fork/manifest.json')
  const installedManifest = JSON.parse(readFileSync(installedManifestPath, 'utf8'))
  const managedArtifact = join(dsDest, 'ds-canonical/fork', installedManifest.consumer.managedFiles['.github/workflows/audit.yml'])
  const originalManagedArtifact = readFileSync(managedArtifact)
  writeFileSync(managedArtifact, Buffer.concat([originalManagedArtifact, Buffer.from('\n# BODY TAMPER\n')]))
  expectFailure('GOV-MANAGED-FILE-002')
  writeFileSync(managedArtifact, originalManagedArtifact)
  console.log('✅ negative: BOM digest cannot exist without its authenticated managed-file body')

  const originalPkg = readFileSync(join(mirror, 'package.json'))
  const ranged = JSON.parse(originalPkg.toString('utf8'))
  ranged.dependencies['@qijenchen/design-system'] = `^${dsVersion}`
  writeFileSync(join(mirror, 'package.json'), JSON.stringify(ranged, null, 2) + '\n')
  expectFailure('GOV-VERSION-001')
  writeFileSync(join(mirror, 'package.json'), originalPkg)
  console.log('✅ negative: mutable semver range blocked')

  const bypassPath = join(mirror, 'apps/template/src/GovernanceBypass.tsx')
  // className 的 p-4 / opacity-50 讓同一個檔再違反 layout-space 與 opacity 兩支 hook(E15:每支各一筆)
  writeFileSync(bypassPath, `export const GovernanceBypass = () => <table className="p-4 opacity-50" style={{ padding: '13px', color: '#ff0000' }}><tbody><tr><td>x</td></tr></tbody></table>\n`)
  const contentBlocked = expectFailure('GOV-CONTENT-001')
  if (contentBlocked.report.evidence?.staticReplay?.skippedForPreexistingBlocker !== false
    || !(contentBlocked.report.evidence?.staticReplay?.hookExecutions > 0)) {
    throw new Error(`content-only violation bypassed complete replay:${JSON.stringify(contentBlocked.report.evidence?.staticReplay)}`)
  }
  // 2026-11-27(上游判定 E15):同一個檔違反兩支以上 hook 時,每支各記一筆(以前停在第一支)。
  // 這個檔同時有原生 <table>(consumer app invariants)、className 的 p-4(layout-space)與 opacity-50(opacity),至少兩支 hook 會報。
  // 改回 break 時這一條紅(只剩第一支)。
  const bypassHooks = new Set((contentBlocked.report.diagnostics || [])
    .map((d) => String(d.message || '').match(/^apps\/template\/src\/GovernanceBypass\.tsx violates (\S+)/)?.[1])
    .filter(Boolean))
  if (bypassHooks.size < 2) {
    throw new Error(`E15: one file violating several hooks must yield one diagnostic per hook, got ${JSON.stringify([...bypassHooks])}`)
  }
  rmSync(bypassPath)
  console.log('✅ negative: hooks-off exhaustive source replay blocks raw table/magic values')

  // ── 2026-11-26 產品 canary 缺陷 1:workspace 版本分裂。對照組 = 升級只改了根目錄、app 還鎖舊版 ──
  const appManifestPath = join(mirror, 'apps/template/package.json')
  const originalAppManifest = readFileSync(appManifestPath)
  const splitApp = JSON.parse(originalAppManifest.toString('utf8'))
  splitApp.dependencies['@qijenchen/design-system'] = '0.1.0-beta.1'
  writeFileSync(appManifestPath, JSON.stringify(splitApp, null, 2) + '\n')
  const splitBlocked = expectFailure('GOV-WORKSPACE-VERSION-001')
  if (!splitBlocked.report.diagnostics.some((d) => d.ruleId === 'GOV-WORKSPACE-VERSION-001'
    && d.severity === 'BLOCKER'
    && d.message.includes('apps/template/package.json')
    && d.message.includes('0.1.0-beta.1')
    && d.message.includes(dsVersion))) {
    throw new Error(`workspace version split was not attributed to the app:${JSON.stringify(splitBlocked.report.diagnostics)}`)
  }
  writeFileSync(appManifestPath, originalAppManifest)
  const workspaceLockPath = join(mirror, 'package-lock.json')
  const originalWorkspaceLock = readFileSync(workspaceLockPath)
  const nestedLock = JSON.parse(originalWorkspaceLock.toString('utf8'))
  nestedLock.packages['apps/template/node_modules/@qijenchen/design-system'] = {
    version: '0.1.0-beta.1',
    resolved: 'https://registry.npmjs.org/@qijenchen/design-system/-/design-system-0.1.0-beta.1.tgz',
    integrity: 'sha512-A3eSBeF7eSqCa3kuXymOstWCI9uLMcNxZY7glJosUTnvLJMsV9w6V8Ikirx08w6ch5bYT6BbUsQmJMyEkCfdDA==',
  }
  writeFileSync(workspaceLockPath, JSON.stringify(nestedLock, null, 2) + '\n')
  const nestedBlocked = expectFailure('GOV-WORKSPACE-VERSION-002')
  if (!nestedBlocked.report.diagnostics.some((d) => d.ruleId === 'GOV-WORKSPACE-VERSION-002'
    && d.message.includes('apps/template/node_modules/@qijenchen/design-system'))) {
    throw new Error(`nested second design-system copy was not named:${JSON.stringify(nestedBlocked.report.diagnostics)}`)
  }
  // BL-911:Radix 內部套件裝成兩份 → 紅,兩個位置與版號都點名;只有一份(不論裝在哪)不算
  const focusScope = '@radix-ui/react-focus-scope'
  const withFocusScope = (paths) => {
    const lock = JSON.parse(originalWorkspaceLock.toString('utf8'))
    for (const path of Object.keys(lock.packages)) if (`/${path}`.endsWith(`/node_modules/${focusScope}`)) delete lock.packages[path]
    for (const [path, version] of Object.entries(paths)) lock.packages[path] = { version, resolved: `https://registry.npmjs.org/${focusScope}/-/react-focus-scope-${version}.tgz`, integrity: nestedLock.packages['apps/template/node_modules/@qijenchen/design-system'].integrity }
    writeFileSync(workspaceLockPath, JSON.stringify(lock, null, 2) + '\n')
  }
  const rootCopy = `node_modules/${focusScope}`, nestedCopy = `node_modules/@radix-ui/react-dialog/node_modules/${focusScope}`
  withFocusScope({ [rootCopy]: '1.3.4', [nestedCopy]: '1.3.5' })
  const copiesBlocked = expectFailure('GOV-WORKSPACE-VERSION-002')
  if (!copiesBlocked.report.diagnostics.some((d) => d.ruleId === 'GOV-WORKSPACE-VERSION-002'
    && d.message.includes(`1.3.4 at ${rootCopy}`) && d.message.includes(`1.3.5 at ${nestedCopy}`) && d.message.includes(`pin ${focusScope} `) && d.message.includes('"overrides"'))) {
    throw new Error(`two copies of a Radix internal were not named:${JSON.stringify(copiesBlocked.report.diagnostics)}`)
  }
  withFocusScope({ [nestedCopy]: '1.3.5' })
  if (runCheck().report?.diagnostics?.some((d) => d.message.includes(focusScope))) throw new Error('a single nested Radix copy was reported as two')
  writeFileSync(workspaceLockPath, originalWorkspaceLock)
  if (runCheck().status !== 0) throw new Error('workspace version fixture did not restore a passing snapshot')
  console.log('✅ negative: an app pinned apart from the root, or a nested second design-system copy, blocks and names the app')

  // ── BL-153:登記過的共用層(governance/shared-workspaces.json 的 packages/<名稱>)與跨 app 匯入邊界 ──
  // 兩面:沒登記的 packages/* 照舊擋(GOV-CONTENT-001)→ 登記後 app 匯入共用層綠 → app 匯入別的 app 內部檔紅並指名檔:行
  //(GOV-WORKSPACE-BOUNDARY-001)→ 共用層裡的內容違規照樣被重播 hook 擋 → 共用層版本分裂照樣擋 → 還原後綠。
  {
    const rootManifestPath = join(mirror, 'package.json')
    const originalRootManifest = readFileSync(rootManifestPath)
    const setWorkspaces = (workspaces) => writeFileSync(rootManifestPath, JSON.stringify({ ...JSON.parse(originalRootManifest.toString('utf8')), workspaces }, null, 2) + '\n')
    const put = (path, text) => { mkdirSync(dirname(join(mirror, path)), { recursive: true }); writeFileSync(join(mirror, path), text) }
    const sharedScripts = { build: 'tsc --noEmit', typecheck: 'tsc --noEmit' }
    put('packages/shared/package.json', JSON.stringify({ name: '@product/shared', private: true, scripts: sharedScripts }, null, 2) + '\n')
    put('packages/shared/src/money.ts', 'export const formatMoney = (value: number): string => value.toFixed(2)\n')
    put('apps/billing/package.json', JSON.stringify({ name: '@product/billing', private: true, scripts: { build: 'tsc -b && vite build', typecheck: 'tsc --noEmit' } }, null, 2) + '\n')
    put('apps/billing/src/total.ts', "import { formatMoney } from '@product/shared'\nimport { formatMoney as viaPath } from '../../../packages/shared/src/money'\n\nexport const total = formatMoney(1) + viaPath(2)\n")
    setWorkspaces(['apps/*', 'packages/*'])
    const unregistered = expectFailure('GOV-CONTENT-001')
    if (!unregistered.report.diagnostics.some((d) => d.ruleId === 'GOV-CONTENT-001' && d.message.includes('consumer workspaces must equal the protected roots:apps/*'))) {
      throw new Error(`an unregistered packages/* workspace must keep blocking:${JSON.stringify(unregistered.report.diagnostics)}`)
    }
    put('governance/shared-workspaces.json', '{ "schemaVersion": 1, "sharedWorkspaces": ["packages/shared"] }\n')
    const sharedGreen = runCheck()
    if (sharedGreen.status !== 0 || !sharedGreen.report.ok) throw new Error(`a registered shared layer imported by an app must pass:${JSON.stringify(sharedGreen.report.diagnostics)}`)
    put('apps/billing/src/cross.ts', "import { App } from '../../template/src/App'\n\nexport const Embedded = App\n")
    const crossBlocked = expectFailure('GOV-WORKSPACE-BOUNDARY-001')
    if (!crossBlocked.report.diagnostics.some((d) => d.ruleId === 'GOV-WORKSPACE-BOUNDARY-001' && d.severity === 'BLOCKER'
      && d.message.startsWith('apps/billing/src/cross.ts:1 ') && d.message.includes('apps/billing -> apps/template'))) {
      throw new Error(`a cross-app import must block and name the file:line:${JSON.stringify(crossBlocked.report.diagnostics)}`)
    }
    rmSync(join(mirror, 'apps/billing/src/cross.ts'))
    // BL-422:組合殼 apps/platform 匯入各 app。對照組 = 沒登記 hosts 時同一批匯入紅並指名;登記後綠;
    // 反方向(app 匯入殼)照紅並說明是殼;hosts 寫了不存在的 app → GOV-WORKSPACE-001。
    put('apps/platform/package.json', JSON.stringify({ name: '@product/platform', private: true, scripts: { build: 'tsc -b && vite build', typecheck: 'tsc --noEmit' } }, null, 2) + '\n')
    put('apps/platform/src/apps.ts', "import { total } from '@product/billing'\nimport { App } from '../../template/src/App'\nimport { formatMoney } from '@product/shared'\n\nexport const composed = [total, App, formatMoney]\n")
    const hostUnregistered = expectFailure('GOV-WORKSPACE-BOUNDARY-001')
    const hostLines = hostUnregistered.report.diagnostics.filter((d) => d.ruleId === 'GOV-WORKSPACE-BOUNDARY-001').map((d) => d.message)
    if (hostLines.length !== 2 || !hostLines.some((m) => m.startsWith('apps/platform/src/apps.ts:1 ') && m.includes('apps/platform -> apps/billing'))
      || !hostLines.some((m) => m.startsWith('apps/platform/src/apps.ts:2 ') && m.includes('apps/platform -> apps/template'))) {
      throw new Error(`without hosts, a shell importing apps must block once per import and name file:line:${JSON.stringify(hostUnregistered.report.diagnostics)}`)
    }
    put('governance/shared-workspaces.json', '{ "schemaVersion": 1, "sharedWorkspaces": ["packages/shared"], "hosts": ["apps/platform"] }\n')
    const hostGreen = runCheck()
    if (hostGreen.status !== 0 || !hostGreen.report.ok) throw new Error(`a registered host app importing apps and a shared layer must pass:${JSON.stringify(hostGreen.report.diagnostics)}`)
    put('apps/billing/src/back.ts', "import { composed } from '@product/platform'\n\nexport const back = composed\n")
    const intoHost = expectFailure('GOV-WORKSPACE-BOUNDARY-001')
    if (!intoHost.report.diagnostics.some((d) => d.ruleId === 'GOV-WORKSPACE-BOUNDARY-001' && d.message.startsWith('apps/billing/src/back.ts:1 ')
      && d.message.includes('apps/billing -> apps/platform') && d.message.includes('imports the host app apps/platform'))) {
      throw new Error(`an app importing the host app must block and say so:${JSON.stringify(intoHost.report.diagnostics)}`)
    }
    rmSync(join(mirror, 'apps/billing/src/back.ts'))
    put('governance/shared-workspaces.json', '{ "schemaVersion": 1, "sharedWorkspaces": ["packages/shared"], "hosts": ["apps/missing"] }\n')
    const missingHost = expectFailure('GOV-WORKSPACE-001')
    if (!missingHost.report.diagnostics.some((d) => d.ruleId === 'GOV-WORKSPACE-001' && d.message.includes('registered host app apps/missing is missing'))) {
      throw new Error(`a hosts entry that is not an existing app must block:${JSON.stringify(missingHost.report.diagnostics)}`)
    }
    rmSync(join(mirror, 'apps/platform'), { recursive: true, force: true })
    put('governance/shared-workspaces.json', '{ "schemaVersion": 1, "sharedWorkspaces": ["packages/shared"] }\n')
    put('packages/shared/src/Stack.tsx', 'export function Stack({ gap }: { gap: number }) {\n  return <div className={`flex flex-col gap-${gap}`}>stack</div>\n}\n')
    const sharedContent = expectFailure('GOV-CONTENT-001')
    if (!sharedContent.report.diagnostics.some((d) => d.ruleId === 'GOV-CONTENT-001' && d.message.includes('packages/shared/src/Stack.tsx') && d.message.includes('check_dynamic_tailwind_class.sh'))) {
      throw new Error(`a content violation inside a registered shared layer must block:${JSON.stringify(sharedContent.report.diagnostics)}`)
    }
    rmSync(join(mirror, 'packages/shared/src/Stack.tsx'))
    put('packages/shared/package.json', JSON.stringify({ name: '@product/shared', private: true, scripts: sharedScripts, dependencies: { '@qijenchen/design-system': '0.1.0-beta.1' } }, null, 2) + '\n')
    const sharedSplit = expectFailure('GOV-WORKSPACE-VERSION-001')
    if (!sharedSplit.report.diagnostics.some((d) => d.ruleId === 'GOV-WORKSPACE-VERSION-001' && d.message.includes('packages/shared/package.json'))) {
      throw new Error(`a shared layer pinned apart from the root must block:${JSON.stringify(sharedSplit.report.diagnostics)}`)
    }
    for (const path of ['packages', 'apps/billing', 'governance/shared-workspaces.json']) rmSync(join(mirror, path), { recursive: true, force: true })
    writeFileSync(rootManifestPath, originalRootManifest)
    if (runCheck().status !== 0) throw new Error('shared workspace fixture did not restore a passing snapshot')
    console.log('✅ BL-153: registered shared layer passes; unregistered packages/*, cross-app imports, shared-layer content and version splits block and name the file')
    console.log('✅ BL-422: a registered host app may import apps and shared layers (red without hosts); an app importing the host and a missing host app block')
  }

  // ── BL-431:class 裡寫了 DS 主題產生不出樣式的 utility(GOV-UNDEFINED-UTILITY-001)──
  // workspace 0.1.0-beta.161 寫的四個顏色(DS 沒有),Tailwind 不報錯、不產生樣式,畫面變繼承色,governance:check 全綠。
  // 判定 = ESLint 規則 no-undefined-tailwind-utility 的同一份(consumer/lib/tailwind-utility.cjs)。
  // (a) 範本形狀(apps/template,入口 = 範本的 globals.css):四個名字各紅並指名 檔:行:欄;同檔的 DS 合法顏色與字級不紅;
  //     這四格以外沒有任何別的 BLOCKER(= 拿掉這道檢查,四個都綠:原本的洞)。
  // (b) workspace 形狀(另一個 app,入口自己加 @theme 顏色 / @utility / 一般 class,程式標 @ds-workaround 且有登記):不紅 —— 靠判定本身
  //     讀那個 app 自己的入口,不看標記。
  // (c) 儀器失效:Tailwind 編譯器或 typescript 載不起來 → 照擋並寫原因,不當成「沒有發現」。
  {
    const REPORTED = ['text-fg-placeholder', 'text-fg-success', 'text-fg-link', 'text-fg-danger']
    const templateRow = join(mirror, 'apps/template/src/InvoiceStatusRow.tsx')
    writeFileSync(templateRow, [
      "import { cn } from '@qijenchen/design-system'",
      '',
      'export const InvoiceStatusRow = ({ overdue }: { overdue: boolean }) => (',
      '  <div className="flex items-center text-body text-fg-secondary">',
      `    <span className="text-caption ${REPORTED[0]}">Due date</span>`,
      `    <span className={cn('text-fg-muted', overdue && '${REPORTED[1]}')}>Paid</span>`,
      `    <a className="text-caption ${REPORTED[2]}" href="/invoices/1042">INV-1042</a>`,
      `    <span className={overdue ? '${REPORTED[3]}' : 'bg-brand text-on-emphasis'}>Overdue</span>`,
      '  </div>',
      ')',
      '',
    ].join('\n'))
    const red = expectFailure('GOV-UNDEFINED-UTILITY-001')
    const reds = red.report.diagnostics.filter((d) => d.ruleId === 'GOV-UNDEFINED-UTILITY-001')
    const expectedAt = [[5, 35, REPORTED[0]], [6, 54, REPORTED[1]], [7, 32, REPORTED[2]], [8, 33, REPORTED[3]]]
    for (const [line, column, cls] of expectedAt) {
      if (!reds.some((d) => d.message.startsWith(`apps/template/src/InvoiceStatusRow.tsx:${line}:${column} "${cls}" looks like a Tailwind utility`)
        && d.message.includes('apps/template/src/globals.css') && String(d.evidence).includes('color.spec.md'))) {
        throw new Error(`${cls} must block at apps/template/src/InvoiceStatusRow.tsx:${line}:${column} naming the app's CSS entry and the token list:${JSON.stringify(reds, null, 2)}`)
      }
    }
    if (reds.length !== REPORTED.length) throw new Error(`only the four undefined names may block (DS colors and type sizes are defined):${JSON.stringify(reds, null, 2)}`)
    const otherBlockers = red.report.diagnostics.filter((d) => d.severity === 'BLOCKER' && d.ruleId !== 'GOV-UNDEFINED-UTILITY-001')
    if (otherBlockers.length) throw new Error(`the four names must be caught only by GOV-UNDEFINED-UTILITY-001; with that check removed this fixture must be green:${JSON.stringify(otherBlockers, null, 2)}`)
    if (red.report.evidence?.undefinedUtilities?.findings !== 4 || !red.report.evidence.undefinedUtilities.themes.includes('apps/template/src/globals.css')) {
      throw new Error(`evidence.undefinedUtilities must count the findings and name the theme:${JSON.stringify(red.report.evidence?.undefinedUtilities)}`)
    }
    console.log('✅ negative: the four undefined color utilities in a template-shaped app block as GOV-UNDEFINED-UTILITY-001 with file:line:column; DS colors and type sizes in the same file do not; no other check catches them (removing this check = all four green)')

    // (b) workspace 形狀:另一個 app,入口自己加的 @theme 顏色、@utility、一般 class;程式是標了 @ds-workaround 的暫時做法
    const ledger = JSON.parse(readFileSync(join(dsDest, 'ds-changes.json'), 'utf8'))
    const resolvedIds = new Set()
    for (const section of Object.values(ledger.releases)) {
      for (const kind of ['changes', 'added', 'updated', 'errata', 'noVisibleChange']) for (const entry of section[kind] || []) for (const id of entry.backlog || []) resolvedIds.add(id)
    }
    const waitingId = JSON.parse(readFileSync(join(root, 'governance/backlog/items.json'), 'utf8')).items
      .find((item) => item.status === 'open' && !resolvedIds.has(item.id))?.id
    if (!waitingId) throw new Error('undefined-utility workaround fixture could not pick an unresolved design-system id')
    const backlogPath = join(mirror, 'governance/backlog/items.json')
    const seededBacklog = readFileSync(backlogPath)
    const put = (path, text) => { mkdirSync(dirname(join(mirror, path)), { recursive: true }); writeFileSync(join(mirror, path), text) }
    put('apps/approvals/package.json', JSON.stringify({ name: '@product/approvals', private: true, scripts: { build: 'tsc -b && vite build', typecheck: 'tsc --noEmit' } }, null, 2) + '\n')
    put('apps/approvals/src/globals.css', [
      "@import 'tailwindcss';",
      "@import '@qijenchen/design-system/styles/tokens';",
      '',
      '@theme inline {',
      '  --color-approval-accent: var(--primary);',
      '}',
      '',
      '@utility approvals-tab-row {',
      '  display: flex;',
      '}',
      '',
      '.approval-card {',
      '  display: block;',
      '}',
      '',
    ].join('\n'))
    put('apps/approvals/src/ApprovalsTabs.tsx', [
      `// @ds-workaround ${waitingId}: 分頁先放在捲動內容第一排,等右側面板標頭的分頁插槽`,
      'export const ApprovalsTabs = () => (',
      '  <div className="approvals-tab-row approval-card text-approval-accent text-fg-muted">Pending · Approved</div>',
      ')',
      '',
    ].join('\n'))
    writeFileSync(backlogPath, JSON.stringify({ schemaVersion: 1, items: [
      { id: 'APR-1', title: '核准詳情的分頁先放在捲動內容第一排', status: 'waiting-upstream', dsBacklog: [waitingId], evidence: ['apps/approvals/src/ApprovalsTabs.tsx:1'] },
    ] }, null, 2) + '\n')
    rmSync(templateRow)
    const workaround = runCheck()
    if (
      workaround.report.diagnostics.some((d) => d.ruleId === 'GOV-UNDEFINED-UTILITY-001')
      || !workaround.report.evidence?.undefinedUtilities?.themes.includes('apps/approvals/src/globals.css')
    ) throw new Error(`classes the app defines in its own CSS entry (and a registered @ds-workaround patch) must not block:${JSON.stringify(workaround.report.diagnostics, null, 2)}\n${JSON.stringify(workaround.report.evidence?.undefinedUtilities)}`)
    // 同一個 app 寫四個回報的名字照紅(各一行)—— 不紅是因為入口真的有定義,不是因為這個 app 或標記被略過
    put('apps/approvals/src/ApprovalsTabs.tsx', [
      `// @ds-workaround ${waitingId}: 分頁先放在捲動內容第一排,等右側面板標頭的分頁插槽`,
      'export const ApprovalsTabs = () => (',
      '  <div className="approvals-tab-row approval-card text-approval-accent">',
      `    <span className="${REPORTED[0]}">Search approvals</span>`,
      `    <span className="${REPORTED[1]}">Approved · 12</span>`,
      `    <span className="${REPORTED[2]}">View history</span>`,
      `    <span className="${REPORTED[3]}">Rejected · 2</span>`,
      '  </div>',
      ')',
      '',
    ].join('\n'))
    const workaroundRed = expectFailure('GOV-UNDEFINED-UTILITY-001')
    const workaroundReds = workaroundRed.report.diagnostics.filter((d) => d.ruleId === 'GOV-UNDEFINED-UTILITY-001')
    const workaroundMissing = REPORTED.filter((name, index) => !workaroundReds.some((d) => d.message.startsWith(`apps/approvals/src/ApprovalsTabs.tsx:${index + 4}:`)
      && d.message.includes(`"${name}"`) && d.message.includes('apps/approvals/src/globals.css')))
    if (workaroundMissing.length || workaroundReds.length !== REPORTED.length) {
      throw new Error(`each reported name inside a workaround file must still block by file:line, judged with that app's own entry (missing ${workaroundMissing.join(', ') || 'none'}; ${workaroundReds.length} GOV-UNDEFINED-UTILITY-001 cells):${JSON.stringify(workaroundRed.report.diagnostics, null, 2)}`)
    }
    rmSync(join(mirror, 'apps/approvals'), { recursive: true, force: true })
    writeFileSync(backlogPath, seededBacklog)
    console.log('✅ positive: classes an app defines in its own CSS entry (@theme color, @utility, plain class) in a registered @ds-workaround patch do not block; the four reported names in the same file still block, each by file:line')

    // (c) 儀器失效:Tailwind 編譯器 / typescript 載不起來 → 照擋並寫原因(不當成「沒有發現」)
    writeFileSync(templateRow, `export const Paid = () => <span className="text-caption ${REPORTED[2]}">Paid</span>\n`)
    const compilerLink = join(mirror, 'node_modules/@tailwindcss/node')
    const compilerTarget = realpathSync(compilerLink)
    rmSync(compilerLink)
    const noCompiler = expectFailure('GOV-UNDEFINED-UTILITY-001')
    if (!noCompiler.report.diagnostics.some((d) => d.ruleId === 'GOV-UNDEFINED-UTILITY-001' && d.message.includes('instrument failure') && String(d.evidence).includes('@tailwindcss/node'))) {
      throw new Error(`a theme that cannot load must block as an instrument failure naming the missing compiler:${JSON.stringify(noCompiler.report.diagnostics, null, 2)}`)
    }
    symlinkSync(compilerTarget, compilerLink)
    const typescriptLink = join(mirror, 'node_modules/typescript')
    const typescriptTarget = realpathSync(typescriptLink)
    rmSync(typescriptLink)
    const noTypescript = expectFailure('GOV-UNDEFINED-UTILITY-001')
    if (!noTypescript.report.diagnostics.some((d) => d.ruleId === 'GOV-UNDEFINED-UTILITY-001' && d.message.includes('typescript cannot be loaded') && d.message.includes('instrument failure'))) {
      throw new Error(`missing typescript must block as an instrument failure:${JSON.stringify(noTypescript.report.diagnostics, null, 2)}`)
    }
    symlinkSync(typescriptTarget, typescriptLink)
    rmSync(templateRow)
    if (runCheck().status !== 0) throw new Error('undefined-utility fixture did not restore a passing snapshot')
    console.log('✅ negative: when the Tailwind compiler or typescript cannot load, GOV-UNDEFINED-UTILITY-001 blocks as an instrument failure instead of passing')
  }

  // ── 2026-11-26 產品 canary 缺陷 2:內容欠債基準(只擋新增 / 增加,基準只准縮小)──
  const debtWriter = join(dsDest, 'ds-canonical/fork/consumer/governance-content-debt.mjs')
  const runDebt = (...args) => spawnSync(process.execPath, ['--', debtWriter, '--repo', mirror, ...args], { cwd: root, encoding: 'utf8' })
  const debtBaselinePath = join(mirror, 'governance/content-debt-baseline.json')
  const legacyInvoice = join(mirror, 'apps/template/src/LegacyInvoiceTable.tsx')
  const legacyRefund = join(mirror, 'apps/template/src/LegacyRefundBanner.tsx')
  writeFileSync(legacyInvoice, `export const LegacyInvoiceTable = () => <table style={{ padding: '13px', color: '#ff0000' }}><tbody><tr><td>INV-2041</td></tr></tbody></table>\n`)
  // 第二行的 px-4 讓這一檔另有一格 layout-space 欠債(BL-157:下面驗「已登記的格多一行 → 訊息只引那一行的原文與行號」)
  const legacyRefundContent = `export const LegacyRefundBanner = () => <div className="bg-popover text-popover-foreground">Refund pending</div>\nexport const LegacyRefundNote = () => <p className="px-4">Refund RF-2041 is on hold</p>\n`
  writeFileSync(legacyRefund, legacyRefundContent)
  const withoutBaseline = expectFailure('GOV-CONTENT-001')
  if (existsSync(debtBaselinePath) || withoutBaseline.report.evidence?.contentDebt?.baseline !== null) {
    throw new Error('a missing baseline must keep the previous all-blocking behavior')
  }
  // 2026-12-04(BL-152):有上限的並行重播。同一份帶違規(兩個檔違反 GOV-CONTENT-001)的 fixture,並行度 1(= 以前的串行)、4、
  // 與預設(依機器)三份報告整份逐位元相同;並行度真的生效:同時在跑的重播子行程 1 → 恰 1、4 → 2..4。印兩種牆鐘(量測)。
  {
    const serialStarted = Date.now()
    const serialRun = runCheck({ replayConcurrency: 1, countReplayConcurrency: true })
    const serialSeconds = ((Date.now() - serialStarted) / 1000).toFixed(1)
    const parallelStarted = Date.now()
    const parallelRun = runCheck({ replayConcurrency: 4, countReplayConcurrency: true })
    const parallelSeconds = ((Date.now() - parallelStarted) / 1000).toFixed(1)
    const violatingFiles = new Set(parallelRun.report.diagnostics
      .filter((d) => d.ruleId === 'GOV-CONTENT-001')
      .map((d) => d.message.split(' violates ')[0]))
    // report.timing(BL-626)每次執行都不同、不進 attestationDigest;其餘整份逐位元比。timing 本身:每支 hook 的次數加總 = 實際啟動的子行程數。
    const withoutTiming = (report) => JSON.stringify({ ...report, timing: null })
    const timingProblems = (run) => {
      const timing = run.report.timing
      const hooks = timing?.replay?.hooks || []
      const executions = hooks.reduce((total, item) => total + item.executions, 0)
      return timing?.schemaVersion !== 1
        || !(timing.totalMs >= 0) || !(timing.replay.wallMs >= 0) || timing.replay.wallMs > timing.totalMs
        || executions !== run.report.evidence.staticReplay.hookExecutions
        || hooks.some((item) => !run.report.evidence.staticReplay.hooks.includes(item.hook) || !(item.totalMs >= item.maxMs) || !(item.maxMs >= 0))
    }
    if (
      serialRun.status === 0
      || violatingFiles.size < 2
      || serialRun.status !== parallelRun.status
      || withoutTiming(serialRun.report) !== withoutTiming(parallelRun.report)
      || withoutTiming(withoutBaseline.report) !== withoutTiming(parallelRun.report)
      || serialRun.report.timing?.replay?.concurrency !== 1
      || parallelRun.report.timing?.replay?.concurrency !== 4
      || timingProblems(serialRun)
      || timingProblems(parallelRun)
      // BL-711:evidence.contentDebt.blockedByCheck 裡重播 hook 擋到的格數加總 = 這次 GOV-CONTENT-001 / 003 的筆數(沒有基準 = 每格一筆診斷;
      // governance:check 自己的未定義 utility 那一格另計)
      || Object.entries(parallelRun.report.evidence.contentDebt.blockedByCheck || {})
        .filter(([check]) => !check.startsWith('governance:check:'))
        .reduce((total, [, row]) => total + row.cells, 0)
        !== parallelRun.report.diagnostics.filter((d) => d.ruleId === 'GOV-CONTENT-001' || d.ruleId === 'GOV-CONTENT-003').length
      || !Object.values(parallelRun.report.evidence.contentDebt.blockedByCheck || {}).every((row) => row.lines >= row.cells)
    ) {
      throw new Error(`bounded parallel replay changed the report:${JSON.stringify({
        violatingFiles: [...violatingFiles],
        serial: serialRun.report.diagnostics,
        parallel: parallelRun.report.diagnostics,
        timing: [serialRun.report.timing, parallelRun.report.timing],
      })}`)
    }
    if (
      serialRun.concurrency?.peak !== 1
      || !(parallelRun.concurrency?.peak >= 2 && parallelRun.concurrency.peak <= 4)
      || serialRun.concurrency.children !== parallelRun.report.evidence.staticReplay.hookExecutions
      || parallelRun.concurrency.children !== serialRun.concurrency.children
    ) {
      throw new Error(`replay concurrency was not what was asked for:${JSON.stringify({ serial: serialRun.concurrency, parallel: parallelRun.concurrency })}`)
    }
    console.log(`✅ positive: bounded parallel replay keeps the whole report byte-identical(違規 ${violatingFiles.size} 檔;hook 執行 ${parallelRun.report.evidence.staticReplay.hookExecutions} 次;並行度 1:${serialSeconds} 秒、同時最多 ${serialRun.concurrency.peak};並行度 4:${parallelSeconds} 秒、同時最多 ${parallelRun.concurrency.peak})`)
  }
  {
    const badConcurrency = spawnSync(process.execPath, ['--', checkScript, '--repo', mirror, '--json', '--hooks-off', '--replay-concurrency', '0'], { cwd: root, encoding: 'utf8' })
    if (badConcurrency.status !== 64 || !badConcurrency.stderr.includes('--replay-concurrency <1-64>')) {
      throw new Error(`--replay-concurrency 0 must be refused as usage:${badConcurrency.status} ${badConcurrency.stderr}`)
    }
  }
  // 2026-12-04(BL-152 第 2、3 步):副檔名預篩 + 同一個 app 的 escape 標記計數只掃一次。同一份帶違規的 fixture
  //(上面兩個 GOV-CONTENT-001 檔 + 這裡加的 11 個帶標記的檔,app 存量 > 每個 app 10 個的額度,其中一檔理由太短 → escape 計數擋),
  // 預設(兩件都做)與 --replay-reference(兩件都不做 = 2026-12-04 以前的重播)兩份報告:診斷逐筆相同、ok / status 相同,
  // evidence 只有 staticReplay 的計數與開關不同,且預設的 hookExecutions + prefilteredPairs = 參照的 hookExecutions。
  // 共用掃描真的生效:預設那次子行程都拿到同一個私有暫存夾、裡面只出現 1 筆紀錄(只有 apps/template 一個 app);參照那次沒有暫存夾。
  {
    const markerFiles = []
    for (let index = 1; index <= 11; index += 1) {
      const file = join(mirror, 'apps/template/src', `ReplayMemoSeed${index}.tsx`)
      writeFileSync(file, index === 11
        ? `// @ds-misuse-allow: 暫時\nexport const ReplayMemoSeed${index} = () => <div>Seed ${index}</div>\n`
        : `// @ds-misuse-allow: 這一列是唯讀摘要,刻意不用可互動的 MenuItem(第 ${index} 列)\nexport const ReplayMemoSeed${index} = () => <div>Seed ${index}</div>\n`)
      markerFiles.push(file)
    }
    const optimizedRun = runCheck({ countReplayConcurrency: true })
    const referenceRun = runCheck({ countReplayConcurrency: true, replayReference: true })
    for (const file of markerFiles) rmSync(file)
    const withoutReplayCounters = (report) => JSON.stringify({
      ...report,
      attestationDigest: null,
      timing: null,
      evidence: {
        ...report.evidence,
        staticReplay: { ...report.evidence.staticReplay, hookExecutions: null, prefilteredPairs: null, pathPrefilter: null, scanMemo: null },
      },
    })
    const optimized = optimizedRun.report.evidence.staticReplay
    const reference = referenceRun.report.evidence.staticReplay
    const ratchetBlocked = (run) => run.report.diagnostics.some((d) => d.ruleId === 'GOV-CONTENT-001'
      && d.message.includes('ReplayMemoSeed11.tsx')
      && d.message.includes('check_escape_marker_abuse.sh'))
    if (
      optimizedRun.status === 0
      || optimizedRun.status !== referenceRun.status
      || !ratchetBlocked(optimizedRun)
      || JSON.stringify(optimizedRun.report.diagnostics) !== JSON.stringify(referenceRun.report.diagnostics)
      || withoutReplayCounters(optimizedRun.report) !== withoutReplayCounters(referenceRun.report)
      || optimized.pathPrefilter !== true || optimized.scanMemo !== true
      || reference.pathPrefilter !== false || reference.scanMemo !== false
      || reference.prefilteredPairs !== 0
      || !(optimized.prefilteredPairs > 0)
      || optimized.hookExecutions + optimized.prefilteredPairs !== reference.hookExecutions
      || optimizedRun.concurrency?.children !== optimized.hookExecutions
      || referenceRun.concurrency?.children !== reference.hookExecutions
    ) {
      throw new Error(`replay path prefilter / scan memo changed the report:${JSON.stringify({
        status: [optimizedRun.status, referenceRun.status],
        ratchetBlocked: [ratchetBlocked(optimizedRun), ratchetBlocked(referenceRun)],
        optimized,
        reference,
        children: [optimizedRun.concurrency?.children, referenceRun.concurrency?.children],
        optimizedDiagnostics: optimizedRun.report.diagnostics,
        referenceDiagnostics: referenceRun.report.diagnostics,
      })}`)
    }
    if (
      optimizedRun.concurrency?.memoDirectories !== 1
      || optimizedRun.concurrency?.memoEntriesPeak !== 1
      || referenceRun.concurrency?.memoDirectories !== 0
      || referenceRun.concurrency?.memoEntriesPeak !== 0
      // BL-626:C24 標頭名單(每個產品 .tsx 都讀)在預設那次寫進同一個暫存夾、參照那次沒有暫存夾;兩份報告上面已比過逐筆相同
      || !optimizedRun.concurrency?.dsMemoModes?.includes('r3-header-names')
      || referenceRun.concurrency?.dsMemoModes?.length !== 0
    ) {
      throw new Error(`replay scan memo was not engaged as designed:${JSON.stringify({ optimized: optimizedRun.concurrency, reference: referenceRun.concurrency })}`)
    }
    console.log(`✅ positive: replay path prefilter + scan memo keep every diagnostic(hook 執行 ${optimized.hookExecutions} 次 + 預篩跳過 ${optimized.prefilteredPairs} 格 = 參照 ${reference.hookExecutions} 次;escape 計數紀錄 ${optimizedRun.concurrency.memoEntriesPeak} 筆;DS 推導值紀錄 ${optimizedRun.concurrency.dsMemoModes.join('、')})`)
  }
  const usage = runDebt('--record')
  if (usage.status !== 64 || existsSync(debtBaselinePath)) throw new Error(`--record without --by/--reason must be refused:${usage.stdout}${usage.stderr}`)
  // --list 在沒有基準時也要完整重播:它列的未登記集合 = 下一步 --record 登記的集合(轉換舊清單時靠它逐筆核對)。
  // 對照組:checker 只在有基準 / record / prune 時完整重播的話,沒有基準的 --list 每檔只剩第一支違規的 hook,下面的比對紅。
  const listed = runDebt('--list')
  const listedCount = /未登記\(會擋;--record 會登記的就是這些\):(\d+) 格 \/ (\d+) 筆/.exec(listed.stdout)
  if (listed.status !== 1 || !listedCount || existsSync(debtBaselinePath) || !listed.stdout.includes('LegacyInvoiceTable.tsx') || !listed.stdout.includes('LegacyRefundBanner.tsx')) {
    throw new Error(`content-debt --list must list every unrecorded finding without writing:${listed.stdout}\n${listed.stderr}`)
  }
  const recorded = runDebt('--record', '--by', 'Ada Chen (payments lead)', '--reason', 'Existing invoice and refund screens predate the 0.1.0-beta.151 upgrade; cleanup planned for Q1')
  if (recorded.status !== 0 || !existsSync(debtBaselinePath)) throw new Error(`content-debt record failed:${recorded.stdout}\n${recorded.stderr}`)
  const recordedBaseline = JSON.parse(readFileSync(debtBaselinePath, 'utf8'))
  const recordedCount = recordedBaseline.entries.length
  if (
    recordedCount < 2
    || !recordedBaseline.entries.some((entry) => entry.file === 'apps/template/src/LegacyInvoiceTable.tsx')
    || !recordedBaseline.entries.some((entry) => entry.file === 'apps/template/src/LegacyRefundBanner.tsx')
    || recordedBaseline.registrations.length !== 1
    || recordedBaseline.registrations[0].by !== 'Ada Chen (payments lead)'
    || !recorded.stdout.includes(`recordedContentDebt=${recordedCount}`)
    || !recorded.stdout.includes('Ada Chen (payments lead)')
    || JSON.stringify(recordedBaseline).includes(mirror)
  ) throw new Error(`content-debt record did not name its owner, count, or stay path-independent:${recorded.stdout}\n${JSON.stringify(recordedBaseline, null, 2)}`)
  const recordedFindings = recordedBaseline.entries.reduce((total, entry) => total + entry.items.length, 0)
  if (Number(listedCount[1]) !== recordedCount || Number(listedCount[2]) !== recordedFindings) {
    throw new Error(`--list showed ${listedCount[1]} cells / ${listedCount[2]} findings but --record registered ${recordedCount} / ${recordedFindings}:\n${listed.stdout}`)
  }
  console.log(`✅ positive: --list without a baseline shows exactly what --record registers (${recordedCount} cells / ${recordedFindings} findings)`)
  const baselined = runCheck()
  const debtInfo = baselined.report.diagnostics.find((d) => d.ruleId === 'GOV-CONTENT-DEBT-003')
  if (
    baselined.status !== 0
    || !baselined.report.ok
    || debtInfo?.severity !== 'INFO'
    || !debtInfo.message.includes(`recordedContentDebt=${recordedCount}`)
    || !debtInfo.message.includes('not content compliance')
    || baselined.report.evidence?.contentDebt?.recordedContentDebt !== recordedCount
  ) throw new Error(`recorded content debt still blocks or is not reported:${JSON.stringify(baselined.report.diagnostics)}`)
  console.log(`✅ positive: recorded content debt does not block and is reported as recordedContentDebt=${recordedCount}`)

  // 2026-11-27 r72:豁免清單 —— 每次 governance:check 都列出各標記被用幾次(只讀、不擋、不進 attestationDigest)。
  // 對照組:沒有這個檔時 cat-solid-ok 不在 byMarker 裡;加了之後計數與逐筆(檔:行 + 理由)都對得上。
  if (baselined.report.evidence?.exemptions?.byMarker?.['cat-solid-ok'] !== undefined) {
    throw new Error(`exemption census counted a marker that is not in the fixture:${JSON.stringify(baselined.report.evidence?.exemptions)}`)
  }
  const exemptionFixture = join(mirror, 'apps/template/src/CampaignBadges.tsx')
  writeFileSync(exemptionFixture, [
    '// @cat-solid-ok: 品牌活動色塊,白字對比已量過',
    'export const SpringBadge = 1 // @cat-solid-ok: 第二處活動色塊,同樣量過對比',
    'export const LiveClock = 2 /* @nondeterministic-ok: 只在使用者操作後產生,截圖不會出現 */',
    '',
  ].join('\n'))
  const census = runCheck()
  const exemptions = census.report.evidence?.exemptions
  if (
    census.status !== 0
    || exemptions?.byMarker?.['cat-solid-ok'] !== 2
    || exemptions?.byMarker?.['nondeterministic-ok'] !== 1
    || !exemptions.entries.some((entry) => entry.file === 'apps/template/src/CampaignBadges.tsx' && entry.line === 2
      && entry.marker === 'cat-solid-ok' && entry.reason === '第二處活動色塊,同樣量過對比')
    || !exemptions.entries.some((entry) => entry.marker === 'nondeterministic-ok' && entry.reason === '只在使用者操作後產生,截圖不會出現')
  ) throw new Error(`exemption census is missing or miscounted:${census.status}\n${JSON.stringify(exemptions, null, 2)}\n${JSON.stringify(census.report.diagnostics)}`)
  rmSync(exemptionFixture)
  console.log('✅ positive: governance:check lists every reasoned exemption and how often each marker is used')

  // 2026-12-01(BL-066):DS 待辦與暫時做法 —— 產品待辦 governance/backlog/items.json + `// @ds-workaround BL-###: <理由>`,
  // 對照已裝套件帳本 ds-changes.json 的 backlog。三條規則各一組「弄壞會紅」,共用一組「好的會綠」(同形狀、編號沒被解掉、有登記)。
  // 編號從真實帳本與待辦正本當場挑(帳本解掉的 / 還沒解的),不寫死 —— 之後的版本解掉它時本測試不會跟著失效。
  {
    const ledger = JSON.parse(readFileSync(join(dsDest, 'ds-changes.json'), 'utf8'))
    const resolvedIds = new Set()
    for (const section of Object.values(ledger.releases)) {
      for (const kind of ['changes', 'added', 'updated', 'errata', 'noVisibleChange']) for (const entry of section[kind] || []) for (const id of entry.backlog || []) resolvedIds.add(id)
    }
    const dsItems = JSON.parse(readFileSync(join(root, 'governance/backlog/items.json'), 'utf8')).items
    const [waitingId, strayId] = dsItems.filter((item) => item.status === 'open' && !resolvedIds.has(item.id)).map((item) => item.id)
    const resolvedId = [...resolvedIds].sort()[0]
    if (!waitingId || !strayId || !resolvedId) throw new Error(`ds-workaround fixture could not pick ids:${waitingId}/${strayId}/${resolvedId}`)
    const backlogPath = join(mirror, 'governance/backlog/items.json')
    const seededBacklog = existsSync(backlogPath) ? readFileSync(backlogPath) : null
    if (!seededBacklog || JSON.parse(seededBacklog).items.length !== 0) throw new Error('the template must ship an empty governance/backlog/items.json seed')
    const workaroundFile = join(mirror, 'apps/template/src/OrderListFooter.tsx')
    const writeBacklog = (items) => writeFileSync(backlogPath, JSON.stringify({ schemaVersion: 1, items }, null, 2) + '\n')
    const writeWorkaround = (lines) => writeFileSync(workaroundFile, [...lines, ''].join('\n'))
    const waitingRow = (id, ds) => ({ id, title: '訂單清單分頁列下方多一行空白', status: 'waiting-upstream', dsBacklog: ds, evidence: ['apps/template/src/OrderListFooter.tsx:1'] })
    const ruleMessages = (result, ruleId) => result.report.diagnostics.filter((d) => d.ruleId === ruleId).map((d) => d.message)

    // 好的會綠:等的編號帳本還沒解、標記有登記、一般暫停列不提上游
    writeBacklog([
      waitingRow('ORD-1', [waitingId]),
      { id: 'ORD-2', title: '匯出 CSV 等財務確認欄位', status: 'blocked', blockedReason: '財務還沒給欄位清單' },
    ])
    writeWorkaround([`export const footerPadding = 12 // @ds-workaround ${waitingId}: 分頁列下方多一行空白,先自己收掉`])
    const greenWorkaround = runCheck()
    if (
      greenWorkaround.status !== 0
      || greenWorkaround.report.diagnostics.some((d) => /^GOV-(?:DS-WORKAROUND|BACKLOG)-/.test(d.ruleId))
      || greenWorkaround.report.evidence?.dsWorkarounds?.markers?.length !== 1
      || greenWorkaround.report.evidence?.dsWorkarounds?.waitingOnDesignSystem !== 1
    ) throw new Error(`a registered workaround for an unresolved design-system id must pass:${greenWorkaround.status}\n${JSON.stringify(greenWorkaround.report.diagnostics)}\n${JSON.stringify(greenWorkaround.report.evidence?.dsWorkarounds)}`)
    console.log(`✅ positive: a workaround marked @ds-workaround ${waitingId} with its waiting-upstream row passes while the installed ledger has not resolved it`)

    // (BL-202)標記只認註解記號後面緊接的 @ds-workaround:註解說明文字提到標記名稱、工具腳本字串裡的字樣都不是標記
    // (以前三行都會被當成格式錯的標記 → GOV-DS-WORKAROUND-002);同檔真的標記照收,格式錯的真標記照擋見下面 (b)。
    writeWorkaround([
      '// 這裡不標 @ds-workaround:分頁列的高度是規格寫的,不是暫時做法',
      "export const markerName = '@ds-workaround'",
      'export const markerHint = "write // @ds-workaround BL-123: why"',
      `export const footerPadding = 12 // @ds-workaround ${waitingId}: 分頁列下方多一行空白,先自己收掉`,
    ])
    const mentionsOnly = runCheck()
    if (
      mentionsOnly.status !== 0
      || mentionsOnly.report.diagnostics.some((d) => /^GOV-(?:DS-WORKAROUND|BACKLOG)-/.test(d.ruleId))
      || mentionsOnly.report.evidence?.dsWorkarounds?.markers?.length !== 1
    ) throw new Error(`mentions of @ds-workaround in comment prose or strings must not count as markers:${mentionsOnly.status}\n${JSON.stringify(mentionsOnly.report.diagnostics)}\n${JSON.stringify(mentionsOnly.report.evidence?.dsWorkarounds)}`)
    console.log('✅ positive: comment prose and strings that mention @ds-workaround are not markers; the real marker on the same file still counts')

    // (a) 帳本已解掉的編號還留在標記與未結列上 → GOV-DS-WORKAROUND-001,指名 檔:行 與列
    writeBacklog([waitingRow('ORD-1', [resolvedId])])
    writeWorkaround([`export const footerPadding = 12 // @ds-workaround ${resolvedId}: 分頁列下方多一行空白,先自己收掉`])
    const resolvedBlocked = expectFailure('GOV-DS-WORKAROUND-001')
    const resolvedMessages = ruleMessages(resolvedBlocked, 'GOV-DS-WORKAROUND-001')
    if (
      !resolvedMessages.some((message) => message.includes('apps/template/src/OrderListFooter.tsx:1') && message.includes(resolvedId))
      || !resolvedMessages.some((message) => message.includes('ORD-1') && message.includes(resolvedId))
      || ruleMessages(resolvedBlocked, 'GOV-DS-WORKAROUND-002').length
    ) throw new Error(`a workaround the installed release resolved must block by file:line and row:${JSON.stringify(resolvedBlocked.report.diagnostics)}`)
    console.log(`✅ negative: @ds-workaround ${resolvedId} and the row waiting on it block once the installed ledger resolves ${resolvedId} (GOV-DS-WORKAROUND-001)`)

    // (b) 標記的編號不在任何未結列、標記缺編號 → GOV-DS-WORKAROUND-002
    writeBacklog([waitingRow('ORD-1', [waitingId])])
    writeWorkaround([
      `export const footerPadding = 12 // @ds-workaround ${strayId}: 沒登記進待辦的暫時做法`,
      'export const headerGap = 8 // @ds-workaround: 沒寫編號',
    ])
    const strayBlocked = expectFailure('GOV-DS-WORKAROUND-002')
    const strayMessages = ruleMessages(strayBlocked, 'GOV-DS-WORKAROUND-002')
    if (
      !strayMessages.some((message) => message.includes('OrderListFooter.tsx:1') && message.includes(strayId))
      || !strayMessages.some((message) => message.includes('OrderListFooter.tsx:2') && message.includes('malformed'))
    ) throw new Error(`an unregistered or malformed @ds-workaround must block:${JSON.stringify(strayBlocked.report.diagnostics)}`)
    console.log('✅ negative: a @ds-workaround whose id has no open row, or with no id, blocks (GOV-DS-WORKAROUND-002)')

    // 說自己已經不等的列不算在等(BL-1074):否定要緊接在前面;同一段字別處還在等(ORD-4)、否定的是別件事(ORD-5)照擋
    const notWaitingRows = ['這一列不再等上游', '不用再等設計系統,已改用新版', '已經不等 DS', 'No longer waiting on upstream', 'We are not waiting for the design system']
      .map((notes, index) => ({ id: `ORD-${index + 11}`, title: '訂單清單已換成新版的分頁列', status: 'open', notes }))
    // (c) 等上游的列沒有 DS 編號 → GOV-DS-WORKAROUND-003(waiting-upstream 沒有 dsBacklog;暫停列的字寫等上游)
    writeBacklog([
      { id: 'ORD-1', title: '訂單清單分頁列下方多一行空白', status: 'waiting-upstream' },
      { id: 'ORD-3', title: '表格空狀態只在中間區置中', status: 'blocked', blockedReason: '等上游修 DataTable 的空狀態' },
      { id: 'ORD-4', title: '匯出鈕改用新的按鈕', status: 'open', notes: '分頁列不再等上游;表格空狀態還在等上游' },
      { id: 'ORD-5', title: '篩選列改用新的欄位', status: 'open', notes: 'Not sure when it lands, waiting on upstream' },
      ...notWaitingRows,
    ])
    writeWorkaround(['export const footerPadding = 12'])
    const unnumbered = expectFailure('GOV-DS-WORKAROUND-003')
    const unnumberedMessages = ruleMessages(unnumbered, 'GOV-DS-WORKAROUND-003')
    if (['ORD-1', 'ORD-3', 'ORD-4', 'ORD-5'].some((id) => !unnumberedMessages.some((message) => message.includes(`${id} `)))
      || notWaitingRows.some(({ id }) => unnumberedMessages.some((message) => message.includes(`${id} `)))) {
      throw new Error(`rows waiting on the design system without dsBacklog must block, rows that say they no longer wait must not:${JSON.stringify(unnumbered.report.diagnostics)}`)
    }
    console.log('✅ negative: rows waiting on the design system without dsBacklog block (GOV-DS-WORKAROUND-003)')

    // 待辦檔本身:用了 DS 的 BL- 前綴當產品編號 → GOV-BACKLOG-001;governance/backlog/ 多放檔 → GOV-EXTENSION-001
    writeBacklog([{ id: waitingId, title: '把 DS 的編號當產品編號', status: 'open' }])
    const strayGovernanceFile = join(mirror, 'governance/backlog/README.md')
    writeFileSync(strayGovernanceFile, '# Backlog notes\n')
    const invalidBacklog = expectFailure('GOV-BACKLOG-001')
    if (!invalidBacklog.report.diagnostics.some((d) => d.ruleId === 'GOV-EXTENSION-001' && d.message.includes('governance/backlog'))) {
      throw new Error(`governance/backlog/ must hold only items.json:${JSON.stringify(invalidBacklog.report.diagnostics)}`)
    }
    rmSync(strayGovernanceFile)
    rmSync(workaroundFile)
    writeFileSync(backlogPath, seededBacklog)
    console.log('✅ negative: an invalid product backlog (GOV-BACKLOG-001) or an extra file in governance/backlog/ (GOV-EXTENSION-001) blocks')

    // 結束前畫面稽核的收據與報告(BL-714 (a)):hook 指定寫在 governance/product-ui-audit/,治理檢查要收得下;多放別種檔 → 照擋
    const auditDirectory = join(mirror, 'governance/product-ui-audit')
    mkdirSync(auditDirectory, { recursive: true })
    writeFileSync(join(auditDirectory, 'receipt.json'), JSON.stringify({ fingerprint: 'sample', report: 'governance/product-ui-audit/2026-12-22-orders.md' }))
    writeFileSync(join(auditDirectory, '2026-12-22-orders.md'), '# Orders page audit\n')
    const auditHome = runCheck()
    if (auditHome.status !== 0) throw new Error(`the stop-time audit receipt and its report must pass:${auditHome.status}\n${JSON.stringify(auditHome.report.diagnostics)}`)
    const strayAuditFile = join(auditDirectory, 'policy.mjs')
    writeFileSync(strayAuditFile, 'export default {}\n')
    const strayAudit = expectFailure('GOV-EXTENSION-001')
    if (!strayAudit.report.diagnostics.some((d) => d.ruleId === 'GOV-EXTENSION-001' && d.message.includes('policy.mjs'))) {
      throw new Error(`governance/product-ui-audit/ must hold only the receipt and .md reports:${JSON.stringify(strayAudit.report.diagnostics)}`)
    }
    rmSync(auditDirectory, { recursive: true })
    console.log('✅ positive: governance/product-ui-audit/ holds the stop-time audit receipt and its reports;negative: any other file there (GOV-EXTENSION-001) blocks')
  }

  await upgradeAccountCases(dsDest)

  const newPayout = join(mirror, 'apps/template/src/NewPayoutCard.tsx')
  writeFileSync(newPayout, `export const NewPayoutCard = () => <table style={{ padding: '13px', color: '#ff0000' }}><tbody><tr><td>PO-118</td></tr></tbody></table>\n`)
  const newBlocked = expectFailure('GOV-CONTENT-001')
  const newContentDiagnostics = newBlocked.report.diagnostics.filter((d) => d.ruleId === 'GOV-CONTENT-001')
  if (!newContentDiagnostics.some((d) => d.message.includes('NewPayoutCard.tsx')) || newContentDiagnostics.some((d) => d.message.includes('Legacy'))) {
    throw new Error(`a new finding must block by name while recorded debt stays quiet:${JSON.stringify(newContentDiagnostics)}`)
  }
  rmSync(newPayout)
  const originalInvoice = readFileSync(legacyInvoice)
  // 同一格多一種發現(hook 逐行列出的另一類違規)→ 擋。指紋的粒度 = hook 報出的發現行:hook 把同類的多處合成
  // 一行時(例:check_consumer_app_invariants.sh 對兩張手刻 <table> 只報一行),同類多一處看不出來 —— 量具的上限,寫在文件。
  writeFileSync(legacyInvoice, `export const LegacyInvoiceTable = () => <table style={{ padding: '13px', color: '#ff0000' }}><tbody><tr><td>INV-2041</td></tr></tbody></table>\nexport const LegacyInvoiceStatus = () => <div className="bg-popover text-popover-foreground">Overdue</div>\n`)
  const increasedBlocked = expectFailure('GOV-CONTENT-001')
  if (!increasedBlocked.report.diagnostics.some((d) => d.ruleId === 'GOV-CONTENT-001' && d.message.includes('LegacyInvoiceTable.tsx') && d.message.includes('not in governance/content-debt-baseline.json'))) {
    throw new Error(`more findings in a recorded cell must block:${JSON.stringify(increasedBlocked.report.diagnostics)}`)
  }
  writeFileSync(legacyInvoice, originalInvoice)
  console.log('✅ negative: a finding in a new file, or a new kind of finding in a recorded cell, blocks and names the file')

  // BL-157(2026-12-01,workspace 回報「擋 27 筆、沒列行號」):訊息引 hook 報告的原文(行號、數字照留、照報告順序)。
  // (a) 這一檔這支 hook 沒有任何登記 → 整份報告都是新的,訊息說明計數單位,並引出被擋那一行的行號與原文;
  // (b) 已登記的格多一行 → 只引那一行(hook 固定的說明文字已登記,不重複出現)。
  // 對照組:改回舊訊息(8 筆正規化指紋、數字換成 #、照雜湊排序)時,下面兩段的 `4:` / `3:` 都找不到 → 紅。
  const refundSummary = join(mirror, 'apps/template/src/RefundSummary.tsx')
  writeFileSync(refundSummary, 'export const RefundSummary = () => (\n  <div className="flex flex-col">\n    <p>Refund RF-2041</p>\n    <div className="p-4">Pending</div>\n  </div>\n)\n')
  const layoutNew = expectFailure('GOV-CONTENT-001').report.diagnostics.find((d) => d.ruleId === 'GOV-CONTENT-001'
    && d.message.startsWith('apps/template/src/RefundSummary.tsx violates check_layout_space_magic_numbers.sh'))
  if (
    !layoutNew
    || !layoutNew.message.includes('reported line(s) are not in governance/content-debt-baseline.json (this file has no recorded debt for this hook, so its whole report is new)')
    || !String(layoutNew.evidence).includes('4: <div className="p-4">Pending</div>')
    || String(layoutNew.evidence).indexOf('Detected Tailwind spacing magic numbers in apps/template/src/RefundSummary.tsx') > String(layoutNew.evidence).indexOf('4: <div className="p-4">Pending</div>')
  ) throw new Error(`a new file's layout-space report must be quoted with its source line numbers, in report order:${JSON.stringify(layoutNew)}`)
  rmSync(refundSummary)
  writeFileSync(legacyRefund, `${legacyRefundContent}export const LegacyRefundAmount = () => <span className="mt-2">NT$ 1,280</span>\n`)
  const layoutGrown = expectFailure('GOV-CONTENT-001').report.diagnostics.find((d) => d.ruleId === 'GOV-CONTENT-001'
    && d.message.startsWith('apps/template/src/LegacyRefundBanner.tsx violates check_layout_space_magic_numbers.sh'))
  if (
    !layoutGrown
    || !layoutGrown.message.endsWith('; 1 reported line(s) are not in governance/content-debt-baseline.json')
    || layoutGrown.evidence !== '3:export const LegacyRefundAmount = () => <span className="mt-2">NT$ 1,280</span>'
  ) throw new Error(`a recorded cell that grows by one line must quote exactly that line with its number:${JSON.stringify(layoutGrown)}`)
  writeFileSync(legacyRefund, legacyRefundContent)
  if (runCheck().status !== 0) throw new Error('BL-157 layout-space fixtures did not restore a passing snapshot')
  console.log('✅ negative: an unrecorded content finding is quoted as the hook printed it, with source line numbers (BL-157)')

  // BL-438:class 產生不出樣式(GOV-UNDEFINED-UTILITY-001)不能登記成內容欠債;唯一不重擋的 = 同一個檔的同一個 class 已由
  // token registry 檢查登記過。LegacyRefundBanner 的 bg-popover / text-popover-foreground(shadcn 相容別名)是那一種:--record 後
  // 只有 check_opacity_token_usage.sh 那一格,沒有這個規則的格,檢查照綠。
  // 對照組三個:(a) 同檔新寫 text-fg-link → 照擋、只指名那一個;(b) --record 收不進去、記完還是擋;(c) 已登記的 class 寫到另一個檔 → 照擋。
  // (d) 0.1.0-beta.162–167 登記過的舊條目讀得進來、算待移除,--prune 拿掉後檢查照綠(舊基準不會卡死)。
  {
    const isUndefined = (d) => d.ruleId === 'GOV-UNDEFINED-UTILITY-001'
    if (
      recordedBaseline.entries.some((entry) => entry.ruleId === 'GOV-UNDEFINED-UTILITY-001')
      || !recordedBaseline.entries.some((entry) => entry.file === 'apps/template/src/LegacyRefundBanner.tsx' && entry.hook === 'check_opacity_token_usage.sh'
        && entry.items.some((item) => item.text.includes('bg-popover text-popover-foreground')))
    ) throw new Error(`classes that produce no style must not become their own content-debt cell:${JSON.stringify(recordedBaseline.entries)}`)
    const clean = runCheck()
    if (clean.status !== 0 || clean.report.evidence.undefinedUtilities.alreadyRecorded !== 2) {
      throw new Error(`a class the token registry check already recorded in the same file must not block twice:${JSON.stringify(clean.report.diagnostics)}\n${JSON.stringify(clean.report.evidence.undefinedUtilities)}`)
    }
    writeFileSync(legacyRefund, `${legacyRefundContent}export const LegacyRefundTag = () => <span className="text-fg-link">RF-2041</span>\n`)
    const utilityGrown = expectFailure('GOV-UNDEFINED-UTILITY-001').report.diagnostics.filter(isUndefined)
    if (
      utilityGrown.length !== 1
      || !utilityGrown[0].message.startsWith('apps/template/src/LegacyRefundBanner.tsx:3:')
      || !utilityGrown[0].message.includes('"text-fg-link"')
      || !String(utilityGrown[0].evidence).includes('cannot be recorded as content debt')
    ) throw new Error(`a new class that produces no style must block on exactly that class:${JSON.stringify(utilityGrown)}`)
    const beforeRecord = readFileSync(debtBaselinePath)
    runDebt('--record', '--by', 'OG', '--reason', 'try to keep a class that produces no style')
    if (
      JSON.parse(readFileSync(debtBaselinePath, 'utf8')).entries.some((entry) => entry.ruleId === 'GOV-UNDEFINED-UTILITY-001')
      || expectFailure('GOV-UNDEFINED-UTILITY-001').report.diagnostics.filter(isUndefined).length !== 1
    ) throw new Error('--record must not register a class that produces no style')
    writeFileSync(debtBaselinePath, beforeRecord)
    writeFileSync(legacyRefund, legacyRefundContent)
    const otherFile = join(mirror, 'apps/template/src/RefundPopover.tsx')
    writeFileSync(otherFile, `export const RefundPopover = () => <div className="bg-popover">RF-2041</div>\n`)
    if (!expectFailure('GOV-UNDEFINED-UTILITY-001').report.diagnostics.some((d) => isUndefined(d) && d.message.startsWith('apps/template/src/RefundPopover.tsx:1:'))) {
      throw new Error('a class recorded in one file must still block in another file')
    }
    rmSync(otherFile)
    const legacyBaseline = JSON.parse(beforeRecord.toString('utf8'))
    const legacyText = '"bg-popover" at #:#'
    legacyBaseline.entries.push({
      ...legacyBaseline.entries.find((entry) => entry.file === 'apps/template/src/LegacyRefundBanner.tsx'),
      hook: 'undefined-tailwind-utility',
      event: 'governance:check',
      ruleId: 'GOV-UNDEFINED-UTILITY-001',
      items: [{ fingerprint: createHash('sha256').update(legacyText).digest('hex').slice(0, 16), text: legacyText, registration: legacyBaseline.registrations[0].id }],
    })
    const entryKey = (entry) => [entry.file, entry.hook, entry.event, entry.ruleId].join('\u0000')
    legacyBaseline.entries.sort((a, b) => Buffer.compare(Buffer.from(entryKey(a)), Buffer.from(entryKey(b))))
    legacyBaseline.entriesSha256 = createHash('sha256').update(JSON.stringify({ schemaVersion: 1, kind: legacyBaseline.kind, registrations: legacyBaseline.registrations, entries: legacyBaseline.entries })).digest('hex')
    writeFileSync(debtBaselinePath, JSON.stringify(legacyBaseline, null, 2) + '\n')
    const legacyStale = expectFailure('GOV-CONTENT-DEBT-002')
    if (legacyStale.report.diagnostics.some((d) => d.ruleId === 'GOV-CONTENT-DEBT-001')) throw new Error(`a baseline with entries of the retired rule must stay readable:${JSON.stringify(legacyStale.report.diagnostics)}`)
    if (runDebt('--prune').status !== 0 || !readFileSync(debtBaselinePath).equals(beforeRecord) || runCheck().status !== 0) {
      throw new Error('--prune must remove the entries an older release recorded for this rule and restore a passing snapshot')
    }
    console.log('✅ positive/negative: a class that produces no style cannot be recorded; only the same class in the same file already recorded by the token registry check is not blocked twice; entries from older releases are pruned')
  }
  {
    // 登記對的是「哪條規則 + 哪一行內容」,不是檢查印的字(BL-818、BL-837;錨例 = 規格路徑改了一次,產品 16 個登記過的檔升版會重新被擋)。
    // 上一版登記的樣子 = 把現在這份基準的幾行換成舊字;比得上 → 不擋,下一次 --prune 寫成現在的字(整份跟原本逐位元相同)。
    const current = readFileSync(debtBaselinePath)
    const invoiceCell = { file: 'LegacyInvoiceTable.tsx', hook: 'check_consumer_app_invariants.sh' }
    const refundCell = { file: 'LegacyRefundBanner.tsx', hook: 'check_layout_space_magic_numbers.sh' }
    const recordedAs = (edits) => {
      const baseline = JSON.parse(current.toString('utf8'))
      for (const [{ file, hook }, from, to] of edits) {
        const entry = baseline.entries.find((item) => item.file.endsWith(file) && item.hook === hook)
        const index = from === null ? entry?.items.length : entry?.items.findIndex((item) => from.test(item.text)) ?? -1
        if (!(index >= 0)) throw new Error(`the fixture needs a recorded ${hook} line matching ${from} in ${file}`)
        const line = to === null ? [] : [{ fingerprint: createHash('sha256').update(to).digest('hex').slice(0, 16), text: to, registration: entry.items[0].registration }]
        entry.items.splice(index, 1, ...line)
        entry.items.sort((a, b) => Buffer.compare(Buffer.from(a.fingerprint), Buffer.from(b.fingerprint)))
      }
      baseline.entriesSha256 = createHash('sha256').update(JSON.stringify({ schemaVersion: 1, kind: baseline.kind, registrations: baseline.registrations, entries: baseline.entries })).digest('hex')
      return JSON.stringify(baseline, null, 2) + '\n'
    }
    for (const [what, edits] of [
      ['說明裡的規格路徑改了', [[refundCell, /^完整 # 條規則 → /, '完整 # 條規則 → packages/design-system/src/tokens/spacing.md']]],
      ['說明整行拿掉了', [[invoiceCell, null, 'Per-bug fix paths → /tmp/codex-ssot-output.txt(M# codex synthesis #-#-#)']]],
      ['說明多了一行', [[refundCell, /^修法 # 選 #:$/, null]]],
      ['帶檔名的那一句改了', [[refundCell, /^Detected Tailwind spacing magic numbers in /, 'Found hard-coded spacing in apps/template/src/LegacyRefundBanner.tsx:']]],
      ['規則句的修法改了', [[invoiceCell, /^- 手刻 raw <table>/, '- 手刻 raw <table><thead>/<tbody> 資料表 → 改用 DataTable(data-table.spec.md:#)']]],
      ['規則句換了說法', [[invoiceCell, /^- 手刻 raw <table>/, '- 自己手刻 <table><thead>/<tbody> 資料表 → 改用 DataTable']]],
    ]) {
      const previousRelease = recordedAs(edits)
      writeFileSync(debtBaselinePath, previousRelease)
      const upgraded = runCheck()
      if (upgraded.status !== 0 || readFileSync(debtBaselinePath, 'utf8') !== previousRelease) {
        throw new Error(`${what}:debt recorded with the previous wording of a check must not block the upgrade:${upgraded.stdout}\n${upgraded.stderr}`)
      }
      const rewritten = runDebt('--prune')
      if (rewritten.status !== 0 || !readFileSync(debtBaselinePath).equals(current)) {
        throw new Error(`${what}:--prune must rewrite the previous wording to the current one:${rewritten.stdout}\n${rewritten.stderr}`)
      }
    }
    // 對照:發現不一樣就照擋 —— 登記的是另一行程式、是另一條規則、少登記一處、或規則一樣但位置不同
    for (const [what, edits, rules] of [
      ['登記的是另一行程式', [[refundCell, /^#: ?export const LegacyRefundNote/, '#:export const LegacyRefundTitle = () => <p className="px-#">Refund</p>']], ['GOV-CONTENT-001', 'GOV-CONTENT-DEBT-002']],
      ['登記的是另一條規則', [[invoiceCell, /^- 手刻 raw <table>/, '- native <select> 手刻下拉 → 必用 <Select> / <DropdownMenu>(build-ui-canonicals.md:#)']], ['GOV-CONTENT-001', 'GOV-CONTENT-DEBT-002']],
      ['這一處沒登記', [[invoiceCell, /^- 手刻 raw <table>/, null]], ['GOV-CONTENT-001']],
      ['登記過的那一處修好了', [[refundCell, null, '#:<p className="mt-#">Refund closed</p>']], ['GOV-CONTENT-DEBT-002']],
      ['同一支檢查、另一段的標題', [[refundCell, /^🚨 /, '🚨 COLOR-TOKEN BLOCKER(P#) — 這一格登記的是另一段']], ['GOV-CONTENT-001', 'GOV-CONTENT-DEBT-002']],
      ['規則一樣、位置不同', [[invoiceCell, /^- 手刻 raw <table>/, '- 手刻 raw <table><thead>/<tbody> 資料表(第 # 行 <table>)→ 必用 <DataTable>']], ['GOV-CONTENT-001', 'GOV-CONTENT-DEBT-002']],
    ]) {
      writeFileSync(debtBaselinePath, recordedAs(edits))
      const blocked = runCheck()
      const found = [...new Set(blocked.report.diagnostics.filter((d) => d.severity === 'BLOCKER').map((d) => d.ruleId))].sort()
      if (blocked.status === 0 || JSON.stringify(found) !== JSON.stringify(rules)) throw new Error(`${what}:expected ${rules.join(' + ')}, got ${found.join(' + ') || 'a pass'}`)
    }
    writeFileSync(debtBaselinePath, current)
    console.log('✅ positive/negative: recorded debt is matched by rule and source line, so a check may reword its guidance; a different line, rule or place still blocks')
  }
  {
    // 真的改檔案再重播(2026-12-22 核對找到的四種漏擋):抓到的內容印在「→」後面、括號裡,或那一筆發現沒有記號,都要跟登記的比。
    // before = 登記時的檔;grown = 多一處或換一處;每個檔只准出現列出的那幾條規則。
    const header = (...buttons) => `import { ChromeHeader } from '@qijenchen/design-system/patterns/header-canonical'
import { Button } from '@qijenchen/design-system/components/Button'
// @story-baseline-allow: 只驗登記比對,不是產品頁首
export const OrderHeader = () => (
  <ChromeHeader>
    ${buttons.join('\n    ')}
  </ChromeHeader>
)
`
    const samples = [
      ['印在「→」後面的按鈕多一顆', 'OrderHeader.tsx', header('<Button size="md">存檔</Button>'), header('<Button size="md">存檔</Button>', '<Button size="lg">送出</Button>'), ['GOV-CONTENT-001', 'GOV-CONTENT-DEBT-002']],
      ['登記的那一行自己有「→」,後面多一行', 'orderFormat.ts', 'export const parsed = (raw: string) => JSON.parse(raw) as any // 舊格式 → 新格式\n', 'export const parsed = (raw: string) => JSON.parse(raw) as any // 舊格式 → 新格式\nexport const total = (row: object) => row as any\n', ['GOV-CONTENT-001', 'GOV-CONTENT-DEBT-002']],
      ['括號裡換成帶數字的另一段程式', 'orderQueue.ts', 'enqueue(order as any)\n', 'enqueue(orders[0] as any)\n', ['GOV-CONTENT-001', 'GOV-CONTENT-DEBT-002']],
      ['登記兩筆、修好一筆', 'spacing-notes.md', '列距用 var(--layout-space-*),列高用 var(--field-height-*)\n', '列距用 var(--layout-space-*)\n', ['GOV-CONTENT-DEBT-002']],
    ]
    const current = readFileSync(debtBaselinePath)
    const pathOf = (file) => join(mirror, 'apps/template/src', file)
    for (const [, file, before] of samples) writeFileSync(pathOf(file), before)
    const registered = runDebt('--record', '--by', 'OG', '--reason', '登記後再改檔案,驗證新的那一處照擋')
    const unchanged = runCheck()
    if (registered.status !== 0 || unchanged.status !== 0) throw new Error(`the recorded samples must pass while the files are unchanged:${registered.stdout}\n${registered.stderr}\n${JSON.stringify(unchanged.report.diagnostics)}`)
    for (const [, file, , grown] of samples) writeFileSync(pathOf(file), grown)
    const changed = runCheck().report.diagnostics.filter((d) => d.severity === 'BLOCKER')
    for (const [what, file, , , rules] of samples) {
      const found = [...new Set(changed.filter((d) => `${d.message}\n${d.evidence ?? ''}`.includes(file)).map((d) => d.ruleId))].sort()
      if (JSON.stringify(found) !== JSON.stringify(rules)) throw new Error(`${what}:expected ${rules.join(' + ')} on ${file}, got ${found.join(' + ') || 'nothing'}:${JSON.stringify(changed, null, 2)}`)
    }
    for (const [, file] of samples) rmSync(pathOf(file))
    writeFileSync(debtBaselinePath, current)
    console.log('✅ positive/negative: what a check caught is compared wherever the check prints it (after an arrow, inside brackets), and a fixed finding asks for its record to be removed')
  }

  {
    // 登記檔每行只存前 240 字(實例 = 分隔線那一條尾巴的範例名改了,產品登記過的一筆在升版時重新被擋)。
    // 存下的那一段相同、後面只剩檢查寫死的字 → 同一筆;後面還有抓到的內容、多一處、換一個檔 → 照擋。
    // 上限從登記檔的 schema 讀,不另寫一份
    const RECORDED_TEXT_LIMIT = JSON.parse(readFileSync(fileURLToPath(new URL('../../infra/governance/schemas/content-debt-baseline.schema.json', import.meta.url)), 'utf8')).properties.entries.items.properties.items.items.properties.text.maxLength
    const separatorFile = 'OrderActions.tsx'
    const separator = `import { Button } from '@qijenchen/design-system/components/Button'
import { Separator } from '@qijenchen/design-system/components/Separator'
export const OrderActions = () => (
  <div className="flex items-center">
    <Button>核准</Button>
    <Separator orientation="vertical" />
    <Button>退回</Button>
  </div>
)
`
    const longFile = 'orderColumns.ts'
    const longLine = (tail) => `export const orderColumns = (row: object) => [row as any, ${Array.from({ length: 24 }, () => "'purchase-order'").join(', ')}, '${tail}']\n`
    const current = readFileSync(debtBaselinePath)
    const pathOf = (file) => join(mirror, 'apps/template/src', file)
    writeFileSync(pathOf(separatorFile), separator)
    writeFileSync(pathOf(longFile), longLine('supplier'))
    const registered = runDebt('--record', '--by', 'OG', '--reason', '超過 240 字的登記')
    if (registered.status !== 0 || runCheck().status !== 0) throw new Error(`long findings must pass right after they are recorded:${registered.stdout}\n${registered.stderr}`)
    const recorded = readFileSync(debtBaselinePath)
    // 登記檔看不出舊的後半是什麼:指紋換成另一句的,前 240 字照留(change 可再改那一段)
    const recordedWith = (change = (text) => text) => {
      const baseline = JSON.parse(recorded.toString('utf8'))
      const entry = baseline.entries.find((item) => item.file.endsWith(separatorFile) && item.hook === 'check_consumer_app_invariants.sh')
      const item = entry?.items.find(({ text }) => text.includes('<Separator>'))
      if (item?.text.length !== RECORDED_TEXT_LIMIT) throw new Error(`the fixture needs a recorded separator line cut at ${RECORDED_TEXT_LIMIT} characters:${JSON.stringify(entry)}`)
      item.text = change(item.text)
      item.fingerprint = sha(`${item.text}(Separator 範例「垂直」)`).slice(0, 16)
      entry.items.sort((a, b) => compareUtf8Bytes(a.fingerprint, b.fingerprint))
      baseline.entriesSha256 = sha(JSON.stringify({ schemaVersion: 1, kind: baseline.kind, registrations: baseline.registrations, entries: baseline.entries }))
      return JSON.stringify(baseline, null, 2) + '\n'
    }
    writeFileSync(debtBaselinePath, recordedWith())
    const upgraded = runCheck()
    if (upgraded.status !== 0) throw new Error(`a finding longer than ${RECORDED_TEXT_LIMIT} characters whose guidance changed after the recorded part must stay recorded:${JSON.stringify(upgraded.report.diagnostics)}`)
    if (runDebt('--prune').status !== 0 || !readFileSync(debtBaselinePath).equals(recorded)) throw new Error('--prune must rewrite a long recorded finding to the current wording')
    const blockersIn = (file) => [...new Set(runCheck().report.diagnostics
      .filter((d) => d.severity === 'BLOCKER' && `${d.message}\n${d.evidence ?? ''}`.includes(file)).map((d) => d.ruleId))].sort().join(' + ')
    const expectRules = (what, file, rules) => {
      const found = blockersIn(file)
      if (found !== rules) throw new Error(`${what}:expected ${rules} on ${file}, got ${found || 'nothing'}`)
    }
    writeFileSync(debtBaselinePath, recordedWith((text) => text.replace('旁邊是按鈕', '旁邊是欄位')))
    expectRules('存下的那一段不同', separatorFile, 'GOV-CONTENT-001 + GOV-CONTENT-DEBT-002')
    writeFileSync(debtBaselinePath, recorded)
    writeFileSync(pathOf(longFile), longLine('warehouse'))
    expectRules('前 240 字相同、後面是另一段程式', longFile, 'GOV-CONTENT-001 + GOV-CONTENT-DEBT-002')
    writeFileSync(pathOf(longFile), longLine('supplier') + longLine('supplier'))
    // 這支檢查把同一檔的幾處併成一行印,多一處 = 舊的那一行也不見了
    expectRules('同一檔多一處一樣的', longFile, 'GOV-CONTENT-001 + GOV-CONTENT-DEBT-002')
    writeFileSync(pathOf(longFile), longLine('supplier'))
    writeFileSync(debtBaselinePath, recordedWith())
    writeFileSync(pathOf(`New${separatorFile}`), separator)
    expectRules('同一句出現在另一個檔', `New${separatorFile}`, 'GOV-CONTENT-001')
    for (const file of [separatorFile, longFile, `New${separatorFile}`]) rmSync(pathOf(file))
    writeFileSync(debtBaselinePath, current)
    if (runCheck().status !== 0) throw new Error('long-finding fixtures did not restore a passing snapshot')
    console.log('✅ positive/negative: a recorded finding longer than 240 characters survives a wording change after the stored part; different code after it, one more occurrence, or another file still blocks')
  }

  rmSync(legacyRefund)
  const staleBlocked = expectFailure('GOV-CONTENT-DEBT-002')
  if (!staleBlocked.report.diagnostics.some((d) => d.ruleId === 'GOV-CONTENT-DEBT-002' && d.message.includes('LegacyRefundBanner.tsx') && d.message.includes('--prune'))) {
    throw new Error(`a fixed recorded finding must be removed from the baseline:${JSON.stringify(staleBlocked.report.diagnostics)}`)
  }
  const pruned = runDebt('--prune')
  const prunedBaseline = JSON.parse(readFileSync(debtBaselinePath, 'utf8'))
  if (
    pruned.status !== 0
    || prunedBaseline.entries.some((entry) => entry.file.includes('LegacyRefundBanner'))
    || prunedBaseline.entries.length >= recordedCount
    || runCheck().status !== 0
  ) throw new Error(`content-debt prune did not shrink the baseline to a passing state:${pruned.stdout}\n${pruned.stderr}`)
  const prunedAgain = runDebt('--prune')
  if (prunedAgain.status !== 0 || readFileSync(debtBaselinePath, 'utf8') !== JSON.stringify(prunedBaseline, null, 2) + '\n') {
    throw new Error('an unchanged prune must not rewrite the baseline')
  }
  console.log('✅ ratchet: a fixed finding blocks as GOV-CONTENT-DEBT-002 until --prune shrinks the baseline')

  // --amend(BL-434;workspace 2026-12-11:登記的說明寫錯或含擁有者禁用的字,手改會被 entriesSha256 擋,工具又沒有改法)。
  // 只換那一筆的說明、checker 重算雜湊 → governance:check 照舊綠;by / recordedAt / release / note / 條目逐欄不動,舊說明不留在檔裡。
  // 對照組:沒有 --amend 時唯一的改法是手改 → GOV-CONTENT-DEBT-001;登記不存在 / 新說明為空或超過上限 → 拒絕並指名、不寫檔。
  {
    const beforeAmendBytes = readFileSync(debtBaselinePath)
    const beforeAmend = JSON.parse(beforeAmendBytes.toString('utf8'))
    const oldReason = beforeAmend.registrations[0].reason
    const newReason = 'Invoice and refund screens predate the 0.1.0-beta.151 upgrade; cleanup planned for Q1 (wording corrected)'
    const amended = runDebt('--amend', String(beforeAmend.registrations[0].id), '--reason', newReason)
    const amendedBaseline = JSON.parse(readFileSync(debtBaselinePath, 'utf8'))
    if (
      amended.status !== 0
      || amendedBaseline.registrations[0].reason !== newReason
      || JSON.stringify({ ...amendedBaseline.registrations[0], reason: null }) !== JSON.stringify({ ...beforeAmend.registrations[0], reason: null })
      || JSON.stringify(amendedBaseline.entries) !== JSON.stringify(beforeAmend.entries)
      || amendedBaseline.note !== beforeAmend.note
      || amendedBaseline.entriesSha256 === beforeAmend.entriesSha256
      || JSON.stringify(amendedBaseline).includes(oldReason)
      || !amended.stdout.includes('entriesSha256 已重算')
      || runCheck().status !== 0
    ) throw new Error(`content-debt --amend must change only that reason and keep the check green:${amended.stdout}\n${amended.stderr}\n${JSON.stringify(amendedBaseline, null, 2)}`)
    const amendedBytes = readFileSync(debtBaselinePath)
    const refusals = [
      [['--amend', '9', '--reason', 'x'], 'registration #9 does not exist'],
      [['--amend', '1', '--reason', ''], 'the new reason is empty'],
      [['--amend', '1', '--reason', 'x'.repeat(2001)], 'the new reason is 2001 characters; the limit is 2000'],
    ]
    for (const [args, named] of refusals) {
      const refused = runDebt(...args)
      if (refused.status !== 1 || !refused.stderr.includes(named) || !readFileSync(debtBaselinePath).equals(amendedBytes)) {
        throw new Error(`content-debt ${args.slice(0, 2).join(' ')} must refuse, name it (${named}), and write nothing:${refused.stdout}\n${refused.stderr}`)
      }
    }
    const handAmended = JSON.parse(amendedBytes.toString('utf8'))
    handAmended.registrations[0].reason = 'Hand-corrected wording'
    writeFileSync(debtBaselinePath, JSON.stringify(handAmended, null, 2) + '\n')
    expectFailure('GOV-CONTENT-DEBT-001')
    writeFileSync(debtBaselinePath, beforeAmendBytes)
    if (runCheck().status !== 0) throw new Error('content-debt --amend fixture did not restore a passing snapshot')
    console.log('✅ positive/negative: --amend changes one registration reason and recomputes entriesSha256 (check stays green); a hand edit of the reason blocks as GOV-CONTENT-DEBT-001; an unknown id, an empty or an over-long reason is refused by name without writing')
  }

  // 2026-11-27(產品 canary 回報):workspace 的 checker --json 報告 182,001 bytes,governance:debt 經 spawnSync 的管線
  // 只收到 146,176 bytes —— checker 寫完立刻 process.exit(),還沒送出的部分被丟掉,JSON.parse 失敗,--list / --record 都做不了。
  // 這裡讓基準多出 1,000 筆已修好的發現,--list 的 checker 報告超過 200 KB,兩條讀法都要拿到完整 JSON:
  // checker 直接經 spawnSync 讀,以及 debt writer 逐筆列出。對照組:checker 結尾改回 `process.exit(ok ? 0 : 1)`,這一格紅。
  {
    const original = readFileSync(debtBaselinePath)
    const inflated = JSON.parse(original.toString('utf8'))
    const target = inflated.entries[0]
    const registration = target.items[0].registration
    const extraCount = 1000
    const extra = Array.from({ length: extraCount }, (_, index) => ({
      fingerprint: sha(`historical-finding-${index}`).slice(0, 16),
      text: '#: <td style={{ padding: "#px", color: "#ff#" }}>historical finding #, fixed in a later release; shaped like the source line a check quotes, and long enough that the whole report exceeds the pipe buffer</td>',
      registration,
    }))
    target.items = [...target.items, ...extra].sort((left, right) => compareUtf8Bytes(left.fingerprint, right.fingerprint)
      || compareUtf8Bytes(left.text, right.text)
      || (left.registration ?? 0) - (right.registration ?? 0))
    inflated.entriesSha256 = sha(JSON.stringify({ schemaVersion: 1, kind: inflated.kind, registrations: inflated.registrations, entries: inflated.entries }))
    writeFileSync(debtBaselinePath, JSON.stringify(inflated, null, 2) + '\n')
    const direct = spawnSync(process.execPath, ['--', checkScript, '--repo', mirror, '--hooks-off', '--json', '--content-debt-proposal', 'list'], {
      cwd: mirror,
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
    })
    let directReport = null
    try { directReport = JSON.parse(direct.stdout) } catch { /* 下面帶著長度報錯 */ }
    if (Buffer.byteLength(direct.stdout) <= 200 * 1024 || !directReport?.evidence?.contentDebt?.proposal?.listing) {
      throw new Error(`a >200 KB checker report must reach a spawnSync reader intact (got ${Buffer.byteLength(direct.stdout)} bytes, parsed=${Boolean(directReport)}):${String(direct.stderr).slice(0, 2000)}`)
    }
    const bigList = runDebt('--list')
    if (
      bigList.status !== 1
      || !bigList.stdout.includes(`已修好、待從基準移除(會擋,跑 --prune):1 格 / ${extraCount} 筆`)
      || bigList.stderr.includes('did not return a JSON report')
    ) throw new Error(`content-debt --list must read a >200 KB checker report in full:${bigList.stdout.slice(0, 2000)}\n${bigList.stderr.slice(0, 2000)}`)
    writeFileSync(debtBaselinePath, original)
    console.log(`✅ positive: a ${Buffer.byteLength(direct.stdout)}-byte checker report reaches spawnSync readers intact (checker and governance:debt --list)`)
  }

  const prunedBytes = readFileSync(debtBaselinePath)
  const widened = JSON.parse(prunedBytes.toString('utf8'))
  widened.entries.push({ ...structuredClone(widened.entries.at(-1)), file: 'apps/template/src/ZzHiddenPayoutTable.tsx' })
  writeFileSync(debtBaselinePath, JSON.stringify(widened, null, 2) + '\n')
  const widenedBlocked = expectFailure('GOV-CONTENT-DEBT-001')
  if (!widenedBlocked.report.diagnostics.some((d) => d.ruleId === 'GOV-CONTENT-DEBT-001'
    && String(d.evidence).includes('npm run governance:debt')
    && d.message.includes('git checkout -- governance/content-debt-baseline.json')
    && d.message.includes('--record'))) {
    throw new Error(`a hand-widened baseline must block and name both ways out:${JSON.stringify(widenedBlocked.report.diagnostics)}`)
  }
  // GOV-CONTENT-DEBT-001 指的兩條路都要走得通。--prune 沒有有效的基準可縮小 → 拒絕、不動檔。
  const widenedBytes = readFileSync(debtBaselinePath)
  const pruneInvalid = runDebt('--prune')
  if (pruneInvalid.status !== 1 || !pruneInvalid.stderr.includes('is invalid') || !readFileSync(debtBaselinePath).equals(widenedBytes)) {
    throw new Error(`--prune on an invalid baseline must refuse without writing:${pruneInvalid.stdout}\n${pruneInvalid.stderr}`)
  }
  // 對照組:提案模式把 GOV-CONTENT-DEBT-001 算成結構性阻擋的話,這次 --record 會回 refused,訊息指的路走不通。
  const phantomFile = widened.entries.at(-1).file
  const rerecorded = runDebt('--record', '--by', 'Ada Chen (payments lead)', '--reason', 'Baseline was hand-edited in a merge; re-recorded from scratch')
  const rerecordedBaseline = existsSync(debtBaselinePath) ? JSON.parse(readFileSync(debtBaselinePath, 'utf8')) : null
  if (
    rerecorded.status !== 0
    || !rerecorded.stdout.includes('從頭重建')
    || rerecordedBaseline?.registrations.length !== 1
    || rerecordedBaseline.registrations[0].reason !== 'Baseline was hand-edited in a merge; re-recorded from scratch'
    || rerecordedBaseline.entries.some((entry) => entry.file === phantomFile)
    || runCheck().status !== 0
  ) throw new Error(`--record must rebuild an invalid baseline as GOV-CONTENT-DEBT-001 says:${rerecorded.stdout}\n${rerecorded.stderr}`)
  console.log('✅ recovery: an invalid baseline refuses --prune and is rebuilt from scratch by --record, as GOV-CONTENT-DEBT-001 says')
  writeFileSync(debtBaselinePath, prunedBytes)
  rmSync(legacyInvoice)
  rmSync(debtBaselinePath)
  if (runCheck().status !== 0) throw new Error('content-debt fixture did not restore a passing snapshot')
  console.log('✅ negative: a baseline grown outside npm run governance:debt blocks as GOV-CONTENT-DEBT-001')

  const shadcnAliasPath = join(mirror, 'apps/template/src/ShadcnAliasBypass.tsx')
  writeFileSync(shadcnAliasPath, `export const ShadcnAliasBypass = () => <div className="bg-popover text-popover-foreground">x</div>\n`)
  expectFailure('GOV-CONTENT-001')
  rmSync(shadcnAliasPath)
  console.log('✅ negative: hooks-off replay blocks registry-owned shadcn compatibility aliases')

  const generatedNameBypasses = [
    join(mirror, 'apps/template/src/build/NestedBuildBypass.tsx'),
    join(mirror, 'apps/template/src/node_modules/local-shadow/NestedDependencyBypass.tsx'),
  ]
  for (const path of generatedNameBypasses) {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, `export const Hidden = () => <table style={{ padding: '13px', color: '#ff0000' }}><tbody><tr><td>x</td></tr></tbody></table>\n`)
  }
  expectFailure('GOV-CONTENT-001')
  rmSync(join(mirror, 'apps/template/src/build'), { recursive: true, force: true })
  rmSync(join(mirror, 'apps/template/src/node_modules'), { recursive: true, force: true })
  console.log('✅ negative: nested build/node_modules basenames cannot escape exhaustive source replay')

  // check_story_determinism.sh 2026-11-21(knowledge-prune WP-16)由 diagnostic 改成 governance-context-or-block:
  // 重播命中從 GOV-CONTENT-003(diagnostic 的 stderr)變成 GOV-CONTENT-001(擋),仍是 BLOCKER。
  const determinismPath = join(mirror, 'apps/template/src/DeterminismBypass.stories.tsx')
  writeFileSync(determinismPath, 'export const DeterminismBypass = { args: { now: Date.now() } }\n')
  const determinismBlocked = expectFailure('GOV-CONTENT-001')
  if (!determinismBlocked.report.diagnostics.some((d) => d.ruleId === 'GOV-CONTENT-001'
    && d.severity === 'BLOCKER'
    && String(d.message).includes('DeterminismBypass.stories.tsx')
    && String(d.message).includes('check_story_determinism.sh'))) {
    throw new Error(`story determinism replay was not attributed to check_story_determinism.sh:${JSON.stringify(determinismBlocked.report.diagnostics)}`)
  }
  rmSync(determinismPath)
  console.log('✅ negative: story determinism blocks in strict replay as GOV-CONTENT-001 BLOCKER')

  const missingAnchorPath = join(mirror, 'apps/template/src/MissingAnchor.tsx')
  // 要標記的是高風險元件名單(hooks/lib/_story_baseline_target.sh);一般元件(Button)2026-12-22 起不用標
  writeFileSync(missingAnchorPath, `import { Popover, PopoverTrigger } from '@qijenchen/design-system'\nexport const MissingAnchor = () => <Popover><PopoverTrigger>Save</PopoverTrigger></Popover>\n`)
  expectFailure('GOV-CONTENT-001')
  rmSync(missingAnchorPath)
  console.log('✅ negative: transcript-free CI requires durable @story-baseline evidence')

  const outsideSource = join(temp, 'outside-source.tsx')
  const sourceSymlink = join(mirror, 'apps/template/src/SymlinkEscape.tsx')
  writeFileSync(outsideSource, 'export const Outside = () => null\n')
  symlinkSync(outsideSource, sourceSymlink)
  expectFailure('GOV-SYMLINK-001')
  rmSync(sourceSymlink)
  console.log('✅ negative: source symlink cannot escape exhaustive replay or inventory attestation')

  const invalidUtf8Source = join(mirror, 'apps/template/src/InvalidUtf8.tsx')
  writeFileSync(invalidUtf8Source, Buffer.from([0x65, 0x78, 0x70, 0x6f, 0x72, 0x74, 0x20, 0xff, 0x0a]))
  expectFailure('GOV-CONTENT-002')
  rmSync(invalidUtf8Source)
  console.log('✅ negative: static replay rejects non-UTF-8 source instead of replacement-decoding it')

  const committedChecker = join(mirror, 'scripts/governance-check.mjs')
  const originalChecker = readFileSync(committedChecker)
  writeFileSync(committedChecker, Buffer.concat([originalChecker, Buffer.from('\n// weakened in PR\n')]))
  expectFailure('GOV-CHECKER-001')
  writeFileSync(committedChecker, originalChecker)
  console.log('✅ negative: installed authority blocks a weakened committed checker')

  // Build an independently authenticated synthetic corpus variant at this fixture's exact release
  // version. It is not a later release or an upgrade: the variant only proves that formerly empty
  // command/agent classifications admit exact signed leaves without opening either discovery
  // directory to consumer-owned siblings.
  const forkRoot = join(dsDest, 'ds-canonical/fork')
  const corpusLockPath = join(forkRoot, 'governance.lock')
  const shippedConsumerLock = join(forkRoot, 'consumer/lock.json')
  const classifiedManifest = JSON.parse(readFileSync(installedManifestPath, 'utf8'))
  const classifiedEntries = [
    { category: 'commands', name: 'future-consumer-command.md', body: '# Signed future command\n' },
    { category: 'agents', name: 'future-consumer-agent.md', body: '# Signed future subagent\n' },
  ]
  for (const entry of classifiedEntries) {
    const category = classifiedManifest.consumer.compatibilityCategories.find((candidate) => candidate.name === entry.category)
    if (!category) throw new Error(`classified fixture has no compatibility category:${entry.category}`)
    const ownerSurface = classifiedManifest.providerSurfaces[category.providerId]
    if (!ownerSurface?.generated) throw new Error(`classified fixture compatibility owner is not active:${category.providerId}`)
    const artifactRelative = `${category.artifactRoot}/${entry.name}`
    const destinationRelative = `${category.destinationRoot}/${entry.name}`
    const artifact = join(forkRoot, artifactRelative)
    const destination = join(mirror, destinationRelative)
    mkdirSync(dirname(artifact), { recursive: true })
    mkdirSync(dirname(destination), { recursive: true })
    writeFileSync(artifact, entry.body)
    writeFileSync(destination, entry.body)
    category.entries = [...category.entries, entry.name].sort()
    classifiedManifest[entry.category] = [...category.entries]
    ownerSurface.managedSurfaces = [
      ...ownerSurface.managedSurfaces,
      { path: destinationRelative, kind: 'file' },
    ].sort((left, right) => compareUtf8Bytes(left.path, right.path))
    classifiedManifest.consumer.materialization.exactPaths.push(destinationRelative)
  }
  classifiedManifest.consumer.materialization.exactPaths.sort()

  // Reconstruct a self-consistent embedded v4 lifecycle from the canonical ledger. For a genesis
  // ledger the immutable-head body is the same snapshot; for a successor it remains the immediately
  // previous retained snapshot.
  const classifiedLifecycleLedger = JSON.parse(readFileSync(join(root, 'packages/governance/canonical/provider-lifecycle.json'), 'utf8'))
  const classifiedCurrentSnapshot = classifiedLifecycleLedger.snapshots.at(-1)
  for (const entry of classifiedEntries) {
    const category = classifiedManifest.consumer.compatibilityCategories.find((candidate) => candidate.name === entry.category)
    const provider = classifiedCurrentSnapshot.providers.find((candidate) => candidate.id === category.providerId)
    const destinationRelative = `${category.destinationRoot}/${entry.name}`
    if (!provider) throw new Error(`classified lifecycle fixture has no provider:${category.providerId}`)
    provider.surfaces = [...provider.surfaces, { path: destinationRelative, kind: 'file' }]
      .sort((left, right) => compareUtf8Bytes(left.path, right.path))
  }
  const bindEmbeddedLifecycle = (manifestValue, ledgerValue) => {
    const currentSnapshot = ledgerValue.snapshots.at(-1)
    const immutableHeadSnapshot = ledgerValue.snapshots.length === 1
      ? currentSnapshot
      : ledgerValue.snapshots.at(-2)
    const currentSnapshotSha256 = sha(JSON.stringify(currentSnapshot))
    const currentProviderInventorySha256 = sha(JSON.stringify(currentSnapshot.providers))
    ledgerValue.immutableHead = {
      releaseVersion: immutableHeadSnapshot.releaseVersion,
      snapshotSha256: sha(JSON.stringify(immutableHeadSnapshot)),
      providerInventorySha256: sha(JSON.stringify(immutableHeadSnapshot.providers)),
    }
    manifestValue.providerLifecycle = {
      ...manifestValue.providerLifecycle,
      schemaVersion: 4,
      releaseVersion: currentSnapshot.releaseVersion,
      immutableHead: structuredClone(ledgerValue.immutableHead),
      immutableHeadSnapshot: structuredClone(immutableHeadSnapshot),
      ledgerSha256: sha(JSON.stringify(ledgerValue)),
      previousSnapshotSha256: currentSnapshot.previousSnapshotSha256,
      currentSnapshot: structuredClone(currentSnapshot),
      currentSnapshotSha256,
      currentProviderInventorySha256,
    }
  }
  bindEmbeddedLifecycle(classifiedManifest, classifiedLifecycleLedger)

  const writeAuthenticatedVariant = (manifestValue, corpusLockValue, consumerLockValue) => {
    const manifestBody = JSON.stringify(manifestValue, null, 2) + '\n'
    const manifestLockEntry = corpusLockValue.entries.find((entry) => entry.file === 'manifest.json')
    if (!manifestLockEntry) throw new Error('classified fixture corpus has no manifest lock entry')
    manifestLockEntry.sha256 = sha(manifestBody)
    corpusLockValue.entries.sort((left, right) => compareUtf8Bytes(left.file, right.file))
    const corpusLockBody = JSON.stringify(corpusLockValue, null, 2) + '\n'
    consumerLockValue.payload.forkCorpusLockSha256 = sha(corpusLockBody)
    consumerLockValue.payload.providerInventorySha256 = sha(JSON.stringify(manifestValue.providerSurfaces))
    consumerLockValue.payload.providerLifecycleSha256 = sha(JSON.stringify(manifestValue.providerLifecycle))
    const consumerLockBody = JSON.stringify(consumerLockValue, null, 2) + '\n'
    writeFileSync(installedManifestPath, manifestBody)
    writeFileSync(corpusLockPath, corpusLockBody)
    writeFileSync(shippedConsumerLock, consumerLockBody)
    writeFileSync(consumerLock, consumerLockBody)
    return { manifestBody, corpusLockBody, consumerLockBody }
  }
  const classifiedCorpusLock = JSON.parse(readFileSync(corpusLockPath, 'utf8'))
  for (const entry of classifiedEntries) {
    classifiedCorpusLock.entries.push({
      schemaVersion: 1,
      file: `${entry.category}/${entry.name}`,
      sha256: sha(entry.body),
      source: 'authenticated same-release classification fixture',
      classification: null,
      destination: null,
    })
  }
  const futureManagedGovernance = {
    destination: 'governance/future-signed-data.json',
    body: '{"schemaVersion":1,"kind":"future-signed-governance-data"}\n',
  }
  futureManagedGovernance.artifact = `consumer/managed-files/${sha(futureManagedGovernance.body)}.blob`
  writeFileSync(join(forkRoot, futureManagedGovernance.artifact), futureManagedGovernance.body)
  writeFileSync(join(mirror, futureManagedGovernance.destination), futureManagedGovernance.body)
  classifiedManifest.consumer.managedFiles[futureManagedGovernance.destination] = futureManagedGovernance.artifact
  classifiedManifest.consumer.managedFiles = Object.fromEntries(
    Object.entries(classifiedManifest.consumer.managedFiles).sort(([left], [right]) => compareUtf8Bytes(left, right)),
  )
  classifiedManifest.consumer.materialization.exactPaths = [
    ...classifiedManifest.consumer.materialization.exactPaths,
    futureManagedGovernance.destination,
  ].sort()
  classifiedCorpusLock.entries.push({
    schemaVersion: 1,
    file: futureManagedGovernance.artifact,
    sha256: sha(futureManagedGovernance.body),
    source: 'authenticated future governance-data fixture',
    classification: null,
    destination: futureManagedGovernance.destination,
  })
  classifiedCorpusLock.entries.sort((left, right) => compareUtf8Bytes(left.file, right.file))
  const classifiedConsumerLock = JSON.parse(readFileSync(shippedConsumerLock, 'utf8'))
  classifiedConsumerLock.payload.managedFiles[futureManagedGovernance.destination] = sha(futureManagedGovernance.body)
  classifiedConsumerLock.payload.managedFiles = Object.fromEntries(
    Object.entries(classifiedConsumerLock.payload.managedFiles).sort(([left], [right]) => compareUtf8Bytes(left, right)),
  )
  writeAuthenticatedVariant(classifiedManifest, classifiedCorpusLock, classifiedConsumerLock)

  const classifiedPositive = runCheck()
  if (classifiedPositive.status !== 0 || !classifiedPositive.report.ok) {
    throw new Error(`authenticated same-release command/agent fixture rejected:${JSON.stringify(classifiedPositive.report.diagnostics)}`)
  }

  // Prove that a future shipped proposed-text hook receives the same trusted full after-image in
  // hooks-off CI as it receives from a native provider runner. This is a fully authenticated
  // same-release corpus variant, not an unsigned local hook or a checker-only test double.
  const proposedReplayManifest = structuredClone(classifiedManifest)
  const proposedReplayCorpusLock = structuredClone(classifiedCorpusLock)
  const proposedReplayConsumerLock = structuredClone(classifiedConsumerLock)
  const proposedReplay = proposedReplayManifest.ciReplay.find((entry) => (
    entry.event === 'PreToolUse'
    && entry.matcher.split('|').includes('Write')
    // 有 contentAny 的 hook 只在檔案含那幾個字時才重播;鏡像裡沒有那種檔就一次都不跑,下面的替身等於沒驗到
    && !entry.contentAny
  ))
  if (!proposedReplay) throw new Error('proposed replay fixture has no PreToolUse write hook')
  const proposedNative = (proposedReplayManifest.hooks[proposedReplay.event] || []).find((entry) => (
    entry.file === proposedReplay.file
    && entry.sourceHook === proposedReplay.sourceHook
  ))
  if (!proposedNative) throw new Error('proposed replay fixture has no matching native descriptor')
  proposedReplay.inputContract = 'proposed-text-v1'
  proposedNative.inputContract = 'proposed-text-v1'
  const proposedHookPath = join(forkRoot, proposedReplay.file)
  const originalProposedHook = readFileSync(proposedHookPath)
  const proposedProbe = readFileSync(PROPOSED_REPLAY_SHELL_FIXTURE)
  const proposedHelperBody = readFileSync(PROPOSED_REPLAY_NODE_FIXTURE)
  const proposedHelperRelative = `${dirname(proposedReplay.file)}/consumer-governance-proposed-replay.mjs`
  const proposedHelperPath = join(forkRoot, proposedHelperRelative)
  writeFileSync(proposedHelperPath, proposedHelperBody)
  writeFileSync(proposedHookPath, proposedProbe)
  const proposedLockEntry = proposedReplayCorpusLock.entries.find((entry) => entry.file === proposedReplay.file)
  if (!proposedLockEntry) throw new Error('proposed replay fixture has no hook lock entry')
  proposedLockEntry.sha256 = sha(proposedProbe)
  proposedReplayCorpusLock.entries.push({
    schemaVersion: 1,
    file: proposedHelperRelative,
    sha256: sha(proposedHelperBody),
    source: 'registered static transitive execution fixture',
    classification: null,
    destination: null,
  })
  writeAuthenticatedVariant(proposedReplayManifest, proposedReplayCorpusLock, proposedReplayConsumerLock)
  const proposedPositive = runCheck()
  if (proposedPositive.status !== 0 || !proposedPositive.report.ok) {
    throw new Error(`authenticated proposed-text replay fixture rejected:${JSON.stringify(proposedPositive.report.diagnostics)}`)
  }
  const activateProposedProbe = (body) => {
    writeFileSync(proposedHookPath, body)
    proposedLockEntry.sha256 = sha(body)
    writeAuthenticatedVariant(proposedReplayManifest, proposedReplayCorpusLock, proposedReplayConsumerLock)
  }
  activateProposedProbe("#!/usr/bin/env bash\nprintf 'not-one-neutral-envelope\\n'\n")
  expectFailure('GOV-CONTENT-002')
  proposedReplay.outputMode = 'blocking'
  proposedNative.outputMode = 'blocking'
  activateProposedProbe("#!/usr/bin/env bash\nprintf 'policy denied\\n' >&2\nexit 2\n")
  expectFailure('GOV-CONTENT-001')
  activateProposedProbe("#!/usr/bin/env bash\nprintf 'GOVERNANCE_INTEGRITY:child poison\\n' >&2\nexit 2\n")
  expectFailure('GOV-CONTENT-002')
  activateProposedProbe("#!/usr/bin/env bash\nprintf '\\377'\n")
  expectFailure('GOV-CONTENT-002')
  writeFileSync(proposedHookPath, originalProposedHook)
  rmSync(proposedHelperPath)
  writeAuthenticatedVariant(classifiedManifest, classifiedCorpusLock, classifiedConsumerLock)
  console.log('✅ positive/negative: proposed-text replay receives exact state and separates policy from output/integrity failures')

  const addAuthenticatedManagedFixture = (manifestValue, corpusLockValue, consumerLockValue, {
    destination,
    body,
    source = 'fully rehashed managed-file poison fixture',
  }) => {
    const artifact = `consumer/managed-files/${sha(destination)}.blob`
    mkdirSync(dirname(join(forkRoot, artifact)), { recursive: true })
    mkdirSync(dirname(join(mirror, destination)), { recursive: true })
    writeFileSync(join(forkRoot, artifact), body)
    writeFileSync(join(mirror, destination), body)
    manifestValue.consumer.managedFiles[destination] = artifact
    manifestValue.consumer.managedFiles = Object.fromEntries(
      Object.entries(manifestValue.consumer.managedFiles).sort(([left], [right]) => compareUtf8Bytes(left, right)),
    )
    manifestValue.consumer.materialization.exactPaths = [
      ...manifestValue.consumer.materialization.exactPaths,
      destination,
    ].sort()
    corpusLockValue.entries.push({
      schemaVersion: 1,
      file: artifact,
      sha256: sha(body),
      source,
      classification: null,
      destination,
    })
    corpusLockValue.entries.sort((left, right) => compareUtf8Bytes(left.file, right.file))
    consumerLockValue.payload.managedFiles[destination] = sha(body)
    consumerLockValue.payload.managedFiles = Object.fromEntries(
      Object.entries(consumerLockValue.payload.managedFiles).sort(([left], [right]) => compareUtf8Bytes(left, right)),
    )
    return { artifact, destination }
  }
  const removeAuthenticatedManagedFixtures = (entries) => {
    for (const entry of entries) {
      rmSync(join(forkRoot, entry.artifact), { force: true })
      rmSync(join(mirror, entry.destination), { force: true })
    }
    writeAuthenticatedVariant(classifiedManifest, classifiedCorpusLock, classifiedConsumerLock)
  }
  const undeclaredFutureSibling = join(mirror, '.claude/commands/unsigned-sibling.md')
  writeFileSync(undeclaredFutureSibling, '# unsigned sibling\n')
  expectFailure('GOV-EXTENSION-001')
  rmSync(undeclaredFutureSibling)
  console.log('✅ positive/negative: authenticated future command/agent/governance-data leaves accepted while unsigned siblings stay closed')

  // A filesystem execute bit is not a data/code boundary. Even when every manifest/corpus/BOM
  // envelope is rehashed, a mode-0644 .mjs file remains interpreter-executable and therefore
  // cannot enter the direct governance data class.
  const executableGovernanceManifest = structuredClone(classifiedManifest)
  const executableGovernanceCorpusLock = structuredClone(classifiedCorpusLock)
  const executableGovernanceConsumerLock = structuredClone(classifiedConsumerLock)
  const executableGovernanceEntry = addAuthenticatedManagedFixture(
    executableGovernanceManifest,
    executableGovernanceCorpusLock,
    executableGovernanceConsumerLock,
    {
      destination: 'governance/future-policy.mjs',
      body: 'export default { policy: "interpreter-executable" }\n',
      source: 'fully rehashed interpreter-executable governance poison',
    },
  )
  chmodSync(join(mirror, executableGovernanceEntry.destination), 0o644)
  writeAuthenticatedVariant(executableGovernanceManifest, executableGovernanceCorpusLock, executableGovernanceConsumerLock)
  expectFailure('GOV-EXTENSION-001')
  removeAuthenticatedManagedFixtures([executableGovernanceEntry])
  console.log('✅ negative: fully rehashed mode-0644 interpreter code cannot enter direct governance data')

  // Managed paths are applied on both case-sensitive cloud filesystems and commonly
  // case-insensitive/decomposing macOS filesystems. Case-folded or NFC-equivalent aliases must be
  // rejected before two signed destinations can address one physical file.
  for (const [label, destinations] of [
    ['portable case collision', ['schemas/portable-case.json', 'schemas/PORTABLE-CASE.json']],
    ['NFC collision', ['schemas/portable-é.json', 'schemas/portable-e\u0301.json']],
  ]) {
    const collisionManifest = structuredClone(classifiedManifest)
    const collisionCorpusLock = structuredClone(classifiedCorpusLock)
    const collisionConsumerLock = structuredClone(classifiedConsumerLock)
    const collisionEntries = destinations.map((destination) => addAuthenticatedManagedFixture(
      collisionManifest,
      collisionCorpusLock,
      collisionConsumerLock,
      {
        destination,
        body: '{"kind":"portable-path-collision"}\n',
        source: `fully rehashed ${label} poison`,
      },
    ))
    writeAuthenticatedVariant(collisionManifest, collisionCorpusLock, collisionConsumerLock)
    expectFailure('GOV-MANAGED-FILE-002')
    removeAuthenticatedManagedFixtures(collisionEntries)
    console.log(`✅ negative: fully rehashed ${label} cannot alias one managed destination`)
  }

  // Inverse poison: add a fully authenticated category leaf and rehash every manifest/corpus/BOM
  // envelope, but intentionally leave currentSnapshot stale. Provider lifecycle body enforcement,
  // rather than an outer digest mismatch, must reject it.
  const staleSnapshotManifest = structuredClone(classifiedManifest)
  const staleSnapshotCorpusLock = structuredClone(classifiedCorpusLock)
  const staleSnapshotConsumerLock = structuredClone(classifiedConsumerLock)
  const staleCategory = staleSnapshotManifest.consumer.compatibilityCategories.find((category) => category.name === 'commands')
  const staleOwner = staleSnapshotManifest.providerSurfaces[staleCategory.providerId]
  const staleEntry = { name: 'stale-snapshot-command.md', body: '# Stale snapshot command\n' }
  const staleArtifactRelative = `${staleCategory.artifactRoot}/${staleEntry.name}`
  const staleDestinationRelative = `${staleCategory.destinationRoot}/${staleEntry.name}`
  mkdirSync(dirname(join(forkRoot, staleArtifactRelative)), { recursive: true })
  mkdirSync(dirname(join(mirror, staleDestinationRelative)), { recursive: true })
  writeFileSync(join(forkRoot, staleArtifactRelative), staleEntry.body)
  writeFileSync(join(mirror, staleDestinationRelative), staleEntry.body)
  staleCategory.entries = [...staleCategory.entries, staleEntry.name].sort()
  staleSnapshotManifest.commands = [...staleCategory.entries]
  staleOwner.managedSurfaces = [...staleOwner.managedSurfaces, { path: staleDestinationRelative, kind: 'file' }]
    .sort((left, right) => compareUtf8Bytes(left.path, right.path))
  staleSnapshotManifest.consumer.materialization.exactPaths = [
    ...staleSnapshotManifest.consumer.materialization.exactPaths,
    staleDestinationRelative,
  ].sort()
  staleSnapshotCorpusLock.entries.push({
    schemaVersion: 1,
    file: staleArtifactRelative,
    sha256: sha(staleEntry.body),
    source: 'fully rehashed stale-lifecycle inverse fixture',
    classification: null,
    destination: null,
  })
  writeAuthenticatedVariant(staleSnapshotManifest, staleSnapshotCorpusLock, staleSnapshotConsumerLock)
  expectFailure('GOV-LIFECYCLE-001')
  rmSync(join(forkRoot, staleArtifactRelative))
  rmSync(join(mirror, staleDestinationRelative))
  writeAuthenticatedVariant(classifiedManifest, classifiedCorpusLock, classifiedConsumerLock)
  console.log('✅ negative: fully rehashed surface/category addition cannot bypass a stale embedded current snapshot')

  // A second fully rehashed poison advances providerSurfaces and the embedded lifecycle together,
  // but invents an arbitrary managed file that is neither a non-shared instruction, hook config,
  // nor compatibility-category leaf. Exact per-provider file ownership must reject it.
  const arbitraryManifest = structuredClone(classifiedManifest)
  const arbitraryLifecycleLedger = structuredClone(classifiedLifecycleLedger)
  const arbitraryCorpusLock = structuredClone(classifiedCorpusLock)
  const arbitraryConsumerLock = structuredClone(classifiedConsumerLock)
  const arbitraryProviderId = 'claude'
  const arbitraryPath = '.claude/arbitrary-managed.md'
  const arbitrarySurface = { path: arbitraryPath, kind: 'file' }
  const arbitraryOwner = arbitraryManifest.providerSurfaces[arbitraryProviderId]
  const arbitrarySnapshotProvider = arbitraryLifecycleLedger.snapshots.at(-1).providers
    .find((provider) => provider.id === arbitraryProviderId)
  if (!arbitraryOwner || !arbitrarySnapshotProvider) throw new Error('arbitrary managed-file fixture has no Claude owner')
  arbitraryOwner.managedSurfaces = [...arbitraryOwner.managedSurfaces, arbitrarySurface]
    .sort((left, right) => compareUtf8Bytes(left.path, right.path))
  arbitrarySnapshotProvider.surfaces = [...arbitrarySnapshotProvider.surfaces, arbitrarySurface]
    .sort((left, right) => compareUtf8Bytes(left.path, right.path))
  arbitraryManifest.consumer.materialization.exactPaths = [
    ...arbitraryManifest.consumer.materialization.exactPaths,
    arbitraryPath,
  ].sort()
  writeFileSync(join(mirror, arbitraryPath), '# Arbitrary managed file\n')
  bindEmbeddedLifecycle(arbitraryManifest, arbitraryLifecycleLedger)
  writeAuthenticatedVariant(arbitraryManifest, arbitraryCorpusLock, arbitraryConsumerLock)
  expectFailure('GOV-PROVIDER-002')
  console.log('✅ negative: fully rehashed arbitrary provider-managed file is outside the closed file-source model')

  console.log('✅ CONSUMER GOVERNANCE CLEAN-ROOM PASS(read-only + hooks-off + exhaustive content/checker/tamper/range negatives)')
} finally {
  rmSync(temp, { recursive: true, force: true })
}
