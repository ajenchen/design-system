#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#並存 「並存時**舞台鎖捲動**(它對宿主其餘部分仍然是 modal),**常駐區自己的捲動照常**。」
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#並存(`persistentElements`) 「常駐區**自己開出來的浮層**(下拉清單、它的面板裡再開的下拉)也照常可捲」
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#效能 「捲軸不佔寬(macOS / 手機預設)時鎖上寫的也是 0px,會繼承的值沒變」
 * @gate-contract
 *   保證: Dialog 與常駐區並存(`persistentElements`)時,**舞台鎖捲動、常駐區自己的捲動照常**;沒傳 persistentElements 的一般 modal
 *         照舊鎖(dialog.spec.md「並存」→「捲動」;待辦總帳 OE13,user 2026-09-29 原話「第二題照你建議」—— 建議由 AI 提出、user 採納)。
 *   紅: 對話框開著時在舞台空白處合成滾輪,舞台捲動容器的 scrollTop 動了 → 指名 Δ 並 exit 1;在常駐區可捲清單上滾了卻不動 → exit 1;
 *       常駐區自己開出來的清單(40 項,portal 到 body;ASIDE_MENUS 四種:下拉、面板裡再開的下拉、欄位內搜尋的下拉、按鈕開的清單),滾了卻不動 → exit 1;
 *       一般 modal 開著時文件捲動了 → exit 1;開關對話框讓常駐側欄位移(跳版)→ exit 1;
 *       一般 modal 鎖上時 body 的 `--removed-body-scroll-bar-size` 跟根元素不同(鎖把會繼承的值改了 → 鎖上 / 解鎖整頁每個元素重算樣式;
 *       dialog.spec.md「效能」,styles/base.css 根元素宣告 0px)→ exit 1。
 *       修法前(dialog.tsx 傳 persistentElements 即 modal={false},Radix 只在 modal 分支掛 RemoveScroll)舞台會被捲走 —— 本閘 --selftest
 *       的真對照組就是把鎖拆掉重量一次,量到的就是修法前的形狀。
 *   綠: 三次滾輪的 scrollTop 分別 = 不變 / 有動 / 不變,位移 0px;一般 modal 鎖上時 body 與根元素的捲軸寬變數都是 0px。每次滾輪都先確認事件**真的送到頁面**(window 捕獲階段的見證人收到),
 *       再等 scrollTop 連續靜止 N 個影格才讀 —— 機器慢只會等久一點,不會提早取樣;沒送到 / 容器根本不可捲 = 儀器失效(INSTRUMENT-FAIL),不是綠。
 *   量法: 靜態站開並存夾具(scripts/test-fixtures/dialog-coexistence/fixture.tsx,lib/dialog-coexistence-fixture.mjs 打包;2026-11 前是
 *         Dialog/展示 的 test-only story `CoexistencePoc`,user 2026-09-11 要求刪掉)。夾具的舞台是 overflow-hidden、常駐側欄沒有清單,所以
 *         **閘在活的 DOM 裡把舞台改成可捲(overflow-y:auto + 3000px 撐高)、在側欄裡放一份可捲清單**(不改 story 檔;常駐節點 = `<aside>`
 *         本身,清單在它裡面就在 shard 裡)。先 Esc 關掉再點「開啟」重開一次:量常駐側欄左緣(關著 vs 重開)= 跳版,同時讓 shards 走第二次掛載。
 *         然後 `page.mouse.wheel` 三次:舞台空白處(舞台左下角往內,不在對話框矩形裡)/ 側欄清單中心 / 一般 modal(`OpenSnapshot` story,
 *         文件撐高 3000px)遮罩上的空白處;讀對應捲動容器的 scrollTop。判定抽成純函式 judge()。
 *   對照組(--selftest,兩面): (1) 判定表 —— 餵「舞台動了 / 常駐區不動 / 一般 modal 動了 / 跳版」必紅、「事件沒送到 / 容器不可捲」必判儀器失效、
 *         正確形狀必綠;(2) 真對照組 —— 在頁面上把鎖拆掉(document 捕獲階段吞掉 wheel / touchmove,react-remove-scroll 掛在 document 的
 *         監聽收不到事件;同時拿掉 body 的 `data-scroll-locked`,讓它的 overflow:hidden 失效),同一支量測必須量到舞台與文件真的捲動 →
 *         judge 必紅在「舞台」與「一般 modal」兩條。對照組會動、正式量不動,證明「不動」是鎖的功勞、不是儀器看不見捲動。
 *         同一輪也在一般 modal 打開前把根元素的捲軸寬變數蓋成沒宣告(行內 `initial`,等同 base.css 那條不見),必紅在「捲動鎖變數」。
 *         夾具另用改壞的原始碼打包、拆鎖之前量四種清單:鎖不認常駐區開出來的浮層 → 四種都紅;
 *         鎖只拿到捲動盒裡面的 listbox、清單沒有自己的 id → 只紅欄位內搜尋的下拉與按鈕開的清單。
 *         捲軸寬變數這項只在捲軸不佔寬(headless 預設)時判得出:鎖寫的不是 0px = 儀器失效,不放行也不指控。
 *
 * 用法:node scripts/gates/browser/dialog-coexist-scroll-lock-invariant.mjs [--static=<storybook-static dir>] [--selftest]
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { closeBrowserBetweenRounds, INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip, openStory, requireFreshStorybookBuild, settleAfterInteraction, StoryRenderInstrumentError } from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { startDialogCoexistenceFixture, FixtureInstrumentError } from '../../lib/dialog-coexistence-fixture.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const staticArg = process.argv.find((a) => a.startsWith('--static='))
const STATIC = path.resolve(staticArg ? staticArg.slice('--static='.length) : path.join(REPO, 'storybook-static'))
const SELFTEST = process.argv.includes('--selftest')
const MODAL_STORY = 'design-system-components-dialog-展示--open-snapshot'
/** 每次合成滾輪的 deltaY(px)。 */
export const WHEEL_DELTA = 300
/** 撐高量(px):把舞台 / 文件撐到一定可捲。 */
// @value-role: fixture — 把舞台 / 文件撐到一定可捲的撐高量,是造情境的輸入
const TALL_PX = 3000
/** scrollTop 連續靜止幾個影格才讀(與其他瀏覽器閘同量級)。 */
const SETTLE_FRAMES = 10 // 與其他瀏覽器閘同值(named-constant-drift 閘:同名常數不得有第二個值)
/** 常駐區自己開出來的清單:名稱 → 依序點哪裡打開(夾具 scripts/test-fixtures/dialog-coexistence/fixture.tsx) */
const ASIDE_MENUS = {
  常駐區開的下拉: ['#coexist-aside-select'],
  常駐區面板裡的下拉: ['#coexist-aside-filter', '#coexist-aside-nested'],
  常駐區欄位內搜尋的下拉: ['#coexist-aside-search'],
  常駐區按鈕開的清單: ['#coexist-aside-menu'],
}
const SOURCES = [
  'packages/design-system/src/components/Dialog/dialog.tsx',
  'packages/design-system/src/components/Dialog/dialog.stories.tsx',
  'packages/design-system/src/lib/overlay-coexistence.ts',
  'packages/design-system/src/styles/base.css',
]

// ═══════════════════════════════════════════════════════════════════════════
// 判定(純函式;正式跑與 --selftest 判定表共用)
// ═══════════════════════════════════════════════════════════════════════════
/**
 * @typedef {{ before: number, after: number, delivered: boolean, scrollable: boolean }} WheelProbe
 * @typedef {{ locked: boolean, body: string, root: string }} LockVarProbe  一般 modal 鎖上時 body / 根元素的 --removed-body-scroll-bar-size(computed,trim 過)
 * @param {{ stage: WheelProbe, persistent: WheelProbe, menus: Record<string, WheelProbe>, modal: WheelProbe, asideLeft: { closed: number, reopened: number }, lockVar: LockVarProbe }} m
 * @returns {{ instrument: string[], failures: string[] }}  instrument 非空 = 沒量到(不是產品裁決);failures 非空 = 產品紅
 */
export function judge(m) {
  const instrument = []
  const failures = []
  for (const [name, r] of [['舞台', m?.stage], ['常駐區清單', m?.persistent], ['入口鈕換成的面板', m?.swap], ...Object.keys(ASIDE_MENUS).map((name) => [name, m?.menus?.[name]]), ['一般 modal 文件', m?.modal]]) {
    if (!r) { instrument.push(`${name}:沒有量測`); continue }
    if (!r.delivered) instrument.push(`${name}:滾輪事件沒有送到頁面(window 捕獲階段的見證人沒收到)—— 不能拿「沒動」當鎖住`)
    if (!r.scrollable) instrument.push(`${name}:捲動容器根本不可捲(scrollHeight ≤ clientHeight)—— 沒撐高就量,「沒動」是零證據`)
  }
  if (!m?.asideLeft || !Number.isFinite(m.asideLeft.closed) || !Number.isFinite(m.asideLeft.reopened)) instrument.push('跳版:沒量到常駐側欄左緣')
  const lv = m?.lockVar
  if (!lv) instrument.push('捲動鎖變數:沒有量測')
  else if (!lv.locked) instrument.push('捲動鎖變數:一般 modal 開著時 body 沒有 data-scroll-locked —— 鎖沒掛上,量不到鎖改了什麼')
  else if (lv.body !== '0px') instrument.push(`捲動鎖變數:捲軸佔寬(鎖寫的是「${lv.body}」),這一項只在捲軸不佔寬時判得出`)
  if (instrument.length) return { instrument, failures }
  if (m.stage.after !== m.stage.before) failures.push(`並存:舞台被捲動了 scrollTop ${m.stage.before} → ${m.stage.after}(應鎖住)`)
  if (!(m.persistent.after > m.persistent.before)) failures.push(`並存:常駐區清單沒有捲動 scrollTop ${m.persistent.before} → ${m.persistent.after}(應照常可捲)`)
  if (!(m.swap.after > m.swap.before)) failures.push(`並存:入口鈕換成的面板沒有捲動 scrollTop ${m.swap.before} → ${m.swap.after}(應照常可捲)`)
  for (const [name, r] of Object.entries(m.menus)) if (!(r.after > r.before)) failures.push(`並存:${name}沒有捲動 scrollTop ${r.before} → ${r.after}(應照常可捲)`)
  if (m.modal.after !== m.modal.before) failures.push(`一般 modal:文件被捲動了 scrollTop ${m.modal.before} → ${m.modal.after}(應照舊鎖住)`)
  const shift = Math.abs(m.asideLeft.reopened - m.asideLeft.closed)
  if (shift > 0.5) failures.push(`並存:開對話框讓常駐側欄位移 ${shift}px(removeScrollBar 補寬應為 0)`)
  if (lv.root !== lv.body) failures.push(`捲動鎖變數:一般 modal 鎖上把會繼承的 --removed-body-scroll-bar-size 從根元素的「${lv.root || '(沒宣告)'}」改成 body 的「${lv.body}」—— 鎖上 / 解鎖都讓整頁每個元素重算樣式(styles/base.css 根元素應宣告 0px,dialog.spec.md「效能」)`)
  return { instrument, failures }
}

function judgeTableSelftest() {
  let ok = true
  const probe = (before, after, extra = {}) => ({ before, after, delivered: true, scrollable: true, ...extra })
  const lockVar = { locked: true, body: '0px', root: '0px' }
  const menus = Object.fromEntries(Object.keys(ASIDE_MENUS).map((name) => [name, probe(0, 240)]))
  const good = { stage: probe(0, 0), persistent: probe(0, 240), swap: probe(0, 240), menus, modal: probe(0, 0), asideLeft: { closed: 980, reopened: 980 }, lockVar }
  const expect = (why, m, pred) => {
    const v = judge(m)
    const pass = pred(v)
    if (!pass) ok = false
    console.log(`${pass ? '✓' : '✗'} 判定表:${why}${pass ? '' : ` —— 實得 ${JSON.stringify(v)}`}`)
  }
  expect('正確形狀必綠', good, (v) => v.failures.length === 0 && v.instrument.length === 0)
  expect('舞台動了必紅(修法前的形狀)', { ...good, stage: probe(0, 300) }, (v) => v.failures.length === 1 && /舞台/.test(v.failures[0]))
  expect('常駐區清單不動必紅', { ...good, persistent: probe(0, 0) }, (v) => v.failures.length === 1 && /常駐區清單/.test(v.failures[0]))
  expect('入口鈕換成的面板不動必紅', { ...good, swap: probe(0, 0) }, (v) => v.failures.length === 1 && /入口鈕換成的面板/.test(v.failures[0]))
  for (const name of Object.keys(ASIDE_MENUS)) expect(`${name}不動必紅`, { ...good, menus: { ...menus, [name]: probe(0, 0) } }, (v) => v.failures.length === 1 && v.failures[0].includes(`${name}沒有捲動`))
  expect('一般 modal 文件動了必紅', { ...good, modal: probe(0, 300) }, (v) => v.failures.length === 1 && /一般 modal/.test(v.failures[0]))
  expect('開對話框跳版必紅', { ...good, asideLeft: { closed: 980, reopened: 965 } }, (v) => v.failures.length === 1 && /位移 15px/.test(v.failures[0]))
  expect('事件沒送到 = 儀器失效,不是綠也不是產品紅', { ...good, stage: probe(0, 0, { delivered: false }) }, (v) => v.instrument.length === 1 && v.failures.length === 0)
  expect('容器不可捲 = 儀器失效', { ...good, modal: probe(0, 0, { scrollable: false }) }, (v) => v.instrument.length === 1 && v.failures.length === 0)
  expect('沒量到跳版 = 儀器失效', { ...good, asideLeft: { closed: NaN, reopened: 980 } }, (v) => v.instrument.length === 1 && v.failures.length === 0)
  expect('根元素沒宣告捲軸寬變數、鎖上寫 0px 必紅(base.css 那條不見)', { ...good, lockVar: { ...lockVar, root: '' } }, (v) => v.failures.length === 1 && /捲動鎖變數/.test(v.failures[0]))
  expect('捲軸佔寬(鎖寫 17px)= 儀器失效,不放行也不指控', { ...good, lockVar: { ...lockVar, body: '17px' } }, (v) => v.instrument.length === 1 && v.failures.length === 0)
  expect('鎖沒掛上 = 儀器失效', { ...good, lockVar: { ...lockVar, locked: false } }, (v) => v.instrument.length === 1 && v.failures.length === 0)
  return ok
}

// ═══════════════════════════════════════════════════════════════════════════
// 頁面端函式(以 page.evaluate 序列化傳入,不得引用外部變數)
// ═══════════════════════════════════════════════════════════════════════════
/** 滾輪見證人:window 捕獲階段最早收到(任何 stopPropagation 之前);冒泡階段記 defaultPrevented(react-remove-scroll 在 document 冒泡階段 preventDefault)。 */
function installWheelWitness() {
  const describe = (t) => (t instanceof Element
    ? `${t.tagName.toLowerCase()}${t.id ? `#${t.id}` : ''}${t.hasAttribute('data-coexistence-mask') ? '[data-coexistence-mask]' : ''}${t.hasAttribute('inert') ? '[inert]' : ''}`
    : String(t))
  const w = { count: 0, target: null, defaultPrevented: null }
  window.__scrollLockWitness = w
  window.addEventListener('wheel', (e) => { w.count++; w.target = describe(e.target); w.defaultPrevented = null }, { capture: true, passive: true })
  window.addEventListener('wheel', (e) => { w.defaultPrevented = e.defaultPrevented }, { passive: true })
  return true
}

/** 對照組:把鎖拆掉 —— document 捕獲階段吞掉 wheel / touchmove(react-remove-scroll 掛在 document 的監聽收不到),拿掉 body 的 data-scroll-locked(overflow:hidden 失效)。 */
function disarmScrollLock() {
  document.addEventListener('wheel', (e) => e.stopPropagation(), { capture: true })
  document.addEventListener('touchmove', (e) => e.stopPropagation(), { capture: true })
  document.body.removeAttribute('data-scroll-locked')
  return { bodyOverflow: getComputedStyle(document.body).overflowY }
}

/** 並存夾具:舞台改成可捲 + 撐高;側欄放可捲清單(常駐節點 = aside 本身,清單在它裡面)。 */
function prepareCoexistFixture({ tall }) {
  // 舞台 = 夾具自己的 #coexist-stage(不經產品的遮罩去找:遮罩沒掛上正是要量的產品行為,找不到它不能變成「儀器失效」)
  const stage = document.getElementById('coexist-stage')
  const aside = document.getElementById('coexist-aside')
  if (!stage || !aside) return { ok: false, reason: `找不到 ${!stage ? '舞台 #coexist-stage' : ''}${!aside ? ' 常駐側欄 #coexist-aside' : ''}` }
  stage.style.overflowY = 'auto'
  if (!document.getElementById('scroll-lock-probe-spacer')) {
    const spacer = document.createElement('div')
    spacer.id = 'scroll-lock-probe-spacer'
    spacer.style.cssText = `flex:none;height:${tall}px`
    stage.appendChild(spacer)
  }
  if (!document.getElementById('scroll-lock-probe-list')) {
    const list = document.createElement('ul')
    list.id = 'scroll-lock-probe-list'
    list.setAttribute('aria-label', '評論清單(閘注入)')
    list.style.cssText = 'height:160px;overflow-y:auto;margin:0;padding:0;list-style:none'
    for (let i = 1; i <= 60; i++) {
      const li = document.createElement('li')
      li.style.cssText = 'height:28px;line-height:28px'
      li.textContent = `評論 ${i}`
      list.appendChild(li)
    }
    aside.appendChild(list)
  }
  return { ok: true, stageScrollable: stage.scrollHeight > stage.clientHeight }
}

/** 對照組:把根元素的捲軸寬變數蓋成沒宣告(等同 styles/base.css 那條不見);要在一般 modal 讀值之前做。 */
function unsetRootScrollbarVar() {
  document.documentElement.style.setProperty('--removed-body-scroll-bar-size', 'initial')
  return getComputedStyle(document.documentElement).getPropertyValue('--removed-body-scroll-bar-size').trim()
}

/** 一般 modal:把 story 根節點撐高,文件才可捲;順便讀鎖上時 body / 根元素的捲軸寬變數(在拆鎖之前讀)。 */
function prepareModalFixture({ tall }) {
  const root = document.getElementById('storybook-root') || document.body
  if (!document.getElementById('scroll-lock-probe-spacer')) {
    const spacer = document.createElement('div')
    spacer.id = 'scroll-lock-probe-spacer'
    spacer.style.cssText = `height:${tall}px`
    root.appendChild(spacer)
  }
  const se = document.scrollingElement
  const v = (el) => getComputedStyle(el).getPropertyValue('--removed-body-scroll-bar-size').trim()
  const bodyLocked = document.body.hasAttribute('data-scroll-locked')
  return { ok: true, docScrollable: se.scrollHeight > se.clientHeight, bodyLocked, lockVar: { locked: bodyLocked, body: v(document.body), root: v(document.documentElement) } }
}

/** 並存:滾輪落點 —— 舞台左下角往內(不在對話框矩形裡)、側欄清單中心;附 elementFromPoint 作證。 */
function pickCoexistPoints() {
  const stage = document.getElementById('coexist-stage')
  const dialog = document.querySelector('[role="dialog"][data-state="open"]')
  const list = document.getElementById('scroll-lock-probe-list')
  if (!stage || !dialog || !list) return { ok: false, reason: `找不到 ${!stage ? '舞台' : ''}${!dialog ? ' 開著的對話框' : ''}${!list ? ' 注入的清單' : ''}` }
  const S = stage.getBoundingClientRect(), D = dialog.getBoundingClientRect(), L = list.getBoundingClientRect()
  const stagePoint = { x: S.left + 40, y: S.bottom - 40 }
  const inDialog = stagePoint.x >= D.left && stagePoint.x <= D.right && stagePoint.y >= D.top && stagePoint.y <= D.bottom
  const listPoint = { x: L.left + L.width / 2, y: L.top + L.height / 2 }
  const hit = (p) => { const e = document.elementFromPoint(p.x, p.y); return e ? `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ''}${e.hasAttribute('data-coexistence-mask') ? '[data-coexistence-mask]' : ''}` : null }
  return { ok: !inDialog, reason: inDialog ? '舞台落點落在對話框矩形裡' : '', stagePoint, listPoint, stageHit: hit(stagePoint), listHit: hit(listPoint), listInsideAside: !!list.closest('#coexist-aside') }
}

/** 一般 modal:遮罩上的空白處(視窗左下角往內,不在對話框矩形裡)。 */
function pickModalPoint() {
  const dialog = document.querySelector('[role="dialog"][data-state="open"]')
  if (!dialog) return { ok: false, reason: '找不到開著的對話框' }
  const D = dialog.getBoundingClientRect()
  const point = { x: 24, y: innerHeight - 24 }
  const inDialog = point.x >= D.left && point.x <= D.right && point.y >= D.top && point.y <= D.bottom
  const e = document.elementFromPoint(point.x, point.y)
  return { ok: !inDialog, reason: inDialog ? '落點落在對話框矩形裡' : '', point, hit: e ? `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ''}${e.getAttribute('data-state') ? `[data-state=${e.getAttribute('data-state')}]` : ''}` : null }
}

/** 常駐區開的下拉:替真正在捲的那一層做記號,回清單中心 */
function prepareAsideMenu() {
  const wrapper = [...document.querySelectorAll('[data-radix-popper-content-wrapper]')].at(-1)
  const scroller = wrapper && [...wrapper.querySelectorAll('*')].find((el) => /auto|scroll/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1)
  if (!scroller) return { ok: false, reason: `找不到${wrapper ? '可捲的清單' : '開著的下拉'}` }
  document.querySelector('[data-scroll-lock-probe-menu]')?.removeAttribute('data-scroll-lock-probe-menu')
  scroller.setAttribute('data-scroll-lock-probe-menu', '')
  const r = scroller.getBoundingClientRect()
  return { ok: true, point: { x: r.left + r.width / 2, y: r.top + r.height / 2 } }
}

/** 讀捲動容器(which:stage / list / swap / menu / doc)的 scrollTop 與可捲性。 */
function readScroller(which) {
  const el = which === 'stage' ? document.getElementById('coexist-stage')
    : which === 'list' ? document.getElementById('scroll-lock-probe-list')
    : which === 'swap' ? document.getElementById('coexist-swap-panel')
    : which === 'menu' ? document.querySelector('[data-scroll-lock-probe-menu]')
    : which === 'doc' ? document.scrollingElement : null
  if (!el) return null
  return { scrollTop: el.scrollTop, scrollable: el.scrollHeight > el.clientHeight, witnessCount: window.__scrollLockWitness?.count ?? -1 }
}

/** scrollTop 連續 frames 個影格不變才回(捲動不改 DOM,MutationObserver 看不到;逐影格讀);capMs 只是「等不到」的上限。 */
function waitScrollSettled({ which, frames, capMs }) {
  const el = which === 'stage' ? document.getElementById('coexist-stage')
    : which === 'list' ? document.getElementById('scroll-lock-probe-list')
    : which === 'swap' ? document.getElementById('coexist-swap-panel')
    : which === 'menu' ? document.querySelector('[data-scroll-lock-probe-menu]')
    : which === 'doc' ? document.scrollingElement : null
  if (!el) return Promise.resolve({ ok: false, reason: `找不到捲動容器 ${which}` })
  const frame = () => new Promise((r) => requestAnimationFrame(() => r()))
  return (async () => {
    let last = el.scrollTop, quiet = 0, framesWaited = 0, changes = 0
    const start = performance.now()
    while (quiet < frames) {
      if (performance.now() - start > capMs) return { ok: false, reason: `scrollTop ${capMs}ms 內沒有靜止`, scrollTop: el.scrollTop, framesWaited, changes }
      await frame(); framesWaited++
      const now = el.scrollTop
      if (now !== last) { changes++; quiet = 0; last = now } else quiet++
    }
    return { ok: true, scrollTop: el.scrollTop, scrollable: el.scrollHeight > el.clientHeight, framesWaited, changes, witness: { ...window.__scrollLockWitness } }
  })()
}

// ═══════════════════════════════════════════════════════════════════════════
// 瀏覽器量測
// ═══════════════════════════════════════════════════════════════════════════
class ProbeSetupError extends Error {}
const fail = (reason) => { throw new ProbeSetupError(reason) }

/** 在 point 合成一次滾輪,回 { before, after, delivered, scrollable, witness } —— 先確認事件送到,再等 scrollTop 靜止。 */
async function wheelAndMeasure(page, point, which) {
  const before = await page.evaluate(readScroller, which)
  if (!before) fail(`找不到捲動容器 ${which}`)
  await page.mouse.move(point.x, point.y)
  await page.mouse.wheel(0, WHEEL_DELTA)
  const delivered = await page.waitForFunction((n) => (window.__scrollLockWitness?.count ?? -1) > n, before.witnessCount, { timeout: 5000, polling: 'raf' }).then(() => true, () => false)
  const settled = await page.evaluate(waitScrollSettled, { which, frames: SETTLE_FRAMES, capMs: 4000 })
  if (!settled.ok) fail(`${which}:${settled.reason}(scrollTop ${before.scrollTop} → ${settled.scrollTop},等了 ${settled.framesWaited} 格)`)
  return { before: before.scrollTop, after: settled.scrollTop, delivered, scrollable: settled.scrollable, witness: settled.witness, framesWaited: settled.framesWaited, changes: settled.changes }
}

const describeProbe = (r) => `scrollTop ${r.before} → ${r.after}(事件${r.delivered ? '已送到' : '沒送到'},落在 ${r.witness?.target ?? '?'},defaultPrevented=${r.witness?.defaultPrevented},容器${r.scrollable ? '可捲' : '不可捲'},靜止等了 ${r.framesWaited} 格 / 變動 ${r.changes} 次)`

/**
 * 三處量測。disarm = true 時每個 story 開好之後先把鎖拆掉(對照組)。
 * @returns {Promise<{ stage, persistent, modal, asideLeft, notes: string[] }>}
 */
async function measure(page, origin, notFound, { disarm, fixture }) {
  const story = (id) => `${origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`
  const notes = []
  const waitOpen = () => page.waitForFunction(() => !!document.querySelector('[role="dialog"][data-state="open"]'), null, { timeout: 15000, polling: 'raf' }).then(() => true, () => false)
  const settle = async (label) => { const s = await settleAfterInteraction(page, { frames: SETTLE_FRAMES }); if (!s.ok) fail(`${label}:版面 10 秒內沒有連續靜止 ${SETTLE_FRAMES} 個影格`) }

  // ── 並存夾具 ────────────────────────────────────────────────────────────
  await openStory(page, `${fixture.url}?swap`, { waitFor: '#coexist-aside-input', settleFrames: SETTLE_FRAMES, notFound: fixture.notFound })
  await page.evaluate(installWheelWitness)
  const prep = await page.evaluate(prepareCoexistFixture, { tall: TALL_PX })
  if (!prep.ok) fail(`並存夾具改造失敗:${prep.reason}`)
  await settle('並存夾具改造後')
  // 關 → 量側欄左緣 → 重開 → 量(跳版;也讓 shards 走第二次掛載)
  await page.focus('#coexist-inside-input')
  await page.keyboard.press('Escape')
  const closed = await page.waitForFunction(() => !document.querySelector('[role="dialog"]'), null, { timeout: 15000, polling: 'raf' }).then(() => true, () => false)
  if (!closed) fail('Esc 沒有關掉並存對話框(關閉動畫 15 秒內沒卸載)')
  await settle('關閉後')
  const asideLeftClosed = await page.evaluate(() => document.getElementById('coexist-aside')?.getBoundingClientRect().left ?? NaN)
  await page.evaluate(() => document.getElementById('coexist-background-btn')?.click())
  if (!(await waitOpen())) fail('點「開啟」後 15 秒內沒等到並存對話框重開')
  await settle('重開後')
  const asideLeftReopened = await page.evaluate(() => document.getElementById('coexist-aside')?.getBoundingClientRect().left ?? NaN)
  // 常駐區自己開出來的下拉(BL-958):拆鎖之前量,對照組的突變才看得出來
  const wheelAsideMenu = async (name, clicks) => {
    for (const selector of clicks) { await page.click(selector); await settle(`${name}:點 ${selector} 後`) }
    const at = await page.evaluate(prepareAsideMenu)
    if (!at.ok) fail(`${name}:${at.reason}`)
    const probe = await wheelAndMeasure(page, at.point, 'menu')
    for (const selector of clicks) { await page.keyboard.press('Escape'); await settle(`${name}:收起 ${selector} 後`) }
    if (await page.evaluate(() => !!document.querySelector('[data-radix-popper-content-wrapper]'))) fail(`${name}:Esc 沒有收起`)
    return probe
  }
  const menus = {}
  for (const [name, clicks] of Object.entries(ASIDE_MENUS)) menus[name] = await wheelAsideMenu(name, clicks)
  // 對話框開著時常駐區的入口鈕在同一次更新換成面板:鎖認的要是新的那塊,不是先前記下的入口鈕
  await page.focus('#coexist-swap-btn')
  await page.keyboard.press('Enter')
  await settle('入口鈕換成面板後')
  const swapPoint = await page.evaluate(() => { const r = document.getElementById('coexist-swap-panel')?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null })
  if (!swapPoint) fail('按了入口鈕,面板沒有出現')
  const swap = await wheelAndMeasure(page, swapPoint, 'swap')
  if (disarm) notes.push(`對照組:並存夾具拆鎖 → body overflow ${JSON.stringify(await page.evaluate(disarmScrollLock))}`)
  const points = await page.evaluate(pickCoexistPoints)
  if (!points.ok) fail(`並存落點:${points.reason}`)
  notes.push(`並存落點:舞台 (${Math.round(points.stagePoint.x)}, ${Math.round(points.stagePoint.y)}) 命中 ${points.stageHit};清單 (${Math.round(points.listPoint.x)}, ${Math.round(points.listPoint.y)}) 命中 ${points.listHit},清單在常駐側欄裡=${points.listInsideAside}`)
  const stage = await wheelAndMeasure(page, points.stagePoint, 'stage')
  const persistent = await wheelAndMeasure(page, points.listPoint, 'list')

  // ── 一般 modal(預設路徑)────────────────────────────────────────────────
  await openStory(page, story(MODAL_STORY), { waitFor: '[role="dialog"][data-state="open"]', settleFrames: SETTLE_FRAMES, notFound })
  await page.evaluate(installWheelWitness)
  if (disarm) notes.push(`對照組:根元素的捲軸寬變數蓋成沒宣告 → 「${await page.evaluate(unsetRootScrollbarVar)}」`)
  const mprep = await page.evaluate(prepareModalFixture, { tall: TALL_PX })
  notes.push(`一般 modal:文件撐高後可捲=${mprep.docScrollable},body[data-scroll-locked]=${mprep.bodyLocked}`)
  await settle('一般 modal 撐高後')
  if (disarm) notes.push(`對照組:一般 modal 拆鎖 → body overflow ${JSON.stringify(await page.evaluate(disarmScrollLock))}`)
  const mp = await page.evaluate(pickModalPoint)
  if (!mp.ok) fail(`一般 modal 落點:${mp.reason}`)
  notes.push(`一般 modal 落點:(${mp.point.x}, ${mp.point.y}) 命中 ${mp.hit}`)
  const modal = await wheelAndMeasure(page, mp.point, 'doc')

  return { stage, persistent, swap, menus, modal, asideLeft: { closed: asideLeftClosed, reopened: asideLeftReopened }, lockVar: mprep.lockVar, notes }
}

/** 對照組一:並存捲動鎖不認常駐區開出來的浮層(BL-958 修前)→ 四種清單都紅 */
const NO_SHARD = [['/components/Dialog/dialog.tsx', 'shards={[keptOverlayShard]}', 'shards={[]}']]
/** 對照組三:准捲的保留節點在掛上時記一次、之後不再問(開出來的浮層照舊當下認)→ 只紅「入口鈕換成的面板」 */
const STORED_KEEP = [
  ['/lib/overlay-coexistence.ts', '  return React.useMemo(() => ({\n', '  const given = React.useMemo(() => (keep ? mountedOf(keep) : []), [self, keep])\n  return React.useMemo(() => ({\n'],
  ['/lib/overlay-coexistence.ts', '(keep && keptBy(keep, self).find(', '(keep && keptBy(keep, self).filter((el) => given.includes(el) || !mountedOf(keep).includes(el)).find('],
]
/**
 * 對照組二:認到開出來的浮層時,鎖拿到的是裡面 `aria-controls` 指著的那一個,不是整個浮層 → 只紅 SEARCH_MENUS:
 * 有搜尋框的清單,`aria-controls` 指著捲動盒裡面的 listbox;沒有搜尋框的指著整個清單框,捲動盒在它裡面,照樣捲得動
 */
const INNER_SHARD = [
  ['/lib/overlay-coexistence.ts', '(keep && keptBy(keep, self).find((el) => window.event?.composedPath().includes(el))) ?? null', '((el) => (keep && el && !mountedOf(keep).includes(el) ? (window.event!.composedPath().find((node) => node instanceof Element && node.id && document.querySelector(`[aria-controls="${CSS.escape(node.id)}"]`)) as Element | undefined) : el))(keep && keptBy(keep, self).find((el) => window.event?.composedPath().includes(el))) ?? null'],
]
const SEARCH_MENUS = ['常駐區欄位內搜尋的下拉', '常駐區按鈕開的清單']

function sourceMutant(edits) {
  const pending = new Set(edits)
  const mutate = (absPath, src) => {
    for (const edit of edits) {
      const [file, from, to] = edit
      if (!absPath.endsWith(file) || !src.includes(from)) continue
      src = src.replace(from, to)
      pending.delete(edit)
    }
    return src
  }
  mutate.assertApplied = () => { if (pending.size) throw new FixtureInstrumentError(`對照組沒有套用:${[...pending].map(([file, from]) => `${file} 找不到「${from}」`).join(';')}`) }
  return mutate
}

async function withBrowser(run, edits) {
  requireFreshStorybookBuild(STATIC, SOURCES)
  const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
  let fixture
  try {
    fixture = await startDialogCoexistenceFixture(server.servedRoot, edits && sourceMutant(edits))
  } catch (error) {
    await server.stop()
    if (error instanceof FixtureInstrumentError) throw new ProbeSetupError(error.message)
    throw error
  }
  const browser = await launchBrowserOrSkip({}, { cleanup: async () => { await server.stop(); await fixture.stop() } })
  if (!browser) return null
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
    return await run(page, server.origin, server.notFound, fixture)
  } finally {
    await closeBrowserBetweenRounds(browser)
    await server.stop()
    await fixture.stop()
    const missing = [...server.notFound, ...fixture.notFound]
    if (missing.length) console.error('同源 404:', [...new Set(missing)].join(', '))
  }
}

function printMeasurement(m) {
  for (const line of m.notes) console.log(`  · ${line}`)
  console.log(`  舞台(並存)      ${describeProbe(m.stage)}`)
  console.log(`  常駐區清單(並存) ${describeProbe(m.persistent)}`)
  for (const [name, probe] of Object.entries(m.menus)) console.log(`  ${name} ${describeProbe(probe)}`)
  console.log(`  入口鈕換成的面板(並存) ${describeProbe(m.swap)}`)
  console.log(`  文件(一般 modal) ${describeProbe(m.modal)}`)
  console.log(`  常駐側欄左緣:關著 ${m.asideLeft.closed} / 重開 ${m.asideLeft.reopened}(位移 ${Math.abs(m.asideLeft.reopened - m.asideLeft.closed)}px)`)
  console.log(`  捲動鎖變數(一般 modal 鎖上):body「${m.lockVar?.body}」/ 根元素「${m.lockVar?.root}」(鎖=${m.lockVar?.locked})`)
}

const isMain = isDirectRun(import.meta.url)
if (isMain) {
  try {
    if (SELFTEST) {
      const tableOk = judgeTableSelftest()
      if (!tableOk) { console.error('❌ dialog-coexist-scroll-lock selftest FAIL:判定表對照組沒過'); process.exit(1) }
      // 真對照組:拆掉鎖之後,同一支量測必須看到舞台與文件捲動
      const m = await withBrowser((page, origin, notFound, fixture) => measure(page, origin, notFound, { disarm: true, fixture }), NO_SHARD)
      if (m === null) process.exit(0) // launchBrowserOrSkip 已印 SKIPPED-ENV / BROWSER-REQUIRED
      printMeasurement(m)
      const v = judge(m)
      if (v.instrument.length) { console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:對照組沒量到 —— ${v.instrument.join(';')}`); process.exit(1) }
      const stageRed = v.failures.some((f) => /舞台被捲動/.test(f))
      const modalRed = v.failures.some((f) => /文件被捲動/.test(f))
      const lockVarRed = v.failures.some((f) => /捲動鎖變數/.test(f))
      const menuRed = Object.keys(ASIDE_MENUS).every((name) => v.failures.some((f) => f.includes(`${name}沒有捲動`)))
      if (!stageRed || !modalRed || !lockVarRed || !menuRed) {
        console.error(`❌ dialog-coexist-scroll-lock selftest FAIL:把鎖拆掉、根元素變數蓋掉、鎖不認常駐區開的清單之後,閘應該紅在「舞台」「一般 modal」「捲動鎖變數」與四種清單,實得 ${JSON.stringify(v.failures)} —— 這支閘的綠燈是零證據`)
        process.exit(1)
      }
      const inner = await withBrowser((page, origin, notFound, fixture) => measure(page, origin, notFound, { disarm: false, fixture }), INNER_SHARD)
      const iv = judge(inner)
      if (iv.instrument.length) { console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:對照組二沒量到 —— ${iv.instrument.join(';')}`); process.exit(1) }
      if (iv.failures.length !== SEARCH_MENUS.length || !SEARCH_MENUS.every((name) => iv.failures.some((f) => f.includes(`${name}沒有捲動`)))) {
        console.error(`❌ dialog-coexist-scroll-lock selftest FAIL:鎖只拿到捲動盒裡面的 listbox 時,應該剛好紅在 ${SEARCH_MENUS.join('、')},實得 ${JSON.stringify(iv.failures)}`)
        process.exit(1)
      }
      const stored = await withBrowser((page, origin, notFound, fixture) => measure(page, origin, notFound, { disarm: false, fixture }), STORED_KEEP)
      const sv = judge(stored)
      if (sv.instrument.length) { console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:對照組三沒量到 —— ${sv.instrument.join(';')}`); process.exit(1) }
      if (sv.failures.length !== 1 || !sv.failures[0].includes('入口鈕換成的面板沒有捲動')) {
        console.error(`❌ dialog-coexist-scroll-lock selftest FAIL:准捲的名單只在掛上時記一次,應該剛好紅在「入口鈕換成的面板」,實得 ${JSON.stringify(sv.failures)}`)
        process.exit(1)
      }
      console.log(`✅ dialog-coexist-scroll-lock selftest PASS(判定表 + 真對照組:准捲名單只記一次 → 剛好換上來的面板不動、鎖不認常駐區開的清單 → 四種都不動、鎖只拿到裡面的 listbox → 剛好 ${SEARCH_MENUS.join('、')}不動、拆鎖後舞台 ${m.stage.before}→${m.stage.after}、文件 ${m.modal.before}→${m.modal.after}、根元素變數「${m.lockVar.root}」對 body「${m.lockVar.body}」都被抓到)`)
      process.exit(0)
    }
    const m = await withBrowser((page, origin, notFound, fixture) => measure(page, origin, notFound, { disarm: false, fixture }))
    if (m === null) process.exit(0)
    printMeasurement(m)
    const v = judge(m)
    if (v.instrument.length) { console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:沒量到 —— ${v.instrument.join(';')}(儀器失效,不是產品裁決)`); if (v.failures.length) console.error('❌ 同時有產品紅:\n  ' + v.failures.join('\n  ')); process.exit(1) }
    if (v.failures.length) { console.error('❌ dialog-coexist-scroll-lock FAIL:\n  ' + v.failures.join('\n  ')); process.exit(1) }
    console.log('✅ dialog-coexist-scroll-lock PASS(並存:舞台鎖住、常駐區與它開的清單照常可捲、開關無跳版;一般 modal 照舊鎖住、鎖上不改會繼承的捲軸寬變數)')
  } catch (error) {
    if (error instanceof StoryRenderInstrumentError) { console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:${error.message}`); process.exit(1) }
    if (error instanceof ProbeSetupError) { console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:${error.message}(儀器失效,不是產品裁決)`); process.exit(1) }
    throw error
  }
}
