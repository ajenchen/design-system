#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#標竿:AG Grid Community 37.0.0(單一標竿,2026-12-13;https://github.com/ag-grid/ag-grid/tree/release-37.0.0) 「37.0.0 的結構是單一捲動盒」 sha:8dea3873707b
 * @implements-reviewed 2026-12-22: 標竿這段只在緩衝那句補「停住、還沒捲過的內容只掛預設 5」;單一捲動盒與釘選 lane 的句子沒變,判定不用改
 * @implements-reviewed 2026-12-20: 差異表「捲動機制」列最後一格補 r5 最後一輪的結果(新字「2026-12-20 最後一輪(r5)15 格達標 10 格」);「37.0.0 的結構是單一捲動盒」沒動,本檔判定(錯位幀數)不用改
 * @implements-reviewed 2026-12-20: 同日差異表「捲動機制」那一句再改成「15 格達標 11 格(滑鼠滾輪快捲的表身露白面積已到;它的輸入延遲照輪替重量也到),沒到的 4 格」(規格核對 N2);「37.0.0 的結構是單一捲動盒」沒動,本檔判定(錯位幀數)不用改
 * @implements-reviewed 2026-12-20: 差異表「捲動機制」第 (3) 點改成「2026-12-20 起與 AG 相同,上下對稱 10 列」(BL-709 ③);「37.0.0 的結構是單一捲動盒」沒動,本檔判定(錯位幀數)不用改
 * @implements-reviewed 2026-12-19: 差異表加「欄虛擬化」「列虛擬化的最低列數」兩列與表頭一句(這兩列是讀 37.0.0 原始碼與官方文件判的、沒有實測);「37.0.0 的結構是單一捲動盒」沒動,本檔判定(錯位幀數)不用改
 * @implements-reviewed 2026-12-18: 現況段與差異表「捲動機制」列改成 BL-673 之後的樣子(新字「釘選 2026-12-18 起(BL-673)是每一側一整塊黏住的面板,不照 37.0.0 的每列各自黏」,差異表加第 (5) 點與面板後的四組同機數字);「37.0.0 的結構是單一捲動盒」沒動,本檔判定(錯位幀數)不用改
 * @implements-reviewed 2026-12-18: 同日差異表「捲動機制」第 (5) 點再補一句(新字「列在讀屏樹裡的先後由逐列變成每一側一整塊」);「37.0.0 的結構是單一捲動盒」沒動,本檔判定(錯位幀數)不用改
 * @implements-reviewed 2026-12-13: 標竿段只改了第 4 條一句(畫面怎麼產生、怎麼排程照 AG Grid,看得見的互動時機照 DS 規格)與差異表出處句;「37.0.0 的結構是單一捲動盒」與錯位判定沒變,判定不用改
 * @implements-reviewed 2026-12-13: BL-011 第 2 步改了現況段(表身已是單一直向捲動盒)並在差異表加「捲動機制」列;「37.0.0 的結構是單一捲動盒」沒動,本檔判定(錯位幀數)不用改,CI 改成對分支斷言 0
 * @implements-reviewed 2026-12-17: 差異表「捲動機制」列加第 (3) 點(捲動中捲動方向那一側的緩衝 20 列)並把最後一格的量測換成新單位;「37.0.0 的結構是單一捲動盒」沒動,本檔判定(錯位幀數)不用改
 * @implements-reviewed 2026-12-17: 同日差異表「捲動機制」列最後一格再補一句(新字「2026-12-17 另加 (4) 捲得比重畫快時捲動方向不多掛、反向不掛」)與四組對照的指向;「37.0.0 的結構是單一捲動盒」沒動,本檔判定(錯位幀數)不用改
 * @implements-reviewed 2026-12-14: BL-011 結構改成照 37.0.0(表頭與表身同一個捲動盒、每列三條 lane、釘選 lane 每列 sticky),現況段與差異表「捲動機制」列改寫並換最終量測數字;「37.0.0 的結構是單一捲動盒」沒動,釘選 lane 仍由同一個捲動盒在同一幀位移,錯位判定與對分支斷言 0 不用改
 * @implements-reviewed 2026-12-14: 規格核對 B-7 只把差異表「捲動機制」列的倍數改成實測範圍並附參數與負載(「3.7 倍 = CI 參數」);「37.0.0 的結構是單一捲動盒」沒動,錯位判定不用改
 * @implements-reviewed 2026-12-15: 標竿段只在第 4 條套件版本後加「消費端跟著改的型別」一段(BL-543:自己直接相依的 @tanstack/react-table 同大版、列型別約束成 RowData、ColumnMeta 宣告合併照 9 版原宣告);「37.0.0 的結構是單一捲動盒」與錯位判定沒變,判定不用改
 * @implements-reviewed 2026-12-16: 標竿段第 4 條套件版本依 npm registry 讀回再升虛擬捲動(「`@tanstack/react-virtual` ^3.15.1(virtual-core 3.21.1)」);「37.0.0 的結構是單一捲動盒」與錯位判定沒變,判定不用改
 * @implements-reviewed 2026-12-22: 「user 2026-12-18 選了 B(BL-507),原話」補上逐字(BL-269);「37.0.0 的結構是單一捲動盒」沒動,本檔判定(錯位幀數)不用改
 * @gate-contract
 *   保證: 捲動中**合成器真正送出的每一幀**,釘選欄的列與中央區的同一列上下對齊(錯位幀數 = 0)
 *   紅: 任何一幀裡,左釘選欄的列與中央區的同一列上下錯開(含三個獨立容器 + JS 同步 scrollTop 時,
 *       合成器先捲中央區、主執行緒下一幀才同步釘選欄的那種落後)
 *   綠: 釘選欄與中央區由同一個捲動盒一起捲(瀏覽器在同一幀位移),或由任何機制做到每一幀都對齊
 *   現況(2026-12-13 BL-011 第 2 步落地後):CI 對分支斷言 0(`--assert-zero=branch`,三種手勢);main 只量不判(三容器結構下本來就會錯位,
 *       留作「儀器看得到錯位」的動態對照)。只量不判的那一份仍會紅的只有儀器失效(對照組不成立、手勢沒捲動、可量的幀不夠)。
 *
 * DataTable 釘選欄錯位幀數(2026-12-13,BL-011 第 2 步,user 原話 BL-011 `source[7]`「…表格的捲軸應該至少要不比 ag grid 的體驗退步才對？
 * 因為目前我們參照舊版的ag grid會把釘選欄位水平捲軸拆開來，捲動感覺體驗很差…」)。
 *
 * 為什麼要量「呈現幀」而不是 DOM:三個獨立容器(左釘選 / 中央 / 右釘選)各自是捲動盒,只有中央真的捲,釘選欄的 scrollTop 由
 * scroll 事件裡的 JS 同步(data-table.tsx `onCenterBodyScroll`)。滾輪捲中央走合成執行緒,中央的層先位移、主執行緒下一幀才收到 scroll
 * 事件去寫釘選欄 —— 到 requestAnimationFrame 的時候 DOM 永遠是一致的,錯位只存在於合成器送出的畫面裡(AG Grid 36.0.0 換掉這套的官方理由
 * 就是這個延遲:https://github.com/ag-grid/ag-grid/blob/release-37.0.0/documentation/ag-grid-docs/src/content/docs/upgrading-to-ag-grid-36/index.mdoc#L92)。
 *
 * 量法:
 *   - 注入一段 CSS:每一格的底色依它那一列 `data-row-index` 的個位數取 10 色之一(同一列在釘選欄與中央區同色;要錯 10 列整數倍才躲得過)。
 *   - 取樣兩條直線:左釘選最後一欄的格內左內距(格左緣 + 4px)、中央第一欄的格內左內距 —— 內距裡沒有字,只有格的底色。
 *   - CDP `Page.startScreencast`(PNG)收合成器送出的每一幀;每一幀逐列像素把兩條線的顏色歸到 10 色之一(歸不到 = 這一點不計:
 *     還沒畫出來的骨架帶、分隔線、滑過層)。兩邊都歸得到而顏色不同的像素列 ≥ `MISMATCH_PX`(3)= 這一幀錯位;同時估錯位量(讓兩條線
 *     最吻合的上下位移)印出來。兩邊都歸得到的像素列 < `MIN_VALID_PX`(2 列高)的幀 = 這一幀量不到(不計入分母,另印張數)。
 *   - 手勢:滾輪停在中央區 / 停在左釘選欄(CDP `Input.dispatchMouseEvent mouseWheel`,trusted,不等回應,16ms 一下)、合成捲動手勢
 *     (`Input.synthesizeScrollGesture`)。三種都走瀏覽器原生輸入管線。
 *
 * 對照組(每次都跑,M32「儀器要先有對照組」四問):
 *   (1) 弄壞會紅:靜止時截一張 → 必須 0 錯位且量得到(負對照,證明歸色與取樣點對);再注入 `translate: 0 13px`
 *       截一張 → 必須判錯位、估出的錯位量 = 13 ± 1(正對照)。任一不成立 = 儀器失效(exit 2),不是產品裁決。
 *       位移的對象 = 真的錯位時會一起錯開的那一塊:釘選區是整欄面板(三容器 / 兩容器)→ 位移左取樣那一欄的格;
 *       釘選區是每列一條 lane(2026-12-14 起照 37.0.0)→ 位移每列的左 lane。只位移格在 lane 結構下量不到:格往下 13px 後,
 *       上緣露出的是 lane 的不透明底(歸不到色、不計),超出 lane 下緣那 13px 被下一列的 lane 蓋掉 —— 2026-12-14 在單盒建置上
 *       實測錯位 0px、儀器失效;真的錯位(合成器把 sticky lane 放錯位置)是整條 lane 一起錯開,所以照它位移。
 *       動態那一面(合成器先捲、主執行緒後同步)用三容器 + JS 同步的建置實證:2026-12-13 main 0aceb220 量到錯位(BL-011 回報)。
 *   (2) 誰呼叫:.github/workflows/ci.yml「DataTable pinned alignment gate (browser)」。
 *   (3) 時序:量的就是每一幀;捲動期間全部幀都算,不挑。
 *   (4) 機器慢:慢只會讓 JS 同步落後更多(錯位更多),單一捲動盒的對齊不靠主執行緒 —— 與機器速度無關;
 *       同一份建置同一種手勢各趟合計可量的幀 < `MIN_USABLE_FRAMES`(8)= 儀器失效,不當成 0 錯位放行;CI 截圖串流慢,用 `--tick-ms=64`。
 *
 * 用法:node scripts/gates/browser/data-table-pinned-alignment.mjs [--builds=label=dir,...](預設 branch=storybook-static)
 *   [--modes=wheel-center,wheel-pinned,gesture] [--runs=2] [--tick-ms=16] [--viewport=1400x800] [--assert-zero=<label,...>](預設 = 第一個 build;
 *   這幾份建置錯位幀數 > 0 → 紅)[--json=<path>] [--story=<id>]
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { launchBrowser, openStory, StoryRenderInstrumentError, INSTRUMENT_FAIL_MARKER } from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'

const arg = (name, dflt) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? dflt
const BUILDS = arg('builds', 'branch=storybook-static').split(',').map((s) => { const [label, dir] = s.split('='); return { label, dir: resolve(dir) } })
const MODES = arg('modes', 'wheel-center,wheel-pinned,gesture').split(',')
const RUNS = Number(arg('runs', '2'))
const [VW, VH] = arg('viewport', '1400x800').split('x').map(Number)
const ASSERT_ZERO = new Set(arg('assert-zero', BUILDS[0].label).split(',').filter(Boolean))
const JSON_OUT = arg('json', null)
const STORY = arg('story', 'design-system-components-datatable-展示--roadmap-all-in-one')
// 滾輪刻度:預設 16ms(本機);CI 的截圖串流約 6 幀/秒,照 data-table-fast-scroll.mjs pinned 那一步放慢到 64ms(同一段距離、取樣窗變長)
const TICKS = 40, TICK_MS = Number(arg('tick-ms', '16')), DELTAS = [300, 400, 500, 600]
const MISMATCH_PX = 3
const MIN_USABLE_FRAMES = 8
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// 10 色(色相每 36° 一個、飽和、中明度):相鄰兩色 RGB 距離 > 100,歸色門檻 48
const PALETTE = Array.from({ length: 10 }, (_, i) => {
  const h = i * 36, s = 0.85, l = 0.5
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l)
  const f = (n) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))))
  return [f(0), f(8), f(4)]
})
const STRIPE_CSS = PALETTE.map(([r, g, b], d) => `[data-row-index$="${d}"] :is([role="cell"],[role="gridcell"]){background:rgb(${r},${g},${b}) !important}`).join('\n')

/** 頁內:找兩條取樣線(左釘選最後一欄、中央第一欄,各取格左緣 + 4px)與列帶的上下緣。結構無關:只認 cell 與它所在的釘選側 */
const SETUP = () => {
  const sc = document.querySelector('[data-datatable-hscroll]')
  if (!sc) return { error: '找不到 [data-datatable-hscroll]' }
  const scR = sc.getBoundingClientRect()
  const head = document.querySelector('.dtHeaderRowGroup')
  const top = Math.max(scR.top + sc.clientTop, head ? head.getBoundingClientRect().bottom : -Infinity)
  const bottom = scR.top + sc.clientTop + sc.clientHeight
  // 一列可見的列:同一個 data-row-index 的格,依 x 排;左釘選 = 落在 [data-datatable-panel="left"] 或 [data-dt-lane="left"] 裡的格
  const rowIdx = [...document.querySelectorAll('[data-row-index]')].map((r) => r.getAttribute('data-row-index'))
    .find((i) => { const c = document.querySelector(`[data-row-index="${i}"] [data-cell-id]`); if (!c) return false; const b = c.getBoundingClientRect(); return b.top > top && b.bottom < bottom })
  if (rowIdx == null) return { error: '列帶裡找不到完整可見的列' }
  const cells = [...document.querySelectorAll(`[data-row-index="${rowIdx}"] :is([role="cell"],[role="gridcell"])`)]
  const isLeft = (c) => !!c.closest('[data-datatable-panel="left"], [data-dt-lane="left"], [data-dt-pinned="left"]')
  const isRight = (c) => !!c.closest('[data-datatable-panel="right"], [data-dt-lane="right"], [data-dt-pinned="right"]')
  const left = cells.filter(isLeft).sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)
  const center = cells.filter((c) => !isLeft(c) && !isRight(c)).sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)
  if (!left.length || !center.length) return { error: `第 ${rowIdx} 列找不到左釘選格或中央格(左 ${left.length} / 中 ${center.length})` }
  const L = left[left.length - 1], C = center[0]
  const lb = L.getBoundingClientRect(), cb = C.getBoundingClientRect()
  return {
    top: Math.ceil(top) + 1, bottom: Math.floor(bottom) - 1,
    lx: Math.round(lb.left + 4), cx: Math.round(cb.left + 4), leftCol: L.getAttribute('data-column-id'), centerCol: C.getAttribute('data-column-id'),
    // 指標落點:中央 = 中央區看得見那一塊的中心;釘選 = 左釘選取樣那一格的中心(同一列帶裡)
    pc: { x: Math.round((cb.left + Math.min(scR.right, cb.left + 400)) / 2), y: Math.round((top + bottom) / 2) },
    pp: { x: Math.round((lb.left + lb.right) / 2), y: Math.round((top + bottom) / 2) },
    scrollMax: sc.scrollHeight - sc.clientHeight,
  }
}

/** 頁內:解一批 PNG(base64),讀兩條線,逐幀判定。函式自足(序列化進頁面) */
const ANALYZE = async ({ frames, s, palette, mismatchPx }) => {
  const classify = (d, i) => {
    let best = -1, bd = Infinity, second = Infinity
    for (let k = 0; k < palette.length; k++) {
      const [r, g, b] = palette[k]; const dist = Math.hypot(d[i] - r, d[i + 1] - g, d[i + 2] - b)
      if (dist < bd) { second = bd; bd = dist; best = k } else if (dist < second) second = dist
    }
    return bd < 48 && second - bd > 30 ? best : -1
  }
  const out = []
  for (const b64 of frames) {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64
    await img.decode()
    const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height
    const ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img, 0, 0)
    const h = s.bottom - s.top
    const col = (x) => { const d = ctx.getImageData(x, s.top, 1, h).data; const o = []; for (let y = 0; y < h; y++) o.push(classify(d, y * 4)); return o }
    const L = col(s.lx), C = col(s.cx)
    let valid = 0, mismatch = 0
    for (let y = 0; y < h; y++) if (L[y] >= 0 && C[y] >= 0) { valid++; if (L[y] !== C[y]) mismatch++ }
    // 錯位量:讓兩條線最吻合的上下位移(±60px 內;兩條線都有色的列數至少 40 才算)
    let bestShift = 0, bestScore = -1
    for (let d = -60; d <= 60; d++) {
      let ok = 0, n = 0
      for (let y = 0; y < h; y++) { const yc = y + d; if (yc < 0 || yc >= h) continue; if (L[y] >= 0 && C[yc] >= 0) { n++; if (L[y] === C[yc]) ok++ } }
      if (n >= 40 && ok / n > bestScore) { bestScore = ok / n; bestShift = d }
    }
    out.push({ valid, mismatch, shift: bestShift, misaligned: mismatch >= mismatchPx })
  }
  return out
}

const report = []
let instrumentFail = null
// 合成捲動手勢偶爾整筆沒送進去(本機 2026-12-13:6 趟裡 2 趟只收到 2–3 幀、scrollTop 0,同一頁下一趟正常)→ 同一趟重開頁再試一次;
// 再試仍沒捲動才是儀器失效(產品擋住捲動的話兩次都捲不動,不會被重試蓋掉)
const retried = new Set()
const browser = await launchBrowser()
const page = await browser.newPage({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1 })
try {
  for (const build of BUILDS) {
    const server = await startA11yStaticServer({ rootDirectory: build.dir, defaultFile: 'iframe.html' })
    const url = `${server.origin}/iframe.html?id=${encodeURIComponent(STORY)}&viewMode=story`
    try {
      for (const mode of MODES) {
        for (let run = 1; run <= RUNS; run++) {
          try {
            await openStory(page, url, { waitFor: '[data-datatable-hscroll] [data-row-index]', beforeSettle: (p) => p.addStyleTag({ content: STRIPE_CSS }), settleFrames: 20, notFound: server.notFound })
          } catch (error) {
            if (!(error instanceof StoryRenderInstrumentError)) throw error
            instrumentFail = `${build.label}:story 開不起來(${error.message.split('\n')[0]})`; break
          }
          const s = await page.evaluate(SETUP)
          if (s.error) { instrumentFail = `${build.label}:${s.error}`; break }
          if (s.scrollMax < 2000) { instrumentFail = `${build.label}:表格捲動距離只有 ${s.scrollMax}px,量不到快速捲動`; break }
          const cdp = await page.context().newCDPSession(page)
          // 對照組(每一趟第一次開頁都跑一次,只在第一趟做):負 = 靜止 0 錯位且量得到;正 = 左取樣欄位移 13px 必判錯位、錯位量 13 ± 1
          if (run === 1) {
            const still = (await cdp.send('Page.captureScreenshot', { format: 'png' })).data
            const cellSel = `[data-column-id="${s.leftCol}"]:is([role="cell"],[role="gridcell"])`
            // 左取樣格所在的釘選容器只裝一列 = 每列一條 lane → 位移 lane;裝多列 = 整欄面板 → 位移格(理由見檔頭對照組 (1))
            const perRowLane = await page.evaluate((sel) => {
              const lane = document.querySelector(sel)?.closest('[data-datatable-panel="left"], [data-dt-lane="left"]')
              return !!lane && lane.querySelectorAll('[role="row"], [data-row-index]').length <= 1
            }, cellSel)
            const sel = perRowLane ? '[data-datatable-panel="left"], [data-dt-lane="left"]' : cellSel
            const tag = await page.addStyleTag({ content: `${sel}{translate:0 13px !important}` })
            await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
            const moved = (await cdp.send('Page.captureScreenshot', { format: 'png' })).data
            await tag.evaluate((n) => n.remove())
            await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
            const [neg, pos] = await page.evaluate(ANALYZE, { frames: [still, moved], s, palette: PALETTE, mismatchPx: MISMATCH_PX })
            const minValid = 80
            const negOk = neg.valid >= minValid && !neg.misaligned
            const posOk = pos.misaligned && Math.abs(Math.abs(pos.shift) - 13) <= 1
            console.log(`  對照 ${build.label}/${mode}:靜止 量得到 ${neg.valid}px、錯位 ${neg.mismatch}px → ${negOk ? '✓' : '✗'};左欄位移 13px → 錯位 ${pos.mismatch}px、估 ${pos.shift}px → ${posOk ? '✓' : '✗'}`)
            if (!negOk || !posOk) { instrumentFail = `${build.label}/${mode}:對照組不成立(靜止 ${JSON.stringify(neg)};位移 ${JSON.stringify(pos)})`; await cdp.detach(); break }
          }
          const cast = []
          cdp.on('Page.screencastFrame', ({ data, sessionId }) => { cast.push(data); cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {}) })
          await cdp.send('Page.startScreencast', { format: 'png', maxWidth: VW, maxHeight: VH, everyNthFrame: 1 })
          await sleep(200)
          const t0 = Date.now()
          if (mode === 'gesture') {
            await cdp.send('Input.synthesizeScrollGesture', { x: s.pc.x, y: s.pc.y, yDistance: -6000, speed: 6000, gestureSourceType: 'mouse', preventFling: true })
          } else {
            const p = mode === 'wheel-pinned' ? s.pp : s.pc
            await page.mouse.move(p.x, p.y)
            const pending = []
            for (let i = 0; i < TICKS; i++) {
              pending.push(cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: p.x, y: p.y, deltaX: 0, deltaY: DELTAS[i % DELTAS.length], modifiers: 0 }))
              const wait = t0 + (i + 1) * TICK_MS - Date.now(); if (wait > 0) await sleep(wait)
            }
            await Promise.all(pending)
          }
          await sleep(600)
          await cdp.send('Page.stopScreencast').catch(() => {})
          const scrolled = await page.evaluate(() => document.querySelector('[data-datatable-hscroll]').scrollTop)
          await cdp.detach().catch(() => {})
          const res = []
          for (let i = 0; i < cast.length; i += 20) res.push(...await page.evaluate(ANALYZE, { frames: cast.slice(i, i + 20), s, palette: PALETTE, mismatchPx: MISMATCH_PX }))
          if (scrolled < 1000 && mode === 'gesture' && !retried.has(`${build.label}/${run}`)) {
            retried.add(`${build.label}/${run}`)
            console.log(`  ${build.label} gesture #${run}:合成手勢沒有捲動(scrollTop ${scrolled}、收到 ${cast.length} 幀),重開頁再試一次`)
            run--
            continue
          }
          const usable = res.filter((r) => r.valid >= 80)
          const bad = usable.filter((r) => r.misaligned)
          const shifts = bad.map((r) => r.shift)
          const row = { build: build.label, mode, run, frames: res.length, usable: usable.length, misaligned: bad.length, maxMismatchPx: Math.max(0, ...bad.map((r) => r.mismatch)), shifts: [...new Set(shifts)].sort((a, b) => a - b), scrolled, ms: Date.now() - t0 }
          report.push(row)
          console.log(`  ${build.label} ${mode} #${run}:幀 ${row.frames}(可量 ${row.usable})/ 錯位幀 ${row.misaligned} / 錯位量 ${JSON.stringify(row.shifts)} / 捲了 ${scrolled}px`)
          if (scrolled < 1000) { instrumentFail = `${build.label}/${mode} #${run}:手勢沒把表格捲動(scrollTop ${scrolled})`; break }
        }
        if (instrumentFail) break
        // 可量的幀(兩條取樣線都畫出來的幀)以「這份建置 × 這種手勢」的全部趟數合計判:快速捲動時新列還沒掛上的幀量不到,單趟可能很少
        const usableTotal = report.filter((r) => r.build === build.label && r.mode === mode).reduce((a, r) => a + r.usable, 0)
        if (usableTotal < MIN_USABLE_FRAMES) { instrumentFail = `${build.label}/${mode}:${RUNS} 趟合計可量的幀只有 ${usableTotal}(< ${MIN_USABLE_FRAMES})`; break }
      }
    } finally { await server.stop() }
    if (instrumentFail) break
  }
} finally { await browser.close() }

if (JSON_OUT) { mkdirSync(dirname(resolve(JSON_OUT)), { recursive: true }); writeFileSync(resolve(JSON_OUT), JSON.stringify({ viewport: [VW, VH], story: STORY, report }, null, 1)) }
console.log('\n建置 / 手勢 / 錯位幀合計(可量幀):')
const totals = new Map()
for (const r of report) { const k = `${r.build}|${r.mode}`; const t = totals.get(k) ?? { mis: 0, usable: 0 }; t.mis += r.misaligned; t.usable += r.usable; totals.set(k, t) }
for (const [k, t] of totals) console.log(`  ${k.replace('|', ' / ')}:${t.mis} / ${t.usable}`)
if (instrumentFail) { console.log(`✗ ${INSTRUMENT_FAIL_MARKER}:${instrumentFail}`); process.exit(2) }
if (!ASSERT_ZERO.size) { console.log('· data-table-pinned-alignment:只量不判(--assert-zero 沒指定任何建置)'); process.exit(0) }
const failing = report.filter((r) => ASSERT_ZERO.has(r.build) && r.misaligned > 0)
if (failing.length) { console.log(`✗ data-table-pinned-alignment:${[...ASSERT_ZERO].join(',')} 有錯位幀(${failing.map((r) => `${r.mode}#${r.run} ${r.misaligned} 幀`).join(';')})`); process.exit(1) }
console.log(`✓ data-table-pinned-alignment:${[...ASSERT_ZERO].join(',')} 每一幀釘選欄與中央區都對齊`)
