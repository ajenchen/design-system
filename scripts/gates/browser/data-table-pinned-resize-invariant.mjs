#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#三、三區域架構 「**Left / Right 區**:寬度 = 該區欄寬總和,**算出來的不是量出來的**」 sha:6176fe88b1f8
 * @implements-reviewed 2026-12-19: 三、三區域架構這版(BL-731)只在 Body viewport 一條補列區釘選面板的底怎麼畫(新句「實底上面那幾層用鋪滿整個盒子的內陰影實心填、不用同色漸層」,由表格主閘 I28 守);釘選與欄寬的規則句沒變,本檔判定不用改
 * @implements-reviewed 2026-12-18: 這段改成 BL-673 的面板結構(標題括號加「2026-12-18 BL-673 起釘選是左 / 右各一整塊黏住的面板,不是 37.0.0 的每列各自黏」,Body viewport 改成列容器裡依序三個面板、每個面板每列一個絕對定位的外層);「Left / Right 區:寬度 = 該區欄寬總和,算出來的不是量出來的」沒變;本檔在面板建置上實跑全綠,判定不用改
 * @implements-reviewed 2026-12-18: 同日 Center 區一句改成面板的說法(新字「列容器裡 `flex: 1 0 auto` 的中面板」,原本寫每列裡的中間 lane);「Left / Right 區:寬度 = 該區欄寬總和,算出來的不是量出來的」沒變,判定不用改
 * @implements-reviewed 2026-12-14: 這段「三區等高」加了字型載入一句「每次有字型載完就全量重量一次,卸載時移除,不輪詢」(BL-513)與閘 I15 的字型晚到情境,講的是列高;面板寬 = 欄寬總和的規則沒變,本檔拖拉欄寬時面板寬跟著變的判定不用改
 * @implements-reviewed 2026-12-08: 這段在凍結欄 RWD 那句後面加了範例指引「範例自己的拉桿調表格寬,即時寫出可捲動區寬與門檻」(BL-363 新範例),面板寬 = 欄寬總和的規則沒變,本檔拖拉欄寬時面板寬跟著變的判定不用改
 * @implements-reviewed 2026-12-13: 這段改寫成 BL-011 第 2 步的單一直向捲動盒(Body viewport 一條改寫成「直向:瀏覽器捲整盒,三區同一個位移,沒有 JS 同步」等句,含鍵盤 ← / →、表身滾輪監聽改 passive + overscroll-behavior-x、標題括號、strip 一句、凍結線下端停在水平捲軸上緣、Center 區一句);「Left / Right 區:寬度 = 該區欄寬總和,算出來的不是量出來的」沒變,本檔判定不用改
 * @implements-reviewed 2026-12-14: 這段改寫成照 AG Grid 37.0.0 的單盒結構(標題括號改成「一個捲動盒、表頭在盒裡黏頂、每列一個列元素分左 / 中 / 右三條 lane」、Body viewport 改成每列一個列元素、釘選 lane 每列 sticky);
 *   「Left / Right 區:寬度 = 該區欄寬總和,算出來的不是量出來的」沒變;本檔在單盒建置上實跑 R1–R5 全綠、--selftest 對照組照預期紅,判定不用改
 * @implements-reviewed 2026-12-14: 規格核對 B-8 改了 Header 段兩處 —— 滾輪在表頭上那句改成「BL-011 第 2 步拆出的 A / B 決策題」並附三方實測、表頭實底改成「`--dt-underlay`」(浮層裡是 --surface-raised);
 *   「Left / Right 區:寬度 = 該區欄寬總和,算出來的不是量出來的」沒變,判定不用改
 * @implements-reviewed 2026-12-14: 規格核對再驗 M-3 改了 Header 段的表頭實底那句 —— 表格與不透明底之間隔一層 `bg-surface` 時實底補疊那一層(`--dt-underlay-tint`),
 *   已知限制改成「兩層以上的半透明底只補最近一層」;「Left / Right 區:寬度 = 該區欄寬總和,算出來的不是量出來的」沒變,判定不用改
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#六之二、Column 寬度 API 「(6) **欄寬只算一次,header 與 body 寫同一個整數**(橫軸)。」 sha:3bfec3ed2242
 * @implements-reviewed 2026-12-20: 六之二只改第 (8) 條一句 —— 過期的「CI 捲軸 gutter 為 0」前提拿掉(CI 自 2026-10-13 起是 15px classic),改寫成「讓補償分支在任何捲軸幾何下都被走到」;I11b / I12 的透明邊框量法不變,本檔判定與配對測試不需改(BL-264 同族全修,r4 規格核對必修 1)
 * @implements-reviewed 2026-12-13: 六之二段只把指向 AG Grid 升級文件的行號引用改成可點的 release-36.0.0 升級文件網址(owner-claims C6);規則句與寬度表沒動,判定不用改
 * @implements-reviewed 2026-12-13: 六之二這版(2dd56573,BL-011)只改段內「對照基準的版本政策」(新句「2026-12-13 起標竿改成 37.0.0」):v33.3.2 那幾條改成指向本檔「標竿:AG Grid Community 37.0.0」、刪去重複的升級文件引文;欄寬的判定句(一欄寬只算一次、header 與 body 同一個整數、誤差由下一欄吸收)一字未動,本檔判定不用改
 * DataTable 釘選欄拖拉欄寬:面板寬必須跟著欄寬即時變、放開後一致(2026-09-09;user:「釘選欄位的欄寬調整功能被你搞壞了…
 * 拖拉沒有在 ui 上及時反應回饋之外,有時甚至不會生效,實際拖拉的寬度跟視覺上顯示的完全對不起來」)。
 *
 * 根因:f3fe9f2e 把面板寬改成「欄寬相加算出來」,但 memo 依賴沒列入 columnSizing 狀態(欄陣列身分不變)→ 拖拉中與放開後
 * 面板寬停在舊值,長出來的欄被面板裁掉。main 的面板寬 140 → 220 跟著長;分支卡在 140。
 *
 * 量法:在「專案排程全功能整合」拖左釘選面板最後一欄(ID)的把手 +80px(每 20px 量一次):
 *   R1 拖拉中每一步:表頭面板寬 = 左面板欄寬總和;body 面板寬 = 同值;中央表頭 / body 的左緣 = 面板右緣(±1px);
 *   R2 放開後:同上,且表頭格寬 = 起始 + 80。
 *   R4(2026-09-10,user 抓「釘選欄位 resize 時分隔線沒有變藍」)釘選面板邊界欄的把手:拖拉中(等過渡結束再量)把手線 = `--primary`、
 *     放開後回透明(idle 線由凍結邊界線畫)。舊 bug:面板邊界欄 `showLine=false` 連狀態色一起不畫,拖拉中沒有任何回饋。
 *   R3(2026-09-10,AD63)中央區非邊界欄的把手:欄界左 2px 與右 2px 用 elementFromPoint 都要命中把手 —— 7px 命中區
 *     外側 3px 不得被自己格的 overflow:hidden 裁掉、也不得被 DOM 順序在後的鄰格蓋住(main 上右半不可點)。
 *   R5(2026-10-20,r1b 複核 D2)全表每一顆欄寬把手:名稱彼此分得出來(「調整 {欄標題} 欄寬」)、`aria-controls` 指向自己那一欄的
 *     columnheader(WCAG 2.4.6 / APG Window Splitter)。舊 bug:每顆都叫「調整欄寬」、沒有 aria-controls,讀屏器分不出誰調哪一欄。
 * `--selftest`:注入 `[data-datatable-header-panel="left"]{width:140px!important}` 讓面板寬凍住 → R1 / R2 必須紅;R3 的兩種破法
 *   (`[role="columnheader"]{overflow:hidden}` / `[role="separator"]{z-index:auto}`)**分開各注入一次**,各自都必須讓右 2px 打不到把手。
 *   R5:把每顆把手改回同名「調整欄寬」並拿掉 aria-controls(= 2026-10-20 前的寫法)→ R5 必須紅。
 * 開 story(2026-09-25 起):lib/launch-browser.mjs 的 openStory(全部瀏覽器閘共用的唯一實作)—— Storybook 回報渲染完成(含 play)
 *   + render-health + 表格列本身出現 + 版面連續 10 影格靜止(欄寬量測 → 重畫走完)才開始量,取代「load + 等列 + 固定睡 600ms」(M37)。
 *   story 開不起來(不存在的 id、story 檔 404、錯誤頁、空畫面、頁面例外、列一直不出現)= 儀器失效:點名 story、附同源 404、
 *   exit 2 —— 不是產品裁決,`--selftest` 下也絕不算「對照組如預期紅」。
 *   node scripts/gates/browser/data-table-pinned-resize-invariant.mjs [--static=<dir>] [--selftest]
 */
import { statSync } from 'node:fs'
import { join, dirname, isAbsolute } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launchBrowser, openStory, StoryRenderInstrumentError, requireStorybookBuild, requireFreshStorybookBuild } from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3)
const SELFTEST = process.argv.includes('--selftest')
const staticArg = arg('static')
const STATIC = staticArg ? (isAbsolute(staticArg) ? staticArg : join(process.cwd(), staticArg)) : join(REPO, 'storybook-static')
const STORY = arg('story') ?? 'design-system-components-datatable-展示--roadmap-all-in-one'
requireStorybookBuild(join(STATIC, 'index.json'))
// stale-build 守衛:預設目錄的 build 必須比 data-table.tsx 新(指定 --static 的並行工作者自己負責)
// —— lib/launch-browser.mjs requireFreshStorybookBuild(全部瀏覽器閘同一份;2026-09-27,待辦總帳 C5)
if (!staticArg) requireFreshStorybookBuild(STATIC, ['packages/design-system/src/components/DataTable/data-table.tsx'])
// 從本次獨佔的建置快照供檔(lib/a11y-static-server.mjs),不再讀活的 storybook-static —— 2026-09-24 別的 agent 同時 build-storybook 清空目錄,導致本機誤紅。
const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
const printNotFound = () => { if (server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', ')) }
let fail = 0
let instrumentFail = false
const check = (name, ok, detail = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' | ' + detail : ''}`); if (!ok) fail++ }
let browser
try {
  browser = await launchBrowser()
  const page = await (await browser.newContext({ viewport: { width: 1400, height: 800 } })).newPage()
  await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(STORY)}&viewMode=story`, {
    waitFor: '[data-datatable-hscroll] [role="row"]', settleFrames: 10, notFound: server.notFound,
  })
  if (SELFTEST) await page.addStyleTag({ content: '[data-datatable-header-panel="left"]{width:140px!important}[data-datatable-panel="left"]{width:140px!important}' })
  // R4 對照組:把把手線的底色凍成透明 → 拖拉中量不到主色,R4 必須紅(儀器要先證明它會紅)
  if (SELFTEST) await page.addStyleTag({ content: '[data-datatable-header-panel="left"] [role="separator"]>span{background-color:transparent!important}' })
  const lineColor = () => page.evaluate(() => {
    const hp = document.querySelector('[data-datatable-header-panel="left"]'); const heads = [...hp.querySelectorAll('[role="columnheader"]')]
    const sep = heads[heads.length - 1].querySelector('[role="separator"]'); const line = sep?.querySelector('span')
    const probe = document.createElement('div'); probe.style.color = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim() || 'transparent'
    document.body.appendChild(probe); const primary = getComputedStyle(probe).color; probe.remove()
    const probe2 = document.createElement('div'); probe2.style.color = getComputedStyle(document.documentElement).getPropertyValue('--border-hover').trim() || 'transparent'
    document.body.appendChild(probe2); const hover = getComputedStyle(probe2).color; probe2.remove()
    return { line: line ? getComputedStyle(line).backgroundColor : null, primary, hover, resizing: !!sep && sep.hasAttribute('data-resizing') }
  })
  const snap = () => page.evaluate(() => {
    const hp = document.querySelector('[data-datatable-header-panel="left"]'); const bp = document.querySelector('[data-datatable-panel="left"]')
    const heads = [...hp.querySelectorAll('[role="columnheader"]')]; const sum = heads.reduce((a, h) => a + h.getBoundingClientRect().width, 0)
    const last = heads[heads.length - 1]; const sep = last.querySelector('[role="separator"]'); const sr = sep.getBoundingClientRect()
    const ch = document.querySelector('[data-datatable-header-panel="center"]'); const cb = document.querySelector('[data-datatable-panel="center"]')
    return { sx: sr.left + sr.width / 2, sy: sr.top + sr.height / 2, lastW: last.getBoundingClientRect().width, sum, hpW: hp.getBoundingClientRect().width, bpW: bp.getBoundingClientRect().width, hpRight: hp.getBoundingClientRect().right, centerHeaderLeft: ch.getBoundingClientRect().left, centerBodyLeft: cb.getBoundingClientRect().left }
  })
  const ok = (s) => Math.abs(s.hpW - s.sum) <= 1 && Math.abs(s.bpW - s.sum) <= 1 && Math.abs(s.centerHeaderLeft - s.hpRight) <= 1 && Math.abs(s.centerBodyLeft - s.hpRight) <= 1
  const s0 = await snap()
  check('R0 起始:面板寬 = 欄寬總和、中央區左緣 = 面板右緣', ok(s0), JSON.stringify({ hpW: s0.hpW, bpW: s0.bpW, sum: s0.sum }))
  // R4 之一:懸停(不按)把手線 = border-hover(先等 350ms 過渡)
  await page.mouse.move(s0.sx - 2, s0.sy); await page.waitForTimeout(350); const hovering = await lineColor()
  await page.mouse.down()
  const steps = []
  for (let i = 1; i <= 4; i++) { await page.mouse.move(s0.sx - 2 + i * 20, s0.sy, { steps: 4 }); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); const s = await snap(); steps.push({ dx: i * 20, lastW: Math.round(s.lastW), sum: Math.round(s.sum), hpW: Math.round(s.hpW), bpW: Math.round(s.bpW), centerLeft: Math.round(s.centerBodyLeft), ok: ok(s) }) }
  const liveOk = steps.every((x) => x.ok) && steps[3].lastW >= s0.lastW + 70
  check('R1 拖拉中每一步:面板寬與中央區左緣即時跟著欄寬變', SELFTEST ? !liveOk : liveOk, JSON.stringify(steps))
  // R4:拖拉中把手線 = primary(`transition-colors` 會過渡,先等 350ms 再量 —— 量到過渡中間值會誤判,M32)
  await page.waitForTimeout(350); const holding = await lineColor()
  // 放開後等欄寬寫回狀態、面板寬重算那一輪重畫(把手早已在畫面上,等的是放開之後的狀態提交)
  await page.mouse.up(); await page.waitForTimeout(400); const s1 = await snap()
  // 放開後指標仍在把手上 = hover 色;移開再等過渡才是 idle(透明:idle 線由凍結邊界線畫)
  await page.mouse.move(5, 5); await page.waitForTimeout(350); const released = await lineColor()
  const r4ok = !!hovering.line && hovering.line === hovering.hover && !!holding.line && holding.line === holding.primary && holding.resizing === true && released.line === 'rgba(0, 0, 0, 0)' && released.resizing === false
  check('R4 釘選面板邊界欄的把手線:懸停 = border-hover、拖拉中 = primary、放開移開後回透明(idle 線由凍結邊界線畫)', SELFTEST ? !r4ok : r4ok, JSON.stringify({ hovering, holding, released }))
  // R3:中央區第一個「右邊還有欄」的可調欄,欄界兩側各 2px 都必須打到把手(或它的 1px 線)
  const hitAt = () => page.evaluate(() => {
    const heads = [...document.querySelectorAll('[data-datatable-header-panel="center"] [role="columnheader"]')]
    const i = heads.findIndex((h, k) => h.querySelector('[role="separator"][aria-orientation="vertical"]') && k < heads.length - 1 && heads[k + 1].getBoundingClientRect().width > 0)
    if (i < 0) return { error: '中央區找不到「右邊還有欄」的可調欄' }
    const h = heads[i]; const sep = h.querySelector('[role="separator"]'); const r = sep.getBoundingClientRect(); const edge = Math.round(h.getBoundingClientRect().right)
    const y = r.top + r.height / 2
    const at = (x) => { const el = document.elementFromPoint(x, y); return el === sep || sep.contains(el) }
    return { col: h.textContent.trim().slice(0, 16), edge, left: at(edge - 2), right: at(edge + 2), zone: [Math.round(r.left), Math.round(r.right)] }
  })
  if (SELFTEST) {
    // 兩種破法分開驗:合在一起注入時任一種失效都會被另一種遮住(多代理審查 P2)
    for (const [name, css] of [['overflow:hidden', '[role="columnheader"]{overflow:hidden!important}'], ['z-index:auto', '[role="separator"]{z-index:auto!important}']]) {
      const tag = await page.addStyleTag({ content: css }); const h = await hitAt(); await tag.evaluate((e) => e.remove())
      check(`R3 對照組:注入 ${name} 時右 2px 必須打不到把手`, !h.error && h.left && !h.right, JSON.stringify(h))
    }
  } else {
    const hit = await hitAt()
    check('R3 把手命中區跨欄界兩側皆可點(左 2px / 右 2px 都打到把手)', !hit.error && hit.left && hit.right, JSON.stringify(hit))
  }
  const finalOk = ok(s1) && Math.abs(s1.lastW - (s0.lastW + 80)) <= 2
  check('R2 放開後:欄寬 = 起始 + 80,面板寬與中央區左緣一致', SELFTEST ? !finalOk : finalOk, JSON.stringify({ lastW: s1.lastW, expected: s0.lastW + 80, hpW: s1.hpW, bpW: s1.bpW, sum: s1.sum, centerLeft: s1.centerBodyLeft, hpRight: s1.hpRight }))
  // R5:全表(三區)每一顆欄寬把手。拖曳影像(DragOverlay 複製的 outerHTML)整層 aria-hidden,不算
  // 對照組:把每顆改回 2026-10-20 前的寫法(同名「調整欄寬」、沒有 aria-controls)→ R5 必須紅
  if (SELFTEST) await page.evaluate(() => document.querySelectorAll('[role="columnheader"] [role="separator"]').forEach((sep) => { sep.removeAttribute('aria-controls'); sep.setAttribute('aria-label', '調整欄寬') }))
  const handles = await page.evaluate(() => [...document.querySelectorAll('[role="columnheader"] [role="separator"]')]
    .filter((sep) => !sep.closest('[aria-hidden="true"]'))
    .map((sep) => {
      const own = sep.closest('[role="columnheader"]'); const id = sep.getAttribute('aria-controls'); const target = id ? document.getElementById(id) : null
      return { col: own?.getAttribute('data-column-id') ?? null, name: sep.getAttribute('aria-label'), controls: id, targetsOwnHeader: !!target && target === own }
    }))
  const names = handles.map((h) => h.name)
  const r5ok = handles.length >= 2 && new Set(names).size === names.length && handles.every((h) => !!h.controls && h.targetsOwnHeader)
  check('R5 欄寬把手:每顆名稱分得出來、aria-controls 指向自己那一欄的欄頭(WCAG 2.4.6 / APG Window Splitter)', SELFTEST ? !r5ok : r5ok,
    JSON.stringify({ count: handles.length, duplicateNames: names.length - new Set(names).size, bad: handles.filter((h) => !h.controls || !h.targetsOwnHeader).length, sample: handles.slice(0, 3) }))
} catch (error) {
  if (!(error instanceof StoryRenderInstrumentError)) { printNotFound(); throw error }
  // 沒量到 ≠ 沒問題:儀器失效(exit 2),點名 story、列同源 404;不是產品裁決,任何模式下都不算通過
  console.error(`✗ ${error.message}`)
  printNotFound()
  instrumentFail = true
} finally {
  await browser?.close()
  await server.stop()
}
if (instrumentFail) {
  console.error(`\n✗ data-table-pinned-resize:儀器失效 —— 這次什麼都沒量到${SELFTEST ? '(對照組沒有真的跑,不得讀成「如預期紅」)' : ''}`)
  process.exit(2)
}
if (fail) printNotFound()
console.log(fail ? `\n✗ ${fail} 項未通過` : `\n✓ ${SELFTEST ? '對照組:面板寬凍住 / 把手被裁 / 把手線凍成透明 / 把手改回同名無 aria-controls 時 R1 / R2 / R3 / R4 / R5 如預期變紅(儀器有效)' : '釘選欄拖拉欄寬:面板寬即時跟動、放開後一致;把手兩側可點;邊界欄拖拉中把手線變主色;每顆把手名稱分得出來、指向自己那一欄,全通過'}`)
process.exit(fail ? 1 : 0)
