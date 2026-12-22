import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

// 取景和三支檢查共用的啟動方式。找瀏覽器的規則和 audit:a11y 同一份（治理套件放進專案的 scripts/lib），
// 先用鎖定版，沒裝就用這台電腦的 Chrome 或 Edge。取景沿用的條件含瀏覽器版本，換瀏覽器會自動重取。
export async function launchBrowser(options = {}, { root = process.cwd(), environment = process.env } = {}) {
  const { chromium } = createRequire(resolve(root, 'package.json'))('playwright')
  const shared = resolve(root, 'scripts/lib/playwright-runtime.mjs')
  // 沒有治理檔的專案交給 Playwright 自己找。
  if (!existsSync(shared)) return chromium.launch(options)
  const { findSystemChromium, launchProvisionedChromium, resolveLaunchPlaywrightRuntime } = await import(
    pathToFileURL(shared).href
  )
  if (!resolveLaunchPlaywrightRuntime({ root, environment }).runtime) {
    const system = findSystemChromium({ environment })
    if (system) {
      console.error('沒有鎖定版瀏覽器，改用這台電腦的 ' + system.label)
      return chromium.launch({ ...options, executablePath: system.executablePath })
    }
  }
  return launchProvisionedChromium(chromium, options, { root, environment })
}
