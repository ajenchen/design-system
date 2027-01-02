#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/rules/work-process.md#本機檢查 「**story 清單與 a11y 基線**:最後一次新增 / 改名 story 後重生一次。」
/**
 * @gate-contract
 *   保證: a11y 基線(infra/governance/baseline/a11y-baseline.json)的 story 清單 = 這次建置的 story 清單 ——
 *         加 / 刪 / 改名 story 卻沒跑 `npm run a11y:check -- --baseline-write --new-only`,在 PR 就紅(總帳 SM4),不用等隔天夜間的
 *         a11y 全掃(a11y-and-size.yml)才在「Storybook corpus differs from the governed a11y baseline」紅。
 *         2026-11-26 起全掃也在 PR(ci.yml verify-browser-a11y):全掃遇到清單不同只拒絕判定(它的前提);這條規則仍只由本閘守,
 *         在 verify-static 一秒就紅,不用等全掃十多分鐘。
 *   紅: 兩份清單不同 → 列出少了 / 多出的 story id 與修法,exit 1;`--selftest` 用合成 index.json 證明加一則、刪一則、改名各紅,相同綠。
 *   綠: 兩份逐筆相同(排序後 sha256 相同)。純靜態:只讀 storybook-static/index.json 與基線檔,不開瀏覽器(約 1 秒)。
 *   缺前置: 沒有 storybook-static → MISSING-BUILD exit 2(CI 在 verify-static 的 build-storybook 之後跑,一定有)。
 *   儀器失效(exit 2): index.json 沒有 entries / 0 則 story、基線沒有 _meta.storyIds —— 不讀成通過。
 *
 * 清單的量法與 audit-a11y.mjs 同一份:index.json 裡 type === 'story' 的全部 id,經 scripts/lib/a11y-gate.mjs 的
 * createA11yStoryCorpus 排序去重(基線寫入與 --gate 比對用的也是它)—— 不另寫一份「哪些 story 算數」(M17)。
 *
 * 用法:node scripts/gates/browser/a11y-corpus-invariant.mjs [--static=<dir>] [--index-only] [--selftest]
 *   --index-only(推送前本機用,BL-1021):不讀建置,當場用 `storybook index` 列出現在的 story 清單(約 6 秒)再比 —— 同一份設定、同一個篩法,
 *   只少了「建置是不是這個 commit」那一半,那一半由 CI 判。2026-12-31 run 52963412109 加了三則 story 沒更新基線,要等建置完才紅。
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createA11yStoryCorpus } from '../../lib/a11y-gate.mjs'
import { INSTRUMENT_FAIL_MARKER, requireStorybookBuild } from '../../lib/launch-browser.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const BASELINE = 'infra/governance/baseline/a11y-baseline.json'
export class InstrumentError extends Error {}

/** index.json 文件 → 排序後的 story id 清單(與 audit-a11y 同一個篩法) */
export function builtStoryIds(indexDocument) {
  if (!indexDocument?.entries || typeof indexDocument.entries !== 'object') throw new InstrumentError('index.json 沒有 entries(建置格式變了)')
  const ids = Object.values(indexDocument.entries).filter((e) => e?.type === 'story').map((e) => e.id)
  if (ids.length === 0) throw new InstrumentError('index.json 裡 0 則 story')
  return createA11yStoryCorpus(ids)
}

/** 基線文件 → 排序後的 story id 清單 */
export function baselineStoryIds(baselineDocument) {
  const ids = baselineDocument?._meta?.storyIds
  if (!Array.isArray(ids) || ids.length === 0) throw new InstrumentError(`${BASELINE} 沒有 _meta.storyIds`)
  return createA11yStoryCorpus(ids)
}

/** 純函式:兩份清單比對 */
export function compareCorpus(built, baseline) {
  if (built.storyIdsSha256 === baseline.storyIdsSha256) return { ok: true, missing: [], unexpected: [] }
  const b = new Set(built.storyIds)
  const s = new Set(baseline.storyIds)
  return { ok: false, missing: baseline.storyIds.filter((id) => !b.has(id)), unexpected: built.storyIds.filter((id) => !s.has(id)) }
}

function selftest() {
  const fails = []
  const expect = (c, m) => { if (!c) fails.push(m) }
  const index = (ids) => ({ v: 5, entries: Object.fromEntries([...ids.map((id) => [id, { id, type: 'story' }]), ['x--docs', { id: 'x--docs', type: 'docs' }]]) })
  const base = { _meta: { storyIds: ['a--one', 'a--two', 'b--three'] } }
  const B = baselineStoryIds(base)
  expect(compareCorpus(builtStoryIds(index(['b--three', 'a--one', 'a--two'])), B).ok, '相同(順序不同、docs 條目不算)→ 綠')
  const added = compareCorpus(builtStoryIds(index(['a--one', 'a--two', 'b--three', 'b--four'])), B)
  expect(!added.ok && added.unexpected.join() === 'b--four' && added.missing.length === 0, '加一則 story 沒重寫基線 → 紅並點名多出的')
  const removed = compareCorpus(builtStoryIds(index(['a--one', 'b--three'])), B)
  expect(!removed.ok && removed.missing.join() === 'a--two' && removed.unexpected.length === 0, '刪一則 story 沒重寫基線 → 紅並點名少了的')
  const renamed = compareCorpus(builtStoryIds(index(['a--one', 'a--2', 'b--three'])), B)
  expect(!renamed.ok && renamed.missing.join() === 'a--two' && renamed.unexpected.join() === 'a--2', '改名 → 一少一多都點名')
  let threw = 0
  for (const bad of [{}, { entries: {} }, { entries: { d: { id: 'd', type: 'docs' } } }]) { try { builtStoryIds(bad) } catch (e) { if (e instanceof InstrumentError) threw += 1 } }
  try { baselineStoryIds({ _meta: {} }) } catch (e) { if (e instanceof InstrumentError) threw += 1 }
  expect(threw === 4, `儀器失效四種(沒有 entries / 0 則 / 只有 docs / 基線沒有 storyIds)都要丟 InstrumentError,實得 ${threw}`)
  return fails
}

function main() {
  const args = process.argv.slice(2)
  if (args.includes('--selftest')) {
    const fails = selftest()
    if (fails.length) { console.error(`✗ a11y-corpus selftest:\n  ${fails.join('\n  ')}`); process.exit(1) }
    console.log('✓ a11y-corpus selftest:加一則 / 刪一則 / 改名各紅並點名,相同綠,四種儀器失效不讀成通過')
    return
  }
  const listed = args.includes('--index-only') ? mkdtempSync(join(tmpdir(), 'a11y-corpus-index-')) : null
  const staticDir = listed ?? resolve(ROOT, args.find((a) => a.startsWith('--static='))?.slice('--static='.length) ?? 'storybook-static')
  if (!listed) requireStorybookBuild(join(staticDir, 'index.json'))
  try {
    if (listed) {
      const run = spawnSync(process.execPath, ['--', join(ROOT, 'node_modules/storybook/dist/bin/dispatcher.js'), 'index', '--disable-telemetry', '--quiet', '-c', join(ROOT, '.storybook'), '-o', join(listed, 'index.json')], { cwd: ROOT, encoding: 'utf8' })
      if (run.status !== 0 || !existsSync(join(listed, 'index.json'))) throw new InstrumentError(`storybook index 沒有列出 story 清單(結束碼 ${run.status}):${`${run.stderr}${run.stdout}`.trim().split('\n').slice(-3).join(' / ').slice(0, 400)}`)
    }
    const built = builtStoryIds(JSON.parse(readFileSync(join(staticDir, 'index.json'), 'utf8')))
    if (!existsSync(join(ROOT, BASELINE))) throw new InstrumentError(`找不到 ${BASELINE}`)
    const baseline = baselineStoryIds(JSON.parse(readFileSync(join(ROOT, BASELINE), 'utf8')))
    const r = compareCorpus(built, baseline)
    if (!r.ok) {
      console.error(`✗ a11y 基線的 story 清單(${baseline.storyIds.length} 則)≠ 這次建置(${built.storyIds.length} 則):`)
      for (const id of r.missing) console.error(`  − 基線有、建置沒有:${id}`)
      for (const id of r.unexpected) console.error(`  + 建置有、基線沒有:${id}`)
      console.error('修:加 / 刪 / 改名 story 後跑 `npm run build-storybook && npm run a11y:check -- --baseline-write --new-only`(只掃新的那幾則),把新基線跟這次改動一起 commit(commit 訊息寫為什麼)。')
      process.exitCode = 1
      return
    }
    console.log(`✓ a11y-corpus:基線與建置的 story 清單相同(${built.storyIds.length} 則)`)
  } catch (e) {
    if (e instanceof InstrumentError) { console.error(`${INSTRUMENT_FAIL_MARKER} a11y-corpus:${e.message}`); process.exitCode = 2; return }
    throw e
  } finally { if (listed) rmSync(listed, { recursive: true, force: true }) }
}
if (isDirectRun(import.meta.url)) main()
