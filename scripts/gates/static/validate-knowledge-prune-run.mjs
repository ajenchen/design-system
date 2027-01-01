#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/skills/knowledge-prune/references/phase5-report-template.md#prune commit 訊息 「`Prune-Items` 只能是 ID 清單」
 * @implements packages/design-system/ds-canonical/skills/knowledge-prune/SKILL.md#Phase 5 — Final report 「它同時驗原話還在、刪掉的檔沒有讀者」
 * @implements packages/design-system/ds-canonical/skills/knowledge-prune/SKILL.md#Retire rules 「執行與指引的讀者都改完才動」
 * @implements packages/design-system/ds-canonical/skills/knowledge-prune/SKILL.md#Phase 0 — Baseline scan 「改一個元件要讀多少、常讀與最大的塊、同一句寫在兩處以上、斷掉的段名指標、沒有別的檔提到的檔」
 * @implements packages/design-system/ds-canonical/skills/knowledge-prune/SKILL.md#Phase 3 — Apply P0 + P1 fixes 「問原題、再換一個關鍵條件問一次」
 * @implements packages/design-system/ds-canonical/rules/self-verify.md#修元件的 bug:先看同類,再提交 「commit 訊息要有這一段」
 * @gate-contract
 *   保證: 一輪 /knowledge-prune 真的照 SKILL.md 走完 —— Phase 5 報告有範本規定的每一段、Metric delta 五列有數字、
 *         Retire rate 的 N / M 與百分比算得對、D1–D10 每維恰好一個判定、Retired 每項附 grep、
 *         metric snapshot 那一筆是這一輪寫的(base 與 --base 同一個 commit;不比日期)且數字與報告一致、
 *         Phase 1 每個 ID 都有結局(區間內、Prune-Items 列了這個 ID 的 commit,或「沒做 + 理由」),
 *         區間裡刪掉的 user 引文在 HEAD 還找得到、刪掉或搬走的檔沒有還在指它的讀者(不成立的逐筆寫在「沒掉東西的證明」)、
 *         改名或拿掉的段名沒有還在指它的指標、處置總表有內容、合併的那一列寫了四個案例而且近似情境是盲讀全對、
 *         最常讀與最大的知識檔每一塊都有處置、機器時間與 token 有寫,
 *         而且每個 prune commit 都記了 Prune-Items 與 Phase0-After(範本寫了第四格之後的 commit 要四格:最後一格 = memory 索引條數)
 *   紅: (a)–(m) 任一項拿掉一段 —— 少一段、少一列數字、百分比算錯、某維兩個判定、Retired 某項沒附 grep、snapshot 對不上、
 *       某個 ID 沒有結局或理由寫「下次再做 / 時間不夠」、sha 不在區間、引用的 commit 的 Prune-Items 沒有這個 ID(或根本不是
 *       prune commit)、prune commit 缺 trailer、Prune-Items 不是 ID 清單,
 *       user 引文從整個 repo 消失、刪掉的檔或段名還有讀者、找讀者的指令截斷輸出(head / -m)或用會略過檔案的 rg、合併沒寫四個案例、
 *       盲讀沒寫或有答錯、常讀的大塊漏一塊,
 *       或把兩個 P2 項塞進同一個 commit(不論 ID 之間用逗號、空白還是斜線)
 *       → 印出「❌ (字母)」並點名那一段 / 那個 ID / 那個 commit,exit 1;範本讀不到、缺代號、git 失敗、區間是空的 → exit 2(不是綠)
 *       --commits-only(ci.yml verify-static 每支 PR 跑 `--commits-only auto`):區間裡、標記 commit 之後的 prune commit 缺 trailer 或
 *       Prune-Items 不是 ID 清單 → (i) 紅;`auto` 找不到 base → exit 2
 *       同一次也看修元件的 commit((n);提交當下由 .husky/commit-msg 用 --commit-msg 先擋):主旨是 fix 或「修正:」、改到元件程式或共用樣式(註解、範例、純搬檔不算),
 *       訊息沒有「同類元件:」那一段、每一列都是自己改的檔、引的那一行不在那裡、或檢查點名的可疑元件(suspects)沒列 → 紅。沒改到元件但寫了那一段的,只驗引文。不判寫得對不對
 *   綠: 齊全的 fixture exit 0。scripts/tests/gates/static/test-validate-knowledge-prune-run.mjs 每次先用同一份齊全 fixture 證綠,再逐項拿掉一段證紅、
 *       並把範本段名改掉證明段名真的是從範本讀的;純讀檔與讀 git,不看時鐘,同一份輸入重複跑結果相同。
 *       --commits-only 的標記:標記是 HEAD 的祖先時,標記與它之前的 commit 不檢查(印出略過幾個);標記不在祖先鏈 → 照原區間檢查、不報錯
 *       --inventory 只列候選、不判,有候選也是 exit 0(同一個 commit 誰來跑都是同一份)
 *
 * ── 為什麼有這支 ──
 *
 * 2026-11-17 第二輪 knowledge-prune 的 Phase 5 報告(scratchpad prune2/prune-report.md「Self-improvement capture」)自己查出:
 * 上一輪沒照 SKILL.md 走完 —— Phase 1 沒有逐維結論、19 項只做 9 項其餘沒交代、沒有 Phase 5、被擋的指令沒告訴 user,
 * 而收尾用的是「推上去 + CI 綠」。CI 驗的是 repo 內容彼此一致,不驗流程有沒有走完;拿 CI 綠當 prune 完成,
 * 就是 meta-patterns M37 說的「拿當下剛好成立的觀察量代替要保證的性質」。共同根因是 SKILL.md 每一步都只是散文,
 * 沒有任何東西會在「沒照做」時變紅。本檔把 Phase 5 的完成條件變成可以紅的東西。
 *
 * ── 讀什麼、不讀什麼 ──
 *
 * 段名、Metric delta 的列名、Self-improvement 的小項、D1–D10 的維度清單,全部從
 * skills/knowledge-prune/references/phase5-report-template.md 讀(範本只有一個住所,M17)。
 * 本檔只認範本標題尾端的代號(`<!-- id: … -->`),用來知道「哪一段要做哪種檢查」。
 * markdown 只比標題列與列首文字,不解析排版:太嚴會誤紅,誤紅比沒有閘更糟。
 *
 * 用法:
 *   node scripts/gates/static/validate-knowledge-prune-run.mjs --report <md> --findings <md> --snapshot <jsonl> --base <commit> [--template <md>]
 *   node scripts/gates/static/validate-knowledge-prune-run.mjs --commits-only <base>..<head> [--marker <commit>]
 *   node scripts/gates/static/validate-knowledge-prune-run.mjs --commits-only auto [--marker <commit>]
 *     auto = base 用 story-layer-drift-invariant.mjs 的 resolveBase(同一條規則,不另寫一份):PR 是 origin/<GITHUB_BASE_REF> 的 merge-base、
 *     CI 上的 push / 手動觸發是 HEAD^、本機依序 origin/main → main;區間 = <base>..HEAD。ci.yml 用這個寫法(指令裡不出現 $GITHUB_*)。
 *     --marker 只給對照組用(合成 repo 換標記);CI 一律不帶,用下面的 COMMITS_ONLY_MARKER。
 *   node scripts/gates/static/validate-knowledge-prune-run.mjs --commit-msg <訊息檔>   (只看 (n),對暫存區;.husky/commit-msg)
 *   node scripts/gates/static/validate-knowledge-prune-run.mjs --inventory <commit> [--limit <n>]
 *     列候選(SKILL.md Phase 1):固定載入、改一個元件要讀多少、常讀與最大的塊、重複的句子、斷掉的段名指標、沒人指的檔。每類先印 10 筆,--limit 0 全印。
 * 結束碼:0 綠 / 1 紅 / 2 量具讀不到東西(範本、git、參數、空區間、auto 找不到 base)
 */
import { existsSync, readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join, matchesGlob, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createGitPathReader } from '../../lib/git-path-at-rev.mjs'
import { maskComments } from '../../lib/source-comments.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const SELF_PATH = 'scripts/gates/static/validate-knowledge-prune-run.mjs'
const TEMPLATE_PATH = 'packages/design-system/ds-canonical/skills/knowledge-prune/references/phase5-report-template.md'
const EXIT = Object.freeze({ green: 0, red: 1, instrument: 2 })
const FLAGS = Object.freeze(['report', 'findings', 'snapshot', 'base', 'commits-only', 'commit-msg', 'template', 'marker', 'inventory', 'limit'])

// --commits-only 的標記 commit(2026-11-20 knowledge-prune WP-21,反駁 A3 的工程決定;AI 推導,不是 user 拍板):
// 區間裡標記與它之前的 commit 不檢查。標記 = b0296c96「chore(integrate wave-a)」—— 第一波 21 包合回、本檔的紅面接進 PR 必過的那個 commit。
// 標記之前已合回的 8 個 prune commit(aa251c4b、f4d90a3c、1b390632、ab0c6b00、05085697、d5ad3793、07630462、7688c478)
// Prune-Items 不是 ID 清單或沒有 ID,而 commit 訊息不得改寫(knowledge-prune SKILL.md Non-goals「不刪歷史 commit / git log」、
// Phase 3「歷史不改寫,漏了事後補不回來」)—— 所以從標記之後起算,不另列 SHA 豁免清單(清單只會越長)。
// 標記不是 HEAD 的祖先(squash 合併進 main 之後 main 上沒有它;fixture repo 沒有它)→ 照原區間檢查,不報錯:
// squash 之後那 8 個 commit 也不在 main 上了。
const COMMITS_ONLY_MARKER = 'b0296c9603bc43c450ab1591eba597fa8c7d048f'

// 範本標題的代號 → 這一段做哪種檢查。段名本身不寫在這裡。
const SECTION = Object.freeze({
  report: 'report',
  metricDelta: 'metric-delta',
  retired: 'retired',
  rationale: 'rationale',
  dimensions: 'dimensions',
  outcomes: 'outcomes',
  humanOnly: 'human-only',
  blocked: 'blocked',
  selfImprovement: 'self-improvement',
  dispositions: 'dispositions',
  cost: 'cost',
  losses: 'losses',
  bigBlocks: 'big-blocks',
})

// 處置只有這五種(SKILL.md Phase 2);合併之後要重播的四個案例(SKILL.md Phase 3)。
const DISPOSITIONS = Object.freeze(['保留', '合併', '移動', '降成提醒', '退場'])
const REPLAY_CASES = Object.freeze(['舊錯例', '合法例外', '無關案例', '近似情境'])
// 近似情境由沒讀過舊版的人作答(SKILL.md Phase 3):寫「盲讀 答對/題數」,至少兩題(原題 + 換一個關鍵條件)。
const BLIND_READ = /盲讀\s*(\d+)\s*\/\s*(\d+)/
const MIN_BLIND_QUESTIONS = 2
// (j)(k) 看哪些檔被刪改:治理正本與檢查腳本。產生的檢視跟著正本重生,不另外比。
const HOMES = Object.freeze(['AGENTS.md', 'packages/design-system/ds-canonical', 'governance', 'infra/governance', 'scripts', '.github', ':(glob)**/*.spec.md'])
const NOT_HOMES = Object.freeze([':(exclude)packages/design-system/ds-canonical/fork', ':(exclude)governance/generated', ':(exclude)governance/control-plane.lock.json', ':(exclude)governance/merge-points'])
// 紀錄:裡面提到舊檔名是歷史,不是在用它。
const RECORDS = Object.freeze(['governance/planning/', 'governance/archive/', 'governance/backlog/', 'governance/merge-points/', 'governance/defense-verdicts/', '.claude/logs/',
  'packages/design-system/ds-canonical/skills/knowledge-prune/references/meta-pattern-history.md',
  'packages/design-system/ds-canonical/skills/design-system-audit/references/historical-bugs.md'])
// 產生的檢視:內容跟著正本走,不當候選、不當段名指標的讀者。
const GENERATED = Object.freeze(['.claude/', '.agents/', '.codex/', 'generated/', 'governance/generated/', 'template/', 'packages/design-system/product-template/', 'packages/design-system/ds-canonical/fork/'])
// 退役的 hook、測試與合成資料裡的指標是舊事或假資料,不算讀者。
const NOT_READERS = /(?:^|\/)(?:retired|tests?|test-fixtures)\//
// 人與 AI 會讀的知識檔(--inventory 與 (m) 看這些):每次都讀的、碰到某類檔才讀的、叫到才讀的。
const RULES_DIR = 'packages/design-system/ds-canonical/rules/'
const ON_DEMAND = Object.freeze(['packages/design-system/ds-canonical/skills/', 'packages/design-system/ds-canonical/references/', 'governance/memory/'])
const COMPONENT_DIR = /^packages\/design-system\/src\/components\/[^/]+\//
const PRODUCT_ROOT = 'template/ds-product-template/'
const RECENT_COMMITS = 300
const BLOCKS = 10
const MIN_SENTENCE = 24
// 「檔名「段名」」這種指標。段名常寫成「上層 › 下層」,逐節比。
const SECTION_POINTER = /([A-Za-z0-9_./-]+\.(?:md|mjs|sh))`?\)?\s*(?:的|之)?\s*「([^「」]{2,60})」/g
const USER_LINE = /user|使用者|原話|拍板|verbatim/i
const MIN_QUOTE = 6
// 截斷或會略過檔案的搜尋不能證明「沒有讀者」(meta-patterns M10「掃描不得截斷」)。
const TRUNCATED_SEARCH = /\|\s*(?:head|tail)\b|\s-m\s*\d|--max-count/
const PARTIAL_RG = /\brg(?=\s)(?![^`\n]*\s-uuu?\b)/

// AGENTS.md「# 自主執行 canonical」把延後列為反 pattern;「時間不夠」是 2026-11-17 報告「沒做的與理由」P1 段點名的無效理由。
const BANNED_REASONS = Object.freeze(['下次再做', '時間不夠', '下個 session', '省工', 'context budget'])
const ID_SOURCE = '[A-Z][A-Za-z0-9]*(?:[-#][A-Za-z0-9]+)+'
const LEADING_ID = new RegExp(`^\\s*(?:[-*+]|\\d+[.)]|\\|)\\s*\\**\`?(${ID_SOURCE})\`?\\**(?![A-Za-z0-9#-])(.*)$`)
// Prune-Items 只能是 ID 清單:ID 之間只准空白、逗號、頓號、斜線。只認逗號拆的話,「D9-01 D9-02」「D9-01 / D9-02」會被當成 1 個 ID。
const ID_IN_LIST = new RegExp(`(?<![A-Za-z0-9#-])${ID_SOURCE}(?![A-Za-z0-9#-])`, 'g')
const ID_LIST_SEPARATORS = /[\s,\uFF0C、/\uFF0F]+/g
const SHA_TOKEN = /\b[0-9a-f]{7,40}\b/g
const LEADING_SKIP = /^[\s:\uFF1A*`|—–-]*(?:沒做|未做|不做)(.*)$/
const SHA_ONLY = /^[0-9a-f]{7,40}$/
const ARROW_WITH_NUMBERS = /\d[^\n]*?(?:→|->)[^\n]*?\d/
const PHASE0_FORMAT = /^\d[\d,]*\s*\/\s*\d[\d,]*\s*\/\s*\d[\d,]*/
// 第四格 = memory 索引條數(session_start Check 8 的增量基準,BL-017 D8-01 修正,2026-12-07):四格都是數字、後面不得接字 ——
// Check 8 讀第四格的寫法同樣要求整格是數字,這裡與它對齊,免得 validator 綠、hook 卻讀不出。
const PHASE0_FORMAT_WITH_MEMORY = /^\d[\d,]*\s*\/\s*\d[\d,]*\s*\/\s*\d[\d,]*\s*\/\s*\d[\d,]*\s*$/
// 第四格從哪個 commit 起必填:那個 commit 自己的 tree 裡,範本(TEMPLATE_PATH)已寫了這個佔位字。看內容不看日期,同 ruleInForce。
const MEMORY_CELL_MARKER = '<memory 索引條數>'

class InstrumentError extends Error {}

// ─────────────────────────────── 文字工具 ───────────────────────────────

function stripDecor(text) {
  return text.replace(/<!--[\s\S]*?-->/g, '').replace(/\*\*/g, '').replace(/`/g, '').trim()
}

function stripNumbering(text) {
  return text.replace(/^(?:§\s*)?\d+(?:\.\d+)*[.、)]?\s+/, '')
}

/** 範本段名 = 標題去掉代號、編號與尾端括號說明(全形或半形)。 */
function headingKey(text) {
  let key = stripNumbering(stripDecor(text))
  for (let previous = ''; previous !== key;) {
    previous = key
    key = key.replace(/\s*[(（][^()（）]*[)）]\s*$/, '').trim()
  }
  return key
}

/** 逐行標記是否在 ``` / ~~~ 區塊裡:區塊裡的 `# …` 不是標題。 */
function toLines(text) {
  const out = []
  let fence = null
  text.split(/\r?\n/).forEach((raw, index) => {
    const opener = raw.match(/^\s*(`{3,}|~{3,})/)
    if (opener && (fence === null || opener[1][0] === fence)) {
      fence = fence === null ? opener[1][0] : null
      out.push({ text: raw, number: index + 1, fence: true })
      return
    }
    out.push({ text: raw, number: index + 1, fence: fence !== null })
  })
  return out
}

/** 列首文字:去掉條列符號 / 表格的第一根直線 / 粗體 / 反引號。 */
function rowText(text) {
  return stripDecor(text.replace(/^\s*(?:[-*+]|\d+[.)]|\|)\s*/, ''))
}

function splitCells(text) {
  return text.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((cell) => cell.trim())
}

function decimals(numberText) {
  return (String(numberText).split('.')[1] ?? '').length
}

/** 照寫出來的小數位四捨五入容許誤差。fraction=true 時至少看到小數第 2 位(0 不得冒充 0.011)。 */
function consistent(written, exact, { fraction = false } = {}) {
  const places = fraction ? Math.max(decimals(written), 2) : decimals(written)
  return Math.abs(Number(written) - exact) <= 0.5 * 10 ** -places + 1e-9
}

function short(text, length = 30) {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length > length ? `${flat.slice(0, length)}…` : flat
}

// ─────────────────────────────── 範本 ───────────────────────────────

function parseTemplate(path) {
  if (!existsSync(path)) throw new InstrumentError(`讀不到範本檔:${path}`)
  const text = readFileSync(path, 'utf8')
  const block = text.match(/^```markdown[^\n]*\n([\s\S]*?)^```[ \t]*$/m)
  if (!block) throw new InstrumentError(`範本檔裡找不到 \`\`\`markdown 報告範本區塊:${path}`)
  const sections = []
  let current = null
  for (const line of block[1].split('\n')) {
    const heading = line.match(/^(#{1,6})\s+(.+)$/)
    if (heading) {
      const id = heading[2].match(/<!--\s*id:\s*([a-z0-9-]+)\s*-->/)?.[1]
      if (!id) throw new InstrumentError(`範本標題沒有代號(<!-- id: … -->):${line.trim()}`)
      if (sections.some((section) => section.id === id)) throw new InstrumentError(`範本代號重複:${id}`)
      const key = headingKey(heading[2])
      if (!key) throw new InstrumentError(`範本標題去掉說明後是空的:${line.trim()}`)
      current = { id, key, lines: [] }
      sections.push(current)
      continue
    }
    if (current) current.lines.push(line)
  }
  for (const id of Object.values(SECTION)) {
    if (!sections.some((section) => section.id === id)) throw new InstrumentError(`範本缺代號 ${id} 的段落`)
  }
  for (const section of sections) {
    section.rows = section.lines
      .map((line) => line.match(/^-\s+([^*{\s][^:\n]*?):\s*(.*)$/))
      .filter(Boolean)
      .map((match) => ({ label: match[1].trim(), numeric: /\bB\s*→\s*A\b/.test(match[2]) }))
  }
  const byId = Object.fromEntries(sections.map((section) => [section.id, section]))
  const dims = byId[SECTION.dimensions].lines.map((line) => line.match(/^\|\s*\**(D\d+)(?!\d)/)?.[1]).filter(Boolean)
  if (!dims.length) throw new InstrumentError('範本「逐維三選一」表格沒有任何維度列')
  if (!byId[SECTION.metricDelta].rows.some((row) => row.numeric)) throw new InstrumentError('範本 Metric delta 沒有任何「B → A」列')
  const target = block[1].match(/target\s*≥\s*(\d+(?:\.\d+)?)\s*%/)?.[1]
  if (!target) throw new InstrumentError('範本的 Retire rate 行讀不到「target ≥ N%」')
  return { path, sections, byId, dims, target: Number(target) }
}

// ─────────────────────────────── 報告 ───────────────────────────────

function parseReport(text) {
  const lines = toLines(text)
  const headings = []
  lines.forEach((line, index) => {
    if (line.fence) return
    const match = line.text.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/)
    if (match) headings.push({ index, level: match[1].length, title: match[2], norm: stripNumbering(stripDecor(match[2])).toLowerCase() })
  })
  headings.forEach((heading, position) => {
    const next = headings.slice(position + 1).find((candidate) => candidate.level <= heading.level)
    heading.body = lines.slice(heading.index + 1, next ? next.index : lines.length)
  })
  return { lines, headings }
}

function findSection(report, key) {
  return report.headings.find((heading) => heading.norm.startsWith(key.toLowerCase())) ?? null
}

function substantive(body) {
  return body
    .filter((line) => !line.fence)
    .map((line) => rowText(line.text))
    .filter((text) => text && !/^[-|:\s]+$/.test(text))
}

function findRow(body, label) {
  const wanted = label.toLowerCase()
  return body.filter((line) => !line.fence && rowText(line.text).toLowerCase().startsWith(wanted))
}

function parseRetireRates(report) {
  const found = []
  for (const line of report.lines) {
    if (line.fence || !/retire rate/i.test(line.text)) continue
    const text = stripDecor(line.text)
    const percent = text.match(/(\d+(?:\.\d+)?)\s*%/)
    const ratio = text.match(/(\d+)\s*\/\s*(?:total\s+)?(\d+)/i)
    if (!percent || !ratio) continue
    found.push({ number: line.number, percent: percent[1], retired: Number(ratio[1]), total: Number(ratio[2]) })
  }
  return found
}

// ─────────────────────────────── findings 與 git ───────────────────────────────

function parseFindings(text) {
  const ids = new Map()
  for (const line of toLines(text)) {
    if (line.fence) continue
    const match = line.text.match(LEADING_ID)
    if (!match || ids.has(match[1])) continue
    ids.set(match[1], { id: match[1], priority: match[2].match(/\[(P0|P1|P2E|P2H|P2)\]/)?.[1] ?? null })
  }
  return [...ids.values()]
}

function gitResult(args) {
  const result = spawnSync('git', args, { cwd: process.cwd(), encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
  return { ok: !result.error && result.status === 0, stdout: result.stdout ?? '', stderr: (result.stderr || result.error?.message || '').trim() }
}

function git(args) {
  const result = gitResult(args)
  if (!result.ok) throw new InstrumentError(`git ${args.join(' ')} 失敗:${result.stderr}`)
  return result.stdout
}

/** 把 sha / ref 解成完整 commit sha;解不到回 null(由呼叫端決定是紅還是量具失效)。 */
function resolveCommit(ref) {
  const result = gitResult(['rev-parse', '--verify', '--quiet', `${ref}^{commit}`])
  return result.ok ? result.stdout.trim() : null
}

function listCommits(range, exclude = []) {
  return git(['log', '--reverse', '--format=%H%x1f%B%x1e', range, ...exclude.map((sha) => `^${sha}`), '--'])
    .split('\x1e')
    .map((chunk) => chunk.replace(/^\n+/, ''))
    .filter((chunk) => chunk.trim())
    .map((chunk) => {
      const [sha, ...rest] = chunk.split('\x1f')
      const message = rest.join('\x1f')
      return { sha: sha.trim(), message, subject: message.split('\n')[0].trim() }
    })
}

function isPruneSubject(subject) {
  const header = subject.match(/^([A-Za-z]+)(?:\(([^)]*)\))?!?:/)
  return Boolean(header) && (header[1].toLowerCase() === 'prune' || /knowledge-prune/i.test(header[2] ?? ''))
}

const inForceCache = new Map()

// 本檔在某個 commit 那時候的路徑跟著改名走(lib/git-path-at-rev.mjs;git 一樣在 process.cwd() 跑):BL-315 把本檔從 scripts/ 搬進
// scripts/gates/static/,搬檔之前的 prune commit 用新路徑查不到本檔,會被當成「早於本規則」不檢查(M37:搬走了 ≠ 還沒有)
const selfPaths = createGitPathReader({ git: gitResult })

/** 規則生效 = 那個 commit 自己的 tree 已經有本檔(改名前的路徑也算)。看的是 commit 的內容,不是日期。 */
function ruleInForce(sha) {
  if (!inForceCache.has(sha)) {
    let at
    try { at = selfPaths.pathAt(sha, SELF_PATH) } catch (error) { throw new InstrumentError(`查 ${sha.slice(0, 8)} 有沒有 ${SELF_PATH} 失敗:${error.message}`) }
    inForceCache.set(sha, at !== null)
  }
  return inForceCache.get(sha)
}

const memoryCellCache = new Map()

/** 第四格必填 = 那個 commit 自己的 tree 裡,範本已寫了 MEMORY_CELL_MARKER(範本不在那棵樹 = 還沒有這條規則)。 */
function memoryCellInForce(sha) {
  if (!memoryCellCache.has(sha)) {
    const result = gitResult(['show', `${sha}:${TEMPLATE_PATH}`])
    memoryCellCache.set(sha, result.ok && result.stdout.includes(MEMORY_CELL_MARKER))
  }
  return memoryCellCache.get(sha)
}

/** 不靠 git 的 trailer 解析:派工格式在 Phase0-After 與 Co-Authored-By 之間隔了空行,git 只認最後一段。 */
function lastLine(message, key) {
  let value = null
  for (const match of message.matchAll(new RegExp(`^${key}:[ \\t]*(.*)$`, 'gim'))) value = match[1].trim()
  return value
}

/** 從 Prune-Items 抽出不重複的 ID;拿掉 ID 與分隔符之後還剩的字 = leftover(不得有)。 */
function parseIdList(text) {
  const ids = [...new Set([...text.matchAll(ID_IN_LIST)].map((match) => match[0]))]
  const leftover = text.replace(ID_IN_LIST, ' ').replace(ID_LIST_SEPARATORS, ' ').trim()
  return { ids, leftover }
}

// ─────────────────────────────── 沒掉東西的證明 ───────────────────────────────

const squash = (text) => text.replace(/\s+/g, '')

const indentOf = (line) => line.match(/^\s*/)[0].length

/**
 * 帶出這一行的那一行:「> 引文」往上找第一行不是引用的字;縮排的(清單子項)往上找縮排較淺的;頂層清單往上找清單前那一行;
 * 其餘 = 同一段的第一行。中間最多隔一個空行。沒有就回空字串。
 */
function leadLine(lines, index) {
  const self = lines[index]
  const quoted = /^\s*>/.test(self)
  const listed = /^\s*(?:[-*+]|\d+[.)、])\s/.test(self)
  const indent = indentOf(self)
  let blanks = 0
  let first = ''
  for (let at = index - 1; at >= 0; at -= 1) {
    const line = lines[at]
    if (!line.trim()) {
      if (!(quoted || listed || indent > 0) || ++blanks > 1) return first
      continue
    }
    if (quoted) { if (!/^\s*>/.test(line)) return line; blanks = 0; continue }
    if (indent > 0) { if (indentOf(line) < indent) return line; blanks = 0; continue }
    if (listed) { if (indentOf(line) === 0 && !/^(?:[-*+]|\d+[.)、])\s/.test(line)) return line; blanks = 0; continue }
    first = line
  }
  return first
}

/**
 * HEAD 每一個檔的內容接成一塊,一次讀進來找:幾千句各跑一次 git grep 要十幾分鐘,這樣幾秒。
 * 檔與檔之間夾著 git 的「編號 blob 大小」那一行,一句話不會跨兩個檔接起來。
 */
function headBytes() {
  const ids = git(['ls-tree', '-r', 'HEAD']).split('\n').filter((line) => line.startsWith('100')).map((line) => line.split(/\s+/)[2])
  const result = spawnSync('git', ['cat-file', '--batch'], { cwd: process.cwd(), input: `${ids.join('\n')}\n`, maxBuffer: 1024 * 1024 * 1024 })
  if (result.error || result.status !== 0) throw new InstrumentError(`讀不到 HEAD 的檔:${result.error?.message || result.stderr}`)
  return result.stdout
}

/** 區間裡從治理檔刪掉、而且那一行或帶出它的那一行提到 user 的引文;還在 HEAD 任何一個追蹤檔裡的不算消失。 */
function vanishedQuotes(base) {
  const quotes = new Map()
  let file = ''
  let oldLines = null
  let at = 0
  for (const line of git(['diff', '-U0', '--no-renames', '--no-color', '--no-ext-diff', `${base}..HEAD`, '--', ...HOMES, ...NOT_HOMES]).split('\n')) {
    if (line.startsWith('--- ')) { file = line.slice(4).replace(/^a\//, ''); oldLines = null; continue }
    const hunk = /^@@ -(\d+)/.exec(line)
    if (hunk) { at = Number(hunk[1]) - 1; continue }
    if (!line.startsWith('-')) continue
    const index = at
    at += 1
    if (!line.includes('「')) continue
    if (!USER_LINE.test(line)) {
      oldLines ??= git(['show', `${base}:${file}`]).split('\n')
      if (!USER_LINE.test(leadLine(oldLines, index))) continue
    }
    for (const [, quote] of line.matchAll(/「([^「」]+)」/g)) if (squash(quote).length >= MIN_QUOTE && !quotes.has(quote)) quotes.set(quote, file)
  }
  const tree = quotes.size ? headBytes() : null
  const missing = [...quotes].filter(([quote]) => !tree.includes(Buffer.from(quote)))
  if (!missing.length) return { total: quotes.size, missing }
  // 搬家時只換了行或空白的,不算消失:對這個區間改過的檔去空白再比一次
  const changed = git(['diff', '--name-only', '--no-renames', '--diff-filter=AM', '-z', `${base}..HEAD`]).split('\0').filter(Boolean)
  const corpus = changed.map((path) => squash(gitResult(['show', `HEAD:${path}`]).stdout)).join('\n')
  return { total: quotes.size, missing: missing.filter(([quote]) => !corpus.includes(squash(quote))) }
}

/** 區間裡刪掉或搬走的治理檔,HEAD 還有誰提到它(產生的檢視也是讀者;紀錄類的檔不算)。 */
function danglingReaders(base) {
  const gone = git(['diff', '--name-only', '--no-renames', '--diff-filter=D', '-z', `${base}..HEAD`, '--', ...HOMES, ...NOT_HOMES]).split('\0').filter(Boolean)
  const names = new Map()
  for (const path of git(['ls-tree', '-r', '--name-only', '-z', 'HEAD']).split('\0').filter(Boolean)) names.set(path.split('/').at(-1), path)
  const found = []
  for (const path of gone) {
    const parts = path.split('/')
    // 同名檔還在別處時,單看檔名分不出指的是哪一份,改用「上一層/檔名」
    const key = names.has(parts.at(-1)) ? parts.slice(-2).join('/') : parts.at(-1)
    const hits = gitResult(['grep', '-lF', '-z', '-e', key, 'HEAD', '--'])
    if (!hits.ok && hits.stderr) throw new InstrumentError(`找 ${key} 的讀者失敗:${hits.stderr}`)
    for (const hit of hits.stdout.split('\0').filter(Boolean)) {
      const reader = hit.replace(/^HEAD:/, '')
      if (!RECORDS.some((prefix) => reader.startsWith(prefix))) found.push({ path, key, reader })
    }
  }
  return { total: gone.length, found }
}

// ─────────────────────────────── 候選清單 ───────────────────────────────

const startsWithAny = (path, prefixes) => prefixes.some((prefix) => path.startsWith(prefix))
const basename = (path) => path.split('/').at(-1)
/** 比段名用:全形半形、空白、粗體、反引號不算差別。 */
const plain = (text) => text.normalize('NFKC').replace(/[\s`*「」\\]/g, '')

const treeCache = new Map()
/** 某個 commit 的檔名與內容(快取;內容讀不到回空字串)。 */
function treeAt(rev) {
  if (!treeCache.has(rev)) {
    const paths = git(['ls-tree', '-r', '--name-only', '-z', rev]).split('\0').filter(Boolean)
    const byName = new Map()
    for (const path of paths) byName.set(basename(path), [...(byName.get(basename(path)) ?? []), path])
    const texts = new Map()
    const read = (path) => {
      if (!texts.has(path)) texts.set(path, gitResult(['show', `${rev}:${path}`]).stdout)
      return texts.get(path)
    }
    const plains = new Map()
    const readPlain = (path) => {
      if (!plains.has(path)) plains.set(path, plain(read(path)))
      return plains.get(path)
    }
    treeCache.set(rev, { paths, byName, read, readPlain })
  }
  return treeCache.get(rev)
}

/** 規則檔開頭 `paths:` 底下的樣式;沒寫 = 每次都載入,回 null。 */
function rulePaths(text) {
  const front = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? ''
  if (!/^paths\s*:/m.test(front)) return null
  return [...front.matchAll(/^\s*-\s*["']?([^"'\n]+?)["']?\s*$/gm)].map((match) => match[1])
}

const charsOf = (text) => [...text].length

/**
 * 知識檔清單。reads = 最近 RECENT_COMMITS 個 commit 裡,有幾個改到的檔會讓人讀到它;叫到才讀的沒有觸發條件可數 = null。
 * 不用遙測、不用 GitHub:同一個 commit 誰來跑都一樣。
 */
function knowledgeFiles(rev, prefix = '') {
  const tree = treeAt(rev)
  const commits = prefix ? [] : git(['log', '-n', String(RECENT_COMMITS), '--no-merges', '--format=%x1e', '--name-only', '-z', rev])
    .split('\x1e').map((chunk) => chunk.split(/[\0\n]+/).filter(Boolean)).filter((files) => files.length)
  const files = []
  for (const path of tree.paths) {
    if (!path.endsWith('.md') || (!prefix && startsWithAny(path, [...RECORDS, ...GENERATED])) || !path.startsWith(prefix)) continue
    const local = path.slice(prefix.length)
    const always = local === 'AGENTS.md' || local === 'CLAUDE.md'
    const rule = local.startsWith(RULES_DIR) && !local.slice(RULES_DIR.length).includes('/')
    const spec = local.endsWith('.spec.md')
    const demand = startsWithAny(local, ON_DEMAND)
    if (!always && !rule && !spec && !demand) continue
    const globs = rule ? rulePaths(tree.read(path)) : null
    const folder = path.slice(0, path.length - basename(path).length)
    const triggers = spec ? (file) => file.startsWith(folder) : globs ? (file) => globs.some((glob) => matchesGlob(file, glob)) : null
    const kind = always || (rule && !globs) ? 'fixed' : triggers ? 'path' : 'demand'
    const reads = kind === 'fixed' ? commits.length : kind === 'path' ? commits.filter((list) => list.some(triggers)).length : null
    files.push({ path, kind, spec, triggers, chars: charsOf(tree.read(path)), reads })
  }
  return files
}

const heavier = (key) => (a, b) => b[key] - a[key] || (a.path < b.path ? -1 : 1)

/** 要逐塊處置的檔:最常讀 × 最長的 10 份,加上叫到才讀的裡面最長的 10 份。 */
function bigBlocks(files) {
  const often = files.filter((file) => file.reads !== null).map((file) => ({ ...file, load: file.chars * file.reads })).sort(heavier('load')).slice(0, BLOCKS)
  return { often, rare: files.filter((file) => file.reads === null).sort(heavier('chars')).slice(0, BLOCKS) }
}

/** 改一個元件要讀的字數 = 每次都讀的 + 改它的 .tsx 會載入的規則 + 它資料夾裡的規格。 */
function taskLoads(rev, files) {
  const folders = [...new Set(treeAt(rev).paths.filter((path) => path.endsWith('.spec.md')).map((path) => path.match(COMPONENT_DIR)?.[0]).filter(Boolean))]
  const sum = (list) => list.reduce((total, file) => total + file.chars, 0)
  const fixed = sum(files.filter((file) => file.kind === 'fixed'))
  return folders.map((folder) => ({
    path: folder,
    chars: fixed + sum(files.filter((file) => file.kind === 'path' && (file.spec ? file.path.startsWith(folder) : file.triggers(`${folder}component.tsx`)))),
  })).sort(heavier('chars'))
}

/** 同一句話(去掉空白與標記後至少 MIN_SENTENCE 個字)寫在兩處以上;程式碼區塊與規則出處註解是照抄的,不算。 */
function repeatedSentences(rev, files) {
  const seen = new Map()
  for (const { path } of files) {
    for (const line of toLines(treeAt(rev).read(path))) {
      if (line.fence || line.text.trimStart().startsWith('<!--')) continue
      for (const part of line.text.split(/[。;；]|\s\|\s/)) {
        const key = plain(part).replace(/^[-|>#\d.)、]+/, '')
        if (key.length >= MIN_SENTENCE) seen.set(key, [...(seen.get(key) ?? []), `${path}:${line.number}`])
      }
    }
  }
  return [...seen].filter(([, places]) => places.length > 1)
    .map(([path, places]) => ({ path, places, chars: (places.length - 1) * path.length })).sort(heavier('chars'))
}

/** HEAD(或任一 commit)裡每一個「檔名「段名」」指標;紀錄與產生的檢視不算讀者。 */
function sectionPointers(rev) {
  const pointers = []
  const lines = gitResult(['grep', '-nIzE', '-e', '\\.(md|mjs|sh)`?\\)? *(的|之)? *「', rev, '--'])
  if (!lines.ok && lines.stderr) throw new InstrumentError(`找段名指標失敗:${lines.stderr}`)
  for (const line of lines.stdout.split('\n')) {
    const [name, number, ...rest] = line.split('\0')
    const reader = name.slice(rev.length + 1)
    if (number === undefined || NOT_READERS.test(reader) || startsWithAny(reader, [...RECORDS, ...GENERATED])) continue
    for (const [, file, section] of rest.join('\0').matchAll(SECTION_POINTER)) pointers.push({ reader, number, file, section })
  }
  return pointers
}

/** 指標指的那一段在不在:true / false;那份檔不在這棵樹 = null(由 (k) 的「刪掉的檔」管)。 */
function sectionExists(rev, { reader, file, section }) {
  const tree = treeAt(rev)
  const parts = file.split('/')
  let targets = tree.byName.get(parts.at(-1)) ?? []
  // 每支技能都有 SKILL.md:寫了上一層就認那一支,沒寫就是自己這支
  if (parts.at(-1) === 'SKILL.md') targets = targets.filter((path) => (parts.length > 1 ? path.endsWith(`/${parts.at(-2)}/SKILL.md`) : path.slice(0, -'SKILL.md'.length) === `${reader.split('/skills/')[0]}/skills/${reader.split('/skills/')[1]?.split('/')[0]}/`))
  targets = targets.filter((path) => !startsWithAny(path, GENERATED))
  if (!targets.length) return null
  const wanted = [plain(section), ...(/[›/→]/.test(section) ? [section.split(/[›/→]/).map(plain).filter(Boolean)] : [])]
  return targets.some((path) => wanted.some((want) => [want].flat().every((word) => tree.readPlain(path).includes(word))))
}

/** 這一輪弄斷的:起點那棵樹找得到那一段、HEAD 找不到。起點就已經斷的不算這一輪的,由 --inventory 列。 */
function brokenPointers(base) {
  const all = sectionPointers('HEAD')
  return { total: all.length, found: all.filter((pointer) => sectionExists('HEAD', pointer) === false && sectionExists(base, pointer) === true) }
}

/** 叫到才讀、卻除了自己與索引(README.md / MEMORY.md)沒有任何非紀錄檔提到檔名的。零個讀者只是候選:還要查用目錄讀檔的程式與使用端。 */
function unmentioned(rev, files) {
  const isIndex = (path) => /^(?:README|MEMORY)\.md$/.test(basename(path))
  const mentioned = new Set()
  for (const hit of git(['grep', '-IzoE', '-e', '[A-Za-z0-9_.-]+\\.md', rev, '--']).split('\n')) {
    const [name, word] = hit.split('\0')
    const reader = name.slice(rev.length + 1)
    if (word && basename(reader) !== word && !isIndex(reader) && !startsWithAny(reader, [...RECORDS, ...GENERATED])) mentioned.add(word)
  }
  return files.filter((file) => file.kind === 'demand' && !isIndex(file.path) && !mentioned.has(basename(file.path))).sort(heavier('chars'))
}

function runInventory(rev, limitText = String(BLOCKS)) {
  if (!/^\d+$/.test(limitText)) throw new InstrumentError(`--limit 要給數字(0 = 全部),收到「${limitText}」`)
  const sha = resolveCommit(rev)
  if (!sha) throw new InstrumentError(`--inventory ${rev} 解不到 commit`)
  const files = knowledgeFiles(sha)
  if (!files.length) throw new InstrumentError(`${rev} 裡沒有任何知識檔 —— 量不到,不是「沒有候選」`)
  const limit = Number(limitText) || Infinity
  const list = (title, rows, show) => {
    console.log(`\n${title}:${rows.length}${rows.length > limit ? `(印前 ${limit};全部加 --limit 0)` : ''}`)
    for (const row of rows.slice(0, limit)) console.log(`- ${show(row)}`)
  }
  const fixedOf = (group) => group.filter((file) => file.kind === 'fixed').reduce((total, file) => total + file.chars, 0)
  const product = knowledgeFiles(sha, PRODUCT_ROOT)
  const tasks = taskLoads(sha, files)
  const { often, rare } = bigBlocks(files)
  console.log(`=== knowledge-prune 候選清單(${sha.slice(0, 8)};只列、不判)===`)
  console.log(`固定載入(DS 端):${fixedOf(files)} 字元`)
  console.log(`固定載入(產品端):${product.length ? `${fixedOf(product)} 字元` : `量不到(沒有 ${PRODUCT_ROOT})`}`)
  console.log(`改一個元件要讀(中位數):${tasks.length ? `${tasks[Math.floor(tasks.length / 2)].chars} 字元` : '量不到(沒有元件規格)'}`)
  list('改一個元件要讀最多的', tasks, (row) => `${row.path} ${row.chars} 字元`)
  list(`常讀的大塊(字元 × 最近 ${RECENT_COMMITS} 個 commit 裡會讀到它的次數)`, often, (row) => `${row.path} ${row.chars} × ${row.reads}`)
  list('叫到才讀的大塊', rare, (row) => `${row.path} ${row.chars}`)
  list('同一句寫在兩處以上', repeatedSentences(sha, files), (row) => `「${short(row.path, 60)}」 ${row.places.join('、')}`)
  list('段名指標斷掉', sectionPointers(sha).filter((pointer) => sectionExists(sha, pointer) === false), (row) => `${row.reader}:${row.number} → ${row.file}「${row.section}」`)
  list('沒有別的檔提到', unmentioned(sha, files), (row) => `${row.path} ${row.chars}`)
  return EXIT.green
}

// ─────────────────────────────── 各項檢查 ───────────────────────────────

function checkCommits(commits, { findingsPriority = new Map() } = {}) {
  const problems = []
  const notes = []
  const itemsBySha = new Map()
  let checked = 0
  let grandfathered = 0
  let pruneCount = 0
  let fullScope = 0
  for (const commit of commits) {
    if (!isPruneSubject(commit.subject)) continue
    pruneCount += 1
    const tag = `${commit.sha.slice(0, 8)}「${short(commit.subject, 40)}」`
    if (!ruleInForce(commit.sha)) {
      grandfathered += 1
      notes.push(`· ${tag} 早於本規則(那個 commit 的 tree 沒有 ${SELF_PATH}),不檢查`)
      continue
    }
    checked += 1
    const items = lastLine(commit.message, 'Prune-Items')
    const { ids, leftover } = parseIdList(items ?? '')
    itemsBySha.set(commit.sha, new Set(ids))
    if (!items) problems.push(`${tag} 缺 Prune-Items(這個 commit 處理了哪幾個 Phase 1 ID)`)
    else {
      if (!ids.length) problems.push(`${tag} 的 Prune-Items「${short(items)}」裡沒有任何 ID(要寫 Phase 1 的 ID,例 D4-02)`)
      if (leftover) problems.push(`${tag} 的 Prune-Items「${short(items)}」不是 ID 清單:除了 ID 與分隔符(空白、逗號、頓號、斜線)還有「${short(leftover)}」`)
    }
    const phase0 = lastLine(commit.message, 'Phase0-After')
    const needsMemory = memoryCellInForce(commit.sha)
    const phase0Shape = needsMemory
      ? `<bootstrap 行數>/<hook 數>/<meta-patterns 字數>/${MEMORY_CELL_MARKER}`
      : '<bootstrap 行數>/<hook 數>/<meta-patterns 字數>'
    if (!phase0) problems.push(`${tag} 缺 Phase0-After(${phase0Shape})`)
    else if (!(needsMemory ? PHASE0_FORMAT_WITH_MEMORY : PHASE0_FORMAT).test(phase0)) problems.push(`${tag} 的 Phase0-After「${short(phase0)}」不是 ${phase0Shape}`)
    const scope = lastLine(commit.message, 'Prune-Scope')
    if (scope !== null && scope !== 'full') problems.push(`${tag} 的 Prune-Scope「${short(scope)}」只准 full(局部輪不寫這一行)`)
    if (scope === 'full') fullScope += 1
    const declared = /\bP2[EH]?\b/i.test(lastLine(commit.message, 'Prune-Priority') ?? '')
    const fromFindings = ids.filter((id) => /^P2/.test(findingsPriority.get(id) ?? ''))
    if ((declared || fromFindings.length) && ids.length > 1) {
      const why = declared ? 'Prune-Priority 宣告 P2' : `findings 把 ${fromFindings.join('、')} 標成 P2`
      problems.push(`${tag} 是 P2 項(${why}),只准 1 個 ID,卻有 ${ids.length} 個:${ids.join(', ')}`)
    }
  }
  const summary = `區間 ${commits.length} 個 commit;prune commit ${pruneCount} 個(檢查 ${checked}、早於本規則 ${grandfathered})`
  return { problems, notes, summary, itemsBySha, fullScope }
}

// (n) 修元件的 commit:底線開頭的是範例用的檔,不算元件程式
const COMPONENT_CODE = /^packages\/design-system\/src\/(?:components|patterns|lib|styles|tokens|hooks)\/(?!.*(?:\/_|\/stories-helpers\/|\.(?:stories|test|spec)\.)).+\.(?:tsx?|css)$/
const SIBLING_SHAPE = `照這個樣子補一段(前後各空一行):

同類元件:
- <元件> — <這次修的是哪一種情況,例:載入中> — 有 / 沒有同樣的錯 — <檔>:<行>「<那一行的原文>」

一行一個,至少一個不是這次改的檔;原文引不出來 = 它也有同樣的錯,這次一起修。真的沒有同類:- 沒有同類 — <怎麼找的、搜尋字>
同類 = 長得像,或用到同一支共用程式(self-verify.md 最前面)。`

/** 訊息裡的「同類元件:」那一段(到空行為止);補寫前面漏的 → 「同類元件(補 <短碼>):」。沒有 → null */
function siblingRows(message, missing = null) {
  // 標題下面空一行再列也算
  const found = [...message.replace(/^(同類元件.*[:\uff1a])[ \t]*\n(?:[ \t]*\n)+/gm, '$1\n').matchAll(/^同類元件(?:[(\uff08]補 ([0-9a-f]{7,40})[)\uff09])?[:\uff1a](.*(?:\n(?!\s*$).*)*)/gm)].find((hit) => (missing ? hit[1] && missing.startsWith(hit[1]) : !hit[1]))
  return found ? found[2].split('\n').map((line) => line.trim()).filter((line) => line && !/^[A-Z][A-Za-z]*-[\w-]+:/.test(line)) : null
}

const STYLE_NAME = /^[a-z[][\w:[\]./%#*~+-]*-[\w:[\]./%#*~+-]+$/
const styleNames = (line) => [...new Set(line.split(/[\s'"`,(){}<>;=?&|!]+/).filter((word) => STYLE_NAME.test(word)))]

/** 一行 → 那些樣式名真的設了哪些 CSS 屬性(連 hover: 這類狀態),問 Tailwind 自己的編譯器,不自己列對照表。沒裝套件 → null */
async function loadCssReader() {
  const sheet = await import('@tailwindcss/node').then(({ __unstable__loadDesignSystem: load }) => load(['tailwindcss', './packages/design-system/src/styles/tokens.css', './packages/design-system/src/styles/base.css'].map((path) => `@import "${path}";`).join('\n'), { base: ROOT })).catch(() => null)
  if (!sheet) return null
  const known = new Map()
  return (line) => {
    const names = [...new Set(line.match(/(?:[\w:./%#*~+&>!@-]|\[(?!['"`])[^\]\s]*\])+/g) ?? [])], fresh = names.filter((name) => !known.has(name))
    sheet.candidatesToCss(fresh).forEach((css, index) => {
      const state = /^(?:(?:[^:[\]]|\[[^\]]*\])+:)*/.exec(fresh[index])[0]
      known.set(fresh[index], new Set([...(css ?? '').matchAll(/^\s+([a-z][a-z-]+): /gm)].map((hit) => state + hit[1])))
    })
    return names.map((name) => ({ name, sets: known.get(name) })).filter(({ sets }) => sets.size)
  }
}

const TOP_LEVEL = /^(?:export )?(?:default )?(?:async )?(?:function|const) (\w+)/

/** 一次讀很多個物件(`<commit>:<檔>`、`:<檔>` = 暫存區、或 blob 編號);讀不到的不在回傳裡。一個一個 git show,正式那一輪要開上萬次 git */
function readMany(specs) {
  const found = new Map()
  if (!specs.length) return found
  const read = spawnSync('git', ['cat-file', '--batch'], { cwd: process.cwd(), input: `${specs.join('\n')}\n`, maxBuffer: 1024 * 1024 * 1024 })
  if (read.error || read.status !== 0) throw new InstrumentError(`git cat-file 讀不到檔:${read.error?.message || read.stderr}`)
  let start = 0
  for (const spec of specs) {
    const end = read.stdout.indexOf(10, start), header = read.stdout.toString('utf8', start, end), size = Number(/ blob (\d+)$/.exec(header)?.[1] ?? Number.NaN)
    if (end < 0 || !(Number.isInteger(size) || header === `${spec} missing`)) throw new InstrumentError(`git cat-file 對「${spec}」回了看不懂的一行:「${header}」`)
    if (Number.isInteger(size)) found.set(spec, read.stdout.toString('utf8', end + 1, end + 1 + size))
    start = Number.isInteger(size) ? end + 1 + size + 1 : end + 1
  }
  return found
}

/**
 * 某個 commit 裡每一支元件檔拆好的樣子:哪一行寫了哪些樣式名、哪一行是最外層的宣告、哪一行設了哪些 CSS 屬性。
 * 檔案內容沒變就用上次拆好的:兩個 commit 之間幾乎每一支都沒變,每次整庫重讀,正式那一輪(兩千多顆)要好幾分鐘,會跑滿那一格的時限。
 */
const parsedFiles = new Map()
function componentFiles(rev) {
  const rows = git(['ls-tree', '-r', '-z', rev, '--', 'packages/design-system/src']).split('\0')
    .map((row) => /^100\d+ blob (\S+)\t([\s\S]+)$/.exec(row)).filter((hit) => hit && COMPONENT_CODE.test(hit[2])).map(([, id, path]) => ({ key: `${id} ${path}`, id, path }))
  const missing = rows.filter(({ key }) => !parsedFiles.has(key))
  if (missing.length) {
    const contents = readMany(missing.map(({ id }) => id))
    for (const { key, id, path } of missing) {
      if (!contents.has(id)) throw new InstrumentError(`讀不到 ${rev}:${path}(${id})`)
      const lines = maskComments(contents.get(id).replace(/\n$/, ''), { path }).split('\n')
      const at = new Map(), twins = []
      lines.forEach((text, index) => {
        const names = styleNames(text), twin = TOP_LEVEL.exec(text)?.[1]
        if (twin) twins.push({ twin, line: index + 1 })
        for (const has of names) { if (!at.has(has)) at.set(has, []); at.get(has).push({ path, line: index + 1, names }) }
      })
      parsedFiles.set(key, { path, lines, at, twins, css: null })
    }
  }
  return rows.map(({ key }) => parsedFiles.get(key))
}

/**
 * 最可疑的同類由這裡點名,不靠寫的人自己想(拿修好的寫法去搜,壞掉的那個正好搜不到)。四種,最多 8 個檔:
 *   同名:改到的那個函式 / 常數,別的檔自己也有一份
 *   同一組:這次加了樣式 / 屬性名 F 的那幾行,別的檔有同樣的一組(兩個以上只有三個檔以內在用的名字),卻沒有 F
 *   常一起寫:別處寫了 T 的行有六成也寫 F(兩個以上的檔),那個檔寫了 T 卻沒寫 F
 *   效果一樣、名字不同:同「常一起寫」,但 F 換成這次加的樣式真的設了的 CSS 屬性(readCss);wrap-anywhere 與 break-words 是同一個屬性。
 *     只看全庫 40 行以內在設的屬性:display、position 這種到處都有,拿來比只會點到不相干的
 * 點不到的:別處還沒有人寫對、修法也沒有留下上面四種痕跡的 —— 所以沒點名不等於沒有(checkSiblings 會說出來)。
 * before / after = 這次改的元件檔:路徑 → 拿掉註解的內容
 */
function suspects(rev, before, after, readCss) {
  const linesOf = (texts) => [...texts.values()].flatMap((text) => text.split('\n').map((line) => line.trim()).filter(Boolean))
  const was = new Set(linesOf(before)), now = new Set(linesOf(after)), count = (texts, name) => linesOf(texts).filter((line) => styleNames(line).includes(name)).length
  const fresh = [...now].filter((line) => !was.has(line)).map(styleNames)
  const added = [...new Set(fresh.flat())].filter((name) => count(after, name) > count(before, name))
  const touched = new Set()
  for (const [texts, same] of [[before, now], [after, was]]) for (const text of texts.values()) {
    let owner = null
    for (const line of text.split('\n')) {
      owner = TOP_LEVEL.exec(line)?.[1] ?? (/^[^\s)\]}]/.test(line) ? null : owner)
      if (owner && line.trim() && !same.has(line.trim())) touched.add(owner)
    }
  }
  const files = componentFiles(rev), spotsOf = new Map(), found = new Map()
  const at = { get: (has) => { if (!spotsOf.has(has)) spotsOf.set(has, files.flatMap((file) => file.at.get(has) ?? [])); return spotsOf.get(has) } }
  const name = (path, line, score, why) => { if (!before.has(path) && !after.has(path) && !(found.get(path)?.score >= score)) found.set(path, { path, line, score, why }) }
  for (const { path, twins } of files) for (const { twin, line } of twins) if (touched.has(twin)) name(path, line, 3, `自己也有一份 ${twin}`)
  for (const lacks of added) {
    const group = new Map()
    for (const has of new Set(fresh.filter((names) => names.includes(lacks)).flat())) {
      const spots = at.get(has).filter(({ path }) => !before.has(path))
      if (!added.includes(has) && new Set(spots.map(({ path }) => path)).size <= 3) for (const spot of spots) if (!spot.names.includes(lacks)) group.set(spot.path, [...(group.get(spot.path) ?? []), { ...spot, has }])
    }
    for (const [path, hits] of group) if (new Set(hits.map(({ has }) => has)).size > 1) name(path, hits[0].line, 2, `寫了 ${hits[0].has} 卻沒有這次加的 ${lacks}`)
    for (const has of new Set(at.get(lacks).flatMap(({ names }) => names))) {
      const spots = at.get(has), both = spots.filter(({ names }) => names.includes(lacks))
      if (has === lacks || new Set(both.map(({ path }) => path)).size < 2 || both.length / spots.length < 0.6) continue
      for (const { path, line } of spots.filter((spot) => !both.includes(spot))) name(path, line, both.length / spots.length, `寫了 ${has} 卻沒有這次加的 ${lacks}(全庫 ${spots.length} 行有 ${both.length} 行兩個一起寫)`)
    }
  }
  const setsOf = (line) => new Set((readCss?.(line) ?? []).flatMap(({ sets }) => [...sets])), setBy = (texts, prop) => linesOf(texts).filter((line) => setsOf(line).has(prop)).length
  const addedSets = [...new Set([...now].filter((line) => !was.has(line)).flatMap((line) => [...setsOf(line)]))].filter((prop) => setBy(after, prop) > setBy(before, prop))
  if (addedSets.length) {
    const lines = files.flatMap((file) => (file.path.endsWith('.css') ? [] : (file.css ??= file.lines.map((text, index) => ({ path: file.path, line: index + 1, css: readCss(text), sets: setsOf(text) })).filter(({ css }) => css.length))))
    const users = new Map()
    for (const spot of lines) for (const { name: has, sets } of spot.css) { if (!users.has(has)) users.set(has, { sets, spots: [] }); users.get(has).spots.push(spot) }
    for (const prop of addedSets) {
      if (lines.filter(({ sets }) => sets.has(prop)).length > 40) continue
      for (const [has, { sets, spots }] of users) {
        const both = spots.filter((spot) => spot.sets.has(prop))
        if (sets.has(prop) || new Set(both.map(({ path }) => path)).size < 2 || both.length / spots.length < 0.6) continue
        for (const { path, line } of spots.filter((spot) => !both.includes(spot))) name(path, line, both.length / spots.length, `寫了 ${has} 卻沒有設這次加的 ${prop}(全庫 ${spots.length} 行有 ${both.length} 行兩個一起設)`)
      }
    }
  }
  return [...found.values()].sort((a, b) => b.score - a.score).slice(0, 8)
}

/** sha = null → 暫存區。只看四件:有沒有那一段、有沒有看別的檔、引的那一行真的在那裡、suspects 點名的都列了;不判寫得對不對 */
const COMPONENT_FIX = /^(?:fix(?:\(|!|:)|修正[(\uff08:\uff1a])/i
// 有寫「同類元件:」的修正提交,沒改到元件也驗引文(BL-1481);從上一版已經有這一段(SIBLING_QUOTES_ALWAYS)的提交開始算,不回頭掃
function checkSiblings(commits, readCss, say = () => {}) {
  const problems = []
  // 寫了「同類元件(補 …)」的只挑一次;每修一次元件就把後面每一顆的訊息重掃一遍,兩千顆要好幾分鐘
  const addenda = commits.map((from, at) => ({ from, at })).filter(({ from }) => /^同類元件[(\uff08]補 /m.test(from.message))
  commits.forEach(({ sha, subject, message }, index) => {
    if (!COMPONENT_FIX.test(subject)) return
    const names = (args) => git([...args, '-z']).split('\0').filter(Boolean)
    const own = names(sha ? ['diff-tree', '-r', '--no-commit-id', '--name-only', '--no-renames', sha] : ['diff', '--cached', '--name-only', '--no-renames'])
    // 整批比內容,不逐檔比:純搬檔不算改。剝掉註解剩下的空 {}(JSX 註解)也不算
    const old = sha ? `${sha}^` : 'HEAD', paths = own.filter((path) => COMPONENT_CODE.test(path))
    const contents = readMany([...(sha ? [`${old}:${SELF_PATH}`] : []), ...paths.flatMap((path) => [`${old}:${path}`, `${sha ?? ''}:${path}`])])
    if (sha && !contents.get(`${old}:${SELF_PATH}`)?.includes('SIBLING_SHAPE')) return
    const texts = (rev) => new Map(paths.filter((path) => contents.has(`${rev}:${path}`)).map((path) => [path, maskComments(contents.get(`${rev}:${path}`), { path })]))
    const code = (map) => [...map.values()].map((text) => text.replace(/\s+/g, '').replaceAll('{}', '')).filter(Boolean).sort().join('\n')
    const before = texts(old), after = texts(sha ?? '')
    const quotesOnly = code(before) === code(after)
    if (quotesOnly && (!siblingRows(message) || (sha && !contents.get(`${old}:${SELF_PATH}`).includes('SIBLING_QUOTES_ALWAYS')))) return
    const all = quotesOnly ? [] : suspects(old, before, after, readCss)
    // 自己那一段,加上後面每一段「補 <這顆>」;有一段整段都對就算有寫(搬到新的底之後行號會變,已經推上去的只能在後面補)。各段分開判,不拼湊
    const judge = ({ from, rows }) => {
      const why = [], listed = new Set()
      const tree = !rows.length ? [] : names(from.sha ? ['ls-tree', '-r', '--name-only', from.sha] : ['ls-files'])
      let elsewhere = false
      const quoted = (row) => /([\w@./-]+\.[a-z]+):(\d+)\s*「(.*\S.*)」/.exec(row) ?? []
      const sameName = (file) => tree.filter((path) => path === file || path.endsWith(`/${file}`))
      const contents = readMany([...new Set(rows.flatMap((row) => (quoted(row)[1] ? sameName(quoted(row)[1]) : [])))].map((path) => `${from.sha ?? ''}:${path}`))
      for (const row of rows) {
        if (/^\W*沒有(?:其他|別的)?同類\s*[—\-:\uff1a,\uff0c]+\s*\S/.test(row)) { elsewhere = true; continue }
        const [, file, line, quote] = quoted(row)
        if (!file) { why.push(`「${short(row)}」沒有寫 檔:行「那一行的原文」`); continue }
        const hit = sameName(file).filter((path) => contents.get(`${from.sha ?? ''}:${path}`)?.split('\n')[line - 1]?.includes(quote.trim()))
        if (!hit.length) why.push(`${file}:${line} 那一行不是「${short(quote.trim())}」`)
        else if (hit.some((path) => !own.includes(path))) elsewhere = true
        for (const path of hit) listed.add(path)
      }
      if (!rows.length) why.push(quotesOnly ? '「同類元件:」下面是空的' : '修了元件,訊息沒有「同類元件:」那一段')
      else if (!quotesOnly && !elsewhere && !why.length) why.push('「同類元件:」列的都是這次自己改的檔')
      const named = all.filter(({ path }) => !listed.has(path))
      if (named.length) why.push(`這 ${named.length} 個檔很可能有同樣的錯,打開看過、各寫一列(真的有就這次一起修):${named.map(({ path, line, why: reason }) => `${path.replace('packages/design-system/src/', '')}:${line} ${reason}`).join('、')}`)
      return why.length && from.sha !== sha ? [`後面補的那一段(${from.sha.slice(0, 8)})還不對:${why[0]}`, ...why.slice(1)] : why
    }
    const later = sha ? addenda.filter(({ at }) => at > index).map(({ from }) => ({ from, rows: siblingRows(from.message, sha) })) : []
    const tries = [{ from: { sha }, rows: siblingRows(message) }, ...later].filter(({ rows }) => rows)
    let why = judge(tries[0] ?? { from: { sha }, rows: [] })
    for (const entry of tries.slice(1)) if (why.length) why = judge(entry)
    if (!readCss && !quotesOnly) say('這台還沒裝套件,這次只比名字、不比效果;CI 會兩個都比。')
    if (!all.length && !quotesOnly) say('檢查沒有點名到可疑的檔,不代表沒有:它只認得別處已經寫對、或同一段程式有兩份的。請自己看同一個規格的其他成員。')
    if (why.length) problems.push(`${sha ? sha.slice(0, 8) : ''}「${short(subject, 40)}」${why.join(';')}。${SIBLING_SHAPE}${sha ? `\n已經推上去的不改歷史:在後面的 commit 寫「同類元件(補 ${sha.slice(0, 9)}):」` : ''}`)
  })
  return problems
}

function validateReport({ template, report, findings, findingsError, snapshot, snapshotError, commits, base, baseSha }) {
  const results = []
  const add = (letter, title, problems, detail = '') => results.push({ letter, title, problems, detail })
  const sectionOf = (id) => findSection(report, template.byId[id].key)

  // (c) 先算:(a) 的 rationale 段要不要必備、(e)(g) 要比對的 N / M 都看它
  const rates = parseRetireRates(report)
  const rate = rates[0] ?? null
  const cProblems = []
  if (!rate) cProblems.push('找不到 Retire rate 行(同一行要寫 Retire rate、N / M 與百分比)')
  for (const entry of rates) {
    if (entry.total <= 0 || entry.retired > entry.total) cProblems.push(`第 ${entry.number} 行 ${entry.retired} / ${entry.total} 不是合理的比例`)
    else if (!consistent(entry.percent, (entry.retired / entry.total) * 100)) {
      cProblems.push(`第 ${entry.number} 行 Retire rate ${entry.percent}% ≠ ${entry.retired} / ${entry.total} = ${((entry.retired / entry.total) * 100).toFixed(2)}%`)
    }
    if (rate && (entry.retired !== rate.retired || entry.total !== rate.total)) {
      cProblems.push(`Retire rate 前後不一致:第 ${rate.number} 行 ${rate.retired} / ${rate.total},第 ${entry.number} 行 ${entry.retired} / ${entry.total}`)
    }
  }
  const belowTarget = !rate || Number(rate.percent) < template.target
  const rationaleKey = template.byId[SECTION.rationale].key
  if (rate && belowTarget) {
    const rationale = sectionOf(SECTION.rationale)
    const body = rationale ? substantive(rationale.body).filter((text) => !/^(無|不適用|n\/?a)[。.]?$/i.test(text)) : []
    if (!body.length) cProblems.push(`Retire rate ${rate.percent}% 低於 target ${template.target}%,但「${rationaleKey}」段是空的(SKILL.md Phase 5:不可空白)`)
  }

  // (a) 必備段落與必填小項
  const aProblems = []
  for (const section of template.sections) {
    if (section.id === SECTION.rationale && !belowTarget) continue
    const found = findSection(report, section.key)
    if (!found) {
      aProblems.push(`缺必備段落「${section.key}」`)
      continue
    }
    for (const row of section.rows.filter((candidate) => !candidate.numeric)) {
      if (!findRow(found.body, row.label).length) aProblems.push(`「${section.key}」缺小項「${row.label}」`)
    }
  }
  add('a', `必備段落(範本 ${template.sections.length} 段,從 ${relative(ROOT, template.path) || template.path} 讀)`, aProblems)

  // (b) Metric delta 五列都有「前 → 後」數字
  const bProblems = []
  const metricSection = sectionOf(SECTION.metricDelta)
  const metricRows = template.byId[SECTION.metricDelta].rows.filter((row) => row.numeric)
  if (!metricSection) bProblems.push(`缺「${template.byId[SECTION.metricDelta].key}」段`)
  else {
    for (const row of metricRows) {
      const lines = findRow(metricSection.body, row.label)
      if (!lines.length) bProblems.push(`Metric delta 缺「${row.label}」列`)
      else if (!lines.some((line) => ARROW_WITH_NUMBERS.test(rowText(line.text).slice(row.label.length)))) {
        bProblems.push(`Metric delta「${row.label}」沒有「前 → 後」的數字(第 ${lines[0].number} 行)`)
      }
    }
  }
  add('b', `Metric delta ${metricRows.length} 列`, bProblems)

  add('c', 'Retire rate 的 N / M 與百分比', cProblems, rate ? `${rate.retired} / ${rate.total} = ${rate.percent}%` : '')

  // (d) D1–D10 每一維恰好一個判定
  const dProblems = []
  const dimSection = sectionOf(SECTION.dimensions)
  if (!dimSection) dProblems.push(`缺「${template.byId[SECTION.dimensions].key}」段`)
  else {
    const body = dimSection.body.filter((line) => !line.fence)
    const separator = body.findIndex((line) => /^\s*\|?\s*:?-{3,}/.test(line.text))
    const header = separator > 0 ? splitCells(body[separator - 1].text) : []
    const judgmentColumn = Math.max(header.findIndex((cell) => cell.includes('判定')), 1)
    const judgments = new Map()
    for (const line of body) {
      let code = null
      let judgment = ''
      if (/^\s*\|/.test(line.text)) {
        const cells = splitCells(line.text)
        code = stripDecor(cells[0] ?? '').match(/^(D\d+)(?!\d)/)?.[1]
        judgment = cells[judgmentColumn] ?? ''
      } else {
        const bullet = line.text.match(/^\s*(?:[-*+]|\d+[.)])\s+\**(D\d+)(?!\d)\**\s*[:\uFF1A]?\s*(.*)$/)
        if (bullet) [, code, judgment] = bullet
      }
      if (!code) continue
      judgments.set(code, [...(judgments.get(code) ?? []), stripDecor(judgment)])
    }
    for (const dim of template.dims) {
      const texts = judgments.get(dim)
      if (!texts) {
        dProblems.push(`缺 ${dim} 的判定`)
        continue
      }
      const joined = texts.join(' ')
      const has = [...joined.matchAll(/有候選(\s*\d+)?/g)]
      if (has.some((match) => !match[1])) dProblems.push(`${dim} 寫了「有候選」但沒有數字 N`)
      const none = (joined.match(/無候選/g) ?? []).length
      const blind = (joined.match(/儀器全盲/g) ?? []).length
      // SKILL.md D2 的寫法「儀器全盲、無候選」= 全盲所以無從提名,視同一個判定
      const total = blind === 1 && none === 1 && has.length === 0 ? 1 : has.length + none + blind
      if (total !== 1) dProblems.push(`${dim} 的判定有 ${total} 個(要恰好一個:有候選 N / 無候選 / 儀器全盲):「${short(joined, 50)}」`)
    }
  }
  add('d', `逐維三選一(${template.dims[0]}–${template.dims.at(-1)})`, dProblems)

  // (e) Retired 每一項附 grep 指令
  const eProblems = []
  const retiredKey = template.byId[SECTION.retired].key
  const retiredSection = sectionOf(SECTION.retired)
  if (!retiredSection) eProblems.push(`缺「${retiredKey}」段`)
  else {
    const items = []
    for (const line of retiredSection.body) {
      if (!line.fence && /^(?:[-*+]|\d+[.)])\s+/.test(line.text)) items.push({ head: line, lines: [line] })
      else if (!line.fence && /^\S/.test(line.text) && items.length) items.push(null)
      else if (items.length && items.at(-1)) items.at(-1).lines.push(line)
    }
    const real = items.filter(Boolean).filter((item) => !/^無[。.]?$/.test(rowText(item.head.text)))
    if (!real.length && rate && rate.retired > 0) eProblems.push(`「${retiredKey}」沒有列出任何項目,但 Retire rate 說 retired ${rate.retired}`)
    real.forEach((item, index) => {
      const hasGrep = item.lines.some((line) =>
        (line.fence && /\b(?:git\s+grep|grep|rg)\s/.test(line.text)) || /`[^`\n]*\b(?:git\s+grep|grep|rg)\s[^`\n]*`/.test(line.text))
      if (!hasGrep) eProblems.push(`「${retiredKey}」第 ${index + 1} 項「${short(rowText(item.head.text))}」沒有附 grep 指令(第 ${item.head.number} 行)`)
      const text = item.lines.map((line) => line.text.replaceAll('\\|', '|')).join('\n')
      if (TRUNCATED_SEARCH.test(text)) eProblems.push(`「${retiredKey}」第 ${index + 1} 項的指令截斷了輸出(head / tail / -m),證明不了沒有讀者(第 ${item.head.number} 行)`)
      if (PARTIAL_RG.test(text)) eProblems.push(`「${retiredKey}」第 ${index + 1} 項用 rg 卻沒帶 -uu:.ignore 與隱藏目錄裡的讀者看不到(第 ${item.head.number} 行)`)
    })
    if (real.length && rate && real.length < rate.retired) eProblems.push(`「${retiredKey}」列了 ${real.length} 項,Retire rate 卻說 retired ${rate.retired}`)
  }
  add('e', 'Retired 每項附 grep', eProblems)

  // (f) 被擋的指令、Human-only pending 兩段不得缺、不得空
  const fProblems = []
  for (const id of [SECTION.blocked, SECTION.humanOnly]) {
    const key = template.byId[id].key
    const found = sectionOf(id)
    if (!found) fProblems.push(`缺「${key}」段(沒有就寫「無」)`)
    else if (!substantive(found.body).length) fProblems.push(`「${key}」段是空的(沒有就寫「無」)`)
  }
  add('f', '被擋的指令 / Human-only pending', fProblems)

  // (g) metric snapshot 與報告一致。認的是 base(這輪起點 commit),不是日期:ts 是 UTC(stop_passive_logging.sh 用 date -u),
  //     報告標題是本地日期,台灣 00:00–08:00 兩者必然差一天 —— 日期只是「同一輪」的代理(M37)
  const gProblems = []
  let snapshotDetail = ''
  if (snapshotError) gProblems.push(snapshotError)
  else {
    const entries = []
    snapshot.split('\n').forEach((raw, index) => {
      if (!raw.trim()) return
      try { entries.push({ number: index + 1, value: JSON.parse(raw) }) } catch { gProblems.push(`snapshot 第 ${index + 1} 行不是 JSON`) }
    })
    const prune = entries.filter((entry) => entry.value?.tag === 'knowledge-prune' || entry.value?.source === 'knowledge-prune').at(-1)
    if (!prune) gProblems.push('snapshot 沒有任何 "tag":"knowledge-prune" 的行(只看檔案最後一行會拿到 stop hook 每天寫的 auto-daily)')
    else {
      const value = prune.value
      snapshotDetail = `第 ${prune.number} 行`
      if (typeof value.base !== 'string' || !SHA_ONLY.test(value.base)) {
        gProblems.push(`snapshot ${snapshotDetail} 沒有 base(這輪起點 commit 的 sha),收到「${value.base ?? '(沒有這個欄位)'}」`)
      } else if (resolveCommit(value.base) !== baseSha) {
        gProblems.push(`snapshot base=${value.base} 不是這輪的 --base ${base}(snapshot ${snapshotDetail})`)
      }
      if (!rate) gProblems.push('報告沒有可比對的 Retire rate 行')
      else {
        if (value.retired !== rate.retired) gProblems.push(`snapshot retired=${value.retired} ≠ 報告 ${rate.retired}`)
        if (value.total_before !== rate.total) gProblems.push(`snapshot total_before=${value.total_before} ≠ 報告 ${rate.total}`)
        if (typeof value.retire_rate !== 'number' || !consistent(value.retire_rate, rate.retired / rate.total, { fraction: true })) {
          gProblems.push(`snapshot retire_rate=${value.retire_rate} ≠ ${rate.retired} / ${rate.total}`)
        }
      }
    }
  }
  add('g', 'metric snapshot 與報告一致', gProblems, snapshotDetail)

  // (i) 先算:(h) 要拿每個 prune commit 的 Prune-Items 交叉比對
  const commitCheck = checkCommits(commits, { findingsPriority: new Map(findings.map((finding) => [finding.id, finding.priority])) })

  // (h) Phase 1 每個 ID 都有結局
  const hProblems = []
  const hNotes = []
  const outcomesKey = template.byId[SECTION.outcomes].key
  const outcomesSection = sectionOf(SECTION.outcomes)
  if (findingsError) hProblems.push(findingsError)
  else if (!findings.length) hProblems.push('findings 讀不到任何 ID(每列開頭要是 ID,例 `- D4-02:…`;回 0 筆要先證明量具拿得到資料)')
  else if (!outcomesSection) hProblems.push(`缺「${outcomesKey}」段,${findings.length} 個 ID 都沒有結局`)
  else {
    const outcomes = new Map()
    for (const line of outcomesSection.body) {
      if (line.fence) continue
      const match = line.text.match(LEADING_ID)
      if (match) outcomes.set(match[1], [...(outcomes.get(match[1]) ?? []), { text: match[2], number: line.number }])
    }
    const checkReason = (id, reason, entry) => {
      const bare = reason.replace(/[\s:\uFF1A,\uFF0C。.;\uFF1B、—–\-()\uFF08\uFF09]/g, '')
      const banned = BANNED_REASONS.find((phrase) => reason.includes(phrase))
      if (banned) hProblems.push(`${id} 的理由是「${banned}」(第 ${entry.number} 行)—— 這不是理由`)
      else if (!bare || bare === '無') hProblems.push(`${id} 寫了沒做,但沒有理由(第 ${entry.number} 行)`)
    }
    for (const { id } of findings) {
      const entries = outcomes.get(id)
      if (!entries) {
        hProblems.push(`${id} 在「${outcomesKey}」沒有一列`)
        continue
      }
      for (const entry of entries) {
        // 開頭就寫「沒做」= 這列是「沒做 + 理由」;理由裡順帶提到的 sha 只是參考,不當成結局去核對
        const declaredSkip = entry.text.match(LEADING_SKIP)
        if (declaredSkip) {
          checkReason(id, declaredSkip[1], entry)
          continue
        }
        const tokens = entry.text.match(SHA_TOKEN) ?? []
        const cited = tokens.flatMap((token) => commits.filter((commit) => commit.sha.startsWith(token)).map((commit) => ({ token, commit })))
        if (cited.length) {
          // 「sha 在區間裡」只是代理;要保證的是「那個 commit 處理了這個 ID」,所以拿它的 Prune-Items 交叉比對
          for (const { token, commit } of cited) {
            if (!ruleInForce(commit.sha)) {
              hNotes.push(`· ${id} 引用的 ${token} 早於本規則(那個 commit 沒有 Prune-Items 可對),只核對它在 base..HEAD 裡`)
              continue
            }
            const listed = commitCheck.itemsBySha.get(commit.sha)
            if (!listed) hProblems.push(`${id} 引用的 ${token} 不是 prune commit(「${short(commit.subject, 40)}」),沒有 Prune-Items 能證明它處理了 ${id}(第 ${entry.number} 行)`)
            else if (!listed.has(id)) hProblems.push(`${id} 引用的 ${token} 的 Prune-Items 沒有 ${id}(它列的是 ${[...listed].join(', ') || '空的'};第 ${entry.number} 行)`)
          }
          continue
        }
        const skipped = entry.text.match(/(?:沒做|未做|不做)(.*)$/)
        if (skipped) {
          checkReason(id, skipped[1], entry)
          continue
        }
        if (tokens.length) hProblems.push(`${id} 的 ${tokens.join('、')} 不在 base..HEAD(第 ${entry.number} 行)`)
        else hProblems.push(`${id} 沒有 commit sha,也沒有「沒做 + 理由」(第 ${entry.number} 行)`)
      }
    }
  }
  add('h', 'Phase 1 每個 ID 都有結局', hProblems, findings.length ? `findings ${findings.length} 個 ID` : '')

  // (j)(k) 沒掉東西:user 引文還在、刪掉的檔沒有還在指它的讀者;不成立的要在「沒掉東西的證明」逐筆寫理由
  const lossRows = (sectionOf(SECTION.losses)?.body ?? []).filter((line) => !line.fence).map((line) => line.text)
  const explained = (kind, ...needles) => lossRows.some((text) => {
    const row = text.replace(/^\s*[-*+]\s*/, '')
    if (!row.startsWith(kind) || !needles.every((needle) => squash(row).includes(squash(needle)))) return false
    return squash(needles.reduce((rest, needle) => rest.replace(needle, ''), row.slice(kind.length))).replace(/[「」`→:\uFF1A—–\-]/g, '').length >= 4
  })
  const quotes = vanishedQuotes(base)
  add('j', 'user 引文都還在', quotes.missing.filter(([quote]) => !explained('引文', quote))
    .map(([quote, file]) => `${file} 刪掉的引文「${quote}」在 HEAD 任何檔都找不到;是 user 原話就搬回來,不是就在「${template.byId[SECTION.losses].key}」寫一列「引文「…」:理由」`), `刪改到 ${quotes.total} 句,消失 ${quotes.missing.length} 句`)
  const readers = danglingReaders(base)
  const pointers = brokenPointers(baseSha)
  add('k', '刪掉的檔與段名沒有讀者', [
    ...readers.found.filter(({ key, reader }) => !explained('讀者', reader, key))
      .map(({ path, key, reader }) => `${reader} 還提到已刪掉的 ${path};改掉它,或在「${template.byId[SECTION.losses].key}」寫一列「讀者 ${reader} → ${key}:理由」`),
    ...pointers.found.filter(({ reader, section }) => !explained('讀者', reader, section))
      .map(({ reader, number, file, section }) => `${reader}:${number} 指向 ${file}「${section}」,這一輪改掉了那一段;改指標,或在「${template.byId[SECTION.losses].key}」寫一列「讀者 ${reader} → ${section}:理由」`),
  ], `刪掉或搬走 ${readers.total} 個檔;段名指標 ${pointers.total} 個`)

  // (l) 處置總表與成本不是空的;合併的列寫了四個案例
  const lProblems = []
  const dispositionKey = template.byId[SECTION.dispositions].key
  const dispositionRows = (sectionOf(SECTION.dispositions)?.body ?? []).filter((line) => !line.fence && /^\s*\|/.test(line.text))
    .map((line) => ({ cells: splitCells(line.text).map(stripDecor), number: line.number })).filter(({ cells }) => DISPOSITIONS.includes(cells[0]))
  if (!dispositionRows.length) lProblems.push(`「${dispositionKey}」沒有任何一列(處置只有 ${DISPOSITIONS.join(' / ')})`)
  for (const { cells, number } of dispositionRows) {
    if (!/^\d+$/.test(cells[1] ?? '')) lProblems.push(`「${dispositionKey}」${cells[0]} 沒有寫項數(第 ${number} 行)`)
    if (cells[0] !== '合併' || Number(cells[1]) === 0) continue
    const absent = REPLAY_CASES.filter((name) => !cells.slice(2).join(' ').includes(name))
    if (absent.length) lProblems.push(`「${dispositionKey}」合併 ${cells[1]} 項,沒寫 ${absent.join('、')} 的結果(第 ${number} 行)`)
    const [, right, asked] = cells.slice(2).join(' ').match(BLIND_READ) ?? []
    if (asked === undefined) lProblems.push(`「${dispositionKey}」合併的近似情境沒寫「盲讀 答對/題數」(第 ${number} 行)—— 剛讀過舊版的人自己作答不算`)
    else if (Number(asked) < MIN_BLIND_QUESTIONS) lProblems.push(`「${dispositionKey}」盲讀只問了 ${asked} 題,至少 ${MIN_BLIND_QUESTIONS} 題(原題,再換一個關鍵條件;第 ${number} 行)`)
    else if (right !== asked) lProblems.push(`「${dispositionKey}」盲讀 ${asked} 題只對 ${right} 題(第 ${number} 行):規則少了條件,補上再找沒讀過的人重問`)
  }
  const costSection = sectionOf(SECTION.cost)
  if (costSection && !substantive(costSection.body).length) lProblems.push(`「${template.byId[SECTION.cost].key}」段是空的(量不到就寫量不到與原因)`)
  add('l', '處置總表與成本', lProblems)

  // (m) 起點那棵樹最常讀與最長的知識檔,每一塊都有處置(程式列的,不由報告自己挑)
  const { often, rare } = bigBlocks(knowledgeFiles(baseSha))
  const blocks = [...often, ...rare]
  if (!blocks.length) throw new InstrumentError(`--base ${base} 裡沒有任何知識檔 —— 量不到,不是「沒有大塊」`)
  const blocksKey = template.byId[SECTION.bigBlocks].key
  const blockRows = (sectionOf(SECTION.bigBlocks)?.body ?? []).filter((line) => !line.fence).map((line) => line.text)
  add('m', '常讀的大塊每塊都有處置', blocks.filter(({ path }) => !blockRows.some((row) => row.includes(path) && DISPOSITIONS.some((name) => row.includes(name))))
    .map(({ path, chars }) => `「${blocksKey}」漏了 ${path}(${chars} 字元);寫一列處置與理由`), `${blocks.length} 塊`)

  // (i) 區間內每個 prune commit 都帶 Prune-Items 與 Phase0-After
  if (!commitCheck.fullScope) commitCheck.problems.push('全盤輪沒有任何一個 prune commit 帶 `Prune-Scope: full`(收尾那個要帶;「超過 180 天」的時鐘只認它)')
  add('i', 'prune commit 的 Prune-Items / Phase0-After', commitCheck.problems, commitCheck.summary)
  return { results, notes: [...commitCheck.notes, ...hNotes] }
}

// ─────────────────────────────── 輸出與入口 ───────────────────────────────

function print(results, notes = []) {
  for (const note of notes) console.log(note)
  let red = false
  for (const { letter, title, problems, detail } of results) {
    if (!problems.length) {
      console.log(`✅ (${letter}) ${title}${detail ? `:${detail}` : ''}`)
      continue
    }
    red = true
    for (const problem of problems) console.log(`❌ (${letter}) ${problem}`)
    if (detail) console.log(`   (${letter}) ${detail}`)
  }
  return red ? EXIT.red : EXIT.green
}

function parseArgs(argv) {
  const args = {}
  for (let index = 0; index < argv.length; index += 1) {
    const match = argv[index].match(/^--([a-z-]+)(?:=(.*))?$/)
    if (!match || !FLAGS.includes(match[1])) throw new InstrumentError(`看不懂的參數:${argv[index]}`)
    const value = match[2] ?? argv[index + 1]
    if (match[2] === undefined) index += 1
    if (value === undefined || value === '' || value.startsWith('--')) throw new InstrumentError(`--${match[1]} 後面要接值`)
    args[match[1]] = value
  }
  return args
}

function readInput(path, label) {
  const absolute = resolve(process.cwd(), path)
  if (!existsSync(absolute)) return { error: `讀不到${label}:${path}` }
  return { text: readFileSync(absolute, 'utf8') }
}

/**
 * `auto` → 用 resolveBase 取 base(跟 story-layer-drift / owner-claims 同一條規則,不另寫一份);其他值原樣當區間。
 * 只在 auto 時才載入:story-layer-drift-invariant.mjs 依賴 typescript(node_modules),完整模式與明寫區間不需要它。
 */
async function resolveCommitsRange(spec) {
  if (spec !== 'auto') {
    const ends = spec.split('..')
    if (spec.includes('...') || ends.length !== 2) throw new InstrumentError(`--commits-only 要給 auto 或區間 <base>..<head>,收到「${spec}」`)
    return { range: spec, head: ends[1] || 'HEAD', label: spec }
  }
  let resolveBase
  try { ({ resolveBase } = await import('./story-layer-drift-invariant.mjs')) } catch (error) {
    throw new InstrumentError(`--commits-only auto 載入 story-layer-drift-invariant.mjs 的 resolveBase 失敗(要先裝 node_modules):${String(error.message).split('\n')[0]}`)
  }
  let found
  try { found = resolveBase(process.cwd(), [], process.env) } catch (error) { throw new InstrumentError(`--commits-only auto 找不到 base:${error.message}`) }
  if (!found) throw new InstrumentError('--commits-only auto 找不到 base(試過 origin/main、main、HEAD)—— 沒比到不是通過')
  return { range: `${found.mergeBase}..HEAD`, head: 'HEAD', label: `auto:${found.ref} 與 HEAD 的 merge-base ${found.mergeBase.slice(0, 8)}..HEAD` }
}

/** 標記是區間終點的祖先 → 回傳要排除的 sha;不是(或 repo 裡沒有它)→ null,照原區間檢查。 */
function markerToExclude(marker, head) {
  const markerSha = resolveCommit(marker)
  if (!markerSha) return null
  const headSha = resolveCommit(head)
  if (!headSha) throw new InstrumentError(`區間終點 ${head} 解不到 commit`)
  return gitResult(['merge-base', '--is-ancestor', markerSha, headSha]).ok ? markerSha : null
}

async function runCommitsOnly(spec, marker) {
  const { range, head, label } = await resolveCommitsRange(spec)
  const all = listCommits(range)
  console.log(`=== knowledge-prune commit 檢查(${label})===`)
  if (!all.length) throw new InstrumentError(`區間 ${range} 是空的 —— 沒拿到任何 commit,無法判定(不是綠)`)
  const markerSha = markerToExclude(marker, head)
  const commits = markerSha ? listCommits(range, [markerSha]) : all
  const markerNote = markerSha
    ? `· 標記 ${markerSha.slice(0, 8)} 是 ${head} 的祖先:區間 ${all.length} 個 commit 裡,標記與它之前的 ${all.length - commits.length} 個不檢查(只檢查之後的 ${commits.length} 個)`
    : `· 標記 ${marker.slice(0, 8)} 不在 ${head} 的祖先鏈(或 repo 裡沒有它):照原區間 ${all.length} 個 commit 檢查`
  const { problems, notes, summary } = checkCommits(commits)
  return print([{ letter: 'i', title: 'prune commit 的 Prune-Items / Phase0-After', problems, detail: summary },
    { letter: 'n', title: '修元件的 commit 寫了同類元件', problems: checkSiblings(commits, commits.some(({ subject }) => COMPONENT_FIX.test(subject)) ? await loadCssReader() : null) }], [markerNote, ...notes])
}

/** 提交當下只看 (n)。合併、還原、揀選、rebase 途中不看;--amend 只改字時暫存區沒有元件程式,自然不看 */
async function runCommitMsg(path) {
  const gitDir = git(['rev-parse', '--git-dir']).trim()
  if (['MERGE_HEAD', 'REVERT_HEAD', 'CHERRY_PICK_HEAD', 'rebase-merge', 'rebase-apply'].some((name) => existsSync(resolve(process.cwd(), gitDir, name)))) return EXIT.green
  const message = readFileSync(path, 'utf8').split(/^# -+ >8 -+$/m)[0].replace(/^#.*\n?/gm, '').trim()
  const subject = message.split('\n')[0].trim()
  if (!COMPONENT_FIX.test(subject)) return EXIT.green
  const problems = checkSiblings([{ sha: null, message, subject }], await loadCssReader(), (note) => console.error(`ℹ️ ${note}`))
  for (const problem of problems) console.error(`❌ ${problem}`)
  return problems.length ? EXIT.red : EXIT.green
}

function runFull(args) {
  const missing = ['report', 'findings', 'snapshot', 'base'].filter((name) => !args[name])
  if (missing.length) throw new InstrumentError(`完整模式缺參數:${missing.map((name) => `--${name}`).join(' ')}`)
  const template = parseTemplate(resolve(process.cwd(), args.template ?? join(ROOT, TEMPLATE_PATH)))
  const reportInput = readInput(args.report, '報告檔')
  if (reportInput.error) {
    console.log(`❌ (a) ${reportInput.error}`)
    return EXIT.red
  }
  const findingsInput = readInput(args.findings, ' findings 檔')
  const snapshotInput = readInput(args.snapshot, ' snapshot 檔')
  const commits = listCommits(`${args.base}..HEAD`)
  const baseSha = resolveCommit(args.base)
  if (!baseSha) throw new InstrumentError(`--base ${args.base} 解不到 commit`)
  console.log(`=== knowledge-prune 一輪的完成檢查(報告 ${args.report};${args.base}..HEAD)===`)
  const { results, notes } = validateReport({
    template,
    report: parseReport(reportInput.text),
    findings: findingsInput.error ? [] : parseFindings(findingsInput.text),
    findingsError: findingsInput.error,
    snapshot: snapshotInput.text,
    snapshotError: snapshotInput.error,
    commits,
    base: args.base,
    baseSha,
  })
  return print(results, notes)
}

async function main(argv) {
  try {
    const args = parseArgs(argv)
    if (args.marker && !args['commits-only']) throw new InstrumentError('--marker 只配 --commits-only')
    if (args.limit && !args.inventory) throw new InstrumentError('--limit 只配 --inventory')
    if (args.inventory) return runInventory(args.inventory, args.limit)
    if (args['commit-msg']) return await runCommitMsg(args['commit-msg'])
    return args['commits-only'] ? await runCommitsOnly(args['commits-only'], args.marker ?? COMMITS_ONLY_MARKER) : runFull(args)
  } catch (error) {
    if (!(error instanceof InstrumentError)) throw error
    console.error(`INSTRUMENT-FAIL ${error.message}`)
    console.error('用法:--report <md> --findings <md> --snapshot <jsonl> --base <commit> [--template <md>] | --commits-only <base>..<head>|auto [--marker <commit>] | --inventory <commit> [--limit <n>]')
    return EXIT.instrument
  }
}

process.exitCode = await main(process.argv.slice(2))
