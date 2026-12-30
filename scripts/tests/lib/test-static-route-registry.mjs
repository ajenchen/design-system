#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M36 「(3)**這條傳輸不通,有沒有已驗證可通的等價傳輸?**——有就換傳輸,不是邊界。」
 * @gate-contract
 *   保證: 本機開不了連接埠(listen 回 EPERM)時,startA11yStaticServer 改由瀏覽器請求攔截供檔(lib/static-route-registry.mjs),
 *         而且只在「EPERM + 不在 CI」才改 —— CI 開不起伺服器照樣丟出;攔截供的檔與伺服器同一支判定(respondA11yStaticRequest:
 *         GET / HEAD、405、路徑逃逸與缺檔 404 並記進 notFound);只有 launchBrowser 開的瀏覽器拿得到,之後才登記的 origin 也補接,
 *         stop() 之後拿不到;沒有任何登記時不裝攔截
 *   紅: staticTransportAfterListenError 在 CI 或非 EPERM 也回 route → 判定表那格紅;launchBrowser 不接攔截 → 「launchBrowser 開的頁拿得到」紅;
 *       攔截不分 origin 全部接走 → 「stop() 之後拿不到」紅(還登記著的另一個 origin 把它接走);沒經 launchBrowser 的瀏覽器也拿得到
 *       → 對照組那格紅;stop() 不撤銷 → 「stop 之後拿不到」紅;沒有登記時接上 context 也裝攔截 → 「沒有登記時接上 context:0 個攔截」紅
 *       (假 context 數 route 呼叫次數;另一格登記後裝上 1 個,證明計數器量得到)
 *   綠: 合成的小建置(暫存目錄三個檔),與這台機器能不能開連接埠無關(攔截版以 transport: 'request-route' 明確指定);
 *       起不了 Chromium 照 lib/launch-browser.mjs 的單一政策(必需瀏覽器的 lane 紅、其他印 SKIPPED-ENV)
 *
 * 為什麼(2026-12-13,0.1.0-beta.162):本機沙箱 listen 一律 EPERM,每一支「開一份 storybook-static 再用瀏覽器量」的閘與
 * 檢視頁同機量測(user-review-page.mjs --measure)在本機全跑不了,只能等 CI。M36(b′)第 3 題:有已驗證可通的等價傳輸就換傳輸。
 *
 *   node scripts/tests/lib/test-static-route-registry.mjs(npm run test:static-route-fallback)
 */
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { respondA11yStaticRequest, startA11yStaticServer, staticTransportAfterListenError } from '../../lib/a11y-static-server.mjs'
import { capBrowserClose, launchBrowserOrSkip, SANDBOX_ARGS } from '../../lib/launch-browser.mjs'
import { attachStaticRoutes, registerStaticRoute, registeredStaticOrigins } from '../../lib/static-route-registry.mjs'

let fail = 0
const report = (ok, name, detail = '') => {
  if (ok) console.log(`✓ ${name}`)
  else { console.log(`✗ ${name}${detail ? `\n   ${detail}` : ''}`); fail += 1 }
}

// ── 1. 何時改用攔截(純函式判定表)──
const eperm = Object.assign(new Error('listen EPERM'), { code: 'EPERM' })
for (const [label, error, env, want] of [
  ['EPERM、不在 CI → 攔截', eperm, {}, 'route'],
  ['EPERM、GITHUB_ACTIONS=true → 照樣丟出', eperm, { GITHUB_ACTIONS: 'true' }, 'rethrow'],
  ['EPERM、CI=true → 照樣丟出', eperm, { CI: 'true' }, 'rethrow'],
  ['EADDRINUSE → 照樣丟出', Object.assign(new Error('x'), { code: 'EADDRINUSE' }), {}, 'rethrow'],
  ['EACCES → 照樣丟出', Object.assign(new Error('x'), { code: 'EACCES' }), {}, 'rethrow'],
  ['沒有錯誤碼 → 照樣丟出', new Error('x'), {}, 'rethrow'],
]) {
  const got = staticTransportAfterListenError(error, env)
  report(got === want, `判定:${label}`, `得到 ${got}`)
}

// ── 2. 一個請求的回應(伺服器與攔截共用)──
const root = mkdtempSync(join(tmpdir(), 'static-route-'))
writeFileSync(join(root, 'index.html'), '<!doctype html><title>t</title><p id="who">route-served</p><script src="/a.js"></script>')
writeFileSync(join(root, 'a.js'), 'document.body.dataset.js = "loaded"')
{
  const notFound = []
  const ok = respondA11yStaticRequest({ root, url: '/a.js?v=1', method: 'GET', notFound })
  report(ok.status === 200 && ok.headers['Content-Type'] === 'application/javascript' && String(ok.body).includes('loaded'), '回應:GET 有的檔 → 200 + 型別 + 內容')
  const head = respondA11yStaticRequest({ root, url: '/a.js', method: 'HEAD', notFound })
  report(head.status === 200 && head.body === null && head.headers['Content-Length'] === String(ok.body.length), '回應:HEAD → 200、沒有本文、長度照實')
  report(respondA11yStaticRequest({ root, url: '/a.js', method: 'POST', notFound }).status === 405, '回應:POST → 405')
  const escape = respondA11yStaticRequest({ root, url: '/../etc/passwd', method: 'GET', notFound })
  const missing = respondA11yStaticRequest({ root, url: '/missing.js?x=1', method: 'GET', notFound })
  report(escape.status === 404 && missing.status === 404 && notFound.includes('/../etc/passwd') && notFound.includes('/missing.js'), '回應:路徑逃逸與缺檔 → 404 並記進 notFound(不含 query)', JSON.stringify(notFound))
}

// ── 3. 瀏覽器端(合成建置;攔截版明確指定,與這台機器能不能開連接埠無關)──
report(registeredStaticOrigins().length === 0, '沒有登記時登記表是空的', registeredStaticOrigins().join(','))
// 沒有登記時接上 context 也一個攔截都不裝(攔截會關掉 HTTP 快取;CI 與平常本機行為不變):假 context 數 route 呼叫次數,
// 再登記一個 origin 看同一個假 context 裝上 1 個 —— 證明計數器量得到(只看登記表長度看不出「多裝了一個全接的攔截」)
{
  const fake = { calls: 0, closeFn: null, route() { this.calls += 1; return Promise.resolve() }, unroute() { return Promise.resolve() }, once(event, fn) { if (event === 'close') this.closeFn = fn } }
  await attachStaticRoutes(fake)
  report(fake.calls === 0, '沒有登記時接上 context:0 個攔截', `route 呼叫 ${fake.calls} 次`)
  const off = await registerStaticRoute('http://127.0.0.1:1', async (route) => route.abort())
  report(fake.calls === 1, '對照:登記一個 origin 後同一個假 context 裝上 1 個(計數器量得到)', `route 呼叫 ${fake.calls} 次`)
  await off()
  fake.closeFn?.()
}
const browser = await launchBrowserOrSkip({}, { label: 'test-static-route-registry' })
try {
  const page = await browser.newPage()
  const early = await startA11yStaticServer({ rootDirectory: root, transport: 'request-route' })
  report(early.transport === 'request-route' && /^http:\/\/127\.0\.0\.1:\d+$/.test(early.origin), `攔截版回傳同形狀 + transport(${early.origin})`)
  // 導覽失敗也落在這一格名下(不讓整支當掉、看不出哪一格)
  const nav = async (p, url) => p.goto(url, { timeout: 15_000 }).then(() => null, (e) => String(e?.message ?? e).split('\n')[0])
  const navError = await nav(page, `${early.origin}/`)
  const served = navError ? [navError] : await page.evaluate(() => [document.getElementById('who')?.textContent, document.body.dataset.js, isSecureContext])
  report(served[0] === 'route-served' && served[1] === 'loaded' && served[2] === true, 'launchBrowser 開的頁拿得到(含子資源;127.0.0.1 照樣是安全來源)', JSON.stringify(served))
  const status = navError ? navError : await page.evaluate(async (o) => (await fetch(`${o}/nope.css`)).status, early.origin)
  report(status === 404 && early.notFound.includes('/nope.css'), '攔截版缺檔 → 404 並記進 notFound', `${status} ${JSON.stringify(early.notFound)}`)

  // context 先開、origin 後登記:也要補接
  const late = await startA11yStaticServer({ rootDirectory: root, transport: 'request-route' })
  const lateError = await nav(page, `${late.origin}/`)
  report(!lateError && await page.locator('#who').textContent() === 'route-served', '之後才登記的 origin 也補接到已開的 context', lateError ?? '')

  // stop 之後拿不到
  await late.stop()
  const afterStop = await page.goto(`${late.origin}/`).then(async () => page.locator('#who').count().catch(() => 0), () => 0)
  report(afterStop === 0 && !registeredStaticOrigins().includes(late.origin), 'stop() 之後拿不到、登記撤銷')

  // 對照組:沒經 launchBrowser 的瀏覽器(另一個行程裡的瀏覽器一樣)拿不到 —— 證明檔是攔截給的,不是真的有東西在聽那個埠
  const raw = capBrowserClose(await chromium.launch({ headless: true, args: SANDBOX_ARGS }))
  try {
    const rawPage = await raw.newPage()
    const got = await rawPage.goto(`${early.origin}/`, { timeout: 15_000 }).then(async () => rawPage.locator('#who').count().catch(() => 0), () => 0)
    report(got === 0, '對照組:沒經 launchBrowser 的瀏覽器拿不到同一個 origin')
    await attachStaticRoutes(rawPage.context())
    const rawError = await nav(rawPage, `${early.origin}/`)
    report(!rawError && await rawPage.locator('#who').textContent() === 'route-served', '對照組接上 attachStaticRoutes 之後就拿得到(差別只在攔截)', rawError ?? '')
  } finally {
    await raw.close()
  }
  await early.stop()
  report(registeredStaticOrigins().length === 0, '全部 stop 之後登記清空', registeredStaticOrigins().join(','))
} finally {
  await browser.close()
}

if (fail) {
  console.log(`\n✗ test-static-route-registry:${fail} 格紅`)
  process.exit(1)
}
console.log('\n✓ test-static-route-registry:全部通過')
