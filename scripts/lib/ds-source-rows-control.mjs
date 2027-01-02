/**
 * ds-source-rows.mjs 自己的對照:頁面丟例外 = 產品的紅,瀏覽器當掉、頁面沒載入 = 儀器失效(BL-1599 / BL-1550)。
 *
 * 兩種混在一起,哪一邊都會騙人:產品的錯印成「沒量到」,自動重跑那一次剛好沒撞上就算過;真的沒量到印成產品紅,就去指控不存在的錯。
 * 由 data-table-click-outside-invariant.mjs 的對照組帶著跑(跑基準的那一片)。回傳不符的幾條。
 */
import { INSTRUMENT_FAIL_MARKER } from './browser-gate-markers.mjs'
import { InstrumentError } from './ds-source-harness.mjs'
import { runSourceRows } from './ds-source-rows.mjs'
import { PageException, watchPage } from './page-exceptions.mjs'
import { onlyNotMeasured } from './product-red-lines.mjs'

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
 * 慢機器上當掉:走不下去的錯先到,通知很晚才到,或瀏覽器當在那裡、問什麼都不回答(2027-01-01 GitHub 上兩輪都被判成產品紅;本機約 0.03 秒就有通知,真的瀏覽器重現不出來,所以用假的頁面)。
 * 另一面:頁面還答得出話,或頁面不回答、瀏覽器有回答(頁面自己卡住)= 真的是那個例外造成的,要判產品。
 * `page` / `browser`:問它時 'answers' 回答、'silent' 一直不回答、'late' 晚 2 秒才說不在了。
 */
const SLOW_PAGES = [
  { what: '丟了例外之後頁面當掉,通知晚 2 秒才到', page: 'late', browser: 'late', product: false },
  { what: '丟了例外之後整個瀏覽器不回答', page: 'silent', browser: 'silent', product: false, answerCapMs: 200 },
  { what: '丟了例外之後頁面自己卡住,瀏覽器還有回答', page: 'silent', browser: 'answers', product: true, answerCapMs: 200 },
  { what: '丟了例外,頁面還在', page: 'answers', browser: 'answers', product: true },
]
const replies = (how, value) => how === 'answers' ? Promise.resolve(value) : new Promise((_, lost) => { if (how === 'late') setTimeout(() => lost(new Error('Target page, context or browser has been closed')), 2000) })
async function slowNotice({ what, page: pageHow, browser: browserHow, product, answerCapMs }) {
  const browser = { newBrowserCDPSession: () => replies(browserHow, { detach: async () => {} }) }
  const page = { on: () => page, off: () => page, isClosed: () => false, context: () => ({ browser: () => browser }), evaluate: () => replies(pageHow, 0) }
  const error = await watchPage(page, ['對照用的例外'], { answerCapMs }).judge(async () => { throw new Error('page.goto: net::ERR_ABORTED at chrome://crash') }).then(() => null, (e) => e)
  return error instanceof PageException === product ? null : `${what}:判成${product ? '沒量到' : '產品紅'}(${error?.message})`
}

/**
 * 弄壞對照量到一半儀器失效:只有沒量到的才准自動重跑(BL-1628)。該紅的列紅了是示範,不算裁決;多紅、該紅沒紅要照樣擋住重跑。
 * 每格:各列在弄壞時怎樣('red' / 'green' / 'lost' = 等不到),各突變宣告該紅哪幾列,這份輸出該不該算「只有沒量到」。
 */
const gone = ({ page }) => page.waitForSelector('#gone', { timeout: 200 }).catch(() => { throw new InstrumentError('等不到') })
const HALFWAY = [
  ['該紅的紅了,下一列等不到', { A: 'red', B: 'lost' }, [['m', 'x', ['A', 'B']]], true],
  ['不該紅的也紅了,下一列等不到', { A: 'red', B: 'lost' }, [['m', 'x', ['B']]], false],
  ['前一個突變該紅沒紅,下一個等不到', { A: 'green', B: 'lost' }, [['m1', 'a', ['A']], ['m2', 'b', ['B']]], false],
]
/** 一格一次:跑 runSourceRows,收它印的全部 */
async function heard(options) {
  const lines = [], { log, error } = console
  let code = null, thrown = null
  console.log = console.error = (...args) => lines.push(args.join(' '))
  try { code = await runSourceRows({ name: 'source-rows-control', ...options }) } catch (e) { thrown = e } finally { Object.assign(console, { log, error }) }
  return { said: lines.join('\n'), code, thrown }
}
async function halfway([what, does, mutants, want], lanes, launch) {
  const rows = Object.entries(does).map(([id, how]) => ({ id, group: mutants.find(([, , red]) => red.includes(id))?.[1] ?? mutants[0][1], show: id, what: id, run: async (ctx) => { if (ctx.mutated && how === 'lost') await gone(ctx); return [!(ctx.mutated && how === 'red'), '量到的'] } }))
  const { said, code } = await heard({ harness: READY, rows, mutants: mutants.map(([id, group, red]) => ({ id, group, what: id, red, css: `.control-${id} { color: red }` })), selftest: true, lanes, ...(launch ? { launch } : {}) })
  return code === 1 && onlyNotMeasured(said) === want ? null : `${what}(${lanes} 條線):${want ? '該算只有沒量到,卻擋住重跑' : '有判出不對,卻會被重跑'}(${said.split('\n').filter(Boolean).slice(-3).join(' / ')})`
}

export async function sourceRowsControl({ launch } = {}) {
  const wrong = (await Promise.all(SLOW_PAGES.map(slowNotice))).filter(Boolean)
  for (const [what, harness, run, want] of CASES) {
    const { said, code, thrown } = await heard({ harness, rows: [{ id: 'X', group: 'x', show: 'x', what, run }], mutants: [], selftest: false, ...(launch ? { launch } : {}) })
    const instrument = said.includes(INSTRUMENT_FAIL_MARKER) || !!thrown // 往外丟 = 沒有裁決、結束碼非 0,跟原本一樣
    const got = code === 0 ? 'green' : instrument ? 'instrument' : /✗ (X .*)?頁面丟出沒接住的例外:對照用的例外/.test(said) ? 'product' : 'other'
    if (got !== want) wrong.push(`${what}:判成 ${got},應為 ${want}(${said.split('\n').filter(Boolean).slice(-2).join(' / ')}${thrown ? ` / ${thrown.message}` : ''})`)
  }
  for (const one of HALFWAY) for (const lanes of one[3] ? [1] : [1, 2]) { const bad = await halfway(one, lanes, launch); if (bad) wrong.push(bad) }
  return { wrong, count: CASES.length + SLOW_PAGES.length + HALFWAY.reduce((n, one) => n + (one[3] ? 1 : 2), 0) }
}
