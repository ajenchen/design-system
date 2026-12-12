/**
 * 靜態建置的「請求攔截供檔」登記處(2026-12-13,0.1.0-beta.162)。
 *
 * **為什麼有這支**:本機沙箱不准開本機連接埠(`listen` 回 EPERM),`startA11yStaticServer` 起不了伺服器,
 * 每一支「開一份 storybook-static 再用瀏覽器量」的閘在本機都跑不了,只能等 CI —— 連檢視頁的同機量測
 *(user-review-page.mjs --measure)也拍不到。改沙箱設定不是辦法(M36(b′)第 3、4 題:有不碰被鎖路徑的等價傳輸
 * 就換傳輸):瀏覽器自己的請求攔截(Playwright `context.route` + `route.fulfill`)不需要任何連接埠,
 * 檔案照樣從同一份建置快照讀、照同一支 `resolveA11yStaticFile` 判路徑。
 *
 * **分工**:`a11y-static-server.mjs` 在 EPERM 時把「origin → 供檔函式」登記在這裡;`launch-browser.mjs` 的
 * `launchBrowser` 開出的每個 context 都接上這裡登記的全部 origin(之後才登記的也補接)。沒有任何登記時
 * 什麼攔截都不裝 —— CI(伺服器開得起來)與平常本機的行為一個位元都不變(攔截會關掉 HTTP 快取,不能常駐)。
 *
 * **限制(照實寫)**:只有同一個行程裡、經 `launchBrowser` 開的瀏覽器拿得到;Node 端 `fetch(origin)` 或別的
 * 行程照樣連不上 —— 那是連線失敗(會紅),不是假綠。自己在 `page.route` 裡對靜態檔呼叫 `route.continue()` /
 * `route.fetch()` 的閘也一樣拿不到(請求被送去真的連那個埠;`route.fallback()` 才會交給這裡)—— 2026-12-13 盤到 8 支,
 * 全部落在連線失敗的紅(儀器失效),沒有假綠。
 */

const routes = new Map() // origin → { predicate, handler }
const contexts = new Set()

/** context 上裝一個 origin 的攔截;context 已關就略過。 */
async function install(context, entry) {
  try {
    await context.route(entry.predicate, entry.handler)
  } catch (error) {
    if (!/closed/i.test(String(error?.message ?? error))) throw error
  }
}

/**
 * 登記一個 origin 由 `handler(route)` 供檔,並補裝到已經接上的 context。回傳撤銷函式(撤銷登記並從各 context 拆掉)。
 * @param {string} origin 例:`http://127.0.0.1:47001`
 * @param {(route: import('playwright').Route) => Promise<void>} handler
 */
export async function registerStaticRoute(origin, handler) {
  if (typeof origin !== 'string' || !/^http:\/\/[^/]+$/.test(origin)) throw new TypeError(`registerStaticRoute:origin 要是 http://host:port(收到 ${origin})`)
  if (routes.has(origin)) throw new Error(`registerStaticRoute:${origin} 已經登記過`)
  const entry = { predicate: (url) => url.origin === origin, handler }
  routes.set(origin, entry)
  for (const context of contexts) await install(context, entry)
  return async () => {
    if (routes.get(origin) !== entry) return
    routes.delete(origin)
    for (const context of contexts) await context.unroute(entry.predicate, entry.handler).catch(() => {})
  }
}

/** 讓一個 context 拿得到目前與之後登記的全部 origin(重複呼叫無害)。 */
export async function attachStaticRoutes(context) {
  if (!context || contexts.has(context)) return context
  contexts.add(context)
  context.once?.('close', () => contexts.delete(context))
  for (const entry of routes.values()) await install(context, entry)
  return context
}

/** 目前登記中的 origin(測試與診斷用)。 */
export function registeredStaticOrigins() {
  return [...routes.keys()]
}
