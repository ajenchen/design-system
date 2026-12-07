// scripts/agent-token-readback.mjs 的判定表(BL-313:合回點實測的寫入者)。夾具照 Claude Code 對話紀錄的真形狀(2026-12-07 讀 0.1.0-beta.161
// 子代理紀錄的欄位:type / timestamp / message.id / message.usage.{input_tokens,output_tokens,cache_read_input_tokens,cache_creation_input_tokens};
// 同一則回覆每個內容區塊一行、usage 重複)。每一格兩面:該算的算到、該去重的只算一次、讀不到的是「量不到」不是 0。
// 另驗 repo 裡真的 governance/merge-points/ledger.json 形狀對(讀者 defense-health.mjs classifyMergePoints 讀同一份)。CI:ci.yml BL-279 那一步。
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import {
  buildMergeEntry, categoryOf, createUsageAccumulator, groupByPackage, judgeBudget, LEDGER_PATH, packageOf, parseBudgetLine, parseTranscriptLine, readAgent, roleOf, validateLedger,
} from './agent-token-readback.mjs'

const usageLine = (id, at, usage, extra = {}) => JSON.stringify({
  type: 'assistant', timestamp: at, message: { id, model: 'claude-opus-5-5', role: 'assistant', usage: { input_tokens: usage[0], output_tokens: usage[1], cache_read_input_tokens: usage[2], cache_creation_input_tokens: usage[3], service_tier: 'standard' } }, ...extra,
})
const promptLine = (text, at = '2026-12-07T02:00:00.000Z') => JSON.stringify({ type: 'user', timestamp: at, message: { role: 'user', content: text } })
const BUDGET = '派工預算:代理 1 個、花費 1.2M token、牆鐘 120 分鐘;重步驟前 `uptime`,> 12 先等。'

test('parseTranscriptLine:助手回覆帶 usage → usage;派工 prompt(字串或純文字區塊)→ prompt;壞行 → null', () => {
  const usage = parseTranscriptLine(usageLine('msg_1', '2026-12-07T02:01:00.000Z', [2, 203, 13393, 57846]))
  assert.deepEqual(usage.usage, { input: 2, output: 203, cacheRead: 13393, cacheWrite: 57846 })
  assert.equal(usage.id, 'msg_1')
  assert.equal(parseTranscriptLine(promptLine('你是實作者')).text, '你是實作者')
  assert.equal(parseTranscriptLine(JSON.stringify({ type: 'user', timestamp: '2026-12-07T02:00:00Z', message: { role: 'user', content: [{ type: 'text', text: 'a' }, { type: 'text', text: 'b' }] } })).text, 'a\nb')
  assert.equal(parseTranscriptLine(JSON.stringify({ type: 'user', timestamp: '2026-12-07T02:00:00Z', message: { role: 'user', content: [{ type: 'tool_result', content: 'x' }] } })).kind, 'time', '工具結果不是派工 prompt')
  assert.equal(parseTranscriptLine('{壞'), null)
  assert.equal(parseTranscriptLine(JSON.stringify({ type: 'assistant', message: { id: 'x' } })), null, '沒有 usage、沒有時間 → null')
})

test('累加:同一則回覆分好幾行(同 id)只算一次、取最後一行;牆鐘 = 第一筆到最後一筆;since / until 篩回覆時間', () => {
  const acc = createUsageAccumulator()
  for (const line of [
    promptLine(BUDGET, '2026-12-07T02:00:00.000Z'),
    usageLine('msg_1', '2026-12-07T02:01:00.000Z', [2, 100, 1000, 50]),
    usageLine('msg_1', '2026-12-07T02:01:01.000Z', [2, 203, 1000, 50]),
    usageLine('msg_2', '2026-12-07T02:30:00.000Z', [1, 10, 2000, 0]),
  ]) acc.add(parseTranscriptLine(line))
  const out = acc.result()
  assert.equal(out.replies, 2, '兩則回覆,不是三行')
  assert.deepEqual(out.tokens, { input: 3, output: 213, cacheRead: 3000, cacheWrite: 50, total: 3266, fresh: 266 })
  assert.equal(out.wallMinutes, 30)
  assert.equal(out.prompt, BUDGET, '第一則 user 訊息 = 派工 prompt')
  const windowed = createUsageAccumulator({ since: '2026-12-07T02:10:00.000Z' })
  for (const line of [usageLine('msg_1', '2026-12-07T02:01:00.000Z', [2, 100, 1000, 50]), usageLine('msg_2', '2026-12-07T02:30:00.000Z', [1, 10, 2000, 0])]) windowed.add(parseTranscriptLine(line))
  assert.equal(windowed.result().replies, 1, 'since 之前的回覆不算')
})

test('派工預算行:代理 / 花費(K、M、萬)/ 牆鐘(分、小時);「四項合計」改比較口徑;不是 token 數 → 量不到;沒有那一行 → null', () => {
  assert.deepEqual(parseBudgetLine(`前文\n${BUDGET}\n後文`), { agents: 1, tokens: 1200000, metric: 'fresh', wallMinutes: 120, raw: BUDGET })
  assert.equal(parseBudgetLine('派工預算:代理 2 個、花費 4M token(四項合計)、牆鐘 2 小時').metric, 'total')
  assert.equal(parseBudgetLine('派工預算:代理 2 個、花費 4M token(四項合計)、牆鐘 2 小時').wallMinutes, 120)
  assert.equal(parseBudgetLine('派工預算:代理 1 個、花費 500K token、牆鐘 70 分鐘').tokens, 500000)
  assert.equal(parseBudgetLine('派工預算:代理 2 個、花費 1 包額度、牆鐘 30 分鐘').tokens, null, 'hooks/tests 的範例寫法:花費不是 token 數')
  assert.equal(parseBudgetLine('沒有預算'), null)
})

test('預算對實際:預設比新處理的(不含快取讀取);四項合計口徑比 total;超 / 沒超 / 量不到 三面', () => {
  const tokens = { input: 1, output: 100, cacheRead: 5_000_000, cacheWrite: 199, total: 5_000_300, fresh: 300 }
  assert.deepEqual(judgeBudget({ budget: { tokens: 1000, metric: 'fresh', wallMinutes: 60 }, tokens, wallMinutes: 30 }).over, [], '新處理的 300 < 1000')
  assert.deepEqual(judgeBudget({ budget: { tokens: 1000, metric: 'total', wallMinutes: 60 }, tokens, wallMinutes: 90 }).over, ['tokens', 'wall'])
  assert.deepEqual(judgeBudget({ budget: { tokens: 200, metric: 'fresh', wallMinutes: 60 }, tokens, wallMinutes: 60 }).over, ['tokens'], '剛好等於上限不算超')
  assert.deepEqual(judgeBudget({ budget: { tokens: null, metric: 'fresh', wallMinutes: null }, tokens, wallMinutes: 30 }).unmeasured, ['tokens', 'wall'])
  assert.deepEqual(judgeBudget({ budget: null, tokens, wallMinutes: 30 }).unmeasured, ['budget'], '沒有預算行 = 量不到,不當成沒超')
})

test('包名與角色:prompt「包名 X」優先;說明「X: …」「X package …」「Spec review of X」;認不出 → null(不猜)', () => {
  assert.equal(packageOf('你是 0.1.0-beta.161 的實作者,包名 cost。先讀', 'cost: token readback'), 'cost')
  assert.equal(packageOf('', 'trig2b: deep audit triggers'), 'trig2b')
  assert.equal(packageOf('', 'cgov package spec reviewer'), 'cgov')
  assert.equal(packageOf('', 'Spec review of bl310 package'), 'bl310')
  assert.equal(packageOf('', 'Fable spec review of trig2c'), 'trig2c')
  assert.equal(packageOf('', 'Investigate tooltip and filter-panel failures'), null)
  assert.equal(roleOf('ui package implementer', ''), 'implement')
  assert.equal(roleOf('ui package spec reviewer', ''), 'review')
  assert.equal(roleOf('trig review: adversarial gates', ''), 'review')
  assert.equal(roleOf('src: verbatim-to-review chain gate', '你是 0.1.0-beta.161 的實作者,包名 src。'), 'implement', '說明裡的 to-review 不是核對')
})

test('產品類 / 工具類 / 只讀:寫過 PRODUCT_VISIBLE 的檔 = 產品類(絕對路徑逐段剝前綴);同一則回覆分行寫的檔都收', async () => {
  const { PRODUCT_VISIBLE } = await import('./release-orchestrator.mjs')
  const productFile = ['/private/tmp/claude-501/b161-ui', 'packages', 'design-system', 'src', 'components', 'Button', 'button.tsx'].join('/')
  assert.equal(categoryOf([productFile], PRODUCT_VISIBLE), 'product')
  assert.equal(categoryOf(['/private/tmp/claude-501/b161-cost/scripts/lib/defense-health.mjs'], PRODUCT_VISIBLE), 'tool')
  assert.equal(categoryOf([], PRODUCT_VISIBLE), 'read-only')
  const acc = createUsageAccumulator()
  const edit = (id, path) => JSON.stringify({ type: 'assistant', timestamp: '2026-12-07T02:01:00.000Z', message: { id, role: 'assistant', usage: { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }, content: [{ type: 'tool_use', name: 'Edit', input: { file_path: path } }] } })
  acc.add(parseTranscriptLine(edit('m1', '/x/scripts/a.mjs')))
  acc.add(parseTranscriptLine(edit('m1', productFile)))
  assert.deepEqual(acc.result().touched, [productFile, '/x/scripts/a.mjs'].sort(), '同一則回覆的兩行各寫一個檔,兩個都收(去重只管 usage)')
})

test('readAgent:真檔(含 meta.json)讀出包名、預算、判定;0 則回覆帶 usage → 標錯誤(量不到),不是 0', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'token-readback-'))
  try {
    const file = join(dir, 'agent-x.jsonl')
    writeFileSync(file, [promptLine(`你是實作者,包名 cost。\n${BUDGET}`), usageLine('m1', '2026-12-07T02:10:00.000Z', [10, 1000, 900000, 2000]), usageLine('m1', '2026-12-07T02:10:00.000Z', [10, 1000, 900000, 2000])].join('\n'))
    writeFileSync(join(dir, 'agent-x.meta.json'), JSON.stringify({ description: 'cost: token readback and closure' }))
    const agent = await readAgent(file)
    assert.equal(agent.package, 'cost')
    assert.equal(agent.tokens.fresh, 3010)
    assert.equal(agent.budget.tokens, 1200000)
    assert.deepEqual(agent.judgement.over, [])
    assert.equal(agent.wallMinutes, 10)
    const empty = join(dir, 'agent-y.jsonl')
    writeFileSync(empty, promptLine('包名 y'))
    assert.match((await readAgent(empty)).error, /0 則回覆/)
    assert.match((await readAgent(join(dir, 'missing.jsonl'))).error, /讀不到/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('依包彙總(判定):token 相加比相加的預算;牆鐘取最早到最晚比相加的預算;缺一支預算 → 量不到', () => {
  const agent = (id, pkg, fresh, budget, firstAt, lastAt, role = 'implement') => ({ id, package: pkg, role, budget, tokens: { input: 0, output: fresh, cacheRead: 10, cacheWrite: 0, total: fresh + 10, fresh }, firstAt, lastAt })
  const groups = groupByPackage([
    agent('a1', 'ui', 200, { tokens: 150, metric: 'fresh', wallMinutes: 30 }, '2026-12-07T01:00:00Z', '2026-12-07T01:30:00Z'),
    agent('a2', 'ui', 100, { tokens: 150, metric: 'fresh', wallMinutes: 30 }, '2026-12-07T02:00:00Z', '2026-12-07T02:20:00Z', 'review'),
    agent('b1', 'gov', 100, null, '2026-12-07T01:00:00Z', '2026-12-07T01:10:00Z'),
    agent('b2', 'gov', 100, { tokens: 500, metric: 'fresh', wallMinutes: 60 }, '2026-12-07T01:00:00Z', '2026-12-07T01:10:00Z'),
  ])
  const ui = groups.find((group) => group.name === 'ui')
  assert.deepEqual([ui.tokens.fresh, ui.wallMinutes, ui.budget.tokens, ui.budget.wallMinutes, ui.roles.implement, ui.roles.review], [300, 80, 300, 60, 1, 1])
  assert.deepEqual(ui.judgement.over, ['wall'], 'token 300 = 預算 300 不算超;牆鐘 80 > 60')
  assert.deepEqual(ui.perRole, { implement: { fresh: 200, total: 210 }, review: { fresh: 100, total: 110 } }, '次數 × 單次:實作與核對各自的花費')
  assert.deepEqual(ui.split, { product: 0, tool: 0, readOnly: 300 }, '夾具沒寫 category → 只讀')
  const gov = groups.find((group) => group.name === 'gov')
  assert.equal(gov.budget.tokens, null)
  assert.deepEqual(gov.judgement.unmeasured, ['tokens', 'wall'])
})

test('合回點一筆 + 形狀驗證:找不到對話紀錄的包 → token 量不到;必修數沒帶 → 形狀錯(不寫);CI 結論要是 GitHub 的值', () => {
  const groups = [{ name: 'cost', agents: ['a'], errors: [], tokens: { input: 1, output: 2, cacheRead: 3, cacheWrite: 4, total: 10, fresh: 7 }, wallMinutes: 30, budget: { tokens: 100, metric: 'fresh', wallMinutes: 60 }, judgement: { over: [], unmeasured: [] } }]
  const { entry, missing } = buildMergeEntry({ id: 'b161-r3', at: '2026-12-07T03:00:00Z', version: '0.1.0-beta.161', groups, packageNames: ['cost', 'src'], requiredFixes: { cost: 0, src: 2 }, ciRunId: '47700000000', ciFirst: 'failure', ciRounds: 3 })
  assert.equal(entry.ci.rounds, 3, 'CI 到綠的輪數(次數 × 單次的「次數」)')
  assert.deepEqual(missing, ['src'])
  assert.equal(entry.packages[1].tokens, null)
  assert.deepEqual(entry.packages[1].unmeasured, ['transcript'])
  assert.deepEqual(validateLedger({ schemaVersion: 1, merges: [entry] }), [])
  const noFixes = buildMergeEntry({ id: 'x', at: '2026-12-07T03:00:00Z', groups, packageNames: ['cost'], requiredFixes: {}, ciRunId: '1', ciFirst: 'success' }).entry
  assert.match(validateLedger({ schemaVersion: 1, merges: [noFixes] }).join('\n'), /requiredFixes/)
  const badCi = buildMergeEntry({ id: 'y', at: '2026-12-07T03:00:00Z', groups, packageNames: ['cost'], requiredFixes: { cost: 0 }, ciRunId: '1', ciFirst: 'green' }).entry
  assert.match(validateLedger({ schemaVersion: 1, merges: [badCi] }).join('\n'), /firstReadback/)
  assert.match(validateLedger({ schemaVersion: 1, merges: [entry, entry] }).join('\n'), /重複/)
  assert.deepEqual(validateLedger({ merges: [] }), ['不是 { schemaVersion: 1, merges: [] }'])
})

test('repo 裡真的合回點紀錄形狀對(寫入者與讀者共用這一份)', () => {
  const ledger = JSON.parse(readFileSync(new URL(`../${LEDGER_PATH}`, import.meta.url), 'utf8'))
  assert.deepEqual(validateLedger(ledger), [])
})
