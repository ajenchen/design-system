#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/references/engineering-check-rules.md#供應鏈與安裝 「workflow 引用外部 action 要釘完整 commit SHA、簽出不留憑證、`npm ci` 關掉安裝腳本,必過的 workflow 不得設成失敗也放行。」
// Dependency-free, fail-closed GitHub Actions policy. Provider hooks are advisory;
// this repository check keeps workflow trust boundaries enforceable in CI.
//
// @gate-contract
//   保證: 本 repo 與產品範本的 workflow 守住信任邊界:外部 action 釘完整 commit SHA、PR 拿不到寫入權與密鑰、必過的檢查真的會擋、發版一定先驗簽章
//   紅: 夾具把任一條弄壞(PR job 拿到寫入權、必過的 PR workflow 加路徑過濾、發版少驗簽章…)→ 印規則代號與檔名並紅
//   綠: 夾具沒弄壞的那一份、與本 repo 現況 → 綠(scripts/tests/test-workflow-security.mjs 兩面都跑)

import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compareUtf8Bytes } from '../../lib/provider-lifecycle.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'
import {
  MODE_IDS as INSTALL_MODE_IDS,
  RETIRED_MODE_IDS as RETIRED_INSTALL_MODE_IDS,
  ROUNDS as INSTALL_ROUNDS,
} from '../../lib/registry-install-verification.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const WORKFLOW_DIRS = ['.github/workflows', 'template/ds-product-template/.github/workflows']
const CONSUMER_RECEIVER_WORKFLOW = 'template/ds-product-template/.github/workflows/sync-design-system.yml'
const REQUIRED_PR_WORKFLOWS = [
  '.github/workflows/ci.yml',
  'template/ds-product-template/.github/workflows/audit.yml',
]

function workflowFiles(root) {
  return WORKFLOW_DIRS.flatMap((directory) => {
    const absolute = join(root, directory)
    if (!existsSync(absolute)) return []
    return readdirSync(absolute)
      .filter((name) => /\.ya?ml$/.test(name))
      .sort()
      .map((name) => join(absolute, name))
  })
}
function hasNearbyPersistFalse(lines, index) {
  const indent = lines[index].match(/^\s*/)[0].length
  for (let i = index + 1; i < Math.min(lines.length, index + 16); i += 1) {
    const line = lines[i]
    if (/^\s*-\s+(?:name:|uses:|run:)/.test(line) && line.match(/^\s*/)[0].length <= indent) break
    if (/^\s*persist-credentials:\s*false(?:\s+#.*)?$/.test(line)) return true
  }
  return false
}

function workflowJobBlocks(source) {
  const lines = source.split(/\r?\n/)
  const jobsAt = lines.findIndex((line) => /^jobs:\s*(?:#.*)?$/.test(line))
  if (jobsAt < 0) return new Map()
  const starts = []
  for (let index = jobsAt + 1; index < lines.length; index += 1) {
    const match = lines[index].match(/^  ([A-Za-z0-9_-]+):\s*(?:#.*)?$/)
    if (match) starts.push({ id: match[1], index })
  }
  return new Map(starts.map((entry, index) => {
    const end = starts[index + 1]?.index ?? lines.length
    return [entry.id, lines.slice(entry.index, end).join('\n')]
  }))
}

function workflowStepBlocks(block) {
  const lines = block.split(/\r?\n/)
  const starts = []
  for (let index = 0; index < lines.length; index += 1) {
    if (/^      - [A-Za-z0-9_-]+:/.test(lines[index])) starts.push(index)
  }
  return starts.map((start, index) => lines.slice(start, starts[index + 1] ?? lines.length).join('\n'))
}

function stepRunSource(block) {
  const lines = block.split(/\r?\n/)
  const runAt = lines.findIndex(line => /^(?:      - |        )run:\s*/.test(line))
  if (runAt < 0) return null
  const match = lines[runAt].match(/^(\s*)(?:-\s+)?run:\s*(.*)$/)
  if (!match) return null
  const scalar = match[2]
  if (!/^[>|][+-]?\s*(?:#.*)?$/.test(scalar)) return scalar.trim() || null
  const bodyIndent = match[1].length + 2
  const body = []
  for (let index = runAt + 1; index < lines.length; index += 1) {
    const line = lines[index]
    if (line === '') {
      body.push('')
      continue
    }
    const indentation = line.match(/^\s*/)[0].length
    if (indentation < bodyIndent) break
    body.push(line.slice(bodyIndent))
  }
  while (body.at(-1) === '') body.pop()
  return body.length > 0 ? body.join('\n') : null
}

function dynamicNodeCodeKind(runSource) {
  if (typeof runSource !== 'string' || runSource.length === 0) return null
  const source = executableSource(runSource).replace(/\\\r?\n/g, ' ')
  const commandBoundary = '(?:^|[\\n;&|])\\s*'
  const assignments = String.raw`(?:(?:[A-Za-z_][A-Za-z0-9_]*=(?:"[^"\n]*"|'[^'\n]*'|[^\s;&|]+))\s+)*`
  const wrappers = '(?:(?:if|then|do|!)\\s+)?(?:(?:env(?:\\s+-i)?|sudo(?:\\s+-u\\s+[^\\s;&|]+)?)\\s+)?'
  const node = String.raw`(?:(?:"[^"\n]+"|'[^'\n]+'|[^\s;&|]+)/)?node`
  const runtimeFlags = '(?:(?:--[A-Za-z0-9-]+(?:=[^\\s;&|]+)?|-{1}[A-Za-z])\\s+)*'
  const dynamicFlag = new RegExp(
    `${commandBoundary}${assignments}${wrappers}${node}\\s+${runtimeFlags}(?:-e|-p|--eval|--print)(?=\\s|=|$)`,
    'm',
  )
  if (dynamicFlag.test(source)) return 'dynamic flag'

  const stdinCommand = new RegExp(
    `${commandBoundary}${assignments}${wrappers}${node}(?:\\s+(?:--[A-Za-z0-9-]+(?:=[^\\s;&|]+)?))*\\s*(?:-\\s*)?(?:<<|<\\s*\\/dev\\/stdin|\\/dev\\/stdin(?=\\s|$))`,
    'm',
  )
  if (stdinCommand.test(source)) return 'stdin code'
  const pipedStdin = new RegExp(
    `\\|\\s*${assignments}${wrappers}${node}(?:\\s+-|\\s+\\/dev\\/stdin)?\\s*(?=$|[;&|\\n])`,
    'm',
  )
  if (pipedStdin.test(source)) return 'piped stdin code'
  const bareNode = new RegExp(
    `${commandBoundary}${assignments}${wrappers}${node}(?:\\s+-)?\\s*(?=$|[;&|\\n])`,
    'm',
  )
  return bareNode.test(source) ? 'bare stdin code' : null
}

function eventBlock(preJobs, event) {
  const lines = preJobs.split(/\r?\n/)
  const start = lines.findIndex((line) => new RegExp(`^  ${event}:\\s*(?:#.*)?$`).test(line))
  if (start < 0) return ''
  let end = lines.length
  for (let index = start + 1; index < lines.length; index += 1) {
    if (/^  [A-Za-z0-9_-]+:\s*(?:#.*)?$/.test(lines[index])) { end = index; break }
  }
  return lines.slice(start, end).join('\n')
}

function workflowEventNames(preJobs) {
  const lines = preJobs.split(/\r?\n/)
  const onAt = lines.findIndex(line => /^on:\s*(?:#.*)?$/.test(line))
  if (onAt < 0) return []
  const events = []
  for (let index = onAt + 1; index < lines.length; index += 1) {
    const line = lines[index]
    if (/^[^\s#]/.test(line)) break
    const match = line.match(/^  ([A-Za-z0-9_-]+):\s*(?:#.*)?$/)
    if (match) events.push(match[1])
  }
  return events
}

function executableSource(source) {
  return source.split(/\r?\n/).filter((line) => !line.trimStart().startsWith('#')).join('\n')
}

function needsJob(block, job) {
  const escaped = job.replaceAll('-', '\\-')
  return new RegExp(`^    needs:\\s*(?:${escaped}|\\[[^\\]]*\\b${escaped}\\b[^\\]]*\\])\\s*(?:#.*)?$`, 'm').test(block)
}

// BL-489:GitHub Release 寫入器(release-github-release.mjs)之後的步驟。Release 與 Recover 兩支都用同一個判定。
const RELEASE_WRITER = /release-github-release\.mjs/
function stepName(step) {
  return step.match(/^      - name:\s*(.+?)\s*$/m)?.[1] ?? null
}
function stepsAfterReleaseWriter(jobBlock) {
  const steps = workflowStepBlocks(jobBlock)
  const writerAt = steps.findIndex(step => RELEASE_WRITER.test(stepRunSource(step) || ''))
  return writerAt < 0 ? null : steps.slice(writerAt + 1)
}
function dispatchEvents(steps) {
  return [...new Set(steps.flatMap(step => [...executableSource(step).matchAll(/event_type:"([^"]+)"/g)].map(match => match[1])))].sort()
}
// 範本同步交棒:payload 的 tag / commit 必須取自本 workflow bind job 的輸出(不手打),dispatch 打的是本 repo
function hasMirrorHandoff(steps) {
  return steps.some(step => {
    const source = executableSource(step)
    return /event_type:"mirror-published-release"[\s\S]*client_payload:\{tag:\$tag,commit:\$commit\}/.test(source)
      && /--arg tag "\$RELEASE_TAG"/.test(source) && /--arg commit "\$RELEASE_COMMIT"/.test(source)
      && /^\s+RELEASE_TAG:\s*\$\{\{\s*needs\.[A-Za-z0-9_-]+\.outputs\.tag\s*\}\}\s*$/m.test(source)
      && /^\s+RELEASE_COMMIT:\s*\$\{\{\s*needs\.[A-Za-z0-9_-]+\.outputs\.release_commit\s*\}\}\s*$/m.test(source)
      && /gh api --method POST "repos\/\$\{GITHUB_REPOSITORY\}\/dispatches" --input -/.test(source)
  })
}
// Recover 不該有的 Release 步驟:在 release-recover.yml 寫 `# release-step-omitted: <步驟名> — <理由>`(理由不得空白)
function omittedReleaseSteps(source) {
  return new Map([...source.matchAll(/^[ \t]*# release-step-omitted:[ \t]*(\S.*?)[ \t]+—[ \t]+(\S.*?)[ \t]*$/gm)].map(match => [match[1], match[2]]))
}

function jobPermissionMap(block) {
  const lines = block.split(/\r?\n/)
  const at = lines.findIndex(line => /^    permissions:\s*(?:#.*)?$/.test(line))
  if (at < 0) return null
  const permissions = {}
  for (let index = at + 1; index < lines.length; index += 1) {
    const match = lines[index].match(/^      ([A-Za-z0-9_-]+):\s*(read|write|none)\s*(?:#.*)?$/)
    if (match) {
      permissions[match[1]] = match[2]
      continue
    }
    if (/^    \S/.test(lines[index])) break
  }
  return permissions
}

function workflowPermissionMap(source) {
  const preJobs = source.split(/^jobs:\s*$/m)[0]
  if (/^permissions:\s*\{\s*\}\s*(?:#.*)?$/m.test(preJobs)) return {}
  if (/^permissions:\s*write-all\s*(?:#.*)?$/m.test(preJobs)) return { '*': 'write' }
  const lines = preJobs.split(/\r?\n/)
  const at = lines.findIndex(line => /^permissions:\s*(?:#.*)?$/.test(line))
  if (at < 0) return {}
  const permissions = {}
  for (let index = at + 1; index < lines.length; index += 1) {
    const match = lines[index].match(/^  ([A-Za-z0-9_-]+):\s*(read|write|none)\s*(?:#.*)?$/)
    if (match) {
      permissions[match[1]] = match[2]
      continue
    }
    if (/^[^\s#]/.test(lines[index])) break
  }
  return permissions
}

/**
 * null = 這個 job 沒有 runs-on(呼叫可重用 workflow)。runs-on 只准寫死的字:變數、矩陣、清單、群組一律 false ——
 * 看不出實際開哪一台的寫法不能當成沒事(2026-12-30:`${{ matrix.os }}` 讓一台 macOS 繞過這條)。
 */
function exactRunnerLabel(block) {
  const value = block.match(/^    runs-on:(.*)$/m)?.[1]
  if (value === undefined) return null
  return value.replace(/(^|\s)#.*$/, '').trim().replace(/^(['"])(.*)\1$/, '$2') === 'ubuntu-24.04'
}

export function auditWorkflowSources(sources, {
  rootNpmrc = '',
  releaseNpmPublisher = '',
  releaseGithubPublisher = '',
  releaseOrchestrator = '',
  // 共用安裝驗證的模式表(測試注入;預設讀 registry-install-verification.mjs —— 受保護基底那一份跑時就是基底自己的表)。
  // previous = 退場第一階段放上一版模式表的地方;沒有退場在進行時等於現行表(0.1.0-beta.168 BL-565 第二階段做完)
  installModes = { current: INSTALL_MODE_IDS, previous: INSTALL_MODE_IDS, retired: RETIRED_INSTALL_MODE_IDS },
} = {}) {
  const findings = []
  const add = (file, rule, message) => findings.push({ file, rule, message })

  for (const [file, source] of Object.entries(sources).sort(([a], [b]) => compareUtf8Bytes(a, b))) {
    const lines = source.split(/\r?\n/)
    lines.forEach((line, index) => {
      const uses = line.match(/^\s*(?:-\s*)?uses:\s*([^\s#]+)/)
      if (uses && !uses[1].startsWith('./') && !uses[1].startsWith('docker://')) {
        const ref = uses[1].split('@').at(-1)
        if (!/^[a-f0-9]{40}$/.test(ref || '')) add(file, 'WF-ACTION-PIN', `line ${index + 1}: external action must use a full commit SHA`)
        if (uses[1].startsWith('actions/checkout@') && !hasNearbyPersistFalse(lines, index)) {
          add(file, 'WF-CHECKOUT-CREDS', `line ${index + 1}: checkout must set persist-credentials: false`)
        }
      }

      const executable = line.trim() && !line.trimStart().startsWith('#')
      if (executable && /\bnpm\s+ci\b/.test(line) && !line.includes('--ignore-scripts')) {
        add(file, 'WF-LIFECYCLE', `line ${index + 1}: npm ci must explicitly disable lifecycle scripts`)
      }
      if (executable && /\bnpx\s+/.test(line) && !/\bnpx\s+--no-install\b/.test(line)) {
        add(file, 'WF-NPX', `line ${index + 1}: npx must use --no-install`)
      }
      if (/^\s*continue-on-error:\s*true\b/.test(line)
        && (REQUIRED_PR_WORKFLOWS.includes(file) || file === '.github/workflows/release.yml')) {
        add(file, 'WF-FAIL-OPEN', `line ${index + 1}: required workflows may not fail open`)
      }
      if (/^\s*if:.*(?:\[skip-|skip[_-](?:visual|composition|governance))/i.test(line)) {
        add(file, 'WF-BYPASS', `line ${index + 1}: user-controlled skip conditions are forbidden`)
      }
    })

    for (const [job, block] of workflowJobBlocks(source)) {
      for (const [index, step] of workflowStepBlocks(block).entries()) {
        const kind = dynamicNodeCodeKind(stepRunSource(step))
        if (kind) {
          add(
            file,
            'WF-NODE-DYNAMIC-CODE',
            `job ${job} step ${index + 1}: Node.js ${kind} is forbidden; invoke a committed static CLI and pass only data arguments`,
          )
        }
      }
    }

    const preJobs = source.split(/^jobs:\s*$/m)[0]
    const workflowExecutable = executableSource(source)
    const tokenAuthority = /(?:id-token|attestations|pages):\s*write/.test(source)
    if (tokenAuthority) {
      const push = eventBlock(preJobs, 'push')
      const branchSelectable = eventBlock(preJobs, 'workflow_dispatch') || eventBlock(preJobs, 'pull_request')
      const pushedTag = /^\s{4}tags:/m.test(push)
      const nonDefaultPush = push && !pushedTag && !/^\s{4}branches:\s*\[main\]\s*(?:#.*)?$/m.test(push)
      if (branchSelectable || pushedTag || nonDefaultPush || /\$\{\{\s*inputs\./.test(preJobs)) {
        add(file, 'WF-PRIVILEGED-TRIGGER', 'OIDC, attestation, or Pages authority may not be loaded from PR, workflow_dispatch, tag, or non-default branch workflow code')
      }
    }
    if (/GOVERNANCE_WRITER_APP/.test(source)) {
      const push = eventBlock(preJobs, 'push')
      const branchSelectable = eventBlock(preJobs, 'workflow_dispatch')
        || eventBlock(preJobs, 'pull_request')
        || eventBlock(preJobs, 'pull_request_target')
      const pushIsProtectedDefaultOnly = !push
        || (/^\s{4}branches:\s*\[main\]\s*(?:#.*)?$/m.test(push)
          && !/^\s{4}branches-ignore:/m.test(push))
      if (branchSelectable || !pushIsProtectedDefaultOnly || /\$\{\{\s*inputs\./.test(preJobs)) {
        add(file, 'WF-PRIVILEGED-TRIGGER', 'Writer App authority may run only from protected-default push, workflow_run, or repository_dispatch; branch-selectable triggers and inputs are forbidden')
      }
    }
    if (/GOVERNANCE_CHECK_APP/.test(source)) {
      const branchSelectable = eventBlock(preJobs, 'workflow_dispatch')
        || eventBlock(preJobs, 'pull_request')
        || eventBlock(preJobs, 'push')
      if (branchSelectable || /\$\{\{\s*inputs\./.test(preJobs)) {
        add(file, 'WF-PRIVILEGED-TRIGGER', 'Check App authority must be loaded through protected-base pull_request_target or a closed protected-default repository_dispatch; branch-selectable triggers and inputs are forbidden')
      }
    }
    if (
      /^\s{2}pull_request:\s*$/m.test(preJobs)
      && (/^\s+[a-z0-9_-]+:\s*write\s*$/mi.test(workflowExecutable)
        || /^\s*permissions:\s*write-all\s*$/mi.test(workflowExecutable)
        || /^\s*permissions:\s*\{[^}\n]*:\s*write(?:\s*[,}])/mi.test(workflowExecutable))
    ) {
      add(file, 'WF-PR-PERMISSION', 'pull_request workflow grants a write permission at top level or inside a job')
    }
    if (/^\s{2}pull_request:\s*$/m.test(preJobs) && /\bsecrets(?:\.|\[)/.test(workflowExecutable)) {
      add(file, 'WF-PR-SECRET', 'pull_request workflow may not receive repository or environment secrets')
    }
    if (/^\s{2}pull_request_target:\s*$/m.test(preJobs)) {
      if (/^\s+[a-z0-9_-]+:\s*write\s*$/mi.test(preJobs)) add(file, 'WF-PR-TARGET-WRITE', 'pull_request_target workflow may not grant write permission')
      for (const [job, block] of workflowJobBlocks(source)) {
        for (const [index, step] of workflowStepBlocks(block).entries()) {
          const runSource = stepRunSource(step)
          if (/\$\{\{\s*github\.event\.pull_request(?:\.|\[)/.test(runSource || '')) {
            add(
              file,
              'WF-PR-TARGET-SHELL-INTERPOLATION',
              `job ${job} step ${index + 1}: pull_request_target run may not directly interpolate candidate pull-request fields; bind them through env and use quoted shell variables`,
            )
          }
        }
      }
      if (
        !/ref:\s*\$\{\{\s*github\.event\.pull_request\.head\.sha\s*\}\}/.test(source)
        && !/ref:\s*\$\{\{\s*steps\.request\.outputs\.head_sha\s*\}\}/.test(source)
      ) {
        add(file, 'WF-PR-TARGET-REF', 'pull_request_target workflow must explicitly checkout the PR head SHA')
      }
      const secretAt = source.search(/\bsecrets\./)
      const verdictAt = source.search(/^\s{2}publish-app-verdict:\s*$/m)
      const splitVerdict = verdictAt >= 0
        && /^\s{4}needs:\s*verify-candidate\s*$/m.test(source.slice(verdictAt))
        && /^\s{4}if:\s*(?:\$\{\{\s*)?always\(\)/m.test(source.slice(verdictAt))
      if (secretAt >= 0 && (!splitVerdict || secretAt < verdictAt)) {
        add(file, 'WF-PR-TARGET-SECRET', 'pull_request_target secrets are allowed only in a fresh verdict job after credential-free verification')
      }
    }

    for (const [job, block] of workflowJobBlocks(source)) {
      const runnerIsExact = exactRunnerLabel(block)
      if (runnerIsExact === false) {
        add(file, 'WF-RUNNER-PIN', `job ${job}: runs-on must be the literal ubuntu-24.04 image (variables, matrix, lists and other labels are rejected)`)
      }
      const permissions = jobPermissionMap(block) ?? workflowPermissionMap(source)
      const writeAll = permissions['*'] === 'write'
      if ((writeAll || permissions.packages === 'write')
        && (writeAll || permissions['id-token'] === 'write' || permissions.attestations === 'write')) {
        add(file, 'WF-REGISTRY-OIDC-SEPARATION', `job ${job}: registry mutation and OIDC/attestation authority must be isolated in different digest-bound jobs`)
      }
      const executable = executableSource(block)
      if (!/\bnpm\s+ci\b/.test(executable)) continue
      if (file === 'template/ds-product-template/.github/workflows/audit.yml') continue
      if (!/\bnpm\s+audit\s+signatures\b/.test(executable)) {
        add(file, 'WF-SIGNATURE-AUDIT', `job ${job}: npm ci must be followed by registry signature verification`)
      }
      // 產品 repo 的接收升級 workflow:升級交易(sync-all → verify-upgrade-evidence.mjs)自己跑「只擋這次升級新帶進來的」
      // 差集弱點稽核。在這裡對升級前的樹擋 high,會把帶著修補的那次升級也擋掉(beta.146 / 147 WM 同步連環 GOV-SUPPLY-005)。
      // 這條例外比本體早一版發布(TRACKER R22:PR 的「Verify authority candidate」跑 main 上的本閘,不認 PR 裡新加的例外):
      // 0.1.0-beta.151 先發例外與 scripts/tests/test-workflow-security.mjs 的兩面測試,0.1.0-beta.152 本體進 template、受管出貨。
      if (file === CONSUMER_RECEIVER_WORKFLOW) continue
      if (!/\bnpm\s+audit\b[^\n]*--audit-level=high\b/.test(executable)) {
        add(file, 'WF-VULNERABILITY-AUDIT', `job ${job}: npm ci must reject high-severity advisories`)
      }
    }

    if (/\bGOVERNANCE_APP_(?:ID|PRIVATE_KEY)\b/.test(source)) {
      add(file, 'WF-APP-LEGACY-SECRET', 'the ambiguous legacy Governance App secret is forbidden; use distinct check-only and writer Apps')
    }
    if (/GOVERNANCE_CHECK_APP/.test(source) && /GOVERNANCE_WRITER_APP/.test(source)) {
      add(file, 'WF-APP-SEPARATION', 'one workflow may not receive both Governance Check and Governance Writer App identities')
    }
    if (/GOVERNANCE_WRITER_APP/.test(source) && /permission-checks:\s*write/.test(source)) {
      add(file, 'WF-APP-SEPARATION', 'Governance Writer App workflows may not request Checks write')
    }
    if (/GOVERNANCE_CHECK_APP/.test(source) && /permission-(?:contents|pull-requests):\s*write/.test(source)) {
      add(file, 'WF-APP-SEPARATION', 'Governance Check App workflows may not request repository mutation permissions')
    }
  }

  for (const file of REQUIRED_PR_WORKFLOWS) {
    const source = sources[file]
    const preJobs = source?.split(/^jobs:\s*$/m)[0] || ''
    const pullRequest = eventBlock(preJobs, 'pull_request')
    if (!pullRequest) add(file, 'WF-REQUIRED-TRIGGER', 'required workflow must run on pull_request')
    else if (/^\s{4}(?:paths|paths-ignore):/m.test(pullRequest)) {
      add(file, 'WF-REQUIRED-UNCONDITIONAL', 'required pull_request workflow may not use path filters')
    }
  }

  // 0.1.0-beta.164 hotfix(BL-514 規格核對必修):發布前的共用安裝驗證拆成平行 —— 打包(pack-release)→ matrix 驗證(0.1.0-beta.166 起四格)
  // (verify-release-install)→ 發布(publish-npm)→ GitHub Release(publish-github-release)。release.yml 那段檔頭寫明要保住的性質;
  // 本段逐條守:一次建置(只有 pack-release 建置 / 打包)、發的 = 驗的(每個下游 job 都以 pack-release 的 digest 重驗同一份 artifact)、
  // 驗證任一格失敗就不發布(GOV-NPM-PUBLISH-001 經 needs 鏈判,見 auditNpmPublishVerification)、id-token 只在 publish-npm。
  const releaseFile = '.github/workflows/release.yml'
  const directRelease = sources[releaseFile] || ''
  const directReleaseJobs = workflowJobBlocks(directRelease)
  const directResolve = directReleaseJobs.get('resolve-release-request') || ''
  const directPack = directReleaseJobs.get('pack-release') || ''
  const directVerify = directReleaseJobs.get('verify-release-install') || ''
  const directNpm = directReleaseJobs.get('publish-npm') || ''
  const directGithub = directReleaseJobs.get('publish-github-release') || ''
  const directReleaseEvents = workflowEventNames(directRelease.split(/^jobs:\s*$/m)[0])
  const packDigestCheck = /release-set\.mjs[\s\S]*--expected "\$\{\{ needs\.pack-release\.outputs\.release_set_sha256 \}\}"/
  const packArtifact = /^\s+name:\s*\$\{\{ needs\.pack-release\.outputs\.artifact \}\}\s*$/m
  // 下游 job 自己重建 / 重新打包 / 重綁 release set = 發出去的不再是驗過的那一份
  const rebuildsRelease = /run-verified-npm\.mjs\s+--\s+pack\b|\b(?:npm|pnpm|yarn)\s+pack\b|--pack-only\b|\bbuild:lib\b|release-sbom\.mjs|product-template-scaffold-lock\.mjs|build-published-template-mirror\.mjs|build-release-bom\.mjs(?!\s+--verify)|--github-output\b|actions\/upload-artifact@/
  // 第一個符合 pattern 的步驟位置(找不到 = -1)
  const stepAt = (block, pattern) => workflowStepBlocks(block).findIndex(step => pattern.test(step))
  if (
    directReleaseEvents.length !== 1
    || directReleaseEvents[0] !== 'repository_dispatch'
    || !/^\s{4}types:\s*\[stage-protected-release\]\s*$/m.test(directRelease)
    || /^\s{2}(?:push|workflow_dispatch|pull_request):/m.test(directRelease)
  ) add(releaseFile, 'WF-RELEASE-TRIGGER', 'release must load only from protected-default repository_dispatch')
  if (
    [...directReleaseJobs.keys()].join() !== 'resolve-release-request,pack-release,verify-release-install,publish-npm,publish-github-release'
    || [...directReleaseJobs.values()].some(job => !/^    name:/m.test(job))
    || !/^\s{4}if:\s*github\.ref == 'refs\/heads\/main'\s*$/m.test(directResolve)
    || !/test "\$event_commit" = "\$main_commit"/.test(directResolve)
    || !/test "\$tag_commit" = "\$main_commit"/.test(directResolve)
  ) add(releaseFile, 'WF-RELEASE-IDENTITY', 'release must have exactly five named jobs in order (resolve-release-request, pack-release, verify-release-install, publish-npm, publish-github-release) and bind event SHA plus exact tag to current main')
  if (
    !needsJob(directPack, 'resolve-release-request')
    || !/contents:\s*read/.test(directPack) || /id-token:\s*write|contents:\s*write|attestations:\s*write|^\s{4}environment:/m.test(directPack)
    || !needsJob(directVerify, 'resolve-release-request') || !needsJob(directVerify, 'pack-release')
    || !/contents:\s*read/.test(directVerify) || /id-token:\s*write|contents:\s*write|attestations:\s*write|^\s{4}environment:/m.test(directVerify)
    || !needsJob(directNpm, 'resolve-release-request') || !needsJob(directNpm, 'pack-release')
    || !/^\s{4}environment:\s*\n\s{6}name:\s*npm-release\s*$/m.test(directNpm)
    || !/contents:\s*read/.test(directNpm) || !/id-token:\s*write/.test(directNpm)
    || /contents:\s*write|attestations:\s*write/.test(directNpm)
    || (executableSource(directRelease).match(/id-token:\s*write/g) || []).length !== 1
    || !needsJob(directGithub, 'resolve-release-request')
    || !needsJob(directGithub, 'pack-release')
    || !needsJob(directGithub, 'publish-npm')
    || !/actions:\s*read/.test(directGithub) || !/contents:\s*write/.test(directGithub)
    || /id-token:\s*write|attestations:\s*write/.test(directGithub)
  ) add(releaseFile, 'WF-RELEASE-PRIVILEGE', 'npm OIDC must live only in publish-npm, apart from the credential-free pack and install-verification jobs and the GitHub contents job')
  // 模式退場分兩階段(registry-install-verification.mjs RETIRED_MODE_IDS 檔頭;免得受保護基底自鎖):matrix.mode 收兩種形狀 ——
  // 現行模式表,或上一版的模式表(installModes.previous;沒有退場在進行時等於現行表);上一版有、現行沒有的每一種都要列在
  // RETIRED_MODE_IDS 並指到現行的接手模式(沒列 = 默默拿掉一格 → 紅)。0.1.0-beta.167 第一階段用過的 --retired-mode-alias
  // 已在 0.1.0-beta.168 第二階段(BL-565)隨上一版模式表退場,共用驗證不再認得它 —— 還帶著 = 發版那一格才以用法錯誤停下,這裡先紅。
  // 發布前的共用安裝驗證:matrix = 共用驗證的模式 × 回合(唯一住處 registry-install-verification.mjs),每格先隔離自檢、
  // 下載 pack-release 那一份並以它的 digest 重驗,再以該格的 mode / round 跑。publish-npm 的 needs 必須含本 job
  // (少了它 GOV-NPM-PUBLISH-001 也會紅;這裡多指名 job,訊息直接說是哪一條 needs 掉了)。
  {
    const matrixList = (key) => (directVerify.match(new RegExp(`^\\s{8}${key}:\\s*\\[([^\\]\\n]*)\\]\\s*$`, 'm'))?.[1] ?? '')
      .split(',').map(item => item.trim()).filter(Boolean)
    const selfCheckAt = stepAt(directVerify, /registry-install-runner\.mjs --isolation-self-check --mode="\$MODE"/)
    const verifyStepAt = stepAt(directVerify, /node scripts\/verify-registry-install\.mjs --candidate="\$candidates" --mode="\$MODE" --round="\$ROUND"/)
    const verifyStep = workflowStepBlocks(directVerify)[verifyStepAt] || ''
    const verifyRun = stepRunSource(verifyStep) || ''
    const currentModes = [...(installModes.current || [])]
    const previousModes = [...(installModes.previous || currentModes)]
    const retiredModes = installModes.retired || {}
    const matrixModes = matrixList('mode')
    const aliasLines = [
      /registry-install-runner\.mjs --isolation-self-check --mode="\$MODE"[^\n]*--retired-mode-alias/,
      /node scripts\/verify-registry-install\.mjs --candidate="\$candidates" --mode="\$MODE" --round="\$ROUND"[^\n]*--retired-mode-alias/,
    ].map(pattern => pattern.test(directVerify))
    const failures = [
      ...previousModes.filter(id => !currentModes.includes(id) && !(Object.hasOwn(retiredModes, id) && currentModes.includes(retiredModes[id])))
        .map(id => `mode ${id} was dropped from [${currentModes.join(', ')}] without a RETIRED_MODE_IDS entry naming its successor`),
      matrixModes.join() !== currentModes.join() && matrixModes.join() !== previousModes.join()
        && `matrix.mode must be exactly [${currentModes.join(', ')}]${previousModes.join() !== currentModes.join() ? ` (or, while protected main still expects it, the previous [${previousModes.join(', ')}])` : ''}`,
      aliasLines.some(Boolean)
        && '--retired-mode-alias was retired in 0.1.0-beta.168 (the shared install verification rejects it): drop it from the isolation self-check and the verification',
      matrixList('round').join() !== INSTALL_ROUNDS.join() && `matrix.round must be exactly [${INSTALL_ROUNDS.join(', ')}]`,
      /^\s{4}(?:if|continue-on-error):/m.test(directVerify) && 'the job may not carry if: or continue-on-error:',
      !(selfCheckAt >= 0 && selfCheckAt < stepAt(directVerify, /npm run --silent setup:dependencies/) && selfCheckAt < stepAt(directVerify, packArtifact))
        && 'each cell must run the isolation self-check before it installs dependencies or downloads the release set',
      verifyStepAt < 0 && 'each cell must run node scripts/verify-registry-install.mjs --candidate="$candidates" --mode="$MODE" --round="$ROUND"',
      verifyStepAt >= 0 && !(/^\s+MODE:\s*\$\{\{ matrix\.mode \}\}\s*$/m.test(verifyStep) && /^\s+ROUND:\s*\$\{\{ matrix\.round \}\}\s*$/m.test(verifyStep))
        && 'MODE and ROUND must come from the matrix',
      verifyStepAt >= 0 && !(/^\s+RELEASE_SET_SHA256:\s*\$\{\{ needs\.pack-release\.outputs\.release_set_sha256 \}\}\s*$/m.test(verifyStep)
        && verifyRun.indexOf('release-set.mjs --artifacts "$artifacts" --expected "$RELEASE_SET_SHA256"') >= 0
        && verifyRun.indexOf('release-set.mjs --artifacts "$artifacts" --expected "$RELEASE_SET_SHA256"') < verifyRun.indexOf('verify-registry-install.mjs'))
        && 'each cell must re-verify the pack-release digest before it verifies the install',
      !(stepAt(directVerify, packArtifact) >= 0 && stepAt(directVerify, packArtifact) < verifyStepAt) && 'each cell must download the pack-release artifact before it verifies',
      rebuildsRelease.test(executableSource(directVerify)) && 'the verification job may not build, pack, or re-bind the release set',
      !needsJob(directNpm, 'verify-release-install') && 'publish-npm must need verify-release-install',
    ].filter(Boolean)
    if (failures.length) add(releaseFile, 'WF-RELEASE-VERIFY', `the shared install verification must gate npm publish across every mode × round: ${failures.join('; ')}`)
  }
  if (
    /NPM_TOKEN|NODE_AUTH_TOKEN|_authToken/.test(directRelease)
    || !/node scripts\/tools\/release-npm-publish\.mjs/.test(directNpm)
    || (executableSource(directRelease).match(/node scripts\/tools\/release-npm-publish\.mjs/g) || []).length !== 1
    || !/npmResult\(npmCli,\s*\[\s*'publish',\s*archive,[\s\S]*'--provenance'/.test(releaseNpmPublisher)
    || !/existing\.kind === 'found'[\s\S]*validateRegistryPackage[\s\S]*continue/.test(releaseNpmPublisher)
    || !/existing\.kind !== 'missing'[\s\S]*npmResult\(npmCli,[\s\S]*waitForPublishedPackage/.test(releaseNpmPublisher)
    || !/for \(const item of context\.ordered\) await validateRegistryPackage/.test(releaseNpmPublisher)
    || !/readTagVersions\(npmCli, context\.ordered, context\.targetTag\)/.test(releaseNpmPublisher)
    || /\bstage\b|NPM_TOKEN|NODE_AUTH_TOKEN|_authToken/.test(executableSource(releaseNpmPublisher))
    || !/^\s*assertTokenlessNpmEnvironment\(process\.env\)/m.test(executableSource(releaseNpmPublisher))
    // 發版標籤綁定之後 main 可以繼續前進:發布器不得再回頭比 main
    || /git\/ref\/heads\/main|protected main moved/.test(releaseNpmPublisher)
  ) add(releaseFile, 'WF-TRUSTED-PUBLISH', 'release must use tokenless direct npm publish --provenance with resumable three-package readback, bound to the release tag instead of a moving main')
  if (
    (directRelease.match(/node scripts\/tools\/run-verified-npm\.mjs -- pack \.\/packages\//g) || []).length !== 3
    || (directPack.match(/node scripts\/tools\/run-verified-npm\.mjs -- pack \.\/packages\//g) || []).length !== 3
    // 範本的鎖檔先做好,BOM 才綁它
    || !(stepAt(directPack, /product-template-scaffold-lock\.mjs/) >= 0
      && stepAt(directPack, /product-template-scaffold-lock\.mjs/) < stepAt(directPack, /build-release-bom\.mjs/))
    || (directRelease.match(/node scripts\/tools\/release-sbom\.mjs/g) || []).length !== 1
    || !/release-set\.mjs[\s\S]*--github-output/.test(directPack)
    || !/release_set_sha256:\s*\$\{\{\s*steps\.release_set\.outputs\.sha256\s*\}\}/.test(directPack)
    || !/^\s{6}artifact:\s*release-\$\{\{ github\.run_id \}\}-\$\{\{ github\.run_attempt \}\}\s*$/m.test(directPack)
    || !/actions\/upload-artifact@[a-f0-9]{40}[^\n]*\n\s+with:\s*\n\s+name:\s*release-\$\{\{ github\.run_id \}\}-\$\{\{ github\.run_attempt \}\}\s*\n\s+path:\s*release-artifacts\/\s*$/m.test(directPack)
    // 發布 job 不建置、不打包:只下載 pack-release 那一份,以它的 digest 重驗,才交給發布器
    || rebuildsRelease.test(executableSource(directNpm))
    || !(stepAt(directNpm, packArtifact) >= 0
      && stepAt(directNpm, packArtifact) < stepAt(directNpm, packDigestCheck)
      && stepAt(directNpm, packDigestCheck) < stepAt(directNpm, /node scripts\/tools\/release-npm-publish\.mjs/))
    || rebuildsRelease.test(executableSource(directGithub))
    || !packArtifact.test(directGithub)
    || !packDigestCheck.test(directGithub)
    || !/node scripts\/tools\/release-github-release\.mjs/.test(directGithub)
    || !/compareReleaseAssets/.test(releaseGithubPublisher)
    || !/observed\.digest !== wanted\.digest \|\| observed\.size !== wanted\.size/.test(releaseGithubPublisher)
    || !/release', 'create'/.test(releaseGithubPublisher)
    || !/release', 'upload'/.test(releaseGithubPublisher)
    || !/release', 'edit'/.test(releaseGithubPublisher)
    || !/state\.isImmutable !== true/.test(releaseGithubPublisher)
    || !/repos\/\$\{repository\}\/immutable-releases/.test(releaseOrchestrator)
  ) add(releaseFile, 'WF-RELEASE-EVIDENCE', 'the exact six-file release set must be built once in pack-release, re-verified by digest before every publication, and read back by name, size, digest, and immutability')
  if (/trust-preflight|release-finalize|stage\s+publish|release-npm-(?:approve|promote)|actions\/attest@|test:governance-harnesses|build-storybook/.test(executableSource(directRelease))) {
    add(releaseFile, 'WF-RELEASE-LEGACY', 'retired trust, staging, finalizer, attestation, and duplicate harness gates must stay off the release path')
  }
  // BL-489:補建(Recover)寫完 Release 之後沒派範本同步,走補建的版本範本永遠收不到升級(162)。同一條規則,兩支都要。
  const recoverFile = '.github/workflows/release-recover.yml'
  const recoverSource = sources[recoverFile] || ''
  const recoverWriterJob = [...workflowJobBlocks(recoverSource).values()].find(block => stepsAfterReleaseWriter(block)) || ''
  const releaseTail = stepsAfterReleaseWriter(directGithub)
  const recoverTail = stepsAfterReleaseWriter(recoverWriterJob)
  for (const [file, tail] of [[releaseFile, releaseTail], [recoverFile, recoverTail]]) {
    if (!tail || !hasMirrorHandoff(tail)) {
      add(file, 'WF-RELEASE-MIRROR', `${file}: after release-github-release.mjs, dispatch mirror-published-release with {tag, commit} bound from needs.<bind job>.outputs (BL-489)`)
    }
  }
  // 同族全修:Release 寫入器之後多一步、多一個 dispatch 事件,Recover 沒跟上就紅
  if (releaseTail && recoverTail) {
    const omitted = omittedReleaseSteps(recoverSource)
    const recoverNames = new Set(recoverTail.map(stepName))
    for (const name of releaseTail.map(stepName)) {
      if (!name) add(releaseFile, 'WF-RECOVER-PARITY', 'every step after release-github-release.mjs must have a name so Release Recover can be compared step by step')
      else if (!recoverNames.has(name) && !omitted.has(name)) {
        add(recoverFile, 'WF-RECOVER-PARITY', `release.yml step after the Release writer is missing from Release Recover: "${name}" (add it after the writer, or write "# release-step-omitted: ${name} — <reason>")`)
      }
    }
    const recoverEvents = new Set(dispatchEvents(recoverTail))
    for (const event of dispatchEvents(releaseTail)) {
      if (!recoverEvents.has(event)) add(recoverFile, 'WF-RECOVER-PARITY', `release.yml dispatches ${event} after the Release writer; Release Recover does not`)
    }
  }
  if (sources['.github/workflows/release-finalize.yml']) {
    add('.github/workflows/release-finalize.yml', 'WF-RELEASE-LEGACY', 'the separate release finalizer workflow is retired')
  }

  const publishedMirrorFile = '.github/workflows/mirror-to-published-template.yml'
  const publishedMirror = sources[publishedMirrorFile] || ''
  const publishedMirrorJobs = workflowJobBlocks(publishedMirror)
  const publishedMirrorJob = publishedMirrorJobs.get('mirror-published-release') || ''
  const publishedMirrorEvents = workflowEventNames(publishedMirror.split(/^jobs:\s*$/m)[0])
  if (
    publishedMirrorEvents.length !== 1 || publishedMirrorEvents[0] !== 'repository_dispatch'
    || !/^\s{4}types:\s*\[mirror-published-release\]\s*$/m.test(publishedMirror)
    || /workflow_run|workflow_dispatch|release-finalize|finalizer/.test(executableSource(publishedMirror))
  ) add(publishedMirrorFile, 'WF-MIRROR-TRIGGER', 'the nonblocking mirror may run only from the exact post-publish repository dispatch')
  if (
    publishedMirrorJobs.size !== 1 || !publishedMirrorJob
    || !/^\s{4}if:\s*github\.ref == 'refs\/heads\/main'\s*$/m.test(publishedMirrorJob)
    || !/contents:\s*read/.test(publishedMirrorJob)
    || /contents:\s*write/.test(publishedMirrorJob)
    || !/github\.event\.client_payload\.tag/.test(publishedMirrorJob)
    || !/github\.event\.client_payload\.commit/.test(publishedMirrorJob)
    || !/test "\$event_commit" = "\$main_commit"/.test(publishedMirrorJob)
    || !/test "\$release_commit" = "\$RELEASE_COMMIT"/.test(publishedMirrorJob)
    || !/gh release view/.test(publishedMirrorJob)
    || !/\.isDraft == false/.test(publishedMirrorJob)
    || !/\.publishedAt/.test(publishedMirrorJob)
    || !/gh release download/.test(publishedMirrorJob)
    || !/release-set\.mjs/.test(publishedMirrorJob)
    || !/build-release-bom\.mjs --verify/.test(publishedMirrorJob)
    || !/release-npm-readback\.mjs/.test(publishedMirrorJob)
    || !/product-template-scaffold-lock\.mjs --verify/.test(publishedMirrorJob)
  ) add(publishedMirrorFile, 'WF-MIRROR-RELEASE', 'mirror must verify protected workflow source, exact dispatch identity, live published release, six assets, BOM, npm provenance, and scaffold lock before writing')
  const mirrorTokenAt = publishedMirrorJob.indexOf('secrets.CROSS_REPO_TOKEN')
  const mirrorVerifyAt = publishedMirrorJob.indexOf('Verify six-file release set')
  if (
    mirrorTokenAt < 0 || mirrorVerifyAt < 0 || mirrorTokenAt < mirrorVerifyAt
    || /actions\/create-github-app-token@|GOVERNANCE_WRITER_APP/.test(publishedMirrorJob)
    || /secrets\.[\s\S]{0,300}gh release download/.test(publishedMirrorJob)
  ) add(publishedMirrorFile, 'WF-MIRROR-CREDENTIAL', 'mirror may expose the existing cross-repository token only after all release verification')

  const retiredConsumerAnchor = 'template/ds-product-template/.github/workflows/governance-anchor.yml'
  if (sources[retiredConsumerAnchor]) {
    add(retiredConsumerAnchor, 'WF-RETIRED-CONSUMER-ANCHOR', 'consumer repositories use only audit.yml / Verify consumer; the retired App verdict workflow must not return')
  }

  // BL-230(2026-12-04):DS repo 的 pull_request_target anchor 退役。GitHub 2026-12-02 起對公開 repo 預設擋 pull_request_target
  // (docs.github.com「Default policy for pull_request_target」),本 repo 定案不建放寬政策 —— 這裡的 pull_request_target workflow
  // 只會 startup_failure、零輸出(PR #187 連 13 輪)。四步驗證搬到 ci.yml 的 verify-authority-candidate(pull_request)。
  const retiredAuthorityAnchor = '.github/workflows/governance-anchor.yml'
  if (sources[retiredAuthorityAnchor] !== undefined) {
    add(retiredAuthorityAnchor, 'WF-RETIRED-AUTHORITY-ANCHOR', 'the pull_request_target authority anchor was retired (BL-230); its protected-base verifiers run in ci.yml verify-authority-candidate')
  }
  for (const [file, source] of Object.entries(sources)) {
    if (!file.startsWith('.github/workflows/')) continue
    const preJobs = source.split(/^jobs:\s*$/m)[0]
    if (
      workflowEventNames(preJobs).includes('pull_request_target')
      || /^on:\s*(?:\[[^\]\n]*\bpull_request_target\b|pull_request_target\b)/m.test(preJobs)
    ) add(file, 'WF-PR-TARGET-BLOCKED', 'GitHub blocks pull_request_target on this public repository by default and the repository keeps that default (BL-230); such a workflow only ends in startup_failure, so use pull_request')
  }

  const baseVerifierFile = '.github/workflows/ci.yml'
  const baseVerifier = workflowJobBlocks(sources[baseVerifierFile] || '').get('verify-authority-candidate') || ''
  const baseVerifierSteps = workflowStepBlocks(baseVerifier)
  const baseVerifierExecutable = executableSource(baseVerifier)
  const checkoutAt = (path, ref) => baseVerifierSteps.findIndex(step => /^      - (?:name:[^\n]*\n\s+)?uses:\s*actions\/checkout@[a-f0-9]{40}\b/m.test(step)
    && new RegExp(`^\\s+path:\\s*${path}\\s*(?:#.*)?$`, 'm').test(step)
    && new RegExp(`^\\s+ref:\\s*\\$\\{\\{\\s*github\\.event\\.pull_request\\.${ref}\\.sha\\s*\\}\\}\\s*$`, 'm').test(step)
    && /^\s+persist-credentials:\s*false\s*(?:#.*)?$/m.test(step))
  const trustedCheckoutAt = checkoutAt('trusted', 'base')
  const candidateCheckoutAt = checkoutAt('candidate', 'head')
  const trustedInstallAt = baseVerifierSteps.findIndex(step => /^\s+working-directory:\s*trusted\s*$/m.test(step)
    && /^\s*npm run --silent setup:dependencies -- --vulnerability-policy=report-protected-base-verifier\s*$/m.test(stepRunSource(step) || ''))
  const commandAt = (pattern) => baseVerifierExecutable.search(pattern)
  const privilegedVerifyAt = commandAt(/^[ \t]*(?:(?:-[ \t]+)?run:[ \t]+(?:>-[ \t]*\n[ \t]*)?)?node\s+trusted\/scripts\/gates\/static\/verify-privileged-change\.mjs\b/m)
  const candidateInstallAt = commandAt(/^[ \t]*(?:(?:-[ \t]+)?run:[ \t]+)?node\s+trusted\/scripts\/gates\/static\/install-candidate-dependencies\.mjs\s+--candidate\s+candidate[ \t]*$/m)
  const versionProjectionAt = commandAt(/^[ \t]*(?:(?:-[ \t]+)?run:[ \t]+)?node\s+trusted\/infra\/governance\/lib\/governance-anchor-version-projection\.mjs\b/m)
  const workflowAuditAt = commandAt(/^[ \t]*(?:(?:-[ \t]+)?run:[ \t]+)?node\s+trusted\/scripts\/gates\/static\/audit-workflow-security\.mjs\s+--root\s+candidate[ \t]*$/m)
  const firstVerifierStepAt = baseVerifierSteps.findIndex(step => /\bnode\s+trusted\//.test(stepRunSource(step) || ''))
  // 只准執行 base 那份程式:每一個 node 指令都要指 trusted/ 底下;npm 只准在 trusted/ 跑(候選目錄裡跑 npm = 執行候選的 scripts)。
  const untrustedExecution = baseVerifierSteps.some((step) => {
    const run = executableSource(stepRunSource(step) || '').replace(/\\\r?\n/g, ' ')
    const nodeTargets = [...run.matchAll(/(?:^|[\s;&|(])node[ \t]+(?:--[A-Za-z0-9-]+(?:=\S+)?[ \t]+)*(\S+)/gm)].map(match => match[1])
    if (nodeTargets.some(target => !target.startsWith('trusted/'))) return true
    return /(?:^|[\s;&|(])(?:npm|npx)\b/m.test(run) && !/^\s+working-directory:\s*trusted\s*$/m.test(step)
  })
  const baseVerifierFailures = [
    !baseVerifier && 'job is missing',
    baseVerifier && !/^    if:\s*github\.event_name == 'pull_request'\s*$/m.test(baseVerifier) && "it must run only when github.event_name == 'pull_request'",
    baseVerifier && trustedCheckoutAt < 0 && 'the PR base SHA must be checked out to trusted/ with persist-credentials: false',
    baseVerifier && candidateCheckoutAt < 0 && 'the PR head SHA must be checked out to candidate/ with persist-credentials: false',
    baseVerifier && !/^\s+node-version-file:\s*trusted\/\.node-version\s*$/m.test(baseVerifier) && 'Node must come from trusted/.node-version',
    baseVerifier && (trustedInstallAt < 0 || firstVerifierStepAt < 0 || trustedInstallAt > firstVerifierStepAt) && 'trusted/ dependencies must be installed with report-protected-base-verifier before any verifier runs',
    baseVerifier && !(privilegedVerifyAt >= 0
      && candidateInstallAt > privilegedVerifyAt
      && versionProjectionAt > candidateInstallAt
      && workflowAuditAt > versionProjectionAt) && 'the four protected-base verifiers must run in order: verify-privileged-change → install-candidate-dependencies → governance-anchor-version-projection → audit-workflow-security --root candidate',
    baseVerifier && (baseVerifierExecutable.match(/node\s+trusted\/infra\/governance\/lib\/governance-anchor-version-projection\.mjs\b/g) || []).length !== 1 && 'the version projection must run exactly once',
    baseVerifier && !/^[ \t]*node[ \t]+trusted\/infra\/governance\/lib\/governance-anchor-version-projection\.mjs(?:[ \t]+\\[ \t]*\n[ \t]*|[ \t]+)--trusted-root[ \t]+trusted(?:[ \t]+\\[ \t]*\n[ \t]*|[ \t]+)--candidate-root[ \t]+candidate[ \t]*$/m.test(baseVerifierExecutable) && 'the version projection must bind --trusted-root trusted --candidate-root candidate',
    baseVerifier && /node\s+trusted\/packages\/governance\/bin\/governance\.mjs\s+check\b/.test(baseVerifierExecutable) && 'a direct governance check bypasses the version projection',
    baseVerifier && /\bsecrets(?:\.|\[)|\bgithub\.token\b|\bGITHUB_TOKEN\b|actions\/create-github-app-token@|^\s+[a-z0-9_-]+:\s*write\s*$/mi.test(baseVerifierExecutable) && 'the job must stay credential-free',
    baseVerifier && untrustedExecution && 'only trusted/ programs may execute (every node target under trusted/, npm only in working-directory trusted)',
  ].filter(Boolean)
  if (baseVerifierFailures.length > 0) {
    add(baseVerifierFile, 'WF-BASE-VERIFIER', `verify-authority-candidate (protected-base verifiers on pull_request) is incomplete: ${baseVerifierFailures.join('; ')}`)
  }

  const ci = sources['.github/workflows/ci.yml'] || ''
  // 樣板複製品比對:CI 至少跑一次,而且每一次(--selftest 除外)都帶 --require-mappings —— 一組對照都沒有要紅,不是安靜通過
  const fidelityRuns = executableSource(ci).replace(/\\\r?\n/g, ' ').split(/\r?\n/).filter((line) => /\bcomposition-fidelity-visual-diff\.mjs\b/.test(line) && !/\s--selftest\b/.test(line))
  if (!fidelityRuns.length || !fidelityRuns.every((line) => /\s--require-mappings(?=\s|$)/.test(line))) {
    add('.github/workflows/ci.yml', 'WF-NONVACUOUS', 'composition required check must run in CI and reject zero executable mappings')
  }
  if (/always\(\).*pages_ready/.test(ci)) add('.github/workflows/ci.yml', 'WF-DEPLOY-ON-FAILURE', 'production deploy may not bypass a failed Verify job')
  if (/(?:pages|id-token):\s*write|actions\/deploy-pages@|actions\/upload-pages-artifact@/.test(ci)) {
    add('.github/workflows/ci.yml', 'WF-CI-PRIVILEGE', 'PR/manual CI must remain read-only and may not build, upload, or deploy with Pages/OIDC authority')
  }
  const pagesFile = '.github/workflows/deploy-storybook.yml'
  const pages = sources[pagesFile] || ''
  const pagesJobs = workflowJobBlocks(pages)
  const pagesBuild = pagesJobs.get('build-pages') || ''
  const pagesDeploy = pagesJobs.get('deploy-pages') || ''
  if (
    !/^\s{2}workflow_run:\s*$/m.test(pages)
    || !/^\s{4}workflows:\s*\[CI\]\s*$/m.test(pages)
    || /^\s{2}(?:pull_request|workflow_dispatch|push):/m.test(pages)
    || !/github\.event\.workflow_run\.event == 'push'/.test(pagesBuild)
    || !/github\.event\.workflow_run\.head_branch == 'main'/.test(pagesBuild)
    || !/github\.event\.workflow_run\.conclusion == 'success'/.test(pagesBuild)
    || !/test "\$source_sha" = "\$main_sha"/.test(pagesBuild)
    || /(?:pages|id-token):\s*write|actions\/deploy-pages@/.test(pagesBuild)
    || !needsJob(pagesDeploy, 'build-pages')
    || !/pages:\s*write/.test(pagesDeploy)
    || !/id-token:\s*write/.test(pagesDeploy)
    || !/^\s{4}environment:\s*\n\s{6}name:\s*github-pages\s*$/m.test(pagesDeploy)
    || !/actions\/deploy-pages@[a-f0-9]{40}/.test(pagesDeploy)
  ) add(pagesFile, 'WF-PAGES-PRIVILEGE', 'Pages authority must be isolated in a protected-default workflow_run after successful current-main CI and byte-rebuilt evidence')

  if (!/^ignore-scripts=true$/m.test(rootNpmrc) || !/^legacy-peer-deps=true$/m.test(rootNpmrc)) {
    add('.npmrc', 'WF-NPM-DEFAULTS', 'authority repo must disable lifecycle scripts and pin peer-resolution policy')
  }

  return findings.sort((a, b) => compareUtf8Bytes(
    `${a.file}:${a.rule}:${a.message}`,
    `${b.file}:${b.rule}:${b.message}`,
  ))
}

// BL-514(0.1.0-beta.164):發布到 npm 之前要先跑共用安裝驗證。判定只住消費端 checker —— scripts/governance-check.mjs 的
// GOV-NPM-PUBLISH-001(產品 repo 的 governance:check 跑同一支);這裡以 --npm-publish-verification 執行本檔所在 repo 的那一份
//(PR 上 verify-authority-candidate 是 protected base 那一份)判 root/.github/workflows,不另寫一份判定。
// root 有 release.yml(DS 自己)時,它一定要被認出是發布:認不出 = 判定把 DS 的發布流程當成「不適用」,同樣紅。
export function auditNpmPublishVerification(root = ROOT) {
  const rule = 'WF-NPM-PUBLISH-VERIFY'
  const run = spawnSync(process.execPath, [join(ROOT, 'scripts/governance-check.mjs'), '--repo', root, '--npm-publish-verification', '--json'], {
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
    timeout: 120_000,
  })
  let report = null
  try { report = JSON.parse(run.stdout) } catch {}
  if (![0, 1].includes(run.status) || !report || report.ok !== (run.status === 0) || !Array.isArray(report.diagnostics) || !Array.isArray(report.publishes)) {
    return [{ file: '.github/workflows', rule, message: `the shared npm publish judgment (scripts/governance-check.mjs --npm-publish-verification) did not run (exit ${run.status ?? run.signal}): ${String(run.stderr || run.error?.message || '').trim().slice(0, 500)}` }]
  }
  const findings = report.diagnostics.map((diagnostic) => ({
    file: /^(\.github\/workflows\/[^:\s]+)/.exec(diagnostic.message)?.[1] ?? '.github/workflows',
    rule,
    message: `${diagnostic.message}${diagnostic.evidence ? ` (${diagnostic.evidence})` : ''}`,
  }))
  if (existsSync(join(root, '.github/workflows/release.yml')) && !report.publishes.some((publish) => publish.workflow === '.github/workflows/release.yml')) {
    findings.push({ file: '.github/workflows/release.yml', rule, message: 'the shared npm publish judgment (GOV-NPM-PUBLISH-001) no longer recognizes the npm publish step in release.yml, so it would call this release workflow not applicable' })
  }
  return findings
}

export function auditRepository(root = ROOT) {
  const sources = Object.fromEntries(workflowFiles(root).map((file) => [relative(root, file).replaceAll('\\', '/'), readFileSync(file, 'utf8')]))
  const rootNpmrc = existsSync(join(root, '.npmrc')) ? readFileSync(join(root, '.npmrc'), 'utf8') : ''
  const publisher = join(root, 'scripts/tools/release-npm-publish.mjs')
  const releaseNpmPublisher = existsSync(publisher) ? readFileSync(publisher, 'utf8') : ''
  const githubPublisher = join(root, 'scripts/tools/release-github-release.mjs')
  const releaseGithubPublisher = existsSync(githubPublisher) ? readFileSync(githubPublisher, 'utf8') : ''
  const orchestrator = join(root, 'scripts/tools/release-orchestrator.mjs')
  const releaseOrchestrator = existsSync(orchestrator) ? readFileSync(orchestrator, 'utf8') : ''
  return [...auditWorkflowSources(sources, { rootNpmrc, releaseNpmPublisher, releaseGithubPublisher, releaseOrchestrator }), ...auditNpmPublishVerification(root)]
    .sort((a, b) => compareUtf8Bytes(`${a.file}:${a.rule}:${a.message}`, `${b.file}:${b.rule}:${b.message}`))
}

if (isDirectRun(import.meta.url)) {
  const rootAt = process.argv.indexOf('--root')
  if (rootAt >= 0 && (!process.argv[rootAt + 1] || process.argv[rootAt + 1].startsWith('--'))) {
    console.error('usage: audit-workflow-security.mjs [--root <repository>]')
    process.exit(2)
  }
  const findings = auditRepository(rootAt >= 0 ? resolve(process.argv[rootAt + 1]) : ROOT)
  if (findings.length) {
    for (const finding of findings) console.error(`❌ ${finding.rule} ${finding.file}: ${finding.message}`)
    process.exit(1)
  }
  console.log(`✅ workflow security policy PASS (${workflowFiles(ROOT).length} workflows, no floating actions/lifecycle installs/bypasses/early credentials)`)
}
