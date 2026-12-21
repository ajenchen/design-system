/**
 * 全部既有檢查的盤點表 —— 判定與產生的唯一實作(純函式 + 讀檔;BL-279 source[3] 第一段,0.1.0-beta.168)。
 *
 * 要回答的原話(BL-279 source[3]):「你有確保其他所有檢查永遠自動會是收斂到極致但又能舉一反三推到所有且是最有效率的最佳實務嗎？」
 * 第一段只做「由全部檢查往下的收斂表」:每一道檢查列一列,寫它歸哪一族(一族 = 一條根不變式)、守哪個目標組成
 *(governance/backlog/goal-coverage.json blocks[].components[].id)、三個讀數(真擋 / 誤擋 / 花費,讀數的定義只住
 * rule-placement.md「檢查的帳」)。真的併、搬、退場是第二段,不在本檔。
 *
 * 讀者:scripts/gates/static/defense-inventory-invariant.mjs(PR CI 閘;`--table` / `--json` 是同一份計算的產生器出口)。
 * 表(手寫的那一半)= scripts/data/defense-inventory.json:families(族:invariant、components、why)與 checks(每道檢查 → 族 id)。
 * 算出來的那一半(有哪些檢查、每道的讀數、goal-coverage 的手段引到哪支)每次由本檔從 repo 現算,不進版控 ——
 * 進版控的話每個合回點寫一次 ledger.json 讀數就變、表就舊,同一個理由見 scripts/lib/consumer-uiux-coverage.mjs 檔頭。
 *
 * 母體(機械,不手挑;每一種讀不到任何一列 = 儀器失效,不是沒有檢查):
 *   gate           git 追蹤的 scripts/gates/**\/*.mjs(script-placement-invariant 規定閘只住這裡)
 *   ci-job         .github/workflows/ci.yml 的每個 job(PR 必過面的最小單位;步驟層的重疊由 defense-overlap.mjs 量)
 *   defense        failure-class-registry.json defenses 每一列(workflow / 技能 / deep audit 與 knowledge-prune 的檢查 / 發版步驟 /
 *                  DS 自己的 hook / husky / 保護設定 / 消費端 / provider adapter;這份清單與實際的對應由 gate-reachability-invariant 驗)
 *   stop-check     failure-class-registry.json stopChecks 每一支(結束前檢查)
 *   fork-hook      出貨給產品的 hook(fork/manifest.json hooks 與 ciReplay;讀法同 consumer-uiux-coverage.mjs readEnvironment)
 *   consumer-step  範本 verify:consumer 串到的每一個 npm script(template/ds-product-template/package.json)
 *
 * 守哪個組成:族的 components(人寫,AI 推導的初次歸類寫在表的 _meta.basis)∪ goal-coverage.json 手段 / 量具的 ref 直接引到的檔
 *(cited;機械)。新檢查沒登記 → 紅;登記了卻不存在(被刪或改名)→ 紅;族引到 goal-coverage 沒有的組成 → 紅。
 *
 * 三個讀數(只讀紀錄、不現場計時 —— 結果與機器快慢無關):
 *   花費  ci-job = 合回點帳本 ciCost.after.jobs 那個 job 的分鐘中位(consumer-uiux-coverage.mjs ciJobMinutes,同一支);
 *         skill = 合回點技能紀錄依 skill + at 去重後的秒數與新處理 token 中位,無實測才用 registry 粗估;
 *         gate = 先讀本機收據的對應步驟秒數(步驟共用時不當作單支成本),沒有才用 ci.yml 哪幾個 job 的 run 原文(含 npm run 展開)點名它 → 那幾個 job 裡最便宜的分鐘中位,單位標「所在 job 上限」
 *         (同 job 其他步驟共用,不是這支單獨的秒數);workflow:ci.yml = 帳本 ciCost.after.machineMinutes 中位;
 *         DS hook / 出貨 hook = consumer-uiux-coverage.json costs.hooks 的出貨版產品語料單次毫秒;registry 有 costSeconds 的列 = 那個值(registry 自己標了 AI 推導);
 *         結束前檢查 = 這一版帳本擋下多出的新處理 token(defense-health.mjs checkLedger,同一支);範本步驟 = 範本那一串共用的 job 分鐘。
 *   真擋  結束前檢查 = 這一版擋下後交付物有改的次數(補了東西 amended + 別的工具 acted);ci-job = defense-verdicts/verdicts.json
 *         判過的零捕獲窗(那一窗 0 次);其餘量不到 —— CI 歷史只有 release:status 防線健康(defense-health.mjs zeroCatch)現讀,靜態表讀不到。
 *   誤擋  結束前檢查 = 只改說法 rewordOnly;其餘量不到(CI = 重跑就綠,由 ci-instrument-rerun 與防線健康讀;寫入當下的 hook 沒有誤擋帳)。
 *   讀不到一律寫「量不到」與理由,不寫 0(rule-placement.md「檢查的帳」:讀不到 = 量不到,不當成 0)。讀數形狀不對 → 紅。
 *
 * M37 三問:
 *   (1) 要保證的性質:每一道會出手的檢查都在表上、寫了它守哪個目標組成、三個讀數要嘛有值與出處、要嘛寫量不到與理由。
 *   (2) 實際拿來判的值:母體由上面六個來源算(名單式);組成由族的宣告 ∪ goal-coverage 引用算;讀數由紀錄檔算。
 *   (3) 兩者何時分開(已知近似,方向寫明):
 *       a. 母體只認上面六個來源:寫在某支腳本裡、沒有自己檔案的檢查(一支閘裡的第 N 條規則)只算那一支閘 —— 收斂到「一條根不變式」的細度
 *          要第二段逐族拆;方向:列數偏少(一列可能是很多條規則)。
 *       b. 族的組成是人(初次是 AI)判的,機器只驗「組成存在」不驗「真的守這個」;cited 只認 ref 的檔名,引到 lib 不算引到用它的閘。方向:可能歸錯族,
 *          由第二段與每版目標覆蓋核對 (C) 題讀表判。
 *       c. gate 沒有本機秒數時退回「所在 job 上限」:同 job 的其他步驟一起算進去;只在夜間 / hook / 工具裡跑的閘量不到。方向:偏高或量不到,不會偏低。
 *       d. ci.yml 的 run 原文用執行形狀比對(node / bash / npm run 那一行提到路徑),註解行剔除;被 job if: 略過的步驟仍算。方向:可能多算所在 job。
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { load as loadYaml } from 'js-yaml'

import { ciJobMinutes, FORK_MANIFEST, LEDGER, REGISTRY, TEMPLATE_PACKAGE, DATA_PATH as UIUX_DATA_PATH } from './consumer-uiux-coverage.mjs'
import { checkLedger, uniqueSkillRuns } from './defense-health.mjs'
import { measurementsOf, mergePointPart, stepKey } from './check-placement.mjs'
import { gateMetaSelftestTargets } from './gate-meta-test-inventory.mjs'
import { stripCodeCommentLines } from './workflow-invocation-surface.mjs'
import { registeredHookNames } from './hook-fire-observability.mjs'

export const DATA_PATH = 'scripts/data/defense-inventory.json'
export const GOAL_COVERAGE = 'governance/backlog/goal-coverage.json'
export const VERDICTS = 'governance/defense-verdicts/verdicts.json'
export const CI_WORKFLOW = '.github/workflows/ci.yml'
export const ROOT_PACKAGE = 'package.json'
export const DS_PACKAGE = 'packages/design-system/package.json'
export const GATE_GLOB = 'scripts/gates/**/*.mjs'
export const DS_HOOKS_DIR = 'packages/design-system/ds-canonical/hooks'
export const FORK_HOOKS_DIR = 'packages/design-system/ds-canonical/fork/hooks'
export const UNMEASURED = '量不到'
/** 母體的六種(檔頭);順序 = 表的排序。 */
export const KINDS = Object.freeze(['gate', 'ci-job', 'defense', 'stop-check', 'fork-hook', 'consumer-step'])
/** 不判對錯的族(工具 / 環境準備 / user 叫才跑的服務):components 必須是空陣列、why 必寫為什麼不是防線。 */
export const NOT_DEFENSE = 'notDefense'
export const READING_FIELDS = Object.freeze(['cost', 'catches', 'falseBlocks'])
const READING_LABEL = Object.freeze({ cost: '花費', catches: '真擋', falseBlocks: '誤擋' })

export const repoReader = (root) => (path) => { try { return readFileSync(join(root, path), 'utf8') } catch { return null } }
const parseJson = (text) => { try { return JSON.parse(text ?? '') } catch { return null } }
const median = (list) => { const s = [...list].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }
const round = (n) => Math.round(n * 100) / 100
export const measured = (value, unit, source) => ({ value, unit, source })
export const unmeasured = (reason) => ({ unmeasured: reason })

/** git 追蹤的閘(順序穩定);git 跑不起來 = 儀器失效,丟出。 */
export function gateFilesOf(root) {
  return execFileSync('git', ['ls-files', '-z', '--', GATE_GLOB], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean).sort()
}

/** 出貨 hook 檔名(fork/manifest.json hooks 與 ciReplay;以出貨檔名認,同 consumer-uiux-coverage.mjs readEnvironment)。 */
export function forkHooksOf(manifest) {
  const names = new Set()
  const note = (entry) => { const name = String(entry?.file ?? entry?.sourceHook ?? '').replace(/^hooks\//, ''); if (name) names.add(name) }
  for (const list of Object.values(manifest?.hooks ?? {})) for (const entry of list ?? []) note(entry)
  for (const entry of manifest?.ciReplay ?? []) note(entry)
  return [...names].sort()
}

/** 範本 verify:consumer 串到的 npm script(依出現順序)。 */
export const verifyStepsOf = (templatePackage) => [...new Set([...String(templatePackage?.scripts?.['verify:consumer'] ?? '').matchAll(/npm run ([\w:-]+)/g)].map((m) => m[1]))]

/** 純函式:六個來源 → 母體列 [{ id, kind, path }](path = 這道檢查自己的檔,沒有就 null)。 */
export function collectChecks({ gateFiles = [], ciDoc = null, registry = null, forkHooks = [], verifySteps = [] }) {
  const rows = []
  for (const path of gateFiles) rows.push({ id: `gate:${path}`, kind: 'gate', path })
  for (const job of Object.keys(ciDoc?.jobs ?? {})) rows.push({ id: `ci-job:${job}`, kind: 'ci-job', path: null, job })
  for (const defense of registry?.defenses ?? []) rows.push({ id: defense.id, kind: 'defense', path: defensePath(defense.id), defense })
  for (const id of Object.keys(registry?.stopChecks ?? {})) rows.push({ id: `stop-check:${id}`, kind: 'stop-check', path: null, stop: id })
  for (const name of forkHooks) rows.push({ id: `fork-hook:${name}`, kind: 'fork-hook', path: `${FORK_HOOKS_DIR}/${name}`, hook: name })
  for (const step of verifySteps) rows.push({ id: `consumer-step:${step}`, kind: 'consumer-step', path: null, step })
  return rows
}

/** registry defenses 的 id → 那道防線自己的檔(hook / workflow;其餘沒有單一檔 → null)。 */
export function defensePath(id) {
  const [prefix, ...rest] = String(id).split(':')
  const name = rest.join(':')
  if (prefix === 'hook') return `${DS_HOOKS_DIR}/${name}`
  if (prefix === 'workflow') return `.github/workflows/${name}`
  if (prefix === 'husky') return `.husky/${name}`
  return null
}

/** goal-coverage.json → { ids: Map<組成 id, 區塊 id>, cited: Map<檔路徑, Set<組成 id>> }(手段 means[] 與量具 measure[] 的 ref 第一段、去掉 :行號)。 */
export function goalComponents(goalCoverage) {
  const ids = new Map()
  const cited = new Map()
  for (const block of goalCoverage?.blocks ?? []) {
    for (const component of block?.components ?? []) {
      if (!component?.id) continue
      ids.set(component.id, block.id)
      for (const entry of [...(component.means ?? []), ...(component.measure ?? [])]) {
        const path = String(entry?.ref ?? '').trim().split(/\s/)[0].replace(/:\d+$/, '')
        if (!path) continue
        if (!cited.has(path)) cited.set(path, new Set())
        cited.get(path).add(component.id)
      }
    }
  }
  return { ids, cited }
}

/** 一段 run 原文裡「執行形狀」的行(去掉 # 註解行;node / bash / sh / npm / npx 開頭的指令,含 && 串接)。 */
const execLines = (run) => String(run ?? '').split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#'))
const PATH_IN_LINE = /(?:scripts|packages|infra)\/[\w./@-]+\.(?:mjs|cjs|js|sh|py)/g
/** 一段指令文字點名的檔與 npm script(npm run 遞移展開;depth 防自我迴圈)。 */
export function scriptsMentioned(text, packageScripts = {}, depth = 0, seen = new Set()) {
  const out = new Set()
  for (const line of execLines(text)) {
    for (const match of line.matchAll(PATH_IN_LINE)) out.add(match[0])
    for (const match of line.matchAll(/npm run(?: --silent)? ([\w:-]+)/g)) {
      const name = match[1]
      if (seen.has(name) || depth > 4 || typeof packageScripts[name] !== 'string') continue
      seen.add(name)
      for (const path of scriptsMentioned(packageScripts[name].replace(/&&/g, '\n'), packageScripts, depth + 1, seen)) out.add(path)
    }
  }
  return out
}

/** 純函式:ci.yml(已 parse)→ Map<檔路徑, Set<job>>:哪幾個 job 的步驟 run 點名它。 */
export function ciInvocations(ciDoc, packageScripts = {}, local = new Map(), read = () => null) {
  const out = new Map()
  for (const [job, spec] of Object.entries(ciDoc?.jobs ?? {})) {
    for (const step of spec?.steps ?? []) {
      const name = step.name ?? '(沒有名字)'
      const lines = execLines(String(step.run ?? '').replace(/&&/g, '\n'))
      for (const line of lines) {
        const lineKey = stepKey(job, name, mergePointPart(line))
        const key = local.has(lineKey) ? lineKey : stepKey(job, name)
        const paths = scriptsMentioned(line, packageScripts)
        // 配對測試由共用 runner 執行現況和反例。保留原步驟成本，兩次呼叫只計一次。
        for (const file of [...paths]) {
          if (!file.startsWith('scripts/tests/gates/') || !file.endsWith('.mjs') || file.includes('..')) continue
          const source = read(file)
          if (!source) continue
          for (const target of gateMetaSelftestTargets(stripCodeCommentLines(source))) {
            if (target.startsWith('scripts/gates/')) paths.add(target)
          }
        }
        for (const path of paths) {
          if (!out.has(path)) out.set(path, { jobs: new Set(), samples: new Map() })
          const entry = out.get(path)
          entry.jobs.add(job)
          if (local.has(key)) entry.samples.set(key, local.get(key))
        }
      }
    }
  }
  return out
}

/** 合回點帳本 → 整趟 PR CI 機器分鐘中位(ciCost.after.machineMinutes);沒有 → null。 */
export function ciMachineMinutes(ledger) {
  const list = (ledger?.merges ?? []).map((m) => m?.ciCost?.after?.machineMinutes).filter((n) => typeof n === 'number' && Number.isFinite(n))
  return list.length ? { median: round(median(list)), n: list.length } : null
}

/** verdicts.json → Map<job 鍵, 最新一筆判定>(只收 kind ci-cost;同鍵取 at 最晚的)。 */
export function verdictsByJob(verdicts) {
  const out = new Map()
  for (const v of verdicts?.verdicts ?? []) {
    if (v?.kind !== 'ci-cost' || !v.key) continue
    const prev = out.get(v.key)
    if (!prev || String(v.at) > String(prev.at)) out.set(v.key, v)
  }
  return out
}

/**
 * 純函式:合回點帳本這一版的寫入前 hook 擋下帳(packages[].preToolStops 與 coordinator.preToolStops,BL-501 寫入那一半;
 * 形狀與判法住 scripts/tools/agent-token-readback.mjs 檔頭)。回 null = 這一版沒有任何一筆帶 preToolStops(舊筆 / 沒記 = 量不到);
 * 否則回 Map(hook → { blocks, acted, retried, switched, rewordOnly, noReply, fresh, merges })。各合回點逐筆相加、沒去重 ——
 * 同一份紀錄可能被兩個合回點的時間窗都算到(BL-706 同族),所以這裡只拿來寫「帳本有記、還沒讀成讀數」的理由,不當讀數。
 */
export function preToolStopsOf(ledger, version) {
  const merges = Array.isArray(ledger?.merges) ? ledger.merges.filter((merge) => merge?.version === version) : []
  const tables = merges.flatMap((merge) => [...(merge.packages ?? []).map((pkg) => pkg?.preToolStops), merge.coordinator?.preToolStops].filter((t) => t && typeof t === 'object').map((t) => [merge.id, t]))
  if (!tables.length) return null
  const out = new Map()
  for (const [id, table] of tables) {
    for (const [hook, r] of Object.entries(table)) {
      const acc = out.get(hook) ?? { blocks: 0, acted: 0, retried: 0, switched: 0, rewordOnly: 0, noReply: 0, fresh: 0, merges: new Set() }
      for (const f of ['blocks', 'acted', 'retried', 'switched', 'rewordOnly', 'noReply', 'fresh']) if (Number.isFinite(r?.[f])) acc[f] += r[f]
      acc.merges.add(id)
      out.set(hook, acc)
    }
  }
  return out
}

/**
 * 純函式:一列 → 三個讀數。env = readEnvironment 的結果(或 selftest 合成的)。
 * 每個讀數只有兩種形狀:measured(value, unit, source)或 unmeasured(理由);種類沒有讀法 → 回 undefined,judgeInventory 紅(新種類忘了接讀數)。
 */
export function readingsOf(row, env) {
  const jobCost = (job) => { const m = env.ciJobs?.get(job); return m ? measured(m.median, '機器分鐘(中位)', `${LEDGER} ciCost.after.jobs.${job}(${m.n} 個合回點)`) : null }
  const noCiHistory = unmeasured('CI 歷史只由 release:status 防線健康(scripts/lib/defense-health.mjs zeroCatch)現讀,靜態表讀不到')
  const noFalseBlock = unmeasured('誤擋(重跑就綠 / 擋下後只改說法)沒有這一種的帳')
  switch (row.kind) {
    case 'gate': {
      const entry = env.invocations?.get(row.path)
      const jobs = [...(entry?.jobs ?? [])].sort()
      // 不同指令、不同參數不混算。只有單一對應讀數時展示本機成本。
      if (entry?.samples.size === 1) {
        const [[key, sample]] = entry.samples
        const cost = measured(sample.seconds, '本機秒(所在步驟中位，非單支)', `${LEDGER} ciCost.local.seconds ${key}（${sample.samples} 筆，${sample.from.join('、')}）`)
        return { cost, catches: noCiHistory, falseBlocks: noFalseBlock }
      }
      const costs = jobs.map((job) => [job, env.ciJobs?.get(job)]).filter(([, m]) => m)
      const cheapest = costs.sort((a, b) => a[1].median - b[1].median)[0]
      const cost = cheapest
        ? measured(cheapest[1].median, '所在 job 機器分鐘上限(同 job 其他步驟共用)', `${CI_WORKFLOW} job ${jobs.join(' / ')};${LEDGER} ciCost.after.jobs.${cheapest[0]}`)
        : unmeasured(jobs.length ? `${CI_WORKFLOW} job ${jobs.join(' / ')} 在合回點帳本沒有分鐘數` : `${CI_WORKFLOW} 沒有任何一步的 run 點名它(只在夜間 / 其他 workflow / hook / 工具裡跑,或沒人跑):花費沒有讀數`)
      return { cost, catches: noCiHistory, falseBlocks: noFalseBlock }
    }
    case 'ci-job': {
      const verdict = env.verdicts?.get(row.job)
      return {
        cost: jobCost(row.job) ?? unmeasured(`${LEDGER} ciCost 沒有 ${row.job} 的分鐘數(合回點都沒跑到它:依改動略過、或新 job)`),
        catches: verdict ? measured(0, `次(零捕獲窗 ${verdict.window?.prs ?? '?'} 個 PR / ${verdict.window?.runs ?? '?'} 次 CI)`, `${VERDICTS} ${verdict.at?.slice(0, 10) ?? ''} 判 ${verdict.verdict}`) : noCiHistory,
        falseBlocks: unmeasured('CI 誤擋 = 重跑就綠,由 ci-instrument-rerun.yml 與防線健康讀,靜態表讀不到'),
      }
    }
    case 'defense': {
      const [prefix, ...rest] = String(row.id).split(':')
      const name = rest.join(':')
      let cost = null
      if (row.id === 'workflow:ci.yml' && env.machineMinutes) cost = measured(env.machineMinutes.median, '整趟 PR CI 機器分鐘(中位)', `${LEDGER} ciCost.after.machineMinutes(${env.machineMinutes.n} 個合回點)`)
      else if (prefix === 'skill' && env.skillCosts?.has(name)) cost = env.skillCosts.get(name)
      else if (prefix === 'hook' && env.hookMs?.has(name)) cost = measured(env.hookMs.get(name), '毫秒(出貨版、產品語料，單次)', `${UIUX_DATA_PATH} costs.hooks.${name}`)
      else if (typeof row.defense?.costSeconds === 'number') cost = measured(row.defense.costSeconds, '秒(registry 粗估)', `${REGISTRY} defenses[${row.id}].costSeconds`)
      if (prefix === 'hook') {
        if (!env.preToolNames.has(name)) {
          const events = [...env.hookNamesByEvent].filter(([, names]) => names.has(name)).map(([event]) => event)
          const registration = events.length ? `登記在 ${events.join('、')}` : '沒有事件登記'
          const stop = events.includes('Stop')
            ? `。stops 按檢查項記錄擋下，${env.stopHooks.has(name) ? '見對應的 stop-check 列' : '這支沒有對應的 stop-check 列'}`
            : ''
          const reason = unmeasured(`preToolStops 只記寫入前(PreToolUse)的擋下，${name} ${registration}，這份紀錄量不到${stop}`)
          return { cost: cost ?? reason, catches: reason, falseBlocks: reason }
        }
        // 寫入前 hook:帳本有擋下帳(preToolStops),判讀(真擋 / 誤擋、去重)由 readers 包接(BL-501)—— 理由照帳本實況寫,不寫「沒有帳」
        // registry 的 id 帶副檔名(hook:check_x.sh),帳本 preToolStops 的鍵是 hook 名不帶 .sh(agent-token-readback identifyPreToolHook)
        const stopKey = [name, name.replace(/\.(?:sh|mjs|js|py)$/, '')].find((key) => env.preToolStops?.has(key)) ?? name.replace(/\.(?:sh|mjs|js|py)$/, '')
        const ledgerNote = env.preToolStops === null || env.preToolStops === undefined
          ? `${LEDGER} 這一版(${env.version ?? '?'})沒有任何一筆帶 preToolStops(舊筆沒有 = 量不到)`
          : env.preToolStops.has(stopKey)
            ? (() => { const r = env.preToolStops.get(stopKey); return `${LEDGER} 這一版 preToolStops.${stopKey} 記了擋下 ${r.blocks} 次(acted ${r.acted} / retried ${r.retried} / switched ${r.switched} / rewordOnly ${r.rewordOnly} / noReply ${r.noReply}、被擋多出 ${r.fresh} token;${[...r.merges].join('、')} 逐筆相加、沒去重)` })()
            : `${LEDGER} 這一版的 preToolStops 沒有 ${stopKey}(沒觀察到擋下 ≠ 量到 0:記帳只認得出擋下文字寫了登記名、或第一行對得上恰好一支 hook 原始碼的那幾次)`
        const notRead = `${ledgerNote};把它讀成真擋 / 誤擋 / 花費的讀者由 readers 包接(BL-501;scripts/tools/agent-token-readback.mjs 檔頭),本表還沒讀`
        return { cost: cost ?? unmeasured(`registry 沒寫 costSeconds、${UIUX_DATA_PATH} costs.hooks 沒量這支;${notRead}`), catches: unmeasured(notRead), falseBlocks: unmeasured(notRead) }
      }
      const noLedger = `${LEDGER} 沒有 ${prefix} 這一種的擋下紀錄(合回點帳本記的擋下只有結束前檢查 stops 與寫入前 hook preToolStops)`
      return {
        cost: cost ?? unmeasured(`${prefix} 這一種沒有花費紀錄(registry 沒寫 costSeconds)`),
        catches: prefix === 'workflow' || prefix === 'check' ? noCiHistory : unmeasured(noLedger),
        falseBlocks: prefix === 'workflow' ? unmeasured('CI 誤擋 = 重跑就綠,由 ci-instrument-rerun.yml 與防線健康讀,靜態表讀不到') : prefix === 'check' ? noFalseBlock : unmeasured(noLedger),
      }
    }
    case 'stop-check': {
      const table = env.stops
      if (!table) {
        const reason = unmeasured(`${LEDGER} 這一版(${env.version ?? '?'})沒有任何擋下帳`)
        return { cost: reason, catches: reason, falseBlocks: reason }
      }
      if (table.unmeasured) { const reason = unmeasured(`這一版擋下帳有空檔:${table.unmeasured}`); return { cost: reason, catches: reason, falseBlocks: reason } }
      const r = table[row.stop]
      const source = `${LEDGER} 這一版(${env.version})擋下帳(scripts/lib/defense-health.mjs checkLedger;只含有記合回點的那幾段)`
      if (r?.unmeasured) { const reason = unmeasured(`${row.stop} 的擋下帳判不出怎麼去重:${r.unmeasured}`); return { cost: reason, catches: reason, falseBlocks: reason } }
      return {
        cost: measured(r?.fresh ?? 0, '被擋多出的新處理 token', source),
        catches: measured((r?.amended ?? 0) + (r?.acted ?? 0), '次(擋下後交付物有改)', source),
        falseBlocks: measured(r?.rewordOnly ?? 0, '次(擋下後只改說法)', source),
      }
    }
    case 'fork-hook':
      return {
        cost: env.hookMs?.has(row.hook) ? measured(env.hookMs.get(row.hook), '毫秒(出貨版、產品語料，單次)', `${UIUX_DATA_PATH} costs.hooks.${row.hook}`) : unmeasured(`${UIUX_DATA_PATH} costs.hooks 沒量這支`),
        catches: unmeasured('產品端擋下的帳回到 DS 之前量不到(BL-711)'),
        falseBlocks: unmeasured('產品端誤擋的帳回到 DS 之前量不到(BL-711)'),
      }
    case 'consumer-step':
      return {
        cost: (env.prCiJob && jobCost(env.prCiJob)) ? { ...jobCost(env.prCiJob), unit: '機器分鐘(中位;verify:consumer 各步共用、含安裝,是上限)' } : unmeasured(`${UIUX_DATA_PATH} costs.prCi.job 沒寫,或帳本沒有那個 job 的分鐘數`),
        catches: unmeasured('產品端擋下的帳回到 DS 之前量不到(BL-711)'),
        falseBlocks: unmeasured('產品端誤擋的帳回到 DS 之前量不到(BL-711)'),
      }
    default:
      return undefined
  }
}

/** 讀數形狀:measured(value 是有限數字、unit 與 source 非空)或 unmeasured(理由非空)。 */
export function readingShapeOk(reading) {
  if (!reading || typeof reading !== 'object') return false
  if ('unmeasured' in reading) return typeof reading.unmeasured === 'string' && reading.unmeasured.trim().length > 0 && !('value' in reading)
  return typeof reading.value === 'number' && Number.isFinite(reading.value) && Boolean(String(reading.unit ?? '').trim()) && Boolean(String(reading.source ?? '').trim())
}

/**
 * 純函式:判定。rows = collectChecks;data = 表;components = goalComponents;env = readingsOf 用的環境。
 * 回 { problems, rows(帶族、組成、讀數), families(每族的列數與讀數統計), counts }。
 */
export function judgeInventory({ rows, data, components, env }) {
  const problems = []
  const families = data?.families && typeof data.families === 'object' ? data.families : null
  const checks = data?.checks && typeof data.checks === 'object' ? data.checks : null
  if (!families || !checks) return { problems: [`${DATA_PATH} 缺 families 或 checks`], rows: [], families: [], counts: {} }
  for (const kind of KINDS) if (!rows.some((row) => row.kind === kind)) problems.push(`母體 ${kind} 一列都讀不到 —— 量不到,不是沒有檢查(來源檔讀不到或格式變了)`)
  const ids = new Set(rows.map((row) => row.id))
  for (const [famId, family] of Object.entries(families)) {
    if (!String(family?.invariant ?? '').trim()) problems.push(`族 ${famId} 沒寫 invariant(這一族守的根不變式)`)
    if (!String(family?.why ?? '').trim()) problems.push(`族 ${famId} 沒寫 why(為什麼這些檢查歸這一族、守這幾個組成)`)
    const list = Array.isArray(family?.components) ? family.components : null
    if (!list) { problems.push(`族 ${famId} 的 components 不是陣列`); continue }
    if (family[NOT_DEFENSE] === true) { if (list.length) problems.push(`族 ${famId} 標 ${NOT_DEFENSE}(不是防線)卻寫了組成 ${list.join(', ')}`) }
    else if (!list.length) problems.push(`族 ${famId} 沒有任何組成 —— 是防線就寫它守 goal-coverage.json 哪個組成,不是防線就標 ${NOT_DEFENSE}: true 並在 why 寫理由`)
    for (const c of list) if (!components.ids.has(c)) problems.push(`族 ${famId} 的組成 ${c} 不在 ${GOAL_COVERAGE}(組成改名或被拿掉,表沒跟上)`)
  }
  const used = new Set(Object.values(checks))
  for (const famId of Object.keys(families)) if (!used.has(famId)) problems.push(`族 ${famId} 沒有任何檢查登記(空族,拿掉或把檢查登記進來)`)
  for (const [id, famId] of Object.entries(checks)) {
    if (!ids.has(id)) problems.push(`登記了卻不存在:${id} —— 檢查被刪或改名,${DATA_PATH} checks 要同步拿掉或改名`)
    else if (!families[famId]) problems.push(`${id} 登記到不存在的族 ${famId}`)
  }
  const out = []
  for (const row of rows) {
    const famId = checks[row.id]
    if (!famId) problems.push(`新檢查沒登記守哪個組成:${row.id} —— 在 ${DATA_PATH} checks 加 "${row.id}": "<族 id>"(族在同檔 families;沒有合適的族就新開一族,寫 invariant / components / why)`)
    const family = famId ? families[famId] : null
    const cited = row.path ? [...(components.cited.get(row.path) ?? [])] : []
    const own = Array.isArray(family?.components) ? family.components : []
    const readings = readingsOf(row, env)
    if (!readings) problems.push(`${row.id}:種類 ${row.kind} 沒有讀數的讀法(readingsOf 沒接)—— 三個讀數要嘛有值、要嘛寫量不到`)
    else for (const field of READING_FIELDS) if (!readingShapeOk(readings[field])) problems.push(`${row.id} 的${READING_LABEL[field]}讀數形狀不對(要嘛有值、單位與出處,要嘛寫量不到與理由):${JSON.stringify(readings[field])}`)
    out.push({ id: row.id, kind: row.kind, family: famId ?? null, notDefense: family?.[NOT_DEFENSE] === true, components: [...new Set([...own, ...cited])].sort(), cited: cited.sort(), readings: readings ?? null })
  }
  const famStats = Object.entries(families).map(([id, family]) => {
    const members = out.filter((row) => row.family === id)
    const byKind = Object.fromEntries(KINDS.map((kind) => [kind, members.filter((row) => row.kind === kind).length]).filter(([, n]) => n))
    const count = (field) => members.filter((row) => row.readings?.[field] && !('unmeasured' in row.readings[field])).length
    return { id, invariant: family.invariant, components: family.components ?? [], notDefense: family[NOT_DEFENSE] === true, size: members.length, byKind, measured: Object.fromEntries(READING_FIELDS.map((f) => [f, count(f)])) }
  })
  const counts = Object.fromEntries(KINDS.map((kind) => {
    const list = out.filter((row) => row.kind === kind)
    return [kind, { rows: list.length, ...Object.fromEntries(READING_FIELDS.map((f) => [f, list.filter((row) => row.readings?.[f] && !('unmeasured' in row.readings[f])).length])) }]
  }))
  return { problems, rows: out, families: famStats, counts }
}

export function skillCostsOf(merges) {
  const samples = new Map()
  for (const run of uniqueSkillRuns(merges)) {
    if (!run?.skill || !run.at || ![run.seconds, run.fresh].every(n => Number.isFinite(n) && n >= 0)) continue
    if (!samples.has(run.skill)) samples.set(run.skill, [])
    samples.get(run.skill).push(run)
  }
  return new Map([...samples].map(([name, runs]) => [name, measured(
    round(median(runs.map(r => r.seconds))),
    `秒(歷史中位，新處理 token 中位 ${median(runs.map(r => r.fresh))})`,
    `${LEDGER} skills.${name}（按執行時間去重，${runs.length} 次）`,
  )]))
}

/** 讀 repo → 判定需要的全部輸入。讀不到的來源回 error(量不到,不是通過)。 */
export function readInventoryInputs(root) {
  const read = repoReader(root)
  const need = (path) => { const text = read(path); if (text === null) throw new Error(`讀不到 ${path}`); return text }
  const data = parseJson(need(DATA_PATH))
  if (!data) throw new Error(`${DATA_PATH} 不是合法 JSON`)
  const registry = parseJson(need(REGISTRY))
  const goalCoverage = parseJson(need(GOAL_COVERAGE))
  const ledgerText = need(LEDGER)
  const ledger = parseJson(ledgerText)
  const ciDoc = loadYaml(need(CI_WORKFLOW))
  const rootPackage = parseJson(need(ROOT_PACKAGE))
  const uiux = parseJson(need(UIUX_DATA_PATH))
  const version = parseJson(need(DS_PACKAGE))?.version ?? null
  const rows = collectChecks({ gateFiles: gateFilesOf(root), ciDoc, registry, forkHooks: forkHooksOf(parseJson(need(FORK_MANIFEST))), verifySteps: verifyStepsOf(parseJson(need(TEMPLATE_PACKAGE))) })
  const ledgerRead = checkLedger({ ledger, version, stopChecks: registry?.stopChecks ?? null })
  const registrations = parseJson(need(`${DS_HOOKS_DIR}/registrations.json`))
  const hookNamesByEvent = new Map(Object.keys(registrations?.hooks ?? {}).map(event => [event, new Set(registeredHookNames(registrations, event))]))
  const preToolNames = hookNamesByEvent.get('PreToolUse')
  if (!preToolNames?.size) throw new Error('讀不到任何 PreToolUse 登記')
  const env = {
    version, preToolNames, hookNamesByEvent,
    stopHooks: new Set(Object.values(registry?.stopChecks ?? {}).map(check => check.hook)),
    skillCosts: skillCostsOf(ledger?.merges),
    ciJobs: ciJobMinutes(ledgerText),
    machineMinutes: ciMachineMinutes(ledger),
    invocations: ciInvocations(ciDoc, rootPackage?.scripts ?? {}, measurementsOf(ledger?.merges).local, read),
    verdicts: verdictsByJob(parseJson(read(VERDICTS))),
    hookMs: new Map(Object.entries(uiux?.costs?.hooks ?? {}).filter(([, v]) => typeof v?.ms === 'number').map(([k, v]) => [k, v.ms])),
    prCiJob: uiux?.costs?.prCi?.job ?? null,
    stops: ledgerRead?.ok === false ? null : (ledgerRead?.stops ?? null),
    preToolStops: preToolStopsOf(ledger, version),
  }
  return { data, rows, components: goalComponents(goalCoverage), env }
}

const show = (reading) => (!reading ? '—' : 'unmeasured' in reading ? `${UNMEASURED}` : `${reading.value} ${reading.unit}`)

/** markdown 全表:先每種的讀數涵蓋率、再每族、最後每一列。 */
export function formatInventoryTable(result) {
  const lines = ['# 全部既有檢查的盤點表(scripts/lib/defense-inventory.mjs 現算)', '', '## 每種的讀數涵蓋(有值的列數 / 列數)', '', '| 種類 | 列數 | 花費 | 真擋 | 誤擋 |', '|---|---|---|---|---|']
  for (const [kind, c] of Object.entries(result.counts)) lines.push(`| ${kind} | ${c.rows} | ${c.cost} | ${c.catches} | ${c.falseBlocks} |`)
  lines.push('', '## 每族(一族 = 一條根不變式)', '', '| 族 | 根不變式 | 守的組成 | 列數(各種) | 有花費 / 真擋 / 誤擋 |', '|---|---|---|---|---|')
  for (const f of result.families) lines.push(`| ${f.id} | ${f.invariant} | ${f.notDefense ? '(不是防線)' : f.components.join(', ')} | ${f.size}(${Object.entries(f.byKind).map(([k, n]) => `${k} ${n}`).join('、')}) | ${f.measured.cost} / ${f.measured.catches} / ${f.measured.falseBlocks} |`)
  lines.push('', '## 每一道', '', '| 檢查 | 族 | 守的組成 | 花費 | 真擋 | 誤擋 |', '|---|---|---|---|---|---|')
  for (const row of result.rows) lines.push(`| ${row.id} | ${row.family ?? '(沒登記)'} | ${row.notDefense ? '—' : row.components.join(', ')} | ${show(row.readings?.cost)} | ${show(row.readings?.catches)} | ${show(row.readings?.falseBlocks)} |`)
  return lines.join('\n')
}
