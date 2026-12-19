#!/usr/bin/env node
// @implements packages/design-system/src/components/AgentPanel/agent-panel-fab.spec.md#AgentFab(浮動開關鈕;附屬資產) 「**拖曳(≥ 8px)放開不得開面板,且不得依賴事件時序**」 sha:82c52683a443
// @implements packages/design-system/src/components/AgentPanel/agent-panel-fab.spec.md#AgentFab(浮動開關鈕;附屬資產) 「瀏覽器對同一顆鈕補發的 click 由旗標吞掉,旗標只在**下一次 pointerdown** 才清、不用計時器」 sha:82c52683a443
// @implements packages/design-system/src/components/AgentPanel/agent-panel-fab.spec.md#AgentFab(浮動開關鈕;附屬資產) 「鍵盤合成的 click(detail 0)不吞」 sha:82c52683a443
// @implements-reviewed 2026-12-19: 只改出處標示(BL-269:查無原話的改標 AI 推導、找得到原話的補逐字),agent-panel-fab.spec.md#AgentFab(浮動開關鈕;附屬資產) 規範字沒變,判定不用改;改到的字:「- 動畫:待機=靜止(=標誌 still 態;2026-09-02 user」「我認為 ai agent logo的待機狀態的動畫一律改成靜止」「(登記簿 UD-I09,對話紀錄 b1e3fe19 訊息 908de128),全家族照標誌同一條);」「- **放置與互斥**(2026-09-02 user 拍板;互斥原話(逐字)」「agent panel 跟 fab 不會同時出現」「(對話紀錄 b1e3fe19 第 55233 行),放置原話(逐字)」「第十題，位置的定義我覺得可以」「(第 55337 行)與 2026-09-03」「然後我認為40px按鈕的位置目前就只會有一個，就是原本定義的右下角」「(第 62345 行);2026-09-03 抽成元件):FAB 為 opt-in 浮動入口,固定於舞台右下、內距」「- **遮擋與貼邊**(`AgentFabDock`;演進:2026-09-02 拖到邊 → hover 小鈕 → 拖曳自由座標 → 2026-09-03 user 拍板(下面引號裡是轉述;原話(逐字)」「然後我認為40px按鈕的位置目前就只會有一個，就是原本定義的右下角,且在該位置點擊右鍵時,選單並不會出現回到右下角,我是認為只有貼邊時的y軸才能任意」「,對話紀錄 b1e3fe19 第 62345 行)」「- **右緣帶**(磁吸區;2026-09-03 原記 user 留言拍板幾何。」「留言原文只有一句被 user 自己引回對話:」「“小鈕中心 y 不能大於視窗中心”這句原話,我不確定我是不是寫錯,我的意思是小按鈕其圓心會從視窗中心開始,然後只能再以視窗中心往視窗下方拖動到規範的位置,換言之貼邊區會在下半部吧？」「(對話紀錄 b1e3fe19 第 64005 行)—— 上緣在中線、只能往下拖是 user 說的意思,結尾是問句;寬 36、遲滯 16、下緣算式查無原話,2026-12-19 改標 AI 推導,BL-269):寬 36(= `--field-height-md`;游標離右緣 ≤ 36 即進帶,已在帶內時」「- **帶的樣式**(2026-09-03 原記 user 拍板;最接近的是 user 問句」「是否要把“放開後會被吸住成為小fab的地方”在 fab 被 drag 拖曳的時候用藍色框線框起來？」「樣式跟drag and drop upload 的藍色框線同一種ssot?」「(對話紀錄 b1e3fe19 第 62345 行)與」「此外你認為藍框區域是否要上底色？」「用帶有透明度的藍？」「然後仔細研究到底藍框的右邊要不要有邊框」「(第 64005 行),核准查無 —— 2026-12-19 改標 AI 推導,BL-269;SSOT = `color.spec.md`」「Drop target」「段):消費 DS」「可放下的區域」「配對 ——」
/**
 * AgentFab 拖曳 ≠ 點擊不變條件(2026-09-16,user:「拖拉 agent panel 的 fab 很容易一不小心就開啟 panel,但我明明就只是要移動它而已」)。
 *
 * SSOT:agent-panel-fab.spec.md「AgentFab」段「拖曳(≥ 8px)放開不得開面板,且不得依賴事件時序」。
 * 根因:拖曳放開後瀏覽器對同一顆鈕補發 click;舊版用 setTimeout(0) 清「吞下一個 click」旗標,只要 click 比 pointerup 晚一個 task 送達
 *(遠端隔離 / 輸入代理環境),旗標已清、click 漏過去 → 面板被打開。本機 Chromium 兩者同一 task(0ms),所以真滑鼠重現不了;
 * 這支閘用 DOM 事件直接造出「晚到的 click」。
 *
 * 四個情境(Fab story,1600×800):
 *   P  正對照:真點一下 → 面板必開(否則儀器瞎了)
 *   D  真拖 20px(down / 10 步 move / up)→ 面板不開、鈕已移動
 *   L  晚到的 click:真 down / move 20px,**合成** pointerup(同 pointerId)讓引擎收尾,100ms 後**合成** click(detail 1)→ 必被吞、面板不開;
 *      之後把滑鼠移離鈕再真放開(避免真 click 落在鈕上)
 *   K  拖完立刻鍵盤 Enter → 面板必開(鍵盤合成 click 不吞)
 * 對照組(--selftest):情境 L 在晚到的 click 之前先合成一個 pointerdown(新手勢 = 旗標清掉)→ 面板必開 → 儀器判紅。
 * 開 story(2026-09-25 起):每個情境都由共用的 openStory(lib/launch-browser.mjs)重開 —— Storybook 回報渲染完成、
 * 畫面健康、**入口鈕本身**出現、版面連續靜止 10 個影格(進場動畫也在 getAnimations 裡)才開始操作。
 * 取代舊的 gotoStory + 固定睡 700ms:舊版在 story 開不起來時丟掉 gotoStory 的回傳值,接著 `fabBox()` 等 30 秒後
 * 丟出一個光禿禿的 TimeoutError(實測,story 檔 404 時)。現在開不起來 → INSTRUMENT-FAIL 點名情境與 story、
 * 列同源 404,不是產品裁決,也絕不算通過。
 * 用法:node scripts/gates/browser/agent-fab-drag-click-invariant.mjs [--static=<dir>] [--selftest]
 */
import fs from 'node:fs'; import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { INSTRUMENT_FAIL_MARKER, launchBrowser, openStory, requireFreshStorybookBuild, StoryRenderInstrumentError } from '../../lib/launch-browser.mjs'
const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
const SELFTEST = process.argv.includes('--selftest')
const root = path.resolve(REPO, arg('static', 'storybook-static'))
// 建置存在、且不比被驗的原始碼舊:lib/launch-browser.mjs requireFreshStorybookBuild(全部瀏覽器閘同一份;2026-09-27,待辦總帳 C5)
requireFreshStorybookBuild(root, ['packages/design-system/src/components/AgentPanel/agent-panel-fab.tsx'])
// 從本次獨佔的建置快照供檔(lib/a11y-static-server.mjs),不再讀活的 storybook-static —— 2026-09-24 別的 agent 同時 build-storybook 清空目錄,導致本機誤紅。
const server = await startA11yStaticServer({ rootDirectory: root, defaultFile: 'iframe.html' })
process.once('exit', (code) => { if (code && server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', ')) })
const STORY = 'design-system-components-agentpanel-展示--fab'
const browser = await launchBrowser(); const page = await browser.newPage({ viewport: { width: 1600, height: 800 } })
let failed = 0
/** story 開不起來的情境:儀器失效(沒量到),不是產品裁決;結尾據此紅 */
const instrumentFails = []
const rec = (ok, msg) => { console.log(`${ok ? '✓' : '✗'} ${msg}`); if (!ok) failed++ }
const FAB = 'button[aria-label*="開啟智慧代理"]'
const open = () => page.evaluate(() => { const p = document.querySelector('[role="complementary"]'); return !!p && getComputedStyle(p).display !== 'none' && p.getBoundingClientRect().width > 0 })
const fabBox = async () => { const b = await page.locator(FAB).first().boundingBox(); if (!b) throw new Error('找不到入口鈕'); return b }
// 等入口鈕本身出現、版面靜止再量:固定睡眠只是「已渲染」的代理,慢的 runner 上會變成 fabBox() 丟「找不到入口鈕」
// —— 指控一個不存在的問題(2026-09-20 action-bar 閘在 CI 真的這樣假紅過)。
const fresh = () => openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(STORY)}&viewMode=story`, { waitFor: FAB, settleFrames: 10, notFound: server.notFound })
/** 一個情境 = 重開 story + 操作 + 斷言。story 開不起來 → 記成儀器失效、點名情境,不跑該情境的斷言;其他例外照丟。 */
const scenario = async (name, body) => {
  try {
    await fresh()
  } catch (error) {
    if (!(error instanceof StoryRenderInstrumentError)) throw error
    console.log(`✗ 情境 ${name}:${error.message}`)
    instrumentFails.push({ scenario: name, detail: error.detail })
    return
  }
  await body()
}
const center = (b) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 })
const dragMoves = async (from, dx, dy, steps = 10) => { for (let i = 1; i <= steps; i++) await page.mouse.move(from.x + dx * i / steps, from.y + dy * i / steps) }

// P 正對照
await scenario('P', async () => { const c = center(await fabBox()); await page.mouse.click(c.x, c.y)
  await page.waitForTimeout(600) // 點擊之後:等面板開啟的過渡跑完再判(入口鈕早已在畫面上)
  rec(await open(), 'P 正對照:真點一下 → 面板開') })
// D 真拖 20px
await scenario('D', async () => { const b0 = await fabBox(); const c = center(b0); await page.mouse.move(c.x, c.y); await page.mouse.down(); await dragMoves(c, -20, -20); await page.mouse.up()
  await page.waitForTimeout(600) // 放開之後的觀測窗:面板若會被誤開,這段時間內一定已經開了(證明「沒開」只能看一段時間)
  const b1 = await fabBox().catch(() => null); const moved = b1 ? Math.hypot(b1.x - b0.x, b1.y - b0.y) : NaN
  rec(!(await open()), `D 真拖 20px 放開 → 面板不開(鈕位移 ${Number.isFinite(moved) ? Math.round(moved) : '?'}px;帶外放開會飛回家 = 0 也正常)`) })
// L 晚到的 click(根因路徑)
await scenario('L', async () => {
  const c = center(await fabBox()); await page.mouse.move(c.x, c.y); await page.mouse.down(); await dragMoves(c, -20, -20)
  const r = await page.evaluate(async ({ sel, sabotage, x, y }) => {
    const btn = document.querySelector(sel)
    const ev = (type, init) => btn.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, clientX: x, clientY: y, button: 0, buttons: 0, ...init }))
    // 合成 pointerup(同 pointerId 1 = Playwright 滑鼠):引擎收尾、旗標上膛;瀏覽器不會因此補發 click
    ev('pointerup', {})
    await new Promise((res) => setTimeout(res, 100))
    if (sabotage) ev('pointerdown', { buttons: 1 }) // 對照組:新手勢開始 = 旗標清掉 → 晚到的 click 會漏過去
    btn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, detail: 1, clientX: x, clientY: y, button: 0 }))
    await new Promise((res) => setTimeout(res, 300))
    const p = document.querySelector('[role="complementary"]')
    return { opened: !!p && getComputedStyle(p).display !== 'none' && p.getBoundingClientRect().width > 0 }
  }, { sel: FAB, sabotage: SELFTEST, x: c.x - 20, y: c.y - 20 })
  // 收尾:把真滑鼠移離鈕再放開,真 click 不落在鈕上
  await page.mouse.move(40, 40); await page.mouse.up()
  await page.waitForTimeout(300) // 真放開之後讓拖曳收尾(飛回 / 放置動畫)跑完,再換下一個情境
  if (SELFTEST) rec(r.opened, `selftest 對照組:晚到的 click 之前先合成 pointerdown(旗標清掉)→ 面板必開(儀器會紅)| opened=${r.opened}`)
  else rec(!r.opened, `L 拖 20px、pointerup 後 100ms 才到的 click → 被吞、面板不開(舊版 setTimeout(0) 在此漏)| opened=${r.opened}`)
})
// Z 0 個 pointermove、放開在 80px 外(輸入代理把中途事件丟掉的形狀;舊版把它當點擊 → 開面板)
if (!SELFTEST) await scenario('Z', async () => {
  const c = center(await fabBox())
  const r = await page.evaluate(async ({ sel, x0, y0 }) => {
    const btn = document.querySelector(sel)
    const ev = (type, x, y, init) => btn.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 7, pointerType: 'mouse', isPrimary: true, clientX: x, clientY: y, button: 0, ...init }))
    ev('pointerdown', x0, y0, { buttons: 1 })
    await new Promise((res) => setTimeout(res, 50))
    ev('pointerup', x0 - 80, y0 - 80, { buttons: 0 }) // 沒有任何 pointermove
    await new Promise((res) => setTimeout(res, 30))
    btn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, detail: 1, clientX: x0 - 80, clientY: y0 - 80, button: 0 })) // 瀏覽器補發的 click(pointer capture 指回鈕上)
    await new Promise((res) => setTimeout(res, 400))
    const p = document.querySelector('[role="complementary"]')
    return { opened: !!p && getComputedStyle(p).display !== 'none' && p.getBoundingClientRect().width > 0 }
  }, { sel: FAB, x0: c.x, y0: c.y })
  rec(!r.opened, `Z 0 個 pointermove、放開在 80px 外 + 補發 click → 判成拖曳、面板不開 | opened=${r.opened}`) })
// K 拖完鍵盤 Enter
if (!SELFTEST) await scenario('K', async () => { const c = center(await fabBox()); await page.mouse.move(c.x, c.y); await page.mouse.down(); await dragMoves(c, -20, -20); await page.mouse.up()
  await page.waitForTimeout(400) // 拖曳放開後的收尾動畫跑完,再按 Enter
  await page.locator(FAB).first().focus(); await page.keyboard.press('Enter')
  await page.waitForTimeout(600) // 按下之後:等面板開啟的過渡跑完再判
  rec(await open(), 'K 拖完立刻鍵盤 Enter → 面板開(鍵盤合成 click detail 0 不吞)') })
await browser.close(); await server.stop()
if (instrumentFails.length) {
  console.log(`✗ ${INSTRUMENT_FAIL_MARKER}:${instrumentFails.length} 個情境沒量到 —— 不是產品裁決,但這次不能宣稱拖曳 ≠ 點擊${SELFTEST ? ',也不能宣稱對照組紅得對' : ''}:`)
  for (const f of instrumentFails) console.log(`  · 情境 ${f.scenario}:${f.detail}`)
}
const red = failed > 0 || instrumentFails.length > 0
console.log(red ? `✗ agent-fab-drag-click ${failed} 條失敗、${instrumentFails.length} 個情境沒量到` : (SELFTEST ? '✓ selftest:對照組讓儀器紅,量具有效' : '✅ agent-fab-drag-click PASS(拖曳 ≠ 點擊,且不依賴事件時序)'))
process.exit(red ? 1 : 0)
