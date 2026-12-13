#!/usr/bin/env node
// @implements infra/governance/providers/harness-authority-contracts.json#entries.entryId=release-supply-chain 「Release BOM, workflow identity and finalization receipts are closed and digest-bound.」 sha:a3af38958cea
import assert from 'node:assert/strict'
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
import test from 'node:test'
import {
  runGovernanceAnchorVersionProjection,
  withGovernanceAnchorVersionProjection,
} from '../../infra/governance/lib/governance-anchor-version-projection.mjs'
import { auditWorkflowSources } from '../gates/static/audit-workflow-security.mjs'
import {
  compareExactSemver,
  parseExactSemver,
} from '../workflow-static-validation.mjs'

const npmrc = 'ignore-scripts=true\nlegacy-peer-deps=true\n'
const trustedPublisher = readFileSync('scripts/tools/release-npm-publish.mjs', 'utf8')
const trustedGithubPublisher = readFileSync('scripts/tools/release-github-release.mjs', 'utf8')
const base = {
  '.github/workflows/ci.yml': 'on:\n  pull_request:\njobs:\n  test:\n    steps:\n      - uses: actions/checkout@aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\n        with:\n          persist-credentials: false\n      - run: npm ci --ignore-scripts\n      - run: npm audit signatures\n      - run: npm audit --audit-level=high\n      - run: npm run --silent test:governance-harnesses\n',
  '.github/workflows/a11y-and-size.yml': 'on:\n  pull_request:\njobs: {}\n',
  '.github/workflows/visual-regression.yml': 'on:\n  pull_request:\njobs: {}\n',
  '.github/workflows/composition-fidelity.yml': 'on:\n  pull_request:\njobs:\n  composition:\n    steps:\n      - run: node scripts/gates/browser/composition-fidelity-visual-diff.mjs --require-mappings\n',
  '.github/workflows/packaging-canary.yml': 'on:\n  pull_request:\njobs:\n  packaging:\n    steps:\n      - run: node scripts/tests/test-fork-governance.mjs\n',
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
    permissions:
      contents: read
    steps:
      - run: test "$source_sha" = "$main_sha"
      - uses: actions/upload-pages-artifact@aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
  deploy-pages:
    needs: build-pages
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

const audit = (sources, publisher = trustedPublisher, githubPublisher = trustedGithubPublisher) => auditWorkflowSources(sources, {
  rootNpmrc: npmrc,
  releaseNpmPublisher: publisher,
  releaseGithubPublisher: githubPublisher,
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
  ['title bypass', (s) => `${s}    if: contains(github.event.pull_request.title, '[skip-visual]')\n`, 'WF-BYPASS'],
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

test('rejects reintroduction of the retired consumer governance anchor', () => {
  const path = 'template/ds-product-template/.github/workflows/governance-anchor.yml'
  const sources = {
    ...base,
    [path]: 'on:\n  pull_request_target:\njobs: {}\n',
  }
  assert.ok(audit(sources).some((finding) => finding.file === path && finding.rule === 'WF-RETIRED-CONSUMER-ANCHOR'))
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
