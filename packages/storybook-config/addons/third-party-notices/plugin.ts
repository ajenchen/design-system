// 第三方授權聲明外掛(Vite / Rollup 建置外掛;由同資料夾的 preset.ts 經共用 preset 的 sharedAddons 載入)
//
// 為什麼有這支:建好的 Storybook 靜態站一部署,就是把打包進去的每一個第三方套件(Executable Form)散布給每個訪客。
//   · MIT / ISC / BSD 要求版權聲明與授權聲明隨所有複本附上;Apache-2.0 要給授權全文,套件帶 NOTICE 時要附上其中的歸屬聲明;
//   · axe-core(@storybook/addon-a11y 帶進來)是 MPL-2.0:第 3.2(a) 條要告訴收到的人怎麼取得原始碼、第 3.4 條不得移除授權聲明
//     (條文 https://www.mozilla.org/en-US/MPL/2.0/,純文字版 https://www.mozilla.org/media/MPL/2.0/index.txt)。
//   壓縮後大多數套件的授權註解都不見了(BL-417 實測只剩 7 個檔留著),站上原本也沒有任何聲明檔。
//   規則正本:packages/design-system/ds-canonical/references/third-party-licenses.md。
//
// 做的事,資料全部在建置當下從「實際被打包進去的那一份套件」讀(清單、版本、授權、版權都不寫死):
//   (1) 預覽(Vite)建置:逐個輸出檔列出真的有程式進到產物的模組(renderedLength > 0),由模組路徑最後一段
//       node_modules/<套件> 認出套件;Vite 自己注入的輔助程式(\0vite/…、commonjsHelpers)算 vite。
//   (2) 管理介面(manager):Storybook 另外建、不經 Vite,但同樣散布 —— storybook 本體(sb-manager/)與每個外掛的
//       manager 入口(由 preset.ts 從 Storybook 的 managerEntries 傳進來)所屬的套件也列進去。
//   (3) 在建置輸出根目錄寫 THIRD_PARTY_NOTICES.txt:每個套件的名稱、版本、授權、版權行、在建置裡的檔、原始碼位置,
//       以及套件根目錄的授權檔(LICENSE / LICENCE / COPYING…)與 NOTICE 檔逐字全文;套件沒附授權檔就照實寫出來。
//   (4) axe-core(MPL-2.0)另外:含 axe 的檔最前面加一行原始碼位置(GitHub 對應版本的 tag + npm 該版頁面),原檔頭一字不動。
//   (5) 把 (1)(2) 的原始資料(每個輸出檔有哪些模組、manager 入口)寫到 node_modules/.cache/qijenchen-third-party-notices/,
//       不進建置產物;DS 的 CI 閘拿它自己重新認套件,跟聲明檔對 —— 外掛認錯或漏列,閘量得出來。
// 讀不到該有的檔(套件沒有 package.json、axe-core 少了授權檔或授權不再是 MPL-2.0)→ 建置失敗並指名原因,不靜默散布缺聲明的建置。
//
// 為什麼在 generateBundle 做:這時壓縮已經做完,加的那一行不會再被任何壓縮器搬動或刪掉,
// 而且每個模組實際留在產物裡的長度(renderedLength)已經算好;檔名雜湊另由 augmentChunkHash 把那一行算進去,內容變了檔名就跟著變。
// 有 sourcemap 時把對照表整體下移一行(mappings 前面補一個 `;`),行號仍然對得上。
//
// 檢查:DS 的 CI 在建好的 storybook-static 上跑 scripts/storybook-third-party-notices-invariant.mjs。
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

/** 聲明檔檔名(建置輸出根目錄)。與 scripts/storybook-third-party-notices-invariant.mjs 同名常數必須同值。 */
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

export interface LicenseFile { file: string; text: string }
export interface PackageNotice {
  dir: string
  name: string
  version: string
  license: string
  copyrights: string[]
  source: string[]
  licenseFiles: LicenseFile[]
  noticeFiles: LicenseFile[]
}

const LICENSE_NAME = /^(?:licen[cs]e|copying)(?:[.\-_].*)?$/i
const NOTICE_NAME = /^notice(?:[.\-_].*)?$/i
/** 授權範本裡的空白欄位(Apache-2.0 附錄的「Copyright [yyyy] [name of copyright owner]」)不是真的版權行。 */
const TEMPLATE_COPYRIGHT = /\[yyyy\]|\{yyyy\}|<year>|\[year\]/i
/** 版權行:「Copyright」後面接 (c) / © / 年份 / 大寫開頭的名字;授權條文裡的「copyright notice …」「copyright license …」不算。 */
const COPYRIGHT_LINE = /^(?:Copyright|COPYRIGHT)\s*(?:\([cC]\)|©|\d|[A-Z])|^(?:\([cC]\)|©)\s*\d/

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

/** 從套件資料夾讀出聲明需要的資料。沒有 package.json / name / version 就丟錯(呼叫端讓建置失敗)。 */
export function readPackageNotice(dir: string): PackageNotice {
  const pkgPath = join(dir, 'package.json')
  if (!existsSync(pkgPath)) throw new Error(`找不到 ${pkgPath}:認不出這個被打包的套件,不能出聲明`)
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as { name?: string; version?: string; license?: unknown; licenses?: unknown; repository?: unknown }
  if (!pkg.name || !pkg.version) throw new Error(`${pkgPath} 沒有 name / version`)
  const licenseFiles = rootFiles(dir, LICENSE_NAME)
  const noticeFiles = rootFiles(dir, NOTICE_NAME)
  const copyrights = [...new Set([...licenseFiles, ...noticeFiles].flatMap(({ text }) => text.split(/\r?\n/))
    .map((line) => line.trim().replace(/^[*#/\s]+/, ''))
    .filter((line) => COPYRIGHT_LINE.test(line) && !TEMPLATE_COPYRIGHT.test(line)))]
  const repo = repositoryUrl(pkg.repository)
  return {
    dir,
    name: pkg.name,
    version: pkg.version,
    license: licenseOf(pkg),
    copyrights,
    source: [...(repo ? [repo] : []), `https://www.npmjs.com/package/${pkg.name}/v/${pkg.version}`],
    licenseFiles,
    noticeFiles,
  }
}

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
export function readAxeNotice(dir: string): AxeNotice {
  const notice = readPackageNotice(dir)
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

const RULE = '='.repeat(80)
const withNewline = (text: string) => (text.endsWith('\n') ? text : `${text}\n`)

export interface NoticeEntry { notice: PackageNotice; files: string[]; axe?: AxeNotice }

/** 聲明檔全文。files = 該套件所在的建置檔(相對建置輸出根目錄)或 MANAGER_FILES。 */
export function renderNotices(entries: NoticeEntry[]): string {
  const parts = [
    'THIRD-PARTY SOFTWARE NOTICES',
    '',
    'This Storybook build contains the third-party software listed below in Executable Form',
    '(bundled and minified JavaScript). For each package this file gives its version, license,',
    'copyright notices, the build files that contain it, and where to obtain its source.',
    'The license and NOTICE files shipped with each package are reproduced verbatim; a package',
    'that ships no license file is marked as such. Code in this build that is not listed here',
    'is the Storybook author\'s own.',
    '',
    'Generated at build time by @qijenchen/storybook-config (addons/third-party-notices) from the',
    'installed packages that were bundled.',
    '',
    `Packages (${entries.length}):`,
    ...entries.map(({ notice }) => `  - ${notice.name} ${notice.version} (${notice.license})`),
    '',
  ]
  for (const { notice, files, axe } of entries) {
    const copyrights = [...(axe ? [axe.copyright] : []), ...notice.copyrights.filter((c) => c !== axe?.copyright)]
    parts.push(
      RULE,
      `${notice.name} ${notice.version}`,
      RULE,
      `License: ${notice.license}`,
      ...(copyrights.length ? copyrights.map((c, i) => `${i === 0 ? 'Copyright: ' : '           '}${c}`) : ['Copyright: (no copyright line in the files shipped with the package)']),
      `Files in this build: ${files.join(', ')}`,
      `Source: ${notice.source.join(' ')}`,
      ...(axe ? ['Source Code Form:', `  ${axe.tagUrl}`, `  ${axe.npmUrl}`] : []),
      notice.licenseFiles.length
        ? `License files: ${notice.licenseFiles.map((f) => f.file).join(', ')}`
        : 'License files: none shipped in the installed package (see Source for the project\'s license)',
      ...(notice.noticeFiles.length ? [`NOTICE files: ${notice.noticeFiles.map((f) => f.file).join(', ')}`] : []),
      '',
    )
    for (const { file, text } of [...notice.licenseFiles, ...notice.noticeFiles]) {
      parts.push(`----- ${notice.name} ${notice.version}: ${file} -----`, withNewline(text))
    }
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
}
interface AssetLike {
  type: 'asset'
  fileName: string
  source: string | Uint8Array
}
interface PluginContextLike {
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
}

export interface ThirdPartyNoticesOptions {
  /** 管理介面(不經 Vite)的入口檔:Storybook managerEntries 的結果(絕對路徑或 file: URL)。 */
  managerEntries?: readonly string[]
}

const moduleIdsOf = (chunk: RenderedChunkLike) => chunk.moduleIds ?? Object.keys(chunk.modules ?? {})
/** 真的有程式進到產物的模組(renderedLength > 0;被 tree-shake 掉的不算散布)。 */
const renderedIdsOf = (chunk: RenderedChunkLike) => moduleIdsOf(chunk).filter((id) => (chunk.modules?.[id]?.renderedLength ?? 1) > 0)
const axeDirsOf = (chunk: RenderedChunkLike) => [...new Set(renderedIdsOf(chunk).map(axePackageDir).filter((dir): dir is string => dir !== null))].sort()
const toPath = (entry: string) => (entry.startsWith('file:') ? fileURLToPath(entry) : entry)
const posixRelative = (root: string, path: string) => relative(root, path).split(sep).join('/')

export function thirdPartyNoticesPlugin(options: ThirdPartyNoticesOptions = {}): ThirdPartyNoticesPlugin {
  let root = process.cwd()
  let outDir = resolve(root, 'storybook-static')
  const notices = new Map<string, PackageNotice>()
  const axeNotices = new Map<string, AxeNotice>()
  const guard = <T>(ctx: PluginContextLike, fn: () => T): T => {
    try { return fn() } catch (error) { return ctx.error(`[third-party-notices] ${(error as Error).message}`) }
  }
  const noticeFor = (ctx: PluginContextLike, dir: string) => {
    let notice = notices.get(dir)
    if (!notice) { notice = guard(ctx, () => readPackageNotice(dir)); notices.set(dir, notice) }
    return notice
  }
  const axeFor = (ctx: PluginContextLike, dir: string) => {
    let notice = axeNotices.get(dir)
    if (!notice) { notice = guard(ctx, () => readAxeNotice(dir)); axeNotices.set(dir, notice) }
    return notice
  }
  // 套件名 → 已安裝的資料夾:先從專案根目錄找,找不到再從 storybook 本體與框架套件的位置找(pnpm 這類不攤平的安裝)。
  const resolvePackage = (name: string): string | null => {
    for (const from of [join(root, 'package.json'), ...['storybook', '@storybook/react-vite'].map((base) => {
      try { return createRequire(join(root, 'package.json')).resolve(`${base}/package.json`) } catch { return null }
    }).filter((path): path is string => path !== null)]) {
      try { return dirname(createRequire(from).resolve(`${name}/package.json`)) } catch { /* 下一個位置 */ }
    }
    return null
  }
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
      return dirs.map((dir) => sourceLocationLine(axeFor(this, dir))).join('\n')
    },
    generateBundle(_options, bundle) {
      const found = new Map<string, { files: Set<string> }>()
      const add = (dir: string, file: string) => {
        const entry = found.get(dir) ?? { files: new Set<string>() }
        entry.files.add(file)
        found.set(dir, entry)
      }
      const inventory: { root: string; outDir: string; chunks: Record<string, string[]>; managerEntries: string[] } = {
        root, outDir: posixRelative(root, outDir), chunks: {}, managerEntries: [],
      }
      for (const output of Object.values(bundle)) {
        if (output.type !== 'chunk') continue
        const ids = renderedIdsOf(output)
        inventory.chunks[output.fileName] = ids.map((id) => (isAbsolute(cleanModuleId(id)) ? id.replace(cleanModuleId(id), posixRelative(root, cleanModuleId(id))) : id)).sort()
        for (const id of ids) {
          const dir = guard(this, () => packageDirOf(id, resolvePackage))
          if (dir) add(dir, output.fileName)
        }
        const axeDirs = axeDirsOf(output)
        if (axeDirs.length === 0) continue
        const lines = axeDirs.map((dir) => sourceLocationLine(axeFor(this, dir)))
        output.code = `${lines.join('\n')}\n${output.code}`
        // sourcemap:整份往下移 lines.length 行。Rollup 4 在 generateBundle 前就把 .map 放進 bundle(資產);
        // 較舊的寫法則在之後從 chunk.map 寫出。兩種都處理,但同一份只改一次。
        const shift = ';'.repeat(lines.length)
        const mapAsset = bundle[`${output.fileName}.map`]
        if (mapAsset && mapAsset.type === 'asset') {
          const map = JSON.parse(typeof mapAsset.source === 'string' ? mapAsset.source : new TextDecoder().decode(mapAsset.source)) as { mappings: string }
          map.mappings = shift + map.mappings
          mapAsset.source = JSON.stringify(map)
        } else if (output.map) {
          output.map.mappings = shift + output.map.mappings
        }
      }
      // 管理介面:storybook 本體出 sb-manager/,每個 manager 入口所屬的套件出 sb-addons/(第一方的入口不在 node_modules,不列)
      const managerPaths = (options.managerEntries ?? []).map(toPath)
      inventory.managerEntries = managerPaths.map((path) => (isAbsolute(path) ? posixRelative(root, path) : path)).sort()
      const core = resolvePackage('storybook')
      if (core) add(core, MANAGER_FILES)
      for (const path of managerPaths) {
        const dir = isAbsolute(path) ? PACKAGE_DIR.exec(path)?.[1] : null
        if (dir) add(dir, MANAGER_FILES)
      }
      const byKey = new Map<string, NoticeEntry>()
      for (const [dir, { files }] of found) {
        const notice = noticeFor(this, dir)
        const key = `${notice.name}@${notice.version}`
        const entry = byKey.get(key) ?? { notice, files: [] }
        entry.files = [...new Set([...entry.files, ...files])]
        if (notice.name === 'axe-core') entry.axe = axeFor(this, dir)
        byKey.set(key, entry)
      }
      const entries = [...byKey.values()].sort((a, b) => a.notice.name.localeCompare(b.notice.name) || a.notice.version.localeCompare(b.notice.version))
      for (const entry of entries) entry.files.sort((a, b) => (a === MANAGER_FILES ? 1 : b === MANAGER_FILES ? -1 : a.localeCompare(b)))
      this.emitFile({ type: 'asset', fileName: THIRD_PARTY_NOTICES_FILE, source: renderNotices(entries) })
      guard(this, () => {
        const dir = join(root, INVENTORY_DIR)
        mkdirSync(dir, { recursive: true })
        writeFileSync(join(dir, `${createHash('sha256').update(outDir).digest('hex').slice(0, 16)}.json`), `${JSON.stringify(inventory)}\n`)
      })
    },
  }
}
