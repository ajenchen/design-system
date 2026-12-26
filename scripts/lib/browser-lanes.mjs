/**
 * 把一串彼此獨立的工作(突變、story)分給幾個瀏覽器同時做(0.1.0-beta.168)。
 * 為什麼:CI 的機器有 4 核,很多閘卻只開一個瀏覽器、一件一件排隊。結果照 items 的順序交給 onResult(前面的都好了就立刻交),
 * 所以日誌與判定跟一件一件跑時逐行相同,只是快。
 * 每條 lane 一個自己的瀏覽器(openLane),lane 內仍一件一件做;分到哪一條不影響結果,因為每件工作自己重新載入頁面。
 * 任何一件丟例外 → 不再發新工作、等手上的收完、關掉全部瀏覽器,再把**順序最前面**的那個例外原樣丟出(不吞、不改類別)。
 * lane 開不起來也一樣丟出:少一條 lane 默默繼續,慢了沒有人會知道。
 * 量時間、量影格的閘不要用(同機並行會改變它量的東西)。
 */
import { availableParallelism } from 'node:os'
import { closeBrowserBetweenRounds } from './launch-browser.mjs'

/** 預設幾條:每個瀏覽器自己就會用掉一核多一點,4 核的 CI 機器開 4 條;核少的機器跟著少。 */
export const DEFAULT_BROWSER_LANES = Math.max(1, Math.min(4, availableParallelism()))

/** 讀 `--lanes=<n>`;沒給 = 預設。寫錯直接丟,不默默改用別的數字。 */
export function lanesFromArgs(argv = process.argv, fallback = DEFAULT_BROWSER_LANES) {
  const raw = argv.find((a) => a.startsWith('--lanes='))
  if (raw === undefined) return fallback
  const n = Number(raw.slice('--lanes='.length))
  if (!Number.isInteger(n) || n < 1) throw new TypeError(`--lanes 要是正整數,實得「${raw}」`)
  return n
}

/**
 * @template T, L, R
 * @param {{ items: T[], lanes?: number, openLane: (laneIndex: number) => Promise<L>, closeLane: (lane: L) => Promise<unknown>,
 *   run: (item: T, lane: L, index: number) => Promise<R>, onResult?: (result: R, item: T, index: number) => unknown,
 *   stopWhen?: (result: R, item: T, index: number) => boolean }} options stopWhen 回 true = 後面的不必再做(已經開始的照樣收完、不交出去)
 * @returns {Promise<R[]>} 照 items 順序;stopWhen 停下時只到停下的那一件
 */
export async function runLanes({ items, lanes = DEFAULT_BROWSER_LANES, openLane, closeLane, run, onResult = null, stopWhen = null }) {
  if (!Number.isInteger(lanes) || lanes < 1) throw new TypeError(`runLanes:lanes 要是正整數,實得 ${JSON.stringify(lanes)}`)
  const done = new Map()
  const errors = new Map()
  const results = []
  let next = 0
  let halted = false
  const flush = () => {
    while (!halted && done.has(results.length)) {
      const index = results.length
      const result = done.get(index)
      done.delete(index)
      results.push(result)
      onResult?.(result, items[index], index)
      if (stopWhen?.(result, items[index], index)) halted = true
    }
  }
  const worker = async (laneIndex) => {
    let lane
    try {
      lane = await openLane(laneIndex)
    } catch (error) {
      errors.set(-1, errors.get(-1) ?? error)
      return
    }
    try {
      while (!halted && !errors.size && next < items.length) {
        const index = next
        next += 1
        try {
          done.set(index, await run(items[index], lane, index))
          flush()
        } catch (error) {
          errors.set(index, error)
        }
      }
    } finally {
      await closeLane(lane)
    }
  }
  const settled = await Promise.allSettled(Array.from({ length: Math.min(lanes, items.length) }, (_, i) => worker(i)))
  if (errors.size) throw errors.get(Math.min(...errors.keys()))
  const closeFailure = settled.find((s) => s.status === 'rejected')
  if (closeFailure) throw closeFailure.reason
  return results
}

/**
 * runLanes 的 openLane / closeLane:每條一個自己的瀏覽器與分頁。openPage 收瀏覽器、回分頁(呼叫端決定視窗大小等)。
 * 關的時候最多等 5 秒(BL-1259):CI 的機器上有的瀏覽器不理關閉指令,直接等 close() 一次就是 30 秒。
 */
export function pageLanes({ launch, openPage }) {
  return {
    async openLane() {
      const browser = await launch()
      try {
        return { browser, page: await openPage(browser) }
      } catch (error) {
        await closeBrowserBetweenRounds(browser).catch(() => {})
        throw error
      }
    },
    closeLane: ({ browser }) => closeBrowserBetweenRounds(browser),
  }
}

/**
 * 回傳一個函式:把頁面停下來,說出停在哪幾個函式(由裡往外)。
 * 頁面卡在停不下來的迴圈時,`page.evaluate` 沒有上限、永遠不回來,整支等到外層逾時被砍,連是哪一件都沒印(2026-12-26 夜間的 overlay-cover-anchor)。
 * 除錯通道要在卡住**之前**接好(開頁就叫這支):卡住之後才接,它也等不到回應。
 */
export async function stuckLocator(page) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Debugger.enable')
  return async (capMs = 3_000) => {
    let timer
    const paused = new Promise((resolve) => cdp.once('Debugger.paused', ({ callFrames }) => resolve(callFrames.slice(0, 12).map((f) => f.functionName || '(匿名)').join(' < '))))
    cdp.send('Debugger.pause').catch(() => {})
    const silent = new Promise((resolve) => { timer = setTimeout(() => resolve('說不出來(沒有程式在跑,或除錯通道也不回應)'), capMs) })
    // 問到就終止那段程式:卡在算版面的頁面收到關閉指令也不理,關瀏覽器要等滿 30 秒
    return Promise.race([paused, silent]).finally(() => { clearTimeout(timer); for (const method of ['Runtime.terminateExecution', 'Debugger.resume']) cdp.send(method).catch(() => {}) })
  }
}

/** 一件工作最多做 `capMs`;超過 → 丟 `fail(停在哪)`。`where` = `stuckLocator` 回的那個 */
export async function finishWithin(work, { capMs, where, fail }) {
  let timer
  const cap = new Promise((_, reject) => { timer = setTimeout(() => { where().then((at) => reject(fail(at)), reject) }, capMs) })
  try { return await Promise.race([work(), cap]) } finally { clearTimeout(timer) }
}
