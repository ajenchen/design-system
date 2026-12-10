#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: 對外散布的 Storybook 建置(storybook-static)裡只要有 axe-core(MPL-2.0)的檔,就照 MPL-2.0 附齊三樣
 *         (條文 https://www.mozilla.org/en-US/MPL/2.0/ 第 3.2(a) 條「告訴收到 Executable Form 的人怎麼取得原始碼」、第 3.4 條「不得移除授權聲明」):
 *         (a) 建置根目錄有 THIRD_PARTY_NOTICES.txt,它列的 axe-core 版本 = axe 原檔頭的版本(不多不少)、列出每一個 axe 檔、
 *             帶同版的原始碼網址,並逐字含已安裝 axe-core 自帶的 LICENSE(MPL-2.0 全文)與 LICENSE-3RD-PARTY.txt;
 *         (b) 每個 axe 檔第一行帶同一版的原始碼位置(GitHub `/tree/v<版本>` + npm `/package/axe-core/v/<版本>`);
 *         (c) axe 原檔頭(`/*! axe v<版本>` 起的版權 + MPL 聲明)還在。
 *         產生這些東西的是共用 preset 的建置外掛 packages/storybook-config/addons/third-party-notices/plugin.ts(BL-417);
 *         本閘只讀建置產物,不 import 外掛的程式 —— 量具與被量的東西分開,外掛寫錯也量得出來。
 *   紅: 有 axe 檔卻沒有聲明檔 / 聲明檔的版本與 axe 原檔頭不一致或漏列 axe 檔 / 聲明檔缺 MPL 全文或 LICENSE-3RD-PARTY.txt /
 *       axe 檔第一行沒有同版原始碼位置 / axe 程式在但原檔頭不見了 → 逐檔指名並 exit 1。
 *       拿掉外掛(sharedAddons 少了 third-party-notices preset)重建 = 沒有聲明檔、axe 檔沒有原始碼位置 → 必紅(BL-417 實測兩面對照)。
 *   綠: 每個 axe 檔都附齊上面三樣;建置裡沒有 axe(兩個偵測都 0 筆、也沒有聲明檔)也綠 —— 沒有散布就沒有義務。
 *       純靜態:只讀 storybook-static 底下的 .js / .mjs 與聲明檔,外加 node_modules 裡已安裝的 axe-core 授權檔,不開瀏覽器(約 1 秒)。
 *   缺前置(exit 2): 沒有 storybook-static → MISSING-BUILD;外掛原始碼比建置新 → STALE-BUILD(lib/launch-browser.mjs)。
 *   儀器失效(exit 2,印 INSTRUMENT-FAIL): axe 檔用兩個互相獨立的偵測認 —— 原檔頭 `/*! axe v<版本>`(註解)與程式裡的說明網址
 *       `dequeuniversity.com/rules/`(字串,壓縮後仍在)。有原檔頭卻沒有程式字串 = 偵測過時;建置裡 0 個 .js;有聲明檔的 axe 段落
 *       但兩個偵測都 0 筆;找不到已安裝的 axe-core,或它的版本 ≠ 建置裡的版本(建置過期 / 裝的不是同一份)—— 都不讀成通過。
 *   對照組(--selftest): 合成建置(axe 檔照真實建置的形狀:原檔頭不在第一行、前面有打包器輔助程式)逐條各紅一面 ——
 *       拿掉外掛的形狀、聲明檔版本不一致、漏 MPL 全文、漏 LICENSE-3RD-PARTY.txt、漏列 axe 檔、原始碼位置版本錯、原始碼位置不在第一行、
 *       原檔頭被刪;四種儀器失效(0 個 .js / 偵測過時 / 聲明檔有 axe 但 0 筆 / 建置版本 ≠ 已安裝)各自丟 InstrumentError;
 *       附齊與沒有 axe 兩種各自綠。「找不到已安裝的 axe-core」依 node_modules 位置而定,不在合成資料裡斷言。
 *   花費: 一次約 1 秒(讀建置裡的 JS 文字),接在 verify-static 既有的 build-storybook 之後,不另建。
 *       預期抓到的真問題:改共用 preset 的 addons、Storybook / addon-a11y 改了打包 axe 的方式、axe-core 換授權檔時 —— 一年數次的那種改動,
 *       沒有它就只能等下游的授權檢查擋下(BL-417 就是 workspace 擋下才發現)。
 *
 * 用法:node scripts/storybook-third-party-notices-invariant.mjs [--static=<dir>] [--selftest]
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { INSTRUMENT_FAIL_MARKER, requireFreshStorybookBuild } from './lib/launch-browser.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
/** 與 packages/storybook-config/addons/third-party-notices/plugin.ts 同名常數必須同值。 */
const THIRD_PARTY_NOTICES_FILE = 'THIRD_PARTY_NOTICES.txt'
const PLUGIN_SOURCES = ['packages/storybook-config/addons/third-party-notices', 'packages/storybook-config/addons-preset.ts']
const AXE_BANNER = /\/\*! axe v([0-9][^\s*]*)/
const AXE_CODE_MARKER = 'dequeuniversity.com/rules/'
export class InstrumentError extends Error {}

const normalize = (text) => text.replace(/\r\n/g, '\n')
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * 純函式:建置裡的 JS 檔 → 含 axe 的檔。
 * @param {{ path: string, text: string }[]} files path = 相對建置根目錄、以 `/` 分隔
 */
export function findAxeFiles(files) {
  if (files.length === 0) throw new InstrumentError('建置裡 0 個 .js / .mjs 檔(讀錯目錄或建置格式變了)')
  const out = []
  for (const { path, text } of files) {
    const banner = AXE_BANNER.exec(text)
    const hasCode = text.includes(AXE_CODE_MARKER)
    if (!banner && !hasCode) continue
    if (banner && !hasCode) throw new InstrumentError(`${path} 有 axe 原檔頭(v${banner[1]})卻沒有程式字串「${AXE_CODE_MARKER}」:偵測過時,先更新本閘的 AXE_CODE_MARKER`)
    const nl = text.indexOf('\n')
    out.push({ path, version: banner ? banner[1] : null, firstLine: nl < 0 ? text : text.slice(0, nl) })
  }
  return out
}

/**
 * 純函式:判定。
 * @param {{ path: string, version: string|null, firstLine: string }[]} axeFiles findAxeFiles 的結果
 * @param {string|null} notices 聲明檔全文(沒有 = null)
 * @param {(version: string) => { licenseText: string, thirdPartyText: string }} installedFor 已安裝 axe-core 的授權檔(版本對不上要丟 InstrumentError)
 * @returns {string[]} 紅的原因(空 = 綠)
 */
export function judge(axeFiles, notices, installedFor) {
  const problems = []
  const listed = notices == null ? [] : [...normalize(notices).matchAll(/^axe-core (\S+)$/gm)].map((m) => m[1])
  if (axeFiles.length === 0) {
    if (listed.length > 0) throw new InstrumentError(`${THIRD_PARTY_NOTICES_FILE} 列了 axe-core ${listed.join(', ')},兩個偵測卻都 0 筆:偵測失準,不讀成通過`)
    return problems
  }
  for (const file of axeFiles) {
    if (!file.version) {
      problems.push(`${file.path}:axe 程式在,原檔頭(版權 + MPL 聲明)卻不見了 —— MPL-2.0 第 3.4 條不得移除授權聲明(檢查壓縮器的 legal comments 設定)`)
      continue
    }
    const v = escape(file.version)
    const line = file.firstLine
    if (!(line.startsWith('/*!') && new RegExp(`https://github\\.com/[^\\s/]+/[^\\s/]+/tree/v${v}(?=\\s)`).test(line) && line.includes(`https://www.npmjs.com/package/axe-core/v/${file.version} `))) {
      problems.push(`${file.path}:第一行沒有 axe-core ${file.version} 的原始碼位置(GitHub /tree/v${file.version} 與 npm /package/axe-core/v/${file.version})—— MPL-2.0 第 3.2(a) 條。實得:${line.slice(0, 160)}`)
    }
  }
  if (notices == null) {
    problems.push(`建置根目錄沒有 ${THIRD_PARTY_NOTICES_FILE},但建置裡有 axe-core(${axeFiles.map((f) => f.path).join(', ')})—— 共用 preset 的 third-party-notices 外掛沒有載入?`)
    return problems
  }
  const text = normalize(notices)
  const built = [...new Set(axeFiles.map((f) => f.version).filter(Boolean))].sort()
  const listedSet = [...new Set(listed)].sort()
  if (built.join() !== listedSet.join()) {
    problems.push(`${THIRD_PARTY_NOTICES_FILE} 列的 axe-core 版本(${listedSet.join(', ') || '無'})≠ axe 原檔頭的版本(${built.join(', ')})`)
  }
  for (const file of axeFiles) if (!text.includes(file.path)) problems.push(`${THIRD_PARTY_NOTICES_FILE} 沒有列出 ${file.path}`)
  for (const version of built) {
    for (const url of [`/tree/v${version}\n`, `https://www.npmjs.com/package/axe-core/v/${version}\n`]) {
      if (!text.includes(url)) problems.push(`${THIRD_PARTY_NOTICES_FILE} 缺 axe-core ${version} 的原始碼網址(…${url.trim()})`)
    }
    const installed = installedFor(version)
    if (!text.includes(normalize(installed.licenseText))) problems.push(`${THIRD_PARTY_NOTICES_FILE} 沒有逐字含 axe-core ${version} 的 LICENSE(MPL-2.0 全文)`)
    if (!text.includes(normalize(installed.thirdPartyText))) problems.push(`${THIRD_PARTY_NOTICES_FILE} 沒有逐字含 axe-core ${version} 的 LICENSE-3RD-PARTY.txt`)
  }
  return problems
}

/** 已安裝、而且是 Storybook 打包時會用的那一份 axe-core:從 @storybook/addon-a11y 的位置解析(它 import axe-core)。 */
function installedAxe(root) {
  let dir
  try {
    const a11y = createRequire(join(root, 'package.json')).resolve('@storybook/addon-a11y/package.json')
    dir = dirname(createRequire(a11y).resolve('axe-core/package.json'))
  } catch (error) {
    throw new InstrumentError(`找不到已安裝的 axe-core(經 @storybook/addon-a11y 解析):${error.message}`)
  }
  const { version } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
  const read = (file) => {
    if (!existsSync(join(dir, file))) throw new InstrumentError(`已安裝的 axe-core ${version} 沒有 ${file}`)
    return readFileSync(join(dir, file), 'utf8')
  }
  return (want) => {
    if (want !== version) throw new InstrumentError(`建置裡的 axe-core 是 ${want},已安裝的是 ${version}(${dir}):建置過期或不是用這份 node_modules 建的`)
    return { licenseText: read('LICENSE'), thirdPartyText: read('LICENSE-3RD-PARTY.txt') }
  }
}

function listJs(staticDir) {
  const out = []
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name)
      if (entry.isDirectory()) walk(path)
      else if (/\.m?js$/.test(entry.name)) out.push({ path: relative(staticDir, path).split(sep).join('/'), text: readFileSync(path, 'utf8') })
    }
  }
  walk(staticDir)
  return out
}

function selftest() {
  const fails = []
  const expect = (cond, why) => { if (!cond) fails.push(why) }
  const LICENSE = 'Mozilla Public License, version 2.0\n\n1. Definitions\n…\n'
  const THIRD = '----\n                              MIT License\n  Applies to:\n  - colorjs.io\n----\n'
  const installed = (want) => {
    if (want !== '4.11.3') throw new InstrumentError(`已安裝 4.11.3,建置 ${want}`)
    return { licenseText: LICENSE, thirdPartyText: THIRD }
  }
  const SOURCE_LINE = '/*! axe-core 4.11.3 (MPL-2.0) Source Code Form: https://github.com/dequelabs/axe-core/tree/v4.11.3 https://www.npmjs.com/package/axe-core/v/4.11.3 */'
  // 真實建置的形狀(DS 0.1.0-beta.161 storybook-static/assets/axe-VUFp7MPo.js 開頭):原檔頭不在第一行,前面有打包器的輔助程式
  const AXE_BODY = 'import{M as QR}from"./iframe-CgPECfp-.js";var Si={exports:{}};/*! axe v4.11.3\n * Copyright (c) 2015 - 2026 Deque Systems, Inc.\n *\n * Your use of this Source Code Form is subject to the terms of the Mozilla Public\n */var tT=Si.exports;_.version="4.11.3";var u="https://dequeuniversity.com/rules/"+o;'
  const NOTICES = `THIRD-PARTY SOFTWARE NOTICES\n\n${'='.repeat(80)}\naxe-core 4.11.3\n${'='.repeat(80)}\nLicense: MPL-2.0\nFiles in this build: assets/axe-AAAA.js\nSource Code Form:\n  https://github.com/dequelabs/axe-core/tree/v4.11.3\n  https://www.npmjs.com/package/axe-core/v/4.11.3\n\n----- LICENSE -----\n${LICENSE}----- LICENSE-3RD-PARTY.txt -----\n${THIRD}`
  const other = { path: 'assets/iframe-CgPECfp-.js', text: 'import"./x.js";console.log("preview")' }
  const run = (files, notices) => judge(findAxeFiles(files), notices, installed)
  const instrument = (fn) => { try { fn(); return false } catch (e) { return e instanceof InstrumentError } }
  const withPlugin = [other, { path: 'assets/axe-AAAA.js', text: `${SOURCE_LINE}\n${AXE_BODY}` }]
  const withoutPlugin = [other, { path: 'assets/axe-BBBB.js', text: AXE_BODY }]

  expect(run(withPlugin, NOTICES).length === 0, '附齊(外掛的形狀)→ 綠')
  expect(run([other], null).length === 0, '建置裡沒有 axe、也沒有聲明檔 → 綠')
  const removed = run(withoutPlugin, null)
  expect(removed.some((p) => p.includes(THIRD_PARTY_NOTICES_FILE) && p.includes('assets/axe-BBBB.js')) && removed.some((p) => p.startsWith('assets/axe-BBBB.js:第一行')),
    `拿掉外掛的形狀(沒有聲明檔、axe 檔沒有原始碼位置)→ 兩條都紅並指名檔名,實得 ${JSON.stringify(removed)}`)
  const mismatch = run(withPlugin, NOTICES.replaceAll('4.11.3', '4.10.0'))
  expect(mismatch.some((p) => p.includes('4.10.0') && p.includes('≠')), `聲明檔版本 ≠ 原檔頭 → 紅,實得 ${JSON.stringify(mismatch)}`)
  const noThird = run(withPlugin, NOTICES.replace(THIRD, ''))
  expect(noThird.length === 1 && noThird[0].includes('LICENSE-3RD-PARTY.txt'), `聲明檔漏 LICENSE-3RD-PARTY.txt → 只紅那一條,實得 ${JSON.stringify(noThird)}`)
  const noMpl = run(withPlugin, NOTICES.replace(LICENSE, ''))
  expect(noMpl.length === 1 && noMpl[0].includes('MPL-2.0 全文'), `聲明檔漏 MPL 全文 → 只紅那一條,實得 ${JSON.stringify(noMpl)}`)
  const unlisted = run(withPlugin, NOTICES.replace('assets/axe-AAAA.js', 'assets/axe-ZZZZ.js'))
  expect(unlisted.length === 1 && unlisted[0].includes('沒有列出 assets/axe-AAAA.js'), `聲明檔沒列這個 axe 檔 → 紅,實得 ${JSON.stringify(unlisted)}`)
  const wrongLine = run([other, { path: 'assets/axe-AAAA.js', text: `${SOURCE_LINE.replaceAll('4.11.3', '4.10.0')}\n${AXE_BODY}` }], NOTICES)
  expect(wrongLine.length === 1 && wrongLine[0].startsWith('assets/axe-AAAA.js:第一行'), `第一行的原始碼位置版本錯 → 紅,實得 ${JSON.stringify(wrongLine)}`)
  const lineNotFirst = run([other, { path: 'assets/axe-AAAA.js', text: `var a=1;\n${SOURCE_LINE}\n${AXE_BODY}` }], NOTICES)
  expect(lineNotFirst.length === 1 && lineNotFirst[0].startsWith('assets/axe-AAAA.js:第一行'), `原始碼位置不在第一行 → 紅,實得 ${JSON.stringify(lineNotFirst)}`)
  const stripped = run([other, { path: 'assets/axe-AAAA.js', text: `${SOURCE_LINE}\n${AXE_BODY.replace(/\/\*! axe v[\s\S]*?\*\//, '')}` }], NOTICES)
  expect(stripped.some((p) => p.includes('原檔頭') && p.includes('3.4')), `axe 程式在、原檔頭被刪 → 紅,實得 ${JSON.stringify(stripped)}`)

  expect(instrument(() => findAxeFiles([])), '儀器失效:建置裡 0 個 .js')
  expect(instrument(() => findAxeFiles([{ path: 'assets/axe-AAAA.js', text: '/*! axe v4.11.3 */var x=1' }])), '儀器失效:有原檔頭卻沒有程式字串(偵測過時)')
  expect(instrument(() => run([other], NOTICES)), '儀器失效:聲明檔列了 axe,兩個偵測都 0 筆')
  expect(instrument(() => run([other, { path: 'assets/axe-AAAA.js', text: `${SOURCE_LINE.replaceAll('4.11.3', '4.12.1')}\n${AXE_BODY.replaceAll('4.11.3', '4.12.1')}` }], NOTICES.replaceAll('4.11.3', '4.12.1'))),
    '儀器失效:建置的 axe 版本 ≠ 已安裝的版本')
  return fails
}

function main() {
  const args = process.argv.slice(2)
  if (args.includes('--selftest')) {
    const fails = selftest()
    if (fails.length) { console.error(`✗ storybook-third-party-notices selftest:\n  ${fails.join('\n  ')}`); process.exit(1) }
    console.log('✓ storybook-third-party-notices selftest:拿掉外掛 / 版本不一致 / 漏 MPL 全文 / 漏 LICENSE-3RD-PARTY / 漏列檔 / 原始碼位置錯或不在第一行 / 原檔頭被刪各紅,附齊與沒有 axe 各綠,四種儀器失效不讀成通過')
    return
  }
  const staticDir = resolve(ROOT, args.find((a) => a.startsWith('--static='))?.slice('--static='.length) ?? 'storybook-static')
  requireFreshStorybookBuild(staticDir, PLUGIN_SOURCES)
  try {
    const axeFiles = findAxeFiles(listJs(staticDir))
    const noticesPath = join(staticDir, THIRD_PARTY_NOTICES_FILE)
    const notices = existsSync(noticesPath) ? readFileSync(noticesPath, 'utf8') : null
    const problems = judge(axeFiles, notices, axeFiles.length ? installedAxe(ROOT) : () => { throw new InstrumentError('不該被呼叫') })
    if (problems.length) {
      console.error(`✗ storybook-third-party-notices:建置裡的 axe-core(MPL-2.0)沒有照條文附齊聲明(${problems.length} 條):`)
      for (const p of problems) console.error(`  - ${p}`)
      console.error('修:確認共用 preset 的 sharedAddons 有 @qijenchen/storybook-config/addons/third-party-notices/preset,重跑 `npm run build-storybook`。')
      process.exit(1)
    }
    if (axeFiles.length === 0) console.log('✓ storybook-third-party-notices:建置裡沒有 axe-core(兩個偵測都 0 筆、也沒有聲明檔)—— 沒有散布就沒有義務')
    else console.log(`✓ storybook-third-party-notices:${axeFiles.map((f) => `${f.path}(axe-core ${f.version})`).join(', ')} 附齊原始碼位置、原檔頭與 ${THIRD_PARTY_NOTICES_FILE}`)
  } catch (e) {
    if (e instanceof InstrumentError) { console.error(`${INSTRUMENT_FAIL_MARKER} storybook-third-party-notices:${e.message}`); process.exit(2) }
    throw e
  }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
