#!/usr/bin/env node
/**
 * 開發工具的公告只提醒那一套判法(BL-1514)的對照組:scripts/lib/tool-advisories.mjs 與
 * scripts/gates/static/introduced-tool-advisories.mjs。不連網、不動 repo:鎖檔用小的假樹,另拿真的鎖檔驗一次分類。
 *
 * @gate-contract
 *   保證: 會進產品的不會被當成工具、新帶進來的與過期的一定紅、讀不到一定紅
 *   紅: 下面任一格不符 → exit 1
 *   綠: 每一格都照預期
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { AUDITED_LOCKS, judgeFreshProductAdvisories, judgeIntroducedAdvisories, runDailyToolAdvisories } from '../../../gates/static/introduced-tool-advisories.mjs'
import { quietsToolAdvisories } from '../../../lib/registry-install-runner.mjs'
import { INSTALL_MODES } from '../../../lib/registry-install-verification.mjs'
import { parseAuditFindings } from '../../../lib/governance-dependency-bootstrap.mjs'
import {
  introducedAdvisoryNodes, overdueToolAdvisories, preReleaseToolAdvisories, readToolAdvisoryIssues, shippedLockNodes, toolAdvisories, toolAdvisoryIssueTitle, toolAdvisoryNotice, toolOnlyFinding,
} from '../../../lib/tool-advisories.mjs'

const URL_A = 'https://github.com/advisories/GHSA-aaaa-bbbb-cccc'
const URL_B = 'https://github.com/advisories/GHSA-dddd-eeee-ffff'
const DAY = 86_400_000
const lock = (extra = {}) => ({ packages: {
  '': { devDependencies: { tool: '1', '@qijenchen/design-system': '*' } },
  'packages/design-system': { dependencies: { ui: '1' }, peerDependencies: { react: '1', 'not-installed': '1' } },
  'node_modules/@qijenchen/design-system': { link: true, resolved: 'packages/design-system' },
  'node_modules/ui': { version: '1.0.0', dependencies: { shared: '1' } },
  'node_modules/shared': { version: '1.0.0', dev: true },
  'node_modules/ui/node_modules/shared': { version: '2.0.0' },
  'node_modules/react': { version: '19.0.0', dev: true, dependencies: { 'react-dep': '1' } },
  'node_modules/react-dep': { version: '1.0.0', dev: true },
  'node_modules/tool': { version: '1.0.0', dev: true },
  'node_modules/npm/node_modules/tool': { version: '1.0.0', dev: true },
  ...extra,
} })
const finding = (name, nodes, { severity = 'high', url = URL_A } = {}) => ({ name, severity, isDirect: false, range: '*', effects: [], nodes, via: [{ source: 1, name, url, severity, range: '*' }] })
const parsed = (...items) => parseAuditFindings(JSON.stringify({ auditReportVersion: 2, vulnerabilities: Object.fromEntries(items.map((item) => [item.name, item])) }))
const clean = parsed()
const deps = (over = {}) => ({
  audit: (path) => (path === AUDITED_LOCKS[0] ? parsed(finding('tool', ['node_modules/tool'])) : clean),
  headLock: () => lock(), baseLock: () => lock(), issues: () => [], create: () => {}, now: Date.parse('2027-01-10T00:00:00Z'), ...over,
})
const judge = (over) => judgeIntroducedAdvisories(deps(over)).join('\n')
const daily = (over) => runDailyToolAdvisories(deps(over))

test('會進產品:沒標 dev 的、相依走得到的(含 peer 與它的下游);同名的另一份各自判', () => {
  assert.deepEqual([...shippedLockNodes(lock())].sort(), ['node_modules/react', 'node_modules/react-dep', 'node_modules/ui', 'node_modules/ui/node_modules/shared'])
  assert.ok(shippedLockNodes(lock({ 'node_modules/app-only': { version: '1.0.0' } })).has('node_modules/app-only'), '沒標 dev 的:設計系統走不到也會進產品(app 自己的執行期相依)')
  assert.throws(() => shippedLockNodes({ packages: {} }), /算不出/, '讀不出設計系統那一格 → 不能當成沒有東西會進產品')
  assert.throws(() => shippedLockNodes(null), /算不出/)
})

test('只打在工具上才只提醒:一個節點會進產品、鎖檔找不到、沒有節點 → 都不算', () => {
  const only = toolOnlyFinding(lock())
  assert.equal(only({ nodes: ['node_modules/tool'] }), true)
  assert.equal(only({ nodes: ['node_modules/tool', 'node_modules/npm/node_modules/tool'] }), true)
  assert.equal(only({ nodes: ['node_modules/tool', 'node_modules/ui'] }), false)
  assert.equal(only({ nodes: ['node_modules/react-dep'] }), false, 'npm 標了 dev,但從 peer 走得到')
  assert.equal(only({ nodes: ['node_modules/ghost'] }), false)
  assert.equal(only({ nodes: [] }), false)
  for (const node of ['packages/design-system', 'node_modules/@qijenchen/design-system']) assert.equal(only({ nodes: [node] }), false, `自己的套件不是工具:${node}`)
  assert.equal(only({}), false)
})

test('真的鎖檔:react 那一族會進產品,打包與檢查用的不會', () => {
  const real = JSON.parse(readFileSync(new URL('../../../../package-lock.json', import.meta.url), 'utf8'))
  const shipped = shippedLockNodes(real)
  for (const name of ['react-is', '@types/react', '@tanstack/react-table']) assert.ok(shipped.has(`node_modules/${name}`), name)
  for (const name of ['vite', 'storybook', 'eslint', 'minimatch', 'npm', 'playwright']) assert.ok(real.packages[`node_modules/${name}`] && !shipped.has(`node_modules/${name}`), name)
})

test('這次改動新帶進來的:多一份、換版本 → 列出;main 早就有、只換位置、npm 自己那棵 → 不列', () => {
  const at = (nodes, head, base) => introducedAdvisoryNodes(parsed(finding('tool', nodes)), head, base).flatMap((item) => item.nodes)
  assert.deepEqual(at(['node_modules/tool'], lock(), lock()), [], '公告後來才上架')
  const second = { 'node_modules/ui/node_modules/tool': { version: '1.0.0', dev: true } }
  assert.equal(at(['node_modules/tool', 'node_modules/ui/node_modules/tool'], lock(second), lock()).length, 2, '同一則公告多打到一份')
  assert.deepEqual(at(['node_modules/tool'], lock({ 'node_modules/tool': { version: '1.1.0', dev: true } }), lock()), ['node_modules/tool(tool@1.1.0)'])
  // 外面那份 main 早就中,這次換 npm 又在它裡面多帶一份 → 要列
  const both = ['node_modules/tool', 'node_modules/npm/node_modules/tool']
  const newNpm = lock({ 'node_modules/npm/node_modules/tool': { version: '1.0.1', dev: true } })
  assert.deepEqual(at(both, newNpm, lock()), ['node_modules/npm/node_modules/tool(tool@1.0.1)'], 'npm 裡新帶進來的一份')
  assert.deepEqual(at(both, lock(), lock()), [], '兩份 main 都早就有')
  const moved = lock({ 'node_modules/other/node_modules/tool': { version: '3.0.0' } })
  const before = lock({ 'node_modules/another/node_modules/tool': { version: '3.0.0' } })
  assert.deepEqual(at(['node_modules/other/node_modules/tool'], moved, before), [], '同一版換位置')
  assert.deepEqual(at(['node_modules/npm/node_modules/tool'], lock({ 'node_modules/npm/node_modules/tool': { version: '9.0.0' } }), lock()), [], 'npm 自己那棵有自己的把關')
  assert.throws(() => at(['node_modules/tool'], lock(), {}), /形狀不對/)
})

test('期限:開立滿 28 天才擋;從最早那張算;別的公告不受影響', () => {
  const entries = toolAdvisories(parsed(finding('tool', ['node_modules/tool'])))
  const opened = Date.parse('2027-01-01T00:00:00Z')
  const issue = (at, url = URL_A) => ({ title: toolAdvisoryIssueTitle(url), created_at: new Date(at).toISOString() })
  assert.deepEqual(overdueToolAdvisories(entries, [issue(opened)], opened + 28 * DAY), [])
  assert.equal(overdueToolAdvisories(entries, [issue(opened)], opened + 28 * DAY + 1)[0].due, '2027-01-29')
  assert.equal(overdueToolAdvisories(entries, [issue(opened + 20 * DAY), issue(opened)], opened + 29 * DAY).length, 1, '關掉再開不會重算')
  assert.deepEqual(overdueToolAdvisories(entries, [issue(opened, URL_B)], opened + 99 * DAY), [])
  assert.throws(() => overdueToolAdvisories(entries, [{ title: toolAdvisoryIssueTitle(URL_A), created_at: 'x' }], opened), /讀不懂/)
})

test('讀 issue:只認排程帳號開的;讀不到重試三次才丟錯;翻頁', () => {
  const bot = { login: 'github-actions[bot]' }
  const answer = (body) => ({ ok: true, code: '200', text: JSON.stringify(body) })
  const waits = []
  const sleep = (ms) => waits.push(ms)
  assert.deepEqual(readToolAdvisoryIssues('o/r', () => answer([{ title: '假的', user: { login: 'someone' } }, { title: 'PR', user: bot, pull_request: {} }, { title: '真的', user: bot }]), { sleep }).map((item) => item.title), ['真的'])
  let calls = 0
  assert.deepEqual(readToolAdvisoryIssues('o/r', () => ((calls += 1) < 3 ? { ok: false, code: '502', text: '' } : answer([])), { sleep }), [])
  assert.equal(waits.length, 2)
  assert.throws(() => readToolAdvisoryIssues('o/r', () => ({ ok: false, code: '403', text: '' }), { sleep }), /試了 3 次,HTTP 403/)
  const pages = []
  readToolAdvisoryIssues('o/r', (path) => { pages.push(path); return answer(pages.length === 1 ? Array(100).fill({ user: bot }) : []) }, { sleep })
  assert.match(pages[1], /page=2$/)
})

test('必過的那一支:後來才上架的不擋;新帶進來、任一樣讀不到 → 紅並寫明是讀不到;不碰 issue', () => {
  assert.equal(judge({ issues: () => assert.fail('必過那一支不讀 issue') }), '')
  assert.match(judge({ baseLock: () => lock({ 'node_modules/tool': { version: '0.9.0' } }) }), /新帶進來的:tool/)
  const down = () => { throw new Error('HTTP 502') }
  for (const over of [{ audit: down }, { baseLock: down }]) assert.match(judge(over), /讀不到.*不是不合格.*HTTP 502.*重跑/)
  assert.match(judge({ audit: (path) => (path === AUDITED_LOCKS[1] ? parsed(finding('tool', ['node_modules/tool'])) : clean), baseLock: () => lock({ 'node_modules/tool': { version: '0.9.0' } }) }), /新帶進來的:tool/, 'AI 命令列工具那份鎖檔同一套')
})

// 每一則編號都不同:標題只取編號,同編號會被當成開過了
const other = (digit) => `https://github.com/advisories/GHSA-zzz${digit}-zzz${digit}-zzz${digit}`

test('每日排程:沒開過的各開一張、開過的不重開;會進產品的、critical、npm 自己那棵、low 不開', () => {
  const audit = (path) => (path === AUDITED_LOCKS[0]
    ? parsed(finding('tool', ['node_modules/tool']), finding('other', ['node_modules/tool'], { url: URL_B }), finding('inner', ['node_modules/npm/node_modules/tool'], { url: other(1) }),
      finding('small', ['node_modules/tool'], { severity: 'low', url: other(2) }), finding('ui', ['node_modules/ui'], { url: other(3) }), finding('worst', ['node_modules/tool'], { severity: 'critical', url: other(4) }))
    : parsed(finding('cli', ['node_modules/cli']), finding('cliworst', ['node_modules/cli'], { severity: 'critical', url: other(5) })))
  const created = []
  const { opened, problems } = daily({ audit, issues: () => [{ title: toolAdvisoryIssueTitle(URL_B), created_at: '2027-01-09T00:00:00Z' }], create: (issue) => created.push(issue) })
  assert.deepEqual(opened, [toolAdvisoryIssueTitle(URL_A)])
  assert.deepEqual(problems, [])
  assert.match(created[0].body, /28 天/)
})

test('每日排程:掛過期限 → 紅並指名;讀不到公告或 issue、開不了 → 丟錯;沒有公告就不讀 issue', () => {
  assert.match(daily({ issues: () => [{ title: toolAdvisoryIssueTitle(URL_A), created_at: '2026-12-01T00:00:00Z' }] }).problems.join(), /提醒過期\(期限 2026-12-29\):tool/)
  const down = () => { throw new Error('HTTP 502') }
  for (const over of [{ audit: down }, { create: down }]) assert.throws(() => daily(over), /502/)
  assert.throws(() => daily({ issues: down, create: () => assert.fail('讀不到就不能開') }), /502/)
  assert.deepEqual(daily({ audit: () => clean, issues: down }), { opened: [], problems: [] })
})

test('安裝時印的提醒', () => {
  assert.deepEqual(toolAdvisoryNotice({}), [])
  assert.match(toolAdvisoryNotice({ toolFindings: [{ name: 'tool', severity: 'high', advisories: [URL_A] }] }).join('\n'), /GOV-TOOL-ADVISORY[\s\S]*tool high ← https/)
})

test('發版前裝全新專案:開發工具的公告只提醒;進產品、critical、這次帶進來、認列過又變了、npm 自帶的都照擋;查不到就丟錯', () => {
  const product = (extra = {}) => ({ packages: {
    '': { dependencies: { '@qijenchen/design-system': '1' }, devDependencies: { tool: '1' } },
    'node_modules/@qijenchen/design-system': { version: '1.0.0', dependencies: { ui: '1' } },
    'node_modules/ui': { version: '1.0.0', dev: true },
    'node_modules/tool': { version: '1.0.0', dev: true },
    'node_modules/npm/node_modules/tool': { version: '1.0.0', dev: true },
    ...extra,
  } })
  const run = (item, over = {}) => preReleaseToolAdvisories({ report: { auditReportVersion: 2, vulnerabilities: { [item.name]: item } }, productLock: product(), baseLock: lock(), ...over })
  assert.deepEqual(run(finding('tool', ['node_modules/tool'])), [{ advisory: URL_A, severity: 'high', packages: ['tool@1.0.0'] }])
  assert.deepEqual(run(finding('ui', ['node_modules/ui'])), [], '執行期相依(設計系統走得到的,標了 dev 也算)')
  assert.deepEqual(run(finding('tool', ['node_modules/tool'], { severity: 'critical' })), [], 'critical')
  assert.deepEqual(run(finding('tool', ['node_modules/tool']), { productLock: product({ 'node_modules/@qijenchen/design-system': { version: '1.0.0', dependencies: { ui: '1', tool: '1' } } }) }), [], 'main 裡是工具,這一版改成設計系統的執行期相依 → 會進產品,照擋')
  assert.deepEqual(run(finding('tool', ['node_modules/tool']), { productLock: product({ 'node_modules/tool': { version: '1.1.0', dev: true } }) }), [], '同名但版本是這次才帶進來的')
  assert.deepEqual(run(finding('tool', ['node_modules/tool']), { baseLock: lock({ 'node_modules/ui/node_modules/tool': { version: '1.0.0' } }) }), [], 'main 裡同名同版有一份進產品 → 每日排程不開待辦,不放')
  assert.deepEqual(run(finding('tool', ['node_modules/tool']), { isTriaged: () => true }), [], '認列過的列(等級、範圍改了或到期)')
  assert.deepEqual(run(finding('tool', ['node_modules/npm/node_modules/tool'])), [], 'npm 自帶的那棵另有把關')
  const both = { auditReportVersion: 2, vulnerabilities: { tool: finding('tool', ['node_modules/tool']), ui: finding('ui', ['node_modules/ui']) } }
  assert.deepEqual(run(finding('tool', ['node_modules/tool']), { report: both }), [], '同一則也打到進產品的 → 整則照擋')
  assert.throws(() => run(finding('tool', ['node_modules/tool']), { report: { message: '503' } }), /形狀不對/)
  assert.throws(() => run(finding('tool', ['node_modules/tool']), { baseLock: {} }), /算不出/)
  const report = { auditReportVersion: 2, vulnerabilities: { tool: finding('tool', ['node_modules/tool']) } }
  assert.deepEqual(judgeFreshProductAdvisories({ report, productLock: product(), baseLock: (path) => { assert.equal(path, 'package-lock.json', '比的是主鎖檔,不是 AI 命令列工具那份'); return lock() } }).omit, [URL_A])
  assert.match(judgeFreshProductAdvisories({ report: { auditReportVersion: 2, vulnerabilities: {} }, productLock: product(), baseLock: () => lock() }).lines.join(), /稽核完:0 筆發現,只提醒 0 則/, '沒有公告也印一行')
  const unread = judgeFreshProductAdvisories({ report, productLock: product(), baseLock: () => { throw new Error('shallow') } })
  assert.deepEqual(unread.omit, [], 'main 的鎖檔讀不到 → 一則都不放')
  assert.match(unread.lines.join(), /讀不到/)
})

test('只提醒只發生在:設計系統 × 發版前 × 全新回合 × 這一格查得到弱點', () => {
  const ctx = { plan: { kind: 'design-system' }, published: null }
  const on = INSTALL_MODES.flatMap((mode) => ['fresh', 'upgrade'].filter((round) => quietsToolAdvisories({ round, endpoints: mode.endpoints[round] }, ctx)).map((round) => `${mode.id}/${round}`))
  assert.deepEqual(on, ['https-open/fresh'], '弱點端點關著的那一格不稽核(稽核拿到 404 會停在儀器失效)')
  const cell = { round: 'fresh', endpoints: { advisories: true } }
  assert.equal(quietsToolAdvisories(cell, { ...ctx, published: '1.0.0' }), false)
  assert.equal(quietsToolAdvisories(cell, { ...ctx, plan: { kind: 'product' } }), false)
})
