/**
 * CDP Tracing 摘要 —— headless 也有效的成本量法(2026-11-16,A25;【AI 推導 2026-11-16】)。
 *
 * 為什麼要它:headless Chromium 的 rAF 被釘在 16.7ms(historical-bugs.md「M32 儀器錨例」(g)),任何「每幀時間」在本機都是零證據;
 * 而 CI 上擋下 Q2b 的兩支閘量的正是幀節奏(推進幀距、送幀缺口)。CPU 工作量不靠幀節奏:同一支 story、同一段捲動,
 * 每條執行緒忙了多久、合成器畫了幾幀、每幀幾個 render pass / quad,在 headless 本機與 CI 上都量得到。
 * 2026-11-16 本機試驗(`tmp/work…/a25` 的 trace-*):同建置 A/A 各執行緒 0.92–0.99×;故意給每列加 box-shadow → 光柵 1.29×
 * (RasterTask 1.43×)被指名,而呈現幀數 64 vs 64 完全看不到 —— 這就是這支 lib 存在的理由。
 *
 * 用法(閘端):`const t = await startTrace(browser)` → 量測 → `const events = await t.stop()` →
 * `summarizeTrace(events, findMark(events, 'a'), findMark(events, 'b'))`。時間窗的錨用頁內 `console.timeStamp(<訊息>)`
 * 打記號(trace 的 ts 與 performance.now 不同源)。找不到記號 / 窗內沒有任何事件 → 丟 `TraceInstrumentError`
 * (「儀器拿不到」,M32 臨時查詢條:0 筆不得當成「沒有成本」)。
 *
 * 執行緒分組靠 thread_name(單行程 `--single-process` 下全部在同一個 pid):
 *   main = CrRendererMain / Chrome_InProcRendererThread;compositor = Compositor;raster = CompositorTileWorker* / ThreadPool*Worker;
 *   viz = VizCompositorThread;gpu = CrGpuMain / Chrome_InProcGpuThread / Gpu*;browser = CrBrowserMain;其餘 other。
 */
export const TRACE_CATEGORIES = [
  'toplevel', 'blink', 'cc', 'viz', 'gpu', 'benchmark', 'input', 'latencyInfo', 'v8.execute',
  'devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.frame',
]
export const THREAD_GROUPS = ['main', 'compositor', 'raster', 'viz', 'gpu', 'browser', 'other']

export class TraceInstrumentError extends Error {
  constructor(message) { super(`儀器拿不到:${message}`); this.name = 'TraceInstrumentError' }
}

export const threadGroup = (name = '') => (
  name === 'CrRendererMain' || name === 'Chrome_InProcRendererThread' ? 'main'
    : name === 'Compositor' ? 'compositor'
      : /^CompositorTileWorker|^ThreadPool(Background|Foreground)Worker/.test(name) ? 'raster'
        : name === 'VizCompositorThread' ? 'viz'
          : name === 'CrGpuMain' || name === 'Chrome_InProcGpuThread' || /^Gpu/.test(name) ? 'gpu'
            : name === 'CrBrowserMain' ? 'browser'
              : 'other'
)

/** 區間聯集的總長(不重算巢狀 / 重疊)。輸入 [[start, end], …](單位不限)。 */
export function unionLength(intervals) {
  const iv = intervals.filter(([s, e]) => e > s).sort((a, b) => a[0] - b[0])
  let tot = 0, cs = -Infinity, ce = -Infinity
  for (const [s, e] of iv) {
    if (s > ce) { if (ce > cs) tot += ce - cs; cs = s; ce = e } else ce = Math.max(ce, e)
  }
  if (ce > cs) tot += ce - cs
  return tot
}

/** 頁內 `console.timeStamp(message)` 在 trace 裡的時間(µs);找不到 → null。 */
export const findMark = (events, message) => events.find((e) => e.name === 'TimeStamp' && e.args?.data?.message === message)?.ts ?? null

/** 同一張合成幀裡的 checkerboard 事件彼此相隔遠小於 1ms(26 份追蹤裡一次 CalculateRenderPasses 最長 0.1ms),兩張合成幀至少隔一個 vsync(60Hz 16.7ms、120Hz 8.3ms) */
export const CHECKERBOARD_CLUSTER_GAP_US = 4000
const RENDER_PASS_SLICE = 'LayerTreeHostImpl::CalculateRenderPasses'

/**
 * 有缺圖的合成幀(2026-12-16,BL-011;【AI 推導 2026-12-16】)。
 *
 * `TileBasedLayerImpl::AppendQuads checkerboard` 是「每張合成幀、每個缺圖塊的層」各記一筆:同一張幀裡有 14 個層缺圖就是 14 筆。
 * 使用者看到的是「這一張畫面有沒有還沒畫好的地方、持續幾張」,層數是結構常數(單一捲動盒每列左右各一個黏住層,兩容器結構只有一個大層),
 * 不是白了多久 —— 拿事件數比兩種結構,量到的是層數(meta-patterns M37:量性質本身,不量跟它一起變的量)。
 * 所以把事件歸回它所在的那一張合成幀再數張數:
 *   · 主算法:事件落在同一條執行緒的哪一個 `LayerTreeHostImpl::CalculateRenderPasses` 區間(合成器每畫一張幀跑一次,事件在它裡面發出);
 *   · 沒有被任何區間包住的事件(追蹤裡沒有這種區間、或 Chromium 改名):照時間分群,相隔超過 `CHECKERBOARD_CLUSTER_GAP_US` 算下一張。
 * 兩種算法加上區間自己的 `missing tiles` 參數,在 26 份既有追蹤(main / 單一面板 / 單一捲動盒 / AG Grid 37,20–688 筆事件)上張數完全相同
 * (data-table-scroll-performance.spec.md「持續空白」節的對照表)。
 *
 * @param {{name?:string, ph?:string, ts?:number, dur?:number, pid?:number, tid?:number}[]} events 整份追蹤
 * @returns {{ events:number, frames:number, layersMax:number, basis:'render-pass'|'time-cluster'|'none', orphans:number }}
 *   events = 舊單位(每層每幀一筆);frames = 有缺圖的合成幀數;layersMax = 單一張幀裡最多幾個層同時缺;
 *   basis = 張數是怎麼算出來的(全部事件都被區間包住 → render-pass;有任何一筆靠時間分群 → time-cluster;沒有事件 → none)
 */
export function checkerboardFrames(events, t0us, t1us) {
  const cb = events.filter((e) => /checkerboard/i.test(e.name ?? '') && e.ts > t0us && e.ts < t1us).sort((a, b) => a.ts - b.ts)
  if (!cb.length) return { events: 0, frames: 0, layersMax: 0, basis: 'none', orphans: 0 }
  const passes = new Map()
  for (const e of events) {
    if (e.name !== RENDER_PASS_SLICE || e.ph !== 'X' || e.ts == null || e.dur == null) continue
    const key = `${e.pid}:${e.tid}`
    if (!passes.has(key)) passes.set(key, [])
    passes.get(key).push(e)
  }
  for (const list of passes.values()) list.sort((a, b) => a.ts - b.ts)
  const perFrame = new Map()
  const orphans = []
  for (const e of cb) {
    const list = passes.get(`${e.pid}:${e.tid}`) ?? []
    // 最後一個開始時間 ≤ 事件時間的區間(二分)
    let lo = 0, hi = list.length - 1, hit = null
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (list[mid].ts <= e.ts) { hit = list[mid]; lo = mid + 1 } else hi = mid - 1 }
    if (hit && hit.ts + hit.dur >= e.ts) perFrame.set(hit, (perFrame.get(hit) ?? 0) + 1)
    else orphans.push(e)
  }
  let frames = perFrame.size, layersMax = Math.max(0, ...perFrame.values())
  let last = -Infinity, run = 0
  for (const e of orphans) {
    if (e.ts - last > CHECKERBOARD_CLUSTER_GAP_US) { frames++; run = 0 }
    run++; layersMax = Math.max(layersMax, run); last = e.ts
  }
  return { events: cb.length, frames, layersMax, basis: orphans.length ? 'time-cluster' : 'render-pass', orphans: orphans.length }
}

/** 時間窗內重算樣式的元素數合計(`UpdateLayoutTree` 的 elementCount;舊名 RecalculateStyles 一併收);找不到時間戳、事件一筆都沒有、或都沒帶 elementCount → NaN(沒量到,不當 0) */
export function restyledElements(events, t0us, t1us) {
  if (t0us == null || t1us == null || !(t1us > t0us)) return NaN
  const xs = events.filter((e) => (e.name === 'UpdateLayoutTree' || e.name === 'RecalculateStyles') && e.ts > t0us && e.ts < t1us)
    .map((e) => e.args?.elementCount ?? e.args?.endData?.elementCount).filter(Number.isFinite)
  return xs.length ? xs.reduce((a, b) => a + b, 0) : NaN
}

/**
 * 時間窗 [t0us, t1us] 內的摘要。
 * @returns {{ windowMs:number, busy:Record<string,number>, counts:{beginMainFrame:number, drawFrame:number, commit:number, rasterTasks:number, drawQuads:number, renderPasses:number, checkerboard:number, checkerboardFrames:number, checkerboardLayersMax:number, eventLatency:number}, checkerboardBasis:'render-pass'|'time-cluster'|'none',
 *   perFrame:{ quads:number, renderPasses:number }, drawFrameTs:number[], mainTasks:{ts:number, dur:number}[], eventLatencyMs:number[], byName:Record<string,number> }}
 */
export function summarizeTrace(events, t0us, t1us) {
  if (!Array.isArray(events) || !events.length) throw new TraceInstrumentError('trace 是空的(沒有收到任何事件)')
  if (t0us == null || t1us == null || !(t1us > t0us)) throw new TraceInstrumentError('找不到時間窗記號(console.timeStamp)或窗長 ≤ 0')
  const tname = new Map()
  for (const e of events) if (e.ph === 'M' && e.name === 'thread_name') tname.set(`${e.pid}:${e.tid}`, e.args?.name)
  const spans = []
  const stacks = new Map()
  for (const e of events) {
    if (e.ts == null) continue
    const key = `${e.pid}:${e.tid}`
    if (e.ph === 'X' && e.dur != null) spans.push({ key, name: e.name, ts: e.ts, dur: e.dur })
    else if (e.ph === 'B') { if (!stacks.has(key)) stacks.set(key, []); stacks.get(key).push(e) }
    else if (e.ph === 'E') { const b = stacks.get(key)?.pop(); if (b) spans.push({ key, name: b.name, ts: b.ts, dur: e.ts - b.ts }) }
  }
  const inWin = spans.filter((s) => s.ts + s.dur > t0us && s.ts < t1us)
  if (!inWin.length) throw new TraceInstrumentError('時間窗裡沒有任何有長度的事件')
  const byThread = new Map()
  for (const s of inWin) {
    if (!byThread.has(s.key)) byThread.set(s.key, [])
    byThread.get(s.key).push([Math.max(s.ts, t0us), Math.min(s.ts + s.dur, t1us)])
  }
  const busy = Object.fromEntries(THREAD_GROUPS.map((g) => [g, 0]))
  for (const [key, iv] of byThread) busy[threadGroup(tname.get(key))] += unionLength(iv) / 1000
  const byName = {}
  for (const s of inWin) { const k = `${threadGroup(tname.get(s.key))}|${s.name}`; byName[k] = (byName[k] ?? 0) + s.dur / 1000 }
  const count = (re) => inWin.filter((s) => re.test(s.name)).length
  const inst = (name) => events.filter((e) => e.name === name && e.ts > t0us && e.ts < t1us)
  // 合成器每畫一幀:viz 的 instant `DrawFrame`(Chromium 147 headless 實測 66 個,與 `DirectRenderer::DrawFrame` 區間一一對應但 ts 不同);
  // 有 instant 就只數它,沒有才退回區間 —— 兩種一起收會把同一幀算兩次
  const dfInstant = inst('DrawFrame')
  const drawFrameTs = (dfInstant.length ? dfInstant : inst('DirectRenderer::DrawFrame')).map((e) => e.ts).sort((a, b) => a - b)
  const cbf = checkerboardFrames(events, t0us, t1us)
  const counts = {
    beginMainFrame: count(/^(ProxyMain::BeginMainFrame|BeginMainThreadFrame)$/),
    drawFrame: drawFrameTs.length,
    commit: count(/^(ProxyImpl::ScheduledActionCommit|Commit)$/),
    rasterTasks: count(/^RasterTask$/),
    drawQuads: count(/^(SoftwareRenderer::DoDrawQuad|DirectRenderer::DoDrawQuad|SkiaRenderer::DoDrawQuad)$/),
    renderPasses: count(/^(DirectRenderer::DrawRenderPass|SkiaRenderer::DrawRenderPass)$/),
    // 合成器畫到「還沒光柵好的圖塊」(白 / 底色):cc 每遇到一次記一個 `TileBasedLayerImpl::AppendQuads checkerboard`(Chromium 147 實測)。
    // 這是使用者看得到的(快速捲動時的空白區),而且不靠幀節奏 —— 2026-11-16 本機:單一捲動盒 mouse 14 → 42、釘選欄 12 → 37
    // 這個數是「每張合成幀、每個缺圖的層」各一筆(舊單位,照舊留著並排印);判定用的是下面的 checkerboardFrames
    checkerboard: cbf.events,
    // 有缺圖的合成幀數(判定單位,2026-12-16;算法與理由見上方 checkerboardFrames)與單一張幀裡最多幾個層同時缺
    checkerboardFrames: cbf.frames,
    checkerboardLayersMax: cbf.layersMax,
  }
  // EventLatency(輸入事件 → 畫面送出):非同步事件,ph b / e 以 id 配對(Chromium 147 實測;也收 X 形)
  const eventLatencyMs = []
  const open = new Map()
  for (const e of events) {
    if (e.name !== 'EventLatency' || e.ts == null) continue
    const id = `${e.id ?? e.id2?.local ?? e.id2?.global ?? ''}`
    if (e.ph === 'X' && e.dur != null && e.ts > t0us && e.ts < t1us) eventLatencyMs.push(e.dur / 1000)
    else if (e.ph === 'b') open.set(id, e.ts)
    else if (e.ph === 'e' && open.has(id)) { const b = open.get(id); open.delete(id); if (b > t0us && b < t1us) eventLatencyMs.push((e.ts - b) / 1000) }
  }
  counts.eventLatency = eventLatencyMs.length
  const mainKeys = new Set([...tname.entries()].filter(([, n]) => threadGroup(n) === 'main').map(([k]) => k))
  const mainTasks = inWin.filter((s) => mainKeys.has(s.key) && /^(ThreadControllerImpl::RunTask|RunTask)$/.test(s.name)).map((s) => ({ ts: s.ts, dur: s.dur }))
  const df = counts.drawFrame || NaN
  return {
    windowMs: (t1us - t0us) / 1000, busy, counts, checkerboardBasis: cbf.basis,
    perFrame: { quads: counts.drawQuads / df, renderPasses: counts.renderPasses / df },
    drawFrameTs, mainTasks, eventLatencyMs, byName,
  }
}

/**
 * 開始收 trace(瀏覽器層 CDP session、`ReportEvents`:Playwright 的 startTracing 走 IO stream,本 repo 沙箱 + 單行程模式下 IO.read 會失敗)。
 * @returns {Promise<{ stop: () => Promise<object[]> }>}
 */
export async function startTrace(browser, { categories = TRACE_CATEGORIES } = {}) {
  const session = await browser.newBrowserCDPSession()
  const collected = []
  session.on('Tracing.dataCollected', ({ value }) => { for (const v of value) collected.push(v) })
  const done = new Promise((resolve) => session.once('Tracing.tracingComplete', resolve))
  await session.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: categories, recordMode: 'recordContinuously' } })
  return {
    async stop() { await session.send('Tracing.end'); await done; await session.detach().catch(() => {}); return collected },
  }
}

/**
 * 靜止時的合成層摘要(LayerTree;不要跟 Tracing 同時開 —— 它本身有成本)。`nudge` = 讓頁面推 1px 再推回、逼出一次 commit
 * (layerTreeDidChange 只在下一次 commit 才送;2026-11-16 第一版沒推,兩份建置都讀到 0 層 = 儀器沒看到,不是沒有層)。
 */
export async function layerTreeSnapshot(page, cdp, { nudge }) {
  let layers = []
  const on = (e) => { if (e.layers) layers = e.layers }
  cdp.on('LayerTree.layerTreeDidChange', on)
  await cdp.send('LayerTree.enable')
  await nudge(page)
  for (const end = Date.now() + 10_000; !layers.length && Date.now() < end;) await page.waitForTimeout(20) // 固定等待:輪詢間隔,等的是 layerTreeDidChange
  if (!layers.length) { await cdp.send('LayerTree.disable').catch(() => {}); throw new TraceInstrumentError('推過捲動仍沒收到 layerTreeDidChange') }
  const reasons = {}
  for (const l of layers) {
    try { const { compositingReasonIds = [] } = await cdp.send('LayerTree.compositingReasons', { layerId: l.layerId }); for (const id of compositingReasonIds) reasons[id] = (reasons[id] ?? 0) + 1 } catch { /* 層已消失 */ }
  }
  const content = layers.filter((l) => l.drawsContent)
  await cdp.send('LayerTree.disable').catch(() => {})
  return { layers: layers.length, drawsContent: content.length, sticky: layers.filter((l) => l.stickyPositionConstraint).length,
    contentAreaMpx: +(content.reduce((s, l) => s + l.width * l.height, 0) / 1e6).toFixed(3), reasons }
}

/**
 * 擷取缺口歸因(data-table-scroll-performance.spec.md「dpr1 擷取缺口判定表」,plan §3.6):最長送幀缺口那段時間裡,
 * 合成器有沒有照常出幀、主執行緒有沒有長工。
 *   · 合成器連續(相鄰 DrawFrame 間隔 ≤ 2 個 vsync,邊界 2.5 個 vsync 容幀時間戳抖動)且主執行緒無長工 → 'capture-starved'(產品照常出幀,截圖搶不到 CPU = 量具問題)
 *   · 合成器也斷、主執行緒有長工 → 'main-thread-stall'
 *   · 合成器也斷、主執行緒無長工 → 'compositor-stall'(合成 / 光柵停頓 = 結構成本)
 * 缺口裡一張 DrawFrame 都沒有、而缺口前後也沒有 → 'no-data'(儀器沒看到,不下結論)。時間單位一律 µs(trace 時鐘)。
 */
export function captureGapDiagnosis({ drawFrameTs, mainTasks, gapStartUs, gapEndUs, vsyncMs = 16.7, longTaskMs = 50 }) {
  const inGap = drawFrameTs.filter((t) => t >= gapStartUs && t <= gapEndUs)
  const around = drawFrameTs.filter((t) => t >= gapStartUs - 200_000 && t <= gapEndUs + 200_000)
  if (!around.length) return { verdict: 'no-data', maxDrawGapMs: NaN, drawFramesInGap: 0, mainLongTasks: 0 }
  const seq = [gapStartUs, ...inGap, gapEndUs]
  let maxGap = 0
  for (let i = 1; i < seq.length; i++) maxGap = Math.max(maxGap, (seq[i] - seq[i - 1]) / 1000)
  const longs = mainTasks.filter((t) => t.dur / 1000 >= longTaskMs && t.ts < gapEndUs && t.ts + t.dur > gapStartUs)
  // 「連續」= 相鄰兩張最多隔 2 個 vsync(漏 1 張)。邊界取 2.5 個 vsync:幀時間戳有 ±1ms 抖動,2 個 vsync 實測是 33.7ms(> 33.4)——
  // 寫成 ≤ 2 × vsync 會因抖動在「漏 1 張」與「漏 2 張」之間翻來翻去(2026-11-16 本機注入對照組實得)【AI 推導 2026-11-16】
  const continuous = maxGap <= 2.5 * vsyncMs
  const verdict = continuous && !longs.length ? 'capture-starved' : !continuous && longs.length ? 'main-thread-stall' : !continuous ? 'compositor-stall' : 'main-busy-but-drawing'
  return { verdict, maxDrawGapMs: maxGap, drawFramesInGap: inGap.length, mainLongTasks: longs.length }
}

/** 判「畫面更新了、擷取有沒有漏掉」要收的類別(captureLoss 用;比 TRACE_CATEGORIES 少很多,量測趟一直開著) */
export const CAPTURE_TRACE_CATEGORIES = ['gpu.capture', 'devtools.timeline', 'disabled-by-default-devtools.timeline.frame']
/** 擷取完成 → screencast 送到這邊的時間戳:兩個時鐘換算的誤差上限(2026-12-22 本機 68 張實測:時間戳一律不早於擷取完成) */
// @value-source: packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md 「送到的時間戳最多比擷取完成早 2000 µs」
export const CAST_CLOCK_TOLERANCE_US = 2000
/** 合成器畫的一張(DrawFrame)↔ 擷取端看到它更新(Capture 開始)的最大時間差:取一幀(16.7ms)以內,2026-12-22 本機 68 張最遠 8ms */
// @value-source: packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md 「合成器畫的一張與擷取端看到更新最多差 12000 µs」
export const DRAW_TO_CAPTURE_TOLERANCE_US = 12_000

/** 追蹤裡的擷取(開始 → 完成,照完成時間排)與合成器畫的每一張。沒有完成的擷取(追蹤結束前還在途中)也是一次更新,完成時間記成 Infinity = 沒送到 */
function captureEvents(events) {
  const open = new Map(), captures = []
  for (const e of events) {
    if (e.name !== 'Capture' || e.ts == null || !/gpu\.capture/.test(e.cat ?? '')) continue
    const id = `${e.pid}:${e.id2?.local ?? e.id2?.global ?? e.id ?? ''}`
    if (e.ph === 'b' || e.ph === 'S') open.set(id, e.ts)
    else if ((e.ph === 'e' || e.ph === 'F') && open.has(id)) { captures.push({ begin: open.get(id), end: e.ts }); open.delete(id) }
  }
  const draws = events.filter((e) => e.name === 'DrawFrame' && e.ts != null && /timeline\.frame/.test(e.cat ?? '')).map((e) => e.ts).sort((a, b) => a - b)
  if (captures.length) for (const begin of open.values()) captures.push({ begin, end: Infinity })
  captures.sort((a, b) => a.end - b.end)
  return { captures, draws }
}

/**
 * 每一張截圖裡的畫面,合成器是什麼時候畫出來的(2026-12-22;data-table-scroll-performance.spec.md「dpr1 擷取缺口判定表」)。
 *
 * 為什麼要它:擷取器一陣子沒有新畫面之後,會擋掉下一次更新,約 250ms 後自己補拍一張 —— 那張的時間戳是補拍的時刻,不是畫面出現的時刻。
 * 快捲停下的那一張正好踩到:本機同一趟,合成器 1,420ms 就畫出最後位置,截圖記成 1,669ms,「最長沒有新畫面」憑空多 250ms(證據「4-21」)。
 *
 * 一張截圖 → 它那一筆擷取(照完成時間配,同 `captureLoss`)開始之前,合成器最後畫的那一張。畫了、但沒有任何截圖拍到的更新不回報(內容沒人看到,呼叫端不得當成新畫面)。
 * 配不到擷取的那幾張(追蹤開始前的)沿用截圖自己的時間戳。
 *
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#dpr1 擷取缺口判定表 「**每一張新畫面的時刻取合成器畫出那一張的時刻**」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#dpr1 擷取缺口判定表 「畫了但沒有截圖拍到的那一張不當成新畫面。」
 *
 * @returns {{ basis:'trace'|'no-data', drawnUs:number[] }} `drawnUs` 與 `castTsUs` 同順序、不遞減;'no-data' = 追蹤裡沒有擷取或合成幀,呼叫端用截圖時間戳
 */
export function castDrawTimes(events, castTsUs) {
  const { captures, draws } = captureEvents(events)
  if (!captures.length || !draws.length) return { basis: 'no-data', drawnUs: [...castTsUs] }
  let k = 0, d = -1, last = -Infinity
  const drawnUs = castTsUs.map((t) => {
    let shot = null
    while (k < captures.length && captures[k].end <= t + CAST_CLOCK_TOLERANCE_US) shot = captures[k++]
    if (shot) while (d + 1 < draws.length && draws[d + 1] <= shot.begin + DRAW_TO_CAPTURE_TOLERANCE_US) d++
    last = Math.max(last, shot && d >= 0 ? Math.min(t, draws[d]) : t)
    return last
  })
  return { basis: 'trace', drawnUs }
}

/**
 * 畫面更新了、擷取卻漏掉多久(2026-12-22;data-table-scroll-performance.spec.md「dpr1 擷取缺口判定表」)。
 *
 * 為什麼要它:只看兩張擷取幀隔多久,分不出「畫面更新了、擷取沒跟上」(量具漏看,那一段出過什麼不知道)與
 * 「畫面自己沒有更新」(沒有漏看任何東西,是產品或機器讓畫面停住)。前者這一次不能用;後者量得到,而且正是使用者感覺到的卡。
 * 合成器端的擷取器替每一次畫面更新記一筆 `Capture`(類別 gpu.capture),完成之後才交給 screencast,所以每一筆都對得到一張、
 * 對不到的就是漏掉的;交出去的那張時間戳就是擷取完成的時刻(本機 68 筆對 68 張,時間戳晚 0–15ms)。
 * 被擷取器自己擋掉的更新不會有 `Capture` —— 用合成器畫出來的每一張 `DrawFrame` 去對,對不到擷取的也算漏掉(不靠擋掉時的事件名稱)。
 *
 * 漏掉多久 = 從第一張漏掉的更新,到下一張真的送到的那張更新(中間這段畫面上是什麼,沒有人看到)。
 * 配對有歧義時一律往「漏掉」算:一張送到的幀配給它之前最晚完成的那一筆,更早沒配到的都當漏掉。
 *
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#dpr1 擷取缺口判定表 「拿得到擷取紀錄時,送幀缺口 = 畫面更新了、擷取卻沒送到的時間:從漏掉的那一次更新算到下一次送到的更新;畫面自己沒有更新的那段不算。」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#dpr1 擷取缺口判定表 「拿不到擷取紀錄就照上一段的算法判,不當成沒有漏。」
 *
 * @param {object[]} events 整份追蹤
 * @param {{ castTsUs:number[], startUs:number, endUs:number }} o 送到的幀(trace 時鐘,µs)與要判的時間窗(輸入開始 → 輸入結束)
 * @returns {{ basis:'trace'|'no-data', updates:number, delivered:number, droppedTs:number[], maxUnseenMs:number|null, longest:{startUs:number,endUs:number}|null, maxStillMs:number|null }}
 *   maxStillMs = 時間窗裡相鄰兩次更新(漏掉的也算)最長隔多久 = 畫面自己多久沒有更新,產品數字、不判擷取
 *   basis = 'no-data':追蹤裡沒有擷取事件或沒有合成幀(儀器沒看到)→ 呼叫端照舊用兩張幀之間的時間判,不得當成「沒有漏」
 */
export function captureLoss(events, { castTsUs, startUs, endUs }) {
  const none = { basis: 'no-data', updates: 0, delivered: castTsUs.length, droppedTs: [], maxUnseenMs: null, longest: null, maxStillMs: null }
  const { captures, draws } = captureEvents(events)
  if (!captures.length || !draws.length) return none
  const casts = [...castTsUs].sort((a, b) => a - b)
  let k = 0
  const updates = []
  for (const t of casts) {
    const ready = []
    while (k < captures.length && captures[k].end <= t + CAST_CLOCK_TOLERANCE_US) ready.push(captures[k++])
    ready.forEach((c, i) => updates.push({ ts: c.begin, seen: i === ready.length - 1 }))
  }
  for (; k < captures.length; k++) updates.push({ ts: captures[k].begin, seen: false })
  const begins = captures.map((c) => c.begin)
  for (const t of draws) if (!begins.some((b) => Math.abs(b - t) <= DRAW_TO_CAPTURE_TOLERANCE_US)) updates.push({ ts: t, seen: false })
  updates.sort((a, b) => a.ts - b.ts)
  let longest = null, from = null
  const close = (to) => {
    if (from == null) return
    const span = { startUs: Math.max(from, startUs), endUs: Math.min(to, endUs) }
    if (span.endUs > span.startUs && (!longest || span.endUs - span.startUs > longest.endUs - longest.startUs)) longest = span
    from = null
  }
  for (const u of updates) { if (u.seen) close(u.ts); else from ??= u.ts }
  close(endUs)
  const seenAt = [startUs, ...updates.map((u) => u.ts).filter((t) => t > startUs && t < endUs), endUs]
  const maxStillMs = Math.max(0, ...seenAt.slice(1).map((t, i) => t - seenAt[i])) / 1000
  return { basis: 'trace', updates: updates.length, delivered: casts.length, droppedTs: updates.filter((u) => !u.seen).map((u) => u.ts), maxUnseenMs: longest ? (longest.endUs - longest.startUs) / 1000 : 0, longest, maxStillMs }
}

/** 各組各趟摘要 → 並排表文字(每格各趟中位數;兩組時附比值)。`groups` = { label: summary[] }。 */
export function traceTable(groups) {
  const med = (xs) => { const s = xs.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN }
  const labels = Object.keys(groups)
  const rows = []
  const line = (name, get, digits = 0) => {
    const v = labels.map((l) => med(groups[l].map(get)))
    const ratio = labels.length === 2 && v[0] > 0 ? ` 比值 ${(v[1] / v[0]).toFixed(2)}×` : ''
    rows.push(`   ${name.padEnd(28)} ${labels.map((l, i) => `${l} ${Number.isFinite(v[i]) ? v[i].toFixed(digits) : '-'}`).join('  ')}${ratio}`)
  }
  for (const g of THREAD_GROUPS) line(`忙碌 ${g}(ms)`, (s) => s.busy[g])
  for (const k of ['beginMainFrame', 'drawFrame', 'commit', 'rasterTasks', 'drawQuads', 'renderPasses', 'checkerboardFrames', 'checkerboard', 'checkerboardLayersMax', 'eventLatency']) line(`次數 ${k}`, (s) => s.counts[k])
  line('每幀 quad', (s) => s.perFrame.quads, 1)
  line('每幀 render pass', (s) => s.perFrame.renderPasses, 2)
  line('EventLatency 中位(ms)', (s) => med(s.eventLatencyMs), 1)
  return rows.join('\n')
}
