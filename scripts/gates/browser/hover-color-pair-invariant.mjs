#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/Switch/switch.spec.md#結構 「**thumb 外圈恆等於 track —— 用幾何保證,不用「調成同色」保證」
 * 「靜止時同色的一對顏色,hover 之後必須還是同色」全 DS 掃描(2026-09-11)
 *
 * user 截圖回報:Switch hover 時白色圓浮出一圈灰邊。根因(switch.tsx `SwitchPrimitives.Thumb` 的 className 修前)——
 * `2ac80297:packages/design-system/src/components/Switch/switch.spec.md:100` 逐字要求 OFF thumb 邊框「neutral-5,**與 OFF track 同色**」,
 * 而 2026-07-06 給 track 加了 hover 升階(現行 `Switch/switch-track.tsx` 的 `data-[state=…]:hover:bg-…-hover` 兩條)卻**沒給 thumb 邊框對應的 hover**
 * → 實測 hover 下 track `oklch(0 0 0 / 0.25)`、thumb 邊框仍 `oklch(0 0 0 / 0.15)`,
 * 那圈本來刻意「看不見」的邊就浮出來了。
 *
 * **這是一整類 bug,不是單一元件的筆誤**:只要「子元素的邊框色刻意等於父元素的底色」,
 * 而父元素的底色有 hover 變化、邊框沒有,那圈邊就會在 hover 時現形。所以寫成全 DS 掃描。
 *
 * 判準(只抓「本來同色、hover 後不同色」,不碰本來就不同色的設計):
 *   對每個候選 root(帶 `role=switch|checkbox|radio` 或 `data-state` 的互動元素):
 *     rest:  parentBg == childBorder ?
 *     hover: parentBg == childBorder ?
 *   rest 相等 **且** hover 不等 → 違規(那圈邊在 hover 時現形)
 *
 * 對照組(`--selftest`):注入 CSS 讓某個 thumb 的邊框在 hover 時固定住 → 必須抓到。
 *
 * 使用者的指標到不了的配對不量(確定性略過、有記數):pointer-events:none(會繼承),以及中心那一點的命中堆疊裡開著的 modal 遮罩
 * 排在它前面(2026-12-19,BL-649)。BL-481(37180ed14)之後一般 modal 擋外部指標的改由遮罩本身(`data-modal-mask`;遮罩連同自己的殼掛在 body 底下時
 * base.css 讓 body 保持可點),遮罩底下的元件計算值是 pointer-events:auto,只看 pointer-events 的舊判準就會去 hover 被遮罩擋住的配對。
 * 實測(0.1.0-beta.168,bb4371e96 建置、--selftest 注入):Switch 狀態行為那一則蓋一層同形的遮罩 → 舊碼 2 組 hover 逾時 3000ms、
 * INSTRUMENT-FAIL(誤紅);改成量命中堆疊(document.elementsFromPoint):遮罩排在配對前面(配對不在堆疊裡也算)= 指標到不了,
 * 與 layer-order-invariant.mjs 的 stackAt(a0083f176 之後 C3 量遮罩底下的觸發鈕)同一種量法 —— 不只看最上面那一個:modal 本體
 * (對話框 / Sheet / FileViewer 的面板)畫在遮罩上面,背景配對中心在本體底下時最上面是本體、不是遮罩。真的 Dialog 開著時
 * (ListBody 按「通知設定」)對話框裡的開關排在遮罩前面,照量。`--selftest` 另跑遮罩四面:遮罩吃指標 → 記成被遮罩蓋住、不記儀器失效;
 * 遮罩吃指標、配對在折線以下 → 先捲再量,一樣記成被遮罩蓋住;遮罩上面再蓋一層吃指標的本體 → 一樣記成被遮罩蓋住;
 * 遮罩不吃指標 → 照樣 hover、照樣抓到違規(只看「頁面上有沒有遮罩」的代理會紅在最後一面;拿掉遮罩判斷會紅在前三面;
 * 拿掉「先捲」會紅在第二面;只看最上面那一個會紅在第三面)。
 *
 * 開 story(2026-09-25 起)走 lib/launch-browser.mjs 的 openStory(全部瀏覽器閘共用的唯一實作):Storybook 回報渲染完成(含 play)
 * + render-health + 版面連續靜止 N 個影格才量。原本是 `goto(...).catch(() => {})` + 等根節點有子元素(.catch 吞掉)+ 固定睡 120ms,
 * 量不到就回空陣列 → `continue` —— 開不起來的 story 被算進「掃了 N 支」、而且沒有任何配對,於是**靜默地綠**(M37:沒量到 ≠ 沒有配對)。
 * 實測:把 Switch 設計規格的 chunk 刪掉,舊版照樣印「掃了 164 支 story … ✓」exit 0。
 * 現在:開不起來 / 量測腳本丟例外 / 配對的 hover 做不下去 → 記為**儀器失效**,掃完後點名每一支 story 並附同源 404 帳本,exit 1
 * (不是產品裁決;不用 exit 2 —— lib/gate-selftest-meta.mjs 在 2026-09-25 修正前把 2 讀成「缺前置 → 略過」)。
 * 一支都沒量到(目標清單是空的:story 改名、index 格式變了、--limit 對不到)→ 同樣是 INSTRUMENT-FAIL exit 1。
 * 修前這條路印「掃了 0 支 story … ✓ DS 內已無…」exit 0(2026-09-25 實測:建置複本的 index.json 拿掉三種設計規格 story 就重現)——
 * 「0 組配對 = 期望狀態」只在**真的掃過**時成立,掃了 0 支的 0 組是沒觀察到,不是沒發生(M37)。
 *
 *   node scripts/gates/browser/hover-color-pair-invariant.mjs [--build=<dir>] [--selftest] [--limit=<n>]
 */
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { INSTRUMENT_FAIL_MARKER, launchBrowser, openStory, StoryRenderInstrumentError, requireStorybookBuild, installPendingTimerLedger, untilSettled } from '../../lib/launch-browser.mjs'
import { readServedStorybookIndex, startA11yStaticServer } from '../../lib/a11y-static-server.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
const BUILD = arg('build', join(REPO, 'storybook-static'))
const SELFTEST = process.argv.includes('--selftest')
const LIMIT = Number(arg('limit', '0'))

// 沒有建置 → MISSING-BUILD exit 2(缺前置;lib/launch-browser.mjs 的共用標記與退出碼)。原本直接 ENOENT 崩掉(2026-09-25,待辦總帳 C5)
requireStorybookBuild(join(BUILD, 'index.json'))
// story 清單讀**正在服務的那一份**建置(快照),不讀活目錄 —— 清單與頁面必須出自同一份建置
//(2026-09-25,待辦總帳 C5;lib/a11y-static-server.mjs 的 readServedStorybookIndex)
const server = await startA11yStaticServer({ rootDirectory: BUILD, defaultFile: 'iframe.html' })
const index = readServedStorybookIndex(server)
// 掃「設計規格」層的 state-behavior / overview / size-matrix —— 互動狀態都在這幾支,
// 而且是每個元件都有的固定三支(story-rules 的三層定位),不會因為某個元件少寫展示 story 就漏掉。
const STORIES = Object.entries(index.entries)
  .filter(([id, e]) => e.type === 'story' && /--(state-behavior|overview|size-matrix)$/.test(id))
  .map(([id]) => id)
// 對照組只跑**真的有配對**的 story(switch / checkbox / radio)——
// 2026-09-11 踩過:第一版對照組跑在沒有任何配對的 60 支上,回報「沒抓到違規」,
// 那不是儀器失效而是**什麼都沒驗**。對照組必須跑在「注入破壞後一定會紅」的目標上。
const targets = SELFTEST
  ? STORIES.filter((id) => /(switch|checkbox|radio)/i.test(id))
  : LIMIT ? STORIES.slice(0, LIMIT) : STORIES

// 每個 root 回**恰好一筆**,而且 root 選擇器必須跟下方 locator 完全一致 ——
// 否則 `rest[i]` 與 `roots[i]` 指的不是同一個東西。2026-09-11 修:舊版把「所有有邊框的子元素」
// 攤平成一維再用 root 的索引去取,一個 root 貢獻 0 或多筆時整個對不齊,綠燈與紅燈都不可信。
const ROOT_SELECTOR = '[role="switch"],[role="checkbox"],[role="radio"]'
const PROBE = `(() => {
  const norm = (c) => (c || '').replace(/\\s+/g, '')
  return [...document.querySelectorAll('${ROOT_SELECTOR}')].map((root) => {
    const rs = getComputedStyle(root)
    const bg = norm(rs.backgroundColor)
    const child = [...root.querySelectorAll('*')].find((c) => parseFloat(getComputedStyle(c).borderTopWidth) >= 0.5)
    return { state: root.getAttribute('data-state') || root.getAttribute('role'),
             parentBg: bg && bg !== 'rgba(0,0,0,0)' ? bg : null,
             childBorder: child ? norm(getComputedStyle(child).borderTopColor) : null,
             // pointer-events 會繼承:none = 使用者的指標也碰不到它,:hover 永遠不會成立(例:state-behavior 的靜態示意框)
             pointerEvents: rs.pointerEvents }
  })
})()`

// 遮罩的標記 = packages/design-system/src/lib/overlay-modal-mask.ts MODAL_MASK_ATTR(base.css 與 layer-order / layout-body-edges 兩支閘認的同一個)
const MODAL_MASK = '[data-modal-mask]'
// BL-649:這個配對使用者的指標碰不碰得到 —— 直接量「它中心那一點的命中堆疊」(document.elementsFromPoint:只列吃得到指標的元素,上面的排前面)。
// BL-481(37180ed14)之後一般 modal 擋外部指標的改成遮罩本身(遮罩連同自己的殼掛在 body 底下時 base.css 讓 body 保持可點),遮罩底下的元件
// 計算值是 pointer-events:auto,舊判準「pointer-events 是 none 就跳過」不再成立 → 照樣去 hover、被遮罩擋下、記成儀器失效(實測見檔頭)。
// 照 layer-order-invariant.mjs stackAt 的量法(a0083f176 之後 C3 量遮罩底下的觸發鈕):遮罩(或它的後代)排在配對前面,或配對不在堆疊裡
// 而堆疊裡有遮罩 = 使用者 hover 不到,確定性略過(有記數)。不只看最上面那一個:modal 本體畫在遮罩上面,背景配對中心在本體底下時
// 最上面是本體,只看最上面就會照樣去 hover、逾時記成儀器失效。配對自己(或它的後代)排在任何遮罩前面,或堆疊裡沒有遮罩
// → 照舊 hover(做不下去照舊記儀器失效)。中心不在視窗內 → 先捲到視窗中間再量
//(Playwright hover 本來也會先捲;不先捲的話,開著 modal 時折線以下的配對會被讀成「不在視窗內」、照樣去 hover、被遮罩擋下)。
function hitAtCenter(el, maskSelector) {
  const center = () => {
    const box = el.getBoundingClientRect()
    const x = box.left + box.width / 2, y = box.top + box.height / 2
    return x >= 0 && y >= 0 && x < innerWidth && y < innerHeight ? { x, y } : null
  }
  let point = center(), scrolled = false
  if (!point) { el.scrollIntoView({ block: 'center', inline: 'center' }); scrolled = true; point = center() }
  if (!point) return { top: 'offscreen', scrolled }
  const stack = document.elementsFromPoint(point.x, point.y)
  const isSelf = (node) => node === el || el.contains(node)
  const self = stack.findIndex(isSelf)
  // 配對自己與它的後代不算遮罩(配對若畫在遮罩裡面,遮罩是它的祖先,排在它後面)
  const mask = stack.findIndex((node) => !isSelf(node) && node.closest(maskSelector))
  const top = mask >= 0 && (self < 0 || mask < self) ? 'mask' : self === 0 ? 'self' : stack.length ? 'other' : 'none'
  return { top, scrolled }
}
// 對照組用:在頁面上蓋一層開著的一般 modal 的遮罩(與 Dialog / Sheet / FileViewer 開著時同形:Radix 把 body 行內寫成 pointer-events:none、
// 遮罩帶 data-modal-mask、連同自己的殼掛在 body 底下,lib/overlay-portal.tsx)。mode = 'blocks'(遮罩吃指標)/ 'covered'(遮罩吃指標,上面再蓋一層吃指標、蓋滿視窗的
// modal 本體 —— 背景配對中心在本體底下,最上面是本體不是遮罩)/ 'passes'(遮罩不吃指標 = 拿掉「遮罩擋指標」這件事)
function maskPage(mode) {
  document.body.style.pointerEvents = 'none'
  const shell = document.createElement('div')
  shell.style.display = 'contents'
  shell.setAttribute('data-overlay-host', '')
  document.body.appendChild(shell)
  const mask = document.createElement('div')
  mask.setAttribute('data-modal-mask', '')
  mask.className = 'fixed inset-0 z-50 bg-overlay'
  if (mode === 'passes') mask.style.setProperty('pointer-events', 'none', 'important')
  shell.appendChild(mask)
  if (mode === 'covered') {
    const content = document.createElement('div')
    content.setAttribute('role', 'dialog')
    content.style.cssText = 'position:fixed;inset:0;z-index:60;pointer-events:auto'
    shell.appendChild(content)
  }
}

const browser = await launchBrowser()
// 沒量到的 story(儀器失效):開不起來、量測腳本丟例外、配對的 hover 做不下去 —— 掃完一起點名,不當成「沒有配對」
const firstLine = (error) => String(error?.message ?? error).split('\n')[0]
const tally = () => ({ scanned: 0, pairs: 0, unhoverable: 0, masked: 0, maskedBelowFold: 0, violations: [], broken: [] })
const main = tally()
const maskControls = []
/** 量一則 story,結果累加進 acc。mask = null(正常)/ 'blocks' / 'covered' / 'passes'(對照組,見 maskPage);belowFold = 範例前面墊一個視窗高,配對一定在折線以下 */
async function measureStory(page, id, acc, mask = null, belowFold = false) {
  try {
    // 渲染完成(含 play)+ render-health + 版面靜止才量;取代 `load` + 等根節點有子元素 + 固定睡 120ms(兩處 .catch 吞掉)
    await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`, {
      settleFrames: 10, notFound: server.notFound, navigationTimeoutMs: 60_000,
    })
  } catch (error) {
    if (!(error instanceof StoryRenderInstrumentError)) throw error
    acc.broken.push({ story: id, detail: error.detail })
    return
  }
  try {
    // 注入必須打到**真的有邊框的那個後代**。舊版寫 `> *`(直接子代)只打到一個 border-width: 0px 的
    // 外層 wrapper,會被下方 `>= 0.5px` 過濾掉 —— 2026-09-11 Switch 改成透明外圈、DS 內真配對歸零後
    // 才暴露出來(在那之前是真配對在扛,注入的瑕疵被掩蓋)。用後代選擇器 + 同時蓋掉 background-clip,
    // 原樣重放「子邊框刻意等於父底色」這個反模式。
    if (SELFTEST) await page.addStyleTag({ content: '[role="switch"] *{border-color:oklch(0 0 0 / 0.15) !important;background-clip:border-box !important}' })
    if (belowFold) await page.evaluate(() => { const spacer = document.createElement('div'); spacer.style.height = '100vh'; document.body.prepend(spacer) })
    if (mask) await page.evaluate(maskPage, mask)
    // 注入後**必須等過渡走完**才量:`transition-colors` 的 transition-property 含 border-color,
    // 注入完立刻讀 computed 會拿到動畫中間值(實測 oklab(0 0 0 / 0.026),既不是注入值也不是原值),
    // 於是對照組永遠造不出「靜止同色」的配對、看起來像儀器失效。這是 M32 記過的同一個陷阱。
    // (這裡等的是注入之後的顏色過渡,元素早已渲染完成,不是「已渲染」的代理。)
    if (SELFTEST) await untilSettled(page)
    acc.scanned++
    const rest = await page.evaluate(PROBE)
    if (!rest.length) return // story 已渲染完成、真的沒有 switch / checkbox / radio → 不是這條不變式的對象
    // 逐一 hover 每個 root,量同一個 (parentBg, childBorder) 對
    const roots = await page.locator(ROOT_SELECTOR).all()
    for (let i = 0; i < roots.length; i++) {
      const before = rest[i]
      if (!before || !before.parentBg || !before.childBorder) continue // 無底色或無邊框子元素 → 不是這條不變式的對象
      if (before.parentBg !== before.childBorder) continue // 本來就不同色 → 不是這條不變式的對象
      // 確定性的略過(有記數、會印出):pointer-events:none 的元素沒有 hover 狀態可言,使用者也 hover 不到 ——
      // 不是「沒量到」。原本它被算成一組配對,hover 逾時被 .catch 吞掉後量到的是靜止態,於是被讀成「hover 後仍同色」。
      if (before.pointerEvents === 'none') { acc.unhoverable++; continue }
      // 同一類的確定性略過(BL-649):中心那一點的命中堆疊裡開著的 modal 遮罩排在它前面 → 使用者的指標到不了它,沒有 hover 狀態可量
      const hit = await roots[i].evaluate(hitAtCenter, MODAL_MASK)
      if (hit.top === 'mask') { acc.masked++; if (hit.scrolled) acc.maskedBelowFold++; continue }
      acc.pairs++
      // hover 做不下去 = 沒看到 hover 狀態,不能讀成「hover 後仍同色」(原本 .catch(() => {}) 之後照量,等於量靜止態)
      const hovered = await roots[i].hover({ timeout: 3000 }).then(() => null, (error) => error)
      if (hovered) { acc.broken.push({ story: id, detail: `第 ${i} 個 ${ROOT_SELECTOR} 的配對 hover 做不下去:${firstLine(hovered)}` }); continue }
      await untilSettled(page) // 同上:等 transition-colors 走完再量 hover 後的值(互動之後的過渡,不是「已渲染」的代理)
      const after = (await page.evaluate(PROBE))[i]
      if (!after) { acc.broken.push({ story: id, detail: `hover 後找不到第 ${i} 個 ${ROOT_SELECTOR}` }); continue }
      if (after.parentBg !== after.childBorder) {
        acc.violations.push({ story: id, index: i, state: after.state, rest: before.parentBg, hoverBg: after.parentBg, hoverBorder: after.childBorder })
      }
    }
  } catch (error) {
    // 量測腳本本身丟例外(頁面崩潰、context 被導覽掉)= 這支沒量到,不是「沒有配對」
    acc.broken.push({ story: id, detail: `量測中斷:${firstLine(error)}` })
  }
}
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await installPendingTimerLedger(page, { currentDocument: true })
  for (const id of targets) await measureStory(page, id, main)
  // 遮罩對照組(BL-649,只在 --selftest):注入後一定有配對的那一則(Switch 狀態行為)上蓋一層開著的 modal 遮罩。
  // 四面:遮罩吃指標 → 被蓋住的配對記成「被遮罩蓋住」、不 hover、不記儀器失效;同一面把配對推到折線以下(範例前面墊一個視窗高,
  // 要先捲才量得到命中堆疊;2026-12-24 前靠 360 高的視窗,範例頁一縮短就不用捲、這一面不成立)→ 一樣記成被遮罩蓋住;遮罩上面再蓋一層吃指標的本體(最上面是本體、遮罩排第二)→ 一樣記成被遮罩蓋住;
  // 遮罩不吃指標 → 照樣 hover、照樣抓到違規。
  // 拿掉遮罩判斷(= 回到只看 pointer-events)→ 前三面變成 hover 逾時、記儀器失效 → 紅;拿掉「先捲」→ 第二面紅;
  // 只看最上面那一個(elementFromPoint)→ 第三面紅;改成「頁面上有遮罩就略過」的代理 → 第四面紅。
  if (SELFTEST) {
    const id = targets.find((story) => /switch-[^-]*--state-behavior$/.test(story))
    if (!id) maskControls.push({ ok: false, line: '遮罩對照組:目標清單裡找不到 Switch 的 state-behavior —— 對照組沒有對象(儀器失效)' })
    else {
      const runs = [
        { mask: 'blocks', want: (a) => a.masked > 0 && a.pairs === 0 && a.broken.length === 0 && a.violations.length === 0,
          what: `遮罩對照組(遮罩吃指標):${id} 被蓋住的配對要記成被遮罩蓋住、不 hover、不記儀器失效` },
        { mask: 'blocks', belowFold: true, want: (a) => a.maskedBelowFold > 0 && a.pairs === 0 && a.broken.length === 0,
          what: '遮罩對照組(遮罩吃指標、配對在折線以下):先捲到視窗中間再量,一樣記成被遮罩蓋住' },
        { mask: 'covered', want: (a) => a.masked > 0 && a.pairs === 0 && a.broken.length === 0 && a.violations.length === 0,
          what: '遮罩對照組(遮罩上面再蓋一層吃指標的 modal 本體):最上面是本體、遮罩排在配對前面,一樣記成被遮罩蓋住、不記儀器失效' },
        { mask: 'passes', want: (a) => a.masked === 0 && a.violations.length > 0 && a.broken.length === 0,
          what: '遮罩對照組(遮罩不吃指標):同一則照樣 hover、照樣抓到違規' },
      ]
      for (const run of runs) {
        const acc = tally()
        // 同一個分頁重開那一則(每一面都重新導覽,遮罩不會留到下一面);開第二個分頁在沙箱裡會讓瀏覽器整個掛掉
        await measureStory(page, id, acc, run.mask, run.belowFold)
        const seen = `被遮罩蓋住 ${acc.masked}(先捲才量到 ${acc.maskedBelowFold})、量了 ${acc.pairs} 組、違規 ${acc.violations.length}、沒量到 ${acc.broken.length}${acc.broken.length ? `(${acc.broken.map((b) => b.detail).join(';')})` : ''}`
        maskControls.push({ ok: run.want(acc), line: `${run.what} —— ${seen}` })
      }
    }
  }
} finally {
  await browser.close()
  await server.stop()
}
const { scanned, pairs, unhoverable, masked, violations, broken } = main

console.log(`掃了 ${scanned} 支 story,找到 ${pairs} 組「靜止時同色」的 (父底色, 子邊框) 配對`)
if (unhoverable) console.log(`  (另有 ${unhoverable} 組靜止同色但 pointer-events:none —— 使用者也 hover 不到,沒有 hover 狀態可量,不列入配對)`)
if (masked) console.log(`  (另有 ${masked} 組靜止同色但被開著的 modal 遮罩蓋住(中心那一點的命中堆疊裡遮罩排在它前面)—— 使用者的指標到不了,沒有 hover 狀態可量,不列入配對)`)
for (const c of maskControls) console.log(`  ${c.ok ? '✓' : '✗'} ${c.line}`)
if (maskControls.some((c) => !c.ok)) { console.log('\n✗ 對照組:遮罩對照組沒有照預期 —— 儀器沒在量「指標到不到得了」'); process.exit(1) }
if (broken.length) {
  for (const v of violations) console.log(`  ✗ ${v.story} #${v.index}(${v.state}):hover 後 底色 ${v.hoverBg} ≠ 邊框 ${v.hoverBorder}(靜止時同為 ${v.rest})`)
  const brokenStories = new Set(broken.map((b) => b.story)).size
  console.log(`\n✗ INSTRUMENT-FAIL:${brokenStories} 支 story 沒量到(${broken.length} 筆;目標 ${targets.length} 支)—— 這是儀器失效(沒量到),不是產品裁決:元件不一定有問題,但這次不能算通過`)
  for (const b of broken) console.log(`  ✗ ${b.story}:${b.detail}`)
  const missing = [...new Set(server.notFound)]
  if (missing.length) console.log(`  同源 404:${missing.join(', ')}`)
  process.exit(1)
}
// 一支都沒量到 → 下面「0 組 = 期望狀態」不成立:那是沒觀察到,不是沒發生(M37)。對照組也一樣 —— 紅的原因是儀器,不是注入沒生效。
if (scanned === 0) {
  console.log(`\n✗ ${INSTRUMENT_FAIL_MARKER}:目標 ${targets.length} 支 story、實際量到 0 支 —— 0 組配對不能讀成「DS 內已無反模式」。`
    + '這是儀器失效(沒量到),不是產品裁決,也不算通過(檢查 index.json 的 story 命名是否還對得上 state-behavior / overview / size-matrix)')
  process.exit(1)
}
// 0 組的意義取決於模式:
//   對照組 = 注入後必定造得出配對,回 0 就是儀器壞了 → 紅。
//   正常掃 = 0 組代表「DS 內已經沒有『子邊框刻意等於父底色』這個反模式」,那是**期望狀態**。
//     2026-09-11 Switch 改成 `bg-clip-padding` + 透明外圈後,DS 內最後一處也消失了。
//     儀器有效性不靠這裡的計數保證,而是靠 CI 在這支之前先跑一次 --selftest(注入後必須紅)。
if (pairs === 0) {
  if (SELFTEST) { console.log('✗ 注入之後仍然一組配對都沒有 —— 儀器壞了'); process.exit(1) }
  console.log('✓ DS 內已無「子邊框刻意等於父底色」的脆弱結構(儀器有效性由前一步 --selftest 保證)')
  process.exit(0)
}
for (const v of violations) console.log(`  ✗ ${v.story} #${v.index}(${v.state}):hover 後 底色 ${v.hoverBg} ≠ 邊框 ${v.hoverBorder}(靜止時同為 ${v.rest})`)
const ok = violations.length === 0
if (SELFTEST) {
  console.log(ok ? '\n✗ 對照組:注入「邊框凍住」之後仍然沒抓到違規 —— 儀器該紅卻沒紅' : `\n✓ 對照組:如預期抓到 ${violations.length} 組(儀器有效)`)
  process.exit(ok ? 1 : 0)
}
console.log(ok ? '\n✓ 靜止時同色的顏色配對,hover 後全部仍然同色' : `\n✗ ${violations.length} 組在 hover 後失去同色`)
process.exit(ok ? 0 : 1)
