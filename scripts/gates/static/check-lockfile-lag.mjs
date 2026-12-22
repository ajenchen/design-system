#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/references/engineering-check-rules.md#供應鏈與安裝 「DS 的 `dependencies` 在相依範圍內有比鎖檔新的版本,而且其中最早一版已發布超過 30 天,就要維護鎖檔。」 value:LOCK_LAG_GRACE_DAYS
/**
 * @gate-contract
 *   保證: DS 鎖檔不會長期落後消費端照範圍裝到的版本 —— packages/design-system/package.json 的每一個 dependencies(消費端裝 DS 時
 *         照這些範圍解析),鎖檔版本若低於範圍內最新、而且比鎖檔新的範圍內版本最早一個已發布超過 LOCK_LAG_GRACE_DAYS 天,
 *         每週排程(packaging-canary.yml)就紅;讀不到 registry / 鎖檔沒有那個套件 / 範圍寫法認不得時以儀器失效紅,不當成「沒落後」
 *   紅: 有落後超過寬限的套件(點名套件、鎖檔版本、範圍內最新、落後天數)→ exit 1;儀器失效 → exit 2
 *   綠: 每一個都在範圍內最新,或比鎖檔新的範圍內版本最早一個發布未滿寬限天數 → exit 0
 *
 * BL-233(2026-12-06,0.1.0-beta.161):DS 的瀏覽器閘照鎖檔裝依賴,消費端照 `^` 範圍裝到更新版(例:@radix-ui/react-popover 鎖 1.1.15、
 * 消費端 1.3.1);範圍內最新 lane(scripts/gates/static/ds-range-latest-root.mjs)只涵蓋不用 storybook 的閘。鎖檔要定期往前推(MUI renovate
 * lockFileMaintenance 每月一次),但本 repo 不得有會開 PR / 推分支的排程(AGENTS.md「# Git / release canonical」:1 chat = 1 branch + 1 PR、
 * 禁 direct push main)。所以這支只讀、只紅:排程紅了,由下一個發版 PR 做鎖檔維護。寬限 30 天 = 每月一次的節奏,也避開剛發布的新版。
 * 紅燈的觀眾不靠人記得:`release:status` / `release:auto` 每次都從 .github/workflows 機械列出所有排程監看並印最新結論、沒綠的逐一列出
 * 擋在哪個 job(scripts/tools/release-orchestrator.mjs listScheduledWorkflows / scheduledMonitorsForReport),發版流程本身就會看到這個 job 紅。
 * 只看 dependencies:peerDependencies(react / react-dom / tailwindcss)的版本由消費端自己決定,DS 根目錄刻意釘測試用的版本,
 * 消費端拿到的新版由範圍內最新 lane 量;精確釘版(例 typescript 5.9.3)範圍內只有那一版,不會落後。
 *
 * 落後時的鎖檔維護(0.1.0-beta.161 第一次照做,證據 governance/planning/2026-12-06-lockfile-maintenance-evidence.md):
 *   1. 治理版 npm(node_modules/npm/bin/npm-cli.js)跑 `update --ignore-scripts --no-audit --no-fund`,**不加 --package-lock-only**
 *      —— 只改鎖檔時 npm 不開 npm 自己的封存,鎖檔裡 npm 內建子套件(node_modules/npm/node_modules/*)會整批消失,弱點稽核的形狀跟著變。
 *   2. 量具與渲染器維持原版本、各自帶對照組升:playwright / playwright-core(CI 容器映像 tag 必須等於鎖檔版本)、
 *      axe-core / @axe-core/playwright(a11y 閘的規則集)、pixelmatch(像素比對器)。受測物與量具同一個 PR 一起動,紅了分不出是誰。
 *      2026-12-22 實測(同一份 Storybook):playwright 1.59.1 → 1.66.1(Chromium 147 → 159)151 張裡 116 張像素不同、20 張超過 0.5% 預算,
 *      對基準超標的是同樣那 45 張 —— 只多重拍、沒多抓到東西;axe 4.11.3 → 4.14.1 量到 114 則範例(另約 33 則撞上 Storybook 自己正在跑的 axe,沒量到),其中 3 則多報 color-contrast
 *      (--fg-muted 的已知對比),沒有多抓到別的;pixelmatch 7.1.0 → 7.2.0 對 441 組圖、兩種門檻的差異數與差異圖全部相同(已升),
 *      8.0.0 換了算法、多數組的數字會變。playwright 與 axe 等一支「沒有改任何畫面」的 PR 再升:那時基準的變動全是渲染器造成的,才歸因得了。
 *   3. 供應鏈閘:`npm audit signatures`(registry 簽章與 attestation)與全新快取的 `npm audit --json --package-lock-only` 走正式 evaluator;
 *      不過就把那個套件留在原版本並寫進證據(0.1.0-beta.161:esbuild 0.28.2 的 attestation 端點回非 JSON,signatures 擋,留 0.28.1 / 0.25.12)。
 *   4. 同一個 commit 把 packages/design-system/package.json 每個 `^` 的下緣改成鎖檔的新版本(ds-range-latest-root.mjs --check 會逐一比,
 *      沒跟就紅):消費端裝得到的最舊版要是 CI 跑的那一版(BL-294)。
 *   5. 同一個發版 PR 推上去,全套 CI(含 storybook 型瀏覽器閘與視覺回歸)判;視覺基準若因此變動,照 AGENTS.md「Visual baseline」由 user 拍板。
 *
 * 用法:
 *   node scripts/gates/static/check-lockfile-lag.mjs                     查一次(要網路,讀公開的 registry packument)
 *   node scripts/gates/static/check-lockfile-lag.mjs --json              同上,印 JSON
 *   node scripts/gates/static/check-lockfile-lag.mjs --lock=<path>       拿另一份鎖檔量(唯讀;兩面對照用)
 *   node scripts/gates/static/check-lockfile-lag.mjs --selftest          判定表(不連網;PR 的 CI 經配對 meta-test 跑)
 *   node scripts/gates/static/check-lockfile-lag.mjs --observed=<json> [--today=YYYY-MM-DD] [--lock=<path>]
 *                                                           不連網,拿一份記下來的 packument 走完整的判定與結束碼(配對 meta-test 用)
 * 結束碼:0 = 綠;1 = 鎖檔落後超過寬限(要做鎖檔維護);2 = 儀器失效(讀不到或形狀不對)。
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDirectRun } from '../../lib/direct-run.mjs'

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
// @value-source: .github/workflows/packaging-canary.yml 「已發布超過 30 天(每月一次的節奏),就紅」
export const LOCK_LAG_GRACE_DAYS = 30
export const DS_MANIFEST = 'packages/design-system/package.json'
const DS_WORKSPACE = 'packages/design-system'

const VERSION = /^(\d+)\.(\d+)\.(\d+)$/u
const parseVersion = (value) => {
  const match = VERSION.exec(String(value ?? '').trim())
  return match ? match.slice(1).map(Number) : null
}
export function compareVersions(left, right) {
  const a = parseVersion(left)
  const b = parseVersion(right)
  for (let index = 0; index < 3; index += 1) if (a[index] !== b[index]) return a[index] - b[index]
  return 0
}
const dayNumber = (iso) => Math.floor(Date.parse(iso) / 86_400_000)

/**
 * 純函式:範圍字串 → 判斷式。只認 DS 依賴實際用到的寫法(精確、^、~、比較子、*、||),其餘丟錯(呼叫端記儀器失效)——
 * 不認得的寫法若默默當成「沒有新版」,這支就會永遠綠。預發布版一律不算(npm 預設也不會把它當成範圍內最新)。
 */
export function parseRange(range) {
  const text = String(range ?? '').trim()
  if (!text) throw new Error('empty range')
  const clauses = text.split('||').map((clause) => clause.trim()).map((clause) => {
    if (clause === '*' || clause === '') return [() => true]
    return clause.split(/\s+/u).map((token) => {
      const match = /^(\^|~|>=|<=|>|<|=)?(\d+\.\d+\.\d+)$/u.exec(token)
      if (!match) throw new Error(`unsupported range token "${token}"`)
      const [, op = '=', base] = match
      const [major, minor, patch] = parseVersion(base)
      if (op === '^') {
        const upper = major > 0 ? `${major + 1}.0.0` : minor > 0 ? `0.${minor + 1}.0` : `0.0.${patch + 1}`
        return (version) => compareVersions(version, base) >= 0 && compareVersions(version, upper) < 0
      }
      if (op === '~') return (version) => compareVersions(version, base) >= 0 && compareVersions(version, `${major}.${minor + 1}.0`) < 0
      if (op === '>=') return (version) => compareVersions(version, base) >= 0
      if (op === '<=') return (version) => compareVersions(version, base) <= 0
      if (op === '>') return (version) => compareVersions(version, base) > 0
      if (op === '<') return (version) => compareVersions(version, base) < 0
      return (version) => compareVersions(version, base) === 0
    })
  })
  return (version) => Boolean(parseVersion(version)) && clauses.some((comparators) => comparators.every((covers) => covers(version)))
}

const isExactPin = (range) => VERSION.test(String(range ?? '').trim())

/** 讀 DS 的 dependencies 與鎖檔裡 DS 實際解析到的版本(DS workspace 自己的 node_modules 優先,否則根目錄那份)。 */
export function readLockedDependencies({ manifestPath = resolve(REPO_ROOT, DS_MANIFEST), lockPath = resolve(REPO_ROOT, 'package-lock.json') } = {}) {
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  const lock = JSON.parse(readFileSync(lockPath, 'utf8'))
  const packages = lock?.packages ?? {}
  return Object.entries(manifest.dependencies ?? {}).map(([name, range]) => ({
    name,
    range,
    lockVersion: packages[`${DS_WORKSPACE}/node_modules/${name}`]?.version ?? packages[`node_modules/${name}`]?.version ?? null,
  }))
}

/**
 * 純函式。dependencies:[{ name, range, lockVersion }];observed.packuments:{ [name]: { versions: string[], time: { [version]: ISO } } }。
 * 回 { verdict: 'green' | 'action' | 'instrument-failure', findings: [{ kind, detail }], pending: [...], summary }
 */
export function judgeLockfileLag({ dependencies, observed, today, graceDays = LOCK_LAG_GRACE_DAYS } = {}) {
  const findings = []
  const instrument = []
  const pending = []
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(today || '')) instrument.push('today 不是 YYYY-MM-DD')
  if (!Array.isArray(dependencies) || dependencies.length === 0) instrument.push('讀不到 DS 的 dependencies(這支會空跑)')
  let checked = 0
  for (const { name, range, lockVersion } of Array.isArray(dependencies) ? dependencies : []) {
    if (!parseVersion(lockVersion)) {
      instrument.push(`${name}:鎖檔沒有它的解析版本(或不是 x.y.z:${lockVersion})`)
      continue
    }
    let covers
    try {
      covers = parseRange(range)
    } catch (error) {
      instrument.push(`${name}:範圍「${range}」認不得(${error.message})`)
      continue
    }
    if (!covers(lockVersion)) {
      findings.push({ kind: 'lock-out-of-range', detail: `${name}:鎖檔 ${lockVersion} 不在 ${DS_MANIFEST} 的範圍「${range}」內` })
      continue
    }
    if (isExactPin(range)) continue
    const packument = observed?.packuments?.[name]
    if (!packument || !Array.isArray(packument.versions) || packument.versions.length === 0 || !packument.time || typeof packument.time !== 'object') {
      instrument.push(`${name}:registry 的版本清單讀不到或形狀不對`)
      continue
    }
    checked += 1
    const newer = packument.versions.filter((version) => covers(version) && compareVersions(version, lockVersion) > 0)
    if (newer.length === 0) continue
    const published = newer.map((version) => ({ version, day: typeof packument.time[version] === 'string' ? dayNumber(packument.time[version]) : Number.NaN }))
    if (published.some((entry) => Number.isNaN(entry.day))) {
      instrument.push(`${name}:較新版 ${published.filter((entry) => Number.isNaN(entry.day)).map((entry) => entry.version).join(', ')} 讀不到發布時間`)
      continue
    }
    const latest = newer.sort(compareVersions).at(-1)
    const firstDay = Math.min(...published.map((entry) => entry.day))
    const lagDays = /^\d{4}-\d{2}-\d{2}$/u.test(today || '') ? dayNumber(`${today}T00:00:00Z`) - firstDay : null
    const firstVersion = published.find((entry) => entry.day === firstDay).version
    const detail = `${name}:鎖檔 ${lockVersion},範圍「${range}」內最新 ${latest}(比鎖檔新的最早一版 ${firstVersion} 已發布 ${lagDays} 天)`
    if (lagDays !== null && lagDays > graceDays) findings.push({ kind: 'lock-lag', detail })
    else pending.push({ kind: 'within-grace', detail })
  }
  const verdict = instrument.length ? 'instrument-failure' : findings.length ? 'action' : 'green'
  return {
    verdict,
    findings: [...instrument.map((detail) => ({ kind: 'instrument', detail })), ...findings],
    pending,
    summary: { dependencies: Array.isArray(dependencies) ? dependencies.length : 0, checked, graceDays },
  }
}

async function fetchPackument(name) {
  let lastError = null
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const response = await fetch(`https://registry.npmjs.org/${name.replace('/', '%2f')}`, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(30_000) })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const body = await response.json()
      return { versions: Object.keys(body?.versions ?? {}), time: body?.time ?? null }
    } catch (error) {
      lastError = error
    }
  }
  throw new Error(`${name}:${lastError?.message || lastError}`)
}

async function observeRegistry(dependencies) {
  const observed = { packuments: {}, errors: [] }
  const targets = dependencies.filter((dependency) => !isExactPin(dependency.range))
  for (let index = 0; index < targets.length; index += 6) {
    await Promise.all(targets.slice(index, index + 6).map((dependency) => fetchPackument(dependency.name)
      .then((packument) => { observed.packuments[dependency.name] = packument })
      .catch((error) => observed.errors.push(error.message))))
  }
  return observed
}

function selftest() {
  const today = '2026-12-06'
  const ago = (days) => new Date(Date.parse(`${today}T12:00:00Z`) - days * 86_400_000).toISOString()
  const dependency = (name, range, lockVersion) => ({ name, range, lockVersion })
  const packument = (entries) => ({ versions: entries.map(([version]) => version), time: Object.fromEntries(entries.map(([version, days]) => [version, ago(days)])) })
  const base = () => ({
    dependencies: [dependency('@radix-ui/react-popover', '^1.1.15', '1.3.2'), dependency('class-variance-authority', '^0.7.1', '0.7.1'), dependency('typescript', '5.9.3', '5.9.3'), dependency('react-is', '^18.0.0 || ^19.0.0', '19.3.1')],
    observed: { packuments: {
      '@radix-ui/react-popover': packument([['1.1.15', 400], ['1.3.2', 20], ['2.0.0', 1]]),
      'class-variance-authority': packument([['0.7.1', 300], ['0.8.0', 60]]),
      'react-is': packument([['18.3.1', 500], ['19.3.1', 25]]),
    } },
  })
  const kinds = (result) => result.findings.map((finding) => finding.kind).sort()
  const cells = [
    ['基準(都在範圍內最新;2.0.0 是範圍外的大版、cva 0.8.0 在 ^0.7.1 範圍外、typescript 精確釘版不查)→ 綠', base(), 'green', []],
    ['範圍內較新版已發布 31 天 → 紅', (() => { const b = base(); b.dependencies[0].lockVersion = '1.1.15'; b.observed.packuments['@radix-ui/react-popover'] = packument([['1.1.15', 400], ['1.2.0', 31], ['1.3.2', 20]]); return b })(), 'action', ['lock-lag']],
    ['範圍內較新版剛好 30 天 → 綠(寬限內)', (() => { const b = base(); b.dependencies[0].lockVersion = '1.1.15'; b.observed.packuments['@radix-ui/react-popover'] = packument([['1.1.15', 400], ['1.3.2', 30]]); return b })(), 'green', []],
    ['^0.x:0.7.2 在範圍內、已 40 天 → 紅', (() => { const b = base(); b.observed.packuments['class-variance-authority'] = packument([['0.7.1', 300], ['0.7.2', 40], ['0.8.0', 60]]); return b })(), 'action', ['lock-lag']],
    ['|| 兩段範圍:19.4.0 在第二段、已 45 天 → 紅', (() => { const b = base(); b.observed.packuments['react-is'] = packument([['18.3.1', 500], ['19.3.1', 25], ['19.4.0', 45]]); return b })(), 'action', ['lock-lag']],
    ['預發布版不算 → 綠', (() => { const b = base(); b.observed.packuments['@radix-ui/react-popover'].versions.push('1.4.0-rc.1'); b.observed.packuments['@radix-ui/react-popover'].time['1.4.0-rc.1'] = ago(90); return b })(), 'green', []],
    ['鎖檔版本不在範圍內 → 紅', (() => { const b = base(); b.dependencies[0].lockVersion = '1.1.14'; return b })(), 'action', ['lock-out-of-range']],
    ['packument 讀不到 → 儀器失效(不當成沒落後)', (() => { const b = base(); delete b.observed.packuments['@radix-ui/react-popover']; return b })(), 'instrument-failure', ['instrument']],
    ['鎖檔沒有那個套件 → 儀器失效', (() => { const b = base(); b.dependencies[1].lockVersion = null; return b })(), 'instrument-failure', ['instrument']],
    ['範圍寫法認不得(x-range)→ 儀器失效', (() => { const b = base(); b.dependencies[1].range = '0.7.x'; return b })(), 'instrument-failure', ['instrument']],
    ['較新版缺發布時間 → 儀器失效', (() => { const b = base(); b.observed.packuments['@radix-ui/react-popover'] = { versions: ['1.3.2', '1.3.3'], time: { '1.3.2': ago(20) } }; return b })(), 'instrument-failure', ['instrument']],
    ['dependencies 空 → 儀器失效(空跑)', { dependencies: [], observed: { packuments: {} } }, 'instrument-failure', ['instrument']],
  ]
  for (const [cell, input, verdict, expectedKinds] of cells) {
    const result = judgeLockfileLag({ ...input, today })
    assert.equal(result.verdict, verdict, `${cell}:verdict(${JSON.stringify(result.findings)})`)
    assert.deepEqual(kinds(result), expectedKinds, `${cell}:findings`)
  }
  // 範圍解析本身的兩面(^ 的三種位階、~、比較子、*)
  const table = [['^1.2.3', '1.9.9', true], ['^1.2.3', '2.0.0', false], ['^0.7.1', '0.7.9', true], ['^0.7.1', '0.8.0', false], ['^0.0.3', '0.0.4', false],
    ['~1.2.3', '1.2.9', true], ['~1.2.3', '1.3.0', false], ['>=18.0.0', '19.3.1', true], ['1.2.6', '1.2.7', false], ['*', '9.9.9', true], ['^1.0.0', '1.1.0-rc.1', false]]
  for (const [range, version, expected] of table) assert.equal(parseRange(range)(version), expected, `parseRange(${range})(${version})`)
  // 對照:真的 DS 依賴都讀得到鎖檔版本、範圍都認得(否則正式跑一定是儀器失效)
  const real = readLockedDependencies()
  assert.ok(real.length > 0 && real.every((entry) => parseVersion(entry.lockVersion)), '本 repo 的 DS dependencies 每一個都要有鎖檔版本')
  for (const entry of real) parseRange(entry.range)
  console.log(`✓ check-lockfile-lag --selftest:${cells.length} 格判定表 + ${table.length} 格範圍解析全過(含讀不到 → 儀器失效四格);本 repo ${real.length} 個 DS 依賴都讀得到`)
}

const argValue = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? null

if (isDirectRun(import.meta.url)) {
  if (process.argv.includes('--selftest')) {
    selftest()
  } else {
    const lockArg = argValue('lock')
    const dependencies = readLockedDependencies(lockArg ? { lockPath: resolve(lockArg) } : {})
    const observedPath = argValue('observed')
    const observed = observedPath
      ? { errors: [], ...JSON.parse(readFileSync(observedPath, 'utf8')) }
      : await observeRegistry(dependencies)
    const today = argValue('today') ?? new Date().toISOString().slice(0, 10)
    const result = judgeLockfileLag({ dependencies, observed, today })
    if (observed.errors.length) {
      result.findings.unshift(...observed.errors.map((detail) => ({ kind: 'instrument', detail })))
      result.verdict = 'instrument-failure'
    }
    if (process.argv.includes('--json')) console.log(JSON.stringify({ today, ...result }, null, 2))
    else {
      const label = { green: '✓ DS 鎖檔沒有落後超過寬限', action: '✗ DS 鎖檔落後,要做鎖檔維護', 'instrument-failure': '✗ 儀器失效(讀不到,不代表沒落後)' }[result.verdict]
      console.log(`${label}(DS dependencies ${result.summary.dependencies} 個,查 registry ${result.summary.checked} 個,寬限 ${result.summary.graceDays} 天)`)
      for (const finding of result.findings) console.log(`  - [${finding.kind}] ${finding.detail}`)
      for (const entry of result.pending) console.log(`  · [寬限內] ${entry.detail}`)
    }
    process.exitCode = result.verdict === 'green' ? 0 : result.verdict === 'action' ? 1 : 2
  }
}
