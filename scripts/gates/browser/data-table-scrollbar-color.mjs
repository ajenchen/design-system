#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#邊界案例 「所以 Chrome / Edge 的捲軸配色**完全由 `color-scheme` 決定**。」
 * @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#視覺 token 「顏色在所有瀏覽器都是 `auto`,由 `color-scheme` 決定,不與 ScrollArea 共用 token」
 * @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#邊界案例 「Firefox 原本還吃這組 token(深色滑塊灰階 100、軌道半透明),2026-12-23 起同樣是 `auto`」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#三、三區域架構 「表身、表頭與釘選欄同樣要是「容器的顏色上疊一層 surface」」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#三、三區域架構 「也跟著變,有漸變的一路跟到走完」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#三、三區域架構 「沒宣告就照上面幾條」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#六、外框規則 「底、圓角、裁切、`--divider` 外框,不含版面」
 * DataTable 原生捲軸的顏色:跟著主題翻,而且**交會方塊與軌道同色**(2026-09-14)
 *
 * user 2026-09-14 問兩件事:暗色模式的捲軸有沒有照 SSOT 變、右下角 V/H 交會方塊要不要跟軌道一致。
 * 根因是兩個 owner:`@supports` 把 Chromium 的 `scrollbar-color` 重設回 `auto`(軌道交給瀏覽器依
 * `color-scheme` 畫),但 `::-webkit-scrollbar-corner` 還留著 `var(--scrollbar-track)` —— 兩邊換成
 * 不同的人畫,結構上不可能一致。已把 corner 那條拿掉,整支捲軸只剩一個 owner。
 *
 * **這支閘看的是真實像素,不是宣告**:
 *   S1 暗色的軌道顏色 ≠ 亮色的軌道顏色(證明 color-scheme 真的生效,不是只寫在 CSS 裡)
 *   S2 交會方塊 == 垂直軌道(同色才不會出現那塊突兀的方塊)
 *   S3 兩個主題都要真的量到 15px 的佔位捲軸(量不到就不是「通過」,是沒驗到)
 *   S4 滑塊與軌道 == 同一頁、同一個主題下一個普通的原生捲動元素(2026-12-23,使用者回報「mac 上的 dark mode thumb 是白的,但你的成品是黑的」:
 *      S1–S3 只看軌道與交會方塊,滑塊從來沒量過)
 *
 * **能看到原生捲軸的關鍵**:拿掉 Playwright headless 預設的 `--hide-scrollbars`。
 * 不可以注入 `::-webkit-scrollbar` 去逼出捲軸 —— 那會建立自繪捲軸,把要觀測的原生配色換掉
 * (repo 既有的 data-table-scrollbar-visibility.mjs 就是這樣,所以它答不了顏色問題)。
 *
 * **量哪裡(2026-12-17 起,單盒結構 BL-011)**:捲動盒 `[data-datatable-hscroll]` 自己的捲軸藏起來了,看得到的是兩條原生代理
 * (`[data-datatable-vscroll-proxy]` 直、`[data-datatable-hscroll-proxy]` 橫)與右下角的交會方塊(`[data-datatable-scroll-corner]`,
 * 空的原生捲動元素,瀏覽器畫)。厚度量代理、軌道取代理上的點、交會方塊取右下角那一塊的正中央(直軌道的 x、橫軌道的 y)——
 * 交會方塊元素不在時取到的是露出來的表格底色,S2 照樣紅。2026-12-17 前這支閘量的是捲動盒自己的捲軸,在單盒結構上恆為 0px,
 * S3 紅、S1 / S2 完全沒量(整合分支 cc2a6314b、9c0f193de 兩輪都紅在這裡);同時右下角真的露出表格底色(淺色 255 對軌道 250、深色 29 對 43)。
 *
 *   S5 data-table.css 裡每一條 `scrollbar-color` 都是 `auto`(2026-12-23):Firefox 不吃 `@supports selector(::-webkit-scrollbar)`,它走的那一條在
 *      這支閘用的 Chromium 上看不到、量不到像素,只能讀原始碼。修前它是 `--border` / `--muted`:深色滑塊灰階 100、軌道半透明
 *
 *   S6 暗色主題,表格放在不同底色的容器裡(頁面、灰底、灰底裡的卡片、自訂底色、開著換主題、開著換底色、容器底色漸變到一半、漸層底由產品宣告 `--dt-underlay`),
 *      表身、左右釘選欄、表頭(含直捲軸上方那一格)的底色 == 拿掉表格自己墊的實底後看到的顏色(= 容器的顏色上疊半透明的 --surface);
 *      橫捲一段之後釘選欄與表頭的顏色不變(底下的內容沒有透出來);捲動盒的底是不透明純色(透明底在螢幕倍率不到 1.5 時不交給合成器,S0b 的條件)。
 *      2026-12-23:捲動盒墊了實底之後只認得頁面、卡片、浮層,
 *      灰底容器裡的表身由灰階 47 變成 30,跟容器同色;靜止截圖只從那之後起算,所以沒抓到。
 *      漸層底而產品沒有宣告:沒有單一顏色可墊,要跟放在頁面上一模一樣(data-table.spec.md「Header」底色那段;透出漸層會讓黏住的部分透明)
 *
 *   S7 暗色主題,容器底色漸變的途中(2026-12-26):每換一次顏色,瀏覽器重算樣式的元素不到整張表的四分之一。讀瀏覽器自己的紀錄(每次重算幾個元素),不看時間。
 *      只算漸變往前走那一段(2026-12-29):S6 量底色時橫捲過一次,表格停下後會補掛捲動用的列(5 → 10 列,規格 data-table-scroll-performance.spec.md),
 *      那一趟重算整張表,晚 0.2–0.4 秒才來,有時落在錄的這一段裡 → 時紅時綠。所以先等那批列真的掛上,再錄;錄到的也只算記號之後的。
 *      修前顏色寫成根節點上會往下繼承的變數,每一格整張表重算:1,000 列 × 16 欄的表 400 毫秒的漸變只換了 7 階、落後容器四成,0.1.0-beta.167 沒有這個問題
 *
 *   S8 同一段漸變:每走一步,捲動盒的底與最外那一圈外框線底下的顏色都要是同一個(那一圈是偽元素,另外寫;漏掉時整段停在舊顏色,走完才一次跳過去)
 *
 *   S9 自訂底色的容器,深淺主題各換一次(2026-12-26):一次重算超過半張表的,每換一次主題只准有一趟(換主題本來就要的那一趟)。同樣讀重算幾個元素,不看時間。
 *      修前讀完再把顏色寫進根節點上往下繼承的變數,整張表算兩趟;0.1.0-beta.167 是一趟
 *
 *   S10 自訂底色的容器,左釘選欄拿掉再加回 10 次(2026-12-26):回收之後,拿掉的釘選欄最多還留 2 塊(React 自己會多留最近一次的)。
 *      記住「寫過哪幾塊」的地方只加不刪時,拿掉的整塊欄位都放不掉。用 DS 原始碼直接打包量,不看範例
 *
 *   S11 暗色主題,開著時外層容器在灰底(`bg-muted`)與卡片(`bg-surface`)之間換 class(2026-12-26):表身與左釘選欄要跟一開始就掛在那個容器裡同色。
 *      兩個底色在暗色是同一個字串,只比顏色會以為沒變、停在舊的底(差 17 到 19 階)。同樣用 DS 原始碼直接打包量
 *
 *   S12 表格自己換了底色(產品給 `bg-muted`),深淺主題各換一次(2026-12-26,BL-1340):同 S9,每換一次整張表只准重算一趟。
 *      修前產品的底色寫在根節點上往下繼承的 `--dt-surface`,換主題時拿掉、讀、再寫,整張表算兩趟。
 *      產品的底色也只能停在寫的那幾塊(表頭、釘選欄…)上:裡面的格子讀得到,換主題時就要跟著多算一次
 *
 *   S13 打開一張表格(2026-12-27,BL-1410):一次重算超過半張表的只准有一趟(剛放上去的那一趟)。同樣讀重算幾個元素,不看時間。
 *      修前掛上後才量到的表頭高(`--dt-cover-top`)寫在捲動盒上、往下繼承,量到那一下整張表再算一趟:200 列多 40 毫秒,0.1.0-beta.167 是一趟。
 *      量的是表頭比列高的表:一樣高的第一次畫就用對了(S14),掛上後不會再變
 *   S14 打開一張表格(2026-12-27,BL-1418):第一格就掛齊停下後的那些列。修前第一次畫把表頭高當 0,量到後捲動盒才長高,
 *      第一格少掛一列,下一格整張表再畫一輪(500 列多 5–9 毫秒)
 *   S15 公開的 `dataTableVariants` 套在普通盒子上(2026-12-29):算好的每一項樣式都跟 0.1.0-beta.167 那幾個 class 一樣,深淺主題、有框沒框各一次。
 *      修前公開的跟表格本體共用一份,框色變數只在表格本體有值:普通盒子的外框變成文字色,版面也變成直排 flex
 *
 * 對照組(十六組,各自只准紅在它該紅的那一條)。`--with-selftest` = 判定與對照組一次跑完,CI 用這個:同一頁先量現況、再加上弄壞的樣式量第二次,
 * 不為每一組重開頁面(2026-12-23 前判定開 11 次頁、對照組另開 25 次,GitHub 上 246 秒 + 656 秒;當時一共 14 次)。
 * 只有 (己) 要在頁面載入之前動手腳,另開頁;它只量會受影響的那三種容器(掛上之後底色才變的),其餘六種從頭到尾沒有變色,有沒有攔都一樣:
 *   (甲) 強制 `color-scheme: light` 於暗色主題 → S1 必須紅(捲軸沒跟著主題翻);
 *   (乙) 把交會方塊藏起來(= 2026-12-17 修前的形狀)→ 暗色的 S2 必須紅(29 對 43)、S1 / S3 不紅;亮色那一條差 5 階(255 對 250),
 *       在 S2 的容許差 6 以內,紅不紅都不算答錯(容許差是為了原生捲軸的邊緣取樣,沒有為這個對照組改);
 *   (丙) 直捲軸改成自訂色(黑滑塊)→ 兩個主題的 S4 都必須紅(軌道也跟著換色,S1 / S2 紅不紅不算答錯);
 *   (丁) 原始碼換回修前的自訂色 → S5 必須紅(只讀字,不開瀏覽器);
 *   (戊) 實底寫死成頁面底色(= 修前)→ S6 除了該是頁面顏色的那兩種(頁面、漸層底沒有宣告)以外,每一種容器都必須紅;
 *   (己) 漸變一開始就把 `transitionrun` 攔下來(= 只在漸變走完時看)→ 掛上之後底色才變的三種裡,S6 只有「漸變到一半」紅;
 *   (庚) 實底換成漸層裡的顏色(= 跟著漸層走)→ S6「漸層底,產品沒有宣告」必須紅;
 *   (辛) 漸變途中把同一個顏色也寫進根節點的 `--dt-underlay`(= 修前的寫法)→ S7 必須紅;
 *   (壬) 漸變途中把那一圈的寫法拿掉(= 停在根節點上的舊顏色)→ S8 必須紅;
 *   (癸) 換主題時讀完再寫一次根節點的 `--dt-underlay`(= 修前的寫法)→ S9 必須紅;
 *   (子) 寫過的塊改用一般集合記(只加不刪)→ S10 必須紅;
 *   (丑) 判斷底色有沒有變時只比顏色 → S11 必須紅;
 *   (寅) `--dt-surface` 改回會往下繼承(= 拿掉樣式表的 `@property`)→ S12 必須紅;
 *   (卯) `--dt-cover-top` 改回會往下繼承(修前)→ S13 必須紅;
 *   (辰) 第一次畫把表頭高當 0(修前)→ S14 必須紅;
 *   (巳) 公開的換成表格本體那一份(修前)→ S15 必須紅。
 *
 * 開 story(2026-09-25 起):lib/launch-browser.mjs 的 openStory(全部瀏覽器閘共用的唯一實作)——
 * Storybook 回報渲染完成(含 play)+ render-health + 捲動區 `[data-datatable-hscroll]` 本身出現 → 切 theme(beforeSettle)
 * → 字型 → 版面連續 10 影格無 DOM 變動、也沒有進行中的有限長度動畫(切 theme 引起的 transition 也算在內),才量像素。
 * 取代原本「load + 等捲動區出現 + 固定睡 1200ms」:1200ms 同時代理「表格量完欄寬」與「顏色過渡走完」兩件事,慢的機器上兩件都不保證。
 * 開不起來 = 儀器失效:點名 story、附同源 404、exit 2 —— 不是產品裁決,對照組下也不算「如預期紅」。
 *
 *   node scripts/gates/browser/data-table-scrollbar-color.mjs [--build=<dir>] [--with-selftest]
 */
import { readFileSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'
import { closeBrowserBetweenRounds, launchBrowser, openStory, StoryRenderInstrumentError, untilSettled } from '../../lib/launch-browser.mjs'
import { bundleDsHarness, compileDsCss, InstrumentError, mountHarness, replaceOnce } from '../../lib/ds-source-harness.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { maskComments } from '../../lib/source-comments.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
const BUILD = resolve(arg('build', join(REPO, 'storybook-static')))
// `--selftest` 是同一件事的舊寫法:對照組的紅要有同一頁的綠才算數,所以兩種都先量現況
const SELFTEST = process.argv.includes('--with-selftest') || process.argv.includes('--selftest')
const STORY = 'design-system-components-datatable-展示--roadmap-all-in-one'

const px = (png, x, y) => { const i = (png.width * y + x) << 2; return [png.data[i], png.data[i + 1], png.data[i + 2]] }
const same = (a, b, tol = 6) => a.every((v, i) => Math.abs(v - b[i]) <= tol)
const show = (c) => `rgb(${c.join(',')})`

// 從本次獨佔的建置快照供檔(lib/a11y-static-server.mjs),不再讀活的 storybook-static —— 2026-09-24 別的 agent 同時 build-storybook 清空目錄,導致本機誤紅。
const server = await startA11yStaticServer({ rootDirectory: BUILD, defaultFile: 'iframe.html' })
process.once('exit', (code) => { if (code && server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', ')) })
const base = server.origin
/** story 開不起來(StoryRenderInstrumentError):儀器失效,結尾 exit 2 */
let instrumentFailure = null

/** 對照組的注入:甲 = 捲軸不跟主題翻;乙 = 交會方塊不見(修前的形狀) */
const SABOTAGE_CSS = {
  scheme: ':root,[data-theme]{color-scheme:light !important}',
  corner: '[data-datatable-scroll-corner]{display:none !important}',
  thumb: '[data-datatable-vscroll-proxy]{scrollbar-color:rgb(0,0,0) rgb(120,120,120) !important}',
}

/** S5:列出不是 auto 的 scrollbar-color 宣告(註解先剝掉) */
const TABLE_CSS = readFileSync(join(REPO, 'packages/design-system/src/components/DataTable/data-table.css'), 'utf8')
const ownColors = (css) => [...maskComments(css, { kind: 'css' }).matchAll(/scrollbar-color\s*:\s*([^;}]+)/g)].map((m) => m[1].trim())
const checkSource = (css) => {
  const all = ownColors(css), own = all.filter((v) => v !== 'auto'), ok = all.length > 0 && own.length === 0
  console.log(`${ok ? '✓' : '✗'} S5 捲軸顏色在每個瀏覽器都交給 color-scheme(含 Firefox 那一條) | ${all.length} 條宣告${own.length ? `,自訂色:${own.join('、')}` : ',全部 auto'}`)
  return ok ? [] : ['S5']
}

/** S1–S4 的判定:兩個主題各一次量測 → 紅掉的條目代號(S1 / S2-light / S2-dark / S3-light …) */
function judge(shots) {
  const red = []
  const ck = (id, n, ok, d = '') => { console.log(`${ok ? '✓' : '✗'} ${n}${d ? ' | ' + d : ''}`); if (!ok) red.push(id) }
  const seen = {}
  for (const theme of ['light', 'dark']) {
    const m = shots[theme]
    ck(`S3-${theme}`, `S3 ${theme}:真的量到佔位捲軸(否則下面全是空轉)`, m.v > 0 && m.hb > 0, `垂直 ${m.v}px / 水平 ${m.hb}px、color-scheme=${m.cs}`)
    if (!m.at) continue
    const { vTrack, hTrack, corner, thumb, nThumb, nTrack } = m.at
    seen[theme] = m.at
    ck(`S4-${theme}`, `S4 ${theme}:滑塊與軌道跟同一頁的原生捲動元素同色`, same(thumb, nThumb) && same(vTrack, nTrack) && !same(nThumb, nTrack), `滑塊 ${show(thumb)} / 原生 ${show(nThumb)};軌道 ${show(vTrack)} / 原生 ${show(nTrack)}`)
    ck(`S2-${theme}`, `S2 ${theme}:右下交會方塊與垂直軌道同色`, same(corner, vTrack), `交會 ${show(corner)} / 垂直軌道 ${show(vTrack)} / 水平軌道 ${show(hTrack)}${m.corner ? '' : ' / 交會方塊元素不在'}`)
  }
  if (seen.light && seen.dark) {
    ck('S1', 'S1 暗色的軌道顏色 ≠ 亮色的軌道顏色(color-scheme 真的生效)',
      !same(seen.light.vTrack, seen.dark.vTrack, 10), `亮 ${show(seen.light.vTrack)} / 暗 ${show(seen.dark.vTrack)}`)
  } else { ck('S1', 'S1 兩個主題都有量到', false, '缺其中一個') }
  return red
}

/** 這一頁現在的樣子:捲軸厚度與每一個取樣點的顏色(厚度是 0 就沒有點可取,at = null) */
async function shoot(page) {
  const info = await page.evaluate(() => {
    const rect = (el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } }
    const vp = document.querySelector('[data-datatable-vscroll-proxy]')
    const hp = document.querySelector('[data-datatable-hscroll-proxy]')
    return {
      vp: vp ? rect(vp) : null, hp: hp ? rect(hp) : null,
      v: vp ? vp.offsetWidth - vp.clientWidth : 0, hb: hp ? hp.offsetHeight - hp.clientHeight : 0,
      corner: !!document.querySelector('[data-datatable-scroll-corner]')?.getClientRects().length,
      cs: getComputedStyle(document.documentElement).colorScheme,
    }
  })
  if (!(info.v > 0 && info.hb > 0)) return { ...info, at: null }
  const png = PNG.sync.read(await page.screenshot())
  const vx = info.vp.x + info.vp.w - Math.ceil(info.v / 2)
  const hy = info.hp.y + info.hp.h - Math.ceil(info.hb / 2)
  const nx = 60 - Math.ceil(info.v / 2)
  return { ...info, at: {
    vTrack: px(png, vx, info.vp.y + Math.round(info.vp.h * 0.8)), hTrack: px(png, info.hp.x + Math.round(info.hp.w * 0.9), hy), corner: px(png, vx, hy),
    thumb: px(png, vx, info.vp.y + 22), nThumb: px(png, nx, 40), nTrack: px(png, nx, 260),
  } }
}

/** 加一段樣式、等畫面靜止、做完事再拿掉:對照組的弄壞只在這段時間裡存在 */
async function withCss(page, css, what, work, settle = (label) => untilSettled(page, label, { pendingTimers: false })) {
  const tag = await page.addStyleTag({ content: css })
  await settle(what)
  const out = await work()
  await tag.evaluate((el) => el.remove())
  await settle(`${what}拿掉`)
  return out
}

/**
 * 兩個主題各開一頁;每一頁先量現況,對照組模式再逐一套上弄壞的樣式、各量一次。
 * @returns {Promise<Record<string, { light: object, dark: object }>>} 現況在 `now`,其餘以弄壞的名字為鍵
 */
async function measureThemes() {
  const shots = { now: {}, ...(SELFTEST ? Object.fromEntries(Object.keys(SABOTAGE_CSS).map((k) => [k, {}])) : {}) }
  for (const theme of ['light', 'dark']) {
    // `--single-process` 下一個 browser 只能一個 context,所以每個主題重開一次(沙箱參數由 launchBrowser 統一給)。
    const browser = await launchBrowser({
      ignoreDefaultArgs: ['--hide-scrollbars'], // ← 沒有這行就永遠是 0px 浮動捲軸,量不到任何顏色
    })
    try {
      const page = await browser.newPage({ viewport: { width: 1200, height: 700 }, deviceScaleFactor: 1 })
      await openStory(page, `${base}/iframe.html?id=${encodeURIComponent(STORY)}&viewMode=story`, {
        waitFor: '[data-datatable-hscroll]',
        // 切 theme 放在靜止判定之前:它引起的顏色過渡與重排也要等到靜止才量
        beforeSettle: (p) => p.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme),
        settleFrames: 10,
        notFound: server.notFound,
      })
      // S4 的對照:同一頁裡一個什麼都沒設的原生捲動元素(滑塊在最上面),與直捲軸同樣取滑塊起點與軌道
      await page.evaluate(() => {
        document.querySelector('[data-datatable-hscroll]').scrollTop = 0
        const n = document.createElement('div')
        n.id = 'native-scroller'
        n.style.cssText = 'position:fixed;left:0;top:0;width:60px;height:300px;overflow-y:scroll;z-index:9999'
        n.innerHTML = '<div style="height:900px"></div>'
        document.body.append(n)
      })
      await untilSettled(page, '插入對照的捲動元素', { pendingTimers: false }) // 只插一個靜態元素、捲回頂端,沒有計時器要等
      shots.now[theme] = await shoot(page)
      if (SELFTEST) for (const [name, css] of Object.entries(SABOTAGE_CSS)) shots[name][theme] = await withCss(page, css, `對照組 ${name}`, () => shoot(page))
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrumentFailure = error
      return shots
    } finally { await closeBrowserBetweenRounds(browser) }
  }
  return shots
}

/** S6 的容器:表格的外一層(再外一層)換底色,在範例掛上之前就寫好;`later` = 掛上時是亮色,開著才換成暗色;`restyle` = 掛上之後才改容器的 style;
 * `fade` = 換主題時容器底色漸變,停在正中間量(漸變拉長到十萬秒再跳到正中間,前後兩張圖之間顏色動不到一階);`pageLike` = 該跟放在頁面上同色 */
const HOLDER = 'div:has(> [data-data-table-outer])'
const GROUNDS = [
  { id: '頁面', css: '' },
  { id: '灰底', css: `${HOLDER}{background:var(--muted) !important}` },
  { id: '灰底裡的卡片', css: `div:has(> div > [data-data-table-outer]){background:var(--muted) !important} ${HOLDER}{background:var(--surface) !important}` },
  { id: '自訂底色', css: `${HOLDER}{background:#2a3f5f !important}` },
  { id: '開著換底色', css: '', restyle: '#2a3f5f' },
  { id: '漸層底,產品宣告實底', css: `${HOLDER}{background:linear-gradient(#2a3f5f,#2a3f5f) !important;--dt-underlay:#2a3f5f}` },
  { id: '漸層底,產品沒有宣告', css: `${HOLDER}{background:linear-gradient(#8a3f5f,#8a3f5f) !important}`, pageLike: true },
  { id: '漸變到一半', css: `${HOLDER}{background-color:var(--canvas) !important;transition:background-color 100000s linear !important}`, later: true, fade: true },
  { id: '自訂底色,開著換主題', css: `[data-theme="dark"] ${HOLDER}{background:#5f2a3f !important}`, later: true },
]
/** 拿掉表格自己墊的實底,只留根節點那層半透明的 --surface 與表頭那層 --muted:捲在最前面時底下沒有別的東西,看到的就是該有的顏色 */
const BARE_CSS = `[data-datatable-hscroll], .dtScrollBackdrop, .dtHeaderBand, .dtStickyLane, [data-datatable-vscroll-proxy], [data-datatable-vscroll-start] { background: none !important; box-shadow: none !important }
[data-datatable-header-panel].dtStickyLane { background: var(--muted) !important }`
/** 除了容器那一段漸變,其他動畫都走完、又過了兩格 */
const othersSettled = async (page) => {
  await page.waitForFunction(() => {
    const holder = document.querySelector('[data-data-table-outer]').parentElement
    return document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.target === holder || a.effect?.getComputedTiming().endTime === Infinity)
  }, null, { timeout: 10_000 }).catch(() => { throw new StoryRenderInstrumentError({ storyId: STORY, kind: 'wait-for-timeout', reason: 'S6「漸變到一半」:其他動畫 10 秒內沒有停' }) })
  await page.evaluate(async () => { for (let i = 0; i < 2; i++) await new Promise((done) => requestAnimationFrame(done)) })
}
/** S6 的對照組樣式,套在量完現況的同一頁上:`only` = 只有這一種容器 */
const GROUND_SABOTAGE = {
  // 漸變途中顏色直接寫在墊實底的那幾塊上,不經過變數,所以那幾塊也要一起蓋
  戊: { css: `[data-data-table-outer]{--dt-underlay:var(--canvas) !important;--dt-underlay-tint:none !important;--dt-underlay-tint-color:transparent !important}
[data-datatable-hscroll], .dtHeaderBand, .dtStickyLane, .dtMountedGround, [data-datatable-vscroll-proxy], [data-datatable-vscroll-start] { background-color:var(--canvas) !important }` },
  庚: { css: '[data-data-table-outer]{--dt-underlay:#8a3f5f !important}', only: '漸層底,產品沒有宣告' },
}

const mountedRows = (page) => page.evaluate(() => document.querySelectorAll('[data-datatable-panel="center"] > [data-row-index]').length)
/** 橫捲停下之後補掛的那批列真的掛上了(掛著的列比捲動前多),再等其他動畫停、過兩格。等的是列本身,不是一段時間;等不到 = 儀器失效 */
async function untilRowsFilled(page, before) {
  await page.waitForFunction((n) => document.querySelectorAll('[data-datatable-panel="center"] > [data-row-index]').length > n, before, { timeout: 10_000 })
    .catch(() => { throw new StoryRenderInstrumentError({ storyId: STORY, kind: 'wait-for-timeout', reason: `S7:橫捲停下 10 秒後,掛著的列還是捲動前的 ${before} 列(停下後不再補掛列了?照新的行為改這個等待)` }) })
  await othersSettled(page)
}

/** 錄下 `act` 那一段的重算紀錄。`startTracing` 回來時頁面那邊可能還沒開始錄:`act` 的第一行先放一個記號(MARK),錄到記號才算有錄到整段;
 * 沒有就 `undo` 還原後重錄。看的只是有沒有開始錄,不看量到幾趟。沒有記號時開頭那一趟會漏掉:1 趟讀成 0 趟,該紅的 2 趟也會讀成 1 趟(2026-12-29) */
const MARK = 'recording-from-here'
async function recordRecalcs(browser, page, act, undo = async () => {}) {
  for (let tries = 0; tries < 20; tries++) {
    if (tries) await undo()
    await browser.startTracing(page, { categories: ['devtools.timeline', 'blink.user_timing'] })
    const said = await act()
    const { traceEvents } = JSON.parse((await browser.stopTracing()).toString())
    if (traceEvents.some((e) => e.name === MARK)) return { said, traceEvents }
  }
  throw new StoryRenderInstrumentError({ storyId: STORY, kind: 'wait-for-timeout', reason: '重算紀錄:瀏覽器 20 次都沒有開始錄' })
}

/** 容器的底色漸變往前走幾步:S7 = 每一步重算樣式的元素數(`UpdateLayoutTree` 的 elementCount)最多多少;S8 = 外框線那一圈有沒有跟著換。
 * `broken` = 對照組:`onRoot`(辛)把顏色也寫進根節點、`noRing`(壬)把那一圈的寫法拿掉 */
async function walkFading(browser, page, broken) {
  const { said: { total, colors, behind }, traceEvents } = await recordRecalcs(browser, page, () => page.evaluate(async ([broken, mark]) => {
    performance.mark(mark)
    const root = document.querySelector('[data-data-table-outer]'), box = root.querySelector('[data-datatable-hscroll]')
    const fade = root.parentElement.getAnimations().find((a) => a.transitionProperty === 'background-color')
    const seen = new Set(), behind = []
    for (let i = 1; i <= 6; i++) {
      fade.currentTime = 50_000_000 + i * 6_000_000
      for (let k = 0; k < 3; k++) {
        await new Promise((done) => requestAnimationFrame(done))
        if (broken === 'onRoot') root.style.setProperty('--dt-underlay', getComputedStyle(box).backgroundColor)
        if (broken === 'noRing') for (const a of root.getAnimations({ subtree: true })) if (a.effect.pseudoElement === '::before' && a.effect.target.matches('.dtFrameEdge')) a.effect.setKeyframes(null)
      }
      const ground = getComputedStyle(box).backgroundColor
      seen.add(ground)
      // 那一圈由上往下疊四層,最底下那一層 = 實底
      const ring = getComputedStyle(root.querySelector(':scope > .dtFrameEdge'), '::before').boxShadow.split(/, (?=[a-z])/).at(-1).replace(/\).*/, ')')
      if (ring !== ground) behind.push(`第 ${i} 步 ${ring} / 該是 ${ground}`)
    }
    if (broken === 'onRoot') root.style.removeProperty('--dt-underlay')
    return { total: root.querySelectorAll('*').length, colors: seen.size, behind }
  }, [broken, MARK]))
  const from = traceEvents.find((e) => e.name === MARK).ts // 記號之前的重算不是漸變引起的
  const counts = traceEvents.filter((e) => e.name === 'UpdateLayoutTree' && e.args?.elementCount && e.ts >= from).map((e) => e.args.elementCount)
  // 顏色真的一路在換、也真的讀到重算紀錄,才算量到
  if (colors < 3 || !counts.length) throw new StoryRenderInstrumentError({ storyId: STORY, kind: 'wait-for-timeout', reason: `S7:漸變往前走六步,表格只換了 ${colors} 種顏色、讀到 ${counts.length} 筆重算紀錄` })
  const most = Math.max(...counts), light = most * 4 < total
  return [
    { id: 'S7', ok: light, line: `${light ? '✓' : '✗'} S7 暗色、容器底色漸變途中:每次最多重算 ${most} 個元素(整張表 ${total} 個,要少於四分之一)` },
    { id: 'S8', ok: !behind.length, line: `${behind.length ? '✗' : '✓'} S8 暗色、容器底色漸變途中:外框線那一圈底下的顏色跟表格的底同一個 | ${behind.length ? behind.join(';') : '6 步都一樣'}` },
  ]
}

/** 深淺主題來回各換一次,每次有幾趟重算超過半張表。`broken`(癸)= 換完馬上讀,再把顏色寫進根節點的這個變數;`id` = S12 時表格自己先換成灰底 */
async function switchTheme(browser, page, id, broken, inherit) {
  const own = id === 'S12'
  if (own) await page.evaluate(async () => {
    document.querySelector('[data-data-table-outer]').style.backgroundColor = 'var(--muted)'
    for (let i = 0; i < 4; i++) await new Promise((done) => requestAnimationFrame(done))
  })
  const passes = []
  let total = 0, written = 0, leaked = 0
  // `inherit`(寅)= 產品的底色改回會往下繼承的變數(程式註冊的蓋過樣式表的 `@property`;註冊了收不回,所以這一組最後做)
  if (inherit) await page.evaluate((name) => CSS.registerProperty({ name, syntax: '*', inherits: true }), inherit)
  for (const theme of ['light', 'dark']) {
    const { said, traceEvents } = await recordRecalcs(browser, page, () => page.evaluate(async ([theme, broken, mark]) => {
      performance.mark(mark)
      const root = document.querySelector('[data-data-table-outer]')
      document.documentElement.setAttribute('data-theme', theme)
      if (broken) root.style.setProperty(broken, getComputedStyle(root).backgroundColor)
      for (let i = 0; i < 6; i++) await new Promise((done) => requestAnimationFrame(done))
      return root.querySelectorAll('*').length
    }, [theme, broken, MARK]), () => page.evaluate(async ([back, broken]) => {
      document.documentElement.setAttribute('data-theme', back)
      if (broken) document.querySelector('[data-data-table-outer]').style.removeProperty(broken) // 留著的話,重錄時寫的是同一個值,不會多算那一趟
      for (let i = 0; i < 6; i++) await new Promise((done) => requestAnimationFrame(done))
    }, [theme === 'light' ? 'dark' : 'light', broken]))
    total = said
    passes.push(traceEvents.filter((e) => e.name === 'UpdateLayoutTree' && e.args?.elementCount * 2 > total).length)
    // 在淺色時看:暗色的灰底與預設底色是同一個字串,那時沒有東西要寫
    if (own && theme === 'light') [written, leaked] = await page.evaluate(() => {
      const has = [...document.querySelectorAll('[data-data-table-outer] *')].filter((el) => getComputedStyle(el).getPropertyValue('--dt-surface'))
      const written = has.filter((el) => el.style.getPropertyValue('--dt-surface')).length
      return [written, has.length - written]
    })
  }
  await page.evaluate(([own, broken]) => {
    const { style } = document.querySelector('[data-data-table-outer]')
    if (broken) style.removeProperty(broken)
    if (own) style.backgroundColor = ''
  }, [own, broken])
  if (own && !written) throw new StoryRenderInstrumentError({ storyId: STORY, kind: 'wait-for-timeout', reason: `${id}:沒有任何一塊寫著產品的底色,量不到有沒有往下繼承` })
  // 換主題一定要整張重算一趟;一趟都沒讀到 = 沒量到
  if (passes.includes(0)) throw new StoryRenderInstrumentError({ storyId: STORY, kind: 'wait-for-timeout', reason: `${id}:換主題沒有讀到整張表的重算(${passes.join('、')} 趟)` })
  const ok = passes.every((n) => n === 1) && !leaked
  return [{ id, ok, line: `${ok ? '✓' : '✗'} ${id} ${own ? '表格自己換了底色' : '自訂底色'},換深淺主題:整張表(${total} 個元素)重算 ${passes.join('、')} 趟(深換淺、淺換深,都要 1 趟)${own ? `;寫了產品底色的 ${written} 塊裡面,有 ${leaked} 個元素跟著繼承(要 0)` : ''}` }]
}

/** 釘選欄拿掉再加回 10 次,回收之後還有幾塊拿掉的欄留在記憶體裡。`broken`(子)= 寫過的塊改用一般集合記 */
const PIN_TIMES = 10
const PIN_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { DataTable } from '@/design-system/components/DataTable/data-table'
const rows = (n) => Array.from({ length: n }, (_, i) => ({ id: 'r' + i, title: '工單 ' + i, owner: '王小明', area: '台北' })), ROWS = rows(30), MANY = rows(300)
const COLS = [['title', '名稱'], ['owner', '負責人'], ['area', '區域']].map(([id, header]) => ({ id, accessorKey: id, header, size: 200, meta: { type: 'string' } }))
const App = () => { const [pinned, setPinned] = React.useState(true); window.__pin = setPinned; const [card, setCard] = React.useState(null); window.__card = setCard
  return <TooltipProvider><div key={card?.key} data-ready="" className={card?.className} style={{ background: card ? undefined : '#2a3f5f', padding: 24, width: 500 }}><DataTable columns={COLS} data={card?.many ? MANY : ROWS} getRowId={(r) => r.id} maxHeight={300} pinnedLeftColumns={pinned ? ['title'] : undefined} /></div></TooltipProvider> }
createRoot(document.getElementById('root')).render(<App />)
`
async function measurePins(broken) {
  const browser = await launchBrowser()
  try {
    const mutate = broken ? (path, src) => (path.endsWith('/lib/use-table-underlay.ts') ? replaceOnce(src, /new WeakSet<HTMLElement>\(\)([\s\S]*?)painted = new WeakSet\(\)/, 'new Set<HTMLElement>()$1painted = new Set()') : src) : undefined
    const [css, code] = [await compileDsCss({ root: REPO, extraSources: [PIN_HARNESS] }), await bundleDsHarness({ root: REPO, harness: PIN_HARNESS, harnessName: 'pin-unpin.tsx', mutate })]
    const page = await browser.newPage({ viewport: { width: 700, height: 500 } })
    await mountHarness(page, code, '[data-ready] [data-datatable-panel="left"]')
    await page.addStyleTag({ content: css })
    const painted = await page.evaluate(async (times) => {
      const frames = async () => { for (let i = 0; i < 3; i++) await new Promise((done) => requestAnimationFrame(done)) }
      document.documentElement.setAttribute('data-theme', 'dark'); await frames()
      window.__gone = []
      let painted = 0
      for (let i = 0; i < times; i++) {
        const lane = document.querySelector('[data-datatable-panel="left"]')
        if (lane.style.backgroundColor) painted++
        window.__gone.push(new WeakRef(lane))
        window.__pin(false); await frames(); window.__pin(true); await frames()
      }
      return painted
    }, PIN_TIMES)
    // 每一塊都真的上過色、也真的被拿掉,才算量到
    if (painted !== PIN_TIMES) throw new InstrumentError(`S10:${PIN_TIMES} 塊釘選欄裡只有 ${painted} 塊上過色`)
    const cdp = await page.context().newCDPSession(page)
    for (let i = 0; i < 3; i++) await cdp.send('HeapProfiler.collectGarbage')
    const { kept, mounted } = await page.evaluate(() => { const left = window.__gone.map((ref) => ref.deref()).filter(Boolean); return { kept: left.length, mounted: left.filter((el) => el.isConnected).length } })
    if (mounted) throw new InstrumentError(`S10:有 ${mounted} 塊釘選欄沒有被拿掉`)
    const ok = kept <= 2
    return [{ id: 'S10', ok, line: `${ok ? '✓' : '✗'} S10 自訂底色,釘選欄拿掉再加回 ${PIN_TIMES} 次:回收後還留著 ${kept} 塊拿掉的欄(最多 2 塊)` }]
  } catch (error) {
    if (!(error instanceof InstrumentError) && !(error instanceof StoryRenderInstrumentError)) throw error
    instrumentFailure = error
    return []
  } finally { await closeBrowserBetweenRounds(browser) }
}

/** 公開的 `dataTableVariants` 套在普通盒子上,跟 0.1.0-beta.167 的 class 比每一項算好的樣式。`broken`(巳)= 換成表格本體那一份 */
const PUBLIC_HARNESS = `
import { createRoot } from 'react-dom/client'
import { dataTableVariants } from '@/design-system/components/DataTable/data-table'
const WAS = 'bg-surface rounded-md overflow-hidden'
createRoot(document.getElementById('root')).render(<div className="text-foreground" data-ready="">{[
  ['有框', dataTableVariants({ bordered: true }), WAS + ' border border-divider'], ['沒寫(預設有框)', dataTableVariants(), WAS + ' border border-divider'], ['沒框', dataTableVariants({ bordered: false }), WAS],
].map(([name, now, was]) => <div key={name} data-pair={name}><div className={now}><p>甲</p><p>乙</p></div><div className={was}><p>甲</p><p>乙</p></div></div>)}</div>)
`
async function measurePublicFrame(broken) {
  const browser = await launchBrowser()
  try {
    const mutate = broken ? (path, src) => (path.endsWith('/DataTable/data-table.tsx') ? replaceOnce(src, /export \{ dataTableVariants \}/, 'export { tableFrameVariants as dataTableVariants }') : src) : undefined
    const [css, code] = [await compileDsCss({ root: REPO, extraSources: [PUBLIC_HARNESS] }), await bundleDsHarness({ root: REPO, harness: PUBLIC_HARNESS, harnessName: 'public-frame.tsx', mutate })]
    const page = await browser.newPage({ viewport: { width: 700, height: 500 } })
    await mountHarness(page, code, '[data-ready]')
    await page.addStyleTag({ content: css })
    const seen = []
    for (const theme of ['light', 'dark']) seen.push(...await page.evaluate((theme) => {
      document.documentElement.setAttribute('data-theme', theme)
      return [...document.querySelectorAll('[data-pair]')].map((pair) => {
        const [now, was] = [...pair.children].map((el) => getComputedStyle(el))
        return { at: `${theme} ${pair.dataset.pair}`, frame: `${was.borderTopWidth} ${was.borderTopColor}`, text: was.color, diff: [...was].filter((k) => now.getPropertyValue(k) !== was.getPropertyValue(k)).map((k) => `${k} ${now.getPropertyValue(k)}(該是 ${was.getPropertyValue(k)})`) }
      })
    }, theme))
    // 對照的那一塊自己要真的有框,而且框色不是文字色,才分得出來
    for (const s of seen.filter((s) => !s.at.includes('沒框'))) if (!s.frame.startsWith('1px ') || s.frame.endsWith(s.text)) throw new InstrumentError(`S15:對照的盒子沒有畫出外框(${s.at}:${s.frame})`)
    if (seen.length !== 6) throw new InstrumentError(`S15:該比 6 次,只比了 ${seen.length} 次`)
    const off = seen.filter((s) => s.diff.length)
    return [{ id: 'S15', ok: !off.length, line: `${off.length ? '✗' : '✓'} S15 公開的 dataTableVariants 套在普通盒子上:${off.length ? off.map((s) => `${s.at} 有 ${s.diff.length} 項不同:${s.diff.slice(0, 4).join('、')}`).join(';') : `深淺主題、有框沒框共 ${seen.length} 次,每一項樣式都跟上一版一樣(外框 ${seen[0].frame})`}` }]
  } catch (error) {
    if (!(error instanceof InstrumentError) && !(error instanceof StoryRenderInstrumentError)) throw error
    instrumentFailure = error
    return []
  } finally { await closeBrowserBetweenRounds(browser) }
}

/** 灰底與卡片互換之後,跟一開始就掛在那個容器裡比。`broken`(丑)= 判斷底色有沒有變時只比顏色 */
async function measureSwaps(broken) {
  const browser = await launchBrowser()
  try {
    const mutate = broken ? (path, src) => (path.endsWith('/lib/use-table-underlay.ts') ? replaceOnce(src, /\$\{own\.getPropertyValue\('--dt-underlay'\)\}\|\$\{own\.getPropertyValue\(TINT\[0\]\[0\]\)\}\|/, '') : src) : undefined
    const [css, code] = [await compileDsCss({ root: REPO, extraSources: [PIN_HARNESS] }), await bundleDsHarness({ root: REPO, harness: PIN_HARNESS, harnessName: 'swap-ground.tsx', mutate })]
    const page = await browser.newPage({ viewport: { width: 700, height: 500 } })
    await mountHarness(page, code, '[data-ready] [data-datatable-panel="left"]')
    await page.addStyleTag({ content: css })
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
    const look = async (className, key) => {
      const at = await page.evaluate(async (card) => {
        window.__card(card)
        for (let i = 0; i < 4; i++) await new Promise((done) => requestAnimationFrame(done))
        return ['left', 'center'].map((side) => { const r = document.querySelector(`[data-datatable-rows] [data-datatable-panel="${side}"]`).getBoundingClientRect(); return { x: Math.round(r.x) + 3, y: Math.round(r.y) + 4 } })
      }, { className, key })
      const png = PNG.sync.read(await page.screenshot())
      return at.map((p) => px(png, p.x, p.y))
    }
    const said = []
    let ok = true
    for (const [from, to] of [['bg-muted', 'bg-surface'], ['bg-surface', 'bg-muted']]) {
      const fresh = await look(to, `${from}-fresh`)
      const before = await look(from, `${from}-swap`)
      const after = await look(to, `${from}-swap`)
      if (!fresh.every((c, i) => same(after[i], c, 2))) ok = false
      said.push(`${from} → ${to}:${after.map(show).join('、')} / 該是 ${fresh.map(show).join('、')}(換之前 ${before.map(show).join('、')})`)
    }
    return [{ id: 'S11', ok, line: `${ok ? '✓' : '✗'} S11 暗色,灰底與卡片互換(左釘選欄、表身)| ${said.join(';')}` }]
  } catch (error) {
    if (!(error instanceof InstrumentError) && !(error instanceof StoryRenderInstrumentError)) throw error
    instrumentFailure = error
    return []
  } finally { await closeBrowserBetweenRounds(browser) }
}

/** 打開一張表格,有幾趟重算超過半張表。`broken`(卯)= 表頭高那個變數改回會往下繼承(程式註冊的蓋過樣式表的 `@property`) */
async function measureOpen(broken) {
  const browser = await launchBrowser()
  try {
    const [css, code] = [await compileDsCss({ root: REPO, extraSources: [PIN_HARNESS] }), await bundleDsHarness({ root: REPO, harness: PIN_HARNESS, harnessName: 'open-once.tsx' })]
    const page = await browser.newPage({ viewport: { width: 700, height: 500 } })
    await mountHarness(page, code, '[data-ready] [data-datatable-panel="left"]')
    await page.addStyleTag({ content: css })
    await page.addStyleTag({ content: '[role="columnheader"], .dtHeaderRowGroup [role="row"] { height: 64px !important }' }) // 表頭比列高:掛上後才量得到,變數真的會改一次
    if (broken) await page.evaluate(() => CSS.registerProperty({ name: '--dt-cover-top', syntax: '*', inherits: true }))
    await page.evaluate(async () => { for (let i = 0; i < 4; i++) await new Promise((done) => requestAnimationFrame(done)) })
    const { said: { total, header }, traceEvents } = await recordRecalcs(browser, page, () => page.evaluate(async (mark) => {
      performance.mark(mark)
      window.__card({ key: 'open-once', className: 'bg-canvas' })
      for (let i = 0; i < 6; i++) await new Promise((done) => requestAnimationFrame(done))
      return { total: document.querySelectorAll('[data-data-table-outer] *').length, header: parseFloat(getComputedStyle(document.querySelector('[data-datatable-hscroll]')).scrollPaddingTop) }
    }, MARK), () => page.evaluate(async () => {
      window.__card(null)
      for (let i = 0; i < 6; i++) await new Promise((done) => requestAnimationFrame(done))
    }))
    const passes = traceEvents.filter((e) => e.name === 'UpdateLayoutTree' && e.args?.elementCount * 2 > total).length
    // 剛放上去一定要整張算一趟、表頭高也要真的量到了,才算量到
    if (!passes || !(header > 0)) throw new InstrumentError(`S13:打開表格讀到 ${passes} 趟整張表的重算、表頭高 ${header}`)
    return [{ id: 'S13', ok: passes === 1, line: `${passes === 1 ? '✓' : '✗'} S13 打開表格:整張表(${total} 個元素)重算 ${passes} 趟(要 1 趟)` }]
  } catch (error) {
    if (!(error instanceof InstrumentError) && !(error instanceof StoryRenderInstrumentError)) throw error
    instrumentFailure = error
    return []
  } finally { await closeBrowserBetweenRounds(browser) }
}

/** 打開一張表格,真正畫出來的第一格掛了幾列、停下後幾列。`broken`(辰)= 第一次畫把表頭高當 0 */
async function measureFirstRows(broken) {
  const browser = await launchBrowser()
  try {
    const mutate = broken ? (path, src) => (path.endsWith('/DataTable/data-table.tsx') ? replaceOnce(src, /takingOver \? 0 : /, 'true ? 0 : ') : src) : undefined
    const [css, code] = [await compileDsCss({ root: REPO, extraSources: [PIN_HARNESS] }), await bundleDsHarness({ root: REPO, harness: PIN_HARNESS, harnessName: 'first-rows.tsx', mutate })]
    const page = await browser.newPage({ viewport: { width: 700, height: 500 } })
    await mountHarness(page, code, '[data-ready] [data-datatable-panel="left"]')
    await page.addStyleTag({ content: css })
    const { first, last } = await page.evaluate(async () => {
      const rows = () => document.querySelectorAll('[data-datatable-panel="center"] [data-row-index]').length, frame = () => new Promise((done) => requestAnimationFrame(done))
      for (let i = 0; i < 4; i++) await frame()
      const old = document.querySelector('[data-data-table-outer]')
      window.__card({ key: 'first-rows', className: 'bg-canvas', many: true })
      while (document.querySelector('[data-data-table-outer]') === old) await new Promise((done) => { const next = new MessageChannel(); next.port1.onmessage = done; next.port2.postMessage(0) })
      const first = rows()
      for (let i = 0; i < 6; i++) await frame()
      return { first, last: rows() }
    })
    if (!(first > 0) || last > 100) throw new InstrumentError(`S14:打開 300 列的表格,第一格 ${first} 列、停下後 ${last} 列,不是只掛看得到的那些`)
    return [{ id: 'S14', ok: first === last, line: `${first === last ? '✓' : '✗'} S14 打開表格:第一格掛 ${first} 列,停下後 ${last} 列(要一樣)` }]
  } catch (error) {
    if (!(error instanceof InstrumentError) && !(error instanceof StoryRenderInstrumentError)) throw error
    instrumentFailure = error
    return []
  } finally { await closeBrowserBetweenRounds(browser) }
}

/** 這一頁現在的樣子:停在最前面一張、橫捲一段之後一張、捲動盒的底色;量完捲回最前面 */
async function shootGround(page, quiet) {
  const seen = PNG.sync.read(await page.screenshot())
  const boxColor = await page.evaluate(() => {
    const box = document.querySelector('[data-datatable-hscroll]')
    const color = getComputedStyle(box).backgroundColor
    box.scrollLeft = 137
    return color
  })
  await quiet('橫捲一段')
  const scrolled = PNG.sync.read(await page.screenshot())
  await page.evaluate(() => { document.querySelector('[data-datatable-hscroll]').scrollLeft = 0 })
  return { seen, scrolled, boxColor }
}

function judgeGround(ground, at, { seen, scrolled, boxColor }, want) {
  const rows = Object.entries(at).map(([name, p]) => ({ name, p, got: p && px(seen, p.x, p.y), exp: p && px(want, p.x, p.y) }))
  const missing = rows.filter((r) => !r.p).map((r) => r.name)
  const leaks = rows.filter((r) => r.p && !['表身', '表頭'].includes(r.name) && !same(px(scrolled, r.p.x, r.p.y), r.got, 2)).map((r) => r.name)
  const solid = !/^rgba|\//.test(boxColor)
  const ok = !missing.length && !leaks.length && solid && rows.every((r) => same(r.got, r.exp, 2))
  return { ok, line: `${ok ? '✓' : '✗'} S6 暗色、${ground.id}:表格的底色 = ${ground.pageLike ? '放在頁面上時的底色' : '容器的顏色上疊一層 surface'} | ${missing.length ? `找不到 ${missing.join('、')}` : rows.map((r) => `${r.name} ${show(r.got)} / 該是 ${show(r.exp)}`).join(';')}${leaks.length ? `;橫捲後變色 ${leaks.join('、')}` : ''}${solid ? '' : `;捲動盒的底是透明的 ${boxColor}`}` }
}

/**
 * 每一種容器開一頁;先量現況,`sabotage` 再逐一套上去量第二次。
 * @param {{ grounds?: object[], blockRun?: boolean, sabotage?: Record<string, { css: string, only?: string }> }} [options] blockRun = 載入前就攔下 transitionrun
 * @returns {Promise<Record<string, { id: string, ok: boolean, line: string }[]>>} 現況在 `now`,其餘以對照組的名字為鍵
 */
async function measureGrounds({ grounds = GROUNDS, blockRun = false, sabotage = {} } = {}) {
  const results = { now: [], fading: [], switched: [], 辛: [], 壬: [], 癸: [], 寅: [], ...Object.fromEntries(Object.keys(sabotage).map((k) => [k, []])) }
  for (const ground of grounds) {
    const browser = await launchBrowser({ ignoreDefaultArgs: ['--hide-scrollbars'] }) // 直捲軸要佔位,才量得到它上方那一格
    try {
      const page = await browser.newPage({ viewport: { width: 1200, height: 700 }, deviceScaleFactor: 1 })
      await page.addInitScript((css) => {
        const style = document.createElement('style'); style.textContent = css
        const put = () => { if (document.documentElement) document.documentElement.append(style); else requestAnimationFrame(put) }
        put()
      }, ground.css)
      if (blockRun) await page.addInitScript(() => document.addEventListener('transitionrun', (e) => e.stopImmediatePropagation(), true))
      await openStory(page, `${base}/iframe.html?id=${encodeURIComponent(STORY)}&viewMode=story${ground.later ? '' : '&globals=theme:dark'}`, {
        waitFor: '[data-cell-id]',
        // 漸變那一種等範例靜止之後才換主題:它要走十萬秒,等不到靜止
        beforeSettle: ground.fade ? undefined : (p) => p.evaluate(async (color) => {
          document.documentElement.setAttribute('data-theme', 'dark')
          if (!color) return
          for (let i = 0; i < 2; i++) await new Promise((done) => requestAnimationFrame(done)) // 換主題那一次先算完,這一次只換底色
          document.querySelector('[data-data-table-outer]').parentElement.style.background = color
        }, ground.restyle ?? ''),
        settleFrames: 10,
        notFound: server.notFound,
      })
      const quiet = (label) => (ground.fade ? othersSettled(page) : untilSettled(page, label, { pendingTimers: false })) // 只換底色或捲動,沒有計時器要等
      if (ground.fade) {
        await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
        await othersSettled(page)
        const fading = await page.evaluate(async () => {
          const fade = document.querySelector('[data-data-table-outer]').parentElement.getAnimations().find((a) => a.transitionProperty === 'background-color')
          if (fade) fade.currentTime = 50_000_000
          return fade?.playState === 'running'
        })
        if (!fading) throw new StoryRenderInstrumentError({ storyId: STORY, kind: 'wait-for-timeout', reason: 'S6「漸變到一半」:容器的底色沒有在漸變,量不到這一種' })
        await othersSettled(page)
      }
      // 每個點都取格子左上角內距裡的空白;直捲軸上方那一格取正中央
      const at = await page.evaluate(() => {
        const corner = (el) => { const r = el?.getBoundingClientRect(); return r && { x: Math.round(r.x) + 3, y: Math.round(r.y) + 4 } }
        const cells = (sel) => [...document.querySelectorAll(sel)]
        const row = '[data-datatable-rows]'
        return {
          表身: corner(cells(`${row} [data-datatable-panel="center"] [data-cell-id]`)[1]),
          左釘選欄: corner(cells(`${row} [data-datatable-panel="left"] [data-cell-id]`)[0]),
          表頭: corner(cells('[data-datatable-header-panel="center"] [role="columnheader"]')[1]),
          左釘選表頭: corner(cells('[data-datatable-header-panel="left"] [role="columnheader"]')[0]),
          右釘選欄: corner(cells(`${row} [data-datatable-panel="right"] [data-cell-id], ${row} [data-datatable-panel="right"]`)[0]),
          直捲軸上方: (() => {
            const bar = document.querySelector('[data-datatable-vscroll-proxy]')?.getBoundingClientRect()
            const head = document.querySelector('[data-datatable-header-panel="center"]')?.getBoundingClientRect()
            return bar?.width && head ? { x: Math.round(bar.x + bar.width / 2), y: Math.round(head.y + head.height / 2) } : null
          })(),
        }
      })
      const put = (key, shot) => results[key].push({ id: ground.id, ...judgeGround(ground, at, shot, want) })
      const rowsBefore = await mountedRows(page)
      const now = await shootGround(page, quiet)
      const want = await withCss(page, BARE_CSS + (ground.pageLike ? `html ${HOLDER}{background:none !important}` : ''), '拿掉實底', async () => PNG.sync.read(await page.screenshot()), quiet)
      put('now', now)
      for (const [name, { css, only }] of Object.entries(sabotage)) {
        if (!only || only === ground.id) put(name, await withCss(page, css, `對照組 ${name}`, () => shootGround(page, quiet), quiet))
      }
      if (ground.fade && !blockRun) {
        await untilRowsFilled(page, rowsBefore)
        results.fading.push(...await walkFading(browser, page))
        if (SELFTEST) {
          results.辛.push(...await walkFading(browser, page, 'onRoot'))
          results.壬.push(...await walkFading(browser, page, 'noRing'))
        }
      }
      if (ground.id === '自訂底色') {
        results.switched.push(...await switchTheme(browser, page, 'S9'), ...await switchTheme(browser, page, 'S12'))
        if (SELFTEST) {
          results.癸.push(...await switchTheme(browser, page, 'S9', '--dt-underlay'))
          results.寅.push(...await switchTheme(browser, page, 'S12', undefined, '--dt-surface'))
        }
      }
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrumentFailure = error
      return results
    } finally { await closeBrowserBetweenRounds(browser) }
  }
  return results
}

const instrumentExit = () => {
  // story 開不起來是儀器失效(exit 2):不是產品裁決,也絕不算通過(selftest 亦同 —— 不得算成「對照組如預期紅」)
  console.error(`✗ ${instrumentFailure.message}`)
  console.error('✗ data-table-scrollbar-color:儀器失效 —— 這次沒有量完兩個主題')
  process.exit(2)
}
const sameSet = (a, b) => a.length === b.length && [...a].sort().join('|') === [...b].sort().join('|')

let exitCode = 0
try {
  const themes = await measureThemes()
  const grounds = instrumentFailure ? null : await measureGrounds({ sabotage: SELFTEST ? GROUND_SABOTAGE : {} })
  const pins = instrumentFailure ? [] : [...await measurePins(false), ...await measureSwaps(false), ...await measureOpen(false), ...await measureFirstRows(false), ...await measurePublicFrame(false)]
  // 儀器失效時不判:少一個主題的量測不能當成「顏色沒翻」(沒量到 ≠ 沒問題,結尾另以 exit 2 紅)
  if (!instrumentFailure) {
    const red = [...judge(themes.now), ...checkSource(TABLE_CSS)]
    for (const g of grounds.now) { console.log(g.line); if (!g.ok) red.push(`S6 ${g.id}`) }
    for (const g of [...grounds.fading, ...grounds.switched, ...pins]) { console.log(g.line); if (!g.ok) red.push(g.id) }
    console.log(red.length ? `\n✗ ${red.length} 項未通過` : '\n✓ 捲軸跟著主題翻,交會方塊與軌道同色,滑塊與原生同色;表格在各種底色的容器裡都不變色')
    exitCode = red.length ? 1 : 0
  }
  if (SELFTEST && !instrumentFailure) {
    // 每一組只准紅在它該紅的那一條:多紅、少紅都算量具答錯
    const settle = (name, red, want, may = []) => {
      const ok = sameSet(red.filter((id) => !may.includes(id)), want)
      console.log(`${ok ? '✓' : '✗'} 對照組 ${name}:應紅 ${want.join('、')}${may.length ? `(${may.join('、')} 紅不紅都可)` : ''} / 實際紅 ${red.join('、') || '(沒有)'}`)
      if (!ok) exitCode = 1
      return ok
    }
    const redOf = (rows) => { for (const r of rows) console.log(r.line); return rows.filter((r) => !r.ok).map((r) => r.id) }
    const title = (name) => console.log(`\n── 對照組 ${name} ──`)
    const right = []
    for (const [key, name, want, may] of [
      ['scheme', '甲 強制 color-scheme:light', ['S1'], []],
      ['corner', '乙 交會方塊藏起來(修前的形狀)', ['S2-dark'], ['S2-light']],
      ['thumb', '丙 直捲軸改成自訂色', ['S4-light', 'S4-dark'], ['S1', 'S2-light', 'S2-dark']],
    ]) { title(name); right.push(settle(name, judge(themes[key]), want, may)) }
    title('丁 原始碼換回修前的自訂色')
    // 只換宣告那一行:註解裡也寫了同一串字,換到註解等於沒弄壞
    right.push(settle('丁', checkSource(TABLE_CSS.replace(/^(\s*)scrollbar-color:\s*auto;/m, '$1scrollbar-color: var(--scrollbar-thumb) var(--scrollbar-track);')), ['S5']))
    title('戊 實底寫死成頁面底色(修前)')
    right.push(settle('戊', redOf(grounds.戊), GROUNDS.filter((g) => g.id !== '頁面' && !g.pageLike).map((g) => g.id)))
    title('己 只在漸變走完時看')
    const blocked = await measureGrounds({ grounds: GROUNDS.filter((g) => g.later || g.restyle), blockRun: true })
    if (!instrumentFailure) {
      right.push(settle('己', redOf(blocked.now), ['漸變到一半']))
      title('庚 實底跟著漸層的顏色走')
      right.push(settle('庚', redOf(grounds.庚), ['漸層底,產品沒有宣告']))
      title('辛 漸變途中也寫進根節點的變數(修前)')
      right.push(settle('辛', redOf(grounds.辛), ['S7']))
      title('壬 外框線那一圈停在舊顏色')
      right.push(settle('壬', redOf(grounds.壬), ['S8']))
      title('癸 換主題時讀完再寫根節點的變數(修前)')
      right.push(settle('癸', redOf(grounds.癸), ['S9']))
      title('寅 產品的底色改回會往下繼承')
      right.push(settle('寅', redOf(grounds.寅), ['S12']))
      title('子 寫過的塊改用一般集合記(只加不刪)')
      right.push(settle('子', redOf(await measurePins(true)), ['S10']))
      title('丑 判斷底色有沒有變時只比顏色')
      right.push(settle('丑', redOf(await measureSwaps(true)), ['S11']))
      title('卯 表頭高那個變數改回會往下繼承(修前)')
      right.push(settle('卯', redOf(await measureOpen(true)), ['S13']))
      title('辰 第一次畫把表頭高當 0(修前)')
      right.push(settle('辰', redOf(await measureFirstRows(true)), ['S14']))
      title('巳 公開的換成表格本體那一份(修前)')
      right.push(settle('巳', redOf(await measurePublicFrame(true)), ['S15']))
      console.log(right.every(Boolean) ? '\n✓ 對照組:十六組都只紅在該紅的那一條(量具有效)' : '\n✗ 對照組:量具該紅的沒紅,或紅錯了條')
    }
  }
} finally { await server.stop() }

if (instrumentFailure) instrumentExit()
process.exit(exitCode)
