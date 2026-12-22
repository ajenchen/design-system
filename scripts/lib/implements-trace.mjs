#!/usr/bin/env node
/**
 * 規則出處(`@implements`)—— 判定的唯一實作(純函式 + 讀檔;呼叫端 = scripts/gates/static/gate-reachability-invariant.mjs,PR CI 必過)。
 *
 * 規則住 rule-placement.md「觸發層級」落地「規則出處」與「規則出處的存量」(user 原話逐字在 governance/backlog/items.json BL-311 的 source);
 * 本檔只把它翻成機器判得出的幾條,不重寫規則。
 *
 * 宣告格式(唯一一種;寫在程式的註解行,.md 寫在 HTML 註解,清單列寫在 `implements` 字串陣列;引號一律用「」):
 *   @implements <canonical 檔>#<段落定位> 「<逐字引文>」 [value:<常數名>]
 *   段落定位 = 標記名(`<!-- 名:start -->`)/ M-rule 列(`M23`,表格第一格是 **M23** 的那一列)/ 標題開頭(到下一個同級以上標題)/ JSON 點分路徑(`k=v` 選陣列項)。
 *   value:<常數名> = 程式裡那個常數的值必須以獨立數字出現在引文裡(「程式的值 = 規則的值」)。
 * canonical = AGENTS.md、ds-canonical/rules|references|skills、*.spec.md、infra/governance 的 JSON contract、待辦與介面字串兩份 README(CANONICAL_PATTERNS)。
 *
 * 機器判(全部擋,沒有只印不擋的路徑):
 *   (a) 段落找得到、引文逐字在段裡;value:<常數名> 的值對得上引文裡的數字。
 *   (b) 防線(清單每一列、登記的 hook)沒有宣告 → 紅;scripts/gates 的閘、名字像閘的腳本沒有宣告 → 只准縮的名單。
 *   (h) 反方向:規則檔的每一段(標題自己的文字、每一列 M-rule)要嘛有宣告實作它(或它的上層標題),
 *       要嘛列在 failure-class-registry.json `textOnlyRules`(「只有文字、沒有機械面」+ 理由 + sha;**綁的是整段**:sha = 該段去掉空白後的 sha256 前 12 碼);兩者皆無 → 紅。
 *   (i) 接手不取代(meta-patterns M7 子規則「接手不取代」,BL-328):接手原本由 AI 或人照規則寫的產出的程式(產生器、骨架、自動填寫、
 *       只准 AI 填某一區的守門),在檔頭逐段宣告 `@takes-over <canonical 檔>#<段落定位>`(一行一段,定位同上)。被指到的段照
 *       (段很大、只有其中幾句管那份產出時,段後面空一格接「那幾句原文」,只逐句判那幾句;要從句首抄到句尾,不准只抄半句)
 *       sentence-segments.mjs 的 splitSentences 切句,每一個字(標點、空白、markdown 記號除外)都要落在某條 @implements 的引文
 *       (宣告的段 = 這一段或它的上層)或某筆 textOnlyRules 的 `quote`(= AI 仍要做,理由寫 AI 在產出的哪一區做)裡;
 *       沒落到的片段逐句列出、紅。被指到的段不吃 ruleCoveragePending 的豁免。
 *   (j) 絆線(字面代理):規則檔裡寫「由 `scripts/x.mjs` … 產生」的句子,x 要有 @takes-over 指到那一行所在的段(或上層);沒有 → 紅。
 *       只抓得到「規則明寫由某支腳本產生」這一型,沒明寫的靠每版覆蓋核對 A 題。
 *   (k) 改到就要判:PR 改到的規則段(加、改、刪一句,改標題,改 JSON 的任何一個值;跟合併基底比)。沒有宣告也沒列只有文字 → 紅;有宣告 → 列出這一段的全部實作,
 *       只多了句子時,每一支都在同一個 PR 改了判定或配對測試、新句子也有引文就過;其餘一律在 textOnlyRules 替這一段記一次 `rest` 判定
 *       (reason 要用「」引出改了的字,整句拿掉的要引出拿掉的字,第一次判也一樣;只有全新的段不必)。搬進沿革檔算拿掉。一段一次,不逐支寫(changedRuleUnits + judgeChangedRules)。
 * @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#規則出處的存量 「在 `ruleCoveragePending` 名單上的檔也不豁免」
 * @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#規則出處的存量 「四種都沒有 → 紅並指名那一句,也列出這一段的全部實作」
 * @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#規則出處的存量 「搬進沿革檔(historical-bugs、meta-pattern-history、governance/planning)算少了一句」
 *
 * 指令:
 *   node scripts/lib/implements-trace.mjs --who=<canonical 檔>[#<段>]     誰實作這條規則
 *   node scripts/lib/implements-trace.mjs --check-files=<檔>,<檔>          寫宣告時快速自驗(判定以 gate-reachability-invariant.mjs 為準;
 *                                                                          不寫宣告的資料檔 JSON 略過,見 declaresIn)
 *   node scripts/lib/implements-trace.mjs --judge=<canonical 檔>#<段> --reason=<理由>
 *                                                                          看過這一段的全部實作之後,在 textOnlyRules 記一次判定(有實作的段記 rest,
 *                                                                          沒有的記只有文字);sha 由它蓋,不手打
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDirectRun } from './direct-run.mjs'
import { splitNulPaths } from './git-nul-paths.mjs'
import { scriptPathsByName } from './script-placement.mjs'
import { hasWords, splitSentences, uncoveredSentences } from './sentence-segments.mjs'
import { maskComments } from './source-comments.mjs'

/** canonical 檔的範圍(任務規格:AGENTS.md、ds-canonical/rules|references|skills、*.spec.md、infra/governance 的 contract 檔)。 */
export const CANONICAL_PATTERNS = [
  /^AGENTS\.md$/,
  /^packages\/design-system\/ds-canonical\/(?:rules|references|skills)\/[^\0]+\.(?:md|json)$/,
  /(?:^|\/)[^/]+\.spec\.md$/,
  /^infra\/governance\/[^\0]+\.json$/,
  /^governance\/backlog\/README\.md$/, // 待辦正本的欄位規則只住這一份(BL-328:搬去別處就變兩份)
  /^packages\/design-system\/src\/lib\/i18n\/README\.md$/, // 介面字串的鍵與寫法只住這一份(BL-328:鍵表由 i18n-label-catalog.mjs 產)
]
export const isCanonicalPath = (path) => CANONICAL_PATTERNS.some((pattern) => pattern.test(path))
/** 沿革檔(經過、錨例、舊版原文):規則句搬進這裡 = 從規則裡拿掉,搬回規則 = 新規定,兩個方向都不算搬位置。 */
export const isHistoryPath = (path) => /(?:^|\/)(?:historical-bugs|meta-pattern-history)\.md$|^governance\/planning\//.test(path)

/** 反方向(h)要逐段數的規則檔;section = 只數那一段(含子段)。 */
export const RULE_FILES = [
  { file: 'AGENTS.md' },
  { file: 'packages/design-system/ds-canonical/rules/meta-patterns.md' },
  { file: 'packages/design-system/ds-canonical/rules/work-process.md' },
  { file: 'packages/design-system/ds-canonical/rules/spec-rules.md' },
  { file: 'packages/design-system/ds-canonical/rules/ui-development.md' },
  { file: 'packages/design-system/ds-canonical/rules/story-rules.md' },
  { file: 'packages/design-system/ds-canonical/rules/self-verify.md' },
  { file: 'packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md' },
  { file: 'packages/design-system/ds-canonical/skills/propose-options/SKILL.md', section: '回覆與決策頁紀律' },
]

/**
 * 反方向要查的規則檔 = RULE_FILES(寫死的骨幹)∪ 從目錄算出來的四族(2026-12-07 規格核對必修 2:新增一份規則檔要自動進來,不靠清單):
 *   rules/*.md、references/ 裡 rules 檔的正文(spec-rules.md / ui-dev-rules.md,rules 檔只指過去)、skills/<名>/SKILL.md、任何 *.spec.md(packages/design-system/src)。
 * 既有、還沒逐段判完的檔由呼叫端的名單擋著(gate-reachability-baseline.json ruleCoveragePending);名單外的檔 = 新增 → 照常判。
 * @param {string} root
 * @param {(dir: string) => string[]} [listFiles] 回傳 dir 底下(遞迴)的相對路徑;selftest 注入
 */
export function discoverRuleFiles(root, listFiles = (dir) => { try { return readdirSync(join(root, dir), { recursive: true }).map(String) } catch { return [] } }) {
  const found = new Set(RULE_FILES.filter((entry) => !entry.section).map((entry) => entry.file))
  const out = [...RULE_FILES]
  const add = (file) => { if (!found.has(file)) { found.add(file); out.push({ file }) } }
  const DSC = 'packages/design-system/ds-canonical'
  for (const f of listFiles(`${DSC}/rules`).filter((f) => /^[^/]+\.md$/.test(f)).sort()) add(`${DSC}/rules/${f}`)
  for (const f of listFiles(`${DSC}/references`).filter((f) => /^[^/]+-rules\.md$/.test(f)).sort()) add(`${DSC}/references/${f}`)
  for (const f of listFiles(`${DSC}/skills`).filter((f) => /^[^/]+\/SKILL\.md$/.test(f)).sort()) add(`${DSC}/skills/${f}`)
  for (const f of listFiles('packages/design-system/src').filter((f) => /\.spec\.md$/.test(f) && !f.includes('node_modules')).sort()) add(`packages/design-system/src/${f}`)
  return out
}

/**
 * (j)絆線掃的檔(BL-328 / G-29「明寫了、但那份規則檔不在檢查掃的名單裡」「規則住在記憶檔或待辦 README」):
 * 規則檔(discoverRuleFiles)之外,AGENTS.md、ds-canonical 的 rules / references / skills 底下所有 .md(含子資料夾)、
 * 待辦 README、記憶檔也掃 ——「由 scripts/x 產生」寫在哪一份都算接手;寫在非 canonical 檔的,要先把規則搬進 canonical。
 * JSON 不掃(例:principle-dim-map.json 的 note 是改動紀錄,規則住在它指的 SKILL)。
 */
export function tripwireFiles(root, listFiles = (dir) => { try { return readdirSync(join(root, dir), { recursive: true }).map(String) } catch { return [] } }) {
  const out = discoverRuleFiles(root, listFiles)
  const found = new Set(out.filter((entry) => !entry.section).map((entry) => entry.file))
  const add = (file) => { if (!found.has(file)) { found.add(file); out.push({ file }) } }
  const DSC = 'packages/design-system/ds-canonical'
  add('AGENTS.md')
  for (const dir of ['rules', 'references', 'skills']) for (const f of listFiles(`${DSC}/${dir}`).filter((f) => /\.md$/.test(f)).sort()) add(`${DSC}/${dir}/${f}`)
  add('governance/backlog/README.md')
  for (const f of listFiles('governance/memory').filter((f) => /^[^/]+\.md$/.test(f)).sort()) add(`governance/memory/${f}`)
  return out
}

const DECL = /@implements\s+([^\s#「]+)#([^「\n]+?)\s*「(.*)」(?:\s+value:([A-Za-z_$][\w$]*))?/
/**
 * 這支程式說得出「不對」嗎(看去掉註解的程式碼):會丟錯、會用斷言或 fail、會以非 0 結束、有 `--check` 或 `--selftest` 模式,
 * 或它是薄殼(只叫別的程式跑、自己不印也不寫檔)—— 任一種就是會判對錯 = 檢查。都沒有 = 它只產出或印東西 → 工具,不必宣告規則出處。
 * 寧可多認成檢查:拿 process 的方式認不得(方括號、解構、改名)也算檢查,不因為換個寫法就變工具。兩面的例子在閘的 --selftest。
 */
const SAYS_WRONG = [
  /\bthrow\b/, /\bPromise\.reject\b/, /\bassert\w*\b/, /\bfail\w*\s*\(/, /--(?:check|selftest)\b/,
  /\bprocess\s*\??\.\s*(?:abort|kill|reallyExit)\b/,
  /\bprocess\s*\??\.\s*exit\b(?!\s*\(\s*0?\s*\))/,
  /\bprocess\s*(?:\?\.\s*)?\[/, /\}\s*=\s*process\b/, /\bfrom\s*['"](?:node:)?process['"]/,
  /\bexitCode\s*=(?!=|\s*0\s*(?:[;\n}]|$))/, /\bexitCode\s*(?:\|\||\?\?|&&|[-+|])=/, /\bexitCode\s*:/,
  /^\s*import\s*['"]\.{1,2}\//m, /\bstdio:\s*['"]inherit['"]/,
]
const SPEAKS = /\bconsole\s*\.|\bprocess\s*\.\s*std(?:out|err)\b|\b(?:write|append|copy|cp|rename)\w*\s*\(/
export function saysWrong(source) {
  const code = maskComments(String(source ?? ''), { kind: 'ts' })
  return SAYS_WRONG.some((pattern) => pattern.test(code)) || !SPEAKS.test(code)
}

export const squash = (text) => String(text ?? '').replace(/\s+/g, '')
// 規則段落裡提到的腳本路徑先收成檔名形(scripts/<分類子資料夾>/x.mjs → scripts/x.mjs;身分 = 檔名、同名不准重複):
// 腳本搬子資料夾不是規則改了,不該讓宣告這段的實作全部變舊(BL-315 一次搬 751 支時 306 筆宣告會一起紅)
const SCRIPT_SUBDIR = /scripts\/(?:(?:gates|tools|generators|data|tests)(?:\/[a-z]+)*\/)(?=[A-Za-z0-9._-]+\.[a-z]+\b)/g
const SCRIPT_REL = /^scripts\/(?:(?:gates|tools|generators|data|tests)(?:\/[a-z]+)*\/)?[^/]+\.mjs$/
let scriptPathMap = null
/** check:gate/<名> 的檔:閘住 scripts/ 哪個子資料夾都行(scripts/lib/script-placement.mjs 的 scriptPathsByName);找不到照舊回第一層路徑 */
const scriptPathByName = (name) => {
  if (!scriptPathMap) { try { scriptPathMap = scriptPathsByName(resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')) } catch { scriptPathMap = new Map() } }
  return scriptPathMap.get(name) ?? `scripts/${name}`
}
// 「檔名:行號」只換行號也不是規則改了:行號對不對由 owner-claims-invariant.mjs C6 守、--fix-moved-cites 一次搬,
// 搬完不該讓引用它的每一段都要重判(0.1.0-beta.168 實測:搬 52 處行號,兩段規則被判成「規則改了」)。換檔名、加減引用照舊算改。
const CITE_LINE = /(\.(?:mjs|cjs|js|tsx?|css|sh|py|md|json|ya?ml)):\d+(?:[-–]\d+)?(?:[,、/]\d+(?:[-–]\d+)?)*/g
export const scriptPathInvariant = (text) => String(text ?? '').replace(SCRIPT_SUBDIR, 'scripts/').replace(CITE_LINE, '$1')
export const hashSection = (section) => createHash('sha256').update(squash(scriptPathInvariant(section))).digest('hex').slice(0, 12)

/** 一行是不是註解行(只有註解行裡的宣告算數;程式字串裡的範例、夾具不算)。 */
const commentLine = (line, kind) => {
  const t = line.trimStart()
  if (kind === 'md') return t.includes('<!--')
  if (kind === 'json') return true
  if (kind === 'js') return /^(?:\/\/|\/\*|\*)/.test(t)
  return t.startsWith('#') // sh / py / yml
}
export const kindOf = (path) => (/\.(?:mjs|cjs|js|ts)$/.test(path) ? 'js' : /\.md$/.test(path) ? 'md' : /\.json$/.test(path) ? 'json' : 'sh')

/** JSON 只有防線清單的列會寫宣告(每一列的 `implements`,PR CI 掃的也只有這一份);待辦正本、帳本這些資料檔裡的字樣是別人的引文(BL-771)。 */
export const declaresIn = (path) => kindOf(path) !== 'json' || /(?:^|\/)failure-class-registry\.json$/.test(path)

/**
 * 讀出一段文字裡的宣告。
 * @returns {{ decls: {file, anchor, quote, value, ref, line}[] }}
 */
export function parseImplements(text, kind = 'js') {
  const decls = []
  String(text ?? '').split('\n').forEach((line, index) => {
    if (!line.includes('@implements') || !commentLine(line, kind)) return
    const m = DECL.exec(line)
    if (!m) return
    const [, file, anchorRaw, quote, value] = m
    const anchor = anchorRaw.trim()
    decls.push({ file, anchor, quote, value: value ?? null, ref: `${file}#${anchor}`, line: index + 1 })
  })
  return { decls }
}

const ROW_ID = /^\|\s*\*\*(M\d+)\*\*\s*\|/
/** markdown 的標題 / M-rule 列大綱(略過程式碼框裡的)。 */
export function markdownOutline(text) {
  const lines = String(text ?? '').split('\n')
  const headings = []
  const rows = []
  let fence = false
  // 檔頭 `---` 圈住的是 YAML,裡面的 `#` 是註解不是標題
  const front = lines[0] === '---' ? lines.indexOf('---', 1) : -1
  lines.forEach((line, i) => {
    if (i <= front) return
    if (/^\s*(?:```|~~~)/.test(line)) { fence = !fence; return }
    if (fence) return
    const h = /^(#{1,6})\s+(.*)$/.exec(line)
    if (h) { headings.push({ level: h[1].length, title: h[2], start: i }); return }
    const r = ROW_ID.exec(line)
    if (r) rows.push({ id: r[1], start: i, end: i + 1 })
  })
  for (let k = 0; k < headings.length; k += 1) {
    const h = headings[k]
    h.ownEnd = k + 1 < headings.length ? headings[k + 1].start : lines.length
    const next = headings.slice(k + 1).find((x) => x.level <= h.level)
    h.end = next ? next.start : lines.length
  }
  return { lines, headings, rows }
}

/** anchor 在 markdown 裡指的行範圍 [start, end):標記 → M-rule 列 → 標題開頭(到下一個同級以上標題;同名標題用 `上層標題 > 標題` 分,headingRef 產生)。 */
export function markdownRange(text, anchor) {
  const src = String(text ?? '')
  const lines = src.split('\n')
  const startMarker = lines.findIndex((line) => line.includes(`<!-- ${anchor}:start -->`))
  if (startMarker >= 0) {
    const endMarker = lines.findIndex((line, i) => i > startMarker && line.includes(`<!-- ${anchor}:end -->`))
    return endMarker >= 0 ? { start: startMarker, end: endMarker, kind: 'marker' } : null
  }
  const outline = markdownOutline(src)
  const row = outline.rows.find((r) => r.id === anchor.trim())
  if (row) return { start: row.start, end: row.end, kind: 'row' }
  const find = (title, scope = null) => {
    const want = squash(title)
    return want && outline.headings.find((h) => (!scope || (h.start > scope.start && h.start < scope.end)) && squash(h.title).startsWith(want))
  }
  const heading = find(anchor) || (anchor.includes(' > ') && anchor.split(' > ').reduce((scope, title) => scope && find(title, scope === true ? null : scope), true))
  return heading ? { start: heading.start, end: heading.end, kind: 'heading' } : null
}

/** 一個標題的定位字:同名(或開頭相同)的前面已經有一個 → 往上加一層 `上層標題 > 標題`,直到指得回自己(不然後面那段沒辦法單獨判)。 */
function headingRef(text, headings, h) {
  let anchor = h.title.trim()
  for (let at = h; at && markdownRange(text, anchor)?.start !== h.start;) {
    const level = at.level
    at = headings.filter((x) => x.start < at.start && x.level < level).at(-1)
    if (at) anchor = `${at.title.trim()} > ${anchor}`
  }
  return anchor
}

export function markdownSection(text, anchor) {
  const range = markdownRange(text, anchor)
  return range ? String(text).split('\n').slice(range.start, range.end).join('\n') : null
}

/** JSON 檔裡 anchor(`a.b.k=v.c`)指到的值;不是 JSON 或走不到 → undefined。 */
function jsonNode(text, anchor) {
  let node
  try { node = JSON.parse(text) } catch { return undefined }
  for (const segment of anchor.split('.').filter(Boolean)) {
    const select = /^([^=]+)=(.*)$/.exec(segment)
    if (select && Array.isArray(node)) node = node.find((item) => item && String(item[select[1]]) === select[2])
    else if (node && typeof node === 'object') node = node[segment]
    else node = undefined
    if (node === undefined) return undefined
  }
  return node
}

/**
 * anchor 底下每一個值,連同它的鍵路徑(改到就要判 (k) 用)。`true`、`3` 這種值到處都有,只比值看不出改了,要連鍵一起比。
 * 陣列裡的物件用它第一個字串欄位認(`[id=merge]`),其餘的陣列項寫 `[]`:插一項不會讓後面每一項都算改了。
 * @returns {{ path: string, value: string }[]|null}
 */
export function jsonLeaves(text, anchor) {
  const node = jsonNode(text, anchor)
  if (node === undefined) return null
  const out = []
  const nameOf = (item) => { const hit = item && typeof item === 'object' && !Array.isArray(item) && Object.entries(item).find(([, v]) => typeof v === 'string' && v); return hit ? `[${hit[0]}=${hit[1]}]` : '[]' }
  const visit = (value, path) => {
    const children = Array.isArray(value) ? value.map((item) => [`${path}${nameOf(item)}`, item]) : value && typeof value === 'object' ? Object.entries(value).map(([key, child]) => [path ? `${path}.${key}` : key, child]) : null
    if (children?.length) children.forEach(([at, child]) => visit(child, at))
    else out.push({ path, value: children ? (Array.isArray(value) ? '[]' : '{}') : String(value) })
  }
  visit(node, '')
  return out
}

/** JSON 檔裡 anchor(`a.b.k=v.c`)底下所有字串值與鍵,以 \0 隔開(引文不得跨兩個值)。 */
export function jsonSection(text, anchor) {
  const node = jsonNode(text, anchor)
  if (node === undefined) return null
  const out = []
  const visit = (value) => {
    if (typeof value === 'string') out.push(value)
    else if (Array.isArray(value)) value.forEach(visit)
    else if (value && typeof value === 'object') for (const [key, child] of Object.entries(value)) { out.push(key); visit(child) }
    else if (value !== null && value !== undefined) out.push(String(value))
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
export const quoteInSection = (section, quote) => squash(quote).length > 0 && section.split('\0').some((part) => squash(part).includes(squash(quote)))

/** 程式裡常數的值:`const NAME = 2` / `NAME=2`(sh);值是另一個常數名就在同檔再找一層。 */
export function constantValue(text, name) {
  const src = String(text ?? '')
  const pick = (id) => new RegExp(`(?:^|[\\s;{(])(?:export\\s+)?(?:const|let|var|readonly)?\\s*${id}\\s*=\\s*(-?\\d[\\d_]*(?:\\.\\d+)?|[A-Za-z_$][\\w$]*)\\b`, 'm').exec(src)?.[1]
  let value = pick(name)
  if (value && /^[A-Za-z_$]/.test(value)) value = pick(value)
  return value && /^-?\d/.test(value) ? value.replace(/_/g, '') : null
}
// 獨立數字:前後不接英數字(「T3」「v2」「beta.161」裡的數字不是規則的值)
// 「這個數在不在這一句裡」只有這一支(與 trig2c 包 gate 的 quoteHasValue 逐字同義;合回時 gate 改 import 這支,不留兩份 —— 規格核對 §5):
// 前面不接英數字或小數點(T3、v2、beta.161 裡的數字不算)、後面不接數字或小數(1.25 裡沒有 1;單位字可以緊接,50ms、32KiB);
// 0–10 的整數也認中文數字(「連續兩次」)。gate 的 @value-source 判定 import 這一支(0.1.0-beta.161 合回時併成一份)。
// 分工:@implements 綁「程式實作哪一段」(那一段改了就要判);常數的值綁句子一律優先 @value-source(gate 驗那一句逐字在檔裡恰好一次、句裡有這個數,
// 規則檔、實測紀錄、schema、token 都可以);value: 只留給 @value-source 掃不到的常數(例:值是別名運算式的 SHOULD_FIRE_MIN)。同一個常數只留一種標記。
const CJK_NUMERAL = '零〇一二兩三四五六七八九十百千萬'
const CJK_DIGIT = ['零〇', '一', '二兩', '三', '四', '五', '六', '七', '八', '九', '十']
export const quoteHasValue = (quote, value) => {
  const text = String(quote ?? '')
  if (new RegExp(`(?<![\\w.])${String(value).replace('.', '\\.')}(?!\\d|\\.\\d)`).test(text)) return true
  const n = Number(value)
  return Number.isInteger(n) && n >= 0 && n <= 10 && new RegExp(`(?<![${CJK_NUMERAL}])[${CJK_DIGIT[n]}](?![${CJK_NUMERAL}])`).test(text)
}
const hasNumber = (text, value) => quoteHasValue(text, value)

/**
 * (a)判一組程式的宣告。
 * @param {{ program: string, decls: object[], text?: string }[]} programs   text = 程式原文(value: 用)
 * @param {(path: string) => string|null} readCanonical
 * @returns {{ errors: {program, ref, message}[], byRef: Map<string,string[]> }}
 */
export function verifyDeclarations(programs, readCanonical) {
  const byRef = new Map()
  for (const { program, decls } of programs) for (const d of decls) {
    if (!byRef.has(d.ref)) byRef.set(d.ref, [])
    if (!byRef.get(d.ref).includes(program)) byRef.get(d.ref).push(program)
  }
  const errors = []
  const cache = new Map()
  const read = (file) => { if (!cache.has(file)) cache.set(file, readCanonical(file)); return cache.get(file) }
  const all = (ref) => (byRef.get(ref) ?? []).join('、')
  for (const { program, decls, text: programText } of programs) for (const d of decls) {
    const where = `${program}:${d.line ?? '?'}`
    if (d.file === program || program.startsWith(`${d.file}#`)) { errors.push({ program, ref: d.ref, message: `${where} 引的是自己 —— 程式引自己的文字證明不了它實作哪條規則,改引上游的 canonical` }); continue }
    if (!isCanonicalPath(d.file)) { errors.push({ program, ref: d.ref, message: `${where} @implements 指的 ${d.file} 不是 canonical 檔(AGENTS.md / ds-canonical rules|references|skills / *.spec.md / infra/governance 的 JSON / governance/backlog/README.md)` }); continue }
    const text = read(d.file)
    if (text === null) { errors.push({ program, ref: d.ref, message: `${where} @implements 指的 ${d.file} 不存在;宣告這段的全部實作:${all(d.ref)}` }); continue }
    const section = sectionOf(text, d.file, d.anchor)
    if (section === null) { errors.push({ program, ref: d.ref, message: `${where} 在 ${d.file} 找不到段落「${d.anchor}」(標題改名 / 搬家沒同步);宣告這段的全部實作:${all(d.ref)}` }); continue }
    if (!quoteInSection(section, d.quote)) { errors.push({ program, ref: d.ref, message: `${where} 引文「${d.quote}」不在 ${d.ref} 目前的內容裡 —— 規則改了;宣告這段的全部實作:${all(d.ref)}` }); continue }
    if (d.value) {
      const value = constantValue(programText, d.value)
      if (value === null) errors.push({ program, ref: d.ref, message: `${where} value:${d.value} 在程式裡找不到數字常數 —— 讀不到程式的值就比不了規則的值` })
      else if (!hasNumber(d.quote, value)) errors.push({ program, ref: d.ref, message: `${where} 程式的 ${d.value} = ${value},但規則引文「${d.quote}」裡沒有這個數 —— 程式的值 ≠ 規則的值` })
    }
  }
  return { errors, byRef }
}

/** 行尾註解:`#`(sh / py)前面是行首或空白才算(`${#x}`、`$#` 不算);js 整份交給 source-comments.mjs(logicOf),字串裡的「 // 」不算註解。 */
const trailingComment = (line, kind) => (kind === 'md' ? line.replace(/<!--.*?-->/g, '') : line.replace(/(^|\s)#.*$/, '$1'))

/**
 * 程式的「判定」部分:去掉註解行、宣告行、行尾註解、空行,再去掉所有空白。
 * 只動空白 / 空行 / 註解 / 引文 / 雜湊 → 結果不變(2026-12-07 規格核對必修 1:多一個空行、行尾多一個空白、
 * 行尾註解改字、配對測試多一行註解,舊判法都當成「改了判定」放行)。
 */
export function logicOf(text, kind) {
  if (kind === 'json') return ''
  if (kind === 'js') return squash(maskComments(String(text ?? ''), { kind: 'ts' }).split('\n').filter((line) => !line.includes('@implements')).join('\n'))
  const lines = String(text ?? '').split('\n')
  const kept = kind === 'md'
    ? lines.filter((line) => !line.includes('@implements'))
    : lines.filter((line) => !commentLine(line, kind) && !line.includes('@implements'))
  return squash(kept.map((line) => trailingComment(line, kind)).join('\n'))
}

/** 理由裡的「」引文。 */
const quotesIn = (reason) => [...String(reason ?? '').matchAll(/「([^「」]+)」/g)].map((m) => squash(m[1])).filter(Boolean)

/** 判定的理由有沒有引得出這段改了什麼:至少一段「」引文只出現在新版或只出現在舊版。只寫「看過了」「不用改」不算。 */
export function reasonCitesChange(reason, before, after) {
  const b = squash(before)
  const a = squash(after)
  return quotesIn(reason).some((q) => a.includes(q) !== b.includes(q))
}

/**
 * textOnlyRules 綁的「單位自己的文字」:標題 = 標題行到下一個任何級標題(扣掉 M-rule 列,列是自己的單位);
 * 其餘定位(標記 / M-rule 列 / JSON)= sectionOf。不綁整棵子樹:子段改了不該讓「上層只有文字」那筆跟著重判。
 */
export function ownSection(text, file, anchor) {
  if (!/\.md$/.test(file)) return sectionOf(text, file, anchor)
  const range = markdownRange(text, anchor)
  if (!range) return null
  if (range.kind !== 'heading') return sectionOf(text, file, anchor)
  const outline = markdownOutline(text)
  const heading = outline.headings.find((h) => h.start === range.start)
  const rowLines = new Set(outline.rows.map((r) => r.start))
  return outline.lines.slice(heading.start, heading.ownEnd).filter((line, k) => !rowLines.has(heading.start + k)).join('\n')
}

/** add-reciprocal-pointers.mjs 維護的「## 被引用(auto-maintained…)」段標題(反方向不把它當規則段) */
export const AUTO_MAINTAINED_HEADING = /^被引用\(auto-maintained/

/**
 * (h)反方向:規則檔每一段的覆蓋。單位 = 標題自己的文字(到下一個任何級的標題,扣掉 M-rule 列)、每一列 M-rule。
 * 標題單位由「宣告 / textOnly 指到它或它的上層標題」覆蓋;M-rule 列只由指到那一列的覆蓋(上層標題不代表每一條 M-rule 都有實作)。
 * @param {{ file: string, section?: string }[]} ruleFiles
 * @param {(path:string)=>string|null} read
 * @param {Set<string>} coveredRefs  宣告的 ref(`檔#定位`;宣告上層標題 = 涵蓋底下各段;子段改到時 (k) 一樣列出宣告上層的實作)
 * @param {Set<string>} textOnlyRefs  textOnlyRules 的 ref —— 只涵蓋它指的那一段自己(sha 只綁該段自己的文字,不能替底下新增的段作保)
 * @returns {{ units: {ref, file, kind}[], uncovered: string[] }}
 */
export function ruleCoverage(ruleFiles, read, coveredRefs, textOnlyRefs = new Set()) {
  const { units, missing } = ruleUnits(ruleFiles, read, coveredRefs, textOnlyRefs)
  return { units: units.map(({ ref, file, kind }) => ({ ref, file, kind })), uncovered: [...missing, ...units.filter((u) => !u.by).map((u) => u.ref)] }
}

/**
 * 反方向的單位與它的著落(ruleCoverage、(k) 改到就要判、半守句數共用這一份,不各算一次)。
 * 單位 = 標題自己的文字(到下一個任何級標題,扣掉 M-rule 列)/ 每一列 M-rule;own = 單位自己的文字(同 ownSection)。
 * by = 'implements'(有宣告實作它或它的上層標題;列只認指到那一列的)/ 'textOnly'(textOnlyRefs 指到這一段自己)/ null(沒著落)。
 * 沒有本文的標題不是單位(沒有字要著落),另放 bare:本文被清空的段、底下整段被拿掉的上層靠它找得到人判(changedRuleUnits)。
 * @returns {{ units: { ref, file, kind, start, ownEnd, own, by }[], bare: units 同形(只有 heading), missing: string[] }}
 */
export function ruleUnits(ruleFiles, read, coveredRefs, textOnlyRefs = new Set()) {
  const units = []
  const bare = []
  const missing = []
  for (const { file, section } of ruleFiles) {
    const text = read(file)
    if (text === null) { missing.push(`${file}(檔案不存在)`); continue }
    const outline = markdownOutline(text)
    const scope = section ? markdownRange(text, section) : { start: 0, end: outline.lines.length }
    if (!scope) { missing.push(`${file}#${section}(段落不存在)`); continue }
    const resolve = (refs, textOnly) => [...refs].filter((ref) => ref.startsWith(`${file}#`)).map((ref) => ({ ref, textOnly, range: markdownRange(text, ref.slice(file.length + 1)) })).filter((x) => x.range)
    const implRanges = resolve(coveredRefs, false)
    const textRanges = resolve(textOnlyRefs, true)
    const rowLines = new Set(outline.rows.map((r) => r.start))
    for (const h of outline.headings) {
      if (h.start < scope.start || h.start >= scope.end) continue
      // add-reciprocal-pointers.mjs 自動維護的「被引用」清單不是規則(內容只取決於誰指向本檔;同 _size_budget.sh 量手寫量時扣掉它)
      if (AUTO_MAINTAINED_HEADING.test(h.title.trim())) continue
      const ownLines = outline.lines.slice(h.start, h.ownEnd).filter((line, i) => !rowLines.has(h.start + i))
      const hasBody = ownLines.slice(1).some((line) => line.trim() && !/^\s*<!--.*-->\s*$/.test(line))
      const encloses = ({ range }) => range.kind !== 'row' && range.start <= h.start && h.ownEnd <= range.end
      const by = implRanges.some(encloses) ? 'implements' : textRanges.some(({ range }) => range.kind !== 'row' && range.start === h.start) ? 'textOnly' : null
      ;(hasBody ? units : bare).push({ ref: `${file}#${headingRef(text, outline.headings, h)}`, file, kind: 'heading', level: h.level, start: h.start, ownEnd: h.ownEnd, own: ownLines.join('\n'), by })
    }
    for (const r of outline.rows) {
      if (r.start < scope.start || r.start >= scope.end) continue
      const at = ({ range }) => range.kind === 'row' && range.start === r.start
      const by = implRanges.some(at) ? 'implements' : textRanges.some(at) ? 'textOnly' : null
      units.push({ ref: `${file}#${r.id}`, file, kind: 'row', start: r.start, ownEnd: r.end, own: outline.lines[r.start], by })
    }
  }
  return { units, bare, missing }
}
/** 改到就要判(k)看的單位:全部單位 + 有宣告實作、但沒有本文的標題(本文清空照樣要判;沒有人宣告的沒有字可判,不進來)。 */
export const judgedUnits = ({ units, bare }) => [...units, ...bare.filter((unit) => unit.by === 'implements')]

// ── 改到就要判(k);半守的句子(rule-placement.md「規則出處的存量」)──
/** 一個單位的句子(splitSentences;標題行、整行 HTML 註解不算,只留有字的;JSON 段每個值各自切)。比對前先做 scriptPathInvariant(腳本搬子資料夾不是規則改了)。 */
export function unitSentences(own) {
  return String(own ?? '').split('\0').flatMap((part) =>
    splitSentences(part.split('\n').filter((line) => !/^\s*#{1,6}\s/.test(line) && !/^\s*<!--.*-->\s*$/.test(line)).join('\n'))).filter(hasWords)
}
const squashInv = (text) => squash(scriptPathInvariant(text))
const refParts = (ref) => { const at = String(ref).indexOf('#'); return { file: String(ref).slice(0, at), anchor: String(ref).slice(at + 1) } }

/** 宣告指到、但 ruleUnits 的規則檔清單沒收的段:其他 canonical .md 的標題段、段落標記圈住的段、JSON contract 的段。形狀同 ruleUnits 的 unit。 */
export function extraDeclaredUnits(ruleFiles, decls, read) {
  const listed = new Set(ruleFiles.filter((entry) => !entry.section).map((entry) => entry.file))
  const refs = new Map(decls.map((d) => [d.ref, d]))
  const otherMd = [...new Set(decls.filter((d) => /\.md$/.test(d.file) && !listed.has(d.file) && read(d.file) !== null).map((d) => d.file))]
  const out = judgedUnits(ruleUnits(otherMd.map((file) => ({ file })), read, new Set(refs.keys()))).filter((unit) => unit.by === 'implements')
  for (const [ref, { file, anchor }] of refs) {
    const text = read(file)
    if (text === null) continue
    if (/\.json$/.test(file)) {
      const own = jsonSection(text, anchor)
      if (own !== null) out.push({ ref, file, kind: 'json', start: -1, ownEnd: -1, own, by: 'implements' })
      continue
    }
    const range = markdownRange(text, anchor)
    if (range?.kind === 'marker') out.push({ ref, file, kind: 'marker', start: range.start, ownEnd: range.end, own: sectionOf(text, file, anchor), by: 'implements' })
  }
  return out
}

/** 標題行的字(不含井字號);不是標題 → ''。 */
const titleOf = (own) => /^\s*#{1,6}\s+(.*)$/.exec(String(own ?? '').split('\n')[0])?.[1].trim() ?? ''
/** 兩份清單的差(照 key 算次數):a 有、b 沒有(或次數比較少)的那幾筆。 */
function extraOf(a, b) {
  const left = new Map()
  for (const { key } of b) left.set(key, (left.get(key) ?? 0) + 1)
  return a.filter(({ key }) => { const n = left.get(key) ?? 0; if (n) left.set(key, n - 1); return !n })
}
/** 一筆的字拆成詞(英數一串算一個,24 → 240 是換掉、不是加字),照順序看舊的是不是整個還在新的裡 —— 是 = 這一句只加了字。 */
const wordsIn = (key) => key.match(/[A-Za-z0-9_.]+|[\s\S]/gu) ?? []
const onlyExtended = (was, now) => { let at = 0; const old = wordsIn(was); for (const word of wordsIn(now)) if (at < old.length && word === old[at]) at += 1; return at === old.length }
/** 真的有字被拿掉的那幾筆:句子中間只插了字的不算少,那是多了。 */
const trulyRemoved = (removed, added) => removed.filter((gone) => !added.some((next) => onlyExtended(gone.key, next.key)))
/** 整句拿掉的那幾筆:少了的句子裡,找不到一句新的跟它相似(相鄰兩字的重疊過半)—— 找得到的是改寫,一句新的只配一句舊的。
 *  只削掉前頭或後頭、剩下過半原樣留著的(kept = 這一段現在的每一句)也不算整句拿掉。 */
const droppedOf = (removed, added, kept) => {
  const pairs = (key) => [...key].slice(1).map((char, i) => ({ key: [...key][i] + char }))
  const left = added.map(({ key }) => pairs(key))
  return removed.filter((gone) => {
    if (kept.some(({ key }) => gone.key.includes(key) && key.length * 2 >= gone.key.length)) return false
    const mine = pairs(gone.key)
    const best = left.map((next, at) => ({ at, share: (mine.length - extraOf(mine, next).length) / Math.max(1, (mine.length + next.length) / 2) })).sort((a, b) => b.share - a.share)[0]
    if (!best || best.share < 0.5) return true
    left.splice(best.at, 1)
    return false
  })
}
/** 一段 JSON 的比對單位:有字的字串值切句(sentence = 引文蓋得到的那一句),其餘(布林、數字、空值)整個算一筆。 */
const jsonPieces = (leaves) => leaves.flatMap(({ path, value }) => {
  const at = path && path !== '[]' ? `${path} = ` : ''
  const split = splitSentences(value).filter(hasWords)
  const scalar = !split.length || /^(?:true|false|null|-?\d+(?:\.\d+)?)$/.test(value)
  return (scalar ? [value] : split).map((part) => ({ key: `${path}\0${squashInv(part)}`, text: `${at}${part}`, ...(scalar ? {} : { sentence: part }) }))
})

/**
 * PR 改到的規則單位:跟合併基底比,這個單位多了哪幾句(added)、少了哪幾句(removed)。
 * - markdown:多 / 少都對「這個 PR 改到的 canonical 檔整批」比:只改空白、搬到別段或別份規則檔、腳本搬子資料夾都不算;搬進沿革檔算拿掉(isHistoryPath)。
 *   登記簿不進這一批:判定的理由會照抄拿掉的那一句,算進來就變成「還在」。
 * - 句子中間只插了字 → 只算多了;有字被換掉或拿掉 → 兩邊都算。
 * - 標題的字也是規則:標題改了 = 少了舊標題、多了新標題。改名前是哪一段 = 同一份檔裡已經不在的段、跟這段共用句子最多的那一段。
 * - 標題還在、本文清空:照樣是這一段自己少了那幾句(units 帶 judgedUnits 的 bare)。
 * - 整個子段拿掉:少掉的句子掛到還在的、最近一層有人宣告的上層(那個標題自己有沒有本文都算);直接指那一段的宣告由 (a) 找不到段落紅。
 *   上層沒有人宣告、掛不上去的放 vanished(vanishedRules 列出原本有人實作的那幾段,只印不擋)。
 * - JSON:用「鍵路徑 + 值」比(jsonLeaves),布林、數字、空值也算。
 * readBase(檔) = null → 新檔,整份都算多的。
 * @param {{ ref, file, kind, start, ownEnd, own, by }[]} units  judgedUnits(ruleUnits(…)) + extraDeclaredUnits 的結果
 * @returns {{ changed: { unit, added: { key, text, sentence? }[], removed: { key, text }[], dropped: 整句拿掉的(removed 裡不是改寫的), before: string, after: string, isNew: boolean }[], vanished: { unit, lost: number }[] }}
 *   before / after = 理由的引文拿來比的整段字(JSON 是每一行「鍵路徑 = 值」);isNew = 合併基底沒有這一段、每一句都是新的
 */
export function changedRuleUnits(units, readBase, changedFiles, read) {
  const flat = (file, text) => (text === null || text === undefined ? '' : squashInv(/\.json$/.test(file) ? jsonSection(text, '') ?? '' : text))
  const corpora = new Map()
  const corpus = (which, history) => {
    const key = `${which}/${history}`
    if (!corpora.has(key)) corpora.set(key, [...changedFiles].filter((f) => isCanonicalPath(f) && f !== REGISTRY_FILE && (history || !isHistoryPath(f))).map((f) => flat(f, (which === 'base' ? readBase : read)(f))).join('\0'))
    return corpora.get(key)
  }
  const sentencesOf = (own) => unitSentences(own).map((sentence) => ({ key: squashInv(sentence), text: sentence, sentence }))
  // 一份 markdown 的合併基底:每一段的字、head 已經沒有的段(改名或刪掉)
  const headRefs = byFileOf(units)
  const bases = new Map()
  const baseOf = (file) => {
    if (!bases.has(file)) {
      const text = readBase(file)
      const { units: list, bare } = text === null || text === undefined ? { units: [], bare: [] } : ruleUnits([{ file }], () => text, new Set())
      const owns = new Map()
      for (const base of list) owns.set(base.ref, `${owns.has(base.ref) ? `${owns.get(base.ref)}\n` : ''}${base.own}`)
      const here = new Set(headRefs.get(file).map((unit) => unit.ref))
      const headings = [...list, ...bare].filter((base) => base.kind === 'heading').sort((a, b) => a.start - b.start)
      bases.set(file, { headings, owns, gone: new Map(list.filter((base) => base.kind === 'heading' && !here.has(base.ref)).map((base) => [base.ref, base])) })
    }
    return bases.get(file)
  }
  const markdownUnits = units.filter((unit) => changedFiles.has(unit.file) && (unit.kind === 'heading' || unit.kind === 'row'))
  const renamedFrom = new Map() // head 單位 → 改名前的那一段
  for (const unit of markdownUnits) {
    const base = baseOf(unit.file)
    if (unit.kind !== 'heading' || base.owns.has(unit.ref)) continue
    const mine = new Set(sentencesOf(unit.own).map(({ key }) => key))
    const shared = [...base.gone.values()].map((old) => ({ old, n: sentencesOf(old.own).filter(({ key }) => mine.has(key)).length })).filter(({ n }) => n).sort((a, b) => b.n - a.n)[0]
    if (shared) renamedFrom.set(unit, shared.old)
  }
  const orphaned = new Map() // head 單位 → 底下整段拿掉的那幾段
  const vanished = []
  const lostOf = (own, history) => sentencesOf(own).filter(({ key }) => !corpus('head', history).includes(key))
  for (const [file, { headings, gone }] of bases) {
    const renamed = new Map([...renamedFrom].filter(([unit]) => unit.file === file).map(([unit, old]) => [old.ref, unit]))
    for (const old of gone.values()) {
      if (renamed.has(old.ref)) continue
      const upper = headings.filter((base) => base.start < old.start && base.level < old.level)
      let hosted = false
      for (let level = old.level, at = upper.length - 1; at >= 0; at -= 1) {
        if (upper[at].level >= level) continue
        level = upper[at].level
        const host = renamed.get(upper[at].ref) ?? markdownUnits.find((unit) => unit.file === file && unit.ref === upper[at].ref)
        if (host?.by !== 'implements') continue
        orphaned.set(host, [...(orphaned.get(host) ?? []), old])
        hosted = true
        break
      }
      const lost = hosted ? 0 : lostOf(old.own, isHistoryPath(file)).length
      if (lost) vanished.push({ unit: old, lost })
    }
  }
  const out = []
  for (const unit of units) {
    if (!changedFiles.has(unit.file)) continue
    if (unit.kind === 'json') {
      const lines = (leaves) => leaves.map(({ path, value }) => `${path} = ${value}`).join('\0')
      const { anchor } = refParts(unit.ref)
      const now = jsonLeaves(read(unit.file), anchor) ?? []
      const was = jsonLeaves(readBase(unit.file) ?? '', anchor)
      const [a, b] = [jsonPieces(now), jsonPieces(was ?? [])]
      const added = extraOf(a, b)
      const removed = trulyRemoved(extraOf(b, a), added)
      if (added.length || removed.length) out.push({ unit, added, removed, dropped: droppedOf(removed, added, a), before: lines(was ?? []), after: lines(now), isNew: was === null })
      continue
    }
    const old = renamedFrom.get(unit)
    const before = unit.kind === 'marker' ? sectionOf(readBase(unit.file) ?? '', unit.file, refParts(unit.ref).anchor) ?? '' : old?.own ?? baseOf(unit.file).owns.get(unit.ref) ?? ''
    const orphans = orphaned.get(unit) ?? []
    if (!orphans.length && squashInv(before) === squashInv(unit.own)) continue
    const history = isHistoryPath(unit.file)
    const added = sentencesOf(unit.own).filter(({ key }) => !corpus('base', history).includes(key))
    const removed = trulyRemoved([before, ...orphans.map((gone) => gone.own)].flatMap((own) => lostOf(own, history)), added)
    const isNew = !before && added.length === unitSentences(unit.own).length
    const titles = [old, unit].map((side) => { const text = titleOf(side?.own); return { key: squashInv(text), text } })
    if (old && titles[0].key !== titles[1].key) { added.unshift(titles[1]); removed.unshift(...trulyRemoved([titles[0]], [titles[1]])) }
    for (const gone of orphans) { const text = titleOf(gone.own); if (!corpus('head', history).includes(squashInv(text))) removed.push({ key: squashInv(text), text }) }
    if (added.length || removed.length) out.push({ unit, added, removed, dropped: droppedOf(removed, added, sentencesOf(unit.own)), before: [before, ...orphans.map((gone) => gone.own)].join('\n'), after: unit.own, isNew })
  }
  return { changed: out, vanished }
}

/**
 * 這個 PR 整段拿掉(或改寫到別處)、原本有人實作、上層又沒有人宣告的段(changedRuleUnits 的 vanished 裡,合併基底有宣告指到的那幾段):只列出來給人看,不擋 ——
 * 直接指那一段的宣告找不到段落會先紅,動宣告的人已經看過它。programs 同 judgeChangedRules(含這個 PR 拿掉的宣告)。
 * @returns {{ ref: string, lost: number, programs: string[] }[]}  lost = 哪裡都找不到的句子數
 */
export function vanishedRules(vanished, programs, readBase) {
  const rangeOf = rangeCache((file) => readBase(file) ?? null)
  return vanished.map(({ unit, lost }) => ({ ref: unit.ref, lost, programs: programs.filter((p) => p.decls.some((d) => enclosesUnit(unit, d, rangeOf))).map((p) => p.program) })).filter((row) => row.programs.length)
}

/** markdownRange 的快取(同一份檔、同一個定位只解析一次;半守句數要對每個單位查每條宣告)。 */
export function rangeCache(read) {
  const cache = new Map()
  return (file, anchor) => {
    const key = `${file}\0${anchor}`
    if (!cache.has(key)) { const text = read(file); cache.set(key, text === null ? null : markdownRange(text, anchor)) }
    return cache.get(key)
  }
}

/** 一條引文 / 宣告({ file, anchor })指到這個單位或它的上層嗎(列與 JSON / 標記段只認指到自己的)。 */
function enclosesUnit(unit, { file, anchor }, rangeOf) {
  if (file !== unit.file) return false
  if (unit.kind === 'json') return `${file}#${anchor}` === unit.ref
  const range = rangeOf(file, anchor)
  if (!range) return false
  return unit.kind === 'row' ? range.kind === 'row' && range.start === unit.start : range.kind !== 'row' && range.start <= unit.start && unit.ownEnd <= range.end
}
/** 一個單位的引文片段:fragments({ file, anchor, quote }[])裡指到這個單位或它的上層的引文。 */
export const unitFragments = (unit, fragments, rangeOf) => fragments.filter((d) => enclosesUnit(unit, d, rangeOf)).map((d) => d.quote)

/** textOnlyRules 帶 quote 的那幾筆 → { file, anchor, quote }(只有文字、沒有機械面的那一句)。 */
export function textOnlyFragments(textOnly) {
  return textOnly.filter((entry) => typeof entry?.quote === 'string' && String(entry.ref ?? '').includes('#')).map((entry) => ({ ...refParts(entry.ref), quote: entry.quote }))
}
/**
 * textOnlyRules 帶 `rest: true` 的那幾筆 → { file, anchor, reason }:「有宣告實作的這一段,全部實作與引文以外的句子都判過」(一段一次,sha 綁這段自己 ——
 * 這段再改一個字就要重判;rule-placement.md「規則出處的存量」)。
 */
export function textOnlyRest(textOnly) {
  return textOnly.filter((entry) => entry?.rest === true && String(entry.ref ?? '').includes('#')).map((entry) => ({ ...refParts(entry.ref), quote: '', reason: entry.reason }))
}
/** rest 只算列在這一段自己的那筆(不像引文可以由上層蓋到底下):它的 sha 只綁自己那一段,底下的段改了不會要人重判。 */
const restOf = (unit, rest, rangeOf) => rest.find((r) => {
  if (r.file !== unit.file) return false
  if (unit.kind === 'json' || unit.kind === 'marker') return `${r.file}#${r.anchor}` === unit.ref
  const range = rangeOf(r.file, r.anchor)
  return Boolean(range) && range.kind === unit.kind && range.start === unit.start
}) ?? null

const byFileOf = (list) => {
  const out = new Map()
  for (const item of list) { if (!out.has(item.file)) out.set(item.file, []); out.get(item.file).push(item) }
  return out
}

/**
 * 有實作宣告的單位裡,每一句的著落(純函式;(k) 與半守句數共用):
 *   guarded = 落在指到它(或上層)的 @implements 引文(那支檢查守這一句)
 *   textOnly = 引文沒蓋到、textOnlyRules quote 蓋到,或這段有 rest: true
 *   unjudged = 都沒有(沒人判過這一句)
 * @returns {Map<string, 'guarded'|'textOnly'|'unjudged'>}  key = squash(句子);只回傳不是 guarded 的句子
 */
export function sentenceStatuses(unit, { decls, textOnly, rest = [] }, rangeOf) {
  const keysOf = (fragments) => new Set(unit.own.split('\0').flatMap((part) => uncoveredSentences(part, fragments).map(({ sentence }) => squash(sentence))))
  const fromDecls = unitFragments(unit, decls, rangeOf)
  const fromTextOnly = unitFragments(unit, textOnly, rangeOf)
  const restJudged = Boolean(restOf(unit, rest, rangeOf))
  const a = keysOf(fromDecls)
  // 沒有多出任何引文 = 結果與上一層相同,不重算(半守讀數每次對全部宣告段跑)
  const b = !a.size || restJudged || !fromTextOnly.length ? a : keysOf([...fromDecls, ...fromTextOnly])
  return new Map([...a].map((key) => [key, !b.has(key) || restJudged ? 'textOnly' : 'unjudged']))
}

/**
 * rest 判定的理由引出這次改了的字嗎。整句拿掉的 → 至少一段「」引到拿掉的字(現在這一段已經沒有的);改寫或多了字 → 引舊字或新字都算;
 * 合併基底沒有這一段(從別處搬來)→ 引多出來的那幾句;全新的段 → 不必引。
 */
function restCites({ reason }, { added, removed, dropped, before, after, isNew }) {
  if (isNew) return true
  const touches = (pieces, q) => pieces.some(({ text }) => squash(text).includes(q) || q.includes(squash(text)))
  if (dropped.length) return quotesIn(reason).some((q) => !squash(after).includes(q) && touches(removed, q))
  return before ? reasonCitesChange(reason, before, after) : quotesIn(reason).some((q) => touches(added, q))
}

/**
 * (k)判 PR 改到的規則單位(純函式)。
 *   - 沒著落的單位(沒有宣告、沒有 textOnlyRules):在 ruleCoveragePending 名單上的檔也不豁免 → 紅(名單外的檔由 (h) 整份判,這裡不重複報)。
 *   - 有宣告的單位:下列擇一,否則紅並列出這一段的全部實作 ——
 *       ① 只多了句子:每一支實作在同一個 PR 都改了判定或配對測試(touched),而且多出來的每一句都有 @implements 引文;
 *       ② 只多了句子:每一句都列成 textOnlyRules quote(只有文字);
 *       ③ textOnlyRules 有這一段的 rest,理由用「」引出這次改了的字(restCites;第一次判也一樣;sha 過期由呼叫端的 textOnlyRules 檢查紅)。
 *          只有全新的段(合併基底沒有這一段、每一句都是新的)不必引。
 *     少了句子、改了標題、JSON 改了布林或數字 → 只剩 ③:實作在這個 PR 別的地方改過,證明不了它看過拿掉的那一句;引文也引不到這幾種。
 *   - 整段只列 textOnlyRules(by = textOnly)的不在這裡判:那筆的 sha 綁這段自己,改了就要重判。
 *   - 被接手的段(skip:@takes-over 指到的段與它底下)由 (i) 逐句判全段。
 * @param {{ decls, textOnly, rest }} fragments
 * @param {{ program: string, decls: { file, anchor, ref }[], touched: boolean }[]} programs  head 的宣告 ∪ 合併基底有、這個 PR 拿掉的宣告
 * @returns {{ errors: string[] }}
 */
export function judgeChangedRules({ changed, pendingFiles, fragments, programs, read, skip = () => false }) {
  const errors = []
  const rangeOf = rangeCache(read)
  const indexed = { decls: byFileOf(fragments.decls), textOnly: byFileOf(fragments.textOnly), rest: byFileOf(fragments.rest ?? []) }
  const clipped = (text, n = 40) => (text.length > n ? `${text.slice(0, n)}…` : text)
  for (const change of changed) {
    const { unit, added, removed, dropped } = change
    if (skip(unit)) continue
    const what = [...added.slice(0, 2).map(({ text }) => `多了「${clipped(text)}」`), ...removed.slice(0, 2).map(({ text }) => `少了「${clipped(text)}」`)].join('、')
    if (!unit.by) {
      if (pendingFiles.has(unit.file)) errors.push(`改到就要判:${unit.ref} 這次改到了(${what}),這份檔在 ruleCoveragePending 名單上也不豁免 —— 有檢查在守就在那支檢查宣告 @implements 這一段;只有文字就跑 node scripts/lib/implements-trace.mjs --judge='${unit.ref}' --reason='…'`)
      continue
    }
    if (unit.by !== 'implements') continue
    const rest = restOf(unit, indexed.rest.get(unit.file) ?? [], rangeOf)
    if (rest && restCites(rest, change)) continue
    const judgeOnly = removed.length > 0 || added.some(({ sentence }) => !sentence)
    const mine = { decls: indexed.decls.get(unit.file) ?? [], textOnly: indexed.textOnly.get(unit.file) ?? [] }
    const textOnlyKeys = sentenceStatuses(unit, { decls: [], textOnly: mine.textOnly }, rangeOf)
    if (!judgeOnly && added.every(({ sentence: s }) => textOnlyKeys.get(squash(s)) === 'textOnly' || !textOnlyKeys.has(squash(s)))) continue
    const statuses = sentenceStatuses(unit, mine, rangeOf)
    const unlanded = added.filter(({ sentence: s }) => !s || statuses.get(squash(s)) === 'unjudged').map(({ text }) => text)
    const implementers = programs.filter((p) => p.decls.some((d) => enclosesUnit(unit, d, rangeOf)))
    const behind = implementers.filter((p) => !p.touched)
    if (!judgeOnly && !unlanded.length && !behind.length) continue
    errors.push(`規則改了:${unit.ref}(${what})—— 這一段的實作 ${implementers.length} 支:${implementers.map((p) => `${p.program}${p.touched ? '(這次有改判定 / 測試)' : ''}`).join('、')}。${unlanded.length ? `沒有引文的新句子:${unlanded.slice(0, 3).map((s) => `「${clipped(s)}」`).join('、')}。` : ''}` +
      `逐支看過:要跟著改的改判定或測試、把 @implements 引文換成新句;${dropped.length ? `整句拿掉的一律整段判一次、理由引出它(例:「${clipped(dropped[0].text)}」)` : removed.length ? '改寫的整段判一次' : '其餘的整段記一次'}:node scripts/lib/implements-trace.mjs --judge='${unit.ref}' --reason='…「改了的字」…'${rest ? `(已有的 rest 理由沒有用「」引出這次${dropped.length ? '拿掉' : '改了'}的字)` : ''}`)
  }
  return { errors }
}

/**
 * 半守的句子(讀數,純函式):有實作宣告的單位裡,句子照 sentenceStatuses 分三類各幾句。
 * 不設名單:新的一句由 (k) 擋在改到的當下;既有的是讀數。
 * @returns {{ units: number, sentences: number, guarded: number, textOnly: number, unjudged: number, unjudgedUnits: number }}
 */
export function unguardedSentences({ units, fragments, read, skip = () => false }) {
  const rangeOf = rangeCache(read)
  const indexed = { decls: byFileOf(fragments.decls), textOnly: byFileOf(fragments.textOnly), rest: byFileOf(fragments.rest ?? []) }
  const out = { units: 0, sentences: 0, guarded: 0, textOnly: 0, unjudged: 0, unjudgedUnits: 0 }
  for (const unit of units) {
    if (unit.by !== 'implements' || skip(unit)) continue
    out.units += 1
    const total = unitSentences(unit.own).length
    out.sentences += total
    const statuses = [...sentenceStatuses(unit, { decls: indexed.decls.get(unit.file) ?? [], textOnly: indexed.textOnly.get(unit.file) ?? [], rest: indexed.rest.get(unit.file) ?? [] }, rangeOf).values()]
    for (const status of statuses) out[status] += 1
    out.guarded += Math.max(0, total - statuses.length)
    if (statuses.includes('unjudged')) out.unjudgedUnits += 1
  }
  return out
}

/** 名單上的規則檔各還有幾段沒著落(寫進 baseline ruleCoveragePending 的值:檔 → 段數,只准變少)。 */
export function pendingUnitCounts(units, pendingFiles) {
  const out = {}
  for (const unit of units) if (!unit.by && pendingFiles.has(unit.file)) out[unit.file] = (out[unit.file] ?? 0) + 1
  return out
}

// ── 接手不取代(@takes-over;(i)(j))──
// 宣告行:註解行開頭就是 @takes-over(說明文字裡用反引號提到格式的不算);檔要是 .md / .json,定位 = 行尾以前全部
const TAKES_OVER = /^\s*(?:\/\/|\/?\*+|#|<!--)\s*@takes-over\s+([^\s#]+\.(?:md|json))#(.+?)\s*(?:\*\/|-->)?\s*$/

/** 讀出一段文字裡的 @takes-over 宣告(只認註解行)。 */
export function parseTakesOver(text, kind = 'js') {
  const out = []
  String(text ?? '').split('\n').forEach((line, index) => {
    if (!line.includes('@takes-over') || !commentLine(line, kind)) return
    const m = TAKES_OVER.exec(line)
    if (!m) return
    const scoped = /^(.+?)\s+「(.+)」$/.exec(m[2].trim())
    out.push({ file: m[1], anchor: scoped ? scoped[1] : m[2].trim(), ...(scoped ? { scope: scoped[2] } : {}), ref: `${m[1]}#${m[2].trim()}`, line: index + 1 })
  })
  return out
}

/** 只接手一段裡的幾句時,那幾句要從句首到句尾(前面只准有清單編號或表格的欄,後面只准有表格的欄線)。純函式。 */
export function wholeSentences(section, scope) {
  const at = section.indexOf(scope)
  if (at < 0) return false
  const before = section.slice(section.lastIndexOf('\n', at - 1) + 1, at)
  const after = section.slice(at + scope.length)
  const starts = /^\s*(?:\d+\.\s+|[-*+]\s+)?$/.test(before) || /\|\s*$/.test(before) || /[。!?!?][」)）\s]*$/.test(before)
  return starts && (/[。!?!?][」)）]*$/.test(scope) || /^\s*(?:\||\n|$)/.test(after))
}

const clip = (text, n = 30) => (text.length > n ? `${text.slice(0, n)}…` : text)

/**
 * (i)被接手的段逐句覆蓋。
 * @param {{ program: string, takes: {file, anchor, ref, line}[] }[]} takers
 * @param {{ program: string, decls: {file, anchor, quote}[] }[]} programs   全部 @implements 宣告
 * @param {{ ref: string, quote?: string }[]} textOnly                       textOnlyRules(只有帶 quote 的算「AI 仍要做」的那一句)
 * @param {(path: string) => string|null} readCanonical
 * @returns {{ errors: string[], targets: { ref, file, anchor, programs: string[] }[] }}
 */
export function takeOverCoverage(takers, programs, textOnly, readCanonical) {
  const errors = []
  const byRef = new Map()
  for (const { program, takes } of takers) for (const t of takes) {
    const where = `${program}:${t.line}`
    if (!isCanonicalPath(t.file)) { errors.push(`${where} @takes-over 指的 ${t.file} 不是 canonical 檔 —— 管產出的規則要先寫進 canonical(AGENTS.md / ds-canonical rules|references|skills / *.spec.md)才指得到`); continue }
    const text = readCanonical(t.file)
    const section = text === null ? null : sectionOf(text, t.file, t.anchor)
    if (section === null) { errors.push(`${where} @takes-over 在 ${t.file} 找不到段落「${t.anchor}」(檔不在 / 標題改名 / 搬家沒同步)`); continue }
    if (t.scope && !wholeSentences(section.replace(/\0/g, '\n'), t.scope)) { errors.push(`${where} @takes-over 圈的「${clip(t.scope)}」不是 ${t.file}#${t.anchor} 裡完整的句子(字對不上,或只抄了半句)`); continue }
    if (!byRef.has(t.ref)) byRef.set(t.ref, { ref: t.ref, file: t.file, anchor: t.anchor, scope: t.scope, section: t.scope ?? section.replace(/\0/g, '\n'), programs: [] })
    byRef.get(t.ref).programs.push(where)
  }
  // 宣告 / textOnly 指的段「是這一段或它的上層」:那一段的文字含這一段
  const sectionCache = new Map()
  const sectionText = (file, anchor) => {
    const key = `${file}#${anchor}`
    if (!sectionCache.has(key)) { const text = readCanonical(file); sectionCache.set(key, text === null ? null : sectionOf(text, file, anchor)) }
    return sectionCache.get(key)
  }
  const encloses = (file, anchor, inner) => { const outer = sectionText(file, anchor); return outer !== null && outer.replace(/\0/g, '\n').includes(inner) }
  for (const target of byRef.values()) {
    const fragments = [
      ...programs.flatMap(({ decls }) => decls.filter((d) => d.file === target.file && encloses(d.file, d.anchor, target.section)).map((d) => d.quote)),
      ...textOnly.filter((e) => typeof e?.quote === 'string' && String(e.ref ?? '').startsWith(`${target.file}#`) && encloses(target.file, String(e.ref).slice(target.file.length + 1), target.section)).map((e) => e.quote),
    ]
    for (const { sentence, uncovered } of uncoveredSentences(target.section, fragments)) {
      errors.push(`接手不取代:${target.ref}(接手者 ${target.programs.join('、')})這一句「${clip(sentence)}」裡「${uncovered}」沒有機器擋(@implements 引文)也沒列 AI 仍要做(failure-class-registry.json textOnlyRules 的 quote)—— 機器擋得到就在接手的程式寫 @implements 引這段字;擋不到就加一筆 textOnlyRules { ref, sha, quote, reason: AI 在產出的哪一區做 }`)
    }
  }
  return { errors, targets: [...byRef.values()].map(({ ref, file, anchor, scope, programs: list }) => ({ ref, file, anchor, scope, programs: list })) }
}

/** (j)規則句「由 `scripts/x.mjs` … 產生」(同一句內、60 字內接到「產生」)。 */
export const GENERATED_BY = /由\s*`?(?:node\s+)?(scripts\/[A-Za-z0-9_./-]+\.mjs)[^。;；\n]{0,60}?產生/g

/**
 * (j)絆線:規則檔裡明寫由某支腳本產生的句子,那支腳本要有 @takes-over 指到含那一行的段(或上層)。
 * @param {{ file: string, section?: string }[]} ruleFiles
 * @param {(path: string) => string|null} read
 * @param {Map<string, {file, anchor}[]>} takesByProgram   'scripts/x.mjs' → 它的 @takes-over
 * @returns {string[]}
 */
export function generatorTripwires(ruleFiles, read, takesByProgram) {
  const errors = new Set()
  for (const { file, section } of ruleFiles) {
    const text = read(file)
    if (text === null) continue
    const lines = text.split('\n')
    const scope = section ? markdownRange(text, section) : { start: 0, end: lines.length }
    if (!scope) continue
    for (let i = scope.start; i < scope.end; i += 1) {
      for (const m of lines[i].matchAll(GENERATED_BY)) {
        const program = m[1]
        const ok = (takesByProgram.get(program) ?? []).some((t) => {
          if (t.file !== file) return false
          if (t.scope) return lines[i].includes(t.scope) && t.scope.includes(m[0])
          const range = markdownRange(text, t.anchor)
          return range && range.start <= i && i < range.end
        })
        if (!ok && !isCanonicalPath(file)) errors.add(`接手不取代(絆線):${file}:${i + 1} 寫「${clip(m[0], 60)}」,但這份檔不是 canonical(記憶檔 / 待辦 README)—— 管 ${program} 產出的規則要先搬進 canonical(AGENTS.md / ds-canonical rules|references|skills / *.spec.md),這裡只留指向;${program} 再 @takes-over 那一段、逐句標成機器擋或 AI 仍要做`)
        else if (!ok) errors.add(`接手不取代(絆線):${file}:${i + 1} 寫「${clip(m[0], 60)}」,但 ${program} 沒有 @takes-over 指到這一行所在的段 —— 在 ${program} 檔頭寫 @takes-over ${file}#<段>,並把那段逐句標成機器擋(@implements)或 AI 仍要做(textOnlyRules quote)`)
      }
    }
  }
  return [...errors]
}

// ── 防線 → 宣告住哪(failure-class-registry.json defenses 的每一種 id)──
export const SKILLS_DIR = 'packages/design-system/ds-canonical/skills'
export const HOOKS_DIR = 'packages/design-system/ds-canonical/hooks'
export const REGISTRY_FILE = 'packages/design-system/ds-canonical/references/failure-class-registry.json'
export const KP_FILES = [`${SKILLS_DIR}/knowledge-prune/SKILL.md`, `${SKILLS_DIR}/knowledge-prune/references/prune-dimensions-d5-d10.md`]

/**
 * 一列防線的宣告住處:{ kind:'file', path } / { kind:'section', path, anchor }(knowledge-prune 維度那一段)/ { kind:'row' }(清單列自己的 implements)。
 * deep audit 的指令:`node scripts/x.mjs …` → 那支腳本;`npm run <別名>` 且整條就是一支 `node scripts/x.mjs` → 那支腳本;其他(建置、npx、串多支)→ 清單列。
 */
export function declarationHome(id, { planCommands = {}, packageScripts = {}, readText = () => null } = {}) {
  let m
  if ((m = /^workflow:(.+)$/.exec(id))) return { kind: 'file', path: `.github/workflows/${m[1]}` }
  if ((m = /^skill:(.+)$/.exec(id))) return { kind: 'file', path: `${SKILLS_DIR}/${m[1]}/SKILL.md` }
  // lists 包新種類(0.1.0-beta.161):hook / husky / check:gate 都有自己的檔,宣告寫在檔頭;protection / consumer / adapter 沒有單一檔,宣告寫在列上
  if ((m = /^hook:(.+)$/.exec(id))) return { kind: 'file', path: `${HOOKS_DIR}/${m[1]}` }
  if ((m = /^husky:(.+)$/.exec(id))) return { kind: 'file', path: `.husky/${m[1]}` }
  if ((m = /^check:gate\/(.+)$/.exec(id))) return { kind: 'file', path: scriptPathByName(`${m[1]}.mjs`) }
  if ((m = /^check:knowledge-prune\/(D\d+)$/.exec(id))) {
    const path = KP_FILES.find((file) => new RegExp(`^#### ${m[1]} —`, 'm').test(readText(file) ?? '')) ?? KP_FILES[0]
    return { kind: 'section', path, anchor: `${m[1]} —` }
  }
  if ((m = /^check:deep-audit\/(.+)$/.exec(id))) {
    const argv = planCommands[m[1]] ?? []
    if (argv[0] === 'node' && SCRIPT_REL.test(argv[1] ?? '')) return { kind: 'file', path: argv[1] }
    if (argv[0] === 'npm' && argv[1] === 'run') {
      const alias = argv.slice(2).find((token) => !token.startsWith('-'))
      const only = /^node\s+(?:--test\s+)?(scripts\/(?:(?:gates|tools|generators|data|tests)(?:\/[a-z]+)*\/)?[^\s/]+\.mjs)(?:\s+--\S+)*$/.exec(String(packageScripts[alias] ?? '').trim())?.[1]
      if (only) return { kind: 'file', path: only }
    }
    return { kind: 'row' }
  }
  return { kind: 'row' }
}

/** 讀一處宣告(file / section / row)。 */
export function declarationsAt(home, { readText, row }) {
  if (home.kind === 'row') return parseImplements((Array.isArray(row?.implements) ? row.implements : []).join('\n'), 'json')
  const text = readText(home.path)
  if (text === null) return { decls: [], missingFile: true }
  if (home.kind === 'section') return parseImplements(markdownSection(text, home.anchor) ?? '', 'md')
  return parseImplements(text, kindOf(home.path))
}

/**
 * 在 failure-class-registry.json 的 textOnlyRules 替一段記一次判定(純函式;吃原文、吐原文,只動那一筆,別的行原樣 —— 這份檔好幾包同時在改):
 * 有宣告實作的段 → rest(全部實作與引文以外的句子都判過);沒有的 → 只有文字。同一段已有的那筆就地換掉(same:兩種寫法指到同一段也算);帶 quote 的(接手不取代那一種)不動。
 */
export function judgeSectionText(text, { ref, reason, rest, sha, same = (other) => other === ref }) {
  const entry = JSON.stringify(rest ? { ref, sha, rest: true, reason } : { ref, sha, reason })
  const open = text.indexOf('[', text.indexOf('"textOnlyRules"')) + 1
  if (!open) throw new Error('failure-class-registry.json 沒有 textOnlyRules')
  for (let i = open, depth = 0, start = -1, inString = false; i < text.length; i += 1) {
    const ch = text[i]
    if (inString) { if (ch === '\\') i += 1; else if (ch === '"') inString = false; continue }
    if (ch === '"') inString = true
    else if (ch === '{') { if (!depth) start = i; depth += 1 } else if (ch === '}') {
      depth -= 1
      if (depth) continue
      const item = JSON.parse(text.slice(start, i + 1))
      if (!same(item.ref) || 'quote' in item) continue
      if (item.reason === reason && item.sha !== sha) throw new Error(`這一段在上次判完後又改過,理由卻照抄上次的 —— 重看這次改了什麼再寫:${ref}`)
      return `${text.slice(0, start)}${entry}${text.slice(i + 1)}`
    } else if (ch === ']' && !depth) break
  }
  const empty = /^\s*\]/.test(text.slice(open))
  return `${text.slice(0, open)}\n  ${entry}${empty ? '\n' : ','}${text.slice(open)}`
}

/**
 * 點名了這一段、卻沒有宣告 @implements 它的檢查(純函式):去掉宣告行後,同一行寫了那份規格的檔名和「段名(段名從頭開始,括號以後的補充不用抄)。
 * --judge 要把一段記成「只有文字」時先問這一支:有人點名就不能直接記,要嘛補 @implements,要嘛理由裡寫出那支的檔名說為什麼不是在判這一段。
 * programs = [{ program, text }];回 [{ program, line }],每支只報第一處。
 */
export function namedWithoutDeclaring(ref, programs) {
  const { file, anchor } = refParts(ref)
  const plain = (text) => text.replace(/[`*]/g, '')
  const title = plain(anchor.split(' > ').pop()).replace(/^\d+[.、]\s*/, '').split(/[((—]/)[0].trim()
  const base = file.split('/').pop()
  if (!title) return []
  const named = title.length < 3 ? `「${title}」` : `「${title}` // 兩個字的段名(「尺寸」)要整個段名一樣,不然「尺寸表」也會中
  return programs.flatMap(({ program, text }) => {
    if (!text.includes(base)) return []
    const at = text.split('\n').findIndex((line) => line.includes(base) && !/@(?:implements|takes-over)\b/.test(line) && plain(line).includes(named))
    if (at < 0 || parseImplements(text, kindOf(program)).decls.some((d) => d.ref === ref || (d.file === file && ref.startsWith(`${d.ref} > `)))) return []
    return [{ program, line: at + 1 }]
  })
}

// ── CLI ──
if (isDirectRun(import.meta.url)) {
  const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
  const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3)
  const readCanonical = (path) => (existsSync(join(ROOT, path)) ? readFileSync(join(ROOT, path), 'utf8') : null)
  const DECLARING = ['scripts', 'packages/design-system/tools', HOOKS_DIR, SKILLS_DIR, '.github/workflows', '.husky', REGISTRY_FILE]
  const declaringFiles = async () => {
    const { execFileSync } = await import('node:child_process')
    return splitNulPaths(execFileSync('git', ['grep', '-l', '-z', '@implements', '--', ...DECLARING], { cwd: ROOT, encoding: 'utf8' }))
  }
  const checkFiles = arg('check-files')
  if (checkFiles) {
    const files = checkFiles.split(',').filter(Boolean)
    for (const file of files.filter((path) => !declaresIn(path))) console.log(`∅ ${file}:資料檔,不寫宣告,略過`)
    const programs = files.filter(declaresIn).map((file) => {
      const text = readCanonical(file) ?? ''
      return { program: file, text, decls: parseImplements(text, kindOf(file)).decls }
    })
    const { errors } = verifyDeclarations(programs, readCanonical)
    for (const p of programs) console.log(`${p.decls.length ? '·' : '∅'} ${p.program}:${p.decls.length} 處宣告`)
    for (const e of errors) console.log(`✗ ${e.message}`)
    process.exit(errors.length ? 1 : 0)
  }
  const judge = arg('judge')
  if (judge) {
    const reason = arg('reason') ?? ''
    const { file, anchor } = refParts(judge)
    const own = ownSection(readCanonical(file), file, anchor)
    if (own === null) { console.error(`✗ 找不到這一段:${judge}`); process.exit(2) }
    if (reason.trim().length < 10) { console.error('✗ --reason 要寫出怎麼判的(規則改了的,用「」引出改了的字)'); process.exit(2) }
    const decls = (await declaringFiles()).flatMap((path) => parseImplements(readCanonical(path), kindOf(path)).decls)
    const unit = [...judgedUnits(ruleUnits([{ file }], readCanonical, new Set(decls.map((d) => d.ref)))), ...extraDeclaredUnits([], decls.filter((d) => d.file === file), readCanonical)].find((u) => u.own === own)
    const { execFileSync } = await import('node:child_process')
    const checks = splitNulPaths(execFileSync('git', ['ls-files', '-z', '--', 'scripts', HOOKS_DIR], { cwd: ROOT, encoding: 'utf8' })).filter((path) => /\.(?:mjs|sh)$/.test(path) && !/\/(?:generators|tests|retired)\//.test(path))
    const named = namedWithoutDeclaring(unit?.ref ?? judge, checks.map((program) => ({ program, text: readCanonical(program) ?? '' }))).filter(({ program }) => !reason.includes(program.split('/').pop()))
    if (named.length) {
      console.error(`✗ 不能記:這幾支檢查的程式點名了這一段、卻沒有宣告。是在判它就補 @implements;不是就在 --reason 寫出檔名說為什麼\n${named.map(({ program, line }) => `  ${program}:${line}`).join('\n')}`)
      process.exit(2)
    }
    const same = (other) => { const at = refParts(other); return at.file === file && ownSection(readCanonical(file), file, at.anchor) === own }
    try {
      writeFileSync(join(ROOT, REGISTRY_FILE), judgeSectionText(readCanonical(REGISTRY_FILE), { ref: unit?.ref ?? judge, reason, rest: unit?.by === 'implements', sha: hashSection(own), same }))
    } catch (error) { console.error(`✗ ${error.message}`); process.exit(2) }
    console.log(`✓ ${judge}:記成${unit?.by === 'implements' ? '有實作、整段判過(rest)' : '只有文字'}`)
    process.exit(0)
  }
  const who = arg('who')
  if (!who) { console.error('用法:node scripts/lib/implements-trace.mjs --who=<canonical 檔>[#<段>] | --check-files=<檔>,… | --judge=<canonical 檔>#<段> --reason=<理由>'); process.exit(2) }
  const files = await declaringFiles()
  const hits = []
  for (const file of files) {
    for (const d of parseImplements(readFileSync(join(ROOT, file), 'utf8'), kindOf(file)).decls) {
      if (who.includes('#') ? d.ref === who : d.file === who) hits.push(`${file}:${d.line}  ${d.ref}「${d.quote}」${d.value ? ` value:${d.value}` : ''}`)
    }
  }
  console.log(hits.length ? hits.join('\n') : `(沒有程式宣告實作 ${who})`)
  console.log(`共 ${hits.length} 處`)
  if (!existsSync(join(ROOT, who.split('#')[0]))) { console.error(`✗ ${who.split('#')[0]} 不存在`); process.exit(2) }
}
