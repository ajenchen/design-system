#!/usr/bin/env node
/**
 * 規則出處(`@implements`)—— 判定的唯一實作(純函式 + 讀檔;呼叫端 = scripts/gates/static/gate-reachability-invariant.mjs,PR CI 必過)。
 *
 * 規則住 packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md「觸發層級」落地「規則出處」
 * (user 原話逐字在 governance/backlog/items.json BL-311 的 source);本檔只把它翻成機器判得出的幾條,不重寫規則。
 * 錨例 BL-310:scripts/tools/apply-approved-baselines.mjs 引 AGENTS.md「Visual baseline」時漏了「／UI／UX 語意」,實作比規範窄,沒有任何機器抓到。
 *
 * 宣告格式(唯一一種;寫在程式的註解行,.md 寫在 HTML 註解,清單列寫在 `implements` 字串陣列;引號一律用「」):
 *   @implements <canonical 檔>#<段落定位> 「<逐字引文>」 [value:<常數名>] sha:<段落雜湊 12 碼>
 *   @implements-reviewed <YYYY-MM-DD>: <段落 / 引文改了,為什麼新規則下判定不用改>
 *   段落定位 = 標記名(`<!-- 名:start -->`)/ M-rule 列(`M23`,表格第一格是 **M23** 的那一列)/ 標題開頭(到下一個同級以上標題)/ JSON 點分路徑(`k=v` 選陣列項)。
 *   引文只用來定位(必須逐字在該段裡);**綁的是整段**:sha = 該段去掉空白後的 sha256 前 12 碼。
 *   value:<常數名> = 程式裡那個常數的值必須以獨立數字出現在引文裡(「程式的值 = 規則的值」)。
 * canonical = AGENTS.md、ds-canonical/rules|references|skills、*.spec.md、infra/governance 的 JSON contract(CANONICAL_PATTERNS)。
 *
 * 機器判(全部擋,沒有只印不擋的路徑):
 *   (a) 段落找得到、引文逐字在段裡、sha 等於該段目前的雜湊;段落任何一字變了 → 宣告該段的實作**一起紅**(訊息列出全部)。
 *   (b) 防線(清單每一列、會擋的 hook、名字像閘的腳本)沒有宣告 → 進名單(只准縮);每筆要有 90 天內的到期日與理由(PR CI),
 *       過期由排程紅(`--due`;到期日是 rule-placement.md T3「沒有任何 commit 也會變壞」,無關的 PR 不因日曆變紅)。
 *   (c) 引文的意思由審查讀;機器保證「整段沒變」。
 *   (d) PR 裡某支程式的宣告(引文 / sha / 值)變了 → 同一個 PR 必須改到它的判定(去掉註解的程式碼)或配對測試,
 *       或同處有新的 `@implements-reviewed`;都沒有 → 紅(重蓋 sha 不算「看過」)。
 *   (e) value:<常數名> 的值對不上引文裡的數字 → 紅。
 *   (h) 反方向:規則檔(RULE_FILES)的每一段(標題自己的文字、每一列 M-rule)要嘛有宣告實作它(或它的上層標題),
 *       要嘛列在 failure-class-registry.json `textOnlyRules`(「只有文字、沒有機械面」+ 理由 + sha);兩者皆無 → 紅。
 *   (i) 接手不取代(meta-patterns M7 子規則「接手不取代」,BL-328):接手原本由 AI 或人照規則寫的產出的程式(產生器、骨架、自動填寫、
 *       只准 AI 填某一區的守門),在檔頭逐段宣告 `@takes-over <canonical 檔>#<段落定位>`(一行一段,定位同上)。被指到的段照
 *       sentence-segments.mjs 的 splitSentences 切句,每一個字(標點、空白、markdown 記號除外)都要落在某條 @implements 的引文
 *       (宣告的段 = 這一段或它的上層)或某筆 textOnlyRules 的 `quote`(= AI 仍要做,理由寫 AI 在產出的哪一區做)裡;
 *       沒落到的片段逐句列出、紅。被指到的段不吃 ruleCoveragePending 的豁免。
 *   (j) 絆線(字面代理):規則檔裡寫「由 `scripts/x.mjs` … 產生」的句子,x 要有 @takes-over 指到那一行所在的段(或上層);沒有 → 紅。
 *       只抓得到「規則明寫由某支腳本產生」這一型,沒明寫的靠每版覆蓋核對 A 題。
 *   (k) 改到就要判、(l) 改到的句子要有著落(rule-placement.md「規則出處的存量」;judgeChangedRules):PR 改到的規則單位在
 *       ruleCoveragePending 名單上的檔也要有著落;有宣告的單位裡改到的每一句要被引文 / textOnlyRules quote / reviewed 引文蓋到,或該段列 rest。
 *       半守的句子分四類印成讀數(unguardedSentences),既有、沒改到的不擋。
 * @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#規則出處的存量 「在 `ruleCoveragePending` 名單上的檔也不豁免」 sha:79f035106f43
 * @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#規則出處的存量 「四種都沒有 → 紅並指名那一句」 sha:79f035106f43
 * @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#規則出處的存量 「段數由 `--update-baseline` 算進 `units`,不手填」 sha:79f035106f43
 * @implements-reviewed 2026-12-16: 存量這一節只把「每版配額」改成「每版進度」(只印、不擋合併,期限只有到期日);本檔守的改到就要判、改到的句子要有著落、段數不手填三句字沒變,判定不用改
 *
 * 指令:
 *   node scripts/lib/implements-trace.mjs --who=<canonical 檔>[#<段>]     誰實作這條規則
 *   node scripts/lib/implements-trace.mjs --check-files=<檔>,<檔>          寫宣告時快速自驗(判定以 gate-reachability-invariant.mjs 為準;
 *                                                                          不寫宣告的資料檔 JSON 略過,見 declaresIn)
 *   node scripts/lib/implements-trace.mjs --stamp-files=<檔>,<檔>          把宣告的 sha 蓋成該段目前的雜湊(引文必須已在段裡;
 *                                                                          重蓋之後 PR 仍要有判定 / 測試 / reviewed 其一,見 (d))
 *   node scripts/lib/implements-trace.mjs --due [--now=YYYY-MM-DD]          名單到期日(排程 packaging-canary.yml;只用 node 內建)
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDirectRun } from './direct-run.mjs'
import { scriptPathsByName } from './script-placement.mjs'
import { hasWords, splitSentences, uncoveredSentences } from './sentence-segments.mjs'

/** canonical 檔的範圍(任務規格:AGENTS.md、ds-canonical/rules|references|skills、*.spec.md、infra/governance 的 contract 檔)。 */
export const CANONICAL_PATTERNS = [
  /^AGENTS\.md$/,
  /^packages\/design-system\/ds-canonical\/(?:rules|references|skills)\/[^\0]+\.(?:md|json)$/,
  /(?:^|\/)[^/]+\.spec\.md$/,
  /^infra\/governance\/[^\0]+\.json$/,
]
export const isCanonicalPath = (path) => CANONICAL_PATTERNS.some((pattern) => pattern.test(path))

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
 * 既有、還沒逐段判完的檔由呼叫端的帶到期日名單擋著(gate-reachability-baseline.json ruleCoveragePending + implementsDue);名單外的檔 = 新增 → 照常判。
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

const DECL = /@implements\s+([^\s#「]+)#([^「\n]+?)\s*「(.*)」(?:\s+value:([A-Za-z_$][\w$]*))?(?:\s+sha:([0-9a-f]{12}))?/
const REVIEWED = /@implements-reviewed\s+(\d{4}-\d{2}-\d{2})\s*[:：]\s*(\S.*)$/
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
export const scriptPathInvariant = (text) => String(text ?? '').replace(SCRIPT_SUBDIR, 'scripts/')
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
 * @returns {{ decls: {file, anchor, quote, value, sha, ref, line}[], reviewed: string[] }}
 */
export function parseImplements(text, kind = 'js') {
  const decls = []
  const reviewed = []
  String(text ?? '').split('\n').forEach((line, index) => {
    if (!line.includes('@implements') || !commentLine(line, kind)) return
    const r = REVIEWED.exec(line)
    if (r) { reviewed.push(`${r[1]}: ${r[2].replace(/\s*(?:-->|\*\/|",?)\s*$/, '').trim()}`); return }
    const m = DECL.exec(line)
    if (!m) return
    const [, file, anchorRaw, quote, value, sha] = m
    const anchor = anchorRaw.trim()
    decls.push({ file, anchor, quote, value: value ?? null, sha: sha ?? null, ref: `${file}#${anchor}`, line: index + 1 })
  })
  return { decls, reviewed }
}

const ROW_ID = /^\|\s*\*\*(M\d+)\*\*\s*\|/
/** markdown 的標題 / M-rule 列大綱(略過程式碼框裡的)。 */
export function markdownOutline(text) {
  const lines = String(text ?? '').split('\n')
  const headings = []
  const rows = []
  let fence = false
  lines.forEach((line, i) => {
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

/** anchor 在 markdown 裡指的行範圍 [start, end):標記 → M-rule 列 → 標題開頭(到下一個同級以上標題)。 */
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
  const want = squash(anchor)
  const heading = want && outline.headings.find((h) => squash(h.title).startsWith(want))
  return heading ? { start: heading.start, end: heading.end, kind: 'heading' } : null
}

export function markdownSection(text, anchor) {
  const range = markdownRange(text, anchor)
  return range ? String(text).split('\n').slice(range.start, range.end).join('\n') : null
}

/** JSON 檔裡 anchor(`a.b.k=v.c`)底下所有字串值與鍵,以 \0 隔開(引文不得跨兩個值)。 */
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
// 分工:@implements 綁「程式實作哪一段」(整段雜湊);常數的值綁句子一律優先 @value-source(gate 驗那一句逐字在檔裡恰好一次、句裡有這個數,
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
 * (a)(e)判一組程式的宣告。
 * @param {{ program: string, decls: object[], text?: string }[]} programs   text = 程式原文(value: 用)
 * @param {(path: string) => string|null} readCanonical
 * @returns {{ errors: {program, ref, message}[], byRef: Map<string,string[]>, staleSections: {ref, programs, now}[] }}
 */
export function verifyDeclarations(programs, readCanonical) {
  const byRef = new Map()
  for (const { program, decls } of programs) for (const d of decls) {
    if (!byRef.has(d.ref)) byRef.set(d.ref, [])
    if (!byRef.get(d.ref).includes(program)) byRef.get(d.ref).push(program)
  }
  const errors = []
  const stale = new Map()
  const cache = new Map()
  const read = (file) => { if (!cache.has(file)) cache.set(file, readCanonical(file)); return cache.get(file) }
  const all = (ref) => (byRef.get(ref) ?? []).join('、')
  for (const { program, decls, text: programText } of programs) for (const d of decls) {
    const where = `${program}:${d.line ?? '?'}`
    if (d.file === program || program.startsWith(`${d.file}#`)) { errors.push({ program, ref: d.ref, message: `${where} 引的是自己 —— 程式引自己的文字證明不了它實作哪條規則,改引上游的 canonical` }); continue }
    if (!isCanonicalPath(d.file)) { errors.push({ program, ref: d.ref, message: `${where} @implements 指的 ${d.file} 不是 canonical 檔(AGENTS.md / ds-canonical rules|references|skills / *.spec.md / infra/governance 的 JSON)` }); continue }
    const text = read(d.file)
    if (text === null) { errors.push({ program, ref: d.ref, message: `${where} @implements 指的 ${d.file} 不存在;宣告這段的全部實作:${all(d.ref)}` }); continue }
    const section = sectionOf(text, d.file, d.anchor)
    if (section === null) { errors.push({ program, ref: d.ref, message: `${where} 在 ${d.file} 找不到段落「${d.anchor}」(標題改名 / 搬家沒同步);宣告這段的全部實作:${all(d.ref)}` }); continue }
    if (!quoteInSection(section, d.quote)) { errors.push({ program, ref: d.ref, message: `${where} 引文「${d.quote}」不在 ${d.ref} 目前的內容裡 —— 規則改了;宣告這段的全部實作:${all(d.ref)}` }); continue }
    const now = hashSection(section)
    if (!d.sha) errors.push({ program, ref: d.ref, message: `${where} 宣告沒有 sha(段落雜湊)—— 跑 node scripts/lib/implements-trace.mjs --stamp-files=${program.split('#')[0]} 蓋上目前的 ${now}` })
    else if (d.sha !== now) {
      if (!stale.has(d.ref)) stale.set(d.ref, { ref: d.ref, now, programs: [] })
      stale.get(d.ref).programs.push(where)
    }
    if (d.value) {
      const value = constantValue(programText, d.value)
      if (value === null) errors.push({ program, ref: d.ref, message: `${where} value:${d.value} 在程式裡找不到數字常數 —— 讀不到程式的值就比不了規則的值` })
      else if (!hasNumber(d.quote, value)) errors.push({ program, ref: d.ref, message: `${where} 程式的 ${d.value} = ${value},但規則引文「${d.quote}」裡沒有這個數 —— 程式的值 ≠ 規則的值` })
    }
  }
  for (const { ref, now, programs: list } of stale.values()) {
    errors.push({ program: list[0].split(':')[0], ref, message: `規則段落 ${ref} 變了(目前雜湊 ${now})—— 宣告這段的實作一起紅:${list.join('、')}。每支:同一個 PR 改判定或配對測試證明新規則的意思,或寫 @implements-reviewed <日期>: <理由>;再 --stamp-files 蓋新雜湊` })
  }
  return { errors, byRef, staleSections: [...stale.values()] }
}

/** 行尾註解:`//`(js)或 `#`(sh / py)前面是行首或空白才算(`https://`、`${#x}`、`$#` 不算)。字串裡的「 // 」會被當註解剝掉 —— 只會讓「改了」少算,不會讓沒改算成改了。 */
const trailingComment = (line, kind) => (kind === 'js' ? line.replace(/(^|\s)\/\/.*$/, '$1') : kind === 'md' ? line.replace(/<!--.*?-->/g, '') : line.replace(/(^|\s)#.*$/, '$1'))

/**
 * 程式的「判定」部分:去掉註解行、宣告行、行尾註解、空行,再去掉所有空白。
 * 只動空白 / 空行 / 註解 / 引文 / 雜湊 → 結果不變(2026-12-07 規格核對必修 1:多一個空行、行尾多一個空白、
 * 行尾註解改字、配對測試多一行註解,舊判法都當成「改了判定」放行)。
 */
export function logicOf(text, kind) {
  if (kind === 'json') return ''
  const lines = String(text ?? '').split('\n')
  const kept = kind === 'md'
    ? lines.filter((line) => !line.includes('@implements'))
    : lines.filter((line) => !commentLine(line, kind) && !line.includes('@implements'))
  return squash(kept.map((line) => trailingComment(line, kind)).join('\n'))
}

/** reviewed 理由裡的「」引文。 */
const quotesIn = (reason) => [...String(reason ?? '').matchAll(/「([^「」]+)」/g)].map((m) => squash(m[1])).filter(Boolean)

/**
 * reviewed 理由有沒有「引得出那段改了什麼」:
 * - 段落在這個 PR 變了 → 理由裡至少一段「」引文只出現在新版或只出現在舊版(= 指得出改動那一處);
 * - 段落沒變(只是宣告改指同段另一句)→ 理由裡至少一段「」引文逐字在該段裡。
 * 只寫「看過了」「不用改」這類沒有引文的理由一律不算。
 */
export function reasonCitesChange(reason, before, after) {
  const b = squash(before)
  const a = squash(after)
  const quotes = quotesIn(reason)
  if (b === a) return quotes.some((q) => a.includes(q))
  return quotes.some((q) => a.includes(q) !== b.includes(q))
}

/**
 * (d)PR 裡宣告動到的程式,判定 / 配對測試要有實質改動,或寫出引得出改動的 reviewed 理由。
 * 觸發(任一):
 *   ① 前後都有的段落,宣告(引文 / sha / 值)變了(含只重蓋 sha);
 *   ② 宣告改指別段(舊段拿掉、新段加上);
 *   ③ 舊版宣告的段落在這個 PR 變了,程式卻把那條宣告拿掉(用刪宣告躲規則變更)。
 * 放行(任一):判定的實質內容變了(logicOf)/ 配對測試的實質內容變了(同一把尺)/ 每個觸發的段落都有一則新的
 *   `@implements-reviewed` 理由引得出改動(reasonCitesChange)。
 * @param {{ program, kind, base: string|null, head: string|null, testKind?: string, testBase?: string|null, testHead?: string|null,
 *   sectionsOf?: (ref: string) => { before: string|null, after: string|null } }[]} changed
 */
export function judgeQuoteChanges(changed) {
  const out = []
  for (const { program, kind, base, head, testKind = 'js', testBase = null, testHead = null, sectionsOf = () => ({ before: null, after: null }) } of changed) {
    if (base === null || head === null) continue
    const before = parseImplements(base, kind)
    const after = parseImplements(head, kind)
    const keysOf = (decls) => {
      const map = new Map()
      for (const d of decls) { if (!map.has(d.ref)) map.set(d.ref, new Set()); map.get(d.ref).add(`${squash(d.quote)}\0${d.value ?? ''}\0${d.sha ?? ''}`) }
      return map
    }
    const b = keysOf(before.decls)
    const a = keysOf(after.decls)
    const sectionChanged = (ref) => { const { before: sb, after: sa } = sectionsOf(ref); return sb !== null && squash(sb) !== squash(sa ?? '') }
    const refs = [...a.keys()].filter((ref) => b.has(ref) && ([...a.get(ref)].some((q) => !b.get(ref).has(q)) || [...b.get(ref)].some((q) => !a.get(ref).has(q))))
    const dropped = [...b.keys()].filter((ref) => !a.has(ref))
    const droppedOnChange = dropped.filter(sectionChanged)
    const renamed = dropped.length && [...a.keys()].filter((ref) => !b.has(ref)).length
    if (!refs.length && !renamed && !droppedOnChange.length) continue
    const logicChanged = kind !== 'json' && logicOf(base, kind) !== logicOf(head, kind)
    const testChanged = testBase !== testHead && logicOf(testBase ?? '', testKind) !== logicOf(testHead ?? '', testKind)
    if (logicChanged || testChanged) continue
    const newReasons = after.reviewed.filter((line) => !before.reviewed.includes(line)).map((line) => line.replace(/^\d{4}-\d{2}-\d{2}:\s*/, ''))
    const triggered = [...new Set([...refs, ...droppedOnChange, ...(renamed && !refs.length && !droppedOnChange.length ? dropped : [])])]
    const uncited = triggered.filter((ref) => { const { before: sb, after: sa } = sectionsOf(ref); return !newReasons.some((reason) => reasonCitesChange(reason, sb ?? '', sa ?? sb ?? '')) })
    if (!uncited.length) continue
    const which = uncited.length ? uncited : ['(段落改指他處)']
    const how = newReasons.length ? '有新的 @implements-reviewed,但理由裡沒有一段「」引文指得出那段改了什麼(段落變了:引只在新版或只在舊版的字;段落沒變:引該段裡的原句)' : '判定、配對測試都沒有實質改動(只動空白 / 空行 / 註解不算),也沒有新的 @implements-reviewed 理由'
    out.push({ program, refs: which, message: `${program}:${which.join('、')} 的宣告在這個 PR 改了${droppedOnChange.some((ref) => which.includes(ref)) ? '(或在規則改了的同時被拿掉)' : ''} —— ${how}。不准只重蓋 / 拿掉宣告;改判定或測試證明新規則的意思,或同處寫「@implements-reviewed <日期>: <理由,用「」引出那段改了的字>」` })
  }
  return out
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
 * @param {Set<string>} coveredRefs  宣告的 ref(`檔#定位`;宣告上層標題 = 涵蓋底下各段,因為 sha 綁整棵子樹,子段一改宣告就紅)
 * @param {Set<string>} textOnlyRefs  textOnlyRules 的 ref —— 只涵蓋它指的那一段自己(sha 只綁該段自己的文字,不能替底下新增的段作保)
 * @returns {{ units: {ref, file, kind}[], uncovered: string[] }}
 */
export function ruleCoverage(ruleFiles, read, coveredRefs, textOnlyRefs = new Set()) {
  const { units, missing } = ruleUnits(ruleFiles, read, coveredRefs, textOnlyRefs)
  return { units: units.map(({ ref, file, kind }) => ({ ref, file, kind })), uncovered: [...missing, ...units.filter((u) => !u.by).map((u) => u.ref)] }
}

/**
 * 反方向的單位與它的著落(ruleCoverage、(k)(l) 改到就要判、半守句數共用這一份,不各算一次)。
 * 單位 = 標題自己的文字(到下一個任何級標題,扣掉 M-rule 列)/ 每一列 M-rule;own = 單位自己的文字(同 ownSection)。
 * by = 'implements'(有宣告實作它或它的上層標題;列只認指到那一列的)/ 'textOnly'(textOnlyRefs 指到這一段自己)/ null(沒著落)。
 * @returns {{ units: { ref, file, kind, start, ownEnd, own, by }[], missing: string[] }}
 */
export function ruleUnits(ruleFiles, read, coveredRefs, textOnlyRefs = new Set()) {
  const units = []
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
      if (!ownLines.slice(1).some((line) => line.trim() && !/^\s*<!--.*-->\s*$/.test(line))) continue
      const encloses = ({ range }) => range.kind !== 'row' && range.start <= h.start && h.ownEnd <= range.end
      const by = implRanges.some(encloses) ? 'implements' : textRanges.some(({ range }) => range.kind !== 'row' && range.start === h.start) ? 'textOnly' : null
      units.push({ ref: `${file}#${h.title.trim()}`, file, kind: 'heading', start: h.start, ownEnd: h.ownEnd, own: ownLines.join('\n'), by })
    }
    for (const r of outline.rows) {
      if (r.start < scope.start || r.start >= scope.end) continue
      const at = ({ range }) => range.kind === 'row' && range.start === r.start
      const by = implRanges.some(at) ? 'implements' : textRanges.some(at) ? 'textOnly' : null
      units.push({ ref: `${file}#${r.id}`, file, kind: 'row', start: r.start, ownEnd: r.end, own: outline.lines[r.start], by })
    }
  }
  return { units, missing }
}

// ── 改到就要判(k)與改到的句子要有著落(l);半守的句子(rule-placement.md「規則出處的存量」)──
/** 一個單位的句子(splitSentences;標題行、整行 HTML 註解不算,只留有字的)。比對前先做 scriptPathInvariant(腳本搬子資料夾不是規則改了)。 */
export function unitSentences(own) {
  return splitSentences(String(own ?? '').split('\n').filter((line) => !/^\s*#{1,6}\s/.test(line) && !/^\s*<!--.*-->\s*$/.test(line)).join('\n')).filter(hasWords)
}
const squashInv = (text) => squash(scriptPathInvariant(text))

/**
 * PR 改到的規則單位:改到的規則檔(changedFiles)裡,每個單位這次新寫 / 改寫的句子 = 在合併基底那一份整檔找不到的句子
 * (只改空白、搬位置、腳本搬子資料夾都不算)。readBase(檔) = null → 新檔,整份都算改到。
 * 刪句這裡看不到(只找新寫的句子),只有兩種段看得到:有宣告實作的段(@implements,(a) 的整段雜湊)與列了 textOnlyRules 的段(它的 sha)。
 * ruleCoveragePending 名單檔裡還沒判的段(沒宣告、也沒列 textOnlyRules),刪掉整句、或刪掉條件子句(剩下的字仍在基底那一句裡),
 * (k) 目前都看不到 —— 盲點記在 BL-311 evidence(167 ssot311 修正)。
 * @param {{ ref, file, kind, start, ownEnd, own, by }[]} units  ruleUnits 的結果
 * @returns {{ unit, sentences: string[] }[]}
 */
export function changedRuleUnits(units, readBase, changedFiles) {
  const baseCache = new Map()
  const baseOf = (file) => { if (!baseCache.has(file)) { const text = readBase(file); baseCache.set(file, text === null || text === undefined ? null : squashInv(text)) } return baseCache.get(file) }
  const out = []
  for (const unit of units) {
    if (!changedFiles.has(unit.file)) continue
    const base = baseOf(unit.file)
    const sentences = unitSentences(unit.own).filter((sentence) => base === null || !base.includes(squashInv(sentence)))
    if (sentences.length) out.push({ unit, sentences })
  }
  return out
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

/**
 * 一個單位的引文片段:fragments 裡指到這個單位或它的上層(列只認指到那一列的)的引文。
 * @param {{ file, anchor, quote }[]} fragments  @implements 宣告、textOnlyRules quote(textOnlyFragments)、reviewed 引文(reviewedFragments)都是這個形狀
 */
export function unitFragments(unit, fragments, rangeOf) {
  const encloses = (anchor) => {
    const range = rangeOf(unit.file, anchor)
    if (!range) return false
    return unit.kind === 'row' ? range.kind === 'row' && range.start === unit.start : range.kind !== 'row' && range.start <= unit.start && unit.ownEnd <= range.end
  }
  return fragments.filter((d) => d.file === unit.file && encloses(d.anchor)).map((d) => d.quote)
}

const refParts = (ref) => { const at = String(ref).indexOf('#'); return { file: String(ref).slice(0, at), anchor: String(ref).slice(at + 1) } }
/** textOnlyRules 帶 quote 的那幾筆 → { file, anchor, quote }(只有文字、沒有機械面的那一句)。 */
export function textOnlyFragments(textOnly) {
  return textOnly.filter((entry) => typeof entry?.quote === 'string' && String(entry.ref ?? '').includes('#')).map((entry) => ({ ...refParts(entry.ref), quote: entry.quote }))
}
/**
 * textOnlyRules 帶 `rest: true` 的那幾筆 → { file, anchor }:「有宣告實作的這一段,引文以外的句子判過、不必另加檢查」(整段一次判,sha 綁這段自己 ——
 * 這段再改一個字就要重判;rule-placement.md「規則出處的存量」)。
 */
export function textOnlyRest(textOnly) {
  return textOnly.filter((entry) => entry?.rest === true && String(entry.ref ?? '').includes('#')).map((entry) => ({ ...refParts(entry.ref), quote: '' }))
}

/**
 * 程式的 @implements-reviewed 理由裡的「」引文 → { file, anchor, quote }(那支程式宣告的每一段各一份):
 * 理由引出的句子 = 那支檢查的作者在規則改了的當下看過、判定判定不用改的那一句((d) 的產物;這裡只是把它當成「已判」讀,不另立機制)。
 * @param {{ decls: { file, anchor }[], reviewed: string[] }[]} programs
 */
export function reviewedFragments(programs) {
  return programs.flatMap((program) => {
    const quotes = (program.reviewed ?? []).flatMap((line) => [...String(line).matchAll(/「([^「」]+)」/g)].map((m) => m[1]))
    return quotes.length ? program.decls.flatMap((d) => quotes.map((quote) => ({ file: d.file, anchor: d.anchor, quote }))) : []
  })
}

const byFileOf = (list) => {
  const out = new Map()
  for (const item of list) { if (!out.has(item.file)) out.set(item.file, []); out.get(item.file).push(item) }
  return out
}

/**
 * 有實作宣告的單位裡,每一句的著落(純函式;(l) 與半守句數共用):
 *   guarded = 落在指到它(或上層)的 @implements 引文(那支檢查守這一句)
 *   textOnly = 引文沒蓋到、textOnlyRules quote 蓋到,或這段有 rest: true(只有文字,沒有機械面)
 *   reviewed = 前兩種都沒蓋到、宣告這段的程式在 @implements-reviewed 理由裡引過(看過、判定不用改 —— 沒守)
 *   unjudged = 三種都沒有(沒人判過這一句)
 * @returns {Map<string, 'guarded'|'textOnly'|'reviewed'|'unjudged'>}  key = squash(句子);只回傳不是 guarded 的句子
 */
export function sentenceStatuses(unit, { decls, textOnly, reviewed, rest = [] }, rangeOf) {
  // rest 只算列在這一段自己的那筆(不像引文可以由上層蓋到底下):rest 的 sha 只綁它自己那一段,上層的 rest 蓋到底下的段,底下改了也不會要人重判
  const restJudged = rest.some((r) => r.file === unit.file && (() => { const range = rangeOf(r.file, r.anchor); return Boolean(range) && range.kind === unit.kind && range.start === unit.start })())
  const keysOf = (fragments) => new Set(uncoveredSentences(unit.own, fragments).map(({ sentence }) => squash(sentence)))
  const fromDecls = unitFragments(unit, decls, rangeOf)
  const fromTextOnly = unitFragments(unit, textOnly, rangeOf)
  const fromReviewed = unitFragments(unit, reviewed, rangeOf)
  // 下一層沒有多出任何引文 = 結果與上一層相同,不重算(半守讀數每次對全部宣告段跑;2026-12-15 實測加上半守讀數後本閘 user CPU 多約三成,多數段沒有 textOnly / reviewed 引文,不必重算)
  const a = keysOf(fromDecls)
  const b = !a.size || restJudged ? a : fromTextOnly.length ? keysOf([...fromDecls, ...fromTextOnly]) : a
  const c = !a.size || restJudged ? b : fromReviewed.length ? keysOf([...fromDecls, ...fromTextOnly, ...fromReviewed]) : b
  const out = new Map()
  for (const key of a) out.set(key, !b.has(key) || restJudged ? 'textOnly' : !c.has(key) ? 'reviewed' : 'unjudged')
  return out
}

/**
 * (k)(l)判 PR 改到的規則單位(純函式)。
 *   (k) 改到就要判:改到的單位在 ruleCoveragePending 名單上的檔裡也不豁免 —— 沒著落(沒有宣告、沒有 textOnlyRules)→ 紅。
 *       名單外的檔本來就由 (h) 整份判,這裡不重複報。
 *   (l) 改到的句子要有著落:有實作宣告的單位(by = implements),改到的每一句的每個字(標點、空白、markdown 記號除外)要落在
 *       指到它(或上層)的 @implements 引文(守)、textOnlyRules quote(只有文字)或宣告它的程式 @implements-reviewed 理由的「」引文(看過、不用改)裡,
 *       或這段(或上層)有 textOnlyRules `rest: true`(引文以外的句子判過、不必另加檢查,整段一次判);
 *       三種都沒有 → 紅並指名那一句。整段只列 textOnlyRules(by = textOnly)的單位不判句:那筆的 sha 綁這段自己,改了就要重判。
 *       被接手的段(skip:@takes-over 指到的段與它底下)由 (i) 逐句判全段,這裡不重複報。
 * @param {{ decls, textOnly, reviewed }} fragments  皆為 { file, anchor, quote }[](textOnlyFragments / reviewedFragments)
 * @returns {{ errors: string[] }}
 */
export function judgeChangedRules({ changed, pendingFiles, fragments, read, skip = () => false }) {
  const errors = []
  const rangeOf = rangeCache(read)
  const indexed = { decls: byFileOf(fragments.decls), textOnly: byFileOf(fragments.textOnly), reviewed: byFileOf(fragments.reviewed), rest: byFileOf(fragments.rest ?? []) }
  const clipped = (text, n = 40) => (text.length > n ? `${text.slice(0, n)}…` : text)
  for (const { unit, sentences } of changed) {
    if (skip(unit)) continue
    if (!unit.by) {
      if (pendingFiles.has(unit.file)) errors.push(`改到就要判:${unit.ref} 這次改到了(「${clipped(sentences[0])}」),這份檔在 ruleCoveragePending 名單上也不豁免 —— 有檢查在守就在那支檢查宣告 @implements 這一段;只有文字就在 failure-class-registry.json textOnlyRules 加 { ref, sha, reason }`)
      continue
    }
    if (unit.by !== 'implements') continue
    const statuses = sentenceStatuses(unit, { decls: indexed.decls.get(unit.file) ?? [], textOnly: indexed.textOnly.get(unit.file) ?? [], reviewed: indexed.reviewed.get(unit.file) ?? [], rest: indexed.rest.get(unit.file) ?? [] }, rangeOf)
    for (const sentence of sentences) {
      if (statuses.get(squash(sentence)) !== 'unjudged') continue
      errors.push(`改到的句子要有著落:${unit.ref} 這次改到的「${clipped(sentence)}」沒落在任何 @implements 引文(守)、textOnlyRules quote(只有文字)或宣告這段的程式 @implements-reviewed 理由的「」引文(看過、不用改)—— 擇一把這一整句引出來;引文以外的句子判過、不必另加檢查,就在 textOnlyRules 加 { ref, sha, rest: true, reason }(這段再改就要重判)`)
    }
  }
  return { errors }
}

/**
 * 半守的句子(G-11 讀數,純函式):有實作宣告的單位裡,句子照 sentenceStatuses 分四類各幾句。
 * 不設名單:新的一句由 (l) 擋在改到的當下;既有的那幾類是讀數,印在本閘與 release:status 前先在這裡看得到。
 * @returns {{ units: number, sentences: number, guarded: number, textOnly: number, reviewed: number, unjudged: number, unjudgedUnits: number, unjudgedByFile: Record<string, number> }}
 */
export function unguardedSentences({ units, fragments, read, skip = () => false }) {
  const rangeOf = rangeCache(read)
  const indexed = { decls: byFileOf(fragments.decls), textOnly: byFileOf(fragments.textOnly), reviewed: byFileOf(fragments.reviewed), rest: byFileOf(fragments.rest ?? []) }
  const out = { units: 0, sentences: 0, guarded: 0, textOnly: 0, reviewed: 0, unjudged: 0, unjudgedUnits: 0, unjudgedByFile: {} }
  for (const unit of units) {
    if (unit.by !== 'implements' || skip(unit)) continue
    out.units += 1
    const total = unitSentences(unit.own).length
    out.sentences += total
    const statuses = sentenceStatuses(unit, { decls: indexed.decls.get(unit.file) ?? [], textOnly: indexed.textOnly.get(unit.file) ?? [], reviewed: indexed.reviewed.get(unit.file) ?? [], rest: indexed.rest.get(unit.file) ?? [] }, rangeOf)
    let notGuarded = 0
    for (const status of statuses.values()) { out[status] += 1; notGuarded += 1 }
    out.guarded += Math.max(0, total - notGuarded)
    const n = [...statuses.values()].filter((s) => s === 'unjudged').length
    if (n) { out.unjudgedUnits += 1; out.unjudgedByFile[unit.file] = (out.unjudgedByFile[unit.file] ?? 0) + n }
  }
  return out
}

/**
 * 規則檔各份還沒著落的單位數(G-10;ruleCoveragePending 名單上那幾份逐份數,寫進 baseline implementsDue[coverage:<檔>].units)。
 * @returns {Record<string, number>}
 */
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
    if (m) out.push({ file: m[1], anchor: m[2].trim(), ref: `${m[1]}#${m[2].trim()}`, line: index + 1 })
  })
  return out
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
    if (!byRef.has(t.ref)) byRef.set(t.ref, { ref: t.ref, file: t.file, anchor: t.anchor, section: section.replace(/\0/g, '\n'), programs: [] })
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
  return { errors, targets: [...byRef.values()].map(({ ref, file, anchor, programs: list }) => ({ ref, file, anchor, programs: list })) }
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

// 欠債名單的 id 與到期判定住 implements-debt.mjs(純函式、零 import:defense-health.mjs 要它,但不能經過本檔的
// direct-run.mjs → launch-browser.mjs → playwright;test_stop_self_audit.sh 照抄 import 鏈到沒有 node_modules 的暫存夾)。這裡原樣轉出。
export { DEBT_LISTS, IMPLEMENTS_DUE_HORIZON_DAYS, debtIdsOf, judgeDue } from './implements-debt.mjs'
import { IMPLEMENTS_DUE_HORIZON_DAYS, debtIdsOf, judgeDue } from './implements-debt.mjs'

// ── 防線 → 宣告住哪(failure-class-registry.json defenses 的每一種 id)──
export const SKILLS_DIR = 'packages/design-system/ds-canonical/skills'
export const HOOKS_DIR = 'packages/design-system/ds-canonical/hooks'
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
  if (text === null) return { decls: [], reviewed: [], missingFile: true }
  if (home.kind === 'section') return parseImplements(markdownSection(text, home.anchor) ?? '', 'md')
  return parseImplements(text, kindOf(home.path))
}

/** 把一段原文裡每個宣告的 sha 蓋成該段目前的雜湊(引文不在段裡的不動,回報)。 */
export function stampText(text, kind, readCanonical) {
  const problems = []
  let changed = 0
  const out = String(text).split('\n').map((line) => {
    if (!line.includes('@implements') || !commentLine(line, kind)) return line
    const m = DECL.exec(line)
    if (!m) return line
    const [whole, file, anchorRaw, quote] = m
    const section = sectionOf(readCanonical(file), file, anchorRaw.trim())
    if (section === null || !quoteInSection(section, quote)) { problems.push(`${file}#${anchorRaw.trim()}「${quote.slice(0, 30)}」`); return line }
    const sha = hashSection(section)
    const next = / sha:[0-9a-f]{12}/.test(whole) ? whole.replace(/ sha:[0-9a-f]{12}/, ` sha:${sha}`) : `${whole} sha:${sha}`
    if (next !== whole) changed += 1
    return line.replace(whole, next)
  })
  return { text: out.join('\n'), changed, problems }
}

// ── CLI ──
if (isDirectRun(import.meta.url)) {
  const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
  const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3)
  const readCanonical = (path) => (existsSync(join(ROOT, path)) ? readFileSync(join(ROOT, path), 'utf8') : null)
  const stampFiles = arg('stamp-files')
  if (stampFiles) {
    let problems = 0
    for (const file of stampFiles.split(',').filter(Boolean)) {
      const text = readCanonical(file)
      if (text === null) { console.log(`✗ ${file} 不存在`); problems += 1; continue }
      const result = stampText(text, kindOf(file), readCanonical)
      if (result.changed) writeFileSync(join(ROOT, file), result.text)
      console.log(`${result.problems.length ? '✗' : '·'} ${file}:蓋了 ${result.changed} 處${result.problems.length ? `;引文不在段裡、沒蓋:${result.problems.join(' | ')}` : ''}`)
      problems += result.problems.length
    }
    process.exit(problems ? 1 : 0)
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
  // --due:兩份規則出處欠債名單的到期日,真實時鐘(排程 packaging-canary.yml 跑;只用 node 內建,不需 npm ci)。--now=YYYY-MM-DD 釘住今天
  if (process.argv.includes('--due')) {
    const base = JSON.parse(readFileSync(join(ROOT, 'scripts', 'data', 'gate-reachability-baseline.json'), 'utf8'))
    const today = arg('now') ?? new Date().toISOString().slice(0, 10)
    const ids = debtIdsOf(base)
    const { missing, expired } = judgeDue({ ids, due: base.implementsDue, today, requireOwner: true })
    console.log(`規則出處欠債到期(${today}):名單 ${ids.length} 筆;過期 ${expired.length} 筆;沒寫到期日 ${missing.length} 筆`)
    for (const { id, expires } of expired) console.log(`  ✗ ${id}:到期日 ${expires} 已過 —— 補 @implements 宣告,或照 rule-placement.md「觸發層級」T6 退場 / 併入既有一列`)
    for (const id of missing) console.log(`  ✗ ${id}:沒有到期日、清不掉的理由與 owner(scripts/data/gate-reachability-baseline.json implementsDue)`)
    process.exit(expired.length + missing.length ? 1 : 0)
  }
  const who = arg('who')
  if (!who) { console.error('用法:node scripts/lib/implements-trace.mjs --who=<canonical 檔>[#<段>] | --check-files=<檔>,… | --stamp-files=<檔>,… | --due [--now=YYYY-MM-DD]'); process.exit(2) }
  const { execFileSync } = await import('node:child_process')
  const files = execFileSync('git', ['grep', '-l', '@implements', '--', 'scripts', HOOKS_DIR, SKILLS_DIR, '.github/workflows', 'packages/design-system/ds-canonical/references/failure-class-registry.json'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean)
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
