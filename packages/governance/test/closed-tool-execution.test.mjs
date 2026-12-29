import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  chmodSync,
  chownSync,
  copyFileSync,
  existsSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import test from 'node:test'
import {
  assertClosedGitLocalConfiguration,
  CLOSED_HOOK_TOOL_LABELS,
  closedGitSafeDirectories,
  materializeClosedHookToolProfile,
  runClosedGit,
} from '../src/closed-tool-execution.mjs'

const SYSTEM_GIT = '/usr/bin/git'

function fixture(t) {
  const root = realpathSync(mkdtempSync(resolve(tmpdir(), 'closed-git-local-config-')))
  const hooks = resolve(root, '.husky')
  const precommit = resolve(hooks, 'pre-commit')
  mkdirSync(hooks)
  writeFileSync(precommit, '#!/bin/sh\nexit 0\n')
  chmodSync(precommit, 0o755)
  execFileSync(SYSTEM_GIT, ['init', '-q'], { cwd: root })
  t.after(() => rmSync(root, { recursive: true, force: true }))
  return { root, hooks, precommit }
}

function configure(root, key, value, ...extra) {
  execFileSync(SYSTEM_GIT, ['config', '--local', ...extra, key, value], { cwd: root })
}

// Closed node-executable provenance contract: the hook-child interpreter is bound by
// IDENTITY to the running interpreter (realpath(candidate) == realpath(process.execPath),
// digest-authenticated), never by membership in a blessed ownership/mode class. Managed
// GitHub runners ship node world-writable by image design (actions/runner-images
// `chmod -R 777 /usr/local/bin` and `chmod -R 777 /opt`), so an ownership/mode class can
// never admit the actual interpreter there, and rejecting the binary that is already
// executing the check is incoherent. Foreign candidates keep blessed validation.
test('closed hook tool profile binds child node to the realpath-canonicalized running interpreter', () => {
  const runningInterpreter = realpathSync(process.execPath)
  const profile = materializeClosedHookToolProfile()
  assert.equal(profile.sources.node.path, runningInterpreter)
  assert.equal(
    profile.sources.node.sha256,
    createHash('sha256').update(readFileSync(runningInterpreter)).digest('hex'),
    'closed node provenance must digest-bind exactly the running interpreter bytes',
  )
})

// G4(2026-10-07):密封工具組與 open profile 驗的是同一份宣告(CLOSED_HOOK_TOOL_LABELS);
// jq 必在其中 —— 58 支 bash hook 都靠它讀輸入,缺了就是「每支都讀到空欄位而放行」。
test('the sealed hook tool profile pins exactly the one declared hook tool set, jq included', () => {
  assert.ok(CLOSED_HOOK_TOOL_LABELS.includes('jq'))
  const profile = materializeClosedHookToolProfile()
  assert.deepEqual(Object.keys(profile.executables).sort(), [...CLOSED_HOOK_TOOL_LABELS].sort())
})

test('a symlink alias of the running interpreter canonicalizes to the same closed node source', t => {
  const root = realpathSync(mkdtempSync(resolve(tmpdir(), 'closed-node-alias-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const alias = resolve(root, 'node')
  symlinkSync(process.execPath, alias)
  const profile = materializeClosedHookToolProfile({ nodeExecutable: alias })
  assert.equal(profile.sources.node.path, realpathSync(process.execPath))
})

// 「world-writable 的執行中直譯器仍被 identity 接受」不在本地另開 spawn-副本測試:
// harness source-inventory 的 AST 白名單正確地拒絕測試 spawn 非 allowlist 執行檔,而
// managed CI 的直譯器本來就是 0777(runner image `chmod -R 777`)—— 上方 identity 測試
// 在 CI 執行時就是該分支的真實端到端證明,本地副本測試屬冗餘覆蓋。

test('foreign node candidates that are not the running interpreter keep blessed provenance validation', t => {
  const root = realpathSync(mkdtempSync(resolve(tmpdir(), 'closed-node-foreign-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const copy = resolve(root, 'node-copy')
  copyFileSync(process.execPath, copy)
  // copyFileSync as root keeps the source owner; the case under test is a copy the current user owns.
  if (process.getuid) chownSync(copy, process.getuid(), process.getgid())
  chmodSync(copy, 0o777)
  assert.throws(
    () => materializeClosedHookToolProfile({ nodeExecutable: copy }),
    /Closed node executable source is unsafe/,
    'a group/other-writable foreign node binary must stay rejected',
  )
  chmodSync(copy, 0o755)
  const profile = materializeClosedHookToolProfile({ nodeExecutable: copy })
  assert.equal(profile.sources.node.path, copy)
})

test('closed Git admits every standard in-repository hook binding shape', t => {
  // Standard husky shapes (absent, absolute inside the repo, relative `.husky`,
  // husky v9 `.husky/_`) are all ordinary; byte-exact absolute equality broke
  // linked worktrees, re-clones, and path renames.
  const fx = fixture(t)
  assert.equal(assertClosedGitLocalConfiguration(fx.root), true)
  configure(fx.root, 'core.hooksPath', fx.hooks)
  assert.equal(assertClosedGitLocalConfiguration(fx.root), true)

  configure(fx.root, 'core.hooksPath', '.husky')
  assert.equal(assertClosedGitLocalConfiguration(fx.root), true)

  configure(fx.root, 'core.hooksPath', `${fx.hooks}/_`)
  assert.equal(assertClosedGitLocalConfiguration(fx.root), true)

  configure(fx.root, 'core.hooksPath', resolve(fx.root, 'other-hooks'))
  assert.equal(assertClosedGitLocalConfiguration(fx.root), true)
})

test('closed Git rejects duplicate and repository-escaping hook bindings', t => {
  const duplicate = fixture(t)
  configure(duplicate.root, 'core.hooksPath', duplicate.hooks)
  configure(duplicate.root, 'core.hooksPath', duplicate.hooks, '--add')
  assert.throws(
    () => assertClosedGitLocalConfiguration(duplicate.root),
    /one exact canonical binding/,
  )

  const escaping = fixture(t)
  configure(escaping.root, 'core.hooksPath', '/tmp/attacker-hooks')
  assert.throws(
    () => assertClosedGitLocalConfiguration(escaping.root),
    /must stay inside the repository/,
  )

  const relativeEscape = fixture(t)
  configure(relativeEscape.root, 'core.hooksPath', '../outside-hooks')
  assert.throws(
    () => assertClosedGitLocalConfiguration(relativeEscape.root),
    /must stay inside the repository/,
  )
})

test('closed Git still rejects every other executable local configuration surface', t => {
  const fx = fixture(t)
  configure(fx.root, 'filter.evil.clean', '/tmp/attacker')
  assert.throws(
    () => assertClosedGitLocalConfiguration(fx.root),
    /unsupported external commands: filter\.evil\.clean/,
  )

  execFileSync(SYSTEM_GIT, ['config', '--local', '--unset-all', 'filter.evil.clean'], { cwd: fx.root })
  configure(fx.root, 'alias.attacker', '!sh -c attacker')
  assert.throws(
    () => assertClosedGitLocalConfiguration(fx.root),
    /unsupported external commands: alias\.attacker/,
  )
})

test('closed Git rejects caller config injection and never executes the repository hook', t => {
  const fx = fixture(t)
  const marker = resolve(fx.root, 'hook-executed')
  writeFileSync(fx.precommit, `#!/bin/sh\n: > '${marker}'\nexit 0\n`)
  chmodSync(fx.precommit, 0o755)
  configure(fx.root, 'core.hooksPath', fx.hooks)
  assert.equal(assertClosedGitLocalConfiguration(fx.root), true)

  for (const args of [
    ['-c', 'core.hooksPath=.husky', 'status'],
    ['-ccore.hooksPath=.husky', 'status'],
    ['--config-env=core.hooksPath=ATTACKER', 'status'],
  ]) {
    assert.throws(
      () => runClosedGit(args, { cwd: fx.root }),
      /may not inject global configuration/,
    )
  }

  const result = runClosedGit(['commit', '--allow-empty', '-m', 'closed hook isolation'], {
    cwd: fx.root,
    gitIdentity: {
      authorDate: '2026-01-01T00:00:00.000Z',
      authorEmail: 'governance@example.invalid',
      authorName: 'Governance Test',
      committerDate: '2026-01-01T00:00:00.000Z',
      committerEmail: 'governance@example.invalid',
      committerName: 'Governance Test',
    },
    output: 'ignore',
  })
  assert.equal(result.status, 0)
  assert.equal(existsSync(marker), false)
})

// 2026-09-23:closed git 遮掉 HOME / global config,連 actions/checkout 寫進 global 的 safe.directory 也遮掉,
// 容器裡 root 對 uid 1001 的簽出目錄 → exit 128(Visual Regression run #289)。修法:呼叫端指名的 cwd 與
// 同擁有者的祖先以 command scope 進到 git;擁有者不同的祖先不進清單(不是 safe.directory=*)。
test('closed Git trusts only the caller-named cwd and its same-owner ancestors as safe.directory', t => {
  const fx = fixture(t)
  // 判定表(假 stat):擁有者一換就停 —— CVE-2022-24765 要擋的「別人塞在上層的 .git」不進清單
  const uidOf = {
    '/w/repo/sub': 1001, '/w/repo': 1001, '/w': 1001, '/': 0,
    '/shared/victim': 501, '/shared': 1002,
    '/tmp/root-owned': 0, '/tmp': 0,
  }
  const stat = path => {
    if (!(path in uidOf)) throw new Error(`unexpected stat ${path}`)
    return { uid: uidOf[path] }
  }
  assert.deepEqual(closedGitSafeDirectories('/w/repo/sub', { stat }), ['/w/repo/sub', '/w/repo', '/w'])
  assert.deepEqual(closedGitSafeDirectories('/shared/victim', { stat }), ['/shared/victim'])
  assert.deepEqual(closedGitSafeDirectories('/tmp/root-owned', { stat }), ['/tmp/root-owned', '/tmp', '/'])
  assert.deepEqual(closedGitSafeDirectories('/', { stat }), ['/'])

  // 真 git:safe.directory 必須以 command scope 進到 git 裡(`--show-scope` 印 `command`),順序 = cwd 起往上
  const shown = runClosedGit(['config', '--show-scope', '--get-all', 'safe.directory'], { cwd: fx.root })
  assert.equal(shown.status, 0, shown.stderr)
  const rows = shown.stdout.trim().split('\n').map(line => line.split('\t'))
  assert.ok(rows.length >= 1)
  assert.deepEqual(rows.map(([scope]) => scope), rows.map(() => 'command'))
  assert.deepEqual(rows.map(([, value]) => value), closedGitSafeDirectories(fx.root))

  // 假 runner:env 的形狀 —— 只多了 safe.directory 那幾個變數,hermetic 的其餘遮罩不動;-c 注入仍由上一個測試守著
  let captured
  runClosedGit(['status'], {
    cwd: fx.root,
    runner: (file, args, options) => { captured = { file, args, options }; return { status: 0, stdout: '', stderr: '', signal: null } },
  })
  assert.equal(captured.options.env.GIT_CONFIG_COUNT, String(closedGitSafeDirectories(fx.root).length))
  assert.equal(captured.options.env.GIT_CONFIG_KEY_0, 'safe.directory')
  assert.equal(captured.options.env.GIT_CONFIG_VALUE_0, fx.root)
  assert.equal(captured.options.env.GIT_CONFIG_GLOBAL, '/dev/null')
  assert.equal(captured.options.env.HOME, '/dev/null')
  assert.ok(!captured.args.some(value => value.includes('safe.directory')), 'safe.directory 走 env 的 command scope,不走 argv 的 -c')
})
