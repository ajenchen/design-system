#!/usr/bin/env node
// Dim 14 mechanical repository-hygiene core. Canonical rationale and exemptions live in
// packages/design-system/ds-canonical/references/repository-hygiene{,-policy.json}.
// 2026-11-20 起由 ci.yml verify-static 直呼 `--profile=authority --check`(knowledge-prune WP-21),原本只經配對測試在夜間 harness 跑。
//
// @implements packages/design-system/ds-canonical/references/repository-hygiene.md#Mechanical core 「R1: temporary/editor/OS artifacts are not repository content;」 sha:f7751910eafd
// @implements packages/design-system/ds-canonical/references/repository-hygiene.md#Mechanical core 「R3: every tracked symlink and target is declared;」 sha:f7751910eafd
// @implements packages/design-system/ds-canonical/references/repository-hygiene.md#Mechanical core 「追蹤 / 未忽略的文字檔不准有本機家目錄絕對路徑」 sha:f7751910eafd
// @implements-reviewed 2026-12-16: (BL-564)Mechanical core 只把「看過的兩對」裡 `generated/governance` 那一句換行並標成「`generated/governance`(DS repo 專用;build graph 步驟的計數 / 矩陣」(出貨面判定認得 generated/ 頂層資料夾後抓到它沒標);R1–R10 的句子沒動,判定不用改
// @implements-reviewed 2026-12-16: Mechanical core 在點名閘、分類檔、release:status 與 DS 自家資料夾的 8 行加「DS repo 專用」與使用端的手動盤點做法(0.1.0-beta.167 S1 規格核對 M3,出貨文件標 DS repo 專用);R1–R10 的規則本身一字未改,本檔判定不用改
// @implements-reviewed 2026-12-12: Mechanical core 這版只改 R9 那句的現況描述(「0.1.0-beta.162 分完子資料夾後拿掉」,BL-315 scripts/ 已分子資料夾、拿掉 charter 的 review 到期豁免);判定程式不變,豁免本來就只讀 charter 的 review 欄位
// @gate-contract
//   保證: Git 工作樹的檔案清單(git ls-files --cached --others --exclude-standard)照 repository-hygiene-policy.json 該 profile:
//         沒有暫存 / 編輯器 / 作業系統殘留(R1)、每個頂層目錄都有宣告用途(R2)、symlink 只有宣告過的那幾條而且目標正確(R3)、
//         內容完全相同的檔案群組都有宣告(R4);future-reserved 宣告欄位齊全、底下有內容,而且 review-by / expire-on 的日期還沒到
//   紅: 任一條不成立 → 逐條印出規則、路徑與原因並 exit 1;policy 讀不到或宣告格式錯 → exit 1;配對測試寫一個暫存檔、寫兩個內容相同的檔、
//       把 future-reserved 少一欄或日期改成過去、在夾具裡拿掉 / 弄斷宣告的 symlink,本閘都必須紅
//   綠: 全部成立時 exit 0 並印出掃了幾個路徑 / 頂層目錄 / symlink;只讀 git 清單與檔案。唯一讀時間的是 future-reserved 的日期:
//       日期一到(現行唯一一筆 .changeset/ 是 review-by 2027-02-20)每支 PR 都會紅 —— 那條規則的用意就是到期要複查

//
// 資訊架構(BL-315,0.1.0-beta.161;authority profile、root 有 infra/governance/protected-root-classification.json 時):
//   保證: 分類檔 repositoryAreas 是全 repo 的封閉分類 —— 每個第一層(資料夾與檔)、每個第二層資料夾都有一筆 charter(收什麼 / 不收什麼、
//         類別),頂層用途(R2)也從這裡讀,不另一份(R5);每個檔要嘛被別的檔引用(完整路徑 / 路徑尾段 / 唯一檔名 / 相對 import)、
//         要嘛是 build graph 的生成物、要嘛被慣例或該區 charter 的 purposeGlobs 寫明用途,其餘 = 孤兒,必須登記在 findings(R6);
//         一區裡同時有生成物與正本 / 未保護的手寫檔 = 混住,必須登記(R7);內容雜湊相同的檔以分類檔判生成物後掃描,群組要宣告(R4);
//         charter 的 review、findings 的 expiresOn、重複群組的 reviewBy 日期一到就紅(R8)—— 留下的每一筆都有讀者;
//         一個資料夾直接放的非生成檔超過 MAX_DIRECT_FILES 只准是帶 review 的 charter 區(R9,「容易查找」唯一的機械面)
//   紅: 未分類的路徑 / 沒對到任何路徑的 charter / 沒登記的孤兒或混住 / 已不成立的登記 / 過期 → 逐條指名並 exit 1
//   綠: 全部成立;--now=YYYY-MM-DD 釘住今天(配對測試用來證明「過期會紅」與時鐘無關),不帶 = 真實時鐘(到期要複查,同 future-reserved)
//   被引用的判定只讀「正本或未保護」的檔(non-authority-exclusion 的證據紀錄 / 封存、分類檔自己與 ledgers 列的待辦帳不算引用);
//   import 解析相對路徑與 tsconfig*.json 的 paths 別名(讀設定,不寫死)。
//   數量印在 `npm run release:status` 防線健康(scripts/lib/defense-health.mjs formatRepositoryIaLines)。
//
// 生成輸出的 .ignore(R11,BL-495;authority profile):repo 根 .ignore 逐字等於分類檔推出的生成輸出清單(governance-protected-roots.mjs
//   renderGeneratedOutputIgnore)—— rg 預設略過生成輸出;不等 / 沒有就紅並指名少了 / 多了哪幾條;--print-ignore 印應有內容。
//
// 本機家目錄絕對路徑(R10,BL-412,0.1.0-beta.162;profile 有 developerHomePaths 時 = authority):
//   保證: 每個追蹤 / 未忽略的文字檔(含 NUL 的當二進位略過)沒有「/Users/<帳號>/」「/home/<帳號>/」「C:\Users\<帳號>\」這類本機家目錄字面
//         (前面只要不是路徑字元 —— 英數 . _ ~ / - —— 就算:行首、空白、引號、「」、中文緊貼、[ ]、<code> 都擋;前面接著路徑字元的是別的路徑的一段)
//         (公開 repo:路徑裡有帳號名與雲端硬碟資料夾名 / 信箱);帳號名是政策檔 placeholderUsers 登記的佔位名(x / alice / example …)才放行;
//         家目錄換成 ~ 之後仍帶身分的雲端硬碟資料夾名(CloudStorage/<服務>-<帳號或信箱>)與 Claude 專案資料夾名(.claude/projects/-Users-<帳號>-…)同樣擋;
//         <…> / $HOME / ${HOME} / %USERPROFILE% 這類可攜寫法本來就不算。pendingRemovals 登記「等合回點套草稿才會清掉」的檔:
//         到期或那個檔已經沒有家目錄字面(登記不再成立)都紅 —— 留下的每一筆都有讀者
//   紅: 任一檔:行指名(帳號名只印第一個字,不在 CI 日誌重印一次);配對測試寫一個含非佔位帳號家目錄的檔 → 閘非 0 並指名 R10
//   綠: 現況 0 筆;判定是純函式 developerHomePathViolations(判定表在 scripts/tests/gates/static/test-repository-hygiene-invariant.mjs)

import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, readFileSync, readlinkSync, statSync } from 'node:fs'
import { basename, dirname, join, posix, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDirectRun } from '../../lib/direct-run.mjs'

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url))
const POLICY_PATH = resolve(SCRIPT_DIR, '../../../packages/design-system/ds-canonical/references/repository-hygiene-policy.json')
const CLASSIFICATION_RELATIVE_PATH = 'infra/governance/protected-root-classification.json'
/** 「快到期」的提醒窗(只印、不紅)。@value-source: packages/design-system/ds-canonical/references/repository-hygiene.md:83 「到期前 30 天起在 release:status 列為快到期」 */
const IA_DUE_SOON_DAYS = 30

// 與 scripts/gates/static/check-provider-neutral-ssot-residue.mjs 的 LITERAL_POSIX_USER_HOME / LITERAL_WINDOWS_USER_HOME 同一個字面,只多一個捕獲組(帳號名);
// 那一支管出貨的正本指令面(連佔位名都不准),這裡管全 repo(佔位名照政策檔放行)。兩邊一致由配對測試逐字比對。
// POSIX 那一段大小寫照實(/Users、/users、/home):不加 i —— 前導放寬後「↑↓/Home/End」這類按鍵寫法會被當成家目錄(0.1.0-beta.162 實測 9 處)
export const POSIX_USER_HOME = /(?:^|[^A-Za-z0-9._~/-]|file:\/\/)\/(?:[Uu]sers|home|mnt\/[A-Za-z]\/[Uu]sers)\/(?!<|\$|\{|\\)([A-Za-z0-9._-]+)(?:\/|[\s`"'),:;]|$)/
export const WINDOWS_USER_HOME = /(?:^|[^A-Za-z0-9._~/-]|file:\/\/\/?)[A-Za-z]:(?:\\|\/)Users(?:\\|\/)(?!<|%|\$|\{|\\)([^\\/\s`"'):,;]+)(?:\\|\/|[\s`"'),:;]|$)/i
// 家目錄換成 ~ 之後仍帶本機身分的兩種寫法(0.1.0-beta.168;ledger 留了 189 處信箱,上面兩個字面都抓不到):
// 雲端硬碟資料夾名 CloudStorage/<服務>-<帳號或信箱>、Claude 專案資料夾名 .claude/projects/-Users-<帳號>-…(整條家目錄路徑換成連字號)。
// <…> / $ / % / { 開頭的佔位照舊放行;捕獲組 = 帳號(訊息只印首字)。
export const CLOUD_STORAGE_ACCOUNT = /CloudStorage[\\/]+[A-Za-z]+-(?![<$%{])([^\\/\s`"'),:;]+)/
export const CLAUDE_PROJECT_SLUG = /\.claude[\\/]+projects[\\/]+-(?:[Uu]sers|home)-(?![<$%{])([A-Za-z0-9._]+)-/

/**
 * R10 判定(純函式)。files = [{ rel, text }](只給文字檔);config = 政策檔 profile.developerHomePaths。
 * ledger = false(夾具 repo 借本 repo 的政策,同 duplicateExemptGroups 只在 iaRules 時判):pendingRemovals 不放行也不判是否成立。
 * @returns {{ violations: {rule:string,path:string,message:string}[], hits: number, pending: number }}
 */
export function developerHomePathViolations({ files, config, now = new Date(), ledger = true }) {
  if (!config || typeof config.reason !== 'string' || !config.reason.trim()
    || !Array.isArray(config.placeholderUsers) || config.placeholderUsers.some((u) => typeof u !== 'string' || !u.trim())
    || !Array.isArray(config.pendingRemovals)) throw new Error('malformed developerHomePaths policy(reason / placeholderUsers / pendingRemovals)')
  const placeholders = new Set(config.placeholderUsers.map((u) => u.toLowerCase()))
  const pending = new Map()
  const violations = []
  for (const entry of config.pendingRemovals) {
    const at = Date.parse(`${entry?.expiresOn}T00:00:00Z`)
    if (typeof entry?.path !== 'string' || typeof entry.reason !== 'string' || !entry.reason.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(entry.expiresOn ?? '') || !Number.isFinite(at)) {
      throw new Error('malformed developerHomePaths.pendingRemovals entry(path / reason / expiresOn YYYY-MM-DD)')
    }
    if (ledger) pending.set(entry.path, { ...entry, at, hits: 0 })
  }
  const scan = (line) => {
    const names = []
    for (const re of [POSIX_USER_HOME, WINDOWS_USER_HOME, CLOUD_STORAGE_ACCOUNT, CLAUDE_PROJECT_SLUG]) {
      for (const m of line.matchAll(new RegExp(re.source, `g${re.flags}`))) if (!placeholders.has(m[1].toLowerCase())) names.push(m[1])
    }
    return names
  }
  let hits = 0
  for (const { rel, text } of files) {
    if (!/\/(?:Users|home)\/|[A-Za-z]:[\\/]Users[\\/]|CloudStorage[\\/]|projects[\\/]-/i.test(text)) continue
    text.split('\n').forEach((line, index) => {
      for (const name of scan(line)) {
        hits += 1
        const declared = pending.get(rel)
        if (declared) { declared.hits += 1; continue }
        violations.push({ rule: 'R10', path: `${rel}:${index + 1}`, message: `literal developer home path(帳號「${name[0]}…」)—— 換成 repo 相對路徑或 <佔位>;佔位帳號名登記在 repository-hygiene-policy.json developerHomePaths.placeholderUsers` })
      }
    })
  }
  for (const [path, entry] of pending) {
    if (entry.hits === 0) violations.push({ rule: 'R10', path, message: `pendingRemovals 登記已不成立(這個檔已沒有家目錄字面)—— 把這一筆從 developerHomePaths.pendingRemovals 拿掉(${entry.reason})` })
    else if (entry.at <= now.getTime()) violations.push({ rule: 'R10', path, message: `pendingRemovals 到期 ${entry.expiresOn}:還有 ${entry.hits} 處家目錄字面(${entry.reason})` })
  }
  return { violations, hits, pending: pending.size }
}

function indexHoldsDeclaredSymlink(root, path, declaredTarget) {
  try {
    const listing = execFileSync('git', ['ls-files', '-s', '--', path], { cwd: root, encoding: 'utf8' })
    const match = listing.match(/^120000 ([0-9a-f]{40,64}) 0\t/)
    if (!match) return false
    const blob = execFileSync('git', ['cat-file', 'blob', match[1]], { cwd: root, encoding: 'utf8' })
    return blob === declaredTarget
  } catch {
    return false
  }
}

function usage(message) {
  if (message) console.error(`repository hygiene:${message}`)
  console.error('usage: node scripts/gates/static/repository-hygiene-invariant.mjs [--check] [--root <repo>] [--profile <authority|product-consumer>] [--json] | --print-ignore(印 R11 應有的 .ignore 內容)')
  process.exit(2)
}

function parseArgs(argv) {
  let root = process.cwd()
  let profile = 'authority'
  let json = false
  let now = null
  let list = false
  let printIgnore = false
  const seen = new Set()
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index]
    if (argument.startsWith('--now=')) {
      if (seen.has('now')) usage('duplicate --now')
      seen.add('now')
      const value = argument.slice('--now='.length)
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) usage(`invalid --now ${value}`)
      now = new Date(`${value}T00:00:00Z`)
    } else if (argument === '--print-ignore') {
      if (seen.has('print-ignore')) usage('duplicate --print-ignore')
      seen.add('print-ignore')
      printIgnore = true
    } else if (argument === '--list') {
      if (seen.has('list')) usage('duplicate --list')
      seen.add('list')
      list = true
    } else if (argument === '--check') {
      if (seen.has('check')) usage('duplicate --check')
      seen.add('check')
    } else if (argument === '--json') {
      if (seen.has('json')) usage('duplicate --json')
      seen.add('json')
      json = true
    } else if (argument === '--root' || argument === '--profile') {
      const key = argument.slice(2)
      if (seen.has(key) || !argv[index + 1] || argv[index + 1].startsWith('--')) usage(`invalid ${argument}`)
      seen.add(key)
      if (key === 'root') root = argv[index + 1]
      else profile = argv[index + 1]
      index += 1
    } else if (argument.startsWith('--root=') || argument.startsWith('--profile=')) {
      const [flag, value] = argument.split('=', 2)
      const key = flag.slice(2)
      if (seen.has(key) || !value) usage(`invalid ${flag}`)
      seen.add(key)
      if (key === 'root') root = value
      else profile = value
    } else usage(`unknown argument ${argument}`)
  }
  return { root: resolve(root), profile, json, now, list, printIgnore }
}

function gitInventory(root) {
  let output
  try {
    output = execFileSync('git', ['-C', root, 'ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
      encoding: 'buffer',
      maxBuffer: 64 * 1024 * 1024,
      timeout: 30_000,
    })
  } catch (error) {
    throw new Error(`cannot enumerate Git inventory:${error.message}`)
  }
  return [...new Set(output.toString('utf8').split('\0').filter(Boolean))].sort()
}

function gitUntracked(root) {
  try {
    const output = execFileSync('git', ['-C', root, 'ls-files', '-z', '--others', '--exclude-standard'], {
      encoding: 'buffer', maxBuffer: 64 * 1024 * 1024, timeout: 30_000,
    })
    return output.toString('utf8').split('\0').filter(Boolean).sort()
  } catch (error) {
    throw new Error(`cannot enumerate untracked paths:${error.message}`)
  }
}

// ── 資訊架構(BL-315)──────────────────────────────────────────────────────────

const under = (path, prefix) => path === prefix || path.startsWith(`${prefix}/`)

/** 簡單 glob:`**` 跨資料夾、`*` 不跨、`?` 一個字元。純函式。 */
function globToRegExp(glob) {
  let out = ''
  for (let index = 0; index < glob.length; index += 1) {
    const char = glob[index]
    if (char === '*' && glob[index + 1] === '*') {
      index += 1
      if (glob[index + 1] === '/') { index += 1; out += '(?:.*/)?' } else out += '.*'
    } else if (char === '*') out += '[^/]*'
    else if (char === '?') out += '[^/]'
    else out += char.replace(/[.+^${}()|[\]\\]/g, '\\$&')
  }
  return new RegExp(`^${out}$`)
}

/** findings 的 paths 每一項:含 * 或 ? 的當 glob,否則是精確路徑。 */
const findingCovers = (finding, path) => finding.paths.some((entry) => (/[*?]/.test(entry) ? globToRegExp(entry).test(path) : entry === path))

/** 路徑落在哪一區:第二層資料夾有 charter 就是它,否則第一層。純函式。 */
function areaOf(path) {
  const parts = path.split('/')
  return parts.length >= 3 ? `${parts[0]}/${parts[1]}` : parts[0]
}

/** 分類檔(protected-root 的 entries)→ 判一條路徑的權威類別:canonical-source / generated-output / non-authority-exclusion / unprotected。 */
function makeProtectedClassifier(entries) {
  return (path) => {
    const matches = entries.filter((entry) => (entry.match === 'file' ? path === entry.path : under(path, entry.path))
      && !(entry.excludes || []).some((excluded) => under(path, excluded)))
    return matches.length === 1 ? matches[0].classification : matches.length === 0 ? 'unprotected' : 'ambiguous'
  }
}

// @value-source: packages/design-system/ds-canonical/references/repository-hygiene.md:75 「一個資料夾直接放的非生成檔超過 200 個就紅」
export const MAX_DIRECT_FILES = 200
// @value-source: packages/design-system/ds-canonical/references/repository-hygiene.md:82 「引用索引只讀 4 MiB 以下的文字檔」
const TEXT_LIMIT_BYTES = 4 * 1024 * 1024
const PATH_TOKEN = /[A-Za-z0-9_@.\-/一-鿿]+/g
const MODULE_SPECIFIER = /(?:from\s*|import\s*\(\s*|require\s*\(\s*|import\s+|@import\s+(?:url\()?)['"]([^'"\n]+)['"]/g
const RESOLVE_SUFFIXES = ['', '.ts', '.tsx', '.js', '.mjs', '.cjs', '.json', '.css', '/index.ts', '/index.tsx', '/index.js', '/index.mjs']
const TSCONFIG_NAME = /(?:^|\/)tsconfig[^/]*\.json$/

/** tsconfig 是 JSONC:去掉註解與尾逗號(字串裡的 `/*` —— 例如 "@/design-system/*" —— 不當註解)。純函式。 */
function parseJsonc(text) {
  let out = ''
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (char === '"') {
      let end = index + 1
      while (end < text.length && text[end] !== '"') end += text[end] === '\\' ? 2 : 1
      out += text.slice(index, end + 1)
      index = end
    } else if (char === '/' && text[index + 1] === '/') {
      while (index < text.length && text[index] !== '\n') index += 1
      out += '\n'
    } else if (char === '/' && text[index + 1] === '*') {
      const end = text.indexOf('*/', index + 2)
      index = end === -1 ? text.length : end + 1
    } else out += char
  }
  return JSON.parse(out.replace(/,(\s*[}\]])/g, '$1'))
}

/**
 * 路徑別名:讀 repo 裡每一份 tsconfig*.json 的 compilerOptions.paths(含相對 extends 繼承;baseUrl 相對於寫它的那份檔)。
 * Vite 別名必須與它一致型別檢查才過,所以不另讀 vite.config.ts。回傳 [{ dir, patterns: [{ prefix, wildcard, targets }] }]。
 */
function loadPathAliases(root, present) {
  const configs = new Map()
  const load = (path, depth = 0) => {
    if (configs.has(path)) return configs.get(path)
    let config = null
    try {
      const json = parseJsonc(readFileSync(join(root, path), 'utf8'))
      const options = json?.compilerOptions ?? {}
      const dir = posix.dirname(path) === '.' ? '' : posix.dirname(path)
      let inherited = null
      if (typeof json?.extends === 'string' && json.extends.startsWith('.') && depth < 8) {
        inherited = load(posix.normalize(posix.join(dir, json.extends.endsWith('.json') ? json.extends : `${json.extends}.json`)), depth + 1)
      }
      const base = typeof options.baseUrl === 'string' ? posix.normalize(posix.join(dir, options.baseUrl)) : inherited?.base ?? dir
      const paths = options.paths && typeof options.paths === 'object'
        ? Object.entries(options.paths).map(([pattern, targets]) => ({
          prefix: pattern.replace(/\*$/, ''), wildcard: pattern.endsWith('*'),
          targets: (Array.isArray(targets) ? targets : []).map((target) => posix.normalize(posix.join(base, target)).replace(/^\.\/?/, '')),
        }))
        : inherited?.paths ?? []
      config = { base, paths }
    } catch { config = null }
    configs.set(path, config)
    return config
  }
  return present.filter((path) => TSCONFIG_NAME.test(path)).map((path) => {
    const config = load(path)
    return { dir: posix.dirname(path) === '.' ? '' : posix.dirname(path), patterns: (config?.paths ?? []).sort((a, b) => b.prefix.length - a.prefix.length) }
  }).filter((entry) => entry.patterns.length)
}

/** 一個模組指定字 → repo 裡的實檔(相對路徑,或 importer 所在資料夾以上任一份 tsconfig 的別名)。 */
function resolveSpecifier(importer, specifier, presentSet, aliases) {
  const resolveBase = (base) => RESOLVE_SUFFIXES.map((suffix) => base + suffix).find((candidate) => presentSet.has(candidate))
  if (specifier.startsWith('./') || specifier.startsWith('../')) return resolveBase(posix.normalize(posix.join(posix.dirname(importer), specifier)))
  for (const { dir, patterns } of aliases) {
    if (dir && !importer.startsWith(`${dir}/`)) continue
    for (const { prefix, wildcard, targets } of patterns) {
      if (wildcard ? !specifier.startsWith(prefix) : specifier !== prefix) continue
      const rest = wildcard ? specifier.slice(prefix.length) : ''
      for (const target of targets) {
        const hit = resolveBase(wildcard ? target.replace(/\*$/, rest) : target)
        if (hit) return hit
      }
    }
  }
  return undefined
}

/**
 * 引用索引:每個「像路徑」的字(含 / 或 .)與它在每個 / 之後的尾段 → 出現在哪個檔(超過一個檔記成多個)。
 * 只讀 readers(由呼叫端決定誰的提及算引用);相對 import 另外解析到實檔。
 */
function buildReferenceIndex({ root, readers, presentSet, aliases = [] }) {
  const owners = new Map()
  const imported = new Set()
  const add = (key, owner) => {
    if (!key) return
    const previous = owners.get(key)
    if (previous === undefined) owners.set(key, owner)
    else if (previous !== owner && previous !== '\0') owners.set(key, '\0')
  }
  for (const reader of readers) {
    let buffer
    try {
      const info = lstatSync(join(root, reader))
      if (!info.isFile() || info.size > TEXT_LIMIT_BYTES) continue
      buffer = readFileSync(join(root, reader))
    } catch { continue }
    if (buffer.includes(0)) continue
    const text = buffer.toString('utf8')
    if (/\.(?:m?[jt]sx?|cjs|css)$/.test(reader)) {
      for (const match of text.matchAll(MODULE_SPECIFIER)) {
        const hit = resolveSpecifier(reader, match[1], presentSet, aliases)
        if (hit && hit !== reader) imported.add(hit)
      }
    }
    const seen = new Set()
    for (const match of text.matchAll(PATH_TOKEN)) {
      let token = match[0]
      if (token.length > 300 || seen.has(token) || !/[./]/.test(token)) continue
      seen.add(token)
      token = token.replace(/^(?:\.\.?\/)+/, '').replace(/[./]+$/, '')
      add(token, reader)
      for (let slash = token.indexOf('/'); slash !== -1; slash = token.indexOf('/', slash + 1)) add(token.slice(slash + 1), reader)
    }
  }
  return { owners, imported }
}

/** 一個檔有沒有被別的檔引用:完整路徑、至少兩段的路徑尾段、全 repo 唯一的檔名、或 import(相對路徑 / tsconfig 別名)解析到它。純函式。 */
function isReferenced(path, { owners, imported }, basenameCount) {
  if (imported.has(path)) return true
  const parts = path.split('/')
  const needles = [path]
  for (let index = 1; index < parts.length - 1; index += 1) needles.push(parts.slice(index).join('/'))
  const name = parts[parts.length - 1]
  if (basenameCount.get(name) === 1) needles.push(name.replace(/\.+$/, ''))
  return needles.some((needle) => {
    const owner = owners.get(needle)
    return owner !== undefined && owner !== path
  })
}

const dateOf = (value) => Date.parse(`${value}T00:00:00Z`)

/**
 * 資訊架構判定(R5 封閉分類 / R6 孤兒 / R7 混住 / R8 到期 / R9 擠成一層)。present = 工作樹裡實際存在的路徑(追蹤 + 未追蹤未忽略)。
 * 回傳 { violations, summary };summary 給 release:status 印數量。
 */
function auditInformationArchitecture({ root, present, areasDoc, classify, untracked = [], now = new Date(), referenceIndex = null }) {
  const violations = []
  const areas = Array.isArray(areasDoc?.areas) ? areasDoc.areas : null
  if (!areas || !areasDoc.categories || !Array.isArray(areasDoc.findings) || !Array.isArray(areasDoc.conventions)) {
    throw new Error('malformed repositoryAreas in protected-root classification')
  }
  const byPath = new Map()
  for (const area of areas) {
    const depth = area.path.split('/').length
    if (byPath.has(area.path)) violations.push({ rule: 'R5', path: area.path, message: 'duplicate area charter' })
    byPath.set(area.path, area)
    if (depth > 2 || (area.kind === 'file' && depth !== 1)) violations.push({ rule: 'R5', path: area.path, message: 'charters cover first-level entries and second-level directories only' })
    if (typeof areasDoc.categories[area.category] !== 'string') violations.push({ rule: 'R5', path: area.path, message: `unknown area category:${area.category}` })
    if (area.kind === 'directory' && !(typeof area.rejects === 'string' && area.rejects.trim().length >= 4)) violations.push({ rule: 'R5', path: area.path, message: 'directory charter must say what it rejects(不收什麼)' })
  }
  const matched = new Set()
  const unclassified = new Set()
  for (const path of present) {
    const parts = path.split('/')
    const first = parts[0]
    const firstArea = byPath.get(first)
    if (!firstArea) { unclassified.add(first); continue }
    matched.add(first)
    if (firstArea.kind !== (parts.length === 1 ? 'file' : 'directory')) violations.push({ rule: 'R5', path: first, message: `charter kind ${firstArea.kind} does not match the repository entry` })
    if (parts.length >= 3) {
      const second = `${parts[0]}/${parts[1]}`
      if (!byPath.has(second)) { unclassified.add(second); continue }
      matched.add(second)
    }
  }
  for (const path of [...unclassified].sort()) violations.push({ rule: 'R5', path, message: 'unclassified repository path(在 infra/governance/protected-root-classification.json repositoryAreas 加 charter:收什麼 / 不收什麼 / 類別)' })
  for (const area of areas) if (!matched.has(area.path)) violations.push({ rule: 'R5', path: area.path, message: 'area charter matches no repository path(拿掉這筆或把資料夾放回來)' })

  // R6 孤兒
  const presentSet = new Set(present)
  const conventionRes = areasDoc.conventions.map((convention) => globToRegExp(convention.glob))
  const purposeRes = areas.flatMap((area) => (area.purposeGlobs || []).map((entry) => ({ area: area.path, re: globToRegExp(entry.glob) })))
  for (const area of areas) for (const entry of area.purposeGlobs || []) {
    if (!entry.glob.startsWith(`${area.path}/`)) violations.push({ rule: 'R6', path: area.path, message: `purposeGlobs must stay inside its own area:${entry.glob}` })
  }
  // 登記帳(分類檔自己、ledgers 列的待辦正本與它的生成頁):提到一條路徑是在記帳,不是在用它 —— 不算引用(M37:被提到 ≠ 被使用)
  const ledgers = new Set([CLASSIFICATION_RELATIVE_PATH, ...(areasDoc.ledgers || []).map((ledger) => ledger.path)])
  for (const ledger of areasDoc.ledgers || []) if (!presentSet.has(ledger.path)) violations.push({ rule: 'R6', path: ledger.path, message: 'declared ledger is missing(從 repositoryAreas.ledgers 拿掉或改路徑)' })
  const readers = present.filter((path) => !ledgers.has(path) && ['canonical-source', 'unprotected', 'generated-output'].includes(classify(path)))
  const index = referenceIndex ?? buildReferenceIndex({ root, readers, presentSet, aliases: loadPathAliases(root, present) })
  const basenameCount = new Map()
  for (const path of present) { const name = basename(path); basenameCount.set(name, (basenameCount.get(name) || 0) + 1) }
  const orphans = []
  let coveredByPurpose = 0
  let generatedOwned = 0
  for (const path of present) {
    if (classify(path) === 'generated-output') { generatedOwned += 1; continue }
    if (isReferenced(path, index, basenameCount)) continue
    // 根目錄的檔自己就有一筆 charter(kind=file)= 用途已寫明(工具依慣例讀,如 components.json 由 shadcn CLI 讀)
    if (byPath.get(path)?.kind === 'file' || conventionRes.some((re) => re.test(path)) || purposeRes.some((entry) => entry.re.test(path))) { coveredByPurpose += 1; continue }
    orphans.push(path)
  }

  // R9 擠成一層:一個資料夾直接放的非生成檔超過上限 → 不好找;只准是帶 review 到期日的 charter 區(分子資料夾排定中的暫時豁免;唯一用過的 scripts/ 在 0.1.0-beta.162 分完後拿掉,現在沒有區靠它)
  const directCounts = new Map()
  for (const path of present) {
    if (classify(path) === 'generated-output') continue
    const dir = path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '.'
    directCounts.set(dir, (directCounts.get(dir) || 0) + 1)
  }
  const crowded = [...directCounts].filter(([dir, count]) => dir !== '.' && count > MAX_DIRECT_FILES).map(([dir, count]) => ({ dir, count })).sort((a, b) => b.count - a.count)
  for (const { dir, count } of crowded) {
    if (!byPath.get(dir)?.review) violations.push({ rule: 'R9', path: dir, message: `${count} files directly in one folder (> ${MAX_DIRECT_FILES}): split it into sub-folders by charter, or give its charter a review date while the split is pending` })
  }

  // R7 混住:一區裡同時有生成物與正本 / 未保護的手寫檔
  const classesByArea = new Map()
  for (const path of present) {
    const area = byPath.has(areaOf(path)) ? areaOf(path) : path.split('/')[0]
    const set = classesByArea.get(area) ?? new Set()
    set.add(classify(path))
    classesByArea.set(area, set)
  }
  const mixed = [...classesByArea].filter(([, set]) => set.has('generated-output') && (set.has('canonical-source') || set.has('unprotected'))).map(([area]) => area).sort()

  // 登記帳:沒登記的紅、已不成立的紅、過期的紅
  const ids = new Set()
  const nowMs = now.getTime()
  const dueSoon = []
  const expired = []
  for (const finding of areasDoc.findings) {
    if (ids.has(finding.id)) violations.push({ rule: 'R8', path: finding.id, message: 'duplicate finding id' })
    ids.add(finding.id)
    const at = dateOf(finding.expiresOn)
    if (!Number.isFinite(at)) violations.push({ rule: 'R8', path: finding.id, message: `invalid expiresOn:${finding.expiresOn}` })
    else if (at <= nowMs) expired.push({ id: finding.id, date: finding.expiresOn, note: finding.disposition })
    else if (at - nowMs <= IA_DUE_SOON_DAYS * 86_400_000) dueSoon.push({ id: finding.id, date: finding.expiresOn })
  }
  for (const area of areas) {
    if (!area.review) continue
    const at = dateOf(area.review.date)
    if (!Number.isFinite(at)) violations.push({ rule: 'R8', path: area.path, message: `invalid review date:${area.review.date}` })
    else if (at <= nowMs) expired.push({ id: `area:${area.path}`, date: area.review.date, note: area.review.note })
    else if (at - nowMs <= IA_DUE_SOON_DAYS * 86_400_000) dueSoon.push({ id: `area:${area.path}`, date: area.review.date })
  }
  for (const item of expired) violations.push({ rule: 'R8', path: item.id, message: `expired ${item.date}(${item.note})` })
  const orphanFindings = areasDoc.findings.filter((finding) => finding.kind === 'orphan')
  const mixedFindings = areasDoc.findings.filter((finding) => finding.kind === 'mixed')
  const unlistedOrphans = orphans.filter((path) => !orphanFindings.some((finding) => findingCovers(finding, path)))
  for (const path of unlistedOrphans) violations.push({ rule: 'R6', path, message: 'orphan:no execution surface / document / export references it, and no charter states its purpose(接上引用、在該區 charter 的 purposeGlobs 寫明用途,或登記 findings 並給到期日)' })
  for (const finding of orphanFindings) for (const entry of finding.paths) {
    const stillOrphan = /[*?]/.test(entry) ? orphans.some((path) => globToRegExp(entry).test(path)) : orphans.includes(entry)
    if (!stillOrphan) violations.push({ rule: 'R6', path: `${finding.id}:${entry}`, message: 'listed orphan is no longer an orphan(已處理 —— 從 findings 拿掉這一項)' })
  }
  const unlistedMixed = mixed.filter((area) => !mixedFindings.some((finding) => finding.paths.includes(area)))
  for (const area of unlistedMixed) violations.push({ rule: 'R7', path: area, message: 'generated output lives beside canonical / hand-written files in one area(登記 findings kind=mixed 並給到期日,或把生成物移出)' })
  for (const finding of mixedFindings) for (const entry of finding.paths) {
    if (!mixed.includes(entry)) violations.push({ rule: 'R7', path: `${finding.id}:${entry}`, message: 'listed mixed area no longer mixes(從 findings 拿掉這一項)' })
  }
  const nearest = [...areasDoc.findings.map((finding) => finding.expiresOn), ...areas.filter((area) => area.review).map((area) => area.review.date)].filter((date) => Number.isFinite(dateOf(date))).sort()[0] ?? null
  return {
    violations,
    summary: {
      areas: areas.length,
      unclassified: unclassified.size,
      orphans: orphans.length,
      orphansListed: orphans.length - unlistedOrphans.length,
      orphansCoveredByPurpose: coveredByPurpose,
      generatedOwned,
      mixed: mixed.length,
      mixedListed: mixed.length - unlistedMixed.length,
      untracked: untracked.length,
      crowded: crowded.length,
      expired: expired.length,
      dueSoon: dueSoon.length,
      nearestExpiry: nearest,
      lists: { orphans, mixed, untracked, expired, dueSoon, unclassified: [...unclassified].sort(), crowded: crowded.map(({ dir, count }) => `${dir} ${count}`) },
    },
  }
}

/** 讀 root 的分類檔(與 provider registry 推出的生成視圖);沒有 = null(夾具 repo)。 */
async function loadInformationArchitecture(root) {
  const file = join(root, CLASSIFICATION_RELATIVE_PATH)
  if (!existsSync(file)) return null
  const inventory = JSON.parse(readFileSync(file, 'utf8'))
  if (!inventory.repositoryAreas) throw new Error(`${CLASSIFICATION_RELATIVE_PATH} has no repositoryAreas`)
  const { deriveProviderProtectedRootClassification, renderGeneratedOutputIgnore } = await import('../../lib/governance-protected-roots.mjs')
  const registry = JSON.parse(readFileSync(join(root, inventory.providerRegistryPath), 'utf8'))
  const derived = deriveProviderProtectedRootClassification(inventory, registry)
  return { areasDoc: inventory.repositoryAreas, classify: makeProtectedClassifier(derived.entries), ignoreExpected: renderGeneratedOutputIgnore(derived) }
}

/** R11(BL-495):repo 根 .ignore 必須逐字等於分類檔推出的生成輸出清單(governance-protected-roots.mjs renderGeneratedOutputIgnore);讀不到 = 紅(純函式,expected 由呼叫端給) */
const GENERATED_OUTPUT_IGNORE_PATH = '.ignore'
export function generatedOutputIgnoreViolations(root, expected) {
  const file = join(root, GENERATED_OUTPUT_IGNORE_PATH)
  const actual = existsSync(file) ? readFileSync(file, 'utf8') : null
  if (actual === expected) return []
  const want = new Set(expected.split('\n').filter(line => line.startsWith('/')))
  const have = new Set((actual ?? '').split('\n').filter(line => line.startsWith('/')))
  const missing = [...want].filter(line => !have.has(line))
  const extra = [...have].filter(line => !want.has(line))
  const detail = actual === null ? '檔不存在' : `少 ${missing.length} 條${missing.length ? `(${missing.slice(0, 5).join(' ')})` : ''}、多 ${extra.length} 條${extra.length ? `(${extra.slice(0, 5).join(' ')})` : ''}${!missing.length && !extra.length ? '、註解或順序不同' : ''}`
  return [{ rule: 'R11', path: GENERATED_OUTPUT_IGNORE_PATH, message: `.ignore 與分類檔推出的生成輸出清單不同:${detail} —— 重產:node scripts/gates/static/repository-hygiene-invariant.mjs --print-ignore > .ignore` }]
}

/** 頂層用途(R2)從 charter 推:第一層的 accepts。 */
export function topLevelPurposesFromAreas(areasDoc) {
  return Object.fromEntries(areasDoc.areas.filter((area) => !area.path.includes('/')).map((area) => [area.path, area.accepts]))
}

function startsWithAny(path, prefixes) {
  return prefixes.some((prefix) => path.startsWith(prefix))
}

function normalizedPathSet(paths) {
  return [...paths].sort().join('\0')
}

function isTransientName(path) {
  const name = basename(path)
  if (/^(?:\.DS_Store|Thumbs\.db|desktop\.ini)$/i.test(name)) return true
  if (/^(?:\.tmp|tmp|temp|debug|scratch|untitled|screenshot|screen-shot)(?:[._-]|$)/i.test(name)) return true
  if (/(?:\.bak|\.orig|\.rej|\.sw[op]|~)$/i.test(name)) return true
  const segments = path.split('/')
  return segments.some((segment) => /^(?:tmp|temp|scratch|debug)$/i.test(segment))
}

function excludedFromDuplicateScan(path, policy, futureReservedPrefixes = []) {
  if (startsWithAny(path, policy.duplicateExcludedPrefixes)) return true
  if (startsWithAny(path, futureReservedPrefixes)) return true
  const segments = path.split('/')
  return segments.some((segment) => policy.duplicateExcludedSegments.includes(segment))
}

function isRepositoryRelativePath(path, { requireTrailingSlash = false } = {}) {
  if (typeof path !== 'string' || !path.trim() || path !== path.trim() || path.startsWith('/')) return false
  if (path.includes('\\') || (requireTrailingSlash && !path.endsWith('/'))) return false
  const normalized = requireTrailingSlash ? path.slice(0, -1) : path
  return !normalized.split('/').some((segment) => segment === '' || segment === '.' || segment === '..')
}

function concreteFutureText(value) {
  return typeof value === 'string'
    && value.trim() === value
    && value.length >= 40
    && !/(?:\bTBD\b|\bTODO\b|maybe useful|future use|someday|可能有用|以後再說|未定)/i.test(value)
}

export function validateFutureReservedEntries({ profileName, profile, inventoryPaths, now = new Date() }) {
  if (!Array.isArray(profile.futureReservedEntries)) {
    throw new Error(`malformed future-reserved entries in profile:${profileName}`)
  }
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) throw new Error('invalid future-reserved validation clock')

  const seenPrefixes = new Set()
  for (const [index, entry] of profile.futureReservedEntries.entries()) {
    const label = `${profileName}/futureReservedEntries[${index}]`
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) throw new Error(`${label}:entry must be an object`)
    const keys = Object.keys(entry).sort()
    const required = ['activationCondition', 'lifecycle', 'owner', 'pathPrefix', 'purpose'].sort()
    if (keys.length !== required.length || keys.some((key, keyIndex) => key !== required[keyIndex])) {
      throw new Error(`${label}:exact fields required:pathPrefix,owner,purpose,activationCondition,lifecycle`)
    }
    if (!isRepositoryRelativePath(entry.pathPrefix, { requireTrailingSlash: true }) || seenPrefixes.has(entry.pathPrefix)) {
      throw new Error(`${label}:pathPrefix must be a unique repository-relative directory prefix`)
    }
    if ([...seenPrefixes].some((prefix) => prefix.startsWith(entry.pathPrefix) || entry.pathPrefix.startsWith(prefix))) {
      throw new Error(`${label}:future-reserved prefixes must not overlap`)
    }
    seenPrefixes.add(entry.pathPrefix)
    const topLevel = entry.pathPrefix.split('/')[0]
    if (typeof profile.topLevelPurposes?.[topLevel] !== 'string') {
      throw new Error(`${label}:pathPrefix top-level home is undeclared:${topLevel}`)
    }
    if (entry.pathPrefix.split('/').filter(Boolean).length === 1
      && !/future[- ]reserved/i.test(profile.topLevelPurposes[topLevel])) {
      throw new Error(`${label}:whole-home exemption requires an explicitly future-reserved top-level purpose`)
    }
    if (!isRepositoryRelativePath(entry.owner) || !inventoryPaths.includes(entry.owner)) {
      throw new Error(`${label}:owner must be a present repository-relative canonical file:${String(entry.owner)}`)
    }
    if (entry.owner.startsWith(entry.pathPrefix)) throw new Error(`${label}:owner cannot be inside its own future-reserved prefix`)
    if (!concreteFutureText(entry.purpose)) throw new Error(`${label}:purpose is missing or non-concrete`)
    if (!concreteFutureText(entry.activationCondition) || !entry.activationCondition.includes(entry.owner)) {
      throw new Error(`${label}:activationCondition must be concrete and name its owner`)
    }
    const lifecycle = entry.lifecycle
    const lifecycleKeys = lifecycle && typeof lifecycle === 'object' && !Array.isArray(lifecycle)
      ? Object.keys(lifecycle).sort()
      : []
    if (lifecycleKeys.join('\0') !== ['date', 'mode', 'onLapse'].sort().join('\0')
      || !['review-by', 'expire-on'].includes(lifecycle.mode)
      || !/^\d{4}-\d{2}-\d{2}$/.test(lifecycle.date ?? '')
      || lifecycle.onLapse !== 'reclassify-or-remove') {
      throw new Error(`${label}:lifecycle requires mode(review-by|expire-on), ISO date, and reclassify-or-remove`)
    }
    const lifecycleAt = Date.parse(`${lifecycle.date}T00:00:00Z`)
    if (!Number.isFinite(lifecycleAt) || lifecycleAt <= now.getTime()) {
      throw new Error(`${label}:future-reserved lifecycle lapsed:${lifecycle.date}`)
    }
    if (!inventoryPaths.some((path) => path.startsWith(entry.pathPrefix))) {
      throw new Error(`${label}:declared future-reserved prefix has no repository content`)
    }
  }

  for (const [topLevel, purpose] of Object.entries(profile.topLevelPurposes ?? {})) {
    if (!/future[- ]reserved/i.test(purpose)) continue
    if (!profile.futureReservedEntries.some((entry) => entry.pathPrefix.split('/')[0] === topLevel)) {
      throw new Error(`${profileName}/${topLevel}:future-reserved purpose lacks the four-field declaration`)
    }
  }
  return profile.futureReservedEntries.map((entry) => entry.pathPrefix)
}

export function auditRepositoryHygiene({ root, profileName, policy, informationArchitecture = null, now = new Date() }) {
  if (policy?.schemaVersion !== 2
    || policy.authority !== 'packages/design-system/ds-canonical/references/repository-hygiene.md'
    || !Array.isArray(policy.transientExemptPrefixes)
    || !Array.isArray(policy.duplicateExcludedPrefixes)
    || !Array.isArray(policy.duplicateExcludedSegments)) {
    throw new Error('malformed repository-hygiene policy identity')
  }
  const declaredProfile = policy.profiles?.[profileName]
  if (!declaredProfile) throw new Error(`unknown profile:${profileName}`)
  // authority 的頂層用途只住分類檔 repositoryAreas(BL-315:不另一份);政策檔仍寫一份 = 兩個住處,直接紅
  const ia = profileName === 'authority' ? informationArchitecture : null
  if (ia && declaredProfile.topLevelPurposes) throw new Error('authority topLevelPurposes must live only in infra/governance/protected-root-classification.json repositoryAreas')
  const profile = ia ? { ...declaredProfile, topLevelPurposes: topLevelPurposesFromAreas(ia.areasDoc) } : declaredProfile
  // 夾具 repo(--root 底下沒有分類檔):頂層用途借本 repo 的 charter,R4–R8 的資訊架構規則不跑(main 會印出「略過」)
  const iaRules = Boolean(ia) && ia.rules !== false
  if (!profile.topLevelPurposes || !profile.declaredSymlinks || !Array.isArray(profile.duplicateExemptGroups)) {
    throw new Error(`malformed profile:${profileName}`)
  }

  const violations = []
  const paths = gitInventory(root)
  const present = []
  const topLevels = new Set()
  const symlinks = new Map()
  const duplicateCandidates = []

  for (const rel of paths) {
    let info
    try { info = lstatSync(join(root, rel)) }
    catch (error) {
      if (error?.code === 'ENOENT') continue // an intentional tracked deletion is absent from this worktree snapshot
      throw error
    }
    present.push(rel)
    topLevels.add(rel.split('/')[0])
    if (!startsWithAny(rel, policy.transientExemptPrefixes) && isTransientName(rel)) {
      violations.push({ rule: 'R1', path: rel, message: 'transient/editor/OS artifact is repository content' })
    }
    if (info.isSymbolicLink()) {
      symlinks.set(rel, readlinkSync(join(root, rel)))
      continue
    }
    if (info.isFile() && info.size > 0) duplicateCandidates.push(rel)
  }

  const futureReservedPrefixes = validateFutureReservedEntries({ profileName, profile, inventoryPaths: present, now })
  // 有分類檔時,重複檔掃描以分類判生成物(生成物本來就是正本的投影),不再用寬的路徑前綴整片略過(BL-315 (3))
  const duplicateScanPaths = duplicateCandidates.filter((rel) => (iaRules
    ? ia.classify(rel) !== 'generated-output' && !startsWithAny(rel, futureReservedPrefixes) && !rel.split('/').some((segment) => policy.duplicateExcludedSegments.includes(segment))
    : !excludedFromDuplicateScan(rel, policy, futureReservedPrefixes)))

  // 有資訊架構規則時,頂層未分類由 R5 指名(附 charter 該寫什麼),R2 不重複報同一條
  if (!iaRules) for (const topLevel of [...topLevels].sort()) {
    const purpose = profile.topLevelPurposes[topLevel]
    if (typeof purpose !== 'string' || !purpose.trim()) {
      violations.push({ rule: 'R2', path: topLevel, message: `top-level home has no declared purpose in profile ${profileName}` })
    }
  }

  const declaredSymlinks = new Map(Object.entries(profile.declaredSymlinks))
  for (const [path, target] of symlinks) {
    if (!declaredSymlinks.has(path)) {
      violations.push({ rule: 'R3', path, message: `undeclared repository symlink -> ${target}` })
    } else if (declaredSymlinks.get(path) !== target) {
      // The committed Git index is the authority. A declared retarget can be committed from a
      // session whose sandbox cannot rewrite the working-tree link, leaving only this checkout
      // stale; every fresh checkout materializes the committed link. Real drift — index absent
      // or disagreeing with the declaration — still fails closed, as does any non-git fixture.
      if (!indexHoldsDeclaredSymlink(root, path, declaredSymlinks.get(path))) {
        violations.push({ rule: 'R3', path, message: `symlink target drift:${target} (expected ${declaredSymlinks.get(path)})` })
      }
    }
  }
  for (const [path] of declaredSymlinks) {
    if (!present.includes(path)) {
      violations.push({ rule: 'R3', path, message: 'declared repository symlink is missing' })
    } else if (!symlinks.has(path)) {
      violations.push({ rule: 'R3', path, message: 'declared symlink exists but is not a symlink' })
    }
  }
  for (const [path, target] of symlinks) {
    if (!declaredSymlinks.has(path) || declaredSymlinks.get(path) !== target) continue
    const resolvedTarget = resolve(dirname(join(root, path)), target)
    try {
      // Follow the target chain: lstat alone would accept a target that is itself a broken symlink.
      statSync(resolvedTarget)
    } catch (error) {
      if (error?.code === 'ENOENT') {
        violations.push({ rule: 'R3', path, message: `declared symlink target is missing:${target}` })
      } else throw error
    }
  }

  const byHash = new Map()
  for (const rel of duplicateScanPaths) {
    const digest = createHash('sha256').update(readFileSync(join(root, rel))).digest('hex')
    const group = byHash.get(digest) ?? []
    group.push(rel)
    byHash.set(digest, group)
  }
  const exemptGroups = new Map(profile.duplicateExemptGroups.map((entry) => {
    if (!Array.isArray(entry.paths) || entry.paths.length < 2 || typeof entry.reason !== 'string' || !entry.reason.trim()) {
      throw new Error(`malformed duplicate exemption in profile:${profileName}`)
    }
    if (iaRules) {
      // 留下的重複群組每一組都要有複查日(BL-315:不做成沒有讀者的凍結名單);日期一到就紅
      const at = Date.parse(`${entry.reviewBy}T00:00:00Z`)
      if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.reviewBy ?? '') || !Number.isFinite(at)) violations.push({ rule: 'R8', path: entry.paths.join(' | '), message: 'declared duplicate group needs reviewBy(YYYY-MM-DD)' })
      else if (at <= now.getTime()) violations.push({ rule: 'R8', path: entry.paths.join(' | '), message: `declared duplicate group review lapsed ${entry.reviewBy}(${entry.reason})` })
    }
    return [normalizedPathSet(entry.paths), entry.reason]
  }))
  let duplicateGroups = 0
  let exemptDuplicateGroups = 0
  for (const group of [...byHash.values()].filter((entry) => entry.length > 1)) {
    duplicateGroups += 1
    const key = normalizedPathSet(group)
    if (exemptGroups.has(key)) {
      exemptDuplicateGroups += 1
      continue
    }
    violations.push({ rule: 'R4', path: group.join(' | '), message: 'undeclared exact-content duplicate group' })
  }
  const declaredKeys = new Set([...byHash.values()].filter((entry) => entry.length > 1).map(normalizedPathSet))
  if (iaRules) for (const entry of profile.duplicateExemptGroups) {
    if (!declaredKeys.has(normalizedPathSet(entry.paths))) violations.push({ rule: 'R4', path: entry.paths.join(' | '), message: 'declared duplicate group is no longer an exact duplicate group(從 duplicateExemptGroups 拿掉)' })
  }

  // R10(BL-412):本機家目錄絕對路徑。只在 profile 有 developerHomePaths 時跑(authority)
  let developerHomePaths = null
  if (profile.developerHomePaths) {
    const files = []
    for (const rel of present) {
      if (symlinks.has(rel)) continue
      const full = join(root, rel)
      if (!statSync(full).isFile()) continue
      const buffer = readFileSync(full)
      if (buffer.subarray(0, 8000).includes(0)) continue
      files.push({ rel, text: buffer.toString('utf8') })
    }
    const result = developerHomePathViolations({ files, config: profile.developerHomePaths, now, ledger: iaRules })
    violations.push(...result.violations)
    developerHomePaths = { scanned: files.length, hits: result.hits, pendingRemovals: result.pending }
  }

  let informationArchitectureSummary = null
  if (iaRules) {
    const untracked = gitUntracked(root)
    const result = auditInformationArchitecture({ root, present, areasDoc: ia.areasDoc, classify: ia.classify, untracked, now })
    violations.push(...result.violations)
    if (typeof ia.ignoreExpected === 'string') violations.push(...generatedOutputIgnoreViolations(root, ia.ignoreExpected))
    informationArchitectureSummary = { ...result.summary, duplicateGroups, declaredDuplicateGroups: exemptDuplicateGroups }
  }

  return Object.freeze({
    ok: violations.length === 0,
    profile: profileName,
    root,
    inventoryPaths: present.length,
    topLevelHomes: topLevels.size,
    symlinks: symlinks.size,
    duplicateCandidates: duplicateScanPaths.length,
    futureReservedPrefixes: futureReservedPrefixes.length,
    duplicateGroups,
    exemptDuplicateGroups,
    developerHomePaths,
    informationArchitecture: informationArchitectureSummary,
    violations,
  })
}

function formatIaSummary(summary) {
  if (!summary) return '資訊架構:略過(--root 底下沒有 infra/governance/protected-root-classification.json —— 夾具 repo;頂層用途借本 repo 的 charter)'
  return `資訊架構:charter ${summary.areas} 區、未分類 ${summary.unclassified};孤兒 ${summary.orphans}(已登記到期日 ${summary.orphansListed};charter / 慣例寫明用途而沒被引用的 ${summary.orphansCoveredByPurpose};生成物歸 build graph ${summary.generatedOwned});` +
    `混住 ${summary.mixed}(已登記 ${summary.mixedListed});擠成一層 ${summary.crowded};重複群組 ${summary.duplicateGroups}(已宣告 ${summary.declaredDuplicateGroups});工作樹未追蹤 ${summary.untracked};` +
    `過期 ${summary.expired}、${IA_DUE_SOON_DAYS} 天內到期 ${summary.dueSoon}${summary.nearestExpiry ? `,最近到期 ${summary.nearestExpiry}` : ''}`
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  let policy
  try { policy = JSON.parse(readFileSync(POLICY_PATH, 'utf8')) }
  catch (error) {
    console.error(`❌ repository-hygiene-invariant FAIL:cannot read policy:${error.message}`)
    return 1
  }

  if (args.printIgnore) {
    const own = await loadInformationArchitecture(args.root)
    if (!own) { console.error(`❌ repository-hygiene-invariant:${CLASSIFICATION_RELATIVE_PATH} is missing under ${args.root}`); return 1 }
    process.stdout.write(own.ignoreExpected)
    return 0
  }

  let result
  try {
    let informationArchitecture = null
    if (args.profile === 'authority') {
      informationArchitecture = await loadInformationArchitecture(args.root)
      if (!informationArchitecture) {
        const own = await loadInformationArchitecture(resolve(SCRIPT_DIR, '../../..'))
        if (!own) throw new Error(`${CLASSIFICATION_RELATIVE_PATH} is missing from the authority repository`)
        informationArchitecture = { ...own, rules: false }
      }
    }
    result = auditRepositoryHygiene({ root: args.root, profileName: args.profile, policy, informationArchitecture, now: args.now ?? new Date() })
  } catch (error) {
    console.error(`❌ repository-hygiene-invariant FAIL:${error.message}`)
    return 1
  }

  if (args.json) process.stdout.write(`${JSON.stringify(result, null, 2)}\n`)
  else {
    if (result.ok) {
      console.log(`✅ repository-hygiene-invariant PASS(profile=${result.profile};paths=${result.inventoryPaths};homes=${result.topLevelHomes};symlinks=${result.symlinks};future-reserved=${result.futureReservedPrefixes};duplicate-groups=${result.duplicateGroups},declared=${result.exemptDuplicateGroups})`)
    } else {
      console.error(`❌ repository-hygiene-invariant FAIL(${result.violations.length};profile=${result.profile}):`)
      for (const violation of result.violations) console.error(`   - ${violation.rule} ${violation.path}: ${violation.message}`)
    }
    // R10 掃了幾個檔要印出來:0 筆違規只有在「真的掃過」時才算數(M37:沒看到 ≠ 沒發生)
    if (result.developerHomePaths) console.log(`   本機家目錄路徑(R10):掃 ${result.developerHomePaths.scanned} 個文字檔,等合回點清的 ${result.developerHomePaths.hits} 處(pendingRemovals ${result.developerHomePaths.pendingRemovals} 筆)`)
    if (args.profile === 'authority') console.log(`   ${formatIaSummary(result.informationArchitecture)}`)
    const lists = result.informationArchitecture?.lists
    if (args.list && lists) {
      for (const [label, items] of [['孤兒', lists.orphans], ['混住', lists.mixed], ['工作樹未追蹤', lists.untracked], ['過期', lists.expired.map((item) => `${item.id} ${item.date}`)], ['快到期', lists.dueSoon.map((item) => `${item.id} ${item.date}`)]]) {
        console.log(`   ${label} ${items.length}:`)
        for (const item of items) console.log(`     · ${item}`)
      }
    }
  }
  return result.ok ? 0 : 1
}

// 只設結束碼、自然結束(2026-11-27,同 governance-check.mjs 結尾):--json 的違規清單沒有上限,
// stdout 是管線時寫完立刻 process.exit() 會截掉還沒送出的部分。main() 只等一次動態 import,不會掛住。
if (isDirectRun(import.meta.url)) main().then((code) => { process.exitCode = code })
