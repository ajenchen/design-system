#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/references/engineering-check-rules.md#供應鏈與安裝 「裝完 Playwright 瀏覽器要讀回確認真的裝好;只有宣告封閉網路時,下載不到才不算失敗。」
// DS 這側 setup:all 的 Playwright 瀏覽器安裝入口(setup-authority-governance.mjs 呼叫;`npm run setup:playwright` 也走這裡)。
// 安裝、讀回與「宣告封閉網路時下載不到不讓 setup 失敗」的取捨只住 scripts/lib/playwright-runtime.mjs(provisionPlaywrightBrowsers,
// 消費端 scripts/setup-governance.mjs 呼叫同一支;BL-021)。本檔只補 DS 的預設值:鎖定 npm 的 TLS 旗標與這個 repo 的 registry 政策。

import { spawnSync } from 'node:child_process'
import { realpathSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readNpmRegistryPolicy } from '../../lib/npm-registry-mirror.mjs'
import {
  provisionPlaywrightBrowsers,
  resolveProvisionedPlaywrightRuntime,
  verifyPlaywrightBrowserReadback,
} from '../../lib/playwright-runtime.mjs'
import { verifiedNodeTrustArgs } from '../../lib/verified-exact-npm-runtime.mjs'

export { verifyPlaywrightBrowserReadback }

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')

/** @returns {{ status: 'ready', runtime: object } | { status: 'unavailable', runtime: null, notice: string, failure: string }} */
export function ensurePlaywrightBrowsers({
  root: requestedRoot = ROOT,
  args = [],
  environment = process.env,
  runner = spawnSync,
  resolver = resolveProvisionedPlaywrightRuntime,
  registryPolicy,
  aptSourcePartsDir,
} = {}) {
  if (args.some((arg) => arg !== '--with-deps') || new Set(args).size !== args.length) {
    throw new Error('Usage: node scripts/gates/static/ensure-playwright-browsers.mjs [--with-deps]')
  }
  const root = realpathSync(resolve(requestedRoot))
  return provisionPlaywrightBrowsers({
    root,
    withDeps: args.includes('--with-deps'),
    environment,
    runner,
    resolver,
    trustArgs: verifiedNodeTrustArgs(),
    registryPolicy: registryPolicy ?? readNpmRegistryPolicy(root),
    ...(aptSourcePartsDir ? { aptSourcePartsDir } : {}),
  })
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  try {
    const result = ensurePlaywrightBrowsers({ args: process.argv.slice(2) })
    if (result.status === 'ready') {
      const { runtime } = result
      console.log(`[setup:playwright] exact runtime ready: Playwright ${runtime.playwrightVersion}, Chromium ${runtime.browserVersion} (revision ${runtime.chromiumRevision})`)
    } else {
      console.error(result.notice)
    }
  } catch (error) {
    console.error(error.message)
    process.exit(error.message.startsWith('Usage:') ? 2 : 1)
  }
}
