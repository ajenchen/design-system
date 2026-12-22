#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/references/engineering-check-rules.md#供應鏈與安裝 「tar 通報限期接受期間,上游有變動或離到期剩 7 天以內就要處理;讀不到上游算儀器失效,不算沒變動。」 value:EXPIRY_WARNING_DAYS
/**
 * @gate-contract
 *   保證: tar 通報限期接受(TAR_ADVISORY_DISPOSITIONS 的 accepted-risk 列)期間,上游一出現可能的真修 ——
 *         tar 出了比基準新的 7.x、某則限期接受的通報列出 7.x 修正版、npm 宣告的 tar 範圍變了 —— 或離到期 7 天內,
 *         每週排程(packaging-canary.yml)就紅;讀不到上游時以儀器失效紅,不當成「上游沒動」
 *   紅: 上游狀態與 TAR_UPSTREAM_BASELINE 不同 / accepted-risk 剩 7 天以內或已過期 / 限期接受的某則修正版已不高於現行修補層
 *       (stale-accepted-row:那一列在現行修補層上不再被報出,該移到歷史列)/ registry 或通報讀不到、形狀不對
 *   綠: 上游與基準相同,且離最早的到期日超過 7 天
 *
 * BL-193(2026-12-03):tar 通報限期接受到 2026-12-16(user 2026-12-02「然後如果你確保這次發版下游依然可以正常安裝就照你建議」、
 * 「確保不影響下游安裝就照你建議」;2026-12-03 xm6h / 9hmx「可以正常建置不會因此被阻擋就照你建議」)。2026-12-06 user 同意延到
 * 2027-01-13(「我同意「我建議:161 把期限延到 2027/1/13(四週)。」」),2026-12-22 user 再同意延期(「第一題照你建議」),同日再同意到 2027-04-13(歷史修補層那一列不在內);到期日只住 TAR_ADVISORY_DISPOSITIONS 各列 expiresOn,
 * 本檔與自測都由它推導,不另寫日期。到期前要每週查上游
 *(npm 是否改用 tar 8、tar 是否出 7.x 回補);有修正就照 governance/planning/2026-12-02-tar-advisories-evidence.md 的方法逐則實跑,
 * 換掉 accepted-risk 列,並把下面的基準更新成那次查到的狀態。到期仍無修正 → setup:dependencies 的判定自動擋(accepted-risk-expired)。
 *
 * 用法:
 *   node scripts/gates/static/check-tar-upstream.mjs            查一次(要網路;GITHUB_TOKEN / GH_TOKEN 有給就帶,避開未驗證的速率限制)
 *   node scripts/gates/static/check-tar-upstream.mjs --json     同上,印 JSON
 *   node scripts/gates/static/check-tar-upstream.mjs --selftest 判定表(不連網;PR 的 CI 跑這個)
 *   node scripts/gates/static/check-tar-upstream.mjs --observed=<json> [--today=YYYY-MM-DD]
 *                                                  不連網,拿一份記下來的上游狀態走完整的判定與結束碼(配對 meta-test 用)
 * 結束碼:0 = 綠;1 = 上游變了 / 快到期(要處理);2 = 儀器失效(讀不到或形狀不對)。
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { NPM_RUNTIME_SECONDARY_OVERLAY_VERSION } from '../../lib/verified-exact-npm-runtime.mjs'
import { TAR_ADVISORY_DISPOSITIONS, TAR_HISTORICAL_OVERLAY_ADVISORY_DISPOSITIONS } from '../../lib/governance-dependency-bootstrap.mjs'

/**
 * 上次查到的上游狀態(2026-12-06 讀回:registry tar 7.x 最新 7.5.24、8.x 最新 8.1.3;npm latest / next-11 的 dependencies.tar
 * 都是 ^7.5.22;限期接受的 12 則修正版都在 8.x(8.0.0 / 8.0.2)。0.1.0-beta.161 修補層升 7.5.24 真修 GHSA-ph3c,該列移到
 * TAR_HISTORICAL_OVERLAY_ADVISORY_DISPOSITIONS,不再是「已知但卡住的 7.x 修正」,所以 knownSevenLineFixes 清空;BL-194)。
 * 上游跟這份不同就紅;處理完(逐則實跑、換掉 accepted-risk 或確認無關)再把這份改成新的狀態。
 */
export const TAR_UPSTREAM_BASELINE = Object.freeze({
  checkedOn: '2026-12-06',
  tar7Latest: '7.5.24',
  npmTarRanges: Object.freeze({ latest: '^7.5.22', 'next-11': '^7.5.22' }),
  knownSevenLineFixes: Object.freeze({}),
})
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「提前 7 天才保證到期前至少跑到一次」
export const EXPIRY_WARNING_DAYS = 7
const NPM_DIST_TAGS = Object.freeze(['latest', 'next-11'])

const parseVersion = (value) => {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(value || '').trim())
  return match ? match.slice(1).map(Number) : null
}
const compareVersions = (a, b) => {
  const left = parseVersion(a)
  const right = parseVersion(b)
  for (let index = 0; index < 3; index += 1) if (left[index] !== right[index]) return left[index] - right[index]
  return 0
}
const ghsaOf = (url) => /GHSA-[\w-]+$/u.exec(String(url || ''))?.[0] || null
const dayNumber = (isoDay) => Math.floor(Date.parse(`${isoDay}T00:00:00Z`) / 86_400_000)

/**
 * 純函式。observed:{ tarVersions: string[], npmTarRanges: { [distTag]: string }, advisories: { [ghsa]: [{ range, fix }] } }
 * 回 { verdict: 'green' | 'action' | 'instrument-failure', findings: [{ kind, detail }], summary }
 */
export function judgeTarUpstream({
  observed,
  today,
  dispositions = TAR_ADVISORY_DISPOSITIONS,
  historical = TAR_HISTORICAL_OVERLAY_ADVISORY_DISPOSITIONS,
  baseline = TAR_UPSTREAM_BASELINE,
  overlayVersion = NPM_RUNTIME_SECONDARY_OVERLAY_VERSION,
} = {}) {
  const findings = []
  const instrument = []
  const accepted = dispositions.filter((entry) => entry.disposition === 'accepted-risk')
  // 到期提醒也算歷史列:還裝著歷史修補層的下游到期同樣會被擋(BL-194)。上游修正的檢查只看本版清單 —— 歷史列的修正就是現行修補層。
  const acceptedForExpiry = [...accepted, ...Object.values(historical).flat().filter((entry) => entry.disposition === 'accepted-risk')]
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(today || '')) instrument.push('today 不是 YYYY-MM-DD')

  // 1. tar 7.x 有沒有比基準新的版本
  const versions = Array.isArray(observed?.tarVersions) ? observed.tarVersions.filter((version) => parseVersion(version)) : null
  const seven = versions ? versions.filter((version) => parseVersion(version)[0] === 7) : []
  if (!versions || seven.length === 0) instrument.push('registry 的 tar 版本清單讀不到或沒有任何 7.x(形狀不對)')
  else {
    const newer = seven.filter((version) => compareVersions(version, baseline.tar7Latest) > 0).sort(compareVersions)
    if (newer.length) findings.push({ kind: 'new-tar-7x', detail: `tar 出了比基準 ${baseline.tar7Latest} 新的 7.x:${newer.join(', ')} —— 照證據檔方法逐則實跑,看是否回補了限期接受的通報` })
  }

  // 2. npm 宣告的 tar 範圍
  for (const tag of NPM_DIST_TAGS) {
    const range = observed?.npmTarRanges?.[tag]
    if (typeof range !== 'string' || !range.trim()) instrument.push(`npm@${tag} 的 dependencies.tar 讀不到`)
    else if (range !== baseline.npmTarRanges[tag]) findings.push({ kind: 'npm-tar-range-changed', detail: `npm@${tag} 的 tar 範圍從 ${baseline.npmTarRanges[tag]} 變成 ${range} —— 若改用 tar 8,8.x 的修正就可能可用` })
  }

  // 3. 限期接受的每一則:通報有沒有列出 7.x 修正版(已知且卡住的不算新)
  for (const entry of accepted) {
    const ghsa = ghsaOf(entry.url)
    const rows = observed?.advisories?.[ghsa]
    if (!ghsa || !Array.isArray(rows) || rows.length === 0) {
      instrument.push(`通報 ${ghsa || entry.url} 讀不到 tar 的受影響範圍`)
      continue
    }
    for (const row of rows) {
      const fix = parseVersion(row?.fix)
      if (!fix || fix[0] !== 7) continue
      if (compareVersions(row.fix, overlayVersion) <= 0) {
        // 現行修補層已含這個修正 → 這一列在現行修補層上不再被報出;留在本版清單會讓共用安裝驗證的對照組 (a)(原發布後對照組 (f))拿掉它也不紅(BL-194)
        findings.push({ kind: 'stale-accepted-row', detail: `${ghsa} 的修正版 ${row.fix} 不高於現行修補層 ${overlayVersion}(受影響 ${row.range})—— 這一列不再被報出,移到 TAR_HISTORICAL_OVERLAY_ADVISORY_DISPOSITIONS` })
        continue
      }
      const known = baseline.knownSevenLineFixes[ghsa]
      if (known && known.version === row.fix) continue
      findings.push({ kind: 'advisory-7x-fix', detail: `${ghsa} 列出 7.x 修正版 ${row.fix}(受影響 ${row.range})—— 修補層 ${overlayVersion} 可升到它就換成真修` })
    }
  }

  // 4. 到期
  const expiries = acceptedForExpiry.map((entry) => entry.expiresOn).filter(Boolean).sort()
  let daysLeft = null
  if (expiries.length && /^\d{4}-\d{2}-\d{2}$/u.test(today || '')) {
    daysLeft = dayNumber(expiries[0]) - dayNumber(today)
    // 到期日不只一個(歷史列與本版清單各自到期):逐個日期判並指名是哪幾則,較早那個過期了也不蓋掉後面那個的提醒
    for (const day of new Set(expiries)) {
      const left = dayNumber(day) - dayNumber(today)
      if (left > EXPIRY_WARNING_DAYS) continue
      const due = acceptedForExpiry.filter((entry) => entry.expiresOn === day)
      const next = due.some((entry) => accepted.includes(entry)) ? '到期前要有真修或重新評估' : '都是歷史修補層才有的列,現行修補層已含修正 → 拿掉這幾列,不用再延'
      const which = due.map((entry) => ghsaOf(entry.url)).join('、')
      findings.push(left < 0
        ? { kind: 'expired', detail: `accepted-risk 已在 ${day} 到期(setup:dependencies 會以 accepted-risk-expired 擋):${which} —— ${next}` }
        : { kind: 'expiring', detail: `accepted-risk 剩 ${left} 天到期(${day}):${which} —— ${next}` })
    }
  }

  const verdict = instrument.length ? 'instrument-failure' : findings.length ? 'action' : 'green'
  return {
    verdict,
    findings: [...instrument.map((detail) => ({ kind: 'instrument', detail })), ...findings],
    summary: { acceptedRisk: accepted.length, earliestExpiry: expiries[0] || null, daysLeft, baselineCheckedOn: baseline.checkedOn },
  }
}

async function fetchJson(url, { headers = {}, attempts = 2 } = {}) {
  let lastError = null
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch(url, { headers, signal: AbortSignal.timeout(20_000) })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return await response.json()
    } catch (error) {
      lastError = error
    }
  }
  throw new Error(`${url}:${lastError?.message || lastError}`)
}

async function observeUpstream() {
  const observed = { tarVersions: null, npmTarRanges: {}, advisories: {}, errors: [] }
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || ''
  const githubHeaders = { accept: 'application/vnd.github+json', 'user-agent': 'tar-upstream-check', ...(token ? { authorization: `Bearer ${token}` } : {}) }
  await Promise.all([
    fetchJson('https://registry.npmjs.org/tar', { headers: { accept: 'application/vnd.npm.install-v1+json' } })
      .then((body) => { observed.tarVersions = Object.keys(body?.versions || {}) })
      .catch((error) => observed.errors.push(error.message)),
    fetchJson('https://registry.npmjs.org/npm')
      .then((body) => {
        for (const tag of NPM_DIST_TAGS) {
          const version = body?.['dist-tags']?.[tag]
          observed.npmTarRanges[tag] = body?.versions?.[version]?.dependencies?.tar ?? null
        }
      })
      .catch((error) => observed.errors.push(error.message)),
    ...TAR_ADVISORY_DISPOSITIONS.filter((entry) => entry.disposition === 'accepted-risk').map((entry) => {
      const ghsa = ghsaOf(entry.url)
      return fetchJson(`https://api.github.com/advisories/${ghsa}`, { headers: githubHeaders })
        .then((body) => {
          observed.advisories[ghsa] = (Array.isArray(body?.vulnerabilities) ? body.vulnerabilities : [])
            .filter((row) => row?.package?.ecosystem === 'npm' && row?.package?.name === 'tar')
            .map((row) => ({ range: row.vulnerable_version_range ?? null, fix: row.first_patched_version ?? null }))
        })
        .catch((error) => observed.errors.push(error.message))
    }),
  ])
  return observed
}

function selftest() {
  // 日期全由正式常數的最早到期日推導(判定比的就是 today 與它的距離;M37 第九形:到期日延了,自測不跟著壞)。
  const earliest = [...TAR_ADVISORY_DISPOSITIONS, ...Object.values(TAR_HISTORICAL_OVERLAY_ADVISORY_DISPOSITIONS).flat()]
    .filter((entry) => entry.disposition === 'accepted-risk').map((entry) => entry.expiresOn).sort()[0]
  const shiftDays = (n) => new Date((dayNumber(earliest) + n) * 86_400_000).toISOString().slice(0, 10)
  const today = shiftDays(-30)
  assert.ok(dayNumber(earliest) - dayNumber(today) > EXPIRY_WARNING_DAYS, '自測的基準日必須在提前警示窗之外(否則基準格不是綠)')
  const upstream = () => ({
    tarVersions: ['7.5.22', '7.5.23', '7.5.24', '8.0.0', '8.1.3'],
    npmTarRanges: { latest: '^7.5.22', 'next-11': '^7.5.22' },
    advisories: Object.fromEntries(TAR_ADVISORY_DISPOSITIONS.filter((entry) => entry.disposition === 'accepted-risk').map((entry) => [ghsaOf(entry.url), [{ range: '< 8.0.0', fix: '8.0.0' }]])),
  })
  // 0.1.0-beta.160 的清單形狀:ph3c 還是本版的 accepted-risk(修正 7.5.24)
  const ph3cRow = Object.values(TAR_HISTORICAL_OVERLAY_ADVISORY_DISPOSITIONS).flat().find((entry) => ghsaOf(entry.url) === 'GHSA-ph3c-p786-j4rp')
  const withPh3c = () => { const u = upstream(); u.advisories['GHSA-ph3c-p786-j4rp'] = [{ range: '>= 7.0.0, < 7.5.24', fix: '7.5.24' }]; return u }
  const kinds = (result) => result.findings.map((finding) => finding.kind).sort()
  const cells = [
    // [格, 上游, today, 期望 verdict, 期望 kinds]
    ['基準狀態(TAR_UPSTREAM_BASELINE)→ 綠', upstream(), today, 'green', []],
    ['tar 出 7.5.25 → 紅', { ...upstream(), tarVersions: [...upstream().tarVersions, '7.5.25'] }, today, 'action', ['new-tar-7x']],
    ['只出 8.x 新版 → 綠(npm 仍 ^7,8.x 用不到)', { ...upstream(), tarVersions: [...upstream().tarVersions, '8.2.0'] }, today, 'green', []],
    ['npm latest 改 ^8.0.5 → 紅', { ...upstream(), npmTarRanges: { latest: '^8.0.5', 'next-11': '^7.5.22' } }, today, 'action', ['npm-tar-range-changed']],
    ['某則通報補列 7.x 修正版 → 紅', (() => { const u = upstream(); u.advisories['GHSA-7c32-79xj-j3jp'] = [{ range: '< 7.5.26', fix: '7.5.26' }]; return u })(), today, 'action', ['advisory-7x-fix']],
    ['某則通報改列修正版 = 現行修補層 → 紅(該列不再被報出,BL-194)', (() => { const u = upstream(); u.advisories['GHSA-9239-v992-p74f'] = [{ range: '< 7.5.24', fix: '7.5.24' }]; return u })(), today, 'action', ['stale-accepted-row']],
    [`離到期 ${EXPIRY_WARNING_DAYS} 天 → 紅`, upstream(), shiftDays(-EXPIRY_WARNING_DAYS), 'action', ['expiring']],
    [`離到期 ${EXPIRY_WARNING_DAYS + 1} 天 → 綠`, upstream(), shiftDays(-EXPIRY_WARNING_DAYS - 1), 'green', []],
    ['到期日當天 → 紅(剩 0 天)', upstream(), earliest, 'action', ['expiring']],
    ['已過期(隔天)→ 紅', upstream(), shiftDays(1), 'action', ['expired']],
    ['registry 讀不到 → 儀器失效(不當成上游沒動)', { ...upstream(), tarVersions: null }, today, 'instrument-failure', ['instrument']],
    ['某則通報讀不到 → 儀器失效', (() => { const u = upstream(); delete u.advisories['GHSA-xm6h-2993-3ch9']; return u })(), today, 'instrument-failure', ['instrument']],
    ['npm 範圍讀不到 → 儀器失效', { ...upstream(), npmTarRanges: { latest: null, 'next-11': '^7.5.22' } }, today, 'instrument-failure', ['instrument']],
  ]
  for (const [cell, observed, day, verdict, expectedKinds] of cells) {
    const result = judgeTarUpstream({ observed, today: day })
    assert.equal(result.verdict, verdict, `${cell}:verdict`)
    assert.deepEqual(kinds(result), expectedKinds, `${cell}:findings`)
  }
  // BL-194:修補層已含修正的列留在本版清單 → stale-accepted-row(兩面:同一列在修補層 7.5.22 時是「已知但卡住」、7.5.24 時是該移走)
  assert.ok(ph3cRow, '對照:ph3c 必須在歷史列')
  const stale = judgeTarUpstream({ observed: withPh3c(), today, dispositions: [...TAR_ADVISORY_DISPOSITIONS, ph3cRow] })
  assert.deepEqual(kinds(stale), ['stale-accepted-row'], '修補層 7.5.24 已含 ph3c 的修正,列還在本版清單必紅')
  const pre161 = judgeTarUpstream({ observed: withPh3c(), today, dispositions: [...TAR_ADVISORY_DISPOSITIONS, ph3cRow], overlayVersion: '7.5.22', baseline: { ...TAR_UPSTREAM_BASELINE, knownSevenLineFixes: { 'GHSA-ph3c-p786-j4rp': { version: '7.5.24', blockedBy: 'BL-194' } } } })
  assert.equal(pre161.verdict, 'green', '對照:修補層 7.5.22 + 已知卡住 → 不算新(160 的行為)')
  const unknownPre161 = judgeTarUpstream({ observed: withPh3c(), today, dispositions: [...TAR_ADVISORY_DISPOSITIONS, ph3cRow], overlayVersion: '7.5.22' })
  assert.deepEqual(kinds(unknownPre161), ['advisory-7x-fix'], '對照:修補層 7.5.22 + 未登記 → 真修可用,紅')
  // 歷史列也算到期:本版清單到期日若晚於歷史列,最早到期取歷史列
  const laterCurrent = TAR_ADVISORY_DISPOSITIONS.map((entry) => (entry.disposition === 'accepted-risk' ? { ...entry, expiresOn: new Date((dayNumber(ph3cRow.expiresOn) + 18) * 86_400_000).toISOString().slice(0, 10) } : entry))
  assert.equal(judgeTarUpstream({ observed: upstream(), today, dispositions: laterCurrent }).summary.earliestExpiry, ph3cRow.expiresOn, '歷史列的到期日也要提醒')
  // 兩個到期日:各自提醒、各自指名;歷史列說「拿掉」,本版清單說「重新評估」,過期的歷史列不蓋掉本版清單的提醒
  const laterDay = laterCurrent.find((entry) => entry.disposition === 'accepted-risk').expiresOn
  const near = (day, n) => new Date((dayNumber(day) + n) * 86_400_000).toISOString().slice(0, 10)
  const details = (day) => judgeTarUpstream({ observed: upstream(), today: day, dispositions: laterCurrent }).findings.map((finding) => `${finding.kind}|${/拿掉這幾列/u.test(finding.detail) ? '拿掉' : '重新評估'}|${finding.detail.includes('GHSA-ph3c-p786-j4rp')}`)
  assert.deepEqual(details(near(ph3cRow.expiresOn, -1)), ['expiring|拿掉|true'], '只有歷史列快到期 → 指名它、說拿掉')
  assert.deepEqual(details(near(laterDay, -1)), ['expired|拿掉|true', 'expiring|重新評估|false'], '歷史列已過期、本版清單快到期 → 兩則都提醒')
  // 對照組:基準與 TAR_ADVISORY_DISPOSITIONS 對得上(限期接受的每一則都有 GHSA、到期日都在,已知的 7.x 修正都是限期接受的那幾則)
  const accepted = TAR_ADVISORY_DISPOSITIONS.filter((entry) => entry.disposition === 'accepted-risk')
  assert.ok(accepted.length > 0, '對照:至少有一則限期接受(不然這支是空跑)')
  assert.ok(accepted.every((entry) => ghsaOf(entry.url) && /^\d{4}-\d{2}-\d{2}$/u.test(entry.expiresOn || '')), '對照:每則限期接受都有 GHSA 與到期日')
  for (const ghsa of Object.keys(TAR_UPSTREAM_BASELINE.knownSevenLineFixes)) {
    assert.ok(accepted.some((entry) => ghsaOf(entry.url) === ghsa), `對照:已知 7.x 修正 ${ghsa} 必須是限期接受的那幾則之一`)
  }
  console.log(`✓ check-tar-upstream --selftest:${cells.length} 格判定表全過(含讀不到 → 儀器失效三格)`)
}

const argValue = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? null

if (process.argv.includes('--selftest')) {
  selftest()
} else {
  const observedPath = argValue('observed')
  const observed = observedPath
    ? { errors: [], ...JSON.parse(readFileSync(observedPath, 'utf8')) }
    : await observeUpstream()
  const today = argValue('today') ?? new Date().toISOString().slice(0, 10)
  const result = judgeTarUpstream({ observed, today })
  if (observed.errors.length) result.findings.unshift(...observed.errors.map((detail) => ({ kind: 'instrument', detail })))
  if (process.argv.includes('--json')) console.log(JSON.stringify({ today, observed, ...result }, null, 2))
  else {
    const label = { green: '✓ 上游與基準相同', action: '✗ 要處理', 'instrument-failure': '✗ 儀器失效(讀不到上游,不代表上游沒動)' }[result.verdict]
    console.log(`${label}(基準 ${TAR_UPSTREAM_BASELINE.checkedOn};限期接受 ${result.summary.acceptedRisk} 則,最早到期 ${result.summary.earliestExpiry},剩 ${result.summary.daysLeft} 天)`)
    for (const finding of result.findings) console.log(`  - [${finding.kind}] ${finding.detail}`)
  }
  process.exitCode = result.verdict === 'green' ? 0 : result.verdict === 'action' ? 1 : 2
}
