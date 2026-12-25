// 消費端升版改寫器 —— 讀變更帳本(../../ds-changes.json,隨 npm 出貨),不寫死任何規則。
//
// `qijenchen-ds-codemod upgrade [--from <版>]`:選出 from(不含)到已裝版(含)之間的帳本節,套用所有帶 fix 的條目
// (rename-prop〔可帶值對照〕/ rename-export / rename-token / add-column-meta / replace-import / add-type-argument / remove-option-keys),再列出剩下的條目在消費端的使用處(檔:行、do、spec),
// 以及每條 behavior / default 影響到的使用處。有歧義的地方擋下不改(那個檔整個不動,列在報告裡)。
// add-column-meta(2026-12-04 BL-168 (2)):在「某個參數是某個字面值」的元件(例:rowHeight="hug" 的 DataTable)的欄定義裡,
// 某幾種 meta.type 的欄補上一個 meta 鍵(例:wrap: true)。欄定義追得到才改(同檔、字面陣列 / 物件、useMemo、陣列展開);
// 追不到的(別的檔、參數、動態組出來的、同一份欄也給不符合條件的表用)逐筆列成「要人工處理」,不改、不擋同檔的其他改寫。
// 外部套件換大版(2026-12-15 BL-543 ③;同日第三波起只認帳本宣告):範圍裡條目的 externalMajors 宣告的套件(例 @tanstack/react-table、react-day-picker),
// 掃描範圍內與上層資料夾的 package.json 直接相依它、大版跟已裝 DS 宣告的不同 → 範圍改成 DS 宣告的;
// 對它做的 declare module、沒約束的型別參數傳給新版有約束的位置 → 逐筆列成要手改(見 externalSwaps 那一段)。
// 解析不了的程式檔(2026-12-15 第三波):全文沒有 DS 套件名、範圍裡規則提到的外部套件名,也沒有 token / class 要改 → 沒有任何規則碰得到,
// 略過不擋、列在報告「解析不了、略過」;其餘照擋(syntax-error,整檔不動)。
// 讀不到帳本或版本 = 儀器失效,不當成「沒有要改的」。
//
// 改寫一律走 TypeScript AST(JSX 屬性、import 綁定;改 import 只動被拿掉 / 加上的名字,換行照原樣)與整個名字邊界的比對(CSS 變數、class);
// 每一處改寫都記成 proposal(檔案 before/after 雜湊 + 編輯清單 + digest),套用走 shared/safe-filesystem 的原子交易。
//
// 重跑防線:(1) 掃描範圍有未 commit 的檔就拒跑;(2) 沒給 --from 時起點版本只讀 git HEAD 的宣告(不往 main / origin 找);
// (3) 套用成功後在 .git/ 底下留戳記(from → to、範圍、改過的檔),同一組 from → to 在重疊範圍再跑就拒跑 —— 「已經套過」只認這一道
// (2026-12-15 BL-543 ①:HEAD 已宣告新版不代表套過,升級交易先 commit 版號再跑 --from)。(1)(3) 都 --force 才放行。
// 已知限制:--root 不是 git repo 的最上層 / 不是 git repo 時拿不到 .git,第 (3) 道不存在,報告寫明「不要再跑第二次」;
// 戳記只在跑過的那一份 clone 的 .git 裡,別的 clone(同事跑完、commit 後 pull 下來)再明給舊的 --from 跑,擋不住。
// 任何一條規則丟錯 → 只把那個檔擋下(codemod-internal-error,整檔不改),其他檔與報告照常。

import { execFileSync } from 'node:child_process'
import { lstatSync, readdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import {
  SHA256_PATTERN,
  applyAtomicOperations,
  canonicalRoot,
  compareUtf8Bytes,
  exactKeys,
  portablePath,
  readStableFile,
  sha256,
  stableStringify,
} from '../shared/safe-filesystem.mjs'
import { compareVersions, entriesBetween, LEDGER_PACKAGE_PATH, ledgerShapeProblems, parseSpecRef, parseVersion } from '../changes/ledger.mjs'

export const CODEMOD_TOOL_VERSION = '2.2.0'
export const DS_PACKAGE_NAME = '@qijenchen/design-system'
const PROPOSAL_KIND = 'qijenchen-design-system-upgrade-proposal'
const PROPOSAL_SCHEMA_VERSION = 3
const PACKAGE_ROOT = fileURLToPath(new URL('../../', import.meta.url))
const SCRIPT_EXTENSIONS = new Set(['.js', '.jsx', '.ts', '.tsx', '.mjs', '.mts', '.cjs', '.cts'])
const SOURCE_EXTENSIONS = new Set([...SCRIPT_EXTENSIONS, '.css'])
const EXCLUDED_DIRECTORIES = new Set([
  '.git', '.next', '.parcel-cache', '.turbo', '.visual-candidates', 'build', 'coverage', 'dist',
  'node_modules', 'storybook-static', 'tmp',
])
const fatalUtf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: false })

export class CodemodInstrumentError extends Error {}

function fail(message) {
  throw new Error(`design-system codemod blocked:${message}`)
}

const dsModule = (value) => value === DS_PACKAGE_NAME || value.startsWith(`${DS_PACKAGE_NAME}/`)
const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function scriptKind(path) {
  const extension = extname(path).toLowerCase()
  if (extension === '.tsx') return ts.ScriptKind.TSX
  if (extension === '.jsx') return ts.ScriptKind.JSX
  if (['.js', '.mjs', '.cjs'].includes(extension)) return ts.ScriptKind.JS
  return ts.ScriptKind.TS
}

function lineColumn(source, position) {
  let line = 1
  let last = -1
  for (let index = source.indexOf('\n'); index !== -1 && index < position; index = source.indexOf('\n', index + 1)) { line += 1; last = index }
  return { line, column: position - last }
}

// ── 帳本與版本 ─────────────────────────────────────────────────────────────────────
/** 已裝的 DS(本工具所在的那一包)的版本與帳本。讀不到 = 儀器失效。 */
export function readInstalledLedger(packageRoot = PACKAGE_ROOT) {
  let pkg
  try { pkg = JSON.parse(readFileSync(join(packageRoot, 'package.json'), 'utf8')) } catch (error) { throw new CodemodInstrumentError(`讀不到已裝 DS 的 package.json(${packageRoot}):${error.message}`) }
  if (pkg?.name !== DS_PACKAGE_NAME) throw new CodemodInstrumentError(`${packageRoot} 不是 ${DS_PACKAGE_NAME}(name = ${pkg?.name})`)
  try { parseVersion(pkg.version) } catch { throw new CodemodInstrumentError(`已裝 DS 的版本「${pkg.version}」不是 semver`) }
  let ledger
  const ledgerPath = join(packageRoot, LEDGER_PACKAGE_PATH)
  try { ledger = JSON.parse(readFileSync(ledgerPath, 'utf8')) } catch (error) { throw new CodemodInstrumentError(`讀不到變更帳本 ${ledgerPath}:${error.message}`) }
  const problems = ledgerShapeProblems(ledger)
  if (problems.length) throw new CodemodInstrumentError(`變更帳本形狀不對:${problems.slice(0, 3).join(';')}`)
  return { version: pkg.version, ledger, ledgerSha256: sha256(Buffer.from(stableStringify(ledger))), packageRoot }
}

function declaredVersion(manifest) {
  const raw = manifest?.dependencies?.[DS_PACKAGE_NAME] ?? manifest?.devDependencies?.[DS_PACKAGE_NAME]
  if (typeof raw !== 'string') return null
  const cleaned = raw.trim().replace(/^[\^~=]/, '')
  try { parseVersion(cleaned); return cleaned } catch { return null }
}

/** 消費端 HEAD(最後一次 commit)的 package.json 宣告的 DS 版本;讀不到回 null */
export function committedVersion({ repoRoot, readGit = defaultReadGit }) {
  const text = readGit(repoRoot, ['show', 'HEAD:package.json'])
  if (text === null) return null
  try { return declaredVersion(JSON.parse(text)) } catch { return null }
}

/**
 * 升版的起點:--from 有給就用;沒給就讀消費端 HEAD 的 package.json 宣告的 DS 版本(sync-all 改了版號、還沒 commit 時 HEAD 還是舊版)。
 * HEAD 已經宣告已裝版 = 讀不出起點(版號已 commit:可能是這次升版已 commit 過,也可能是升級交易先 commit 版號、改寫還沒跑),
 * 回傳已裝版(選不到任何節),報告寫明「版號先 commit 的請明給 --from」(upgradeConsumer)——
 * 不往 main / origin/main 找舊版,否則 commit 之後重跑會把同一批改名再套一次(xs→sm 之後又 sm→md)。
 * 讀不到 HEAD 的宣告 = 儀器失效(請明給 --from),不猜。
 */
export function resolveFromVersion({ repoRoot, from = null, installed, readGit = defaultReadGit }) {
  if (from) {
    try { parseVersion(from) } catch { throw new CodemodInstrumentError(`--from「${from}」不是 semver 版本號`) }
    if (compareVersions(from, installed) > 0) throw new CodemodInstrumentError(`--from ${from} 比已裝的 ${installed} 還新`)
    return from.replace(/^v/, '')
  }
  const version = committedVersion({ repoRoot, readGit })
  if (!version) throw new CodemodInstrumentError(`讀不出升版前的 DS 版本(git HEAD 的 package.json 沒有宣告 ${DS_PACKAGE_NAME})—— 請明給 --from <升版前的版本>`)
  return compareVersions(version, installed) < 0 ? version : installed
}

/** 改寫範圍外的檔:升版流程先跑 sync-all 改版號與 lock,這些未 commit 的改動不擋 */
const UPGRADE_DIRTY_EXEMPT = new Set(['package.json', 'package-lock.json', 'npm-shrinkwrap.json', 'pnpm-lock.yaml', 'yarn.lock', 'lock.json'])

// ── 重跑戳記(.git 底下,不會被 commit)────────────────────────────────────────────────
// 套用成功後在 .git/ 底下記下這次的 from → to、掃描範圍與改過的檔;同一組 from → to、範圍重疊的再跑 → 拒跑(--force 才跑)。
// 只看 git 狀態擋不住「src 已 commit、版號還沒 commit」:那時 src 乾淨、HEAD 仍宣告舊版,同一批改名會再套一次(xs→sm 又 sm→md)。
// 已知限制:--root 不是 git repo 的最上層(或根本不是 git repo)時拿不到 .git,不留戳記,只能靠「不要跑第二次」。
export const UPGRADE_STAMP_FILE = 'qijenchen-ds-codemod-upgrade.json'
const UPGRADE_STAMP_KIND = 'qijenchen-ds-codemod-upgrade-stamp'

/** --root 自己的 .git 目錄(--root 必須正好是 git 最上層;子資料夾 / 外層別的 repo 一律不算)。拿不到回 null。 */
export function upgradeStampPath({ repoRoot, readGit = defaultReadGit }) {
  const top = readGit(repoRoot, ['rev-parse', '--show-toplevel'])
  const dir = readGit(repoRoot, ['rev-parse', '--absolute-git-dir'])
  if (top === null || dir === null) return null
  const gitDir = dir.trim()
  if (!isAbsolute(gitDir)) return null
  try {
    if (realpathSync(top.trim()) !== realpathSync(resolve(repoRoot))) return null
    if (!lstatSync(gitDir).isDirectory()) return null
  } catch { return null }
  return join(gitDir, UPGRADE_STAMP_FILE)
}

function readUpgradeStamp(path) {
  let text
  try { text = readFileSync(path, 'utf8') } catch (error) { if (error?.code === 'ENOENT') return { runs: [] }; throw error }
  let stamp
  try { stamp = JSON.parse(text) } catch { fail(`upgrade stamp ${path} is not valid JSON — delete it or pass --force`) }
  if (stamp?.kind !== UPGRADE_STAMP_KIND || !Array.isArray(stamp.runs)) fail(`upgrade stamp ${path} has an unknown shape — delete it or pass --force`)
  return stamp
}

const rootsOverlap = (a, b) => a.some((x) => b.some((y) => x === '.' || y === '.' || x === y || x.startsWith(`${y}/`) || y.startsWith(`${x}/`)))

/** 套用成功後記一筆(同一組 from → to + 同一份範圍覆寫舊的那筆);拿不到 .git 回 false */
export function recordUpgradeStamp({ repoRoot, readGit = defaultReadGit, run }) {
  const path = upgradeStampPath({ repoRoot, readGit })
  if (!path) return false
  const stamp = readUpgradeStamp(path)
  const runs = stamp.runs.filter((r) => !(r.from === run.from && r.to === run.to && stableStringify(r.sourceRoots) === stableStringify(run.sourceRoots)))
  const next = { kind: UPGRADE_STAMP_KIND, schemaVersion: 1, runs: [...runs, run] }
  const temporary = `${path}.${process.pid}.tmp`
  writeFileSync(temporary, `${JSON.stringify(next, null, 2)}\n`)
  renameSync(temporary, path)
  return true
}

/**
 * 改寫前的安全檢查(Next.js codemod 同樣做法:工作區不乾淨就拒跑):掃描範圍內有未 commit 的檔 → 擋(同一批改名重套會連鎖);
 * .git 裡的戳記記著同一組 from → to 已在重疊的範圍跑過 → 擋(src 先 commit、版號還沒 commit 時,git 狀態看不出來)。force 才放行。
 * 不是 git repo = 證明不了乾淨 → 擋。
 * 「這一組 from → to 已經套過」只認戳記(2026-12-15 BL-543 ①):HEAD 宣告的 DS 版本只說明版號 commit 了沒,不說明改寫套過沒 ——
 * 升級交易先 commit 版號、再跑 `upgrade --from <舊版>` 時 HEAD 已宣告新版、改寫一次都還沒套,不能擋(M37)。
 */
export function upgradePreflight({ repoRoot, sourceRoots, from, installed, readGit = defaultReadGit, force = false }) {
  if (force) return
  const status = readGit(repoRoot, ['status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=all', '--', ...sourceRoots])
  if (status === null) fail('cannot read git status of the source roots (not a git repository?) — commit first, or pass --force')
  // -z:檔名原樣、以 NUL 分隔(不帶的話有中文或空白的檔名會變成帶引號的跳脫字,訊息印出來對不到檔);--no-renames:一筆一個路徑
  const dirty = status.split('\0').filter(Boolean).map((entry) => entry.slice(3))
    .filter((path) => !UPGRADE_DIRTY_EXEMPT.has(path.split('/').pop()))
  if (dirty.length) fail(`uncommitted changes in the source roots (${dirty.slice(0, 5).join(', ')}${dirty.length > 5 ? ', …' : ''}) — commit or stash them first so a re-run cannot apply the same renames twice, or pass --force`)
  const fromVersion = resolveFromVersion({ repoRoot, from, installed, readGit })
  if (fromVersion === installed) return
  const stampPath = upgradeStampPath({ repoRoot, readGit })
  if (!stampPath) return
  const roots = sourceRoots.map((item) => (item === '.' ? '.' : portablePath(item, 'codemod source root', fail)))
  const prior = readUpgradeStamp(stampPath).runs.find((r) => r.from === fromVersion && r.to === installed && Array.isArray(r.sourceRoots) && rootsOverlap(r.sourceRoots, roots))
  if (prior) fail(`this upgrade (${fromVersion} → ${installed}) already ran over ${prior.sourceRoots.join(', ')} (stamp ${stampPath}, ${prior.files?.length ?? 0} files changed); running it again would apply the same renames twice — if you reverted that run, pass --force`)
}

function defaultReadGit(cwd, args) {
  try { return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }) } catch { return null }
}

// ── 規則:帳本條目的 fix → 改寫表(跨節串接,同一節同時生效)───────────────────────────
/**
 * 依版本順序把各節的 fix 疊成一張表:後面的節把前面某條的 `to` 再改名時,前面那條直接接到最後的名字(A→B、B→C ⇒ A→C);
 * 同一節裡的規則同時生效、不互相串接(例:同一版 --radius-sm → --radius-md 與 --radius-xs → --radius-sm,xs 只到 sm)。
 */
export function buildRules(selected) {
  const props = new Map() // `${component}\0${from}` → { component, from, to, values, pxToNumber, ids }
  const exports = new Map()
  const tokens = new Map()
  const classes = new Map()
  const columnMeta = [] // add-column-meta:{ component, columnsProp, when, types, key, value, ids }(不串接;同 key 的兩條值不同 = 帳本衝突)
  // 外部套件換版(2026-12-13 BL-011):不串接;同一個外部名字換成兩個不同的 DS 出口 = 帳本衝突
  const imports = [] // replace-import:{ module, from, to, ids }
  const typeArguments = [] // add-type-argument:{ module, type, argument, counts, ids }
  const optionKeys = [] // remove-option-keys:{ component, prop, keys, module, ids }
  const byVersion = new Map()
  for (const { version, entry } of selected) {
    if (!entry.fix) continue
    if (!byVersion.has(version)) byVersion.set(version, [])
    byVersion.get(version).push(entry)
  }
  const chainSimple = (map, additions) => {
    for (const [from, rule] of additions) {
      for (const prior of map.values()) if (prior.to === from) { prior.to = rule.to; prior.ids.push(...rule.ids) }
    }
    for (const [from, rule] of additions) {
      if (map.has(from) && map.get(from).to !== rule.to) fail(`ledger rename conflict for ${from}: ${map.get(from).to} vs ${rule.to}`)
      map.set(from, map.get(from) ? { ...map.get(from), ids: [...map.get(from).ids, ...rule.ids] } : rule)
    }
  }
  for (const entries of byVersion.values()) {
    const propAdds = new Map()
    const exportAdds = new Map()
    const tokenAdds = new Map()
    const classAdds = new Map()
    for (const entry of entries) {
      const fix = entry.fix
      if (fix.op === 'rename-prop') {
        for (const component of fix.components) {
          propAdds.set(`${component}\0${fix.from}`, {
            component, from: fix.from, to: fix.to, values: fix.values ?? null, pxToNumber: Boolean(fix.pxToNumber), ids: [entry.id],
          })
        }
      } else if (fix.op === 'rename-export') {
        exportAdds.set(fix.from, { to: fix.to, ids: [entry.id] })
      } else if (fix.op === 'rename-token') {
        tokenAdds.set(fix.from, { to: fix.to, ids: [entry.id] })
        if (fix.classes) {
          for (const prefix of fix.classes.prefixes) classAdds.set(`${prefix}-${fix.classes.from}`, { to: `${prefix}-${fix.classes.to}`, ids: [entry.id] })
        }
      } else if (fix.op === 'add-column-meta') {
        for (const component of fix.components) {
          const prior = columnMeta.find((r) => r.component === component && r.key === fix.key)
          if (prior && stableStringify(prior.value) !== stableStringify(fix.value)) fail(`ledger add-column-meta conflict for ${component} meta.${fix.key}`)
          columnMeta.push({ component, columnsProp: fix.columnsProp, when: fix.when, types: fix.types, key: fix.key, value: fix.value, ids: [entry.id] })
        }
      } else if (fix.op === 'replace-import') {
        const prior = imports.find((r) => r.module === fix.module && r.from === fix.from)
        if (prior && prior.to !== fix.to) fail(`ledger replace-import conflict for ${fix.module} ${fix.from}: ${prior.to} vs ${fix.to}`)
        if (prior) prior.ids.push(entry.id)
        else imports.push({ module: fix.module, from: fix.from, to: fix.to, ids: [entry.id] })
      } else if (fix.op === 'add-type-argument') {
        const prior = typeArguments.find((r) => r.module === fix.module && r.type === fix.type)
        if (prior && (prior.argument !== fix.argument || stableStringify(prior.counts) !== stableStringify(fix.counts))) fail(`ledger add-type-argument conflict for ${fix.module} ${fix.type}`)
        if (prior) prior.ids.push(entry.id)
        else typeArguments.push({ module: fix.module, type: fix.type, argument: fix.argument, counts: [...fix.counts], ids: [entry.id] })
      } else if (fix.op === 'remove-option-keys') {
        for (const component of fix.components) optionKeys.push({ component, prop: fix.prop, keys: [...fix.keys], module: fix.module, ids: [entry.id] })
      }
    }
    for (const [key, rule] of propAdds) {
      for (const prior of props.values()) {
        if (prior.component !== rule.component || prior.to !== rule.from) continue
        // 前一條改到的名字這一節又改:名字接上;值對照疊起來(前一條的新值再經這一條的對照)
        prior.to = rule.to
        if (rule.values) {
          const composed = {}
          for (const [k, v] of Object.entries(prior.values ?? {})) composed[k] = Object.hasOwn(rule.values, String(v)) ? rule.values[String(v)] : v
          prior.values = { ...rule.values, ...composed }
        }
        prior.pxToNumber = prior.pxToNumber || rule.pxToNumber
        prior.ids.push(...rule.ids)
      }
      props.set(key, props.get(key) ? { ...props.get(key), ...rule, ids: [...props.get(key).ids, ...rule.ids] } : rule)
    }
    chainSimple(exports, exportAdds)
    chainSimple(tokens, tokenAdds)
    chainSimple(classes, classAdds)
  }
  return { props, exports, tokens, classes, columnMeta, imports, typeArguments, optionKeys }
}

/** 名字邊界比對的正則(CSS 變數 / class;長的先比,避免前綴吃掉) */
function nameRegex(names) {
  const list = [...names].sort((a, b) => b.length - a.length).map(escapeRegExp)
  return list.length ? new RegExp(`(?<![\\w-])(?:${list.join('|')})(?![\\w-])`, 'g') : null
}

// ── 掃檔 ─────────────────────────────────────────────────────────────────────────
// 消費端的 package.json(BL-543 ③):掃描範圍裡的每一份,加上範圍上層各資料夾的(`--source apps/tasks/src` → apps/tasks/package.json 與根目錄的)。
// 跟原始碼一起進 inventory(規劃後被動過照樣擋),只有外部套件換大版時才可能改它的相依範圍。
const MANIFEST_FILE = 'package.json'
const isManifest = (path) => path.split('/').pop() === MANIFEST_FILE

/** skipLinks:只列檔名給「還有哪些沒看」用(accounting.mjs),遇到符號連結跳過;要改檔、要判定的掃描照舊擋下。 */
export function scanSourceFiles(root, sourceRoots, { skipLinks = false } = {}) {
  const found = []
  const visit = (relativePath) => {
    const absolute = resolve(root, relativePath)
    const entries = readdirSync(absolute, { withFileTypes: true })
      .sort((a, b) => compareUtf8Bytes(a.name, b.name))
    for (const entry of entries) {
      const child = relativePath === '.' ? entry.name : `${relativePath}/${entry.name}`
      if (entry.isSymbolicLink() && skipLinks) continue
      if (entry.isSymbolicLink()) fail(`source traversal crosses a symbolic link:${child}`)
      if (entry.isDirectory()) {
        if (!EXCLUDED_DIRECTORIES.has(entry.name)) visit(child)
        continue
      }
      if (!entry.isFile()) fail(`source traversal found an unsupported filesystem entry:${child}`)
      if (entry.name === MANIFEST_FILE || SOURCE_EXTENSIONS.has(extname(entry.name).toLowerCase())) found.push(child)
    }
  }
  for (const sourceRoot of sourceRoots) {
    const segments = sourceRoot === '.' ? [] : sourceRoot.split('/')
    for (let depth = 0; depth < segments.length; depth += 1) {
      const candidate = [...segments.slice(0, depth), MANIFEST_FILE].join('/')
      let info = null
      try { info = lstatSync(resolve(root, candidate)) } catch { /* 沒有這一份 */ }
      if (info?.isFile()) found.push(candidate)
    }
  }
  for (const sourceRoot of sourceRoots) {
    const read = readStableFileOrDirectory(root, sourceRoot)
    if (read === 'directory') visit(sourceRoot)
    else if (isManifest(sourceRoot) || SOURCE_EXTENSIONS.has(extname(sourceRoot).toLowerCase())) found.push(sourceRoot)
    else fail(`source root file has an unsupported extension:${sourceRoot}`)
  }
  return [...new Set(found)].sort(compareUtf8Bytes)
}

function readStableFileOrDirectory(root, relativePath) {
  const absolute = resolve(root, relativePath)
  const rel = relative(root, absolute)
  if (rel === '..' || rel.startsWith(`..${sep}`)) fail(`source root escapes repository:${relativePath}`)
  let cursor = root
  for (const segment of rel.split(sep).filter(Boolean)) {
    cursor = resolve(cursor, segment)
    const info = lstatSync(cursor)
    if (info.isSymbolicLink()) fail(`source root crosses a symbolic link:${relativePath}`)
    if (cursor !== absolute && !info.isDirectory()) fail(`source root crosses a non-directory:${relativePath}`)
  }
  const info = lstatSync(absolute)
  if (info.isDirectory()) return 'directory'
  if (info.isFile() && info.nlink === 1) return 'file'
  fail(`source root must be a real directory or single-link regular file:${relativePath}`)
}

function renameLocations(fileName, source, position) {
  const snapshots = new Map([[fileName, ts.ScriptSnapshot.fromString(source)]])
  const host = {
    getCompilationSettings: () => ({
      allowJs: true, jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler, target: ts.ScriptTarget.ESNext, noResolve: true,
    }),
    getScriptFileNames: () => [fileName],
    getScriptVersion: () => '1',
    getScriptSnapshot: (path) => {
      if (snapshots.has(path)) return snapshots.get(path)
      const body = ts.sys.readFile(path)
      return body === undefined ? undefined : ts.ScriptSnapshot.fromString(body)
    },
    getCurrentDirectory: () => process.cwd(),
    getDefaultLibFileName: (options) => ts.getDefaultLibFilePath(options),
    fileExists: ts.sys.fileExists,
    readFile: ts.sys.readFile,
    readDirectory: ts.sys.readDirectory,
  }
  const service = ts.createLanguageService(host)
  try {
    return service.findRenameLocations(fileName, position, false, false, { providePrefixAndSuffixTextForRename: false }) ?? []
  } finally {
    service.dispose()
  }
}

// ── 使用處(剩下的條目要列到哪裡)────────────────────────────────────────────────────
/** 條目的 target → 消費端看得到的「元件 + 參數」(`DialogContentProps.maxWidth` → DialogContent / maxWidth;Labels → 元件的 labels) */
function componentTarget(entry) {
  if (!['prop', 'default', 'behavior'].includes(entry.surface)) return null
  const m = /^([A-Z][A-Za-z0-9]*?)(OwnProps|Props|Labels)?\.([A-Za-z_$][\w$]*)$/.exec(entry.target)
  // context 的值 / hook 回傳(XContext、XContextValue)與 ColumnMeta 這類型別成員不是 JSX 元件,找 <X …> 永遠找不到
  if (!m || /Context(Value)?$/.test(m[1]) || m[1] === 'ColumnMeta') return null
  if (entry.surface !== 'default' && !m[2] && entry.surface !== 'prop') return null
  return { component: m[1], prop: m[2] === 'Labels' ? 'labels' : m[3], member: m[3], labels: m[2] === 'Labels' }
}

// ── add-column-meta:欄定義補 meta 鍵 ─────────────────────────────────────────────────
const unwrapExpression = (node) => {
  let n = node
  while (n && (ts.isParenthesizedExpression(n) || ts.isAsExpression(n) || ts.isSatisfiesExpression(n) || ts.isTypeAssertionExpression(n) || ts.isNonNullExpression(n))) n = n.expression
  return n
}
const propertyName = (p) => (p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) ? p.name.text : null)
const findProperty = (object, name) => object.properties.find((p) => ts.isPropertyAssignment(p) && propertyName(p) === name) ?? null
const isUseMemoCall = (node) => ts.isCallExpression(node)
  && ((ts.isIdentifier(node.expression) && node.expression.text === 'useMemo') || (ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'useMemo'))
/** 函式的回傳式:表達式本體,或區塊裡唯一的 return(巢狀函式裡的 return 不算) */
function returnedExpression(fn) {
  if (!fn || !(ts.isArrowFunction(fn) || ts.isFunctionExpression(fn))) return null
  if (!ts.isBlock(fn.body)) return fn.body
  const returns = []
  const walk = (n) => { if (ts.isReturnStatement(n)) returns.push(n); else if (!ts.isFunctionLike(n)) ts.forEachChild(n, walk) }
  ts.forEachChild(fn.body, walk)
  return returns.length === 1 && returns[0].expression ? returns[0].expression : null
}
/** 只看這一個檔的型別檢查器(不解析 import、不載標準庫):用來把識別字對回它在檔內的宣告、找出同一個宣告的每一次引用(分得出不同函式裡的同名 const) */
function singleFileChecker(sourceFile) {
  const options = { noResolve: true, noLib: true, allowJs: true, jsx: ts.JsxEmit.Preserve, target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, types: [] }
  const host = ts.createCompilerHost(options)
  host.getSourceFile = (name) => (name === sourceFile.fileName ? sourceFile : undefined)
  host.fileExists = (name) => name === sourceFile.fileName
  host.readFile = (name) => (name === sourceFile.fileName ? sourceFile.text : undefined)
  return ts.createProgram({ rootNames: [sourceFile.fileName], options, host }).getTypeChecker()
}

/**
 * 一條 add-column-meta 規則在一個檔裡的改寫:找出 `<元件 when.prop="when.value" columnsProp={…}>`,把欄定義追到字面物件,
 * meta.type 在 types 裡的欄在 `type` 屬性後面補 `key: value`。只改「追得到、而且每一個用到它的元件都符合 when」的欄;
 * 其餘逐筆列成使用處(要人工處理),不改、也不擋同檔的其他改寫。
 */
function columnMetaEdits({ sourceFile, rule, componentOf, literalOf, addEdit, addSite }) {
  const elements = []
  const findElements = (n) => {
    if ((ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) && componentOf(n.tagName) === rule.component) elements.push(n)
    ts.forEachChild(n, findElements)
  }
  findElements(sourceFile)
  if (!elements.length) return
  const checker = singleFileChecker(sourceFile)
  const id = rule.ids[0]
  const tag = `column-meta:${rule.ids.join('+')}`
  const at = (node) => node.getStart(sourceFile)
  const lineOf = (node) => sourceFile.getLineAndCharacterOfPosition(at(node)).line + 1
  const set = `${rule.key}: ${JSON.stringify(rule.value)}`
  const typeList = Object.keys(rule.types).join(' / ')
  const head = `<${rule.component} ${rule.when.prop}="${rule.when.value}">`
  const seenSites = new Set()
  const site = (node, note) => { const k = `${at(node)}\0${note}`; if (!seenSites.has(k)) { seenSites.add(k); addSite(at(node), id, note) } }
  const attrOf = (element, name) => element.attributes.properties.find((a) => ts.isJsxAttribute(a) && a.name.getText(sourceFile) === name) ?? null
  const whenState = (element) => {
    const attr = attrOf(element, rule.when.prop)
    if (!attr) return element.attributes.properties.some((a) => ts.isJsxSpreadAttribute(a)) ? 'spread' : 'no'
    const literal = literalOf(attr)
    if (!literal) return 'dynamic'
    return literal.key === String(rule.when.value) ? 'yes' : 'no'
  }
  // 每個宣告(symbol)在檔內的引用:識別字、簡寫屬性 `{ cols }`、`export { cols }` 都算
  const refs = new Map()
  const addRef = (symbol, node) => { if (!symbol) return; if (!refs.has(symbol)) refs.set(symbol, []); refs.get(symbol).push(node) }
  const collectRefs = (n) => {
    if (ts.isShorthandPropertyAssignment(n)) addRef(checker.getShorthandAssignmentValueSymbol(n), n)
    else if (ts.isExportSpecifier(n)) addRef(checker.getExportSpecifierLocalTargetSymbol(n), n)
    else if (ts.isIdentifier(n) && !(n.parent && (ts.isShorthandPropertyAssignment(n.parent) || ts.isExportSpecifier(n.parent)))) addRef(checker.getSymbolAtLocation(n), n)
    ts.forEachChild(n, collectRefs)
  }
  collectRefs(sourceFile)
  /** 識別字 → 檔內的 const 宣告(追不到回原因) */
  const declarationOf = (identifier) => {
    const symbol = checker.getSymbolAtLocation(identifier)
    const decl = symbol?.valueDeclaration ?? symbol?.declarations?.[0]
    if (!decl) return { why: `${identifier.text} 不是這個檔裡的宣告(從別的檔 import,或全域)` }
    if (ts.isImportSpecifier(decl) || ts.isImportClause(decl) || ts.isNamespaceImport(decl)) return { why: `${identifier.text} 從別的檔 import` }
    if (!ts.isVariableDeclaration(decl) || !ts.isIdentifier(decl.name) || !decl.initializer || !(ts.getCombinedNodeFlags(decl) & ts.NodeFlags.Const)) return { why: `${identifier.text} 不是有初始值的 const(參數、let 或解構)` }
    return { symbol, decl }
  }
  /** 一個運算式「當成欄定義用」時,最後落到哪裡:元件的 columnsProp、另一個 const 宣告,或看不懂 */
  const ownerOf = (node) => {
    let n = node
    for (;;) {
      const p = n.parent
      if (!p) return null
      if (ts.isParenthesizedExpression(p) || ts.isAsExpression(p) || ts.isSatisfiesExpression(p) || ts.isTypeAssertionExpression(p) || ts.isNonNullExpression(p)) { n = p; continue }
      if (ts.isSpreadElement(p) && ts.isArrayLiteralExpression(p.parent)) { n = p.parent; continue }
      if (ts.isArrowFunction(p) || ts.isReturnStatement(p)) {
        const fn = ts.isArrowFunction(p) ? p : ts.findAncestor(p, (x) => ts.isFunctionLike(x))
        if (!fn || returnedExpression(fn) !== n || !isUseMemoCall(fn.parent) || fn.parent.arguments[0] !== fn) return null
        n = fn.parent
        continue
      }
      if (ts.isVariableDeclaration(p) && p.initializer === n && ts.isIdentifier(p.name)) return { decl: p }
      if (ts.isJsxExpression(p) && ts.isJsxAttribute(p.parent) && p.parent.name.getText(sourceFile) === rule.columnsProp) {
        const element = p.parent.parent.parent
        return componentOf(element.tagName) === rule.component ? { element } : null
      }
      return null
    }
  }
  /** 一個 const 宣告的欄定義被哪些元件用到(含經由別的陣列展開);有看不懂的用法、或 export 出去 → unknown */
  const usageCache = new Map()
  const usageOf = (symbol, decl, stack = new Set()) => {
    if (usageCache.has(symbol)) return usageCache.get(symbol)
    const result = { elements: [], unknown: [] }
    if (ts.getCombinedModifierFlags(decl) & ts.ModifierFlags.Export) result.unknown.push('export 出去,別的檔可能也在用')
    if (stack.has(symbol)) { result.unknown.push('循環引用'); return result }
    for (const ref of refs.get(symbol) ?? []) {
      if (ref === decl.name) continue
      const owner = ts.isIdentifier(ref) ? ownerOf(ref) : null
      if (owner?.element) result.elements.push(owner.element)
      else if (owner?.decl) {
        const inner = usageOf(checker.getSymbolAtLocation(owner.decl.name), owner.decl, new Set([...stack, symbol]))
        result.elements.push(...inner.elements)
        result.unknown.push(...inner.unknown)
      } else result.unknown.push(`第 ${lineOf(ref)} 行的用法 codemod 看不懂`)
    }
    usageCache.set(symbol, result)
    return result
  }
  const resolveColumns = (expression, owner, stack, out, unresolved) => {
    const e = unwrapExpression(expression)
    if (ts.isArrayLiteralExpression(e)) {
      for (const element of e.elements) resolveColumn(element, owner, stack, out, unresolved)
      return
    }
    if (ts.isIdentifier(e)) {
      const found = declarationOf(e)
      if (!found.decl) { unresolved.push([e, found.why]); return }
      if (stack.has(found.symbol)) { unresolved.push([e, `${e.text} 循環引用`]); return }
      resolveColumns(found.decl.initializer, { symbol: found.symbol, decl: found.decl }, new Set([...stack, found.symbol]), out, unresolved)
      return
    }
    if (isUseMemoCall(e)) {
      const body = returnedExpression(e.arguments[0])
      if (body) { resolveColumns(body, owner, stack, out, unresolved); return }
    }
    unresolved.push([e, '欄定義是執行時才組出來的(函式呼叫、map / filter、條件式等)'])
  }
  const resolveColumn = (element, owner, stack, out, unresolved) => {
    if (ts.isSpreadElement(element)) { resolveColumns(element.expression, owner, stack, out, unresolved); return }
    const e = unwrapExpression(element)
    let object = null
    if (ts.isObjectLiteralExpression(e)) object = e
    else if (ts.isCallExpression(e) && ts.isPropertyAccessExpression(e.expression) && ['accessor', 'display', 'group'].includes(e.expression.name.text)) {
      const arg = e.arguments[e.expression.name.text === 'accessor' ? 1 : 0]
      if (!arg) return // columnHelper.accessor('x') 沒有欄設定 = 沒有 meta.type
      object = ts.isObjectLiteralExpression(unwrapExpression(arg)) ? unwrapExpression(arg) : null
    }
    if (!object) { unresolved.push([e, '這一欄不是字面物件(也不是 columnHelper 的 accessor / display / group)']); return }
    const group = findProperty(object, 'columns')
    if (group) resolveColumns(group.initializer, owner, stack, out, unresolved)
    out.push({ object, owner })
  }
  /** 一欄要怎麼處理:null = 不相干 / 已經是;{ note } = 列出來;{ typeProperty } = 改 */
  const decide = (object) => {
    const metaProperty = findProperty(object, 'meta')
    if (!metaProperty) return object.properties.some((p) => ts.isSpreadAssignment(p)) ? { note: 'meta 可能從物件展開帶進來' } : null
    const meta = unwrapExpression(metaProperty.initializer)
    if (!ts.isObjectLiteralExpression(meta)) return { note: 'meta 不是字面物件' }
    const typeProperty = findProperty(meta, 'type')
    const spread = meta.properties.some((p) => ts.isSpreadAssignment(p))
    if (!typeProperty) return spread ? { note: 'meta.type 可能從物件展開帶進來' } : null
    const type = unwrapExpression(typeProperty.initializer)
    if (!ts.isStringLiteral(type) && !ts.isNoSubstitutionTemplateLiteral(type)) return { note: 'meta.type 是動態值' }
    const policy = rule.types[type.text]
    if (!policy) return null
    const has = (key) => meta.properties.some((p) => propertyName(p) === key)
    if ((policy.skipIf ?? []).some(has)) return null
    const review = (policy.reviewIf ?? []).filter(has)
    if (review.length) return { note: `${type.text} 欄有 meta.${review.join(' / meta.')}:有些列可能也受影響,要人工判斷要不要補 ${set}` }
    const existing = meta.properties.find((p) => propertyName(p) === rule.key)
    if (existing) {
      const value = ts.isPropertyAssignment(existing) ? unwrapExpression(existing.initializer) : null
      const same = value && ((value.kind === ts.SyntaxKind.TrueKeyword && rule.value === true) || (value.kind === ts.SyntaxKind.FalseKeyword && rule.value === false)
        || ((ts.isStringLiteral(value) || ts.isNoSubstitutionTemplateLiteral(value)) && value.text === rule.value) || (ts.isNumericLiteral(value) && Number(value.text) === rule.value))
      return same ? null : { note: `已經寫了 meta.${rule.key}(${existing.getText(sourceFile)}),跟 ${set} 不同,照你寫的值不改` }
    }
    if (spread) return { note: `meta 有物件展開,可能帶著 ${rule.key}` }
    return { typeProperty }
  }
  const planned = new Set()
  for (const element of elements) {
    const state = whenState(element)
    if (state === 'no') continue
    if (state !== 'yes') { site(element, `<${rule.component}> 的 ${rule.when.prop} ${state === 'dynamic' ? '是動態值' : '可能經由 spread 帶入'}:如果是 "${rule.when.value}",${typeList} 欄要人工補 ${set}`); continue }
    const attr = attrOf(element, rule.columnsProp)
    const expression = attr?.initializer && ts.isJsxExpression(attr.initializer) ? attr.initializer.expression : null
    if (!expression) { site(element, `${head} 的 ${rule.columnsProp} 追不到(沒寫或經由 spread 帶入):${typeList} 欄要人工補 ${set}`); continue }
    const out = []
    const unresolved = []
    resolveColumns(expression, null, new Set(), out, unresolved)
    for (const [node, why] of unresolved) site(node, `${head}(第 ${lineOf(element)} 行)的欄定義追不到:${why};這張表的 ${typeList} 欄要人工補 ${set}`)
    for (const { object, owner } of out) {
      const verdict = decide(object)
      if (!verdict) continue
      if (verdict.note) { site(object, `${head}(第 ${lineOf(element)} 行)的這一欄:${verdict.note}`); continue }
      if (owner) {
        const usage = usageOf(owner.symbol, owner.decl)
        const others = usage.elements.filter((x) => whenState(x) !== 'yes')
        if (usage.unknown.length || others.length) {
          const where = [...others.map((x) => `第 ${lineOf(x)} 行的 <${rule.component}>(${{ no: `不是 ${rule.when.prop}="${rule.when.value}"`, dynamic: `${rule.when.prop} 是動態值`, spread: `${rule.when.prop} 可能經由 spread 帶入` }[whenState(x)]})`), ...usage.unknown]
          site(object, `這一欄的定義(${owner.decl.name.getText(sourceFile)})也用在:${[...new Set(where)].join('、')};同一份欄定義只能有一種 ${rule.key},要哪幾張表補 ${set} 請把欄定義分開`)
          continue
        }
      }
      planned.add(verdict.typeProperty)
    }
  }
  for (const typeProperty of planned) addEdit(at(typeProperty), typeProperty.getEnd(), `${typeProperty.getText(sourceFile)}, ${set}`, tag)
}

// ── 單檔分析 ────────────────────────────────────────────────────────────────────────
// ── 外部套件換版:replace-import / add-type-argument / remove-option-keys(2026-12-13 BL-011)─────────────────
/**
 * DS 換掉底下的外部套件(TanStack Table 8 → 9)時,消費端照外部套件舊寫法寫的那幾行:
 * - replace-import:`import { from } from module` → 從 DS 根出口 import `to`,沒別名的連同檔內引用一起改名;
 * - add-type-argument:從 module import 的型別 `type<…>`,型別參數個數在 counts 裡、第一個還不是 argument 的,最前面補 argument(並從 DS import);
 * - remove-option-keys:`<元件 prop={{ … }}>` 字面物件裡拿掉 keys;拿掉後檔內沒人用、從 module import 的名字一起拿掉。
 * import 的增刪最後一次寫(同一行 import 被幾條規則動到時不會互相重疊);本檔已有同名的別的東西 = 歧義,擋下整個檔。
 * 不是字面物件的參數值(變數、函式回傳)與物件展開:逐筆列成「要人工確認」,不改。
 */
/** node 後面(跳過空白與註解)的那個逗號位置;不是逗號回 -1 */
function commaAfter(sourceFile, node) {
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, true, sourceFile.languageVariant, sourceFile.text)
  scanner.setTextPos(node.getEnd())
  return scanner.scan() === ts.SyntaxKind.CommaToken ? (scanner.getTokenStart?.() ?? scanner.getTokenPos()) : -1
}
/** element 的前導空白 / 註解裡第一個換行的位置(前一行行尾的註解留給前一個名字);沒有換行 = 前導空白的起點 */
function lineAwareStart(sourceFile, element) {
  const full = element.getFullStart()
  const newline = sourceFile.text.slice(full, element.getStart(sourceFile)).indexOf('\n')
  return newline === -1 ? full : full + newline
}

/**
 * 具名 import `{ … }` 拿掉 gone 裡的名字(不是全部):只刪那幾個名字連同它的逗號與那一行,其餘名字、換行、縮排、註解、
 * 結尾逗號照原樣(BL-543 ②:改寫前會把多行的清單整段重寫成一行)。回 [[start, end], …](不重疊、都非空)。
 */
function namedBindingRemovals(sourceFile, bindings, gone) {
  const elements = bindings.elements
  const ranges = []
  for (let i = 0; i < elements.length;) {
    if (!gone.has(elements[i])) { i += 1; continue }
    let j = i
    while (j + 1 < elements.length && gone.has(elements[j + 1])) j += 1
    if (j + 1 < elements.length) ranges.push([lineAwareStart(sourceFile, elements[i]), lineAwareStart(sourceFile, elements[j + 1])])
    else if (elements.hasTrailingComma) ranges.push([lineAwareStart(sourceFile, elements[i]), commaAfter(sourceFile, elements[j]) + 1])
    else {
      // 拿掉的是最後幾個、沒有結尾逗號:前一個名字的逗號一起拿掉(兩段相鄰就併成一段)
      const comma = commaAfter(sourceFile, elements[i - 1])
      const start = lineAwareStart(sourceFile, elements[i])
      if (comma + 1 === start) ranges.push([comma, elements[j].getEnd()])
      else ranges.push([comma, comma + 1], [start, elements[j].getEnd()])
    }
    i = j + 1
  }
  return ranges
}

/**
 * 具名 import `{ … }` 最後面加上 added:原本一行 → 接在同一行(`{ A, B }` → `{ A, B, C }`);原本多行 → 一個名字一行、照最後一個名字的縮排,
 * 結尾逗號有就留(BL-543 ②)。回 [start, end, text](從最後一個名字的結尾到 `}`,不碰前面的名字 —— 它們可能另有改名的編輯)。
 */
function namedBindingAddition(sourceFile, bindings, added) {
  const source = sourceFile.text
  const elements = bindings.elements
  if (!elements.length) return [bindings.getStart(sourceFile), bindings.getEnd(), `{ ${added.join(', ')} }`]
  const last = elements[elements.length - 1]
  const tail = source.slice(last.getEnd(), bindings.getEnd())
  const inline = [last.getEnd(), bindings.getEnd(), `, ${added.join(', ')}${tail}`]
  if (!source.slice(bindings.getStart(sourceFile), bindings.getEnd()).includes('\n')) return inline
  const indentOf = (element) => {
    const lineStart = source.lastIndexOf('\n', element.getStart(sourceFile) - 1) + 1
    const prefix = source.slice(lineStart, element.getStart(sourceFile))
    return /^[ \t]*$/.test(prefix) ? prefix : null
  }
  const indent = [last, ...elements].map(indentOf).find((x) => x !== null)
  if (indent === undefined) return inline
  const comma = elements.hasTrailingComma ? commaAfter(sourceFile, last) : -1
  const afterLast = comma === -1 ? last.getEnd() : comma + 1
  const rest = source.slice(afterLast, bindings.getEnd())
  const newline = rest.indexOf('\n')
  if (newline === -1) return inline
  const text = `${source.slice(last.getEnd(), afterLast) || ','}${rest.slice(0, newline)}${added.map((a) => `\n${indent}${a}`).join(',')}${comma === -1 ? '' : ','}${rest.slice(newline)}`
  return [last.getEnd(), bindings.getEnd(), text]
}

function externalPackageEdits({ sourceFile, source, absolute, rules, componentOf, addEdit, addBlocker, addSite }) {
  if (!rules.imports.length && !rules.typeArguments.length && !rules.optionKeys.length) return
  const importDecls = sourceFile.statements.filter((st) => ts.isImportDeclaration(st) && ts.isStringLiteral(st.moduleSpecifier))
  const named = (decl) => (decl.importClause?.namedBindings && ts.isNamedImports(decl.importClause.namedBindings) ? [...decl.importClause.namedBindings.elements] : [])
  const inside = (node, decl) => node.getStart(sourceFile) >= decl.getStart(sourceFile) && node.getEnd() <= decl.getEnd()
  const dsBound = new Map() // DS 出口名 → 本檔名字(任何 DS 路徑的具名 import)
  for (const decl of importDecls) if (dsModule(decl.moduleSpecifier.text)) for (const e of named(decl)) dsBound.set((e.propertyName ?? e.name).text, e.name.text)
  const identifiersNamed = (name) => { const out = []; const walk = (n) => { if (ts.isIdentifier(n) && n.text === name) out.push(n); ts.forEachChild(n, walk) }; walk(sourceFile); return out }
  const outsideDsImports = (name) => identifiersNamed(name).filter((id) => !importDecls.some((d) => dsModule(d.moduleSpecifier.text) && inside(id, d)))
  const removals = new Map() // ImportDeclaration → Set<ImportSpecifier>
  const additions = [] // { name, alias, typeOnly }
  const tags = new Set()
  const markRemoval = (decl, element, tag) => { if (!removals.has(decl)) removals.set(decl, new Set()); removals.get(decl).add(element); tags.add(tag) }
  const requestDs = (name, alias, typeOnly, tag) => {
    tags.add(tag)
    const local = alias ?? name
    if (dsBound.get(name) === local) return
    const prior = additions.find((a) => a.name === name && (a.alias ?? a.name) === local)
    if (prior) prior.typeOnly = prior.typeOnly && typeOnly
    else additions.push({ name, alias, typeOnly })
  }

  for (const rule of rules.imports) {
    const tag = `import:${rule.ids.join('+')}`
    for (const decl of importDecls) {
      if (decl.moduleSpecifier.text !== rule.module || decl.importClause?.isTypeOnly) continue
      for (const element of named(decl)) {
        if ((element.propertyName ?? element.name).text !== rule.from || element.isTypeOnly) continue
        const local = element.name.text
        if (element.propertyName) { markRemoval(decl, element, tag); requestDs(rule.to, local === rule.to ? null : local, false, tag); continue }
        if (dsBound.get(rule.to) !== rule.to && outsideDsImports(rule.to).length) { addBlocker(element.getStart(sourceFile), tag, `${rule.to} already exists in this file; replace ${rule.module} ${rule.from} with ${rule.to} manually`); continue }
        const locations = renameLocations(absolute, source, element.name.getStart(sourceFile)).filter((row) => row.fileName === absolute)
        if (!locations.length) { addBlocker(element.getStart(sourceFile), tag, `TypeScript could not prove the ${local} binding closure`); continue }
        markRemoval(decl, element, tag)
        requestDs(rule.to, null, false, tag)
        for (const row of locations) {
          const { start, length } = row.textSpan
          if (start >= decl.getStart(sourceFile) && start < decl.getEnd()) continue // import 本身最後整段重寫
          if (source.slice(start, start + length) !== local) { addBlocker(start, tag, `non-exact rename token for ${local}`); continue }
          addEdit(start, start + length, rule.to, tag)
        }
      }
    }
  }

  for (const rule of rules.typeArguments) {
    const tag = `type-argument:${rule.ids.join('+')}`
    const locals = new Set()
    const namespaces = new Set()
    for (const decl of importDecls) {
      if (decl.moduleSpecifier.text !== rule.module) continue
      const bindings = decl.importClause?.namedBindings
      if (bindings && ts.isNamespaceImport(bindings)) namespaces.add(bindings.name.text)
      for (const e of named(decl)) if ((e.propertyName ?? e.name).text === rule.type) locals.add(e.name.text)
    }
    if (!locals.size && !namespaces.size) continue
    const argument = dsBound.get(rule.argument) ?? rule.argument
    let first = null
    const visitType = (node) => {
      if (ts.isTypeReferenceNode(node) && node.typeArguments?.length) {
        const n = node.typeName
        const hit = (ts.isIdentifier(n) && locals.has(n.text)) || (ts.isQualifiedName(n) && ts.isIdentifier(n.left) && namespaces.has(n.left.text) && n.right.text === rule.type)
        if (hit && rule.counts.includes(node.typeArguments.length) && node.typeArguments[0].getText(sourceFile) !== argument) {
          // proposal 不收零長度的插入:把第一個型別參數連同前面補的一起換掉
          const arg = node.typeArguments[0]
          addEdit(arg.getStart(sourceFile), arg.getEnd(), `${argument}, ${arg.getText(sourceFile)}`, tag)
          first ??= arg.getStart(sourceFile)
        }
      }
      ts.forEachChild(node, visitType)
    }
    visitType(sourceFile)
    if (first === null || dsBound.has(rule.argument)) continue
    if (outsideDsImports(rule.argument).length) { addBlocker(first, tag, `${rule.argument} already exists in this file; add the ${rule.type}<${rule.argument}, …> argument manually`); continue }
    requestDs(rule.argument, null, true, tag)
  }

  if (rules.optionKeys.length) {
    const removedRanges = []
    const candidates = new Map() // 被拿掉的值引用到的名字 → 規則
    const visitJsx = (node) => {
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        const component = componentOf(node.tagName)
        for (const rule of rules.optionKeys) {
          if (!component || rule.component !== component) continue
          const tag = `option-keys:${rule.ids.join('+')}`
          const attribute = node.attributes.properties.find((a) => ts.isJsxAttribute(a) && a.name.getText(sourceFile) === rule.prop)
          if (!attribute) continue
          let expression = attribute.initializer && ts.isJsxExpression(attribute.initializer) ? attribute.initializer.expression : null
          while (expression && (ts.isParenthesizedExpression(expression) || ts.isAsExpression(expression) || ts.isSatisfiesExpression(expression))) expression = expression.expression
          if (!expression || !ts.isObjectLiteralExpression(expression)) {
            addSite(attribute.getStart(sourceFile), rule.ids[0], `<${component} ${rule.prop}={…}> 不是字面物件:確認裡面沒有 ${rule.keys.join(' / ')}`)
            continue
          }
          const props = [...expression.properties]
          if (props.some((p) => ts.isSpreadAssignment(p))) addSite(expression.getStart(sourceFile), rule.ids[0], `<${component} ${rule.prop}={{ ...展開 }}>:確認展開的物件裡沒有 ${rule.keys.join(' / ')}`)
          const removed = props.map((p) => !ts.isSpreadAssignment(p) && rule.keys.includes(propertyName(p)))
          if (!removed.some(Boolean)) continue
          tags.add(tag)
          if (removed.every(Boolean)) {
            addEdit(expression.getStart(sourceFile), expression.getEnd(), '{}', tag)
            removedRanges.push([expression.getStart(sourceFile), expression.getEnd()])
          } else {
            for (let i = 0; i < props.length;) {
              if (!removed[i]) { i += 1; continue }
              let j = i
              while (j + 1 < props.length && removed[j + 1]) j += 1
              if (j + 1 < props.length) addEdit(props[i].getStart(sourceFile), props[j + 1].getStart(sourceFile), '', tag)
              else addEdit(props[i - 1].getEnd(), props[j].getEnd(), '', tag)
              removedRanges.push([props[i].getStart(sourceFile), props[j].getEnd()])
              i = j + 1
            }
          }
          props.forEach((p, i) => {
            if (!removed[i]) return
            const walk = (n) => { if (ts.isIdentifier(n)) candidates.set(n.text, { rule, tag }); ts.forEachChild(n, walk) }
            if (ts.isShorthandPropertyAssignment(p)) candidates.set(p.name.text, { rule, tag })
            else if (ts.isPropertyAssignment(p)) walk(p.initializer)
            else walk(p)
          })
        }
      }
      ts.forEachChild(node, visitJsx)
    }
    visitJsx(sourceFile)
    const inRemoved = (id) => removedRanges.some(([a, b]) => id.getStart(sourceFile) >= a && id.getEnd() <= b)
    for (const decl of importDecls) {
      for (const e of named(decl)) {
        const hit = candidates.get(e.name.text)
        if (!hit || decl.moduleSpecifier.text !== hit.rule.module) continue
        const still = identifiersNamed(e.name.text).filter((id) => !importDecls.some((d) => inside(id, d)) && !inRemoved(id))
        if (!still.length) markRemoval(decl, e, hit.tag)
      }
    }
  }

  // import 的增刪:每一行 import 只寫一次;只動被拿掉 / 加上的名字,其餘照原樣(原本多行就一個名字一行、照原縮排,原本一行就一行;BL-543 ②)
  const tag = [...tags].sort().join('|') || 'import'
  const fullRemoval = new Map() // decl → edit 範圍(整行拿掉)
  for (const [decl, gone] of removals) {
    const bindings = decl.importClause.namedBindings
    const kept = bindings.elements.filter((e) => !gone.has(e))
    if (kept.length) for (const [start, end] of namedBindingRemovals(sourceFile, bindings, gone)) addEdit(start, end, '', tag)
    else if (decl.importClause.name) addEdit(decl.importClause.name.getEnd(), bindings.getEnd(), '', tag)
    else {
      let end = decl.getEnd()
      if (source.startsWith('\r\n', end)) end += 2
      else if (source[end] === '\n') end += 1
      fullRemoval.set(decl, [decl.getStart(sourceFile), end])
    }
  }
  const dsRoot = importDecls.find((d) => d.moduleSpecifier.text === DS_PACKAGE_NAME && !d.importClause?.isTypeOnly && !removals.has(d)
    && d.importClause?.namedBindings && ts.isNamedImports(d.importClause.namedBindings))
  let insertion = null
  if (additions.length) {
    if (dsRoot) {
      const bindings = dsRoot.importClause.namedBindings
      const added = additions.map((a) => `${a.typeOnly ? 'type ' : ''}${a.name}${a.alias ? ` as ${a.alias}` : ''}`)
      const [start, end, text] = namedBindingAddition(sourceFile, bindings, added)
      addEdit(start, end, text, tag)
    } else {
      const anchor = importDecls.at(-1) ?? null
      const quote = anchor ? source[anchor.moduleSpecifier.getStart(sourceFile)] : "'"
      const semi = anchor && source.slice(anchor.getStart(sourceFile), anchor.getEnd()).trimEnd().endsWith(';') ? ';' : ''
      const allType = additions.every((a) => a.typeOnly)
      const list = additions.map((a) => `${a.typeOnly && !allType ? 'type ' : ''}${a.name}${a.alias ? ` as ${a.alias}` : ''}`)
      insertion = { anchor, text: `import ${allType ? 'type ' : ''}{ ${list.join(', ')} } from ${quote}${DS_PACKAGE_NAME}${quote}${semi}` }
    }
  }
  for (const [decl, [start, end]] of fullRemoval) {
    // 新的 DS import 要接在這一行後面而這一行整行拿掉:直接換成新的那一行(插入點與拿掉的範圍重疊會被判成不能安全套用)
    if (insertion && insertion.anchor === decl) { addEdit(start, end, `${insertion.text}${source.slice(decl.getEnd(), end)}`, tag); insertion = null; continue }
    addEdit(start, end, '', tag)
  }
  if (insertion) {
    // 接在最後一行 import 後面:proposal 不收零長度的插入,把那一行的模組名到行尾連同新的一行一起換掉(前面的具名清單另有改寫也不重疊)
    const anchor = insertion.anchor
    if (!anchor) { addBlocker(0, tag, `no import statement to anchor ${insertion.text}; add it manually`); return }
    const start = anchor.moduleSpecifier.getStart(sourceFile)
    addEdit(start, anchor.getEnd(), `${source.slice(start, anchor.getEnd())}\n${insertion.text}`, tag)
  }
}

// ── 外部套件換大版:消費端自己的相依範圍、宣告合併、型別參數約束(BL-543 ③)──────────────────────────
// DS 換掉底下的外部套件的大版(TanStack Table 8 → 9、react-day-picker 9 → 10)時,消費端自己 package.json 直接相依同一個套件的舊大版
// → 兩份大版並存、型別對不上;對它做的 declare module 宣告合併型別參數要跟新版一樣;自己的泛型把沒約束的型別參數傳給新版有約束的型別 → TS2344。
// 「DS 換了大版的外部套件」只認範圍裡條目(套完勘誤)的 externalMajors(2026-12-15 第三波):換大版不一定帶機械修法(react-day-picker 10 只有規則條目),
// 帶外部套件修法(replace-import 等)也不代表換了大版 —— 不從 fix.module 推測。每個套件掛在範圍裡第一條宣告它的條目下(帳本順序),
// 報告在那一條底下列出做法與規格。DS 鎖的範圍讀已裝 DS 自己的 package.json(不寫在帳本,免得兩處漂移)。
const DEPENDENCY_SECTIONS = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']

function externalSwaps(selected, packageRoot) {
  const swaps = new Map() // module → { module, id, range }
  for (const { entry } of selected) {
    for (const module of entry.externalMajors ?? []) if (!swaps.has(module)) swaps.set(module, { module, id: entry.id, range: null })
  }
  if (!swaps.size) return swaps
  let manifest = null
  try { manifest = JSON.parse(readFileSync(join(packageRoot, MANIFEST_FILE), 'utf8')) } catch { /* 讀不到 = 範圍未知:每一處逐筆列成要人工確認 */ }
  for (const swap of swaps.values()) {
    const range = ['dependencies', 'peerDependencies', 'optionalDependencies'].map((section) => manifest?.[section]?.[swap.module]).find((v) => typeof v === 'string')
    swap.range = range ?? null
  }
  return swaps
}

/** 範圍屬於哪一個大版(1 以上 = 主版號;0.x = 0.次版號);看不出來(`*`、`||`、`>=`、workspace:、npm: 別名…)回 null */
function dependencyRangeLine(range) {
  const m = /^\s*(?:\^|~|=|v)?(\d+)(?:\.(\d+|[xX*]))?(?:\.(\d+|[xX*]))?(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?\s*$/.exec(String(range))
  if (!m) return null
  if (m[1] !== '0') return m[1]
  return m[2] && /^\d+$/.test(m[2]) ? `0.${m[2]}` : null
}

/** 一份 package.json:直接相依(四種 section)DS 換掉的外部套件、而且不在 DS 鎖的同一個大版 → 範圍改成 DS 鎖的;看不出來的逐筆列出 */
function manifestEdits({ path, source, swaps, addEdit, addBlocker, addSite }) {
  const json = ts.parseJsonText(path, source)
  const ids = [...swaps.values()].map((s) => s.id).join('+')
  if (json.parseDiagnostics?.length) { addBlocker(json.parseDiagnostics[0].start ?? 0, `dependency:${ids}`, `${path} is not valid JSON; check its ${[...swaps.keys()].join(' / ')} range manually`); return }
  const object = json.statements[0]?.expression
  if (!object || !ts.isObjectLiteralExpression(object)) return
  for (const section of DEPENDENCY_SECTIONS) {
    const property = findProperty(object, section)
    const deps = property ? unwrapExpression(property.initializer) : null
    if (!deps || !ts.isObjectLiteralExpression(deps)) continue
    for (const swap of swaps.values()) {
      const dependency = findProperty(deps, swap.module)
      if (!dependency) continue
      const value = dependency.initializer
      const at = dependency.getStart(json)
      if (!ts.isStringLiteral(value)) { addSite(at, swap.id, `${section} 的 ${swap.module} 不是字串,要確認是不是 DS 鎖的 ${swap.range ?? '新大版'}`); continue }
      if (!swap.range) { addSite(at, swap.id, `${section} 的 ${swap.module} 是「${value.text}」;已裝的 DS 沒宣告 ${swap.module} 的版本,照下面的做法手改到同一個大版`); continue }
      const want = dependencyRangeLine(swap.range)
      const have = dependencyRangeLine(value.text)
      if (want === null || have === null) { addSite(at, swap.id, `${section} 的 ${swap.module} 是「${value.text}」,看不出跟 DS 鎖的 ${swap.range} 是不是同一個大版,要確認`); continue }
      if (want !== have) addEdit(value.getStart(json), value.getEnd(), JSON.stringify(swap.range), `dependency:${swap.id}`)
    }
  }
}

/** 型別參考裡的識別字 name 是哪一層宣告的型別參數(由內往外找;不是型別參數回 null) */
function typeParameterInScope(node, name) {
  for (let n = node.parent; n; n = n.parent) {
    const found = n.typeParameters?.find?.((tp) => tp.name.text === name)
    if (found) return found
  }
  return null
}

/**
 * 已裝的套件裡,module 的出口 names 各自的型別參數約束(依位置;沒約束 / unknown / any = null)。
 * 從消費端那個檔所在的資料夾解析(跟它自己的 import 同一條 node_modules 路徑),只讀宣告、不做型別檢查(noLib)。
 * 解析不到(沒裝、不是型別)= null —— 呼叫端列成「要確認」,不當成沒有約束。
 */
function typeParameterConstraints(cache, directory, module, names) {
  const key = (name) => `${directory}\0${module}\0${name}`
  const missing = names.filter((name) => !cache.has(key(name)))
  if (missing.length) {
    const probe = join(directory, '__qijenchen_ds_codemod_probe__.ts')
    const options = {
      moduleResolution: ts.ModuleResolutionKind.Bundler, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ESNext, jsx: ts.JsxEmit.ReactJSX,
      noLib: true, types: [], skipLibCheck: true, noEmit: true,
    }
    const host = ts.createCompilerHost(options, true)
    const probeFile = ts.createSourceFile(probe, `import type { ${missing.join(', ')} } from ${JSON.stringify(module)}\n`, ts.ScriptTarget.Latest, true)
    const getSourceFile = host.getSourceFile.bind(host)
    const fileExists = host.fileExists.bind(host)
    host.getSourceFile = (name, ...rest) => (resolve(name) === probe ? probeFile : getSourceFile(name, ...rest))
    host.fileExists = (name) => resolve(name) === probe || fileExists(name)
    const checker = ts.createProgram({ rootNames: [probe], options, host }).getTypeChecker()
    for (const specifier of probeFile.statements[0].importClause.namedBindings.elements) {
      let constraints = null
      try {
        const symbol = checker.getSymbolAtLocation(specifier.name)
        const target = symbol && symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol
        const declaration = target?.declarations?.find((d) => d.typeParameters?.length) ?? target?.declarations?.[0]
        if (declaration) {
          constraints = (declaration.typeParameters ?? []).map((tp) => {
            const text = tp.constraint?.getText()
            return text && !['unknown', 'any'].includes(text.trim()) ? { declaration: tp.getText(), constraint: text } : null
          })
        }
      } catch { constraints = null }
      cache.set(key(specifier.name.text), constraints)
    }
  }
  return new Map(names.map((name) => [name, cache.get(key(name))]))
}

/** 一個程式檔:對換掉的外部套件做的 declare module、沒約束的型別參數傳給 DS / 換掉的套件有約束的型別參數位置 → 逐筆列成要手改 */
function externalSwapSites({ sourceFile, absolute, swaps, constraintCache, addSite }) {
  const fallback = swaps.values().next().value
  const bindings = new Map() // 本檔名字 → { module, name }
  const namespaces = new Map() // namespace 名字 → module
  for (const statement of sourceFile.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue
    const module = statement.moduleSpecifier.text
    if (!dsModule(module) && !swaps.has(module)) continue
    const named = statement.importClause?.namedBindings
    if (named && ts.isNamespaceImport(named)) namespaces.set(named.name.text, module)
    if (named && ts.isNamedImports(named)) for (const e of named.elements) bindings.set(e.name.text, { module, name: (e.propertyName ?? e.name).text })
  }
  const candidates = []
  const visit = (node) => {
    if (ts.isModuleDeclaration(node) && ts.isStringLiteral(node.name) && swaps.has(node.name.text)) {
      const swap = swaps.get(node.name.text)
      addSite(node.getStart(sourceFile), swap.id, `declare module '${swap.module}' 的宣告合併:${swap.module} 換成 DS 鎖的 ${swap.range ?? '新大版'} 之後,合併進來的 interface 的型別參數要跟新版原宣告逐字相同(不同是 TS2428),照下面的做法改`)
    }
    if (ts.isTypeReferenceNode(node) && node.typeArguments?.length) {
      const name = node.typeName
      const target = ts.isIdentifier(name) ? bindings.get(name.text)
        : ts.isQualifiedName(name) && ts.isIdentifier(name.left) && namespaces.has(name.left.text) ? { module: namespaces.get(name.left.text), name: name.right.text } : null
      if (target) {
        node.typeArguments.forEach((argument, index) => {
          if (!ts.isTypeReferenceNode(argument) || !ts.isIdentifier(argument.typeName) || argument.typeArguments) return
          const parameter = typeParameterInScope(argument, argument.typeName.text)
          if (parameter && !parameter.constraint) candidates.push({ node, argument, index, target, parameter: parameter.name.text })
        })
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  if (!candidates.length) return
  const directory = dirname(absolute)
  const declared = new Map()
  for (const module of new Set(candidates.map((c) => c.target.module))) {
    declared.set(module, typeParameterConstraints(constraintCache, directory, module, [...new Set(candidates.filter((c) => c.target.module === module).map((c) => c.target.name))]))
  }
  for (const c of candidates) {
    const swap = swaps.get(c.target.module) ?? fallback
    const label = `${c.node.typeName.getText(sourceFile)}<…>`
    const constraints = declared.get(c.target.module).get(c.target.name)
    if (!constraints) { addSite(c.argument.getStart(sourceFile), swap.id, `型別參數 ${c.parameter} 沒有約束、傳給 ${label};查不到 ${c.target.name} 在 ${c.target.module} 的型別宣告(沒裝或解析不到),要確認新版有沒有約束它`); continue }
    const constraint = constraints[c.index]
    if (!constraint) continue
    addSite(c.argument.getStart(sourceFile), swap.id, `型別參數 ${c.parameter} 沒有約束、傳給 ${label} 的第 ${c.index + 1} 個型別參數,新版宣告是 \`${constraint.declaration}\`(不符是 TS2344):${c.parameter} 要加上相容的約束(例 \`${c.parameter} extends ${constraint.constraint}\` 或更窄的列型別),照下面的做法改`)
  }
}

/**
 * 範圍裡的規則碰得到的模組名(2026-12-15 第三波,解析不了的檔要不要擋):DS 自己(含子路徑)、條目宣告換了大版的外部套件、外部套件修法(replace-import / add-type-argument /
 * remove-option-keys)指的模組。程式檔裡的 AST 規則全部從「從這些模組 import / declare module 這些模組」出發,全文沒有任何一個名字的檔
 * 沒有 AST 規則碰得到。
 */
function ruleModuleNames(rules, swaps) {
  return new Set([DS_PACKAGE_NAME, ...swaps.keys(), ...[...rules.imports, ...rules.typeArguments, ...rules.optionKeys].map((r) => r.module).filter(Boolean)])
}

function analyzeFile({ root, path, read, rules, watch, swaps = new Map(), constraintCache = new Map(), ruleModules = ruleModuleNames(rules, swaps) }) {
  let source
  try {
    source = fatalUtf8.decode(read.bytes)
  } catch (error) {
    return { edits: [], blockers: [{ path, line: 1, column: 1, rule: 'utf8-source-required', message: error.message }], sites: [], skipped: [] }
  }
  const edits = []
  const blockers = []
  const sites = []
  const addEdit = (start, end, to, rule) => {
    const from = source.slice(start, end)
    edits.push({ start, end, ...lineColumn(source, start), from, to, rule })
  }
  const addBlocker = (position, rule, message) => blockers.push({ path, ...lineColumn(source, position), rule, message })
  const addSite = (position, id, note) => sites.push({ id, path, ...lineColumn(source, position), note })
  // 任何一條規則 / 使用處判斷丟錯:只把這個檔擋下(整檔不改),照常往下、照常出報告 —— 不讓一條規則把整次升版弄當
  const guarded = (position, label, run) => {
    try { run() } catch (error) { addBlocker(position, 'codemod-internal-error', `${label} 判斷時出錯(${error?.message ?? error}),這個檔沒改;請照帳本手動處理並回報 DS`) }
  }

  // package.json 只看外部套件換大版的相依範圍(BL-543 ③),不做名字比對
  if (isManifest(path)) {
    if (swaps.size) guarded(0, '外部套件的相依範圍', () => manifestEdits({ path, source, swaps, addEdit, addBlocker, addSite }))
  } else {
    // CSS 變數與 class:整個名字邊界比對(CSS 檔與程式檔都適用;名字裡有連字號,不會是識別字)
    const tokenRe = nameRegex(rules.tokens.keys())
    const classRe = nameRegex(rules.classes.keys())
    for (const [re, map, kind] of [[tokenRe, rules.tokens, 'token'], [classRe, rules.classes, 'class']]) {
      if (!re) continue
      for (const m of source.matchAll(re)) {
        const rule = map.get(m[0])
        addEdit(m.index, m.index + m[0].length, rule.to, `${kind}:${rule.ids.join('+')}`)
      }
    }
    for (const { entry, pattern } of watch.text) {
      for (const m of source.matchAll(pattern)) addSite(m.index, entry.id, m[0])
    }
  }

  if (SCRIPT_EXTENSIONS.has(extname(path).toLowerCase())) {
    const absolute = resolve(root, path)
    const sourceFile = ts.createSourceFile(absolute, source, ts.ScriptTarget.Latest, true, scriptKind(path))
    if (sourceFile.parseDiagnostics.length) {
      // 解析不了(TypeScript 認不得、node 跑得動的也有,例:換行後的 `{` 被當成箭頭函式的參數)
      // 沒有 token / class 要改、沒有使用處要列、全文也沒有任何規則碰得到的模組名 → 沒有規則會改它,略過不擋、報告列出;其餘整檔擋下
      if (!edits.length && !sites.length && ![...ruleModules].some((name) => source.includes(name))) {
        const first = sourceFile.parseDiagnostics[0]
        return { edits: [], blockers: [], sites: [], skipped: [{ path, ...lineColumn(source, first.start ?? 0), message: ts.flattenDiagnosticMessageText(first.messageText, ' ') }] }
      }
      for (const diagnostic of sourceFile.parseDiagnostics) addBlocker(diagnostic.start ?? 0, 'syntax-error', ts.flattenDiagnosticMessageText(diagnostic.messageText, ' '))
      return { edits: [], blockers, sites, skipped: [] }
    }
    const directBindings = new Map() // local → imported
    const namespaces = new Set()
    const unaliasedExportRenames = []
    for (const statement of sourceFile.statements) {
      const spec = statement.moduleSpecifier && ts.isStringLiteral(statement.moduleSpecifier) ? statement.moduleSpecifier.text : null
      if (!spec || !dsModule(spec)) continue
      for (const { entry } of watch.modules.filter((w) => w.module === spec)) addSite(statement.getStart(sourceFile), entry.id, spec)
      if (ts.isImportDeclaration(statement) && statement.importClause) {
        const bindings = statement.importClause.namedBindings
        if (bindings && ts.isNamespaceImport(bindings)) namespaces.add(bindings.name.text)
        if (bindings && ts.isNamedImports(bindings)) {
          for (const specifier of bindings.elements) {
            const imported = (specifier.propertyName ?? specifier.name).text
            directBindings.set(specifier.name.text, imported)
            for (const { entry } of watch.exports.filter((w) => w.name === imported)) addSite(specifier.getStart(sourceFile), entry.id, imported)
            const rename = rules.exports.get(imported)
            if (!rename) continue
            if (specifier.propertyName) {
              const start = specifier.propertyName.getStart(sourceFile)
              addEdit(start, start + imported.length, rename.to, `export:${rename.ids.join('+')}`)
            } else {
              unaliasedExportRenames.push({ node: specifier.name, imported, rename })
            }
          }
        }
      }
      if (ts.isExportDeclaration(statement) && statement.exportClause && ts.isNamedExports(statement.exportClause)) {
        for (const specifier of statement.exportClause.elements) {
          const exported = (specifier.propertyName ?? specifier.name).text
          for (const { entry } of watch.exports.filter((w) => w.name === exported)) addSite(specifier.getStart(sourceFile), entry.id, exported)
          const rename = rules.exports.get(exported)
          if (!rename) continue
          if (specifier.propertyName) {
            const start = specifier.propertyName.getStart(sourceFile)
            addEdit(start, start + exported.length, rename.to, `export:${rename.ids.join('+')}`)
          } else {
            addBlocker(specifier.getStart(sourceFile), `export:${rename.ids.join('+')}`, `re-export of ${exported} changes this module's own public name; rename it manually (export { ${rename.to} as … })`)
          }
        }
      }
    }
    // 沒有別名的 import:檔內所有引用一起改名(TypeScript 的 rename 找出全部位置);新名字已存在 = 歧義
    for (const { node, imported, rename } of unaliasedExportRenames) {
      const clash = []
      const findClash = (candidate) => { if (ts.isIdentifier(candidate) && candidate.text === rename.to) clash.push(candidate); ts.forEachChild(candidate, findClash) }
      findClash(sourceFile)
      if (clash.length) { addBlocker(node.getStart(sourceFile), `export:${rename.ids.join('+')}`, `${rename.to} already exists in this file; rename ${imported} manually`); continue }
      const locations = renameLocations(absolute, source, node.getStart(sourceFile)).filter((row) => row.fileName === absolute)
      if (!locations.length) { addBlocker(node.getStart(sourceFile), `export:${rename.ids.join('+')}`, `TypeScript could not prove the ${imported} binding closure`); continue }
      for (const row of locations) {
        const { start, length } = row.textSpan
        if (source.slice(start, start + length) !== imported) { addBlocker(start, `export:${rename.ids.join('+')}`, `non-exact rename token for ${imported}`); continue }
        addEdit(start, start + length, rename.to, `export:${rename.ids.join('+')}`)
      }
    }
    const componentOf = (tag) => {
      if (ts.isIdentifier(tag)) return directBindings.get(tag.text) ?? null
      if (ts.isPropertyAccessExpression(tag) && ts.isIdentifier(tag.expression) && namespaces.has(tag.expression.text)) return tag.name.text
      return null
    }
    const literalOf = (attribute) => {
      const init = attribute.initializer
      if (!init) return { key: 'true' }
      if (ts.isStringLiteral(init)) return { key: init.text, string: true }
      if (ts.isJsxExpression(init) && init.expression) {
        const e = init.expression
        if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) return { key: e.text, string: true }
        if (ts.isNumericLiteral(e)) return { key: String(Number(e.text)), number: true }
        if (e.kind === ts.SyntaxKind.TrueKeyword) return { key: 'true' }
        if (e.kind === ts.SyntaxKind.FalseKeyword) return { key: 'false' }
      }
      return null
    }
    const valueText = (value) => (typeof value === 'string' ? JSON.stringify(value) : `{${JSON.stringify(value)}}`)
    const visit = (node) => {
      if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression) && namespaces.has(node.expression.text)) {
        const rename = rules.exports.get(node.name.text)
        if (rename) addEdit(node.name.getStart(sourceFile), node.name.getEnd(), rename.to, `export:${rename.ids.join('+')}`)
      }
      if (ts.isQualifiedName(node) && ts.isIdentifier(node.left) && namespaces.has(node.left.text)) {
        const rename = rules.exports.get(node.right.text)
        if (rename) addEdit(node.right.getStart(sourceFile), node.right.getEnd(), rename.to, `export:${rename.ids.join('+')}`)
      }
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        const component = componentOf(node.tagName)
        if (component) {
          const attributes = node.attributes.properties
          const named = (name) => attributes.find((a) => ts.isJsxAttribute(a) && a.name.getText(sourceFile) === name)
          const spread = attributes.some((a) => ts.isJsxSpreadAttribute(a))
          // 升版後真的會帶著 prop 的那個屬性:本來就寫 prop,或同一次升版會改名成 prop 的舊參數(例:maxWidth → width);
          // 舊參數的值對照是「拿掉屬性」(autoWidth={false} → 不寫)的,升版後就沒有 prop,不算
          const carrierOf = (prop) => named(prop) ?? [...rules.props.values()]
            .filter((rule) => rule.component === component && rule.to === prop && rule.from !== prop)
            .map((rule) => {
              const old = named(rule.from)
              if (!old) return null
              const literal = literalOf(old)
              return literal && rule.values && Object.hasOwn(rule.values, literal.key) && rule.values[literal.key] === null ? null : old
            })
            .find(Boolean)
          for (const w of watch.components.filter((x) => x.component === component)) {
            guarded(node.getStart(sourceFile), `條目 ${w.entry.id}`, () => {
              const carrier = carrierOf(w.prop)
              if (w.mode === 'present' && carrier) addSite(carrier.getStart(sourceFile), w.entry.id, `<${component} ${carrier.name.getText(sourceFile) === w.prop ? w.prop : `${carrier.name.getText(sourceFile)}(升版後是 ${w.prop})`}>`)
              else if (w.mode === 'absent' && !carrier) addSite(node.getStart(sourceFile), w.entry.id, `<${component}>(沒傳 ${w.prop})`)
              else if (w.mode === 'any') addSite(node.getStart(sourceFile), w.entry.id, `<${component}>`)
            })
          }
          const applyPropRule = (rule) => {
            const old = named(rule.from)
            const tag = `prop:${rule.ids.join('+')}`
            if (!old) {
              if (spread && rule.from !== rule.to) addSite(node.getStart(sourceFile), rule.ids[0], `<${component} {...spread}> 可能帶著舊參數 ${rule.from},要確認`)
              return
            }
            if (rule.from !== rule.to && named(rule.to)) { addBlocker(old.getStart(sourceFile), tag, `<${component}> has both ${rule.from} and ${rule.to}`); return }
            const literal = literalOf(old)
            const mapped = rule.values ?? {}
            let next
            if (!literal) {
              if (rule.values || rule.pxToNumber) {
                if (rule.from === rule.to) { addSite(old.getStart(sourceFile), rule.ids[0], `<${component} ${rule.from}={…}> 動態值,要確認不是舊值`); return }
                addBlocker(old.getStart(sourceFile), tag, `<${component} ${rule.from}={…}> is a dynamic value; map it to ${rule.to} manually (${Object.entries(mapped).map(([k, v]) => `${k} → ${v}`).join(', ') || 'px string → number'})`)
                return
              }
              next = `${rule.to}${old.initializer ? `=${old.initializer.getText(sourceFile)}` : ''}`
            } else if (Object.hasOwn(mapped, literal.key)) {
              const value = mapped[literal.key]
              if (value === null) { addEdit(old.getFullStart(), old.getEnd(), '', tag); return }
              next = `${rule.to}=${valueText(value)}`
            } else if (rule.pxToNumber && literal.string && /^\d+(?:\.\d+)?px$/.test(literal.key)) {
              next = `${rule.to}={${Number(literal.key.slice(0, -2))}}`
            } else if (rule.from === rule.to) {
              return
            } else if ((rule.values || rule.pxToNumber) && !literal.number) {
              addBlocker(old.getStart(sourceFile), tag, `<${component} ${rule.from}=${literal.key}> has no mechanical mapping to ${rule.to}; rewrite it manually`)
              return
            } else {
              next = `${rule.to}${old.initializer ? `=${old.initializer.getText(sourceFile)}` : ''}`
            }
            addEdit(old.getStart(sourceFile), old.getEnd(), next, tag)
          }
          for (const rule of rules.props.values()) {
            if (rule.component !== component) continue
            guarded(node.getStart(sourceFile), `規則 ${rule.ids.join('+')}`, () => applyPropRule(rule))
          }
        }
      }
      ts.forEachChild(node, visit)
    }
    visit(sourceFile)
    for (const rule of rules.columnMeta) {
      guarded(0, `規則 ${rule.ids.join('+')}`, () => columnMetaEdits({ sourceFile, rule, componentOf, literalOf, addEdit, addSite }))
    }
    guarded(0, '外部套件換版規則', () => externalPackageEdits({ sourceFile, source, absolute, rules, componentOf, addEdit, addBlocker, addSite }))
    if (swaps.size) guarded(0, '外部套件換大版', () => externalSwapSites({ sourceFile, absolute, swaps, constraintCache, addSite }))
  }

  const unique =[...new Map(edits.map((edit) => [`${edit.start}:${edit.end}:${edit.to}`, edit])).values()]
    .sort((a, b) => a.start - b.start || a.end - b.end)
  for (let index = 1; index < unique.length; index += 1) {
    if (unique[index].start < unique[index - 1].end) addBlocker(unique[index].start, 'overlapping-transform', 'two transforms overlap and cannot be applied safely')
  }
  // 有歧義的檔整個不改(不留半套)
  if (blockers.length) return { edits: [], blockers, sites }
  return { edits: unique, blockers: [], sites }
}

function applyTextEdits(source, edits, path) {
  let output = source
  for (const edit of [...edits].sort((a, b) => b.start - a.start)) {
    if (output.slice(edit.start, edit.end) !== edit.from) fail(`${path}: planned token no longer matches ${edit.rule}`)
    output = `${output.slice(0, edit.start)}${edit.to}${output.slice(edit.end)}`
  }
  return output
}

/** 剩下的條目要在消費端找哪些地方(沒有 fix 的條目,與 behavior / default 影響到的使用處) */
export function watchList(selected) {
  const watch = { exports: [], modules: [], components: [], text: [] }
  for (const { entry } of selected) {
    if (entry.surface === 'export') watch.exports.push({ entry, name: entry.target })
    else if (entry.surface === 'subpath') watch.modules.push({ entry, module: `${DS_PACKAGE_NAME}${entry.target.slice(1)}` })
    else if (entry.surface === 'token' || entry.surface === 'class') watch.text.push({ entry, pattern: nameRegex([entry.target]) })
    else {
      const t = componentTarget(entry)
      if (t) {
        // 改必填 / 預設值:沒傳的那些地方受影響;其餘(移除、收窄、行為):有傳的那些地方
        watch.components.push({ entry, component: t.component, prop: t.prop, mode: entry.change === 'required' || entry.surface === 'default' ? 'absent' : 'present' })
      }
      // 其餘(context 值、hook 回傳、型別成員、規則):機器找不到使用處,報告寫「只能人工查」,不用名字去全文比對(會把每一行 `border:` 都列進來)
    }
  }
  return watch
}

// ── proposal ──────────────────────────────────────────────────────────────────────
export function codemodProposalDigest(proposal) {
  const projection = structuredClone(proposal)
  delete projection.proposalDigest
  return sha256(stableStringify(projection))
}

function compareRows(left, right) {
  return compareUtf8Bytes(left.path, right.path) || left.line - right.line || left.column - right.column
    || compareUtf8Bytes(left.rule ?? left.id, right.rule ?? right.id) || compareUtf8Bytes(left.message ?? left.note, right.message ?? right.note)
}

/**
 * 規劃升版:from(不含)到已裝版(含)之間的帳本節 → 改寫 proposal(不寫檔)。
 * installed = readInstalledLedger() 的結果(測試可注入合成的套件)。
 */
export function planCodemod({ repoRoot = process.cwd(), sourceRoots = ['.'], from = null, installed = null, readGit } = {}) {
  const pkg = installed ?? readInstalledLedger()
  const root = canonicalRoot(repoRoot, 'codemod repository root', fail)
  const fromVersion = resolveFromVersion({ repoRoot: root, from, installed: pkg.version, readGit })
  const selected = entriesBetween(pkg.ledger, { from: fromVersion, to: pkg.version })
  const rules = buildRules(selected)
  const watch = watchList(selected.filter(({ entry }) => !entry.fix || entry.change === 'behavior' || entry.surface === 'default'))
  const swaps = externalSwaps(selected, pkg.packageRoot)
  const ruleModules = ruleModuleNames(rules, swaps)
  const constraintCache = new Map()
  const roots = [...new Set(sourceRoots.map((item) => item === '.' ? '.' : portablePath(item, 'codemod source root', fail)))]
    .sort(compareUtf8Bytes)
  const paths = scanSourceFiles(root, roots)
  const inventory = []
  const files = []
  const blockers = []
  const sites = []
  const skipped = []
  for (const path of paths) {
    const read = readStableFile(root, path, `codemod source ${path}`, fail)
    inventory.push({ path, sha256: read.sha256, bytes: read.size, mode: read.mode })
    let result
    try {
      result = analyzeFile({ root, path, read, rules, watch, swaps, constraintCache, ruleModules })
    } catch (error) {
      // 最後一道:分析這個檔時任何沒接住的錯 → 這個檔擋下不改,其餘檔照常、照常出報告
      result = { edits: [], sites: [], blockers: [{ path, line: 1, column: 1, rule: 'codemod-internal-error', message: `分析這個檔時出錯(${error?.message ?? error}),這個檔沒改;請照帳本手動處理並回報 DS` }] }
    }
    blockers.push(...result.blockers)
    sites.push(...result.sites)
    skipped.push(...(result.skipped ?? []))
    if (!result.edits.length) continue
    const source = fatalUtf8.decode(read.bytes)
    const output = applyTextEdits(source, result.edits, path)
    const bytes = Buffer.from(output, 'utf8')
    files.push({
      path, beforeSha256: read.sha256, afterSha256: sha256(bytes), beforeBytes: read.size, afterBytes: bytes.length, mode: read.mode,
      edits: result.edits,
    })
  }
  const entries = selected.map(({ version, entry }) => ({
    version, id: entry.id, surface: entry.surface, target: entry.target, change: entry.change, to: entry.to ?? null,
    fix: entry.fix ? entry.fix.op : null, do: entry.do, spec: entry.spec, corrected: entry.corrected ?? [],
  }))
  const proposal = {
    schemaVersion: PROPOSAL_SCHEMA_VERSION,
    kind: PROPOSAL_KIND,
    toolVersion: CODEMOD_TOOL_VERSION,
    typescriptVersion: ts.version,
    from: fromVersion,
    to: pkg.version,
    ledgerSha256: pkg.ledgerSha256,
    sourceRoots: roots,
    entries,
    inventory,
    files,
    blockers: blockers.sort(compareRows),
    sites: sites.sort(compareRows),
    skipped: skipped.sort(compareRows),
    proposalDigest: '',
  }
  proposal.proposalDigest = codemodProposalDigest(proposal)
  validateCodemodProposal(proposal)
  return proposal
}

export function validateCodemodProposal(proposal) {
  exactKeys(proposal, ['schemaVersion', 'kind', 'toolVersion', 'typescriptVersion', 'from', 'to', 'ledgerSha256', 'sourceRoots', 'entries', 'inventory', 'files', 'blockers', 'sites', 'skipped', 'proposalDigest'], 'codemod proposal', fail)
  if (proposal.schemaVersion !== PROPOSAL_SCHEMA_VERSION || proposal.kind !== PROPOSAL_KIND || proposal.toolVersion !== CODEMOD_TOOL_VERSION
    || proposal.typescriptVersion !== ts.version || !SHA256_PATTERN.test(proposal.ledgerSha256 ?? '') || !SHA256_PATTERN.test(proposal.proposalDigest)
    || proposal.proposalDigest !== codemodProposalDigest(proposal)) fail('codemod proposal identity or digest is invalid')
  if (!Array.isArray(proposal.sourceRoots) || !proposal.sourceRoots.length
    || stableStringify(proposal.sourceRoots) !== stableStringify([...new Set(proposal.sourceRoots)].sort(compareUtf8Bytes))) fail('codemod sourceRoots are not a sorted closed set')
  proposal.sourceRoots.forEach((path) => { if (path !== '.') portablePath(path, 'codemod sourceRoot', fail) })
  for (const key of ['entries', 'inventory', 'files', 'blockers', 'sites', 'skipped']) if (!Array.isArray(proposal[key])) fail(`codemod proposal ${key} is missing`)
  const inventoryPaths = []
  for (const row of proposal.inventory) {
    exactKeys(row, ['path', 'sha256', 'bytes', 'mode'], 'codemod inventory row', fail)
    portablePath(row.path, 'codemod inventory path', fail)
    if (!SHA256_PATTERN.test(row.sha256) || !Number.isSafeInteger(row.bytes) || row.bytes < 0
      || !Number.isInteger(row.mode) || row.mode < 0 || row.mode > 0o777) fail(`codemod inventory row is invalid:${row.path}`)
    inventoryPaths.push(row.path)
  }
  if (stableStringify(inventoryPaths) !== stableStringify([...new Set(inventoryPaths)].sort(compareUtf8Bytes))) fail('codemod inventory paths are not unique and sorted')
  const plannedPaths = []
  for (const row of proposal.files) {
    exactKeys(row, ['path', 'beforeSha256', 'afterSha256', 'beforeBytes', 'afterBytes', 'mode', 'edits'], 'codemod file row', fail)
    portablePath(row.path, 'codemod file path', fail)
    if (!inventoryPaths.includes(row.path) || !SHA256_PATTERN.test(row.beforeSha256) || !SHA256_PATTERN.test(row.afterSha256)
      || row.beforeSha256 === row.afterSha256 || !Number.isSafeInteger(row.beforeBytes) || row.beforeBytes < 0
      || !Number.isSafeInteger(row.afterBytes) || row.afterBytes < 0 || !Number.isInteger(row.mode)
      || !Array.isArray(row.edits) || !row.edits.length) fail(`codemod file row is invalid:${row.path}`)
    plannedPaths.push(row.path)
    let priorEnd = -1
    for (const edit of row.edits) {
      exactKeys(edit, ['start', 'end', 'line', 'column', 'from', 'to', 'rule'], 'codemod edit', fail)
      if (!Number.isSafeInteger(edit.start) || !Number.isSafeInteger(edit.end) || edit.start < priorEnd || edit.end <= edit.start
        || !Number.isSafeInteger(edit.line) || edit.line < 1 || !Number.isSafeInteger(edit.column) || edit.column < 1
        || typeof edit.from !== 'string' || !edit.from || typeof edit.to !== 'string' || typeof edit.rule !== 'string' || !edit.rule) {
        fail(`codemod edit is invalid:${row.path}`)
      }
      priorEnd = edit.end
    }
  }
  if (stableStringify(plannedPaths) !== stableStringify([...new Set(plannedPaths)].sort(compareUtf8Bytes))) fail('codemod file paths are not unique and sorted')
  for (const blocker of proposal.blockers) {
    exactKeys(blocker, ['path', 'line', 'column', 'rule', 'message'], 'codemod blocker', fail)
    portablePath(blocker.path, 'codemod blocker path', fail)
    if (plannedPaths.includes(blocker.path)) fail(`codemod blocker file also has planned edits:${blocker.path}`)
  }
  if (stableStringify(proposal.blockers) !== stableStringify([...proposal.blockers].sort(compareRows))) fail('codemod blockers are not canonically sorted')
  for (const site of proposal.sites) exactKeys(site, ['id', 'path', 'line', 'column', 'note'], 'codemod site', fail)
  for (const row of proposal.skipped) {
    exactKeys(row, ['path', 'line', 'column', 'message'], 'codemod skipped file', fail)
    portablePath(row.path, 'codemod skipped path', fail)
    if (!inventoryPaths.includes(row.path) || plannedPaths.includes(row.path) || proposal.blockers.some((b) => b.path === row.path)) fail(`codemod skipped file is also planned, blocked, or outside the inventory:${row.path}`)
  }
  if (stableStringify(proposal.skipped) !== stableStringify([...proposal.skipped].sort(compareRows))) fail('codemod skipped files are not canonically sorted')
  return true
}

function currentCodemodState({ root, proposal }) {
  const actualPaths = scanSourceFiles(root, proposal.sourceRoots)
  const expectedPaths = proposal.inventory.map((row) => row.path)
  if (stableStringify(actualPaths) !== stableStringify(expectedPaths)) fail('codemod source inventory gained, lost, or renamed a file after planning')
  const planned = new Map(proposal.files.map((row) => [row.path, row]))
  const states = []
  for (const expected of proposal.inventory) {
    const read = readStableFile(root, expected.path, `codemod check ${expected.path}`, fail)
    const change = planned.get(expected.path)
    if (!change) {
      if (read.sha256 !== expected.sha256 || read.size !== expected.bytes || read.mode !== expected.mode) fail(`unplanned source changed after codemod planning:${expected.path}`)
      continue
    }
    if (read.sha256 === change.beforeSha256 && read.size === change.beforeBytes) states.push('pending')
    else if (read.sha256 === change.afterSha256 && read.size === change.afterBytes) states.push('applied')
    else fail(`planned source has neither the before nor after image:${expected.path}`)
    if (read.mode !== change.mode) fail(`planned source mode changed:${expected.path}`)
  }
  if (new Set(states).size > 1) fail('codemod proposal is partially applied')
  return states[0] ?? 'no-changes'
}

export function checkCodemodProposal({ repoRoot = process.cwd(), proposal } = {}) {
  validateCodemodProposal(proposal)
  const root = canonicalRoot(repoRoot, 'codemod repository root', fail)
  const state = currentCodemodState({ root, proposal })
  if (state === 'pending') fail('codemod migration is planned but not applied')
  return { proposalDigest: proposal.proposalDigest, state, files: proposal.files.length, blockers: proposal.blockers.length }
}

/** 套用 proposal 裡規劃好的檔(有歧義的檔本來就沒有編輯,不動)。原子交易:全有或全無。 */
export function applyCodemodProposal({ repoRoot = process.cwd(), proposal, expectedProposalDigest, beforePublish = null } = {}) {
  validateCodemodProposal(proposal)
  if (!SHA256_PATTERN.test(expectedProposalDigest ?? '') || expectedProposalDigest !== proposal.proposalDigest) fail('explicit expected proposal digest is missing or mismatched')
  const root = canonicalRoot(repoRoot, 'codemod repository root', fail)
  const state = currentCodemodState({ root, proposal })
  if (state === 'applied' || state === 'no-changes') return { proposalDigest: proposal.proposalDigest, state, changed: 0 }
  const operations = proposal.files.map((row) => {
    const read = readStableFile(root, row.path, `codemod materialization ${row.path}`, fail)
    let source
    try { source = fatalUtf8.decode(read.bytes) } catch (error) { fail(`${row.path} is no longer valid UTF-8:${error.message}`) }
    const output = applyTextEdits(source, row.edits, row.path)
    const afterBytes = Buffer.from(output, 'utf8')
    if (sha256(afterBytes) !== row.afterSha256 || afterBytes.length !== row.afterBytes) fail(`codemod materialization differs from proposal:${row.path}`)
    return { action: 'replace', path: row.path, beforeSha256: row.beforeSha256, beforeMode: row.mode, afterSha256: row.afterSha256, afterBytes, mode: row.mode }
  })
  const result = applyAtomicOperations({ root, operations, fail, lockName: '.qijenchen-ds-codemod.lock', beforePublish })
  const checked = currentCodemodState({ root, proposal })
  if (checked !== 'applied') fail('codemod atomic readback did not reach the applied state')
  return { proposalDigest: proposal.proposalDigest, state: checked, changed: result.changed }
}

// ── 報告(markdown,給消費端的 AI 讀)────────────────────────────────────────────────
const CHANGE_LABEL = Object.freeze({ removed: '移除', renamed: '改名', required: '改必填', narrowed: '收窄', default: '預設值', behavior: '行為', rule: '規則' })

export function renderUpgradeReport(proposal, { applied = false } = {}) {
  const specPath = (spec) => {
    const ref = parseSpecRef(spec)
    return ref ? `node_modules/${DS_PACKAGE_NAME}/${ref.path}「${ref.section}」` : spec
  }
  const editCount = proposal.files.reduce((n, f) => n + f.edits.length, 0)
  const sitesById = new Map()
  const addSite = (id, site) => {
    if (!sitesById.has(id)) sitesById.set(id, [])
    sitesById.get(id).push(site)
  }
  for (const site of proposal.sites) addSite(site.id, site)
  // 擋下的地方也是那一條的使用處(要手改的就是它們)
  for (const b of proposal.blockers) {
    for (const e of proposal.entries) if (b.rule.includes(e.id)) addSite(e.id, { path: b.path, line: b.line, note: `擋下:${b.message}` })
  }
  /** 同一個檔的使用處併成一行(檔:行, 行, …),每一處都列、不截斷 */
  const siteLines = (sites) => {
    const byPath = new Map()
    for (const site of sites) {
      if (!byPath.has(site.path)) byPath.set(site.path, [])
      byPath.get(site.path).push(site)
    }
    return [...byPath].map(([path, list]) => {
      const notes = [...new Set(list.map((x) => x.note))]
      return `- \`${path}\`:${list.map((x) => x.line).join(', ')}${notes.length === 1 ? ` —— ${notes[0]}` : ` —— ${notes.join(';')}`}`
    })
  }
  const arrow = (e) => (e.to && e.to !== e.target ? ` → \`${e.to}\`` : e.to === e.target ? '(名字照用)' : '')
  const head = (e) => `\`${e.id}\` ${CHANGE_LABEL[e.change] ?? e.change} \`${e.target}\`${arrow(e)}`
  const ruleHas = (rule, id) => rule.split(/[:+]/).includes(id)
  // 每一條的狀態:已自動改 N 處 / 擋下 / 可能經由 spread 帶入 / 要人工處理 K 處 / 0 處 / 只能人工查
  const statusOf = (e) => {
    const edits = proposal.files.reduce((n, f) => n + f.edits.filter((x) => ruleHas(x.rule, e.id)).length, 0)
    const blocked = proposal.blockers.filter((b) => ruleHas(b.rule, e.id)).length
    const spread = proposal.sites.filter((x) => x.id === e.id && x.note.includes('spread')).length
    const manual = proposal.sites.filter((x) => x.id === e.id && !x.note.includes('spread')).length
    // 帶 codemod 規則(e.fix)的條目 = 規則真的逐檔掃過,0 處就是 0 處(2026-12-06 workspace 回報:160 換行逐欄是行為類,掃完 0 處卻印成「只能人工查」)
    const findable = Boolean(e.fix) || ['export', 'subpath', 'token', 'class'].includes(e.surface) || Boolean(componentTarget(e))
    const parts = []
    if (edits) parts.push(`已自動改 ${edits} 處`)
    if (blocked) parts.push(`擋下 ${blocked} 處(要人工)`)
    if (spread) parts.push(`可能經由 spread 帶入 ${spread} 處(要確認)`)
    if (manual) parts.push(`要人工處理 / 確認 ${manual} 處`)
    if (!parts.length) parts.push(findable ? '0 處(掃描範圍內沒用到)' : '這類只能人工查(context 值、hook 回傳、型別成員或規則,機器找不到使用處)')
    return { text: parts.join(';'), detail: blocked + spread + manual > 0 || !findable }
  }
  const statuses = new Map(proposal.entries.map((e) => [e.id, statusOf(e)]))
  const lines = [
    `# DS 升版:${proposal.from} → ${proposal.to}`,
    '',
    `帳本:node_modules/${DS_PACKAGE_NAME}/${LEDGER_PACKAGE_PATH}(${proposal.from} 之後到 ${proposal.to} 的 ${proposal.entries.length} 條;規則一律以套件裡的規格為準)。`,
    ...proposal.entries.filter((e) => e.corrected.length).map((e) => `勘誤已套用:\`${e.id}\`(${e.corrected.join('、')})`),
    '',
    `## 條目一覽(${proposal.entries.length} 條,每一條都列)`,
    '',
    ...(proposal.entries.length ? proposal.entries.map((e) => `- ${head(e)}:${statuses.get(e.id).text}`) : ['(這個範圍沒有條目)']),
    '',
    `## 已自動改(${editCount} 處,${proposal.files.length} 個檔${applied ? '' : ',尚未套用'})`,
    '',
    ...(proposal.files.length ? proposal.files.flatMap((f) => f.edits.map((e) => `- \`${f.path}:${e.line}\` ${e.rule}:\`${e.from}\` → \`${e.to || '(拿掉)'}\``)) : ['(沒有)']),
    '',
    `## 擋下沒改(有歧義,${proposal.blockers.length} 處;這些檔整個沒動)`,
    '',
    ...(proposal.blockers.length ? proposal.blockers.map((b) => `- \`${b.path}:${b.line}\` ${b.rule}:${b.message}`) : ['(沒有)']),
    '',
    // 解析不了、但沒有任何規則碰得到的檔 —— 沒改也沒擋,照實列出(解析不了的原因留給消費端自己判斷要不要處理)
    ...(proposal.skipped.length ? [
      `## 解析不了、略過(${proposal.skipped.length} 個檔;TypeScript 解析不了,全文也沒有任何規則碰得到的套件名或 token / class,沒動)`,
      '',
      ...proposal.skipped.map((r) => `- \`${r.path}:${r.line}\` ${r.message}`),
      '',
    ] : []),
    '## 要人工處理 / 確認的(逐條:做法、規格、使用處)',
    '',
  ]
  const detailed = proposal.entries.filter((e) => statuses.get(e.id).detail)
  if (!detailed.length) lines.push('(沒有)', '')
  for (const e of detailed) {
    lines.push(`### ${head(e)}`, '', `${e.do}`, '', `規格:${specPath(e.spec)}`, '')
    const sites = sitesById.get(e.id) ?? []
    lines.push(...(sites.length ? siteLines(sites) : ['- 這類只能人工查:照做法在程式裡找用到它的地方(型別檢查、lint:imports 與 governance:check 會指出一部分)']), '')
  }
  const manifests = proposal.files.filter((f) => f.path.split('/').pop() === 'package.json').map((f) => `\`${f.path}\``)
  lines.push('## 完成條件', '')
  if (manifests.length) lines.push(`${manifests.join('、')} 的相依範圍改了:先跑 npm install 更新 lock 檔,再跑下面的檢查。`, '')
  lines.push(`先跑 typecheck、lint:imports、build,再逐條交代:\`npm run ds:migrate -- account --root . --from ${proposal.from}\`(不帶 --source = 看整個產品;機器答不出來的條目每一條寫已改 / 不適用 / 待辦編號,behavior / 預設值條目也一樣;做法:governance/consumer-governance.md「Accounting for an upgrade」)。交代完再跑 npm run setup:all(還有條目沒交代、或產品自己的相依有重大弱點時會擋下,後者會印出要下的指令),最後跑 npm run verify:consumer(governance:check、typecheck、lint:imports、build、audit:a11y),都過才算升版完成。`, '')
  return lines.join('\n')
}

/** 一次做完:規劃 → 套用(沒有歧義的檔)→ 報告。dryRun = 只規劃不寫檔。 */
export function upgradeConsumer({ repoRoot = process.cwd(), sourceRoots = ['.'], from = null, installed = null, readGit, dryRun = false, force = false } = {}) {
  const pkg = installed ?? readInstalledLedger()
  if (!dryRun) upgradePreflight({ repoRoot, sourceRoots, from, installed: pkg.version, readGit, force })
  const proposal = planCodemod({ repoRoot, sourceRoots, from, installed: pkg, readGit })
  let applied = false
  let stamped = false
  if (!dryRun && proposal.files.length) {
    applyCodemodProposal({ repoRoot, proposal, expectedProposalDigest: proposal.proposalDigest })
    applied = true
    stamped = recordUpgradeStamp({ repoRoot, readGit, run: { from: proposal.from, to: proposal.to, sourceRoots: proposal.sourceRoots, files: proposal.files.map((f) => f.path) } })
  }
  let report = renderUpgradeReport(proposal, { applied })
  if (applied && !stamped) report += '\n> 注意:--root 不是 git repo 的最上層,沒有留下重跑戳記 —— 這次升版不要再跑第二次(同一批改名會再套一次)。\n'
  // 沒給 --from、HEAD 已宣告已裝版 = 讀不出起點(BL-543 ①):零改動不代表沒有要改的,寫明
  if (!from && proposal.from === proposal.to) report += `\n> 注意:沒給 --from,git HEAD 已宣告 ${DS_PACKAGE_NAME}@${proposal.to},讀不出升版前的版本,所以這次沒有選到任何條目。版號是先 commit 的(升級交易),請明給 --from <升版前的版本> 再跑一次;這次升版的改寫已經套過、也 commit 了的,不用再跑。\n`
  return { proposal, applied, stamped, report }
}

