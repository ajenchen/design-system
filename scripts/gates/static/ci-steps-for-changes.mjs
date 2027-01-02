#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/rules/work-process.md#本機檢查 「只跑改到的檔在 CI 對應的檢查(`ci-steps-for-changes.mjs` 列」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#本機檢查 「有 CI → 交件前本機只跑便宜而且只碰本包的」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#本機檢查 「只跑改到的那幾支(`npm run hooks:test -- test_x.sh`;改到共用 lib 或 registrations.json 就跑引用它的),全套只在 CI」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#本機檢查 「不算過也不默默略過」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#本機檢查 「儀器失效(缺前置、缺瀏覽器、沙箱、高負載逾時)量不到的,交件列「沒量到」」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#本機檢查 「前置它自己跑」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#本機檢查 「輸入是全庫的靜態檢查,只先跑划算的:預期省下的 CI 時間多過自己花的(含前置建置)才在本機跑、不因跨包交 CI,其餘交 CI,一支都沒有就不用先跑」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#本機檢查 「先拿號,排第一而且拿到鎖才跑,跑完鎖與號都還(收據帶 `--lock-dir`,工具自己排;工具取的號,號主行程不在了就自動清,手寫號只提醒、不清)」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#本機檢查 「負載超過核心數 2 倍時的逾時記成沒量到」 value:HIGH_LOAD_FACTOR
 * @implements packages/design-system/ds-canonical/rules/work-process.md#合回點 「草稿 PR 依改動選 job」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#合回點 「本機跑合回新產生的變動(衝突解法、兩包都改到的檔)與輸入是全庫」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#合回點 「的靜態檢查在 CI 對應的那幾步(`ci-steps-for-changes.mjs --merge-point`,本機或 GitHub 照實測分工;推送前跑一次 `--merge-point --cheap-static --run`,它挑划算的與首輪紅過的先跑,印「這次不用先在本機跑」就直接推送」
 * @gate-contract
 *   保證: --fan-in(必過檢查 Verify 的判定):綠 ⇔ ci-scope 成功、輸出讀得懂,而且每個上游 job 要嘛 success、要嘛正好是 ci-scope 點名
 *         「依改動略過」而且結果真的是 skipped(逐個印理由);--full-suite(Full suite 那一格的判定,BL-340):mode = full 那一輪
 *         綠 ⇔ ci-scope success、skip 是空物件、verify 與其餘每個上游都 success(一個 skipped 都不准);mode = selective 那一輪名字不是必過的,
 *         不判(exit 0);mode = pre-merge(正式 PR,相對 main 依改動)那一輪:skip 點名的要 skipped、其餘每個上游 success,而且略過的每個 job
 *         在比較基準 main commit(ci-scope 的 verified-base)那一輪 push CI 都 success(GITHUB_TOKEN 讀;讀不到 / 還在跑到期 / 不是綠 → 紅);
 *         --scope:草稿 PR 跟上次驗過的狀態選、正式 PR 跟 main 選(pre-merge;CI 設定 .github/workflows/** 改了 → 全套),
 *         分類不到的路徑 / 共用設定 / ci.yml 的 jobs 以外與 ci-scope / verify / full-suite / 選 job 的程式本身改了 → 全套;
 *         只改了版號同步欄位的檔(versionOnlyChange:結構化比)不算任何 job 的輸入
 *   紅: scripts/tests/gates/static/test-ci-steps-for-changes.mjs(七)逐格弄壞:沒被點名卻 skipped、點名了卻不是 skipped、ci-scope 紅 / 輸出讀不懂、上游 failure
 *       → fanInVerdict 指名那個 job 而 --fan-in exit 1;(七之二)full 那一輪有 skipped / skip 非空 / verify 紅 / ci-scope 紅 → fullSuiteVerdict
 *       指名而 --full-suite exit 1;pre-merge 那一輪比較基準沒讀 / 讀不到 / 還在跑 / 略過的在 main 紅或缺席 / 讀的不是 verified-base / 沒有 skip-names
 *       → 指名紅,沒有 GITHUB_TOKEN 的 --full-suite exit 1;只改待辦卻選了瀏覽器 job、分類不到 / lock / 選 job 的程式改了卻沒全套、
 *       升版號 + 改一個依賴 / 鎖檔解析失敗卻沒全套 → 該格指名紅
 *   綠: 每個上游 success 或依改動略過 → exit 0;判定只讀 toJSON(needs)、ci.yml 與 git 物件 —— 唯一例外是 --full-suite 合併前那一輪有略過時
 *       讀 GitHub API(比較基準 main 那一輪的 jobs;還在跑就重讀,最多 FULL_SUITE_BASE_WAIT_MS),其餘不看時間與網路,重跑結果相同
 * 改到的檔 → CI 會跑哪些步驟(BL-052,2026-12-01;列清單的部分是工具、不判紅綠,只列出要跑的本機指令;--fan-in 是必過檢查的判定,見上面 @gate-contract)。
 * 加 --run 照清單在本機實跑(BL-283,2026-12-06):這是 work-process.md 第 7 點唯一允許的流程工具,本機照 CI 跑檢查只用這個入口,不另寫執行器。
 * 加 --scope / --fan-in(BL-340,2026-12-09):PR CI 依改動選 job 用的是**同一份對照**(本檔的 plan 判讀,往上收成 job 層),不另寫第二份 ——
 *   --scope   ci.yml 的 ci-scope job 呼叫:算出這次要跑哪些瀏覽器 job、其餘每個寫明「依改動略過」的理由(selectJobs;規則見該函式檔頭);
 *             本機 `--scope --files=a,b` 印同一份判定(兩面對照用)。
 *   --fan-in  ci.yml 的必過 fan-in(Verify)呼叫:每個上游要嘛 success、要嘛是 ci-scope 點名略過而且真的是 skipped(fanInVerdict),
 *             略過的逐個印「依改動略過」與理由;ci-scope 沒成功 / 輸出讀不懂 = 紅(不知道該跑哪些就不放行)。
 *   --full-suite ci.yml 的 full-suite job 呼叫(「Full suite(合併前 exact head 全套)」;名字依 mode 分流,見 scripts/lib/ci-full-suite.mjs):
 *             全套那一輪每個上游都要 success;合併前那一輪(pre-merge)略過的每個 job 要在比較基準 main 那一輪 push CI success
 *             (這個 job 用 GITHUB_TOKEN 讀,readBaseCiEvidence + baseEvidenceVerdict;fullSuiteVerdict);草稿依改動那一輪名字不是必過的,印說明、不判。
 *   合併前 exact head 一定要過合併前全套(不是約定;怎樣算過只住 scripts/lib/ci-full-suite.mjs,release:auto 用它的 classifyFullSuite —— pr-checks 完成條件
 *   exact-head-full-ci-green,infra/governance/release-workflow.json)。
 *
 * 為什麼:work-process.md「本機檢查」要交件前在本機跑改到的檔對應的檢查(有 CI 只跑便宜且只碰本包的、無 CI 全跑),但「對應」一直由人憑直覺判 ——
 * 0.1.0-beta.158 一天內 PR CI 紅了五次都是本機沒跑到的步驟(gate-control-group / audit-gate-meta-test-coverage /
 * exemption-expiry / layout-body-edges ×2;量測與同任務對照見 governance/planning/2026-12-02-work-process-evidence-v9.md)。
 * 這支把「對應」換成機械讀法:讀 .github/workflows/ci.yml 每一步的指令,找出每一行指令實際執行的腳本
 *(npm run 別名照 package.json 展開)、腳本本身與它 import 到的本地模組、以及原始碼裡寫到的 repo 路徑與 glob 樣式(它掃的範圍),
 * 改到的檔落在其中任何一個 → 那一步列出來。
 *
 * 保守的地方(寧可多列,不漏列):
 *   - 指令找不到腳本(npx / bash / 迴圈裡的變數等)→ 那一步列在「無法精確對應」,一律要跑。
 *   - 改到 package-lock.json / .node-version → 視為全部步驟;package.json 只改 scripts → 只列用到改了的別名的步驟(其他欄位改了 = 全部);
 *     ci.yml 本身改了 → 列新的 / 改了的指令行(只搬步驟、拆格的不算;job 的執行環境改了 = 那個 job 的每一步;matrix 改了 = 帶 matrix 變數的那幾行)。
 *   - 會建 Storybook 的瀏覽器 job(必需瀏覽器的 lane,步驟有 build-storybook):改到 DS 原始碼 / storybook 設定 / 範本 app → 那個 job 的每一個閘步驟都列
 *     (瀏覽器閘掃的是建置出來的全部 story,原始碼路徑不一定寫在閘裡 —— 2026-12-01 包 L 改 DatePicker 讀屏名稱讓 layout-body-edges 紅就是這一型)。
 *   - 掃整個 repo 的閘(腳本自己呼叫 git ls-files 不帶路徑:repository-hygiene 的殘留檔 / 頂層資料夾 / 相同內容 / symlink、governance-build-graph
 *     的特權閉包、release-notes-coverage 的未追蹤檔、closed-git-foreign-owner)—— 原始碼沒寫掃描路徑,新增 / 改名 / 刪檔或任何內容都可能讓它紅
 *     → 改到任何檔都列(2026-12-02 規格核對:修前新增根目錄檔、頂層資料夾、內容相同的檔都列不出 repository-hygiene)。
 *   - 只能在 CI 機器上跑的行(sudo / apt-get / $RUNNER_TEMP / ${{ … }} / $GITHUB_*)標「只在 CI」,不進本機指令清單。
 *   - 準備步驟(裝依賴 / build:lib / build-storybook / 裝 Chromium)不列成「檢查」,但列在每個 job 的前置裡。
 *   - 參數寫法封閉:只收 --base=<ref> / --head=<ref> / --files=<a,b> / --json,其他寫法(例 --base fa16224c 空白分隔)直接報錯,不默默改用別的範圍。
 *
 * 用法:
 *   node scripts/gates/static/ci-steps-for-changes.mjs                       改到的檔 = 與 origin/main 的分岔點到 HEAD + 工作樹未提交的
 *   node scripts/gates/static/ci-steps-for-changes.mjs --base=<ref>          改用 <ref>...HEAD
 *   node scripts/gates/static/ci-steps-for-changes.mjs --base=<a> --head=<b> 回放過去的一段(<a>...<b>,不算工作樹;量測用)
 *   node scripts/gates/static/ci-steps-for-changes.mjs --files=a,b,c         直接給檔(repo 相對路徑)
 *   node scripts/gates/static/ci-steps-for-changes.mjs --json                機器可讀(每一步的 job / 名稱 / 指令 / 為什麼列)
 *   node scripts/gates/static/ci-steps-for-changes.mjs --run [--no-ci] [--job=a,b] [--log-dir=<dir>] [--receipt=<檔>]
 *                                                               照清單在本機實跑(BL-283;見下方 runUnits):逐步 OK / FAIL / SKIP + 日誌路徑(FAIL 那步另印失敗摘要,BL-495),
 *                                                               最後印失敗數與沒量到數:有失敗(或跑到一半工作樹變了)exit 1;沒有失敗但有沒量到、又沒有可讀回的 CI → exit 2(沒有人會量它,要人看);--cheap-static 一條都沒跑到 → 沒有一支划算 exit 0、沒量到 exit 2;其餘 exit 0。
 *                                                               --no-ci 適用於沒有 GitHub 或本輪無 CI 的工作樹，即使帳本有舊讀數也不交給 CI。
 *                                                               例如 --base=HEAD~1 --run --no-ci，本機跑所選範圍，含選到的 hook 全套。缺 CI 專用輸入記 UNMEASURED。
 *                                                               --run 可以跟 --files / --base / --head 一起用,不跟 --json 一起用。
 *                                                               沒量到(UNMEASURED,work-process.md「本機檢查」「量不到 ≠ 通過」):環境前提不成立、前置建失敗、高負載逾時、日誌最後 INSTRUMENT_TAIL 行
 *                                                               有儀器失效的字樣(INSTRUMENT_SIGNATURE;instrumentFailure 純函式)—— 不算過、不算紅,進收據的 unmeasuredSteps。
 *                                                               前置(AUTO_PREP:build:lib、build-storybook)在第一個要它的步驟前自己跑一次(建好後重凍指紋;建失敗 → 要它的步驟沒量到);
 *                                                               npm_config_cache 沒指定就放暫存區(家目錄 npm 快取在沙箱不可寫 = 儀器失效,不是被測物的錯)
 *                                                               --receipt(BL-385(2),要搭 --base;合回點 --merge-point --files 例外,起算點記 HEAD):把結果寫成本機檢查收據(buildReceipt;形狀 = scripts/schemas/shared-drafts.schema.json
 *                                                               的 $defs/localChecks),原樣放進共用檔草稿的 localChecks —— merge-point --check-draft / --apply 缺收據或有紅就拒收
 *                                                               本機範圍 = work-process.md「本機檢查」(runnerUnits):只在 CI 有的輸入(CI_ONLY 行、CI_ONLY_ENV、同 job 前一步的 tmp/ 產物、
 *                                                               uses: 簽出的資料夾)有 CI 才能 SKIP，否則記 UNMEASURED。每個 SKIP 寫理由、進收據的 skippedSteps(沒驗 ≠ 過)。不帶 --package = 完整收據:其餘全部跑。
 *                                                               --package(0.1.0-beta.167):每一筆照 scripts/lib/check-placement.mjs 判本機 / GitHub —— 輸入是合回點帳本的實測(--ledger=<檔> 換一份預覽)、
 *                                                               要不要瀏覽器、會不會跨包(lineCross / plan 的整步理由 / hook 全套);判 GitHub 的記成 SKIP「交 PR CI(--package)」。帳本沒有
 *                                                               可讀回的 CI → 全部本機(= 完整檢查);有 CI 但秒數判不了(本機那一半沒有樣本 / 門檻量不到)→ 只看秒數的那幾步本機、
 *                                                               瀏覽器與跨包照樣交 CI(placement.blind)。收據的 stepSeconds 逐步記秒數(唯一一欄;下一個合回點的本機實測)、placement 記分工依據
 *                                                               環境前提(ENV_PREREQS;probeLocalEnvironment 探一次、envPrereqNeeds 逐支腳本判):這台機器缺某步需要的前提
 *                                                              (stderr 被系統憑證訊息污染 / node_modules 是捷徑 / 缺 lock 對得上的 Playwright headless shell)→ 沒量到(UNMEASURED;有 CI 由 CI 判);前提成立照跑
 *                                                               hook 測試(BL-527;work-process.md「本機檢查」;selectHookSuites):ci.yml 的 npm run hooks:test(全套)本機改成只跑引用改到的檔的那幾支
 *                                                              (npm run hooks:test -- test_x.sh …),其餘記成同一步的另一筆 SKIP;收據的 hookSuites 寫跑了哪幾支、各因哪個檔。
 *                                                               全套:runner 或它用的檔、選測試的程式本身(本檔的 import 閉包)、ci.yml 這一行 / job 環境 / 別名 / 共用設定改了
 *   node scripts/gates/static/ci-steps-for-changes.mjs --files=<衝突解法、兩包都改到的檔> --merge-point [--run [--receipt=<檔>] [--lock-dir=<dir>]] [--ledger=<檔>]
 *                                                               (合回新產生的變動是空的就 --base=HEAD;不用 --base=<合回前 HEAD>:那會把整包的改動再算一次,包的收據已經跑過)
 *                                                               合回點(work-process.md「合回點」,0.1.0-beta.168 mpstatic;mergePointPlan):改到的檔對應的檢查之外,另加每一行輸入是全庫的
 *                                                               (lineCross = --package 判跨包的同一支:掃整個 repo / 對不出讀什麼 / 讀共用檔 / 讀 Storybook 建置)——
 *                                                               A 包改檔讓 B 包引用的「檔:行」位移、出貨檔少一筆帳本、commit 訊息的待辦沒回寫,改到的檔對不到、要等 CI 紅一輪才看到的那一型。
 *                                                               本機 / GitHub 照 check-placement 判,跟 --package 只差 lineCross 那幾行不因跨包交 CI(整合分支上裁決已定);
 *                                                               瀏覽器、只在 CI 的、整步重跑與 hook 全套照舊交 CI,判 GitHub 的記 SKIP「交 PR CI(--merge-point)」;收據 mode merge-point
 * 印出來的「本機指令」照 CI 原文(--run 的 hook 測試例外,見上一段);帶 matrix 變數($SHARD 等)的行另外給一行不分片的跑法(本機一次跑完同一份判定)。
 */
import { gateMetaSelftestTargets } from '../../lib/gate-meta-test-inventory.mjs'
import { gateMetaCommandTargets, stripCodeCommentLines } from '../../lib/script-placement.mjs'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { closeSync, existsSync, lstatSync, mkdirSync, mkdtempSync, openSync, readdirSync, readFileSync, realpathSync, rmdirSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { cpus, loadavg, tmpdir } from 'node:os'
import { dirname, join, normalize, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mergedChanges, selectionForRound } from '../../lib/ci-round-reuse.mjs'
import { readReuseEvidence, readReusePlan } from '../../lib/ci-round-reuse-github.mjs'
import { baseEvidenceVerdict, expectedCiJobNames, readBaseCiEvidence, skippableJobs } from '../../lib/ci-full-suite.mjs'
import { CONTROL_SCOPE_ENV, controlScope, wideScope } from '../../lib/ci-control-scope.mjs'
import { changedCode, changedMutants, changedRows } from '../../lib/mutant-list-changes.mjs'
import { controlTargets, pageSources } from '../../lib/ci-control-targets.mjs'
import { FAN_IN_JOB, FULL_SUITE_JOB, SCOPE_JOB, scopeCondition } from '../../lib/ci-job-names.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'
import { parseStatusPathsZ, splitNulPaths } from '../../lib/git-nul-paths.mjs'
import { GIT_OUTPUT_MAX_BYTES } from '../../lib/git-output-cap.mjs'
import { FIRST_RED_DATA, firstRedLines, firstRedState, saveFirstRedPass, classifyStep, GITHUB, LOCAL, measurementsOf, mergePointBudget, mergePointPart, mergePointSelection, narrowPart, NO_CI_REASON, PLACEMENT_BLIND, PLACEMENT_LEDGER, localFirstSelection, saveReceiptTiming, stepKey } from '../../lib/check-placement.mjs'
import { formatSummary, isFailureLine, plainLine, TRUST_SETTINGS_NOISE } from '../../lib/output-summary.mjs'
import { productRedLines } from '../../lib/product-red-lines.mjs'
import { maskComments } from '../../lib/source-comments.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const require = createRequire(join(ROOT, 'package.json'))
const CI_WORKFLOW = '.github/workflows/ci.yml'

/**
 * 共用建置 artifact 的打包 / 還原(BL-499,0.1.0-beta.164;scripts/lib/browser-build-artifact.mjs):是準備步驟,但只在 CI 有意義 ——
 * 本機的前置要換成它等的建置 job 的 build:lib / build-storybook(ciSteps 的 prep 不列這兩行,改列 needs 那個 job 的準備步驟)。
 */
export const ARTIFACT_TRANSPORT = /^node scripts\/lib\/browser-build-artifact\.mjs --(?:pack|restore)="\$RUNNER_TEMP\/browser-build"$/
/** 準備步驟(不是檢查):裝依賴、建置(或還原共用建置)、裝瀏覽器、裝 CI runner 的固定版本中文字型(BL-276;本機不是 Linux 時那支自己略過;字型那條必須是最後一條,測試的對照組拿掉它) */
export const PREP = [/^npm run --silent setup:dependencies$/, /^npm run build:lib$/, /^npm run build-storybook$/, ARTIFACT_TRANSPORT, /^npx --no-install playwright install chromium$/, /^node scripts\/gates\/static\/ci-install-cjk-font\.mjs$/]
/**
 * 替這個 job 建置的上游:這個 job 有還原共用建置那一行(ARTIFACT_TRANSPORT)時,它 needs 裡、ci.yml 確實有的 job(ci-scope 除外 ——
 * 它不替別人建置,它的定義改了本來就是全套);沒有還原那一行 = 空(fan-in 等只是等結果的 job 不算吃上游的建置)。
 */
export function buildUpstreams(doc, job) {
  if (!(job?.steps ?? []).some((s) => commandLines(s.run).some((l) => ARTIFACT_TRANSPORT.test(l)))) return []
  return [job?.needs ?? []].flat().filter((key) => typeof key === 'string' && key !== SCOPE_JOB && Object.hasOwn(doc?.jobs ?? {}, key))
}
/** 改到這些 = 全部步驟都可能受影響(依賴、執行環境、CI 本身) */
export const GLOBAL = [/^package-lock\.json$/, /^\.node-version$/, /^scripts\/\.node-version$/]
/**
 * 自己依改到的檔挑要跑什麼的指令行(BL-291,2026-12-08):改到任何檔都列,實際跑哪幾支由它執行時用同一份 importClosure 算
 *(scripts/gates/static/run-nightly-harness-for-changes.mjs:夜間才跑的 harness 測試,改到的檔落在它的 import 閉包才跑)。
 * 不列的話,本機清單會漏掉 CI 依改動挑出來跑的那幾支 —— 那一行自己的閉包不含被挑中測試的閉包。
 */
export const CHANGE_DRIVEN = [/^node scripts\/gates\/static\/run-nightly-harness-for-changes\.mjs(?:\s|$)/]
/**
 * 產品建置輸入:瀏覽器 job(GOVERNANCE_BROWSER_REQUIRED=1)改到這些 = 那個 job 的每一個閘步驟。
 * 原本只有 DS src / storybook-config / apps/template/src / .storybook(STORYBOOK_INPUTS);BL-340(2026-12-09)CI 要照這份略過 job,
 * 補齊建置真的會讀、但沒有任何腳本寫出路徑的檔 —— 不補的話它們會被當成「別的步驟讀的檔」(例:某支治理腳本寫到 tsconfig.json)而略過瀏覽器 job:
 *   DS 套件除了 ds-canonical(規則 / 技能 / 參考文件)、變更帳本、自動產出的 llms*.txt、根目錄說明 .md 以外全部(vite / tsconfig / package.json / tokens…);
 *   apps 整個(Storybook 收 `../apps/**\/*.stories.*`,.storybook/main.ts);根目錄的 Storybook / vite 設定(builder-vite 讀根目錄 vite.config)、tsconfig、index.html、src。
 * 不在這份清單、也沒有任何步驟寫到的檔 = 分類不到 → 全套(selectJobs)。
 * 產品範本快照(packages/design-system/product-template/)仍在這份清單裡:只有「照這一版的來源重生、產生器 --check 一致」那一種改動
 * 由 selectForGroups 先拿掉(PRODUCT_TEMPLATE_SNAPSHOT / snapshotRegeneratedInWorktree,BL-340「產品範本快照不算 job 輸入」);手改或量不到照舊算產品建置輸入。
 * 規格檔(src 底下的 *.spec.md)也在這份清單裡,只有草稿 PR 那一輪另外判(selectJobs 的 draft):建出來的 Storybook 不收它
 *(改一句重建,js / css / html 內容都一樣),草稿輪只選讀得到它的(specReads)。合併前、本機與夜間照舊當產品建置輸入全選 ——
 * 推漏了要在合併前看得到。有產品檔開始 import 規格檔時,test-ci-steps-for-changes 會紅。
 */
export const PRODUCT_INPUTS = [
  /^packages\/design-system\/(?!ds-canonical\/|ds-changes\.json$|llms(?:-full)?\.txt$|[^/]+\.md$)/,
  /^packages\/storybook-config\//,
  /^apps\//,
  /^\.storybook\//,
  /^src\//,
  /^(?:index\.html|vite\.config\.[cm]?[jt]s|tsconfig(?:\.[\w-]+)?\.json)$/,
]
/** 原始碼裡被當成「它掃的範圍」的路徑字面(repo 相對;頂層資料夾或其下的路徑,或根目錄的檔)。template(BL-340)補進來:產品範本的腳本寫 'template/ds-product-template/…',沒收的話這些檔對照表認不得 → CI 一律全套 */
const PATH_LITERAL = /['"`]((?:packages|scripts|infra|governance|apps|template|\.github|\.claude|\.agents|\.codex|generated|docs)(?:\/[^'"`\s$*{}()]*)?|[A-Za-z0-9_.-]+\.(?:md|json|ya?ml))['"`]/g
/**
 * 原始碼裡的 glob 樣式字面(BL-237,2026-12-05):`globSync('packages/design-system/src/**\/*.spec.md')` 這類 —— 上面的路徑字面
 * 遇到 `*` / `{` 就整個比不到(字元類排除了它們),於是改任何 *.spec.md 都列不出 add-reciprocal-pointers(test:reciprocal-pointers)。
 * 這裡收「頂層資料夾開頭、含萬用字元」的字面,改到的檔符合樣式(或在符合樣式的資料夾底下)就算它掃得到。
 * 判讀照 glob 的慣例:`*` / `?` 不跨資料夾、`**` 跨、`{a,b}` 擇一、`[...]` 字元類;點檔也算(寧可多列)。
 * 註解裡為了避開區塊註解結尾而寫成 `**\/` 的,反斜線拿掉再判。`${…}` 組出來的樣式不收(跟路徑字面一樣)。
 */
/**
 * `document.createElement('template')` 這類:參數是 HTML 標籤名,不是 repo 路徑 —— 收字面之前先拿掉(BL-340「閘的輸入縮到真的讀的」;
 * agent-panel-reopen-state.mjs 在頁面裡建 <template> 暫放 HTML,被讀成「template/ 整個資料夾」,改範本的任何檔都選到 verify-browser-interaction)
 */
const TAG_NAME_ARG = /\bcreateElement\(\s*(['"`])[A-Za-z][\w-]*\1/g
/**
 * `end: 'template'` / `mode === 'generated'` / `type: 'docs'` 這類:單一個字、當類別名稱用(欄位或變數叫 type / mode / kind / state / phase / end / id / status / value),
 * 剛好跟頂層資料夾同名,不是路徑 —— 收字面之前先拿掉。錨(0.1.0-beta.168):剖析註解那支程式的狀態名 `end: 'template'`(現已改名;同型的還有 scripts/lib/published-template-provider-surfaces.mjs 的 `phase: 'template'`)讓三個瀏覽器 job
 * 只改範本 package.json 也被選到。只認這幾個欄位名:掃描根清單(陣列)裡的單字是真的要讀的資料夾,照收;
 * 帶 `/` 的一律照收(寧可多列)。
 */
const CATEGORY_WORD = /\b(type|mode|kind|state|phase|end|id|status|value)(\s*(?::|[!=]==?|=(?![=>]))\s*)(['"`])(?:packages|scripts|infra|governance|apps|template|\.github|\.claude|\.agents|\.codex|generated|docs)\3/g
/**
 * 規則宣告與核對紀錄(`@implements` / `@implements-reviewed` 那一行,連同它縮排的續行):逐字引別份檔的句子、寫給人看的出處,
 * 不是這支腳本會讀的路徑 —— 收路徑字面與整庫掃描之前先拿掉(0.1.0-beta.168:header-tabs-slot-invariants.mjs 的核對紀錄寫了
 * 「原話在 `governance/backlog/items.json` BL-651 的 evidence」,只改待辦也選到兩個瀏覽器 job;同族前例 be077f407 是說明字串)。
 * 續行 = 緊接著、註解記號後至少兩個空白、不是另一個 @ 標記的註解行。註解裡其餘的字照舊收(寧可多列)。
 */
const ANNOTATION_BLOCK = /^[ \t]*(?:\/\/|\*|#)[ \t]*@implements(?:-reviewed)?\b[^\n]*(?:\n[ \t]*(?:\/\/|\*|#)[ \t]{2,}(?!@)[^\n]*)*/gm
/** 收路徑字面 / 整庫掃描用的原始碼:拿掉規則宣告與核對紀錄、HTML 標籤名參數、當類別名稱用的單字(footprint 與 wholeRepoScripts 共用) */
export const scannableSource = (text) => text.replace(ANNOTATION_BLOCK, '').replace(TAG_NAME_ARG, 'createElement(').replace(CATEGORY_WORD, '$1$2null')
const GLOB_LITERAL = /['"`]((?:packages|scripts|infra|governance|apps|template|\.github|\.claude|\.agents|\.codex|generated|docs)\/[^'"`\s$()]*[*?{[][^'"`\s$()]*)['"`]/g

/** glob 樣式 → 錨定的 RegExp(比到資料夾 = 底下全部);寫法不完整(大括號 / 中括號沒收尾)→ 退回萬用字元前的固定前綴(寧可多列) */
export function globLiteralRegExp(glob) {
  const escape = (text) => text.replace(/[.+^$|()\\]/g, '\\$&')
  const convert = (text) => {
    let out = ''
    for (let i = 0; i < text.length; i += 1) {
      const c = text[i]
      if (c === '*') {
        if (text[i + 1] === '*') {
          if (text[i + 2] === '/') { out += '(?:.*/)?'; i += 2 } else { out += '.*'; i += 1 }
        } else out += '[^/]*'
      } else if (c === '?') {
        out += '[^/]'
      } else if (c === '{') {
        let depth = 0
        let end = -1
        for (let j = i; j < text.length; j += 1) {
          if (text[j] === '{') depth += 1
          else if (text[j] === '}' && (depth -= 1) === 0) { end = j; break }
        }
        if (end < 0) return null
        const parts = []
        let level = 0
        let start = i + 1
        for (let j = i + 1; j < end; j += 1) {
          if (text[j] === '{') level += 1
          else if (text[j] === '}') level -= 1
          else if (text[j] === ',' && level === 0) { parts.push(text.slice(start, j)); start = j + 1 }
        }
        parts.push(text.slice(start, end))
        const converted = parts.map(convert)
        if (converted.some((x) => x === null)) return null
        out += `(?:${converted.join('|')})`
        i = end
      } else if (c === '[') {
        const end = text.indexOf(']', i + 1)
        if (end < 0) return null
        out += `[${text.slice(i + 1, end).replace(/^!/, '^').replace(/\\/g, '\\\\')}]`
        i = end
      } else {
        out += escape(c)
      }
    }
    return out
  }
  const normalized = glob.replace(/\\\//g, '/')
  const source = convert(normalized)
  if (source !== null) {
    try { return new RegExp(`^${source}(?:/.*)?$`) } catch { /* 退回前綴 */ }
  }
  const prefix = normalized.slice(0, normalized.search(/[*?{[]/)).replace(/[^/]*$/, '')
  return new RegExp(`^${escape(prefix)}`)
}

const args = process.argv.slice(2)
const argValue = (name) => args.find((a) => a.startsWith(`${name}=`))?.slice(name.length + 1) ?? null
const JSON_OUT = args.includes('--json')
const RUN = args.includes('--run')
const NO_CI = args.includes('--no-ci')
const SCOPE = args.includes('--scope')
const FAN_IN = args.includes('--fan-in')
const FULL_SUITE = args.includes('--full-suite')
const PACKAGE_ONLY = args.includes('--package')
const MERGE_POINT = args.includes('--merge-point')
const CHEAP_STATIC = args.includes('--cheap-static')
const FLAGS = { '--json': 'json', '--run': 'run', '--no-ci': 'no-ci', '--scope': 'scope', '--fan-in': 'fan-in', '--full-suite': 'full-suite', '--ci': 'ci', '--pre-merge': 'pre-merge', '--package': 'package', '--merge-point': 'merge-point', '--measure-lines': 'measure-lines', '--cheap-static': 'cheap-static' }
/** 參數寫法封閉(回錯誤訊息或 null):空白分隔、不認得的旗標、重複、空值都算錯 —— 寫錯時默默改用預設範圍 = 列出另一段改動的步驟 */
export function argProblems(list) {
  const seen = new Set()
  for (const a of list) {
    const m = /^--(base|head|files|job|log-dir|receipt|lock-dir|ledger)=(.+)$/.exec(a)
    const key = m ? m[1] : FLAGS[a] ?? null
    if (!key) return `不認得的參數「${a}」(只收 --base=<ref> / --head=<ref> / --files=<a,b> / --json / --run [--no-ci] / --job=<a,b> / --log-dir=<dir> / --receipt=<檔> / --lock-dir=<dir> / --package [--ledger=<檔>] / --merge-point [--ledger=<檔>] [--run --measure-lines | --run --cheap-static] / --scope [--ci | --pre-merge] / --fan-in / --full-suite;值要用 = 接,不收空白分隔)`
    if (seen.has(key)) return `參數重複:--${key}`
    seen.add(key)
  }
  if (seen.has('files') && (seen.has('base') || seen.has('head'))) return '--files 不能跟 --base / --head 一起用'
  if (seen.has('run') && seen.has('json')) return '--run 不能跟 --json 一起用(--json 只列、--run 實跑)'
  for (const k of ['job', 'log-dir', 'receipt', 'lock-dir', 'package', 'no-ci']) if (seen.has(k) && !seen.has('run')) return `--${k} 只能跟 --run 一起用`
  if (seen.has('ledger') && !seen.has('package') && !seen.has('merge-point')) return '--ledger 只能跟 --package 或 --merge-point 一起用(換一份合回點帳本算分工;預覽用)'
  // 合回點(--merge-point)在整合分支上跑,--package 在包的工作副本上跑:兩種分工擇一;--merge-point 可以只列(不帶 --run)
  if (seen.has('merge-point') && seen.has('package')) return '--merge-point 不能跟 --package 一起用(--package 是包的工作副本、--merge-point 是整合分支的合回點,擇一)'
  if (seen.has('merge-point') && ['scope', 'fan-in', 'full-suite'].some((k) => seen.has(k))) return '--merge-point 只用在列清單 / --run(不跟 --scope / --fan-in / --full-suite 一起用)'
  if (seen.has('measure-lines') && !(seen.has('merge-point') && seen.has('run'))) return '--measure-lines 只能跟 --merge-point --run 一起用(合回點收的行逐行跑一遍、收據逐行記秒數)'
  // 合回點推前只先跑划算的全庫靜態檢查(check-placement localFirstSelection);跟量測模式(全部本機逐行跑)意思相反,擇一
  if (seen.has('cheap-static') && !(seen.has('merge-point') && seen.has('run'))) return '--cheap-static 只能跟 --merge-point --run 一起用(合回點推前只先跑划算的全庫靜態檢查)'
  if (seen.has('cheap-static') && seen.has('measure-lines')) return '--cheap-static 不能跟 --measure-lines 一起用(一個只跑划算的、一個全部逐行量,擇一)'
  // 收據要寫明包基底(BL-385(2)):沒有 --base 就是「與 origin/main 的分岔點」,包的範圍說不清;--job 只跑一部分不能當整包的收據
  // 合回點(--merge-point --files):範圍就是列的檔(衝突解法、兩包都改到的),--files 不收 --base,起算點記 HEAD(0.1.0-beta.168 合回第 77 輪:
  // 檔頭寫的合回點用法 --files … --merge-point --run --receipt 原本被這一行擋、又被 --files 不收 --base 擋,兩條都過不了)
  if (seen.has('receipt') && !seen.has('base') && !(seen.has('merge-point') && seen.has('files'))) return '--receipt 要搭 --base=<包基底>(收據要寫明這一包從哪裡起算;合回點 --merge-point --files 例外,起算點記 HEAD)'
  if (seen.has('receipt') && seen.has('job')) return '--receipt 不能跟 --job 一起用(只跑幾個 job 不是整包的本機檢查)'
  // BL-340:--fan-in 只在 CI 的 Verify 跑(讀環境變數 CI_NEEDS),不收別的參數;--scope 是列清單的另一種輸出,不跟 --run 一起用
  if (seen.has('fan-in') && seen.size > 1) return '--fan-in 不收別的參數(它讀 CI_NEEDS 環境變數)'
  if (seen.has('full-suite') && seen.size > 1) return '--full-suite 不收別的參數(它讀 CI_NEEDS 環境變數)'
  if (seen.has('scope') && seen.has('run')) return '--scope 不能跟 --run 一起用(--scope 只判要跑哪些 job)'
  if (seen.has('ci') && !seen.has('scope')) return '--ci 只能跟 --scope 一起用'
  if (seen.has('pre-merge') && !seen.has('scope')) return '--pre-merge 只能跟 --scope 一起用'
  if (seen.has('pre-merge') && seen.has('ci')) return '--scope --ci 自己從事件判合併前(正式 PR),不收 --pre-merge'
  if (seen.has('ci') && ['files', 'base', 'head'].some((k) => seen.has(k))) return '--scope --ci 自己從簽出的合併 commit 算改動,不收 --files / --base / --head'
  return null
}
/** 只能在 CI 機器上跑的行(本機沒有那個環境或權限):不進本機指令清單 */
export const CI_ONLY = /(^|[\s;&|(])sudo\s|\bapt-get\b|\$\{?RUNNER_TEMP\b|\$\{\{|\$\{?GITHUB_[A-Z_]+/
/**
 * 腳本自己呼叫 git ls-files 而且不帶路徑(只有旗標)= 掃整個 repo;
 * 路徑只有開頭就是萬用字元的(例 `'*.css'`)也算 —— git pathspec 的 `*` 會跨資料夾比對,等於整個 repo 的那一類檔(global-body-font-invariant.mjs)
 */
// BL-340(2026-12-09)分開兩種:只帶旗標 = 整個 repo 的每一個檔(all);路徑全是開頭萬用字元的樣式 = 整個 repo 的「那一類」檔(patterns,
// 例 '*.css' 只看 .css)—— 原本兩種都算「改到任何檔都列」,於是只改待辦 JSON 也選到只讀 CSS 的瀏覽器 job(verify-browser-overlay-rows)。
export function wholeRepoScan(text) {
  let all = false
  const patterns = new Set()
  const take = (args) => {
    const paths = args.filter((x) => !x.startsWith('-'))
    if (!paths.length) all = true
    else if (paths.every((x) => x.startsWith('*'))) paths.forEach((p) => patterns.add(p))
  }
  for (const m of text.matchAll(/['"`]ls-files['"`]((?:\s*,\s*['"`][^'"`]*['"`])*)\s*[\])]/g)) take([...m[1].matchAll(/['"`]([^'"`]*)['"`]/g)].map((x) => x[1]))
  for (const m of text.matchAll(/\bgit ls-files((?:\s+(?:-[\w-]+|['"]?\*[^\s'"`]*['"]?))*)\s*(?:[`'")\n|;]|$)/g)) take([...m[1].matchAll(/-[\w-]+|\*[^\s'"`]*/g)].map((x) => x[0]))
  return { all, patterns: [...patterns] }
}
export const scansWholeRepo = (text) => wholeRepoScan(text).all
/** git pathspec(不帶 :(glob) 魔法)的 `*` 會跨資料夾:'*.css' = 任何深度的 .css */
export const pathspecRegExp = (spec) => new RegExp(`^${spec.replace(/[.+^$|()\\{}[\]]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`)

// readAt 用它讀 ci.yml(約 435 KB)/ package.json 的舊版、topLevelEntries 用它列整個 repo:緩衝上限走共用的 GIT_OUTPUT_MAX_BYTES ——
// 預設 1 MiB 一超過就 ENOBUFS,readAt 的 catch 會把它當成「那一版沒有這個檔」(M37:讀不到 ≠ 沒有)
const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: GIT_OUTPUT_MAX_BYTES })

export function changedFiles({ base = null, head = null, files = null } = {}) {
  if (files) return [...new Set(files.split(',').map((f) => f.trim()).filter(Boolean))].sort()
  const to = head ?? 'HEAD'
  const from = base ?? git('merge-base', to, 'origin/main').trim()
  // --no-renames:改名 = 刪舊檔 + 加新檔,兩個路徑都要列(BL-340;預設的改名偵測只印新路徑,讀舊路徑的步驟會漏掉)
  const committed = splitNulPaths(git('diff', '--name-only', '-z', '--no-renames', `${from}...${to}`))
  // --head 指定別的 commit(回放過去的一段)時不算工作樹
  const dirty = head ? [] : parseStatusPathsZ(git('status', '--porcelain', '-z', '--untracked-files=all'))
  return [...new Set([...committed, ...dirty])].sort()
}

/**
 * 步驟的 run → 一行一個指令:去頭尾空白、去空行與註解行;行尾 `\` 接續的幾行併成同一個指令(保留 `\` 與換行,bash 照樣讀)。
 * 只拿實體行判時,接續行(例 `--ref=main \`)會被當成「找不到腳本」的獨立指令保守列出,第一行(真正的 node 腳本)反而沒被對到,
 * --run 也只跑得到碎片(BL-283,2026-12-06 實測:Composition fidelity 那一步列出的 5 行全是接續行)。
 */
export function commandLines(run) {
  if (typeof run !== 'string') return []
  const out = []
  let pending = null
  for (const raw of run.split('\n')) {
    const line = raw.trim()
    if (pending === null && (!line || line.startsWith('#'))) continue
    pending = pending === null ? line : `${pending}\n${line}`
    if (!line.endsWith('\\')) { out.push(pending); pending = null }
  }
  if (pending !== null) out.push(pending)
  return out
}

/** 某個版本的檔(ref = null → 工作樹);讀不到回 null */
/** 一支檔跟每一組比較基準(舊版)比,`compare`(舊, 新)說出來的 id 合起來;有一組沒有舊版可比、或說不出是哪幾個 → null */
function changedSince(groups, file, compare) {
  const now = readFileSync(join(ROOT, file), 'utf8')
  const ids = new Set()
  for (const { files, oldRefs } of groups) {
    if (!files.includes(file)) continue
    if (!oldRefs.length) return null
    for (const ref of oldRefs) {
      let before
      try { before = readAt(ref, file) } catch { return null }
      const changed = before && compare(before, now)
      if (!changed) return null
      for (const id of changed) ids.add(id)
    }
  }
  return [...ids].sort()
}
function readAt(ref, path) {
  if (!ref) return existsSync(join(ROOT, path)) ? readFileSync(join(ROOT, path), 'utf8') : null
  try { return git('show', `${ref}:${path}`) } catch { return null }
}

/**
 * ci.yml / package.json 本身改了什麼(比 base 與 head 兩版):回 { changedLines:Set<job\0指令>, changedJobs:Set<job>, changedAliases:Set, pkgGlobal:bool }
 * ci.yml 逐行指令比:那個 job 舊版任何一步都沒有的指令行 = 新的 / 改了(只搬到別一步、拆格加 if 的不算);job 的執行環境(env / runs-on / container / services)
 * 改了 = 整個 job;matrix 改了 = 那個 job 裡帶 matrix 變數的指令行($SHARD / ${{ matrix.* }} / 步驟 env 引 matrix 的)。
 * uses: 步驟(簽出深度、瀏覽器快取、setup-node 等)只改了 with 的,本機計畫不列 —— 本機副本永遠是完整歷史、瀏覽器照本機的裝,
 * 重跑量不到 CI 那邊的差別;CI 那邊由 workflowChanges(整個 job 定義比)選到那個 job 去跑(兩面:test-ci-steps-for-changes「只動 uses: 步驟」)。
 */
export function selfChanges(files, { from, to, yaml, read = readAt }) {
  const out = { changedLines: new Set(), changedJobs: new Set(), changedAliases: new Set(), pkgGlobal: false }
  if (files.includes(CI_WORKFLOW)) {
    const parse = (s) => { try { return s ? yaml.parse(s) : null } catch { return null } }
    const a = parse(read(from, CI_WORKFLOW))?.jobs ?? {}, b = parse(read(to, CI_WORKFLOW))?.jobs ?? {}
    const linesOf = (job) => (job?.steps ?? []).flatMap((s) => commandLines(s.run))
    const envOf = (job) => JSON.stringify([job?.env, job?.['runs-on'], job?.container, job?.services])
    for (const [key, job] of Object.entries(b)) {
      const old = a[key]
      if (!old || envOf(job) !== envOf(old)) { out.changedJobs.add(key); continue }
      const before = new Set(linesOf(old))
      const matrixChanged = JSON.stringify(job.strategy ?? null) !== JSON.stringify(old.strategy ?? null)
      for (const s of job.steps ?? []) {
        const stepUsesMatrix = /\$\{\{\s*matrix\./.test(JSON.stringify(s.env ?? {}))
        for (const line of commandLines(s.run)) {
          if (!before.has(line) || (matrixChanged && (stepUsesMatrix || /\$\{\{\s*matrix\.|\$SHARD|\$\{SHARD\}/.test(line)))) out.changedLines.add(`${key}\u0000${line}`)
        }
      }
    }
  }
  if (files.includes('package.json')) {
    const parse = (s) => { try { return s ? JSON.parse(s) : {} } catch { return {} } }
    const a = parse(read(from, 'package.json')), b = parse(read(to, 'package.json'))
    const { scripts: sa = {}, ...ra } = a, { scripts: sb = {}, ...rb } = b
    if (JSON.stringify(ra) !== JSON.stringify(rb)) out.pkgGlobal = true
    for (const k of new Set([...Object.keys(sa), ...Object.keys(sb)])) if (sa[k] !== sb[k]) out.changedAliases.add(k)
  }
  return out
}

// ── 指令 → 腳本 ────────────────────────────────────────────────────────────
let pkgScripts = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).scripts ?? {}

/** 一行裡的 `npm run <別名>`(scriptsOfCommand 展開、readsOfLine 拿掉另一棵樹的那幾個共用這一份) */
const NPM_RUN = /\bnpm(?:\s+--?[\w-]+)*\s+run\s+(?:--silent\s+)?([\w:.-]+)/g

/** 一行指令執行到的腳本檔(npm run 別名遞迴展開);回 { files, unresolved } */
export function scriptsOfCommand(line, depth = 0, scripts = pkgScripts) {
  const files = new Set()
  const aliases = new Set()
  let unresolved = false
  for (const m of line.matchAll(NPM_RUN)) {
    aliases.add(m[1])
    const body = scripts[m[1]]
    if (body === undefined || depth > 6) { unresolved = true; continue }
    const sub = scriptsOfCommand(body, depth + 1, scripts)
    sub.files.forEach((f) => files.add(f))
    sub.aliases.forEach((a) => aliases.add(a))
    if (sub.unresolved) unresolved = true
  }
  for (const m of line.matchAll(/\bnode\s+(?:--[\w-]+(?:=\S+)?\s+)*(?:--\s+)?((?:\.\/)?[\w./-]+\.(?:mjs|cjs|js))\b/g)) files.add(normalize(m[1]).replace(/^\.\//, ''))
  for (const m of line.matchAll(/\bbash\s+((?:\.\/)?[\w./-]+\.sh)\b/g)) files.add(normalize(m[1]).replace(/^\.\//, ''))
  // 別的執行器(npx / sh / 迴圈變數)找不到腳本 → 保守
  if (!files.size && !/\bnpm\s+run\b/.test(line)) unresolved = true
  return { files: [...files], aliases: [...aliases], unresolved }
}

// ── 一行指令逐個「簡單指令」判讀(BL-340,2026-12-09)──────────────────────────
// 原本只要一行找不到 node / bash 腳本就整行「無法精確對應 —— 保守列出」,連 `mkdir -p` / `trap` / `[ -L … ] && rm …` 都算;
// CI 照這份略過 job 時,這種行會讓所屬的瀏覽器 job 永遠選上(DataTable 參考建置、dpr2、film 三種 job,只改待辦也全跑)。
// 這裡把一行拆成簡單指令逐個判:
//   不執行 repo 程式、讀 repo 檔一定寫出路徑的指令(PLUMBING;路徑另外收成範圍)、同一步自己定義的 shell 函式(函式本體是它自己那幾行,另外判)、
//   inline 程式碼(python3 -c / node -e)、git 不讀內容的子指令 → 不算「對不出」;
//   node / bash / sh / python3 跑 repo 裡的檔 → 收那個檔(bash / python 的檔照 interpreterRoot 收整個所在範圍,它們用相對路徑找兄弟檔;
//   `node --test "<樣式>"` 照 git 追蹤的檔展開成每一支,BL-433 nodeTestGlobFiles);
//   npm run 別名 → 展開別名本體再判;`cd` 到 repo 外(例 tmp/ref-src 的參考建置)之後的指令讀的是另一棵樹,不算候選的檔;
//   其餘(npx 別的工具、tsc / vite / storybook 這類隱含讀整個專案的工具、sh -c、變數當指令、xargs / find -exec)→ 對不出 → 保守。
// 判不出的一律往「對不出」倒(寧多勿少);本機清單(plan)與 CI 選 job(selectJobs)用同一支。

/** 不執行 repo 程式、不隱含讀 repo 內容的指令:讀 repo 的檔一定寫出路徑(收成範圍),讀變數指的路徑 = runner 暫存 */
export const PLUMBING = new Set(['[', '[[', 'test', 'echo', 'printf', 'read', 'true', 'false', ':', 'exit', 'return', 'shift', 'local', 'export', 'unset', 'set', 'trap', 'kill', 'wait', 'sleep', 'cd', 'pwd', 'mkdir', 'rm', 'mv', 'cp', 'ln', 'cat', 'cmp', 'tee', 'touch', 'chmod', 'ls', 'basename', 'dirname', 'date', 'df', 'free', 'wc', 'tr', 'sed', 'grep', 'awk', 'head', 'tail', 'sort', 'uniq', 'cut', 'find', 'command', 'apt-get', 'ffmpeg', 'ffprobe', 'openssl', 'getent', 'update-ca-certificates', 'curl', 'jq', 'sha256sum', 'stat', 'realpath', 'id', 'uname', 'fc-list', 'fc-cache'])
const PREFIX_WORDS = new Set(['if', 'then', 'else', 'elif', 'while', 'until', 'do', '!', 'time', 'sudo', 'env', 'exec', 'nohup'])
const STRUCTURE_WORDS = new Set(['for', 'case', 'esac', 'fi', 'done', 'in', 'select'])
/** git 子指令:不讀工作樹內容的 / 讀內容但要寫出路徑的(`git diff --exit-code -- <路徑>`;沒帶路徑 = 整棵樹 → 對不出) */
const GIT_NO_CONTENT = new Set(['worktree', 'rev-parse', 'merge-base', 'cat-file', 'tag', 'config', 'rev-list'])
const GIT_WITH_PATHS = new Set(['diff', 'show', 'log', 'status'])

let topLevel = null
/** repo 頂層的項目(資料夾或檔):判一個字是不是 repo 路徑用 —— 只看第一段,所以已刪掉的檔照樣認得 */
const topLevelEntries = () => (topLevel ??= new Set(splitNulPaths(git('ls-files', '-z')).map((f) => f.split('/')[0])))

/** 指令裡的一個字 → repo 路徑字面(`$` / 萬用字元之前的固定前綴;`--x=` 與 `$GITHUB_WORKSPACE/` 先拿掉);不是 repo 路徑回 null */
export function repoPathOfWord(word, top = topLevelEntries()) {
  let w = String(word).replace(/^--?[\w-]+=/, '').replace(/^\$\{?GITHUB_WORKSPACE\}?\//, '').replace(/^\.\//, '')
  const cut = w.search(/[$*?[{]/)
  if (cut >= 0) w = w.slice(0, cut).replace(/[^/]*$/, '')
  w = w.replace(/\/+$/, '')
  if (!w || w.startsWith('/') || w.split('/').includes('..')) return null
  return top.has(w.split('/')[0]) ? w : null
}

let trackedFiles = null
/**
 * `node --test` 後面的參數(Node 21+ 把每個參數當樣式自己展開)→ git 追蹤的、符合樣式的 .js / .mjs / .cjs 檔;
 * 任一參數是變數、不是 repo 路徑、或展開不到任何檔 → null(呼叫端照舊判對不出)
 */
export function nodeTestGlobFiles(words, tracked = (trackedFiles ??= splitNulPaths(git('ls-files', '-z')))) {
  const out = []
  const positional = words.filter((w) => !w.startsWith('-'))
  if (!positional.length) return null
  for (const word of positional) {
    const w = word.replace(/^\.\//, '')
    if (w.includes('$') || !repoPathOfWord(w) || !/\.(?:mjs|cjs|js)$/.test(w)) return null
    const re = globLiteralRegExp(w)
    const hit = tracked.filter((f) => re.test(f) && /\.(?:mjs|cjs|js)$/.test(f))
    if (!hit.length) return null
    out.push(...hit)
  }
  return [...new Set(out)]
}

/** bash / sh / python 跑的檔會用相對路徑找兄弟檔(film 技能的 $HERE/..)→ 範圍收整個技能資料夾;其他收所在資料夾的上一層 */
export function interpreterRoot(path) {
  const skill = /^(packages\/design-system\/ds-canonical\/skills\/[^/]+)(?:\/|$)/.exec(path)
  if (skill) return skill[1]
  const dir = /\.[A-Za-z0-9]+$/.test(path.split('/').pop()) ? dirname(path) : path
  const up = dirname(dir)
  return up === '.' ? dir : up
}

/** 引號裡的字串換成佔位(內容留著還原用),$( … ) / 反引號的內容另外收成指令;算術 $(( … )) 只收它裡面的 $( … ) */
function lexShell(src) {
  const quoted = []
  const subs = []
  const n = src.length
  const closeParen = (from) => {
    let depth = 1
    let q = null
    for (let j = from; j < n; j += 1) {
      const c = src[j]
      if (q) { if (c === '\\' && q === '"') j += 1; else if (c === q) q = null; continue }
      if (c === "'" || c === '"') q = c
      else if (c === '(') depth += 1
      else if (c === ')' && (depth -= 1) === 0) return j
    }
    return n
  }
  const substitution = (at) => {
    const end = closeParen(at + 2)
    const inner = src.slice(at + 2, end)
    if (inner.startsWith('(')) subs.push(...lexShell(inner.slice(1, -1)).subs)
    else subs.push(inner)
    return end + 1
  }
  let text = ''
  let i = 0
  while (i < n) {
    const c = src[i]
    if (c === '\\') { text += ' '; i += 2; continue }
    if (c === '$' && src[i + 1] === '(') { i = substitution(i); text += '\u0001'; continue }
    if (c === '`') { const end = src.indexOf('`', i + 1); const stop = end < 0 ? n : end; subs.push(src.slice(i + 1, stop)); text += '\u0001'; i = stop + 1; continue }
    if (c === "'") {
      const end = src.indexOf("'", i + 1)
      const stop = end < 0 ? n : end
      quoted.push(src.slice(i + 1, stop))
      text += `\u0000${quoted.length - 1}\u0000`
      i = stop + 1
      continue
    }
    if (c === '"') {
      let j = i + 1
      let body = ''
      while (j < n && src[j] !== '"') {
        if (src[j] === '\\') { body += src[j + 1] ?? ''; j += 2; continue }
        if (src[j] === '$' && src[j + 1] === '(') { j = substitution(j); body += '$_'; continue }
        if (src[j] === '`') { const end = src.indexOf('`', j + 1); const stop = end < 0 ? n : end; subs.push(src.slice(j + 1, stop)); body += '$_'; j = stop + 1; continue }
        body += src[j]
        j += 1
      }
      quoted.push(body)
      text += `\u0000${quoted.length - 1}\u0000`
      i = j + 1
      continue
    }
    text += c
    i += 1
  }
  return { text, quoted, subs }
}

/** 一步(step)的 run 裡自己定義的 shell 函式名(`name() {`) */
export const shellFunctions = (run) => new Set([...String(run ?? '').matchAll(/(?:^|[\s;{(])([A-Za-z_][\w-]*)\s*\(\)\s*\{/gm)].map((m) => m[1]))

/**
 * 一行指令讀到什麼:{ files(node / bash 跑的 repo 腳本), aliases(npm 別名), paths(寫出來的 repo 路徑與 interpreterRoot 範圍), unknown(對不出的指令,附哪一個) }。
 * functions = 同一步定義的 shell 函式;outside = 已經 cd 到 repo 外(那之後讀的是另一棵樹)。
 */
export function lineFacts(line, { functions = new Set(), scripts = pkgScripts, depth = 0, outside = false } = {}) {
  // awayAliases / awayScripts:cd 到 repo 外之後跑的 npm 別名 / node 腳本(另一棵樹的;readsOfLine 用它把 legacy 的同名展開拿掉)
  const facts = { files: new Set(), aliases: new Set(), paths: new Set(), unknown: [], awayAliases: new Set(), awayScripts: new Set() }
  functions = new Set([...functions, ...shellFunctions(line)]) // 這一行自己定義的函式(`run() { "$@"; }`)也算
  const merge = (other) => { for (const k of ['files', 'aliases', 'paths', 'awayAliases', 'awayScripts']) other[k].forEach((x) => facts[k].add(x)); facts.unknown.push(...other.unknown) }
  const { text, quoted, subs } = lexShell(String(line))
  const restore = (w) => w.replace(/\u0000(\d+)\u0000/g, (_, k) => quoted[Number(k)])
  const definesFunction = /(?:^|[\s;{(])[A-Za-z_][\w-]*\s*\(\)\s*\{/.test(line)
  for (const sub of subs) merge(lineFacts(sub, { functions, scripts, depth, outside }))
  let away = outside
  // 子殼層 `( … )` 裡的 cd 只到右括號為止(BL-340「閘的輸入縮到真的讀的」):`(cd tmp/ref-src && npm run build:lib) && npm run build:lib` 後一個是 repo 裡跑的。
  // 修前 away 一設就到行尾,後面在 repo 裡跑的別名 / 腳本被當成另一棵樹的 —— readsOfLine 拿 awayAliases / awayScripts 去掉 legacy 的同名展開,
  // 範圍必須準。`{ … }` 也當一層:函式本體(`f() { cd /tmp; }`)定義時不執行;群組指令的 cd 其實會留下來,當成回到 repo 是多算、不是漏算。
  // 右括號多於左括號(case 的樣式)時照舊;cd 回 $GITHUB_WORKSPACE = 回到 repo;cd - 回上一個位置。
  const scopes = []
  let previous = outside
  const cleaned = text.replace(/\d*[<>]&\d*-?|&>>?/g, ' ')
  // split 帶捕捉群組:奇數格是分隔符本身(只拿括號來開 / 關一層),偶數格才是指令
  for (const [index, segment] of cleaned.split(/(;;|&&|\|\||[;&|(){}\n])/).entries()) {
    if (index % 2 === 1) {
      if (segment === '(' || segment === '{') scopes.push(away)
      else if ((segment === ')' || segment === '}') && scopes.length) away = scopes.pop()
      continue
    }
    const words = segment.trim().split(/\s+/).filter(Boolean)
    let k = 0
    while (k < words.length) {
      const w = words[k]
      if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(w)) { k += 1; continue }
      if (/^\d*(?:>>?|<<?)$/.test(w)) { k += 2; continue }
      if (/^\d*(?:>>?|<<?)\S/.test(w)) { k += 1; continue }
      if (PREFIX_WORDS.has(w)) {
        k += 1
        if (w === 'sudo') while (words[k]?.startsWith('-')) k += words[k] === '-u' ? 2 : 1
        if (w === 'env') while (words[k]?.startsWith('-')) k += 1
        continue
      }
      break
    }
    if (k >= words.length) continue
    const args = words.slice(k).map(restore)
    for (const a of args.slice(1)) {
      if (a.startsWith('-') && !a.includes('=')) continue
      const p = repoPathOfWord(a)
      if (p) facts.paths.add(p)
    }
    const rawHead = words[k]
    const head = args[0]
    const base = head.split('/').pop()
    const unknown = (why) => facts.unknown.push(why)
    if (rawHead === '\u0001') { unknown('指令替換的結果當指令'); continue }
    if (/^[A-Za-z_][\w-]*\(\)$/.test(head) || functions.has(head) || STRUCTURE_WORDS.has(head)) continue
    if (head === '' || /^[^$]*[*?[]/.test(head)) continue // case 的樣式(''|*[!0-9]*)
    if (head.startsWith('$')) {
      if (definesFunction && /^\$[@*]$/.test(head)) continue // 函式本體跑呼叫端給的指令,呼叫端那一行另外判
      unknown(`變數當指令(${head})`)
      continue
    }
    if (base === 'cd') {
      const target = args[1] ?? ''
      const before = away
      if (target === '-') away = previous
      else if (/^\$\{?GITHUB_WORKSPACE\}?\/?$/.test(target)) away = false
      else if (target && target !== '.' && !repoPathOfWord(target)) away = true
      previous = before
      continue
    }
    if (base === 'trap') {
      if (args[1]) merge(lineFacts(args[1], { functions, scripts, depth, outside: away }))
      continue
    }
    if (base === 'git') {
      let j = 1
      while (args[j]?.startsWith('-')) j += ['-c', '-C'].includes(args[j]) ? 2 : 1
      const sub = args[j]
      if (GIT_NO_CONTENT.has(sub)) continue
      if (GIT_WITH_PATHS.has(sub)) {
        const dash = args.indexOf('--', j)
        if (dash >= 0 && args.slice(dash + 1).some((a) => repoPathOfWord(a))) continue
        unknown(`git ${sub} 沒寫出路徑(整棵樹)`)
        continue
      }
      unknown(`git ${sub ?? ''}`.trim())
      continue
    }
    if (base === 'node') {
      let j = 1
      while (args[j]?.startsWith('-') && !['-e', '-p', '--eval', '--print', '--'].includes(args[j])) j += 1
      if (['-e', '-p', '--eval', '--print'].includes(args[j])) continue
      if (args[j] === '--') j += 1
      const arg = args[j] ?? ''
      const inRepo = /^\$\{?GITHUB_WORKSPACE\}?\//.test(arg)
      const target = repoPathOfWord(arg)
      if (target && /\.(?:mjs|cjs|js)$/.test(target) && !/[$*?]/.test(arg.replace(/^\$\{?GITHUB_WORKSPACE\}?\//, ''))) {
        if (!away || inRepo) facts.files.add(target)
        else facts.awayScripts.add(target)
        continue
      }
      // `node --test "<glob>"`(Node 21+ 自己展開樣式;BL-433 的 packages/design-system/tools/eslint-plugin 測試):照 git 追蹤的檔展開成每一支測試檔,
      // 各支的 import 照常收進閉包;有一個參數展開不到檔 / 不是 repo 路徑 → 照舊對不出(保守)
      const testFiles = !away && args.includes('--test') ? nodeTestGlobFiles(args.slice(j)) : null
      if (testFiles) { testFiles.forEach((f) => facts.files.add(f)); continue }
      if (away && !inRepo) continue
      unknown(`node ${arg}`.trim())
      continue
    }
    if (base === 'bash' || base === 'sh' || /^python3?$/.test(base)) {
      let j = 1
      while (args[j]?.startsWith('-')) {
        if (/^-[A-Za-z]*c[A-Za-z]*$/.test(args[j])) break
        j += args[j] === '-o' ? 2 : 1
      }
      if (/^-[A-Za-z]*c[A-Za-z]*$/.test(args[j] ?? '')) {
        if (/^python3?$/.test(base)) continue // python3 -c '…':inline 程式碼
        unknown(`${base} -c`)
        continue
      }
      const target = repoPathOfWord(args[j] ?? '')
      if (target) {
        if (/\.sh$/.test(target) && !/[$*?]/.test(args[j].replace(/^\$\{?GITHUB_WORKSPACE\}?\//, ''))) facts.files.add(target)
        facts.paths.add(interpreterRoot(target))
        continue
      }
      if (away) continue
      unknown(`${base} ${args[j] ?? ''}`.trim())
      continue
    }
    if (base === 'npm') {
      const m = /^npm(?:\s+--?[\w-]+)*\s+run\s+(?:--silent\s+)?([\w:.-]+)/.exec(args.join(' '))
      if (m && away) { facts.awayAliases.add(m[1]); continue } // 別棵樹的 package.json 別名
      if (m) {
        facts.aliases.add(m[1])
        const body = scripts[m[1]]
        if (body === undefined || depth > 6) { unknown(`npm run ${m[1]}(別名不存在)`); continue }
        merge(lineFacts(body, { functions, scripts, depth: depth + 1, outside: away }))
        continue
      }
      if (away) continue
      unknown(args.slice(0, 4).join(' '))
      continue
    }
    if (base === 'npx') {
      if (/^npx --no-install playwright install chromium$/.test(args.join(' '))) continue // 準備:只讀 lock(GLOBAL)
      unknown(args.slice(0, 3).join(' '))
      continue
    }
    if (PLUMBING.has(base)) {
      if (base === 'find' && args.includes('-exec')) unknown('find -exec')
      continue
    }
    const direct = repoPathOfWord(head)
    if (direct && /\.(?:sh|py|mjs|cjs|js)$/.test(direct)) {
      facts.files.add(direct)
      facts.paths.add(interpreterRoot(direct))
      continue
    }
    unknown(head)
  }
  return facts
}

/**
 * 一份原始碼在同一個行程裡只讀一次、每種剖法只做一次(夜間這支測試選 job 一百多次,同一批檔反覆重讀重剖佔掉一半時間)。
 * 鍵 = 完整路徑(含 root:測試造的別棵樹,同名檔各自一份);內容的身分 = inode + 大小 + 改動時間 + 狀態時間(奈秒),任一樣變了就重讀。
 * 剛寫完的不留:檔案系統的時間有刻度,同一刻度內再寫一次、大小又一樣,身分看不出來(git 的 racy entry 同一件事)。
 * 回 { text, as(剖法名, 剖法) };不在、不是檔 → null。
 */
const sourceCache = new Map()
const SOURCE_UNTOUCHED_MS = 100
export function sourceAt(abs) {
  const st = statSync(abs, { bigint: true, throwIfNoEntry: false })
  if (!st?.isFile()) { sourceCache.delete(abs); return null }
  const id = `${st.dev}:${st.ino}:${st.size}:${st.mtimeNs}:${st.ctimeNs}`
  const known = sourceCache.get(abs)
  if (known?.id === id) return known.source
  const settled = Date.now() - Number(st.ctimeMs) > SOURCE_UNTOUCHED_MS
  const text = readFileSync(abs, 'utf8')
  const parsed = new Map()
  const source = { text, as: (name, parse) => { if (!parsed.has(name)) parsed.set(name, parse(text)); return parsed.get(name) } }
  if (settled) sourceCache.set(abs, { id, source })
  else sourceCache.delete(abs)
  return source
}
const sourceOf = (file) => sourceAt(join(ROOT, file))
/** 三種剖法:找路徑字面用的、拿掉整行註解的、相對路徑的 import */
const scannableOf = (source) => source.as('scannable', scannableSource)
const codeLinesOf = (source) => source.as('code', stripCodeCommentLines)
const IMPORTS = /(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g
const importsOf = (source) => source.as('imports', (text) => [...new Set([...text.matchAll(IMPORTS)].map((m) => m[1].replace(/[?#].*$/, '')))])

/**
 * 腳本的本地 import 閉包(相對路徑的 import / import() / require),含自己。
 * 指定字串的查詢 / 片段(`'../x.mjs?probe'` —— 同一個模組另載一份新實例的寫法)先拿掉再找檔(BL-743,0.1.0-beta.168):
 * test-governance-build-graph 以 `import('../../../generators/build-fork-governance.mjs?runtime-read-closure-probe')` 載入,
 * 以前照原字找不到檔、閉包停在那裡:51e41e6eb 改了 build-fork-governance.mjs,依改動挑夜間測試(run-nightly-harness-for-changes.mjs)看不出它被碰到,夜間它紅了才知道
 */
const closureCache = new Map()
/**
 * CommonJS 的 `require('./x')` 不寫副檔名(Node 依序試 x、x.js、x.json、x/index.js;packages/design-system/tools/eslint-plugin 全是這種寫法,BL-433)——
 * 照原字找不到檔時照同樣順序補,補到才收;都沒有就回原字(閉包照舊停在那裡)
 */
export function resolveExtensionless(target) {
  const isFile = (p) => Boolean(statSync(join(ROOT, p), { throwIfNoEntry: false })?.isFile())
  if (isFile(target) || /\.[A-Za-z0-9]+$/.test(target.split('/').pop())) return target
  return [`${target}.js`, `${target}.cjs`, `${target}.mjs`, `${target}.json`, `${target}/index.js`].find(isFile) ?? target
}

const ignoredCache = new Map()
let trackedSet = null
/** 被 .gitignore 忽略 = 上一次執行留在工作副本裡的產物(scripts/.gate-bundles/ 的打包檔、dist),不是原始碼;CI 的乾淨 checkout 沒有它。 */
export function gitIgnored(file) {
  trackedSet ??= new Set(git('ls-files', '-z').split('\0'))
  if (trackedSet.has(file) || file.startsWith('..')) return false
  if (!ignoredCache.has(file)) ignoredCache.set(file, spawnSync('git', ['check-ignore', '-q', '--', file], { cwd: ROOT }).status === 0)
  return ignoredCache.get(file)
}

/** 殘留產物不進閉包(gitIgnored):跑過拖曳單元測試的副本上,打包檔裡的路徑字面會讓 job 多選(BL-680) */
export function importClosure(file, seen = new Set(), ignored = gitIgnored) {
  if (seen.has(file)) return seen
  const abs = join(ROOT, file)
  const source = sourceAt(abs)
  if (!source || ignored(file)) return seen
  seen.add(file)
  if (!/\.(?:mjs|cjs|js)$/.test(file)) return seen
  for (const from of importsOf(source)) {
    const target = relative(ROOT, resolve(dirname(abs), from))
    if (!seen.has(target)) importClosure(resolveExtensionless(target), seen, ignored)
  }
  return seen
}

/** 一組腳本的「它會讀到的範圍」:閉包裡每個檔 + 原始碼寫到的 repo 路徑字面 */
export function footprint(files) {
  const key = [...files].sort().join('\n')
  if (closureCache.has(key)) return closureCache.get(key)
  const closure = new Set()
  for (const f of files) importClosure(f, closure)
  const paths = new Set()
  const globs = new Map()
  for (const f of closure) {
    if (!/\.(?:mjs|cjs|js|sh)$/.test(f)) continue
    const source = sourceOf(f)
    const text = scannableOf(source)
    for (const path of source.as('paths', () => [...new Set([...text.matchAll(PATH_LITERAL)].map((m) => m[1].replace(/\/+$/, '')))])) paths.add(path)
    for (const glob of source.as('globs', () => [...text.matchAll(GLOB_LITERAL)].map((m) => m[1].replace(/\\\//g, '/')))) {
      if (!globs.has(glob)) globs.set(glob, globLiteralRegExp(glob))
    }
    // git ls-files '*.css' 這類:整個 repo 的那一類檔(BL-340;只帶旗標的「每一個檔」另由 wholeRepoScripts 判)
    if (/\.(?:mjs|cjs|js)$/.test(f)) for (const spec of source.as('wholeRepo', () => wholeRepoScan(text)).patterns) {
      const label = `git ls-files ${spec}`
      if (!globs.has(label)) globs.set(label, pathspecRegExp(spec))
    }
  }
  const out = { closure: [...closure], paths: [...paths], globs: [...globs].map(([glob, re]) => ({ glob, re })) }
  closureCache.set(key, out)
  return out
}

/**
 * 自己列整個 repo 來決定讀哪些檔的腳本(git ls-files 只帶旗標 = 每一個檔,或只帶開頭萬用字元的樣式 = 整個 repo 的那一類檔;.mjs / .cjs / .js / .sh):
 * [{ file, scan }]。lineCrossKind 的「掃整個 repo」用它 —— 讀的檔由列 repo 決定、不由改了哪些檔決定,別包的檔一樣讀得到(裁決跨包);
 * plan 的挑法不用它(只帶旗標的照 wholeRepoScripts、樣式照 footprint 的 globs,改到符合樣式的檔才挑)。
 * 錨:check_file_size_budget.sh --check-tree 的 `git ls-files -z -- '*.md'`(兩包加起來超過檔案行數上限,規格核對 mpstatic 必修 1)。
 */
const enumeratingCache = new Map()
function enumeratingScripts(files) {
  return [...files].flatMap((f) => {
    if (!enumeratingCache.has(f)) {
      let hit = null
      if (/\.(?:mjs|cjs|js|sh)$/.test(f) && existsSync(join(ROOT, f))) {
        const source = sourceOf(f)
        const scan = source.as('wholeRepo', () => wholeRepoScan(scannableOf(source)))
        if (scan.all || scan.patterns.length) hit = { file: f, scan: scan.all ? 'git ls-files' : `git ls-files ${scan.patterns.join(' ')}` }
      }
      enumeratingCache.set(f, hit)
    }
    return enumeratingCache.get(f) ? [enumeratingCache.get(f)] : []
  })
}
const wholeRepoCache = new Map()
function wholeRepoScripts(files) {
  return [...files].filter((f) => {
    if (!wholeRepoCache.has(f)) wholeRepoCache.set(f, /\.(?:mjs|cjs|js)$/.test(f) && existsSync(join(ROOT, f)) && scansWholeRepo(scannableOf(sourceOf(f))))
    return wholeRepoCache.get(f)
  })
}
/**
 * 規格檔(*.spec.md):一支檢查讀不讀得到這一份。檢查寫到整個原始碼資料夾,多半只是要讀裡面的 .tsx / .css;以前照「寫到的資料夾底下都算」,
 * 改一句規格就選到每一個瀏覽器 job。這裡從它的 import 閉包推,**推不準就算讀得到**(寧可多跑,不可漏跑):
 *   - 寫到檔名的尾巴(整條路徑、`${DS}/tokens/x/x.spec.md`、join(…, 'x.spec.md') 都算)→ 只有尾巴對得上的那一份;
 *   - 只寫副檔名(`${name}.spec.md`、/\.md$/)、檔名是算出來的 → 每一份都算;
 *   - 列資料夾、附近卻沒有寫只收哪種副檔名 → 每一份都算。
 * 說明字串裡提到的檔名也會算進去(多跑,不會漏)。實際讀了哪些檔由 test-ci-steps-for-changes 追蹤核對。
 */
export const SPEC_FILE = /^packages\/design-system\/src\/.+\.spec\.md$/
const LISTS_FOLDER = /\b(?:readdir(?:Sync)?|opendir(?:Sync)?|glob(?:Sync)?|cp(?:Sync)?)\s*\(/
const NAMES_EXTENSION = /\.\(?(?:\?:)?(?:\{)?(?:tsx?|css|m?js|json|png|html|stories|sources)\b/
/** 列資料夾、但列的不是原始碼的共用程式(檔 → 它列的是什麼);原始碼沒寫副檔名也不算讀得到規格檔。 */
export const LISTS_OTHER_FOLDERS = new Map([
  ['scripts/lib/storybook-static-snapshot.mjs', '建好的 Storybook 與它的快照'],
  ['scripts/lib/playwright-runtime.mjs', '瀏覽器與執行時的暫存資料夾'],
  ['scripts/lib/launch-browser.mjs', '瀏覽器的安裝資料夾'],
  ['scripts/lib/verified-exact-npm-runtime.mjs', '裝好的 npm 執行環境'],
  ['scripts/lib/script-placement.mjs', 'scripts 底下的程式'],
])
/** 純函式:一份原始碼 → { tails: 寫到的 .md 檔名尾巴, any: 每一份都算的理由或 null } */
export function specReadsOfSource(text, { listsOther = false } = {}) {
  const tails = new Set()
  let any = null
  for (const m of text.matchAll(/[\w./-]*\.md\b/g)) {
    if (m[0].startsWith('...')) continue // 展開運算子(`...T.md`),不是檔名
    const tail = m[0].replace(/^(?:\.{0,2}\/)+/, '')
    // 前面緊接著 } = 樣板字串算出來的檔名;`-x.spec.md`、`.spec.md`、`.md` = 檔名不完整
    const joined = /[}*\])+\\]$/.test(text.slice(0, m.index)) && !m[0].startsWith('/')
    if (joined || /^[-_.]|^(?:spec\.)?md$|^spec\.md$/.test(tail)) any ??= `檔名是算出來的(${m[0]})`
    else tails.add(tail)
  }
  const lines = text.split('\n')
  if (!listsOther) lines.forEach((line, i) => {
    if (LISTS_FOLDER.test(line) && !NAMES_EXTENSION.test(lines.slice(Math.max(0, i - 3), i + 12).join('\n'))) any ??= `列資料夾、沒寫只收哪種檔(${line.trim().slice(0, 60)})`
  })
  return { tails: [...tails], any }
}
const specReadsCache = new Map()
/** 註解不會讀檔:引到規格出處的註解不算 */
const codeOf = (p, text) => (/\.(?:mjs|cjs|js)$/.test(p) ? maskComments(text) : text)
/** 這份規格檔,這個 footprint(import 閉包)讀得到嗎:回理由,讀不到回 null */
export function specReads(file, fp) {
  for (const p of fp.closure) {
    if (!/\.(?:mjs|cjs|js|sh|json)$/.test(p)) continue
    if (!specReadsCache.has(p)) specReadsCache.set(p, specReadsOfSource(codeOf(p, scannableOf(sourceOf(p))), { listsOther: LISTS_OTHER_FOLDERS.has(p) }))
    const { tails, any } = specReadsCache.get(p)
    if (any) return `${p} ${any}`
    const tail = tails.find((x) => file === x || file.endsWith(`/${x}`))
    if (tail) return `${p} 寫到 ${tail}`
  }
  return null
}
/** 瀏覽器 job 用的 footprintHit:規格檔只因為「寫到它上層的資料夾」對上時,再看它讀不讀得到(specReads)。回 { why, known }:known = 對照表認得這個檔。 */
export function browserFootprintHit(file, fp) {
  const why = footprintHit(file, fp)
  if (!SPEC_FILE.test(file) || fp.closure.includes(file) || fp.paths.includes(file)) return { why, known: Boolean(why) }
  return { why: specReads(file, fp), known: Boolean(why) }
}

/** 改到的檔落在 footprint 裡嗎:回理由(腳本本身 / 路徑字面 / glob 樣式),沒落在裡面回 null */
export const footprintHit = (file, fp) => {
  if (fp.closure.includes(file)) return `腳本本身或它 import 的 ${file}`
  for (const p of fp.paths) if (file === p || file.startsWith(`${p}/`)) return `原始碼寫到的路徑 ${p}`
  for (const { glob, re } of fp.globs ?? []) if (re.test(file)) return `原始碼寫到的樣式 ${glob}`
  return null
}

/**
 * 一行 CI 指令讀到的範圍(本機清單 plan 與 CI 選 job selectJobs 共用這一份):
 * files / aliases = 跑到的腳本與 npm 別名;fp = 那些腳本的 footprint 再加這一行自己寫出的 repo 路徑(lineFacts);
 * whole = 掃整個 repo 的腳本;unknown = 對不出它讀什麼的指令;changeDriven = 自己依改動挑要跑什麼(BL-291)。
 */
/**
 * 用候選(HEAD)的程式裝「別棵樹」的那一行(BL-340「閘的輸入縮到真的讀的」,0.1.0-beta.167):參考(main)建置(build-reference-artifact;DataTable 三個 job 等它)在候選改了 lock 時跑
 * `node "$GITHUB_WORKSPACE/scripts/gates/static/setup-authority-governance.mjs" --dependencies-only --root=tmp/ref-src …`。
 * 程式本身(import 閉包)是候選的 → 照算;它讀的資料在 --root 那棵樹(main)→ 閉包裡寫的路徑字面(fork 鎖檔、範本鎖檔、整個 scripts/ …)
 * 指的不是候選的檔,不算。實測(fs 追蹤,證據檔 governance/planning/2026-12-15-work-process-evidence-v17.md「閘的輸入縮到它真的讀的」):
 * 這條路在候選裡只讀程式檔(DEPENDENCY_PROGRAM_PATHS),其餘讀 --root、家目錄的 npm 設定與網路。
 * 只收逐字這一種形狀:別的 --root 用法(例 ds-source-harness 的 --root 仍讀候選的建置與夾具)照一般規則(閉包 + 原始碼字面)。
 */
export const FOREIGN_TREE_PROGRAM = /^node "\$GITHUB_WORKSPACE\/scripts\/gates\/static\/setup-authority-governance\.mjs" --dependencies-only --root=tmp\/[\w.-]+(?: --vulnerability-policy=[\w-]+)?$/

/**
 * 閉包看不到、實際會讀的檔(BL-1506;實際跑瀏覽器檢查、逐檔記下它開了什麼,跟這份對照比出來的)。closure = footprint 的 import 閉包。兩種:
 *   1. 程式開了另一支程式:`spawnSync(process.execPath, ['scripts/….mjs'` 逐字寫的、runGateSelftestMeta('scripts/tools/….mjs') 點名的 —— 那一支 import 的檔也要算;
 *   2. 用相對自己的位置讀檔:`new URL('../../x', import.meta.url)`、`resolve(dirname(fileURLToPath(import.meta.url)), '../../x')` —— 不是從 repo 根寫起,PATH_LITERAL 認不得。
 * 只收指名到檔的,不收整個資料夾:資料夾照收會讓只改說明文件也選到它(產品原始碼那些資料夾已由 PRODUCT_INPUTS 選到每個瀏覽器 job)。
 * 組出來的路徑(變數、樣板字串)照樣看不到:量測檔寫明,不當成沒有。
 */
const LAUNCHED = /\b(?:spawn|spawnSync|execFile|execFileSync|fork)\(\s*process\.execPath\s*,\s*\[\s*(?:['"]--['"]\s*,\s*)?['"](scripts\/[\w./-]+\.mjs)['"]/g
const RELATIVE_FILE = /(?:new URL\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*,\s*import\.meta\.url|dirname\(fileURLToPath\(import\.meta\.url\)\)\s*,\s*['"](\.{1,2}\/[^'"]+)['"])/g
const hiddenCache = new Map()
export function hiddenReads(closure) {
  const key = [...closure].sort().join('\n')
  if (hiddenCache.has(key)) return hiddenCache.get(key)
  const known = new Set(closure)
  const more = new Set()
  const paths = new Set()
  const queue = [...closure]
  while (queue.length) {
    const file = queue.pop()
    if (!/^scripts\/.*\.(?:mjs|cjs|js)$/.test(file) || !existsSync(join(ROOT, file))) continue
    const text = codeLinesOf(sourceOf(file))
    const programs = [...text.matchAll(LAUNCHED)].map((m) => m[1])
    if (/^scripts\/tests\/tools\//.test(file)) programs.push(...gateMetaSelftestTargets(text).filter((target) => /^scripts\/(?:tools|gates)\//.test(target)))
    for (const program of programs) for (const f of importClosure(program)) if (!known.has(f) && !more.has(f)) { more.add(f); queue.push(f) }
    for (const m of text.matchAll(RELATIVE_FILE)) {
      const target = relative(ROOT, resolve(dirname(join(ROOT, file)), m[1] ?? m[2]))
      if (trackedSet.has(target)) paths.add(target)
    }
  }
  // 被開起來的那幾支自己寫到的檔(指名到檔的才收)
  if (more.size) for (const path of footprint(more).paths) if (trackedSet.has(path)) paths.add(path)
  const out = { closure: [...more], paths: [...paths] }
  hiddenCache.set(key, out)
  return out
}

/**
 * 還有人點名、現在卻不在的檔(刪掉或改名;BL-1506):import / 開起來的程式 / 相對自己位置讀的檔 / 被開起來的程式寫到的檔。
 * 閉包只收存在的檔,檔一刪,讀它的那條線就跟著消失 —— 刪掉共用程式反而比改它選到更少的 job。這裡把斷掉的那一端留著:
 * 點名它的檔若也改了,那個檔自己在改動清單裡;沒改,就還點名著它 —— 兩種都選得到,不必另外讀舊的那棵樹。
 */
const LOCAL_IMPORT = /(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|\bimport\s+)['"](\.{1,2}\/[^'"]+)['"]/g
const goneCache = new Map()
export function goneReads(files, { launched = [] } = {}) {
  const key = `${[...files].sort().join('\n')}\u0000${[...launched].sort().join('\n')}`
  if (goneCache.has(key)) return goneCache.get(key)
  const gone = new Set()
  const missing = (path) => { if (path && !path.startsWith('..') && !existsSync(join(ROOT, path))) gone.add(path) }
  const named = new Set(launched)
  for (const file of files) {
    if (!existsSync(join(ROOT, file))) { missing(file); continue }
    if (!/\.(?:mjs|cjs|js)$/.test(file) || !statSync(join(ROOT, file)).isFile()) continue
    const text = codeLinesOf(sourceOf(file))
    const at = (target) => relative(ROOT, resolve(dirname(join(ROOT, file)), target.replace(/[?#].*$/, '')))
    for (const m of text.matchAll(LOCAL_IMPORT)) {
      const target = at(m[1])
      if (existsSync(join(ROOT, resolveExtensionless(target)))) continue
      // 不寫副檔名的 require:補得到的那幾種都算
      for (const path of /\.[A-Za-z0-9]+$/.test(target.split('/').pop()) ? [target] : ['.js', '.cjs', '.mjs', '.json', '/index.js'].map((tail) => target + tail)) missing(path)
    }
    for (const m of text.matchAll(LAUNCHED)) missing(m[1])
    for (const m of text.matchAll(RELATIVE_FILE)) missing(at(m[1] ?? m[2]))
    if (/^scripts\/tests\/tools\//.test(file)) for (const target of gateMetaSelftestTargets(text)) missing(target)
    if (named.has(file)) for (const m of scannableSource(text).matchAll(PATH_LITERAL)) if (/\.[A-Za-z0-9]+$/.test(m[1])) missing(m[1])
  }
  goneCache.set(key, gone)
  return gone
}
/** files 裡落在 script 的 import 閉包的那幾個;閉包走一次,不是每個檔各走一次 */
const filesInClosure = (files, script) => {
  if (!files.length) return []
  const closure = importClosure(script)
  return files.filter((f) => closure.has(f))
}
/** import 閉包 + 閉包裡還點名著、已經不在的檔 */
const closureWithGone = (files) => {
  const closure = new Set()
  for (const f of files) importClosure(f, closure)
  return new Set([...closure, ...goneReads(new Set([...files, ...closure]))])
}

const readsCache = new Map()
export function readsOfLine(line, functions = new Set()) {
  const key = `${[...functions].sort().join(',')}\u0000${line}`
  if (readsCache.has(key)) return readsCache.get(key)
  const facts = lineFacts(line, { functions })
  // legacy(scriptsOfCommand)只看正規式、不懂 `cd`:cd 到 repo 外之後跑的 npm 別名 / node 腳本是另一棵樹的程式(lineFacts 記在
  // awayAliases / awayScripts),不從 legacy 收回來 —— 本檔「一行指令逐個判讀」那段寫的「不算候選的檔」原本只在 lineFacts 成立
  //(BL-340「閘的輸入縮到真的讀的」;例 DataTable 參考建置 `(cd tmp/ref-src && npm run build:lib && … npm run build-storybook)` 跑的是 main 的建置腳本,
  // legacy 卻把候選的 gen-llms-txt.mjs 等收進來,它寫的 DS 套件根目錄字面讓改任何 DS 文件都選到那三個 job)。同一行在 repo 裡也跑同名的照收。
  const awayOnly = (alias) => facts.awayAliases.has(alias) && !facts.aliases.has(alias)
  const legacy = scriptsOfCommand(String(line).replace(NPM_RUN, (all, alias) => (awayOnly(alias) ? '' : all)))
  const files = [...new Set([...facts.files, ...legacy.files.filter((f) => facts.files.has(f) || !facts.awayScripts.has(f))])]
  // 共用入口仍要依被呼叫的實際檢查讀取範圍選跑。保留現況檢查與其相依檔。
  for (const file of [...files]) {
    if (!/^scripts\/tests\/gates\/[\w/-]+\.mjs$/.test(file) || !existsSync(join(ROOT, file))) continue
    const text = codeLinesOf(sourceOf(file))
    if (!text.includes('runGateBaseline(') && !line.startsWith('env GOVERNANCE_BROWSER_REQUIRED=1 ')) continue
    for (const gate of gateMetaSelftestTargets(text)) {
      if (/^scripts\/gates\/[\w/-]+\.mjs$/.test(gate) && !files.includes(gate)) files.push(gate)
    }
  }
  // 共用跑法的指令直接點名閘(沒有測試檔):同一條規則 —— 宣告必需瀏覽器的那幾行照閘的讀取範圍選跑;其餘的行只看那支閘的檔本身(這一行寫出的路徑)
  if (line.startsWith('env GOVERNANCE_BROWSER_REQUIRED=1 ')) {
    for (const gate of gateMetaCommandTargets(line)) if (gate.startsWith('scripts/gates/') && !files.includes(gate)) files.push(gate)
  }
  const aliases = [...new Set([...facts.aliases, ...legacy.aliases])]
  const base = footprint(new Set(files))
  const hidden = hiddenReads(base.closure)
  const gone = goneReads(new Set([...files, ...base.closure, ...hidden.closure]), { launched: hidden.closure })
  const foreign = FOREIGN_TREE_PROGRAM.test(String(line).trim())
  const out = {
    files,
    aliases,
    fp: { closure: [...new Set([...base.closure, ...hidden.closure])], paths: [...new Set([...(foreign ? [] : base.paths), ...facts.paths, ...hidden.paths, ...gone])], globs: foreign ? [] : base.globs },
    whole: wholeRepoScripts(files),
    enumerates: enumeratingScripts(files),
    unknown: facts.unknown,
    changeDriven: CHANGE_DRIVEN.some((re) => re.test(line)),
  }
  readsCache.set(key, out)
  return out
}

// ── ci.yml → 步驟 ──────────────────────────────────────────────────────────
// keepPrep:準備步驟(build:lib / build-storybook …)也列、指令不濾 —— 深度稽核讀 CI 結果時那幾條本身就是計畫裡的指令
//(scripts/lib/deep-audit-ci-attestation.mjs;本機 --run 清單不要它們,預設照舊濾掉)
export function ciSteps(doc, { keepPrep = false } = {}) {
  const steps = []
  for (const [jobKey, job] of Object.entries(doc?.jobs ?? {})) {
    const matrix = job?.strategy?.matrix ?? null
    const jobSteps = job?.steps ?? []
    // 瀏覽器閘 job(必需瀏覽器的 lane):閘掃的是建置出來的 story / 原始碼 harness,產品建置輸入(PRODUCT_INPUTS)改了 = 整個 job。
    // buildsStorybook 保留給讀它的人(深度稽核);Verify static 也建 Storybook 但只驗清單,不算瀏覽器 job
    const browser = job?.env?.GOVERNANCE_BROWSER_REQUIRED === '1'
    // BL-499:瀏覽器 job 的建置改在它 needs 的 build-browser-artifact 做一次、經 artifact 取回 —— 「這個 job 的準備」包含它等的 job 的準備步驟
    const upstreamSteps = buildUpstreams(doc, job).flatMap((key) => doc.jobs[key]?.steps ?? [])
    const buildsStorybook = browser && [...upstreamSteps, ...jobSteps].some((s) => /\bnpm run build-storybook\b/.test(s.run ?? ''))
    for (const step of jobSteps) {
      if (typeof step.run !== 'string') continue
      const lines = commandLines(step.run)
      if (!keepPrep && lines.length && lines.every((l) => PREP.some((re) => re.test(l)))) continue
      const commands = keepPrep ? lines : lines.filter((l) => !PREP.some((re) => re.test(l)))
      // workingDirectory / jobEnv / prep 給 --run 用:照 CI 的目錄與環境跑;prep = 這個 job 的準備步驟(本機要先做過)
      const workingDirectory = step['working-directory'] ?? job?.defaults?.run?.['working-directory'] ?? null
      // 前置 = 它等的 job 的準備步驟 + 自己的;artifact 打包 / 還原那兩行不列(本機沒有 artifact,前一段的建置就是它的本機等價)
      const prep = [...new Set([...upstreamSteps, ...jobSteps].flatMap((s) => commandLines(s.run).filter((l) => PREP.some((re) => re.test(l)) && !ARTIFACT_TRANSPORT.test(l))))]
      // 照步驟算(0.1.0-beta.167,判法在 stepPrep):整步都是準備的步驟(它等的 job 的、自己 job 的)= 每一步都要;
      // 夾在檢查步驟裡的準備行(verify-static「Verify the shipped Storybook manifest」的 build-storybook)只給讀得到它產出的那幾行
      const prepLines = (x) => commandLines(x.run).filter((l) => PREP.some((re) => re.test(l)) && !ARTIFACT_TRANSPORT.test(l))
      const wholePrep = (x) => { const all = commandLines(x.run); return all.length > 0 && all.every((l) => PREP.some((re) => re.test(l))) }
      const prepFixed = [...new Set([...upstreamSteps, ...jobSteps.filter(wholePrep)].flatMap(prepLines))]
      const prepEmbedded = [...new Set(jobSteps.filter((x) => typeof x.run === 'string' && !wholePrep(x)).flatMap(prepLines))].filter((l) => !prepFixed.includes(l))
      // 同一個 job 的 uses: 步驟簽出到的資料夾(actions/checkout with.path;例 verify-authority-candidate 的 trusted / candidate):只在 CI 有
      const checkoutDirs = jobSteps.filter((s) => typeof s.uses === 'string' && typeof s.with?.path === 'string').map((s) => ({ dir: s.with.path.replace(/\/+$/, ''), by: `${s.name ?? s.uses}(${s.uses},path: ${s.with.path})` }))
      steps.push({ job: jobKey, jobName: job.name ?? jobKey, matrix, if: step.if ?? null, step: step.name ?? '(沒有名字)', commands, buildsStorybook, browser, functions: shellFunctions(step.run), env: step.env ?? null, jobEnv: job?.env ?? null, workingDirectory, prep, prepFixed, prepEmbedded, checkoutDirs })
    }
  }
  return steps
}

/** shell 結構行(迴圈 / 條件 / 變數設定):這種步驟的行彼此相依,只能整步跑 */
export const SHELL_LINE = (line) => /^(for|do|done|if|then|fi|else|while|case|esac|export|set|echo|test|\[|\]|\{|\})\b/.test(line) || /^[A-Z_][A-Z0-9_]*=/.test(line)
export function plan(files, steps, self = { changedLines: new Set(), changedJobs: new Set(), changedAliases: new Set(), pkgGlobal: false }, { inHookClosure = null } = {}) {
  const global = files.filter((f) => GLOBAL.some((re) => re.test(f)))
  if (self.pkgGlobal) global.push('package.json(scripts 以外的欄位)')
  const productInputs = files.filter((f) => PRODUCT_INPUTS.some((re) => re.test(f)))
  const picked = []
  for (const s of steps) {
    // 整步都要跑的理由(這一步 / 這個 job 在 ci.yml 裡改了、共用設定、瀏覽器 job 遇到產品建置輸入改動、步驟裡有 shell 迴圈)
    const whole = new Set()
    if (self.changedJobs.has(s.job)) whole.add('ci.yml 裡這個 job 的執行環境改了(env / runs-on / container / services)')
    if (global.length) whole.add(`共用設定改了(${global.join(', ')})`)
    if ((s.browser ?? s.buildsStorybook) && productInputs.length) whole.add(`瀏覽器 job 的閘掃建置出來的 story / 原始碼;改到 ${productInputs.length} 個產品原始碼 / 建置設定檔(例 ${productInputs[0]})`)
    // BL-527:--run 照 selectHookSuites 只跑改到的檔引用的 hook 測試;挑的程式本身改了 → 這一步照跑全套(同 selectJobs「選 job 的程式本身改了」)
    const hookSelector = s.commands.some(isHookSuiteLine) ? filesInClosure(files, SELF_PATH) : []
    if (hookSelector.length) whole.add(`${HOOK_SELF_REASON}(${hookSelector.join(', ')})—— 本機照跑 hook 測試全套`)
    // 逐行對:每一行指令自己的腳本 / 別名 / 範圍;只列對得上的那幾行(shell 迴圈那幾步對上任一行就整步列)。
    // shell 結構行(if / for / export / VAR=…)也判(BL-340:以前整行跳過,`export X=$(node scripts/y.mjs)` 的腳本就漏了);只是搬資料的行不產生理由
    const lines = []
    const scriptFiles = new Set()
    const hasShell = s.commands.some(SHELL_LINE)
    for (const line of s.commands) {
      const r = readsOfLine(line, s.functions)
      r.files.forEach((f) => scriptFiles.add(f))
      const why = new Set()
      if (self.changedLines.has(`${s.job}\u0000${line}`)) why.add('ci.yml 裡這一行指令是新的 / 改了(或它用的 matrix 改了)')
      const touchedAliases = r.aliases.filter((a) => self.changedAliases.has(a))
      if (touchedAliases.length) why.add(`package.json 的別名改了:${touchedAliases.join(', ')}`)
      for (const f of files) { const w = footprintHit(f, r.fp); if (w) why.add(w) }
      if (r.whole.length && files.length) why.add(`掃整個 repo(${r.whole.join(', ')} 呼叫 git ls-files 不帶路徑):任何新增 / 改名 / 刪除 / 內容改動都可能影響`)
      if (r.unknown.length) why.add(`這一行有對不出它讀什麼的指令(${r.unknown.slice(0, 2).join(' / ')}),無法精確對應 —— 保守列出`)
      if (files.length && r.changeDriven) why.add('這一行自己依改到的檔挑要跑哪幾支(BL-291)—— 改到任何檔都列,挑選在執行時做')
      // BL-557(cisteps 草稿;0.1.0-beta.167 placement):run-all.sh 的範圍只到 hook 樹;hook 呼叫的 repo 腳本(run-provider-hook.mjs、
      // provider-hook-output-transport.mjs …)單獨改了也要列 —— 執行時 selectHookSuites 照樣只挑引用到它的那幾支
      if (isHookSuiteLine(line) && inHookClosure) for (const f of files) if (inHookClosure(f)) why.add(`${HOOK_CLOSURE_REASON}${f}`)
      if (why.size) lines.push({ line, why: [...why] })
    }
    if (!whole.size && !lines.length) continue
    const commands = whole.size || hasShell ? s.commands : lines.map((l) => l.line)
    const reasons = [...whole, ...new Set(lines.flatMap((l) => l.why))]
    picked.push({ ...s, commands, allCommands: s.commands, scripts: [...scriptFiles], reasons, wholeReasons: [...whole] })
  }
  return { files, global, picked }
}

// ── CI 依改動選 job(BL-340,2026-12-09)──────────────────────────────────────
// 量測(BL-340 evidence):PR 每推一次都跑 ci.yml 全部 87 個 check(產品類瀏覽器 ~76 個 / ~871 機器分鐘),只改待辦 JSON 的推送也整套重跑。
// 做法:ci.yml 的 ci-scope job 先跑 `--scope`,瀏覽器 job 各自 `needs: ci-scope` + `if: <scopeCondition(自己)>`;治理類 job(非瀏覽器)照舊每次都跑。
// 必過的 Verify(fan-in)跑 `--fan-in`:略過的 job 要嘛在 ci-scope 的略過清單而且真的是 skipped(印「依改動略過:理由」),要嘛就得 success。
// 全套的保證不靠約定:push / 手動 一律全套;非草稿 PR 相對 main 依改動(CI 設定改了 / 分類不到 → 全套;ciScopeInputs),略過的 job 要在
// 比較基準 main 那一輪 success —— Full suite 那一格自己讀一次(fullSuiteVerdict),release:auto 合併前自己重算選法再讀一次
//(scripts/lib/ci-full-suite.mjs classifyFullSuite),沒有就把 PR 轉正式觸發合併前那一輪並等。
// job 名字常數與 scopeCondition 住 scripts/lib/ci-job-names.mjs(葉節點、載入不讀檔:發版腳本經 ci-full-suite 用到),這裡 re-export
export { FAN_IN_JOB, FULL_SUITE_JOB, SCOPE_JOB, scopeCondition } from '../../lib/ci-job-names.mjs'
export const SCOPE_MARKER = 'tmp/ci-verified/marker.json'
const SELF_PATH = 'scripts/gates/static/ci-steps-for-changes.mjs'
/** ci.yml 裡接上 ci-scope 的 job:`needs` 含 ci-scope、`if` 逐字等於 scopeCondition(自己) */
export function selectableJobs(doc) {
  return Object.entries(doc?.jobs ?? {})
    .filter(([key, job]) => [job?.needs ?? []].flat().includes(SCOPE_JOB) && job?.if === scopeCondition(key))
    .map(([key]) => key)
}
/** 應該接上 ci-scope 的 job:瀏覽器 job(GOVERNANCE_BROWSER_REQUIRED=1),自己依改動挑的(CHANGE_DRIVEN)除外 —— 它每次都跑、自己挑 */
export function browserJobsToScope(doc) {
  return Object.entries(doc?.jobs ?? {})
    .filter(([, job]) => job?.env?.GOVERNANCE_BROWSER_REQUIRED === '1'
      && !(job.steps ?? []).some((s) => commandLines(s.run).some((l) => CHANGE_DRIVEN.some((re) => re.test(l)))))
    .map(([key]) => key)
}
/** 兩版 ci.yml 比:jobs 以外(on / defaults / env / concurrency / permissions)改了 → top;逐 job 整個定義比 → 改了的 job */
export function workflowChanges(oldDoc, newDoc) {
  const { jobs: a = {}, ...topA } = oldDoc ?? {}
  const { jobs: b = {}, ...topB } = newDoc ?? {}
  return { top: JSON.stringify(topA) !== JSON.stringify(topB), jobs: new Set(Object.keys(b).filter((k) => JSON.stringify(a[k] ?? null) !== JSON.stringify(b[k]))) }
}

/**
 * 改到的檔 → 這次要跑哪些可略過的 job。判讀跟本機清單(plan)同一份:readsOfLine / footprint / PRODUCT_INPUTS / GLOBAL,只是往上收成 job 層。
 * self:{ workflowTop, workflowJobs:Set, changedAliases:Set, pkgGlobal }(ci.yml / package.json 跟上次驗過的版本比);full:呼叫端給的全套理由。
 *
 * 一個可略過的 job 要跑,只要任一成立:
 *   ci.yml 裡這個 job 的定義改了;瀏覽器 job 遇到產品建置輸入(PRODUCT_INPUTS);每一步都經過的 shell 包裝(defaults.run.shell)的程式改了;
 *   它的任一行檢查指令讀的範圍(readsOfLine)含改到的檔、用到的 npm 別名改了、掃整個 repo、或有對不出它讀什麼的指令(保守);
 *   準備步驟(PREP)跑的程式本身(import 閉包)改了 —— 準備步驟的隱含輸入是 lock(GLOBAL)與產品建置輸入,上面已算;
 *   替它建置的上游 job(buildUpstreams;BL-499 起瀏覽器 job 等 build-browser-artifact)的定義改了、或那個 job 的準備步驟跑的程式改了 ——
 *   建置不在自己的步驟裡,改到建置腳本(例 gen-build-info.mjs)仍要選到吃那份建置的 job。
 * 全套(每個可略過的 job 都跑):呼叫端的理由、GLOBAL、package.json 的 scripts 以外欄位、ci.yml 的 jobs 以外或 ci-scope / verify 兩個 job 改了、
 *   選 job 的程式本身改了,以及**分類不到的路徑**:沒有任何一個 job 的任何一行(或準備步驟、shell 包裝)讀到它、也不是 GLOBAL / 產品建置輸入 /
 *   ci.yml / package.json —— 對照表不知道誰會讀它,寧多勿少。
 * draft = 草稿 PR 那一輪:規格檔不當產品建置輸入,瀏覽器 job 只選讀得到它的(browserFootprintHit)。不給 = 照舊全選。
 * 回 { mode: 'full' | 'selective', fullReasons, run, skip: { job: 理由 }, reasons: { job: [理由] }, unclassified, files }
 */
export function selectJobs({ files, doc, self = {}, full = [], draft = false }) {
  const isProduct = (f) => PRODUCT_INPUTS.some((re) => re.test(f)) && !(draft && SPEC_FILE.test(f))
  const jobs = doc?.jobs ?? {}
  // 每個 job 的準備步驟與 shell 包裝多半是同一組程式:同一次選 job 裡(同步跑完,檔不會中途變)只走一次
  const closures = new Map()
  const closureOf = (programs) => {
    const key = programs.join('\n')
    if (!closures.has(key)) closures.set(key, closureWithGone(programs))
    return closures.get(key)
  }
  const selectable = selectableJobs(doc)
  const fullReasons = [...full]
  const globalFiles = files.filter((f) => GLOBAL.some((re) => re.test(f)))
  if (globalFiles.length) fullReasons.push(`共用設定改了(${globalFiles.join(', ')})`)
  if (self.pkgGlobal) fullReasons.push('package.json 的 scripts 以外欄位改了')
  if (self.workflowTop) fullReasons.push('ci.yml 的 jobs 以外(on / defaults / env / concurrency / permissions)改了')
  for (const j of [SCOPE_JOB, FAN_IN_JOB, FULL_SUITE_JOB]) if (self.workflowJobs?.has(j)) fullReasons.push(`ci.yml 的 ${j} job 改了(選 job / 判結果的那一段)`)
  const selector = filesInClosure(files, SELF_PATH)
  if (selector.length) fullReasons.push(`選 job 的程式本身改了(${selector.join(', ')})`)
  const productInputs = files.filter(isProduct)
  const classified = new Set(files.filter((f) => f === CI_WORKFLOW || f === 'package.json' || GLOBAL.some((re) => re.test(f)) || isProduct(f)))
  const reasons = Object.fromEntries(selectable.map((k) => [k, new Set()]))
  for (const [key, job] of Object.entries(jobs)) {
    const add = (why) => { if (reasons[key]) reasons[key].add(why) }
    const hitOf = draft && job?.env?.GOVERNANCE_BROWSER_REQUIRED === '1' ? browserFootprintHit : (f, fp) => { const why = footprintHit(f, fp); return { why, known: Boolean(why) } }
    const shell = job?.defaults?.run?.shell ?? doc?.defaults?.run?.shell ?? null
    const shellClosure = closureOf(shell ? scriptsOfCommand(String(shell).replace('{0}', '')).files : [])
    for (const f of files) if (shellClosure.has(f)) { classified.add(f); add(`每一步都經過的 shell 包裝改了(${f})`) }
    if (self.workflowJobs?.has(key)) add('ci.yml 裡這個 job 的定義改了')
    for (const up of buildUpstreams(doc, job)) {
      if (self.workflowJobs?.has(up)) add(`ci.yml 裡它等的 job ${up} 的定義改了`)
      for (const step of jobs[up]?.steps ?? []) {
        const functions = shellFunctions(step.run)
        for (const line of commandLines(step.run)) {
          if (!PREP.some((re) => re.test(line))) {
            // 不是準備樣式的建置行(build-reference-artifact 的參考建置 / 打包):讀到改到的檔照樣選下游
            const r = readsOfLine(line, functions)
            for (const f of files) { const { why: w, known } = hitOf(f, r.fp); if (known || w) classified.add(f); if (w) add(`它等的 job ${up} 讀 ${f}(${w})`) }
            if (files.length && r.unknown.length) add(`它等的 job ${up} 有一行對不出它讀什麼(${r.unknown[0]})—— 保守選`)
            continue
          }
          const closure = closureOf(scriptsOfCommand(line).files)
          for (const f of files) if (closure.has(f)) { classified.add(f); add(`它等的 job ${up} 的準備步驟的程式改了(${f})`) }
        }
      }
    }
    if (job?.env?.GOVERNANCE_BROWSER_REQUIRED === '1' && productInputs.length) add(`產品原始碼 / 建置設定改了(${productInputs.length} 個,例 ${productInputs[0]})`)
    for (const step of job?.steps ?? []) {
      const functions = shellFunctions(step.run)
      for (const line of commandLines(step.run)) {
        if (PREP.some((re) => re.test(line))) {
          const closure = closureOf(scriptsOfCommand(line).files)
          for (const f of files) if (closure.has(f)) { classified.add(f); add(`準備步驟的程式改了(${f})`) }
          continue
        }
        const r = readsOfLine(line, functions)
        const aliases = r.aliases.filter((a) => self.changedAliases?.has(a))
        if (aliases.length) add(`package.json 的別名改了:${aliases.join(', ')}`)
        for (const f of files) {
          const { why: w, known } = hitOf(f, r.fp)
          if (known || w) classified.add(f)
          if (w) add(`${f}(${w})`)
        }
        if (files.length && r.whole.length) add(`掃整個 repo(${r.whole.join(', ')})`)
        if (files.length && r.unknown.length) add(`有一行對不出它讀什麼(${r.unknown[0]})—— 保守選`)
        if (files.length && r.changeDriven) add('自己依改動挑要跑什麼')
      }
    }
  }
  const unclassified = files.filter((f) => !classified.has(f))
  if (unclassified.length) fullReasons.push(`分類不到的路徑 ${unclassified.length} 個(例 ${unclassified.slice(0, 3).join(', ')}):沒有任何一步寫到它、也不是產品建置輸入 —— 寧多勿少`)
  if (fullReasons.length) return { mode: 'full', fullReasons, run: selectable, skip: {}, reasons: {}, unclassified, files }
  const run = selectable.filter((k) => reasons[k].size)
  const skipWhy = files.length ? `改到的 ${files.length} 個檔都不在這個 job 讀的範圍(例 ${files[0]})` : '跟上次驗過的狀態相比沒有改到任何檔'
  return {
    mode: 'selective',
    fullReasons: [],
    run,
    skip: Object.fromEntries(selectable.filter((k) => !reasons[k].size).map((k) => [k, skipWhy])),
    reasons: Object.fromEntries(run.map((k) => [k, [...reasons[k]]])),
    unclassified: [],
    files,
  }
}

/**
 * 「驗過的狀態」標記(cache,ci.yml verify job 每次都存、ci-scope 取這個 PR 最新的一份):
 *   { version: 2, jobs: { <可略過的 job>: { head, base, run } } } —— 那個 job 上一次**真的跑而且 success** 時的 PR head 與 main(合併 commit 的兩個 parent)。
 * 逐 job 記:一輪裡治理類 job 紅了,瀏覽器 job 綠的那幾個照樣記;某個 job 紅了就拿掉它(下次一定重跑);略過 / 被取消 = 沿用前一筆。
 * 讀不懂的整份當沒有、單筆欄位不對的那筆當沒有(那個 job 跟 main 比)。
 */
export function parseScopeMarker(text) {
  let raw = null
  try { raw = text ? JSON.parse(text) : null } catch { raw = null }
  if (!raw || raw.version !== 2 || !raw.jobs || typeof raw.jobs !== 'object' || Array.isArray(raw.jobs)) return {}
  const oid = /^[0-9a-f]{40}$/
  return Object.fromEntries(Object.entries(raw.jobs)
    .filter(([job, e]) => /^[\w-]+$/.test(job) && e && oid.test(e.head ?? '') && oid.test(e.base ?? ''))
    .map(([job, e]) => [job, { head: e.head, base: e.base, run: e.run == null ? null : String(e.run) }]))
}

/** fan-in 之後的新標記:這一輪 success 的可略過 job 記成這一輪的狀態;failure / timed_out 拿掉;skipped / cancelled 沿用前一筆 */
export function nextScopeMarker({ prior = {}, needs = {}, verified, runId = null }) {
  let run = []
  let skip = {}
  try { run = JSON.parse(needs?.[SCOPE_JOB]?.outputs?.run ?? '[]'); skip = JSON.parse(needs?.[SCOPE_JOB]?.outputs?.skip ?? '{}') } catch { run = []; skip = {} }
  const scoped = new Set([...(Array.isArray(run) ? run : []), ...Object.keys(skip && typeof skip === 'object' ? skip : {})])
  const jobs = {}
  for (const job of scoped) {
    const result = needs?.[job]?.result
    if (result === 'success') jobs[job] = { head: verified.head, base: verified.base, run: runId == null ? null : String(runId) }
    else if (result !== 'failure' && result !== 'timed_out' && prior[job]) jobs[job] = prior[job]
  }
  return { version: 2, jobs }
}

/**
 * CI(ci-scope job)這次要拿哪些改動去選:回 { full: [理由], verified: { head, base } | null, prior: 標記, groups: [{ jobs, files, oldRefs, basis }] }。
 *   不是 pull_request(push 到 main、手動)→ 全套。
 *   PR 不是草稿(BL-578 附加,0.1.0-beta.167)→ 合併前那一輪:跟 main 最新(HEAD^1)比,改到的檔 = 這個 PR 在 main 上的全部改動(premerge: true;
 *   selectForGroups 再把 CI 設定改了的升成全套)。release:auto 判綠時用同一份選法重算、並要略過的 job 在 main 那一輪綠(scripts/lib/ci-full-suite.mjs)。
 *   合併 commit 的 parent 不是兩個 → 全套(不猜)。
 *   草稿 PR:簽出的是合併 commit(HEAD^1 = main 端、HEAD^2 = PR head)。每個可略過的 job 跟**它自己上一次 success 的狀態**比(標記;同一個狀態的併成一組):
 *   改到的檔 = 三份 diff 的聯集 —— PR 端(那時的 head → 這次 head)、main 端(那時的 base → 這次 base)、共同祖先(那時 → 這次);
 *   合併結果的每個檔只由這三個版本決定,三者都沒變的檔合併結果一定沒變,所以略過的 job 沿用它上一次 success 的結果。
 *   沒有標記的 job(第一次推、紅過被拿掉、標記讀不懂、commit 不在、共同祖先不只一個)→ 跟 main 最新比(jobs = null 那一組)。
 * gitRun 可注入(測試)。
 */
export function ciScopeInputs({ event, draft, markerText = null, gitRun = git }) {
  const none = { verified: null, prior: {}, groups: [] }
  if (event !== 'pull_request') return { ...none, full: [`事件 ${event || '(空)'} 一律跑全套(push 到 main / 手動觸發)`] }
  const parents = gitRun('rev-list', '--parents', '-n', '1', 'HEAD').trim().split(/\s+/)
  if (parents.length !== 3) return { ...none, full: ['簽出的不是 PR 的合併 commit,判不出這次改了什麼'] }
  const [, base, head] = parents
  const verified = { head, base }
  const prior = parseScopeMarker(markerText)
  const lines = (...a) => gitRun(...a).split('\n').map((x) => x.trim()).filter(Boolean)
  const diff = (a, b) => splitNulPaths(gitRun('diff', '--name-only', '-z', '--no-renames', a, b))
  // 正式 PR = 合併前 exact head 那一輪(BL-578 附加,0.1.0-beta.167):只跟 main 比(這個 PR 在 main 上的全部改動),不跟上次驗過的狀態比 ——
  // 依改動略過的 job 的等價證據是「main 上那一輪綠」,release:auto 合併前逐個讀回(scripts/lib/ci-full-suite.mjs baseEvidenceVerdict)。
  // CI 設定改了 / 分類不到 / 共用設定 / 選 job 的程式改了 → 全套(selectForGroups premerge)
  if (draft !== 'true') return { full: [], premerge: true, verified, prior, groups: [{ jobs: null, files: diff(base, 'HEAD').sort(), oldRefs: [base], basis: `main 最新 ${base.slice(0, 8)}(合併前:這個 PR 在 main 上的全部改動)` }] }
  const byState = new Map()
  for (const [job, e] of Object.entries(prior)) {
    const key = `${e.head}..${e.base}`
    if (!byState.has(key)) byState.set(key, { ...e, jobs: [] })
    byState.get(key).jobs.push(job)
  }
  const groups = []
  let now = null
  for (const e of byState.values()) {
    try {
      now ??= lines('merge-base', '--all', base, head)
      const before = lines('merge-base', '--all', e.base, e.head)
      if (before.length !== 1 || now.length !== 1) continue
      const files = [...new Set([...diff(e.head, head), ...diff(e.base, base), ...diff(before[0], now[0])])].sort()
      groups.push({ jobs: e.jobs.sort(), files, oldRefs: [e.head, e.base], basis: `這個 job 上次 success 的狀態(PR head ${e.head.slice(0, 8)} 併 main ${e.base.slice(0, 8)}${e.run ? `,run ${e.run}` : ''})` })
    } catch { /* commit 不在(force push 之後)→ 這幾個 job 跟 main 比 */ }
  }
  groups.push({ jobs: null, files: diff(base, 'HEAD').sort(), oldRefs: [base], basis: `main 最新 ${base.slice(0, 8)}(這個 PR 在 main 上的全部改動)` })
  return { full: [], verified, prior, groups }
}

/**
 * 各組各自選(selectJobs 同一份判讀),合成一份:每個可略過的 job 只歸一組(有自己標記的歸那一組,其餘歸 jobs = null 那一組)。
 * selfOf(oldRefs, files) = 那一組的 ci.yml / package.json 自身改動(scopeSelf)。full 有理由(非草稿、非 PR)= 全套。
 * 回的形狀同 selectJobs;skip 的理由寫明跟哪個狀態比。
 */
export function selectForGroups({ groups, doc, selfOf = () => ({}), full = [], premerge = false, readFile = readAt, snapshotRegenerated = () => ({ ok: false, why: '沒有量快照是不是只重生' }) }) {
  const selectable = selectableJobs(doc)
  if (full.length || !groups.length) return selectJobs({ files: [], doc, self: {}, full: full.length ? full : ['沒有可比的改動'] })
  const owned = new Set(groups.flatMap((g) => g.jobs ?? []).filter((j) => selectable.includes(j)))
  const out = { fullReasons: [], run: new Set(), skip: {}, reasons: {}, unclassified: new Set(), files: new Set(), versionOnly: new Set(), regenerated: new Set(), snapshotWhy: null }
  let snapshot = null // 這一版的快照是不是只重生:跟哪一組比都一樣(量的是現在這一版),只量一次
  for (const g of groups) {
    const members = (g.jobs ?? selectable.filter((j) => !owned.has(j))).filter((j) => selectable.includes(j))
    if (!members.length) continue
    // 只有版號同步改到的檔(versionOnlyChange)不算任何 job 的輸入:每個發版 PR 都升版號,不拿掉的話鎖檔一變就全套(規格核對必修 2)
    const versionOnly = g.files.filter((f) => versionOnlyAgainst(f, g.oldRefs ?? [], readFile))
    versionOnly.forEach((f) => out.versionOnly.add(f))
    // 產品範本快照只是照來源重生(snapshotRegenerated;BL-340「產品範本快照不算 job 輸入」)→ 不算任何 job 的輸入,它的來源各自在改動清單裡照自己的規則選
    const snapshotFiles = g.files.filter((f) => PRODUCT_TEMPLATE_SNAPSHOT.test(f) && !versionOnly.includes(f))
    if (snapshotFiles.length) snapshot ??= snapshotRegenerated() ?? { ok: false, why: '量不到' }
    const regenerated = snapshot?.ok ? snapshotFiles : []
    regenerated.forEach((f) => out.regenerated.add(f))
    if (snapshotFiles.length && !snapshot?.ok) out.snapshotWhy = snapshot?.why ?? '量不到'
    const files = g.files.filter((f) => !versionOnly.includes(f) && !regenerated.includes(f))
    // 合併前(premerge):CI 設定(.github/workflows/)改了一律全套 —— 新設定要在合併前驗一次(user 2026-12-15 的範圍:「CI 設定改了就全套」由協調者轉述)
    const workflowFiles = premerge ? files.filter((f) => PREMERGE_FULL.test(f)) : []
    const sel = selectJobs({ files, doc, draft: !premerge, self: selfOf(g.oldRefs, files), full: workflowFiles.length ? [`CI 設定改了(${workflowFiles.slice(0, 3).join(', ')}${workflowFiles.length > 3 ? ` 等 ${workflowFiles.length} 個` : ''})—— 合併前一律全套`] : [] })
    g.files.forEach((f) => out.files.add(f))
    sel.unclassified.forEach((f) => out.unclassified.add(f))
    for (const r of sel.fullReasons) out.fullReasons.push(`跟${g.basis}比:${r}`)
    for (const job of members) {
      if (sel.run.includes(job)) {
        out.run.add(job)
        out.reasons[job] = sel.mode === 'full' ? sel.fullReasons.map((r) => `全套理由:${r}`) : sel.reasons[job]
      } else out.skip[job] = `跟${g.basis}比,${!files.length && (versionOnly.length || regenerated.length) ? `${[versionOnly.length ? `只改了版號同步的欄位(${versionOnly.length} 個檔,例 ${versionOnly[0]})` : '', regenerated.length ? `只重生了產品範本快照(${regenerated.length} 個檔)` : ''].filter(Boolean).join('、')},不算任何 job 的輸入` : sel.skip[job]}`
    }
  }
  const run = selectable.filter((j) => out.run.has(j))
  return { mode: Object.keys(out.skip).length ? (premerge ? 'pre-merge' : 'selective') : 'full', fullReasons: out.fullReasons, run, skip: out.skip, reasons: out.reasons, unclassified: [...out.unclassified], files: [...out.files].sort(), versionOnly: [...out.versionOnly].sort(), regenerated: [...out.regenerated].sort(), snapshotWhy: out.snapshotWhy }
}

/**
 * 版號同步會改的欄位(scripts/generators/sync-version-to-all-manifests.mjs 寫的那幾處,規格核對必修 2,0.1.0-beta.167):
 *   package-lock.json:頂層 version 與 workspace 條目(key 不含 node_modules/,含根條目 "")的 version —— 依賴條目(node_modules/…)的 version 不拿;
 *   任何 package.json:頂層 version;.claude-plugin/plugin.json、marketplace.json:每一層的 version 鍵(外掛清單只描述這個 repo 自己)。
 * 拿掉這些欄位以外,兩邊解析出來的 JSON 逐字相同 = 只改了版號。瀏覽器 job 不讀這些欄位:建置寫進 build-info.json 的 version 沒有任何瀏覽器閘讀
 *(閘只讀 build-info 的 commit,scripts/lib/launch-browser.mjs);產品原始碼不 import 任何 package.json。
 */
const VERSION_SURFACES = [
  { re: /^package-lock\.json$/, strip: (json) => {
    delete json.version
    for (const [key, entry] of Object.entries(json.packages ?? {})) if (!key.includes('node_modules/') && entry && typeof entry === 'object') delete entry.version
  } },
  { re: /(^|\/)package\.json$/, strip: (json) => { delete json.version } },
  { re: /^\.claude-plugin\/(plugin|marketplace)\.json$/, strip: function deep(json) {
    if (!json || typeof json !== 'object') return
    if (!Array.isArray(json)) delete json.version
    for (const value of Object.values(json)) deep(value)
  } },
]

/**
 * 一個檔從 oldText 改成 newText,是不是只改了版號同步的欄位(純函式;VERSION_SURFACES 以外的路徑、任一邊讀不到或解析失敗、
 * 拿掉版號後仍有任何差異 → false,照舊算改到)。兩邊完全相同也算 false(沒改就不在改動清單裡,不需要這條)。
 */
export function versionOnlyChange(path, oldText, newText) {
  const surface = VERSION_SURFACES.find((v) => v.re.test(path))
  if (!surface || typeof oldText !== 'string' || typeof newText !== 'string' || oldText === newText) return false
  let a
  let b
  try { a = JSON.parse(oldText); b = JSON.parse(newText) } catch { return false }
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
  surface.strip(a)
  surface.strip(b)
  return JSON.stringify(a) === JSON.stringify(b)
}

/**
 * 產品範本快照(BL-340「產品範本快照不算 job 輸入」,0.1.0-beta.167;協調者升 ③,依 user 2026-12-15「然後167沒有要改任何畫面，除非bug，所以應該檢查非常快」):
 * packages/design-system/product-template/ 是 scripts/generators/build-product-template-payload.mjs 從 mirror 來源(apps/template、scripts、
 * template/ds-product-template,與 packages/design-system/package.json 的版號)機械產生的 payload,隨 npm 出貨給 qijenchen-ds-init;
 * 每次發版範本 package.json 的 exact 版號一變,它就重生。沒有瀏覽器 job 讀它(逐 job 的程式閉包與建置設定,證據檔
 * governance/planning/2026-12-15-work-process-evidence-v17.md「產品範本快照」),所以「只是照這一版的來源重生」時不算任何 job 的輸入 ——
 * 來源本身的改動各自在改動清單裡,照自己的規則選。
 */
export const PRODUCT_TEMPLATE_SNAPSHOT = /^packages\/design-system\/product-template\//
const SNAPSHOT_EXACT = /^✓ product-template payload 與 buildPublishedTemplateMirror 輸出一致/m

/**
 * 這一版的快照是不是剛好等於產生器照這一版的來源重生的結果(回 { ok, why })。判法不另寫:跑同一支產生器的 --check
 *(重新產生到暫存資料夾,逐項比 manifest 每一列的內容雜湊與權限、每個 blob 的內容雜湊、多出 / 缺少的檔;payloadDrift)。
 * 量的是工作樹:nowRef(本機 --head)跟工作樹的追蹤檔不同 → 量不到這一版,不算。手改快照任何一個檔、產生器跑不起來、
 * 輸出沒有那一行「一致」→ 不算(照舊算改到:產品建置輸入 → 全套)。run 給測試注入(spawnSync 的形狀)。
 */
export function snapshotRegeneratedInWorktree({ nowRef = null, root = ROOT, run = spawnSync } = {}) {
  if (nowRef) {
    const same = run('git', ['diff', '--quiet', nowRef, '--'], { cwd: root, encoding: 'utf8' })
    if (same.status !== 0) return { ok: false, why: `工作樹不是 ${String(nowRef).slice(0, 12)}(快照只能在那一版的工作樹上重生比對)` }
  }
  const r = run(process.execPath, ['scripts/generators/build-product-template-payload.mjs', '--check'], { cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
  if (r.status === 0 && SNAPSHOT_EXACT.test(`${r.stdout ?? ''}`)) return { ok: true, why: null }
  const said = `${r.stderr ?? ''}\n${r.stdout ?? ''}`.split('\n').map((l) => l.trim()).filter((l) => l && !TRUST_SETTINGS_NOISE.test(l)).slice(0, 3).join(' / ').slice(0, 300)
  return { ok: false, why: `產生器 --check 沒說一致(exit ${r.status}):${said || '(沒有輸出)'}` }
}

/** 跟每一個舊版比都只改了版號才算(寧多勿少:沒有舊版可比 / 任一版讀不到 → 不算)。read(ref, path):ref = null 讀現在這一版。 */
function versionOnlyAgainst(path, oldRefs, read) {
  if (!oldRefs.length || !VERSION_SURFACES.some((v) => v.re.test(path))) return false
  const now = read(null, path)
  return oldRefs.every((ref) => versionOnlyChange(path, read(ref, path), now))
}
/** 合併前那一輪改到就全套的路徑:CI 設定(每一支 workflow;ci.yml 的 job 定義改了本來就選到那個 job,這裡更嚴 —— 新設定要整套驗一次) */
export const PREMERGE_FULL = /^\.github\/workflows\//

/**
 * 必過 fan-in 的判定(Verify job 跑 `--fan-in`,needs = `${{ toJSON(needs) }}`)。回 { ok, problems, lines, skipped }。
 *   ci-scope 必須 success、輸出讀得懂(run = 陣列、skip = 物件),兩份清單點名的 job 都在 needs 裡、不重疊;
 *   在略過清單的 job 結果必須正好是 skipped(印「依改動略過:理由」);其餘每個 job 都必須 success —— 沒被點名卻 skipped = 紅(不是名字在就算過)。
 */
export function fanInVerdict(needs) {
  const problems = []
  const lines = []
  const skipped = []
  if (!needs || typeof needs !== 'object' || Array.isArray(needs)) return { ok: false, problems: ['讀不到 needs(不是 JSON 物件)'], lines, skipped }
  const scope = needs[SCOPE_JOB]
  let run = null
  let skip = null
  try { run = JSON.parse(scope?.outputs?.run ?? 'null'); skip = JSON.parse(scope?.outputs?.skip ?? 'null') } catch { run = null; skip = null }
  if (!scope) problems.push(`needs 裡沒有 ${SCOPE_JOB}(不知道該跑哪些 job)`)
  else if (scope.result !== 'success') problems.push(`${SCOPE_JOB} 的結果是 ${scope.result}(不是 success)—— 不知道該跑哪些 job,不放行`)
  else if (!Array.isArray(run) || !skip || typeof skip !== 'object' || Array.isArray(skip)) problems.push(`${SCOPE_JOB} 的輸出讀不懂(run 要是 JSON 陣列、skip 要是 JSON 物件)`)
  const runSet = new Set(Array.isArray(run) ? run : [])
  const skipMap = skip && typeof skip === 'object' && !Array.isArray(skip) ? skip : {}
  for (const k of Object.keys(skipMap)) {
    if (runSet.has(k)) problems.push(`${k} 同時在要跑與略過的清單`)
    if (!Object.hasOwn(needs, k) || k === SCOPE_JOB) problems.push(`略過清單點名 ${k},但它不是這個 fan-in 的上游`)
  }
  for (const k of runSet) if (!Object.hasOwn(needs, k)) problems.push(`要跑的清單點名 ${k},但它不是這個 fan-in 的上游`)
  for (const [job, value] of Object.entries(needs)) {
    if (job === SCOPE_JOB) continue
    const result = value?.result ?? '(沒有結果)'
    if (Object.hasOwn(skipMap, job)) {
      if (result === 'skipped') { skipped.push(job); lines.push(`${job}=skipped(依改動略過:${skipMap[job]})`) }
      else problems.push(`${job} 在依改動略過的清單,結果卻是 ${result}(應該是 skipped)`)
      continue
    }
    lines.push(`${job}=${result}`)
    if (result !== 'success') problems.push(`${job} 的結果是 ${result}(不是 success)`)
  }
  return { ok: problems.length === 0, problems, lines, skipped }
}

/**
 * Full suite 那一格的判定(ci.yml full-suite job 跑 `--full-suite`,needs = verify 的全部上游 + verify,`${{ toJSON(needs) }}`)。
 * 回 { mode, ok, problems, lines }。這個 job 的名字由 ci-scope 的 mode 決定(scripts/lib/ci-full-suite.mjs fullSuiteNameExpression):
 *   mode = selective(草稿 PR 依改動那一輪)→ 名字是「依改動那一輪,不是全套」,release:auto 不拿它當全套;這裡 ok = true(exit 0)只印說明 ——
 *     不能紅:紅了 run 結論變 failure、每個草稿都留紅 X,release:auto 的 rollup 也會看到紅而停。
 *   mode = pre-merge(正式 PR 相對 main 依改動那一輪,BL-578 附加;規格核對必修 1)→ 綠 ⇔ 點名略過的正好 skipped、其餘(含 verify)success,
 *     **而且**略過的每個 job 在比較基準那個 main commit(ci-scope 輸出的 verified-base = 合併 commit 的 HEAD^1,選法真的拿來比的那一個)上
 *     push 那一輪都 completed / success(baseEvidenceVerdict;與 release:auto 同一支)。略過的 job 在 GitHub 上叫什麼由 ci-scope 輸出
 *    (skip-names,expectedCiJobNames + skippableJobs 從同一份 ci.yml 展開;這個 job 不裝依賴、不 parse yaml)。
 *     例外(BL-1506,user 2026-12-30 同意):ci-scope 的 reuse 點名「沿用同一個 PR 更早一輪」的 job,證據是那一輪,不是 main ——
 *     evidence = readReuseEvidence 讀回的結果({ ok, problems });沒給 / 還在跑 / 不是綠 → 紅。
 *     base = readBaseCiEvidence 讀到的那一輪(CLI 用 workflow 的 GITHUB_TOKEN 讀);沒給 / 讀不到 / 還在跑 / 不是綠 / 讀的不是那個 commit → 紅(fail closed)。
 *   其餘(full,或 ci-scope 紅 / 輸出讀不懂 = mode 空字串,名字落到全套那一個)→ 綠 ⇔ ci-scope success、mode = full、
 *     點名略過的清單是空物件、verify success,而且 needs 裡其餘每一個上游都是 success(一個 skipped 都不准 —— 直接量「全套真的跑了而且綠」,
 *     不只信 verify 的結論)。
 */
export function fullSuiteVerdict(needs, { base = null, evidence = null } = {}) {
  const problems = []
  const lines = []
  if (!needs || typeof needs !== 'object' || Array.isArray(needs)) return { mode: null, ok: false, problems: ['讀不到 needs(不是 JSON 物件)'], lines }
  const scope = needs[SCOPE_JOB]
  const mode = scope?.result === 'success' ? scope?.outputs?.mode ?? '' : ''
  if (mode === 'selective') {
    return { mode, ok: true, problems, lines: ['這一輪是草稿 PR 依改動選 job(mode = selective,跟上次驗過的狀態比),不是全套也不是合併前那一輪 —— 這個 job 的名字不是必過檢查;合併前 exact head 仍要有一次合併前那一輪綠(release:auto 把 PR 轉正式觸發)'] }
  }
  let skip = null
  try { skip = JSON.parse(scope?.outputs?.skip ?? 'null') } catch { skip = null }
  if (mode === 'pre-merge') {
    // 合併前依改動(跟 main 比)那一輪:點名略過的必須正好是 skipped,其餘每個上游(含 verify)都 success;
    // 略過的每個 job 在比較基準 main 那一輪 push CI 都要 success(下面 premergeBaseProblems;規格核對必修 1)
    if (!skip || typeof skip !== 'object' || Array.isArray(skip)) problems.push(`${SCOPE_JOB} 的 skip 讀不懂(要是 JSON 物件)`)
    if (!Object.hasOwn(needs, FAN_IN_JOB)) problems.push(`needs 裡沒有 ${FAN_IN_JOB}(必過 fan-in)`)
    const skipMap = skip && typeof skip === 'object' && !Array.isArray(skip) ? skip : {}
    for (const k of Object.keys(skipMap)) if (!Object.hasOwn(needs, k) || k === SCOPE_JOB || k === FAN_IN_JOB) problems.push(`略過清單點名 ${k},但它不是可略過的上游`)
    for (const [job, value] of Object.entries(needs)) {
      if (job === SCOPE_JOB) continue
      const result = value?.result ?? '(沒有結果)'
      if (Object.hasOwn(skipMap, job)) {
        lines.push(`${job}=${result}(相對 main 依改動略過:${skipMap[job]})`)
        if (result !== 'skipped') problems.push(`${job} 在依改動略過的清單,結果卻是 ${result}(應該是 skipped)`)
        continue
      }
      lines.push(`${job}=${result}`)
      if (result !== 'success') problems.push(`${job} 的結果是 ${result}(相對 main 的改動要它跑,要 success)`)
    }
    const reuse = reuseOf(scope?.outputs)
    if (!reuse) problems.push(`${SCOPE_JOB} 的 reuse 讀不懂(要是 JSON 物件)`)
    const reused = Object.keys(reuse ?? {})
    for (const k of reused) if (!Object.hasOwn(skipMap, k)) problems.push(`沿用清單點名 ${k},但它不在略過的清單`)
    if (reused.length) {
      if (evidence?.ok === true) lines.push(`沿用更早一輪的 ${reused.length} 個 job(run ${[...new Set(reused.map((k) => reuse[k]?.runId))].join('、')})逐格都 success = 等價證據`)
      else problems.push(...(evidence?.problems?.length ? evidence.problems : [evidence?.status === 'running' ? REUSE_STILL_RUNNING : '沒有讀回沿用的那一輪']).map((p) => `沿用:${p}`))
    }
    const fromMain = premergeBaseProblems(scope?.outputs ?? {}, Object.keys(skipMap).filter((k) => !reused.includes(k)), base)
    problems.push(...fromMain.problems)
    lines.push(...fromMain.lines)
    return { mode, ok: problems.length === 0, problems, lines }
  }
  if (!scope) problems.push(`needs 裡沒有 ${SCOPE_JOB}(不知道這一輪是不是全套)`)
  else if (scope.result !== 'success') problems.push(`${SCOPE_JOB} 的結果是 ${scope.result}(不是 success)—— 不知道這一輪是不是全套,不放行`)
  else if (mode !== 'full') problems.push(`${SCOPE_JOB} 的 mode 是「${mode}」(要 full 或 pre-merge)`)
  else if (!skip || typeof skip !== 'object' || Array.isArray(skip)) problems.push(`${SCOPE_JOB} 的 skip 讀不懂(要是 JSON 物件)`)
  else if (Object.keys(skip).length) problems.push(`mode = full 卻點名略過 ${Object.keys(skip).length} 個 job(例 ${Object.keys(skip)[0]})—— 全套不得略過任何 job`)
  if (!Object.hasOwn(needs, FAN_IN_JOB)) problems.push(`needs 裡沒有 ${FAN_IN_JOB}(必過 fan-in)`)
  for (const [job, value] of Object.entries(needs)) {
    if (job === SCOPE_JOB) continue
    const result = value?.result ?? '(沒有結果)'
    lines.push(`${job}=${result}`)
    if (result !== 'success') problems.push(`${job} 的結果是 ${result}(全套每一個都要 success${result === 'skipped' ? ';skipped = 這一輪沒跑它,不是全套' : ''})`)
  }
  return { mode, ok: problems.length === 0, problems, lines }
}

export const REUSE_STILL_RUNNING = '沿用的那一輪還沒跑完 —— 它跑完後 ci-round-companion.yml 會重跑這一格,不用重推'
/** ci-scope 輸出的沿用清單;沒有這個輸出 = 沒有沿用({}),讀不懂 = null */
export function reuseOf(outputs) {
  try {
    const value = JSON.parse(outputs?.reuse || '{}')
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null
  } catch { return null }
}

/**
 * 合併前那一輪略過的 job 的等價證據(純函式;fullSuiteVerdict 用):outputs = ci-scope 的輸出(verified-base、skip-names),
 * skipKeys = 點名略過的鍵,base = readBaseCiEvidence 的結果。回 { problems, lines }。沒有略過的 → 不需要證據。
 */
export function premergeBaseProblems(outputs, skipKeys, base) {
  if (!skipKeys.length) return { problems: [], lines: [] }
  const compared = `${outputs['verified-base'] ?? ''}`
  if (!/^[0-9a-f]{40}$/.test(compared)) return { problems: [`${SCOPE_JOB} 沒有輸出比較基準(verified-base「${compared}」)—— 不知道該讀哪個 main commit 的 CI 當略過的 job 的證據`], lines: [] }
  let names = null
  try { names = JSON.parse(outputs['skip-names'] ?? 'null') } catch { names = null }
  const byKey = {}
  for (const key of skipKeys) {
    const list = names && typeof names === 'object' && !Array.isArray(names) ? names[key] : null
    if (!Array.isArray(list) || !list.length || list.some((n) => typeof n !== 'string' || !n)) {
      return { problems: [`${SCOPE_JOB} 的 skip-names 沒有「${key}」在 GitHub 上的名字 —— 對不了 main 那一輪,略過的 job 沒有等價證據`], lines: [] }
    }
    byKey[key] = { names: list }
  }
  if (base?.sha !== compared) return { problems: [`讀到的 main CI 是 ${String(base?.sha ?? '(沒讀)').slice(0, 12)},不是選法比的 main ${compared.slice(0, 12)} —— 略過的 job 沒有等價證據`], lines: [] }
  const verdict = baseEvidenceVerdict({ skippable: { byKey }, skippedKeys: skipKeys, base })
  if (verdict) return { problems: [verdict.detail], lines: [] }
  const count = Object.values(byKey).reduce((n, e) => n + e.names.length, 0)
  return { problems: [], lines: [`依改動略過的 ${skipKeys.length} 個 job(GitHub 上 ${count} 個名字)在 main ${compared.slice(0, 12)} 那一輪 push CI(run ${base.runId})都 success = 等價證據`] }
}

/**
 * 比較基準那一輪還在跑時重讀(--full-suite 合併前那一輪):read() 回 readBaseCiEvidence 的結果;不是 running、或下一次重讀會超過 waitMs → 回這一次的。
 * 為什麼要等:合併 commit 的 HEAD^1 = main 最新,main 剛前進時它那一輪(約 36 分)可能還沒跑完 —— 那是「還沒有裁決」,不等就會指控一個不存在的問題
 *(meta-patterns M32 第四問);等到期仍在跑照 running 回,baseEvidenceVerdict 判紅(不當綠)。now / sleep / log 給測試注入。
 */
export function settleBaseEvidence(read, { waitMs, what = '比較基準 main', pollMs = 30_000, now = Date.now, sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms), log = console.log } = {}) {
  const deadline = now() + waitMs
  for (;;) {
    const base = read()
    if (base?.status !== 'running' || now() + pollMs > deadline) return base
    log(`${what} ${String(base.sha).slice(0, 12)} 那一輪 CI(run ${base.runId})還在跑,${Math.round(pollMs / 1000)} 秒後重讀`)
    sleep(pollMs)
  }
}

/**
 * 合併前那一輪等比較基準 main 那一輪跑完的上限:ci.yml full-suite job 的 timeout-minutes(25,每個 job 的上限)扣掉簽出與裝 Node。
 * main 那一輪實測 36 分(run 49500806794),但這個 job 排在這一輪最後,main 那一輪在這一輪開始前就已經在跑了。
 */
export const FULL_SUITE_BASE_WAIT_MS = 20 * 60_000

/**
 * --full-suite 讀 GitHub API 的傳輸(readBaseCiEvidence 的 transport;同步):workflow 的 GITHUB_TOKEN(ci.yml full-suite job 給 actions: read),
 * token 經標準輸入給 curl(-H @-),不進指令列。回 { ok, code, text }(code 0 = 連線層失敗)。
 */
function ciGitHubTransport(method, path) {
  const api = (process.env.GITHUB_API_URL || 'https://api.github.com').replace(/\/+$/, '')
  const r = spawnSync('curl', ['-sS', '--retry', '3', '--retry-delay', '2', '--retry-connrefused', '--max-time', '30', '-X', method,
    '-H', '@-', '-H', 'Accept: application/vnd.github+json', '-H', 'X-GitHub-Api-Version: 2022-11-28', '-H', 'User-Agent: ci-steps-for-changes',
    '-w', '\n__HTTP_STATUS__:%{http_code}', `${api}/${path}`], { input: `Authorization: Bearer ${process.env.GITHUB_TOKEN}\n`, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  const raw = `${r.stdout ?? ''}`
  const at = raw.lastIndexOf('__HTTP_STATUS__:')
  const code = at >= 0 ? Number(raw.slice(at + 16).trim()) || 0 : 0
  return { code, ok: code >= 200 && code < 300, text: at >= 0 ? raw.slice(0, at).replace(/\n$/, '') : raw }
}

/**
 * --full-suite:合併前那一輪有略過的 job → 讀比較基準 main commit 上 push 的 ci.yml 那一輪(readBaseCiEvidence,與 release:auto 同一支;
 * 規格核對必修 1)。其餘 → null(不需要;fullSuiteVerdict 在 pre-merge 有略過時拿到 null 判紅)。
 */
function readPremergeBase(needs, { waitMs = FULL_SUITE_BASE_WAIT_MS } = {}) {
  const scope = needs?.[SCOPE_JOB]
  if (scope?.result !== 'success' || scope?.outputs?.mode !== 'pre-merge') return null
  let skip = null
  try { skip = JSON.parse(scope.outputs.skip ?? 'null') } catch { skip = null }
  if (!skip || typeof skip !== 'object' || Array.isArray(skip) || !Object.keys(skip).length) return null
  const sha = `${scope.outputs['verified-base'] ?? ''}`
  if (!process.env.GITHUB_TOKEN) return { status: 'unreadable', sha, runId: null, jobs: null, detail: '這個 job 沒有 GITHUB_TOKEN(ci.yml full-suite 那一步的 env)' }
  return settleBaseEvidence(() => readBaseCiEvidence(process.env.GITHUB_REPOSITORY ?? '', sha, CI_WORKFLOW, { transport: ciGitHubTransport }), { waitMs })
}

/** --full-suite:沿用更早一輪的 job → 讀回那一輪(還在跑就每 30 秒重讀,最多等 waitMs)。沒有沿用 → null */
function readReused(needs, { waitMs = FULL_SUITE_BASE_WAIT_MS } = {}) {
  const outputs = needs?.[SCOPE_JOB]?.outputs
  const reuse = reuseOf(outputs)
  if (needs?.[SCOPE_JOB]?.result !== 'success' || outputs?.mode !== 'pre-merge' || !reuse || !Object.keys(reuse).length) return null
  if (!process.env.GITHUB_TOKEN) return { ok: false, status: 'red', problems: ['這個 job 沒有 GITHUB_TOKEN'] }
  let names = null
  try { names = JSON.parse(outputs['skip-names'] ?? 'null') } catch { names = null }
  const read = () => {
    const verdict = readReuseEvidence({ repository: process.env.GITHUB_REPOSITORY ?? '', runId: process.env.GITHUB_RUN_ID ?? '', reuse, names, transport: ciGitHubTransport })
    return { ...verdict, sha: outputs['verified-head'], runId: [...new Set(Object.values(reuse).map((x) => x?.runId))].join('、') }
  }
  return settleBaseEvidence(read, { waitMs, what: '沿用的更早一輪' })
}

/** ci-scope:這一輪要跑的 job 裡,哪些可以沿用同一個 PR 更早一輪的綠(BL-1506)。讀不到、出錯 → 沒有沿用,照跑 */
function planReuse({ sel, doc, yaml, names }) {
  const none = (why) => ({ sel, reuse: {}, lines: [`沿用更早一輪:沒有(${why})`] })
  try {
    if (!process.env.GITHUB_TOKEN) return none('這個 job 沒有 GITHUB_TOKEN')
    const readFile = (ref, path) => readAt(ref, path)
    const compare = (old, base) => {
      const compared = mergedChanges({ base, from: old, to: git('rev-parse', 'HEAD^2').trim(), gitRun: git })
      return compared && { compared, selection: selectionForRound({ selector: { selectForGroups, scopeSelf }, doc, yaml, compared, readFile, snapshotRegenerated: () => snapshotRegeneratedInWorktree({}) }) }
    }
    const { plan } = readReusePlan({ repository: process.env.GITHUB_REPOSITORY ?? '', workflowFile: CI_WORKFLOW.split('/').pop(), runId: process.env.GITHUB_RUN_ID ?? '', names: Object.fromEntries(sel.run.map((k) => [k, names[k]])), transport: ciGitHubTransport, compare })
    const jobs = Object.keys(plan.reuse)
    if (!jobs.length) return none(plan.why)
    const why = (job) => `沿用同一個 PR 更早一輪(run ${plan.reuse[job].runId},head ${plan.reuse[job].head.slice(0, 12)}):跟它只差帳或說明`
    return {
      reuse: plan.reuse,
      sel: { ...sel, mode: 'pre-merge', run: sel.run.filter((k) => !jobs.includes(k)), skip: { ...sel.skip, ...Object.fromEntries(jobs.map((k) => [k, why(k)])) }, reasons: Object.fromEntries(Object.entries(sel.reasons).filter(([k]) => !jobs.includes(k))) },
      lines: [`沿用更早一輪:${jobs.length} 個 job(run ${[...new Set(jobs.map((k) => plan.reuse[k].runId))].join('、')});${plan.pending ? '有的還在跑,放行前等它的結果' : '都已經是綠的'}`, ...Object.entries(plan.run).map(([k, w]) => `  不能沿用 ${k}:${w}`)],
    }
  } catch (error) { return none(`出錯:${String(error?.message ?? error).split('\n')[0]}`) }
}

/** CI 原文指令 → 本機跑法:matrix 變數那一段拿掉(本機不分片,一次跑完同一份判定) */
export function localCommand(line) {
  const local = line.replace(/\s+--shard="?\$\{?SHARD\}?"?/g, '').replace(/\s+--shard=\$\{\{[^}]*\}\}/g, '')
  // npm 別名把參數接在 `--` 後面:分片那一段是唯一的參數時,拿掉後剩下的 `--` 一起拿(`npm run hooks:test -- --shard="$SHARD"` → `npm run hooks:test`)
  return local === line ? line : local.replace(/\s+--$/, '')
}

// ── pre-commit 交給 PR CI 的檢查(BL-742,0.1.0-beta.168)─────────────────────────
// .husky/pre-commit 改到 DataTable 核心檔時,以前在本機跑整支 test:datatable-invariants —— 要跟上 HEAD 的 storybook 建置
//(launch-browser.mjs requireFreshStorybookBuild),提交前改過的檔一定比建置新,等於每筆提交都要重建。照 rules/work-process.md「本機檢查」
//(有 CI → 要瀏覽器的交唯一 PR 的 GitHub CI)改成只提醒。交出去 ≠ 拿掉:precommitHandoffProblems 逐條驗那組指令的每一條,
// 都在 ci.yml 會在 pull_request 上跑的步驟裡,而且依改動選 job(selectJobs)改到每一支觸發檔都會選中那個 job;pre-commit 也不再在本機跑它
//(提醒文字 echo 裡寫到不算)。對照組在 scripts/tests/gates/static/test-ci-steps-for-changes.mjs「(九)pre-commit 交 CI」。
export const PRECOMMIT_HANDOFFS = [
  { hook: '.husky/pre-commit', variable: 'CHANGED_DATATABLE', alias: 'test:datatable-invariants' },
]

/** pre-commit 一行是不是「真的在跑」(註解、echo / printf 的提醒文字不算) */
const hookRunsLine = (line) => { const t = line.trim(); return Boolean(t) && !t.startsWith('#') && !/^(?:echo|printf)\b/.test(t) }

/**
 * 純函式:pre-commit 交給 PR CI 的一組指令,有沒有哪一條在 CI 上消失、或 pre-commit 還在本機跑它。
 * hookText = pre-commit 全文;scripts = package.json scripts;doc = ci.yml;tracked = 已追蹤檔;selectFor(file) = 只改這支檔時的 selectJobs 結果。
 * 回 { problems, files, commands: [{ command, jobs }] }:files = 觸發檔(pre-commit 那一行 grep -E 樣式對到的已追蹤檔),jobs = 改到每一支觸發檔都會跑它的 job
 */
export function precommitHandoffProblems({ handoff, hookText, scripts, doc, tracked, selectFor = (file) => selectJobs({ files: [file], doc }) }) {
  const { hook, variable, alias } = handoff
  const problems = []
  const pattern = hookText.split('\n').find((l) => l.trim().startsWith(`${variable}=`))?.match(/grep -E "([^"]+)"/)?.[1]
  if (!pattern) return { problems: [`${hook} 找不到 ${variable}= 那一行的 grep -E 樣式 —— 觸發檔對不出來,量具拿不到資料`], files: [], commands: [] }
  const trigger = new RegExp(pattern)
  const files = tracked.filter((f) => trigger.test(f))
  if (!files.length) problems.push(`${hook} 的 ${variable} 樣式 ${pattern} 對不到任何已追蹤檔(觸發檔改名或搬家了?)`)
  if (typeof scripts?.[alias] !== 'string') return { problems: [...problems, `package.json scripts 沒有 ${alias}`], files, commands: [] }
  const commands = scripts[alias].split('&&').map((c) => c.trim()).filter(Boolean)
  const selectable = new Set(selectableJobs(doc))
  const selections = new Map(files.map((f) => [f, selectFor(f)]))
  const runsFor = (job, f) => !selectable.has(job) || selections.get(f).mode === 'full' || selections.get(f).run.includes(job)
  const prSteps = ciSteps(doc).filter((s) => runsOnPullRequest(doc, s))
  const aliasLine = new RegExp(`\\bnpm run (?:--silent |-s )?${alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w:-])`)
  const out = []
  for (const command of commands) {
    const hosts = prSteps.filter((s) => s.commands.some((line) => line === command || line.startsWith(`${command} `) || aliasLine.test(line)))
    const jobs = [...new Set(hosts.map((s) => s.job))].filter((job) => files.every((f) => runsFor(job, f)))
    if (!hosts.length) problems.push(`${alias} 的「${command}」在 ci.yml 沒有任何一步在 pull_request 上跑 —— pre-commit 交給 CI 的這一條在 CI 消失了`)
    else if (!jobs.length) {
      const missed = files.filter((f) => !hosts.some((s) => runsFor(s.job, f)))
      problems.push(`${alias} 的「${command}」在 ${[...new Set(hosts.map((s) => s.job))].join('、')} 跑,但只改 ${missed.join('、')} 時依改動選 job 不選它 —— pre-commit 交出去的這一條在那次 PR 不會跑`)
    }
    out.push({ command, jobs })
  }
  const runs = hookText.split('\n').filter(hookRunsLine)
  for (const line of runs) {
    const hit = aliasLine.test(line) ? `npm run ${alias}` : commands.find((c) => line.includes(c))
    if (hit) problems.push(`${hook} 仍在本機跑 ${hit}(「${line.trim()}」)—— 照 rules/work-process.md「本機檢查」要瀏覽器的交 PR CI,只留提醒(BL-742)`)
  }
  return { problems, files, commands: out }
}

// ── --run:照清單在本機實跑(BL-283,2026-12-06)────────────────────────────
// 每一步寫成獨立腳本、各自一個 `bash -eo pipefail` 行程(= ci.yml 預設 shell 的 bash 旗標;ci.yml 經 scripts/gates/static/ci-tail-keep-annotations.mjs --shell 用同一組 -eo pipefail 跑,只多了失敗時補註解),逐步印 OK / FAIL / SKIP 與日誌路徑,
// 最後印失敗數,有失敗 exit 1。這是 work-process.md 第 7 點唯一允許的流程工具,本機照 CI 跑檢查只用這一個入口。
// 為什麼不用 `( set -e …) && echo OK`:bash 規定 && / || 左邊那一段(含子 shell)裡 set -e 不生效 —— 中間一行失敗、最後一行成功就報 OK
//(0.1.0-beta.160 實際踩到:backlog-reconcile 失敗卻報 OK,推上去 CI run 47537436424 紅一輪)。每一步一個獨立的 bash 行程,set -e 一定生效。
// 照 CI 的地方:working-directory(job defaults / 步驟)、job 與步驟 env 的字面值、CI=true(閘在 CI 上比較嚴的分支,本機也走同一條)、
// GITHUB_BASE_REF=main(PR 那一輪的事件環境:跟合併基底比的閘 —— story-layer-drift-invariant.mjs baseCandidates —— 在 CI=true 又沒有它時退回 HEAD^,
// 只比最後一個 commit:一包多個 commit 時,判定改在前一個 commit、宣告改在最後一個 commit 就假紅;0.1.0-beta.162 ci2 收據實測。PR 一律開往 main)。
// 不照的地方:`${{ … }}` 的 env 不帶(本機沒有那個值);matrix 變數那一段照 localCommand 拿掉(本機不分片,一次跑完同一份判定);
// 準備步驟:build:lib / build-storybook 由 runUnits 在第一個要它的步驟前自己跑(AUTO_PREP);裝依賴 / 裝 Chromium 不跑,要先做過(缺了是環境前提 → 沒量到);
// 含「只在 CI」行(CI_ONLY)的步驟整步標 SKIP、列在最後 —— 沒驗 ≠ 過,不算進 OK,也不默默拿掉那幾行跑剩下的。

/** env 裡的字面值(`${{ … }}` 的不帶) */
export const literalEnv = (env) => Object.fromEntries(Object.entries(env ?? {}).filter(([, v]) => !/\$\{\{/.test(String(v))).map(([k, v]) => [k, String(v)]))

/**
 * --package 的分工(work-process.md「本機檢查」):判準、門檻與理由只住 scripts/lib/check-placement.mjs;這裡只算它要的輸入。
 * 取代 v18 第一版寫死的交 CI 名單(hooks-ci-replay / pack-release-candidate / verify-fresh-consumer + 瀏覽器):協調者 2026-12-15 轉 user 原話
 *「會自動合理判準何時該放入 GitHub 何時本機？未來也會自動？」—— 名單換成每一行讀什麼(readsOfLine)與實測秒數。
 */
/** 讀了會跨包的準備產出:Storybook 建置把每一包的 story 編成一份(清單 / llms.txt / 建置資訊),讀它的行的裁決含別包的改動 */
export const WHOLE_TREE_PREP = Object.freeze(['npm run build-storybook'])
/** 共用檔:各包只交草稿、合回時才套(= scripts/gates/static/merge-point.mjs 的 SHARED_DRAFT_FILES;不 import 它免得選 hook 測試的閉包變大,測試逐項比對) */
export const SHARED_DRAFT_INPUTS = Object.freeze(['governance/backlog/items.json', 'packages/design-system/ds-changes.json', 'governance/backlog/goal-coverage.json'])
/**
 * 純函式:一行指令會不會跨包(裁決的輸入超出本包改動)→ 理由或 null。掃整個 repo / 對不出讀什麼 / 讀共用檔 / 讀 Storybook 建置。
 * 錨:0.1.0-beta.166 整合分支 677f4612 的 R1 BL-527(待辦回寫要等草稿合回才套)與 C6(引用指到待辦正本的行號被別包推移)都是讀共用檔的行。
 */
export function lineCross(line, s, opts = {}) {
  return lineCrossKind(line, s, opts)?.why ?? null
}
/** lineCross 的四種理由(合回點只收其中兩種,MERGE_POINT_KINDS) */
export const CROSS_KIND = Object.freeze({ whole: 'whole', unknown: 'unknown', shared: 'shared', prep: 'prep' })
/** 純函式:同 lineCross,另回是哪一種(CROSS_KIND)→ { kind, why } 或 null */
export function lineCrossKind(line, s, { closureOf = null, readText = null } = {}) {
  const r = readsOfLine(line, s.functions ?? new Set())
  // 掃整個 repo = 讀的檔由列 repo 決定(只帶旗標的每一個檔,或開頭萬用字元的那一類檔;.sh 也算 —— check_file_size_budget.sh --check-tree)
  const whole = [...new Set([...r.whole, ...(r.enumerates ?? []).map((e) => (r.whole.includes(e.file) ? e.file : `${e.file} 呼叫 ${e.scan}`))])]
  if (whole.length) return { kind: CROSS_KIND.whole, why: `掃整個 repo(${whole.join(', ')})` }
  if (r.unknown.length) return { kind: CROSS_KIND.unknown, why: `對不出它讀什麼(${r.unknown[0]})` }
  const shared = SHARED_DRAFT_INPUTS.filter((f) => footprintHit(f, r.fp))
  if (shared.length) return { kind: CROSS_KIND.shared, why: `讀共用檔 ${shared.join('、')}(各包只交草稿、合回時才套)` }
  const prep = stepPrep(s, { closureOf, readText, commands: [line] }).filter((l) => WHOLE_TREE_PREP.includes(l))
  if (prep.length) return { kind: CROSS_KIND.prep, why: `讀 ${prep.join('、')} 的產出(每一包的 story 編成一份)` }
  return null
}

/**
 * 合回點(--merge-point;work-process.md「合回點」,0.1.0-beta.168 mpstatic):整合分支上除了改到的檔對應的檢查(plan),
 * 再加每一行「輸入是全庫、本機跑得快」的指令。哪幾行算 = --package 判跨包的同一支 lineCross 裡兩種理由(MERGE_POINT_KINDS):
 * 掃整個 repo、讀共用檔 —— 讀的是現成的原始碼與共用檔,不用建置;「對不出它讀什麼」(tsc / vite / eslint / npm -w test)與
 * 「讀 Storybook 建置」要先建置、跑得慢,照 --package 交 CI。要瀏覽器的步驟、只在 CI 的行、hook 測試全套、有 shell 結構或行間
 * tmp/ 交接的步驟(拆不成一行一個單位)也不收。不另列清單、不寫檢查名。
 * 收進來的行一行一個執行單位(runnerUnits mergePoint;鍵 = stepKey(job, step, mergePointPart(line))),收據逐行記秒數 → 帳本
 * ciCost.local 有逐行樣本(規格核對 mpstatic-review 必修 1 第 1、2 點)。
 * 為什麼:這幾行在包的工作副本上交 PR CI(別包合進整合分支後裁決才定);合回點那一步改到的檔只有衝突解法與兩包都改到的檔,
 * 跨包的連帶效應(A 包改檔讓 B 包引用的「檔:行」位移、出貨檔少一筆帳本、commit 訊息的待辦沒回寫)落在沒改到的檔上,plan 一行都挑不到,
 * 每次要等 CI 紅一輪才看到(0.1.0-beta.168 第 46 輪 2438fe472 R1、5484a24c3 C6(b) 11 處、5f2865fe1 release-notes 3 筆)。
 * 合回點就在整合分支上,(2) 的理由不成立 —— 本機 / GitHub 改照 check-placement 其餘判序分(runnerUnits mergePoint)。
 * 純函式(closureOf / readText 由呼叫端給;沒給 = stepPrep 寧多勿少)。回 plan 同一個形狀,多一欄 wholeRepoLines(加進來的行數)。
 * plan 已挑到的步驟保留原來的行與理由,只把全庫的行併進去;有 shell 結構行的步驟整步(同 plan)。
 */
export const MERGE_POINT_REASON = '合回點:輸入是全庫,裁決在整合分支上才定('
/** 合回點收的兩種 lineCross 理由(讀現成的原始碼 / 共用檔,不用建置) */
export const MERGE_POINT_KINDS = Object.freeze([CROSS_KIND.whole, CROSS_KIND.shared])
/** 合回點一行一個單位時那一行的 part(收據 stepSeconds 的 part → 帳本逐行的鍵) */
export { mergePointPart }
/**
 * 純函式:一行引用的環境變數裡,本機沒有值的那幾個(步驟 / job env 的值是 `${{ … }}` —— matrix、secrets、needs 這類只在 CI 算得出來的;
 * --run 照規則不帶 `${{ … }}` 的 env)→ 變數名陣列。本機跑起來那個變數是空的,不是同一個檢查:例 Hook CI replay 的
 * `--shard="$REPLAY_SHARD"`(REPLAY_SHARD: ${{ matrix.shard }})本機掃整棵樹 1197.8 秒,CI 一格只掃一片(協調者 12-19 判定第 5 點)。
 * 判法只看 ci.yml 的 env 宣告,不手寫變數清單。
 */
export function ciOnlyEnvRefs(line, s) {
  const ciOnly = new Set(Object.entries({ ...(s?.jobEnv ?? {}), ...(s?.env ?? {}) }).filter(([, v]) => /\$\{\{/.test(String(v))).map(([k]) => k))
  return [...new Set([...String(line).matchAll(/\$\{?([A-Za-z_][A-Za-z0-9_]*)\}?/g)].map((m) => m[1]).filter((name) => ciOnly.has(name)))]
}
/**
 * 純函式:這一步哪幾行合回點收(MERGE_POINT_KINDS、非瀏覽器、不是只在 CI 的行、不引用本機沒有值的 CI 環境變數(ciOnlyEnvRefs)、
 * 拆得成一行一個單位、runnerUnits 不會整步 SKIP)。
 * 首紅紀錄裡寫了 localCommand 的行另外收,不看上面那些條件:本機跑的是那一條窄版(例:重播只重播改到的檔、範例清單不建 Storybook),
 * 紀錄裡每一條都是在紅的那個頭單獨跑過的,所以它住在哪一步、那一步有沒有 shell 結構、要不要瀏覽器都不影響它。整行照跑的首紅行,
 * 住在有 shell 結構的步驟時也收 —— 同一個理由:它單獨跑過。
 */
export function mergePointLinesOf(s, commands, { closureOf = null, readText = null, firstRed = new Map() } = {}) {
  const narrowed = commands.filter((line) => firstRed.get(line.trim())?.localCommand)
  const whole = mergePointWholeLines(s, commands, { closureOf, readText, firstRed })
  return narrowed.length ? commands.filter((line) => narrowed.includes(line) || whole.includes(line)) : whole
}
function mergePointWholeLines(s, commands, { closureOf, readText, firstRed }) {
  if (s.browser || s.commands.some(isHookSuiteLine) || tmpPathsOf(s.commands).size > 0) return []
  const alone = s.commands.some(SHELL_LINE)
  // runnerUnits 整步 SKIP 的兩種(env 是只在 CI 有的值 —— 例 fan-in 的 CI_NEEDS: ${{ toJSON(needs) }};讀 uses: 簽出的資料夾):本機跑不了,不收
  if (ciOnlyEnvEntries(s).length) return []
  if ((s.checkoutDirs ?? []).length) return []
  return commands.filter((line) => !CI_ONLY.test(line) && !ciOnlyEnvRefs(line, s).length && !SHELL_LINE(line) && (firstRed.has(line.trim()) || (!alone && MERGE_POINT_KINDS.includes(lineCrossKind(line, s, { closureOf, readText })?.kind))))
}
/** 合回點收的每一行的步驟鍵(check-placement mergePointSelection / 帳本 ciCost.local.seconds 的鍵) */
export const mergePointLineKey = (s, line) => stepKey(s.job, s.step, mergePointPart(line))
/** 合回點收行的那幾步(check-placement mergePointBudget 比對首輪紅的步驟用;Set of stepKey(job, step)) */
export const mergePointSteps = (picked) => new Set((picked ?? []).filter((s) => s.mergePointLines?.length).map((s) => stepKey(s.job, s.step)))
/**
 * 輸入是全庫的行(合回點收的;--package 沒有 mergePointLines,當場算)→ check-placement localFirstSelection 的輸入:whole = ci.yml 那一步(準備行除外)的每一行都收得進來;prep = 那一行要執行器先建的(AUTO_PREP)。
 * steps = 整份 ci.yml 的步驟(ciSteps);picked 的 commands 可能只剩一部分,不能拿來判整步。
 */
export function localFirstLines(picked, steps, opts = {}) {
  const total = new Map(steps.map((s) => [stepKey(s.job, s.step), s.commands.length]))
  return (picked ?? []).flatMap((s) => (s.mergePointLines ?? mergePointLinesOf(s, s.commands, opts)).map((line, _, lines) => {
    const step = stepKey(s.job, s.step)
    // 首紅紀錄寫了 localCommand 的行,本機跑的只是窄版:那一步不算「整步先跑得完」(省下的算不得),也不用前置
    const narrowed = (l) => Boolean(opts.firstRed?.get(l.trim())?.localCommand)
    return { key: mergePointLineKey(s, line), step, command: line, whole: total.get(step) === lines.length && !lines.some(narrowed), prep: narrowed(line) ? [] : stepPrep(s, { ...opts, commands: [line] }).filter((l) => AUTO_PREP.includes(l)) }
  }))
}
/** 純函式:localFirstLines 的行 + 帳本 → 值得先在本機跑哪幾行;省下的只認整步都能先跑的步驟(mergePointBudget saved) */
export const localFirstOf = (lines, measurements, merges, firstRed) => localFirstSelection(lines, measurements, mergePointBudget(merges, new Set(lines.filter((l) => l.whole).map((l) => l.step)), { saved: true }), firstRed)
/** 推送前那一支叫的就是這一種跑法,或只多了日誌 / 收據 / 排隊:全過才留紀錄給它沿用(縮過範圍、換過帳本的那一趟不是同一件事) */
export const isFirstRedRun = (args) => ['--merge-point', '--cheap-static', '--run'].every((flag) => args.includes(flag)) && args.every((arg) => /^--(?:merge-point|cheap-static|run|(?:log-dir|receipt|lock-dir)=.+)$/.test(arg))
export function mergePointPlan(planned, steps, { closureOf = null, readText = null, firstRed = new Map() } = {}) {
  const prior = new Map((planned?.picked ?? []).map((p) => [`${p.job}\u0000${p.step}`, p]))
  const picked = []
  let added = 0
  for (const s of steps) {
    const before = prior.get(`${s.job}\u0000${s.step}`) ?? null
    const had = new Set(before?.commands ?? [])
    const collected = mergePointLinesOf(s, s.commands, { closureOf, readText, firstRed })
    const extra = collected.filter((line) => !had.has(line))
    if (!collected.length) { if (before) picked.push(before); continue }
    added += extra.length
    const keep = new Set([...had, ...extra])
    const commands = s.commands.filter((line) => keep.has(line))
    const scripts = [...new Set([...(before?.scripts ?? []), ...commands.flatMap((line) => readsOfLine(line, s.functions ?? new Set()).files)])]
    const first = lineCross(collected[0], s, { closureOf, readText })
    const reason = `${MERGE_POINT_REASON}${first}${collected.length > 1 ? ` 等 ${collected.length} 行` : ''})`
    picked.push({ ...s, ...(before ?? {}), commands, allCommands: s.commands, scripts, reasons: [...(before?.reasons ?? []), reason], wholeReasons: before?.wholeReasons ?? [], mergePointLines: collected })
  }
  return { ...planned, picked, wholeRepoLines: added }
}
/**
 * 純函式(分工的閘用):這一步在 PR 上會不會跑 —— workflow 有 pull_request 觸發,job / 步驟的 if 沒有限定成別的事件或 ref。
 * 依改動選 job 的條件(ci-scope)算會跑:改到它的時候跑;合併前 exact head 全套由 scripts/lib/ci-full-suite.mjs classifyFullSuite 機器擋。分到 GitHub 的步驟這裡回 false = 兩邊都沒有。
 */
export function runsOnPullRequest(doc, s) {
  const on = doc?.on
  const pr = typeof on === 'string' ? on === 'pull_request' : Array.isArray(on) ? on.includes('pull_request') : Boolean(on && Object.hasOwn(on, 'pull_request'))
  if (!pr) return false
  const conditions = [doc?.jobs?.[s.job]?.if, s.if].filter((c) => c !== undefined && c !== null).map(String)
  return !conditions.some((c) => /github\.event_name\s*==\s*'(?!pull_request')|github\.event_name\s*!=\s*'pull_request'|github\.ref\s*==/.test(c))
}

/** env 值是只在 CI 有的東西(上游 job 結果 needs、runner.temp)→ 這一步本機沒有輸入(同 CI_ONLY 的 $RUNNER_TEMP 那一族) */
export const CI_ONLY_ENV = /\$\{\{\s*(?:toJSON\(\s*needs\s*\)|needs\.|runner\.temp)/
/** 這一步(含 job 層)只在 CI 有值的環境變數。CI_CONTROL_SCOPE 不算:沒有它就是對照組照原文全跑,本機跑得了 */
export const ciOnlyEnvEntries = (s) => Object.entries({ ...(s.jobEnv ?? {}), ...(s.env ?? {}) }).filter(([name, v]) => name !== CONTROL_SCOPE_ENV && CI_ONLY_ENV.test(String(v)))

/**
 * 本機環境前提(BL-385(2);派工環境 = 沙箱 + 捷徑 node_modules 的工作樹,0.1.0-beta.162 ci2 收據三步必紅)。
 * 步驟需要哪個前提由它直接跑的每一支腳本 f(s.scripts)的文字與 f 自己的 import 閉包(footprint([f]).closure)機械判
 *(envPrereqNeeds,純函式;逐支看而不是整步閉包:整步閉包把同一步其他腳本的依賴也算進來,會把照跑得過的步驟誤判);
 * 這台機器的前提成不成立由 probeLocalEnvironment 探一次;兩者交集 → 沒量到,寫「缺什麼、由 CI 判」(envPrereqSkip,純函式;runnerUnits 標 unmeasured)。
 * 前提成立就照跑:SKIP 只看環境,不看步驟的結果,所以前提成立時的真紅照樣是 FAIL。
 */
// (a) 沙箱裡讀系統憑證庫(node:tls 的系統憑證 API)時 node 每張憑證印一行;只認這一句完整格式,別的雜訊不認
// 判準住 scripts/lib/output-summary.mjs(BL-495:摘要略過同一句雜訊,兩邊讀同一條);這裡轉出,舊的 import 路徑照樣可用
export { TRUST_SETTINGS_NOISE }
// 特徵字串用片段拼:本檔自己不得含特徵全文,否則所有 import 本檔的步驟都會被判成需要該前提(0.1.0-beta.162 實測 7 步誤判)
const SYSTEM_CA_READER = ['getCA', 'Certificates'].join('')
export const ENV_PREREQS = Object.freeze({
  'stderr-clean': {
    direct: /assert\.(?:strict)?(?:equal|strictEqual|deepEqual|deepStrictEqual)\(\s*[\w$.?]*\bstderr(?:\.trim\(\))?\s*,\s*(['"`])\1\s*[,)]/,
    // 只有那支腳本的閉包也讀系統憑證庫才會被那一句污染;只斷言 stderr 為空、不讀憑證庫的照跑
    closure: new RegExp(`\\b${SYSTEM_CA_READER}\\b`),
    missing: (file) => `這個環境的子行程讀系統憑證時 stderr 會印「ERROR: failed to copy trust settings of system certificate-…」,而這一步(${file})斷言 stderr 為空`,
  },
  // (b) setup 前置檢查(scripts/setup-governance.mjs)要求 node_modules 是一個實體資料夾
  'real-node-modules': {
    // 那支腳本對工作樹本身(root = process.cwd() / ROOT)跑 setup,且它的閉包含 node_modules 實體資料夾那條檢查;
    // 在臨時資料夾跑 setup 的(test-product-template-init 一類)不算
    direct: new RegExp(`${['runGovernance', 'Setup'].join('')}\\(\\s*\\{\\s*root:\\s*(?:process\\.cwd\\(\\)|ROOT\\b)`),
    closure: new RegExp(['preexisting node_modules', 'must be one real directory'].join(' ')),
    missing: (file) => `工作樹的 node_modules 是捷徑(符號連結),這一步跑 setup 前置檢查(${file};setup 要求 node_modules 是一個實體資料夾)`,
  },
  // (c) 必需瀏覽器的 job 裡,子行程要 lock 對得上的 Playwright 快取(Chromium 與 headless shell 同一 revision)
  'playwright-lock-runtime': {
    closure: /GOVERNANCE_BROWSER_REQUIRED\s*===\s*'1'\s*&&\s*!\s*[\w$.]*playwrightRuntime/,
    browserOnly: true,
    missing: (file) => `Playwright 快取缺與 lock 同 revision 的 Chromium + headless shell(resolveProvisionedPlaywrightRuntime 回 null),這一步(${file})在必需瀏覽器的 job 裡需要它`,
  },
})
/** 一步的指令(npm run 別名遞迴展開)裡寫到的每一支腳本路徑 —— 含 `node --test a b c` 的每一支(scriptsOfCommand 只取第一支) */
export function directScriptsOf(commands, scripts = pkgScripts) {
  const out = new Set()
  const walk = (text, depth) => {
    for (const m of text.matchAll(/(?:^|[\s"'=])((?:\.\/)?(?:scripts|infra|packages|apps)\/[\w./@-]+\.(?:mjs|cjs|js))(?=$|[\s"';)|&])/g)) out.add(normalize(m[1]).replace(/^\.\//, ''))
    if (depth > 6) return
    for (const m of text.matchAll(/\bnpm(?:\s+--?[\w-]+)*\s+run\s+(?:--silent\s+)?([\w:.-]+)/g)) if (typeof scripts[m[1]] === 'string') walk(scripts[m[1]], depth + 1)
  }
  for (const c of commands) walk(c, 0)
  return [...out]
}
/** 純函式:步驟直接跑的腳本 + 每支的閉包與文字 → 需要的前提 [{ key, file }](每個前提只記第一支命中的腳本) */
export function envPrereqNeeds({ scripts, closureOf, readText, browser = false }) {
  const out = []
  for (const [key, prereq] of Object.entries(ENV_PREREQS)) {
    if (prereq.browserOnly && !browser) continue
    const file = scripts.find((f) => (!prereq.direct || prereq.direct.test(readText(f) ?? '')) && closureOf(f).some((g) => prereq.closure.test(readText(g) ?? '')))
    if (file) out.push({ key, file })
  }
  return out
}
/** 純函式:需要的前提 × 這台機器的事實({ [key]: true = 成立 })→ SKIP 理由或 null(事實沒量到 = 不 SKIP,照跑) */
export function envPrereqSkip(needs, facts) {
  const broken = needs.find(({ key }) => facts?.[key] === false)
  return broken ? `環境前提不成立:${ENV_PREREQS[broken.key].missing(broken.file)} —— 由 CI 判` : null
}
/** 純函式:探針的 stderr → 是不是只有那一句環境訊息(空 = 乾淨;有任何別的行 = 不認,當乾淨照跑) */
export const stderrOnlyTrustNoise = (stderr) => {
  const lines = String(stderr ?? '').split('\n').filter((l) => l.trim())
  return lines.length > 0 && lines.every((l) => TRUST_SETTINGS_NOISE.test(l))
}
/** (c) 的預設探針:動態載入(不進任何閉包),回 lock 的 Playwright runtime 或 null */
const loadLockedPlaywrightRuntime = async (root) => (await import(join(root, 'infra/governance/lib/playwright-runtime.mjs'))).resolveProvisionedPlaywrightRuntime({ repoRoot: root, environment: process.env })
/** 探這台機器一次(有副作用:起子行程、讀檔系統)→ facts。探針自己丟錯 = 沒量到 → 該格留 undefined(照跑,不 SKIP);只有量到「沒有」才是 false */
export async function probeLocalEnvironment(root = ROOT, { loadPlaywrightRuntime = loadLockedPlaywrightRuntime } = {}) {
  const probe = spawnSync(process.execPath, ['-e', `require('node:tls').${SYSTEM_CA_READER}?.('system')`], { encoding: 'utf8' })
  let realNodeModules = true
  try { realNodeModules = !lstatSync(join(root, 'node_modules')).isSymbolicLink() } catch { realNodeModules = true }
  let playwrightLockRuntime
  try { playwrightLockRuntime = Boolean(await loadPlaywrightRuntime(root)) } catch { playwrightLockRuntime = undefined }
  return { 'stderr-clean': !stderrOnlyTrustNoise(probe.stderr), 'real-node-modules': realNodeModules, 'playwright-lock-runtime': playwrightLockRuntime }
}
/** 純函式:一格事實 → 印給人看的字(undefined = 沒量到,不是不成立) */
export const envFactLabel = (value) => (value === undefined ? '沒量到(照跑)' : value ? '成立' : '不成立')

// ── hook 測試只跑改到的那幾支(BL-527,0.1.0-beta.166)────────────────────────
// 錨:0.1.0-beta.164 兩位實作者等收據各 4–5 小時 —— --run / --receipt 照 ci.yml 原文跑 hooks-linux「Run the canonical hook test suite」
// (npm run hooks:test = 全套),跟 work-process.md「本機檢查」「hook 測試:只跑改到的那幾支(`npm run hooks:test -- test_x.sh`;改到共用 lib 或
// registrations.json 就跑引用它的),全套只在 CI」相反。--run 遇到這一行改成只跑引用到改到的檔的那幾支(selectHookSuites;runnerUnits 換指令),
// 沒跑的那幾支記成同一步的另一筆 SKIP、進收據的 skippedSteps(沒驗 ≠ 過);跑了哪幾支、各因哪個檔,寫進收據的 hookSuites。
// 全套:這一步不是只因「改到的檔落在 run-all.sh 讀的範圍」列入(ci.yml 這一行 / job 環境 / 別名 / 共用設定 / 選測試的程式本身改了,plan 判);
// runner(run-all.sh)或它用到的檔改了(它跑每一支)。CI 照舊每次跑全套(hooks-linux 不依改動略過)。
export const HOOK_TREE = 'packages/design-system/ds-canonical/hooks'
export const HOOK_SUITE_DIR = `${HOOK_TREE}/tests`
export const HOOK_RUNNER = `${HOOK_SUITE_DIR}/run-all.sh`
/** 本機跑 hook 測試全套的那一行(npm 別名 hooks:test = bash run-all.sh,不帶參數 = 全套;ci.yml 原文經 localCommand 拿掉分片段後等於它,判定用 isHookSuiteLine) */
export const HOOK_SUITE_LINE = 'npm run hooks:test'
/**
 * 純函式:這一行是不是 hook 測試那一行。ci.yml 分片後原文是 `npm run hooks:test -- --shard="$SHARD"`(BL-639,hooks-linux matrix 每格跑一片),
 * 照本機跑法(localCommand 拿掉分片那一段)比 —— 本機不分片,一次跑完同一份判定;選「只跑改到的那幾支」也照這一行。
 */
export const isHookSuiteLine = (line) => localCommand(line) === HOOK_SUITE_LINE
export const HOOK_SELF_REASON = '選 hook 測試的程式本身改了'
/** 全套交 PR CI(work-process.md「本機檢查」:hook 測試「全套只在 CI」;本機 3332.3 秒 vs CI hooks-linux 508 秒,v18 證據檔 §2) */
export const HOOK_FULL_TO_CI = 'hook 測試全套只在 CI(work-process.md「本機檢查」),交 PR CI 判:hooks-linux 每輪照跑全套'
/** 只因改到的檔落在那一行讀的範圍而列入(footprintHit 的三種理由);其餘理由一律全套 */
export const HOOK_CLOSURE_REASON = 'hook 測試的引用閉包含 '
export const FOOTPRINT_REASON = /^(腳本本身或它 import 的 |原始碼寫到的路徑 |原始碼寫到的樣式 |hook 測試的引用閉包含 )/
const EXECUTABLE = /\.(?:sh|bash|py|mjs|cjs|js)$/
const NAME_TOKEN = /[A-Za-z0-9_.-]+/g
/** 組出來的檔名(`claude-transcript-jsonl-$_v.jsonl`):前綴 + 變數 + 後綴 → 符合前後綴的 hook 樹檔都算引用 */
const COMPOSED_NAME = /([A-Za-z0-9_.-]{3,})\$\{?[A-Za-z_]\w*\}?([A-Za-z0-9_.-]*)/g
const REPO_PATH_MENTION = /(?<![A-Za-z0-9_.@-])((?:scripts|infra|packages|governance|apps|template|\.github|generated|docs)\/[A-Za-z0-9_.@/-]*[A-Za-z0-9_@-])/g

/**
 * 純函式:拿掉整行註解(shell / python 的 `#` 行、JS 的 `//` 行與區塊註解的行)。註解裡點名別的 hook 是說明,不是呼叫 ——
 * 2026-12-15 實測:_log-fire.sh(幾乎每支 hook 都 source 它)的註解寫到 check_solo_workflow.sh,不拿掉就變成每支 suite 都引用每支 hook。
 * 行尾註解不拆(# 可能在字串裡;寧可多算引用)。
 */
export function codeLines(file, text) {
  const lines = String(text).split('\n')
  if (!/\.(?:mjs|cjs|js)$/.test(file)) return lines.filter((line) => !line.trim().startsWith('#')).join('\n')
  // 哪裡是註解由 scripts/lib/source-comments.mjs 認:樣板字串裡以 // 或 * 開頭的行是程式(以前被當註解,那幾行寫到的引用看不到,BL-817 同族)
  const code = maskComments(String(text), { path: file }).split('\n')
  return lines.filter((_line, i) => code[i].trim()).join('\n')
}

/**
 * 純函式:一個檔寫到的「引用」—— 只有可執行檔(.sh / .py / .mjs …)會引用別的檔,資料檔(json / md / jsonl)是葉
 *(registrations.json 列了每支 hook,不算「它引用了每支 hook」,否則改一支 hook 就選到所有讀登記表的 suite)。
 * 引用 = 文字裡的 hook 樹檔名(前後不接檔名字元:test_check_x.sh 不算引用 check_x.sh);JS 另加 import 閉包(closureOf)。
 * hook 樹裡的檔另收:組出來的檔名(前後綴)、repo 完整路徑(檔要存在;hook 以 "$ROOT/scripts/x.mjs" 呼叫 repo 腳本)。
 * hook 樹外的腳本不收它寫到的 repo 路徑、不收組出來的檔名:那多半是註解與報告文字,收了會一路連到上千個檔
 *(2026-12-15 實測:run-all.sh → output-summary.mjs 註解 → defense-health.mjs 註解 → gate-reachability-invariant.mjs → 每支 hook,閉包 1108 個檔、
 * 任何改動都變全套)。只寫到資料夾(cp -R hooks/lib、run-provider-hook 依登記表跑)不算引用 —— 那一層由 CI 全套兜底。
 */
export function hookReferences(file, { readText, byName, exists, closureOf = () => [] }) {
  const out = new Set()
  if (!EXECUTABLE.test(file)) return out
  const text = codeLines(file, readText(file) ?? '')
  for (const [token] of text.matchAll(NAME_TOKEN)) for (const f of byName.get(token.replace(/\.+$/, '')) ?? []) out.add(f)
  if (file.startsWith(`${HOOK_TREE}/`)) {
    for (const [, prefix, suffix] of text.matchAll(COMPOSED_NAME)) {
      for (const [name, list] of byName) if (name.length > prefix.length + suffix.length && name.startsWith(prefix) && name.endsWith(suffix)) list.forEach((f) => out.add(f))
    }
    for (const [, path] of text.matchAll(REPO_PATH_MENTION)) { const p = normalize(path); if (exists(p)) out.add(p) }
  }
  if (/\.(?:mjs|cjs|js)$/.test(file)) for (const f of closureOf(file)) out.add(f)
  out.delete(file)
  return out
}

/** 純函式:從一個檔出發的引用閉包(含自己) */
export function referenceClosure(start, refsOf) {
  const seen = new Set([start])
  const queue = [start]
  while (queue.length) for (const g of refsOf(queue.pop())) if (!seen.has(g)) { seen.add(g); queue.push(g) }
  return seen
}

/**
 * 純函式:改到的檔 → 這一步本機跑哪幾支 hook 測試(BL-527)。suites = tests/ 裡的 test_*.sh 檔名;refsOf = 一個檔的引用(hookReferences);
 * fullReasons = 這一步列入的理由裡不是 FOOTPRINT_REASON 的(ci.yml 行 / job 環境 / 別名 / 共用設定 / 選測試的程式本身)。
 * 一支 suite 要跑 ⇔ 它的引用閉包含改到的檔(改到 suite 本身、它跑的 hook、hook 用的共用 lib / registrations.json、再往下的腳本都算);
 * runner(run-all.sh)的閉包含改到的檔 → 全套。回 { mode: 'full' | 'subset' | 'none', reason, ran: [{ suite, because: [檔] }], notRun, total }。
 */
export function selectHookSuites({ files, suites, refsOf, fullReasons = [] }) {
  const total = suites.length
  // runner 自己的程式:它照萬用字元跑每一支,註解裡點名的 suite(例 test_stop_capture_metrics.sh)不是它的相依,不往 suite 走
  const isSuite = (f) => f.startsWith(`${HOOK_SUITE_DIR}/test_`) && f.endsWith('.sh')
  const runnerHit = files.filter((f) => referenceClosure(HOOK_RUNNER, (f2) => [...refsOf(f2)].filter((g) => !isSuite(g))).has(f))
  const full = [...fullReasons]
  if (runnerHit.length) full.push(`hook 測試的 runner(run-all.sh)或它用到的檔改了(${runnerHit.join(', ')})—— 它跑每一支`)
  if (full.length) return { mode: 'full', reason: full.join(';'), ran: suites.map((suite) => ({ suite, because: runnerHit })), notRun: [], total }
  const ran = []
  for (const suite of suites) {
    const closure = referenceClosure(`${HOOK_SUITE_DIR}/${suite}`, refsOf)
    const because = files.filter((f) => closure.has(f))
    if (because.length) ran.push({ suite, because })
  }
  const notRun = suites.filter((s) => !ran.some((r) => r.suite === s))
  if (!ran.length) return { mode: 'none', reason: `改到的 ${files.length} 個檔沒有任何一支 hook 測試引用(例 ${files[0] ?? '(無)'})`, ran, notRun, total }
  return { mode: 'subset', reason: null, ran, notRun, total }
}

/**
 * selectHookSuites 的輸入(讀 repo):suites = tests/ 裡現有的 test_*.sh(= run-all.sh 不帶參數跑的那一組,未追蹤的也算);
 * hook 樹的檔 = 已追蹤的 + 改到而且還在的(新檔);refsOf 逐檔快取。
 */
export function hookSuiteInputs(files, readText, root = ROOT) {
  const exists = (f) => { try { return statSync(join(root, f)).isFile() } catch { return false } }
  const tree = [...new Set([...splitNulPaths(git('ls-files', '-z', '--', HOOK_TREE)), ...files.filter((f) => f.startsWith(`${HOOK_TREE}/`))])].filter((f) => f && exists(f))
  const byName = new Map()
  for (const f of tree) { const name = f.split('/').pop(); if (!byName.has(name)) byName.set(name, []); byName.get(name).push(f) }
  const suites = readdirSync(join(root, HOOK_SUITE_DIR)).filter((n) => /^test_.*\.sh$/.test(n) && exists(`${HOOK_SUITE_DIR}/${n}`)).sort()
  const cache = new Map()
  const refsOf = (f) => {
    if (!cache.has(f)) cache.set(f, hookReferences(f, { readText, byName, exists, closureOf: (x) => importClosure(x) }))
    return cache.get(f)
  }
  return { suites, refsOf }
}

/**
 * plan 的 inHookClosure(BL-557,cisteps 草稿,0.1.0-beta.167 placement):改到的檔在任一支 hook 測試的引用閉包裡(selectHookSuites 用的同一份
 * hookSuiteInputs / referenceClosure —— 列入與執行時挑哪幾支是同一個判法,不會列了卻一支都不挑)。
 */
export function hookClosureOf(files, readText, root = ROOT) {
  const { suites, refsOf } = hookSuiteInputs(files, readText, root)
  const all = new Set()
  for (const suite of suites) for (const f of referenceClosure(`${HOOK_SUITE_DIR}/${suite}`, refsOf)) all.add(f)
  return (f) => all.has(f)
}

/** 步驟腳本寫到的 tmp/ 產物路徑(前一步產出、後一步讀的交接點) */
const TMP_PATH = /(?:^|[\s"'=(])(tmp\/[A-Za-z0-9._-]+)/g
const tmpPathsOf = (commands) => new Set(commands.flatMap((c) => [...c.matchAll(TMP_PATH)].map((m) => m[1])))

/**
 * 夾在檢查步驟裡的準備行 → 它產出、後面的行才讀得到的東西(0.1.0-beta.167 placement)。build-storybook 寫 storybook-static/
 *(gen-ds-story-manifest / gen-build-info 從它重生)、外掛的模組清單(node_modules/.cache/qijenchen-third-party-notices)、
 * 重生 ds-story-manifest.json 與 build-info.json。沒登記產出的準備行 → 照舊每一步都列(寧多勿少)。
 */
export const PREP_OUTPUTS = Object.freeze({
  // read:腳本原始碼(含 import 閉包、叫起來的腳本)寫到就算讀;只有建置才有的(storybook-static/、外掛模組清單、build-info.json)。
  // line:這一步自己的行(含 npm 別名展開)另外認 ds-story-manifest.json —— 它有提交進 repo,腳本讀的是提交版,不必建置;
  // 但同一步緊接在 build-storybook 後面的那一行(git diff --exit-code 比重生的清單)沒建置就是空比 = 假綠
  'npm run build-storybook': { read: /\bstorybook-static\b|qijenchen-third-party-notices|build-info\.json/, line: /\bstorybook-static\b|qijenchen-third-party-notices|build-info\.json|ds-story-manifest\.json/ },
})
const SPAWNED_SCRIPT = /(?:^|[\s"'`=(])((?:scripts|infra|packages|apps)\/[\w./@-]+\.(?:mjs|cjs|js|sh))(?=$|[\s"'`;)|&,])/g
/**
 * 純函式:這幾行(npm 別名展開後的腳本、它們 import 的、原始碼裡寫到路徑而會被叫起來的腳本,遞迴)有沒有讀 outputs(PREP_OUTPUTS 一格)。
 * 判法是原始碼文字(含註解)寫到產出的路徑就算讀 —— 寧多勿少:多判 = 那一行交 CI(CI 照跑),少判 = 本機沒建置就跑出假紅 / 假綠。
 * 讀不到原始碼的腳本當成「有讀」。
 */
export function stepReads(commands, outputs, { closureOf, readText, scripts = pkgScripts }) {
  if (commands.some((c) => outputs.line.test(c))) return true
  const expanded = []
  const walk = (text, depth) => { expanded.push(text); if (depth > 6) return; for (const m of text.matchAll(/\bnpm(?:\s+--?[\w-]+)*\s+run\s+(?:--silent\s+)?([\w:.-]+)/g)) if (typeof scripts[m[1]] === 'string') walk(scripts[m[1]], depth + 1) }
  for (const c of commands) walk(c, 0)
  if (expanded.some((c) => outputs.line.test(c))) return true
  const queue = directScriptsOf(commands, scripts)
  const seen = new Set()
  while (queue.length) {
    const f = queue.shift()
    if (seen.has(f)) continue
    seen.add(f)
    for (const g of closureOf(f)) {
      const text = readText(g)
      if (text == null) return true
      if (outputs.read.test(text)) return true
      if (/\.(?:mjs|cjs|js|sh)$/.test(g)) for (const m of text.matchAll(SPAWNED_SCRIPT)) if (!seen.has(m[1])) queue.push(m[1])
    }
  }
  return false
}
/** 純函式:這一行展開 npm 別名後的指令文字(別名只改參數也算改)+ 直接執行的腳本路徑與內容(不含它們 import 的)的指紋 */
export function lineFingerprint(line, { readText, scripts = pkgScripts }) {
  const hash = createHash('sha256')
  const expand = (text, depth) => { hash.update(`${text}\0`); if (depth > 6) return; for (const m of text.matchAll(/\bnpm(?:\s+--?[\w-]+)*\s+run\s+(?:--silent\s+)?([\w:.-]+)/g)) if (typeof scripts[m[1]] === 'string') expand(scripts[m[1]], depth + 1) }
  expand(line, 0)
  for (const f of directScriptsOf([line], scripts).sort()) hash.update(`${f}\0${readText(f) ?? ''}\0`)
  return hash.digest('hex').slice(0, 12)
}
/** 純函式:「不讀 Storybook」是對某一版腳本實測的 —— 指紋對不上就拿掉那一格(照舊建),stale 回給呼叫端印出來 */
export function checkedFirstRed(firstRed, opts) {
  const stale = []
  const map = new Map([...firstRed].map(([line, row]) => {
    if (!row.noStorybook) return [line, row]
    const now = lineFingerprint(line, opts)
    if (now === row.scriptHash) return [line, row]
    stale.push({ line, now })
    return [line, { ...row, noStorybook: false }]
  }))
  return { map, stale }
}
/**
 * 純函式:一步(或它的幾行)本機要先做好的準備 = 整步都是準備的(prepFixed,每一行都要)+ 夾在檢查步驟裡、這幾行讀得到它產出的。
 * 沒有 closureOf / readText(判不了)、沒有 prepFixed / prepEmbedded(舊形狀)、或準備行沒登記產出 → 照舊列(寧多勿少);順序照 s.prep。
 * firstRed:這幾行全部實測過不讀 Storybook(noStorybook)→ 原始碼只是寫到路徑,不建(BL-1021)。
 */
export function stepPrep(s, { closureOf = null, readText = null, commands = s.commands, firstRed = new Map() } = {}) {
  if (!Array.isArray(s.prepFixed) || !Array.isArray(s.prepEmbedded)) return s.prep ?? []
  const keep = new Set(s.prepFixed)
  // 實測過不讀 Storybook 的行不拿去問「要不要建」;其餘行照原始碼判
  const unproven = commands.filter((c) => !firstRed.get(c.trim())?.noStorybook)
  for (const line of s.prepEmbedded) {
    const outputs = PREP_OUTPUTS[line]
    const asked = line === 'npm run build-storybook' ? unproven : commands
    if (!asked.length) continue
    if (!outputs || !closureOf || !readText || stepReads(asked, outputs, { closureOf, readText })) keep.add(line)
  }
  return (s.prep ?? []).filter((l) => keep.has(l))
}
/** 判 GitHub 的那一筆 SKIP 理由的開頭(兩種分工各一個;印出的「交 PR CI N 筆」照它數) */
export const PACKAGE_TO_CI = '交 PR CI(--package):'
export const MERGE_POINT_TO_CI = '交 PR CI(--merge-point):'
/** --merge-point --cheap-static:沒有收行的那幾筆交 CI 的理由(印出的「交 PR CI N 筆」照 MERGE_POINT_TO_CI 數) */
export const CHEAP_ONLY_WHY = '--cheap-static 只先跑划算的全庫靜態:這一筆不是(改到的檔對應的檢查、hook replay、瀏覽器照舊交 CI)'
/** plan 選出的步驟 → 執行單位(純函式:不碰檔案系統、不跑東西)。skip 有值 = 這一步不跑,理由寫在 skip。
 *  同一個 job 裡,前一步因只在 CI 而沒跑、它寫到的 tmp/<名> 後一步也讀 → 後一步一起 skip(0.1.0-beta.162 ci2 收據實測:
 *  「Build the reference (main) Storybook」只在 CI,沒跑;接著的比例閘讀 tmp/ref-storybook,本機照跑必紅在「沒有 iframe.html」——
 *  那是缺前置,不是判定;記成 SKIP 列在最後,沒驗 ≠ 過)。 */
export function runnerUnits(picked, { envFacts = null, closureOf = null, readText = null, hookSelection = null, packageOnly = false, mergePoint = false, measurements = null, mergePointPlacement = null, cheapPlacement = null, cheapOnly = false, firstRed = new Map() } = {}) {
  // 分工(check-placement):--package(包的工作副本)與 --merge-point(整合分支的合回點)都照實測判本機 / GitHub;
  // 兩者只差在 mergePointPlan 收的那幾行(mergePointLines)—— --package 判跨包交 CI,合回點裁決已定、一行一個單位照其餘判序。
  // 其餘(整步重跑、hook 全套、對不出讀什麼、讀 Storybook 建置的行)兩種模式一樣照 --package 交 CI
  // --package 的全庫行裡,照實測算得划算的(cheapPlacement = check-placement localFirstSelection 的 placement,
  // CLI 整份算好傳進來 —— 省多少、花多少是跨步驟算的,不能一步一步判)不再因跨包交 CI,一行一個單位在包收據本機跑;
  // cheapOnly(--merge-point --cheap-static)= 合回點只先跑划算的全庫靜態檢查,其餘一律交 CI
  const placed = packageOnly || mergePoint
  const cheapGate = cheapOnly && mergePoint && Boolean(measurements?.ciReadable)
  const skippedOutputs = new Map() // job → Map(tmp 路徑 → 產出它的步驟名)
  // 首紅紀錄寫了 localCommand 的行:本機跑那條窄版,自成一個單位,不受所在步驟的瀏覽器 / 環境前提影響(mergePointLinesOf 說明);其餘照原本的步驟判
  const narrowOf = (s, line) => (mergePoint && s.mergePointLines?.includes(line) ? firstRed.get(line.trim())?.localCommand ?? null : null)
  // 窄版要先建的(localPrep)也寫在紀錄裡,由執行器建一次、後面共用:沒建過的副本裡範例清單列不出來,推送前會卡在「沒量到」。收據與步驟名都標「窄版」,秒數記在自己的鍵;整條另列一筆 SKIP —— 窄版過了 ≠ 整條過了
  const narrowUnits = picked.flatMap((s) => s.commands.filter((line) => narrowOf(s, line)).flatMap((line) => {
    const verdict = mergePointPlacement?.get(mergePointLineKey(s, line)) ?? { place: GITHUB, why: '合回點:這一行不在逐行判定裡(沒有算到)—— 交 CI' }
    const whole = { job: s.job, jobName: s.jobName, step: `${s.step}(${mergePointPart(line)})`, ciStep: s.step, part: mergePointPart(line), cwd: s.workingDirectory ?? null, env: { CI: 'true', GITHUB_BASE_REF: 'main' }, prep: [], script: `${localCommand(line)}\n` }
    if (verdict.place !== LOCAL) return [{ ...whole, skip: `${MERGE_POINT_TO_CI}${verdict.why}` }]
    const part = narrowPart(line)
    return [
      { ...whole, step: `${s.step}(${part}:${narrowOf(s, line)})`, part, mustMeasure: true, prep: firstRed.get(line.trim()).localPrep ?? [], script: `${narrowOf(s, line)}\n`, skip: null },
      { ...whole, skip: `${MERGE_POINT_TO_CI}本機只跑了窄版(${narrowOf(s, line)}),整條由 CI 判` },
    ]
  }))
  const others = picked.map((s) => (s.commands.some((line) => narrowOf(s, line)) ? { ...s, commands: s.commands.filter((line) => !narrowOf(s, line)), mergePointLines: s.mergePointLines.filter((line) => !narrowOf(s, line)) } : s)).filter((s) => s.commands.length)
  const units = others.flatMap((s) => {
    const ciOnly = s.commands.filter((c) => CI_ONLY.test(c))
    const upstream = skippedOutputs.get(s.job) ?? new Map()
    const needs = [...tmpPathsOf(s.commands)].find((p) => upstream.has(p))
    // uses: 步驟簽出的資料夾(trusted / candidate …)本機沒有:讀到它的步驟 SKIP(同 tmp/ 交接點那一族,M10 同族全修)
    const checkout = (s.checkoutDirs ?? []).find(({ dir }) => s.commands.some((c) => new RegExp(`(?:^|[\\s"'=(])${dir.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:/|\\s|$)`).test(c)))
    const ciEnv = ciOnlyEnvEntries(s)[0]
    const envSkip = envFacts && closureOf ? envPrereqSkip(envPrereqNeeds({ scripts: directScriptsOf(s.commands), closureOf, readText, browser: Boolean(s.browser) }), envFacts) : null
    const skip = ciOnly.length
      ? `含只在 CI 的行(${ciOnly[0]}${ciOnly.length > 1 ? ` 等 ${ciOnly.length} 行` : ''})`
      : needs ? `讀 ${needs},它由同一個 job 只在 CI 跑的前一步「${upstream.get(needs)}」產出(本機沒跑)`
      : ciEnv ? `env ${ciEnv[0]} 是只在 CI 有的值(${ciEnv[1]})`
      : checkout ? `讀 ${checkout.dir}/,它由同一個 job 的 uses: 步驟「${checkout.by}」簽出,只在 CI 有`
      : envSkip ? envSkip
      : null
    // 只有確定 CI 能接手時，才可把 CI 專用簽出、變數或上游輸出當作正常分工。
    const unmeasured = Boolean(skip) && (skip === envSkip || measurements?.ciReadable === false)
    if (skip) {
      if (!skippedOutputs.has(s.job)) skippedOutputs.set(s.job, new Map())
      for (const p of tmpPathsOf(s.commands)) if (!skippedOutputs.get(s.job).has(p)) skippedOutputs.get(s.job).set(p, s.step)
    }
    const key = stepKey(s.job, s.step)
    // --package / --merge-point:每一筆照 check-placement 判本機 / GitHub(有可讀回的 CI 才能交接，否則全部本機，量不到要明列)。
    // 拆成幾筆時各用收據記秒數的那個鍵(本包的 = 這一步的鍵、跨包的 part cross、hook 全套 part full),實測才對得上
    const place = (input, k = key) => classifyStep({ key: k, ...input }, measurements)
    const toCi = (why) => `${mergePoint ? MERGE_POINT_TO_CI : PACKAGE_TO_CI}${why}`
    const unit = {
      job: s.job,
      jobName: s.jobName,
      step: s.step,
      ciStep: s.step,
      cwd: s.workingDirectory ?? null,
      env: { CI: 'true', GITHUB_BASE_REF: 'main', ...literalEnv(s.jobEnv), ...literalEnv(s.env) },
      prep: stepPrep(s, { closureOf, readText }),
      script: `${s.commands.map(localCommand).join('\n')}\n`,
      skip,
      ...(unmeasured ? { unmeasured: true } : {}),
    }
    if (skip) return [unit]
    // --cheap-static:沒有收行的步驟(改到的檔對應的檢查、瀏覽器、hook replay)整步交 CI
    if (cheapGate && !s.mergePointLines?.length) return [{ ...unit, skip: toCi(CHEAP_ONLY_WHY) }]
    if (placed && s.browser) {
      const verdict = place({ ciOnly: '要瀏覽器(GOVERNANCE_BROWSER_REQUIRED)' })
      if (verdict.place === GITHUB) return [{ ...unit, skip: toCi(verdict.why) }]
    }
    // 合回點:mergePointPlan 收的行一行一個單位(鍵帶那一行,收據逐行記秒數),本機 / GitHub 照 check-placement mergePointSelection
    //(整組預算 B;CLI 算好整份傳進來 —— B 是跨步驟的累加,不能一步一步判);沒傳就照沒有預算判(沒有逐行樣本 → GitHub)。其餘行照 --package 拆本包 / 跨包
    if (mergePoint && s.mergePointLines?.length) {
      const selection = mergePointPlacement ?? mergePointSelection(s.mergePointLines.map((line) => ({ key: mergePointLineKey(s, line) })), measurements, null)
      const collected = new Set(s.mergePointLines)
      const piece = (commands, extra) => ({ ...unit, ...extra, prep: stepPrep(s, { closureOf, readText, commands, firstRed }), mustMeasure: commands.some((c) => firstRed.has(c.trim())), script: `${commands.map(localCommand).join('\n')}\n` })
      const decide = (p, verdict) => (verdict.place === LOCAL ? p : { ...p, skip: toCi(verdict.why) })
      const rest = s.commands.filter((line) => !collected.has(line))
      const stepCross = s.wholeReasons?.length ? `整步要跑:${s.wholeReasons[0]}` : null
      const restCross = rest.filter((line) => lineCross(line, s, { closureOf, readText }))
      const own = rest.filter((line) => !restCross.includes(line))
      const cheapOnlyVerdict = { place: GITHUB, why: CHEAP_ONLY_WHY }
      return [
        ...(own.length ? [decide(piece(own, { step: `${s.step}(本包的 ${own.length} 行)` }), cheapGate ? cheapOnlyVerdict : place({ crossPackage: stepCross }))] : []),
        ...(restCross.length ? [decide(piece(restCross, { step: `${s.step}(跨包的 ${restCross.length} 行)`, part: 'cross' }), cheapGate ? cheapOnlyVerdict : place({ crossPackage: stepCross ?? lineCross(restCross[0], s, { closureOf, readText }) }, stepKey(s.job, s.step, 'cross')))] : []),
        ...s.mergePointLines.map((line) => decide(piece([line], { step: `${s.step}(${mergePointPart(line)})`, part: mergePointPart(line) }), selection.get(mergePointLineKey(s, line)) ?? { place: GITHUB, why: '合回點:這一行不在逐行判定裡(沒有算到)—— 交 CI' })),
      ]
    }
    // --package 的全庫靜態檢查 —— 合回點收的那種行(mergePointLinesOf:掃整個 repo / 讀共用檔、本機跑得了、拆得成一行一個單位)
    // 照實測算得划算的(cheapPlacement 判 LOCAL;check-placement localFirstSelection),一行一個單位在包收據本機跑:
    // 本包自己讓它紅的那一份在包的 HEAD 就量得到(0.1.0-beta.168 兩面對照 5 支有 4 支在包的 HEAD 就紅)。鍵 = 合回點逐行鍵(收據的秒數就是
    // 下一次的逐行樣本);其餘行照原判序(遞迴、同一套選項)。不划算 / 量不到的照舊判跨包交 PR CI(沒量到 ≠ 划算)
    if (packageOnly && !mergePoint && measurements?.ciReadable && cheapPlacement) {
      const verdictOf = (line) => cheapPlacement.get(mergePointLineKey(s, line)) ?? null
      const cheapLines = mergePointLinesOf(s, s.commands, { closureOf, readText }).filter((line) => verdictOf(line)?.place === LOCAL)
      if (cheapLines.length) {
        const rest = s.commands.filter((line) => !cheapLines.includes(line))
        const lineUnits = cheapLines.map((line) => ({ ...unit, step: `${s.step}(${mergePointPart(line)})`, part: mergePointPart(line), prep: stepPrep(s, { closureOf, readText, commands: [line] }), script: `${localCommand(line)}\n`, placeWhy: verdictOf(line).why }))
        const restUnits = rest.length ? runnerUnits([{ ...s, commands: rest }], { envFacts, closureOf, readText, hookSelection, packageOnly, mergePoint, measurements, mergePointPlacement, cheapPlacement: null, cheapOnly }).map(({ index, ...u }) => u) : []
        return [...lineUnits, ...restUnits]
      }
    }
    // BL-527:hook 測試那一行只跑改到的檔引用的那幾支;其餘記成同一步的另一筆 SKIP(沒驗 ≠ 過)
    if (hookSelection && s.commands.some(isHookSuiteLine)) return hookUnits(s, unit, { hookSelection, packageOnly: placed, place, toCi, noCi: measurements?.ciReadable === false })
    // 一行一行判跨包(lineCross);行彼此獨立(沒有 shell 結構行、沒有行間 tmp/ 交接)才拆成「本包的」與「跨包的」兩筆,否則整步一起判。
    // 兩種模式都拆,收據的逐步秒數才對得上同一個鍵(本包的那筆 = 這一步的鍵;跨包的那筆記 part「cross」= 另一個鍵,--package 不看它的秒數)
    const cross = new Map(s.commands.map((line) => [line, lineCross(line, s, { closureOf, readText })]))
    const stepCross = s.wholeReasons?.length ? `整步要跑:${s.wholeReasons[0]}` : null
    const together = s.commands.some(SHELL_LINE) || tmpPathsOf(s.commands).size > 0
    const crossLines = s.commands.filter((line) => cross.get(line))
    if (together || stepCross || !crossLines.length || crossLines.length === s.commands.length) {
      if (!placed) return [unit]
      const why = stepCross ?? (crossLines.length ? cross.get(crossLines[0]) : null)
      const verdict = place({ crossPackage: why })
      return [verdict.place === LOCAL ? unit : { ...unit, skip: toCi(verdict.why) }]
    }
    const own = s.commands.filter((line) => !cross.get(line))
    const piece = (commands, extra) => ({ ...unit, ...extra, prep: stepPrep(s, { closureOf, readText, commands }), script: `${commands.map(localCommand).join('\n')}\n` })
    const ownVerdict = placed ? place({}) : { place: LOCAL }
    const crossVerdict = placed ? place({ crossPackage: cross.get(crossLines[0]) }) : { place: LOCAL }
    return [
      piece(own, { step: `${s.step}(本包的 ${own.length} 行)`, ...(ownVerdict.place === LOCAL ? {} : { skip: toCi(ownVerdict.why) }) }),
      piece(crossLines, { step: `${s.step}(跨包的 ${crossLines.length} 行)`, part: 'cross', ...(crossVerdict.place === LOCAL ? {} : { skip: toCi(crossVerdict.why) }) }),
    ]
  })
  return [...narrowUnits, ...units].map((u, i) => ({ index: i + 1, ...u }))
}

/** hook 測試那一步的執行單位(runnerUnits 用):只跑改到的檔引用的那幾支;全套在 --package 算跨包(每一支都跑 = 輸入超出本包改動) */
function hookUnits(s, unit, { hookSelection, packageOnly, place, toCi, noCi }) {
  const reasons = s.reasons ?? []
  const sel = hookSelection(noCi ? [...reasons, NO_CI_REASON] : reasons)
  const hookSuites = { mode: sel.mode, reason: sel.reason, ran: sel.ran, notRun: sel.notRun, total: sel.total }
  const withSuites = (list) => `${s.commands.map((c) => (isHookSuiteLine(c) ? `${HOOK_SUITE_LINE} -- ${list.join(' ')}` : c)).map(localCommand).join('\n')}\n`
  const rest = `本機沒跑:改到的檔沒有引用這 ${sel.notRun.length} 支 hook 測試;照 work-process.md「本機檢查」本機只跑改到的那幾支、全套只在 CI(名單在收據 hookSuites.notRun)`
  if (sel.mode === 'full') {
    const full = { ...unit, step: `${s.step}(全套 ${sel.total} 支)`, part: 'full', hookSuites }
    const verdict = packageOnly ? place({ crossPackage: `${sel.reason} —— 要全套` }) : { place: LOCAL }
    return [verdict.place === LOCAL ? full : { ...full, skip: `${sel.reason} —— 要全套;${HOOK_FULL_TO_CI}(${verdict.why})` }]
  }
  if (sel.mode === 'none') return [{ ...unit, step: `${s.step}(0 / ${sel.total} 支)`, script: withSuites(sel.notRun), skip: `${sel.reason};${rest}`, hookSuites }]
  const ranVerdict = packageOnly ? place({}) : { place: LOCAL }
  return [
    { ...unit, step: `${s.step}(本機只跑改到的檔引用的 ${sel.ran.length} / ${sel.total} 支)`, script: withSuites(sel.ran.map((r) => r.suite)), hookSuites, ...(ranVerdict.place === LOCAL ? {} : { skip: toCi(ranVerdict.why) }) },
    { ...unit, step: `${s.step}(其餘 ${sel.notRun.length} 支)`, script: withSuites(sel.notRun), skip: rest },
  ]
}

// ── 本機重檢查排隊與高負載判讀(BL-580,0.1.0-beta.167 placement)────────────────────────
// 錨:0.1.0-beta.166 一台 8 核心機器同時壓 7 個代理加收據(負載 40–150),有時間上限的檢查逾時誤紅、cisteps 第五趟收據跑了約 5 小時;
// 協調者當天改成兩把鎖(收據一把、其他超過 1 分鐘的檢查一把)排隊。規則與數值只住 work-process.md「本機檢查」,這裡的常數對回那一句。
// @value-source: packages/design-system/ds-canonical/rules/work-process.md 「負載超過核心數 2 倍時的逾時記成沒量到」
export const HIGH_LOAD_FACTOR = 2
export const HIGH_LOAD_TIMEOUT_LABEL = '高負載逾時,低負載單格重跑再判'
/** 逾時的樣子:被 SIGTERM / SIGKILL 收掉,或日誌寫了逾時(Node 子行程 ETIMEDOUT、測試框架的 timed out / timeout of、本 repo 閘的「逾時」) */
export const TIMEOUT_SIGNATURE = /\bETIMEDOUT\b|\btimed out\b|\btimeout of \d|逾時/i
/** 純函式:這一步跑的期間(開始、結束取樣)有沒有超過核心數 HIGH_LOAD_FACTOR 倍 */
export const isHighLoad = (range, cores) => range.some((x) => x > HIGH_LOAD_FACTOR * cores)
/** 純函式:失敗是不是逾時造成的 */
export const timedOut = (exit, log) => /^signal:SIG(?:TERM|KILL)$/.test(String(exit)) || TIMEOUT_SIGNATURE.test(String(log))

// ── 量不到 ≠ 紅(holistic-review-167 C2;work-process.md「本機檢查」「量不到 ≠ 通過」)──────────────────────────
// 錨:0.1.0-beta.167 第二波 cites 收據紅 5 格、codemod 紅 1 格,沒有一格是產品裁決 —— 缺 build:lib / build-storybook 的產出(3 格)、
// 沙箱裡 npm 寫不進家目錄快取(1 格)、高負載逾時(1 格);每包各寫 localChecksWaiver 放行。改成:前置由執行器自己跑(AUTO_PREP),
// 其餘儀器失效記成「沒量到」(UNMEASURED)—— 不算過、不算紅;有可讀回的 CI → 交 CI 量,沒有 → exit 2 明列給人看(M37 第八種形狀)。
/** 執行器自己跑的前置(建置產出;單步需要時跑一次、整張收據共用)。裝依賴 / 裝 Chromium 不在內:那是改環境,缺了是環境前提(ENV_PREREQS) */
export const AUTO_PREP = Object.freeze(['npm run build:lib', 'npm run build-storybook'])
/**
 * 失敗日誌最後 INSTRUMENT_TAIL 行(不含 ✓ 開頭的通過行)出現這些 = 儀器量不到(本 repo 閘的 INSTRUMENT-FAIL / MISSING-BUILD、缺建置、連不出去、瀏覽器起不來、npm 快取寫不進、
 * hook 測試的暫存區建不出來)。最後一型(BL-583):packages/design-system/ds-canonical/hooks/tests/run-all.sh 開跑前先試 `mktemp -d`(TMPDIR_PROBE)、
 * 摘要模式再建一次日誌資料夾(SUITE_LOG_DIR),建不出來就印「mktemp -d is unusable」整輪不跑 —— 一支 suite 都沒跑,不是 hook 的裁決。
 * 錨:沙箱裡 macOS 的 /usr/bin/mktemp 不帶 template 時先用 confstr(_CS_DARWIN_USER_TEMP_DIR)(/var/folders/…,沙箱不准寫),
 * TMPDIR 只是它的退路(man mktemp「-t prefix」那段),所以帶 TMPDIR=<可寫的資料夾> 也一樣失敗;0.1.0-beta.168 包 semver 收據因此 fails=1。
 */
export const INSTRUMENT_SIGNATURE = /INSTRUMENT-FAIL|MISSING-BUILD|先跑 `?npm run (?:build:lib|build-storybook)|getaddrinfo (?:ENOTFOUND|EAI_AGAIN)|CONNECT tunnel failed|npm error code E(?:NOTFOUND|AI_AGAIN|CONNREFUSED|CONNRESET)|browserType\.launch|Executable doesn't exist at|Failed to launch the browser process|\.npm\/_cacache|mktemp -d is unusable/
export const INSTRUMENT_TAIL = 30
/** 純函式:一步失敗是不是儀器量不到(回理由;不是 = null)。同一份日誌裡還有別的紅行 = 有裁決,照紅(scripts/lib/product-red-lines.mjs)。highLoad = 跑的期間負載超過核心數 HIGH_LOAD_FACTOR 倍 */
export function instrumentFailure(exit, log, { highLoad = false } = {}) {
  const verdicts = (notMeasured) => productRedLines(log, { notMeasured }).length > 0
  if (highLoad && timedOut(exit, log) && !verdicts(TIMEOUT_SIGNATURE)) return HIGH_LOAD_TIMEOUT_LABEL
  const tail = String(log).split('\n').filter((line) => !/^\s*(?:✓|ok \d)/.test(line)).slice(-INSTRUMENT_TAIL)
  const hit = tail.find((line) => INSTRUMENT_SIGNATURE.test(line))
  return hit && !verdicts(INSTRUMENT_SIGNATURE) ? `儀器量不到:${hit.trim().slice(0, 160)}` : null
}
/**
 * 號主還活著嗎(0.1.0-beta.168 wp21;work-process.md「本機檢查」重檢查排隊):`kill -0 <pid>` 成功 = 活著;EPERM(行程在、只是不准送訊號 ——
 * 沙箱裡別的代理的行程就是這樣)也算活著;只有 ESRCH(沒有這個行程)算死。其餘錯誤判不了,當活著(不清)。kill 可注入(測試)。
 */
export function ticketOwnerAlive(pid, { kill = (p) => process.kill(p, 0) } = {}) {
  try { kill(pid); return true } catch (err) { return err?.code !== 'ESRCH' }
}
/** 號名 → 號主 pid:<秒數>-<名字>-<pid>(本工具寫 <秒數>-ci-steps-<pid>;別的代理照同一格式手寫)。最後一段不是數字(例 1797669310-bl724)= null(判不了,不清) */
export const ticketPid = (ticket) => { const m = /^\d+-.+-(\d+)$/.exec(String(ticket)); return m ? Number(m[1]) : null }
/**
 * 本工具自己取的號(acquireLock 寫的 <秒數>-ci-steps-<pid>):pid 是排隊加執行全程都活著的那支行程,kill -0 回 ESRCH 才真的代表號主不在。
 * 手寫號(<秒數>-<名字>-<pid>)常在一次 Bash 呼叫裡用 `$$` 取號 —— 那個 shell 馬上結束,持號的代理卻還在排隊或正在跑(wp21 規格核對必修 1,
 * 現場 check.q 的 tbar-cal 號 pid 早已不在、鎖是它後來才拿的):pid 不在 ≠ 持號人放棄了(M37),所以手寫號只提醒、不清。
 */
export const TOOL_TICKET = /^\d+-ci-steps-\d+$/
export const isToolTicket = (ticket) => TOOL_TICKET.test(String(ticket))
/**
 * 清掉死掉的號(純粹靠注入):queue 裡**本工具取的號**(isToolTicket)、號主 pid 的 alive 回 false 的 rmdir 掉(自己的號除外)。
 * 手寫號的 pid 不在只印一次提醒(warned 跨輪記著)、不清號、不碰鎖 —— 判不了持號人還在不在,回報協調者。
 * 號主拿著鎖時號排第一(拿到鎖的條件);排第一的死號被自己清掉、而且清之前鎖就在、清之後還是同一個鎖(statLock 回的識別相同)
 * → 那把鎖是死掉的號主留下的,一起 rmdir(只有清掉那張號的那一個行程會做,兩個行程同時清不會互拆)。回清掉的號名。
 * 錨:0.1.0-beta.168 號主死了、號還留在 check.q / receipt.q,後面的人一直排不到(協調者 12-19 實測)。
 */
export function reapDeadTickets(queue, lock, { self = null, list, rmdir, alive = (p) => ticketOwnerAlive(p), statLock = () => null, print = console.log, warned = new Set() } = {}) {
  const names = [...list(queue)].sort()
  const reaped = []
  for (const ticket of names) {
    if (ticket === self) continue
    const owner = ticketPid(ticket)
    if (owner === null || alive(owner)) continue
    if (!isToolTicket(ticket)) {
      if (!warned.has(ticket)) { warned.add(ticket); print(`NOTE ${ticket}:號主 pid ${owner} 不在了,可能是手寫號用了臨時 shell 的 pid —— 不清號、不碰鎖,回報協調者(work-process.md「本機檢查」)`) }
      continue
    }
    const lockBefore = ticket === names[0] ? statLock() : null
    try { rmdir(join(queue, ticket)) } catch { continue }  // 別的行程先清了:不碰鎖
    reaped.push(ticket)
    print(`REAP ${ticket}:號主 pid ${owner} 不在了(kill -0 回 ESRCH),清掉這張號(work-process.md「本機檢查」)`)
    if (lockBefore !== null && statLock() === lockBefore) {
      try { rmdir(lock); print(`REAP ${lock}:死掉的號主排第一、鎖還是它拿的那一把 —— 一起還`) } catch {}
    }
  }
  return reaped
}
/**
 * 拿收據鎖,先到先拿(協調者 2026-12-15 22:10 起的排號:單純每分鐘試 mkdir 不公平,一包等 check 鎖 70 分鐘、每次被別包搶先)。
 * 先在 <dir>/<name>.q/ 拿一個號(資料夾,名字 = 秒數-ci-steps-<pid>,只拿一次),號碼排第一而且 mkdir <dir>/<name> 成功才算拿到;
 * 否則每 waitMs 再看一次。拿到回 release(冪等;鎖與號都 rmdir 還,不論成敗)。每看一次先清死號(reapDeadTickets:只清本工具取的號、號主 kill -0 回 ESRCH;
 * EPERM 算活著;手寫號只提醒一次);號主活著的鎖超過 staleMinutes 沒還只印出來、不拆 —— 還在跑的是誰的工作,這支程式不判(協調者判)。
 * 純粹靠注入:mkdir / rmdir / list / mtimeMs / sleep / now / print / alive / statLock 都可換,測試不碰真的鎖與行程。
 */
export function acquireLock(dir, name, { mkdir = (d) => mkdirSync(d), rmdir = (d) => rmdirSync(d), list = (d) => readdirSync(d), mtimeMs = (d) => statSync(d).mtimeMs, sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms), now = Date.now, print = console.log, waitMs = 20_000, staleMinutes = 120, pid = process.pid, alive = (p) => ticketOwnerAlive(p), statLock = (d) => { try { const st = statSync(d); return `${st.dev}:${st.ino}:${st.birthtimeMs}` } catch { return null } } } = {}) {
  const lock = join(dir, name)
  const queue = join(dir, `${name}.q`)
  mkdirSync(queue, { recursive: true })
  const number = `${Math.floor(now() / 1000)}-ci-steps-${pid}`
  const ticket = join(queue, number)
  mkdir(ticket)
  let waited = 0
  let warnedStale = false
  const warned = new Set()
  for (;;) {
    reapDeadTickets(queue, lock, { self: number, list, rmdir, alive, statLock: () => statLock(lock), print, warned })
    const first = [...list(queue)].sort()[0]
    if (first === number) { try { mkdir(lock); break } catch (err) { if (err?.code !== 'EEXIST') { try { rmdir(ticket) } catch {} throw err } } }
    let heldMin = null
    try { heldMin = Math.floor((now() - mtimeMs(lock)) / 60_000) } catch {}
    if (waited === 0) print(`WAIT ${name} 鎖排號 ${number}(排在 ${first} 之後${heldMin === null ? '' : `;鎖已拿著 ${heldMin} 分`})—— 每 ${waitMs / 1000} 秒再看(work-process.md「本機檢查」)`)
    if (heldMin !== null && heldMin >= staleMinutes && !warnedStale) { warnedStale = true; print(`WAIT ${name} 鎖超過 ${staleMinutes} 分沒還:不拆,回報協調者(${lock})`) }
    sleep(waitMs)
    waited += waitMs
  }
  if (waited) print(`GOT  ${name} 鎖(等了 ${Math.round(waited / 60_000)} 分)`)
  let held = true
  return () => { if (!held) return; held = false; try { rmdir(lock) } catch {} try { rmdir(ticket) } catch {} }
}

/**
 * 逐一實跑執行單位;回每一步的結果(status = OK / FAIL / SKIP)。log 與腳本都寫在 logDir(每步 <序號>.sh / <序號>.log)。
 * fingerprint(BL-575,0.1.0-beta.167):回「這次驗的是哪一份內容」的字串(HEAD + 追蹤檔未提交改動;main 用 treeFingerprint)。
 * 每步跑完比一次,跟開跑時不同 = 跑的期間有人改了檔或換了 commit,後面的結果驗的不是同一份內容 —— 剩下的步驟不跑、記 SKIP,
 * 回傳的 changedMidRun 讓收據記成 dirty(merge-point 拒收)。錨:0.1.0-beta.166 install 包第五趟收據跑在實作者同時在改檔的工作樹上,
 * 後段結果作廢、約 80 分鐘白跑(協調者 2026-12-15 通知)—— 提早停,省下的是後面那段白跑。
 * rerunAtBase(BL-745):(unit) → 同一筆在包基底重跑的 { exit, log }(量不到 = null)。只問 --package 的「全庫行」:它讀整個 repo,
 * 整合分支基底本來就紅時每一包都會紅。基底也紅、而且這一包沒有多出失敗行 → 記 BASE_RED「基底已紅、沿用」,照印、不算這一包的紅;
 * 基底綠、量不到、或多出基底沒有的失敗行 → 照舊 FAIL。
 */
export function runUnits(units, { logDir, root = ROOT, rerunAtBase = null, baseEnv = process.env, print = console.log, fingerprint = null, load = () => loadavg()[0], cores = cpus().length, autoPrep = AUTO_PREP } = {}) {
  mkdirSync(logDir, { recursive: true })
  const results = []
  // 沙箱的家目錄不可寫:npm 快取沒指定就放暫存區(npm pack / install 那幾步;CI 照預設)
  const env0 = baseEnv.npm_config_cache ? baseEnv : { ...baseEnv, npm_config_cache: join(tmpdir(), 'npm-cache') }
  let frozen = fingerprint ? fingerprint() : null
  let changedMidRun = null
  const prepRuns = []
  const prepFailed = new Map() // 前置指令 → 日誌路徑
  for (const unit of units) {
    let u = changedMidRun && !unit.skip ? { ...unit, skip: `工作樹在第 ${changedMidRun} 步跑完時跟開跑時不同(有人改了檔或換了 commit)—— 後面驗的不是同一份內容,不跑;在凍結的 commit 上重跑收據` } : unit
    // 前置:這一步要的建置產出這張收據還沒建 → 先建一次(AUTO_PREP 的順序);建失敗 → 這一步沒量到
    if (!u.skip) {
      for (const command of autoPrep.filter((c) => (u.prep ?? []).includes(c) && !prepRuns.some((r) => r.command === c))) {
        const prepLog = join(logDir, `prep-${prepRuns.length + 1}.log`)
        const started = Date.now()
        const fd = openSync(prepLog, 'w')
        let pr
        try { pr = spawnSync('bash', ['-eo', 'pipefail', '-c', command], { cwd: root, env: env0, stdio: ['ignore', fd, fd] }) } finally { closeSync(fd) }
        const status = pr.status === 0 ? 'OK' : 'FAIL'
        prepRuns.push({ command, status, seconds: Number(((Date.now() - started) / 1000).toFixed(1)), logPath: prepLog })
        print(`PREP ${command}:${status}(${prepRuns.at(-1).seconds}s)日誌:${prepLog}`)
        if (status === 'FAIL') prepFailed.set(command, prepLog)
        // 建置會重生幾個進版控的產出(ds-story-manifest.json、llms*.txt):凍結點移到前置之後 —— 比對的是「commit + 前置」,之後誰改檔照樣停
        else if (fingerprint) frozen = fingerprint()
      }
      const failedPrep = (u.prep ?? []).find((c) => prepFailed.has(c))
      if (failedPrep) u = { ...u, skip: `前置 ${failedPrep} 失敗(日誌 ${prepFailed.get(failedPrep)})—— 這一步量不到`, unmeasured: true }
    }
    const tag = String(u.index).padStart(3, '0')
    const scriptPath = join(logDir, `${tag}.sh`)
    const logPath = join(logDir, `${tag}.log`)
    const label = `[${u.index}/${units.length}] ${u.jobName} › ${u.step}`
    writeFileSync(scriptPath, `# ${u.jobName} › ${u.step}\n${u.script}`)
    if (u.skip) {
      const status = u.unmeasured ? 'UNMEASURED' : 'SKIP'
      writeFileSync(logPath, `${status}:${u.skip}\n`)
      print(`${status === 'SKIP' ? 'SKIP' : '沒量到'} ${label} —— ${u.skip}`)
      results.push({ ...u, status, exit: null, seconds: 0, logPath, scriptPath, ...(u.unmeasured ? { why: u.skip } : {}) })
      continue
    }
    const started = Date.now()
    const loadStart = load()
    const fd = openSync(logPath, 'w')
    let r
    try {
      // '--' 在腳本路徑之前:bash 不再把後面當選項(harness-source-inventory 的 POSIX 分隔規則)
      r = spawnSync('bash', ['-eo', 'pipefail', '--', scriptPath], { cwd: u.cwd ? join(root, u.cwd) : root, env: { ...env0, ...u.env }, stdio: ['ignore', fd, fd] })
    } finally {
      closeSync(fd)
    }
    const seconds = Number(((Date.now() - started) / 1000).toFixed(1))
    const exit = r.error ? `spawn-error:${r.error.code ?? r.error.message}` : (r.status ?? `signal:${r.signal}`)
    const loadRange = [loadStart, load()].map((x) => Number(x.toFixed(1)))
    const highLoad = isHighLoad(loadRange, cores)
    const why = exit === 0 ? null : instrumentFailure(exit, readFileSync(logPath, 'utf8'), { highLoad })
    let status = exit === 0 ? 'OK' : why ? 'UNMEASURED' : 'FAIL'
    const atBase = status === 'FAIL' && rerunAtBase && isWholeRepoLine(u) && !u.prep?.length ? rerunAtBase({ ...u, scriptPath }) : null
    if (atBase?.exit) {
      const added = addedFailureLines(readFileSync(logPath, 'utf8'), atBase.log)
      if (!added.length) status = 'BASE_RED'
      else print(`基底也紅,但這一包多出 ${added.length} 行失敗,照算這一包的紅:${added.slice(0, 3).join(' / ')}`)
    }
    const loadNote = highLoad ? `;負載 ${loadRange.join('→')} / ${cores} 核` : ''
    print(`${{ OK: 'OK  ', FAIL: 'FAIL', UNMEASURED: '沒量到', BASE_RED: '基底已紅、沿用' }[status]} ${label}(${seconds}s,exit ${exit}${loadNote})${why ? `【${why}】` : ''}日誌:${logPath}`)
    if (status !== 'OK') {
      // BL-495:印失敗行與其段落 + 最後幾行(scripts/lib/output-summary.mjs),不是只印最後 5 行 —— 違規清單、stack 常在最後 5 行之前;全文在 logPath
      for (const line of formatSummary(readFileSync(logPath, 'utf8'), { path: logPath })) print(`       │ ${line}`)
    }
    results.push({ ...u, status, exit, seconds, logPath, scriptPath, ...(status === 'BASE_RED' ? { baseExit: atBase.exit } : {}), ...(highLoad ? { load: loadRange, cores } : {}), ...(why ? { why } : {}) })
    if (frozen !== null && !changedMidRun && fingerprint() !== frozen) {
      changedMidRun = u.index
      print(`STOP 工作樹在第 ${u.index} 步跑完時跟開跑時不同 —— 剩下的步驟不跑(這張收據記成 dirty,交件會被拒收)`)
    }
  }
  results.changedMidRun = changedMidRun
  results.prepRuns = prepRuns
  return results
}
/**
 * 這次驗的內容:HEAD + 追蹤檔未提交改動 + 沒被忽略的未追蹤檔(路徑與內容)的雜湊;runUnits 的 fingerprint 預設。
 * 未追蹤檔也算(0.1.0-beta.167 placement 規格核對 N2):收據跑的期間新建 / 改 / 刪一個沒進 git 的檔,驗的也不是同一份內容;
 * .gitignore 忽略的(tmp/、node_modules、storybook-static…)不算 —— 檢查自己的產物住那裡。exclude = 不算的資料夾(--log-dir 在工作樹裡時)。
 * 檢查在工作樹留下沒被忽略的檔本身就是污染(同 hook 測試的 fixture 污染偵測),停下來指名正是要的。
 */
export function treeFingerprint(root = ROOT, { exclude = [] } = {}) {
  const run = (args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 30 })
  const hash = createHash('sha256').update(run(['diff', 'HEAD', '--binary']))
  const skip = exclude.map((d) => `${relative(root, resolve(root, d)).replace(/\/+$/, '')}/`).filter((d) => !d.startsWith('..'))
  for (const f of run(['ls-files', '--others', '--exclude-standard', '-z']).split('\0').filter(Boolean).sort()) {
    if (skip.some((d) => f.startsWith(d))) continue
    let body = ''
    try { body = createHash('sha256').update(readFileSync(join(root, f))).digest('hex') } catch { body = 'unreadable' }
    hash.update(`\0untracked ${f} ${body}`)
  }
  return `${run(['rev-parse', 'HEAD']).trim()} ${hash.digest('hex')}`
}

/** --package 才本機跑的全庫行(plan 的 part 以「全庫行 」起頭):讀整個 repo,紅不一定是這一包弄的 */
export const isWholeRepoLine = (unit) => String(unit.part ?? '').startsWith('全庫行 ')

/**
 * 這一包的失敗行裡、基底那一趟沒有的。數字當同一個(筆數與行號會跟著別處的改動動;暫存路徑拿掉),兩個例外:
 * 待辦編號(BL-700)是身分不是數量,照原號比;同形狀的行比數量(基底一處、這一包兩處 → 多一處)。
 * 一模一樣的行先配對,留下來的才是真的新的那一行。
 * 失敗行底下縮排的明細也算:很多閘只有標題帶 ✗,逐筆違規是縮排、不帶記號(owner-claims、code-quality-audit),只比標題就看不到多出的那一筆。
 */
export function addedFailureLines(headLog, baseLog) {
  const indent = (line) => line.length - line.trimStart().length
  const lines = (log) => {
    const out = []
    let head = -1
    for (const raw of String(log).split('\n')) {
      const line = plainLine(raw)
      if (isFailureLine(raw)) {
        if (head < 0 || indent(line) <= head) head = indent(line)
        out.push(line.trim())
      } else if (head >= 0 && line.trim() && indent(line) > head) out.push(line.trim())
      else head = -1
    }
    return out
  }
  const shape = (line) => line.replace(/(?:\/[^\s/:]+)+\/(?=(?:scripts|packages|governance|infra|apps|template|\.github)\/)/g, '').replace(/(?<!BL-\d*)\d+/g, '#')
  const unmatched = (head, base, key) => {
    const left = new Map()
    for (const line of base) left.set(key(line), [...(left.get(key(line)) ?? []), line])
    const rest = head.filter((line) => !left.get(key(line))?.pop())
    return { head: rest, base: [...left.values()].flat() }
  }
  const exact = unmatched(lines(headLog), lines(baseLog), (line) => line)
  return unmatched(exact.head, exact.base, shape).head
}

/** 基底 worktree 的 node_modules:第三方連回這一份,workspace 自己的套件連到基底那一份(否則量的是這一包改過的套件) */
function linkModules(from, to, root, tree) {
  mkdirSync(to, { recursive: true })
  for (const name of readdirSync(from)) {
    const real = realpathSync(join(from, name))
    if (name.startsWith('@')) linkModules(join(from, name), join(to, name), root, tree)
    else symlinkSync(real.includes('/node_modules/') ? real : join(tree, relative(root, real)), join(to, name))
  }
}

/** runUnits 的 rerunAtBase:第一次要用時才在暫存區開包基底的 worktree,跑同一支步驟腳本;開不起來或儀器失效 → null。close 拆掉 worktree。 */
export function baseRerunner(base, { root = ROOT, env = process.env, print = console.log } = {}) {
  let tree
  const open = () => {
    const dir = join(realpathSync(mkdtempSync(join(tmpdir(), 'ci-steps-base-'))), 'repo')
    const made = spawnSync('git', ['worktree', 'add', '--detach', '--quiet', dir, base], { cwd: root, encoding: 'utf8' })
    if (made.status !== 0) { print(`基底 ${base} 的 worktree 開不起來,全庫行的紅照舊算這一包的:${made.stderr.trim()}`); return null }
    if (existsSync(join(root, 'node_modules'))) linkModules(join(root, 'node_modules'), join(dir, 'node_modules'), realpathSync(root), dir)
    return dir
  }
  const run = (unit) => {
    if (tree === undefined) tree = open()
    if (!tree) return null
    const r = spawnSync('bash', ['-eo', 'pipefail', '--', unit.scriptPath], { cwd: unit.cwd ? join(tree, unit.cwd) : tree, env: { ...env, ...unit.env }, encoding: 'utf8', maxBuffer: GIT_OUTPUT_MAX_BYTES })
    const log = `${r.stdout}${r.stderr}`
    return r.error || !Number.isInteger(r.status) || (r.status && instrumentFailure(r.status, log)) ? null : { exit: r.status, log }
  }
  run.close = () => { if (tree) spawnSync('git', ['worktree', 'remove', '--force', tree], { cwd: root }); tree = null }
  return run
}

/** 本機檢查收據的工具名(scripts/schemas/shared-drafts.schema.json $defs/localChecks 的 tool 欄 const;兩邊同一字串) */
export const RECEIPT_TOOL = 'ci-steps-for-changes --run'
/**
 * --run 的結果 → 本機檢查收據(BL-385(2);純函式)。base / head 是完整 SHA;dirty = 跑的時候工作樹有未提交的追蹤檔改動
 *(那一趟驗的不是任何一個 commit)。形狀 = scripts/schemas/shared-drafts.schema.json 的 $defs/localChecks。
 */
export function buildReceipt({ base, head, dirty, files, results, exitCode, mode = 'full', placement = null }) {
  const label = (r) => `[${r.index}] ${r.jobName} › ${r.step}`
  const count = (st) => results.filter((r) => r.status === st).length
  const high = results.filter((r) => r.load)
  return {
    tool: RECEIPT_TOOL, mode, base, head, dirty: Boolean(dirty), files, steps: results.length,
    ok: count('OK'), fails: count('FAIL'), skipped: count('SKIP'), unmeasured: count('UNMEASURED'), exitCode,
    failed: results.filter((r) => r.status === 'FAIL').map(label),
    // 全庫行在包的基底就紅(runUnits 的 rerunAtBase):不算這一包的紅,列出來給協調者修整合分支;沒有就不寫
    ...(count('BASE_RED') ? { baseRed: results.filter((r) => r.status === 'BASE_RED').map(label) } : {}),
    skippedSteps: results.filter((r) => r.status === 'SKIP').map(label),
    // 量不到(儀器失效:缺前置、沙箱、高負載逾時)—— 不算過也不算紅;merge-point 依 placement.ciReadable 判交 CI 量或明列給人看
    unmeasuredSteps: results.filter((r) => r.status === 'UNMEASURED').map((r) => `${label(r)}【${r.why}】`),
    // 執行器自己跑的前置(AUTO_PREP);沒有就不寫
    ...(results.prepRuns?.length ? { prepRuns: results.prepRuns.map(({ command, status, seconds }) => ({ command, status, seconds })) } : {}),
    // BL-527:hook 測試那一步跑了哪幾支、各因哪個檔(沒有那一步 = 空陣列);沒跑的那幾支是 skippedSteps 裡同一步的另一筆
    hookSuites: results.filter((r) => r.hookSuites).map((r) => ({ step: label(r), ...r.hookSuites })),
    // BL-580:負載超過核心數 HIGH_LOAD_FACTOR 倍的那幾步(開始→結束的 1 分鐘平均負載);沒有就不寫這一欄
    ...(high.length ? { highLoad: high.map((r) => ({ step: label(r), load: r.load, cores: r.cores })) } : {}),
    // 唯一的逐步秒數欄(0.1.0-beta.167;只記真的跑了的 OK / FAIL):job = ci.yml 的 job 鍵、step = ci.yml 原步驟名(拆成幾筆時同一個名字),
    // 跨包那幾行 part「cross」、hook 測試全套 part「full」。合回點由 agent-token-readback --record --receipts 記進那一筆的 ciCost.local:
    // check-placement 取它判本機 / GitHub(receiptSeconds),defense-health localVsCiSteps 拿它對 CI 同一步的秒數
    stepSeconds: results.filter((r) => ['OK', 'FAIL', 'BASE_RED'].includes(r.status) && Number.isFinite(r.seconds)).map((r) => ({ job: r.job, step: r.ciStep ?? r.step, ...(r.part ? { part: r.part } : {}), seconds: r.seconds, status: r.status === 'BASE_RED' ? 'FAIL' : r.status })),
    // 分工依據(讀了哪份合回點帳本、有沒有可讀回的 CI、門檻);沒讀帳本(舊呼叫)沒有這一欄
    ...(placement ? { placement } : {}),
  }
}

/**
 * 收據的 placement 欄(純函式;--receipt 寫收據時用,測試拿同一個物件驗草稿 schema 的 $defs/localChecks/properties/placement):
 * ledger = 讀的合回點帳本(相對 repo 根)、measurements = check-placement measurementsOf 的結果。欄位增減要同步 shared-drafts.schema.json
 *(規格核對必修 6:收據多寫 blind、schema 沒跟上,--check-draft 拒收每一張新收據)。
 */
export function receiptPlacement({ ledger, measurements, localFirst = null, cheapOnly = false }) {
  return { ledger, ciReadable: measurements.ciReadable, thresholdSeconds: measurements.threshold?.seconds ?? null, basis: measurements.basis, blind: measurements.blind, ...(localFirst ? { localFirst: { state: localFirst.state, savedSeconds: localFirst.savedSeconds, costSeconds: localFirst.costSeconds, prepSeconds: localFirst.prepSeconds } } : {}), ...(cheapOnly ? { cheapOnly: true } : {}) }
}

/**
 * 結果 → 結尾摘要行與 exit code:有 FAIL 或跑到一半內容變了(runUnits 的 changedMidRun)→ 1;沒量到(UNMEASURED)而且沒有可讀回的 CI → 2
 *(儀器失效:沒有人會量它,明列給人看);沒量到而有 CI → 0,逐步列出交 CI 量。SKIP 不算失敗,逐步列出沒驗的。
 * cheapOnly(--merge-point --cheap-static):一條都沒跑出結果、而且省多少或花多少量不到 → 2 並寫怎麼取得樣本;
 * 量得到、只是沒有一支划算(notWorth = localFirstSelection 的 none 理由)→ 印「這次不用先在本機跑」、0(沒先跑的 CI 照跑)。
 * 修前是 0,2026-12-22 實測 92 筆全 SKIP 照樣 0,被當成跑過。
 */
export const CHEAP_NONE_RAN = '沒量到 —— --cheap-static 一條都沒在本機跑出結果,不能當成推送前驗過。取得樣本:同樣的 --files / --base 改跑 --merge-point --run --measure-lines --receipt=<檔>(收的行全部本機逐行跑,這一趟本身就是有效的檢查),再用 agent-token-readback.mjs --record <合回點> --receipts=<檔> 記進合回點帳本;首輪紅過的步驟也要在帳本裡,省多少才算得出來'
export const NOT_WORTH = '這次不用先在本機跑,交 CI 驗'
/** 印給人看的一句:哪幾行先在本機跑、為什麼 */
const localFirstText = ({ state, why, placement }) => { const local = [...placement.values()].filter((v) => v.place === LOCAL).length; return `${state === 'none' ? `${NOT_WORTH}。` : ''}${why};本機 ${local} 行、交 CI ${placement.size - local} 行(scripts/lib/check-placement.mjs localFirstSelection)` }
// 一個指令抓標籤也更新 origin/main:淺 clone 與單分支 clone 跑 `git fetch origin main` 不會更新 origin/main
const FETCH_HINT = 'git fetch --tags origin main:refs/remotes/origin/main(淺 clone 加 --unshallow)'
export function runSummary(results, { ciReadable = false, cheapOnly = false, notWorth = null } = {}) {
  const count = (s) => results.filter((r) => r.status === s).length
  const lines = [`DONE fails=${count('FAIL')} ok=${count('OK')} skipped=${count('SKIP')} 沒量到=${count('UNMEASURED')}${count('BASE_RED') ? ` 基底已紅=${count('BASE_RED')}` : ''}(共 ${results.length} 步)`]
  if (results.changedMidRun) lines.push(`  STOP 第 ${results.changedMidRun} 步跑完時工作樹跟開跑時不同:這一趟驗的不是同一份內容,在凍結的 commit 上重跑`)
  for (const r of results.filter((x) => x.status === 'FAIL')) lines.push(`  FAIL [${r.index}] ${r.jobName} › ${r.step} → ${r.logPath}`)
  for (const r of results.filter((x) => x.status === 'BASE_RED')) lines.push(`  基底已紅、沿用 [${r.index}] ${r.jobName} › ${r.step}(包的基底跑同一行也紅,exit ${r.baseExit};不算這一包的紅,要在整合分支修)→ ${r.logPath}`)
  for (const r of results.filter((x) => x.status === 'UNMEASURED')) lines.push(`  沒量到 [${r.index}] ${r.jobName} › ${r.step}:${r.why}(不算過;${ciReadable ? '交 PR CI 量' : '讀不到 CI,要人看'})→ ${r.logPath}`)
  for (const r of results.filter((x) => x.status === 'SKIP')) lines.push(`  SKIP [${r.index}] ${r.jobName} › ${r.step}:${r.skip}(本機沒驗,只能看 CI)`)
  const nothingRan = cheapOnly && !results.some((x) => ['OK', 'FAIL', 'BASE_RED'].includes(x.status))
  const skipAll = nothingRan && Boolean(notWorth) && !count('UNMEASURED')
  if (skipAll) lines.push(`  ${NOT_WORTH}:${notWorth}`)
  const noneRan = nothingRan && !skipAll
  if (noneRan) lines.push(`  ${CHEAP_NONE_RAN}`)
  // 首輪紅過的行沒量到 = 這趟要防的事沒防到:有 CI 也不給綠(BL-1021)
  const missed = results.filter((r) => r.status === 'UNMEASURED' && r.mustMeasure).length
  if (missed) lines.push(`  首輪紅過的行有 ${missed} 支沒量到,這趟不算過。缺版本標籤或主線時:${FETCH_HINT},再重跑`)
  const exitCode = count('FAIL') || results.changedMidRun ? 1 : noneRan || missed || (count('UNMEASURED') && !ciReadable) ? 2 : 0
  return { lines, exitCode }
}

/**
 * selectJobs 的 self:ci.yml / package.json 跟「上次驗過的版本」比(oldRefs;CI 是上次驗過的 PR head 與 main,或 main 最新)。
 * 跟任一個舊版不同就算改了(寧多勿少);沒有舊版可比(--files)或舊版讀不到 → ci.yml 算 jobs 以外改了、package.json 算 scripts 以外改了 → 全套。
 */
export function scopeSelf(files, oldRefs, { doc, yaml, read = readAt }) {
  const self = { workflowTop: false, workflowJobs: new Set(), changedAliases: new Set(), pkgGlobal: false }
  if (files.includes(CI_WORKFLOW)) {
    if (!oldRefs.length) self.workflowTop = true
    for (const ref of oldRefs) {
      let old = null
      try { old = yaml.parse(read(ref, CI_WORKFLOW) ?? '') } catch { old = null }
      if (!old || typeof old !== 'object') { self.workflowTop = true; continue }
      const c = workflowChanges(old, doc)
      if (c.top) self.workflowTop = true
      c.jobs.forEach((j) => self.workflowJobs.add(j))
    }
  }
  if (files.includes('package.json')) {
    let now = null
    try { now = JSON.parse(read(null, 'package.json')) } catch { now = null }
    if (!oldRefs.length || !now) self.pkgGlobal = true
    for (const ref of now ? oldRefs : []) {
      let old = null
      try { old = JSON.parse(read(ref, 'package.json') ?? '') } catch { old = null }
      if (!old) { self.pkgGlobal = true; continue }
      // version 不算(版號同步改的欄位,versionOnlyChange 同一條;規格核對必修 2)
      const { scripts: a = {}, version: _versionA, ...restA } = old
      const { scripts: b = {}, version: _versionB, ...restB } = now
      if (JSON.stringify(restA) !== JSON.stringify(restB)) self.pkgGlobal = true
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (a[k] !== b[k]) self.changedAliases.add(k)
    }
  }
  return self
}

/** 選 job 的結論 → 人看的幾行(CI 的 log / step summary 與本機 --scope 共用) */
export function scopeReport(sel, basis = null) {
  const out = []
  out.push(`CI 依改動選 job(BL-340):${sel.mode === 'full' ? '全套' : sel.mode === 'pre-merge' ? '合併前,相對 main 依改動' : '依改動'};可略過的瀏覽器 job ${sel.run.length + Object.keys(sel.skip).length} 個 → 跑 ${sel.run.length} / 依改動略過 ${Object.keys(sel.skip).length}`)
  if (basis) out.push(`比較基準:${basis}`)
  if (sel.versionOnly?.length) out.push(`  只改了版號同步的欄位(不算任何 job 的輸入):${sel.versionOnly.join(', ')}`)
  if (sel.regenerated?.length) out.push(`  只重生了產品範本快照(產生器 --check 一致,不算任何 job 的輸入):${sel.regenerated.length} 個檔`)
  if (sel.snapshotWhy) out.push(`  產品範本快照照算改到:${sel.snapshotWhy}`)
  for (const r of sel.fullReasons) out.push(`  全套理由:${r}`)
  for (const [job, why] of Object.entries(sel.reasons)) out.push(`  跑 ${job}:${why.slice(0, 3).join(' / ')}${why.length > 3 ? ` …(共 ${why.length} 條)` : ''}`)
  for (const [job, why] of Object.entries(sel.skip)) out.push(`  依改動略過 ${job}:${why}`)
  return out
}

// 標籤 cli:--scope 印完 JSON 用 break cli 結束,不呼叫 process.exit(stdout 是管線時大輸出會在 exit 前來不及寫完;
// 2026-12-16 release:auto 讀 --scope --pre-merge 82 KB 只拿到 58 KB → full-suite-unreadable,同 2026-12-02 --json 那條的截斷)
cli: if (isDirectRun(import.meta.url)) {
  const bad = argProblems(args)
  if (bad) { console.error(`✗ ci-steps-for-changes:${bad}`); process.exit(2) }
  if (FAN_IN) {
    // 必過 fan-in(ci.yml verify job):不讀 yaml、不裝依賴;結論逐 job 印,略過的寫明「依改動略過」
    let needs = null
    try { needs = JSON.parse(process.env.CI_NEEDS ?? '') } catch { needs = null }
    const v = fanInVerdict(needs)
    for (const line of v.lines) console.log(line)
    for (const job of v.skipped) console.log(`::notice title=依改動略過::${job} 這次依改動略過(理由見上;合併前 exact head 仍要過合併前全套 —— 判定 scripts/lib/ci-full-suite.mjs,Full suite 那一格與 release:auto 都照它判)`)
    for (const p of v.problems) console.log(`::error title=Verify fan-in::${p}`)
    const summary = process.env.GITHUB_STEP_SUMMARY
    if (summary) writeFileSync(summary, `### Verify fan-in\n\n${v.ok ? '通過' : '不通過'}:${v.lines.length} 個上游,依改動略過 ${v.skipped.length} 個\n\n${[...v.problems.map((p) => `- ✗ ${p}`), ...v.lines.filter((l) => l.includes('依改動略過')).map((l) => `- ${l}`)].join('\n')}\n`, { flag: 'a' })
    const scopeOut = needs?.[SCOPE_JOB]?.outputs ?? {}
    if (needs?.[SCOPE_JOB]?.result === 'success' && /^[0-9a-f]{40}$/.test(scopeOut['verified-head'] ?? '') && /^[0-9a-f]{40}$/.test(scopeOut['verified-base'] ?? '')) {
      // 逐 job 記「上一次真的跑而且 success 的狀態」(紅的拿掉、略過 / 取消的沿用):下一次推送的 ci-scope 各 job 跟自己那一筆比(ciScopeInputs);
      // 整體紅了也記(綠的那幾個 job 確實綠了);存成 cache 是 ci.yml 下一步的事
      const marker = nextScopeMarker({ prior: parseScopeMarker(JSON.stringify({ version: 2, jobs: JSON.parse(scopeOut.prior || '{}') })), needs, verified: { head: scopeOut['verified-head'], base: scopeOut['verified-base'] }, runId: process.env.GITHUB_RUN_ID ?? null })
      mkdirSync(join(ROOT, dirname(SCOPE_MARKER)), { recursive: true })
      writeFileSync(join(ROOT, SCOPE_MARKER), `${JSON.stringify(marker)}\n`)
      console.log(`記下驗過的狀態:${Object.keys(marker.jobs).length} 個 job(PR head ${scopeOut['verified-head'].slice(0, 12)} 併 main ${scopeOut['verified-base'].slice(0, 12)} 這一輪 success 的,其餘沿用前一筆)`)
    }
    console.log(v.ok ? `✓ Verify fan-in:每個上游 success,或依改動略過(${v.skipped.length} 個)` : `✗ Verify fan-in:${v.problems.length} 個問題`)
    process.exit(v.ok ? 0 : 1)
  }
  if (FULL_SUITE) {
    // Full suite 那一格(ci.yml full-suite job):不讀 yaml、不裝依賴。名字由 ci-scope 的 mode 決定,這裡只判結果
    let needs = null
    try { needs = JSON.parse(process.env.CI_NEEDS ?? '') } catch { needs = null }
    // 兩邊共用同一個等待上限:先等 main,剩下的時間才等沿用的那一輪,加起來不超過這個 job 的時限
    const began = Date.now()
    const base = readPremergeBase(needs)
    const v = fullSuiteVerdict(needs, { base, evidence: readReused(needs, { waitMs: Math.max(0, FULL_SUITE_BASE_WAIT_MS - (Date.now() - began)) }) })
    for (const line of v.lines) console.log(line)
    if (v.mode === 'selective') console.log('::notice title=依改動那一輪,不是全套::這個 job 的名字不是必過檢查;合併前 exact head 仍要過合併前全套(判定 scripts/lib/ci-full-suite.mjs;release:auto 把 PR 轉正式觸發合併前那一輪)')
    for (const p of v.problems) console.log(`::error title=Full suite::${p}`)
    const summary = process.env.GITHUB_STEP_SUMMARY
    const upstream = Object.keys(needs ?? {}).filter((job) => job !== SCOPE_JOB).length
    const okText = v.mode === 'pre-merge' ? `合併前那一輪綠(相對 main 依改動):${upstream} 個上游,要跑的都 success、略過的都是點名的,而且在比較基準 main 那一輪(或沿用的更早一輪)都 success` : `全套綠:${upstream} 個上游都 success`
    if (summary) writeFileSync(summary, `### Full suite\n\n${v.mode === 'selective' ? '依改動那一輪,不是全套(這個名字不是必過檢查)' : v.ok ? okText : `不通過:${v.problems.length} 個問題`}\n\n${v.problems.map((p) => `- ✗ ${p}`).join('\n')}\n`, { flag: 'a' })
    console.log(v.mode === 'selective' ? '✓ Full suite:依改動那一輪,不判(名字不是必過檢查)' : v.ok ? `✓ Full suite:${okText}` : `✗ Full suite:${v.problems.length} 個問題`)
    process.exit(v.ok ? 0 : 1)
  }
  const yaml = require('yaml')
  if (SCOPE) {
    const doc = yaml.parse(readAt(null, CI_WORKFLOW))
    let input
    if (args.includes('--ci')) {
      const markerPath = join(ROOT, SCOPE_MARKER)
      input = ciScopeInputs({ event: process.env.CI_SCOPE_EVENT ?? '', draft: process.env.CI_SCOPE_DRAFT ?? '', markerText: existsSync(markerPath) ? readFileSync(markerPath, 'utf8') : null })
    } else {
      const head = argValue('--head')
      const files = changedFiles({ base: argValue('--base'), head, files: argValue('--files') })
      const from = argValue('--files') ? null : (argValue('--base') ?? git('merge-base', head ?? 'HEAD', 'origin/main').trim())
      input = { full: [], premerge: args.includes('--pre-merge'), verified: null, prior: {}, groups: [{ jobs: null, files, oldRefs: from ? [from] : [], basis: from ? `${from.slice(0, 12)}(本機 --base)` : '本機 --files 清單(沒有舊版可比:改到 ci.yml / package.json 一律全套)' }] }
    }
    // 「現在這一版」:CI 是簽出的合併 commit(工作樹);本機帶 --head 時讀那個 commit,不讀工作樹
    const nowRef = args.includes('--ci') ? null : (argValue('--head') ?? null)
    let sel = selectForGroups({ groups: input.groups, doc, full: input.full, premerge: input.premerge === true, readFile: (ref, path) => readAt(ref ?? nowRef, path), snapshotRegenerated: () => snapshotRegeneratedInWorktree({ nowRef }), selfOf: (oldRefs, files) => scopeSelf(files, oldRefs, { doc, yaml, read: (ref, path) => readAt(ref ?? nowRef, path) }) })
    // 合併前那一輪:跟同一個 PR 更早一輪只差帳或說明的 job 沿用它的綠(BL-1506);選法照 main 比的結果不變,只從「要跑」裡再拿掉
    let reuse = {}
    let reuseLines = []
    if (args.includes('--ci') && input.premerge && sel.run.length) {
      const every = expectedCiJobNames(doc)
      const named = skippableJobs(every, sel.run)
      const planned = named ? planReuse({ sel, doc, yaml, names: Object.fromEntries(Object.entries(named.byKey).map(([k, e]) => [k, e.names])) }) : { sel, reuse: {}, lines: ['沿用更早一輪:沒有(展不出 job 在 GitHub 上的名字)'] }
      sel = planned.sel
      reuse = planned.reuse
      reuseLines = planned.lines
    }
    // 合併前那一輪略過的 job 在 GitHub 上叫什麼(full-suite job 拿去對 main 那一輪;它不裝依賴、不 parse yaml):展不開 → 全套(不略過就不需要證據)
    let skipNames = {}
    if (sel.mode === 'pre-merge') {
      const skippable = skippableJobs(expectedCiJobNames(doc), Object.keys(sel.skip))
      if (skippable) skipNames = Object.fromEntries(Object.entries(skippable.byKey).map(([key, entry]) => [key, entry.names]))
      else {
        reuse = {}
        sel = selectForGroups({ groups: [], doc, full: ['展不出依改動略過的 job 在 GitHub 上的名字(合併前要拿 main 那一輪的同名 job 當等價證據)'] })
      }
    }
    // 草稿依改動那一輪:改動碰不到的對照組不跑(ci-control-scope.mjs)。只要略過一支,這一輪就不是全套 —— mode 一定是 selective,名字不會是必過檢查
    const scopeInput = { run: sel.run, files: sel.files.filter((f) => !sel.versionOnly.includes(f) && !sel.regenerated.includes(f)), doc, scripts: pkgScripts, closureOf: (gate) => importClosure(gate), readText: (file) => readFileSync(join(ROOT, file), 'utf8'), targetsOf: (gate) => controlTargets(readFileSync(join(ROOT, gate), 'utf8'), { root: ROOT }), changedOf: (list) => changedSince(input.groups, list, changedMutants), rowsOf: (gate) => changedSince(input.groups, gate, changedRows), codeOf: (gate) => changedSince(input.groups, gate, changedCode), pageOf: (gate, code) => pageSources(code, { gate: maskComments(readFileSync(join(ROOT, gate), 'utf8')), root: ROOT }) }
    const controls = input.premerge ? wideScope(scopeInput) : sel.fullReasons.length ? {} : controlScope({ mode: 'selective', ...scopeInput })
    if (Object.keys(controls).length && !input.premerge) sel = { ...sel, mode: 'selective' }
    const report = scopeReport(sel, input.groups.map((g) => `${g.jobs ? `${g.jobs.length} 個 job ` : '其餘 '}跟${g.basis}比(改到 ${g.files.length} 個檔)`).join(';') || null)
    report.push(...reuseLines)
    if (input.premerge) for (const [gate, wide] of Object.entries(controls)) report.push(wide === 'wide:all' ? `${gate} 跟 main 不同:每個突變都量全部的列` : `${gate} 跟 main 不同:${wide.slice('wide:'.length).split('|')[0].split(',').filter(Boolean).length} 個突變連鄰居該紅的列一起量、${(wide.split('|')[1] ?? '').split(',').filter(Boolean).length} 列讓鄰居突變也量`)
    else if (Object.keys(controls).length) report.push(`對照組這一輪不跑 ${Object.values(controls).filter((v) => !v.startsWith('changed:')).length} 支(改動碰不到;合併前與夜間照跑),其中 ${Object.values(controls).filter((v) => v === 'judge').length} 支改跑正式判定;另有 ${Object.values(controls).filter((v) => v.startsWith('changed:')).length} 支只跑定義有變的突變`)
    const output = process.env.GITHUB_OUTPUT
    if (args.includes('--ci') && output) {
      writeFileSync(output, [`mode=${sel.mode}`, `run=${JSON.stringify(sel.run)}`, `skip=${JSON.stringify(sel.skip)}`, `verified-head=${input.verified?.head ?? ''}`, `verified-base=${input.verified?.base ?? ''}`, `prior=${JSON.stringify(input.prior)}`, `skip-names=${JSON.stringify(skipNames)}`, `reuse=${JSON.stringify(reuse)}`, `controls=${JSON.stringify(controls)}`].join('\n') + '\n', { flag: 'a' })
      const summary = process.env.GITHUB_STEP_SUMMARY
      if (summary) writeFileSync(summary, `### CI scope\n\n${report.map((l) => `- ${l.trim()}`).join('\n')}\n`, { flag: 'a' })
    }
    if (JSON_OUT) process.stdout.write(`${JSON.stringify({ ...sel, skipNames, controls, groups: input.groups.map(({ jobs, files, basis }) => ({ jobs, files: files.length, basis })), verified: input.verified }, null, 1)}\n`)
    else for (const line of report) console.log(line)
    process.exitCode = 0
    break cli
  }
  const head = argValue('--head')
  // 回放(--head):用那個 commit 的 ci.yml 與 package.json 別名;腳本內容(import 閉包 / 路徑字面)讀工作樹 —— 近似,量測檔寫明
  const doc = yaml.parse(readAt(head, CI_WORKFLOW))
  if (head) pkgScripts = JSON.parse(readAt(head, 'package.json')).scripts ?? {}
  const askedBase = argValue('--base')
  // 沒帶 --base 時底下拿 origin/main 算 merge-base;找不到一樣先講怎麼補,不丟堆疊
  const neededRef = argValue('--files') ? null : (askedBase ?? 'origin/main')
  if (neededRef && spawnSync('git', ['rev-parse', '--verify', '--quiet', `${neededRef}^{commit}`], { cwd: ROOT }).status !== 0) {
    console.error(`✗ ci-steps-for-changes:找不到比對基準 ${neededRef}。先 ${FETCH_HINT},再重跑`)
    process.exit(2)
  }
  if (CHEAP_STATIC) {
    const main = spawnSync('git', ['log', '-1', '--format=%h %cI', 'origin/main'], { cwd: ROOT, encoding: 'utf8' })
    console.log(main.status === 0 ? `比對用的主線 origin/main = ${main.stdout.trim()}(過期會假紅假綠;更新:${FETCH_HINT})` : `找不到主線 origin/main:${FETCH_HINT}`)
  }
  // 推送前先跑的那一趟:讀改到的檔之前就記下驗的是哪一份內容,跑完全過才留紀錄(check-placement saveFirstRedPass)
  const factsNow = () => firstRedState(ROOT, { main: git('rev-parse', 'origin/main^{commit}').trim(), tags: git('for-each-ref', 'refs/tags') })
  let passFacts = null
  if (isFirstRedRun(args)) try { passFacts = factsNow() } catch { /* 讀不到 = 不留紀錄,推送時照跑 */ }
  const files = changedFiles({ base: askedBase, head, files: argValue('--files') })
  const from = argValue('--files') ? null : (argValue('--base') ?? git('merge-base', head ?? 'HEAD', 'origin/main').trim())
  const self = from ? selfChanges(files, { from, to: head, yaml }) : { changedLines: new Set(), changedJobs: new Set(), changedAliases: new Set(), pkgGlobal: files.includes('package.json') }
  const textCache = new Map()
  const readText = (f) => { if (!textCache.has(f)) { try { textCache.set(f, readFileSync(join(ROOT, f), 'utf8')) } catch { textCache.set(f, '') } } return textCache.get(f) }
  const allSteps = ciSteps(doc)
  const planned = plan(files, allSteps, self, { inHookClosure: hookClosureOf(files, readText) })
  // 合回點(--merge-point):改到的檔對應的檢查 + 每一行輸入是全庫的(mergePointPlan;判法 = lineCross)
  const { map: firstRed, stale } = checkedFirstRed(firstRedLines(JSON.parse(readText(FIRST_RED_DATA) ?? 'null')), { readText })
  if (CHEAP_STATIC) for (const { line, now } of stale) console.log(`首紅紀錄:「${line}」的腳本改過(指紋現值 ${now}),Storybook 照舊建;重新實測後更新 ${FIRST_RED_DATA}`)
  const planWith = (reds) => (MERGE_POINT ? mergePointPlan(planned, allSteps, { readText, closureOf: (f) => footprint([f]).closure, firstRed: reds }) : planned)
  let result = planWith(CHEAP_STATIC ? firstRed : new Map())
  if (RUN) {
    // --job 寫錯 = 0 步 = 什麼都沒驗卻像通過:不在 ci.yml 的 job 名一律報錯
    const jobs = argValue('--job')?.split(',').map((j) => j.trim()).filter(Boolean) ?? null
    const unknown = (jobs ?? []).filter((j) => !Object.hasOwn(doc?.jobs ?? {}, j))
    if (unknown.length) { console.error(`✗ ci-steps-for-changes:--job 有 ci.yml 沒有的 job:${unknown.join(', ')}`); process.exit(2) }
    // 收據的資料夾開跑前就建好並試寫:跑完才寫失敗 = 整輪白跑(2026-12-15 BL-527 收據在沒有 tmp/ 的 clone 跑了 3.5 小時,最後 ENOENT 沒有收據)
    if (argValue('--receipt')) {
      const target = resolve(argValue('--receipt'))
      try { mkdirSync(dirname(target), { recursive: true }); closeSync(openSync(target, 'a')) } catch (e) { console.error(`✗ ci-steps-for-changes:--receipt 寫不進 ${target}(${e.code ?? e.message})—— 開跑前就停,免得跑完才發現`); process.exit(2) }
    }
    const envFacts = await probeLocalEnvironment(ROOT)
    const hookSelection = (reasons) => selectHookSuites({ files, ...hookSuiteInputs(files, readText), fullReasons: reasons.filter((r) => !FOOTPRINT_REASON.test(r)) })
    // --package:讀合回點帳本的實測(check-placement measurementsOf);帳本讀不到 = 沒有實測 = 沒有可讀回的 CI → 全部本機
    const ledgerPath = argValue('--ledger') ?? join(ROOT, PLACEMENT_LEDGER)
    let measurements
    let ledgerMerges = []
    try { ledgerMerges = JSON.parse(readFileSync(ledgerPath, 'utf8')).merges ?? []; measurements = measurementsOf(ledgerMerges, { noCi: NO_CI }) } catch { measurements = measurementsOf([]) }
    // 讀不到可交接的 CI = 全部在本機跑:不用首紅名單拆行,也不拿窄版代替整條
    if (CHEAP_STATIC && !measurements.ciReadable) result = planWith(new Map())
    // 合回點:整組預算 B(check-placement mergePointBudget;帳本首輪紅的步驟 × CI 中位數)→ 收的每一行判本機 / GitHub(mergePointSelection)
    const budget = MERGE_POINT ? mergePointBudget(ledgerMerges, mergePointSteps(result.picked)) : null
    const closureOfFile = (f) => footprint([f]).closure
    const cheapOnly = CHEAP_STATIC && measurements.ciReadable
    const runPicked = result.picked.filter((s) => !jobs || jobs.includes(s.job))
    // 全庫靜態檢查值得先在本機跑哪幾支(check-placement localFirstSelection):--cheap-static(推送前)與 --package(包收據)同一套算法
    const localFirst = cheapOnly || (PACKAGE_ONLY && !MERGE_POINT) ? localFirstOf(localFirstLines(MERGE_POINT ? result.picked : runPicked, allSteps, { closureOf: closureOfFile, readText, firstRed: cheapOnly ? firstRed : new Map() }), measurements, ledgerMerges, cheapOnly ? firstRed : undefined) : null
    const collectedKeys = result.picked.flatMap((s) => (s.mergePointLines ?? []).map((line) => ({ key: mergePointLineKey(s, line) })))
    const mergePointPlacement = !MERGE_POINT ? null : cheapOnly ? localFirst.placement : mergePointSelection(collectedKeys, measurements, budget, { measure: args.includes('--measure-lines') })
    const cheapPlacement = MERGE_POINT ? null : localFirst?.placement ?? null
    const units = runnerUnits(runPicked, { envFacts, readText, closureOf: closureOfFile, hookSelection, packageOnly: PACKAGE_ONLY, mergePoint: MERGE_POINT, measurements, mergePointPlacement, cheapPlacement, cheapOnly, firstRed: cheapOnly ? firstRed : new Map() })
    for (const u of units.filter((x) => x.hookSuites)) {
      const h = u.hookSuites
      console.log(`hook 測試(BL-527,work-process.md「本機檢查」):${h.mode === 'subset' ? `本機只跑 ${h.ran.length} / ${h.total} 支 —— ${h.ran.map((r) => `${r.suite}(引用 ${r.because.slice(0, 2).join(', ')}${r.because.length > 2 ? ` 等 ${r.because.length} 個` : ''})`).join('、')}` : h.mode === 'full' ? `全套 ${h.total} 支 —— ${h.reason}` : `0 支 —— ${h.reason}`}`)
    }
    console.log(`本機環境前提:${Object.entries(envFacts).map(([k, v]) => `${k}=${envFactLabel(v)}`).join('、')}`)
    const logDir = argValue('--log-dir') ?? mkdtempSync(join(tmpdir(), 'ci-steps-run-'))
    const dirty = git('status', '--porcelain', '--untracked-files=no').trim() !== ''
    console.log(`改到的檔 ${files.length} 個 → 本機實跑 ${units.length} 步(CI 會跑、跟這些檔有關的${jobs ? `,限 job ${jobs.join(', ')}` : ''});HEAD ${git('rev-parse', 'HEAD').trim()}${dirty ? '(工作樹有未提交的改動)' : ''};日誌 ${logDir}`)
    const prep = [...new Set(units.filter((u) => !u.skip).flatMap((u) => u.prep))]
    if (MERGE_POINT) {
      const collected = [...mergePointPlacement.values()]
      console.log(`合回點(--merge-point):改到的檔對應的檢查之外,收輸入是全庫(掃整個 repo / 讀共用檔)的 ${collected.length} 行、一行一個單位(新加 ${result.wholeRepoLines} 行;合進整合分支後才定的裁決在這裡算)`)
      if (!measurements.ciReadable) console.log(`合回點全部在本機跑，包含收的 ${collected.length} 行，無法交 CI 的缺測另列`)
      else if (cheapOnly) console.log(`推送前先跑哪幾支(--cheap-static):${localFirstText(localFirst)};其餘步驟一律交 CI`)
      else console.log(`合回點預算(scripts/lib/check-placement.mjs mergePointBudget):${budget.state === 'measured' ? budget.why : `沒量到 —— ${budget.why}`};${args.includes('--measure-lines') ? '量測模式:收的行全部本機逐行跑' : `本機 ${collected.filter((v) => v.place === LOCAL).length} 行(預估 ${collected.filter((v) => v.place === LOCAL && Number.isFinite(v.seconds)).reduce((sum, v) => sum + v.seconds, 0).toFixed(1)} 秒)、交 CI ${collected.filter((v) => v.place === GITHUB).length} 行(沒有逐行樣本 ${collected.filter((v) => v.place === GITHUB && !Number.isFinite(v.seconds)).length})`}`)
    }
    if (NO_CI) console.log(`--no-ci：${NO_CI_REASON}，缺測仍列入收據`)
    else if (PACKAGE_ONLY || MERGE_POINT) console.log(`本機 / GitHub 分工(${MERGE_POINT ? '--merge-point' : '--package'},scripts/lib/check-placement.mjs;帳本 ${relative(ROOT, resolve(ledgerPath))}):${measurements.ciReadable ? `門檻 ${measurements.threshold ? `${measurements.threshold.seconds} 秒(依合回點 ${measurements.threshold.runs.map((r) => r.id).join('、')})` : '量不到'}${measurements.blind.length ? `;秒數判不了(${measurements.blind.map((code) => PLACEMENT_BLIND[code]?.label ?? code).join('、')})→ 只看秒數的步驟留本機` : ''};交 PR CI ${units.filter((u) => u.skip?.startsWith(MERGE_POINT ? MERGE_POINT_TO_CI : PACKAGE_TO_CI)).length} 筆` : '沒有可讀回的 CI → 全部本機(完整檢查)'}`)
    if (cheapPlacement && measurements.ciReadable) console.log(`輸入是全庫的靜態檢查(--package):${localFirstText(localFirst)}`)
    if (prep.length) console.log(`前置:${prep.join(' / ')}(${AUTO_PREP.join('、')} 由執行器在第一個要它的步驟前自己跑;其餘 —— 裝依賴、裝 Chromium —— 要先做過,缺了記「沒量到」)`)
    if (!units.length) console.log('  (0 步 —— 沒有東西可跑;確認 --files / --base / --job。0 步不代表 CI 不會跑任何東西)')
    // BL-580:重檢查排隊(work-process.md「本機檢查」)。帶 --lock-dir(或環境變數 CI_STEPS_LOCK_DIR)= 自己拿同一台機器共用的 receipt 鎖,
    // 跑完、失敗、Ctrl-C / SIGTERM 都還(SIGKILL 收不到 → 鎖留著,照規則超過 120 分回報、不拆);沒帶就不排隊 ——
    // 先手動 mkdir 拿了鎖再帶 --lock-dir 會自己等自己,兩種做法擇一
    const lockDir = argValue('--lock-dir') ?? process.env.CI_STEPS_LOCK_DIR ?? null
    const releaseLock = lockDir ? acquireLock(lockDir, 'receipt') : () => {}
    process.once('exit', releaseLock)
    for (const [sig, code] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]]) process.once(sig, () => { releaseLock(); process.exit(code) })
    let results
    const rerunAtBase = PACKAGE_ONLY && !head ? baseRerunner(argValue('--base') ?? 'HEAD') : null
    try { results = runUnits(units, { logDir, rerunAtBase, fingerprint: () => treeFingerprint(ROOT, { exclude: [logDir] }) }) } finally { rerunAtBase?.close(); releaseLock() }
    const { lines, exitCode } = runSummary(results, { ciReadable: measurements.ciReadable, cheapOnly, notWorth: localFirst?.state === 'none' ? localFirst.why : null })
    for (const line of lines) console.log(line)
    if (results.changedMidRun) console.log(`  現在的 HEAD ${git('rev-parse', 'HEAD').trim()};未提交改動與沒被忽略的未追蹤檔:${git('status', '--porcelain').trim().split('\n').filter(Boolean).join('、') || '(無 —— 換了 commit)'}`)
    if (passFacts && exitCode === 0 && measurements.ciReadable) {
      let why = results.some((r) => r.status === 'UNMEASURED') ? '有沒量到的' : null
      try { why ??= saveFirstRedPass(ROOT, passFacts, factsNow()).map((fact) => `${fact}${fact === '工作樹' ? '有沒提交的檔' : '讀不到或跑到一半變了'}`).join('、') } catch (error) { why = `寫不進去(${error.message})` }
      console.log(why ? `  這一趟沒留全過的紀錄(${why}):推送時照跑` : '  全過,記下這個 commit:推送時 commit、工作樹、主線、發布標籤、裝好的套件、名單都沒變就不重跑')
    }
    const receiptPath = argValue('--receipt')
    // --head 是近似回放、--job 只跑部分，兩者都不能覆寫整合分支的實測。
    const captureTiming = MERGE_POINT && !jobs && !head && !argValue('--ledger')
    if (receiptPath || captureTiming) {
      const full = (ref) => git('rev-parse', '--verify', `${ref}^{commit}`).trim()
      const receipt = buildReceipt({ base: full(argValue('--base') ?? 'HEAD'), head: full(head ?? 'HEAD'), dirty: (!head && dirty) || Boolean(results.changedMidRun), files: files.length, results, exitCode, mode: PACKAGE_ONLY ? 'package' : MERGE_POINT ? 'merge-point' : 'full', placement: receiptPlacement({ ledger: relative(ROOT, resolve(ledgerPath)), measurements, localFirst, cheapOnly }) })
      if (captureTiming) {
        try { saveReceiptTiming(ROOT, receipt) }
        catch { console.warn('⚠ 合回點計時未暫存，記帳時請帶 --receipts=<收據>') }
      }
      if (receiptPath) writeFileSync(resolve(receiptPath), `${JSON.stringify(receipt, null, 2)}\n`)
      if (receiptPath) console.log(`本機檢查收據:${resolve(receiptPath)}(fails=${receipt.fails}、exitCode=${receipt.exitCode}${receipt.dirty ? (results.changedMidRun ? `、跑到第 ${results.changedMidRun} 步時工作樹改了` : '、工作樹有未提交改動') + ' —— 這張收據交件會被拒收' : ''})→ 原樣放進共用檔草稿的 localChecks`)
    }
    process.exitCode = exitCode
  } else if (JSON_OUT) {
    // 不用 process.exit:stdout 是管線時大輸出會在 exit 前來不及寫完(2026-12-02 實測截斷)
    process.stdout.write(`${JSON.stringify({ files: result.files, global: result.global, ...(MERGE_POINT ? { wholeRepoLines: result.wholeRepoLines } : {}), steps: result.picked.map(({ job, jobName, matrix, if: cond, step, commands, allCommands, scripts, reasons }) => ({ job, jobName, matrix, if: cond, step, commands, ciOnly: commands.filter((c) => CI_ONLY.test(c)), stepCommandCount: allCommands.length, scripts, reasons })) }, null, 1)}\n`)
  } else {
  console.log(`改到的檔 ${files.length} 個;CI(${CI_WORKFLOW})會跑、而且跟這些檔有關的步驟 ${result.picked.length} 步${MERGE_POINT ? `(合回點:另加輸入是全庫的 ${result.wholeRepoLines} 行)` : ''}:`)
  if (!files.length) console.log('  (沒有改到的檔 —— 確認 --base / --files;0 步不代表 CI 不會跑任何東西)')
  let lastJob = null
  const locals = []
  for (const s of result.picked) {
    if (s.job !== lastJob) { console.log(`\n■ ${s.jobName}${s.matrix ? `(matrix ${JSON.stringify(s.matrix)})` : ''}`); lastJob = s.job }
    console.log(`  ▸ ${s.step}${s.if ? `  [if: ${s.if}]` : ''}`)
    for (const r of s.reasons) console.log(`      為什麼:${r}`)
    for (const c of s.commands) {
      const ci = CI_ONLY.test(c)
      console.log(`      $ ${c}${ci ? '  〔只在 CI〕' : ''}`)
      const l = localCommand(c)
      if (!ci && !/^(for|do|done|if|then|fi|else|export)\b/.test(l)) locals.push(l)
    }
  }
  const uniq = [...new Set(locals)]
  if (uniq.length) {
    console.log(`\n本機指令(去重;帶 matrix 變數的已改成不分片,「只在 CI」的行不列;shell 迴圈那幾步照上面原文整段跑):`)
    for (const l of uniq) console.log(`  ${l}`)
  }
  if (result.picked.length) console.log('\n實跑(每步獨立 bash -eo pipefail、逐步 OK / FAIL + 日誌、最後失敗數):同樣的參數加 --run(可加 --job=<a,b> 只跑某幾個 job)')
  }
}
