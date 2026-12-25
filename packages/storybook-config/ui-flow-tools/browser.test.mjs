import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { launchBrowser } from './browser.mjs'

// 專案的替身：Playwright 只回報收到的參數，瀏覽器清單由 runtime 與 system 決定。
async function project(t, { runtime = null, system = null, shared = true }) {
  const root = await mkdtemp(join(tmpdir(), 'ui-flow-browser-'))
  t.after(() => rm(root, { force: true, recursive: true }))
  await mkdir(join(root, 'node_modules/playwright'), { recursive: true })
  await mkdir(join(root, 'scripts/lib'), { recursive: true })
  await writeFile(join(root, 'package.json'), '{}')
  await writeFile(join(root, 'node_modules/playwright/package.json'), '{"main":"index.js"}')
  await writeFile(join(root, 'node_modules/playwright/index.js'), 'exports.chromium = { launch: async (o) => o }')
  if (shared)
    await writeFile(
      join(root, 'scripts/lib/playwright-runtime.mjs'),
      `export const resolveLaunchPlaywrightRuntime = () => (${JSON.stringify({ runtime })})
export const findSystemChromium = () => (${JSON.stringify(system)})
export const launchProvisionedChromium = async (type, options) => {
  if (!${JSON.stringify(runtime)}) throw Error('請安裝鎖定版')
  return type.launch({ ...options, executablePath: 'locked' })
}`,
    )
  return (options) => launchBrowser(options, { root })
}
const system = { label: 'Google Chrome', executablePath: '/system/chrome' }

test('有鎖定版就用鎖定版', async (t) => {
  const launch = await project(t, { runtime: {}, system })
  assert.deepEqual(await launch({ args: ['a'] }), { args: ['a'], executablePath: 'locked' })
})

test('沒有鎖定版時改用電腦裝好的瀏覽器，參數不變', async (t) => {
  const launch = await project(t, { system })
  assert.deepEqual(await launch({ args: ['a'] }), { args: ['a'], executablePath: '/system/chrome' })
})

test('兩種都沒有時說明怎麼安裝，沒有治理檔的專案交給 Playwright', async (t) => {
  await assert.rejects((await project(t, {}))(), /請安裝鎖定版/)
  assert.deepEqual(await (await project(t, { shared: false }))({ args: [] }), { args: [] })
})
