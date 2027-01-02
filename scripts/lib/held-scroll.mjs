/**
 * 「捲到一半把主執行緒卡住,看畫面自己還動不動」的量法,只寫一份(data-table-scrollbar-follows.mjs 與 data-table-scroll-cost.mjs 的 S0i 用)。
 * 沒有拍到 ≠ 沒有動,所以三件事都要做:
 *   1. 每張畫面的「收到」開頭就先回:瀏覽器同時只讓兩三張在等回覆,一張一張回的話,量具回得慢時整段只拍到兩三張。
 *   2. 從頁面收到第一個捲動事件起算才卡住,不從送手勢起算:捲動的第一步要主執行緒點頭,還沒開始就卡住的話整段都不會有新畫面。
 *   3. 看不到才重量,最多 TRIES 次,每次都印;看到了(不論紅綠)就照那一次判。
 * 沒有動要一次都不准動的那一種(S0i)另外用 lateHalf:剛卡住時晚到的畫面不算數。
 */
/** 卡住期間至少要拍到幾張,才能說「沒有動」 */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「不到 10 張就當成沒看到(位置是 AI 推導)」
export const MIN_SHOTS = 10
/** 看不到時最多量幾次 */
export const TRIES = 3
/** 先回幾張的「收到」:卡住最久的那一種 1.2 秒最多約 72 張,給足就跟來回多快無關 */
const ACKS_AHEAD = 200

/** 打開浮層之後要捲走開它的那一格,先等連續這麼多格都沒有變動 = 已經給人看過了。打開後 12 格內(packages/design-system/src/lib/watch-shift.ts `STILL_FRAMES`)就捲走的,
 * 用指標打開的選單、Popover 與用它做的下拉、日期、時間照規格直接收起、不是藏(dropdown-menu.spec.md「邊界案例」;名片、導覽卡只是藏),量到的會是另一件事。等的是格數,機器快慢都一樣 */
export const LOOKED_FRAMES = 20

/** 看不到才重量。回 [最後一次的結果, 量了幾次] */
export const untilSeen = async (name, run, seen, log = console.log) => {
  for (let n = 1; ; n++) {
    const got = await run(n)
    if (seen(got) || n === TRIES) return [got, n]
    log(`· ${name}:第 ${n} 次看不到(${JSON.stringify(got)}),重量`)
  }
}

/** 卡住期間的畫面,照畫面自己的時間排:瀏覽器不保證照順序送到(機器忙時約一到兩成的相鄰兩張是反的),照送到的順序比會把一次變化數成好幾次 */
export const framesWithin = (frames, after, before) => frames.filter((f) => f.at > after && f.at < before).sort((a, b) => a.at - b.at)

/**
 * 後半段拍到幾張、畫面變了幾次。卡住之前已經交出去的畫面會晚一點才送到,那不是自己在動;它只會在最前面,但晚多久跟機器快慢有關
 *(閒的時候 7ms,機器忙時量到 51ms,雲端超過 50ms),所以不訂毫秒,只看後一半的張數。自己在動的話整段都在變,後一半照樣數得到。
 * 「拍夠了沒有」(MIN_SHOTS)也是比後一半,不拿被丟掉的前半充數。
 */
export const lateHalf = (shots, same) => { const late = shots.slice(shots.length >> 1); return { shots: late.length, moved: late.filter((shot, i) => i && !same(shot, late[i - 1])).length } }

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

const mouse = (cdp, type, at, rest) => cdp.send('Input.dispatchMouseEvent', { type, ...at, ...rest })
/** 在 `at`({ x, y })轉一格滾輪;不等瀏覽器處理完就接著做別的時,把回傳的 promise 收著最後一起等 */
export const wheelAt = (cdp, at, deltaY = 400) => mouse(cdp, 'mouseWheel', at, { deltaX: 0, deltaY })
/** 在 `at` 原地按一下左鍵(不找元素、不等它停住)。按下與放開連著送,不等按下處理完:主執行緒卡住時,等到了才放開會落在捲走之後的另一列上,不成一次點擊(點了才換成欄位的格子就打不開) */
export const pressAt = (cdp, at) => Promise.all(['mousePressed', 'mouseReleased'].map((type) => mouse(cdp, type, at, { button: 'left', clickCount: 1 })))
/**
 * 甩到一半就在原地按下:一開始捲就把主執行緒卡住,滾輪與按下都在卡住時送到 —— 按下去那一刻畫面還沒換列,每一次都按得中,跟機器快慢無關(照真人的時序,按中的機會看運氣)。
 * 指標先移到 `at`。`wait` = 最後一格滾輪之後多久才按。用的人:data-table-row-under-pointer-invariant.mjs(甩完點「⋯」)、shoot-review-pictures.mjs(`fling` 那一步)。
 */
export const flingThenPress = async (page, cdp, at, { wait = 0 } = {}) => {
  await blockOnceScrolling(page, { after: 0, hold: 500 })
  const sent = []
  for (let i = 0; i < 14; i++) { sent.push(wheelAt(cdp, at)); await new Promise((done) => setTimeout(done, 16)) } // 固定等待:滾輪一格一格送的節奏(約一個影格一格)
  await new Promise((done) => setTimeout(done, wait)) // 固定等待:停多久才按,就是呼叫的人要量的條件
  sent.push(pressAt(cdp, at))
  await Promise.all(sent)
}
