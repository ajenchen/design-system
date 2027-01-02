import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, relative, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { load as loadYaml } from 'js-yaml'
import { parseWorkflowSemantics } from '../lib/workflow-trust.mjs'
import { REBAKE_REQUEST_PATH, parseRebakeRequest } from '../../../scripts/gates/static/visual-rebake-request.mjs'
import { APPROVALS_PATH } from '../../../scripts/gates/static/visual-approved-baselines.mjs'
import { REQUEST_GATE_JOB, SCHEDULED_RUN_REQUEST_PREFIX, SCHEDULED_RUN_WORKFLOWS, decideScheduledRunGate, dispatchTypeOf, parseScheduledRunRequest, requestPathOf } from '../../../scripts/gates/static/scheduled-run-request.mjs'
import { checkUiFlow } from '../../../scripts/lib/ui-flow-deploy-check.mjs'
import { PINNED as CJK_FONT, decide as cjkFontDecide, download as downloadCjkFont, fcListHasFamily, verifyDeb } from '../../../scripts/gates/static/ci-install-cjk-font.mjs'
import { CJK_EM_RANGE, expectedCjkFamily, judgeCjkFont } from '../../../scripts/lib/cjk-font-probe.mjs'
import { browserJobsToScope, commandLines, FAN_IN_JOB, FULL_SUITE_BASE_WAIT_MS, FULL_SUITE_JOB, SCOPE_JOB, scopeCondition, scriptsOfCommand, selectableJobs } from '../../../scripts/gates/static/ci-steps-for-changes.mjs'
import { SELFTEST_BASELINE_MARK, managedScriptPathsOnDisk } from '../../../scripts/lib/script-placement.mjs'
import { runParallelScript, shardFactor } from '../../../scripts/lib/ci-parallel-lines.mjs'
import { onlyNotMeasured, PASSED_SO_FAR_LINE, redsSoFar, reportNotMeasured, TAIL_LINES } from '../../../scripts/lib/product-red-lines.mjs'
import { laneFailureSummary, laneLine, redLines } from '../../../scripts/gates/static/ds-range-latest-root.mjs'
import { FULL_SUITE_CHECK_NAME, FULL_SUITE_SELECTIVE_NAME, GITHUB_JOB_NAME_MAX_BYTES, JOBS_PER_PAGE, expectedCiJobNames, fullSuiteNameExpression } from '../../../scripts/lib/ci-full-suite.mjs'
import { MODE_IDS as REGISTRY_INSTALL_MODES, ROUNDS as REGISTRY_INSTALL_ROUNDS } from '../../../scripts/lib/registry-install-verification.mjs'
import { maskComments } from '../../../scripts/lib/source-comments.mjs'
import { anchorShard } from '../../../scripts/lib/overlay-anchor-rows.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
// 裝 Chromium 的那一步:Chromium + 固定版本中文字型(BL-276;scripts/gates/static/ci-install-cjk-font.mjs 檔頭)。拆格 job 兩格共用這一步。
const CHROMIUM_INSTALL_RUN = 'npx --no-install playwright install chromium\nnode scripts/gates/static/ci-install-cjk-font.mjs'
// BL-499(0.1.0-beta.164):瀏覽器 job 不再自己 build:lib / build-storybook,改從 build-browser-artifact 的 artifact 還原(scripts/lib/browser-build-artifact.mjs)
const BROWSER_BUILD_JOB = 'build-browser-artifact'
// 2026-12-22:像素基準六片共用的參考(main)Storybook 建一次、經 artifact 取回
const REFERENCE_BUILD_JOB = 'build-reference-artifact'
/** 下載那一份參考 Storybook 的 job(像素基準六片 2026-12-22;跟 main 比的捲動閘 2026-12-23,之前各自另建一份) */
const REFERENCE_CONSUMERS = ['verify-browser-datatable-pinned', 'verify-browser-datatable-baseline']
const BROWSER_BUILD_RESTORE_RUN = 'node scripts/lib/browser-build-artifact.mjs --restore="$RUNNER_TEMP/browser-build"'
// 依改動選、但本來就不建置的瀏覽器 job(原始碼直接打包進空白頁的 harness 閘、照範圍重新解依賴的原始碼閘、影片實拍):照舊只等 ci-scope
const BROWSER_JOBS_WITHOUT_BUILD = new Set(['verify-browser-nested-dismiss', 'verify-browser-nested-dismiss-parts', 'verify-browser-overlay-placement', 'verify-browser-escape-focus-control', 'verify-browser-range-latest', 'verify-browser-film'])
const readWorkflow = name => readFileSync(resolve(ROOT, `.github/workflows/${name}`), 'utf8')

/** 步驟裡真的會跑的每一行(不含註解) */
const linesRun = (run) => run.split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#'))
/** 步驟同時最多跑幾支(沒標 = 1) */
const parallelLimit = (run) => Number(/^\s*# ci-parallel: (\d+)$/m.exec(run)?.[1] ?? 1)

test('CI is the only PR/push gate and stays within the fast deterministic scope', () => {
  const source = readWorkflow('ci.yml')
  const workflow = parseWorkflowSemantics(source)
  assert.deepEqual(Object.keys(workflow.on).sort(), ['pull_request', 'push', 'workflow_dispatch'])
  // 2026-09-08:單一 verify job 連兩次 15 分鐘逾時被取消(瀏覽器閘 586 秒 + 治理檢查 249 秒 + 安裝與 build)。
  // 拆成三個平行 job;required check 的 context 名字不變,由 `verify` fan-in:它必須 `if: always()` 並明確檢查
  // 每個上游的 result —— GitHub 把 skipped 的 required check 當通過,上游紅了若讓 fan-in 被 skip 就等於沒閘。
  // 2026-09-17:第七個跑東西的 job `verify-browser-sweeps` —— 兩支「全 1034 支 story 掃一遍」的閘
  //(Avatar 錨點外框 / 浮層選項列前緣)各約 5–6 分鐘,原本掛在 dpr2 job 上把它撐爆 25 分被取消。
  // 2026-09-12:第六個跑東西的 job `verify-browser-overlay`。interaction job 連兩次跑滿 15 分被 cancel,
  // CI 逐支計時顯示浮層 / 主題閘合計 437 秒 = 整步的 54%。調高上限撞下面那條契約(試過),
  // 搬到排程 deep gates 又不對(這幾支守的是剛回報過的回歸,必須每個 PR 跑),
  // 所以照 2026-09-08 的先例再拆一個平行 job。
  // 2026-09-15:第七個跑東西的 job `verify-browser-datatable-perception`。DataTable 像素 job 跑到 24 分鐘貼著
  // 25 分鐘上限(8b1137c7 被砍),CI 逐支計時顯示感知 / 把手 / 釘選 resize 那段佔 10 分鐘,照 2026-09-10 拆 dpr2 的先例再拆。
  // 2026-09-17:第八個跑東西的 job `verify-browser-select-all`。它跟 sweeps 一樣全 story 掃,但**還要開面板**
  //(逐一點開觸發點、按一下全選、再量一次),本機 6.6 分,疊進 sweeps 必撞 25 分上限,所以自己一個 job。
  // 2026-09-20:第九個跑東西的 job `verify-browser-field-edges`。select-all 一個 job 序列跑五支
  // 全 story 掃描,實測 1076 秒(17.9 分)—— 是關鍵路徑第二長的,而那五支彼此獨立、只共用同一份
  // storybook build。拆一半出來平行跑,各自約 9-10 分。user 原話:「你他媽發版到底是要發多久?」
  // 2026-10-14(待辦總帳 G10):最近 15 次 CI 逐 job 對上限的 p90 有六個超過 80%(select-all 100% / field-edges 99% / searchable-fields 96% /
  // agent 94% / perception 92% / interaction 90%;field-edges 與 select-all 各有一次撞上限被取消)。照主題各拆成兩個平行 job、不調高上限,
  // 新 job 沿用原 job 的上限:verify-browser-control-groups(自 perception)、verify-browser-searchable-menu-focus(自 searchable-fields)、
  // verify-browser-field-dialog-steps(自 interaction)、verify-browser-cursor(自 agent)、verify-browser-escape-focus-control(自 select-all)、
  // verify-browser-footer-gutter(自 field-edges)。逐 job / 逐步驟的實測與拆法記在 ci.yml 各 job 檔頭。
  // 2026-11-14(A7):verify-browser-doc-headings(新 job,說明頁標題全站盤點)、verify-browser-horizontal-overflow(自 verify-browser-layout)。
  // 2026-11-16(A25 覆核二 SF-R3):verify-browser-datatable-pinned(自 verify-browser-datatable;快速捲動 pinned 比值閘 + A/A + 追蹤,時間重估在 ci.yml 該 job 檔頭)。
  // 2026-11-17(A102):verify-browser-layout-edges(新 job,容器底距全站盤點 + 點開浮層)。
  // 2026-11-26:verify-browser-calendar-month(自 verify-browser-horizontal-overflow;Calendar 月檢視閘在原 job 跑 14.1 分未完被取消,分片表只住腳本)。
  // 2026-11-27:verify-browser-datepicker-range-underline(自 verify-browser-horizontal-overflow;原 job 在 PR #174 0d2de1b5 跑 25.3 分撞上限被取消)。
  // 2026-11-27:verify-browser-focus-inputs(自 verify-browser-interaction;原 job 在 PR #174 8a508469 跑 25.2 分撞上限被取消,瀏覽器閘那一步 1394 秒)。
  // 2026-12-03(BL-214 (C)):verify-browser-range-latest(新 job,範圍內最新依賴上跑原始碼 harness 閘;下方另驗)。
  // 2026-12-04(BL-114):verify-browser-film(新 job,產品宣傳影片技能的真 Chromium 實拍 self_clocked.sh + 突變紅面 + 五支 numpy / Pillow / ffmpeg 自測;理由與實測時間在 ci.yml 該 job 檔頭)。
  // 2026-12-04(BL-230):verify-authority-candidate 從退役的 governance-anchor.yml(pull_request_target)搬進來;只在 pull_request 跑、
  // 提示性(刻意不在下面的 fan-in needs 裡:base 的驗證程式不認得候選之後才登記的形狀,放進必過會自鎖),形狀由 audit-workflow-security 的 WF-BASE-VERIFIER 守。
  // 2026-12-04(BL-168 第 0 項):verify-browser-datatable-baseline(新 job,DataTable 逐像素基準對照閘,六片 matrix;成本實測在 ci.yml 該 job 檔頭)。
  // 2026-12-07(BL-279):hooks-ci-replay(新 job,六片 matrix,上限 15;三片時上端 16.8 分會超過):會擋的 hook 在 PR 上對 DS 樹全樹重播 + PR 新增檔的新檔重播;分片換算寫在 scripts/gates/static/hook-ci-replay-invariant.mjs 檔頭「耗時」。
  // 2026-12-09(BL-340):ci-scope(新 job,依改動選瀏覽器 job;判讀 = scripts/gates/static/ci-steps-for-changes.mjs --scope,下方「BL-340」另驗)。
  // 2026-12-09(BL-340 選項 B):full-suite(新 job,全套的彙整,只有全套那一輪才會出現全套的名字;GitHub 上不設成必過,使用者 2026-12-30 定;下方「BL-340 選項 B」另驗)。
  // 2026-12-14(BL-499,0.1.0-beta.164):build-browser-artifact(新 job,build:lib + Storybook 建一次、上傳 artifact;30 個瀏覽器建置 job needs 它、下載後經
  // scripts/lib/browser-build-artifact.mjs 核對 commit = HEAD 才放回工作樹;下方「BL-499」另驗)。
  // 2026-12-27(BL-1450):verify-browser-overlay-placement(自 verify-browser-calendar-month;那一格 24.9 分、上限 25,浮層擺放的對照組佔 17.4 分)。
  assert.deepEqual(Object.keys(workflow.jobs).sort(), ['build-browser-artifact', 'build-reference-artifact', 'ci-scope', 'container-closed-git', 'full-suite', 'governance-control-plane', 'hooks-ci-replay', 'hooks-linux', 'pack-release-candidate', 'verify', 'verify-authority-candidate', 'verify-browser-a11y', 'verify-browser-agent', 'verify-browser-calendar-month', 'verify-browser-control-groups', 'verify-browser-cursor', 'verify-browser-datatable', 'verify-browser-datatable-baseline', 'verify-browser-datatable-dpr2', 'verify-browser-datatable-handles', 'verify-browser-datatable-perception', 'verify-browser-datatable-pinned', 'verify-browser-datepicker-range-underline', 'verify-browser-doc-headings', 'verify-browser-escape-focus-control', 'verify-browser-field-dialog-steps', 'verify-browser-field-edges', 'verify-browser-film', 'verify-browser-focus-inputs', 'verify-browser-footer-gutter', 'verify-browser-horizontal-overflow', 'verify-browser-interaction', 'verify-browser-layout', 'verify-browser-layout-edges', 'verify-browser-nested-dismiss', 'verify-browser-nested-dismiss-parts', 'verify-browser-overlay', 'verify-browser-overlay-placement', 'verify-browser-overlay-rows', 'verify-browser-range-latest', 'verify-browser-searchable-fields', 'verify-browser-searchable-menu-focus', 'verify-browser-select-all', 'verify-browser-sidebar-keyboard', 'verify-browser-sweeps', 'verify-browser-tree-navigation', 'verify-fresh-consumer', 'verify-nightly-harness-for-changes', 'verify-static'])
  assert.equal(workflow.jobs.verify.name, 'Verify(tsc + tests + compile + build)')
  assert.equal(workflow.jobs['verify-authority-candidate'].if, "github.event_name == 'pull_request'")
  assert.equal(workflow.jobs['verify-authority-candidate'].needs ?? null, null)
  assert.ok(!workflow.jobs.verify.needs.includes('verify-authority-candidate'), 'verify-authority-candidate 是提示性,不得進必過 fan-in(會把修 base 驗證的 PR 自己鎖死)')
  assert.equal(workflow.jobs.verify.timeoutMinutes, 15)
  assert.equal(workflow.jobs.verify.if, 'always()')
  // 2026-09-21:hooks-linux 進 fan-in。先前它**既不在 needs、也不是 required check** ——
  // 發版同意 hook 的整套端對端測試(17 格)全紅也擋不住合併與發版,等於那道防線沒有機械面。
  // 原註解說「它留在 verify 之外,讓 hook 失敗讀起來就是 hook 失敗」—— 可讀性不該用「不把關」換。
  assert.deepEqual([...workflow.jobs.verify.needs].sort(), ['build-browser-artifact', 'build-reference-artifact', 'ci-scope', 'container-closed-git', 'governance-control-plane', 'hooks-ci-replay', 'hooks-linux', 'pack-release-candidate', 'verify-browser-a11y', 'verify-browser-agent', 'verify-browser-calendar-month', 'verify-browser-control-groups', 'verify-browser-cursor', 'verify-browser-datatable', 'verify-browser-datatable-baseline', 'verify-browser-datatable-dpr2', 'verify-browser-datatable-handles', 'verify-browser-datatable-perception', 'verify-browser-datatable-pinned', 'verify-browser-datepicker-range-underline', 'verify-browser-doc-headings', 'verify-browser-escape-focus-control', 'verify-browser-field-dialog-steps', 'verify-browser-field-edges', 'verify-browser-film', 'verify-browser-focus-inputs', 'verify-browser-footer-gutter', 'verify-browser-horizontal-overflow', 'verify-browser-interaction', 'verify-browser-layout', 'verify-browser-layout-edges', 'verify-browser-nested-dismiss', 'verify-browser-nested-dismiss-parts', 'verify-browser-overlay', 'verify-browser-overlay-placement', 'verify-browser-overlay-rows', 'verify-browser-range-latest', 'verify-browser-searchable-fields', 'verify-browser-searchable-menu-focus', 'verify-browser-select-all', 'verify-browser-sidebar-keyboard', 'verify-browser-sweeps', 'verify-browser-tree-navigation', 'verify-fresh-consumer', 'verify-nightly-harness-for-changes', 'verify-static'])
  // 2026-12-09(BL-340):上游結果改由 toJSON(needs) 整包進 fan-in(scripts/gates/static/ci-steps-for-changes.mjs --fan-in 逐個判),不再逐個 env;
  // 斷言改在下方:needs 收齊、env 只有 CI_NEEDS、判定行逐字、略過的 job 都接在 ci-scope 上。
  const rawCi = loadYaml(source)
  const browserScoped = new Set(browserJobsToScope(rawCi))
  // 2026-09-11:兩個 DataTable job 的上限 15 → 25。那天 `verify-browser-datatable` 跑到 15.4 分被砍掉
  // (砍掉的那次每一項判定其實都是綠的),原因是同一天把快速捲動閘 `--runs` 2→3、感知閘重跑上限 3→5 ——
  // 自己加的工作量,不是機器變慢。逾時本身不是品質訊號,但**上限仍是契約**:只有 SLOW_BROWSER_JOBS
  // 這個集合裡的 job 可以到 25(每一筆的理由與實測數字寫在集合旁),其餘一律 15,而且沒有任何 job 可以超過 25
  //(否則就不再是「快速 deterministic 範圍」了)。2026-09-22 稽核:這段原本寫「只有 DataTable 的三個」,
  // 與下方集合早已不符 —— 註解要指向集合,不要重抄集合。
  // verify-browser-sweeps 一併列入(2026-09-17):它跑兩支「全 1034 支 story 掃一遍」的閘,
  // CI 實測 Avatar 7.3 分 + 選項列前緣 ≥ 9 分,15 分鐘會被取消。
  // verify-browser-select-all 同列(2026-09-17):同樣是全 story 掃,而且每支還要開面板互動,本機 6.6 分。
  // verify-browser-interaction 同列(2026-09-21):12 筆 CI 實測 10.8–13.0 分全成功,一次 15.2 分
  // 撞到 15 分預算被取消 —— 而 job 逾時在 GitHub 上是 `cancelled`,那一輪因此沒有裁決,
  // 發布閘只能 fail closed,一次機器變異就把已合併的版本卡住。
  // verify-browser-overlay 同列(2026-09-27):2026-09-12 拆出來時兩邊各 7-9 分,之後閘又加了(form-gap-token 等),
  // 本分支 8 筆 CI 實測 11.9–14.6 分成功、15.1 / 15.1 / 15.2 分三次撞 15 分被取消(被砍前的判定全綠);
  // 同 interaction 的理由:逾時毀掉的是裁決,不是品質訊號。
  // verify-browser-searchable-fields 同列(2026-10-07):從 interaction 拆出的可搜尋欄位按鍵閘 + 從 datatable-handles 搬來的選單焦點閘,
  // 建置 + 安裝約 4 分、兩支閘本機合計約 10 分(CI 約 1.2–1.4 倍)→ 估 15–18 分,15 分上限會被取消。
  // 2026-10-14(待辦總帳 G10):從 25 分 job 拆出來的四個新 job 沿用原 job 的 25(不是調高 —— 原 job 本來就是 25):
  // verify-browser-control-groups(自 perception)、verify-browser-searchable-menu-focus(自 searchable-fields)、
  // verify-browser-field-dialog-steps(自 interaction)、verify-browser-escape-focus-control(自 select-all)。
  // 從 15 分 job 拆出來的 verify-browser-cursor(自 agent)與 verify-browser-footer-gutter(自 field-edges)維持 15,不在此集合。
  // 2026-11-03:verify-browser-nested-dismiss(自 verify-browser-overlay)沿用原 job 的 25(不是調高):浮層點外關閉閘的判定 + 對照組疊進原 job
  // 估 +13 分 ≈ 29 分會撞上限;拆出來兩格 matrix 各跑一半突變(實測與估計記在 ci.yml 該 job 檔頭)。
  // 2026-11-05:verify-browser-sidebar-keyboard(自 verify-browser-field-dialog-steps)沿用原 job 的 25(不是調高):原 job 三次 CI 24.6 / 24.1 /
  // 25.3 分(最後一次撞上限被取消),側欄鍵盤一支 464–517 秒。
  // 2026-11-12:verify-browser-layout(自 verify-browser-field-dialog-steps)沿用原 job 的 25(不是調高):原 job 在 PR #172 9126e95b 撞上限被取消
  //(前一次綠 21.6 分),版面間距 / 密度 / 浮層標題區十支合計 515 秒 + 從 interaction 搬來的水平溢出閘。
  // 2026-11-14:verify-browser-horizontal-overflow(自 verify-browser-layout)沿用原 job 的 25(不是調高):水平溢出閘加了夾具那一段(A7 ②),
  // 原 job 在 1859b728 那一輪 19 分 45 秒 / 上限 25;本機 146 秒。
  // 2026-12-27(BL-1450)對照組分三片(依序跑一格 20 分還沒完);2027-01-01 三片收成一格、跟本體同時跑。少一片、本體跑兩次、改回不分片都紅在這裡。
  {
    const raw = loadYaml(source).jobs['verify-browser-horizontal-overflow'], gate = 'node scripts/gates/browser/overflow-reveal-selected-invariant.mjs'
    assert.deepEqual(raw.strategy, { 'fail-fast': false, matrix: { shard: ['0/1'] } })
    const steps = raw.steps.filter((s) => (s.run ?? '').includes(gate))
    assert.deepEqual(steps.map((s) => [s.if, s.env?.SHARD, parallelLimit(s.run), shardFactor(s.run), linesRun(s.run).filter((line) => line.startsWith(gate))]),
      [[undefined, '${{ matrix.shard }}', 4, 3, [`${gate} --selftest --shard="$SHARD"`, gate]]])
    assert.equal(source.split('\n').filter((line) => !line.trimStart().startsWith('#') && /overflow-reveal-selected/.test(line)).length, 2, 'ci.yml 只准這兩行跑水平溢出那支(三片合起來 = 每一個對照組各一次)')
  }
  // 2026-11-14:verify-browser-doc-headings(新 job,A7 ⑤ 說明頁標題全站盤點)25:同 sweeps 的全 story 掃描等級(一趟半再加重畫),
  // 本機並行 4 主跑 216–300 秒。
  // 2026-11-17:verify-browser-layout-edges(新 job,A102 容器底距全站盤點)25:同 doc-headings 的全 story 掃描等級(另加每個觸發點重開一次、
  // 一般按鈕 / 選單項目逐一點),不分片本機 721 秒 → 同一個 job 開兩格 matrix(--shard 0/2、1/2,照 escape-focus-control 的做法,不調高上限)。
  // 兩格都要帶 --shard 跑主閘與 --selftest(只准變少與 selftest 由閘自己限定在第 0 片)。
  // 2026-11-28 兩格 → 三格(同一做法,不調高上限):protected main 66c5139c 第 1 格 21.8 分 = 上限 87%,同族 verify-browser-layout 在 PR #178 撞滿 25 分被取消。
  {
    const raw = loadYaml(source).jobs['verify-browser-layout-edges']
    // 2026-12-03(BL-046)三格 → 四格:最近四輪最慢的一格到上限 86%
    assert.deepEqual(raw.strategy, { 'fail-fast': false, matrix: { shard: ['0/5', '1/5', '2/5', '3/5', '4/5'] } }) // 2026-12-22 四格 → 五格(最慢 13.5 分)
    const run = raw.steps.map((s) => s.run ?? '').join('\n')
    assert.match(run, /node scripts\/gates\/browser\/layout-body-edges-invariant\.mjs --shard="\$SHARD"/)
    assert.match(run, /node scripts\/gates\/browser\/layout-body-edges-invariant\.mjs --selftest --shard="\$SHARD"/)
    assert.ok(raw.steps.some((s) => s.env?.SHARD === '${{ matrix.shard }}'))
  }
  // 2026-11-26(地基修正 F4):verify-browser-a11y(新 job,axe 全 story 基線回歸閘)25:同 sweeps / doc-headings 的全 story 掃描等級
  // (本機 macOS 全掃 1,089 則 564–758 秒)。修前 PR 的 CI 沒有任何 axe 檢查,只有夜間 a11y-and-size.yml;搬進來之後夜間那趟退役,
  // 同一支閘一次只跑一次:指令只准出現在這個 job、逐字等於夜間原本那一行,a11y-and-size.yml 不得再跑它。
  {
    const raw = loadYaml(source).jobs['verify-browser-a11y']
    const run = raw.steps.map((s) => s.run ?? '').join('\n')
    // 2026-12-01(BL-046):拆兩格 matrix(--shard;切法與「每格對上基線的同一片、聯集 = 全掃」住 scripts/lib/a11y-gate.mjs a11yShardIndex)。
    // 2026-12-22 改三格(兩格各約 12 分)。各格合起來仍是全 story 基線回歸判定;每格上傳的報告名字帶格的序號(同一輪重名,第二格的上傳會失敗)。
    assert.match(run, /^\s*npm run a11y:check -- --gate --shard="\$SHARD"\s*$/m, 'PR 的 a11y 閘必須是基線回歸判定、每格帶 --shard(各格合起來 = 全掃)')
    assert.deepEqual(raw.strategy, { 'fail-fast': false, matrix: { shard: ['0/3', '1/3', '2/3'] } })
    assert.ok(raw.steps.some((s) => s.env?.SHARD === '${{ matrix.shard }}'))
    assert.deepEqual(raw.steps.filter((s) => /^actions\/upload-artifact@/.test(s.uses ?? '')).map((s) => s.with?.name), ['a11y-audit-report-${{ strategy.job-index }}'])
    assert.equal(raw.env?.GOVERNANCE_BROWSER_REQUIRED, '1')
    assert.equal(source.split('\n').filter((line) => !line.trimStart().startsWith('#') && /npm run a11y:check|audit-a11y\.mjs/.test(line)).length, 1, 'ci.yml 只准一處跑 a11y:check(同一支閘一次 CI 只跑一次)')
    assert.doesNotMatch(readWorkflow('a11y-and-size.yml'), /^\s*-?\s*(?:run:\s*)?npm run a11y:check/m, '夜間 a11y-and-size.yml 不得再跑 a11y:check(已搬進 PR)')
  }
  // 2026-11-26:verify-browser-calendar-month(自 verify-browser-horizontal-overflow)沿用原 job 的 25(不是調高):PR #174 1e468c7d 月檢視閘(163 格 + 114 個突變)
  // 在原 job 跑 14.1 分未完被取消;拆出來依區塊分片成 matrix(--shard,分片表只住腳本 CALENDAR_MONTH_SHARDS)。
  // 同一支閘一次 CI 只跑一次:ci.yml 只准這個 job 跑它,而且兩行都帶 --shard(不帶 = 每格都跑全部區塊)。
  {
    const raw = loadYaml(source).jobs['verify-browser-calendar-month']
    const run = raw.steps.map((s) => s.run ?? '').join('\n')
    assert.match(run, /^\s*node scripts\/gates\/browser\/calendar-month-invariant\.mjs --shard="\$SHARD"\s*$/m)
    assert.match(run, /^\s*node scripts\/gates\/browser\/calendar-month-invariant\.mjs --selftest --shard="\$SHARD"\s*$/m)
    assert.ok(raw.steps.some((s) => s.env?.SHARD === '${{ matrix.shard }}'))
    assert.equal(source.split('\n').filter((line) => !line.trimStart().startsWith('#') && /calendar-month-invariant\.mjs|test:calendar-month/.test(line)).length, 2, 'ci.yml 只准 verify-browser-calendar-month 的那兩行跑月檢視閘(同一支閘一次 CI 只跑一次)')
    // 2026-12-05(BL-261):行事曆工具列零件閘自 verify-browser-interaction 第 b 格搬來(那格 25.3 分撞上限被取消;實測記在 ci.yml 兩個 job 檔頭)。
    // 對照:搬回去 / 兩邊都跑(一次 CI 跑兩次)/ 每一片都跑(三片各跑一次)/ 月檢視紅了它就不跑(裁決被吃掉),各自紅在這裡。
    const toolbar = raw.steps.filter((s) => /^\s*npm run test:calendar-toolbar-parts\s*$/m.test(s.run ?? ''))
    assert.equal(toolbar.length, 1, 'verify-browser-calendar-month 有剛好一步跑 test:calendar-toolbar-parts')
    assert.equal(toolbar[0].if, "always() && matrix.shard == '0/4'", '工具列零件閘只在第 0/4 片跑,月檢視那一步紅了照跑')
    assert.equal(source.split('\n').filter((line) => !line.trimStart().startsWith('#') && /calendar-toolbar-parts/.test(line)).length, 1, 'ci.yml 只准 verify-browser-calendar-month 那一行跑工具列零件閘')
    const pkgAlias = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')).scripts['test:calendar-toolbar-parts']
    assert.equal(pkgAlias, 'node scripts/gates/browser/calendar-toolbar-parts-invariant.mjs --selftest', 'test:calendar-toolbar-parts 只跑 --selftest(基準就是一趟完整判定,不另跑主判定)')
  }
  // 2026-11-28:verify-browser-sweeps 拆成兩格 matrix(part a / b;同 verify-browser-overlay / verify-browser-layout 的做法,不調高上限、job id 不變):
  // PR #179 457e61b7 這一 job 跑滿 25 分被取消(Avatar 掃描 958 秒 + 示範焦點掃描 435 秒;實測與出處記在 ci.yml 該 job 檔頭)。
  // 兩支全 story 掃描各只在自己那一格跑一次,而且對照組跟著閘走:別名本身是「判定 && --selftest」,拆格不得讓任何一支的 --selftest 消失。
  {
    const raw = loadYaml(source).jobs['verify-browser-sweeps']
    assert.deepEqual(raw.strategy, { 'fail-fast': false, matrix: { part: ['a', 'b', 'c', 'd', 'e', 'f'] } })
    // 2026-12-27(BL-1450):批次操作列的對照組分四片、自己佔 c–f 四格(現行原始碼那一趟每片都跑):跟示範焦點同一格時整格 22.6 分,再加幾道就撞上限;少一片、兩格跑同一片、搬回 b 格、改回不分片都紅在這裡
    assert.deepEqual(raw.steps.filter((s) => /bulk-action-bar-overflow/.test(s.run ?? '')).map((s) => [s.if, s.run.trim()]),
      [['c', '0/4'], ['d', '1/4'], ['e', '2/4'], ['f', '3/4']].map(([part, shard]) => [`matrix.part == '${part}'`, `node scripts/gates/browser/bulk-action-bar-overflow-invariant.mjs --selftest --shard=${shard}`]))
    assert.equal(source.split('\n').filter((line) => !line.trimStart().startsWith('#') && /bulk-action-bar-overflow/.test(line)).length, 4, 'ci.yml 只准這四行跑批次操作列那支(四片合起來 = 每一個對照組各一次)')
    const pkgScripts = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')).scripts
    for (const [alias, file, part] of [['test:avatar-anchor-box', 'avatar-anchor-box-invariant', 'a'], ['test:story-demo-focus', 'story-demo-focus-invariant', 'b']]) {
      const steps = raw.steps.filter((s) => new RegExp(`^\\s*npm run ${alias}\\s*$`, 'm').test(s.run ?? ''))
      assert.equal(steps.length, 1, `verify-browser-sweeps 必須剛好一步跑 ${alias}`)
      assert.equal(steps[0].if, `matrix.part == '${part}'`, `${alias} 只在第 ${part} 格跑(兩格都跑 = 同一支全 story 掃描一次 CI 跑兩次)`)
      assert.match(pkgScripts[alias], new RegExp(`node (scripts/(?:[\\w-]+/)*${file}\\.mjs) && node \\1 --selftest`), `${alias} 必須是「判定 && --selftest」(對照組跟著閘走)`)
      assert.equal(source.split('\n').filter((line) => !line.trimStart().startsWith('#') && new RegExp(`${alias}|${file}`).test(line)).length, 1, `ci.yml 只准一處跑 ${alias}(同一支閘一次 CI 只跑一次)`)
    }
    assert.ok(raw.steps.some((s) => !s.if && (s.run ?? '').trim() === CHROMIUM_INSTALL_RUN), 'Chromium 安裝是兩格共用的一步(不帶 if),每格只裝一次')
  }
  // 2026-11-29(BL-046):verify-browser-datatable-handles 與 verify-browser-field-dialog-steps 各拆兩格 matrix(part a / b;同 verify-browser-sweeps,
  // 不調高上限、job id 不變)。main a40acfca(run 46263205935)兩個 job 23.4 / 21.8 分 = 上限 94% / 87%;切法照逐支實測耗時、不照支數
  //(2026-11-29 本機逐支計時):handles = 第 a 格多重排序 + dpr1 感知迴圈(本機 241 秒)/ 第 b 格其餘各支(248 秒),b 在 2026-12-30 再拆成 b(依序跑的)/ c(同時跑的);
  // field-dialog-steps = 第 a 格 Field / Dialog 七支(216 秒)/ 第 b 格分頁插槽 / 選單訊息列 / Steps / 虛擬捲動 / Devmode + 「改到的元件」視覺稽核(178 秒 + 4–88 秒);第 a 格 2026-12-26 再拆成 a / c。
  // 守:每支閘只在它那一格跑(兩格都跑 = 一次 CI 跑兩次;放錯格 = 切法跟實測對不上)、Chromium 安裝是兩格共用的一步、
  // 感知迴圈的截止時刻跟著感知迴圈那一格而且感知迴圈排在那一步最後(截止之後不能再接別的閘)、兩格上傳的 artifact 名不同(同一輪重名,第二格的上傳會失敗)。
  {
    const splitJob = (id, parts = ['a', 'b'], { chromium = true } = {}) => {
      const raw = loadYaml(source).jobs[id]
      assert.deepEqual(raw.strategy, { 'fail-fast': false, matrix: { part: parts } }, `${id} 是 ${parts.length} 格 matrix(part ${parts.join(' / ')})`)
      if (chromium) assert.ok(raw.steps.some((s) => !s.if && (s.run ?? '').trim() === CHROMIUM_INSTALL_RUN), `${id}:Chromium 安裝是兩格共用的一步(不帶 if),每格只裝一次`)
      const commands = Object.fromEntries(parts.map((p) => [p, []]))
      for (const step of raw.steps) {
        // 「前一步紅了照樣跑」的寫法只准這一種尾巴(影片定格那一步);其他加料一律當成沒有掛格 → 下面 onlyIn 紅
        const part = /^matrix\.part == '([a-z])'(?: && \(success\(\) \|\| failure\(\)\))?$/.exec(step.if ?? '')?.[1]
        if (part) assert.ok(parts.includes(part), `${id}:步驟指名第 ${part} 格,但 matrix 沒有這一格(那一步永遠不會跑)`)
        if (part && step.run) commands[part].push(...step.run.split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#')))
      }
      const onlyIn = (pattern, part) => {
        const where = parts.filter((p) => commands[p].some((line) => pattern.test(line)))
        assert.deepEqual(where, [part], `${id}:${pattern} 必須只在第 ${part} 格跑(實際:${where.join(', ') || '沒有任何一格'})`)
      }
      return { raw, commands, onlyIn }
    }
    // 2026-12-27:Devmode 拆兩格。少一份 = 那一份在 CI 上沒人跑,而兩格都還是綠的
    const cursor = splitJob('verify-browser-cursor', ['a', 'b', 'c'])
    cursor.onlyIn(/^npm run devmode:test -- --part=1\/2$/, 'b')
    cursor.onlyIn(/^npm run devmode:test -- --part=2\/2$/, 'c')
    const handles = splitJob('verify-browser-datatable-handles', ['a', 'b', 'c'])
    for (const pattern of [/^export DT_PERCEPTION_DEADLINE_EPOCH=/, /^npm run test:data-table-multi-sort$/, /^node scripts\/gates\/browser\/data-table-handle-position\.mjs --dpr=\$dpr /, /^node scripts\/gates\/browser\/data-table-scroll-perception\.mjs --dpr=\$dpr --peak=\$peak /, /--profile=bursts --assert=on/, /--profile=bursts --input=wheel /]) handles.onlyIn(pattern, 'a')
    // 2026-12-30(BL-1506):b 拆成 b / c。每一行剛好一次、次序照舊:少一行 = 沒人跑,兩格都有 = 跑兩次,量時間與影格的跑進同時跑那一格 = 量到別支
    const gate = 'node scripts/gates/browser/data-table-'
    assert.deepEqual(handles.commands.b, [
      `${gate}handle-position.mjs --dpr=2 --selftest --out=tmp/datatable-handle-control`,
      `${gate}handle-position.mjs --dpr=2 --hover=follow --selftest --out=tmp/datatable-handle-follow-control`,
      `${gate}handle-position.mjs --dpr=2 --hover=follow --out=tmp/datatable-handle-follow`,
      'npm run test:data-table-header-scroll-sync',
    ], 'verify-browser-datatable-handles 第 b 格:依序跑的四條')
    assert.deepEqual(handles.commands.c, [
      ...['handle-clip-invariant.mjs', 'scroll-perception.mjs --frames', 'handle-layer-invariant.mjs', 'pinned-resize-invariant.mjs', 'column-group.mjs'].flatMap((line) => [`${gate}${line} --selftest`, `${gate}${line}`]),
      'npm run test:data-table-column-sorting', 'npm run test:modifier-click-focus', 'npm run test:data-table-row-estimate-density',
    ], 'verify-browser-datatable-handles 第 c 格:同時跑的十三條')
    for (const step of handles.raw.steps.filter((s) => s.run && /^matrix\.part/.test(s.if ?? ''))) {
      assert.equal(/^\s*# ci-parallel: \d+$/m.test(step.run), step.if === "matrix.part == 'c'", `verify-browser-datatable-handles:只有第 c 格同時跑(${step.name})`)
    }
    // 截止時刻在第 a 格那一步開頭、感知迴圈在最後:截止之後只留得下 bursts + wheel 與上傳(ci.yml 該步註解)
    assert.ok(handles.commands.a[0].startsWith('export DT_PERCEPTION_DEADLINE_EPOCH='), 'verify-browser-datatable-handles 第 a 格:截止時刻必須是那一步第一行')
    assert.ok(handles.commands.a.includes('for dpr in 1; do'), 'verify-browser-datatable-handles 第 a 格:把手靜止捲動與感知迴圈跑 dpr1(把手那一支全 CI 只有這裡判,verify-browser-datatable-dpr2 不重跑)')
    assert.match(handles.commands.a.at(-1), /^done$/, 'verify-browser-datatable-handles 第 a 格:感知迴圈必須排在那一步最後')
    assert.ok(handles.commands.a.findIndex((line) => /test:data-table-multi-sort/.test(line)) < handles.commands.a.findIndex((line) => /^for dpr in /.test(line)), 'verify-browser-datatable-handles 第 a 格:多重排序排在感知迴圈之前')
    assert.deepEqual(
      handles.raw.steps.filter((s) => /^actions\/upload-artifact@/.test(s.uses ?? '')).map((s) => [s.if, s.with?.name]),
      [["always() && matrix.part == 'a'", 'datatable-scroll-perception-dpr1'], ["always() && matrix.part == 'b'", 'datatable-handle-evidence']],
      'verify-browser-datatable-handles:a、b 各傳各的 artifact、名字不同(感知證據照舊叫 datatable-scroll-perception-dpr1,data-table-scroll-performance.spec.md 寫的那個)',
    )
    // 2026-12-29:合在一格時跑滿 25 分被切掉(run 52524548811)→ 照秒數分兩格。每一行剛好一次:少一行 = 沒人跑,兩格都有 = 跑兩次
    const perception = splitJob('verify-browser-datatable-perception')
    const gatePair = (gate) => [' --selftest', ''].map((args) => `node scripts/gates/browser/${gate}.mjs${args}`)
    const beforeMarker = {
      a: [
        ...[' --rows=8 --selftest', ' --rows=10 --assert=on --assert-median=60 --assert-max=600'].map((args) => `node scripts/gates/browser/data-table-hover-latency.mjs${args}`),
        ...gatePair('data-table-scrollbar-follows'),
        'node scripts/tests/gates/browser/test-data-table-scroll-perception.mjs --out=tmp/datatable-content-controls',
      ],
      b: gatePair('data-table-overscan-adaptive-invariant'),
    }
    const together = [...gatePair('data-table-link-cell-invariant'), ...gatePair('data-table-row-under-pointer-invariant'), 'npm run test:data-table-hover-exclusivity']
    assert.deepEqual(perception.commands, { a: beforeMarker.a, b: [...beforeMarker.b, ...together] }, 'verify-browser-datatable-perception:每一條在它那一格、各剛好一次')
    // 量時間 / 量影格的一條一條單獨跑:只有 b 格有「同時跑」的標記,而且排在預掛緩衝兩條後面
    assert.deepEqual(
      perception.raw.steps.filter((s) => s.if?.startsWith('matrix.part')).map((s) => {
        const [alone, ...rest] = s.run.split(/^\s*# ci-parallel: \d+$/m)
        return [s.if, alone.split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#')), rest.length]
      }),
      [["matrix.part == 'a'", beforeMarker.a, 0], ["matrix.part == 'b'", beforeMarker.b, 1]],
      'verify-browser-datatable-perception:量時間 / 量影格的不准同時跑',
    )
    assert.deepEqual(
      perception.raw.steps.filter((s) => /^actions\/upload-artifact@/.test(s.uses ?? '')).map((s) => [s.if, s.with?.name]),
      [["always() && matrix.part == 'a'", 'datatable-scroll-perception-controls']],
      'verify-browser-datatable-perception:證據只由 a 格上傳(兩格同名,第二個會失敗)',
    )
    const fieldDialogSteps = splitJob('verify-browser-field-dialog-steps', ['a', 'b', 'c'])
    fieldDialogSteps.onlyIn(/^node scripts\/gates\/browser\/visual-audit\.mjs /, 'b')
    for (const alias of ['tag-field-inset', 'open-story', 'static-route-fallback', 'field-view-font-size', 'control-value', 'no-change-no-notify', 'command-highlight-gone', 'picker-open', 'field-group-columns']) fieldDialogSteps.onlyIn(new RegExp(`^npm run test:${alias}$`), 'a')
    for (const alias of ['radio-group-tab-stop', 'dialog-coexistence', 'dialog-coexist-scroll-lock']) fieldDialogSteps.onlyIn(new RegExp(`^npm run test:${alias}$`), 'c')
    // 夜間那支 meta-test 只跑對照組的一半(單支上限 5 分),整份只有這一行在跑:別名要是判定 + 不分片的對照組
    assert.equal(
      JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')).scripts['test:radio-group-tab-stop'],
      ['', ' --selftest'].map((args) => `node scripts/gates/browser/radio-group-tab-stop-invariant.mjs${args}`).join(' && '),
      'test:radio-group-tab-stop:判定與整份對照組都要跑',
    )
    // 快捷鍵作用域的對照組分四片(2026-12-28;兩片時 a、c 兩格 CI 21.1、21.4 分,離 25 分上限太近):判定與第 0、3 片在 c、第 1、2 片在 a(2026-12-31 由四格併成三格);五行各剛好一次,少一片 = 有對照組沒人跑。
    const shortcutScope = 'node scripts/gates/browser/overlay-shortcut-scope-invariant.mjs'
    assert.deepEqual(
      Object.entries(fieldDialogSteps.commands).flatMap(([part, lines]) => lines.filter((line) => line.includes('overlay-shortcut-scope')).map((line) => `${part} ${line}`)).sort(),
      [`a ${shortcutScope} --selftest --shard=1/4`, `a ${shortcutScope} --selftest --shard=2/4`, `c ${shortcutScope}`, `c ${shortcutScope} --selftest --shard=0/4`, `c ${shortcutScope} --selftest --shard=3/4`],
      'verify-browser-field-dialog-steps:快捷鍵作用域的判定、第 0、3 片在 c 格,第 1、2 片在 a 格,各剛好一次',
    )
    for (const alias of ['virtual-scroll-stress', 'devmode-geometry', 'header-tabs-slot-invariants', 'menu-message-row', 'steps-connector-geometry', 'steps-content-follows-current']) fieldDialogSteps.onlyIn(new RegExp(`^npm run test:${alias}$`), 'b')
    fieldDialogSteps.onlyIn(/^node scripts\/gates\/browser\/header-tabs-slot-invariants\.mjs --selftest$/, 'b')
    // 2026-12-01(BL-046):verify-browser-field-edges 同一做法拆兩格(PR #185 452f9ddd 那一輪 15.1 分撞上限被取消;逐步實測記在 ci.yml 該 job 檔頭)。
    // 2027-01-01 收成一格的 job:不分格、幾支同時跑,每一支剛好一次(少一支 = 沒人跑,多一支 = 一次 CI 跑兩次)
    const oneCell = (id, limit, gates) => {
      const raw = loadYaml(source).jobs[id]
      assert.equal(raw.strategy, undefined, `${id} 只有一格`)
      const steps = raw.steps.filter((s) => s.run && !['npm run --silent setup:dependencies', BROWSER_BUILD_RESTORE_RUN, CHROMIUM_INSTALL_RUN].includes(s.run.trim()))
      assert.deepEqual(steps.map((s) => [s.if, parallelLimit(s.run), linesRun(s.run)]), [[undefined, limit, gates]], `${id}:一步、同時最多 ${limit} 支、每支一次`)
    }
    oneCell('verify-browser-field-edges', 3, ['npm run test:field-text-left-edge', 'npm run test:field-open-border', 'npm run test:reading-context',
      'node scripts/gates/browser/reading-context-invariant.mjs --selftest', 'npm run test:combobox-single-path'])
    // 2026-12-05:verify-browser-datatable 同一做法拆兩格(PR #187 ab585208 那一輪 25.5 分撞上限被取消)。
    // 2026-12-26:跟 main 比的三支捲動閘全在 verify-browser-datatable-pinned(a = 釘選區滾輪、b = 合成手勢 / 真滾輪 / 錯位),證據 artifact 跟著閘走。
    // 2026-12-24:捲動成本(要單獨跑)從 a 移到 c —— 疊在一起到 21.6 分。
    {
      // 2026-12-27(BL-1450):data-table-invariants 那一步 20.7 分 → 前後兩半(a = 0/2、d = 1/2);少一半、兩格跑同一半、改回不分片都紅在這裡
      const dt = splitJob('verify-browser-datatable', ['a', 'c'])
      for (const [k, part] of ['a', 'a'].entries()) dt.onlyIn(new RegExp(`^node scripts/gates/browser/data-table-invariants\\.mjs --shard=${k}/2$`), part)
      assert.equal(source.split('\n').filter((line) => !line.trimStart().startsWith('#') && /\/data-table-invariants\.mjs/.test(line)).length, 2, 'ci.yml 只准這兩行跑 data-table-invariants(兩半合起來 = 每一條各一次)')
      dt.onlyIn(/^node scripts\/gates\/browser\/data-table-scroll-cost\.mjs$/, 'c')
      for (const pattern of [/^npm run test:datatable-column-divider$/, /^node scripts\/gates\/browser\/data-table-scrollbar-visibility\.mjs --quick$/]) dt.onlyIn(pattern, 'a')
      // 不等參考建置:等了就晚三分多鐘才建立、排在最後才開始,整輪等它(ci.yml 該 job 檔頭)
      assert.ok(!dt.raw.needs.includes(REFERENCE_BUILD_JOB), 'verify-browser-datatable 用不到參考建置,不准等它')
      // 2026-12-29:滑鼠滾輪固定量 9 趟,自己一格 c
      const vsMain = splitJob('verify-browser-datatable-pinned', ['a', 'b', 'c'])
      vsMain.onlyIn(/^node scripts\/gates\/browser\/data-table-fast-scroll\.mjs --mode=pinned --runs=3 /, 'a')
      for (const pattern of [/^node scripts\/gates\/browser\/data-table-fast-scroll\.mjs --mode=gesture --runs=3 /, /^node scripts\/gates\/browser\/data-table-pinned-alignment\.mjs /]) vsMain.onlyIn(pattern, 'b')
      vsMain.onlyIn(/^node scripts\/gates\/browser\/data-table-fast-scroll\.mjs --mode=mouse --runs=9 /, 'c')
      assert.deepEqual(vsMain.raw.steps.filter((s) => /^actions\/upload-artifact@/.test(s.uses ?? '')).map((s) => [s.if, s.with?.name]), [["always() && matrix.part == 'a'", 'datatable-fast-scroll-pinned'], ["always() && matrix.part == 'c'", 'datatable-fast-scroll-mouse'], ["always() && matrix.part == 'b'", 'datatable-fast-scroll']], 'verify-browser-datatable-pinned:三格各傳各的證據、名字不同')
    }
    // 2026-12-01(BL-046 第二輪):pkg/b158 最近四輪仍 ≥ 80% 的三個 job 同一做法拆兩格(逐支 / 逐步實測與切法記在 ci.yml 各 job 檔頭)。
    // 對照:任一支放錯格(切法跟實測對不上)或兩格都跑(一次 CI 跑兩次),onlyIn 指名那一支紅。
    const interaction = splitJob('verify-browser-interaction')
    interaction.onlyIn(/^npm run test:agent-panel-invariants$/, 'a')
    for (const alias of ['app-shell-layout', 'dropdown-menu-keyboard', 'disabled-reason', 'date-grid-header', 'calendar-side-column-align', 'pagination-invariants']) interaction.onlyIn(new RegExp(`^npm run test:${alias}$`), 'b')
    // 2026-12-24:表單驗證契約的對照組一格跑滿 25 分被切掉 → 分兩片,同一天再分三片(兩片時最慢 20.5 分),2026-12-28 再分四片(三片時最慢 19.9 分;a = 0/4 含基準、c = 1/4、d = 2/4、e = 3/4);少一片、兩格跑同一片、改回不分片都紅在這裡
    const controlGroups = splitJob('verify-browser-control-groups', ['a', 'b', 'c', 'd', 'e'])
    controlGroups.onlyIn(/^node scripts\/gates\/browser\/virtual-cursor-modality-invariant\.mjs --selftest$/, 'c')
    controlGroups.onlyIn(/^node scripts\/gates\/browser\/form-validation-contract-invariant\.mjs --selftest --shard=0\/4$/, 'a')
    controlGroups.onlyIn(/^node scripts\/gates\/browser\/form-validation-contract-invariant\.mjs --selftest --shard=1\/4$/, 'c')
    controlGroups.onlyIn(/^node scripts\/gates\/browser\/form-validation-contract-invariant\.mjs --selftest --shard=2\/4$/, 'd')
    controlGroups.onlyIn(/^node scripts\/gates\/browser\/form-validation-contract-invariant\.mjs --selftest --shard=3\/4$/, 'e')
    assert.deepEqual(source.split('\n').map((line) => line.trim()).filter((line) => !line.startsWith('#') && /form-validation-contract/.test(line)),
      ['0/4', '1/4', '2/4', '3/4'].map((shard) => `node scripts/gates/browser/form-validation-contract-invariant.mjs --selftest --shard=${shard}`),
      'ci.yml 只准這四行跑表單驗證契約(四片合起來 = 每一個對照組各一次)')
    for (const alias of ['i18n-labels-override', 'overlay-story-contract']) controlGroups.onlyIn(new RegExp(`^npm run test:${alias}$`), 'b')
    // Tag 列逐格閘在 b 跑整趟 + --selftest(分過片,時間與收回的理由記在 ci.yml 該 job 檔頭)。
    // 對照:放錯格、只跑一片、少了 --selftest、另有別的步驟再跑一次,各自紅在這裡。
    const searchable = splitJob('verify-browser-searchable-fields', ['a', 'b', 'c'])
    searchable.onlyIn(/^npm run test:searchable-field-keys$/, 'a')
    // 2026-12-26:PeoplePicker 單人那支一格跑滿 25 分被取消 → 對照組分四片(第 0 片含整趟判定),同一天再分五片(四片時估最長 20.3 分);少一片、兩格跑同一片、改回不分片、另有別的步驟再跑一次,各自紅在這裡
    for (const [k, part] of ['a', 'a', 'a', 'a', 'a'].entries()) searchable.onlyIn(new RegExp(`^node scripts/gates/browser/people-picker-sole-person-parity-invariant\\.mjs --selftest --shard=${k}/5$`), part)
    assert.deepEqual(source.split('\n').map((line) => line.trim()).filter((line) => !line.startsWith('#') && /people-picker-sole-person-parity/.test(line)),
      ['0/5', '1/5', '2/5', '3/5', '4/5'].map((shard) => `node scripts/gates/browser/people-picker-sole-person-parity-invariant.mjs --selftest --shard=${shard}`),
      'ci.yml 只准這五行跑 PeoplePicker 單人那支(五片合起來 = 每一個對照組各一次)')
    searchable.onlyIn(/^node scripts\/gates\/browser\/tag-overflow-room-invariant\.mjs$/, 'b')
    searchable.onlyIn(/^node scripts\/gates\/browser\/tag-overflow-room-invariant\.mjs --selftest$/, 'c')
    assert.deepEqual(source.split('\n').map((line) => line.trim()).filter((line) => !line.startsWith('#') && /tag-overflow-room/.test(line)),
      ['', ' --selftest'].map((args) => `node scripts/gates/browser/tag-overflow-room-invariant.mjs${args}`), 'ci.yml 只准這兩行跑 Tag 列逐格閘(判定、對照組各一次)')
    assert.equal(JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')).scripts['test:tag-overflow-room'], 'node scripts/gates/browser/tag-overflow-room-invariant.mjs && node scripts/gates/browser/tag-overflow-room-invariant.mjs --selftest',
      'test:tag-overflow-room 必須是整趟 + --selftest')
    // 2026-12-22:可搜尋選單焦點閘 15.1 分一格 → 判定(a)與對照組(b)各一格;任一半不見、放錯格都紅在這裡
    // 2026-12-22:全選頁尾(14.9 分)與影片實拍(14.2 分)各拆兩格;任一半不見、放錯格都紅
    oneCell('verify-browser-select-all', 3, ['node scripts/gates/browser/select-all-footer-invariant.mjs', 'node scripts/gates/browser/select-all-footer-invariant.mjs --selftest',
      'npm run test:select-tab-leave', 'npm run test:unrestricted-option', 'node scripts/gates/browser/select-all-footer-invariant.mjs --selftest-unrestricted'])
    const filmJob = splitJob('verify-browser-film')
    filmJob.onlyIn(/^bash packages\/design-system\/ds-canonical\/skills\/product-story-film\/scripts\/tests\/self_clocked\.sh /, 'a')
    filmJob.onlyIn(/^bash packages\/design-system\/ds-canonical\/skills\/product-story-film\/scripts\/tests\/golden_check\.sh /, 'b')
    filmJob.onlyIn(/^node packages\/design-system\/ds-canonical\/skills\/product-story-film\/scripts\/tests\/test_story_engine\.mjs /, 'b')
    oneCell('verify-browser-searchable-menu-focus', 2, [' --selftest', ''].map((args) => `node scripts/gates/browser/searchable-menu-focus-invariant.mjs${args}`))
    const agent = splitJob('verify-browser-agent', ['a', 'b'])
    agent.onlyIn(/^node scripts\/gates\/browser\/agent-url-registry-demo-invariant\.mjs --selftest$/, 'a')
    agent.onlyIn(/^npm run test:agent-url-registry-demo$/, 'a')
    for (const alias of ['action-bar-toolbar-scan', 'overlay-detached-anchor']) agent.onlyIn(new RegExp(`^npm run test:${alias}$`), 'a')
    for (const [k, part] of ['b', 'b', 'b', 'b'].entries()) agent.onlyIn(new RegExp(`^node scripts/gates/browser/action-bar-toolbar-invariant\\.mjs --selftest --shard=${k}/4$`), part)
    assert.equal(source.split('\n').filter((line) => !line.trimStart().startsWith('#') && /action-bar-toolbar/.test(line)).length, 5, 'ci.yml 只准這五行跑資料工具列那支(正常量測一次、四片合起來 = 每一個對照組各一次)')
    assert.ok(Object.values(agent.commands).every((lines) => !lines.some((line) => /^npm run test:action-bar-toolbar$/.test(line))),
      'verify-browser-agent:不得再跑整支 test:action-bar-toolbar(已分格,再跑一次 = 同一支 CI 跑兩次)')
    // 2026-12-22:標題盤點一格 25.2 分撞上限被取消 → 分三片(a = 0/3 + 對照組、c、d);少一片、兩格跑同一片、改回不分片的整趟都紅在這裡
    const headings = ['--shard=0/3', '--selftest', '--shard=1/3', '--shard=2/3'].map((arg) => `node scripts/gates/browser/doc-heading-inventory-invariant.mjs ${arg}`)
    oneCell('verify-browser-doc-headings', 2, ['npm run test:radius-usage', ...headings])
    assert.deepEqual(source.split('\n').map((line) => line.trim().replace(/^run: /, '')).filter((line) => !line.startsWith('#') && /doc-heading-inventory/.test(line)),
      headings,
      'ci.yml 只准這四行跑標題盤點(三片判定的聯集 = 整趟、對照組一次)')
    // verify-browser-footer-gutter(最近四輪 64–87%):package.json 的 test:overlay-footer-gutter 拆成 -scan / -breaks 兩段,兩格各跑一段
    const gutter = 'node scripts/gates/browser/overlay-footer-gutter-invariant.mjs'
    oneCell('verify-browser-footer-gutter', 2, [`${gutter} --shard=0/2`, `${gutter} --shard=1/2`, `${gutter} --selftest`,
      `${gutter} --selftest --story=design-system-components-datatable-展示--column-visibility-panel-states --expect-ref=無角色列`, 'npm run test:overlay-footer-gutter-breaks'])
    assert.deepEqual(source.split('\n').map((line) => line.trim()).filter((line) => !line.startsWith('#') && /overlay-footer-gutter/.test(line)).map((line) => line.replace(/ --story=\S+/, ' --story=…')),
      ['node scripts/gates/browser/overlay-footer-gutter-invariant.mjs --shard=0/2', 'node scripts/gates/browser/overlay-footer-gutter-invariant.mjs --shard=1/2',
        'node scripts/gates/browser/overlay-footer-gutter-invariant.mjs --selftest', 'node scripts/gates/browser/overlay-footer-gutter-invariant.mjs --selftest --story=… --expect-ref=無角色列',
        'npm run test:overlay-footer-gutter-breaks'],
      'ci.yml 只准這五行跑浮層 footer 內距閘(兩片判定的聯集 = 整趟、兩個對照組與 -breaks 各一次;不准另有不分片的整趟或 npm run test:overlay-footer-gutter / -scan)')
    const pkgScripts = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')).scripts
    assert.equal(pkgScripts['test:overlay-footer-gutter'], 'npm run test:overlay-footer-gutter-scan && npm run test:overlay-footer-gutter-breaks',
      '本機的 test:overlay-footer-gutter 必須仍是兩段都跑(CI 兩格各跑一段)')
    // 選項列前緣對齊標題併在這支閘裡(2026-12-23):全掃 = 上面兩片,對照組 = -breaks 裡的 --break=rows;少了對照組 = 那一格的綠燈沒有證據
    assert.match(pkgScripts['test:overlay-footer-gutter-breaks'], /(?:^|&& )node scripts\/gates\/browser\/overlay-footer-gutter-invariant\.mjs --selftest --break=rows --story=\S+(?: &&|$)/, '-breaks 必須帶列前緣那一格的對照組')
    // 範例不印錯誤同一個道理(2026-12-25 BL-936)
    assert.match(pkgScripts['test:overlay-footer-gutter-breaks'], /(?:^|&& )node scripts\/gates\/browser\/overlay-footer-gutter-invariant\.mjs --selftest --break=console --story=\S+(?: &&|$)/, '-breaks 必須帶範例不印錯誤那一格的對照組')
    assert.equal(pkgScripts['test:action-bar-toolbar'], 'npm run test:action-bar-toolbar-scan && node scripts/gates/browser/action-bar-toolbar-invariant.mjs --selftest',
      '本機的 test:action-bar-toolbar 必須仍是正常量測 + 對照組整趟(CI 分五格跑)')
    // 2026-12-06(BL-046,0.1.0-beta.161):verify-browser-tree-navigation(七輪 65–93% / 上限 15,PR #189 47627429168 15.3 分撞上限被取消)同一做法拆兩格,切法照 job 日誌逐支時間戳:
    // 第 a 格 TreeView 三支 + Toast 落點、第 b 格疊放順序 + Coachmark 角落 + 樣板複製品比對。對照:任一支放錯格或兩格都跑,onlyIn 指名那一支紅。
    {
      const raw = loadYaml(source).jobs['verify-browser-tree-navigation']
      assert.equal(raw.strategy, undefined, 'verify-browser-tree-navigation 只有一格')
      const [gates, fidelity] = raw.steps.filter((s) => s.run && !['npm run --silent setup:dependencies', BROWSER_BUILD_RESTORE_RUN, CHROMIUM_INSTALL_RUN].includes(s.run.trim()))
      assert.deepEqual([gates.if, parallelLimit(gates.run), linesRun(gates.run)],
        [undefined, 3, ['tree-view-keyboard-route', 'tree-view-move-menu', 'tree-view-step-navigation', 'toast-viewport-placement', 'layer-order', 'coachmark-corner'].map((alias) => `npm run test:${alias}`)])
      assert.deepEqual([fidelity.if, linesRun(fidelity.run).slice(0, 2)], [undefined, [' --selftest', ' \\'].map((args) => `node scripts/gates/browser/composition-fidelity-visual-diff.mjs${args}`)])
      assert.deepEqual(raw.steps.filter((s) => /^actions\/upload-artifact@/.test(s.uses ?? '')).map((s) => [s.if, s.with?.name, s.with?.['include-hidden-files']]),
        [['failure()', 'composition-fidelity-artifacts', true]], 'verify-browser-tree-navigation:樣板複製品比對失敗時要上傳兩邊的圖與差異圖')
    }
    const focusInputs = splitJob('verify-browser-focus-inputs')
    focusInputs.onlyIn(/^npm run test:drag-runtime$/, 'a')
    assert.deepEqual(linesRun(focusInputs.raw.steps.find((s) => s.if === "matrix.part == 'a'").run.split(/^\s*# ci-parallel: \d+$/m)[0]), ['npm run test:drag-runtime'],
      'verify-browser-focus-inputs:拖曳那支有一條對照組照毫秒按鍵,要單獨跑完才開始別支')
    for (const [k, part] of ['a', 'a'].entries()) focusInputs.onlyIn(new RegExp(`^node scripts/gates/browser/datepicker-typeable-open\\.mjs --selftest --shard=${k}/2$`), part)
    assert.equal(source.split('\n').filter((line) => !line.trimStart().startsWith('#') && /datepicker-typeable-open/.test(line)).length, 2, 'ci.yml 只准這兩行跑 DatePicker 打字開啟那支(兩片合起來 = 每一個對照組各一次)')
    for (const alias of ['focus-indicator-invariants', 'datepicker-range-preview', 'link-input-clear', 'link-input-error-text', 'textarea-fill-height']) focusInputs.onlyIn(new RegExp(`^npm run test:${alias}$`), 'b')
    for (const alias of ['scroll-area-tab-stop', 'inline-edit-empty-delegated', 'context-menu', 'hover-reveal-open-menu', 'hover-reveal-no-reserve', 'pointer-focus-ring', 'app-shell-first-mount-width', 'board-scroll-edge', 'tabs-reorder', 'agent-message-overflow', 'app-shell-aside-footer']) focusInputs.onlyIn(new RegExp(`^npm run test:${alias}$`), 'b')
    // 三個 job 拆完不得留下不帶 if 的閘步驟(只有 Chromium 安裝與準備步驟兩格共用):帶 run 又沒有 if 的步驟只准是準備 / 安裝
    for (const id of ['verify-browser-interaction', 'verify-browser-datatable-perception', 'verify-browser-control-groups', 'verify-browser-searchable-fields', 'verify-browser-agent', 'verify-browser-focus-inputs']) {
      const shared = loadYaml(source).jobs[id].steps.filter((s) => s.run && !s.if).map((s) => s.run.trim())
      assert.deepEqual(shared, ['npm run --silent setup:dependencies', BROWSER_BUILD_RESTORE_RUN, CHROMIUM_INSTALL_RUN], `${id}:兩格共用的步驟只有準備(安裝、還原共用建置)與 Chromium 安裝(閘步驟一律帶 matrix.part 的 if)`)
    }
    // 2026-12-13(BL-046,0.1.0-beta.162):verify-static 拆兩格(PR 190 57f54eb09 run 49024810131 撞 15 分上限被取消;切法與數字記在 ci.yml 該 job 檔頭)。
    // 2026-12-25:第 b 格又撞上限被取消(job 160151833895),治理紀錄、公開介面與升版說明那幾支搬到第 c 格。
    // 2026-12-27(BL-1450):第 a 格每一步都綠、還是跑滿 15 分被砍(job 161293287405)→ 只在夜間跑過的靜態閘、治理與發版那兩步搬到第 d 格(都不讀 storybook-static、不用 tsc 產物)。
    // 這個 job 沒有瀏覽器(不檢查 Chromium 那一步):四格共用的只准安裝依賴與 build:lib;第 b、c 格各只有一步、第 d 格三步(2026-12-30 加新帶進來的弱點公告,BL-1514),其餘每一步都在第 a 格
    const verifyStatic = splitJob('verify-static', ['a', 'b', 'c', 'd'], { chromium: false })
    assert.deepEqual(verifyStatic.raw.steps.filter((s) => s.run && !s.if).map((s) => s.run.trim()), ['npm run --silent setup:dependencies', 'npm run build:lib'], 'verify-static:四格共用的步驟只有安裝依賴與 build:lib(閘步驟一律帶 matrix.part 的 if)')
    assert.deepEqual(verifyStatic.raw.steps.filter((s) => s.if === "matrix.part == 'b'").map((s) => s.name), ['Focus and drag invariants (static)'], 'verify-static 第 b 格只有「Focus and drag invariants (static)」一步')
    assert.deepEqual(verifyStatic.raw.steps.filter((s) => s.if === "matrix.part == 'c'").map((s) => s.name), ['Governance records, public surface and release notes invariants (static)'], 'verify-static 第 c 格只有治理紀錄、公開介面與升版說明那一步')
    assert.deepEqual(verifyStatic.raw.steps.filter((s) => s.if === "matrix.part == 'd'").map((s) => s.name), ['Newly introduced advisories', 'Static gates that used to run only nightly', 'Focused governance and release SSOT checks'], 'verify-static 第 d 格只有「新帶進來的弱點公告」、「只在夜間跑過的靜態閘」與「治理與發版」三步')
    // 每一行只在一格跑:搬走之後原來那一格忘了刪,一次 CI 就跑兩次
    for (const [part, lines] of Object.entries(verifyStatic.commands)) for (const line of new Set(lines)) {
      const also = Object.keys(verifyStatic.commands).filter((other) => other !== part && verifyStatic.commands[other].includes(line))
      assert.deepEqual(also, [], `verify-static:「${line}」在第 ${part} 格跑了,第 ${also.join('、')} 格又跑一次`)
    }
    verifyStatic.onlyIn(/^npm run test:focus-suppression$/, 'b')
    // 會把工作樹裡的檔改掉再改回來(或重寫)的幾支,不能跟別支同時跑:要在 ci-parallel 標記前面
    const [staticPrelude, staticParallel] = verifyStatic.raw.steps.find((s) => s.if === "matrix.part == 'b'").run.split(/^# ci-parallel: \d+$/m)
    for (const command of ['node scripts/gates/static/gen-component-indexes.mjs', 'node scripts/gates/static/gen-design-system-barrel.mjs', 'npm run test:categorical-color', 'node scripts/tests/gates/static/test-item-content-leading-coherence.mjs']) {
      assert.ok(staticPrelude.split('\n').includes(command) && !staticParallel.split('\n').includes(command), `${command} 會改工作樹裡的檔,要放在 ci-parallel 標記前面依序跑`)
    }
    // 只在夜間跑過的那一步也一樣,而且不靠名單:每一支自己的原始碼直接寫工作樹(writeFileSync 而沒有暫存夾)的,都不准排在標記後面
    for (const [name, prelude] of [
      ['Static gates that used to run only nightly', ['node scripts/tests/gates/static/test-check-field-cascade-resolve.mjs', 'node scripts/tests/gates/static/test-audit-spec-deadlinks.mjs', 'node scripts/tests/gates/static/test-status-color-invariant.mjs', 'node scripts/tests/gates/static/test-repository-hygiene-invariant.mjs']],
      ['Registered test scripts nothing was running', ['npm run test:launch-browser', 'node scripts/tests/test-close-browsers-at-exit.mjs', 'npm run --silent build:size', 'npx --no-install size-limit']],
      ['Focused governance and release SSOT checks', []],
    ]) {
      const [before, after] = verifyStatic.raw.steps.find((s) => s.name === name).run.split(/^# ci-parallel: \d+$/m)
      assert.ok(after, `${name}:要有 ci-parallel 標記(依序跑,第 d 格曾到上限的 85%)`)
      for (const command of prelude) assert.ok(before.split('\n').includes(command) && !after.split('\n').includes(command), `${command} 要放在 ci-parallel 標記前面依序跑`)
      const writesTree = (line) => {
        if (/^\s*#/.test(line)) return false
        const text = [...line.matchAll(/scripts\/tests\/[\w/.-]+\.mjs/g)].map(([file]) => readFileSync(resolve(ROOT, file), 'utf8')).join('\n')
        return /\bwriteFileSync\(/.test(text) && !/\b(?:mkdtempSync|repoScratchDir)\(/.test(text)
      }
      if (name.startsWith('Static')) assert.ok(before.split('\n').some(writesTree), '對照組:標記前面要認得出直接寫工作樹的那幾支')
      assert.deepEqual(after.split('\n').filter(writesTree), [], `${name}:這幾支直接寫工作樹,跟別支同時跑會讓別支讀到改壞的原始碼`)
    }
    for (const command of [
      'node scripts/tests/gates/static/test-validate-knowledge-prune-run.mjs',
      'node scripts/gates/static/backlog-reconcile.mjs auto',
      'node scripts/gates/static/merge-point.mjs --selftest',
      'node scripts/gates/static/merge-point.mjs --resolutions auto',
      'node scripts/generators/backlog.mjs --selftest',
      'npm run test:public-surface',
      'npm run test:review-page',
    ]) verifyStatic.onlyIn(new RegExp(`^${command.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), 'c')
    verifyStatic.onlyIn(/^npx --no-install tsc -b$/, 'a')
    verifyStatic.onlyIn(/^npm run --silent build$/, 'a')
    for (const command of ['npm run build-storybook', 'npm run test:gate-reachability', 'npx --no-install size-limit']) verifyStatic.onlyIn(new RegExp(`^${command}$`), 'a')
    for (const command of [
      'node scripts/tests/gates/static/test-check-field-cascade-resolve.mjs',
      'node scripts/tests/gates/static/test-exemption-expiry-invariant.mjs',
      'npm run --silent audit:workflow-security',
      'node --test infra/governance/test/release-workflow.test.mjs',
      'node scripts/gates/static/governance-build-graph.mjs --check',
      'node scripts/gates/static/previous-release-upgrade-compat.mjs --selftest',
    ]) verifyStatic.onlyIn(new RegExp(`^${command.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), 'd')
    // 守分格的這支自己只准在不分格、必過、不依改動略過的 job 跑:住在某一格時,那一格從 matrix 掉了它就不跑,CI 照樣綠
    const self = 'node --test infra/governance/test/ci-workflow-scope.test.mjs', home = loadYaml(source).jobs['governance-control-plane']
    assert.deepEqual([home.strategy, home.if, home.needs, home['continue-on-error']], [undefined, undefined, undefined, undefined], 'governance-control-plane 不分格、不帶條件(守分格的那支住在這裡)')
    assert.deepEqual(home.steps.filter((s) => (s.run ?? '').split('\n').some((line) => line.trim() === self)).map((s) => [s.if, s['continue-on-error']]), [[undefined, undefined]], `governance-control-plane 必須剛好一步跑「${self}」,而且不帶條件`)
    assert.equal(source.split('\n').filter((line) => line.trim() === self).length, 1, `ci.yml 只准一處跑「${self}」(放進分格的 job = 那一格掉了就沒人守)`)
    // 2026-12-23:不進瀏覽器的判定表與靜態閘從瀏覽器 job 搬到第 b 格(紅得早、不佔瀏覽器 job 的時間)。
    // 守:每支在第 b 格剛好一行,而且整份 ci.yml 只有這一處 —— 掉了、搬回瀏覽器 job、兩邊都跑,都指名那一支紅。
    for (const command of [
      'node scripts/tests/lib/test-fast-scroll-gate-policy.mjs',
      'npm run test:app-shell-layout-model',
      'node scripts/gates/static/data-table-row-cache-deps-invariant.mjs',
      'node scripts/tests/test-distribute-column-widths.mjs',
      'node scripts/tests/test-data-table-editing-rows.mjs --selftest',
      'node scripts/tests/test-data-table-scroll-outrun.mjs --selftest',
      'node scripts/tests/lib/test-scroll-benchmark-target.mjs --selftest',
      'node scripts/tests/lib/test-cdp-trace-summary.mjs --selftest',
      'npm run test:hover-latency-policy',
      'npm run test:data-table-range-hover',
      'npm run test:data-table-sort-cycle',
      'npm run test:range-preview',
      'npm run test:tree-keyboard-route',
      'npm run test:tree-step-navigation',
      'npm run test:roving-list-keyboard',
      'node --test scripts/tests/test-agent-fab-drag-zones.mjs',
      'node scripts/gates/static/agent-panel-dismissable-layer-invariant.mjs',
      'node scripts/gates/static/agent-panel-dismissable-layer-invariant.mjs --selftest',
      'node scripts/gates/static/agent-panel-fixed-anatomy-invariant.mjs --selftest',
      'node scripts/gates/static/agent-logo-brand-scale-invariant.mjs --selftest',
      'node scripts/tests/test-native-custom-renderer-parity.mjs',
      'node scripts/tests/tools/test-layout-space-story-coherence.mjs',
    ]) {
      assert.equal(verifyStatic.commands.b.filter((line) => line === command).length, 1, `verify-static 第 b 格必須剛好一行「${command}」`)
      assert.equal(source.split('\n').filter((line) => line.trim() === command).length, 1, `ci.yml 只准一處跑「${command}」(不需要瀏覽器,不放瀏覽器 job;兩處都跑 = 一次 CI 跑兩次)`)
    }
  }
  // 2026-12-27(BL-1450):浮層擺放的對照組三格,一次 CI 只在這個 job 跑一趟;分片的那一行帶 --shard(不帶 = 每格都跑全部)。
  {
    const raw = loadYaml(source).jobs['verify-browser-overlay-placement']
    assert.deepEqual(raw.strategy, { 'fail-fast': false, matrix: { shard: Array.from({ length: 3 }, (_, k) => `${k}/3`) } })
    assert.match(raw.steps.map((s) => s.run ?? '').join('\n'), /^\s*node scripts\/gates\/browser\/overlay-placement-invariant\.mjs --selftest --shard="\$SHARD"\s*$/m)
    assert.equal(source.split('\n').filter((line) => !line.trimStart().startsWith('#') && /overlay-placement-invariant\.mjs/.test(line)).length, 1, 'ci.yml 只准 verify-browser-overlay-placement 那一行跑浮層擺放閘')
  }
  // 2026-12-29 八十四格 → 十九格:PR 上每個突變只量自己該紅的列,連鄰居一起量的那一種每週跑一次(escape-focus-neighbours.yml);估法記在 ci.yml 該 job 檔頭。
  {
    const raw = loadYaml(source).jobs['verify-browser-escape-focus-control']
    assert.deepEqual(raw.strategy, { 'fail-fast': false, matrix: { shard: Array.from({ length: 10 }, (_, k) => `${k}/10`) } })
    assert.match(raw.steps.map((s) => s.run ?? '').join('\n'), /^\s*node scripts\/gates\/browser\/escape-and-focus-contract-invariant\.mjs --selftest --shard="\$SHARD"\s*$/m)
    assert.ok(raw.steps.some((s) => s.env?.SHARD === '${{ matrix.shard }}'))
    const weekly = loadYaml(readWorkflow('escape-focus-neighbours.yml'))
    const neighbours = weekly.jobs['escape-focus-neighbours']
    const weeklyRun = neighbours.steps.map((s) => s.run ?? '').join('\n')
    assert.deepEqual(neighbours.strategy, { 'fail-fast': false, 'max-parallel': 6, matrix: { shard: Array.from({ length: 42 }, (_, k) => `${k}/42`) } }, '一次跑完每一片')
    assert.deepEqual(Object.keys(weekly.jobs), [REQUEST_GATE_JOB, 'escape-focus-neighbours'], '自己一支:別的監看紅著、有待辦點名時,不能把這裡的紅一起蓋掉')
    assert.match(weeklyRun, /^\s*node scripts\/gates\/browser\/escape-and-focus-contract-invariant\.mjs --selftest --neighbours --shard="\$SHARD"\s*$/m, 'PR 上不量的那一種(連鄰居)每週要跑')
  }
  // 2026-12-14(0.1.0-beta.164,BL-514 / BL-516;規格核對必修 (1)):verify-fresh-consumer 拆成共用安裝驗證的 matrix。
  // 形狀:mode 恰好是 registry-install-verification.mjs MODE_IDS、round 恰好是 ROUNDS、fail-fast 關、每格上限 ≤ 25;
  // 每格第一步是隔離自檢,主步驟呼叫共用驗證、帶 matrix 的 mode / round,先核 SHA512SUMS;候選由 pack-release-candidate 打包一次上傳。
  // 弄壞必紅(同一支判定,對照組在下面):上限 26、少一個模式、開 fail-fast、主步驟不帶 round。
  {
    const freshConsumerMatrixProblems = (job) => {
      const problems = []
      if (!((job['timeout-minutes'] ?? 0) <= 25)) problems.push(`每格上限 ${job['timeout-minutes']} > 25`)
      if (JSON.stringify(job.strategy) !== JSON.stringify({ 'fail-fast': false, matrix: { mode: [...REGISTRY_INSTALL_MODES], round: [...REGISTRY_INSTALL_ROUNDS] } })) problems.push(`matrix 形狀不對:${JSON.stringify(job.strategy)}`)
      const runs = (job.steps ?? []).map((step) => step.run ?? '')
      const selfCheck = runs.findIndex((run) => /node scripts\/lib\/registry-install-runner\.mjs --isolation-self-check --mode="\$\{\{ matrix\.mode \}\}"/.test(run))
      const main = runs.findIndex((run) => /node scripts\/lib\/registry-install-runner\.mjs --candidate="\$candidates" --mode="\$MODE" --round="\$ROUND"\s*$/m.test(run))
      if (selfCheck < 0) problems.push('沒有隔離自檢那一步')
      if (main < 0) problems.push('主步驟沒有呼叫共用驗證(帶 mode / round)')
      if (selfCheck >= 0 && main >= 0 && selfCheck > main) problems.push('隔離自檢要排在主步驟之前')
      if (main >= 0 && !/sha512sum -c SHA512SUMS/.test(runs[main])) problems.push('主步驟沒有先核 SHA512SUMS')
      if (main >= 0 && !/set -euo pipefail/.test(runs[main])) problems.push('主步驟沒有 set -euo pipefail(共用驗證的結束碼要直接當這一格的結論)')
      const env = (job.steps ?? []).find((step) => /--round="\$ROUND"/.test(step.run ?? ''))?.env ?? {}
      if (env.MODE !== '${{ matrix.mode }}' || env.ROUND !== '${{ matrix.round }}') problems.push(`主步驟的 MODE / ROUND 不是 matrix 的值:${JSON.stringify(env)}`)
      if (job.needs !== 'pack-release-candidate') problems.push(`needs ${JSON.stringify(job.needs)} 不是 pack-release-candidate`)
      return problems
    }
    const raw = loadYaml(source).jobs['verify-fresh-consumer']
    assert.deepEqual(freshConsumerMatrixProblems(raw), [])
    const clone = () => JSON.parse(JSON.stringify(raw))
    const broken = [
      ['每格上限 26', (job) => { job['timeout-minutes'] = 26 }, /每格上限 26 > 25/],
      ['少一個模式', (job) => { job.strategy.matrix.mode.pop() }, /matrix 形狀不對/],
      ['開 fail-fast', (job) => { job.strategy['fail-fast'] = true }, /matrix 形狀不對/],
      ['主步驟不帶 round', (job) => { for (const step of job.steps) if (step.run) step.run = step.run.replace(' --round="$ROUND"', '') }, /主步驟沒有呼叫共用驗證/],
    ]
    for (const [label, mutate, expected] of broken) {
      const job = clone()
      mutate(job)
      assert.match(freshConsumerMatrixProblems(job).join('\n'), expected, `對照組「${label}」應該紅`)
    }
    const pack = loadYaml(source).jobs['pack-release-candidate']
    const packRuns = pack.steps.map((step) => step.run ?? '').join('\n')
    assert.match(packRuns, /verify-fresh-consumer-from-packed-release\.mjs --pack-only="\$RUNNER_TEMP\/release-candidate"/)
    const upload = pack.steps.find((step) => /^actions\/upload-artifact@/.test(step.uses ?? ''))
    assert.equal(upload?.with?.name, 'release-candidate')
    assert.equal(upload?.with?.path, '${{ runner.temp }}/release-candidate')
    assert.equal(upload?.with?.['if-no-files-found'], 'error')
    const download = raw.steps.find((step) => /^actions\/download-artifact@/.test(step.uses ?? ''))
    assert.equal(download?.with?.name, 'release-candidate', '每一格下載的是打包 job 上傳的那一份')
  }
  // 2026-11-27:verify-browser-focus-inputs(自 verify-browser-interaction)沿用原 job 的 25(不是調高):原 job 在 PR #174 8a508469 跑 25.2 分撞上限被取消
  //(瀏覽器閘那一步 main 1055 秒 → 本 PR 1394 秒)。後半七支(焦點指示起,CI 合計 558 秒)搬到新 job。
  // 2026-11-27:verify-browser-datepicker-range-underline(自 verify-browser-horizontal-overflow)沿用原 job 的 25(不是調高):原 job 在 PR #174 0d2de1b5
  // 跑 25.3 分撞上限被取消(DatePicker 區間線閘那一步最近六次 800–972 秒;實測記在 ci.yml 原 job 檔頭),整步搬到新 job。
  // 2026-11-16:verify-browser-datatable-pinned(自 verify-browser-datatable)沿用原 job 的 25(不是調高):A/A 與追蹤加進來之後不拆時估 19.7 分、
  // 最壞 24.2 分,超過計畫的 22 分拆 job 線(2026-11-15 兩份 job log 的時間戳重估)。
  // 2026-12-03:verify-browser-range-latest(BL-214 (C))新 job 直接進慢的那一檔 25:本機造樹 + 14 支約 6 分半、最長一支 356 秒,加 CI 安裝後 15 分餘裕不足。
  // 2026-12-04(BL-114):verify-browser-film(新 job)25:apt 裝 ffmpeg / numpy / Pillow + Chromium,不開瀏覽器的媒體自測 + 3 倍解析度實拍
  // (fixed / control / limits ×2 / 突變)與逐格判定 + 版面體檢只讀的 1 倍實拍 + 剪輯引擎 golden(BL-216);各段估值與首次 CI 讀回後的實測
  // 只寫在 ci.yml 該 job 檔頭(本註解不重述數字)。
  // 2026-12-04:verify-browser-datatable-baseline(新 job)沿用 -pinned 的 25:本機全跑 29–36.5 分(負載高時)→ 六片 matrix,每片本機 4.9–6.1 分 + 準備約 4 分;CI 倍數未量,第一次讀回驗(實測寫在 ci.yml 該 job 檔頭)。
  const SLOW_BROWSER_JOBS = new Set(['verify-browser-film', 'verify-browser-range-latest', 'verify-browser-searchable-fields', 'verify-browser-datatable', 'verify-browser-datatable-pinned', 'verify-browser-datatable-baseline', 'verify-browser-datatable-perception', 'verify-browser-datatable-dpr2', 'verify-browser-sweeps', 'verify-browser-select-all', 'verify-browser-overlay-rows', 'verify-browser-datatable-handles', 'verify-browser-interaction', 'verify-browser-focus-inputs', 'verify-browser-overlay', 'verify-browser-control-groups', 'verify-browser-escape-focus-control', 'verify-browser-field-dialog-steps', 'verify-browser-searchable-menu-focus', 'verify-browser-nested-dismiss', 'verify-browser-nested-dismiss-parts', 'verify-browser-sidebar-keyboard', 'verify-browser-layout', 'verify-browser-horizontal-overflow', 'verify-browser-datepicker-range-underline', 'verify-browser-calendar-month', 'verify-browser-overlay-placement', 'verify-browser-doc-headings', 'verify-browser-layout-edges', 'verify-browser-a11y'])
  for (const upstream of ['verify-static', 'verify-browser-datatable', 'verify-browser-datatable-pinned', 'verify-browser-datatable-baseline', 'verify-browser-datatable-perception', 'verify-browser-datatable-dpr2', 'verify-browser-searchable-fields', 'verify-browser-tree-navigation', 'verify-browser-interaction', 'verify-browser-focus-inputs', 'verify-browser-overlay', 'verify-browser-agent', 'verify-browser-sweeps', 'verify-browser-doc-headings', 'verify-browser-layout-edges', 'verify-browser-select-all', 'verify-browser-field-edges', 'verify-browser-overlay-rows', 'verify-browser-datatable-handles', 'verify-browser-control-groups', 'verify-browser-cursor', 'verify-browser-escape-focus-control', 'verify-browser-field-dialog-steps', 'verify-browser-footer-gutter', 'verify-browser-searchable-menu-focus', 'verify-browser-nested-dismiss', 'verify-browser-nested-dismiss-parts', 'verify-browser-range-latest', 'verify-browser-sidebar-keyboard', 'verify-browser-layout', 'verify-browser-horizontal-overflow', 'verify-browser-datepicker-range-underline', 'verify-browser-calendar-month', 'verify-browser-overlay-placement', 'verify-browser-film', 'verify-browser-a11y', 'hooks-linux', 'hooks-ci-replay', 'governance-control-plane', 'container-closed-git', 'pack-release-candidate', 'verify-fresh-consumer']) {
    assert.ok(workflow.jobs.verify.needs.includes(upstream), `${upstream} 要在 fan-in 的 needs`)
    // 2026-12-03:verify-fresh-consumer(BL-220)是新 job、不是拆出來的 —— 真連 registry 裝全新專案 + setup:all + 一個依賴檢查對照組,
    // 給 25(全 workflow 上限,見下方 <= 25 斷言);它的實測時間記在 ci.yml 該 job 檔頭。
    // 2026-12-14(0.1.0-beta.164,BL-514 / BL-516):改成共用安裝驗證的 matrix(registry 形狀 × 全新 / 升級;0.1.0-beta.166 起兩種環境 = 四格),**每格**上限 25
    //(job 的 timeout-minutes 套在每一格;下方 freshConsumerMatrixProblems 另驗形狀與每格上限,弄壞必紅);
    // 候選改由新 job pack-release-candidate 打包一次、artifact 傳給每一格(15:build:lib + dogfood + 打包)。
    const expectedTimeout = SLOW_BROWSER_JOBS.has(upstream) || upstream === 'verify-fresh-consumer' ? 25 : 15
    assert.equal(workflow.jobs[upstream].timeoutMinutes, expectedTimeout)
    // BL-340:瀏覽器 job 依改動選 —— needs ci-scope、if 逐字是 scopeCondition(自己);其餘(治理類)每次都跑、不接 ci-scope
    // (verify-fresh-consumer 等打包那一個 job:它的每一格都下載同一份候選)
    assert.equal(workflow.jobs[upstream].if, browserScoped.has(upstream) ? scopeCondition(upstream) : null, `${upstream} 的 if`)
    // BL-499:要 Storybook / build:lib 的瀏覽器 job 另外等 build-browser-artifact(下載它建的那一份);不用建置的(BROWSER_JOBS_WITHOUT_BUILD)照舊只等 ci-scope
    // BL-1538:焦點與 Esc 的對照組不下載建置,卻刻意等參考建置 —— 只為排隊順序(三個都提早,模擬比只提早兩個慢),不是吃它的產出。
    // 巢狀關閉與浮層內部零件原本也等;2026-12-31 兩輪實測它們都是最晚做完的,改成範圍算完就排(理由與數字在 ci.yml 那兩個 job 的註解)。
    // 原本 needs 擋的(依改動選 job:ci-scope + if)不變。參考建置沒選到時照樣 success,不會連帶略過;它自己紅的那一輪這一個略過,fan-in 與全套把「點名要跑卻 skipped」判紅,不會假綠。
    const QUEUED_AFTER_REFERENCE = new Set(['verify-browser-escape-focus-control'])
    const expectedNeeds = !browserScoped.has(upstream) ? (upstream === 'verify-fresh-consumer' ? 'pack-release-candidate' : null)
      : QUEUED_AFTER_REFERENCE.has(upstream) ? [SCOPE_JOB, REFERENCE_BUILD_JOB].sort()
      : BROWSER_JOBS_WITHOUT_BUILD.has(upstream) ? SCOPE_JOB : [SCOPE_JOB, BROWSER_BUILD_JOB, ...(REFERENCE_CONSUMERS.includes(upstream) ? [REFERENCE_BUILD_JOB] : [])].sort()
    const actualNeeds = workflow.jobs[upstream].needs
    assert.deepEqual(Array.isArray(actualNeeds) ? [...actualNeeds].sort() : actualNeeds, expectedNeeds, `${upstream} 的 needs`)
  }
  // ── BL-499(0.1.0-beta.164):build:lib + Storybook 建一次、瀏覽器 job 共用 artifact ──
  // 建置 job:沒有 needs / if(每一輪都跑、與 ci-scope 平行;fan-in 與全套都等它,它紅 = 等它的瀏覽器 job 被 skipped = fan-in 與全套兩格都紅),
  // 不是瀏覽器 lane(不裝 Chromium);步驟 = 簽出 / Node / 安裝 / build:lib / build-storybook / 打包 / 上傳,上傳寫法照 pack-release-candidate。
  {
    const build = rawCi.jobs[BROWSER_BUILD_JOB]
    assert.ok(build, `${BROWSER_BUILD_JOB} job 要在`)
    assert.deepEqual([build.needs ?? null, build.if ?? null, build.env ?? null, build['timeout-minutes']], [null, null, null, 15])
    assert.deepEqual(build.steps.map((step) => step.run?.trim() ?? step.uses), [
      'actions/checkout@34e114876b0b11c390a56381ad16ebd13914f8d5', 'actions/setup-node@49933ea5288caeca8642d1e84afbd3f7d6820020',
      'npm run --silent setup:dependencies', 'npm run build:lib', 'npm run build-storybook',
      'node scripts/lib/browser-build-artifact.mjs --pack="$RUNNER_TEMP/browser-build"', 'actions/upload-artifact@ea165f8d65b6e75b540449e92b4886f43607fa02',
    ])
    const upload = build.steps.at(-1).with
    const releaseUpload = rawCi.jobs['pack-release-candidate'].steps.find((step) => String(step.uses).startsWith('actions/upload-artifact@')).with
    assert.deepEqual(upload, { name: 'browser-build', path: '${{ runner.temp }}/browser-build', 'if-no-files-found': 'error', 'include-hidden-files': true, 'retention-days': releaseUpload['retention-days'] })
    assert.ok(workflow.jobs.verify.needs.includes(BROWSER_BUILD_JOB) && rawCi.jobs[FULL_SUITE_JOB].needs.includes(BROWSER_BUILD_JOB), 'fan-in 與全套兩格都要等建置 job')
    // 每個等它的 job:下載同一個名字到同一個位置、緊接著還原,而且都在安裝依賴之後、任何閘步驟之前;不再自己建置
    const consumers = Object.keys(rawCi.jobs).filter((key) => key !== 'verify' && key !== FULL_SUITE_JOB && [rawCi.jobs[key].needs ?? []].flat().includes(BROWSER_BUILD_JOB))
    assert.equal(consumers.length, 29, `等建置 job 的有 ${consumers.length} 個(BL-499 改了 30 個;2026-12-23 收掉 verify-browser-overlay-rows-control)`)
    assert.deepEqual(consumers.filter((key) => !browserScoped.has(key)), [], '等建置 job 的都是依改動選的瀏覽器 job')
    for (const key of consumers) {
      const steps = rawCi.jobs[key].steps
      const names = steps.map((step) => step.name)
      const at = names.indexOf('Download the shared browser build artifact')
      assert.deepEqual(names.slice(0, at + 2), ['Checkout reviewed source', 'Setup Node', 'Install locked dependencies once', 'Download the shared browser build artifact', 'Restore the shared browser build'], key)
      assert.equal(steps[at].uses, 'actions/download-artifact@d3f86a106a0bac45b974a628896c90dbdf5c8093')
      assert.deepEqual(steps[at].with, { name: upload.name, path: upload.path }, key)
      assert.equal(steps[at + 1].run.trim(), BROWSER_BUILD_RESTORE_RUN, key)
      assert.equal(steps[at].if ?? steps[at + 1].if ?? null, null, `${key}:下載與還原每一格都要跑`)
      assert.ok(!steps.some((step) => String(step.run ?? "").split("\n").some((line) => /^npm run (build:lib|build-storybook)$/.test(line.trim()))), `${key} 還自己建置`)
    }
  }
  // ── 2026-12-22 / 12-23:參考(main)Storybook 建一次,像素基準六片與兩個比值 job 下載同一份 ──
  // job 層沒有 if(fan-in 把沒被 ci-scope 點名的 skipped 判紅),改成每一步都看 REFERENCE_WANTED;下載後核對過才放回,用到它的閘在那之後。
  {
    const ref = rawCi.jobs[REFERENCE_BUILD_JOB]
    assert.deepEqual([ref.needs, ref.if ?? null, ref['timeout-minutes'], ref.strategy ?? null], [SCOPE_JOB, null, 15, null])
    // 任一個下載它的 job 被選到就要建:少列一個,那個 job 單獨被選到時下載不到
    assert.deepEqual(ref.env, { REFERENCE_WANTED: `\${{ ${REFERENCE_CONSUMERS.map((id) => `contains(fromJSON(needs.ci-scope.outputs.run), '${id}')`).join(' || ')} }}` })
    assert.ok(ref.steps.every((step) => step.if === "env.REFERENCE_WANTED == 'true'"), '每一步都只在選到要參考建置的 job 時跑')
    assert.equal(ref.steps.filter((step) => String(step.run ?? '').includes('git worktree add tmp/ref-src')).length, 1)
    // 建的 commit 與下面放回時核對的 commit 用同一個算法。建的那一步改問 origin/main 的話,main 在這一輪中途前進,下載的 job 就對不上而紅
    assert.deepEqual(ref.steps.flatMap((step) => String(step.run ?? '').match(/(?<=^REF_SHA=").+(?="$)/gm) ?? []), ['$(git merge-base HEAD origin/main)'], '參考版要建合併基底那一個 commit')
    assert.equal(ref.steps.at(-2).run.trim(), 'node scripts/lib/browser-build-artifact.mjs --pack-reference="$RUNNER_TEMP/reference-storybook"')
    const upload = ref.steps.at(-1).with
    assert.deepEqual([upload.name, upload.path, upload['if-no-files-found']], ['reference-storybook', '${{ runner.temp }}/reference-storybook', 'error'])
    assert.deepEqual(Object.keys(rawCi.jobs).filter((id) => rawCi.jobs[id].steps?.some((step) => step.with?.name === upload.name && /download-artifact/.test(step.uses ?? ''))), REFERENCE_CONSUMERS)
    for (const id of REFERENCE_CONSUMERS) {
      const steps = rawCi.jobs[id].steps
      const at = steps.findIndex((step) => step.name === 'Download the shared reference Storybook artifact')
      assert.deepEqual(steps[at].with, { name: upload.name, path: upload.path }, id)
      assert.equal(steps[at + 1].run.trim(), 'node scripts/lib/browser-build-artifact.mjs --restore-reference="$RUNNER_TEMP/reference-storybook" --expect-commit="$(git merge-base HEAD origin/main)"', `${id}:放回參考版時要核對它就是這一輪要比的 main commit`)
      // 用到 tmp/ref-storybook 的每一步都在放回之後,而且放回那兩步每一格都跑(下載的 job 每一格都比 main)
      const users = steps.map((step, index) => ({ step, index })).filter(({ step }) => String(step.run ?? '').split('\n').some((line) => !/^\s*#/.test(line) && (line.includes('tmp/ref-storybook') || /test-data-table-baseline-invariant/.test(line))))
      assert.ok(users.length && users.every(({ index }) => index > at + 1), `${id}:用到參考的步驟在參考放回之後`)
      assert.deepEqual([steps[at].if ?? null, steps[at + 1].if ?? null], [null, null], id)
      assert.ok(!steps.some((step) => String(step.run ?? '').includes('tmp/ref-src')), `${id} 不再自己建參考`)
    }
    assert.ok(workflow.jobs.verify.needs.includes(REFERENCE_BUILD_JOB) && rawCi.jobs[FULL_SUITE_JOB].needs.includes(REFERENCE_BUILD_JOB), 'fan-in 與全套兩格都等它')
  }
  // 2026-09-20:原本只斷言一段寫死的前綴,而且**只驗 env 變數存在** —— 一個 job 可以同時出現在 needs 與 env,卻沒有被判斷式檢查,
  // 於是它紅了 verify 照樣綠(M37 代理錯誤)。2026-12-09(BL-340)改成 toJSON(needs) 整包交給 --fan-in 逐個判(fanInVerdict;
  // 判定表在 scripts/tests/gates/static/test-ci-steps-for-changes.mjs 第(六)段):env 只有這一個、判定行逐字,漏不掉任何一個上游。
  // needs 必須收齊:除了 fan-in 自己與提示性的 verify-authority-candidate,每一個 job 都要在裡面(新增 job 沒接上 = 紅)。
  const fanInStep = workflow.jobs.verify.steps.find((step) => step.name === 'Every verify job must have succeeded')
  assert.ok(fanInStep, 'fan-in 那一步(名字被 release-orchestrator 的 MAIN_CI_FAN_IN_STEP 釘住)要在')
  assert.deepEqual(fanInStep.env, { CI_NEEDS: '${{ toJSON(needs) }}' })
  assert.equal(rawCi.jobs.verify.steps.find((step) => step.name === fanInStep.name).run.trim(), 'node scripts/gates/static/ci-steps-for-changes.mjs --fan-in')
  assert.deepEqual([...workflow.jobs.verify.needs].sort(), Object.keys(workflow.jobs).filter((id) => id !== 'verify' && id !== FULL_SUITE_JOB && id !== 'verify-authority-candidate').sort(),
    'fan-in 的 needs 必須是 verify、full-suite(它等 verify)與 verify-authority-candidate 以外的全部 job')
  // 接在 ci-scope 上的 = 該接的(瀏覽器 job、自己依改動挑的除外),不多不少;它們都在 fan-in 裡
  assert.deepEqual(selectableJobs(rawCi).sort(), [...browserScoped].sort())
  assert.ok(browserScoped.size >= 30, `可略過的瀏覽器 job 只有 ${browserScoped.size} 個 —— 判式可能沒走到`)
  assert.ok(!browserScoped.has('verify-nightly-harness-for-changes'), '自己依改動挑的 job 每次都跑')
  // The shell hooks only ever ran on macOS, which is how BSD-only `stat -c` / `date -d` fallbacks
  // shipped to Linux cloud sessions. This job is their Linux regression gate inside the fast PR scope.
  // (2026-09-22 稽核:它**已經**在 `verify` 的 fan-in 裡 —— 上方迴圈就在斷言 `needs.hooks-linux.result`;
  // 先前這段寫「stays out of verify」與同檔斷言矛盾。hook 失敗仍以自己的 job 名稱呈現,可讀性不變。)
  assert.equal(workflow.jobs['hooks-linux'].name, 'Governance hooks(Linux portability)')
  assert.equal(workflow.jobs['hooks-linux'].timeoutMinutes, 15)
  // 2026-12-18(BL-639)拆片;0.1.0-beta.170 起 2 格、每格 9 小片同時跑 3 片(格數、小片數、同時幾支在下方那張表;不調高上限、名字不變 —— GitHub 在名字後面自己接「 (0/2)」)。
  // 合起來 = 全套:run-all.sh --shard=i/n 把排序後第 k 支給第 k mod n 片(切法只住 run-all.sh),小片的片號由 ci-parallel-lines.mjs 算。
  {
    const raw = loadYaml(source).jobs['hooks-linux']
    assert.equal(raw.strategy['fail-fast'], false)
    const suite = raw.steps.find((s) => s.name === 'Run the canonical hook test suite')
    assert.deepEqual(suite?.run?.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')), ['npm run hooks:test -- --shard="$SHARD"'], 'hook 測試那一步每格跑自己那幾片')
    assert.equal(suite?.env?.SHARD, '${{ matrix.shard }}')
  }
  // 2026-09-21:governance-control-plane 進 fan-in。這四支治理套件從 2026-09-08 起就被
  // PR 例外名單明列為「目前是紅的」—— 而正因為沒人跑,紅了就沒人修。
  assert.equal(workflow.jobs['governance-control-plane'].name, 'Governance control plane(套件測試 + provider-neutral 殘留)')
  assert.equal(workflow.jobs['governance-control-plane'].timeoutMinutes, 15)
  assert.match(source, /npm run hooks:test/)
  // 2026-09-23:container-closed-git 進 fan-in。Visual Regression 的容器設定(映像、簽出旗標、closed git 在 root 對
  // uid 1001 簽出目錄的行為)在 PR 階段從沒被跑過:#288(缺 git-lfs)/ #289(dubious ownership)都是 user 親手按了
  // 才紅。這個 job 用同一個映像跑同一段開頭命令 + 三面對照組(閘自帶 --require:略過不准算綠);映像 tag 必須與
  // visual-regression.yml 相同,而那個 tag 又被下方的測試釘在 package-lock 的 playwright 版本上(SSOT 是 lock)。
  const containerJob = workflow.jobs['container-closed-git']
  assert.equal(containerJob.timeoutMinutes, 15)
  const visualImage = parseWorkflowSemantics(readWorkflow('visual-regression.yml')).jobs['visual-regression'].container?.image
  assert.ok(typeof visualImage === 'string' && visualImage.length > 0)
  assert.equal(containerJob.container?.image, visualImage, 'PR 階段的容器 job 必須跟 Visual Regression 用同一個映像,否則測的是另一個環境')
  assert.match(source, /node scripts\/gates\/static\/closed-git-foreign-owner-invariant\.mjs --require --workspace="\$GITHUB_WORKSPACE"/)
  assert.match(source, /node scripts\/gates\/static\/visual-baseline-diff-report\.mjs --selftest/)
  // run #297:參考樹場景過濾腳本的對照組也在同一個容器 job 跑(它在 Visual Regression 裡是重拍前的必經一步)
  assert.match(source, /node scripts\/gates\/static\/visual-manifest-intersect\.mjs --selftest/, '過濾腳本的對照組必須在 PR 階段的容器 job 跑')
  // 2026-12-07:Visual Regression 的 visual-audit 輸出改接 ci-tail-keep-annotations.mjs(保住 ::error 指名行),它的對照組也在這裡跑
  assert.match(source, /node scripts\/gates\/static\/ci-tail-keep-annotations\.mjs --selftest/, '保住指名行的 tail 的對照組必須在 PR 階段的容器 job 跑')
  assert.doesNotMatch(source, /^\s*lfs:\s*true\b/m, '容器裡沒有 git-lfs(#288)')
  // 同日第二次:映像沒有 jq,治理的依賴安裝走 closed 工具組缺一就停(PR #152 第一次跑就死在這裡)。
  // 補直譯器那一步兩支 workflow 必須逐字相同、而且都排在安裝依賴之前 —— 否則 PR 閘測的又是另一個環境。
  const interpreterStep = src => src.match(/- name: Provide the closed tool profile interpreters the image lacks\n\s+run: \|\n((?: {10}.*\n)+)/)?.[1]
  const visualSource = readWorkflow('visual-regression.yml')
  const containerSource = source.slice(source.indexOf('\n  container-closed-git:\n'))
  assert.ok(interpreterStep(containerSource) && interpreterStep(visualSource), '兩支容器 job 都要補齊映像缺的 closed 工具組直譯器')
  assert.equal(interpreterStep(containerSource), interpreterStep(visualSource), '補直譯器那一步必須逐字相同')
  for (const [label, src] of [['ci.yml container-closed-git', containerSource], ['visual-regression.yml', visualSource]]) {
    assert.ok(src.indexOf('Provide the closed tool profile interpreters') < src.indexOf('npm run --silent setup:dependencies'), `${label}:補直譯器必須排在安裝依賴之前`)
  }
  // 沒有任何 job 可以超過 25 分鐘(上面兩個 DataTable job 是唯一的例外值)。
  for (const [id, job] of Object.entries(workflow.jobs)) assert.ok((job.timeoutMinutes ?? 0) <= 25, `${id} timeout-minutes ${job.timeoutMinutes} > 25`)
  // Each job that runs code installs once; the fan-in job installs nothing(BL-340 起它簽出 repo 跑 --fan-in,那支只 import node: 內建,下方「沒裝套件的 job」驗).
  // +1(2026-09-16):DataTable pixel job 的**參考建置(main)**在 tmp/ref-src 裡另裝一次,同樣走受管的 setup:dependencies
  //(原本是裸 `npm ci`,被 scripts/gates/static/audit-workflow-security.mjs 判 WF-LIFECYCLE / SIGNATURE / VULNERABILITY,
  // 讓「Verify authority candidate without credentials」每支 PR 都紅)。
  // BL-340 選項 B:full-suite 同樣不裝套件(簽出 repo 跑 --full-suite,只 import node: 內建)
  const installingJobs = Object.entries(workflow.jobs).filter(([id]) => id !== 'verify' && id !== FULL_SUITE_JOB)
  // 2026-09-29:參考建置的重裝改用**候選(HEAD)的**治理程式(`setup-authority-governance.mjs --root=tmp/ref-src`),
  // 不再呼叫參考樹自己的 `setup:dependencies`(main 上那份不認得之後才登記的通報形狀 → 候選一改相依就死在安裝;ad442603 首跑),
  // 所以 `setup:dependencies` 的出現次數回到「每個會跑程式的 job 各一次」。
  assert.equal((source.match(/setup:dependencies/g) ?? []).length, installingJobs.length)
  const commandLines = source.split('\n').filter((line) => !/^\s*#/.test(line)).join('\n')
  assert.equal((commandLines.match(/\bnpm ci\b/g) ?? []).length, 0, 'ci.yml 不得出現裸 npm ci(參考建置也走 setup:dependencies;註解不算)')
  // 2026-09-23:參考建置(main)的 lock 與候選相同時共用候選已驗證的 node_modules,不再第二次安裝 ——
  // 否則「比 main」綁死在「main 裝得起來」,main 上的供應鏈閘一紅,連修它的 PR 都過不了(#153 第一輪)。
  // lock 不同才重裝。2026-12-25:共用改成硬連結 —— symlink 會讓參考樹的 @qijenchen/* 解到候選的 packages/(沒建 dist),
  // 0.1.0-beta.168 合併後 main 那一輪(參考 = 自己)紅在 TS2307;夜間那份參考建置同一套,一起守。
  const referenceBuild = source.slice(source.indexOf('git worktree add tmp/ref-src'), source.indexOf('git worktree remove --force tmp/ref-src'))
  assert.match(referenceBuild, /if cmp -s package-lock\.json tmp\/ref-src\/package-lock\.json; then\n\s+echo[^\n]*\n(?:\s+#[^\n]*\n)*\s+cp -al "\$PWD\/node_modules" tmp\/ref-src\/node_modules\n\s+else\n(?:\s+#[^\n]*\n)*\s+echo[^\n]*\n\s+node "\$GITHUB_WORKSPACE\/scripts\/gates\/static\/setup-authority-governance\.mjs" --dependencies-only --root=tmp\/ref-src --vulnerability-policy=report-render-only-reference\n\s+fi/, '參考建置:lock 相同共用 node_modules,不同才用候選的治理程式對參考樹安裝(弱點只報告、完整性照擋),不得呼叫參考樹自己的 setup:dependencies')
  assert.doesNotMatch(referenceBuild, /cd tmp\/ref-src && npm run --silent setup:dependencies/, '參考樹不得再跑自己那份 bootstrap(main 上的舊形狀會把候選鎖死)')
  // 2026-12-23:參考建置只有 build-reference-artifact 這一份(2026-11-16 到 12-22 有兩到三份,靠「逐字相同」這條守;現在不准再出現第二份)。
  assert.equal(source.split('git worktree add tmp/ref-src').length - 1, 1, '參考建置只在 build-reference-artifact 建一次')
  for (const file of ['ci.yml', 'governance-harnesses.yml']) {
    const shared = readWorkflow(file).split('\n').filter((line) => !/^\s*#/.test(line) && /\bnode_modules"? tmp\/ref-src\/node_modules/.test(line)).map((line) => line.trim())
    assert.deepEqual(shared, ['cp -al "$PWD/node_modules" tmp/ref-src/node_modules'], `${file}:參考樹共用 node_modules 只准硬連結(symlink 會讓 @qijenchen/* 解到候選那棵樹)`)
  }
  // BL-340:fan-in 四步 = 簽出、Node、判定(--fan-in)、綠了才存「驗過的狀態」cache;不裝套件、不跑任何閘
  assert.deepEqual(workflow.jobs.verify.steps.map((step) => step.name), ['Checkout reviewed source', 'Setup Node', 'Every verify job must have succeeded', 'Remember the verified state for the next push of this PR'])
  // 瀏覽器閘的兩個 job 都要自己 build storybook 與裝 chromium(彼此平行,不共用 artifact):
  // build-storybook 出現 3 次(static 的 manifest 驗證 + 兩個瀏覽器 job),playwright install 2 次。
  // 5 → 6(2026-09-11):DataTable pixel job 另外 build 一份**參考建置(main)**,
  // 因為空白那條斷言唯一不受 runner 漂移影響的形式是「同 job 交錯比 main」——
  // 同一份元件邏輯在 CI 上量到空白中位 162 / 325 / 485 / 471 / 687ms(4 倍散佈),絕對門檻只是在量那台機器。
  // 6 → 7 / 4 → 5(2026-09-12):新增 verify-browser-overlay,它同樣自己 build storybook 與裝 chromium。
  // 7 → 8 / 5 → 6(2026-09-15):新增 verify-browser-datatable-perception,同樣自己 build storybook 與裝 chromium。
  // 8 → 9 / 6 → 7(2026-09-17):新增 verify-browser-sweeps(兩支全 story 掃描),同樣自己 build storybook 與裝 chromium。
  // 9 → 10 / 7 → 8(2026-09-17):新增 verify-browser-select-all(多選 footer 標籤 / 狀態),同上。
  // 10 → 11 / 8 → 9(2026-09-20):新增 verify-browser-field-edges。它是從 select-all 拆出來的,
  // 不是新工作量 —— 那五支掃描原本在同一個 job 裡排隊(實測 1076 秒),拆成兩個平行 job 之後
  // 牆鐘減半。代價是多一份 storybook build 與一次 chromium 安裝(算力),換掉的是使用者等待時間。
  // 11 → 12 / 9 → 10(2026-09-20,同日第二次):再把 sweeps 拆成兩個。**誠實記錄**:第一次拆的是
  // 第二長的 select-all(1076→508 秒),關鍵路徑 sweeps 1183 秒原封不動 —— 我當時在 commit 裡
  // 寫「關鍵路徑砍掉三分之一」是錯的。這次才動到第一名,瓶頸讓位給 perception(1055 秒)。
  // 12 → 13 / 10 → 11(2026-09-21):把 perception 的「把手 / 釘選 resize / dpr1 迴圈」拆成
  // verify-browser-datatable-handles。原因是同日把該 job 裡對照組的逾時由寫死 120s 改成由子行程
  // 的 MAX_ATTEMPTS 推導(根因:子行程依設計最多重試 5 次、每次約 38 秒,父行程卻只給 120 秒),
  // 放寬後最壞情況會把原 job 推到 25 分鐘上限。
  // 13 → 14 / 11 → 12(2026-10-07):新增 verify-browser-searchable-fields(從 interaction / datatable-handles 拆出,同樣自己 build storybook 與裝 chromium)。
  // 14 → 15 / 12 → 13(2026-10-07):新增 verify-browser-tree-navigation(TreeView 步驟導覽閘 + 從 interaction 搬來的鍵盤路線閘)。
  // 15 → 21 / 13 → 19(2026-10-14,待辦總帳 G10):六個貼著上限的瀏覽器 job 各拆成兩個平行 job(新 job 各自 build storybook 與裝 chromium,
  // 準備步驟與原 job 逐字相同):control-groups / searchable-menu-focus / field-dialog-steps / cursor / escape-focus-control / footer-gutter。
  // 21 → 22 / 19 → 20(2026-11-03):verify-browser-nested-dismiss 拆自 verify-browser-overlay(準備步驟逐字相同)。
  // 22 → 23 / 20 → 21(2026-11-05):verify-browser-sidebar-keyboard 拆自 verify-browser-field-dialog-steps(準備步驟逐字相同)。
  // 23 → 24 / 21 → 22(2026-11-12):verify-browser-layout 拆自 verify-browser-field-dialog-steps(準備步驟逐字相同)。
  // 24 → 25 / 22 → 23(2026-11-14):verify-browser-horizontal-overflow 拆自 verify-browser-layout(準備步驟逐字相同)。
  // 25 → 26 / 23 → 24(2026-11-14):verify-browser-doc-headings(新 job,準備步驟與 verify-browser-sweeps 逐字相同)。
  // 26 → 28 / 24 → 25(2026-11-16,A25 覆核二 SF-R3):verify-browser-datatable-pinned 拆自 verify-browser-datatable —— 自己的 storybook
  // 與**參考建置(main)**各一份(參考建置那一步與原 job 逐字相同,下方另驗),chromium 一次。
  // 28 → 29 / 25 → 26(2026-11-17,A102):verify-browser-layout-edges(新 job,準備步驟與 verify-browser-doc-headings 逐字相同)。
  // 29 → 27 / 26 不變(2026-11-26,閘普查 A#4 / B-C3):verify-browser-nested-dismiss 與 verify-browser-escape-focus-control 的閘全走
  // scripts/lib/ds-source-harness.mjs(原始碼直接打包進空白頁),兩個 job 拿掉 build:lib / build-storybook(下方 SOURCE_HARNESS_JOBS 另驗)。
  // 27 → 28 / 26 → 27(2026-11-26,地基修正 F4):verify-browser-a11y(新 job,axe 全 story 基線回歸閘;準備步驟與 verify-browser-sweeps 逐字相同)。夜間 a11y-and-size.yml 的 a11y-axe 同時退役,算力是搬家不是新增。
  // 28 → 29 / 27 → 28(2026-11-26):verify-browser-calendar-month 拆自 verify-browser-horizontal-overflow(準備步驟逐字相同)。
  // 29 → 30 / 28 → 29(2026-11-27):verify-browser-overlay-rows-control 拆自 verify-browser-overlay-rows(準備步驟逐字相同)。
  // 30 → 31 / 29 → 30(2026-11-27):verify-browser-focus-inputs 拆自 verify-browser-interaction(準備步驟逐字相同)。
  // 31 → 32 / 30 → 31(2026-11-27):verify-browser-datepicker-range-underline 拆自 verify-browser-horizontal-overflow(準備步驟逐字相同)。
  // 32 不變 / 31 → 32(2026-12-03,BL-214 (C)):verify-browser-range-latest(新 job;原始碼 harness,不建 storybook,只裝 chromium)。
  // 32 不變 / 32 → 33(2026-12-04,BL-114):verify-browser-film(新 job;不建 build:lib / storybook —— 影片技能的實拍頁是自帶的靜態頁,不讀 DS 建置);0.1.0-beta.160 合回點 2 與上一行的 verify-browser-range-latest 疊加,兩包各自寫 31 → 32。
  // 32 → 34 / 33 → 34(2026-12-04,BL-168 第 0 項):verify-browser-datatable-baseline —— 自己的 storybook 與參考建置(main)各一份(準備步驟與 -pinned 逐字相同),chromium 一次。
  // 34 不變 / 34 → 35(2026-12-08,BL-291):verify-nightly-harness-for-changes(新 job;夜間才跑的 harness 測試依改動挑選,不建 storybook,只裝 chromium)。
  // 34 → 5 / 35 不變(2026-12-14,BL-499):30 個瀏覽器 job 不再自己建,改下載 build-browser-artifact 建的那一份(剩:建置 job 一次、verify-static 驗清單那一步、
  // DataTable 三個 job 的參考(main)建置);Chromium 照舊每個瀏覽器 job 自己裝(建置 job 不裝)。
  // 5 → 3(2026-12-23):參考(main)建置收成 build-reference-artifact 一份。
  // 3 不變 / 35 → 34(2026-12-23):verify-browser-overlay-rows-control 收掉(選項列前緣併進 verify-browser-footer-gutter 那支閘)。
  // 3 不變 / 34 → 35(2026-12-27,BL-1450):verify-browser-overlay-placement 拆自 verify-browser-calendar-month(原始碼 harness,不下載建置)。
  assert.equal((source.match(/npm run build-storybook/g) ?? []).length, 3)
  // 35 → 36(2026-12-30):verify-browser-nested-dismiss-parts 拆自 verify-browser-nested-dismiss 的 b 格(原始碼 harness,不下載建置)。
  assert.equal((source.match(/playwright install chromium/g) ?? []).length, 36)
  // 2026-09-25:**必需瀏覽器的 lane**。裝了 Chromium 跑閘的 job 裡起不了瀏覽器 = 這個 job 壞了;
  // 共用政策(scripts/lib/launch-browser.mjs exitOnBrowserLaunchFailure)只有在 GOVERNANCE_BROWSER_REQUIRED=1 時
  // 才 exit 非 0,未宣告就印 SKIPPED-ENV、exit 0 —— 整批閘靜默通過(M37:沒量到被讀成沒發生)。
  // 從「這個 job 會不會裝 Chromium」反推必須宣告(不寫死 job 名單,新拆的瀏覽器 job 漏宣告就紅);
  // 沒裝 Chromium 的 job(verify-static 等)不得宣告 —— 那裡刻意在無瀏覽器環境跑判定表(test:launch-browser 就在那)。
  const jobIds = Object.keys(workflow.jobs)
  const jobBlock = (id) => {
    const start = source.indexOf(`\n  ${id}:\n`)
    assert.ok(start >= 0, `找不到 job ${id} 的原始文字`)
    const rest = source.slice(start + 1)
    const next = rest.slice(1).search(/\n  [a-z0-9-]+:\n/)
    return next < 0 ? rest : rest.slice(0, next + 1)
  }
  const browserJobs = []
  for (const id of jobIds) {
    const commands = jobBlock(id).split('\n').filter((line) => !/^\s*#/.test(line)).join('\n')
    const installsChromium = /playwright install chromium/.test(commands)
    if (installsChromium) browserJobs.push(id)
    assert.equal(workflow.jobs[id].env?.GOVERNANCE_BROWSER_REQUIRED ?? null, installsChromium ? '1' : null,
      installsChromium
        ? `${id} 裝了 Chromium 跑瀏覽器閘,必須在 job 層宣告 GOVERNANCE_BROWSER_REQUIRED: '1'(否則起不了瀏覽器會被印成 SKIPPED-ENV 當通過)`
        : `${id} 沒有裝 Chromium,不得宣告 GOVERNANCE_BROWSER_REQUIRED(那裡的判定表刻意在無瀏覽器環境跑)`)
    // 2026-12-06(BL-276,0.1.0-beta.161):裝 Chromium 的 job 一律緊接著裝固定版本的中文字型 —— CI runner 沒有中文字型時中文每字約 8px,
    // 量字幾何的閘一支一支各自踩雷(第五次)。根治在環境,所以從「這個 job 會不會裝 Chromium」反推(不寫死 job 名單,新拆的瀏覽器 job 漏了就紅):
    // 每一處 Chromium 安裝的下一個指令行就是字型(在任何閘之前),一個 job 恰好一次;沒裝 Chromium 的 job 不准裝(那裡不畫字)。
    const commandLines = commands.split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#'))
    const fontAt = commandLines.flatMap((line, i) => (/^node scripts\/gates\/static\/ci-install-cjk-font\.mjs$/.test(line) ? [i] : []))
    const chromiumAt = commandLines.flatMap((line, i) => (/playwright install chromium/.test(line) ? [i] : []))
    if (installsChromium) {
      assert.deepEqual(fontAt, chromiumAt.map((i) => i + 1), `${id}:每一處 Chromium 安裝的下一個指令行必須是 node scripts/gates/static/ci-install-cjk-font.mjs(固定版本中文字型,BL-276),一個 job 恰好一次`)
      assert.equal(fontAt.length, 1, `${id}:中文字型只裝一次`)
    } else {
      assert.deepEqual(fontAt, [], `${id} 沒有裝 Chromium,不得裝中文字型`)
    }
  }
  assert.equal(source.split('\n').filter((line) => /^\s*node scripts\/gates\/static\/ci-install-cjk-font\.mjs$/.test(line)).length, (source.match(/playwright install chromium/g) ?? []).length, 'ci.yml 裝中文字型的行數 = 裝 Chromium 的行數')
  // 字型腳本本身:寫死的版本、大小、雜湊互相一致,來源網址都指同一個版本的同一個檔;判定是純函式,兩面都驗
  {
    assert.match(CJK_FONT.sha256, /^[0-9a-f]{64}$/)
    assert.ok(Number.isInteger(CJK_FONT.size) && CJK_FONT.size > 0)
    for (const url of CJK_FONT.urls) assert.ok(url.endsWith(`/${CJK_FONT.package}_${CJK_FONT.version}_all.deb`), `字型來源網址必須指寫死的版本:${url}`)
    const bytes = Buffer.from('fonts-wqy-zenhei fixture')
    const pinned = { ...CJK_FONT, size: bytes.length, sha256: '0'.repeat(64) }
    const realSha = createHash('sha256').update(bytes).digest('hex')
    assert.equal(verifyDeb(bytes, { ...pinned, sha256: realSha }).ok, true, '大小與雜湊都對上 → 通過')
    assert.match(verifyDeb(bytes, pinned).problem, /^sha256 /, '雜湊不對 → 紅')
    const flipped = Buffer.from(bytes); flipped[0] ^= 1
    assert.match(verifyDeb(flipped, { ...pinned, sha256: realSha }).problem, /^sha256 /, '同樣大小、一個位元不同 → 紅')
    assert.match(verifyDeb(bytes.subarray(1), { ...pinned, sha256: realSha }).problem, /^大小 /, '少一個位元組 → 紅')
    assert.equal(verifyDeb(null).ok, false)
    assert.equal(fcListHasFamily('WenQuanYi Zen Hei,文泉驛正黑,文泉驿正黑\nWenQuanYi Zen Hei Mono,文泉驛等寬正黑\n'), true)
    assert.equal(fcListHasFamily('WenQuanYi Zen Hei Mono,文泉驛等寬正黑\n'), false, '只有等寬那一族不算')
    assert.equal(fcListHasFamily(''), false, 'fc-list 空 = 看不到')
    assert.equal(cjkFontDecide({ platform: 'darwin', githubActions: false, installedVersion: null }), 'skip')
    assert.equal(cjkFontDecide({ platform: 'darwin', githubActions: true, installedVersion: null }), 'fail', 'GitHub Actions 上不是 Linux = 紅')
    assert.equal(cjkFontDecide({ platform: 'linux', githubActions: true, installedVersion: CJK_FONT.version }), 'verify')
    assert.equal(cjkFontDecide({ platform: 'linux', githubActions: true, installedVersion: '0.9.45-7' }), 'install', '裝的不是寫死的版本 → 照寫死的裝')
    assert.equal(cjkFontDecide({ platform: 'linux', githubActions: true, installedVersion: null }), 'install')
  }
  // 11 → 12(2026-10-07):新增 verify-browser-searchable-fields。
  // 12 → 13(2026-10-07):新增 verify-browser-tree-navigation。
  // 13 → 19(2026-10-14,待辦總帳 G10):六個貼著上限的瀏覽器 job 各拆出一個平行 job。
  // 19 → 20(2026-11-03):verify-browser-nested-dismiss(自 verify-browser-overlay)。
  // 20 → 21(2026-11-05):verify-browser-sidebar-keyboard(自 verify-browser-field-dialog-steps)。
  // 21 → 22(2026-11-12):verify-browser-layout(自 verify-browser-field-dialog-steps)。
  // 22 → 23(2026-11-14):verify-browser-horizontal-overflow(自 verify-browser-layout)。
  // 23 → 24(2026-11-14):verify-browser-doc-headings(新 job)。
  // 24 → 25(2026-11-16):verify-browser-datatable-pinned(自 verify-browser-datatable)。
  // 25 → 26(2026-11-17):verify-browser-layout-edges(新 job)。
  // 26 → 27(2026-11-26):verify-browser-a11y(新 job,axe 全 story 基線回歸閘;夜間 a11y-axe 同時退役)。
  // 27 → 28(2026-11-26):verify-browser-calendar-month(自 verify-browser-horizontal-overflow)。
  // 28 → 29(2026-11-27):verify-browser-overlay-rows-control(自 verify-browser-overlay-rows)。
  // 29 → 30(2026-11-27):verify-browser-focus-inputs(自 verify-browser-interaction)。
  // 30 → 31(2026-11-27):verify-browser-datepicker-range-underline(自 verify-browser-horizontal-overflow)。
  // 31 → 32(2026-12-03):verify-browser-range-latest(新 job,BL-214 (C))。
  // 32 → 33(2026-12-04,BL-114):verify-browser-film(新 job,產品宣傳影片技能實拍;0.1.0-beta.160 合回點 2 與 verify-browser-range-latest 疊加)。
  // 33 → 34(2026-12-04):verify-browser-datatable-baseline(新 job,BL-168 第 0 項)。
  // 34 → 35(2026-12-08,BL-291):verify-nightly-harness-for-changes(新 job;子行程照夜間拿掉這個宣告,見該 job 檔頭)。
  // 35 → 34(2026-12-23):verify-browser-overlay-rows-control 收掉。
  // 34 → 35(2026-12-27,BL-1450):verify-browser-overlay-placement(自 verify-browser-calendar-month)。
  // 35 → 36(2026-12-30):verify-browser-nested-dismiss-parts(自 verify-browser-nested-dismiss 的 b 格)。
  assert.equal(browserJobs.length, 36,'宣告必需瀏覽器的 job 數必須等於裝 Chromium 的 job 數')
  assert.match(jobBlock('verify-static'), /\n\s+npm run test:launch-browser\n/, '「起不了瀏覽器」政策的兩面對照必須在沒有瀏覽器的 verify-static 跑')
  // 2026-10-14(待辦總帳 G10):拆出來的 job 準備步驟(簽出 / Node / 安裝 / build:lib / build-storybook)必須與原 job 逐字相同 ——
  // 量到的時間才能互相比較,拆完也不會有一半在不同的環境跑。比的是 steps 從開頭到 build-storybook 那一步(含)的原始文字。
  // 2026-11-14 起也收「新增的同等級 job」:配對對象是同一種工作量的既有 job(verify-browser-doc-headings ↔ verify-browser-sweeps,都是全 story 掃描),
  // 準備步驟與上限跟它一樣。
  // 2026-12-14(BL-499):準備步驟的終點從 build-storybook 改成「還原共用建置」那一步(簽出 / Node / 安裝 / 下載 / 還原;建置改在 build-browser-artifact 做一次)。
  // 2026-12-15(0.1.0-beta.167 ciaccel):簽出深度依「這個 job 跑的程式讀不讀 git 歷史」逐 job 定(下方「簽出深度」測試判),
  // 拆出來的 job 與原 job 可以不同 —— 比對前拿掉 fetch-depth 那一行與註解行(註解不是環境),其餘照舊逐字比。
  const withoutCheckoutDepth = (text) => text.split('\n').filter((line) => !/^\s*#/.test(line) && !/^\s*fetch-depth:/.test(line)).join('\n')
  const setupSteps = (id) => {
    const block = jobBlock(id)
    const from = block.indexOf('    steps:\n')
    const marker = `        run: ${BROWSER_BUILD_RESTORE_RUN}\n`
    const to = block.indexOf(marker, from)
    assert.ok(from >= 0 && to > from, `${id} 找不到準備步驟`)
    return withoutCheckoutDepth(block.slice(from, to + marker.length))
  }
  for (const [child, parent] of [
    ['verify-browser-control-groups', 'verify-browser-datatable-perception'],
    ['verify-browser-searchable-menu-focus', 'verify-browser-searchable-fields'],
    ['verify-browser-field-dialog-steps', 'verify-browser-interaction'],
    ['verify-browser-focus-inputs', 'verify-browser-interaction'],
    ['verify-browser-cursor', 'verify-browser-agent'],
    ['verify-browser-footer-gutter', 'verify-browser-field-edges'],
    ['verify-browser-sidebar-keyboard', 'verify-browser-field-dialog-steps'],
    ['verify-browser-layout', 'verify-browser-field-dialog-steps'],
    ['verify-browser-horizontal-overflow', 'verify-browser-layout'],
    ['verify-browser-calendar-month', 'verify-browser-horizontal-overflow'],
    ['verify-browser-datepicker-range-underline', 'verify-browser-horizontal-overflow'],
    ['verify-browser-overlay-rows', 'verify-browser-sweeps'],
    ['verify-browser-doc-headings', 'verify-browser-sweeps'],
    ['verify-browser-layout-edges', 'verify-browser-doc-headings'],
    ['verify-browser-a11y', 'verify-browser-sweeps'],
    ['verify-browser-datatable-baseline', 'verify-browser-datatable-pinned'],
  ]) {
    assert.equal(setupSteps(child), setupSteps(parent), `${child} 的準備步驟必須與拆出它的 ${parent} 逐字相同`)
    assert.equal(workflow.jobs[child].timeoutMinutes, workflow.jobs[parent].timeoutMinutes, `${child} 的上限沿用 ${parent}(拆 job 不是調高上限的路)`)
  }
  // 2026-11-26(閘普查 A#4 / B-C3):原始碼 harness 的 job 不建任何東西 —— 閘全走 scripts/lib/ds-source-harness.mjs(esbuild 直接打包
  // packages/design-system/src、tailwind 現場編 CSS),不讀 dist / storybook-static。準備步驟比到安裝為止仍須與拆出它的 job 逐字相同;
  // 以後有人把要讀建置的閘搬進來,launch-browser.mjs 會以缺建置 exit 2(大聲紅,不是靜默放行)。
  const SOURCE_HARNESS_JOBS = [
    ['verify-browser-escape-focus-control', 'verify-browser-select-all'],
    ['verify-browser-nested-dismiss', 'verify-browser-overlay'],
    ['verify-browser-nested-dismiss-parts', 'verify-browser-nested-dismiss'],
    ['verify-browser-overlay-placement', 'verify-browser-calendar-month'],
  ]
  const installSteps = (id) => {
    const block = jobBlock(id)
    const from = block.indexOf('    steps:\n')
    const marker = '        run: npm run --silent setup:dependencies\n'
    const to = block.indexOf(marker, from)
    assert.ok(from >= 0 && to > from, `${id} 找不到安裝步驟`)
    return withoutCheckoutDepth(block.slice(from, to + marker.length))
  }
  for (const [child, parent] of SOURCE_HARNESS_JOBS) {
    const commands = jobBlock(child).split('\n').filter((line) => !/^\s*#/.test(line)).join('\n')
    assert.doesNotMatch(commands, /npm run build:lib|npm run build-storybook/, `${child} 的閘全走原始碼 harness,不得建 build:lib / storybook(建了沒人讀 = 每格白花約 1 分)`)
    assert.equal(installSteps(child), installSteps(parent), `${child} 的準備步驟(到安裝為止)必須與拆出它的 ${parent} 逐字相同`)
    assert.equal(workflow.jobs[child].timeoutMinutes, workflow.jobs[parent].timeoutMinutes, `${child} 的上限沿用 ${parent}(拆 job 不是調高上限的路)`)
  }
  // 2026-12-03(BL-214 (C)):範圍內最新依賴的 job 也是原始碼 harness(不建任何東西),準備步驟到安裝為止與 verify-browser-overlay 逐字相同;
  // 它是新 job(不是拆出來的),上限在慢的那一檔 25(上方 SLOW_BROWSER_JOBS)。閘清單只住 scripts/gates/static/ds-range-latest-root.mjs,這裡只驗呼叫形狀:
  // 一定帶 --run(只造樹不跑閘 = 綠燈零證據)。
  {
    const commands = jobBlock('verify-browser-range-latest').split('\n').filter((line) => !/^\s*#/.test(line)).join('\n')
    assert.doesNotMatch(commands, /npm run build:lib|npm run build-storybook/, 'verify-browser-range-latest 的閘全走原始碼 harness,不得建 build:lib / storybook')
    assert.equal(installSteps('verify-browser-range-latest'), installSteps('verify-browser-overlay'), 'verify-browser-range-latest 的準備步驟(到安裝為止)必須與 verify-browser-overlay 逐字相同')
    assert.match(commands, /^\s*node scripts\/gates\/static\/ds-range-latest-root\.mjs --out="\$RUNNER_TEMP\/range-latest" --run --part="\$PART"(?: --jobs=\d+)?\s*$/m, '範圍內最新依賴的 job 必須造樹並跑 lane(--run),每格帶 --part')
    // 2026-12-22:三格合起來 = 整條 lane(ds-range-latest-root.mjs --selftest 驗三份剛好 = 全部);少一格 = 那一份沒人跑、每格照樣綠
    const rangeLatest = loadYaml(source).jobs['verify-browser-range-latest']
    assert.deepEqual(rangeLatest.strategy, { 'fail-fast': false, matrix: { part: ['normal', 'strict-1', 'strict-2', 'react18', 'react18-locked'] } }) // react18 = 套件支援的舊大版號抽驗(BL-1142);react18-locked = 18 + 鎖檔依賴才紅的 Esc 重判弄壞(BL-1396)
    assert.ok(rangeLatest.steps.some((step) => step.env?.PART === '${{ matrix.part }}'))
    // 2026-12-08(BL-323):上面那一行帶 $RUNNER_TEMP,本機清單工具標「只在 CI」;歸類那一項另在必過的靜態 job 跑一行不帶 CI 變數的 --check,本機清單列得到
    const staticCommands = jobBlock('verify-static').split('\n').filter((line) => !/^\s*#/.test(line)).join('\n')
    assert.match(staticCommands, /^\s*node scripts\/gates\/static\/ds-range-latest-root\.mjs --check\s*$/m, 'verify-static 必須跑 ds-range-latest-root.mjs --check(本機清單才列得到 lane 歸類;BL-323)')
    assert.match(staticCommands, /^\s*node scripts\/gates\/static\/ds-range-latest-root\.mjs --selftest\s*$/m, 'verify-static 必須跑 ds-range-latest-root.mjs --selftest(npm audit signatures 重試分類的兩面;BL-344)')
    // 2026-12-08(BL-290):含相依、壓縮後的大小在 PR 量(排程同一條指令);要在根目錄 build 之後(app 入口 dist/assets 才在)
    assert.match(staticCommands, /^\s*npx --no-install size-limit\s*$/m, 'verify-static 必須跑 size-limit(BL-290:超限在 PR 就紅,不等排程)')
    assert.ok(staticCommands.indexOf('npx --no-install size-limit') > staticCommands.indexOf('npm run --silent build\n'), 'size-limit 要排在根目錄 build 之後(DS bundle / CSS 兩項量 dist/assets)')
  }
  // 2026-12-08(BL-291):夜間才跑的 harness 測試依改動挑選進 PR —— 守「快、確定性」界線:不裝 provider CLI、不跑 setup:playwright(--with-deps),
  // Chromium 用瀏覽器 job 同一步;每格帶 --shard,matrix 剛好 0/n … (n−1)/n(上方迴圈驗)
  {
    const id = 'verify-nightly-harness-for-changes'
    const commands = jobBlock(id).split('\n').filter((line) => !/^\s*#/.test(line)).join('\n')
    assert.doesNotMatch(commands, /setup:provider-cli|setup:playwright|test:governance-harnesses|build-storybook/, `${id} 不得裝 provider CLI / 跑 setup:playwright / harness 執行器 / 建 storybook`)
    assert.ok(loadYaml(source).jobs[id].steps.some((s) => !s.if && (s.run ?? '').trim() === CHROMIUM_INSTALL_RUN), `${id} 的 Chromium 用瀏覽器 job 同一步安裝`)
    assert.match(commands, /^\s*run: node scripts\/gates\/static\/run-nightly-harness-for-changes\.mjs --shard="\$SHARD"\s*$/m, `${id} 每格跑 run-nightly-harness-for-changes.mjs --shard="$SHARD"`)
    assert.ok(Array.isArray(loadYaml(source).jobs[id].strategy?.matrix?.shard), `${id} 要有 shard matrix`)
  }
  // 2026-11-26(閘普查 A#1–#3 / B-C5–C7):帶 --shard 的閘把「只做一次的事」(基準 = 一趟完整判定、靜態覆蓋、整支只在第 0 片跑)交給
  // k = 0 那一格。所以每個 shard matrix 必須剛好是 0/n … (n−1)/n:少了 0/n,那些事整個 CI 都沒人做,而每格照樣綠(M37「沒失敗 ↔ 過了」)。
  for (const id of jobIds) {
    const shards = loadYaml(source).jobs[id]?.strategy?.matrix?.shard
    if (!shards) continue
    const n = shards.length
    assert.deepEqual(shards, Array.from({ length: n }, (_, k) => `${k}/${n}`), `${id} 的 shard matrix 必須剛好是 0/${n} … ${n - 1}/${n}(第 0 片負責基準與只做一次的檢查)`)
  }
  {
    const run = loadYaml(source).jobs['verify-browser-nested-dismiss'].steps.map((s) => s.run ?? '').join('\n')
    // 2026-12-29 拆成兩邊(五支同一格時跑滿 25 分被切掉),2026-12-30 起各自一個 job、片數各自定。少一支 = 那一支在 CI 上沒人跑,兩邊都跑 = 同一片跑兩次
    const gatesOf = (step) => [...(step.run ?? '').matchAll(/^\s*(?:node scripts\/gates\/browser\/([\w-]+)-invariant\.mjs|npm run test:([\w-]+)) .*--shard="\$SHARD"/gm)].map((m) => m[1] ?? m[2])
    for (const [id, gates] of [
      ['verify-browser-nested-dismiss', ['overlay-nested-dismiss', 'overlay-cover-anchor', 'overlay-follow-anchor']],
      ['verify-browser-nested-dismiss-parts', ['data-table-click-outside', 'inner-click-outside-dismiss', 'data-table-panel-reset-clear', 'calendar-outside-dismiss']],
    ]) {
      const steps = loadYaml(source).jobs[id].steps.filter((s) => /--shard=/.test(s.run ?? ''))
      assert.deepEqual(steps.map((s) => [s.if, s.env?.SHARD, gatesOf(s)]), [[undefined, '${{ matrix.shard }}', gates]], `${id}:哪幾支在這裡跑`)
    }
    // 一格再切幾小片(scripts/lib/ci-parallel-lines.mjs):小片數 × 格數 = 真的跑幾片。少了標記 = 一格跑一大片,沒有漏跑、但會撞上限
    for (const [id, cells, slices, limit] of [['verify-browser-nested-dismiss', 5, 6, 6], ['verify-browser-nested-dismiss-parts', 7, 2, 3], ['verify-browser-escape-focus-control', 10, 2, 2], ['hooks-linux', 2, 9, 3]]) {
      const job = loadYaml(source).jobs[id]
      const step = job.steps.find((s) => /--shard="\$SHARD"/.test(s.run ?? ''))
      assert.deepEqual([job.strategy.matrix.shard.length, shardFactor(step.run), parallelLimit(step.run)], [cells, slices, limit], `${id}:格數、一格幾小片、同時幾支`)
    }
    for (const alias of ['test:overlay-cover-anchor', 'test:overlay-follow-anchor']) {
      assert.match(run, new RegExp(`npm run ${alias} -- --shard="\\$SHARD"`), `${alias} 在分片 matrix 裡必須帶 --shard(閘自己只在一格跑;不帶 = 每格都跑同一趟)`)
    }
    // 兩支各自剛好有一格會跑,不跟第 0 格的基準排在一起;格數改了也一樣(片數不夠就往前靠,不會沒人跑)
    const cells = loadYaml(source).jobs['verify-browser-nested-dismiss'].strategy.matrix.shard.length * shardFactor(run)
    assert.deepEqual([anchorShard('cover', cells), anchorShard('follow', cells)], [cells - 1, cells - 2])
    // 閘真的照它判:改成寫死的片號、或每一片都略過,每一格會全綠卻沒有人跑
    assert.match(readFileSync(resolve(ROOT, 'scripts/lib/overlay-anchor-rows.mjs'), 'utf8'), /\n  if \(shard && shard\.k !== anchorShard\(part, shard\.n\)\) \{[^\n]*return \}\n/)
    for (const n of [1, 2, 3]) for (const part of ['cover', 'follow']) assert.ok(anchorShard(part, n) >= 0 && anchorShard(part, n) < n, `${part} 切 ${n} 片時沒有一片會跑`)
  }
  // 2026-11-26(閘普查 A#5–#7 / B-C4、C8、C9):印「現行原始碼(selftest 基準」的閘,--selftest 開頭就是一趟完整判定
  // (同一個 runVariant、同一組瀏覽器設定;基準紅會印判定那一行並 exit 1)。同一次 CI 再跑判定模式 = 同一趟判定跑兩次。
  // 從腳本的標記反推名單(不寫死):ci.yml 的指令行與 package.json 的別名都只准出現 --selftest 那一種形狀。
  {
    // scripts/ 第一層與分類子資料夾的每支程式(scripts/lib/script-placement.mjs);file = repo 相對路徑
    const baselineGates = managedScriptPathsOnDisk(ROOT).filter((f) => f.endsWith('.mjs') && readFileSync(resolve(ROOT, f), 'utf8').includes(SELFTEST_BASELINE_MARK))
    assert.ok(baselineGates.length >= 8, `「selftest 基準 = 一趟完整判定」的閘應至少 8 支,實得 ${baselineGates.length}(標記字樣改了就跟著改這裡)`)
    const pkgScripts = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')).scripts
    const ciCommands = source.split('\n').filter((line) => !/^\s*#/.test(line))
    for (const file of baselineGates) {
      const invoke = new RegExp(`node ${file.replace(/\./g, '\\.')}(?![\\w.-])`)
      for (const line of ciCommands) {
        if (invoke.test(line)) assert.match(line, /--selftest/, `ci.yml 以判定模式跑 ${file}:「${line.trim()}」—— 它的 --selftest 基準就是同一趟判定,同一次 CI 只准跑一次`)
      }
      for (const [name, cmd] of Object.entries(pkgScripts)) {
        for (const part of cmd.split('&&')) {
          if (invoke.test(part)) assert.match(part, /--selftest/, `package.json ${name} 以判定模式跑 ${file}:「${part.trim()}」—— 別名只留 --selftest(基準就是同一趟判定)`)
        }
      }
    }
  }
  for (const command of [
    'npm run build:lib',
    'npx --no-install tsc -b',
    'npm run build-storybook',
    '/usr/bin/git diff --exit-code -- packages/design-system/ds-story-manifest.json',
    'node --test infra/governance/test/ci-workflow-scope.test.mjs',
    "node --test --test-name-pattern='canonical GitHub profile minima' infra/governance/test/model-validation.test.mjs",
    'node --test infra/governance/test/workflow-identity-sync.test.mjs',
    'node --test infra/governance/test/release-workflow.test.mjs',
    'node scripts/gates/static/governance-build-graph.mjs --check',
    'npm run build',
  ]) assert.match(source, new RegExp(command.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
  // 2026-09-29(待辦總帳 OE8):視覺稽核以前整支排除在 PR 閘之外 —— 像素比對是釘死容器的 Ubuntu 渲染、a11y 另有基線閘、全量 131 場景
  // 100 秒。現在只准**一種確定性形狀**進 PR:只掃改到的元件、不做像素比對、不跑 a11y、base 明確傳入(沒有本地 main 的乾淨 checkout
  // 不准靜默算出 0 個元件)。任何其他形狀的 visual-audit 呼叫(--scope=all、帶 diff、沒給 base)仍然禁止。
  const ALLOWED_VISUAL_AUDIT = 'node scripts/gates/browser/visual-audit.mjs --static --scope=changed --no-diff --no-a11y --base="${VISUAL_AUDIT_BASE}"'
  assert.equal(source.split(ALLOWED_VISUAL_AUDIT).length - 1, 1, '視覺稽核只准以「改到的元件 + 無像素比對 + 無 a11y + 明確 base」這一種形狀進 PR 閘,且只出現一次')
  assert.match(source, /VISUAL_AUDIT_BASE: \$\{\{ github\.event\.pull_request\.base\.sha \|\| github\.event\.before \}\}/, 'base 必須是 PR base sha 或 push 的前一個 head,不得留給腳本猜')
  const withoutAllowedVisualAudit = source.split('\n').filter((line) => !(line.includes('visual-audit') && (line.includes(ALLOWED_VISUAL_AUDIT) || line.trimStart().startsWith('#')))).join('\n')
  assert.doesNotMatch(withoutAllowedVisualAudit, /setup:playwright|setup:provider-cli|test:governance-harnesses|test-governance-build-graph|@qijenchen\/governance test|storybook-smoke-test|visual-audit/)
})

/**
 * `--check` 比的是「提交的檔」。同一個 job 裡先跑過會重寫它的產生器再 `--check`,就是拿剛寫好的跟自己比,永遠綠。
 * 回傳先重寫才比的產生器(npm 別名展開後照執行順序看;重寫 = 同一支腳本不帶任何旗標跑)。重生之後要驗的,用 git diff 比。
 */
function checkedAfterRewrite(job, npmScripts) {
  const expand = (line, depth = 0) => line.split(/&&|\|\||;/).flatMap((part) => {
    const alias = /^\s*npm run (?:--silent )?([\w:.-]+)/.exec(part)?.[1]
    return typeof npmScripts[alias] === 'string' && depth < 6 ? expand(npmScripts[alias], depth + 1) : [part]
  })
  const rewritten = new Set()
  const problems = []
  for (const command of job.steps.flatMap((step) => commandLines(step.run)).flatMap((line) => expand(line))) {
    const file = /\bnode (scripts\/\S+\.mjs)/.exec(command)?.[1]
    if (!file) continue
    if (/\s--check\b/.test(command)) { if (rewritten.has(file)) problems.push(file) }
    else if (!/\s--\S/.test(command)) rewritten.add(file)
  }
  return problems
}

test('產生檔先比提交的那一份、才准重寫:llms.txt 的 --check 排在 build-storybook 之前(兩面:排回後面要被抓到)', () => {
  const npmScripts = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')).scripts
  let jobs = 0
  for (const file of readdirSync(resolve(ROOT, '.github/workflows')).filter((name) => name.endsWith('.yml'))) {
    for (const [key, job] of Object.entries(loadYaml(readWorkflow(file)).jobs ?? {})) {
      if (!job.steps) continue
      jobs += 1
      assert.deepEqual(checkedAfterRewrite(job, npmScripts), [], `${file} ${key}:先重寫了產生檔才 --check,提交的檔過期也不會紅 —— 把 --check 移到重寫之前,或改用 git diff 比`)
    }
  }
  assert.ok(jobs > 40, `只讀到 ${jobs} 個 job(讀法壞了)`)
  const lines = commandLines(loadYaml(readWorkflow('ci.yml')).jobs['verify-static'].steps.find((step) => step.name === 'Verify the shipped Storybook manifest').run)
  assert.ok(lines.includes('npm run check:llms-txt') && lines.includes('npm run build-storybook'), 'verify-static 要同時有 check:llms-txt 與 build-storybook(沒有就沒在守)')
  const moved = [...lines.filter((line) => line !== 'npm run check:llms-txt'), 'npm run check:llms-txt'].join('\n')
  assert.deepEqual(checkedAfterRewrite({ steps: [{ run: moved }] }, npmScripts), ['scripts/gates/static/gen-llms-txt.mjs'], '對照組:排回建置之後 → 指名那一支')
})

for (const name of [
  'a11y-and-size.yml',
  'visual-regression.yml',
  'packaging-canary.yml',
]) {
  test(`${name} is scheduled/manual, outside the PR gate, and reports failures truthfully`, () => {
    const source = readWorkflow(name)
    const workflow = parseWorkflowSemantics(source)
    // 2026-09-23:visual-regression 多聽一個 repository_dispatch —— 治理 token 沒有 Actions 寫入權限(按鈕 403)
    // 但能發 repository_dispatch(204);只監聽按鈕 = 把重拍綁在「user 親手登入按下去」這個代理上。事件型別封閉為一個。
    // 2026-10-14(R3):visual-regression 再多一個 push —— 只在非 main 分支、只在重拍請求檔變動時(下方專門那條測試逐項斷言);
    // 它仍然不是 PR 閘:沒有 pull_request、job 名不像必過檢查、不進 ci.yml 的 fan-in。
    // 2026-12-19(0.1.0-beta.168 sched 包):SCHEDULED_RUN_WORKFLOWS 裡的(a11y-and-size / packaging-canary)也多 push(只看自己的請求檔)與
    // repository_dispatch —— 形狀、閘與名單雙向在下面「排程監看在分支上合併前就跑」那條測試逐項斷言;同樣不是 PR 閘
    const expectedTriggers = name === 'visual-regression.yml' || SCHEDULED_RUN_WORKFLOWS.includes(name) ? ['push', 'repository_dispatch', 'schedule', 'workflow_dispatch'] : ['schedule', 'workflow_dispatch']
    assert.deepEqual(Object.keys(workflow.on).sort(), expectedTriggers)
    if (name === 'visual-regression.yml') {
      assert.match(source, /repository_dispatch:\n\s+types: \[visual-regression-run\]/)
      // 2026-12-08(BL-309):多聽核准清單 —— 推它上來就是要 CI 用這一輪重拍的審核包驗;重不重拍仍由 rebake-gate 看請求檔的 branch
      assert.deepEqual(workflow.on.push, { 'branches-ignore': ['main'], paths: [REBAKE_REQUEST_PATH, APPROVALS_PATH] }, 'push 只准「非 main 分支 + 只看重拍請求檔與核准清單」這一種形狀')
    }
    assert.ok(Object.values(workflow.jobs).every(job => job.continueOnError !== true))
    assert.doesNotMatch(source, /^\s{2}pull_request(?:_target)?:/m)
    if (name !== 'visual-regression.yml' && !SCHEDULED_RUN_WORKFLOWS.includes(name)) assert.doesNotMatch(source, /^\s{2}push:/m)
    assert.doesNotMatch(source, /name:\s*(?:Verify\(|a11y\(|Bundle size budget|Visual Regression Diff|Composition Fidelity Diff|Packaging integrity\()/)
  })
}

test('visual-regression 的渲染器釘死在與 lock 相同版本的 Playwright 容器,而且重拍 baseline 不會直接寫進 repo', () => {
  // 2026-09-22:baseline 是 7/28 在 runner 映像 20260720.247.2 拍的;8/12 起 runner 映像每週更新
  //(20260810.271.1 → 20260907.300.1),字型／反鋸齒跟著變,25 張「超標」全是字緣差異、零區塊變動,
  // 週跑連紅六週沒人看見。渲染器一浮動,「截圖等於 baseline」就不再代表「產品沒變」。
  // 容器 tag 的版本必須等於 package-lock 鎖定的 playwright 版本 —— lock 是 SSOT,yml 不是第二份。
  const source = readWorkflow('visual-regression.yml')
  const lock = JSON.parse(readFileSync(resolve(ROOT, 'package-lock.json'), 'utf8'))
  const locked = lock.packages['node_modules/playwright']?.version
  assert.match(locked || '', /^\d+\.\d+\.\d+$/, 'package-lock 必須鎖定 playwright 的精確版本')
  const tag = source.match(/container:\s*\n\s*image:\s*mcr\.microsoft\.com\/playwright:v(\d+\.\d+\.\d+)-noble/)
  assert.ok(tag, 'visual-regression job 必須跑在 mcr.microsoft.com/playwright 官方容器裡(渲染器釘死)')
  assert.equal(tag[1], locked, `容器映像 v${tag[1]} 必須等於 lock 的 playwright ${locked} —— 兩者分開時瀏覽器與字型都會跟著分開`)
  // 重拍 baseline 只能是手動輸入,且產物走 artifact,不得直接寫 repo(接受新圖 = 產品語意決策,要走 PR + 拍板)
  assert.match(source, /update_baseline:\s*\n\s*description:/, '必須提供 update_baseline 手動輸入')
  // 三種觸發(按鈕 / repository_dispatch / 排程)的輸入收斂到 job env 的兩個變數,步驟只讀 env(SSOT);
  // 參考 commit 的預設值只能寫一次(env 的 fallback),手動輸入的 default 留空。
  assert.match(source, /UPDATE_BASELINE: \$\{\{ \(inputs\.update_baseline == true \|\| github\.event\.client_payload\.update_baseline == true/, 'UPDATE_BASELINE 必須同時接按鈕與 repository_dispatch')
  // 2026-09-29:預設參考 commit 不再寫死(每發一版就過期一次,09-27 兩次實跑都倒在它不產 build-info.json);
  // 留空由 job 內解析成「最近一次真的已發布」的 release —— tag 存在 ≠ 已發布(實查 141 個 tag 只有 128 個有 release)。
  assert.match(source, /REFERENCE_REF: \$\{\{ inputs\.reference_ref \|\| github\.event\.client_payload\.reference_ref \|\| '' \}\}/, 'REFERENCE_REF 不再寫死預設 commit:留空由 job 內解析成最近一次已發布的 release')
  assert.match(source, /name: Resolve reference ref[\s\S]{0,3000}git tag --merged origin\/main --sort=-v:refname 'v\*'[\s\S]{0,1500}releases\/tags\/[\s\S]{0,1500}echo "REFERENCE_REF=\$resolved" >> "\$GITHUB_ENV"/, '留空時必須在 job 內掃 origin/main 的 v* tag、以 Releases API 確認真的已發布、解析成完整 SHA 寫進 GITHUB_ENV(tag 存在 ≠ 已發布)')
  assert.doesNotMatch(source, /'[0-9a-f]{40}'/, '不得再寫死任何 commit 當預設參考(每發一版就過期一次)')
  assert.doesNotMatch(source.slice(source.indexOf('\njobs:\n')).replace(/inputs\.(update_baseline|reference_ref|target_ref)/g, ''), /\$\{\{[^}]*inputs\./, 'jobs 區的步驟不得直接讀 inputs,一律經 env')
  // 2026-09-23:repository_dispatch 永遠用預設分支的 workflow 檔,checkout 不指定 ref 就只拍 main ——「修了元件、baseline 要
  // 跟著換」的 PR 分支永遠拍不到。要拍哪棵樹是輸入(target_ref),不是「觸發當下 main 是哪一版」這個代理(M37)。
  assert.match(source, /target_ref:\s*\n\s*description:/, '必須提供 target_ref 輸入(要拍的分支或 commit)')
  assert.match(source, /TARGET_REF: \$\{\{ inputs\.target_ref \|\| github\.event\.client_payload\.target_ref \|\| github\.sha \}\}/, 'TARGET_REF 必須同時接按鈕與 repository_dispatch,fallback = 觸發當下的 commit')
  assert.match(source, /if: \$\{\{ env\.UPDATE_BASELINE == 'true' \}\}[\s\S]{0,200}--update-baseline/, '重拍步驟必須由 UPDATE_BASELINE 閘住')
  assert.match(source, /if: \$\{\{ env\.UPDATE_BASELINE != 'true' \}\}[\s\S]{0,200}visual-audit -- --scope=all/, '一般比對步驟必須在不重拍時跑')
  assert.match(source, /name: visual-baselines-recaptured/, '重拍結果必須以 artifact 上傳')
  // 「新拍的圖」不等於「對的圖」:重拍 job 必須自證三件事(2026-09-22)
  assert.match(source, /reference_ref:\s*\n\s*description:/, '必須提供 reference_ref 輸入(同渲染器歸因的參考 commit)')
  assert.match(source, /ref: \$\{\{ env\.REFERENCE_REF \}\}\s*\n\s*path: reference/, '參考 commit 必須簽出到子目錄,在同一個容器重拍')
  assert.match(source, /working-directory: reference[\s\S]{0,2600}--update-baseline/, '參考 commit 必須真的重拍')
  // 2026-09-23 run #291:參考樹(8/5)用它自己的治理程式裝依賴,撞到之後才登記的弱點而 fail closed —— 歷史樹永遠
  // 無法滿足今天的弱點資料庫。參考樹必須用 HEAD 的治理程式安裝(--root=.),弱點稽核走 report-render-only-reference
  //(只報告不擋;完整性照舊擋),而且不得再呼叫參考樹自己的 setup:dependencies。
  const referenceRecapture = source.slice(source.indexOf('name: Recapture the reference commit'), source.indexOf('name: Recapture curated baselines'))
  assert.match(referenceRecapture, /node "\$GITHUB_WORKSPACE\/scripts\/gates\/static\/setup-authority-governance\.mjs" --dependencies-only --root=\. --vulnerability-policy=report-render-only-reference/, '參考樹必須用 HEAD 的治理程式、以 render-only 政策安裝')
  assert.doesNotMatch(referenceRecapture, /npm run --silent setup:dependencies/, '參考樹不得再用它自己(歷史版)的 bootstrap')
  // run #292:PLAYWRIGHT_BROWSERS_PATH=0 下瀏覽器裝在各自的 node_modules,參考樹要自己裝 Chromium,而且要在重拍之前
  const refInstall = referenceRecapture.indexOf('npx --no-install playwright install chromium --with-deps')
  const refRecapture = referenceRecapture.indexOf('--update-baseline')
  assert.ok(refInstall > 0 && refInstall < refRecapture, '參考樹必須在重拍前自己裝 Chromium(各自的 node_modules)')
  // run #293:儀器用今天的、內容用參考樹的 —— 重拍前把今天的截圖腳本 / 場景清單 / scripts/lib 蓋進參考樹,而且在建置之後
  const refBuild = referenceRecapture.indexOf('npm run build-storybook')
  // run #297:參考樹只拍它自己有的場景 —— 清單蓋進去之後、重拍之前,用參考樹的 index.json 過濾(HEAD 新增的 story 在
  // 參考樹是 404 → render error → 整條重拍紅);新增場景由歸因報告標 new-scenario。
  const intersect = 'node "$GITHUB_WORKSPACE/scripts/gates/static/visual-manifest-intersect.mjs" --index storybook-static/index.json --manifest scripts/data/visual-assertions.json --out scripts/data/visual-assertions.json'
  const intersectAt = referenceRecapture.indexOf(intersect)
  const manifestOverlayAt = referenceRecapture.indexOf('cp "$GITHUB_WORKSPACE/scripts/data/visual-assertions.json" scripts/data/visual-assertions.json')
  assert.ok(intersectAt > manifestOverlayAt && manifestOverlayAt > 0 && intersectAt < refRecapture, '參考樹重拍前必須用它自己的 index.json 過濾今天的場景清單(在蓋入清單之後、重拍之前)')
  for (const overlay of ['cp "$GITHUB_WORKSPACE/scripts/gates/browser/visual-audit.mjs" scripts/gates/browser/visual-audit.mjs', 'cp "$GITHUB_WORKSPACE/scripts/data/visual-assertions.json" scripts/data/visual-assertions.json', 'cp -R "$GITHUB_WORKSPACE/scripts/lib/." scripts/lib/']) {
    const at = referenceRecapture.indexOf(overlay)
    assert.ok(at > refBuild && at < refRecapture, `參考樹重拍前必須蓋上今天的儀器:${overlay}`)
  }
  const recaptureIdx = source.indexOf('name: Recapture curated baselines(update_baseline)')
  const stabilityIdx = source.indexOf('name: Instrument stability')
  const attributeIdx = source.indexOf('name: Attribute recaptured baselines')
  assert.ok(recaptureIdx > 0 && stabilityIdx > recaptureIdx && attributeIdx > stabilityIdx, '順序必須是 重拍 → 穩定性再比 → 歸因')
  const stability = source.slice(stabilityIdx, attributeIdx)
  assert.match(stability, /visual-audit -- --scope=all --judge=stability 2>&1/, '穩定性步驟必須用**不帶** --update-baseline 的比對')
  assert.doesNotMatch(stability, /--update-baseline/, '穩定性步驟不得再寫 baseline')
  assert.doesNotMatch(stability, /continue-on-error|\|\| true/, '穩定性步驟失敗必須讓 job 紅(不穩的儀器不得產生 baseline)')
  // 2026-12-07(0.1.0-beta.161):第 17 步紅兩次、check-run 註解只有「exit code 1」—— 指名行(::error)被 `| tail -12` 截掉。
  // 四處 visual-audit 一律接 ci-tail-keep-annotations.mjs(結束碼仍由 pipefail 帶出上游的),不得退回裸 tail。
  assert.match(stability, /visual-audit -- --scope=all --judge=stability 2>&1 \| node scripts\/gates\/static\/ci-tail-keep-annotations\.mjs \d+/, '穩定性步驟的輸出要接保住指名行的 tail')
  assert.doesNotMatch(source, /visual-audit[^\n]*\|\s*tail\b/, 'visual-audit 的輸出不得再接裸 tail(會吃掉 ::error 指名行)')
  assert.equal((source.match(/visual-audit[^\n]*2>&1 \| node [^\n]*ci-tail-keep-annotations\.mjs"? \d+/g) ?? []).length, 4, '週跑、參考樹重拍、重拍、穩定性四處都接 ci-tail-keep-annotations.mjs')
  const attribute = source.slice(attributeIdx, source.indexOf('name: Upload recaptured baselines'))
  assert.match(attribute, /visual-baseline-diff-report\.mjs --selftest/, '歸因腳本要先跑自己的對照組')
  assert.match(attribute, /--old-dir "\$RUNNER_TEMP\/reference-baseline"/, '歸因必須比對「參考 commit 在同一個容器重拍」的圖')
  // BL-1033:「只有說明字變」要兩份建置各量一次的範例框;少接任何一份,歸因每一張都寫「證不出來」,說明字的圖又回去問 user
  assert.ok(referenceRecapture.indexOf('cp .git/governance-runtime/evidence/visual/visual-audit/example-blocks.json "$RUNNER_TEMP/reference-example-blocks.json"') > refRecapture, '參考樹重拍後要留下它量的範例框')
  assert.match(attribute, /--old-blocks "\$RUNNER_TEMP\/reference-example-blocks\.json" \\\n\s+--new-blocks \.git\/governance-runtime\/evidence\/visual\/visual-audit\/example-blocks\.json/, '歸因要帶兩份範例框')
  // BL-1199:說明字把範例推到別的小數位置時,直接比證不出來;兩棵樹各重拍一次、兩份都帶回歸因,少一份就又回去問 user
  const reshoot = source.slice(source.indexOf("name: Reshoot shifted examples at both versions' positions"), attributeIdx)
  assert.ok(source.indexOf("name: Reshoot shifted examples at both versions' positions") > stabilityIdx, '對齊重拍在穩定性之後、歸因之前')
  assert.match(reshoot, /--write-align-plan "\$RUNNER_TEMP\/align-plan\.json"/, '先列出哪幾塊要對齊重拍')
  assert.match(reshoot, /\(cd reference && node scripts\/gates\/browser\/visual-audit\.mjs --static --align-plan="\$RUNNER_TEMP\/align-plan\.json" --align-side=old && cp [^\n]*example-aligned\.json "\$RUNNER_TEMP\/reference-example-aligned\.json"\)/, '參考樹重拍 old 那一邊並留下結果')
  assert.match(reshoot, /\n\s+node scripts\/gates\/browser\/visual-audit\.mjs --static --align-plan="\$RUNNER_TEMP\/align-plan\.json" --align-side=new/, '這一版重拍 new 那一邊')
  // 對齊重拍沒拍成不能擋掉歸因與審核包(user 連要看哪幾張都看不到),也不能帶半套去證「沒變」。真的跑那一段 shell:拍成 → shot=true;任一個指令失敗 → 結束碼 0、沒有 shot
  const reshootRun = Object.values(loadYaml(source).jobs).flatMap((job) => job.steps ?? []).find((step) => step.id === 'reshoot').run
  const runReshoot = (failing) => {
    const dir = mkdtempSync(join(tmpdir(), 'reshoot-'))
    try {
      mkdirSync(join(dir, 'reference/.git/governance-runtime/evidence/visual/visual-audit'), { recursive: true })
      mkdirSync(join(dir, 'bin'))
      writeFileSync(join(dir, 'reference/.git/governance-runtime/evidence/visual/visual-audit/example-aligned.json'), '{}')
      writeFileSync(join(dir, 'bin/node'), `#!/bin/sh\necho "$*" >> "${dir}/calls"\ncase "$*" in *"${failing}"*) exit 1;; esac\n`, { mode: 0o755 })
      writeFileSync(join(dir, 'out'), '')
      writeFileSync(join(dir, 'run.sh'), reshootRun)
      const { status } = spawnSync('bash', ['-eo', 'pipefail', '--', join(dir, 'run.sh')], { cwd: dir, encoding: 'utf8', env: { PATH: `${join(dir, 'bin')}:${process.env.PATH}`, RUNNER_TEMP: dir, GITHUB_OUTPUT: join(dir, 'out') } })
      return [status, readFileSync(join(dir, 'out'), 'utf8').trim(), readFileSync(join(dir, 'calls'), 'utf8').trim().split('\n').length]
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }
  assert.deepEqual([runReshoot('沒有這個參數'), runReshoot('--write-align-plan'), runReshoot('--align-side=old'), runReshoot('--align-side=new')], [[0, 'shot=true', 3], [0, '', 1], [0, '', 2], [0, '', 3]])
  assert.match(attribute, /RESHOT: \$\{\{ steps\.reshoot\.outputs\.shot \}\}/)
  assert.match(attribute, /aligned=\(\)\n\s*if \[ "\$RESHOT" = true \]; then\n\s*aligned=\(--old-aligned "\$RUNNER_TEMP\/reference-example-aligned\.json" --new-aligned \.git\/governance-runtime\/evidence\/visual\/visual-audit\/example-aligned\.json\)\n\s*fi/, '兩份對齊重拍都拍成了才帶')
  assert.match(attribute, /\$\{aligned\[@\]\+"\$\{aligned\[@\]\}"\} \\\n/, '歸因要帶上那兩份')
  assert.match(attribute, /--since-ref "\$REFERENCE_REF"/, '歸因區間必須是 REFERENCE_REF..HEAD(引號包住的 shell 變數,不直接內插)')
  // 2026-10-14(R3):artifact 的根目錄 = 審核包(新圖全部 + 相對已提交基準的 before / after / diff + 歸因報告原樣),
  // 審核包由歸因的輸出建出 —— 沒有歸因就沒有審核包(版面與判定見 scripts/gates/static/visual-baseline-review-package.mjs)。
  assert.match(source, /--attribution \.git\/governance-runtime\/evidence\/visual\/baseline-diff \\\n\s+--out \.git\/governance-runtime\/evidence\/visual\/baseline-review/, '審核包必須由歸因輸出建出')
  assert.match(source, /name: visual-baselines-recaptured\s*\n\s*path: \.git\/governance-runtime\/evidence\/visual\/baseline-review\/\s*\n\s*if-no-files-found: error/, 'artifact 必須就是審核包目錄(缺包 = 紅)')
  // 2026-12-08(BL-309,user 授權寫回範圍 A):commit / push 只准出現在最後的 write-back-approved job(它的權限與步驟在
  //「PR 分支重拍路徑」那條逐條斷言);重拍 job 與閘照舊不得自己 commit / push baseline。
  const writeBackAt = source.indexOf('\n  write-back-approved:\n')
  assert.ok(writeBackAt > 0 && !/\n  [a-z0-9-]+:\n/.test(source.slice(writeBackAt + 1)), 'write-back-approved 必須是最後一個 job(下面才好切出「它以外」)')
  assert.doesNotMatch(source.slice(0, writeBackAt), /git (commit|push)/, '這個 job 不得自己 commit / push baseline')
  assert.match(source, /permissions:\s*\n\s*contents: read/, '維持 contents: read')
  // 2026-09-22 run #288:容器裡沒有 git-lfs,checkout 的 LFS 旗標讓 job 在 36 秒內死在簽出階段。LFS 從沒啟用 ——
  // 為不存在的未來預留的旗標,環境一換就是硬失敗。真要用 LFS 時,同一個 PR 必須同時裝 git-lfs 並改這條斷言。
  assert.doesNotMatch(source, /^\s*lfs:\s*true\b/m, '容器內的 checkout 不得要求 git-lfs(映像沒有它;LFS 也沒在用)')
  // 2026-09-23 run #294:歸因報告跑 `git log <reference>..HEAD`,HEAD 的簽出必須帶完整歷史(重拍 job 第一個 checkout 的 fetch-depth: 0)
  // 2026-10-14:檔案裡第一個 checkout 現在是 rebake-gate 的稀疏簽出(只要兩個檔),所以從重拍 job 起算
  const recaptureJob = source.slice(source.indexOf('\n  visual-regression:\n'))
  const firstCheckout = recaptureJob.slice(recaptureJob.indexOf('- uses: actions/checkout@'), recaptureJob.indexOf('- uses: actions/setup-node@'))
  assert.match(firstCheckout, /fetch-depth: 0/, 'HEAD 的簽出必須 fetch-depth: 0,否則 reference..HEAD 的歸因區間拿不到歷史')
  assert.match(firstCheckout, /ref: \$\{\{ env\.TARGET_REF \}\}/, 'HEAD 的簽出必須拍 TARGET_REF 那棵樹(否則 PR 分支永遠拍不到)')
  assert.equal((source.match(/\bTARGET_REF\b/g) ?? []).length, 3, 'TARGET_REF 只有三處:env 宣告、註解裡的說明、第一個 checkout 的 ref(不得散到別的步驟)')
})

// 2026-10-14(待辦總帳 SM7):Visual Regression 的「Resolve reference ref」09-30 進 main 後兩次週跑(09-30 job 109831972793、
// 10-07 job 112744821910)都死在 `fatal: detected dubious ownership` —— 容器裡 root 讀 uid 1001 的簽出目錄,裸 git 拒讀;
// `for tag in $(git tag …)` 的命令替換失敗不觸發 bash -e,迴圈 0 圈 → 被印成「找不到任何有已發布 release 的 v* tag」。
// 這一條測兩件事:(1) PR 階段的容器 job 逐字跑同一步(上面那條只照搬了開頭幾步,所以 PR 抓不到);(2) 這一步本身的行為 ——
// 用 git 自己的測試開關 GIT_TEST_ASSUME_DIFFERENT_OWNER 造出「執行者 ≠ 擁有者」(不需要 root),四面:
//   A 對照組:裸 git 在這個條件下必拒(條件真的重現);B 簽出目錄 = 指名的 safe.directory → 解析出最新 release tag 的 40 碼;
//   C 簽出目錄不在信任範圍 → 儀器失效、印出 git 原話(dubious ownership),不得印成「沒有 tag / 沒有 release」;
//   D 明確輸入 reference_ref 時 git 讀不到 → 同樣是儀器失效 + git 原話,不得印成「解析不到 commit」;E 0 個 v* tag → 儀器失效。
// Releases API 以假的 curl 回 200 / draft:false 代替(這條測的是 git 那一半;API 那一半的 404 / 非 200 分支照原文不動)。
test('Visual Regression「Resolve reference ref」:git 讀不到簽出目錄 = 儀器失效並印 git 原話;PR 容器 job 逐字跑同一步', () => {
  const STEP = /- name: Resolve reference ref\(留空 = origin\/main 上最近一次已發布的 release tag\)\n\s+env:\n\s+GITHUB_TOKEN: \$\{\{ github\.token \}\}\n\s+run: \|\n((?: {10}.*\n)+)/
  const visualSource = readWorkflow('visual-regression.yml')
  const ciSource = readWorkflow('ci.yml')
  const containerSource = ciSource.slice(ciSource.indexOf('\n  container-closed-git:\n'))
  const visualStep = visualSource.match(STEP)?.[1]
  const containerStep = containerSource.match(STEP)?.[1]
  assert.ok(visualStep, 'visual-regression.yml 找不到「Resolve reference ref」步驟')
  assert.ok(containerStep, 'ci.yml container-closed-git 必須逐字跑 Visual Regression 的「Resolve reference ref」(PR 階段才抓得到容器裡的 git 問題)')
  assert.equal(containerStep, visualStep, '兩邊的「Resolve reference ref」run 內容必須逐字相同')
  assert.ok(containerSource.indexOf('Resolve reference ref') < containerSource.indexOf('npm run --silent setup:dependencies'), '容器 job 的順序要跟 Visual Regression 一樣:解析參考 commit 在安裝依賴之前')
  const containerCheckout = containerSource.slice(containerSource.indexOf('- name: Checkout reviewed source'), containerSource.indexOf('- name: Setup Node'))
  assert.match(containerCheckout, /fetch-depth: 0/, '容器 job 的簽出必須帶完整歷史與 tag(同 Visual Regression),否則預設路徑讀不到 origin/main 與 v* tag')
  const body = visualStep.split('\n').map((line) => line.slice(10)).join('\n')
  assert.doesNotMatch(body, /for tag in \$\(/, 'tag 清單不得寫在 for 的命令替換裡(失敗會被吞成 0 圈)')
  // 只看命令位置(引號裡的訊息文字不算):剝掉雙引號字串後,行首或 ; | & ( $ 之後出現的 `git ` 才是一次呼叫
  const bareGit = body.split('\n')
    .filter((line) => !/^ws_git\(\) \{ git -c safe\.directory="\$GITHUB_WORKSPACE" "\$@"; \}$/.test(line))
    .filter((line) => /(^|[\s;|&($])git\s/.test(line.replace(/"(?:[^"\\]|\\.)*"/g, '""')))
  assert.deepEqual(bareGit, [], '這一步的每一次 git 呼叫都必須經 ws_git(只信任簽出目錄本身)')
  // Releases API 的每一次 curl 都要帶重試與逾時:container-closed-git 在必過 Verify 裡,一次暫時性 5xx / 斷線就判儀器失效
  // 會擋住合併,而 PAT 沒有 actions:write、不能重跑(#163 / 09d2eaa2 的前例)。404 不在 curl 的重試清單裡,行為不變。
  const curlCalls = body.split('\n').filter((line) => /\bcurl\s/.test(line))
  assert.ok(curlCalls.length > 0, '對照組失效:這一步找不到任何 curl 呼叫(步驟改寫了?這條斷言要跟著改,不能讓它空轉成綠)')
  for (const line of curlCalls) {
    assert.match(line, /\s--retry [1-9]\d*\s/, `Releases API 的 curl 必須帶 --retry:${line.trim()}`)
    assert.match(line, /\s--max-time [1-9]\d*\s/, `Releases API 的 curl 必須帶 --max-time(重試要有每次的上限):${line.trim()}`)
  }

  const base = realpathSync(mkdtempSync(join(tmpdir(), 'resolve-reference-ref-')))
  try {
    const hermetic = { HOME: join(base, 'home'), GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', LC_ALL: 'C' }
    mkdirSync(hermetic.HOME)
    const git = (cwd, args) => {
      const r = spawnSync('git', args, { cwd, encoding: 'utf8', env: { ...process.env, ...hermetic, GIT_AUTHOR_NAME: 'f', GIT_AUTHOR_EMAIL: 'f@example.invalid', GIT_COMMITTER_NAME: 'f', GIT_COMMITTER_EMAIL: 'f@example.invalid' } })
      assert.equal(r.status, 0, `fixture git ${args.join(' ')}:${r.stderr}`)
      return r.stdout.trim()
    }
    const makeRepo = (name, tags) => {
      const repo = join(base, name)
      mkdirSync(repo)
      git(repo, ['init', '-q'])
      for (const [i, tag] of tags.entries()) {
        writeFileSync(join(repo, 'f.txt'), `${i}\n`)
        git(repo, ['add', 'f.txt'])
        git(repo, ['commit', '-q', '-m', `c${i}`])
        git(repo, ['tag', tag])
      }
      if (!tags.length) { writeFileSync(join(repo, 'f.txt'), 'x\n'); git(repo, ['add', 'f.txt']); git(repo, ['commit', '-q', '-m', 'c']) }
      git(repo, ['update-ref', 'refs/remotes/origin/main', 'HEAD'])
      return repo
    }
    const tagged = makeRepo('tagged', ['v0.1.0-beta.1', 'v0.1.0-beta.2'])
    const untagged = makeRepo('untagged', [])
    const fakeBin = join(base, 'bin')
    mkdirSync(fakeBin)
    // 假 curl:把 {"draft":false} 寫到 -o 指定的檔、回 200(只代 Releases API;git 那一半全是真的)
    writeFileSync(join(fakeBin, 'curl'), '#!/bin/sh\nout=""\nwhile [ $# -gt 0 ]; do [ "$1" = "-o" ] && { out="$2"; shift; }; shift; done\nprintf \'{"draft":false}\' > "$out"\nprintf 200\n')
    chmodSync(join(fakeBin, 'curl'), 0o755)
    const run = ({ cwd, workspace, reference = '' }) => {
      const runnerTemp = mkdtempSync(join(base, 'runner-'))
      const envFile = join(runnerTemp, 'github-env')
      writeFileSync(envFile, '')
      // 步驟原文寫成腳本檔再交給 bash 執行(不用 `bash -c <字串>`:harness 來源政策禁止 shell 字串求值,
      // infra/governance/lib/harness-source-inventory.mjs「forbidden shell command evaluation」;`--` 之後只會是腳本路徑)
      const stepFile = join(runnerTemp, 'step.sh')
      writeFileSync(stepFile, body)
      const r = spawnSync('bash', ['-eo', 'pipefail', '--', stepFile], {
        cwd,
        encoding: 'utf8',
        env: { ...process.env, ...hermetic, PATH: `${fakeBin}:${process.env.PATH}`, GIT_TEST_ASSUME_DIFFERENT_OWNER: '1', GITHUB_WORKSPACE: workspace, RUNNER_TEMP: runnerTemp, GITHUB_ENV: envFile, GITHUB_REPOSITORY: 'owner/repo', GITHUB_TOKEN: 'fixture', REFERENCE_REF: reference },
      })
      return { status: r.status, stderr: r.stderr ?? '', stdout: r.stdout ?? '', env: readFileSync(envFile, 'utf8') }
    }
    // A 對照組:條件真的重現 —— 裸 git 在「執行者 ≠ 擁有者」下必拒
    const raw = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: tagged, encoding: 'utf8', env: { ...process.env, ...hermetic, GIT_TEST_ASSUME_DIFFERENT_OWNER: '1' } })
    assert.equal(raw.status, 128, `對照組失效:裸 git 在 GIT_TEST_ASSUME_DIFFERENT_OWNER=1 下沒有拒絕(git ${spawnSync('git', ['--version'], { encoding: 'utf8' }).stdout.trim()} 不認這個開關?)`)
    assert.match(raw.stderr, /dubious ownership/)
    // B 修法生效:簽出目錄就是指名的 safe.directory → 解析出最新那個 release tag 的 40 碼並寫進 GITHUB_ENV
    const ok = run({ cwd: tagged, workspace: tagged })
    assert.equal(ok.status, 0, `B 應解析成功:${ok.stderr}`)
    assert.equal(ok.env.trim(), `REFERENCE_REF=${git(tagged, ['rev-parse', 'v0.1.0-beta.2^{commit}'])}`)
    // C 簽出目錄不在信任範圍 → 儀器失效 + git 原話;不得被讀成「沒有 tag / 沒有 release」
    const other = mkdtempSync(join(base, 'elsewhere-'))
    const broken = run({ cwd: tagged, workspace: other })
    assert.notEqual(broken.status, 0)
    assert.match(broken.stderr, /INSTRUMENT-FAIL/)
    assert.match(broken.stderr, /dubious ownership/, 'git 讀不到時必須印出 git 自己的原話')
    assert.doesNotMatch(broken.stderr, /沒有一個有已發布的 release|0 個 v\* tag/, 'git 讀不到不得被印成「沒有 tag / 沒有 release」')
    assert.equal(broken.env, '', '儀器失效時不得寫出參考 commit')
    // D 明確輸入 reference_ref + git 讀不到 → 同樣是儀器失效 + git 原話,不得印成「解析不到 commit」
    const explicit = run({ cwd: tagged, workspace: other, reference: 'v0.1.0-beta.1' })
    assert.notEqual(explicit.status, 0)
    assert.match(explicit.stderr, /dubious ownership/)
    assert.doesNotMatch(explicit.stderr, /解析不到 commit/)
    // 同一個明確輸入,git 讀得到時照常解析(對照)
    const explicitOk = run({ cwd: tagged, workspace: tagged, reference: 'v0.1.0-beta.1' })
    assert.equal(explicitOk.env.trim(), `REFERENCE_REF=${git(tagged, ['rev-parse', 'v0.1.0-beta.1^{commit}'])}`)
    // E 讀得到、但 0 個 v* tag → 儀器失效(簽出沒帶 tag),不是「沒有 release」
    const empty = run({ cwd: untagged, workspace: untagged })
    assert.notEqual(empty.status, 0)
    assert.match(empty.stderr, /INSTRUMENT-FAIL:git 讀得到 origin\/main,但上面 0 個 v\* tag/)
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

// BL-587(2026-12-16):CI 的 apt 只刷新、只讀 Ubuntu 套件庫金鑰簽章的來源;CI 裡叫 apt 的只有 scripts/gates/static/ci-apt-ubuntu-signed-only.mjs
// (做法與判準在它的檔頭)。錨:v0.1.0-beta.167 發版後 main run 49742779283 —— runner 內建、我們用不到的 packages.microsoft.com 回 403,
// `apt-get update` 整步 exit 100,影片 job 紅、Verify 與 Full suite 跟著紅;rerun 49747795163 判「不是每個失敗步驟都印 INSTRUMENT-FAIL」不重跑。
// 同族:Playwright --with-deps / install-deps 自己叫 apt-get(playwright-core lib/server/registry/dependencies.js:117-124 與 352-359:
// 「apt-get update&& apt-get install -y --no-install-recommends …」,非 root 走 sudo -- sh -c、root 直接 sh -c),收不到 -o。
// 兩件事:
// (1) 掃描(純函式,先拿合成步驟兩面驗過,再掃真的 workflow):workflow 不得自己叫 apt(apt-get / apt install / apt-config…);
//     會讓 Playwright 叫 apt 的步驟 —— 帶 --with-deps、playwright install-deps、跑腳本內部才帶 --with-deps 的入口(INTERNAL_APT)——
//     同一個 job 前面要有 playwright-deps 那一步。scripts/ 裡出現這幾種寫法的檔逐檔分類(INTERNAL_APT / NOT_APT_RUNNER,多出或過期都紅)。
//     第二層(腳本再叫這幾支入口:setup-workspace.mjs → setup-governance.mjs、消費端驗證在網路命名空間裡跑消費端 setup:all)不逐層追:
//     它們最後都經 provisionPlaywrightBrowsers,源頭自己只讓 apt 讀發行版簽章的來源(BL-589,0.1.0-beta.168),不需要 workflow 先設;
//     兩面實跑在 infra/governance/test/playwright-runtime.test.mjs「BL-587 同族:假 403 來源」,本測試只驗那一題與源頭判定還在(下面)。
//     不把第二層的入口列進 INTERNAL_APT:那張表的意思是「同一個 job 前面要先有 playwright-deps 那一步」,而且只收自己寫了 apt 寫法的檔
//    (兩向分類,過期就紅)—— setup-workspace.mjs、registry-install-runner.mjs 都沒有那幾種寫法。
// (2) 實跑:macOS 跑不了 apt,把那支腳本與步驟原文跑在假工具上。假 apt-get 讀來源照 apt 2.7.14 apt-pkg/sourcelist.cc 的 ReadMainList / ReadSourceDir
//     (Dir::Etc::sourcelist 是一般檔才讀;Dir::Etc::sourceparts 讀資料夾裡的 *.list 與 *.sources;2026-12-16 讀),逐一「抓」來源,
//     主機被設成 403 就照 49742779283 的原話印、exit 100;假 apt-get 與假 apt-config 都讀 apt.conf.d,apt-config 照 cmdline/apt-config.cc DoShell
//     答 /f(FindFile)與 /d(FindDir,結尾補 /)。假 Playwright CLI 照 dependencies.js 那兩段叫 apt。真 apt 的行為在 CI 那幾步讀回。
//     PATH 只放假工具、借來的幾支系統工具與這台的 node —— 開發機裝了 ffmpeg / jq 也不會讓「apt 沒裝也找得到」矇混過去。
//     兩面:修前原文在 403 來源上紅、rerun 的「判」不接(重現 49747795163);修後綠、只讀 Ubuntu 的來源;拿掉 -o、設定檔沒寫或少寫 sourcelist 各紅在該紅處。
//     apt 本身失敗印 INSTRUMENT-FAIL:ci.yml 的兩步 rerun 的「判」接手重跑;其他 workflow 的步驟不在 rerun 的範圍(它只收 ci.yml),只是標明、要人手重跑。
const APT_GUARD = 'scripts/gates/static/ci-apt-ubuntu-signed-only.mjs'
const aptGuardLine = (mode) => `node ${APT_GUARD} --temp-dir="$RUNNER_TEMP" ${mode}`
// workflow 自己叫 apt 的任何寫法:apt / apt-get / aptitude 加動作字(-o、-qq 與 X=Y 參數可夾在中間);apt-config 一律算
const DIRECT_APT = /(?:^|[^\w./-])(?:apt|apt-get|aptitude)\s+(?:(?:-\S+|\S+=\S*)\s+)*(?:update|install|upgrade|full-upgrade|dist-upgrade|build-dep|source)\b|(?:^|[^\w./-])apt-config\b/
// Playwright 自己叫 apt:--with-deps 旗標(install --with-deps、setup:playwright -- --with-deps)與 install-deps 子指令
const PLAYWRIGHT_APT = /(?:^|\s)--with-deps(?:\s|$)|(?:^|\s)install-deps(?:\s|$)/
// 腳本內部才讓 Playwright 叫 apt 的入口:那一行(npm 別名展開後)的參數 → 會不會叫
const INTERNAL_APT = {
  'scripts/gates/static/ensure-playwright-browsers.mjs': { apt: (text) => /(?:^|\s)--with-deps(?:\s|$)/.test(text), why: '只收 --with-deps 一個旗標,帶了才把 withDeps 交給 playwright-runtime' },
  'scripts/gates/static/setup-authority-governance.mjs': {
    apt: (text) => !/(?:^|\s)--(?:dependencies-only|verify-runtime)(?:\s|$)/.test(text),
    why: '完整 setup 在 Linux 上自己帶 --with-deps 跑 ensure-playwright-browsers(runStep 那一行);--dependencies-only / --verify-runtime 不走那裡',
  },
  'scripts/setup-governance.mjs': { apt: () => true, why: '消費端 setup:all:Linux 上 withDeps 交給 playwright-runtime(源頭只讀發行版簽章的來源,BL-589;CI 裡照樣先設)' },
}
// 出現那幾種寫法、但自己不讓 apt 跑的檔(理由逐檔寫)
const NOT_APT_RUNNER = {
  [APT_GUARD]: 'CI 裡叫 apt 的唯一一支(本測試下半段實跑)',
  'scripts/lib/playwright-runtime.mjs': '函式庫:provisionPlaywrightBrowsers 收 withDeps,自己先只讓 apt 讀發行版簽章的來源(BL-589);呼叫它的檔都必須在 INTERNAL_APT(下面逐檔查)',
  'scripts/lib/registry-install-verification.mjs': '只比對消費端 CI 指令的形狀,不執行',
  'scripts/run-provider-hook.mjs': '缺工具時印給人看的安裝提示文字',
  'scripts/lib/defense-overlap.mjs': '辨認 ci.yml 環境準備行的正規式',
  'scripts/lib/provider-hook-output-transport.mjs': '分類 hook 輸出裡的套件管理指令,不執行',
  'scripts/gates/static/ci-steps-for-changes.mjs': '把含 apt-get 的行標成只在 CI 的正規式',
  'scripts/gates/static/ci-install-cjk-font.mjs': '只在註解說明不跑 apt-get update(下載寫死版本的 .deb、dpkg -i)',
}
const SOURCE_APT = /--with-deps|\bwithDeps\b|(?:^|[^\w-])install-deps\b|\bapt-get\b|\bapt-config\b|(?:^|[^\w./-])apt\s+install\b/
const PKG_SCRIPTS = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')).scripts ?? {}
/** workflows:[[檔名, parse 過的 workflow]] → { problems, guards, installs, sites }(純函式) */
function aptScan(workflows) {
  const problems = []
  const guards = []
  const installs = []
  let sites = 0
  for (const [file, doc] of workflows) {
    for (const [jobId, job] of Object.entries(doc?.jobs ?? {})) {
      let guardIf
      ;(job?.steps ?? []).forEach((step, index) => {
        const where = `${file} ${jobId}「${step?.name ?? index}」`
        for (const line of commandLines(step?.run)) {
          if (line === aptGuardLine('playwright-deps')) { guardIf = step.if ?? null; guards.push({ file, jobId }); continue }
          if (line.startsWith(`${aptGuardLine('install')} `)) { installs.push({ file, jobId }); continue }
          if (line.includes(APT_GUARD)) { problems.push(`${where}:${APT_GUARD} 只准兩種寫法(install <套件…> / playwright-deps):${line}`); continue }
          if (DIRECT_APT.test(line)) problems.push(`${where}:workflow 不得自己叫 apt,一律經 ${APT_GUARD}:${line}`)
          const text = [line, ...scriptsOfCommand(line).aliases.map((alias) => PKG_SCRIPTS[alias] ?? '')].join('\n')
          const via = PLAYWRIGHT_APT.test(text) ? 'Playwright 的 --with-deps / install-deps' : Object.keys(INTERNAL_APT).find((script) => text.includes(script) && INTERNAL_APT[script].apt(text))
          if (!via) continue
          sites++
          if (guardIf === undefined || (guardIf !== null && guardIf !== step.if)) {
            problems.push(`${where}:${via} 會讓 Playwright 叫 apt,同一個 job 前面要先有「${aptGuardLine('playwright-deps')}」那一步(條件不得比這一步窄):${line}`)
          }
        }
      })
    }
  }
  return { problems, guards, installs, sites }
}

test('BL-587 CI 的 apt 只讀 Ubuntu 套件庫金鑰簽章的來源,只經一支腳本:workflow 不自己叫 apt、Playwright 叫 apt 之前都先設好;假 403 來源上修前紅、修後綠', () => {
  // ── (1) 掃描:先拿合成步驟兩面驗過(該紅的指名、該綠的不誤擋)──
  const one = (steps) => aptScan([['synthetic.yml', { jobs: { j: { steps } } }]]).problems
  const guardStep = { name: 'guard', run: aptGuardLine('playwright-deps') }
  for (const [label, steps, expected] of [
    ['npx playwright install --with-deps,前面沒設', [{ run: 'npx --no-install playwright install chromium --with-deps' }], /Playwright 的 --with-deps \/ install-deps 會讓 Playwright 叫 apt/],
    ['playwright install-deps,前面沒設', [{ run: 'npx --no-install playwright install-deps chromium' }], /會讓 Playwright 叫 apt/],
    ['setup:governance(腳本內部才帶 --with-deps),前面沒設', [{ run: 'npm run setup:governance' }], /setup-authority-governance\.mjs 會讓 Playwright 叫 apt/],
    ['直接 node 跑完整 setup-authority-governance,前面沒設', [{ run: 'node scripts/gates/static/setup-authority-governance.mjs' }], /setup-authority-governance\.mjs 會讓/],
    ['設定那一步排在後面', [{ run: 'npm run --silent setup:playwright -- --with-deps' }, guardStep], /會讓 Playwright 叫 apt/],
    ['設定那一步有條件、--with-deps 那一步沒有', [{ ...guardStep, if: "${{ env.PART_ACTIVE == '1' }}" }, { run: 'npm run --silent setup:playwright -- --with-deps' }], /條件不得比這一步窄/],
    ['sudo apt install', [{ run: 'sudo apt install -y jq' }], /workflow 不得自己叫 apt/],
    ['apt-get -o … update', [{ run: 'sudo apt-get -o Dir::Etc::sourcelist=/dev/null update -qq' }], /workflow 不得自己叫 apt/],
    ['DEBIAN_FRONTEND=… apt-get install', [{ run: 'DEBIAN_FRONTEND=noninteractive apt-get install -y jq' }], /workflow 不得自己叫 apt/],
    ['apt-config', [{ run: 'eval "$(apt-config shell seen Dir::Etc::sourceparts/d)"' }], /workflow 不得自己叫 apt/],
    ['那支腳本的第三種寫法', [{ run: `node ${APT_GUARD} install jq` }], /只准兩種寫法/],
  ]) assert.match(one(steps).join('\n'), expected, `掃描對照組(該紅):${label}`)
  for (const [label, steps] of [
    ['設定那一步在前、--with-deps 在後', [guardStep, { run: 'npm run --silent setup:playwright -- --with-deps' }]],
    ['兩步同條件', [{ ...guardStep, if: "${{ env.PART_ACTIVE == '1' }}" }, { if: "${{ env.PART_ACTIVE == '1' }}", run: 'npm run --silent setup:playwright -- --with-deps' }]],
    ['setup:dependencies(--dependencies-only 不走 Playwright)', [{ run: 'npm run --silent setup:dependencies' }]],
    ['setup:playwright 不帶 --with-deps', [{ run: 'npm run --silent setup:playwright' }]],
    ['npx playwright install chromium 不帶 --with-deps', [{ run: 'npx --no-install playwright install chromium' }]],
    ['install 模式', [{ run: `${aptGuardLine('install')} jq perl python3` }]],
  ]) assert.deepEqual(one(steps), [], `掃描對照組(該綠):${label}`)

  // 真的 workflow:零問題;數量下限(掃描壞掉、什麼都沒掃到 = 對照組失效)
  const workflowFiles = readdirSync(resolve(ROOT, '.github/workflows')).filter((name) => /\.ya?ml$/.test(name))
  const scan = aptScan(workflowFiles.map((file) => [file, loadYaml(readWorkflow(file))]))
  assert.deepEqual(scan.problems, [], scan.problems.join('\n'))
  assert.ok(scan.guards.length >= 5 && scan.installs.length >= 3 && scan.sites >= 6, `對照組失效:掃到 ${scan.guards.length} 個設定步驟、${scan.installs.length} 個 install、${scan.sites} 處 Playwright 叫 apt(預期至少 5 / 3 / 6)`)

  // scripts/ 裡出現 --with-deps / withDeps / install-deps / apt-get / apt-config / apt install 的檔,逐檔分類(兩向);測試、夾具、閘的突變副本(.gate-bundles)與資料不算
  const codeFiles = []
  const walk = (rel) => {
    for (const entry of readdirSync(resolve(ROOT, rel), { withFileTypes: true })) {
      const path = `${rel}/${entry.name}`
      if (entry.isDirectory()) { if (!['scripts/tests', 'scripts/test-fixtures', 'scripts/.gate-bundles', 'scripts/data'].includes(path) && entry.name !== 'node_modules') walk(path) }
      else if (/\.(?:mjs|cjs|js|sh|py)$/.test(entry.name)) codeFiles.push(path)
    }
  }
  walk('scripts')
  const hits = codeFiles.filter((path) => SOURCE_APT.test(readFileSync(resolve(ROOT, path), 'utf8')))
  const classified = { ...INTERNAL_APT, ...NOT_APT_RUNNER }
  assert.deepEqual(hits.filter((path) => !Object.hasOwn(classified, path)), [], '這些檔出現會讓 apt 跑的寫法、還沒分類:會讓 Playwright 叫 apt 的入口列進 INTERNAL_APT(寫明哪些參數會),其餘列進 NOT_APT_RUNNER 寫理由')
  assert.deepEqual(Object.keys(classified).filter((path) => !hits.includes(path)), [], '分類表裡這幾個檔已經沒有那幾種寫法(過期):從表裡拿掉')
  // 函式庫 provisionPlaywrightBrowsers 的呼叫者都要是 INTERNAL_APT 的入口(它收 withDeps)
  const callers = codeFiles.filter((path) => path !== 'scripts/lib/playwright-runtime.mjs' && /\bprovisionPlaywrightBrowsers\s*\(/.test(readFileSync(resolve(ROOT, path), 'utf8')))
  assert.ok(callers.length >= 2, `對照組失效:只找到 ${callers.length} 個 provisionPlaywrightBrowsers 呼叫者`)
  assert.deepEqual(callers.filter((path) => !Object.hasOwn(INTERNAL_APT, path)), [], '呼叫 provisionPlaywrightBrowsers 的檔要列進 INTERNAL_APT')
  // 第二層(setup-workspace.mjs → setup-governance.mjs、網路命名空間裡的消費端 setup:all)靠源頭擋(BL-589):源頭的判定與它的兩面實跑都要在
  assert.match(readFileSync(resolve(ROOT, 'scripts/lib/playwright-runtime.mjs'), 'utf8'), /^export function isDistroSignedAptSource\(/m, '源頭只讓 apt 讀發行版簽章來源的判定不見了:第二層(消費端 setup:all)沒人擋')
  assert.match(readFileSync(resolve(ROOT, 'infra/governance/test/playwright-runtime.test.mjs'), 'utf8'), /^test\('BL-587 同族:假 403 來源 —— 改前/m, '源頭的兩面實跑(假 403 來源改前紅、改後綠)不見了:第二層(消費端 setup:all)沒人量')

  // ── (2) 實跑 ──
  const ciSource = readWorkflow('ci.yml')
  const ciDoc = loadYaml(ciSource)
  const runOf = (doc, jobId, name) => doc.jobs[jobId]?.steps?.find((step) => step.name === name)?.run
  const film = runOf(ciDoc, 'verify-browser-film', "Provide ffmpeg, numpy and Pillow from Ubuntu's signed archive")
  const container = runOf(ciDoc, 'container-closed-git', 'Provide the closed tool profile interpreters the image lacks')
  const visual = runOf(loadYaml(readWorkflow('visual-regression.yml')), 'visual-regression', 'Provide the closed tool profile interpreters the image lacks')
  assert.ok(film && container && visual, '三支 install 步驟都要找得到(改名了?這條要跟著改)')
  assert.equal(visual, container, '兩支容器 job 的補直譯器那一步逐字相同(下面只實跑一份)')
  const deps = `${aptGuardLine('playwright-deps')}\n`
  // 修前原文(51e274003 那一版逐字):apt-get 直接讀系統全部來源。尾巴(逐一斷言)沒改,必須與現行步驟逐字相同,否則這兩份不是真的修前
  const FILM_BEFORE = [
    'sudo apt-get update -qq',
    'sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends ffmpeg python3-numpy python3-pil',
    'for tool in ffmpeg ffprobe python3; do',
    '  command -v "$tool" >/dev/null || { echo "missing film tool: $tool" >&2; exit 1; }',
    'done',
    `python3 -I -c 'import numpy, PIL; print("numpy", numpy.__version__, "Pillow", PIL.__version__)'`,
    'ffmpeg -hide_banner -encoders | grep libvpx >/dev/null || { echo "ffmpeg without libvpx: the self_clocked video cannot be made" >&2; exit 1; }',
    '',
  ].join('\n')
  const CONTAINER_BEFORE = [
    'apt-get update -qq',
    'DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends jq perl python3',
    'for tool in bash git jq node perl python3; do',
    '  command -v "$tool" >/dev/null || { echo "missing closed-profile interpreter: $tool" >&2; exit 1; }',
    'done',
    '',
  ].join('\n')
  const tail = (run) => run.slice(run.indexOf('for tool in'))
  assert.equal(tail(FILM_BEFORE), tail(film), '影片那一步的逐一斷言應原封不動')
  assert.equal(tail(CONTAINER_BEFORE), tail(container), '補直譯器那一步的逐一斷言應原封不動')
  assert.equal(film.split('\n')[0], `${aptGuardLine('install')} ffmpeg python3-numpy python3-pil`)
  assert.equal(container.split('\n')[0], `${aptGuardLine('install')} jq perl python3`)

  // 來源夾具。ubuntu.sources = livecd-rootfs(ubuntu/noble)live-build/functions configure_universe 寫的形狀:兩段、每段 Signed-By Ubuntu 套件庫金鑰
  const UBUNTU_KEY = '/usr/share/keyrings/ubuntu-archive-keyring.gpg'
  const ubuntuSources = (main, security) => [
    '## Ubuntu distribution repository', '##', '## See the sources.list(5) manual page for further settings.',
    'Types: deb', `URIs: ${main}`, 'Suites: noble noble-updates noble-backports', 'Components: main universe restricted multiverse', `Signed-By: ${UBUNTU_KEY}`, '',
    '## Ubuntu security updates. Aside from URIs and Suites,', '## this should mirror your choices in the previous section.',
    'Types: deb', `URIs: ${security}`, 'Suites: noble-security', 'Components: main universe restricted multiverse', `Signed-By: ${UBUNTU_KEY}`, '',
  ].join('\n')
  const SOURCES_LIST = '# Ubuntu sources have moved to the /etc/apt/sources.list.d/ubuntu.sources\n'
  const MIRRORS = 'mirror+file:/etc/apt/apt-mirrors.txt'
  const MICROSOFT_LIST = 'deb [arch=amd64,arm64,armhf signed-by=/usr/share/keyrings/microsoft-prod.gpg] https://packages.microsoft.com/ubuntu/24.04/prod noble main\n'
  // ubuntu-24.04 runner:actions/runner-images configure-apt-sources.sh 把 Ubuntu 網址換成 mirror+file;install-ms-repos.sh 留下 microsoft-prod.list
  const RUNNER = { 'sources.list': SOURCES_LIST, 'sources.list.d/ubuntu.sources': ubuntuSources(MIRRORS, MIRRORS), 'sources.list.d/microsoft-prod.list': MICROSOFT_LIST }
  // Playwright noble 容器:microsoft/playwright v1.59.1 utils/docker/Dockerfile.noble = ubuntu:noble + nodesource.list
  const UBUNTU_ARCHIVE = 'http://archive.ubuntu.com/ubuntu/'
  const UBUNTU_SECURITY = 'http://security.ubuntu.com/ubuntu/'
  const CONTAINER = {
    'sources.list': SOURCES_LIST,
    'sources.list.d/ubuntu.sources': ubuntuSources(UBUNTU_ARCHIVE, UBUNTU_SECURITY),
    'sources.list.d/nodesource.list': 'deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_24.x nodistro main\n',
  }

  const base = realpathSync(mkdtempSync(join(tmpdir(), 'apt-ubuntu-only-')))
  try {
    const write = (dir, name, lines) => { writeFileSync(join(dir, name), `${lines.join('\n')}\n`); chmodSync(join(dir, name), 0o755) }
    const shared = join(base, 'shared')
    const pool = join(base, 'pool')
    const filmBin = join(base, 'film-bin')
    const containerBin = join(base, 'container-bin')
    const noBin = join(base, 'no-bin')
    for (const dir of [shared, pool, filmBin, containerBin, noBin]) mkdirSync(dir)
    // 借來的系統工具只有步驟與假工具用得到的這幾支(找 /usr/bin、/bin —— macOS 與 Ubuntu 都在這兩處);node 用跑這個測試的那一支
    for (const tool of ['bash', 'awk', 'cat', 'chmod', 'cp', 'env', 'grep', 'mkdir', 'sh', 'tee']) {
      const real = ['/usr/bin', '/bin'].map((dir) => join(dir, tool)).find((path) => existsSync(path))
      assert.ok(real, `對照組失效:這台機器的 /usr/bin、/bin 找不到 ${tool}`)
      symlinkSync(real, join(shared, tool))
    }
    symlinkSync(process.execPath, join(shared, 'node'))
    // 假 sudo:容器(root、映像沒裝 sudo)那幾格設 FAKE_NO_SUDO,叫到就紅;假 id:-u 印 FAKE_UID
    write(shared, 'sudo', ['#!/bin/bash', '[ -z "$FAKE_NO_SUDO" ] || { echo "sudo: command not found" >&2; exit 127; }', '[ "$1" != -- ] || shift', 'exec env "$@"'])
    write(shared, 'id', ['#!/bin/bash', '[ "$1" = -u ] || exit 64', 'echo "${FAKE_UID:-1001}"'])
    // apt.conf.d 裡的 Dir::Etc::sourcelist / sourceparts(假 apt-get 與 apt-config 都讀;-o 再蓋過)
    const READ_CONF = [
      'for c in "$FAKE_APT_ETC"/apt.conf.d/*; do',
      '  [ -f "$c" ] || continue',
      `  v="$(awk -F'"' '$1 ~ /^Dir::Etc::sourcelist[ \\t]*$/ { print $2 }' "$c")"; [ -z "$v" ] || list="$v"`,
      `  v="$(awk -F'"' '$1 ~ /^Dir::Etc::sourceparts[ \\t]*$/ { print $2 }' "$c")"; [ -z "$v" ] || parts="$v"`,
      'done',
    ]
    // 假 apt-config:shell <變數> <鍵>…,鍵只認這支腳本問的三個;/d 結尾補 /(/dev/null 除外),格式 變數='值'
    write(shared, 'apt-config', [
      '#!/bin/bash',
      '[ "$1" = shell ] || { echo "fake apt-config: unexpected $*" >&2; exit 64; }',
      'shift',
      'list="$FAKE_APT_ETC/sources.list"; parts="$FAKE_APT_ETC/sources.list.d/"; confd="$FAKE_APT_ETC/apt.conf.d/"',
      ...READ_CONF,
      'while [ $# -ge 2 ]; do',
      '  case "$2" in',
      '    Dir::Etc::sourcelist/f) v="$list" ;;',
      '    Dir::Etc::sourceparts/d) v="$parts"; case "$v" in */|/dev/null) ;; *) v="$v/" ;; esac ;;',
      '    Dir::Etc::parts/d) v="$confd" ;;',
      '    *) echo "fake apt-config: unexpected key $2" >&2; exit 64 ;;',
      '  esac',
      '  echo "$1=\'$v\'"',
      '  shift 2',
      'done',
    ])
    // 假 apt-get:沒給 -o 時讀系統預設($FAKE_APT_ETC + apt.conf.d);每次呼叫把讀到的來源網址記進 calls。
    // update:主機在 $FAKE_APT_403 → 印 49742779283 的原話、exit 100;$FAKE_APT_DOWN=update → 每個來源都連不到。install:$FAKE_APT_DOWN=install → 下載失敗
    write(shared, 'apt-get', [
      '#!/bin/bash',
      'list="$FAKE_APT_ETC/sources.list"; parts="$FAKE_APT_ETC/sources.list.d/"; cmd=""; pkgs=""',
      ...READ_CONF,
      'while [ $# -gt 0 ]; do',
      '  case "$1" in',
      '    -o) shift; case "$1" in Dir::Etc::sourcelist=*) list="${1#*=}" ;; Dir::Etc::sourceparts=*) parts="${1#*=}" ;; *) echo "fake apt-get: unexpected -o $1" >&2; exit 64 ;; esac ;;',
      '    -*) ;;',
      '    update|install) cmd="$1" ;;',
      '    *) pkgs="$pkgs $1" ;;',
      '  esac',
      '  shift',
      'done',
      'files=""',
      'if [ -f "$list" ]; then files="$list"; fi',
      'if [ -d "$parts" ]; then for f in "$parts"/*.list "$parts"/*.sources; do if [ -f "$f" ]; then files="$files $f"; fi; done; fi',
      'uris="$(awk \'/^#/ { next } $1 == "URIs:" { for (i = 2; i <= NF; i++) print $i } $1 == "deb" { i = 2; if ($2 ~ /^\\[/) { while (i < NF && $i !~ /\\]$/) i++; i++ } print $i }\' $files </dev/null)"',
      'line="$cmd"; for uri in $uris; do line="$line $uri"; done',
      'echo "$line" >> "$FAKE_APT_ROOT/calls"',
      'case "$cmd" in',
      '  update)',
      '    fail=0',
      '    for uri in $uris; do',
      '      host="${uri#*://}"; host="${host%%/*}"',
      '      if [ "$FAKE_APT_DOWN" = update ]; then echo "E: Failed to fetch $uri/dists/noble/InRelease  Temporary failure resolving \'$host\'" >&2; fail=1; continue; fi',
      '      case " $FAKE_APT_403 " in *" $host "*) echo "E: Failed to fetch $uri/dists/noble/InRelease  403  Forbidden [IP: 13.107.246.40 443]" >&2; echo "E: The repository \'$uri noble InRelease\' is no longer signed." >&2; fail=1 ;; esac',
      '    done',
      '    [ "$fail" = 0 ] || exit 100 ;;',
      '  install)',
      '    if [ "$FAKE_APT_DOWN" = install ]; then echo "E: Failed to fetch http://archive.ubuntu.com/ubuntu/pool/main/x.deb  Connection timed out" >&2; exit 100; fi',
      '    mkdir -p "$FAKE_APT_ROOT/bin" "$FAKE_APT_ROOT/py"',
      '    for p in $pkgs; do',
      '      case "$p" in',
      '        ffmpeg) cp "$FAKE_APT_POOL/ffmpeg" "$FAKE_APT_POOL/ffprobe" "$FAKE_APT_ROOT/bin/" ;;',
      '        python3-numpy) cat /dev/null > "$FAKE_APT_ROOT/py/numpy" ;;',
      '        python3-pil) cat /dev/null > "$FAKE_APT_ROOT/py/PIL" ;;',
      '        jq|perl|python3) cp "$FAKE_APT_POOL/$p" "$FAKE_APT_ROOT/bin/" ;;',
      '        lib*) mkdir -p "$FAKE_APT_ROOT/libs"; cat /dev/null > "$FAKE_APT_ROOT/libs/$p" ;;',
      '        *) echo "E: Unable to locate package $p" >&2; exit 100 ;;',
      '      esac',
      '    done ;;',
      '  *) echo "fake apt-get: unexpected command $cmd" >&2; exit 64 ;;',
      'esac',
    ])
    // apt 裝得出來的東西(裝之前不在 PATH 上)
    write(pool, 'ffmpeg', ['#!/bin/sh', 'for a in "$@"; do [ "$a" = -encoders ] && echo " V....D libvpx               libvpx VP8 (codec vp8)"; done', 'exit 0'])
    for (const tool of ['ffprobe', 'jq', 'perl', 'python3']) write(pool, tool, ['#!/bin/sh', 'exit 0'])
    // runner 本來就有 python3(numpy / Pillow 要 apt 裝);容器本來就有 git / perl(jq、python3 要 apt 裝;node 在 shared)
    write(filmBin, 'python3', [
      '#!/bin/bash',
      '[ -f "$FAKE_APT_ROOT/py/numpy" ] || { echo "ModuleNotFoundError: No module named \'numpy\'" >&2; exit 1; }',
      '[ -f "$FAKE_APT_ROOT/py/PIL" ] || { echo "ModuleNotFoundError: No module named \'PIL\'" >&2; exit 1; }',
      'echo "numpy 1.26.4 Pillow 10.2.0"',
    ])
    for (const tool of ['git', 'perl']) write(containerBin, tool, ['#!/bin/sh', 'exit 0'])

    // 假 repo:那支腳本的原文(或突變)+ 假 Playwright CLI(照 dependencies.js:root 直接 sh -c、其餘 sudo -- sh -c;失敗照 Playwright 的話印)
    const GUARD_SOURCE = readFileSync(resolve(ROOT, APT_GUARD), 'utf8')
    let repos = 0
    const repoWith = (source) => {
      const repo = join(base, `repo-${repos++}`)
      mkdirSync(join(repo, dirname(APT_GUARD)), { recursive: true })
      writeFileSync(join(repo, APT_GUARD), source)
      mkdirSync(join(repo, 'node_modules/playwright'), { recursive: true })
      writeFileSync(join(repo, 'node_modules/playwright/package.json'), '{ "name": "playwright", "type": "commonjs" }\n')
      writeFileSync(join(repo, 'node_modules/playwright/cli.js'), [
        "const { spawnSync } = require('node:child_process')",
        "const args = process.argv.slice(2).join(' ')",
        "if (args !== 'install-deps chromium' && args !== 'install --with-deps chromium') { console.error(`fake playwright: unexpected ${args}`); process.exit(64) }",
        "const command = 'apt-get update&& apt-get install -y --no-install-recommends libnss3 libasound2t64'",
        "const root = spawnSync('id', ['-u'], { encoding: 'utf8' }).stdout.trim() === '0'",
        "const r = root ? spawnSync('sh', ['-c', command], { stdio: 'inherit' }) : spawnSync('sudo', ['--', 'sh', '-c', command], { stdio: 'inherit' })",
        "if (r.status !== 0) { console.error('Failed to install browser dependencies'); console.error(`Error: Installation process exited with code: ${r.status}`); process.exit(1) }",
        '',
      ].join('\n'))
      return repo
    }
    // 突變:原文裡恰好一行以 prefix 開頭(去縮排後),整行換掉
    const mutant = (prefix, replacement) => {
      const lines = GUARD_SOURCE.split('\n')
      const at = lines.map((line, i) => (line.trim().startsWith(prefix) ? i : -1)).filter((i) => i >= 0)
      assert.equal(at.length, 1, `對照組失效:腳本裡以「${prefix}」開頭的行有 ${at.length} 行(改寫了?這條要跟著改)`)
      lines[at[0]] = lines[at[0]].replace(/\S.*$/, () => replacement)
      return repoWith(lines.join('\n'))
    }
    const REPO = repoWith(GUARD_SOURCE)
    let n = 0
    const run = ({ script, etc, bin = noBin, repo = REPO, forbidden = '', down = '', uid = '1001' }) => {
      const dir = join(base, `case-${n++}`)
      const etcDir = join(dir, 'etc')
      const root = join(dir, 'root')
      const runnerTemp = join(dir, 'runner-temp')
      for (const [file, text] of Object.entries(etc)) {
        mkdirSync(dirname(join(etcDir, file)), { recursive: true })
        writeFileSync(join(etcDir, file), text)
      }
      mkdirSync(join(etcDir, 'sources.list.d'), { recursive: true })
      mkdirSync(join(etcDir, 'apt.conf.d'), { recursive: true })
      mkdirSync(join(root, 'bin'), { recursive: true })
      mkdirSync(runnerTemp)
      const stepFile = join(dir, 'step.sh')
      writeFileSync(stepFile, script)
      // 同 workflow 預設 shell 的旗標(ci-tail-keep-annotations --shell = bash -eo pipefail);`--` 之後只會是腳本路徑(harness 來源政策);cwd = 假 repo 根
      const r = spawnSync('bash', ['-eo', 'pipefail', '--', stepFile], {
        cwd: repo,
        encoding: 'utf8',
        env: { PATH: `${bin}:${shared}:${join(root, 'bin')}`, LC_ALL: 'C', RUNNER_TEMP: runnerTemp, FAKE_APT_ETC: etcDir, FAKE_APT_ROOT: root, FAKE_APT_POOL: pool, FAKE_APT_403: forbidden, FAKE_APT_DOWN: down, FAKE_UID: uid, FAKE_NO_SUDO: uid === '0' ? '1' : '' },
      })
      const callsFile = join(root, 'calls')
      const confFile = join(etcDir, 'apt.conf.d', '99ds-ubuntu-signed-only')
      return { status: r.status, stdout: r.stdout ?? '', stderr: r.stderr ?? '', calls: existsSync(callsFile) ? readFileSync(callsFile, 'utf8').trim().split('\n') : [], conf: existsSync(confFile) ? readFileSync(confFile, 'utf8') : null }
    }
    // rerun 的「判」原文(ci-instrument-rerun.yml decide 的 judge 那一步)吃一個 job 的日誌:GitHub 回顯區塊 + 步驟自己的輸出 + exit code 行
    const rerunDecide = loadYaml(readWorkflow('ci-instrument-rerun.yml')).jobs.decide
    const judgeRun = rerunDecide.steps.find((step) => step.id === 'judge')?.run
    assert.ok(judgeRun, '對照組失效:ci-instrument-rerun.yml 找不到「判」那一步')
    const judge = (jobId, script, result) => {
      const dir = join(base, `judge-${n++}`)
      const work = join(dir, 'ci-instrument-rerun')
      mkdirSync(join(work, 'logs'), { recursive: true })
      const T = '2026-12-16T09:12:34.5678901Z '
      const log = [
        `${T}##[group]Run ${script.split('\n')[0]}`, ...script.split('\n').map((line) => `${T}\u001b[36;1m${line}\u001b[0m`), `${T}##[endgroup]`,
        ...`${result.stdout}${result.stderr}`.split('\n').filter(Boolean).map((line) => `${T}${line}`),
        `${T}##[error]Process completed with exit code ${result.status}.`,
      ]
      writeFileSync(join(work, 'logs', '1.log'), `﻿${log.join('\n')}\n`)
      writeFileSync(join(work, 'jobs.tsv'), `1\tfailure\t${ciDoc.jobs[jobId].name}\n2\tfailure\t${rerunDecide.env.FAN_IN_JOB}\n`)
      writeFileSync(join(dir, 'out'), '')
      writeFileSync(join(dir, 'judge.sh'), judgeRun)
      const r = spawnSync('bash', ['--', join(dir, 'judge.sh')], { encoding: 'utf8', env: { ...process.env, ...rerunDecide.env, RUNNER_TEMP: dir, GITHUB_OUTPUT: join(dir, 'out') } })
      assert.equal(r.status, 0, r.stderr)
      return readFileSync(join(dir, 'out'), 'utf8').trim()
    }

    // ── 修前:runner 的 packages.microsoft.com 回 403 → update exit 100、工具沒裝;rerun 的「判」不接(= 49742779283 / 49747795163)──
    const filmBefore = run({ script: FILM_BEFORE, etc: RUNNER, bin: filmBin, forbidden: 'packages.microsoft.com' })
    assert.equal(filmBefore.status, 100, `修前應紅在 apt-get update(exit 100):${filmBefore.stderr}`)
    assert.match(filmBefore.stderr, /https:\/\/packages\.microsoft\.com\/ubuntu\/24\.04\/prod\/dists\/noble\/InRelease {2}403 {2}Forbidden/)
    assert.match(filmBefore.stderr, /is no longer signed/)
    assert.equal(judge('verify-browser-film', FILM_BEFORE, filmBefore), 'rerun=false', '修前的紅沒有 INSTRUMENT-FAIL,rerun 不接(重現 49747795163)')
    // ── 修後:同一個 403 環境 → 綠;update 與 install 都只讀 Ubuntu 的來源(microsoft-prod.list 不在裡面)──
    const filmAfter = run({ script: film, etc: RUNNER, bin: filmBin, forbidden: 'packages.microsoft.com' })
    assert.equal(filmAfter.status, 0, `修後應綠:${filmAfter.stderr}`)
    assert.deepEqual(filmAfter.calls, [`update ${MIRRORS} ${MIRRORS}`, `install ${MIRRORS} ${MIRRORS}`], 'update 與 install 都只讀 Ubuntu 的來源')
    assert.match(filmAfter.stdout, /^· apt 只讀這些來源\(每一段都由 Ubuntu 套件庫金鑰簽章\):ubuntu\.sources$/m)
    assert.match(filmAfter.stdout, /^numpy 1\.26\.4 Pillow 10\.2\.0$/m)
    // 對照組:拿掉 -o(apt-get 照讀系統全部來源),同一個 403 環境就紅 —— 證明是它在起作用
    const unrestricted = run({ script: film, etc: RUNNER, bin: filmBin, repo: mutant('const restrict = [', 'const restrict = []'), forbidden: 'packages.microsoft.com' })
    assert.notEqual(unrestricted.status, 0, '對照組:拿掉 -o 應紅')
    assert.match(unrestricted.stderr, /packages\.microsoft\.com.*403 {2}Forbidden/)

    // ── 容器同一類(root、沒有 sudo):映像自帶、我們用不到的 deb.nodesource.com 壞掉時修前紅、修後綠,只讀 archive / security 兩個 Ubuntu 來源 ──
    const containerBefore = run({ script: CONTAINER_BEFORE, etc: CONTAINER, bin: containerBin, forbidden: 'deb.nodesource.com', uid: '0' })
    assert.equal(containerBefore.status, 100, `修前應紅在 apt-get update:${containerBefore.stderr}`)
    assert.match(containerBefore.stderr, /deb\.nodesource\.com.*403 {2}Forbidden/)
    const containerAfter = run({ script: container, etc: CONTAINER, bin: containerBin, forbidden: 'deb.nodesource.com', uid: '0' })
    assert.equal(containerAfter.status, 0, `修後應綠:${containerAfter.stderr}`)
    assert.deepEqual(containerAfter.calls, [`update ${UBUNTU_ARCHIVE} ${UBUNTU_SECURITY}`, `install ${UBUNTU_ARCHIVE} ${UBUNTU_SECURITY}`])
    // 對照組:apt 沒裝(拿掉叫那支腳本那一行)就找不到 jq —— 證明 PATH 上沒有借來的 jq 讓斷言矇混過去
    const noInstall = run({ script: tail(container), etc: CONTAINER, bin: containerBin, uid: '0' })
    assert.equal(noInstall.status, 1)
    assert.match(noInstall.stderr, /missing closed-profile interpreter: jq/)

    // ── Ubuntu 套件庫本身連不到(update / install 各一)→ 紅、印 INSTRUMENT-FAIL;兩步都在 ci.yml,rerun 的「判」對這份輸出判重跑 ──
    for (const down of ['update', 'install']) {
      const filmDown = run({ script: film, etc: RUNNER, bin: filmBin, down })
      assert.equal(filmDown.status, 1, `${down}:${filmDown.stderr}`)
      assert.match(filmDown.stderr, new RegExp(`^✗ INSTRUMENT-FAIL:apt-get ${down} `, 'm'))
      assert.equal(judge('verify-browser-film', film, filmDown), 'rerun=true', `影片那一步 apt-get ${down} 失敗 → rerun 接手重跑一次:${filmDown.stderr}`)
      const containerDown = run({ script: container, etc: CONTAINER, bin: containerBin, down, uid: '0' })
      assert.equal(containerDown.status, 1, `${down}:${containerDown.stderr}`)
      assert.match(containerDown.stderr, new RegExp(`^✗ INSTRUMENT-FAIL:apt-get ${down} `, 'm'))
      assert.equal(judge('container-closed-git', container, containerDown), 'rerun=true', `補直譯器那一步 apt-get ${down} 失敗 → rerun 接手重跑一次`)
    }

    // ── 沒有「每一段都由 Ubuntu 金鑰簽章」的 .sources:檔裡混了別家金鑰的段 / 沒寫 Signed-By / 只有 .list
    //    → 紅、不印 INSTRUMENT-FAIL(映像設定的問題重跑也一樣)、apt 一次都沒叫(不退回讀全部來源)──
    const mixedSources = `${ubuntuSources(MIRRORS, MIRRORS)}\nTypes: deb\nURIs: https://packages.microsoft.com/ubuntu/24.04/prod\nSuites: noble\nComponents: main\nSigned-By: /usr/share/keyrings/microsoft-prod.gpg\n`
    const unsignedSources = ubuntuSources(MIRRORS, MIRRORS).split(`Signed-By: ${UBUNTU_KEY}\n`).join('')
    for (const [label, etc] of [
      ['混了別家金鑰的段', { ...RUNNER, 'sources.list.d/ubuntu.sources': mixedSources }],
      ['沒寫 Signed-By', { ...RUNNER, 'sources.list.d/ubuntu.sources': unsignedSources }],
      ['只有 .list', { 'sources.list.d/microsoft-prod.list': MICROSOFT_LIST }],
    ]) {
      const r = run({ script: film, etc, bin: filmBin })
      assert.equal(r.status, 1, `${label}:${r.stderr}`)
      assert.match(r.stderr, /沒有每一段都由 Ubuntu 套件庫金鑰簽章的 \.sources 檔/, label)
      assert.doesNotMatch(r.stderr, /INSTRUMENT-FAIL/, `${label}:映像設定的問題重跑也一樣,不是 INSTRUMENT-FAIL`)
      assert.deepEqual(r.calls, [], `${label}:apt-get 一次都沒叫`)
    }

    // ── Playwright --with-deps(現行 setup:playwright 叫的 node <…>/playwright/cli.js install --with-deps chromium)──
    // 修前:之前沒有設定 → Playwright 的 apt-get update 讀到 403 的來源就紅。修後:playwright-deps 寫 apt.conf.d,
    // 它自己的 install-deps 與後面的 --with-deps 都只讀 Ubuntu 的來源;runner 走 sudo 寫設定檔,容器(root、沒有 sudo)直接寫
    const PLAYWRIGHT_WITH_DEPS = 'node node_modules/playwright/cli.js install --with-deps chromium\n'
    for (const [label, etc, forbidden, uid, uris] of [
      ['runner', RUNNER, 'packages.microsoft.com', '1001', `${MIRRORS} ${MIRRORS}`],
      ['容器', CONTAINER, 'deb.nodesource.com', '0', `${UBUNTU_ARCHIVE} ${UBUNTU_SECURITY}`],
    ]) {
      const before = run({ script: PLAYWRIGHT_WITH_DEPS, etc, forbidden, uid })
      assert.equal(before.status, 1, `${label} 修前應紅:${before.stderr}`)
      assert.match(before.stderr, new RegExp(`${forbidden.replace(/\./g, '\\.')}.*403 {2}Forbidden`))
      assert.match(before.stderr, /Installation process exited with code: 100/)
      const after = run({ script: `${deps}${PLAYWRIGHT_WITH_DEPS}`, etc, forbidden, uid })
      assert.equal(after.status, 0, `${label} 修後應綠:${after.stderr}`)
      assert.deepEqual(after.calls, [`update ${uris}`, `install ${uris}`, `update ${uris}`, `install ${uris}`], `${label}:install-deps 與後面的 --with-deps 都只讀 Ubuntu 的來源`)
      assert.match(after.conf ?? '', /^Dir::Etc::sourcelist "\/dev\/null";\nDir::Etc::sourceparts ".*\/apt-ubuntu-only";\n$/, `${label}:apt.conf.d 設定檔`)
    }
    // 對照組:設定檔沒寫進值 / 只寫 sourceparts 沒寫 sourcelist → 讀回兩個值抓到、紅,apt 一次都沒叫(不讓 Playwright 照樣讀全部來源)
    for (const [label, body, expected] of [
      ['設定檔是空的', "const body = ''", /^✗ apt 沒採用 .*Dir::Etc::sourcelist = \/\S*\/sources\.list、Dir::Etc::sourceparts = \/\S*\/sources\.list\.d\/\)/m],
      ['只寫 sourceparts', 'const body = `Dir::Etc::sourceparts "${only}";\\n`', /^✗ apt 沒採用 .*Dir::Etc::sourcelist = \/\S*\/sources\.list、Dir::Etc::sourceparts = \/\S*\/apt-ubuntu-only\/\)/m],
    ]) {
      const r = run({ script: deps, etc: RUNNER, repo: mutant('const body = ', body), forbidden: 'packages.microsoft.com' })
      assert.equal(r.status, 1, `${label}:${r.stderr}`)
      assert.match(r.stderr, expected, label)
      assert.deepEqual(r.calls, [], `${label}:apt 一次都沒叫`)
    }
    // Ubuntu 套件庫連不到 → 印 INSTRUMENT-FAIL。這一步只在 ci.yml 以外的 workflow:rerun 只收 ci.yml,這裡只是標明儀器失效、要人手重跑
    for (const down of ['update', 'install']) {
      const r = run({ script: deps, etc: RUNNER, down })
      assert.equal(r.status, 1, `${down}:${r.stderr}`)
      assert.match(r.stderr, /^✗ INSTRUMENT-FAIL:Playwright 沒能從 Ubuntu 套件庫裝上 /m)
    }
    const rerunPaths = [...String(rerunDecide.if).matchAll(/workflow_run\.path == '([^']+)'/g)].map((m) => m[1])
    assert.deepEqual(rerunPaths, ['.github/workflows/ci.yml'], '對照組失效:ci-instrument-rerun 收的 workflow 變了(下面兩條與那支腳本檔頭「只有 ci.yml 的步驟交 rerun」要跟著改)')
    for (const { file, jobId } of [...scan.guards, ...scan.installs.filter((site) => site.file !== 'ci.yml')]) {
      assert.ok(!rerunPaths.includes(`.github/workflows/${file}`), `${file} ${jobId}:不在 rerun 的範圍,INSTRUMENT-FAIL 只是標明、要人手重跑`)
    }
    assert.deepEqual(scan.installs.filter((site) => site.file === 'ci.yml').map((site) => site.jobId).sort(), ['container-closed-git', 'verify-browser-film'], 'ci.yml 裡交 rerun 的就是上面實跑判過的兩步')
    // 沒有 Ubuntu 簽章來源 → 紅、不印 INSTRUMENT-FAIL、不寫設定檔、apt 沒被叫
    const noUbuntu = run({ script: deps, etc: { 'sources.list.d/microsoft-prod.list': MICROSOFT_LIST } })
    assert.equal(noUbuntu.status, 1, noUbuntu.stderr)
    assert.doesNotMatch(noUbuntu.stderr, /INSTRUMENT-FAIL/)
    assert.equal(noUbuntu.conf, null)
    assert.deepEqual(noUbuntu.calls, [])
    // 同一個 job 先 playwright-deps、再 install:沿用前面那份(不拿它自己覆寫自己),install 照樣只讀 Ubuntu 的來源;那份被塞進別的來源 → 紅
    const installJq = `${aptGuardLine('install')} jq\n`
    const reuse = run({ script: `${deps}${installJq}`, etc: RUNNER, forbidden: 'packages.microsoft.com' })
    assert.equal(reuse.status, 0, reuse.stderr)
    assert.match(reuse.stdout, /^· apt 已經只讀這些來源.*:ubuntu\.sources$/m)
    assert.deepEqual(reuse.calls, ['update', 'install', 'update', 'install'].map((cmd) => `${cmd} ${MIRRORS} ${MIRRORS}`))
    const tampered = run({ script: `${deps}cp "$FAKE_APT_ETC/sources.list.d/microsoft-prod.list" "$RUNNER_TEMP/apt-ubuntu-only/"\n${installJq}`, etc: RUNNER, forbidden: 'packages.microsoft.com' })
    assert.equal(tampered.status, 1, tampered.stderr)
    assert.match(tampered.stderr, /^✗ apt 已指到 .*microsoft-prod\.list —— 不放行$/m)
    assert.equal(tampered.calls.length, 2, '只有前面 playwright-deps 那兩次;install 一次都沒叫')
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

test('Pages deployment binds and reads back the exact Storybook source', () => {
  const source = readWorkflow('deploy-storybook.yml')
  const workflow = parseWorkflowSemantics(source)
  assert.deepEqual(Object.keys(workflow.on), ['workflow_run'])
  assert.deepEqual(workflow.on.workflow_run.workflows, ['CI'])
  assert.deepEqual(workflow.on.workflow_run.types, ['completed'])
  assert.equal(workflow.jobs['deploy-pages'].needs, 'build-pages')
  assert.equal(workflow.jobs['deploy-pages'].timeoutMinutes, 15)
  for (const evidence of [
    'storybook-static/deployment.json',
    'needs.build-pages.outputs.source_sha',
    '$base_url/deployment.json?$cache_key',
    '$base_url/index.json?$cache_key',
    '$base_url/iframe.html?id=$story_id&viewMode=story&source=$EXPECTED_SHA',
    "cache_key=\"source=$EXPECTED_SHA&attempt=$attempt\"",
  ]) assert.ok(source.includes(evidence), `Pages readback evidence is missing:${evidence}`)
  assert.match(source, /jq -er '\.sourceSha'/)
  assert.match(source, /select\(\.type == \"story\"\)/)
  assert.match(source, /test "\$SOURCE_SHA" = "\$current_main_sha"/)
  const build = workflow.jobs['build-pages']
  const stepNames = build.steps.map(step => step.name).filter(Boolean)
  assert.ok(stepNames.indexOf('Rebuild exact Storybook') < stepNames.indexOf('Refuse a stale artifact before upload'))
  assert.ok(stepNames.indexOf('Refuse a stale artifact before upload') < stepNames.indexOf('Upload Pages artifact'))
})

// A26b(2026-11-17):PR 的 CI 只因 INSTRUMENT-FAIL 紅時自動重跑一次。這一條測四件事:(1) 觸發、權限與信任邊界的形狀;
// (2) fan-in 名稱與 ci.yml / required check 同一個字串(改名就紅,不讓它靜默變成「每次都擋」);
// (3) 「判」是純函式:它的**原文**拿夾具檔(jobs.tsv + logs/<id>.log)跑判定表,兩面都要成立 ——
//     該重跑的(edges0 那一筆的形狀、標記被色碼切開)判 true;腳本回顯裡的字面、前一步印過、逾時、產品紅、只有 fan-in 紅、日誌讀不到 → false;
//     沒有 job 清單 → 步驟本身紅;
// (4) BL-280(2026-12-06):「讀 → 判」整條接在**照真實工具行為做的**假 gh / 假 curl 上跑(那個值是誰算的一起測,M37)。
//     舊的假 gh 不管輸出裡有沒有 ESC 都照吐,所以舊寫法 `gh api …/logs` 在這裡一直綠、在 CI 上從 2026-11-30 起 54 次全紅。
//     現在的假 gh 照 run 47617050129 的原話拒絕輸出含 ESC 的內容;對照組:舊寫法在同一個假 gh 下紅、訊息逐字相同。
test('CI instrument-fail rerun:只在 PR 或 main push 的第 1 次嘗試、每個失敗步驟都印 INSTRUMENT-FAIL 時重跑一次,權限封閉、不跑 PR 的程式', async () => {
  const source = readWorkflow('ci-instrument-rerun.yml')
  const workflow = parseWorkflowSemantics(source)
  const raw = loadYaml(source)
  assert.deepEqual(Object.keys(workflow.on), ['workflow_run'])
  assert.deepEqual(workflow.on.workflow_run.workflows, ['CI'])
  assert.deepEqual(workflow.on.workflow_run.types, ['completed'])
  assert.deepEqual(workflow.permissions, {}, '頂層不給任何權限')
  assert.deepEqual(Object.keys(workflow.jobs).sort(), ['decide', 'rerun'])
  const { decide, rerun } = workflow.jobs
  assert.deepEqual(decide.permissions, { actions: 'read' }, '讀日誌的 job 只能讀')
  assert.deepEqual(rerun.permissions, { actions: 'write' }, '按重跑的 job 只有 actions: write')
  assert.equal(rerun.needs, 'decide')
  assert.equal(rerun.if, "needs.decide.outputs.rerun == 'true'")
  for (const condition of [
    "github.event.workflow_run.event == 'pull_request'",
    "(github.event.workflow_run.event == 'push' && github.event.workflow_run.head_branch == 'main')",
    "github.event.workflow_run.conclusion == 'failure'",
    'github.event.workflow_run.run_attempt == 1',
    "github.event.workflow_run.path == '.github/workflows/ci.yml'",
  ]) assert.ok(decide.if.includes(condition), `decide 的 if 缺條件:${condition}`)
  for (const [id, job] of Object.entries(workflow.jobs)) {
    assert.ok(job.steps.every(step => step.uses === null), `${id}:不得用任何 action(包含 checkout)—— 不碰 PR 的程式`)
  }
  // BL-528:head_branch 只准出現在 decide 的 if、跟字面 'main' 比一次(main push 那一輪;GitHub 運算式求值,不進 shell);註解行不算
  const codeLines = source.split('\n').filter(line => !/^\s*#/.test(line)).join('\n')
  const mainBranchClause = "github.event.workflow_run.head_branch == 'main'"
  assert.equal(codeLines.split(mainBranchClause).length - 1, 1, 'head_branch 只准在 decide 的 if 跟字面 main 比一次')
  assert.ok(decide.if.includes(mainBranchClause), 'head_branch 那一次要在 decide 的 if 裡')
  assert.doesNotMatch(codeLines.replace(mainBranchClause, ''), /\bsecrets\.|actions\/checkout|head_sha|head_branch|pull_requests/, '不讀 secret、不簽出、不把 PR 控制的欄位帶進來')
  // fan-in 名稱 = ci.yml `verify` 的 name = required check context(三處同一個字串);decide 只在 job 層宣告一次,「讀」「判」共用
  const ci = parseWorkflowSemantics(readWorkflow('ci.yml'))
  const desired = JSON.parse(readFileSync(resolve(ROOT, 'infra/governance/desired/github.json'), 'utf8'))
  const fanIn = raw.jobs.decide.env.FAN_IN_JOB
  assert.equal(fanIn, ci.jobs.verify.name, 'FAN_IN_JOB 必須等於 ci.yml verify 的 name')
  assert.ok(desired.profiles['design-system-authority'].requiredChecks.some(check => check.context === fanIn), 'FAN_IN_JOB 必須是 required check 的 context')
  // BL-340 選項 B:第二個 fan-in = full-suite 全套那一輪的名字(= 名字常數)
  const fullSuiteFanIn = raw.jobs.decide.env.FULL_SUITE_JOB
  assert.equal(fullSuiteFanIn, FULL_SUITE_CHECK_NAME, 'FULL_SUITE_JOB 必須等於 scripts/lib/ci-full-suite.mjs 的 FULL_SUITE_CHECK_NAME')
  // BL-403:同一個 job 依 mode 分流的另一個名字(依改動那一輪)也是 fan-in —— 兩個名字都只住 scripts/lib/ci-full-suite.mjs
  const selectiveFanIn = raw.jobs.decide.env.FULL_SUITE_SELECTIVE_JOB
  assert.equal(selectiveFanIn, FULL_SUITE_SELECTIVE_NAME, 'FULL_SUITE_SELECTIVE_JOB 必須等於 scripts/lib/ci-full-suite.mjs 的 FULL_SUITE_SELECTIVE_NAME')
  assert.ok(ci.jobs['full-suite'].name.includes(selectiveFanIn) && ci.jobs['full-suite'].name.includes(fullSuiteFanIn), 'ci.yml full-suite 的 name 運算式要同時含兩個 fan-in 名字(依 mode 分流)')
  // decide = 兩步:「讀」(唯一拿 token、唯一連網)→「判」(純函式,id: judge,job 的 output 來自它)
  assert.equal(raw.jobs.decide.steps.length, 2, 'decide 只有「讀」「判」兩步')
  const [fetchStep, judgeStep] = raw.jobs.decide.steps
  assert.equal(judgeStep.id, 'judge')
  assert.equal(raw.jobs.decide.outputs.rerun, '${{ steps.judge.outputs.rerun }}')
  assert.deepEqual(Object.keys(fetchStep.env).sort(), ['GH_TOKEN', 'REPO', 'RUN_ID'])
  assert.equal(judgeStep.env ?? null, null, '「判」不拿任何 env(token 只在「讀」)')
  const fetchRun = fetchStep.run
  const judgeRun = judgeStep.run
  assert.doesNotMatch(judgeRun, /\bgh\s|\bcurl\s|GH_TOKEN|https?:\/\//, '「判」不連網、不碰 token —— 它是純函式')
  assert.doesNotMatch(fetchRun, /\bgh api\b[^\n]*\/logs/, 'BL-280:日誌不得用 gh api 讀(每份日誌都有色碼,gh 會拒絕輸出)')
  const curlCalls = fetchRun.split('\n').filter(line => /\bcurl\s/.test(line) && !/^\s*#/.test(line))
  assert.equal(curlCalls.length, 1, '對照組失效:「讀」找不到讀日誌的 curl(改寫了?這條斷言要跟著改)')
  assert.match(curlCalls[0], /\s--retry [1-9]\d*\s/, '讀日誌的 curl 必須帶 --retry')
  assert.match(curlCalls[0], /\s--max-time [1-9]\d*\s/, '讀日誌的 curl 必須帶 --max-time')
  const rerunRun = raw.jobs.rerun.steps[0].run
  assert.ok(rerunRun.indexOf('run_attempt') >= 0 && rerunRun.indexOf('run_attempt') < rerunRun.indexOf('rerun-failed-jobs'), '按重跑之前必須再讀一次嘗試數')

  const ESCAPE_REFUSAL = 'the response contains terminal escape sequences; pass --allow-escape-sequences to output it anyway'
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'ci-instrument-rerun-')))
  try {
    const bin = join(base, 'bin')
    mkdirSync(bin)
    // 假 gh,照 runner 上 gh(2.97 起)的行為做:要印的內容含 ESC、又沒帶 --allow-escape-sequences → 印 run 47617050129 的原話、exit 1。
    // job 清單用真 jq 套 workflow 裡的 --jq 運算式(gh 內建的 gojq 與 jq 對 explode / implode / @tsv 同義);日誌照 id 吐;run 狀態用真 jq;POST 只記帳
    writeFileSync(join(bin, 'gh'), [
      '#!/bin/bash',
      'echo "$*" >> "$FAKE_GH/calls"',
      '[ "$1" = api ] || exit 9; shift',
      'expr=""; path=""; method=GET; allow=0',
      'while [ $# -gt 0 ]; do case "$1" in --paginate) ;; --allow-escape-sequences) allow=1 ;; --jq) shift; expr="$1" ;; --method) shift; method="$1" ;; *) path="$1" ;; esac; shift; done',
      'out="$FAKE_GH/gh-out.$$"',
      'case "$method $path" in',
      // 一頁幾筆照 ci-full-suite.mjs 的 JOBS_PER_PAGE;別的筆數(100 筆時一百多個 job 的那一輪 GitHub 固定回 502)在這裡就是「unexpected」
      `  "GET repos/o/r/actions/runs/123/attempts/1/jobs?per_page=${JOBS_PER_PAGE}") jq -r "$expr" < "$FAKE_GH/jobs.json" > "$out" ;;`,
      '  "GET repos/o/r/actions/jobs/"*/logs) id="${path#repos/o/r/actions/jobs/}"; cat "$FAKE_GH/logs/${id%/logs}.log" > "$out" 2>/dev/null || : > "$out" ;;',
      '  "GET repos/o/r/actions/runs/123") jq -r "$expr" < "$FAKE_GH/run.json" > "$out" ;;',
      '  "POST repos/o/r/actions/runs/123/rerun-failed-jobs") echo "{}" > "$out" ;;',
      '  *) echo "unexpected gh $method $path" >&2; exit 9 ;;',
      'esac',
      `if [ "$allow" = 0 ] && LC_ALL=C grep -q "$(printf '\\033')" "$out"; then echo '${ESCAPE_REFUSAL}' >&2; exit 1; fi`,
      'cat "$out"',
      '',
    ].join('\n'))
    // 假 curl:只代「讀 job 日誌」這一個端點(真 curl 原樣寫出位元組,不管色碼);有夾具 → 寫到 -o、-w 印 200;沒有 → 404。
    // 只記「有沒有帶 Authorization」,不記 token 本身
    writeFileSync(join(bin, 'curl'), [
      '#!/bin/bash',
      'out=""; fmt=""; url=""; auth=no',
      'while [ $# -gt 0 ]; do case "$1" in -o) shift; out="$1" ;; -w) shift; fmt="$1" ;; -H) shift; case "$1" in "Authorization: Bearer "?*) auth=yes ;; esac ;; --retry|--retry-delay|--max-time) shift ;; -*) ;; *) url="$1" ;; esac; shift; done',
      'echo "curl $url auth=$auth" >> "$FAKE_GH/calls"',
      'case "$url" in',
      '  https://api.github.com/repos/o/r/actions/jobs/*/logs) id="${url#https://api.github.com/repos/o/r/actions/jobs/}"; id="${id%/logs}" ;;',
      '  *) echo "unexpected curl $url" >&2; exit 9 ;;',
      'esac',
      'if [ -f "$FAKE_GH/logs/$id.log" ]; then cat "$FAKE_GH/logs/$id.log" > "$out"; code=200; else echo \'{"message":"Not Found"}\' > "$out"; code=404; fi',
      '[ "$fmt" = "%{http_code}" ] && printf "%s" "$code"',
      'exit 0',
      '',
    ].join('\n'))
    chmodSync(join(bin, 'gh'), 0o755)
    chmodSync(join(bin, 'curl'), 0o755)
    let n = 0
    // 依序跑一個或多個步驟原文(同一個 RUNNER_TEMP / GITHUB_OUTPUT;前一步紅就停,跟 GitHub 一樣)
    const runSteps = (scripts, { jobs = null, logs = {}, run = null, tsv = null } = {}) => {
      const dir = join(base, `case-${n++}`)
      mkdirSync(join(dir, 'logs'), { recursive: true })
      if (jobs) writeFileSync(join(dir, 'jobs.json'), JSON.stringify({ total_count: jobs.length, jobs }))
      for (const [id, text] of Object.entries(logs)) writeFileSync(join(dir, 'logs', `${id}.log`), text)
      if (run) writeFileSync(join(dir, 'run.json'), JSON.stringify(run))
      // 只測「判」時,直接把「讀」該寫出的檔放好(純函式的輸入)
      if (tsv !== null) {
        const work = join(dir, 'ci-instrument-rerun')
        mkdirSync(join(work, 'logs'), { recursive: true })
        writeFileSync(join(work, 'jobs.tsv'), tsv)
        for (const [id, text] of Object.entries(logs)) writeFileSync(join(work, 'logs', `${id}.log`), text)
      }
      writeFileSync(join(dir, 'out'), '')
      let r = null
      for (const [i, script] of scripts.entries()) {
        writeFileSync(join(dir, `step-${i}.sh`), script)
        // 靜態的 '--' 在腳本路徑之前:bash 不再把後面當選項(-c 進不來),argv 可審查(harness-source-inventory 的 POSIX 分隔規則;同檔 :487 / :947 同寫法)
        r = spawnSync('bash', ['--', join(dir, `step-${i}.sh`)], {
          encoding: 'utf8',
          env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, FAKE_GH: dir, GH_TOKEN: 'fake-token-for-fixture', REPO: 'o/r', RUN_ID: '123', FAN_IN_JOB: fanIn, FULL_SUITE_JOB: fullSuiteFanIn, FULL_SUITE_SELECTIVE_JOB: selectiveFanIn, RUNNER_TEMP: dir, GITHUB_OUTPUT: join(dir, 'out') },
        })
        if (r.status !== 0) break
      }
      const calls = (() => { try { return readFileSync(join(dir, 'calls'), 'utf8') } catch { return '' } })()
      return { ...r, output: readFileSync(join(dir, 'out'), 'utf8'), calls }
    }
    const runStep = (script, opts) => runSteps([script], opts)
    const T = '2026-11-16T21:27:06.6445734Z '
    const ESC = '\u001b'
    // 一個 job 的日誌,照真實日誌的形狀:開頭 UTF-8 BOM;每一步 = GitHub 回顯的 Run 區塊(腳本原文在裡面,每行帶 ESC[36;1m —— 所以每份日誌都含 ESC)
    // + 步驟自己的輸出(+ 失敗時的 exit code 行)
    const step = (script, output, code = null) => [
      `${T}##[group]Run ${script.split('\n')[0]}`, ...script.split('\n').map(line => `${T}${ESC}[36;1m${line}${ESC}[0m`), `${T}##[endgroup]`,
      ...output.map(line => `${T}${line}`), ...(code === null ? [] : [`${T}##[error]Process completed with exit code ${code}.`]),
    ]
    const logOf = (...steps) => `﻿${steps.flat().join('\n')}\n`
    const gate = 'node scripts/gates/browser/layout-body-edges-invariant.mjs --shard="$SHARD"\n# 儀器失效(INSTRUMENT-FAIL、exit 2)不是產品裁決'
    const instrumentOut = ['✗ INSTRUMENT-FAIL story「design-system-components-agentpanel-展示--decision-card-errors @lg」沒有量到 —— Storybook 顯示錯誤頁', '✗ layout-body-edges:儀器失效 —— 這次沒有量完(exit 2)']
    // 同一句標記被色碼切開(閘自己上色時會長這樣):去色碼後才認得到
    const splitColoredOut = [`${ESC}[31m✗ ${ESC}[1mINSTRUMENT${ESC}[22m-FAIL${ESC}[39m 這次沒量到 —— Storybook 起不來`]
    const productOut = ['✗ dialog @md 底 48,應 16', '✗ layout-body-edges:1084 則 story 裡有容器的底距不照規則 4']
    const job = (id, conclusion, name) => ({ id, conclusion, name })
    const ok = (id, name) => job(id, 'success', name)
    const fanInFail = job(99, 'failure', fanIn)
    const tsvOf = (...jobs) => jobs.map(j => `${j.id}\t${j.conclusion}\t${j.name}\n`).join('')
    const verdict = (r) => r.output.trim()
    const judge = (jobs, logs = {}) => runStep(judgeRun, { tsv: tsvOf(...jobs), logs })

    // ── (3) 「判」的判定表(純函式:輸入是檔,輸出是 rerun=)──
    const edges0Jobs = [ok(1, 'Verify static(tsc + tests + build)'), job(2, 'failure', 'Verify browser(layout edges) (0/2)'), ok(3, 'Verify browser(layout edges) (1/2)'), fanInFail]
    const edges0Logs = { 2: logOf(step('npm run build-storybook', ['built']), step(gate, instrumentOut, 2)) }
    const edges0 = judge(edges0Jobs, edges0Logs)
    assert.equal(edges0.status, 0, edges0.stderr)
    assert.equal(verdict(edges0), 'rerun=true', `edges0 形狀應重跑:${edges0.stdout}`)
    // 該重跑:標記被色碼切開
    const colored = judge([job(2, 'failure', 'A'), fanInFail], { 2: logOf(step(gate, splitColoredOut, 2)) })
    assert.equal(verdict(colored), 'rerun=true', `標記被色碼切開也要認得到(先去色碼再判):${colored.stdout}`)
    // 對照組:拿掉去色碼那一行,同一份日誌就認不到 —— 證明是那一行在起作用,不是巧合
    const stripLine = '{ gsub(esc "\\\\[[0-9;?]*[ -/]*[@-~]", ""); gsub(esc, "") }\n'
    assert.ok(judgeRun.includes(stripLine), '對照組失效:「判」裡找不到去色碼那一行(改寫了?這條要跟著改)')
    const noStrip = runStep(judgeRun.replace(stripLine, ''), { tsv: tsvOf(job(2, 'failure', 'A'), fanInFail), logs: { 2: logOf(step(gate, splitColoredOut, 2)) } })
    assert.equal(verdict(noStrip), 'rerun=false', '對照組:不去色碼時被切開的標記認不到')
    // 不該重跑:帶色碼、沒有標記(產品紅)
    assert.equal(verdict(judge([job(2, 'failure', 'A'), fanInFail], { 2: logOf(step(gate, [`${ESC}[31m✗ dialog @md 底 48,應 16${ESC}[39m`], 1)) })), 'rerun=false', '帶色碼但沒有標記 = 產品紅,不重跑')
    // 不該重跑:標記只出現在 GitHub 回顯的腳本裡(產品紅)
    assert.equal(verdict(judge([job(2, 'failure', 'Verify browser(layout edges) (0/2)'), fanInFail], { 2: logOf(step(gate, productOut, 1)) })), 'rerun=false', '腳本回顯裡的 INSTRUMENT-FAIL 字面不算 —— 否則產品紅燈也會被重跑')
    // 不該重跑:前一步印過(A26 冷卻後重量成功),真正失敗的是後一步的產品裁決
    assert.equal(verdict(judge([job(2, 'failure', 'Verify browser(datatable perception)'), fanInFail], { 2: logOf(step('node scripts/a.mjs', ['✗ INSTRUMENT-FAIL:第 1 輪全部作廢', '✓ 冷卻後重量通過']), step('node scripts/b.mjs', productOut, 1)) })), 'rerun=false', '標記要在失敗的那一步自己的輸出裡')
    // 不該重跑:同一步前面通過的自測行提到 INSTRUMENT-FAIL(在描述對照組),真正紅的是產品裁決 ——
    // 真實資料試跑(2026-12-06,38 個失敗的 PR run)抓到的形狀:46650663010 / 46623005978 的 Verify static 紅在缺 @gate-contract
    const passLines = ['  ✓ 必過 check 指向不存在的 workflow → INSTRUMENT-FAIL exit 2(有無 --check 都一樣)', `${ESC}[32m✅ consumer a11y debt list:掃描不完整 → INSTRUMENT-FAIL 且拒寫${ESC}[39m`, '✔ 判 INSTRUMENT-FAIL 的那一格 (2.1ms)', 'ok 3 - 掃描母體 0 個檔 → INSTRUMENT-FAIL']
    const passMention = { 2: logOf(step('npm run test:release-consent', [...passLines, '  scripts/x-invariant.mjs(ci.yml 直接呼叫)—— 沒有 @gate-contract 宣告'], 1)) }
    const staticJobs = [job(2, 'failure', 'Verify static(tsc + tests + build)'), fanInFail]
    assert.equal(verdict(judge(staticJobs, passMention)), 'rerun=false', '通過的測試行提到 INSTRUMENT-FAIL 不算宣告 —— 否則產品紅燈也會被重跑')
    assert.equal(verdict(judge(staticJobs, { 2: logOf(step('node scripts/gate.mjs', [...passLines, '✗ INSTRUMENT-FAIL:story 開不起來'], 2)) })), 'rerun=true', '同一步裡真正的宣告行(✗ INSTRUMENT-FAIL)照算')
    // 對照組:拿掉「通過行不算」那一段,同一份日誌就判成該重跑 —— 證明是那一段在起作用
    const passFilter = 'if (body !~ /^(✓|✅|✔|ok )/) hit = part = 1'
    assert.ok(judgeRun.includes(passFilter), '對照組失效:「判」裡找不到「通過行不算」那一段(改寫了?這條要跟著改)')
    assert.equal(verdict(runStep(judgeRun.replace(passFilter, 'hit = part = 1'), { tsv: tsvOf(...staticJobs), logs: passMention })), 'rerun=true', '對照組:不排除通過行時,舊規則會把這一筆判成該重跑')
    // 不該重跑:一個帶標記、另一個是產品紅 / 逾時(cancelled)
    assert.equal(verdict(judge([job(2, 'failure', 'A'), job(3, 'failure', 'B'), fanInFail], { 2: logOf(step(gate, instrumentOut, 2)), 3: logOf(step('node scripts/b.mjs', productOut, 1)) })), 'rerun=false', '每一個失敗 job 都要帶標記')
    assert.equal(verdict(judge([job(2, 'failure', 'A'), job(3, 'cancelled', 'B'), fanInFail], { 2: logOf(step(gate, instrumentOut, 2)) })), 'rerun=false', '逾時 / 取消不是量具說它沒量到')
    // 0.1.0-beta.168 wp21:感知閘「N 次都碰到擷取送幀缺口(不是表格)」是儀器自己宣告「不是被測物」(work-process.md「本機檢查」量不到 ≠ 通過);
    // 帶 INSTRUMENT-FAIL 這裡才判重跑 —— rerun-failed-jobs 在另一台 runner 再量一次,判準不動,再紅照樣紅。那一句取自閘的原始碼(誰算的一起測,M37)。
    // 錨:commit 804ebda2c 記的 5 支 run(50282532561 等)逐字同一句、datatable-handles (a) 片紅,舊句沒有標記 → rerun 不接
    const gapLine = readFileSync(resolve(ROOT, 'scripts/gates/browser/data-table-scroll-perception.mjs'), 'utf8').split('\n').find((line) => /else if \(captureGap\)/.test(line))
    const gapTemplate = /console\.log\(`([^`]*)`\)/.exec(gapLine ?? '')?.[1]
    assert.ok(gapTemplate, '對照組失效:感知閘找不到「送幀缺口」最後那一句')
    const gapOut = gapTemplate.replace(/\$\{[^}]*\}/g, '5')
    const perceptionStep = 'node scripts/gates/browser/data-table-scroll-perception.mjs --dpr=$dpr --peak=4500 --profile=bursts --assert=on --latency-assert=$LAT --out=tmp/datatable-content-bursts-$dpr'
    const handlesA = job(2, 'failure', 'Verify browser(DataTable handles + dpr1 perception) (a)')
    assert.equal(verdict(judge([handlesA, fanInFail], { 2: logOf(step(perceptionStep, [gapOut], 1)) })), 'rerun=true', `送幀缺口那一句要帶 INSTRUMENT-FAIL(換一台 runner 重量):${gapOut}`)
    assert.equal(verdict(judge([handlesA, fanInFail], { 2: logOf(step(perceptionStep, [gapOut.replace(/INSTRUMENT-FAIL:?/, '')], 1)) })), 'rerun=false', '對照組:拿掉標記(= 修前那一句)→ 不重跑')
    // BL-340 選項 B:全套那一輪上游帶標記紅,Verify 與 Full suite 兩個 fan-in 都跟著紅 —— 兩個都是衍生的,照樣重跑;只有兩個 fan-in 紅不重跑
    const fullSuiteFail = job(98, 'failure', fullSuiteFanIn)
    const edges0Full = judge([...edges0Jobs, fullSuiteFail], edges0Logs)
    assert.equal(verdict(edges0Full), 'rerun=true', `全套那一輪:上游帶標記、兩個 fan-in 都紅 → 重跑:${edges0Full.stdout}`)
    assert.equal(verdict(judge([ok(1, 'A'), fanInFail, fullSuiteFail])), 'rerun=false', '只有兩個 fan-in 紅不重跑')
    // 對照組:「判」不認得 FULL_SUITE_JOB 時,同一份輸入就判成不重跑(Full suite 被當成沒帶標記的產品紅)—— 證明是那一段在起作用
    const fullSuiteClause = ' || [ "$name" = "$FULL_SUITE_JOB" ]'
    assert.ok(judgeRun.includes(fullSuiteClause), '對照組失效:「判」裡找不到認 FULL_SUITE_JOB 的那一段')
    assert.equal(verdict(runStep(judgeRun.replace(fullSuiteClause, ''), { tsv: tsvOf(...edges0Jobs, fullSuiteFail), logs: edges0Logs })), 'rerun=false', '對照組:不認 Full suite 是 fan-in 時,全套那一輪的 INSTRUMENT-FAIL 就不會自動重跑')
    // BL-403:依改動那一輪 Full suite 叫另一個名字,同樣只彙整上游 —— 上游帶標記時照樣重跑;只有它紅不重跑;對照組:不認它是 fan-in 就判成不重跑
    const selectiveFail = job(97, 'failure', selectiveFanIn)
    assert.equal(verdict(judge([...edges0Jobs, selectiveFail], edges0Logs)), 'rerun=true', '依改動那一輪:上游帶標記、Verify 與 Full suite(依改動)都紅 → 重跑')
    assert.equal(verdict(judge([ok(1, 'A'), fanInFail, selectiveFail])), 'rerun=false', '只有 fan-in(含依改動那一輪的 Full suite)紅不重跑')
    const selectiveClause = ' || [ "$name" = "$FULL_SUITE_SELECTIVE_JOB" ]'
    assert.ok(judgeRun.includes(selectiveClause), '對照組失效:「判」裡找不到認 FULL_SUITE_SELECTIVE_JOB 的那一段')
    assert.equal(verdict(runStep(judgeRun.replace(selectiveClause, ''), { tsv: tsvOf(...edges0Jobs, selectiveFail), logs: edges0Logs })), 'rerun=false', '對照組:不認依改動那一輪的 Full suite 是 fan-in 時就不重跑')
    // BL-1506:同一步同時跑幾支 —— 每一支紅的都要自己宣告過。輸出由 ci-parallel-lines 真的跑出來(格式改了這裡會紅)
    const say = (lines, code) => `node -e 'console.log(${JSON.stringify(lines.join('\n'))});process.exit(${code})'`
    const parallelLog = async (...parts) => {
      let printed = ''
      const script = `# ci-parallel: 2\n${parts.map(([lines, code]) => say(lines, code)).join('\n')}\n`
      const code = await runParallelScript(script, { shellArgs: ['--noprofile', '--norc', '-eo', 'pipefail'], write: (text) => { printed += text } })
      return { 2: logOf(step(script, printed.split('\n'), code)) }
    }
    const parallelJobs = [job(2, 'failure', 'Verify browser(DataTable handles + dpr1 perception) (b)'), fanInFail]
    const green = [['✗ 弄壞的那一版紅了,對', '✓ 全過'], 0]
    const mixedParallel = await parallelLog([productOut, 1], green, [instrumentOut, 2])
    assert.equal(verdict(judge(parallelJobs, await parallelLog(green, [instrumentOut, 2], [instrumentOut, 1]))), 'rerun=true', '紅的每一支都宣告沒量到 → 照樣重跑(綠的那一支印 ✗ 不算)')
    assert.equal(verdict(judge(parallelJobs, mixedParallel)), 'rerun=false', '一支沒量到、另一支是產品紅 → 不重跑')
    assert.equal(verdict(judge(parallelJobs, await parallelLog([instrumentOut, 2], [productOut, 1]))), 'rerun=false', '前後次序對調也一樣')
    // 綠的那一支提到標記,不能替後面紅的那一支作保
    assert.equal(verdict(judge(parallelJobs, await parallelLog([instrumentOut, 0], [productOut, 1]))), 'rerun=false', '別支的宣告不算')
    // 對照組:只看整步時,同一份日誌就判成該重跑
    const partClause = '&& !part) unmarked = 1'
    assert.ok(judgeRun.includes(partClause), '對照組失效:「判」裡找不到逐支看的那一段')
    // 崩掉的那一支沒有任何 ✗ 開頭的行:靠的就是逐支看(有 ✗ 的由下面「還有別的紅」那一段擋)
    const crashedParallel = await parallelLog([['TypeError: Cannot read properties of null'], 1], [instrumentOut, 2])
    assert.equal(verdict(judge(parallelJobs, crashedParallel)), 'rerun=false', '一支沒量到、另一支崩掉 → 不重跑')
    assert.equal(verdict(runStep(judgeRun.replace(partClause, '&& !part) unmarked = 0'), { tsv: tsvOf(...parallelJobs), logs: crashedParallel })), 'rerun=true', '對照組:只看整步時,產品紅會跟著別支的儀器失效一起被重跑')
    // 2026-12-30:有標記還不夠 —— 失敗步驟裡只要有一行紅沒說自己是沒量到,就不重跑。每一列同時驗 awk 與 scripts/lib/product-red-lines.mjs(同一套規則寫兩次)
    const laneRun = (label, code, lines) => ({ label, code, secs: 61, text: `${lines.join('\n')}\n` })
    // 「範圍內最新依賴」一步開十幾趟:行的樣子由那支自己的函式印(改了樣子這裡會紅)
    const laneOut = (...runs) => {
      const failed = runs.filter(r => r.code !== 0)
      return [...runs.map(laneLine), ...failed.flatMap(r => ['', `──── ${r.label} 紅的行 ────`, ...redLines(r.text)]), '', ...laneFailureSummary(failed, runs.length).split('\n')]
    }
    const lanePass = laneRun('tree-view-move-menu-invariant.mjs', 0, ['  ✓ A-row', '✓ 全過'])
    const laneUnmeasured = laneRun('sidebar-drag-invariant.mjs', 1, ['  ✓ A-row', '✗ INSTRUMENT-FAIL story 開不起來'])
    const laneProduct = laneRun('data-table-popover-stack-invariant.mjs --react19-strict', 1, ['  ✓ A-row', '  ✗ B-row 按 Esc 只關最上面一層 | 關了 2 層', '✗ 1 條不符'])
    // 真的日誌的形狀(2026-12-25 run 51862412603、51824891255;2026-12-22 run 51165835121):前面過了的對照組印一串 ✗,最後一支沒量到
    const controls = ['✗ 表頭 一般點擊 / 降冪 → 升冪(兩態:點不回沒排序):期望 title↑ 實得 (無)', '✗ 播報 一欄 / 翻方向:期望 已依 標題 降冪排序 實得 ', '✓ 多重排序:狀態轉移、數字與 9+、長相']
    const gapFail = '✗ INSTRUMENT-FAIL:5 次都碰到擷取送幀缺口:這台機器目前擷取不完整(不是表格);各次最長漏看 157 / 128 / 128 / 126 / 105ms'
    const tail = (code, lines) => [`##[error]結束碼 ${code};以下是這一步輸出的最後 ${lines.length} 行(ci-tail-keep-annotations --shell 代印,全文在該步驟日誌)`, ...lines]
    const mutantTrip = (id, reds, exact) => ['', `── 突變 ${id}:還原成修前 ──`, '  ✓ M-close-at-load 焦點回觸發鈕', ...reds.map((row) => `  ✗ ${row} 弄壞之後不對`), ...(exact ? [`  → 剛好紅了該紅的 ${reds.length} 列`] : [])]
    const mixedTable = [
      ['範圍內最新依賴:一趟沒量到、別趟是產品紅', laneOut(lanePass, laneUnmeasured, laneProduct), false],
      ['範圍內最新依賴:次序對調', laneOut(laneProduct, laneUnmeasured), false],
      ['範圍內最新依賴:紅的每一趟都只是沒量到', laneOut(lanePass, laneUnmeasured), true],
      ['範圍內最新依賴:同一趟裡兩種都有', laneOut(laneRun('x.mjs', 1, ['  ✗ B-row 關了 2 層', '✗ INSTRUMENT-FAIL story 開不起來'])), false],
      ['範圍內最新依賴:逾時沒有標記', laneOut(laneUnmeasured, laneRun('y.mjs', 124, ['✗ 逾時:600 秒內沒有結束'])), false],
      ['一支閘先印產品紅再印沒量到', ['✗ dialog @md 底 48,應 16', '✗ INSTRUMENT-FAIL story 開不起來'], false],
      ['一支閘先印沒量到再印產品紅', ['✗ INSTRUMENT-FAIL story 開不起來', '  ✗ dialog @md 底 48,應 16'], false],
      ['node --test 的失敗', ['✗ INSTRUMENT-FAIL story 開不起來', '✖ 關閉後焦點回到按鈕 (12ms)'], false],
      ['FAIL 開頭', ['FAIL: 把手還在', '✗ INSTRUMENT-FAIL story 開不起來'], false],
      ['node 斷言沒過(AssertionError 開頭)', ['✗ INSTRUMENT-FAIL story 開不起來', 'AssertionError [ERR_ASSERTION]: 底 48,應 16'], false],
      ['TAP 的失敗(not ok 開頭)', ['✗ INSTRUMENT-FAIL story 開不起來', 'not ok 3 - 關閉後焦點回到按鈕'], false],
      ['✘ 開頭', ['✗ INSTRUMENT-FAIL story 開不起來', '  ✘ 關閉後焦點回到按鈕'], false],
      ['標成註解的產品紅', ['##[error]FAIL 把手還在', '✗ INSTRUMENT-FAIL story 開不起來'], false],
      ['兩行都說自己沒量到', ['✗ INSTRUMENT-FAIL story 開不起來', '✗ */捲動:畫面推進的幀距 —— **儀器失效**:沒有參考'], true],
      ['過了的對照組印 ✗、有「前面的都過了」那一行、最後沒量到', [...controls, PASSED_SO_FAR_LINE, gapFail, ...tail(1, [controls[0], PASSED_SO_FAR_LINE, gapFail])], true],
      ['同上,但後面那支也有產品紅', [...controls, PASSED_SO_FAR_LINE, '✗ 殼 12 幀', gapFail], false],
      ['沒有那一行:分不清 ✗ 是誰印的 → 不重跑', [...controls, gapFail], false],
      ['那一行之前宣告過沒量到、後面是產品紅', [gapFail, PASSED_SO_FAR_LINE, '✗ 殼 12 幀'], false],
      ['同時跑:過了的那支印 ✗、紅的那支只有沒量到、結尾代印', ['▶ npm run test:data-table-link-cell', '✗ A1 緩衝不低於 consumer 的 overscan(5) | 得 0 / 99', '⏱ 423 秒,結束碼 0:npm run test:data-table-link-cell', '▶ node scripts/gates/browser/x.mjs', '✗ INSTRUMENT-FAIL 3 趟取樣都不夠', '⏱ 93 秒,結束碼 1:node scripts/gates/browser/x.mjs', '✗ 結束碼 1:node scripts/gates/browser/x.mjs', '✗ INSTRUMENT-FAIL 3 趟取樣都不夠', ...tail(1, ['✗ A1 緩衝不低於 consumer 的 overscan(5) | 得 0 / 99', '✗ 結束碼 1:node scripts/gates/browser/x.mjs'])], true],
      ['同時跑:紅的那一支自己兩種都有', ['▶ node a.mjs', '✗ 底 48,應 16', '✗ INSTRUMENT-FAIL story 開不起來', '⏱ 9 秒,結束碼 1:node a.mjs'], false],
      // BL-1628:故意弄壞的那一趟印的 ✗,工具逐列對過、不多不少(印得出「→ 剛好紅了該紅的」)才放掉;形狀照執行 53132918929 的日誌與 ds-source-rows.mjs 的函式
      ['對照組剛好紅、後面沒量到', [...mutantTrip('closed-viewer-asks-twice', ['M-close-asks-once'], true), ...mutantTrip('drag-scroll-column-vertical', ['D-column-sideways-only', 'D-pinned-order'], true), '✗ 突變 x 停在 M-y,儀器失效、沒有裁決(沒收到頁面換過或關掉的通知):不在收起途中', '✗ INSTRUMENT-FAIL:按 Shift+Tab 時不在收起途中'], true],
      ['對照組剛好紅,但現行原始碼那一趟有產品紅', ['── 原始碼段:現行原始碼 ──', '  ✗ M-close-asks-once 關一次問了 2 次', ...mutantTrip('a', ['A-row'], true), '✗ INSTRUMENT-FAIL:打不開'], false],
      ['整段對照組都剛好紅(只在最後印一行)、後面沒量到', [...mutantTrip('a', ['A-row'], false), ...mutantTrip('b', ['B-row', 'C-row'], false), '', '✓ selftest 第 5/14 片:2 個根因突變各自剛好紅了該紅的列(契約覆蓋由第 0 片驗)', '✗ INSTRUMENT-FAIL:打不開'], true],
      ['現行原始碼那一趟有產品紅、整段對照組都剛好紅', ['── 現行 storybook ──', '  ✗ A-row 壞了', ...mutantTrip('a', ['A-row'], false), '✓ selftest:1 個根因突變各自剛好紅了該紅的列', '✗ INSTRUMENT-FAIL:打不開'], false],
      ['前一段對照組對不上、後一段都剛好紅', [...mutantTrip('a', ['A-row', 'B-row'], false), '✗ 表格 原始碼段 selftest:', '  - a:多紅 B-row', ...mutantTrip('c', ['C-row'], false), '✓ selftest:1 個根因突變各自剛好紅了該紅的列', '✗ INSTRUMENT-FAIL:打不開'], false],
      ['有一個突變多紅了(沒有那一行)', [...mutantTrip('a', ['A-row', 'B-row'], false), ...mutantTrip('b', ['C-row'], true), '✗ INSTRUMENT-FAIL:打不開'], false],
      ['那一行不是跟在突變後面的', ['── 原始碼段:現行原始碼 ──', '  ✗ A-row 壞了', '  → 剛好紅了該紅的 1 列', '✗ INSTRUMENT-FAIL:打不開'], false],
      ['對照組剛好紅之後才印的產品紅', [...mutantTrip('a', ['A-row'], true), '✗ dialog @md 底 48,應 16', '✗ INSTRUMENT-FAIL:打不開'], false],
      ['停在半路的不是沒量到(程式錯)', [...mutantTrip('a', ['A-row'], true), '✗ 突變 x 停在 M-y,沒有裁決(沒收到頁面換過或關掉的通知):x is not a function', '✗ INSTRUMENT-FAIL:打不開'], false],
      ['同時跑:過了的那支有對照組、紅的那支只有沒量到', ['▶ node a.mjs', ...mutantTrip('a', ['A-row'], false), ...mutantTrip('b', ['B-row'], true), '⏱ 9 秒,結束碼 0:node a.mjs', '▶ node b.mjs', ...mutantTrip('c', ['C-row'], true), '✗ INSTRUMENT-FAIL:打不開', '⏱ 9 秒,結束碼 1:node b.mjs'], true],
      ['同時跑:結尾代印從對照組中間截斷', ['▶ node b.mjs', ...mutantTrip('c', ['C-row'], true), '✗ INSTRUMENT-FAIL:打不開', '⏱ 9 秒,結束碼 1:node b.mjs', '', '✗ 結束碼 1:node b.mjs', '  ✗ C-row 弄壞之後不對', '  → 剛好紅了該紅的 1 列', '✗ INSTRUMENT-FAIL:打不開'], true],
      ['同時跑:某一支自己印了「結束碼」那種行,之後是產品紅', ['▶ node b.mjs', '✗ 結束碼 1:node c.mjs', '✗ dialog @md 底 48,應 16', '✗ INSTRUMENT-FAIL:打不開', '⏱ 9 秒,結束碼 1:node b.mjs'], false],
      ['同時跑:沒量到的那支對照組多紅', ['▶ node b.mjs', ...mutantTrip('c', ['C-row'], false), ...mutantTrip('d', ['D-row'], true), '✗ INSTRUMENT-FAIL:打不開', '⏱ 9 秒,結束碼 1:node b.mjs'], false],
      ['同時跑:標記之前依序跑的指令印的對照組 ✗(走到這裡 = 過了)', ['✗ 弄壞的那一版', '▶ node a.mjs', '✗ INSTRUMENT-FAIL story 開不起來', '⏱ 9 秒,結束碼 1:node a.mjs'], true],
    ]
    const mixedLog = (lines) => ({ 2: logOf(step(gate, lines, 1)) })
    const oneRed = [job(2, 'failure', 'A'), fanInFail]
    for (const [label, lines, want] of mixedTable) {
      assert.equal(verdict(judge(oneRed, mixedLog(lines))), `rerun=${want}`, `混合紅:${label}`)
      const body = lines.slice(0, lines.findIndex(line => line.startsWith('##[error]結束碼')) >>> 0).map(line => line.replace(/^##\[error\]/, ''))
      assert.equal(onlyNotMeasured(body.join('\n')), want, `product-red-lines.mjs 要跟 awk 同一個結論:${label}`)
    }
    // 對照組:拿掉「還有別的紅」那一段,上面每一列不該重跑的混合紅都會被判成重跑(= 修前)
    const redClause = 'if (!hit || stale || unmarked || red + open + mut + muts) bare++'
    assert.ok(judgeRun.includes(redClause), '對照組失效:「判」裡找不到「還有別的紅」那一段')
    const beforeFix = judgeRun.replace(redClause, 'if (!hit || stale || unmarked) bare++')
    for (const [label, lines, want] of mixedTable.filter(([label]) => !label.startsWith('那一行之前'))) {
      if (!want) assert.equal(verdict(runStep(beforeFix, { tsv: tsvOf(...oneRed), logs: mixedLog(lines) })), 'rerun=true', `對照組:修前 ${label} 會被整格重跑`)
    }
    // BL-1628 的兩面:拿掉放掉的那一行 = 修前,有對照組的那幾格永遠不重跑;不分是哪一趟,現行原始碼的產品紅就被後面的對照組洗掉
    const exactClause = "trip && body ~ /^ *→ 剛好紅了該紅的 [0-9]+ 列[ \\r]*$/ { mut = 0; trip = 0 }"
    const tripClause = 'body ~ /^── / { muts += mut; mut = 0; trip = (body ~ /^── 突變 /) }'
    assert.ok(judgeRun.includes(exactClause) && judgeRun.includes(tripClause), '對照組失效:「判」裡找不到認對照組的那兩行')
    const rowOf = (label) => mixedTable.find(([name]) => name === label)[1]
    assert.equal(verdict(runStep(judgeRun.replace(exactClause, ''), { tsv: tsvOf(...oneRed), logs: mixedLog(rowOf('對照組剛好紅、後面沒量到')) })), 'rerun=false', '對照組:修前,對照組印的 ✗ 被當成產品紅')
    assert.equal(verdict(runStep(judgeRun.replace(tripClause, tripClause.replace('(body ~ /^── 突變 /)', '1')), { tsv: tsvOf(...oneRed), logs: mixedLog(rowOf('現行原始碼那一趟有產品紅、整段對照組都剛好紅')) })), 'rerun=true', '對照組:不分哪一趟,現行原始碼的產品紅會被後面的對照組洗掉、整格重跑')
    // 上面的形狀是這支工具印的;它改了寫法,這裡要跟著改
    const printer = readFileSync(new URL('../../../scripts/lib/ds-source-rows.mjs', import.meta.url), 'utf8')
    for (const shape of ['`\\n── ${label} ──`', '`突變 ${m.id}:${m.what}`', '`  → 剛好紅了該紅的 ${m.red.length} 列`', "error instanceof InstrumentError ? '儀器失效、' : ''"]) assert.ok(printer.includes(shape), `ds-source-rows.mjs 印的寫法變了:${shape}`)
    // 「▶▶」那一行只放掉前面印過的 ✗ 與標記:突變錨點對不上、同時跑的某一支紅了卻沒宣告,都是真的有一支沒過 —— 走到那一行也不放掉。
    // 對照:把兩個歸零放回去,同一份日誌就變成重跑(= 複查抓到的樣子)
    const keepsRed = 'body == "▶▶ 前面的指令都過了" { hit = 0; part = 0; red = 0; open = 0; mut = 0; muts = 0; trip = 0; next }'
    assert.ok(judgeRun.includes(keepsRed), '對照組失效:「判」裡找不到「▶▶」那一行')
    const clearsAll = judgeRun.replace(keepsRed, 'body == "▶▶ 前面的指令都過了" { hit = 0; stale = 0; part = 0; unmarked = 0; red = 0; open = 0; mut = 0; muts = 0; trip = 0; next }')
    for (const [label, lines] of [
      ['突變錨點對不上', ['✗ INSTRUMENT-FAIL:SELFTEST-STALE 突變錨點命中 0 次(應為 1)', PASSED_SO_FAR_LINE, gapFail]],
      ['同時跑的某一支紅了卻沒宣告', ['▶ node a.mjs', 'TypeError: x is not a function', '⏱ 9 秒,結束碼 1:node a.mjs', PASSED_SO_FAR_LINE, gapFail]],
    ]) {
      assert.equal(verdict(judge(oneRed, mixedLog(lines))), 'rerun=false', `「▶▶」之前${label}:不重跑`)
      assert.equal(verdict(runStep(clearsAll, { tsv: tsvOf(...oneRed), logs: mixedLog(lines) })), 'rerun=true', `對照組:歸零放回去,${label}就會被重跑`)
    }
    // 早先提過一次標記、又不是紅行,之後才當掉(中間超過最後 40 行):那一趟的紅不是它說的
    const crashedLater = (gap) => ['INSTRUMENT-FAIL 第 1 次開不起來,再試一次', ...Array.from({ length: gap }, (_, i) => `  第 ${i} 列`), 'TypeError: x is not a function'].join('\n')
    assert.equal(onlyNotMeasured(crashedLater(TAIL_LINES)), false, '標記在最後 40 行之外、又不是紅行 → 不算沒量到')
    assert.equal(onlyNotMeasured(crashedLater(TAIL_LINES - 2)), true, '標記在讀的人看得到的尾巴裡 → 算')
    assert.equal(onlyNotMeasured(crashedLater(TAIL_LINES).replace('INSTRUMENT', '✗ INSTRUMENT')), true, '標記在紅行上 → 不論多早都算')
    // 閘自己先結束在「沒量到」時,已經判出的產品紅要自己是一行紅(以前縮排在括號裡,混合紅會被當成只有沒量到)
    const bracketed = ['✗ INSTRUMENT-FAIL:沒量到(儀器失效,不是產品裁決)——', '  搜尋選單:等不到靜止']
    assert.equal(onlyNotMeasured([...bracketed, '❌ 同時有 1 條產品紅:', '  點選後焦點離開搜尋框'].join('\n')), false, '產品紅自己一行 ❌ → 不重跑')
    assert.equal(verdict(judge(oneRed, mixedLog([...bracketed, '❌ 同時有 1 條產品紅:', '  點選後焦點離開搜尋框']))), 'rerun=false', '產品紅自己一行 ❌ → 不重跑(awk)')
    assert.equal(verdict(judge(oneRed, mixedLog([...bracketed, '  (同時有 1 條產品紅:', '  點選後焦點離開搜尋框)']))), 'rerun=true', '對照組:縮排在括號裡時認不出來,所以閘要自己印一行紅')
    // 「前面的指令都過了」要名副其實:只有 ci.yml 印,而且印它的步驟是一行失敗就停(-e)、那一行在最外層、不是同時跑的步驟
    const claims = Object.entries(loadYaml(readWorkflow('ci.yml')).jobs).flatMap(([id, j]) => (j.steps ?? []).filter(s => s.run?.includes(PASSED_SO_FAR_LINE)).map(s => ({ id, run: s.run, shell: s.shell })))
    assert.deepEqual(claims.map(c => c.id), ['verify-browser-datatable-handles'])
    for (const { run, shell } of claims) {
      assert.equal(shell, undefined, '用 workflow 的預設 shell(-eo pipefail)')
      assert.ok(run.split('\n').includes(`echo '${PASSED_SO_FAR_LINE}'`), '在最外層單獨一行')
      assert.doesNotMatch(run, /ci-parallel:|\|\| |set \+e/, '前面不能有失敗了還往下走的寫法')
    }
    // BL-403:失敗步驟印的是 SELFTEST-STALE(突變錨點對不上原始碼,每次都紅)→ 不重跑;它跟 INSTRUMENT-FAIL 同一行(gate 印 InstrumentError 的形狀)
    const staleOut = ['', '✗ INSTRUMENT-FAIL:SELFTEST-STALE 突變錨點命中 0 次(應為 1):/alignOffset = 0, collisionPadding = OVERLAY_COLLISION_PADDING/ —— 原始碼改了,selftest 的突變要跟著改 —— 不是產品裁決,但這一趟不能算通過']
    const staleJobs = [job(2, 'failure', 'Verify browser(calendar month skeleton gate) (1/3)'), fanInFail]
    const staleLogs = { 2: logOf(step('node scripts/gates/browser/overlay-placement-invariant.mjs --selftest', staleOut, 2)) }
    assert.equal(verdict(judge(staleJobs, staleLogs)), 'rerun=false', 'SELFTEST-STALE = 每次都紅,重跑沒用')
    assert.equal(verdict(judge([job(2, 'failure', 'A'), job(3, 'failure', 'B'), fanInFail], { 2: logOf(step(gate, instrumentOut, 2)), 3: staleLogs[2] })), 'rerun=false', '一個 job 可重跑、另一個是 SELFTEST-STALE → 整輪不重跑')
    // 通過的自測行提到 SELFTEST-STALE(在描述對照組)不算 —— 真正的宣告行是可重跑的 INSTRUMENT-FAIL 時照樣重跑
    assert.equal(verdict(judge([job(2, 'failure', 'A'), fanInFail], { 2: logOf(step(gate, ['  ✓ 錨點對不上 → SELFTEST-STALE、exit 2', ...instrumentOut], 2)) })), 'rerun=true', '通過行提到 SELFTEST-STALE 不算')
    // 前一步(通過的那一步)印過 SELFTEST-STALE 不影響後一步:每一步各自判
    assert.equal(verdict(judge([job(2, 'failure', 'A'), fanInFail], { 2: logOf(step('node scripts/a.mjs', ['✗ SELFTEST-STALE 只是警告']), step(gate, instrumentOut, 2)) })), 'rerun=true', 'SELFTEST-STALE 要在失敗的那一步自己的輸出裡')
    // 對照組:拿掉認 SELFTEST-STALE 的那一段,同一份日誌就判成該重跑 —— 證明是那一段在起作用
    const staleClause = 'if (!hit || stale || unmarked || red + open + mut + muts) bare++'
    assert.ok(judgeRun.includes(staleClause), '對照組失效:「判」裡找不到認 SELFTEST-STALE 的那一段')
    assert.equal(verdict(runStep(judgeRun.replace(staleClause, 'if (!hit || unmarked || red + open + mut + muts) bare++'), { tsv: tsvOf(...staleJobs), logs: staleLogs })), 'rerun=true', '對照組:不認 SELFTEST-STALE 時,突變錨點對不上也會被重跑(BL-403 修前)')
    // 不該重跑:只有 fan-in 紅;日誌讀到 0 位元組
    assert.equal(verdict(judge([ok(1, 'A'), fanInFail])), 'rerun=false', '只有 fan-in 紅不重跑')
    assert.equal(verdict(judge([job(2, 'failure', 'A'), fanInFail], {})), 'rerun=false', '日誌讀不到 = 判不了,不重跑')
    // 沒有 job 清單(「讀」沒跑完)= 判不了:步驟本身紅
    const noList = runStep(judgeRun, { tsv: '' })
    assert.notEqual(noList.status, 0)
    assert.match(noList.stderr, /沒有 job 清單/)

    // ── (3b) BL-528:protected main 的 push 那一輪也收 —— 觸發條件(decide 的 if,照 GitHub 語意求值)× 同一個「判」──
    // 錨:0.1.0-beta.164 合併後 main CI 一格「共用安裝驗證(http-closed, fresh)」儀器失效擋住發布,要人手重跑(run 49376821584)。
    // 造幾輪:main push 只有儀器失效的紅 → 重跑;有真紅 → 不重跑;第 2 次嘗試 → decide 不跑。PR 照舊;別的分支 push、別的事件、別的 workflow 不收
    const decideRuns = (ifText, workflowRun) => Boolean(evaluateExpression(`\${{ ${ifText} }}`, { github: { event: { workflow_run: workflowRun } } }))
    const ciRunOf = (over = {}) => ({ event: 'push', head_branch: 'main', path: '.github/workflows/ci.yml', conclusion: 'failure', run_attempt: 1, ...over })
    const registryGate = 'node scripts/gates/static/registry-install-verification.mjs --mode=http-closed --round=fresh'
    const mainJobs = [ok(1, 'Verify static(tsc + tests + build)'), job(2, 'failure', 'Verify registry install(http-closed, fresh)'), fanInFail]
    const mainInstrumentLogs = { 2: logOf(step(registryGate, ['✗ INSTRUMENT-FAIL anonymous-401 的鏡像紀錄沒有那個 401 —— 這次沒量到,不是產品裁決'], 2)) }
    const mainRealRedLogs = { 2: logOf(step(registryGate, ['✗ http-closed / fresh:裝到的是 0.1.0-beta.163,應為 0.1.0-beta.164'], 1)) }
    const mainRerun = (ifText, workflowRun, logs) => decideRuns(ifText, workflowRun) && verdict(judge(mainJobs, logs)) === 'rerun=true'
    for (const [label, workflowRun, logs, expected] of [
      ['main push、只有儀器失效的紅', ciRunOf(), mainInstrumentLogs, true],
      ['main push、有真紅', ciRunOf(), mainRealRedLogs, false],
      ['main push、第 2 次嘗試', ciRunOf({ run_attempt: 2 }), mainInstrumentLogs, false],
      ['main push、path 帶 @ref', ciRunOf({ path: '.github/workflows/ci.yml@refs/heads/main' }), mainInstrumentLogs, true],
      ['PR、只有儀器失效的紅(照舊)', ciRunOf({ event: 'pull_request', head_branch: 'feature/x' }), mainInstrumentLogs, true],
      ['PR、第 2 次嘗試(照舊)', ciRunOf({ event: 'pull_request', head_branch: 'feature/x', run_attempt: 2 }), mainInstrumentLogs, false],
      ['別的分支 push', ciRunOf({ head_branch: 'release/x' }), mainInstrumentLogs, false],
      ['workflow_dispatch', ciRunOf({ event: 'workflow_dispatch' }), mainInstrumentLogs, false],
      ['main push、綠', ciRunOf({ conclusion: 'success' }), mainInstrumentLogs, false],
      ['main push、被取消', ciRunOf({ conclusion: 'cancelled' }), mainInstrumentLogs, false],
      ['main push、別的 workflow', ciRunOf({ path: '.github/workflows/release.yml' }), mainInstrumentLogs, false],
    ]) assert.equal(mainRerun(decide.if, workflowRun, logs), expected, `BL-528 ${label}:應${expected ? '' : '不'}重跑`)
    // 對照組:拿掉 main push 那一段(BL-528 修前),main 那一輪只有儀器失效的紅也不收 —— 證明是那一段在起作用
    const pushClause = " || (github.event.workflow_run.event == 'push' && github.event.workflow_run.head_branch == 'main')"
    assert.ok(decide.if.includes(pushClause), '對照組失效:decide 的 if 裡找不到 main push 那一段(改寫了?這條要跟著改)')
    assert.equal(mainRerun(decide.if.replace(pushClause, ''), ciRunOf(), mainInstrumentLogs), false, '對照組:沒有 main push 那一段時,main 的儀器失效不會自動重跑')
    // 對照組:拿掉「第 1 次嘗試」那一段,第 2 次嘗試也會被收 —— 證明防無限重跑靠的是它
    const attemptClause = ' && github.event.workflow_run.run_attempt == 1'
    assert.ok(decide.if.includes(attemptClause), '對照組失效:decide 的 if 裡找不到 run_attempt == 1')
    assert.equal(mainRerun(decide.if.replace(attemptClause, ''), ciRunOf({ run_attempt: 2 }), mainInstrumentLogs), true, '對照組:沒有 run_attempt == 1 時第 2 次嘗試也會再重跑')

    // ── (4) 「讀 → 判」整條,接在照真實行為做的假 gh / 假 curl 上(M37:那個值是誰算的一起測)──
    // 假工具本身的對照組:假 gh 對帶色碼的日誌照 runner 的 gh 拒絕(訊息與 run 47617050129 逐字相同),帶旗標才吐;
    // 舊寫法(BL-280 的那一行)在這個假 gh 下紅 —— 舊的假 gh 不會,所以舊測試一直綠
    const oldWay = runStep('set -euo pipefail\nmkdir -p "$RUNNER_TEMP/old"\ngh api "repos/$REPO/actions/jobs/2/logs" < /dev/null > "$RUNNER_TEMP/old/2.log"\necho reached\n', { logs: edges0Logs })
    assert.notEqual(oldWay.status, 0, '對照組:舊寫法(gh api 讀日誌)在照真實行為做的假 gh 下必須紅')
    assert.equal(oldWay.stderr.trim(), ESCAPE_REFUSAL, '對照組:紅的原因就是 run 47617050129 那句')
    assert.doesNotMatch(oldWay.stdout, /reached/)
    const allowed = runStep('gh api --allow-escape-sequences "repos/$REPO/actions/jobs/2/logs"\n', { logs: edges0Logs })
    assert.equal(allowed.status, 0, allowed.stderr)
    assert.ok(allowed.stdout.includes('INSTRUMENT-FAIL'), '假 gh 帶旗標時要照吐(否則它只是個永遠紅的假工具)')

    const pipeline = (jobs, logs = {}) => runSteps([fetchRun, judgeRun], { jobs, logs })
    const edges0Seq = pipeline(edges0Jobs, edges0Logs)
    assert.equal(edges0Seq.status, 0, edges0Seq.stderr)
    assert.equal(verdict(edges0Seq), 'rerun=true', `「讀 → 判」整條:edges0 形狀(帶色碼的真實日誌形狀)應重跑:${edges0Seq.stdout}${edges0Seq.stderr}`)
    assert.match(edges0Seq.calls, /curl https:\/\/api\.github\.com\/repos\/o\/r\/actions\/jobs\/2\/logs auth=yes/, '失敗 job 的日誌要真的被讀,而且帶 token')
    assert.doesNotMatch(edges0Seq.calls, /actions\/jobs\/(1|3|99)\/logs/, '綠的 job 與 fan-in 不讀日誌')
    assert.doesNotMatch(edges0Seq.calls, /fake-token-for-fixture/, '呼叫紀錄不含 token')
    // BL-340 選項 B:全套那一輪 Full suite 也紅 —— 「讀」不讀它的日誌(fan-in),「判」照樣重跑
    const edges0FullSeq = pipeline([...edges0Jobs, fullSuiteFail], edges0Logs)
    assert.equal(edges0FullSeq.status, 0, edges0FullSeq.stderr)
    assert.equal(verdict(edges0FullSeq), 'rerun=true', `「讀 → 判」整條:全套那一輪兩個 fan-in 都紅仍重跑:${edges0FullSeq.stdout}${edges0FullSeq.stderr}`)
    assert.doesNotMatch(edges0FullSeq.calls, /actions\/jobs\/98\/logs/, 'Full suite(fan-in)不讀日誌')
    const productSeq = pipeline([job(2, 'failure', 'A'), fanInFail], { 2: logOf(step(gate, productOut, 1)) })
    assert.equal(productSeq.status, 0, productSeq.stderr)
    assert.equal(verdict(productSeq), 'rerun=false', '「讀 → 判」整條:產品紅不重跑')
    // job 名稱(PR 控制)裡有 ESC / 換行:「讀」不能因此紅,名稱裡的控制字元換成「?」,一行一個 job 不被拆
    const escName = `Verify ${ESC}[31mred${ESC}[0m\nname`
    const escSeq = pipeline([job(2, 'failure', escName), fanInFail], { 2: logOf(step(gate, instrumentOut, 2)) })
    assert.equal(escSeq.status, 0, `job 名稱帶 ESC 時「讀」不得紅:${escSeq.stderr}`)
    assert.equal(verdict(escSeq), 'rerun=true')
    assert.match(escSeq.stdout, /「Verify \?\[31mred\?\[0m\?name」每一個失敗步驟都印了 INSTRUMENT-FAIL/)
    // 對照組:拿掉名稱的控制字元過濾,同一筆就讓「讀」被 gh 拒絕而紅 —— 證明那段過濾在起作用
    const sanitize = '(.name | explode | map(if . < 32 or (. >= 127 and . < 160) then 63 else . end) | implode)'
    assert.ok(fetchRun.includes(sanitize), '對照組失效:「讀」裡找不到名稱過濾(改寫了?這條要跟著改)')
    const unsanitized = runSteps([fetchRun.replace(sanitize, '.name'), judgeRun], { jobs: [job(2, 'failure', escName), fanInFail], logs: { 2: logOf(step(gate, instrumentOut, 2)) } })
    assert.notEqual(unsanitized.status, 0, '對照組:不過濾名稱時 gh 拒絕輸出')
    assert.match(unsanitized.stderr, /terminal escape sequences/)
    // 讀不到日誌(404)= 這道防線自己壞了:「讀」紅,不默默當成「不用重跑」
    const missingSeq = pipeline([job(2, 'failure', 'A'), fanInFail], {})
    assert.notEqual(missingSeq.status, 0)
    assert.match(missingSeq.stderr, /讀「A」\(job 2\)的日誌回 404 —— 判不了/)
    assert.equal(missingSeq.output, '', '「讀」紅了,「判」不得寫出結論')
    // 查詢回 0 個 job = 量具壞了:「讀」本身紅
    const none = pipeline([])
    assert.notEqual(none.status, 0)
    assert.match(none.stderr, /讀到 0 個 job/)

    // 重跑那一步:只在「第 1 次嘗試、已完成」時按;已被重跑 / 還在跑就不按
    const press = runStep(rerunRun, { run: { run_attempt: 1, status: 'completed' } })
    assert.equal(press.status, 0, press.stderr)
    assert.match(press.calls, /--method POST repos\/o\/r\/actions\/runs\/123\/rerun-failed-jobs/)
    for (const run of [{ run_attempt: 2, status: 'completed' }, { run_attempt: 1, status: 'in_progress' }]) {
      const skip = runStep(rerunRun, { run })
      assert.equal(skip.status, 0, skip.stderr)
      assert.doesNotMatch(skip.calls, /rerun-failed-jobs/, `run 是 ${JSON.stringify(run)} 時不得再按`)
    }
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

// 2026-10-14(待辦總帳 R3):PR 分支用**自己的**這份 Visual Regression 重拍。repository_dispatch 永遠拿 main 的 workflow 檔跑,
// 而 main 那份的「Resolve reference ref」在合併前是壞的(SM7)→ 合併前沒有任何路徑能重拍;R3 的圖組要在合併前給 user 逐張看。
// push 事件跑的是被推上去那個 commit 自己的 workflow 檔,所以開一條**只在非 main、只看重拍請求檔**的 push 觸發;
// 但「觸發了」不等於「是給這條分支的請求」(合併 / rebase main 帶進來的請求檔、GitHub 對 >1,000 commit 或差異逾時一律觸發),
// 所以真正的判定在 job `rebake-gate`:請求檔的 branch 必須等於這次推送的分支。
// 這一條測五件事:(1) 觸發形狀、權限與 concurrency(以運算式求值驗性質,不只比字串);(2) 閘的形狀;
// (3) 兩支 workflow 照搬的步驟逐字相同(整個 step 區塊,不只 run);(4) env 優先序 —— 用 workflow 裡**真的那幾步**
//     (閘 → job 的 if → 讀請求檔 → Resolve reference ref)在夾具裡依序跑,按 GitHub 的 GITHUB_OUTPUT / GITHUB_ENV 規則疊加;
// (5) 審核包與上傳的條件。
const MIRRORED_CONTAINER_STEPS = Object.freeze([
  'Provide the closed tool profile interpreters the image lacks',
  'Resolve reference ref(留空 = origin/main 上最近一次已發布的 release tag)',
])
function stepBlock(source, name) {
  const lines = source.split('\n')
  const start = lines.findIndex((line) => line === `      - name: ${name}`)
  if (start < 0) return null
  const out = [lines[start]]
  for (let index = start + 1; index < lines.length; index += 1) {
    const line = lines[index]
    if (line.trim() === '' || /^ {6}(?:- |#)/.test(line) || /^ {0,5}\S/.test(line)) break
    out.push(line)
  }
  return out.join('\n')
}

/**
 * GitHub Actions 運算式的最小求值器(只收這支 workflow 用到的子集:字串與整數字面、context 路徑、== / !=、&& / ||、!、括號、
 * format()、cancelled()、startsWith())。&& / || 回傳運算元本身(GitHub 語意),不是布林。用來驗「運算式在各種事件下算出什麼」這個性質,
 * 而不是只比字串 —— 2026-10-14 的教訓:字串照抄進測試,錯的性質(dispatch 全擠一組)也跟著被斷言成對的。
 */
function evaluateExpression(text, context) {
  const trimmed = text.trim()
  // 整段是一個 ${{ }} → 回傳運算值;字面文字夾著 ${{ }}(例 group: a-${{ x }}-b)→ 逐段代入成字串(GitHub 同樣支援這種寫法)
  if (!/^\$\{\{[\s\S]*\}\}$/.test(trimmed) || /\}\}[\s\S]*\$\{\{/.test(trimmed)) {
    return trimmed.replace(/\$\{\{([\s\S]*?)\}\}/g, (_, inner) => String(evaluateExpression(`\${{${inner}}}`, context)))
  }
  const body = trimmed.replace(/^\$\{\{\s*/, '').replace(/\s*\}\}$/, '')
  const tokens = []
  const lexer = /\s*(?:('(?:[^']|'')*')|(\|\||&&|==|!=|[(),!])|([A-Za-z_][A-Za-z0-9_-]*(?:\.[A-Za-z_][A-Za-z0-9_-]*)*)|(\d+))/y
  let at = 0
  while (at < body.length) {
    lexer.lastIndex = at
    const match = lexer.exec(body)
    if (!match) throw new Error(`運算式無法解析:${body.slice(at)}`)
    at = lexer.lastIndex
    if (match[1]) tokens.push({ type: 'str', value: match[1].slice(1, -1).replace(/''/g, "'") })
    else if (match[2]) tokens.push({ type: 'op', value: match[2] })
    else if (match[3]) tokens.push({ type: 'id', value: match[3] })
    else if (match[4]) tokens.push({ type: 'num', value: Number(match[4]) })
    if (/^\s*$/.test(body.slice(at))) break
  }
  let index = 0
  const peek = () => tokens[index]
  const take = (value) => { const token = tokens[index]; if (value !== undefined && token?.value !== value) throw new Error(`預期 ${value},得到 ${token?.value}`); index += 1; return token }
  const truthy = (value) => value !== '' && value !== false && value !== null && value !== undefined && value !== 0
  const lookup = (path) => path.split('.').reduce((value, key) => (value == null ? undefined : value[key]), context)
  const primary = () => {
    const token = take()
    if (token.type === 'str' || token.type === 'num') return token.value
    if (token.value === '!') return !truthy(primary())
    if (token.value === '(') { const value = or(); take(')'); return value }
    if (token.type === 'id' && peek()?.value === '(') {
      take('(')
      const args = []
      if (peek()?.value !== ')') { args.push(or()); while (peek()?.value === ',') { take(','); args.push(or()) } }
      take(')')
      if (token.value === 'format') return args[0].replace(/\{(\d+)\}/g, (_, n) => String(args[Number(n) + 1] ?? ''))
      if (token.value === 'cancelled') return Boolean(context.cancelled)
      // GitHub 的 startsWith 不分大小寫(BL-528 求值 ci-instrument-rerun 的 decide.if)
      if (token.value === 'startsWith') return String(args[0] ?? '').toLowerCase().startsWith(String(args[1] ?? '').toLowerCase())
      throw new Error(`未支援的函式 ${token.value}`)
    }
    if (token.type === 'id') return lookup(token.value) ?? ''
    throw new Error(`非預期的 ${token.value}`)
  }
  const comparison = () => {
    const left = primary()
    if (peek()?.value === '==' || peek()?.value === '!=') {
      const op = take().value
      const equal = String(left).toLowerCase() === String(primary()).toLowerCase()
      return op === '==' ? equal : !equal
    }
    return left
  }
  const and = () => { let value = comparison(); while (peek()?.value === '&&') { take(); const right = comparison(); value = truthy(value) ? right : value } return value }
  const or = () => { let value = and(); while (peek()?.value === '||') { take(); const right = and(); value = truthy(value) ? value : right } return value }
  const result = or()
  if (index !== tokens.length) throw new Error(`運算式沒讀完:${tokens.slice(index).map((t) => t.value).join(' ')}`)
  return result
}

// BL-403:ci-instrument-rerun 只認 SELFTEST-STALE 這個字;字要真的出現在「突變錨點對不上」的那一行,判表才有意義(兩端同一個常數)
// 「突變 / 墊片 / 環境沒套上」= 原始碼字面對不上、每次必紅(同族);頁面上量到的「密度沒套上」「對照組沒套上」是執行期觀察,不在此族
const SELFTEST_STALE_PRODUCER = /(突變錨點命中|要改的片段|找不到 function|(突變|墊片|環境)沒套上)/u
test('SELFTEST-STALE:突變錨點對不上的每一個出處都帶這個標記(rerun 據此不重跑;家族全掃 + 共用 replaceOnce 實丟一次)', async () => {
  const { SELFTEST_STALE_MARKER } = await import('../../../scripts/lib/selftest-stale-marker.mjs')
  const { INSTRUMENT_FAIL_MARKER } = await import('../../../scripts/lib/browser-gate-markers.mjs')
  assert.equal(SELFTEST_STALE_MARKER, 'SELFTEST-STALE', 'ci-instrument-rerun.yml 的 awk 寫死 /SELFTEST-STALE/,常數改了兩邊要一起改')
  assert.ok(readFileSync(join(ROOT, '.github/workflows/ci-instrument-rerun.yml'), 'utf8').includes(`/${SELFTEST_STALE_MARKER}/`), 'rerun 判表要認這個常數的值')
  assert.ok(!SELFTEST_STALE_MARKER.includes(INSTRUMENT_FAIL_MARKER) && !INSTRUMENT_FAIL_MARKER.includes(SELFTEST_STALE_MARKER), '兩個標記不得互相包含(awk 分別比對)')
  // 行為:共用 replaceOnce 對不到錨點時丟的訊息帶標記(gate 印成「INSTRUMENT-FAIL:<message>」同一行)
  const { InstrumentError, replaceOnce } = await import('../../../scripts/lib/ds-source-harness.mjs')
  let thrown = null
  try { replaceOnce('const a = 1', /const b = 2/, 'x') } catch (error) { thrown = error }
  assert.ok(thrown instanceof InstrumentError, `錨點對不到要丟 InstrumentError,實得 ${thrown?.constructor?.name ?? '沒丟'}`)
  assert.ok(thrown.message.includes(SELFTEST_STALE_MARKER), `共用 replaceOnce 的訊息要帶 ${SELFTEST_STALE_MARKER}:${thrown.message}`)
  assert.equal(replaceOnce('const a = 1', /const a = 1/, 'ok'), 'ok', '命中剛好一次照常替換(對照)')
  // 家族全掃:scripts/ 裡丟儀器失效、而訊息講「突變錨點命中 / 要改的片段 / 找不到 function」的每一行都要帶標記
  const listed = spawnSync('git', ['ls-files', '-z', '--', 'scripts'], { cwd: ROOT, encoding: 'utf8' })
  assert.equal(listed.status, 0, `git ls-files 失敗:${listed.stderr}`)
  const files = listed.stdout.split('\0').filter((f) => f.endsWith('.mjs'))
  assert.ok(files.length > 100, `只列到 ${files.length} 個 scripts/*.mjs —— 量具拿不到資料`)
  const producers = []
  const missing = []
  for (const file of files) {
    readFileSync(join(ROOT, file), 'utf8').split('\n').forEach((line, i) => {
      if (!SELFTEST_STALE_PRODUCER.test(line) || !/(throw new (Instrument)?Error\(|instrumentFail\()/u.test(line)) return
      producers.push(`${file}:${i + 1}`)
      if (!line.includes('SELFTEST_STALE_MARKER')) missing.push(`${file}:${i + 1}`)
    })
  }
  assert.ok(producers.length >= 13, `只掃到 ${producers.length} 個出處(已知 ≥ 13:ds-source-harness ×3、六支本地 replaceOnce / replaceAll、escape-and-focus、action-bar、i18n 墊片、form-validation 突變)—— 量具壞了`)
  assert.ok(!SELFTEST_STALE_PRODUCER.test('—— 密度沒套上') && !SELFTEST_STALE_PRODUCER.test('對照組沒套上:清單 z-index'), '執行期觀察(頁面讀到的密度 / z-index)不算這一族(對照)')
  assert.deepEqual(missing, [], `這些出處丟儀器失效卻沒帶 SELFTEST_STALE_MARKER(rerun 會白跑一次):\n${missing.join('\n')}`)
})

// 2026-12-19(0.1.0-beta.168 sched 包;BL-055 / BL-212,goal-coverage.json 缺口 G-17):排程監看原本只在 main 上照 cron 跑,改動要合併後
// 等下一次排程才知道紅不紅。SCHEDULED_RUN_WORKFLOWS 每一支多兩種觸發:分支上改自己的請求檔推上去(push,用該 commit 自己的 workflow),
// 合併後 repository_dispatch 立刻讀回。判定與欄位 SSOT = scripts/gates/static/scheduled-run-request.mjs;這裡守 workflow 那一側。
// 排程 workflow 不在名單裡的,必須在這張表寫明為什麼(新增排程 workflow 而沒有接上、也沒寫理由 → 紅)。
const SCHEDULED_RUN_NOT_APPLICABLE = {
  'visual-regression.yml': '走自己的 rebake-request.json(重拍 / 只比對兩種請求,欄位多 update_baseline 與 reference_ref),由上一條 Visual Regression 測試守;合併後讀回用 visual-regression-run',
  'verify-published-consumer.yml': '驗的是已發布到 registry 的套件,合併前沒有新的已發布版本可驗;合併後讀回已有 repository_dispatch',
}

/** 不開在 Linux 上的 job:每天的平台檢查,等建置那一格、不自己接排程請求閘 */
const PLATFORM_JOBS = { 'a11y-and-size.yml': ['platform-chrome', 'platform-windows'] }
test('排程監看在分支上合併前就跑、合併後立刻讀回:push 只看自己的請求檔 + repository_dispatch、request-gate 逐字相同、名單雙向、其他 job 照閘輸出、--selftest 實跑', () => {
  const workflowFiles = readdirSync(resolve(ROOT, '.github/workflows')).filter((name) => /\.ya?ml$/.test(name)).sort()
  // (1) 名單雙向:有 schedule 的 workflow = 名單 ∪ 寫明不適用;有請求檔觸發或 request-gate 的 workflow = 名單
  const scheduled = workflowFiles.filter((file) => Object.hasOwn(parseWorkflowSemantics(readWorkflow(file)).on, 'schedule'))
  assert.deepEqual(scheduled, [...SCHEDULED_RUN_WORKFLOWS, ...Object.keys(SCHEDULED_RUN_NOT_APPLICABLE)].sort(), '每支排程 workflow 都要接上分支請求 + dispatch,或在 SCHEDULED_RUN_NOT_APPLICABLE 寫明為什麼不適用')
  const wired = workflowFiles.filter((file) => {
    const source = readWorkflow(file)
    return source.includes(SCHEDULED_RUN_REQUEST_PREFIX) || Object.hasOwn(loadYaml(source).jobs ?? {}, REQUEST_GATE_JOB)
  })
  assert.deepEqual(wired, [...SCHEDULED_RUN_WORKFLOWS].sort(), '用到請求檔或 request-gate 的 workflow 必須恰好是 SCHEDULED_RUN_WORKFLOWS')

  const gateShapes = new Map()
  for (const file of SCHEDULED_RUN_WORKFLOWS) {
    const source = readWorkflow(file)
    const document = loadYaml(source)
    const workflow = parseWorkflowSemantics(source)
    // (2) 觸發形狀:排程與按鈕照舊;push 只在非 main、只看這支自己的請求檔;dispatch 型別封閉為一個
    assert.ok(Object.hasOwn(workflow.on, 'schedule') && Object.hasOwn(workflow.on, 'workflow_dispatch'), `${file}:排程與手動按鈕要留著`)
    assert.deepEqual(workflow.on.push, { 'branches-ignore': ['main'], paths: [requestPathOf(file)] }, `${file}:push 只准「非 main + 只看自己的請求檔」`)
    assert.deepEqual(document.on.repository_dispatch, { types: [dispatchTypeOf(file)] }, `${file}:repository_dispatch 型別封閉為 ${dispatchTypeOf(file)}`)
    // (3) request-gate:輕量、只在 push、只稀疏簽出、輸出 run;四支除了檔名逐字相同
    const gate = document.jobs[REQUEST_GATE_JOB]
    assert.ok(gate, `${file}:必須有 ${REQUEST_GATE_JOB} job`)
    assert.equal(Object.keys(document.jobs)[0], REQUEST_GATE_JOB, `${file}:${REQUEST_GATE_JOB} 排第一個 job`)
    assert.equal(gate.if, "${{ github.event_name == 'push' }}", `${file}:閘只在 push 跑`)
    assert.equal(gate.container, undefined)
    assert.equal(gate.permissions, undefined, `${file}:閘不得自己加權限`)
    assert.ok(Number.isInteger(gate['timeout-minutes']) && gate['timeout-minutes'] <= 10, `${file}:閘要有短逾時`)
    assert.deepEqual(gate.outputs, { run: '${{ steps.gate.outputs.run }}' })
    assert.equal(gate.steps.length, 3, `${file}:閘只有三步:簽出 / node / 判定`)
    assert.deepEqual(gate.steps[0].with, {
      'persist-credentials': false,
      'sparse-checkout': `${requestPathOf(file)}\nscripts/gates/static/scheduled-run-request.mjs\nscripts/gates/static/visual-rebake-request.mjs\n.node-version\n`,
      'sparse-checkout-cone-mode': false,
    }, `${file}:閘只稀疏簽出請求檔、判定腳本(含它 import 的那一支)與 Node 版本正本`)
    assert.equal(gate.steps[1].with['node-version-file'], '.node-version')
    assert.equal(gate.steps[2].id, 'gate')
    assert.equal(gate.steps[2].run, `node scripts/gates/static/scheduled-run-request.mjs --gate --workflow ${file} --github-output "$GITHUB_OUTPUT"`)
    const stem = file.replace(/\.yml$/, '')
    gateShapes.set(file, JSON.stringify(gate).split(stem).join('<workflow>'))
    // (4) 其他每個 job:needs 閘,push 只在閘判「跑」才跑;其他事件照舊(pull_request 那一面維持原本的行為)
    for (const [id, job] of Object.entries(document.jobs)) {
      if (id === REQUEST_GATE_JOB) continue
      // 夜間整套另等 PR 的 CI(wait-for-ci):那一格照閘判、只有排程不等;整套照那一格的結果判
      const waits = file === 'governance-harnesses.yml' ? document.jobs['wait-for-ci'] : null, isWait = job === waits
      // 每天的 Mac 與 Windows 檢查不自己接閘:它等那一格建置,建置那一格照閘判(下面「平台格」那一條逐格驗)
      if (PLATFORM_JOBS[file]?.includes(id)) continue
      assert.deepEqual([job.needs].flat(), waits && !isWait ? [REQUEST_GATE_JOB, 'wait-for-ci'] : [REQUEST_GATE_JOB], `${file} ${id}:必須 needs ${REQUEST_GATE_JOB}`)
      const evaluate = (job, event_name, run, waited) => Boolean(evaluateExpression(job.if, { github: { event_name }, needs: { [REQUEST_GATE_JOB]: { outputs: { run } }, 'wait-for-ci': { result: waited } }, cancelled: false }))
      const runs = (event_name, run = '') => evaluate(job, event_name, run, waits && evaluate(waits, event_name, run) ? 'success' : 'skipped')
      if (isWait) {
        assert.equal(runs('schedule'), false, '排程不等 PR 的 CI')
        for (const event_name of ['workflow_dispatch', 'repository_dispatch']) assert.equal(runs(event_name), true, `${event_name} 先等`)
        assert.equal(job.steps.at(-1).run, 'node scripts/gates/static/scheduled-run-request.mjs --wait-for-ci')
        assert.equal(job.permissions, undefined, '等的那一格不得加權限')
        assert.equal(runs('push', 'true'), true); assert.equal(runs('push', 'false'), false)
        continue
      }
      if (waits) for (const event_name of ['push', 'workflow_dispatch', 'repository_dispatch']) assert.equal(evaluate(job, event_name, 'true', 'failure'), false, `${id}:等太久被拒絕 → ${event_name} 不跑`)
      assert.equal(runs('push', 'true'), true, `${file} ${id}:閘判跑 → 跑`)
      assert.equal(runs('push', 'false'), false, `${file} ${id}:閘判略過 → 不跑`)
      assert.equal(runs('push', ''), false, `${file} ${id}:閘紅了(沒有輸出)→ 不跑`)
      for (const event_name of ['schedule', 'workflow_dispatch', 'repository_dispatch']) assert.equal(runs(event_name), true, `${file} ${id}:${event_name} 照常跑`)
      if (Object.hasOwn(workflow.on, 'pull_request')) {
        const prBefore = file === 'focus-deep-gates.yml' && id === 'focus-deep-gates'
        assert.equal(runs('pull_request'), prBefore, `${file} ${id}:pull_request 維持原本的行為(${prBefore ? '跑 changed-scope' : '不在 PR 跑'})`)
      }
      assert.equal(Boolean(evaluateExpression(job.if, { github: { event_name: 'schedule' }, needs: {}, cancelled: true })), false, `${file} ${id}:整輪被取消就不跑`)
    }
  }
  assert.equal(new Set(gateShapes.values()).size, 1, `四支的 ${REQUEST_GATE_JOB} 除了檔名必須逐字相同:\n${[...gateShapes].map(([file, shape]) => `${file}:${shape}`).join('\n')}`)

  // (5) governance-harnesses 的 concurrency:排程與 dispatch 共用一組(一次一輪),分支 push 每條分支自成一組、不排在 main 的排程後面
  const harness = parseWorkflowSemantics(readWorkflow('governance-harnesses.yml'))
  const groupOf = (github) => evaluateExpression(harness.concurrency.group, { github: { repository: 'ajenchen/design-system', ...github } })
  assert.equal(groupOf({ event_name: 'schedule', ref: 'refs/heads/main' }), groupOf({ event_name: 'repository_dispatch', ref: 'refs/heads/main' }), '排程與 dispatch 同一組')
  assert.notEqual(groupOf({ event_name: 'push', ref: 'refs/heads/pkg/b168-sched' }), groupOf({ event_name: 'schedule', ref: 'refs/heads/main' }), '分支 push 不跟 main 的排程搶同一組')
  assert.notEqual(groupOf({ event_name: 'push', ref: 'refs/heads/pkg/a' }), groupOf({ event_name: 'push', ref: 'refs/heads/pkg/b' }), '不同分支的 push 互不影響')
  assert.equal(groupOf({ event_name: 'push', ref: 'refs/heads/pkg/a' }), groupOf({ event_name: 'push', ref: 'refs/heads/pkg/a' }))
  assert.equal(harness.concurrency['cancel-in-progress'], false, '不取消執行中的那一輪(數小時的結果不得被下一次推送丟掉)')
  // (5b) 不在 main 上跑時的比較基準:快照(git clone --local)只帶得走本機分支,對別條分支跑時本機沒有 main → 要跟 main 比的閘全部儀器失效紅
  //(2026-12-19 第二輪 run 50446253409 core;手動對分支跑 run 53246399004 browser-7)。harness 那一步之前必須有一步建「指向 origin/main 的本機 main」,
  // 並在 browser 段建合併基底那一份 Storybook。兩步都看簽出的是不是 main,不看怎麼觸發的
  const harnessSteps = loadYaml(readWorkflow('governance-harnesses.yml')).jobs['all-harness'].steps
  const mainRefIndex = harnessSteps.findIndex((step) => /^git branch --no-track main refs\/remotes\/origin\/main\s*$/u.test(String(step.run ?? '')))
  const harnessRunIndex = harnessSteps.findIndex((step) => /test:governance-harnesses/u.test(String(step.run ?? '')))
  assert.ok(mainRefIndex >= 0, 'governance-harnesses all-harness:分支請求要先建指向 origin/main 的本機 main(快照才帶得走比較基準)')
  assert.ok(harnessRunIndex > mainRefIndex, '建本機 main 那一步要在跑 harness 之前')
  const refBuild = harnessSteps.find((step) => /git worktree add tmp\/ref-src/u.test(String(step.run ?? '')))
  assert.ok(refBuild && harnessSteps.indexOf(refBuild) < harnessRunIndex, '跑 harness 之前要有建合併基底 Storybook 的那一步')
  for (const [name, step] of [['本機 main', harnessSteps[mainRefIndex]], ['合併基底的 Storybook', refBuild]]) {
    const runsAt = (event_name, ref, part = 'browser-1') => Boolean(evaluateExpression(step.if, { github: { event_name, ref }, matrix: { part } }))
    for (const event_name of ['push', 'workflow_dispatch']) assert.equal(runsAt(event_name, 'refs/heads/claude/170-land'), true, `${event_name} 對別條分支跑要有${name}`)
    for (const event_name of ['schedule', 'workflow_dispatch', 'repository_dispatch']) assert.equal(runsAt(event_name, 'refs/heads/main'), false, `${event_name} 簽出的就是 main,不再建${name}`)
  }

  // (6) 判定本身:四格判定表(同 scripts/gates/static/scheduled-run-request.mjs --selftest,這裡由 PR CI 直接走一次)+ 實跑 --selftest
  const request = (branch) => parseScheduledRunRequest(JSON.stringify({ schemaVersion: 1, branch, reason: '在整合鏈 head 上跑一輪夜間 harness', requestedAt: '2026-12-19T11:30:00+08:00' }))
  const at = { ref: 'refs/heads/pkg/b168-sched', refName: 'pkg/b168-sched' }
  assert.equal(decideScheduledRunGate({ result: request('pkg/b168-sched'), ...at }).run, true)
  assert.equal(decideScheduledRunGate({ result: request('pkg/b168'), ...at }).run, false, '別條分支留下的請求 → 略過')
  assert.equal(decideScheduledRunGate({ result: { ok: false, missing: true, errors: [] }, ...at }).run, false, '請求檔已刪 → 略過')
  assert.equal(decideScheduledRunGate({ result: parseScheduledRunRequest('{}'), ...at }).ok, false, '形狀不合格 → 紅')
  assert.equal(decideScheduledRunGate({ result: request('pkg/b168-sched'), ref: 'refs/heads/main', refName: 'main' }).ok, false, 'main → 紅')
  const selftest = spawnSync(process.execPath, ['scripts/gates/static/scheduled-run-request.mjs', '--selftest'], { cwd: ROOT, encoding: 'utf8' })
  assert.equal(selftest.status, 0, `scheduled-run-request --selftest 紅:\n${selftest.stdout}\n${selftest.stderr}`)
  // 請求檔不得留在 main:合併前最後一個 commit 刪掉(閘略過);這裡只驗目錄裡若有檔,每一份都合格(壞檔推上去就是紅的 request-gate)
  const prefixName = basename(SCHEDULED_RUN_REQUEST_PREFIX)
  for (const name of readdirSync(resolve(ROOT, dirname(SCHEDULED_RUN_REQUEST_PREFIX))).filter((entry) => entry.startsWith(prefixName))) {
    const path = `${dirname(SCHEDULED_RUN_REQUEST_PREFIX)}/${name}`
    assert.ok(SCHEDULED_RUN_WORKFLOWS.some((file) => requestPathOf(file) === path), `${path} 不是任何排程 workflow 的請求檔`)
    const parsed = parseScheduledRunRequest(readFileSync(resolve(ROOT, path), 'utf8'))
    assert.ok(parsed.ok, `${path} 形狀不合格:${parsed.errors?.join(' / ')}`)
  }
})

test('量到一半打不開:先印已經量到的不對,那份輸出就不會被當成「只是沒量到」去重跑(BL-1554)', () => {
  const printed = (reds) => {
    const lines = [], real = console.error
    console.error = (line) => lines.push(line)
    try { assert.equal(reportNotMeasured('story 打不開', reds), 1) } finally { console.error = real }
    return lines.join('\n')
  }
  assert.equal(onlyNotMeasured(printed([])), true, '前面都對 → 只有沒量到,可以重跑')
  assert.equal(onlyNotMeasured(printed(['選單左緣 218 ≠ 158'])), false, '前面已經量到不對 → 產品紅')
  // 名字要跟落點一樣、兩格高度各有上限;落點還沒量到時,不得拿好樣本的落點去比別的名字
  const judge = (m) => [...(m.focus?.landed !== m.focus?.name ? [`焦點 ${m.focus?.landed} ≠ ${m.focus?.name}`] : []), ...['甲', '乙'].filter((key) => !(m.heights?.[key]?.at(0) <= 10)).map((key) => `${key} ${m.heights?.[key]}`)]
  const good = { focus: { name: 'n', landed: 'n' }, heights: { 甲: [1], 乙: [1] } }
  assert.deepEqual(redsSoFar(judge, good, {}), [])
  assert.deepEqual(redsSoFar(judge, good, { focus: { name: '別的' } }), [], '沒量到的不亂紅')
  assert.deepEqual(redsSoFar(judge, good, { heights: { 甲: [99] } }), ['甲 99'], '量到的照印,陣列的格也算')
  assert.deepEqual(redsSoFar(judge, good, { focus: { name: 'n', landed: undefined } }), ['焦點 undefined ≠ n'], '量了、量到 undefined 也是不對')
})

test('焦點深度檢查的 PR 範圍:元件檔搬出元件目錄也算改到那個元件(BL-1552)', () => {
  const step = loadYaml(readWorkflow('focus-deep-gates.yml')).jobs['focus-deep-gates'].steps.find((entry) => String(entry.name).startsWith('Resolve scope'))
  const repo = realpathSync(mkdtempSync(join(tmpdir(), 'focus-deep-scope-')))
  const env = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_NAME: 'f', GIT_AUTHOR_EMAIL: 'f@example.invalid', GIT_COMMITTER_NAME: 'f', GIT_COMMITTER_EMAIL: 'f@example.invalid', GITHUB_EVENT_NAME: 'pull_request', PR_BASE_REF: 'main', MATRIX_PART: '', GITHUB_ENV: join(repo, '.git/env'), GITHUB_OUTPUT: join(repo, '.git/out'), GITHUB_STEP_SUMMARY: join(repo, '.git/summary') }
  const git = (...args) => { const r = spawnSync('git', args, { cwd: repo, encoding: 'utf8', env }); assert.equal(r.status, 0, r.stderr) }
  const put = (path, text) => { mkdirSync(dirname(join(repo, path)), { recursive: true }); writeFileSync(join(repo, path), text) }
  const scopeOf = (script) => {
    for (const file of [env.GITHUB_ENV, env.GITHUB_OUTPUT, env.GITHUB_STEP_SUMMARY]) writeFileSync(file, '')
    writeFileSync(join(repo, '.git/step.sh'), script)
    const r = spawnSync('bash', ['-eo', 'pipefail', '--', join(repo, '.git/step.sh')], { cwd: repo, encoding: 'utf8', env })
    assert.equal(r.status, 0, r.stderr)
    return `${r.stdout}\n${readFileSync(env.GITHUB_ENV, 'utf8')}\n${readFileSync(env.GITHUB_OUTPUT, 'utf8')}`
  }
  try {
    git('init', '-q')
    put('packages/design-system/src/components/Chip/chip.tsx', 'export const chip = 1\n'.repeat(20))
    put('packages/design-system/src/components/Tabs/tabs.tsx', "import { OverflowIndicator } from '../OverflowIndicator/overflow-indicator'\n")
    git('add', '-A'); git('commit', '-q', '-m', 'base'); git('update-ref', 'refs/remotes/origin/main', 'HEAD')
    mkdirSync(join(repo, 'apps'))
    git('mv', 'packages/design-system/src/components/Chip/chip.tsx', 'apps/chip.tsx'); git('commit', '-q', '-m', 'move')
    assert.match(scopeOf(step.run), /--component Chip/)
    assert.ok(step.run.includes('--no-renames'))
    assert.doesNotMatch(scopeOf(step.run.replace(' --no-renames', '')), /--component Chip/, '對照組:拿掉 --no-renames,搬出去的檔看不到')
  } finally { rmSync(repo, { recursive: true, force: true }) }
})

test('滑鼠點出框的全 DS 掃描拆成四格:--only 正規式恰好分完所有 story、同一 title 落同一格、對照組只跑一次', () => {
  const job = loadYaml(readWorkflow('focus-deep-gates.yml')).jobs['pointer-focus-ring-sweep']
  const shards = job.strategy.matrix.include
  assert.deepEqual(shards.map((row) => row.shard), shards.map((_, index) => index + 1), '格號從 1 連號')
  assert.equal(job.strategy['fail-fast'], false, '一格紅不取消其他格')
  assert.equal(job.name, `Pointer focus ring full-DS sweep(\${{ matrix.shard }}/${shards.length})`, 'job 名的總格數 = matrix 格數')
  // 前幾格各是一段 components 字首範圍,最後一格是否定前瞻(補集);互斥且分完由下面逐字首實測
  assert.ok(shards.slice(0, -1).every((row) => /^\^design-system-components-\[[a-z0-9]-[a-z0-9]\]$/.test(row.only)), `前 ${shards.length - 1} 格必須是「^design-system-components-[x-y]」:${JSON.stringify(shards.map((row) => row.only))}`)
  assert.match(shards.at(-1).only, /^\^\(\?!design-system-components-\[[a-z0-9-]+\]\)$/, '最後一格必須是否定前瞻的補集')
  // 實測分法:story id 由 Storybook 轉成小寫英數與 -,所以 components 底下 a–z / 0–9 每個字首、加上 components 以外的 title 就是全部情形;每一種恰好落在一格
  const samples = [...'abcdefghijklmnopqrstuvwxyz0123456789'].map((c) => `design-system-components-${c}x-展示--default`)
    .concat(['design-system-internal-x--a', 'design-system-patterns-x--a', 'design-system-tokens-x--a', 'design-system-components--a', 'getting-started--a'])
  const regexes = shards.map((row) => new RegExp(row.only))
  const notOnce = samples.filter((id) => regexes.filter((regex) => regex.test(id)).length !== 1)
  assert.deepEqual(notOnce, [], '這些 story id 沒有恰好落在一格')
  // 同一 title 的 story 落同一格(掃描的取樣鍵是 title):格的判定只看 id 的 title 段(-- 之前)
  for (const regex of regexes) assert.equal(regex.test('design-system-components-button-展示--a'), regex.test('design-system-components-button-展示--zzz'))
  const steps = job.steps
  const sweep = steps.find((step) => String(step.run ?? '').includes('pointer-focus-ring-inventory.mjs --assert'))
  assert.equal(sweep.env?.SHARD_ONLY, '${{ matrix.only }}')
  assert.equal(sweep.run, 'node scripts/gates/browser/pointer-focus-ring-inventory.mjs --assert --emulate-tabs-mousedown-focus --emulate-focus-visible-option-ignored "--only=$SHARD_ONLY"')
  const control = steps.filter((step) => String(step.run ?? '').includes('pointer-focus-ring-inventory.mjs --selftest'))
  assert.equal(control.length, 1)
  assert.equal(control[0].if, '${{ matrix.shard == 1 }}', '對照組只在第 1 格跑一次')
})

test('Visual Regression 的 PR 分支重拍路徑:push 只在非 main + 只看請求檔、閘判分支、權限封閉、concurrency 只讓 push 互相取代、env 優先序實跑、照搬步驟逐字相同', () => {
  const source = readWorkflow('visual-regression.yml')
  const document = loadYaml(source)
  const workflow = parseWorkflowSemantics(source)
  // (1) 觸發形狀:非 main、只看請求檔與核准清單;不准 branches / tags(會把 main 或 tag 推送放進來)、不准 pull_request(那是 PR 閘的事)
  // 2026-12-08(BL-309):核准清單(APPROVALS_PATH)也觸發 —— 推它上來就是要 CI 用這一輪重拍的審核包驗;重不重拍仍由 rebake-gate 看請求檔的 branch
  assert.deepEqual(workflow.on.push, { 'branches-ignore': ['main'], paths: [REBAKE_REQUEST_PATH, APPROVALS_PATH] })
  assert.equal(APPROVALS_PATH, 'infra/governance/baseline/visual/approvals.json', '核准清單路徑的 SSOT 在 scripts/gates/static/visual-approved-baselines.mjs,workflow 的 paths 必須同一個字串')
  assert.equal(REBAKE_REQUEST_PATH, 'infra/governance/baseline/visual/rebake-request.json', '請求檔路徑的 SSOT 在 scripts/gates/static/visual-rebake-request.mjs,workflow 的 paths 必須同一個字串')
  assert.deepEqual(workflow.permissions, { contents: 'read' }, '只准 contents: read')
  // 2026-12-08(BL-309,user 授權寫回範圍 A):只有 write-back-approved 有 job 層權限,而且恰好是 contents: write;其他 job 不得自己加權限
  for (const [id, job] of Object.entries(workflow.jobs)) {
    if (id === 'write-back-approved') assert.deepEqual(job.permissions, { contents: 'write' }, 'write-back-approved 只准 contents: write')
    else assert.equal(job.permissions, null, `job ${id} 不得自己加權限(寫入權只准在 write-back-approved)`)
  }
  assert.doesNotMatch(source, /\bsecrets\./, '除了 github.token 之外不得讀任何 secret')
  // concurrency:只有 push 互相取代(同一條分支),其他事件每個 run 自成一組。
  // GitHub 在同一組裡會取消任何已在等待中的 run(不看 cancel-in-progress)—— repository_dispatch 的 github.ref 永遠是預設分支,
  // 若 dispatch 共用一組,連發三個不同 target_ref 的 dispatch,第二個會被第三個砍掉。以下對運算式**求值**驗這個性質。
  assert.deepEqual(workflow.concurrency, {
    group: "${{ github.event_name == 'push' && format('visual-regression-push-{0}', github.ref) || format('visual-regression-{0}-{1}', github.event_name, github.run_id) }}",
    'cancel-in-progress': "${{ github.event_name == 'push' }}",
  })
  const groupOf = (github) => evaluateExpression(workflow.concurrency.group, { github })
  const cancels = (github) => evaluateExpression(workflow.concurrency['cancel-in-progress'], { github })
  const dispatches = [101, 102, 103].map((run_id) => groupOf({ event_name: 'repository_dispatch', ref: 'refs/heads/main', run_id }))
  assert.equal(new Set(dispatches).size, 3, `三個 dispatch(ref 都是預設分支)必須各自一組,否則等待中的那個會被取代:${dispatches.join(' / ')}`)
  assert.notEqual(groupOf({ event_name: 'schedule', ref: 'refs/heads/main', run_id: 1 }), groupOf({ event_name: 'schedule', ref: 'refs/heads/main', run_id: 2 }), '排程每次各自一組')
  assert.notEqual(groupOf({ event_name: 'workflow_dispatch', ref: 'refs/heads/main', run_id: 7 }), groupOf({ event_name: 'workflow_dispatch', ref: 'refs/heads/main', run_id: 8 }), '按鈕每次各自一組')
  assert.equal(groupOf({ event_name: 'push', ref: 'refs/heads/fix/r3', run_id: 1 }), groupOf({ event_name: 'push', ref: 'refs/heads/fix/r3', run_id: 2 }), '同一條分支的兩次 push 必須同一組(後一次取代前一次)')
  assert.notEqual(groupOf({ event_name: 'push', ref: 'refs/heads/fix/r3', run_id: 1 }), groupOf({ event_name: 'push', ref: 'refs/heads/fix/other', run_id: 1 }), '不同分支的 push 互不影響')
  assert.ok(!dispatches.includes(groupOf({ event_name: 'push', ref: 'refs/heads/main', run_id: 101 })), 'push 的組與 dispatch 的組不得重疊')
  assert.equal(cancels({ event_name: 'push' }), true)
  for (const event_name of ['repository_dispatch', 'workflow_dispatch', 'schedule']) assert.equal(cancels({ event_name }), false, `${event_name} 不得取消執行中的 run`)

  // (2) 閘:只在 push、不用容器、沒有自己的權限、只稀疏簽出請求檔與判定腳本、輸出 rebake;重拍 job needs 它並以它的輸出決定 push 時跑不跑
  const visualJob = document.jobs['visual-regression']
  const gateJob = document.jobs['rebake-gate']
  assert.ok(gateJob, '必須有 rebake-gate job')
  assert.deepEqual(Object.keys(document.jobs), ['rebake-gate', 'visual-regression', 'write-back-approved'])
  assert.equal(gateJob.if, "${{ github.event_name == 'push' }}", '閘只在 push 跑')
  assert.equal(gateJob['runs-on'], 'ubuntu-24.04')
  assert.equal(gateJob.container, undefined, '閘是輕量 job,不用容器')
  assert.equal(gateJob.permissions, undefined, '閘不得自己加權限(沿用 contents: read)')
  assert.ok(Number.isInteger(gateJob['timeout-minutes']) && gateJob['timeout-minutes'] <= 10, '閘要有短逾時')
  assert.deepEqual(gateJob.outputs, { rebake: '${{ steps.gate.outputs.rebake }}' })
  assert.equal(gateJob.steps.length, 3, '閘只有三步:簽出 / node / 判定')
  const [gateCheckout, gateNode, gateStep] = gateJob.steps
  assert.equal(gateCheckout.uses, visualJob.steps[0].uses, '閘的 checkout 與重拍 job 用同一個釘死的版本')
  assert.deepEqual(gateCheckout.with, {
    'persist-credentials': false,
    // .node-version:setup-node 讀 Node 版本正本(scripts/gates/static/node-version-ssot-invariant.mjs 守「稀疏簽出要含它」)
    'sparse-checkout': `${REBAKE_REQUEST_PATH}\nscripts/gates/static/visual-rebake-request.mjs\n.node-version\n`,
    'sparse-checkout-cone-mode': false,
  }, '閘只稀疏簽出請求檔、判定腳本與 Node 版本正本')
  const visualNode = visualJob.steps.find((step) => String(step.uses).startsWith('actions/setup-node@'))
  assert.equal(gateNode.uses, visualNode.uses, '閘的 setup-node 與重拍 job 用同一個釘死的版本')
  assert.equal(gateNode.with['node-version-file'], '.node-version', '閘讀 Node 版本正本')
  assert.equal(visualNode.with['node-version-file'], '.node-version', '重拍 job 讀同一份 Node 版本正本')
  assert.equal(gateStep.id, 'gate')
  assert.equal(gateStep.run, `node scripts/gates/static/visual-rebake-request.mjs --gate --file ${REBAKE_REQUEST_PATH} --github-output "$GITHUB_OUTPUT"`)
  assert.deepEqual(visualJob.needs, ['rebake-gate'])
  assert.equal(visualJob.if, "${{ !cancelled() && (github.event_name != 'push' || needs.rebake-gate.outputs.rebake == 'true') }}")
  const jobRuns = ({ event_name, rebake = '' }) => Boolean(evaluateExpression(visualJob.if, { github: { event_name }, needs: { 'rebake-gate': { outputs: { rebake } } }, cancelled: false }))
  assert.equal(jobRuns({ event_name: 'push', rebake: 'true' }), true)
  assert.equal(jobRuns({ event_name: 'push', rebake: 'false' }), false, '閘判略過 → 重拍 job 不跑')
  assert.equal(jobRuns({ event_name: 'push', rebake: '' }), false, '閘紅了(沒有輸出)→ 重拍 job 不跑')
  for (const event_name of ['schedule', 'workflow_dispatch', 'repository_dispatch']) assert.equal(jobRuns({ event_name }), true, `${event_name}:閘被略過,重拍 job 仍照常跑`)

  // 讀請求檔的那一步:只在 push、排在簽出之後與 Resolve reference ref 之前、命令逐字固定
  const steps = visualJob.steps
  const names = steps.map((step) => step.name ?? step.uses)
  const readIdx = names.indexOf('Read the rebake request(只在 push 事件)')
  const resolveIdx = names.indexOf(MIRRORED_CONTAINER_STEPS[1])
  const checkoutIdx = names.findIndex((name) => String(name).startsWith('actions/checkout@'))
  assert.ok(checkoutIdx >= 0 && readIdx > checkoutIdx && readIdx < resolveIdx, '讀請求檔必須在簽出之後、Resolve reference ref 之前(那一步讀的 REFERENCE_REF 要是請求檔的值)')
  const readStep = steps[readIdx]
  assert.equal(readStep.if, "${{ github.event_name == 'push' }}", '只在 push 事件讀請求檔;其他事件的值已在 job env')
  assert.equal(readStep.run, `node scripts/gates/static/visual-rebake-request.mjs --file ${REBAKE_REQUEST_PATH} --github-env "$GITHUB_ENV"`)
  // GitHub 的優先序:步驟層 env 會蓋過 GITHUB_ENV —— 任何步驟自己設這兩個名字,請求檔的值就被蓋回去
  for (const step of steps) {
    for (const name of ['UPDATE_BASELINE', 'REFERENCE_REF']) assert.ok(!step.env || !(name in step.env), `步驟「${step.name ?? step.uses}」不得在步驟層設 ${name}(會蓋過 GITHUB_ENV)`)
  }
  // job env 對 push 事件只會落到預設:兩個運算式只讀 inputs / client_payload(push 時兩者都空)
  const jobEnv = visualJob.env
  assert.match(jobEnv.UPDATE_BASELINE, /^\$\{\{ \(inputs\.update_baseline == true \|\| github\.event\.client_payload\.update_baseline == true \|\| github\.event\.client_payload\.update_baseline == 'true'\) && 'true' \|\| 'false' \}\}$/)
  assert.equal(jobEnv.REFERENCE_REF, "${{ inputs.reference_ref || github.event.client_payload.reference_ref || '' }}")

  // (3) 照搬的步驟:整個 step 區塊(name / env / run)逐字相同,不只 run 內容
  const ciSource = readWorkflow('ci.yml')
  const containerSource = ciSource.slice(ciSource.indexOf('\n  container-closed-git:\n'))
  for (const name of MIRRORED_CONTAINER_STEPS) {
    const visual = stepBlock(source, name)
    const container = stepBlock(containerSource, name)
    assert.ok(visual && container, `兩支 workflow 都必須有「${name}」`)
    assert.equal(container, visual, `「${name}」兩邊的整個 step 區塊必須逐字相同`)
  }
  // PR 閘在同一個映像裡先跑這條路用到的三支對照組
  for (const command of ['node scripts/gates/static/visual-rebake-request.mjs --selftest', 'node scripts/gates/static/visual-baseline-review-package.mjs --selftest', 'node scripts/tests/tools/test-apply-approved-baselines.mjs', 'node scripts/gates/static/visual-approved-baselines.mjs --selftest', 'node scripts/gates/static/visual-approved-write-back.mjs --selftest']) {
    assert.ok(containerSource.includes(`          ${command}\n`), `ci.yml container-closed-git 必須跑:${command}`)
  }
  // BL-309:PR 必過(container-closed-git 在 verify 的 needs 裡)比對核准清單與已提交基準 —— 核准了卻沒換就合併 = main 每週排程紅
  const ciDocument = loadYaml(ciSource)
  assert.ok(ciDocument.jobs.verify.needs.includes('container-closed-git'), 'container-closed-git 必須在必過的 verify fan-in 裡')
  assert.ok(ciDocument.jobs['container-closed-git'].steps.some((step) => step.run === 'node scripts/gates/static/visual-approved-baselines.mjs --check-branch' && !('if' in step) && !('continue-on-error' in step)),
    'ci.yml container-closed-git 必須無條件跑 visual-approved-baselines.mjs --check-branch(不得 if / continue-on-error)')

  // (5) 審核包:歸因紅了也建包(user 才看得到要查哪幾張),重拍 / 穩定性紅了 → 歸因被略過 → 不建包;上傳只看建包成功
  const packageStep = steps.find((step) => step.id === 'review-package')
  assert.ok(packageStep, '必須有建審核包的步驟(id: review-package)')
  assert.equal(packageStep.if, "${{ !cancelled() && env.UPDATE_BASELINE == 'true' && (steps.attribution.outcome == 'success' || steps.attribution.outcome == 'failure') }}")
  assert.ok(steps.findIndex((step) => step.id === 'attribution') < steps.indexOf(packageStep), '審核包在歸因之後')
  const upload = steps.find((step) => step.with?.name === 'visual-baselines-recaptured')
  assert.equal(upload.if, "${{ !cancelled() && env.UPDATE_BASELINE == 'true' && steps.review-package.outcome == 'success' }}")
  assert.equal(upload.with.path, '.git/governance-runtime/evidence/visual/baseline-review/')

  // (6) BL-309:變動表註解 → 分支上提交的核准清單 → 用這一輪的審核包驗 → 已核准基準 artifact。都排在建包之後、只看建包成功;
  // 不 commit、不 push(上面「這個 job 不得自己 commit / push baseline」與 permissions 只有 contents: read 仍成立)
  const reviewDir = '.git/governance-runtime/evidence/visual/baseline-review'
  const tableStep = steps.find((step) => step.id === 'change-table')
  assert.ok(tableStep, '必須有印變動表的步驟(id: change-table)')
  assert.equal(tableStep.if, "${{ !cancelled() && env.UPDATE_BASELINE == 'true' && steps.review-package.outcome == 'success' }}")
  assert.equal(tableStep.run, `node scripts/gates/static/visual-approved-baselines.mjs --selftest\nnode scripts/gates/static/visual-approved-baselines.mjs --table --package ${reviewDir}\n`)
  const approvedStep = steps.find((step) => step.id === 'approved')
  assert.ok(approvedStep, '必須有套用核准清單的步驟(id: approved)')
  assert.equal(approvedStep.if, "${{ !cancelled() && env.UPDATE_BASELINE == 'true' && steps.review-package.outcome == 'success' }}")
  assert.equal(approvedStep.run, `node scripts/gates/static/visual-approved-baselines.mjs --apply --package ${reviewDir} --out .git/governance-runtime/evidence/visual/baseline-approved --github-output "$GITHUB_OUTPUT"`)
  const approvedUpload = steps.find((step) => step.with?.name === 'visual-baselines-approved')
  assert.ok(approvedUpload, '已核准基準必須以 artifact visual-baselines-approved 上傳')
  assert.equal(approvedUpload.uses, upload.uses, '與審核包用同一個釘死的 upload-artifact')
  assert.equal(approvedUpload.if, "${{ !cancelled() && steps.approved.outputs.approved == 'true' }}")
  assert.equal(approvedUpload.with.path, '.git/governance-runtime/evidence/visual/baseline-approved/')
  assert.equal(approvedUpload.with['if-no-files-found'], 'error')
  const order = [packageStep, tableStep, upload, approvedStep, approvedUpload].map((step) => steps.indexOf(step))
  assert.deepEqual([...order].sort((a, b) => a - b), order, '順序:建包 → 變動表 → 上傳審核包 → 套用核准清單 → 上傳已核准基準')

  // BL-308:內容斷言(幾何 / 對比)獨立一步,排在審核包之後、紅了照樣讓 job 紅;穩定性那一步只要跑過(紅或綠)就要判,不得跳過
  const contentStep = steps.find((step) => step.run === 'node scripts/gates/browser/visual-audit.mjs --judge=content')
  assert.ok(contentStep, '必須有判內容的步驟(--judge=content)')
  assert.ok(steps.indexOf(contentStep) > steps.indexOf(approvedUpload), '內容斷言排在審核包與已核准基準之後')
  assert.equal(contentStep.if, "${{ !cancelled() && env.UPDATE_BASELINE == 'true' && (steps.stability.outcome == 'success' || steps.stability.outcome == 'failure') }}")
  assert.ok(!('continue-on-error' in contentStep), '內容斷言紅了要讓 job 紅')
  assert.match(steps.find((step) => step.id === 'stability')?.run ?? '', /--judge=stability/, 'id: stability 就是那一步')

  // (7) BL-309 寫回(2026-12-08 user 授權 bl309-impl.md 第 4 段的 (A)):權限範圍封閉 —— 只有這個 job 有 contents: write(上面 (1));
  // 不讀 secret(上面 (1) 的 secrets. 斷言);github.token 只在推送那一步的 env;只在 push 且 approved == 'true';
  // 不裝依賴;只寫驗過的那幾張;只准快轉、不 force、不寫 main
  assert.deepEqual(visualJob.outputs, { approved: '${{ steps.approved.outputs.approved }}' }, '重拍 job 把套用那一步的 approved 轉成 job 輸出')
  const writeJob = document.jobs['write-back-approved']
  assert.deepEqual(writeJob.needs, ['visual-regression'])
  assert.equal(writeJob.if, "${{ !cancelled() && github.event_name == 'push' && needs.visual-regression.outputs.approved == 'true' }}")
  const writes = ({ event_name, approved = '', cancelled = false }) => Boolean(evaluateExpression(writeJob.if, { github: { event_name }, needs: { 'visual-regression': { outputs: { approved } } }, cancelled }))
  assert.equal(writes({ event_name: 'push', approved: 'true' }), true, 'push + approved=true → 寫回')
  assert.equal(writes({ event_name: 'push', approved: 'false' }), false, 'approved=false(沒有清單 / 全部已套用 / 驗不過)→ 不寫回')
  assert.equal(writes({ event_name: 'push', approved: '' }), false, '套用那一步沒跑(沒有輸出)→ 不寫回')
  assert.equal(writes({ event_name: 'push', approved: 'true', cancelled: true }), false, '取消 → 不寫回')
  for (const event_name of ['schedule', 'workflow_dispatch', 'repository_dispatch']) assert.equal(writes({ event_name, approved: 'true' }), false, `${event_name} 不寫回(只寫被推上來的分支)`)
  assert.equal(writeJob['runs-on'], 'ubuntu-24.04')
  assert.equal(writeJob.container, undefined, '寫回 job 不用容器')
  assert.ok(Number.isInteger(writeJob['timeout-minutes']) && writeJob['timeout-minutes'] <= 15, '寫回 job 要有短逾時')
  assert.equal(writeJob.env, undefined, '寫回 job 不設 job 層 env(token 只准在推送那一步)')
  const writeSource = source.slice(source.indexOf('\n  write-back-approved:\n'))
  assert.doesNotMatch(writeSource, /\bnpm\b|\bnpx\b/, '寫回 job 不裝依賴、不跑 npm(寫回驗證只用 node 內建模組)')
  assert.equal(writeJob.steps.length, 5, '寫回 job 只有五步:簽出 / node / 下載已核准基準 / 驗並寫 / commit + 推')
  const [writeCheckout, writeNode, writeDownload, writeVerify, writePush] = writeJob.steps
  assert.equal(writeCheckout.uses, visualJob.steps[0].uses, '與重拍 job 同一個釘死的 checkout')
  assert.deepEqual(writeCheckout.with, { 'persist-credentials': false, ref: '${{ github.sha }}' }, '簽出被推上來的那個 commit、不留憑證')
  assert.equal(writeNode.uses, visualNode.uses, '與重拍 job 同一個釘死的 setup-node')
  assert.deepEqual(writeNode.with, { 'node-version-file': '.node-version' })
  assert.match(String(writeDownload.uses), /^actions\/download-artifact@[0-9a-f]{40}$/, 'download-artifact 釘死 commit')
  assert.deepEqual(writeDownload.with, { name: 'visual-baselines-approved', path: '${{ runner.temp }}/baseline-approved' }, '只下載同一個 run 的已核准基準')
  assert.equal(writeVerify.run, 'node scripts/gates/static/visual-approved-write-back.mjs --write --approved "$RUNNER_TEMP/baseline-approved" --paths-out "$RUNNER_TEMP/write-back.paths" --message-out "$RUNNER_TEMP/write-back.message"')
  for (const step of [writeCheckout, writeNode, writeDownload, writeVerify]) assert.equal(step.env, undefined, `「${step.name ?? step.uses}」不得帶 env(token 只准在推送那一步)`)
  assert.deepEqual(writePush.env, { GH_TOKEN: '${{ github.token }}' }, '推送那一步只拿 github.token')
  assert.equal((writeSource.match(/github\.token/g) ?? []).length, 1, 'github.token 在寫回 job 只出現一次(推送那一步的 env)')
  const pushRun = String(writePush.run)
  assert.match(pushRun, /\[ "\$branch" != main \]/, '不寫回 main')
  assert.match(pushRun, /\[ "\$remote" = "\$GITHUB_SHA" \]/, '遠端分支 ≠ 重拍的 commit → 紅(只准快轉)')
  assert.match(pushRun, /^ *git add -- infra\/governance\/baseline\/visual\/curated$/m, '只暫存 curated/')
  assert.match(pushRun, /\[ "\$\(git diff --cached --name-only \| sort\)" = "\$\(sort "\$RUNNER_TEMP\/write-back\.paths"\)" \]/, '暫存的檔必須恰好是驗過的那幾個')
  assert.deepEqual(pushRun.match(/^ *git push .*$/gm)?.map((line) => line.trim()), ['git push origin "HEAD:refs/heads/$branch"'], '只有一行推送,推回被推上來的那條分支')
  assert.doesNotMatch(pushRun, /--force|--mirror|--all|--tags|--delete|\s-f\b|\s\+HEAD|"\+/, '推送不得 force / 刪除 / 推 tag')
  assert.ok(pushRun.indexOf('git add') > pushRun.indexOf('git ls-remote') && pushRun.indexOf('git push') > pushRun.indexOf('git commit'), '順序:比遠端 → 暫存 → commit → 推')

  // workflow 以路徑呼叫的五支 CLI 真的會跑:它們都有「被 import 時不跑」的守衛,守衛若判錯,CLI 會靜默 exit 0(假綠)
  // 五次呼叫逐一寫成字面路徑(cwd = ROOT):harness 來源政策要求 node 的腳本運算元可靜態審查
  //(infra/governance/lib/harness-source-inventory.mjs「unreviewable Node pre-script argv」),迴圈變數與 resolve() 都讀不出值
  const selftests = [
    ['scripts/gates/static/visual-rebake-request.mjs', /✓ visual-rebake-request selftest/, spawnSync(process.execPath, ['scripts/gates/static/visual-rebake-request.mjs', '--selftest'], { cwd: ROOT, encoding: 'utf8' })],
    ['scripts/gates/static/visual-baseline-review-package.mjs', /✓ visual-baseline-review-package selftest/, spawnSync(process.execPath, ['scripts/gates/static/visual-baseline-review-package.mjs', '--selftest'], { cwd: ROOT, encoding: 'utf8' })],
    ['scripts/gates/static/visual-baseline-diff-report.mjs', /✓ visual-baseline-diff-report selftest/, spawnSync(process.execPath, ['scripts/gates/static/visual-baseline-diff-report.mjs', '--selftest'], { cwd: ROOT, encoding: 'utf8' })],
    ['scripts/gates/static/visual-approved-baselines.mjs', /✓ visual-approved-baselines selftest/, spawnSync(process.execPath, ['scripts/gates/static/visual-approved-baselines.mjs', '--selftest'], { cwd: ROOT, encoding: 'utf8' })],
    ['scripts/gates/static/visual-approved-write-back.mjs', /✓ visual-approved-write-back selftest/, spawnSync(process.execPath, ['scripts/gates/static/visual-approved-write-back.mjs', '--selftest'], { cwd: ROOT, encoding: 'utf8' })],
  ]
  for (const [script, marker, r] of selftests) {
    assert.equal(r.status, 0, `${script} --selftest:${r.stderr}`)
    assert.match(r.stdout, marker, `${script} 以路徑呼叫時沒有真的執行(守衛判錯 = 靜默 exit 0)`)
  }

  // 已提交的請求檔(若有)必須能被同一支解析器讀懂 —— 壞的請求在 PR 閘就紅,不等到 push 觸發才紅
  const committedRequest = resolve(ROOT, REBAKE_REQUEST_PATH)
  try {
    const text = readFileSync(committedRequest, 'utf8')
    const parsed = parseRebakeRequest(text)
    assert.ok(parsed.ok, `已提交的重拍請求檔不合格:${parsed.errors?.join(' / ')}`)
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }

  // (4) 實跑:workflow 裡真的那幾步依序在夾具跑 —— 閘(在只有兩個檔的稀疏目錄,證明稀疏簽出就夠)→ 重拍 job 的 if(求值)
  //     → 讀請求檔 → Resolve reference ref;GITHUB_OUTPUT / GITHUB_ENV 依 GitHub 規則疊加(後寫的蓋前面、蓋過 job env)
  const resolveStep = steps[resolveIdx]
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'rebake-request-env-')))
  try {
    const hermetic = { HOME: join(base, 'home'), GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', LC_ALL: 'C' }
    mkdirSync(hermetic.HOME)
    const gitEnv = { ...process.env, ...hermetic, GIT_AUTHOR_NAME: 'f', GIT_AUTHOR_EMAIL: 'f@example.invalid', GIT_COMMITTER_NAME: 'f', GIT_COMMITTER_EMAIL: 'f@example.invalid' }
    const git = (cwd, args) => {
      const r = spawnSync('git', args, { cwd, encoding: 'utf8', env: gitEnv })
      assert.equal(r.status, 0, `fixture git ${args.join(' ')}:${r.stderr}`)
      return r.stdout.trim()
    }
    const repo = join(base, 'repo')
    mkdirSync(join(repo, 'scripts', 'gates', 'static'), { recursive: true })
    git(repo, ['init', '-q'])
    for (const [i, tag] of ['v0.1.0-beta.1', 'v0.1.0-beta.2'].entries()) {
      writeFileSync(join(repo, 'f.txt'), `${i}\n`)
      git(repo, ['add', 'f.txt'])
      git(repo, ['commit', '-q', '-m', `c${i}`])
      git(repo, ['tag', tag])
    }
    git(repo, ['update-ref', 'refs/remotes/origin/main', 'HEAD'])
    // 讀請求檔的 CLI 在夾具裡就是同一支(複製,不改一個位元組)
    const cli = readFileSync(resolve(ROOT, 'scripts/gates/static/visual-rebake-request.mjs'))
    writeFileSync(join(repo, 'scripts/gates/static/visual-rebake-request.mjs'), cli)
    const fakeBin = join(base, 'bin')
    mkdirSync(fakeBin)
    writeFileSync(join(fakeBin, 'curl'), '#!/bin/sh\nout=""\nwhile [ $# -gt 0 ]; do [ "$1" = "-o" ] && { out="$2"; shift; }; shift; done\nprintf \'{"draft":false}\' > "$out"\nprintf 200\n')
    chmodSync(join(fakeBin, 'curl'), 0o755)
    const readKeyValues = (file) => {
      const out = {}
      for (const line of readFileSync(file, 'utf8').split('\n').filter(Boolean)) {
        const eq = line.indexOf('=')
        assert.ok(eq > 0, `GITHUB_ENV / GITHUB_OUTPUT 只准 NAME=value 形狀:${line}`)
        out[line.slice(0, eq)] = line.slice(eq + 1)
      }
      return out
    }
    const runStep = (run, env, cwd = repo) => {
      const runnerTemp = mkdtempSync(join(base, 'runner-'))
      const githubEnv = join(runnerTemp, 'github-env')
      const githubOutput = join(runnerTemp, 'github-output')
      writeFileSync(githubEnv, '')
      writeFileSync(githubOutput, '')
      // 同上:步驟原文寫成腳本檔再執行,不用 `bash -c <字串>`(harness 來源政策)
      const stepFile = join(runnerTemp, 'step.sh')
      writeFileSync(stepFile, run)
      const r = spawnSync('bash', ['-eo', 'pipefail', '--', stepFile], {
        cwd,
        encoding: 'utf8',
        env: { ...process.env, ...hermetic, PATH: `${fakeBin}:${process.env.PATH}`, GITHUB_WORKSPACE: cwd, RUNNER_TEMP: runnerTemp, GITHUB_ENV: githubEnv, GITHUB_OUTPUT: githubOutput, GITHUB_REPOSITORY: 'owner/repo', GITHUB_TOKEN: 'fixture', ...env },
      })
      return { status: r.status, stderr: r.stderr ?? '', stdout: r.stdout ?? '', githubEnv, githubOutput }
    }
    const placeRequest = (root, request) => {
      const requestPath = join(root, REBAKE_REQUEST_PATH)
      rmSync(requestPath, { force: true })
      if (request !== undefined) {
        mkdirSync(dirname(requestPath), { recursive: true })
        writeFileSync(requestPath, typeof request === 'string' ? request : JSON.stringify(request))
      }
    }
    // 模擬一次 run:閘(只在 push)→ 重拍 job 的 if → job env(依事件)→ 讀請求檔(只在 push)→ Resolve reference ref
    const simulate = ({ event, ref = 'refs/heads/fix/r3', request, payload = {} }) => {
      const refName = ref.replace(/^refs\/(?:heads|tags)\//, '')
      const pushEnv = { GITHUB_EVENT_NAME: event, GITHUB_REF: ref, GITHUB_REF_NAME: refName }
      placeRequest(repo, request)
      let rebake = ''
      if (evaluateExpression(gateJob.if, { github: { event_name: event } })) {
        // 稀疏簽出:只有請求檔(若在)與判定腳本 —— 腳本若多 import 任何東西,這裡就跑不起來
        const sparse = mkdtempSync(join(base, 'sparse-'))
        mkdirSync(join(sparse, 'scripts', 'gates', 'static'), { recursive: true })
        writeFileSync(join(sparse, 'scripts/gates/static/visual-rebake-request.mjs'), cli)
        placeRequest(sparse, request)
        const gate = runStep(gateStep.run, pushEnv, sparse)
        if (gate.status !== 0) return { failedAt: 'gate', stderr: gate.stderr, githubOutput: readFileSync(gate.githubOutput, 'utf8') }
        rebake = readKeyValues(gate.githubOutput).rebake ?? ''
        assert.ok(['true', 'false'].includes(rebake), `閘必須輸出 rebake=true|false,得到 ${JSON.stringify(readFileSync(gate.githubOutput, 'utf8'))}`)
      }
      if (!jobRuns({ event_name: event, rebake })) return { skipped: true, rebake }
      // job env:按鈕 / API 的值只在各自的事件出現(這裡照 workflow 的運算式語意代入);push 與排程兩者皆空 → 預設
      const env = {
        ...pushEnv,
        UPDATE_BASELINE: event === 'repository_dispatch' && payload.update_baseline === true ? 'true' : 'false',
        REFERENCE_REF: (event === 'repository_dispatch' && payload.reference_ref) || '',
      }
      if (evaluateExpression(readStep.if, { github: { event_name: event } })) {
        const read = runStep(readStep.run, env)
        if (read.status !== 0) return { failedAt: 'read-request', stderr: read.stderr, githubEnv: readFileSync(read.githubEnv, 'utf8') }
        Object.assign(env, readKeyValues(read.githubEnv))
      }
      const resolved = runStep(resolveStep.run, env)
      if (resolved.status !== 0) return { failedAt: 'resolve', stderr: resolved.stderr }
      return Object.assign(env, readKeyValues(resolved.githubEnv))
    }
    const shaOf = (tag) => git(repo, ['rev-parse', `${tag}^{commit}`])
    const good = { schemaVersion: 1, branch: 'fix/r3', update_baseline: true, reference_ref: 'v0.1.0-beta.1', reason: 'R3 圖組重拍,給 user 逐張看', requestedAt: '2026-10-14T21:30:00+08:00' }
    // push + 給這條分支的請求 + 指定參考 → 後面的步驟看到 UPDATE_BASELINE=true、REFERENCE_REF=那個 tag 的 40 碼(不是最新 release)
    const pinned = simulate({ event: 'push', request: good })
    assert.equal(pinned.failedAt, undefined, pinned.stderr)
    assert.equal(pinned.skipped, undefined, '給這條分支的請求必須重拍')
    assert.equal(pinned.UPDATE_BASELINE, 'true')
    assert.equal(pinned.REFERENCE_REF, shaOf('v0.1.0-beta.1'), '請求檔的 reference_ref 必須流到 Resolve reference ref 並被解析成 40 碼')
    // push + 參考留空 → 走預設路徑(最近一次已發布的 release)
    const latest = simulate({ event: 'push', request: { ...good, reference_ref: '' } })
    assert.equal(latest.REFERENCE_REF, shaOf('v0.1.0-beta.2'))
    // push + 只比對
    assert.equal(simulate({ event: 'push', request: { ...good, update_baseline: false } }).UPDATE_BASELINE, 'false')
    // 閘的「略過、不紅」兩面:別條分支留下的請求(合併 / rebase main 帶進來的)、請求檔已刪(合併前的最後一步)
    for (const [why, args] of [
      ['請求寫的是別條分支', { event: 'push', request: { ...good, branch: 'feat/other' } }],
      ['請求檔已刪除', { event: 'push' }],
    ]) {
      const got = simulate(args)
      assert.equal(got.failedAt, undefined, `${why}:閘不得紅(${got.stderr})`)
      assert.deepEqual(got, { skipped: true, rebake: 'false' }, `${why}:閘必須輸出 rebake=false,重拍 job 略過`)
    }
    // 閘的「紅」:形狀不合格(不得因為分支不符就吞掉)/ 在 main → 閘就紅,GITHUB_OUTPUT 一行都沒寫,重拍 job 不跑
    for (const [why, args, pattern] of [
      ['字串布林', { event: 'push', request: { ...good, update_baseline: 'true' } }, /JSON 布林/],
      ['短 SHA', { event: 'push', request: { ...good, reference_ref: shaOf('v0.1.0-beta.1').slice(0, 8) } }, /短 SHA/],
      ['缺 branch(舊形狀)', { event: 'push', request: (({ branch: _b, ...rest }) => rest)(good) }, /缺欄位:branch/],
      ['形狀不合格且分支不符', { event: 'push', request: { ...good, branch: 'feat/other', update_baseline: 'true' } }, /JSON 布林/],
      ['main 分支', { event: 'push', ref: 'refs/heads/main', request: good }, /main 不收重拍請求/],
    ]) {
      const got = simulate(args)
      assert.equal(got.failedAt, 'gate', `${why}:必須在閘那一步紅`)
      assert.match(got.stderr, pattern, `${why}:錯誤沒指名`)
      assert.equal(got.githubOutput, '', `${why}:GITHUB_OUTPUT 必須一行都沒寫`)
    }
    // 第二道:閘被改壞、重拍 job 照樣跑時,讀請求那一步自己也拒絕別條分支的請求與已刪的檔(GITHUB_ENV 一行都不寫)
    for (const [why, request, pattern] of [
      ['別條分支的請求', { ...good, branch: 'feat/other' }, /不屬於這次推送/],
      ['請求檔已刪除', undefined, /請求檔不在/],
    ]) {
      placeRequest(repo, request)
      const read = runStep(readStep.run, { GITHUB_EVENT_NAME: 'push', GITHUB_REF: 'refs/heads/fix/r3', GITHUB_REF_NAME: 'fix/r3' })
      assert.notEqual(read.status, 0, `讀請求那一步對「${why}」必須紅`)
      assert.match(read.stderr, pattern, `讀請求那一步對「${why}」錯誤沒指名`)
      assert.equal(readFileSync(read.githubEnv, 'utf8'), '', `讀請求那一步對「${why}」不得寫 GITHUB_ENV`)
    }
    // 其他事件不碰請求檔:repository_dispatch 時就算 repo 裡有一份「要重拍」的請求檔,也只看 payload
    const dispatch = simulate({ event: 'repository_dispatch', request: good, payload: { update_baseline: false } })
    assert.equal(dispatch.UPDATE_BASELINE, 'false', 'repository_dispatch 不得讀請求檔')
    assert.equal(dispatch.REFERENCE_REF, shaOf('v0.1.0-beta.2'))
    assert.equal(simulate({ event: 'schedule', request: good }).UPDATE_BASELINE, 'false', '排程不得讀請求檔')
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

// ── BL-276(0.1.0-beta.161):量字幾何的瀏覽器閘只認一份「中文由中文字型畫」的確認 ──
// CI 裝了固定版本中文字型之後,五支原本各自補洞的閘(模擬 8px 字寬 / 撐寬 / 收窄 / 插字 / 各自判儀器失效)收斂成呼叫
// scripts/lib/cjk-font-probe.mjs 的 probeCjkFont;前提不成立 = 儀器失效。之後新寫的瀏覽器閘只要量字幾何,就必須呼叫它,
// 或在檔內宣告 `@font-independent: <理由>`(理由要說得出量的是什麼、為什麼不靠中文字寬)。
const FONT_PROBE_GATES = Object.freeze([
  'scripts/gates/browser/steps-connector-geometry-invariant.mjs',
  'scripts/gates/browser/overflow-reveal-selected-invariant.mjs',
  'scripts/gates/browser/header-tabs-slot-invariants.mjs',
  'scripts/gates/browser/searchable-menu-focus-invariant.mjs',
  'scripts/gates/browser/hover-reveal-no-reserve-invariant.mjs',
])
/** 五支閘拿掉的各自補洞:回來就紅 */
const RETIRED_FONT_WORKAROUNDS = Object.freeze([
  /\bforceOverflow\b/, /\bstarve\b/, /__hrEnsureCover|__hrCoverSelfCheck/, /simulate-ci-glyphs|SIMULATE_CI_GLYPHS/, /\bnarrowGlyphCss\b|\bTARGET_GLYPH_PX\b/,
])
/** 量字幾何的訊號(只看程式碼行,註解不算):量文字範圍、量字寬、單字字形、處理中文字型 */
const TEXT_GEOMETRY_SIGNAL = /createRange\(|measureText\(|字寬|glyph|中文字型/i
const codeOnlyLines = (src) => maskComments(src, { kind: 'ts' })
// import 指名的檔(相對於閘自己的位置解開)必須就是 scripts/lib/cjk-font-probe.mjs —— 閘住哪個子資料夾都一樣判(BL-315)
const callsCjkProbe = (src, file) => [...src.matchAll(/(?:from|import\()\s*'(\.{1,2}\/[^']*cjk-font-probe\.mjs)'/g)].some((m) => join(dirname(file), m[1]) === join('scripts', 'lib', 'cjk-font-probe.mjs')) && /\bprobeCjkFont\(/.test(codeOnlyLines(src))
const declaresFontIndependent = (src) => /@font-independent:\s*\S.{11,}/.test(src)

/** 純函式:哪些量字幾何的瀏覽器閘沒有前提(呼叫共用確認 / 宣告理由)。2026-12-06 的凍結名單 12 支已逐支判定完、名單拿掉(BL-276) */
function fontPremiseProblems({ browserGates, read, pinned = FONT_PROBE_GATES }) {
  const problems = []
  for (const file of pinned) {
    const src = read(file)
    if (src == null) { problems.push(`${file}:檔案不見了`); continue }
    if (!browserGates.has(file)) problems.push(`${file}:不在任何裝 Chromium 的 job 裡跑`)
    if (!callsCjkProbe(src, file)) problems.push(`${file}:沒有 import scripts/lib/cjk-font-probe.mjs 並呼叫 probeCjkFont(五支閘的中文字型前提只認這一份)`)
    if (declaresFontIndependent(src)) problems.push(`${file}:這支靠中文字寬,不得宣告 @font-independent`)
    for (const re of RETIRED_FONT_WORKAROUNDS) if (re.test(codeOnlyLines(src))) problems.push(`${file}:拿掉的各自補洞 ${re} 回來了 —— 前提不成立要以儀器失效紅,不在閘裡自己補`)
  }
  for (const file of [...browserGates].sort()) {
    if (pinned.includes(file)) continue
    const src = read(file)
    if (src == null || !TEXT_GEOMETRY_SIGNAL.test(codeOnlyLines(src))) continue
    if (callsCjkProbe(src, file) || declaresFontIndependent(src)) continue
    const hit = codeOnlyLines(src).match(TEXT_GEOMETRY_SIGNAL)[0]
    problems.push(`${file}:量字幾何(${hit})卻沒有呼叫 scripts/lib/cjk-font-probe.mjs 的 probeCjkFont,也沒有在檔內宣告 \`@font-independent: <理由>\``)
  }
  return problems
}

/** 每個裝 Chromium 的 job 跑到的腳本(node scripts/…;npm run 別名照 package.json 展開,別名裡再 npm run 也展開) */
function browserJobScripts() {
  const ci = loadYaml(readWorkflow('ci.yml'))
  const pkg = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')).scripts ?? {}
  const out = new Set()
  const collect = (text, seen = new Set()) => {
    for (const m of text.matchAll(/scripts\/[\w./-]+\.mjs/g)) out.add(m[0])
    for (const m of text.matchAll(/npm run (?:--silent )?([\w:.-]+)/g)) {
      if (seen.has(m[1]) || !pkg[m[1]]) continue
      seen.add(m[1])
      collect(pkg[m[1]], seen)
    }
  }
  for (const job of Object.values(ci.jobs)) {
    const runs = (job.steps ?? []).map((step) => step.run ?? '').join('\n')
    if (/playwright install chromium/.test(runs)) collect(runs)
  }
  return out
}

test('BL-276 中文字型前提:註解記號在字串裡、量字的程式在後面也看得到(BL-817 同族)', () => {
  const problems = (source) => fontPremiseProblems({ browserGates: new Set(['scripts/gates/browser/probe.mjs']), read: () => source, pinned: [] })
  assert.equal(problems("const glob = 'src/*'\nconst r = document.createRange()\n/* 說明 */").length, 1)
  assert.deepEqual(problems('// document.createRange()\n/* 說明\n   measureText( 是舊寫法 */\nconst ok = 1'), [])
})

// 2026-12-26 run 52000244043:一格的字型來源卡住,等滿 120 秒才重試,光下載 224 秒,25 分的格子跑到 24.7 分。
test('BL-276 中文字型下載:一個來源卡住就改用另一個,第一個夠快就不多問,內容不對照樣紅', { timeout: 5_000 }, async () => {
  const good = Buffer.from('fonts-wqy-zenhei fixture')
  const pinned = { ...CJK_FONT, size: good.length, sha256: createHash('sha256').update(good).digest('hex'), urls: ['https://a.test/x.deb', 'https://b.test/x.deb'] }
  const [a, b] = pinned.urls
  const ok = (bytes) => async () => ({ ok: true, status: 200, arrayBuffer: async () => bytes })
  const gone = async () => ({ ok: false, status: 404 })
  // 卡住:一直不回,只有被叫停才結束(真的 fetch 也是這樣)
  const stuck = (_url, { signal }) => new Promise((_resolve, reject) => { signal.addEventListener('abort', () => reject(signal.reason), { once: true }) })
  const run = async (sources, headStartMs) => {
    const asked = []
    const fetchImpl = (url, options) => { asked.push(url); return sources[url](url, options) }
    const got = await downloadCjkFont(pinned, { fetchImpl, headStartMs, retryMs: 1 }).then((r) => r.url, (error) => error)
    return { got, asked }
  }
  assert.deepEqual(await run({ [a]: stuck, [b]: ok(good) }, 20), { got: b, asked: [a, b] }, '第一個卡住 → 改用第二個,不等它逾時')
  assert.deepEqual(await run({ [a]: ok(good), [b]: ok(good) }, 60_000), { got: a, asked: [a] }, '第一個給得出來 → 不多問')
  const slow = async (url, options) => { await new Promise((resolve) => { setTimeout(resolve, 50) }); return ok(good)(url, options) }
  assert.deepEqual(await run({ [a]: slow, [b]: ok(good) }, 60_000), { got: a, asked: [a] }, '第一個慢一點、還沒到該換的時候 → 照樣等它')
  assert.deepEqual(await run({ [a]: gone, [b]: ok(good) }, 60_000), { got: b, asked: [a, a, a, b] }, '第一個試滿三次都失敗 → 馬上問第二個,不等先跑的那段時間')
  assert.deepEqual(await run({ [a]: ok(Buffer.from('壞掉的內容')), [b]: ok(good) }, 60_000), { got: b, asked: [a, b] }, '內容不對 → 不重試同一個,直接換')
  let release
  const late = () => new Promise((resolve) => { release = () => resolve({ ok: true, status: 200, arrayBuffer: async () => good }) })
  const goneThenRelease = async () => { release(); return gone() }
  assert.equal((await run({ [a]: late, [b]: goneThenRelease }, 20)).got, a, '第二個也給不出來、第一個後來好了 → 用第一個')
  const failed = (await run({ [a]: gone, [b]: ok(Buffer.from('壞掉的內容')) }, 60_000)).got
  assert.ok(failed instanceof Error, '兩個來源都不對 → 紅')
  assert.match(failed.message, /a\.test\/x\.deb 第 3 次:HTTP 404/)
  assert.match(failed.message, /b\.test\/x\.deb:大小 /)
})

test('BL-276 中文字型前提:cjk-font-probe 判定表兩面', () => {
  const ok = (fonts, widthPx, extra = {}) => judgeCjkFont({ fonts, textLength: 11, widthPx, fontSizePx: 14, ...extra })
  const hira = [{ familyName: 'Hiragino Sans', glyphCount: 11 }]
  assert.deepEqual(ok(hira, 154), { ok: true, family: 'Hiragino Sans', em: 1, perCharPx: 14 }, '每字 14px、字級 14 = 1em → 成立')
  assert.match(ok(hira, 88).instrument, /0\.571em/, '每字 8px(CI 沒有中文字型時的缺字方塊)→ 儀器失效')
  assert.equal(ok(hira, 14 * 11 * CJK_EM_RANGE.min).ok, true, '下界 0.9em 算成立')
  assert.ok(ok(hira, 14 * 11 * 0.899).instrument, '0.899em → 儀器失效')
  assert.ok(ok(hira, 14 * 11 * 1.2).instrument, '1.2em → 儀器失效')
  assert.match(ok([], 154).instrument, /回空/, 'CDP 回空 = 量不到 → 儀器失效,不是綠')
  assert.match(ok([{ familyName: 'Hiragino Sans', glyphCount: 6 }, { familyName: 'LastResort', glyphCount: 5 }], 154).instrument, /不是由同一套字型畫/, '一半字由別套字型補 → 儀器失效')
  assert.ok(ok(hira, 0).instrument, '寬 0 → 量不到')
  assert.ok(ok(hira, Number.NaN).instrument, '寬 NaN → 量不到')
  assert.ok(judgeCjkFont({ fonts: hira, textLength: 0, widthPx: 154, fontSizePx: 14 }).instrument, '字數 0 → 量不到')
  assert.match(ok(hira, 154, { expectFamily: CJK_FONT.family }).instrument, /不是 CI 寫死的/, 'CI 上不是寫死的字族 → 儀器失效')
  assert.equal(ok([{ familyName: CJK_FONT.family, glyphCount: 11 }], 154, { expectFamily: CJK_FONT.family }).ok, true, 'CI 上是寫死的字族、字寬對 → 成立')
  assert.equal(expectedCjkFamily({ platform: 'linux', githubActions: true }), CJK_FONT.family, 'GitHub Actions 上的 Linux 指定寫死的字族')
  assert.equal(expectedCjkFamily({ platform: 'darwin', githubActions: false }), null, '本機不指定字族,只驗字寬')
  assert.equal(expectedCjkFamily({ platform: 'linux', githubActions: false }), null)
})

test('BL-276 量字幾何的瀏覽器閘:呼叫 probeCjkFont 或宣告 @font-independent;五支收斂閘不得退回各自補洞', () => {
  // 對照組(先證明該紅會紅):合成的閘與名單,每一種破法各紅在該紅處
  const gate = 'scripts/x-invariant.mjs'
  const probe = "import { probeCjkFont } from './lib/cjk-font-probe.mjs'\nconst r = await probeCjkFont(page)\n"
  const measuring = 'const g = document.createRange()\n'
  const run = (files, { pinned = [] } = {}) => fontPremiseProblems({
    browserGates: new Set(Object.keys(files)), read: (f) => files[f] ?? null, pinned,
  })
  assert.equal(run({ [gate]: measuring }).length, 1, '量字幾何、沒呼叫也沒宣告 → 紅')
  assert.match(run({ [gate]: measuring })[0], /createRange\(/, '紅的訊息指名哪一個訊號')
  assert.deepEqual(run({ [gate]: `// @font-independent: 只取字的左緣做對齊,左緣不隨字寬變\n${measuring}` }), [], '宣告理由 → 綠')
  assert.equal(run({ [gate]: `// @font-independent: 短\n${measuring}` }).length, 1, '理由太短 → 紅')
  assert.deepEqual(run({ [gate]: `${probe}${measuring}` }), [], '呼叫共用確認 → 綠')
  assert.equal(run({ [gate]: `// probeCjkFont(page)\n${measuring}` }).length, 1, '只在註解裡提到 probeCjkFont → 紅')
  assert.deepEqual(run({ [gate]: '// 這裡註解寫了 createRange() 但程式不量字\nconst a = 1\n' }), [], '訊號只在註解裡 → 不算量字')
  assert.equal(run({ [gate]: '' }, { pinned: [gate] }).length, 1, '五支之一沒有呼叫 probeCjkFont → 紅')
  assert.equal(run({ [gate]: `${probe}async function forceOverflow() {}\n` }, { pinned: [gate] }).length, 1, '五支之一退回各自補洞(forceOverflow)→ 紅')
  assert.equal(run({ [gate]: `${probe}const s = { starve: 'fit' }\n` }, { pinned: [gate] }).length, 1, '五支之一退回撐寬(starve)→ 紅')
  assert.equal(run({ [gate]: `${probe}// @font-independent: 這支其實靠中文字寬,不得宣告\n` }, { pinned: [gate] }).length, 1, '五支之一宣告不靠字型 → 紅')
  assert.equal(run({}, { pinned: [gate] }).length, 1, '五支之一檔案不見 → 紅')

  // 真的 repo
  const browserGates = browserJobScripts()
  assert.ok(browserGates.size > 100, `從 ci.yml 推出的瀏覽器 job 腳本只有 ${browserGates.size} 支 —— 推導壞了(2026-12-06 實得 165 支上下)`)
  const read = (file) => { try { return readFileSync(resolve(ROOT, file), 'utf8') } catch { return null } }
  assert.deepEqual(fontPremiseProblems({ browserGates, read }), [])
})

// 2026-12-07(0.1.0-beta.161 annot):CI run 47726911462 的 DataTable fast-scroll 那步紅,check-run 只有「Process completed with
// exit code 1」、日誌不准下載 → 根因查不到。改成 workflow 預設 shell 走 scripts/gates/static/ci-tail-keep-annotations.mjs --shell:
// 任何步驟失敗、自己又沒印 ::error 時,輸出最後幾行自動變成註解(檔頭「shell 模式」有依據與邊界)。
// 這裡守「每一步真的都走得到它」:腳本要在 repo 根才找得到(簽出之前 / 只簽子目錄 / 稀疏簽出 / working-directory 都會斷)。
const ANNOTATE_SCRIPT = 'scripts/gates/static/ci-tail-keep-annotations.mjs'
const ANNOTATE_SHELL = `node ${ANNOTATE_SCRIPT} --shell {0}`
const PLAIN_SHELL = 'bash -eo pipefail {0}'
// 前 6 支原本就是 bash -eo pipefail {0}(換成註解 shell 語意不變);第 7、8 支原本沒寫 shell(bash -e),每一步都是單一指令、沒有管線
// 發布後的兩個驗證 job 都簽出根目錄。只有不簽出程式碼的回報 job 使用 bash。
const ANNOTATED_WORKFLOWS = ['ci.yml', 'ci-red-cell-watch.yml', 'escape-focus-neighbours.yml', 'focus-deep-gates.yml', 'story-screenshots.yml', 'a11y-and-size.yml', 'visual-regression.yml', 'governance-harnesses.yml', 'packaging-canary.yml', 'verify-published-consumer.yml']
// 退回 bash 的 job(理由寫在各 job 的註解;下面的判定也驗「理由仍成立」—— 簽到完整 repo 根了就得拿掉)
// BL-340(2026-12-09):verify 改成簽出 repo 跑 --fan-in,不再退回 bash(走預設的註解 shell)
// 2026-12-19(0.1.0-beta.168 sched 包):四支排程 workflow 的 request-gate 同 rebake-gate,只稀疏簽出請求檔與判定腳本
const PLAIN_SHELL_JOBS = { 'verify-published-consumer.yml': ['report-scheduled-failure'], 'ci.yml': ['verify-authority-candidate'], 'visual-regression.yml': ['rebake-gate'], ...Object.fromEntries(SCHEDULED_RUN_WORKFLOWS.map((file) => [file, file === 'governance-harnesses.yml' ? [REQUEST_GATE_JOB, 'wait-for-ci'] : [REQUEST_GATE_JOB]])) }

function annotateShellProblems(file, doc, plainJobs = []) {
  const problems = []
  const isCheckout = (step) => String(step.uses ?? '').startsWith('actions/checkout@')
  if (doc.defaults?.run?.shell !== ANNOTATE_SHELL) problems.push(`${file}:workflow 預設 shell 不是「${ANNOTATE_SHELL}」`)
  for (const [id, job] of Object.entries(doc.jobs ?? {})) {
    if (job.uses) continue
    const steps = job.steps ?? []
    const jobShell = job.defaults?.run?.shell
    if (plainJobs.includes(id)) {
      if (jobShell !== PLAIN_SHELL) problems.push(`${file} ${id}:列在退回名單,job 層 shell 必須是「${PLAIN_SHELL}」`)
      const root = steps.find((step) => isCheckout(step) && !step.with?.path)
      const sparse = root?.with?.['sparse-checkout']
      if (root && !(typeof sparse === 'string' && !sparse.split('\n').includes(ANNOTATE_SCRIPT))) problems.push(`${file} ${id}:已經簽到含腳本的 repo 根,不該退回 bash —— 從退回名單拿掉`)
      continue
    }
    if (jobShell !== undefined) problems.push(`${file} ${id}:job 層 shell「${jobShell}」蓋掉了註解 shell(要退回就列進退回名單並在 job 寫理由)`)
    const firstCheckout = steps.findIndex(isCheckout)
    const first = steps[firstCheckout]
    if (firstCheckout < 0 || first.with?.path || first.with?.['sparse-checkout']) problems.push(`${file} ${id}:第一個 checkout 沒有簽完整的 repo 根,${ANNOTATE_SCRIPT} 不在`)
    steps.forEach((step, index) => {
      if (typeof step.run !== 'string') return
      const label = `${file} ${id}「${step.name ?? `第 ${index + 1} 步`}」`
      if (firstCheckout < 0 || index < firstCheckout) { problems.push(`${label}:在簽出之前跑,${ANNOTATE_SCRIPT} 還不存在`); return }
      const depth = step['working-directory'] ? String(step['working-directory']).split('/').filter((part) => part && part !== '.').length : 0
      const expected = `node ${'../'.repeat(depth)}${ANNOTATE_SCRIPT} --shell {0}`
      const shell = step.shell ?? ANNOTATE_SHELL
      if (shell !== expected) problems.push(`${label}:shell 是「${shell}」,應為「${expected}」`)
    })
  }
  return problems
}

test('任何 CI 步驟失敗都留下 check-run 註解:預設 shell 是 ci-tail-keep-annotations --shell,每一步都走得到它,退回 bash 的 job 理由仍成立', () => {
  // 對照組:每一種會讓腳本找不到 / 被蓋掉的形狀都必須紅,乾淨的必須綠
  const clean = () => ({
    defaults: { run: { shell: ANNOTATE_SHELL } },
    jobs: { gate: { steps: [{ uses: 'actions/checkout@x' }, { name: 'a', run: 'echo a' }, { name: 'b', 'working-directory': 'apps/template', shell: `node ../../${ANNOTATE_SCRIPT} --shell {0}`, run: 'npm run build' }] } },
  })
  assert.deepEqual(annotateShellProblems('w.yml', clean()), [], '乾淨的形狀必須綠')
  const mutate = (fn, plain = []) => { const doc = clean(); fn(doc); return annotateShellProblems('w.yml', doc, plain) }
  assert.match(mutate((d) => { d.defaults.run.shell = PLAIN_SHELL }).join('\n'), /workflow 預設 shell/, '預設退回 bash → 紅')
  assert.match(mutate((d) => { d.jobs.gate.steps.unshift({ name: 'early', run: 'echo early' }) }).join('\n'), /early」:在簽出之前跑/, '簽出前的 run 步驟 → 紅')
  assert.match(mutate((d) => { delete d.jobs.gate.steps[2].shell }).join('\n'), /「b」:shell 是/, 'working-directory 沒自帶退回 repo 根的路徑 → 紅')
  assert.match(mutate((d) => { d.jobs.gate.steps[2].shell = `node ../${ANNOTATE_SCRIPT} --shell {0}` }).join('\n'), /「b」:shell 是/, '退回層數算錯 → 紅')
  assert.match(mutate((d) => { d.jobs.gate.defaults = { run: { shell: PLAIN_SHELL } } }).join('\n'), /job 層 shell/, '沒列名就在 job 層退回 bash → 紅')
  assert.match(mutate((d) => { d.jobs.gate.steps[0].with = { path: 'trusted' } }).join('\n'), /第一個 checkout 沒有簽完整的 repo 根/, '只簽子目錄 → 紅')
  assert.match(mutate((d) => { d.jobs.gate.steps[0].with = { 'sparse-checkout': 'a.json\n' } }).join('\n'), /第一個 checkout 沒有簽完整的 repo 根/, '稀疏簽出 → 紅')
  assert.match(mutate((d) => { d.jobs.gate.defaults = { run: { shell: PLAIN_SHELL } } }, ['gate']).join('\n'), /不該退回 bash/, '列在退回名單但其實簽到 repo 根 → 紅(名單過期)')
  assert.deepEqual(mutate((d) => { d.jobs.gate.defaults = { run: { shell: PLAIN_SHELL } }; d.jobs.gate.steps[0].with = { path: 'trusted' } }, ['gate']), [], '列名 + 理由成立 → 綠')

  // 真的 repo
  for (const file of ANNOTATED_WORKFLOWS) {
    assert.deepEqual(annotateShellProblems(file, loadYaml(readWorkflow(file)), PLAIN_SHELL_JOBS[file] ?? []), [], file)
  }
  for (const [file, jobs] of Object.entries(PLAIN_SHELL_JOBS)) {
    const doc = loadYaml(readWorkflow(file))
    for (const id of jobs) assert.ok(doc.jobs[id], `退回名單的 ${file} ${id} 已不存在 —— 從名單拿掉`)
  }
  // 其他 workflow 用到註解 shell 就得進上面的逐 job 判定(否則半套:有的 job 簽不到腳本也不會紅)
  for (const file of readdirSync(resolve(ROOT, '.github/workflows')).filter((name) => name.endsWith('.yml'))) {
    if (!ANNOTATED_WORKFLOWS.includes(file)) assert.ok(!readWorkflow(file).includes(`${ANNOTATE_SCRIPT} --shell`), `${file} 用了註解 shell,要加進 ANNOTATED_WORKFLOWS`)
    // 錯誤常印在前面:步驟把輸出接到 tail,真正的錯就不在紀錄裡,註解 shell 也看不到(取值的 $(… | tail -1) 不算)
    const cut = readWorkflow(file).split('\n').filter((line) => /\|&?\s*tail\b/.test(line) && !/^\s*#|\$\(/.test(line))
    assert.deepEqual(cut, [], `${file} 只留最後幾行輸出,紅了看不到真正的錯 —— 拿掉 | tail`)
  }

  // 照 runner 的呼叫方式實跑 workflow 裡寫的 shell 字串(ScriptHandler.cs:第一個空白前是指令、`string.Format(argFormat, 腳本路徑)`),
  // 工作目錄 = repo 根與 apps/template 兩種;失敗 → 結束碼原樣 + 一行註解,成功 → 0 + 沒有註解
  const ci = loadYaml(readWorkflow('ci.yml'))
  const templateStep = ci.jobs['verify-static'].steps.find((step) => step['working-directory'] === 'apps/template')
  const dir = mkdtempSync(join(tmpdir(), 'ci-annotate-shell-'))
  try {
    for (const [shell, cwd] of [[ci.defaults.run.shell, ROOT], [templateStep.shell, resolve(ROOT, 'apps/template')]]) {
      const command = shell.split(/\s+/)[0]
      const argFormat = shell.slice(command.length).trimStart()
      assert.equal(command, 'node')
      assert.ok(argFormat.includes('{0}') && !/[{}]/.test(argFormat.replace('{0}', '')), `${shell}:string.Format 只准有 {0}`)
      const [relative, ...rest] = argFormat.split(/\s+/)
      assert.deepEqual(rest, ['--shell', '{0}'])
      assert.equal(resolve(cwd, relative), resolve(ROOT, ANNOTATE_SCRIPT), `${shell} 從 ${cwd} 解不到 repo 根的腳本`)
      for (const [name, body, code] of [['fail', 'echo "fast-scroll ratio 0.42 < 0.5"\nexit 3\n', 3], ['ok', 'echo fine\n', 0]]) {
        const script = join(dir, name)
        writeFileSync(script, body)
        const env = { ...process.env, GITHUB_JOB: 'verify-browser-datatable', GITHUB_ACTION: '__run_9' }
        // argv 用字面(harness 來源政策要求 node 的腳本運算元可審;上一行已斷言 workflow 字串解出來就是這兩種之一)
        const r = relative === ANNOTATE_SCRIPT
          ? spawnSync(process.execPath, ['scripts/gates/static/ci-tail-keep-annotations.mjs', '--shell', script], { cwd, encoding: 'utf8', env })
          : spawnSync(process.execPath, ['../../scripts/gates/static/ci-tail-keep-annotations.mjs', '--shell', script], { cwd, encoding: 'utf8', env })
        const notes = r.stdout.split('\n').filter((line) => line.startsWith('::error'))
        assert.equal(r.status, code, `${shell} @ ${cwd} ${name}:結束碼要原樣(${r.stderr})`)
        assert.equal(notes.length, code === 0 ? 0 : 1, `${shell} @ ${cwd} ${name}:註解數`)
        if (code) assert.match(notes[0], /^::error title=verify-browser-datatable\/__run_9\(步驟第一行%3Aecho "fast-scroll ratio 0\.42 < 0\.5"\)::結束碼 3;.*%0Afast-scroll ratio 0\.42 < 0\.5$/)
      }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('每個 workflow 的 run 步驟都在 pipefail 下跑:管線不准接會提早關閉讀端的 grep -q / grep -m / head(上游被 SIGPIPE 切斷 = 整步誤紅)', () => {
  // 0.1.0-beta.161(2026-12-07 CI run 47753480027):verify-browser-film「Provide ffmpeg…」的
  // `ffmpeg -encoders | grep -q libvpx` 在 grep 找到後先關閉讀端,ffmpeg 再寫就被 SIGPIPE 切斷(結束碼 141),
  // pipefail 下整條管線算失敗 → 印「ffmpeg without libvpx」誤紅,連帶 golden 步驟沒有瀏覽器。之前 14 輪綠是時序剛好。
  // 改法:讀完整份輸入的寫法(grep 不帶 -q 再丟到 /dev/null、sed -n 1,Np)。只量 run 區塊,註解不算。
  const PREMATURE_READER = /\|\s*(?:grep\s+(?:-[A-Za-z]*[qm][A-Za-z]*|--quiet|--max-count)\b|head\b)/
  const offenders = []
  for (const name of readdirSync(resolve(ROOT, '.github/workflows')).filter((f) => /\.ya?ml$/.test(f))) {
    const doc = loadYaml(readWorkflow(name))
    for (const [jobId, job] of Object.entries(doc?.jobs ?? {})) {
      for (const step of job?.steps ?? []) {
        if (typeof step?.run !== 'string') continue
        step.run.split('\n').forEach((line, i) => {
          if (/^\s*#/.test(line)) return
          if (PREMATURE_READER.test(line)) offenders.push(`${name} ${jobId}「${step.name ?? '(未命名)'}」第 ${i + 1} 行:${line.trim()}`)
        })
      }
    }
  }
  assert.deepEqual(offenders, [], `pipefail 下會被 SIGPIPE 誤紅的管線:\n${offenders.join('\n')}`)
  // 對照組:判式本身要抓得到這次的原句,也要放過改好的寫法
  assert.ok(PREMATURE_READER.test('ffmpeg -hide_banner -encoders | grep -q libvpx || exit 1'))
  assert.ok(PREMATURE_READER.test('ls -t x | grep -v y | head -n 1'))
  assert.ok(!PREMATURE_READER.test('ffmpeg -hide_banner -encoders | grep libvpx >/dev/null || exit 1'))
  assert.ok(!PREMATURE_READER.test("grep -E '^FAIL' check.log | sed -n 1,9p"))
})

test('沒裝套件的 job 只跑不需要套件的腳本:node 叫的 .mjs 順著靜態 import 走到底,不得碰到任何套件', async () => {
  const { PACKAGES } = await import('../../../scripts/lib/platform-checks.mjs')
  // 0.1.0-beta.162(2026-12-07 排程 packaging-canary run 47904799887):一個沒有安裝步驟的 job(168 已退場)
  // 跑 scripts/lib/implements-trace.mjs → direct-run.mjs → launch-browser.mjs → import 'playwright' → 起不來。
  // PR CI 每個 job 都先裝套件,所以 161 的 CI 全綠、第一次排程才紅。標記值搬到 browser-gate-markers.mjs(不 import 任何東西)。
  const INSTALLS = /\bnpm\s+(?:ci|install|i)\b|setup:dependencies|setup:all/
  const IMPORT = /(?:^|\n)\s*(?:import|export)\s[^'"`;]*?from\s+['"]([^'"]+)['"]|(?:^|\n)\s*import\s+['"]([^'"]+)['"]/g
  const packagesReached = (file, seen = new Set(), via = []) => {
    if (seen.has(file)) return []
    seen.add(file)
    const found = []
    for (const match of readFileSync(file, 'utf8').matchAll(IMPORT)) {
      const spec = match[1] || match[2]
      if (spec.startsWith('node:')) continue
      const chain = [...via, file.slice(ROOT.length + 1)]
      if (spec.startsWith('.')) found.push(...packagesReached(resolve(dirname(file), spec), seen, chain))
      else found.push(`${spec}(${chain.join(' → ')})`)
    }
    return found
  }
  const offenders = []
  let scripts = 0
  for (const name of readdirSync(resolve(ROOT, '.github/workflows')).filter((f) => /\.ya?ml$/.test(f))) {
    for (const [jobId, job] of Object.entries(loadYaml(readWorkflow(name))?.jobs ?? {})) {
      const runs = (job?.steps ?? []).map((step) => (typeof step?.run === 'string' ? step.run : '')).join('\n')
      if (INSTALLS.test(runs)) continue
      for (const [, script] of runs.matchAll(/\bnode\s+(?:--?\S+\s+)*(scripts\/\S+?\.mjs)\b/g)) {
        scripts += 1
        // 平台格的套件由 Linux 那一格傳過來,只有 PACKAGES 那幾個;`react`、`@/design-system/` 寫在要打包的測試頁裡,不是這支程式自己載入的。其餘一樣起不來
        const given = (hit) => /platform-checks\.mjs --unpack=/.test(runs) && (PACKAGES.includes(hit.split('(')[0]) || /^(?:react\(|react-dom\/client\(|@\/design-system\/)/.test(hit))
        for (const hit of packagesReached(resolve(ROOT, script))) if (!given(hit)) offenders.push(`${name} ${jobId}:${script} 載入 ${hit}`)
      }
    }
  }
  assert.deepEqual(offenders, [], `沒裝套件的 job 跑的腳本會載入套件(要嘛把該值搬到不載入套件的檔,要嘛那個 job 先裝套件):\n${offenders.join('\n')}`)
  // 對照組:真的走到了沒裝套件的 job;走訪抓得到這次的原路徑(launch-browser.mjs 直接 import playwright);標記檔本身零 import
  assert.ok(scripts >= 3, `只找到 ${scripts} 支沒裝套件的 job 叫的腳本 —— 判式可能沒走到`)
  assert.ok(packagesReached(resolve(ROOT, 'scripts/lib/launch-browser.mjs')).some((hit) => hit.startsWith('playwright(')))
  assert.deepEqual(packagesReached(resolve(ROOT, 'scripts/lib/browser-gate-markers.mjs')), [])
})

test('BL-340 依改動選 job 的接線:ci-scope 用同一份對照、草稿才選、全套事件不漏、fan-in 每次存逐 job 的驗過狀態', () => {
  const raw = loadYaml(readWorkflow('ci.yml'))
  // 草稿轉正式要觸發(正式 PR = 合併前那一輪,0.1.0-beta.167 起相對 main 依改動選 job);預設三種照列;PR 觸發不得有 paths 過濾(必過 context 不得缺席,reconcile-github workflowPreflight)
  assert.deepEqual(raw.on.pull_request, { branches: ['main'], types: ['opened', 'synchronize', 'reopened', 'ready_for_review'] })
  const scope = raw.jobs[SCOPE_JOB]
  assert.equal(scope.name, 'CI scope(依改動選 job)')
  assert.equal(scope.needs ?? null, null, 'ci-scope 不等任何 job')
  assert.equal(scope.if ?? null, null, 'ci-scope 每次都跑')
  assert.equal(scope.steps[0].with['fetch-depth'], 0, '要比上次驗過的 PR head / main:完整歷史')
  const select = scope.steps.find((step) => step.id === 'select')
  assert.equal(select.run.trim(), 'node scripts/gates/static/ci-steps-for-changes.mjs --scope --ci', '對照只有一份:CI 端呼叫本機在用的同一支')
  assert.deepEqual(select.env, { CI_SCOPE_EVENT: '${{ github.event_name }}', CI_SCOPE_DRAFT: '${{ github.event.pull_request.draft }}', GITHUB_TOKEN: '${{ github.token }}' }, '沿用更早一輪(BL-1506)要讀同一個 PR 的舊輪')
  assert.deepEqual(scope.permissions, { contents: 'read', actions: 'read' }, '只多 actions: read,不給任何 write')
  for (const key of ['run', 'skip', 'mode', 'verified-head', 'verified-base', 'prior', 'reuse']) assert.equal(scope.outputs[key], `\${{ steps.select.outputs.${key} }}`)
  const restore = scope.steps.find((step) => String(step.uses ?? '').startsWith('actions/cache/restore@'))
  assert.equal(restore.if, "github.event_name == 'pull_request'", 'PR 都讀上次驗過的狀態(只有草稿依它選;正式那一輪接著記)')
  assert.equal(restore.with.path, 'tmp/ci-verified')
  assert.equal(restore.with['restore-keys'], 'ci-verified-pr${{ github.event.pull_request.number }}-')
  const save = raw.jobs.verify.steps.find((step) => String(step.uses ?? '').startsWith('actions/cache/save@'))
  assert.equal(save.if, "always() && github.event_name == 'pull_request' && needs.ci-scope.outputs.verified-head != ''", '每次都存(標記只記真的 success 的 job)')
  assert.equal(save.with.path, 'tmp/ci-verified')
  assert.match(save.with.key, /^ci-verified-pr\$\{\{ github\.event\.pull_request\.number \}\}-\$\{\{ github\.run_id \}\}-\$\{\{ github\.run_attempt \}\}$/)
  // 存與取的 key 前綴必須相同(取不到 = 每次都跟 main 比,不會錯但省不到)
  assert.ok(save.with.key.startsWith(restore.with['restore-keys']))
  // 對照組:把一個瀏覽器 job 的 if 改成點名別的 job / 拿掉 needs → 不算接上(selectableJobs 只認逐字的 scopeCondition(自己))
  const job = 'verify-browser-film'
  const mutated = structuredClone(raw)
  mutated.jobs[job].if = scopeCondition('verify-browser-layout')
  assert.ok(!selectableJobs(mutated).includes(job))
  const noNeeds = structuredClone(raw)
  delete noNeeds.jobs[job].needs
  assert.ok(!selectableJobs(noNeeds).includes(job))
})

// ── BL-1506(user 2026-12-30 同意):只差帳或說明時沿用同一個 PR 更早一輪 —— 一推不取消正式 PR 的舊輪,改由 ci-round-companion 取消用不到的、舊輪跑完補按放行那一格
test('BL-1506 沿用更早一輪的接線:run-name 逐字、正式 PR 每輪自成一組、companion 只由 main 的程式執行而且權限封閉', async () => {
  const { ROUND_RUN_NAME, parseRoundTitle } = await import('../../../scripts/lib/ci-round-reuse-github.mjs')
  const raw = loadYaml(readWorkflow('ci.yml'))
  assert.equal(raw['run-name'], ROUND_RUN_NAME)
  assert.deepEqual(parseRoundTitle(`PR #201 合併前 ${'a'.repeat(40)}`), { pr: 201, draft: false, merge: 'a'.repeat(40) })
  const groupOf = (github) => evaluateExpression(raw.concurrency.group, { github })
  const pr = (draft, run_id) => ({ event_name: 'pull_request', ref: 'refs/pull/201/merge', run_id, event: { pull_request: { draft } } })
  assert.notEqual(groupOf(pr(false, 1)), groupOf(pr(false, 2)), '正式 PR:新的一推不得取消舊的(可能要沿用它)')
  assert.equal(groupOf(pr(true, 1)), groupOf(pr(true, 2)), '草稿:照舊只留最新一輪')
  const push = (run_id) => ({ event_name: 'push', ref: 'refs/heads/main', run_id, event: {} })
  assert.equal(groupOf(push(1)), groupOf(push(2)), 'main:照舊')
  assert.equal(raw.concurrency['cancel-in-progress'], true)
  const source = readWorkflow('ci-round-companion.yml')
  const companion = loadYaml(source)
  assert.deepEqual(companion.on, { workflow_run: { workflows: ['CI'], types: ['requested', 'completed'] } }, 'workflow_run:用 main 上的設定與程式')
  assert.deepEqual(companion.permissions, {}, '頂層不給任何權限')
  const job = companion.jobs.companion
  assert.deepEqual(Object.keys(companion.jobs), ['companion'])
  assert.deepEqual(job.permissions, { contents: 'read', actions: 'write' }, '取消與重跑只要 actions: write')
  for (const condition of ["github.event.workflow_run.event == 'pull_request'", "github.event.workflow_run.path == '.github/workflows/ci.yml'", 'github.event.workflow_run.head_repository.full_name == github.repository']) assert.ok(job.if.includes(condition), `if 缺條件:${condition}`)
  assert.deepEqual(job.steps[0].with, { 'persist-credentials': false, 'fetch-depth': 0 }, '簽出的是預設分支:不得帶 ref')
  assert.equal(job.steps.at(-1).run, 'node scripts/tools/ci-round-companion.mjs "--${MODE}=${RUN_ID}"')
  assert.doesNotMatch(source.split('\n').filter((line) => !/^\s*#/.test(line)).join('\n'), /secrets\.|head_sha|head_branch|npm (?:ci|install)|\bref:/, '不讀 secret、不簽出 PR、不裝套件')
})

// ── BL-340:「Full suite(合併前 exact head 全套)」那一格(使用者 2026-12-30 定:GitHub 上不設成必過檢查,release:auto 照它判)──────────────────────
// 只有全套那一輪才會出現全套那個名字而且綠:名字依 ci-scope 的 mode 分流(草稿依改動那一輪叫別的名字 → 全套那個名字缺席 = Expected,不是綠)。
// 這裡用一個照 GitHub 運算式語意寫的小求值器(== 字串不分大小寫、&& / || 回傳運算元本身、空字串是 falsy)代 mode = full / selective / '' 三格,
// 斷言只有 selective 得到依改動那個名字;弄壞運算式(兩個名字對調、改成 != 'full')或拿掉 always(),判定要指名紅。
function evalWorkflowExpression(template, context) {
  const whole = /^\$\{\{\s*([\s\S]*?)\s*\}\}$/.exec(template)
  if (!whole) return template
  const tokens = []
  const re = /\s*(==|!=|&&|\|\||\(|\)|'(?:[^']|'')*'|[A-Za-z_][\w.-]*)/y
  let at = 0
  const src = whole[1]
  while (at < src.length) {
    re.lastIndex = at
    const m = re.exec(src)
    if (!m) throw new Error(`認不得的運算式片段:${src.slice(at)}`)
    tokens.push(m[1])
    at = re.lastIndex
  }
  let i = 0
  const truthy = (v) => !(v === '' || v === null || v === undefined || v === false || v === 0)
  const primary = () => {
    const t = tokens[i++]
    if (t === '(') { const v = or(); i += 1; return v }
    if (t.startsWith("'")) return t.slice(1, -1).replaceAll("''", "'")
    let v = context
    for (const part of t.split('.')) v = v && typeof v === 'object' ? v[part] : undefined
    return v ?? ''
  }
  const eq = () => {
    let v = primary()
    while (tokens[i] === '==' || tokens[i] === '!=') {
      const op = tokens[i++]
      const r = primary()
      const same = String(v).toLowerCase() === String(r).toLowerCase()
      v = op === '==' ? same : !same
    }
    return v
  }
  const and = () => { let v = eq(); while (tokens[i] === '&&') { i += 1; const r = eq(); v = truthy(v) ? r : v } return v }
  const or = () => { let v = and(); while (tokens[i] === '||') { i += 1; const r = and(); v = truthy(v) ? v : r } return v }
  return or()
}
function fullSuiteNameSplitProblems(template) {
  const problems = []
  for (const mode of ['full', 'selective', '', 'Selective']) {
    const got = evalWorkflowExpression(template, { needs: { [SCOPE_JOB]: { outputs: { mode } } } })
    const want = mode.toLowerCase() === 'selective' ? FULL_SUITE_SELECTIVE_NAME : FULL_SUITE_CHECK_NAME
    if (got !== want) problems.push(`mode「${mode}」→「${got}」(應該是「${want}」)`)
  }
  return problems
}

test('BL-340:Full suite 那一格 —— 名字依 mode 分流、always()、needs 收齊、名字只住一處、跨 workflow 唯一、GitHub 上不設成必過', async () => {
  const source = readWorkflow('ci.yml')
  const raw = loadYaml(source)
  const job = raw.jobs[FULL_SUITE_JOB]
  assert.ok(job, 'ci.yml 要有 full-suite job')
  assert.equal(job.name, fullSuiteNameExpression(), 'name 運算式逐字等於 scripts/lib/ci-full-suite.mjs 的 fullSuiteNameExpression()')
  assert.deepEqual(fullSuiteNameSplitProblems(job.name), [], '名字分流:只有 selective 得到依改動那個名字(full 與 ci-scope 紅的空字串都得到全套那個名字)')
  assert.equal(job.if, 'always()', '不能讓它 skipped:GitHub 把 skipped 的必過檢查當通過')
  assert.deepEqual(new Set(job.needs), new Set([FAN_IN_JOB, ...raw.jobs[FAN_IN_JOB].needs]), 'needs = verify + verify 的全部上游(直接量每一個上游真的 success)')
  assert.ok(job.needs.includes(SCOPE_JOB), '名字分流讀 needs.ci-scope,要等它')
  assert.deepEqual(job.steps.map((step) => step.name), ['Checkout reviewed source', 'Setup Node', 'Every job of the full suite must have succeeded'], '不裝套件、不跑任何閘;步驟名被 release-orchestrator MAIN_CI_FULL_SUITE_STEP 釘住')
  const verdictStep = job.steps.at(-1)
  assert.deepEqual(verdictStep.env, { CI_NEEDS: '${{ toJSON(needs) }}', GITHUB_TOKEN: '${{ github.token }}' }, '規格核對必修 1:合併前那一輪自己讀比較基準 main 那一輪 CI(GITHUB_TOKEN)')
  assert.deepEqual(job.permissions, { contents: 'read', actions: 'read' }, '只多 actions: read(讀 run 與 job),不給任何 write')
  assert.equal(raw.jobs[SCOPE_JOB].outputs['skip-names'], '${{ steps.select.outputs.skip-names }}', 'ci-scope 輸出略過的 job 在 GitHub 上的名字(full-suite job 不 parse yaml)')
  assert.ok(job['timeout-minutes'] * 60_000 >= FULL_SUITE_BASE_WAIT_MS + 3 * 60_000, `timeout-minutes ${job['timeout-minutes']} 要蓋得住等 main 那一輪的上限(${FULL_SUITE_BASE_WAIT_MS / 60_000} 分)+ 簽出`)
  assert.equal(verdictStep.run.trim(), 'node scripts/gates/static/ci-steps-for-changes.mjs --full-suite')
  // 兩面對照(求值器真的在判):弄壞運算式 → 指名哪一格錯
  const swapped = job.name.replace(`'${FULL_SUITE_SELECTIVE_NAME}'`, '@@').replace(`'${FULL_SUITE_CHECK_NAME}'`, `'${FULL_SUITE_SELECTIVE_NAME}'`).replace('@@', `'${FULL_SUITE_CHECK_NAME}'`)
  assert.match(fullSuiteNameSplitProblems(swapped).join('\n'), /mode「full」→「Full suite\(依改動那一輪,不是全套\)」/, '對照組:兩個名字對調 → full 那一輪拿到依改動的名字')
  const notFull = job.name.replace("== 'selective'", "!= 'full'")
  assert.match(fullSuiteNameSplitProblems(notFull).join('\n'), /mode「」→「Full suite\(依改動那一輪,不是全套\)」/, '對照組:改成 != full → ci-scope 紅(空字串)時全套那個名字缺席而不是紅')
  // reconcile 的結構檢查(S3)對真 ci.yml 綠;拿掉 always() / 運算式不是那一種形狀 → 紅並指名
  const { requiredContextProducerFailures } = await import('../bin/reconcile-github.mjs')
  const semantics = parseWorkflowSemantics(source).jobs
  assert.deepEqual(requiredContextProducerFailures(FULL_SUITE_CHECK_NAME, semantics), [])
  assert.deepEqual(requiredContextProducerFailures('Verify(tsc + tests + compile + build)', semantics), [])
  const noAlways = structuredClone(semantics)
  noAlways[FULL_SUITE_JOB].if = null
  assert.match(requiredContextProducerFailures(FULL_SUITE_CHECK_NAME, noAlways).join('\n'), /job full-suite can be skipped/)
  const badShape = structuredClone(semantics)
  badShape[FULL_SUITE_JOB].name = notFull
  assert.match(requiredContextProducerFailures(FULL_SUITE_CHECK_NAME, badShape).join('\n'), /not the closed selective\/full split/)
  // 使用者 2026-12-30 定:GitHub 的必過檢查只有 Verify,不加 Full suite;放回來要紅
  const desired = JSON.parse(readFileSync(resolve(ROOT, 'infra/governance/desired/github.json'), 'utf8'))
  const authority = desired.profiles['design-system-authority'].requiredChecks
  assert.deepEqual(authority.map((check) => check.context), [raw.jobs[FAN_IN_JOB].name], 'desired 的必過檢查恰好是 Verify')
  // 名字只住一處:ci.yml 的運算式(上面逐字)與 release:auto 讀的展開名(expectedCiJobNames)同一個字串
  const expanded = expectedCiJobNames(raw)
  assert.ok(expanded.names.includes(FULL_SUITE_CHECK_NAME), 'release:auto 展開的 job 名要有全套那個 Full suite 名字')
  assert.ok(expanded.gating.includes(FULL_SUITE_CHECK_NAME) && expanded.gating.includes(raw.jobs[FAN_IN_JOB].name), 'release:auto 放行要看的那一組含 Verify 與 Full suite')
  assert.ok(!expanded.gating.includes(raw.jobs['verify-authority-candidate'].name), '提示性的 verify-authority-candidate 不在放行要看的那一組(R1)')
  // job 名跨 workflow 唯一(GitHub「About protected branches」:make sure that job names are unique across all workflows)
  const clash = []
  for (const file of readdirSync(resolve(ROOT, '.github/workflows')).filter((f) => /\.ya?ml$/.test(f))) {
    const doc = loadYaml(readWorkflow(file))
    for (const [id, other] of Object.entries(doc?.jobs ?? {})) {
      if (file === 'ci.yml' && id === FULL_SUITE_JOB) continue
      const name = String(other?.name ?? id)
      if (name.includes(FULL_SUITE_CHECK_NAME) || name.includes(FULL_SUITE_SELECTIVE_NAME)) clash.push(`${file} ${id}`)
    }
  }
  assert.deepEqual(clash, [], '別的 workflow 不得有同名 job(會造出同名的必過 context)')
  // 每個 workflow 的每個 job 名(含 matrix 每一格)都不超過 GitHub 能完整保留的長度 —— 超過會被截短、尾巴接「...」,以名字找 check run 的
  // 程式(全套判定、必過檢查、release-self-audit fresh-consumer)全部對不上(0.1.0-beta.164 PR #197:ci.yml 與 release.yml 各一個 matrix job 超過)。
  // 展開沿用 expectedCiJobNames(單一 job、拿掉 if 與 needs);名字裡有 matrix 以外運算式的展不開,照實列出、不當成沒超過
  const tooLong = []
  const notExpanded = []
  for (const file of readdirSync(resolve(ROOT, '.github/workflows')).filter((f) => /\.ya?ml$/.test(f))) {
    const doc = loadYaml(readWorkflow(file))
    for (const [id, other] of Object.entries(doc?.jobs ?? {})) {
      if (file === 'ci.yml' && id === FULL_SUITE_JOB) continue
      const one = expectedCiJobNames({ jobs: { [id]: { name: other?.name, strategy: other?.strategy } } }, { scopeCondition: null })
      // 展開後的每個名字在這裡直接量一次(BL-522 補審 (a)):不只靠 expectedCiJobNames 自己的上限判斷
      if (one.names) { tooLong.push(...one.names.filter((name) => Buffer.byteLength(name, 'utf8') > GITHUB_JOB_NAME_MAX_BYTES).map((name) => `${file} ${id}:${name}`)); continue }
      if (one.reason === 'job-name-too-long') { tooLong.push(`${file} ${id}:${one.why}`); continue }
      // 只有 include 的 matrix(expectedCiJobNames 不展):名字裡的 ${{ matrix.x }} 逐筆代換 include 的值,同樣量長度;
      // 名字沒有運算式時 GitHub 把 include 那一筆的值接在後面「名字 (值, 值)」(BL-522 補審 (c):量模板本身會少算這一截)
      const include = other?.strategy?.matrix?.include
      const keys = Object.keys(other?.strategy?.matrix ?? {})
      const template = String(other?.name ?? id)
      const expressions = [...template.matchAll(/\$\{\{\s*([^}]*?)\s*\}\}/g)].map((m) => m[1])
      if (Array.isArray(include) && keys.length === 1 && expressions.every((e) => /^matrix\.[\w-]+$/.test(e))) {
        for (const row of include) {
          const name = expressions.length ? template.replace(/\$\{\{\s*matrix\.([\w-]+)\s*\}\}/g, (_, key) => String(row?.[key])) : `${template} (${Object.values(row ?? {}).join(', ')})`
          if (Buffer.byteLength(name, 'utf8') > GITHUB_JOB_NAME_MAX_BYTES) tooLong.push(`${file} ${id}:${name}`)
        }
        continue
      }
      notExpanded.push(`${file} ${id}`)
    }
  }
  assert.deepEqual(tooLong, [], `job 名超過 ${GITHUB_JOB_NAME_MAX_BYTES} bytes`)
  assert.deepEqual(notExpanded, [], '展不開的 job 名(名字有 matrix 以外的運算式)要另想辦法量長度')
})

// ── 簽出深度(0.1.0-beta.167 ciaccel,BL-046(prune 草稿併進的加速那一項)的 (b)「每格重複準備」:只准加速、不准降級)──
// 完整歷史的簽出每格 p50 17 秒、淺簽出 5 秒(main run 49452203349 / PR 全套 run 49481062699 的 jobs API)。
// 判準是「這個 job 跑的程式讀不讀 git 歷史」,不是 job 名字:job 的每一行指令(含準備步驟)→ 執行到的腳本 → 相對 import 與
// spawn / exec 寫出的 scripts/ 路徑(靜態走訪)→ 原始碼裡呼叫 git 且帶歷史子指令 / 歷史 ref 的行;加上這個 job 自己的指令行與
// 步驟 env 讀 PR base / 前一個 head 的。淺簽出的 job 偵測到 = 紅(除非列在 SHALLOW_UNREACHED 且條件機械驗過);
// 完整歷史的 job 偵測不到也寫不出理由 = 紅(多拿的歷史就是每格多花的 12 秒)。
// 這支測試把「淺簽出的 job 跑到讀歷史的程式」擋在合併前(不必等那支閘在 CI 才發現拿不到歷史),也擋住反方向的浪費。
const HISTORY_GIT_CALL = /spawnSync\(\s*['"]git['"]|execFileSync\(\s*['"]git['"]|spawn\(\s*['"]git['"]|execSync\(\s*[`'"]git\s|\bgit\s*\(\s*[[`'"]|\bgitRun\(|\brunGit\(|\brun\(\s*['"]git['"]|(?:^|[\s;&|(`$"])git\s+(?:-C\s+\S+\s+)?[a-z]/
const HISTORY_GIT_ARG = /['"`\s](?:log|merge-base|rev-list|describe|blame|shortlog|for-each-ref|archive|fetch|merge-tree)['"`\s]|--tags\b|--is-ancestor|refs\/tags|refs\/remotes|origin\/|HEAD~|HEAD\^(?!\{)|\.\.\.?HEAD\b|worktree['"`,\s]+add/
const HISTORY_REF_LITERAL = /['"`]origin\/main['"`]/
const HISTORY_EVENT_BASE = /github\.event\.pull_request\.base\.sha|github\.event\.before/
const historyText = new Map()
const repoText = (file) => {
  if (!historyText.has(file)) {
    const abs = join(ROOT, file)
    historyText.set(file, existsSync(abs) && statSync(abs).isFile() ? readFileSync(abs, 'utf8') : null)
  }
  return historyText.get(file)
}
function programClosure(file, seen) {
  if (seen.has(file)) return seen
  const text = repoText(file)
  if (text === null) return seen
  seen.add(file)
  if (!/\.(?:mjs|cjs|js|sh)$/.test(file)) return seen
  for (const m of text.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g)) programClosure(relative(ROOT, resolve(dirname(join(ROOT, file)), m[1])), seen)
  for (const line of text.split('\n')) {
    if (/^\s*(?:\/\/|\*|#)/.test(line) || !/spawn|exec|fork|\bnode\b|\bbash\b|process\.execPath/.test(line)) continue
    for (const m of line.matchAll(/['"`]((?:\.\/)?scripts\/[\w./-]+\.(?:mjs|cjs|js|sh))['"`]/g)) programClosure(m[1].replace(/^\.\//, ''), seen)
  }
  return seen
}
const historyHitsCache = new Map()
const historyHitsOf = (file) => {
  if (!historyHitsCache.has(file)) {
    const text = /\.(?:mjs|cjs|js|sh)$/.test(file) ? repoText(file) : null
    historyHitsCache.set(file, (text ?? '').split('\n').flatMap((line, i) => (!/^\s*(?:\/\/|\*|#)/.test(line)
      && ((HISTORY_GIT_CALL.test(line) && HISTORY_GIT_ARG.test(` ${line} `)) || HISTORY_REF_LITERAL.test(line)) ? [`${file}:${i + 1}`] : [])))
  }
  return historyHitsCache.get(file)
}
const lineClosureCache = new Map()
/** 一個 job 讀 git 歷史的證據:[{ file | null, where }](file = null 是 ci.yml 這個 job 自己的指令行 / env) */
function historyReadsOfJob(job) {
  const out = []
  for (const step of job?.steps ?? []) {
    for (const line of commandLines(step.run)) {
      if ((/(?:^|[\s;&|(`$"])git\s/.test(line) && HISTORY_GIT_ARG.test(` ${line} `)) || /origin\/main/.test(line)) out.push({ file: null, where: `指令行 ${line.split('\n')[0].slice(0, 80)}` })
      if (!lineClosureCache.has(line)) {
        const seen = new Set()
        for (const f of scriptsOfCommand(line).files) programClosure(f, seen)
        lineClosureCache.set(line, [...seen])
      }
      for (const f of lineClosureCache.get(line)) for (const where of historyHitsOf(f)) out.push({ file: f, where })
    }
    for (const [key, value] of Object.entries(step.env ?? {})) if (HISTORY_EVENT_BASE.test(String(value))) out.push({ file: null, where: `步驟「${step.name}」env ${key} 讀 PR base / 前一個 head` })
  }
  return out
}
/** 只看簽預設那棵樹的 job(簽別的 ref / repo / 子目錄的,深度是它自己的事);回 'full' | 'shallow' | null */
const checkoutDepthOf = (job) => {
  const checkouts = (job?.steps ?? []).filter((s) => /^actions\/checkout@/.test(String(s.uses ?? '')))
  if (!checkouts.length || checkouts.some((s) => s.with?.ref || s.with?.repository || s.with?.path)) return null
  const depths = checkouts.map((s) => s.with?.['fetch-depth'] ?? 1)
  return depths.every((d) => d === 0) ? 'full' : depths.every((d) => d === 1) ? 'shallow' : 'mixed'
}
// 淺簽出的 job 裡偵測到、但那條路這個 job 走不到的 —— 每一筆都有機械條件(condition(job) 回 null = 成立,否則回理由),條件不成立就照紅
const SHALLOW_UNREACHED = {
  'verify-browser-datatable-dpr2': {
    'scripts/gates/browser/data-table-fast-scroll.mjs': (job) => (job.steps ?? []).flatMap((s) => commandLines(s.run)).some((l) => /data-table-fast-scroll\.mjs/.test(l) && /--ref\b/.test(l))
      ? '這個 job 有一行 data-table-fast-scroll 帶 --ref(比值模式會 git diff origin/main...HEAD)' : null,
  },
  verify: { 'scripts/gates/static/ci-steps-for-changes.mjs': (job) => (job.steps ?? []).flatMap((s) => commandLines(s.run)).some((l) => /ci-steps-for-changes\.mjs/.test(l) && !/ --fan-in$/.test(l)) ? 'ci-steps-for-changes 不只跑 --fan-in(判定只讀 toJSON(needs))' : null,
    // 比兩次合併結果的 git 指令(mergedChanges)只有 ci-scope 與 release:auto 叫;這個模式只用同一檔的判定函式
    'scripts/lib/ci-round-reuse.mjs': (job) => (job.steps ?? []).flatMap((s) => commandLines(s.run)).some((l) => /ci-steps-for-changes\.mjs/.test(l) && !/ --fan-in$/.test(l)) ? 'ci-steps-for-changes 不只跑 --fan-in(判定只讀 toJSON(needs))' : null },
  'full-suite': { 'scripts/gates/static/ci-steps-for-changes.mjs': (job) => (job.steps ?? []).flatMap((s) => commandLines(s.run)).some((l) => /ci-steps-for-changes\.mjs/.test(l) && !/ --full-suite$/.test(l)) ? 'ci-steps-for-changes 不只跑 --full-suite(判定只讀 toJSON(needs))' : null,
    // 比兩次合併結果的 git 指令(mergedChanges)只有 ci-scope 與 release:auto 叫;這個模式只用同一檔的判定函式
    'scripts/lib/ci-round-reuse.mjs': (job) => (job.steps ?? []).flatMap((s) => commandLines(s.run)).some((l) => /ci-steps-for-changes\.mjs/.test(l) && !/ --full-suite$/.test(l)) ? 'ci-steps-for-changes 不只跑 --full-suite(判定只讀 toJSON(needs))' : null },
}
// 完整歷史、但靜態走訪看不到讀歷史的那一行的 job:寫理由,並機械驗理由裡點名的檔真的讀歷史
const FULL_HISTORY_UNSEEN = {
  'hooks-linux': {
    reason: 'npm run hooks:test 經 run-all.sh 以 $SCRIPT_DIR 拼路徑跑每支 hook,靜態走訪走不到;hook 讀 git log / origin/main',
    files: ['packages/design-system/ds-canonical/hooks/session_start_governance_check.sh'],
  },
  // 2026-12-22 參考建置搬到 build-reference-artifact 後,這個 job 只剩閘自己讀歷史
  'verify-browser-datatable-baseline': {
    reason: '像素基準閘自己算合併基底(git merge-base HEAD origin/main)、讀那個 commit 的宣告清單與範例檔;git 指令包在小函式裡,逐行偵測看不到',
    files: ['scripts/tools/data-table-baseline-invariant.mjs'],
  },
  // 2026-12-30 發版前全新專案那一關要比 main 的鎖檔(BL-1514)
  'verify-fresh-consumer': {
    reason: '共用安裝驗證用相對路徑開子行程跑 introduced-tool-advisories.mjs --fresh-product,靜態走訪只認得 scripts/ 開頭的路徑;它經 changedBase 找 origin/main 的合併基底、讀那一版的鎖檔,淺簽出就一則開發工具公告都不放',
    files: ['scripts/lib/git-changed-files.mjs'],
  },
}
function checkoutDepthProblems(doc) {
  const problems = []
  for (const [id, job] of Object.entries(doc?.jobs ?? {})) {
    const depth = checkoutDepthOf(job)
    if (depth === null) continue
    if (depth === 'mixed') { problems.push(`${id}:同一個 job 的簽出深度不一致`); continue }
    const reads = historyReadsOfJob(job)
    if (depth === 'shallow') {
      const allow = SHALLOW_UNREACHED[id] ?? {}
      const blocking = reads.filter((r) => !(r.file && Object.hasOwn(allow, r.file)))
      if (blocking.length) problems.push(`${id}:淺簽出,但跑的程式讀 git 歷史(${blocking.slice(0, 3).map((r) => r.where).join(';')})—— 要嘛改回 fetch-depth: 0 並寫理由,要嘛證明那條路走不到`)
      for (const [file, condition] of Object.entries(allow)) {
        if (!reads.some((r) => r.file === file)) { problems.push(`${id}:SHALLOW_UNREACHED 列了 ${file},但這個 job 已偵測不到它讀歷史 —— 刪掉這筆(過期的豁免會讓下一次真的讀歷史靜默通過)`); continue }
        const broken = condition(job)
        if (broken) problems.push(`${id}:${file} 列為走不到,但 ${broken}`)
      }
    } else if (!reads.length) {
      const unseen = FULL_HISTORY_UNSEEN[id]
      if (!unseen) problems.push(`${id}:fetch-depth: 0,但跑的程式偵測不到讀 git 歷史、也沒寫理由 —— 改淺簽出(每格省約 12 秒)或在 FULL_HISTORY_UNSEEN 寫理由`)
      else for (const f of unseen.files) if (!/git[^\n]{0,40}\blog\b|origin\/main/.test(repoText(f) ?? '')) problems.push(`${id}:理由點名的 ${f} 不(再)讀 git 歷史`)
    }
  }
  return problems
}

test('簽出深度:淺簽出的 job 跑的程式不讀 git 歷史;完整歷史的 job 寫得出要它的理由(兩面)', () => {
  const raw = loadYaml(readWorkflow('ci.yml'))
  assert.deepEqual(checkoutDepthProblems(raw), [])
  // 現況的量:淺簽出的瀏覽器 job 至少 25 個(這一版改的 28 個 + build-browser-artifact);完整歷史的每一個都偵測得到或寫了理由
  const shallow = Object.keys(raw.jobs).filter((id) => checkoutDepthOf(raw.jobs[id]) === 'shallow')
  assert.ok(shallow.includes(BROWSER_BUILD_JOB) && shallow.filter((id) => raw.jobs[id].env?.GOVERNANCE_BROWSER_REQUIRED === '1').length >= 25, `淺簽出的瀏覽器 job 只有 ${shallow.length} 個`)
  for (const id of ['ci-scope', 'verify-static', 'verify-browser-datatable-pinned', 'build-reference-artifact', 'verify-browser-field-dialog-steps', 'verify-browser-film', 'verify-browser-layout-edges', 'hooks-ci-replay', 'governance-control-plane', 'verify-nightly-harness-for-changes', 'container-closed-git']) {
    assert.equal(checkoutDepthOf(raw.jobs[id]), 'full', `${id} 要完整歷史`)
    assert.ok(historyReadsOfJob(raw.jobs[id]).length > 0, `${id}:偵測器要看得到它讀歷史的那一行(對照組)`)
  }
  const clone = () => JSON.parse(JSON.stringify(raw))
  const steps = (doc, id) => doc.jobs[id].steps
  const named = (problems, id) => problems.some((p) => p.startsWith(`${id}:`))
  // 弄壞 1:淺簽出的 job 加一支讀歷史的閘(layout-body-edges 算 HEAD 與 origin/main 的分岔點)→ 指名紅
  let doc = clone(); steps(doc, 'verify-browser-sweeps').push({ name: 'x', run: 'node scripts/gates/browser/layout-body-edges-invariant.mjs' })
  assert.ok(named(checkoutDepthProblems(doc), 'verify-browser-sweeps'), '淺簽出的 job 跑讀歷史的閘必須紅')
  // 弄壞 2:淺簽出的 job 指令行自己讀歷史 → 紅
  doc = clone(); steps(doc, 'verify-browser-a11y').push({ name: 'x', run: 'git merge-base HEAD origin/main' })
  assert.ok(named(checkoutDepthProblems(doc), 'verify-browser-a11y'), '淺簽出的 job 指令行讀歷史必須紅')
  // 弄壞 3:淺簽出的 job 步驟 env 讀 PR base → 紅
  doc = clone(); steps(doc, 'verify-browser-overlay').push({ name: 'x', run: 'echo', env: { BASE: '${{ github.event.pull_request.base.sha || github.event.before }}' } })
  assert.ok(named(checkoutDepthProblems(doc), 'verify-browser-overlay'), '淺簽出的 job 讀 PR base 必須紅')
  // 弄壞 4:不讀歷史的 job 改回完整歷史 → 紅(反方向的浪費)
  doc = clone(); steps(doc, 'verify-browser-cursor').find((s) => /^actions\/checkout@/.test(s.uses ?? '')).with['fetch-depth'] = 0
  assert.ok(named(checkoutDepthProblems(doc), 'verify-browser-cursor'), '不讀歷史卻 fetch-depth: 0 必須紅')
  // 弄壞 5:列為走不到的條件不再成立(dpr2 加一行 --ref 比值)→ 紅
  doc = clone(); steps(doc, 'verify-browser-datatable-dpr2').push({ name: 'x', run: 'node scripts/gates/browser/data-table-fast-scroll.mjs --mode=gesture --ref=main --ref-storybook=tmp/ref' })
  assert.ok(named(checkoutDepthProblems(doc), 'verify-browser-datatable-dpr2'), '走不到的條件不成立必須紅')
  // 弄壞 7:豁免過期(dpr2 不再跑 data-table-fast-scroll)→ 紅
  doc = clone(); doc.jobs['verify-browser-datatable-dpr2'].steps = steps(doc, 'verify-browser-datatable-dpr2').filter((s) => !/data-table-fast-scroll/.test(s.run ?? ''))
  assert.ok(checkoutDepthProblems(doc).some((p) => p.startsWith('verify-browser-datatable-dpr2:SHALLOW_UNREACHED')), '過期的豁免必須紅')
  // 弄壞 6:讀歷史的 job 改淺簽出 → 紅
  doc = clone(); steps(doc, 'verify-browser-layout-edges').find((s) => /^actions\/checkout@/.test(s.uses ?? '')).with['fetch-depth'] = 1
  assert.ok(named(checkoutDepthProblems(doc), 'verify-browser-layout-edges'), '讀歷史的 job 改淺簽出必須紅')
})

// ── Playwright 瀏覽器不快取(0.1.0-beta.167 ciaccel,全盤稽核 S11)──
// Playwright 官方 CI 文件(https://playwright.dev/docs/ci「Caching browsers」)寫明不建議快取瀏覽器執行檔:還原快取的時間跟下載差不多,
// Linux 的系統依賴也快取不了;官方範例(https://playwright.dev/docs/ci-intro)只有 playwright install、沒有快取步驟。
// 實測上限:main run 49452203349 / PR run 49481062699 每輪約 40 格「Install Chromium(+ 字型)」p50 11–12 秒(含字型),
// 快取最多省這一段,還要付還原與存檔,並佔 repo 10 GB 快取額度(GitHub 依最後存取時間淘汰,https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching)。
// 判「不值得」:每一格照官方做法直接 playwright install,不准對 ms-playwright 加 actions/cache。
function playwrightCacheProblems(doc) {
  const problems = []
  for (const [id, job] of Object.entries(doc.jobs)) {
    for (const step of job.steps ?? []) {
      if (!/^actions\/cache(\/restore|\/save)?@/.test(String(step.uses ?? ''))) continue
      if (/ms-playwright|PLAYWRIGHT_BROWSERS_PATH/.test(JSON.stringify(step.with ?? {}))) problems.push(`${id}:「${step.name ?? step.uses}」快取了 Playwright 瀏覽器(官方不建議,見本段)`)
    }
  }
  return problems
}

test('Playwright 瀏覽器不快取:任何 job 都不得對 ms-playwright 用 actions/cache(兩面)', () => {
  const raw = loadYaml(readWorkflow('ci.yml'))
  assert.deepEqual(playwrightCacheProblems(raw), [])
  const installs = Object.values(raw.jobs).filter((j) => (j.steps ?? []).some((s) => /playwright install chromium/.test(s.run ?? ''))).length
  assert.ok(installs >= 30, `量具拿得到資料:裝 Chromium 的 job 只有 ${installs} 個`)
  // 弄壞:在一個裝 Chromium 的 job 加回快取 → 指名紅
  const doc = JSON.parse(JSON.stringify(raw))
  const steps = doc.jobs['verify-browser-a11y'].steps
  steps.splice(steps.findIndex((s) => /playwright install chromium/.test(s.run ?? '')), 0, { name: 'Restore Playwright browsers cache', uses: 'actions/cache@0057852bfaa89a56745cba8c7296529d2fc39830', with: { path: '~/.cache/ms-playwright', key: 'k' } })
  assert.ok(playwrightCacheProblems(doc).some((p) => p.startsWith('verify-browser-a11y:')))
})

test('公開站建置會產生流程畫布的縮圖,而且線上少了會被讀出來(2026-12-24)', () => {
  // 建置指令:Storybook 建好才取景;取景前先有瀏覽器與中文字型,用 && 串著,任一步失敗建置就失敗
  const command = /^\s*command = "(.+)"$/m.exec(readFileSync(resolve(ROOT, 'netlify.toml'), 'utf8'))?.[1].split(' && ')
  assert.deepEqual(command?.slice(-2), ['npm run build-storybook', 'npm run storybook:ui-flow'])
  assert.deepEqual(JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')).scripts['storybook:ui-flow'].split(' && '), [
    'npx --no-install playwright install chromium',
    'node scripts/gates/static/ci-install-cjk-font.mjs --user',
    'node packages/storybook-config/ui-flow-tools/sync.mjs storybook-static --write',
  ])
  const webp = Buffer.from('RIFF\0\0\0\0WEBPVP8 ', 'latin1')
  const site = {
    'index.json': JSON.stringify({ entries: { a: { type: 'story', id: 'a--x', tags: ['ui-flow'] }, b: { type: 'story', id: 'b--y', tags: ['test'] } } }),
    'ui-flow/a--x/anchors.json': '{"images":{"list":"00"}}',
    'ui-flow/a--x/list.thumb.webp': webp,
  }
  const check = (change) => {
    const files = { ...site, ...change }
    return checkUiFlow((path) => { if (files[path] === undefined) throw new Error(`404 ${path}`); return Buffer.from(files[path]) })
  }
  assert.deepEqual(check({}), { stories: ['a--x'], problems: [] })
  assert.match(check({ 'ui-flow/a--x/anchors.json': undefined }).problems[0], /^a--x:404 .*anchors\.json/)
  assert.match(check({ 'ui-flow/a--x/list.thumb.webp': undefined }).problems[0], /^a--x:404 .*list\.thumb\.webp/)
  assert.match(check({ 'ui-flow/a--x/list.thumb.webp': '<!doctype html>' }).problems[0], /不是 webp/, '回 200 的 HTML 不算有圖')
  assert.match(check({ 'ui-flow/a--x/anchors.json': '{"images":{}}' }).problems[0], /沒有列任何畫面/)
  assert.match(check({ 'index.json': '{"entries":{}}' }).problems[0], /一則都沒驗到/)
})

test('平台格:用那台裝好的瀏覽器、不安裝任何東西、Linux 建一次共用、沒變不跑、紅了只列不停', async () => {
  const { launchArgsFor, SANDBOX_ARGS, SYSTEM_BROWSER_ARGS } = await import('../../../scripts/lib/launch-browser.mjs')
  assert.deepEqual(launchArgsFor('linux', { GITHUB_ACTIONS: 'true' }), SANDBOX_ARGS)
  assert.deepEqual(launchArgsFor('darwin', {}), SANDBOX_ARGS)
  assert.deepEqual(launchArgsFor('win32', { GITHUB_ACTIONS: 'true' }), SYSTEM_BROWSER_ARGS)
  assert.deepEqual(launchArgsFor('linux', { GITHUB_ACTIONS: 'true', GOVERNANCE_BROWSER_CHANNEL: 'chrome' }), SYSTEM_BROWSER_ARGS)
  // 這一格不在 PR 上跑:所在的 workflow 沒有 pull_request;也不搶 PR 那一輪的名額超過一個
  const { on, jobs } = loadYaml(readWorkflow('a11y-and-size.yml'))
  const mac = jobs['platform-chrome']
  assert.ok(jobs['platform-windows']['timeout-minutes'] <= mac['timeout-minutes'], 'Windows 跟 Mac 同時跑,不把整支拖得更久')
  assert.equal(mac.strategy['max-parallel'], 1)
  assert.doesNotMatch(readWorkflow('a11y-and-size.yml'), /^\s{2}pull_request/m)
  // 從排定的時間起,到兩條線都跑滿上限為止,別支排程不得開跑
  const minuteOf = (cron) => { const [minute, hour] = cron.split(' '); assert.match(`${minute} ${hour}`, /^\d+ \d+$/, cron); return Number(hour) * 60 + Number(minute) }
  const start = minuteOf(on.schedule[0].cron), longest = jobs['platform-build']['timeout-minutes'] + mac['timeout-minutes'] * mac.strategy.matrix.lane.length
  for (const file of readdirSync(join(ROOT, '.github/workflows')).filter((name) => /\.ya?ml$/.test(name) && name !== 'a11y-and-size.yml')) {
    for (const { cron } of loadYaml(readWorkflow(file)).on?.schedule ?? []) assert.ok((minuteOf(cron) - start + 1440) % 1440 >= longest, `${file} 的 ${cron} 會跟 Mac 那一格撞`)
  }
  // 紅了只列、不擋合併的就是這一個 job:名字對不上,排程升級就認不出它(也不得有第二個 job 叫這個名字)
  const { SCHEDULE_NOTICE_ONLY_JOBS } = await import('../../../scripts/lib/defense-health.mjs')
  const platform = PLATFORM_JOBS['a11y-and-size.yml']
  assert.deepEqual(SCHEDULE_NOTICE_ONLY_JOBS, { 'a11y-and-size.yml': platform.map((id) => jobs[id].name.replace(' (${{ matrix.lane }})', '')) })
  for (const name of SCHEDULE_NOTICE_ONLY_JOBS['a11y-and-size.yml']) assert.equal(Object.values(jobs).filter((job) => String(job.name).startsWith(name)).length, 1, name)
  assert.deepEqual(Object.keys(jobs).filter((id) => !/^ubuntu-/.test(jobs[id]['runs-on'])), platform, '不是 Linux 的 job 就是這幾格')
  // 真的量 Safari(不是 --selftest):桌面與 iPhone 模擬器各一步、各在自己那條線上,而且都要有建好的 Storybook
  const safari = mac.steps.filter((step) => /safari-row-shell-invariant\.mjs/.test(step.run ?? ''))
  assert.deepEqual(safari.map((step) => [step.run.match(/--target=(\w+)/)?.[1], step.if.match(/matrix\.lane == '(\w+)'/)?.[1]]), [['macos', 'desktop'], ['ios', 'iphone']])
  for (const step of safari) { assert.doesNotMatch(step.run, /--selftest/); assert.match(step.if, /steps\.ready\.outcome == 'success'/) }
  assert.deepEqual(mac.strategy.matrix.lane, ['desktop', 'iphone'])
  const { PACKAGES, decide, checkSources } = await import('../../../scripts/lib/platform-checks.mjs')
  // 那幾台不安裝任何東西:套件、建置、測試頁都從 Linux 那一格來(受管安裝的簽章與弱點稽核在那裡跑);瀏覽器用那台裝好的
  const build = jobs['platform-build']
  assert.deepEqual([build['runs-on'], build.steps.filter((step) => step.run === 'npm run --silent setup:dependencies').length], ['ubuntu-24.04', 1])
  const upload = build.steps.find((step) => /^actions\/upload-artifact@/.test(step.uses ?? ''))
  for (const id of platform) {
    const { steps, needs, env } = jobs[id], ready = steps.findIndex((step) => step.id === 'ready')
    assert.doesNotMatch(steps.map((step) => step.run ?? '').join('\n'), /\b(?:npm|npx|yarn|pnpm|brew|choco|winget|pip3?|apt-get|curl|wget)\b/, `${id} 不得安裝或下載`)
    assert.deepEqual([needs, env.GOVERNANCE_BROWSER_CHANNEL, env.GOVERNANCE_BROWSER_REQUIRED], [['platform-build'], 'chrome', '1'])
    assert.equal(steps.find((step) => /^actions\/download-artifact@/.test(step.uses ?? '')).with.name, upload.with.name)
    for (const step of steps.slice(ready + 1)) if (step.run) { assert.match(step.if, /^\$\{\{ !cancelled\(\) && .*steps\.ready\.outcome == 'success' \}\}$/, `${id}「${step.name}」:前一支紅了也要跑`) }
    // 檢查自己用 createRequire 載套件時,靜態 import 看不到:載了傳過去以外的(TypeScript)就要帶 --browser-only 跳過那一段
    for (const { run = '', name } of steps) for (const file of run.match(/scripts\/gates\/[\w./-]+\.mjs/g) ?? []) {
      const absent = [...readFileSync(join(ROOT, file), 'utf8').matchAll(/createRequire\([^\n]*?\)\('([^'.][^']*)'\)/g)].map((match) => match[1]).filter((pack) => !PACKAGES.includes(pack))
      if (absent.length) assert.match(run, /--browser-only\b/, `${id}「${name}」載 ${absent.join('、')},那一台沒有`)
    }
    // 建置那一格照排程請求閘判;它說不用跑、它紅了、它被略過 → 這一格都不開
    const opens = (result, run) => Boolean(evaluateExpression(jobs[id].if, { github: { event_name: 'schedule' }, needs: { 'platform-build': { result, outputs: { run } } }, cancelled: false }))
    assert.deepEqual([opens('success', 'true'), opens('success', 'false'), opens('success', ''), opens('failure', 'true'), opens('skipped', '')], [true, false, false, false, false], id)
  }
  // 沒變就不跑:只有排程會略過;上次每一格都綠、而且從那次到現在沒改到相關的檔才略過。讀不到、上次紅、從沒開過、commit 拿不到 → 照跑
  const job = (conclusion, label = 'macos-15') => ({ name: label, conclusion, labels: [label] })
  const ask = async (runs, { event = 'schedule', changed = [], jobsOf = (run) => run.jobs } = {}) => {
    const list = runs.map((run, index) => ({ id: index + 2, head_branch: 'main', head_sha: `${index}`.repeat(40), html_url: 'u', ...run })), compared = []
    const { run } = await decide({ event, repository: 'o/r', runId: 1, read: async (path) => (/\/runs\?/.test(path) ? { workflow_runs: list } : { jobs: jobsOf(list.find((one) => path.includes(`/runs/${one.id}/`))) }), changedSince: async (sha) => { compared.push(sha[0]); if (changed === null) throw new Error('not our ref'); return changed } })
    return [run, compared.join()]
  }
  const green = { jobs: [job('success'), job('success'), job('failure', 'ubuntu-24.04')] }, idle = { jobs: [job('skipped'), job('success', 'ubuntu-24.04')] }
  assert.deepEqual(await ask([green]), [false, '0'], '上次全綠、沒改 → 不跑(別的 job 紅不算)')
  assert.deepEqual(await ask([green], { changed: ['x.tsx'] }), [true, '0'], '改了 → 跑')
  assert.deepEqual(await ask([idle, idle, green]), [false, '2'], '中間略過的那幾天不算,拿真的跑過的那一次比')
  assert.deepEqual(await ask([{ jobs: [job('success'), job('failure')] }, green]), [true, ''], '上次有一格紅 → 跑,不往回找更早的綠')
  assert.deepEqual(await ask([{ jobs: [job('success'), job('cancelled')] }, green]), [true, ''], '上次有一格沒跑完 → 跑')
  for (const [runs, options, why] of [[[green], { changed: null }, 'commit 拿不到'], [[green], { jobsOf: () => undefined }, 'job 讀不到'], [[idle], {}, '從沒開過'], [[], {}, '沒有任何紀錄'], [[{ ...green, head_branch: 'x' }], {}, '別條分支的綠'], [[{ ...green, id: 1 }], {}, '自己這一次']]) assert.equal((await ask(runs, options))[0], true, `${why} → 照跑`)
  for (const event of ['push', 'workflow_dispatch', 'repository_dispatch']) assert.deepEqual(await ask([green], { event }), [true, ''], `${event} 照跑`)
  // 「這幾支檢查」= workflow 叫到的每一支,連同它們 import 的;註解提到的不算
  const sources = checkSources()
  for (const step of platform.flatMap((id) => jobs[id].steps)) for (const script of step.run?.match(/scripts\/[\w./-]+\.mjs/g) ?? []) assert.ok(sources.includes(script), script)
  for (const file of ['scripts/lib/launch-browser.mjs', 'scripts/lib/playwright-runtime.mjs']) assert.ok(sources.includes(file), file)
  assert.ok(!sources.includes('scripts/lib/defense-health.mjs'))
})
