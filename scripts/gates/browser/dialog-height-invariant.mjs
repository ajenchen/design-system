#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#高度 「上限   = maxHeight 有值 ? min(可用高, maxHeight) : 可用高」
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#高度 「**判準是時間維度,不是當下看起來有幾行**:從開啟到關閉,內容高度會不會因為使用者的操作與互動而改變?」
 * Dialog 高度不變式(2026-09-11)
 *
 * user 逐字:「基本上都會有一個小於視窗高度的最大高度,可由消費者定義,預設最大高度會是視窗高度減去其上下 padding,
 * 為了讓 header 和 footer 可以在大部分的情況都是露出的,然後 dialog 實際的高度會分成隨著內容長高或是會填滿視窗高度兩種,
 * 但基本上高度都不會超過最大高度,同時我們也有定義過,當開啟 dialog 到關閉之期間,內容的高度不會因為使用者的操作和
 * 互動導致高度變化的話,那該 modal 就是隨著內容長高,否則就是填滿視窗那種」。
 *
 * 這支閘把上面那段變成可判定的斷言。四條不變式:
 *   H1 兩種模式回報**同一個**最大高度上限(上限只有一條公式,不是各給各的)
 *   H2 上限 = 視窗高 − inset×2,且**小於視窗高**
 *   H3 `height="hug"` 真的隨內容長高(內容少就矮),`fill` 不隨內容變
 *   H4 `maxHeight` 只能更矮:傳比視窗大的值不得超過視窗;傳小的值要生效
 *   H5 所在區塊變矮(240)時「內容溢出走 body 捲動」(`dialog.spec.md`「父層契約」逐字)——**每一支 dialog story** 都要
 *      (所在區塊 = 上限公式 min(100svh, 所在區塊高) − inset×2 的那個區塊:一般是視窗;放在 portalContainer 舞台裡的 dialog
 *       把視窗調高到舞台高 = 240 再量、印出舞台高 —— 2026-11-29 前一律量視窗 240,舞台裡的 dialog 被量成更矮的區塊,M37)
 *      (a) 沒有任何後代畫到容器外(容器自己 `overflow: hidden`,對齊 `overlay-surface.tsx#SurfaceBody`
 *          明文要求的父層契約:「parent…是 flex flex-col + max-h + overflow-hidden」)
 *      (b) 內容搆得到:**每一個**捲動區 `scrollHeight > clientHeight` 時,各自捲到底之後,那個捲動區裡最後一個互動元素要完整可見
 *          (不超出捲動區與容器);捲動區外最後一個互動元素(頁腳按鈕)不超出容器。2026-11-26 前只捲第一個捲動區、量整個對話框最後一個
 *          互動元素,兩欄 dialog(每欄自帶捲動區)會量錯欄 —— 捲左欄、量右欄。
 *      H5 是 2026-09-12 user 截圖「dialog body 內容超出容器」的防線。當時 H1-H4 全綠 ——
 *      因為它們只測 dialog **自己**的高度,沒測「dialog 與 body 之間夾了別的 wrapper」的情形。
 *      根因:Tabs Root 是裸 `display:block` + `min-height:auto`,在受限的 flex column 裡收縮不了。
 *   H6 開著時內容會變的對話框,**操作之後外框一像素都不動**(`dialog.spec.md`「高度軸」:內容高度會變 → `fill`)。user 2026-12-24 看「新增成員」:
 *      「新增成員對話框是固定高度嗎？應該要是，對吧？因為field的高度不定，如果不固定高度就會跳動？」——H1–H5 只量開起來那一刻,量不到這件事。
 *      兩個場景照使用者的順序真的操作:新增成員(專案設定 → 成員 → 新增成員,選 0 → 3 → 8 個人,標籤換行、欄位長高)、
 *      指令面板(打字剩幾項 → 剩一項 → 沒有結果 → 清空;搜尋列的上緣也不能動)。
 *      每個場景同一趟自帶對照:把外框改成隨內容(`height: auto` = `hug`)再走一遍,必須量得到外框變了;量不到 = 內容根本沒變高變矮,這一格沒有判別力,判紅。
 *      只跑這一條:`--only=h6`(約 15 秒;本機改這兩個對話框時用,CI 一律整支跑)。
 *
 * 對照組(`--selftest`):把送出的 bundle 裡的上限拿掉 → 量「上限在」的三條(CAP_ROWS)必須**每一條**都紅,只紅其中一兩條不算。
 *   只開 H1–H4 用的兩支 story:拿掉上限後 dialog 高 99904px,H5 的溢出條件永遠觸發不了,掃它什麼都判不出來(H5 自己的對照組 = `--selftest-h5`)。
 *   H4 不在必紅清單:它在頁面內自己寫死 `min(calc(100svh - 96px), …)`,拿掉 bundle 的上限動不到它。
 *
 * 開 story(2026-09-25 起):lib/launch-browser.mjs 的 openStory(全部瀏覽器閘共用的唯一實作)——
 *   Storybook 回報渲染完成(含 play)+ render-health(+ 被點的觸發鈕本身 / H5 另等版面連續 5 影格靜止)才開始操作。
 *   取代原本「load + 等根節點有子元素 + 各步 `.catch(() => {})`」:舊寫法在 story 載不起來時 H1–H4 會變成
 *   「前提失敗」—— 而 `--selftest` 把任何 fail 都讀成「對照組如預期紅了」,H5 則把載不起來的 story 靜靜 `continue` 掉。
 *   現在 story 開不起來 = 儀器失效:點名 story、附同源 404、exit 1(不用 2:lib/gate-selftest-meta.mjs 在 2026-09-25 修正前把 exit 2 讀成「環境起不來 → 略過」,沒量到會被 meta-test 當成綠),不是產品裁決,任何模式下都不算對照組成功;
 *   dialog 沒開起來的前提失敗在對照組模式下也不算「紅得對」。H5 裡「前兩顆鈕都開不出 dialog」的 story 照舊不適用,
 *   但改成具名列出(沒量到要看得見)。
 *
 *   node scripts/gates/browser/dialog-height-invariant.mjs [--build=<dir>] [--selftest | --selftest-h5 | --only=h6]
 */
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launchBrowser, openStory, requireStorybookBuild, settleAfterInteraction, StoryRenderInstrumentError } from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
const BUILD = arg('build', join(REPO, 'storybook-static'))
const SELFTEST = process.argv.includes('--selftest')
// H5 需要**自己的**對照組:上面那個 --selftest 會把高度上限拿掉,dialog 變成 99904px 高,
// 那樣任何內容都不會溢出,H5 的條件永遠觸發不了(2026-09-12 實測 溢出數 恆為 0)。
// --selftest-h5 保留上限,只還原本次的兩個修法(容器 overflow + Tabs Root 的 flex),
// 讓 H5 面對的是 bug 當時的真實形狀。兩個對照組在 CI 都要跑。
const SELFTEST_H5 = process.argv.includes('--selftest-h5')
/** 本機快跑:只跑 H6(CI 不帶這個旗標) */
const ONLY_H6 = arg('only', '') === 'h6'
const VH = 800
const INSET = 48
/** --selftest 要從送出的 bundle 拿掉的那段高度上限字面(tokens/elevation/overlay-geometry.ts MODAL_BLOCK_HEIGHT,2026-11-24 前是 dialog.tsx DIALOG_BLOCK_HEIGHT;2026-11-15 前是 `calc(100svh - `) */
const DIALOG_HEIGHT_CAP = 'min(100svh, 100%)'
const AVAILABLE = VH - INSET * 2 // 704
/** `--selftest` 拿掉上限之後必須紅的斷言(ck 名稱的開頭);少一條 = 那一條對「上限不見了」沒有判別力 */
const CAP_ROWS = ['H2 上限', 'H3 fill', 'H2 兩種模式都沒有溢出視窗']

// 沒有建置 → MISSING-BUILD exit 2(缺前置;lib/launch-browser.mjs 的共用標記,gate-selftest-meta 認得)。原本直接 ENOENT 崩掉。
requireStorybookBuild(join(BUILD, 'index.json'))
const server = await startA11yStaticServer({ rootDirectory: BUILD, defaultFile: 'iframe.html' })
const browser = await launchBrowser()
let fail = 0
/** 紅了的斷言名稱(對照組照名字對 CAP_ROWS) */
const red = []
let patchedChunks = 0
let routeRetries = 0   // --selftest 轉送 .js 時重送的次數(印在結尾,讓「靠重送才過」看得見)
let h5CheckedTotal = 0
let h5BadTotal = 0
/** story 開不起來(儀器失效,不是產品裁決)的紀錄;任何模式下都 exit 1,而且先於對照組判定。 */
const instrumentFails = []
/** 「兩支 story 的 dialog 都開得起來」前提;對照組模式下前提沒成立 = 什麼都沒驗到,不得算成「紅得對」。 */
let preconditionOk = true
const ck = (name, ok, detail = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' | ' + detail : ''}`); if (!ok) { fail++; red.push(name) } }
const storyUrl = (id) => `${server.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`
const recordInstrument = (id, error) => {
  if (!(error instanceof StoryRenderInstrumentError)) throw error
  console.log(`✗ ${error.message}`)
  instrumentFails.push({ id, detail: error.detail })
}

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: VH } })
  if (SELFTEST && !SELFTEST_H5) {
    // 把兩種模式共用的上限拿掉(`calc(min(100svh, 100%) - …)` 的上限那段換成一個永遠夾不住的值)。
    // **路由所有 .js 不是只路由 dialog-*.js**(2026-09-11):CI 的 chunk 切法跟本機不同,
    // 只比對檔名會整個漏掉 —— 那一跑對照組沒生效、`fail` 是 0,腳本卻印「如預期紅」並 exit 1(訊息與事實相反)。
    await page.route((u) => u.pathname.endsWith('.js'), async (route) => {
      // 轉送請求本身失敗(2026-09-25 本機實測一次 `route.fetch: read ECONNRESET`;成因未證實,推測是靜態站 keep-alive 閒置關閉與重用的競態)時,
      // 原本是未接住的 rejection、整支閘崩掉。GET 重送一次;還是失敗就讓瀏覽器看到這支 script 載入失敗 ——
      // 屬於正在開的 story 時 openStory 會以「關鍵資源失敗」判儀器失效並點名,不會被讀成「對照組紅了」,也不會崩。
      let res, body
      const fetchBody = async () => { res = await route.fetch(); body = await res.text() }
      try { await fetchBody() } catch {
        routeRetries++
        try { await fetchBody() } catch { return route.abort('failed').catch(() => {}) }
      }
      // 2026-11-15(A18)起可用高 = `calc(min(100svh, 100%) - …)`(overlay-geometry.ts MODAL_BLOCK_HEIGHT,2026-11-24 前在 dialog.tsx:所在區塊高與 svh 取小);
      // 換掉的是這一段字串 —— 不論打包時常數有沒有被內聯進模板字串,字面都還在
      if (body.includes(DIALOG_HEIGHT_CAP)) { patchedChunks++; body = body.split(DIALOG_HEIGHT_CAP).join('100000px') }
      return route.fulfill({ response: res, body, headers: { ...res.headers(), 'content-type': 'application/javascript' } })
        .catch(() => route.abort('failed').catch(() => {}))   // 頁面已換頁 / 請求已取消:同上,交給 openStory 判定,不讓閘崩掉
    })
  }
  /** 開啟指定 story 的 dialog,回傳幾何。story 以 trigger 開啟;openArgs 用 Storybook args 覆寫 DialogContent 的 prop 做不到,
   *  所以 H1/H4 改用「在頁面內直接改 inline style 的對照」——不動元件、只驗上限有沒有效。
   *  dialog 沒開起來回 null(產品前提失敗);story 本身開不起來丟 StoryRenderInstrumentError(儀器失效)。 */
  const open = async (id) => {
    // **等元素,不等 networkidle**(2026-09-22,M32 第四問同族,本輪已修過 action-bar-toolbar /
    // agent-fab-drag-click / overlay-detached-anchor / data-table-fast-scroll 四支)。
    // 這兩支 story 的頭像來自 i.pravatar.cc;CI 上該主機慢或不通時「網路安靜」永遠等不到,
    // 正式車道在第一個 open() 就 120 秒 TimeoutError 崩掉 —— 而 H5 那段早就改成 `load` + 等根節點。
    // 「網路安靜」是「畫面就緒」的代理;直接等要用的元素:openStory 等渲染完成 + render-health + 可見的觸發鈕本身
    // (`button` 的第一個可能是 Storybook 注入的隱藏元素,實測「element is not visible」,所以等 `:visible`),點了再等 dialog 出現。
    await openStory(page, storyUrl(id), { waitFor: '#storybook-root button:visible', navigationTimeoutMs: 60_000, notFound: server.notFound })
    const trigger = page.locator('#storybook-root button:visible').first()
    // 點不動 / dialog 沒出現 → 回 null,由「前提:dialog 開得起來」那條判紅(那是產品側的事,不是儀器)
    await trigger.click({ timeout: 10_000 }).catch(() => {})
    await page.locator('[role="dialog"]').first().waitFor({ state: 'attached', timeout: 10_000 }).catch(() => {})
    // 元素出現後的版面穩定(Radix 開啟動畫 + 上限 calc):2026-09-25 起等「連續 10 個影格靜止」(settleAfterInteraction,
    // 與 openStory 同一份判定),不再固定睡 300ms —— 慢的機器上 300ms 會量到開啟動畫中途的高度(待辦總帳 C5)。
    const settled = await settleAfterInteraction(page, { frames: 10 })
    if (!settled.ok) {
      throw new StoryRenderInstrumentError({ storyId: id, kind: 'dom-not-settled',
        reason: `點開 dialog 之後 ${settled.framesWaited} 格內版面沒有靜止(變動 ${settled.lateChanges} 次),量不到穩態高度`, failedRequests: [] })
    }
    return page.evaluate(() => {
      const d = document.querySelector('[role="dialog"]')
      if (!d) return null
      const cs = getComputedStyle(d)
      const body = d.querySelector('[data-dialog-body]')
      // 上限的**像素值**:2026-11-15(A18)起上限式子含所在區塊的百分比(`min(100svh, 100%)`),computed max-height 回的是
      // 未解開的 calc 字串、不是 px —— parseFloat 會得 NaN。把同一個上限套到一個與對話框同一個所在區塊的 fixed 探針上量出實際高(M32:量像素)。
      const probe = document.createElement('div')
      probe.style.cssText = `position:fixed;left:0;top:0;width:1px;visibility:hidden;pointer-events:none;height:${cs.maxHeight}`
      d.parentElement.appendChild(probe)
      const maxHpx = Math.round(probe.getBoundingClientRect().height)
      probe.remove()
      return { h: Math.round(d.getBoundingClientRect().height), top: Math.round(d.getBoundingClientRect().top),
        bottom: Math.round(d.getBoundingClientRect().bottom), maxH: cs.maxHeight, maxHpx, cssH: cs.height,
        bodyScroll: body ? body.scrollHeight : null }
    })
  }

  const P = 'design-system-components-dialog-展示'
  // ── H6:開著時內容會變的對話框,操作之後外框(指令面板再加搜尋列的上緣)一像素都不動 ──
  // `--selftest` / `--selftest-h5` 不跑:那兩趟改的是別條的上限與溢出,H6 的對照自己帶在同一趟裡(檔頭 H6)。
  const topDialog = () => page.locator('[role="dialog"]').last()
  /** 等版面靜止後量外框(track = 另外要盯上緣的元素) */
  const frameOf = async (id, track) => {
    const settled = await settleAfterInteraction(page, { frames: 10 })
    if (!settled.ok) throw new StoryRenderInstrumentError({ storyId: id, kind: 'dom-not-settled', reason: `H6 操作之後 ${settled.framesWaited} 格內版面沒有靜止`, failedRequests: [] })
    return topDialog().evaluate((el, sel) => {
      const r = el.getBoundingClientRect()
      const px = (v) => Math.round(v * 10) / 10
      const t = sel ? el.querySelector(sel) : null
      return `${px(r.left)},${px(r.top)} ${px(r.width)}×${px(r.height)}${sel ? ` 搜尋列上緣 ${t ? px(t.getBoundingClientRect().top) : '找不到'}` : ''}`
    }, track ?? null)
  }
  const pickPeople = (upTo) => async () => {
    await topDialog().getByRole('combobox').first().focus()
    await page.keyboard.press('Enter')
    const options = page.getByRole('option')
    await options.first().waitFor({ state: 'visible', timeout: 10_000 })
    for (let i = 0; i < upTo; i++) if ((await options.nth(i).getAttribute('aria-selected')) !== 'true' && (await options.nth(i).getAttribute('aria-checked')) !== 'true') await options.nth(i).click()
    await page.keyboard.press('Escape')
    await options.first().waitFor({ state: 'hidden', timeout: 10_000 })
  }
  const typeCommand = (text) => async () => { await topDialog().locator('input').first().fill(text) }
  const H6_SCENES = [
    { name: '新增成員', id: `${P}--with-tabs-in-header`,
      openIt: async () => { await page.locator('#storybook-root button:visible').first().click(); await page.getByRole('tab', { name: '成員' }).click(); await page.getByRole('button', { name: '新增成員' }).click(); await topDialog().getByRole('heading', { name: '新增成員' }).waitFor({ timeout: 10_000 }) },
      steps: [['選 0 個人', async () => {}], ['選 3 個人', pickPeople(3)], ['選 8 個人', pickPeople(8)]] },
    { name: '指令面板', id: 'design-system-internal-command-展示--command-palette', track: '[cmdk-input-wrapper]',
      openIt: async () => { await page.locator('#storybook-root button:visible').first().click(); await topDialog().locator('input').first().waitFor({ timeout: 10_000 }) },
      steps: [['剛開', async () => {}], ['打字剩幾項', typeCommand('iss')], ['剩一項', typeCommand('偏好')], ['沒有結果', typeCommand('會議室')], ['清空', typeCommand('')]] },
  ]
  const walkScene = async (scene, hug) => {
    await openStory(page, storyUrl(scene.id), { waitFor: '#storybook-root button:visible', navigationTimeoutMs: 60_000, notFound: server.notFound })
    if (hug) await page.addStyleTag({ content: '[role="dialog"]{height:auto !important}' })
    await scene.openIt()
    const seen = []
    for (const [label, act] of scene.steps) { await act(); seen.push([label, await frameOf(scene.id, scene.track)]) }
    return seen
  }
  if (!SELFTEST && !SELFTEST_H5) for (const scene of H6_SCENES) {
    let fixed, hugged
    try { fixed = await walkScene(scene, false); hugged = await walkScene(scene, true) } catch (error) {
      if (error instanceof StoryRenderInstrumentError) { recordInstrument(scene.id, error); continue }
      const detail = `H6 走不完「${scene.name}」:${String(error?.message ?? error).split('\n')[0]}`
      console.log(`✗ INSTRUMENT-FAIL story「${scene.id}」沒有量到 —— ${detail}。這是儀器失效(沒量到),不是產品裁決`)
      instrumentFails.push({ id: scene.id, detail })
      continue
    }
    const kinds = (rows) => new Set(rows.map(([, frame]) => frame)).size
    const show = (rows) => rows.map(([label, frame]) => `${label} ${frame}`).join(' / ')
    ck(`H6 ${scene.name}:操作之後外框一像素都不動`, kinds(fixed) === 1 && !fixed[0][1].includes('找不到'), show(fixed))
    ck(`H6 ${scene.name}的對照:外框改成隨內容,量得到跳動`, kinds(hugged) > 1, show(hugged))
  }
  if (ONLY_H6) { await browser.close(); await server.stop(); for (const f of instrumentFails) console.log(`✗ 儀器失效:${f.id}:${f.detail}`); console.log(fail || instrumentFails.length ? '\n✗ H6 未通過' : '\n✓ H6 通過(只跑這一條,不算整支通過)'); process.exit(fail || instrumentFails.length ? 1 : 0) }
  const tryOpen = async (id) => { try { return { r: await open(id) } } catch (error) { recordInstrument(id, error); return { instrument: true } } }
  const shortOpen = await tryOpen(`${P}--destructive`)     // 確認刪除:一句話 → hug
  const longOpen = await tryOpen(`${P}--settings-sub-page`)     // 個人設定:開著的時候會換分類 → fill;「通知」只有幾列設定,比上限矮
  const short = shortOpen.r ?? null, longC = longOpen.r ?? null
  const h1to4 = !shortOpen.instrument && !longOpen.instrument   // 儀器失效時 H1–H4 一條都不判(沒量到 ≠ 產品壞)
  if (h1to4) {
    preconditionOk = !!short && !!longC
    ck('前提:兩支 story 的 dialog 都開得起來', preconditionOk, JSON.stringify({ short: short?.h, long: longC?.h }))
  }

  if (h1to4 && short && longC) {
    ck(`H1 兩種模式回報同一個上限(hug=${short.maxH} / fill=${longC.maxH})`, short.maxH === longC.maxH, `${short.maxH} vs ${longC.maxH}`)
    const capPx = short.maxHpx
    ck(`H2 上限 = 視窗高 − inset×2 = ${AVAILABLE}px,且 < 視窗高 ${VH}px`,
       Math.abs(capPx - AVAILABLE) <= 1 && capPx < VH && longC.maxHpx === capPx, `量到 ${capPx}px(hug)/ ${longC.maxHpx}px(fill);式子 ${short.maxH}`)
    ck('H3 hug 真的隨內容長高(確認框遠矮於上限)', short.h < AVAILABLE * 0.6, `確認框 ${short.h}px vs 上限 ${AVAILABLE}px`)
    ck('H3 fill 不隨內容變(只有幾列設定 = 上限)', Math.abs(longC.h - AVAILABLE) <= 2, `個人設定 ${longC.h}px`)
    ck('H2 兩種模式都沒有溢出視窗', short.top >= 0 && short.bottom <= VH && longC.top >= 0 && longC.bottom <= VH,
       JSON.stringify({ hug: [short.top, short.bottom], fill: [longC.top, longC.bottom] }))
  }

  // H4:maxHeight 只能更矮 —— 在頁面內直接套 inline style 模擬 consumer 傳值,驗 min() 的方向
  const h4 = !h1to4 ? null : await page.evaluate((available) => {
    const d = document.querySelector('[role="dialog"]')
    if (!d) return null
    const before = Math.round(d.getBoundingClientRect().height)
    d.style.maxHeight = `min(calc(100svh - 96px), 320px)`
    d.style.height = `min(calc(100svh - 96px), 320px)`
    const smaller = Math.round(d.getBoundingClientRect().height)
    d.style.maxHeight = `min(calc(100svh - 96px), 5000px)`
    d.style.height = `min(calc(100svh - 96px), 5000px)`
    const bigger = Math.round(d.getBoundingClientRect().height)
    return { before, smaller, bigger, available }
  }, AVAILABLE)
  if (h4) {
    ck('H4 傳更矮的 maxHeight 會生效(320px)', Math.abs(h4.smaller - 320) <= 2, JSON.stringify(h4))
    ck(`H4 傳比視窗大的 maxHeight 仍被視窗夾住(≤ ${AVAILABLE}px)`, h4.bigger <= AVAILABLE + 1, JSON.stringify(h4))
  }
  // ── H5:視窗變矮 → body 內捲,不外溢、不失聯 ──
  // 掃全部 dialog / sheet story(不是只掃幾支範例):這個 bug 的形狀就是「某個 consumer 的組合
  // 在中間夾了一層不能收縮的 wrapper」,只有全掃才抓得到。
  // `--selftest`(拿掉上限)不掃 H5:那一趟 H5 判不出東西(檔頭「對照組」)
  const h5Skipped = SELFTEST && !SELFTEST_H5
  const index = JSON.parse(await (await fetch(`${server.origin}/index.json`)).text())
  const overlayIds = h5Skipped ? [] : Object.entries(index.entries)
    .filter(([id, e]) => e.type === 'story' && /(dialog|sheet)/i.test(id))
    .map(([id]) => id)
  let h5Checked = 0
  const h5Bad = []
  const h5NoDialog = []
  for (const id of overlayIds) {
    for (const vh of [240]) { // 240 是最嚴苛的一檔;跑兩檔只是把同一條斷言重跑一次,CI 時間卻加倍
      await page.setViewportSize({ width: 1280, height: vh })
      // 渲染完成(含 play)+ render-health + 版面連續 5 影格靜止(defaultOpen 的 dialog 開啟過渡也要走完才量)。
      // 取代原本「load + 等根節點有子元素(5 秒逾時被吞)+ 固定睡 150ms」:story 載不起來時舊寫法會靜靜 continue 掉。
      try {
        await openStory(page, storyUrl(id), { settleFrames: 5, navigationTimeoutMs: 60_000, notFound: server.notFound })
      } catch (error) { recordInstrument(id, error); continue }
      // H5 的對照組:把 2026-09-12 的兩個修法同時還原 —— 容器 overflow 放開 + Tabs Root 退回裸 block。
      // 少了這一步,H5 的綠燈只證明「現在沒壞」,不證明「壞了會被抓到」。
      if (SELFTEST_H5) await page.addStyleTag({ content: '[role="dialog"]{overflow:visible !important} [data-orientation][dir]{display:block !important}' })
      // 開啟:優先點 story 自己的觸發鈕(排除 Storybook 自身的控制項)
      // 只點 story 根容器裡的按鈕(Storybook 自己的控制項在根容器外),最多兩顆:
      // 原本掃全頁 4 顆 × 1.5s,在「這支沒有 dialog」時純粹是空等,整條 H5 從 1 分鐘變 6 分鐘。
      // 2026-09-25(待辦總帳 C5,M37「沒觀察到 ≠ 沒發生」):原本「點一下(700ms 逾時、失敗吞掉)→ 固定睡 180ms → 看有沒有
      // dialog」—— 慢的機器上 180ms 內還沒掛上,這支就被記成「沒開出 dialog 而不適用」,H5 覆蓋率靜默縮水。
      // 現在只點看得見、沒停用的按鈕;點擊失敗 = 儀器失效(點名);點完等版面連續 10 個影格靜止(settleAfterInteraction,
      // 用影格不用毫秒)再判斷 —— 靜止後仍沒有 dialog 才是可靠的「這顆鈕不開 dialog」。
      // 2026-11-05(整合):Playwright 的 :visible 只看外框非空,把「滑過才出現」的鈕(DataTable 表頭的欄位選單:外層 w-0 opacity-0,
      // 滑過表頭才 w-auto)也算看得見;點它時滑鼠一移上表頭它就展開、位置跑掉 → 點擊逾時被記成儀器失效(data 家族加了欄位選單之後,
      // 兩則試算表 story 在 data 家族自己的 HEAD 上就這樣)。改成只挑**使用者現在看得到、點得到**的鈕:捲進視窗後
      // checkVisibility(含 opacity)且中心點命中的就是它自己(M37:Playwright 的 visible ≠ 使用者看得到);仍是最多兩顆。
      const candidates = await page.locator('#storybook-root button:visible:not([disabled]):not([aria-disabled="true"])').all().catch(() => [])
      const triggers = []
      for (const c of candidates) {
        if (triggers.length >= 2) break
        const reachable = await c.evaluate((el) => {
          el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
          if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false
          const r = el.getBoundingClientRect()
          const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
          return !!hit && (hit === el || el.contains(hit))
        }).catch(() => false)
        if (reachable) triggers.push(c)
      }
      let triggerFailure = null
      for (const t of triggers) {
        if (await page.locator('[role="dialog"]').count() > 0) break
        try { await t.click({ timeout: 10_000 }) } catch (error) { triggerFailure = `點觸發鈕失敗(看得見、沒停用):${String(error?.message ?? error).split('\n')[0]}`; break }
        const settled = await settleAfterInteraction(page, { frames: 10 })
        if (!settled.ok) { triggerFailure = `點觸發鈕之後 ${settled.framesWaited} 格內版面沒有靜止(變動 ${settled.lateChanges} 次)`; break }
      }
      if (triggerFailure) {
        console.log(`✗ INSTRUMENT-FAIL story「${id}」沒有量到 —— ${triggerFailure}。這是儀器失效(沒量到),不是產品裁決`)
        instrumentFails.push({ id, detail: triggerFailure })
        continue
      }
      // 「240」量的是 dialog 的**所在區塊高**,不是視窗高(2026-11-29,M37):上限公式 = min(100svh, 所在區塊高) − inset×2
      //(dialog.spec.md「Viewport Inset」與「最大高度」)。一般 dialog 的所在區塊就是視窗;放在 portalContainer 舞台裡的
      //(帶 transform 的祖先 = fixed 的包含塊,例:AppShell 並存定位框),視窗 240 時舞台只剩視窗扣掉頁面外框 —— 那是把視窗高當成所在區塊高。
      // 所以舞台比視窗矮時,把視窗調高到舞台高 = 240 再量,每則印出舞台高;舞台不比視窗矮 = 視窗就是所在區塊,照舊。
      const stageHeight = () => page.evaluate(() => {
        const c = document.querySelector('[role="dialog"]')
        // 只有 position:fixed 的 dialog(DS Dialog / Sheet 的本體)才有「包含塊 = 帶 transform 的祖先」這回事;
        // 錨定浮層的 role=dialog(Popover 等)由 Popper 外層的 transform 定位,那不是所在區塊
        if (!c || getComputedStyle(c).position !== 'fixed') return null
        for (let n = c.parentElement; n && n !== document.documentElement; n = n.parentElement) {
          const cs = getComputedStyle(n)
          if (cs.transform !== 'none' || cs.filter !== 'none' || cs.perspective !== 'none' || /paint|layout|strict|content/.test(cs.contain) || /transform|filter/.test(cs.willChange)) return n.getBoundingClientRect().height
        }
        return null
      })
      let stage = await stageHeight().catch(() => null)
      if (stage != null && stage < vh - 1) {
        let usedVh = vh
        for (let k = 0; k < 4 && stage != null && Math.abs(stage - vh) > 1; k++) {
          usedVh = Math.round(usedVh + (vh - stage))
          await page.setViewportSize({ width: 1280, height: usedVh })
          await settleAfterInteraction(page, { frames: 10 })
          stage = await stageHeight().catch(() => null)
        }
        console.log(`   H5 舞台裡的 dialog:${id.replace(/^design-system-[a-z]+-/, '')} 舞台高 ${stage == null ? '量不到' : Math.round(stage)}(視窗調到 ${usedVh})`)
        if (stage == null || Math.abs(stage - vh) > 1) {
          const detail = `H5 舞台高調不到 ${vh}(實得 ${stage == null ? '量不到' : Math.round(stage)})`
          console.log(`✗ INSTRUMENT-FAIL story「${id}」沒有量到 —— ${detail}。這是儀器失效(沒量到),不是產品裁決`)
          instrumentFails.push({ id, detail })
          continue
        }
      }
      let r
      try { r = await page.evaluate(async () => {
        const c = document.querySelector('[role="dialog"]')
        if (!c) return null
        const cr = c.getBoundingClientRect()
        const outside = [...c.querySelectorAll('*')].filter((n) => {
          const b = n.getBoundingClientRect()
          if (b.height <= 0 || b.width <= 0) return false
          // 捲動區「裡面」的內容捲出視野是正常的,只算畫在**容器外**又沒有祖先在裁切的
          let p = n.parentElement
          while (p && p !== c) { if (getComputedStyle(p).overflowY !== 'visible') return false; p = p.parentElement }
          return b.bottom > cr.bottom + 1 || b.top < cr.top - 1
        })
        // 每一個捲得動的捲動區各自捲到底,量「那個捲動區裡」最後一個互動元素(2026-11-26 起;兩欄 dialog 每欄自帶捲動區,
        // overlay-surface.spec.md「兩欄 dialog 組合 canonical」第 1 條)。修前只捲第一個捲動區、卻量整個對話框最後一個互動元素:
        // 「超大檔位:兩欄個人設定」捲的是左欄、量的是右欄最後一個開關 → 量具自己造出的紅。單一捲動區的 dialog 照舊:
        // 捲動區最後一個互動元素 = 原本量的那一個(頁腳的按鈕在捲動區外,下方另量,與修前相同)。
        let reachable = true
        const ITEMS = 'input,button,label,a'
        for (const vp of c.querySelectorAll('[data-radix-scroll-area-viewport]')) {
          if (!(vp.scrollHeight > vp.clientHeight + 1)) continue
          vp.scrollTop = vp.scrollHeight
          const last = [...vp.querySelectorAll(ITEMS)].pop()
          if (last) { const lb = last.getBoundingClientRect(); reachable = reachable && lb.bottom <= Math.min(cr.bottom, vp.getBoundingClientRect().bottom) + 1 }
        }
        const lastOverall = [...c.querySelectorAll(ITEMS)].pop()
        if (lastOverall && !lastOverall.closest('[data-radix-scroll-area-viewport]')) { const lb = lastOverall.getBoundingClientRect(); reachable = reachable && lb.bottom <= cr.bottom + 1 }
        // 內容放得下時外框可以不裁(styles/base.css「浮層外框」),放不下就一定要裁:現在不裁的,把外框壓到比標題列還矮(24)、等它重量,再讀一次
        if (getComputedStyle(c).overflowY === 'visible') {
          const { maxHeight, height } = c.style
          c.style.maxHeight = c.style.height = '24px'
          for (let k = 0; k < 4; k++) await new Promise((done) => requestAnimationFrame(done))
          const squeezed = getComputedStyle(c).overflowY
          c.style.maxHeight = maxHeight; c.style.height = height
          return { 溢出數: outside.length, 可達: reachable, 容器overflow: squeezed }
        }
        return { 溢出數: outside.length, 可達: reachable, 容器overflow: getComputedStyle(c).overflowY }
      }) } catch (error) {
        // 量測本身丟例外(頁面在量的途中換掉 / 崩潰)= 沒量到,不是「這支沒有 dialog」
        const detail = `H5 量測丟例外:${String(error?.message ?? error).split('\n')[0]}`
        console.log(`✗ INSTRUMENT-FAIL story「${id}」沒有量到 —— ${detail}。這是儀器失效(沒量到),不是產品裁決`)
        instrumentFails.push({ id, detail })
        continue
      }
      // 前兩顆鈕都開不出 dialog(這支 story 沒有 dialog 觸發鈕)= 不適用;具名記下,不默默略過
      if (!r) { h5NoDialog.push(id); continue }
      h5Checked++
      if (process.env.H5_DEBUG) console.log('   [H5]', id, JSON.stringify(r))
      if (r.溢出數 > 0 || !r.可達 || r.容器overflow === 'visible') h5Bad.push({ id, vh, ...r })
    }
  }
  await page.setViewportSize({ width: 1280, height: VH })
  if (!h5Skipped) console.log(`   H5 沒開出 dialog 而不適用的 story(${h5NoDialog.length}):${h5NoDialog.map((x) => x.replace(/^design-system-[a-z]+-/, '')).join(', ') || '(無)'}`)
  h5CheckedTotal = h5Checked; h5BadTotal = h5Bad.length
  if (!h5Skipped) ck(`H5 視窗變矮時內容不外溢且搆得到(掃 ${h5Checked} 個 dialog/sheet 場景)`, h5Checked > 0 && h5Bad.length === 0,
     h5Checked === 0 ? '一個 dialog 都沒開起來 —— 這條什麼都沒驗到' : JSON.stringify(h5Bad.slice(0, 4)))
} finally {
  await browser.close()
  await server.stop()
}
if (instrumentFails.length) {
  // 沒量到 ≠ 通過,也 ≠ 對照組紅了:這些 story 一條都沒量(同源 404 帳本見上方各筆訊息)
  console.log(`\n✗ 儀器失效:${instrumentFails.length} 則 story 沒量到 —— 這不是產品裁決,本次不能宣稱通過,對照組也不能宣稱有效:`)
  for (const f of instrumentFails) console.log(`  · ${f.id}:${f.detail}`)
  if (!SELFTEST && !SELFTEST_H5 && fail) console.log(`✗ 另有 ${fail} 項產品斷言未通過`)
  process.exit(1)
}
if (SELFTEST_H5) {
  if (h5CheckedTotal === 0) { console.log(`\n✗ H5 對照組:一個 dialog 都沒開起來 —— 什麼都沒驗到`); process.exit(1) }
  if (h5BadTotal === 0) { console.log(`\n✗ H5 對照組:還原了容器 overflow 與 Tabs 的 flex,H5 卻沒紅 —— 儀器失效`); process.exit(1) }
  console.log(`\n✓ H5 對照組:還原兩個修法後,${h5BadTotal} 個場景如預期紅(儀器有效)`)
  process.exit(0)
}
if (SELFTEST) {
  // 對照組要能宣稱「儀器有效」,必須同時成立:(a) 真的改寫到了 chunk (b) 改寫之後 CAP_ROWS 每一條都真的紅了。
  // 少了 (a) 就只是「什麼都沒做所以沒紅」,那不是證據;(b) 只看「有紅」會讓別條的紅頂替(例:H5 自己壞了)。
  if (patchedChunks === 0) { console.log(`\n✗ 對照組沒有生效:沒有任何 chunk 含 \`${DIALOG_HEIGHT_CAP}\`(chunk 切法或 overlay-geometry.ts 的 modal 上限寫法變了?)——這次什麼都沒驗到`); process.exit(1) }
  if (!preconditionOk) { console.log(`\n✗ 對照組前提失敗:dialog 沒開起來 —— 紅的是前提不是 H2 / H4,什麼都沒驗到`); process.exit(1) }
  const stillGreen = CAP_ROWS.filter((row) => !red.some((name) => name.startsWith(row)))
  if (stillGreen.length) { console.log(`\n✗ 對照組改寫了 ${patchedChunks} 個 chunk,這幾條該紅卻沒紅:${stillGreen.join(' / ')}`); process.exit(1) }
  console.log(`\n✓ 對照組:改寫 ${patchedChunks} 個 chunk 拿掉上限後,該紅的 ${CAP_ROWS.length} 條都紅(儀器有效)${routeRetries ? `;轉送 .js 重送 ${routeRetries} 次` : ''}`)
  process.exit(0)
}
console.log(fail ? `\n✗ ${fail} 項未通過` : `\n✓ Dialog 高度不變式:全通過`)
process.exit(fail ? 1 : 0)
