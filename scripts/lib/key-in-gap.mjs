/**
 * 真的按鍵要落在很短的空檔裡(新的一層剛進畫面、下面幾層還沒重畫;焦點正在換手)時用這一支,不要靠固定毫秒去撞。
 *
 * 固定等幾毫秒再按,在快的機器上碰巧對,在慢的機器上太早或太晚都變成平常的按法 —— 弄壞對照就不紅(2026-12-26,CI 與另一台機器都中過)。
 * 作法:頁面在空檔開始的那一刻叫 `holdForKey(上限)`,它通知外面「現在按」,然後忙到瀏覽器說有輸入在排隊才放手;
 * 外面先 `listenNow(page)`、再做會打開空檔的那一步、`await` 它回傳的函式、按鍵,最後 `mustBeHeld` 確認真的排進去了。等不到一律是儀器失效,不當成通過。
 *
 * 空檔 = 「收起途中」(收起動畫播到一半就再打開、再按一下)時用 `holdExit`,不要數格數:收起動畫只有 150 毫秒,雲端機器整台頓一下,
 * 第一格就播完、第二格已經拆掉(2026-12-30、2027-01-01 CI;隨機把整個瀏覽器暫停 0.25 秒,160 次重現 4 次)。
 */
import { InstrumentError, WAIT_CAP_MS } from './ds-source-harness.mjs'

/** 頁面端。至少忙 6 毫秒:React 一段工作做滿 5 毫秒才讓出,不讓出的話後面的重繪會接著在同一段裡做完 */
export const holdForKey = (capMs) => {
  window.__now()
  const from = performance.now(), spent = () => performance.now() - from, pending = () => navigator.scheduling.isInputPending()
  while ((!pending() || spent() < 6) && spent() < capMs);
  window.__held = pending()
}

const signals = new WeakMap()
/** 等頁面說「現在按」:頁面這時在忙、問不到,只能由它自己送出來。先 await 這一支再去做會觸發的那一步,回傳的函式才是要等的 */
export async function listenNow(page) {
  if (!signals.has(page)) await page.exposeFunction('__now', () => signals.get(page)())
  const seen = new Promise((done) => signals.set(page, () => done(true)))
  return async () => {
    const late = page.waitForTimeout(WAIT_CAP_MS) // 固定等待:只是上限,通知一到就往下走;等滿 = 儀器失效
    if (!await Promise.race([seen, late])) throw new InstrumentError('等不到要按下一鍵的時刻')
  }
}

export async function mustBeHeld(page, what) {
  if (!await page.evaluate(() => window.__held)) throw new InstrumentError(`${what} Esc 沒有排在頁面忙的那一段裡`)
}

/** `selector` 的收起動畫停在第一格,`go()` 才往下播(照產品自己的長度):要在「還在收」的時候做的事做完再放,機器多慢都落在裡面。先掛好才做會收起的那一步 */
export async function holdExit(page, selector) {
  const style = await page.addStyleTag({ content: `${selector} { animation-play-state: paused !important }` })
  return { go: () => style.evaluate((el) => el.remove()) }
}

/**
 * 產品(或 Radix)給人一段很短的時間(掃描窗口、斜移保護都是 300 毫秒),要在裡面做完一件事時用:扣住剛好 `ms` 毫秒的計時器,做完叫 `release()` 才讓它們到。
 * 機器頓多久都還在那段時間裡。`release()` 回傳扣到幾個。0 個不一定是量具的錯(產品把那段時間弄沒了也是 0):先判產品,產品對了卻是 0 才叫 `mustHaveHeld` 報儀器失效。
 */
export async function holdTimers(page, ms) {
  await page.evaluate((held) => {
    const set = window.setTimeout, clear = window.clearTimeout, list = []
    let id = -1, asked = 0
    window.setTimeout = (run, ms, ...args) => { if (ms !== held) return set.call(window, run, ms, ...args); asked += 1; list.push({ id: --id, run: () => run(...args) }); return id }
    window.clearTimeout = (which) => { const at = list.findIndex((one) => one.id === which); if (at < 0) clear.call(window, which); else list.splice(at, 1) }
    window.__releaseTimers = () => { window.setTimeout = set; window.clearTimeout = clear; delete window.__releaseTimers; for (const one of list) one.run(); return asked }
  }, ms)
  return { release: () => page.evaluate(() => window.__releaseTimers()) }
}
/** 判完產品之後才叫:結果對,卻一個計時都沒扣到 = 要扣的對不上,這一列又會看機器快慢 */
export function mustHaveHeld(count, what) {
  if (!count) throw new InstrumentError(`${what}:沒有扣到計時 —— 要扣住的對不上`)
}
