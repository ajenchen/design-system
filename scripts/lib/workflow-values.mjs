// workflow 安全規則裡「判解析後的值」的那一半,由 scripts/gates/static/audit-workflow-security.mjs 呼叫;另一半是它照舊逐行比原始碼。
// 逐行比看不到同一件事的別種 YAML 寫法(鍵加引號、寫成一行、換縮排),也會把 env、heredoc 裡放的一行字當成真的設定。
// 這裡只看物件:事件、權限、needs、if、步驟的 env / with / run 各讀各的欄位,字放錯地方就不算數。
import yaml from 'js-yaml'

export const CONSUMER_RECEIVER_WORKFLOW = 'template/ds-product-template/.github/workflows/sync-design-system.yml'
export const REBUILDS_RELEASE = /run-verified-npm\.mjs\s+--\s+pack\b|\b(?:npm|pnpm|yarn)\s+pack\b|--pack-only\b|\bbuild:lib\b|release-sbom\.mjs|product-template-scaffold-lock\.mjs|build-published-template-mirror\.mjs|build-release-bom\.mjs(?!\s+--verify)|--github-output\b|actions\/upload-artifact@/
const PLAIN_KEY = /^[A-Za-z0-9_.-]+$/
const isMap = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const isScalar = (value) => value === null || typeof value !== 'object'

/**
 * 回 { doc } 或 { error }。讀不出唯一意思的一律 error:解析失敗、重複鍵、多份文件(js-yaml 會丟錯)、錨點與別名、
 * 合併鍵(CORE_SCHEMA 不合併,留下的 `<<` 不是一般的鍵)、U+0085 / U+2028 / U+2029(各家解析器對它們算不算換行不一致)。
 */
export function readWorkflow(source) {
  if (/[\u0085\u2028\u2029]/.test(source)) return { error: 'U+0085, U+2028 and U+2029 are line breaks to some YAML parsers and text to others' }
  let anchors = null
  let doc
  try {
    doc = yaml.load(source, { schema: yaml.CORE_SCHEMA, listener: (event, state) => { anchors = state.anchorMap } })
  } catch (error) {
    return { error: `YAML does not parse: ${String(error.message).split('\n')[0]}` }
  }
  // 讀不到錨點表(換了 js-yaml 版本)也算讀不懂,不當成沒有錨點
  if (!isMap(anchors) || Object.keys(anchors).length) return { error: 'anchors and aliases are not allowed' }
  const key = (function oddKey(value) {
    if (isScalar(value)) return null
    if (!Array.isArray(value)) for (const name of Object.keys(value)) if (!PLAIN_KEY.test(name)) return name
    for (const child of Object.values(value)) {
      const found = oddKey(child)
      if (found !== null) return found
    }
    return null
  })(doc)
  if (key !== null) return { error: `key ${JSON.stringify(key)} is not a plain name` }
  if (!isMap(doc) || !isMap(doc.jobs)) return { error: 'a workflow must be a mapping with a jobs mapping' }
  for (const [id, job] of Object.entries(doc.jobs)) {
    if (!/^[A-Za-z0-9_-]+$/.test(id) || !isMap(job) || !Object.keys(job).length || !(job.steps === undefined || (Array.isArray(job.steps) && job.steps.every(isMap)))) return { error: `job ${id} must have a plain name and settings, and its steps must be a list of mappings` }
  }
  return { doc }
}

/** 物件裡每一個字串的每一行 */
const stringLines = (value) => (isScalar(value) ? (typeof value === 'string' ? value.split(/\r\n|\r|\n/) : []) : Object.values(value).flatMap(stringLines))

export function executableSource(source) {
  return source.split(/\r?\n/).filter((line) => !line.trimStart().startsWith('#')).join('\n')
}

export function dynamicNodeCodeKind(runSource) {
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

// Recover 不該有的 Release 步驟:在 release-recover.yml 寫 `# release-step-omitted: <步驟名> — <理由>`(理由不得空白)
export function omittedReleaseSteps(source) {
  return new Map([...source.matchAll(/^[ \t]*# release-step-omitted:[ \t]*(\S.*?)[ \t]+—[ \t]+(\S.*?)[ \t]*$/gm)].map(match => [match[1], match[2]]))
}

const UBUNTU_RUNNER = 'ubuntu-24.04'
/** 唯一的例外:這一支 workflow 的這兩個 job 各自另外可以開一台寫死版本的機器(量 macOS 與 Windows 才有的捲軸、字型與 Safari,Linux 上量不到)。逐行比與看值兩層都讀這一份 */
const RUNNER_EXCEPTIONS = Object.freeze({ '.github/workflows/a11y-and-size.yml': Object.freeze({ 'platform-chrome': 'macos-15', 'platform-windows': 'windows-2025' }) })
/** 這一支的這一個 job 能不能開 label 這一台 */
export const runnerAllowed = (file, job, label) => label === UBUNTU_RUNNER || (Object.hasOwn(RUNNER_EXCEPTIONS, file) && Object.hasOwn(RUNNER_EXCEPTIONS[file], job) && label === RUNNER_EXCEPTIONS[file][job])

/**
 * 開哪一台只准寫死的字:變數、矩陣、清單、群組一律 false —— 看不出實際開哪一台的寫法不能當成沒事(2026-12-30:`${{ matrix.os }}` 讓一台 macOS 繞過這條)。
 * 沒寫 runs-on 的只有一種:呼叫本 repo 的可重用 workflow(那一支自己也在受審清單裡);呼叫外面的看不到它開哪一台。
 */
function exactRunnerValue(file, id, job) {
  if ('runs-on' in job) return runnerAllowed(file, id, job['runs-on'])
  return typeof job.uses === 'string' && /^\.\/\.github\/workflows\/[A-Za-z0-9_.-]+\.ya?ml$/.test(job.uses)
}

/** 每一個 job 與步驟的動作釘版、checkout 憑證、安裝腳本、npx、失敗也放行、跳過條件、開哪一台 */
function auditPlaces(file, doc, requiredPullRequest, need) {
  const { jobs, ...header } = doc
  const places = [['workflow header', header], ...Object.entries(jobs).flatMap(([id, { steps = [], ...job }]) => [[`job ${id}`, job], ...steps.map((step, index) => [`job ${id} step ${index + 1}`, step])])]
  for (const [where, place] of places) {
    if ('uses' in place && !/^(?:\.\/|docker:\/\/)/.test(String(place.uses))) {
      const uses = String(place.uses)
      if (!/^[a-f0-9]{40}$/.test(uses.split('@').at(-1))) need('WF-ACTION-PIN', false, `${where}: external action must use a full commit SHA (${uses})`)
      if (/^actions\/checkout@/i.test(uses) && String(place.with?.['persist-credentials']) !== 'false') {
        need('WF-CHECKOUT-CREDS', false, `${where}: checkout must set persist-credentials: false`)
      }
    }
    for (const line of stringLines(place)) {
      const executable = line.trim() && !line.trimStart().startsWith('#')
      if (executable && /\bnpm\s+ci\b/.test(line) && !line.includes('--ignore-scripts')) {
        need('WF-LIFECYCLE', false, `${where}: npm ci must explicitly disable lifecycle scripts (${line.trim()})`)
      }
      if (executable && /\bnpx\s+/.test(line) && !/\bnpx\s+--no-install\b/.test(line)) {
        need('WF-NPX', false, `${where}: npx must use --no-install (${line.trim()})`)
      }
    }
    if (![undefined, null, false, 'false'].includes(place['continue-on-error'])
      && (requiredPullRequest.includes(file) || file === '.github/workflows/release.yml')) {
      need('WF-FAIL-OPEN', false, `${where}: required workflows may not fail open`)
    }
    if (/\[skip-|skip[_-](?:visual|composition|governance)/i.test(String(place.if ?? ''))) {
      need('WF-BYPASS', false, `${where}: user-controlled skip conditions are forbidden`)
    }
  }
  for (const [job, value] of Object.entries(jobs)) if (!exactRunnerValue(file, job, value)) need('WF-RUNNER-PIN', false, `job ${job}: runs-on must be the literal ubuntu-24.04 image (variables, matrix, lists and other labels are rejected)`)
}

const expr = (value) => String(value ?? '').replace(/\$\{\{\s*([\s\S]*?)\s*\}\}/g, (_, inner) => `\${{ ${inner} }}`).trim()
const list = (value) => [value ?? []].flat().map(String)
const events = (doc) => (isMap(doc.on) ? doc.on : Object.fromEntries(list(doc.on).map((event) => [event, null])))
const steps = (job) => job?.steps ?? []
const needs = (job, id) => list(job?.needs).includes(id)
const shellText = (run) => String(run ?? '').replace(/\\\r?\n/g, ' ')
/** 「不准有」用:底下每一個鍵與字串,步驟的 run 去掉整行註解。寧可多看 */
const strings = (value) => (isScalar(value)
  ? [String(value ?? '')]
  : Object.entries(value).flatMap(([key, child]) => (key === 'run' && typeof child === 'string'
    ? [key, ...child.split(/\r\n|\r|\n/).filter((line) => !/^\s*#/.test(line))]
    : [key, ...strings(child)])))
const allText = (value) => strings(value).join('\n')

/** job 真正拿到的權限:自己沒寫就用整份的 */
const permissions = (doc, job) => {
  const value = job?.permissions ?? doc?.permissions
  return value === 'write-all' ? { '*': 'write' } : isMap(value) ? value : {}
}
const writes = (granted, ...names) => granted['*'] === 'write' || names.some((name) => granted[name] === 'write')
const writesAny = (granted) => Object.values(granted).includes('write')

/**
 * 「一定要有」用:run 裡真的當成指令開頭的每一行。註解、heredoc 內容、跨行引號裡的字都不是指令,放一行假的不算數;
 * `\`、`|`、`&&`、`||` 結尾的接成同一行。沒做完整的 shell 解析:`if false; then …`、沒被呼叫的函式看不出來
 */
export function shellCommands(run) {
  const commands = []
  let quote = null
  let heredocs = []
  let joined = false
  for (const line of shellText(run).split(/\r\n|\r|\n/)) {
    if (!quote && heredocs.length) {
      if (line.trim() === heredocs[0]) heredocs.shift()
      continue
    }
    const inside = quote !== null
    let kept = ''
    for (let at = 0; at < line.length; at += 1) {
      const char = line[at]
      if (quote) {
        if (char === '\\' && quote === '"') { kept += char + (line[at + 1] ?? ''); at += 1; continue }
        if (char === quote) quote = null
      } else if (char === '\\') { kept += char + (line[at + 1] ?? ''); at += 1; continue
      } else if (char === '"' || char === "'") quote = char
      else if (char === '#' && (at === 0 || /[\s;&|(]/.test(line[at - 1]))) break
      else if (line.startsWith('<<', at) && line[at + 2] !== '<' && line[at - 1] !== '<') {
        const word = line.slice(at).match(/^<<-?\s*(?:'([^']+)'|"([^"]+)"|\\?([^\s;&|<>()'"]+))/)
        if (word) { heredocs.push(word[1] ?? word[2] ?? word[3]); kept += word[0]; at += word[0].length - 1; continue }
      }
      kept += char
    }
    const text = kept.replace(/\s+/g, ' ').trim()
    if (inside || joined) commands[commands.length - 1] += ` ${text}`
    else if (text) commands.push(text)
    joined = !quote && (text ? /(?:\||&&)$/.test(text) : joined)
  }
  return commands
}

/** 實際生效的 shell:步驟自己的 → job 的 defaults → 整份的 defaults(空字串當沒寫)。auditWorkflowValues 開頭逐步記下;以物件為鍵,改寫步驟要用 withoutIf 帶過去 */
const effectiveShell = new WeakMap()
const noteShells = (doc) => {
  for (const job of Object.values(doc.jobs)) for (const step of steps(job)) effectiveShell.set(step, step.shell || job.defaults?.run?.shell || doc.defaults?.run?.shell)
}
const withoutIf = (step) => { const copy = { ...step, if: undefined }; effectiveShell.set(copy, effectiveShell.get(step)); return copy }
/** 會照跑整段、紅了會擋的 shell,整串相符才算:`bash -n {0}` 只查語法、`true {0}` 什麼都不跑 */
const RUNS_ALL = /^(?:|bash|bash -eo pipefail \{0\}|node (?:\.\.\/)*scripts\/gates\/static\/ci-tail-keep-annotations\.mjs --shell \{0\})$/
/** 這一步一定會跑、紅了會擋:沒有條件、沒有設成失敗也放行、shell 真的會跑 */
const live = (step) => step.if === undefined && [undefined, null, false, 'false'].includes(step['continue-on-error']) && RUNS_ALL.test(String((effectiveShell.has(step) ? effectiveShell.get(step) : step.shell) ?? ''))
/** 第一個符合的指令在 job 裡的先後;沒有 = -1 */
const commandAt = (job, pattern) => {
  for (const [index, step] of steps(job).entries()) {
    const line = live(step) ? shellCommands(step.run).findIndex((command) => pattern.test(command)) : -1
    if (line >= 0) return index * 1e4 + line
  }
  return -1
}
const has = (job, pattern) => commandAt(job, pattern) >= 0
const actionAt = (job, action, accepts = () => true) => {
  const index = steps(job).findIndex((step) => live(step) && new RegExp(`^${action}@[a-f0-9]{40}$`, 'i').test(String(step.uses ?? '')) && accepts(step.with ?? {}))
  return index < 0 ? -1 : index * 1e4
}
const ordered = (...positions) => positions.every((at, index) => at >= 0 && (index === 0 || at > positions[index - 1]))
const occurrences = (value, pattern) => (allText(value).match(pattern) ?? []).length

const DIGEST = '${{ needs.pack-release.outputs.release_set_sha256 }}'
const DIGEST_CHECK = /^node \S*release-set\.mjs\b.* --expected "\$\{\{ needs\.pack-release\.outputs\.release_set_sha256 \}\}"/
const packArtifactAt = (job) => actionAt(job, 'actions/download-artifact', (input) => expr(input.name) === '${{ needs.pack-release.outputs.artifact }}')
const handsOffMirror = (tail) => tail.some((step) => /^\$\{\{ needs\.[A-Za-z0-9_-]+\.outputs\.tag \}\}$/.test(expr(step.env?.RELEASE_TAG))
  && /^\$\{\{ needs\.[A-Za-z0-9_-]+\.outputs\.release_commit \}\}$/.test(expr(step.env?.RELEASE_COMMIT))
  && has({ steps: [step] }, /^jq -n --arg tag "\$RELEASE_TAG" --arg commit "\$RELEASE_COMMIT" '\{event_type:"mirror-published-release",client_payload:\{tag:\$tag,commit:\$commit\}\}' \| gh api --method POST "repos\/\$\{GITHUB_REPOSITORY\}\/dispatches" --input -$/))
const afterReleaseWriter = (job) => {
  const at = steps(job).findIndex((step) => has({ steps: [step] }, /^node \S*release-github-release\.mjs\b/))
  return at < 0 ? null : steps(job).slice(at + 1)
}
const dispatched = (tail) => tail.flatMap((step) => [...allText(step).matchAll(/event_type:"([^"]+)"/g)].map((match) => match[1]))

/** 每一支都要守的:讀事件、權限、步驟的值 */
function auditOne(file, doc, need) {
  const { jobs, ...header } = doc
  const on = events(doc)
  const everything = allText(doc)
  const jobList = Object.entries(jobs)
  const inputs = /\$\{\{\s*inputs\./.test(allText(header))
  const selectable = (...names) => names.some((name) => name in on)
  const mainPushOnly = !('push' in on) || (list(on.push?.branches).join() === 'main' && !('tags' in on.push) && !('branches-ignore' in on.push))
  const granted = [permissions(doc), ...jobList.map(([, job]) => permissions(doc, job))]
  const asks = (...names) => (function walk(value) {
    return !isScalar(value) && Object.entries(value).some(([key, child]) => (names.includes(key) && child === 'write') || walk(child))
  })(doc)

  for (const [id, job] of jobList) {
    for (const [index, step] of steps(job).entries()) {
      const kind = dynamicNodeCodeKind(step.run)
      need('WF-NODE-DYNAMIC-CODE', !kind, `job ${id} step ${index + 1}: Node.js ${kind} is forbidden; invoke a committed static CLI and pass only data arguments`)
      need('WF-PR-TARGET-SHELL-INTERPOLATION', !('pull_request_target' in on) || !/\$\{\{\s*github\.event\.pull_request(?:\.|\[)/.test(String(step.run ?? '')),
        `job ${id} step ${index + 1}: pull_request_target run may not directly interpolate candidate pull-request fields; bind them through env and use quoted shell variables`)
    }
    const own = permissions(doc, job)
    need('WF-REGISTRY-OIDC-SEPARATION', !(writes(own, 'packages') && writes(own, 'id-token', 'attestations')), `job ${id}: registry mutation and OIDC/attestation authority must be isolated in different digest-bound jobs`)
    if (/\bnpm\s+ci\b/.test(shellText(allText(steps(job)))) && file !== 'template/ds-product-template/.github/workflows/audit.yml') {
      need('WF-SIGNATURE-AUDIT', has(job, /^(?:\.\/node_modules\/\.bin\/)?npm audit signatures\b/), `job ${id}: npm ci must be followed by registry signature verification`)
      need('WF-VULNERABILITY-AUDIT', file === CONSUMER_RECEIVER_WORKFLOW || has(job, /^(?:\.\/node_modules\/\.bin\/)?npm audit\b.* --audit-level=high\b/), `job ${id}: npm ci must reject high-severity advisories`)
    }
  }
  need('WF-PRIVILEGED-TRIGGER', !granted.some((own) => writes(own, 'id-token', 'attestations', 'pages')) || (mainPushOnly && !inputs && !selectable('workflow_dispatch', 'pull_request')),
    'OIDC, attestation, or Pages authority may not be loaded from PR, workflow_dispatch, tag, or non-default branch workflow code')
  need('WF-PRIVILEGED-TRIGGER', !/GOVERNANCE_WRITER_APP/.test(everything) || (mainPushOnly && !inputs && !selectable('workflow_dispatch', 'pull_request', 'pull_request_target')),
    'Writer App authority may run only from protected-default push, workflow_run, or repository_dispatch; branch-selectable triggers and inputs are forbidden')
  need('WF-PRIVILEGED-TRIGGER', !/GOVERNANCE_CHECK_APP/.test(everything) || (!inputs && !selectable('workflow_dispatch', 'pull_request', 'push')),
    'Check App authority must be loaded through protected-base pull_request_target or a closed protected-default repository_dispatch; branch-selectable triggers and inputs are forbidden')
  need('WF-PR-PERMISSION', !('pull_request' in on) || !granted.some(writesAny), 'pull_request workflow grants a write permission at top level or inside a job')
  need('WF-PR-SECRET', !('pull_request' in on) || !/\bsecrets(?:\.|\[)/.test(everything), 'pull_request workflow may not receive repository or environment secrets')
  need('WF-PR-TARGET-BLOCKED', !('pull_request_target' in on) || !file.startsWith('.github/workflows/'),
    'GitHub blocks pull_request_target on this public repository by default and the repository keeps that default (BL-230); such a workflow only ends in startup_failure, so use pull_request')
  if ('pull_request_target' in on) {
    need('WF-PR-TARGET-WRITE', !writesAny(permissions(doc)), 'pull_request_target workflow may not grant write permission')
    need('WF-PR-TARGET-REF', jobList.some(([, job]) => actionAt(job, 'actions/checkout', (input) => ['${{ github.event.pull_request.head.sha }}', '${{ steps.request.outputs.head_sha }}'].includes(expr(input.ref))) >= 0),
      'pull_request_target workflow must explicitly checkout the PR head SHA')
    const verdict = jobs['publish-app-verdict']
    const early = allText({ ...header, jobs: { ...jobs, 'publish-app-verdict': null } })
    need('WF-PR-TARGET-SECRET', !/\bsecrets\./.test(everything) || (!/\bsecrets\./.test(early) && needs(verdict, 'verify-candidate') && /^(?:\$\{\{\s*)?always\(\)/.test(String(verdict.if ?? ''))),
      'pull_request_target secrets are allowed only in a fresh verdict job after credential-free verification')
  }
  need('WF-APP-LEGACY-SECRET', !/\bGOVERNANCE_APP_(?:ID|PRIVATE_KEY)\b/.test(everything), 'the ambiguous legacy Governance App secret is forbidden; use distinct check-only and writer Apps')
  need('WF-APP-SEPARATION', !(/GOVERNANCE_CHECK_APP/.test(everything) && /GOVERNANCE_WRITER_APP/.test(everything)), 'one workflow may not receive both Governance Check and Governance Writer App identities')
  need('WF-APP-SEPARATION', !(/GOVERNANCE_WRITER_APP/.test(everything) && asks('permission-checks')), 'Governance Writer App workflows may not request Checks write')
  need('WF-APP-SEPARATION', !(/GOVERNANCE_CHECK_APP/.test(everything) && asks('permission-contents', 'permission-pull-requests')), 'Governance Check App workflows may not request repository mutation permissions')
}

function auditRelease(doc, need, { installModes, rounds }) {
  const jobs = doc.jobs
  const { 'resolve-release-request': resolveJob, 'pack-release': pack, 'verify-release-install': verify, 'publish-npm': npm, 'publish-github-release': github } = jobs
  const on = events(doc)
  const everything = allText(doc)
  const readOnly = (job) => permissions(doc, job).contents === 'read' && !writesAny(permissions(doc, job)) && !(job && 'environment' in job)
  need('WF-RELEASE-TRIGGER', Object.keys(on).join() === 'repository_dispatch' && list(on.repository_dispatch?.types).join() === 'stage-protected-release', 'release must load only from protected-default repository_dispatch')
  need('WF-RELEASE-IDENTITY', Object.keys(jobs).join() === 'resolve-release-request,pack-release,verify-release-install,publish-npm,publish-github-release'
    && expr(resolveJob?.if) === "github.ref == 'refs/heads/main'"
    && has(resolveJob, /^test "\$event_commit" = "\$main_commit"/) && has(resolveJob, /^test "\$tag_commit" = "\$main_commit"/),
  'release must have exactly five named jobs in order (resolve-release-request, pack-release, verify-release-install, publish-npm, publish-github-release) and bind event SHA plus exact tag to current main')
  const npmGrant = permissions(doc, npm)
  const githubGrant = permissions(doc, github)
  need('WF-RELEASE-PRIVILEGE', needs(pack, 'resolve-release-request') && readOnly(pack)
    && needs(verify, 'resolve-release-request') && needs(verify, 'pack-release') && readOnly(verify)
    && needs(npm, 'resolve-release-request') && needs(npm, 'pack-release') && (npm.environment?.name ?? npm.environment) === 'npm-release'
    && npmGrant.contents === 'read' && npmGrant['id-token'] === 'write' && !writes(npmGrant, 'contents', 'attestations')
    && Object.entries(jobs).every(([id, job]) => id === 'publish-npm' || !writes(permissions(doc, job), 'id-token'))
    && needs(github, 'resolve-release-request') && needs(github, 'pack-release') && needs(github, 'publish-npm')
    && githubGrant.actions === 'read' && githubGrant.contents === 'write' && !writes(githubGrant, 'id-token', 'attestations'),
  'npm OIDC must live only in publish-npm, apart from the credential-free pack and install-verification jobs and the GitHub contents job')

  const matrix = isMap(verify?.strategy?.matrix) ? verify.strategy.matrix : {}
  const accepted = [installModes.current, installModes.previous ?? installModes.current].map((modes) => [...(modes ?? [])].join())
  const verifyCommand = /^node scripts\/verify-registry-install\.mjs --candidate="\$candidates" --mode="\$MODE" --round="\$ROUND"/
  const selfCheckAt = commandAt(verify, /^node \S*registry-install-runner\.mjs --isolation-self-check --mode="\$MODE"/)
  const installAt = commandAt(verify, /^npm run --silent setup:dependencies\b/)
  const verifyAt = commandAt(verify, verifyCommand)
  const verifyStep = steps(verify)[Math.floor(verifyAt / 1e4)] ?? {}
  const downloadAt = packArtifactAt(verify)
  const failures = [
    !accepted.includes(list(matrix.mode).join()) && `matrix.mode must be exactly [${accepted[0]}]`,
    list(matrix.round).join() !== rounds.join() && `matrix.round must be exactly [${rounds.join()}]`,
    Object.keys(matrix).some((key) => !['mode', 'round'].includes(key)) && 'the matrix may carry only mode and round',
    verify && ('if' in verify || 'continue-on-error' in verify) && 'the job may not carry if: or continue-on-error:',
    !(ordered(selfCheckAt, installAt) && ordered(selfCheckAt, downloadAt) && expr(steps(verify)[Math.floor(selfCheckAt / 1e4)]?.env?.MODE) === '${{ matrix.mode }}')
      && 'each cell must run the isolation self-check of its own mode before it installs dependencies or downloads the release set',
    verifyAt < 0 && 'each cell must run node scripts/verify-registry-install.mjs --candidate="$candidates" --mode="$MODE" --round="$ROUND"',
    !(expr(verifyStep.env?.MODE) === '${{ matrix.mode }}' && expr(verifyStep.env?.ROUND) === '${{ matrix.round }}') && 'MODE and ROUND must come from the matrix',
    !(expr(verifyStep.env?.RELEASE_SET_SHA256) === DIGEST && ordered(commandAt({ steps: [verifyStep] }, /^node \S*release-set\.mjs --artifacts "\$artifacts" --expected "\$RELEASE_SET_SHA256"/), commandAt({ steps: [verifyStep] }, verifyCommand)))
      && 'each cell must re-verify the pack-release digest before it verifies the install',
    !ordered(downloadAt, verifyAt) && 'each cell must download the pack-release artifact before it verifies',
    REBUILDS_RELEASE.test(allText(verify)) && 'the verification job may not build, pack, or re-bind the release set',
    !needs(npm, 'verify-release-install') && 'publish-npm must need verify-release-install',
    [npm, github].some((job) => job && ('if' in job || 'continue-on-error' in job)) && 'the publish jobs may not carry if: or continue-on-error: (always() publishes after a red verification)',
  ].filter(Boolean)
  need('WF-RELEASE-VERIFY', failures.length === 0, `the shared install verification must gate npm publish across every mode × round: ${failures.join('; ')}`)

  const publishAt = commandAt(npm, /^node scripts\/tools\/release-npm-publish\.mjs\b/)
  need('WF-TRUSTED-PUBLISH', !/NPM_TOKEN|NODE_AUTH_TOKEN|_authToken/.test(everything) && publishAt >= 0 && occurrences(doc, /node scripts\/tools\/release-npm-publish\.mjs/g) === 1,
    'release must use tokenless direct npm publish --provenance with resumable three-package readback, bound to the release tag instead of a moving main')
  const packCommands = steps(pack).filter(live).flatMap((step) => shellCommands(step.run)).filter((command) => /^node scripts\/tools\/run-verified-npm\.mjs -- pack \.\/packages\//.test(command))
  const bindStep = steps(pack).find((step) => has({ steps: [step] }, /^node \S*release-set\.mjs\b.* --github-output\b/))
  const artifact = 'release-${{ github.run_id }}-${{ github.run_attempt }}'
  need('WF-RELEASE-EVIDENCE', packCommands.length === 3 && occurrences(doc, /run-verified-npm\.mjs -- pack \.\/packages\//g) === 3
    && ordered(commandAt(pack, /^node \S*product-template-scaffold-lock\.mjs\b/), commandAt(pack, /^node \S*build-release-bom\.mjs\b/))
    && has(pack, /^node scripts\/tools\/release-sbom\.mjs\b/) && occurrences(doc, /node scripts\/tools\/release-sbom\.mjs/g) === 1
    && bindStep?.id === 'release_set' && expr(pack.outputs?.release_set_sha256) === '${{ steps.release_set.outputs.sha256 }}' && expr(pack.outputs?.artifact) === artifact
    && actionAt(pack, 'actions/upload-artifact', (input) => expr(input.name) === artifact && input.path === 'release-artifacts/') >= 0
    && !REBUILDS_RELEASE.test(allText(npm)) && ordered(packArtifactAt(npm), commandAt(npm, DIGEST_CHECK), publishAt)
    && !REBUILDS_RELEASE.test(allText(github)) && ordered(packArtifactAt(github), commandAt(github, DIGEST_CHECK), commandAt(github, /^node scripts\/tools\/release-github-release\.mjs\b/)),
  'the exact six-file release set must be built once in pack-release, re-verified by digest before every publication, and read back by name, size, digest, and immutability')
  need('WF-RELEASE-LEGACY', !/trust-preflight|release-finalize|stage\s+publish|release-npm-(?:approve|promote)|actions\/attest@|test:governance-harnesses|build-storybook/.test(everything),
    'retired trust, staging, finalizer, attestation, and duplicate harness gates must stay off the release path')
}

function auditMirror(doc, need) {
  const on = events(doc)
  const job = doc.jobs['mirror-published-release']
  const granted = permissions(doc, job)
  need('WF-MIRROR-TRIGGER', Object.keys(on).join() === 'repository_dispatch' && list(on.repository_dispatch?.types).join() === 'mirror-published-release'
    && !/workflow_run|workflow_dispatch|release-finalize|finalizer/.test(allText(doc)), 'the nonblocking mirror may run only from the exact post-publish repository dispatch')
  const identity = steps(job).find((step) => has({ steps: [step] }, /^test "\$release_commit" = "\$RELEASE_COMMIT"/))
  const verifiedAt = [
    /^node \S*release-set\.mjs\b/, /^node \S*build-release-bom\.mjs --verify\b/, /^node \S*release-npm-readback\.mjs\b/, /^node \S*product-template-scaffold-lock\.mjs --verify\b/,
  ].map((pattern) => commandAt(job, pattern))
  need('WF-MIRROR-RELEASE', Object.keys(doc.jobs).join() === 'mirror-published-release' && expr(job.if) === "github.ref == 'refs/heads/main'"
    && granted.contents === 'read' && !writes(granted, 'contents')
    && expr(identity?.env?.RELEASE_TAG) === '${{ github.event.client_payload.tag }}' && expr(identity?.env?.RELEASE_COMMIT) === '${{ github.event.client_payload.commit }}'
    && has(job, /^test "\$event_commit" = "\$main_commit"/) && has(job, /^release_json="\$\(gh release view /) && has(job, /^jq -e .*\.isDraft == false.*\.publishedAt/)
    && has(job, /^gh release download\b/) && verifiedAt.every((at) => at >= 0),
  'mirror must verify protected workflow source, exact dispatch identity, live published release, six assets, BOM, npm provenance, and scaffold lock before writing')
  const tokenAt = steps(job).findIndex((step) => /\bsecrets\b/.test(allText(step)))
  const settings = { ...job, steps: null }
  need('WF-MIRROR-CREDENTIAL', tokenAt >= 0 && verifiedAt.every((at) => at >= 0 && at < tokenAt * 1e4) && !/\bsecrets\./.test(allText({ ...doc, jobs: { settings } }))
    && !/actions\/create-github-app-token@|GOVERNANCE_WRITER_APP/.test(allText(job)), 'mirror may expose the existing cross-repository token only after all release verification')
}

function auditBaseVerifier(doc, need) {
  const job = doc.jobs['verify-authority-candidate']
  const checkoutAt = (path, side) => actionAt(job, 'actions/checkout', (input) => input.path === path && String(input['persist-credentials']) === 'false' && expr(input.ref) === `\${{ github.event.pull_request.${side}.sha }}`)
  const trusted = (step) => (step['working-directory'] ?? job.defaults?.run?.['working-directory'] ?? doc.defaults?.run?.['working-directory']) === 'trusted'
  const installAt = steps(job).findIndex((step) => trusted(step) && has({ steps: [step] }, /^npm run --silent setup:dependencies -- --vulnerability-policy=report-protected-base-verifier$/))
  const verifiers = [
    /^node trusted\/scripts\/gates\/static\/verify-privileged-change\.mjs\b/,
    /^node trusted\/scripts\/gates\/static\/install-candidate-dependencies\.mjs --candidate candidate$/,
    /^node trusted\/infra\/governance\/lib\/governance-anchor-version-projection\.mjs --trusted-root trusted --candidate-root candidate$/,
    /^node trusted\/scripts\/gates\/static\/audit-workflow-security\.mjs --root candidate$/,
  ].map((pattern) => commandAt(job, pattern))
  const untrusted = steps(job).some((step) => {
    const run = shellText(String(step.run ?? '').split(/\r?\n/).filter((line) => !/^\s*#/.test(line)).join('\n'))
    const targets = [...run.matchAll(/(?:^|[\s;&|(])node[ \t]+(?:--[A-Za-z0-9-]+(?:=\S+)?[ \t]+)*(\S+)/gm)].map((match) => match[1])
    return targets.some((target) => !target.startsWith('trusted/')) || (/(?:^|[\s;&|(])(?:npm|npx)\b/m.test(run) && !trusted(step))
  })
  const failures = !job ? ['job is missing'] : [
    expr(job.if) !== "github.event_name == 'pull_request'" && "it must run only when github.event_name == 'pull_request'",
    ![undefined, null, false, 'false'].includes(job['continue-on-error']) && 'the job may not carry continue-on-error',
    checkoutAt('trusted', 'base') < 0 && 'the PR base SHA must be checked out to trusted/ with persist-credentials: false',
    checkoutAt('candidate', 'head') < 0 && 'the PR head SHA must be checked out to candidate/ with persist-credentials: false',
    actionAt(job, 'actions/setup-node', (input) => input['node-version-file'] === 'trusted/.node-version') < 0 && 'Node must come from trusted/.node-version',
    !(installAt >= 0 && ordered(installAt * 1e4, verifiers[0])) && 'trusted/ dependencies must be installed with report-protected-base-verifier before any verifier runs',
    !ordered(...verifiers) && 'the four protected-base verifiers must run in order: verify-privileged-change → install-candidate-dependencies → governance-anchor-version-projection --trusted-root trusted --candidate-root candidate → audit-workflow-security --root candidate',
    /node\s+trusted\/packages\/governance\/bin\/governance\.mjs\s+check\b/.test(shellText(allText(job))) && 'a direct governance check bypasses the version projection',
    (writesAny(permissions(doc, job)) || /\bsecrets(?:\.|\[)|\bgithub\.token\b|\bGITHUB_TOKEN\b|actions\/create-github-app-token@/i.test(allText(job))) && 'the job must stay credential-free',
    untrusted && 'only trusted/ programs may execute (every node target under trusted/, npm only in working-directory trusted)',
  ].filter(Boolean)
  need('WF-BASE-VERIFIER', failures.length === 0, `verify-authority-candidate (protected-base verifiers on pull_request) is incomplete: ${failures.join('; ')}`)
}

function auditPages(doc, need) {
  const on = events(doc)
  const { 'build-pages': build, 'deploy-pages': deploy } = doc.jobs
  const clauses = String(build?.if ?? '').split('&&').map((clause) => clause.trim())
  const [building, deploying] = [permissions(doc, build), permissions(doc, deploy)]
  need('WF-PAGES-PRIVILEGE', list(on.workflow_run?.workflows).join() === 'CI' && !['pull_request', 'workflow_dispatch', 'push'].some((event) => event in on)
    && ["github.event.workflow_run.event == 'push'", "github.event.workflow_run.head_branch == 'main'", "github.event.workflow_run.conclusion == 'success'"].every((clause) => clauses.includes(clause))
    && has(build, /^test "\$source_sha" = "\$main_sha"/) && !writes(building, 'pages', 'id-token') && !/actions\/deploy-pages@/i.test(allText(build))
    && needs(deploy, 'build-pages') && deploying.pages === 'write' && deploying['id-token'] === 'write' && (deploy.environment?.name ?? deploy.environment) === 'github-pages'
    && actionAt(deploy, 'actions/deploy-pages') >= 0,
  'Pages authority must be isolated in a protected-default workflow_run after successful current-main CI and byte-rebuilt evidence')
}

/** sources = 原始碼(只用來讀「故意不做的步驟」那種註解) */
export function auditWorkflowValues(sources, { requiredPullRequest, installModes, rounds }) {
  const findings = []
  const needIn = (file) => (rule, holds, message) => { if (!holds) findings.push({ file, rule, message }) }
  const docs = {}
  for (const [file, source] of Object.entries(sources)) {
    const { doc, error } = readWorkflow(source)
    needIn(file)('WF-SHAPE', !error, error)
    if (error) continue
    docs[file] = doc
    noteShells(doc)
    auditPlaces(file, doc, requiredPullRequest, needIn(file))
    auditOne(file, doc, needIn(file))
  }
  const check = (name, rule) => { const file = `.github/workflows/${name}`; if (docs[file]) rule(docs[file], needIn(file)) }
  for (const file of requiredPullRequest) if (docs[file]) {
    const on = events(docs[file])
    needIn(file)('WF-REQUIRED-TRIGGER', 'pull_request' in on, 'required workflow must run on pull_request')
    needIn(file)('WF-REQUIRED-UNCONDITIONAL', !['paths', 'paths-ignore'].some((key) => key in (on.pull_request ?? {})), 'required pull_request workflow may not use path filters')
  }
  check('release.yml', (doc, need) => auditRelease(doc, need, { installModes, rounds }))
  check('mirror-to-published-template.yml', auditMirror)
  check('deploy-storybook.yml', auditPages)
  check('ci.yml', (doc, need) => {
    auditBaseVerifier(doc, need)
    const everything = allText(doc)
    // 這一步可以只在 matrix 的某一格跑,那一格要真的存在
    const cell = (job, step) => { const at = /^matrix\.([\w-]+) == '([^']*)'$/.exec(expr(step.if)); return at && list(job.strategy?.matrix?.[at[1]]).includes(at[2]) ? withoutIf(step) : step }
    const runs = Object.values(doc.jobs).flatMap((job) => steps(job).map((step) => cell(job, step)))
    const text = runs.flatMap((step) => shellText(String(step.run ?? '')).split(/\r?\n/)).filter((line) => !/^\s*#/.test(line) && /\bcomposition-fidelity-visual-diff\.mjs\b/.test(line) && !/\s--selftest\b/.test(line))
    const commands = runs.filter(live).flatMap((step) => shellCommands(step.run)).filter((command) => /^node \S*composition-fidelity-visual-diff\.mjs\b/.test(command) && !/ --selftest\b/.test(command))
    need('WF-NONVACUOUS', commands.length > 0 && commands.length === text.length && commands.every((command) => / --require-mappings(?= |$)/.test(command)), 'composition required check must run in CI and reject zero executable mappings')
    need('WF-DEPLOY-ON-FAILURE', !strings(doc).some((value) => /always\(\)[\s\S]*pages_ready/.test(value)), 'production deploy may not bypass a failed Verify job')
    need('WF-CI-PRIVILEGE', ![permissions(doc), ...Object.values(doc.jobs).map((job) => permissions(doc, job))].some((own) => writes(own, 'pages', 'id-token')) && !/actions\/(?:deploy-pages|upload-pages-artifact)@/i.test(everything),
      'PR/manual CI must remain read-only and may not build, upload, or deploy with Pages/OIDC authority')
  })
  const releaseFile = '.github/workflows/release.yml'
  const recoverFile = '.github/workflows/release-recover.yml'
  const releaseTail = afterReleaseWriter(docs[releaseFile]?.jobs['publish-github-release'])
  const recoverTail = Object.values(docs[recoverFile]?.jobs ?? {}).map(afterReleaseWriter).find(Boolean)
  for (const [file, tail] of [[releaseFile, releaseTail], [recoverFile, recoverTail]]) if (docs[file]) {
    needIn(file)('WF-RELEASE-MIRROR', tail && handsOffMirror(tail), `${file}: after release-github-release.mjs, dispatch mirror-published-release with {tag, commit} bound from needs.<bind job>.outputs (BL-489)`)
  }
  if (releaseTail && recoverTail) {
    const omitted = omittedReleaseSteps(sources[recoverFile])
    const names = recoverTail.map((step) => step.name)
    for (const { name } of releaseTail) needIn(recoverFile)('WF-RECOVER-PARITY', name && (names.includes(name) || omitted.has(name)), `release.yml step after the Release writer is missing from Release Recover: "${name}" (add it after the writer, or write "# release-step-omitted: ${name} — <reason>")`)
    for (const event of dispatched(releaseTail)) needIn(recoverFile)('WF-RECOVER-PARITY', dispatched(recoverTail).includes(event), `release.yml dispatches ${event} after the Release writer; Release Recover does not`)
  }
  return findings
}
