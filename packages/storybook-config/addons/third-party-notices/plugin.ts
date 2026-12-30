// 第三方授權聲明外掛(Vite / Rollup 建置外掛;由同資料夾的 preset.ts 經共用 preset 的 sharedAddons 載入)
//
// 為什麼有這支:建好的 Storybook 靜態站一部署,就是把打包進去的每一個第三方套件(Executable Form)與字型散布給每個訪客。
//   · MIT / ISC / BSD 要求版權聲明與授權聲明隨所有複本附上;Apache-2.0 要給授權全文,套件帶 NOTICE 時要附上其中的歸屬聲明;
//   · axe-core(@storybook/addon-a11y 帶進來)是 MPL-2.0:第 3.2(a) 條要告訴收到的人怎麼取得原始碼、第 3.4 條不得移除授權聲明
//     (條文 https://www.mozilla.org/en-US/MPL/2.0/,純文字版 https://www.mozilla.org/media/MPL/2.0/index.txt);
//   · 字型(storybook 帶的 Nunito Sans)是 OFL-1.1:第 2 條每份複本要帶版權聲明與授權全文。
//   壓縮後大多數套件的授權註解都不見了(BL-417 實測只剩 7 個檔留著),站上原本也沒有任何聲明檔。
//   規則正本:packages/design-system/ds-canonical/references/third-party-licenses.md。
//
// 做的事,資料全部在建置當下從「實際被打包進去的那一份」讀(清單、版本、授權、版權都不寫死):
//   (1) JS:逐個輸出檔列出真的有程式進到產物的模組(renderedLength > 0),由模組路徑最後一段 node_modules/<套件> 認套件;
//       Vite 自己注入的輔助程式(\0vite/…、commonjsHelpers)算 vite,builder-vite 的進入點算 @storybook/builder-vite。
//   (2) CSS:每個輸出檔的 CSS 模組(不看 renderedLength:CSS 抽成獨立資產,JS 那邊長度是 0)對到它所在的 CSS 資產
//       (chunk.viteMetadata.importedCss);node_modules 裡的 CSS 歸那個套件,每個 CSS 模組再沿 @import / @plugin 找:
//       `@import "tailwindcss"`、`@import "tw-animate-css"`、`@plugin "<套件>"` 這類由 Tailwind 編譯器直接內嵌或產生、
//       Vite 模組圖看不到的第三方 CSS 歸那個套件,並跟進那個套件被指到的 CSS 檔(它再 @import 的也一起被內嵌);
//       輸出 CSS 帶 `/*! tailwindcss v` 檔頭的也歸 tailwindcss。
//   (3) 其他資產(字型、圖片…):Rollup 的 originalFileNames 在 node_modules 裡就歸那個套件。
//   (4) 字型:建置資產裡的字型與 storybook 套件 assets/ 底下的字型(Storybook 自己複製進建置,不經 Vite),
//       讀字型 name 表的版權(nameID 0)、名稱、版本、授權說明(nameID 13 / 14),一個字族一節。
//   (5) 管理介面(manager):Storybook 另外建、不經 Vite,但同樣散布 —— storybook 本體(sb-manager/)與每個外掛的
//       manager 入口(由 preset.ts 從 Storybook 的 managerEntries 傳進來)所屬的套件也列進去。
//   (6) 在建置輸出根目錄寫 THIRD_PARTY_NOTICES.txt:每個套件 / 字型的名稱、版本、授權、版權行、在建置裡的檔、原始碼位置,
//       以及授權全文 —— 套件自帶的授權檔與 NOTICE 檔逐字全文;套件沒附授權檔時,用 licenses/ 裡上游同版 git tag 的授權檔,
//       沒有同版的就用 package.json 授權欄的 SPDX 標準全文(版權行取 package.json author),並在那一節寫明全文來源。
//       專案用 extraNotices 選項交來的聲明檔(專案原始碼裡照抄 / 改寫的第三方程式)逐字併在最後。
//   (7) axe-core(MPL-2.0)另外:含 axe 的檔最前面加一行原始碼位置(GitHub 對應版本的 tag + npm 該版頁面),原檔頭一字不動。
//   (8) 把 (1)–(3)(5) 的原始資料寫到 node_modules/.cache/qijenchen-third-party-notices/,不進建置產物;
//       DS 的 CI 閘拿它自己重新認套件,跟聲明檔對 —— 外掛認錯或漏列,閘量得出來。
// 資料不全或自動核對不了(授權不在清單、沒有全文、字型沒寫授權、同套件兩份內容不同、@import 找不到主人…):
//   · 使用端(預設):印警告、照樣建得出來,聲明檔開頭與那一節寫明「需要人工確認」。原本建得起來的產品,不能因為升版或多裝一個套件就建不起來;
//     別家的預設也不中止:rollup-plugin-license 授權不合時「will print a warning to the console」,failOnUnlicensed / failOnViolation
//     「default is `false`」(https://github.com/mjeanroy/rollup-plugin-license/blob/master/README.md);license-webpack-plugin 的
//     unacceptableLicenseTest(「error out on unacceptable license」)「default: disabled」
//     (https://github.com/xz64/license-webpack-plugin/blob/master/DOCUMENTATION.md)。2026-12-27 讀原文。
//   · DS 自己出貨(strict: true,見 .storybook/main.ts):中止建置並指名原因。
// 套件只是沒寫版權人(有授權、有標準全文)→ 兩邊都不中止,照實寫「套件沒有提供版權行」。
// 兩邊都中止的只有一種:extraNotices 指的檔不在(專案自己設錯,不是第三方資料的問題)。
// 後面的外掛把輸出的聲明檔換掉、截短或刪掉:strict 中止;使用端印警告(不改寫別人換上的檔)。產品的 `Verify consumer` 另外擋沒有聲明檔、是空的。
//
// 為什麼在 generateBundle 做:這時壓縮已經做完,加的那一行不會再被任何壓縮器搬動或刪掉,
// 而且每個模組實際留在產物裡的長度(renderedLength)已經算好;檔名雜湊另由 augmentChunkHash 把那一行算進去,內容變了檔名就跟著變。
// 有 sourcemap 時把對照表整體下移一行(mappings 前面補一個 `;`),行號仍然對得上。
//
// 檢查:DS 的 CI 在建好的 storybook-static 上跑 scripts/gates/browser/storybook-third-party-notices-invariant.mjs。
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { brotliDecompressSync, inflateSync } from 'node:zlib'

/** 聲明檔檔名(建置輸出根目錄)。與 scripts/gates/browser/storybook-third-party-notices-invariant.mjs 同名常數必須同值。 */
export const THIRD_PARTY_NOTICES_FILE = 'THIRD_PARTY_NOTICES.txt'
/** 模組原始資料的位置(相對專案根目錄;不進建置產物)。與閘的同名常數必須同值。 */
export const INVENTORY_DIR = 'node_modules/.cache/qijenchen-third-party-notices'
/** 管理介面那一份在聲明檔裡的「檔」寫法。 */
export const MANAGER_FILES = 'Storybook manager UI (sb-manager/, sb-addons/)'

/** 只認 axe-core 的主程式檔;id 可能帶 Vite / commonjs 外掛加的 `\0` 前綴或 `?commonjs-…` 後綴。 */
const AXE_MODULE_ID = /((?:[A-Za-z]:)?[\\/].*[\\/]node_modules[\\/]axe-core)[\\/]axe(?:\.min)?\.js(?:[?#].*)?$/

/** 被打包的那一份 axe-core 套件資料夾;不是 axe-core 主程式的模組回 null。 */
export function axePackageDir(moduleId: string): string | null {
  return AXE_MODULE_ID.exec(moduleId)?.[1] ?? null
}

/** 模組 id 去掉外掛加的 `\0` 前綴與 `?…` / `#…` 後綴。 */
export const cleanModuleId = (id: string) => id.replace(/^\0+/, '').replace(/[?#].*$/, '')

/** 路徑最後一段 node_modules/<套件>(含 @scope)= 套件資料夾(greedy 的 `.*` 讓它落在最後一個 node_modules)。 */
const PACKAGE_DIR = /^(.*[\\/]node_modules[\\/](?:@[^\\/]+[\\/])?[^\\/]+)(?:[\\/]|$)/

/** CSS 模組:抽成獨立 CSS 資產的那種(`?inline` / `?url` / `?raw` 是 JS 字串,照 JS 算)。 */
const CSS_MODULE = /\.(?:css|less|sass|scss|styl|stylus|pcss|postcss|sss)$/
export const isCssModule = (id: string) => !/[?&](?:inline|url|raw)(?:[&=]|$)/.test(id) && CSS_MODULE.test(cleanModuleId(id))
/** 字型檔。 */
export const FONT_FILE = /\.(?:woff2?|ttf|otf)$/i
/** Tailwind 編譯後輸出 CSS 的檔頭(壓縮器保留 `/*!` 註解)。 */
const TAILWIND_BANNER = /\/\*! tailwindcss v/

/** Vite 注入、沒有實體路徑的輔助程式 → 由哪個套件出的程式(@rollup/plugin-commonjs 打包在 vite 裡,授權在 vite 的 LICENSE.md)。 */
const VIRTUAL_OWNERS: readonly [RegExp, string][] = [
  [/^vite\//, 'vite'],
  [/^commonjsHelpers\.js$/, 'vite'],
  // @storybook/builder-vite 產生的預覽進入點與膠水程式(virtual:/@storybook/builder-vite/…)
  [/^virtual:\/@storybook\/builder-vite\//, '@storybook/builder-vite'],
]

/**
 * 模組 id → 套件資料夾;第一方原始碼(不在 node_modules)與認不出的虛擬模組回 null。
 * 認得出主人、卻找不到它安裝在哪的虛擬模組丟錯(呼叫端讓建置失敗):那段程式確實散布出去了,不能默默不列。
 */
export function packageDirOf(id: string, resolvePackage: (name: string) => string | null): string | null {
  const path = cleanModuleId(id)
  if (isAbsolute(path)) return PACKAGE_DIR.exec(path)?.[1] ?? null
  const owner = VIRTUAL_OWNERS.find(([re]) => re.test(path))?.[1]
  if (!owner) return null
  const dir = resolvePackage(owner)
  if (!dir) throw new Error(`模組 ${path} 是 ${owner} 的程式,卻找不到已安裝的 ${owner}(從專案根目錄與 storybook 的位置都解析不到)`)
  return dir
}

/** 從 fromDir 往上找 node_modules/<name>/package.json(不經 exports,有些套件的 exports 不開放 package.json)。 */
export function findPackageDir(name: string, fromDir: string): string | null {
  for (let dir = fromDir; ; dir = dirname(dir)) {
    const candidate = join(dir, 'node_modules', name)
    if (existsSync(join(candidate, 'package.json'))) return candidate
    if (dirname(dir) === dir) return null
  }
}

/**
 * CSS 原始碼裡的 @import 與 Tailwind 的 @plugin(去掉註解;url() 與字串兩種寫法)。
 * @plugin 載入的 JS 外掛在編譯時產生 CSS:裸名稱 = 第三方套件;相對路徑是專案自己的外掛,不是 CSS,不跟進去。
 */
export const cssImportsOf = (css: string) => {
  // 字串先留著再去註解:@source "../src/*.tsx" 裡的 /* 不是註解,不留的話後面的 @plugin 會一起不見
  const text = css.replace(/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|\/\*[\s\S]*?\*\//g, '$1')
  return [
    ...[...text.matchAll(/@import\s+(?:url\(\s*)?(["'])([^"']+)\1/g)].map((m) => m[2]),
    ...[...text.matchAll(/@plugin\s+(["'])([^"']+)\1/g)].map((m) => m[2]).filter((spec) => !spec.startsWith('.') && !spec.startsWith('/')),
  ]
}

const isFile = (path: string) => existsSync(path) && statSync(path).isFile()

/**
 * 套件裡被 `@import "<套件>/<子路徑>"` 指到的 CSS 檔:先查 package.json exports(條件取 style → import → default,
 * 支援單一 `*` 的子路徑樣式),沒有 exports 時子路徑直接對到檔、沒有子路徑用 style 欄位。解析不到回 null
 * (呼叫端照樣列那個套件,只是追不到它再 @import 的東西)。
 */
export function resolvePackageCss(dir: string, subpath: string): string | null {
  const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as { style?: unknown; exports?: unknown }
  const pick = (target: unknown): string | null => {
    if (typeof target === 'string') return target
    if (target && typeof target === 'object' && !Array.isArray(target)) {
      for (const condition of ['style', 'import', 'default']) {
        const found = pick((target as Record<string, unknown>)[condition])
        if (found) return found
      }
    }
    return null
  }
  const key = subpath ? `./${subpath}` : '.'
  let rel: string | null = null
  const exp = pkg.exports
  if (exp !== undefined) {
    const map = exp && typeof exp === 'object' && !Array.isArray(exp) && Object.keys(exp).some((k) => k.startsWith('.'))
      ? (exp as Record<string, unknown>)
      : { '.': exp }
    if (key in map) rel = pick(map[key])
    else {
      for (const [pattern, target] of Object.entries(map)) {
        const star = pattern.indexOf('*')
        if (star < 0 || !key.startsWith(pattern.slice(0, star)) || !key.endsWith(pattern.slice(star + 1))) continue
        const value = pick(target)
        if (value) { rel = value.replace('*', key.slice(star, key.length - (pattern.length - star - 1))); break }
      }
    }
  }
  if (!rel) rel = subpath || (typeof pkg.style === 'string' ? pkg.style : null)
  if (!rel) return null
  const path = resolve(dir, rel)
  return isFile(path) ? path : isFile(`${path}.css`) ? `${path}.css` : null
}

/**
 * 一個 CSS 檔內容的主人(在 node_modules 就是那個套件)加上沿 @import / @plugin 找到的每一個第三方套件:
 * 相對路徑的 @import 跟進去;裸名稱 = 套件(由 Tailwind / postcss 內嵌),而且再跟進那個套件被指到的 CSS 檔,
 * 因為它自己 @import 的東西也一起被內嵌(例:下游 `@import "@qijenchen/design-system/styles/tokens"` → tokens.css 再
 * `@import "tw-animate-css"`)。找不到檔或套件就丟錯:那段 CSS 確實進了產物,不能默默不列。
 */
export function cssImportPackages(file: string, resolvePackage: (name: string, fromDir: string) => string | null, seen = new Set<string>()): Set<string> {
  const out = new Set<string>()
  if (seen.has(file)) return out
  seen.add(file)
  const own = PACKAGE_DIR.exec(file)?.[1]
  if (own) out.add(own)
  for (const spec of cssImportsOf(readFileSync(file, 'utf8'))) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(spec)) continue // http: / data: 之類,不是打包進來的檔
    if (spec.startsWith('.') || spec.startsWith('/')) {
      const target = resolve(dirname(file), spec)
      const path = isFile(target) ? target : isFile(`${target}.css`) ? `${target}.css` : null
      if (!path) throw new Error(`${file} 的 @import "${spec}" 找不到檔`)
      for (const dir of cssImportPackages(path, resolvePackage, seen)) out.add(dir)
      continue
    }
    const parts = spec.split('/')
    const name = spec.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0]
    const dir = resolvePackage(name, dirname(file))
    if (!dir) throw new Error(`${file} 的 @import "${spec}" 找不到已安裝的 ${name}`)
    out.add(dir)
    const css = resolvePackageCss(dir, parts.slice(spec.startsWith('@') ? 2 : 1).join('/'))
    if (css) for (const inner of cssImportPackages(css, resolvePackage, seen)) out.add(inner)
  }
  return out
}

// ── 授權全文的備援(licenses/index.json;DS 的閘讀同一份)──

interface LicenseDataIndex {
  prebundled: { name: string; version: string; module: string; sha256: string; file: string; noticeSha256: string }
  manager: { version: string; sha256: string; file: string; noticeSha256: string }
  noticeLicenses: string[]
  upstream: { packages: string[]; version: string; file: string; source: string; retrieved: string }[]
  spdx: Record<string, { file: string; source: string; retrieved: string }>
}
export interface LicenseData {
  prebundled?: LicenseDataIndex['prebundled'] & { text: string }
  manager?: LicenseDataIndex['manager'] & { text: string }
  /** 既有聲明程序有處理的套件授權表示式。特殊義務另驗(如 axe-core)。 */
  noticeLicenses: ReadonlySet<string>
  /** `name@version` → 上游同版 git tag 的授權檔 */
  upstream: Map<string, { text: string; source: string; retrieved: string }>
  /** SPDX id → 標準全文 */
  spdx: Map<string, { text: string; source: string; retrieved: string }>
}

/** licenses/ 資料夾:原始碼(addons/third-party-notices/licenses)與建置後(dist/addons/third-party-notices → 套件根目錄的 addons/…)兩種位置。 */
function licenseDataDir(): string {
  const here = dirname(fileURLToPath(import.meta.url))
  for (const dir of [join(here, 'licenses'), resolve(here, '../../../addons/third-party-notices/licenses')]) {
    if (existsSync(join(dir, 'index.json'))) return dir
  }
  throw new Error(`找不到授權全文資料夾 licenses/index.json(從 ${here} 找)`)
}

export function loadLicenseData(dir = licenseDataDir()): LicenseData {
  const index = JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8')) as LicenseDataIndex
  const read = (file: string) => readFileSync(join(dir, file), 'utf8')
  const upstream = new Map<string, { text: string; source: string; retrieved: string }>()
  for (const entry of index.upstream) {
    const text = read(entry.file)
    for (const name of entry.packages) upstream.set(`${name}@${entry.version}`, { text, source: entry.source, retrieved: entry.retrieved })
  }
  const spdx = new Map(Object.entries(index.spdx).map(([id, entry]) => [id, { text: read(entry.file), source: entry.source, retrieved: entry.retrieved }]))
  const manager = { ...index.manager, text: read(index.manager.file) }
  const prebundled = { ...index.prebundled, text: read(index.prebundled.file) }
  return { noticeLicenses: new Set(index.noticeLicenses), upstream, spdx, manager, prebundled }
}

export interface LicenseFile { file: string; text: string }
/** 套件沒附授權檔時代替它的全文與來源。 */
export interface SubstituteLicense { kind: 'upstream' | 'spdx'; label: string; text: string; source: string; retrieved: string }
export interface PackageNotice {
  /** 需要人工確認的事(寫進聲明檔;空 = 都核對過) */
  review: string[]
  /** 用標準全文代替、套件又沒寫作者:沒有版權行可附 */
  noCopyrightLine: boolean
  dir: string
  name: string
  version: string
  license: string
  copyrights: string[]
  source: string[]
  licenseFiles: LicenseFile[]
  noticeFiles: LicenseFile[]
  substitute: SubstituteLicense | null
}

const LICENSE_NAME = /^(?:licen[cs]e|copying)(?:[.\-_].*)?$/i
const NOTICE_NAME = /^(?:notice|third[._ -]?party[._ -]?notices?)(?:[.\-_].*)?$/i
/** 授權範本裡的空白欄位(Apache-2.0 附錄的「Copyright [yyyy] [name of copyright owner]」、SPDX 的 <year>)不是真的版權行。 */
const TEMPLATE_COPYRIGHT = /\[yyyy\]|\{yyyy\}|<year>|\[year\]|<dates>/i
/** 版權行:「Copyright」後面接 (c) / © / 年份 / 大寫開頭的名字;授權條文裡的「copyright notice …」「copyright license …」不算。 */
const COPYRIGHT_LINE = /^(?:Copyright|COPYRIGHT)\s*(?:\([cC]\)|©|\d|[A-Z])|^(?:\([cC]\)|©)\s*\d/

const copyrightLinesOf = (texts: string[]) => [...new Set(texts.flatMap((text) => text.split(/\r?\n/))
  .map((line) => line.trim().replace(/^[*#/\s]+/, ''))
  .filter((line) => COPYRIGHT_LINE.test(line) && !TEMPLATE_COPYRIGHT.test(line)))]

function rootFiles(dir: string, re: RegExp): LicenseFile[] {
  return readdirSync(dir)
    .filter((file) => re.test(file) && statSync(join(dir, file)).isFile())
    .sort()
    .map((file) => ({ file, text: readFileSync(join(dir, file), 'utf8') }))
}

const repositoryUrl = (repository: unknown) => {
  const raw = typeof repository === 'string' ? repository : (repository as { url?: string } | undefined)?.url ?? ''
  const github = /github\.com[/:]([^/]+)\/([^/#]+?)(?:\.git)?(?:#.*)?$/.exec(raw) ?? /^github:([^/]+)\/([^/#]+)/.exec(raw) ?? /^([\w.-]+)\/([\w.-]+)$/.exec(raw)
  if (github) return `https://github.com/${github[1]}/${github[2]}`
  return /^https?:\/\//.test(raw) ? raw.replace(/^git\+/, '').replace(/\.git$/, '') : ''
}

const licenseOf = (pkg: { license?: unknown; licenses?: unknown }) => {
  if (typeof pkg.license === 'string') return pkg.license
  if (pkg.license && typeof (pkg.license as { type?: unknown }).type === 'string') return (pkg.license as { type: string }).type
  if (Array.isArray(pkg.licenses)) return pkg.licenses.map((l) => (typeof l === 'string' ? l : (l as { type?: string }).type ?? '?')).join(' OR ')
  return 'UNKNOWN (package.json has no license field)'
}

/** package.json author 的名字(字串寫法「Name <email> (url)」只取名字)。 */
export const authorNameOf = (author: unknown): string | null => {
  const raw = typeof author === 'string' ? author : (author as { name?: unknown } | undefined)?.name
  if (typeof raw !== 'string') return null
  const name = raw.replace(/<[^>]*>/g, '').replace(/\([^)]*\)/g, '').trim()
  return name || null
}

/**
 * 從套件資料夾讀出聲明需要的資料。資料不全時:strict 丟錯(呼叫端讓建置失敗),否則記進 review、能寫多少寫多少。
 */
export function readPackageNotice(dir: string, licenseData: LicenseData, strict = false): PackageNotice {
  const review: string[] = []
  const problem = (error: string, reason: string) => {
    if (strict) throw new Error(error)
    review.push(reason)
  }
  const pkgPath = join(dir, 'package.json')
  let raw: { name?: string; version?: string; license?: unknown; licenses?: unknown; repository?: unknown; author?: unknown } = {}
  if (existsSync(pkgPath)) raw = JSON.parse(readFileSync(pkgPath, 'utf8')) as typeof raw
  else problem(`找不到 ${pkgPath}:認不出這個被打包的套件,不能出聲明`, 'the installed package has no package.json')
  if (existsSync(pkgPath) && (!raw.name || !raw.version)) problem(`${pkgPath} 沒有 name / version`, 'package.json has no name or version')
  const folder = /[\\/]node_modules[\\/]((?:@[^\\/]+[\\/])?[^\\/]+)$/.exec(dir)?.[1].split(sep).join('/')
  const pkg = { ...raw, name: raw.name || folder || basename(dir), version: raw.version || '(unknown version)' }
  const license = licenseOf(pkg)
  // 只判實際進入產物的套件。個別授權的特別處理不能外推給別的套件或任意複合表示式。
  if (!licenseData.noticeLicenses.has(license) && !(pkg.name === 'axe-core' && license === EXPECTED_AXE_LICENSE)) {
    problem(`${pkg.name}@${pkg.version} (${license}) 的散布義務超出目前可自動核對的範圍，請先確認權利及義務或替換相依`,
      `its license, ${license}, is not one that can be checked automatically; confirm that you may redistribute it and what that requires`)
  }
  const licenseFiles = rootFiles(dir, LICENSE_NAME)
  const noticeFiles = rootFiles(dir, NOTICE_NAME)
  let substitute: SubstituteLicense | null = null
  let copyrights = copyrightLinesOf([...licenseFiles, ...noticeFiles].map((f) => f.text))
  if (licenseFiles.length === 0) {
    const upstream = licenseData.upstream.get(`${pkg.name}@${pkg.version}`)
    const spdx = licenseData.spdx.get(license)
    if (upstream) {
      substitute = { kind: 'upstream', label: 'LICENSE (upstream, same version)', ...upstream }
      copyrights = [...new Set([...copyrightLinesOf([upstream.text]), ...copyrights])]
    } else if (spdx) {
      substitute = { kind: 'spdx', label: `${license} (SPDX standard text)`, ...spdx }
      const author = authorNameOf(pkg.author)
      if (author) copyrights = [...new Set([`Copyright (c) ${author} (from package.json author)`, ...copyrights])]
    }
  }
  if (licenseFiles.some((f) => !f.text.trim()) || (!licenseFiles.length && !substitute?.text.trim())) {
    problem(`${pkg.name}@${pkg.version} 缺少授權全文，請提供同版上游授權檔`, 'no license text is available for it; obtain it from the source below')
  }
  const repo = repositoryUrl(pkg.repository)
  return {
    review,
    noCopyrightLine: substitute?.kind === 'spdx' && copyrights.length === 0,
    dir,
    name: pkg.name,
    version: pkg.version,
    license,
    copyrights,
    source: [...(repo ? [repo] : []), `https://www.npmjs.com/package/${pkg.name}/v/${pkg.version}`],
    licenseFiles,
    noticeFiles,
    substitute,
  }
}

// ── 字型:name 表(TrueType / OpenType、WOFF、WOFF2)──

const WOFF2_KNOWN_TAGS = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC', 'JSTF', 'MATH', 'CBDT', 'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix', 'acnt', 'avar', 'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar', 'gvar', 'hsty', 'just', 'lcar', 'mort', 'morx', 'opbd', 'prop', 'trak', 'Zapf', 'Silf', 'Glat', 'Gloc', 'Feat', 'Sill']

function base128(buf: Uint8Array, at: number): [number, number] {
  let value = 0
  for (let i = 0; i < 5; i++) {
    const byte = buf[at + i]
    value = (value * 128) + (byte & 0x7f)
    if (!(byte & 0x80)) return [value, at + i + 1]
  }
  throw new Error('WOFF2 的 UIntBase128 超過 5 位元組')
}

function nameTableOf(font: Buffer): Buffer {
  const signature = font.toString('latin1', 0, 4)
  if (signature === 'wOF2') {
    const numTables = font.readUInt16BE(12)
    const compressedLength = font.readUInt32BE(20)
    let at = 48
    const tables: { tag: string; length: number }[] = []
    for (let i = 0; i < numTables; i++) {
      const flags = font[at++]
      let tag = WOFF2_KNOWN_TAGS[flags & 0x3f]
      if ((flags & 0x3f) === 63) { tag = font.toString('latin1', at, at + 4); at += 4 }
      let length: number
      ;[length, at] = base128(font, at)
      const version = (flags >> 6) & 3
      const transformed = tag === 'glyf' || tag === 'loca' ? version === 0 : version !== 0
      if (transformed) [length, at] = base128(font, at)
      tables.push({ tag, length })
    }
    const data = brotliDecompressSync(font.subarray(at, at + compressedLength))
    let offset = 0
    for (const table of tables) {
      if (table.tag === 'name') return data.subarray(offset, offset + table.length)
      offset += table.length
    }
  } else if (signature === 'wOFF') {
    for (let i = 0; i < font.readUInt16BE(12); i++) {
      const entry = 44 + i * 20
      if (font.toString('latin1', entry, entry + 4) !== 'name') continue
      const offset = font.readUInt32BE(entry + 4)
      const compressed = font.readUInt32BE(entry + 8)
      const raw = font.subarray(offset, offset + compressed)
      return compressed < font.readUInt32BE(entry + 12) ? inflateSync(raw) : raw
    }
  } else {
    for (let i = 0; i < font.readUInt16BE(4); i++) {
      const entry = 12 + i * 16
      if (font.toString('latin1', entry, entry + 4) === 'name') return font.subarray(font.readUInt32BE(entry + 8), font.readUInt32BE(entry + 8) + font.readUInt32BE(entry + 12))
    }
  }
  throw new Error('字型裡找不到 name 表')
}

export interface FontNames { copyright: string; family: string; version: string; licenseDescription: string; licenseUrl: string }

/** 字型 name 表的版權(0)、字族(16 → 1)、版本(5)、授權說明(13)、授權網址(14);同一個 nameID 優先取 Windows 英文。 */
export function readFontNames(font: Buffer): FontNames {
  const table = nameTableOf(font)
  const count = table.readUInt16BE(2)
  const stringsAt = table.readUInt16BE(4)
  const found = new Map<number, { text: string; rank: number }>()
  for (let i = 0; i < count; i++) {
    const record = 6 + i * 12
    const platform = table.readUInt16BE(record)
    const encoding = table.readUInt16BE(record + 2)
    const language = table.readUInt16BE(record + 4)
    const nameId = table.readUInt16BE(record + 6)
    const raw = table.subarray(stringsAt + table.readUInt16BE(record + 10), stringsAt + table.readUInt16BE(record + 10) + table.readUInt16BE(record + 8))
    let text: string
    if (platform === 0 || platform === 3) { text = ''; for (let j = 0; j + 1 < raw.length; j += 2) text += String.fromCharCode(raw.readUInt16BE(j)) }
    else if (platform === 1 && encoding === 0) text = raw.toString('latin1')
    else continue
    const rank = platform === 3 && language === 0x409 ? 2 : platform === 1 ? 1 : 0
    if (!found.has(nameId) || rank > found.get(nameId)!.rank) found.set(nameId, { text, rank })
  }
  const get = (id: number) => found.get(id)?.text.trim() ?? ''
  return {
    copyright: get(0),
    family: get(16) || get(1),
    version: /(\d+(?:\.\d+)+)/.exec(get(5))?.[1] ?? get(5),
    licenseDescription: get(13),
    licenseUrl: get(14),
  }
}

/** 字型的授權:name 表寫 SIL Open Font License 1.1(或授權網址是 OFL 的)→ OFL-1.1;其他回 null(呼叫端照實寫出)。 */
export const fontLicenseOf = (names: FontNames): string | null =>
  /Open Font License,?\s*Version 1\.1/i.test(names.licenseDescription) || /scripts\.sil\.org\/OFL|openfontlicense\.org/i.test(names.licenseUrl) ? 'OFL-1.1' : null

export interface FontNotice {
  review: string[]
  family: string
  version: string
  license: string
  copyrights: string[]
  files: string[]
  origin: string
  licenseUrl: string
  substitute: SubstituteLicense | null
}

// ── axe-core(MPL-2.0)──

export interface AxeNotice {
  name: string
  version: string
  license: string
  copyright: string
  tagUrl: string
  npmUrl: string
}

const EXPECTED_AXE_LICENSE = 'MPL-2.0'

/** axe-core 的 MPL-2.0 專屬資料(原始碼位置那一行要用);少檔或換授權就丟錯。 */
export function readAxeNotice(dir: string, licenseData: LicenseData): AxeNotice {
  const notice = readPackageNotice(dir, licenseData, true)
  if (notice.license !== EXPECTED_AXE_LICENSE) {
    throw new Error(`${notice.name} ${notice.version} 的 license 是 ${JSON.stringify(notice.license)},不是 ${EXPECTED_AXE_LICENSE}:散布要求可能不同,先查新授權再改這支外掛`)
  }
  for (const file of ['LICENSE', 'LICENSE-3RD-PARTY.txt']) {
    if (!notice.licenseFiles.some((f) => f.file === file)) throw new Error(`找不到 ${join(dir, file)}(axe-core 的授權檔;沒有它就不能照 MPL-2.0 散布)`)
  }
  const github = /^https:\/\/github\.com\/([^/]+)\/([^/]+)$/.exec(notice.source[0] ?? '')
  if (!github) throw new Error(`${notice.name} ${notice.version} 的 package.json repository 不是 GitHub 網址,推不出對應版本的原始碼位置`)
  const axeJs = join(dir, 'axe.js')
  if (!existsSync(axeJs)) throw new Error(`找不到 ${axeJs}`)
  const copyright = /^\s*\*\s*(Copyright .+?)\s*$/m.exec(readFileSync(axeJs, 'utf8').slice(0, 4096))?.[1]
  if (!copyright) throw new Error(`${axeJs} 原檔頭找不到 Copyright 那一行`)
  return {
    name: notice.name,
    version: notice.version,
    license: EXPECTED_AXE_LICENSE,
    copyright,
    tagUrl: `https://github.com/${github[1]}/${github[2]}/tree/v${notice.version}`,
    npmUrl: `https://www.npmjs.com/package/${notice.name}/v/${notice.version}`,
  }
}

/** 加在 axe 檔最前面的那一行(`/*!` = 之後任何壓縮器都會保留的聲明註解)。 */
export function sourceLocationLine(notice: AxeNotice): string {
  return `/*! ${notice.name} ${notice.version} (${notice.license}) Source Code Form: ${notice.tagUrl} ${notice.npmUrl} */`
}

// ── 聲明檔 ──

const RULE = '='.repeat(80)
/** 自動核對不了、要人看過的地方,聲明檔裡一律這樣標。 */
export const NEEDS_REVIEW = 'Needs manual review (需要人工確認)'
const withNewline = (text: string) => (text.endsWith('\n') ? text : `${text}\n`)

export interface NoticeEntry { notice: PackageNotice; files: string[]; axe?: AxeNotice }
/** 專案原始碼裡照抄 / 改寫的第三方程式的聲明檔(extraNotices 選項)。path 可以是絕對路徑或相對專案根目錄。 */
export interface ExtraNotice { title: string; path: string }
export interface ExtraNoticeEntry { title: string; path: string; text: string }

const copyrightLines = (copyrights: string[], none: string) =>
  copyrights.length ? copyrights.map((c, i) => `${i === 0 ? 'Copyright: ' : '           '}${c}`) : [`Copyright: ${none}`]

const substituteLine = (substitute: SubstituteLicense | null, what: string) => {
  if (!substitute) return `License files: none shipped ${what}, and no license text is available for it (see Source)`
  return substitute.kind === 'upstream'
    ? `License files: none shipped ${what}; the license text below is the upstream license file of the same version, reproduced from ${substitute.source} (retrieved ${substitute.retrieved})`
    : `License files: none shipped ${what}; the license text below is the SPDX standard text of the declared license, reproduced from ${substitute.source} (retrieved ${substitute.retrieved})`
}

/** 聲明檔全文。files = 該套件所在的建置檔(相對建置輸出根目錄)或 MANAGER_FILES。 */
export function renderNotices(entries: NoticeEntry[], fonts: FontNotice[] = [], extras: ExtraNoticeEntry[] = [], unresolved: string[] = []): string {
  const reviews = [
    ...entries.flatMap(({ notice }) => (notice.review ?? []).map((why) => `${notice.name} ${notice.version}: ${why}`)),
    ...fonts.flatMap((font) => (font.review ?? []).map((why) => `${font.family} (font) ${font.version}: ${why}`)),
    ...unresolved,
  ]
  // 只對本套件圖示聲明去重。已收錄同一版、同一份授權時保留出處，其他網站仍附全文。
  const siteText = (text: string) => {
    if (!text.startsWith('# Third-party material in @qijenchen/storybook-config\n')) return text
    const icons = entries.find(({ notice }) => notice.name === '@storybook/icons' &&
      text.includes(`\n## @storybook/icons ${notice.version} (${notice.license})\n`))?.notice
    const full = icons?.licenseFiles.find(({ file }) => file === 'LICENSE.md')?.text
    if (!icons || !full?.trim() || !text.endsWith(full)) return text
    return text.slice(0, -full.length) + `See the @storybook/icons ${icons.version} LICENSE.md section in this file.\n`
  }
  const parts = [
    'THIRD-PARTY SOFTWARE NOTICES',
    '',
    'This build contains third-party software in Executable Form (bundled and minified',
    'JavaScript and CSS) and third-party fonts. This file was generated at build time by',
    '@qijenchen/storybook-config (addons/third-party-notices) as follows: every JavaScript module,',
    'stylesheet and asset that the build emitted is traced to the installed package it came from',
    '(stylesheets also through their @import statements); the Storybook manager UI, when present, is attributed to',
    'the storybook package and to each addon that provides a manager entry; fonts are identified from',
    'their own name tables; notices that the project passes to the plugin are included as given.',
    'Each entry gives the version, license, copyright notices, the build files that contain it, where',
    'to obtain its source, and the full license text: the license and NOTICE files shipped with the',
    'package, verbatim, or, when the package ships none, the upstream license file of the same version',
    'or the SPDX standard text of the declared license, with its origin stated.',
    '',
    ...(reviews.length ? [`${NEEDS_REVIEW} (${reviews.length}):`, ...reviews.map((line) => `  - ${line}`), ''] : []),
    `Packages (${entries.length}):`,
    ...entries.map(({ notice }) => `  - ${notice.name} ${notice.version} (${notice.license})`),
    '',
    ...(fonts.length ? [`Fonts (${fonts.length}):`, ...fonts.map((f) => `  - ${f.family} ${f.version} (${f.license})`), ''] : []),
    ...(extras.length ? [`Project notices (${extras.length}):`, ...extras.map((e) => `  - ${e.title}`), ''] : []),
  ]
  for (const { notice, files, axe } of entries) {
    const copyrights = [...(axe ? [axe.copyright] : []), ...notice.copyrights.filter((c) => c !== axe?.copyright)]
    parts.push(
      RULE,
      `${notice.name} ${notice.version}`,
      RULE,
      `License: ${notice.license}`,
      ...(notice.review ?? []).map((why) => `${NEEDS_REVIEW}: ${why}`),
      ...copyrightLines(copyrights, notice.noCopyrightLine
        ? `(套件沒有提供版權行 / the package does not provide a copyright line; see ${notice.source[notice.source.length - 1]})`
        : '(no copyright line in the license text)'),
      `Files in this build: ${files.join(', ')}`,
      `Source: ${notice.source.join(' ')}`,
      ...(axe ? ['Source Code Form:', `  ${axe.tagUrl}`, `  ${axe.npmUrl}`] : []),
      notice.licenseFiles.length
        ? `License files: ${notice.licenseFiles.map((f) => f.file).join(', ')}`
        : substituteLine(notice.substitute, 'in the installed package'),
      ...(notice.noticeFiles.length ? [`NOTICE files: ${notice.noticeFiles.map((f) => f.file).join(', ')}`] : []),
      '',
    )
    for (const { file, text } of [...notice.licenseFiles, ...notice.noticeFiles]) {
      parts.push(`----- ${notice.name} ${notice.version}: ${file} -----`, withNewline(notice.name === '@qijenchen/storybook-config' ? siteText(text) : text))
    }
    if (notice.licenseFiles.length === 0 && notice.substitute) {
      parts.push(`----- ${notice.name} ${notice.version}: ${notice.substitute.label} -----`, withNewline(notice.substitute.text))
    }
  }
  for (const font of fonts) {
    const key = `${font.family} (font) ${font.version}`
    parts.push(
      RULE,
      key,
      RULE,
      `License: ${font.license}`,
      ...(font.review ?? []).map((why) => `${NEEDS_REVIEW}: ${why}`),
      ...copyrightLines(font.copyrights, '(no copyright string in the font name table)'),
      `Files in this build: ${font.files.join(', ')}`,
      `Source: ${font.origin}${font.licenseUrl ? `; license URL in the font metadata: ${font.licenseUrl}` : ''}`,
      substituteLine(font.substitute, 'with the font files'),
      '',
    )
    if (font.substitute) parts.push(`----- ${key}: ${font.substitute.label} -----`, withNewline(font.substitute.text))
  }
  for (const extra of extras) {
    parts.push(
      RULE,
      extra.title,
      RULE,
      `Included from: ${extra.path}`,
      'Third-party material adapted into the project\'s own source code, as stated by the project.',
      '',
      `----- ${extra.title}: ${basename(extra.path)} -----`,
      withNewline(siteText(extra.text)),
    )
  }
  return parts.join('\n')
}

// ── Rollup / Vite 介面:只宣告本外掛用到的欄位,不讓套件型別依賴 vite / rollup ──
interface RenderedModuleLike { renderedLength?: number }
interface ChunkLike {
  type: 'chunk'
  fileName: string
  code: string
  moduleIds?: readonly string[]
  modules?: Record<string, RenderedModuleLike>
  map?: { mappings: string } | null
  viteMetadata?: { importedCss?: Set<string> }
}
interface AssetLike {
  type: 'asset'
  fileName: string
  source: string | Uint8Array
  originalFileNames?: readonly string[]
}
interface PluginContextLike {
  warn(message: string): void
  emitFile(file: { type: 'asset'; fileName: string; source: string }): string
  error(message: string): never
}
interface RenderedChunkLike {
  moduleIds?: readonly string[]
  modules?: Record<string, RenderedModuleLike>
}
interface ResolvedConfigLike { root: string; build: { outDir: string } }

export interface ThirdPartyNoticesPlugin {
  name: string
  apply: 'build'
  configResolved(config: ResolvedConfigLike): void
  augmentChunkHash(this: PluginContextLike, chunk: RenderedChunkLike): string | undefined
  generateBundle(this: PluginContextLike, options: unknown, bundle: Record<string, ChunkLike | AssetLike>): void
  writeBundle(this: PluginContextLike, options: { dir?: string }): void
}

export interface ThirdPartyNoticesOptions {
  /** 管理介面(不經 Vite)的入口檔:Storybook managerEntries 的結果(絕對路徑或 file: URL)。 */
  managerEntries?: readonly string[]
  /** 專案原始碼裡照抄 / 改寫的第三方程式的聲明檔,逐字併進聲明檔(沒傳就不併)。 */
  extraNotices?: readonly ExtraNotice[]
  /** 第三方資料不全或自動核對不了時中止建置(DS 自己出貨用)。預設 false = 印警告、照樣建、聲明檔寫明需要人工確認。 */
  strict?: boolean
}

const moduleIdsOf = (chunk: RenderedChunkLike) => chunk.moduleIds ?? Object.keys(chunk.modules ?? {})
/** 真的有程式進到產物的模組(renderedLength > 0;被 tree-shake 掉的不算散布)。 */
const renderedIdsOf = (chunk: RenderedChunkLike) => moduleIdsOf(chunk).filter((id) => (chunk.modules?.[id]?.renderedLength ?? 1) > 0)
const axeDirsOf = (chunk: RenderedChunkLike) => [...new Set(renderedIdsOf(chunk).map(axePackageDir).filter((dir): dir is string => dir !== null))].sort()
const toPath = (entry: string) => (entry.startsWith('file:') ? fileURLToPath(entry) : entry)
const posixRelative = (root: string, path: string) => relative(root, path).split(sep).join('/')
const assetText = (source: string | Uint8Array) => (typeof source === 'string' ? source : new TextDecoder().decode(source))

/** 目錄底下(遞迴)的字型檔。 */
function fontFilesUnder(dir: string): string[] {
  if (!existsSync(dir)) return []
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...fontFilesUnder(path))
    else if (FONT_FILE.test(entry.name)) out.push(path)
  }
  return out.sort()
}

export function thirdPartyNoticesPlugin(options: ThirdPartyNoticesOptions = {}): ThirdPartyNoticesPlugin {
  let root = process.cwd()
  let outDir = resolve(root, 'storybook-static')
  let expectedNotices: string | undefined
  let licenseData: LicenseData | null = null
  const strict = options.strict === true
  const warned = new Set<string>()
  const unresolved = new Set<string>()
  const notices = new Map<string, PackageNotice>()
  const axeNotices = new Map<string, AxeNotice | null>()
  const guard = <T>(ctx: PluginContextLike, fn: () => T): T => {
    try { return fn() } catch (error) { return ctx.error(`[third-party-notices] ${(error as Error).message}`) }
  }
  const warn = (ctx: PluginContextLike, message: string) => {
    if (warned.has(message)) return
    warned.add(message)
    ctx.warn(`[third-party-notices] ${message}`)
  }
  /** 使用端自己的檔或套件造成的錯:strict 中止;否則印警告、記進「需要人工確認」、用 fallback 繼續。 */
  const tolerate = <T>(ctx: PluginContextLike, fn: () => T, fallback: T, reason: string | null = null): T => {
    try { return fn() } catch (error) {
      const message = (error as Error).message
      if (strict) return ctx.error(`[third-party-notices] ${message}`)
      warn(ctx, `${message}（照樣建置;散布前請人工確認）`)
      if (reason) unresolved.add(reason)
      return fallback
    }
  }
  const licenses = (ctx: PluginContextLike) => (licenseData ??= guard(ctx, () => loadLicenseData()))
  const noticeFor = (ctx: PluginContextLike, dir: string) => {
    let notice = notices.get(dir)
    if (!notice) {
      notice = guard(ctx, () => readPackageNotice(dir, licenses(ctx), strict))
      notices.set(dir, notice)
      if (notice.noCopyrightLine) warn(ctx, `${notice.name}@${notice.version} 沒有附授權檔,package.json 也沒寫 author:聲明檔附 ${notice.license} 標準全文,並照實寫「套件沒有提供版權行」`)
      for (const why of notice.review) warn(ctx, `${notice.name}@${notice.version} 需要人工確認:${why}(照樣建置,已寫進 ${THIRD_PARTY_NOTICES_FILE})`)
    }
    return notice
  }
  const axeFor = (ctx: PluginContextLike, dir: string) => {
    let notice = axeNotices.get(dir)
    if (notice === undefined) {
      notice = tolerate<AxeNotice | null>(ctx, () => readAxeNotice(dir, licenses(ctx)), null, 'axe-core: its license files or source location differ from the ones already checked, so the source line required by MPL-2.0 was not added')
      axeNotices.set(dir, notice)
    }
    return notice
  }
  // 套件名 → 已安裝的資料夾:先從專案根目錄找,找不到再從 storybook 本體與框架套件的位置找(pnpm 這類不攤平的安裝)。
  const resolvePackage = (name: string): string | null => {
    for (const from of [join(root, 'package.json'), ...['storybook', '@storybook/react-vite'].map((base) => {
      try { return createRequire(join(root, 'package.json')).resolve(`${base}/package.json`) } catch { return null }
    }).filter((path): path is string => path !== null)]) {
      try { return dirname(createRequire(from).resolve(`${name}/package.json`)) } catch { /* 下一個位置 */ }
    }
    return findPackageDir(name, root)
  }
  const resolveCssPackage = (name: string, fromDir: string) => findPackageDir(name, fromDir) ?? resolvePackage(name)
  const relativeId = (id: string) => (isAbsolute(cleanModuleId(id)) ? id.replace(cleanModuleId(id), posixRelative(root, cleanModuleId(id))) : id)
  return {
    name: 'qijenchen:third-party-notices',
    apply: 'build',
    configResolved(config) {
      root = config.root
      outDir = resolve(config.root, config.build.outDir)
    },
    augmentChunkHash(chunk) {
      const dirs = axeDirsOf(chunk)
      if (dirs.length === 0) return undefined
      return dirs.map((dir) => axeFor(this, dir)).filter((axe) => axe !== null).map(sourceLocationLine).join('\n') || undefined
    },
    generateBundle(_options, bundle) {
      const embedded = licenses(this).prebundled
      const embeddedDirs = new Set<string>()
      const found = new Map<string, { files: Set<string> }>()
      const add = (dir: string, file: string) => {
        const entry = found.get(dir) ?? { files: new Set<string>() }
        entry.files.add(file)
        found.set(dir, entry)
      }
      const inventory: {
        root: string; outDir: string; chunks: Record<string, string[]>; css: Record<string, string[]>; assets: Record<string, string[]>; managerEntries: string[]
      } = { root, outDir: posixRelative(root, outDir), chunks: {}, css: {}, assets: {}, managerEntries: [] }
      const cssAssets = Object.values(bundle).filter((o): o is AssetLike => o.type === 'asset' && o.fileName.endsWith('.css'))
      for (const output of Object.values(bundle)) {
        if (output.type !== 'chunk') continue
        const allIds = moduleIdsOf(output)
        const cssIds = allIds.filter(isCssModule)
        // 只有 CSS 的 chunk:Vite 稍後會把它的 .js 拿掉(CSS 照樣輸出),不算進 JS 清單
        if (!(allIds.length > 0 && cssIds.length === allIds.length)) {
          const ids = renderedIdsOf(output).filter((id) => !isCssModule(id))
          inventory.chunks[output.fileName] = ids.map(relativeId).sort()
          for (const id of ids) {
            const dir = tolerate(this, () => packageDirOf(id, resolvePackage), null, `${relativeId(id)}: the package this module came from could not be found`)
            if (dir) {
              add(dir, output.fileName)
              if (embedded && resolve(cleanModuleId(id)) === resolve(dir, embedded.module)) embeddedDirs.add(dir)
            }
          }
        }
        if (cssIds.length) {
          const importedCss = [...(output.viteMetadata?.importedCss ?? [])]
          // 沒有 importedCss(例:關掉 cssCodeSplit,全部併成一份)→ 保守地算進每一個 CSS 資產
          const targets = importedCss.length ? importedCss : cssAssets.map((a) => a.fileName)
          for (const target of targets) inventory.css[target] = [...new Set([...(inventory.css[target] ?? []), ...cssIds.map(relativeId)])].sort()
          for (const id of cssIds) {
            const path = cleanModuleId(id)
            if (!isAbsolute(path)) continue
            const own = PACKAGE_DIR.exec(path)?.[1]
            const dirs = [...tolerate(this, () => cssImportPackages(path, resolveCssPackage), new Set(own ? [own] : []), `${posixRelative(root, path)}: an @import or @plugin in it could not be traced to an installed package`)]
            for (const dir of dirs) for (const target of targets) add(dir, target)
          }
        }
        const axeDirs = axeDirsOf(output)
        if (axeDirs.length === 0) continue
        const lines = axeDirs.map((dir) => axeFor(this, dir)).filter((axe) => axe !== null).map(sourceLocationLine)
        if (lines.length === 0) continue
        output.code = `${lines.join('\n')}\n${output.code}`
        // sourcemap:整份往下移 lines.length 行。Rollup 4 在 generateBundle 前就把 .map 放進 bundle(資產);
        // 較舊的寫法則在之後從 chunk.map 寫出。兩種都處理,但同一份只改一次。
        const shift = ';'.repeat(lines.length)
        const mapAsset = bundle[`${output.fileName}.map`]
        if (mapAsset && mapAsset.type === 'asset') {
          const map = JSON.parse(assetText(mapAsset.source)) as { mappings: string }
          map.mappings = shift + map.mappings
          mapAsset.source = JSON.stringify(map)
        } else if (output.map) {
          output.map.mappings = shift + output.map.mappings
        }
      }
      // Tailwind 編譯後的 CSS(檔頭 `/*! tailwindcss v`)
      for (const asset of cssAssets) {
        if (!TAILWIND_BANNER.test(assetText(asset.source))) continue
        const dir = resolvePackage('tailwindcss')
        if (!dir) tolerate(this, () => { throw new Error(`${asset.fileName} 帶 tailwindcss 檔頭,卻找不到已安裝的 tailwindcss`) }, undefined, `${asset.fileName}: contains Tailwind CSS output, but the installed tailwindcss package could not be found`)
        else add(dir, asset.fileName)
      }
      // 其他資產(字型、圖片…):原始檔在 node_modules 就歸那個套件;字型另外讀 name 表
      const fontGroups = new Map<string, { names: FontNames; files: Set<string>; origins: Set<string> }>()
      const addFont = (font: Buffer, file: string, origin: string) => {
        const names = tolerate<FontNames>(this, () => readFontNames(font), { copyright: '', family: basename(file), version: '(unknown version)', licenseDescription: '', licenseUrl: '' })
        const key = `${names.family}\u0000${names.version}`
        const group = fontGroups.get(key) ?? { names, files: new Set<string>(), origins: new Set<string>() }
        group.files.add(file)
        group.origins.add(origin)
        fontGroups.set(key, group)
      }
      for (const output of Object.values(bundle)) {
        if (output.type !== 'asset' || output.fileName.endsWith('.css') || output.fileName.endsWith('.map') || output.fileName === THIRD_PARTY_NOTICES_FILE) continue
        const originals = (output.originalFileNames ?? []).map((name) => resolve(root, name))
        inventory.assets[output.fileName] = originals.map((path) => posixRelative(root, path)).sort()
        for (const path of originals) if (PACKAGE_DIR.test(path)) add(PACKAGE_DIR.exec(path)![1], output.fileName)
        if (FONT_FILE.test(output.fileName)) {
          const origin = originals.map((path) => posixRelative(root, path)).join(', ') || 'emitted by the build'
          addFont(Buffer.from(typeof output.source === 'string' ? output.source : output.source), output.fileName, `font file in the build (${origin})`)
        }
      }
      // 管理介面:storybook 本體出 sb-manager/,每個 manager 入口所屬的套件出 sb-addons/(第一方的入口不在 node_modules,不列)
      const managerPaths = (options.managerEntries ?? []).map(toPath)
      inventory.managerEntries = managerPaths.map((path) => (isAbsolute(path) ? posixRelative(root, path) : path)).sort()
      const core = options.managerEntries === undefined ? null : resolvePackage('storybook')
      if (core) {
        add(core, MANAGER_FILES)
        // storybook 套件 assets/ 底下的字型:Storybook 自己複製進建置(根目錄與 sb-common-assets/),不經 Vite
        const coreNotice = noticeFor(this, core)
        for (const path of fontFilesUnder(join(core, 'assets'))) {
          addFont(readFileSync(path), basename(path), `font files shipped in the ${coreNotice.name} ${coreNotice.version} package (${posixRelative(core, dirname(path))}/), copied by Storybook into the build`)
        }
      }
      for (const path of managerPaths) {
        const dir = isAbsolute(path) ? PACKAGE_DIR.exec(path)?.[1] : null
        if (dir) add(dir, MANAGER_FILES)
      }
      const byKey = new Map<string, NoticeEntry>()
      for (const [dir, { files }] of found) {
        const notice = noticeFor(this, dir)
        const key = `${notice.name}@${notice.version}`
        const entry = byKey.get(key) ?? { notice, files: [] }
        if (entry.notice !== notice && (entry.notice.license !== notice.license ||
          JSON.stringify([entry.notice.licenseFiles, entry.notice.noticeFiles]) !== JSON.stringify([notice.licenseFiles, notice.noticeFiles]))) {
          if (strict) this.error(`${key} 在不同安裝位置的授權或聲明不一致，請先核對來源`)
          // 兩份都列:一份一節,各附自己的授權檔
          const where = posixRelative(root, dir)
          warn(this, `${key} 裝了兩份而授權或聲明不同,兩份都寫進聲明檔(第二份在 ${where})`)
          byKey.set(`${key} ${where}`, { notice: { ...notice, review: [...notice.review, `another installed copy of this version has different license files; this section is the copy in ${where}`] }, files: [...files] })
          continue
        }
        entry.files = [...new Set([...entry.files, ...files])]
        if (notice.name === 'axe-core') entry.axe = axeFor(this, dir) ?? undefined
        byKey.set(key, entry)
      }
      const needsReview = (ctx: PluginContextLike, key: string, why: string) => {
        const entry = byKey.get(key)
        if (entry) entry.notice = { ...entry.notice, review: [...entry.notice.review, why] }
        warn(ctx, `${key} 需要人工確認:${why}(照樣建置,已寫進 ${THIRD_PARTY_NOTICES_FILE})`)
      }
      // 只補入本次實際保留、來源檔案與版本均吻合的預先打包模組。
      if (embedded) for (const dir of embeddedDirs) {
        const owner = noticeFor(this, dir)
        if (owner.name !== embedded.name || owner.version !== embedded.version) continue
        if (createHash('sha256').update(readFileSync(join(dir, embedded.module))).digest('hex') !== embedded.sha256 ||
            createHash('sha256').update(embedded.text).digest('hex') !== embedded.noticeSha256) {
          if (strict) this.error(`${owner.name} 的預先打包程式或內含模組聲明與已核對版本不符`)
          needsReview(this, `${owner.name}@${owner.version}`, 'its prebundled file differs from the one already checked, so the notices of the modules inside it are not listed')
          continue
        }
        const entry = byKey.get(`${owner.name}@${owner.version}`)
        if (!entry) this.error(`缺少 ${owner.name} 的套件聲明`)
        const file = basename(embedded.file)
        if (!entry.notice.noticeFiles.some((f) => f.file === file && f.text === embedded.text)) {
          entry.notice = { ...entry.notice, noticeFiles: [...entry.notice.noticeFiles, { file, text: embedded.text }] }
        }
      }
      const entries = [...byKey.values()].sort((a, b) => a.notice.name.localeCompare(b.notice.name) || a.notice.version.localeCompare(b.notice.version))
      // Manager 隨 Storybook 預先打包。只在確實引用 manager 時附上已核對的內含模組聲明。
      if (core) {
        const source = noticeFor(this, core)
        const manager = licenses(this).manager
        if (!manager) this.error('缺少 Storybook manager 的授權索引')
        if (manager.version !== source.version) {
          // 消費端可安裝其他相容版本，不將這個版本的聲明套用到其他發行檔。DS 出貨檢查另核實成品。
          needsReview(this, `${source.name}@${source.version}`, 'this Storybook version is not the one already checked, so the notices of the packages inside its manager UI are not listed')
        } else {
          const runtimePath = join(core, 'dist/manager/globals-runtime.js')
          const checked = isFile(runtimePath) && createHash('sha256').update(readFileSync(runtimePath)).digest('hex') === manager.sha256 &&
            createHash('sha256').update(manager.text).digest('hex') === manager.noticeSha256
          if (!checked && strict) this.error('Storybook manager 程式或內含模組聲明與已核對版本不符')
          const entry = byKey.get(`${source.name}@${source.version}`)
          if (!entry) this.error('缺少 Storybook manager 的套件聲明')
          if (!checked) needsReview(this, `${source.name}@${source.version}`, 'its manager UI differs from the one already checked, so the notices of the packages inside it are not listed')
          else entry.notice = { ...entry.notice, noticeFiles: [...entry.notice.noticeFiles, { file: basename(manager.file), text: manager.text }] }
        }
      }
      for (const entry of entries) entry.files.sort((a, b) => (a === MANAGER_FILES ? 1 : b === MANAGER_FILES ? -1 : a.localeCompare(b)))
      const fonts: FontNotice[] = [...fontGroups.values()].map(({ names, files, origins }) => {
        const review: string[] = []
        const license = fontLicenseOf(names)
        const spdx = license ? licenses(this).spdx.get(license) : undefined
        if (!license || !spdx?.text.trim() || !names.copyright.trim()) {
          if (strict) this.error(`字型 ${names.family} ${names.version} 的授權全文或版權行未能核對`)
          review.push('its font file does not state a license and copyright that can be checked automatically; confirm that you may redistribute it')
          warn(this, `字型 ${names.family} ${names.version} 的授權或版權行核對不了,需要人工確認(照樣建置,已寫進 ${THIRD_PARTY_NOTICES_FILE})`)
        }
        return {
          review,
          family: names.family,
          version: names.version,
          license: license ?? `UNKNOWN (font metadata: ${names.licenseDescription || 'none'})`,
          copyrights: names.copyright ? [names.copyright] : [],
          files: [...files].sort(),
          origin: [...origins].sort().join('; '),
          licenseUrl: names.licenseUrl,
          substitute: spdx ? { kind: 'spdx' as const, label: `${license} (SPDX standard text)`, ...spdx } : null,
        }
      }).sort((a, b) => a.family.localeCompare(b.family) || a.version.localeCompare(b.version))
      const extras: ExtraNoticeEntry[] = (options.extraNotices ?? []).map(({ title, path }) => {
        const abs = resolve(root, path)
        const text = guard(this, () => {
          if (!existsSync(abs)) throw new Error(`extraNotices 指的 ${abs} 不存在`)
          return readFileSync(abs, 'utf8')
        })
        return { title, path: posixRelative(root, abs), text }
      })
      expectedNotices = renderNotices(entries, fonts, extras, [...unresolved].sort())
      this.emitFile({ type: 'asset', fileName: THIRD_PARTY_NOTICES_FILE, source: expectedNotices })
      tolerate(this, () => {
        const dir = join(root, INVENTORY_DIR)
        mkdirSync(dir, { recursive: true })
        writeFileSync(join(dir, `${createHash('sha256').update(outDir).digest('hex').slice(0, 16)}.json`), `${JSON.stringify(inventory)}\n`)
      }, undefined)
    },
    // 下游不需 DS repo 或第二次建置。從輸出目錄讀回，防止後續外掛漏帶、截短或換掉聲明。
    writeBundle(output) {
      const file = join(output.dir ?? outDir, THIRD_PARTY_NOTICES_FILE)
      if (!expectedNotices || !isFile(file) || readFileSync(file, 'utf8') !== expectedNotices) {
        const message = `${file} 缺漏或與本次建置產生的授權聲明不符`
        if (strict) this.error(`[third-party-notices] ${message}`)
        warn(this, `${message}:可能有後面的外掛換掉它（照樣建置;散布前請人工確認那份聲明是完整的）`)
      }
    },
  }
}
