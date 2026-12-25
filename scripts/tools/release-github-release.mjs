#!/usr/bin/env node
// @implements infra/governance/release-workflow.json#steps.id=readback 「github-release-readback」
// @takes-over packages/design-system/ds-canonical/references/props-naming.md#release-notes
// @implements packages/design-system/ds-canonical/references/props-naming.md#release-notes 「**發布說明與消費端**(2026-11-16 接上;2026-11-24 擴成三段):GitHub Release 說明依序「新增 / 行為與畫面變更 / 破壞性變更」三段(沒有條目的段寫「帳本這一節沒有登記」,不省略),由 `scripts/tools/release-github-release.mjs` 從帳本那一節產生(renderer 與讀回驗收 = `../../tools/changes/ledger.mjs`),讀回的說明少任何一個段名、順序不對,或少任何一條 id 就不發布。」
// 接手不取代(meta-patterns M7 子規則,BL-328 / G-29):GitHub Release 說明原本由人照 props-naming.md「相容政策」那一段寫,現在由本檔從帳本那一節產生(renderReleaseNotes)
// 並讀回驗收(releaseNotesMissingFromText);那一段用 release-notes 標記圈起來,逐句由上面的 @implements 與既有實作的引文蓋到。
// Create or resume the exact GitHub Release, then require published asset readback.

import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { captureClosedGitHubToken, runClosedGh, runClosedGit } from '../lib/closed-tool-execution.mjs'
import { LEDGER_NOTE_KINDS, LEDGER_REPO_PATH, RELEASE_BODY_HARD_MAX, STORY_MOVES_REPO_PATH, releaseNotesMissingFromText, renderReleaseNotes } from '../../packages/design-system/tools/changes/ledger.mjs'
import { inspectReleaseSet } from './release-set.mjs'
import { isDirectRun } from '../lib/direct-run.mjs'
import { GIT_OUTPUT_MAX_BYTES } from '../lib/git-output-cap.mjs'

const sleep = milliseconds => new Promise(done => setTimeout(done, milliseconds))
const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)))
const OBJECT_ID = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/

function parseArgs(argv) {
  const allowed = new Set(['--artifacts', '--repository', '--tag', '--git-head', '--gh'])
  const values = {}
  for (let index = 0; index < argv.length; index += 2) {
    const name = argv[index]
    const value = argv[index + 1]
    if (!allowed.has(name) || !value || value.startsWith('--')) throw new Error(`invalid argument: ${name || '<missing>'}`)
    values[name] = value
  }
  for (const required of ['--artifacts', '--repository', '--tag', '--git-head']) {
    if (!values[required]) throw new Error(`${required} is required`)
  }
  if (!OBJECT_ID.test(values['--git-head'])) throw new Error('--git-head must be a full Git object ID')
  return values
}

function ghResult(ghContext, args, input) {
  return runClosedGh(args, {
    cwd: ROOT,
    environment: {},
    executable: ghContext.executable,
    ...(input === undefined ? {} : { input }),
    maxOutputBytes: 16 * 1024 * 1024,
    repoRoot: ROOT,
    token: ghContext.token,
  })
}

/**
 * BL-474:gh 沒跑起來(spawn 失敗:結束碼 null、stderr 空白)時,把 spawn 的錯誤碼與訊號寫進錯誤 ——
 * 0.1.0-beta.162(run 49067202105)只印「failed (exit null): 」,看不出是 E2BIG(沒觀察到 ≠ 沒有原因,M37)。
 */
export function ghFailureMessage(args, result) {
  const spawnError = result?.error ? `spawn ${result.error.code || result.error.name}: ${result.error.message}` : ''
  const signal = result?.signal ? `signal ${result.signal}` : ''
  const detail = [String(result?.stderr || result?.stdout || '').trim().slice(0, 1500), spawnError, signal].filter(Boolean).join(' | ')
  return `gh ${args.slice(0, 3).join(' ')} failed (exit ${result?.status}): ${detail || '(gh 沒有輸出,也沒有 spawn 錯誤)'}`
}

function ghRun(ghContext, args, input) {
  const result = ghResult(ghContext, args, input)
  if (result.status !== 0) throw new Error(ghFailureMessage(args, result))
  return result.stdout
}

function ghJson(ghContext, args) {
  return JSON.parse(ghRun(ghContext, args))
}

function viewRelease(ghContext, repository, tag) {
  const result = ghResult(ghContext, [
    'release', 'view', tag, '--repo', repository,
    '--json', 'tagName,name,isDraft,isImmutable,isPrerelease,targetCommitish,assets',
  ])
  if (result.status === 0) return JSON.parse(result.stdout)
  const message = `${result.stderr || ''}${result.stdout || ''}`
  if (/release not found|HTTP 404/i.test(message)) return null
  throw new Error(`cannot inspect GitHub Release ${tag}: ${message.trim().slice(0, 1500)}`)
}

function resolveTagCommit(ghContext, repository, tag) {
  const encoded = tag.split('/').map(encodeURIComponent).join('/')
  const path = `repos/${repository}/git/ref/tags/${encoded}`
  const reference = ghJson(ghContext, ['api', path])
  let commit
  if (reference?.object?.type === 'commit') {
    commit = reference.object.sha
  } else if (reference?.object?.type === 'tag' && OBJECT_ID.test(reference.object.sha || '')) {
    const tagObject = ghJson(ghContext, ['api', `repos/${repository}/git/tags/${reference.object.sha}`])
    if (tagObject?.tag !== tag || tagObject?.object?.type !== 'commit') {
      throw new Error(`release tag ${tag} does not directly target a commit`)
    }
    commit = tagObject.object.sha
  } else {
    throw new Error(`release tag ${tag} has an unsupported Git object type`)
  }
  const confirmed = ghJson(ghContext, ['api', path])
  if (confirmed?.object?.type !== reference.object.type || confirmed?.object?.sha !== reference.object.sha) {
    throw new Error(`release tag ${tag} moved during remote verification`)
  }
  return commit
}

function recheckRemoteTag(ghContext, expected) {
  const commit = resolveTagCommit(ghContext, expected.repository, expected.tag)
  if (commit !== expected.gitHead) throw new Error(`release tag ${expected.tag} targets ${commit}, expected ${expected.gitHead}`)
}

export function compareReleaseAssets(state, expectedFiles) {
  const expected = new Map(expectedFiles.map(item => [item.name, {
    digest: `sha256:${item.sha256}`,
    size: item.size,
  }]))
  if (expected.size !== expectedFiles.length) throw new Error('expected GitHub Release asset set contains duplicate names')
  const actual = new Map()
  for (const asset of state?.assets || []) {
    if (!asset?.name || actual.has(asset.name)) throw new Error('GitHub Release contains duplicate or invalid asset names')
    actual.set(asset.name, { digest: asset.digest, size: asset.size })
  }
  const unexpected = [...actual.keys()].filter(name => !expected.has(name))
  if (unexpected.length) throw new Error(`GitHub Release contains unexpected assets: ${unexpected.sort().join(', ')}`)
  for (const [name, observed] of actual) {
    const wanted = expected.get(name)
    if (observed.digest !== wanted.digest || observed.size !== wanted.size) {
      throw new Error(
        `GitHub Release asset ${name} readback differs: `
        + `digest=${observed.digest || '<missing>'} size=${observed.size ?? '<missing>'}, `
        + `expected digest=${wanted.digest} size=${wanted.size}`,
      )
    }
  }
  return expectedFiles.filter(item => !actual.has(item.name))
}

// 發版當天讀變更帳本(2026-12-17 已 1,052,810 bytes、還在長):緩衝上限走共用的 GIT_OUTPUT_MAX_BYTES(= 封閉 git 容許的最大值),
// 不另寫一個會被撐破的數字(0.1.0-beta.168 enobufs 包)
function gitRead(args) {
  const result = runClosedGit(args, { cwd: ROOT, maxOutputBytes: GIT_OUTPUT_MAX_BYTES, timeoutMs: 15_000 })
  if (result.error || result.signal !== null) {
    throw new Error(`release closed Git read failed:${args[0]}:${String(result.error?.message || result.signal)}`)
  }
  return { status: result.status, stdout: String(result.stdout ?? ''), stderr: String(result.stderr ?? '') }
}

// 帳本段落:變更帳本(packages/design-system/ds-changes.json,隨 npm 出貨的唯一來源)在 gitHead 上、這一版那一節(鍵 = 版本號 = tag 去掉 v)
// 依序產生「新增 / 行為與畫面變更 / 破壞性變更」三段(一段都不省)。renderer 與讀回驗收都是帳本 lib 的同一支
// (packages/design-system/tools/changes/ledger.mjs;只用 node 內建模組 —— 這個 job 沒有 npm install)。
// 這一節沒漏寫由兩支閘保證:scripts/gates/static/public-surface-invariant.mjs(破壞性差異)、scripts/gates/static/release-notes-coverage-invariant.mjs
// (改到預覽看得見的檔與新增出口都有 added / updated / changes / noVisibleChange 涵蓋)。
// git = (args) => { status, stdout, stderr },預設走 closed git;測試可注入。
export function releaseLedgerNotes(gitHead, tag, git = gitRead) {
  const version = String(tag ?? '').replace(/^v/, '')
  if (!version) throw new Error('release notes: tag is required')
  const shown = git(['show', `${gitHead}:${LEDGER_REPO_PATH}`])
  if (shown?.status !== 0) {
    // 帳本是這三段的唯一來源;讀不到不是「沒有變更」(M37:沒觀察到 ≠ 沒發生)
    throw new Error(`release notes: cannot read ${String(gitHead).slice(0, 12)}:${LEDGER_REPO_PATH} (git show exit ${shown?.status}: ${String(shown?.stderr ?? '').trim().slice(0, 200)})`)
  }
  let ledger
  try { ledger = JSON.parse(String(shown.stdout)) } catch (error) { throw new Error(`release notes: ${LEDGER_REPO_PATH} is not valid JSON: ${error.message}`) }
  // 範例舊名對照(0.1.0-beta.168 起):這個 head 還沒有這個檔 = 那一版沒有登記;其他讀不到的情況一律丟錯
  const shownMoves = git(['show', `${gitHead}:${STORY_MOVES_REPO_PATH}`])
  let storyMoves = null
  if (shownMoves?.status === 0) {
    try { storyMoves = JSON.parse(String(shownMoves.stdout)) } catch (error) { throw new Error(`release notes: ${STORY_MOVES_REPO_PATH} is not valid JSON: ${error.message}`) }
  } else if (!/does not exist in|exists on disk, but not in/.test(String(shownMoves?.stderr ?? ''))) {
    throw new Error(`release notes: cannot read ${String(gitHead).slice(0, 12)}:${STORY_MOVES_REPO_PATH} (git show exit ${shownMoves?.status}: ${String(shownMoves?.stderr ?? '').trim().slice(0, 200)})`)
  }
  const section = renderReleaseNotes(ledger, version, { storyMoves })
  const sectionData = ledger.releases?.[version] ?? {}
  const entries = [...(sectionData.changes ?? []), ...Object.keys(LEDGER_NOTE_KINDS).flatMap((kind) => sectionData[kind] ?? [])]
  return { version, ledger, storyMoves, entries, section }
}

// ── 受管 workflow 檔變更(BL-254,2026-12-05)──────────────────────────────────────────────────────────────
// GitHub 不准用 workflow 的 GITHUB_TOKEN 推送 `.github/workflows/**` 的修改,所以只要某一版改到範本管的 workflow 檔,
// 每個 consumer 的自動升級(範本的 sync-design-system.yml receiver,或自己寫的升級 workflow)都會在推送那一步停下。
// 0.1.0-beta.160 改了 sync-design-system.yml,靠在帳本手寫補句才講到(b75aae40c;下游 2026-12-05 發版前確認抓到);
// 這裡改由機械偵測:這一版的受管檔清單(套件出貨的 fork/consumer/lock.json payload.managedFiles,consumer 升級時照它寫檔)
// 與 consumer 升級的起點 —— fork manifest providerLifecycle.immutableHead.releaseVersion 宣告的前一版、它的 tag 上同一份清單 ——
// 逐檔比 sha256,`.github/workflows/` 底下有新增 / 改 / 刪就在說明最前面加一段,寫明哪幾個檔、要怎麼推。
// 任一份讀不到 = 丟錯(M37:讀不到 ≠ 沒改);沒有差異 = 不出段。
export const CONSUMER_LOCK_REPO_PATH = 'packages/design-system/ds-canonical/fork/consumer/lock.json'
export const FORK_MANIFEST_REPO_PATH = 'packages/design-system/ds-canonical/fork/manifest.json'
export const MANAGED_WORKFLOW_PREFIX = '.github/workflows/'
export const MANAGED_WORKFLOW_HEADING = '受管 workflow 檔變更'
const EXACT_VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/

function gitShowJson(git, ref, path, what) {
  const shown = git(['show', `${ref}:${path}`])
  if (shown?.status !== 0) {
    throw new Error(`release notes: cannot read ${String(ref).slice(0, 40)}:${path}(${what};git show exit ${shown?.status}: ${String(shown?.stderr ?? '').trim().slice(0, 200)})—— 讀不到不等於沒改到受管 workflow 檔`)
  }
  try { return JSON.parse(String(shown.stdout)) } catch (error) { throw new Error(`release notes: ${ref}:${path} is not valid JSON: ${error.message}`) }
}

function managedWorkflowHashes(lock, where) {
  const managed = lock?.payload?.managedFiles
  if (!managed || typeof managed !== 'object' || Array.isArray(managed) || Object.keys(managed).length === 0) {
    throw new Error(`release notes: ${where} 的 payload.managedFiles 讀不到或是空的 —— 沒有清單不是沒有改動`)
  }
  for (const [path, hash] of Object.entries(managed)) {
    if (path.startsWith(MANAGED_WORKFLOW_PREFIX) && !/^[0-9a-f]{64}$/.test(String(hash))) {
      throw new Error(`release notes: ${where} 的受管檔 ${path} 沒有 sha256`)
    }
  }
  return Object.fromEntries(Object.entries(managed).filter(([path]) => path.startsWith(MANAGED_WORKFLOW_PREFIX)))
}

/** 這一版相對 consumer 升級起點(宣告的前一版),受管 workflow 檔的新增 / 修改 / 刪除。git = (args) => { status, stdout, stderr } */
export function managedWorkflowChanges(gitHead, tag, git = gitRead) {
  const version = String(tag ?? '').replace(/^v/, '')
  if (!EXACT_VERSION.test(version)) throw new Error(`release notes: tag ${String(tag)} is not an exact version`)
  const manifest = gitShowJson(git, gitHead, FORK_MANIFEST_REPO_PATH, 'fork manifest')
  const previousVersion = manifest?.providerLifecycle?.immutableHead?.releaseVersion
  if (typeof previousVersion !== 'string' || !EXACT_VERSION.test(previousVersion) || previousVersion === version) {
    throw new Error(`release notes: ${FORK_MANIFEST_REPO_PATH} 的 providerLifecycle.immutableHead.releaseVersion(${String(previousVersion)})不是這一版之前的 exact 版號`)
  }
  const current = managedWorkflowHashes(gitShowJson(git, gitHead, CONSUMER_LOCK_REPO_PATH, '這一版的受管檔清單'), `${version}`)
  const previous = managedWorkflowHashes(gitShowJson(git, `refs/tags/v${previousVersion}`, CONSUMER_LOCK_REPO_PATH, `上一版 v${previousVersion} 的受管檔清單`), `v${previousVersion}`)
  const changed = [...new Set([...Object.keys(previous), ...Object.keys(current)])].sort()
    .filter((path) => previous[path] !== current[path])
    .map((path) => ({ path, from: previous[path] ?? null, to: current[path] ?? null }))
  return { version, previousVersion, changed }
}

/** 說明裡的一段(沒有差異 → 空字串,不出段) */
export function renderManagedWorkflowNotes({ version, previousVersion, changed } = {}) {
  if (!Array.isArray(changed) || changed.length === 0) return ''
  const short = (hash) => String(hash).slice(0, 12)
  const describe = ({ from, to }) => (from === null ? `新增(${short(to)})` : to === null ? `移除(原 ${short(from)})` : `改了(${short(from)} → ${short(to)})`)
  return [
    `## ${MANAGED_WORKFLOW_HEADING}(${changed.length} 個)`,
    '',
    `這一版改到範本管的 GitHub Actions workflow 檔(與 consumer 升級的起點 ${previousVersion} 比,來源:套件內 \`ds-canonical/fork/consumer/lock.json\` 的 \`payload.managedFiles\`;本段由發版程式自動產生):`,
    '',
    ...changed.map((item) => `- \`${item.path}\`:${describe(item)}`),
    '',
    `GitHub 不准用 workflow 的 \`GITHUB_TOKEN\` 推送 \`.github/workflows/**\` 的修改:從 ${previousVersion} 自動升級到 ${version} 時,範本的升級 receiver(\`.github/workflows/sync-design-system.yml\`)或自己寫的升級 workflow 會在推送那一步停下。這一次請在本機或 session 跑 \`npm run sync-all -- --apply --to ${version}\`,再用有 workflow 權限的身分推送(範本 \`docs/04-ds-upgrade.md\`「Two limits」)。`,
  ].join('\n')
}

/** 帳本三段 + 受管 workflow 檔那一段(有差異才有,放最前面)= 建 Release 用的說明;讀回驗收也看這一段 */
export function withManagedWorkflowNotes(ledgerNotes, changes) {
  const workflowSection = renderManagedWorkflowNotes(changes)
  return {
    ...ledgerNotes,
    managedWorkflows: changes,
    section: workflowSection ? `${workflowSection}\n\n${ledgerNotes.section}` : ledgerNotes.section,
  }
}

// GitHub API:generate_release_notes 與 body 同時給時,body 接在自動產生的說明前面。
// BL-474:說明一律經標準輸入交給 gh(--notes-file -),不放進單一 argv —— Linux 單一參數上限 131,072 位元組
// (MAX_ARG_STRLEN),0.1.0-beta.162 的帳本說明 132,301 位元組 → spawn E2BIG,gh 根本沒跑(run 49067202105)。
// 封閉執行器的標準輸入上限是 16 MiB(closed-tool-execution.mjs runClosedGh maxInputBytes 預設)。
export const ARGV_SINGLE_ARG_LIMIT_BYTES = 131072
export function releaseNotesInputArgs(notesText) {
  if (typeof notesText !== 'string' || !notesText.trim()) throw new Error('release notes: the ledger sections are required (三段一段都不省)')
  // PR CI 的 release-notes-coverage 已經擋過帳本那一部分;這裡擋的是加上其他段之後的整份,講明原因,不讓 GitHub 回一句 422
  if (notesText.length > RELEASE_BODY_HARD_MAX) throw new Error(`release notes: 說明 ${notesText.length} 字元,超過 GitHub Release 的上限 ${RELEASE_BODY_HARD_MAX}`)
  return { args: ['--notes-file', '-'], input: notesText }
}
export function releaseCreateArgs(expected, notesSection) {
  const notes = releaseNotesInputArgs(notesSection)
  return {
    args: [
      'release', 'create', expected.tag, '--repo', expected.repository, '--verify-tag',
      '--target', expected.gitHead, '--generate-notes', '--title', expected.tag, '--draft',
      ...notes.args,
    ],
    input: notes.input,
  }
}

/**
 * 讀回的說明缺了什麼:三個段名(依序)與帳本這一節的每個條目 id;說明空白 = 全部缺。
 * 有受管 workflow 檔變更時(withManagedWorkflowNotes),那一段的段名與每個檔名也要在(BL-254)。
 */
export function releaseNotesMissing(notes, body) {
  const text = typeof body === 'string' ? body : ''
  const missing = releaseNotesMissingFromText(notes.ledger, notes.version, text, { storyMoves: notes.storyMoves ?? null })
  const changed = notes.managedWorkflows?.changed ?? []
  if (changed.length) {
    if (!text.includes(`## ${MANAGED_WORKFLOW_HEADING}`)) missing.push(`## ${MANAGED_WORKFLOW_HEADING}`)
    // 比清單那一行(`- \`<檔>\`:`),不比任何出現 —— 推法那句也提到 receiver 的檔名,拿掉清單行仍會「找得到」
    for (const { path } of changed) if (!text.split(/\r?\n/).some((line) => line.startsWith(`- \`${path}\`:`))) missing.push(path)
  }
  return missing
}

// 發布(--draft=false)前讀回草稿說明:三段少一段、或帳本這一節的條目 id 少一個就不發布。續跑時草稿可能是舊程式建的
// (只有破壞性變更段,或一段都沒有),那就把三段接到最前面再讀回一次 —— 「傳了 --notes」不等於「說明真的有寫」(M37),
// 驗的是讀回來的說明本身。
function ensureDraftReleaseNotes(ghContext, expected, notes) {
  const readBody = () => ghJson(ghContext, ['release', 'view', expected.tag, '--repo', expected.repository, '--json', 'body']).body
  let body = readBody()
  if (releaseNotesMissing(notes, body).length) {
    recheckRemoteTag(ghContext, expected)
    const edit = releaseNotesInputArgs([notes.section, String(body ?? '').trim()].filter(Boolean).join('\n\n'))
    ghRun(ghContext, ['release', 'edit', expected.tag, '--repo', expected.repository, ...edit.args], edit.input)
    body = readBody()
  }
  const missing = releaseNotesMissing(notes, body)
  if (missing.length) {
    throw new Error(`GitHub draft release notes omit ${missing.length} ledger heading(s)/entr(ies) of ${notes.version}: ${missing.join(', ')}`)
  }
  const workflows = notes.managedWorkflows?.changed?.length ?? 0
  console.log(`✅ draft release notes carry 新增 / 行為與畫面變更 / 破壞性變更 in order and all ${notes.entries.length} ledger entries of ${notes.version}`
    + (workflows ? `, plus ${MANAGED_WORKFLOW_HEADING} (${workflows})` : ` (no managed workflow file changed since ${notes.managedWorkflows?.previousVersion ?? '?'})`))
}

function validateIdentity(state, expected, { published }) {
  if (state.tagName !== expected.tag || state.name !== expected.tag) throw new Error('GitHub Release tag/title identity mismatch')
  if (published) {
    if (state.isDraft) throw new Error('GitHub Release remained a draft')
    if (Boolean(state.isPrerelease) !== expected.prerelease) throw new Error('GitHub Release prerelease state is incorrect')
    if (state.isImmutable !== true) throw new Error('published GitHub Release is not immutable')
  } else if (!state.isDraft) {
    throw new Error('GitHub Release unexpectedly became published during draft preparation')
  }
}

async function verifyPublishedRelease(ghContext, expected, expectedFiles) {
  let state
  for (let attempt = 1; attempt <= 12; attempt += 1) {
    state = viewRelease(ghContext, expected.repository, expected.tag)
    if (state && !state.isDraft) break
    if (attempt < 12) await sleep(5_000)
  }
  if (!state) throw new Error(`GitHub Release disappeared after publish: ${expected.tag}`)
  validateIdentity(state, expected, { published: true })
  recheckRemoteTag(ghContext, expected)
  const missing = compareReleaseAssets(state, expectedFiles)
  if (missing.length) throw new Error(`published GitHub Release is missing assets: ${missing.map(item => item.name).join(', ')}`)
  console.log(
    `✅ immutable published GitHub Release and exact six-file name/size/digest readback verified: ${expected.tag}`,
  )
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const ghContext = Object.freeze({
    executable: args['--gh'],
    token: captureClosedGitHubToken({ environment: process.env, tokenEnvironmentName: 'GH_TOKEN' }),
  })
  const releaseSet = inspectReleaseSet(args['--artifacts'])
  const expectedFiles = releaseSet.files.map(item => ({ ...item, path: join(releaseSet.artifacts, item.name) }))
  const expected = {
    repository: args['--repository'],
    tag: args['--tag'],
    gitHead: args['--git-head'],
    prerelease: args['--tag'].includes('-'),
  }

  recheckRemoteTag(ghContext, expected)
  let state = viewRelease(ghContext, expected.repository, expected.tag)
  if (state && !state.isDraft) {
    validateIdentity(state, expected, { published: true })
    const missing = compareReleaseAssets(state, expectedFiles)
    if (missing.length) throw new Error(`published GitHub Release is missing assets: ${missing.map(item => item.name).join(', ')}`)
    await verifyPublishedRelease(ghContext, expected, expectedFiles)
    console.log(
      'ℹ️ exact immutable published GitHub Release already existed; no mutation performed',
    )
    return
  }

  const ledgerNotes = withManagedWorkflowNotes(
    releaseLedgerNotes(expected.gitHead, expected.tag),
    managedWorkflowChanges(expected.gitHead, expected.tag),
  )
  if (!state) {
    recheckRemoteTag(ghContext, expected)
    const create = releaseCreateArgs(expected, ledgerNotes.section)
    ghRun(ghContext, create.args, create.input)
    state = viewRelease(ghContext, expected.repository, expected.tag)
    if (!state) throw new Error('GitHub draft creation returned success but the draft is unavailable')
  }

  validateIdentity(state, expected, { published: false })
  const missing = compareReleaseAssets(state, expectedFiles)
  for (const item of missing) {
    recheckRemoteTag(ghContext, expected)
    ghRun(ghContext, ['release', 'upload', expected.tag, item.path, '--repo', expected.repository])
  }
  state = viewRelease(ghContext, expected.repository, expected.tag)
  validateIdentity(state, expected, { published: false })
  const stillMissing = compareReleaseAssets(state, expectedFiles)
  if (stillMissing.length) throw new Error(`GitHub draft upload is incomplete: ${stillMissing.map(item => item.name).join(', ')}`)
  ensureDraftReleaseNotes(ghContext, expected, ledgerNotes)

  recheckRemoteTag(ghContext, expected)
  ghRun(ghContext, [
    'release', 'edit', expected.tag, '--repo', expected.repository, '--verify-tag',
    '--target', expected.gitHead, '--draft=false', `--prerelease=${expected.prerelease}`,
  ])
  await verifyPublishedRelease(ghContext, expected, expectedFiles)
}

if (isDirectRun(import.meta.url)) {
  main().catch(error => {
    console.error(`❌ ${error.message}`)
    process.exitCode = 1
  })
}
