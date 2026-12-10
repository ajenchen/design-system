// 第三方授權聲明外掛(Vite / Rollup 建置外掛;由同資料夾的 preset.ts 經共用 preset 的 sharedAddons 載入)
//
// 為什麼有這支:@storybook/addon-a11y 把 axe-core(MPL-2.0)打包進 Storybook 預覽,建好的靜態站一部署就是把 axe 的
// Executable Form 散布給每個訪客。MPL-2.0 第 3.2(a) 條要求「告訴收到 Executable Form 的人怎麼取得原始碼」;
// 打包後的 axe 檔原本只留了原檔頭(版權 + MPL 聲明 = 第 3.4 條),沒有原始碼位置,站上也沒有任何第三方聲明檔。
// 條文原文:https://www.mozilla.org/en-US/MPL/2.0/(純文字版 https://www.mozilla.org/media/MPL/2.0/index.txt)。
//
// 做兩件事,資料全部在建置當下從「實際被打包進去的那一份 axe-core」讀(版本、授權、版權、原始碼網址都不寫死):
//   (1) 打包後含 axe 的檔,最前面加一行原始碼位置(GitHub 對應版本的 tag + npm 該版頁面);原檔頭一字不動。
//   (2) 在建置輸出根目錄寫 THIRD_PARTY_NOTICES.txt:版本、授權、版權、檔名、原始碼網址,
//       以及套件自帶的 LICENSE(MPL-2.0 全文)與 LICENSE-3RD-PARTY.txt 逐字全文。
// 建置裡沒有 axe(例如拿掉 a11y 外掛)→ 什麼都不做。
// 讀不到該有的檔、或 axe-core 的授權不再是 MPL-2.0 → 建置失敗並指名原因(不靜默散布一份缺聲明的建置)。
//
// 為什麼在 generateBundle 改:這時壓縮已經做完,加的那一行不會再被任何壓縮器搬動或刪掉;
// 檔名雜湊另由 augmentChunkHash 把那一行算進去,所以內容變了檔名就會跟著變(快取不會拿到沒有那一行的舊檔)。
// 有 sourcemap 時把對照表整體下移一行(mappings 前面補一個 `;`),行號仍然對得上。
//
// 檢查:DS 的 CI 在建好的 storybook-static 上跑 scripts/storybook-third-party-notices-invariant.mjs
// (有 axe 檔就必須有聲明檔、版本與 axe 原檔頭一致、axe 檔第一行帶原始碼位置;拿掉本外掛必紅)。
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/** 聲明檔檔名(建置輸出根目錄)。與 scripts/storybook-third-party-notices-invariant.mjs 同名常數必須同值。 */
export const THIRD_PARTY_NOTICES_FILE = 'THIRD_PARTY_NOTICES.txt'

/** 只認 axe-core 的主程式檔;id 可能帶 Vite / commonjs 外掛加的 `\0` 前綴或 `?commonjs-…` 後綴。 */
const AXE_MODULE_ID = /((?:[A-Za-z]:)?[\\/].*[\\/]node_modules[\\/]axe-core)[\\/]axe(?:\.min)?\.js(?:[?#].*)?$/

/** 被打包的那一份 axe-core 套件資料夾;不是 axe-core 主程式的模組回 null。 */
export function axePackageDir(moduleId: string): string | null {
  return AXE_MODULE_ID.exec(moduleId)?.[1] ?? null
}

export interface AxeNotice {
  dir: string
  name: string
  version: string
  license: string
  copyright: string
  tagUrl: string
  npmUrl: string
  licenseText: string
  thirdPartyText: string
}

const LICENSE_FILE = 'LICENSE'
const THIRD_PARTY_LICENSE_FILE = 'LICENSE-3RD-PARTY.txt'
const EXPECTED_LICENSE = 'MPL-2.0'

function readRequired(dir: string, file: string): string {
  const path = join(dir, file)
  if (!existsSync(path)) throw new Error(`找不到 ${path}(axe-core 的授權檔;沒有它就不能照 MPL-2.0 散布,先確認這一版 axe-core 的授權檔放在哪裡)`)
  return readFileSync(path, 'utf8')
}

/** 從套件資料夾讀出聲明需要的全部資料。缺任何一項都丟錯(呼叫端讓建置失敗)。 */
export function readAxeNotice(dir: string): AxeNotice {
  const pkg = JSON.parse(readRequired(dir, 'package.json')) as {
    name?: string
    version?: string
    license?: unknown
    repository?: string | { url?: string }
  }
  const { name, version } = pkg
  if (!name || !version) throw new Error(`${join(dir, 'package.json')} 沒有 name / version`)
  if (pkg.license !== EXPECTED_LICENSE) {
    throw new Error(`${name} ${version} 的 license 是 ${JSON.stringify(pkg.license)},不是 ${EXPECTED_LICENSE}:散布要求可能不同,先查新授權再改這支外掛`)
  }
  const repository = typeof pkg.repository === 'string' ? pkg.repository : pkg.repository?.url ?? ''
  const github = /github\.com[/:]([^/]+)\/([^/#]+?)(?:\.git)?(?:#.*)?$/.exec(repository)
  if (!github) throw new Error(`${name} ${version} 的 package.json repository 不是 GitHub 網址(${JSON.stringify(repository)}),推不出對應版本的原始碼位置`)
  const header = readRequired(dir, 'axe.js').slice(0, 4096)
  const copyright = /^\s*\*\s*(Copyright .+?)\s*$/m.exec(header)?.[1]
  if (!copyright) throw new Error(`${join(dir, 'axe.js')} 原檔頭找不到 Copyright 那一行`)
  return {
    dir,
    name,
    version,
    license: EXPECTED_LICENSE,
    copyright,
    tagUrl: `https://github.com/${github[1]}/${github[2]}/tree/v${version}`,
    npmUrl: `https://www.npmjs.com/package/${name}/v/${version}`,
    licenseText: readRequired(dir, LICENSE_FILE),
    thirdPartyText: readRequired(dir, THIRD_PARTY_LICENSE_FILE),
  }
}

/** 加在 axe 檔最前面的那一行(`/*!` = 之後任何壓縮器都會保留的聲明註解)。 */
export function sourceLocationLine(notice: AxeNotice): string {
  return `/*! ${notice.name} ${notice.version} (${notice.license}) Source Code Form: ${notice.tagUrl} ${notice.npmUrl} */`
}

const RULE = '='.repeat(80)
const withNewline = (text: string) => (text.endsWith('\n') ? text : `${text}\n`)

/** 聲明檔全文。files = 該版 axe 所在的建置檔(相對建置輸出根目錄)。 */
export function renderNotices(entries: { notice: AxeNotice; files: string[] }[]): string {
  const parts = [
    'THIRD-PARTY SOFTWARE NOTICES',
    '',
    'This Storybook build contains the third-party software listed below in Executable Form',
    '(bundled and minified JavaScript). For each package this file gives its version, license,',
    'copyright notice, the build files that contain it, and where to obtain its Source Code Form.',
    'The license files shipped with each package are reproduced verbatim. Other files in this',
    'build are not covered by these notices.',
    '',
    'Generated at build time by @qijenchen/storybook-config (addons/third-party-notices) from the',
    'installed package that was bundled.',
    '',
  ]
  for (const { notice, files } of entries) {
    parts.push(
      RULE,
      `${notice.name} ${notice.version}`,
      RULE,
      `License: ${notice.license}`,
      `Copyright: ${notice.copyright}`,
      `Files in this build: ${files.join(', ')}`,
      'Source Code Form:',
      `  ${notice.tagUrl}`,
      `  ${notice.npmUrl}`,
      '',
      `----- ${notice.name} ${notice.version}: ${LICENSE_FILE} -----`,
      withNewline(notice.licenseText),
      `----- ${notice.name} ${notice.version}: ${THIRD_PARTY_LICENSE_FILE} -----`,
      withNewline(notice.thirdPartyText),
    )
  }
  return parts.join('\n')
}

// ── Rollup / Vite 介面:只宣告本外掛用到的欄位,不讓套件型別依賴 vite / rollup ──
interface ChunkLike {
  type: 'chunk'
  fileName: string
  code: string
  moduleIds?: readonly string[]
  modules?: Record<string, unknown>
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
  modules?: Record<string, unknown>
}

export interface ThirdPartyNoticesPlugin {
  name: string
  apply: 'build'
  augmentChunkHash(this: PluginContextLike, chunk: RenderedChunkLike): string | undefined
  generateBundle(this: PluginContextLike, options: unknown, bundle: Record<string, ChunkLike | AssetLike>): void
}

const moduleIdsOf = (chunk: RenderedChunkLike) => chunk.moduleIds ?? Object.keys(chunk.modules ?? {})
const axeDirsOf = (chunk: RenderedChunkLike) => [...new Set(moduleIdsOf(chunk).map(axePackageDir).filter((dir): dir is string => dir !== null))].sort()

export function thirdPartyNoticesPlugin(): ThirdPartyNoticesPlugin {
  const cache = new Map<string, AxeNotice>()
  const noticeFor = (ctx: PluginContextLike, dir: string) => {
    let notice = cache.get(dir)
    if (!notice) {
      try {
        notice = readAxeNotice(dir)
      } catch (error) {
        return ctx.error(`[third-party-notices] ${(error as Error).message}`)
      }
      cache.set(dir, notice)
    }
    return notice
  }
  return {
    name: 'qijenchen:third-party-notices',
    apply: 'build',
    augmentChunkHash(chunk) {
      const dirs = axeDirsOf(chunk)
      if (dirs.length === 0) return undefined
      return dirs.map((dir) => sourceLocationLine(noticeFor(this, dir))).join('\n')
    },
    generateBundle(_options, bundle) {
      const found = new Map<string, { notice: AxeNotice; files: string[] }>()
      for (const output of Object.values(bundle)) {
        if (output.type !== 'chunk') continue
        const dirs = axeDirsOf(output)
        if (dirs.length === 0) continue
        const lines = dirs.map((dir) => sourceLocationLine(noticeFor(this, dir)))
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
        for (const dir of dirs) {
          const entry = found.get(dir) ?? { notice: noticeFor(this, dir), files: [] }
          entry.files.push(output.fileName)
          found.set(dir, entry)
        }
      }
      if (found.size === 0) return
      const entries = [...found.values()].sort((a, b) => a.notice.version.localeCompare(b.notice.version) || a.notice.dir.localeCompare(b.notice.dir))
      for (const entry of entries) entry.files.sort()
      this.emitFile({ type: 'asset', fileName: THIRD_PARTY_NOTICES_FILE, source: renderNotices(entries) })
    },
  }
}
