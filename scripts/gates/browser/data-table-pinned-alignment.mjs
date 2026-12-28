#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#標竿:AG Grid Community 37.0.0(單一標竿,2026-12-13;https://github.com/ag-grid/ag-grid/tree/release-37.0.0) 「37.0.0 的結構是單一捲動盒」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#釘選欄畫的列號要跟中央區同一列 「捲動中送出的每一張畫面,同一個高度上釘選欄(左、右)畫的列號必須跟中央區捲到的那一列相同」
 * @gate-contract
 *   保證: 捲動中**合成器真正送出的每一幀**,同一個高度上釘選欄(左、右)畫的列號 = 中央區捲到的那一列(錯位幀數 = 0)
 *   紅: 任何一幀裡,釘選欄的列號跟中央區對不上(含三個獨立容器 + JS 同步 scrollTop 時,合成器先捲中央區、主執行緒下一幀才同步
 *       釘選欄的那種落後;也含中央區只剩骨架底、釘選欄還停在捲動前的舊列 —— 有字,但字是錯的)
 *   綠: 釘選欄與中央區由同一個捲動盒一起捲(瀏覽器在同一幀位移),或由任何機制做到每一幀都對齊
 *   另保證(2026-12-25): 右側釘選面板的右緣落在半個裝置像素時,面板跟捲動盒的裁切之間不露出底下捲過去的中央區(露出的點 = 0;縮小 67%、80%、90% 與 1、1.1、1.25、1.5 倍)
 *   紅: 表頭或表身的右面板外側看得到中央區的任何一點
 *   綠: 每一種倍率、每一種寬度都 0 點;同一頁拿掉墊條、把右面板往內移 3px(對照組)每種倍率都要看得到(量不到 = 儀器失效)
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
 *   - 注入一段 CSS:每一格的底色就是它那一列的列號(`data-row-index` 用 CSS `attr()` 換成顏色:紅 = 列號除以 32 的餘數、綠 = 商、藍 = 檢查碼,
 *     檢查碼對不上就當讀不到)。2026-12-22 前只編個位數,錯開 10 列的倍數看不出來。
 *   - 中央區的捲動內容裡放一把 4px 寬的尺(每一列一格、同一套編色),跟中央區一起捲。中央區只剩骨架底時,尺照樣說得出這個高度該是第幾列。
 *     2026-12-22 前拿釘選欄比中央區自己的格:中央區沒有列的那一幀整張當成「量不到」,而「釘選欄停在舊列號」正好只在那時候發生。
 *   - 取樣直線:左釘選最後一欄、右釘選第一欄、中央第一欄的格內左內距(內距裡沒有字,只有格的底色),加上尺。
 *   - CDP `Page.startScreencast`(PNG)收合成器送出的每一幀,逐像素讀四條線的列號;錯不錯位 = `scripts/lib/fast-scroll-gate-policy.mjs`
 *     `pinnedRowStats`(判定表在 `scripts/tests/lib/test-fast-scroll-gate-policy.mjs`)。讀得到列號的不到兩列高 = 這一幀量不到(不計入分母,另印張數)。
 *   - 手勢:滾輪停在中央區 / 停在左釘選欄(CDP `Input.dispatchMouseEvent mouseWheel`,trusted,不等回應,16ms 一下)、合成捲動手勢
 *     (`Input.synthesizeScrollGesture`)。三種都走瀏覽器原生輸入管線。
 *
 * 對照組(每次都跑,M32「儀器要先有對照組」四問):
 *   (1) 弄壞會紅:最上面、中間、最下面各靜止截一張 → 必須 0 錯位、量得到,而且尺跟中央區自己的格同一列(負對照,證明編色、尺與取樣點對);
 *       再注入 `translate: 0 13px` 截一張 → 必須判錯位、估出的錯位量 = 13 ± 1(正對照);
 *       再把釘選區整塊往下移 10 列、中央區的格藏起來(= 中央區只剩骨架底、釘選欄停在舊列)截一張 → 必須判錯位、差 10 列(正對照二:
 *       2026-12-22 前的算法在這一張量不到、會放過)。任一不成立 = 儀器失效(exit 2),不是產品裁決。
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
 *   這幾份建置錯位幀數 > 0 → 紅)[--json=<path>] [--story=<id>] [--cpu-throttle=4](主執行緒放慢幾倍,在快的機器上重現慢機器;預設不放慢)
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { closeBrowserBetweenRounds, launchBrowser, openStory, StoryRenderInstrumentError, INSTRUMENT_FAIL_MARKER } from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { PINNED_MIN_VALID_PX, pinnedRowStats } from '../../lib/fast-scroll-gate-policy.mjs'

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
const MIN_USABLE_FRAMES = 8
const CPU_THROTTLE = Number(arg('cpu-throttle', '1'))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// 列號 → 顏色:紅 = 列號 % 32、綠 = 列號 / 32、藍 = 檢查碼,每一級差 8(PNG 無損,讀回來逐級準)。可編 0–1023 列
const CODE = (i) => `rgb(calc(4 + 8 * mod(${i}, 32)) calc(4 + 8 * round(down, ${i} / 32, 1)) calc(4 + 8 * mod(${i} * 11 + 5, 32)))`
const CELL = ':is([role="cell"],[role="gridcell"])'
const STRIPE_CSS = `[data-row-index]{--pa-i:attr(data-row-index type(<number>), -1)} [data-row-index] ${CELL}{background:${CODE('var(--pa-i)')} !important}
[data-pa-ruler]>i{display:block;background:${CODE('var(--pa-i)')}}`

/** 頁內:找取樣線(左釘選最後一欄、右釘選第一欄、中央第一欄)與列帶的上下緣,並在中央區的捲動內容裡放尺。結構無關:只認 cell 與它所在的釘選側 */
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
  const byX = (a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left
  const center = cells.filter((c) => !isLeft(c) && !isRight(c)).sort(byX), right = cells.filter(isRight).sort(byX)
  if (!left.length || !center.length) return { error: `第 ${rowIdx} 列找不到左釘選格或中央格(左 ${left.length} / 中 ${center.length})` }
  const L = left[left.length - 1], C = center[0]
  const lb = L.getBoundingClientRect(), cb = C.getBoundingClientRect()
  // 尺:掛在中央區的列所在、跟整份內容一樣高的那一層(跟著捲,不跟著虛擬捲動換位置)。列高由相鄰兩列的座標量,放得對不對由靜止那三張驗
  const row = C.closest('[data-row-index]'), rowTop = row.getBoundingClientRect().top, rowH = row.getBoundingClientRect().height
  let host = row.parentElement
  while (host && host !== sc && (getComputedStyle(host).position === 'static' || host.offsetHeight < sc.scrollHeight - sc.clientHeight)) host = host.parentElement
  if (!host || host === sc) return { error: '中央區找不到跟內容一樣高的定位層,尺沒有地方放' }
  const hb = host.getBoundingClientRect(), ruler = document.createElement('div')
  ruler.setAttribute('data-pa-ruler', ''); ruler.setAttribute('aria-hidden', 'true')
  ruler.style.cssText = `position:absolute;top:${rowTop - hb.top - Number(rowIdx) * rowH}px;left:${cb.left - hb.left}px;width:4px;z-index:2;pointer-events:none`
  for (let i = 0; i < Math.floor(host.offsetHeight / rowH); i++) { const n = document.createElement('i'); n.style.cssText = `height:${rowH}px;--pa-i:${i}`; ruler.appendChild(n) }
  host.appendChild(ruler)
  return {
    top: Math.ceil(top) + 1, bottom: Math.floor(bottom) - 1, rowH,
    lx: Math.round(lb.left + 4), rx: right.length ? Math.round(right[0].getBoundingClientRect().left + 4) : null, kx: Math.round(cb.left + 1), cx: Math.round(cb.left + 6), leftCol: L.getAttribute('data-column-id'), centerCol: C.getAttribute('data-column-id'),
    // 指標落點:中央 = 中央區看得見那一塊的中心;釘選 = 左釘選取樣那一格的中心(同一列帶裡)
    pc: { x: Math.round((cb.left + Math.min(scR.right, cb.left + 400)) / 2), y: Math.round((top + bottom) / 2) },
    pp: { x: Math.round((lb.left + lb.right) / 2), y: Math.round((top + bottom) / 2) },
    scrollMax: sc.scrollHeight - sc.clientHeight,
  }
}

/** 頁內:解一批 PNG(base64),逐像素讀每條線的列號(讀不到 = -1)。函式自足(序列化進頁面);判定在 node 端 `judge` */
const READ_ROWS = async ({ frames, s }) => {
  const level = (v) => { const n = Math.round((v - 4) / 8); return n >= 0 && n < 32 && Math.abs(4 + 8 * n - v) <= 1 ? n : NaN }
  const out = []
  for (const b64 of frames) {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64
    await img.decode()
    const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height
    const ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img, 0, 0)
    const h = s.bottom - s.top
    const col = (x) => {
      const d = ctx.getImageData(x, s.top, 1, h).data, o = []
      for (let y = 0; y < h; y++) { const n = level(d[y * 4]) + 32 * level(d[y * 4 + 1]); o.push(level(d[y * 4 + 2]) === (n * 11 + 5) % 32 ? n : -1) }
      return o
    }
    out.push({ left: col(s.lx), right: s.rx == null ? null : col(s.rx), scroll: col(s.kx), cell: col(s.cx) })
  }
  return out
}
/** 上下錯開幾 px:讓釘選欄與尺最吻合的位移(±60px 內,至少 40px 讀得到) */
const shiftPx = (pinned, scroll) => {
  let best = 0, score = -1
  for (let d = -60; d <= 60; d++) {
    let ok = 0, n = 0
    for (let y = Math.max(0, -d); y < scroll.length && y + d < scroll.length; y++) if (pinned[y] >= 0 && scroll[y + d] >= 0) { n++; if (pinned[y] === scroll[y + d]) ok++ }
    if (n >= 40 && ok / n > score) { score = ok / n; best = d }
  }
  return best
}
/** 一張畫面:左右釘選欄各判一次,任一邊錯開就是錯位 */
const judge = (f) => {
  const sides = ['left', 'right'].filter((k) => f[k]).map((side) => ({ side, ...pinnedRowStats({ pinned: f[side], scroll: f.scroll, cell: f.cell }) }))
  const bad = sides.find((x) => x.usable && x.misaligned) ?? null
  return {
    sides, bad, usable: sides.some((x) => x.usable), misaligned: !!bad, ruler: Math.max(...sides.map((x) => x.ruler)),
    cellPx: f.cell.filter((c) => c >= 0).length, shift: bad ? shiftPx(f[bad.side], f.scroll) : 0,
  }
}
const readRows = async (page, frames, s) => { const o = []; for (let i = 0; i < frames.length; i += 10) o.push(...(await page.evaluate(READ_ROWS, { frames: frames.slice(i, i + 10), s })).map(judge)); return o }
/** 捲到某個位置、等中央區的列補滿再截一張 */
const stillAt = async (page, cdp, s, where) => {
  await page.evaluate((w) => { const sc = document.querySelector('[data-datatable-hscroll]'); sc.scrollTop = w * (sc.scrollHeight - sc.clientHeight) }, where)
  await page.waitForFunction(({ top, bottom, cx }) => [top + 4, (top + bottom) / 2, bottom - 4].every((y) => document.elementsFromPoint(cx, y).some((n) => n.closest('[data-row-index]'))), s, { timeout: 10000 })
  await page.evaluate(() => new Promise((r) => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(r)), 200)))
  return (await cdp.send('Page.captureScreenshot', { format: 'png' })).data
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
          // 對照組(每份建置 × 手勢的第一趟做;檔頭「對照組」(1))
          if (run === 1) {
            const shot = async (css) => {
              const tag = await page.addStyleTag({ content: css })
              await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
              const data = (await cdp.send('Page.captureScreenshot', { format: 'png' })).data
              await tag.evaluate((n) => n.remove())
              await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
              return data
            }
            const stills = []
            for (const where of [0.5, 1, 0]) stills.push(await stillAt(page, cdp, s, where))
            const cellSel = `[data-column-id="${s.leftCol}"]:is([role="cell"],[role="gridcell"])`
            // 左取樣格所在的釘選容器只裝一列 = 每列一條 lane → 位移 lane;裝多列 = 整欄面板 → 位移格(理由見檔頭對照組 (1))
            const perRowLane = await page.evaluate((sel) => {
              const lane = document.querySelector(sel)?.closest('[data-datatable-panel="left"], [data-dt-lane="left"]')
              return !!lane && lane.querySelectorAll('[role="row"], [data-row-index]').length <= 1
            }, cellSel)
            const LANE = '[data-datatable-panel="left"], [data-dt-lane="left"]'
            const moved = await shot(`${perRowLane ? LANE : cellSel}{translate:0 13px !important}`)
            const stale = await shot(`:is(${LANE}){translate:0 ${10 * s.rowH}px !important} [data-row-index] ${CELL}:not(:is([data-datatable-panel="left"],[data-dt-lane="left"],[data-datatable-panel="right"],[data-dt-lane="right"]) *){visibility:hidden !important}`)
            const [mid, end, top, pos, old] = await readRows(page, [...stills, moved, stale], s)
            const neg = [top, mid, end], negOk = neg.every((n) => n.usable && !n.misaligned && n.ruler === 0 && n.cellPx >= PINNED_MIN_VALID_PX)
            const posOk = pos.misaligned && Math.abs(Math.abs(pos.shift) - 13) <= 1
            const oldOk = old.misaligned && old.bad.rowsOff === -10 && old.bad.bare
            const px = (n) => n.sides.map((x) => x.valid).join('/')
            console.log(`  對照 ${build.label}/${mode}:靜止 上 / 中 / 下 量得到 ${neg.map(px).join('、')}px、錯位 ${neg.filter((n) => n.misaligned).length} 張、尺差 ${Math.max(...neg.map((n) => n.ruler))}px → ${negOk ? '✓' : '✗'};`
              + `左欄位移 13px → 估 ${pos.shift}px → ${posOk ? '✓' : '✗'};中央區沒有列、釘選欄差 10 列 → ${old.misaligned ? `差 ${old.bad.rowsOff} 列` : '沒看到'} → ${oldOk ? '✓' : '✗'}`)
            if (!negOk || !posOk || !oldOk) {
              instrumentFail = `${build.label}/${mode}:對照組不成立(靜止 ${JSON.stringify(neg)};位移 ${JSON.stringify(pos)};停在舊列 ${JSON.stringify(old)})`
              await cdp.detach(); break
            }
          }
          if (CPU_THROTTLE > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_THROTTLE })
          const cast = []
          cdp.on('Page.screencastFrame', ({ data, sessionId }) => { cast.push(data); cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {}) })
          await cdp.send('Page.startScreencast', { format: 'png', maxWidth: VW, maxHeight: VH, everyNthFrame: 1 })
          for (const end = Date.now() + 5_000; !cast.length && Date.now() < end;) await sleep(10) // 截圖串流送來第一格之後才出手 —— 固定等待:輪詢間隔
          const t0 = Date.now()
          if (mode === 'gesture') {
            await cdp.send('Input.synthesizeScrollGesture', { x: s.pc.x, y: s.pc.y, yDistance: -6000, speed: 6000, gestureSourceType: 'mouse', preventFling: true })
          } else {
            const p = mode === 'wheel-pinned' ? s.pp : s.pc
            await page.mouse.move(p.x, p.y)
            const pending = []
            for (let i = 0; i < TICKS; i++) {
              pending.push(cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: p.x, y: p.y, deltaX: 0, deltaY: DELTAS[i % DELTAS.length], modifiers: 0 }))
              const wait = t0 + (i + 1) * TICK_MS - Date.now(); if (wait > 0) await sleep(wait) // 固定等待:滾輪的輸入節奏
            }
            await Promise.all(pending)
          }
          await sleep(600) // 固定等待:停手後的觀測窗本身(晚到的幀也要收)
          await cdp.send('Page.stopScreencast').catch(() => {})
          const scrolled = await page.evaluate(() => document.querySelector('[data-datatable-hscroll]').scrollTop)
          await cdp.detach().catch(() => {})
          const res = await readRows(page, cast, s)
          if (scrolled < 1000 && mode === 'gesture' && !retried.has(`${build.label}/${run}`)) {
            retried.add(`${build.label}/${run}`)
            console.log(`  ${build.label} gesture #${run}:合成手勢沒有捲動(scrollTop ${scrolled}、收到 ${cast.length} 幀),重開頁再試一次`)
            run--
            continue
          }
          const usable = res.filter((r) => r.usable)
          const bad = usable.filter((r) => r.misaligned)
          const shifts = bad.map((r) => r.shift)
          const row = { build: build.label, mode, run, frames: res.length, usable: usable.length, misaligned: bad.length, maxMismatchPx: Math.max(0, ...bad.map((r) => r.bad.mismatch)), staleBare: bad.filter((r) => r.bad.bare).length, rowsOff: bad.map((r) => r.bad.rowsOff), rulerOff: res.filter((r) => r.ruler >= 3).length, shifts: [...new Set(shifts)].sort((a, b) => a - b), scrolled, ms: Date.now() - t0 }
          report.push(row)
          console.log(`  ${build.label} ${mode} #${run}:幀 ${row.frames}(可量 ${row.usable})/ 錯位幀 ${row.misaligned}${row.misaligned ? `(其中 ${row.staleBare} 張中央區只剩骨架底;差幾列 ${JSON.stringify(row.rowsOff)})` : ''} / 捲了 ${scrolled}px`)
          if (row.rulerOff) { instrumentFail = `${build.label}/${mode} #${run}:${row.rulerOff} 張畫面裡尺跟中央區自己的格對不上,尺不能當基準`; break }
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
} finally { await closeBrowserBetweenRounds(browser) }

// 右緣(檔頭「另保證」):中央區的格整片塗桃紅,右面板左緣內 3 點起到捲動盒右緣外 2 點之間不該有桃紅。面板右緣要真的落過半個裝置像素才算量到
// 每種倍率先拿掉墊條(EDGE_BACKED 以外再把 `right` 改回整數),從窄到寬找出兩種會漏的寬度(最多找 EDGE_SEARCH 種),再在那些寬度加原本 8 種上判正式的:
// 縮小檢視時會漏的寬度很稀,固定幾種碰不到。這一步只挑寬度、不當對照組:Chrome 159 把那條縫補掉了,七種倍率一種都找不到
// 對照組 = 拿掉墊條、右面板往內移 3px:露出的那一條跟瀏覽器怎麼收半個裝置像素無關
const EDGE_SCALES = [0.67, 0.8, 0.9, 1, 1.1, 1.25, 1.5], EDGE_BACKED = [0.67, 0.8, 0.9, 1.1], EDGE_SEARCH = 140, EDGE_WIDTHS = 8, EDGE_STORY = 'design-system-components-datatable-展示--row-actions'
const EDGE_PAINT = ':is([data-datatable-panel="center"],[data-datatable-header-panel="center"]) :is([role="cell"],[role="gridcell"],[role="columnheader"]){background:rgb(255,0,255) !important;color:rgb(255,0,255) !important}'
const EDGE_UNBACKED = (scale) => `.dtStickyLane[aria-hidden]{display:none !important}${EDGE_BACKED.includes(scale) ? '' : ':is([data-datatable-panel="right"],[data-datatable-header-panel="right"]){right:var(--table-vscroll-w,0px) !important}'}`
const EDGE_CONTROL = '.dtStickyLane[aria-hidden]{display:none !important}:is([data-datatable-panel="right"],[data-datatable-header-panel="right"]){right:calc(var(--table-vscroll-w,0px) + 3px) !important}'
async function pinnedEdge(base, notFound, scale) {
  const scaled = await launchBrowser({ args: [`--force-device-scale-factor=${scale}`, '--window-size=1200,900'] })
  try {
    const page = await (await scaled.newContext({ viewport: null })).newPage()
    await openStory(page, `${base}/iframe.html?id=${encodeURIComponent(EDGE_STORY)}&viewMode=story`, { waitFor: '[data-datatable-panel="right"] [data-row-index]', notFound })
    await page.addStyleTag({ content: EDGE_PAINT })
    const sweep = async (widths, enough = Infinity) => {
      const out = { half: 0, leaked: [], at: [] }
      for (const wide of widths) {
        if (out.at.length >= enough) break
        const g = await page.evaluate(async (width) => {
          document.querySelector('#storybook-root').style.width = `${width}px`
          for (let n = 0; n < 6; n++) await new Promise((r) => requestAnimationFrame(r))
          const box = document.querySelector('[data-datatable-hscroll]').getBoundingClientRect()
          const rect = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return { left: r.left, top: r.top, bottom: Math.min(r.bottom, innerHeight, box.bottom) } }
          return { dpr: devicePixelRatio, right: box.right, lanes: { 表頭: rect('[data-datatable-header-panel="right"]'), 表身: rect('[data-datatable-panel="right"]') } }
        }, wide)
        if (Math.abs(g.dpr - scale) > 0.01) return { error: `頁面讀到的倍率是 ${g.dpr}` }
        if (Math.abs((g.right * scale) % 1 - 0.5) < 0.03) out.half++
        const { data } = await (await page.context().newCDPSession(page)).send('Page.captureScreenshot', { format: 'png' })
        const hits = await page.evaluate(async ({ data, g, scale }) => {
          const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob())
          const ctx = new OffscreenCanvas(bmp.width, bmp.height).getContext('2d'); ctx.drawImage(bmp, 0, 0)
          return Object.entries(g.lanes).flatMap(([name, r]) => {
            const x = Math.round(r.left * scale) + 3, y = Math.ceil(r.top * scale) + 2, w = Math.min(bmp.width, Math.ceil(g.right * scale) + 2) - x, h = Math.floor(r.bottom * scale) - 2 - y
            const px = ctx.getImageData(x, y, w, h).data
            let n = 0
            for (let j = 0; j < px.length; j += 4) if (px[j] - px[j + 1] > 60 && px[j + 2] - px[j + 1] > 60) n++
            return n ? [`${name} ${n} 點`] : []
          })
        }, { data, g, scale })
        if (hits.length) { out.at.push(wide); out.leaked.push(`寬 ${wide.toFixed(2)}:${hits.join('、')}`) }
      }
      return out
    }
    const fixed = Array.from({ length: EDGE_WIDTHS }, (_, i) => 700 + i / (2 * scale))
    const unbacked = await page.addStyleTag({ content: EDGE_UNBACKED(scale) })
    const found = await sweep(EDGE_BACKED.includes(scale) ? Array.from({ length: EDGE_SEARCH }, (_, i) => 640 + i * 0.53125) : [...fixed, ...Array.from({ length: EDGE_SEARCH }, (_, i) => 640 + i * 0.53125)], 2)
    await unbacked.evaluate((el) => el.remove())
    if (found.error) return { real: found }
    const widths = [...new Set([...fixed, ...found.at])]
    const real = await sweep(widths)
    await page.addStyleTag({ content: EDGE_CONTROL })
    return { real, found, widths, control: await sweep(widths) }
  } finally { await closeBrowserBetweenRounds(scaled) }
}
const edgeBad = []
for (const build of instrumentFail ? [] : BUILDS.filter((b) => ASSERT_ZERO.has(b.label))) {
  const server = await startA11yStaticServer({ rootDirectory: build.dir, defaultFile: 'iframe.html' })
  const missed = []
  try {
    for (const scale of EDGE_SCALES) {
      const { real, found, widths, control } = await pinnedEdge(server.origin, server.notFound, scale)
      if (real.error || (!real.half && !EDGE_BACKED.includes(scale)) || control?.leaked.length !== widths?.length) { instrumentFail = `${build.label}/右緣 ${scale} 倍:${real.error ?? control?.error ?? `右緣落在半個裝置像素 ${real.half} 次(要 > 0)、對照組 ${widths.length} 種寬度看到 ${control.leaked.length} 種(要每一種)`}`; break }
      console.log(`  ${build.label} 右面板外側 ${scale} 倍:${widths.length} 種寬度(${real.half} 種右緣在半個裝置像素)露出中央區 ${real.leaked.length} 種;拿掉墊條會露的寬度找到 ${found.at.length} 種;對照組 ${control.leaked.length} 種`)
      if (!found.at.length) missed.push(scale)
      edgeBad.push(...real.leaked.map((l) => `${build.label} ${scale} 倍 ${l}`))
    }
    // 每一種倍率都找不到 = 這版瀏覽器把縫補掉了;只有幾種找不到 = 那幾種沒找到該量的寬度,正式的那一趟等於沒量
    if (!instrumentFail && missed.length && missed.length < EDGE_SCALES.length) instrumentFail = `${build.label}/右緣 ${missed.join('、')} 倍:找不到拿掉墊條會露的寬度,其他倍率找得到`
  } finally { await server.stop() }
}

if (JSON_OUT) { mkdirSync(dirname(resolve(JSON_OUT)), { recursive: true }); writeFileSync(resolve(JSON_OUT), JSON.stringify({ viewport: [VW, VH], story: STORY, report }, null, 1)) }
console.log('\n建置 / 手勢 / 錯位幀合計(可量幀):')
const totals = new Map()
for (const r of report) { const k = `${r.build}|${r.mode}`; const t = totals.get(k) ?? { mis: 0, usable: 0 }; t.mis += r.misaligned; t.usable += r.usable; totals.set(k, t) }
for (const [k, t] of totals) console.log(`  ${k.replace('|', ' / ')}:${t.mis} / ${t.usable}`)
if (instrumentFail) { console.log(`✗ ${INSTRUMENT_FAIL_MARKER}:${instrumentFail}`); process.exit(2) }
if (!ASSERT_ZERO.size) { console.log('· data-table-pinned-alignment:只量不判(--assert-zero 沒指定任何建置)'); process.exit(0) }
const failing = report.filter((r) => ASSERT_ZERO.has(r.build) && r.misaligned > 0)
if (failing.length) { console.log(`✗ data-table-pinned-alignment:${[...ASSERT_ZERO].join(',')} 釘選欄的列號跟中央區對不上(${failing.map((r) => `${r.mode}#${r.run} ${r.misaligned} 幀、最多差 ${Math.max(...r.rowsOff.map(Math.abs))} 列`).join(';')})`); process.exit(1) }
if (edgeBad.length) { console.log(`✗ data-table-pinned-alignment:右側釘選面板外側露出底下的中央區(data-table.tsx `+'`pinnedRight`'+`):${edgeBad.join(';')}`); process.exit(1) }
console.log(`✓ data-table-pinned-alignment:${[...ASSERT_ZERO].join(',')} 每一幀釘選欄的列號都跟中央區同一列`)
