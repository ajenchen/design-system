// 不進產品的開發工具被新公告打到時,發版前的檢查怎麼判(BL-1514;只給設計系統自己,不出貨)。
// @implements packages/design-system/ds-canonical/references/engineering-check-rules.md#供應鏈與安裝 「只打在不進產品的開發工具上的公告(AI 命令列工具那棵樹也算)只提醒,每日排程各開一張 issue」
// @implements packages/design-system/ds-canonical/references/engineering-check-rules.md#供應鏈與安裝 「會進產品 = 鎖檔沒標 `dev` 的,加上從 `packages/design-system` 的相依(含 peer)走得到的;鎖檔裡找不到的當會進產品。」
// 同意的範圍記在 BL-1514:不進產品、後來才被公告、不是 critical 的,只提醒並自動記待辦、不再擋發版。
//
// 會進產品 = 裝了設計系統套件就會跟著進產品的節點,兩邊聯集:npm 沒標 dev 的,加上從 packages/design-system 的相依(含 peer)一路走到底的。
// 後一半不能省:本 repo 的 .npmrc 開 legacy-peer-deps,npm 不走 peer,react-is 這類會被標成開發用。
// 鎖檔裡找不到的節點一律當會進產品(從嚴)。
//
// 三個使用者:
//   setup-authority-governance.mjs  安裝後的稽核:工具只提醒(進產品的、critical、到期的、認列過又變了的照擋)
//   introduced-tool-advisories.mjs  必過的那一支:這次改動新帶進來的 → 擋;不讀 issue,不必給 PR 的檢查多開權限
//   同上 --daily                    每日排程(本來就能寫 issue):每則新公告開一張,開立日是期限的起點;過期就紅,排程連著紅沒人接,合併會停
import { GOVERNANCE_AUDIT_TRANSIENT_BACKOFF_MS, GOVERNANCE_AUDIT_TRANSIENT_RETRY_LIMIT, insideGovernanceNpm } from './governance-dependency-bootstrap.mjs'

export const TOOL_ADVISORY_CODE = 'GOV-TOOL-ADVISORY'
// 提醒最多掛幾天。AI 推導,user 沒說過這個數字:接受 tar 通報那次的延期就是四週。改這個數字要先問。
// @value-source: packages/design-system/ds-canonical/references/engineering-check-rules.md 「提醒的 issue 開立滿 28 天還沒處理,每日排程就紅」
export const TOOL_ADVISORY_GRACE_DAYS = 28
const PRODUCT_WORKSPACE = 'packages/design-system'

/** 鎖檔的一個節點往外找相依 name 會落在哪個節點(Node 的解析順序:自己底下 → 一層層往上)。找不到 → null */
function resolveFrom(packages, from, name) {
  for (let base = from; ; ) {
    const path = `${base ? `${base}/` : ''}node_modules/${name}`
    if (packages[path]) return path
    if (!base) return null
    const up = base.lastIndexOf('/node_modules/')
    base = up >= 0 ? base.slice(0, up) : ''
  }
}

/** 純函式:鎖檔 → 會進產品的節點路徑。形狀不對就丟錯(讀不到不能當成沒有)。 */
export function shippedLockNodes(lock, root = PRODUCT_WORKSPACE) {
  const packages = lock?.packages
  if (!packages || typeof packages !== 'object' || !packages[root]) throw new Error(`鎖檔讀不出 ${root},算不出哪些套件會進產品`)
  const shipped = new Set(Object.keys(packages).filter((path) => path.includes('node_modules/') && !packages[path].link && packages[path].dev !== true))
  const queue = [root]
  if (root.includes('node_modules/')) shipped.add(root)
  const seen = new Set(queue)
  while (queue.length) {
    const from = queue.pop()
    const node = packages[from]
    for (const name of Object.keys({ ...node.dependencies, ...node.optionalDependencies, ...node.peerDependencies })) {
      let path = resolveFrom(packages, from, name)
      if (path && packages[path].link) path = packages[path].resolved
      if (!path || seen.has(path)) continue // 選用而沒裝的 peer 不在鎖檔裡
      seen.add(path)
      queue.push(path)
      if (path.includes('node_modules/')) shipped.add(path)
    }
  }
  return shipped
}

/** 純函式:回一支「這一筆發現是不是只打在工具上」的判定。有一個節點會進產品、或鎖檔裡沒有 → false。 */
export function toolOnlyFinding(lock, root) {
  const shipped = shippedLockNodes(lock, root)
  return (finding) => Array.isArray(finding?.nodes) && finding.nodes.length > 0
    && finding.nodes.every((node) => node.includes('node_modules/') && Boolean(lock.packages[node]) && !lock.packages[node].link && !shipped.has(node))
}

const INSTALLED_PRODUCT_ROOT = 'node_modules/@qijenchen/design-system'

/**
 * 純函式:發版前裝全新專案的那一關,哪些公告只提醒(BL-1514;user 2026-12-30T18:19Z 同意擴到這一關)。
 * 回 [{ advisory, severity, packages }];不在清單裡的照原樣交給使用端的把關(擋)。一則公告要同時符合才列:
 *   不是 critical;不是本版認列過的那幾列(等級、範圍改了或認列到期照擋);打到的每一個節點在全新專案裡都不進產品、不在 npm 自帶的樹,
 *   而且同名同版在 main 的鎖檔裡也是工具 —— 不在的是這次帶進來的(或每日排程開不到它的待辦),照擋。
 * report = 全新專案的 `npm audit --json`;isTriaged(via) = 這一則本版是否認列過。鎖檔或報告形狀不對就丟錯。
 */
export function preReleaseToolAdvisories({ report, productLock, baseLock, isTriaged = () => false }) {
  if (report?.auditReportVersion !== 2 || !report.vulnerabilities) throw new Error('全新專案的 npm audit 報告形狀不對')
  const toolOnly = toolOnlyFinding(productLock, INSTALLED_PRODUCT_ROOT)
  const baseShipped = shippedLockNodes(baseLock)
  const nodesOfBase = Object.keys(baseLock.packages).filter((path) => path.includes('node_modules/'))
  const inBase = new Set(nodesOfBase.filter((path) => !baseShipped.has(path)).map((path) => identity(baseLock.packages, path)))
  // main 裡同名同版只要有一份進產品,每日排程就不替它開待辦 —— 不放
  for (const path of nodesOfBase) if (baseShipped.has(path)) inBase.delete(identity(baseLock.packages, path))
  const found = new Map()
  const blocked = new Set()
  for (const [name, finding] of Object.entries(report.vulnerabilities)) {
    for (const via of finding.via.filter((item) => item && typeof item === 'object')) {
      const known = toolOnly(finding) && !finding.nodes.some(insideGovernanceNpm) && finding.nodes.every((node) => inBase.has(identity(productLock.packages, node)))
      if (!known || !['moderate', 'high'].includes(via.severity) || finding.severity === 'critical' || isTriaged(via)) { blocked.add(via.url); continue }
      const entry = found.get(via.url) ?? { advisory: via.url, severity: via.severity, packages: [] }
      entry.packages.push(...finding.nodes.map((node) => identity(productLock.packages, node)).filter((id) => !entry.packages.includes(id)))
      found.set(via.url, entry)
    }
  }
  return [...found.values()].filter((entry) => entry.advisory && !blocked.has(entry.advisory)).sort((left, right) => (left.advisory < right.advisory ? -1 : 1))
}

/** 安裝時印的提醒(沒有就回空陣列) */
export function toolAdvisoryNotice(receipt) {
  const items = receipt?.toolFindings ?? []
  if (!items.length) return []
  return [
    `⚠️  ${TOOL_ADVISORY_CODE}:有新公告打到不進產品的開發工具,只提醒、不擋。每日排程會開 issue,開立後 ${TOOL_ADVISORY_GRACE_DAYS} 天還沒處理,每日檢查轉紅、合併會停:`,
    ...items.map((item) => `   · ${item.name} ${item.severity} ← ${item.advisories.join(', ') || '(經由其他套件)'}`),
  ]
}

const identity = (packages, path) => `${packages[path]?.name ?? path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length)}@${packages[path]?.version ?? '?'}`
const countOf = (packages) => {
  const count = new Map()
  for (const path of Object.keys(packages)) if (path.includes('node_modules/')) count.set(identity(packages, path), (count.get(identity(packages, path)) ?? 0) + 1)
  return count
}

/**
 * 純函式:被公告打到的節點裡,這次改動新帶進來的。比的是「套件@版本有幾份」,不是路徑:
 * 同一則公告多打到一份看得出來,只是換位置(npm 重排)不算新帶進來。
 * findings = parseAuditFindings 的結果(Map)。
 */
export function introducedAdvisoryNodes(findings, headLock, baseLock) {
  if (!headLock?.packages || !baseLock?.packages) throw new Error('鎖檔的形狀不對,比不出這次改動帶進了什麼')
  const head = countOf(headLock.packages)
  const base = countOf(baseLock.packages)
  const introduced = []
  for (const [name, finding] of findings) {
    // 整筆都在 npm 裡才歸它自己的把關;跨兩處的,npm 裡面多帶進的那一份也要比
    const nodes = finding.nodes.every(insideGovernanceNpm) ? [] : finding.nodes
    const fresh = nodes.filter((node) => {
      const id = identity(headLock.packages, node)
      return !headLock.packages[node] || head.get(id) > (base.get(id) ?? 0)
    })
    if (fresh.length) introduced.push({ name, severity: finding.severity, nodes: fresh.map((node) => `${node}(${identity(headLock.packages, node)})`), advisories: [...finding.advisories].sort() })
  }
  return introduced.sort((left, right) => (left.name < right.name ? -1 : 1))
}

const GHSA = /GHSA(?:-[a-z0-9]{4}){3}/i
export const advisoryIdOf = (advisory) => GHSA.exec(advisory)?.[0] ?? advisory
export const toolAdvisoryIssueTitle = (advisory) => `開發工具的安全公告:${advisoryIdOf(advisory)}`

/**
 * 純函式:要掛提醒的公告 → [{ advisory, severity, packages }]。isTool = toolOnlyFinding(鎖檔);整份鎖檔都是工具時不給。
 * 不列:會進產品的與 critical(安裝那一步就擋)、npm 自己帶的那棵樹(自己有把關)、low(本來就不擋)。
 */
export function toolAdvisories(findings, isTool = () => true) {
  const found = new Map()
  for (const [name, finding] of findings) {
    if (!['moderate', 'high'].includes(finding.severity) || finding.nodes.every(insideGovernanceNpm) || !isTool(finding)) continue
    for (const advisory of finding.advisories) {
      const entry = found.get(advisory) ?? { advisory, severity: finding.severity, packages: [] }
      entry.packages.push(name)
      found.set(advisory, entry)
    }
  }
  return [...found.values()].sort((left, right) => (left.advisory < right.advisory ? -1 : 1))
}

/** 純函式:哪些公告的期限過了。issues = readToolAdvisoryIssues 的結果;同一則開過幾張,從最早那張算(關掉再開不會重算)。 */
export function overdueToolAdvisories(advisories, issues, now) {
  const DAY = 86_400_000
  return advisories.flatMap((entry) => {
    const opened = issues.filter((issue) => issue.title === toolAdvisoryIssueTitle(entry.advisory)).map((issue) => Date.parse(issue.created_at))
    if (!opened.length) return []
    if (opened.some(Number.isNaN)) throw new Error(`issue 的開立日讀不懂:${toolAdvisoryIssueTitle(entry.advisory)}`)
    const due = Math.min(...opened) + TOOL_ADVISORY_GRACE_DAYS * DAY
    return now > due ? [{ ...entry, due: new Date(due).toISOString().slice(0, 10) }] : []
  })
}

const ISSUE_AUTHOR = 'github-actions[bot]'

/**
 * 讀排程開過的 issue(I/O;清單含 PR,在這裡濾掉;request 注入:(path) => { ok, code, text })。只認排程那個帳號開的 —— 公開庫誰都能開同名的 issue。
 * 讀不到先重試(次數與退避同稽核),仍讀不到就丟錯,由呼叫端擋。
 */
export function readToolAdvisoryIssues(repository, request, { sleep, retryLimit = GOVERNANCE_AUDIT_TRANSIENT_RETRY_LIMIT, backoffMs = GOVERNANCE_AUDIT_TRANSIENT_BACKOFF_MS } = {}) {
  const page = (number) => {
    const path = `repos/${repository}/issues?state=all&per_page=100&page=${number}`
    for (let attempt = 1; ; attempt += 1) {
      const response = request(path)
      let body = null
      try { body = response?.ok ? JSON.parse(response.text) : null } catch { body = null }
      if (Array.isArray(body)) return body
      if (attempt >= retryLimit) throw new Error(`讀不到排程開的 issue(試了 ${attempt} 次,HTTP ${response?.code ?? '?'})`)
      sleep(backoffMs * attempt)
    }
  }
  const issues = []
  for (let number = 1; ; number += 1) {
    const body = page(number)
    issues.push(...body.filter((issue) => issue?.user?.login === ISSUE_AUTHOR && !issue.pull_request))
    if (body.length < 100) return issues
  }
}
