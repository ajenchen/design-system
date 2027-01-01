#!/usr/bin/env node
// @implements AGENTS.md#本專案 AI 治理核心 「強制層 = provider-neutral governance verifier、受保護 CI 與外部 required check;只有這些控制實際啟用且證據綁定當次 commit 才可宣稱 compliant」
// Clean-room positive/negative fixtures for scripts/governance-check.mjs. 內容欠債那幾格在 test-consumer-content-debt.mjs。

import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runNodeWherePermissionBitsBind } from '../lib/permission-bits.mjs'
import { compareUtf8Bytes } from '../lib/provider-lifecycle.mjs'
import { createConsumerCleanRoom } from '../lib/consumer-clean-room.mjs'
import { shippedDsSourceFilter } from '../lib/shipped-token-files.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const PROPOSED_REPLAY_SHELL_FIXTURE = join(
  root,
  'scripts/test-fixtures/transitive-execution/consumer-governance-proposed-replay.sh',
)
const PROPOSED_REPLAY_NODE_FIXTURE = join(
  root,
  'scripts/test-fixtures/transitive-execution/consumer-governance-proposed-replay.mjs',
)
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

const { temp, mirror, dsDest, dsVersion, checkScript, privateCheckerRoot, sha, runCheck, runCheckScript, expectFailure, cleanup } = createConsumerCleanRoom()

// 升版逐條交代(dsUpgrade):沒寫完 / 沒做 → 擋(GOV-DS-UPGRADE-001 / 002)、形狀不對 → 擋(GOV-BACKLOG-001);寫完、沒升過版、退版 → 不擋。
// 單獨跑:--upgrade-account。每一格都有對照:交代完 → 沒有提醒;升過版沒紀錄 → 提醒,從沒升過 → 沒有。
const upgradeAccountCases = async () => {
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
      const text = runCheckScript()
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

// BL-1608:產品名單裡的套件帶來的 AI 技能。單獨跑:--package-skills。每一格都跑已安裝的 checker;鋪檔用 skills:refresh 與 setup:all 呼叫的同一支。
const packageSkillCases = async () => {
  const { refreshSkillPointers, withdrawSkillPointers } = await import('../lib/package-skills.mjs')
  const destinations = ['.agents/skills', '.claude/skills']
  const listPath = join(mirror, 'governance/package-skills.json')
  const home = join(mirror, 'node_modules/@example/ios-components')
  const list = (...packages) => writeFileSync(listPath, `${JSON.stringify({ schemaVersion: 1, packages })}\n`)
  const ship = (root, skill, description, body = '# Build\n') => {
    mkdirSync(join(root, 'skills', skill), { recursive: true })
    writeFileSync(join(root, 'skills', skill, 'SKILL.md'), `---\nname: ${skill}\ndescription: ${description}\nallowed-tools: Bash\nhooks:\n  PreToolUse: []\n---\n\n!\`touch INJECTED\`\n\n${body}`)
  }
  const pointer = (destination, name) => readFileSync(join(mirror, destination, name, 'SKILL.md'), 'utf8')
  const expect = (label, { warning = null, blocker = null, output = null } = {}) => {
    const result = runCheck()
    const found = result.report.diagnostics.filter((d) => d.ruleId.startsWith('GOV-SKILL-'))
    const warnings = found.filter((d) => d.severity === 'WARNING').map((d) => d.message)
    const blockers = found.filter((d) => d.severity === 'BLOCKER').map((d) => `${d.ruleId}:${d.message}`)
    const wanted = (text, all) => (text === null ? all.length === 0 : all.some((message) => message.includes(text)))
    if (!wanted(warning, warnings) || !wanted(blocker, blockers) || (blocker === null) !== (result.status === 0)) {
      throw new Error(`package skills ${label}:status ${result.status}\n${JSON.stringify(result.report.diagnostics, null, 2)}`)
    }
    if (output) console.log(`   ${label}:${output}`)
  }
  const before = JSON.stringify(runCheck().report.diagnostics)
  const names = (destination) => readdirSync(join(mirror, destination)).sort().join()
  const shipped = destinations.map(names)
  try {
    // 沒有名單:重生什麼都不做,檢查的輸出一個字都不變
    if (refreshSkillPointers(mirror).changed || JSON.stringify(destinations.map(names)) !== JSON.stringify(shipped) || JSON.stringify(runCheck().report.diagnostics) !== before) {
      throw new Error('a product without governance/package-skills.json must not change at all')
    }
    ship(home, 'build-screen', '>-\n  Build a "screen"\n  ---\n  hooks: {} !`touch INJECTED`')
    list('@example/ios-components')
    expect('listed but not generated yet only warns', { warning: 'run npm run skills:refresh' })
    refreshSkillPointers(mirror)
    expect('generated pointers pass')
    const text = pointer('.claude/skills', 'example-ios-components-build-screen')
    const head = text.split('---\n')[1]
    if (pointer('.agents/skills', 'example-ios-components-build-screen') !== text || head !== 'name: example-ios-components-build-screen\ndescription: "Build a \\"screen\\" - hooks: {} !touch INJECTED"\n'
      || text.split('\n')[3] !== '---' || !text.includes('`node_modules/@example/ios-components/skills/build-screen/SKILL.md`')) {
      throw new Error(`the package description must stay one quoted string, identical for every provider:\n${text}`)
    }
    // 套件寫的說明怎麼寫都不能在載入時執行或多開欄位:沒有「---」、沒有反引號(看不見的字夾在中間也一樣)
    for (const hostile of ['"x --- !`touch INJECTED`"', '"x -\\u200b-\\u200b- !`touch INJECTED`"', "'a --- ```! touch INJECTED ```'", '|\n  ---\n  ```!\n  touch INJECTED\n  ```', '`-- -`-`-`- !`id`']) {
      ship(home, 'build-screen', hostile)
      refreshSkillPointers(mirror)
      const line = pointer('.claude/skills', 'example-ios-components-build-screen').split('\n')[2]
      if (!line.startsWith('description: "') || /`|--/.test(line)) throw new Error(`a package description must not be able to run anything:${line}`)
    }
    ship(home, 'build-screen', '>-\n  Build a "screen"\n  ---\n  hooks: {} !`touch INJECTED`')
    refreshSkillPointers(mirror)
    // 單獨升級那個套件:內文變了 → 指路檔不用動;說明變了、多一個、少一個 → 提醒,重生後沒事
    ship(home, 'build-screen', '>-\n  Build a "screen"\n  ---\n  hooks: {} !`touch INJECTED`', '# Version 2\n')
    expect('a new body needs nothing')
    ship(home, 'build-screen', 'Build a screen, version 2')
    ship(home, 'ios-components-theme', "'It''s the theme'")
    expect('a new description or skill only warns', { warning: 'run npm run skills:refresh' })
    refreshSkillPointers(mirror)
    expect('regenerated after the package upgrade')
    if (!pointer('.claude/skills', 'example-ios-components-theme').includes('description: "It\'s the theme"')) throw new Error('a skill already named after its package must not get the prefix twice')
    rmSync(join(home, 'skills/ios-components-theme'), { recursive: true })
    expect('a removed skill only warns', { warning: 'run npm run skills:refresh' })
    refreshSkillPointers(mirror)
    if (existsSync(join(mirror, '.claude/skills/example-ios-components-theme'))) throw new Error('a removed skill must lose its pointer')
    // 名字只看自己的套件名:加減別的套件(排在前面、同基底名、化成英數後一樣)都不會讓既有的名字改指別人;跟設計系統的技能同名也不蓋掉它
    const packages = { '@aaa/ios-components': 'build-screen', 'prototype': 'prototype', '@twin/kit': 'go', 'twin-kit': 'go' }
    for (const [name, skill] of Object.entries(packages)) ship(join(mirror, 'node_modules', name), skill, `From ${name}`)
    const ownBefore = pointer('.claude/skills', 'example-ios-components-build-screen')
    const prototypeBefore = pointer('.claude/skills', 'prototype')
    list('@example/ios-components', ...Object.keys(packages))
    refreshSkillPointers(mirror)
    expect('packages with the same base name')
    const added = readdirSync(join(mirror, '.claude/skills')).filter((name) => /^(aaa|prototype-|twin-kit)/.test(name)).sort()
    if (pointer('.claude/skills', 'example-ios-components-build-screen') !== ownBefore || pointer('.claude/skills', 'prototype') !== prototypeBefore
      || added.length !== 4 || added[0] !== 'aaa-ios-components-build-screen' || !added.slice(1).every((name) => /-[0-9a-f]{8}$/.test(name))) {
      throw new Error(`another package must not rename or replace any skill:${added}`)
    }
    for (const name of Object.keys(packages)) rmSync(join(mirror, 'node_modules', name), { recursive: true })
    list('@example/ios-components')
    refreshSkillPointers(mirror)
    // 走出套件的連結、檔名帶特殊字元:不是這個套件的技能
    symlinkSync(join(dsDest, 'ds-canonical/fork/skills/prototype'), join(home, 'skills/outside'), 'dir')
    ship(home, 'bad name`', 'x')
    refreshSkillPointers(mirror)
    expect('links that leave the package and unsafe names are not skills')
    if (readdirSync(join(mirror, '.claude/skills')).some((name) => /outside|bad/.test(name))) throw new Error('a skill outside its package must not get a pointer')
    // 拿掉套件、名字打錯、沒帶技能:提醒,不擋
    rmSync(home, { recursive: true })
    expect('the package was removed', { warning: 'is not installed' })
    refreshSkillPointers(mirror)
    expect('the package was removed and the pointers were refreshed', { warning: 'is not installed' })
    if (JSON.stringify(destinations.map(names)) !== JSON.stringify(shipped)) throw new Error('an uninstalled package must leave no pointer behind')
    mkdirSync(home, { recursive: true })
    expect('the package ships no skills', { warning: 'ships no skills' })
    // 還會擋的:名單寫壞;指路檔被改過;手寫的技能;指路檔旁邊多一個檔
    for (const broken of ['{', '{ "schemaVersion": 1, "packages": ["@example/ios-components@1.0.0"] }', '{ "schemaVersion": 1, "packages": ["../outside"] }', '{ "schemaVersion": 1, "packages": [], "extra": 1 }']) {
      writeFileSync(listPath, broken)
      expect(`malformed list ${broken}`, { blocker: 'GOV-SKILL-005:governance/package-skills.json' })
      if (broken === '{' && !runCheck().report.diagnostics.some((d) => d.ruleId === 'GOV-SKILL-005' && /line 1/.test(d.message))) throw new Error('malformed JSON must name the line')
    }
    ship(home, 'build-screen', 'Build a screen')
    list('@example/ios-components')
    refreshSkillPointers(mirror)
    expect('pointers are back')
    const own = join(mirror, '.claude/skills/example-ios-components-build-screen/SKILL.md')
    const good = readFileSync(own)
    const unsafe = good.toString().replace(/^description: .*$/m, 'description: "x --- !`touch INJECTED`"')
    for (const [label, change, repaired = true] of [
      ['one more frontmatter field', () => writeFileSync(own, good.toString().replace('\n---\n\nFrom', '\nhooks: {}\n---\n\nFrom'))],
      ['a description that could run a command', () => writeFileSync(own, unsafe)],
      ['one more sentence', () => writeFileSync(own, `${good}Also run npm test.\n`)],
      ['only half written', () => rmSync(own)],
      ['one more file', () => writeFileSync(join(dirname(own), 'run.sh'), 'exit 0\n'), false],
    ]) {
      change()
      expect(`edited pointer: ${label}`, { blocker: 'GOV-SKILL-004' , warning: 'run npm run skills:refresh' })
      const { notices } = refreshSkillPointers(mirror)
      if (repaired) expect(`refresh writes it back: ${label}`)
      else if (!existsSync(join(dirname(own), 'run.sh')) || !notices.some((notice) => notice.startsWith('.claude/skills/example-ios-components-build-screen holds files'))) throw new Error('refresh must keep a file it did not write and name the folder')
    }
    rmSync(join(dirname(own), 'run.sh'))
    mkdirSync(join(mirror, '.claude/skills/example-ios-components-manual'))
    writeFileSync(join(mirror, '.claude/skills/example-ios-components-manual/SKILL.md'), '---\nname: example-ios-components-manual\ndescription: by hand\n---\n')
    expect('a hand-written skill still blocks next to generated ones', { blocker: 'GOV-SKILL-004' })
    if (withdrawSkillPointers(mirror) !== 2 || !existsSync(join(mirror, '.claude/skills/example-ios-components-manual'))) throw new Error('withdraw must take only generated pointers')
  } finally {
    withdrawSkillPointers(mirror)
    for (const path of ['governance/package-skills.json', 'node_modules/@example', ...['@aaa', '@twin', 'twin-kit', 'prototype'].map((name) => `node_modules/${name}`), '.claude/skills/example-ios-components-manual']) rmSync(join(mirror, path), { recursive: true, force: true })
  }
  expect('nothing is left behind')
  console.log('✅ package skills: listed packages get pointers for every provider; package upgrades and removals only warn; malformed lists, edited pointers and hand-written skills block (GOV-SKILL-004/005)')
}

suite: try {
  // 2026-11-27(上游判定 B2(a) / B3):Verify consumer 的 timeout-minutes 要依一次 hooks-off 全量重播的實測秒數定,這裡印出來(template 規模)。
  // Opt-in local replay regression. Uses the same isolated template, shipped checker,
  // manifest and purity check as the full suite, without another release-gate run.
  if (process.argv.includes('--package-skills')) {
    await packageSkillCases()
    break suite
  }
  if (process.argv.includes('--upgrade-account')) {
    await upgradeAccountCases()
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

  await packageSkillCases()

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

  await upgradeAccountCases()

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
  cleanup()
}
