#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/references/engineering-check-rules.md#供應鏈與安裝 「這次改動新帶進來的公告一律擋;提醒的 issue 開立滿 28 天還沒處理也擋;讀不到公告、main 的鎖檔或 issue 就擋,寫明是讀不到。」
// @gate-contract
//   保證: 這次改動沒有帶進 main 沒有的、被公告打到的套件;只提醒的工具公告沒有掛過期限
//   紅: 多帶進一份被打到的套件(含同一則公告多打到一份)、提醒過期、公告 / main 的鎖檔 / issue 讀不到 → 指名並紅
//   綠: 被打到的套件 main 早就有(公告是後來才上架的)、只是換了位置 → 綠(test-introduced-tool-advisories.mjs 兩面都跑)
//
// 用法:
//   node scripts/gates/static/introduced-tool-advisories.mjs                判(必過;要 GH_TOKEN 讀 issue)
//   node scripts/gates/static/introduced-tool-advisories.mjs --open-issues  每日排程:還沒開過的公告各開一張 issue(要 issues: write)
// 哪些算工具、為什麼只提醒:scripts/lib/tool-advisories.mjs 檔頭。
// 為什麼不是把 verify-authority-candidate 改成必過:那支跑 main 的程式,列必過會把修它的 PR 鎖死(ci.yml 該 job 檔頭)。

import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDirectRun } from '../../lib/direct-run.mjs'
import { changedBase } from '../../lib/git-changed-files.mjs'
import { createIsolatedGovernanceNpmEnvironment, runAuditFindingsJson } from '../../lib/governance-dependency-bootstrap.mjs'
import {
  TOOL_ADVISORY_CODE, introducedAdvisoryNodes, overdueToolAdvisories, readToolAdvisoryIssues, toolAdvisories, toolAdvisoryIssueTitle, TOOL_ADVISORY_GRACE_DAYS,
} from '../../lib/tool-advisories.mjs'

const ROOT = resolve(fileURLToPath(new URL('../../../', import.meta.url)))
const REPOSITORY = 'ajenchen/design-system'
export const AUDITED_LOCKS = Object.freeze(['package-lock.json', 'infra/governance/providers/provider-cli-toolchain.package-lock.json'])
const sleepSync = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
const unreadable = (what, error) => `讀不到${what}(不是不合格):${String(error?.message ?? error).split('\n')[0]}。重跑這個 job;一直讀不到就看 npm 與 GitHub 的狀態頁`

/** 判定(純函式的組合;deps 注入)。回傳 { problems, notes } —— problems 有一行就是紅。 */
export function judgeToolAdvisories({ audit, headLock, baseLock, issues, now }) {
  const problems = []
  const pending = []
  for (const path of AUDITED_LOCKS) {
    let findings
    try { findings = audit(path) } catch (error) { problems.push(unreadable(`${path} 的公告`, error)); continue }
    pending.push(...toolAdvisories(findings))
    let introduced
    try { introduced = introducedAdvisoryNodes(findings, headLock(path), baseLock(path)) } catch (error) { problems.push(unreadable(` main 的 ${path}`, error)); continue }
    for (const item of introduced) problems.push(`這次改動新帶進來的:${item.name} ${item.severity},${item.nodes.join('、')} ← ${item.advisories.join('、') || '(經由其他套件)'}。換一個沒被打到的版本`)
  }
  if (pending.length) {
    try {
      for (const item of overdueToolAdvisories(pending, issues(), now)) problems.push(`提醒過期(期限 ${item.due}):${item.packages.join('、')} ${item.severity} ← ${item.advisory}。升到修好的版本;沒有修正版就請 user 決定要不要限期接受`)
    } catch (error) { problems.push(unreadable('提醒的 issue', error)) }
  }
  return { problems, notes: pending.map((item) => `${item.packages.join('、')} ${item.severity} ← ${item.advisory}`) }
}

/** 每則還沒開過的公告開一張 issue;回傳開了哪幾張的標題。 */
export function openToolAdvisoryIssues({ audit, issues, create }) {
  const advisories = AUDITED_LOCKS.flatMap((path) => toolAdvisories(audit(path)))
  const known = new Set(advisories.length ? issues().map((issue) => issue.title) : [])
  const opened = []
  for (const entry of advisories) {
    const title = toolAdvisoryIssueTitle(entry.advisory)
    if (known.has(title)) continue
    known.add(title)
    create({ title, body: `打到:${entry.packages.join('、')}(${entry.severity})\n公告:${entry.advisory}\n\n這些是不進產品的開發工具,現在只提醒。從這張 issue 開立日起 ${TOOL_ADVISORY_GRACE_DAYS} 天內升到修好的版本;過了還沒處理,PR 的檢查會擋。關掉再開不會重算期限。` })
    opened.push(title)
  }
  return opened
}

/** 真的 I/O */
function liveDeps() {
  const git = (...args) => {
    const result = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 })
    if (result.status !== 0) throw new Error(`git ${args[0]} 失敗:${String(result.stderr).trim()}`)
    return result.stdout
  }
  const headLock = (path) => JSON.parse(readFileSync(join(ROOT, path), 'utf8'))
  const github = (path, extra = []) => {
    const result = spawnSync('gh', ['api', path, ...extra], { encoding: 'utf8', maxBuffer: 1 << 28 })
    return { ok: result.status === 0, code: /HTTP (\d+)/.exec(result.stderr ?? '')?.[1], text: result.stdout }
  }
  return {
    headLock,
    baseLock: (path) => JSON.parse(git('show', `${git('merge-base', changedBase({ cwd: ROOT }), 'HEAD').trim()}:${path}`)),
    issues: () => readToolAdvisoryIssues(REPOSITORY, github, { sleep: sleepSync }),
    create: ({ title, body }) => { if (!github(`repos/${REPOSITORY}/issues`, ['-f', `title=${title}`, '-f', `body=${body}`]).ok) throw new Error(`開不了 issue:${title}`) },
    // npm audit 只讀 package.json 與鎖檔:每一份鎖檔放進自己的空資料夾問,不碰裝好的樹
    audit: (path) => {
      const dir = mkdtempSync(join(tmpdir(), 'tool-advisories-'))
      const isolated = createIsolatedGovernanceNpmEnvironment(process.env)
      try {
        const lock = headLock(path)
        for (const [at, node] of Object.entries(lock.packages)) {
          if (at.includes('node_modules/')) continue
          mkdirSync(join(dir, at), { recursive: true })
          writeFileSync(join(dir, at, 'package.json'), JSON.stringify({ name: node.name, version: node.version, workspaces: node.workspaces, dependencies: node.dependencies, devDependencies: node.devDependencies, optionalDependencies: node.optionalDependencies, peerDependencies: node.peerDependencies }))
        }
        writeFileSync(join(dir, 'package-lock.json'), JSON.stringify(lock))
        return runAuditFindingsJson(join(ROOT, 'node_modules/npm/bin/npm-cli.js'), dir, { environment: { ...isolated.env, NPM_CONFIG_LEGACY_PEER_DEPS: 'true', NPM_CONFIG_PACKAGE_LOCK_ONLY: 'true' }, label: path, prefix: TOOL_ADVISORY_CODE }).findings
      } finally {
        isolated.cleanup()
        rmSync(dir, { recursive: true, force: true })
      }
    },
  }
}

if (isDirectRun(import.meta.url)) {
  const args = process.argv.slice(2)
  if (args.length && (args.length > 1 || args[0] !== '--open-issues')) { console.error(`不認得的參數:${args.join(' ')}`); process.exit(2) }
  const deps = liveDeps()
  if (args.length) {
    const opened = openToolAdvisoryIssues(deps)
    console.log(opened.length ? opened.map((title) => `開了 issue:${title}`).join('\n') : '✓ 沒有還沒開 issue 的工具公告')
  } else {
    const { problems, notes } = judgeToolAdvisories({ ...deps, now: Date.now() })
    for (const note of notes) console.log(`·  只提醒:${note}`)
    for (const problem of problems) console.error(`✗ ${TOOL_ADVISORY_CODE}:${problem}`)
    if (problems.length) process.exit(1)
    console.log('✓ 這次改動沒有帶進被公告打到的套件,工具的提醒也沒有過期')
  }
}
