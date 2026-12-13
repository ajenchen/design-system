#!/usr/bin/env node
// Cloud-portability merge gate. Two shipped-config regressions took down cloud sessions in the
// past: (1) 2026-07 the committed sandbox turned `failIfUnavailable: true`, which is fatal in
// containers without sandbox support — every fresh cloud session died at startup; (2) the plugin
// symlink `hooks/scripts` briefly pointed at a retired mirror. Both lived in committed provider
// config that only ever got exercised on the maintainer's macOS. These tests bind the cloud-safety
// invariants to every PR so no environment-specific breakage can merge unnoticed.
import assert from 'node:assert/strict'
import test from 'node:test'
import { spawnSync } from 'node:child_process'
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

function git(args) {
  const result = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  assert.equal(result.status, 0, `git ${args.join(' ')} failed:${result.stderr}`)
  return result.stdout
}

test('committed sandbox policy stays cloud-survivable', () => {
  // Fresh cloud containers cannot honor macOS sandbox enforcement; a fatal flag here kills every
  // cloud session at startup (2026-07 regression class). The canonical adapter is the policy
  // source; the committed settings file is what cloud sessions actually load — both must agree.
  const policy = JSON.parse(readFileSync(resolve(ROOT, 'packages/design-system/ds-canonical/adapters/claude-settings-base.json'), 'utf8'))
  const settings = JSON.parse(readFileSync(resolve(ROOT, '.claude/settings.json'), 'utf8'))
  for (const [label, sandbox] of [['claude-settings-base.json', policy.sandbox], ['.claude/settings.json', settings.sandbox]]) {
    assert.ok(sandbox && typeof sandbox === 'object', `${label} must declare a sandbox object`)
    assert.equal(sandbox.failIfUnavailable, false, `${label} sandbox.failIfUnavailable must stay false — true is fatal in cloud containers`)
    assert.equal(sandbox.allowUnsandboxedCommands, false, `${label} must not allow unsandboxed commands`)
  }
})

test('tracked provider config carries no machine-absolute home paths', () => {
  // A committed /Users/<name> or /home/<name> path only resolves on one machine; in a cloud
  // container it dereferences to nothing and fails at first use. Archival records
  // (.claude/{logs,scratch}) hold historical transcripts and are never loaded as config.
  // .claude/planning/ was a stale copy of governance/planning/ and was deleted 2026-11-17
  // (knowledge-prune); a recreated .claude/planning/ is now scanned like any other config.
  const archival = ['.claude/logs/', '.claude/scratch/']
  const tracked = git(['ls-files', '-z', '--', '.claude', '.agents', '.codex', '.claude-plugin', 'hooks', '.husky'])
    .split('\0')
    .filter(Boolean)
    .filter((path) => !archival.some((prefix) => path.startsWith(prefix)))
  assert.ok(tracked.length > 0, 'expected tracked provider config surfaces')
  const offenders = []
  for (const path of tracked) {
    const blob = git(['cat-file', '-p', `:${path}`])
    if (/\/Users\/[A-Za-z]|\/home\/chenqiren/u.test(blob)) offenders.push(path)
  }
  assert.deepEqual(offenders, [], `machine-absolute home paths in shipped provider config:${offenders.join(', ')}`)
})

test('plugin hook symlink target matches hygiene policy and stays repo-relative', () => {
  // Read from the index, not the worktree: on sandboxed hosts the live path is deliberately
  // index-authoritative and the worktree copy may lag. The hygiene policy owns the exact target.
  const policy = JSON.parse(readFileSync(resolve(ROOT, 'packages/design-system/ds-canonical/references/repository-hygiene-policy.json'), 'utf8'))
  const declared = JSON.stringify(policy).match(/"hooks\/scripts":\s*"([^"]+)"/u)
  const entry = git(['ls-files', '-s', '--', 'hooks/scripts']).trim()
  assert.match(entry, /^120000 /u, 'hooks/scripts must be a symlink in the index')
  const target = git(['cat-file', '-p', ':hooks/scripts'])
  assert.ok(target.startsWith('../'), `hooks/scripts target must be repo-relative, got:${target}`)
  if (declared) assert.equal(target, declared[1], 'hooks/scripts index target must match repository-hygiene-policy.json')
})

// 2026-11-29 (0.1.0-beta.154): the Claude Code cloud image ranks its preinstalled /opt/node22/bin ahead of
// /usr/local/bin in the session PATH, so the Node.js that scripts/cloud-setup.sh installed and linked never
// reached the session's commands (workspace report against 0.1.0-beta.153), and a Setup script's export does
// not carry over. The fix writes one PATH line — into the provider's session environment file from the
// SessionStart hooks (`--pin-session-path`) and into ~/.bashrc for Codex Cloud. These tests run the shipped
// script and the shipped product launcher against a fake install root whose node reports a version.
const CLOUD_SETUP = resolve(ROOT, 'scripts/cloud-setup.sh')
const NODE_VERSION = readFileSync(resolve(ROOT, 'scripts/.node-version'), 'utf8').trim()
const PRODUCT_SESSION_START = resolve(ROOT, 'packages/design-system/ds-canonical/templates/product-launchers/inject_fork_governance_preamble.sh')
const BASHRC_BEGIN = '# >>> scripts/cloud-setup.sh: Node.js from scripts/.node-version first on PATH >>>'

function cloudNodeFixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'cloud-node-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const fakeRoot = (name, reported) => {
    const bin = join(root, name, `node-v${NODE_VERSION}`, 'bin')
    mkdirSync(bin, { recursive: true })
    writeFileSync(join(bin, 'node'), `#!/bin/sh\necho v${reported}\n`)
    writeFileSync(join(bin, 'npm'), '#!/bin/sh\necho "fixture npm $*"\n')
    chmodSync(join(bin, 'node'), 0o755)
    chmodSync(join(bin, 'npm'), 0o755)
    return { nodeRoot: join(root, name), bin, line: `export PATH="${bin}:$PATH"` }
  }
  mkdirSync(join(root, 'home'))
  mkdirSync(join(root, 'links'))
  // Shell probes live in files (the harness source review rejects `bash -c` and dynamic shell argv).
  const probe = (name, body) => {
    writeFileSync(join(root, name), body)
    return join(root, name)
  }
  return {
    root,
    good: fakeRoot('good', NODE_VERSION),
    bad: fakeRoot('bad', '22.23.5'),
    // A real install of the right version whose root would break out of the quoted PATH line.
    unsafe: fakeRoot('evil"$(touch PWNED)', NODE_VERSION),
    sourceProbe: probe('source-probe.sh', 'source "$1"\ncommand -v node\nnode --version\n'),
    plainProbe: probe('plain-probe.sh', 'command -v node || true\n'),
    bashrcProbe: probe('bashrc-probe.sh', 'source ~/.bashrc\ncommand -v node\n'),
  }
}
// Every shell call keeps a literal argv that starts with `--`, so the harness can review it statically.
const pinSession = (envFile, env) =>
  spawnSync('bash', ['--', CLOUD_SETUP, '--pin-session-path', envFile], { encoding: 'utf8', env: { ...process.env, ...env } })
const pinSessionWithoutFile = () =>
  spawnSync('bash', ['--', CLOUD_SETUP, '--pin-session-path'], { encoding: 'utf8', env: { ...process.env } })
const installNode = (env) =>
  spawnSync('bash', ['--', CLOUD_SETUP], { encoding: 'utf8', env: { ...process.env, ...env } })
const runProbe = (probeFile, argument, env) =>
  spawnSync('bash', ['--', probeFile, argument], { encoding: 'utf8', env: { ...process.env, ...env } })

test('cloud-setup --pin-session-path writes the one PATH line only when the exact Node.js is installed', (t) => {
  const { root, good, bad, unsafe, sourceProbe, plainProbe } = cloudNodeFixture(t)
  const envFile = join(root, 'session.env')
  writeFileSync(envFile, '')
  for (let run = 0; run < 2; run += 1) {
    const pinned = pinSession(envFile, { CLOUD_SETUP_NODE_ROOT: good.nodeRoot })
    assert.equal(pinned.status, 0, pinned.stderr)
    assert.equal(pinned.stderr, '')
  }
  assert.equal(readFileSync(envFile, 'utf8'), `${good.line}\n`, 'one line, $PATH kept literal, no duplicate on a resumed session')
  const sourced = runProbe(sourceProbe, envFile, {})
  assert.equal(sourced.stdout, `${join(good.bin, 'node')}\nv${NODE_VERSION}\n`, 'a command that runs the file first gets the pinned Node.js')
  const control = runProbe(plainProbe, envFile, {})
  assert.notEqual(control.stdout.trim(), join(good.bin, 'node'), 'control: without the file the shell does not reach the fixture Node.js')

  const mismatchFile = join(root, 'mismatch.env')
  writeFileSync(mismatchFile, '')
  const mismatch = pinSession(mismatchFile, { CLOUD_SETUP_NODE_ROOT: bad.nodeRoot })
  assert.equal(mismatch.status, 1)
  assert.match(mismatch.stderr, new RegExp(`session PATH not pinned: .* is v22\\.23\\.5, scripts/\\.node-version says v${NODE_VERSION.replaceAll('.', '\\.')}`))
  assert.equal(mismatch.stderr.trim().split('\n').length, 1, 'one warning line')
  assert.equal(readFileSync(mismatchFile, 'utf8'), '', 'nothing is written when the version does not match')
  assert.equal(pinSessionWithoutFile().status, 2)

  // The guard, not the version check, must refuse this root: its node reports the right version.
  assert.equal(runProbe(join(unsafe.bin, 'node'), '', {}).stdout, `v${NODE_VERSION}\n`, 'fixture: the unsafe root holds the right version')
  const unsafeFile = join(root, 'unsafe.env')
  writeFileSync(unsafeFile, '')
  const unsafeRoot = pinSession(unsafeFile, { CLOUD_SETUP_NODE_ROOT: unsafe.nodeRoot })
  assert.equal(unsafeRoot.status, 1, 'a root that would break out of the quoted line is refused')
  assert.match(unsafeRoot.stderr, /CLOUD_SETUP_NODE_ROOT must not contain quotes, dollar signs, backquotes, backslashes or newlines/)
  assert.equal(readFileSync(unsafeFile, 'utf8'), '', 'nothing is written for an unsafe root')
})

test('cloud-setup keeps exactly one marked PATH block at the top of ~/.bashrc', (t) => {
  const { root, good, bashrcProbe } = cloudNodeFixture(t)
  const home = join(root, 'home')
  const bashrc = join(home, '.bashrc')
  const guard = 'case $- in\n  *i*) ;;\n  *) return;;\nesac\nalias ll="ls -l"\n'
  writeFileSync(bashrc, guard)
  const env = { HOME: home, CLOUD_SETUP_NODE_ROOT: good.nodeRoot, CLOUD_SETUP_LINK_DIR: join(root, 'links') }
  const first = installNode(env)
  assert.equal(first.status, 0, first.stderr)
  assert.match(first.stdout, /fixture npm run setup:all/, 'still hands off to setup:all with the installed Node.js')
  const afterFirst = readFileSync(bashrc, 'utf8')
  assert.equal(afterFirst, `${BASHRC_BEGIN}\n${good.line}\n# <<< scripts/cloud-setup.sh <<<\n${guard}`)
  assert.equal(installNode(env).status, 0)
  assert.equal(readFileSync(bashrc, 'utf8'), afterFirst, 'a second run leaves the file byte-identical (one block)')
  const nonInteractive = runProbe(bashrcProbe, '', { HOME: home })
  assert.equal(nonInteractive.stdout.trim(), join(good.bin, 'node'), 'the block sits above the non-interactive return guard')

  writeFileSync(bashrc, `${BASHRC_BEGIN}\nexport PATH="/opt/node-v0.0.1/bin:$PATH"\n# <<< scripts/cloud-setup.sh <<<\n${guard}`)
  assert.equal(installNode(env).status, 0)
  assert.equal(readFileSync(bashrc, 'utf8'), afterFirst, 'a block from another version is replaced, not duplicated')

  writeFileSync(bashrc, `${BASHRC_BEGIN}\nexport KEEP=1\n`)
  assert.equal(installNode(env).status, 0)
  assert.equal(readFileSync(bashrc, 'utf8'), `${BASHRC_BEGIN}\n${good.line}\n# <<< scripts/cloud-setup.sh <<<\n${BASHRC_BEGIN}\nexport KEEP=1\n`,
    'an unclosed marker is user text: kept, never swallowed')
})

test('product SessionStart launcher pins the session Node.js in a cloud session only', (t) => {
  const { root, good, bad } = cloudNodeFixture(t)
  const product = join(root, 'product')
  mkdirSync(join(product, 'scripts'), { recursive: true })
  copyFileSync(CLOUD_SETUP, join(product, 'scripts/cloud-setup.sh'))
  copyFileSync(resolve(ROOT, 'scripts/.node-version'), join(product, 'scripts/.node-version'))
  const launch = (envFile, env) => {
    writeFileSync(envFile, '')
    return spawnSync('/bin/bash', ['--', PRODUCT_SESSION_START, 'claude'], {
      cwd: product,
      encoding: 'utf8',
      input: '{"hook_event_name":"SessionStart"}\n',
      env: { PATH: process.env.PATH, HOME: join(root, 'home'), CLAUDE_PROJECT_DIR: product, CLAUDE_ENV_FILE: envFile, ...env },
    })
  }
  const cloud = launch(join(root, 'cloud.env'), { CLAUDE_CODE_REMOTE: 'true', CLOUD_SETUP_NODE_ROOT: good.nodeRoot })
  assert.equal(cloud.status, 0, cloud.stderr)
  assert.equal(readFileSync(join(root, 'cloud.env'), 'utf8'), `${good.line}\n`)
  assert.doesNotMatch(cloud.stderr, /session PATH not pinned/)
  const local = launch(join(root, 'local.env'), { CLOUD_SETUP_NODE_ROOT: good.nodeRoot })
  assert.equal(local.status, 0, local.stderr)
  assert.equal(readFileSync(join(root, 'local.env'), 'utf8'), '', 'control: a local session is never touched')
  const mismatch = launch(join(root, 'mismatch.env'), { CLAUDE_CODE_REMOTE: 'true', CLOUD_SETUP_NODE_ROOT: bad.nodeRoot })
  assert.equal(mismatch.status, 0, 'a mismatch warns and never blocks the session')
  assert.equal(readFileSync(join(root, 'mismatch.env'), 'utf8'), '')
  assert.match(mismatch.stderr, /session PATH not pinned: .* is v22\.23\.5/)
})
