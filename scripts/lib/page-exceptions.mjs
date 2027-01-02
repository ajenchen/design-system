/**
 * 瀏覽器閘量到一半,頁面丟出沒接住的例外 = 產品的紅,不是「沒量到」(BL-1599)。
 *
 * 以前各支寫成儀器失效:CI 會自動換一台重跑,剛好沒撞上就算過 —— 產品真的丟了錯,沒有人看到。
 * 反過來也不行:瀏覽器當掉、頁面被換掉、單純等不到,是真的沒量到,照舊是儀器失效。
 *
 * 用法:`mountHarness` 之後 `const watch = watchPage(page, pageErrors)`,要量的整段包進 `watch.judge(() => …)`,收尾 `watch.dispose()`;
 * 閘最外層的 catch 先認 `PageException`、印 `productLine(error)`。一列一列自己判的用 `take()` / `gone()`。
 * 每支用 `pageExceptionControl` 走自己的流程驗「頁面丟例外 = 產品紅」(對照)。其餘三種判的是這裡的 `blame` / `gone`,跟是哪一支無關:
 * 只由 calendar-outside-dismiss 帶 `every: true` 驗一次,不在每一支各開三次瀏覽器(2027-01-02)。
 * 沒有用 `watchPage` 的掛載由 `mountHarness` 兜底(ds-source-harness.mjs 的 unheard):丟了沒有人看,程式結束時判產品紅;對照 = `unheardControl`。
 */
import { execFile } from 'node:child_process'
import { INSTRUMENT_FAIL_MARKER } from './browser-gate-markers.mjs'
import { PageException, heardPage, productLine } from './ds-source-harness.mjs'
export { PageException, productLine }

/** 頁面或瀏覽器不在了(Playwright 的說法):這時丟的錯是量不到,前面就算有例外也不算裁決 */
const PAGE_GONE = /Target (page|closed|crashed)|has been closed|[Pp]age crashed|because of a navigation/

/** `answerCapMs`:問頁面等多久(對照用假的頁面時縮短) */
export function watchPage(page, pageErrors, { answerCapMs = 30_000 } = {}) {
  heardPage(page)
  const from = new Map(), left = new Set()
  const onError = (e) => from.set(String(e?.message || e), String(e?.stack ?? '').split('\n').filter((line) => /^\s+at /.test(line)).slice(0, 4).map((line) => line.trim().replace(/^at /, '').split(' (')[0]).join(' ← '))
  const onNavigated = () => left.add('換過頁'), onGone = () => left.add('當掉或被關掉')
  page.on('pageerror', onError).on('framenavigated', onNavigated).on('crash', onGone).on('close', onGone)
  /** 到現在為止丟過的例外(附最裡面幾層函式名),拿走就清掉;沒有 = null */
  const take = () => { const said = [...new Set(pageErrors.splice(0))]; return said.length ? said.map((one) => (from.get(one) ? `${one}(${from.get(one)})` : one)).join(' | ') : null }
  /**
   * 這個錯是不是因為頁面不在了。換頁、關掉的通知比錯誤晚到:先等半秒;還沒有就直接問頁面,答得出話才算還在
   * (慢機器上當掉的通知晚過半秒,只等時間會把當掉判成產品紅)。
   * 問到時限都沒有回答 → 看瀏覽器答不答:瀏覽器有答 = 頁面自己卡住,不算不在;瀏覽器也沒有答 = 整個瀏覽器當在那裡,沒量到
   * (2027-01-01 GitHub 上當掉之後 30 秒都不結束也不回答;本機頁面跑不完時,瀏覽器 0.02 秒就回答)。
   */
  const gone = async (error) => {
    if (page.isClosed()) onGone()
    for (let i = 0; i < 25 && !left.size; i++) await new Promise((done) => setTimeout(done, 20))
    if (!left.size) {
      const browser = page.context().browser()
      let tired, browserAnswers = !browser // 拿不到瀏覽器就問不了,照頁面自己卡住判
      browser?.newBrowserCDPSession().then((session) => { browserAnswers = true; return session.detach() }).catch(() => {})
      const answered = await Promise.race([
        page.evaluate(() => 0).catch((said) => { if (PAGE_GONE.test(String(said?.message))) onGone() }).then(() => true),
        new Promise((done) => { tired = setTimeout(done, answerCapMs, false) }),
      ])
      clearTimeout(tired)
      if (!answered && !browserAnswers) onGone()
    }
    return left.size > 0 || PAGE_GONE.test(String(error?.message))
  }
  /** 走不下去的那個錯,是不是頁面先丟了例外造成的:是 = 換成產品裁決,不是 = 原樣 */
  const blame = async (error) => (error instanceof PageException || !pageErrors.length || await gone(error) ? error : new PageException(`${take()};之後走不下去(${String(error?.message).split('\n')[0]})`))
  /** 丟過就當場停下來判 */
  const check = () => { const said = take(); if (said) throw new PageException(said) }
  const judge = async (run) => { const got = await run().catch(async (error) => { throw await blame(error) }); check(); return got }
  return { take, gone, blame, check, judge, left, dispose: () => page.off('pageerror', onError).off('framenavigated', onNavigated).off('crash', onGone).off('close', onGone) }
}

/** 開範例頁(openStory)的錯是不是範例自己拋的:Storybook 錯誤頁、渲染失敗,或頁面丟出沒接住的例外。有沒有同源缺檔由呼叫端另外看 */
export const storyThrew = (error) => ['storybook-error', 'render-errored'].includes(error.kind)
  || (error.kind === 'render-health' && /page exceptions=/.test(error.reason) && !/critical resource/.test(error.reason))

const throwLate = (page) => page.evaluate(() => new Promise((done) => { setTimeout(() => { setTimeout(done); throw new Error('對照用的例外') }) }))
/** 第一種每支都驗(那一趟有沒有包進 `judge`);後面三種全部閘共用,`every: true` 的那一支驗 */
const CASES = [
  ['頁面丟例外', throwLate, true],
  ['頁面丟例外,後面的步驟跟著走不下去', async (page) => { await throwLate(page); await page.evaluate(() => document.querySelector('#gone').textContent) }, true],
  ['沒有例外,步驟自己走不下去', (page) => page.waitForSelector('#gone', { timeout: 200 }), false],
  ['丟了例外之後頁面當掉', async (page) => { await throwLate(page); await page.goto('chrome://crash') }, false],
]
/**
 * 把頁面的「現在」停住,計時器照走。不直接叫 `page.clock.setFixedTime`:它換上的計時器與影格會把裡面丟的例外吞掉(2027-01-01 實測,事件、觀察者、微任務不會),
 * 產品在那裡丟錯就看不到。這裡照瀏覽器原本的方式把錯報出來。可以重複叫、可以在掛載前或掛載後叫。
 */
const frozen = new WeakSet()
export async function freezeNow(page, at) {
  await page.clock.setFixedTime(at)
  const report = () => {
    if (window.__timerErrorsHeard) return
    window.__timerErrorsHeard = true
    for (const name of ['setTimeout', 'setInterval', 'requestAnimationFrame', 'requestIdleCallback']) {
      const own = window[name]
      if (own) window[name] = (run, ...rest) => own.call(window, typeof run === 'function' ? (...args) => { try { return run(...args) } catch (error) { reportError(error) } } : run, ...rest)
    }
  }
  if (!frozen.has(page)) { frozen.add(page); await page.addInitScript(report) }
  await page.evaluate(report)
}
/** `pageExceptionControl` 的 `open`:每次開一個新瀏覽器的新分頁(對照會把它弄當掉) */
export const freshPage = (launch, context = {}) => async () => { const browser = await launch(); return { page: await (await browser.newContext(context)).newPage(), close: () => browser.close() } }
/** 對照:`open()` 開一個新分頁 → { page, close }(閘的那一趟自己開瀏覽器的不用給);`go(page, steps)` = 這支閘自己的那一趟,只把「量」換成 `steps(量的那一頁)`;`every` = 連共用的三種一起驗。回傳不符的幾條 */
export async function pageExceptionControl({ open = async () => ({ page: null, close: () => {} }), go, every = false }) {
  const wrong = [], cases = every ? CASES : CASES.slice(0, 1)
  for (const [what, steps, product] of cases) {
    const { page, close } = await open()
    const error = await go(page, (own = page) => steps(own)).then(() => null, (e) => e)
    await close()
    const said = error instanceof PageException ? productLine(error) : ''
    if (!error || (error instanceof PageException) !== product || said.includes(INSTRUMENT_FAIL_MARKER) || (product && !said.includes('對照用的例外'))) wrong.push(`對照「${what}」:判成${!error ? '通過' : error instanceof PageException ? '產品紅' : '沒量到'},應為${product ? '產品紅' : '沒量到'}(${String(error?.message).split('\n')[0]})`)
  }
  if (!wrong.length) console.log(every ? `\n· 頁面例外的對照:${cases.length} 種都判對(丟例外 = 產品紅;等不到、當掉 = 沒量到)` : '\n· 頁面例外的對照:丟例外 = 產品紅,判對')
  return wrong
}

/**
 * `mountHarness` 那道網的對照:掛了、丟了、沒有人看,程式自己以 0 結束 → 結束碼要變 1 而且印產品裁決;沒丟、已經有人看、或那一份是故意改壞的 → 照舊 0。
 * 判定在程式結束時才做,所以各開一個子行程真的結束一次。回傳不符的幾條
 */
export async function unheardControl() {
  const wrong = []
  for (const [what, after, code, change = null] of [
    ['丟了例外、沒有人看', 'await throwLate(page)', 1],
    ['丟了例外、沒有人看,同一頁又掛一次', 'await throwLate(page); await mount()', 1],
    ['沒有例外', '', 0],
    ['故意改壞的原始碼丟了例外', 'await throwLate(page)', 0, "(src) => src + '\\n;'"],
    ['帶著 mutate 但原樣交回(= 現行原始碼)丟了例外', 'await throwLate(page)', 1, '(src) => src'],
    ['丟了例外、自己看過', 'const watch = watchPage(page, mounted.pageErrors); await throwLate(page); watch.take()', 0],
  ]) {
    const script = `
      import { launchBrowser } from ${JSON.stringify(new URL('./launch-browser.mjs', import.meta.url).href)}
      import { REPO_ROOT, bundleDsHarness, mountHarness } from ${JSON.stringify(new URL('./ds-source-harness.mjs', import.meta.url).href)}
      import { watchPage } from ${JSON.stringify(import.meta.url)}
      const throwLate = ${throwLate}
      const page = await (await launchBrowser()).newPage()
      const pageCode = ${change ? `await bundleDsHarness({ root: REPO_ROOT, harnessName: 'unheard-control.tsx', harness: "import { cn } from '@/design-system/lib/utils'; document.body.innerHTML = '<p id=ready class=\\"' + cn('a') + '\\">好</p>'", mutate: (file, src) => (${change})(src) })` : `'document.body.innerHTML = "<p id=ready>好</p>"'`}
      const mount = () => mountHarness(page, pageCode, '#ready'), mounted = await mount()
      ${after}
      process.exit(0)`
    const ran = await new Promise((done) => execFile(process.execPath, ['--input-type=module', '-e', script], { timeout: 60_000 }, (error, out, err) => done({ code: error?.code ?? 0, said: out + err })))
    if (ran.code !== code || ran.said.includes('對照用的例外') !== (code === 1) || ran.said.includes(INSTRUMENT_FAIL_MARKER)) wrong.push(`對照「${what}」:結束碼 ${ran.code},應為 ${code}(${ran.said.trim().split('\n').at(-1)})`)
  }
  if (!wrong.length) console.log('· 掛了沒有人看例外的對照:6 種都對(丟了 = 結束碼 1、產品紅;沒丟、自己看過、故意改壞的 = 0)')
  return wrong
}
