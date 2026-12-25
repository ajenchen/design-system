// 深度稽核讀「同一個 commit 的 PR CI 結果」(BL-279 第 4 點:確定性的檢查進 PR CI,技能讀同 commit 的 CI 結果、不重跑)。
// 規則唯一住處 = packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md「觸發層級」三條補充的第 1 條;
// 本檔只做三件事:(1) 從 ci.yml 算出深度稽核計畫裡每條指令在 CI 哪一個 job / step 跑(純函式);(2) 判一次 CI 執行能不能替那一維作證
//(純函式,判定表在 scripts/tests/lib/test-deep-audit-ci-attestation.mjs);(3) 以注入的唯讀 GET 讀 GitHub。
// 誰呼叫:scripts/tools/run-deterministic-deep-audit.mjs --from-ci(寫收據)、scripts/tools/verify-deep-audit-coverage.mjs(驗收據)。
//
// 接受規則(全部成立才接受;任一不成立 = 不接受,改在本機 --execute 跑,不是「當成過了」):
//   1. CI 執行的 head_sha 與稽核快照的 HEAD 逐字相同(40 碼);稽核時工作樹必須乾淨(含未追蹤檔),否則 CI 驗的不是稽核的內容。
//   2. workflow 是 release-workflow.json 的 PR CI 檔、repository 是同一份的 automation.repository。
//   3. 執行已完成、結論 success。
//   4. 那一維的每一條指令都在 ci.yml 找得到(逐字相同,或 package.json 別名展開後逐字相同 —— `npm run x -- 參數` 展開成 x 的內容接參數、
//      shell 的 `\` 續行接成一行;而且那個 step 的 working-directory 等於計畫指令的 cwd —— 根目錄的 build 不得被 apps/template 底下的同名
//      build 冒充,2026-12-07 規格核對 gates#2;那個 job 的 actions/checkout 都是預設簽出 —— 簽出別的 ref / repo / 子目錄的 job 驗的是別棵樹);
//      每一個跑它的 job(matrix 每一格)都有讀回、結論 success,而且那個 step 讀回的結論是 success —— skipped 不算(路徑篩選跳過的 job 等於沒驗)。
//      兩種 matrix 寫法照 ci.yml 算出「哪幾格該跑」再驗,不放寬:
//        a. step 的 `if:` 正好是 `matrix.<鍵> == '<值>'`:只有那個值的格子該跑(要 success),其餘格子本來就不跑那一步;
//        b. 分片:CI 那一行 = 計畫指令 + ` --shard="$VAR"`、VAR 綁 matrix 的一個鍵、那個鍵的值正好是 0/n … n-1/n,而且那支腳本在 SHARD_PARTITIONS
//           (分片的聯集 = 不分片的全掃,出處寫在表裡)→ 每一格都要讀回、step 都要 success,少一格 = 沒掃完。
//        c. CI 只列配對測試、測試第一步用 runGateBaseline 跑同一條指令(同樣的參數):那一步 success = 那條指令對真實原始碼跑過而且綠(withPairedBaselines)。
//   5. job 清單讀不完整(total_count 對不上)、篩選沒生效(回來的 head_sha 不對)→ 量不到,不接受(M37 第八種形狀)。
//   6. CI 驗的就是稽核那棵樹(2026-12-07 規格核對 gates 非必修 8:舊版只比 head_sha、不看 event):
//      push / workflow_dispatch 簽出的就是 head_sha(預設簽出 = GITHUB_SHA);pull_request 簽出的是 refs/pull/N/merge(head 併進「觸發當下」的
//      base 分支),只有觸發當下的 base 是 head 的祖先時,合併結果的樹才等於 head 的樹。觸發當下的 base 讀不到;**PR 物件的 base.sha 也不能用**
//      —— 它是開 PR 時寫入、main 前進時不更新的值,多半就是分支的起點(天生是 head 的祖先),分支落後 main 時照樣「是祖先」
//      (2026-12-07 trig2b 規格核對必修 1:PR #173 的 base.sha 8eb473c7 是 head 的祖先,merge ref 卻已併進更新的 50cb44a4,合併樹 ≠ head 樹)。
//      改量 base 分支「讀取當下」的 tip(GET git/ref/heads/<pull_requests[].base.ref>,readBaseBranchTips):main 禁 non-fast-forward
//      (infra/governance/desired/github.json fleet/base-integrity),所以觸發當下的 base 是讀取當下 tip 的祖先;tip 是 head 的祖先 ⇒ 觸發當下的也是
//      ⇒ 合併結果的樹 = head 的樹。祖先關係由呼叫端在本機 git 量(baseAncestry,以 tip 為鍵);tip 讀不到、本機沒有那個 commit = 量不到;
//      不是祖先(分支落後 main)= CI 驗的是合併後的另一棵樹;其他事件 = 不接受。收據記 treeBinding(base = 讀到的 tip)。
//      驗收端(verify-deep-audit-coverage.mjs)離線:在本機重量「收據記的 tip 是不是 head 的祖先」,tip 的值本身是收據自述(同 runId 的信任模型)。
//   7. CI 讀回只有結束碼:計畫完成條件還看輸出的指令,要有「結束碼 0 ⇒ 輸出條件成立」的出處才算(見 EXIT_IMPLIES_COMPLETION)。

import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { ciSteps } from '../gates/static/ci-steps-for-changes.mjs'
import { JOBS_PER_PAGE } from './ci-full-suite.mjs'
import { gateBaselineCommands } from './script-placement.mjs'

// shell 續行(行尾 `\` + 換行)先接成一行,再把空白收成一格
const norm = (value) => String(value ?? '').replace(/\\\r?\n/g, ' ').replace(/\s+/g, ' ').trim()
const GIT_OID = /^[0-9a-f]{40}$/
const NPM_RUN = /^npm run(?: --silent)? ([A-Za-z0-9:_.-]+)(?: -- (.+))?$/

/**
 * 分片的聯集 = 不分片的全掃:只認這張表裡的腳本(別支腳本的 --shard 不一定是同一種切法,不得類推 —— M37)。
 * 值 = 寫著「切法是分割、聯集對上整份」的那一處(審查讀;test-deep-audit-ci-attestation.mjs 驗那個檔裡真有這個函式)。
 */
export const SHARD_PARTITIONS = Object.freeze({
  'node scripts/gates/browser/audit-a11y.mjs': 'scripts/lib/a11y-gate.mjs#a11yShardIndex',
})

/**
 * 接受規則 7:CI 讀回只有「那一步 success」(結束碼 0),讀不到輸出。計畫的完成條件(completion)還看輸出時 —— minimumOutputMatches,
 * 或下面當機類以外的 rejectOutputPatterns —— 結束碼 0 不等於完成,只有 EXIT_IMPLIES_COMPLETION 寫出「結束碼 0 ⇒ 輸出條件成立」的出處
 *(讀程式讀到的那一句,test-deep-audit-ci-attestation.mjs 驗那一句還在檔裡)才算;否則那條指令不能由 CI 作證(本機 --execute)。
 * 2026-12-07 trig2b 發現:compile-stories 的計畫拒絕任何 skipped(遷移欠債 = 發現),PR CI 跑 --migration-debt-ratchet、skipped 等於凍結名單就
 * 結束碼 0 —— 當時名單有兩支,兩條是不同的判準,不得互相作證(0.1.0-beta.161 meta 名單清空、計畫指令改成 CI 那一行,才進出處表,見表內該列);
 * consumer-setup-governance 的「ℹ pass ≥ 1」在 node --test 0 題時仍是結束碼 0。
 * 當機類 = node / npm 未捕捉時一定非零結束的那幾種訊息(未捕捉的 import / 語法 / 參照錯誤、npm 錯誤、npx 找不到執行檔)。
 */
export const CRASH_OUTPUT_PATTERNS = Object.freeze(['Cannot find module', 'SyntaxError', 'ReferenceError', 'npm ERR!', 'could not determine executable'])
export const EXIT_IMPLIES_COMPLETION = Object.freeze({
  'repository-hygiene': { file: 'scripts/gates/static/repository-hygiene-invariant.mjs', quotes: ['return result.ok ? 0 : 1', 'repository-hygiene-invariant PASS'], why: '結束碼 0 只在 result.ok,那個分支印 PASS;FAIL 的分支都回 1' },
  'a11y-all-stories': { file: 'scripts/gates/browser/audit-a11y.mjs', quotes: ['Refusing false-green pass.', 'running axe-core against ${stories.length} stories'], why: '0 stories(過濾前 / 後)都 process.exit(1);掃描前無條件印 running axe-core against N stories' },
  'composition-fidelity': { file: 'scripts/gates/browser/composition-fidelity-visual-diff.mjs', quotes: ['Required composition-fidelity gate is vacuous', 'Found ${identityMappings.length} identity-verify mapping(s)'], why: '--require-mappings 下 0 個 mapping / 無效標記 → exit 2;能往下走才印 Found N;static dir 找不到也是非零' },
  'fork-governance-harness': { file: 'scripts/tests/test-fork-governance.mjs', quotes: ['if (fail !== 0) process.exitCode = 1', 'FORK-GOVERNANCE HARNESS PASS'], why: 'fail = 0 才印 PASS,否則 exitCode 1' },
  'dogfood-prepublish': { file: 'scripts/gates/static/dogfood-prepublish-verify.mjs', quotes: ['DOGFOOD PASS', 'DOGFOOD FAIL'], why: 'vite build 成功才印 PASS;失敗印 FAIL 後 process.exit(1)' },
  'failure-class-coverage': { file: 'scripts/gates/static/audit-failure-class-coverage.mjs', quotes: ["errors.push('registry 空", 'if (CHECK) process.exit(1)'], why: 'registry 空是 errors 的一筆,--check 下有 errors 就 exit 1' },
  'consumer-setup-governance': { file: 'scripts/tests/test-setup-governance.mjs', quotes: ['afterEach(() => { completedTests += 1 })', 'if (completedTests === 0) process.exitCode = 1', "assert.ok(completedTests > 0, 'test-setup-governance:0 題跑完"], why: '0 題跑完時 after 斷言失敗、node --test 非零結束;結束碼 0 ⇒ 至少一題跑完且全過 ⇒ ℹ pass ≥ 1(2026-12-07 規格核對必修 3)' },
  'data-table-row-mode': { file: 'scripts/gates/static/audit-data-table-row-mode-ssot.mjs', quotes: ['if (instrumentFail) process.exit(1)'], why: '量具讀不到要掃的檔 → instrumentFail → exit 1;計畫的「anchor not found」整個 scripts/ 沒有程式印(2026-12-07 git grep 只有計畫本身)' },
  // 0.1.0-beta.161 meta:計畫指令改成與 PR CI 逐字相同(帶 --migration-debt-ratchet)、凍結名單清空後,棘輪的結束碼 0 才蘊含計畫的完成條件。
  // 「名單空」是這條蘊含的前提(名單有 N 支時結束碼 0 照樣印「; N skipped」)—— 引句 `const MIGRATION_DEBT = []` 把前提釘住:名單一加回,
  // test-deep-audit-ci-attestation.mjs 的出處檢查就紅;同檔另有一題實跑假元件樹,證明「有任何略過 ⇒ 結束碼非零」的紅面。
  'compile-stories': { file: 'scripts/gates/static/compile-stories.mjs', quotes: ['const MIGRATION_DEBT = []', 'if (ok.length === 0) {', "if (!debt) problems.push(", 'else if (!MIGRATION_DEBT.includes(item.component)) problems.push(', 'if (problems.length) {'], why: '--check 下 0 支一致 → exit 1、任何 drift → exit 1;--migration-debt-ratchet 下每一支略過的元件都成為一筆 problem(不是遷移欠債 → problem;是欠債但不在名單 → problem,名單是空的所以一律是),有 problem 就 exit 1;能走到 exit 0 只剩「≥ 1 支一致、0 drift、0 略過」,那一步無條件印「✅ N component(s) canonical aligned; 0 skipped」(N ≥ 1)= 計畫的 minimumOutputMatches 成立、rejectOutputPatterns 都不中;當機類一律非零結束' },
})

/** 計畫指令的完成條件是不是「結束碼 0 就成立」(接受規則 7)。純函式。 */
export function exitCodeImpliesCompletion(command) {
  const completion = command?.completion
  if (!completion) return true
  if ((completion.acceptedExitCodes ?? [0]).some((code) => code !== 0)) return false
  const outputCriteria = (completion.minimumOutputMatches ?? []).length > 0
    || (completion.rejectOutputPatterns ?? []).some((pattern) => !CRASH_OUTPUT_PATTERNS.includes(pattern))
  return !outputCriteria || Object.hasOwn(EXIT_IMPLIES_COMPLETION, command.id)
}

/** 一行指令的等價寫法:本身 + npm 別名的兩個方向(`npm run x` ↔ x 的內容;`npm run x -- 參數` → x 的內容接參數)。純函式。 */
function equivalentForms(line, packageScripts) {
  const forms = new Set([norm(line)])
  const alias = NPM_RUN.exec(norm(line))
  if (alias && typeof packageScripts?.[alias[1]] === 'string') forms.add(norm(`${packageScripts[alias[1]]}${alias[2] ? ` ${alias[2]}` : ''}`))
  return forms
}

const PAIRED_TEST = /^node (scripts\/tests\/[A-Za-z0-9_./-]+\.mjs)$/
/**
 * 規則 4c:CI 只列配對測試時,測試原始碼裡 runGateBaseline(<字面參數陣列>) 跑的那條指令也算這一步跑過 ——
 * runGateBaseline 用同一組參數對真實原始碼跑閘本身,結束碼非 0 就讓測試紅(scripts/lib/gate-selftest-meta.mjs)。
 * 哪些參數算數只認 gateBaselineCommands 讀得出的字面陣列;讀不出 = 不加,那條指令照舊不能由 CI 作證。純函式。
 */
export function withPairedBaselines(commands, readTest) {
  return commands.flatMap((line) => {
    const paired = PAIRED_TEST.exec(norm(line))
    return paired ? [line, ...gateBaselineCommands(readTest(paired[1])).map((argv) => `node ${argv.join(' ')}`)] : [line]
  })
}

/** matrix 的維度鍵(include / exclude 不是維度)。 */
const matrixKeys = (matrix) => Object.keys(matrix ?? {}).filter((key) => key !== 'include' && key !== 'exclude')
const MATRIX_IF = /^\s*matrix\.([A-Za-z_][\w-]*)\s*==\s*(?:'([^']*)'|"([^"]*)")\s*$/
const SHARD_SUFFIX = / --shard=(?:"\$\{?([A-Za-z_]\w*)\}?"|\$\{?([A-Za-z_]\w*)\}?)$/

/** 一個 step 是不是「只在 matrix 某一格跑」:回傳 { key, value } 或 null(沒有 if、或 if 不是這個形狀 = 每一格都要跑)。 */
function matrixOnlyCell(step) {
  if (!step.matrix || typeof step.if !== 'string') return null
  const match = MATRIX_IF.exec(step.if)
  if (!match || !matrixKeys(step.matrix).includes(match[1])) return null
  return { key: match[1], value: match[2] ?? match[3] }
}

/** 分片的對應:CI 那一行 = 計畫指令 + ` --shard="$VAR"`,VAR 綁 matrix 鍵、值正好是 0/n … n-1/n,腳本在 SHARD_PARTITIONS。回傳 { key, values } 或 null。 */
function shardPartitionOf(step, wanted, lineForms) {
  if (!step.matrix) return null
  for (const form of lineForms) {
    const suffix = SHARD_SUFFIX.exec(form)
    if (!suffix) continue
    const base = form.slice(0, suffix.index)
    if (!wanted.has(base) || !Object.keys(SHARD_PARTITIONS).some((script) => base === script || base.startsWith(`${script} `))) continue
    const variable = suffix[1] ?? suffix[2]
    const binding = /^\$\{\{\s*matrix\.([A-Za-z_][\w-]*)\s*\}\}$/.exec(String(step.env?.[variable] ?? '').trim())
    if (!binding || !matrixKeys(step.matrix).includes(binding[1])) continue
    const values = (step.matrix[binding[1]] ?? []).map(String)
    const n = values.length
    const complete = n > 0 && values.every((value) => new RegExp(`^\\d+/${n}$`).test(value))
      && new Set(values).size === n && [...Array(n).keys()].every((k) => values.includes(`${k}/${n}`))
    if (complete) return { key: binding[1], values }
  }
  return null
}

/**
 * 計畫裡每條指令 → CI 裡跑它的 step 清單 [{ job, jobName, matrix, step, onlyCell?, shards? }]。找不到 = 空陣列(那條指令不能由 CI 作證)。
 * steps = scripts/gates/static/ci-steps-for-changes.mjs 的 ciSteps(ci.yml,含準備步驟);packageScripts = package.json scripts。純函式。
 * onlyCell = 那一步只在 matrix 某一格跑(規則 4a);shards = 分片(規則 4b)。step.checkout === 'other' 的 job 不算(規則 4)。
 */
export function mapPlanCommandsToCiSteps({ commands, steps, packageScripts }) {
  const out = new Map()
  const directoryKey = (directory) => norm(directory || '.').replace(/^\.\/+/, '').replace(/\/+$/, '') || '.'
  const sameDirectory = (stepDirectory, commandDirectory) => directoryKey(stepDirectory) === directoryKey(commandDirectory)
  for (const command of commands) {
    const wanted = equivalentForms(command.argv.join(' '), packageScripts)
    const hits = []
    // 規則 7:完成條件看輸出、又沒有「結束碼 0 ⇒ 成立」的出處 → CI 讀回作不了證
    if (!exitCodeImpliesCompletion(command)) { out.set(command.id, hits); continue }
    for (const step of steps) {
      if (step.checkout === 'other') continue
      if (!sameDirectory(step.workingDirectory, command.cwd)) continue
      let shards = null
      const matches = step.commands.some((line) => {
        const forms = equivalentForms(line, packageScripts)
        if ([...forms].some((form) => wanted.has(form))) return true
        shards = shardPartitionOf(step, wanted, forms)
        return shards !== null
      })
      if (!matches) continue
      const onlyCell = matrixOnlyCell(step)
      hits.push({ job: step.job, jobName: step.jobName, matrix: Boolean(step.matrix), step: step.step,
        ...(step.matrix ? { matrixKeys: matrixKeys(step.matrix) } : {}), ...(onlyCell ? { onlyCell } : {}), ...(shards ? { shards } : {}) })
    }
    out.set(command.id, hits)
  }
  return out
}

/** 一維能不能由 CI 作證:每條指令都至少有一個 CI step。純函式。 */
export function ciAttestableDimension(dimension, mapping) {
  const missing = dimension.commandIds.filter((id) => !(mapping.get(id)?.length))
  return { attestable: missing.length === 0, missing }
}

/** 讀回的 job 是不是 ci.yml 那個 job 的執行(matrix 的格子名是「名字 (值, …)」)。純函式。 */
const jobInstanceOf = (jobName, matrix) => (observed) => observed.name === jobName || (matrix && observed.name.startsWith(`${jobName} (`))

/** matrix 格子名「名字 (v1, v2)」→ { 鍵: 值 }(照 matrix 鍵的順序);讀不出 = null(當成每一格都要跑,不放寬)。 */
function cellOf(instanceName, place) {
  const match = /^ \((.*)\)$/.exec(String(instanceName).slice(place.jobName.length))
  const keys = place.matrixKeys ?? []
  if (!match || !keys.length) return null
  const values = match[1].split(', ')
  return values.length === keys.length ? Object.fromEntries(keys.map((key, index) => [key, values[index]])) : null
}

/**
 * CI 驗的是不是稽核那棵樹(接受規則 6)。baseTips = { [base 分支名]: 讀取當下的 tip sha | null }(readBaseBranchTips 讀);
 * baseAncestry = { [tip sha]: true | false | null }(呼叫端在本機 git 量:是祖先 / 不是 / 量不到)。PR 物件的 base.sha 不看(會陳舊,見檔頭規則 6)。
 * 回傳 { ok: true, binding } 或 { ok: false, reason }。純函式。
 */
export function treeBindingOf({ run, head, baseAncestry = null, baseTips = null }) {
  const event = run?.event
  if (event === 'push' || event === 'workflow_dispatch') return { ok: true, binding: { kind: 'head-checkout' } }
  if (event !== 'pull_request') return { ok: false, reason: `事件 ${event ?? '(讀不到)'} 簽出的不一定是 head —— 只接受 push / workflow_dispatch / pull_request` }
  const refs = [...new Set((run.pull_requests ?? []).filter((pr) => pr?.head?.sha === head).map((pr) => pr?.base?.ref).filter((ref) => typeof ref === 'string' && ref !== ''))]
  if (!refs.length) return { ok: false, reason: 'pull_request 執行讀不到 base(run.pull_requests 沒有這個 head 的 PR)—— 合併結果的樹量不到,不接受' }
  const tips = refs.map((ref) => ({ ref, tip: baseTips?.[ref] })).filter((item) => GIT_OID.test(String(item.tip)))
  if (!tips.length) return { ok: false, reason: `base 分支 ${refs.join(', ')} 讀取當下的 tip 讀不到 —— PR 物件的 base.sha 會陳舊、不能代替,不接受` }
  for (const { ref, tip } of tips) {
    const ancestor = baseAncestry?.[tip]
    if (ancestor === true) return { ok: true, binding: { kind: 'pull-request-base-ancestor', base: tip } }
    if (ancestor === false) return { ok: false, reason: `pull_request 執行驗的是 head 併進 ${ref} 的合併結果,而 ${ref} 現在的 tip ${tip} 不是 head 的祖先(分支落後 main)—— 那不是稽核的樹` }
  }
  return { ok: false, reason: `base 分支 tip ${tips.map((item) => item.tip).join(', ')} 與 head 的祖先關係量不到(本機沒有那個 commit?先 git fetch)—— 不接受` }
}

/**
 * 接受規則 6 的 tip 讀取:pull_request 執行裡這個 head 的每個 PR 的 base 分支,讀取當下的 tip(GET git/ref/heads/<ref>)。
 * ghGet = run-deterministic-deep-audit.mjs 的唯讀 GET(讀不到會丟錯)→ 該分支記 null(= 量不到,不接受)。非 pull_request 回 {}。
 */
export async function readBaseBranchTips({ ghGet, run, head }) {
  const tips = {}
  if (run?.event !== 'pull_request') return tips
  for (const pr of run.pull_requests ?? []) {
    const ref = pr?.base?.ref
    if (pr?.head?.sha !== head || typeof ref !== 'string' || ref === '' || ref in tips) continue
    try {
      const response = await ghGet(`git/ref/heads/${ref}`)
      const sha = response?.object?.sha
      tips[ref] = response?.ref === `refs/heads/${ref}` && GIT_OID.test(String(sha)) ? sha : null
    } catch {
      tips[ref] = null
    }
  }
  return tips
}

/**
 * 判一次 CI 執行能不能替一維作證。run = workflow run 讀回;jobs = 那次執行的 job 讀回(含 steps);head = 稽核快照 HEAD;
 * baseAncestry = 規則 6 的祖先關係(見 treeBindingOf)。回傳 { ok: true, steps, treeBinding } 或 { ok: false, reasons }。純函式。
 */
export function judgeCiAttestation({ dimension, mapping, run, jobs, jobsComplete, head, tree = null, workflowFile, repository, baseAncestry = null, baseTips = null }) {
  const reasons = []
  if (!run) return { ok: false, reasons: ['讀不到 CI 執行'] }
  if (!GIT_OID.test(String(head))) reasons.push(`稽核的 HEAD 不是 40 碼 commit:${head}`)
  if (run.head_sha !== head) reasons.push(`CI 執行的 head_sha ${run.head_sha} 不是稽核的 HEAD ${head}`)
  if (tree && run.head_commit?.tree_id && run.head_commit.tree_id !== tree) reasons.push(`CI 執行的 tree ${run.head_commit.tree_id} 不是稽核的 tree ${tree}`)
  const binding = treeBindingOf({ run, head, baseAncestry, baseTips })
  if (!binding.ok) reasons.push(binding.reason)
  if (!String(run.path ?? '').endsWith(`/${workflowFile}`) && run.path !== `.github/workflows/${workflowFile}`) reasons.push(`workflow 是 ${run.path},不是 ${workflowFile}`)
  if (run.repository?.full_name && run.repository.full_name !== repository) reasons.push(`repository 是 ${run.repository.full_name},不是 ${repository}`)
  if (run.status !== 'completed' || run.conclusion !== 'success') reasons.push(`CI 執行 ${run.status}/${run.conclusion},不是 completed/success`)
  if (!jobsComplete) reasons.push('job 清單讀不完整 —— 量不到,不接受')
  const attested = []
  for (const commandId of dimension.commandIds) {
    const places = mapping.get(commandId) ?? []
    if (!places.length) { reasons.push(`${commandId}:ci.yml 沒有這條指令`); continue }
    for (const place of places) {
      const instances = (jobs ?? []).filter(jobInstanceOf(place.jobName, place.matrix))
      if (!instances.length) { reasons.push(`${commandId}:讀回的 job 裡沒有「${place.jobName}」`); continue }
      const shardCells = new Set()
      let ran = 0
      for (const instance of instances) {
        const cell = place.onlyCell || place.shards ? cellOf(instance.name, place) : null
        // 規則 4a:只在某一格跑的 step,其他格子本來就不跑它(讀不出格子 = 當成該跑,不放寬)
        if (place.onlyCell && cell && cell[place.onlyCell.key] !== place.onlyCell.value) continue
        ran += 1
        const step = (instance.steps ?? []).find((item) => item.name === place.step)
        if (instance.conclusion !== 'success') reasons.push(`${commandId}:job「${instance.name}」結論 ${instance.conclusion}`)
        else if (!step) reasons.push(`${commandId}:job「${instance.name}」讀回沒有 step「${place.step}」`)
        else if (step.conclusion !== 'success') reasons.push(`${commandId}:job「${instance.name}」的 step「${place.step}」結論 ${step.conclusion}`)
        else {
          attested.push({ commandId, job: place.job, jobName: instance.name, jobId: instance.id, step: place.step, conclusion: 'success' })
          if (place.shards && cell) shardCells.add(cell[place.shards.key])
        }
      }
      if (place.onlyCell && !ran) reasons.push(`${commandId}:讀回的「${place.jobName}」沒有 matrix.${place.onlyCell.key} == '${place.onlyCell.value}' 那一格`)
      // 規則 4b:分片每一格都要讀回而且 success,少一格 = 沒掃完
      if (place.shards) {
        const missing = place.shards.values.filter((value) => !shardCells.has(value))
        if (missing.length) reasons.push(`${commandId}:分片 ${missing.join(', ')} 沒有成功讀回 —— 分片沒到齊就不等於全掃`)
      }
    }
  }
  return reasons.length ? { ok: false, reasons } : { ok: true, steps: attested, treeBinding: binding.binding }
}

/**
 * 讀 head 的最新一次 PR CI 執行與它的 job。ghGet(path) → 解析後的 JSON(唯讀 GET,path 相對 repos/<repository>/)。
 * 回傳 { run, jobs, jobsComplete } 或 { error }。篩選沒生效(回來的不是這個 head)= error。
 */
export async function readCiRunForHead({ ghGet, workflowFile, head }) {
  const runs = await ghGet(`actions/workflows/${workflowFile}/runs?head_sha=${head}&per_page=20`)
  const list = Array.isArray(runs?.workflow_runs) ? runs.workflow_runs : null
  if (!list) return { error: '讀不到 workflow runs' }
  if (list.some((item) => item.head_sha !== head)) return { error: 'head_sha 篩選沒生效(回來的執行不是這個 commit)' }
  if (!list.length) return { error: `這個 commit(${head})沒有 ${workflowFile} 的執行` }
  const run = [...list].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)) || (b.run_attempt ?? 0) - (a.run_attempt ?? 0))[0]
  const jobs = []
  let total = null
  for (let page = 1; page <= 30; page += 1) {
    const response = await ghGet(`actions/runs/${run.id}/jobs?filter=latest&per_page=${JOBS_PER_PAGE}&page=${page}`)
    if (!Array.isArray(response?.jobs)) return { error: `讀不到執行 ${run.id} 的 job` }
    total = response.total_count
    jobs.push(...response.jobs)
    if (jobs.length >= total || !response.jobs.length) break
  }
  return { run, jobs, jobsComplete: Number.isInteger(total) && jobs.length === total }
}

/**
 * 接受規則 6 的祖先關係:pull_request 執行裡這個 head 的每個 base 分支,讀取當下的 tip(baseTips)是不是 head 的祖先(本機 git 量)。
 * `git merge-base --is-ancestor` 結束碼 0 = 是、1 = 不是、其他(本機沒有那個 commit 等)= 量不到(null)。以 tip 為鍵。
 * 呼叫:run-deterministic-deep-audit.mjs --from-ci(寫收據前)、verify-deep-audit-coverage.mjs(驗收時重量收據記的 tip,不信收據自述的祖先關係)。
 */
export function measureBaseAncestry(repoRoot, run, head, baseTips = null) {
  const out = {}
  if (run?.event !== 'pull_request') return out
  for (const pr of run.pull_requests ?? []) {
    const tip = baseTips?.[pr?.base?.ref]
    if (pr?.head?.sha !== head || !GIT_OID.test(String(tip)) || tip in out) continue
    const result = spawnSync('git', ['merge-base', '--is-ancestor', tip, head], { cwd: repoRoot, encoding: 'utf8' })
    out[tip] = result.status === 0 ? true : result.status === 1 ? false : null
  }
  return out
}

/** job 的簽出是不是預設那一棵(每個 actions/checkout 都沒有 ref / repository / path;一個都沒有 = 沒簽出 repo)。純函式。 */
export function jobCheckoutKind(job) {
  const checkouts = (job?.steps ?? []).filter((step) => /^actions\/checkout@/.test(String(step?.uses ?? '')))
  if (!checkouts.length) return 'other'
  return checkouts.every((step) => !step.with?.ref && !step.with?.repository && !step.with?.path) ? 'default' : 'other'
}

/**
 * 讀 repo 裡的 ci.yml / package.json / release-workflow.json,回傳 { steps, packageScripts, workflowFile, repository }。
 * steps 含準備步驟(build:lib / build-storybook 也是計畫裡的指令)與每個 job 的簽出種類(規則 4)。
 * 稽核快照的 HEAD 與工作樹相同時(--from-ci 會先擋髒工作樹),這份 ci.yml 就是那次 CI 跑的那一份。
 */
export function loadCiAttestationContext(repoRoot) {
  const automation = JSON.parse(readFileSync(resolve(repoRoot, 'infra/governance/release-workflow.json'), 'utf8')).automation
  const workflowFile = automation.ciWorkflow.file
  const yaml = createRequire(resolve(repoRoot, 'package.json'))('yaml')
  const doc = yaml.parse(readFileSync(resolve(repoRoot, '.github/workflows', workflowFile), 'utf8'))
  const readTest = (path) => { try { return readFileSync(resolve(repoRoot, path), 'utf8') } catch { return '' } }
  const steps = ciSteps(doc, { keepPrep: true }).map((step) => ({
    ...step, commands: withPairedBaselines(step.commands, readTest), checkout: jobCheckoutKind(doc?.jobs?.[step.job]) }))
  const packageScripts = JSON.parse(readFileSync(resolve(repoRoot, 'package.json'), 'utf8')).scripts ?? {}
  return { steps, packageScripts, workflowFile, repository: automation.repository }
}
