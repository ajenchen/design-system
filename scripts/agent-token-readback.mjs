#!/usr/bin/env node
// 代理花費讀回(BL-313;work-process.md「合回點」每個合回點記一次實測的寫入者)。
//
// 讀什麼:本機的對話紀錄(主 session 的 `<session>.jsonl`、子代理的 `<session>/subagents/agent-*.jsonl`;
// 背景任務的 `tasks/*.output` 是指向同一份子代理紀錄的連結,直接給檔名也讀得到)。每一行是一筆 JSON;
// 助手回覆的 `message.usage` 帶 input / output / 快取讀取 / 快取寫入 token。同一則回覆會分成好幾行(每個內容區塊一行),
// 以 `message.id` 去重、取最後一行。牆鐘 = 該份紀錄第一筆到最後一筆的 `timestamp`。
// 派工預算 = 子代理第一則 user 訊息(派工 prompt)裡「派工預算:代理 <N> 個、花費 <上限>、牆鐘 <分鐘>」那一行
//(寫法的出處:packages/design-system/ds-canonical/hooks/check_audit_sample_escape.sh 的派工預算段;規則正本 AGENTS.md「分診與預算」)。
// 包名 = 派工 prompt 裡的「包名 <名字>」,沒寫就取子代理說明(meta.json description)冒號前那一段。
//
// 「花費 <N> token」預設對照「新處理的 token」= input + output + 快取寫入(不含快取讀取);那一行寫了「四項合計」或「含快取讀取」
// 就改對照四項合計。派工規則沒寫是哪一種 token,這個預設是 AI 推導:快取讀取是同一段上下文每回合重讀,隨上下文長度 × 回合數長,
// 2026-12-07 實測本包開工 9 分鐘四項合計 5.78M、其中快取讀取 5.54M —— 拿它比 1.2M 的派工預算,預算在開工十分鐘內就失去
// 「做完這一包」的意義。四項與合計照樣各自列出、照樣記進合回點紀錄(趨勢看得到快取讀取的增長)。
// 預算寫的不是 token 數(例「1 包額度」)= 量不到,不當成沒超。
//
// 只讀本機、不上傳、不在 CI 跑(CI 沒有對話紀錄)。這是 provider 本機量具:目前讀的是 Claude Code 的紀錄格式;
// 其他 provider 要接,寫一支把它的紀錄轉成同樣的 { id, at, usage } 的讀法(parseTranscriptLine),其餘彙總、預算比對、
// 合回點紀錄都共用。讀不到某一份紀錄 = 那一包量不到,不當成 0(M37 第八種形狀)。
//
// 用法:
//   node scripts/agent-token-readback.mjs --session=<主 session .jsonl> [--since=<ISO>] [--until=<ISO>] [--json]
//   node scripts/agent-token-readback.mjs --transcript=<檔> [--transcript=<檔> …] [--json]
//   合回點記一筆(寫 governance/merge-points/ledger.json;協調者合回步驟補必修數與 CI 第一次讀回):
//   node scripts/agent-token-readback.mjs --session=<…> --record=<合回點代號> --version=<版號> \
//     --packages=<包,包> --required-fixes=<包:數,包:數> --ci-run=<run id> --ci-first=<success|failure|…> [--ci-rounds=<到綠的 CI 輪數>] [--since=<ISO>]
// 誰讀合回點紀錄:scripts/lib/defense-health.mjs(release:status 防線健康印趨勢;超預算 / 必修數連續上升 / CI 第一次讀回連續沒綠,
// 沒有未結待辦點名它的鍵 → release:auto 合併前停)。

import { createReadStream, existsSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

export const LEDGER_PATH = 'governance/merge-points/ledger.json'
export const TOKEN_FIELDS = ['input', 'output', 'cacheRead', 'cacheWrite']
/** 寫檔的工具(Claude Code 的名稱)。Bash 指令寫的檔看不到 —— 分類只是下限(派工規則要求改 src 一律用 Edit / Write,產品類漏看的機會小)。 */
const WRITE_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])
const CI_CONCLUSIONS = new Set(['success', 'failure', 'cancelled', 'timed_out', 'action_required', 'startup_failure', 'neutral', 'skipped'])

/** 一行紀錄 → { kind: 'usage', id, at, usage, model } / { kind: 'prompt', at, text } / { kind: 'time', at } / null。純函式。 */
export function parseTranscriptLine(line) {
  let record
  try { record = JSON.parse(line) } catch { return null }
  if (!record || typeof record !== 'object') return null
  const at = typeof record.timestamp === 'string' && !Number.isNaN(Date.parse(record.timestamp)) ? record.timestamp : null
  const message = record.message
  if (record.type === 'assistant' && message?.usage && typeof message.id === 'string') {
    const u = message.usage
    const num = (value) => (Number.isFinite(value) ? value : 0)
    // 這一行裡用檔案工具寫的檔(分類產品類 / 工具類用;同一則回覆的每一行都要收,不是只收最後一行)
    const touched = (Array.isArray(message.content) ? message.content : [])
      .filter((block) => block?.type === 'tool_use' && WRITE_TOOLS.has(block.name) && typeof (block.input?.file_path ?? block.input?.notebook_path) === 'string')
      .map((block) => block.input.file_path ?? block.input.notebook_path)
    return {
      kind: 'usage', id: message.id, at, model: typeof message.model === 'string' ? message.model : null, touched,
      usage: { input: num(u.input_tokens), output: num(u.output_tokens), cacheRead: num(u.cache_read_input_tokens), cacheWrite: num(u.cache_creation_input_tokens) },
    }
  }
  if (record.type === 'user' && !record.isMeta && message?.role === 'user') {
    const content = message.content
    const text = typeof content === 'string' ? content
      : Array.isArray(content) && content.every((block) => block?.type === 'text') ? content.map((block) => block.text).join('\n') : null
    if (text !== null) return { kind: 'prompt', at, text }
  }
  return at ? { kind: 'time', at } : null
}

const unitScale = { '': 1, k: 1e3, K: 1e3, m: 1e6, M: 1e6, 萬: 1e4 }

/**
 * 派工預算那一行 → { agents, tokens, wallMinutes, raw };沒有那一行 = null。純函式。
 * 「花費」寫的不是 token 數(例「1 包額度」)→ tokens = null(量不到);牆鐘寫小時換成分鐘。
 */
export function parseBudgetLine(text) {
  const line = String(text ?? '').split('\n').find((row) => /派工預算.*代理.*花費.*牆鐘/.test(row))
  if (!line) return null
  const agents = /代理\s*(\d+)\s*個/.exec(line)
  const spend = /花費\s*(\d+(?:\.\d+)?)\s*([kKmM萬]?)\s*token/i.exec(line)
  const wall = /牆鐘\s*(\d+(?:\.\d+)?)\s*(分鐘|分|小時|min|h)/i.exec(line)
  const wallMinutes = wall ? Number(wall[1]) * (/小時|^h$/i.test(wall[2]) ? 60 : 1) : null
  return {
    agents: agents ? Number(agents[1]) : null,
    tokens: spend ? Math.round(Number(spend[1]) * unitScale[spend[2]]) : null,
    metric: /四項合計|含快取讀取/.test(line) ? 'total' : 'fresh',
    wallMinutes,
    raw: line.trim().slice(0, 200),
  }
}

/**
 * 派工 prompt / 子代理說明 → 包名;都沒有 = null。純函式。依序:prompt「包名 X」→ 說明「X: …」→「X package …」→「(Fable )Spec review of X」。
 * 這四種寫法是 0.1.0-beta.161 這個 session 50 支子代理說明的實際寫法;認不出的列「(沒有包名)」,不猜。
 */
export function packageOf(promptText, description) {
  const named = /包名\s*[::]?\s*([A-Za-z0-9][\w.-]*)/.exec(String(promptText ?? ''))
  if (named) return named[1].replace(/[.,]+$/, '')
  const text = String(description ?? '')
  const match = /^\s*([A-Za-z0-9][\w.-]*)\s*[::]/.exec(text) ?? /^\s*([A-Za-z0-9][\w.-]*) package\b/i.exec(text) ?? /^\s*(?:Fable )?spec review of ([A-Za-z0-9][\w.-]*)/i.exec(text)
  return match ? match[1] : null
}

/** 這支代理是核對(規格核對 / 再驗 / 稽核)還是實作。純函式;只用來數「核對幾輪」,不參與預算判定。 */
export function roleOf(description, promptText) {
  const text = String(description ?? '')
  if (/implementer\b/i.test(text)) return 'implement'
  if (/\bspec review(?:er)?\b|\breview(?:er)?\s*:|\breview of\b|re-verification|\baudit\b|^\s*verify\b/i.test(text)) return 'review'
  const head = String(promptText ?? '').slice(0, 400)
  if (/你是[^\n,,。]{0,60}實作者/.test(head)) return 'implement'
  return /你是[^\n,,。]{0,60}核對者/.test(head) ? 'review' : 'implement'
}

/**
 * 一支代理的花費算產品類還是工具類(4.2「浪費的分類」;11-20 那次的切法沒有留在 repo,這是重新定義的切法,AI 推導):
 * 寫過任何一個「預覽看得見的檔」(scripts/release-orchestrator.mjs 的 PRODUCT_VISIBLE,發版同意也用這一份)= product;
 * 只寫了別的檔 = tool;一個檔都沒寫 = read-only(核對、調查)。路徑是絕對路徑(各包 clone 不同),逐段剝前綴比。純函式。
 */
export function categoryOf(touched, productPatterns) {
  if (!touched?.length) return 'read-only'
  const suffixes = (path) => String(path).split('/').map((_, index, parts) => parts.slice(index).join('/')).filter(Boolean)
  return touched.some((path) => suffixes(path).some((rel) => productPatterns.some((re) => re.test(rel)))) ? 'product' : 'tool'
}

/** 逐行累加(同一則回覆以 id 去重、取最後一行)。since / until 只篩回覆的時間(ISO,含端點)。 */
export function createUsageAccumulator({ since = null, until = null } = {}) {
  const byId = new Map()
  const touched = new Set()
  let firstAt = null
  let lastAt = null
  let prompt = null
  const sinceMs = since ? Date.parse(since) : null
  const untilMs = until ? Date.parse(until) : null
  const inWindow = (at) => !at || ((sinceMs === null || Date.parse(at) >= sinceMs) && (untilMs === null || Date.parse(at) <= untilMs))
  return {
    add(entry) {
      if (!entry) return
      if (entry.kind === 'prompt' && prompt === null) prompt = entry.text
      if (!entry.at || !inWindow(entry.at)) return
      if (firstAt === null || entry.at < firstAt) firstAt = entry.at
      if (lastAt === null || entry.at > lastAt) lastAt = entry.at
      if (entry.kind === 'usage') { byId.set(entry.id, entry); for (const path of entry.touched || []) touched.add(path) }
    },
    result() {
      const tokens = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }
      const models = new Set()
      for (const entry of byId.values()) {
        for (const field of TOKEN_FIELDS) tokens[field] += entry.usage[field]
        if (entry.model) models.add(entry.model)
      }
      tokens.total = TOKEN_FIELDS.reduce((sum, field) => sum + tokens[field], 0)
      tokens.fresh = tokens.input + tokens.output + tokens.cacheWrite
      const wallMinutes = firstAt && lastAt ? Math.round((Date.parse(lastAt) - Date.parse(firstAt)) / 600) / 100 : null
      return { replies: byId.size, tokens, models: [...models].sort(), firstAt, lastAt, wallMinutes, prompt, touched: [...touched].sort() }
    },
  }
}

/** 預算對實際(純函式):over = 超過的項目;unmeasured = 預算或實際讀不到的項目(不當成沒超)。 */
export function judgeBudget({ budget, tokens, wallMinutes }) {
  if (!budget) return { over: [], unmeasured: ['budget'], budget: null }
  const over = []
  const unmeasured = []
  const spent = tokens?.[budget.metric === 'total' ? 'total' : 'fresh']
  if (budget.tokens === null || !Number.isFinite(spent)) unmeasured.push('tokens')
  else if (spent > budget.tokens) over.push('tokens')
  if (budget.wallMinutes === null || wallMinutes === null) unmeasured.push('wall')
  else if (wallMinutes > budget.wallMinutes) over.push('wall')
  return { over, unmeasured, budget }
}

async function readTranscript(file, window) {
  const accumulator = createUsageAccumulator(window)
  const input = createReadStream(file, { encoding: 'utf8' })
  for await (const line of createInterface({ input, crlfDelay: Infinity })) accumulator.add(parseTranscriptLine(line))
  return accumulator.result()
}

/** 子代理紀錄旁的 meta.json(說明、模型);讀不到 = {}。 */
function readMeta(file) {
  const meta = file.replace(/\.jsonl$/, '.meta.json')
  try { return existsSync(meta) ? JSON.parse(readFileSync(meta, 'utf8')) : {} } catch { return {} }
}

/** 讀一份紀錄 → 一列代理(含包名、預算、預算對實際)。讀不到 = { error }。 */
export async function readAgent(file, window = {}, productPatterns = []) {
  let real
  try { real = realpathSync(file) } catch (error) { return { file, error: `讀不到:${error.message}` } }
  const meta = readMeta(real)
  let summary
  try { summary = await readTranscript(real, window) } catch (error) { return { file, error: `讀不到:${error.message}` } }
  const budget = parseBudgetLine(summary.prompt)
  const agent = {
    file: real, id: basename(real).replace(/\.jsonl$/, ''), description: meta.description ?? null,
    package: packageOf(summary.prompt, meta.description), role: roleOf(meta.description, summary.prompt), budget,
    replies: summary.replies, tokens: summary.tokens, models: summary.models, category: categoryOf(summary.touched, productPatterns),
    firstAt: summary.firstAt, lastAt: summary.lastAt, wallMinutes: summary.wallMinutes,
  }
  agent.judgement = judgeBudget(agent)
  if (!summary.replies) agent.error = '0 則回覆帶 usage —— 證明不了這份紀錄讀得到花費,不當成 0'
  return agent
}

/** 依包彙總(純函式)。同一包的多支代理(實作、核對、修正)token 相加,牆鐘取最早到最晚;預算取各支的和。 */
export function groupByPackage(agents) {
  const groups = new Map()
  for (const agent of agents) {
    const name = agent.package ?? '(沒有包名)'
    const group = groups.get(name) ?? { name, agents: [], roles: { implement: 0, review: 0 }, tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0, fresh: 0 }, firstAt: null, lastAt: null, errors: [] }
    group.agents.push(agent.id)
    group.roles[agent.role === 'review' ? 'review' : 'implement'] += 1
    group.perRole ??= { implement: { fresh: 0, total: 0 }, review: { fresh: 0, total: 0 } }
    group.split ??= { product: 0, tool: 0, readOnly: 0 }
    const role = agent.role === 'review' ? 'review' : 'implement'
    group.perRole[role].fresh += agent.tokens?.fresh ?? 0
    group.perRole[role].total += agent.tokens?.total ?? 0
    const bucket = agent.category === 'product' ? 'product' : agent.category === 'tool' ? 'tool' : 'readOnly'
    group.split[bucket] += agent.tokens?.fresh ?? 0
    if (agent.error) group.errors.push(`${agent.id}:${agent.error}`)
    for (const field of [...TOKEN_FIELDS, 'total', 'fresh']) group.tokens[field] += agent.tokens?.[field] ?? 0
    if (agent.firstAt && (!group.firstAt || agent.firstAt < group.firstAt)) group.firstAt = agent.firstAt
    if (agent.lastAt && (!group.lastAt || agent.lastAt > group.lastAt)) group.lastAt = agent.lastAt
    group.budgets = [...(group.budgets ?? []), agent.budget]
    groups.set(name, group)
  }
  return [...groups.values()].map((group) => {
    const budgets = group.budgets
    const sum = (field) => (budgets.every((budget) => Number.isFinite(budget?.[field])) ? budgets.reduce((total, budget) => total + budget[field], 0) : null)
    const metrics = new Set(budgets.filter(Boolean).map((budget) => budget.metric))
    const budget = budgets.some(Boolean) ? { agents: group.agents.length, tokens: metrics.size > 1 ? null : sum('tokens'), metric: [...metrics][0] ?? 'fresh', wallMinutes: sum('wallMinutes') } : null
    const wallMinutes = group.firstAt && group.lastAt ? Math.round((Date.parse(group.lastAt) - Date.parse(group.firstAt)) / 600) / 100 : null
    const { budgets: _drop, ...rest } = group
    return { ...rest, wallMinutes, budget, judgement: judgeBudget({ budget, tokens: group.tokens, wallMinutes }) }
  }).sort((a, b) => a.name.localeCompare(b.name))
}

/** 子代理紀錄的資料夾(主 session `<x>.jsonl` → `<x>/subagents`)。 */
export function subagentFiles(sessionFile) {
  const dir = join(dirname(sessionFile), basename(sessionFile).replace(/\.jsonl$/, ''), 'subagents')
  if (!existsSync(dir)) return []
  return readdirSync(dir).filter((name) => /^agent-.+\.jsonl$/.test(name)).map((name) => join(dir, name)).sort()
}

/** 合回點紀錄的形狀(純函式):錯誤字串陣列,空 = 對。release:status 讀之前也用它驗。 */
export function validateLedger(ledger) {
  const errors = []
  if (!ledger || typeof ledger !== 'object' || ledger.schemaVersion !== 1 || !Array.isArray(ledger.merges)) return ['不是 { schemaVersion: 1, merges: [] }']
  const ids = new Set()
  ledger.merges.forEach((merge, index) => {
    const where = `merges[${index}]`
    if (typeof merge?.id !== 'string' || !merge.id) errors.push(`${where}.id 要是非空字串`)
    else if (ids.has(merge.id)) errors.push(`${where}.id「${merge.id}」重複`)
    else ids.add(merge.id)
    if (Number.isNaN(Date.parse(merge?.at))) errors.push(`${where}.at 不是時間`)
    if (!Array.isArray(merge?.packages) || !merge.packages.length) errors.push(`${where}.packages 要至少一包`)
    for (const [offset, pkg] of (merge?.packages ?? []).entries()) {
      const at = `${where}.packages[${offset}]`
      if (typeof pkg?.name !== 'string' || !pkg.name) errors.push(`${at}.name 要是非空字串`)
      if (!(Number.isInteger(pkg?.requiredFixes) && pkg.requiredFixes >= 0)) errors.push(`${at}.requiredFixes 要是 ≥ 0 的整數(必修數,協調者合回步驟填)`)
      if (pkg?.tokens !== null && !(pkg?.tokens && TOKEN_FIELDS.every((field) => Number.isFinite(pkg.tokens[field])))) errors.push(`${at}.tokens 要是四項 token 或 null(量不到)`)
      if (!Array.isArray(pkg?.over) || !Array.isArray(pkg?.unmeasured)) errors.push(`${at}.over / unmeasured 要是陣列`)
    }
    if (!CI_CONCLUSIONS.has(merge?.ci?.firstReadback)) errors.push(`${where}.ci.firstReadback 要是 GitHub 的 run 結論(${[...CI_CONCLUSIONS].join(' / ')})`)
    if (!/^\d+$/.test(String(merge?.ci?.runId ?? ''))) errors.push(`${where}.ci.runId 要是數字`)
  })
  return errors
}

/** 合回點一筆(純函式):packages = groupByPackage 的結果裡被點名的那幾包;requiredFixes = { 包: 數 }。 */
export function buildMergeEntry({ id, at, version, groups, packageNames, requiredFixes, ciRunId, ciFirst, ciRounds = null, coordinator }) {
  const missing = packageNames.filter((name) => !groups.some((group) => group.name === name))
  const packages = packageNames.map((name) => {
    const group = groups.find((item) => item.name === name)
    const fixes = requiredFixes[name]
    return {
      name,
      agents: group?.agents ?? [],
      tokens: group && !group.errors.length ? { ...group.tokens } : null,
      wallMinutes: group?.wallMinutes ?? null,
      roles: group?.roles ?? null,
      perRole: group?.perRole ?? null,
      split: group?.split ?? null,
      budget: group?.budget ?? null,
      over: group?.judgement.over ?? [],
      unmeasured: group ? [...group.judgement.unmeasured, ...(group.errors.length ? ['tokens-read'] : [])] : ['transcript'],
      requiredFixes: Number.isInteger(fixes) ? fixes : null,
    }
  })
  return { entry: { id, at, version: version ?? null, packages, coordinator: coordinator ?? null, ci: { runId: ciRunId === null ? null : String(ciRunId), firstReadback: ciFirst, rounds: Number.isInteger(ciRounds) ? ciRounds : null } }, missing }
}

const fmt = (value) => (value === null || value === undefined ? '量不到' : Number(value).toLocaleString('en-US'))

function printTable(agents, groups, coordinator) {
  console.log('代理花費讀回(本機對話紀錄的 usage;四項合計 = input + output + 快取讀取 + 快取寫入)')
  for (const group of groups) {
    const budget = group.budget ? `預算 token ${fmt(group.budget.tokens)}(比${group.budget.metric === 'total' ? '四項合計' : '新處理的 ' + fmt(group.tokens.fresh)})、牆鐘 ${fmt(group.budget.wallMinutes)} 分` : '沒有派工預算行'
    const over = group.judgement.over.length ? ` ⚠️ 超:${group.judgement.over.join('、')}` : ''
    const unmeasured = group.judgement.unmeasured.length ? ` ⚠️ 量不到:${group.judgement.unmeasured.join('、')}` : ''
    console.log(`  ${group.name}(實作 ${group.roles.implement} 支、核對 ${group.roles.review} 支):合計 ${fmt(group.tokens.total)}(input ${fmt(group.tokens.input)}、output ${fmt(group.tokens.output)}、快取讀 ${fmt(group.tokens.cacheRead)}、快取寫 ${fmt(group.tokens.cacheWrite)});牆鐘 ${fmt(group.wallMinutes)} 分;${budget}${over}${unmeasured}`)
    if (group.split) console.log(`     新處理的 token 分類:產品類 ${fmt(group.split.product)}、工具類 ${fmt(group.split.tool)}、只讀 ${fmt(group.split.readOnly)};實作 ${fmt(group.perRole.implement.fresh)}、核對 ${fmt(group.perRole.review.fresh)}`)
    for (const error of group.errors) console.log(`     ⚠️ ${error}`)
  }
  if (coordinator) console.log(`  協調者(主 session${coordinator.window ? `,${coordinator.window}` : ''}):合計 ${fmt(coordinator.tokens.total)}(output ${fmt(coordinator.tokens.output)});${coordinator.replies} 則回覆`)
  console.log(`  共 ${agents.length} 支代理`)
}

function parseArgs(argv) {
  const out = { transcripts: [] }
  for (const arg of argv) {
    const [key, ...rest] = arg.replace(/^--/, '').split('=')
    const value = rest.join('=')
    if (key === 'transcript') out.transcripts.push(value)
    else out[key] = value === '' ? true : value
  }
  return out
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  if (!args.session && !args.transcripts.length) {
    console.error('用法:node scripts/agent-token-readback.mjs --session=<主 session .jsonl> [--since=<ISO>] [--until=<ISO>] [--json] [--record=<合回點代號> …];見檔頭')
    process.exit(2)
  }
  const window = { since: args.since || null, until: args.until || null }
  const files = [...args.transcripts.map((file) => resolve(file)), ...(args.session ? subagentFiles(resolve(args.session)) : [])]
  const { PRODUCT_VISIBLE } = await import('./release-orchestrator.mjs')
  const agents = []
  for (const file of [...new Set(files)]) agents.push(await readAgent(file, window, PRODUCT_VISIBLE))
  const groups = groupByPackage(agents)
  let coordinator = null
  if (args.session) {
    const summary = await readTranscript(resolve(args.session), window)
    coordinator = { replies: summary.replies, tokens: summary.tokens, firstAt: summary.firstAt, lastAt: summary.lastAt, window: window.since || window.until ? `${window.since ?? '…'} – ${window.until ?? '…'}` : null }
  }
  if (args.record) {
    const packageNames = String(args.packages || '').split(',').map((name) => name.trim()).filter(Boolean)
    const requiredFixes = Object.fromEntries(String(args['required-fixes'] || '').split(',').filter(Boolean).map((pair) => { const [name, count] = pair.split(':'); return [name.trim(), Number(count)] }))
    if (!packageNames.length) { console.error('✗ --record 要帶 --packages=<這個合回點合回的包,逗號分隔>'); process.exit(2) }
    const ledgerFile = resolve(args.ledger || LEDGER_PATH)
    const ledger = JSON.parse(readFileSync(ledgerFile, 'utf8'))
    const { entry, missing } = buildMergeEntry({
      id: String(args.record), at: new Date().toISOString(), version: args.version || null, groups, packageNames, requiredFixes,
      ciRunId: args['ci-run'] ?? null, ciFirst: args['ci-first'] ?? null, ciRounds: args['ci-rounds'] === undefined ? null : Number(args['ci-rounds']),
      coordinator: coordinator ? { tokens: coordinator.tokens, since: window.since, until: window.until } : null,
    })
    const next = { ...ledger, merges: [...ledger.merges, entry] }
    const errors = validateLedger(next)
    if (errors.length) { console.error(`✗ 合回點紀錄不寫:\n  ${errors.join('\n  ')}`); process.exit(1) }
    writeFileSync(ledgerFile, `${JSON.stringify(next, null, 2)}\n`)
    console.log(`✓ 已記一筆合回點「${entry.id}」到 ${ledgerFile}${missing.length ? `(⚠️ 找不到這幾包的對話紀錄,token 記成量不到:${missing.join('、')})` : ''}`)
  }
  if (args.json) console.log(JSON.stringify({ agents, packages: groups, coordinator }, null, 2))
  else printTable(agents, groups, coordinator)
}

const invokedDirectly = (() => {
  try { return Boolean(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)) } catch { return false }
})()
if (invokedDirectly) main().catch((error) => { console.error(`✗ ${error.message}`); process.exit(1) })
