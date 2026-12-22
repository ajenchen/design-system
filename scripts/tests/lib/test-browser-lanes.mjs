#!/usr/bin/env node
/**
 * browser-lanes 的兩面(0.1.0-beta.168):同時做、結果照順序、出錯不吞、瀏覽器一定關。不開瀏覽器(lane 用假的)。
 * 每一條斷言都附一個照錯法寫的假實作,同一條斷言在它身上必須紅 —— 證明斷言真的分得出來。
 */
import assert from 'node:assert/strict'
import { lanesFromArgs, runLanes } from '../../lib/browser-lanes.mjs'

const tick = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** 跑一次:回 { results, order(onResult 收到的順序), peak(同時最多幾件), opened, closed, started, error } */
async function trace(run, { items, lanes, failAt = [], stopAfter = null, openFails = false }) {
  const seen = { results: null, order: [], peak: 0, opened: 0, closed: 0, started: [], error: null }
  let active = 0
  try {
    seen.results = await run({
      items, lanes,
      openLane: async (i) => { if (openFails && i === 1) throw new Error('lane 1 開不起來'); seen.opened += 1; return i },
      closeLane: async () => { seen.closed += 1 },
      run: async (item) => {
        seen.started.push(item)
        active += 1
        seen.peak = Math.max(seen.peak, active)
        await tick(item % 2 ? 2 : 12) // 單數的先做完:交出去的順序不能跟著變
        active -= 1
        if (failAt.includes(item)) throw new Error(`第 ${item} 件`)
        return item * 10
      },
      onResult: (_result, item) => { seen.order.push(item) },
      stopWhen: stopAfter === null ? null : (_result, item) => item === stopAfter,
    })
  } catch (error) { seen.error = error.message }
  return seen
}

const ITEMS = [0, 1, 2, 3, 4, 5, 6, 7]
const CASES = [
  { name: '同時做 3 件、結果照 items 順序', args: { items: ITEMS, lanes: 3 },
    verify: (s) => { assert.equal(s.peak, 3); assert.deepEqual(s.order, ITEMS); assert.deepEqual(s.results, ITEMS.map((i) => i * 10)); assert.deepEqual([s.opened, s.closed], [3, 3]) } },
  { name: '出錯 → 丟順序最前面的那個、瀏覽器全關、後面不再開始', args: { items: ITEMS, lanes: 2, failAt: [2, 3] },
    verify: (s) => { assert.equal(s.error, '第 2 件'); assert.equal(s.opened, s.closed); assert.ok(s.started.length < ITEMS.length, '出錯後還把剩下的做完') } },
  { name: 'stopWhen → 只交到停下的那一件', args: { items: ITEMS, lanes: 3, stopAfter: 2 },
    verify: (s) => { assert.deepEqual(s.order, [0, 1, 2]); assert.deepEqual(s.results, [0, 10, 20]) } },
  { name: 'lane 開不起來 → 丟出,不默默少一條', args: { items: ITEMS, lanes: 2, openFails: true },
    verify: (s) => { assert.equal(s.error, 'lane 1 開不起來'); assert.equal(s.opened, s.closed) } },
]

/** 照錯法寫的:每個只錯一處 */
const pool = ({ inOrder = true, swallow = false, close = true, serial = false, ignoreStop = false, ignoreOpen = false }) => async (o) => {
  const results = []
  let next = 0
  await Promise.all(Array.from({ length: serial ? 1 : o.lanes }, async (_, i) => {
    let lane
    try { lane = await o.openLane(i) } catch (error) { if (ignoreOpen) return; throw error }
    while (next < o.items.length) {
      const at = next++
      try { const r = await o.run(o.items[at], lane, at); if (inOrder) results[at] = r; else { results.push(r); o.onResult(r, o.items[at], at) } } catch (error) { if (!swallow) throw error }
    }
    if (close) await o.closeLane(lane)
  }))
  if (inOrder) for (const [i, r] of results.entries()) { o.onResult(r, o.items[i], i); if (!ignoreStop && o.stopWhen?.(r, o.items[i], i)) return results.slice(0, i + 1) }
  return results
}
const WRONG = [
  [0, '一件一件做', pool({ serial: true })], [0, '誰先好誰先交', pool({ inOrder: false })], [0, '做完不關瀏覽器', pool({ close: false })],
  [1, '吞掉錯誤', pool({ swallow: true })], [2, '不理 stopWhen', pool({ ignoreStop: true })], [3, '少一條 lane 不說', pool({ ignoreOpen: true })],
]

for (const { name, args, verify } of CASES) { verify(await trace(runLanes, args)); console.log(`✓ ${name}`) }
for (const [index, name, wrong] of WRONG) {
  const seen = await trace(wrong, CASES[index].args)
  assert.throws(() => CASES[index].verify(seen), assert.AssertionError, `「${name}」沒有讓「${CASES[index].name}」紅`)
  console.log(`✓ 對照組「${name}」→ 紅`)
}
assert.equal(lanesFromArgs(['--lanes=2']), 2)
assert.equal(lanesFromArgs([], 3), 3)
for (const bad of ['--lanes=0', '--lanes=', '--lanes=x', '--lanes=1.5']) assert.throws(() => lanesFromArgs([bad]), TypeError)
await assert.rejects(() => runLanes({ items: [1], lanes: 0, openLane: () => 0, closeLane: () => 0, run: () => 0 }), TypeError)
console.log('✓ --lanes:寫錯就丟,不改用別的數字\n全部通過')
