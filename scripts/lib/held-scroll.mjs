/**
 * 「捲到一半把主執行緒卡住,看畫面自己還動不動」的量法,只寫一份(data-table-scrollbar-follows.mjs 與 data-table-scroll-cost.mjs 的 S0i 用)。
 * 沒有拍到 ≠ 沒有動,所以三件事都要做:
 *   1. 每張畫面的「收到」開頭就先回:瀏覽器同時只讓兩三張在等回覆,一張一張回的話,量具回得慢時整段只拍到兩三張。
 *   2. 從頁面收到第一個捲動事件起算才卡住,不從送手勢起算:捲動的第一步要主執行緒點頭,還沒開始就卡住的話整段都不會有新畫面。
 *   3. 看不到才重量,最多 TRIES 次,每次都印;看到了(不論紅綠)就照那一次判。
 */
/** 卡住期間至少要拍到幾張,才能說「沒有動」 */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「不到 10 張就當成沒看到(位置是 AI 推導)」
export const MIN_SHOTS = 10
/** 看不到時最多量幾次 */
export const TRIES = 3
/** 先回幾張的「收到」:卡住的 600ms 最多約 36 張,給足就跟來回多快無關 */
const ACKS_AHEAD = 200

/** 看不到才重量。回 [最後一次的結果, 量了幾次] */
export const untilSeen = async (name, run, seen, log = console.log) => {
  for (let n = 1; ; n++) {
    const got = await run(n)
    if (seen(got) || n === TRIES) return [got, n]
    log(`· ${name}:第 ${n} 次看不到(${JSON.stringify(got)}),重量`)
  }
}

/** 收下之後送來的每一張畫面:[{ at: 毫秒, data: base64 }]。`lateAck` = 每張晚幾毫秒才回「收到」(只給對照組) */
export const collectFrames = (cdp, { lateAck = 0 } = {}) => {
  const frames = []
  cdp.on('Page.screencastFrame', (f) => {
    const ack = () => { cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}) }
    if (!frames.length) for (let i = 0; i < ACKS_AHEAD; i++) ack()
    frames.push({ at: f.metadata.timestamp * 1000, data: f.data })
    setTimeout(ack, lateAck)
  })
  return frames
}

/** 捲起來之後 `after` 毫秒,把主執行緒卡住 `hold` 毫秒;起訖寫在 window.__held。再叫一次會先拿掉上一次沒響的監聽。`early` = 不等捲動、馬上卡住,一定拍不到(只給對照組) */
export const blockOnceScrolling = (page, { after, hold, early = false }) => page.evaluate(([after, hold, early]) => {
  window.__held = null
  const block = () => { const from = Date.now(); while (Date.now() - from < hold); window.__held = [from, from + hold] }
  // 上一次沒捲到的話監聽還掛著,這一次會連卡兩段,量到的是手勢早就結束的後面那段
  window.__heldWait?.abort()
  if (early) return void setTimeout(block)
  window.__heldWait = new AbortController()
  document.addEventListener('scroll', () => setTimeout(block, after), { capture: true, once: true, signal: window.__heldWait.signal })
}, [after, hold, early])
