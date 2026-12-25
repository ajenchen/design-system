#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/references/focus-canonical.md#問題二 「**≥ 4px → 往外**(`outline-offset: var(--stack-gap)` = 2px)/ **< 4px → 往裡**(`outline-offset: -2px`)。」
// ═══════════════════════════════════════════════════════════════════════════
// 焦點框幾何實測閘 —— 「這個框會不會被裁 / 會不會撞到鄰居」
// ═══════════════════════════════════════════════════════════════════════════
//
// SSOT:`packages/design-system/ds-canonical/references/focus-canonical.md`「問題二」
//
// @gate-contract
//   保證: 每個元件的代表 story(FileItem / FileUpload 另加緊湊列帶進度條那一則,EXTRA_STORIES)在淺色 / 深色主題下**確實渲染完成後**,焦點框不被裁、不撞鄰居;無框站點有看得見的承擔者;宣告內描邊的站點確實需要往內。沒量到的 story 一律以「儀器失效」紅,不讀成通過
//   紅: 焦點框被裁 / 撞鄰居超過基準線、承擔者零差異、內描邊其實放得下 → 指名該站;story 載不起來(id 不存在、chunk 404、render 出錯)或零量測 → 以儀器失效紅並點名 story。--selftest / --selftest-inset 分別把焦點視覺釘死 / 釘成內描邊,必須紅;每次執行先跑儀器判定表(載入失敗 / 零量測 / 空清單必紅),不過就不掃
//   綠: 現況全 DS 兩主題全部載入且量到焦點站、產品清單都在基準線內時綠。「載入成功」的判定是共用的 openStory(lib/launch-browser.mjs),它的兩面對照(不存在的 id / 被擋的 chunk 必判失敗、真實 story 必載得起來)在 scripts/tests/test-open-story.mjs,每個 PR 都跑
//
// `focus-geometry-invariant.mjs` 是靜態的(守「只准兩種幾何」),這一支是動態的
// (守「每一站選對了那一種」)。兩支合起來才完整:靜態掃不出「這個元素四周有沒有空間」。
//
// 判準只有一句(user 2026-09-07 逐字):**預設往外;只有當元素可能合法地被塞在四周
// 沒有足夠視覺空間的地方,才往內。** 機械化就是:真的畫出來,量框有沒有越界。
//
// 三類豁免(不是放水,是判準本來就不涵蓋):
//   (a) 已經是內描邊(grow ≤ 0)—— 框畫在元素裡面,不會越界;但**改為反向驗證**:
//       把它當成往外(offset +2 / 寬 2)重算一次,若這樣也不會被裁、不會撞鄰居,
//       就代表這一站根本不需要往內 → 列進「宣告內描邊但其實放得下」。
//       2026-09-10 加:這個豁免原本讓「往內」的宣告永遠不被重驗,行內動作鈕因此帶著
//       一句沒有量過的註解(「往外 +2px 上下各被裁 1px」)整整存活到 user 追問;
//       儀器對自己的綠燈也要有對照組(M32)。
//   (b) 行內元素 —— 瀏覽器原生焦點框壓到相鄰文字是全網慣例
//   (c) 浮層(fixed / absolute)—— 它本來就疊在別的東西上面
//
// 為什麼要真瀏覽器:「四周有沒有 2px」這件事只有排版跑完才知道,原始碼看不出來。
// 2026-09-07 第一版量法把「祖先的內容邊」一律當障礙,結果全 DS 每一站都判成 0 —— 錯在
// **不裁切的祖先根本不會切到框**。修正後 72 站往外、1 站往內,才是合理分佈。
//
// 起不了 Chromium 的受限環境回報 SKIPPED-ENV(同 data-table-invariants 先例)。
//
// **載入失敗 = 儀器失效,不是通過**(2026-09-25):
// 原本一則 story 載不起來時只在報告印一行 ✗、不計入失敗 —— 而更常見的情形連那一行都沒有:
// Storybook 對「找不到這個 story id」「story 的 chunk 404」**不丟例外**,`goto` 照樣成功,
// 畫面換成 Storybook 自己的錯誤頁。Tab 走訪接著就在錯誤頁上量到 4 個說明連結,
// 當成元件的焦點站算進「正常外描邊」。實測(舊版,2026-09-25):一份刪掉 Button / Checkbox
// stories chunk 的建置 → 「合計:正常外描邊 8」+「✓ 焦點框幾何全部正確」、exit 0;
// 只剩一則不存在 story 的索引 → 「正常外描邊 4」、exit 0。全部 58 則都載不起來也一樣是綠的。
// 這是 M37「沒觀察到 ≠ 沒發生」—— 還更糟,量到的是錯誤頁,不是元件。
//
// 現在:
//   (1) 每則 story 先證明「真的渲染完成」才量:lib/launch-browser.mjs 的 openStory(全部瀏覽器閘共用的唯一實作;
//       2026-09-25 收斂前本檔有自己的一份 loadStory)—— Storybook 回報 render phase = finished(含 play 函式)、
//       不是錯誤頁、根節點有內容、沒有關鍵資源 404 / 頁面例外(lib/storybook-render-health.mjs)。
//       任一不成立 → 記成**儀器失效**,訊息點名 story 與原因,並聲明那不是產品裁決。
//   (2) 地板:清單是空的、或某個主題全程量到 0 個焦點站 → 儀器失效。
//       渲染成功但 Tab 走訪一站都沒抵達:畫面上其實有可聚焦元素 → 儀器失效;真的沒有 → 列為「無裁決」。
//   (3) 每次執行(三種模式都一樣)先跑儀器判定表(見 instrumentSelfCheck);自檢沒過就不掃。
//       「載入失敗偵測器此刻會紅」的兩面對照(不存在的 id、被擋的 chunk、真實 story 必載得起來)跟著共用實作
//       住在 scripts/tests/test-open-story.mjs(每個 PR 在真實建置上跑),不在各閘各留一份。
//   「已渲染」不再用固定睡眠代理(原本 networkidle + 400ms):FileItem 的 play 函式在根節點出現後
//   還要約 450ms 才把焦點移到刪除鈕,固定睡眠在慢機器上會讓 Tab 走訪跟 play 搶焦點。
//
// Run: `node scripts/gates/browser/focus-geometry-browser-audit.mjs [--selftest | --selftest-inset] [--component <Name>…]`
//   `--component <Name>`    只量這些元件(可重複;名字 = storybook 標題 `Components/<Name>` 那一段,也就是
//                           `packages/design-system/src/components/<Name>/` 的目錄名)。PR 的 changed-scope 模式
//                           (focus-deep-gates.yml,2026-09-29 待辦總帳 OE4)用 git diff 算出改到的元件目錄餵進來;
//                           指定的名字不在索引裡 → 儀器失效紅(不是「這個元件沒問題」),與 --story 同一種嚴格度。
//   除錯 / 對照組用(CI 不用):
//   `--story <id>`          只量指定的 story(可重複)
//   `--static-dir <目錄>`   改量另一份 Storybook 建置(預設 ./storybook-static)

// 焦點框「會不會被裁 / 會不會撞到鄰居」偵測器
// 決定每一站該用外描邊(全域)還是內描邊(focus-ring-inset)。判準 SSOT:focus-canonical 問題二。
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { openStory, StoryRenderInstrumentError, launchBrowserOrSkip, settleAfterInteraction, installPendingTimerLedger, untilSettled } from '../../lib/launch-browser.mjs'
import { SUBPIXEL_TOLERANCE_PX } from '../../lib/browser-gate-limits.mjs' // 同值只留一份(BL-279)
import { WAIT_CAP_MS } from '../../lib/ds-source-harness.mjs' // 同值只留一份(BL-279)

const ARGV = process.argv.slice(2)
const SELFTEST = ARGV.includes('--selftest')
const SELFTEST_INSET = ARGV.includes('--selftest-inset')
const optionValues = (name) => ARGV.flatMap((arg, i) => {
  if (arg.startsWith(`${name}=`)) return [arg.slice(name.length + 1)]
  return arg === name && ARGV[i + 1] && !ARGV[i + 1].startsWith('--') ? [ARGV[i + 1]] : []
})
for (const name of ['--story', '--static-dir', '--component']) {
  if (ARGV.some((a) => a === name || a.startsWith(`${name}=`)) && !optionValues(name).length) {
    console.error(`✗ ${name} 後面要接值`); process.exit(1)
  }
}
const ONLY_STORIES = optionValues('--story')
const ONLY_COMPONENTS = optionValues('--component')
const STATIC = resolve(optionValues('--static-dir').at(-1) ?? join(process.cwd(), 'storybook-static'))
// 從本次獨佔的建置快照供檔(lib/a11y-static-server.mjs),不再讀活的 storybook-static —— 2026-09-24 別的 agent 同時 build-storybook 清空目錄,導致本機誤紅。
const server=await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
const B=server.origin
// story 索引也從同一份快照讀(元件清單與實際供檔的建置必須是同一份)
const SERVED_ROOT = server.snapshot?.dir ?? STATIC
const INDEX=join(SERVED_ROOT,'index.json')
// 失敗時一併印同源 404 帳本:不讓「儀器沒拿到檔」被讀成「元件沒渲染」
const report404=()=>{ if(server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', ')) }
// 起不了 Chromium:一般環境 SKIPPED-ENV exit 0;GOVERNANCE_BROWSER_REQUIRED=1 的瀏覽器 job → exit 1(lib/launch-browser.mjs)
const br = await launchBrowserOrSkip({}, { cleanup: () => server.stop() })

// ── 「這則 story 真的渲染完成了嗎」────────────────────────────────────────
// 要保證的性質是「量的是這則 story 渲染完成後的畫面」—— 由共用的 openStory 直接等那個性質(M37),
// 不退回固定睡眠;等不到 / 不健康時它丟 StoryRenderInstrumentError,這裡轉成「儀器失效」的一筆紀錄。
const oneLine = (s) => String(s).split('\n')[0].slice(0, 240)
async function loadStory(pg, origin, storyId) {
  try {
    await openStory(pg, `${origin}/iframe.html?id=${storyId}&viewMode=story`, { timeoutMs: 20000, navigationTimeoutMs: 30000, notFound: server.notFound })
    return { ok: true }
  } catch (error) {
    return { ok: false, reason: error instanceof StoryRenderInstrumentError ? error.detail : oneLine(error?.message ?? error) }
  }
}

// 畫面上「Tab 應該走得到」的元素數。只在 Tab 走訪一站都沒抵達時用來分辨兩種情形:
// 真的沒有可聚焦元素(本閘對這則 story 無裁決)vs. 有元素卻沒走到(儀器沒在量 → 失效)。
// 候選清單與「實際 tabindex」照產品端已修的判法(packages/design-system/src/lib/focus-after-trigger.ts 的 TABBABLE_CANDIDATES、
// isEditableAttribute、tabIndexOf;依據 focus-trap/tabbable getTabIndex,BL-019):Chromium 對沒寫 tabindex 的 contenteditable、
// 沒有 summary 的 details 回 tabIndex = -1,按 Tab 卻照樣停在上面 —— 修前直接拿 e.tabIndex >= 0 判,這種畫面被數成 0 個、
// 讀成「真的沒有可聚焦元素」而放行(M37:沒數到 ≠ 沒有)。有 summary 的 details 停的是 summary,不另算 details 本身。
// effectiveTabIndex 只讀 tabIndex / tagName / getAttribute,真元素與 instrumentSelfCheck 的假元素共用同一份;
// 送進頁面時以原始碼字串嵌進 COUNT_TABBABLE(page.evaluate 只收得到自帶的程式,不能引用外層的函式)。
function effectiveTabIndex(el) {
  const hasTabIndexAttribute = !Number.isNaN(Number.parseInt(el.getAttribute('tabindex') ?? '', 10))
  const editable = ['', 'true', 'plaintext-only'].includes(String(el.getAttribute('contenteditable')).toLowerCase())
  if (el.tabIndex < 0 && !hasTabIndexAttribute && (/^(AUDIO|VIDEO|DETAILS)$/.test(el.tagName) || editable)) return 0
  return el.tabIndex
}
const TABBABLE_CANDIDATES = 'a[href],area[href],button,input,select,textarea,iframe,summary,details,audio[controls],video[controls],[contenteditable]:not([contenteditable="false"]),[tabindex]'
const COUNT_TABBABLE = `(() => {
  const effectiveTabIndex = ${effectiveTabIndex.toString()}
  return [...document.querySelectorAll(${JSON.stringify(TABBABLE_CANDIDATES)})]
    .filter((e) => effectiveTabIndex(e) >= 0 && !(e.tagName === 'DETAILS' && [...e.children].some((c) => c.tagName === 'SUMMARY')) &&
      !e.disabled && e.type !== 'hidden' && !e.closest('[inert]') &&
      e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible').length
})()`

// ── 儀器判定(純函式;判定表在 instrumentSelfCheck 每次執行都跑)──────────────
// 儀器失效優先於任何產品裁決:沒量到的東西不能被讀成「沒問題」,也不能被讀成「元件壞了」。
function instrumentVerdict({ planned, failures, stations }) {
  const problems = []
  if (planned === 0) problems.push('要量的 story 清單是空的 —— 一則都沒量,不能說「全部正確」')
  for (const f of failures) problems.push(`${f.label} [${f.theme}] story=${f.storyId}:${f.reason}`)
  if (planned > 0) {
    for (const [theme, n] of Object.entries(stations)) {
      if (n === 0) problems.push(`${theme} 主題全程量到 0 個焦點站 —— 儀器沒有量到任何東西`)
    }
  }
  return problems
}

// ── 儀器判定表:判定式此刻真的會紅嗎 ─────────────────────────────────────
// 每次執行都跑(一般 / --selftest / --selftest-inset 三種模式都一樣),不靠 CI 另外記得呼叫:
//   全部載入失敗 / 一則失敗 / 零量測 / 清單為空 → 必紅;正常 → 必綠。
// 「載入失敗偵測器」本身(不存在的 id、被擋的 chunk)的兩面對照在 scripts/tests/test-open-story.mjs(共用實作一份、對照組一份)。
function instrumentSelfCheck() {
  const problems = [], lines = []
  const fake = (n) => Array.from({ length: n }, (_, i) => ({ label: `假${i}`, theme: 'light', storyId: `fake-${i}`, reason: '對照' }))
  const table = [
    ['全部 story 載入失敗', { planned: 2, failures: fake(4), stations: { light: 0, dark: 0 } }, true],
    ['一則 story 載入失敗', { planned: 2, failures: fake(1), stations: { light: 5, dark: 5 } }, true],
    ['全部載入但零量測', { planned: 2, failures: [], stations: { light: 0, dark: 0 } }, true],
    ['清單為空', { planned: 0, failures: [], stations: { light: 0, dark: 0 } }, true],
    ['正常', { planned: 2, failures: [], stations: { light: 5, dark: 5 } }, false],
  ]
  const wrong = table.filter(([, input, red]) => (instrumentVerdict(input).length > 0) !== red).map(([name]) => name)
  if (wrong.length) problems.push(`判定表不成立:${wrong.join('、')}`)
  else lines.push(`✓ 判定表 ${table.length}/${table.length}(載入失敗 / 零量測 / 空清單必紅,正常必綠)`)
  // 「畫面上有沒有 Tab 走得到的東西」的 tabindex 判法(BL-019):前三列是修前 e.tabIndex >= 0 數不到的情形,
  // 後幾列是真的不在 Tab 路上的對照。另驗修前判法在這張表上確實會錯(表本身分得出新舊判法,不是空轉)。
  const fakeEl = (tagName, tabIndex, attrs = {}) => ({ tagName, tabIndex, getAttribute: (name) => (name in attrs ? attrs[name] : null) })
  const tabTable = [
    ['沒寫 tabindex 的 contenteditable(Chromium 回 -1)', fakeEl('DIV', -1, { contenteditable: '' }), true],
    ['contenteditable="plaintext-only"(沒寫 tabindex)', fakeEl('DIV', -1, { contenteditable: 'plaintext-only' }), true],
    ['沒有 summary 的 details(沒寫 tabindex)', fakeEl('DETAILS', -1), true],
    ['一般按鈕', fakeEl('BUTTON', 0), true],
    ['寫了 tabindex="-1" 的 contenteditable', fakeEl('DIV', -1, { contenteditable: 'true', tabindex: '-1' }), false],
    ['contenteditable="false"', fakeEl('DIV', -1, { contenteditable: 'false' }), false],
    ['寫了 tabindex="-1" 的 div', fakeEl('DIV', -1, { tabindex: '-1' }), false],
  ]
  const tabWrong = tabTable.filter(([, el, tabbable]) => (effectiveTabIndex(el) >= 0) !== tabbable).map(([name]) => name)
  const oldWrong = tabTable.filter(([, el, tabbable]) => (el.tabIndex >= 0) !== tabbable).length
  if (tabWrong.length) problems.push(`Tab 路判定表不成立:${tabWrong.join('、')}`)
  else if (oldWrong === 0) problems.push('Tab 路判定表分不出修前判法(e.tabIndex >= 0)—— 對照組空轉')
  else lines.push(`✓ Tab 路判定表 ${tabTable.length}/${tabTable.length}(沒寫 tabindex 的 contenteditable / details 算得到;修前判法在 ${oldWrong} 列會錯)`)
  return { problems, lines }
}

// ── 量之前先等穩態:聚焦帶起的進場動畫 / 過渡跑完、版面連續幾格不變 ──────────────────────
// 2026-10-13(a6976432 起 Focus deep sweep 紅):Tooltip 的進場動畫真的開始播之後(淡入 + zoom-95 + 從觸發鈕那側滑 8px),
// Tab 到 Carousel 的箭頭鈕、Tooltip 跟著打開,原本「Tab 完立刻量」在 CI 上量到**進場第 ~15ms** 的 Tooltip:
// 它還沒滑到位,剛好壓在焦點框外 4px 那圈 → 「撞鄰居 ← div.z-50.overflow-hidden」。本機量得快(第 0ms 時透明度 0,
// 不算畫得出東西)所以綠 —— 綠或紅取決於量的那一刻落在動畫哪一格(M37:「Tab 完了」被當成「畫面到位了」)。
// 靜止時 Tooltip 底緣離箭頭鈕 7.6px、焦點框只佔 4px,不是產品問題;把動畫釘在第 15ms 可 100% 重現誤紅。
// 判準(與「量 focus 顏色先等過渡」同一條,M32):**量的是靜止畫面** —— 消費共用的 settleAfterInteraction
//(lib/launch-browser.mjs,對照組在 scripts/tests/test-open-story.mjs):連續 TAB_SETTLE_QUIET_FRAMES 格沒有 DOM 變動、也沒有進行中的
// 有限長度動畫 / CSS 過渡。無限動畫(微光、轉圈)不等;上限內等不到 → 這一站記成**儀器失效**,
// 不拿未穩態的畫面當證據、也不默默放行。
const TAB_SETTLE_QUIET_FRAMES = 2
const SETTLE_CAP_MS = WAIT_CAP_MS

// ── 承擔者證明量哪些樣式(走訪中的「第一次抵達」與走訪後的退路共用這一份)────────────
const CARRIER_PROPS = ['outlineStyle','outlineWidth','outlineColor','borderColor','borderWidth','backgroundColor','boxShadow','textDecorationLine','textDecorationColor']
// 2026-09-26:也看 `::before` 的外框 —— 框可以畫在自己的 `::before`「框圖層」上(focus-canonical「框怎麼畫」框圖層列:
// FileItem / FileUpload 列底貼著進度條時,框改畫在 ::before 才能在進度條那段挖空)。原本只取元素本身的計算樣式,
// 畫在 ::before 上的框對這支儀器是隱形的,會把「真的有畫」誤報成「承擔者零差異」(M37:沒觀察到 ≠ 沒發生)。
// 只收外框三項:框圖層只畫外框;其餘屬性照舊看元素本身。
// 2026-12-25:也看 `::after` —— 捲動區的框只由外層(ScrollArea 的 Root)的 `::after` 畫,捲動區自己不再另畫一份(外框不裁之後,
// 直角的那一份會從圓角露出來);平常 `invisible` 的框圖層算沒有畫。
const CARRIER_PSEUDO = ['outlineStyle','outlineWidth','outlineColor']
const CARRIER_LAYERS = ['::before', '::after']
// 聚焦前 / 後兩份快照 → 有可見差異的鄰域元素清單。值是 null = 那個元素量的時候已經不在文件裡,不比(脫離的節點
// 計算樣式全是空字串,拿來比會把「被換掉」誤當「有畫」)。
// 「可見」濾掉:outline-style 兩邊都是 none 時的 color / width 變化(畫不出來)。過渡中間值由取樣前的等待處理。
function carrierDiff(before, after, names) {
  const changed = []
  for (let k = 0; k < before.length; k++) {
    if (!before[k] || !after[k]) continue
    const diff = []
    for (let q = 0; q < CARRIER_PROPS.length; q++) {
      if (before[k][q] === after[k][q]) continue
      if ((CARRIER_PROPS[q] === 'outlineColor' || CARRIER_PROPS[q] === 'outlineWidth') && before[k][0] === 'none' && after[k][0] === 'none') continue
      diff.push(CARRIER_PROPS[q])
    }
    // 框圖層的外框(同一個「outline-style 為 none 時顏色/寬度變化畫不出來」過濾)
    CARRIER_LAYERS.forEach((layer, n) => {
      const P0 = CARRIER_PROPS.length + n * CARRIER_PSEUDO.length
      for (let q = 0; q < CARRIER_PSEUDO.length; q++) {
        if (before[k][P0 + q] === after[k][P0 + q]) continue
        if (q > 0 && before[k][P0] === 'none' && after[k][P0] === 'none') continue
        diff.push(layer + ' ' + CARRIER_PSEUDO[q])
      }
    })
    if (diff.length) changed.push(names[k] + '(' + diff.join(',') + ')')
  }
  return changed
}

// 焦點站的名字(元素描述 + 尺寸)只有這一份寫法:DETECT 用它當列的身分,QUICK_KEY 用它在量之前判斷「這站已經量過」
const DESC_EXPR = "el.tagName.toLowerCase() + (el.getAttribute('role')?'['+el.getAttribute('role')+']':'') + '.' + String(el.className).split(/\\s+/).filter(Boolean).slice(0,2).join('.')"
const SIZE_EXPR = "r.width.toFixed(0)+'x'+r.height.toFixed(0)"
// Tab 走訪會反覆經過同一站(小 story 一輪只有幾站,卻走 45 下);已經量過的站不必再等穩態、再全頁掃一次
//(原本也是量完才因去重丟掉)。這裡算的是當下的名字,沒見過才等穩態(settleAfterInteraction)再跑 DETECT,量完仍以 DETECT 的名字去重。
// 回 '' = 焦點不在任何元素上(document / body:Tab 繞完一圈時)→ 不是焦點站,不必等;
// 回 null = 有元素但此刻量不到大小(可能正在長出來)→ 照樣等穩態再量,不當成「沒有」。
const QUICK_KEY = `(() => {
  const el = document.activeElement
  if (!el || el === document.body || el === document.documentElement) return ''
  const r = el.getBoundingClientRect()
  if (r.width < 1 || r.height < 1) return null
  return (${DESC_EXPR}) + '|' + (${SIZE_EXPR})
})()`

const DETECT = `(() => {
  const el = document.activeElement
  if (!el || el === document.body || el === document.documentElement) return null
  const r = el.getBoundingClientRect()
  if (r.width < 1 || r.height < 1) return null
  const cs = getComputedStyle(el)
  const desc = ${DESC_EXPR}
  const off = parseFloat(cs.outlineOffset) || 0
  const w = parseFloat(cs.outlineWidth) || 0
  const drawn = cs.outlineStyle !== 'none' && w > 0
  // 框實際佔到的外框(往外為正)
  const grow = off + w
  const box = { top: r.top - grow, right: r.right + grow, bottom: r.bottom + grow, left: r.left - grow }
  const EPS = ${SUBPIXEL_TOLERANCE_PX}
  const problems = []
  // 三類不算「框的問題」:
  //  (a) grow <= 0 —— 框完全畫在元素內,任何超出都是**元素自己**早就超出去,與焦點框無關
  //  (b) 行內元素 —— 瀏覽器原生焦點框壓到相鄰文字是全網慣例,不視為碰撞
  //  (c) 浮層(fixed / absolute 且脫離文件流)—— 它本來就疊在別的東西上面
  const inline = cs.display === 'inline'
  const floating = cs.position === 'fixed' || cs.position === 'absolute'
  // 無框的先做記號,承擔者證明留到走訪結束後**非同步**做 ——
  // 因為要等 transition 跑完才能量。2026-09-08 第一版寫成同步(blur 後立刻取樣),
  // 量到的是過渡中間值:NumberInput 的欄位外框明明會轉主色,卻被判成「零差異」。
  // 同一個坑本輪已經踩第二次(見 AD6),所以這裡把「等穩態」寫死在流程裡。
  let carrier = null, flIdx = null
  if (!drawn && cs.boxShadow === 'none') {
    // 只在還沒編號時才編:Tab 走訪會重複經過同一個元素(列有去重,DETECT 沒有),
    // 重編會讓列裡存的舊號碼對不到任何元素,證明迴圈就整批 continue 掉
    // → 報告變成一片「零差異」。(2026-09-08 改成編號配對時當場踩到)
    if (!el.hasAttribute('data-fl-idx')) {
      window.__fl = (window.__fl || 0) + 1
      el.setAttribute('data-fl-idx', String(window.__fl))
    }
    carrier = 'pending'
    flIdx = Number(el.getAttribute('data-fl-idx'))
  }
  const insetSite = drawn && grow <= 0
  const exempt = inline || floating
  if (exempt) return { desc, drawn, style: cs.outlineStyle+' '+cs.outlineWidth+' @'+cs.outlineOffset,
    color: cs.outlineColor, size: ${SIZE_EXPR}, problems: [],
    exempt: inline?'行內':'浮層', boxShadow: cs.boxShadow==='none'?'':'有', carrier, flIdx }
  if (!drawn && !insetSite) return { desc, drawn, style: cs.outlineStyle+' '+cs.outlineWidth+' @'+cs.outlineOffset,
    color: cs.outlineColor, size: ${SIZE_EXPR}, problems: [],
    boxShadow: cs.boxShadow==='none'?'':'有', carrier, flIdx }
  // 內描邊的站點:改用**往外**的幾何(全域規則的 offset 2 + 寬 2)重算,問「如果往外畫會不會出事」
  if (insetSite) { const g = 4
    box.top = r.top - g; box.right = r.right + g; box.bottom = r.bottom + g; box.left = r.left - g }
  // (1) 會裁切的祖先:框有沒有超出它的 padding box
  let p = el.parentElement
  while (p && p !== document.documentElement) {
    const pcs = getComputedStyle(p)
    if (pcs.overflowX !== 'visible' || pcs.overflowY !== 'visible') {
      const pr = p.getBoundingClientRect()
      const inner = {
        top: pr.top + parseFloat(pcs.borderTopWidth), bottom: pr.bottom - parseFloat(pcs.borderBottomWidth),
        left: pr.left + parseFloat(pcs.borderLeftWidth), right: pr.right - parseFloat(pcs.borderRightWidth) }
      const clipX = pcs.overflowX !== 'visible', clipY = pcs.overflowY !== 'visible'
      const cut = []
      // **元素自己已經越過那條邊時不算**(與豁免 (a) 同一個道理):可捲動容器裡被捲到一半的東西,
      // 它的文字本來就被裁掉了,框跟著被裁不是「框選錯畫法」。只有元素整個在裡面、框才凸出去,才是框的問題。
      // (2026-09-10 加:DataTable 排序表頭改回外描邊後,AppShell story 裡被水平捲掉一半的那一欄會誤報。)
      const selfIn = { top: r.top >= inner.top - EPS, bottom: r.bottom <= inner.bottom + EPS,
                       left: r.left >= inner.left - EPS, right: r.right <= inner.right + EPS }
      if (clipY && selfIn.top && box.top < inner.top - EPS) cut.push('上' + (inner.top - box.top).toFixed(1))
      if (clipY && selfIn.bottom && box.bottom > inner.bottom + EPS) cut.push('下' + (box.bottom - inner.bottom).toFixed(1))
      if (clipX && selfIn.left && box.left < inner.left - EPS) cut.push('左' + (inner.left - box.left).toFixed(1))
      if (clipX && selfIn.right && box.right > inner.right + EPS) cut.push('右' + (box.right - inner.right).toFixed(1))
      if (cut.length) problems.push({ kind: '被裁', by: p.tagName.toLowerCase()+'.'+String(p.className).split(/\\s+/).filter(Boolean).slice(0,2).join('.'), detail: cut.join(' ') })
    }
    p = p.parentElement
  }
  // (2) 鄰居碰撞:框有沒有壓到不重疊的**真的畫得出東西**的鄰居
  //     「畫得出東西」= 有不透明底色 / 有可見邊框 / 自己有文字 / 是圖片類 / 有陰影。
  //     透明的排版盒(collapsible 外框、truncate wrapper、grid 格子)**不算障礙** ——
  //     focus-canonical「正當障礙」那節講的是「會碰撞的鄰居」,不是「任何一個矩形」。
  //     2026-09-10 補:沒有這一條時,AgentPanel 的「思考過程」標題被它下方**全透明**的收合盒
  //     判成撞鄰居,於是一句沒量過的註解(「往外會壓到展開內容」)在閘裡永遠是綠的。
  const paints = (o, cs) => {
    if (cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') return true
    for (const side of ['Top','Right','Bottom','Left']) {
      if (parseFloat(cs['border'+side+'Width']) > 0 && cs['border'+side+'Color'] !== 'rgba(0, 0, 0, 0)') return true
    }
    if (cs.boxShadow && cs.boxShadow !== 'none') return true
    if (cs.outlineStyle && cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) return true
    if (['IMG','SVG','CANVAS','VIDEO','INPUT','TEXTAREA','HR'].includes(o.tagName)) return true
    for (const n of o.childNodes) if (n.nodeType === 3 && n.textContent.trim()) return true
    return false
  }
  //     被自己那一層蓋住的不算(2026-12-22):浮層面板疊在頁面上,頁面那塊底色的邊剛好落在面板裡某顆鈕的框外 4px 內,
  //     可是面板有不透明的底,那條邊畫面上看不到。判法 = 重疊處由上往下疊的順序裡,包著這顆鈕、有不透明底的祖先排在鄰居前面;
  //     讀不到順序(指標事件關掉的元素)就照算撞到。
  const opaque = (c) => c && c !== 'transparent' && !/^rgba\\(.*,\\s*0?(?:\\.\\d+)?\\)$|\\//.test(c)
  const coveredByOwnLayer = (b, o) => {
    const x = (Math.max(b.left, box.left) + Math.min(b.right, box.right)) / 2, y = (Math.max(b.top, box.top) + Math.min(b.bottom, box.bottom)) / 2
    const stack = document.elementsFromPoint(x, y)
    const own = stack.findIndex((n) => n.contains(el) && n !== document.documentElement && !n.contains(o) && opaque(getComputedStyle(n).backgroundColor))
    const other = stack.indexOf(o)
    return own >= 0 && other > own
  }
  for (const o of document.querySelectorAll('*')) {
    if (o === el || el.contains(o) || o.contains(el)) continue
    const ocs = getComputedStyle(o)
    if (ocs.display==='none' || ocs.visibility==='hidden' || parseFloat(ocs.opacity)===0) continue
    if (!paints(o, ocs)) continue
    const b = o.getBoundingClientRect()
    if (b.width < 1 || b.height < 1) continue
    // 疊層的不算鄰居(user 2026-09-07:疊起來的徽章不算)
    const already = b.left < r.right-EPS && b.right > r.left+EPS && b.top < r.bottom-EPS && b.bottom > r.top+EPS
    if (already) continue
    const hit = b.left < box.right-EPS && b.right > box.left+EPS && b.top < box.bottom-EPS && b.bottom > box.top+EPS && !coveredByOwnLayer(b, o)
    if (hit) { problems.push({ kind: '撞鄰居', by: o.tagName.toLowerCase()+'.'+String(o.className).split(/\\s+/).filter(Boolean).slice(0,2).join('.'), detail: '' }); break }
  }
  return { desc, drawn, style: cs.outlineStyle+' '+cs.outlineWidth+' @'+cs.outlineOffset, color: cs.outlineColor,
    size: ${SIZE_EXPR}, problems, insetSite, boxShadow: cs.boxShadow==='none'?'':'有', carrier, flIdx }
})()`

// 撞鄰居的判定表(真瀏覽器、真的 DETECT):底下那塊的下緣離鈕的框 2px。面板不透明 → 邊被蓋住、不算;透明面板 → 看得到、要算;同一層的鄰居 → 要算
async function neighbourSelfCheck(pg, selfCheck) {
  // 鈕不能用絕對定位:DETECT 把脫離文件流的元素自己當浮層、不判碰撞
  const base = '<div style="position:absolute;left:0;top:0;width:300px;height:48px;background:#ddd"></div>'
  const panel = (background, inner = '') => base + '<div style="position:fixed;left:20px;top:30px;width:200px;height:100px;background:' + background + '">'
    + inner + '<button style="margin:20px;outline:2px solid blue;outline-offset:2px">關閉</button></div>'
  const cases = [
    ['面板不透明、頁面那塊在底下', panel('#fff'), false], ['面板透明', panel('transparent'), true], ['面板半透明', panel('rgba(255, 255, 255, 0.5)'), true],
    ['同一層的鄰居', panel('#fff', '<div style="position:absolute;left:20px;top:0;width:60px;height:18px;background:#ddd"></div>'), true],
  ]
  let ok = 0
  for (const [label, html, want] of cases) {
    await pg.setContent(`<body style="margin:0">${html}</body>`)
    await pg.evaluate(() => document.querySelector('button').focus())
    const got = (await pg.evaluate(DETECT)).problems.some((p) => p.kind === '撞鄰居')
    if (got === want) ok++
    else selfCheck.problems.push(`撞鄰居判定表「${label}」:得 ${got ? '撞' : '沒撞'}、要 ${want ? '撞' : '沒撞'}`)
  }
  selfCheck.lines.push(`${ok === cases.length ? '✓' : '✗'} 撞鄰居判定表 ${ok}/${cases.length}(被自己那一層不透明的底蓋住的不算,透明或同一層的照算)`)
}

const idx = JSON.parse(readFileSync(INDEX,'utf8'))
// **元件清單從 storybook 索引自動推導,不寫死。**
// 2026-09-07:原本是一份手寫的 39 個名字,而 DS 有 67 個元件 —— 漏了 Input / Select /
// Textarea / Dialog / Sheet / Pagination 等 29 個,卻在報告裡宣稱「全 DS」。
// 寫死的清單還有個更糟的性質:**新元件不會自動進來**,漏了也不會有人發現。
const compOf = (entry) => entry?.title?.replace(/\s/g, '').match(/Components\/([^/]+)/)?.[1]
const COMPS = [...new Set(Object.values(idx.entries).map(compOf).filter(Boolean))]
// 代表 story:四種模式都在的那則(--modes)優先,沒有才用第一則展示。範例的順序是給讀者看的(不公開的往後排,不然整頁文件會從
// 側欄消失),只看排第幾,換順序就換掉量的東西:2026-12-23 範例收斂後 Input 改量到錯誤狀態 —— 紅框聚焦時不變是規格定的
// (field-controls.spec.md「錯誤」列)—— 被讀成「承擔者沒在畫」。
// 第一則代表不了元件的,在 PICK_INSTEAD 指名(id 不在索引裡 = 儀器失效,同 EXTRA_STORIES)。
const PICK_INSTEAD = {
  // 第一則是放進窄容器、要左右捲的表格:表頭捲到一半被裁不算貼邊(data-table.tsx 表頭焦點框那段註解)
  BulkActionBar: 'design-system-components-bulkactionbar-展示--default',
  // 第一則的內容自己可聚焦,捲動區就不是停留點;這則才量得到捲動區自己的框
  ScrollArea: 'design-system-components-scrollarea-展示--vertical-issue-list',
}
const pickStory = (comp) => {
  if (PICK_INSTEAD[comp]) return idx.entries[PICK_INSTEAD[comp]] ?? { id: PICK_INSTEAD[comp] }
  const cands = Object.values(idx.entries).filter(e=>e.title.replace(/\s/g,'').includes(`/${comp}/`) && !/--docs$/.test(e.id) && !/usage-guidance|inspector|-rule$/.test(e.id))
  const shown = cands.filter(e=>/展示/.test(e.title))
  return shown.find(e=>/--modes$/.test(e.id)) || shown[0] || cands.find(e=>/state-behavior|overview|accessibility/.test(e.id)) || cands[0]
}
// 代表 story 量不到、但規格允許的「貼著正當障礙」位置,另加量的那幾則(2026-12-11,BL-179):
// FileItem 的代表 story 是豐富樣式、FileUpload 的是單檔上傳 —— 緊湊列帶進度條 + 列尾按鈕(鈕底離進度條 3.09px)都不在裡面,
// 列尾按鈕壓到進度條整整存活到 2026-12-02 才被別的元件的範例撞出來。id 不在索引裡 = 儀器失效(載入判定點名它),不是「沒問題」。
const EXTRA_STORIES = {
  FileItem: ['design-system-components-fileitem-展示--compact'],
  FileUpload: ['design-system-components-fileupload-展示--with-file-list'],
}
// `--component`(2026-09-29,待辦總帳 OE4 changed-scope):只量這些元件。名字對不到索引 = 儀器失效,不是「沒問題」——
// 改到的目錄名跟 storybook 標題不一致(改名 / 沒有 story)時,靜默量到 0 個等於這次什麼都沒驗(M37)。
const unknownComponents = ONLY_COMPONENTS.filter((name) => !COMPS.includes(name))
if (unknownComponents.length) {
  console.error(`✗ INSTRUMENT-FAIL:--component 指定的元件不在 storybook 索引裡:${unknownComponents.join('、')}(索引有 ${COMPS.length} 個:${COMPS.join('、')})`)
  await br.close(); await server.stop(); report404(); process.exit(2)
}
const SCOPED = ONLY_COMPONENTS.length ? COMPS.filter((name) => ONLY_COMPONENTS.includes(name)) : COMPS
// 對照組只需要證明「儀器該紅時會紅」,不需要全掃 —— 全掃要 5 分鐘,
// 為了證明儀器讓 CI 多花 5 分鐘不划算。取前 4 個元件足夠(實測仍會紅十幾處);有 --component 時就在那幾個上證。
const SWEEP = SELFTEST ? SCOPED.slice(0, 4) : SCOPED
// 要量的每一則 story。`--story` 只給除錯與對照組用:指定的 id 不在索引裡也照樣去載 —— 由載入判定點名它。
const TARGETS = ONLY_STORIES.length
  ? ONLY_STORIES.map((id) => ({ label: compOf(idx.entries[id]) ?? id, storyId: id, inIndex: Boolean(idx.entries[id]) }))
  : SWEEP.flatMap((comp) => [
      { label: comp, storyId: pickStory(comp)?.id ?? null, inIndex: !PICK_INSTEAD[comp] || Boolean(idx.entries[PICK_INSTEAD[comp]]) },
      ...(EXTRA_STORIES[comp] ?? []).map((id) => ({ label: comp, storyId: id, inIndex: Boolean(idx.entries[id]) })),
    ])
{ const seenLabels = new Set(); for (const t of TARGETS) { t.key = seenLabels.has(t.label) ? `${t.label}#${t.storyId}` : t.label; seenLabels.add(t.label) } }
console.log(ONLY_STORIES.length
  ? `只量指定的 ${TARGETS.length} 則 story(--story)\n`
  : ONLY_COMPONENTS.length
    ? `只量改到的 ${SWEEP.length} 個元件(--component:${SWEEP.join('、')};全 DS 索引有 ${COMPS.length} 個)\n`
    : `涵蓋 ${SWEEP.length} 個元件(清單自 storybook 索引推導,新元件自動納入)\n`)
const report = {}
const failures = []            // 儀器失效:這則 story 沒有被量到(不是產品裁決)
const noStations = []          // 渲染成功、但畫面上沒有任何可聚焦元素 → 本閘對它無裁決(也不是通過)
const stations = { light: 0, dark: 0 }
let selfCheck = { problems: [], lines: [] }
try {
  const pg = await br.newPage({ viewport:{width:1440,height:900} })
  await installPendingTimerLedger(pg, { currentDocument: true })
  selfCheck = instrumentSelfCheck()
  await neighbourSelfCheck(pg, selfCheck)
  console.log('儀器自檢(判定表,每次執行都跑):')
  selfCheck.lines.forEach((l) => console.log('  ' + l))
  selfCheck.problems.forEach((p) => console.log('  ✗ ' + p))
  console.log('')
  // 自檢沒過 = 偵測器此刻不可信,量了也不能當證據 —— 不掃。也順帶擋住「整批 story 各等 20 秒逾時」
  // 把 job 撐爆(例:Storybook 升級改了 render phase 訊號,58 × 2 則會各自逾時)。
  const themes = selfCheck.problems.length ? [] : ['light', 'dark']
  if (!themes.length) console.log('儀器自檢沒過 → 不掃(偵測器此刻不可信,量到的東西也不能當證據)\n')
  for (const theme of themes) {
    for (const target of TARGETS) {
      const { key, label, storyId } = target
      if (!storyId) {
        if (theme === 'light') failures.push({ label, theme: '兩個主題', storyId: '(無)', reason: '索引裡這個元件沒有可量測的 story(全是 docs / usage-guidance / inspector / rule)' })
        continue
      }
      const loaded = await loadStory(pg, B, storyId)
      if (!loaded.ok) {
        failures.push({ label, theme, storyId, reason: (target.inIndex ? '' : '索引裡沒有這個 id;') + loaded.reason })
        continue
      }
      try {
        // DS 的主題是 <html data-theme>,不是 prefers-color-scheme(semantic.css / primitives.css 的 `[data-theme="dark"]` 區塊)
        await pg.evaluate(t => { document.documentElement.dataset.theme = t }, theme)
        // 對照組(--selftest):把所有焦點視覺全部釘死,承擔者證明就該全部變「零差異」。
        // 綠燈要能證明它「該紅的時候會紅」,否則這一段的通過不算證據(M32 sub-invariant)。
        if (SELFTEST) {
          // `*::before,*::after{outline:none}`:承擔者證明也看框圖層(::before 2026-09-26、::after 2026-12-25),對照組要連它們一起釘死,否則這一段的紅燈是假的
          await pg.addStyleTag({ content: `*,*::before,*::after{transition:none!important;border-color:#f00!important;background-color:transparent!important;text-decoration-color:#f00!important;box-shadow:none!important}*:focus,*:focus-visible,*::before,*::after{outline:none!important}` })
          // 上面那張樣式表**釘不住 Tailwind v4 的 `!` utility**(2026-10-27 實測):它們在 `@layer utilities` 裡,
          // 而 !important 比的時候「層裡的贏過沒層的」,與選擇器權重無關 —— `focus-within:!border-primary` 照樣把欄位外框
          // 轉主色,欄位家族的承擔者在對照組裡仍量得到變化(AgentPanel 的 textarea 就這樣沒被點名),這半邊等於沒有對照組。
          // 元素上的行內 !important 在層之前比較(cascade:元素附著樣式 > 層),才蓋得過;所以再對每個元素釘一次。
          await pg.evaluate(() => {
            for (const e of document.querySelectorAll('*')) {
              for (const [k, v] of [['transition', 'none'], ['border-color', '#f00'], ['background-color', 'transparent'], ['text-decoration-color', '#f00'], ['box-shadow', 'none']]) e.style.setProperty(k, v, 'important')
            }
          })
        }
        if (SELFTEST_INSET) {
          await pg.addStyleTag({ content: `*:focus-visible{outline:2px solid var(--ring)!important;outline-offset:-2px!important}` })
        }
        // 這一段等待**不再是**「已渲染」的代理(渲染完成已由 loadStory → 共用的 openStory 直接等到);留下的用途只剩
        // 切主題 / 注入樣式之後讓顏色過渡跑完(沿用原值)。
        await untilSettled(pg)
        // 承擔者證明的「聚焦前」= **走訪碰到任何東西之前**的樣式(2026-10-27):每個可聚焦元素的鄰域此刻先拍一份,
        // 第一次 Tab 抵達時再拍「聚焦後」。不能等走訪完再 blur → focus 重拍:走訪 / blur 會改變被量的東西本身 ——
        // Steps 註冊精靈(r1b OTH-04)的必填欄位被 Tab 離開就照 form-validation.spec.md 規則 2 驗證成錯誤態,
        // 而錯誤態聚焦依 field.spec.md「Error × focus 疊加 canonical」本來就視覺不變(文字框靠游標),
        // 於是量到的是儀器自己造出來的狀態、報成「承擔者沒在畫」(M37)。先等過渡停(切主題 / 注入樣式後的顏色過渡)。
        await settleAfterInteraction(pg, { frames: TAB_SETTLE_QUIET_FRAMES, capMs: SETTLE_CAP_MS })
        await pg.evaluate(([props, pseudo, layers]) => {
          const TABBABLE = 'a[href],button,input,select,textarea,summary,iframe,[tabindex],[contenteditable]:not([contenteditable="false"])'
          window.__chainOf = (e) => {
            const ch = []; let m = e
            for (let k = 0; k < 5 && m; k++) { ch.push(m); m = m.parentElement }
            let c = 0; for (const d of e.querySelectorAll('*')) { if (c++ >= 30) break; ch.push(d) }
            return ch
          }
          window.__snapOne = (e) => {
            if (!e.isConnected) return null
            const c = getComputedStyle(e)
            // 藏起來的、或根本沒有的框圖層(content 是 none)不算有畫
            const layer = (name) => { const b = getComputedStyle(e, name), shown = b.content !== 'none' && b.visibility !== 'hidden'; return pseudo.map((k) => (k === 'outlineStyle' && !shown ? 'none' : b[k])) }
            return [...props.map((k) => c[k]), ...layers.flatMap(layer)]
          }
          window.__pre = new Map()
          for (const e of document.querySelectorAll(TABBABLE)) { const ch = window.__chainOf(e); window.__pre.set(e, { chain: ch, vals: ch.map(window.__snapOne) }) }
          // 「第一次抵達」要真的是第一次:被聚焦過(繞回來、或等不到穩態第二次才量)的站不用這份快照,退回走訪後的量法
          window.__focusCount = new Map()
          document.addEventListener('focusin', (ev) => { window.__focusCount.set(ev.target, (window.__focusCount.get(ev.target) || 0) + 1) }, true)
        }, [CARRIER_PROPS, CARRIER_PSEUDO, CARRIER_LAYERS])
        const seen=new Set(), rows=[]
        // 等不到穩態的站(名字 → 原因);之後繞回來同一站量到靜止就撤銷,只剩始終等不到的才算數
        const unsettled=new Map(), settleTries=new Map()
        for (let i=0;i<45;i++) {
          await pg.keyboard.press('Tab')
          const quick = await pg.evaluate(QUICK_KEY)
          if (quick === '' || (quick && seen.has(quick))) continue
          // 量靜止畫面:聚焦帶起的動畫(例:Tooltip 進場)播完、版面連續幾格不變之後才量(見 TAB_SETTLE_QUIET_FRAMES 檔頭)
          const settled = await settleAfterInteraction(pg, { frames: TAB_SETTLE_QUIET_FRAMES, capMs: SETTLE_CAP_MS })
          const m = await pg.evaluate(DETECT)
          if (!m) continue
          const k = m.desc+'|'+m.size
          if (seen.has(k)) continue
          if (!settled.ok) {
            unsettled.set(k, `${m.desc.slice(0, 46)}:${SETTLE_CAP_MS}ms 內沒有連續 ${TAB_SETTLE_QUIET_FRAMES} 格靜止(DOM 變動或進行中的動畫打斷靜止 ${settled.lateChanges} 次)`)
            // 同一站最多等兩次(繞回來再給一次機會);仍等不到就不再每圈各等 SETTLE_CAP_MS —— 它已記成儀器失效
            const tries = (settleTries.get(k) ?? 0) + 1
            settleTries.set(k, tries)
            if (tries >= 2) seen.add(k)
            continue
          }
          unsettled.delete(k)
          seen.add(k); rows.push(m)
          // 無框站的承擔者證明:第一次抵達就量(聚焦前 = 上面走訪前的快照)。等邊框轉色的過渡跑完再取樣
          //(2026-09-08 坑:blur / focus 後立刻取樣量到過渡中間值,NumberInput 被誤判零差異)。
          // 抓不到聚焦前快照(元素是走訪途中才長出來的)或不是第一次被聚焦 → 留 'pending',走訪後用 blur → focus 退路量。
          if (m.carrier === 'pending') {
            await untilSettled(pg)
            const fa = await pg.evaluate((idx) => {
              const e = document.activeElement
              if (!e || e.getAttribute('data-fl-idx') !== String(idx)) return null
              const p = window.__pre?.get(e)
              if (!p || window.__focusCount?.get(e) !== 1) return null
              const names = p.chain.map((x) => (x === e ? '自己' : e.contains(x) ? '後代' : '祖先') + ':' +
                x.tagName.toLowerCase() + '.' + String(x.className).split(/\s+/).filter(Boolean).slice(0, 2).join('.'))
              return { before: p.vals, after: p.chain.map(window.__snapOne), names, hasAD: e.hasAttribute('aria-activedescendant') }
            }, m.flIdx)
            if (fa) { m.carrier = fa.hasAD ? ['(虛擬游標,另由 H1f 驗)'] : carrierDiff(fa.before, fa.after, fa.names); m.carrierProof = 'first-arrival' }
          }
          if (rows.length>=14) break
        }
        // 等不到穩態的站:量到的是過渡中的畫面,不能當證據(也不能默默略過)→ 儀器失效,點名該站
        if (unsettled.size) failures.push({ label, theme, storyId, reason: `${unsettled.size} 站在量測前沒有靜止 —— ${[...unsettled.values()].slice(0, 3).join(';')}` })
        // ── 承擔者證明(非同步,等 transition 穩態)────────────────────────
        // 無框元素在原始碼裡宣告了「承擔者是誰」,但宣告是人寫的。這裡去現場證明:
        // 聚焦前後,自己或鄰域(往上 5 層 + 往下 30 個後代)的**可見**樣式差異必須非空。
        // 主路徑在走訪裡(第一次抵達,見上);這裡只補走訪中沒證明到的站(元素走訪途中才長出來、或第一次抵達沒量到),
        // 用 blur → focus 重拍。「可見」要濾掉兩種假差異:(a) outline-style 是 none 時的 color/width 變化畫不出來;
        // (b) 過渡進行中的同色不同序列化(oklch ↔ oklab)。所以每次取樣前都等過渡跑完。
        const flCount = await pg.evaluate(() => window.__fl || 0)
        for (let n = 1; n <= flCount; n++) {
          if (rows.find((x) => x.flIdx === n)?.carrier !== 'pending') continue
          const sel = `[data-fl-idx="${n}"]`
          const exists = await pg.$(sel)
          if (!exists) continue
          await pg.evaluate((q) => {
            const e = document.querySelector(q); if (!e) return
            window.__chain = window.__chainOf(e)
            window.__target = e
          }, sel)
          const snap = () => pg.evaluate(() => window.__chain.map(window.__snapOne))
          await pg.evaluate(() => window.__target.blur()); await untilSettled(pg)
          const before = await snap()
          await pg.evaluate(() => window.__target.focus()); await untilSettled(pg)
          const after = await snap()
          const names = await pg.evaluate(() => window.__chain.map((e) =>
            (e === window.__target ? '自己' : window.__target.contains(e) ? '後代' : '祖先') + ':' +
            e.tagName.toLowerCase() + '.' + String(e.className).split(/\s+/).filter(Boolean).slice(0, 2).join('.')))
          const changed = carrierDiff(before, after, names)
          const hasAD = await pg.evaluate((q) => !!document.querySelector(q)?.hasAttribute('aria-activedescendant'), sel)
          // **用編號配對,不用順序** —— 走訪會去重(seen),順序對不上就會把甲的承擔者
          // 安到乙頭上(2026-09-08 第一版就這樣把選單鈕的承擔者安給了 AppShell 的 input)。
          const row = rows.find((x) => x.flIdx === n)
          if (row) row.carrier = hasAD ? ['(虛擬游標,另由 H1f 驗)'] : changed
        }
        for (const r of rows) if (r.carrier === 'pending') r.carrier = []

        // 一站都沒走到:先問「畫面上有沒有 Tab 該走得到的東西」,不直接當成「沒有問題」
        if (!rows.length) {
          const tabbable = await pg.evaluate(COUNT_TABBABLE)
          if (tabbable > 0) {
            failures.push({ label, theme, storyId, reason: `Tab 走訪 45 次沒抵達任何元素,但畫面上有 ${tabbable} 個可聚焦元素 —— 儀器沒在量` })
            continue
          }
          if (theme === 'light') noStations.push(`${label}(${storyId})`)
        }
        stations[theme] += rows.length
        report[key] = report[key] || { story: storyId }
        report[key][theme] = rows
      } catch (e) {
        failures.push({ label, theme, storyId, reason: '量測途中出錯:' + oneLine(e?.message ?? e) })
      }
    }
  }
  await pg.close()
} catch (e) { report404(); await br.close(); await server.stop(); throw e }
// Linux runner 沒有 TMPDIR 這個環境變數(只有 macOS 一定有),
// 直接串接會寫到字面上的 `undefined/clipdetect.json` 而整支掛掉 ——
// 這支被接進 CI 的第一次執行就是這樣紅的(2026-09-08)。用 os.tmpdir() 才可攜。
writeFileSync(join(tmpdir(), 'clipdetect.json'), JSON.stringify({ report, failures, noStations, stations }, null, 1))

let noFrame=0, clipped=0, ok=0
const noCarrier=[]
console.log('══ 沒有畫框的(可能是 WCAG 違規,也可能指示器在別的元素上)══')
for (const [c,v] of Object.entries(report)) {
  for (const r of (v.light||[])) if (!r.drawn && !r.boxShadow) {
    const who = Array.isArray(r.carrier) ? r.carrier : []
    const okCarrier = who.length > 0
    if (!okCarrier) noCarrier.push(`${c} ${r.desc.slice(0,50)} ${r.size}`)
    console.log(`  ${c.padEnd(18)} ${r.desc.slice(0,46)} ${r.size}  承擔者:${okCarrier ? who.slice(0,2).join(' / ') : '✗ 聚焦前後鄰域零差異'}`)
    noFrame++
  }
}
console.log('\n══ 框會被裁 / 會撞到鄰居 → 應改內描邊 ══')
for (const [c,v] of Object.entries(report)) {
  for (const r of (v.light||[])) if (r.drawn && !r.insetSite && r.problems.length) {
    console.log(`  ${c.padEnd(18)} ${r.desc.slice(0,44).padEnd(44)} ${r.style.padEnd(20)} ${r.problems.map(p=>p.kind+'('+p.detail+')←'+p.by.slice(0,26)).join(' ')}`); clipped++ }
}
// 反向:宣告了內描邊,但用往外的幾何重算也不會被裁 / 不會撞鄰居 → 這一站不需要往內
//
// **例外註冊表**:canonical 的判準是「這個元件在**規格允許的所有位置**裡有沒有一種是貼邊的」,
// 而這支閘一個 story 只看得到一種位置。所以「在這個 story 裡放得下」不必然是錯 ——
// 但必須在這裡寫下**另一個位置的實測數字**,否則就是憑印象翻內(行內動作鈕就是這樣錯了兩個月)。
const JUSTIFIED_INSET = [
  { comp: 'Tabs', match: /^button\[tab\]/, why:
    'TabsList 的 overflow=scroll / menu 兩種模式下,tab 高 = 可捲視窗高 → 實測上 0 / 下 1 / 左 0(2026-09-10,' +
    'overflow-scroll 與 overflow-menu 兩個 story);預設模式下四周有餘(最小 13)但同一個元件只有一種畫法' },
  { comp: 'FileUpload', match: /^div\[row\]/, why:
    '緊湊清單裡傳送中 / 失敗的列,列底就是進度條(下 0;2026-12-22 同一則範例第二、三列:列底 239.4 = 條底 239.4);' +
    '傳完的列沒有進度條、四周有餘,但同一份清單只有一種畫法(file-upload.spec.md「身分」那一段:同 FileItem 整列焦點框)' },
]
console.log('\n══ 宣告內描邊、但往外也放得下 → 應改回外描邊(判準:淨空 ≥ 4px)══')
const insetUnjustified = []
for (const [c,v] of Object.entries(report)) {
  for (const r of (v.light||[])) if (r.insetSite && !r.problems.length) {
    const waiver = JUSTIFIED_INSET.find((w) => w.comp === c.split('#')[0] && w.match.test(r.desc))
    if (waiver) { console.log(`  ${c.padEnd(18)} ${r.desc.slice(0,46)} ${r.size}  ← 已登記:${waiver.why.slice(0,60)}…`); continue }
    insetUnjustified.push(`${c} ${r.desc.slice(0,46)} ${r.size}`)
    console.log(`  ${c.padEnd(18)} ${r.desc.slice(0,46)} ${r.size}`)
  }
}
console.log('\n══ 深色主題下有無殘留白間隙(box-shadow 通道)══')
for (const [c,v] of Object.entries(report)) {
  for (const r of (v.dark||[])) if (r.boxShadow) console.log(`  ${c.padEnd(18)} ${r.desc.slice(0,44)} boxShadow=${r.boxShadow}`)
}
for (const v of Object.values(report)) for (const r of (v.light||[])) if (r.drawn && !r.problems.length) ok++
console.log(`\n合計:正常外描邊 ${ok} / 需改內描邊 ${clipped} / 無框 ${noFrame}`)
await br.close(); await server.stop()
// ── 儀器判定優先:沒量到的不准被讀成通過(三種模式一律)────────────────────
// 「量到」= 兩個主題都真的載入並走訪完(有結果才算),不是「沒有失敗紀錄」—— 沒掃也不會有失敗紀錄
const measured = TARGETS.filter((t) => Array.isArray(report[t.key]?.light) && Array.isArray(report[t.key]?.dark)).length
console.log(`量測涵蓋:${measured}/${TARGETS.length} 則 story 兩個主題都載入並走訪完;焦點站 light ${stations.light} / dark ${stations.dark}`)
if (noStations.length) console.log(`  渲染成功但畫面上沒有任何可聚焦元素(本閘對它們無裁決,不是通過):${noStations.join('、')}`)
const instrumentProblems = selfCheck.problems.length
  ? [...selfCheck.problems.map((p) => `儀器自檢 ${p}`), `全部 ${TARGETS.length} 則 story 未量(自檢沒過就不掃)`]
  : instrumentVerdict({ planned: TARGETS.length, failures, stations })
if (instrumentProblems.length) {
  console.error(`\n✗ 儀器失效 —— 以下 ${instrumentProblems.length} 項本閘沒有量到該量的東西。這不是產品裁決(元件不一定有問題),`)
  console.error('  但「沒量到」不等於「沒問題」,所以這次不能算通過(上面的清單與合計只涵蓋量到的部分):')
  instrumentProblems.forEach((p) => console.error('  ' + p))
  report404()
  process.exit(1)
}
// 基準線:1 站 —— AppShell 主側欄那則的表格,1440 寬時最後一欄表頭離可捲動區右緣只剩 2px,框的右邊被裁 2px
// (2026-12-22 量:表頭 999–1061、可捲動區右緣 1063;字與鈕都完整看得到,瀏覽器因此不會自己捲過去)。
if (SELFTEST) {
  console.log(noCarrier.length
    ? `\n✓ selftest:把焦點視覺全部釘死時,${noCarrier.length} 處承擔者證明確實變紅`
    : '\n✗ selftest:焦點視覺都釘死了卻還說找得到承擔者 —— 這一段的綠燈不算證據')
  if (!noCarrier.length) report404()
  process.exit(noCarrier.length ? 0 : 1)
}
// 反向檢查的對照組:把每一站都釘成內描邊,四周有空的那些就該被指名(否則這段的綠燈不算證據)
if (SELFTEST_INSET) {
  console.log(insetUnjustified.length
    ? `\n✓ selftest-inset:把所有焦點框釘成內描邊時,${insetUnjustified.length} 處被指名「其實放得下」`
    : '\n✗ selftest-inset:全部釘成內描邊了卻一處都沒指名 —— 反向檢查沒有在跑')
  if (!insetUnjustified.length) report404()
  process.exit(insetUnjustified.length ? 0 : 1)
}
if (noCarrier.length) {
  console.error(`\n✗ ${noCarrier.length} 處沒有框、而且聚焦前後鄰域零差異 —— 宣告的承擔者其實沒在畫:`)
  noCarrier.forEach((n) => console.error('  ' + n))
  report404()
  process.exit(1)
}
const BASELINE = 1
if (clipped > BASELINE) { console.error(`\n✗ 有 ${clipped} 站的焦點框會被裁或撞到鄰居(基準線 ${BASELINE})`); report404(); process.exit(1) }
// 反向門檻:2026-09-10 起 0 —— 行內動作鈕 / DataTable 排序表頭 / Calendar 日期格改回外描邊、Tabs 登記例外之後,
// DS 內每一處 `focus-ring-inset` 都是真的貼邊(選單項 / 事件方塊 / Tag 移除鈕 / 捲動模式的 tab…)。
// 有新的一站被指名而且不在 JUSTIFIED_INSET,就是又有人憑印象翻內。
const BASELINE_INSET = 0
if (insetUnjustified.length > BASELINE_INSET) {
  console.error(`\n✗ 有 ${insetUnjustified.length} 站宣告內描邊、但四周其實放得下(基準線 ${BASELINE_INSET})——` +
    ' 依 focus-canonical「問題二」預設往外;真的貼邊請附實測數字')
  insetUnjustified.forEach((n) => console.error('  ' + n))
  report404()
  process.exit(1)
}
console.log('✓ 焦點框幾何全部正確(含「宣告內描邊是否必要」的反向驗證)')
