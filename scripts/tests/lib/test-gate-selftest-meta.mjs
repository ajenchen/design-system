#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: 「閘要有對照組」的共用跑法,能正確分辨各種局面 ——
 *         缺前置(快照裡沒有 storybook-static)/ 起不了瀏覽器 / 儀器失效 / 閘真的紅 / 閘是假綠。
 *         前兩種不得被報成「產品壞掉」;**儀器失效(INSTRUMENT-FAIL)與沒有標記的 exit 2 不得被讀成略過或通過**;
 *         宣告 GOVERNANCE_BROWSER_REQUIRED=1 的 lane 起不了瀏覽器也不得略過。
 *         當指令用(`node scripts/lib/gate-selftest-meta.mjs <閘>`)跟測試檔呼叫它是同一個結果,沒有恰好點名一支閘就不跑、結束碼 2。
 *   紅: (1) 把「認訊息」那一段拆掉退回只認退出碼 2 的第一版 → 缺前置兩格立刻紅(2026-09-21 實測);
 *       (2) 拿 2026-09-25 修正前的 lib 跑(`--lib=<舊版路徑>`)→ 「INSTRUMENT-FAIL + exit 2」那幾格印出
 *           「略過 … 起不了環境」而紅(2026-09-25 實測:舊版 20 格裡 10 格不符,「story 開不起來 exit 2」那格正是印了「略過 … 起不了環境」);
 *       (3) 拿 2026-09-27 修正前的 lib 跑 → 「ENOENT 在 storybook-static-snapshot-XXXX 底下」那格被讀成缺前置而略過、
 *           「缺建置 + GOVERNANCE_BROWSER_REQUIRED=1」那兩格被讀成略過 —— 三格都紅。
 *   綠: 每一格都對時綠。不是抽籤 —— 用**合成假閘**(退出碼與輸出由測試指定;儀器失效 / 缺建置那幾格
 *        直接呼叫 lib/launch-browser.mjs 的真實 StoryRenderInstrumentError / requireStorybookBuild 產生標記),
 *        不開瀏覽器、不依賴任何建置產物、子行程環境變數由測試指定,同一份 worktree 重複跑結果恆等。
 *
 * meta-test for lib/gate-selftest-meta.mjs —— 共用的「閘要有對照組」跑法本身也要有對照組。
 *
 * **為什麼需要(2026-09-21)**:gate-meta lane 是在 repo 的**拋棄式快照**裡跑的,
 * 而 `storybook-static` 是 gitignore 的建置產物、快照裡不存在。缺它的時候各閘的退出碼
 * **並不一致**(實測 focus-indicator 是 2、pagination 與 agent-fab-hit-area 是 1)。
 * 第一版只認退出碼 2,於是退出碼 1 的那些會被誤報成「baseline 應該綠卻紅」。
 *
 * **2026-09-25 反方向的同一個病(M37)**:lib 仍把「exit 2」一律讀成「起不了環境 → 略過」,而十支瀏覽器閘
 * 在 story 開不起來(openStory 丟 StoryRenderInstrumentError)時也是 exit 2 —— 儀器失效被印成略過、exit 0。
 * 現在略過只認閘明確印出的標記(MISSING-BUILD / STALE-BUILD / SKIPPED-ENV …),INSTRUMENT-FAIL 一律紅。
 *
 *   node scripts/tests/lib/test-gate-selftest-meta.mjs                # 驗目前的 lib
 *   node scripts/tests/lib/test-gate-selftest-meta.mjs --lib=<path>   # 拿另一份 lib 跑同一張判定表(對照組:舊版必紅)
 * @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M32 「任何量測／閘在拿它的**綠燈**當證據前,必須先證明它**在該紅的時候會紅**」
 * @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M37 「看不到 → 不得指控被測物,但也**不准默默放行**,可用樣本不足時要以**儀器失效**的名義紅」
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { runViaSymlink } from '../../lib/direct-run.mjs'
import { onlyNotRunning } from '../../lib/ds-source-harness.mjs'
import {
  BROWSER_REQUIRED_MARKER, INSTRUMENT_FAIL_MARKER, MISSING_BUILD_MARKER, SKIPPED_ENV_MARKER, STALE_BUILD_MARKER,
} from '../../lib/launch-browser.mjs'

const REPO_ROOT = fileURLToPath(new URL('../../..', import.meta.url))
const LAUNCH_BROWSER = join(REPO_ROOT, 'scripts/lib/launch-browser.mjs')
const SNAPSHOT_LIB = join(REPO_ROOT, 'scripts/lib/storybook-static-snapshot.mjs')
const libArg = process.argv.find((a) => a.startsWith('--lib='))?.slice('--lib='.length)
const LIB = libArg ? resolve(libArg) : join(REPO_ROOT, 'scripts/lib/gate-selftest-meta.mjs')
const work = mkdtempSync(join(tmpdir(), 'gate-selftest-meta-'))
let fail = 0

/** 說明裡寫了 --selftest、程式卻不讀它的假閘 */
function ignoringGate(name, code, out) {
  const path = join(work, 'scripts', `${name}.mjs`)
  writeFileSync(path, `// node ${name}.mjs --selftest\nconsole.log(${JSON.stringify(out)}); process.exit(${code})\n`)
  return path
}

/**
 * 造一支假閘:baseline 與 --selftest 各自的退出碼與輸出都可指定。
 * `baseCode` / `selfCode` 可以是 'instrument'(用真實 StoryRenderInstrumentError 印訊息、exit 2 —— 十支閘的形狀)
 * 或 'missing-build'(呼叫真實 requireStorybookBuild)或 'snapshot-incomplete'(真實 snapshotStorybookStatic 拒絕)。
 */
function fakeGate(name, { baseCode, baseOut = '', selfCode = 0, selfOut = '', requireArg = null, ignoresSelftest = false, both = null, prelude = '' }) {
  mkdirSync(join(work, 'scripts', 'lib'), { recursive: true })
  const branch = (code, out) => {
    if (code === 'instrument') {
      return `const { StoryRenderInstrumentError } = await import(${JSON.stringify(LAUNCH_BROWSER)})
const e = new StoryRenderInstrumentError({ storyId: 'design-system-components-combobox-展示--modes', kind: 'storybook-error', reason: 'Storybook 顯示錯誤頁', failedRequests: ['404 /assets/combobox.stories-x.js'] })
console.log(${JSON.stringify(out)}); console.error('✗ ' + e.message); console.error('✗ 儀器失效 —— 這次什麼都沒量到(exit 2,不是產品裁決,也不算通過)'); process.exit(2)`
    }
    if (code === 'missing-build') {
      return `const { requireStorybookBuild } = await import(${JSON.stringify(LAUNCH_BROWSER)})
console.log(${JSON.stringify(out)}); requireStorybookBuild(${JSON.stringify(join(work, 'no-such-build', 'index.json'))}); process.exit(0)`
    }
    if (code === 'snapshot-incomplete') {
      return `const { snapshotStorybookStatic } = await import(${JSON.stringify(SNAPSHOT_LIB)})
const { mkdirSync } = await import('node:fs'); const dir = ${JSON.stringify(join(work, `half-built-${name}`))}; mkdirSync(dir, { recursive: true })
try { snapshotStorybookStatic(dir) } catch (e) { console.error('✗ ' + e.message); process.exit(1) }
process.exit(0)`
    }
    return `console.log(${JSON.stringify(out)}); process.exit(${code})`
  }
  if (ignoresSelftest) return ignoringGate(name, baseCode, baseOut)
  writeFileSync(join(work, 'scripts', `${name}.mjs`), `
${prelude}
${requireArg ? `if (!process.argv.includes(${JSON.stringify(requireArg)})) { console.log('✗ 沒收到 ${requireArg}'); process.exit(1) }` : ''}
${both ? `if (process.argv.includes('--with-selftest')) { ${branch(both[0], both[1])} }` : ''}
if (process.argv.includes('--selftest')) {
${branch(selfCode, selfOut)}
} else {
${branch(baseCode, baseOut)}
}
`)
  return `scripts/${name}.mjs`
}

function runMeta(gatePath, { env = {}, options = null } = {}) {
  return runSource(`
import { runGateSelftestMeta } from ${JSON.stringify(LIB)}
${[gatePath].flat().map((gate) => `runGateSelftestMeta(${JSON.stringify(gate)}${options ? `, ${JSON.stringify(options)}` : ''})`).join('\n')}
`, env)
}

/** 把 lib 當指令叫。lib 的路徑由 `--lib=` 決定,harness 的來源審讀看不懂變數路徑,所以由暫存 runner 去叫 */
function runCommand(args, env = {}) {
  return runSource(`
import { spawnSync } from 'node:child_process'
process.exit(spawnSync(process.execPath, ${JSON.stringify(['--', LIB, ...args])}, { stdio: 'inherit' }).status ?? 1)
`, env)
}

function runSource(source, env) {
  writeFileSync(join(work, 'scripts', 'run-meta.mjs'), source)
  // 子行程環境由測試決定:就算這支測試本身跑在宣告 GOVERNANCE_BROWSER_REQUIRED=1 的 job 裡,判定表也不變
  const childEnv = { ...process.env, ...env }
  if (!('GOVERNANCE_BROWSER_REQUIRED' in env)) delete childEnv.GOVERNANCE_BROWSER_REQUIRED
  const r = spawnSync(process.execPath, ['--', 'scripts/run-meta.mjs'], { cwd: work, encoding: 'utf8', env: childEnv })
  return { status: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}` }
}

// 「略過」是 lib 印在行首的判定(`· 略過:…`);紅燈訊息裡的「不是略過 / 不准略過」不算
const skipped = (r) => /^· 略過/mu.test(r.out)
const APART_GREEN = { baseCode: 0, baseOut: '✅ PASS', selfCode: 0, selfOut: '✓ selftest' }
const APART_RED = { baseCode: 1, baseOut: '✗ 不該分兩趟跑', selfCode: 1, selfOut: '✗ 不該分兩趟跑' }
const CASES = [
  // ── 缺前置:不得報成產品壞掉 ──
  ['缺 storybook-static 且退出碼 1 → 略過(不得報成產品壞掉)',
   { baseCode: 1, baseOut: '✗ storybook-static missing. Run `npm run build-storybook` first.' },
   (r) => r.status === 0 && /缺 storybook-static/.test(r.out),
   '快照裡沒有建置產物,退出碼 1 的閘不得被誤判成紅'],
  ['缺 storybook-static 且退出碼 2 → 略過',
   { baseCode: 2, baseOut: '✗ storybook-static missing. Run `npm run build-storybook` first.' },
   (r) => r.status === 0 && /缺 storybook-static/.test(r.out), '同上,只是退出碼不同'],
  ['建置過時(STALE-BUILD)→ 略過',
   { baseCode: 2, baseOut: '✗ STALE-BUILD:原始碼比 storybook-static 新' },
   (r) => r.status === 0, '過時也是缺前置'],
  ['閘呼叫 requireStorybookBuild(真實 MISSING-BUILD 標記,exit 2)→ 略過',
   { baseCode: 'missing-build', baseOut: '' },
   (r) => r.status === 0 && /缺 storybook-static/.test(r.out),
   '2026-09-25 起缺建置的標準形狀;十幾支閘改用它之後,這一格若紅,夜間 gate-meta lane 會整批誤紅'],
  ['閘沒有守衛、直接 ENOENT 崩在 storybook-static 上 → 略過(2026-09-21 夜間 lane 實測的第三種形狀)',
   { baseCode: 1, baseOut: "Error: ENOENT: no such file or directory, lstat '/tmp/snapshot/repo/storybook-static'" },
   (r) => r.status === 0 && /缺 storybook-static/.test(r.out),
   '全庫 50+ 支用到 storybook-static 的腳本沒有存在性守衛,崩潰形狀也必須認得'],
  ['ENOENT 在建置快照目錄(storybook-static-snapshot-XXXX)底下、不是建置根目錄 → 紅(快照不完整是儀器失效,不是缺前置)',
   { baseCode: 1, baseOut: "Error: ENOENT: no such file or directory, open '/tmp/storybook-static-snapshot-k3f9a1/iframe.html'" },
   (r) => r.status === 1 && /baseline 應該綠卻紅/.test(r.out) && !skipped(r),
   '2026-09-27:子字串比對把快照目錄名 storybook-static-snapshot-… 讀成「缺 storybook-static」而略過、exit 0'],
  ['ENOENT 在快照 repo 裡的建置根目錄(…/storybook-static-snapshot-XXXX/repo/storybook-static/…)→ 仍是缺前置,略過',
   { baseCode: 1, baseOut: "Error: ENOENT: no such file or directory, lstat '/tmp/storybook-static-snapshot-k3f9a1/repo/storybook-static/index.json'" },
   (r) => r.status === 0 && /缺 storybook-static/.test(r.out),
   '收窄成「建置根目錄那一段路徑」之後,真的缺建置根目錄的那一格不得跟著變紅'],
  ['ENOENT 但不是 storybook-static → 不得當成略過(這是真失敗)',
   { baseCode: 1, baseOut: "Error: ENOENT: no such file or directory, open '/repo/packages/design-system/src/missing.tsx'" },
   (r) => r.status === 1 && /baseline 應該綠卻紅/.test(r.out),
   '判準必須兩個條件同時成立,否則會把真失敗吃掉'],
  ['提到 storybook-static 但不是檔案不存在 → 不得當成略過',
   { baseCode: 1, baseOut: '✗ storybook-static 裡有 3 個 story 的焦點框顏色不對' },
   (r) => r.status === 1 && /baseline 應該綠卻紅/.test(r.out),
   '同上,反方向的對照'],
  ['缺建置(真實 MISSING-BUILD 標記),但 lane 宣告 GOVERNANCE_BROWSER_REQUIRED=1 → 紅(那個 job 自己先 build-storybook,缺了 = job 壞了)',
   { baseCode: 'missing-build', baseOut: '' },
   (r) => r.status === 1 && /GOVERNANCE_BROWSER_REQUIRED=1/.test(r.out) && !skipped(r),
   '2026-09-27:skip-prerequisite 原本不看 browserRequired,CI 的瀏覽器 job 缺建置會被印成略過、exit 0(整批靜默通過)',
   { env: { GOVERNANCE_BROWSER_REQUIRED: '1' } }],
  ['建置過時(STALE-BUILD),但 lane 宣告 GOVERNANCE_BROWSER_REQUIRED=1 → 紅',
   { baseCode: 2, baseOut: '✗ STALE-BUILD:原始碼比 storybook-static 新' },
   (r) => r.status === 1 && /GOVERNANCE_BROWSER_REQUIRED=1/.test(r.out) && !skipped(r),
   '同上:CI 的瀏覽器 job 才剛 build 完,過時代表 job 的順序壞了',
   { env: { GOVERNANCE_BROWSER_REQUIRED: '1' } }],
  // ── 起不了瀏覽器 ──
  ['起不了瀏覽器(一般環境)→ 略過',
   { baseCode: 0, baseOut: '⚠️ SKIPPED-ENV: Chromium 起不來' },
   (r) => r.status === 0 && /起不了環境/.test(r.out), '環境問題不得指控產品'],
  ['起不了瀏覽器,但 lane 宣告 GOVERNANCE_BROWSER_REQUIRED=1 → 紅(不准略過)',
   { baseCode: 0, baseOut: '⚠️ SKIPPED-ENV: Chromium 起不來(browserType.launch: Executable doesn\'t exist)' },
   (r) => r.status === 1 && /GOVERNANCE_BROWSER_REQUIRED=1/.test(r.out) && !skipped(r),
   'CI 的瀏覽器 job 裝了 Chromium 就是要跑閘;起不來 = 這個 job 壞了,exit 0 等於整批靜默通過',
   { env: { GOVERNANCE_BROWSER_REQUIRED: '1' } }],
  ['閘印 BROWSER-REQUIRED(訊息裡帶 Playwright 的 browserType.launch 字樣)→ 紅',
   { baseCode: 1, baseOut: '✗ BROWSER-REQUIRED:無法啟動 Chromium(browserType.launch: Executable doesn\'t exist at /x)' },
   (r) => r.status === 1 && !skipped(r),
   'BROWSER-REQUIRED 必須先於「Playwright 啟動失敗字樣 → 略過」判定,否則必需瀏覽器的 lane 仍會被讀成略過'],
  // ── 儀器失效:沒量到 ≠ 沒發生(2026-09-25)──
  ['story 開不起來(真實 StoryRenderInstrumentError 訊息,exit 2)→ 紅,不得印「略過」',
   { baseCode: 'instrument', baseOut: '✓ 靜態段 3 條通過' },
   (r) => r.status === 1 && /儀器失效/.test(r.out) && !skipped(r),
   '十支瀏覽器閘的真實形狀:舊版把 exit 2 一律讀成「起不了環境 → 略過」、exit 0'],
  ['同一趟有沒量到、也有產品紅 → 判定行照紅講、不帶標記(帶了會被 ci-instrument-rerun 重跑掉)',
   { baseCode: 1, baseOut: '✗ dialog @md 底 48,應 16\n✗ INSTRUMENT-FAIL story「x」沒有量到' },
   (r) => r.status === 1 && /^✗ baseline 應該綠卻紅.*1 行別的紅,第一行 ✗ dialog @md/mu.test(r.out) && !/baseline 儀器失效/.test(r.out),
   '2026-12-30:只看有沒有標記時,產品紅被寫成只有儀器失效'],
  ['INSTRUMENT-FAIL 但閘 exit 0(假綠)→ 紅',
   { baseCode: 0, baseOut: '✗ INSTRUMENT-FAIL story「x」沒有量到 —— 404\n✅ PASS' },
   (r) => r.status === 1 && /儀器失效/.test(r.out),
   '儀器失效絕不能讀成通過,不論退出碼'],
  ['INSTRUMENT-FAIL 與缺前置字樣同時出現 → 紅(儀器失效優先)',
   { baseCode: 2, baseOut: '✗ INSTRUMENT-FAIL story「x」沒有量到 —— Run `npm run build-storybook` 之後再試' },
   (r) => r.status === 1 && !skipped(r),
   '判定有優先序:儀器失效先於任何略過判斷'],
  ['建置快照不完整(真實 snapshotStorybookStatic 拒絕,exit 1)→ 紅,不是缺前置',
   { baseCode: 'snapshot-incomplete', baseOut: '' },
   (r) => r.status === 1 && /儀器失效/.test(r.out) && !skipped(r),
   '交付給 consumer 的快照 lib 印的標記必須與 launch-browser 的 INSTRUMENT-FAIL 同一個字,否則會掉進別的分支'],
  ['沒有任何標記的 exit 2(例:閘的內建自測失敗)→ 紅',
   { baseCode: 2, baseOut: '❌ selftest「dot 尺寸」期望 true 得 false' },
   (r) => r.status === 1 && /exit 2 不是略過/.test(r.out) && !skipped(r),
   'agent-logo-brand-scale / agent-panel-fixed-anatomy 的內建自測失敗就是這個形狀,舊版把它略過'],
  // ── 真紅 / 假綠 / 正常 ──
  ['閘的程式不讀 --selftest(照現況跑、結束碼 0)→ 紅,不得印「對照組被抓到」',
   { baseCode: 0, baseOut: '✅ PASS', ignoresSelftest: true },
   (r) => r.status === 1 && /沒有讀 --selftest/.test(r.out) && !/對照組被抓到/.test(r.out),
   '不認得參數的閘會把它當沒看到,兩次都是綠的(BL-943)'],
  ['一切正常 → 綠',
   { baseCode: 0, baseOut: '✅ PASS', selfCode: 0, selfOut: '✓ selftest:合成違規被抓到' },
   (r) => r.status === 0 && /baseline PASS/.test(r.out) && /對照組被抓到/.test(r.out), '兩半都成立才算綠'],
  ['baseline 真的紅 → 紅(不得被略過吃掉)',
   { baseCode: 1, baseOut: '✗ 有 3 條不變式失敗' },
   (r) => r.status === 1 && /baseline 應該綠卻紅/.test(r.out), '真失敗必須照樣紅'],
  ['對照組抓不到 → 紅(閘是假綠)',
   { baseCode: 0, baseOut: '✅ PASS', selfCode: 1, selfOut: '✗ selftest:合成違規沒被抓到' },
   (r) => r.status === 1 && /零證據/.test(r.out), '對照組失效必須紅'],
  ['對照組儀器失效但 exit 0 → 紅(不得讀成「對照組被抓到」)',
   { baseCode: 0, baseOut: '✅ PASS', selfCode: 0, selfOut: '✗ INSTRUMENT-FAIL story「x」沒有量到' },
   (r) => r.status === 1 && /對照組儀器失效/.test(r.out),
   '沒量到的對照組不是「如預期紅」'],
  ['紅的判定行在輸出最後一行重述(夜間 runner 失敗時只留最後 12 行)',
   { baseCode: 0, baseOut: '✅ PASS', selfCode: 0, selfOut: `${Array.from({ length: 30 }, (_, i) => `  ✓ 第 ${i} 列`).join('\n')}\n  ✓ χ:… → 仍 INSTRUMENT-FAIL` },
   (r) => r.status === 1 && /^↑ ✗ 對照組儀器失效/u.test(r.out.trimEnd().split('\n').at(-1)),
   '2026-12-06 夜間 test-layout-body-edges-invariant:判定行只印在閘的長輸出前面,runner 留下的 12 行全是閘的 ✓,看不出為什麼紅(BL-055)'],
  ['現況 / 對照組參數照呼叫端指定轉交(avatar-anchor-box 的 --limit)',
   { baseCode: 0, baseOut: '✅ PASS', selfCode: 0, selfOut: '✓ selftest', requireArg: '--limit=1' },
   (r) => r.status === 0 && /baseline PASS/.test(r.out) && /對照組被抓到/.test(r.out),
   '手寫 meta-test 收斂進共用實作後,參數必須原樣到達閘',
   { options: { baseArgs: ['--limit=1'], selftestArgs: ['--selftest', '--limit=1'] } }],
  // ── 一趟量兩面(--with-selftest):分開那兩趟都不跑,紅與略過照樣判 ──
  ['閘讀 --with-selftest → 只跑那一趟,綠',
   { ...APART_RED, both: [0, '✓ 兩面都過'] },
   (r) => r.status === 0 && /baseline PASS/.test(r.out) && /對照組被抓到.*同一趟/.test(r.out),
   '分兩趟跑現況會量兩遍(BL-055)'],
  ['同一趟裡有一面不符 → 紅',
   { ...APART_GREEN, both: [1, '✗ 對照組沒有紅'] },
   (r) => r.status === 1 && /兩面同一趟/.test(r.out) && !/被抓到/.test(r.out), '共用一趟不得把紅吃掉'],
  ['同一趟儀器失效但 exit 0 → 紅',
   { ...APART_GREEN, both: [0, '✗ INSTRUMENT-FAIL story「x」沒有量到'] },
   (r) => r.status === 1 && /儀器失效/.test(r.out) && !/被抓到/.test(r.out), '沒量到不是通過'],
  ['同一趟缺建置(一般環境)→ 略過',
   { ...APART_RED, both: ['missing-build', ''] },
   (r) => r.status === 0 && skipped(r) && !/被抓到/.test(r.out), '同分兩趟'],
  ['呼叫端自己指定分片 → 照指定的跑,不改跑 --with-selftest',
   { ...APART_GREEN, both: [1, '✗ 不該跑這一趟'], requireArg: '--shard=1/2' },
   (r) => r.status === 0 && /對照組被抓到/.test(r.out) && !/同一趟/.test(r.out), '夜間分片的那幾支不變',
   { options: { baseArgs: ['--shard=1/2'], selftestArgs: ['--selftest', '--shard=1/2'] } }],
  ['呼叫端用 once 指定那一趟的參數(表格點外面:現況在對照組的第 1 片裡)→ 只跑那一趟',
   { baseCode: 1, baseOut: '✗ 不該單獨跑現況', selfCode: 0, selfOut: '✓ selftest' },
   (r) => r.status === 0 && /對照組被抓到.*同一趟/.test(r.out), '同一份現況不量兩遍',
   { options: { once: ['--selftest'] } }],
  ['閘經共用的 shardFromArgs() 讀分片 → 算有讀',
   { ...APART_GREEN, prelude: 'const shardFromArgs = () => null; shardFromArgs()' },
   (r) => r.status === 0 && /對照組被抓到/.test(r.out), '字面上沒有 --shard,參數照樣有用(BL-055)',
   { options: { once: ['--selftest', '--shard=1/2'] } }],
  ['經共用的 lanesFromArgs() 讀同時開幾個瀏覽器 → 算有讀',
   { ...APART_GREEN, prelude: 'const lanesFromArgs = () => 1; lanesFromArgs()' },
   (r) => r.status === 0 && /對照組被抓到/.test(r.out), '同上',
   { options: { once: ['--selftest', '--lanes=2'] } }],
  ['沒有讀 --lanes 卻被指定 → 紅', APART_GREEN,
   (r) => r.status === 1 && /沒有讀 --lanes/.test(r.out), '以為兩個瀏覽器同時跑,其實沒有,秒數就不對',
   { options: { once: ['--selftest', '--lanes=2'] } }],
  ['提到 shardFromArgs 卻沒呼叫 → 紅,點名 --shard',
   { ...APART_GREEN, prelude: 'const shardFromArgs = () => null; // shardFromArgs()' },
   (r) => r.status === 1 && /沒有讀 --shard/.test(r.out) && !/被抓到/.test(r.out), '指定的那一片沒有跑,綠燈是零證據',
   { options: { once: ['--selftest', '--shard=1/2'] } }],
]

CASES.forEach(([name, spec, want, why, run = {}], index) => {
  const gate = fakeGate(`fake-${index}`, spec)
  const r = runMeta(gate, run)
  if (want(r)) console.log(`✓ ${name}`)
  else { console.log(`✗ ${name} —— ${why}\n   exit=${r.status}\n${r.out.split('\n').filter(Boolean).slice(0, 12).map((l) => '   ' + l).join('\n')}`); fail += 1 }
})

// ── 一支測試連跑同一族的幾支閘:任何一支紅 → 整支紅,後面的照跑、綠的蓋不掉前面的紅;前面略過也不會讓後面的不跑 ──
{
  const green = { baseCode: 0, baseOut: '✅ PASS', selfCode: 0, selfOut: '✓ selftest' }
  const FAMILY = [
    ['第一支對照組沒紅、第二支綠 → 紅,第二支照跑', [{ ...green, selfCode: 1 }, green], 1],
    ['第一支綠、第二支現況紅 → 紅', [green, { ...green, baseCode: 1, baseOut: '✗ 紅' }], 1],
    ['第一支缺建置略過、第二支紅 → 紅', [{ ...green, baseCode: 'missing-build' }, { ...green, selfCode: 1 }], 1],
    ['兩支都綠 → 綠', [green, green], 0],
  ]
  FAMILY.forEach(([name, specs, status], index) => {
    const gates = specs.map((spec, i) => fakeGate(`family-${index}-${i}`, spec))
    const r = runMeta(gates)
    if (r.status === status && r.out.includes(gates[1])) console.log(`✓ ${name}`)
    else { console.log(`✗ ${name}\n   exit=${r.status}\n${r.out}`); fail += 1 }
  })
}

// ── 當指令用:夜間分道的閘成員、CI、package.json 都是 `node scripts/lib/gate-selftest-meta.mjs <閘>`,結果要跟測試檔呼叫它逐字相同 ──
{
  const green = { baseCode: 0, baseOut: '✅ PASS', selfCode: 0, selfOut: '✓ selftest' }
  const SAME_AS_TEST_FILE = [
    ['兩面都照預期', green, 0, /對照組被抓到/u],
    ['對照組永遠抓不到(閘的 --selftest 壞了)', { ...green, selfCode: 1 }, 1, /零證據/u],
    ['缺建置、一般環境', { ...green, baseCode: 'missing-build' }, 0, /^· 略過/mu],
    ['缺建置、必需瀏覽器的 lane', { ...green, baseCode: 'missing-build' }, 1, /GOVERNANCE_BROWSER_REQUIRED=1/u, { GOVERNANCE_BROWSER_REQUIRED: '1' }],
  ]
  SAME_AS_TEST_FILE.forEach(([name, spec, status, said, env], index) => {
    const gate = fakeGate(`command-${index}`, spec)
    const [command, testFile] = [runCommand([gate], env), runMeta(gate, { env })]
    if (command.status === status && said.test(command.out) && command.out === testFile.out && command.status === testFile.status) console.log(`✓ 指令:${name} → 結束碼 ${status},與測試檔呼叫相同`)
    else { console.log(`✗ 指令:${name}\n   指令 exit=${command.status}\n${command.out}\n   測試檔 exit=${testFile.status}\n${testFile.out}`); fail += 1 }
  })
  const gate = fakeGate('command-usage', green)
  for (const args of [[], ['--selftest'], [gate, gate], [gate, '--selftest']]) {
    const r = runCommand(args)
    if (r.status === 2 && /用法/u.test(r.out) && !/baseline|對照組/u.test(r.out)) console.log(`✓ 指令:參數是 [${args.join(' ')}] → 不跑、結束碼 2`)
    else { console.log(`✗ 指令:參數是 [${args.join(' ')}] 應該不跑、結束碼 2\n   exit=${r.status}\n${r.out}`); fail += 1 }
  }
  const linked = runViaSymlink(pathToFileURL(LIB).href, [gate], { cwd: work })
  if (linked.made && linked.naiveSkips && linked.status === 0 && /對照組被抓到/u.test(linked.text)) console.log('✓ 指令:經符號連結的路徑叫它,一樣真的跑')
  else { console.log(`✗ 指令:經符號連結叫它沒有真的跑 ${JSON.stringify(linked)}`); fail += 1 }
}

// ── printSelftestLine(2026-11-14,A7 ⑤):selftest 成功行含任何會被 classifyGateRun 讀成標記的字樣 → 丟例外、不印;乾淨的照印 ──
// 字樣清單不另抄:每一格的字樣用真實的標記常數組出來(檔頭靜態 import;換字 → 這裡跟著換)。
// 跑法跟上面 CASES 同一種:把呼叫寫成暫存 .mjs(LIB 的絕對路徑用樣板字串帶入,`--lib=` 照樣有效),spawnSync 去跑,
// 看結束碼與輸出。不在本行程裡 `await import(LIB)` —— 那是動態載入模組,治理 harness 的來源政策禁止
// (infra/governance/lib/harness-source-inventory.mjs 的 module-loader:dynamic-call;本檔是夜間 harness 的成員,
// 一違規整個 runner 就被擋下,M37 第九種形狀的錨例同型)。
// 子行程結束碼:0 = 照印;3 = printSelftestLine 丟了例外(stderr 是例外訊息);4 = lib 沒有匯出 printSelftestLine。
const PRINT_THREW = 3
const PRINT_NO_EXPORT = 4
const MARKERS = [INSTRUMENT_FAIL_MARKER, BROWSER_REQUIRED_MARKER, MISSING_BUILD_MARKER, STALE_BUILD_MARKER, SKIPPED_ENV_MARKER]
function runPrintSelftestLine(line) {
  writeFileSync(join(work, 'scripts', 'print-selftest-line.mjs'), `
import * as lib from ${JSON.stringify(LIB)}
if (typeof lib.printSelftestLine !== 'function') { process.stderr.write('lib 沒有匯出 printSelftestLine'); process.exit(${PRINT_NO_EXPORT}) }
try { lib.printSelftestLine(${JSON.stringify(line)}) } catch (error) { process.stderr.write(String(error instanceof Error ? error.message : error)); process.exit(${PRINT_THREW}) }
process.exit(0)
`)
  const r = spawnSync(process.execPath, ['--', 'scripts/print-selftest-line.mjs'], { cwd: work, encoding: 'utf8' })
  return { status: r.status, stdout: r.stdout ?? '', stderr: r.stderr ?? '' }
}
const PRINT_CASES = [
  ['乾淨的成功行照印', '✓ 對照組(假建置):以儀器失效的標記與結束碼 2 結束', true],
  ...[...MARKERS, 'storybook-static missing', 'Failed to launch']
    .map((marker, i) => [`含第 ${i + 1} 種標記字樣 → 丟例外`, `✓ 對照組成立 ${marker}`, false]),
]
for (const [name, line, printable] of PRINT_CASES) {
  const r = runPrintSelftestLine(line)
  if (r.status === PRINT_NO_EXPORT) { console.log(`✗ printSelftestLine:${name} —— lib 沒有匯出 printSelftestLine`); fail += 1; continue }
  const threw = r.status === PRINT_THREW
  const leaks = threw && MARKERS.some((m) => r.stderr.includes(m))
  const ok = printable ? (r.status === 0 && r.stdout === `${line}\n`) : (threw && r.stdout === '' && !leaks)
  if (ok) console.log(`✓ printSelftestLine:${name}`)
  else { console.log(`✗ printSelftestLine:${name} —— exit=${r.status}、印出 ${JSON.stringify(r.stdout)}、例外 ${threw ? '有' : '無'}${leaks ? '(例外訊息本身含標記字樣)' : ''}${!threw && r.status !== 0 ? `\n   ${r.stderr.split('\n').filter(Boolean).slice(0, 6).join('\n   ')}` : ''}`); fail += 1 }
}

// --only 指名的突變這一片跑不到時,紅字要講對原因(BL-1493):打錯字、分在別片、不在這一趟的名單,各講各的;跑得到 = 不出聲
const ONLY_CASES = [
  ['沒給 --only', { only: null }, null],
  ['不分片、名字對', { only: ['a'] }, null],
  ['就在這一片', { only: ['a'], shard: { k: 0, n: 3 } }, null],
  ['打錯字', { only: ['a', 'typo'] }, /^--only 指名的突變不存在:typo$/],
  ['分在別片', { only: ['a', 'b'], shard: { k: 0, n: 3 } }, /^--only 指名的突變不在第 0\/3 片:b 在第 2\/3 片\(改用 --shard=2\/3\)$/],
  ['打錯字加分在別片 → 兩句都講', { only: ['typo', 'b'], shard: { k: 0, n: 3 } }, /不存在:typo;.*b 在第 2\/3 片/],
  ['名單裡有、這一趟沒排到', { only: ['c'], shard: { k: 0, n: 3 } }, /c 不在這一趟要跑的名單裡/],
]
for (const [name, given, want] of ONLY_CASES) {
  const got = onlyNotRunning({ ids: ['a', 'b', 'c'], shardOf: (id) => ({ a: 0, b: 2 })[id], ...given })
  const ok = want ? want.test(got ?? '') : got === null
  if (!ok) fail += 1
  console.log(`${ok ? '✓' : '✗'} onlyNotRunning:${name}${ok ? '' : ` —— 實得 ${JSON.stringify(got)}`}`)
}

rmSync(work, { recursive: true, force: true })
console.log(fail
  ? `\n✗ ${fail} / ${CASES.length + PRINT_CASES.length + ONLY_CASES.length} 項不符${libArg ? `(lib = ${LIB})` : ''}`
  : `\n✅ gate-selftest-meta PASS(${CASES.length} 格:缺前置 / 環境 / 必需瀏覽器 / 儀器失效 / 真紅 / 假綠 全對;printSelftestLine ${PRINT_CASES.length} 格;--only 說明 ${ONLY_CASES.length} 格)`)
process.exit(fail ? 1 : 0)
