// 取景、畫布和交接都只讀本機靜態站。頁面、子框和彈出視窗共用同一條網路規則。
export function storyUrl(input) {
  const url = new URL(input)
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) ||
    url.username ||
    url.password ||
    !url.searchParams.get('id') ||
    !url.pathname.endsWith('/iframe.html')
  )
    throw Error('請使用本機測試站的 iframe.html 與 story id')
  return url
}

// An upgraded or discarded thumbnail can still have a guarded fetch in
// flight after every DOM image is complete. Keep the route in force until
// those requests finish so closing the test tab cannot manufacture an error.
const reads = new WeakMap()
// 這一頁成功讀到的本機檔案，相對於靜態站根目錄。
const loaded = new WeakMap()
export const loadedFiles = (page) => [...(loaded.get(page) ?? [])]
/** 等這一頁正在讀的本機檔案都讀完。回傳有沒有等到東西。 */
export async function finishReads(page) {
  const pending = reads.get(page)
  const waited = Boolean(pending?.size)
  // A completing image can schedule another read before this batch drains.
  const deadline = performance.now() + 15000
  while (pending?.size) {
    if (performance.now() > deadline) throw Error('本機取景持續讀取資源，未能完成檢查')
    await Promise.all([...pending])
  }
  return waited
}

// 頁面載入前裝好攔截。即使原型自行吞掉讀取錯誤，量測結果仍要列出缺測。
// 攔截會讓瀏覽器停用快取，讀過的圖也要重抓。要量圖片換得順不順時帶 cached，只核對來源，不攔截。
export async function localPage(browser, input, { cached = false, ...options }, errors) {
  const { origin } = storyUrl(input)
  const page = await browser.newPage({ ...options, serviceWorkers: 'block' })
  const context = page.context()
  page.on('pageerror', (e) => errors.push(e.message))
  await context.routeWebSocket('**/*', (socket) => {
    errors.push('未預期的 WebSocket')
    return socket.close()
  })
  if (cached) {
    context.on('request', (req) => {
      const url = new URL(req.url())
      if (/^https?:$/.test(url.protocol) && url.origin !== origin) errors.push('未預期的資源 ' + url.origin)
    })
    context.on('response', (res) => {
      if (res.status() >= 400) errors.push('本機資源讀取失敗 ' + res.status() + ' ' + new URL(res.url()).pathname)
    })
    // ERR_ABORTED 是瀏覽器自己不讀了：換成更清楚的圖，或分頁正在關。連不上、斷線會是別的錯誤。
    context.on('requestfailed', (req) => {
      const reason = req.failure()?.errorText
      if (!page.isClosed() && reason !== 'net::ERR_ABORTED')
        errors.push('無法讀取本機資源 ' + new URL(req.url()).pathname + '，' + reason)
    })
    return page
  }
  const pending = new Set()
  reads.set(page, pending)
  const files = new Set()
  loaded.set(page, files)
  const base = new URL('.', storyUrl(input)).pathname
  // Playwright 沒有替這種錯誤取名，name 只寫 Error，要看訊息才認得。
  // 關到一半時，它會先丟掉已經讀到的內容，再通知分頁關了，那時的訊息是 response has been disposed。
  // 我們自己要等交出去之後才釋放，所以交出去時遇到這句，一定是分頁正在關。
  const closing = (error) =>
    page.isClosed() || /context or browser has been closed|response has been disposed/.test(error?.message)
  await context.route('**/*', async (route) => {
    const task = serve(route)
    pending.add(task)
    try {
      await task
    } finally {
      pending.delete(task)
    }
  })
  async function serve(route) {
    const req = route.request()
    const url = new URL(req.url())
    if (url.origin !== origin || url.username || url.password || !['GET', 'HEAD'].includes(req.method())) {
      errors.push('未預期的資源或寫入 ' + url.origin)
      return route.abort()
    }
    // route.continue() 可能直接跟隨轉址，不再逐跳回到攔截器。靜態資源必須直接取得。
    let response
    try {
      // 伺服器會收掉閒置的連線。工具剛好重用那一條時會收到 ECONNRESET，換一條重送就好。
      // 只有這種錯誤會重送。404、逾時和連不上照樣失敗。
      response = await route.fetch({ maxRedirects: 0, maxRetries: 3, timeout: 15000 })
      // 瀏覽器帶著條件重新確認快取時，304 代表原本那份仍可用。
      const fresh = () =>
        response.status() === 304 && /if-(none-match|modified-since)/i.test(Object.keys(req.headers()).join())
      if (!response.ok() && !fresh()) {
        errors.push('本機資源讀取失敗 ' + response.status() + ' ' + url.pathname)
        return await route.abort()
      }
      await route.fulfill({ response })
      files.add(decodeURIComponent(url.pathname.slice(base.length)))
    } catch (error) {
      // 頁面關閉時還在路上的請求沒有人要用，不算讀取失敗。
      if (closing(error)) return
      errors.push('無法讀取本機資源 ' + url.pathname + '，' + String(error?.message).split('\n')[0].slice(0, 160))
      await route.abort().catch(() => {})
    } finally {
      try {
        await response?.dispose()
      } catch (error) {
        // A late preload can finish as Playwright closes the page and
        // disposes the entire request context, including this response.
        // The protocol can report a closed context before the page's close
        // event arrives. Cleanup must not mask the original rendering error.
        if (!closing(error)) errors.push('本機資源釋放失敗 ' + url.pathname)
      }
    }
  }
  return page
}

// A failed render has no ready marker. Report the actual Storybook message
// immediately instead of waiting for each state and printing a stack tail.
export async function waitForStory(page, selector, timeout) {
  const failed = 'body.sb-show-errordisplay #error-message'
  const result = page.locator(selector + ', ' + failed)
  await result.waitFor({ state: 'visible', timeout })
  const error = await page.evaluate((selector) => document.querySelector(selector)?.textContent, failed)
  if (error) throw Error('Storybook 無法顯示畫面，' + error.trim().slice(0, 240))
  return page.locator(selector)
}

// 等畫布停下來，取代固定毫秒。連續 15 格沒有節點變動、捲動或進行中的有限動畫才算停。
// 捲動停下 70 毫秒後才更新選取的任務，15 格至少 250 毫秒，機器慢時格子也跟著變慢，所以不會提早量。
export async function settle(page, timeout = 15000) {
  const quiet = await page.evaluate(
    ({ frames, timeout }) =>
      new Promise((resolve) => {
        const started = performance.now()
        let still = 0
        const reset = () => (still = 0)
        const seen = new MutationObserver(reset)
        seen.observe(document, { subtree: true, childList: true, attributes: true, characterData: true })
        document.addEventListener('scroll', reset, true)
        const done = (ok) => {
          seen.disconnect()
          document.removeEventListener('scroll', reset, true)
          resolve(ok)
        }
        const next = () => {
          const moving = document
            .getAnimations()
            .some((a) => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime))
          if (moving) still = 0
          if (++still > frames) return done(true)
          if (performance.now() - started > timeout) return done(false)
          requestAnimationFrame(next)
        }
        requestAnimationFrame(next)
      }),
    { frames: 15, timeout },
  )
  if (!quiet) throw Error('畫布一直在變，等不到停下來')
}
