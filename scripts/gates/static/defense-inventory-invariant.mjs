#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#檢查的帳 「由機器記三個讀數」 sha:510710efeb16
 * @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#檢查的帳 「讀不到 = 量不到,不當成 0」 sha:510710efeb16
 * @gate-contract
 *   保證: 全部既有檢查(scripts/gates/** 每支閘、ci.yml 每個 job、failure-class-registry.json defenses 每一列與 stopChecks 每一支、
 *         出貨 hook、範本 verify:consumer 每一步)都在 scripts/data/defense-inventory.json 登記到一族(一族 = 一條根不變式);
 *         每族寫了根不變式、理由與守的目標組成(governance/backlog/goal-coverage.json 的組成 id,不是防線的族明寫 notDefense);
 *         每一道的三個讀數(花費 / 真擋 / 誤擋)要嘛有值、單位與出處,要嘛寫「量不到」與理由 —— 判的是檢查清單、表與紀錄檔,不是回覆文字
 *   紅:   --selftest 對真實 repo 與合成輸入各造一次:新閘沒登記、登記的檢查被刪、族引到不存在的組成、不是防線的族寫了組成、族沒寫組成、
 *         空族、登記到不存在的族、新種類沒接讀數、讀數是 NaN、某一種母體一列都讀不到 —— 每一種都必須紅並指名;還原後綠
 *   綠:   每一道都登記、每族的組成都在、每一道三個讀數形狀都對
 * 用法: node scripts/gates/static/defense-inventory-invariant.mjs [--table | --json] | --selftest
 *   預設 = 判定(結束碼 0 綠 / 1 紅 / 2 讀不到輸入)。--table 印全表(markdown;每種的讀數涵蓋、每族、每一道)、--json 印整份計算結果;
 *   兩個都是產生器出口,同一份計算、不另存檔(讀數每次由紀錄檔現算)。
 * 判定與產生 = scripts/lib/defense-inventory.mjs(檔頭有母體、組成與三個讀數怎麼算、已知近似的方向);表 = scripts/data/defense-inventory.json。
 *
 * M32 五問:
 *   弄壞會紅 —— --selftest 對照組(見上「紅」)每格都跑;誰呼叫 —— .github/workflows/ci.yml 靜態閘段(--selftest,第 0 格就是一趟完整判定);
 *   時序 —— 只讀檔與 git ls-files,沒有渲染與等待;慢機器 —— 不設時間門檻,結果與機器速度無關;
 *   划算 —— 一次約 1 秒(六個來源 + 一份 JSON),只在 PR CI 靜態段跑一次;抓的是「新檢查沒人登記守哪個組成」「檢查刪了表沒跟上」
 *   「目標組成改名、表還指舊的」「新種類的讀數沒接」四種沉默漂移。讀數只讀紀錄、不現場計時。
 */
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { gateBaselineCommands } from '../../lib/gate-meta-test-inventory.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'
import { DATA_PATH, ciInvocations, skillCostsOf, formatInventoryTable, judgeInventory, preToolStopsOf, readInventoryInputs, readingsOf, scriptsMentioned } from '../../lib/defense-inventory.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')

export function computeAll(root = ROOT) {
  let inputs
  try { inputs = readInventoryInputs(root) } catch (error) { return { error: error instanceof Error ? error.message : String(error) } }
  return { ...inputs, result: judgeInventory(inputs) }
}

function summary(result) {
  const c = result.counts
  const kinds = Object.entries(c).map(([kind, n]) => `${kind} ${n.rows}`).join('、')
  const cov = (field) => Object.values(c).reduce((sum, n) => sum + n[field], 0)
  const total = result.rows.length
  return `盤點表:${total} 道檢查(${kinds})、${result.families.length} 族;有讀數的列 —— 花費 ${cov('cost')} / 真擋 ${cov('catches')} / 誤擋 ${cov('falseBlocks')}(其餘寫量不到與理由)`
}

function selftest() {
  const lines = []
  let failed = 0
  const check = (name, ok, detail = '') => { lines.push(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` —— ${detail}` : ''}`); if (!ok) failed++ }
  const base = computeAll()
  if (base.error) { console.log(`FAIL 讀不到輸入:${base.error}`); return 1 }
  const { rows, data, components, env } = base
  const clone = (value) => JSON.parse(JSON.stringify(value))
  const judge = (patch = {}) => judgeInventory({ rows, data, components, env, ...patch })
  const has = (result, ...parts) => result.problems.some((p) => parts.every((part) => p.includes(part)))
  const hit = (result, ...parts) => result.problems.find((p) => parts.every((part) => p.includes(part))) ?? result.problems[0] ?? '(沒有任何紅)'
  // 0. 現行原始碼(selftest 基準)= 綠
  check('真實 repo:綠', base.result.problems.length === 0, base.result.problems.slice(0, 3).join(' / '))
  check('真實 repo:六種母體都讀得到、族數 > 0', Object.values(base.result.counts).every((n) => n.rows > 0) && base.result.families.length > 0, JSON.stringify(base.result.counts))
  // 1. 新閘沒登記 → 紅並指名
  const fake = { id: 'gate:scripts/gates/static/zz-new-invariant.mjs', kind: 'gate', path: 'scripts/gates/static/zz-new-invariant.mjs' }
  const r1 = judge({ rows: [...rows, fake] })
  check('新閘沒登記 → 紅並指名', has(r1, '新檢查沒登記', fake.id), hit(r1, '新檢查沒登記', fake.id))
  // 2. 登記的檢查被刪 → 紅
  const gone = rows.find((row) => row.kind === 'ci-job')
  const r2 = judge({ rows: rows.filter((row) => row !== gone) })
  check(`登記的 ${gone.id} 被刪 → 紅`, has(r2, '登記了卻不存在', gone.id), hit(r2, '登記了卻不存在', gone.id))
  // 3. 族引到不存在的組成 → 紅
  const d3 = clone(data)
  d3.families['ui-render'].components.push('no-such-component')
  const r3 = judge({ data: d3 })
  check('族引到 goal-coverage 沒有的組成 → 紅', has(r3, 'ui-render', 'no-such-component'), hit(r3, 'ui-render', 'no-such-component'))
  // 4. 不是防線的族寫了組成 → 紅;族沒寫組成 → 紅
  const d4 = clone(data)
  d4.families.service.components = ['quality-ai']
  const r4 = judge({ data: d4 })
  check('notDefense 族寫了組成 → 紅', has(r4, 'service', 'notDefense'), hit(r4, 'service', 'notDefense'))
  const d4b = clone(data)
  d4b.families['ui-perf'].components = []
  const r4b = judge({ data: d4b })
  check('防線族沒寫組成 → 紅', has(r4b, 'ui-perf', '沒有任何組成'), hit(r4b, 'ui-perf', '沒有任何組成'))
  // 5. 空族、登記到不存在的族 → 紅
  const d5 = clone(data)
  d5.families['zz-empty'] = { invariant: 'x', components: ['quality-ai'], why: 'y' }
  const r5 = judge({ data: d5 })
  check('空族 → 紅', has(r5, 'zz-empty', '沒有任何檢查登記'), hit(r5, 'zz-empty', '沒有任何檢查登記'))
  const d5b = clone(data)
  d5b.checks[gone.id] = 'zz-missing'
  const r5b = judge({ data: d5b })
  check('登記到不存在的族 → 紅', has(r5b, gone.id, 'zz-missing'), hit(r5b, gone.id, 'zz-missing'))
  // 6. 新種類沒接讀數 → 紅
  const r6 = judge({ rows: [...rows, { id: 'mystery:x', kind: 'mystery', path: null }], data: { ...data, checks: { ...data.checks, 'mystery:x': 'ui-render' } } })
  check('新種類沒接讀數 → 紅', has(r6, 'mystery:x', '沒有讀數的讀法'), hit(r6, 'mystery:x', '沒有讀數的讀法'))
  // 7. 讀數是 NaN(紀錄壞了)→ 紅,不當成有值
  const job = rows.find((row) => row.kind === 'ci-job' && env.ciJobs.has(row.job))
  check('帳本有分鐘數的 job(否則下一格不算數)', Boolean(job))
  const r7 = judge({ env: { ...env, ciJobs: new Map([...env.ciJobs, [job.job, { median: Number.NaN, n: 1 }]]) } })
  check('job 分鐘數是 NaN → 紅', has(r7, job.id, '花費讀數形狀不對'), hit(r7, job.id, '花費讀數形狀不對'))
  // 8. 某一種母體一列都讀不到 → 紅(量不到,不是沒有檢查)
  const r8 = judge({ rows: rows.filter((row) => row.kind !== 'fork-hook'), data: { ...data, checks: Object.fromEntries(Object.entries(data.checks).filter(([id]) => !id.startsWith('fork-hook:'))) } })
  check('出貨 hook 一列都讀不到 → 紅', has(r8, 'fork-hook', '一列都讀不到'), hit(r8, 'fork-hook', '一列都讀不到'))
  // 9. 讀數照紀錄算:結束前檢查真擋 = 補了東西 + 別的工具、誤擋 = 只改說法;沒有帳 = 量不到,不是 0
  const stopRow = rows.find((row) => row.kind === 'stop-check')
  const fakeStops = { [stopRow.stop]: { blocks: 6, amended: 2, acted: 3, rewordOnly: 1, noReply: 0, fresh: 10 } }
  const read9 = readingsOf(stopRow, { ...env, stops: fakeStops })
  check('結束前檢查:真擋 5、誤擋 1、花費 10', read9.catches.value === 5 && read9.falseBlocks.value === 1 && read9.cost.value === 10, JSON.stringify(read9))
  const read9b = readingsOf(stopRow, { ...env, stops: null })
  check('沒有擋下帳 → 三個讀數都是量不到(不是 0)', ['cost', 'catches', 'falseBlocks'].every((f) => 'unmeasured' in read9b[f]), JSON.stringify(read9b))
  const gateRow = rows.find((row) => row.kind === 'gate')
  const read9c = readingsOf(gateRow, { ...env, invocations: new Map() })
  check('閘沒有 job 點名 → 花費量不到並寫理由', 'unmeasured' in read9c.cost && read9c.cost.unmeasured.includes('沒有任何一步'), JSON.stringify(read9c.cost))
  // 10. goal-coverage 手段直接引到的檔 → 那個組成併進來(機械;引到 gate-reachability-invariant 的組成)
  const reach = base.result.rows.find((row) => row.id === 'gate:scripts/gates/static/gate-reachability-invariant.mjs')
  check('goal-coverage 引到 gate-reachability-invariant → 組成併進 ssot-undeclared', Boolean(reach?.cited.includes('ssot-undeclared') && reach.components.includes('ssot-undeclared')), JSON.stringify(reach?.cited))
  // 11. ci.yml run 原文:註解行不算、npm run 遞移展開
  const said = scriptsMentioned('# node scripts/a.mjs\nnpm run foo\nnode scripts/b.mjs --check', { foo: 'node scripts/c.mjs && npm run bar', bar: 'bash scripts/d.sh' })
  check('註解行不算有人跑、npm run 遞移展開', !said.has('scripts/a.mjs') && ['scripts/b.mjs', 'scripts/c.mjs', 'scripts/d.sh'].every((p) => said.has(p)), [...said].join(','))
  // 12. 寫入前 hook:帳本有 preToolStops 就照實寫「記了幾次、讀者由 readers 包接」,不寫「沒有帳」;鍵照帳本格式(不帶 .sh)對到 registry 的 hook:<名>.sh
  const hookRow = rows.find((row) => row.kind === 'defense' && /^hook:.+\.sh$/.test(row.id) && env.preToolNames.has(row.id.slice(5)) && !env.hookMs?.has(row.id.slice(5)))
  const hookKey = hookRow.id.slice(5).replace(/\.sh$/, '')
  const ledgerFake = { merges: [
    { id: 'mp-a', version: 'v-now', packages: [{ preToolStops: { [hookKey]: { blocks: 2, retried: 1, switched: 0, acted: 1, rewordOnly: 0, noReply: 0, fresh: 30 } } }] },
    { id: 'mp-b', version: 'v-now', coordinator: { preToolStops: { [hookKey]: { blocks: 1, retried: 0, switched: 0, acted: 0, rewordOnly: 1, noReply: 0, fresh: 5 } } } },
    { id: 'mp-old', version: 'v-old', packages: [{ preToolStops: { [hookKey]: { blocks: 99, retried: 0, switched: 0, acted: 0, rewordOnly: 0, noReply: 0, fresh: 1 } } }] },
  ] }
  const pts = preToolStopsOf(ledgerFake, 'v-now')
  check('preToolStopsOf:只算這一版、逐筆相加(擋下 3、只改說法 1、多出 35 token)', pts?.get(hookKey)?.blocks === 3 && pts.get(hookKey).rewordOnly === 1 && pts.get(hookKey).fresh === 35 && pts.get(hookKey).merges.size === 2, JSON.stringify(pts && { ...pts.get(hookKey), merges: [...(pts.get(hookKey)?.merges ?? [])] }))
  check('preToolStopsOf:這一版沒有任何一筆帶 preToolStops → null(量不到,不是空表)', preToolStopsOf({ merges: [{ id: 'x', version: 'v-now', packages: [{}] }] }, 'v-now') === null, 'not null')
  const read12 = readingsOf(hookRow, { ...env, preToolStops: pts })
  const said12 = ['cost', 'catches', 'falseBlocks'].map((f) => read12[f]?.unmeasured ?? '')
  check('hook 有擋下帳 → 三個理由都寫記了擋下 3 次、讀者由 readers 包接,不寫「沒有帳」', said12.every((r) => r.includes('記了擋下 3 次') && r.includes('readers 包') && !/沒有真擋的帳|沒有這一種的帳/.test(r)), said12.join(' | '))
  const read12b = readingsOf(hookRow, { ...env, preToolStops: new Map() })
  check('hook 這一版沒被記到 → 理由寫「沒觀察到擋下 ≠ 量到 0」', ['catches', 'falseBlocks'].every((f) => read12b[f]?.unmeasured?.includes(`preToolStops 沒有 ${hookKey}`) && read12b[f].unmeasured.includes('≠ 量到 0')), JSON.stringify(read12b.catches))
  const read12c = readingsOf(hookRow, { ...env, preToolStops: null })
  check('帳本這一版沒有 preToolStops → 理由照實寫沒有那一欄', ['catches', 'falseBlocks'].every((f) => read12c[f]?.unmeasured?.includes('沒有任何一筆帶 preToolStops')), JSON.stringify(read12c.catches))
  // 即使帳本殘留同名舊紀錄，也只能按目前的事件歸屬判讀。
  for (const [event, names] of env.hookNamesByEvent) {
    if (event === 'PreToolUse') continue
    const other = [...names].filter(name => !env.preToolNames.has(name))
    if (!other.length) continue
    check(`${event} 只指向適用的紀錄，不套用寫入前擋下數`, other.every(name => {
      const preToolStops = new Map([[name, pts.get(hookKey)]])
      const read = readingsOf({ kind: 'defense', id: 'hook:' + name }, { ...env, preToolStops })
      return [read.catches, read.falseBlocks].every(({ unmeasured: reason }) =>
        reason?.split(/[\s、，]/).includes(event) && reason.includes('量不到') && !reason.includes('記了擋下') &&
        (event !== 'Stop' || (reason.includes('stops') && reason.includes('stop-check') && reason.includes('見對應') === env.stopHooks.has(name))))
    }))
  }
  const run = { skill: 'sample', at: '2026-12-01T00:00:00Z', seconds: 5, fresh: 23 }
  const skillCosts = skillCostsOf([{ skills: [run] }, { skills: [{ ...run, seconds: 10 }, { ...run, at: '2026-12-02T00:00:00Z', seconds: 20 }] }])
  const skill = { kind: 'defense', id: 'skill:sample', defense: { costSeconds: 99 } }
  const actual = readingsOf(skill, { skillCosts }).cost
  check('技能依起點去重、實測優先且附 token，缺測才用粗估', actual.value === 15 && actual.unit.includes('23') && readingsOf(skill, {}).cost.value === 99)
  const workflow = { jobs: { verify: { steps: [{ name: 'test', run: 'node scripts/gates/static/sample.mjs' }] } } }
  const local = new Map([['verify › test', { seconds: 12, samples: 1, from: ['mp'] }]])
  const localGate = { kind: 'gate', path: 'scripts/gates/static/sample.mjs' }
  const time = readingsOf(localGate, { invocations: ciInvocations(workflow, {}, local) }).cost
  check('命中本機秒數須標實際步驟範圍', time.value === 12 && time.unit.includes('非單支') && time.source.includes('verify › test'))
  const wrapper = 'scripts/tests/gates/static/test-sample.mjs'
  const paired = { jobs: { verify: { steps: [{ name: 'test', run: 'env GOVERNANCE_BROWSER_REQUIRED=1 node ' + wrapper }] } } }
  const source = `// runGateSelftestMeta('scripts/gates/static/unused.mjs')
runGateSelftestMeta('${localGate.path}')`
  const indirect = ciInvocations(paired, {}, local, path => path === wrapper ? source : null)
  check('成對測試保留原步驟的成本', JSON.stringify(readingsOf(localGate, { invocations: indirect }).cost) === JSON.stringify(time))
  const args = [localGate.path, '--profile=authority', '--check']
  const declaration = "const ARGS = ['" + args.join("', '") + "']"
  const invoked = declaration + '\nrunGateBaseline(ARGS)'
  check('手寫反例保留現況檢查的原步驟', ciInvocations(paired, {}, local, () => invoked).has(localGate.path))
  check('完整保留順序與參數值', JSON.stringify(gateBaselineCommands(invoked)) === JSON.stringify([args]))
  const copy = invoked.replace('(ARGS)', '(ARGS.slice())')
  check('完整複製給現況檢查仍保留全部參數', JSON.stringify(gateBaselineCommands(copy)) === JSON.stringify([args]))
  check('截短或改寫的副本不採計', ['slice(1)', 'slice(0, 1)', 'reverse()', 'slice().pop()'].every(op =>
    gateBaselineCommands(copy.replace('slice()', op)).length === 0))
  check('沒有實際呼叫不採計', gateBaselineCommands(declaration).length === 0 && gateBaselineCommands(declaration + '\n// runGateBaseline(ARGS)').length === 0)
  check('不把動態旗標視作已知', gateBaselineCommands(invoked.replace("'--check'", 'flag')).length === 0)
  check('不能靠另一個變數取得旗標', gateBaselineCommands(invoked.replace('(ARGS)', '(other)')).length === 0)
  check('只有註解或讀不到的來源不算', !indirect.has('scripts/gates/static/unused.mjs') && !ciInvocations(paired, {}, local).has(localGate.path))
  for (const line of lines) console.log(line)
  console.log(failed ? `✗ selftest:${failed} 格失敗` : `✓ selftest:${lines.length} 格全過(現行原始碼(selftest 基準)綠、每種漂移各自紅)`)
  return failed ? 1 : 0
}

export function main(argv = process.argv.slice(2)) {
  if (argv.includes('--selftest')) return selftest()
  const all = computeAll()
  if (all.error) { console.error(`✗ 讀不到輸入:${all.error}(量不到,不是通過)`); return 2 }
  const { result } = all
  if (argv.includes('--json')) { console.log(JSON.stringify(result, null, 2)); return result.problems.length ? 1 : 0 }
  if (argv.includes('--table')) { console.log(formatInventoryTable(result)); return result.problems.length ? 1 : 0 }
  if (result.problems.length) {
    for (const p of result.problems) console.error(`  ✗ ${p}`)
    console.error(`✗ ${DATA_PATH}:${result.problems.length} 項(${summary(result)})`)
    return 1
  }
  console.log(`✓ ${summary(result)}`)
  return 0
}

if (isDirectRun(import.meta.url)) process.exitCode = main()
