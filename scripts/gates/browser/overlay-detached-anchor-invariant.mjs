#!/usr/bin/env node
/**
 * 浮層錨點失去版面時不得畫在視窗左上角(2026-09-16,user：「關閉那顆按鈕的 tooltip 會跑去視窗左上角閃動一下」)。
 *
 * SSOT：`tokens/elevation/overlay-geometry.ts` 的 `OVERLAY_HIDE_WHEN_DETACHED`
 *(Tooltip / Popover / HoverCard / DropdownMenu 四個 portal 浮層的 default)。
 * 根因(修前)：錨點被 `display:none` 祖先藏起來後量出來是 0×0,Radix 仍拿它算位置 → `(0, OVERLAY_SIDE_OFFSET)`;
 *   浮層若正在播關閉動畫,使用者就看到它在左上角閃一下;若沒被關過(宿主程式關面板),它會停在那裡不走。
 *
 * 量法(M32,量畫面不量屬性)：逐幀讀 popper 外殼的 rect 與 computed visibility/opacity,
 *   只要有**看得見**的浮層落在視窗左上角(x < 40 且 y < 40)就判紅;附記 transform 與該幀時間。
 * 情境(AgentPanel 是真實案發現場:關閉面板 = 把面板藏起來,tooltip portal 在外面)：
 *   A 指標停在關閉鈕上 → 點擊關閉(user 的原始操作)
 *   B 指標停在關閉鈕上 → 由程式關閉面板(路由 / 快捷鍵;修前會留下不會消失的殭屍 tooltip)
 * 對照組(--selftest)：注入一個 `[data-radix-popper-content-wrapper]` 假浮層在 (0,8) 並可見,偵測器必須判紅。
 * 開 story(2026-09-25 起):共用的 openStory(lib/launch-browser.mjs)—— Storybook 回報渲染完成、畫面健康、
 * **關閉鈕本身**出現、版面連續靜止 10 個影格才操作。取代舊的 gotoStory + 固定睡 900ms:舊版在 story 開不起來時
 * 丟掉 gotoStory 的回傳值,接著 hoverClose() 等 30 秒後丟出光禿禿的 TimeoutError(實測,story 檔 404 時)。
 * 現在開不起來 → INSTRUMENT-FAIL 點名情境與 story、列同源 404,不是產品裁決,也絕不算通過。
 * tooltip 開好了沒也改等訊號本身(浮層掛上且已定位),等不到就判「前提不成立」—— A / B 在 tooltip 沒開時會空轉成綠。
 * 用法：node scripts/gates/browser/overlay-detached-anchor-invariant.mjs [--static=<dir>] [--selftest]
 * @implements packages/design-system/src/components/Tooltip/tooltip.spec.md#邊界狀態 「觸發點被藏起來(`display:none` 祖先 / keep-mounted 收起 / 隱藏的 docs 分頁 / 虛擬捲動回收)或卸載時,**浮層不得被畫出來**」 sha:dfb975578eb7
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
requireFreshStorybookBuild(root, ['packages/design-system/src/components/Tooltip/tooltip.tsx'])
// 從本次獨佔的建置快照供檔(lib/a11y-static-server.mjs),不再讀活的 storybook-static —— 2026-09-24 別的 agent 同時 build-storybook 清空目錄,導致本機誤紅。
const server = await startA11yStaticServer({ rootDirectory: root, defaultFile: 'iframe.html' })
// 失敗(非零結束或拋錯)一律附上同源 404 帳本:「儀器沒拿到檔」不得被讀成「浮層畫錯位置」
process.on('exit', (code) => { if (code && server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', ')) })
const STORY = 'design-system-components-agentpanel-展示--task-assistant'
const CLOSE = 'button[aria-label="關閉面板"]'

/** 逐幀找「看得見又落在左上角」的浮層。回傳全部幀與違規幀。 */
const SAMPLER = (ms) => new Promise((done) => {
  const frames = []; const t0 = performance.now()
  const tick = () => {
    const wrappers = [...document.querySelectorAll('[data-radix-popper-content-wrapper]')]
    const seen = wrappers.map((w) => {
      const cs = getComputedStyle(w)
      const inner = w.querySelector('[role="tooltip"],[data-radix-popper-content-wrapper] > *') || w
      const ics = getComputedStyle(inner)
      const r = (inner === w ? w : inner).getBoundingClientRect()
      // 看不看得到量內容自己的 computed visibility(visibility 會繼承,外殼藏了內容就是 hidden;DS 在內容上蓋回 visible 時以內容為準 ——
      // lib/overlay-anchor-visibility.ts data-anchor-shown,2026-12-07)。外殼的值另記在 wrapperVisibility,只供診斷。
      const visible = ics.visibility !== 'hidden' && parseFloat(ics.opacity || '1') > 0.01 && r.width > 0 && r.height > 0
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), visible, transform: w.style.transform || getComputedStyle(w).transform, wrapperVisibility: cs.visibility }
    })
    frames.push({ t: Math.round(performance.now() - t0), seen })
    if (performance.now() - t0 < ms) requestAnimationFrame(tick)
    else done(frames)
  }
  requestAnimationFrame(tick)
})
const topLeftHits = (frames) => frames.flatMap((f) => f.seen.filter((s) => s.visible && s.x < 40 && s.y < 40).map((s) => ({ t: f.t, ...s })))

const browser = await launchBrowser(); const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
let failed = 0
/** story 開不起來的情境:儀器失效(沒量到),不是產品裁決;結尾據此紅 */
const instrumentFails = []
const rec = (ok, msg) => { console.log(`${ok ? '✓' : '✗'} ${msg}`); if (!ok) failed++ }
/**
 * 開 story:等關閉鈕本身出現、版面靜止(理由同 agent-fab:固定睡眠會讓 hoverClose() 丟「找不到關閉鈕」)。
 * 回 true = 開好了;false = 開不起來(已記成儀器失效並點名情境),呼叫端跳過該情境的斷言。其他例外照丟。
 */
const fresh = async (scenario) => {
  try {
    await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(STORY)}&viewMode=story`, { waitFor: CLOSE, settleFrames: 10, notFound: server.notFound })
    return true
  } catch (error) {
    if (!(error instanceof StoryRenderInstrumentError)) throw error
    console.log(`✗ 情境 ${scenario}:${error.message}`)
    instrumentFails.push({ scenario, detail: error.detail })
    return false
  }
}
/** 指標移到關閉鈕上,等 tooltip 真的開好。回 true = 開好了;false = 10 秒內沒開(前提不成立,由呼叫端判紅)。 */
const hoverClose = async () => {
  const b = await page.locator(CLOSE).first().boundingBox()
  if (!b) throw new Error('找不到關閉鈕')
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
  // 等訊號本身而不是固定睡 900ms:開啟延遲(motion token 500ms)過後浮層才掛上,Radix 定位完成前外殼停在
  // `translate(0, -200%)` 暫存位置 —— 離開它 = 已定位。慢的機器只是等久一點。
  const shown = await page.waitForFunction(() => {
    const w = document.querySelector('[data-radix-popper-content-wrapper]')
    return !!w && !String(w.style.transform).includes('-200%')
  }, null, { timeout: 10_000 }).then(() => true, () => false)
  if (shown) await page.waitForTimeout(300) // 浮層已定位:讓開啟動畫(淡入 / 縮放)跑完,再開始操作
  return shown
}

if (SELFTEST) {
  if (!(await fresh('對照組'))) {
    await browser.close(); await server.stop()
    console.log(`✗ ${INSTRUMENT_FAIL_MARKER}:對照組的 story 沒開起來 —— 沒量到不得讀成「偵測器會紅」`)
    process.exit(1)
  }
  const frames = await page.evaluate(async (ms) => {
    const wrap = document.createElement('div')
    wrap.setAttribute('data-radix-popper-content-wrapper', '')
    wrap.style.cssText = 'position:fixed;left:0;top:0;transform:translate(0px, 8px);z-index:9999'
    const tip = document.createElement('div')
    tip.setAttribute('role', 'tooltip'); tip.textContent = '關閉面板'
    tip.style.cssText = 'padding:8px 12px;background:#333;color:#fff'
    wrap.appendChild(tip); document.body.appendChild(wrap)
    await new Promise((r) => setTimeout(r, 120))
    return 'injected'
  }, 300)
  const sampled = await page.evaluate(SAMPLER, 400)
  const hits = topLeftHits(sampled)
  rec(hits.length > 0, `對照組：注入一個可見的 (0,8) 假浮層 → 偵測器必須判紅 | 命中 ${hits.length} 幀,首見 ${JSON.stringify(hits[0] ?? null)}`)
  await browser.close(); await server.stop()
  const ok = failed === 0
  console.log(ok ? '✓ selftest：偵測器會紅,量具有效' : '✗ selftest：注入了左上角浮層卻沒判紅 —— 量具無效')
  process.exit(ok ? 0 : 1)
}

// 前提：tooltip 真的會開(否則整支閘空轉)
if (await fresh('前提 + A')) {
  const shownA = await hoverClose()
  const opened = await page.evaluate(() => {
    const w = document.querySelector('[data-radix-popper-content-wrapper]')
    if (!w) return null
    const r = w.getBoundingClientRect()
    return { x: Math.round(r.x), y: Math.round(r.y), transform: w.style.transform }
  })
  rec(shownA && !!opened && opened.x > 40, `前提：指標停在關閉鈕上時 tooltip 開在鈕旁(非左上角)| ${shownA ? JSON.stringify(opened) : '10 秒內 tooltip 沒開(沒掛上或沒定位)'}`)

  // A：指標停在鈕上 → 點擊關閉(user 的原始操作)
  {
    const sampling = page.evaluate(SAMPLER, 1200)
    await page.mouse.down(); await page.mouse.up()
    const frames = await sampling
    const hits = topLeftHits(frames)
    rec(hits.length === 0, `A 點關閉鈕後 1.2 秒內,沒有任何一幀出現看得見的左上角浮層 | 取樣 ${frames.length} 幀${hits.length ? `,違規首見 t=${hits[0].t}ms ${hits[0].transform}` : ''}`)
  }
}

// B：指標停在鈕上 → 由程式關閉面板(修前會留下不會消失的殭屍 tooltip)
if (await fresh('B')) {
  // B 自己的前提:tooltip 沒開就關面板,量不到任何東西卻會是綠的(舊版沒驗這一步)
  rec(await hoverClose(), 'B 前提：指標停在關閉鈕上 → tooltip 已開(否則 B 是空轉)')
  const sampling = page.evaluate(SAMPLER, 1500)
  await page.evaluate(() => {
    const btn = document.querySelector('button[aria-label="關閉面板"]')
    btn?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, detail: 0 }))
  })
  const frames = await sampling
  const hits = topLeftHits(frames)
  const last = frames.at(-1)?.seen ?? []
  rec(hits.length === 0, `B 程式關閉面板(指標仍停在鈕上)→ 沒有左上角浮層 | 取樣 ${frames.length} 幀${hits.length ? `,違規首見 t=${hits[0].t}ms ${hits[0].transform}` : ''}`)
  rec(!last.some((s) => s.visible && s.x < 40 && s.y < 40), `B 1.5 秒後也沒有殭屍浮層停在左上角 | 末幀 ${JSON.stringify(last)}`)
}

await browser.close(); await server.stop()
if (instrumentFails.length) {
  console.log(`✗ ${INSTRUMENT_FAIL_MARKER}:${instrumentFails.length} 個情境沒量到 —— 不是產品裁決,但這次不能宣稱浮層不畫在左上角:`)
  for (const f of instrumentFails) console.log(`  · 情境 ${f.scenario}:${f.detail}`)
}
const red = failed > 0 || instrumentFails.length > 0
console.log(red ? `✗ overlay-detached-anchor ${failed} 條失敗、${instrumentFails.length} 個情境沒量到(SSOT：tokens/elevation/overlay-geometry.ts OVERLAY_HIDE_WHEN_DETACHED)` : '✅ overlay-detached-anchor PASS(錨點被藏起來時浮層不畫在左上角)')
process.exit(red ? 1 : 0)
