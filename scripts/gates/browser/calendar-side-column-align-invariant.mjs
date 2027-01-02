#!/usr/bin/env node
// @implements packages/design-system/src/components/Calendar/calendar-parts.spec.md#導覽小月曆 「**左欄的第一列與右邊工具列同一條中線;第一列是小月曆就對齊它的年月列**(兩種密度都成立)」
// @implements packages/design-system/src/components/Calendar/calendar-parts.spec.md#來源(BL-112 / BL-127) 「新來源排在清單最後、預設勾選」
// @implements packages/design-system/src/components/Calendar/calendar-parts.spec.md#來源(BL-112 / BL-127) 「打開時焦點在名稱」
// @implements packages/design-system/src/components/Calendar/calendar-parts.spec.md#來源(BL-112 / BL-127) 「**點一個就加進側欄並收起**,焦點回＋;**已經在側欄的不列**」
// @implements packages/design-system/src/components/Select/select.spec.md#plain 模式 「色票的顏色 = 選了以後畫面上真的會出現的那一階,不另挑淡底」
// @implements packages/design-system/src/components/Calendar/calendar-parts.spec.md#導覽小月曆 「**整欄的底 = `bg-surface`**,跟頁首、側欄同色」
// @implements packages/design-system/src/components/Calendar/calendar-parts.spec.md#導覽小月曆 「一天最多一顆,不管幾個事件、哪個來源」
// @implements packages/design-system/src/components/DateGrid/date-grid.spec.md#標記點 「水平置中,離格頂 4px;兩種密度相同」
// @implements packages/design-system/src/components/DateGrid/date-grid.spec.md#標記點 「沒傳 = 畫面與讀屏名稱都不變;`DatePicker` 不傳」
// @implements packages/design-system/src/components/DateGrid/date-grid.spec.md#標記點 「點到數字的距離 = 點的下緣到數字筆畫最上緣(放大 8 倍截圖,0–9 每個數字都量;不是量字框)」
/**
 * @gate-contract
 *   保證: 行事曆頁「左欄小月曆 + 右邊行事曆」並排時(2026-12-04 D15 乙;calendar-parts.spec.md「導覽小月曆」頂部對齊列),兩種密度(md / lg)都量
 *         範例「側欄:導覽小月曆與來源」:
 *         SC1 左欄第一列(小月曆年月那一排)的中線 = 右邊工具列的中線(±0.5);
 *         SC2 左欄的直線(border-right)從頁首底緣開始 = 左欄頂 = 頁首底(主區頂),中間不斷開;
 *         SC3 左欄頂到年月那一排上緣的讓出量 = 規格公式(tight + sm/2 − 小月曆內距 − xs/2;標準 2 / 寬鬆 8,用 token 量,不寫死)。
 *         SC4 側欄的新增入口(2026-12-22;calendar-parts.spec.md「來源」新增入口、新增來源的對話框):群組標題列尾的「新增來源」→ 選單底部的「新增來源」開新增對話框,
 *             裡面只有名稱、顏色兩個欄位、焦點在名稱;填名稱按「新增」→ 對話框關、清單最後多一列而且勾選、焦點回那顆按鈕(只量標準密度)。
 *         SC5 同一次新增裡的「顏色」= 前綴色票 + 名稱(select.spec.md「選顏色的選單」;user 2026-12-22):12 個選項每列都有一顆色票、圓 14 置中在 16 的圖示格,
 *             欄位上的已選值也有;選「洋紅色」加進清單後,勾選框的顏色 = 剛才那顆色票的顏色。
 *         SC6 ＋的選單(user 2026-12-22 選定;calendar-parts.spec.md「來源」側欄＋的選單),全程用鍵盤走:Enter 打開、焦點在搜尋框、有「建議」小標;每一項 = 色票(圓 14 在 16 格)、
 *             沒有勾選框、沒有已經在側欄的;打字換成搜尋結果(小標不在)、查無結果「沒有選項」;Esc 收起焦點回＋;↓ Enter 挑第二個 → 收起、焦點回＋、清單多一列而且勾選;再打開就不列它。
 *         SC7 小月曆的標記點(2026-12-30,BL-1515;calendar-parts.spec.md「標記有事件的日子」),兩種密度都量:有點的日子剛好是有事件的那幾天(期望值照範例的事件手寫);
 *             每顆 3px、水平置中、離格頂 4,不碰數字的字形框,離填色格的焦點白線(離邊 2–3px)1px;平常與鄰月 = --fg-muted、選中 = --on-emphasis;
 *             有點的日子讀屏名稱說得出幾個事件,沒點的不說;取消勾選「團隊會議」,只剩別的來源的日子。
 *         SC8 同一種點在 DateGrid 設計規格「狀態行為」的單選月曆(第一張):鄰月 = --fg-muted、不能選 = --fg-disabled、選中 = --on-emphasis、今天照常,而且沒有給標記的那幾張月曆一顆都沒有。
 *         SC9 日期選擇器打開的月曆(單日、區間兩張)沒有標記點,讀屏也不念事件:DateGrid 是共用的,小月曆的點不可以跟著長過去。
 *         SC10 點的下緣到數字筆畫最上緣的距離 = date-grid.spec.md「標記點」那張表(照實際畫字的系統字型查;兩種密度、一般與今天、0–9;放大 8 倍截圖數像素)。
 *             SC7 只用字型度量估「沒碰到」,估不準 1px;這一格量真的筆畫。表上沒有的字型只要求沒碰到,並印出量到的數。
 *         SC11 左欄的底 = --surface(calendar-parts.spec.md「導覽小月曆」放哪、多寬)。
 *   紅: --selftest 逐一造壞(各自點名的格必須紅):左欄上方讓出量拿掉、左欄被主區上方內距往下推 12、側欄沒有新增入口、新來源沒有勾選、色票改成淡底那一階、選項沒有色票、＋的選單沒有小標、列出已經加過的、日期選擇器長出標記點或念出事件、進場動畫拉長而沒等它收完就量(照等的那一組要全綠)。
 *   綠: 全部量到且照規格時 exit 0。開 story 走 lib/launch-browser.mjs openStory(等工具列與小月曆出現);量不到 = 儀器失效(exit 2)。
 *       中文字型:SC7–SC9 讀點之前先確認中文由真的中文字型畫(scripts/lib/cjk-font-probe.mjs probeCjkFont);前提不成立 = 儀器失效。
 *
 * Run: `node scripts/gates/browser/calendar-side-column-align-invariant.mjs [--selftest]`(讀 `<cwd>/storybook-static`)
 */
import { join } from 'node:path'
import { chromium } from 'playwright'
import { PNG } from 'pngjs'
import { capBrowserClose, INSTRUMENT_FAIL_MARKER, launchAgainIfClosedAtStart, launchBrowser, openStory, settleAfterInteraction, StoryRenderInstrumentError, SYSTEM_BROWSER_ARGS } from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { attachStaticRoutes } from '../../lib/static-route-registry.mjs'
import { launchProvisionedChromium } from '../../lib/playwright-runtime.mjs'
import { describeCjkFont, probeCjkFont } from '../../lib/cjk-font-probe.mjs'

const SELFTEST = process.argv.includes('--selftest')
const STORY = 'design-system-components-calendar-展示--sidebar-date-navigator-and-sources'
const DOT_STORY = 'design-system-internal-dategrid-設計規格--state-behavior'
const PICKER_STORIES = [['單日', 'default', 1], ['區間', 'range-picker', 2]]

// 進場動畫拉長:等動畫收完的量法照樣要綠,沒等的要紅
const SLOW_ENTER = '[data-state="open"] { animation-duration: 1500ms !important; }'

// 沒等就量的那一組:動畫停在第一格直到量完,機器多慢都量得到「還沒收完」(只拉長 1500ms 時,慢機器量到時動畫已經收完、對照組紅不了)
const HOLD_ENTER = ' html[data-hold-enter] [data-state="open"] { animation-play-state: paused !important; }'
const holdEnter = (page, on) => page.evaluate((v) => document.documentElement.toggleAttribute('data-hold-enter', v), on)

const MUTANTS = [
  { name: '左欄沒有底(深色跟右邊的行事曆同色)', expect: ['SC11'], css: '[data-calendar-side-column] { background: none !important; }' },
  { name: '左欄上方讓出量拿掉', expect: ['SC1', 'SC3'], css: '[data-calendar-side-column] { padding-top: 0 !important; }' },
  { name: '左欄被往下推 12(直線沒接上頁首)', expect: ['SC1', 'SC2'], css: '[data-calendar-side-column] { margin-top: 12px !important; }' },
  { name: '側欄沒有新增入口(2026-12-22 前)', expect: ['SC4'], noAddEntry: true },
  { name: '新來源沒有勾選(預設藏起來)', expect: ['SC4'], uncheckAdded: true },
  { name: '色票畫成淡底那一階(跟清單的勾選框不同色)', expect: ['SC5'], add: true, css: '[role="option"] [data-prefix-type="content"] > span > span { background: var(--color-magenta-1) !important; }' },
  { name: '＋的選單沒有「建議」小標', expect: ['SC6'], add: true, css: '[cmdk-group-heading] { display: none !important; }' },
  { name: '＋的選單列出已經在側欄的', expect: ['SC6'], relistAdded: true },
  { name: '選項沒有色票(顏色選單與＋的選單)', expect: ['SC5', 'SC6'], add: true, css: '[role="option"] [data-prefix-type="content"] { display: none !important; }' },
  { name: '進場動畫拉長而沒有等它收完就量', expect: ['SC5', 'SC6'], add: true, noSettle: true, css: SLOW_ENTER + HOLD_ENTER },
  { name: '標記點改放到數字下面', expect: ['SC7'], css: 'td > button::before { top: auto !important; bottom: 3px !important; }' },
  { name: '標記點往上 1px(貼到焦點白線)', expect: ['SC7'], css: 'td > button::before { top: 3px !important; }' },
  { name: '標記點往下 1px', expect: ['SC7', 'SC10'], css: 'td > button::before { top: 5px !important; }' },
  { name: '數字往上 1px(點沒動)', expect: ['SC10'], css: 'td > button { padding-bottom: 2px !important; }' },
  { name: '標記點 4px', expect: ['SC7'], css: 'td > button::before { width: 4px !important; height: 4px !important; }' },
  { name: '選中的日子點沒有換色', expect: ['SC7'], css: 'td[data-selected] > button::before { color: var(--fg-muted) !important; }' },
  { name: '不能選的點用平常的顏色', expect: ['SC8'], css: 'td[data-disabled] > button::before { color: var(--fg-muted) !important; }' },
  { name: '沒給標記的月曆也有點', expect: ['SC8'], css: 'td > button::before { content: "" !important; }' },
  { name: '日期選擇器也長出標記點', expect: ['SC9'], pickerMark: true },
  { name: '日期選擇器的日子念出事件', expect: ['SC9'], pickerName: true },
  { name: '側欄小月曆的鄰月日子也長出點', expect: ['SC7'], css: '[data-calendar-side-column] td[data-outside] > button::before { content: "" !important; }' },
  { name: '鄰月的點用更淡的顏色', expect: ['SC8'], css: 'td[data-outside] > button::before { color: var(--fg-disabled) !important; }' },
  { name: '有點的日子讀屏只念日期', expect: ['SC7'], dropCount: true },
  { name: '進場動畫拉長、照等', expect: [], add: true, css: SLOW_ENTER },
]

/** 等選單進場動畫收完再量:動畫中途整張選單是縮小的,色票 16 / 14 會量成 15.2 / 13.3(2026-12-22 CI 實測)。等不到靜止 = 儀器失效 */
async function settleMenu(page, mutant) {
  if (mutant?.noSettle) return
  await holdEnter(page, false)
  const quiet = await settleAfterInteraction(page)
  if (!quiet.ok) throw new StoryRenderInstrumentError({ storyId: STORY, kind: 'probe', reason: '選單打開後等不到靜止,量不到色票' })
}

const read = () => {
  const column = document.querySelector('[data-calendar-side-column]')
  const toolbar = document.querySelector('[data-calendar-toolbar]')
  const main = document.querySelector('main#app-shell-main')
  const label = column?.querySelector('[role="grid"]')?.parentElement?.querySelector('[role="status"]')
  const caption = label?.parentElement
  const month = column?.querySelector('[role="grid"]')?.parentElement
  if (!column || !toolbar || !main || !caption || !month) return null
  const R = (el) => el.getBoundingClientRect()
  const tokenPx = (expr, el = column) => { const p = document.createElement('div'); p.style.cssText = `position:absolute;height:${expr}`; el.appendChild(p); const v = p.getBoundingClientRect().height; p.remove(); return v }
  const tb = R(toolbar)
  const cap = R(caption)
  return {
    toolbarMid: (tb.top + tb.bottom) / 2,
    captionMid: (cap.top + cap.bottom) / 2,
    captionTop: cap.top,
    columnTop: R(column).top,
    borderRight: parseFloat(getComputedStyle(column).borderRightWidth),
    mainTop: R(main).top,
    // 規格公式的各項(用 token 量;小月曆內距 = 月曆那一格的 padding-top)
    tight: tokenPx('var(--layout-space-tight)'), sm: tokenPx('var(--field-height-sm)'), xs: tokenPx('var(--field-height-xs)'),
    monthPad: parseFloat(getComputedStyle(month).paddingTop),
    inset: parseFloat(getComputedStyle(column).paddingTop),
    bg: getComputedStyle(column).backgroundColor,
    surface: (() => { const p = document.createElement('i'); p.style.backgroundColor = 'var(--surface)'; column.append(p); const v = getComputedStyle(p).backgroundColor; p.remove(); return v })(),
  }
}

const near = (a, b) => Math.abs(a - b) <= 0.5

export function judge(m, density) {
  const results = []
  const check = (id, ok, detail = '') => results.push({ id: `${id}@${density}`, ok: Boolean(ok), detail })
  check('SC1 左欄年月列中線 = 工具列中線', near(m.captionMid, m.toolbarMid), `年月 ${m.captionMid.toFixed(2)} / 工具列 ${m.toolbarMid.toFixed(2)}`)
  check('SC2 左欄直線頂 = 頁首底', m.borderRight > 0 && near(m.columnTop, m.mainTop), `左欄頂 ${m.columnTop.toFixed(2)} / 主區頂(頁首底)${m.mainTop.toFixed(2)};直線 ${m.borderRight}px`)
  const want = m.tight + m.sm / 2 - m.monthPad - m.xs / 2
  check('SC3 讓出量 = tight + sm/2 − 小月曆內距 − xs/2', near(m.inset, want) && near(m.captionTop - m.columnTop, m.inset + m.monthPad), `讓出 ${m.inset} / 規格 ${want}(tight ${m.tight}、sm ${m.sm}、內距 ${m.monthPad}、xs ${m.xs})`)
  check('SC11 左欄的底 = --surface', m.bg === m.surface, `左欄 ${m.bg} / --surface ${m.surface}`)
  return results
}

/** SC7:小月曆每一格的標記點。範例的事件 2026-07:每一天有沒有、幾個(照事件的起訖手寫,不是抄輸出)。鄰月那幾格(6 / 28–30、8 / 1)沒有事件,一顆點都不該有;鄰月有點長怎樣由 SC8 量 */
const DOT_DAYS = { 7: 1, 8: 1, 9: 1, 10: 1, 15: 1, 16: 1, 17: 2, 18: 1, 19: 1, 20: 1, 21: 1, 23: 1, 24: 1, 27: 1, 28: 1 }
const DOT_DAYS_NO_MEETINGS = { 9: 1, 16: 1, 17: 2, 18: 1, 19: 1, 20: 1, 21: 1, 23: 1, 24: 1, 27: 1, 28: 1 }
const readDots = (root) => [...document.querySelectorAll(`${root} [role="grid"] td`)].map((td) => {
  const button = td.querySelector('button')
  if (!button) return null
  const token = (name) => { const p = document.createElement('i'); p.style.color = `var(${name})`; td.append(p); const c = getComputedStyle(p).color; p.remove(); return c }
  const s = getComputedStyle(button, '::before'), b = button.getBoundingClientRect()
  const range = document.createRange(); range.selectNodeContents(button)
  const ctx = document.createElement('canvas').getContext('2d'); const cs = getComputedStyle(button); ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
  const m = ctx.measureText(button.textContent), line = range.getBoundingClientRect()
  // 數字筆畫的上緣,用字型的度量估;度量取整數,會比實際偏高最多約 1px,所以下面只要求不碰到
  const digitTop = line.top - b.top + m.fontBoundingBoxAscent * (line.height / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) - m.actualBoundingBoxAscent
  const dot = s.content !== 'none' && s.content !== 'normal'
  const shift = new DOMMatrix(s.transform === 'none' ? '' : s.transform).m41 + (s.translate && s.translate !== 'none' ? (s.translate.includes('%') ? parseFloat(s.translate) / 100 * parseFloat(s.width) : parseFloat(s.translate)) : 0)
  return {
    day: td.dataset.day, outside: td.hasAttribute('data-outside'), selected: td.hasAttribute('data-selected'), today: td.hasAttribute('data-today'), disabled: td.hasAttribute('data-disabled'), grid: [...document.querySelectorAll('[role="grid"]')].indexOf(td.closest('[role="grid"]')), name: button.getAttribute('aria-label'), dot,
    ...(dot && { w: parseFloat(s.width), h: parseFloat(s.height), top: parseFloat(s.top), off: parseFloat(s.left) + shift + parseFloat(s.width) / 2 - b.width / 2, color: s.backgroundColor, want: token(td.hasAttribute('data-disabled') ? '--fg-disabled' : td.hasAttribute('data-selected') ? '--on-emphasis' : '--fg-muted'), gap: digitTop - parseFloat(s.top) - parseFloat(s.height) }),
  }
}).filter(Boolean)

/** 讀標記點之前先確認這張月曆的中文由真的中文字型畫:「點有沒有碰到數字」照字型的度量算。不成立 = 儀器失效,不判點 */
async function readDotCells(page, root, storyId) {
  const font = await probeCjkFont(page, { within: `${root} [role="grid"]` })
  if (!font.ok) throw new StoryRenderInstrumentError({ storyId, kind: 'probe', reason: describeCjkFont(font) })
  return page.evaluate(readDots, root)
}

/** 一顆點的大小、位置、顏色;回傳不對的地方 */
const dotLook = (c) => [
  !(c.w === c.h && near(c.w, 3) && Math.abs(c.top - 4) <= 0.1 && Math.abs(c.off) <= 0.1) && `${c.day} 點 ${c.w}×${c.h}、離格頂 ${c.top}、偏 ${c.off}`,
  !(c.gap >= 0) && `${c.day} 點碰到數字(估 ${c.gap.toFixed(2)})`,
  c.color !== c.want && `${c.day} 點的顏色 ${c.color},應為 ${c.want}`,
].filter(Boolean)

/** SC8:每一種狀態各有一天有點,別張月曆沒有 */
export function judgeDotStates(cells) {
  const dots = cells.filter((c) => c.dot), last = Math.max(...cells.map((c) => c.grid)), wrong = dots.flatMap(dotLook)
  if (dots.some((c) => c.grid !== 0)) wrong.push('沒有給標記的月曆也有點')
  const seen = { 鄰月: dots.some((c) => c.outside), 不能選: dots.some((c) => c.disabled), 選中: dots.some((c) => c.selected), 今天: dots.some((c) => c.today), 一般: dots.some((c) => !c.outside && !c.disabled && !c.selected && !c.today) }
  for (const [state, ok] of Object.entries(seen)) if (!ok) wrong.push(`${state}的日子沒有點`)
  const silent = dots.filter((c) => !/場會議/.test(c.name))
  if (silent.length) wrong.push(`${silent.map((c) => c.day).join('、')} 有點卻沒念`)
  return { id: 'SC8 每一種狀態的標記點', ok: wrong.length === 0, detail: wrong.slice(0, 4).join(';') || `${dots.length} 顆:${Object.keys(seen).join('、')}各有,顏色都對;其他 ${last} 張月曆 0 顆` }
}

/** SC9:日期選擇器打開的月曆,一顆點都沒有、一天都不念事件 */
export function judgePicker(cells, kind) {
  const marked = cells.filter((c) => c.dot || /事件/.test(c.name))
  return { id: `SC9 日期選擇器沒有標記點(${kind})`, ok: marked.length === 0, detail: marked.length ? `${marked.slice(0, 4).map((c) => c.day).join('、')} 有點或念了事件` : `${cells.length} 格都沒有` }
}

export function judgeDots(cells, days, id) {
  const wrong = []
  const got = Object.fromEntries(cells.filter((c) => c.dot && !c.outside).map((c) => [Number(c.day.slice(8)), Number(/，(\d+) 個事件/.exec(c.name)?.[1] ?? 0)]))
  if (JSON.stringify(got) !== JSON.stringify(days)) wrong.push(`有點的日子與讀屏念的個數 ${JSON.stringify(got)},應為 ${JSON.stringify(days)}`)
  for (const c of cells) {
    if (c.dot && c.outside) wrong.push(`${c.day} 是鄰月、沒有事件,卻有點`)
    if (!c.dot) { if (/個事件/.test(c.name)) wrong.push(`${c.day} 沒有點卻念了事件`); continue }
    wrong.push(...dotLook(c))
  }
  const gaps = cells.filter((c) => c.dot).map((c) => c.gap)
  return { id, ok: wrong.length === 0, detail: wrong.slice(0, 4).join(';') || `${Object.keys(got).length} 天有點;離數字至少 ${Math.min(...gaps).toFixed(2)}` }
}

/** SC10 的期望值:date-grid.spec.md「標記點」那張表(標準密度;寬鬆每格高 4,各多 2) */
const INK_GAPS = { Roboto: [1.9, 2.1], Inter: [1.7, 1.8], 'DejaVu Sans': [0.6, 0.8] }
const INK_SCALE = 8

/** SC10:把點塗紅、數字塗黑,截圖數「紅的最後一排」到「黑的第一排」。數字逐一換成 0–9,量完整組就換頁,不必還原 */
async function readInkGaps(page) {
  await page.addStyleTag({ content: 'td.day-marked > button { background: #fff !important; color: #000 !important; box-shadow: none !important; } td.day-marked > button::before { background: #f00 !important; } td.day-marked > button::after { background: #fff !important; }' })
  const gaps = []
  for (const [kind, today] of [['一般', false], ['今天', true]]) {
    const button = page.locator(`[data-calendar-side-column] td.day-marked${today ? '[data-today]' : ':not([data-today])'} > button`).first()
    for (let digit = 0; digit < 10; digit++) {
      const box = await button.evaluate((el, d) => { el.textContent = String(d); const { x, y, width, height } = el.getBoundingClientRect(); return { x, y, width, height } }, digit)
      const png = PNG.sync.read(await page.screenshot({ clip: box }))
      let dot = -1, ink = -1
      for (let y = 0; y < png.height; y++) for (let x = 0; x < png.width; x++) {
        const [r, g] = png.data.subarray((y * png.width + x) * 4)
        if (r > 250 && g < 128) dot = y
        if (r < 128 && ink < 0) ink = y
      }
      if (dot < 0 || ink < 0) throw new StoryRenderInstrumentError({ storyId: STORY, kind: 'probe', reason: `${kind}的「${digit}」截圖裡找不到${dot < 0 ? '點' : '數字'}` })
      gaps.push({ kind, digit, gap: (ink - dot - 1) / INK_SCALE })
    }
  }
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('DOM.enable'); await cdp.send('CSS.enable')
  const { root } = await cdp.send('DOM.getDocument')
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-calendar-side-column] td.day-marked > button' })
  const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId })
  await cdp.detach()
  return { gaps, font: fonts[0]?.familyName }
}

export function judgeInk({ gaps, font }, density) {
  const range = INK_GAPS[font]?.map((v) => v + (density === 'lg' ? 2 : 0))
  // 截圖一格 = 1/8px,表寫到 0.1:容差取一格
  const wrong = gaps.filter(({ gap }) => (range ? gap < range[0] - 1 / INK_SCALE || gap > range[1] + 1 / INK_SCALE : gap <= 0))
  const all = gaps.map(({ gap }) => gap)
  return { id: `SC10 點到數字筆畫@${density}`, ok: wrong.length === 0, detail: `${font}:${Math.min(...all)}–${Math.max(...all)}px,規格 ${range ? range.map((v) => v.toFixed(1)).join('–') : '沒有這種字型,只要求沒碰到'}${wrong.length ? `;不對的 ${wrong.slice(0, 4).map((w) => `${w.kind}「${w.digit}」${w.gap}`).join('、')}` : ''}` }
}

/** SC6:＋的選單,全程用鍵盤走。回報每一步看到的東西,判定在 judgeMenu */
async function runMenu(page, mutant) {
  const list = page.getByRole('group', { name: '我的行事曆' })
  const entry = page.locator('[data-calendar-side-column]').getByRole('button', { name: '新增來源' })
  const options = page.getByRole('option')
  const names = async () => (await list.locator('label').allTextContents()).map((t) => t.trim())
  const onEntry = () => entry.evaluate((el) => el === document.activeElement)
  const openMenu = async () => { if (mutant?.noSettle) await holdEnter(page, true); await entry.focus(); await page.keyboard.press('Enter'); await options.first().waitFor({ timeout: 5000 }); await settleMenu(page, mutant) }
  const closed = () => options.first().waitFor({ state: 'detached', timeout: 5000 })
  const settle = () => settleMenu(page)
  const before = await names()
  await openMenu()
  if (mutant?.relistAdded) await options.last().evaluate((el, name) => { el.textContent = name }, before[0])
  const inSearch = await page.evaluate(() => document.activeElement?.tagName === 'INPUT')
  const heading = await page.getByText('建議', { exact: true }).first().isVisible()
  const rows = await options.evaluateAll((els) => els.map((el) => {
    const cell = el.querySelector('[data-prefix-type="content"]')?.firstElementChild; const dot = cell?.firstElementChild
    return { name: el.textContent.trim(), cell: cell?.getBoundingClientRect().width ?? 0, dot: dot?.getBoundingClientRect().width ?? 0, checkbox: !!el.querySelector('[role="checkbox"], [data-state="checked"], [data-state="unchecked"]') }
  }))
  await page.keyboard.type('專案'); await settle()
  const found = (await options.allTextContents()).map((t) => t.trim())
  const headingWhileSearching = await page.getByText('建議', { exact: true }).first().isVisible()
  await page.keyboard.type('查無此名'); await settle()
  const empty = await page.getByText('沒有選項', { exact: true }).first().isVisible()
  await page.keyboard.press('Escape'); await closed(); await settle()
  const backAfterEsc = await onEntry()
  await openMenu(); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await closed(); await settle()
  const backAfterPick = await onEntry()
  const after = await names()
  const lastChecked = await list.getByRole('checkbox').last().isChecked()
  await openMenu()
  const relisted = (await options.allTextContents()).map((t) => t.trim()).includes(after.at(-1))
  await page.keyboard.press('Escape'); await closed(); await settle()
  return { before, after, inSearch, heading, rows, found, headingWhileSearching, empty, backAfterEsc, backAfterPick, lastChecked, relisted }
}

export function judgeMenu(m) {
  const wrong = []
  if (!m.inSearch) wrong.push('打開後焦點不在搜尋框')
  if (!m.heading) wrong.push('沒有「建議」小標')
  const noSwatch = m.rows.filter((r) => !(near(r.cell, 16) && near(r.dot, 14)))
  if (!m.rows.length || noSwatch.length) wrong.push(`沒有色票:${noSwatch.map((r) => r.name).join('、') || '一項都沒有'}`)
  if (m.rows.some((r) => r.checkbox)) wrong.push('選項有勾選框')
  const listed = [...m.rows.map((r) => r.name), ...m.found].filter((name) => m.before.includes(name))
  if (listed.length) wrong.push(`列出已經在側欄的:${listed.join('、')}`)
  if (m.found.length !== 1 || m.headingWhileSearching) wrong.push(`搜尋「專案」得到 ${m.found.length} 項、小標${m.headingWhileSearching ? '還在' : '不在'}`)
  if (!m.empty) wrong.push('查無結果沒有「沒有選項」')
  if (!m.backAfterEsc || !m.backAfterPick) wrong.push('收起後焦點沒回＋')
  if (m.after.length !== m.before.length + 1 || m.after.at(-1) !== m.rows[1]?.name || !m.lastChecked) wrong.push(`挑第二項後清單是 ${m.after.join('、')}`)
  if (m.relisted) wrong.push('剛加的又列出來')
  return { id: 'SC6 ＋的選單', ok: wrong.length === 0, detail: wrong.join(';') || `建議 ${m.rows.length} 項都有色票;挑「${m.after.at(-1)}」後加進清單、不再列出` }
}

/** SC4:從側欄的＋走完一次新增。回報每一步看到的東西,判定在 judgeAdd */
async function runAdd(page, mutant) {
  const list = page.getByRole('group', { name: '我的行事曆' })
  const entry = page.locator('[data-calendar-side-column]').getByRole('button', { name: '新增來源' })
  const dialog = page.getByRole('dialog', { name: '新增來源' })
  const rows = () => list.getByRole('checkbox').evaluateAll((els) => els.map((el) => ({ checked: el.getAttribute('aria-checked') === 'true' || el.dataset.state === 'checked' })))
  const activeOf = () => page.evaluate(() => { const a = document.activeElement; return a?.getAttribute('aria-label') ?? a?.closest('[data-field-slot], div')?.querySelector('label')?.textContent ?? a?.tagName ?? '' })
  if (mutant?.noAddEntry) await entry.evaluate((el) => el.remove())
  const before = await rows()
  if (!(await entry.count())) return { entry: false, before: before.length }
  await entry.click()
  await page.getByRole('dialog').getByRole('button', { name: '新增來源' }).click()
  await dialog.getByRole('textbox', { name: /名稱/ }).waitFor({ timeout: 5000 })
  const name = dialog.getByRole('textbox', { name: /名稱/ })
  await page.waitForFunction(() => document.activeElement?.tagName === 'INPUT', null, { timeout: 3000 }).catch(() => {})
  // 只數看得見的欄位名稱(選單的搜尋框有自己的隱藏名稱,收起途中還在)
  await page.locator('[cmdk-input]').waitFor({ state: 'detached', timeout: 5000 })
  const fields = await dialog.locator('label').allTextContents()
  const nameFocused = await name.evaluate((el) => el === document.activeElement)
  await name.fill('業務部行事曆')
  // SC5:選單每一列與欄位上的色票(前綴格 = 最外層那個節點、圓 = 裡面那一層)
  const swatchOf = (el) => {
    const cell = el?.firstElementChild; const dot = cell?.firstElementChild
    if (!dot) return null
    const c = cell.getBoundingClientRect(); const d = dot.getBoundingClientRect()
    return { cell: c.width, dot: d.width, centered: Math.abs((c.left + c.right) / 2 - (d.left + d.right) / 2) <= 0.5 && Math.abs((c.top + c.bottom) / 2 - (d.top + d.bottom) / 2) <= 0.5, color: getComputedStyle(dot).backgroundColor }
  }
  const color = dialog.getByRole('combobox')
  if (mutant?.noSettle) await holdEnter(page, true)
  await color.click()
  const options = page.getByRole('option')
  await options.first().waitFor({ timeout: 5000 })
  await settleMenu(page, mutant)
  const swatches = await options.evaluateAll((els, fn) => { const read = new Function(`return (${fn})`)(); return els.map((el) => ({ name: el.textContent.trim(), ...(read(el.querySelector('[data-prefix-type="content"]')) ?? {}) })) }, swatchOf.toString())
  if (mutant?.noSettle) await holdEnter(page, false)
  await page.getByRole('option', { name: '洋紅色' }).click()
  const fieldDot = await color.evaluate((el) => { const lead = [...el.querySelectorAll('span[aria-hidden]')].find((s) => s.firstElementChild && getComputedStyle(s.firstElementChild).borderRadius !== '0px'); return lead ? getComputedStyle(lead.firstElementChild).backgroundColor : null })
  await dialog.getByRole('button', { name: '新增', exact: true }).click()
  await dialog.waitFor({ state: 'detached', timeout: 5000 })
  if (mutant?.uncheckAdded) await list.getByRole('checkbox').last().click()
  const after = await rows()
  const picked = swatches.find((s) => s.name === '洋紅色')
  const added = list.getByRole('checkbox').last()
  // 勾選框換色有過場 → 等到同色為止,等不到就回報當下的顏色
  if (picked?.color && !mutant?.uncheckAdded) await page.waitForFunction(([el, want]) => getComputedStyle(el).backgroundColor === want, [await added.elementHandle(), picked.color], { timeout: 1500 }).catch(() => {})
  const swatch = { rows: swatches, field: fieldDot, picked: picked?.color ?? null, checkbox: mutant?.uncheckAdded ? null : await added.evaluate((el) => getComputedStyle(el).backgroundColor) }
  return { swatch, entry: true, before: before.length, after: after.length, lastChecked: after.at(-1)?.checked === true, lastText: (await list.locator(':scope > *').last().textContent())?.trim() ?? '', fields: fields.map((f) => f.replace(/[*\s]/g, '')), nameFocused, back: mutant?.uncheckAdded ? null : await activeOf() }
}

export function judgeAdd(m) {
  const ok = m.entry && m.fields.join(',') === '名稱,顏色' && m.nameFocused && m.after === m.before + 1 && m.lastChecked && m.lastText.includes('業務部行事曆') && (m.back === null || m.back === '新增來源')
  return [{ id: 'SC4 側欄新增來源', ok, detail: m.entry
    ? `欄位 ${m.fields.join(' / ')}、開啟時焦點${m.nameFocused ? '在' : '不在'}名稱;清單 ${m.before} → ${m.after} 列、最後一列「${m.lastText}」${m.lastChecked ? '勾選' : '沒勾'}${m.back === null ? '' : `;關掉後焦點在「${m.back}」`}`
    : '左欄沒有「新增來源」按鈕' }, ...(m.entry ? [judgeSwatch(m.swatch)] : [])]
}

export function judgeSwatch(s) {
  const bad = s.rows.filter((r) => !(near(r.cell, 16) && near(r.dot, 14) && r.centered))
  const ok = s.rows.length === 12 && bad.length === 0 && new Set(s.rows.map((r) => r.color)).size === 12 && s.field === s.picked && (s.checkbox === null || s.checkbox === s.picked)
  return { id: 'SC5 顏色選項 = 色票 + 名稱', ok, detail: `選項 ${s.rows.length} 個、色票不對的 ${bad.length} 個${bad.length ? `(${bad.map((r) => `${r.name} ${r.cell ?? '無'}/${r.dot ?? '無'}`).join('、')})` : ''};洋紅色色票 ${s.picked}、欄位上 ${s.field}、清單勾選框 ${s.checkbox ?? '(這個對照組不量)'}` }
}

async function main() {
  const server = await startA11yStaticServer({ rootDirectory: join(process.cwd(), 'storybook-static'), defaultFile: 'iframe.html' })
  const report404 = () => { if (server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', ')) }
  const url = `${server.origin}/iframe.html?id=${encodeURIComponent(STORY)}&viewMode=story`
  async function runOnce(page, mutant) {
    const results = []
    for (const density of ['md', 'lg']) {
      await openStory(page, url, {
        waitFor: () => !!document.querySelector('[data-calendar-side-column] [role="grid"]') && !!document.querySelector('[data-calendar-toolbar]'),
        settleFrames: 5, notFound: server.notFound,
        beforeSettle: async (p) => { await p.evaluate((d) => document.documentElement.setAttribute('data-density', d), density) },
      })
      if (mutant?.css) await page.addStyleTag({ content: mutant.css })
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      const m = await page.evaluate(read)
      if (!m) throw new StoryRenderInstrumentError({ storyId: STORY, kind: 'probe', reason: `量不到左欄 / 工具列 / 主區(${density})` })
      results.push(...judge(m, density))
      if (mutant?.dropCount) await page.evaluate(() => document.querySelectorAll('[data-calendar-side-column] td button').forEach((b) => b.setAttribute('aria-label', b.getAttribute('aria-label').replace(/，\d+ 個事件/, ''))))
      results.push(judgeDots(await readDotCells(page, '[data-calendar-side-column]', STORY), DOT_DAYS, `SC7 標記點@${density}`))
      const meetings = page.getByRole('group', { name: '我的行事曆' }).getByRole('checkbox', { name: '團隊會議' })
      await meetings.click()
      results.push(judgeDots(await readDotCells(page, '[data-calendar-side-column]', STORY), DOT_DAYS_NO_MEETINGS, `SC7 藏起團隊會議@${density}`))
      await meetings.click()
      if (density === 'md' && (!mutant?.css || mutant.add)) {
        if (!mutant?.noAddEntry) results.push(judgeMenu(await runMenu(page, mutant)))
        results.push(...judgeAdd(await runAdd(page, mutant)))
      }
    }
    if (!mutant || mutant.expect.includes('SC8')) {
      await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(DOT_STORY)}&viewMode=story`, { waitFor: () => document.querySelectorAll('[role="grid"] td button').length > 100, settleFrames: 5, notFound: server.notFound })
      if (mutant?.css) await page.addStyleTag({ content: mutant.css })
      results.push(judgeDotStates(await readDotCells(page, 'body', DOT_STORY)))
    }
    if (!mutant || mutant.expect.includes('SC10')) {
      // 另開一個不帶 --single-process 的:帶著它,字整個低 1px(2026-12-30 實測,同一份字型),使用者的瀏覽器沒有這回事
      const sharpBrowser = capBrowserClose(await launchAgainIfClosedAtStart(() => launchProvisionedChromium(chromium, { headless: true, args: [...SYSTEM_BROWSER_ARGS] })))
      try {
        const sharp = await sharpBrowser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: INK_SCALE })
        await attachStaticRoutes(sharp.context())
        for (const density of ['md', 'lg']) {
          await openStory(sharp, url, {
            waitFor: () => !!document.querySelector('[data-calendar-side-column] td.day-marked'), settleFrames: 5, notFound: server.notFound,
            beforeSettle: async (p) => { await p.evaluate((d) => document.documentElement.setAttribute('data-density', d), density) },
          })
          if (mutant?.css) await sharp.addStyleTag({ content: mutant.css })
          results.push(judgeInk(await readInkGaps(sharp), density))
        }
      } finally {
        await sharpBrowser.close()
      }
    }
    if (!mutant || mutant.expect.includes('SC9')) {
      for (const [kind, story, grids] of PICKER_STORIES) {
        const trigger = '#storybook-root [aria-haspopup="dialog"], #storybook-root [role="combobox"]'
        await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(`design-system-components-datepicker-展示--${story}`)}&viewMode=story`, { waitFor: () => !!document.querySelector('#storybook-root [aria-haspopup="dialog"], #storybook-root [role="combobox"]'), settleFrames: 5, notFound: server.notFound })
        await page.locator(trigger).first().click()
        await page.waitForFunction((n) => document.querySelectorAll('[role="dialog"] [role="grid"]').length === n, grids, { timeout: 10000 })
        // 掛上真的那個 class / 真的那句話:DatePicker 一旦把標記傳進 DateGrid,格子就長這樣
        if (mutant?.pickerMark) await page.evaluate(() => document.querySelector('[role="dialog"] td:has(button)').classList.add('day-marked'))
        if (mutant?.pickerName) await page.evaluate(() => { const b = document.querySelector('[role="dialog"] td button'); b.setAttribute('aria-label', `${b.getAttribute('aria-label')}，1 個事件`) })
        const cells = await readDotCells(page, '[role="dialog"]', story)
        if (cells.length < 28 * grids) throw new StoryRenderInstrumentError({ storyId: story, kind: 'probe', reason: `日期選擇器只讀到 ${cells.length} 格` })
        results.push(judgePicker(cells, kind))
      }
    }
    return results
  }

  let instrumentFailure = null
  let fail = 0
  let missed = 0
  try {
    const browser = await launchBrowser()
    try {
      const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
      const base = await runOnce(page, null)
      for (const r of base) console.log(`${r.ok ? '✓' : '✗'} ${r.id}${r.detail ? ` | ${r.detail}` : ''}`)
      fail = base.filter((r) => !r.ok).length
      if (SELFTEST) {
        if (fail) console.log(`\n✗ 現行原始碼(selftest 基準 = 一趟完整判定)有 ${fail} 格紅 —— 這是產品裁決;對照組不跑`)
        else {
          for (const mutant of process.env.TRIAL_TOUCH ? [{ name: '標記點往下 5px(碰到數字)', expect: ['SC7', 'SC10'], css: 'td > button::before { top: 9px !important; }' }, ...MUTANTS.filter((one) => one.expect.includes('SC7'))] : MUTANTS) {
            const red = (await runOnce(page, mutant)).filter((r) => !r.ok).map((r) => r.id)
            const caught = mutant.expect.length ? mutant.expect.every((prefix) => red.some((id) => id.startsWith(prefix))) : red.length === 0
            console.log(`${caught ? '✓' : '✗'} 對照組「${mutant.name}」${caught ? (mutant.expect.length ? `點名 ${mutant.expect.join(' / ')}` : '照樣全綠') : `沒有全部點名(應紅 ${mutant.expect.join(' / ') || '無'},實紅 ${red.join(' / ') || '無'})`}`)
            if (!caught) missed++
          }
        }
      }
    } finally {
      await browser.close()
    }
  } catch (error) {
    if (!(error instanceof StoryRenderInstrumentError)) { report404(); throw error }
    instrumentFailure = error
  } finally {
    await server.stop()
  }
  if (instrumentFailure) {
    console.error(`✗ ${INSTRUMENT_FAIL_MARKER} ${instrumentFailure.message}`)
    report404()
    process.exit(2)
  }
  if (SELFTEST) {
    if (fail || missed) { console.log(`\n✗ selftest:${fail ? '現行原始碼有紅格' : `${missed} 個對照組沒被抓到`}`); process.exit(1) }
    console.log(`\n✓ selftest:${MUTANTS.length} 個對照組結果都符合預期`)
    process.exit(0)
  }
  console.log(fail ? `\n✗ ${fail} 格未通過` : '\n✓ 全部通過')
  if (fail) report404()
  process.exit(fail ? 1 : 0)
}

await main()
