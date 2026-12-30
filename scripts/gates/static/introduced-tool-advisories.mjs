#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/references/engineering-check-rules.md#供應鏈與安裝 「這次改動新帶進來的公告一律擋;讀不到公告或 main 的鎖檔就擋,寫明是讀不到。」
// @implements packages/design-system/ds-canonical/references/engineering-check-rules.md#供應鏈與安裝 「提醒的 issue 開立滿 28 天還沒處理,每日排程就紅;排程連著紅、沒有待辦接手時,合併會停。」
// @gate-contract
//   保證: 這次改動沒有帶進 main 沒有的、被公告打到的套件;每日排程替每則工具公告開 issue,掛過期限就紅
//   紅: 多帶進一份被打到的套件(含同一則公告多打到一份)、公告或 main 的鎖檔讀不到;--daily:提醒過期、issue 讀不到或開不了 → 指名並紅
//   綠: 被打到的套件 main 早就有(公告是後來才上架的)、只是換了位置;--daily:公告都還在期限內(test-introduced-tool-advisories.mjs 兩面都跑)
//
// 用法:
//   node scripts/gates/static/introduced-tool-advisories.mjs          必過:只比新帶進來的,不連 GitHub
//   … --fresh-product=<dir> --report=<audit.json> --omit=<out.json>  發版前裝全新專案那一關呼叫:哪幾則只提醒(registry-install-runner.mjs)
//   node scripts/gates/static/introduced-tool-advisories.mjs --daily  每日排程:還沒開過的公告各開一張 issue,再判過期(要 issues: write)
// 哪些算工具、為什麼只提醒:scripts/lib/tool-advisories.mjs 檔頭。
// 為什麼不是把 verify-authority-candidate 改成必過:那支跑 main 的程式,列必過會把修它的 PR 鎖死(ci.yml 該 job 檔頭)。

import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDirectRun } from '../../lib/direct-run.mjs'
import { changedBase } from '../../lib/git-changed-files.mjs'
import { classifyAdvisoryAgainstRelease, createIsolatedGovernanceNpmEnvironment, releaseTriagedAdvisoryRows, runAuditFindingsJson } from '../../lib/governance-dependency-bootstrap.mjs'
import {
  TOOL_ADVISORY_CODE, TOOL_ADVISORY_GRACE_DAYS, introducedAdvisoryNodes, overdueToolAdvisories, preReleaseToolAdvisories, readToolAdvisoryIssues, toolAdvisories, toolAdvisoryIssueTitle, toolOnlyFinding,
} from '../../lib/tool-advisories.mjs'

const ROOT = resolve(fileURLToPath(new URL('../../../', import.meta.url)))
const REPOSITORY = 'ajenchen/design-system'
export const AUDITED_LOCKS = Object.freeze(['package-lock.json', 'infra/governance/providers/provider-cli-toolchain.package-lock.json'])
const sleepSync = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
const unreadable = (what, error) => `讀不到${what}(不是不合格):${String(error?.message ?? error).split('\n')[0]}。重跑這個 job;一直讀不到就看 npm 與 GitHub 的狀態頁`

// AI 命令列工具那份鎖檔整份都是工具(裡面沒有設計系統);主鎖檔逐節點判
const pendingIn = (path, { audit, headLock }) => toolAdvisories(audit(path), path === AUDITED_LOCKS[0] ? toolOnlyFinding(headLock(path)) : undefined)

/** 必過的那一支(純函式的組合;deps 注入)。回傳 problems —— 有一行就是紅。 */
export function judgeIntroducedAdvisories({ audit, headLock, baseLock }) {
  const problems = []
  for (const path of AUDITED_LOCKS) {
    let findings
    try { findings = audit(path) } catch (error) { problems.push(unreadable(`${path} 的公告`, error)); continue }
    try {
      for (const item of introducedAdvisoryNodes(findings, headLock(path), baseLock(path))) problems.push(`這次改動新帶進來的:${item.name} ${item.severity},${item.nodes.join('、')} ← ${item.advisories.join('、') || '(經由其他套件)'}。換一個沒被打到的版本`)
    } catch (error) { problems.push(unreadable(` main 的 ${path}`, error)) }
  }
  return problems
}

/** 每日排程:每則還沒開過的公告開一張 issue,再判過期。回傳 { opened, problems }。讀不到就丟錯(紅)。 */
export function runDailyToolAdvisories({ audit, headLock, issues, create, now }) {
  const advisories = AUDITED_LOCKS.flatMap((path) => pendingIn(path, { audit, headLock }))
  const existing = advisories.length ? issues() : []
  const known = new Set(existing.map((issue) => issue.title))
  const opened = []
  for (const entry of advisories) {
    const title = toolAdvisoryIssueTitle(entry.advisory)
    if (known.has(title)) continue
    known.add(title)
    create({ title, body: `打到:${entry.packages.join('、')}(${entry.severity})\n公告:${entry.advisory}\n\n這些是不進產品的開發工具,現在只提醒。從這張 issue 開立日起 ${TOOL_ADVISORY_GRACE_DAYS} 天內升到修好的版本;過了還沒處理,每日檢查會紅,合併會停。關掉再開不會重算期限。` })
    opened.push(title)
  }
  const problems = overdueToolAdvisories(advisories, existing, now).map((item) => `提醒過期(期限 ${item.due}):${item.packages.join('、')} ${item.severity} ← ${item.advisory}。升到修好的版本;沒有修正版就請 user 決定要不要限期接受`)
  return { opened, problems }
}

/**
 * 發版前裝全新專案:回 { omit: [公告網址], lines: [要印的提醒] }。main 的鎖檔讀不到 → 一則都不放(照原樣擋)並寫明。
 */
export function judgeFreshProductAdvisories({ report, productLock, baseLock }) {
  let base
  try { base = baseLock(AUDITED_LOCKS[0]) } catch (error) { return { omit: [], lines: [`${TOOL_ADVISORY_CODE}:${unreadable(' main 的鎖檔', error)};開發工具公告一則都不放`] } }
  const rows = releaseTriagedAdvisoryRows({})
  const quiet = preReleaseToolAdvisories({ report, productLock, baseLock: base, isTriaged: (via) => classifyAdvisoryAgainstRelease(via, rows) !== 'new' })
  return {
    omit: quiet.map((item) => item.advisory),
    // 一定印一行:一則都沒放時也看得出稽核真的跑了(PR 上讀回用)
    lines: [`${TOOL_ADVISORY_CODE}:全新專案稽核完:${Object.keys(report.vulnerabilities).length} 筆發現,只提醒 ${quiet.length} 則,其餘照原樣交給使用端的把關`, ...quiet.map((item) => `⚠️ ${TOOL_ADVISORY_CODE}:只提醒、不擋發版:${item.advisory} ${item.severity} ← ${item.packages.join('、')}。待辦由每日排程開 issue,開立後 ${TOOL_ADVISORY_GRACE_DAYS} 天沒處理,每日檢查轉紅`)],
  }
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
  const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3)
  if (args.length === 3 && option('fresh-product') && option('report') && option('omit')) {
    const read = (path) => JSON.parse(readFileSync(path, 'utf8'))
    const { omit, lines } = judgeFreshProductAdvisories({ report: read(option('report')), productLock: read(join(option('fresh-product'), 'package-lock.json')), baseLock: liveDeps().baseLock })
    writeFileSync(option('omit'), JSON.stringify(omit))
    for (const line of lines) console.log(line)
    process.exit(0)
  }
  if (args.length && (args.length > 1 || args[0] !== '--daily')) { console.error(`不認得的參數:${args.join(' ')}`); process.exit(2) }
  const { opened, problems } = args.length ? runDailyToolAdvisories({ ...liveDeps(), now: Date.now() }) : { opened: [], problems: judgeIntroducedAdvisories(liveDeps()) }
  for (const title of opened) console.log(`開了 issue:${title}`)
  for (const problem of problems) console.error(`✗ ${TOOL_ADVISORY_CODE}:${problem}`)
  if (problems.length) process.exit(1)
  console.log(args.length ? '✓ 工具的公告都有 issue,也都還在期限內' : '✓ 這次改動沒有帶進被公告打到的套件')
}
