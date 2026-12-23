#!/usr/bin/env node
// audit-coverage-matrix.mjs 的配對 meta-test。2026-11-20 起由 ci.yml verify-static「Focused governance and release SSOT checks」直呼(knowledge-prune WP-21),
// 原本只在夜間 harness 跑;主判定(--check)本來就在同一步經 governance-build-graph --check → generate-governance-metadata.mjs 跑。
//
// @gate-contract
//   保證: audit-coverage-matrix.mjs 該綠時綠、該紅時紅 —— 先驗 lib/audit-coverage-classification.mjs 的 validateAuditCoverageEntry
//         判定表(合格那一列放行;tier 打錯、mechanism 空白、多出欄位都丟例外);其餘全在 mkdtemp 夾具裡(91 維的 SKILL.md 表、deterministic plan、registrations、
//         被引用的 hook 都放進去):夾具 baseline 與每次還原後必須 exit 0;被引用的 hook 刪掉只剩註解提到、hook 在磁碟上卻沒登記、
//         hook 的 outputMode 與規則表宣稱的擋 / 提醒不符(兩種)、dispatcher 不再 source 它的 lib helper、plan 不見 / 少一維、
//         SKILL.md 維度少一個 / 重複一個、audit-prompts.md 標題標錯級 / 標了不存在的項目 / 檔不見,都必須 exit 1 且訊息點名;
//         auditCoverageTextProblems 對原文的判定(同一項寫兩次、檔頭少一級說明)直接用字串驗兩面;正式 CLI 帶 --root 必須 exit 2(不留夾具後門);
//         說「由 PR CI 重播列出」的維度,引的 hook 都要登記在 hookCiCopies、指到重播那一支;派工合約(dispatch-audit-dims.mjs 的
//         antiSampleContract)原樣貼進派工 prompt 不會被 check_audit_sample_escape.sh 擋,多一句縮小範圍的話就擋
//   紅: 任一斷言不成立 → node:assert 丟例外,exit 非 0
//   綠: 都照預期時 exit 0 並印出 ✅;不寫入受驗的工作樹(cwd 是夾具),夾具在 finally 刪掉,不讀時間,重複跑結果相同
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { auditCoverageTextProblems, validateAuditCoverageEntry } from '../../lib/audit-coverage-classification.mjs'

const ROOT = resolve(import.meta.dirname, '../../..')
const CHECKER = resolve(import.meta.dirname, '../../tools/audit-coverage-matrix.mjs')
const CANONICAL_ARTIFACT = join(ROOT, 'generated/governance/audit-coverage-matrix.json')
const CANONICAL_PLAN = join(ROOT, 'scripts/data/deep-audit-deterministic-plan.json')
const CANONICAL_REGISTRATIONS = join(ROOT, 'packages/design-system/ds-canonical/hooks/registrations.json')
const CANONICAL_HOOKS = join(ROOT, 'packages/design-system/ds-canonical/hooks')
const fixture = mkdtempSync(join(tmpdir(), 'audit-coverage-matrix-meta-'))

assert.equal(validateAuditCoverageEntry({ tier: 'CI-ENFORCED', mechanism: 'fixture external readback' }, { dim: 1 }), true)
assert.throws(() => validateAuditCoverageEntry({ tier: 'TYPO', mechanism: 'looks classified' }, { dim: 1 }), /unsupported tier/)
assert.throws(() => validateAuditCoverageEntry({ tier: 'DETERMINISTIC', mechanism: '   ' }, { dim: 1 }), /empty mechanism/)
assert.throws(() => validateAuditCoverageEntry({ tier: 'DETERMINISTIC', mechanism: 'fixture', unreviewed: true }, { dim: 1 }), /keys must be exactly/)

// 原文判定:用真的 matrix 原始碼與真的產出,弄壞一處就要點名那一項
const matrixSource = readFileSync(CHECKER, 'utf8')
const coverage = JSON.parse(readFileSync(CANONICAL_ARTIFACT, 'utf8')).coverage_by_dim
const textProblems = (overrides) => auditCoverageTextProblems({ matrixSource, rubric: '', coverage, ...overrides })
assert.deepEqual(textProblems(), [])
assert.deepEqual(textProblems({ rubric: '## 55. 語意對照(PURE-JUDGMENT,補)\n## 56. 沒標級的標題\n內文提到 (DETERMINISTIC) 不算\n' }), [])
assert.deepEqual(textProblems({ rubric: '## 55. 語意對照(HOOK-ENFORCED,補)\n' }), ['audit-prompts.md labels dimension 55 HOOK-ENFORCED, the matrix says PURE-JUDGMENT'])
const dim45 = matrixSource.match(/^ {2}45: \{ tier: .*\n/m)[0]
assert.deepEqual(textProblems({ matrixSource: matrixSource.replace(dim45, dim45 + dim45) }), ['dimension 45 is classified more than once'])
assert.deepEqual(textProblems({ matrixSource: matrixSource.replace(dim45, '') }), ['dimension 45 has no readable row in the matrix source'])
assert.deepEqual(textProblems({ matrixSource: matrixSource.replaceAll('- CI-ENFORCED:', '- CI:') }), ['the matrix header does not define CI-ENFORCED'])

// 說「由 PR CI 重播列出」的維度:引的每一支 hook 都要真的由那一支重播(正本 failure-class-registry.json hookCiCopies)
const REPLAYER = 'scripts/gates/static/hook-ci-replay-invariant.mjs'
const replayGaps = (hookCiCopies) => Object.entries(coverage).filter(([, entry]) => entry.mechanism.includes(REPLAYER)).flatMap(([dim, entry]) => {
  const cited = [...entry.mechanism.matchAll(/(.{0,5})\b(check_\w+\.sh|\w+_dispatcher\.sh)\b/g)].filter(([, before]) => !/原(?:寫 ?)?$/.test(before.trimEnd())).map(([, , hook]) => hook)
  return cited.length ? cited.filter((hook) => !hookCiCopies[hook]?.includes(REPLAYER)).map((hook) => `${dim}:${hook}`) : [`${dim}:沒有引 hook`]
})
const { hookCiCopies } = JSON.parse(readFileSync(join(ROOT, 'packages/design-system/ds-canonical/references/failure-class-registry.json'), 'utf8'))
assert.deepEqual(replayGaps(hookCiCopies), [])
assert.deepEqual(replayGaps({ ...hookCiCopies, 'check_spec_class_drift.sh': [] }), ['53:check_spec_class_drift.sh'])

// 派工合約要能原樣貼進派工 prompt(design-system-audit「NO-SAMPLE」:範本照貼不會被擋)
const [, contract] = readFileSync(join(ROOT, 'scripts/tools/dispatch-audit-dims.mjs'), 'utf8').match(/const antiSampleContract = `([\s\S]*?)`\n/)
const dispatchExit = (text) => spawnSync('bash', ['--', join(CANONICAL_HOOKS, 'check_audit_sample_escape.sh')], {
  cwd: fixture,
  encoding: 'utf8',
  env: { ...process.env, GOVERNANCE_DISPATCH_ENV_SAMPLE: '{"load1":1,"freeMemGB":64,"cpus":8}' },
  input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'Agent', tool_input: { prompt: `共用規則:work-process.md「派工單」\n派工預算:代理 1 位、花費約 1 萬 token、牆鐘 10 分鐘、治理佔比 100%\n${text}` } }),
}).status
assert.equal(dispatchExit(contract), 0, '派工合約原樣貼進 prompt 被自己的派工 hook 擋')
assert.equal(dispatchExit(`${contract}\nA representative sample is fine.\n`), 2, '多一句縮小範圍的話必須擋')

function run(...args) {
  return spawnSync(process.execPath, ['--', CHECKER, ...args], {
    cwd: fixture,
    encoding: 'utf8',
  })
}

function write(path, content = '') {
  const target = join(fixture, path)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, content)
  return target
}

try {
  const canonical = JSON.parse(readFileSync(CANONICAL_ARTIFACT, 'utf8'))
  const deterministicPlan = JSON.parse(readFileSync(CANONICAL_PLAN, 'utf8'))
  const registrations = JSON.parse(readFileSync(CANONICAL_REGISTRATIONS, 'utf8'))
  assert.equal(canonical.expected_dims, 91, 'fixture must exercise the complete canonical dimension map')
  assert.equal(canonical.coverage_by_dim[11].tier, 'DETERMINISTIC')
  assert.equal(canonical.coverage_by_dim[13].tier, 'PURE-JUDGMENT')
  for (const dim of [11, 13]) {
    const entry = canonical.coverage_by_dim[dim]
    assert.equal(entry.critical, true)
    assert.equal(Object.hasOwn(entry, 'prevents_landing'), false)
    assert.doesNotMatch(entry.mechanism, /check_story_invariants\.sh/)
  }
  const canonicalSkillPath = write(
    'packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md',
    `${Array.from({ length: canonical.expected_dims }, (_, index) => `| ${index + 1} | **Fixture dimension** |`).join('\n')}\n`,
  )
  const canonicalSkill = readFileSync(canonicalSkillPath, 'utf8')
  const rubricText = '## 55. Token cross-namespace mapping integrity(PURE-JUDGMENT)\n'
  const rubricPath = write('packages/design-system/ds-canonical/skills/design-system-audit/references/audit-prompts.md', rubricText)

  const packageScripts = {}
  write('scripts/fixture-command.mjs', 'process.exit(0)\n')
  for (const command of deterministicPlan.commands) {
    if (command.argv[0] === 'node') write(command.argv[1], 'process.exit(0)\n')
    if (command.argv[0] === 'npm') packageScripts[command.argv[3]] = 'node scripts/fixture-command.mjs'
  }
  write('package.json', `${JSON.stringify({ private: true, scripts: packageScripts }, null, 2)}\n`)
  const planPath = write('scripts/data/deep-audit-deterministic-plan.json', `${JSON.stringify(deterministicPlan, null, 2)}\n`)
  const registrationsPath = write(
    'packages/design-system/ds-canonical/hooks/registrations.json',
    `${JSON.stringify(registrations, null, 2)}\n`,
  )

  for (const entry of Object.values(canonical.coverage_by_dim)) {
    for (const match of entry.mechanism.matchAll(/scripts\/((?:[\w-]+\/)*[\w-]+\.mjs)/g)) {
      write(`scripts/${match[1]}`, '// isolated existence fixture\n')
    }
    if (entry.tier !== 'HOOK-ENFORCED') continue
    for (const match of entry.mechanism.matchAll(/\b([A-Za-z0-9_][A-Za-z0-9_-]*\.sh)\b/g)) {
      const prefix = entry.mechanism.slice(Math.max(0, match.index - 12), match.index)
      if (/(?:原(?:寫|從|名)?|retired)\s*$/i.test(prefix)) continue
      const pathPrefix = entry.mechanism.slice(Math.max(0, match.index - 5), match.index)
      const relative = match[1].startsWith('_') || /lib\/$/.test(pathPrefix) ? `lib/${match[1]}` : match[1]
      const source = join(CANONICAL_HOOKS, relative)
      write(`packages/design-system/ds-canonical/hooks/${relative}`, readFileSync(source))
    }
  }

  const generated = run()
  assert.equal(generated.status, 0, `fixture artifact generation must pass:\n${generated.stderr}`)
  const baseline = run('--check')
  assert.equal(baseline.status, 0, `fixture baseline must pass:\n${baseline.stderr}`)

  const citedHook = 'packages/design-system/ds-canonical/hooks/check_opacity_token_usage.sh'
  const citedHookPath = join(fixture, citedHook)
  const original = readFileSync(citedHookPath)
  try {
    rmSync(citedHookPath)
    write('packages/design-system/ds-canonical/hooks/unrelated.sh', '# check_opacity_token_usage provenance comment only\n')
    const mutated = run('--check')
    assert.equal(mutated.status, 1, 'a comment mentioning a removed active hook must not satisfy the coverage gate')
    assert.match(mutated.stderr, /check_opacity_token_usage\.sh/)
    assert.match(mutated.stderr, /VAPORWARE/)
  } finally {
    writeFileSync(citedHookPath, original)
  }

  const restored = run('--check')
  assert.equal(restored.status, 0, `restored fixture must pass:\n${restored.stderr}`)

  try {
    const unregistered = structuredClone(registrations)
    for (const groups of Object.values(unregistered.hooks)) {
      for (const group of groups) group.hooks = group.hooks.filter(descriptor => descriptor.hook !== 'check_opacity_token_usage.sh')
    }
    writeFileSync(registrationsPath, `${JSON.stringify(unregistered, null, 2)}\n`)
    const strayOwner = run('--check')
    assert.equal(strayOwner.status, 1, 'an on-disk but unregistered hook must not satisfy active ownership')
    assert.match(strayOwner.stderr, /not a registered single-link canonical owner/)
  } finally {
    writeFileSync(registrationsPath, `${JSON.stringify(registrations, null, 2)}\n`)
  }

  // 擋 / 只提醒(2026-10-07,原 TODO queued #9):每個 HOOK-ENFORCED 維度都要有機械產出的 enforcement,
  // 而且宣稱不得超過 registrations outputMode 在 adapter 契約下做得到的事。
  const hookDims = Object.entries(canonical.coverage_by_dim).filter(([, entry]) => entry.tier === 'HOOK-ENFORCED')
  assert.ok(hookDims.length > 0, 'HOOK-ENFORCED 維度推導數必須非零,否則下面全是空斷言')
  for (const [dim, entry] of hookDims) {
    assert.ok(['block', 'warn', 'block-and-warn'].includes(entry.enforcement), `dim ${dim} 缺 enforcement`)
    assert.equal(typeof entry.prevents_landing, 'boolean', `dim ${dim} 缺 prevents_landing`)
    assert.ok(Array.isArray(entry.hook_events) && entry.hook_events.length > 0, `dim ${dim} 缺 hook_events`)
    if (entry.prevents_landing) assert.ok(entry.hook_events.includes('PreToolUse') && entry.enforcement === 'block')
  }
  const enforcementMutations = [
    {
      name: '只擋的 hook 改成可擋可不擋,沒有規則出處就不准算',
      hook: 'check_item_list_gap.sh',
      outputMode: 'governance-context-or-block',
      expect: /HOOK_RULE_ENFORCEMENT 缺這一維的規則出處/,
    },
    {
      name: '規則宣稱會擋,但 hook 被登記成只能提醒 → 宣稱超出 adapter 契約,且規則表變成第二份 SSOT',
      hook: 'check_ds_anchor_preflight.sh',
      outputMode: 'governance-context',
      expect: /outputMode 已決定 warn,HOOK_RULE_ENFORCEMENT 不得再列/,
    },
  ]
  for (const mutation of enforcementMutations) {
    try {
      const mutated = structuredClone(registrations)
      let touched = 0
      for (const groups of Object.values(mutated.hooks)) {
        for (const group of groups) {
          for (const descriptor of group.hooks) {
            if (descriptor.hook === mutation.hook) { descriptor.outputMode = mutation.outputMode; touched += 1 }
          }
        }
      }
      assert.ok(touched > 0, `mutation 必須真的改到 ${mutation.hook}`)
      writeFileSync(registrationsPath, `${JSON.stringify(mutated, null, 2)}\n`)
      const result = run('--check')
      assert.equal(result.status, 1, `${mutation.name}:必須紅`)
      assert.match(result.stderr, mutation.expect, mutation.name)
    } finally {
      writeFileSync(registrationsPath, `${JSON.stringify(registrations, null, 2)}\n`)
    }
  }
  assert.equal(run('--check').status, 0, '還原 registrations 後必須回綠')

  const dispatcherPath = join(fixture, 'packages/design-system/ds-canonical/hooks/post_edit_dispatcher.sh')
  const dispatcherSource = readFileSync(dispatcherPath, 'utf8')
  try {
    const unsourced = dispatcherSource.replace(/^.*\/_token_hygiene\.sh.*\n/m, '')
    assert.notEqual(unsourced, dispatcherSource)
    writeFileSync(dispatcherPath, unsourced)
    const unsourcedHelper = run('--check')
    assert.equal(unsourcedHelper.status, 1, 'an unsourced lib helper must not satisfy a dispatcher enforcement claim')
    assert.match(unsourcedHelper.stderr, /not sourced\/executed by a cited registered dispatcher/)
  } finally {
    writeFileSync(dispatcherPath, dispatcherSource)
  }

  try {
    rmSync(planPath)
    const missingPlan = run('--check')
    assert.equal(missingPlan.status, 1, 'a missing deterministic plan must fail closed')
    assert.match(missingPlan.stderr, /deterministic audit plan invalid/)

    const corruptPlan = structuredClone(deterministicPlan)
    corruptPlan.dimensions.pop()
    writeFileSync(planPath, `${JSON.stringify(corruptPlan, null, 2)}\n`)
    const incompletePlan = run('--check')
    assert.equal(incompletePlan.status, 1, 'an incomplete deterministic plan must fail closed')
    assert.match(incompletePlan.stderr, /matrix\/plan dimensions differ|unreferenced commands/)
  } finally {
    writeFileSync(planPath, `${JSON.stringify(deterministicPlan, null, 2)}\n`)
  }

  try {
    const missingInterior = canonicalSkill.replace(/^\| 45 \|.*\n/m, '')
    assert.notEqual(missingInterior, canonicalSkill)
    writeFileSync(canonicalSkillPath, missingInterior)
    const missingDimension = run('--check')
    assert.equal(missingDimension.status, 1, 'a missing interior canonical dimension must fail closed')
    assert.match(missingDimension.stderr, /canonical dimension IDs must be exactly/)

    const duplicateInterior = canonicalSkill.replace(/^\| 45 \|/m, '| 44 |')
    assert.notEqual(duplicateInterior, canonicalSkill)
    writeFileSync(canonicalSkillPath, duplicateInterior)
    const duplicateDimension = run('--check')
    assert.equal(duplicateDimension.status, 1, 'a duplicate canonical dimension must fail closed')
    assert.match(duplicateDimension.stderr, /canonical dimension IDs must be exactly/)
  } finally {
    writeFileSync(canonicalSkillPath, canonicalSkill)
  }
  assert.equal(run('--check').status, 0, 'restoring the exact canonical dimension sequence must restore PASS')

  for (const [name, mutate, expected] of [
    ['標題標了另一級', () => writeFileSync(rubricPath, rubricText.replace('PURE-JUDGMENT', 'HOOK-ENFORCED')), /audit-prompts\.md labels dimension 55 HOOK-ENFORCED, the matrix says PURE-JUDGMENT/],
    ['標題標了不存在的項目', () => writeFileSync(rubricPath, rubricText.replace('55.', '99.')), /audit-prompts\.md labels dimension 99 PURE-JUDGMENT, the matrix says nothing/],
    ['audit-prompts.md 不見', () => rmSync(rubricPath), /canonical audit dimension inventory invalid:.*audit-prompts\.md/],
  ]) {
    try {
      mutate()
      const result = run('--check')
      assert.equal(result.status, 1, `${name}:必須紅`)
      assert.match(result.stderr, expected, name)
    } finally {
      writeFileSync(rubricPath, rubricText)
    }
  }
  assert.equal(run('--check').status, 0, '還原 audit-prompts.md 後必須回綠')

  const forbiddenFixtureFlag = run('--root', fixture)
  assert.equal(forbiddenFixtureFlag.status, 2, 'production CLI must not expose a fixture-root bypass')
  assert.match(forbiddenFixtureFlag.stderr, /用法/)
} finally {
  rmSync(fixture, { recursive: true, force: true })
}

console.log('✅ audit-coverage paired mutation: registered hook edges + deterministic plan + exact 1..N fail closed')
