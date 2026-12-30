// ═══════════════════════════════════════════════════════════════════════════
// 閘的 meta-test 共用跑法:「現況必綠 + 對照組必紅」
// ═══════════════════════════════════════════════════════════════════════════
//
// 兩種叫法,跑的是同一件事:
//   node scripts/lib/gate-selftest-meta.mjs <閘的路徑>   一次一支閘。夜間分道的閘成員、CI、package.json 都這樣叫;閘不必另開測試檔
//   import { runGateSelftestMeta }                      測試檔除了這兩面還要多驗別的時候用
//
// @gate-contract
//   保證: 點名的那支閘現況是綠的,而且它的對照組(--selftest:把它保證的東西弄壞)真的讓它紅 —— 那支閘的綠燈不是恆綠。
//   紅: 現況判定紅、對照組沒被抓到、那支閘的程式根本不讀對照組的參數、閘說它沒量到(儀器失效),或沒有恰好點名一支閘 → 結束碼不是 0。
//   綠: 兩面都照預期才綠;略過只認閘自己印的缺前置 / 起不了瀏覽器標記,必需瀏覽器的 lane 裡連略過也紅。
//
// **為什麼需要這一支**(2026-09-21):`audit-gate-meta-test-coverage` 要求每一支 checker gate
// 都有人證明它**在該紅的時候會紅**。當天機械盤點:87 支閘裡
// 41 支沒有 —— 而那支稽核**自己也沒有任何執行面呼叫它**,所以這 47% 的缺口從來沒有人看見。
// 它們大多早就自帶 `--selftest`(注入合成違規、必須被抓到),缺的只是「有人去跑」。
//
// 約定:
//   `node <閘>`              → 0 = 現況乾淨;其他 = 紅
//   `node <閘> --selftest`   → 0 = 合成違規**被抓到**(量具有效);非 0 = 假綠
//   「略過」**只認閘主動印出的標記**,不認退出碼(標記的單一來源:lib/launch-browser.mjs):
//     MISSING-BUILD / STALE-BUILD / 既有的缺前置訊息 → 缺前置,略過
//     SKIPPED-ENV(或 Playwright 自己的啟動失敗訊息)→ 起不了瀏覽器,略過;
//       但 GOVERNANCE_BROWSER_REQUIRED=1 的 lane 裡 → 紅
//     INSTRUMENT-FAIL / BROWSER-REQUIRED → **一律紅**,優先於任何略過判斷
//
// 兩面缺一不可:只跑 baseline 的綠燈是零證據(M32 sub-invariant「儀器要先有對照組」)。
//
// **2026-09-25 根因修正(M37:沒量到被讀成沒發生)**:第一版把 `exit 2` 一律讀成「起不了環境 → 略過」。
// 而 openStory(lib/launch-browser.mjs)上線後,十支瀏覽器閘(agent-fab-hit-area / color-scheme /
// combobox-single-path / data-table-pinned-resize / focus-indicator / form-gap-token / overlay-shortcut-scope /
// pagination-narrow-ladder / switch-thumb-ring / virtual-cursor-modality)在 story 開不起來時同樣 exit 2 ——
// 於是**真正的儀器失效**在這裡被印成「略過 … 起不了環境」、exit 0。閘自己的檔頭寫著「不是產品裁決,
// 也不算通過」,到了這一層卻被讀成通過。兩支閘(dialog-height / menu-message-row)還因此刻意改用 exit 1
// 繞開這條誤讀 —— 規則重犯代表缺的是這一層的判準,不是各閘再繞一次。
// 同一個病的另兩面一併收掉:
//   · agent-logo-brand-scale / agent-panel-fixed-anatomy 的**內建自測失敗**也是 exit 2 → 以前被略過,現在紅;
//   · 五支手寫的 meta-test(action-bar-toolbar 等)各自抄了一份「exit 2 = 略過」→ 改呼叫本檔(M17)。

import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { isDirectRun } from './direct-run.mjs'
import { maskComments } from './source-comments.mjs'
import { productRedLines } from './product-red-lines.mjs'
import {
  BROWSER_REQUIRED_ENV,
  BROWSER_REQUIRED_MARKER,
  INSTRUMENT_FAIL_MARKER,
  MISSING_BUILD_MARKER,
  SKIPPED_ENV_MARKER,
  STALE_BUILD_MARKER,
  isBrowserRequired,
} from './launch-browser.mjs'

const literal = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// 「儀器失效」—— 開了卻沒量到。任何輸出含這個標記:不是略過、也不是通過。
// 建置快照不完整(lib/storybook-static-snapshot.mjs)印的也是同一個字(那支會交付給 consumer、
// 不 import 本 repo 的 launch-browser,所以字串寫在那邊;test-storybook-static-snapshot 斷言兩邊一致)。
const INSTRUMENT_FAIL = new RegExp(`\\b${literal(INSTRUMENT_FAIL_MARKER)}\\b`, 'u')

// 「必需瀏覽器的 lane 起不了瀏覽器」—— 紅(launch-browser.mjs exitOnBrowserLaunchFailure 印的)。
const BROWSER_REQUIRED_FAIL = new RegExp(`\\b${literal(BROWSER_REQUIRED_MARKER)}\\b`, 'u')

// 「環境起不來」——瀏覽器根本開不了。SKIPPED-ENV 是共用政策印的;另外三句是 Playwright 自己的啟動失敗訊息
//(閘直接 launchBrowser() 沒接住時,未攔截例外的第一行就是它們)。
const SKIP_PATTERN = new RegExp(`${literal(SKIPPED_ENV_MARKER)}|Failed to launch|browserType\\.launch|Executable doesn't exist`, 'u')

// 「缺前置條件」——storybook-static 不存在或過時。
//
// **2026-09-21 必須單獨認這一條的理由**:gate-meta lane 是在 repo 的**拋棄式快照**裡跑的
// (`scripts/tools/run-gate-meta-tests.mjs` 的 snapshotRoot),而 `storybook-static` 是 gitignore 的建置產物,
// 快照裡**不存在**。缺它的時候各閘的退出碼並不一致 —— 實測 `focus-indicator-invariants` 是 2、
// 而 `pagination-narrow-ladder-invariant` 與 `agent-fab-hit-area-invariant` 是 **1**
// (原文:`✗ storybook-static missing. Run \`npm run build-storybook\` first.`)。
// 認訊息而不是只認退出碼:訊息是閘自己印的、語意明確,退出碼在各閘之間不一致。
// **2026-10-14 起(SM2)**:gate-meta 分 lane。storybook: "absent" 的 lane 保證沒有建置,在那裡印出這個略過 =
// 放錯 lane,runner(scripts/tools/run-gate-meta-tests.mjs)判紅並指名;storybook: "lane-build" 的 lane 先 build 再跑,
// 並宣告 GOVERNANCE_BROWSER_REQUIRED=1 —— 下面第 3 步就把缺建置判成 prerequisite-required(紅)。
// MISSING-BUILD 是 2026-09-25 起的標準標記(launch-browser.mjs requireStorybookBuild);
// 後兩句是更早的閘已經在印的訊息,保留辨認。
const MISSING_PREREQUISITE_MESSAGE = new RegExp(
  `\\b${literal(MISSING_BUILD_MARKER)}\\b|\\b${literal(STALE_BUILD_MARKER)}\\b|storybook-static missing|Run \`npm run build-storybook\``, 'u')

// **第三種形狀(2026-09-21 夜間 lane 實測抓到)**:有些閘**根本沒有守衛**,缺 storybook-static
// 時是直接 ENOENT 崩掉(例:`color-scheme-invariant` 的
// `lstat '.../governance-repository-snapshot-XXXX/repo/storybook-static'`),
// 輸出裡只有 Node 的堆疊,沒有任何人話訊息。
// 判準刻意用「兩個條件同時成立」而不是單一寬鬆字串:必須是檔案不存在類的錯誤,
// **而且**出錯的路徑指向 storybook-static —— 這樣不會把真正的失敗吃掉。
// **「storybook-static」必須是建置根目錄那一段路徑**(2026-09-27),不是子字串:各閘從建置凍結的獨佔快照叫
// `storybook-static-snapshot-XXXX`(lib/storybook-static-snapshot.mjs SNAPSHOT_PREFIX),快照裡缺檔是儀器失效
// (複製不完整 / 被別人清掉),不是「本來就沒有建置」—— 子字串比對會把它讀成「缺前置 → 略過」、exit 0。
// 判準:`storybook-static` 前後是路徑分隔 / 引號 / 空白 / 括號 / 行首行尾;後面接 `-`(snapshot 目錄名)就不算。
const BUILD_ROOT_SEGMENT = /(^|[/\\'"`\s(])storybook-static(?=$|[/\\'"`\s),:])/mu
const isMissingStorybookCrash = (text) => (
  /ENOENT|no such file or directory/u.test(text) && BUILD_ROOT_SEGMENT.test(text)
)

const missingPrerequisite = (text) => MISSING_PREREQUISITE_MESSAGE.test(text) || isMissingStorybookCrash(text)

/**
 * 一次閘執行的判定(純函式;順序即優先序,前面的先贏)。
 * @param {{ status: number|null, text: string }} run   閘的退出碼與完整輸出(stdout + stderr)
 * @param {{ browserRequired?: boolean }} [context]
 * @returns {{ verdict: 'instrument-fail'|'browser-required'|'skip-prerequisite'|'prerequisite-required'|'skip-env'|'env-required'|'pass'|'fail' }}
 */
export function classifyGateRun({ status, text }, { browserRequired = isBrowserRequired() } = {}) {
  // 1. 儀器失效:沒量到 ≠ 沒發生。放在所有略過判斷之前 —— 輸出裡同時出現缺前置字樣也一樣紅。
  if (INSTRUMENT_FAIL.test(text)) return { verdict: 'instrument-fail' }
  // 2. 必需瀏覽器的 lane 起不了瀏覽器
  if (BROWSER_REQUIRED_FAIL.test(text)) return { verdict: 'browser-required' }
  // 3. 缺前置(閘明確說了「沒有建置 / 建置過時」):一般環境略過;**必需瀏覽器的 lane 紅**(2026-09-27)——
  //    那些 job 自己先 build-storybook 才跑閘,在那裡缺建置 / 建置過時 = 這個 job 壞了,不是「這裡本來就沒有」。
  //    先前這一步不看 browserRequired:CI 瀏覽器 job 缺建置會被印成「略過 … 缺 storybook-static」、exit 0(整批靜默通過,M37)。
  if (missingPrerequisite(text)) return { verdict: browserRequired ? 'prerequisite-required' : 'skip-prerequisite' }
  // 4. 起不了瀏覽器:一般環境略過;必需瀏覽器的 lane 紅
  if (SKIP_PATTERN.test(text)) return { verdict: browserRequired ? 'env-required' : 'skip-env' }
  // 5. 其餘只看退出碼 —— **包括 2**:沒有標記的 exit 2 不是略過
  return { verdict: status === 0 ? 'pass' : 'fail' }
}

/**
 * `--selftest` 成功時的一行輸出(2026-11-14,A7 ⑤;plan 第二節第 2 點):這一行若含任何會被上面 classifyGateRun 讀成標記的字樣
 * (儀器失效 / 必需瀏覽器 / 缺建置 / 起不了環境)就**丟例外、不印** —— 成功的對照組常常是「故意造出儀器失效並被認出來」,
 * 原樣印出那則訊息會讓 meta-test 把整個 selftest 讀成儀器失效或略過。判準直接呼叫 classifyGateRun(必需瀏覽器的 lane 視角),
 * 不另抄一份字樣清單:認標記的規則只住在本檔。例外訊息只說會被讀成哪一種、不重印字樣本身。
 * @param {string} line
 */
export function printSelftestLine(line) {
  const { verdict } = classifyGateRun({ status: 0, text: String(line) }, { browserRequired: true })
  if (verdict !== 'pass') throw new Error(`selftest 的正常輸出不得含機讀標記字樣(這一行會被 meta-test 讀成「${verdict}」;字樣本身不印)`)
  console.log(line)
}

/**
 * 一支配對測試可以連呼叫幾次、一次一支閘(同一族的閘共用一個檔,不必每支閘各開一個只差檔名的檔)。所以這裡不 process.exit:
 * 任何一支紅 → exitCode 1,後面幾支照跑,結束碼不會被後面的綠蓋掉。配對怎麼認:lib/gate-meta-test-inventory.mjs discoverGateMetaTestPairs。
 *
 * @param {string} gate 閘的檔名(相對 repo 根,例如 `scripts/gates/browser/button-variant-invariant.mjs`)
 * @param {{ baseArgs?: string[], selftestArgs?: string[], once?: string[] }} [options] 現況 / 對照組各自的參數;`once` = 這幾個參數一趟就量完兩面。
 *   都沒給、而閘讀 `--with-selftest`(現況與對照組同一趟)→ 只跑那一趟:分兩趟跑,現況會整份量兩遍(BL-055,2026-12-28 夜間有三支因此撞單支預算)
 * @returns {boolean} 這一支有沒有過(略過也算 true,略過的那一行照印)
 */
// 判定行印在閘輸出的前後各一次:夜間 runner(scripts/tools/run-gate-meta-tests.mjs)失敗時只留最後 12 行,判定行只印在前面就被閘的
// 長輸出推掉 —— 2026-12-06 夜間 test-layout-body-edges-invariant 紅了卻看不到是「對照組儀器失效」(BL-055)。
function failWith(verdictLine, text) {
  console.error(`${verdictLine}\n${text}${text.endsWith('\n') ? '' : '\n'}↑ ${verdictLine}`)
}

// 手寫反例仍由原測試負責。只把注入前的第一次檢查和 CI 直接入口合併，原樣保留診斷與失敗碼。
export function runGateBaseline(args) {
  const run = spawnSync(process.execPath, ['--', ...args], { cwd: new URL('../../', import.meta.url), stdio: 'inherit' })
  if (run.error) throw run.error
  if (run.status !== 0) process.exit(run.status ?? 1)
}

export function runGateSelftestMeta(gate, { baseArgs, selftestArgs, once } = {}) {
  const run = (args) => {
    const r = spawnSync(process.execPath, [gate, ...args], { stdio: 'pipe', encoding: 'utf8' })
    return { status: r.status, text: `${r.stdout ?? ''}${r.stderr ?? ''}` }
  }
  const browserRequired = isBrowserRequired()

  // 不讀這個參數的閘會把它當沒看到、照現況跑一次就結束碼 0,被讀成「對照組被抓到」(BL-943)
  const source = maskComments(readFileSync(gate, 'utf8'), { path: gate })
  // 自測:有兩支不分參數、每次都先跑,也算。分片與同時開幾個瀏覽器:多半經共用的 shardFromArgs() / lanesFromArgs() 讀,字面上沒有那個參數;只引入、沒呼叫的不算
  const reads = (arg) => (arg === '--selftest' ? /selftest/i.test(source) : source.includes(arg) || (arg === '--shard' && /\bshardFromArgs\(/.test(source)) || (arg === '--lanes' && /\blanesFromArgs\(/.test(source)))
  const both = once ?? (!baseArgs && !selftestArgs && reads('--with-selftest') ? ['--with-selftest'] : null)
  const controlArgs = both ?? selftestArgs ?? ['--selftest']
  const unread = controlArgs.map((arg) => arg.split('=')[0]).filter((arg) => arg.startsWith('--') && !reads(arg))
  if (unread.length) {
    console.error(`✗ ${gate} 的程式沒有讀 ${unread.join('、')} —— 對照組沒有跑,這支閘的綠燈是零證據`)
    process.exitCode = 1
    return false
  }

  const base = run(both ?? baseArgs ?? [])
  const baseVerdict = classifyGateRun(base, { browserRequired }).verdict
  if (baseVerdict === 'skip-prerequisite') {
    console.log(`· 略過:${gate} 缺 storybook-static(exit ${base.status})—— 這是缺前置,不是產品壞掉;`)
    console.log('  真正的紅綠由 CI 的瀏覽器 job 裁決(那裡會先 build-storybook)。')
    return true
  }
  if (baseVerdict === 'skip-env') {
    console.log(`· 略過:${gate} 起不了環境(exit ${base.status};閘印了 ${SKIPPED_ENV_MARKER} 或 Playwright 啟動失敗)`)
    return true
  }

  let ok = true
  const settle = () => { if (!ok) process.exitCode = 1; return ok }
  const explain = {
    'instrument-fail': `✗ baseline 儀器失效(exit ${base.status};輸出含 ${INSTRUMENT_FAIL_MARKER})—— 沒量到不是略過,也不是通過`,
    'browser-required': `✗ baseline 起不了瀏覽器,而這個 lane 宣告 ${BROWSER_REQUIRED_ENV}=1(exit ${base.status})—— 不准略過`,
    'env-required': `✗ baseline 起不了瀏覽器,而這個 lane 宣告 ${BROWSER_REQUIRED_ENV}=1(exit ${base.status})—— 不准略過`,
    'prerequisite-required': `✗ baseline 缺建置 / 建置過時(exit ${base.status};輸出含 ${MISSING_BUILD_MARKER} / ${STALE_BUILD_MARKER} 或缺 storybook-static),而這個 lane 宣告 ${BROWSER_REQUIRED_ENV}=1 —— 這個 job 自己會先 build-storybook,缺了就是 job 壞了,不准略過`,
    fail: `✗ ${both ? '現況紅,或對照組沒讓閘紅(兩面同一趟,看下面哪一面)' : 'baseline 應該綠卻紅'}(exit ${base.status})${base.status === 2 ? '—— exit 2 不是略過:略過只認閘明確印出的缺前置 / 環境標記' : ''}`,
  }
  // 同一趟裡還有別的紅行:那是裁決,第一行就要照紅講,不能寫成只有儀器失效(ci-instrument-rerun 會照那一行重跑)
  const alsoRed = baseVerdict === 'instrument-fail' ? productRedLines(base.text) : []
  if (alsoRed.length) explain['instrument-fail'] = `✗ baseline 應該綠卻紅(exit ${base.status}):除了沒量到的,還有 ${alsoRed.length} 行別的紅,第一行 ${alsoRed[0]}`
  if (baseVerdict !== 'pass') {
    failWith(explain[baseVerdict], base.text)
    ok = false
  } else {
    console.log(`✓ baseline PASS(現況乾淨):${gate}`)
  }

  if (both) {
    if (ok) console.log(`✓ 對照組被抓到(閘在該紅的時候會紅):${gate}(與現況同一趟)`)
    return settle()
  }

  const control = run(controlArgs)
  const controlVerdict = classifyGateRun(control, { browserRequired }).verdict
  if (controlVerdict === 'skip-prerequisite' || controlVerdict === 'skip-env') {
    console.log(`· 略過:${gate} 的對照組起不了環境`)
    return settle()
  }
  if (controlVerdict === 'instrument-fail') {
    failWith(`✗ 對照組儀器失效(exit ${control.status};輸出含 ${INSTRUMENT_FAIL_MARKER})—— 沒量到不得讀成「對照組被抓到」`, control.text)
    ok = false
  } else if (controlVerdict === 'browser-required' || controlVerdict === 'env-required') {
    failWith(`✗ 對照組起不了瀏覽器,而這個 lane 宣告 ${BROWSER_REQUIRED_ENV}=1(exit ${control.status})—— 不准略過`, control.text)
    ok = false
  } else if (controlVerdict === 'prerequisite-required') {
    failWith(`✗ 對照組缺建置 / 建置過時,而這個 lane 宣告 ${BROWSER_REQUIRED_ENV}=1(exit ${control.status})—— 這個 job 自己會先 build,缺了就是 job 壞了,不准略過`, control.text)
    ok = false
  } else if (controlVerdict !== 'pass') {
    failWith(`✗ 對照組沒讓閘紅 —— 這支閘的綠燈是零證據(exit ${control.status})`, control.text)
    ok = false
  } else {
    console.log(`✓ 對照組被抓到(閘在該紅的時候會紅):${gate}`)
  }

  return settle()
}

if (isDirectRun(import.meta.url)) {
  const [gate, ...rest] = process.argv.slice(2)
  if (!gate || gate.startsWith('-') || rest.length) {
    console.error('用法:node scripts/lib/gate-selftest-meta.mjs <閘的路徑(相對 repo 根)>;一次一支,不收別的參數')
    process.exit(2)
  }
  runGateSelftestMeta(gate)
}
