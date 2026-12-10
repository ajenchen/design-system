#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/references/third-party-licenses.md#規則 「打包了哪個第三方套件的程式,就要隨產物附上那個套件的授權聲明」 sha:7b037fa7005c
/**
 * @gate-contract
 *   保證: 對外散布的 Storybook 建置(storybook-static)打包進去的每一個第三方套件,THIRD_PARTY_NOTICES.txt 都有它的一節:
 *         名稱、版本、授權(= 已安裝套件 package.json 的 license)、在建置裡的檔,以及已安裝套件根目錄的授權檔
 *         (LICENSE / LICENCE / COPYING…)與 NOTICE 檔逐字全文;套件沒附授權檔的,那一節照實寫「none shipped」並由本閘指名列出。
 *         「打包了哪些套件」由本閘自己認:讀外掛寫在 node_modules/.cache/qijenchen-third-party-notices/ 的原始模組清單
 *         (每個預覽輸出檔真的有程式進到產物的模組 + 管理介面的 manager 入口),用本檔自己的規則對到套件、自己讀已安裝的授權檔 ——
 *         外掛認錯、漏列、抄錯授權檔,量得出來。管理介面(sb-manager/)另外要求 storybook 本體那一節。
 *         axe-core(MPL-2.0)另照條文(https://www.mozilla.org/en-US/MPL/2.0/ 第 3.2(a)、3.4 條):axe 檔第一行帶同版原始碼位置
 *         (GitHub `/tree/v<版本>` + npm `/package/axe-core/v/<版本>`)、axe 原檔頭還在、聲明檔的 axe 版本 = 原檔頭版本、帶原始碼網址。
 *         規則正本 packages/design-system/ds-canonical/references/third-party-licenses.md;產生這些東西的是共用 preset 的外掛
 *         packages/storybook-config/addons/third-party-notices/plugin.ts(BL-417);本閘不 import 外掛的程式。
 *   紅: 打包進去的套件在聲明檔沒有那一節 / 那一節的授權、授權檔或 NOTICE 全文對不上已安裝的套件 / 漏列它所在的建置檔 /
 *       聲明檔列了沒打包的套件 / 模組認不出主人(虛擬模組、專案外的路徑)/ 有 sb-manager 卻沒有 storybook 那一節 /
 *       沒有聲明檔 / axe 的四項(原始碼位置、原檔頭、版本、網址)任一不符 → 逐項指名並 exit 1。
 *       兩面對照(實測):拿掉外掛重建 → 沒有聲明檔必紅;聲明檔拿掉一個套件那一節 → 指名那個套件紅,還原 → 綠。
 *   綠: 每個打包進去的第三方套件都有完整的一節,axe 附齊;建置裡完全沒有第三方模組也沒有聲明檔也綠(沒有散布就沒有義務)。
 *       純靜態:讀 storybook-static 的 .js 與聲明檔、外掛的模組清單、node_modules 裡已安裝套件的 package.json 與授權檔,不開瀏覽器。
 *   缺前置(exit 2): 沒有 storybook-static → MISSING-BUILD;外掛原始碼比建置新 → STALE-BUILD(lib/launch-browser.mjs)。
 *   儀器失效(exit 2,印 INSTRUMENT-FAIL): 有聲明檔,卻找不到「輸出檔清單 = 這份建置的預覽輸出檔」的模組清單(清單過期 / 在別處建的);
 *       建置裡 0 個 .js;axe 兩個偵測(原檔頭 `/*! axe v`、程式字串 `dequeuniversity.com/rules/`)一個有一個沒有;
 *       聲明檔有 axe 那一節但兩個偵測都 0 筆;已安裝的 axe-core 版本 ≠ 建置裡的版本;清單指到的套件資料夾讀不到 package.json —— 都不讀成通過。
 *   對照組(--selftest): 合成建置與假的已安裝套件逐條各紅一面 —— 漏一節、授權檔全文被改、NOTICE 沒附、謊稱沒附授權檔、授權欄不符、
 *       漏列建置檔、多列沒打包的套件、認不出主人的虛擬模組、有 sb-manager 卻沒有 storybook;axe 八面(拿掉外掛、版本不一致、漏 MPL 全文、
 *       漏 LICENSE-3RD-PARTY.txt、漏列 axe 檔、原始碼位置版本錯 / 不在第一行、原檔頭被刪);儀器失效各自丟 InstrumentError;附齊與沒有第三方各自綠。
 *   花費: 一次約 2 秒(讀建置 JS 與約 120 個套件的授權檔),接在 verify-static 既有的 build-storybook 之後,不另建。
 *       預期抓到的真問題:改共用 preset 的 addons、升級或新增會被打包的相依、Storybook / Vite 改了打包或注入程式的方式 ——
 *       每次升級相依都可能發生;沒有它,公開站會在沒人發現的情況下散布缺聲明的第三方程式(BL-417 前就是這樣)。
 *
 * 用法:node scripts/storybook-third-party-notices-invariant.mjs [--static=<dir>] [--selftest]
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { INSTRUMENT_FAIL_MARKER, requireFreshStorybookBuild } from './lib/launch-browser.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
/** 與 packages/storybook-config/addons/third-party-notices/plugin.ts 同名常數必須同值。 */
const THIRD_PARTY_NOTICES_FILE = 'THIRD_PARTY_NOTICES.txt'
const INVENTORY_DIR = 'node_modules/.cache/qijenchen-third-party-notices'
const MANAGER_FILES = 'Storybook manager UI (sb-manager/, sb-addons/)'
const PLUGIN_SOURCES = ['packages/storybook-config/addons/third-party-notices', 'packages/storybook-config/addons-preset.ts']
/** 管理介面的檔(Storybook 另外建、不經 Vite;由 storybook 本體與各外掛的 manager 入口出)。 */
const MANAGER_DIRS = /^sb-(?:manager|addons)\//
const AXE_BANNER = /\/\*! axe v([0-9][^\s*]*)/
const AXE_CODE_MARKER = 'dequeuniversity.com/rules/'
/** 授權檔 / NOTICE 檔:套件根目錄的檔名(本閘自己的認法,不讀外掛的)。 */
const LICENSE_NAME = /^(?:licen[cs]e|copying)(?:[.\-_].*)?$/i
const NOTICE_NAME = /^notice(?:[.\-_].*)?$/i
/** 沒有實體路徑的注入程式 → 出那段程式的套件。 */
const VIRTUAL_OWNERS = [
  [/^vite\//, 'vite'],
  [/^commonjsHelpers\.js$/, 'vite'],
  [/^virtual:\/@storybook\/builder-vite\//, '@storybook/builder-vite'],
]
export class InstrumentError extends Error {}

const normalize = (text) => text.replace(/\r\n/g, '\n')
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// ───────────────────────── axe-core(MPL-2.0)─────────────────────────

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
 * 純函式:axe 的判定。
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

// ───────────────────────── 全部第三方套件 ─────────────────────────

/**
 * 純函式:模組清單裡的一個 id → 主人。
 * id 是外掛記下的形狀:實體路徑已換成相對專案根目錄(可能帶 `\0` 前綴、`?…` 後綴),沒有實體路徑的注入程式保持原樣。
 * @returns {{ kind: 'package', dir: string } | { kind: 'owner', name: string } | { kind: 'first-party' } | { kind: 'unattributed', id: string }}
 */
export function classifyModule(id) {
  const virtual = id.startsWith('\0')
  const path = id.replace(/^\0+/, '').replace(/[?#].*$/, '')
  const nm = /^(.*(?:^|\/)node_modules\/(?:@[^/]+\/)?[^/]+)(?:\/|$)/.exec(path)
  if (nm) return { kind: 'package', dir: nm[1] }
  const owner = VIRTUAL_OWNERS.find(([re]) => re.test(path))?.[1]
  if (owner) return { kind: 'owner', name: owner }
  if (virtual || path.startsWith('../') || path.startsWith('/') || /^[A-Za-z]:/.test(path)) return { kind: 'unattributed', id: path }
  return { kind: 'first-party' }
}

/**
 * 純函式:聲明檔 → 每一節(key = `名稱 版本`)。
 * @returns {Map<string, { license: string|null, files: string, licenseFiles: string|null, body: string }>}
 */
export function parseNotices(text) {
  const out = new Map()
  const RULE = '='.repeat(80)
  const blocks = normalize(text).split(`\n${RULE}\n`)
  for (let i = 1; i + 1 < blocks.length; i += 2) {
    const key = blocks[i].trim()
    const body = blocks[i + 1]
    out.set(key, {
      license: /^License: (.*)$/m.exec(body)?.[1] ?? null,
      files: /^Files in this build: (.*)$/m.exec(body)?.[1] ?? '',
      licenseFiles: /^License files: (.*)$/m.exec(body)?.[1] ?? null,
      body,
    })
  }
  return out
}

/**
 * 純函式:全部第三方套件的判定。
 * @param {{ chunks: Record<string, string[]>, managerEntries: string[] }} inventory 外掛記下的原始模組清單
 * @param {string|null} notices 聲明檔全文
 * @param {{ hasManager: boolean, coreDir: string|null }} build 建置裡有沒有 sb-manager/、storybook 本體裝在哪(相對專案根目錄)
 * @param {(dir: string) => { name: string, version: string, license: string, licenseFiles: {file: string, text: string}[], noticeFiles: {file: string, text: string}[] }} installed
 *        讀已安裝套件(dir 相對專案根目錄);讀不到要丟 InstrumentError
 * @param {(name: string) => string|null} resolveOwner 注入程式的主人裝在哪(相對專案根目錄)
 * @returns {{ problems: string[], expected: Map<string, { files: Set<string>, info: object }>, noLicenseFile: string[] }}
 */
export function judgePackages(inventory, notices, build, installed, resolveOwner) {
  const problems = []
  const byDir = new Map()
  const add = (dir, file) => { const set = byDir.get(dir) ?? new Set(); set.add(file); byDir.set(dir, set) }
  const unattributed = new Set()
  const place = (id, file) => {
    const owner = classifyModule(id)
    if (owner.kind === 'package') add(owner.dir, file)
    else if (owner.kind === 'owner') {
      const dir = resolveOwner(owner.name)
      if (!dir) throw new InstrumentError(`${id} 是 ${owner.name} 的程式,本閘卻解析不到已安裝的 ${owner.name}`)
      add(dir, file)
    } else if (owner.kind === 'unattributed') unattributed.add(`${owner.id}(${file})`)
  }
  for (const [file, ids] of Object.entries(inventory.chunks)) for (const id of ids) place(id, file)
  for (const entry of inventory.managerEntries) place(entry, MANAGER_FILES)
  if (build.hasManager) {
    if (!build.coreDir) throw new InstrumentError('建置有 sb-manager/,本閘卻解析不到已安裝的 storybook')
    add(build.coreDir, MANAGER_FILES)
  }
  for (const u of [...unattributed].sort()) problems.push(`模組認不出主人:${u} —— 是第三方的程式就在外掛與本閘的 VIRTUAL_OWNERS 補上主人,是自己的程式就確認它在專案裡`)

  const expected = new Map()
  for (const [dir, files] of byDir) {
    const info = installed(dir)
    const key = `${info.name} ${info.version}`
    const entry = expected.get(key) ?? { files: new Set(), info }
    for (const f of files) entry.files.add(f)
    expected.set(key, entry)
  }
  if (expected.size === 0 && notices == null) return { problems, expected, noLicenseFile: [] }
  if (notices == null) {
    problems.push(`建置根目錄沒有 ${THIRD_PARTY_NOTICES_FILE},但建置打包了 ${expected.size} 個第三方套件 —— 共用 preset 的 third-party-notices 外掛沒有載入?`)
    return { problems, expected, noLicenseFile: [] }
  }
  const sections = parseNotices(notices)
  const noLicenseFile = []
  for (const [key, { files, info }] of [...expected].sort(([a], [b]) => a.localeCompare(b))) {
    const section = sections.get(key)
    if (!section) { problems.push(`${key}:打包進去了(${[...files].sort().slice(0, 3).join(', ')}${files.size > 3 ? ' …' : ''}),${THIRD_PARTY_NOTICES_FILE} 卻沒有這一節`); continue }
    if (section.license !== info.license) problems.push(`${key}:聲明檔寫授權「${section.license}」,已安裝套件的 package.json 是「${info.license}」`)
    // MANAGER_FILES 本身含「, 」,先整段認出來再切
    const listedFiles = new Set(section.files.replace(MANAGER_FILES, '').split(', ').filter(Boolean))
    if (section.files.includes(MANAGER_FILES)) listedFiles.add(MANAGER_FILES)
    for (const f of files) if (!listedFiles.has(f)) problems.push(`${key}:沒有列出它所在的建置檔 ${f}`)
    if (info.licenseFiles.length === 0) {
      noLicenseFile.push(key)
      if (!/^none shipped/.test(section.licenseFiles ?? '')) problems.push(`${key}:已安裝的套件沒有授權檔,聲明檔卻沒有照實寫「none shipped」`)
    } else if (/^none shipped/.test(section.licenseFiles ?? '')) {
      problems.push(`${key}:聲明檔說沒有授權檔,已安裝的套件卻有 ${info.licenseFiles.map((f) => f.file).join(', ')}`)
    }
    for (const { file, text } of [...info.licenseFiles, ...info.noticeFiles]) {
      const header = `----- ${key}: ${file} -----\n`
      const at = section.body.indexOf(header)
      if (at < 0 || !section.body.slice(at + header.length).startsWith(normalize(text))) problems.push(`${key}:沒有逐字附上它的 ${file}`)
    }
  }
  for (const key of sections.keys()) if (!expected.has(key)) problems.push(`${key}:聲明檔列了,建置卻沒有打包它(聲明檔過期,或外掛把不散布的套件算進來)`)
  return { problems, expected, noLicenseFile }
}

// ───────────────────────── 讀檔(非純函式)─────────────────────────

const licenseOf = (pkg) => {
  if (typeof pkg.license === 'string') return pkg.license
  if (pkg.license && typeof pkg.license.type === 'string') return pkg.license.type
  if (Array.isArray(pkg.licenses)) return pkg.licenses.map((l) => (typeof l === 'string' ? l : l.type ?? '?')).join(' OR ')
  return 'UNKNOWN (package.json has no license field)'
}

function installedPackage(root) {
  const cache = new Map()
  return (dir) => {
    if (cache.has(dir)) return cache.get(dir)
    const abs = resolve(root, dir)
    const pkgPath = join(abs, 'package.json')
    if (!existsSync(pkgPath)) throw new InstrumentError(`模組清單指到 ${dir},那裡卻沒有 package.json(清單過期或 node_modules 換過)`)
    const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'))
    const files = (re) => readdirSync(abs).filter((f) => re.test(f) && statSync(join(abs, f)).isFile()).sort().map((file) => ({ file, text: readFileSync(join(abs, file), 'utf8') }))
    const info = { name: pkg.name, version: pkg.version, license: licenseOf(pkg), licenseFiles: files(LICENSE_NAME), noticeFiles: files(NOTICE_NAME) }
    cache.set(dir, info)
    return info
  }
}

function resolveFrom(root) {
  const req = createRequire(join(root, 'package.json'))
  const bases = ['storybook', '@storybook/react-vite'].map((b) => { try { return req.resolve(`${b}/package.json`) } catch { return null } }).filter(Boolean)
  return (name) => {
    for (const from of [join(root, 'package.json'), ...bases]) {
      try { return relative(root, dirname(createRequire(from).resolve(`${name}/package.json`))).split(sep).join('/') } catch { /* 下一個位置 */ }
    }
    return null
  }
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

/**
 * 純函式:找「預覽輸出檔清單 = 這份建置的預覽輸出檔」的那一份模組清單(輸出檔名帶內容雜湊,對得上就是同一次建置)。
 * @param {{ name: string, data: { chunks: Record<string, string[]> } }[]} candidates
 * @param {string[]} previewFiles 建置裡不在 sb-manager/ / sb-addons/ 的 .js
 */
export function pickInventory(candidates, previewFiles) {
  const want = [...previewFiles].sort().join('\n')
  return candidates.find(({ data }) => Object.keys(data.chunks ?? {}).sort().join('\n') === want) ?? null
}

// ───────────────────────── 對照組 ─────────────────────────

function selftest() {
  const fails = []
  const expect = (cond, why) => { if (!cond) fails.push(why) }
  const instrument = (fn) => { try { fn(); return false } catch (e) { return e instanceof InstrumentError } }

  // axe 八面 + 綠 + 四種儀器失效(真實建置的形狀:原檔頭不在第一行,前面有打包器的輔助程式)
  const LICENSE = 'Mozilla Public License, version 2.0\n\n1. Definitions\n…\n'
  const THIRD = '----\n                              MIT License\n  Applies to:\n  - colorjs.io\n----\n'
  const installed = (want) => {
    if (want !== '4.11.3') throw new InstrumentError(`已安裝 4.11.3,建置 ${want}`)
    return { licenseText: LICENSE, thirdPartyText: THIRD }
  }
  const SOURCE_LINE = '/*! axe-core 4.11.3 (MPL-2.0) Source Code Form: https://github.com/dequelabs/axe-core/tree/v4.11.3 https://www.npmjs.com/package/axe-core/v/4.11.3 */'
  const AXE_BODY = 'import{M as QR}from"./iframe-CgPECfp-.js";var Si={exports:{}};/*! axe v4.11.3\n * Copyright (c) 2015 - 2026 Deque Systems, Inc.\n *\n * Your use of this Source Code Form is subject to the terms of the Mozilla Public\n */var tT=Si.exports;_.version="4.11.3";var u="https://dequeuniversity.com/rules/"+o;'
  const R = '='.repeat(80)
  const AXE_NOTICES = `THIRD-PARTY SOFTWARE NOTICES\n\n${R}\naxe-core 4.11.3\n${R}\nLicense: MPL-2.0\nFiles in this build: assets/axe-AAAA.js\nSource Code Form:\n  https://github.com/dequelabs/axe-core/tree/v4.11.3\n  https://www.npmjs.com/package/axe-core/v/4.11.3\n\n----- axe-core 4.11.3: LICENSE -----\n${LICENSE}----- axe-core 4.11.3: LICENSE-3RD-PARTY.txt -----\n${THIRD}`
  const other = { path: 'assets/iframe-CgPECfp-.js', text: 'import"./x.js";console.log("preview")' }
  const run = (files, notices) => judge(findAxeFiles(files), notices, installed)
  const withPlugin = [other, { path: 'assets/axe-AAAA.js', text: `${SOURCE_LINE}\n${AXE_BODY}` }]
  const withoutPlugin = [other, { path: 'assets/axe-BBBB.js', text: AXE_BODY }]
  expect(run(withPlugin, AXE_NOTICES).length === 0, 'axe 附齊(外掛的形狀)→ 綠')
  expect(run([other], null).length === 0, '建置裡沒有 axe、也沒有聲明檔 → axe 判定綠')
  const removed = run(withoutPlugin, null)
  expect(removed.some((p) => p.includes(THIRD_PARTY_NOTICES_FILE) && p.includes('assets/axe-BBBB.js')) && removed.some((p) => p.startsWith('assets/axe-BBBB.js:第一行')),
    `拿掉外掛的形狀(沒有聲明檔、axe 檔沒有原始碼位置)→ 兩條都紅並指名檔名,實得 ${JSON.stringify(removed)}`)
  const mismatch = run(withPlugin, AXE_NOTICES.replaceAll('4.11.3', '4.10.0'))
  expect(mismatch.some((p) => p.includes('4.10.0') && p.includes('≠')), `聲明檔版本 ≠ 原檔頭 → 紅,實得 ${JSON.stringify(mismatch)}`)
  const noThird = run(withPlugin, AXE_NOTICES.replace(THIRD, ''))
  expect(noThird.length === 1 && noThird[0].includes('LICENSE-3RD-PARTY.txt'), `聲明檔漏 LICENSE-3RD-PARTY.txt → 只紅那一條,實得 ${JSON.stringify(noThird)}`)
  const noMpl = run(withPlugin, AXE_NOTICES.replace(LICENSE, ''))
  expect(noMpl.length === 1 && noMpl[0].includes('MPL-2.0 全文'), `聲明檔漏 MPL 全文 → 只紅那一條,實得 ${JSON.stringify(noMpl)}`)
  const unlisted = run(withPlugin, AXE_NOTICES.replace('assets/axe-AAAA.js', 'assets/axe-ZZZZ.js'))
  expect(unlisted.length === 1 && unlisted[0].includes('沒有列出 assets/axe-AAAA.js'), `聲明檔沒列這個 axe 檔 → 紅,實得 ${JSON.stringify(unlisted)}`)
  const wrongLine = run([other, { path: 'assets/axe-AAAA.js', text: `${SOURCE_LINE.replaceAll('4.11.3', '4.10.0')}\n${AXE_BODY}` }], AXE_NOTICES)
  expect(wrongLine.length === 1 && wrongLine[0].startsWith('assets/axe-AAAA.js:第一行'), `第一行的原始碼位置版本錯 → 紅,實得 ${JSON.stringify(wrongLine)}`)
  const lineNotFirst = run([other, { path: 'assets/axe-AAAA.js', text: `var a=1;\n${SOURCE_LINE}\n${AXE_BODY}` }], AXE_NOTICES)
  expect(lineNotFirst.length === 1 && lineNotFirst[0].startsWith('assets/axe-AAAA.js:第一行'), `原始碼位置不在第一行 → 紅,實得 ${JSON.stringify(lineNotFirst)}`)
  const stripped = run([other, { path: 'assets/axe-AAAA.js', text: `${SOURCE_LINE}\n${AXE_BODY.replace(/\/\*! axe v[\s\S]*?\*\//, '')}` }], AXE_NOTICES)
  expect(stripped.some((p) => p.includes('原檔頭') && p.includes('3.4')), `axe 程式在、原檔頭被刪 → 紅,實得 ${JSON.stringify(stripped)}`)
  expect(instrument(() => findAxeFiles([])), '儀器失效:建置裡 0 個 .js')
  expect(instrument(() => findAxeFiles([{ path: 'assets/axe-AAAA.js', text: '/*! axe v4.11.3 */var x=1' }])), '儀器失效:有 axe 原檔頭卻沒有程式字串(偵測過時)')
  expect(instrument(() => run([other], AXE_NOTICES)), '儀器失效:聲明檔列了 axe,兩個偵測都 0 筆')
  expect(instrument(() => run([other, { path: 'assets/axe-AAAA.js', text: `${SOURCE_LINE.replaceAll('4.11.3', '4.12.1')}\n${AXE_BODY.replaceAll('4.11.3', '4.12.1')}` }], AXE_NOTICES.replaceAll('4.11.3', '4.12.1'))),
    '儀器失效:建置的 axe 版本 ≠ 已安裝的版本')

  // 全部第三方套件(假的已安裝套件:react 有 LICENSE、cva 是 Apache-2.0 帶 NOTICE、embla 沒附授权檔、vite / storybook 是注入與管理介面的主人)
  const MIT = 'MIT License\n\nCopyright (c) Meta Platforms, Inc. and affiliates.\n'
  const APACHE = 'Apache License\nVersion 2.0, January 2004\n'
  const NOTICE = 'Copyright 2022 Joe Bell\n'
  const VITE = '# Vite core license\nMIT\n'
  const SB = 'MIT\n'
  const PKGS = {
    'node_modules/react': { name: 'react', version: '19.1.0', license: 'MIT', licenseFiles: [{ file: 'LICENSE', text: MIT }], noticeFiles: [] },
    'node_modules/class-variance-authority': { name: 'class-variance-authority', version: '0.7.1', license: 'Apache-2.0', licenseFiles: [{ file: 'LICENSE', text: APACHE }], noticeFiles: [{ file: 'NOTICE', text: NOTICE }] },
    'node_modules/embla-carousel': { name: 'embla-carousel', version: '8.6.0', license: 'MIT', licenseFiles: [], noticeFiles: [] },
    'node_modules/vite': { name: 'vite', version: '6.4.5', license: 'MIT', licenseFiles: [{ file: 'LICENSE.md', text: VITE }], noticeFiles: [] },
    'node_modules/storybook': { name: 'storybook', version: '10.6.9', license: 'MIT', licenseFiles: [{ file: 'LICENSE', text: SB }], noticeFiles: [] },
  }
  const pkgInstalled = (dir) => { const info = PKGS[dir]; if (!info) throw new InstrumentError(`沒有 ${dir}`); return info }
  const owner = (name) => (name === 'vite' ? 'node_modules/vite' : null)
  const INV = {
    chunks: {
      'assets/iframe-AAAA.js': ['src/main.tsx', 'node_modules/react/index.js', '\0node_modules/react/cjs/react.production.js?commonjs-exports', '\0vite/preload-helper.js'],
      'assets/Carousel-BBBB.js': ['node_modules/embla-carousel/esm/index.js', 'node_modules/class-variance-authority/dist/index.mjs'],
    },
    managerEntries: ['packages/storybook-config/dist/addons/ds-devmode/manager.js'],
  }
  const section = (info, files, extra = '') => [
    R, `${info.name} ${info.version}`, R, `License: ${info.license}`, `Files in this build: ${files.join(', ')}`,
    info.licenseFiles.length ? `License files: ${info.licenseFiles.map((f) => f.file).join(', ')}` : 'License files: none shipped in the installed package', extra, '',
    ...[...info.licenseFiles, ...info.noticeFiles].flatMap(({ file, text }) => [`----- ${info.name} ${info.version}: ${file} -----`, text]),
  ].join('\n')
  const P = PKGS
  const NOTICES = ['THIRD-PARTY SOFTWARE NOTICES', '',
    section(P['node_modules/class-variance-authority'], ['assets/Carousel-BBBB.js']),
    section(P['node_modules/embla-carousel'], ['assets/Carousel-BBBB.js']),
    section(P['node_modules/react'], ['assets/iframe-AAAA.js']),
    section(P['node_modules/storybook'], [MANAGER_FILES]),
    section(P['node_modules/vite'], ['assets/iframe-AAAA.js']),
  ].join('\n')
  const BUILD = { hasManager: true, coreDir: 'node_modules/storybook' }
  const pk = (inv, notices, build = BUILD) => judgePackages(inv, notices, build, pkgInstalled, owner)
  const green = pk(INV, NOTICES)
  expect(green.problems.length === 0 && green.expected.size === 5 && green.noLicenseFile.join() === 'embla-carousel 8.6.0',
    `全部附齊 → 綠、5 個套件、指名沒附授權檔的 embla-carousel,實得 ${JSON.stringify({ p: green.problems, n: green.expected.size, no: green.noLicenseFile })}`)
  const dropReact = pk(INV, NOTICES.replace(section(P['node_modules/react'], ['assets/iframe-AAAA.js']), ''))
  expect(dropReact.problems.length === 1 && dropReact.problems[0].startsWith('react 19.1.0:打包進去了'), `聲明檔拿掉 react 那一節 → 指名 react 紅,實得 ${JSON.stringify(dropReact.problems)}`)
  const editedLicense = pk(INV, NOTICES.replace(MIT, MIT.replace('Meta Platforms', 'Someone Else')))
  expect(editedLicense.problems.length === 1 && editedLicense.problems[0].includes('react 19.1.0:沒有逐字附上它的 LICENSE'), `react 的 LICENSE 全文被改 → 紅,實得 ${JSON.stringify(editedLicense.problems)}`)
  const noNotice = pk(INV, NOTICES.replace(`----- class-variance-authority 0.7.1: NOTICE -----\n${NOTICE}`, ''))
  expect(noNotice.problems.length === 1 && noNotice.problems[0].includes('NOTICE'), `Apache-2.0 套件的 NOTICE 沒附 → 紅,實得 ${JSON.stringify(noNotice.problems)}`)
  const lieNone = pk(INV, NOTICES.replace(section(P['node_modules/react'], ['assets/iframe-AAAA.js']), section({ ...P['node_modules/react'], licenseFiles: [] }, ['assets/iframe-AAAA.js'])))
  expect(lieNone.problems.some((p) => p.includes('react 19.1.0:聲明檔說沒有授權檔')), `謊稱 react 沒附授權檔 → 紅,實得 ${JSON.stringify(lieNone.problems)}`)
  const silentNone = pk(INV, NOTICES.replace('License files: none shipped in the installed package', 'License files: (omitted)'))
  expect(silentNone.problems.some((p) => p.includes('embla-carousel 8.6.0:已安裝的套件沒有授權檔')), `沒附授權檔卻沒照實寫 → 紅,實得 ${JSON.stringify(silentNone.problems)}`)
  const wrongLicense = pk(INV, NOTICES.replace('License: Apache-2.0', 'License: MIT'))
  expect(wrongLicense.problems.length === 1 && wrongLicense.problems[0].includes('Apache-2.0'), `授權欄寫錯 → 紅,實得 ${JSON.stringify(wrongLicense.problems)}`)
  const missingFile = pk({ ...INV, chunks: { ...INV.chunks, 'assets/Other-CCCC.js': ['node_modules/react/jsx-runtime.js'] } }, NOTICES)
  expect(missingFile.problems.length === 1 && missingFile.problems[0].includes('沒有列出它所在的建置檔 assets/Other-CCCC.js'), `漏列建置檔 → 紅,實得 ${JSON.stringify(missingFile.problems)}`)
  const extra = pk({ ...INV, chunks: { 'assets/iframe-AAAA.js': INV.chunks['assets/iframe-AAAA.js'] } }, NOTICES)
  expect(extra.problems.some((p) => p.startsWith('embla-carousel 8.6.0:聲明檔列了,建置卻沒有打包它')), `多列沒打包的套件 → 紅,實得 ${JSON.stringify(extra.problems)}`)
  const virtual = pk({ ...INV, chunks: { ...INV.chunks, 'assets/iframe-AAAA.js': [...INV.chunks['assets/iframe-AAAA.js'], '\0virtual:/some-plugin/runtime.js'] } }, NOTICES)
  expect(virtual.problems.length === 1 && virtual.problems[0].includes('認不出主人'), `認不出主人的虛擬模組 → 紅,實得 ${JSON.stringify(virtual.problems)}`)
  const outside = pk({ ...INV, managerEntries: ['../elsewhere/manager.js'] }, NOTICES)
  expect(outside.problems.length === 1 && outside.problems[0].includes('../elsewhere/manager.js'), `專案外、不在 node_modules 的路徑 → 紅,實得 ${JSON.stringify(outside.problems)}`)
  const noCore = pk(INV, NOTICES.replace(section(P['node_modules/storybook'], [MANAGER_FILES]), ''))
  expect(noCore.problems.length === 1 && noCore.problems[0].startsWith('storybook 10.6.9'), `有 sb-manager 卻沒有 storybook 那一節 → 紅,實得 ${JSON.stringify(noCore.problems)}`)
  const noNotices = pk(INV, null)
  expect(noNotices.problems.length === 1 && noNotices.problems[0].includes('沒有 THIRD_PARTY_NOTICES.txt'), `拿掉外掛(沒有聲明檔)→ 紅,實得 ${JSON.stringify(noNotices.problems)}`)
  expect(pk({ chunks: { 'assets/a.js': ['src/a.ts'] }, managerEntries: [] }, null, { hasManager: false, coreDir: null }).problems.length === 0, '沒有任何第三方模組、也沒有聲明檔 → 綠')
  expect(instrument(() => pk(INV, NOTICES, { hasManager: true, coreDir: null })), '儀器失效:有 sb-manager 卻解析不到 storybook')
  expect(instrument(() => judgePackages(INV, NOTICES, BUILD, pkgInstalled, () => null)), '儀器失效:注入程式的主人解析不到')
  expect(instrument(() => pk({ ...INV, chunks: { 'assets/a.js': ['node_modules/ghost/index.js'] } }, NOTICES)), '儀器失效:清單指到的套件讀不到 package.json')
  const cand = [{ name: 'old.json', data: { chunks: { 'assets/iframe-OLD.js': [] } } }, { name: 'new.json', data: INV }]
  expect(pickInventory(cand, ['assets/Carousel-BBBB.js', 'assets/iframe-AAAA.js'])?.name === 'new.json', '模組清單:輸出檔清單對得上的那一份')
  expect(pickInventory(cand, ['assets/iframe-ZZZZ.js']) === null, '模組清單:沒有一份對得上 → null(呼叫端判儀器失效)')
  return fails
}

function main() {
  const args = process.argv.slice(2)
  if (args.includes('--selftest')) {
    const fails = selftest()
    if (fails.length) { console.error(`✗ storybook-third-party-notices selftest:\n  ${fails.join('\n  ')}`); process.exit(1) }
    console.log('✓ storybook-third-party-notices selftest:全部套件九面(漏一節 / 授權檔被改 / NOTICE 沒附 / 謊稱或沒照實寫授權檔 / 授權欄錯 / 漏列檔 / 多列 / 認不出主人 / 沒有 storybook)與 axe 八面各紅,附齊與沒有第三方各綠,儀器失效不讀成通過')
    return
  }
  const staticDir = resolve(ROOT, args.find((a) => a.startsWith('--static='))?.slice('--static='.length) ?? 'storybook-static')
  requireFreshStorybookBuild(staticDir, PLUGIN_SOURCES)
  try {
    const js = listJs(staticDir)
    const axeFiles = findAxeFiles(js)
    const noticesPath = join(staticDir, THIRD_PARTY_NOTICES_FILE)
    const notices = existsSync(noticesPath) ? readFileSync(noticesPath, 'utf8') : null
    const problems = judge(axeFiles, notices, axeFiles.length ? installedAxe(ROOT) : () => { throw new InstrumentError('不該被呼叫') })

    const previewFiles = js.map((f) => f.path).filter((p) => !MANAGER_DIRS.test(p))
    const invDir = join(ROOT, INVENTORY_DIR)
    const candidates = existsSync(invDir) ? readdirSync(invDir).filter((f) => f.endsWith('.json')).map((name) => ({ name, data: JSON.parse(readFileSync(join(invDir, name), 'utf8')) })) : []
    const inventory = pickInventory(candidates, previewFiles)?.data ?? null
    const hasManager = existsSync(join(staticDir, 'sb-manager'))
    let summary = ''
    if (!inventory) {
      if (notices != null) throw new InstrumentError(`有 ${THIRD_PARTY_NOTICES_FILE},${INVENTORY_DIR}/ 卻沒有一份模組清單的輸出檔 = 這份建置的 ${previewFiles.length} 個預覽 .js(清單過期,或建置不是在這個專案根目錄跑的)`)
      problems.push(`建置根目錄沒有 ${THIRD_PARTY_NOTICES_FILE},也沒有外掛的模組清單 —— 共用 preset 的 third-party-notices 外掛沒有載入(預覽 ${previewFiles.length} 個 .js${hasManager ? '、管理介面 sb-manager/' : ''} 都是對外散布的檔)`)
    } else {
      const coreDir = resolveFrom(ROOT)('storybook')
      const result = judgePackages(inventory, notices, { hasManager, coreDir }, installedPackage(ROOT), resolveFrom(ROOT))
      problems.push(...result.problems)
      summary = `${result.expected.size} 個第三方套件都有完整的一節;沒附授權檔(聲明檔照實寫明)${result.noLicenseFile.length} 個:${result.noLicenseFile.join(', ') || '無'}`
    }
    if (problems.length) {
      console.error(`✗ storybook-third-party-notices:建置打包的第三方程式沒有附齊授權聲明(${problems.length} 條):`)
      for (const p of problems) console.error(`  - ${p}`)
      console.error('修:確認共用 preset 的 sharedAddons 有 @qijenchen/storybook-config/addons/third-party-notices/preset,重跑 `npm run build-storybook`;規則見 packages/design-system/ds-canonical/references/third-party-licenses.md。')
      process.exit(1)
    }
    console.log(`✓ storybook-third-party-notices:${summary}`)
    if (axeFiles.length) console.log(`  axe-core:${axeFiles.map((f) => `${f.path}(${f.version})`).join(', ')} 附齊原始碼位置、原檔頭與 ${THIRD_PARTY_NOTICES_FILE}`)
  } catch (e) {
    if (e instanceof InstrumentError) { console.error(`${INSTRUMENT_FAIL_MARKER} storybook-third-party-notices:${e.message}`); process.exit(2) }
    throw e
  }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
