#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/references/ui-dev-rules.md#單元測試的環境(jsdom)也要掛得上 「每個公開元件在沒有這些功能的環境裡掛得上、改得了、拿得掉」
 * @gate-contract
 *   保證: 產品用 jsdom 跑單元測試時,每個公開元件都掛得上、重畫得了、操作得了、卸得下來。做法:瀏覽器裡把 jsdom 沒有的功能拿掉(下方 MISSING)、
 *        尺寸一律讀成 0(jsdom 不排版)、動畫與過場不跑(jsdom 不跑,讀到的動畫名是 `none`、不送 `animationend`),再把每個元件主範例檔的每個範例掛上、換一份新的 props 重畫、卸下;前 6 個範例另外把前 3 個控件滑過、按下、點、按鍵,
 *        途中一個錯都不能有。一個元件一列。
 *   為什麼: 0.1.0-beta.168 收尾時抓到兩處(BL-1450):放一張資料表一掛上整棵畫面就被卸載(`getAnimations`),打開任何浮層也是(`CSS.escape`)。瀏覽器裡都看不出來。
 *   紅: 任一列有錯 → 點名元件、範例與那一則錯 exit 1。`--selftest` 把其中一處改回直接呼叫,必須剛好紅資料表。
 *   綠: 現行原始碼每一列都沒有錯。範例一個都沒掛上、功能沒有真的拿掉 = 儀器失效,不得讀成通過。
 *   不保證: 拖曳與滾輪;前 3 個控件走不到的分支(行事曆按空白的一格與詳情、圖表滑過、指令清單換字、置中列的文字範圍)—— 這些用真的 jsdom 對照過一次。
 *        第三方套件自己要的功能照留(輪播的 embla 要 `IntersectionObserver`,選單的 cmdk、鍵盤拖曳的 dnd-kit 要 `scrollIntoView`),產品的測試得自己補;
 *        少了 `ResizeObserver`、`matchMedia` 的由 pagination-narrow-ladder 的 P21 看。
 *
 * 用法: node scripts/gates/browser/unit-test-dom-invariant.mjs [--root=<dir>] [--selftest](不需要 storybook 建置,只需要 Chromium)
 */
import { readdirSync } from 'node:fs'
import { dsSourceDir, InstrumentError, replaceOnce, resolveSourceRoot } from '../../lib/ds-source-harness.mjs'
import { launchBrowserOrSkip } from '../../lib/launch-browser.mjs'
import { runSourceRows } from '../../lib/ds-source-rows.mjs'

// 每個資料夾剛好一個主範例檔(`<名稱>.stories.tsx`;`.anatomy`、`.principles` 是說明頁)
const SRC = dsSourceDir(resolveSourceRoot())
const UNITS = ['components', 'patterns'].flatMap((kind) => readdirSync(`${SRC}/${kind}`, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => {
  const files = readdirSync(`${SRC}/${kind}/${d.name}`).filter((f) => /^[^.]+\.stories\.tsx$/.test(f))
  if (files.length !== 1) throw new InstrumentError(`${kind}/${d.name} 的主範例檔有 ${files.length} 個,應該剛好一個`)
  return { id: d.name, path: `${kind}/${d.name}/${files[0].replace(/\.tsx$/, '')}` }
}))

/** jsdom 29.1.1 沒有、本庫用得到的功能(2026-12-27 逐一查 `名稱 in 物件`)。不列的見檔頭「不保證」;指標捕獲是 Radix 自己要的 */
const MISSING = {
  window: ['CSS', 'visualViewport', 'requestIdleCallback', 'CSSTransition', 'KeyframeEffect', 'Animation', 'DataTransfer', 'DragEvent'],
  element: ['getAnimations', 'animate', 'checkVisibility', 'computedStyleMap', 'scrollTo', 'scrollBy', 'showPopover', 'hidePopover'],
  document: ['elementFromPoint', 'elementsFromPoint', 'getAnimations', 'fonts', 'startViewTransition'],
  html: ['innerText'],
  svg: ['getCTM', 'getScreenCTM', 'getBBox'],
  animation: ['beginElement'],
  range: ['getBoundingClientRect', 'getClientRects'],
}

const HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
${UNITS.map((u, i) => `import * as S${i} from '@/design-system/${u.path}'`).join('\n')}
const UNITS = { ${UNITS.map((u, i) => `'${u.id}': S${i}`).join(', ')} }
const MISSING = ${JSON.stringify(MISSING)}
const OWNERS = { window: [window, Window.prototype], element: [Element.prototype], html: [HTMLElement.prototype], svg: [SVGGraphicsElement.prototype], animation: [SVGAnimationElement.prototype], document: [document, Document.prototype], range: [Range.prototype] }
const PROOF = '量具自驗'
const frame = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done)))
// 不用 setTimeout:連著排時瀏覽器每次至少等 4ms,幾千次加起來要十幾秒
const tick = () => new Promise((done) => { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); done() }; port2.postMessage(0) })
const stay = (event) => { if (event.type === 'submit' || event.target.closest?.('a[href]')) event.preventDefault() }
/** 掛上之後用到一個已經拿掉的功能:每一列先掛它,收不到這個錯就是量具壞了 */
const Broken = () => { React.useEffect(() => { document.body.checkVisibility() }, []); return <p>壞掉的</p> }
class Catch extends React.Component {
  state = { error: null }
  static getDerivedStateFromError(error) { return { error } }
  componentDidCatch(error) { this.props.note(error) }
  render() { return this.state.error ? null : this.props.children }
}
/** jsdom 不排版:尺寸與位置都是 0 */
const FLAT = [...['clientWidth', 'clientHeight', 'scrollWidth', 'scrollHeight'].map((k) => [Element.prototype, k, { get: () => 0 }]), ...['offsetWidth', 'offsetHeight', 'offsetTop', 'offsetLeft'].map((k) => [HTMLElement.prototype, k, { get: () => 0 }]),
  // 只留給 cmdk 自己的項目、dnd-kit 用鍵盤拿起的那一個:套件會直接呼叫
  [Element.prototype, 'scrollIntoView', { get() { return this.matches('[cmdk-item], [cmdk-group-heading], [aria-roledescription], :has([aria-roledescription])') ? () => {} : undefined } }],
  [Element.prototype, 'getClientRects', { value: () => [] }], [Element.prototype, 'getBoundingClientRect', { value: () => new DOMRect() }]]
// 這一頁沒有網址,寫 cookie 會被瀏覽器擋;jsdom 有網址、寫得進去
let jar = ''
Object.defineProperty(document, 'cookie', { get: () => jar, set: (text) => { jar = String(text) } })
const CONTROLS = 'button, a[href], input, textarea, [role="combobox"], [role="tab"], [role="menuitem"], [role="option"], [data-cell-id], [tabindex="0"]'
/** 滑過、按下、放開、點、按鍵;一個接一個,前一個打開的東西也點得到 */
const operate = async (host) => {
  const seen = new Set()
  for (let i = 0; i < 3; i += 1) {
    const el = [...document.querySelectorAll(CONTROLS)].find((each) => !seen.has(each))
    if (!el) return
    seen.add(el)
    const fire = (Type, name, more) => el.dispatchEvent(new Type(name, { bubbles: true, cancelable: true, view: window, clientX: 5, clientY: 5, pointerType: 'mouse', pointerId: 1, ...more }))
    for (const name of ['pointerover', 'pointermove']) fire(PointerEvent, name)
    for (const name of ['mouseover', 'mousemove']) fire(MouseEvent, name)
    fire(PointerEvent, 'pointerdown'); fire(MouseEvent, 'mousedown'); el.focus(); fire(PointerEvent, 'pointerup'); fire(MouseEvent, 'mouseup'); fire(MouseEvent, 'click')
    await tick()
    for (const key of ['ArrowDown', 'Enter', 'Escape']) (document.activeElement ?? host).dispatchEvent(new KeyboardEvent('keydown', { key, code: key, bubbles: true, cancelable: true }))
    await tick()
  }
}
/** 範例 → 每次重畫都拿到一份新的 props */
const storyOf = (name, story, meta) => {
  const decorators = [...[story.decorators ?? []].flat(), ...[meta.decorators ?? []].flat()]
  const render = typeof story === 'function' ? story : story.render ?? meta.render ?? ((args) => React.createElement(meta.component, args))
  return () => {
    const args = { ...meta.args, ...story.args }
    const context = { args, globals: {}, parameters: { ...meta.parameters, ...story.parameters }, viewMode: 'story', id: name, name, title: meta.title, component: meta.component, argTypes: {} }
    return decorators.reduce((Inner, decorate) => () => decorate((over) => <Inner {...over} />, context), () => render(args, context))()
  }
}
window.__sweep = async (id, keep = [], first = Infinity, dark = false) => {
  const { default: meta, ...stories } = UNITS[id]
  const names = Object.keys(stories).slice(0, first)
  const errors = [], taken = []
  let at = ''
  const note = (error) => { const line = at + ':' + String(error?.message ?? error).split('\\n')[0]; if (!errors.includes(line)) errors.push(line) }
  const onError = (event) => { note(event.error ?? event.message); event.preventDefault() }
  const onReject = (event) => { note(event.reason); event.preventDefault() }
  window.addEventListener('error', onError)
  window.addEventListener('unhandledrejection', onReject)
  for (const type of ['click', 'submit']) window.addEventListener(type, stay)
  for (const [where, list] of Object.entries(MISSING)) for (const owner of OWNERS[where]) for (const name of list) if (!keep.includes(name)) {
    const was = Object.getOwnPropertyDescriptor(owner, name)
    if (was && delete owner[name]) taken.push([owner, name, was])
  }
  for (const [owner, name, flat] of FLAT) { taken.push([owner, name, Object.getOwnPropertyDescriptor(owner, name)]); Object.defineProperty(owner, name, { configurable: true, ...flat }) }
  const left = Object.entries(MISSING).flatMap(([where, list]) => list.filter((name) => !keep.includes(name) && name in OWNERS[where][0]))
  // jsdom 29.1.1 不跑動畫:對話框、側板、小面板、選單開關各一次,掛不掛樣式、減少動態開不開,動畫名都是 none、一個動畫事件都沒有(2026-12-28)。
  // 瀏覽器裡會跑,收起時就走到 Radix 的 animationend 處理,它直接用 CSS.escape
  const still = document.head.appendChild(document.createElement('style'))
  still.textContent = '*, *::before, *::after { animation: none !important; transition: none !important }'
  const moving = document.body.appendChild(document.createElement('i'))
  moving.style.cssText = 'animation: spin 1s; transition: opacity 1s'
  const { animationName, transitionDuration } = getComputedStyle(moving)
  if (animationName !== 'none' || transitionDuration !== '0s') left.push('動畫')
  moving.remove()
  let mounted = 0
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  try {
    for (const name of [PROOF, ...names]) {
      at = name
      const host = document.body.appendChild(document.createElement('div'))
      const root = createRoot(host)
      const Story = name === PROOF ? Broken : storyOf(name, stories[name], meta)
      const draw = (n) => flushSync(() => root.render(<TooltipProvider><Catch note={note}><main data-n={n} style={{ background: 'rgb(238, 242, 255)' }}><Story /></main></Catch></TooltipProvider>))
      try { draw(1); await tick(); if (host.querySelector('main')?.childNodes.length) mounted += 1; draw(2); if (names.indexOf(name) < 6) await operate(host); await frame() } catch (error) { note(error) }
      try { flushSync(() => root.unmount()) } catch (error) { note(error) }
      await tick()
      host.remove()
    }
  } finally {
    still.remove()
    for (const [owner, name, was] of taken) Object.defineProperty(owner, name, was)
    window.removeEventListener('error', onError)
    window.removeEventListener('unhandledrejection', onReject)
    for (const type of ['click', 'submit']) window.removeEventListener(type, stay)
  }
  return { stories: names.length, mounted, left, proven: errors.some((line) => line.startsWith(PROOF)), errors: errors.filter((line) => !line.startsWith(PROOF)) }
}
const root = createRoot(document.getElementById('root'))
window.__show = (id) => root.render(<p data-case={id}>{id}</p>)
root.render(<p data-harness-ready>準備好了</p>)
`

const UNDERLAY = 'components/DataTable/lib/use-table-underlay.ts'
const MUTANTS = [
  { id: 'underlay-needs-animations', group: 'DataTable', what: '資料表算底色時不先看有沒有動畫功能(修前):一掛上就報錯', file: UNDERLAY, red: ['DataTable', 'DataTable+animate', 'DataTable+getAnimations'],
    apply: (s) => replaceOnce(s, /!root\?\.animate \|\| !root\.getAnimations/, '!root') },
  { id: 'underlay-forgets-animate', group: 'DataTable', what: '只看 `getAnimations`、漏看 `animate`:測試自己補了 `getAnimations` 的產品照樣報錯', file: UNDERLAY, red: ['DataTable+getAnimations'],
    apply: (s) => replaceOnce(s, /!root\?\.animate \|\| !root\.getAnimations/, '!root?.getAnimations') },
]
const row = ({ id, unit = id, keep, first, what = `${id} 的每個範例` }) => ({
  // 沒有自己那一處弄壞的列是對照列;它量得到錯由每一列都先掛一次的 Broken 證明
  id, show: unit, group: unit, control: !MUTANTS.some((m) => m.red.includes(id)), what,
  run: async ({ page }) => {
    const { stories, mounted, left, proven, errors } = await page.evaluate((args) => window.__sweep(...args), [unit, keep, first, !!keep])
    if (left.length) throw new InstrumentError(`功能沒有真的拿掉:${left.join('、')}`)
    if (!proven) throw new InstrumentError(`${id}:已知會壞的那一個沒有收到錯`)
    if (!mounted && !errors.length) throw new InstrumentError(`${id} 的 ${stories} 個範例一個都沒畫出東西`)
    return [!errors.length, errors.length ? errors.slice(0, 6).join(' ‖ ') : `${stories} 個範例`]
  },
})
// 產品的測試常只補其中一樣(`Element.prototype.getAnimations = () => []`):補一半也要掛得上。用深色主題、掛在有底色的面上:資料表的底才真的要算,才用得到 `animate`
const HALF = ['animate', 'getAnimations'].map((name) => ({ id: `DataTable+${name}`, unit: 'DataTable', keep: [name], first: 6, what: `動畫的兩樣功能只有 \`${name}\` 時,資料表的前 6 個範例` }))
const ROWS = [...UNITS, ...HALF].map(row)

// 整包只能有一份 React,一律從被測的那棵樹拿:範例的輔助檔引用 `@storybook/addon-links`,那棵樹沒裝時會退回本 repo 的,它再帶進本 repo 的 React(兩份混用 → React error 525)
process.exitCode = await runSourceRows({ name: 'unit-test-dom', harness: HARNESS, resolveFrom: { dir: SRC, packages: ['react', 'react-dom'] }, selftest: process.argv.includes('--selftest'), rows: ROWS, mutants: MUTANTS, route: (page) => page.route(/^https?:/, (route) => route.abort()), launch: () => launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' }) })
