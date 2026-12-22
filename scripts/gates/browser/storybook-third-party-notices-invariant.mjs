#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/references/third-party-licenses.md#規則 「打包了哪個第三方套件的程式,就要隨產物附上那個套件的授權聲明」
/**
 * @gate-contract
 *   保證: 對外散布的 Storybook 建置(storybook-static)打包進去的每一個第三方套件與字型,THIRD_PARTY_NOTICES.txt 都有它的一節,
 *         而且授權屬於已有核對方式的表示式(其他先確認散布權利與額外義務)，並附了授權全文:
 *         · 套件:名稱、版本、授權(= 已安裝套件 package.json 的 license)、在建置裡的檔(JS、CSS、其他資產),
 *           已安裝套件根目錄的授權檔(LICENSE / LICENCE / COPYING…)與 NOTICE 檔逐字全文;套件沒附授權檔的,
 *           要有 licenses/index.json 登記的上游同版 git tag 授權檔全文,沒有同版的就要有 package.json 授權欄的 SPDX 標準全文
 *           加上 package.json author 的版權行,並寫明全文來源。
 *         · 字型:建置裡每一個字型檔(.woff2 / .woff / .ttf / .otf)由本閘自己讀 name 表(版權 nameID 0、字族、版本、授權說明),
 *           要有那個字族那個版本的一節:授權、name 表的版權行、列出那個檔,OFL-1.1 字型附 OFL-1.1 全文。
 *         · 專案聲明:packages/design-system/THIRD_PARTY_NOTICES.md(DS 原始碼裡改寫自 shadcn/ui 的部分)在的話要逐字併進去。
 *         「打包了哪些套件」由本閘自己認:讀外掛寫在 node_modules/.cache/qijenchen-third-party-notices/ 的原始模組清單
 *         (每個預覽輸出檔真的有程式進到產物的模組、每個 CSS 資產的 CSS 模組、每個其他資產的原始檔、管理介面的 manager 入口),
 *         用本檔自己的規則對到套件:CSS 模組在 node_modules 就歸那個套件,每個 CSS 模組再由本閘自己沿 @import / @plugin 找出
 *         Tailwind 內嵌的第三方套件(tailwindcss、tw-animate-css…,並跟進套件被指到的 CSS 檔再 @import 的),
 *         帶 `/*! tailwindcss v` 檔頭的 CSS 歸 tailwindcss ——
 *         外掛認錯、漏列、抄錯授權檔,量得出來。管理介面(sb-manager/)另外要求 storybook 本體那一節。
 *         axe-core(MPL-2.0)另照條文(https://www.mozilla.org/en-US/MPL/2.0/ 第 3.2(a)、3.4 條):axe 檔第一行帶同版原始碼位置
 *         (GitHub `/tree/v<版本>` + npm `/package/axe-core/v/<版本>`)、axe 原檔頭還在、聲明檔的 axe 版本 = 原檔頭版本、帶原始碼網址。
 *         規則正本 packages/design-system/ds-canonical/references/third-party-licenses.md;產生這些東西的是共用 preset 的外掛
 *         packages/storybook-config/addons/third-party-notices/plugin.ts(BL-417);本閘不 import 外掛的程式,只讀同一份授權全文資料
 *         (licenses/index.json,每個檔都逐位元組比對過來源網址)。
 *   紅: 打包進去的套件 / 字型在聲明檔沒有那一節(包括只出現在 CSS 的套件)/ 那一節的授權、授權檔或 NOTICE 全文對不上已安裝的套件 /
 *       沒附授權檔的套件缺上游或 SPDX 全文、缺全文來源、SPDX 備援缺 author 版權行 / 字型缺版權行或 OFL 全文 / 漏列它所在的建置檔 /
 *       聲明檔列了沒打包的套件或字型 / 模組認不出主人 / 有 sb-manager 卻沒有 storybook 那一節 / 預覽 CSS 檔不在模組清單 /
 *       專案聲明檔沒有逐字併入 / 聲明檔宣稱「沒列的都是作者自己的」/ 沒有聲明檔 / axe 的四項任一不符 → 逐項指名並 exit 1。
 *       兩面對照(實測):拿掉外掛重建 → 沒有聲明檔必紅;聲明檔拿掉一個套件那一節、只在 CSS 裡的套件那一節、字型那一節、
 *       上游全文、專案聲明 → 各自指名紅,還原 → 綠。
 *   綠: 每個打包進去的第三方套件與字型都有完整的一節,axe 附齊;建置裡完全沒有第三方模組也沒有聲明檔也綠(沒有散布就沒有義務)。
 *       純靜態:讀 storybook-static 的 .js / .css / 字型與聲明檔、外掛的模組清單、專案的 CSS 原始碼、node_modules 裡已安裝套件的
 *       package.json 與授權檔,不開瀏覽器。
 *   缺前置(exit 2): 沒有 storybook-static → MISSING-BUILD;外掛原始碼比建置新 → STALE-BUILD(lib/launch-browser.mjs)。
 *   儀器失效(exit 2,印 INSTRUMENT-FAIL): 有聲明檔,卻找不到「輸出檔清單 = 這份建置的預覽輸出檔」的模組清單(清單過期 / 在別處建的);
 *       建置裡 0 個 .js;axe 兩個偵測(原檔頭 `/*! axe v`、程式字串 `dequeuniversity.com/rules/`)一個有一個沒有;
 *       聲明檔有 axe 那一節但兩個偵測都 0 筆;已安裝的 axe-core 版本 ≠ 建置裡的版本;清單指到的套件資料夾讀不到 package.json;
 *       CSS 的 @import 找不到檔或套件;字型讀不出 name 表 —— 都不讀成通過。
 *   對照組(--selftest): 合成建置與假的已安裝套件逐條各紅一面 —— 漏一節、只在 CSS 的套件漏一節、Tailwind 檔頭的 CSS 漏 tailwindcss、
 *       授權檔全文被改、NOTICE 沒附、謊稱沒附授權檔、授權欄不符、上游全文缺 / 被改 / 用錯來源、SPDX 全文缺 / 缺 author 版權行、
 *       沒有任何全文可用、漏列建置檔(JS / CSS / 資產)、多列沒打包的套件、認不出主人、有 sb-manager 卻沒有 storybook、
 *       字型缺一節 / 缺版權行 / 缺 OFL 全文 / 漏列檔 / 多列、專案聲明沒併入、「沒列的都是作者自己的」;axe 八面;
 *       沿 @import 跟進套件 CSS 用真的檔案系統 fixture(下游形狀:套件 CSS 再 @import 別的套件,exports / style / `./*` 三種寫法);
 *       儀器失效各自丟 InstrumentError;附齊與沒有第三方各自綠。
 *   花費: 一次約 2 秒(讀建置檔與約 120 個套件的授權檔),接在 verify-static 既有的 build-storybook 之後,不另建。
 *       預期抓到的真問題:改共用 preset 的 addons、升級或新增會被打包的相依(含 CSS 與字型)、Storybook / Vite / Tailwind 改了打包
 *       或注入方式 —— 每次升級相依都可能發生;沒有它,公開站會在沒人發現的情況下散布缺聲明的第三方程式(BL-417 前就是這樣)。
 *
 * 用法:node scripts/gates/browser/storybook-third-party-notices-invariant.mjs [--static=<dir>] [--selftest]
 */
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { basename, dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { brotliDecompressSync, inflateSync } from 'node:zlib'
import { INSTRUMENT_FAIL_MARKER, requireFreshStorybookBuild } from '../../lib/launch-browser.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'
import { maskComments } from '../../lib/source-comments.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
/** 與 packages/storybook-config/addons/third-party-notices/plugin.ts 同名常數必須同值。 */
const THIRD_PARTY_NOTICES_FILE = 'THIRD_PARTY_NOTICES.txt'
const INVENTORY_DIR = 'node_modules/.cache/qijenchen-third-party-notices'
const MANAGER_FILES = 'Storybook manager UI (sb-manager/, sb-addons/)'
const PLUGIN_SOURCES = ['packages/storybook-config/addons/third-party-notices', 'packages/storybook-config/addons-preset.ts', '.storybook/main.ts']
/** 外掛與本閘共用的授權全文資料(只有資料,沒有程式)。 */
const LICENSE_DATA_DIR = 'packages/storybook-config/addons/third-party-notices/licenses'
const CONFIG_NOTICE = 'packages/storybook-config/THIRD_PARTY_NOTICES.md'
const PROJECT_NOTICES = ['packages/design-system/THIRD_PARTY_NOTICES.md', CONFIG_NOTICE]
/** 管理介面與 Storybook 自己複製的檔(Storybook 另外建、不經 Vite)。 */
const NON_PREVIEW_DIRS = /^sb-(?:manager|addons|common-assets)\//
const MANAGER_DIRS = /^sb-(?:manager|addons)\//
const AXE_BANNER = /\/\*! axe v([0-9][^\s*]*)/
const AXE_CODE_MARKER = 'dequeuniversity.com/rules/'
const TAILWIND_BANNER = /\/\*! tailwindcss v/
const FONT_FILE = /\.(?:woff2?|ttf|otf)$/i
/** 授權檔 / NOTICE 檔:套件根目錄的檔名(本閘自己的認法,不讀外掛的)。 */
const LICENSE_NAME = /^(?:licen[cs]e|copying)(?:[.\-_].*)?$/i
const NOTICE_NAME = /^(?:notice|third[._ -]?party[._ -]?notices?)(?:[.\-_].*)?$/i
/** 聲明檔不得宣稱「沒列的都是作者自己的」(做法只能保證列到的,證明不了沒列到的)。 */
const OWN_CODE_CLAIM = /not listed here is (?:the )?[^\n]*\bown\b/i
/** 沒有實體路徑的注入程式 → 出那段程式的套件。 */
const VIRTUAL_OWNERS = [
  [/^vite\//, 'vite'],
  [/^commonjsHelpers\.js$/, 'vite'],
  [/^virtual:\/@storybook\/builder-vite\//, '@storybook/builder-vite'],
]
export class InstrumentError extends Error {}

const normalize = (text) => text.replace(/\r\n/g, '\n')
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const toPosix = (path) => path.split(sep).join('/')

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
 * @returns {{ kind: 'package', dir: string } | { kind: 'owner', name: string } | { kind: 'first-party', path: string } | { kind: 'unattributed', id: string }}
 */
export function classifyModule(id) {
  const virtual = id.startsWith('\0')
  const path = id.replace(/^\0+/, '').replace(/[?#].*$/, '')
  const nm = /^(.*(?:^|\/)node_modules\/(?:@[^/]+\/)?[^/]+)(?:\/|$)/.exec(path)
  if (nm) return { kind: 'package', dir: nm[1] }
  const owner = VIRTUAL_OWNERS.find(([re]) => re.test(path))?.[1]
  if (owner) return { kind: 'owner', name: owner }
  if (virtual || path.startsWith('../') || path.startsWith('/') || /^[A-Za-z]:/.test(path)) return { kind: 'unattributed', id: path }
  return { kind: 'first-party', path }
}

/**
 * 純函式:CSS 原始碼 → @import 與 Tailwind @plugin 指到的東西(去掉註解)。
 * @returns {{ spec: string, plugin: boolean }[]}
 */
export function cssImportsOf(css) {
  const text = maskComments(css, { kind: 'css' })
  return [
    ...[...text.matchAll(/@import\s+(?:url\(\s*)?(["'])([^"']+)\1/g)].map((m) => ({ spec: m[2], plugin: false })),
    ...[...text.matchAll(/@plugin\s+(["'])([^"']+)\1/g)].map((m) => ({ spec: m[2], plugin: true })),
  ]
}

/**
 * 純函式:聲明檔 → 每一節(key = 標題行:套件是 `名稱 版本`、字型是 `字族 (font) 版本`、專案聲明是它的標題)。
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

/** 套件那一節的標題:`名稱 版本`(套件名稱不含空白;字型與專案聲明的標題都含空白)。 */
const PACKAGE_KEY = /^\S+ \S+$/

/** 那一節裡 `----- <key>: <label> -----` 後面緊接著逐字的 text。 */
const hasBlock = (body, key, label, text) => {
  const header = `----- ${key}: ${label} -----\n`
  const at = body.indexOf(header)
  return text.trim().length > 0 && at >= 0 && body.slice(at + header.length).startsWith(normalize(text))
}

/** 那一節的 Copyright 行(第一行 `Copyright: …`,後續縮排續行)。 */
const copyrightsOf = (body) => {
  const lines = body.split('\n')
  const at = lines.findIndex((l) => l.startsWith('Copyright: '))
  if (at < 0) return []
  const out = [lines[at].slice('Copyright: '.length)]
  for (let i = at + 1; i < lines.length && /^ {11}\S/.test(lines[i]); i++) out.push(lines[i].trim())
  return out
}

/**
 * 純函式:全部第三方套件的判定。
 * @param {{ chunks: Record<string, string[]>, css?: Record<string, string[]>, assets?: Record<string, string[]>, managerEntries: string[] }} inventory 外掛記下的原始模組清單
 * @param {string|null} notices 聲明檔全文
 * @param {{ hasManager: boolean, coreDir: string|null, tailwindCss?: string[], previewCss?: string[] }} build
 *        建置裡有沒有 sb-manager/、storybook 本體裝在哪(相對專案根目錄)、帶 Tailwind 檔頭的 CSS、預覽的全部 CSS 檔
 * @param {(dir: string) => { name: string, version: string, license: string, author: string|null, licenseFiles: {file: string, text: string}[], noticeFiles: {file: string, text: string}[] }} installed
 *        讀已安裝套件(dir 相對專案根目錄);讀不到要丟 InstrumentError
 * @param {(name: string) => string|null} resolveOwner 注入程式與 Tailwind 的主人裝在哪(相對專案根目錄)
 * @param {{ cssPackagesOf?: (path: string) => string[], licenseData?: { noticeLicenses: Set<string>, upstream: Map<string, {text: string, source: string}>, spdx: Map<string, {text: string, source: string}> } }} [deps]
 *        cssPackagesOf:專案自己的 CSS 檔 → 沿 @import / @plugin 找到的第三方套件資料夾(找不到要丟 InstrumentError);licenseData:授權全文備援
 * @returns {{ problems: string[], expected: Map<string, { files: Set<string>, info: object }>, noLicenseFile: string[] }}
 */
export function judgePackages(inventory, notices, build, installed, resolveOwner, deps = {}) {
  const { cssPackagesOf = () => [], licenseData = loadLicenseData(ROOT) } = deps
  const problems = []
  const byDir = new Map()
  const add = (dir, file) => { const set = byDir.get(dir) ?? new Set(); set.add(file); byDir.set(dir, set) }
  const unattributed = new Set()
  const ownerDir = (name, why) => {
    const dir = resolveOwner(name)
    if (!dir) throw new InstrumentError(`${why} 是 ${name} 的程式,本閘卻解析不到已安裝的 ${name}`)
    return dir
  }
  const place = (id, file, { css = false } = {}) => {
    const owner = classifyModule(id)
    if (owner.kind === 'package') add(owner.dir, file)
    else if (owner.kind === 'owner') add(ownerDir(owner.name, id), file)
    else if (owner.kind === 'unattributed') unattributed.add(`${owner.id}(${file})`)
    // CSS 不論在專案裡或 node_modules 裡,都再沿 @import 找被內嵌進來的套件
    if (css && (owner.kind === 'package' || owner.kind === 'first-party')) for (const dir of cssPackagesOf(id.replace(/^\0+/, '').replace(/[?#].*$/, ''))) add(dir, file)
  }
  const embedded = licenseData.prebundled
  const embeddedDirs = new Set()
  for (const [file, ids] of Object.entries(inventory.chunks)) for (const id of ids) {
    place(id, file)
    if (embedded) {
      const path = id.replace(/^\0+/, '').replace(/[?#].*$/, '')
      if (path.endsWith('/' + embedded.module)) embeddedDirs.add(path.slice(0, -(embedded.module.length + 1)))
    }
  }
  for (const [file, ids] of Object.entries(inventory.css ?? {})) for (const id of ids) place(id, file, { css: true })
  for (const file of build.tailwindCss ?? []) add(ownerDir('tailwindcss', `${file}(帶 tailwindcss 檔頭)`), file)
  for (const [file, originals] of Object.entries(inventory.assets ?? {})) {
    for (const path of originals) { const owner = classifyModule(path); if (owner.kind === 'package') add(owner.dir, file) }
  }
  for (const entry of inventory.managerEntries) place(entry, MANAGER_FILES)
  if (build.hasManager) {
    if (!build.coreDir) throw new InstrumentError('建置有 sb-manager/,本閘卻解析不到已安裝的 storybook')
    add(build.coreDir, MANAGER_FILES)
  }
  for (const u of [...unattributed].sort()) problems.push(`模組認不出主人:${u} —— 是第三方的程式就在外掛與本閘的 VIRTUAL_OWNERS 補上主人,是自己的程式就確認它在專案裡`)
  const knownCss = new Set(Object.keys(inventory.css ?? {}))
  for (const file of build.previewCss ?? []) if (!knownCss.has(file)) problems.push(`${file}:建置裡的預覽 CSS 檔不在外掛的模組清單 —— 它的內容從哪來沒有被追到(外掛沒記 CSS 模組?)`)

  const expected = new Map()
  for (const [dir, files] of byDir) {
    const info = installed(dir)
    const key = `${info.name} ${info.version}`
    // 逐安裝目錄查，避免同名同版的另一份相依帶不同授權，合併成一節後隱沒。
    if (!licenseData.noticeLicenses.has(info.license) && !(info.name === 'axe-core' && info.license === 'MPL-2.0')) {
      problems.push(`${key}:授權「${info.license}」超出已能核對的散布義務範圍(${[...files][0]})，先查散布權與額外義務或替換相依`)
    }
    const entry = expected.get(key) ?? { files: new Set(), info }
    // 同一輸出檔可能打包多個版本。先核對這個安裝目錄，再按名稱和版本彙整。
    if (embeddedDirs.has(dir) && info.name === embedded?.name && info.version === embedded.version) {
      entry.prebundled = embedded
    }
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
    const supplement = expected.get(key).prebundled
    if (supplement && (createHash('sha256').update(supplement.text).digest('hex') !== supplement.noticeSha256 ||
        !hasBlock(section.body, key, basename(supplement.file), supplement.text))) {
      problems.push(`${key}:預先打包的內含模組聲明缺漏或遭變更`)
    }
    // MANAGER_FILES 本身含「, 」,先整段認出來再切
    const listedFiles = new Set(section.files.replace(MANAGER_FILES, '').split(', ').filter(Boolean))
    if (section.files.includes(MANAGER_FILES)) listedFiles.add(MANAGER_FILES)
    for (const f of files) if (!listedFiles.has(f)) problems.push(`${key}:沒有列出它所在的建置檔 ${f}`)
    if (info.licenseFiles.length === 0) {
      if (!/^none shipped/.test(section.licenseFiles ?? '')) problems.push(`${key}:已安裝的套件沒有授權檔,聲明檔卻沒有照實寫「none shipped」`)
      const upstream = licenseData.upstream.get(`${info.name}@${info.version}`)
      const spdx = licenseData.spdx.get(info.license)
      if (upstream) {
        noLicenseFile.push(`${key}(上游同版)`)
        if (!hasBlock(section.body, key, 'LICENSE (upstream, same version)', upstream.text)) problems.push(`${key}:套件沒附授權檔,聲明檔沒有逐字附上 licenses/ 登記的上游同版授權檔全文`)
        if (!(section.licenseFiles ?? '').includes(upstream.source)) problems.push(`${key}:沒有寫明全文來源(${upstream.source})`)
      } else if (spdx) {
        noLicenseFile.push(`${key}(SPDX ${info.license})`)
        if (!hasBlock(section.body, key, `${info.license} (SPDX standard text)`, spdx.text)) problems.push(`${key}:套件沒附授權檔、沒有同版上游授權檔,聲明檔沒有逐字附上 ${info.license} 的 SPDX 標準全文`)
        if (!(section.licenseFiles ?? '').includes(spdx.source)) problems.push(`${key}:沒有寫明全文來源(${spdx.source})`)
        if (!info.author) problems.push(`${key}:用 SPDX 全文代替時要有版權人,package.json 卻沒有 author —— 到上游找版權行,登記進 licenses/index.json 的 upstream`)
        else if (!copyrightsOf(section.body).some((c) => c.includes(info.author))) problems.push(`${key}:用 SPDX 全文代替時要寫 package.json author(${info.author})的版權行`)
      } else {
        noLicenseFile.push(`${key}(缺全文)`)
        problems.push(`${key}:已安裝的套件沒有授權檔,licenses/index.json 也沒有同版上游授權檔或「${info.license}」的 SPDX 全文 —— 缺授權全文,補進 licenses/ 再重建`)
      }
    } else if (/^none shipped/.test(section.licenseFiles ?? '')) {
      problems.push(`${key}:聲明檔說沒有授權檔,已安裝的套件卻有 ${info.licenseFiles.map((f) => f.file).join(', ')}`)
    }
    for (const { file, text } of [...info.licenseFiles, ...info.noticeFiles]) {
      if (!hasBlock(section.body, key, file, text)) problems.push(`${key}:沒有逐字附上它的 ${file}`)
    }
  }
  for (const key of sections.keys()) if (PACKAGE_KEY.test(key) && !expected.has(key)) problems.push(`${key}:聲明檔列了,建置卻沒有打包它(聲明檔過期,或外掛把不散布的套件算進來)`)
  return { problems, expected, noLicenseFile }
}

// ───────────────────────── 字型(OFL-1.1 第 2 條:每份複本帶版權聲明與授權)─────────────────────────

const WOFF2_KNOWN_TAGS = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC', 'JSTF', 'MATH', 'CBDT', 'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix', 'acnt', 'avar', 'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar', 'gvar', 'hsty', 'just', 'lcar', 'mort', 'morx', 'opbd', 'prop', 'trak', 'Zapf', 'Silf', 'Glat', 'Gloc', 'Feat', 'Sill']

/** 字型檔(TrueType / OpenType、WOFF、WOFF2)→ name 表的版權、字族、版本、授權說明 / 網址。讀不出來丟 InstrumentError。 */
export function readFontNames(font, label = 'font') {
  const base128 = (at) => {
    let value = 0
    for (let i = 0; i < 5; i++) { const b = font[at + i]; value = value * 128 + (b & 0x7f); if (!(b & 0x80)) return [value, at + i + 1] }
    throw new InstrumentError(`${label}:WOFF2 表目錄壞了`)
  }
  let table = null
  const sig = font.toString('latin1', 0, 4)
  if (sig === 'wOF2') {
    let at = 48
    const tables = []
    for (let i = 0; i < font.readUInt16BE(12); i++) {
      const flags = font[at++]
      let tag = WOFF2_KNOWN_TAGS[flags & 0x3f]
      if ((flags & 0x3f) === 63) { tag = font.toString('latin1', at, at + 4); at += 4 }
      let length
      ;[length, at] = base128(at)
      const version = flags >> 6
      if ((tag === 'glyf' || tag === 'loca') ? version === 0 : version !== 0) [length, at] = base128(at)
      tables.push({ tag, length })
    }
    const data = brotliDecompressSync(font.subarray(at, at + font.readUInt32BE(20)))
    let offset = 0
    for (const t of tables) { if (t.tag === 'name') { table = data.subarray(offset, offset + t.length); break } offset += t.length }
  } else if (sig === 'wOFF') {
    for (let i = 0; i < font.readUInt16BE(12); i++) {
      const e = 44 + i * 20
      if (font.toString('latin1', e, e + 4) !== 'name') continue
      const raw = font.subarray(font.readUInt32BE(e + 4), font.readUInt32BE(e + 4) + font.readUInt32BE(e + 8))
      table = font.readUInt32BE(e + 8) < font.readUInt32BE(e + 12) ? inflateSync(raw) : raw
    }
  } else {
    for (let i = 0; i < font.readUInt16BE(4); i++) {
      const e = 12 + i * 16
      if (font.toString('latin1', e, e + 4) === 'name') table = font.subarray(font.readUInt32BE(e + 8), font.readUInt32BE(e + 8) + font.readUInt32BE(e + 12))
    }
  }
  if (!table) throw new InstrumentError(`${label}:讀不到 name 表`)
  const found = new Map()
  for (let i = 0; i < table.readUInt16BE(2); i++) {
    const r = 6 + i * 12
    const [platform, encoding, language, id, length, offset] = [0, 2, 4, 6, 8, 10].map((d) => table.readUInt16BE(r + d))
    const raw = table.subarray(table.readUInt16BE(4) + offset, table.readUInt16BE(4) + offset + length)
    let text
    if (platform === 0 || platform === 3) { text = ''; for (let j = 0; j + 1 < raw.length; j += 2) text += String.fromCharCode(raw.readUInt16BE(j)) }
    else if (platform === 1 && encoding === 0) text = raw.toString('latin1')
    else continue
    const rank = platform === 3 && language === 0x409 ? 2 : platform === 1 ? 1 : 0
    if (!found.has(id) || rank > found.get(id).rank) found.set(id, { text, rank })
  }
  const get = (id) => found.get(id)?.text.trim() ?? ''
  return { copyright: get(0), family: get(16) || get(1), version: /(\d+(?:\.\d+)+)/.exec(get(5))?.[1] ?? get(5), licenseDescription: get(13), licenseUrl: get(14) }
}

/**
 * 純函式:字型的判定。
 * @param {{ path: string, names: ReturnType<typeof readFontNames> }[]} fonts 建置裡每個字型檔(path 相對建置根目錄)與它的 name 表
 * @param {string|null} notices 聲明檔全文
 * @param {Map<string, {text: string}>} spdx licenses/index.json 的 SPDX 全文
 */
export function judgeFonts(fonts, notices, spdx) {
  const problems = []
  const groups = new Map()
  for (const font of fonts) {
    const key = `${font.names.family} (font) ${font.names.version}`
    const group = groups.get(key) ?? { names: font.names, paths: [] }
    group.paths.push(font.path)
    groups.set(key, group)
  }
  if (groups.size && notices == null) return [`建置根目錄沒有 ${THIRD_PARTY_NOTICES_FILE},但建置裡有 ${fonts.length} 個字型檔 —— 共用 preset 的 third-party-notices 外掛沒有載入?`]
  if (notices == null) return problems
  const sections = parseNotices(notices)
  for (const [key, { names, paths }] of groups) {
    const section = sections.get(key)
    if (!section) { problems.push(`${key}:建置裡有這個字型(${paths.slice(0, 3).join(', ')}${paths.length > 3 ? ' …' : ''}),${THIRD_PARTY_NOTICES_FILE} 卻沒有這一節`); continue }
    const ofl = /Open Font License,?\s*Version 1\.1/i.test(names.licenseDescription) || /scripts\.sil\.org\/OFL|openfontlicense\.org/i.test(names.licenseUrl)
    if (!ofl) { problems.push(`${key}:字型 name 表的授權不是 OFL-1.1(${names.licenseDescription || '沒寫'}),本閘不認得它的散布條件 —— 先查授權,再擴充外掛與本閘`); continue }
    if (section.license !== 'OFL-1.1') problems.push(`${key}:聲明檔寫授權「${section.license}」,字型 name 表是 OFL-1.1`)
    if (!names.copyright) problems.push(`${key}:字型 name 表沒有版權字串(nameID 0),OFL-1.1 第 2 條要附的版權聲明找不到 —— 到字型上游找`)
    else if (!copyrightsOf(section.body).includes(names.copyright)) problems.push(`${key}:沒有附字型自帶的版權行「${names.copyright}」(OFL-1.1 第 2 條)`)
    const listed = new Set(section.files.split(', '))
    for (const path of paths) if (!listed.has(path) && !listed.has(basename(path))) problems.push(`${key}:沒有列出字型檔 ${path}`)
    const text = spdx.get('OFL-1.1')?.text
    if (!text) throw new InstrumentError('licenses/index.json 沒有 OFL-1.1 的全文')
    if (!hasBlock(section.body, key, 'OFL-1.1 (SPDX standard text)', text)) problems.push(`${key}:沒有逐字附上 OFL-1.1 全文(OFL-1.1 第 2 條)`)
  }
  for (const key of sections.keys()) if (/ \(font\) /.test(key) && !groups.has(key)) problems.push(`${key}:聲明檔列了這個字型,建置裡卻沒有它的檔`)
  return problems
}

/**
 * 專案聲明與整份聲明檔的措辭。圖示另比對本機鎖定套件。
 * @param {{ path: string, text: string }[]} projectNotices 存在的專案聲明檔
 * @param {string|null} notices 聲明檔全文
 */
export function judgeProjectNotices(projectNotices, notices) {
  const problems = []
  if (notices == null) {
    if (projectNotices.length) problems.push(`建置根目錄沒有 ${THIRD_PARTY_NOTICES_FILE},${projectNotices.map((p) => p.path).join(', ')} 沒有隨建置散布`)
    return problems
  }
  const text = normalize(notices)
  for (const { path, text: notice } of projectNotices) {
    if (path === CONFIG_NOTICE) {
      const { name, version, license, licenseFiles } = installedPackage(ROOT)('node_modules/@storybook/icons')
      const key = `${name} ${version}`
      const full = normalize(licenseFiles.find((f) => f.file === 'LICENSE.md')?.text ?? '')
      const source = normalize(notice)
      if (!full.trim() || !source.includes(`\n## ${key} (${license})\n`) || !source.endsWith(full)) {
        problems.push(`${path}:圖示來源或授權全文不符 ${key}`)
        continue
      }
      const section = parseNotices(text).get(key)
      const underPackage = section?.license === license && hasBlock(section.body, key, 'LICENSE.md', full)
      const expected = underPackage ? source.slice(0, -full.length) + `See the ${key} LICENSE.md section in this file.\n` : source
      if (!text.includes(expected) || text.split(full).length !== 2) problems.push(`${path}:圖示聲明缺漏、重複或不完整`)
      continue
    }
    if (!text.includes(normalize(notice))) problems.push(`${path}:專案原始碼裡改寫的第三方程式的聲明沒有逐字併進 ${THIRD_PARTY_NOTICES_FILE}(DS 的 .storybook/main.ts 要經 extraNotices 交給外掛)`)
  }
  const claim = OWN_CODE_CLAIM.exec(text)
  if (claim) problems.push(`${THIRD_PARTY_NOTICES_FILE} 宣稱「${claim[0]}」:做法只能保證列到的,證明不了沒列到的都是自己的 —— 只陳述做法`)
  return problems
}

// ───────────────────────── 讀檔(非純函式)─────────────────────────

const licenseOf = (pkg) => {
  if (typeof pkg.license === 'string') return pkg.license
  if (pkg.license && typeof pkg.license.type === 'string') return pkg.license.type
  if (Array.isArray(pkg.licenses)) return pkg.licenses.map((l) => (typeof l === 'string' ? l : l.type ?? '?')).join(' OR ')
  return 'UNKNOWN (package.json has no license field)'
}
const authorOf = (author) => {
  const raw = typeof author === 'string' ? author : author?.name
  if (typeof raw !== 'string') return null
  return raw.replace(/<[^>]*>/g, '').replace(/\([^)]*\)/g, '').trim() || null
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
    const info = { name: pkg.name, version: pkg.version, license: licenseOf(pkg), author: authorOf(pkg.author), licenseFiles: files(LICENSE_NAME), noticeFiles: files(NOTICE_NAME) }
    cache.set(dir, info)
    return info
  }
}

function resolveFrom(root) {
  const req = createRequire(join(root, 'package.json'))
  const bases = ['storybook', '@storybook/react-vite'].map((b) => { try { return req.resolve(`${b}/package.json`) } catch { return null } }).filter(Boolean)
  return (name) => {
    for (const from of [join(root, 'package.json'), ...bases]) {
      try { return toPosix(relative(root, dirname(createRequire(from).resolve(`${name}/package.json`)))) } catch { /* 下一個位置 */ }
    }
    return null
  }
}

const isFile = (path) => existsSync(path) && statSync(path).isFile()

/** 套件被 `@import "<套件>/<子路徑>"` 指到的 CSS 檔(exports 條件 style → import → default、單一 `*` 樣式;沒有 exports 用子路徑或 style 欄位);解析不到回 null。 */
function packageCssFile(dir, subpath) {
  const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
  const pick = (t) => {
    if (typeof t === 'string') return t
    if (t && typeof t === 'object' && !Array.isArray(t)) for (const c of ['style', 'import', 'default']) { const v = pick(t[c]); if (v) return v }
    return null
  }
  const key = subpath ? `./${subpath}` : '.'
  let rel = null
  if (pkg.exports !== undefined) {
    const exp = pkg.exports
    const map = exp && typeof exp === 'object' && !Array.isArray(exp) && Object.keys(exp).some((k) => k.startsWith('.')) ? exp : { '.': exp }
    if (key in map) rel = pick(map[key])
    else {
      for (const [pattern, target] of Object.entries(map)) {
        const [head, tail = null] = pattern.split('*')
        if (tail === null || !key.startsWith(head) || !key.endsWith(tail)) continue
        const v = pick(target)
        if (v) { rel = v.replace('*', key.slice(head.length, key.length - tail.length)); break }
      }
    }
  }
  if (!rel) rel = subpath || (typeof pkg.style === 'string' ? pkg.style : null)
  if (!rel) return null
  const path = resolve(dir, rel)
  return isFile(path) ? path : isFile(`${path}.css`) ? `${path}.css` : null
}

/**
 * CSS 檔 → 它的主人(在 node_modules 就是那個套件)加上沿 @import / @plugin 找到的第三方套件資料夾(相對 root):
 * 相對路徑跟進去;裸名稱 = 套件,而且跟進那個套件被指到的 CSS 檔(Tailwind 會連它再 @import 的一起內嵌)。
 */
export function cssPackagesFrom(root) {
  const findPackage = (name, fromDir) => {
    for (let dir = fromDir; ; dir = dirname(dir)) {
      if (existsSync(join(dir, 'node_modules', name, 'package.json'))) return join(dir, 'node_modules', name)
      if (dirname(dir) === dir) return null
    }
  }
  const walk = (abs, seen) => {
    if (seen.has(abs)) return []
    seen.add(abs)
    if (!isFile(abs)) throw new InstrumentError(`CSS 檔 ${toPosix(relative(root, abs))} 不在(模組清單過期?)`)
    const out = []
    const own = classifyModule(toPosix(relative(root, abs)))
    if (own.kind === 'package') out.push(own.dir)
    for (const { spec, plugin } of cssImportsOf(readFileSync(abs, 'utf8'))) {
      if (/^[a-z][a-z0-9+.-]*:/i.test(spec)) continue
      const relativeSpec = spec.startsWith('.') || spec.startsWith('/')
      if (plugin && relativeSpec) continue // 專案自己的 Tailwind 外掛(JS),不是 CSS
      if (relativeSpec) {
        const target = resolve(dirname(abs), spec)
        const path = isFile(target) ? target : isFile(`${target}.css`) ? `${target}.css` : null
        if (!path) throw new InstrumentError(`${toPosix(relative(root, abs))} 的 @import "${spec}" 找不到檔`)
        out.push(...walk(path, seen))
        continue
      }
      const parts = spec.split('/')
      const scoped = spec.startsWith('@')
      const name = parts.slice(0, scoped ? 2 : 1).join('/')
      const dir = findPackage(name, dirname(abs))
      if (!dir) throw new InstrumentError(`${toPosix(relative(root, abs))} 的 ${plugin ? '@plugin' : '@import'} "${spec}" 找不到已安裝的 ${name}`)
      out.push(toPosix(relative(root, dir)))
      const css = packageCssFile(dir, parts.slice(scoped ? 2 : 1).join('/'))
      if (css) out.push(...walk(css, seen))
    }
    return out
  }
  return (path) => [...new Set(walk(resolve(root, path), new Set()))]
}

export function judgePrebundledManager(runtime, notices, manager) {
  if (!manager || createHash('sha256').update(runtime).digest('hex') !== manager.sha256) {
    return ['sb-manager/globals-runtime.js 與已核對版本不符']
  }
  const key = `storybook ${manager.version}`
  const body = parseNotices(notices ?? '').get(key)?.body ?? ''
  if (createHash('sha256').update(manager.text).digest('hex') !== manager.noticeSha256 ||
      !hasBlock(body, key, basename(manager.file), manager.text)) {
    return [`${key}:預先打包的內含模組聲明缺漏或遭變更`]
  }
  return []
}

function loadLicenseData(root) {
  const dir = join(root, LICENSE_DATA_DIR)
  if (!existsSync(join(dir, 'index.json'))) throw new InstrumentError(`找不到 ${LICENSE_DATA_DIR}/index.json`)
  const index = JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8'))
  const read = (file) => readFileSync(join(dir, file), 'utf8')
  const upstream = new Map()
  for (const entry of index.upstream) for (const name of entry.packages) upstream.set(`${name}@${entry.version}`, { text: read(entry.file), source: entry.source })
  const spdx = new Map(Object.entries(index.spdx).map(([id, entry]) => [id, { text: read(entry.file), source: entry.source }]))
  const manager = { ...index.manager, text: read(index.manager.file) }
  const prebundled = { ...index.prebundled, text: read(index.prebundled.file) }
  return { noticeLicenses: new Set(index.noticeLicenses), upstream, spdx, manager, prebundled }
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

/** 建置裡的檔(相對建置根目錄、以 `/` 分隔)。 */
function listFiles(staticDir, re) {
  const out = []
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name)
      if (entry.isDirectory()) walk(path)
      else if (re.test(entry.name)) out.push({ path: toPosix(relative(staticDir, path)), abs: path })
    }
  }
  walk(staticDir)
  return out.sort((a, b) => a.path.localeCompare(b.path))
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

  {
    const sha = (value) => createHash('sha256').update(value).digest('hex')
    const runtime = Buffer.from('test-manager')
    const text = 'embedded MIT text\n'
    const manager = { version: '1', file: 'runtime.NOTICE', text, sha256: sha(runtime), noticeSha256: sha(text) }
    const divider = '='.repeat(80)
    const block = ['header', divider, 'storybook 1', divider, '----- storybook 1: runtime.NOTICE -----', text].join('\n')
    expect(judgePrebundledManager(runtime, block, manager).length === 0, 'manager 程式與內含模組聲明齊全')
    expect(judgePrebundledManager(runtime, null, manager).length === 1, '沒有 manager 內含模組聲明')
    expect(judgePrebundledManager(runtime, block.replace('embedded', 'omitted'), manager).length === 1, '聲明全文被替換')
    expect(judgePrebundledManager(runtime, block, { ...manager, text: text.slice(0, -2) }).length === 1, '備存的內含模組聲明被截短')
    expect(judgePrebundledManager(runtime.subarray(1), block, manager).length === 1, 'manager 實物改變')
  }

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

  // 全部第三方套件(假的已安裝套件:react 有 LICENSE、cva 是 Apache-2.0 帶 NOTICE、embla 沒附授權檔但有上游同版全文、
  // scrollbar 沒附授權檔只有 SPDX 全文、vite / storybook 是注入與管理介面的主人、tw-animate-css 與 tailwindcss 只在 CSS、
  // react-day-picker 的 CSS 直接 import)
  const MIT = 'MIT License\n\nCopyright (c) Meta Platforms, Inc. and affiliates.\n'
  const APACHE = 'Apache License\nVersion 2.0, January 2004\n'
  const NOTICE = 'Copyright 2022 Joe Bell\n'
  const VITE = '# Vite core license\nMIT\n'
  const SB = 'MIT\n'
  const TW = 'MIT License\n\nCopyright (c) Tailwind Labs, Inc.\n'
  const TWA = 'MIT License\n\nCopyright (c) 2025 Luca Bockmann\n'
  const RDP = 'MIT License\n\nCopyright (c) 2014-2025 Giampaolo Bellavite\n'
  const EMBLA_UP = 'MIT License\n\nCopyright (c) David Jerleke.\n\nPermission is hereby granted…\n'
  const SPDX_MIT = 'MIT License\n\nCopyright (c) <year> <copyright holders>\n\nPermission is hereby granted…\n'
  const OFL = 'SIL OPEN FONT LICENSE\n\nVersion 1.1 - 26 February 2007\n…\n'
  const LICENSE_DATA = {
    noticeLicenses: loadLicenseData(ROOT).noticeLicenses,
    upstream: new Map([['embla-carousel@8.6.0', { text: EMBLA_UP, source: 'https://github.com/davidjerleke/embla-carousel/blob/v8.6.0/LICENSE' }]]),
    spdx: new Map([
      ['MIT', { text: SPDX_MIT, source: 'https://github.com/spdx/license-list-data/blob/cc4f/text/MIT.txt' }],
      ['OFL-1.1', { text: OFL, source: 'https://github.com/spdx/license-list-data/blob/cc4f/text/OFL-1.1.txt' }],
    ]),
  }
  const pkg = (name, version, license, licenseFiles = [], noticeFiles = [], author = null) => ({ name, version, license, author, licenseFiles, noticeFiles })
  const PKGS = {
    'node_modules/react': pkg('react', '19.1.0', 'MIT', [{ file: 'LICENSE', text: MIT }]),
    'node_modules/class-variance-authority': pkg('class-variance-authority', '0.7.1', 'Apache-2.0', [{ file: 'LICENSE', text: APACHE }], [{ file: 'NOTICE', text: NOTICE }]),
    'node_modules/embla-carousel': pkg('embla-carousel', '8.6.0', 'MIT'),
    'node_modules/react-remove-scroll-bar': pkg('react-remove-scroll-bar', '2.3.8', 'MIT', [], [], 'Anton Korzunov'),
    'node_modules/vite': pkg('vite', '6.4.5', 'MIT', [{ file: 'LICENSE.md', text: VITE }]),
    'node_modules/storybook': pkg('storybook', '10.6.9', 'MIT', [{ file: 'LICENSE', text: SB }]),
    'node_modules/tailwindcss': pkg('tailwindcss', '4.3.5', 'MIT', [{ file: 'LICENSE', text: TW }]),
    'node_modules/tw-animate-css': pkg('tw-animate-css', '1.4.0', 'MIT', [{ file: 'LICENSE', text: TWA }]),
    'node_modules/react-day-picker': pkg('react-day-picker', '9.11.1', 'MIT', [{ file: 'LICENSE', text: RDP }]),
  }
  const pkgInstalled = (dir) => { const info = PKGS[dir]; if (!info) throw new InstrumentError(`沒有 ${dir}`); return info }
  const owner = (name) => ({ vite: 'node_modules/vite', tailwindcss: 'node_modules/tailwindcss' })[name] ?? null
  const CSS_IMPORTS = { 'src/globals.css': ['node_modules/tailwindcss', 'node_modules/tw-animate-css'], 'src/other.css': [], 'node_modules/react-day-picker/src/style.css': ['node_modules/react-day-picker'] }
  const cssPackagesOf = (path) => { if (!(path in CSS_IMPORTS)) throw new InstrumentError(`沒有 ${path}`); return CSS_IMPORTS[path] }
  const INV = {
    chunks: {
      'assets/iframe-AAAA.js': ['src/main.tsx', 'node_modules/react/index.js', '\0node_modules/react/cjs/react.production.js?commonjs-exports', '\0vite/preload-helper.js'],
      'assets/Carousel-BBBB.js': ['node_modules/embla-carousel/esm/index.js', 'node_modules/class-variance-authority/dist/index.mjs', 'node_modules/react-remove-scroll-bar/dist/es2015/index.js'],
    },
    css: {
      'assets/iframe-AAAA.css': ['src/globals.css'],
      'assets/date-grid-DDDD.css': ['node_modules/react-day-picker/src/style.css'],
    },
    assets: { 'assets/logo-EEEE.svg': ['src/logo.svg'] },
    managerEntries: ['packages/storybook-config/dist/addons/ds-devmode/manager.js'],
  }
  const BUILD = { hasManager: true, coreDir: 'node_modules/storybook', tailwindCss: ['assets/iframe-AAAA.css'], previewCss: ['assets/date-grid-DDDD.css', 'assets/iframe-AAAA.css'] }
  const section = (info, files, { copyright = [], substitute = null } = {}) => [
    R, `${info.name} ${info.version}`, R, `License: ${info.license}`,
    ...copyright.map((c, i) => `${i === 0 ? 'Copyright: ' : '           '}${c}`),
    `Files in this build: ${files.join(', ')}`,
    info.licenseFiles.length ? `License files: ${info.licenseFiles.map((f) => f.file).join(', ')}`
      : `License files: none shipped in the installed package${substitute ? `; the license text below is reproduced from ${substitute.source}` : ''}`,
    '',
    ...[...info.licenseFiles, ...info.noticeFiles].flatMap(({ file, text }) => [`----- ${info.name} ${info.version}: ${file} -----`, text]),
    ...(substitute ? [`----- ${info.name} ${info.version}: ${substitute.label} -----`, substitute.text] : []),
  ].join('\n')
  const P = PKGS
  const SECTIONS = {
    cva: section(P['node_modules/class-variance-authority'], ['assets/Carousel-BBBB.js']),
    embla: section(P['node_modules/embla-carousel'], ['assets/Carousel-BBBB.js'], { substitute: { label: 'LICENSE (upstream, same version)', ...LICENSE_DATA.upstream.get('embla-carousel@8.6.0') } }),
    react: section(P['node_modules/react'], ['assets/iframe-AAAA.js']),
    rdp: section(P['node_modules/react-day-picker'], ['assets/date-grid-DDDD.css']),
    scrollbar: section(P['node_modules/react-remove-scroll-bar'], ['assets/Carousel-BBBB.js'], { copyright: ['Copyright (c) Anton Korzunov (from package.json author)'], substitute: { label: 'MIT (SPDX standard text)', ...LICENSE_DATA.spdx.get('MIT') } }),
    storybook: section(P['node_modules/storybook'], [MANAGER_FILES]),
    tailwind: section(P['node_modules/tailwindcss'], ['assets/iframe-AAAA.css']),
    twa: section(P['node_modules/tw-animate-css'], ['assets/iframe-AAAA.css']),
    vite: section(P['node_modules/vite'], ['assets/iframe-AAAA.js']),
  }
  const NOTICES = ['THIRD-PARTY SOFTWARE NOTICES', '', ...Object.values(SECTIONS)].join('\n')
  const pk = (inv, notices, build = BUILD, data = LICENSE_DATA) => judgePackages(inv, notices, build, pkgInstalled, owner, { cssPackagesOf, licenseData: data })
  const only = (result, start) => result.problems.length === 1 && result.problems[0].startsWith(start)
  {
    const text = 'embedded notice\n'
    const prebundled = { name: 'react', version: '19.1.0', module: 'retained.js', file: 'modules.NOTICE', text,
      noticeSha256: createHash('sha256').update(text).digest('hex') }
    const marker = '----- react 19.1.0: modules.NOTICE -----\n'
    const withBlock = NOTICES.replace(SECTIONS.react, SECTIONS.react + '\n' + marker + text)
    const sample = { ...INV, chunks: { ...INV.chunks, 'assets/iframe-AAAA.js': [
      ...INV.chunks['assets/iframe-AAAA.js'], '\0node_modules/react/retained.js?commonjs-proxy',
    ] } }
    const check = (inv, notices, entry = prebundled) => pk(inv, notices, BUILD, { ...LICENSE_DATA, prebundled: entry })
    expect(check(sample, withBlock).problems.length === 0, '內含模組聲明齊備')
    expect(only(check(sample, NOTICES), 'react 19.1.0:'), '預先打包程式缺聲明')
    expect(only(check(sample, withBlock.replace(marker + text, marker + 'cut')), 'react 19.1.0:'), '內含模組聲明遭替換')
    expect(check(INV, NOTICES).problems.length === 0, '同套件未打包該模組時不強加聲明')
    expect(check(sample, NOTICES, { ...prebundled, version: '19.1.1' }).problems.length === 0, '不錯套其他版本的補充聲明')
    const nested = 'node_modules/host/node_modules/react'
    const other = pkg('react', '19.1.1', 'MIT', [{ file: 'LICENSE', text: MIT }])
    const pair = (outer, inner, extra = '') => judgePackages({
      chunks: { 'same.js': ['node_modules/react/' + outer, nested + '/' + inner] }, managerEntries: [],
    }, ['header', section(P['node_modules/react'], ['same.js']) + extra, section(other, ['same.js'])].join('\n'),
    { hasManager: false }, (dir) => dir === nested ? other : pkgInstalled(dir), owner,
    { licenseData: { ...LICENSE_DATA, prebundled } })
    expect(pair('other.js', 'retained.js').problems.length === 0, '同檔另一版保留該模組，不套到外層')
    expect(only(pair('retained.js', 'other.js'), 'react 19.1.0:'), '同檔正確版本必須有自己的補充聲明')
    expect(pair('retained.js', 'retained.js', '\n' + marker + text).problems.length === 0, '同檔雙版只套精確版本')
  }
  const green = pk(INV, NOTICES)
  expect(green.problems.length === 0 && green.expected.size === 9 && green.noLicenseFile.join() === 'embla-carousel 8.6.0(上游同版),react-remove-scroll-bar 2.3.8(SPDX MIT)',
    `全部附齊 → 綠、9 個套件、指名沒附授權檔的兩個與全文來源,實得 ${JSON.stringify({ p: green.problems, n: green.expected.size, no: green.noLicenseFile })}`)
  // 已附完整授權檔，但聲明程序不知道如何核對的情境仍須擋下。
  const bundled = (license, name = 'test-license') => {
    const info = pkg(name, '1.0.0', license, [{ file: 'LICENSE', text: 'fixture text' }])
    return judgePackages({ chunks: { 'test.js': [`node_modules/${name}/index.js`] }, managerEntries: [] },
      'THIRD-PARTY SOFTWARE NOTICES\n' + section(info, ['test.js']), { hasManager: false }, () => info, owner, { licenseData: LICENSE_DATA })
  }
  for (const license of ['AGPL-3.0-only', 'GPL-3.0-or-later', 'LGPL-2.1-only', 'MPL-2.0', 'UNKNOWN', 'MIT AND GPL-3.0-only']) {
    expect(only(bundled(license), `test-license 1.0.0:授權「${license}」`), `缺散布義務判定卻放行 ${license}`)
  }
  expect(only(bundled('GPL-3.0-only', 'axe-core'), 'axe-core 1.0.0:授權'), 'axe-core 改授權時不沿用既有處理')
  expect(bundled('MIT').problems.length === 0 && bundled('MIT AND ISC AND BSD-3-Clause').problems.length === 0, '現有套件授權及複合授權附齊 → 綠')
  const dropReact = pk(INV, NOTICES.replace(SECTIONS.react, ''))
  expect(only(dropReact, 'react 19.1.0:打包進去了'), `聲明檔拿掉 react 那一節 → 指名 react 紅,實得 ${JSON.stringify(dropReact.problems)}`)
  const dropTwa = pk(INV, NOTICES.replace(SECTIONS.twa, ''))
  expect(only(dropTwa, 'tw-animate-css 1.4.0:打包進去了'), `CSS 只來自第三方(@import "tw-animate-css")的那一節拿掉 → 指名紅,實得 ${JSON.stringify(dropTwa.problems)}`)
  const dropRdp = pk(INV, NOTICES.replace(SECTIONS.rdp, ''))
  expect(only(dropRdp, 'react-day-picker 9.11.1:打包進去了'), `只在 CSS 資產裡的 node_modules CSS 那一節拿掉 → 指名紅,實得 ${JSON.stringify(dropRdp.problems)}`)
  const rdpNoCss = pk(INV, NOTICES.replace(SECTIONS.rdp, section(P['node_modules/react-day-picker'], ['assets/DateGrid-FFFF.js'])))
  expect(rdpNoCss.problems.includes('react-day-picker 9.11.1:沒有列出它所在的建置檔 assets/date-grid-DDDD.css'), `react-day-picker 那一節漏列 CSS 檔 → 紅,實得 ${JSON.stringify(rdpNoCss.problems)}`)
  const bannerOnly = pk({ ...INV, css: { ...INV.css, 'assets/iframe-AAAA.css': ['src/other.css'] } }, NOTICES.replace(SECTIONS.tailwind, '').replace(SECTIONS.twa, ''),
    BUILD, LICENSE_DATA)
  expect(bannerOnly.problems.some((p) => p.startsWith('tailwindcss 4.3.5:打包進去了')), `CSS 帶 tailwindcss 檔頭、聲明檔沒有 tailwindcss → 紅,實得 ${JSON.stringify(bannerOnly.problems)}`)
  const strayCss = pk(INV, NOTICES, { ...BUILD, previewCss: [...BUILD.previewCss, 'assets/orphan-GGGG.css'] })
  expect(only(strayCss, 'assets/orphan-GGGG.css:建置裡的預覽 CSS 檔不在'), `預覽 CSS 檔不在模組清單 → 紅,實得 ${JSON.stringify(strayCss.problems)}`)
  const assetPkg = pk({ ...INV, assets: { 'assets/icon-HHHH.svg': ['node_modules/react/icon.svg'] } }, NOTICES)
  expect(only(assetPkg, 'react 19.1.0:沒有列出它所在的建置檔 assets/icon-HHHH.svg'), `node_modules 來的資產漏列 → 紅,實得 ${JSON.stringify(assetPkg.problems)}`)
  const editedLicense = pk(INV, NOTICES.replace(MIT, MIT.replace('Meta Platforms', 'Someone Else')))
  expect(only(editedLicense, 'react 19.1.0:沒有逐字附上它的 LICENSE'), `react 的 LICENSE 全文被改 → 紅,實得 ${JSON.stringify(editedLicense.problems)}`)
  const noNotice = pk(INV, NOTICES.replace(`----- class-variance-authority 0.7.1: NOTICE -----\n${NOTICE}`, ''))
  expect(noNotice.problems.length === 1 && noNotice.problems[0].includes('NOTICE'), `Apache-2.0 套件的 NOTICE 沒附 → 紅,實得 ${JSON.stringify(noNotice.problems)}`)
  const lieNone = pk(INV, NOTICES.replace(SECTIONS.react, section({ ...P['node_modules/react'], licenseFiles: [] }, ['assets/iframe-AAAA.js'])))
  expect(lieNone.problems.some((p) => p.includes('react 19.1.0:聲明檔說沒有授權檔')), `謊稱 react 沒附授權檔 → 紅,實得 ${JSON.stringify(lieNone.problems)}`)
  const silentNone = pk(INV, NOTICES.replace('License files: none shipped in the installed package; the license text below is reproduced from https://github.com/davidjerleke', 'License files: (omitted) https://github.com/davidjerleke'))
  expect(silentNone.problems.some((p) => p.includes('embla-carousel 8.6.0:已安裝的套件沒有授權檔')), `沒附授權檔卻沒照實寫 → 紅,實得 ${JSON.stringify(silentNone.problems)}`)
  const noUpstream = pk(INV, NOTICES.replace(EMBLA_UP, ''))
  expect(only(noUpstream, 'embla-carousel 8.6.0:套件沒附授權檔,聲明檔沒有逐字附上 licenses/ 登記的上游同版授權檔全文'), `沒附授權檔的套件缺上游全文 → 紅,實得 ${JSON.stringify(noUpstream.problems)}`)
  const upstreamAsSpdx = pk(INV, NOTICES.replace(SECTIONS.embla, section(P['node_modules/embla-carousel'], ['assets/Carousel-BBBB.js'], { substitute: { label: 'MIT (SPDX standard text)', ...LICENSE_DATA.spdx.get('MIT') } })))
  expect(upstreamAsSpdx.problems.some((p) => p.startsWith('embla-carousel 8.6.0:套件沒附授權檔,聲明檔沒有逐字附上 licenses/ 登記的上游')), `有上游同版全文卻用 SPDX 代替 → 紅,實得 ${JSON.stringify(upstreamAsSpdx.problems)}`)
  const noSource = pk(INV, NOTICES.replace('reproduced from https://github.com/davidjerleke/embla-carousel/blob/v8.6.0/LICENSE', 'reproduced from upstream'))
  expect(only(noSource, 'embla-carousel 8.6.0:沒有寫明全文來源'), `沒寫全文來源 → 紅,實得 ${JSON.stringify(noSource.problems)}`)
  const noSpdx = pk(INV, NOTICES.replace(`----- react-remove-scroll-bar 2.3.8: MIT (SPDX standard text) -----\n${SPDX_MIT}`, ''))
  expect(only(noSpdx, 'react-remove-scroll-bar 2.3.8:套件沒附授權檔、沒有同版上游授權檔,聲明檔沒有逐字附上 MIT 的 SPDX'), `SPDX 備援全文缺 → 紅,實得 ${JSON.stringify(noSpdx.problems)}`)
  const noAuthor = pk(INV, NOTICES.replace('Copyright: Copyright (c) Anton Korzunov (from package.json author)\n', ''))
  expect(only(noAuthor, 'react-remove-scroll-bar 2.3.8:用 SPDX 全文代替時要寫 package.json author'), `SPDX 備援缺 author 版權行 → 紅,實得 ${JSON.stringify(noAuthor.problems)}`)
  const noText = pk(INV, NOTICES, BUILD, { ...LICENSE_DATA, upstream: new Map(), spdx: new Map([['OFL-1.1', LICENSE_DATA.spdx.get('OFL-1.1')]]) })
  expect(noText.problems.some((p) => p.startsWith('embla-carousel 8.6.0:已安裝的套件沒有授權檔,licenses/index.json 也沒有')) && noText.problems.some((p) => p.startsWith('react-remove-scroll-bar 2.3.8:已安裝的套件沒有授權檔,licenses/index.json 也沒有')),
    `沒有任何授權全文可用 → 兩個都紅(缺全文必紅),實得 ${JSON.stringify(noText.problems)}`)
  const wrongLicense = pk(INV, NOTICES.replace('License: Apache-2.0', 'License: MIT'))
  expect(wrongLicense.problems.length === 1 && wrongLicense.problems[0].includes('Apache-2.0'), `授權欄寫錯 → 紅,實得 ${JSON.stringify(wrongLicense.problems)}`)
  const missingFile = pk({ ...INV, chunks: { ...INV.chunks, 'assets/Other-CCCC.js': ['node_modules/react/jsx-runtime.js'] } }, NOTICES)
  expect(only(missingFile, 'react 19.1.0:沒有列出它所在的建置檔 assets/Other-CCCC.js'), `漏列建置檔 → 紅,實得 ${JSON.stringify(missingFile.problems)}`)
  const extra = pk({ ...INV, chunks: { 'assets/iframe-AAAA.js': INV.chunks['assets/iframe-AAAA.js'] } }, NOTICES)
  expect(extra.problems.some((p) => p.startsWith('embla-carousel 8.6.0:聲明檔列了,建置卻沒有打包它')), `多列沒打包的套件 → 紅,實得 ${JSON.stringify(extra.problems)}`)
  const virtual = pk({ ...INV, chunks: { ...INV.chunks, 'assets/iframe-AAAA.js': [...INV.chunks['assets/iframe-AAAA.js'], '\0virtual:/some-plugin/runtime.js'] } }, NOTICES)
  expect(virtual.problems.length === 1 && virtual.problems[0].includes('認不出主人'), `認不出主人的虛擬模組 → 紅,實得 ${JSON.stringify(virtual.problems)}`)
  const outside = pk({ ...INV, managerEntries: ['../elsewhere/manager.js'] }, NOTICES)
  expect(outside.problems.length === 1 && outside.problems[0].includes('../elsewhere/manager.js'), `專案外、不在 node_modules 的路徑 → 紅,實得 ${JSON.stringify(outside.problems)}`)
  const noCore = pk(INV, NOTICES.replace(SECTIONS.storybook, ''))
  expect(only(noCore, 'storybook 10.6.9'), `有 sb-manager 卻沒有 storybook 那一節 → 紅,實得 ${JSON.stringify(noCore.problems)}`)
  const noNotices = pk(INV, null)
  expect(noNotices.problems.length === 1 && noNotices.problems[0].includes('沒有 THIRD_PARTY_NOTICES.txt'), `拿掉外掛(沒有聲明檔)→ 紅,實得 ${JSON.stringify(noNotices.problems)}`)
  expect(pk({ chunks: { 'assets/a.js': ['src/a.ts'] }, managerEntries: [] }, null, { hasManager: false, coreDir: null }).problems.length === 0, '沒有任何第三方模組、也沒有聲明檔 → 綠')
  expect(instrument(() => pk(INV, NOTICES, { ...BUILD, coreDir: null })), '儀器失效:有 sb-manager 卻解析不到 storybook')
  expect(instrument(() => judgePackages(INV, NOTICES, BUILD, pkgInstalled, () => null, { cssPackagesOf, licenseData: LICENSE_DATA })), '儀器失效:注入程式的主人解析不到')
  expect(instrument(() => pk({ ...INV, chunks: { 'assets/a.js': ['node_modules/ghost/index.js'] } }, NOTICES)), '儀器失效:清單指到的套件讀不到 package.json')
  expect(instrument(() => pk({ ...INV, css: { 'assets/x.css': ['src/missing.css'] } }, NOTICES)), '儀器失效:CSS 的 @import 追不下去')
  expect(JSON.stringify(cssImportsOf('/* @import "ignored"; */@import "tailwindcss" source(none);\n@import url(\'./a.css\');@plugin "@tailwindcss/typography";@plugin "./local.js";'))
    === JSON.stringify([{ spec: 'tailwindcss', plugin: false }, { spec: './a.css', plugin: false }, { spec: '@tailwindcss/typography', plugin: true }, { spec: './local.js', plugin: true }]),
  'cssImportsOf:去掉註解、認得字串與 url() 的 @import 和 @plugin')
  // 註解記號在字串裡、外掛在後面(BL-817 同族)。樣本用 /*.tsx:/**/*.tsx 的 /**/ 自己就是完整的註解,舊寫法也看得到
  expect(JSON.stringify(cssImportsOf('@source "../src/*.tsx";\n@plugin "@tailwindcss/typography";\n/* 說明 */')) === JSON.stringify([{ spec: '@tailwindcss/typography', plugin: true }]),
    'cssImportsOf:@source 的萬用字元後面的 @plugin 也看得到')
  // 沿 @import 找套件(真的檔案系統):下游的形狀 —— 專案 CSS @import 套件 A(style 欄位),A 再相對 @import、再 @import 套件 B(exports.style)
  // 與 D(exports 簡寫);另 @import "C/sub" 走 exports 的 `./*` 樣式。只認第一層的寫法會漏 B 與 D(實測 779cd6b1 的外掛就是這樣)。
  const fx = mkdtempSync(join(tmpdir(), 'tpn-css-'))
  try {
    const put = (path, text) => { mkdirSync(dirname(join(fx, path)), { recursive: true }); writeFileSync(join(fx, path), text) }
    put('src/project.css', '/* @import "ignored"; */\n@import "pkg-a";\n@import "pkg-c/sub";\n@import "./local.css";\n')
    put('src/local.css', '.local{}\n')
    put('node_modules/pkg-a/package.json', '{"name":"pkg-a","version":"1.0.0","style":"a.css"}')
    put('node_modules/pkg-a/a.css', '@import "./inner.css";\n@import "pkg-b";\n')
    put('node_modules/pkg-a/inner.css', '@import "pkg-d";\n')
    put('node_modules/pkg-b/package.json', '{"name":"pkg-b","version":"1.0.0","exports":{".":{"style":"./dist/b.css","import":"./index.js"}}}')
    put('node_modules/pkg-b/dist/b.css', '.b{}\n')
    put('node_modules/pkg-c/package.json', '{"name":"pkg-c","version":"1.0.0","exports":{"./*":{"style":"./css/*.css"}}}')
    put('node_modules/pkg-c/css/sub.css', '.c{}\n')
    put('node_modules/pkg-d/package.json', '{"name":"pkg-d","version":"1.0.0","exports":{"style":"./d.css"}}')
    put('node_modules/pkg-d/d.css', '.d{}\n')
    const walk = cssPackagesFrom(fx)
    const got = walk('src/project.css').sort().join()
    expect(got === 'node_modules/pkg-a,node_modules/pkg-b,node_modules/pkg-c,node_modules/pkg-d', `沿 @import 跟進套件的 CSS(下游形狀)→ A、B、C、D 都認到,實得 ${got}`)
    expect(walk('node_modules/pkg-a/a.css').sort().join() === 'node_modules/pkg-a,node_modules/pkg-b,node_modules/pkg-d', 'node_modules 裡的 CSS 模組:主人加上它再 @import 的套件')
    put('src/broken.css', '@import "pkg-missing";\n')
    expect(instrument(() => walk('src/broken.css')), '儀器失效:@import 的套件沒裝')
  } finally {
    rmSync(fx, { recursive: true, force: true })
  }
  const cand = [{ name: 'old.json', data: { chunks: { 'assets/iframe-OLD.js': [] } } }, { name: 'new.json', data: INV }]
  expect(pickInventory(cand, ['assets/Carousel-BBBB.js', 'assets/iframe-AAAA.js'])?.name === 'new.json', '模組清單:輸出檔清單對得上的那一份')
  expect(pickInventory(cand, ['assets/iframe-ZZZZ.js']) === null, '模組清單:沒有一份對得上 → null(呼叫端判儀器失效)')

  // 字型(OFL-1.1)
  const NAMES = { copyright: 'Copyright 2016 The Nunito Sans Project Authors (https://github.com/Fonthausen/NunitoSans)', family: 'Nunito Sans', version: '3.006', licenseDescription: 'This Font Software is licensed under the SIL Open Font License, Version 1.1.', licenseUrl: 'http://scripts.sil.org/OFL' }
  const FONTS = [{ path: 'nunito-sans-regular.woff2', names: NAMES }, { path: 'sb-common-assets/nunito-sans-regular.woff2', names: NAMES }, { path: 'nunito-sans-bold.woff2', names: NAMES }]
  const FONT_KEY = 'Nunito Sans (font) 3.006'
  const FONT_SECTION = [R, FONT_KEY, R, 'License: OFL-1.1', `Copyright: ${NAMES.copyright}`, 'Files in this build: nunito-sans-bold.woff2, nunito-sans-regular.woff2', 'License files: none shipped with the font files; …', '', `----- ${FONT_KEY}: OFL-1.1 (SPDX standard text) -----`, OFL].join('\n')
  const FN = `${NOTICES}\n${FONT_SECTION}`
  const fo = (fonts, notices) => judgeFonts(fonts, notices, LICENSE_DATA.spdx)
  expect(fo(FONTS, FN).length === 0 && pk(INV, FN).problems.length === 0, `字型附齊 → 綠(套件判定也不把字型那一節當套件),實得 ${JSON.stringify([fo(FONTS, FN), pk(INV, FN).problems])}`)
  const noFont = fo(FONTS, NOTICES)
  expect(noFont.length === 1 && noFont[0].startsWith(`${FONT_KEY}:建置裡有這個字型`), `字型那一節拿掉 → 紅,實得 ${JSON.stringify(noFont)}`)
  const noFontCopyright = fo(FONTS, FN.replace(`Copyright: ${NAMES.copyright}\n`, ''))
  expect(noFontCopyright.length === 1 && noFontCopyright[0].includes('版權行'), `字型缺 name 表的版權行 → 紅,實得 ${JSON.stringify(noFontCopyright)}`)
  const noOfl = fo(FONTS, FN.replace(OFL, ''))
  expect(noOfl.length === 1 && noOfl[0].includes('OFL-1.1 全文'), `字型缺 OFL 全文 → 紅,實得 ${JSON.stringify(noOfl)}`)
  const fontUnlisted = fo([...FONTS, { path: 'nunito-sans-italic.woff2', names: NAMES }], FN)
  expect(fontUnlisted.length === 1 && fontUnlisted[0].includes('沒有列出字型檔 nunito-sans-italic.woff2'), `字型檔漏列 → 紅,實得 ${JSON.stringify(fontUnlisted)}`)
  const fontStale = fo([], FN)
  expect(fontStale.length === 1 && fontStale[0].includes('建置裡卻沒有它的檔'), `聲明檔列了建置裡沒有的字型 → 紅,實得 ${JSON.stringify(fontStale)}`)
  const fontUnknown = fo([{ path: 'x.woff2', names: { ...NAMES, family: 'Other', licenseDescription: 'All rights reserved', licenseUrl: '' } }], FN.replace(FONT_KEY, 'Other (font) 3.006').replaceAll(FONT_KEY, 'Other (font) 3.006'))
  expect(fontUnknown.length === 1 && fontUnknown[0].includes('不是 OFL-1.1'), `字型授權認不出 → 紅,實得 ${JSON.stringify(fontUnknown)}`)
  expect(fo(FONTS, null).length === 1, '有字型、沒有聲明檔 → 紅')

  // 專案聲明 + 措辭
  const PROJECT = [{ path: 'packages/design-system/THIRD_PARTY_NOTICES.md', text: '# Third-party notices\n\nCopyright (c) 2023 shadcn\n' }]
  const WITH_PROJECT = `${FN}\n${R}\n@qijenchen/design-system: third-party material\n${R}\nIncluded from: packages/design-system/THIRD_PARTY_NOTICES.md\n\n${PROJECT[0].text}`
  expect(judgeProjectNotices(PROJECT, WITH_PROJECT).length === 0 && pk(INV, WITH_PROJECT).problems.length === 0 && fo(FONTS, WITH_PROJECT).length === 0,
    '專案聲明逐字併入 → 綠(也不被當成套件或字型)')
  const noProject = judgeProjectNotices(PROJECT, FN)
  expect(noProject.length === 1 && noProject[0].startsWith('packages/design-system/THIRD_PARTY_NOTICES.md:'), `專案聲明沒併入 → 紅,實得 ${JSON.stringify(noProject)}`)
  expect(judgeProjectNotices([], FN).length === 0, '下游沒有專案聲明檔 → 不要求')
  const claim = judgeProjectNotices([], FN.replace('THIRD-PARTY SOFTWARE NOTICES\n', "THIRD-PARTY SOFTWARE NOTICES\nCode in this build that is not listed here is the Storybook author's own.\n"))
  expect(claim.length === 1 && claim[0].includes('證明不了'), `聲明檔宣稱「沒列的都是作者自己的」→ 紅,實得 ${JSON.stringify(claim)}`)
  return fails
}

function main() {
  const args = process.argv.slice(2)
  if (args.includes('--selftest')) {
    const fails = selftest()
    if (fails.length) { console.error(`✗ storybook-third-party-notices selftest:\n  ${fails.join('\n  ')}`); process.exit(1) }
    console.log('✓ storybook-third-party-notices selftest:套件(JS / CSS / Tailwind 檔頭 / 資產 / 授權全文與上游、SPDX 備援)、字型、專案聲明與 axe 各面各紅,附齊與沒有第三方各綠,儀器失效不讀成通過')
    return
  }
  const staticDir = resolve(ROOT, args.find((a) => a.startsWith('--static='))?.slice('--static='.length) ?? 'storybook-static')
  requireFreshStorybookBuild(staticDir, PLUGIN_SOURCES)
  try {
    const js = listFiles(staticDir, /\.m?js$/).map(({ path, abs }) => ({ path, text: readFileSync(abs, 'utf8') }))
    const axeFiles = findAxeFiles(js)
    const noticesPath = join(staticDir, THIRD_PARTY_NOTICES_FILE)
    const notices = existsSync(noticesPath) ? readFileSync(noticesPath, 'utf8') : null
    const problems = judge(axeFiles, notices, axeFiles.length ? installedAxe(ROOT) : () => { throw new InstrumentError('不該被呼叫') })

    const previewFiles = js.map((f) => f.path).filter((p) => !NON_PREVIEW_DIRS.test(p))
    const css = listFiles(staticDir, /\.css$/)
    const previewCss = css.filter((f) => !NON_PREVIEW_DIRS.test(f.path))
    const tailwindCss = previewCss.filter((f) => TAILWIND_BANNER.test(readFileSync(f.abs, 'utf8'))).map((f) => f.path)
    const licenseData = loadLicenseData(ROOT)
    const fonts = listFiles(staticDir, FONT_FILE).map(({ path, abs }) => ({ path, names: readFontNames(readFileSync(abs), path) }))
    const projectNotices = PROJECT_NOTICES.map((path) => {
      if (!existsSync(join(ROOT, path))) throw new InstrumentError(`缺少專案聲明 ${path}`)
      return { path, text: readFileSync(join(ROOT, path), 'utf8') }
    })
    const invDir = join(ROOT, INVENTORY_DIR)
    const candidates = existsSync(invDir) ? readdirSync(invDir).filter((f) => f.endsWith('.json')).map((name) => ({ name, data: JSON.parse(readFileSync(join(invDir, name), 'utf8')) })) : []
    const inventory = pickInventory(candidates, previewFiles.filter((p) => !MANAGER_DIRS.test(p)))?.data ?? null
    const hasManager = existsSync(join(staticDir, 'sb-manager'))
    let summary = ''
    if (!inventory) {
      if (notices != null) throw new InstrumentError(`有 ${THIRD_PARTY_NOTICES_FILE},${INVENTORY_DIR}/ 卻沒有一份模組清單的輸出檔 = 這份建置的 ${previewFiles.length} 個預覽 .js(清單過期,或建置不是在這個專案根目錄跑的)`)
      problems.push(`建置根目錄沒有 ${THIRD_PARTY_NOTICES_FILE},也沒有外掛的模組清單 —— 共用 preset 的 third-party-notices 外掛沒有載入(預覽 ${previewFiles.length} 個 .js${hasManager ? '、管理介面 sb-manager/' : ''}、${fonts.length} 個字型檔都是對外散布的檔)`)
    } else {
      const resolve_ = resolveFrom(ROOT)
      const result = judgePackages(inventory, notices, { hasManager, coreDir: resolve_('storybook'), tailwindCss, previewCss: previewCss.map((f) => f.path) },
        installedPackage(ROOT), resolve_, { cssPackagesOf: cssPackagesFrom(ROOT), licenseData })
      problems.push(...result.problems)
      const fontFamilies = [...new Set(fonts.map((f) => `${f.names.family} ${f.names.version}`))]
      summary = `${result.expected.size} 個第三方套件、${fontFamilies.length} 個字型(${fontFamilies.join(', ') || '無'};${fonts.length} 個檔)、${projectNotices.length} 份專案聲明都有完整的一節;`
        + `套件沒附授權檔、改附上游或 SPDX 全文 ${result.noLicenseFile.length} 個:${result.noLicenseFile.join(', ') || '無'}`
    }
    if (hasManager) {
      const runtime = join(staticDir, 'sb-manager/globals-runtime.js')
      if (!existsSync(runtime)) problems.push('缺少 sb-manager/globals-runtime.js')
      else problems.push(...judgePrebundledManager(readFileSync(runtime), notices, licenseData.manager))
    }
    problems.push(...judgeFonts(fonts, notices, licenseData.spdx), ...judgeProjectNotices(projectNotices, notices))
    if (problems.length) {
      console.error(`✗ storybook-third-party-notices:第三方授權義務或聲明未能核對(${problems.length} 條):`)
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
if (isDirectRun(import.meta.url)) main()
