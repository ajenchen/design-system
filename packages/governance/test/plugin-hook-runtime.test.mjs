import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { cp, mkdir, mkdtemp, readFile, readdir, realpath, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import test from 'node:test'
import { buildClaudePluginHookView, projectMatcherForProvider } from '../../../scripts/tools/gen-codex-adapter.mjs'
import { buildProviderRuntimeValidator } from '../../../scripts/tools/gen-provider-runtime-validator.mjs'
import {
  buildProviderHookLaunchArgv,
  providerHookGroupId,
  PROVIDER_HOOK_GROUP_ID_IN_VIEWS,
} from '../../../scripts/lib/provider-hook-output-transport.mjs'
import { validateHookRegistrationSemantics } from '../../../scripts/lib/provider-runtime-contract.mjs'

// These adversarial suites assert the fail-closed integrity lane. The production
// default is fail-open (hooks are accelerators, not the trust boundary); strict
// semantics are opted into exactly like a high-assurance deployment would.
Object.assign(process.env, { GOVERNANCE_HOOK_STRICT: '1' })


const repoRoot = resolve(import.meta.dirname, '../../..')
const registrations = JSON.parse(await readFile(
  resolve(repoRoot, 'packages/design-system/ds-canonical/hooks/registrations.json'),
  'utf8',
))

function git(root, ...args) {
  const result = spawnSync('git', ['-C', root, ...args], { encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
}

// 暫存 repo 不准有 git 背景寫入者(2026-12-15,rootCause plugin-hook-runtime-test-cleanup-enotempty):
// git 2.5x 起 commit 回傳後會叫 `git maintenance run --auto --detach`(預設閾值 100 個鬆散物件,抽樣 objects/17 估算),
// 它脫離成背景程序繼續 repack、寫 .git/objects/pack 與 .git/info;測試一結束 t.after 就 rm 整個暫存夾,
// 跟還在寫的它競速 → rmdir …/.git ENOTEMPTY。脫離的程序沒有 handle 可等,所以從源頭不讓它起來。
function initFixtureRepo(root) {
  git(root, 'init', '-q')
  git(root, 'config', 'user.email', 'governance-test@example.invalid')
  git(root, 'config', 'user.name', 'governance-test')
  git(root, 'config', 'maintenance.auto', 'false')
}

// commit 並以 trace2 實測沒有叫起任何背景維護 —— 量「清除時沒有人在寫 .git」這件事本身,不只信設定鍵
function commitFixture(root, message) {
  const trace = resolve(mkdtempSync(resolve(tmpdir(), 'governance-git-trace-')), 'trace.json')
  try {
    const result = spawnSync('git', ['-C', root, 'commit', '-q', '-m', message], {
      encoding: 'utf8',
      env: { ...process.env, GIT_TRACE2_EVENT: trace },
    })
    assert.equal(result.status, 0, result.stderr)
    const spawned = readFileSync(trace, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line))
      .filter((event) => event.event === 'start' && event.argv.some((arg) => arg === 'maintenance' || arg === 'gc'))
    assert.deepEqual(spawned.map((event) => event.argv.join(' ')), [],
      'a fixture commit must not leave git maintenance writing into .git behind it (it races the temp-dir cleanup)')
  } finally {
    rmSync(dirname(trace), { recursive: true, force: true })
  }
}

async function copyFileTree(source, target) {
  await mkdir(dirname(target), { recursive: true })
  await cp(source, target, { recursive: true })
}

async function snapshot(root, current = root) {
  const rows = []
  for (const name of (await readdir(current)).sort()) {
    if (current === root && name === '.git') continue
    const path = resolve(current, name)
    const info = await stat(path)
    const rel = path.slice(root.length + 1)
    if (info.isDirectory()) rows.push(['d', rel], ...(await snapshot(root, path)))
    else rows.push(['f', rel, createHash('sha256').update(await readFile(path)).digest('hex')])
  }
  return rows
}

async function fixture(t) {
  const plugin = await mkdtemp(resolve(tmpdir(), 'governance-plugin-cache-'))
  const target = await mkdtemp(resolve(tmpdir(), 'governance-plugin-target-'))
  const outside = await mkdtemp(resolve(tmpdir(), 'governance-plugin-outside-'))
  t.after(() => Promise.all([
    rm(plugin, { recursive: true, force: true }),
    rm(target, { recursive: true, force: true }),
    rm(outside, { recursive: true, force: true }),
  ]))
  for (const [source, destination = source] of [
    ['AGENTS.md'],
    ['scripts/run-provider-hook.mjs'],
    ['scripts/lib/canonical-path-containment.mjs'],
    ['scripts/lib/closed-tool-execution.mjs'],
    ['scripts/lib/provider-hook-output-transport.mjs'],
    ['packages/governance/src/canonical-order.mjs'],
    ['packages/governance/src/closed-tool-execution.mjs'],
    ['packages/governance/src/provider-hook-normalization.mjs'],
    ['packages/governance/src/provider-review-binding.mjs'],
    ['packages/governance/src/authority-decision-evidence.mjs'],
    ['scripts/lib/provider-contract-validation.mjs'],
    ['scripts/lib/provider-runtime-contract.mjs'],
    ['scripts/lib/provider-runtime-validation.mjs'],
    ['generated/governance/provider-runtime-validator.mjs'],
    ['packages/governance/canonical/providers.json'],
    ['packages/governance/canonical/schemas/providers.schema.json'],
    ['packages/design-system/ds-canonical/hooks/registrations.schema.json'],
    ['packages/design-system/src/tokens/utility-registry.json'],
    ['packages/design-system/ds-changes.json'],
    ['packages/design-system/tools/changes/ledger.mjs'],
    ['infra/governance/release-workflow.json'],
    ['packages/design-system/ds-canonical/adapters/claude-settings-base.json'],
    ['scripts/lib/release-consent-language.mjs'],
    ['scripts/lib/direct-run.mjs'],
    ['scripts/lib/browser-gate-markers.mjs'],
    ['scripts/lint-ds-internal-imports.mjs'],
    ['scripts/lib/consumer-output-roots.mjs'],
    ['scripts/lib/source-comments.mjs'],
    ['packages/design-system/ds-canonical/references'],
    ['packages/design-system/ds-canonical/rules'],
    ['packages/design-system/ds-canonical/skills'],
    ['scripts/schemas/provider-skill-semantics.schema.json'],
    ['packages/design-system/ds-canonical/hooks'],
  ]) await copyFileTree(resolve(repoRoot, source), resolve(plugin, destination))
  await writeFile(
    resolve(plugin, 'generated/governance/provider-runtime-validator.mjs'),
    buildProviderRuntimeValidator({ root: repoRoot }),
  )
  const view = buildClaudePluginHookView().config
  await mkdir(resolve(plugin, 'hooks'), { recursive: true })
  await writeFile(resolve(plugin, 'hooks/hooks.json'), `${JSON.stringify(view, null, 2)}\n`)

  for (const root of [plugin, target]) initFixtureRepo(root)
  await copyFileTree(
    resolve(repoRoot, 'packages/governance/canonical/manifest.json'),
    resolve(target, 'packages/governance/canonical/manifest.json'),
  )
  await mkdir(resolve(target, 'governance/generated/adapters'), { recursive: true })
  await mkdir(resolve(target, 'apps/demo/src'), { recursive: true })
  await writeFile(resolve(target, 'CLAUDE.md'), '# consumer\n')
  await writeFile(resolve(target, 'apps/demo/src/Bad.tsx'), 'const unsafe: any = 1\n')
  await writeFile(resolve(target, 'governance/generated/adapters/claude-hook.mjs'), `
let body = ''
for await (const chunk of process.stdin) body += chunk
if ('GOVERNANCE_TOOL_INPUT' in process.env || 'CLAUDE_TOOL_INPUT' in process.env) {
  console.error('provider payload environment leaked into canonical child')
  process.exit(73)
}
const input = JSON.parse(body || '{}')
process.stdout.write(JSON.stringify({governanceContext:{hookEventName:input.hook_event_name,message:'plugin control plane reached target'}}))
`)
  await writeFile(resolve(plugin, 'README.md'), 'clean plugin cache fixture\n')
  return { plugin, target, outside, view }
}

function argumentValue(argv, name) {
  const index = argv.indexOf(name)
  return index === -1 ? null : argv[index + 1] ?? null
}

function projectedGroupSpecs(view) {
  const projected = new Set(view.projected.map(({ event, hook }) => `${event}\0${hook}`))
  const specs = []
  for (const [event, groups] of Object.entries(registrations.hooks)) {
    for (const [groupIndex, group] of groups.entries()) {
      const eligible = group.hooks.some((descriptor) =>
        projected.has(`${event}\0${descriptor.hook || descriptor.command}`))
      if (!eligible) continue
      // 期待值 = 產生器同一支投影(claude adapter 的 matcherAliases),不另抄一份別名規則;
      // 拿登記表原字串當期待值,在 BL-467 加 Docs 工具形狀別名之後就對不上(0.1.0-beta.168 規格核對必修 2)。
      specs.push({ event, groupIndex, matcher: projectMatcherForProvider(group.matcher || '', 'claude') })
    }
  }
  return specs
}

function projectedGroupFor(view, event, groupIndex) {
  const config = view.config || view
  const matches = Object.entries(config.hooks)
    .flatMap(([nativeEvent, groups]) => groups.map((group) => ({ nativeEvent, group })))
    .filter(({ group }) => (group.hooks || []).some((handler) =>
      argumentValue(handler.args || [], '--event') === event
      && argumentValue(handler.args || [], '--group') === String(groupIndex)))
  assert.equal(matches.length, 1, `expected one generated plugin group handler:${event}:${groupIndex}`)
  return matches[0]
}

function handlerForGroup(view, event, groupIndex) {
  const { group } = projectedGroupFor(view, event, groupIndex)
  assert.equal(group.hooks.length, 1, `expected one batched handler:${event}:${groupIndex}`)
  return group.hooks[0]
}

function commandFor(view, hookName, eventName = null) {
  const matches = []
  for (const [event, groups] of Object.entries(registrations.hooks)) {
    if (eventName && event !== eventName) continue
    for (const [groupIndex, group] of groups.entries()) {
      if (group.hooks.some((descriptor) => (descriptor.hook || descriptor.command) === hookName)) {
        matches.push(handlerForGroup(view, event, groupIndex))
      }
    }
  }
  assert.equal(matches.length, 1, `expected one generated plugin group for canonical hook:${hookName}`)
  return matches[0]
}

// 產生的派工命令帶不帶 --group-id 跟產生器讀同一個開關(現況 true = 每條都帶;0.1.0-beta.151 還是 false,經過在 transport 該常數旁)。
function viewGroupIdArgv(event, group) {
  return PROVIDER_HOOK_GROUP_ID_IN_VIEWS ? ['--group-id', providerHookGroupId(event, group)] : []
}

function run({ plugin, target, descriptor, payload, extraEnv = {} }) {
  const environment = {
    ...process.env,
    CLAUDE_PLUGIN_ROOT: plugin,
    CLAUDE_PROJECT_DIR: target,
    GOVERNANCE_PROVIDER: 'claude',
    ...extraEnv,
  }
  for (const name of ['GOVERNANCE_PROJECT_DIR', 'GOVERNANCE_STATE_DIR', 'GOVERNANCE_RUNTIME_ROOT', 'GOVERNANCE_TELEMETRY_OPT_IN', 'GOVERNANCE_READ_ONLY']) {
    if (!(name in extraEnv)) delete environment[name]
  }
  const event = argumentValue(descriptor.args, '--event')
  const groupIndex = argumentValue(descriptor.args, '--group')
  assert.deepEqual(
    [descriptor.command, ...descriptor.args],
    buildProviderHookLaunchArgv([
      'node',
      '${CLAUDE_PLUGIN_ROOT}/scripts/run-provider-hook.mjs',
      '--provider', 'claude',
      '--event', event,
      '--group', groupIndex,
      ...viewGroupIdArgv(event, registrations.hooks[event][Number(groupIndex)]),
      '--target-role', 'ds-author',
    ]),
    'generated plugin command must preserve the exact structured prelaunch boundary',
  )
  const argv = [descriptor.command, ...descriptor.args]
    .map((value) => value.replaceAll('${CLAUDE_PLUGIN_ROOT}', plugin))
  assert.equal(argv[0], '/usr/bin/env')
  return spawnSync(process.execPath, [
    '--',
    resolve(import.meta.dirname, 'fixtures/provider-hook-structured-launch-wrapper.mjs'),
  ], {
    cwd: plugin,
    env: process.env,
    input: JSON.stringify({
      command: argv[0],
      args: argv.slice(1),
      cwd: plugin,
      env: environment,
      input: `${JSON.stringify(payload)}\n`,
    }),
    encoding: 'utf8',
  })
}

test('clean authority plugin cache projects all canonical Claude registrations and isolates corpus from target', async (t) => {
  const data = await fixture(t)
  assert.equal(data.view.description.includes('canonical hooks='), true)
  const specs = projectedGroupSpecs(buildClaudePluginHookView())
  const descriptors = Object.values(data.view.hooks)
    .flatMap((groups) => groups.flatMap((group) => group.hooks))
  // 群組數由 canonical 登記推導(projectedGroupSpecs),不寫死:2026-09-24 寫死的 16 在 PreToolUse
  // 多了第 7 群後成為假紅。要保證的性質是「每個 canonical 群組恰好投影一個 handler」,由下一行與迴圈驗。
  assert.ok(specs.length > 0, 'canonical 群組推導數必須非零,否則下面全是空斷言')
  assert.equal(descriptors.length, specs.length)
  for (const { event, groupIndex, matcher } of specs) {
    const { nativeEvent, group } = projectedGroupFor({ config: data.view }, event, groupIndex)
    assert.equal(nativeEvent, event)
    assert.deepEqual(
      group,
      {
        ...(matcher ? { matcher } : {}),
        hooks: [{
          type: 'command',
          command: '/usr/bin/env',
          args: buildProviderHookLaunchArgv([
            'node',
            '${CLAUDE_PLUGIN_ROOT}/scripts/run-provider-hook.mjs',
            '--provider', 'claude',
            '--event', event,
            '--group', String(groupIndex),
            ...viewGroupIdArgv(event, registrations.hooks[event][groupIndex]),
            '--target-role', 'ds-author',
          ]).slice(1),
          // 登記表群組標 async(只准遙測群,BL-498)→ Claude 外掛設定的 handler 帶 async: true,其餘不帶。
          ...(registrations.hooks[event][groupIndex].async === true ? { async: true } : {}),
        }],
      },
    )
  }
  await assert.rejects(stat(resolve(data.plugin, 'node_modules')))
  await assert.rejects(stat(resolve(data.plugin, 'package.json')))
  const standaloneValidator = await readFile(resolve(data.plugin, 'generated/governance/provider-runtime-validator.mjs'), 'utf8')
  assert.doesNotMatch(standaloneValidator, /\brequire\(/)
  assert.doesNotMatch(standaloneValidator, /^\s*import\s+.*\sfrom\s+['"][^./]/m)

  const before = await snapshot(data.plugin)
  const targetBefore = await snapshot(data.target)
  const control = run({
    ...data,
    descriptor: commandFor(data.view, 'governance_control_plane.sh'),
    payload: {
      hook_event_name: 'PreToolUse',
      tool_name: 'Write',
      tool_input: { file_path: 'governance/generated/example.json', content: '{}' },
    },
  })
  assert.equal(control.status, 0, control.stderr)
  assert.match(JSON.parse(control.stdout).hookSpecificOutput.additionalContext, /reached target/)

  const fanout = run({
    ...data,
    descriptor: commandFor(data.view, 'check_consumer_code_quality.sh'),
    payload: {
      hook_event_name: 'PostToolUse', tool_name: 'MultiEdit',
      tool_input: { edits: [
        { file_path: 'README.md', old_string: '# consumer\n', new_string: '# benign\n' },
        {
          file_path: 'apps/demo/src/Bad.tsx',
          old_string: 'const unsafe: any = 1\n',
          new_string: 'const unsafe: any = 1\n',
        },
      ] },
    },
  })
  assert.equal(fanout.status, 2)
  assert.match(fanout.stderr, /GOV-CONSUMER-QUALITY-001/)
  assert.doesNotMatch(fanout.stderr, /GOVERNANCE_INTEGRITY:/)
  assert.deepEqual(await snapshot(data.plugin), before, 'plugin corpus must remain byte-for-byte read-only')
  assert.deepEqual(await snapshot(data.target), targetBefore, 'hook projection must not apply the proposed write to the target')
})

test('authority plugin is inactive in product and unknown targets before transcript validation', async (t) => {
  const data = await fixture(t)
  const authorityManifest = resolve(data.target, 'packages/governance/canonical/manifest.json')
  await rm(authorityManifest)
  await mkdir(resolve(data.target, 'governance'), { recursive: true })
  await writeFile(resolve(data.target, 'governance/lock.json'), `${JSON.stringify({
    schemaVersion: 1,
    role: 'template-consumer',
  })}\n`)
  const descriptor = commandFor(data.view, 'check_propose_without_benchmark.sh', 'UserPromptSubmit')
  const payload = {
    hook_event_name: 'UserPromptSubmit',
    prompt: 'hi',
  }

  const product = run({ ...data, descriptor, payload })
  assert.equal(product.status, 0, product.stderr)
  assert.equal(product.stdout, '')
  assert.equal(product.stderr, '')

  const largeProduct = run({
    ...data,
    descriptor,
    payload: { ...payload, prompt: 'x'.repeat(1024 * 1024) },
  })
  assert.equal(largeProduct.status, 0, largeProduct.stderr)
  assert.equal(largeProduct.stdout, '')
  assert.equal(largeProduct.stderr, '')

  await rm(resolve(data.target, 'governance/lock.json'))
  const unknown = run({ ...data, descriptor, payload })
  assert.equal(unknown.status, 0, unknown.stderr)
  assert.equal(unknown.stdout, '')
  assert.equal(unknown.stderr, '')
})

test('plugin runner carries large normalized payloads only through stdin', async (t) => {
  const data = await fixture(t)
  const result = run({
    ...data,
    descriptor: commandFor(data.view, 'governance_control_plane.sh'),
    payload: {
      hook_event_name: 'PreToolUse',
      tool_name: 'Write',
      tool_input: {
        file_path: 'governance/generated/large.json',
        content: 'x'.repeat(512 * 1024),
      },
    },
    extraEnv: {
      GOVERNANCE_TOOL_INPUT: 'stale-neutral-payload',
      CLAUDE_TOOL_INPUT: 'stale-claude-payload',
    },
  })
  assert.equal(result.status, 0, result.stderr)
  assert.match(JSON.parse(result.stdout).hookSpecificOutput.additionalContext, /reached target/)
})

test('plugin structured launcher removes inherited startup injection before runner bootstrap', async (t) => {
  const data = await fixture(t)
  const nodePoison = resolve(data.outside, 'node-poison.cjs')
  const shellPoison = resolve(data.outside, 'shell-poison.sh')
  await writeFile(nodePoison, 'process.exit(92)\n')
  await writeFile(shellPoison, 'exit 91\n')
  const result = run({
    ...data,
    descriptor: commandFor(data.view, 'governance_control_plane.sh'),
    payload: {
      hook_event_name: 'PreToolUse',
      tool_name: 'Write',
      tool_input: { file_path: 'governance/generated/prelaunch.json', content: '{}' },
    },
    extraEnv: {
      PATH: data.outside,
      GIT_DIR: data.outside,
      BASH_ENV: shellPoison,
      NODE_OPTIONS: `--require=${nodePoison}`,
      NODE_PATH: data.outside,
    },
  })
  assert.equal(result.status, 0, result.stderr)
  assert.match(JSON.parse(result.stdout).hookSpecificOutput.additionalContext, /reached target/)
})

test('plugin runner scrubs inherited payload aliases before every child process', async (t) => {
  const data = await fixture(t)
  const result = spawnSync(process.execPath, [
    '--',
    resolve(import.meta.dirname, 'fixtures/provider-hook-payload-environment-wrapper.mjs'),
  ], {
    cwd: data.plugin,
    env: {
      ...process.env,
      CLAUDE_PLUGIN_ROOT: data.plugin,
      CLAUDE_PROJECT_DIR: data.target,
      GOVERNANCE_PROVIDER: 'claude',
    },
    input: `${JSON.stringify({
      hook_event_name: 'PreToolUse',
      tool_name: 'Write',
      tool_input: { file_path: 'governance/generated/small.json', content: '{}' },
    })}\n`,
    encoding: 'utf8',
  })
  assert.equal(result.status, 0, result.stderr)
  assert.match(JSON.parse(result.stdout).hookSpecificOutput.additionalContext, /reached target/)
})

test('clean plugin runner blocks target escapes and inherited telemetry redirection', async (t) => {
  const data = await fixture(t)
  const quality = commandFor(data.view, 'check_consumer_code_quality.sh')
  for (const filePath of ['../outside.tsx', resolve(data.outside, 'outside.tsx')]) {
    const result = run({
      ...data,
      descriptor: quality,
      payload: {
        hook_event_name: 'PostToolUse',
        tool_name: 'Write',
        tool_input: { file_path: filePath, content: 'const x: any = 1' },
      },
    })
    assert.equal(result.status, 70)
    assert.match(result.stderr, /GOVERNANCE_INTEGRITY:/)
    assert.match(result.stderr, /changed path escapes repository root/)
  }

  const logger = commandFor(data.view, 'log_governance_fires.sh')
  const payload = {
    hook_event_name: 'PostToolUse',
    tool_name: 'Write',
    tool_input: { file_path: 'CLAUDE.md', content: '# changed\n' },
  }
  const redirected = run({
    ...data,
    descriptor: logger,
    payload,
    extraEnv: { GOVERNANCE_TELEMETRY_OPT_IN: '1', GOVERNANCE_STATE_DIR: data.outside },
  })
  assert.equal(redirected.status, 70)
  assert.match(redirected.stderr, /GOVERNANCE_INTEGRITY:/)
  assert.match(redirected.stderr, /GOVERNANCE_STATE_DIR_OUTSIDE_RUNTIME_ROOT/)
  await assert.rejects(stat(resolve(data.outside, 'hook-fires.jsonl')))
})

test('ordinary and CI plugin hooks are read-only; explicit telemetry stays in target Git runtime', async (t) => {
  const data = await fixture(t)
  const logger = commandFor(data.view, 'log_governance_fires.sh')
  const payload = {
    hook_event_name: 'PostToolUse',
    tool_name: 'Write',
    tool_input: { file_path: 'CLAUDE.md', content: '# changed\n' },
  }

  assert.equal(run({ ...data, descriptor: logger, payload }).status, 0)
  assert.equal(run({
    ...data,
    descriptor: logger,
    payload,
    extraEnv: { GOVERNANCE_TELEMETRY_OPT_IN: '1', GOVERNANCE_READ_ONLY: '1', GOVERNANCE_STATE_DIR: resolve(data.target, '.claude/logs') },
  }).status, 0)
  await assert.rejects(stat(resolve(data.target, '.claude/logs')))
  await assert.rejects(stat(resolve(data.target, '.git/governance-runtime')))

  const opted = run({ ...data, descriptor: logger, payload, extraEnv: { GOVERNANCE_TELEMETRY_OPT_IN: '1' } })
  assert.equal(opted.status, 0, opted.stderr)
  assert.match(await readFile(resolve(data.target, '.git/governance-runtime/hook-fires.jsonl'), 'utf8'), /CLAUDE\.md/)
  await assert.rejects(stat(resolve(data.plugin, '.git/governance-runtime')))
  await assert.rejects(stat(resolve(data.target, '.claude/logs')))
})

test('plugin telemetry rejects default-root and nested state symlinks without touching external targets', async (t) => {
  const data = await fixture(t)
  const logger = commandFor(data.view, 'log_governance_fires.sh')
  const payload = {
    hook_event_name: 'PostToolUse',
    tool_name: 'Write',
    tool_input: { file_path: 'CLAUDE.md', content: '# changed\n' },
  }
  const sentinel = resolve(data.outside, 'sentinel.txt')
  await writeFile(sentinel, 'unchanged\n')

  const runtimeRoot = resolve(await realpath(resolve(data.target, '.git')), 'governance-runtime')
  await symlink(data.outside, runtimeRoot, 'dir')
  const defaultRedirect = run({ ...data, descriptor: logger, payload, extraEnv: { GOVERNANCE_TELEMETRY_OPT_IN: '1' } })
  assert.equal(defaultRedirect.status, 70)
  assert.match(defaultRedirect.stderr, /GOVERNANCE_INTEGRITY:/)
  assert.match(defaultRedirect.stderr, /governance runtime root crosses a symbolic link/)
  assert.equal(await readFile(sentinel, 'utf8'), 'unchanged\n')
  await assert.rejects(stat(resolve(data.outside, 'hook-fires.jsonl')))

  await rm(runtimeRoot)
  await mkdir(runtimeRoot)
  await symlink(data.outside, resolve(runtimeRoot, 'nested'), 'dir')
  const nestedRedirect = run({
    ...data,
    descriptor: logger,
    payload,
    extraEnv: { GOVERNANCE_TELEMETRY_OPT_IN: '1', GOVERNANCE_STATE_DIR: resolve(runtimeRoot, 'nested') },
  })
  assert.equal(nestedRedirect.status, 70)
  assert.match(nestedRedirect.stderr, /GOVERNANCE_INTEGRITY:/)
  assert.match(nestedRedirect.stderr, /governance state directory crosses a symbolic link/)
  assert.equal(await readFile(sentinel, 'utf8'), 'unchanged\n')
  await assert.rejects(stat(resolve(data.outside, 'hook-fires.jsonl')))
})

// ── N34 / G4(2026-10-07):一支壞掉的 hook 只降級它自己;缺 jq 不得讀成「檢查通過」──
// 兩者都走 ordinary(fail-open)那條路:GOVERNANCE_HOOK_STRICT=0、不密封語料,直接呼叫 runner,
// PATH 由本測試決定(open profile 依 hook 實際拿到的 PATH 判斷工具在不在)。
// targetRole:預設照 marketplace 外掛派工(--target-role ds-author);null = 照 repo 自己的設定檔派工(不帶 --target-role,BL-457)。
function directGroupRun(data, { event, group, groupId = null, payload, env = {}, hookPath = null, targetRole = 'ds-author' }) {
  // 同一條結構化啟動路徑(/usr/bin/env + 固定 PATH),只把 PATH 換成本測試指定的目錄。
  const argv = buildProviderHookLaunchArgv([
    'node',
    '${CLAUDE_PLUGIN_ROOT}/scripts/run-provider-hook.mjs',
    '--provider', 'claude',
    '--event', event,
    '--group', String(group),
    ...(groupId === null ? [] : ['--group-id', groupId]),
    ...(targetRole === null ? [] : ['--target-role', targetRole]),
  ])
    .map((value) => value.replaceAll('${CLAUDE_PLUGIN_ROOT}', data.plugin))
    .map((value) => (hookPath && value.startsWith('PATH=') ? `PATH=${hookPath}` : value))
  assert.equal(argv.filter((value) => value.startsWith('PATH=')).length, 1, 'launch argv must set exactly one PATH')
  return spawnSync(process.execPath, [
    '--',
    resolve(import.meta.dirname, 'fixtures/provider-hook-structured-launch-wrapper.mjs'),
  ], {
    cwd: data.plugin,
    env: process.env,
    input: JSON.stringify({
      command: argv[0],
      args: argv.slice(1),
      cwd: data.plugin,
      env: {
        HOME: process.env.HOME || data.outside,
        TMPDIR: process.env.TMPDIR || tmpdir(),
        CLAUDE_PLUGIN_ROOT: data.plugin,
        CLAUDE_PROJECT_DIR: data.target,
        GOVERNANCE_PROVIDER: 'claude',
        GOVERNANCE_HOOK_STRICT: '0',
        GOVERNANCE_READ_ONLY: '1',
        ...env,
      },
      input: `${JSON.stringify(payload)}\n`,
    }),
    encoding: 'utf8',
  })
}

// 這幾格驗的是入口「同一組裡一支壞掉只降級它自己」—— 跟哪個 event 無關,需要的是一組裡有好幾支。
// BL-521(2026-12-15)起登記表把 UserPromptSubmit 三支拆成各自一組並行,所以前提由 fixture 自己造:
// 外掛副本的登記表把 UserPromptSubmit 各組併回一組(照登記表順序),真實登記表不動。
async function userPromptGroupFixture(t, hooks) {
  const data = await fixture(t)
  const pluginRegistrations = resolve(data.plugin, 'packages/design-system/ds-canonical/hooks/registrations.json')
  const merged = JSON.parse(await readFile(pluginRegistrations, 'utf8'))
  merged.hooks.UserPromptSubmit = [{
    matcher: '',
    hooks: merged.hooks.UserPromptSubmit.flatMap((item) => item.hooks),
  }]
  await writeFile(pluginRegistrations, `${JSON.stringify(merged, null, 2)}\n`)
  const group = 0
  const names = merged.hooks.UserPromptSubmit[group].hooks.map((descriptor) => descriptor.hook)
  assert.ok(names.includes('check_propose_without_benchmark.sh'), 'the merged group carries the real UserPromptSubmit hooks')
  assert.ok(names.length >= 3, 'the group must hold several hooks for an isolation test to mean anything')
  for (const [name, body] of Object.entries(hooks(names))) {
    await writeFile(resolve(data.plugin, 'packages/design-system/ds-canonical/hooks', name), `#!/bin/bash\n${body}\n`)
  }
  const transcript = resolve(await realpath(data.target), 'transcript.jsonl')
  await writeFile(transcript, `${JSON.stringify({ type: 'user', message: { role: 'user', content: 'hi' } })}\n`, { mode: 0o600 })
  return { data, group, names, transcript }
}

test('N34: one broken UserPromptSubmit hook degrades only itself; the rest of the group still delivers', async (t) => {
  const { data, group, names, transcript } = await userPromptGroupFixture(t, ([first, second, third]) => ({
    // 三種「只屬於這一支」的失敗:非 UTF-8 輸出、被 signal 砍掉;中間那支正常回 context
    [first]: "cat >/dev/null; printf '\\377'",
    [second]: `cat >/dev/null; printf '%s\\n' '{"governanceContext":{"hookEventName":"UserPromptSubmit","message":"SECOND-HOOK-RAN"}}'`,
    [third]: 'kill -9 $$',
  }))
  const payload = { hook_event_name: 'UserPromptSubmit', prompt: 'hi', transcript_path: transcript }
  const ordinary = directGroupRun(data, { event: 'UserPromptSubmit', group, payload })
  assert.equal(ordinary.status, 0, ordinary.stderr)
  const context = JSON.parse(ordinary.stdout).hookSpecificOutput.additionalContext
  assert.match(context, /SECOND-HOOK-RAN/, 'the healthy hook in the same group must still deliver')
  assert.match(context, /治理檢查降級/, 'degraded hooks must be visible to the model, not only on stderr')
  assert.ok(context.includes(names[0]) && context.includes(names[2]), 'both degraded hooks must be named')
  assert.match(ordinary.stderr, /hook degraded \(this hook only\)/)

  const strict = directGroupRun(data, { event: 'UserPromptSubmit', group, payload, env: { GOVERNANCE_HOOK_STRICT: '1' } })
  assert.equal(strict.status, 70, 'strict / CI lanes stay fail closed')
  assert.match(strict.stderr, /GOVERNANCE_INTEGRITY:/)
})

// 缺工具的 PATH:標準目錄裡每個可執行檔都連結進來,只去掉指定的工具(只放幾支會讓 hook 連 sed / tr 都找不到)。
async function toolBinWithout(t, excluded) {
  const bin = await mkdtemp(resolve(tmpdir(), `governance-bin-without-${excluded.join('-')}-`))
  t.after(() => rm(bin, { recursive: true, force: true }))
  const seen = new Set(excluded)
  for (const directory of ['/opt/homebrew/bin', '/usr/local/bin', '/usr/bin', '/bin']) {
    let names = []
    try { names = await readdir(directory) } catch { continue }
    for (const name of names) {
      if (seen.has(name)) continue
      seen.add(name)
      try {
        const info = await stat(resolve(directory, name))
        if (!info.isFile()) continue
        await symlink(resolve(directory, name), resolve(bin, name))
      } catch {}
    }
  }
  // env 依 PATH 找 node;測試用的 node 就是正在跑測試的這一支
  try { await stat(resolve(bin, 'node')) } catch { await symlink(process.execPath, resolve(bin, 'node')) }
  for (const name of excluded) {
    await assert.rejects(stat(resolve(bin, name)), `${name} must be absent from the test PATH`)
  }
  return bin
}

test('G4: a hook that invokes a missing jq is degraded alone and named; the rest of its group still runs', async (t) => {
  const { data, group, names, transcript } = await userPromptGroupFixture(t, ([first, second, third]) => ({
    // 不需要 jq 的 hook:缺 jq 時照常跑、照常回 context
    [first]: `cat >/dev/null; printf '%s\\n' '{"governanceContext":{"hookEventName":"UserPromptSubmit","message":"FIRST-RAN-WITHOUT-JQ"}}'`,
    // 照真實 hook 的寫法:jq 讀不到就當沒事 exit 0 —— 缺 jq 時這正是「靜默放行」
    [second]: `INPUT=$(cat); PROMPT=$(printf '%s' "$INPUT" | jq -r '.prompt // ""' 2>/dev/null); [ -z "$PROMPT" ] && exit 0; printf '%s\\n' '{"governanceContext":{"hookEventName":"UserPromptSubmit","message":"SAW-PROMPT"}}'`,
    [third]: 'cat >/dev/null; exit 0',
  }))
  const payload = { hook_event_name: 'UserPromptSubmit', prompt: 'hi', transcript_path: transcript }
  const healthy = directGroupRun(data, { event: 'UserPromptSubmit', group, payload })
  assert.equal(healthy.status, 0, healthy.stderr)
  const healthyContext = JSON.parse(healthy.stdout).hookSpecificOutput.additionalContext
  assert.match(healthyContext, /SAW-PROMPT/, 'control: with jq the hook really runs')
  assert.doesNotMatch(healthyContext, /治理檢查降級/, 'control: nothing is degraded when every tool exists')

  const bin = await toolBinWithout(t, ['jq'])
  const missing = directGroupRun(data, { event: 'UserPromptSubmit', group, payload, hookPath: bin })
  assert.equal(missing.status, 0, missing.stderr)
  const context = JSON.parse(missing.stdout).hookSpecificOutput.additionalContext
  assert.match(context, /FIRST-RAN-WITHOUT-JQ/, 'a hook that does not use jq must keep running (no whole-batch skip)')
  assert.doesNotMatch(context, /SAW-PROMPT/, 'the jq hook cannot have run its check')
  assert.match(context, /治理檢查降級/)
  assert.ok(context.includes(names[1]), 'the hook that hit the missing jq must be named to the model')
  assert.ok(!context.includes(`HOOK_TOOL_MISSING:jq:${names[0]}`), 'the hook that never called jq is not blamed')
  assert.match(context, /HOOK_TOOL_MISSING:jq/)
  assert.match(context, /brew install jq/, 'the install hint names the missing tool')

  // Strict / CI lane:密封工具組把同一份 CLOSED_HOOK_TOOL_LABELS 釘在絕對路徑,呼叫端 PATH 少了 jq
  // 也不會讓 hook 在沒有 jq 的情況下跑(主機真的沒有 jq → HOOK_TOOL_PROFILE_UNAVAILABLE,exit 70)。
  const strict = directGroupRun(data, { event: 'UserPromptSubmit', group, payload, hookPath: bin, env: { GOVERNANCE_HOOK_STRICT: '1' } })
  assert.equal(strict.status, 0, strict.stderr)
  assert.match(JSON.parse(strict.stdout).hookSpecificOutput.additionalContext, /SAW-PROMPT/, 'the sealed lane hands hooks the pinned jq')
})

// 核准閘(PreToolUse、outputMode blocking)經正式入口、一般模式:
// - 缺 jq:閘跑不起來 → 這次寫入擋下(fail closed),訊息講明缺什麼、怎麼裝;
// - 缺 perl 與 python3(閘用不到):照常判 —— 工程改動放行、UI 改動照擋(改前:缺任一工具就整批跳過,UI 改動也放行)。
async function approvalGateFixture(t) {
  const data = await fixture(t)
  const group = registrations.hooks.PreToolUse.findIndex((item) =>
    item.hooks.some((descriptor) => descriptor.hook === 'check_substantive_edit_approval_preflight.sh'))
  assert.ok(group >= 0)
  const target = await realpath(data.target)
  const transcript = resolve(target, 'approval-transcript.jsonl')
  await writeFile(transcript, `${JSON.stringify({
    type: 'user',
    message: { role: 'user', content: [{ type: 'text', text: '所有 engineering bug、refactor、test、governance、infra remediation 都授權直接完成' }] },
  })}\n`, { mode: 0o600 })
  const edit = (newString) => ({
    hook_event_name: 'PreToolUse',
    tool_name: 'Edit',
    tool_input: { file_path: resolve(target, 'apps/demo/src/Bad.tsx'), old_string: 'const unsafe: any = 1', new_string: newString },
    transcript_path: transcript,
    session_id: 'g4-approval',
  })
  return {
    data,
    group,
    engineering: edit('const unsafe: unknown = 1'),
    ui: edit('const unsafe = <div className="bg-red-500 p-4" />'),
  }
}

test('G4: the approval gate fails closed when jq is missing and keeps judging when only perl / python3 are missing', async (t) => {
  const { data, group, engineering, ui } = await approvalGateFixture(t)
  const run = (payload, hookPath = null) => directGroupRun(data, { event: 'PreToolUse', group, payload, hookPath })

  const control = run(engineering)
  assert.equal(control.status, 0, `control: engineering edit with standing authorization passes\n${control.stderr}`)
  const controlUi = run(ui)
  assert.equal(controlUi.status, 2, controlUi.stderr)
  assert.match(controlUi.stderr, /BLOCKER: Pre-action gate/)

  const noJq = await toolBinWithout(t, ['jq'])
  const blocked = run(engineering, noJq)
  assert.equal(blocked.status, 2, `a missing jq must not switch the approval gate off\n${blocked.stderr}`)
  assert.match(blocked.stderr, /治理閘缺工具/)
  assert.match(blocked.stderr, /HOOK_TOOL_MISSING:jq:check_substantive_edit_approval_preflight\.sh/)
  assert.match(blocked.stderr, /brew install jq/)

  const noPerlPython = await toolBinWithout(t, ['perl', 'python3'])
  const stillApproved = run(engineering, noPerlPython)
  assert.equal(stillApproved.status, 0, `the gate does not use perl / python3, so it still judges\n${stillApproved.stderr}`)
  const stillBlocked = run(ui, noPerlPython)
  assert.equal(stillBlocked.status, 2, stillBlocked.stderr)
  assert.match(stillBlocked.stderr, /BLOCKER: Pre-action gate/, 'blocked by the gate itself, not by a missing-tool skip')
  assert.doesNotMatch(stillBlocked.stderr, /治理閘缺工具/)
})

test('N34: a hook that reports the reserved integrity marker is degraded alone in the ordinary lane', async (t) => {
  const { data, group, names, transcript } = await userPromptGroupFixture(t, ([first, second, third]) => ({
    // 共用 helper governance_hook_integrity_fail 的實際行為:標記 + exit 70
    [first]: "cat >/dev/null; printf 'GOVERNANCE_INTEGRITY: helper failed for this hook only\\n' >&2; exit 70",
    [second]: `cat >/dev/null; printf '%s\\n' '{"governanceContext":{"hookEventName":"UserPromptSubmit","message":"SECOND-HOOK-RAN"}}'`,
    [third]: 'cat >/dev/null; exit 0',
  }))
  const payload = { hook_event_name: 'UserPromptSubmit', prompt: 'hi', transcript_path: transcript }
  const ordinary = directGroupRun(data, { event: 'UserPromptSubmit', group, payload })
  assert.equal(ordinary.status, 0, ordinary.stderr)
  assert.ok(ordinary.stdout.trim(), `the group must still deliver context:\n${ordinary.stderr}`)
  const context = JSON.parse(ordinary.stdout).hookSpecificOutput.additionalContext
  assert.match(context, /SECOND-HOOK-RAN/, 'the healthy hook in the same group must still deliver')
  assert.match(context, /治理檢查降級/)
  assert.ok(context.includes(names[0]), 'the hook that hit its integrity failure must be named to the model')
  assert.doesNotMatch(ordinary.stderr, /hooks skipped \(fail-open\)/, 'no whole-group skip')

  const strict = directGroupRun(data, { event: 'UserPromptSubmit', group, payload, env: { GOVERNANCE_HOOK_STRICT: '1' } })
  assert.equal(strict.status, 70, 'strict / CI lanes stay fail closed')
  assert.match(strict.stderr, /GOVERNANCE_INTEGRITY:/)
})

test('N34: an ordinary-lane whole-batch failure is announced to the model, not only on stderr', async (t) => {
  const { data, group, transcript } = await userPromptGroupFixture(t, ([first, second, third]) => ({
    [first]: 'cat >/dev/null; exit 0',
    [second]: 'cat >/dev/null; exit 0',
    [third]: 'cat >/dev/null; exit 0',
  }))
  // 會讓入口整批停下的輸入(prompt 不是字串)—— 一般模式依設計放行,但必須讓模型知道這批沒跑
  const payload = { hook_event_name: 'UserPromptSubmit', prompt: { not: 'a string' }, transcript_path: transcript }
  const ordinary = directGroupRun(data, { event: 'UserPromptSubmit', group, payload })
  assert.equal(ordinary.status, 0, ordinary.stderr)
  assert.match(ordinary.stderr, /hooks skipped \(fail-open\)/)
  assert.ok(ordinary.stdout.trim(), `the skipped batch must reach the model:\n${ordinary.stderr}`)
  assert.match(JSON.parse(ordinary.stdout).hookSpecificOutput.additionalContext, /治理檢查這次整批沒有執行/)
})

// BL-768:canonical 契約在模組頂層載入就壞掉(這裡用 providers.json 換成 {})時,一般模式要「警告 + 放行 exit 0」。
// 改前 fail() 讀的 let 宣告在頂層 try 之後 → TDZ:印完警告接著拋 ReferenceError、exit 1。嚴格模式照舊 exit 70。
// 對照組:同一棵樹不弄壞 → exit 0、沒有整批略過(證明弄壞那一格紅的是契約載入那條路,不是樹本身就跑不起來)。
test('BL-768: a canonical contract that fails at module load is fail-open in the ordinary lane (no TDZ)', async (t) => {
  const { data, group, transcript } = await userPromptGroupFixture(t, ([first, second, third]) => ({
    [first]: 'cat >/dev/null; exit 0',
    [second]: 'cat >/dev/null; exit 0',
    [third]: 'cat >/dev/null; exit 0',
  }))
  const payload = { hook_event_name: 'UserPromptSubmit', prompt: 'hi', transcript_path: transcript }
  const intact = directGroupRun(data, { event: 'UserPromptSubmit', group, payload })
  assert.equal(intact.status, 0, intact.stderr)
  assert.doesNotMatch(intact.stderr, /hooks skipped \(fail-open\)/, 'control: the intact tree runs the batch')

  await writeFile(resolve(data.plugin, 'packages/governance/canonical/providers.json'), '{}\n')
  const ordinary = directGroupRun(data, { event: 'UserPromptSubmit', group, payload })
  assert.match(ordinary.stderr, /hooks skipped \(fail-open\): provider hook adapter blocked:invalid canonical provider contract/)
  assert.doesNotMatch(ordinary.stderr, /ReferenceError|before initialization/, 'fail() must not hit a TDZ on the module-load path')
  assert.equal(ordinary.status, 0, `ordinary lane must stay fail-open:\n${ordinary.stderr}`)

  const strict = directGroupRun(data, { event: 'UserPromptSubmit', group, payload, env: { GOVERNANCE_HOOK_STRICT: '1' } })
  assert.equal(strict.status, 70, 'strict / CI lanes stay fail closed')
  assert.match(strict.stderr, /GOVERNANCE_INTEGRITY: provider hook adapter blocked:invalid canonical provider contract/)
})

// BL-750(2026-12-20):入口對非寫檔工具只轉幾個欄位給子 hook;effort 沒轉時,check_audit_sample_escape.sh(BL-571)把「超高算力」+ effort xhigh
// 的派工讀成「沒寫」而誤擋(錨:0.1.0-beta.168 協調者 2026-12-19T14:25:57Z)。走正式入口、真的那支 hook,兩面:寫對 → 放行;沒寫 → 擋。
test('BL-750: Agent effort reaches the dispatch hook through the entry point (no false 算力 block)', async (t) => {
  const data = await fixture(t)
  const registrations = JSON.parse(await readFile(resolve(data.plugin, 'packages/design-system/ds-canonical/hooks/registrations.json'), 'utf8'))
  const group = registrations.hooks.PreToolUse.findIndex((item) => item.hooks.some((descriptor) => descriptor.hook === 'check_audit_sample_escape.sh'))
  assert.ok(group >= 0, 'the dispatch hook group exists in the registry')
  // 同一支 hook 另有派工前環境閘(BL-750 另一半):fixture 交接資料夾放一份寬鬆門檻的 state/schedule.json(門檻放在 settings 底下,
  // 跟真實交接檔同一個形狀),本格只驗 effort 有沒有轉到,不受跑測試那台機器的負載影響(環境閘本身的兩面在 hook 測試 EV1–EV18)。
  await mkdir(resolve(data.target, 'tmp/notes/bl750/state'), { recursive: true })
  await writeFile(resolve(data.target, 'tmp/notes/bl750/state/schedule.json'), `${JSON.stringify({ settings: { dispatchOnlyIfNoLock: { load1Below: 1e9, freeMemGBAtLeast: 0 } } })}\n`)
  // 每次派工都要有四項齊全的預算行(BL-606 + BL-760)與共用規則一行(BL-782 (4)),寫在派工單裡
  await writeFile(resolve(data.target, 'tmp/notes/bl750/brief.md'), '# 派工\n\n派工預算:代理 1 個、花費 10 萬 token、牆鐘 30 分鐘、治理佔比 0%\n共用規則:work-process.md「派工單」\n\n回報用白話中文。\n')
  const prompt = '先讀 tmp/notes/bl750/brief.md;請用「超高算力」核對 BL-750 的規格,回報用白話中文。'
  const payload = (toolInput) => ({ hook_event_name: 'PreToolUse', tool_name: 'Agent', session_id: 'bl750-entry', cwd: data.target, tool_input: toolInput })
  // 欄位照平台實際送的(協調者 2026-12-20T02:06:00Z 派工的工具輸入:description / effort / model / prompt / run_in_background)
  const right = directGroupRun(data, { event: 'PreToolUse', group, payload: payload({ description: 'BL-750 核對', effort: 'xhigh', model: 'fable', prompt, run_in_background: true }) })
  assert.equal(right.status, 0, `effort xhigh 配「超高算力」must pass through the entry point:\n${right.stderr}`)
  assert.doesNotMatch(right.stderr, /effort = 沒寫/)
  const missing = directGroupRun(data, { event: 'PreToolUse', group, payload: payload({ description: 'BL-750 核對', model: 'fable', prompt, run_in_background: true }) })
  assert.equal(missing.status, 2, `no effort must still be blocked (the check is live, not skipped):\n${missing.stderr}`)
  assert.match(missing.stderr, /effort = 沒寫/)
  const wrong = directGroupRun(data, { event: 'PreToolUse', group, payload: payload({ description: 'BL-750 核對', effort: 'max', model: 'fable', prompt, run_in_background: true }) })
  assert.equal(wrong.status, 2, wrong.stderr)
  assert.match(wrong.stderr, /max/)
})

// BL-337:一般模式放行(整批沒跑 / 一支降級)要照實記一筆,防線健康讀得到發生幾次 —— 改前只在當次 context 提醒。
// 兩面:唯讀模式(CI replay / hooks:test)不寫;寫入端與讀取端(scripts/lib/defense-health.mjs readAdapterFailureLog)用同一個目錄名。
test('BL-337: ordinary-lane skips are recorded for defense health; read-only lanes record nothing', async (t) => {
  const { data, group, names, transcript } = await userPromptGroupFixture(t, ([first, second, third]) => ({
    [first]: "cat >/dev/null; printf 'GOVERNANCE_INTEGRITY: helper failed for this hook only\\n' >&2; exit 70",
    [second]: 'cat >/dev/null; exit 0',
    [third]: 'cat >/dev/null; exit 0',
  }))
  const { ADAPTER_FAILURE_DIR, readAdapterFailureLog } = await import('../../../scripts/lib/defense-health.mjs')
  const commonDir = await realpath(resolve(data.target, '.git'))
  const logDir = resolve(commonDir, 'governance-runtime', ADAPTER_FAILURE_DIR)
  const records = async () => {
    const files = await readdir(logDir).catch(() => [])
    const lines = []
    for (const file of files) lines.push(...(await readFile(resolve(logDir, file), 'utf8')).split('\n').filter(Boolean).map((line) => JSON.parse(line)))
    return lines
  }
  const whole = { hook_event_name: 'UserPromptSubmit', prompt: { not: 'a string' }, transcript_path: transcript }
  const readOnly = directGroupRun(data, { event: 'UserPromptSubmit', group, payload: whole })
  assert.equal(readOnly.status, 0, readOnly.stderr)
  assert.match(readOnly.stderr, /hooks skipped \(fail-open\)/)
  assert.deepEqual(await records(), [], 'read-only lanes (CI replay / hooks:test) must not write runtime state')

  const skipped = directGroupRun(data, { event: 'UserPromptSubmit', group, payload: whole, env: { GOVERNANCE_READ_ONLY: '0' } })
  assert.equal(skipped.status, 0, skipped.stderr)
  assert.match(skipped.stderr, /hooks skipped \(fail-open\)/)
  let rows = await records()
  assert.equal(rows.length, 1, `the whole-batch skip must leave exactly one record under ${logDir}\n${skipped.stderr}`)
  assert.equal(rows[0].kind, 'entry-error')
  assert.ok(rows[0].reason.length > 0 && Number.isFinite(Date.parse(rows[0].at)))

  const degraded = directGroupRun(data, { event: 'UserPromptSubmit', group, payload: { hook_event_name: 'UserPromptSubmit', prompt: 'hi', transcript_path: transcript }, env: { GOVERNANCE_READ_ONLY: '0' } })
  assert.equal(degraded.status, 0, degraded.stderr)
  rows = await records()
  assert.equal(rows.length, 2, 'a single degraded hook is recorded too (its check did not run either)')
  assert.equal(rows[1].kind, 'hook-degraded')
  assert.ok(rows[1].reason.includes(names[0]), 'the degraded hook is named in the record')

  const log = readAdapterFailureLog(commonDir)
  assert.equal(log.state, 'read')
  assert.equal(log.total, 2)
  assert.equal(log.entryErrors, 1)
  assert.equal(log.degraded, 1)
})

// N47 ① 複核:Bash 的工作目錄要經正式入口轉交給 hook。改前入口把 cwd 丟掉,hook 退回專案根目錄解析,
// 在 apps/demo 底下下 `sed -i … src/Bad.tsx` 經入口放行(直接呼叫 hook 才擋 —— 繞過入口的測試是假綠)。
test('N47 ①: the Bash working directory reaches the approval gate through the provider entry point', async (t) => {
  const { data, group } = await approvalGateFixture(t)
  const target = await realpath(data.target)
  const transcript = resolve(target, 'neutral-transcript.jsonl')
  await writeFile(transcript, `${JSON.stringify({ type: 'user', message: { role: 'user', content: '繼續' } })}\n`, { mode: 0o600 })
  const bash = (command, cwd) => ({
    hook_event_name: 'PreToolUse',
    tool_name: 'Bash',
    tool_input: { command },
    cwd,
    transcript_path: transcript,
    session_id: 'n47-cwd',
  })
  for (const strict of ['0', '1']) {
    const relative = directGroupRun(data, {
      event: 'PreToolUse', group, payload: bash("sed -i '' 's/any/unknown/' src/Bad.tsx", resolve(target, 'apps/demo')), env: { GOVERNANCE_HOOK_STRICT: strict },
    })
    assert.equal(relative.status, 2, `strict=${strict}: a bare relative write under the governed cwd must be blocked\n${relative.stderr}`)
    assert.match(relative.stderr, /BLOCKER: Pre-action gate/)
    const readOnly = directGroupRun(data, {
      event: 'PreToolUse', group, payload: bash('grep -n unsafe src/Bad.tsx', resolve(target, 'apps/demo')), env: { GOVERNANCE_HOOK_STRICT: strict },
    })
    assert.equal(readOnly.status, 0, `strict=${strict}: control — a read in the same cwd passes\n${readOnly.stderr}`)
  }
})

// 2026-12-22:寫檔工具同一條 —— 停在 apps/demo、檔名寫 `src/Bad.tsx` 時,檢查要查到 apps/demo/src/Bad.tsx。改前入口把它當成
// 專案根底下的 src/Bad.tsx,對不到規則、靜靜放行。三格:專案根 + 完整檔名、子資料夾 + 絕對檔名、子資料夾 + 相對檔名。
// (Codex 補丁的同一條在 provider-hook-normalization.test.mjs;入口之後兩家走同一條路,這道閘沒有登記給 Codex。)
test('a relative write path is judged as the file under the payload working directory', async (t) => {
  const { data, group, ui } = await approvalGateFixture(t)
  const target = await realpath(data.target)
  for (const [name, cwd, path] of [
    ['project root', target, 'apps/demo/src/Bad.tsx'],
    ['subfolder, absolute path', resolve(target, 'apps/demo'), resolve(target, 'apps/demo/src/Bad.tsx')],
    ['subfolder, relative path', resolve(target, 'apps/demo'), 'src/Bad.tsx'],
  ]) {
    const result = directGroupRun(data, {
      event: 'PreToolUse', group, payload: { ...ui, cwd, tool_input: { ...ui.tool_input, file_path: path } },
    })
    assert.equal(result.status, 2, `${name}: the violation must be blocked\n${result.stderr}`)
    assert.match(result.stderr, /BLOCKER: Pre-action gate/, name)
  }
})

// ── G4 複核二(2026-10-07):缺工具時只擋「這道閘本來要判的寫入」,不得把 AI 鎖死 ──
// 上一版把「這支閘跑不起來」直接換成「這次工具呼叫一律擋」:缺 jq 時 ls、git status、連 `brew install jq`
// 都被擋,AI 沒辦法自己把工具裝回來(M36(b) 自鎖)。現在的判準(scripts/lib/provider-hook-output-transport.mjs
// classifyBlindHookCall):唯讀指令與「只安裝缺的那幾個工具」的指令永遠放行(降級並告知模型);其餘只有落在
// 那道閘自己的管轄範圍內才擋。
function bashPayload(command, { cwd = null, transcript, session = 'g4-scope' }) {
  return {
    hook_event_name: 'PreToolUse',
    tool_name: 'Bash',
    tool_input: { command },
    ...(cwd ? { cwd } : {}),
    transcript_path: transcript,
    session_id: session,
  }
}

function contextOf(result) {
  if (!result.stdout.trim()) return ''
  return JSON.parse(result.stdout).hookSpecificOutput?.additionalContext || ''
}

test('G4 複核二: with jq missing the approval gate still blocks governed writes, but reads and installing jq pass; restoring jq is normal', async (t) => {
  const { data, group, engineering, ui } = await approvalGateFixture(t)
  const target = await realpath(data.target)
  const transcript = engineering.transcript_path
  const run = (payload, hookPath = null) => directGroupRun(data, { event: 'PreToolUse', group, payload, hookPath })
  const noJq = await toolBinWithout(t, ['jq'])

  for (const [label, payload] of [['UI edit', ui], ['engineering edit', engineering]]) {
    const blocked = run(payload, noJq)
    assert.equal(blocked.status, 2, `${label}: a governed write must stay blocked while the gate is blind\n${blocked.stderr}`)
    assert.match(blocked.stderr, /治理閘缺工具/)
    assert.match(blocked.stderr, /缺的工具:jq/)
    assert.match(blocked.stderr, /brew install jq/)
    assert.match(blocked.stderr, /唯讀指令.*照常放行/, 'the block message must say how to get unstuck')
  }
  const shellWrite = run(bashPayload("sed -i '' 's/any/unknown/' src/Bad.tsx", { cwd: resolve(target, 'apps/demo'), transcript }), noJq)
  assert.equal(shellWrite.status, 2, `a shell write to a governed file stays blocked\n${shellWrite.stderr}`)
  const smuggled = run(bashPayload("brew install jq && sed -i '' 's/any/unknown/' src/Bad.tsx", { cwd: resolve(target, 'apps/demo'), transcript }), noJq)
  assert.equal(smuggled.status, 2, `an install command cannot carry a governed write through the restore lane\n${smuggled.stderr}`)

  for (const command of ['ls -la', 'git status', 'grep -n unsafe apps/demo/src/Bad.tsx', 'cat apps/demo/src/Bad.tsx | head -5', 'brew install jq', 'sudo apt-get install -y jq']) {
    const passed = run(bashPayload(command, { cwd: target, transcript }), noJq)
    assert.equal(passed.status, 0, `${command}: reads and installing the missing tool must never be blocked\n${passed.stderr}`)
    assert.match(contextOf(passed), /治理檢查降級/, `${command}: the model is still told the gate did not run`)
    assert.match(contextOf(passed), /brew install jq/, `${command}: the notice says how to restore the tool`)
  }
  const readme = run({ ...engineering, tool_input: { file_path: resolve(target, 'CLAUDE.md'), old_string: '# consumer', new_string: '# consumer app' } }, noJq)
  assert.equal(readme.status, 0, `a write the approval gate never judges is not blocked by it\n${readme.stderr}`)
  assert.match(contextOf(readme), /治理檢查降級/)

  // 裝回 jq(用完整 PATH)→ 一切照常:UI 改動由閘本身擋、工程改動放行、沒有任何降級通知
  const restoredUi = run(ui)
  assert.equal(restoredUi.status, 2, restoredUi.stderr)
  assert.match(restoredUi.stderr, /BLOCKER: Pre-action gate/)
  assert.doesNotMatch(restoredUi.stderr, /治理閘缺工具/)
  const restoredEngineering = run(engineering)
  assert.equal(restoredEngineering.status, 0, restoredEngineering.stderr)
  assert.doesNotMatch(`${restoredEngineering.stdout}${restoredEngineering.stderr}`, /治理檢查降級|治理閘缺工具/)
  const restoredRead = run(bashPayload('ls -la', { cwd: target, transcript }))
  assert.equal(restoredRead.status, 0, restoredRead.stderr)
  assert.doesNotMatch(`${restoredRead.stdout}${restoredRead.stderr}`, /治理檢查降級|治理閘缺工具/)
})

test('G4 複核二: with python3 missing the solo-workflow gate blocks only branch / push commands', async (t) => {
  const data = await fixture(t)
  const group = registrations.hooks.PreToolUse.findIndex((item) =>
    item.hooks.some((descriptor) => descriptor.hook === 'check_solo_workflow.sh'))
  assert.ok(group >= 0)
  const target = await realpath(data.target)
  const transcript = resolve(target, 'solo-transcript.jsonl')
  await writeFile(transcript, `${JSON.stringify({ type: 'user', message: { role: 'user', content: '繼續' } })}\n`, { mode: 0o600 })
  const run = (command, hookPath = null) => directGroupRun(data, {
    event: 'PreToolUse', group, payload: bashPayload(command, { cwd: target, transcript, session: 'g4-solo' }), hookPath,
  })
  const control = run('git push origin main')
  assert.equal(control.status, 2, control.stderr)
  assert.match(control.stderr, /R2 BLOCKER/, 'control: with python3 the gate itself blocks a direct push')

  const noPython = await toolBinWithout(t, ['python3'])
  const push = run('git push origin main', noPython)
  assert.equal(push.status, 2, `the gate cannot judge a push without python3, so the push stays blocked\n${push.stderr}`)
  assert.match(push.stderr, /治理閘缺工具/)
  assert.match(push.stderr, /python3/)
  for (const command of ['ls -la', 'git status', 'brew install python3', 'npm test']) {
    const passed = run(command, noPython)
    assert.equal(passed.status, 0, `${command}: outside the gate's scope (or a read / the install) must pass\n${passed.stderr}`)
    assert.doesNotMatch(passed.stderr, /治理閘缺工具/)
  }
  assert.match(contextOf(run('git status', noPython)), /治理檢查降級/, 'a git read that did reach python3 is reported, not hidden')
})

test('G4 複核二: telemetry is a side channel — with telemetry on and python3 missing the approval gate still judges', async (t) => {
  const { data, group, engineering, ui } = await approvalGateFixture(t)
  const noPython = await toolBinWithout(t, ['python3'])
  const env = { GOVERNANCE_READ_ONLY: '0', GOVERNANCE_TELEMETRY_OPT_IN: '1' }
  const approved = directGroupRun(data, { event: 'PreToolUse', group, payload: engineering, hookPath: noPython, env })
  assert.equal(approved.status, 0, `a failed telemetry write must not make the gate look blind\n${approved.stderr}`)
  assert.doesNotMatch(`${approved.stdout}${approved.stderr}`, /治理閘缺工具|治理檢查降級/)
  const blocked = directGroupRun(data, { event: 'PreToolUse', group, payload: ui, hookPath: noPython, env })
  assert.equal(blocked.status, 2, blocked.stderr)
  assert.match(blocked.stderr, /BLOCKER: Pre-action gate/, 'blocked by the gate itself')
  assert.doesNotMatch(blocked.stderr, /治理閘缺工具/)
})

// ── F3(2026-11-26,gate-census C 組判定):副本改根、scratch 早退、not-registered 通知、遙測群早退 ──
// 每一題都是兩面:該跑的真的跑到(會擋的閘真的擋),該早退的真的沒派工(哨兵檔不存在)。
async function siblingFixture(t) {
  const data = await fixture(t)
  const target = await realpath(data.target)
  await mkdir(resolve(target, 'docs'), { recursive: true })
  await writeFile(resolve(target, 'docs/note.md'), 'release note draft\n')
  git(target, 'add', '-A')
  commitFixture(target, 'fixture root')
  const parent = await mkdtemp(resolve(tmpdir(), 'governance-plugin-sibling-'))
  t.after(() => rm(parent, { recursive: true, force: true }))
  const sibling = resolve(await realpath(parent), 'copy')
  const cloned = spawnSync('git', ['clone', '-q', target, sibling], { encoding: 'utf8' })
  assert.equal(cloned.status, 0, cloned.stderr)
  const foreign = resolve(await realpath(parent), 'foreign')
  await mkdir(resolve(foreign, 'docs'), { recursive: true })
  await writeFile(resolve(foreign, 'docs/note.md'), 'release note draft\n')
  initFixtureRepo(foreign)
  git(foreign, 'add', '-A')
  commitFixture(foreign, 'unrelated history')
  const scratch = await realpath(data.outside)
  return { data, target, sibling, foreign, scratch }
}

const noteEdit = (filePath, session = 'f3-sibling') => ({
  hook_event_name: 'PreToolUse',
  tool_name: 'Edit',
  tool_input: { file_path: filePath, old_string: 'release note draft', new_string: 'release note final' },
  session_id: session,
})

test('F3: a write in another git checkout of the same project runs the batch with that checkout as the project root', async (t) => {
  const { data, target, sibling, foreign, scratch } = await siblingFixture(t)
  const group = registrations.hooks.PreToolUse.findIndex((item) =>
    item.hooks.some((descriptor) => descriptor.hook === 'check_main_branch_workbench.sh'))
  assert.ok(group >= 0)
  const run = (filePath, env = {}) => directGroupRun(data, { event: 'PreToolUse', group, payload: noteEdit(filePath), env })
  const targetBranch = spawnSync('git', ['-C', target, 'branch', '--show-current'], { encoding: 'utf8' }).stdout.trim()
  assert.ok(['main', 'master'].includes(targetBranch), `fixture target must sit on main/master, got ${targetBranch}`)

  // 副本也在主分支:主分支閘必須在副本裡擋 —— 證明整批真的派工了(改前:整批放行、只送「沒有執行」通知)
  const onMain = run(resolve(sibling, 'docs/note.md'))
  assert.equal(onMain.status, 2, `${onMain.stdout}\n${onMain.stderr}`)
  assert.match(onMain.stderr, /PROTECTED-MAIN WORKBENCH BLOCKER/)
  assert.doesNotMatch(onMain.stdout, /整批沒有執行/)

  // 副本切到工作分支、session 專案仍在主分支:放行 —— 證明判定用的是副本的根目錄,不是 session 那一份
  git(sibling, 'switch', '-q', '-c', 'pkg/f3-fixture')
  const onBranch = run(resolve(sibling, 'docs/note.md'))
  assert.equal(onBranch.status, 0, `${onBranch.stdout}\n${onBranch.stderr}`)
  assert.doesNotMatch(`${onBranch.stdout}${onBranch.stderr}`, /整批沒有執行|escapes repository root/)

  // 同一份副本、strict lane:照舊拒絕改到 repo 外(改根只在一般模式)
  const strict = run(resolve(sibling, 'docs/note.md'), { GOVERNANCE_HOOK_STRICT: '1' })
  assert.equal(strict.status, 70, strict.stderr)
  assert.match(strict.stderr, /changed path escapes repository root/)

  // 根 commit 不同的別的 repo:不改根,照舊送模型看得到的「整批沒有執行」通知
  const foreignRun = run(resolve(foreign, 'docs/note.md'))
  assert.equal(foreignRun.status, 0, foreignRun.stderr)
  assert.match(contextOf(foreignRun), /整批沒有執行/)
  assert.match(foreignRun.stderr, /escapes repository root/)

  // 不在任何 git 工作樹的 scratch 筆記:沒有東西要檢查,靜默結束(沒有通知、沒有警告)
  const scratchRun = run(resolve(scratch, 'notes/today.md'))
  assert.equal(scratchRun.status, 0, scratchRun.stderr)
  assert.equal(scratchRun.stdout, '')
  assert.equal(scratchRun.stderr, '')
})

test('F3: conversation-evidence gates keep their old coverage in a sibling checkout, announced once; the session project still blocks', async (t) => {
  const { data, target, sibling } = await siblingFixture(t)
  git(sibling, 'switch', '-q', '-c', 'pkg/f3-approval')
  const group = registrations.hooks.PreToolUse.findIndex((item) =>
    item.hooks.some((descriptor) => descriptor.hook === 'check_substantive_edit_approval_preflight.sh'))
  assert.ok(group >= 0)
  const transcript = resolve(target, 'neutral-transcript.jsonl')
  await writeFile(transcript, `${JSON.stringify({ type: 'user', message: { role: 'user', content: '繼續' } })}\n`, { mode: 0o600 })
  const governedEdit = (root, session) => ({
    hook_event_name: 'PreToolUse',
    tool_name: 'Edit',
    tool_input: { file_path: resolve(root, 'apps/demo/src/Bad.tsx'), old_string: 'const unsafe: any = 1', new_string: 'const unsafe = <div className="bg-red-500 p-4" />' },
    transcript_path: transcript,
    session_id: session,
  })
  const env = { GOVERNANCE_READ_ONLY: '0' }
  // 對照組:同一個改動在 session 專案裡 → 核准閘照常擋(判準沒放寬)
  const inProject = directGroupRun(data, { event: 'PreToolUse', group, payload: governedEdit(target, 'f3-approval'), env })
  assert.equal(inProject.status, 2, inProject.stderr)
  assert.match(inProject.stderr, /BLOCKER: Pre-action gate/)
  // 副本:不派工(與改前相同),但第一次一定告訴模型,之後同一 session 靜默
  const first = directGroupRun(data, { event: 'PreToolUse', group, payload: governedEdit(sibling, 'f3-approval'), env })
  assert.equal(first.status, 0, first.stderr)
  assert.match(contextOf(first), /check_substantive_edit_approval_preflight\.sh/)
  assert.match(contextOf(first), /同一 session 只通知一次/)
  const second = directGroupRun(data, { event: 'PreToolUse', group, payload: governedEdit(sibling, 'f3-approval'), env })
  assert.equal(second.status, 0, second.stderr)
  assert.equal(second.stdout, '')
})

test('F3: an event/group the working tree does not register is announced to the model once per session', async (t) => {
  const { data } = await siblingFixture(t)
  const missingGroup = registrations.hooks.PreToolUse.length
  const payload = (session) => ({ ...noteEdit(resolve(data.target, 'docs/note.md'), session) })
  const env = { GOVERNANCE_READ_ONLY: '0' }
  const first = directGroupRun(data, { event: 'PreToolUse', group: missingGroup, payload: payload('f3-a'), env })
  assert.equal(first.status, 0, first.stderr)
  assert.match(contextOf(first), /is not registered/)
  assert.match(contextOf(first), /重開 session/)
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const repeat = directGroupRun(data, { event: 'PreToolUse', group: missingGroup, payload: payload('f3-a'), env })
    assert.equal(repeat.status, 0, repeat.stderr)
    assert.equal(repeat.stdout, '', 'same session + same group: announced once, then stderr only')
    assert.match(repeat.stderr, /is not registered/)
  }
  const otherSession = directGroupRun(data, { event: 'PreToolUse', group: missingGroup, payload: payload('f3-b'), env })
  assert.match(contextOf(otherSession), /is not registered/, 'another session is told again')
  // 唯讀(CI replay / hooks:test)記不下來 → 每次都講,寧可重複不可漏
  const readOnly = directGroupRun(data, { event: 'PreToolUse', group: missingGroup, payload: payload('f3-a'), env: { GOVERNANCE_READ_ONLY: '1' } })
  assert.match(contextOf(readOnly), /is not registered/)
})

// B2(2026-11-26):群組照穩定 id 找,不照序號。兩面:序號指向別群、id 指向主分支閘 → 照 id 派工(主分支閘擋);
// id 對不上任何群(群組內容變了)→ 不派工、告訴模型「沒登記」—— 而同一個序號不帶 id 會照舊派工(舊設定的退路)。
// 現況(0.1.0-beta.152 起,PROVIDER_HOOK_GROUP_ID_IN_VIEWS = true):產生的派工命令每條都帶 id,照 id 派工是正式路徑
// (上面每一則用產生的 plugin 指令跑的測試都帶 id);不帶 id 照序號只剩舊設定的相容退路。正式路徑與退路在這裡都驗。
test('F3 B2: the stable group id, not the position, selects the dispatched group', async (t) => {
  const { data, target } = await siblingFixture(t)
  const groups = registrations.hooks.PreToolUse
  const mainGate = groups.findIndex((item) => item.hooks.some((descriptor) => descriptor.hook === 'check_main_branch_workbench.sh'))
  const other = groups.findIndex((item, index) => index !== mainGate
    && item.hooks.every((descriptor) => descriptor.hook !== 'check_main_branch_workbench.sh')
    && new RegExp(`^(?:${item.matcher})$`).test('Edit'))
  assert.ok(mainGate >= 0 && other >= 0)
  // 正式路徑:產生的 plugin 檢視替主分支閘那一群帶的,就是這一群算出的 id
  assert.equal(PROVIDER_HOOK_GROUP_ID_IN_VIEWS, true)
  assert.equal(
    argumentValue(handlerForGroup({ config: data.view }, 'PreToolUse', mainGate).args || [], '--group-id'),
    providerHookGroupId('PreToolUse', groups[mainGate]),
  )
  const env = { GOVERNANCE_READ_ONLY: '0' }
  const payload = (session) => noteEdit(resolve(target, 'docs/note.md'), session)
  const mainGateId = providerHookGroupId('PreToolUse', groups[mainGate])
  // 對照組:序號指向別群、不帶 id → 跑那一群,主分支閘沒跑(這就是舊設定錯位時的靜默派錯)
  const byPosition = directGroupRun(data, { event: 'PreToolUse', group: other, payload: payload('b2-a'), env })
  assert.doesNotMatch(byPosition.stderr, /PROTECTED-MAIN WORKBENCH BLOCKER/)
  // 同一個錯的序號、帶主分支閘那一群的 id → 照 id 派工,主分支閘擋
  const byId = directGroupRun(data, { event: 'PreToolUse', group: other, groupId: mainGateId, payload: payload('b2-b'), env })
  assert.equal(byId.status, 2, `${byId.stdout}\n${byId.stderr}`)
  assert.match(byId.stderr, /PROTECTED-MAIN WORKBENCH BLOCKER/)
  // 過期 id(這一群改內容前算的)→ 對不上任何一群 → 不派工、模型看得到「沒登記」;
  // 同一個序號不帶 id 時照舊擋(證明差別只在 id)
  const staleId = providerHookGroupId('PreToolUse', {
    ...groups[mainGate],
    hooks: [...groups[mainGate].hooks, { kind: 'hook', hook: 'retired_before_this_version.sh' }],
  })
  assert.notEqual(staleId, mainGateId)
  const unknownId = directGroupRun(data, { event: 'PreToolUse', group: mainGate, groupId: staleId, payload: payload('b2-c'), env })
  assert.equal(unknownId.status, 0, unknownId.stderr)
  assert.match(contextOf(unknownId), /is not registered/)
  assert.doesNotMatch(unknownId.stderr, /PROTECTED-MAIN WORKBENCH BLOCKER/)
  const legacy = directGroupRun(data, { event: 'PreToolUse', group: mainGate, payload: payload('b2-d'), env })
  assert.equal(legacy.status, 2, legacy.stderr)
  assert.match(legacy.stderr, /PROTECTED-MAIN WORKBENCH BLOCKER/)
})

test('F3: a telemetry-only group is not dispatched while telemetry is off, and is dispatched when it is on', async (t) => {
  const data = await fixture(t)
  const group = registrations.hooks.PostToolUse.findIndex((item) =>
    item.hooks.some((descriptor) => descriptor.hook === 'log_governance_fires.sh'))
  assert.ok(group >= 0)
  assert.ok(registrations.hooks.PostToolUse[group].hooks.every((descriptor) => descriptor.activation === 'telemetry-opt-in'))
  // 語意閘:activation 只准標在 outputMode diagnostic 上 —— 標在會擋的閘上,遙測一關那道閘就沒了
  const misused = structuredClone(registrations)
  const gate = misused.hooks.PreToolUse.flatMap((item) => item.hooks).find((descriptor) => descriptor.outputMode === 'blocking')
  gate.activation = 'telemetry-opt-in'
  assert.throws(() => validateHookRegistrationSemantics(misused), /allowed only with outputMode diagnostic/)
  assert.doesNotThrow(() => validateHookRegistrationSemantics(structuredClone(registrations)))
  const sentinel = resolve(data.outside, 'telemetry-hook-ran')
  await writeFile(
    resolve(data.plugin, 'packages/design-system/ds-canonical/hooks/log_governance_fires.sh'),
    `#!/bin/bash\ncat >/dev/null\nprintf ran > '${sentinel}'\n`,
  )
  const payload = {
    hook_event_name: 'PostToolUse',
    tool_name: 'Write',
    tool_input: { file_path: resolve(await realpath(data.target), 'CLAUDE.md'), content: '# changed\n' },
  }
  const off = directGroupRun(data, { event: 'PostToolUse', group, payload, env: { GOVERNANCE_READ_ONLY: '0' } })
  assert.equal(off.status, 0, off.stderr)
  assert.equal(off.stdout, '')
  await assert.rejects(stat(sentinel), 'telemetry off: the group must not be dispatched at all')
  const on = directGroupRun(data, { event: 'PostToolUse', group, payload, env: { GOVERNANCE_READ_ONLY: '0', GOVERNANCE_TELEMETRY_OPT_IN: '1' } })
  assert.equal(on.status, 0, on.stderr)
  assert.equal(await readFile(sentinel, 'utf8'), 'ran', 'telemetry on: the same group is dispatched (control)')
})

// ── BL-457(2026-12-12):session 換到同一專案的另一份 checkout 後,提示(CLAUDE_PROJECT_DIR)仍指舊資料夾 ──
// 設定檔的派工指令從目前資料夾往上找專案根,執行的入口與 hook 是新 cwd 那份;改前專案根取提示 → 兩件事分屬兩份 checkout:
//   (a) stop_repository_text_checks.sh 去舊資料夾找 scripts/gates/static/audit-content-quality.mjs → Cannot find module、整支沒跑;
//   (b) record_release_consent.sh 讀舊資料夾的分支(main)、收據卻由新資料夾的 release-orchestrator 寫 → BL-455 第二例
//       「recordedOnBranch 記成 main,實際分支是 pkg/b162」。
// 兩個觀測都用替身腳本(只放在「正在執行」那一份;舊副本是 --no-checkout 的 clone,一個檔都沒有)。
const MOVED_BRANCH = 'pkg/bl457-fixture'
const NOOP_HOOK = '#!/bin/bash\ncat >/dev/null\nexit 0\n'

async function writeRootStubs(root, marker) {
  await mkdir(resolve(root, 'scripts/gates/static'), { recursive: true })
  await mkdir(resolve(root, 'scripts/tools'), { recursive: true })
  // 內容品質替身印一行 [P1](hook 只在有 [P0]/[P1]/⚠️ 時出聲),帶上自己是哪一份
  await writeFile(resolve(root, 'scripts/gates/static/audit-content-quality.mjs'), `console.log('[P1] ${marker}-CONTENT-QUALITY-RAN')\n`)
  await writeFile(resolve(root, 'scripts/tools/extract-canonical-rules.mjs'), '\n')
  // 發版同意的落地替身:記下 hook 傳來的參數與自己的 cwd;main 照真的 orchestrator 回待綁定,其餘回已記錄
  await writeFile(resolve(root, 'scripts/tools/release-orchestrator.mjs'), `import { appendFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const args = process.argv.slice(2)
const branch = args[args.indexOf('--branch') + 1]
appendFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'consent-calls.jsonl'), JSON.stringify({ args, cwd: process.cwd() }) + '\\n')
console.log(branch === 'main' ? 'RELEASE_CONSENT_PENDING' : 'RELEASE_CONSENT_RECORDED')
`)
}

async function movedCheckoutFixture(t) {
  const data = await fixture(t)
  const running = await realpath(data.plugin)
  const hooksDir = resolve(running, 'packages/design-system/ds-canonical/hooks')
  const stopGroup = registrations.hooks.Stop.findIndex((item) =>
    item.hooks.some((descriptor) => descriptor.hook === 'stop_repository_text_checks.sh'))
  const promptGroup = registrations.hooks.UserPromptSubmit.findIndex((item) =>
    item.hooks.some((descriptor) => descriptor.hook === 'record_release_consent.sh'))
  assert.ok(stopGroup >= 0 && promptGroup >= 0, 'both observed hooks must be registered')
  // 同群其他 hook 換成不出聲的替身:只觀測那兩支
  for (const [event, group, keep] of [['Stop', stopGroup, 'stop_repository_text_checks.sh'], ['UserPromptSubmit', promptGroup, 'record_release_consent.sh']]) {
    for (const descriptor of registrations.hooks[event][group].hooks) {
      if (descriptor.hook !== keep) await writeFile(resolve(hooksDir, descriptor.hook), NOOP_HOOK)
    }
  }
  await writeRootStubs(running, 'RUNNING')
  git(running, 'symbolic-ref', 'HEAD', 'refs/heads/main')
  git(running, 'add', '-A')
  commitFixture(running, 'fixture root')
  const parent = await realpath(await mkdtemp(resolve(tmpdir(), 'governance-moved-checkout-')))
  t.after(() => rm(parent, { recursive: true, force: true }))
  // 舊資料夾:同一個專案(同一組根 commit)、停在 main、沒有任何檔(--no-checkout)
  const old = resolve(parent, 'old')
  const cloned = spawnSync('git', ['clone', '-q', '--no-checkout', '--shared', running, old], { encoding: 'utf8' })
  assert.equal(cloned.status, 0, cloned.stderr)
  git(running, 'switch', '-q', '-c', MOVED_BRANCH)
  const transcript = resolve(await realpath(data.outside), 'transcript.jsonl')
  await writeFile(transcript, `${JSON.stringify({ type: 'user', message: { role: 'user', content: '發版' } })}\n`, { mode: 0o600 })
  return { data, running, old, stopGroup, promptGroup, transcript }
}

const outputText = (result) => `${result.stdout}\n${result.stderr}`
const consentCalls = async (root) => {
  try {
    return (await readFile(resolve(root, 'scripts/tools/consent-calls.jsonl'), 'utf8')).trim().split('\n').filter(Boolean).map((line) => JSON.parse(line))
  } catch (error) {
    if (error?.code === 'ENOENT') return []
    throw error
  }
}

test('BL-457: a project-root hint at another checkout of the same project yields to the running checkout, announced once', async (t) => {
  const { data, old, stopGroup, transcript } = await movedCheckoutFixture(t)
  const env = { CLAUDE_PROJECT_DIR: old }
  const stopPayload = { hook_event_name: 'Stop', stop_hook_active: false, transcript_path: transcript, session_id: 'bl457' }

  // (a) 6 支 $PROJECT_DIR/scripts/… 那一族的代表:跑到的是執行中這一份的程式(改前:舊資料夾 Cannot find module)
  const stop = directGroupRun(data, { event: 'Stop', group: stopGroup, payload: stopPayload, env, targetRole: null })
  assert.equal(stop.status, 0, outputText(stop))
  assert.match(outputText(stop), /RUNNING-CONTENT-QUALITY-RAN/, 'the running checkout\'s script must run')
  assert.doesNotMatch(outputText(stop), /execution failed|Cannot find module/)
  assert.match(outputText(stop), /專案根提示[\s\S]*BL-457/, 'the switch must be announced to the model')
  assert.match(stop.stderr, /project root hint .* is another checkout of this project/)

  // 同一 session 只通知一次(記得下來時):第二次不再說
  const writable = directGroupRun(data, { event: 'Stop', group: stopGroup, payload: { ...stopPayload, session_id: 'bl457-once' }, env: { ...env, GOVERNANCE_READ_ONLY: '0' }, targetRole: null })
  assert.match(outputText(writable), /專案根提示/)
  const again = directGroupRun(data, { event: 'Stop', group: stopGroup, payload: { ...stopPayload, session_id: 'bl457-once' }, env: { ...env, GOVERNANCE_READ_ONLY: '0' }, targetRole: null })
  assert.match(outputText(again), /RUNNING-CONTENT-QUALITY-RAN/)
  assert.doesNotMatch(again.stdout, /專案根提示/, 'same session: announced once')
})

test('BL-457 / BL-455 第二例: the release-consent hook hands the running checkout\'s branch to the receipt writer in that same checkout', async (t) => {
  const { data, running, old, promptGroup, transcript } = await movedCheckoutFixture(t)
  const env = { CLAUDE_PROJECT_DIR: old }
  // 分支與落地在同一份 —— hook 傳給落地的分支 = 執行中這一份的分支,落地在這一份裡執行(改前:--branch main、待綁定)
  const prompt = directGroupRun(data, {
    event: 'UserPromptSubmit',
    group: promptGroup,
    payload: { hook_event_name: 'UserPromptSubmit', prompt: '發版', transcript_path: transcript, session_id: 'bl457' },
    env,
    targetRole: null,
  })
  assert.equal(prompt.status, 0, outputText(prompt))
  const calls = await consentCalls(running)
  assert.equal(calls.length, 1, outputText(prompt))
  assert.equal(calls[0].args[calls[0].args.indexOf('--branch') + 1], MOVED_BRANCH,
    'the branch handed to the receipt writer must be the running checkout\'s branch, not the stale hint\'s main')
  assert.equal(await realpath(calls[0].cwd), running)
  assert.match(outputText(prompt), /已記錄發版同意/)
  assert.doesNotMatch(outputText(prompt), /待綁定/)
})

test('BL-457: a hint at a consumer project keeps it as the root — plugin-cache transport, a non-checkout runner, or another project', async (t) => {
  const { data, running, stopGroup } = await movedCheckoutFixture(t)
  const consumer = await realpath(data.target)
  await writeRootStubs(consumer, 'CONSUMER')
  git(consumer, 'add', '-A')
  commitFixture(consumer, 'consumer history')
  const transcript = resolve(await realpath(data.outside), 'transcript.jsonl')
  const payload = { hook_event_name: 'Stop', stop_hook_active: false, transcript_path: transcript, session_id: 'bl457-consumer' }
  const env = { CLAUDE_PROJECT_DIR: consumer }
  const expectConsumerRoot = (result, label) => {
    assert.equal(result.status, 0, `${label}\n${outputText(result)}`)
    assert.match(outputText(result), /CONSUMER-CONTENT-QUALITY-RAN/, `${label}: the consumer project stays the root`)
    assert.doesNotMatch(outputText(result), /RUNNING-CONTENT-QUALITY-RAN|專案根提示/, `${label}: no switch`)
  }
  // 1. marketplace 外掛派工(--target-role):入口在外掛快取、專案是消費者
  expectConsumerRoot(directGroupRun(data, { event: 'Stop', group: stopGroup, payload, env }), 'plugin transport')
  // 2. 照設定檔派工、但入口與消費者是不同專案(根 commit 不同)
  expectConsumerRoot(directGroupRun(data, { event: 'Stop', group: stopGroup, payload, env, targetRole: null }), 'another project')
  // 3. 入口不在 checkout 最上層(外掛快取這類非 checkout)
  const { rename } = await import('node:fs/promises')
  await rename(resolve(running, '.git'), resolve(running, '.git-off'))
  t.after(() => rename(resolve(running, '.git-off'), resolve(running, '.git')).catch(() => {}))
  expectConsumerRoot(directGroupRun(data, { event: 'Stop', group: stopGroup, payload, env, targetRole: null }), 'non-checkout runner')
})
