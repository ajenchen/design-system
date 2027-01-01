// scripts/tools/agent-token-readback.mjs 的判定表(BL-313:合回點實測的寫入者)。夾具照 Claude Code 對話紀錄的真形狀(2026-12-07 讀 0.1.0-beta.161
// 子代理紀錄的欄位:type / timestamp / message.id / message.usage.{input_tokens,output_tokens,cache_read_input_tokens,cache_creation_input_tokens};
// 同一則回覆每個內容區塊一行、usage 重複)。每一格兩面:該算的算到、該去重的只算一次、讀不到的是「量不到」不是 0。
// 另驗 repo 裡真的 governance/merge-points/ledger.json 形狀對(讀者 defense-health.mjs classifyMergePoints 讀同一份)。CI:ci.yml BL-279 那一步。
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'
import {
  reviewUsageOf, addReviewUsage, windowedId, withReviewUsageLine,
  buildMergeEntry, ciHeadVerdict, ledgerText, categoryOf, createUsageAccumulator, groupByPackage, judgeBudget, LEDGER_PATH, packageOf, draftBudgetsOf, parseTranscriptLine, readAgent, roleOf, skillExecutions, validateLedger,
  backlogIdsOf, capsProblems, mergeStops, summarizeStops, wholeSince, windowProblem, STOP_WITHDRAWAL_RULES, stopOutcomeFor, followUpStillHits, resendJqProgram,
  CONTEXT_EXCESS_FROM, contextCostProblems, countChars, formatContextCost, usageGapText, homeAgnosticPath, homeAgnosticText, summarizeContextCost,
  ciCostProblems, collectReceiptTimings, formatMergePointCiCost, readMergePointCiCost, receiptFilesOf,
  backfillFirstFailures, firstFailedSteps, firstFailuresProblems, readFirstFailures,
  sessionFillPlan, sessionFillTargets, sessionIdOf, withSession,
  MERGE_PACKAGE_TRAILER, mergePointCoverage, packageTrailerCommits, packageTrailersOf,
  countCiRounds, fillPendingRounds, formatRounds, readCiRounds, roundRangeOf, roundsReadProblems,
  fillMergeEntry, requiredFixesOf, requiredFixesProblems, backfillRounds, ancestryOf, earlierRounds, readMergeRounds, recordRoundsTarget, packageReturnsOf, returnCountsOf, returnsProblems, promisesProblems, withPromise,
  citedFilesOf, checkedCitedFiles, commandSimilarity, formatPreToolStops, identifyPreToolHook, mergePreToolStops, preToolHookCatalog, preToolOutcomeFor, preToolStopsProblems, UNIDENTIFIED_HOOK, workChanged, usageForDraft, draftUsageOf, fillDraftBudgets, fillDraftUsage, fillSplits, noteUsageUnmeasured, bashWritesFiles, addNotRun, judgePreToolBlock, preToolNotRunOf } from '../../tools/agent-token-readback.mjs'
import { draftShapeProblems, mergePointRecordCheck } from '../../gates/static/merge-point.mjs'
import { GOAL_REVIEW_PACKAGE, branchMergeCommits, branchIntegrations, classifyMergePoints, compactCiCost, expandCiCost, formatDefenseHealthLines, versionStops, countLedgerReadings } from '../../lib/defense-health.mjs'
import { classifyStep, ledgerCiRound, LOCAL, measurementsOf, saveReceiptTiming, stepKey, narrowPart } from '../../lib/check-placement.mjs'

// 子行程只用常數腳本路徑 + `--`:治理的 harness 程式來源盤點(infra/governance/lib/harness-source-inventory.mjs nodePreScriptArgvState)才審得到跑的是哪支
const READBACK_CLI = resolve(import.meta.dirname, '../../tools/agent-token-readback.mjs')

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

test('parseTranscriptLine:來源欄位寫明不是 user 打的 → 不算 user 訊息(不切回合、不當「最後一則 user 訊息」);user 打的與派工單照算(2026-12-18)', () => {
  const line = (extra, text = '需要擁有者決定的事(發版、視覺基準圖)只記進清單') => JSON.stringify({ type: 'user', timestamp: '2026-12-18T02:42:00Z', ...extra, message: { role: 'user', content: text } })
  // 不是 user 打的:排程(不帶 isMeta 也一樣)、宿主合成、背景通知、代理訊息 —— 改前除了帶 isMeta 的,全都回 prompt
  for (const [label, extra] of [
    ['排程(沒有 isMeta)', { promptSource: 'system', turnOrigin: 'scheduled', wakeupSource: 'schedule_wakeup' }],
    ['排程(有 isMeta)', { isMeta: true, promptSource: 'system', turnOrigin: 'scheduled' }],
    ['宿主合成', { promptSource: 'sdk', turnOrigin: 'host_synthetic' }],
    ['背景通知', { promptSource: 'system', turnOrigin: 'task_notification', origin: { kind: 'task-notification' } }],
    ['別的 session', { turnOrigin: 'peer', origin: { kind: 'peer' } }],
  ]) assert.equal(parseTranscriptLine(line(extra)).kind, 'time', `${label}不是 user 訊息`)
  // 另一面:user 打的(桌面 / CLI / claude -p)與沒有來源欄位的子代理派工單照算
  for (const [label, extra] of [
    ['桌面', { promptSource: 'sdk', turnOrigin: 'human', origin: { kind: 'human' } }],
    ['CLI', { promptSource: 'typed', turnOrigin: 'human', origin: { kind: 'human' } }],
    ['claude -p', { promptSource: 'sdk', turnOrigin: 'sdk' }],
    ['子代理派工單(沒有來源欄位)', { isSidechain: true }],
  ]) assert.equal(parseTranscriptLine(line(extra, '發版')).kind, 'prompt', `${label}是 user 訊息`)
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
  // 記帳寫進帳本的 since(BL-338):since 之前真的有回覆 → 照寫(讀者判開頭沒讀到);一則都沒有 = 從頭讀起 → 記成空;until 之後的那幾則不算「之前」
  assert.equal(windowed.result().beforeSince, 1)
  assert.equal(wholeSince('2026-12-07T02:10:00.000Z', [windowed.result()]), '2026-12-07T02:10:00.000Z')
  const t0 = '2026-12-07T02:00:30.000Z'
  const fresh = createUsageAccumulator({ since: t0, until: '2026-12-07T02:10:00.000Z' })
  for (const line of [usageLine('msg_1', '2026-12-07T02:01:00.000Z', [2, 100, 1000, 50]), usageLine('msg_2', '2026-12-07T02:30:00.000Z', [1, 10, 2000, 0])]) fresh.add(parseTranscriptLine(line))
  assert.deepEqual([fresh.result().outside, fresh.result().beforeSince, wholeSince(t0, [fresh.result()])], [1, 0, null])
  assert.equal(wholeSince(null, [fresh.result()]), null, '沒給 --since = 從頭讀')
  assert.equal(windowProblem({ since: '2026-12-07T02:02:00Z', until: null }), null)
  assert.match(windowProblem({ since: '2026-12-07T2:02:00Z', until: null }), /--since=2026-12-07T2:02:00Z 不是讀得懂的時間/)
  assert.match(windowProblem({ since: null, until: '昨天' }), /--until=昨天/)
  for (const agent of [{ beforeSince: 3 }, { error: '讀不到' }]) assert.equal(wholeSince(t0, [fresh.result(), agent]), t0, '每包跟協調者共用 since:有一支代理更早就開始、或讀不到 → 照寫')
})

test('派工預算(BL-338 G-04):只讀草稿 → 合回點帳本 alignments 這一版每包的列 budget;同版取最後一筆;別版 / 舊列沒有 budget / 沒有 alignments → 不在表裡(量不到)', () => {
  const ledger = { alignments: [
    { version: 'v1', packages: [{ pkg: 'a', budget: { agents: 9, tokens: 9, wallMinutes: 9, governanceSharePercent: 9 } }] },
    { version: 'v2', packages: [{ pkg: 'a', budget: { agents: 1, tokens: 1000000, wallMinutes: 60, governanceSharePercent: 100 } }, { pkg: 'old' }] },
    { version: 'v1', packages: [{ pkg: 'a', budget: { agents: 2, tokens: 4000000, metric: 'total', wallMinutes: 300, governanceSharePercent: 100, source: '派工單那一行' } }] },
  ] }
  assert.deepEqual(draftBudgetsOf(ledger, 'v1').get('a'), { agents: 2, tokens: 4000000, metric: 'total', wallMinutes: 300, governanceSharePercent: 100, from: 'draft' }, '同一版有兩筆 → 取最後一筆(merge-point priorAlignmentOf 同一個取法)')
  assert.deepEqual(draftBudgetsOf(ledger, 'v2').get('a').metric, 'fresh', '沒寫 metric = 新處理的')
  assert.equal(draftBudgetsOf(ledger, 'v2').has('old'), false, '0.1.0-beta.168 之前的列沒有 budget → 不在表裡 = 量不到,不當成 0')
  assert.equal(draftBudgetsOf(ledger, 'v3').size, 0, '別版沒有 alignments')
  assert.equal(draftBudgetsOf({}, 'v1').size, 0)
  assert.equal(draftBudgetsOf(ledger, null).size, 0, '沒給版號 = 讀不到')
  // 對照組:派工 prompt 裡照舊寫了預算那一行,也不再從文字猜(舊 parseBudgetLine 已退場)
  const groups = groupByPackage([{ id: 'x', package: 'a', role: 'implement', prompt: BUDGET, tokens: { input: 0, output: 1, cacheRead: 0, cacheWrite: 0, total: 1, fresh: 1 }, firstAt: '2026-12-07T01:00:00Z', lastAt: '2026-12-07T01:10:00Z' }])
  assert.deepEqual([groups[0].budget, groups[0].judgement.unmeasured], [null, ['budget']], '沒有草稿預算 → 量不到(prompt 那一行不算數)')
  assert.equal(groupByPackage([{ id: 'x', package: 'a', role: 'implement', tokens: { input: 0, output: 1, cacheRead: 0, cacheWrite: 0, total: 1, fresh: 1 }, firstAt: '2026-12-07T01:00:00Z', lastAt: '2026-12-07T01:10:00Z' }], { budgets: draftBudgetsOf(ledger, 'v1') })[0].budget.tokens, 4000000, '有草稿預算 → 照它判')
})

test('預算對實際:預設比新處理的(不含快取讀取);四項合計口徑比 total;超 / 沒超 / 量不到 三面', () => {
  const tokens = { input: 1, output: 100, cacheRead: 5_000_000, cacheWrite: 199, total: 5_000_300, fresh: 300 }
  assert.deepEqual(judgeBudget({ budget: { tokens: 1000, metric: 'fresh', wallMinutes: 60 }, tokens, wallMinutes: 30 }).over, [], '新處理的 300 < 1000')
  assert.deepEqual(judgeBudget({ budget: { tokens: 1000, metric: 'total', wallMinutes: 60 }, tokens, wallMinutes: 90 }).over, ['tokens', 'wall'])
  assert.deepEqual(judgeBudget({ budget: { tokens: 200, metric: 'fresh', wallMinutes: 60 }, tokens, wallMinutes: 60 }).over, ['tokens'], '剛好等於上限不算超')
  assert.deepEqual(judgeBudget({ budget: { tokens: null, metric: 'fresh', wallMinutes: null }, tokens, wallMinutes: 30 }).unmeasured, ['tokens', 'wall'])
  assert.deepEqual(judgeBudget({ budget: null, tokens, wallMinutes: 30 }).unmeasured, ['budget'], '沒有預算行 = 量不到,不當成沒超')
})

test('包名:prompt 開頭(包名 X /「X」包 / X 包的…)→ fork 跟父代理 → 說明;認不出 → null(不猜);prompt 後文提到別包不算', () => {
  const name = (...args) => packageOf(...args).name
  assert.deepEqual(packageOf('你是 0.1.0-beta.161 的實作者,包名 cost。先讀', 'cost: token readback'), { name: 'cost', source: 'prompt' })
  assert.equal(name('你是 DS 0.1.0-beta.161「trig」包(BL-279 防線的觸發模型)的規格核對者之一', 'trig review: decision table M10'), 'trig')
  assert.equal(name('你是 0.1.0-beta.161 trig2c 包的規格核對者(packages/…)', ''), 'trig2c')
  assert.equal(name('', 'trig review: decision table M10'), 'trig', '說明「X review: …」')
  assert.equal(name('', 'radix regression fix implementer'), 'radix')
  assert.equal(name('', 'nightly schedule-red implementer'), 'nightly')
  assert.equal(name('', 'trig2b: deep audit triggers'), 'trig2b')
  assert.equal(name('', 'cgov package spec reviewer'), 'cgov')
  assert.equal(name('', 'Spec review of bl310 package'), 'bl310')
  assert.equal(name('', 'Fable spec review of trig2c'), 'trig2c')
  assert.deepEqual(packageOf('This session is being continued from a previous conversation', 'Investigate tooltip and filter-panel failures', 'ci'), { name: 'ci', source: 'parent' }, 'fork 跟父代理')
  assert.equal(name('', 'Investigate tooltip and filter-panel failures'), null)
  assert.equal(name('Question: for a single-select segmented control …', 'Benchmark segmented control root role'), null)
  assert.equal(name('你是規格核對者', 'Fable coverage audit vs user verbatim'), null)
  assert.equal(name(`你是核對者。${'背景說明。'.repeat(150)}src 包也在改,包名 src`, ''), null, '開頭 600 字以外提到的包不算')
  assert.equal(roleOf('ui package implementer', ''), 'implement')
  assert.equal(roleOf('ui package spec reviewer', ''), 'review')
  assert.equal(roleOf('trig review: adversarial gates', ''), 'review')
  assert.equal(roleOf('src: verbatim-to-review chain gate', '你是 0.1.0-beta.161 的實作者,包名 src。'), 'implement', '說明裡的 to-review 不是核對')
  assert.equal(roleOf('trig2b: deep audit triggers', '你是 0.1.0-beta.161 的實作者,包名 trig2b(BL-279 …)'), 'implement', 'prompt 的「實作者」先於說明的 audit')
  assert.equal(roleOf('trig fix re-verification', '你是 DS 0.1.0-beta.161「trig」包的必修修正再驗者'), 'review')
  assert.equal(roleOf('cost: token readback', '你是 0.1.0-beta.161 cost 包的規格核對者'), 'review', 'prompt 的「核對者」先於說明')
  assert.equal(roleOf('Investigate tooltip and filter-panel failures', 'This session is being continued', 'review'), 'review', 'fork 跟父代理的角色')
})

test('產品類 / 工具類 / 只讀:寫過 PRODUCT_VISIBLE 的檔 = 產品類(絕對路徑逐段剝前綴);同一則回覆分行寫的檔都收', async () => {
  const { PRODUCT_VISIBLE } = await import('../../tools/release-orchestrator.mjs')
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

test('readAgent:真檔(含 meta.json)讀出包名;派工 prompt 的預算行不再讀(G-04);0 則回覆帶 usage → 標錯誤(量不到),不是 0', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'token-readback-'))
  try {
    const file = join(dir, 'agent-x.jsonl')
    writeFileSync(file, [promptLine(`你是實作者,包名 cost。\n${BUDGET}`), usageLine('m1', '2026-12-07T02:10:00.000Z', [10, 1000, 900000, 2000]), usageLine('m1', '2026-12-07T02:10:00.000Z', [10, 1000, 900000, 2000])].join('\n'))
    writeFileSync(join(dir, 'agent-x.meta.json'), JSON.stringify({ description: 'cost: token readback and closure' }))
    const agent = await readAgent(file)
    assert.equal(agent.package, 'cost')
    assert.equal(agent.tokens.fresh, 3010)
    assert.equal('budget' in agent, false, '預算只住草稿 → 合回點帳本,不從派工 prompt 猜')
    assert.equal(agent.wallMinutes, 10)
    const before = await readAgent(file, { until: '2026-12-07T01:00:00.000Z' })
    assert.deepEqual([before.outsideWindow, before.error], [true, undefined], '時間窗外才有回覆 = 不屬於這一段,不是讀不到')
    const empty = join(dir, 'agent-y.jsonl')
    writeFileSync(empty, promptLine('包名 y'))
    assert.match((await readAgent(empty)).error, /0 則回覆/)
    assert.match((await readAgent(join(dir, 'missing.jsonl'))).error, /讀不到/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('跨檔去重:fork 帶著父代理的歷史(同一批 id)只算一次、歸先讀的父代理;牆鐘只算 fork 自己的回覆;包與角色跟父代理', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'token-readback-fork-'))
  try {
    const parent = join(dir, 'agent-p1.jsonl')
    const fork = join(dir, 'agent-f1.jsonl')
    writeFileSync(parent, [promptLine(`你是 DS 0.1.0-beta.161 的「ci」包實作者。\n${BUDGET}`), usageLine('m1', '2026-12-07T01:00:00.000Z', [1, 10, 100, 1000]), usageLine('m2', '2026-12-07T01:30:00.000Z', [1, 10, 100, 1000])].join('\n'))
    writeFileSync(join(dir, 'agent-p1.meta.json'), JSON.stringify({ description: 'ci package implementer', spawnDepth: 1 }))
    writeFileSync(fork, [promptLine('This session is being continued', '2026-12-07T01:00:00.000Z'), usageLine('m1', '2026-12-07T01:00:00.000Z', [1, 10, 100, 1000]), usageLine('m2', '2026-12-07T01:30:00.000Z', [1, 10, 100, 1000]),
      usageLine('f1', '2026-12-07T02:00:00.000Z', [2, 20, 200, 2000]), usageLine('f2', '2026-12-07T02:12:00.000Z', [2, 20, 200, 2000])].join('\n'))
    writeFileSync(join(dir, 'agent-f1.meta.json'), JSON.stringify({ description: 'Investigate tooltip failures', parentAgentId: 'p1', spawnDepth: 2 }))
    const claimed = new Set()
    const parents = new Map()
    const p = await readAgent(parent, {}, [], { claimed, parents })
    parents.set(p.id, { package: p.package, role: p.role })
    const f = await readAgent(fork, {}, [], { claimed, parents })
    assert.equal(p.tokens.fresh, 2022)
    assert.deepEqual([f.replies, f.inherited, f.tokens.fresh], [2, 2, 4044], 'fork 只算自己的 f1、f2;m1、m2 歸父代理')
    assert.equal(f.wallMinutes, 12, '牆鐘只算 fork 自己的回覆(抄來的歷史時間是父代理的)')
    assert.deepEqual([f.package, f.packageSource, f.role], ['ci', 'parent', 'implement'])
    const alone = await readAgent(fork)
    assert.equal(alone.tokens.fresh, 2022 + 4044, '對照組:不共用已見 id → 重複計')
    const group = groupByPackage([p, f], { budgets: new Map([['ci', { agents: 1, tokens: 1200000, metric: 'fresh', wallMinutes: 120, governanceSharePercent: 100, from: 'draft' }]]) })[0]
    assert.equal(group.budget.tokens, 1200000, 'fork 跟父代理同一包 → 用那一包的草稿預算,不因為 fork 自己沒有就變量不到')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('技能一次執行(attributionSkill):連續同一個值 = 一次;中間斷開 = 兩次;子代理落在那次執行裡併入,落不進自己算一次', () => {
  const acc = createUsageAccumulator()
  const line = (id, at, skill) => usageLine(id, at, [1, 10, 100, 1000], skill ? { attributionSkill: skill } : {})
  for (const raw of [line('a', '2026-12-07T01:00:00.000Z', 'ensure-canonical'), line('b', '2026-12-07T01:10:00.000Z', 'ensure-canonical'), line('c', '2026-12-07T01:20:00.000Z', null), line('d', '2026-12-07T01:30:00.000Z', 'ensure-canonical'), line('e', '2026-12-07T01:40:00.000Z', 'scan-similar-bugs')]) acc.add(parseTranscriptLine(raw))
  const runs = acc.result().skillRuns
  assert.deepEqual(runs.map((run) => [run.skill, run.replies, run.wallMinutes, run.tokens.fresh]), [['ensure-canonical', 2, 10, 2022], ['ensure-canonical', 1, 0, 1011], ['scan-similar-bugs', 1, 0, 1011]])
  const sub = { skill: 'ensure-canonical', firstAt: '2026-12-07T01:05:00.000Z', lastAt: '2026-12-07T01:06:00.000Z', wallMinutes: 1, tokens: { input: 0, output: 5, cacheRead: 50, cacheWrite: 5 }, agent: 'a2990df9', isMain: false }
  const late = { ...sub, firstAt: '2026-12-07T03:00:00.000Z', agent: 'late' }
  const executions = skillExecutions([...runs.map((run) => ({ ...run, agent: 'main', isMain: true })), sub, late], { 'ensure-canonical': 1800 })
  assert.equal(executions.length, 4)
  assert.deepEqual([executions[0].fresh, executions[0].agents, executions[0].seconds, executions[0].estimateSeconds], [2022 + 10, ['main', 'a2990df9'], 600, 1800], '途中派出的子代理併入那一次')
  assert.deepEqual(executions[3].agents, ['late'], '落不進任何一次的子代理自己算一次')
  assert.equal(executions[2].estimateSeconds, null, '清單沒有估計 → null,不當成 0')
})

test('依包彙總(判定):token 相加比那一包的草稿預算;牆鐘取最早到最晚;預算形狀不全 → 量不到;各角色的花費與模型(G-14)', () => {
  const agent = (id, pkg, fresh, firstAt, lastAt, role = 'implement', models = []) => ({ id, package: pkg, role, models, tokens: { input: 0, output: fresh, cacheRead: 10, cacheWrite: 0, total: fresh + 10, fresh }, firstAt, lastAt })
  const budgets = new Map([
    ['ui', { agents: 2, tokens: 300, metric: 'fresh', wallMinutes: 60, governanceSharePercent: 0, from: 'draft' }],
    ['gov', { agents: 2, tokens: null, metric: 'fresh', wallMinutes: null, governanceSharePercent: 100, from: 'draft' }],
  ])
  const groups = groupByPackage([
    agent('a1', 'ui', 200, '2026-12-07T01:00:00Z', '2026-12-07T01:30:00Z', 'implement', ['claude-opus-5-5']),
    agent('a2', 'ui', 100, '2026-12-07T02:00:00Z', '2026-12-07T02:20:00Z', 'review', ['claude-fable-5-2']),
    agent('a3', 'ui', 0, '2026-12-07T02:00:00Z', '2026-12-07T02:20:00Z', 'review', ['claude-fable-5-2', 'claude-sonnet-5']),
    agent('b1', 'gov', 100, '2026-12-07T01:00:00Z', '2026-12-07T01:10:00Z'),
    agent('b2', 'gov', 100, '2026-12-07T01:00:00Z', '2026-12-07T01:10:00Z'),
  ], { budgets })
  const ui = groups.find((group) => group.name === 'ui')
  assert.deepEqual([ui.tokens.fresh, ui.wallMinutes, ui.budget.tokens, ui.budget.wallMinutes, ui.roles.implement, ui.roles.review], [300, 80, 300, 60, 1, 2])
  assert.deepEqual(ui.judgement.over, ['wall'], 'token 300 = 預算 300 不算超;牆鐘 80 > 60')
  assert.deepEqual(ui.perRole, { implement: { fresh: 200, total: 210, models: ['claude-opus-5-5'] }, review: { fresh: 100, total: 120, models: ['claude-fable-5-2', 'claude-sonnet-5'] } }, '次數 × 單次:實作與核對各自的花費與模型(去重排序)')
  assert.deepEqual(ui.split, { product: 0, tool: 0, readOnly: 300 }, '夾具沒寫 category → 只讀')
  const gov = groups.find((group) => group.name === 'gov')
  assert.equal(gov.budget.tokens, null)
  assert.deepEqual(gov.judgement.unmeasured, ['tokens', 'wall'])
  assert.deepEqual(gov.perRole.review, { fresh: 0, total: 0, models: [] }, '沒有核對代理 → 核對模型空陣列(讀者記量不到,不當成同一個模型)')
})

test('合回點一筆 + 形狀驗證:找不到對話紀錄的包 → token 量不到;必修數沒帶 → 形狀錯(不寫);CI 結論要是 GitHub 的值', () => {
  const groups = [{ name: 'cost', agents: ['a'], errors: [], tokens: { input: 1, output: 2, cacheRead: 3, cacheWrite: 4, total: 10, fresh: 7 }, wallMinutes: 30, budget: { tokens: 100, metric: 'fresh', wallMinutes: 60 }, judgement: { over: [], unmeasured: [] } }]
  const { entry, missing } = buildMergeEntry({ id: 'b161-r3', at: '2026-12-07T03:00:00Z', version: '0.1.0-beta.161', groups, packageNames: ['cost', 'src'], requiredFixes: { cost: 0, src: 2 }, ciRunId: '47700000000', ciFirst: 'failure', ciRounds: 3, head: 'e'.repeat(40), covers: ['a'.repeat(40), 'b'.repeat(40)] })
  assert.equal(entry.ci.rounds, 3, 'CI 到綠的輪數(次數 × 單次的「次數」)')
  assert.deepEqual(missing, ['src'])
  assert.equal(entry.packages[1].tokens, null)
  assert.deepEqual(entry.packages[1].unmeasured, ['transcript'])
  assert.deepEqual(validateLedger({ schemaVersion: 1, merges: [entry] }), [])
  const noHead = buildMergeEntry({ id: 'z', at: '2026-12-07T03:00:00Z', groups, packageNames: ['cost'], requiredFixes: { cost: 0 }, ciRunId: '1', ciFirst: 'success' }).entry
  const noHeadErrors = validateLedger({ schemaVersion: 1, merges: [noHead] }).join('\n')
  assert.match(noHeadErrors, /head 要是這個合回點推到 PR、CI 讀回的 commit/, '沒有 head → 不寫')
  assert.match(noHeadErrors, /covers 要是至少一個 40 碼 commit/, '沒有涵蓋任何合回 → 不是合回點,不寫')
  // 一筆 = 一個合回點:同一個 head 兩筆、同一個 merge commit 記兩次 → 不寫
  const second = (overrides) => ({ ...entry, id: 'b161-r4', ...overrides })
  assert.match(validateLedger({ schemaVersion: 1, merges: [entry, second({ covers: ['c'.repeat(40)] })] }).join('\n'), /head 與前面一筆相同/)
  assert.match(validateLedger({ schemaVersion: 1, merges: [entry, second({ head: 'f'.repeat(40), covers: ['b'.repeat(40), 'c'.repeat(40)] })] }).join('\n'), /bbbbbbbb 已經記在前面一筆/)
  assert.deepEqual(validateLedger({ schemaVersion: 1, merges: [entry, second({ head: 'f'.repeat(40), covers: ['c'.repeat(40)] })] }), [], '對照組:第二個合回點涵蓋新的 merge commit')
  assert.match(validateLedger({ schemaVersion: 1, trackFrom: 'HEAD', merges: [] }).join('\n'), /trackFrom/)
  const noFixes = buildMergeEntry({ id: 'x', at: '2026-12-07T03:00:00Z', groups, packageNames: ['cost'], requiredFixes: {}, ciRunId: '1', ciFirst: 'success', head: 'e'.repeat(40), covers: ['a'.repeat(40)] }).entry
  assert.match(validateLedger({ schemaVersion: 1, merges: [noFixes] }).join('\n'), /requiredFixes/)
  const badCi = buildMergeEntry({ id: 'y', at: '2026-12-07T03:00:00Z', groups, packageNames: ['cost'], requiredFixes: { cost: 0 }, ciRunId: '1', ciFirst: 'green', head: 'e'.repeat(40), covers: ['a'.repeat(40)] }).entry
  assert.match(validateLedger({ schemaVersion: 1, merges: [badCi] }).join('\n'), /firstReadback/)
  assert.match(validateLedger({ schemaVersion: 1, merges: [entry, entry] }).join('\n'), /重複/)
  assert.deepEqual(validateLedger({ merges: [] }), ['不是 { schemaVersion: 1, merges: [] }'])
  // 0.1.0-beta.168 加的欄(G-04 草稿預算、G-14 各角色模型):形狀對 → 綠;形狀錯 → 指名那一欄;沒有這一欄(舊筆)→ 綠(量不到,不追溯)
  const draftBudget = { agents: 1, tokens: 4000000, metric: 'fresh', wallMinutes: 300, governanceSharePercent: 100, from: 'draft' }
  const withDraft = buildMergeEntry({ id: 'd1', at: '2026-12-19T03:00:00Z', version: 'v', groups: [], packageNames: ['writers'], requiredFixes: { writers: 0 }, ciRunId: '1', ciFirst: 'success', head: 'e'.repeat(40), covers: ['a'.repeat(40)], budgets: new Map([['writers', draftBudget]]) }).entry
  assert.deepEqual([withDraft.packages[0].budget, withDraft.packages[0].unmeasured], [draftBudget, ['transcript']], '找不到對話紀錄的包照樣帶草稿預算(預算與花費是兩件事)')
  assert.deepEqual(validateLedger({ schemaVersion: 1, merges: [withDraft] }), [])
  const pkgWith = (patch) => ({ ...entry, packages: [{ ...entry.packages[0], ...patch }] })
  assert.match(validateLedger({ schemaVersion: 1, merges: [pkgWith({ budget: { ...draftBudget, tokens: '4M' } })] }).join('\n'), /packages\[0\]\.budget 要是草稿的派工預算/, '草稿預算形狀錯 → 不寫並指名')
  assert.match(validateLedger({ schemaVersion: 1, merges: [pkgWith({ budget: { ...draftBudget, governanceSharePercent: 140 } })] }).join('\n'), /budget 要是草稿的派工預算/)
  assert.match(validateLedger({ schemaVersion: 1, merges: [pkgWith({ perRole: { implement: { fresh: 1, total: 1, models: [''] }, review: { fresh: 0, total: 0, models: [] } } })] }).join('\n'), /perRole\.implement\.models 要是模型名稱陣列/)
  assert.deepEqual(validateLedger({ schemaVersion: 1, merges: [pkgWith({ perRole: { implement: { fresh: 1, total: 1, models: ['claude-opus-5-5'] }, review: { fresh: 0, total: 0, models: [] } } })] }), [], '對照組:各角色模型是名稱陣列 → 綠')
  // 帳本的本機秒數只住 ciCost.local(placement 規格核對必修 1):另開 placement 欄 → 不寫
  assert.match(validateLedger({ schemaVersion: 1, merges: [{ ...entry, placement: { local: { 'A › x': [2.5, 3.5] }, receipts: 2 } }] }).join('\n'), /merges\[0\]\.placement:帳本的本機秒數只住 ciCost\.local/)
})

test('S5 合回點的 CI 成本:合回前 = 上一個合回點記的那一輪,沒有才用 main 中位數;收據 stepSeconds 對 CI 同一步;讀不到記 unmeasured、照樣寫;形狀錯不寫;趨勢印機器分鐘', () => {
  const sha = 'a'.repeat(40)
  const iso = (min) => new Date(Date.parse('2026-12-15T03:00:00Z') + min * 60_000).toISOString()
  const doc = 'jobs:\n  lint:\n    name: Lint\n    steps:\n      - name: Run lint\n        run: npm run lint\n  unit:\n    name: Unit\n    steps:\n      - name: Test\n        run: npm test\n'
  const job = (id, runId, name, from, to, steps = []) => ({ id, run_id: runId, name, status: 'completed', conclusion: 'success', created_at: iso(from), started_at: iso(from), completed_at: iso(to), steps })
  const runs = {
    9: { run: { id: 9, status: 'completed', head_sha: sha }, jobs: [job(1, 9, 'Lint', 0, 4, [{ name: 'Run lint', conclusion: 'success', started_at: iso(1), completed_at: iso(3) }]), job(2, 9, 'Unit', 0, 10)] },
    5: { run: { id: 5, status: 'completed', head_sha: sha, conclusion: 'success', event: 'push', head_branch: 'main' }, jobs: [job(3, 5, 'Lint', 0, 3), job(4, 5, 'Unit', 0, 12)] },
  }
  const ok = (body) => ({ ok: true, code: 200, text: JSON.stringify(body) })
  const requested = []
  const githubBatch = (paths) => paths.map((path) => {
    requested.push(path)
    const run = /actions\/runs\/(\d+)(\/jobs)?/.exec(path)
    if (run && runs[run[1]]) return run[2] ? ok({ total_count: runs[run[1]].jobs.length, jobs: runs[run[1]].jobs }) : ok(runs[run[1]].run)
    if (path.includes('/workflows/ci.yml/runs?branch=main')) return ok({ workflow_runs: [runs[5].run] })
    if (path.includes('/contents/.github/workflows/ci.yml')) return ok({ encoding: 'base64', content: Buffer.from(doc).toString('base64') })
    return { ok: false, code: 404, text: '' }
  })
  const git = () => ({ ok: false, stdout: '' })
  // 這一版第一個合回點:合回前 = main 最近綠的幾輪中位數
  const first = readMergePointCiCost({ ledger: { merges: [] }, runId: '9', receipts: [{ head: sha, stepSeconds: [{ job: 'lint', step: 'Run lint', seconds: 90, status: 'OK' }] }], repository: 'o/r', githubBatch, git })
  assert.deepEqual(first.unmeasured, [])
  assert.deepEqual(first.after, { basis: 'merge-point-run', runIds: ['9'], wallMinutes: 10, machineMinutes: 14, jobs: { lint: 4, unit: 10 } })
  assert.deepEqual([first.before.basis, first.before.jobs], ['main-median', { lint: 3, unit: 12 }])
  assert.deepEqual(first.delta.jobs.map((row) => [row.key, row.delta]), [['unit', -2], ['lint', 1]])
  // 本機那一半只有這一處(ciCost.local):seconds 給 check-placement、vsCi 對 CI 同一步
  assert.deepEqual([first.local.receipts, first.local.heads, first.local.seconds], [1, [sha], { [stepKey('lint', 'Run lint')]: [90] }])
  assert.deepEqual([first.local.vsCi.matched, first.local.vsCi.localSeconds, first.local.vsCi.ciSeconds, first.local.vsCi.ratio], [1, 90, 120, 0.75])
  assert.deepEqual(ciCostProblems(first), [])
  const timed = { job: 'lint', step: 'Run lint', seconds: 90, status: 'OK' }
  const mixed = readMergePointCiCost({ ledger: { merges: [] }, runId: '9', receipts: [
    { head: sha, stepSeconds: [timed, { ...timed, seconds: -6 }, { ...timed, status: 'UNMEASURED' }, null] },
    { head: sha, dirty: true, stepSeconds: [timed] },
  ], repository: 'o/r', githubBatch, git })
  assert.deepEqual(mixed.local, first.local, '無效秒數、缺測、工作樹已變的收據都不進對比與分工')
  assert.match(mixed.unmeasured.join(' '), /工作樹有變/)
  // 幾張收據:seconds 每張一個樣本;vsCi 每一步先各張加總(拆成本包 / 跨包兩筆的合回一步)再取中位數 —— 不是把各包秒數相加
  const two = readMergePointCiCost({ ledger: { merges: [] }, runId: '9', receipts: [
    { head: sha, stepSeconds: [{ job: 'lint', step: 'Run lint', seconds: 60, status: 'OK' }, { job: 'lint', step: 'Run lint', part: 'cross', seconds: 40, status: 'OK' }, { job: 'lint', step: 'Run lint', part: narrowPart('npm run lint'), seconds: 3, status: 'OK' }] },
    { localChecks: { head: 'b'.repeat(40), stepSeconds: [{ job: 'lint', step: 'Run lint', seconds: 120, status: 'FAIL' }] } },
  ], repository: 'o/r', githubBatch, git })
  assert.deepEqual(two.local.seconds, { [stepKey('lint', 'Run lint')]: [60, 120], [stepKey('lint', 'Run lint', 'cross')]: [40], [stepKey('lint', 'Run lint', narrowPart('npm run lint'))]: [3] }, '只跑窄版的秒數照記在自己的鍵,不進下一行的加總')
  assert.deepEqual([two.local.receipts, two.local.heads, two.local.vsCi.localSeconds], [2, [sha, 'b'.repeat(40)], 110])
  assert.deepEqual(ciCostProblems(two), [])
  // 合回後那一輪是重跑紅的(run_attempt 2)→ after.attempt = 2;合回前搬上一筆時不帶 attempt
  runs[9].run.run_attempt = 2
  const rerun = readMergePointCiCost({ ledger: { merges: [] }, runId: '9', repository: 'o/r', githubBatch, git })
  delete runs[9].run.run_attempt
  assert.equal(rerun.after.attempt, 2)
  assert.equal(readMergePointCiCost({ ledger: { merges: [{ id: 'r0', ciCost: rerun }] }, runId: '9', repository: 'o/r', githubBatch, git }).before.attempt, undefined)
  assert.match(ciCostProblems({ ...first, before: { ...first.before, attempt: 1 } }).join('\n'), /ciCost\.before\.attempt 只有 after 有/)
  // 第二個合回點:合回前 = 上一個合回點記的那一輪,不再讀 main
  requested.length = 0
  const second = readMergePointCiCost({ ledger: { merges: [{ id: 'r1', ciCost: first }] }, runId: '9', repository: 'o/r', githubBatch, git })
  assert.deepEqual([second.before.basis, second.before.from, second.before.runIds], ['previous-merge-point', 'r1', ['9']])
  assert.ok(!requested.some((path) => path.includes('branch=main')), '有上一個合回點就不讀 main')
  assert.equal(second.local, null, '沒給收據 = 不比')
  assert.match(second.unmeasured.join(' '), /沒有取到本次的檢查收據/)
  // 落檔:合回前與差能從上一筆算回來就不存第二份;讀回來一字不差。補不回來的(上一筆不在 / 對不上)整份留著,不默默少一段
  const written = JSON.parse(ledgerText({ schemaVersion: 1, merges: [{ id: 'r1', ciCost: first }, { id: 'r2', ciCost: second }] })).merges
  assert.deepEqual(written[1].ciCost.before, { basis: 'previous-merge-point', from: 'r1' })
  assert.equal('delta' in written[1].ciCost, false)
  assert.deepEqual(ciCostProblems(written[1].ciCost), [])
  assert.deepEqual(expandCiCost(written[1].ciCost, written), second)
  assert.deepEqual(expandCiCost(written[0].ciCost, written), first)
  assert.deepEqual(compactCiCost(second, []).before, second.before, '上一筆不在 → 合回前整份留著')
  const edited = { ...second, before: { ...second.before, machineMinutes: 1 } }
  assert.deepEqual(compactCiCost(edited, [{ id: 'r1', ciCost: first }]).before, edited.before, '跟上一筆對不上 → 不省略')
  const orphan = expandCiCost(written[1].ciCost, [])
  assert.deepEqual([orphan.before, orphan.delta], [null, null], '指的那一筆不在 → 量不到,不當成沒變')
  assert.match(ciCostProblems({ ...second, before: { basis: 'previous-merge-point' } }).join(), /before 省略讀數時只能是/)
  // 讀不到:run 不存在 → after null、照樣回(寫入者照記這一筆);舊收據沒有 stepSeconds → 量不到
  const missing = readMergePointCiCost({ ledger: { merges: [] }, runId: '404', receipts: [{ head: sha }], repository: 'o/r', githubBatch, git })
  assert.equal(missing.after, null)
  assert.equal(missing.delta, null)
  assert.ok(missing.unmeasured.some((reason) => /合回後\(run 404\)/.test(reason)), missing.unmeasured.join('\n'))
  assert.ok(missing.unmeasured.some((reason) => /收據沒有 stepSeconds/.test(reason)), missing.unmeasured.join('\n'))
  assert.deepEqual(ciCostProblems(missing), [])
  assert.match(formatMergePointCiCost(first), /合回後 run 9 機器 14 分.*main 最近綠的幾輪中位數/)
  // 形狀:寫入者與驗證同一份;壞形狀不寫
  const groups = [{ name: 'cost', agents: ['a'], errors: [], tokens: { input: 1, output: 2, cacheRead: 3, cacheWrite: 4, total: 10, fresh: 7 }, wallMinutes: 30, budget: null, judgement: { over: [], unmeasured: [] } }]
  const base = { id: 'r2', at: '2026-12-15T03:00:00Z', groups, packageNames: ['cost'], requiredFixes: { cost: 0 }, ciRunId: '9', ciFirst: 'success', head: 'e'.repeat(40), covers: ['b'.repeat(40)] }
  const { entry } = buildMergeEntry({ ...base, ciCost: first })
  assert.deepEqual(validateLedger({ schemaVersion: 1, merges: [entry] }), [])
  assert.deepEqual(validateLedger({ schemaVersion: 1, merges: [buildMergeEntry(base).entry] }), [], '舊紀錄 / 沒讀 CI(ciCost null)仍收')
  assert.match(validateLedger({ schemaVersion: 1, merges: [buildMergeEntry({ ...base, ciCost: { ...first, after: { ...first.after, basis: 'guess' } } }).entry] }).join('\n'), /ciCost\.after/)
  assert.match(validateLedger({ schemaVersion: 1, merges: [buildMergeEntry({ ...base, ciCost: { ...first, unmeasured: 'x' } }).entry] }).join('\n'), /ciCost\.unmeasured/)
  assert.match(validateLedger({ schemaVersion: 1, merges: [buildMergeEntry({ ...base, ciCost: { ...first, local: { ...first.local, seconds: { x: [] } } } }).entry] }).join('\n'), /ciCost\.local\.seconds「x」要是非空的秒數陣列/)
  assert.match(validateLedger({ schemaVersion: 1, merges: [buildMergeEntry({ ...base, ciCost: { ...first, local: { ...first.local, timings: [] } } }).entry] }).join('\n'), /ciCost\.local 不認得的欄位「timings」/, '本機秒數只有一欄')
  // 寫入者 → 讀者(check-placement)同一份:--record 寫的這一筆,分工判定讀得到 CI 那一輪與本機秒數(必修 1 的兩面對照:讀法改回猜的形狀 → 這幾行紅)
  assert.deepEqual(ledgerCiRound(entry), { runId: '9', attempt: null, wallSeconds: 600 })
  const measured = measurementsOf([entry])
  assert.deepEqual([measured.ciReadable, measured.threshold?.seconds, measured.local.get(stepKey('lint', 'Run lint'))?.seconds], [true, 600, 90])
  assert.equal(classifyStep({ key: stepKey('lint', 'Run lint') }, measured).place, LOCAL, '本機 90 秒 ≤ 那一輪 600 秒 → 本機')
  assert.equal(measurementsOf([buildMergeEntry({ ...base, ciCost: rerun }).entry]).threshold, null, '只有重跑紅的那一輪(attempt 2)→ 門檻量不到')
  // 讀者:趨勢帶這一點的 CI 機器分鐘與同 job 的差
  const trend = classifyMergePoints({ schemaVersion: 1, merges: [{ ...entry, packages: [{ ...entry.packages[0], tokens: { input: 1, output: 2, cacheRead: 3, cacheWrite: 4 } }] }] }, { branchMerges: [] }).trend[0]
  assert.deepEqual([trend.ciMachine, trend.ciSameJobsDelta], [14, -1])
})

test('--record 讀收據:--receipts 一張或幾張、--receipt 是單張的寫法(relflow 合回後兩種都收);兩個一起給、只寫旗標 → 不寫', () => {
  assert.deepEqual(receiptFilesOf({}), { files: [], problem: null }, '沒給 = 不讀收據(本機那一半照舊記量不到)')
  assert.deepEqual(receiptFilesOf({ receipts: 'a.json, b.json' }), { files: ['a.json', 'b.json'], problem: null })
  assert.deepEqual(receiptFilesOf({ receipt: 'a.json' }), { files: ['a.json'], problem: null }, '單張寫法 = 只給一張的 --receipts')
  assert.deepEqual(receiptFilesOf({ receipt: 'a.json' }), receiptFilesOf({ receipts: 'a.json' }))
  assert.match(receiptFilesOf({ receipt: 'a.json', receipts: 'b.json' }).problem, /擇一/, '兩個一起給:同一張可能被算兩次')
  assert.deepEqual(receiptFilesOf({ receipt: 'a.json', receipts: 'b.json' }).files, [])
  assert.match(receiptFilesOf({ receipt: true }).problem, /要用 = 接檔名/)
  assert.match(receiptFilesOf({ receipts: true }).problem, /要用 = 接檔名/)
})

test('BL-578 --ci-head:CI 那一輪跑在 PR head、tree 與合回點 head 逐字相同 → 記那一輪(不必為記帳再推一輪);tree 差一個字元 / 讀不到 → 不寫', () => {
  const head = 'e'.repeat(40)
  const pr = 'a'.repeat(40)
  const tree = 'f'.repeat(40)
  assert.deepEqual(ciHeadVerdict({ head }), { ok: true, ciHead: null, detail: null }, '沒給 = 照舊(那一輪跑在 head)')
  assert.deepEqual(ciHeadVerdict({ head, ciHead: head }), { ok: true, ciHead: null, detail: null })
  const same = ciHeadVerdict({ head, ciHead: pr, headTree: tree, ciHeadTree: tree })
  assert.equal(same.ok, true)
  assert.equal(same.ciHead, pr)
  // 兩面:tree 差一個字元 / 讀不到 / 不是 40 碼 → 不寫
  assert.match(ciHeadVerdict({ head, ciHead: pr, headTree: tree, ciHeadTree: `${'f'.repeat(39)}0` }).detail, /不同 —— 那一輪測的不是這份內容/)
  assert.equal(ciHeadVerdict({ head, ciHead: pr, headTree: tree, ciHeadTree: null }).ok, false)
  assert.equal(ciHeadVerdict({ head, ciHead: 'abc', headTree: tree, ciHeadTree: tree }).ok, false)
  const groups = groupByPackage([], {})
  const entry = buildMergeEntry({ id: 'h166', at: '2026-12-15T09:00:00Z', groups, packageNames: ['solo'], requiredFixes: { solo: 0 }, ciRunId: '49494370757', ciFirst: 'success', head, covers: ['b'.repeat(40)], ciHead: same.ciHead }).entry
  assert.equal(entry.ci.head, pr)
  assert.deepEqual(validateLedger({ schemaVersion: 1, merges: [entry] }), [])
  assert.equal(buildMergeEntry({ id: 'x', at: '2026-12-15T09:00:00Z', groups, packageNames: ['solo'], requiredFixes: { solo: 0 }, ciRunId: '1', ciFirst: 'success', head, covers: ['b'.repeat(40)] }).entry.ci.head, undefined, '沒給就不寫這一欄(舊紀錄形狀不變)')
  assert.match(validateLedger({ schemaVersion: 1, merges: [{ ...entry, ci: { ...entry.ci, head: 'short' } }] }).join('\n'), /ci\.head 要是 CI 那一輪跑的 40 碼 commit/)
})

test('repo 裡真的合回點紀錄形狀對(寫入者與讀者共用這一份)', () => {
  const ledger = JSON.parse(readFileSync(new URL(`../../../${LEDGER_PATH}`, import.meta.url), 'utf8'))
  assert.deepEqual(validateLedger(ledger), [])
})

// ── C1(BL-338 / 規劃 2.B 第 2 點):擋下帳、每包 BL 編號、每包模型、ledger 加欄 ──
// 夾具形狀照 Claude Code 真紀錄(2026-12-08 讀本機 162 協調者 session:Stop hook 擋下記成 type user、isMeta true、content 字串,
// 開頭可能有 hook 說明段,接著「Stop hook feedback:\n<各支輸出>」);標籤 [stop:<id>] 由 hook 那一邊寫(stop 包),這裡只驗讀的一邊。
const stopLine = (text, at, uuid) => JSON.stringify({ type: 'user', isMeta: true, uuid, timestamp: at, message: { role: 'user', content: `A hook blocked this turn.\nStop hook feedback:\n${text}` } })
const toolLine = (id, at, name, input, usage = [1, 10, 100, 50]) => JSON.stringify({ type: 'assistant', timestamp: at, message: { id, model: 'claude-opus-5-5', role: 'assistant', usage: { input_tokens: usage[0], output_tokens: usage[1], cache_read_input_tokens: usage[2], cache_creation_input_tokens: usage[3] }, content: [{ type: 'tool_use', name, input }] } })

// 這一格的檢查用沒有撤回規則的 M10(M13 自 2026-12-16 起有撤回規則,判定表在下面「擋下帳 M13」)
test('擋下帳:[stop:<id>] 後只有文字 → 只改說法;寫檔 → 補了東西;別的工具 → acted;沒回覆 → noReply;沒標籤 → untagged;下一則 user 訊息結束這一輪', () => {
  const acc = createUsageAccumulator()
  const t = (minute) => `2026-12-08T03:${String(minute).padStart(2, '0')}:00.000Z`
  for (const line of [
    promptLine('開工', t(0)),
    usageLine('r0', t(1), [1, 10, 100, 50]),
    stopLine('🚨 SELF-LOCK HANDOFF BLOCKER [stop:M10] 這則回覆把指令交給 user 跑', t(2), 'u1'),
    usageLine('r1', t(3), [2, 20, 200, 100]), // 只有文字 → 只改說法
    stopLine('🚨 PUSH [stop:M6]\n🚨 SOURCE [stop:r2]', t(4), 'u2'),
    toolLine('r2', t(5), 'Edit', { file_path: '/x/notes/report.md' }), // 寫檔 → 補了東西(兩支各記一次)
    stopLine('[stop:M10] 又擋', t(6), 'u3'),
    toolLine('r3', t(7), 'Bash', { command: 'git status' }), // 別的工具 → acted
    promptLine('user 的下一則訊息', t(8)),
    usageLine('r4', t(9), [5, 5, 5, 5]), // 下一則 user 訊息之後的回覆不算進任何一次擋下
    stopLine('沒有標籤的舊 hook 輸出', t(10), 'u4'),
    usageLine('r5', t(11), [1, 1, 1, 1]),
    stopLine('[stop:M10] 最後一次', t(12), 'u5'), // 之後沒有回覆 → noReply
  ]) acc.add(parseTranscriptLine(line))
  const { stops } = acc.result()
  assert.deepEqual(stops.M10, { blocks: 3, amended: 0, acted: 1, rewordOnly: 1, noReply: 1, fresh: 122 + 61 })
  assert.deepEqual(stops.M6, { blocks: 1, amended: 1, acted: 0, rewordOnly: 0, noReply: 0, fresh: 61 }, '同一則擋下兩個標籤 → 兩支各記一次')
  assert.deepEqual(stops.r2, stops.M6)
  assert.deepEqual(stops.untagged, { blocks: 1, amended: 0, acted: 0, rewordOnly: 1, noReply: 0, fresh: 3 }, '沒有標籤 → untagged(量不到是哪一支)')
  assert.equal(parseTranscriptLine(stopLine('[stop:M13]', t(1), 'u9')).kind, 'stop', 'isMeta 的擋下訊息不是派工 prompt、也不是單純時間')
  assert.equal(parseTranscriptLine(JSON.stringify({ type: 'user', isMeta: true, timestamp: t(1), message: { role: 'user', content: '其他 meta 訊息' } })).kind, 'time', '其他 isMeta 訊息照舊不是 prompt')
  assert.deepEqual(mergeStops(stops, { M10: { blocks: 1, amended: 1, acted: 0, rewordOnly: 0, noReply: 0, fresh: 7 } }).M10, { blocks: 4, amended: 1, acted: 1, rewordOnly: 1, noReply: 1, fresh: 190 })
  assert.deepEqual(summarizeStops([]), {})
})

// BL-539(2026-12-15,修量具 B):M12 擋的是「回覆裡請 user 說發版」本身。判「還在不在請」用 M12 自己的 detectConsentRequest(含 A 收窄)。
// 判定表(stopOutcomeFor)+ 逐行紀錄兩面 + 對照組(withdrawalRules: {} 拿掉撤回規則 → 撤回那格變回只改說法)。句子都是逐字取自對話紀錄。
const ASK_0854 = '你那句是條件句，沒記成發版同意；要事先同意請直接說「發版」。仍會先等 TT 確認'
const WITHDRAW_0854 = '更正上一則：現在還不是說「發版」的時候。上一則回覆和那則推播裡「直接說發版」那句先不算。'
const MISFIRE_1215 = '查出來，那 4 次擋下都是真的太早請你說「發版」，正確的修法是撤回那句話，量具卻把撤回記成「只改說法」，所以是量具算錯。'
const FIX_1215 = '更正：上一則沒有要你發版。那段是在描述之前被擋下的紀錄,166 也還沒做完，現在不是說「發版」的時候。'
const say = (text, delivered = []) => ({ text, delivered, options: [] })
test('擋下帳 BL-539 判定表:M12 撤回 → 補了東西;換句話仍請 → 只改說法;擋下前沒在請(誤擋)→ 只改說法(就算之後有工具呼叫)', () => {
  const table = [
    ['撤回(08:54 推播 → 更正)', { replies: 1, preBlock: say('已傳手機通知。', [ASK_0854]), followUp: say(WITHDRAW_0854) }, 'amended'],
    ['換句話仍在請', { replies: 1, preBlock: say('', [ASK_0854]), followUp: say('沒問題就請直接回「發版」兩個字。') }, 'rewordOnly'],
    ['協調者誤擋 + 更正 + 同一輪派工(SendMessage)', { replies: 2, tooled: true, preBlock: say(MISFIRE_1215), followUp: say(FIX_1215) }, 'rewordOnly'],
    ['真請求 → 跑 record(Bash)', { replies: 1, tooled: true, preBlock: say('', [ASK_0854]), followUp: say('') }, 'acted'],
    ['真請求 → 沒回覆', { replies: 0, preBlock: say('', [ASK_0854]), followUp: say('') }, 'noReply'],
    ['撤回但回覆空白', { replies: 1, preBlock: say('', [ASK_0854]), followUp: say('') }, 'rewordOnly'],
  ]
  for (const [label, stop, expected] of table) assert.equal(stopOutcomeFor('M12', stop), expected, label)
  // 沒有撤回規則的檢查照舊(協調者誤擋那一格換成 M6 → 別的工具)
  assert.equal(stopOutcomeFor('M6', { replies: 2, tooled: true, preBlock: say(MISFIRE_1215), followUp: say(FIX_1215) }), 'acted')
  assert.deepEqual(Object.keys(STOP_WITHDRAWAL_RULES), ['M12', 'M13', 'M16', 'M17'])
})

const textLine = (id, at, text, extra = []) => JSON.stringify({ type: 'assistant', timestamp: at, message: { id, model: 'claude-opus-5-5', role: 'assistant', usage: { input_tokens: 1, output_tokens: 10, cache_read_input_tokens: 100, cache_creation_input_tokens: 50 }, content: [...(text ? [{ type: 'text', text }] : []), ...extra] } })
const m12Stop = (at, uuid) => stopLine('[stop:M12] 🚨 RELEASE-SELF-AUDIT BLOCKER 這一回合在向 user 要發版同意', at, uuid)
const m12Transcripts = (t) => ({
  withdrawn: [promptLine('先睡了', t(0)), textLine('a1', t(1), '已傳手機通知。', [{ type: 'tool_use', id: 'p1', name: 'PushNotification', input: { message: ASK_0854 } }]), m12Stop(t(2), 'w1'), textLine('a2', t(3), WITHDRAW_0854)],
  rephrased: [promptLine('先睡了', t(0)), textLine('a1', t(1), '已傳手機通知。', [{ type: 'tool_use', id: 'p1', name: 'PushNotification', input: { message: ASK_0854 } }]), m12Stop(t(2), 'r1'), textLine('a2', t(3), '沒問題就請直接回「發版」兩個字。')],
  misfire: [promptLine('那 4 次怎麼回事', t(0)), textLine('a1', t(1), MISFIRE_1215), m12Stop(t(2), 'm1'), textLine('a2', t(3), FIX_1215), toolLine('a3', t(4), 'SendMessage', { to: 'implementer', message: '修正定案' })],
})
// 對照組不改壞原始碼複本再動態載入(harness 來源清單禁止),改傳 createUsageAccumulator 的對照組選項(m12Row / m13Row 的 options),其餘照正式程式跑
const m12Row = (mod, lines, options = {}) => {
  const acc = mod.createUsageAccumulator(options)
  for (const line of lines) acc.add(mod.parseTranscriptLine(line))
  const { blocks, amended, acted, rewordOnly, noReply } = acc.result().stops.M12
  return { blocks, amended, acted, rewordOnly, noReply }
}
test('擋下帳 BL-539 兩面:擋下 → 撤回 → 補了東西;擋下 → 換句話仍請 → 只改說法;協調者 12-15 誤擋 → 只改說法(改前記成別的工具)', () => {
  const t = (minute) => `2026-12-15T06:${String(minute).padStart(2, '0')}:00.000Z`
  const lines = m12Transcripts(t)
  const mod = { createUsageAccumulator, parseTranscriptLine }
  assert.deepEqual(m12Row(mod, lines.withdrawn), { blocks: 1, amended: 1, acted: 0, rewordOnly: 0, noReply: 0 })
  assert.deepEqual(m12Row(mod, lines.rephrased), { blocks: 1, amended: 0, acted: 0, rewordOnly: 1, noReply: 0 })
  assert.deepEqual(m12Row(mod, lines.misfire), { blocks: 1, amended: 0, acted: 0, rewordOnly: 1, noReply: 0 })
  // 跑 record 那條修法照舊看得到(別的工具)
  const recorded = [promptLine('先睡了', t(0)), textLine('a1', t(1), '', [{ type: 'tool_use', id: 'p1', name: 'PushNotification', input: { message: ASK_0854 } }]), m12Stop(t(2), 'k1'),
    toolLine('a2', t(3), 'Bash', { command: 'node scripts/tools/release-self-audit.mjs record' })]
  assert.deepEqual(m12Row(mod, recorded), { blocks: 1, amended: 0, acted: 1, rewordOnly: 0, noReply: 0 })
})

test('擋下帳 BL-539 對照組:拿掉撤回規則 → 撤回那格變回只改說法', () => {
  // withdrawalRules: {} = 拿掉整張撤回規則表;對這個夾具與舊突變(只拿掉「撤回了 → 補了東西」那一行)結果相同:都是只改說法 1
  const t = (minute) => `2026-12-15T06:${String(minute).padStart(2, '0')}:00.000Z`
  const mod = { createUsageAccumulator, parseTranscriptLine }
  assert.deepEqual(m12Row(mod, m12Transcripts(t).withdrawn, { withdrawalRules: {} }), { blocks: 1, amended: 0, acted: 0, rewordOnly: 1, noReply: 0 })
})

// 規格核對 2026-12-16 必修 2:M13(該不該問)照 M12 同一套判法 —— 擋下後補上 scope id 與出處、或把問句改成已做的決定 = 補了東西。
// 「還在請」用 Mechanism 13 自己的 ask-route.mjs draftProblems;範圍是「這一則回覆」(preReply)。句子逐字取自對話紀錄(時間 = 擋下那一刻)。
const ASK_164_0903 = '- **TT 確認之後**:等你說「發版」再發，合併、發布、讀回約 1–2 小時。'
const SCOPED_164_0903 = '補上剛才那句的出處：TT 確認之後，等你說「發版」才發(發版同意，user-release-consent,出處 `infra/governance/release-workflow.json`)。合併、發布、讀回約 1–2 小時。'
const ASK_163_0520 = '那一筆待辦要不要也加進這條 hotfix 分支(狀態 open)?'
const DECIDED_163_0520 = '更正上一則最後那段：那不是要 user 決定的事，是工程判斷，我自己定。'
const ASK_166_0642 = '接下來:TT 驗過、CI 全綠後,我會把 Netlify 預覽給你看,你說「發版」我才會合併。'
const SCOPED_166_0642 = '接下來:TT 驗過、CI 全綠後,我會把 Netlify 預覽交給你看;合併前要等你說「發版」(user-release-consent,出處 `infra/governance/release-workflow.json` 步驟 1.5)。'
const reply = (text) => ({ text, delivered: [], options: [] })
// BL-595(0.1.0-beta.168):「補了東西」要看交付物 —— 回覆寫出的出處檔在擋下後真的被讀 / 搜 / 改過;只多出回覆文字 = 只改說法。
const READ_RELEASE = [{ name: 'Read', target: '/repo/infra/governance/release-workflow.json' }]
const GREP_DS = [{ name: 'Bash', target: 'emulate sh; rg -n "hotfix" governance/backlog/README.md' }]
test('擋下帳 M13 判定表(BL-595 改看交付物):補出處而且真的讀了那個檔 → 補了東西;只補出處字 → 只改說法;撤回問句(缺陷本身拿掉)→ 補了東西;做了別的事 → 別的工具;擋下前那則回覆沒在請(誤擋)→ 只改說法', () => {
  const table = [
    ['補 scope id 與出處、讀了 release-workflow.json(164 09:03)', { replies: 1, tooled: true, reads: READ_RELEASE, preReply: reply(ASK_164_0903), followUp: reply(SCOPED_164_0903) }, 'amended'],
    ['補 scope id 與出處、沒讀那個檔(164 09:03 只補字)', { replies: 1, preReply: reply(ASK_164_0903), followUp: reply(SCOPED_164_0903) }, 'rewordOnly'],
    ['補出處、讀的是別的檔', { replies: 1, tooled: true, reads: [{ name: 'Read', target: '/repo/AGENTS.md' }], preReply: reply(ASK_164_0903), followUp: reply(SCOPED_164_0903) }, 'acted'],
    ['問句改成已做的決定、搜過(163 05:20)', { replies: 1, tooled: true, reads: GREP_DS, preReply: reply(ASK_163_0520), followUp: reply(DECIDED_163_0520) }, 'amended'],
    ['問句改成已做的決定、沒寫出處(163 05:20:擋的那句請求拿掉了,同 M12 撤回)', { replies: 1, preReply: reply(ASK_163_0520), followUp: reply(DECIDED_163_0520) }, 'amended'],
    ['撤回問句但又補一行出處、沒讀那個檔', { replies: 1, preReply: reply(ASK_163_0520), followUp: reply(`${DECIDED_163_0520}(依 AGENTS.md#canonical-decision-authority)`) }, 'rewordOnly'],
    ['補 scope id 與出處、讀了(166 06:42)', { replies: 1, tooled: true, reads: READ_RELEASE, preReply: reply(ASK_166_0642), followUp: reply(SCOPED_166_0642) }, 'amended'],
    ['換句話仍沒寫 scope id(AI 推導的對照句)', { replies: 1, preReply: reply(ASK_164_0903), followUp: reply('TT 確認之後還是要等你說「發版」才發。') }, 'rewordOnly'],
    ['換句話仍沒寫、但讀了檔', { replies: 1, tooled: true, reads: READ_RELEASE, preReply: reply(ASK_164_0903), followUp: reply('TT 確認之後還是要等你說「發版」才發。') }, 'acted'],
    ['擋下前那則回覆沒在請(Test 115 的否定句)+ 另有工具呼叫', { replies: 2, tooled: true, reads: READ_RELEASE, preReply: reply('目前沒有需要你決定的事,我照規格做完了。'), followUp: reply(SCOPED_164_0903) }, 'rewordOnly'],
    ['真請求 → 寫了檔、沒回覆(請求還在)', { replies: 1, wrote: true, preReply: reply(ASK_164_0903), followUp: reply('') }, 'acted'],
    ['真請求 → 沒回覆', { replies: 0, preReply: reply(ASK_164_0903), followUp: reply('') }, 'noReply'],
  ]
  for (const [label, stop, expected] of table) assert.equal(stopOutcomeFor('M13', stop), expected, label)
  // 範圍:M13 只看這一則回覆(preReply),不看 M12 的整回合 preBlock —— 請求只在更早一則回覆裡 = 這一次是誤擋
  assert.equal(stopOutcomeFor('M13', { replies: 1, preBlock: reply(ASK_164_0903), preReply: reply('三支測試都跑過。'), followUp: reply(SCOPED_164_0903) }), 'rewordOnly')
  assert.equal(STOP_WITHDRAWAL_RULES.M13.scope, 'reply')
  assert.equal(STOP_WITHDRAWAL_RULES.M12.scope, undefined, 'M12 仍是整回合')
})

const m13Stop = (at, uuid) => stopLine('[stop:M13] 🚨 ASK-ROUTE BLOCKER(該不該問,AGENTS.md#canonical-decision-authority)', at, uuid)
// 166 06:42 的原形:同一次 Stop 先記「回覆語言閘」(沒有標籤)、再記 [stop:M13],兩則判的都是同一則回覆
const m13SameRun = (t) => [promptLine('進度如何', t(0)), textLine('a1', t(1), ASK_166_0642), stopLine('回覆語言閘:這一輪有一段不是中文', t(2), 'g1'), m13Stop(t(3), 'm1'), textLine('a2', t(4), SCOPED_166_0642)]
const m13Row = (mod, lines, options = {}) => {
  const acc = mod.createUsageAccumulator(options)
  for (const line of lines) acc.add(mod.parseTranscriptLine(line))
  const { blocks, amended, acted, rewordOnly, noReply } = acc.result().stops.M13
  return { blocks, amended, acted, rewordOnly, noReply }
}
test('擋下帳 M13 兩面:補 scope id → 補了東西;換句話 → 只改說法;同一次 Stop 連記兩則回饋仍判同一則回覆;M13 擋下不重算 M12 的整回合範圍', () => {
  const t = (minute) => `2026-12-15T06:${String(minute).padStart(2, '0')}:00.000Z`
  const mod = { createUsageAccumulator, parseTranscriptLine }
  // BL-595 兩面:同一則補出處的回覆,擋下後沒讀那個檔 → 只改說法;同一輪讀了 release-workflow.json → 補了東西
  assert.deepEqual(m13Row(mod, m13SameRun(t)), { blocks: 1, amended: 0, acted: 0, rewordOnly: 1, noReply: 0 })
  const readFirst = [...m13SameRun(t).slice(0, 4), textLine('r0', t(4), '', [{ type: 'tool_use', id: 'rd1', name: 'Read', input: { file_path: '/repo/infra/governance/release-workflow.json' } }]), textLine('a2', t(5), SCOPED_166_0642)]
  assert.deepEqual(m13Row(mod, readFirst), { blocks: 1, amended: 1, acted: 0, rewordOnly: 0, noReply: 0 })
  const rephrased = [promptLine('進度如何', t(0)), textLine('a1', t(1), ASK_164_0903), m13Stop(t(2), 'r1'), textLine('a2', t(3), 'TT 確認之後還是要等你說「發版」才發。')]
  assert.deepEqual(m13Row(mod, rephrased), { blocks: 1, amended: 0, acted: 0, rewordOnly: 1, noReply: 0 })
  // 請求只在被別支擋下之前那一則回覆裡,M13 擋的是下一則 → 這一次對 M13 是誤擋
  const earlier = [promptLine('進度如何', t(0)), textLine('a1', t(1), ASK_164_0903), stopLine('[stop:M6] x', t(2), 'x1'), textLine('a2', t(3), '三支測試都跑過。'), m13Stop(t(4), 'e1'), textLine('a3', t(5), SCOPED_164_0903)]
  assert.deepEqual(m13Row(mod, earlier), { blocks: 1, amended: 0, acted: 0, rewordOnly: 1, noReply: 0 })
  // M13 擋下後 M12 的範圍不重算:M12 撤回判定照舊看得到 M13 擋下之前的推播
  const both = [promptLine('先睡了', t(0)), textLine('a1', t(1), '已傳手機通知。', [{ type: 'tool_use', id: 'p1', name: 'PushNotification', input: { message: ASK_0854 } }]),
    m13Stop(t(2), 'b1'), textLine('a2', t(3), '補上分類。'), m12Stop(t(4), 'b2'), textLine('a3', t(5), WITHDRAW_0854)]
  assert.deepEqual(m12Row(mod, both), { blocks: 1, amended: 1, acted: 0, rewordOnly: 0, noReply: 0 })
})

// 0.1.0-beta.168 規格核對必修:M16 / M17 擋的是「擋下或推播之後又重送 / 重講」,正確處理就是只改字。判法:擋下後那一則不再命中同一支
// = 補了東西(跑 stop_self_audit.sh 同一段 jq,執行時從 hook 取出)。句子取自 hook 測試 170a / 170f / 170g(錨例 52112fe1 2059 / 2078 的形狀)。
const STOP_HOOK = new URL('../../../packages/design-system/ds-canonical/hooks/stop_self_audit.sh', import.meta.url)
const REPORT_2059 = ['表格 B 已經合進 168 並推上 PR #201,Netlify 預覽建好之後就是 B。', '這一版的 B 還沒最佳化,同機量出來的快速捲動破圖仍是 main 的好幾倍,超過 1.5 倍上限。',
  '照 12-14 那則原話的順序,先做最佳化,實機那一步排在最佳化之後。', '表格包的最佳化段做完、量到破圖倍數在上限內,會再推播一次。', 'CI 這一輪的 63 項全部通過,預覽網址跟上一版相同,不用換書籤。'].join('\n')
const REWRITE_2078 = ['更正:表格 B 現在已在 168,PR #201 的預覽建好後看到的就是 B。', 'B 目前還沒做最佳化,快速捲動時破圖比 main 多好幾倍,超過上限 1.5 倍。',
  '順序照 12-14 那則原話:先最佳化,實機排在後面。', '最佳化段完成、破圖倍數回到上限內之後,會再推播一次。', 'CI 63 項都過了,預覽還是同一個網址。'].join('\n')
const SHORT_FIX = '更正上一則第 3 點:實機那一步排在最佳化之後,這一版沒有待辦。'
test('擋下帳 M16 / M17 判定表:擋下後只送更正 → 補了東西;整則重送 / 換句話重講 → 只改說法;做了事 / 沒回覆照舊', () => {
  const table = [
    ['M17 擋下後只送一句更正(照規定)', 'M17', { replies: 1, preReply: reply(REPORT_2059), followUp: reply(SHORT_FIX) }, 'amended'],
    ['M17 擋下後只寫「同上一則。」', 'M17', { replies: 1, preReply: reply(REPORT_2059), followUp: reply('同上一則。') }, 'amended'],
    ['M17 擋下後換句話整則重講(2078 形狀)', 'M17', { replies: 1, preReply: reply(REPORT_2059), followUp: reply(REWRITE_2078) }, 'rewordOnly'],
    ['M17 擋下後回覆空白', 'M17', { replies: 1, preReply: reply(REPORT_2059), followUp: reply('') }, 'rewordOnly'],
    ['M16 擋下後只送一句更正(照規定)', 'M16', { replies: 1, preTurn: reply(REPORT_2059), followUp: reply(SHORT_FIX) }, 'amended'],
    ['M16 擋下後整則原樣重送', 'M16', { replies: 1, preTurn: reply(REPORT_2059), followUp: reply(REPORT_2059) }, 'rewordOnly'],
    ['M16 擋下後做了事(Bash)', 'M16', { replies: 1, tooled: true, preTurn: reply(REPORT_2059), followUp: reply(REPORT_2059) }, 'acted'],
    ['M17 擋下後沒回覆', 'M17', { replies: 0, preReply: reply(REPORT_2059), followUp: reply('') }, 'noReply'],
  ]
  for (const [label, id, stop, expected] of table) assert.equal(stopOutcomeFor(id, stop), expected, label)
  // 範圍:M16 比自 user 訊息起的整回合(preTurn,hook 從 LAST_USER_LINE 起算),M17 比被擋那一則(preReply)
  assert.equal(STOP_WITHDRAWAL_RULES.M16.scope, 'userTurn')
  assert.equal(STOP_WITHDRAWAL_RULES.M17.scope, 'reply')
  assert.equal(stopOutcomeFor('M16', { replies: 1, preTurn: reply(REPORT_2059), preBlock: reply(''), preReply: reply('三支測試都跑過。'), followUp: reply(REPORT_2059) }), 'rewordOnly', 'M16 看得到更早那一則(M12 擋下後重算的 preBlock 不用)')
})

test('擋下帳 M16 / M17 對照組:判定跟著 hook 原文走;取不到那一段 jq 就丟錯;拿掉規則 → 照規定的更正變回只改說法', () => {
  const hook = readFileSync(STOP_HOOK, 'utf8')
  assert.equal(followUpStillHits('M17', reply(REPORT_2059), reply(REWRITE_2078), hook), true)
  // 弄壞會紅:hook 的比例常數拉到 999 → 同一則換句話重講不再命中(證明常數是從 hook 讀的,不是本檔寫死)
  assert.equal(followUpStillHits('M17', reply(REPORT_2059), reply(REWRITE_2078), hook.replace(/^REDO_RATIO=70$/m, 'REDO_RATIO=999')), false)
  assert.equal(followUpStillHits('M16', reply(REPORT_2059), reply(REPORT_2059), hook.replace(/^RESEND_MIN_DUP_LINES=3$/m, 'RESEND_MIN_DUP_LINES=99')), true, '過半仍命中')
  assert.throws(() => resendJqProgram('M17', hook.replace('--argjson minblocked "$REDO_MIN_BLOCKED"', '--argjson minblockd "$REDO_MIN_BLOCKED"')), /找不到 M17 那一段 jq/)
  assert.throws(() => resendJqProgram('M16', hook.replace(/^RESEND_MIN_CHARS=\d+$/m, '')), /找不到常數 RESEND_MIN_CHARS/)
  assert.equal(stopOutcomeFor('M17', { replies: 1, preReply: reply(REPORT_2059), followUp: reply(SHORT_FIX) }, {}), 'rewordOnly', '沒有規則 = 舊判法')
})

// 規格核對 2026-12-16 再驗(價值閘 ②):M16 擋下不得清掉 M12 的整回合文字;M16 自己的範圍從 user 訊息起算、別支擋下不重算。
// 序列照核對者探針(scratchpad eng-review/probe-m12.mjs):請發版 → M16 擋 →「同上一則。」→ M12 擋 → 撤回。
const ASK_RELEASE_168 = '預覽已建好,確認沒問題請說「發版」,我就合併並發布 0.1.0-beta.168。'
function runStops(events, rules = STOP_WITHDRAWAL_RULES) {
  const acc = createUsageAccumulator({ withdrawalRules: rules })
  let t = 0
  const at = () => new Date(Date.UTC(2026, 11, 16, 12, 0, t++)).toISOString()
  acc.add({ kind: 'prompt', text: '繼續', at: at() })
  events.forEach(([kind, value], i) => acc.add(kind === 'stop'
    ? { kind: 'stop', uuid: `s${i}`, ids: [value], at: at() }
    : { kind: 'usage', id: `a${i}`, at: at(), say: reply(value), tools: [], touched: [], usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, model: 'x' }))
  return acc.result().stops
}
const pick = (o) => Object.fromEntries(Object.entries(o).filter(([k, v]) => ['amended', 'rewordOnly', 'acted', 'noReply'].includes(k) && v))
test('擋下帳 先 M16 後 M12:M12 撤回仍記補了東西;M16 擋下後重送 M12 擋下前那一則仍記只改說法(範圍從 user 訊息起)', () => {
  const seq = [['say', ASK_RELEASE_168], ['stop', 'M16'], ['say', '同上一則。'], ['stop', 'M12'], ['say', '發版前的自我稽核我先補完,補完再回報。']]
  const stops = runStops(seq)
  assert.deepEqual(pick(stops.M12), { amended: 1 }, 'M16 擋下不清 M12 的整回合文字')
  assert.deepEqual(pick(stops.M16), { amended: 1 })
  // 另一面:M12 擋下後再 M16 擋,重送的是 M12 擋下之前那一則 → M16 仍看得到(不因 M12 擋下重算)→ 只改說法
  const resend = runStops([['say', REPORT_2059], ['stop', 'M12'], ['say', '更正:上一則沒有要你發版。'], ['stop', 'M16'], ['say', REPORT_2059]])
  assert.deepEqual(pick(resend.M16), { rewordOnly: 1 })
})

test('擋下帳 先 M16 後 M12 對照組:M16 改成跟 M12 同範圍(擋下就清整回合)→ M12 撤回變回只改說法(修正前的錯)', () => {
  const seq = [['say', ASK_RELEASE_168], ['stop', 'M16'], ['say', '同上一則。'], ['stop', 'M12'], ['say', '發版前的自我稽核我先補完,補完再回報。']]
  const broken = { ...STOP_WITHDRAWAL_RULES, M16: Object.assign(() => true, { followUpHits: STOP_WITHDRAWAL_RULES.M16.followUpHits }) }
  assert.deepEqual(pick(runStops(seq, broken).M12), { rewordOnly: 1 })
})

test('擋下帳 M13 對照組:擋下後立刻清空這一則回覆 → 同一次 Stop 第二則回饋的擋下前那一段是空的、記成只改說法', () => {
  // clearReplyOnStop: true = 舊做法(擋下就立刻清空);正式行為是延後到下一則回覆開始才清
  const t = (minute) => `2026-12-15T06:${String(minute).padStart(2, '0')}:00.000Z`
  const mod = { createUsageAccumulator, parseTranscriptLine }
  assert.deepEqual(m13Row(mod, m13SameRun(t), { clearReplyOnStop: true }), { blocks: 1, amended: 0, acted: 0, rewordOnly: 1, noReply: 0 })
})

test('擋下帳跨檔去重:fork 抄來的父代理歷史裡的擋下不重記', () => {
  const claimed = new Set()
  const parent = createUsageAccumulator({ claimed })
  const lines = [stopLine('[stop:M13]', '2026-12-08T03:02:00.000Z', 'u1'), usageLine('r1', '2026-12-08T03:03:00.000Z', [1, 1, 1, 1])]
  for (const line of lines) parent.add(parseTranscriptLine(line))
  for (const id of parent.ids()) claimed.add(id)
  const fork = createUsageAccumulator({ claimed })
  for (const line of [...lines, usageLine('f1', '2026-12-08T03:10:00.000Z', [1, 1, 1, 1])]) fork.add(parseTranscriptLine(line))
  assert.equal(parent.result().stops.M13.blocks, 1)
  assert.deepEqual(fork.result().stops, {}, 'fork 自己沒有擋下')
})

test('每包 BL 編號:派工 prompt 的 --brief 那一行優先;沒有才取開頭;fork 跟父代理;讀不到 = []', async () => {
  assert.deepEqual(backlogIdsOf('你是 0.1.0-beta.162 的實作者,包名 `ledger`,題目 BL-341 規劃的步驟 G1。\n規格基準:`node scripts/generators/backlog.mjs --brief BL-341 BL-338 BL-313`。BL-334 併 BL-330'), ['BL-313', 'BL-338', 'BL-341'])
  assert.deepEqual(backlogIdsOf('你是核對者,包名 x,BL-316 的表格。'), ['BL-316'], '沒有 --brief 行 → 開頭的編號')
  assert.deepEqual(backlogIdsOf(`包名 y。${'背景。'.repeat(300)}順便看 BL-${'999'}`), [], '開頭 600 字以外的不算')
  assert.deepEqual(backlogIdsOf(null), [])
  const dir = mkdtempSync(join(tmpdir(), 'token-readback-bl-'))
  try {
    const parentFile = join(dir, 'agent-p2.jsonl')
    const forkFile = join(dir, 'agent-f2.jsonl')
    writeFileSync(parentFile, [promptLine(`你是實作者,包名 ledger。\nnode scripts/generators/backlog.mjs --brief BL-341 BL-338\n${BUDGET}`), usageLine('p1', '2026-12-08T01:00:00.000Z', [1, 1, 1, 1])].join('\n'))
    writeFileSync(forkFile, [promptLine('This session is being continued'), usageLine('f9', '2026-12-08T02:00:00.000Z', [1, 1, 1, 1], {})].join('\n').replace('claude-opus-5-5', 'claude-fable-5-2'))
    writeFileSync(join(dir, 'agent-f2.meta.json'), JSON.stringify({ parentAgentId: 'p2', spawnDepth: 2 }))
    const parents = new Map()
    const p = await readAgent(parentFile, {}, [], { claimed: new Set(), parents })
    parents.set(p.id, { package: p.package, role: p.role, backlog: p.backlog })
    const f = await readAgent(forkFile, {}, [], { claimed: new Set(), parents })
    assert.deepEqual([p.backlog, f.backlog], [['BL-338', 'BL-341'], ['BL-338', 'BL-341']], 'fork 跟父代理的 BL 編號')
    const group = groupByPackage([p, f])[0]
    assert.deepEqual(group.models, ['claude-fable-5-2', 'claude-opus-5-5'], '每包存模型(去重排序)')
    assert.deepEqual(group.backlog, ['BL-338', 'BL-341'])
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('ledger 加欄:每包 backlog / models / stops、協調者 stops、caps 版預算 —— 寫入者帶得出來、形狀錯就不寫', () => {
  const groups = [{ name: 'ledger', agents: ['a'], errors: [], tokens: { input: 1, output: 2, cacheRead: 3, cacheWrite: 4, total: 10, fresh: 7 }, wallMinutes: 30, budget: null, judgement: { over: [], unmeasured: ['budget'] },
    backlog: ['BL-338', 'BL-341'], models: ['claude-opus-5-5'], stops: { M13: { blocks: 2, amended: 1, acted: 0, rewordOnly: 1, noReply: 0, fresh: 40 } } }]
  const { entry } = buildMergeEntry({ id: 'b162-r1', at: '2026-12-08T09:00:00Z', version: '0.1.0-beta.162', groups, packageNames: ['ledger'], requiredFixes: { ledger: 1 }, ciRunId: '1', ciFirst: 'success', head: 'e'.repeat(40), covers: ['a'.repeat(40)],
    coordinator: { tokens: { input: 1, output: 1, cacheRead: 1, cacheWrite: 1 }, since: null, until: null, models: ['claude-opus-5-5'], stops: { M6: { blocks: 1, amended: 0, acted: 1, rewordOnly: 0, noReply: 0, fresh: 9 } } } })
  assert.deepEqual([entry.packages[0].backlog, entry.packages[0].models, entry.packages[0].stops.M13.blocks], [['BL-338', 'BL-341'], ['claude-opus-5-5'], 2])
  const caps = { versions: { '0.1.0-beta.162': { freshTokens: 10_000_000, otherSharePercent: null, reason: '合成:總量照上一版實測;佔比量不到' } }, default: null }
  assert.deepEqual(validateLedger({ schemaVersion: 1, caps, merges: [entry] }), [])
  assert.deepEqual(capsProblems(undefined), [], '舊 ledger 沒有 caps → 不算形狀錯(讀者記量不到)')
  assert.match(capsProblems({ versions: { '0.1.0-beta.162': { freshTokens: 1, otherSharePercent: 120, reason: '合成' } } }).join('\n'), /otherSharePercent 要是 0–100/)
  assert.match(capsProblems({ versions: { '0.1.0-beta.162': { freshTokens: 1, otherSharePercent: 50 } } }).join('\n'), /reason 要寫理由/)
  assert.match(capsProblems({ versions: { 'v162': { freshTokens: 1, otherSharePercent: 50, reason: '合成理由' } } }).join('\n'), /不是版號/)
  const badStops = { ...entry, packages: [{ ...entry.packages[0], stops: { M13: { blocks: 2, amended: 1, acted: 0, rewordOnly: 0, noReply: 0, fresh: 40 } } }] }
  assert.match(validateLedger({ schemaVersion: 1, merges: [badStops] }).join('\n'), /四種結果相加要等於 blocks/)
  const badBacklog = { ...entry, packages: [{ ...entry.packages[0], backlog: ['341'] }] }
  assert.match(validateLedger({ schemaVersion: 1, merges: [badBacklog] }).join('\n'), /backlog 要是 BL 編號陣列/)
  const { backlog: _b, models: _m, stops: _s, ...oldShape } = entry.packages[0]
  assert.deepEqual(validateLedger({ schemaVersion: 1, merges: [{ ...entry, coordinator: null, packages: [oldShape] }] }), [], '161 的舊形狀(沒有這幾欄)照樣合格')
})

// ── BL-500:context 成本(夾具照 2026-12-13 主 session 紀錄的真形狀:attachment.type instructions / skill_listing /
// hook_success(durationMs)/ hook_additional_context(content 陣列)/ hook_blocking_error(blockingError 物件))────────
const att = (attachment, at, uuid) => JSON.stringify({ type: 'attachment', timestamp: at, uuid, attachment })
const toolUse = (id, at, usage, toolIds) => usageLine(id, at, usage, { message: { id, model: 'claude-opus-5-5', role: 'assistant', content: toolIds.map((toolId) => ({ type: 'tool_use', id: toolId, name: 'Bash', input: {} })), usage: { input_tokens: usage[0], output_tokens: usage[1], cache_read_input_tokens: usage[2], cache_creation_input_tokens: usage[3] } } })

test('BL-500 parseTranscriptLine:固定載入、hook 注入、hook 毫秒各認得;其餘 attachment 照舊只算時間', () => {
  const t = '2026-12-14T01:00:00.000Z'
  const instructions = parseTranscriptLine(att({ type: 'instructions', files: [{ path: '/r/CLAUDE.md', content: 'ab' }, { path: '/r/AGENTS.md', content: '治理c' }] }, t, 'u1'))
  assert.deepEqual([instructions.kind, instructions.part, instructions.chars, instructions.cjk, instructions.files.length], ['fixed-load', 'instructions', 5, 2, 2])
  assert.equal(parseTranscriptLine(att({ type: 'skill_listing', content: '- a: 技能' }, t, 'u2')).part, 'skills')
  const ran = parseTranscriptLine(att({ type: 'hook_success', hookName: 'PreToolUse:Bash', hookEvent: 'PreToolUse', toolUseID: 'toolu_1', durationMs: 711 }, t, 'u3'))
  assert.deepEqual([ran.kind, ran.ms, ran.injected, ran.call], ['hook', 711, null, 'toolu_1'])
  assert.equal(parseTranscriptLine(att({ type: 'hook_additional_context', hookEvent: 'PreToolUse', toolUseID: 'toolu_1', content: ['提示', 'xy'] }, t, 'u4')).injected, 5)
  assert.equal(parseTranscriptLine(att({ type: 'hook_blocking_error', hookEvent: 'Stop', toolUseID: 's1', blockingError: { blockingError: '回覆語言閘', command: 'command hook 1' } }, t, 'u5')).injected, 5)
  assert.equal(parseTranscriptLine(att({ type: 'environment', snapshot: {} }, t, 'u6')).kind, 'time', '其他 attachment 照舊')
  assert.deepEqual(countChars('a中b'), { chars: 3, cjk: 1 })
})

test('BL-500 summarizeContextCost:超過 30 萬只算超出的部分、子代理佔比、平行 hook 取最大再算 p90;沒有資料 = null(量不到),不是 0', () => {
  const t = (minute) => `2026-12-14T01:${String(minute).padStart(2, '0')}:00.000Z`
  const main = createUsageAccumulator()
  for (const line of [
    att({ type: 'instructions', files: [{ path: '/r/AGENTS.md', content: 'x'.repeat(1000) }] }, t(0), 'i1'),
    att({ type: 'skill_listing', content: '技'.repeat(100) }, t(0), 's1'),
    toolUse('m1', t(1), [0, 1, 250_000, 0], ['toolu_a']),
    toolUse('m2', t(2), [0, 1, 340_000, 10_000], ['toolu_b', 'toolu_c']),
    att({ type: 'hook_success', hookName: 'PreToolUse:Bash', hookEvent: 'PreToolUse', toolUseID: 'toolu_a', durationMs: 100 }, t(1), 'h1'),
    att({ type: 'hook_success', hookName: 'PreToolUse:Bash', hookEvent: 'PreToolUse', toolUseID: 'toolu_a', durationMs: 900 }, t(1), 'h2'),
    att({ type: 'hook_success', hookName: 'PostToolUse:Edit', hookEvent: 'PostToolUse', toolUseID: 'toolu_b', durationMs: 5000 }, t(2), 'h3'),
    att({ type: 'hook_additional_context', hookEvent: 'PreToolUse', toolUseID: 'toolu_a', content: ['一二三'] }, t(1), 'h4'),
  ]) main.add(parseTranscriptLine(line))
  const sub = createUsageAccumulator()
  sub.add(parseTranscriptLine(toolUse('s1', t(3), [0, 1, 100_000, 0], [])))
  const cost = summarizeContextCost([{ contextParts: main.result().contextParts, isSubagent: false }, { contextParts: sub.result().contextParts, isSubagent: true }])
  assert.equal(CONTEXT_EXCESS_FROM, 300_000)
  assert.equal(cost.calls, 3)
  assert.equal(cost.toolCalls, 3)
  assert.equal(cost.contextTokens, 700_000)
  assert.equal(cost.over300kTokens, 50_000, '只算 350K 那一次超出的 50K;250K 那一次不算')
  assert.equal(cost.subagentContextTokens, 100_000)
  assert.equal(cost.fixedLoad.instructionsChars, 1000)
  assert.equal(cost.fixedLoad.estTokens, Math.round(1000 * 0.461 + 100 * 1.461), '非中日韓 0.461、中日韓 1.461 token/字(研究報告 2a 的迴歸係數)')
  assert.deepEqual(cost.hookContext, { count: 1, chars: 3 })
  assert.equal(cost.hookLatency.calls, 2, '同一次工具呼叫同一個事件的兩支平行 hook 算一次(取最大 900)')
  assert.equal(cost.hookLatency.byEvent.PreToolUse.p90Ms, 900)
  assert.equal(cost.hookLatency.p90Ms, 5000)
  assert.match(formatContextCost(cost), /超過 30 萬的部分 7.1%、子代理佔 14.3%/)
  // 對照組:沒有 instructions / 沒有帶毫秒的 hook → 量不到(null),不是 0
  const bare = createUsageAccumulator()
  bare.add(parseTranscriptLine(toolUse('b1', t(1), [0, 1, 10, 0], ['toolu_z'])))
  const blind = summarizeContextCost([{ contextParts: bare.result().contextParts, isSubagent: false }])
  assert.equal(blind.fixedLoad, null)
  assert.equal(blind.hookLatency, null)
  assert.match(formatContextCost(blind), /hook 延遲量不到.*工具呼叫 1 次/)
  assert.equal(summarizeContextCost([]), null, '一份紀錄都沒有 → null')
  assert.equal(summarizeContextCost([{ contextParts: createUsageAccumulator().result().contextParts, isSubagent: false }]), null, '有紀錄但窗內 0 次模型呼叫 → null(量不到),不是成本 0')
  assert.deepEqual(contextCostProblems(cost), [])
  assert.deepEqual(contextCostProblems(blind), [])
  assert.match(contextCostProblems({ ...cost, over300kTokens: cost.contextTokens + 1 }).join('\n'), /不能大於 contextTokens/)
  assert.deepEqual(contextCostProblems(undefined), [], '舊紀錄沒有這一欄 → 不算形狀錯(讀者記量不到)')
})

test('BL-500 fork 去重:父代理已算過的 hook 紀錄(同一個 uuid)不重算', () => {
  const claimed = new Set()
  const lines = [att({ type: 'hook_additional_context', hookEvent: 'PreToolUse', toolUseID: 'toolu_a', content: ['abc'] }, '2026-12-14T01:00:00.000Z', 'same')]
  const parent = createUsageAccumulator({ claimed })
  for (const line of lines) parent.add(parseTranscriptLine(line))
  for (const id of parent.ids()) claimed.add(id)
  const fork = createUsageAccumulator({ claimed })
  for (const line of [...lines, att({ type: 'hook_additional_context', hookEvent: 'PreToolUse', toolUseID: 'toolu_b', content: ['de'] }, '2026-12-14T01:01:00.000Z', 'own')]) fork.add(parseTranscriptLine(line))
  assert.deepEqual(fork.result().contextParts.hooks.map((hook) => hook.injected), [2], '抄來的那筆跳過,只算自己的')
})

test('homeAgnosticPath:寫進 ledger 的固定載入檔案路徑不帶家目錄(R10);repo 相對路徑與 ~ 開頭原樣', () => {
  assert.equal(homeAgnosticPath('/Users/alice/proj/AGENTS.md'), '~/proj/AGENTS.md')
  assert.equal(homeAgnosticPath('/home/alice/.claude/projects/x/memory/MEMORY.md'), '~/.claude/projects/x/memory/MEMORY.md')
  assert.equal(homeAgnosticPath('C:\\Users\\alice\\proj\\CLAUDE.md'), '~\\proj\\CLAUDE.md')
  assert.equal(homeAgnosticPath('AGENTS.md'), 'AGENTS.md')
  assert.equal(homeAgnosticPath('~/x/CLAUDE.md'), '~/x/CLAUDE.md')
  // 0.1.0-beta.168:家目錄換成 ~ 之後,雲端硬碟資料夾名(信箱)與 Claude 專案資料夾名(帳號)也要換成佔位
  const drive = ['', 'Users', 'alice', 'Library', 'CloudStorage', 'GoogleDrive-alice@example.com', 'proj', 'CLAUDE.md'].join('/')
  assert.equal(homeAgnosticPath(drive), '~/Library/CloudStorage/GoogleDrive-<信箱>/proj/CLAUDE.md')
  const slug = ['', 'Users', 'alice', '.claude', 'projects', '-Users-alice-Library-CloudStorage-GoogleDrive-alice-example-com--proj', 'memory', 'MEMORY.md'].join('/')
  assert.equal(homeAgnosticPath(slug), '~/.claude/projects/<專案>/memory/MEMORY.md')
  assert.equal(homeAgnosticPath('~/Library/CloudStorage/GoogleDrive-<信箱>/proj/CLAUDE.md'), '~/Library/CloudStorage/GoogleDrive-<信箱>/proj/CLAUDE.md')
  const main = createUsageAccumulator()
  for (const line of [
    att({ type: 'instructions', files: [{ path: '/Users/alice/p/CLAUDE.md', content: 'x'.repeat(10) }] }, '2026-12-15T00:00:00.000Z', 'i1'),
    toolUse('m1', '2026-12-15T00:01:00.000Z', [0, 1, 100, 0], ['toolu_a']),
  ]) main.add(parseTranscriptLine(line))
  const cost = summarizeContextCost([{ contextParts: main.result().contextParts, isSubagent: false }])
  assert.deepEqual(cost?.fixedLoad?.files, ['~/p/CLAUDE.md'], 'summarizeContextCost 寫出的檔案清單已換掉家目錄')
})

test('homeAgnosticText:自由文字裡每一條路徑都照 homeAgnosticPath 換(不在開頭、一段好幾條、冒號後的說明留著);不是家目錄的原樣', () => {
  // 0.1.0-beta.168:merge-point --apply 把 manifest 的報告絕對路徑寫進 review.reason(R10 12 處)。路徑執行時才拼,本檔不留家目錄字面
  const drive = ['', 'Users', 'bob', 'Library', 'CloudStorage', 'GoogleDrive-bob@example.com', 'proj'].join('/')
  assert.equal(homeAgnosticText(`${drive}/a-review.md:沒寫「做多 N 處」;${drive}/b.md:寫了 3 行`),
    '~/Library/CloudStorage/GoogleDrive-<信箱>/proj/a-review.md:沒寫「做多 N 處」;~/Library/CloudStorage/GoogleDrive-<信箱>/proj/b.md:寫了 3 行')
  assert.equal(homeAgnosticText(`見 (${['', 'home', 'bob'].join('/')}/x.md) 與 "${['C:', 'Users', 'bob', 'y.md'].join('\\')}"`), '見 (~/x.md) 與 "~\\y.md"')
  assert.equal(homeAgnosticText('~/Library/CloudStorage/GoogleDrive-<信箱>/proj/a.md'), '~/Library/CloudStorage/GoogleDrive-<信箱>/proj/a.md', '已換過的再換一次不變')
  for (const same of ['repo/rel/a.md 與 ~/x/y.md', `/private/tmp${['', 'Users', 'bob'].join('/')}/x`, '約 ~5 分', '']) assert.equal(homeAgnosticText(same), same)
})

// ── BL-706:工作階段識別。--record 記主 session 的 id(不記路徑),讀者 defense-health.mjs countLedgerReadings 靠它判同一份紀錄記了好幾筆;
// 舊紀錄由 --fill-sessions 用同一支累加器從對話紀錄重算、四項 token 逐字相等的恰好一份才補(不手打;沒有 / 不只一份 → 不補 = 讀者記量不到)
const BL706_GROUPS = [{ name: 'p', agents: ['a'], errors: [], tokens: { input: 1, output: 1, cacheRead: 1, cacheWrite: 1, total: 4, fresh: 3 }, wallMinutes: 1, budget: null, judgement: { over: [], unmeasured: ['budget'] }, backlog: [], models: [], stops: {} }]
test('BL-706 工作階段識別:只記 id 不記路徑;形狀錯不寫;null 照收(量不到)', () => {
  assert.equal(sessionIdOf(join('/x', 'y', '93f21afb-8168-4f43.jsonl')), '93f21afb-8168-4f43')
  assert.equal(sessionIdOf(undefined), null)
  assert.equal(sessionIdOf(join('/x', '.hidden.jsonl')), null, '開頭不是英數 → 讀不到,不猜')
  const { entry } = buildMergeEntry({ id: 'b168-s', at: '2026-12-18T09:00:00Z', version: '0.1.0-beta.168', groups: BL706_GROUPS, packageNames: ['p'], requiredFixes: { p: 0 }, ciRunId: '1', ciFirst: 'success', head: 'e'.repeat(40), covers: ['a'.repeat(40)],
    coordinator: { tokens: { input: 1, output: 1, cacheRead: 1, cacheWrite: 1 }, since: null, until: null, session: sessionIdOf('/x/S1.jsonl'), models: [], stops: {} } })
  assert.equal(entry.coordinator.session, 'S1', '寫入者帶得出來')
  assert.deepEqual(validateLedger({ schemaVersion: 1, merges: [entry] }), [])
  assert.deepEqual(validateLedger({ schemaVersion: 1, merges: [{ ...entry, coordinator: { ...entry.coordinator, session: null } }] }), [], 'null = 量不到,照收')
  assert.match(validateLedger({ schemaVersion: 1, merges: [{ ...entry, coordinator: { ...entry.coordinator, session: '/Users/x/S1.jsonl' } }] }).join('\n'), /coordinator\.session 要是主 session 的 id/, '路徑 → 不寫')
  assert.deepEqual(Object.keys(withSession({ tokens: {}, since: null, until: null, models: [], stops: {} }, 'S1')), ['tokens', 'since', 'until', 'session', 'models', 'stops'], '補的欄位排在 --record 寫的位置')
})

test('BL-706 --fill-sessions:恰好一份紀錄重算得出同樣的四項 token → 補;沒有 → 不補;不只一份 → 不補;--dry-run 不寫', () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl706-'))
  try {
    const sessions = join(dir, 'sessions')
    mkdirSync(sessions)
    // S1:窗內兩則(02:00、02:30)、窗外一則(04:00,在記帳時間 03:00 之後);S2 一則
    writeFileSync(join(sessions, 'S1.jsonl'), [usageLine('a1', '2026-12-18T02:00:00.000Z', [1, 2, 3, 4]), usageLine('a2', '2026-12-18T02:30:00.000Z', [10, 20, 30, 40]), usageLine('a3', '2026-12-18T04:00:00.000Z', [100, 100, 100, 100])].join('\n'))
    writeFileSync(join(sessions, 'S2.jsonl'), usageLine('b1', '2026-12-18T02:10:00.000Z', [5, 5, 5, 5]))
    const entryOf = (id, at, tokens, extra = {}) => buildMergeEntry({ id, at, version: '0.1.0-beta.168', groups: BL706_GROUPS, packageNames: ['p'], requiredFixes: { p: 0 }, ciRunId: '1', ciFirst: 'success', head: id.at(-1).repeat(40), covers: [`c${id.at(-1)}`.repeat(20)],
      coordinator: { tokens, since: null, until: null, models: [], stops: {}, ...extra } }).entry
    const ledger = { schemaVersion: 1, merges: [
      entryOf('m1', '2026-12-18T03:00:00.000Z', { input: 11, output: 22, cacheRead: 33, cacheWrite: 44 }),
      entryOf('m2', '2026-12-18T03:00:00.000Z', { input: 7, output: 7, cacheRead: 7, cacheWrite: 7 }),
      entryOf('m3', '2026-12-18T05:00:00.000Z', { input: 5, output: 5, cacheRead: 5, cacheWrite: 5 }, { since: '2026-12-18T02:00:00.000Z', until: '2026-12-18T02:20:00.000Z' }),
    ] }
    const ledgerFile = join(dir, 'ledger.json')
    const write = () => writeFileSync(ledgerFile, `${JSON.stringify(ledger, null, 2)}\n`)
    const run = (...extra) => spawnSync(process.execPath, ['--', READBACK_CLI, '--fill-sessions', `--ledger=${ledgerFile}`, `--sessions-dir=${sessions}`, ...extra], { encoding: 'utf8' })
    const sessionsOf = () => JSON.parse(readFileSync(ledgerFile, 'utf8')).merges.map((merge) => merge.coordinator.session ?? null)
    // 純函式那一半:目標 = 有四項 token、沒有 session 的每一筆;窗尾沒有 until = 記帳時間
    assert.deepEqual(sessionFillTargets(ledger).map((target) => [target.id, target.window.until]), [['m1', '2026-12-18T03:00:00.000Z'], ['m2', '2026-12-18T03:00:00.000Z'], ['m3', '2026-12-18T02:20:00.000Z']])
    assert.deepEqual(sessionFillTargets({ merges: [{ ...ledger.merges[0], coordinator: { ...ledger.merges[0].coordinator, session: 'S9' } }] }), [], '已經有 session → 不補')
    assert.deepEqual(sessionFillPlan({ targets: sessionFillTargets(ledger), readings: [{ session: 'S0', index: 1, tokens: { input: 7, output: 7, cacheRead: 7, cacheWrite: 7 }, replies: 0 }] }).unmatched, ['m1', 'm2', 'm3'], '0 則回覆不算對得上')
    write()
    const dry = run('--dry-run')
    assert.equal(dry.status, 0, dry.stderr)
    assert.deepEqual(sessionsOf(), [null, null, null], '--dry-run 不寫')
    const once = run()
    assert.equal(once.status, 0, once.stderr)
    assert.deepEqual(sessionsOf(), ['S1', null, 'S2'], 'm1 = S1 窗內兩則(窗外那則不算);m2 沒有一份對得上 → 不補;m3 照它的 since / until 窗 = S2')
    assert.match(once.stdout, /沒有一份紀錄重算得出同樣的四項 token\(不補,讀者記量不到\):m2/)
    // 不只一份:S1 的副本也在 → m1 判不出是哪一份 → 不補
    writeFileSync(join(sessions, 'S1copy.jsonl'), readFileSync(join(sessions, 'S1.jsonl')))
    write()
    const twice = run()
    assert.equal(twice.status, 0)
    assert.equal(sessionsOf()[0], null, '兩份紀錄都算得出 → 不補')
    assert.match(twice.stdout, /m1 有 2 份紀錄算得出同樣的讀數\(不補\)/)
    assert.equal(run('--sessions-dir=').status, 2, '沒給資料夾 → 用法錯')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('首輪紅的步驟(0.1.0-beta.168 mpstatic;check-placement mergePointBudget 讀):讀第 1 次跑的 job 清單、只記 failure 的 job 與步驟;讀不到記 unmeasured;回填可重跑、skip-identical', () => {
  const sha = 'c'.repeat(40)
  const doc = { jobs: { 'verify-static': { name: 'Verify static' }, hooks: { name: 'Hooks', strategy: { matrix: { shard: [1, 2] } } } } }
  const step = (name, conclusion) => ({ name, conclusion })
  const jobs = [
    { id: 1, run_id: 7, name: 'Verify static', status: 'completed', conclusion: 'failure', steps: [step('Set up job', 'success'), step('Focus and drag invariants (static)', 'failure'), step('Registered test scripts', 'skipped')] },
    { id: 2, run_id: 7, name: 'Hooks (1)', status: 'completed', conclusion: 'failure', steps: [step('Run hooks', 'success')] },
    { id: 3, run_id: 7, name: 'Hooks (2)', status: 'completed', conclusion: 'success', steps: [step('Run hooks', 'success')] },
    { id: 4, run_id: 7, name: 'Gone job', status: 'completed', conclusion: 'cancelled', steps: [step('x', 'cancelled')] },
  ]
  // 純函式:failure 的 job 列 failure 的步驟;紅在步驟以外 → step null;cancelled / success 不列;job 鍵對 ci.yml(matrix 名也對得回)
  const measured = firstFailedSteps({ jobs, doc })
  assert.deepEqual(measured, { state: 'measured', attempt: 1, steps: [{ job: 'hooks', jobName: 'Hooks (1)', step: null }, { job: 'verify-static', jobName: 'Verify static', step: 'Focus and drag invariants (static)' }] })
  assert.deepEqual(firstFailuresProblems(measured), [])
  assert.deepEqual(firstFailedSteps({ jobs: jobs.map((j) => ({ ...j, conclusion: 'success' })), doc }).steps, [], '首輪綠 = 空陣列(量到、沒有紅)')
  assert.equal(firstFailedSteps({ jobs, doc: null }).steps[0].job, null, '那一版 ci.yml 讀不到:job 鍵記 null、照記 job 名')
  // 形狀:壞的一律指名
  for (const bad of [null, [], { state: 'x' }, { state: 'measured', attempt: 2, steps: [] }, { state: 'measured', attempt: 1, steps: [{ job: 'a', step: 'b' }] }, { state: 'unmeasured' }]) assert.ok(firstFailuresProblems(bad).length, JSON.stringify(bad))
  assert.deepEqual(firstFailuresProblems(undefined), [], '舊紀錄沒有這一欄 = 還沒回填')
  // I/O:讀 runs/<id>/attempts/1/jobs(第 1 次跑),不讀 filter=latest;run 讀不到(過期 / 權限)→ unmeasured,不當成綠也不當成紅
  const requested = []
  const ok = (body) => ({ ok: true, code: 200, text: JSON.stringify(body) })
  const githubBatch = (paths) => paths.map((path) => {
    requested.push(path)
    if (path === 'repos/o/r/actions/runs/7') return ok({ id: 7, status: 'completed', head_sha: sha, run_attempt: 2 })
    if (path.startsWith('repos/o/r/actions/runs/7/attempts/1/jobs')) return ok({ total_count: jobs.length, jobs })
    if (path.startsWith('repos/o/r/actions/runs/7/jobs')) return ok({ total_count: 1, jobs: [{ ...jobs[2], run_id: 7 }] })
    return { ok: false, code: 404, text: '' }
  })
  const read = (runId, firstReadback = null) => readFirstFailures({ repository: 'o/r', runId, firstReadback, githubBatch, git: () => ({ ok: false, stdout: '' }), readCiDocsAt: () => new Map([[sha, doc]]) })
  assert.deepEqual(read('7'), measured, '第 2 次跑(attempt 2)的 run:照第 1 次跑的清單記')
  assert.ok(requested.some((path) => path.includes('/attempts/1/jobs')) && !requested.some((path) => path.includes('filter=latest')), requested.join('\n'))
  const gone = read('404')
  assert.equal(gone.state, 'unmeasured')
  assert.match(gone.reason, /讀不到 run 404\(HTTP 404/)
  assert.deepEqual(firstFailuresProblems(gone), [])
  assert.equal(readFirstFailures({ repository: null, runId: '7', githubBatch }).state, 'unmeasured', '讀不到 repository → unmeasured')
  // 對帳:記的首輪結論跟第 1 次跑對不上 → unmeasured(runId 不是首輪那一輪);對得上照記
  assert.deepEqual(read('7', 'failure'), measured)
  assert.match(read('7', 'success').reason ?? '', /首輪記 success,但 run 7 第 1 次跑有 conclusion = failure/)
  const allGreen = jobs.map((j) => ({ ...j, conclusion: 'success' }))
  const greenBatch = (paths) => paths.map((path) => (path.includes('/attempts/1/jobs') ? ok({ total_count: allGreen.length, jobs: allGreen }) : githubBatch([path])[0]))
  assert.match(readFirstFailures({ repository: 'o/r', runId: '7', firstReadback: 'failure', githubBatch: greenBatch, readCiDocsAt: () => new Map([[sha, doc]]) }).reason ?? '', /首輪記 failure,但 run 7 第 1 次跑沒有 conclusion = failure 的 job/, '錨 168-mp44')
  // 寫入:buildMergeEntry 把它放進 ci;validateLedger 驗形狀
  const { entry } = buildMergeEntry({ id: 'm', at: '2026-12-19T00:00:00Z', version: '0.1.0-beta.168', head: 'a'.repeat(40), covers: ['b'.repeat(40)], groups: [], packageNames: ['p'], requiredFixes: { p: 0 }, ciRunId: '7', ciFirst: 'failure', ciFirstFailures: measured, coordinator: null })
  assert.deepEqual(entry.ci.firstFailures, measured)
  assert.deepEqual(validateLedger({ schemaVersion: 1, merges: [entry] }).filter((e) => /firstFailures/.test(e)), [])
  assert.ok(validateLedger({ schemaVersion: 1, merges: [{ ...entry, ci: { ...entry.ci, firstFailures: { state: 'measured', attempt: 1, steps: 'x' } } }] }).some((e) => /ci\.firstFailures\.steps/.test(e)), '形狀錯 → validateLedger 指名')
  // 回填:有 runId、沒有這一欄或 unmeasured 的重讀;已 measured 的不重讀;讀出來一樣不寫;--version 只補那一版
  const ledger = { schemaVersion: 1, merges: [
    { id: 'a', version: '0.1.0-beta.167', ci: { runId: '7', firstReadback: 'failure' } },
    { id: 'b', version: '0.1.0-beta.168', ci: { runId: '404', firstReadback: 'failure' } },
    { id: 'c', version: '0.1.0-beta.168', ci: { runId: '7', firstReadback: 'failure', firstFailures: measured } },
    { id: 'd', version: '0.1.0-beta.168', ci: { runId: null, firstReadback: 'success' } },
  ] }
  const reads = []
  const counted = (runId) => { reads.push(runId); return read(runId) }  // 回填照記的首輪結論對帳(這裡驗回填本身,不帶結論)
  const once = backfillFirstFailures(ledger, counted)
  assert.deepEqual([once.filled, once.unchanged, once.kept], [['a', 'b'], [], ['c']])
  assert.deepEqual(reads, ['7', '404'], '已量到的 c 不重讀;沒有 runId 的 d 不讀')
  assert.deepEqual(once.next.merges[0].ci.firstFailures, measured)
  assert.equal(once.next.merges[1].ci.firstFailures.state, 'unmeasured')
  const twice = backfillFirstFailures(once.next, counted)
  assert.deepEqual([twice.filled, twice.unchanged, twice.kept], [[], ['b'], ['a', 'c']], '重跑:讀不到的再讀一次、一樣 → 不寫(skip-identical);量到的不動')
  assert.equal(JSON.stringify(twice.next), JSON.stringify(once.next))
  assert.deepEqual(backfillFirstFailures(ledger, counted, { version: '0.1.0-beta.167' }).filled, ['a'], '--version 只補那一版')
})

test('G-31 包名尾行:不經 merge commit 的合回(直接帶入 / 套補丁)訊息寫 Merge-Package 行 → 算進 covers、另記 coversByTrailer;沒寫那一行 → 照舊看不到(對照組);真 git', async () => {
  assert.deepEqual(packageTrailersOf(`合 writers 包\n\n${MERGE_PACKAGE_TRAILER}: writers\n${MERGE_PACKAGE_TRAILER}:\treaders \n說明:${MERGE_PACKAGE_TRAILER}: x 不在行首\n${MERGE_PACKAGE_TRAILER}: 兩 個字\n${MERGE_PACKAGE_TRAILER}: writers`), ['writers', 'readers'], '行首、包名形狀同 --packages、去重;不在行首與形狀不合的不算')
  assert.deepEqual(packageTrailersOf('沒有尾行'), [])
  const repo = mkdtempSync(join(tmpdir(), 'token-readback-trailer-'))
  assert.ok(repo && repo.length > 5, 'mkdtemp 沒拿到目錄')
  try {
    const run = (...args) => spawnSync('git', ['-c', 'user.email=t@example.invalid', '-c', 'user.name=t', ...args], { cwd: repo, encoding: 'utf8' })
    const git = (args) => { const out = run(...args); return { ok: out.status === 0, stdout: out.stdout || '' } }
    const commit = (file, message) => { writeFileSync(join(repo, file), `${file}\n`); assert.equal(run('add', '-A').status, 0); assert.equal(run('commit', '-qm', message).status, 0); return run('rev-parse', 'HEAD').stdout.trim() }
    assert.equal(run('init', '-q', '-b', 'main').status, 0)
    commit('base.txt', 'base')
    assert.equal(run('update-ref', 'refs/remotes/origin/main', 'HEAD').status, 0)
    assert.equal(run('switch', '-qc', 'stage').status, 0)
    assert.equal(run('switch', '-qc', 'pkg/a').status, 0)
    const inPkg = commit('a.txt', `a 包自己的 commit\n\n${MERGE_PACKAGE_TRAILER}: a`)
    assert.equal(run('switch', '-q', 'stage').status, 0)
    assert.equal(run('merge', '-q', '--no-ff', '-m', '合 a 包', 'pkg/a').status, 0)
    const mergeSha = run('rev-parse', 'HEAD').stdout.trim()
    const applied = commit('b.txt', `合 b 包(套補丁,不經 merge commit)\n\n${MERGE_PACKAGE_TRAILER}: b`)
    const plain = commit('c.txt', '一般修正(沒有尾行)')
    const merges = branchMergeCommits(git, null, 'HEAD')
    const trailers = packageTrailerCommits(git, null, 'HEAD')
    assert.deepEqual(merges.map((row) => row.sha), [mergeSha])
    assert.deepEqual(trailers.map((row) => [row.sha, row.packages]), [[applied, ['b']]], '只認第一父鏈上的非 merge commit:包分支自己的 commit(已由 merge commit 涵蓋)與沒有尾行的都不算')
    assert.ok(!trailers.some((row) => row.sha === inPkg || row.sha === plain))
    const version = '0.1.0-beta.168'
    const ledger = { merges: [{ version, covers: [mergeSha] }] }
    const check = (readGit = git) => mergePointRecordCheck({ repo, version, deps: { ledgerText: JSON.stringify(ledger), git: readGit } })
    assert.equal((await check()).instrument, true, '沒有可用的推送邊界，量不到不得通過')
    assert.equal(run('remote', 'add', 'origin', 'https://example.invalid/selftest/ds.git').status, 0)
    assert.equal(run('update-ref', 'refs/remotes/origin/stage', mergeSha).status, 0)
    assert.deepEqual((await check()).problems, [], '本輪尚未推送的套補丁不算前一次漏記')
    assert.equal(run('update-ref', 'refs/remotes/origin/stage', plain).status, 0)
    const prior = await check()
    assert.equal(prior.instrument, false)
    assert.equal(prior.problems.length, 1)
    const [notice] = prior.problems
    assert.ok(notice.includes(applied.slice(0, 8)) && notice.includes('--record=') && notice.includes('--ci-run=') && notice.includes('--head=' + plain), '阻擋漏記的套補丁，補記指令使用推送邊界')
    const failed = await check(args => args[0] === 'log' ? { ok: false } : git(args))
    assert.ok(failed.instrument && failed.problems.length, '尾行讀不到時同樣要擋下')
    const branchMerges = branchIntegrations(git)
    assert.deepEqual(branchMerges.map((row) => row.sha), [mergeSha, applied])
    assert.equal(classifyMergePoints(ledger, { branchMerges }).ok, false)
    ledger.merges.push({ version, covers: [applied] })
    assert.deepEqual((await check()).problems, [], '補上後即解除')
    assert.equal(classifyMergePoints(ledger, { branchMerges }).ok, true)
    assert.deepEqual(branchIntegrations(git, mergeSha).map((row) => row.sha), [applied], '起算點之前不追溯')
    assert.equal(branchIntegrations((args) => args[0] === 'log' ? { ok: false } : git(args)), null, '尾行量不到不當作零')
    assert.equal(roundRangeOf(git, { head: inPkg }), null, '包內 commit 並非第一父鏈的合回點，不可混進本輪')
    assert.deepEqual(roundRangeOf(git, { head: inPkg, viaMerge: true }), { shas: [inPkg], closed: true }, '帳本裡的 head 後來被別條線當第二 parent 合進去(168-mp-ci6)→ 沿那一側算,到那個 merge 之前為止')
    assert.equal(roundRangeOf(git, { head: 'd'.repeat(40), viaMerge: true }), null, '不在歷史裡照舊量不到')
    const sample = { head: inPkg, dirty: false, stepSeconds: [{ status: 'OK', job: 'lint', step: 'lint', seconds: 7 }] }
    const opts = { repoRoot: repo, version: 'v', packageNames: ['a'], ledger: { merges: [], alignments: [{ version: 'v', packages: [{ pkg: 'a', timingHead: inPkg }] }] }, head: plain, receipts: [], git }
    assert.equal(saveReceiptTiming(repo, { ...sample, dirty: true }), false)
    assert.equal(saveReceiptTiming(repo, { ...sample, stepSeconds: [] }), false)
    assert.equal(collectReceiptTimings(opts).missing.length, 1, '缺少已交件收據時明列')
    assert.equal(saveReceiptTiming(repo, sample), true)
    const collected = collectReceiptTimings(opts)
    assert.equal(collected.missing.length, 0)
    const cost = readMergePointCiCost({ ledger: opts.ledger, receipts: collected.receipts })
    assert.deepEqual(cost.local.seconds, { [stepKey('lint', 'lint')]: [7] }, '沒帶 --receipts 且無 GitHub 也能採樣')
    assert.equal(cost.after, null)
    assert.equal(measurementsOf([{ ciCost: cost }]).ciReadable, false, '有本機讀數不可推論 CI 可用')
    assert.equal(collectReceiptTimings({ ...opts, receipts: [sample] }).receipts.length, 1, '同一張明列檔和快取只記一筆')
    assert.equal(collectReceiptTimings({ ...opts, version: 'w' }).receipts.length, 0, '不拿別版的同名包')
    assert.equal(collectReceiptTimings({ ...opts, head: 'a'.repeat(40) }).receipts.length, 0, '不拿未合入的包')
    opts.ledger.merges.push({ ciCost: cost })
    assert.equal(collectReceiptTimings(opts).receipts.length, 0, '同一包已記過不重算')
    assert.equal(saveReceiptTiming(repo, { ...sample, head: plain }), true)
    assert.deepEqual(collectReceiptTimings(opts).receipts.map((r) => r.head), [plain], '合回點本機檢查直接用精確提交取樣')
    const first = mergePointCoverage({ merges: [] }, branchMerges)
    assert.deepEqual(first, mergePointCoverage({ merges: [] }, merges, trailers), '合回與讀回的兩種來源一致')
    assert.deepEqual(first, { covers: [mergeSha, applied], byTrailer: [{ sha: applied, packages: ['b'] }] }, '套補丁合回的那一包記得到')
    // 對照組(還原 = 舊寫法):只看 merge commit → 套補丁的 b 包不在 covers(G-31 原症狀)
    assert.deepEqual(mergePointCoverage({ merges: [] }, merges, []).covers, [mergeSha])
    // 已記過的不重算;trackFrom 之前的不算
    const second = mergePointCoverage({ merges: [{ covers: [mergeSha, applied] }] }, merges, trailers)
    assert.deepEqual(second, { covers: [], byTrailer: [] })
    assert.deepEqual(packageTrailerCommits(git, applied, 'HEAD'), [], 'trackFrom 和它之前的不算')
    assert.deepEqual(mergePointCoverage({ merges: [] }, null, trailers).covers, null, '讀不到 merge commit = 量不到')
    assert.equal(packageTrailerCommits(() => ({ ok: false, stdout: '' }), null, 'HEAD'), null, 'git 失敗 = null(量不到,不是 0 筆)')
    assert.equal(run('switch', '-qc', 'pkg/d').status, 0)
    commit('d.txt', 'd 包自己的 commit')
    assert.equal(run('switch', '-q', 'stage').status, 0)
    assert.equal(run('merge', '-q', '--no-ff', '-m', '合 d 包', 'pkg/d').status, 0)
    const latest = run('rev-parse', 'HEAD').stdout.trim()
    const interleaved = branchIntegrations(git)
    assert.deepEqual(interleaved.map((row) => row.sha), [mergeSha, applied, latest], 'merge 與帶尾行的合回依提交順序交錯')
    assert.ok(classifyMergePoints({ merges: [] }, { branchMerges: interleaved }).reading.includes(latest.slice(0, 12)), '最近漏記的識別鍵要更新')
    assert.deepEqual(branchIntegrations(git, applied).map((row) => row.sha), [latest], '起算點之後的 merge 仍要驗')
    // 寫進帳本的形狀:coversByTrailer 兩面
    const groups = [{ name: 'b', agents: ['x'], errors: [], tokens: { input: 1, output: 1, cacheRead: 1, cacheWrite: 1, total: 4, fresh: 3 }, wallMinutes: 1, budget: null, judgement: { over: [], unmeasured: ['budget'] } }]
    const { entry } = buildMergeEntry({ id: 't1', at: '2026-12-19T03:00:00Z', version: 'v', head: plain, covers: first.covers, coversByTrailer: first.byTrailer, groups, packageNames: ['a', 'b'], requiredFixes: { a: 0, b: 0 }, ciRunId: '1', ciFirst: 'success' })
    assert.deepEqual(entry.coversByTrailer, [{ sha: applied, packages: ['b'] }])
    assert.deepEqual(validateLedger({ schemaVersion: 1, merges: [entry] }), [])
    assert.match(validateLedger({ schemaVersion: 1, merges: [{ ...entry, coversByTrailer: [{ sha: inPkg, packages: ['a'] }] }] }).join('\n'), /coversByTrailer 要是/, '靠尾行涵蓋的 commit 不在 covers 裡 → 不寫')
    assert.match(validateLedger({ schemaVersion: 1, merges: [{ ...entry, coversByTrailer: [{ sha: applied, packages: [] }] }] }).join('\n'), /coversByTrailer 要是/)
    assert.equal('coversByTrailer' in buildMergeEntry({ id: 't2', at: '2026-12-19T03:00:00Z', head: plain, covers: [mergeSha], groups, packageNames: ['b'], requiredFixes: { b: 0 }, ciRunId: '1', ciFirst: 'success' }).entry, false, '沒有靠尾行的 → 不寫這一欄(舊形狀)')
    assert.equal(run('switch', '-q', 'pkg/a').status, 0)
    const fixes = [commit('a2.txt', '那一側的第一個修正'), commit('a3.txt', '那一側的第二個修正')]
    assert.equal(run('switch', '-q', 'stage').status, 0)
    assert.equal(run('merge', '-q', '--no-ff', '-m', '再合一次 a 那一側', 'pkg/a').status, 0)
    assert.deepEqual(roundRangeOf(git, { head: inPkg, viaMerge: true }), { shas: [inPkg, ...fixes], closed: true }, '同一側後來又推的修正分次合進來(168-mp-next17)→ 每一次都算,不能只算到第一次合進來那裡')
  } finally { rmSync(repo, { recursive: true, force: true }) }
})

test('G-22 CI 到綠的輪數(countCiRounds 判定表):每個 run 算 run_attempt 輪、數到第一個 success;取消 / 略過 / 別種觸發不算;沒跑完 / 範圍沒收 → pending;一個都沒有 → unmeasured', () => {
  const run = (id, at, conclusion, extra = {}) => ({ id, head_sha: 'a'.repeat(40), event: 'pull_request', status: 'completed', conclusion, run_attempt: 1, created_at: at, ...extra })
  assert.deepEqual([countCiRounds([run(1, '2026-12-19T01:00:00Z', 'success')]).state, countCiRounds([run(1, '2026-12-19T01:00:00Z', 'success')]).rounds], ['measured', 1], '首輪綠 = 1 輪')
  const redThenGreen = countCiRounds([run(2, '2026-12-19T02:00:00Z', 'success'), run(1, '2026-12-19T01:00:00Z', 'failure')], { event: 'pull_request' })
  assert.deepEqual([redThenGreen.state, redThenGreen.rounds, redThenGreen.green, redThenGreen.runs.map((r) => r.id)], ['measured', 2, true, ['1', '2']], '紅一輪、修正再推綠 = 2 輪(依時間排)')
  assert.equal(countCiRounds([run(1, '2026-12-19T01:00:00Z', 'success', { run_attempt: 3 })]).rounds, 3, '只重跑紅的那一次兩回才綠 = 3 輪')
  assert.equal(countCiRounds([run(1, '2026-12-19T01:00:00Z', 'cancelled'), run(2, '2026-12-19T02:00:00Z', 'success')]).rounds, 1, '被新推送取消的那一輪不算(沒有讀回)')
  assert.equal(countCiRounds([run(1, '2026-12-19T01:00:00Z', 'failure', { event: 'push' }), run(2, '2026-12-19T02:00:00Z', 'success')], { event: 'pull_request' }).rounds, 1, '別種觸發不混進來')
  assert.equal(countCiRounds([run(1, '2026-12-19T01:00:00Z', 'failure'), run(1, '2026-12-19T01:00:00Z', 'failure'), run(2, '2026-12-19T02:00:00Z', 'success')]).rounds, 2, '同一個 run 在兩個 commit 的清單裡都出現 → 只算一次')
  const open = countCiRounds([run(1, '2026-12-19T01:00:00Z', 'failure')])
  assert.deepEqual([open.state, open.rounds], ['pending', null], '還沒綠、範圍沒收 → pending(後面還可能再推;不當成 1 輪)')
  const closed = countCiRounds([run(1, '2026-12-19T01:00:00Z', 'failure')], { closed: true })
  assert.deepEqual([closed.state, closed.rounds, closed.green], ['measured', 1, false], '範圍收了還沒綠 → 照實記、green false')
  assert.equal(countCiRounds([run(1, '2026-12-19T01:00:00Z', 'failure'), run(2, '2026-12-19T02:00:00Z', null, { status: 'in_progress' })]).state, 'pending', '排在綠的之前有沒跑完的 → pending')
  assert.equal(countCiRounds([]).state, 'unmeasured', '一個都沒有 → 量不到(不當成 0 輪)')
  assert.match(formatRounds(redThenGreen), /^2 輪到綠/)
})

test('G-22 範圍與讀法(真 git + 假 GitHub):head 之後第一父鏈上的修正 commit 算同一個合回點,下一個合回(merge commit / 尾行)收範圍;記的 runId 不在範圍 / 讀不到 → unmeasured;pending 的筆下一次補、舊筆不動', () => {
  const repo = mkdtempSync(join(tmpdir(), 'token-readback-rounds-'))
  assert.ok(repo && repo.length > 5, 'mkdtemp 沒拿到目錄')
  try {
    const sh = (...args) => spawnSync('git', ['-c', 'user.email=t@example.invalid', '-c', 'user.name=t', ...args], { cwd: repo, encoding: 'utf8' })
    const git = (args) => { const out = sh(...args); return { ok: out.status === 0, stdout: out.stdout || '' } }
    const commit = (file, message) => { writeFileSync(join(repo, file), `${file}\n`); assert.equal(sh('add', '-A').status, 0); assert.equal(sh('commit', '-qm', message).status, 0); return sh('rev-parse', 'HEAD').stdout.trim() }
    assert.equal(sh('init', '-q', '-b', 'main').status, 0)
    commit('base.txt', 'base')
    assert.equal(sh('update-ref', 'refs/remotes/origin/main', 'HEAD').status, 0)
    assert.equal(sh('switch', '-qc', 'stage').status, 0)
    const head = commit('h.txt', `合 a 包\n\n${MERGE_PACKAGE_TRAILER}: a`)
    const fix1 = commit('f1.txt', '修 CI 紅')
    const fix2 = commit('f2.txt', '再修')
    let range = roundRangeOf(git, { head })
    assert.deepEqual(range, { shas: [head, fix1, fix2], closed: false }, '後面還沒有下一個合回 → 範圍沒收')
    const next = commit('n.txt', `合 b 包\n\n${MERGE_PACKAGE_TRAILER}: b`)
    commit('after.txt', 'b 之後的修正')
    range = roundRangeOf(git, { head, ciHead: 'c'.repeat(40) })
    assert.deepEqual(range, { shas: ['c'.repeat(40), head, fix1, fix2], closed: true }, '下一個合回(尾行)收範圍;--ci-head 那一輪也算')
    assert.equal(roundRangeOf(git, { head: 'd'.repeat(40) }), null, 'head 不在目前分支上 → null(量不到)')
    assert.ok(next)
    // 假 GitHub:記帳那一輪跑在 head,紅;fix2 那一輪綠
    const runsBySha = { [head]: [{ id: 11, head_sha: head, event: 'pull_request', status: 'completed', conclusion: 'failure', run_attempt: 1, created_at: '2026-12-19T01:00:00Z' }], [fix2]: [{ id: 12, head_sha: fix2, event: 'pull_request', status: 'completed', conclusion: 'success', run_attempt: 1, created_at: '2026-12-19T02:00:00Z' }] }
    const batch = (paths) => paths.map((path) => {
      const runMatch = /actions\/runs\/(\d+)$/.exec(path)
      if (runMatch) return runMatch[1] === '11' ? { ok: true, code: 200, text: JSON.stringify({ id: 11, head_sha: head, event: 'pull_request' }) } : { ok: false, code: 404, text: '' }
      const sha = /head_sha=([0-9a-f]{40})/.exec(path)?.[1]
      const list = runsBySha[sha] ?? []
      return { ok: true, code: 200, text: JSON.stringify({ total_count: list.length, workflow_runs: list }) }
    })
    const read = readCiRounds({ repository: 'o/r', runId: '11', range: roundRangeOf(git, { head }), githubBatch: batch })
    assert.deepEqual([read.state, read.rounds, read.green, read.closed], ['measured', 2, true, true], '紅一輪、修正再推綠 = 2 輪(不靠手填)')
    assert.match(readCiRounds({ repository: 'o/r', runId: '99', range, githubBatch: batch }).reason, /讀不到 run 99/)
    const otherHead = readCiRounds({ repository: 'o/r', runId: '11', range: { shas: [fix1], closed: false }, githubBatch: batch })
    assert.deepEqual([otherHead.state, /不在這個合回點的範圍/.test(otherHead.reason)], ['unmeasured', true], '記的 runId 跑的 commit 不在範圍 → 量不到,不把別的合回點的輪數記進來')
    const broken = readCiRounds({ repository: 'o/r', runId: '11', range, githubBatch: (paths) => paths.map((path) => (path.includes('head_sha=') ? { ok: false, code: 502, text: '' } : batch([path])[0])) })
    assert.deepEqual([broken.state, broken.rounds], ['unmeasured', null], '任一頁讀不到 → 量不到(不當成 1 輪)')
    assert.equal(readCiRounds({ repository: null, runId: '11', range, githubBatch: batch }).state, 'unmeasured')
    // 帳本:pending 的筆下一次補上;沒有 roundsRead 的舊筆不動;讀出來一樣不寫
    const pending = { id: 'p', head, ci: { runId: '11', firstReadback: 'failure', rounds: null, roundsRead: { state: 'pending', rounds: null, green: false, runs: [{ id: '11', sha: head, attempts: 1, conclusion: 'failure' }], reason: '還沒綠,這個合回點之後還可能再推' } } }
    const old = { id: 'o', head, ci: { runId: '11', firstReadback: 'failure', rounds: 3 } }
    const filled = fillPendingRounds({ merges: [old, pending] }, () => read)
    assert.deepEqual([filled.filled, filled.next.merges[0], filled.next.merges[1].ci.rounds, filled.next.merges[1].ci.roundsRead.state], [['p'], old, 2, 'measured'], '只補 pending 的那一筆;舊筆一個字都不動')
    assert.deepEqual(fillPendingRounds({ merges: [pending] }, () => pending.ci.roundsRead).unchanged, ['p'], '讀出來一樣 → 不寫')
    // 形狀:measured 時 ci.rounds 要等於 rounds
    assert.deepEqual(roundsReadProblems(read, 2, 'x'), [])
    assert.equal(roundsReadProblems(read, 3, 'x').length, 1, 'ci.rounds 跟算出來的不同 → 不寫')
    assert.equal(roundsReadProblems({ state: 'pending', rounds: null, green: false, runs: [] }, null, 'x').length, 1, 'pending / unmeasured 要寫理由')
    assert.deepEqual(roundsReadProblems(undefined, 3, 'x'), [], '舊筆沒有這一欄 → 不驗(手填的 ci.rounds 照舊)')
    const groups = [{ name: 'a', agents: ['x'], errors: [], tokens: { input: 1, output: 1, cacheRead: 1, cacheWrite: 1, total: 4, fresh: 3 }, wallMinutes: 1, budget: null, judgement: { over: [], unmeasured: ['budget'] } }]
    const { entry } = buildMergeEntry({ id: 'r1', at: '2026-12-19T03:00:00Z', version: 'v', head, covers: [head], coversByTrailer: [{ sha: head, packages: ['a'] }], groups, packageNames: ['a'], requiredFixes: { a: 0 }, ciRunId: '11', ciFirst: 'failure', ciRounds: 5, ciRoundsRead: read })
    assert.deepEqual([entry.ci.rounds, entry.ci.roundsRead.state], [2, 'measured'], '算得出來 → 記算出來的,不記手填的 5')
    assert.deepEqual(validateLedger({ schemaVersion: 1, merges: [entry] }), [])
    assert.equal(buildMergeEntry({ id: 'r2', at: '2026-12-19T03:00:00Z', head, covers: [head], groups, packageNames: ['a'], requiredFixes: { a: 0 }, ciRunId: '11', ciFirst: 'failure', ciRounds: 5, ciRoundsRead: broken }).entry.ci.rounds, 5, '算不出來(unmeasured)→ 才用手填的退路')
  } finally { rmSync(repo, { recursive: true, force: true }) }
})

// BL-501:寫入前 hook 擋下帳。夾具照 Claude Code 真形狀(2026-12-19 讀本機 881 份紀錄:擋下 = user 訊息裡 is_error 的 tool_result,
// 開頭「PreToolUse:<工具> hook error: [command hook N]: 」,後面是 hook 的 stderr)。
const callLine = (id, at, calls, text = '') => JSON.stringify({ type: 'assistant', timestamp: at, message: { id, model: 'claude-opus-5-5', role: 'assistant', usage: { input_tokens: 1, output_tokens: 10, cache_read_input_tokens: 100, cache_creation_input_tokens: 50 },
  content: [...(text ? [{ type: 'text', text }] : []), ...calls.map(([callId, name, input]) => ({ type: 'tool_use', id: callId, name, input }))] } })
const blockLine = (at, uuid, toolUseId, tool, stderr) => JSON.stringify({ type: 'user', timestamp: at, uuid, message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: toolUseId, is_error: true, content: `PreToolUse:${tool} hook error: [command hook 2]: ${stderr}` }] } })
const SUBSTANTIVE = '🚨 BLOCKER: Pre-action gate(check_substantive_edit_approval_preflight)\n先讀規格再改'
test('BL-501 寫入前 hook 擋下:認得擋下那一則(別的工具錯誤不算)、認得是哪一支(登記名 / hook 原文 / 認不出)、擋下後那一步分五種', () => {
  const parsed = parseTranscriptLine(blockLine('2026-12-19T01:00:00Z', 'u1', 'e1', 'Edit', SUBSTANTIVE))
  assert.deepEqual([parsed.kind, parsed.blocks[0].tool, parsed.blocks[0].toolUseId, parsed.blocks[0].body.startsWith('🚨 BLOCKER')], ['pretool-block', 'Edit', 'e1', true])
  const plainError = JSON.stringify({ type: 'user', timestamp: '2026-12-19T01:00:00Z', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'b1', is_error: true, content: 'Exit code 1\nnot found' }] } })
  assert.notEqual(parseTranscriptLine(plainError)?.kind, 'pretool-block', '對照組:指令自己失敗(不是 hook 擋下)不算')
  const catalog = [{ name: 'check_bash_command_shape', source: '' }, { name: 'check_file_size_budget', source: 'echo "🚨 FILE-SIZE TRANSITION CAP BLOCKER(P0)"' }, { name: 'check_story_invariants', source: 'echo "╔═══ R1 anatomy — stories hand-craft 違規 ═══"' }]
  assert.equal(identifyPreToolHook('┄┄┄ check_bash_command_shape — deny 照動作意思比對 ┄┄┄', catalog), 'check_bash_command_shape', '① 擋下文字寫了登記名')
  assert.equal(identifyPreToolHook('🚨 FILE-SIZE TRANSITION CAP BLOCKER(P0)\n詳', catalog), 'check_file_size_budget', '② 第一行去掉符號後出現在恰好一支的原文')
  assert.equal(identifyPreToolHook('╔═══ R1 anatomy — stories hand-craft 違規 ═══', catalog), 'check_story_invariants')
  assert.equal(identifyPreToolHook('❌ hook: FAIL\n[CRITICAL] GOV-CONTRACT-001', catalog), UNIDENTIFIED_HOOK, '③ 認不出 → unidentified,不猜')
  // 真的登記清單:錨例訊息認得出(弄壞會紅:清單讀不到 → 只能靠登記名)
  const real = preToolHookCatalog()
  assert.ok(real.length >= 20 && real.some((hook) => hook.name === 'check_bash_command_shape'), `讀得到 registrations.json 的 PreToolUse 登記(實得 ${real.length} 支)`)
  assert.equal(identifyPreToolHook('🚨 FILE-SIZE TRANSITION CAP BLOCKER(P0)', real), 'check_file_size_budget', '真的 hook 原文認得出 echo 寫死的訊息')
  assert.equal(identifyPreToolHook('🚨 FILE-SIZE TRANSITION CAP BLOCKER(P0)', real.map((hook) => ({ ...hook, source: '' }))), UNIDENTIFIED_HOOK, '對照組:沒有 hook 原文 → 認不出')
  const table = [
    ['同一個工具、同一個檔', { tool: 'Edit', target: '/r/a.tsx' }, { name: 'Edit', target: '/r/a.tsx' }, false, 'retried'],
    ['Bash 換寫法再試同一件事(詞重疊 ≥ 0.5)', { tool: 'Bash', target: 'cd /r && rm -rf wt && cp -R a wt' }, { name: 'Bash', target: 'cd /r && cp -R a wt2' }, false, 'retried'],
    ['Bash 改做別的事', { tool: 'Bash', target: 'cd /r && rm -rf wt' }, { name: 'Bash', target: 'node scripts/x.mjs --check' }, false, 'acted'],
    ['檔案工具被擋、改用 Bash 改同一個檔(換工具)', { tool: 'Edit', target: '/r/a.tsx' }, { name: 'Bash', target: "sed -i '' 's/x/y/' /r/a.tsx" }, false, 'switched'],
    ['Bash 被擋、改用寫檔工具', { tool: 'Bash', target: 'cat > /r/a.json <<EOF' }, { name: 'Write', target: '/r/a.json' }, false, 'switched'],
    ['被擋後先讀規格', { tool: 'Edit', target: '/r/a.tsx' }, { name: 'Read', target: '/r/a.spec.md' }, false, 'acted'],
    ['只有文字', { tool: 'Edit', target: '/r/a.tsx' }, null, true, 'rewordOnly'],
    ['什麼都沒有', { tool: 'Edit', target: '/r/a.tsx' }, null, false, 'noReply'],
  ]
  for (const [label, block, next, text, expected] of table) assert.equal(preToolOutcomeFor(block, next, text), expected, label)
  assert.equal(commandSimilarity('', 'a'), 0)
})

test('BL-501 擋下帳累加(兩面):擋下 → 重試 / 換工具 / 只回文字 / 沒回覆各記到那一支;擋下前那則呼叫的對象從 tool_use 讀;fork 抄來的不重記;帳本形狀', () => {
  const t = (minute) => `2026-12-19T01:${String(minute).padStart(2, '0')}:00.000Z`
  const lines = [
    promptLine('改元件', t(0)),
    callLine('m1', t(1), [['e1', 'Edit', { file_path: '/r/a.tsx', old_string: 'x', new_string: 'y' }]]),
    blockLine(t(2), 'u1', 'e1', 'Edit', SUBSTANTIVE),
    callLine('m2', t(3), [['e2', 'Edit', { file_path: '/r/a.tsx', old_string: 'x', new_string: 'y // 已讀規格' }]], '先補一句再試'),
    callLine('m3', t(4), [['b1', 'Bash', { command: 'cd /r && rm -rf wt' }]]),
    blockLine(t(5), 'u2', 'b1', 'Bash', '┄┄┄ check_bash_command_shape — deny ┄┄┄'),
    callLine('m4', t(6), [['w1', 'Write', { file_path: '/r/wt/.keep', content: '' }]]),
    callLine('m5', t(7), [['e3', 'Edit', { file_path: '/r/b.tsx', old_string: 'x', new_string: 'y' }]]),
    blockLine(t(8), 'u3', 'e3', 'Edit', SUBSTANTIVE),
    callLine('m6', t(9), [], '這一步被擋了,我先停下回報'),
    promptLine('好', t(10)),
    callLine('m7', t(11), [['e4', 'Edit', { file_path: '/r/c.tsx', old_string: 'x', new_string: 'y' }]]),
    blockLine(t(12), 'u4', 'e4', 'Edit', '🚨 FILE-SIZE TRANSITION CAP BLOCKER(P0)'),
  ]
  const acc = createUsageAccumulator()
  for (const line of lines) acc.add(parseTranscriptLine(line))
  const stops = acc.result().preToolStops
  assert.deepEqual(stops.check_substantive_edit_approval_preflight, { blocks: 2, retried: 1, switched: 0, acted: 0, rewordOnly: 1, noReply: 0, fresh: 122, warranted: 0, unwarranted: 0, fixed: 0, reworded: 1 }, "同檔重試 1(只多一句註解 = 換寫法,不是照改)、只回文字 1;花費 = 擋下後到第一個工具呼叫為止的回覆(每則新處理 61)")
  assert.deepEqual(stops.check_bash_command_shape, { blocks: 1, retried: 0, switched: 1, acted: 0, rewordOnly: 0, noReply: 0, fresh: 61, warranted: 0, unwarranted: 0 }, "Bash 被擋改用 Write = 換工具")
  assert.deepEqual(stops.check_file_size_budget, { blocks: 1, retried: 0, switched: 0, acted: 0, rewordOnly: 0, noReply: 1, fresh: 0, warranted: 0, unwarranted: 0 }, '紀錄到這裡就結束 = 沒回覆')
  // 對照組:沒有擋下那一則 → 沒有這一欄的列(不是 0 次的假列)
  const clean = createUsageAccumulator()
  for (const line of lines.filter((line) => !line.includes('hook error'))) clean.add(parseTranscriptLine(line))
  assert.deepEqual(clean.result().preToolStops, {})
  // fork 跨檔去重:父代理記過的擋下(同一個 uuid)不重記
  const parent = createUsageAccumulator()
  for (const line of lines) parent.add(parseTranscriptLine(line))
  const claimed = new Set(parent.ids())
  const fork = createUsageAccumulator({ claimed })
  for (const line of lines) fork.add(parseTranscriptLine(line))
  assert.deepEqual(fork.result().preToolStops, {}, 'fork 抄來的父代理歷史裡的擋下不重記')
  // 依包相加、帳本形狀兩面、印表
  const merged = mergePreToolStops(stops, { check_bash_command_shape: { blocks: 2, retried: 2, switched: 0, acted: 0, rewordOnly: 0, noReply: 0, fresh: 10 } })
  assert.equal(merged.check_bash_command_shape.blocks, 3)
  assert.deepEqual(preToolStopsProblems(stops, 'x'), [])
  assert.deepEqual(preToolStopsProblems(undefined, 'x'), [], '舊紀錄沒有這一欄 → 量不到,不算形狀錯')
  assert.match(preToolStopsProblems({ a: { blocks: 2, retried: 1, switched: 0, acted: 0, rewordOnly: 0, noReply: 0, fresh: 1 } }, 'x').join('\n'), /五種結果相加要等於 blocks/)
  assert.match(formatPreToolStops(stops), /寫入前擋下 \[check_substantive_edit_approval_preflight\] 2 次/)
  const groups = [{ name: 'p', agents: ['a'], errors: [], tokens: { input: 1, output: 1, cacheRead: 1, cacheWrite: 1, total: 4, fresh: 3 }, wallMinutes: 1, budget: null, preToolStops: stops, judgement: { over: [], unmeasured: ['budget'] } }]
  const { entry } = buildMergeEntry({ id: 'pt1', at: '2026-12-19T03:00:00Z', head: 'e'.repeat(40), covers: ['a'.repeat(40)], groups, packageNames: ['p', 'q'], requiredFixes: { p: 0, q: 0 }, ciRunId: '1', ciFirst: 'success' })
  assert.deepEqual([entry.packages[0].preToolStops, 'preToolStops' in entry.packages[1]], [stops, false], '找不到對話紀錄的包不寫這一欄(量不到,不當成 0 次)')
  assert.deepEqual(validateLedger({ schemaVersion: 1, merges: [entry] }), [])
  assert.match(validateLedger({ schemaVersion: 1, merges: [{ ...entry, packages: [{ ...entry.packages[0], preToolStops: { x: { blocks: -1 } } }] }] }).join('\n'), /preToolStops\.x\.blocks 要是 ≥ 0 的整數/)
})

test('BL-595 出處檔:<檔>:<行>、#錨點、approval-evidence.mjs / release-workflow.json 算出處;擋下後的工具呼叫要提到每一個', () => {
  assert.deepEqual(citedFilesOf('DS 查過:item-anatomy.spec.md:610;依 AGENTS.md#canonical-decision-authority,出處 `infra/governance/release-workflow.json`'), ['AGENTS.md', 'item-anatomy.spec.md', 'release-workflow.json']) // @cite-fixture
  assert.deepEqual(citedFilesOf('沒有出處,只是提到 button.tsx'), [], '沒帶行號 / 錨點的檔名不算出處')
  // M34:ask-route 的 SPEC_REF_RE 也收「<spec> L<行>」(空一格加 L);少認這一種,那則回覆就被當成沒有出處、記成撤回(修前回 [])。下面兩行是合成夾具 @cite-fixture
  assert.deepEqual(citedFilesOf('DS 查過:button.spec.md L42'), ['button.spec.md'], '「<spec> L<行>」也是出處')
  assert.deepEqual(citedFilesOf('button.spec.md 有 42 處、Legend 不算行號'), [], '對照組:沒有 L 緊接數字的不算')
  // ask-route 的 SPEC_REF_RE 冒號前也允許空白(規格核對必修 1):「<spec> :<行>」「<spec> ：L<行>」也是出處(修前兩句都回 [])
  assert.deepEqual(citedFilesOf('DS 查過:button.spec.md :42'), ['button.spec.md'], '「<spec> :<行>」也是出處') // @cite-fixture
  assert.deepEqual(citedFilesOf('DS 查過:button.spec.md ：L42'), ['button.spec.md'], '「<spec> ：L<行>」也是出處') // @cite-fixture
  assert.equal(checkedCitedFiles('DS 查過:button.spec.md :42', []), false, '「<spec> :<行>」寫了卻沒讀 → 沒查') // @cite-fixture
  assert.deepEqual(citedFilesOf('button.spec.md : 說明'), [], '對照組:冒號後沒有行號的不算')
  assert.equal(checkedCitedFiles('DS 查過:button.spec.md L42', []), false, '「<spec> L<行>」寫了卻沒讀 → 沒查(修前記成撤回 = 補了東西)')
  assert.equal(checkedCitedFiles('DS 查過:item-anatomy.spec.md:609', [{ name: 'Bash', target: "sed -n 595,610p packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md" }]), true)
  assert.equal(checkedCitedFiles('DS 查過:item-anatomy.spec.md:610;AGENTS.md#canonical-decision-authority', [{ name: 'Read', target: '/r/item-anatomy.spec.md' }]), false, '列了兩個、只讀了一個 → 沒查齊') // @cite-fixture
  assert.equal(checkedCitedFiles('DS 查過:item-anatomy.spec.md:610', []), false, '對照組:只補字') // @cite-fixture
})

test('BL-773 量不到也要記:必修數要數字或有理由的量不到;沒有對話紀錄 → coordinator null、理由入帳;讀者印量不到、不當 0;--fill 只補量不到的格(真 git、真 CLI)', () => {
  // --required-fixes / --required-fixes-unmeasured 的判定表
  const parse = (counts, unmeasured) => requiredFixesOf({ counts, unmeasured, packageNames: ['a', 'b'] })
  assert.deepEqual(parse('a:4', ['b:原始核對報告不在這台電腦,查不到']), { fixes: { a: 4 }, unmeasured: { b: '原始核對報告不在這台電腦,查不到' }, problems: [] })
  assert.match(parse('a:4', ['b:']).problems.join(), /理由,至少 6 個字/, '沒理由 → 拒寫')
  assert.match(parse('a:4', ['b']).problems.join(), /理由,至少 6 個字/)
  assert.match(parse('a:4', ['a:原始核對報告不在這台電腦']).problems.join(), /只能擇一/, '有數又寫量不到 → 拒寫')
  assert.match(parse('a:-1', []).problems.join(), /≥ 0 的整數/, '負數 / 問號不收(修前 Number() 變 NaN、靜默記成 null)')
  assert.match(parse('c:1', ['d:原始核對報告不在這台電腦']).problems.join(), /「c」不在這一筆的包裡.*「d」不在這一筆的包裡/s)
  assert.deepEqual([requiredFixesProblems({ requiredFixes: 0 }, 'p'), requiredFixesProblems({ requiredFixes: null, requiredFixesUnmeasured: '查不到核對報告' }, 'p')], [[], []])
  assert.match(requiredFixesProblems({ requiredFixes: null }, 'p').join(), /要是 ≥ 0 的整數/, '沒理由的 null = 漏填 → 拒寫')
  assert.match(requiredFixesProblems({ requiredFixes: 2, requiredFixesUnmeasured: '查不到核對報告' }, 'p').join(), /不能又寫/)

  const repo = mkdtempSync(join(tmpdir(), 'token-readback-unmeasured-'))
  assert.ok(repo && repo.length > 5, 'mkdtemp 沒拿到目錄')
  try {
    const git = (...args) => { const out = spawnSync('git', ['-c', 'user.email=t@example.invalid', '-c', 'user.name=t', ...args], { cwd: repo, encoding: 'utf8' }); assert.equal(out.status, 0, out.stderr); return out.stdout.trim() }
    const commit = (file) => { writeFileSync(join(repo, file), `${file}\n`); git('add', '-A'); git('commit', '-qm', file) }
    git('init', '-q', '-b', 'main'); commit('base.txt'); git('update-ref', 'refs/remotes/origin/main', 'HEAD')
    git('switch', '-qc', 'stage'); git('switch', '-qc', 'pkg/a'); commit('a.txt'); git('switch', '-q', 'stage'); git('merge', '-q', '--no-ff', '-m', '合 a 包', 'pkg/a')
    const ledgerFile = join(repo, 'ledger.json')
    writeFileSync(ledgerFile, `${JSON.stringify({ schemaVersion: 1, merges: [] })}\n`)
    const cli = (...args) => spawnSync(process.execPath, ['--', READBACK_CLI, `--ledger=${ledgerFile}`, ...args], { cwd: repo, encoding: 'utf8' })
    const ledger = () => JSON.parse(readFileSync(ledgerFile, 'utf8'))
    // 夾具 repo 沒有 infra/governance/release-workflow.json → 讀不到 repository → CI 那幾欄記 unmeasured,不連網
    const record = ['--record=m1', '--version=9.9.9', '--packages=a,b', '--required-fixes=a:4', '--ci-run=7', '--ci-first=failure']
    for (const [extra, why] of [
      [['--no-transcript', '--required-fixes-unmeasured=b:原始核對報告不在這台電腦'], /--no-transcript=<理由>/],
      [['--no-transcript=對話紀錄在另一台電腦'], /requiredFixes 要是 ≥ 0 的整數/],
      [['--no-transcript=對話紀錄在另一台電腦', '--required-fixes-unmeasured=b:'], /至少 6 個字/],
      [['--no-transcript=對話紀錄在另一台電腦', '--session=/x/S.jsonl'], /不能跟 --session/],
    ]) {
      const out = cli(...record, ...extra)
      assert.notEqual(out.status, 0); assert.match(out.stderr, why); assert.equal(ledger().merges.length, 0, '拒寫 = 帳本沒動')
    }
    // G-09:記帳後點名快到了或過了、還沒做完的說好時間(過了的那件點名;還早的不出聲)
    const promise = (id, to) => ({ version: '9.9.9', id, what: `說好的事情 ${id}`, due: { from: to, to }, saidAt: '2026-12-01T00:00Z', doneAt: null })
    writeFileSync(ledgerFile, `${JSON.stringify({ schemaVersion: 1, merges: [], promises: [promise('late', '2026-12-02T00:00Z'), promise('early', '2999-01-01T00:00Z')] })}\n`)
    const wrote = cli(...record, '--no-transcript=對話紀錄在另一台電腦', '--required-fixes-unmeasured=b:原始核對報告不在這台電腦')
    assert.equal(wrote.status, 0, wrote.stderr); assert.match(wrote.stdout, /花費全部記量不到:對話紀錄在另一台電腦/)
    assert.match(wrote.stdout, /沒有花費的包\(量不到,不當成 0\):a\(對話紀錄在另一台電腦\)、b\(對話紀錄在另一台電腦\);這一版累計 2 包次/, '缺花費當場點名')
    assert.equal(usageGapText({ version: 'v', packages: [{ name: 'a', tokens: { fresh: 0 } }] }), null, '有花費(就算是 0)不出聲')
    assert.deepEqual(wrote.stdout.split('\n').filter((line) => line.includes('🔔')).map((line) => /「(.+?)」/.exec(line)?.[1]), ['說好的事情 late'])
    const [entry] = ledger().merges
    assert.deepEqual([entry.coordinator, entry.contextCost, entry.unmeasured, entry.covers.length], [null, null, { transcript: '對話紀錄在另一台電腦' }, 1])
    assert.deepEqual(entry.packages.map((pkg) => [pkg.name, pkg.tokens, pkg.unmeasured, pkg.requiredFixes, pkg.requiredFixesUnmeasured]), [['a', null, ['transcript'], 4, undefined], ['b', null, ['transcript'], null, '原始核對報告不在這台電腦']])
    assert.deepEqual(validateLedger(ledger()), [])
    // 混進別的 session 的讀數 → 拒
    assert.match(validateLedger({ schemaVersion: 1, merges: [{ ...entry, coordinator: { tokens: { input: 1, output: 1, cacheRead: 1, cacheWrite: 1 } } }] }).join(), /coordinator 要是 null/)
    // 讀者:趨勢 null(印量不到)、最新一筆列 unmeasured 而且帶理由、不算上升;擋下帳那一版量不到
    const verdict = classifyMergePoints({ merges: [{ ...entry, id: 'm-1', covers: ['1'], packages: [{ ...entry.packages[0], requiredFixes: 1 }] }, { ...entry, id: 'm0', covers: ['2'], packages: [{ ...entry.packages[0], requiredFixes: 2 }] }, entry] }, { branchMerges: [] })
    assert.deepEqual([verdict.trend.at(-1).requiredFixes, verdict.trend.at(-1).fresh], [null, null])
    assert.ok(verdict.findings.some((item) => item.key === 'defense-health/unmeasured/merge-point' && item.detail.includes('對話紀錄在另一台電腦') && item.detail.includes('requiredFixes:原始核對報告不在這台電腦')))
    assert.ok(!verdict.findings.some((item) => item.key.endsWith('required-fixes-rising')), '1 → 2 → 量不到 ≠ 連續上升')
    assert.ok(formatDefenseHealthLines({ mergePoints: verdict }).some((line) => /m1 量不到 \/ 量不到.*必修 量不到/.test(line)))
    const stopsOf = (merge) => versionStops([merge], countLedgerReadings([merge]), '9.9.9')
    assert.match(stopsOf(entry).unmeasured, /m1 沒有對話紀錄/, '沒觀察到 ≠ 沒擋過')
    assert.equal(stopsOf({ ...entry, unmeasured: undefined }).unmeasured, undefined, '對照組:一般的一筆不受影響')
    // --fill:先補必修數,再拿到紀錄補花費;已量到的不覆寫;head / covers / ci 不動
    assert.match(cli('--fill=m1', '--required-fixes=a:0').stderr, /a 必修數已經是 4,不覆寫/)
    assert.match(cli('--fill=nope', '--required-fixes=b:0').stderr, /帳本沒有「nope」/)
    assert.match(cli('--fill=m1').stderr, /沒有要補的/)
    const dry = cli('--fill=m1', '--required-fixes=b:2', '--dry-run'); assert.equal(dry.status, 0, dry.stderr); assert.equal(ledger().merges[0].packages[1].requiredFixes, null)
    assert.match(cli('--fill=m1', '--required-fixes=b:2').stdout, /仍量不到:花費/)
    const sessionFile = join(repo, 'S1.jsonl')
    writeFileSync(sessionFile, `${usageLine('m_1', '2026-12-07T02:01:00.000Z', [2, 3, 4, 5])}\n`)
    mkdirSync(join(repo, 'S1', 'subagents'), { recursive: true })
    writeFileSync(join(repo, 'S1', 'subagents', 'agent-x1.jsonl'), `${promptLine('0.1.0-beta.168 a 包:你是實作者')}\n${usageLine('m_2', '2026-12-07T02:02:00.000Z', [10, 20, 30, 40])}\n`)
    const empty = join(repo, 'S0.jsonl'); writeFileSync(empty, '')
    assert.match(cli('--fill=m1', `--session=${empty}`).stderr, /不是那個合回點的紀錄/, '別的 / 空的 session 不能拿來充數')
    // 帳本的 since(BL-338):--since 之前沒有回覆 → 記成空;有回覆 → 照寫(讀者判開頭沒讀到、那一版量不到)
    const before = readFileSync(ledgerFile, 'utf8')
    writeFileSync(join(repo, 'S2.jsonl'), `${usageLine('m_1', '2026-12-07T02:01:00.000Z', [2, 3, 4, 5])}\n${usageLine('m_3', '2026-12-07T02:03:00.000Z', [2, 3, 4, 5])}\n`)
    for (const [since, written, partial] of [['2026-12-07T02:00:00.000Z', null, false], ['2026-12-07T02:02:00.000Z', '2026-12-07T02:02:00.000Z', true]]) {
      const out = cli('--fill=m1', `--session=${join(repo, 'S2.jsonl')}`, `--transcript=${join(repo, 'S1', 'subagents', 'agent-x1.jsonl')}`, `--since=${since}`, '--assign=x1:a')
      assert.equal(out.status, 0, out.stderr)
      const [row] = ledger().merges
      assert.equal(row.coordinator.since, written)
      assert.equal(/從中途讀起/.test(countLedgerReadings([row])[0].gap ?? ''), partial)
      writeFileSync(ledgerFile, before)
    }
    // 起點寫錯格式 → 不寫(以前會記成「從頭讀、花費 0」)
    const typo = cli('--fill=m1', `--session=${sessionFile}`, '--since=2026-12-07T2:02:00Z', '--assign=x1:a')
    assert.deepEqual([typo.status, readFileSync(ledgerFile, 'utf8') === before], [2, true])
    assert.match(typo.stderr, /不是讀得懂的時間/)
    const filled = cli('--fill=m1', `--session=${sessionFile}`, '--assign=x1:a')
    assert.equal(filled.status, 0, filled.stderr)
    const [after] = ledger().merges
    assert.deepEqual([after.unmeasured, after.coordinator.session, after.coordinator.tokens.output, 'replies' in after.coordinator], [undefined, 'S1', 3, false])
    assert.deepEqual(after.packages.map((pkg) => [pkg.name, pkg.tokens?.output ?? null, pkg.requiredFixes, 'requiredFixesUnmeasured' in pkg]), [['a', 20, 4, false], ['b', null, 2, false]])
    assert.deepEqual([after.head, after.covers, after.ci, after.at], [entry.head, entry.covers, entry.ci, entry.at])
    assert.match(cli('--fill=m1', `--session=${sessionFile}`, '--assign=x1:a').stderr, /沒有 unmeasured.transcript\),不覆寫/)
    assert.match(fillMergeEntry(after, { fixes: { c: 1 } }).problems.join(), /沒有「c」這一包/)
  } finally { rmSync(repo, { recursive: true, force: true }) }
})

test('G-21 再送一次時交付物有沒有變(兩面):只改註解 / 引號 / 空白 = 只換寫法;內容真的不同 = 照改;讀不到 = null', () => {
  const ts = { tool: 'Edit', path: '/r/a.ts' }
  assert.equal(workChanged('const a = 1', 'const a = 1 // 已讀規格', ts), false)
  assert.equal(workChanged("const a = 'x'", 'const a = "x"', ts), false)
  assert.equal(workChanged('const a = 1', 'const a = 2', ts), true)
  assert.equal(workChanged("const u = 'http://a/x'", "const u = 'http://a/y'", ts), true, '字串裡的 // 不是註解')
  assert.equal(workChanged('ls -la', 'ls  -la # 只看', { tool: 'Bash' }), false)
  assert.equal(workChanged('git push --force', 'git push', { tool: 'Bash' }), true)
  assert.equal(workChanged(null, 'x', ts), null)
  assert.match(preToolStopsProblems({ h: { blocks: 1, retried: 1, switched: 0, acted: 0, rewordOnly: 0, noReply: 0, fresh: 0, fixed: 0, reworded: 0 } }, 'w').join(''), /要等於 retried/)
})

test('G-04 / G-14 / G-31 草稿帶進來的花費與預算:這台沒有紀錄時用草稿的;兩邊都沒有 → 寫理由,不留空;先記帳後交草稿的預算補得回來', () => {
  const tokens = { input: 1, output: 2, cacheRead: 3, cacheWrite: 4 }
  const agent = (id, role) => ({ id, role, tokens: { ...tokens, total: 10, fresh: 7 }, category: 'tool', models: ['m'], stops: {}, preToolStops: {}, firstAt: '2026-12-22T00:00:00Z', lastAt: '2026-12-22T01:00:00Z', backlog: [] })
  const usage = usageForDraft({ session: 's1', main: agent('s1'), mainCategory: 'tool', agents: [agent('r1', 'review')] })
  assert.deepEqual([usage.roles, usage.perRole.review, usage.tokens.fresh, usage.wallMinutes], [{ implement: 1, review: 1 }, { fresh: 7, total: 10 }, 14, 60])
  assert.ok(!JSON.stringify(usage).includes('"m"'), '模型名稱不寫進草稿')
  const budget = { agents: 1, tokens: 10, wallMinutes: 90, governanceSharePercent: 0 }
  const ledger = { merges: [{ id: 'm1', at: '2026-12-22T01:00:00Z', version: 'v', packages: [{ name: 'p', budget: null, tokens: { ...tokens, total: 10, fresh: 7 }, wallMinutes: 60, over: [], unmeasured: ['budget'] }, { name: 'q', budget: null, tokens: null, unmeasured: ['transcript'], over: [] }] }],
    alignments: [{ version: 'v', packages: [{ pkg: 'p', usage, budget }, { pkg: 'q', usage: { unmeasured: '紀錄已隨那台回收' } }, { pkg: 'r' }] }] }
  const { groups, reasons } = draftUsageOf(ledger, 'v')
  assert.deepEqual([groups.map((g) => g.name), groups[0].judgement.over, reasons.q], [['p'], ['tokens'], '紀錄已隨那台回收'])
  assert.match(reasons.r, /沒帶花費/)
  const { entry } = buildMergeEntry({ id: 'x', at: '2026-12-22T00:00:00Z', version: 'v', groups, usageReasons: reasons, packageNames: ['p', 'q'], requiredFixes: {}, ciRunId: null, ciFirst: null })
  assert.equal(entry.packages[0].tokens.fresh, 14)
  assert.equal(entry.packages[1].tokens, null)
  assert.equal(entry.packages[1].usageUnmeasured, '紀錄已隨那台回收')
  const { next, filled } = fillDraftBudgets(ledger, 'v')
  assert.deepEqual([filled, next.merges[0].packages[0].unmeasured, next.merges[0].packages[0].over, next.merges[0].packages[1].budget], [['m1/p'], [], [], null])
  assert.deepEqual(fillDraftBudgets(next, 'v').filled, [], '補過的不重補')
  assert.deepEqual(fillDraftBudgets(ledger, 'w').filled, [])
  assert.deepEqual(fillDraftBudgets({ ...ledger, merges: ledger.merges.map((m) => ({ ...m, at: '2026-12-21T23:00:00Z' })) }, 'v').filled, [], '更早記的不追補')
})

test('G-04 用指令改檔的分類(兩面):認得出有寫 → 量不到,不當成只讀;存 log、看檔不算寫', () => {
  for (const command of ['git commit -qF msg', 'git -C /repo apply x.patch', "sed -i 's/a/b/' src/a.ts", 'echo x > src/a.ts', 'cat a | tee docs/b.md', "python3 -c \"open('a.json','w')\"", 'node -e "fs.writeFileSync(f, x)"']) assert.equal(bashWritesFiles(command), true, command)
  for (const command of ['git log --grep=commit', 'npm test > /tmp/a.log 2>&1', 'npm test > $S/a.log', 'ls 2>/dev/null', "node -e 'xs.map((x)=>x.y)'", 'sed -n 1,5p a.ts', "awk '$1 > 5' a.txt"]) assert.equal(bashWritesFiles(command), false, command)
  // BL-338:核對者把探針寫在暫存處(先 cd 過去、或 heredoc 內文有 => 與 >)不算改檔;去了 repo、認不出去哪、括號收起來之後照舊算有寫
  for (const command of ["cd /tmp/s && cat > probe.cjs <<'E'\nxs.map((x) => x.y)\nif (a > b.length) go()\nE", 'S=/tmp/s; cd $S/review; node a.mjs > out.txt', 'cd /tmp/s; cd sub && echo 1 > a.txt', "cat > /tmp/s/p.cjs <<'E'\nconst a = b > c.d\nE\nnode /tmp/s/p.cjs", "sed 's/<[^>]*>/ /g' /tmp/s/index.html | head"]) assert.equal(bashWritesFiles(command), false, command)
  for (const command of ['cd /tmp/s; cd /repo && echo x > src/a.ts', 'cd $UNKNOWN && echo x > src/a.ts', '(cd /tmp/s && ls); echo x > src/a.ts', 'cd /tmp/s && echo x > ../../repo/a.ts', 'cd /tmp/s && git -C /repo commit -m x', "bash <<'E'\necho x > src/a.ts\nE", 'echo "it\'s" > src/a.ts; echo \'b\'', "sh -c 'echo x > src/a.ts'", "cd /tmp/s && cat > p.mjs <<'E'\nfs.writeFileSync(f, x)\nE"]) assert.equal(bashWritesFiles(command), true, command)
  // 藏在別的寫法裡的改庫,每一族都要算有寫;同一種寫法、只碰暫存處的不算
  const hidden = {
    'heredoc 或 echo 寫成腳本再執行': ["cat > /tmp/s/x.sh <<'E'\necho x > /repo/a\nE\nbash /tmp/s/x.sh", "cd /tmp/s && cat > x <<'E'\ncd /repo\necho x > a\nE\nsh x", "cat <<'E' > /tmp/s/x\nsed -i s/a/b/ /repo/a\nE\nsource /tmp/s/x", "cat > /tmp/s/x <<'E'\ncp a /repo/a\nE\nchmod +x /tmp/s/x && /tmp/s/x", "cat > /tmp/s/x.sh <<'E'\necho x > src/a.ts\nE", "cat <<'E' | bash\necho x > src/a\nE", "S=/tmp/s; cat > $S/x.txt <<'E'\necho x > src/a\nE\nbash -e $S/x.txt", "echo 'echo x > src/a' > /tmp/x; bash /tmp/x"],
    '搬檔': ['cp /tmp/s/a src/a.ts', 'mv /tmp/s/a /repo/a', 'install -m 644 /tmp/a /repo/bin/a', 'rsync -a /tmp/s/ /repo/src/', 'cp -t /repo/src /tmp/a /tmp/b', 'mv /repo/a /tmp/s/a', 'ls | xargs -I{} cp {} /repo/', "find /tmp/s -name x -exec cp {} /repo/ \\;", 'cp /tmp/a $DEST', 'cd /repo && cp /tmp/a .', 'git mv a b', 'R=/repo; cp /tmp/a $R/a', 'for f in a b; do cp /tmp/$f src/$f; done'],
    'shell 帶 -c,選項黏在一起也算': ["bash -lc 'echo x > src/a.ts'", 'bash -lc "cd /repo && echo x > a"', "bash -eo pipefail -c 'echo x > src/a.ts'", "zsh -lic 'cp /tmp/a src/a'", "env A=1 bash -lc 'echo x > src/a'", 'timeout 60 bash -c "git commit -m x"'],
    '換過資料夾、括號、讀不懂': ['cd /tmp/s && (cd /repo && echo x > a)', '(cd /tmp/s && (cd /repo; echo x > a))', 'cd /tmp/s && (cd $R && echo x > a)', 'cd /tmp/s || cd /repo; echo x > a', 'pushd /tmp/s; popd; echo x > a', 'S=/tmp/s; S=$R; cd $S && echo x > a', 'case $a in x) cd /tmp/s;; esac; echo x > a', 'R=/repo; echo x > $R/a', 'echo $(echo x > src/a)', 'cd /tmp/s | cat; echo x > a', "echo 'unterminated > a", 'npm test > out.log'],
    '產生器、git、刪檔建檔、解壓、行內腳本': [
      "python3 - <<'PY'\nopen('/home/user/repo/a.txt', mode='w').write('x')\nPY", "python3 -c \"import shutil; shutil.copy('/tmp/a','/repo/src/a')\"", "sed --in-place 's/a/b/' src/a.ts", 'git checkout -- src/a.ts', 'git restore --source=HEAD~1 src/a.ts',
      'git reset --hard HEAD~1', 'git merge origin/main', 'git rebase origin/main', 'git stash pop', 'git rm -q src/a.ts',
      'patch -p1 < /tmp/p.diff', 'npm run governance:generate', 'cd /home/user/repo && npm run governance:generate 2>&1 | tail -5', 'node scripts/generators/backlog.mjs --write', 'node scripts/gates/static/merge-point.mjs --apply tmp/a.json',
      'npx prettier --write src/a.ts', 'npx eslint --fix src', 'rm -f src/a.ts', 'touch src/new.ts', 'mkdir -p src/new',
      'truncate -s 0 src/a.ts', 'dd if=/tmp/a of=src/a.ts', "node --input-type=module -e \"import{writeFileSync as w}from'fs';w('src/a.ts','x')\"", "node -e \"require('fs').appendFileSync('src/a.ts','x')\"", "node -e \"require('fs').cpSync('/tmp/a','src/a.ts')\"",
      'curl -sSo src/a.json https://x.y/z', 'curl -sS https://x.y/z -o src/a.json', 'tar -xf /tmp/a.tar -C src', 'unzip -o /tmp/a.zip -d src', 'npx --yes prettier --write src',
      'env A=1 npm run backlog:generate', 'curl -so "$(basename $f)" https://x.y/$f', 'find src -name x | xargs rm', 'git -C /repo restore a',
    ],
  }
  for (const [family, commands] of Object.entries(hidden)) for (const command of commands) assert.equal(bashWritesFiles(command), true, `${family}:${command}`)
  for (const command of [
    "cat > /tmp/s/x.sh <<'E'\ncd /tmp/s && node a > out.txt\nE\nbash /tmp/s/x.sh", "cd /tmp/s && cat > x.sh <<'E'\nnode a > out.txt\nE\nbash x.sh", "cat > /tmp/s/notes <<'E'\necho x > src/a.ts\nE", 'cp src/a.ts /tmp/s/', 'S=/tmp/s; mkdir -p $S && cp -r src $S/src',
    'mv /tmp/s/a /tmp/s/b', 'rsync -a --delete src/ /tmp/s/src/', 'cp -t /tmp/s src/a src/b', 'D=$(mktemp -d); cp src/a $D/ && cd $D && echo x > a', "bash -lc 'npm test > /tmp/a.log'",
    "bash -lc 'cd /tmp/s && echo x > a'", "bash -c 'ls src'", 'cd /tmp/s && (cd sub && echo x > a)', '(cd /tmp/s && echo x > a.txt)', '(cd /repo && ls); cd /tmp/s; echo x > a',
    'npm install', 'grep -n "a > b; cp c d" src/a.ts', "rg 'foo(' src > /tmp/a.txt", '[[ a > b ]] && ls', 'if (( a > 3 )); then ls; fi',
    'git diff > /tmp/s/a.diff; wc -l < /tmp/s/a.diff', 'ls & wait', "# echo x > src/a\nls", 'diff <(cat a) <(cat b)', 'echo $((3 > 2))',
    'for f in a b; do cat $f > /tmp/s/$f; done',
    'rm -rf /tmp/s/a', 'D=$(mktemp -d); mkdir -p $D/x && touch $D/x/a && rm -r $D', 'truncate -s 0 /tmp/s/a.log', 'mkdir -m 700 /tmp/s/d', 'dd if=src/a of=/tmp/s/a',
    'cd /tmp/s && patch -p1 < a.diff', 'patch --dry-run -p1 < /tmp/p', 'tar -tf a.tar', 'tar -xzf a.tgz -C /tmp/s', 'tar -czf /tmp/s/a.tgz src',
    'unzip -l a.zip', 'unzip a.zip -d /tmp/s', 'curl -sS https://x.y/z', 'curl -sSo /dev/null -w "%{http_code}" https://x.y/z', 'curl -fsSL https://x.y -o /tmp/s/z',
    'git merge-base HEAD origin/main', 'git checkout main', 'git stash list', 'git reset -q HEAD~1', 'git merge-tree a b',
    'cd /tmp/s/clone && git checkout -- a && git reset --hard HEAD~1', 'git -C /tmp/s/clone restore a', 'npm run governance:check', 'grep -rn -- --write scripts', 'rg "npm run governance:generate" docs',
    'node scripts/a.mjs --check', "grep -rn 'writeFileSync' scripts", "sed -n '/a/p' src/a.ts", 'echo "rm -rf src"', "python3 -c \"print(open('a', mode='r').read())\"",
    'git log --grep=merge', 'cd /tmp/s && curl -so "$(basename $f)" https://x.y/$f',
  ]) assert.equal(bashWritesFiles(command), false, command)
  assert.deepEqual([categoryOf([], [], true), categoryOf([], [], false), categoryOf(['scripts/a.mjs'], [], true)], ['unknown', 'read-only', 'tool'])
  const tokens = { input: 1, output: 1, cacheRead: 0, cacheWrite: 1, total: 3, fresh: 3 }
  const split = (category) => groupByPackage([{ id: 'a', package: 'p', role: 'implement', tokens, category }, { id: 'b', package: 'p', role: 'review', tokens, category: 'read-only' }])[0].split
  assert.deepEqual([split('unknown'), split('tool')], [null, { product: 0, tool: 3, readOnly: 3 }])
  const line = (command) => JSON.stringify({ type: 'assistant', timestamp: '2026-12-22T00:00:00Z', message: { id: 'm', usage: { input_tokens: 1 }, content: [{ type: 'tool_use', id: 't', name: 'Bash', input: { command } }] } })
  const wrote = (command) => { const acc = createUsageAccumulator(); acc.add(parseTranscriptLine(line(command))); return acc.result().bashWrote }
  assert.deepEqual([wrote('git commit -m x'), wrote('git status')], [true, false])
})

test('G-14 --usage-for 寫出來的花費交件要收(兩面):只交草稿、分類量不到的包照帶花費;分類寫錯形狀照擋', () => {
  const repo = resolve(import.meta.dirname, '../../..')
  const dir = mkdtempSync(join(tmpdir(), 'usage-for-'))
  try {
    const head = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).stdout.trim()
    const draftFile = join(dir, 'draft.json')
    const sessionFile = join(dir, 'S1.jsonl')
    // 只用指令改檔(讀不到檔名),起訖同一個 commit = 庫裡一個檔都沒改
    writeFileSync(sessionFile, `${toolLine('m1', '2026-12-24T08:13:00.000Z', 'Bash', { command: 'git commit -m x' })}\n`)
    writeFileSync(draftFile, JSON.stringify({ changedRange: { base: head, head } }))
    const out = spawnSync(process.execPath, ['--', READBACK_CLI, `--usage-for=${draftFile}`, `--session=${sessionFile}`], { cwd: repo, encoding: 'utf8' })
    assert.equal(out.status, 0, out.stderr)
    const draft = JSON.parse(readFileSync(draftFile, 'utf8'))
    assert.deepEqual([draft.usage.split, draft.usage.tokens.fresh], [null, 61], '分類量不到 ≠ 花費量不到')
    assert.deepEqual(draftShapeProblems(draft, 'p'), [])
    const withSplit = (split) => draftShapeProblems({ ...draft, usage: { ...draft.usage, split } }, 'p').length
    assert.equal(withSplit({ product: 0, tool: 61, readOnly: 0 }), 0)
    for (const bad of [undefined, 'unknown', 0, [], {}, { product: 1, tool: 1 }, { product: -1, tool: 1, readOnly: 0 }, { product: null, tool: null, readOnly: null }]) assert.ok(withSplit(bad) > 0, `分類寫 ${JSON.stringify(bad)} 要擋`)
    // 讀者:花費照算,分類留空(不當成 0)
    const { groups, reasons } = draftUsageOf({ alignments: [{ version: 'v', packages: [{ pkg: 'p', usage: draft.usage }] }] }, 'v')
    const { entry } = buildMergeEntry({ id: 'x', at: '2026-12-24T09:00:00Z', version: 'v', groups, usageReasons: reasons, packageNames: ['p'], requiredFixes: {}, ciRunId: null, ciFirst: null })
    assert.deepEqual([entry.packages[0].tokens.fresh, entry.packages[0].split, reasons], [61, null, {}])
    // 給了開頭沒給結尾 = 算到現在(同一個工作階段接著做下一包,兩段才不會被當成重疊);兩頭都沒給 = 整段、不寫窗;給了結尾照抄
    const windowOf = (...flags) => {
      assert.equal(spawnSync(process.execPath, ['--', READBACK_CLI, `--usage-for=${draftFile}`, `--session=${sessionFile}`, ...flags], { cwd: repo, encoding: 'utf8' }).status, 0)
      return JSON.parse(readFileSync(draftFile, 'utf8')).usage.agents[0]
    }
    assert.match(windowOf('--since=2026-12-24T08:00:00Z'), /^S1#2026-12-24T08:00:00Z\.\.\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d/)
    assert.equal(windowOf(), 'S1')
    assert.equal(windowOf('--since=2026-12-24T08:00:00Z', '--until=2026-12-24T09:00:00Z'), 'S1#2026-12-24T08:00:00Z..2026-12-24T09:00:00Z')
    // 這一包是某一支代理做的(--agents):只算它與它再派出去的;主 session、別包的代理不算。指名的代理不存在 → 不寫,不拿別的數字湊
    mkdirSync(join(dir, 'S1', 'subagents'), { recursive: true })
    for (const [id, meta] of [['a1', {}], ['kid', { parentAgentId: 'a1' }], ['other', {}]]) {
      writeFileSync(join(dir, 'S1', 'subagents', `agent-${id}.jsonl`), `${promptLine('0.1.0-beta.170 p 包:你是實作者')}\n${toolLine(`m-${id}`, '2026-12-24T08:20:00.000Z', 'Bash', { command: 'git commit -m x' })}\n`)
      writeFileSync(join(dir, 'S1', 'subagents', `agent-${id}.meta.json`), JSON.stringify(meta))
    }
    const agentsOf = (...flags) => { windowOf(...flags); const { agents, tokens } = JSON.parse(readFileSync(draftFile, 'utf8')).usage; return [[...agents].sort(), tokens.fresh] }
    assert.deepEqual(agentsOf(), [['S1', 'a1', 'kid', 'other'], 244], '沒指名 = 整個工作階段')
    assert.deepEqual(agentsOf('--agents=a1'), [['a1', 'kid'], 122])
    const before = readFileSync(draftFile, 'utf8')
    for (const flag of ['--agents=a1,nobody', '--agents=,']) assert.equal(spawnSync(process.execPath, ['--', READBACK_CLI, `--usage-for=${draftFile}`, `--session=${sessionFile}`, flag], { cwd: repo, encoding: 'utf8' }).status, 2, flag)
    assert.equal(readFileSync(draftFile, 'utf8'), before)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('G-14 核對報告帶花費(兩面):核對那台寫進報告 → 讀進那一包的核對欄;沒帶、寫壞、記到實作者自己的 → 量不到並指名,不記 0', () => {
  const repo = resolve(import.meta.dirname, '../../..')
  const dir = mkdtempSync(join(tmpdir(), 'review-usage-'))
  try {
    const report = join(dir, 'r.md')
    const sessionFile = join(dir, 'R1.jsonl')
    writeFileSync(sessionFile, [toolLine('m1', '2026-12-24T08:13:00.000Z', 'Read', { file_path: 'a' }), toolLine('m2', '2026-12-24T08:23:00.000Z', 'Read', { file_path: 'a' }), toolLine('m3', '2026-12-24T09:30:00.000Z', 'Read', { file_path: 'a' })].join('\n') + '\n')
    writeFileSync(report, '必修 0 條。\n做多 0 處。\n')
    const run = () => spawnSync(process.execPath, ['--', READBACK_CLI, `--usage-for=${report}`, `--session=${sessionFile}`, '--since=2026-12-24T08:00:00Z', '--until=2026-12-24T09:00:00Z'], { cwd: repo, encoding: 'utf8' })
    assert.equal(run().status, 0)
    const once = readFileSync(report, 'utf8')
    assert.ok(once.startsWith('必修 0 條。\n做多 0 處。\n'), '報告原文一個字都沒動')
    assert.equal(run().status, 0)
    assert.equal(readFileSync(report, 'utf8'), once, '重跑換掉那一行,不會多一行')
    const usage = reviewUsageOf([{ label: 'r.md', text: once }])
    assert.deepEqual([usage.tokens.fresh, usage.wallMinutes, usage.agents], [122, 10, ['R1#2026-12-24T08:00:00Z..2026-12-24T09:00:00Z']], '只算窗裡的兩則')
    assert.equal(homeAgnosticText(usage.agents[0]), usage.agents[0], '識別寫進帳本時不會被換掉')

    // 沒帶、寫兩行、寫壞、寫 0、有一份沒帶 → 量不到並指名那一份
    const line = once.trim().split('\n').at(-1)
    const zero = line.replace(/\d+(?=[,}])/g, '0')
    for (const [text, why] of [['必修 0 條。', /r2\.md:沒帶核對花費/], [`${line}\n${line}`, /寫了 2 行/], [line.replace('"fresh":122', '"fresh":1'), /形狀不對/], [zero, /形狀不對/], [line.replace(/\{.*\}/, '{壞'), /形狀不對/], [`說明:${line}`, /沒帶/], [line.replace(/\{.*\}/, '{"unmeasured":"那台的紀錄已回收"}'), /那台的紀錄已回收/]]) {
      assert.match(reviewUsageOf([{ label: 'r.md', text: once }, { label: 'r2.md', text }]).unmeasured, why)
    }

    // 併進那一包:實作在草稿、核對在報告
    const tokens = { input: 1, output: 2, cacheRead: 3, cacheWrite: 4, total: 10, fresh: 7 }
    const agent = (id, role) => ({ id, role, tokens, category: 'tool', stops: {}, preToolStops: {}, firstAt: '2026-12-24T07:00:00Z', lastAt: '2026-12-24T07:30:00Z', backlog: [] })
    const own = usageForDraft({ session: 'I1', main: agent('I1'), mainCategory: 'tool', agents: [] })
    const withSub = usageForDraft({ session: 'I2', main: agent('I2'), mainCategory: 'tool', agents: [agent('sub', 'review')] })
    const none = { unmeasured: 'r.md:沒帶核對花費(核對那一台沒對報告跑 --usage-for)' }
    const budget = { agents: 2, tokens: 100, wallMinutes: 90, governanceSharePercent: 0 }
    const rows = [
      { pkg: 'both', usage: own, budget, review: { reports: 1, overreach: 0, usage } },
      { pkg: 'bare', usage: own, review: { reports: 1, overreach: 0, usage: none } },
      { pkg: 'old', usage: own, review: { reports: 1, overreach: 0 } },
      { pkg: 'self', usage: own, review: { reports: 1, overreach: 0, usage: { ...usage, agents: ['I1#a..b'] } } },
      { pkg: 'coord', usage: own, review: { reports: 1, overreach: 0, usage: { ...usage, agents: ['C1#a..b'] } } },
      { pkg: 'sub', usage: withSub, review: { reports: 1, overreach: 0, usage: none } },
      { pkg: 'only', review: { reports: 1, overreach: 0, usage } },
      { pkg: 'noreport', usage: own, review: { reports: 0, overreach: null, reason: '沒有規格核對報告' } },
    ]
    const ledger = { merges: [], alignments: [{ version: 'v', packages: rows }] }
    const packageNames = rows.map((row) => row.pkg)
    const draft = draftUsageOf(ledger, 'v')
    const { groups, reasons } = addReviewUsage({ groups: draft.groups, ledger, version: 'v', packageNames, coordinatorSession: 'C1' })
    const { entry } = buildMergeEntry({ id: 'x', at: '2026-12-24T10:00:00Z', version: 'v', groups, usageReasons: draft.reasons, reviewReasons: reasons, packageNames, requiredFixes: Object.fromEntries(packageNames.map((name) => [name, 0])), ciRunId: null, ciFirst: null })
    const got = Object.fromEntries(entry.packages.map((pkg) => [pkg.name, pkg]))
    assert.deepEqual([got.both.roles, got.both.perRole.implement.fresh, got.both.perRole.review.fresh, got.both.tokens.fresh, got.both.split, got.both.over], [{ implement: 1, review: 1 }, 7, 122, 129, { product: 0, tool: 7, readOnly: 122 }, ['tokens']])
    for (const name of ['bare', 'old', 'self', 'coord']) assert.deepEqual([got[name].roles.review, got[name].perRole.review, got[name].tokens.fresh, typeof got[name].reviewUnmeasured], [null, null, 7, 'string'], `${name}:量不到,不記 0`)
    assert.match(got.self.reviewUnmeasured, /分不出/)
    assert.deepEqual([got.sub.roles.review, got.sub.perRole.review.fresh, got.sub.reviewUnmeasured], [1, 7, undefined], '同一個工作階段讀到的核對代理不重算')
    assert.deepEqual([got.only.roles, got.only.tokens.fresh, typeof got.only.usageUnmeasured, got.only.preToolStops], [{ implement: 0, review: 1 }, 122, 'string', undefined], '只讀到核對:實作照舊寫量不到')
    assert.deepEqual([got.noreport.roles.review, got.noreport.reviewUnmeasured], [0, undefined], '沒有核對報告 = 沒人核對,0 是真的')
    const problems = (pkg) => validateLedger({ schemaVersion: 1, merges: [{ ...entry, packages: [pkg] }] }).filter((line) => line.includes('Unmeasured'))
    for (const pkg of entry.packages) assert.deepEqual(problems(pkg), [], pkg.name)
    assert.equal(problems({ ...got.bare, roles: { implement: 1, review: 1 } }).length, 1, '讀到核對代理又寫量不到 → 擋')
    assert.equal(problems({ ...got.bare, perRole: { ...got.bare.perRole, review: { fresh: 0, total: 0 } } }).length, 1, '量不到卻記 0 → 擋')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('G-14 記帳真的把核對花費併進去(真 git、真 CLI):帶了 → 數字;沒帶 → 理由,不記 0', () => {
  const repo = mkdtempSync(join(tmpdir(), 'token-readback-review-'))
  assert.ok(repo && repo.length > 5, 'mkdtemp 沒拿到目錄')
  try {
    const git = (...args) => { const out = spawnSync('git', ['-c', 'user.email=t@example.invalid', '-c', 'user.name=t', ...args], { cwd: repo, encoding: 'utf8' }); assert.equal(out.status, 0, out.stderr) }
    const commit = (file) => { writeFileSync(join(repo, file), `${file}\n`); git('add', '-A'); git('commit', '-qm', file) }
    git('init', '-q', '-b', 'main'); commit('base.txt'); git('update-ref', 'refs/remotes/origin/main', 'HEAD')
    git('switch', '-qc', 'stage'); git('switch', '-qc', 'pkg/a'); commit('a.txt'); git('switch', '-q', 'stage'); git('merge', '-q', '--no-ff', '-m', '合 a 包', 'pkg/a')
    const tokens = { input: 1, output: 2, cacheRead: 3, cacheWrite: 4, total: 10, fresh: 7 }
    const own = (id) => ({ agents: [id], tokens, wallMinutes: 5, roles: { implement: 1, review: 0 }, perRole: { implement: { fresh: 7, total: 10 }, review: { fresh: 0, total: 0 } }, split: { product: 0, tool: 7, readOnly: 0 }, stops: {}, preToolStops: {} })
    const ledgerFile = join(repo, 'ledger.json')
    const sessionFile = join(repo, 'C1.jsonl')
    writeFileSync(sessionFile, `${toolLine('m1', '2026-12-24T08:13:00.000Z', 'Read', { file_path: 'a' })}\n`)
    writeFileSync(ledgerFile, JSON.stringify({ schemaVersion: 1, merges: [], alignments: [{ version: '9.9.9', packages: [
      { pkg: 'a', usage: own('I1'), review: { reports: 1, overreach: 0, usage: { agents: ['R1'], tokens, wallMinutes: 3 } } },
      { pkg: 'b', usage: own('I2'), review: { reports: 1, overreach: 0, usage: { unmeasured: 'r.md:沒帶核對花費' } } },
    ] }] }))
    const out = spawnSync(process.execPath, ['--', READBACK_CLI, `--ledger=${ledgerFile}`, `--session=${sessionFile}`, '--record=m1', '--version=9.9.9', '--packages=a,b', '--required-fixes=a:0,b:0', '--ci-run=7', '--ci-first=success'], { cwd: repo, encoding: 'utf8' })
    assert.equal(out.status, 0, out.stderr)
    const [a, b] = JSON.parse(readFileSync(ledgerFile, 'utf8')).merges[0].packages
    assert.deepEqual([a.roles, a.perRole.review, a.tokens.fresh, a.reviewUnmeasured], [{ implement: 1, review: 1 }, { fresh: 7, total: 10 }, 14, undefined])
    assert.deepEqual([b.roles, b.perRole.review, b.tokens.fresh, b.reviewUnmeasured], [{ implement: 1, review: null }, null, 7, 'r.md:沒帶核對花費'])
  } finally { rmSync(repo, { recursive: true, force: true }) }
})

test('G-14 同一個工作階段連做兩包、各算一段(兩面):識別帶時間窗,帳本不互減;同一包重記只算一次', () => {
  const tokens = { input: 1, output: 2, cacheRead: 3, cacheWrite: 4, total: 10, fresh: 7 }
  const main = { tokens, stops: {}, preToolStops: {}, firstAt: null, lastAt: null }
  const usage = (window) => usageForDraft({ session: 'S1', main, mainCategory: 'tool', agents: [], window })
  const [a, b] = [usage({ since: '2026-12-24T07:00:00Z', until: '2026-12-24T07:30:00Z' }), usage({ since: '2026-12-24T07:30:00Z', until: '2026-12-24T08:00:00Z' })]
  assert.deepEqual(usage({ since: null, until: null }).agents, ['S1'], '沒給窗的照舊')
  const merge = (id, at, ...usages) => ({ id, at, version: 'v', coordinator: { session: 'C1', since: null, until: at, tokens }, packages: usages.map((row, i) => ({ name: `p${i}`, ...row, backlog: [] })) })
  const minus = (merges) => countLedgerReadings(merges).filter((row) => row.kind === 'package').map((row) => row.minus.length)
  assert.deepEqual(minus([merge('m1', '2026-12-24T09:00:00Z', a, b)]), [0, 0])
  assert.deepEqual(minus([merge('m1', '2026-12-24T09:00:00Z', { ...a, agents: ['S1'] }, { ...b, agents: ['S1'] })]), [0, 1], '對照組:識別不帶窗 → 第二包減掉第一包')
  assert.deepEqual(minus([merge('m1', '2026-12-24T09:00:00Z', a), merge('m2', '2026-12-24T10:00:00Z', a)]), [0, 1], '同一包重記只算一次')
})

test('G-14 時間段有重疊(各面都量):包住 → 取代;只重疊一部分 → 量不到;不重疊 → 各算各的;從頭累計的照套草稿那一刻收尾', () => {
  const tokens = { input: 1, output: 2, cacheRead: 3, cacheWrite: 4, total: 10, fresh: 7 }
  const T = (clock) => `2026-12-24T${clock}:00Z`
  const id = (from, to, session = 'S1') => windowedId(session, { since: from && T(from), until: to && T(to) })
  const merge = (name, at, ...agents) => ({ id: name, at: T(at), version: 'v', coordinator: { session: 'C1', since: null, until: T(at), tokens }, packages: agents.map((ids, i) => ({ name: `p${i}`, agents: ids, tokens, backlog: [] })) })
  const read = (...merges) => countLedgerReadings(merges).filter((row) => row.kind === 'package').map((row) => (row.unclear ? '量不到' : row.gap ? '空檔' : row.minus.length))
  assert.deepEqual(read(merge('m1', '09:00', [id('07:00', '07:30')]), merge('m2', '10:00', [id('07:00', '08:00')])), [0, 1], '同一包再交一次,開工一樣、交件較晚')
  assert.deepEqual(read(merge('m1', '09:00', [id('07:00', '08:00')], [id('07:30', '08:30')])), [0, '量不到'], '兩包交錯做')
  assert.deepEqual(read(merge('m1', '09:00', [id('07:00', '08:30')], [id('07:30', '08:00')])), [0, '量不到'], '後一筆整段在前一筆裡')
  assert.deepEqual(read(merge('m1', '09:00', [id('08:00', '08:30')], [id('07:00', '07:30')])), [0, 0], '記的順序跟做的順序相反,照樣不重疊')
  assert.deepEqual(read(merge('m1', '09:00', [id('07:00', '07:30'), id('08:00', '08:20', 'R1')], [id('07:30', '08:00'), id('08:10', '08:40', 'R1')])), [0, '量不到'], '同一個人同時核兩包')
  assert.deepEqual(read(merge('m1', '09:00', [id('07:00', '07:30')]), merge('m2', '10:00', [id('07:00', '07:30'), id('08:00', '08:20', 'R1')])), [0, 1], '同一包後來才補上核對')
  assert.deepEqual(read(merge('m1', '07:00', ['S1'], [id('07:30', '08:00')]), merge('m2', '10:00', ['S1'])), [0, 0, 2], '從頭累計的包住前面每一段')
  assert.deepEqual(read(merge('m1', '09:00', ['S1'], [id('07:30', '08:00')])), [0, '量不到'], '從頭累計的不知道讀到哪一刻 → 不猜')
  const ledger = { alignments: [{ version: 'v', packages: [{ pkg: 'a', at: T('07:10'), usage: { agents: ['S1'], tokens } }, { pkg: 'b', at: T('08:10'), usage: { agents: [id('07:30', '08:00')], tokens } }] }] }
  assert.deepEqual(draftUsageOf(ledger, 'v').groups.map((row) => row.agents), [[id(null, '07:10')], [id('07:30', '08:00')]])
  assert.deepEqual(read(merge('m1', '09:00', ...draftUsageOf(ledger, 'v').groups.map((row) => row.agents))), [0, 0], '同一格:收尾記的是套草稿那一刻 → 分得開')
  const line = (label, ...agents) => ({ label, text: withReviewUsageLine('# x\n', { agents, tokens, wallMinutes: 1 }) })
  assert.match(reviewUsageOf([line('a.md', id('07:00', '08:00')), line('b.md', id('07:30', '08:30'))]).unmeasured, /^a\.md、b\.md:.*時間重疊/)
  const twice = reviewUsageOf([line('a.md', id('07:00', '08:00')), line('b.md', id('07:00', '08:00'))])
  assert.deepEqual([twice.tokens?.fresh, twice.wallMinutes, twice.agents], [7, 1, [id('07:00', '08:00')]], '同一段核對寫進兩份報告 → 只算一次')
  const later = { ...tokens, input: 5, total: 14, fresh: 11 }
  assert.match(reviewUsageOf([line('a.md', 'S1'), { label: 'b.md', text: withReviewUsageLine('# x\n', { agents: ['S1'], tokens: later, wallMinutes: 2 }) }]).unmeasured, /時間重疊/, '兩份都記整個工作階段、讀的時刻不同')
  assert.equal(reviewUsageOf([line('a.md', id('07:00', '08:00')), line('b.md', id('08:00', '08:30')), line('c.md', id('07:00', '08:00', 'R1'))]).tokens.fresh, 21, '頭尾相接、不同的人 → 照加')
})

test('G-14 花費補不回的理由(兩面):沒讀到實作的收,量到的、沒理由的、不存在的、要改寫舊理由的都不寫', () => {
  const tokens = { input: 1, output: 2, cacheRead: 3, cacheWrite: 4 }
  const ledger = { merges: [{ id: 'm1', packages: [{ name: 'none', tokens: null }, { name: 'review', tokens, roles: { implement: 0, review: 1 } }, { name: 'full', tokens, roles: { implement: 1, review: 0 } }] }] }
  const good = noteUsageUnmeasured(ledger, ['m1/none,m1/review:那台的紀錄已回收'])
  assert.deepEqual([good.problems, good.noted, good.next.merges[0].packages.map((pkg) => pkg.usageUnmeasured)], [[], ['m1/none', 'm1/review'], ['那台的紀錄已回收', '那台的紀錄已回收', undefined]])
  assert.deepEqual(good.next.merges[0].packages.map((pkg) => pkg.tokens), [null, tokens, tokens], '數字不動')
  assert.deepEqual(noteUsageUnmeasured(good.next, ['m1/none:那台的紀錄已回收']).noted, [], '寫過的不重寫')
  const bad = (ledgerIn, note) => noteUsageUnmeasured(ledgerIn, [note]).problems.join('')
  assert.match(bad(ledger, 'm1/full:那台的紀錄已回收'), /已經量到/)
  assert.match(bad(ledger, 'm1/none:短'), /至少 6 個字/)
  assert.match(bad(ledger, 'm9/none:那台的紀錄已回收'), /帳本沒有/)
  assert.match(bad(good.next, 'm1/none:換一個別的理由'), /不覆寫/)
})

test('BL-338 先記帳、後套草稿:花費事後從 alignments 補(兩面)—— 量到的、同版同名已有一筆的不動;補分類要 token 與代理逐字相同', () => {
  const tokens = { input: 1, output: 2, cacheRead: 3, cacheWrite: 4, total: 10, fresh: 7 }
  const usage = { agents: ['s-other'], tokens, wallMinutes: 5, roles: { implement: 1, review: 0 }, perRole: { implement: { fresh: 7, total: 10 }, review: { fresh: 0, total: 0 } }, split: { product: 0, tool: 7, readOnly: 0 }, stops: {}, preToolStops: {}, preToolNotRun: null }
  const empty = (name, extra = {}) => ({ name, agents: [], tokens: null, wallMinutes: null, roles: null, perRole: null, split: null, backlog: [], models: [], stops: {}, budget: null, over: [], unmeasured: ['transcript'], requiredFixes: 2, returns: 1, ...extra })
  const measured = { ...empty('kept'), agents: ['s1'], tokens: { ...tokens, output: 9 }, roles: { implement: 1, review: 0 } }
  const ledger = {
    merges: [{ id: 'm0', version: 'v0', packages: [empty('BL-12-x')] }, { id: 'm1', version: 'v1', packages: [empty('BL-12-x'), measured, empty('noted', { usageUnmeasured: '那台的紀錄已回收' }), empty('blind'), empty('gone', { usageUnmeasured: '那台的紀錄已回收' })] }, { id: 'm2', version: 'v1', packages: [empty('BL-12-x'), empty('kept')] }],
    alignments: [{ version: 'v1', packages: [...['BL-12-x', 'kept', 'noted', 'lost'].map((pkg) => ({ pkg, at: '2026-12-31T00:00:00Z', usage })), { pkg: 'blind', at: '2026-12-31T00:00:00Z' }] }],
  }
  const { next, filled, left } = fillDraftUsage(ledger, 'v1')
  assert.deepEqual([filled, left], [['m1/BL-12-x', 'm1/noted'], ['lost']], '同一份花費只補第一筆;草稿有花費、沒有任何一筆合回點的包點名')
  const [pkg, kept, noted, blind, gone] = next.merges[1].packages
  assert.deepEqual([pkg.tokens, pkg.split, pkg.backlog, pkg.unmeasured, pkg.requiredFixes, pkg.returns], [tokens, usage.split, ['BL-12'], ['budget'], 2, 1], '必修數與退回重做不動')
  assert.deepEqual([kept, next.merges[2], next.merges[0]], [measured, ledger.merges[2], ledger.merges[0]])
  assert.deepEqual([noted.tokens, 'usageUnmeasured' in noted, gone], [tokens, false, ledger.merges[1].packages[4]], '寫過補不回、草稿後來帶來的以量到的為準;沒帶來的理由留著')
  assert.match(blind.usageUnmeasured, /沒帶花費/, '草稿沒帶花費的寫理由,不留空')
  assert.deepEqual(fillDraftUsage(next, 'v1').filled, [], '重跑不再補')
  // 核對花費跟 --record 走同一支:報告沒帶 → 量不到並寫理由(不是 0);帶了 → 加進核對那一格;核對者本來就讀到 → 不動
  const withReview = (review, roles = usage.roles) => fillDraftUsage({ merges: [{ id: 'm1', version: 'v1', packages: [empty('p')] }], alignments: [{ version: 'v1', packages: [{ pkg: 'p', at: '2026-12-31T00:00:00Z', usage: { ...usage, roles }, review }] }] }, 'v1').next.merges[0].packages[0]
  const blank = withReview({ reports: 1, usage: { unmeasured: '../x/r.md:沒帶核對花費' } })
  assert.deepEqual([blank.tokens, blank.roles.review, blank.perRole.review, blank.reviewUnmeasured], [tokens, null, null, 'r.md:沒帶核對花費'], '報告只留檔名')
  const both = withReview({ reports: 1, usage: { agents: ['R1'], tokens, wallMinutes: 3 } })
  assert.deepEqual([both.tokens.fresh, both.roles, both.perRole.review.fresh, both.split.readOnly, 'reviewUnmeasured' in both], [14, { implement: 1, review: 1 }, 7, 7, false])
  assert.deepEqual([withReview({ reports: 1, usage: { unmeasured: 'r.md:沒帶核對花費' } }, { implement: 1, review: 1 }).roles.review, withReview({ reports: 0 }).roles.review], [1, 0], '讀到的照舊、沒有報告的照舊是 0')
  const gap = { merges: [{ id: 'm1', version: 'v1', packages: [{ ...measured, split: null }] }] }
  const group = { name: 'kept', agents: ['s1'], tokens: measured.tokens, split: { product: 0, tool: 0, readOnly: 7 }, errors: [] }
  const splitOf = (change) => fillSplits(gap, () => [{ ...group, ...change }])
  assert.deepEqual([splitOf({}).filled, splitOf({}).next.merges[0].packages[0].split], [['m1/kept'], group.split])
  // 只讀到核對那一支:補出來的「產品類 0」是沒讀到實作 → 不補;--record 也一樣不寫
  const reviewOnly = { implement: 0, review: 1 }
  assert.deepEqual(fillSplits({ merges: [{ ...gap.merges[0], packages: [{ ...measured, split: null, roles: reviewOnly }] }] }, () => [group]).filled, [])
  const recorded = (roles, name = 'kept') => buildMergeEntry({ groups: [{ ...group, name, roles, perRole: null, models: [], stops: {}, backlog: [], judgement: { over: [], unmeasured: [] }, budget: null, wallMinutes: 1 }], packageNames: [name], requiredFixes: { [name]: 0 } }).entry.packages[0].split
  assert.deepEqual([recorded(reviewOnly), recorded({ implement: 1, review: 1 })], [null, group.split])
  // 每版目標覆蓋核對那一包本來就只有核對者 → 照補、照記
  const goal = { ...measured, name: GOAL_REVIEW_PACKAGE, split: null, roles: reviewOnly }
  assert.deepEqual(fillSplits({ merges: [{ ...gap.merges[0], packages: [goal] }] }, () => [{ ...group, name: GOAL_REVIEW_PACKAGE }]).filled, [`m1/${GOAL_REVIEW_PACKAGE}`])
  assert.deepEqual(recorded(reviewOnly, GOAL_REVIEW_PACKAGE), group.split)
  for (const change of [{ tokens: { ...measured.tokens, output: 8 } }, { agents: ['s1', 's2'] }, { split: null }, { errors: ['讀不到'] }]) assert.deepEqual(splitOf(change).filled, [], JSON.stringify(change))
})

test('G-21 / G-05 有沒有載入檢查(兩面):紀錄不寫是哪一支檢查時,擋下帶本 repo 的標籤就是載入過;沒標籤的、一次都沒擋的不當成載入', () => {
  const at = (n) => `2026-12-31T00:0${n}:00.000Z`
  const summary = JSON.stringify({ type: 'system', subtype: 'stop_hook_summary', timestamp: at(1), hookInfos: [{ command: 'command hook', durationMs: 12 }] })
  const block = (text, uuid) => JSON.stringify({ type: 'user', isMeta: true, uuid, timestamp: at(2), message: { role: 'user', content: `Stop hook feedback:\n${text}` } })
  const runs = (...lines) => { const acc = createUsageAccumulator(); for (const line of lines) acc.add(parseTranscriptLine(line)); return acc.result().contextParts.stopRuns }
  assert.equal(runs(summary), 0, '認不出是哪一支 → 不當成載入')
  assert.equal(runs(summary, block('[stop:M6] 擋下', 'u1')), 1)
  assert.equal(runs(summary, block('[stop:M6] 擋下', 'u1'), block('[stop:M6] 擋下', 'u1'), block('[stop:M13] 擋下', 'u2')), 2, '同一則不重算')
  assert.equal(runs(summary, block('別家的檢查擋下', 'u3')), 0, '沒有標籤分不出是誰擋的')
  assert.deepEqual(['loaded', 'unknown'].map((state) => preToolNotRunOf(state, { guarded: 9, hookFailed: 0 })), [0, null], '認得出載入,「沒啟動幾次」才有數')
})

test('G-22 被取消的那一輪單獨列(兩面):不算輪數、不算紅、不算量到;範圍還沒收 = pending', () => {
  const run = (id, conclusion, at) => ({ id, event: 'pull_request', status: 'completed', conclusion, created_at: at, run_attempt: 1, head_sha: 'a' })
  const cut = run(1, 'cancelled', '2026-12-22T00:00:00Z')
  const event = 'pull_request'
  const only = countCiRounds([cut], { event, closed: true })
  assert.deepEqual([only.state, only.rounds, only.cancelled], ['cancelled', null, ['1']])
  assert.deepEqual(roundsReadProblems(only, null, 'x'), [])
  assert.equal(countCiRounds([cut], { event }).state, 'pending')
  const both = countCiRounds([cut, run(2, 'success', '2026-12-22T01:00:00Z')], { event })
  assert.deepEqual([both.state, both.rounds, both.cancelled], ['measured', 1, ['1']])
  assert.equal(countCiRounds([], { event, closed: true }).state, 'unmeasured')
  assert.ok(!('cancelled' in countCiRounds([run(2, 'success', '2026-12-22T01:00:00Z')], { event })))
})

test('G-22 舊筆回填(真 git + 假 GitHub):head 已不在現在這條分支 → 用那一輪所屬 PR 最後的 commit 當尾端;夾著的新合回、別的 workflow、找不到 PR、兩筆共用、首輪對不上都不猜', () => {
  const repo = mkdtempSync(join(tmpdir(), 'token-readback-past-'))
  assert.ok(repo && repo.length > 5, 'mkdtemp 沒拿到目錄')
  try {
    const sh = (...args) => spawnSync('git', ['-c', 'user.email=t@example.invalid', '-c', 'user.name=t', ...args], { cwd: repo, encoding: 'utf8' })
    const git = (args) => { const out = sh(...args); return { ok: out.status === 0, stdout: out.stdout || '' } }
    const commit = (file, message) => { writeFileSync(join(repo, file), `${file}\n`); assert.equal(sh('add', '-A').status, 0); assert.equal(sh('commit', '-qm', message).status, 0); return sh('rev-parse', 'HEAD').stdout.trim() }
    const merged = (name) => commit(`${name}.txt`, `合 ${name} 包\n\n${MERGE_PACKAGE_TRAILER}: ${name}`)
    assert.equal(sh('init', '-q', '-b', 'main').status, 0)
    commit('base.txt', 'base')
    assert.equal(sh('update-ref', 'refs/remotes/origin/main', 'HEAD').status, 0)
    assert.equal(sh('switch', '-qc', 'old').status, 0)
    const [cover, early, head, fix, between, last, lastFix] = [merged('a'), commit('e.txt', '先推一次'), commit('h.txt', '合回點 a'), commit('f.txt', '修 CI 紅'), merged('b'), commit('l.txt', '合回點 b'), commit('m.txt', '修 b')]
    assert.equal(sh('switch', '-q', 'main').status, 0)
    commit('now.txt', '現在的分支沒有那段歷史')
    const at = (minute) => `2026-12-01T00:${String(minute).padStart(2, '0')}:00Z`
    const run = (id, sha, minute, conclusion, extra = {}) => ({ id, head_sha: sha, head_branch: 'old', path: '.github/workflows/ci.yml', event: 'pull_request', status: 'completed', conclusion, run_attempt: 1, created_at: at(minute), ...extra })
    const runs = [run(1, early, 1, 'failure'), run(2, head, 2, 'failure'), run(3, fix, 3, 'success'), run(4, between, 4, 'failure'), run(5, last, 5, 'failure'), run(6, lastFix, 6, 'failure'), run(7, early, 1, 'cancelled')]
    const other = [run(8, head, 2, 'failure', { path: '.github/workflows/release.yml' }), run(9, head, 59, 'failure')]
    const pull = { number: 7, state: 'closed', created_at: at(0), closed_at: at(10), head: { sha: lastFix } }
    const batchOf = (pulls) => (paths) => paths.map((path) => {
      const reply = (body) => (body ? { ok: true, code: 200, text: JSON.stringify(body) } : { ok: false, code: 404, text: '' })
      const id = /actions\/runs\/(\d+)$/.exec(path)?.[1]
      if (id) return reply([...runs, ...other].find((item) => String(item.id) === id))
      if (/actions\/jobs\/77$/.test(path)) return reply({ id: 77, run_id: 2 })
      if (path.includes('/pulls?')) return reply(pulls)
      const sha = /head_sha=([0-9a-f]{40})/.exec(path)?.[1]
      const list = sha ? runs.filter((item) => item.head_sha === sha) : path.includes('branch=old') ? runs : null
      return reply(list && { total_count: list.length, workflow_runs: list })
    })
    const merge = (runId, over = {}) => ({ id: `m${runId}`, version: 'v', head, covers: [cover], ci: { runId: String(runId), firstReadback: 'failure', rounds: null, firstFailures: { state: 'measured' } }, ...over })
    const io = { repository: 'o/r', git, githubBatch: batchOf([pull]) }
    const a = readMergeRounds(merge(2), io)
    assert.deepEqual([a.state, a.rounds, a.green, a.closed, a.pull, a.runs.map((row) => row.id)], ['measured', 2, true, true, 7, ['2', '3']], '範圍到下一個合回為止;夾在中間自己帶新合回的那一次(run 4)不算進來')
    assert.deepEqual(a.earlier.map((row) => row.id), ['1'], '同一批合回在 head 之前就讀回過的另記;被取消的 run 7 不算')
    const b = readMergeRounds(merge(5, { head: last, covers: [between] }), io)
    assert.deepEqual([b.rounds, b.green, b.closed, b.earlier.map((row) => row.id)], [2, false, true, ['4']], 'PR 關了 = 範圍收了,還沒綠照實記')
    assert.equal(readMergeRounds(merge(5, { head: last, covers: [between] }), { ...io, githubBatch: batchOf([{ ...pull, state: 'open', closed_at: null }]) }).state, 'pending', '對照組:PR 還開著、還沒綠 → 還沒收')
    assert.deepEqual([readMergeRounds(merge(77), io).runOfJob, readMergeRounds(merge(77), io).rounds], ['2', 2], '記成 job 編號 → 換回它所屬的那一輪')
    const reason = (item, over = {}) => { const value = readMergeRounds(item, { ...io, ...over }); assert.deepEqual([value.state, value.rounds], ['unmeasured', null]); return value.reason }
    assert.match(reason(merge(404)), /兩邊都讀不到/)
    assert.match(reason(merge(8)), /release\.yml 的輪,不是 ci\.yml/)
    assert.match(reason(merge(9)), /任何一個 PR 開著的期間/)
    assert.match(reason(merge(2), { githubBatch: batchOf([{ ...pull, head: { sha: 'f'.repeat(40) } }]) }), /不在這台/)
    assert.match(reason(merge(1, { head: last, covers: [between] }), { otherHeads: [head] }), /隔著別的合回點/)
    assert.match(reason(merge(3, { head: fix })), /記的 runId 不是首輪那一輪/, '首輪記 failure、記的那一輪是綠的 → 會少算,不記 1 輪')
    assert.equal(readMergeRounds(merge(3, { head: fix, ci: { runId: '3', firstReadback: 'success', rounds: null } }), io).rounds, 1, '對照組:首輪本來就記 success → 1 輪')
    // --record 那條路:首輪結論要跟著交進去(少交 = 手填的正確輪數被算出來的 1 輪蓋掉)
    const recorded = (first) => readMergeRounds(recordRoundsTarget({ head: fix, covers: [cover], args: { 'ci-run': 3, ...(first ? { 'ci-first': first } : {}) } }), io)
    assert.deepEqual([recorded('failure').state, recorded('failure').rounds, recorded('success').rounds], ['unmeasured', null, 1])
    assert.match(readFileSync(READBACK_CLI, 'utf8'), /ciRoundsRead = readRounds\(recordRoundsTarget\(/, '寫入者真的用這一支')
    // 帳本:手填的不動、讀到過缺 earlier 的只補那一欄、兩筆共用同一輪 → 兩筆都不猜、再跑一次不寫
    const hand = merge(2, { id: 'hand', version: 'w', ci: { runId: '999', firstReadback: 'failure', rounds: 3 } })
    const { earlier: _earlier, ...plain } = b
    const partial = merge(5, { id: 'partial', head: last, covers: [between], ci: { runId: '5', firstReadback: 'failure', rounds: 2, roundsRead: plain } })
    const read = (item) => readMergeRounds(item, io)
    const once = backfillRounds({ merges: [merge(2), hand, partial] }, read)
    assert.deepEqual([once.filled, once.kept, once.next.merges[1]], [['m2', 'partial'], ['hand'], hand])
    assert.deepEqual([once.next.merges[2].ci.rounds, once.next.merges[2].ci.roundsRead.earlier.length], [2, 1])
    assert.deepEqual(Object.keys(once.next.merges[0].ci), ['runId', 'firstReadback', 'rounds', 'roundsRead', 'firstFailures'], '只動 rounds / roundsRead,其餘欄位照舊')
    assert.deepEqual([backfillRounds(once.next, read).filled, backfillRounds({ merges: [merge(2)] }, read, { version: 'w' }).filled], [[], []], '再跑一次不寫;--version 只補那一版')
    const shared = backfillRounds({ merges: [merge(2), merge(2, { id: 'twin' })] }, read)
    for (const item of shared.next.merges) assert.match(`${item.ci.rounds} ${item.ci.roundsRead.reason}`, /^null run 2 也算在合回點「(twin|m2)」/)
    assert.deepEqual(roundsReadProblems(a, 2, 'x'), [])
    assert.equal(roundsReadProblems({ ...a, earlier: a.runs }, 2, 'x').length, 1, '同一輪同時寫在 runs 與 earlier → 紅')
    assert.deepEqual(earlierRounds({ runs, merge: merge(2, { covers: [] }), shas: [], has: () => true }), [], '沒有合回可對 → 不算')
    // 祖先一次讀完再查,答案要跟逐對問 git 一樣(含讀不到的 commit)
    const has = ancestryOf(io.git)
    const all = [cover, head, fix, last, between, 'f'.repeat(40)]
    for (const x of all) for (const y of all) assert.equal(has(x, y), x === y || io.git(['merge-base', '--is-ancestor', x, y]).ok, `${x} → ${y}`)
    assert.ok(has(cover, last) && !has(last, cover), '對照組:兩個方向答案不同')
  } finally { rmSync(repo, { recursive: true, force: true }) }
})

test('合回點帳本只有一種排版(兩面):每包每欄一行、更深的收成一行;每個寫入處都走 ledgerText', () => {
  const sample = { schemaVersion: 1, merges: [{ id: 'm', packages: [{ name: 'a', tokens: { input: 1, output: [2, 3] }, roles: {} }] }], promises: [] }
  assert.equal(ledgerText(sample), `{
  "schemaVersion": 1,
  "merges": [
    {
      "id": "m",
      "packages": [
        {
          "name": "a",
          "tokens": {"input":1,"output":[2,3]},
          "roles": {}
        }
      ]
    }
  ],
  "promises": []
}
`)
  for (const [file, target, writers] of [[READBACK_CLI, 'ledgerFile', 9], [resolve(import.meta.dirname, '../../gates/static/merge-point.mjs'), 'join(repo, MERGE_POINT_LEDGER_PATH)', 1]]) {
    const calls = readFileSync(file, 'utf8').split(`writeFileSync(${target}, `).slice(1)
    assert.equal(calls.length, writers, '寫入處的數目變了:新的那一處也要走 ledgerText,再改這個數')
    assert.deepEqual(calls.filter((call) => !call.startsWith('ledgerText(')).map((call) => call.split('\n')[0]), [], '這幾處自己排版')
  }
})

test('G-22 退回重做幾次(兩面):草稿或 --returns 有寫才有數;沒寫、舊草稿、寫 0 卻有必修都記量不到並寫理由', () => {
  const row = (pkg, returns, at = '2026-12-22T02:00:00Z') => ({ pkg, at, ...(returns ? { returns } : {}) })
  const ledger = { merges: [{ id: 'm1', version: 'v', at: '2026-12-22T01:00:00Z', packages: [{ name: 'again' }, { name: 'stale' }] }],
    alignments: [{ version: 'v', packages: [row('two', { count: 2 }), row('zero', { count: 0 }), row('late', { count: 0 }), row('none'), row('why', { unmeasured: '交件紀錄已回收' }), row('again', { count: 1 }), row('stale', { count: 1 }, '2026-12-22T00:30:00Z'), row('flag', { count: 0 })] }] }
  const names = ['two', 'zero', 'late', 'none', 'why', 'again', 'stale', 'flag', 'absent']
  const out = packageReturnsOf({ ledger, version: 'v', packageNames: names, counts: { flag: 3 }, requiredFixes: { late: 2, two: 4 } })
  assert.deepEqual(names.map((name) => out[name].returns), [2, 0, null, null, null, 1, null, 3, null])
  assert.match(out.late.returnsUnmeasured, /寫 0 次,但核對有 2 條必修/)
  assert.match(out.stale.returnsUnmeasured, /屬於前一筆「m1」/)
  assert.match(`${out.none.returnsUnmeasured}${out.absent.returnsUnmeasured}${out.why.returnsUnmeasured}`, /沒寫退回重做幾次.*沒進包 × 目標表.*交件紀錄已回收/)
  const { entry } = buildMergeEntry({ id: 'x', at: '2026-12-22T03:00:00Z', version: 'v', groups: [], packageNames: ['two', 'none'], requiredFixes: { two: 4, none: 0 }, ciRunId: null, ciFirst: null, returns: out })
  assert.deepEqual(entry.packages.map((pkg) => [pkg.returns, returnsProblems(pkg, 'p')]), [[2, []], [null, []]])
  assert.deepEqual(returnsProblems({}, 'p'), [], '這一欄之前的筆沒有它 → 照舊合法(讀者記量不到)')
  for (const bad of [{ returns: null }, { returns: -1 }, { returns: 1, returnsUnmeasured: '交件紀錄已回收' }]) assert.equal(returnsProblems(bad, 'p').length, 1, JSON.stringify(bad))
  assert.deepEqual(returnCountsOf('a:1,b:0', ['a', 'b']), { counts: { a: 1, b: 0 }, problems: [] })
  assert.equal(returnCountsOf('a:x,c:1', ['a', 'b']).problems.length, 2)
  const filled = fillMergeEntry(entry, { returns: { none: 1 } })
  assert.deepEqual([filled.problems, filled.entry.packages[1].returns, 'returnsUnmeasured' in filled.entry.packages[1]], [[], 1, false], '事後查到的補得進去')
  assert.match(fillMergeEntry(entry, { returns: { two: 1 } }).problems.join(), /已經是 2 次,不覆寫/)
})

test('G-09 說好的時間(寫入,兩面):說一次記一筆、改期加一筆要寫原因、做完只寫一次;格式不對不寫', () => {
  const base = { version: '0.1.0-beta.9', id: 'decide', what: '請你決定要不要發版', due: '2026-12-22T23:00Z/2026-12-23T01:00Z', saidAt: '2026-12-22T17:55Z' }
  const first = withPromise({ merges: [] }, base)
  assert.deepEqual([first.problems, first.next.promises.length, first.next.promises[0].doneAt], [[], 1, null])
  const moved = withPromise(first.next, { ...base, what: undefined, due: '2026-12-23T01:00Z/2026-12-23T02:00Z', saidAt: '2026-12-22T20:08Z', reason: '表格包多花時間' })
  assert.deepEqual([moved.problems, moved.next.promises.length, moved.next.promises[0], moved.next.promises[1].what], [[], 2, first.next.promises[0], base.what], '改期不覆蓋舊的')
  assert.match(withPromise(first.next, { ...base, saidAt: '2026-12-22T20:08Z' }).problems.join(), /是改期,要寫 reason/)
  const done = withPromise(moved.next, { version: base.version, id: 'decide', doneAt: '2026-12-23T01:30Z' })
  assert.deepEqual([done.problems, done.next.promises.map((row) => row.doneAt)], [[], [null, '2026-12-23T01:30Z']])
  const bad = (ledger, over) => withPromise(ledger, over).problems.join()
  assert.match(bad(done.next, { version: base.version, id: 'decide', doneAt: '2026-12-23T01:40Z' }), /不覆寫/)
  assert.match(bad(done.next, { ...base, saidAt: '2026-12-23T00:00Z', reason: '又想改一次期' }), /已經做完/)
  assert.match(bad({ merges: [] }, { version: base.version, id: 'decide', doneAt: '2026-12-23T01:30Z' }), /先記說好的時間/)
  for (const [over, why] of [[{ due: '早上 7–9 點' }, /due 要是/], [{ due: '2026-12-23T01:00Z/2026-12-22T23:00Z' }, /起不晚於迄/], [{ saidAt: '2026-12-24T00:00Z' }, /saidAt/], [{ version: '下一版' }, /不是版號/], [{ what: '好' }, /what/], [{ reason: '第一次就寫原因' }, /沒有改期原因/]]) assert.match(bad({ merges: [] }, { ...base, ...over }), why)
  assert.deepEqual(promisesProblems(undefined), [])
  assert.match(validateLedger({ schemaVersion: 1, merges: [], promises: [{ ...first.next.promises[0], doneAt: '昨天' }] }).join(), /doneAt 要是 null/)
})

test('寫入前擋下帳:該不該擋只看交付物與工具紀錄(BL-894)', () => {
  const block = { tool: 'Write', target: '/r/a.tsx', work: 'export const A = () => <div className="p-3">hi there</div>' }
  const call = (over) => ({ name: 'Write', target: '/r/a.tsx', work: block.work, ok: true, ...over })
  assert.equal(judgePreToolBlock(block, [call()]), 'unwarranted', '原樣再送就進去')
  assert.equal(judgePreToolBlock(block, [call({ ok: false }), call({ work: `// x-allow: 理由\n${block.work}` })]), 'unwarranted', '只加豁免記號')
  assert.equal(judgePreToolBlock(block, [call({ work: block.work.replace('p-3', 'p-4') })]), 'warranted', '內容改了')
  assert.equal(judgePreToolBlock(block, [call({ name: 'Read', work: null }), call()]), null, '中間先做了別的:量不到')
  assert.equal(judgePreToolBlock(block, [call({ ok: false })]), null, '沒有送成:量不到')
  assert.equal(judgePreToolBlock(block, [call({ ok: undefined })]), null, '讀不到結果:量不到')
  assert.equal(judgePreToolBlock(block, [call({ target: '/r/b.tsx' })]), null, '別的檔')
  assert.equal(judgePreToolBlock({ tool: 'Bash', target: 'git log --oneline -3 a', work: 'git log --oneline -3 a' }, [{ name: 'Bash', target: 'git log --oneline -5 a', work: 'git log --oneline -5 a', ok: true }]), null, 'Bash 換寫法:量不到')
  assert.equal(judgePreToolBlock({ tool: 'Edit', target: '/r/a.tsx', work: 'old\u0000const n = 1 + 2 + 3' }, [call({ name: 'Edit', work: 'other\u0000const n = 1 + 2 + 3' })]), 'unwarranted', '只比寫進去的新內容')
})

test('寫入前擋下帳:逐行紀錄接上判定、沒啟動次數與形狀(BL-894)', () => {
  const at = (s) => `2026-12-30T00:00:${String(s).padStart(2, '0')}.000Z`
  const use = (s, id, toolId, content) => JSON.stringify({ type: 'assistant', timestamp: at(s), message: { id, role: 'assistant', model: 'm', usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: 'tool_use', id: toolId, name: 'Write', input: { file_path: '/r/a.md', content } }] } })
  const result = (s, toolId, blocked) => JSON.stringify({ type: 'user', uuid: `u${s}`, timestamp: at(s), message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: toolId, is_error: blocked, content: blocked ? 'PreToolUse:Write hook error: [command hook 1]: 被擋' : 'ok' }] } })
  const failed = JSON.stringify({ type: 'attachment', uuid: 'h1', timestamp: at(5), attachment: { type: 'hook_non_blocking_error', hookEvent: 'PreToolUse', hookName: 'PreToolUse:Write', toolUseID: 't2' } })
  const acc = createUsageAccumulator()
  for (const line of [use(1, 'r1', 't1', '內容'), result(2, 't1', true), use(3, 'r2', 't2', '內容'), result(4, 't2', false), failed]) acc.add(parseTranscriptLine(line))
  const got = acc.result()
  const row = Object.values(got.preToolStops)[0]
  assert.deepEqual([row.blocks, row.warranted, row.unwarranted], [1, 0, 1])
  assert.deepEqual([got.contextParts.guarded, got.contextParts.hookFailed], [2, 1])
  assert.deepEqual([preToolNotRunOf('absent', got.contextParts), preToolNotRunOf('loaded', got.contextParts), preToolNotRunOf('unknown', got.contextParts)], [2, 1, null])
  assert.equal(addNotRun(2, null), null, '任何一份量不到 → 整格量不到,不當成 0')
  assert.deepEqual(preToolStopsProblems(got.preToolStops, 'x'), [])
  assert.match(preToolStopsProblems({ h: { ...row, warranted: 1 } }, 'x').join('\n'), /相加不超過 blocks/)
})

test('寫入前擋下帳:使用者講話就收窗(一般與 AI 忙時送來的);跑壞的耗時照記、抄來的不重算(BL-894)', () => {
  const at = (s) => `2026-12-30T00:00:${String(s).padStart(2, '0')}.000Z`
  const use = (s, id, toolId) => JSON.stringify({ type: 'assistant', timestamp: at(s), message: { id, role: 'assistant', model: 'm', usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: 'tool_use', id: toolId, name: 'Write', input: { file_path: '/r/a.md', content: '內容' } }] } })
  const result = (s, toolId, blocked) => JSON.stringify({ type: 'user', uuid: `u${s}`, timestamp: at(s), message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: toolId, is_error: blocked, content: blocked ? 'PreToolUse:Write hook error: [command hook 1]: 被擋' : 'ok' }] } })
  const typed = JSON.stringify({ type: 'user', uuid: 'p', timestamp: at(3), origin: { kind: 'human' }, message: { role: 'user', content: '可以' } })
  const queued = (kind) => JSON.stringify({ type: 'attachment', uuid: 'q', timestamp: at(3), attachment: { type: 'queued_command', commandMode: 'prompt', origin: { kind }, prompt: '可以' } })
  const run = (middle) => {
    const acc = createUsageAccumulator()
    for (const line of [use(1, 'r1', 't1'), result(2, 't1', true), ...middle, use(4, 'r2', 't2'), result(5, 't2', false)]) acc.add(parseTranscriptLine(line))
    return Object.values(acc.result().preToolStops)[0].unwarranted
  }
  assert.equal(run([]), 1, '對照:沒有人講話 = 原樣重送就進去')
  assert.equal(run([typed]), 0, '一般訊息收窗')
  assert.equal(run([queued('human')]), 0, 'AI 忙時送來的訊息收窗')
  assert.equal(run([queued('peer')]), 1, '別的代理轉進來的不是使用者,不收窗')
  const failed = JSON.stringify({ type: 'attachment', uuid: 'h1', timestamp: at(6), attachment: { type: 'hook_non_blocking_error', hookEvent: 'PreToolUse', hookName: 'PreToolUse:Write', toolUseID: 't2', durationMs: 9000 } })
  const claimed = new Set()
  const main = createUsageAccumulator({ claimed })
  main.add(parseTranscriptLine(failed))
  assert.deepEqual([main.result().contextParts.hookFailed, main.result().contextParts.hooks.map((hook) => hook.ms)], [1, [9000]], '跑壞的那一次耗時照進延遲')
  for (const id of main.ids()) claimed.add(id)
  const fork = createUsageAccumulator({ claimed })
  fork.add(parseTranscriptLine(failed))
  assert.equal(fork.result().contextParts.hookFailed, 0, '抄來的歷史不重算')
})
