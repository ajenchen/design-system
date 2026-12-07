#!/usr/bin/env node
/**
 * 規則出處(`@implements`)—— 判定的唯一實作(純函式 + 讀檔;呼叫端 = scripts/gate-reachability-invariant.mjs,PR CI 必過)。
 *
 * 規則住 packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md「觸發層級」落地「規則出處」;
 * 本檔只把它翻成機器判得出的幾條,不重寫規則。
 *
 * 為什麼要有這支(user 2026-05-27「那為何不全部 ssot 都要強制吻合?」、2026-12-07「不管是過去還是未來都應該要確保SSOT?…最佳實務是什麼?」):
 * 既有機器保證的是**內容** SSOT(生成副本、計數、spec 值 ↔ 程式值),沒有保證「規則文字 ↔ 實作它的程式」。
 * 錨例 BL-310:scripts/apply-approved-baselines.mjs 引 AGENTS.md「Visual baseline」時漏了「／UI／UX 語意」,實作比規範窄,沒有任何機器抓到。
 *
 * 宣告(寫在程式的註解行;.md 寫在 HTML 註解;清單列寫在 `implements` 字串陣列):
 *   @implements <canonical 檔>#<段標題開頭 | 標記名 | JSON 路徑> 「<該規則的逐字引文(一段子字串即可)>」
 *   @implements-reviewed <YYYY-MM-DD>: <引文改了、為什麼新規則下判定不用改>
 * canonical = AGENTS.md、ds-canonical/rules|references|skills、*.spec.md、infra/governance 的 JSON contract(CANONICAL_PATTERNS)。
 *
 * 機器判:
 *   (a) 引文逐字(空白不計)出現在該檔、該段目前的內容裡;對不上 → 紅,並列出**所有**宣告同一段的程式(改規則的人一次看到全部要跟著改的)。
 *   (b) 防線(failure-class-registry.json defenses 每一列、registrations.json 每支會擋的 hook、名字像閘的 scripts)沒有宣告 → 進名單(呼叫端棘輪)。
 *   (c) 引文是不是截斷到改了意思 —— 機器只保證逐字存在,意思由審查讀。
 *   (d) PR 裡某支程式的引文變了,同一個 PR 必須同時改到它的判定(去掉註解的程式碼)或它的測試,否則同處要有新的 `@implements-reviewed`;
 *       都沒有 → 紅(不准只改引文讓它「對得上」)。
 *   另外:PR 改到某個 canonical 段落(即使引文仍對得上)→ 列出宣告該段的程式,給審查讀。
 *
 * 單獨查「誰實作這條規則」:node scripts/lib/implements-trace.mjs --who=<canonical 檔>[#<段>]
 */
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDirectRun } from './direct-run.mjs'

/** canonical 檔的範圍(任務規格:AGENTS.md、ds-canonical/rules|references|skills、*.spec.md、infra/governance 的 contract 檔)。 */
export const CANONICAL_PATTERNS = [
  /^AGENTS\.md$/,
  /^packages\/design-system\/ds-canonical\/(?:rules|references|skills)\/[^\0]+\.(?:md|json)$/,
  /(?:^|\/)[^/]+\.spec\.md$/,
  /^infra\/governance\/[^\0]+\.json$/,
]
export const isCanonicalPath = (path) => CANONICAL_PATTERNS.some((pattern) => pattern.test(path))
/** 引文去掉空白後至少幾個字(太短的引文什麼都證明不了)。 */
export const MIN_QUOTE_CHARS = 10

const DECL = /@implements\s+([^\s#「]+)#([^「\n]+?)\s*「(.*)」/
const REVIEWED = /@implements-reviewed\s+(\d{4}-\d{2}-\d{2})\s*[:：]\s*(\S.*)$/
export const squash = (text) => String(text ?? '').replace(/\s+/g, '')

/** 一行是不是註解行(只有註解行裡的宣告算數;程式字串裡的範例、夾具不算)。 */
const commentLine = (line, kind) => {
  const t = line.trimStart()
  if (kind === 'md') return t.includes('<!--')
  if (kind === 'json') return true
  if (kind === 'js') return /^(?:\/\/|\/\*|\*)/.test(t)
  return t.startsWith('#') // sh / py / yml
}
export const kindOf = (path) => (/\.(?:mjs|cjs|js|ts)$/.test(path) ? 'js' : /\.md$/.test(path) ? 'md' : /\.json$/.test(path) ? 'json' : 'sh')

/**
 * 讀出一段文字裡的宣告。
 * @returns {{ decls: {file:string, anchor:string, quote:string, ref:string, line:number}[], reviewed: string[] }}
 */
export function parseImplements(text, kind = 'js') {
  const decls = []
  const reviewed = []
  String(text ?? '').split('\n').forEach((line, index) => {
    if (!line.includes('@implements') || !commentLine(line, kind)) return
    const r = REVIEWED.exec(line)
    if (r) { reviewed.push(`${r[1]}: ${r[2].replace(/\s*(?:-->|\*\/)\s*$/, '').trim()}`); return }
    const m = DECL.exec(line)
    if (!m) return
    const [, file, anchorRaw, quote] = m
    const anchor = anchorRaw.trim()
    decls.push({ file, anchor, quote, ref: `${file}#${anchor}`, line: index + 1 })
  })
  return { decls, reviewed }
}

/** 一個 markdown 檔裡 anchor 指的那一段:`<!-- name:start -->…<!-- name:end -->` 標記,或「標題開頭 = anchor」的那個標題到下一個同級以上標題。 */
export function markdownSection(text, anchor) {
  const src = String(text ?? '')
  const start = src.indexOf(`<!-- ${anchor}:start -->`)
  if (start >= 0) {
    const end = src.indexOf(`<!-- ${anchor}:end -->`, start)
    return end >= 0 ? src.slice(start, end) : null
  }
  const lines = src.split('\n')
  const want = squash(anchor)
  let fence = false
  let from = -1
  let level = 0
  for (let i = 0; i < lines.length; i += 1) {
    if (/^\s*(?:```|~~~)/.test(lines[i])) { fence = !fence; continue }
    if (fence) continue
    const h = /^(#{1,6})\s+(.*)$/.exec(lines[i])
    if (!h) continue
    if (from >= 0 && h[1].length <= level) return lines.slice(from, i).join('\n')
    if (from < 0 && want && squash(h[2]).startsWith(want)) { from = i; level = h[1].length }
  }
  return from >= 0 ? lines.slice(from).join('\n') : null
}

/** JSON 檔裡 anchor(`a.b.k=v.c`;`k=v` 選陣列裡 k 等於 v 的那一項)底下所有字串值,以 \0 隔開(引文不得跨兩個值)。 */
export function jsonSection(text, anchor) {
  let node
  try { node = JSON.parse(text) } catch { return null }
  for (const segment of anchor.split('.').filter(Boolean)) {
    const select = /^([^=]+)=(.*)$/.exec(segment)
    if (select && Array.isArray(node)) node = node.find((item) => item && String(item[select[1]]) === select[2])
    else if (node && typeof node === 'object') node = node[segment]
    else node = undefined
    if (node === undefined) return null
  }
  const out = []
  const visit = (value) => {
    if (typeof value === 'string') out.push(value)
    else if (Array.isArray(value)) value.forEach(visit)
    else if (value && typeof value === 'object') for (const [key, child] of Object.entries(value)) { out.push(key); visit(child) }
  }
  visit(node)
  return out.join('\0')
}

export function sectionOf(text, file, anchor) {
  if (text === null || text === undefined) return null
  if (/\.json$/.test(file)) return jsonSection(text, anchor)
  return markdownSection(text, anchor)
}

/** 引文是否逐字(空白不計)在段落裡;JSON 段落以 \0 分隔各值,引文不得跨值。 */
export const quoteInSection = (section, quote) => section.split('\0').some((part) => squash(part).includes(squash(quote)))

/**
 * (a)判一組程式的宣告。
 * @param {{ program: string, decls: ReturnType<typeof parseImplements>['decls'] }[]} programs
 * @param {(path: string) => string|null} readCanonical
 */
export function verifyDeclarations(programs, readCanonical) {
  const byRef = new Map()
  for (const { program, decls } of programs) for (const d of decls) {
    if (!byRef.has(d.ref)) byRef.set(d.ref, [])
    byRef.get(d.ref).push(program)
  }
  const errors = []
  const cache = new Map()
  const read = (file) => { if (!cache.has(file)) cache.set(file, readCanonical(file)); return cache.get(file) }
  for (const { program, decls } of programs) for (const d of decls) {
    const where = `${program}:${d.line ?? '?'}`
    const others = (byRef.get(d.ref) ?? []).filter((p) => p !== program)
    const tail = others.length ? `;同一段的其他實作:${[...new Set(others)].join('、')}` : ''
    if (!isCanonicalPath(d.file)) { errors.push({ program, ref: d.ref, message: `${where} @implements 指的 ${d.file} 不是 canonical 檔(AGENTS.md / ds-canonical rules|references|skills / *.spec.md / infra/governance 的 JSON)` }); continue }
    const text = read(d.file)
    if (text === null) { errors.push({ program, ref: d.ref, message: `${where} @implements 指的 ${d.file} 不存在${tail}` }); continue }
    const section = sectionOf(text, d.file, d.anchor)
    if (section === null) { errors.push({ program, ref: d.ref, message: `${where} 在 ${d.file} 找不到段落「${d.anchor}」(標題改名 / 搬家沒同步)${tail}` }); continue }
    if (squash(d.quote).length < MIN_QUOTE_CHARS) { errors.push({ program, ref: d.ref, message: `${where} 引文去掉空白不到 ${MIN_QUOTE_CHARS} 個字 —— 太短的引文證明不了它實作哪條規則` }); continue }
    if (!quoteInSection(section, d.quote)) errors.push({ program, ref: d.ref, message: `${where} 引文「${d.quote}」不在 ${d.ref} 目前的內容裡 —— 規則改了,實作要跟著看${tail}` })
  }
  return { errors, byRef }
}

/** 程式的「判定」部分:去掉註解行與宣告行(只改註解 / 引文不算改了判定)。 */
export function logicOf(text, kind) {
  const lines = String(text ?? '').split('\n')
  if (kind === 'md') return lines.filter((line) => !line.includes('@implements')).join('\n')
  if (kind === 'json') return ''
  return lines.filter((line) => !commentLine(line, kind) && !line.includes('@implements')).join('\n')
}

/**
 * (d)PR 裡引文變了的程式,判定 / 測試 / reviewed 理由至少要動一樣。
 * @param {{ program: string, kind: string, base: string|null, head: string|null, testChanged: boolean }[]} changed
 *   base / head:該程式(或清單列的 JSON 字串)在合併基底 / 目前的原文;testChanged:配對測試在這個 PR 有改
 * @returns {{ program: string, refs: string[], message: string }[]}
 */
export function judgeQuoteChanges(changed) {
  const out = []
  for (const { program, kind, base, head, testChanged } of changed) {
    if (base === null || head === null) continue
    const before = parseImplements(base, kind)
    const after = parseImplements(head, kind)
    const quotesOf = (decls) => {
      const map = new Map()
      for (const d of decls) { if (!map.has(d.ref)) map.set(d.ref, new Set()); map.get(d.ref).add(squash(d.quote)) }
      return map
    }
    const b = quotesOf(before.decls)
    const a = quotesOf(after.decls)
    const refs = [...a.keys()].filter((ref) => b.has(ref) && ([...a.get(ref)].some((q) => !b.get(ref).has(q)) || [...b.get(ref)].some((q) => !a.get(ref).has(q))))
    // 段落改名(同一支程式舊段落的宣告消失、換成新段落)也算引文變了
    const renamed = [...b.keys()].filter((ref) => !a.has(ref)).length && [...a.keys()].filter((ref) => !b.has(ref)).length
    if (!refs.length && !renamed) continue
    const logicChanged = kind !== 'json' && logicOf(base, kind) !== logicOf(head, kind)
    const newReview = after.reviewed.some((line) => !before.reviewed.includes(line))
    if (logicChanged || testChanged || newReview) continue
    const which = refs.length ? refs : ['(段落改指他處)']
    out.push({ program, refs: which, message: `${program}:${which.join('、')} 的引文在這個 PR 改了,但判定(去掉註解的程式碼)、配對測試、新的 @implements-reviewed 理由都沒有變 —— 不准只改引文;改判定或測試證明新規則的意思,或同處寫「@implements-reviewed <日期>: <為什麼新規則下判定不用改>」` })
  }
  return out
}

/**
 * PR 改到的 canonical 段落 → 宣告該段的程式(引文仍對得上也列,給審查讀)。
 * @param {Map<string,string[]>} byRef  ref → 程式
 * @param {(path:string)=>string|null} readBase  合併基底的 canonical 原文
 * @param {(path:string)=>string|null} readHead
 * @param {Set<string>} changedFiles
 */
export function changedSections(byRef, readBase, readHead, changedFiles) {
  const out = []
  for (const [ref, programs] of byRef) {
    const cut = ref.indexOf('#')
    const file = ref.slice(0, cut)
    const anchor = ref.slice(cut + 1)
    if (!changedFiles.has(file)) continue
    const before = sectionOf(readBase(file), file, anchor)
    const after = sectionOf(readHead(file), file, anchor)
    if (before !== after) out.push({ ref, programs: [...new Set(programs)].sort() })
  }
  return out.sort((x, y) => x.ref.localeCompare(y.ref))
}

// ── 防線 → 宣告住哪(failure-class-registry.json defenses 的每一種 id)──
export const SKILLS_DIR = 'packages/design-system/ds-canonical/skills'
export const HOOKS_DIR = 'packages/design-system/ds-canonical/hooks'
export const KP_FILES = [`${SKILLS_DIR}/knowledge-prune/SKILL.md`, `${SKILLS_DIR}/knowledge-prune/references/prune-dimensions-d5-d10.md`]

/**
 * 一列防線的宣告住處:{ kind:'file', path } 或 { kind:'section', path, anchor }(knowledge-prune 維度那一段)或 { kind:'row' }(清單列自己的 implements)。
 * deep audit 的指令:`node scripts/x.mjs …` → 那支腳本;`npm run <別名>` 且別名第一段是 `node scripts/x.mjs` → 那支腳本;其他(建置、npx)→ 清單列。
 */
export function declarationHome(id, { planCommands = {}, packageScripts = {}, readText = () => null } = {}) {
  let m
  if ((m = /^workflow:(.+)$/.exec(id))) return { kind: 'file', path: `.github/workflows/${m[1]}` }
  if ((m = /^skill:(.+)$/.exec(id))) return { kind: 'file', path: `${SKILLS_DIR}/${m[1]}/SKILL.md` }
  if ((m = /^check:knowledge-prune\/(D\d+)$/.exec(id))) {
    const path = KP_FILES.find((file) => new RegExp(`^#### ${m[1]} —`, 'm').test(readText(file) ?? '')) ?? KP_FILES[0]
    return { kind: 'section', path, anchor: `${m[1]} —` }
  }
  if ((m = /^check:deep-audit\/(.+)$/.exec(id))) {
    const argv = planCommands[m[1]] ?? []
    if (argv[0] === 'node' && /^scripts\/[^/]+\.mjs$/.test(argv[1] ?? '')) return { kind: 'file', path: argv[1] }
    if (argv[0] === 'npm' && argv[1] === 'run') {
      const alias = argv.slice(2).find((token) => !token.startsWith('-'))
      const first = /^node\s+(?:--test\s+)?(scripts\/[^\s/]+\.mjs)/.exec(String(packageScripts[alias] ?? ''))?.[1]
      if (first) return { kind: 'file', path: first }
    }
    return { kind: 'row' }
  }
  return { kind: 'row' }
}

/** 讀一處宣告(file / section / row)。 */
export function declarationsAt(home, { readText, row }) {
  if (home.kind === 'row') return parseImplements((Array.isArray(row?.implements) ? row.implements : []).join('\n'), 'json')
  const text = readText(home.path)
  if (text === null) return { decls: [], reviewed: [], missingFile: true }
  if (home.kind === 'section') return parseImplements(markdownSection(text, home.anchor) ?? '', 'md')
  return parseImplements(text, kindOf(home.path))
}

// ── CLI:誰實作這條規則 ──
if (isDirectRun(import.meta.url)) {
  const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
  const who = process.argv.find((arg) => arg.startsWith('--who='))?.slice('--who='.length)
  if (!who) { console.error('用法:node scripts/lib/implements-trace.mjs --who=<canonical 檔>[#<段>]'); process.exit(2) }
  const { readdirSync, statSync } = await import('node:fs')
  const walk = (dir, out = []) => {
    let names; try { names = readdirSync(join(ROOT, dir)) } catch { return out }
    for (const name of names) {
      if (name === 'node_modules' || name === '.git' || name === 'retired' || name === 'tests') continue
      const rel = `${dir}/${name}`
      if (statSync(join(ROOT, rel)).isDirectory()) walk(rel, out)
      else out.push(rel)
    }
    return out
  }
  const files = [...walk('scripts'), ...walk(HOOKS_DIR), ...walk(SKILLS_DIR).filter((f) => /\/SKILL\.md$/.test(f) || KP_FILES.includes(f)), ...walk('.github/workflows')]
  const hits = []
  for (const file of files) {
    if (!/\.(?:mjs|sh|py|md|ya?ml)$/.test(file)) continue
    const text = readFileSync(join(ROOT, file), 'utf8')
    for (const d of parseImplements(text, kindOf(file)).decls) if (who.includes('#') ? d.ref === who : d.file === who) hits.push(`${file}:${d.line}  ${d.ref}「${d.quote}」`)
  }
  const registry = JSON.parse(readFileSync(join(ROOT, 'packages/design-system/ds-canonical/references/failure-class-registry.json'), 'utf8'))
  for (const row of registry.defenses ?? []) for (const d of parseImplements((row.implements ?? []).join('\n'), 'json').decls) {
    if (who.includes('#') ? d.ref === who : d.file === who) hits.push(`failure-class-registry.json ${row.id}  ${d.ref}「${d.quote}」`)
  }
  console.log(hits.length ? hits.join('\n') : `(沒有程式宣告實作 ${who})`)
  console.log(`共 ${hits.length} 處`)
  if (!existsSync(join(ROOT, who.split('#')[0]))) { console.error(`✗ ${who.split('#')[0]} 不存在`); process.exit(2) }
}
