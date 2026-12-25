#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/SelectMenu/select-menu.spec.md#Empty state 「選單裡不是選項的列一律走 MenuItem 的列幾何」
 * @implements packages/design-system/src/components/SelectMenu/select-menu.spec.md#Empty state 「**md 浮層高 = 8 + 32 + 8 = 48px,與 1 筆結果等高**」 value:GROUP_PAD
 * @implements packages/design-system/src/components/SelectMenu/select-menu.spec.md#Empty state 「**沒有任何最小高度**」
 * @implements packages/design-system/src/components/SelectMenu/select-menu.spec.md#Empty state 「非互動:`role="presentation"` + `pointer-events-none`;次要色 `text-fg-muted`」
 * @implements packages/design-system/src/components/SelectMenu/select-menu.spec.md#Loading 「**只在選單內**:清單裡沒有任何可顯示的選項時,Empty 槽渲 `<CommandLoading label={loadingText} />`」
 * @implements packages/design-system/src/components/SelectMenu/select-menu.spec.md#Suggestions 「**預設版型 = 一個群組 + 標題「建議」**(`suggestionsLabel`,可覆寫)」
 * @implements packages/design-system/src/components/Menu/menu-item.spec.md#Message row 「md 一列訊息 = 8 + 32 + 8 = 48px,與 1 筆選項等高;沒有任何最小高度」
 * @implements packages/design-system/src/components/SelectMenu/select-menu.spec.md#遠端搜尋 「| 非空 | true | **不顯示舊選項** | 「載入選項中」 |」
 * @implements packages/design-system/src/components/SelectMenu/select-menu.spec.md#遠端搜尋 「關鍵字空而且有給 `suggestions` → 照列;其餘不顯示 `options`」
 * @implements packages/design-system/src/components/SelectMenu/select-menu.spec.md#A11y 預設 「Tab(清單寫著「選項載入失敗，請重試」)— 先到「重試」」
 * @implements packages/design-system/src/components/Field/field-controls.spec.md#Loading state 「不轉、也不變紅,用 `optionsError`,只在選單內說」
 * @implements packages/design-system/src/components/SelectMenu/select-menu-load-error.spec.md#載入失敗 「選項抓失敗時,清單寫**一列**「選項載入失敗，請重試」,「重試」是句中連結」
 * @implements packages/design-system/src/components/SelectMenu/select-menu-load-error.spec.md#載入失敗 「位置、列高、字色跟「沒有選項」那一列相同(`./select-menu.spec.md`「Empty state」訊息列規格),沒有另外一列「重試」」
 * @implements packages/design-system/src/components/SelectMenu/select-menu-load-error.spec.md#載入失敗 「呼叫 `onRetry`。選單不關、搜尋字不清」
 * 選單訊息列閘(2026-09-08 user 拍板;2026-09-09 user 拍板改版:兩個字兩件事 / 遠端清舊清單 / 建議群組)
 *
 * 共識:選單(SelectMenu / Command / Select / Combobox / PeoplePicker)裡「不是選項的列」一律走 MenuItem 的列幾何 ——
 *   「沒有選項 / 沒有結果」= 一列 `<MenuItem message>`(非互動、次要色、字級同選項、內容置中),住在 MenuGroup(py-2)裡,
 *   中尺寸 8 + 32 + 8 = 48,與 1 筆結果等高;沒有任何最小高度。
 *   兩個字兩件事(2026-09-09):
 *     `optionsLoading` = 選項清單在抓 → 指示**只在選單內**(清單沒有任何可顯示選項時,Empty 槽渲載入訊息列:前綴轉圈 + 可見文字,
 *       role=status);觸發點 / 搜尋列**不**轉圈。
 *     `loading` = 這個值在讀取 / 驗證 / 儲存(Field 家族)→ 觸發點右側、ChevronDown 左邊的轉圈 + aria-busy,選單關著也在。
 *   遠端搜尋(filterOption=false):關鍵字空 → 建議群組(必有標題「建議」);抓資料中 → 舊清單不顯示、只剩載入列;
 *     後端回來 → 換結果;真的沒有 → 「沒有選項」;沒建議也沒在載入 → 「輸入關鍵字搜尋」提示列。選項為 0 的群組不畫。
 *
 * 這支閘把上面每一句量成像素(不看 class;每個 story 逐條印 ✓/✗):
 *   M1 「沒有選項」列高 = 一列選項高(md 32;sm 28 / lg 36),MenuGroup 上下各 8 → 整個 [cmdk-empty] = 48(md),
 *      且與同元件 1 筆純文字結果的 [cmdk-list] 等高(用遠端搜尋 story 打字到 1 筆來量;人員列有頭像 + 描述比較高,只驗 8 + 列高 + 8)
 *   M2 載入中訊息列同高 48(md),列內轉圈的 layout 寬高 = ICON_SIZE(md 16 / lg 20),文字可見(不是 sr-only)
 *   M3 訊息列內容水平置中:內容(文字,或轉圈 + 文字整組)中心 x 與列中心 x 誤差 ≤ 1px
 *   M4 選項載入中,搜尋列 [cmdk-input-wrapper] **沒有**轉圈、沒有 aria-busy,input 仍可輸入
 *   M5 觸發點:optionsLoading → 觸發點**沒有**轉圈;loading(值處理中)→ 觸發點有 16px 轉圈在 ChevronDown 左邊 + aria-busy(選單關著也在)
 *   M6 搜尋在觸發點的 Select 0 筆:整個 [cmdk-list] = 48(md),不得多 16(空群組不畫)
 *   M7 訊息列不可互動:pointer-events none、role=presentation(沒有選項 / 提示)/ role=status(載入中)、
 *      hit-test 打不到它、滑鼠移上去底色不變(等 transition-colors 150ms 過完再量)
 *   M8 遠端搜尋(Select / Combobox / PeoplePicker 各一):開啟 = 建議群組 → 打字 → 舊清單不見、載入列在轉、觸發點 / 搜尋列不轉圈
 *      → 後端回來換成結果(1 筆)、沒有建議標題 → 打不存在的字 → 後端回來「沒有選項 / 沒有人員」→ 清掉關鍵字 → 建議回來
 *   M9 群組自動分隔線:可見群組之間恰好一條 1px 線(第一個可見群組沒有),搜尋後剩一組就沒有線
 *   M10 建議群組標題:遠端搜尋關鍵字空時恰一個可見群組、標題「建議」、[cmdk-group-heading] 有 id、
 *      [cmdk-group-items][role=group] 的 aria-labelledby 指向它、標題列 role=presentation、字重 medium(≥ 500)
 *   M11 提示列:遠端搜尋、沒有建議、沒在載入 → 一列「輸入關鍵字搜尋」(role=presentation、同幾何),不是「沒有選項」
 *   M12 載入失敗(BL-978;不可打字的單選 / 欄位內搜尋的單選與多選 / 浮層內搜尋的單選與多選 / 選人員各走一次):
 *      恰一列「選項載入失敗，請重試」、清單裡沒有任何選項列(含建立列、「不限」),位置 / 高 / 字色 / 字級逐項等於「沒有選項」那一列;
 *      「重試」有底線、滑鼠打得到;讀屏區恰好一處寫著整句;欄位不變紅、不轉圈。
 *      鍵盤:Tab 到「重試」而且選單不關 → Shift+Tab 回原處 → 再 Tab → Enter / 空白鍵 → onRetry 恰一次、選單不關、搜尋字還在、
 *      換成「載入選項中」、焦點回原處;在「重試」上再按 Tab 照原本的 Tab 規則離開。滑鼠按也恰一次、焦點回原處。
 *      對照:已經有選項的清單帶著失敗 → 照列選項、沒有失敗列;遠端關鍵字空時的建議也照列,打了字才寫失敗;自訂的句子裡沒有「重試」→ 連結接在句尾
 *
 * 數字出處(本檔不新造任何數字):
 *   列高 sm 28 / md 32 / lg 36 = `--field-height-{sm,md,lg}`(packages/design-system/src/tokens/uiSize/uiSize.css 的 `:root` 段 `--field-height-*`);
 *     訊息列吃 ROW_PADDING_BY_SIZE 的 py = (field-height − 1lh) / 2(patterns/element-anatomy/item-anatomy.tsx 的 `ROW_PADDING_BY_SIZE`),所以列高 = field-height
 *   群組上下留白 8 = MenuGroup `py-2`(components/Menu/menu-item.tsx MenuGroup)
 *   轉圈 sm/md 16、lg 20 = ICON_SIZE(tokens/uiSize/icon-size.ts 宣告、item-anatomy.tsx re-export;components/Command/command.tsx CommandLoading 用 ICON_SIZE[size])
 *   群組標題字重 medium = MenuItem header `font-medium`(components/Menu/menu-item.tsx header 分支)
 *   置中容差 1px = 任務指定的量測容差(不是設計值)
 *
 * 對照組:`--selftest` 把期望值改成不可能的值(列高 0 / 群組留白 0 / 轉圈 0 / 置中容差 −1 / 標題與提示文案改成不存在的字 /
 *   「該沒有轉圈」翻成「該有」)必須紅;兩種模式都先把 M1 的量測值印出來並要求 > 0 —— 儀器活著才算數(M32「儀器要先有對照組」)。
 * 非同步 story(PeoplePicker 名錄 1.5 秒後才到;遠端搜尋 800ms 後端)用 Playwright 假時鐘凍住再 runFor,不靠 wall-clock 搶拍。
 * 瀏覽器:同一個 page 逐 story `goto`(--single-process 沙箱下不開第二個 context;參 scripts/lib/launch-browser.mjs)。
 * 靜態站:預設 storybook-static;`--static=<dir>` 或環境變數 MENU_STATIC 指到別的 build(平行工作時不碰主 build)。
 * 開 story(2026-09-25 起):lib/launch-browser.mjs 的 openStory(全部瀏覽器閘共用的唯一實作)—— Storybook 回報渲染完成
 *   (含 play)+ render-health 之後才開始操作;取代原本「load + 等觸發點(15 秒逾時被 catch 吞掉)」。story 開不起來 =
 *   儀器失效:點名 story、附同源 404、exit 1(不用 2:lib/gate-selftest-meta.mjs 在 2026-09-25 修正前把 exit 2 讀成「環境起不來 → 略過」,沒量到會被 meta-test 當成綠)—— 不是產品裁決,不再混進「前提失敗」,--selftest 下也不算「紅得對」。
 *   假時鐘暫停段:Storybook 的 afterEach(a11y addon 在那一步跑 axe,靠計時器推進)永遠走不到 finished(實測停在 afterEach),
 *   那段改等「這一則的 phase 至少到 afterEach」—— story 渲染與 play 都已完成,同一個性質,只是換成假時鐘下看得到的終點訊號。
 *   這個判定走 openStory 的 finishedPhases 選項(同一份實作:錯誤頁 / 無預覽頁當場停),不再是本檔自己的 phase 檢查。
 */
import { readFileSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { launchBrowser, openStory, StoryRenderInstrumentError, requireStorybookBuild, installPendingTimerLedger, untilSettled } from '../../lib/launch-browser.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const staticArg = process.argv.find((a) => a.startsWith('--static='))?.slice('--static='.length)
const STATIC = staticArg ? resolve(staticArg) : (process.env.MENU_STATIC || join(REPO, 'storybook-static'))
const SELFTEST = process.argv.includes('--selftest')

// ── 期望值(出處見檔頭)──
const ROW_H = { sm: 28, md: 32, lg: 36 }
const GROUP_PAD = 8
const ICON = { sm: 16, md: 16, lg: 20 }
const CENTER_TOL = 1
// 共識文案(消費端可覆寫;這裡只驗 DS 預設值出現的 story)
const TEXT = { selectEmpty: '沒有選項', peopleEmpty: '沒有人員', loading: '載入選項中', hint: '輸入關鍵字搜尋', suggestions: '建議', loadError: '選項載入失敗，請重試', retry: '重試' }
// 對照組要證明每一個期望值各自讓某一條變紅,不是「有紅就好」(BL-943):記下每一條判定讀了哪幾個期望值,紅的那條讀過的才算
const readSince = new Set()
const wentRed = new Set()
const EXPECT = new Proxy(SELFTEST
  ? { row: { sm: 0, md: 0, lg: 0 }, pad: 0, icon: { sm: 0, md: 0, lg: 0 }, tol: -1, hint: '不存在的提示', loadError: '不存在的失敗字', retries: '0', suggested: -1, suggestions: '不存在的標題', headingWeight: 9999, spinnerAbsent: false }
  : { row: ROW_H, pad: GROUP_PAD, icon: ICON, tol: CENTER_TOL, hint: TEXT.hint, loadError: TEXT.loadError, retries: '1', suggested: 3, suggestions: TEXT.suggestions, headingWeight: 500, spinnerAbsent: true }, { get(values, key) { readSince.add(key); return values[key] } })
const EXPECT_KEYS = Object.keys(EXPECT)
const emptyH = (size) => EXPECT.pad * 2 + EXPECT.row[size]
const listH = (size, n) => EXPECT.pad * 2 + EXPECT.row[size] * n

const ID = {
  selectNoOptions: 'design-system-components-select-展示--no-options',
  selectLoading: 'design-system-components-select-展示--loading-first-open',
  selectValueLoading: 'design-system-components-select-展示--value-loading',
  selectRemote: 'design-system-components-select-展示--remote-search',
  selectGrouped: 'design-system-components-select-展示--grouped-search',
  comboboxLoading: 'design-system-components-combobox-展示--loading-first-open',
  comboboxValueLoading: 'design-system-components-combobox-展示--value-loading',
  comboboxRemote: 'design-system-components-combobox-展示--remote-search',
  comboboxRemoteHint: 'design-system-components-combobox-展示--remote-search-hint',
  peopleLoading: 'design-system-components-peoplepicker-展示--loading-first-open',
  peopleValueLoading: 'design-system-components-peoplepicker-展示--value-loading',
  peopleRemote: 'design-system-components-peoplepicker-展示--remote-search',
  peopleAsync: 'design-system-components-peoplepicker-展示--async-directory-load',
  commandNoResults: 'design-system-internal-command-展示--no-results',
  commandLoading: 'design-system-internal-command-展示--loading-first-open',
  commandPalette: 'design-system-internal-command-展示--command-palette',
  commandInline: 'design-system-internal-command-展示--inline-command',
  commandAction: 'design-system-internal-command-展示--action-command',
  menuMessages: 'design-system-internal-menu-展示--messages',
  loadError: 'design-system-components-selectmenu-展示--load-error',
}
const NONSENSE = '零零零不存在的關鍵字'

const near = (a, b, tol = 0.5) => typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= tol
const fmt = (n) => (typeof n === 'number' ? +n.toFixed(2) : String(n))
let failed = 0, broken = 0
const measured = []
const ck = (name, pass, detail = '') => { console.log(`${pass ? '✓' : '✗'} ${name}${detail ? ':' + detail : ''}`); if (!pass) { failed++; for (const key of readSince) wentRed.add(key) } readSince.clear() }
const bad = (name, detail = '') => { console.log(`✗ ${name}${detail ? ':' + detail : ''} —— 前提失敗(story 沒渲染出要量的東西),閘不能當「不適用」放行`); broken++ }

// ── 靜態站(先於一切)──
requireStorybookBuild(join(STATIC, 'index.json'), '先 build storybook(或 --static=<dir>)')
// 從本次獨佔的建置快照供檔(lib/a11y-static-server.mjs),不再讀活的 storybook-static —— 2026-09-24 別的 agent 同時 build-storybook 清空目錄,導致本機誤紅。
const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
// 失敗(非零結束或拋錯)一律附上同源 404 帳本:「儀器沒拿到檔」不得被讀成「story 沒渲染出訊息列」
process.on('exit', (code) => { if (code && server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', ')) })

// ── story 存在性:index.json 讀同一份快照,讓「查到的 story」與「實際服務的建置」是同一份 ──
const index = JSON.parse(readFileSync(join(server.snapshot?.dir ?? STATIC, 'index.json'), 'utf8')).entries
for (const [key, id] of Object.entries(ID)) if (!index[id]) bad(`story 存在:${key}`, id)
if (broken) { console.log('✗ 靜態站缺 story,先 build storybook'); await server.stop(); process.exit(1) }
const story = (id) => `${server.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`
const browser = await launchBrowser()
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
await installPendingTimerLedger(page)

// 頁內量尺(全部走 getBoundingClientRect / offsetWidth / elementFromPoint,不看 class)
await page.addInitScript(() => {
  const rect = (el) => { const r = el.getBoundingClientRect(); return { top: r.top, left: r.left, right: r.right, bottom: r.bottom, width: r.width, height: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 } }
  // 訊息列 = MenuGroup 直接子層的非互動列,而且內容置中(header 列是 flex-start;選項列 role=option 不在此列)
  const isMessageRow = (el) => { const cs = getComputedStyle(el); return cs.display === 'flex' && cs.justifyContent === 'center' }
  // 轉圈在 animate-spin 旋轉中,getBoundingClientRect 是旋轉後的外框(16px 轉到 45° 變 22.6);
  // layout 尺寸用 offsetWidth/offsetHeight,位置則先把動畫關掉量、量完還原。
  const spinBox = (sp) => {
    if (!sp) return null
    const prev = sp.style.animation; sp.style.animation = 'none'
    const b = rect(sp); const out = { w: sp.offsetWidth, h: sp.offsetHeight, left: b.left, right: b.right, cx: b.cx }
    sp.style.animation = prev
    return out
  }
  window.__mm = {
    rows: () => [...document.querySelectorAll('[role="group"] > [role="presentation"], [role="group"] > [role="status"]')].filter(isMessageRow),
    info(el, size) {
      const cs = getComputedStyle(el); const r = rect(el)
      const kids = [...el.children].map(rect).filter((k) => k.width > 0)
      const union = kids.length ? { left: Math.min(...kids.map((k) => k.left)), right: Math.max(...kids.map((k) => k.right)) } : null
      const spinner = spinBox(el.querySelector('.animate-spin'))
      const textEl = [...el.querySelectorAll('span')].find((s) => s.textContent.trim() && !s.closest('.animate-spin'))
      const tcs = textEl ? getComputedStyle(textEl) : null; const tr = textEl ? rect(textEl) : null
      const group = el.closest('[role="group"]'); const gr = group ? rect(group) : null
      const empty = el.closest('[cmdk-empty]')
      // 該列所在 density 的 field-height 實測(儀器對照:期望值 32 必須等於 token 在這裡解析出來的值)
      const probe = document.createElement('div'); probe.style.cssText = `position:absolute;width:1px;height:var(--field-height-${size})`
      el.appendChild(probe); const fieldHeight = probe.getBoundingClientRect().height; probe.remove()
      const hit = document.elementFromPoint(r.cx, r.cy)
      return {
        height: r.height, cx: r.cx, cy: r.cy, contentCx: union ? (union.left + union.right) / 2 : NaN,
        padTop: gr ? r.top - gr.top : NaN, padBottom: gr ? gr.bottom - r.bottom : NaN, groupHeight: gr ? gr.height : NaN,
        emptyHeight: empty ? rect(empty).height : null,
        role: el.getAttribute('role'), pointerEvents: cs.pointerEvents, bg: cs.backgroundColor, color: cs.color, fontWeight: cs.fontWeight, fontSize: cs.fontSize,
        text: (el.textContent || '').trim(), spinner, fieldHeight,
        textW: tr ? tr.width : 0, textH: tr ? tr.height : 0,
        textVisible: !!textEl && tr.width > 4 && tr.height > 4 && tcs.position !== 'absolute' && tcs.visibility !== 'hidden' && tcs.opacity !== '0' && tcs.clipPath === 'none',
        hitIsRow: !!hit && (hit === el || el.contains(hit)), hitTag: hit ? `${hit.tagName.toLowerCase()}[role=${hit.getAttribute('role')}]` : 'none',
      }
    },
    list() {
      const l = document.querySelector('[cmdk-list]')
      // 訊息列(CommandEmpty)住在 listbox 外面(a11y:listbox 裡不得有非 option 子元素,MUI 同構),所以「清單區高度」= 清單 + 訊息列
      const e = document.querySelector('[cmdk-empty]')
      return l ? { height: rect(l).height + (e ? rect(e).height : 0), items: document.querySelectorAll('[cmdk-item]').length, empty: !!e, busy: l.getAttribute('aria-busy') } : null
    },
    spinnerIn(sel) {
      const scope = document.querySelector(sel); if (!scope) return { scope: false }
      const chevron = scope.querySelector('svg.lucide-chevron-down')
      return { scope: true, spinner: spinBox(scope.querySelector('.animate-spin')), chevron: chevron ? rect(chevron) : null, busy: scope.getAttribute('aria-busy') }
    },
    // 可見群組:標題文字 / 標題 id / 群組容器 aria-labelledby / 標題列 role 與字重 / 上邊線
    groups() {
      return [...document.querySelectorAll('[cmdk-group]')].filter((g) => !g.hasAttribute('hidden')).map((g) => {
        const heading = g.querySelector('[cmdk-group-heading]')
        const headingRow = heading ? heading.firstElementChild : null
        const items = g.querySelector('[cmdk-group-items]')
        return {
          heading: heading?.textContent?.trim() ?? '', headingId: heading?.id ?? '',
          itemsRole: items?.getAttribute('role') ?? '', labelledBy: items?.getAttribute('aria-labelledby') ?? '',
          headingRole: headingRow?.getAttribute('role') ?? '', headingWeight: headingRow ? parseInt(getComputedStyle(headingRow).fontWeight, 10) : NaN,
          headingHeight: headingRow ? rect(headingRow).height : NaN,
          bt: parseFloat(getComputedStyle(g).borderTopWidth), items: g.querySelectorAll('[cmdk-item]').length,
        }
      })
    },
  }
})

/** story 開不起來(StoryRenderInstrumentError)的紀錄:儀器失效,不是產品裁決;結尾據此 exit 1。 */
const instrumentFails = []
/** 一段 story 的量測。story 開不起來 → 記成儀器失效、印出點名與 404,不跑該段斷言(不混進「前提失敗」),換下一段。 */
async function section(fn) {
  try { await fn() } catch (error) {
    if (!(error instanceof StoryRenderInstrumentError)) throw error
    console.log(`✗ ${error.message}`)
    instrumentFails.push({ story: error.storyId, detail: error.detail })
  }
}

// 假時鐘暫停後才為 true(見下方假時鐘段)
let clockPaused = false
/** 等畫面停下來(取代固定毫秒):平常 = untilSettled。假時鐘暫停時,頁面自己的 requestAnimationFrame 與計時器都停著,
 *  untilSettled 等不到影格 → 改由 Playwright 的輪詢(不吃假時鐘)逐格看同一件事:連續 10 格沒有 DOM 變動、沒有進行中的有限動畫。
 *  排隊中的計時器只由 clock.runFor 推進,撥之前不會自己到,不必等。 */
async function settled() {
  if (!clockPaused) return untilSettled(page)
  const quiet = await page.waitForFunction((frames) => {
    const w = (window.__mmQuiet ??= (() => { const q = { n: 0 }; new MutationObserver(() => { q.n = 0 }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true }); return q })())
    const moving = document.getAnimations().some((a) => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime))
    if (moving) w.n = 0
    if (++w.n <= frames) return false
    w.n = 0
    return true
  }, 10, { polling: 'raf', timeout: 10_000 }).then(() => true, () => false)
  if (!quiet) throw new StoryRenderInstrumentError({ storyId: '(假時鐘段)', url: page.url(), kind: 'dom-not-settled', reason: '10 秒內版面沒有停下來' })
}
/** openStory 的選項:平常 = 等 Storybook 回報渲染完成(finished)。假時鐘暫停時 afterEach 的 a11y 檢查(axe)靠計時器推進、
 *  永遠走不到 finished(實測停在 afterEach)→ 以 lib 的 finishedPhases 額外接受 'afterEach'(play 跑完之後才會走到的 phase:
 *  story 渲染與 play 都已完成,同一個性質)。判定仍是 openStory 第 3 步同一份實作 —— 錯誤頁 / 無預覽頁 / 別的 story 當場以儀器失效停;
 *  原本本檔自己寫的 phase 檢查(requireRenderFinished:false + waitFor 函式)沒有錯誤頁捷徑,壞掉的 story 要等滿 30 秒才以 wait-for-timeout 報出,
 *  而且為了補那段空窗把 render-health 上限放寬到 30 秒 —— 第 3 步已等到渲染完成,那個放寬不再需要。 */
// 2026-11-25 Storybook 10.6.9:afterEach 之前多一個 'completing'(setTimeout 等有限動畫),假時鐘暫停時就停在那裡 —— 一樣是 play 跑完之後的 phase,一併接受
const openOptions = () => (clockPaused
  ? { finishedPhases: ['completing', 'completed', 'afterEach', 'finished'], notFound: server.notFound }
  : { notFound: server.notFound })

/** 開 story 並打開選單:回 true / false(false = story 渲染了但選單沒開 → 呼叫端判「前提失敗」);story 本身開不起來丟 StoryRenderInstrumentError(section 接)。 */
async function open(id, waitSel = '[cmdk-list]') {
  // 渲染完成(含 play)+ render-health —— 取代「load + 等觸發點 15 秒(逾時被吞)」
  await openStory(page, story(id), openOptions())
  // 訊息列在 listbox 外,0 筆時 [cmdk-list] 高度 0 → Playwright 預設等「可見」會逾時;一律等「掛上 DOM」
  let ok = !!(await page.$(waitSel))
  if (!ok) {
    // 2026-09-09 user:「為何遠端搜尋名錄的範例預設要打開選單?」→ 互動示範不再 defaultOpen(只有「載入中 / 沒有選項 /
    // 值讀取中」這種開啟態快照才預設開);閘改成像使用者一樣點觸發器打開,再量。
    // 「開著沒」直接讀觸發點的 aria-expanded(渲染已完成,這個值就是答案),不再用「1.5 秒內沒出現 = 沒開」這個代理。
    const trigger = page.locator('#storybook-root [role="combobox"]').first()
    const expanded = await trigger.getAttribute('aria-expanded', { timeout: 5000 }).catch(() => null)
    if (expanded !== 'true' && !(await trigger.click({ timeout: 5000 }).then(() => true, () => false))) return false
    ok = await page.waitForSelector(waitSel, { timeout: 15000, state: 'attached' }).then(() => true).catch(() => false)
  }
  // Popover / Dialog 開啟動畫(zoom-in-95)結束後才量:動畫中量到的 rect 是 0.95 倍(實測 45.6 而非 48)
  await settled()
  return ok
}
const rows = (size = 'md') => page.evaluate((s) => window.__mm.rows().map((el) => window.__mm.info(el, s)), size)
const list = () => page.evaluate(() => window.__mm.list())
const groups = () => page.evaluate(() => window.__mm.groups())
const triggerSpin = () => page.evaluate(() => window.__mm.spinnerIn('#storybook-root [role="combobox"]'))
const inputSpin = () => page.evaluate(() => window.__mm.spinnerIn('[cmdk-input-wrapper]'))
const TRIGGER_INPUT = '#storybook-root [role="combobox"] input:not([aria-hidden="true"])'

/** 一列訊息列的全部斷言(M1/M2 高度、M3 置中、M7 不可互動;hover 另外量,要動滑鼠) */
function assertRow(label, r, { kind, size = 'md', text, role }) {
  const M = kind === 'loading' ? 'M2' : kind === 'hint' ? 'M11' : 'M1'
  const rowH = EXPECT.row[size]
  const box = r.emptyHeight ?? r.groupHeight
  measured.push(r.height, r.groupHeight, box)
  console.log(`   ${label} 量測:列高 ${fmt(r.height)} / 群組 ${fmt(r.groupHeight)} / ${r.emptyHeight != null ? '[cmdk-empty]' : '容器'} ${fmt(box)} / 留白 ${fmt(r.padTop)}+${fmt(r.padBottom)} / 字級 ${r.fontSize} 字重 ${r.fontWeight} 色 ${r.color}`)
  ck(`${label} ${M} 訊息列高 = 一列選項高(${size} ${rowH})`, near(r.height, rowH), `${fmt(r.height)};--field-height-${size} 實測 ${fmt(r.fieldHeight)}`)
  ck(`${label} ${M} MenuGroup 上下留白各 ${EXPECT.pad}`, near(r.padTop, EXPECT.pad) && near(r.padBottom, EXPECT.pad), `上 ${fmt(r.padTop)} / 下 ${fmt(r.padBottom)}`)
  ck(`${label} ${M} 整個 ${r.emptyHeight != null ? '[cmdk-empty]' : 'MenuGroup'} = ${EXPECT.pad} + ${rowH} + ${EXPECT.pad} = ${emptyH(size)}`, near(box, emptyH(size)), `${fmt(box)}`)
  if (kind === 'loading') {
    ck(`${label} M2 列內轉圈 layout 寬高 = ICON_SIZE.${size} = ${EXPECT.icon[size]}`, !!r.spinner && near(r.spinner.w, EXPECT.icon[size]) && near(r.spinner.h, EXPECT.icon[size]), r.spinner ? `${fmt(r.spinner.w)}×${fmt(r.spinner.h)}` : '列內沒有轉圈')
    ck(`${label} M2 載入文字可見(不是 sr-only)`, r.textVisible, `「${r.text}」文字框 ${fmt(r.textW)}×${fmt(r.textH)}`)
  }
  if (kind === 'hint') ck(`${label} M11 提示列文案 = 「${EXPECT.hint}」(不是「${TEXT.selectEmpty}」)`, r.text === EXPECT.hint, `實際「${r.text}」`)
  else if (text) ck(`${label} 文案 = 「${text}」(共識預設)`, r.text === text, `實際「${r.text}」`)
  ck(`${label} M3 內容水平置中(誤差 ≤ ${EXPECT.tol}px)`, Math.abs(r.contentCx - r.cx) <= EXPECT.tol, `內容中心 ${fmt(r.contentCx)} vs 列中心 ${fmt(r.cx)},差 ${fmt(Math.abs(r.contentCx - r.cx))}`)
  const wantRole = role ?? (kind === 'loading' ? 'status' : 'presentation')
  ck(`${label} M7 pointer-events none`, r.pointerEvents === 'none', r.pointerEvents)
  ck(`${label} M7 role = ${wantRole}`, r.role === wantRole, String(r.role))
  ck(`${label} M7 hit-test 打不到訊息列`, !r.hitIsRow, `列中心點打到 ${r.hitTag}`)
}

/** M7 hover:滑鼠移到第 i 列訊息列上,等底色過渡過完再量 */
async function hoverCheck(label, i = 0) {
  await page.mouse.move(2, 2); await settled()
  const a = await page.evaluate((k) => { const r = window.__mm.rows()[k]; if (!r) return null; const b = r.getBoundingClientRect(); return { bg: getComputedStyle(r).backgroundColor, x: b.left + b.width / 2, y: b.top + b.height / 2 } }, i)
  if (!a) { bad(`${label} M7 hover 前提:找得到訊息列`); return }
  await page.mouse.move(a.x, a.y); await settled()
  const after = await page.evaluate((k) => getComputedStyle(window.__mm.rows()[k]).backgroundColor, i)
  ck(`${label} M7 滑鼠移上去沒有 hover 底色`, a.bg === after, `${a.bg} → ${after}`)
}

/** M5(值處理中 loading):觸發點內 16px 轉圈在 ChevronDown 左邊 + aria-busy */
function assertTriggerValueLoading(label, t, size = 'md') {
  if (!t.scope) { bad(`${label} M5 前提:找得到觸發點 [role=combobox]`); return }
  ck(`${label} M5 值處理中 → 觸發點內有 ${EXPECT.icon[size]}px 轉圈`, !!t.spinner && near(t.spinner.w, EXPECT.icon[size]) && near(t.spinner.h, EXPECT.icon[size]), t.spinner ? `${fmt(t.spinner.w)}×${fmt(t.spinner.h)}` : '觸發點內沒有轉圈')
  ck(`${label} M5 轉圈在 ChevronDown 左邊`, !!t.spinner && !!t.chevron && t.spinner.right <= t.chevron.left + 0.5, t.spinner && t.chevron ? `轉圈右緣 ${fmt(t.spinner.right)} ≤ 箭頭左緣 ${fmt(t.chevron.left)}(箭頭 ${fmt(t.chevron.width)}px)` : '缺轉圈或箭頭')
  ck(`${label} M5 觸發點 aria-busy`, t.busy === 'true', String(t.busy))
}
/** M5(選項載入中 optionsLoading):觸發點**沒有**轉圈、沒有 aria-busy */
async function assertTriggerNoSpinner(label) {
  const t = await triggerSpin()
  if (!t.scope) { bad(`${label} M5 前提:找得到觸發點 [role=combobox]`); return }
  ck(`${label} M5 選項載入中 → 觸發點沒有轉圈(指示只在選單內)`, (!t.spinner) === EXPECT.spinnerAbsent, t.spinner ? '觸發點還有轉圈' : '沒有')
  ck(`${label} M5 選項載入中 → 觸發點沒有 aria-busy`, (t.busy !== 'true') === EXPECT.spinnerAbsent, String(t.busy))
}
/** M4(選項載入中):搜尋列**沒有**轉圈、沒有 aria-busy;input 仍可輸入(輸入後清掉) */
async function assertInputNoSpinner(label, { type = true } = {}) {
  const w = await inputSpin()
  if (!w.scope) { bad(`${label} M4 前提:找得到 [cmdk-input-wrapper]`); return }
  ck(`${label} M4 選項載入中 → 搜尋列沒有轉圈`, (!w.spinner) === EXPECT.spinnerAbsent, w.spinner ? `搜尋列還有 ${fmt(w.spinner.w)}px 轉圈` : '沒有')
  ck(`${label} M4 搜尋列沒有 aria-busy`, (w.busy !== 'true') === EXPECT.spinnerAbsent, String(w.busy))
  if (!type) return
  const inp = page.locator('[cmdk-input]')
  // 等受控輸入的 state 提交(React commit)後再讀值 / 清空
  await inp.fill('a'); await settled()
  const v = await inp.inputValue()
  ck(`${label} M4 載入中 input 仍可輸入`, v === 'a', `打「a」後 value=「${v}」`)
  await inp.fill(''); await settled()
}

/** M10:建議群組 —— 恰一個可見群組、標題「建議」、id ↔ aria-labelledby、標題列 role=presentation、字重 medium、標題列高 = 一列 */
function assertSuggestionGroup(label, gs, expectItems) {
  ck(`${label} M10 關鍵字空 → 恰一個可見群組`, gs.length === 1, `${gs.length} 組(${gs.map((g) => g.heading || '(無標題)').join(' / ')})`)
  const g = gs[0]
  if (!g) return
  ck(`${label} M10 群組標題 = 「${EXPECT.suggestions}」`, g.heading === EXPECT.suggestions, `實際「${g.heading}」`)
  ck(`${label} M10 標題有 id 且 [role=group] aria-labelledby 指向它`, !!g.headingId && g.itemsRole === 'group' && g.labelledBy === g.headingId, `id=${g.headingId || '(無)'} / role=${g.itemsRole} / labelledby=${g.labelledBy || '(無)'}`)
  ck(`${label} M10 標題列 role=presentation、字重 ≥ ${EXPECT.headingWeight}(medium 是群組標題的辨識訊號)`, g.headingRole === 'presentation' && g.headingWeight >= EXPECT.headingWeight, `role=${g.headingRole} / 字重 ${g.headingWeight}`)
  ck(`${label} M10 標題列高 = 一列選項高(${EXPECT.row.md})`, near(g.headingHeight, EXPECT.row.md), `${fmt(g.headingHeight)}`)
  measured.push(g.headingHeight)
  if (expectItems != null) ck(`${label} M10 建議 ${expectItems} 筆`, g.items === expectItems, `${g.items} 筆`)
}

/** M8:遠端搜尋完整流程(建議 → 打字 → 清舊 + 載入列 → 結果 → 沒有 → 清掉關鍵字回建議)。假時鐘必須已安裝。 */
async function remoteFlow(label, { inputSel, hit, hitLabel, emptyText, suggestionCount, plainRow = true }) {
  const gs0 = await groups()
  assertSuggestionGroup(label, gs0, suggestionCount)
  const before = await list()
  const inp = page.locator(inputSel)
  // 每一步等 cmdk 過濾與受控 state 提交;runFor(900) 把 800ms 的假後端撥過去,再等回應寫回清單的那次提交
  await inp.fill(hit); await settled()
  const during = await list(); const rs = await rows()
  ck(`${label} M8 打「${hit}」抓資料中 → 舊清單(建議 ${before?.items} 筆)不顯示`, !!during && during.items === 0 && during.empty, `${during?.items} 筆,empty=${during?.empty}`)
  ck(`${label} M8 抓資料中 listbox aria-busy`, during?.busy === 'true', String(during?.busy))
  if (rs.length !== 1) bad(`${label} M8 前提:抓資料中恰好 1 列訊息列`, `${rs.length} 列`)
  else assertRow(`${label} 抓資料中`, rs[0], { kind: 'loading', text: TEXT.loading })
  await assertTriggerNoSpinner(`${label} 抓資料中`)
  { const w = await inputSpin(); if (w.scope) ck(`${label} M4 抓資料中 → 搜尋列沒有轉圈`, (!w.spinner) === EXPECT.spinnerAbsent, w.spinner ? '搜尋列還有轉圈' : '沒有') }
  await page.clock.runFor(900); await settled()
  const after = await list(); const gs1 = await groups()
  ck(`${label} M8 後端回來 → 1 筆「${hitLabel}」`, !!after && after.items === 1 && !after.empty, `${after?.items} 筆,empty=${after?.empty}`)
  ck(`${label} M8 結果不是部分清單 → 沒有「${TEXT.suggestions}」標題`, gs1.length === 1 && gs1[0].heading === '', `${gs1.map((g) => g.heading || '(無標題)').join(' / ')}`)
  if (after) {
    // 1 筆結果的清單高 = 8 + 該列實際高 + 8(人員列有頭像 + 描述,比純文字列高;純文字列 = 32 → 48,與沒有選項時等高)
    const itemH = await page.evaluate(() => document.querySelector('[cmdk-item]')?.getBoundingClientRect().height ?? NaN)
    measured.push(after.height, itemH)
    ck(`${label} M1 1 筆結果 [cmdk-list] = ${EXPECT.pad} + 列高 + ${EXPECT.pad}`, near(after.height, EXPECT.pad * 2 + itemH), `${fmt(after.height)}(列高 ${fmt(itemH)})`)
    if (plainRow) ck(`${label} M1 純文字列 1 筆結果 [cmdk-list] = ${emptyH('md')}(= 沒有選項時的 [cmdk-list])`, near(after.height, emptyH('md')), `${fmt(after.height)}`)
  }
  await inp.fill(NONSENSE); await settled()
  await page.clock.runFor(900); await settled()
  const none = await list(); const rs2 = await rows()
  ck(`${label} M8 後端回空 → 0 筆、訊息列`, !!none && none.items === 0 && none.empty, `${none?.items} 筆,empty=${none?.empty}`)
  if (rs2.length !== 1) bad(`${label} M8 前提:後端回空恰好 1 列訊息列`, `${rs2.length} 列`)
  else assertRow(`${label} 後端回空`, rs2[0], { kind: 'empty', text: emptyText })
  await inp.fill(''); await settled()
  const back = await list(); const gs2 = await groups()
  ck(`${label} M8 清掉關鍵字 → 建議回來(${suggestionCount} 筆 + 標題)`, !!back && back.items === suggestionCount && !back.empty && gs2.length === 1 && gs2[0].heading === EXPECT.suggestions, `${back?.items} 筆,標題「${gs2[0]?.heading ?? ''}」`)
}

let selectEmptyList = null

// ═══ Select ═══
await section(async () => {
  const L = 'Select 沒有選項'
  if (!(await open(ID.selectNoOptions))) bad(`${L} 前提:選單有打開([cmdk-list])`)
  else {
    const rs = await rows()
    if (rs.length !== 1) bad(`${L} 前提:恰好 1 列訊息列`, `${rs.length} 列`)
    else { assertRow(L, rs[0], { kind: 'empty', text: TEXT.selectEmpty }); await hoverCheck(L) }
    const l = await list(); measured.push(l.height); selectEmptyList = l.height
    ck(`${L} M6 整個 [cmdk-list] = ${emptyH('md')}(空群組不畫,不得多 16)`, near(l.height, emptyH('md')), `${fmt(l.height)};選項 ${l.items} 筆`)
  }
})
await section(async () => {
  const L = 'Select 選項載入中(首次開啟)'
  if (!(await open(ID.selectLoading))) bad(`${L} 前提:選單有打開`)
  else {
    const rs = await rows()
    if (rs.length !== 1) bad(`${L} 前提:恰好 1 列訊息列`, `${rs.length} 列`)
    else { assertRow(L, rs[0], { kind: 'loading', text: TEXT.loading }); await hoverCheck(L) }
    await assertTriggerNoSpinner(L)
    const l = await list(); measured.push(l.height)
    ck(`${L} M6 整個 [cmdk-list] = ${emptyH('md')}`, near(l.height, emptyH('md')), `${fmt(l.height)}`)
    ck(`${L} listbox aria-busy`, l.busy === 'true', String(l.busy))
  }
})
await section(async () => {
  const L = 'Select 值處理中(選單關著)'
  if (!(await open(ID.selectValueLoading, '#storybook-root [role="combobox"]'))) bad(`${L} 前提:觸發點有渲染`)
  else assertTriggerValueLoading(L, await triggerSpin())
})

// ═══ Combobox ═══
await section(async () => {
  const L = 'Combobox 選項載入中(首次開啟)'
  if (!(await open(ID.comboboxLoading))) bad(`${L} 前提:選單有打開`)
  else {
    const rs = await rows()
    if (rs.length !== 1) bad(`${L} 前提:恰好 1 列訊息列`, `${rs.length} 列`)
    else { assertRow(L, rs[0], { kind: 'loading', text: TEXT.loading }); await hoverCheck(L) }
    await assertTriggerNoSpinner(L)
    await assertInputNoSpinner(L)
    const l = await list(); measured.push(l.height)
    ck(`${L} 整個 [cmdk-list] = ${emptyH('md')}`, near(l.height, emptyH('md')), `${fmt(l.height)}`)
  }
})
await section(async () => {
  const L = 'Combobox 值處理中(選單關著)'
  if (!(await open(ID.comboboxValueLoading, '#storybook-root [role="combobox"]'))) bad(`${L} 前提:觸發點有渲染`)
  else assertTriggerValueLoading(L, await triggerSpin())
})
await section(async () => {
  const L = 'Combobox 遠端搜尋(還沒打字、沒有建議)'
  if (!(await open(ID.comboboxRemoteHint))) bad(`${L} 前提:選單有打開`)
  else {
    const rs = await rows()
    if (rs.length !== 1) bad(`${L} 前提:恰好 1 列訊息列`, `${rs.length} 列`)
    else { assertRow(L, rs[0], { kind: 'hint' }); await hoverCheck(L) }
    const l = await list(); measured.push(l.height)
    ck(`${L} 整個 [cmdk-list] = ${emptyH('md')}`, near(l.height, emptyH('md')), `${fmt(l.height)}`)
    await assertInputNoSpinner(L, { type: false })
  }
})

// ═══ PeoplePicker ═══
await section(async () => {
  const L = 'PeoplePicker 選項載入中(首次開啟)'
  if (!(await open(ID.peopleLoading))) bad(`${L} 前提:選單有打開`)
  else {
    const rs = await rows()
    if (rs.length !== 1) bad(`${L} 前提:恰好 1 列訊息列`, `${rs.length} 列`)
    else { assertRow(L, rs[0], { kind: 'loading', text: TEXT.loading }); await hoverCheck(L) }
    await assertTriggerNoSpinner(L)
    const l = await list(); measured.push(l.height)
    ck(`${L} 整個 [cmdk-list] = ${emptyH('md')}`, near(l.height, emptyH('md')), `${fmt(l.height)}`)
  }
})
await section(async () => {
  const L = 'PeoplePicker 值處理中(選單關著)'
  if (!(await open(ID.peopleValueLoading, '#storybook-root [role="combobox"]'))) bad(`${L} 前提:觸發點有渲染`)
  else assertTriggerValueLoading(L, await triggerSpin())
})

// ═══ Command(inline / dialog)═══
await section(async () => {
  const L = 'Command 無結果'
  if (!(await open(ID.commandNoResults))) bad(`${L} 前提:清單有渲染`)
  else {
    const rs = await rows()
    if (rs.length !== 1) bad(`${L} 前提:恰好 1 列訊息列`, `${rs.length} 列`)
    else { assertRow(L, rs[0], { kind: 'empty' }); await hoverCheck(L) }
    const l = await list(); measured.push(l.height)
    ck(`${L} 整個 [cmdk-list] = ${emptyH('md')}`, near(l.height, emptyH('md')), `${fmt(l.height)}`)
    const inp = page.locator('[cmdk-input]'); await inp.fill(''); await settled()
    const back = await list()
    ck(`${L} 清掉關鍵字 → 結果回來、[cmdk-empty] 不顯示`, back.items > 0 && !back.empty, `${back.items} 筆,empty=${back.empty}`)
  }
})
await section(async () => {
  const L = 'Command 載入中(首次開啟)'
  if (!(await open(ID.commandLoading))) bad(`${L} 前提:清單有渲染`)
  else {
    const rs = await rows()
    if (rs.length !== 1) bad(`${L} 前提:恰好 1 列訊息列`, `${rs.length} 列`)
    else { assertRow(L, rs[0], { kind: 'loading' }); await hoverCheck(L) }
    const l = await list(); measured.push(l.height)
    ck(`${L} 整個 [cmdk-list] = ${emptyH('md')}`, near(l.height, emptyH('md')), `${fmt(l.height)}`)
    await assertInputNoSpinner(L)
  }
})
for (const [key, L] of [['commandInline', 'Command 行內搜尋清單'], ['commandAction', 'Command 純動作指令'], ['commandPalette', 'Command 全域指令面板']]) await section(async () => {
  if (!(await open(ID[key], key === 'commandPalette' ? '#storybook-root button' : '[cmdk-list]'))) { bad(`${L} 前提:story 有渲染`); return }
  if (key === 'commandPalette') {
    await page.locator('#storybook-root button').first().click()
    const ok = await page.waitForSelector('[cmdk-list]', { timeout: 5000 }).then(() => true).catch(() => false)
    // 等指令面板(Dialog)開啟動畫走完再量(同 open())
    await settled()
    if (!ok) { bad(`${L} 前提:點按鈕後指令面板有打開`); return }
  }
  const l0 = await list()
  ck(`${L} 有結果時 [cmdk-empty] 不顯示`, l0.items > 0 && !l0.empty, `${l0.items} 筆,empty=${l0.empty}`)
  // 等 cmdk 依關鍵字重新過濾後的提交
  const inp = page.locator('[cmdk-input]'); await inp.fill(NONSENSE); await settled()
  const zero = { list: await list(), rows: await rows() }
  if (!zero.list || zero.list.items !== 0 || zero.rows.length !== 1) { bad(`${L} 前提:打不存在的字 → 0 筆、1 列訊息列`, `${zero.list?.items} 筆 / ${zero.rows.length} 列`); return }
  assertRow(L, zero.rows[0], { kind: 'empty' }); await hoverCheck(L)
  measured.push(zero.list.height)
  ck(`${L} 整個 [cmdk-list] = ${emptyH('md')}`, near(zero.list.height, emptyH('md')), `${fmt(zero.list.height)}`)
})

// ═══ Menu 訊息列(primitive 本尊:兩列都是手組的 MenuItem message,role 都是 presentation)═══
await section(async () => {
  const L = 'Menu 訊息列'
  if (!(await open(ID.menuMessages, '[role="group"]'))) bad(`${L} 前提:story 有渲染`)
  else {
    const rs = await rows()
    if (rs.length !== 2) bad(`${L} 前提:恰好 2 列訊息列(沒有人員 / 載入中)`, `${rs.length} 列`)
    else {
      assertRow(`${L}「沒有人員」`, rs[0], { kind: 'empty', text: TEXT.peopleEmpty }); await hoverCheck(`${L}「沒有人員」`, 0)
      assertRow(`${L}「載入中」`, rs[1], { kind: 'loading', text: TEXT.loading, role: 'presentation' }); await hoverCheck(`${L}「載入中」`, 1)
    }
  }
})

// ═══ M9 群組自動分隔線(Select 分組 + 搜尋;不吃時鐘,放假時鐘之前)═══
await section(async () => {
  const L = 'Select 分組搜尋'
  if (!(await open(ID.selectGrouped))) bad(`${L} 前提:選單有打開`)
  else {
    const g0 = await groups()
    ck(`${L} M9 兩個可見群組`, g0.length === 2, `${g0.length} 組(${g0.map((g) => g.heading).join(' / ')})`)
    ck(`${L} M9 第一個可見群組沒有上邊線、第二個有 1px`, g0.length === 2 && g0[0].bt === 0 && g0[1].bt === 1, g0.map((g) => g.bt).join(','))
    await page.keyboard.type('日圓')
    // 等 cmdk 依關鍵字重新過濾、群組分隔線重算後的提交
    await settled()
    const g1 = await groups()
    ck(`${L} M9 搜尋只剩「亞洲」一組 → 沒有線`, g1.length === 1 && g1[0].bt === 0, `${g1.length} 組,線 ${g1.map((g) => g.bt).join(',')}`)
    for (let i = 0; i < 2; i++) await page.keyboard.press('Backspace')
    await page.keyboard.type('元')
    await settled()
    const g2 = await groups()
    ck(`${L} M9 「元」同時命中兩組 → 恰好一條線在第二組`, g2.length === 2 && g2[0].bt === 0 && g2[1].bt === 1, `${g2.length} 組,線 ${g2.map((g) => g.bt).join(',')}`)
  }
})

// ═══ M12 載入失敗(規則 select-menu-load-error.spec.md)═══
const M12_CELLS = [
  { key: 'plain', name: '不可打字的單選', home: 'list', leaves: true, press: 'Enter' },
  { key: 'select', name: '欄位內搜尋的單選(遠端)', home: 'trigger', type: '不', leaves: true, press: 'Space' },
  { key: 'combobox', name: '浮層內搜尋的多選', home: 'popup', type: '不', leaves: false, press: 'Enter' },
  { key: 'inline', name: '欄位內搜尋的多選', home: 'trigger', type: '不', leaves: true, press: 'Enter' },
  { key: 'button', name: '按鈕打開、浮層內搜尋的單選', home: 'popup', type: '不', leaves: true, press: 'Space' },
  { key: 'people', name: '選人員', home: 'trigger', type: '王', leaves: true, press: 'Space' },
]
const HOME_NAME = { list: '清單', trigger: '欄位內搜尋框', popup: '浮層內搜尋框' }
/** 這一刻的狀態:選單開著沒、焦點在哪、打了什麼字、重試幾次、失敗列與連結長相 */
const M12_TRIGGER = '[role="combobox"], button[aria-haspopup]'
const m12State = (key) => page.evaluate(([k, sel]) => {
  const host = document.querySelector(`[data-probe="${k}"]`)
  const field = host.querySelector(sel)
  const a = document.activeElement
  const link = document.querySelector('[data-options-retry]')
  const empty = document.querySelector('[cmdk-empty]')
  const row = window.__mm.rows()[0]
  const pop = document.querySelector('[cmdk-root]')?.closest('[role="dialog"]')
  const box = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height } }
  const at = !a || a === document.body ? 'body'
    : a === link ? 'retry' : a.matches('[cmdk-input]') ? 'popup' : a.matches('[cmdk-list]') ? 'list'
    : field.contains(a) ? (a.matches('input') ? 'trigger' : 'field')
    : a.closest('[data-probe]') ? `next:${a.closest('[data-probe]').dataset.probe}` : a.tagName.toLowerCase()
  const typed = [...host.querySelectorAll('input:not([aria-hidden="true"])'), ...document.querySelectorAll('[cmdk-input]')].map((i) => i.value).join('')
  const rowCs = row && getComputedStyle(row), linkCs = link && getComputedStyle(link)
  const lb = link && box(link)
  return {
    open: field.getAttribute('aria-expanded') === 'true' && !!document.querySelector('[cmdk-list]'),
    at, typed, retried: host.dataset.retried, invalid: host.querySelectorAll('[aria-invalid="true"]').length, busy: host.querySelectorAll('[aria-busy="true"], [role="progressbar"], .animate-spin').length,
    options: document.querySelectorAll('[cmdk-item]').length, rows: window.__mm.rows().length, text: row?.textContent ?? '',
    row: row && pop ? { x: box(row).x - box(pop).x, y: box(row).y - box(pop).y, w: box(row).w, h: box(row).h, popH: box(pop).h, emptyH: box(empty).h, color: rowCs.color, fontSize: rowCs.fontSize, fontWeight: rowCs.fontWeight } : null,
    link: link ? { tag: link.tagName, text: link.textContent, underline: linkCs.textDecorationLine, color: linkCs.color, hit: document.elementFromPoint(lb.x + lb.w / 2, lb.y + lb.h / 2) === link, inside: row.contains(link), describedBy: document.getElementById(link.getAttribute('aria-describedby') ?? '')?.textContent ?? '' } : null,
    said: [...document.querySelectorAll('[role="status"], [aria-live]')].filter((e) => e.textContent.includes('失敗')).length,
  }
}, [key, M12_TRIGGER])
async function m12Open(c, type = c.type) {
  await openStory(page, story(ID.loadError), openOptions())
  await page.locator(`[data-probe="${c.key}"]`).locator(M12_TRIGGER).first().click()
  if (!(await page.waitForSelector('[cmdk-list]', { timeout: 15000, state: 'attached' }).then(() => true, () => false))) return false
  await settled()
  if (type) { await page.keyboard.type(type); await settled() }
  return true
}
const press = async (key) => { await page.keyboard.press(key); await settled() }
let emptyRow = null
await section(async () => {
  if (!(await m12Open({ key: 'empty' }))) { bad('M12 前提:「沒有選項」對照的選單有打開'); return }
  const s = await m12State('empty')
  if (s.text !== TEXT.selectEmpty || !s.row) bad('M12 前提:對照那一格寫「沒有選項」', s.text)
  else emptyRow = s.row
})
for (const c of M12_CELLS) await section(async () => {
  const L = `${c.name} 載入失敗`
  if (!(await m12Open(c))) { bad(`${L} 前提:選單有打開`); return }
  const rs = await rows()
  if (rs.length !== 1) { bad(`${L} 前提:恰好 1 列訊息列`, `${rs.length} 列`); return }
  assertRow(L, rs[0], { kind: 'empty', text: EXPECT.loadError })
  const s0 = await m12State(c.key)
  ck(`${L} M12 清單裡沒有任何選項列(沒有另外一列「重試」、建立列、「不限」)`, s0.options === 0, `${s0.options} 列`)
  if (c.key === 'plain' && emptyRow) ck(`${L} M12 位置、列高、字色、字級逐項等於「沒有選項」那一列`, JSON.stringify(s0.row) === JSON.stringify(emptyRow), `${JSON.stringify(s0.row)} vs ${JSON.stringify(emptyRow)}`)
  else if (emptyRow && s0.row) ck(`${L} M12 列高、字色、字級等於「沒有選項」那一列`, ['h', 'emptyH', 'color', 'fontSize', 'fontWeight'].every((k) => s0.row[k] === emptyRow[k]), ['h', 'emptyH', 'color', 'fontSize', 'fontWeight'].map((k) => `${k} ${s0.row[k]}`).join(' / '))
  if (!s0.link) { ck(`${L} M12 句子裡有「${TEXT.retry}」連結`, false, '找不到'); return }
  ck(`${L} M12 「${TEXT.retry}」是句中連結:按鈕、有底線、字色跟旁邊的字不同`, s0.link.tag === 'BUTTON' && s0.link.text === TEXT.retry && s0.link.inside && s0.link.underline === 'underline' && s0.link.color !== s0.row.color, `${s0.link.tag}「${s0.link.text}」${s0.link.underline} ${s0.link.color}(旁邊 ${s0.row.color})`)
  ck(`${L} M12 滑鼠打得到「${TEXT.retry}」`, s0.link.hit)
  ck(`${L} M12 讀屏區恰好一處寫著失敗、連結的說明是整句`, s0.said === 1 && s0.link.describedBy === EXPECT.loadError, `${s0.said} 處;說明「${s0.link.describedBy}」`)
  ck(`${L} M12 欄位不變紅、不轉圈`, s0.invalid === 0 && s0.busy === 0, `紅 ${s0.invalid}、轉圈 ${s0.busy}`)
  ck(`${L} M12 焦點起點在${HOME_NAME[c.home]}`, s0.at === c.home, s0.at)
  await press('ArrowDown')
  await press('Tab'); const s1 = await m12State(c.key)
  ck(`${L} M12 Tab → 焦點到「${TEXT.retry}」、選單不關`, s1.open && s1.at === 'retry', `${s1.open ? '開著' : '關了'},焦點 ${s1.at}`)
  await press('Shift+Tab'); const s2 = await m12State(c.key)
  ck(`${L} M12 Shift+Tab → 回${HOME_NAME[c.home]}、選單不關`, s2.open && s2.at === c.home, `${s2.open ? '開著' : '關了'},焦點 ${s2.at}`)
  await press('Tab'); await press(c.press); const s3 = await m12State(c.key)
  ck(`${L} M12 ${c.press === 'Space' ? '空白鍵' : c.press} → onRetry 恰 ${EXPECT.retries} 次`, s3.retried === EXPECT.retries, `${s3.retried} 次`)
  ck(`${L} M12 重試後選單不關、同一列換成「${TEXT.loading}」、連結不見`, s3.open && s3.rows === 1 && s3.text === TEXT.loading && !s3.link, `${s3.open ? '開著' : '關了'};「${s3.text}」`)
  ck(`${L} M12 重試後焦點回${HOME_NAME[c.home]}、搜尋字還在`, s3.at === c.home && s3.typed === (c.type ?? ''), `焦點 ${s3.at};「${s3.typed}」`)
  if (c.type) { await page.keyboard.type('好'); await settled(); const t = await m12State(c.key); ck(`${L} M12 重試後接著打字照樣進搜尋框`, t.typed === `${c.type}好`, `「${t.typed}」`) }
})
for (const c of M12_CELLS) await section(async () => {
  const L = `${c.name} 載入失敗`
  // 在「重試」上再按 Tab:單選、或搜尋框在欄位內 → 收起、到觸發欄位的下一格;浮層內搜尋的多選 → 在面板裡繞回搜尋框
  if (!(await m12Open(c, ''))) { bad(`${L} 前提:選單有打開`); return }
  await press('Tab'); await press('Tab'); const s = await m12State(c.key)
  const next = `next:${[...M12_CELLS.map((x) => x.key), 'kept'][M12_CELLS.indexOf(c) + 1]}`
  if (c.leaves) ck(`${L} M12 在「${TEXT.retry}」上按 Tab → 收起、到下一格`, !s.open && s.at === next, `${s.open ? '還開著' : '收起'},焦點 ${s.at}(要 ${next})`)
  else ck(`${L} M12 在「${TEXT.retry}」上按 Tab → 在面板裡繞回${HOME_NAME[c.home]}`, s.open && s.at === c.home, `${s.open ? '開著' : '關了'},焦點 ${s.at}`)
  ck(`${L} M12 只按 Tab 不會重試`, s.retried === '0', `${s.retried} 次`)
})
for (const c of M12_CELLS) await section(async () => {
  const L = `${c.name} 載入失敗`
  if (!(await m12Open(c))) { bad(`${L} 前提:選單有打開`); return }
  await page.locator('[data-options-retry]').click({ timeout: 5000 }).catch(() => {}); await settled()
  const s = await m12State(c.key)
  ck(`${L} M12 滑鼠按「${TEXT.retry}」→ 恰 ${EXPECT.retries} 次、選單不關、焦點在${HOME_NAME[c.home]}、搜尋字還在`, s.retried === EXPECT.retries && s.open && s.at === c.home && s.typed === (c.type ?? '') && s.text === TEXT.loading, `${s.retried} 次;${s.open ? '開著' : '關了'};焦點 ${s.at};「${s.typed}」;「${s.text}」`)
})
await section(async () => {
  if (!(await m12Open({ key: 'kept' }))) { bad('已有選項又載入失敗 前提:選單有打開'); return }
  const s = await m12State('kept')
  ck('已有選項又載入失敗 M12 照列選項、沒有失敗列', s.options === 3 && s.rows === 0 && !s.link, `${s.options} 筆、訊息列 ${s.rows}`)
})
await section(async () => {
  if (!(await m12Open({ key: 'suggested' }))) { bad('遠端有建議又載入失敗 前提:選單有打開'); return }
  const s = await m12State('suggested')
  ck('遠端有建議又載入失敗 M12 關鍵字空 → 照列建議、沒有失敗列', s.options === EXPECT.suggested && !s.link, `${s.options} 筆、連結 ${s.link ? '有' : '沒有'}`)
  await page.keyboard.type('不'); await settled(); const t = await m12State('suggested')
  ck('遠端有建議又載入失敗 M12 打了字 → 不列建議、寫失敗', t.options === 0 && t.text === EXPECT.loadError, `${t.options} 筆;「${t.text}」`)
})
await section(async () => {
  if (!(await m12Open({ key: 'message' }))) { bad('自訂失敗句 前提:選單有打開'); return }
  const s = await m12State('message')
  ck(`自訂失敗句 M12 句子裡沒有「${TEXT.retry}」→ 連結接在句尾、還是一列`, s.text === `沒有網路連線 ${TEXT.retry}` && s.link?.text === TEXT.retry && s.link.hit && s.row?.h === ROW_H.md, `「${s.text}」列高 ${s.row?.h}`)
})

// ═══ 假時鐘段(install 之後的導覽都吃假時鐘;非同步 story 全放這裡)═══
const T0 = new Date('2026-09-09T00:00:00Z').getTime()
await page.clock.install({ time: T0 })
await page.clock.pauseAt(T0 + 1000)
clockPaused = true // 之後的 openStory 改等 phase 到 afterEach(見 openOptions)

// PeoplePicker 名錄非同步載入(前 1.5 秒 optionsLoading:觸發點不轉圈、選單裡「載入選項中」;名錄到了長出人員列)
await section(async () => {
  const L = 'PeoplePicker 名錄非同步載入'
  // 渲染與 play 完成 + render-health(假時鐘暫停:終點訊號 = phase 到 afterEach)—— 取代「load + 等觸發點 15 秒(逾時轉成前提失敗)」
  await openStory(page, story(ID.peopleAsync), openOptions())
  const ok = !!(await page.$('#storybook-root [role="combobox"]'))
  if (!ok) bad(`${L} 前提:觸發點有渲染`)
  else {
    await assertTriggerNoSpinner(`${L}(名錄未到)`)
    const box = await page.evaluate(() => { const r = document.querySelector('#storybook-root [role="combobox"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })
    await page.mouse.click(box.x, box.y)
    const opened = await page.waitForSelector('[cmdk-list]', { timeout: 5000, state: 'attached' }).then(() => true).catch(() => false)
    // 等 Popover 開啟動畫(zoom-in-95)走完再量(同 open())
    await settled()
    if (!opened) bad(`${L} 前提:點觸發點後選單有打開`)
    else {
      const rs = await rows()
      if (rs.length !== 1) bad(`${L} 前提:名錄未到時恰好 1 列訊息列`, `${rs.length} 列`)
      else assertRow(`${L}(名錄未到)`, rs[0], { kind: 'loading', text: TEXT.loading })
      await assertInputNoSpinner(`${L}(名錄未到)`, { type: false })
      // 名錄抵達(story 的 1.5 秒 setTimeout 由假時鐘撥過去)
      await page.clock.runFor(1600); await settled()
      const after = await list()
      ck(`${L}(名錄到了)訊息列消失、人員列長出來`, !!after && !after.empty && after.items > 0, `${after?.items} 筆,empty=${after?.empty}`)
    }
  }
})

// M8 / M10 遠端搜尋 ×3(Select:搜尋在觸發點 / Combobox:搜尋在浮層 / PeoplePicker single:搜尋在觸發點)
await section(async () => {
  const L = 'Select 遠端搜尋'
  if (!(await open(ID.selectRemote))) bad(`${L} 前提:選單有打開`)
  else await remoteFlow(L, { inputSel: TRIGGER_INPUT, hit: 'roadmap', hitLabel: '產品路線圖', emptyText: TEXT.selectEmpty, suggestionCount: 3 })
})
await section(async () => {
  const L = 'Combobox 遠端搜尋'
  if (!(await open(ID.comboboxRemote))) bad(`${L} 前提:選單有打開`)
  else await remoteFlow(L, { inputSel: '[cmdk-input]', hit: 'customer', hitLabel: 'CRM 客戶名單', emptyText: TEXT.selectEmpty, suggestionCount: 2 })
})
await section(async () => {
  const L = 'PeoplePicker 遠端搜尋名錄'
  if (!(await open(ID.peopleRemote))) bad(`${L} 前提:選單有打開`)
  else await remoteFlow(L, { inputSel: TRIGGER_INPUT, hit: 'bob', hitLabel: 'Bob Lin', emptyText: TEXT.peopleEmpty, suggestionCount: 2, plainRow: false })
})

await browser.close(); await server.stop()
const alive = measured.length > 0 && measured.every((v) => typeof v === 'number' && v > 0)
console.log(`\nM1 量測值(儀器活著檢查,${measured.length} 筆):${measured.map(fmt).join(', ')} → ${alive ? '全部 > 0' : '有 0 / 缺值'}`)
if (instrumentFails.length) {
  // 沒量到 ≠ 通過,也 ≠ 對照組紅了:這幾則一條斷言都沒跑(同源 404 帳本由上方 exit 監聽印出)
  console.log(`✗ 儀器失效:${instrumentFails.length} 則 story 沒量到 —— 這不是產品裁決,但本次不能宣稱它們符合共識:`)
  for (const f of instrumentFails) console.log(`  · ${f.story}:${f.detail}`)
  if (SELFTEST) { console.log('✗ selftest:有 story 沒量到 —— 紅的不全是對照組造成的,不能宣稱「紅得對」'); process.exit(1) }
}
if (SELFTEST) {
  const silent = EXPECT_KEYS.filter((key) => !wentRed.has(key))
  const ok = failed > 0 && broken === 0 && alive && silent.length === 0
  console.log(ok
    ? `✓ selftest:期望值改成不可能的值(列高 0 / 留白 0 / 轉圈 0 / 容差 −1 / 文案與標題改成不存在的字 / 「該沒有轉圈」翻成「該有」)後 ${failed} 條變紅,量測值都不是 0 —— 紅得對`
    : `✗ selftest:${failed ? '' : '期望值不可能仍全綠;'}${silent.length ? `改成不可能卻沒有任何一條紅的期望值:${silent.join('、')};` : ''}${broken ? `前提失敗 ${broken} 條(紅得不對);` : ''}${alive ? '' : '量測值有 0'}`)
  process.exit(ok ? 0 : 1)
}
if (!alive) { console.log('✗ 儀器對照失敗:M1 量測值有 0,綠燈不算數'); process.exit(1) }
if (failed || broken) { console.log(`✗ ${failed} 條斷言失敗、${broken} 條前提失敗`); process.exit(1) }
if (instrumentFails.length) process.exit(1)
console.log('✓ 選單訊息列:列幾何 / 置中 / 載入指示只在選單內 / 值處理中轉圈 / 遠端清舊清單 / 建議群組標題 / 提示列 / 載入失敗與重試 / 不可互動 全部符合共識')
process.exit(0)
