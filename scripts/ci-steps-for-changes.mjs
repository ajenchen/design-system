#!/usr/bin/env node
/**
 * 改到的檔 → CI 會跑哪些步驟(BL-052,2026-12-01;工具,不是閘:不判紅綠,只列出要跑的本機指令)。
 *
 * 為什麼:work-process.md「本機檢查」要各角色「只跑改到的檔在 CI 對應的檢查」,但「對應」一直由人憑直覺判 ——
 * 0.1.0-beta.158 一天內 PR CI 紅了五次都是本機沒跑到的步驟(gate-control-group / audit-gate-meta-test-coverage /
 * exemption-expiry / layout-body-edges ×2;量測與同任務對照見 governance/planning/2026-12-02-work-process-evidence-v9.md)。
 * 這支把「對應」換成機械讀法:讀 .github/workflows/ci.yml 每一步的指令,找出每一行指令實際執行的腳本
 *(npm run 別名照 package.json 展開)、腳本本身與它 import 到的本地模組、以及原始碼裡寫到的 repo 路徑與 glob 樣式(它掃的範圍),
 * 改到的檔落在其中任何一個 → 那一步列出來。
 *
 * 保守的地方(寧可多列,不漏列):
 *   - 指令找不到腳本(npx / bash / 迴圈裡的變數等)→ 那一步列在「無法精確對應」,一律要跑。
 *   - 改到 package-lock.json / .node-version → 視為全部步驟;package.json 只改 scripts → 只列用到改了的別名的步驟(其他欄位改了 = 全部);
 *     ci.yml 本身改了 → 列新的 / 改了的指令行(只搬步驟、拆格的不算;job 的執行環境改了 = 那個 job 的每一步;matrix 改了 = 帶 matrix 變數的那幾行)。
 *   - 會建 Storybook 的瀏覽器 job(必需瀏覽器的 lane,步驟有 build-storybook):改到 DS 原始碼 / storybook 設定 / 範本 app → 那個 job 的每一個閘步驟都列
 *     (瀏覽器閘掃的是建置出來的全部 story,原始碼路徑不一定寫在閘裡 —— 2026-12-01 包 L 改 DatePicker 讀屏名稱讓 layout-body-edges 紅就是這一型)。
 *   - 掃整個 repo 的閘(腳本自己呼叫 git ls-files 不帶路徑:repository-hygiene 的殘留檔 / 頂層資料夾 / 相同內容 / symlink、governance-build-graph
 *     的特權閉包、release-notes-coverage 的未追蹤檔、closed-git-foreign-owner)—— 原始碼沒寫掃描路徑,新增 / 改名 / 刪檔或任何內容都可能讓它紅
 *     → 改到任何檔都列(2026-12-02 規格核對:修前新增根目錄檔、頂層資料夾、內容相同的檔都列不出 repository-hygiene)。
 *   - 只能在 CI 機器上跑的行(sudo / apt-get / $RUNNER_TEMP / ${{ … }} / $GITHUB_*)標「只在 CI」,不進本機指令清單。
 *   - 準備步驟(裝依賴 / build:lib / build-storybook / 裝 Chromium)不列成「檢查」,但列在每個 job 的前置裡。
 *   - 參數寫法封閉:只收 --base=<ref> / --head=<ref> / --files=<a,b> / --json,其他寫法(例 --base fa16224c 空白分隔)直接報錯,不默默改用別的範圍。
 *
 * 用法:
 *   node scripts/ci-steps-for-changes.mjs                       改到的檔 = 與 origin/main 的分岔點到 HEAD + 工作樹未提交的
 *   node scripts/ci-steps-for-changes.mjs --base=<ref>          改用 <ref>...HEAD
 *   node scripts/ci-steps-for-changes.mjs --base=<a> --head=<b> 回放過去的一段(<a>...<b>,不算工作樹;量測用)
 *   node scripts/ci-steps-for-changes.mjs --files=a,b,c         直接給檔(repo 相對路徑)
 *   node scripts/ci-steps-for-changes.mjs --json                機器可讀(每一步的 job / 名稱 / 指令 / 為什麼列)
 * 印出來的「本機指令」照 CI 原文;帶 matrix 變數($SHARD 等)的行另外給一行不分片的跑法(本機一次跑完同一份判定)。
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, normalize, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(ROOT, 'package.json'))
const CI_WORKFLOW = '.github/workflows/ci.yml'

/** 準備步驟(不是檢查):裝依賴、建置、裝瀏覽器 */
const PREP = [/^npm run --silent setup:dependencies$/, /^npm run build:lib$/, /^npm run build-storybook$/, /^npx --no-install playwright install chromium$/]
/** 改到這些 = 全部步驟都可能受影響(依賴、執行環境、CI 本身) */
const GLOBAL = [/^package-lock\.json$/, /^\.node-version$/, /^scripts\/\.node-version$/]
/** 會建 Storybook 的 job:改到這些 = 那個 job 的每一個閘步驟 */
const STORYBOOK_INPUTS = [/^packages\/design-system\/src\//, /^packages\/storybook-config\//, /^apps\/template\/src\//, /^\.storybook\//]
/** 原始碼裡被當成「它掃的範圍」的路徑字面(repo 相對;頂層資料夾或其下的路徑,或根目錄的檔) */
const PATH_LITERAL = /['"`]((?:packages|scripts|infra|governance|apps|\.github|\.claude|\.agents|\.codex|generated|docs)(?:\/[^'"`\s$*{}()]*)?|[A-Za-z0-9_.-]+\.(?:md|json|ya?ml))['"`]/g
/**
 * 原始碼裡的 glob 樣式字面(BL-237,2026-12-05):`globSync('packages/design-system/src/**\/*.spec.md')` 這類 —— 上面的路徑字面
 * 遇到 `*` / `{` 就整個比不到(字元類排除了它們),於是改任何 *.spec.md 都列不出 add-reciprocal-pointers(test:reciprocal-pointers)。
 * 這裡收「頂層資料夾開頭、含萬用字元」的字面,改到的檔符合樣式(或在符合樣式的資料夾底下)就算它掃得到。
 * 判讀照 glob 的慣例:`*` / `?` 不跨資料夾、`**` 跨、`{a,b}` 擇一、`[...]` 字元類;點檔也算(寧可多列)。
 * 註解裡為了避開區塊註解結尾而寫成 `**\/` 的,反斜線拿掉再判。`${…}` 組出來的樣式不收(跟路徑字面一樣)。
 */
const GLOB_LITERAL = /['"`]((?:packages|scripts|infra|governance|apps|\.github|\.claude|\.agents|\.codex|generated|docs)\/[^'"`\s$()]*[*?{[][^'"`\s$()]*)['"`]/g

/** glob 樣式 → 錨定的 RegExp(比到資料夾 = 底下全部);寫法不完整(大括號 / 中括號沒收尾)→ 退回萬用字元前的固定前綴(寧可多列) */
export function globLiteralRegExp(glob) {
  const escape = (text) => text.replace(/[.+^$|()\\]/g, '\\$&')
  const convert = (text) => {
    let out = ''
    for (let i = 0; i < text.length; i += 1) {
      const c = text[i]
      if (c === '*') {
        if (text[i + 1] === '*') {
          if (text[i + 2] === '/') { out += '(?:.*/)?'; i += 2 } else { out += '.*'; i += 1 }
        } else out += '[^/]*'
      } else if (c === '?') {
        out += '[^/]'
      } else if (c === '{') {
        let depth = 0
        let end = -1
        for (let j = i; j < text.length; j += 1) {
          if (text[j] === '{') depth += 1
          else if (text[j] === '}' && (depth -= 1) === 0) { end = j; break }
        }
        if (end < 0) return null
        const parts = []
        let level = 0
        let start = i + 1
        for (let j = i + 1; j < end; j += 1) {
          if (text[j] === '{') level += 1
          else if (text[j] === '}') level -= 1
          else if (text[j] === ',' && level === 0) { parts.push(text.slice(start, j)); start = j + 1 }
        }
        parts.push(text.slice(start, end))
        const converted = parts.map(convert)
        if (converted.some((x) => x === null)) return null
        out += `(?:${converted.join('|')})`
        i = end
      } else if (c === '[') {
        const end = text.indexOf(']', i + 1)
        if (end < 0) return null
        out += `[${text.slice(i + 1, end).replace(/^!/, '^').replace(/\\/g, '\\\\')}]`
        i = end
      } else {
        out += escape(c)
      }
    }
    return out
  }
  const normalized = glob.replace(/\\\//g, '/')
  const source = convert(normalized)
  if (source !== null) {
    try { return new RegExp(`^${source}(?:/.*)?$`) } catch { /* 退回前綴 */ }
  }
  const prefix = normalized.slice(0, normalized.search(/[*?{[]/)).replace(/[^/]*$/, '')
  return new RegExp(`^${escape(prefix)}`)
}

const args = process.argv.slice(2)
const argValue = (name) => args.find((a) => a.startsWith(`${name}=`))?.slice(name.length + 1) ?? null
const JSON_OUT = args.includes('--json')
/** 參數寫法封閉(回錯誤訊息或 null):空白分隔、不認得的旗標、重複、空值都算錯 —— 寫錯時默默改用預設範圍 = 列出另一段改動的步驟 */
export function argProblems(list) {
  const seen = new Set()
  for (const a of list) {
    const m = /^--(base|head|files)=(.+)$/.exec(a)
    const key = m ? m[1] : a === '--json' ? 'json' : null
    if (!key) return `不認得的參數「${a}」(只收 --base=<ref> / --head=<ref> / --files=<a,b> / --json;值要用 = 接,不收空白分隔)`
    if (seen.has(key)) return `參數重複:--${key}`
    seen.add(key)
  }
  if (seen.has('files') && (seen.has('base') || seen.has('head'))) return '--files 不能跟 --base / --head 一起用'
  return null
}
/** 只能在 CI 機器上跑的行(本機沒有那個環境或權限):不進本機指令清單 */
export const CI_ONLY = /(^|[\s;&|(])sudo\s|\bapt-get\b|\$\{?RUNNER_TEMP\b|\$\{\{|\$\{?GITHUB_[A-Z_]+/
/**
 * 腳本自己呼叫 git ls-files 而且不帶路徑(只有旗標)= 掃整個 repo;
 * 路徑只有開頭就是萬用字元的(例 `'*.css'`)也算 —— git pathspec 的 `*` 會跨資料夾比對,等於整個 repo 的那一類檔(global-body-font-invariant.mjs)
 */
const wholeRepoArg = (x) => x.startsWith('-') || x.startsWith('*')
export function scansWholeRepo(text) {
  for (const m of text.matchAll(/['"`]ls-files['"`]((?:\s*,\s*['"`][^'"`]*['"`])*)\s*[\])]/g)) {
    const rest = [...m[1].matchAll(/['"`]([^'"`]*)['"`]/g)].map((x) => x[1])
    if (rest.every(wholeRepoArg)) return true
  }
  for (const m of text.matchAll(/\bgit ls-files((?:\s+(?:-[\w-]+|['"]?\*[^\s'"`]*['"]?))*)\s*(?:[`'")\n|;]|$)/g)) if (m) return true
  return false
}

const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })

export function changedFiles({ base = null, head = null, files = null } = {}) {
  if (files) return [...new Set(files.split(',').map((f) => f.trim()).filter(Boolean))].sort()
  const to = head ?? 'HEAD'
  const from = base ?? git('merge-base', to, 'origin/main').trim()
  const committed = git('diff', '--name-only', `${from}...${to}`).split('\n')
  // --head 指定別的 commit(回放過去的一段)時不算工作樹
  const dirty = head ? [] : git('status', '--porcelain', '--untracked-files=all').split('\n').map((l) => l.slice(3).replace(/^.* -> /, ''))
  return [...new Set([...committed, ...dirty].map((f) => f.trim()).filter(Boolean))].sort()
}

/** 某個版本的檔(ref = null → 工作樹);讀不到回 null */
function readAt(ref, path) {
  if (!ref) return existsSync(join(ROOT, path)) ? readFileSync(join(ROOT, path), 'utf8') : null
  try { return git('show', `${ref}:${path}`) } catch { return null }
}

/**
 * ci.yml / package.json 本身改了什麼(比 base 與 head 兩版):回 { changedLines:Set<job\0指令>, changedJobs:Set<job>, changedAliases:Set, pkgGlobal:bool }
 * ci.yml 逐行指令比:那個 job 舊版任何一步都沒有的指令行 = 新的 / 改了(只搬到別一步、拆格加 if 的不算);job 的執行環境(env / runs-on / container / services)
 * 改了 = 整個 job;matrix 改了 = 那個 job 裡帶 matrix 變數的指令行($SHARD / ${{ matrix.* }} / 步驟 env 引 matrix 的)。
 */
export function selfChanges(files, { from, to, yaml }) {
  const out = { changedLines: new Set(), changedJobs: new Set(), changedAliases: new Set(), pkgGlobal: false }
  if (files.includes(CI_WORKFLOW)) {
    const parse = (s) => { try { return s ? yaml.parse(s) : null } catch { return null } }
    const a = parse(readAt(from, CI_WORKFLOW))?.jobs ?? {}, b = parse(readAt(to, CI_WORKFLOW))?.jobs ?? {}
    const linesOf = (job) => (job?.steps ?? []).flatMap((s) => (typeof s.run === 'string' ? s.run.split('\n') : []).map((l) => l.trim()).filter((l) => l && !l.startsWith('#')))
    const envOf = (job) => JSON.stringify([job?.env, job?.['runs-on'], job?.container, job?.services])
    for (const [key, job] of Object.entries(b)) {
      const old = a[key]
      if (!old || envOf(job) !== envOf(old)) { out.changedJobs.add(key); continue }
      const before = new Set(linesOf(old))
      const matrixChanged = JSON.stringify(job.strategy ?? null) !== JSON.stringify(old.strategy ?? null)
      for (const s of job.steps ?? []) {
        const stepUsesMatrix = /\$\{\{\s*matrix\./.test(JSON.stringify(s.env ?? {}))
        for (const line of (typeof s.run === 'string' ? s.run.split('\n') : []).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))) {
          if (!before.has(line) || (matrixChanged && (stepUsesMatrix || /\$\{\{\s*matrix\.|\$SHARD|\$\{SHARD\}/.test(line)))) out.changedLines.add(`${key}\u0000${line}`)
        }
      }
    }
  }
  if (files.includes('package.json')) {
    const parse = (s) => { try { return s ? JSON.parse(s) : {} } catch { return {} } }
    const a = parse(readAt(from, 'package.json')), b = parse(readAt(to, 'package.json'))
    const { scripts: sa = {}, ...ra } = a, { scripts: sb = {}, ...rb } = b
    if (JSON.stringify(ra) !== JSON.stringify(rb)) out.pkgGlobal = true
    for (const k of new Set([...Object.keys(sa), ...Object.keys(sb)])) if (sa[k] !== sb[k]) out.changedAliases.add(k)
  }
  return out
}

// ── 指令 → 腳本 ────────────────────────────────────────────────────────────
let pkgScripts = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).scripts ?? {}

/** 一行指令執行到的腳本檔(npm run 別名遞迴展開);回 { files, unresolved } */
export function scriptsOfCommand(line, depth = 0, scripts = pkgScripts) {
  const files = new Set()
  const aliases = new Set()
  let unresolved = false
  for (const m of line.matchAll(/\bnpm(?:\s+--?[\w-]+)*\s+run\s+(?:--silent\s+)?([\w:.-]+)/g)) {
    aliases.add(m[1])
    const body = scripts[m[1]]
    if (body === undefined || depth > 6) { unresolved = true; continue }
    const sub = scriptsOfCommand(body, depth + 1, scripts)
    sub.files.forEach((f) => files.add(f))
    sub.aliases.forEach((a) => aliases.add(a))
    if (sub.unresolved) unresolved = true
  }
  for (const m of line.matchAll(/\bnode\s+(?:--[\w-]+(?:=\S+)?\s+)*(?:--\s+)?((?:\.\/)?[\w./-]+\.(?:mjs|cjs|js))\b/g)) files.add(normalize(m[1]).replace(/^\.\//, ''))
  for (const m of line.matchAll(/\bbash\s+((?:\.\/)?[\w./-]+\.sh)\b/g)) files.add(normalize(m[1]).replace(/^\.\//, ''))
  // 別的執行器(npx / sh / 迴圈變數)找不到腳本 → 保守
  if (!files.size && !/\bnpm\s+run\b/.test(line)) unresolved = true
  return { files: [...files], aliases: [...aliases], unresolved }
}

/** 腳本的本地 import 閉包(相對路徑的 import / import() / require),含自己 */
const closureCache = new Map()
export function importClosure(file, seen = new Set()) {
  if (seen.has(file)) return seen
  const abs = join(ROOT, file)
  if (!existsSync(abs) || !statSync(abs).isFile()) return seen
  seen.add(file)
  if (!/\.(?:mjs|cjs|js)$/.test(file)) return seen
  const text = readFileSync(abs, 'utf8')
  for (const m of text.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g)) {
    const target = relative(ROOT, resolve(dirname(abs), m[1]))
    importClosure(target, seen)
  }
  return seen
}

/** 一組腳本的「它會讀到的範圍」:閉包裡每個檔 + 原始碼寫到的 repo 路徑字面 */
export function footprint(files) {
  const key = [...files].sort().join('\n')
  if (closureCache.has(key)) return closureCache.get(key)
  const closure = new Set()
  for (const f of files) importClosure(f, closure)
  const paths = new Set()
  const globs = new Map()
  for (const f of closure) {
    if (!/\.(?:mjs|cjs|js|sh)$/.test(f)) continue
    const text = readFileSync(join(ROOT, f), 'utf8')
    for (const m of text.matchAll(PATH_LITERAL)) paths.add(m[1].replace(/\/+$/, ''))
    for (const m of text.matchAll(GLOB_LITERAL)) {
      const glob = m[1].replace(/\\\//g, '/')
      if (!globs.has(glob)) globs.set(glob, globLiteralRegExp(glob))
    }
  }
  const out = { closure: [...closure], paths: [...paths], globs: [...globs].map(([glob, re]) => ({ glob, re })) }
  closureCache.set(key, out)
  return out
}

const wholeRepoCache = new Map()
function wholeRepoScripts(files) {
  return [...files].filter((f) => {
    if (!wholeRepoCache.has(f)) wholeRepoCache.set(f, /\.(?:mjs|cjs|js)$/.test(f) && existsSync(join(ROOT, f)) && scansWholeRepo(readFileSync(join(ROOT, f), 'utf8')))
    return wholeRepoCache.get(f)
  })
}
/** 改到的檔落在 footprint 裡嗎:回理由(腳本本身 / 路徑字面 / glob 樣式),沒落在裡面回 null */
export const footprintHit = (file, fp) => {
  if (fp.closure.includes(file)) return `腳本本身或它 import 的 ${file}`
  for (const p of fp.paths) if (file === p || file.startsWith(`${p}/`)) return `原始碼寫到的路徑 ${p}`
  for (const { glob, re } of fp.globs ?? []) if (re.test(file)) return `原始碼寫到的樣式 ${glob}`
  return null
}

// ── ci.yml → 步驟 ──────────────────────────────────────────────────────────
export function ciSteps(doc) {
  const steps = []
  for (const [jobKey, job] of Object.entries(doc?.jobs ?? {})) {
    const matrix = job?.strategy?.matrix ?? null
    const jobSteps = job?.steps ?? []
    // 瀏覽器閘 job(必需瀏覽器的 lane)且自己建 Storybook:閘掃的是建置出來的全部 story。Verify static 也建 Storybook 但只驗清單,不算
    const buildsStorybook = job?.env?.GOVERNANCE_BROWSER_REQUIRED === '1' && jobSteps.some((s) => /\bnpm run build-storybook\b/.test(s.run ?? ''))
    for (const step of jobSteps) {
      if (typeof step.run !== 'string') continue
      const lines = step.run.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
      if (lines.length && lines.every((l) => PREP.some((re) => re.test(l)))) continue
      const commands = lines.filter((l) => !PREP.some((re) => re.test(l)))
      steps.push({ job: jobKey, jobName: job.name ?? jobKey, matrix, if: step.if ?? null, step: step.name ?? '(沒有名字)', commands, buildsStorybook, env: step.env ?? null })
    }
  }
  return steps
}

export function plan(files, steps, self = { changedLines: new Set(), changedJobs: new Set(), changedAliases: new Set(), pkgGlobal: false }) {
  const global = files.filter((f) => GLOBAL.some((re) => re.test(f)))
  if (self.pkgGlobal) global.push('package.json(scripts 以外的欄位)')
  const sbInputs = files.filter((f) => STORYBOOK_INPUTS.some((re) => re.test(f)))
  const SHELL = (line) => /^(for|do|done|if|then|fi|else|while|case|esac|export|set|echo|test|\[|\]|\{|\})\b/.test(line) || /^[A-Z_][A-Z0-9_]*=/.test(line)
  const picked = []
  for (const s of steps) {
    // 整步都要跑的理由(這一步 / 這個 job 在 ci.yml 裡改了、共用設定、建 Storybook 的 job 遇到原始碼改動、步驟裡有 shell 迴圈)
    const whole = new Set()
    if (self.changedJobs.has(s.job)) whole.add('ci.yml 裡這個 job 的執行環境改了(env / runs-on / container / services)')
    if (global.length) whole.add(`共用設定改了(${global.join(', ')})`)
    if (s.buildsStorybook && sbInputs.length) whole.add(`這個 job 建 Storybook、瀏覽器閘掃建置出來的 story;改到 ${sbInputs.length} 個原始碼 / 設定檔(例 ${sbInputs[0]})`)
    // 逐行對:每一行指令自己的腳本 / 別名 / 範圍;只列對得上的那幾行(shell 迴圈那幾步對上任一行就整步列)
    const lines = []
    const scriptFiles = new Set()
    const hasShell = s.commands.some(SHELL)
    for (const line of s.commands) {
      if (SHELL(line)) continue
      const r = scriptsOfCommand(line)
      r.files.forEach((f) => scriptFiles.add(f))
      const why = new Set()
      if (self.changedLines.has(`${s.job}\u0000${line}`)) why.add('ci.yml 裡這一行指令是新的 / 改了(或它用的 matrix 改了)')
      const touchedAliases = r.aliases.filter((a) => self.changedAliases.has(a))
      if (touchedAliases.length) why.add(`package.json 的別名改了:${touchedAliases.join(', ')}`)
      const fp = footprint(new Set(r.files))
      for (const f of files) { const w = footprintHit(f, fp); if (w) why.add(w) }
      const whole = wholeRepoScripts(r.files)
      if (whole.length && files.length) why.add(`掃整個 repo(${whole.join(', ')} 呼叫 git ls-files 不帶路徑):任何新增 / 改名 / 刪除 / 內容改動都可能影響`)
      if (r.unresolved && !r.files.length) why.add('這一行找不到腳本(npx / sh / 變數),無法精確對應 —— 保守列出')
      if (why.size) lines.push({ line, why: [...why] })
    }
    if (!whole.size && !lines.length) continue
    const commands = whole.size || hasShell ? s.commands : lines.map((l) => l.line)
    const reasons = [...whole, ...new Set(lines.flatMap((l) => l.why))]
    picked.push({ ...s, commands, allCommands: s.commands, scripts: [...scriptFiles], reasons })
  }
  return { files, global, picked }
}

/** CI 原文指令 → 本機跑法:matrix 變數那一段拿掉(本機不分片,一次跑完同一份判定) */
export function localCommand(line) {
  return line.replace(/\s+--shard="?\$\{?SHARD\}?"?/g, '').replace(/\s+--shard=\$\{\{[^}]*\}\}/g, '')
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const bad = argProblems(args)
  if (bad) { console.error(`✗ ci-steps-for-changes:${bad}`); process.exit(2) }
  const yaml = require('yaml')
  const head = argValue('--head')
  // 回放(--head):用那個 commit 的 ci.yml 與 package.json 別名;腳本內容(import 閉包 / 路徑字面)讀工作樹 —— 近似,量測檔寫明
  const doc = yaml.parse(readAt(head, CI_WORKFLOW))
  if (head) pkgScripts = JSON.parse(readAt(head, 'package.json')).scripts ?? {}
  const files = changedFiles({ base: argValue('--base'), head, files: argValue('--files') })
  const from = argValue('--files') ? null : (argValue('--base') ?? git('merge-base', head ?? 'HEAD', 'origin/main').trim())
  const self = from ? selfChanges(files, { from, to: head, yaml }) : { changedLines: new Set(), changedJobs: new Set(), changedAliases: new Set(), pkgGlobal: files.includes('package.json') }
  const result = plan(files, ciSteps(doc), self)
  if (JSON_OUT) {
    // 不用 process.exit:stdout 是管線時大輸出會在 exit 前來不及寫完(2026-12-02 實測截斷)
    process.stdout.write(`${JSON.stringify({ files: result.files, global: result.global, steps: result.picked.map(({ job, jobName, matrix, if: cond, step, commands, allCommands, scripts, reasons }) => ({ job, jobName, matrix, if: cond, step, commands, ciOnly: commands.filter((c) => CI_ONLY.test(c)), stepCommandCount: allCommands.length, scripts, reasons })) }, null, 1)}\n`)
  } else {
  console.log(`改到的檔 ${files.length} 個;CI(${CI_WORKFLOW})會跑、而且跟這些檔有關的步驟 ${result.picked.length} 步:`)
  if (!files.length) console.log('  (沒有改到的檔 —— 確認 --base / --files;0 步不代表 CI 不會跑任何東西)')
  let lastJob = null
  const locals = []
  for (const s of result.picked) {
    if (s.job !== lastJob) { console.log(`\n■ ${s.jobName}${s.matrix ? `(matrix ${JSON.stringify(s.matrix)})` : ''}`); lastJob = s.job }
    console.log(`  ▸ ${s.step}${s.if ? `  [if: ${s.if}]` : ''}`)
    for (const r of s.reasons) console.log(`      為什麼:${r}`)
    for (const c of s.commands) {
      const ci = CI_ONLY.test(c)
      console.log(`      $ ${c}${ci ? '  〔只在 CI〕' : ''}`)
      const l = localCommand(c)
      if (!ci && !/^(for|do|done|if|then|fi|else|export)\b/.test(l)) locals.push(l)
    }
  }
  const uniq = [...new Set(locals)]
  if (uniq.length) {
    console.log(`\n本機指令(去重;帶 matrix 變數的已改成不分片,「只在 CI」的行不列;shell 迴圈那幾步照上面原文整段跑):`)
    for (const l of uniq) console.log(`  ${l}`)
  }
  }
}
