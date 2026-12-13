#!/usr/bin/env node
/**
 * 配對 meta-test:scripts/gates/static/check-tar-upstream.mjs(BL-193)。不連網、不動 repo:上游狀態寫成暫存 JSON,
 * 走 checker 完整的 CLI(--observed / --today)看結束碼與點名 —— 基準狀態綠,注入每一種違規各自紅,還原再綠。
 *   0 = 上游與基準相同;1 = 上游變了 / 快到期(要處理);2 = 讀不到上游(儀器失效,不當成上游沒動)。
 *
 * @gate-contract
 *   保證: 每週上游檢查(check-tar-upstream.mjs)對每一種它該抓的上游變化真的會紅、對基準狀態真的會綠 ——
 *         排程只每週跑一次、平常沒人看,checker 若退化成永遠綠,要等限期(expiresOn)過了才會發現
 *   紅: checker 的 selftest 失敗;基準狀態不是 0;注入「tar 出新的 7.x / 通報列出 7.x 修正版 / 通報的修正版已不高於現行修補層
 *       (stale-accepted-row,BL-194)/ npm 宣告的 tar 範圍變了 / 離到期 7 天內」任一種卻沒結束碼 1 或沒點名該處;上游讀不到卻不是 2;
 *       還原基準後不是 0 —— 任一格不符即 exit 1 並指名
 *   綠: 上面每一格都照預期;輸入全是暫存 JSON + 由正式常數最早到期日推導的 --today,不連網、不看時鐘,重跑結果不變
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { TAR_ADVISORY_DISPOSITIONS, TAR_HISTORICAL_OVERLAY_ADVISORY_DISPOSITIONS } from '../../../lib/governance-dependency-bootstrap.mjs'
import { NPM_RUNTIME_SECONDARY_OVERLAY_VERSION } from '../../../lib/verified-exact-npm-runtime.mjs'

const REPO = resolve(fileURLToPath(new URL('../../../..', import.meta.url)))
const CHECKER = resolve(REPO, 'scripts/gates/static/check-tar-upstream.mjs')
const ghsaOf = (url) => /GHSA-[\w-]+$/u.exec(String(url || ''))?.[0] || null
const accepted = TAR_ADVISORY_DISPOSITIONS.filter((entry) => entry.disposition === 'accepted-risk')
// 最早到期日照 checker 的算法(本版清單 + 歷史列,judgeTarUpstream acceptedForExpiry);所有 --today 都由它推導,不寫死日期
// (2026-12-06 到期日由 2026-12-16 延到 2027-01-13 時,寫死的日期會讓格子的意思悄悄變掉;M37 第九形)
const earliest = [...accepted, ...Object.values(TAR_HISTORICAL_OVERLAY_ADVISORY_DISPOSITIONS).flat().filter((entry) => entry.disposition === 'accepted-risk')]
  .map((entry) => entry.expiresOn).sort()[0]
const daysBefore = (n) => new Date(Date.parse(`${earliest}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10)
const farBefore = daysBefore(30)

// 2026-12-06 讀回的上游狀態(與 checker 的 TAR_UPSTREAM_BASELINE 同一天;限期接受的 12 則修正版都在 8.x)
const baseline = () => ({
  tarVersions: ['7.5.18', '7.5.22', '7.5.23', '7.5.24', '8.0.0', '8.0.5', '8.1.0', '8.1.3'],
  npmTarRanges: { latest: '^7.5.22', 'next-11': '^7.5.22' },
  advisories: Object.fromEntries(accepted.map((entry) => [ghsaOf(entry.url), [{ range: '< 8.0.2', fix: '8.0.2' }]])),
})

const dir = mkdtempSync(join(tmpdir(), 'tar-upstream-meta-'))
let failures = 0
const run = (label, observed, today, wantExit, wantText) => {
  const file = join(dir, `${failures}-${Math.random().toString(36).slice(2)}.json`)
  writeFileSync(file, JSON.stringify(observed))
  const result = spawnSync(process.execPath, ['--', CHECKER, `--observed=${file}`, `--today=${today}`], { cwd: REPO, encoding: 'utf8' })
  const ok = result.status === wantExit && (!wantText || result.stdout.includes(wantText))
  console.log(`${ok ? '✓' : '✗'} ${label}:預期 exit ${wantExit}${wantText ? `、點名「${wantText}」` : ''},實得 exit ${result.status}`)
  if (!ok) { failures += 1; console.log(result.stdout + result.stderr) }
}

try {
  if (accepted.length === 0) throw new Error('前提不成立:TAR_ADVISORY_DISPOSITIONS 沒有限期接受的通報,這支測試會空跑')
  if (!(/^\d{4}-\d{2}-\d{2}$/.test(farBefore) && farBefore < daysBefore(8))) throw new Error(`前提不成立:基準日 ${farBefore} 必須早於提前警示窗(最早到期 ${earliest})`)
  const selftest = spawnSync(process.execPath, ['--', CHECKER, '--selftest'], { cwd: REPO, encoding: 'utf8' })
  console.log(`${selftest.status === 0 ? '✓' : '✗'} --selftest 判定表:exit ${selftest.status}`)
  if (selftest.status !== 0) { failures += 1; console.log(selftest.stdout + selftest.stderr) }

  run('基準狀態 → 綠', baseline(), farBefore, 0, '上游與基準相同')
  run('注入:tar 出 7.5.25 → 紅', { ...baseline(), tarVersions: [...baseline().tarVersions, '7.5.25'] }, farBefore, 1, 'new-tar-7x')
  run('注入:npm latest 改宣告 ^8.0.5 → 紅', { ...baseline(), npmTarRanges: { latest: '^8.0.5', 'next-11': '^7.5.22' } }, farBefore, 1, 'npm-tar-range-changed')
  const backport = baseline()
  backport.advisories[ghsaOf(accepted[0].url)] = [{ range: '< 7.5.26', fix: '7.5.26' }]
  run('注入:限期接受的通報補列 7.x 修正版 → 紅', backport, farBefore, 1, 'advisory-7x-fix')
  const staleRow = baseline()
  staleRow.advisories[ghsaOf(accepted[0].url)] = [{ range: `< ${NPM_RUNTIME_SECONDARY_OVERLAY_VERSION}`, fix: NPM_RUNTIME_SECONDARY_OVERLAY_VERSION }]
  run('注入:限期接受的通報改列修正版 = 現行修補層(該列不再被報出)→ 紅', staleRow, farBefore, 1, 'stale-accepted-row')
  run('注入:離最早到期 7 天 → 紅', baseline(), daysBefore(7), 1, 'expiring')
  run('對照:離最早到期 8 天 → 綠', baseline(), daysBefore(8), 0, '上游與基準相同')
  run('注入:registry 讀不到 → 儀器失效', { ...baseline(), tarVersions: null }, farBefore, 2, '儀器失效')
  run('還原:基準狀態 → 綠', baseline(), farBefore, 0, '上游與基準相同')
} finally {
  rmSync(dir, { recursive: true, force: true })
}

if (failures) {
  console.error(`✗ test-check-tar-upstream:${failures} 格不符`)
  process.exit(1)
}
console.log('✓ test-check-tar-upstream:基準綠、六種注入各自紅(含讀不到 → 儀器失效)、還原再綠')
