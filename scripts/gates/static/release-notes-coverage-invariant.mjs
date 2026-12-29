#!/usr/bin/env node
/**
 * @takes-over packages/design-system/ds-canonical/references/props-naming.md#相容政策 「**每條寫什麼**:`added` / `updated` 寫 `id`(`<版本>/<英數>`)、`target`(消費端寫得出來的名字)、`note`(一到三句:消費端看得到什麼)、`spec`(出貨檔「段名」)、`paths`(涵蓋的 repo 檔,或以 `/` 結尾的資料夾;不用萬用字元,資料夾至少三層、在 `packages/<套件>/src/` 底下要指到 `src/<類別>/<名字>/`);`added` 另可列 `exports`(涵蓋的新出口)。破壞性變更條目也可以帶 `paths`,已寫在那裡的改動不必再寫一條。」
 * @implements packages/design-system/ds-canonical/references/props-naming.md#相容政策 「**每條寫什麼**:`added` / `updated` 寫 `id`(`<版本>/<英數>`)、`target`」
 * @implements packages/design-system/ds-canonical/references/props-naming.md#相容政策 「`note`(一到三句」
 * @implements packages/design-system/ds-canonical/references/props-naming.md#相容政策 「`spec`(出貨檔「段名」)、`paths`(涵蓋的 repo 檔,或以 `/` 結尾的資料夾;不用萬用字元,資料夾至少三層、在 `packages/<套件>/src/` 底下要指到 `src/<類別>/<名字>/`);`added` 另可列 `exports`(涵蓋的新出口)。破壞性變更條目也可以帶 `paths`,已寫在那裡的改動不必再寫一條。」
 * @implements packages/design-system/ds-canonical/references/props-naming.md#相容政策 「**一個改動登記成下面其中一類**,寫進變更帳本「下一版」那一節(與破壞性變更同一節)」
 * @gate-contract
 *   保證: 跟「上一個發布 tag」比,下面兩種改動在變更帳本 `packages/design-system/ds-changes.json`「下一版」那一節都有對應登記 ——
 *         發版說明(scripts/tools/release-github-release.mjs 依序產生「新增 / 行為與畫面變更 / 破壞性變更」三段)才不會漏寫:
 *         (1) 改到「預覽看得見」的檔:集合 = scripts/tools/release-orchestrator.mjs 的 PRODUCT_VISIBLE(發版同意綁的同一份,不另立清單);
 *             tag 與工作樹之間新增 / 修改 / 刪除的檔(含還沒 git add 的新檔)。每個檔都要被這一節某一條的 paths 涵蓋:
 *             added(新增)/ updated(行為與畫面變更)/ changes(破壞性變更,帶 paths 時)/ noVisibleChange(無使用者可見變化,一定附 reason)。
 *         (2) 新增的公開出口:scripts/lib/public-surface.mjs 量的同一套 exports(子路徑 + 每個子路徑的出口名;measureExports + exportAdditions)。
 *             每個新子路徑 / 新出口名(或既有名字多了能 import 它的子路徑)都要被涵蓋:added 的 target / exports、noVisibleChange 的 exports、
 *             changes 的 target / to(改名的新名字);新出口若來自一個已被涵蓋的新子路徑,算一起涵蓋。
 *         (3) 拿掉、併掉或改名的 Storybook 範例(`packages/design-system/src/` 底下每個 `*.stories.tsx` 的 export):舊名寫進範例舊名對照
 *             `packages/design-system/ds-story-moves.json` 這一版那一節,指到現在看哪一則。產品的 @story-baseline 標記與 GitHub Release 說明都讀它。
 *         另外,這一版產生的說明放得進 GitHub Release(ledger.mjs releaseNotesLengthProblem;超過要到 npm 發布之後才失敗)。
 *         登記規則(哪些改動算哪一類、誰在什麼時候登記 = 改動的作者在同一個 commit 寫):
 *         packages/design-system/ds-canonical/references/props-naming.md「相容政策」。
 *   紅: 漏登記(預覽看得見的檔 / 新增出口 / 新子路徑沒有任何一條涵蓋,印出可貼上的骨架)/ 寫了卻沒改(某條的 paths 對不到任何跟 tag 不同的檔、
 *       added / noVisibleChange 的 exports 列了不是新增的名字)/ added、updated 的 spec 不是工作樹的出貨檔或檔裡沒有那個段名 /
 *       帳本形狀錯(ledger.mjs ledgerShapeProblems:paths 太寬或用萬用字元、noVisibleChange 沒有 reason、note 不是一到三句、id 重複 …)/
 *       帳本任何一個物件裡同一個鍵出現兩次以上(duplicateKeyProblems,讀原始文字:JSON.parse 只留最後一個,前面那段的條目靜默消失,
 *       上面那支讀解析後物件的形狀檢查看不到;指名物件位置、鍵與每次出現的行號)/
 *       拿掉或改名的範例沒寫進對照、對照的新名現在不存在、舊名現在又有這一則、舊名上一版沒有 /
 *       說明縮到底仍超過長度上限 /
 *       這一節依 renderer 產生的說明過不了發版端的讀回驗收(三個段名依序都在、每個條目 id 都在)→ 指名並 exit 1。
 *   綠: 上面全部 0 筆。純靜態:git diff / ls-files 讀檔名 + git archive 上一個 tag + TypeScript checker 讀出口名,沒有時序、取樣或網路。
 *   儀器失效(exit 2,印 INSTRUMENT-FAIL): 找不到上一個發布 tag(CI 要 fetch-depth: 0 帶 tag)、git diff / ls-files 失敗、
 *       PRODUCT_VISIBLE 讀不到或是空的、任一邊量到 0 個出口、帳本讀不到或不是合法 JSON —— 不讀成通過。
 *   對照組(--selftest): 合成資料逐條各紅一面、登記齊全必綠;renderer 三段依序、少一段 / 換順序 / 少一個 id 只指名那一處;
 *       重複鍵:合成文字(巢狀物件 / 陣列裡的物件各重複一次 → 只指名那兩處與行號;兄弟物件同名鍵、字串值裡的「"鍵":」不算)、
 *       真實帳本照原樣 0 筆、在最後一節的 changes 前注入一個 "changes": [] → 只指名那一節的 changes 與兩個行號
 *       (而且注入後 JSON.parse 的結果與原樣逐位元相同 = 讀解析後物件的檢查看不到);
 *       真實資料:v0.1.0-beta.148 → v0.1.0-beta.149 改到的預覽看得見的檔照新規則全部紅(beta.149 只有破壞性變更段的根因),
 *       每個檔各給一條精確豁免後全綠、拿掉其中一條只指名那一個檔;同一段新增的出口(isLinkInputValueLinkable、SurfaceEyebrow、
 *       ./ds-changes.json 等)沒登記必紅、登記後綠。
 *
 * 用法:
 *   node scripts/gates/static/release-notes-coverage-invariant.mjs              上一個發布 tag → 工作樹,對帳本「下一版」那一節
 *   node scripts/gates/static/release-notes-coverage-invariant.mjs --selftest
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PRODUCT_VISIBLE } from '../../tools/release-orchestrator.mjs'
import { exportAdditions, measureExports, SurfaceInstrumentError } from '../../lib/public-surface.mjs'
import { archiveTree, lastReleaseTag, resolveCurrentVersion, specProblem } from './public-surface-invariant.mjs'
import {
  LEDGER_NOTE_KINDS, LEDGER_REPO_PATH, LedgerError, ledgerShapeProblems, pathCovers, releaseNotesLengthProblem, releaseNotesMissingFromText, renderReleaseNotes,
  RELEASE_NOTES_MAX_CHARS, STORY_MOVES_REPO_PATH,
} from '../../../packages/design-system/tools/changes/ledger.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const PKG = 'packages/design-system'
const INSTRUMENT_FAIL = 'INSTRUMENT-FAIL'

export const isProductVisible = (path, patterns = PRODUCT_VISIBLE) => patterns.some((re) => re.test(path))

/** 一節裡會涵蓋東西的每一條:{ label, paths, names } —— names = 它涵蓋的出口名 / 子路徑 */
function coverers(section) {
  const rows = []
  for (const e of section.changes ?? []) rows.push({ label: e.id, kind: 'changes', paths: e.paths ?? [], names: [e.target, e.to].filter(Boolean) })
  for (const kind of Object.keys(LEDGER_NOTE_KINDS)) {
    for (const e of section[kind] ?? []) rows.push({ label: e.id, kind, paths: e.paths ?? [], names: kind === 'added' ? [e.target, ...(e.exports ?? [])] : [] })
  }
  ;(section.noVisibleChange ?? []).forEach((e, i) => rows.push({ label: `noVisibleChange[${i}]`, kind: 'noVisibleChange', paths: e.paths ?? [], names: e.exports ?? [] }))
  return rows
}

/**
 * 純函式:一節的登記 ↔ 這一版的改動。
 * changedFiles = 跟 tag 不同的全部檔(repo 相對路徑);additions = exportAdditions();pkgDir = 工作樹的 packages/design-system(查 spec;null = 不查)。
 */
export function coverageProblems({ section = {}, version, changedFiles, additions, pkgDir = null, patterns = PRODUCT_VISIBLE }) {
  const problems = []
  const at = `${LEDGER_REPO_PATH} releases["${version}"]`
  const rows = coverers(section ?? {})
  const changed = [...new Set(changedFiles)].sort()
  const product = changed.filter((f) => isProductVisible(f, patterns))
  for (const f of product) {
    if (!rows.some((r) => r.paths.some((p) => pathCovers(p, f)))) problems.push(`漏登記(預覽看得見的檔):${f} —— ${at} 沒有任何一條的 paths 涵蓋它`)
  }
  const newSubpaths = new Set(additions.filter((a) => a.surface === 'subpath').map((a) => a.target))
  const covered = (name) => rows.some((r) => r.names.includes(name))
  for (const a of additions) {
    if (a.surface === 'subpath') {
      if (!covered(a.target)) problems.push(`漏登記(新子路徑):${a.target}(${a.detail})—— ${at} 的 added 寫一條 target = "${a.target}",或在 noVisibleChange 的 exports 列它並寫理由`)
      continue
    }
    const viaSubpath = (a.subpaths ?? []).some((sp) => newSubpaths.has(sp) && covered(sp))
    if (!covered(a.target) && !viaSubpath) problems.push(`漏登記(新增出口):${a.target}(${a.detail})—— ${at} 的 added 寫一條 target = "${a.target}"(或列進某條 added 的 exports),或在 noVisibleChange 的 exports 列它並寫理由`)
  }
  for (const r of rows) {
    for (const p of r.paths) {
      if (!changed.some((f) => pathCovers(p, f))) problems.push(`寫了卻沒改:${at} ${r.label} 的 paths「${p}」對不到任何跟上一個發布 tag 不同的檔 —— 路徑寫錯、或那個改動已經還原(拿掉這一項)`)
    }
  }
  const added = new Set(additions.map((a) => a.target))
  for (const e of section?.added ?? []) for (const x of e.exports ?? []) if (!added.has(x)) problems.push(`寫了卻沒加:${at} ${e.id} 的 exports「${x}」不是這一版新增的出口 / 子路徑`)
  ;(section?.noVisibleChange ?? []).forEach((e, i) => {
    for (const x of e.exports ?? []) if (!added.has(x)) problems.push(`寫了卻沒加:${at} noVisibleChange[${i}] 的 exports「${x}」不是這一版新增的出口 / 子路徑`)
  })
  if (pkgDir) {
    for (const kind of Object.keys(LEDGER_NOTE_KINDS)) {
      for (const e of section?.[kind] ?? []) {
        if (typeof e?.spec !== 'string') continue
        const p = specProblem(e.spec, pkgDir)
        if (p) problems.push(`${at} ${e.id}:${p}`)
      }
    }
  }
  return problems
}

/**
 * 純函式:JSON 文字裡,同一個物件出現兩次以上的鍵 → [{ path, key, lines }](依第一次出現的行排序)。
 * path = 那個物件的位置(例 releases["0.1.0-beta.151"]),lines = 每次出現的行號(1 起算)。
 * 起因(2026-11-25,TRACKER R51):合回時兩側條目拼接,0.1.0-beta.151 出現兩個 noVisibleChange 鍵,JSON.parse 只留後一個,
 * 前一個的 5 筆豁免靜默消失 —— 解析後的物件已經沒有痕跡,所以只能讀原始文字。
 * 只看結構:字串裡的引號、跳脫與冒號不算鍵;不驗 JSON 合法性(那由之後的 JSON.parse 判)。
 */
export function duplicateJsonKeys(text) {
  const found = []
  const stack = []
  let line = 1
  const childPath = () => {
    const top = stack[stack.length - 1]
    if (!top) return ''
    if (top.kind === 'array') return `${top.path}[${top.index}]`
    return /^[A-Za-z_$][\w$]*$/.test(top.lastKey) ? `${top.path}${top.path ? '.' : ''}${top.lastKey}` : `${top.path}[${JSON.stringify(top.lastKey)}]`
  }
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === '\n') { line++; continue }
    if (c === '"') {
      const startLine = line
      let j = i + 1
      let raw = ''
      for (; j < text.length && text[j] !== '"'; j++) {
        if (text[j] === '\\') { raw += text[j] + (text[j + 1] ?? ''); j++; continue }
        if (text[j] === '\n') line++
        raw += text[j]
      }
      const top = stack[stack.length - 1]
      if (top?.kind === 'object' && top.expectKey) {
        let key = raw
        try { key = JSON.parse(`"${raw}"`) } catch { /* 不合法的跳脫:照原字比對,合法性交給 JSON.parse */ }
        if (top.keys.has(key)) top.keys.get(key).push(startLine)
        else top.keys.set(key, [startLine])
        top.lastKey = key
        top.expectKey = false
      }
      i = j
      continue
    }
    if (c === '{' || c === '[') {
      const path = childPath()
      stack.push(c === '{' ? { kind: 'object', path, keys: new Map(), expectKey: true, lastKey: '' } : { kind: 'array', path, index: 0 })
      continue
    }
    if (c === '}' || c === ']') {
      const frame = stack.pop()
      if (frame?.kind === 'object') for (const [key, lines] of frame.keys) if (lines.length > 1) found.push({ path: frame.path, key, lines })
      continue
    }
    if (c === ',') {
      const top = stack[stack.length - 1]
      if (top?.kind === 'object') top.expectKey = true
      else if (top?.kind === 'array') top.index++
    }
  }
  return found.sort((a, b) => a.lines[0] - b.lines[0])
}

/** 帳本原始文字的重複鍵 → 問題字串(指名物件位置、鍵、每次出現的行號) */
export function duplicateKeyProblems(text, label = LEDGER_REPO_PATH) {
  return duplicateJsonKeys(text).map(({ path, key, lines }) =>
    `重複鍵:${label} ${path || '(最外層)'} 的「${key}」出現 ${lines.length} 次(第 ${lines.join('、')} 行)—— JSON.parse 只留最後一個,前面那段的內容會靜默消失;把它們併成一個鍵`)
}

/** 這一節照 renderer 產生的說明,過得了發版端同一支讀回驗收(三段依序、每個 id 都在)嗎 */
export function renderedNotesProblems(ledger, version, storyMoves = null) {
  const text = renderReleaseNotes(ledger, version, { storyMoves })
  const tooLong = releaseNotesLengthProblem(text)
  const missing = releaseNotesMissingFromText(ledger, version, text, { storyMoves })
  return [...(tooLong ? [tooLong] : []), ...(missing.length ? [`renderer 產生的說明過不了讀回驗收,缺:${missing.join('、')}(packages/design-system/tools/changes/ledger.mjs renderReleaseNotes ↔ releaseNotesMissingFromText)`] : [])]
}

// ── 範例舊名對照 ──────────────────────────────────────────────────────
const STORY_FILE = /\.stories\.tsx?$/
const STORY_REF = /^[\w./-]+\.stories\.tsx?#[A-Za-z_$][\w$]*$/
/** 一棵樹(repo 根)裡全部範例:`<src/ 底下的路徑>#<export 名>`。認 export 的寫法與 hooks/lib/_story_baseline_target.sh 相同 */
export function storyExports(root) {
  const src = join(root, PKG, 'src')
  const found = new Set()
  for (const file of readdirSync(src, { recursive: true, encoding: 'utf8' })) {
    if (!STORY_FILE.test(file)) continue
    const rel = file.split('\\').join('/')
    for (const name of storyExportNames(readFileSync(join(src, file), 'utf8'))) found.add(`${rel}#${name}`)
  }
  return found
}
export function storyExportNames(text) {
  const names = [...text.matchAll(/^export\s+(?:const|function|let)\s+([A-Za-z_]\w*)/gm)].map((m) => m[1])
  for (const [, block] of text.matchAll(/^export\s*\{([^}]*)\}/gm)) {
    for (const part of block.split(',')) if (part.trim()) names.push(part.split(' as ').at(-1).trim())
  }
  return names
}

/** 純函式:上一版與現在的範例(Set)↔ 對照表。改名、併掉、拿掉都一樣:舊名要在這一版那一節,指到現在有的範例 */
export function storyMoveProblems({ before, after, doc, version }) {
  const releases = doc?.releases
  if (!releases || typeof releases !== 'object' || Array.isArray(releases)) return [`${STORY_MOVES_REPO_PATH}:沒有 releases`]
  const problems = []
  const now = releases[version] ?? {}
  for (const old of [...before].filter((name) => !after.has(name)).sort()) {
    if (!Object.hasOwn(now, old)) problems.push(`漏登記(拿掉或改名的範例):${old} —— ${STORY_MOVES_REPO_PATH} releases["${version}"] 要寫 "${old}": "<現在看哪一則>",產品指到舊名的標記才不會被擋`)
  }
  for (const [release, moves] of Object.entries(releases)) {
    for (const [old, to] of Object.entries(moves ?? {})) {
      const at = `${STORY_MOVES_REPO_PATH} releases["${release}"] ${old}`
      if (!STORY_REF.test(old) || typeof to !== 'string' || !STORY_REF.test(to)) problems.push(`${at}:兩邊都要寫 <src/ 底下的路徑>.stories.tsx#<export 名>`)
      else if (after.has(old)) problems.push(`${at}:現在又有這一則範例 —— 拿掉這一筆`)
      else if (!after.has(to)) problems.push(`${at}:指到的 ${to} 現在不存在 —— 改指現在看的那一則`)
      else if (release === version && !before.has(old)) problems.push(`${at}:上一個發布版沒有這一則範例,不用登記`)
    }
  }
  return problems
}

/** 漏登記時可貼上的骨架(依資料夾分組:元件資料夾一條;其他檔一條一個檔) */
export function skeletonFor(problems, version) {
  const files = problems.filter((p) => p.startsWith('漏登記(預覽看得見的檔)')).map((p) => p.slice(p.indexOf(':') + 1, p.indexOf(' —— ')))
  const groups = new Map()
  for (const f of files) {
    const segs = f.split('/')
    const key = segs[0] === 'packages' && segs[2] === 'src' && segs.length > 5 ? `${segs.slice(0, 5).join('/')}/` : f
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(f)
  }
  return [...groups.keys()].map((paths) => ({
    id: `${version}/${paths.replace(/\/$/, '').split('/').pop().replace(/[^A-Za-z0-9._:-]+/g, '-')}`,
    target: '<消費端寫得出來的名字:元件 / 出口 / 型別.成員>', note: '<一到三句:消費端看得到什麼>', spec: '<出貨檔路徑「段名」>', paths: [paths],
  }))
}

// ── git ─────────────────────────────────────────────────────────────────────────
const git = (args, cwd = ROOT) => spawnSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
const nulList = (text) => String(text).split('\0').filter(Boolean)

/** tag 與工作樹之間不同的檔(新增 / 修改 / 刪除;改名拆成刪 + 增)+ 還沒 add 的新檔 */
export function changedSince(tag, cwd = ROOT) {
  const diff = git(['diff', '--name-only', '--no-renames', '-z', tag, '--'], cwd)
  if (diff.status !== 0) throw new SurfaceInstrumentError(`git diff ${tag} 失敗:${String(diff.stderr).trim().slice(0, 160)}`)
  const untracked = git(['ls-files', '--others', '--exclude-standard', '-z'], cwd)
  if (untracked.status !== 0) throw new SurfaceInstrumentError(`git ls-files --others 失敗:${String(untracked.stderr).trim().slice(0, 160)}`)
  return [...new Set([...nulList(diff.stdout), ...nulList(untracked.stdout)])].sort()
}
function changedBetween(base, head) {
  const diff = git(['diff', '--name-only', '--no-renames', '-z', base, head, '--'])
  if (diff.status !== 0) throw new SurfaceInstrumentError(`git diff ${base} ${head} 失敗:${String(diff.stderr).trim().slice(0, 160)}`)
  return nulList(diff.stdout).sort()
}
function readText(abs, label) {
  if (!existsSync(abs)) throw new SurfaceInstrumentError(`${label} 不存在`)
  return readFileSync(abs, 'utf8')
}
function parseJson(text, label) {
  try { return JSON.parse(text) } catch (e) { throw new SurfaceInstrumentError(`${label} 不是合法 JSON:${e.message}`) }
}
const readJson = (abs, label) => parseJson(readText(abs, label), label)
function exportsAt(tag) {
  return measuredAt(tag).exports
}
function measuredAt(tag) {
  const dir = archiveTree(tag)
  try { return { exports: measureExports(dir, ROOT), stories: storyExports(dir) } } finally { rmSync(dir, { recursive: true, force: true }) }
}
function assertMeasured(snap, label) {
  const n = [...snap.exports.values()].reduce((sum, bySp) => sum + bySp.size, 0)
  if (!snap.subpaths.size || !n) throw new SurfaceInstrumentError(`${label} 量到 ${snap.subpaths.size} 個子路徑、${n} 個出口`)
}

export function check() {
  if (!Array.isArray(PRODUCT_VISIBLE) || !PRODUCT_VISIBLE.length) throw new SurfaceInstrumentError('scripts/tools/release-orchestrator.mjs 的 PRODUCT_VISIBLE 讀不到或是空的 —— 沒有清單不是沒有改動')
  const tag = lastReleaseTag()
  if (!tag) throw new SurfaceInstrumentError('找不到上一個發布的 tag(v*)—— CI 要 fetch-depth: 0 帶 tag;沒比到不是通過')
  const ledgerText = readText(join(ROOT, LEDGER_REPO_PATH), LEDGER_REPO_PATH)
  const ledger = parseJson(ledgerText, LEDGER_REPO_PATH)
  const pkg = readJson(join(ROOT, PKG, 'package.json'), `${PKG}/package.json`)
  const shape = [...duplicateKeyProblems(ledgerText), ...ledgerShapeProblems(ledger)]
  if (shape.length) return { tag, version: null, problems: shape.map((p) => `帳本形狀:${p}`), changed: [], product: [], additions: [] }
  const { version } = resolveCurrentVersion({ ledger, baseVersion: tag.replace(/^v/, ''), pkgVersion: pkg.version })
  const changed = changedSince(tag)
  const { exports: before, stories: storiesBefore } = measuredAt(tag)
  const after = measureExports(ROOT, ROOT)
  assertMeasured(before, tag)
  assertMeasured(after, '工作樹')
  const additions = exportAdditions(before, after)
  const section = ledger.releases[version] ?? {}
  const movesText = readText(join(ROOT, STORY_MOVES_REPO_PATH), STORY_MOVES_REPO_PATH)
  const storyMoves = parseJson(movesText, STORY_MOVES_REPO_PATH)
  const storiesAfter = storyExports(ROOT)
  for (const [label, set] of [[tag, storiesBefore], ['工作樹', storiesAfter]]) if (!set.size) throw new SurfaceInstrumentError(`${label} 量到 0 個範例`)
  const problems = [
    ...duplicateKeyProblems(movesText, STORY_MOVES_REPO_PATH),
    ...storyMoveProblems({ before: storiesBefore, after: storiesAfter, doc: storyMoves, version }),
    ...coverageProblems({ section, version, changedFiles: changed, additions, pkgDir: join(ROOT, PKG) }),
    ...renderedNotesProblems(ledger, version, storyMoves),
  ]
  return {
    tag, version, problems, changed, product: changed.filter((f) => isProductVisible(f)), additions,
    storiesRemoved: [...storiesBefore].filter((name) => !storiesAfter.has(name)).length, notesLength: renderReleaseNotes(ledger, version, { storyMoves }).length,
  }
}

// ── selftest ─────────────────────────────────────────────────────────────────────
function selftest() {
  const fails = []
  const expect = (c, m) => { if (!c) fails.push(m) }
  const V = '9.9.10'
  const one = (label, problems, needle) => expect(problems.length === 1 && problems[0].includes(needle), `${label}:應只有一筆含「${needle}」,實得 ${JSON.stringify(problems)}`)

  // 合成資料:兩個預覽看得見的檔、一個不在清單裡的檔、兩個新增出口(一個帶新子路徑)
  const changedFiles = [
    'packages/design-system/src/components/Foo/foo.tsx',
    'packages/design-system/src/components/Foo/foo.stories.tsx',
    'packages/design-system/src/components/Bar/bar.css',
    'scripts/some-tool.mjs',
  ]
  const additions = [
    { surface: 'subpath', target: './components/Foo', detail: '新的子路徑' },
    { surface: 'export', target: 'Foo', subpaths: ['.', './components/Foo'], detail: '新出口' },
    { surface: 'export', target: 'barHelper', subpaths: ['.'], detail: '新出口' },
  ]
  const green = {
    changes: [],
    added: [
      { id: `${V}/Foo`, target: './components/Foo', note: '新元件 Foo。', spec: 'src/x.spec.md「a」', paths: ['packages/design-system/src/components/Foo/foo.tsx'] },
      { id: `${V}/barHelper`, target: 'barHelper', note: '新出口。', spec: 'src/x.spec.md「a」', paths: ['scripts/some-tool.mjs'] },
    ],
    updated: [{ id: `${V}/Bar`, target: 'Bar', note: 'Bar 的間距改了。', spec: 'src/x.spec.md「a」', paths: ['packages/design-system/src/components/Bar/'] }],
    noVisibleChange: [{ paths: ['packages/design-system/src/components/Foo/foo.stories.tsx'], reason: '只改範例的說明文字。' }],
  }
  const run = (section, files = changedFiles, adds = additions) => coverageProblems({ section, version: V, changedFiles: files, additions: adds })
  expect(run(green).length === 0, `合成綠:每個預覽看得見的檔與新增出口都有涵蓋(不在清單裡的 scripts/ 不要求),實得 ${JSON.stringify(run(green))}`)
  expect(ledgerShapeProblems({ releases: { [V]: green } }).length === 0, `合成綠:形狀正確,實得 ${JSON.stringify(ledgerShapeProblems({ releases: { [V]: green } }))}`)
  {
    const s = structuredClone(green); s.updated = []
    one('紅:改了 CSS 卻沒登記', run(s), 'components/Bar/bar.css')
  }
  {
    const s = structuredClone(green); s.noVisibleChange = []
    one('紅:範例檔沒登記也沒豁免', run(s), 'foo.stories.tsx')
  }
  {
    const s = structuredClone(green); s.added = s.added.filter((e) => e.target !== 'barHelper'); s.noVisibleChange[0].paths.push('scripts/some-tool.mjs')
    one('紅:新增出口沒登記', run(s), '漏登記(新增出口):barHelper')
  }
  {
    const s = structuredClone(green); s.added[0].target = 'FooOnly'
    const p = run(s)
    expect(p.length === 2 && p.some((x) => x.includes('新子路徑):./components/Foo')) && p.some((x) => x.includes('新增出口):Foo')), `紅:新子路徑沒涵蓋 → 子路徑與只從它來的出口各一筆,實得 ${JSON.stringify(p)}`)
  }
  {
    const s = structuredClone(green); s.changes = [{ id: `${V}/x`, surface: 'export', target: 'oldBar', change: 'renamed', to: 'barHelper', do: '改名。', spec: 'src/x.spec.md「a」', paths: ['packages/design-system/src/components/Bar/bar.css'] }]
    s.added = s.added.filter((e) => e.target !== 'barHelper'); s.updated = []; s.noVisibleChange[0].paths.push('scripts/some-tool.mjs')
    expect(run(s).length === 0, `綠:破壞性變更條目帶 paths 也算涵蓋;改名的 to 涵蓋新出口名,實得 ${JSON.stringify(run(s))}`)
  }
  {
    const s = structuredClone(green); s.updated[0].paths.push('packages/design-system/src/components/Baz/baz.tsx')
    one('紅:paths 寫了卻沒改', run(s), '寫了卻沒改')
  }
  {
    const s = structuredClone(green); s.added[1].exports = ['Foo2']
    one('紅:exports 列了不是新增的名字', run(s), '寫了卻沒加')
  }
  {
    const s = structuredClone(green); s.noVisibleChange.push({ exports: ['barHelper'], reason: '只給 DS 內部用。' }); s.added = s.added.filter((e) => e.target !== 'barHelper'); s.noVisibleChange[0].paths.push('scripts/some-tool.mjs')
    expect(run(s).length === 0, `綠:noVisibleChange 的 exports 豁免新增出口,實得 ${JSON.stringify(run(s))}`)
  }
  expect(run({}, ['scripts/a.mjs', 'packages/governance/x.mjs'], []).length === 0, '綠:只改不在 PRODUCT_VISIBLE 的檔、沒有新增出口 → 不要求登記')
  expect(run({}, ['.storybook/preview.tsx'], []).length === 1 && run({}, ['apps/template/src/App.stories.tsx'], []).length === 1, '紅:.storybook/ 與 apps/**/*.stories 也是 PRODUCT_VISIBLE(清單只讀 release-orchestrator.mjs)')
  // 帳本形狀(ledger.mjs)
  const shape = (label, section, needle) => {
    const p = ledgerShapeProblems({ releases: { [V]: { changes: [], ...section } } })
    expect(p.some((x) => x.includes(needle)), `形狀紅(${label}):應有「${needle}」,實得 ${JSON.stringify(p)}`)
  }
  shape('paths 太寬', { noVisibleChange: [{ paths: ['packages/design-system/src/'], reason: '重構。' }] }, '太寬')
  shape('paths 只到 components/', { updated: [{ ...green.updated[0], paths: ['packages/design-system/src/components/'] }] }, '太寬')
  shape('paths 萬用字元', { updated: [{ ...green.updated[0], paths: ['packages/design-system/src/components/*/x.tsx'] }] }, '萬用字元')
  shape('豁免沒理由', { noVisibleChange: [{ paths: ['packages/design-system/src/components/Foo/foo.tsx'] }] }, 'reason 空白')
  shape('豁免沒寫範圍', { noVisibleChange: [{ reason: '沒有差別。' }] }, '要寫 paths、exports 或 backlog')
  // backlog(解掉的 DS 待辦編號,2026-12-01 BL-066):只收 BL-###;勘誤補登 added / updated 條目只准帶 backlog;只寫 backlog 的豁免合法
  shape('backlog 不是 DS 待辦編號', { noVisibleChange: [{ backlog: ['TASK-1'], reason: '內部工具。' }] }, '不是 DS 待辦編號')
  shape('backlog 空陣列', { updated: [{ ...green.updated[0], backlog: [] }] }, 'backlog 要是非空陣列')
  {
    const older = { changes: [], added: [{ ...green.added[0], id: '9.9.9/Foo' }] }
    const withErrata = (erratum) => ledgerShapeProblems({ releases: { '9.9.9': older, [V]: { changes: [], errata: [erratum] } } })
    expect(withErrata({ supersedes: '9.9.9/Foo', note: '改說明。' }).some((x) => x.includes('只能補登 backlog')), '形狀紅(勘誤改 added 條目的說明):已發布的新增條目只准補登 backlog')
    const backfill = { releases: { '9.9.9': older, [V]: { changes: [], errata: [{ supersedes: '9.9.9/Foo', backlog: ['BL-001'] }], noVisibleChange: [{ backlog: ['BL-003'], reason: '只改內部工具。' }] } } }
    expect(withErrata({ supersedes: '9.9.9/Foo', backlog: ['BL-001'] }).length === 0 && ledgerShapeProblems(backfill).length === 0, '形狀綠:勘誤補登 added 條目的 backlog、只寫 backlog 的豁免')
    const notes = renderReleaseNotes(backfill, V)
    expect(/^## 解掉的待辦\(2 項\)$/m.test(notes) && notes.includes('`9.9.9/Foo`(9.9.9 已做完,本版補登)') && !notes.includes('### 勘誤')
      && releaseNotesMissingFromText(backfill, V, notes).length === 0, 'renderer 綠:補登只出在「解掉的待辦」段(不算破壞性變更的勘誤),讀回驗收過')
    expect(releaseNotesMissingFromText(backfill, V, notes.replace('`9.9.9/Foo`', '')).includes('9.9.9/Foo'), '讀回紅:「解掉的待辦」段少了補登的條目 id')
  }
  shape('added 沒 paths', { added: [{ id: `${V}/a`, target: 'A', note: '新。', spec: 'src/x.spec.md「a」' }] }, 'paths 要是非空陣列')
  shape('updated 不收 exports', { updated: [{ ...green.updated[0], exports: ['Bar'] }] }, '不認得欄位「exports」')
  shape('note 超過三句', { updated: [{ ...green.updated[0], note: '一。二。三。四。' }] }, 'note 要一到三句')
  shape('id 與 changes 重複', { changes: [{ id: `${V}/Bar`, surface: 'export', target: 'Bar', change: 'removed', do: '刪。', spec: 'src/x.spec.md「a」' }], updated: [green.updated[0]] }, '重複')
  shape('id 不是這一版', { added: [{ ...green.added[0], id: '9.9.9/Foo' }] }, 'id 要寫成')
  // 範例舊名對照(2026-12-22,BL-837;錨例 = 0.1.0-beta.168 拿掉 136 個範例名沒告訴產品)
  {
    const A = 'components/Foo/foo.stories.tsx#'
    const before = new Set([`${A}Old`, `${A}Kept`, `${A}Gone`])
    const after = new Set([`${A}New`, `${A}Kept`])
    const moves = (now, older = {}) => storyMoveProblems({ before, after, version: V, doc: { releases: { '9.9.9': older, [V]: now } } })
    const all = { [`${A}Old`]: `${A}New`, [`${A}Gone`]: `${A}Kept` }
    expect(moves(all).length === 0, `範例對照綠:改名與併掉都登記,實得 ${JSON.stringify(moves(all))}`)
    one('範例對照紅:拿掉的範例沒登記', moves({ [`${A}Old`]: `${A}New` }), `漏登記(拿掉或改名的範例):${A}Gone`)
    one('範例對照紅:登記在別的版本不算', moves({ [`${A}Old`]: `${A}New` }, { [`${A}Gone`]: `${A}Kept` }), `漏登記(拿掉或改名的範例):${A}Gone`)
    one('範例對照紅:新名不存在', moves({ ...all, [`${A}Gone`]: `${A}Nope` }), '現在不存在')
    one('範例對照紅:更早版本的新名後來又被拿掉', moves(all, { [`${A}Ancient`]: `${A}Old` }), `${A}Ancient:指到的 ${A}Old 現在不存在`)
    one('範例對照紅:舊名現在又有', moves({ ...all, [`${A}Kept`]: `${A}New` }), '現在又有這一則範例')
    one('範例對照紅:上一版沒有的名字', moves({ ...all, [`${A}Never`]: `${A}New` }), '上一個發布版沒有')
    one('範例對照紅:只寫 export 名', moves({ ...all, [`${A}Old`]: 'New' }), '兩邊都要寫')
    expect(storyMoveProblems({ before, after, doc: {}, version: V }).length === 1, '範例對照紅:對照表沒有 releases')
    expect(storyExportNames('const x = 1\nexport const A: Story = {}\nexport function B() {}\nexport { C, d as D }\n  export const nested = 1\nexport type T = 1').join() === 'A,B,C,D', '範例名:const / function / export 清單都認,型別與縮排的不認')
    // 說明:有登記才出那一段,讀回少了段名要指名
    const doc = { releases: { [V]: all } }
    const base = { releases: { [V]: green } }
    const text = renderReleaseNotes(base, V, { storyMoves: doc })
    expect(text.includes('## 範例改名或併掉(2 則)') && text.includes('`Old` → `New`、`Gone` → `Kept`') && releaseNotesMissingFromText(base, V, text, { storyMoves: doc }).length === 0, '範例對照:說明列出舊名 → 新名,讀回過')
    one('範例對照讀回紅:少了那一段', releaseNotesMissingFromText(base, V, renderReleaseNotes(base, V), { storyMoves: doc }), '範例改名或併掉')
  }
  // 說明長度(2026-12-22,BL-837;錨例 = 0.1.0-beta.168 的說明 132,026 字元,GitHub 上限 125,000,要到 npm 發布之後才失敗)
  {
    const many = (n, note) => ({ releases: { '9.9.9': { changes: [], added: [{ ...green.added[0], id: '9.9.9/Foo' }] }, [V]: {
      changes: [], errata: [{ supersedes: '9.9.9/Foo', backlog: ['BL-001'] }],
      updated: Array.from({ length: n }, (_, i) => ({ ...green.updated[0], id: `${V}/u${i}`, note, backlog: [`BL-${String(100 + (i % 800)).padStart(3, '0')}`] })),
      noVisibleChange: Array.from({ length: 400 }, (_, i) => ({ backlog: [`BL-${String(100 + i)}`], reason: '內部整理'.repeat(30) + '。' })),
    } } })
    const long = many(400, '畫面說明'.repeat(30) + '。')
    const uncut = renderReleaseNotes(long, V, { maxChars: Infinity })
    expect(uncut.length > 125_000, `長度對照組:合成帳本不縮應超過 125,000 字元,實得 ${uncut.length}`)
    expect(releaseNotesLengthProblem(uncut)?.includes('發版說明太長'), '長度紅:不縮的那一份過不了長度判定')
    const cut = renderReleaseNotes(long, V)
    expect(cut.length <= RELEASE_NOTES_MAX_CHARS && releaseNotesLengthProblem(cut) === null && releaseNotesMissingFromText(long, V, cut).length === 0 && renderedNotesProblems(long, V).length === 0,
      `長度綠:縮短後 ${cut.length} 字元,每個條目 id 與補登的 id 都還在`)
    expect(cut.includes('完整清單見套件內的帳本 [`ds-changes.json`](https://github.com/') && cut.includes(`/blob/v${V}/`), '縮短時寫明完整清單在哪、附連結')
    long.releases[V].noVisibleChange.push({ backlog: ['BL-998', 'BL-999', 'BL-1000', 'BL-1002', 'BL-1003'], reason: '內部整理。' })
    expect(renderReleaseNotes(long, V).includes('\n\nBL-001、BL-100–BL-499、BL-998–BL-1000、BL-1002、BL-1003\n'), '縮短時待辦編號:三個以上連號寫成一段、頭尾都在,只有兩個或不連號的分開寫')
    const hopeless = many(900, '畫面說明'.repeat(40) + '。')
    expect(renderedNotesProblems(hopeless, V).some((x) => x.includes('發版說明太長')), '長度紅:縮到底還是太長 → 擋')
    const short = many(3, '畫面改了。'); short.releases[V].noVisibleChange.length = 3
    expect(renderReleaseNotes(short, V) === renderReleaseNotes(short, V, { maxChars: Infinity }), '長度綠:放得下就一個字都不縮')
  }
  // renderer ↔ 讀回驗收(release-github-release 用同一支)
  const ledger = { releases: { [V]: { ...green, changes: [{ id: `${V}/old`, surface: 'export', target: 'old', change: 'removed', do: '刪掉。', spec: 'src/x.spec.md「a」' }] } } }
  const notes = renderReleaseNotes(ledger, V)
  const heads = ['## 新增(2 條)', '## 行為與畫面變更(1 條)', '## 破壞性變更(1 條)'].map((h) => notes.indexOf(h))
  expect(heads.every((i) => i >= 0) && heads[0] < heads[1] && heads[1] < heads[2], `renderer:三段依序「新增 → 行為與畫面變更 → 破壞性變更」,實得位置 ${JSON.stringify(heads)}`)
  expect(releaseNotesMissingFromText(ledger, V, notes).length === 0, 'renderer 綠:自己產生的說明過得了讀回驗收')
  const dropLine = (needle) => notes.split('\n').filter((l) => !l.includes(needle)).join('\n')
  one('讀回紅:少了「行為與畫面變更」段名', releaseNotesMissingFromText(ledger, V, dropLine('## 行為與畫面變更')), '## 行為與畫面變更')
  one('讀回紅:少了新增條目一行', releaseNotesMissingFromText(ledger, V, dropLine(`\`${V}/barHelper\``)), `${V}/barHelper`)
  {
    const [a, b, c] = notes.split(/\n(?=## )/)
    one('讀回紅:段落順序錯(破壞性變更放最前)', releaseNotesMissingFromText(ledger, V, [c, a, b].join('\n')), '## ')
  }
  expect(releaseNotesMissingFromText(ledger, V, ' ').length === 3 + 4, '讀回紅:空白說明 = 三段與四個 id 全缺(不是通過)')
  const empty = renderReleaseNotes({ releases: {} }, V)
  expect(/^## 新增\(0 條\)$/m.test(empty) && /^## 行為與畫面變更\(0 條\)$/m.test(empty) && /^## 破壞性變更\(0 條\)$/m.test(empty) && releaseNotesMissingFromText({ releases: {} }, V, empty).length === 0,
    'renderer:帳本沒有這一節 → 三段照樣出、各寫「沒有登記」')
  expect(renderedNotesProblems(ledger, V).length === 0, 'renderedNotesProblems 綠')

  // 重複鍵(讀原始文字;JSON.parse 會靜默只留最後一個)
  {
    const text = [
      '{',
      '  "releases": {',
      '    "9.9.10": { "changes": [], "noVisibleChange": [{ "paths": ["a"], "reason": "x" }],',
      '      "noVisibleChange": [{ "paths": ["b"], "reason": "y" }] },',
      '    "9.9.11": { "changes": [{ "id": "1", "do": "\\"changes\\": [] 寫在字串裡不算鍵", "id": "2" }], "noVisibleChange": [] }',
      '  },',
      '  "note": "{\\"releases\\": 1, \\"releases\\": 2}"',
      '}',
    ].join('\n')
    const d = duplicateJsonKeys(text)
    expect(d.length === 2, `重複鍵紅:合成文字應只有兩處(節裡的 noVisibleChange、陣列裡物件的 id),實得 ${JSON.stringify(d)}`)
    expect(d[0]?.path === 'releases["9.9.10"]' && d[0]?.key === 'noVisibleChange' && d[0]?.lines.join() === '3,4', `重複鍵紅:指名 releases["9.9.10"] 的 noVisibleChange 與第 3、4 行,實得 ${JSON.stringify(d[0])}`)
    expect(d[1]?.path === 'releases["9.9.11"].changes[0]' && d[1]?.key === 'id' && d[1]?.lines.join() === '5,5', `重複鍵紅:陣列裡物件的重複 id 指名 changes[0] 與第 5 行,實得 ${JSON.stringify(d[1])}`)
    const p = duplicateKeyProblems(text, 'x.json')
    expect(p.length === 2 && p[0].includes('「noVisibleChange」出現 2 次(第 3、4 行)'), `重複鍵問題字串指名鍵與行號,實得 ${JSON.stringify(p)}`)
    const fixed = text.replace('}],\n      "noVisibleChange": [{ "paths": ["b"], "reason": "y" }] }', '}, { "paths": ["b"], "reason": "y" }] }').replace(', "id": "2" }', ' }')
    expect(duplicateJsonKeys(fixed).length === 0, `重複鍵綠:兩段併成一個鍵、拿掉重複 id 後 0 筆(兄弟物件同名鍵、字串值裡的「"鍵":」不算),實得 ${JSON.stringify(duplicateJsonKeys(fixed))}`)
  }
  try {
    const realText = readFileSync(join(ROOT, LEDGER_REPO_PATH), 'utf8')
    expect(duplicateKeyProblems(realText).length === 0, `重複鍵綠(真實帳本照原樣):實得 ${JSON.stringify(duplicateKeyProblems(realText))}`)
    const at = realText.lastIndexOf('"changes": [')
    const lineNo = realText.slice(0, at).split('\n').length
    const indent = realText.slice(realText.lastIndexOf('\n', at) + 1, at)
    const injected = `${realText.slice(0, at)}"changes": [],\n${indent}${realText.slice(at)}`
    const lastVersion = Object.keys(JSON.parse(realText).releases).at(-1)
    const d = duplicateJsonKeys(injected)
    expect(d.length === 1 && d[0].path === `releases[${JSON.stringify(lastVersion)}]` && d[0].key === 'changes' && d[0].lines.join() === `${lineNo},${lineNo + 1}`,
      `對照組(真實帳本):最後一節注入一個 "changes": [] → 只指名 releases["${lastVersion}"] 的 changes 與第 ${lineNo}、${lineNo + 1} 行,實得 ${JSON.stringify(d)}`)
    expect(JSON.stringify(JSON.parse(injected)) === JSON.stringify(JSON.parse(realText)),
      '對照組(真實帳本):注入後 JSON.parse 的結果與原樣相同 —— 讀解析後物件的形狀檢查看不到重複鍵,只能讀原始文字')
  } catch (e) {
    fails.push(`例外:真實帳本重複鍵對照組跑不完 —— ${String(e.message).split('\n')[0]}`)
  }

  // 真實資料(tag 上的 commit 永久不變):v0.1.0-beta.148 → v0.1.0-beta.149
  try {
    const real = JSON.parse(readFileSync(join(ROOT, LEDGER_REPO_PATH), 'utf8'))
    const v149 = '0.1.0-beta.149'
    const files = changedBetween('v0.1.0-beta.148', 'v0.1.0-beta.149')
    const product = files.filter((f) => isProductVisible(f))
    expect(product.length > 100, `真實資料:beta.148 → beta.149 改到的預覽看得見的檔應有上百個,實得 ${product.length}(量具失效?)`)
    const asShipped = coverageProblems({ section: real.releases[v149], version: v149, changedFiles: files, additions: [] })
    expect(asShipped.filter((p) => p.startsWith('漏登記(預覽看得見的檔)')).length === product.length,
      `對照組(真實資料):beta.149 那一節只有破壞性變更、沒有 paths → 照新規則 ${product.length} 個檔全部漏登記,實得 ${asShipped.length}`)
    const exempt = (list) => ({ changes: [], noVisibleChange: list.map((f) => ({ paths: [f], reason: '對照組:逐檔豁免。' })) })
    expect(coverageProblems({ section: exempt(product), version: v149, changedFiles: files, additions: [] }).length === 0, '真實資料:每個檔各給一條精確豁免 → 綠')
    const victim = product[Math.floor(product.length / 2)]
    one('對照組(真實資料):拿掉一條豁免', coverageProblems({ section: exempt(product.filter((f) => f !== victim)), version: v149, changedFiles: files, additions: [] }), victim)
    const adds = exportAdditions(exportsAt('v0.1.0-beta.148'), exportsAt('v0.1.0-beta.149'))
    const known = ['isLinkInputValueLinkable', 'SurfaceEyebrow', './ds-changes.json']
    expect(known.every((t) => adds.some((a) => a.target === t)), `真實資料:beta.148 → beta.149 量得到新增的 ${known.join('、')},實得 ${JSON.stringify(adds.map((a) => a.target))}`)
    const unregistered = coverageProblems({ section: exempt(product), version: v149, changedFiles: files, additions: adds })
    expect(unregistered.length === adds.length && known.every((t) => unregistered.some((p) => p.includes(`):${t}(`))), `對照組(真實資料):新增出口沒登記 → ${adds.length} 筆全紅,實得 ${unregistered.length}`)
    const registered = { ...exempt(product), added: [{ id: `${v149}/all`, target: adds[0].target, note: '對照組。', spec: 'src/x.spec.md「a」', paths: [product[0]], exports: adds.slice(1).map((a) => a.target) }] }
    expect(coverageProblems({ section: registered, version: v149, changedFiles: files, additions: adds }).length === 0, '真實資料:新增出口全部登記 → 綠')
  } catch (e) {
    fails.push(`${e instanceof SurfaceInstrumentError ? '儀器失效' : '例外'}:真實資料那一段跑不完(簽出要 fetch-depth: 0 帶 tag)—— ${String(e.message).split('\n')[0]}`)
  }
  return fails
}

function main() {
  const args = process.argv.slice(2)
  try {
    if (args.includes('--selftest')) {
      const fails = selftest()
      if (fails.length) { console.error(`✗ release-notes-coverage selftest:\n  ${fails.join('\n  ')}`); process.exit(1) }
      console.log('✓ release-notes-coverage selftest:合成資料逐條各紅一面(漏登記的檔 / 新增出口 / 新子路徑 / 拿掉的範例、寫了卻沒改、寫了卻沒加、形狀十種、範例對照七種、說明太長)、登記齊全綠;renderer 三段依序,讀回少段名 / 換順序 / 少 id 只指名那一處;真實資料 beta.148 → beta.149 照新規則全紅、逐檔豁免綠、拿掉一條只指名那個檔,新增出口沒登記紅、登記後綠')
      return
    }
    const r = check()
    for (const p of r.problems) console.error(`✗ ${p}`)
    if (r.problems.length) {
      const sk = skeletonFor(r.problems, r.version)
      if (sk.length) console.error(`\n骨架(貼進 ${LEDGER_REPO_PATH} releases["${r.version}"]:新增 → added;既有東西不用改程式、但畫面或行為變了 → updated;消費端看不到差異 → 改寫成 noVisibleChange: { paths, reason }。規則見 props-naming.md「相容政策」):\n${JSON.stringify(sk, null, 2)}`)
      const gone = r.problems.filter((p) => p.startsWith('漏登記(拿掉或改名的範例)')).map((p) => `      "${p.slice(p.indexOf(':') + 1, p.indexOf(' —— '))}": "<現在看哪一則>"`)
      if (gone.length) console.error(`\n骨架(貼進 ${STORY_MOVES_REPO_PATH} releases["${r.version}"]):\n${gone.join(',\n')}`)
      console.error(`\n✗ release-notes-coverage:${r.problems.length} 筆(對 ${r.tag};下一版 ${r.version ?? '?'})`)
      process.exit(1)
    }
    console.log(`✓ release-notes-coverage:對 ${r.tag} 改到的 ${r.product.length} 個預覽看得見的檔與 ${r.additions.length} 個新增出口,全部登記在 ${LEDGER_REPO_PATH} releases["${r.version}"](改到的檔共 ${r.changed.length} 個);拿掉或改名的 ${r.storiesRemoved} 個範例都有新名;說明 ${r.notesLength} 字元(上限 ${RELEASE_NOTES_MAX_CHARS})`)
  } catch (e) {
    if (e instanceof SurfaceInstrumentError || e instanceof LedgerError) { console.error(`${INSTRUMENT_FAIL} release-notes-coverage:${e.message}`); process.exit(2) }
    throw e
  }
}
if (isDirectRun(import.meta.url)) main()
