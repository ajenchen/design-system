/**
 * ds-source-rows.mjs 自己的對照:頁面丟例外 = 產品的紅,瀏覽器當掉、頁面沒載入 = 儀器失效(BL-1599 / BL-1550)。
 *
 * 兩種混在一起,哪一邊都會騙人:產品的錯印成「沒量到」,自動重跑那一次剛好沒撞上就算過;真的沒量到印成產品紅,就去指控不存在的錯。
 * 由 data-table-click-outside-invariant.mjs 的對照組帶著跑(跑基準的那一片)。回傳不符的幾條。
 */
import { INSTRUMENT_FAIL_MARKER } from './browser-gate-markers.mjs'
import { runSourceRows } from './ds-source-rows.mjs'
import { PageException, watchPage } from './page-exceptions.mjs'

const shown = `window.__show = (id) => { document.querySelector('#root').innerHTML = '<div data-case="' + id + '">' + id + '</div>' }`
const READY = `${shown}; document.querySelector('#root').innerHTML = '<div data-harness-ready>ready</div>'; export {}`
const throwLate = (page) => page.evaluate(() => new Promise((done) => { setTimeout(() => { setTimeout(done); throw new Error('對照用的例外') }) }))

const CASES = [
  ['沒有例外', READY, async () => [true, '好'], 'green'],
  ['頁面丟例外,量到的結果照樣成立', READY, async ({ page }) => { await throwLate(page); return [true, '好'] }, 'product'],
  ['頁面丟例外,後面的步驟跟著走不下去', READY, async ({ page }) => { await throwLate(page); await page.evaluate(() => document.querySelector('#gone').textContent); return [true, '好'] }, 'product'],
  ['沒有例外,步驟自己走不下去', READY, async ({ page }) => { await page.waitForSelector('#gone', { timeout: 200 }); return [true, '好'] }, 'instrument'],
  ['頁面當掉', READY, async ({ page }) => { await page.goto('chrome://crash'); return [true, '好'] }, 'instrument'],
  ['丟了例外之後頁面當掉', READY, async ({ page }) => { await throwLate(page); await page.goto('chrome://crash'); return [true, '好'] }, 'instrument'],
  ['瀏覽器被關掉', READY, async ({ page }) => { await page.context().browser().close(); await page.evaluate(() => 1); return [true, '好'] }, 'instrument'],
  ['案例一畫就丟例外,畫不出來', `${READY}; window.__show = () => { setTimeout(() => { throw new Error('對照用的例外') }) }`, async () => [true, '好'], 'product'],
  ['程式一載入就丟例外', `throw new Error('對照用的例外'); export {}`, async () => [true, '好'], 'product'],
  ['沒有例外,案例沒畫出來', `${READY}; window.__show = () => {}`, async () => [true, '好'], 'instrument'],
  ['頁面沒載入', `${shown}; export {}`, async () => [true, '好'], 'instrument'],
]

/**
 * 慢機器上當掉:走不下去的錯先到,「頁面關掉」的通知與還沒回答的問話都晚 2 秒(2027-01-01 GitHub 上三格被判成產品紅;本機約 0.03 秒,真的瀏覽器重現不出來,所以用假的頁面)。
 * 另一面:頁面還答得出話 = 真的是那個例外造成的,要判產品。
 */
const SLOW_PAGES = [['丟了例外之後頁面當掉,通知晚 2 秒才到', true, false], ['丟了例外,頁面還在', false, true]]
async function slowNotice([what, dies, product]) {
  const heard = new Map()
  const page = { on: (name, told) => { heard.set(name, told); return page }, off: () => page, isClosed: () => false, evaluate: async () => { if (dies) { await new Promise((done) => setTimeout(done, 2000)); throw new Error('page.evaluate: Target page, context or browser has been closed') } return 0 } }
  const error = await watchPage(page, ['對照用的例外']).judge(async () => { throw new Error('page.goto: net::ERR_ABORTED at chrome://crash') }).then(() => null, (e) => e)
  return error instanceof PageException === product ? null : `${what}:判成${product ? '沒量到' : '產品紅'}(${error?.message})`
}

export async function sourceRowsControl({ launch } = {}) {
  const wrong = (await Promise.all(SLOW_PAGES.map(slowNotice))).filter(Boolean)
  for (const [what, harness, run, want] of CASES) {
    const lines = [], { log, error } = console
    let code = null, thrown = null
    console.log = console.error = (...args) => lines.push(args.join(' '))
    try { code = await runSourceRows({ name: 'source-rows-control', harness, rows: [{ id: 'X', group: 'x', show: 'x', what, run }], mutants: [], selftest: false, ...(launch ? { launch } : {}) }) } catch (e) { thrown = e } finally { Object.assign(console, { log, error }) }
    const said = lines.join('\n'), instrument = said.includes(INSTRUMENT_FAIL_MARKER) || !!thrown // 往外丟 = 沒有裁決、結束碼非 0,跟原本一樣
    const got = code === 0 ? 'green' : instrument ? 'instrument' : /✗ (X .*)?頁面丟出沒接住的例外:對照用的例外/.test(said) ? 'product' : 'other'
    if (got !== want) wrong.push(`${what}:判成 ${got},應為 ${want}(${said.split('\n').filter(Boolean).slice(-2).join(' / ')}${thrown ? ` / ${thrown.message}` : ''})`)
  }
  return { wrong, count: CASES.length + SLOW_PAGES.length }
}
