#!/usr/bin/env node
// @implements infra/governance/providers/harness-authority-contracts.json#entries.entryId=release-supply-chain 「Release BOM and workflow identity are closed and digest-bound.」
// @implements packages/design-system/ds-canonical/skills/standard-release/SKILL.md#Standard release 「從 protected main 自動發布 immutable exact version」
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  existsSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test, { after } from 'node:test'
import yaml from 'js-yaml'
import {
  runGovernanceAnchorVersionProjection,
  withGovernanceAnchorVersionProjection,
} from '../../infra/governance/lib/governance-anchor-version-projection.mjs'
import { auditRepository, auditWorkflowSources } from '../gates/static/audit-workflow-security.mjs'
import { auditWorkflowValues, readWorkflow, shellCommands } from '../lib/workflow-values.mjs'
import { MODE_IDS, RETIRED_MODE_IDS } from '../lib/registry-install-verification.mjs'
import {
  compareExactSemver,
  parseExactSemver,
} from '../workflow-static-validation.mjs'

const npmrc = 'ignore-scripts=true\nlegacy-peer-deps=true\n'
const trustedPublisher = readFileSync('scripts/tools/release-npm-publish.mjs', 'utf8')
const trustedGithubPublisher = readFileSync('scripts/tools/release-github-release.mjs', 'utf8')
const trustedOrchestrator = readFileSync('scripts/tools/release-orchestrator.mjs', 'utf8')
const base = {
  '.github/workflows/ci.yml': 'on:\n  pull_request:\njobs:\n  test:\n    runs-on: ubuntu-24.04\n    steps:\n      - uses: actions/checkout@aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\n        with:\n          persist-credentials: false\n      - run: npm ci --ignore-scripts\n      - run: npm audit signatures\n      - run: npm audit --audit-level=high\n      - run: npm run --silent test:governance-harnesses\n      - run: |\n          node scripts/gates/browser/composition-fidelity-visual-diff.mjs --selftest\n          node scripts/gates/browser/composition-fidelity-visual-diff.mjs \\\n            --consumer-root=apps/template \\\n            --require-mappings\n',
  '.github/workflows/a11y-and-size.yml': 'on:\n  pull_request:\njobs: {}\n',
  '.github/workflows/visual-regression.yml': 'on:\n  pull_request:\njobs: {}\n',
  '.github/workflows/packaging-canary.yml': 'on:\n  pull_request:\njobs:\n  packaging:\n    runs-on: ubuntu-24.04\n    steps:\n      - run: node scripts/tests/test-fork-governance.mjs\n',
  'template/ds-product-template/.github/workflows/audit.yml': 'on:\n  pull_request:\n    branches: [main]\njobs:\n  audit:\n    name: Verify consumer\n    runs-on: ubuntu-24.04\n    steps:\n      - run: npm ci --ignore-scripts\n      - run: npm run typecheck\n      - run: npm run lint:imports\n      - run: npm run build\n',
}

// BL-230:protected-base 四步驗證從 pull_request_target anchor 搬進 ci.yml 的 verify-authority-candidate(pull_request)。
// 夾具只放規則要的最小形狀;真檔另有一題讀 .github/workflows/ci.yml 驗同一條規則。
const authorityCandidateJob = `  verify-authority-candidate:
    if: github.event_name == 'pull_request'
    runs-on: ubuntu-24.04
    steps:
      - name: Checkout protected base verifier
        uses: actions/checkout@cccccccccccccccccccccccccccccccccccccccc
        with:
          ref: \${{ github.event.pull_request.base.sha }}
          path: trusted
          persist-credentials: false
      - name: Checkout candidate as untrusted data
        uses: actions/checkout@cccccccccccccccccccccccccccccccccccccccc
        with:
          ref: \${{ github.event.pull_request.head.sha }}
          path: candidate
          persist-credentials: false
      - uses: actions/setup-node@dddddddddddddddddddddddddddddddddddddddd
        with:
          node-version-file: trusted/.node-version
      - name: Install trusted dependencies
        working-directory: trusted
        run: npm run --silent setup:dependencies -- --vulnerability-policy=report-protected-base-verifier
      - run: node trusted/scripts/gates/static/verify-privileged-change.mjs
      - run: node trusted/scripts/gates/static/install-candidate-dependencies.mjs --candidate candidate
      - run: |
          node trusted/infra/governance/lib/governance-anchor-version-projection.mjs --trusted-root trusted --candidate-root candidate
          node trusted/scripts/gates/static/audit-workflow-security.mjs --root candidate
`
base['.github/workflows/ci.yml'] += authorityCandidateJob
base['.github/workflows/deploy-storybook.yml'] = `on:
  workflow_run:
    workflows: [CI]
    types: [completed]
jobs:
  build-pages:
    if: github.event.workflow_run.event == 'push' && github.event.workflow_run.head_branch == 'main' && github.event.workflow_run.conclusion == 'success'
    runs-on: ubuntu-24.04
    permissions:
      contents: read
    steps:
      - run: test "$source_sha" = "$main_sha"
      - uses: actions/upload-pages-artifact@aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
  deploy-pages:
    needs: build-pages
    runs-on: ubuntu-24.04
    permissions:
      pages: write
      id-token: write
    environment:
      name: github-pages
    steps:
      - uses: actions/deploy-pages@aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
`

base['.github/workflows/release.yml'] = readFileSync('.github/workflows/release.yml', 'utf8')
base['.github/workflows/mirror-to-published-template.yml'] = readFileSync('.github/workflows/mirror-to-published-template.yml', 'utf8')
base['.github/workflows/release-recover.yml'] = readFileSync('.github/workflows/release-recover.yml', 'utf8')

const audit = (sources, publisher = trustedPublisher, githubPublisher = trustedGithubPublisher, orchestrator = trustedOrchestrator) => auditWorkflowSources(sources, {
  rootNpmrc: npmrc,
  releaseNpmPublisher: publisher,
  releaseGithubPublisher: githubPublisher,
  releaseOrchestrator: orchestrator,
})

const projectionPackages = [
  ['@qijenchen/design-system', 'packages/design-system/package.json'],
  ['@qijenchen/governance', 'packages/governance/package.json'],
  ['@qijenchen/storybook-config', 'packages/storybook-config/package.json'],
]

function projectionSandbox(t) {
  const root = mkdtempSync(join(realpathSync(tmpdir()), 'governance-anchor-version-test-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  return root
}

function writeProjectionRepository(parent, name, versions) {
  const root = join(parent, name)
  for (const [packageName, repoPath] of projectionPackages) {
    const path = join(root, repoPath)
    mkdirSync(dirname(path), { recursive: true })
    const version = typeof versions === 'string' ? versions : versions[packageName]
    writeFileSync(path, `${JSON.stringify({ name: packageName, version }, null, 2)}\n`)
  }
  return root
}

const manifestAt = (root, repoPath) => JSON.parse(readFileSync(join(root, repoPath), 'utf8'))

test('anchor projects only validated generator provenance and always restores protected-base bytes', (t) => {
  const sandbox = projectionSandbox(t)
  const trusted = writeProjectionRepository(sandbox, 'trusted', '0.1.0-beta.103')
  const candidate = writeProjectionRepository(sandbox, 'candidate', '0.1.0-beta.104')
  const trustedGovernancePath = join(trusted, 'packages/governance/package.json')
  const original = readFileSync(trustedGovernancePath)

  const result = withGovernanceAnchorVersionProjection({
    trustedRoot: trusted,
    candidateRoot: candidate,
    execute(plan) {
      assert.equal(plan.trusted.version, '0.1.0-beta.103')
      assert.equal(plan.candidate.version, '0.1.0-beta.104')
      assert.equal(plan.projected, true)
      assert.equal(manifestAt(trusted, 'packages/governance/package.json').version, '0.1.0-beta.104')
      assert.equal(manifestAt(trusted, 'packages/design-system/package.json').version, '0.1.0-beta.103')
      assert.equal(manifestAt(trusted, 'packages/storybook-config/package.json').version, '0.1.0-beta.103')
      return 'verified'
    },
  })
  assert.equal(result, 'verified')
  assert.deepEqual(readFileSync(trustedGovernancePath), original)

  assert.throws(() => withGovernanceAnchorVersionProjection({
    trustedRoot: trusted,
    candidateRoot: candidate,
    execute() {
      throw new Error('expected verifier failure')
    },
  }), /expected verifier failure/)
  assert.deepEqual(readFileSync(trustedGovernancePath), original, 'verifier failure did not restore protected-base bytes')
})

test('anchor CLI executes one fixed protected-base governance command without a shell', (t) => {
  const sandbox = projectionSandbox(t)
  const trusted = writeProjectionRepository(sandbox, 'trusted', '0.1.0-beta.103')
  const candidate = writeProjectionRepository(sandbox, 'candidate', '0.1.0-beta.104')
  const calls = []
  const plan = runGovernanceAnchorVersionProjection([
    '--trusted-root', trusted,
    '--candidate-root', candidate,
  ], {
    spawn(executable, args, options) {
      calls.push({ executable, args, options })
      assert.equal(manifestAt(trusted, 'packages/governance/package.json').version, '0.1.0-beta.104')
      return { status: 0 }
    },
  })
  assert.equal(plan.projected, true)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].executable, process.execPath)
  assert.deepEqual(calls[0].args, [
    join(trusted, 'packages/governance/bin/governance.mjs'),
    'check',
    '--repo', candidate,
    '--manifest', join(candidate, 'packages/governance/canonical/manifest.json'),
    '--role', 'ds-author',
    '--hooks-off',
  ])
  assert.equal(calls[0].options.cwd, trusted)
  assert.equal(calls[0].options.shell, false)
  assert.equal(manifestAt(trusted, 'packages/governance/package.json').version, '0.1.0-beta.103')
})

test('anchor version projection rejects split, downgraded, noncanonical, symlinked, and hard-linked manifests', async (t) => {
  await t.test('split candidate release train', (t) => {
    const sandbox = projectionSandbox(t)
    const trusted = writeProjectionRepository(sandbox, 'trusted', '0.1.0-beta.103')
    const candidate = writeProjectionRepository(sandbox, 'candidate', {
      '@qijenchen/design-system': '0.1.0-beta.104',
      '@qijenchen/governance': '0.1.0-beta.105',
      '@qijenchen/storybook-config': '0.1.0-beta.104',
    })
    assert.throws(() => withGovernanceAnchorVersionProjection({ trustedRoot: trusted, candidateRoot: candidate, execute() {} }), /candidate package versions must be identical/)
  })

  await t.test('candidate downgrade', (t) => {
    const sandbox = projectionSandbox(t)
    const trusted = writeProjectionRepository(sandbox, 'trusted', '0.1.0-beta.103')
    const candidate = writeProjectionRepository(sandbox, 'candidate', '0.1.0-beta.102')
    assert.throws(() => withGovernanceAnchorVersionProjection({ trustedRoot: trusted, candidateRoot: candidate, execute() {} }), /older than protected-base/)
  })

  await t.test('candidate version outside the closed release train', (t) => {
    const sandbox = projectionSandbox(t)
    const trusted = writeProjectionRepository(sandbox, 'trusted', '0.1.0-beta.103')
    const candidate = writeProjectionRepository(sandbox, 'candidate', '0.1.0-alpha.104')
    assert.throws(() => withGovernanceAnchorVersionProjection({ trustedRoot: trusted, candidateRoot: candidate, execute() {} }), /outside the closed release train/)
  })

  await t.test('noncanonical candidate JSON', (t) => {
    const sandbox = projectionSandbox(t)
    const trusted = writeProjectionRepository(sandbox, 'trusted', '0.1.0-beta.103')
    const candidate = writeProjectionRepository(sandbox, 'candidate', '0.1.0-beta.104')
    writeFileSync(join(candidate, 'packages/governance/package.json'), '{"name":"@qijenchen/governance","version":"0.1.0-beta.104"}\n')
    assert.throws(() => withGovernanceAnchorVersionProjection({ trustedRoot: trusted, candidateRoot: candidate, execute() {} }), /canonical JSON serialization/)
  })

  await t.test('symbolic-link candidate manifest', (t) => {
    const sandbox = projectionSandbox(t)
    const trusted = writeProjectionRepository(sandbox, 'trusted', '0.1.0-beta.103')
    const candidate = writeProjectionRepository(sandbox, 'candidate', '0.1.0-beta.104')
    const manifest = join(candidate, 'packages/governance/package.json')
    const target = join(candidate, 'packages/governance/package.target.json')
    writeFileSync(target, readFileSync(manifest))
    unlinkSync(manifest)
    symlinkSync(target, manifest)
    assert.throws(() => withGovernanceAnchorVersionProjection({ trustedRoot: trusted, candidateRoot: candidate, execute() {} }), /symbolic link/)
  })

  await t.test('hard-linked candidate manifest', (t) => {
    const sandbox = projectionSandbox(t)
    const trusted = writeProjectionRepository(sandbox, 'trusted', '0.1.0-beta.103')
    const candidate = writeProjectionRepository(sandbox, 'candidate', '0.1.0-beta.104')
    const manifest = join(candidate, 'packages/governance/package.json')
    const target = join(candidate, 'packages/governance/package.target.json')
    writeFileSync(target, readFileSync(manifest))
    unlinkSync(manifest)
    linkSync(target, manifest)
    assert.throws(() => withGovernanceAnchorVersionProjection({ trustedRoot: trusted, candidateRoot: candidate, execute() {} }), /one regular file/)
  })
})

test('governance package version remains provenance-only in protected verifier source', () => {
  const common = readFileSync('packages/governance/src/common.mjs', 'utf8')
  const snapshot = readFileSync('packages/governance/src/snapshot.mjs', 'utf8')
  const versionSourceFiles = readdirSync('packages/governance/src', { recursive: true })
    .filter(path => path.endsWith('.mjs'))
    .filter(path => /\bPACKAGE_VERSION\b/.test(readFileSync(join('packages/governance/src', path), 'utf8')))
    .sort()
  assert.deepEqual(versionSourceFiles, ['common.mjs', 'snapshot.mjs'])
  assert.equal((common.match(/\bPACKAGE_VERSION\b/g) || []).length, 1)
  assert.match(common, /export const PACKAGE_VERSION = JSON\.parse\(readFileSync\(resolve\(PACKAGE_ROOT, 'package\.json'\), 'utf8'\)\)\.version/)
  const versionLines = snapshot.split('\n').filter(line => /\bPACKAGE_VERSION\b/.test(line))
  assert.equal(versionLines.length, 5)
  for (const line of versionLines) {
    assert.ok([
      /^\s*PACKAGE_VERSION,$/,
      /^\s*generatorVersion: PACKAGE_VERSION,$/,
      /@generated by @qijenchen\/governance \$\{PACKAGE_VERSION\}/,
      /Generator:.*\$\{PACKAGE_VERSION\}/,
    ].some(pattern => pattern.test(line)), `PACKAGE_VERSION gained a non-provenance use: ${line}`)
  }
})

// ci.yml 真檔裡 verify-authority-candidate 那一段(到下一個 job 或檔尾)。
function realAuthorityCandidateJob() {
  const source = readFileSync('.github/workflows/ci.yml', 'utf8')
  const start = source.indexOf('\n  verify-authority-candidate:\n')
  assert.ok(start >= 0, 'ci.yml 找不到 verify-authority-candidate(BL-230:anchor 的四步驗證搬到這裡)')
  const rest = source.slice(start + 1)
  const next = rest.slice(1).search(/\n  [a-z0-9-]+:\n/)
  return { source, job: next < 0 ? rest : rest.slice(0, next + 1) }
}

test('actual ci.yml base verifier installs protected-base dependencies before executing protected verifier code', () => {
  const { job: workflow } = realAuthorityCandidateJob()
  const markers = [
    'path: trusted',
    'path: candidate',
    'working-directory: trusted',
    'npm run --silent setup:dependencies',
    'node trusted/scripts/gates/static/verify-privileged-change.mjs',
    'node trusted/scripts/gates/static/install-candidate-dependencies.mjs --candidate candidate',
    'node trusted/infra/governance/lib/governance-anchor-version-projection.mjs',
    'node trusted/scripts/gates/static/audit-workflow-security.mjs --root candidate',
  ].map((marker) => workflow.indexOf(marker))
  assert.ok(markers.every((index) => index >= 0), 'base verifier is missing the protected-base exact dependency bootstrap closure')
  assert.deepEqual(markers, [...markers].sort((left, right) => left - right), 'base verifier executes protected verifier code before its trusted dependencies are installed and audited')
  assert.doesNotMatch(workflow, /node trusted\/packages\/governance\/bin\/governance\.mjs check/, 'base verifier bypasses target-version provenance projection')
  assert.doesNotMatch(
    workflow,
    /issues: read|bootstrap-comments|--pull-request|DS-GOVERNANCE-BOOTSTRAP-V1/,
    'base verifier retained the removed OWNER-comment/per-change authorization ceremony',
  )
  assert.match(workflow, /Verify all other privileged closure changes structurally/)
})

test('actual ci.yml passes WF-BASE-VERIFIER and no workflow in this repository uses pull_request_target', () => {
  const { source } = realAuthorityCandidateJob()
  const findings = audit({ ...base, '.github/workflows/ci.yml': source })
  assert.deepEqual(findings.filter(finding => ['WF-BASE-VERIFIER', 'WF-PR-TARGET-BLOCKED'].includes(finding.rule)), [])
  assert.equal(existsSync('.github/workflows/governance-anchor.yml'), false, 'BL-230:retired authority anchor must stay deleted')
  for (const name of readdirSync('.github/workflows')) {
    assert.doesNotMatch(readFileSync(join('.github/workflows', name), 'utf8'), /^\s*pull_request_target:/m, `${name} uses pull_request_target`)
  }
})

// 兩面:真檔每一種改壞都必須以 WF-BASE-VERIFIER 指名 ci.yml(突變沒改到真檔 = 題目本身壞了,先紅)。
for (const [label, mutate] of [
  ['job removed', (job) => ''],
  ['runs on every event instead of only pull_request', (job) => job.replace("    if: github.event_name == 'pull_request'\n", '')],
  ['trusted checkout pinned to the PR head', (job) => job.replace('ref: ${{ github.event.pull_request.base.sha }}', 'ref: ${{ github.event.pull_request.head.sha }}')],
  ['trusted checkout persists credentials', (job) => job.replace('          path: trusted\n          persist-credentials: false\n', '          path: trusted\n')],
  ['candidate checkout persists credentials', (job) => job.replace('          fetch-depth: 2\n          persist-credentials: false\n', '          fetch-depth: 2\n')],
  ['Node read from the candidate', (job) => job.replace('node-version-file: trusted/.node-version', 'node-version-file: candidate/.node-version')],
  ['trusted dependencies installed under another vulnerability policy', (job) => job.replace('--vulnerability-policy=report-protected-base-verifier', '--vulnerability-policy=enforce')],
  ['candidate program executed', (job) => job.replace('node trusted/scripts/gates/static/install-candidate-dependencies.mjs --candidate candidate', 'node candidate/scripts/gates/static/install-candidate-dependencies.mjs --candidate candidate')],
  ['npm run inside the candidate', (job) => job.replace('        run: node trusted/scripts/gates/static/install-candidate-dependencies.mjs --candidate candidate', '        run: |\n          npm --prefix candidate run test\n          node trusted/scripts/gates/static/install-candidate-dependencies.mjs --candidate candidate')],
  ['secret exposed', (job) => job.replace('          BASE_SHA: ${{ github.event.pull_request.base.sha }}', '          BASE_SHA: ${{ github.event.pull_request.base.sha }}\n          TOKEN: ${{ secrets.CROSS_REPO_TOKEN }}')],
  ['workflow token exposed', (job) => job.replace('          BASE_SHA: ${{ github.event.pull_request.base.sha }}', '          BASE_SHA: ${{ github.event.pull_request.base.sha }}\n          GH_TOKEN: ${{ github.token }}')],
  ['workflow audit before version projection', (job) => job.replace('          node trusted/scripts/gates/static/audit-workflow-security.mjs --root candidate', '').replace('      - name: Install and audit candidate', '      - run: node trusted/scripts/gates/static/audit-workflow-security.mjs --root candidate\n      - name: Install and audit candidate')],
  ['direct governance check bypassing version projection', (job) => job.replace('node trusted/infra/governance/lib/governance-anchor-version-projection.mjs \\\n            --trusted-root trusted \\\n            --candidate-root candidate', 'node trusted/packages/governance/bin/governance.mjs check --repo candidate --role ds-author --hooks-off')],
  ['projection bound to another candidate root', (job) => job.replace('--candidate-root candidate', '--candidate-root unbound')],
  ['privileged change verifier dropped', (job) => job.replace(/      - name: Verify all other privileged closure changes structurally\n[\s\S]*?--candidate-head-sha "\$HEAD_SHA"\n/, '')],
]) {
  test(`WF-BASE-VERIFIER rejects real ci.yml mutation: ${label}`, () => {
    const { source, job } = realAuthorityCandidateJob()
    const mutated = source.replace(job, () => mutate(job))
    assert.notEqual(mutated, source, `${label}: poison did not mutate ci.yml`)
    const findings = audit({ ...base, '.github/workflows/ci.yml': mutated })
    assert.ok(
      findings.some(finding => finding.file === '.github/workflows/ci.yml' && finding.rule === 'WF-BASE-VERIFIER'),
      `${label}: expected WF-BASE-VERIFIER; got ${JSON.stringify(findings)}`,
    )
  })
}

test('consumer template keeps only the native Verify consumer workflow', () => {
  assert.equal(existsSync('template/ds-product-template/.github/workflows/governance-anchor.yml'), false)
  assert.equal(existsSync('template/ds-product-template/.github/workflows/audit.yml'), true)
})

test('consumer upgrade receiver keeps registry signature verification and delegates vulnerability gating to the transaction', () => {
  const path = 'template/ds-product-template/.github/workflows/sync-design-system.yml'
  const receiver = (install) => `on:
  repository_dispatch:
    types: [design-system-published]
permissions:
  contents: write
jobs:
  sync:
    runs-on: ubuntu-24.04
    steps:
      - run: |
${install.map(line => `          ${line}`).join('\n')}
`
  const rules = (install) => auditWorkflowSources({ [path]: receiver(install) })
    .filter(finding => finding.file === path)
    .map(finding => finding.rule)
  // 同一份 receiver 在別的路徑仍要兩道都過:豁免只綁這一個檔,不是對 repository_dispatch 開口
  const otherPath = '.github/workflows/other-receiver.yml'
  assert.deepEqual(
    auditWorkflowSources({ [otherPath]: receiver(['npm ci --ignore-scripts', 'npm audit signatures']) })
      .filter(finding => finding.file === otherPath)
      .map(finding => finding.rule),
    ['WF-VULNERABILITY-AUDIT'],
  )
  assert.deepEqual(rules(['npm ci --ignore-scripts', 'npm audit signatures']), [])
  assert.deepEqual(rules(['npm ci --ignore-scripts']), ['WF-SIGNATURE-AUDIT'])
  // BL-108:簽章由 package.json 釘的那一版 npm 驗(npm ci 剛裝好的),不是 runner 內建的
  assert.match(readFileSync(path, 'utf8'), /^ +npm ci --ignore-scripts\n +#[^\n]*\n +\.\/node_modules\/\.bin\/npm audit signatures$/m)
  // 真實出貨的 receiver 也要過(0.1.0-beta.152 起本體在 template;151 先發這條例外與上面的合成兩面測試,TRACKER R22)
  assert.equal(existsSync(path), true)
  assert.deepEqual(rules(readFileSync(path, 'utf8').split('\n').filter(line => /\bnpm\s+(?:ci|audit)\b/.test(line)).map(line => line.trim())), [])
})

test('registry and OIDC authority cannot be co-located through inherited workflow permissions', () => {
  const path = '.github/workflows/inherited-authority-fixture.yml'
  const source = `on:
  repository_dispatch:
permissions:
  packages: write
  id-token: write
jobs:
  privileged:
    runs-on: ubuntu-24.04
    steps: []
`
  assert(auditWorkflowSources({ [path]: source })
    .some(finding => finding.file === path && finding.rule === 'WF-REGISTRY-OIDC-SEPARATION'))
})

test('valid trust boundaries pass', () => assert.deepEqual(audit(base), []))

for (const [label, run] of [
  ['short eval flag', '        run: node -e "process.exit(0)"'],
  ['long eval flag', '        run: node --eval="process.exit(0)"'],
  ['short print flag', '        run: node -p "process.version"'],
  ['long print flag', '        run: /usr/bin/node --print="process.version"'],
  ['environment-prefixed eval', '        run: VALUE=untrusted node -e "console.log(process.env.VALUE)"'],
  ['folded runtime flag plus eval', '        run: >-\n          node --input-type=module -e\n          "await Promise.resolve();"'],
  ['heredoc stdin code', "        run: |\n          node <<'NODE'\n          process.exit(0)\n          NODE"],
  ['explicit-dash heredoc stdin code', "        run: |\n          node - <<'NODE'\n          process.exit(0)\n          NODE"],
  ['explicit stdin path code', '        run: node /dev/stdin < script.js'],
  ['piped stdin code', '        run: printf %s process.exit\\(0\\) | node'],
  ['bare stdin interpreter', '        run: node'],
]) {
  test(`rejects Node.js workflow ${label}`, () => {
    const path = `.github/workflows/node-dynamic-${label.replaceAll(' ', '-')}.yml`
    const source = `on: {}
jobs:
  dynamic:
    runs-on: ubuntu-24.04
    steps:
      - name: Dynamic code poison
${run}
`
    const findings = auditWorkflowSources({ [path]: source })
    assert.ok(
      findings.some(finding => finding.file === path && finding.rule === 'WF-NODE-DYNAMIC-CODE'),
      `${label}: expected WF-NODE-DYNAMIC-CODE; got ${JSON.stringify(findings)}`,
    )
  })
}

test('allows Claude print mode and committed Node.js static CLIs', () => {
  const path = '.github/workflows/static-cli-fixture.yml'
  const source = `on: {}
jobs:
  static:
    runs-on: ubuntu-24.04
    steps:
      - run: |
          claude -p "review this repository"
          claude --print "review this repository"
          node scripts/workflow-static-validation.mjs assert-exact-semver --value 1.2.3
          node scripts/tool.mjs --print report
          echo "node -e is forbidden"
          # node -p "comment-only"
`
  assert.equal(
    auditWorkflowSources({ [path]: source }).some(finding => finding.rule === 'WF-NODE-DYNAMIC-CODE'),
    false,
  )
})

test('committed static SemVer oracle is deterministic and precision-safe', () => {
  assert.equal(compareExactSemver('1.0.0', '1.0.0'), 0)
  assert.ok(compareExactSemver('1.0.0', '1.0.0-rc.999999999999999999999999999999999999') > 0)
  assert.ok(compareExactSemver('1.0.0-beta.10', '1.0.0-beta.9') > 0)
  assert.ok(compareExactSemver('1.0.0-beta.999999999999999999999999999999999999', '1.0.0-beta.10') > 0)
  assert.ok(compareExactSemver('999999999999999999999999999999.0.0', '100000000000000000000000000000.0.0') > 0)
  assert.ok(compareExactSemver('1.0.0-1', '1.0.0-alpha') < 0)
  assert.ok(compareExactSemver('1.2.4', '^1.2.3', { rightAllowsLegacyPrefix: true }) > 0)
  assert.equal(parseExactSemver('1.2.3+build.7').normalized, '1.2.3+build.7')
  assert.throws(() => parseExactSemver('01.2.3'), /non-canonical numeric core/)
  assert.throws(() => parseExactSemver('1.2.3-rc.01'), /non-canonical prerelease/)
  assert.throws(() => parseExactSemver('^^1.2.3', { allowLegacyPrefix: true }), /exact semantic version required/)
  assert.throws(() => compareExactSemver('1.2.3+build.7', '1.2.3'), /build metadata is forbidden/)
})

test('committed static workflow oracle stays closed across product delivery and ownership surfaces', () => {
  const helperPath = 'scripts/workflow-static-validation.mjs'
  const forkBuilder = readFileSync('scripts/generators/build-fork-governance.mjs', 'utf8')
  const mirrorBuilder = readFileSync('scripts/tools/build-published-template-mirror.mjs', 'utf8')
  const mirrorPolicy = JSON.parse(readFileSync('scripts/data/published-template-mirror-policy.json', 'utf8'))
  const inventory = JSON.parse(readFileSync('infra/governance/inventory/managed-repos.json', 'utf8'))
  const manifest = JSON.parse(readFileSync('packages/governance/canonical/manifest.json', 'utf8'))
  const graph = JSON.parse(readFileSync('scripts/data/governance-build-graph.json', 'utf8'))
  const ownershipRules = inventory.ownershipPolicies['product-consumer'].rules
    .filter((rule) => rule.pattern === helperPath)

  assert.match(
    forkBuilder,
    /'scripts\/workflow-static-validation\.mjs': join\(ROOT, 'scripts\/workflow-static-validation\.mjs'\)/,
  )
  assert.match(
    forkBuilder,
    /const FORK_SCRIPT_FILES = new Set\(\[[\s\S]*'workflow-static-validation\.mjs'/,
  )
  assert.match(mirrorBuilder, /'scripts\/workflow-static-validation\.mjs'/)
  assert.equal(mirrorPolicy.exactPaths.filter((path) => path === helperPath).length, 1)
  assert.deepEqual(ownershipRules, [{
    pattern: helperPath,
    mode: 'upstream-managed',
    owner: 'design-system-governance',
  }])
  assert.deepEqual(
    manifest.sources.filter((source) => source.id === 'workflow-static-validation-helper'),
    [{
      id: 'workflow-static-validation-helper',
      ownerRepo: 'design-system',
      path: helperPath,
      required: true,
    }],
  )
  assert.ok(
    graph.stages.find((stage) => stage.id === 'fork-template').sources.includes(helperPath),
  )
  assert.ok(
    graph.stages.find((stage) => stage.id === 'control-plane').sources.includes(helperPath),
  )
})

for (const [name, mutate, rule] of [
  ['floating action', (s) => s.replace('@aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', '@v4'), 'WF-ACTION-PIN'],
  ['checkout credential persistence', (s) => s.replace('persist-credentials: false\n', ''), 'WF-CHECKOUT-CREDS'],
  ['lifecycle install', (s) => s.replace('npm ci --ignore-scripts', 'npm ci'), 'WF-LIFECYCLE'],
  ['npx registry fallback', (s) => `${s}      - run: npx playwright install\n`, 'WF-NPX'],
  ['title bypass', (s) => s.replace('  test:\n', "  test:\n    if: contains(github.event.pull_request.title, '[skip-visual]')\n"), 'WF-BYPASS'],
]) {
  test(`rejects ${name}`, () => {
    const sources = { ...base, '.github/workflows/ci.yml': mutate(base['.github/workflows/ci.yml']) }
    assert.ok(audit(sources).some((finding) => finding.rule === rule))
  })
}

const mirrorPath = '.github/workflows/mirror-to-published-template.yml'
const replaceLast = (source, needle, replacement) => {
  const at = source.lastIndexOf(needle)
  return at < 0 ? source : `${source.slice(0, at)}${replacement}${source.slice(at + needle.length)}`
}
const removeContinuedCommand = (source, marker, occurrence = 0) => {
  const lines = source.split('\n')
  let seen = 0
  for (let index = 0; index < lines.length; index += 1) {
    if (!lines[index].includes(marker)) continue
    if (seen !== occurrence) { seen += 1; continue }
    let end = index + 1
    while (lines[end - 1]?.trimEnd().endsWith('\\') && end < lines.length) end += 1
    lines.splice(index, end - index)
    return lines.join('\n')
  }
  return source
}
for (const [label, mutate, expectedRule] of [
  ['manual trigger', source => source.replace('  repository_dispatch:\n', '  workflow_dispatch:\n  repository_dispatch:\n'), 'WF-MIRROR-TRIGGER'],
  ['legacy finalizer trigger', source => source.replace('  repository_dispatch:\n    types: [mirror-published-release]', '  workflow_run:\n    workflows: [Release finalize]\n    types: [completed]'), 'WF-MIRROR-TRIGGER'],
  ['built-in contents writer', source => source.replace('      contents: read', '      contents: write'), 'WF-MIRROR-RELEASE'],
  ['missing live published-release readback', source => source.replace('gh release view', 'gh release inspect'), 'WF-MIRROR-RELEASE'],
  ['early cross-repository credential', source => source.replace('      - name: Verify six-file release set, BOM, and npm readback', '      - run: echo "${{ secrets.CROSS_REPO_TOKEN }}" >/dev/null\n      - name: Verify six-file release set, BOM, and npm readback'), 'WF-MIRROR-CREDENTIAL'],
]) {
  test(`published-release mirror rejects ${label}`, () => {
    const source = mutate(base[mirrorPath])
    assert.ok(audit({ ...base, [mirrorPath]: source }).some(finding => finding.rule === expectedRule))
  })
}

// BL-489:Release 與 Recover 寫完 GitHub Release 之後都要派範本同步(mirror-published-release);Release 寫入器之後多一步,Recover 沒跟上就紅。
// 錨:162 走 Recover 補建,Recover 沒有這一步 → 範本沒收到升級 PR,consumer 停到 45 分上限(手動照原樣送出後 mirror run 49094064014 全綠)。
const releasePath = '.github/workflows/release.yml'
const recoverPath = '.github/workflows/release-recover.yml'
const MIRROR_STEP = '      - name: Trigger exact published-template mirror\n'
const withoutMirrorStep = source => {
  const start = source.indexOf(MIRROR_STEP)
  assert.ok(start > 0, 'fixture 要有 Trigger exact published-template mirror 這一步')
  const end = source.indexOf('\n      - ', start + MIRROR_STEP.length)
  return source.slice(0, start) + (end < 0 ? '' : source.slice(end + 1))
}
const findingsFor = (sources, rule) => audit(sources).filter(finding => finding.rule === rule)
test('BL-489 兩面:兩支 workflow 現況都有範本同步、而且 Recover 跟得上 Release 寫入器之後的每一步 → 綠', () => {
  assert.deepEqual(findingsFor(base, 'WF-RELEASE-MIRROR'), [])
  assert.deepEqual(findingsFor(base, 'WF-RECOVER-PARITY'), [])
})
test('BL-489 兩面:Recover 拿掉範本同步 → 紅,指名 release-recover.yml、步驟名與事件', () => {
  const findings = audit({ ...base, [recoverPath]: withoutMirrorStep(base[recoverPath]) })
  assert.ok(findings.some(finding => finding.file === recoverPath && finding.rule === 'WF-RELEASE-MIRROR'), JSON.stringify(findings))
  assert.ok(findings.some(finding => finding.file === recoverPath && finding.rule === 'WF-RECOVER-PARITY' && finding.message.includes('"Trigger exact published-template mirror"')))
  assert.ok(findings.some(finding => finding.file === recoverPath && finding.rule === 'WF-RECOVER-PARITY' && finding.message.includes('mirror-published-release')))
  assert.equal(findings.some(finding => finding.file === releasePath && finding.rule === 'WF-RELEASE-MIRROR'), false, '不得誤指 release.yml')
})
test('BL-489 兩面:Release 拿掉範本同步 → 同一條規則紅,指名 release.yml', () => {
  const findings = findingsFor({ ...base, [releasePath]: withoutMirrorStep(base[releasePath]) }, 'WF-RELEASE-MIRROR')
  assert.deepEqual(findings.map(finding => finding.file), [releasePath])
})
for (const [label, mutate] of [
  ['payload 手打 tag', source => source.replace(/(      - name: Trigger exact published-template mirror[\s\S]*?)RELEASE_TAG: \$\{\{ needs\.resolve-recovery-request\.outputs\.tag \}\}/, '$1RELEASE_TAG: v0.1.0-beta.162')],
  ['payload 的 commit 不是 bind job 輸出', source => source.replace(/(      - name: Trigger exact published-template mirror[\s\S]*?)RELEASE_COMMIT: \$\{\{ needs\.resolve-recovery-request\.outputs\.release_commit \}\}/, '$1RELEASE_COMMIT: ${{ github.sha }}')],
  ['派送排在寫入器之前', source => {
    const step = source.slice(source.indexOf(MIRROR_STEP))
    const writer = '      - name: Create, publish, and verify exact release assets\n'
    const removed = withoutMirrorStep(source)
    return removed.replace(writer, `${step.trimEnd()}\n\n${writer}`)
  }],
]) {
  test(`BL-489:Recover 範本同步 ${label} → 紅`, () => {
    const mutated = mutate(base[recoverPath])
    assert.notEqual(mutated, base[recoverPath], `${label}:突變沒有改到 fixture`)
    assert.ok(findingsFor({ ...base, [recoverPath]: mutated }, 'WF-RELEASE-MIRROR').some(finding => finding.file === recoverPath))
  })
}
test('BL-489 同族:Release 寫入器之後多一步 → Recover 沒跟上就紅並指名;寫明省略理由 → 綠;理由空白 → 仍紅', () => {
  const extra = `${base[releasePath].trimEnd()}\n\n      - name: Notify downstream status page\n        run: echo notify\n`
  const missing = findingsFor({ ...base, [releasePath]: extra }, 'WF-RECOVER-PARITY')
  assert.equal(missing.length, 1, JSON.stringify(missing))
  assert.equal(missing[0].file, recoverPath)
  assert.match(missing[0].message, /"Notify downstream status page"/)
  const omitted = base[recoverPath].replace('\njobs:\n', '\n# release-step-omitted: Notify downstream status page — 補建的版本不重發狀態頁通知\njobs:\n')
  assert.deepEqual(findingsFor({ ...base, [releasePath]: extra, [recoverPath]: omitted }, 'WF-RECOVER-PARITY'), [])
  const blankReason = base[recoverPath].replace('\njobs:\n', '\n# release-step-omitted: Notify downstream status page — \njobs:\n')
  assert.equal(findingsFor({ ...base, [releasePath]: extra, [recoverPath]: blankReason }, 'WF-RECOVER-PARITY').length, 1)
  const extraEvent = `${base[releasePath].trimEnd()}\n\n      - name: Trigger exact published-template mirror again\n        run: echo '{event_type:"announce-release"}'\n`
  const events = findingsFor({ ...base, [releasePath]: extraEvent }, 'WF-RECOVER-PARITY')
  assert.ok(events.some(finding => finding.message.includes('announce-release')), JSON.stringify(events))
})

// 退役前的 anchor 形狀(BL-230 之前 .github/workflows/governance-anchor.yml 的骨架),拿來驗「放回來」與 pull_request_target 通用規則。
const retiredAnchorFixture = `on:
  pull_request_target:
permissions:
  contents: read
jobs:
  verify-candidate:
    steps:
      - uses: actions/checkout@cccccccccccccccccccccccccccccccccccccccc
        with:
          persist-credentials: false
          ref: \${{ github.event.pull_request.head.sha }}
      - name: Verify all other privileged closure changes structurally
        env:
          HEAD_SHA: \${{ github.event.pull_request.head.sha }}
        run: node trusted/scripts/gates/static/verify-privileged-change.mjs --candidate-head-sha "$HEAD_SHA"
`

test('rejects reintroduction of the retired pull_request_target authority anchor (BL-230)', () => {
  const path = '.github/workflows/governance-anchor.yml'
  const findings = audit({ ...base, [path]: retiredAnchorFixture }).filter(finding => finding.file === path).map(finding => finding.rule)
  assert.ok(findings.includes('WF-RETIRED-AUTHORITY-ANCHOR'), `expected WF-RETIRED-AUTHORITY-ANCHOR; got ${findings}`)
  assert.ok(findings.includes('WF-PR-TARGET-BLOCKED'), `expected WF-PR-TARGET-BLOCKED; got ${findings}`)
  // 檔名本身就退役:就算改成 pull_request 也不准用這個名字放回來(不然又是兩份 base 驗證)
  const renamed = audit({ ...base, [path]: retiredAnchorFixture.replace('  pull_request_target:', '  pull_request:') })
  assert.ok(renamed.some(finding => finding.file === path && finding.rule === 'WF-RETIRED-AUTHORITY-ANCHOR'))
})

for (const [label, source, expected] of [
  ['block-form trigger', 'on:\n  pull_request_target:\n    types: [opened]\njobs: {}\n', true],
  ['inline list trigger', 'on: [push, pull_request_target]\njobs: {}\n', true],
  ['inline scalar trigger', 'on: pull_request_target\njobs: {}\n', true],
  ['ordinary pull_request trigger', 'on:\n  pull_request:\njobs: {}\n', false],
]) {
  test(`WF-PR-TARGET-BLOCKED on a root workflow: ${label}`, () => {
    const path = '.github/workflows/pull-request-target-fixture.yml'
    const flagged = audit({ ...base, [path]: source }).some(finding => finding.file === path && finding.rule === 'WF-PR-TARGET-BLOCKED')
    assert.equal(flagged, expected)
  })
}

test('WF-PR-TARGET-BLOCKED is scoped to this public repository, not the consumer template', () => {
  const path = 'template/ds-product-template/.github/workflows/pull-request-target-fixture.yml'
  const findings = audit({ ...base, [path]: 'on:\n  pull_request_target:\njobs: {}\n' })
  assert.equal(findings.some(finding => finding.rule === 'WF-PR-TARGET-BLOCKED'), false)
})

for (const [label, mutate] of [
  [
    'direct governance check that bypasses target-version projection',
    source => source.replace(
      'node trusted/infra/governance/lib/governance-anchor-version-projection.mjs --trusted-root trusted --candidate-root candidate',
      'node trusted/packages/governance/bin/governance.mjs check --repo candidate --role ds-author --hooks-off',
    ),
  ],
  [
    'projection without the exact candidate root',
    source => source.replace('--candidate-root candidate', '--candidate-root unbound'),
  ],
  [
    'candidate workflow audit before version projection',
    source => source.replace(
      'node trusted/infra/governance/lib/governance-anchor-version-projection.mjs --trusted-root trusted --candidate-root candidate\n          node trusted/scripts/gates/static/audit-workflow-security.mjs --root candidate',
      'node trusted/scripts/gates/static/audit-workflow-security.mjs --root candidate\n          node trusted/infra/governance/lib/governance-anchor-version-projection.mjs --trusted-root trusted --candidate-root candidate',
    ),
  ],
]) {
  test(`rejects fixture base verifier ${label}`, () => {
    const path = '.github/workflows/ci.yml'
    const source = mutate(base[path])
    assert.notEqual(source, base[path], `${label}: poison did not mutate fixture`)
    assert.ok(
      audit({ ...base, [path]: source }).some(finding => finding.file === path && finding.rule === 'WF-BASE-VERIFIER'),
      `${label}: expected WF-BASE-VERIFIER`,
    )
  })
}

test('rejects pull_request_target secret in candidate verification job', () => {
  const path = '.github/workflows/pull-request-target-fixture.yml'
  const sources = {
    ...base,
    [path]: retiredAnchorFixture.replace(
      '    steps:\n',
      '    steps:\n      - run: echo ${{ secrets.PRIVATE_KEY }}\n',
    ),
  }
  assert.ok(audit(sources).some((finding) => finding.rule === 'WF-PR-TARGET-SECRET'))
})

test('rejects hostile pull_request_target event field interpolated directly into a shell run', () => {
  const path = '.github/workflows/pull-request-target-fixture.yml'
  const safe = retiredAnchorFixture
  assert.equal(
    audit({ ...base, [path]: safe }).some(finding => finding.rule === 'WF-PR-TARGET-SHELL-INTERPOLATION'),
    false,
    'the protected-base workflow must bind pull-request event fields outside run',
  )
  const mutated = safe.replace(
    '--candidate-head-sha "$HEAD_SHA"',
    '--candidate-head-sha "${{ github.event.pull_request.head.sha }}"',
  )
  assert.notEqual(mutated, safe, 'hostile event-field poison did not mutate the protected-base fixture')
  const findings = audit({ ...base, [path]: mutated })
  assert.ok(
    findings.some(finding => finding.file === path && finding.rule === 'WF-PR-TARGET-SHELL-INTERPOLATION'),
    `expected direct pull-request shell interpolation to fail closed; got ${JSON.stringify(findings.filter(finding => finding.file === path))}`,
  )
})

test('allows pull_request_target event fields in env, if, and with while run consumes only quoted variables', () => {
  const path = '.github/workflows/pull-request-target-env-only.yml'
  const source = `on:
  pull_request_target:
jobs:
  verify:
    runs-on: ubuntu-24.04
    steps:
      - if: startsWith(github.event.pull_request.head.ref, 'governance/')
        env:
          HOSTILE_HEAD_REF: \${{ github.event.pull_request.head.ref }}
        run: test -n "$HOSTILE_HEAD_REF"
      - uses: actions/checkout@aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
        with:
          ref: \${{ github.event.pull_request.head.sha }}
          persist-credentials: false
`
  assert.equal(
    audit({ [path]: source }).some(finding => finding.rule === 'WF-PR-TARGET-SHELL-INTERPOLATION'),
    false,
  )
})

test('published mirror has no dependency on unprovisioned App credentials', () => {
  const source = base['.github/workflows/mirror-to-published-template.yml']
  assert.doesNotMatch(source, /GOVERNANCE_(?:WRITER|CHECK)_APP|create-github-app-token/)
  assert.match(source, /secrets\.CROSS_REPO_TOKEN/)
})

test('template mirror push and pull request survive transient failures but still fail closed (BL-211)', () => {
  const source = base['.github/workflows/mirror-to-published-template.yml']
  const step = source.slice(source.indexOf('- name: Push mirror branch and open or update pull request'))
  const script = step.slice(step.indexOf('run: |\n') + 'run: |\n'.length).split('\n').map((line) => line.replace(/^ {10}/, '')).join('\n')
  const root = mkdtempSync(join(tmpdir(), 'template-mirror-'))
  try {
    // 假的 git / gh:remote 檔 = 遠端分支的 commit,pr 檔 = 遠端的 PR;fail-* 檔 = 前幾次要失敗的動作(applied = 遠端其實做成了才回錯誤)
    const tool = (name, body) => writeFileSync(join(root, name), `#!/usr/bin/env bash\nset -u\ncd "${root}"\necho "${name} $*" >> log\nnext() { local mode; mode="$(head -n 1 "fail-$1" 2>/dev/null)"; sed -i 1d "fail-$1" 2>/dev/null; echo "$mode"; }\n${body}`, { mode: 0o755 })
    tool('git', `case "$*" in
  *rev-parse*) echo newhead ;;
  *ls-remote*) [ ! -s remote ] || printf '%s\\trefs/heads/x\\n' "$(cat remote)" ;;
  *" push "*) mode="$(next push)"; [ "$mode" = refused ] || echo newhead > remote; [ -z "$mode" ] || { echo 'HTTP 504' >&2; exit 1; } ;;
esac`)
    tool('gh', `case "$*" in
  "pr list"*) cat pr 2>/dev/null || true ;;
  "pr create"*) mode="$(next create)"; [ "$mode" = refused ] || echo 80 > pr; [ -z "$mode" ] || { echo 'GraphQL error' >&2; exit 1; } ;;
esac`)
    tool('sleep', '')
    writeFileSync(join(root, 'step.sh'), script.replaceAll('/usr/bin/git', join(root, 'git')))
    const run = ({ remote = '', push = [], create = [] } = {}) => {
      for (const [file, text] of [['log', ''], ['remote', remote], ['fail-push', push.join('\n')], ['fail-create', create.join('\n')]]) writeFileSync(join(root, file), text && `${text}\n`)
      rmSync(join(root, 'pr'), { force: true })
      const result = spawnSync('bash', ['--', join(root, 'step.sh')], {
        encoding: 'utf8', env: { PATH: `${root}:${process.env.PATH}`, TARGET: root, BRANCH: 'automation/release-v1', RELEASE_TAG: 'v1', SOURCE_SHA: 'a' },
      })
      const log = readFileSync(join(root, 'log'), 'utf8')
      return { status: result.status, stdout: result.stdout, log, pushes: log.split(' push ').length - 1, creates: log.split('pr create').length - 1 }
    }
    const count = ({ status, pushes, creates }) => ({ status, pushes, creates })
    assert.deepEqual(count(run()), { status: 0, pushes: 1, creates: 1 }, '一次就成')
    assert.deepEqual(count(run({ push: ['refused'] })), { status: 0, pushes: 2, creates: 1 }, '推送 504 → 重試')
    assert.deepEqual(count(run({ push: ['applied'] })), { status: 0, pushes: 1, creates: 1 }, '推送回錯誤但遠端已是這個 commit → 不再推')
    assert.deepEqual(count(run({ create: ['applied'] })), { status: 0, pushes: 1, creates: 1 }, '建 PR 回錯誤但 PR 已存在 → 算成功')
    assert.match(run({ remote: 'oldhead' }).log, /push --force-with-lease=refs\/heads\/automation\/release-v1:oldhead origin/, '遠端有舊的 → 以當下讀到的 commit 當租約')
    const dead = run({ push: ['refused', 'refused', 'refused', 'refused'] })
    assert.deepEqual(count(dead), { status: 1, pushes: 3, creates: 0 }, '三次都不成 → 紅,不往下建 PR')
    assert.match(dead.stdout, /::error title=template-mirror::push_mirror 重試 3 次仍失敗/)
    assert.deepEqual(count(run({ create: ['refused', 'refused', 'refused'] })), { status: 1, pushes: 1, creates: 3 }, '建 PR 三次都不成 → 紅')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('rejects reintroduction of the retired consumer governance anchor', () => {
  const path = 'template/ds-product-template/.github/workflows/governance-anchor.yml'
  const sources = {
    ...base,
    [path]: 'on:\n  pull_request_target:\njobs: {}\n',
  }
  assert.ok(audit(sources).some((finding) => finding.file === path && finding.rule === 'WF-RETIRED-CONSUMER-ANCHOR'))
})

test('composition fidelity must run in CI and may not pass with zero mappings', () => {
  const file = '.github/workflows/ci.yml'
  const nonVacuous = (ci) => audit({ ...base, [file]: ci }).filter(({ rule }) => rule === 'WF-NONVACUOUS').map((finding) => finding.file)
  const compare = /\n +node scripts\/gates\/browser\/composition-fidelity-visual-diff\.mjs \\\n +--consumer-root=apps\/template \\\n +--require-mappings/
  assert.deepEqual(nonVacuous(base[file]), [])
  for (const [why, broken] of [
    ['旗標拿掉', base[file].replace(/ \\\n +--require-mappings/, '')],
    ['旗標只剩在註解', base[file].replace(/ \\\n +--require-mappings/, '\n          # --require-mappings')],
    ['旗標關掉', base[file].replace('--require-mappings', '--require-mappings=false')],
    ['比對整條拿掉,只剩對照組', base[file].replace(compare, '')],
    ['多一次沒帶旗標的比對', base[file].replace(compare, (run) => `${run}\n          node scripts/gates/browser/composition-fidelity-visual-diff.mjs --consumer-root=apps/template`)],
  ]) {
    assert.notEqual(broken, base[file], why)
    assert.deepEqual(nonVacuous(broken), [file], why)
  }
})

test('rejects path-filtered required pull request workflow', () => {
  const sources = {
    ...base,
    '.github/workflows/ci.yml': 'on:\n  pull_request:\n    paths:\n      - packages/**\njobs: {}\n',
  }
  assert.ok(audit(sources).some((finding) => finding.rule === 'WF-REQUIRED-UNCONDITIONAL'))
})

test('rejects job-level write authority in an approval-required pull_request run', () => {
  const sources = {
    ...base,
    '.github/workflows/ci.yml': base['.github/workflows/ci.yml'].replace(
      '  test:\n',
      '  test:\n    permissions:\n      contents: write\n',
    ),
  }
  assert.ok(audit(sources).some((finding) => finding.rule === 'WF-PR-PERMISSION'))
})

test('rejects secret authority in an approval-required pull_request run', () => {
  const sources = {
    ...base,
    '.github/workflows/ci.yml': base['.github/workflows/ci.yml'].replace(
      '    steps:\n',
      '    steps:\n      - run: echo ${{ secrets.CANDIDATE_SECRET }}\n',
    ),
  }
  assert.ok(audit(sources).some((finding) => finding.rule === 'WF-PR-SECRET'))
})

test('does not require the duplicate All-Harness in CI or release', () => {
  const sources = {
    ...base,
    '.github/workflows/ci.yml': base['.github/workflows/ci.yml'].replace('      - run: npm run --silent test:governance-harnesses\n', ''),
  }
  assert.equal(audit(sources).some((finding) => finding.rule === 'WF-PORTABILITY-MATRIX'), false)
})

test('rejects Pages or OIDC authority inside pull-request CI', () => {
  const sources = {
    ...base,
    '.github/workflows/ci.yml': `${base['.github/workflows/ci.yml']}\npermissions:\n  pages: write\n  id-token: write\n`,
  }
  assert.ok(audit(sources).some((finding) => ['WF-PRIVILEGED-TRIGGER', 'WF-CI-PRIVILEGE'].includes(finding.rule)))
})

test('rejects branch-selectable Pages deployment workflow', () => {
  const sources = {
    ...base,
    '.github/workflows/deploy-storybook.yml': base['.github/workflows/deploy-storybook.yml'].replace(
      '  workflow_run:\n    workflows: [CI]\n    types: [completed]',
      '  workflow_dispatch:',
    ),
  }
  assert.ok(audit(sources).some((finding) => finding.rule === 'WF-PRIVILEGED-TRIGGER'))
})

test('rejects npm job contents-write crossover', () => {
  const source = base['.github/workflows/release.yml'].replace(
    '      contents: read\n      id-token: write',
    '      contents: write\n      id-token: write',
  )
  assert.ok(audit({ ...base, '.github/workflows/release.yml': source }).some(finding => finding.rule === 'WF-RELEASE-PRIVILEGE'))
})

test('rejects release identity without exact event-to-main equality', () => {
  const source = base['.github/workflows/release.yml'].replace('          test "$event_commit" = "$main_commit" || {', '          true || {')
  assert.ok(audit({ ...base, '.github/workflows/release.yml': source }).some(finding => finding.rule === 'WF-RELEASE-IDENTITY'))
})

test('rejects tag-push release entrypoint', () => {
  const source = base['.github/workflows/release.yml'].replace('  repository_dispatch:\n', '  push:\n    tags: [v*]\n  repository_dispatch:\n')
  assert.ok(audit({ ...base, '.github/workflows/release.yml': source }).some(finding => finding.rule === 'WF-RELEASE-TRIGGER'))
})

test('rejects direct npm publication without provenance', () => {
  const publisher = trustedPublisher.replace("        '--provenance',\n", '')
  assert.ok(audit(base, publisher).some(finding => finding.rule === 'WF-TRUSTED-PUBLISH'))
})

test('rejects resumable npm publication without validating an existing version', () => {
  const publisher = trustedPublisher.replace('        await validateRegistryPackage(npmCli, item, context.identity)', '        return')
  assert.ok(audit(base, publisher).some(finding => finding.rule === 'WF-TRUSTED-PUBLISH'))
})

test('rejects GitHub release publication without digest readback', () => {
  const githubPublisher = trustedGithubPublisher.replace(
    'observed.digest !== wanted.digest || observed.size !== wanted.size',
    'observed.size !== wanted.size',
  )
  assert.ok(audit(base, trustedPublisher, githubPublisher).some(finding => finding.rule === 'WF-RELEASE-EVIDENCE'))
})

// 發版流程與兩支發布器裡只看得到原文的條件:一次弄壞一處,就要由管它的那一條規則紅。
test('release.yml and the publishers stay red for each missing release guarantee', () => {
  const release = base['.github/workflows/release.yml']
  const once = (source, from, to) => {
    assert.equal(source.split(from).length, 2, `injection point must exist exactly once: ${from}`)
    return source.replace(from, () => to)
  }
  const withRelease = source => [{ ...base, '.github/workflows/release.yml': source }]
  const job = id => release.slice(release.indexOf(`\n  ${id}:\n`), [...release.matchAll(/^  [a-z][a-z0-9-]+:\n    name:/gm)].map(match => match.index - 1).find(at => at > release.indexOf(`\n  ${id}:\n`)))
  const sbom = release.match(/^.*node scripts\/tools\/release-sbom\.mjs.*\n/m)[0]
  const lockAndBom = release.replace(/product-template-scaffold-lock\.mjs([\s\S]*?)build-release-bom\.mjs/, 'build-release-bom.mjs$1product-template-scaffold-lock.mjs')
  assert.notEqual(lockAndBom, release)
  for (const [name, args, rule] of [
    ['an extra manual trigger', withRelease(once(release, '  repository_dispatch:\n', '  workflow_dispatch:\n  repository_dispatch:\n')), 'WF-RELEASE-TRIGGER'],
    ['a tag that is not current main', withRelease(once(release, 'test "$tag_commit" = "$main_commit"', 'true')), 'WF-RELEASE-IDENTITY'],
    ['a sixth job', withRelease(`${release}\n  extra-job:\n    name: Extra\n    runs-on: ubuntu-24.04\n    steps: []\n`), 'WF-RELEASE-IDENTITY'],
    ['publishing jobs out of order', withRelease(once(release, job('publish-npm') + release.slice(release.indexOf('\n  publish-github-release:\n')), release.slice(release.indexOf('\n  publish-github-release:\n')) + job('publish-npm'))), 'WF-RELEASE-IDENTITY'],
    ['an unnamed job', withRelease(release.replace(/(\n  pack-release:\n) {4}name:.*\n/, '$1')), 'WF-RELEASE-IDENTITY'],
    ['no software bill of materials', withRelease(once(release, sbom, '')), 'WF-RELEASE-EVIDENCE'],
    ['the software bill of materials built twice', withRelease(once(release, sbom, sbom + sbom)), 'WF-RELEASE-EVIDENCE'],
    ['the release bill of materials bound before the template lock', withRelease(lockAndBom), 'WF-RELEASE-EVIDENCE'],
    ['the release set digest not exported', withRelease(once(release, 'release_set_sha256: ${{ steps.release_set.outputs.sha256 }}', "release_set_sha256: ''")), 'WF-RELEASE-EVIDENCE'],
    ['a retired finalizer step', withRelease(`${release}      - run: node scripts/tools/release-npm-promote.mjs\n`), 'WF-RELEASE-LEGACY'],
    ['the retired finalizer workflow', [{ ...base, '.github/workflows/release-finalize.yml': 'on:\n  workflow_dispatch:\njobs: {}\n' }], 'WF-RELEASE-LEGACY'],
    ['a publisher that skips the token check', [base, once(trustedPublisher, '  assertTokenlessNpmEnvironment(process.env)\n', '')], 'WF-TRUSTED-PUBLISH'],
    ['a publisher that compares with a moving main', [base, `${trustedPublisher}\nawait api('git/ref/heads/main')\n`], 'WF-TRUSTED-PUBLISH'],
    ['a publisher that skips the tag readback', [base, trustedPublisher.replaceAll('readTagVersions(npmCli, context.ordered, context.targetTag)', 'new Map()')], 'WF-TRUSTED-PUBLISH'],
    ['a GitHub Release that is still mutable', [base, trustedPublisher, once(trustedGithubPublisher, 'state.isImmutable !== true', 'false')], 'WF-RELEASE-EVIDENCE'],
    ['a repository without immutable releases', [base, trustedPublisher, trustedGithubPublisher, once(trustedOrchestrator, 'repos/${repository}/immutable-releases', 'repos/${repository}')], 'WF-RELEASE-EVIDENCE'],
  ]) {
    const rules = audit(...args).filter(finding => /release(?:-finalize)?\.yml$/.test(finding.file)).map(finding => finding.rule)
    assert.ok(rules.includes(rule), `${name}: expected ${rule}, got ${rules.join(', ') || 'nothing'}`)
  }
})

// ── 0.1.0-beta.164 hotfix(BL-514 規格核對必修):release.yml 打包 → matrix 驗證(0.1.0-beta.166 起四格)→ 發布 ──────────────────────────
// 兩面:現行 release.yml 綠;拿掉 publish-npm 對驗證 job 的 needs、發布 job 自己重新打包、matrix 少一格、驗證格拿到 id-token → 各自指名紅。
// 「拿掉 needs」同時讓 GOV-NPM-PUBLISH-001(auditNpmPublishVerification,同一支判定)紅:見下方 DS release 那幾題。
const releaseVerifyNeeds = '    needs: [resolve-release-request, pack-release, verify-release-install]\n'
const releaseWithoutVerifyNeed = (release) => {
  assert.equal(release.split(releaseVerifyNeeds).length, 2, 'publish-npm must need verify-release-install on exactly one line')
  return release.replace(releaseVerifyNeeds, '    needs: [resolve-release-request, pack-release]\n')
}
const releaseRules = (sources) => audit(sources).filter(finding => finding.file === '.github/workflows/release.yml').map(finding => finding.rule)

test('release.yml split: the current pack → verify matrix → publish shape is green', () => {
  assert.deepEqual(releaseRules(base), [])
})

test('release.yml split: publish-npm without verify-release-install in needs is red', () => {
  const findings = audit({ ...base, '.github/workflows/release.yml': releaseWithoutVerifyNeed(base['.github/workflows/release.yml']) })
  assert.ok(findings.some(finding => finding.rule === 'WF-RELEASE-VERIFY' && /publish-npm must need verify-release-install/.test(finding.message)), JSON.stringify(findings))
})

test('release.yml split: the publish job re-packing or rebuilding on its own is red', () => {
  const release = base['.github/workflows/release.yml']
  const publishStep = '      - name: Publish through npm Trusted Publishing and verify registry provenance\n'
  assert.equal(release.split(publishStep).length, 2)
  for (const repack of [
    '      - name: Pack again inside the publish job\n        run: node scripts/tools/run-verified-npm.mjs -- pack ./packages/design-system --pack-destination release-artifacts --json --ignore-scripts\n\n',
    '      - name: Pack again inside the publish job\n        run: npm pack ./packages/design-system --pack-destination release-artifacts\n\n',
    '      - name: Rebuild inside the publish job\n        run: npm run --silent build:lib\n\n',
  ]) {
    const rules = releaseRules({ ...base, '.github/workflows/release.yml': release.replace(publishStep, `${repack}${publishStep}`) })
    assert.ok(rules.includes('WF-RELEASE-EVIDENCE'), `${repack.trim()}: ${rules.join(', ')}`)
  }
  // 發布 job 不先以 pack-release 的 digest 重驗,直接發
  const noDigest = release.replace(
    '          --expected "${{ needs.pack-release.outputs.release_set_sha256 }}"\n\n      - name: Publish through npm Trusted Publishing',
    '          --expected "$UNBOUND_DIGEST"\n\n      - name: Publish through npm Trusted Publishing',
  )
  assert.notEqual(noDigest, release)
  assert.ok(releaseRules({ ...base, '.github/workflows/release.yml': noDigest }).includes('WF-RELEASE-EVIDENCE'))
})

test('release.yml split: a matrix missing a mode or a round, or a verification cell holding id-token, is red', () => {
  const release = base['.github/workflows/release.yml']
  for (const [from, to] of [
    ['        mode: [https-open, http-closed]\n', '        mode: [https-open]\n'],
    ['        round: [fresh, upgrade]\n', '        round: [fresh]\n'],
  ]) {
    assert.equal(release.split(from).length, 2, from)
    assert.ok(releaseRules({ ...base, '.github/workflows/release.yml': release.replace(from, to) }).includes('WF-RELEASE-VERIFY'), to)
  }
  const verifyPermissions = '    timeout-minutes: 25\n    permissions:\n      contents: read\n    strategy:\n'
  assert.equal(release.split(verifyPermissions).length, 2)
  const oidcCell = release.replace(verifyPermissions, '    timeout-minutes: 25\n    permissions:\n      contents: read\n      id-token: write\n    strategy:\n')
  assert.ok(releaseRules({ ...base, '.github/workflows/release.yml': oidcCell }).includes('WF-RELEASE-PRIVILEGE'))
})

// ── 模式退場兩階段做完(0.1.0-beta.167 第一階段 → 0.1.0-beta.168 BL-565 第二階段):ci.yml verify-authority-candidate 用受保護 main 的
// 這支檢查驗候選 release.yml。現行形狀(兩種、不帶 --retired-mode-alias)在 main(0.1.0-beta.167,收兩種形狀)與這一版都綠;
// 上一版四種的 matrix、還帶 --retired-mode-alias → 紅;兩階段的骨架(installModes.previous)留給下一次退場:縮掉一種沒列 RETIRED_MODE_IDS → 紅。
const legacyMatrix = '        mode: [https-auth, http-closed, official-direct, official-proxy]\n'
const currentMatrix = '        mode: [https-open, http-closed]\n'
const aliasCommands = [
  '--isolation-self-check --mode="$MODE"\n',
  '--candidate="$candidates" --mode="$MODE" --round="$ROUND"\n',
]
const withAlias = (release, which = aliasCommands) => which.reduce((text, command) => {
  assert.equal(text.split(command).length, 2, command)
  return text.replace(command, command.replace('\n', ' --retired-mode-alias\n'))
}, release)
const legacyRelease = (release) => {
  assert.equal(release.split(currentMatrix).length, 2, 'release.yml 第二階段的 matrix 是現行兩種')
  return withAlias(release).replace(currentMatrix, legacyMatrix)
}
// 受保護 main(0.1.0-beta.167)跑這支時的表:現行兩種、上一版四種、三種退場代號各有接手模式
const LEGACY_MODE_IDS = ['https-auth', 'http-closed', 'official-direct', 'official-proxy']
const modesAs167 = { current: [...MODE_IDS], previous: LEGACY_MODE_IDS, retired: { ...RETIRED_MODE_IDS } }
const verifyFindings = (sources, installModes) => auditWorkflowSources(sources, {
  rootNpmrc: npmrc, releaseNpmPublisher: trustedPublisher, releaseGithubPublisher: trustedGithubPublisher, releaseOrchestrator: trustedOrchestrator, ...(installModes ? { installModes } : {}),
}).filter(finding => finding.rule === 'WF-RELEASE-VERIFY')

test('mode retirement phase 2: the current release.yml (two modes, no alias) passes this check and protected main (0.1.0-beta.167) as trusted', () => {
  assert.deepEqual(MODE_IDS, ['https-open', 'http-closed'])
  const release = base['.github/workflows/release.yml']
  assert.equal(release.split(currentMatrix).length, 2, 'release.yml matrix.mode 是現行兩種')
  assert.ok(!release.split('\n').some(line => !/^\s*#/.test(line) && line.includes('--retired-mode-alias')), 'release.yml 的指令不再帶 --retired-mode-alias(註解裡的沿革不算)')
  assert.deepEqual(verifyFindings(base), [])
  assert.deepEqual(verifyFindings(base, modesAs167), [], 'main 那一版的表(收兩種形狀)也收這個候選 —— 第二階段不自鎖')
})

test('mode retirement phase 2: the legacy four-mode matrix and --retired-mode-alias are red now', () => {
  const release = base['.github/workflows/release.yml']
  const legacy = verifyFindings({ ...base, '.github/workflows/release.yml': legacyRelease(release) })
  assert.ok(legacy.some(finding => /matrix\.mode must be exactly \[https-open, http-closed\](?! \(or)/.test(finding.message)), JSON.stringify(legacy))
  for (const which of [[aliasCommands[0]], [aliasCommands[1]]]) {
    const alias = verifyFindings({ ...base, '.github/workflows/release.yml': withAlias(release, which) })
    assert.ok(alias.some(finding => /--retired-mode-alias was retired in 0\.1\.0-beta\.168/.test(finding.message)), `${which[0].trim()}:${JSON.stringify(alias)}`)
  }
  // 對照:main(0.1.0-beta.167)的表還收第一階段那份 —— 紅是這一版的檢查判的,不是兩邊都紅
  assert.deepEqual(verifyFindings({ ...base, '.github/workflows/release.yml': legacyRelease(release) }, modesAs167).filter(finding => /matrix\.mode must be exactly/.test(finding.message)), [])
})

test('mode retirement skeleton (kept for the next retirement): a mode dropped without a RETIRED_MODE_IDS entry is red', () => {
  const { 'official-proxy': _dropped, ...partial } = RETIRED_MODE_IDS
  const unlisted = verifyFindings(base, { current: [...MODE_IDS], previous: LEGACY_MODE_IDS, retired: partial })
  assert.ok(unlisted.some(finding => /mode official-proxy was dropped .* without a RETIRED_MODE_IDS entry/.test(finding.message)), JSON.stringify(unlisted))
  const wrongSuccessor = verifyFindings(base, { current: [...MODE_IDS], previous: LEGACY_MODE_IDS, retired: { ...RETIRED_MODE_IDS, 'official-proxy': 'official-direct' } })
  assert.ok(wrongSuccessor.some(finding => /mode official-proxy was dropped/.test(finding.message)), '接手模式要在現行表裡')
  const neither = verifyFindings({ ...base, '.github/workflows/release.yml': base['.github/workflows/release.yml'].replace(currentMatrix, '        mode: [https-open, http-closed, official-direct]\n') }, modesAs167)
  assert.ok(neither.some(finding => /matrix\.mode must be exactly \[https-open, http-closed\] \(or, while protected main still expects it, the previous/.test(finding.message)), JSON.stringify(neither))
})

// ── BL-514(0.1.0-beta.164):發布到 npm 之前的共用安裝驗證(GOV-NPM-PUBLISH-001)────────────────────────────────
// 判定只住 scripts/governance-check.mjs(產品 repo 的 governance:check 跑同一支);DS 自己的 workflows 由 auditRepository
// 以 --npm-publish-verification 呼叫同一支。這裡的 fixture 三面(有發布沒呼叫 → 紅 / 有呼叫 → 綠 / 沒發布 → 不適用)、
// 「之前」與「失敗擋得住」的各種寫法、DS release.yml 的寫法、YAML 子集與 js-yaml 逐檔一致,以及拿掉判定之後這些測試必紅(突變)。
const repositoryRoot = join(import.meta.dirname, '../..')
const governanceCheckPath = join(repositoryRoot, 'scripts/governance-check.mjs')
const verifierLine = 'node scripts/verify-registry-install.mjs --candidate=<the .tgz file(s) it publishes, comma-separated>'
const PIN = '34e114876b0b11c390a56381ad16ebd13914f8d5'
// workspace 產品發版流程的形狀(換掉產品名;發布寫法照原檔:dry-run 預演、stage 首版、Trusted Publishing、token)
const productRelease = (verifyStep = '') => `name: Product package release
on:
  workflow_dispatch:
    inputs:
      action:
        type: choice
        default: rehearsal
        options: [rehearsal, publish]
permissions:
  contents: read
jobs:
  release:
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-24.04
    permissions:
      contents: read
      id-token: write
    steps:
      - uses: actions/checkout@${PIN} # v4
        with:
          persist-credentials: false
      - run: npm ci --ignore-scripts
      - name: Pack
        run: |
          npx --no-install npm pack "$RUNNER_TEMP/package" --pack-destination "$RUNNER_TEMP" --ignore-scripts --json > "$RUNNER_TEMP/pack.json"
          echo "TARBALL=$RUNNER_TEMP/$(jq -r '.[0].filename' "$RUNNER_TEMP/pack.json")" >> "$GITHUB_ENV"
${verifyStep}      - name: Rehearsal (npm publish --dry-run)
        if: inputs.action == 'rehearsal'
        run: |
          npx --no-install npm publish "$TARBALL" --registry "$REGISTRY" --dry-run
          echo "### Rehearsal passed: \\"publish\\" will run npm publish" >> "$GITHUB_STEP_SUMMARY"
      - name: Stage the first version
        if: inputs.action == 'publish' && steps.how.outputs.how == 'stage'
        run: |
          rc="$RUNNER_TEMP/stage.npmrc"
          npx --no-install npm stage publish "$TARBALL" --access restricted --userconfig "$rc"
      - name: Publish (Trusted Publishing)
        if: inputs.action == 'publish' && steps.how.outputs.how == 'trusted'
        run: npx --no-install npm publish "$TARBALL" --registry "$REGISTRY" --json > "$RUNNER_TEMP/publish.json"
      - name: Publish (token)
        if: inputs.action == 'publish' && steps.how.outputs.how == 'token'
        env:
          NPM_PUBLISH_TOKEN: \${{ secrets.NPM_PUBLISH_TOKEN }}
        run: |
          if [ -z "$NPM_PUBLISH_TOKEN" ]; then
            echo "::error::the NPM_PUBLISH_TOKEN secret is not set"; exit 1
          fi
          npx --no-install npm publish "$TARBALL" --registry "$REGISTRY" --userconfig "$RUNNER_TEMP/publish.npmrc" --json > "$RUNNER_TEMP/publish.json"
`
const productVerifyStep = `      - name: Shared install verification
        if: inputs.action != 'check-install'
        run: node scripts/verify-registry-install.mjs --candidate="$TARBALL" \${PREVIOUS_TARBALL:+--previous="$PREVIOUS_TARBALL"}
`
// 單一 job 的小 workflow:steps 照順序寫入
const oneJob = (steps, { jobExtra = '' } = {}) => `on: workflow_dispatch
jobs:
  release:
    runs-on: ubuntu-24.04
${jobExtra}    steps:
${steps.map((step) => step.replace(/^/gm, '      ')).join('\n')}
`
function publishRepository(t, files) {
  const directory = realpathSync(mkdtempSync(join(tmpdir(), 'npm-publish-verification-')))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(directory, path)), { recursive: true })
    writeFileSync(join(directory, path), text)
  }
  return directory
}
// 子行程要跑的臨時程式都住固定路徑:突變測試的 checker(每個突變依序覆寫同一個檔,下方 mutants 那題)與抽出來的 YAML 子集(YAML 那題)。
// harness 來源審查器(infra/governance/lib/harness-source-inventory.mjs)只認 node 參數是寫死的字串或 `'--', <追得到的 const 路徑>`
//(nodePreScriptArgvState;函式參數傳進來的路徑 = unreviewable Node pre-script argv),也不准 import() 非寫死的路徑(dynamic module loading)
// —— 兩條都會讓治理控制面與夜間 harness 整支紅(0.1.0-beta.164 hotfix)。
const scratchCheckerRoot = realpathSync(mkdtempSync(join(tmpdir(), 'npm-publish-checker-scratch-')))
const mutantCheckerPath = join(scratchCheckerRoot, 'scripts', 'governance-check.mjs')
const yamlSubsetRunnerPath = join(scratchCheckerRoot, 'yaml-subset-runner.mjs')
after(() => rmSync(scratchCheckerRoot, { recursive: true, force: true }))
function judgePublishes(directory, { mutant = false } = {}) {
  const run = spawnSync(process.execPath, ['--', mutant ? mutantCheckerPath : governanceCheckPath, '--repo', directory, '--npm-publish-verification', '--json'], { encoding: 'utf8' })
  assert.ok([0, 1].includes(run.status), `the judgment must run (exit ${run.status}): ${run.stderr}`)
  const report = JSON.parse(run.stdout)
  assert.equal(report.ok, run.status === 0)
  return report
}
// 產品 repo 的 governance:check 走的是完整模式(不帶 --npm-publish-verification):GOV-NPM-PUBLISH-001 要經 governance-check.mjs
// 「完整檢查照樣跑同一支」那段接進診斷。這裡只看那一條規則;fixture 不是受管 repo,其他規則的紅與本題無關。
function judgeFullCheck(directory, { mutant = false } = {}) {
  const run = spawnSync(process.execPath, ['--', mutant ? mutantCheckerPath : governanceCheckPath, '--repo', directory, '--json', '--hooks-off'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  assert.ok([0, 1].includes(run.status), `the full check must run (exit ${run.status}): ${run.stderr}`)
  const report = JSON.parse(run.stdout)
  assert.equal(report.ok, run.status === 0)
  return report
}
const expectUnverified = (report, steps) => {
  assert.equal(report.ok, false, JSON.stringify(report.publishes))
  assert.deepEqual(report.publishes.filter((publish) => !publish.verified).map((publish) => publish.step).sort(), [...steps].sort())
  for (const diagnostic of report.diagnostics) {
    assert.equal(diagnostic.ruleId, 'GOV-NPM-PUBLISH-001')
    assert.ok(diagnostic.message.includes(verifierLine), `the message must spell out the line to add: ${diagnostic.message}`)
  }
}
const expectVerified = (report) => {
  assert.equal(report.ok, true, JSON.stringify(report.diagnostics, null, 2))
  assert.equal(report.applicable, true)
  assert.ok(report.publishSteps > 0 && report.publishes.every((publish) => publish.verified))
}
const productPublishSteps = ['Stage the first version', 'Publish (Trusted Publishing)', 'Publish (token)']

test('GOV-NPM-PUBLISH-001 fixture: a product release that publishes without the shared verification is red; adding the line turns it green; no publish is not applicable', (t) => {
  const red = judgePublishes(publishRepository(t, { '.github/workflows/release.yml': productRelease() }))
  expectUnverified(red, productPublishSteps)
  assert.equal(red.publishes.some((publish) => publish.step.startsWith('Rehearsal')), false, '--dry-run is not a publish')
  expectVerified(judgePublishes(publishRepository(t, { '.github/workflows/release.yml': productRelease(productVerifyStep) })))
  const none = judgePublishes(publishRepository(t, {
    '.github/workflows/audit.yml': readFileSync('template/ds-product-template/.github/workflows/audit.yml', 'utf8'),
    '.github/workflows/sync-design-system.yml': readFileSync('template/ds-product-template/.github/workflows/sync-design-system.yml', 'utf8'),
    '.github/workflows/dry.yml': oneJob(['- run: npm publish ./pkg.tgz --dry-run']),
  }))
  assert.deepEqual([none.ok, none.applicable, none.publishSteps], [true, false, 0])
  const noWorkflows = judgePublishes(publishRepository(t, { 'package.json': '{}' }))
  assert.deepEqual([noWorkflows.ok, noWorkflows.applicable], [true, false])
})

test('GOV-NPM-PUBLISH-001 recognizes the DS release workflow (node script that calls npm publish) and requires the line before it', (t) => {
  const release = readFileSync('.github/workflows/release.yml', 'utf8')
  const publisher = readFileSync('scripts/tools/release-npm-publish.mjs', 'utf8')
  const current = judgePublishes(publishRepository(t, { '.github/workflows/release.yml': release, 'scripts/tools/release-npm-publish.mjs': publisher }))
  expectVerified(current)
  assert.deepEqual(current.publishes.map((publish) => publish.forms), [['node scripts/tools/release-npm-publish.mjs (calls npm publish)']])
  // 0.1.0-beta.164 hotfix 起驗證在另一個 job(matrix),publish-npm 經 needs 認它:拿掉那一條 needs → 紅(驗證 job 還在檔裡也一樣)
  const withoutVerification = releaseWithoutVerifyNeed(release)
  expectUnverified(judgePublishes(publishRepository(t, { '.github/workflows/release.yml': withoutVerification, 'scripts/tools/release-npm-publish.mjs': publisher })), ['Publish through npm Trusted Publishing and verify registry provenance'])
  // 只認字面 npm publish 的判定會把這個流程當成「不適用」:發布腳本不在 → 認不出是發布
  const unseen = judgePublishes(publishRepository(t, { '.github/workflows/release.yml': withoutVerification }))
  assert.equal(unseen.applicable, false)
})

test('GOV-NPM-PUBLISH-001 "before": earlier step, same-line &&, a needed job (transitively) count; later steps, unrelated jobs, and failure-proof publishes do not', (t) => {
  const verify = '- run: node scripts/verify-registry-install.mjs --candidate=dist/app.tgz'
  const publish = '- name: Publish\n  run: npm publish dist/app.tgz'
  expectUnverified(judgePublishes(publishRepository(t, { '.github/workflows/r.yml': oneJob([publish, verify]) })), ['Publish'])
  expectVerified(judgePublishes(publishRepository(t, { '.github/workflows/r.yml': oneJob(['- name: Publish\n  run: node scripts/verify-registry-install.mjs --candidate=dist/app.tgz && npm publish dist/app.tgz']) })))
  expectVerified(judgePublishes(publishRepository(t, { '.github/workflows/r.yml': oneJob(['- name: Publish\n  run: |\n    node scripts/verify-registry-install.mjs --candidate=dist/app.tgz\n    npm publish dist/app.tgz']) })))
  expectUnverified(judgePublishes(publishRepository(t, { '.github/workflows/r.yml': oneJob(['- name: Publish\n  run: |\n    npm publish dist/app.tgz\n    node scripts/verify-registry-install.mjs --candidate=dist/app.tgz']) })), ['Publish'])
  expectUnverified(judgePublishes(publishRepository(t, { '.github/workflows/r.yml': oneJob([verify, '- name: Publish\n  if: always()\n  run: npm publish dist/app.tgz']) })), ['Publish'])
  const jobs = (publishJob, verifyJob = '') => `on: workflow_dispatch
jobs:
  verify:
    runs-on: ubuntu-24.04
${verifyJob}    steps:
      ${verify}
  build:
    needs: verify
    runs-on: ubuntu-24.04
    steps:
      - run: npm pack
  publish:
${publishJob}    runs-on: ubuntu-24.04
    steps:
      - name: Publish
        run: npm publish dist/app.tgz
`
  expectVerified(judgePublishes(publishRepository(t, { '.github/workflows/r.yml': jobs('    needs: verify\n') })))
  expectVerified(judgePublishes(publishRepository(t, { '.github/workflows/r.yml': jobs('    needs: [build]\n') })))
  expectUnverified(judgePublishes(publishRepository(t, { '.github/workflows/r.yml': jobs('') })), ['Publish'])
  expectUnverified(judgePublishes(publishRepository(t, { '.github/workflows/r.yml': jobs('    needs: verify\n    if: always()\n') })), ['Publish'])
  expectUnverified(judgePublishes(publishRepository(t, { '.github/workflows/r.yml': jobs('    needs: verify\n', '    continue-on-error: true\n') })), ['Publish'])
  // 同一個驗證寫在另一個 workflow 檔:每個檔各自判
  expectUnverified(judgePublishes(publishRepository(t, {
    '.github/workflows/verify.yml': oneJob([verify]),
    '.github/workflows/publish.yml': oneJob([publish]),
  })), ['Publish'])
})

test('GOV-NPM-PUBLISH-001 counts a call only when its failure stops the publish', (t) => {
  const publish = '- name: Publish\n  run: npm publish dist/app.tgz'
  const call = 'node scripts/verify-registry-install.mjs --candidate=dist/app.tgz'
  const shellsThatSkip = ['bash -n {0}', 'bash -en {0}', 'bash -o noexec {0}', 'true {0}', 'cat {0}', 'bash -c true {0}', 'bash -s {0}', '/bin/bash', 'python', '${{ matrix.shell }}']
  const files = { 'scripts/verify.sh': `#!/bin/sh\nset -e\n${call}\n` }
  const red = {
    '|| true': [`- run: ${call} || true`],
    'continue-on-error': [`- run: ${call}\n  continue-on-error: true`],
    'if condition': [`- run: |\n    if ${call}; then echo ok; fi`],
    'pipe without pipefail': [`- run: ${call} | tee verify.log`],
    'set +e': [`- run: |\n    set +e\n    ${call}\n    echo done`],
    'after another command': [`- run: cd packages/app && ${call}`],
    background: [`- run: ${call} &`],
    'never runs': [`- run: ${call}\n  if: false`],
    'no candidate': ['- run: node scripts/verify-registry-install.mjs'],
    'pwsh not last': [`- shell: pwsh\n  run: |\n    ${call}\n    Write-Output done`],
    // 那個 shell 根本不跑這段:只查語法、什麼都不做、跑別的東西、讀不出會不會跑 —— 步驟自己寫的
    ...Object.fromEntries(shellsThatSkip.map((shell) => [`shell ${shell}`, [`- shell: '${shell}'\n  run: ${call}`]])),
    'set -n': [`- run: |\n    set -n\n    ${call}`],
    'set -o noexec': [`- run: |\n    set -o noexec\n    ${call}`],
    'after exit': [`- run: |\n    exit 0\n    ${call}`],
    'nested bash -n file': ['- run: bash -n scripts/verify.sh'],
    'nested bash -nc': [`- run: bash -nc '${call}'`],
  }
  for (const [label, steps] of Object.entries(red)) {
    const report = judgePublishes(publishRepository(t, { ...files, '.github/workflows/r.yml': oneJob([...steps, publish]) }))
    assert.equal(report.ok, false, `${label}: ${JSON.stringify(report.publishes)}`)
  }
  // 同一個 shell 寫在 job 或整份的預設也一樣;步驟寫空字串 = 沒寫,退回預設
  for (const shell of shellsThatSkip) for (const [where, text] of [
    ['job defaults', oneJob([`- run: ${call}`, publish], { jobExtra: `    defaults:\n      run:\n        shell: '${shell}'\n` })],
    ['workflow defaults', `defaults:\n  run:\n    shell: '${shell}'\n${oneJob([`- run: ${call}`, publish])}`],
    ['job defaults under an empty step shell', oneJob([`- shell: ''\n  run: ${call}`, publish], { jobExtra: `    defaults:\n      run:\n        shell: '${shell}'\n` })],
  ]) {
    const report = judgePublishes(publishRepository(t, { '.github/workflows/r.yml': text }))
    assert.equal(report.ok, false, `${where} ${shell}: ${JSON.stringify(report.publishes)}`)
    assert.ok(report.diagnostics[0].evidence.includes(shell), `${where} ${shell}: ${JSON.stringify(report.diagnostics)}`)
  }
  const missing = judgePublishes(publishRepository(t, { '.github/workflows/r.yml': oneJob([red['no candidate'][0], publish]) }))
  assert.ok(missing.diagnostics[0].evidence.includes('without --candidate'), JSON.stringify(missing.diagnostics))
  const green = {
    '|| exit 1': [`- run: ${call} || exit 1`],
    'shell: bash pipe (pipefail)': [`- shell: bash\n  run: ${call} | tee verify.log`],
    'set -euo pipefail pipe': [`- run: |\n    set -euo pipefail\n    ${call} | tee verify.log`],
    'env -u wrapper': [`- run: env -u ACTIONS_ID_TOKEN_REQUEST_TOKEN ${call}`],
    'quoted candidate': ['- run: node ./scripts/verify-registry-install.mjs --candidate "$TARBALL"'],
    'working-directory': ['- working-directory: apps/app\n  run: node ../../scripts/verify-registry-install.mjs --candidate=app.tgz'],
    // 會照跑整段的 shell 不誤擋
    ...Object.fromEntries(['bash', 'sh', 'pwsh', 'bash -eo pipefail {0}', 'bash --noprofile --norc -euo pipefail {0}', '/bin/bash -e {0}', 'bash -el {0}', 'bash -Eeuo pipefail {0}'].map((shell) => [`shell ${shell}`, [`- shell: '${shell}'\n  run: ${call}`]])),
    'conditional exit before it': [`- run: |\n    if [ -z "$TARBALL" ]; then exit 1; fi\n    test -f dist/app.tgz || exit 1\n    ${call}`],
    'empty shell': [`- shell: ''\n  run: ${call}`],
    'nested bash file': ['- run: bash scripts/verify.sh -n'],
    'nested bash -c': [`- run: bash -ec '${call}'`],
  }
  for (const [label, steps] of Object.entries(green)) {
    const report = judgePublishes(publishRepository(t, { ...files, '.github/workflows/r.yml': oneJob([...steps, publish]) }))
    assert.equal(report.ok, true, `${label}: ${JSON.stringify(report.diagnostics)}`)
  }
})

test('GOV-NPM-PUBLISH-001 recognizes the common publish forms and expands npm scripts and repository scripts', (t) => {
  const forms = {
    'pnpm -r publish': '- run: pnpm -r publish --no-git-checks',
    'yarn npm publish': '- run: yarn npm publish --tolerate-republish',
    'yarn workspaces foreach npm publish': '- run: yarn workspaces foreach -A npm publish',
    'changeset publish': '- run: npx changeset publish',
    'semantic-release': '- run: npx semantic-release',
    'lerna publish': '- run: npx lerna publish from-package --yes',
    'bun publish': '- run: bun publish',
    'xargs npm publish': '- run: ls dist/*.tgz | xargs -n1 npm publish',
    'npm exec npm publish': '- run: npm exec --yes -- npm@11 publish dist/app.tgz',
    'publish inside $()': '- run: out="$(npm publish dist/app.tgz --json)"',
    'JS-DevTools/npm-publish': `- uses: JS-DevTools/npm-publish@${PIN}\n  with:\n    token: \${{ secrets.NPM_TOKEN }}`,
    'changesets/action publish': `- uses: changesets/action@${PIN}\n  with:\n    publish: npm run release`,
    'npm run release': '- run: npm run release',
    'node spawnSync': '- run: node scripts/release.mjs',
    'node spawnSync after a string that contains /*': '- run: node scripts/release-glob.mjs',
    'shell file': '- run: bash scripts/release.sh',
  }
  const files = {
    'package.json': JSON.stringify({ scripts: { release: 'npm run build && npm publish dist/app.tgz', build: 'tsc -b', guarded: 'node scripts/verify-registry-install.mjs --candidate=dist/app.tgz && npm publish dist/app.tgz', 'pre-checked': 'npm publish dist/app.tgz', 'prepre-checked': 'node scripts/verify-registry-install.mjs --candidate=dist/app.tgz' } }),
    'scripts/release.mjs': "import { spawnSync } from 'node:child_process'\nconst result = spawnSync('npm', ['publish', process.argv[2]], { stdio: 'inherit' })\nprocess.exit(result.status ?? 1)\n",
    // 註解記號在字串裡、發布在後面(BL-817 同族):以前從 'dist/*.tgz' 一路剝到下一個註解結尾,整段發布看不到、判成不發布
    'scripts/release-glob.mjs': "import { spawnSync } from 'node:child_process'\nimport { globSync } from 'node:fs'\nfor (const file of globSync('dist/*.tgz')) {\n  const result = spawnSync('npm', ['publish', file], { stdio: 'inherit' })\n  if (result.status !== 0) process.exit(1)\n}\n/* 全部發完 */\n",
    'scripts/comment-only.mjs': "// spawnSync('npm', ['publish', file])\n/* spawnSync('npm', ['publish', file]) */\nconsole.log('ok')\n",
    'scripts/release.sh': '#!/bin/sh\nset -e\nnpm publish dist/app.tgz\n',
    'scripts/notice.mjs': "console.log('next: run npm publish yourself')\nconst forbidden = ['publish', 'dist-tag']\nif (!['publish', 'owner'].includes(process.argv[2])) process.exit(0)\n",
  }
  for (const [label, step] of Object.entries(forms)) {
    const report = judgePublishes(publishRepository(t, { ...files, '.github/workflows/r.yml': oneJob([step]) }))
    assert.equal(report.ok, false, `${label} must be recognized as a publish: ${JSON.stringify(report)}`)
  }
  const notPublishing = {
    'changesets/action without publish': `- uses: changesets/action@${PIN}\n  with:\n    version: npm run version`,
    'message and deny-list only': '- run: node scripts/notice.mjs',
    'comment only': '- run: node scripts/comment-only.mjs',
    'echo text': '- run: echo "run npm publish later"',
    'heredoc text': "- run: |\n    cat <<'EOF' > notes.md\n    npm publish dist/app.tgz\n    EOF",
    'semantic-release dry run': '- run: npx semantic-release --dry-run',
  }
  for (const [label, step] of Object.entries(notPublishing)) {
    const report = judgePublishes(publishRepository(t, { ...files, '.github/workflows/r.yml': oneJob([step]) }))
    assert.deepEqual([report.ok, report.applicable], [true, false], `${label} is not a publish: ${JSON.stringify(report)}`)
  }
  expectVerified(judgePublishes(publishRepository(t, { ...files, '.github/workflows/r.yml': oneJob(['- run: npm run guarded']) })))
  expectVerified(judgePublishes(publishRepository(t, { ...files, '.github/workflows/r.yml': oneJob(['- run: npm run pre-checked']) })))
})

test('GOV-NPM-PUBLISH-001 treats a workflow it cannot read as an instrument failure, not as not applicable', (t) => {
  for (const text of ['on: push\njobs:\n\tbuild:\n\t\truns-on: x\n', 'jobs:\n  a:\n    steps:\n      - run: "unterminated\n', 'jobs: [a, b]\n']) {
    const report = judgePublishes(publishRepository(t, { '.github/workflows/broken.yml': text }))
    assert.equal(report.ok, false)
    assert.match(report.diagnostics[0].message, /cannot be (read|checked)|instrument failure/)
  }
  // 腳本一層叫一層超過讀取深度、或 npm run 讀到壞掉的 package.json:沒讀完 ≠ 沒有發布,同樣擋(儀器失效)
  const chain = Object.fromEntries(Array.from({ length: 9 }, (_, index) => [`scripts/step-${index}.sh`, index === 8 ? '#!/bin/sh\nnpm publish dist/app.tgz\n' : `#!/bin/sh\nset -e\nsh scripts/step-${index + 1}.sh\n`]))
  const deep = judgePublishes(publishRepository(t, { ...chain, '.github/workflows/r.yml': oneJob(['- name: Release\n  run: sh scripts/step-0.sh']) }))
  assert.equal(deep.ok, false)
  assert.match(deep.diagnostics[0].evidence, /levels deep/)
  const shallow = judgePublishes(publishRepository(t, { ...chain, '.github/workflows/r.yml': oneJob(['- name: Release\n  run: sh scripts/step-4.sh']) }))
  expectUnverified(shallow, ['Release'])
  const brokenPackage = judgePublishes(publishRepository(t, { 'package.json': '{ "scripts": ', '.github/workflows/r.yml': oneJob(['- run: npm run release']) }))
  assert.equal(brokenPackage.ok, false)
  assert.match(brokenPackage.diagnostics[0].evidence, /not valid JSON/)
})

test('GOV-NPM-PUBLISH-001 YAML subset reads every workflow in this repository exactly as js-yaml does', async () => {
  const source = readFileSync(governanceCheckPath, 'utf8')
  const start = source.indexOf('const workflowLineKey = Symbol(')
  const end = source.indexOf('function shellCommands(')
  assert.ok(start > 0 && end > start, 'the YAML subset must stay between workflowLineKey and shellCommands')
  // 抽出的子集在子行程裡讀:從標準輸入收 [標籤, 文字],輸出 [標籤, 讀出來的值](undefined 寫成 null,與 normalize 同義)
  writeFileSync(yamlSubsetRunnerPath, `import { readFileSync } from 'node:fs'\n${source.slice(start, end)}\n`
    + "const texts = JSON.parse(readFileSync(0, 'utf8'))\n"
    + 'process.stdout.write(JSON.stringify(texts.map(([label, text]) => [label, parseWorkflowYaml(text)]), (key, value) => (value === undefined ? null : value)))\n')
  const { load } = await import('js-yaml')
  const normalize = (value) => {
    if (value === null || value === undefined) return null
    if (Array.isArray(value)) return value.map(normalize)
    if (typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, normalize(item)]))
    const text = String(value)
    return text === '' || text === '~' || text === 'null' ? null : text
  }
  const texts = ['.github/workflows', 'template/ds-product-template/.github/workflows'].flatMap((folder) => readdirSync(folder)
    .filter((name) => /\.ya?ml$/.test(name)).map((name) => [`${folder}/${name}`, readFileSync(join(folder, name), 'utf8')]))
  texts.push(['product release fixture', productRelease(productVerifyStep)])
  texts.push(['YAML forms', 'on:\n  push: {branches: [main, "release/*"]}\nanchors:\n  base: &base\n    a: \'it\'\'s\'\n  copy: *base\nfolded: >-\n  one\n  two\n\n  three\nliteral: |+\n  keep\n\nquoted: "a\\tb \\u00e9"\nplain: one\n  two\nlist:\n- a\n- - b\n  - c\n'])
  assert.ok(texts.length >= 17, `expected every repository workflow, got ${texts.length}`)
  const run = spawnSync(process.execPath, ['--', yamlSubsetRunnerPath], { input: JSON.stringify(texts), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  assert.equal(run.status, 0, `the extracted YAML subset must run: ${run.stderr}`)
  const parsed = new Map(JSON.parse(run.stdout))
  assert.equal(parsed.size, texts.length)
  for (const [label, text] of texts) assert.deepEqual(normalize(parsed.get(label)), normalize(load(text)), label)
})

test('GOV-NPM-PUBLISH-001 mutants: removing any part of the judgment turns these tests red', (t) => {
  const source = readFileSync(governanceCheckPath, 'utf8')
  const mutants = [
    {
      id: 'publish-detection-removed',
      from: "      if (sub === 'publish') return publish('npm publish')\n      if (sub === 'stage' && rest[1] === 'publish') return publish('npm stage publish')\n",
      to: '',
      files: { '.github/workflows/release.yml': productRelease() },
      expect: (report) => expectUnverified(report, productPublishSteps),
    },
    {
      id: 'order-ignored',
      from: 'info.analyzed.slice(0, index).some((earlier) => earlier.verifies)',
      to: 'info.analyzed.some((earlier) => earlier.verifies)',
      files: { '.github/workflows/r.yml': oneJob(['- name: Publish\n  run: npm publish dist/app.tgz', '- run: node scripts/verify-registry-install.mjs --candidate=dist/app.tgz']) },
      expect: (report) => expectUnverified(report, ['Publish']),
    },
    {
      id: 'blocking-ignored',
      from: 'verifies: runsScript && countable && analysis.failsScript }',
      to: "verifies: analysis.events.some((event) => event.kind === 'verify') }",
      files: { '.github/workflows/r.yml': oneJob(['- run: node scripts/verify-registry-install.mjs --candidate=dist/app.tgz || true', '- name: Publish\n  run: npm publish dist/app.tgz']) },
      expect: (report) => expectUnverified(report, ['Publish']),
    },
    {
      id: 'shell-that-does-not-run-ignored',
      from: 'verifies: runsScript && countable && analysis.failsScript }',
      to: 'verifies: countable && analysis.failsScript }',
      files: { '.github/workflows/r.yml': oneJob(["- shell: 'true {0}'\n  run: node scripts/verify-registry-install.mjs --candidate=dist/app.tgz", '- name: Publish\n  run: npm publish dist/app.tgz']) },
      expect: (report) => expectUnverified(report, ['Publish']),
    },
    {
      id: 'empty-step-shell-hides-the-default',
      from: 'const declaredShell = step.shell || jobDefaults.shell || workflowDefaults.shell',
      to: "const declaredShell = (step.shell === '' ? 'bash' : step.shell) || jobDefaults.shell || workflowDefaults.shell",
      files: { '.github/workflows/r.yml': oneJob(["- shell: ''\n  run: node scripts/verify-registry-install.mjs --candidate=dist/app.tgz", '- name: Publish\n  shell: bash\n  run: npm publish dist/app.tgz'], { jobExtra: "    defaults:\n      run:\n        shell: 'true {0}'\n" }) },
      expect: (report) => expectUnverified(report, ['Publish']),
    },
    {
      id: 'syntax-only-shell-ignored',
      from: 'const syntaxOnly = shellArgsSkipCommands(args)',
      to: 'const syntaxOnly = false',
      files: { 'scripts/verify.sh': 'set -e\nnode scripts/verify-registry-install.mjs --candidate=dist/app.tgz\n', '.github/workflows/r.yml': oneJob(['- run: bash -n scripts/verify.sh', '- name: Publish\n  run: npm publish dist/app.tgz']) },
      expect: (report) => expectUnverified(report, ['Publish']),
    },
    {
      id: 'node-script-publish-removed',
      from: 'events: javascriptPublishesToNpm(text, path) ?',
      to: 'events: false ?',
      files: { '.github/workflows/release.yml': releaseWithoutVerifyNeed(readFileSync('.github/workflows/release.yml', 'utf8')), 'scripts/tools/release-npm-publish.mjs': readFileSync('scripts/tools/release-npm-publish.mjs', 'utf8') },
      expect: (report) => expectUnverified(report, ['Publish through npm Trusted Publishing and verify registry provenance']),
    },
    // 剝註解改回一條正規式(BL-817 同族):'dist/*.tgz' 後面的發布整段看不到
    {
      id: 'comments-stripped-by-one-regex',
      from: 'code = maskComments(code, { path })',
      to: String.raw`code = code.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:'"\`])\/\/[^\n]*/g, '$1')`,
      files: { '.github/workflows/r.yml': oneJob(['- name: Publish\n  run: node scripts/release-glob.mjs']), 'scripts/release-glob.mjs': "import { spawnSync } from 'node:child_process'\nconst files = 'dist/*.tgz'\nspawnSync('npm', ['publish', files], { stdio: 'inherit' })\n/* 發完 */\n" },
      expect: (report) => expectUnverified(report, ['Publish']),
    },
    {
      id: 'judgment-removed',
      from: "  const directory = join(repoRoot, '.github', 'workflows')\n  let names\n",
      to: "  return result\n  const directory = join(repoRoot, '.github', 'workflows')\n  let names\n",
      files: { '.github/workflows/release.yml': productRelease() },
      expect: (report) => expectUnverified(report, productPublishSteps),
    },
    // 產品 governance:check 完整模式實際走的接線(不帶 --npm-publish-verification):拿掉那一段,上面幾條只測專用模式的題目全綠,
    // 只有這一條會紅 —— 完整模式跑「發布前沒驗證」的 fixture,報告裡必須有 GOV-NPM-PUBLISH-001 指名那一步。
    {
      id: 'full-check-wiring-removed',
      from: 'const npmPublishVerification = npmPublishVerificationOfRepository(repo)\n'
        + 'evidence.npmPublishVerification = {\n'
        + '  workflows: npmPublishVerification.workflows,\n'
        + '  publishSteps: npmPublishVerification.publishSteps,\n'
        + '  verifiedPublishSteps: npmPublishVerification.verifiedPublishSteps,\n'
        + '  applicable: npmPublishVerification.publishSteps > 0 || npmPublishVerification.diagnostics.length > 0,\n'
        + '}\n'
        + 'for (const item of npmPublishVerification.diagnostics) add(item.ruleId, item.severity, item.message, item.evidence)\n',
      to: '',
      full: true,
      files: { '.github/workflows/r.yml': oneJob(['- name: Publish\n  run: npm publish dist/app.tgz']) },
      expect: (report) => {
        assert.equal(report.ok, false)
        const rows = report.diagnostics.filter((diagnostic) => diagnostic.ruleId === 'GOV-NPM-PUBLISH-001')
        assert.equal(rows.length, 1, JSON.stringify(report.diagnostics.map((diagnostic) => diagnostic.ruleId)))
        assert.ok(rows[0].message.includes('step "Publish"') && rows[0].message.includes(verifierLine), rows[0].message)
        assert.deepEqual(report.evidence.npmPublishVerification, { workflows: 1, publishSteps: 1, verifiedPublishSteps: 0, applicable: true })
      },
    },
  ]
  // 每個突變輪流覆寫同一個固定路徑的 checker(mutantCheckerPath;理由見 judgePublishes 上方)。
  // 對照組:同一個位置先放未突變的原檔,題目必須照樣過 —— 證明「突變後紅」不是因為那個位置跑不起來。
  mkdirSync(dirname(mutantCheckerPath), { recursive: true })
  symlinkSync(join(repositoryRoot, 'scripts/lib'), join(dirname(mutantCheckerPath), 'lib'))
  for (const mutant of mutants) {
    assert.equal(source.split(mutant.from).length, 2, `${mutant.id}: the mutated source line must exist exactly once`)
    const judge = mutant.full ? judgeFullCheck : judgePublishes
    const directory = publishRepository(t, mutant.files)
    mutant.expect(judge(directory))
    writeFileSync(mutantCheckerPath, source)
    mutant.expect(judge(directory, { mutant: true }))
    writeFileSync(mutantCheckerPath, source.replace(mutant.from, () => mutant.to))
    assert.throws(() => mutant.expect(judge(directory, { mutant: true })), assert.AssertionError, `${mutant.id}: the test must turn red when this part of the judgment is removed`)
  }
})

test('audit:workflow-security runs the same judgment on this repository and turns red when release.yml loses the line', (t) => {
  assert.deepEqual(auditRepository(repositoryRoot).filter((finding) => finding.rule === 'WF-NPM-PUBLISH-VERIFY'), [])
  const release = readFileSync('.github/workflows/release.yml', 'utf8')
  const withoutVerification = releaseWithoutVerifyNeed(release)
  const candidate = publishRepository(t, { '.github/workflows/release.yml': withoutVerification, 'scripts/tools/release-npm-publish.mjs': trustedPublisher })
  assert.ok(auditRepository(candidate).some((finding) => finding.rule === 'WF-NPM-PUBLISH-VERIFY' && finding.file === '.github/workflows/release.yml'))
  const unrecognized = publishRepository(t, { '.github/workflows/release.yml': withoutVerification })
  assert.ok(auditRepository(unrecognized).some((finding) => finding.rule === 'WF-NPM-PUBLISH-VERIFY' && /no longer recognizes/.test(finding.message)))
})

test('WF-RUNNER-PIN:runs-on 只准寫死的 ubuntu-24.04,看不出開哪一台的寫法一律紅', () => {
  const path = '.github/workflows/visual-regression.yml'
  const pin = (runsOn) => auditWorkflowSources({ [path]: `on:\n  pull_request:\njobs:\n  one:\n${runsOn}\n    steps:\n      - run: true\n` })
    .filter((finding) => finding.rule === 'WF-RUNNER-PIN')
  for (const literal of ['    runs-on: ubuntu-24.04', "    runs-on: 'ubuntu-24.04'", '    runs-on: ubuntu-24.04 # 固定版本']) assert.deepEqual(pin(literal), [], literal)
  for (const other of [
    "    strategy:\n      matrix:\n        os: ['macos-15']\n    runs-on: ${{ matrix.os }}",
    "    strategy:\n      matrix:\n        os: ['ubuntu-24.04']\n    runs-on: ${{ matrix.os }}",
    '    runs-on: ${{ vars.RUNNER }}',
    '    runs-on: macos-15',
    '    runs-on: ubuntu-latest',
    '    runs-on: [self-hosted, linux]',
    '    runs-on: [ubuntu-24.04]',
    '    runs-on:\n      - ubuntu-24.04',
    '    runs-on:\n      group: big',
  ]) assert.equal(pin(other).length, 1, other)
})

// 規則判解析後的值:同一份不該過的 workflow 換任何合法寫法,該紅的都紅;讀不出唯一意思的一律 WF-SHAPE。
// 平常的寫法(yaml.dump)紅的恰好是這幾條;別的寫法可以多紅(原始碼照舊另外逐行比),不准少紅
const spellings = (doc) => [
  JSON.stringify(doc),
  yaml.dump(doc),
  yaml.dump(doc, { indent: 6, noArrayIndent: true }),
  yaml.dump(doc, { forceQuotes: true, quotingType: '"' }),
  yaml.dump(doc, { flowLevel: 1 }),
  yaml.dump(doc, { flowLevel: 3 }),
  yaml.dump(doc).replace(/^/gm, '  '),
  yaml.dump(doc).replace(/^( *(?:- )?)([\w-]+):/gm, '$1"$2" :'),
  yaml.dump(doc).replace(/\n/g, '\r\n'),
]
const rulesOf = (text, file = '.github/workflows/visual-regression.yml') => [...new Set(auditWorkflowSources({ [file]: text }).filter((finding) => finding.file === file).map((finding) => finding.rule))].sort()

test('同一份 workflow 換 YAML 寫法,該紅的一條都不少', () => {
  const job = (extra) => ({ 'runs-on': 'ubuntu-24.04', steps: [{ run: 'true' }], ...extra })
  const one = (extra, on = { push: null }) => ({ on, permissions: {}, jobs: { one: job(extra), two: job() } })
  const sha = 'a'.repeat(40)
  for (const [rules, doc] of [
    [[], one()],
    [[], one({ strategy: { matrix: { include: [{ shard: 1, only: '^[a-c]' }] } }, steps: [{ name: 'a: b # c', uses: `actions/checkout@${sha}`, with: { 'persist-credentials': false } }, { run: 'echo "x: y"\n  runs-on: macos-15\n' }] })],
    [['WF-RUNNER-PIN'], one({ 'runs-on': 'macos-15' })],
    [['WF-RUNNER-PIN'], one({ 'runs-on': 'ubuntu-24.04 -arm' })],
    [['WF-RUNNER-PIN'], one({ 'runs-on': 'macos-15', env: { X: 'a\nruns-on: ubuntu-24.04\n    runs-on: ubuntu-24.04\n' } })],
    [['WF-RUNNER-PIN'], { on: { push: null }, jobs: { one: { steps: [{ run: 'true' }] } } }],
    [['WF-RUNNER-PIN'], { on: { push: null }, jobs: { one: { uses: `a/b/.github/workflows/x.yml@${sha}` } }, env: { X: 'runs-on: ubuntu-24.04\n' } }],
    [['WF-ACTION-PIN', 'WF-RUNNER-PIN'], { on: { push: null }, jobs: { one: { uses: 'a/b/.github/workflows/x.yml@main' } } }],
    [['WF-PR-PERMISSION'], { jobs: { one: job({ permissions: { contents: 'write' } }) }, on: { pull_request: null } }],
    [[], { on: { push: null }, jobs: { one: { uses: './.github/workflows/x.yml' } } }],
    [['WF-ACTION-PIN', 'WF-CHECKOUT-CREDS'], one({ steps: [{ uses: 'actions/checkout@v4' }] })],
    [['WF-CHECKOUT-CREDS'], one({ steps: [{ uses: `actions/checkout@${sha}`, env: { 'persist-credentials': false } }] })],
    [['WF-PRIVILEGED-TRIGGER', 'WF-REGISTRY-OIDC-SEPARATION'], one({ permissions: { packages: 'write', 'id-token': 'write' } })],
    [['WF-PRIVILEGED-TRIGGER', 'WF-REGISTRY-OIDC-SEPARATION'], one({ permissions: 'write-all' })],
    [['WF-PR-PERMISSION'], one({ permissions: { contents: 'write' } }, { pull_request: null })],
    [['WF-PR-PERMISSION'], one({ permissions: { contents: 'write' } }, { pull_request: {} })],
    [['WF-PR-PERMISSION'], one({ permissions: { contents: 'write' } }, ['push', 'pull_request'])],
    [['WF-PR-PERMISSION'], one({ permissions: { contents: 'write' } }, { pull_request: ['opened'] })],
    [['WF-PR-PERMISSION'], one({ permissions: { contents: 'write' } }, 'pull_request')],
    [['WF-PR-SECRET'], one({ env: { X: 'a\n${{ secrets.TOKEN }}' } }, ['pull_request'])],
    [['WF-BYPASS'], one({ if: "a &&\n!contains(github.event.head_commit.message, '[skip-visual]')" })],
    [['WF-LIFECYCLE', 'WF-NPX', 'WF-SIGNATURE-AUDIT', 'WF-VULNERABILITY-AUDIT'], one({ steps: [{ run: 'echo a\nnpm ci\nnpx tool\n' }] })],
    [['WF-LIFECYCLE', 'WF-SIGNATURE-AUDIT', 'WF-VULNERABILITY-AUDIT'], one({ steps: [{ uses: `a/script@${sha}`, with: { script: 'x\nnpm ci\nnpm ci --ignore-scripts\n' } }] })],
  ]) for (const [index, text] of spellings(doc).entries()) {
    const found = rulesOf(text)
    assert.deepEqual(index === 1 ? found : rules.filter((rule) => found.includes(rule)), rules, `寫法 ${index}\n${text}`)
  }
  for (const text of spellings(one({ 'continue-on-error': 'true' }))) assert.ok(rulesOf(text, '.github/workflows/ci.yml').includes('WF-FAIL-OPEN'), text)
})

test('原始碼照舊逐行比:註解、run 內容與排列順序不會因為改判解析後的值而少紅', () => {
  const sha = 'a'.repeat(40)
  const plain = (steps, tail = '') => `on:\n  push:\njobs:\n  one:\n    runs-on: ubuntu-24.04\n    steps:\n${steps}${tail}`
  assert.deepEqual(rulesOf(plain('      - run: true\n')), [])
  for (const [rule, text] of [
    ['WF-ACTION-PIN', plain('      - run: |\n          uses: a/b@v1\n')],
    ['WF-CHECKOUT-CREDS', plain(`      - with:\n          persist-credentials: false\n        uses: actions/checkout@${sha}\n`)],
    ['WF-PRIVILEGED-TRIGGER', plain('      - run: true\n', '# id-token: write\n')],
    ['WF-RUNNER-PIN', plain('      - run: true\n').replace('ubuntu-24.04', '>-\n      ubuntu-24.04')],
  ]) assert.ok(rulesOf(text).includes(rule), `${rule}\n${text}`)
})

test('WF-SHAPE:讀不出唯一意思的 workflow 一律紅', () => {
  const good = 'on:\n  push:\njobs:\n  one:\n    runs-on: ubuntu-24.04\n    steps:\n      - run: true\n'
  assert.deepEqual(rulesOf(good), [])
  for (const [label, text] of Object.entries({
    '解析不了': good.replace('steps:', 'steps: ['),
    '鍵寫兩次': good.replace('    steps:', '    runs-on: macos-15\n    steps:'),
    'job 寫兩次': `${good}  one:\n    runs-on: macos-15\n`,
    '錨點與別名': good.replace('ubuntu-24.04', '&x ubuntu-24.04'),
    '合併鍵': good.replace('    runs-on: ubuntu-24.04', '    <<: { runs-on: macos-15 }'),
    '兩份文件': `${good}---\n${good}`,
    '不認得的標記': good.replace('ubuntu-24.04', '!x ubuntu-24.04'),
    '有的解析器才當換行的字': good.replace('ubuntu-24.04', 'ubuntu-24.04 # x\u0085    runs-on: macos-15'),
    '鍵裡藏換行': good.replace('    steps:', '    "a\\n    runs-on": x\n    steps:'),
    '空檔': '',
    '沒有 jobs': 'on:\n  push:\n',
    'job 是空的': 'on:\n  push:\njobs:\n  one:\n',
    'job 是空的對照表': 'on:\n  push:\njobs:\n  one: {}\n',
    'job 名不是一般的名字': good.replace('  one:', '  one.two:').replace('ubuntu-24.04', 'macos-15'),
    '步驟不是清單': good.replace('      - run: true', '      run: true'),
    '步驟是一個字': good.replace('- run: true', '- x'),
  })) assert.ok(rulesOf(text).includes('WF-SHAPE'), label)
})

// 「一定要有」的規則逐條:把真的那一處改壞,再把原來那一行字放到別的地方。讀的是欄位的值,所以放哪裡都要紅。
// 四個假地方:頂層 env 裡叫 run 的變數、同一步的 env、同一步 run 的 heredoc、同一步 run 裡跨行引號的字。
const repositoryWorkflows = () => Object.fromEntries(['.github/workflows', 'template/ds-product-template/.github/workflows']
  .flatMap((directory) => readdirSync(directory).filter((name) => /\.ya?ml$/.test(name)).map((name) => [`${directory}/${name}`, readFileSync(`${directory}/${name}`, 'utf8')])))
const valueRules = (sources, file) => new Set(auditWorkflowValues(sources, {
  requiredPullRequest: ['.github/workflows/ci.yml', 'template/ds-product-template/.github/workflows/audit.yml'], installModes: { current: MODE_IDS }, rounds: ['fresh', 'upgrade'],
}).filter((finding) => finding.file === file).map((finding) => finding.rule))

test('一定要有的設定改壞後,在別處放一行一樣的字救不回來', () => {
  const workflows = repositoryWorkflows()
  const read = (file) => readWorkflow(workflows[file]).doc
  for (const file of Object.keys(workflows)) assert.deepEqual([...valueRules(workflows, file)], [], file)
  const step = (doc, job, part) => doc.jobs[job].steps.find((entry) => JSON.stringify(entry).includes(part))
  const drop = (entry, line) => { assert.ok(entry.run.includes(line), line); entry.run = entry.run.replace(line, () => 'true') }
  const command = (rule, name, job, line) => [rule, name, `run: ${line}`, line, (doc) => { const entry = step(doc, job, JSON.stringify(line).slice(1, -1)); drop(entry, line); return entry }]
  const field = (rule, name, label, line, change) => [rule, name, label, line, change]
  const [release, mirror, ci, pages, recover] = ['release', 'mirror-to-published-template', 'ci', 'deploy-storybook', 'release-recover']
  const handoff = `{event_type:"mirror-published-release",client_payload:{tag:$tag,commit:$commit}}`
  const digest = '--expected "${{ needs.pack-release.outputs.release_set_sha256 }}"'
  const cases = [
    field('WF-RELEASE-TRIGGER', release, 'types', '    types: [stage-protected-release]', (doc) => { doc.on.repository_dispatch.types = ['other'] }),
    field('WF-RELEASE-IDENTITY', release, 'if', "    if: github.ref == 'refs/heads/main'", (doc) => { doc.jobs['resolve-release-request'].if = 'true' }),
    command('WF-RELEASE-IDENTITY', release, 'resolve-release-request', 'test "$event_commit" = "$main_commit"'),
    command('WF-RELEASE-IDENTITY', release, 'resolve-release-request', 'test "$tag_commit" = "$main_commit"'),
    field('WF-RELEASE-PRIVILEGE', release, 'pack needs', '    needs: resolve-release-request', (doc) => { delete doc.jobs['pack-release'].needs }),
    field('WF-RELEASE-PRIVILEGE', release, 'verify needs', '    needs: [resolve-release-request, pack-release]', (doc) => { doc.jobs['verify-release-install'].needs = ['pack-release'] }),
    field('WF-RELEASE-PRIVILEGE', release, 'environment', '    environment:\n      name: npm-release', (doc) => { delete doc.jobs['publish-npm'].environment }),
    field('WF-RELEASE-PRIVILEGE', release, 'npm id-token', '      id-token: write', (doc) => { doc.jobs['publish-npm'].permissions = { contents: 'read' } }),
    field('WF-RELEASE-PRIVILEGE', release, 'github contents', '      contents: write', (doc) => { doc.jobs['publish-github-release'].permissions = { actions: 'read' } }),
    field('WF-RELEASE-VERIFY', release, 'publish needs', '    needs: [resolve-release-request, pack-release, verify-release-install]', (doc) => { doc.jobs['publish-npm'].needs = ['resolve-release-request', 'pack-release'] }),
    field('WF-RELEASE-VERIFY', release, 'matrix.mode', '        mode: [https-open, http-closed]', (doc) => { doc.jobs['verify-release-install'].strategy.matrix.mode = ['https-open'] }),
    field('WF-RELEASE-VERIFY', release, 'matrix.round', '        round: [fresh, upgrade]', (doc) => { doc.jobs['verify-release-install'].strategy.matrix.round = ['fresh'] }),
    field('WF-RELEASE-VERIFY', release, 'self-check MODE', '          MODE: ${{ matrix.mode }}', (doc) => { const entry = step(doc, 'verify-release-install', '--isolation-self-check'); entry.env.MODE = 'https-open'; return entry }),
    ...['MODE: ${{ matrix.mode }}', 'ROUND: ${{ matrix.round }}', 'RELEASE_SET_SHA256: ${{ needs.pack-release.outputs.release_set_sha256 }}'].map((line) => field('WF-RELEASE-VERIFY', release, `env ${line}`, `          ${line}`,
      (doc) => { const entry = step(doc, 'verify-release-install', 'verify-registry-install.mjs'); entry.env[line.split(':')[0]] = 'fixed'; return entry })),
    field('WF-RELEASE-VERIFY', release, 'verify artifact', '          name: ${{ needs.pack-release.outputs.artifact }}', (doc) => { const entry = step(doc, 'verify-release-install', 'actions/download-artifact'); entry.with.name = 'other'; return entry }),
    command('WF-RELEASE-VERIFY', release, 'verify-release-install', 'node scripts/lib/registry-install-runner.mjs --isolation-self-check --mode="$MODE"'),
    command('WF-RELEASE-VERIFY', release, 'verify-release-install', 'node scripts/verify-registry-install.mjs --candidate="$candidates" --mode="$MODE" --round="$ROUND"'),
    command('WF-RELEASE-VERIFY', release, 'verify-release-install', 'node scripts/tools/release-set.mjs --artifacts "$artifacts" --expected "$RELEASE_SET_SHA256"'),
    command('WF-TRUSTED-PUBLISH', release, 'publish-npm', 'node scripts/tools/release-npm-publish.mjs'),
    command('WF-RELEASE-EVIDENCE', release, 'pack-release', 'node scripts/tools/run-verified-npm.mjs -- pack ./packages/governance --pack-destination release-artifacts --json --ignore-scripts'),
    command('WF-RELEASE-EVIDENCE', release, 'pack-release', 'node scripts/tools/release-sbom.mjs'),
    command('WF-RELEASE-EVIDENCE', release, 'pack-release', 'node scripts/product-template-scaffold-lock.mjs'),
    field('WF-RELEASE-EVIDENCE', release, 'outputs digest', '      release_set_sha256: ${{ steps.release_set.outputs.sha256 }}', (doc) => { doc.jobs['pack-release'].outputs.release_set_sha256 = 'x' }),
    field('WF-RELEASE-EVIDENCE', release, 'outputs artifact', '      artifact: release-${{ github.run_id }}-${{ github.run_attempt }}', (doc) => { doc.jobs['pack-release'].outputs.artifact = 'x' }),
    field('WF-RELEASE-EVIDENCE', release, 'upload path', '          path: release-artifacts/', (doc) => { const entry = step(doc, 'pack-release', 'actions/upload-artifact'); entry.with.path = 'other/'; return entry }),
    ...['publish-npm', 'publish-github-release'].flatMap((job) => [
      field('WF-RELEASE-EVIDENCE', release, `${job} digest`, `node scripts/tools/release-set.mjs --artifacts x ${digest}`, (doc) => { const entry = step(doc, job, 'release-set.mjs'); entry.run = entry.run.replace(digest, () => ''); return entry }),
      field('WF-RELEASE-EVIDENCE', release, `${job} artifact`, '          name: ${{ needs.pack-release.outputs.artifact }}', (doc) => { const entry = step(doc, job, 'actions/download-artifact'); entry.with.name = 'other'; return entry }),
    ]),
    command('WF-RELEASE-EVIDENCE', release, 'publish-github-release', 'node scripts/tools/release-github-release.mjs'),
    ...[[release, 'publish-github-release'], [recover, null]].flatMap(([name, job]) => [
      field('WF-RELEASE-MIRROR', name, 'handoff payload', handoff, (doc) => { const id = job ?? Object.keys(doc.jobs).find((key) => JSON.stringify(doc.jobs[key]).includes('event_type:')); const entry = step(doc, id, 'event_type:'); drop(entry, handoff); return entry }),
      ...['RELEASE_TAG', 'RELEASE_COMMIT'].map((key) => field('WF-RELEASE-MIRROR', name, `handoff ${key}`, `          ${key}: \${{ needs.resolve-release-request.outputs.${key === 'RELEASE_TAG' ? 'tag' : 'release_commit'} }}`,
        (doc) => { const id = job ?? Object.keys(doc.jobs).find((other) => JSON.stringify(doc.jobs[other]).includes('event_type:')); const entry = step(doc, id, 'event_type:'); entry.env[key] = 'fixed'; return entry })),
    ]),
    field('WF-RECOVER-PARITY', recover, 'step name', '      - name: Trigger exact published-template mirror', (doc) => { const id = Object.keys(doc.jobs).find((key) => JSON.stringify(doc.jobs[key]).includes('event_type:')); const entry = step(doc, id, 'event_type:'); entry.name = 'Other'; return entry }),
    field('WF-MIRROR-TRIGGER', mirror, 'types', '    types: [mirror-published-release]', (doc) => { doc.on.repository_dispatch.types = ['other'] }),
    field('WF-MIRROR-RELEASE', mirror, 'if', "    if: github.ref == 'refs/heads/main'", (doc) => { doc.jobs['mirror-published-release'].if = 'true' }),
    field('WF-MIRROR-RELEASE', mirror, 'contents', '      contents: read', (doc) => { doc.jobs['mirror-published-release'].permissions = {} }),
    ...['RELEASE_TAG: ${{ github.event.client_payload.tag }}', 'RELEASE_COMMIT: ${{ github.event.client_payload.commit }}'].map((line) => field('WF-MIRROR-RELEASE', mirror, line, `          ${line}`,
      (doc) => { const entry = step(doc, 'mirror-published-release', 'main_commit'); entry.env[line.split(':')[0]] = 'fixed'; return entry })),
    ...['test "$event_commit" = "$main_commit"', 'test "$release_commit" = "$RELEASE_COMMIT"', '.isDraft == false', '(.publishedAt | type == "string" and length > 0)', 'gh release download "$RELEASE_TAG"',
      'node source/scripts/tools/release-set.mjs', 'node source/scripts/tools/build-release-bom.mjs --verify', 'node source/scripts/tools/release-npm-readback.mjs'].map((line) => command('WF-MIRROR-RELEASE', mirror, 'mirror-published-release', line)),
    field('WF-MIRROR-RELEASE', mirror, 'release view', 'release_json="$(gh release view "$RELEASE_TAG")"', (doc) => { const entry = step(doc, 'mirror-published-release', 'gh release view'); entry.run = entry.run.replace('gh release view', 'true'); return entry }),
    field('WF-MIRROR-RELEASE', mirror, 'scaffold lock', 'node source/scripts/product-template-scaffold-lock.mjs --verify', (doc) => { const entry = step(doc, 'mirror-published-release', 'scaffold-lock.mjs --verify'); entry.run = entry.run.replaceAll('--verify', ''); return entry }),
    field('WF-MIRROR-CREDENTIAL', mirror, '憑證早於驗證', 'node source/scripts/tools/release-set.mjs', (doc) => { const entry = doc.jobs['mirror-published-release'].steps[0]; entry.env = { T: '${{ secrets.CROSS_REPO_TOKEN }}' }; return entry }),
    field('WF-BASE-VERIFIER', ci, 'if', "    if: github.event_name == 'pull_request'", (doc) => { doc.jobs['verify-authority-candidate'].if = 'true' }),
    ...[['trusted', 'base'], ['candidate', 'head']].flatMap(([path, side]) => [
      field('WF-BASE-VERIFIER', ci, `${path} ref`, `          ref: \${{ github.event.pull_request.${side}.sha }}`, (doc) => { const entry = doc.jobs['verify-authority-candidate'].steps.find((each) => each.with?.path === path); entry.with.ref = 'dev'; return entry }),
      field('WF-BASE-VERIFIER', ci, `${path} path`, `          path: ${path}`, (doc) => { const entry = doc.jobs['verify-authority-candidate'].steps.find((each) => each.with?.path === path); entry.with.path = 'x'; return entry }),
      field('WF-BASE-VERIFIER', ci, `${path} persist`, '          persist-credentials: false', (doc) => { const entry = doc.jobs['verify-authority-candidate'].steps.find((each) => each.with?.path === path); entry.with['persist-credentials'] = true; return entry }),
    ]),
    field('WF-BASE-VERIFIER', ci, 'node version', '          node-version-file: trusted/.node-version', (doc) => { const entry = step(doc, 'verify-authority-candidate', 'actions/setup-node'); entry.with = { 'node-version': 22 }; return entry }),
    field('WF-BASE-VERIFIER', ci, 'working-directory', '        working-directory: trusted', (doc) => { const entry = step(doc, 'verify-authority-candidate', 'report-protected-base-verifier'); delete entry['working-directory']; return entry }),
    ...['npm run --silent setup:dependencies -- --vulnerability-policy=report-protected-base-verifier', 'node trusted/scripts/gates/static/verify-privileged-change.mjs', 'node trusted/scripts/gates/static/install-candidate-dependencies.mjs --candidate candidate',
      'node trusted/infra/governance/lib/governance-anchor-version-projection.mjs', 'node trusted/scripts/gates/static/audit-workflow-security.mjs --root candidate'].map((line) => command('WF-BASE-VERIFIER', ci, 'verify-authority-candidate', line)),
    field('WF-NONVACUOUS', ci, '--require-mappings', 'node scripts/gates/browser/composition-fidelity-visual-diff.mjs --require-mappings', (doc) => { const id = Object.keys(doc.jobs).find((key) => JSON.stringify(doc.jobs[key]).includes('--require-mappings')); const entry = step(doc, id, '--require-mappings'); entry.run = entry.run.replace('--require-mappings', ''); return entry }),
    field('WF-REQUIRED-TRIGGER', ci, 'pull_request', '  pull_request:', (doc) => { delete doc.on.pull_request }),
    field('WF-PAGES-PRIVILEGE', pages, 'workflows', '    workflows: [CI]', (doc) => { doc.on.workflow_run.workflows = ['Other'] }),
    ...["event == 'push'", "head_branch == 'main'", "conclusion == 'success'"].map((clause) => field('WF-PAGES-PRIVILEGE', pages, clause, `github.event.workflow_run.${clause}`,
      (doc) => { const job = doc.jobs['build-pages']; assert.ok(job.if.includes(clause)); job.if = job.if.replace(`github.event.workflow_run.${clause}`, 'true'); return job.steps[1] })),
    command('WF-PAGES-PRIVILEGE', pages, 'build-pages', 'test "$source_sha" = "$main_sha"'),
    field('WF-PAGES-PRIVILEGE', pages, 'needs', '    needs: build-pages', (doc) => { delete doc.jobs['deploy-pages'].needs }),
    ...['pages', 'id-token'].map((name) => field('WF-PAGES-PRIVILEGE', pages, name, `      ${name}: write`, (doc) => { delete doc.jobs['deploy-pages'].permissions[name] })),
    field('WF-PAGES-PRIVILEGE', pages, 'environment', '    environment:\n      name: github-pages', (doc) => { delete doc.jobs['deploy-pages'].environment }),
    field('WF-PAGES-PRIVILEGE', pages, 'deploy action', `        uses: actions/deploy-pages@${'a'.repeat(40)}`, (doc) => { const entry = step(doc, 'deploy-pages', 'actions/deploy-pages'); entry.uses = `a/b@${'a'.repeat(40)}`; return entry }),
  ]
  const places = {
    '頂層 env 的 run': (doc, entry, line) => { doc.env = { ...doc.env, run: `x\n${line}\n` } },
    '同一步的 env': (doc, entry, line) => { const [, key, value] = /^\s*(?:- )?([\w-]+): (.*)$/.exec(line) ?? [null, 'NOTE', line]; entry.env = { [key]: value, ...entry.env, FAKE: `x\n${line}\n` } },
    heredoc: (doc, entry, line) => { entry.run = `cat > /dev/null <<'EOF'\n${line}\nEOF\n${entry.run ?? ''}` },
    '跨行引號': (doc, entry, line) => { entry.run = `NOTE='\n${line}\n'\n${entry.run ?? ''}` },
    '註解': (doc, entry, line) => { entry.run = `${line.replace(/^/gm, '# ')}\n${entry.run ?? ''}` },
    'echo': (doc, entry, line) => { entry.run = `echo ${JSON.stringify(line)}\n${entry.run ?? ''}` },
  }
  for (const [rule, name, label, line, change] of cases) {
    const file = `.github/workflows/${name}.yml`
    for (const [place, put] of Object.entries(places)) {
      const doc = read(file)
      const entry = change(doc) ?? Object.values(doc.jobs)[0].steps[0]
      put(doc, entry, line)
      assert.ok(valueRules({ ...workflows, [file]: yaml.dump(doc, { lineWidth: -1 }) }, file).has(rule), `${rule} ${label}:假的一行放在「${place}」就放行`)
    }
  }
})

test('解析後的值:每一個條件單獨改壞都要紅', () => {
  const workflows = repositoryWorkflows()
  const step = (job, part) => job.steps.find((entry) => JSON.stringify(entry).includes(part))
  const grant = (name, value = 'write') => (job) => { job.permissions = { ...job.permissions, [name]: value } }
  const lose = (id) => (job) => { job.needs = [job.needs].flat().filter((entry) => entry !== id) }
  const say = (line, at) => (job) => { job.steps.splice(at ?? job.steps.length, 0, { run: line }) }
  const move = (part, to) => (job) => { const entry = step(job, part); job.steps.splice(job.steps.indexOf(entry), 1); job.steps.splice(to, 0, entry) }
  const at = (part, change) => (job) => change(step(job, part))
  // uses 那種步驟(簽出、上傳、下載)被關掉或准許失敗,跟沒有那一步一樣
  const off = (rule, part) => [[rule, at(part, (entry) => { entry.if = false })], [rule, at(part, (entry) => { entry['continue-on-error'] = true })]]
  // 換成不會真的跑的 shell:步驟自己、job 預設、整份預設三層都要看(BL-1576 核對)
  const numb = (rule, part) => ['bash -n {0}', 'bash -c true {0}', 'true {0}', 'cat {0}'].flatMap((shell) => [
    [rule, at(part, (entry) => { entry.shell = shell })],
    [rule, (job) => { delete step(job, part).shell; job.defaults = { run: { ...job.defaults?.run, shell } } }],
    [rule, (job, doc) => { delete step(job, part).shell; delete job.defaults; doc.defaults = { run: { shell } } }],
  ])
  const table = {
    release: {
      'pack-release': [
        ['WF-RELEASE-PRIVILEGE', grant('packages')], ['WF-RELEASE-PRIVILEGE', (job) => { job.environment = 'x' }], ['WF-RELEASE-PRIVILEGE', grant('contents', 'none')],
        ['WF-RELEASE-EVIDENCE', at('release-set.mjs', (entry) => { entry.id = 'other' })], ['WF-RELEASE-EVIDENCE', at('release-sbom.mjs', (entry) => { entry['continue-on-error'] = '${{ true }}' })],
        ...off('WF-RELEASE-EVIDENCE', 'actions/upload-artifact'),
      ],
      'resolve-release-request': [
        ['WF-RELEASE-PRIVILEGE', grant('id-token')], ['WF-TRUSTED-PUBLISH', say('true && node scripts/tools/release-npm-publish.mjs')], ['WF-TRUSTED-PUBLISH', (job) => { job.env = { NPM_TOKEN: 'x' } }],
        ['WF-RELEASE-EVIDENCE', say('true && node scripts/tools/release-sbom.mjs')], ['WF-RELEASE-EVIDENCE', say('true && node scripts/tools/run-verified-npm.mjs -- pack ./packages/x')],
        ['WF-RELEASE-LEGACY', say('npm run build-storybook')], ['WF-FAIL-OPEN', (job) => { job['continue-on-error'] = '${{ true }}' }],
      ],
      'verify-release-install': [
        ['WF-RELEASE-PRIVILEGE', grant('packages')], ['WF-RELEASE-PRIVILEGE', lose('pack-release')],
        ['WF-RELEASE-VERIFY', (job) => { job.strategy.matrix.exclude = [{ mode: 'https-open' }] }], ['WF-RELEASE-VERIFY', (job) => { job.if = 'false' }], ['WF-RELEASE-VERIFY', (job) => { job['continue-on-error'] = false }],
        ['WF-RELEASE-VERIFY', move('actions/download-artifact', 0)], ['WF-RELEASE-VERIFY', move('setup:dependencies', 0)], ['WF-RELEASE-VERIFY', move('actions/download-artifact', 99)], ['WF-RELEASE-VERIFY', say('npm pack')],
        ...numb('WF-RELEASE-VERIFY', 'verify-registry-install.mjs'),
      ],
      'publish-npm': [
        ...['always()', '${{ !cancelled() }}'].map((when) => ['WF-RELEASE-VERIFY', (job) => { job.if = when }]), ...numb('WF-TRUSTED-PUBLISH', 'release-npm-publish.mjs'),
        ['WF-RELEASE-PRIVILEGE', lose('resolve-release-request')], ['WF-RELEASE-PRIVILEGE', lose('pack-release')], ['WF-RELEASE-PRIVILEGE', grant('contents', 'none')], ['WF-RELEASE-PRIVILEGE', grant('attestations')],
        ['WF-RELEASE-EVIDENCE', say('npm pack')], ['WF-RELEASE-EVIDENCE', move('actions/download-artifact', 99)],
        ...off('WF-RELEASE-EVIDENCE', 'actions/download-artifact'),
      ],
      'publish-github-release': [
        ...['resolve-release-request', 'pack-release', 'publish-npm'].map((id) => ['WF-RELEASE-PRIVILEGE', lose(id)]), ['WF-RELEASE-PRIVILEGE', grant('actions', 'none')], ['WF-RELEASE-PRIVILEGE', grant('attestations')],
        ['WF-RELEASE-EVIDENCE', say('npm pack', 0)], ['WF-RELEASE-VERIFY', (job) => { job.if = 'always()' }], ...numb('WF-RELEASE-EVIDENCE', 'release-github-release.mjs'),
      ],
    },
    'mirror-to-published-template': {
      'mirror-published-release': [
        ['WF-MIRROR-TRIGGER', (job) => { job.env = { X: 'release-finalize' } }], ['WF-MIRROR-RELEASE', grant('contents')], ['WF-MIRROR-CREDENTIAL', (job) => { job.env = { X: '${{ secrets.OTHER }}' } }],
        ['WF-MIRROR-CREDENTIAL', (job, doc) => { doc.env = { X: '${{ secrets.OTHER }}' } }], ['WF-MIRROR-CREDENTIAL', (job) => { job.env = { X: 'GOVERNANCE_WRITER_APP' } }],
      ],
    },
    ci: {
      'verify-authority-candidate': [
        ['WF-BASE-VERIFIER', (job) => { job['continue-on-error'] = 'true' }], ['WF-BASE-VERIFIER', move('report-protected-base-verifier', 99)], ['WF-BASE-VERIFIER', say('node trusted/packages/governance/bin/governance.mjs check')],
        ['WF-BASE-VERIFIER', grant('packages')], ['WF-BASE-VERIFIER', (job) => { job.env = { X: '${{ github.token }}' } }], ['WF-BASE-VERIFIER', say('node candidate/x.mjs')], ['WF-BASE-VERIFIER', say('npm run x')],
        ...off('WF-BASE-VERIFIER', 'actions/checkout'), ...off('WF-BASE-VERIFIER', 'actions/setup-node'),
        ...numb('WF-BASE-VERIFIER', 'verify-privileged-change.mjs'),
        // 帶 matrix 條件的那一步也要看得到壞的預設;空字串 = 沒寫,蓋不掉壞的預設(BL-1576 複驗)
        ...['job', 'doc'].flatMap((level) => ['', undefined].map((own) => ['WF-NONVACUOUS', (job, doc) => {
          for (const other of Object.values(doc.jobs)) for (const entry of other.steps ?? []) if (String(entry.run).includes('--require-mappings')) {
            if (own === undefined) delete entry.shell; else entry.shell = own
            if (level === 'job') other.defaults = { run: { shell: 'true {0}' } }; else { delete other.defaults; doc.defaults = { run: { shell: 'true {0}' } } }
          }
        }])),
        ['WF-CI-PRIVILEGE', grant('pages')], ['WF-CI-PRIVILEGE', (job) => { job.steps.push({ uses: `Actions/deploy-pages@${'a'.repeat(40)}` }) }], ['WF-DEPLOY-ON-FAILURE', (job) => { job.env = { X: 'always() &&\npages_ready' } }],
        ['WF-NONVACUOUS', say('true && node scripts/gates/browser/composition-fidelity-visual-diff.mjs')],
        ['WF-NONVACUOUS', (job, doc) => { for (const other of Object.values(doc.jobs)) for (const entry of other.steps ?? []) if (String(entry.run).includes('--require-mappings')) entry.if = "matrix.part == 'zz'" }],
      ],
    },
    'deploy-storybook': {
      'build-pages': [
        ['WF-PAGES-PRIVILEGE', (job) => { job.steps.push({ uses: `actions/deploy-pages@${'a'.repeat(40)}` }) }], ['WF-PAGES-PRIVILEGE', grant('pages')], ['WF-PAGES-PRIVILEGE', (job, doc) => { doc.on.push = { branches: ['main'] } }],
      ],
    },
  }
  for (const [name, jobs] of Object.entries(table)) for (const [id, changes] of Object.entries(jobs)) for (const [rule, change] of changes) {
    const file = `.github/workflows/${name}.yml`
    const { doc } = readWorkflow(workflows[file])
    change(doc.jobs[id], doc)
    assert.ok(valueRules({ ...workflows, [file]: yaml.dump(doc, { lineWidth: -1 }) }, file).has(rule), `${name} ${id} ${rule}: ${change}`)
  }
})

test('不准有的設定,放在別處的字蓋不掉,換大小寫或換行也躲不掉', () => {
  const file = '.github/workflows/x.yml'
  const sha = 'a'.repeat(40)
  const job = (extra) => ({ 'runs-on': 'ubuntu-24.04', steps: [{ run: 'true' }], ...extra })
  const of = (doc) => valueRules({ [file]: yaml.dump({ jobs: { one: job() }, ...doc }) }, file)
  assert.deepEqual([...of({ on: { push: { branches: ['main'] } }, permissions: { 'id-token': 'write' } })], [])
  // 該放行的:同樣的字,配上合規的觸發與位置
  const headSha = { steps: [{ uses: `actions/checkout@${sha}`, with: { ref: '${{ github.event.pull_request.head.sha }}', 'persist-credentials': false } }] }
  const verdict = (extra) => ({ on: ['pull_request_target'], jobs: { 'verify-candidate': job(headSha), 'publish-app-verdict': job({ needs: 'verify-candidate', if: 'always()', env: { X: '${{ secrets.A }}' }, ...extra }) } })
  const templateRules = (doc) => [...valueRules({ 'template/x.yml': yaml.dump(doc) }, 'template/x.yml')]
  assert.deepEqual(templateRules(verdict()), [])
  assert.deepEqual(templateRules({ on: ['pull_request_target'], jobs: { one: job(headSha) } }), [])
  assert.deepEqual(templateRules(verdict({ if: 'true' })), ['WF-PR-TARGET-SECRET'])
  assert.deepEqual(templateRules(verdict({ needs: [] })), ['WF-PR-TARGET-SECRET'])
  assert.deepEqual(templateRules({ ...verdict(), env: { Y: '${{ secrets.B }}' } }), ['WF-PR-TARGET-SECRET'])
  const writer = { X: '${{ vars.GOVERNANCE_WRITER_APP_ID }}' }
  const checker = { X: '${{ vars.GOVERNANCE_CHECK_APP_ID }}' }
  const asking = (name, key, value = 'write') => ({ on: ['repository_dispatch'], jobs: { one: job({ steps: [{ uses: `a/b@${sha}`, with: { key: name, [key]: value } }] }) } })
  for (const doc of [
    { on: { push: { branches: ['main'] } }, env: writer }, { on: ['repository_dispatch'], env: checker },
    asking('GOVERNANCE_WRITER_APP', 'permission-contents'), asking('GOVERNANCE_CHECK_APP', 'permission-checks'), asking('x', 'permission-checks'), asking('x', 'permission-contents'), asking('GOVERNANCE_WRITER_APP', 'permission-checks', 'read'), asking('GOVERNANCE_CHECK_APP', 'permission-contents', 'read'),
    { on: ['push'], jobs: { one: job({ permissions: { packages: 'write' } }) } }, { on: ['push'], jobs: { one: job({ 'continue-on-error': true, steps: [{ run: '# npm ci\ntrue' }] }) } },
  ]) assert.deepEqual([...of(doc)], [], yaml.dump(doc))
  for (const [rule, doc] of [
    ['WF-PRIVILEGED-TRIGGER', { on: { push: { branches: ['main'], tags: ['v*'] } }, permissions: { 'id-token': 'write' } }],
    ['WF-PRIVILEGED-TRIGGER', { on: { push: { branches: ['main'], 'branches-ignore': ['x'] } }, permissions: { 'id-token': 'write' } }],
    ['WF-PRIVILEGED-TRIGGER', { on: ['workflow_dispatch'], permissions: { 'id-token': 'write' } }],
    ['WF-PRIVILEGED-TRIGGER', { on: ['workflow_dispatch'], env: writer }],
    ['WF-PRIVILEGED-TRIGGER', { on: ['workflow_call'], env: { ...writer, Y: '${{ inputs.x }}' } }],
    ['WF-PRIVILEGED-TRIGGER', { on: ['workflow_call'], env: { ...checker, Y: '${{ inputs.x }}' } }],
    ['WF-PRIVILEGED-TRIGGER', { on: { push: { branches: ['dev'] } }, permissions: { 'id-token': 'write' }, env: { run: 'x\nbranches: [main]\n    branches: [main]\n' } }],
    ['WF-PRIVILEGED-TRIGGER', { on: { workflow_call: { inputs: { x: { type: 'string' } } } }, permissions: { 'id-token': 'write' }, 'run-name': '${{\ninputs.x }}' }],
    ['WF-PRIVILEGED-TRIGGER', { on: { push: { branches: ['dev'] } }, env: { X: '${{ secrets.GOVERNANCE_WRITER_APP_ID }}' } }],
    ['WF-PRIVILEGED-TRIGGER', { on: ['push'], env: { X: '${{ secrets.GOVERNANCE_CHECK_APP_ID }}' } }],
    ['WF-APP-LEGACY-SECRET', { on: ['push'], env: { X: '${{ secrets.GOVERNANCE_APP_ID }}' } }],
    ['WF-APP-SEPARATION', { on: ['push'], env: { X: 'GOVERNANCE_CHECK_APP', Y: 'GOVERNANCE_WRITER_APP' } }],
    ['WF-APP-SEPARATION', { on: ['push'], jobs: { one: job({ steps: [{ uses: `a/b@${sha}`, with: { key: 'GOVERNANCE_WRITER_APP', 'permission-checks': 'write' } }] }) } }],
    ['WF-APP-SEPARATION', { on: ['push'], jobs: { one: job({ steps: [{ uses: `a/b@${sha}`, with: { key: 'GOVERNANCE_CHECK_APP', 'permission-contents': 'write' } }] }) } }],
    ['WF-CHECKOUT-CREDS', { on: ['push'], jobs: { one: job({ steps: [{ uses: `Actions/Checkout@${sha}` }] }) } }],
    ['WF-SIGNATURE-AUDIT', { on: ['push'], jobs: { one: job({ steps: [{ run: "npm ci --ignore-scripts\ncat <<'X'\nnpm audit signatures\nX\n" }] }) } }],
    ['WF-VULNERABILITY-AUDIT', { on: ['push'], jobs: { one: job({ steps: [{ run: 'npm ci --ignore-scripts', env: { X: 'npm audit --audit-level=high' } }] }) } }],
    ['WF-SIGNATURE-AUDIT', { on: ['push'], jobs: { one: job({ steps: [{ run: 'npm ci --ignore-scripts' }, { if: 'false', run: 'npm audit signatures' }] }) } }],
    ['WF-SIGNATURE-AUDIT', { on: ['push'], jobs: { one: job({ steps: [{ run: 'npm ci --ignore-scripts' }, { shell: 'cat {0}', run: 'npm audit signatures' }] }) } }],
    ['WF-NODE-DYNAMIC-CODE', { on: ['push'], jobs: { one: job({ steps: [{ run: 'node -e "1"' }] }) } }],
    ['WF-PR-TARGET-BLOCKED', { on: ['pull_request_target'] }],
    ['WF-PR-TARGET-WRITE', { on: ['pull_request_target'], permissions: { contents: 'write' } }],
    ['WF-PR-TARGET-REF', { on: ['pull_request_target'], env: { run: 'x\nref: ${{ github.event.pull_request.head.sha }}\n' } }],
    ['WF-PR-TARGET-SECRET', { on: ['pull_request_target'], env: { X: '${{ secrets.A }}' } }],
    ['WF-PR-TARGET-SHELL-INTERPOLATION', { on: ['pull_request_target'], jobs: { one: job({ steps: [{ run: 'echo ${{ github.event.pull_request.title }}' }] }) } }],
  ]) assert.ok(of(doc).has(rule), `${rule}\n${yaml.dump(doc)}`)
})

test('shellCommands:註解、heredoc 與跨行引號裡的字不是指令,續行接成一行', () => {
  for (const [run, commands] of [
    ['a \\\n  b\n# c\nd # e\n', ['a b', 'd']],
    ["cat <<'X'\nnode x\nX\nnode y\n", ["cat <<'X'", 'node y']],
    ['cat <<A <<-B\n1\nA\n2\n\tB\nnode y\n', ['cat <<A <<-B', 'node y']],
    ['jq . <<<"$x"\nnode y\n', ['jq . <<<"$x"', 'node y']],
    ["X='\nnode x\n'\nnode y\n", ["X=' node x '", 'node y']],
    ['echo "a\\"\nnode x\n"\nnode y', ['echo "a\\" node x "', 'node y']],
    ["echo it\\'s\nnode y", ["echo it\\'s", 'node y']],
    ["cat <<A\nit's\nA\nnode y", ['cat <<A', 'node y']],
    ["echo '<<A'\nnode y", ["echo '<<A'", 'node y']],
    ["X='a |\n'\nnode y", ["X='a | '", 'node y']],
    ["echo '\\'\nnode y", ["echo '\\'", 'node y']],
    ["echo '\na |'\nnode y", ["echo ' a |'", 'node y']],
    ['jq . <<<A\nnode y\nA', ['jq . <<<A', 'node y', 'A']],
    ['a |\n\n  b\nc &&\nd', ['a | b', 'c && d']],
    ['echo "#x" ${v#v}\nnode y', ['echo "#x" ${v#v}', 'node y']],
  ]) assert.deepEqual(shellCommands(run).map((command) => command.replace(/\s+/g, ' ').trim()), commands, run)
})

test('WF-RUNNER-PIN 例外只有 a11y-and-size.yml 的 platform-chrome 用寫死的 macos-15、platform-windows 用寫死的 windows-2025', () => {
  const pin = (path, job, runsOn) => auditWorkflowSources({ [path]: `on:\n  pull_request:\njobs:\n  ${job}:\n    runs-on: ${runsOn}\n    steps:\n      - run: true\n` })
    .filter((finding) => finding.rule === 'WF-RUNNER-PIN').length
  const own = '.github/workflows/a11y-and-size.yml'
  for (const literal of ['macos-15', "'macos-15'", 'macos-15 # 固定版本', 'ubuntu-24.04']) assert.equal(pin(own, 'platform-chrome', literal), 0, literal)
  for (const literal of ['windows-2025', "'windows-2025'", 'ubuntu-24.04']) assert.equal(pin(own, 'platform-windows', literal), 0, literal)
  for (const [path, job, runsOn] of [
    [own, 'size-limit', 'macos-15'],
    [own, 'platform-chrome', 'macos-14'],
    [own, 'platform-chrome', 'macos-latest'],
    [own, 'platform-chrome', 'windows-2025'],
    [own, 'platform-chrome', '${{ matrix.os }}'],
    [own, 'platform-chrome', '[macos-15]'],
    [own, 'platform-chrome', '{ group: macos-15 }'],
    [own, 'constructor', 'macos-15'],
    [own, 'size-limit', 'windows-2025'],
    [own, 'platform-windows', 'macos-15'],
    [own, 'platform-windows', 'windows-2022'],
    [own, 'platform-windows', 'windows-latest'],
    [own, 'platform-windows', 'windows-2025-vs2026'],
    [own, 'platform-windows', '${{ matrix.os }}'],
    [own, 'platform-windows', '[windows-2025]'],
    ['.github/workflows/ci.yml', 'platform-windows', 'windows-2025'],
    ['.github/workflows/visual-regression.yml', 'platform-chrome', 'macos-15'],
    ['template/ds-product-template/.github/workflows/a11y-and-size.yml', 'platform-chrome', 'macos-15'],
  ]) assert.equal(pin(path, job, runsOn), 1, `${path} ${job} ${runsOn}`)
})
