#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: scripts/lib/cdp-trace-summary.mjs 的摘要算的是對的東西 —— 每條執行緒忙碌 = 區間聯集(巢狀 / 重疊不重算)、
 *         執行緒分組照 thread_name、合成幀 / render pass / quad / EventLatency 次數照實數、擷取缺口歸因照判定表;
 *         拿不到資料時丟「儀器拿不到」,不回 0。
 *   紅: 任一列不符 → 逐列點名 exit 1。對照組(`--selftest`):把聯集改成直接相加、把 instant DrawFrame 與區間 DrawFrame 一起數、
 *       把空 trace 改成回傳全 0、把 EventLatency 的時間窗檢查拿掉(b/e 與 X 形各一個,2026-11-16 覆核 SF12 補)、
 *       把有缺圖的合成幀退回數事件 / 歸幀不看執行緒 / 時間分群不分(2026-12-16,BL-011)—— 每一個突變都必須讓判定表至少一列不符。
 *   綠: 判定表全部相符時綠;輸入是固定的合成 trace、純函式,無時鐘、無隨機、無瀏覽器,重複跑結果恆等(不是抽籤)。
 *
 * 2026-11-16(A25;【AI 推導 2026-11-16】)。為什麼要它:headless 下「每幀時間」無效(M32 儀器錨例 (g)),捲動效能閘在 CI 上紅的當下,
 * 唯一說得出「成本在哪條執行緒」的就是這支 lib 的摘要;它算錯 = 歸因整個指錯方向。事件形狀取自 Chromium 147 headless 實測
 * (instant `DrawFrame` 與區間 `DirectRenderer::DrawFrame` 一一對應、`EventLatency` 是 ph b / e 以 id 配對)。
 *
 *   node scripts/tests/lib/test-cdp-trace-summary.mjs [--selftest]
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#dpr1 擷取缺口判定表 「看最長缺口那段時間合成器(DrawFrame)與主執行緒在做什麼(`captureGapDiagnosis`)」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#持續空白 「這一項改數 CDP 追蹤裡 cc 的 `TileBasedLayerImpl::AppendQuads checkerboard`:合成器畫到還沒光柵好的圖塊時,每張合成幀、每個缺圖塊的層記一次」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#持續空白 「把 checkerboard 事件照「包住它的 `LayerTreeHostImpl::CalculateRenderPasses` 區間」歸回合成幀(同一條合成執行緒;沒有被任何區間包住的事件照 4ms 分群)」
 * @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M37 「量測拿到 `NaN`／空集合／零筆,代表的是「這次沒看到」,不是「那件事沒發生」」
 */
import { readFileSync, writeFileSync, mkdirSync, rmSync, mkdtempSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { summarizeTrace, checkerboardFrames, CHECKERBOARD_CLUSTER_GAP_US, unionLength, threadGroup, findMark, captureGapDiagnosis, traceTable, TraceInstrumentError, THREAD_GROUPS, restyledElements } from '../../lib/cdp-trace-summary.mjs'

const SELFTEST = process.argv.includes('--selftest')
let fail = 0
const check = (name, ok, got = '') => { if (!ok) fail++; console.log(`${ok ? '✓' : '✗'} ${name}${!ok && got !== '' ? `(得 ${got})` : ''}`) }

// ── 合成 trace:時間單位 µs,窗 [1000, 11000] ──
const meta = (tid, name) => ({ ph: 'M', name: 'thread_name', pid: 1, tid, args: { name } })
const X = (tid, name, ts, dur) => ({ ph: 'X', name, pid: 1, tid, ts, dur })
const SYN = [
  meta(1, 'CrRendererMain'), meta(2, 'Compositor'), meta(3, 'CompositorTileWorker1'), meta(4, 'VizCompositorThread'), meta(5, 'ThreadPoolForegroundWorker'), meta(6, 'CrBrowserMain'), meta(7, 'SomethingElse'),
  { ph: 'I', name: 'TimeStamp', pid: 1, tid: 1, ts: 1000, args: { data: { message: 'win-start' } } },
  { ph: 'I', name: 'TimeStamp', pid: 1, tid: 1, ts: 11000, args: { data: { message: 'win-end' } } },
  // main:兩個任務,第二個裡巢狀一個子事件(聯集 = 2000 + 3000 = 5000µs = 5ms;直接相加會是 6.5ms)
  X(1, 'ThreadControllerImpl::RunTask', 2000, 2000), X(1, 'ThreadControllerImpl::RunTask', 5000, 3000), X(1, 'Layout', 5500, 1500),
  // main:一個跨出窗口的任務(10500–12500,窗內只算 500)
  X(1, 'ThreadControllerImpl::RunTask', 10500, 2000),
  // raster 兩條執行緒各 1ms(合計 2ms),其中一條兩個重疊區間(1000–1600 與 1400–2000 → 聯集 1000)
  X(3, 'RasterTask', 1000, 600), X(3, 'RasterTask', 1400, 600), X(5, 'RasterTask', 3000, 1000),
  // viz:兩幀,每幀一個 DrawRenderPass、3 個 quad;instant DrawFrame 與區間 DirectRenderer::DrawFrame 一一對應(ts 不同)
  X(4, 'DirectRenderer::DrawFrame', 4000, 500), { ph: 'I', name: 'DrawFrame', pid: 1, tid: 4, ts: 3990 }, X(4, 'DirectRenderer::DrawRenderPass', 4050, 400),
  X(4, 'SoftwareRenderer::DoDrawQuad', 4100, 50), X(4, 'SoftwareRenderer::DoDrawQuad', 4200, 50), X(4, 'SoftwareRenderer::DoDrawQuad', 4300, 50),
  X(4, 'DirectRenderer::DrawFrame', 9000, 500), { ph: 'I', name: 'DrawFrame', pid: 1, tid: 4, ts: 8990 }, X(4, 'DirectRenderer::DrawRenderPass', 9050, 400),
  X(4, 'SoftwareRenderer::DoDrawQuad', 9100, 50), X(4, 'SoftwareRenderer::DoDrawQuad', 9200, 50), X(4, 'SoftwareRenderer::DoDrawQuad', 9300, 50),
  // 光柵追不上:合成器畫到還沒光柵好的圖塊,窗內 2 次、窗外 1 次
  X(4, 'TileBasedLayerImpl::AppendQuads checkerboard', 4060, 5), X(4, 'TileBasedLayerImpl::AppendQuads checkerboard', 9060, 5), X(4, 'TileBasedLayerImpl::AppendQuads checkerboard', 700, 5),
  // 窗外的一幀(不得算進來)
  { ph: 'I', name: 'DrawFrame', pid: 1, tid: 4, ts: 500 }, X(4, 'DirectRenderer::DrawFrame', 510, 100),
  // compositor / browser / other 各一段
  X(2, 'ProxyMain::BeginMainFrame', 6000, 300), X(6, 'BrowserMainLoop', 7000, 100), X(7, 'Whatever', 7000, 200),
  // EventLatency:非同步 b / e 以 id 配對(一筆 8ms、一筆 12ms;一筆只有 b 沒有 e → 不算)
  { ph: 'b', name: 'EventLatency', pid: 1, tid: 6, ts: 2000, id: '0x1' }, { ph: 'e', name: 'EventLatency', pid: 1, tid: 6, ts: 10000, id: '0x1' },
  { ph: 'b', name: 'EventLatency', pid: 1, tid: 6, ts: 3000, id: '0x2' }, { ph: 'e', name: 'EventLatency', pid: 1, tid: 6, ts: 15000, id: '0x2' },
  { ph: 'b', name: 'EventLatency', pid: 1, tid: 6, ts: 4000, id: '0x3' },
  // 窗外的 EventLatency(覆核 SF12:規格「釘選欄滾輪延遲 104 → 74ms」靠這個時間窗過濾,原本沒有任何一列守它):
  // 開始在窗前(500)、結束在窗內 → 不算;開始在窗後(12000)→ 不算;X 形的窗外一筆 → 不算
  { ph: 'b', name: 'EventLatency', pid: 1, tid: 6, ts: 500, id: '0x4' }, { ph: 'e', name: 'EventLatency', pid: 1, tid: 6, ts: 3000, id: '0x4' },
  { ph: 'b', name: 'EventLatency', pid: 1, tid: 6, ts: 12000, id: '0x5' }, { ph: 'e', name: 'EventLatency', pid: 1, tid: 6, ts: 14000, id: '0x5' },
  X(6, 'EventLatency', 11500, 900),
]

const s = summarizeTrace(SYN, findMark(SYN, 'win-start'), findMark(SYN, 'win-end'))
check('窗長 10ms', s.windowMs === 10, s.windowMs)
check('main 忙碌 = 區間聯集 5ms + 跨窗任務窗內 0.5ms = 5.5ms(巢狀的 Layout 不重算)', Math.abs(s.busy.main - 5.5) < 1e-9, s.busy.main)
check('raster 忙碌 = 兩條執行緒各自聯集相加 = 1 + 1 = 2ms(重疊不重算)', Math.abs(s.busy.raster - 2) < 1e-9, s.busy.raster)
check('viz 忙碌 = 兩幀各 0.5ms = 1ms(子事件在幀內,不重算;窗外那一幀不算)', Math.abs(s.busy.viz - 1) < 1e-9, s.busy.viz)
check('compositor / browser / other 各自分組', s.busy.compositor === 0.3 && s.busy.browser === 0.1 && s.busy.other === 0.2, JSON.stringify(s.busy))
check('合成幀 = 窗內 instant DrawFrame 2 個(不與區間 DirectRenderer::DrawFrame 重算、窗外那一幀不算)', s.counts.drawFrame === 2 && s.drawFrameTs.join() === '3990,8990', `${s.counts.drawFrame} / ${s.drawFrameTs.join()}`)
check('每幀 render pass 1、quad 3', s.perFrame.renderPasses === 1 && s.perFrame.quads === 3, JSON.stringify(s.perFrame))
check('checkerboard(畫到還沒光柵好的圖塊)窗內 2 次(窗外那次不算)', s.counts.checkerboard === 2, s.counts.checkerboard)
check('有缺圖的合成幀(沒有 CalculateRenderPasses 區間的追蹤)= 照時間分群 2 張(兩筆相隔 5ms),算法照實標 time-cluster', s.counts.checkerboardFrames === 2 && s.checkerboardBasis === 'time-cluster' && s.counts.checkerboardLayersMax === 1, `${s.counts.checkerboardFrames} / ${s.checkerboardBasis} / ${s.counts.checkerboardLayersMax}`)
// ── 有缺圖的合成幀(2026-12-16,BL-011):事件是每張合成幀、每個缺圖的層各一筆,要歸回它所在的那一張幀再數張數 ──
{
  const I = (tid, ts) => ({ ph: 'I', name: 'TileBasedLayerImpl::AppendQuads checkerboard', pid: 1, tid, ts, args: { missing_tile_count: 1 } })
  const P = (tid, ts) => ({ ph: 'X', name: 'LayerTreeHostImpl::CalculateRenderPasses', pid: 1, tid, ts, dur: 100, args: { 'missing tiles': 0 } })
  const p1 = [P(2, 100000), ...Array.from({ length: 14 }, (_, k) => I(2, 100010 + k * 5))] // 一張幀、14 個層同時缺
  const p2 = [P(2, 116700), I(2, 116750)]                                                    // 下一張幀、1 個層缺
  const p3 = [P(2, 133400)]                                                                  // 沒缺圖的一張幀
  const win = [1000, 400000]
  const a = checkerboardFrames([...p1, ...p2, ...p3, I(2, 50)], ...win)
  check('一張幀 14 個層同時缺 + 下一張幀 1 個層缺 → 事件 15 筆、有缺圖的合成幀 2 張、單一張幀最多 14 層(窗外那一筆不算;沒缺圖的那張不算)', a.events === 15 && a.frames === 2 && a.layersMax === 14 && a.basis === 'render-pass' && a.orphans === 0, JSON.stringify(a))
  // 沒被區間包住的事件照時間分群:三筆相隔 0.1ms = 同一張;隔一個 vsync(16.7ms)= 下一張;別條執行緒的區間不算包住
  const orphans = [I(2, 150000), I(2, 150100), I(2, 150200), I(2, 166700), P(9, 180000), I(2, 180050)]
  const b = checkerboardFrames([...p1, ...p2, ...p3, ...orphans], ...win)
  check('沒被區間包住的 5 筆照時間分成 3 張(0.1ms 內 3 筆 = 1 張、隔 16.7ms 各 1 張;別條執行緒的區間不算包住)→ 共 5 張,算法標 time-cluster', b.events === 20 && b.frames === 5 && b.orphans === 5 && b.basis === 'time-cluster' && b.layersMax === 14, JSON.stringify(b))
  const edge = checkerboardFrames([I(2, 200000), I(2, 200000 + CHECKERBOARD_CLUSTER_GAP_US), I(2, 200000 + 2 * CHECKERBOARD_CLUSTER_GAP_US + 1)], ...win)
  check('時間分群的邊界:剛好隔一個門檻 = 同一張,多 1µs = 下一張', edge.frames === 2 && edge.layersMax === 2, JSON.stringify(edge))
  const none = checkerboardFrames([...p3], ...win)
  check('沒有任何 checkerboard 事件 → 0 筆、0 張、算法標 none(不丟例外:沒缺圖是合法結果)', none.events === 0 && none.frames === 0 && none.basis === 'none', JSON.stringify(none))
  const sum = summarizeTrace([...SYN.filter((e) => !/checkerboard/.test(e.name ?? '')), ...p1.map((e) => ({ ...e, ts: e.ts / 100 + 3000 })), ...p2.map((e) => ({ ...e, ts: e.ts / 100 + 3000 }))], 1000, 11000)
  check('摘要:counts.checkerboard 留舊單位(15 筆)、counts.checkerboardFrames = 2 張、counts.checkerboardLayersMax = 14', sum.counts.checkerboard === 15 && sum.counts.checkerboardFrames === 2 && sum.counts.checkerboardLayersMax === 14 && sum.checkerboardBasis === 'render-pass', JSON.stringify(sum.counts))
}
check('EventLatency b/e 以 id 配對:8ms、12ms(只有 b 的不算;開始在窗外的 b/e 兩筆與 X 形一筆都不算)', s.eventLatencyMs.join() === '8,12', s.eventLatencyMs.join())
check('主執行緒任務清單(給擷取缺口歸因)3 筆', s.mainTasks.length === 3, s.mainTasks.length)
check('區間聯集:[0,10]+[5,15]+[20,25] = 20', unionLength([[0, 10], [5, 15], [20, 25]]) === 20)
check('執行緒分組:單行程的 Chrome_InProcRendererThread 也是 main、ThreadPoolBackgroundWorker 是 raster、GpuWatchdog 是 gpu',
  threadGroup('Chrome_InProcRendererThread') === 'main' && threadGroup('ThreadPoolBackgroundWorker') === 'raster' && threadGroup('GpuWatchdog') === 'gpu')
// 拿不到資料 → 儀器拿不到(不回 0)
const throws = (fn) => { try { fn(); return false } catch (e) { return e instanceof TraceInstrumentError && /儀器拿不到/.test(e.message) } }
check('空 trace → 丟「儀器拿不到」', throws(() => summarizeTrace([], 0, 1)))
check('找不到時間窗記號 → 丟「儀器拿不到」', throws(() => summarizeTrace(SYN, findMark(SYN, 'nope'), 11000)))
check('窗內沒有任何事件 → 丟「儀器拿不到」', throws(() => summarizeTrace(SYN, 20000, 30000)))
// 擷取缺口歸因(plan §3.6 判定表):vsync 16.7ms
const df = (ms) => ms.map((m) => m * 1000)
const G = { gapStartUs: 100_000, gapEndUs: 210_000 }
const rows = [
  ['合成器每 16ms 一幀、主執行緒沒長工 → 截圖被餓死(量具問題)', { drawFrameTs: df([90, 106, 122, 138, 154, 170, 186, 202, 218]), mainTasks: [] }, 'capture-starved'],
  ['合成器也斷(60ms 沒幀)、主執行緒有 80ms 長工 → 主執行緒停頓', { drawFrameTs: df([90, 106, 166, 182, 198, 214]), mainTasks: [{ ts: 105_000, dur: 80_000 }] }, 'main-thread-stall'],
  ['合成器也斷、主執行緒沒長工 → 合成 / 光柵停頓(結構成本)', { drawFrameTs: df([90, 106, 166, 182, 198, 214]), mainTasks: [{ ts: 105_000, dur: 20_000 }] }, 'compositor-stall'],
  ['合成器漏 1 張(間隔 33.7ms = 2 個 vsync 加抖動;2026-11-16 本機注入對照組實得)、主執行緒沒長工 → 仍算連續', { drawFrameTs: df([90, 106, 139.7, 156, 172, 188, 204, 220]), mainTasks: [] }, 'capture-starved'],
  ['合成器漏 2 張(間隔 50ms = 3 個 vsync)、主執行緒沒長工 → 合成 / 光柵停頓', { drawFrameTs: df([90, 106, 156, 172, 188, 204, 220]), mainTasks: [] }, 'compositor-stall'],
  ['缺口前後 200ms 一張合成幀都沒收到 → 儀器沒看到(不下結論)', { drawFrameTs: df([1000]), mainTasks: [] }, 'no-data'],
  // 規格「dpr1 擷取缺口判定表」第四列(覆核 SF13:程式會回、規格原本沒寫):合成器照常出幀,但缺口裡主執行緒有長工
  ['合成器每 16ms 一幀、主執行緒有 80ms 長工 → 主執行緒忙但合成器照畫', { drawFrameTs: df([90, 106, 122, 138, 154, 170, 186, 202, 218]), mainTasks: [{ ts: 105_000, dur: 80_000 }] }, 'main-busy-but-drawing'],
]
for (const [name, x, want] of rows) { const got = captureGapDiagnosis({ ...x, ...G }).verdict; check(`擷取缺口歸因|${name} → ${got}`, got === want, got) }
// 並排表:兩組時附比值、每組取各趟中位數
const t = traceTable({ a: [s, s], b: [{ ...s, busy: { ...s.busy, raster: 4 } }] })
check('並排表:有缺圖的合成幀與舊單位(每層每幀一筆)兩列都印', /次數 checkerboardFrames/.test(t) && /次數 checkerboard\s/.test(t), t.split('\n').filter((l) => l.includes('checkerboard')).join(' | '))
check('並排表:raster 比值 2.00×、THREAD_GROUPS 全列', /忙碌 raster\(ms\)\s+a 2\s+b 4 比值 2\.00×/.test(t) && THREAD_GROUPS.every((g) => t.includes(`忙碌 ${g}`)), t.split('\n').find((l) => l.includes('raster')))

// ── 對照組(--selftest):八個單一根因突變,每一個都必須讓上面的判定表至少一列不符 ──
// 突變版寫到固定路徑(node_modules/.cache;被啟動的檔路徑必須能被 harness 來源清單靜態審查,與 test-gen-design-system-barrel 同一個做法)
// 重算樣式的元素數(2026-12-22):窗內加總、兩種事件名都收、沒量到是 NaN 不是 0
{
  const U = (ts, n, name = 'UpdateLayoutTree') => ({ name, ph: 'X', ts, dur: 1, args: n == null ? {} : { elementCount: n } })
  const same = (a, b) => Object.is(a, b)
  check('重算樣式的元素數|窗內加總、窗外不算、舊事件名一併收', same(restyledElements([U(5, 900), U(20, 100), U(30, 40, 'RecalculateStyles'), U(200, 900)], 10, 100), 140))
  check('重算樣式的元素數|窗內一筆都沒有 → NaN(沒量到)', same(restyledElements([U(5, 900)], 10, 100), NaN))
  check('重算樣式的元素數|事件沒帶 elementCount → NaN', same(restyledElements([U(20, null)], 10, 100), NaN))
  check('重算樣式的元素數|找不到時間戳 → NaN', same(restyledElements([U(20, 100)], null, 100), NaN))
}

if (SELFTEST) {
  const lib = readFileSync(new URL('../../lib/cdp-trace-summary.mjs', import.meta.url), 'utf8')
  const self = readFileSync(new URL(import.meta.url), 'utf8')
  const MUT_DIR = join(import.meta.dirname, '../../../node_modules/.cache/cdp-trace-summary-mutant')
  const MUT_TEST = join(MUT_DIR, 'test.mjs')
  const MUTANTS = [
    ['聯集改成直接相加(巢狀重算)', (x) => x.replace('  for (const [key, iv] of byThread) busy[threadGroup(tname.get(key))] += unionLength(iv) / 1000', '  for (const [key, iv] of byThread) busy[threadGroup(tname.get(key))] += iv.reduce((a, [p, q]) => a + q - p, 0) / 1000')],
    ['instant DrawFrame 與區間一起數', (x) => x.replace("const drawFrameTs = (dfInstant.length ? dfInstant : inst('DirectRenderer::DrawFrame')).map((e) => e.ts).sort((a, b) => a - b)", "const drawFrameTs = [...dfInstant, ...inst('DirectRenderer::DrawFrame')].map((e) => e.ts).sort((a, b) => a - b)")],
    ['空 trace 回全 0(不丟儀器拿不到)', (x) => x.replace("if (!Array.isArray(events) || !events.length) throw new TraceInstrumentError('trace 是空的(沒有收到任何事件)')", "if (!Array.isArray(events) || !events.length) return { windowMs: 0, busy: {}, counts: {}, perFrame: {}, drawFrameTs: [], mainTasks: [], eventLatencyMs: [], byName: {} }")],
    // 覆核 SF12:EventLatency 的時間窗檢查拿掉(b/e 配對與 X 形各一處)→ 窗外那幾筆被算進來
    ['EventLatency 的 b/e 時間窗檢查拿掉', (x) => x.replace('if (b > t0us && b < t1us) eventLatencyMs.push((e.ts - b) / 1000)', 'eventLatencyMs.push((e.ts - b) / 1000)')],
    // 有缺圖的合成幀(2026-12-16):張數退回事件數、不看執行緒、時間分群門檻拿掉 —— 各讓判定表紅
    ['有缺圖的合成幀退回數事件(每層每幀一筆)', (x) => x.replace("  return { events: cb.length, frames, layersMax, basis: orphans.length ? 'time-cluster' : 'render-pass', orphans: orphans.length }", "  return { events: cb.length, frames: cb.length, layersMax, basis: orphans.length ? 'time-cluster' : 'render-pass', orphans: orphans.length }")],
    ['事件歸幀不看執行緒(別條執行緒的區間也算包住)', (x) => x.replace("    const list = passes.get(`${e.pid}:${e.tid}`) ?? []", "    const list = [...passes.values()].flat().sort((p, q) => p.ts - q.ts)")],
    ['時間分群不分(沒被包住的全部算同一張)', (x) => x.replace('    if (e.ts - last > CHECKERBOARD_CLUSTER_GAP_US) { frames++; run = 0 }', '    if (last === -Infinity) { frames++; run = 0 }')],
    // 重算樣式的元素數(2026-12-22):時間窗不看、沒量到當 0
    ['重算樣式的元素數不看時間窗', (x) => x.replace("(e.name === 'UpdateLayoutTree' || e.name === 'RecalculateStyles') && e.ts > t0us && e.ts < t1us", "(e.name === 'UpdateLayoutTree' || e.name === 'RecalculateStyles')")],
    ['重算樣式的元素數沒量到當成 0', (x) => x.replace('return xs.length ? xs.reduce((a, b) => a + b, 0) : NaN', 'return xs.reduce((a, b) => a + b, 0)')],
    ['EventLatency 的 X 形時間窗檢查拿掉', (x) => x.replace("if (e.ph === 'X' && e.dur != null && e.ts > t0us && e.ts < t1us) eventLatencyMs.push(e.dur / 1000)", "if (e.ph === 'X' && e.dur != null) eventLatencyMs.push(e.dur / 1000)")],
  ]
  mkdirSync(join(MUT_DIR, 'lib'), { recursive: true })
  writeFileSync(MUT_TEST, self)
  for (const [name, mutate] of MUTANTS) {
    const m = mutate(lib)
    if (m === lib) { check(`對照組|${name}:突變沒套上(找不到要改的那一行)`, false); continue }
    writeFileSync(join(MUT_DIR, 'lib', 'cdp-trace-summary.mjs'), m)
    const r = spawnSync(process.execPath, ['--', MUT_TEST], { encoding: 'utf8' })
    const wrong = (r.stdout.match(/^✗ /gm) ?? []).length + (r.stdout ? 0 : 1)
    check(`對照組|${name} → 判定表 ${wrong} 列不符(必須 ≥ 1;exit ${r.status})`, r.status !== 0 && wrong >= 1)
  }
  rmSync(MUT_DIR, { recursive: true, force: true })
}

console.log(fail ? `\n✗ ${fail} 項不符` : `\n✓ CDP Tracing 摘要判定表全過${SELFTEST ? '(含突變對照組)' : ''}`)
process.exit(fail ? 1 : 0)
