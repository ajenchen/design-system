#!/usr/bin/env node
/**
 * 配對 meta-test:scripts/gates/static/check-lockfile-lag.mjs(BL-233)。不連網、不動 repo:registry 的 packument 寫成暫存 JSON,
 * 走 checker 完整的 CLI(--observed / --today),讀的是本 repo 真的 DS dependencies 與鎖檔 —— 基準(每個依賴範圍內只有鎖檔那一版)綠,
 * 注入每一種違規各自紅,還原再綠。
 *   0 = 沒有落後超過寬限;1 = 鎖檔落後(要做鎖檔維護);2 = 讀不到(儀器失效,不當成沒落後)。
 *
 * @gate-contract
 *   保證: 每週鎖檔落後檢查(check-lockfile-lag.mjs)對「範圍內較新版已發布超過寬限」真的會紅、對寬限內與基準真的會綠、
 *         讀不到時真的是儀器失效 —— 排程只每週跑一次、平常沒人看,checker 若退化成永遠綠,鎖檔會再落後半年沒人知道
 *   紅: checker 的 selftest 失敗;基準不是 0;注入「範圍內較新版已發布 LOCK_LAG_GRACE_DAYS + 1 天」卻沒結束碼 1 或沒點名那個套件;
 *       寬限內(剛好寬限天數)不是 0;某個 packument 讀不到卻不是 2;還原後不是 0 —— 任一格不符即 exit 1 並指名
 *   綠: 上面每一格都照預期;輸入全是寫死的暫存 JSON + 固定 --today,不連網、不看時鐘,重跑結果不變
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { LOCK_LAG_GRACE_DAYS, readLockedDependencies } from '../../../gates/static/check-lockfile-lag.mjs'

const REPO = resolve(fileURLToPath(new URL('../../../..', import.meta.url)))
const CHECKER = resolve(REPO, 'scripts/gates/static/check-lockfile-lag.mjs')
const TODAY = '2026-12-06'
const ago = (days) => new Date(Date.parse(`${TODAY}T12:00:00Z`) - days * 86_400_000).toISOString()
const bump = (version) => { const [major, minor, patch] = version.split('.').map(Number); return `${major}.${minor}.${patch + 1}` }

const ranged = readLockedDependencies().filter((entry) => !/^\d+\.\d+\.\d+$/u.test(entry.range.trim()))
// 基準:每個非精確釘版的依賴,registry 上範圍內只有鎖檔那一版(400 天前發布)
const baseline = () => ({ packuments: Object.fromEntries(ranged.map((entry) => [entry.name, { versions: [entry.lockVersion], time: { [entry.lockVersion]: ago(400) } }])) })
const withNewer = (days) => {
  const observed = baseline()
  const target = ranged[0]
  const next = bump(target.lockVersion)
  observed.packuments[target.name].versions.push(next)
  observed.packuments[target.name].time[next] = ago(days)
  return observed
}

const dir = mkdtempSync(join(tmpdir(), 'lockfile-lag-meta-'))
let failures = 0
const run = (label, observed, wantExit, wantText) => {
  const file = join(dir, `${failures}-${Math.random().toString(36).slice(2)}.json`)
  writeFileSync(file, JSON.stringify(observed))
  const result = spawnSync(process.execPath, ['--', CHECKER, `--observed=${file}`, `--today=${TODAY}`], { cwd: REPO, encoding: 'utf8' })
  const ok = result.status === wantExit && (!wantText || result.stdout.includes(wantText))
  console.log(`${ok ? '✓' : '✗'} ${label}:預期 exit ${wantExit}${wantText ? `、點名「${wantText}」` : ''},實得 exit ${result.status}`)
  if (!ok) { failures += 1; console.log(result.stdout + result.stderr) }
}

try {
  if (ranged.length === 0) throw new Error('前提不成立:DS 沒有任何非精確釘版的 dependencies,這支測試會空跑')
  const selftest = spawnSync(process.execPath, ['--', CHECKER, '--selftest'], { cwd: REPO, encoding: 'utf8' })
  console.log(`${selftest.status === 0 ? '✓' : '✗'} --selftest 判定表:exit ${selftest.status}`)
  if (selftest.status !== 0) { failures += 1; console.log(selftest.stdout + selftest.stderr) }

  run('基準(範圍內只有鎖檔那一版)→ 綠', baseline(), 0, '沒有落後超過寬限')
  run(`注入:${ranged[0].name} 範圍內較新版已發布 ${LOCK_LAG_GRACE_DAYS + 1} 天 → 紅`, withNewer(LOCK_LAG_GRACE_DAYS + 1), 1, `[lock-lag] ${ranged[0].name}`)
  run(`對照:同一版剛好 ${LOCK_LAG_GRACE_DAYS} 天(寬限內)→ 綠`, withNewer(LOCK_LAG_GRACE_DAYS), 0, '[寬限內]')
  const missing = baseline()
  delete missing.packuments[ranged.at(-1).name]
  run(`注入:${ranged.at(-1).name} 的 packument 讀不到 → 儀器失效`, missing, 2, '儀器失效')
  run('還原:基準 → 綠', baseline(), 0, '沒有落後超過寬限')
} finally {
  rmSync(dir, { recursive: true, force: true })
}

if (failures) {
  console.error(`✗ test-check-lockfile-lag:${failures} 格不符`)
  process.exit(1)
}
console.log('✓ test-check-lockfile-lag:基準綠、超過寬限紅、寬限內綠、讀不到 → 儀器失效、還原再綠')
