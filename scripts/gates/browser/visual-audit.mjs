#!/usr/bin/env node
/**
 * @implements AGENTS.md#稽核 canonical 「git diff + direct consumer | `visual-audit --scope=changed`(default)」
 * @gate-contract
 *   保證: PR 改到的每個元件,其 `scripts/data/visual-assertions.json` 場景在真瀏覽器裡渲染成功(play() 不丟例外),
 *         且掛在場景上的幾何 / 顏色斷言(equalHeight / padding4Sided / gap / color;判定住 lib/visual-audit-geometry.mjs)
 *         全部成立、選擇器都找得到元素 —— 不會有「斷言的元素改名後靜默變綠」。
 *   紅: 任一場景 render error、任一斷言不成立、任一選擇器找不到元素 → 印場景 id 與數字並 exit 1;
 *       `--scope=changed` 找不到可比對的 base(或明確給的 --base 不存在)→ INSTRUMENT-FAIL exit 1,不猜、不退回。
 *       畫面裡的圖(<img> / CSS 背景圖)載入失敗或等不到(遠端連不到、逾時)→ 該場景 INSTRUMENT-FAIL、點名網址、計入 render error
 *       (--update-baseline 時也 exit 1,且這張不寫進基準)—— 不拍灰底、不讓它變成假差異(2026-10-14,run 38502930713 FileViewer 68.7%)。
 *       開完 story / 滑過之後 10 秒內等不到「沒有排隊中的短計時器(≤ 2 秒)、沒有進行中的有限動畫、連續 10 格靜止」→ 該場景 INSTRUMENT-FAIL、
 *       點名場景與還在排隊的延遲,計入 render error(2026-10-14 起取代滑過後固定睡 250ms、互動類開完固定睡 1200ms:
 *       Tooltip 500ms 延遲開啟落在截圖前後,重拍後立刻再比就差 0.49%;lib/launch-browser.mjs「計時器帳本」區塊)。
 *       截圖前清不掉圖片解碼 / 光柵快取或之後等不到靜止 → 同樣 INSTRUMENT-FAIL(lib「截圖前的確定性」:無限動畫停在第 0 毫秒、
 *       圖片在最終尺寸重新光柵 —— 同一個最終畫面拍兩次必須逐位元組相同,重拍 job 的穩定性那一步才有意義)。
 *       歷史紅燈:2026-09-12 前選擇器找不到會被吞成通過;2026-09-29 前 `git diff main...HEAD` 在沒有本地 main 的
 *       乾淨 checkout 裡靜默落回工作樹 → 算出 0 個元件 → exit 0 假綠(M37)。
 *   綠: 改到的元件全部場景渲染成功、斷言成立;沒改到任何元件時印出 base 與「無 scenario 可跑」後綠(base 已 rev-parse 驗證存在)。
 *       對照組:判定函式 56 題在 scripts/tests/gates/browser/test-visual-audit.mjs(含合成 DOM 讀值),`--base=<不存在的 ref>` 必 INSTRUMENT-FAIL。
 *       量法:靜態 storybook + Playwright 逐場景 getBoundingClientRect / getComputedStyle / canvas 讀像素,不看 class 名。
 *
 * visual-audit — 全自動視覺稽核(Layer A mechanical + screenshot 給 Layer B /visual-audit skill 用)
 *
 * ── Layer 分工 ──
 * Layer A(本 script,mechanical)
 *   1. 截圖每個關鍵 story(預設 1x PNG,`--retina` opt-in debug;neutral runtime evidence)
 *   2. WCAG 對比度掃描:每個 story 找可見文字和底色對比(任何顏色寫法;lib/visual-audit-contrast.mjs)。印出量了幾個、沒量幾個與原因、
 *      不足的清單;只有字色與底色都是 rgb 寫法的不足會擋(修前就會紅的那一種),其餘先列出不擋(2026-12-25 K169)
 *   3. 幾何 / 顏色 assertion(契約、讀值、判定全住 lib/visual-audit-geometry.mjs:equalHeight / padding4Sided / gap / color)
 *      **2026-09-12 修了兩件事**:
 *      (a) 選擇器找不到原本**靜默吞掉當通過** —— 那讓「選擇器打錯 / 元素改名 / story 改版後元素消失」
 *          三種真實回歸全部變綠燈,補再多斷言都不可信。現在記成 `selectorMissing` 違規。
 *          真的不適用就不要在該 scenario 掛那條斷言,不該靠引擎幫忙吞。
 *      (b) 開始補真的斷言(在這之前 124 個 scenario 有 0 個 `assertions` → geometryViolations 恆空,
 *          這條管線等於死碼)。
 *      **2026-09-29 再修兩個查實的缺陷**(待辦總帳 OE8;對照組 scripts/tests/gates/browser/test-visual-audit.mjs):
 *      (c) padding4Sided 只會四邊互比、只量第一個元素 —— Field 家族(`0 12 0 12`)恆假紅;現在認 symmetric all / horizontal / vertical,
 *          且對選到的全部元素判。
 *      (d) gap 用 `parseFloat(computed gap) || 0` —— grid 只設 column-gap 時 computed 是 `"normal 12px"` → NaN → 0 → 假紅;
 *          row / column 不同值只讀到 row。現在逐軸讀 row-gap / column-gap,`normal` 讀成 0(那一軸畫出來就是 0),可指定 axis。
 *      場景另可帶 `globals`({ theme, density }):同一則 story 用深色主題 / 另一密度再拍一張(檔名另取、基準圖另一槽);
 *      值域封閉在 lib(不認得的 global 被 Storybook 靜默忽略、不認得的值會照寫進 `data-theme` 但沒有那套 token → 拍到淺色卻當深色 = 假覆蓋;
 *      對照組 2026-09-29:`theme:dark` 讀回 `<html data-theme="dark">` + body 近黑,`theme:hc` 讀回 `data-theme="hc"` + body 純白)。
 *   4. 產出 <absolute-git-dir>/governance-runtime/evidence/visual/visual-audit/report.json
 *      (`--matrix` 那一趟寫 report-matrix.json:排程先跑像素比對、再跑矩陣,同名會把每個場景的像素差蓋掉;BL-320)
 *
 * Layer B(`/visual-audit` skill,AI judgement)
 *   讀 neutral runtime PNG 做「設計合理性」判斷(箭頭不壓文字 / Badge 位置合理 / typography 選對 level)——
 *   這類 pattern recognition mechanical 做不到。
 *
 * ── Scope(對齊 CLAUDE.md 稽核三級 policy)──
 *   --scope=changed       (default) 讀 git diff 自動掃動到的 component + direct consumer
 *   --scope=component:NAME          單一元件全 story(e.g. component:DatePicker)
 *   --scope=all                     full DS-wide(user 說要發版或稽核 / token 大改 / 超過 90 天沒跑)
 *   --urls=<csv>                    跑外部 URL(產品 app route,非 Storybook)
 *   --extra-scenarios=<json>        另加幾則 Storybook story([{ id, file }],只拍圖、沒有斷言;給 user-review-page.mjs --measure
 *                                   補拍範例檔裡沒有 curated 場景的 story。走同一條 Storybook 渲染與穩定截圖路徑,不改 curated 清單與基準圖)
 *   --review-states=<json>          (同上,只給 --measure;BL-329)每一張另記範例本身的框(lib/example-roots-probe.mjs),並對頁上
 *                                   「滑過才出現」那幾區的每一列逐列真實滑過、拍狀態圖(lib/hover-reveal-probe.mjs,與 BL-272 閘同一份量具),
 *                                   寫進 report.json 的 scenarios[].review。靜態那張的對比 / 斷言 / 基準比對都在滑過之前做完,不受影響。
 *                                   JSON 的 interact 列出的場景(檔名)另拍點擊與鍵盤聚焦的狀態圖:每塊範例用鍵盤 Tab 進去一次(--focus-r<塊>)、
 *                                   每一種可點的東西各點一次(--click-r<塊>-<種>,每點一個都重開 story,點完的狀態不帶到下一個)
 *   --update-baseline               把這次拍的圖寫成基準圖;另寫 example-blocks.json(每一張的範例框、說明字框與骨架,綁那張圖的 sha256),
 *                                   歸因報告拿參考版與這一版的兩份證「只有說明字變」(BL-1033)。量不到只記原因,不影響拍照
 *   --align-plan=<json> --align-side=old|new
 *                                   只拍清單裡那幾張(visual-baseline-diff-report.mjs --write-align-plan 寫的),把說明字推到別的小數位置的範例
 *                                   搬到兩版原來的位置各拍一次,寫 example-aligned.json(lib/example-align.mjs;BL-1199)。不比基準、不寫 report.json;
 *                                   清單寫了 standalone 的那幾張(規格表的間距變了)再把每一塊元件單獨留下各拍一次(BL-1038),一張多 1–25 秒(看頁上有幾塊元件);
 *                                   示範圖的取法要跟原本那次一樣(檢視頁那次帶 --no-diff,這裡也帶)
 *
 * ── 使用 ──
 *   npm run visual-audit               # 自動啟 storybook + 跑 Layer A + 關閉(headless)
 *   npm run visual-audit:headed        # 同上但帶 browser UI(debug)
 *   node scripts/gates/browser/visual-audit.mjs      # 假設 storybook 已在 :6006 跑
 *
 * ── Exit code ──
 *   0 = 無 violation
 *   1 = 有 contrast / geometry violation(CI 可用此 gate commit)
 */

import { describeDeterministicImageFailures, INSTRUMENT_FAIL_MARKER, launchBrowser, openStory, prepareStableScreenshot, StoryRenderInstrumentError, trackImageRequests, waitForImages } from '../../lib/launch-browser.mjs'
import { changedFiles } from '../../lib/git-changed-files.mjs'
import { installShiftedDate } from '../../lib/shifted-date.mjs'
import { AxeBuilder } from '@axe-core/playwright'
import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'
import { createHash } from 'node:crypto'
import { writeFile, readFile } from 'node:fs/promises'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import {
  ensureRuntimeEvidenceDirectory,
  prepareRuntimeEvidenceFile,
  resolveRuntimeEvidencePath,
} from '../../lib/governance-runtime-evidence.mjs'
import {
  ensureVisualBaselineDirectory,
  prepareVisualBaselineFile,
  resolveVisualBaselinePath,
} from '../../lib/governance-visual-baselines.mjs'
import {
  executeVisualInteraction,
  normalizeVisualInteraction,
} from '../../lib/visual-audit-interaction.mjs'
import {
  assertionsForMatrixCell,
  judgeGeometryAssertion,
  normalizeGeometryAssertion,
  normalizeScenarioGlobals,
  readGeometryInPage,
  storybookGlobalsQuery,
} from '../../lib/visual-audit-geometry.mjs'
import { CATEGORY_HUES, describeTextContrast, judgeTextContrast, KNOWN_CONTRAST_PATH, readTextContrastInPage } from '../../lib/visual-audit-contrast.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { ALIGNED_FILE, ALIGNED_KIND, ALIGN_PLAN_KIND, blocksOf, EXAMPLE_BLOCKS_FILE, EXAMPLE_BLOCKS_KIND } from '../../lib/caption-only-change.mjs'
import { measureExamples, shootAlignedPlan, shootStandalone } from '../../lib/example-align.mjs'
import { EXAMPLE_ROOTS_PROBE, docLayoutChunkPaths } from '../../lib/example-roots-probe.mjs'
import { HOVER_REVEAL_PROBE } from '../../lib/hover-reveal-probe.mjs'
import { createRenderHealthMonitor } from '../../lib/storybook-render-health.mjs'
import { visualAuditExitCode, emptyScopeVerdict, largestDiffBlock, pixelDiffExceedsBudget, PIXEL_DIFF_BLOCK_BUDGET, PIXEL_DIFF_PCT_BUDGET, VISUAL_AUDIT_JUDGEMENTS } from '../../lib/visual-audit-exit-policy.mjs'
import { formatInstrumentFailureAnnotation, formatVisualAuditAnnotations, inGitHubActions, visualAuditFailureItems, visualAuditReportFile } from '../../lib/visual-audit-annotations.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const PROJECT_ROOT = join(__dirname, '../../..')
const OUT_DIR = ensureRuntimeEvidenceDirectory({ repoRoot: PROJECT_ROOT, relativePath: 'visual/visual-audit' })
const ASSERTIONS_PATH = join(PROJECT_ROOT, 'scripts/data/visual-assertions.json')
const DEFAULT_STORYBOOK_URL = 'http://127.0.0.1:6006'
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md:69 「裝到的 7.1.0 預設 `threshold = 0.1`」 —— 這裡寫出來是為了比對報告印得出用的值,不是另訂
const PIXEL_DIFF_THRESHOLD = 0.1 // pixelmatch threshold (0=strict, 1=loose)

// ── Args parse(支援 --flag 和 --key=value)─────────────────────────────────
const ARG_LIST = process.argv.slice(2)
const ARGS_SET = new Set(ARG_LIST.filter((a) => !a.includes('=')))
const ARGS_KV = Object.fromEntries(
  ARG_LIST.filter((a) => a.includes('=')).map((a) => {
    const eq = a.indexOf('=')
    return [a.slice(0, eq), a.slice(eq + 1)]
  }),
)
const AUTO_START = ARGS_SET.has('--auto-start')
// --static-dir=<目錄>:服務指定的那份建置(user-review-page.mjs --measure 拍上一個發布 tag 與 head 兩份建置用);--static = 本 repo 的 storybook-static
const STATIC_DIR = ARGS_KV['--static-dir'] ? resolve(ARGS_KV['--static-dir']) : null
const STATIC_STORYBOOK = ARGS_SET.has('--static') || Boolean(STATIC_DIR)
const HEADED = ARGS_SET.has('--headed')
const RETINA = ARGS_SET.has('--retina') // 預設 1x,Layer B AI 可讀(2x 超 2000px 限制);--retina opt-in for debug
const SCOPE = ARGS_KV['--scope'] ?? 'changed' // changed | all | component:<name>
const URLS = ARGS_KV['--urls'] // CSV of URLs,overrides scenario mode
const NO_A11Y = ARGS_SET.has('--no-a11y') // skip @axe-core/playwright(default runs)
const NO_DIFF = ARGS_SET.has('--no-diff') // skip baseline pixel diff
const UPDATE_BASELINE = ARGS_SET.has('--update-baseline') // copy new snapshots as baseline
// --judge=stability | content:結束碼與指名行只看那一半(BL-308;分法住 lib/visual-audit-exit-policy.mjs)。
// content 不重拍,讀同一個 job 上一步 --judge=stability 寫下的 report.json —— 判的就是那一批圖。
const JUDGE = ARGS_KV['--judge'] ?? 'all'
if (!Object.hasOwn(VISUAL_AUDIT_JUDGEMENTS, JUDGE) || (UPDATE_BASELINE && JUDGE !== 'all')) {
  console.error(`[visual-audit] --judge 只收 ${Object.keys(VISUAL_AUDIT_JUDGEMENTS).join(' / ')},而且不能和 --update-baseline 一起用(收到 ${JUDGE})`)
  process.exit(1)
}
// 檢視頁同機量測(user-review-page.mjs --measure 才帶;BL-329):每一張另記範例本身的框,並對頁上「滑過才出現」那幾區的每一列
// 逐列滑過再拍一張狀態圖。值 = JSON 檔 { docChunks: ['/assets/<說明版面模組>-<hash>.js', …], interact?: ['<場景檔名>.png', …] }
//(說明 / 範例的分法見 lib/example-roots-probe.mjs;interact = 另拍點擊與鍵盤聚焦狀態圖的場景,由 --measure 依改到的檔決定)
const REVIEW_STATES = ARGS_KV['--review-states'] ? JSON.parse(readFileSync(ARGS_KV['--review-states'], 'utf8')) : null
if (REVIEW_STATES && (!Array.isArray(REVIEW_STATES.docChunks) || REVIEW_STATES.docChunks.some((p) => typeof p !== 'string' || !/^\/assets\/[^/]+\.js$/.test(p))
  || (REVIEW_STATES.interact !== undefined && (!Array.isArray(REVIEW_STATES.interact) || REVIEW_STATES.interact.some((f) => typeof f !== 'string' || !f.endsWith('.png')))))) {
  console.error('[visual-audit] --review-states 的 JSON 要有 docChunks: [\'/assets/<名>.js\', …](interact 若有 = [\'<場景檔名>.png\', …])')
  process.exit(1)
}
// 對齊重拍(BL-1199):old = 參考版那棵樹、new = 這一版;兩邊讀同一份清單
const ALIGN_SIDE = ARGS_KV['--align-side'] ?? null
const ALIGN_PLAN = ARGS_KV['--align-plan'] ? JSON.parse(readFileSync(ARGS_KV['--align-plan'], 'utf8')) : null
if ((ALIGN_PLAN || ALIGN_SIDE) && (ALIGN_PLAN?.kind !== ALIGN_PLAN_KIND || ALIGN_PLAN.schemaVersion !== 1 || !['old', 'new'].includes(ALIGN_SIDE) || UPDATE_BASELINE || JUDGE !== 'all' || REVIEW_STATES)) {
  console.error('[visual-audit] --align-plan 要是 visual-baseline-diff-report.mjs --write-align-plan 寫的清單、配 --align-side=old|new,而且不能和 --update-baseline / --judge / --review-states 一起用')
  process.exit(1)
}
const REVIEW_INTERACT = new Set(REVIEW_STATES?.interact ?? [])
// 示範圖(picsum / pravatar)的取法(2026-10-14,lib/launch-browser.mjs「圖片就緒」):截圖要跟已提交基準圖比、或要寫成基準圖時
// 一律 'network'(基準圖裡是真圖,換成合成圖等於改基準 —— R3 要 user 逐張核准);--no-diff 且不寫基準(PR 的 scope=changed 那一跑:
// 只看對比 / 幾何斷言)用 'local'(同尺寸本機合成圖),那一跑的結果就不取決於第三方主機連不連得到。
const DEMO_IMAGES = NO_DIFF && !UPDATE_BASELINE ? 'local' : 'network'
let storybookUrl = ARGS_KV['--storybook-url'] ?? DEFAULT_STORYBOOK_URL
if (AUTO_START && STATIC_STORYBOOK) {
  console.error('[visual-audit] --auto-start 與 --static 二擇一')
  process.exit(1)
}
// Dim 51 theme/density matrix。現行矩陣只跑 (light / dark) × (density-md / density-lg) 共 4 cells;
// RTL 明確不支援(舊 CLI 別名 `theme-density-rtl` 2026-11-15 拿掉:repo 內 0 個呼叫者,名字還會被誤當 RTL coverage)。
// Storybook globals 對齊 .storybook/preview.tsx 的 theme={light|dark}、density={md|lg}。
const MATRIX = ARGS_KV['--matrix'] // 'theme-density' | undefined
const REPORT_FILE = visualAuditReportFile(MATRIX)
// 2026-06-11 dim 51 真落地:MATRIX_CELLS 原為 dead code(定義後 main loop 從未消費 = doc-claim ≠ code)。
// 同時修 cell 清單造假:preview.tsx globals 真值只有 theme{light,dark} × density{md,lg} —
// 原 hc / dir:rtl cell 注入未知 global = Storybook 靜默忽略 = 截到的其實是 light/ltr(假覆蓋)。
// RTL 已明確不支援；high-contrast 也尚無 baseline 槽。兩者都不得虛構為現行 coverage。
const MATRIX_CELLS = MATRIX === 'theme-density'
  ? [
      { theme: 'light', density: 'md', label: 'light-md' },
      { theme: 'dark', density: 'md', label: 'dark-md' },
      { theme: 'light', density: 'lg', label: 'light-lg' },
      { theme: 'dark', density: 'lg', label: 'dark-lg' },
    ]
  : []
if (MATRIX_CELLS.length && UPDATE_BASELINE) {
  console.error('[visual-audit] --matrix 與 --update-baseline 不可併用(cell 截圖無 baseline 槽,會污染 baseline)')
  process.exit(1)
}

// ── 主 scenario 清單 ────────────────────────────────────────────────────────
// 讀 assertions.json 取 scenario — fail-closed(2026-07-14 dim-66 修:原 silent fallback
// 內建 8-scenario 子集會讓 CI「DS-wide」宣稱靜默降級成 8 張截圖假綠;manifest 是 committed
// SSOT,讀不到 = broken state,必 fail-loud,對齊 feedback_ssot_mechanical_p0_not_p1_warn)。
let ASSERTIONS = {}
try {
  const raw = await readFile(ASSERTIONS_PATH, 'utf-8')
  ASSERTIONS = JSON.parse(raw)
  if (
    !ASSERTIONS
    || typeof ASSERTIONS !== 'object'
    || Array.isArray(ASSERTIONS)
    || !Array.isArray(ASSERTIONS.scenarios)
  ) {
    throw new Error('root must be an object with a scenarios array')
  }
  ASSERTIONS.scenarios = ASSERTIONS.scenarios.map((scenario, index) => {
    if (!scenario || typeof scenario !== 'object' || Array.isArray(scenario)) {
      throw new Error(`scenarios[${index}] must be an object`)
    }
    const interaction = normalizeVisualInteraction(
      scenario.interaction,
      `scenarios[${index}].interaction`,
    )
    // 斷言與 globals 的契約在這裡就驗完(lib/visual-audit-geometry.mjs):未知 type / 欄位 / symmetric / axis / 主題值 → 整個 run 停,
    // 不讓一條寫壞的斷言進瀏覽器後被當成「選不到」或被靜默忽略
    if (scenario.assertions !== undefined && !Array.isArray(scenario.assertions)) {
      throw new Error(`scenarios[${index}].assertions must be an array`)
    }
    const assertions = scenario.assertions?.map((assertion, j) => normalizeGeometryAssertion(assertion, `scenarios[${index}].assertions[${j}]`))
    const globals = normalizeScenarioGlobals(scenario.globals, `scenarios[${index}].globals`)
    return {
      ...scenario,
      ...(interaction ? { interaction } : {}),
      ...(assertions ? { assertions } : {}),
      ...(globals ? { globals } : {}),
    }
  })
} catch (err) {
  console.error(`[visual-audit] FATAL: scripts/data/visual-assertions.json 讀取/契約驗證失敗(${err.message})— fail-closed,不做內建 fallback`)
  if (inGitHubActions()) console.log(formatInstrumentFailureAnnotation(`visual-assertions.json 讀取/契約驗證失敗:${err.message}`))
  process.exit(1)
}

// ── Helpers ─────────────────────────────────────────────────────────────────

async function ensureOutDir() {
  ensureRuntimeEvidenceDirectory({ repoRoot: PROJECT_ROOT, relativePath: 'visual/visual-audit' })
}

async function waitForStorybook(url, maxWaitMs = 120_000) {
  const start = Date.now()
  while (Date.now() - start < maxWaitMs) {
    try {
      const res = await fetch(url + '/iframe.html')
      if (res.ok) return true
    } catch {}
    await new Promise((r) => setTimeout(r, 1000)) // 固定等待:輪詢間隔,等的是伺服器回應
  }
  return false
}

// ── Contrast scan:讀值與判定都住 lib/visual-audit-contrast.mjs ────────────────
const KNOWN_CONTRAST = JSON.parse(readFileSync(join(PROJECT_ROOT, KNOWN_CONTRAST_PATH), 'utf8')).rows
async function scanContrast(page, story) {
  return judgeTextContrast(await page.evaluate(readTextContrastInPage, { categoryHues: CATEGORY_HUES }), { known: KNOWN_CONTRAST, story })
}

// ── Geometry assertions ──────────────────────────────────────────────────────

// 讀值(readGeometryInPage,瀏覽器端,對選到的**全部**元素)→ 判定(judgeGeometryAssertion,純函式)。
// 兩者都住 lib/visual-audit-geometry.mjs,判定表與合成 DOM 對照組在 scripts/tests/gates/browser/test-visual-audit.mjs(2026-09-29,OE8)。
// 2026-09-12 起的既有語意不變:**選不到元素 = selectorMissing 違規,不是跳過**(`$$eval` 選不到只回空陣列、不丟例外,
// 判定端把空陣列判成 selectorMissing;選擇器語法壞掉會丟例外,走 catch 記同一種違規)。
// 原本這裡靜默吞掉,理由寫「story 可能沒 render 該元素」—— 但那讓「選擇器打錯」「元素被改名」「story 改版後元素消失」
// 三種真實回歸全部變成綠燈。真的不適用的場景應該不要在該 scenario 掛那條斷言,而不是靠引擎幫忙吞。
async function runGeometryAssertions(page, assertions) {
  if (!assertions || assertions.length === 0) return []
  const violations = []
  for (const a of assertions) {
    try {
      const measured = await page.$$eval(a.selector, readGeometryInPage, a)
      violations.push(...judgeGeometryAssertion(a, measured))
    } catch (err) {
      violations.push({
        assertion: a.name,
        type: 'selectorMissing',
        selector: a.selector,
        error: String(err?.message ?? err).slice(0, 160),
      })
    }
  }
  return violations
}

// ── 檢視頁同機量測:範例框與狀態圖(--review-states;BL-329)──────────────────────────────
// 狀態圖的檔名 = 靜態那張的檔名 + `--hover-r<區塊序>-<列序>` / `--focus-r<範例塊>` / `--click-r<範例塊>-<種的雜湊>`;
// 同一份建置、同一則 story 序號與種類固定,改前改後兩份建置照檔名配對。
const REVIEW_STATE_ATTR = 'data-review-state-target'
const REVIEW_STATE_KINDS = new Set(['hover', 'focus', 'click'])
const reviewStateFile = (file, kind, key) => {
  // 檔名 = 場景檔名--種類-鍵;種類或鍵不對就丟出(拍成 x--r0-0-undefined.png 這種名字,兩份量測照樣對得上、卻看不出是哪一種狀態圖)
  if (!REVIEW_STATE_KINDS.has(kind) || typeof key !== 'string' || !/^r\d+(?:-[\w-]+)?$/.test(key)) throw new Error(`reviewStateFile:種類 ${kind} / 鍵 ${key} 不對`)
  return file.replace(/\.png$/, `--${kind}-${key}.png`)
}

/** 這一刻畫面裡範例本身的框(lib/example-roots-probe.mjs);量不到 → { roots: null, problem }。mark = 另標範例塊與要點的東西(回 targets);under = 另量說明字底下有沒有東西(證「只有說明字變」要用,多拍一張)。 */
async function readExampleRoots(page, { mark = false, under = false, chunks = REVIEW_STATES.docChunks } = {}) {
  const docChunks = chunks.map((p) => new URL(p, storybookUrl).href)
  try {
    return under ? await measureExamples(page, { docChunks }) : await page.evaluate(EXAMPLE_ROOTS_PROBE, { docChunks, mark })
  } catch (error) {
    return { roots: null, docText: 0, problem: `範例框量測丟例外:${String(error?.message ?? error).split('\n')[0]}` }
  }
}

/** 重拍基準圖用:這份建置的說明版面模組在哪幾個 chunk(建置與原始碼同一棵樹)。--storybook-url 指到別處時讀不到建置目錄 → [],量測記「分不出說明字」。 */
let layoutChunkCache = null
function layoutChunks() {
  if (layoutChunkCache) return layoutChunkCache
  const staticDirectory = AUTO_START || STATIC_STORYBOOK ? STATIC_DIR ?? join(PROJECT_ROOT, 'storybook-static') : null
  const helpers = join(PROJECT_ROOT, 'packages/design-system/src/stories-helpers')
  const assets = staticDirectory ? join(staticDirectory, 'assets') : null
  layoutChunkCache = assets && existsSync(assets) && existsSync(helpers)
    ? docLayoutChunkPaths(readdirSync(helpers, { recursive: true }).map((path) => `stories-helpers/${String(path)}`), readdirSync(assets))
    : []
  return layoutChunkCache
}
/** 對齊重拍一張:先照原樣再拍一次,跟清單上那張一個位元組都不差才往下(不然搬的不是那一張);拍不成只記原因,那一張照原路問 user。 */
async function alignScenario(page, scenario) {
  const label = scenario.id ?? scenario.url
  const planned = ALIGN_PLAN.scenarios[scenario.file]
  const settle = (p) => prepareStableScreenshot(p, { label })
  await settle(page)
  const pngSha256 = createHash('sha256').update(await page.screenshot({ fullPage: false })).digest('hex')
  if (pngSha256 !== planned[`${ALIGN_SIDE}Sha256`]) return { pngSha256, problem: '再拍一次跟原本那張不同' }
  try {
    const shots = await shootAlignedPlan(page, planned.pairs, ALIGN_SIDE, { measure: (p) => readExampleRoots(p, { chunks: layoutChunks() }), settle })
    if (!planned.standalone) return { pngSha256, shots }
    await settle(page)
    return { pngSha256, shots, standalone: await shootStandalone(page, planned.standalone, ALIGN_SIDE, { docChunks: layoutChunks().map((p) => new URL(p, storybookUrl).href) }) }
  } catch (error) {
    return { pngSha256, problem: `對齊重拍丟例外:${String(error?.message ?? error).split('\n')[0]}` }
  }
}
/** 重拍基準圖時每一張的量測:檔名 → { pngSha256, …EXAMPLE_ROOTS_PROBE 的回傳 }。 */
const exampleBlocks = new Map()

/** 拍一張狀態圖:等反應停、畫面健康、截圖前的確定性,再記那一刻的範例框。 */
async function shootReviewState(page, health, label, file) {
  await health.assertHealthy({ label })
  await prepareStableScreenshot(page, { label })
  await page.screenshot({ path: prepareRuntimeEvidenceFile({ repoRoot: PROJECT_ROOT, explicitRoot: OUT_DIR, relativePath: file }), fullPage: false })
  return readExampleRoots(page)
}

/**
 * 狀態圖:用 BL-272 閘的同一份量具(lib/hover-reveal-probe.mjs)找出頁上「滑過才出現」那幾區的每一列(含停用列;同區的列都滑,
 * 改前沒有滑過操作、改後才有的列也拍得到),逐列用真實指標滑過(與 curated 場景的 interaction 同一支 executeVisualInteraction、
 * 同一套證據式等待),拍一張、記那一刻的範例框。某一列滑不到 / 等不到 → 那一張不寫檔並記原因(判定端讀成「量不到」,不當成沒變)。
 */
async function captureReviewStates(page, scenario, renderHealth, reopen) {
  const label = scenario.id ?? scenario.url
  // 點擊 / 聚焦要點哪些(在滑過之前、剛開好的畫面上列):interact 沒列到的場景不拍這兩種
  const interact = REVIEW_INTERACT.has(scenario.file)
  const listed = interact ? await readExampleRoots(page, { mark: true }) : null
  let marked
  try {
    marked = await page.evaluate(HOVER_REVEAL_PROBE, { control: null, mark: REVIEW_STATE_ATTR })
  } catch (error) {
    return { states: [], statesProblem: `找滑過才出現的列時丟例外:${String(error?.message ?? error).split('\n')[0]}` }
  }
  const rows = marked.regions.flatMap((r) => r.rows.filter((x) => x.key).map((x) => ({ key: x.key, label: x.label, group: r.group, region: r.region })))
  const states = []
  for (const row of rows) {
    const file = reviewStateFile(scenario.file, 'hover', row.key)
    const imageLedger = trackImageRequests(page)
    try {
      await executeVisualInteraction(page, { action: 'hover', selector: `[${REVIEW_STATE_ATTR}="${row.key}"]` }, {
        settle: (p) => waitForImages(p, { ledger: imageLedger, label: `${label} 滑過 ${row.key}`, pendingTimers: true }),
      })
      const { roots, problem } = await shootReviewState(page, renderHealth, `${label} 滑過 ${row.key}`, file)
      states.push({ file, kind: 'hover', ...row, roots, ...(problem ? { problem } : {}) })
    } catch (error) {
      states.push({ file, kind: 'hover', ...row, error: String(error?.message ?? error).split('\n')[0] })
    } finally {
      imageLedger.dispose()
    }
  }
  if (!interact) return { states, unclassified: marked.unclassified.length }
  if (!listed?.targets) return { states, unclassified: marked.unclassified.length, interact: true, interactProblem: listed?.problem ?? '列不出要點的東西' }
  // 鍵盤聚焦:每塊範例從它前面按一次 Tab(lib/visual-audit-interaction.mjs focus);指標先移開,滑過的樣子不帶進來,
  // 再標一次範例塊(滑過時重畫的元素會丟掉上一次的標記)
  await page.mouse.move(0, 0)
  const forFocus = await readExampleRoots(page, { mark: true })
  let health = renderHealth
  for (const t of (forFocus.targets ?? listed.targets).filter((x) => x.focusable)) {
    const key = `r${t.root}`
    const file = reviewStateFile(scenario.file, 'focus', key)
    let imageLedger = null
    try {
      // 上一塊聚焦時把這一塊收掉了(焦點離開、浮層關起來)→ 重開 story、再標一次
      if (await page.locator(`[data-review-root="${t.root}"]`).count() !== 1) {
        health = await reopen()
        await readExampleRoots(page, { mark: true })
      }
      imageLedger = trackImageRequests(page)
      const done = await executeVisualInteraction(page, { action: 'focus', selector: `[data-review-root="${t.root}"]` }, {
        settle: (p) => waitForImages(p, { ledger: imageLedger, label: `${label} 聚焦 ${key}`, pendingTimers: true }),
      })
      const { roots, problem } = await shootReviewState(page, health, `${label} 聚焦 ${key}`, file)
      states.push({ file, kind: 'focus', key, label: done.focused, roots, ...(problem ? { problem } : {}) })
    } catch (error) {
      states.push({ file, kind: 'focus', key, label: '', error: String(error?.message ?? error).split('\n')[0] })
    } finally {
      imageLedger?.dispose()
    }
  }
  // 點擊:每一種各點一次,點之前重開 story(上一個點開的浮層 / 改掉的狀態不帶過來),重開後同一支量具再標一次、找同一個鍵
  for (const c of listed.targets.flatMap((t) => t.clicks)) {
    const file = reviewStateFile(scenario.file, 'click', c.key)
    let imageLedger = null
    try {
      const health = await reopen()
      const again = await readExampleRoots(page, { mark: true })
      if (!again.targets?.some((t) => t.clicks.some((x) => x.key === c.key))) throw new Error(`重開以後找不到同一個要點的東西(${c.key})`)
      imageLedger = trackImageRequests(page)
      await executeVisualInteraction(page, { action: 'click', selector: `[data-review-click="${c.key}"]` }, {
        settle: (p) => waitForImages(p, { ledger: imageLedger, label: `${label} 點 ${c.key}`, pendingTimers: true }),
      })
      const { roots, problem } = await shootReviewState(page, health, `${label} 點 ${c.key}`, file)
      states.push({ file, kind: 'click', key: c.key, label: c.label, roots, ...(problem ? { problem } : {}) })
    } catch (error) {
      states.push({ file, kind: 'click', key: c.key, label: c.label, error: String(error?.message ?? error).split('\n')[0] })
    } finally {
      imageLedger?.dispose()
    }
  }
  return { states, unclassified: marked.unclassified.length, interact: true }
}

// ── Main ────────────────────────────────────────────────────────────────────

async function auditScenario(browser, scenario, opts = {}) {
  // deviceScaleFactor 預設 1(非 retina)— 2x retina 會讓 snapshot 寬度達 2880px,
  // 超過 AI sub-agent 的 image-dimension 限制(2000px),導致 Layer B 跑不了。
  // Mechanical Layer A 用 1x 夠用(contrast / geometry 量測與 DPI 無關)。
  // 若真需 retina debug,傳 opts.retina=true。
  if (!sharedContext) {
    sharedContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: opts.retina ? 2 : 1,
    })
    sharedPage = await sharedContext.newPage()
    await installShiftedDate(sharedPage)
  }
  const page = sharedPage
  // 互動之後的 render-health 複驗用(openStory 回傳前已驗過一次;這支在 openStory 之後才掛,只看互動期間的例外 / 缺檔)
  let renderHealth = null
  // 確定性破圖(RFC 保留名稱、同源 404、示範圖主機上真站沒有的網址):照拍、不擋,但寫進 report.json 並印出來 —— 照拍 ≠ 靜默拍下
  let images = null
  let interactionResult = scenario.interaction
    ? { status: 'not-run', action: scenario.interaction.action, selector: scenario.interaction.selector }
    : null
  // 凍結系統「日期」(2026-07-07 根治 VR 換日假 breach):日期元件內部 new Date()(Calendar today
  // 圈 calendar.tsx 的 resolvedToday / DateGrid today bar)隨真實日期漂移 → baseline 每隔幾天假 breach
  // (anchor:calendar-event-publishing 0.503%,diff 量 = today 標記移格固定像素)。
  // ⚠️ 不用 page.clock.setFixedTime:它底層連 requestAnimationFrame 一起假化 → FileViewer
  // fit-to-page 排在 rAF 的邏輯永不執行,卡 100% 未 fit(vr4 run 28843769570 40.3% breach 實錘)。
  // addInitScript 只覆寫 Date / Date.now,rAF / timers / performance 全不動 — 對日期元件
  // deterministic、對動畫排程零副作用;時間與 calendar stories 釘的 2026-07-15 一致。
  // scenario 可有 .url(任意 URL,for product app routes)或 .id(Storybook story id)
  // 4-cell LTR-only matrix:opts.matrixCell { theme, density }。RTL 明確不支援，不存在 dir 軸。
  // 注入 Storybook globals query params(對齊 .storybook/preview.tsx 全域 toolbar):
  // 場景自己的 `globals`(深色版場景等,2026-09-29)先,--matrix 的 cell 蓋過去(cell 已寫進檔名,matrix 模式本來就是全矩陣)
  const matrixCell = opts.matrixCell
  const globalsParam = storybookGlobalsQuery({
    ...(scenario.globals ?? {}),
    ...(matrixCell ? { theme: matrixCell.theme, density: matrixCell.density } : {}),
  })
  const url = scenario.url
    ? scenario.url
    // demoFocus=on:基準圖要拍 user 在 Storybook 介面看到的畫面(預覽層的示範收尾只在管理介面 iframe 或帶此參數時才開;
    // 直接開 iframe.html 的儀器預設不收尾,見 storybook-config preview.tsx demoFocusEnabled)
    : `${storybookUrl}/iframe.html?id=${scenario.id}&viewMode=story&demoFocus=on${globalsParam}`

  try {
    // Interactive stories 的非 pointer 狀態由 play() 建立；manifest interaction 的 CSS :hover
    // 稍後由真實 Playwright pointer 建立。兩者都不可被 reset 覆蓋。
    const storyId = scenario.id ?? ''
    // 匹配 story id 含 interactive keywords(anywhere after '--'),不限於結尾
    const isInteractive =
      Boolean(scenario.interaction)
      || /--[a-z-]*(hover|focus|tooltip|click|interactive|pressed|active|swap|open-snapshot)[a-z-]*$/i.test(storyId)

    // 開 story(2026-09-25 起經共用的 openStory,lib/launch-browser.mjs):
    // 原本是 networkidle → 等 `<html data-demo-focus-settled>` 章(等不到 30 秒後 .catch 吞掉照樣往下)→ 固定睡 600 / 1200ms。
    // 現在由 openStory 證明:Storybook 回報這則 story 渲染完成 —— phase finished 已含 play 與 afterEach(示範收尾就在 afterEach 裡,
    // 章也是在那裡蓋的,所以不必再等章,舊建置沒有章也照樣成立)→ 畫面健康 → 字型載完 → 連續 10 影格無 DOM 變動、無進行中的有限動畫。
    // 等不到 = 儀器失效(點名 story、附 Storybook 錯誤原文與 404),計入 render error、exit 非零;壞掉的畫面不會被拍、也不會被寫成 baseline。
    // 圖片(2026-10-14,待辦總帳 R1e / R3):openStory 預設在靜止判定前等畫面裡每張圖 complete + naturalWidth > 0(10-14 起不再 decode(),見 lib「截圖前的確定性」),
    // 載入失敗 / 等不到 = 儀器失效並點名網址(lib「圖片就緒」區塊)。起因:PR 分支重拍 run 38502930713 的穩定性複拍,
    // fileviewer-open-snapshot.png 差 68.7% —— 第二張拍到 FileViewer 灰底舞台(picsum 的圖還沒到,縮放停在 100%),
    // 舊的等待只看「DOM 連續 10 影格不動」,而圖片下載完成不改 DOM。
    // demoImages:見 DEMO_IMAGES(要比基準 / 寫基準 = 'network' 真圖;--no-diff = 'local')。
    // pendingTimers(2026-10-14):靜止判定另要求「沒有排隊中的短計時器」(lib「計時器帳本」區塊)。取代互動類原本的「開完固定睡 1200ms」——
    // play / 渲染排下的延遲顯示(TooltipProvider delayDuration 500ms 等)在計時器到點前 DOM 完全不動,只看影格的靜止判定看不到它;
    // 固定睡 1200ms 是「計時器已經到點」的代理(M37),慢的機器上計時器晚到點照樣拍到一半。現在等的是計時器本身:到點、畫完、動畫跑完、
    // 連續 10 格靜止才拍;等不到(輪詢式的短計時器永遠在排隊)= 儀器失效、點名排隊中的延遲,計入 render error。
    const opened = await openStory(page, url, {
      demoImages: DEMO_IMAGES,
      settleFrames: 10,
      pendingTimers: true,
      notFound: ownedStaticServer?.notFound,
      navigationTimeoutMs: 45_000,
      // 互動類不動指標(play 建立的狀態、以及滑過場景之後要用的真實指標都不能被蓋掉);其餘把指標停到 (0,0),
      // 免得指標剛好停在圖示鈕上自動打開 tooltip
      beforeSettle: isInteractive ? null : (p) => p.mouse.move(0, 0),
    })
    images = opened.images
    renderHealth = createRenderHealthMonitor(page, { mode: scenario.url ? 'document' : 'storybook' })

    // 2026-09-23 前這裡會把非 interactive story 的焦點 blur 掉(浮層 autoFocus 的關閉鈕框、圖示鈕的焦點 tooltip)。
    // 現在「示範 = 滑鼠使用者」由 Storybook 預覽層做(storybook-config preview.tsx `settleDemoFocus`:每支 story 渲染完
    // 就放掉被判成鍵盤焦點又畫得出線的焦點,要留的 story 自己宣告 parameters.demoFocus='keep'),截圖儀器不再另有一份
    // 用 id regex 決定的規則 —— 那份規則把 user 在 Storybook 看得到的框擦掉才拍(M17 單一來源;story-rules.md 為 owner)。

    // A failed JS/CSS load can leave #storybook-root empty with HTTP 200 —— openStory 已在回傳前把它判成儀器失效
    //(render-health 同一支 lib),contrast/axe 不會在空畫面上空轉通過。

    if (scenario.interaction) {
      interactionResult = {
        status: 'running',
        action: scenario.interaction.action,
        selector: scenario.interaction.selector,
      }
      // 滑過之後的等待(2026-10-14 起取代固定睡 250ms,lib/visual-audit-interaction.mjs):與 openStory 第 8b + 9 步同一份判定 ——
      // 互動前開圖片帳本,滑過後等畫面裡每張圖載完、排隊中的短計時器到點(Tooltip 500ms 延遲開啟)、動畫跑完、
      // 連續 10 格靜止才拍;最後一格還有圖在路上(先預載再掛上)就回頭再等。等不到 = StoryRenderInstrumentError(點名本場景)。
      // 指標落點的證明在這之後才讀(拍照那一刻目標仍在受信任的指標下)。
      const imageLedger = trackImageRequests(page)
      try {
        const label = scenario.id ?? scenario.url
        const { settled: afterInteraction, ...executed } = await executeVisualInteraction(page, scenario.interaction, {
          settle: (p) => waitForImages(p, { ledger: imageLedger, label, pendingTimers: true }),
        })
        interactionResult = { status: 'passed', ...executed, settle: afterInteraction.settle }
        // Interaction can trigger a render crash after the initial healthy frame. Re-check the
        // root, page exceptions, and critical assets before taking evidence.
        await renderHealth.assertHealthy({ label })
        const seen = new Map([...(images?.deterministicFailures ?? []), ...afterInteraction.deterministicFailures].map((f) => [f.url, f]))
        images = { ...(images ?? { checked: 0, loaded: 0 }), afterInteraction: { checked: afterInteraction.checked, loaded: afterInteraction.loaded }, deterministicFailures: [...seen.values()] }
      } catch (interactionError) {
        interactionResult = {
          status: 'failed',
          action: scenario.interaction.action,
          selector: scenario.interaction.selector,
          error: interactionError.message,
        }
        throw interactionError
      } finally {
        imageLedger.dispose()
      }
    }

    if (ALIGN_PLAN) return { file: scenario.file, aligned: await alignScenario(page, scenario) }
    const screenshotPath = prepareRuntimeEvidenceFile({
      repoRoot: PROJECT_ROOT,
      explicitRoot: OUT_DIR,
      relativePath: scenario.file,
    })
    // 截圖前的確定性(2026-10-14,lib「截圖前的確定性」):無限動畫(轉圈、Skeleton 微光)停在第 0 毫秒、清圖片解碼 / 光柵快取後重新光柵 ——
    // 重拍後立刻再比的那一步要的是「同一個最終畫面 → 同一組像素」,不是「剛好在哪個相位 / 哪個解碼時序拍到」;做不到 = 儀器失效(點名本場景)
    await prepareStableScreenshot(page, { label: scenario.id ?? scenario.url })
    await page.screenshot({ path: screenshotPath, fullPage: false })
    // 檢視頁同機量測:這一張的範例框(說明字以外的那幾塊),在任何滑過之前讀
    const staticRoots = REVIEW_STATES ? await readExampleRoots(page, { under: true }) : null
    // 重拍基準圖時同樣記一份,綁這張圖的位元組(寫進 example-blocks.json,不進 report.json)
    if (UPDATE_BASELINE) exampleBlocks.set(scenario.file, { pngSha256: createHash('sha256').update(readFileSync(screenshotPath)).digest('hex'), ...(await readExampleRoots(page, { under: true, chunks: layoutChunks() })) })

    const contrast = await scanContrast(page, scenario.id ?? null)
    // 矩陣模式:寫死期望值的斷言只在它寫給的那一格驗(lib/visual-audit-geometry.mjs assertionsForMatrixCell);其他格略過的寫進 report
    const cellAssertions = assertionsForMatrixCell(scenario, opts.matrixCell)
    const geometry = await runGeometryAssertions(page, cellAssertions.applied)

    // ── axe-core a11y scan(2026-04-25,補 WCAG floor canonical 自動化)──
    // Canonical ladder(`# 稽核 canonical` 節)排序 WCAG 為 mechanical floor,但允許
    // DS spec documented exemption(incidental text / disabled / logotype / decorative)。
    // axe-core 不知 exemption,會誤報合法 disabled text 為 color-contrast violation。
    // 策略:disable axe `color-contrast`(Layer A `scanContrast` 已管含 exemption 邏輯),
    // 保留 axe 其他規則(aria-label / label-association / focus / landmark 等 axe 特長)。
    let a11yViolations = []
    if (!opts.noA11y) {
      try {
        const axe = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .disableRules([
            // Layer A scanContrast 已覆蓋且知 canonical ladder exemption;axe 無 exemption 會
            // 誤報 disabled/incidental text
            'color-contrast',
            // Radix portal 開啟時對 trigger 容器設 aria-hidden=true,其內 focusable 不 DOM-
            // hide(Radix canonical a11y pattern:screen reader 靠 aria-hidden 跳過,鍵盤由
            // focus trap 控)。axe 過度 flag,已知社群 false positive(axe-core issue #3259)。
            'aria-hidden-focus',
          ])
          .analyze()
        a11yViolations = axe.violations.map((v) => ({
          id: v.id,
          impact: v.impact,
          description: v.description,
          help: v.help,
          nodes: v.nodes.length,
        }))
      } catch (axeErr) {
        a11yViolations = [{ id: '_axe-error', impact: 'unknown', description: axeErr.message }]
      }
    }

    // ── pixel diff vs baseline(if baseline exists)──
    let diff = null
    if (!opts.noDiff) {
      const baselinePath = resolveVisualBaselinePath({
        repoRoot: PROJECT_ROOT,
        collection: 'curated',
        childPath: scenario.file,
      })
      if (existsSync(baselinePath)) {
        try {
          const current = PNG.sync.read(readFileSync(screenshotPath))
          const baseline = PNG.sync.read(readFileSync(baselinePath))
          if (current.width === baseline.width && current.height === baseline.height) {
            const diffImg = new PNG({ width: current.width, height: current.height })
            const diffPixels = pixelmatch(
              current.data,
              baseline.data,
              diffImg.data,
              current.width,
              current.height,
              { threshold: PIXEL_DIFF_THRESHOLD },
            )
            const total = current.width * current.height
            const pct = (diffPixels / total) * 100
            const largestBlock = largestDiffBlock(current, baseline, pixelmatch)
            diff = { diffPixels, total, pct: Number(pct.toFixed(3)), largestBlock, exceedBudget: pixelDiffExceedsBudget({ pct, largestBlock }) }
          } else {
            diff = { error: `dimension mismatch(current ${current.width}×${current.height} vs baseline ${baseline.width}×${baseline.height})` }
          }
        } catch (diffErr) {
          diff = { error: diffErr.message }
        }
      } else if (!UPDATE_BASELINE) {
        // 2026-07-14 dim-66 修:baseline 缺失原本 silent skip(diff 恆 null → 該 scenario 永遠
        // 沒有 regression 防線卻照樣綠燈)。改 fail-closed:計入 diff error;--update-baseline
        // 模式豁免(該模式本來就是在生 baseline)。補 baseline 走 visual-regression.yml 檔頭流程
        // (workflow_dispatch → 下載 ubuntu 渲染 artifact → commit 進 neutral baseline authority)。
        diff = { error: `baseline missing(infra/governance/baseline/visual/curated/${scenario.file})` }
      }
    }

    // 狀態圖在靜態那張的所有量測之後才拍(滑過會改畫面,不能讓對比 / 斷言 / 基準比對讀到滑過後的狀態)
    // 點擊狀態圖每點一個都重開同一則 story(與上面同一組開法;指標停 (0,0),同靜態那張)
    const reopen = async () => {
      await openStory(page, url, {
        demoImages: DEMO_IMAGES,
        settleFrames: 10,
        pendingTimers: true,
        notFound: ownedStaticServer?.notFound,
        navigationTimeoutMs: 45_000,
        beforeSettle: isInteractive ? null : (p) => p.mouse.move(0, 0),
      })
      return createRenderHealthMonitor(page, { mode: scenario.url ? 'document' : 'storybook' })
    }
    const review = REVIEW_STATES
      ? { ...blocksOf(staticRoots), ...(staticRoots.problem ? { rootsProblem: staticRoots.problem } : {}), ...(await captureReviewStates(page, scenario, renderHealth, reopen)) }
      : null

    return {
      id: scenario.id ?? scenario.url,
      file: scenario.file,
      interaction: interactionResult,
      images,
      contrast,
      geometryViolations: geometry,
      ...(cellAssertions.skipped.length ? { matrixSkippedAssertions: cellAssertions.skipped } : {}),
      a11yViolations,
      diff,
      ...(review ? { review } : {}),
    }
  } catch (err) {
    return {
      id: scenario.id ?? scenario.url,
      file: scenario.file,
      interaction: interactionResult,
      ...(images ? { images } : {}),
      error: err.message,
      // 儀器失效(沒量到,不是產品裁決)的種類:navigation / storybook-error / render-timeout / render-health / dom-not-settled …
      ...(err instanceof StoryRenderInstrumentError ? { instrumentKind: err.kind } : {}),
    }
  } finally {
    renderHealth?.dispose()
    // 共用 context 不在這裡關(理由見 `sharedContext` 宣告);由 closeBrowser 收尾。
  }
}

// 凍結「日期」= scripts/lib/shifted-date.mjs installShiftedDate(偏移時鐘;理由與錨例都住在那一份)。

// ── Scope resolution ───────────────────────────────────────────────────────
// 依 --scope / --urls 過濾 ASSERTIONS.scenarios 或產生 ad-hoc scenarios

// 2026-09-29(待辦總帳 OE8 接進 PR CI 前查實):原本寫死 `git diff main...HEAD`,在 CI 的 PR checkout 與本機 clone 都沒有
// 本地 `main`(只有 `origin/main`)→ 指令失敗被 `|| echo ""` 吞掉 → 靜默落回「只看工作樹」→ 乾淨 checkout 算出 0 個元件 → exit 0
// 假綠(M37「沒觀察到被當成沒發生」)。現在 base 一律明確解析並 `rev-parse --verify`,解析不到就 INSTRUMENT-FAIL 紅,不猜。
const CHANGED_BASE = ARGS_KV['--base'] // 明確指定(CI 傳 PR base sha / push 的前一個 head)

function getChangedComponents() {
  // 動到的 packages/design-system/src/components/<Name>/ 目錄:哪些檔算改到、基準怎麼找,只住 lib/git-changed-files.mjs
  let changed
  try { changed = changedFiles({ cwd: PROJECT_ROOT, base: CHANGED_BASE }) } catch (e) {
    console.error(`[visual-audit] INSTRUMENT-FAIL:${e.message}`)
    process.exit(1)
  }
  const components = new Set()
  for (const f of changed.files) {
    const m = /^packages\/design-system\/src\/components\/([^/]+)\//.exec(f)
    if (m) components.add(m[1])
  }
  console.log(`[visual-audit] scope=changed base=${changed.base}(${changed.committed.length} 個已提交檔 + ${changed.working.length} 個工作樹/暫存檔)`)
  return components
}

function filterScenarios(allScenarios) {
  // --urls mode:完全覆蓋,產生 ad-hoc scenarios 跑外部 URL
  if (URLS) {
    return URLS.split(',').map((u, i) => ({
      url: u.trim(),
      file: `url-${i}-${u.replace(/[^a-z0-9]/gi, '_').slice(0, 40)}.png`,
    }))
  }

  // Storybook scenario filtering by --scope
  if (SCOPE === 'all') {
    return allScenarios
  }

  if (SCOPE.startsWith('component:')) {
    const compName = SCOPE.slice('component:'.length).toLowerCase()
    return allScenarios.filter((s) =>
      s.id && s.id.toLowerCase().includes(`-${compName}-`)
    )
  }

  if (SCOPE === 'changed') {
    const changed = getChangedComponents()
    if (changed.size === 0) {
      console.log('[visual-audit] git diff 無動到 component,scope=changed 無 scenario 可跑')
      return []
    }
    const names = [...changed].map((n) => n.toLowerCase())
    console.log(`[visual-audit] scope=changed,動到的 component: ${[...changed].join(', ')}`)
    return allScenarios.filter((s) => {
      if (!s.id) return false
      return names.some((n) => s.id.toLowerCase().includes(`-${n}-`))
    })
  }

  console.warn(`[visual-audit] 未知 scope=${SCOPE},fallback 到 all`)
  return allScenarios
}

let ownedStaticServer = null
/** 'external-url'(--storybook-url)/ 'loopback-server' / 'request-route'(owned 建置的供檔方式)。 */
let storybookTransport = 'external-url'
let browser = null
/**
 * 整個 run 共用同一個 context / page。
 *
 * **為什麼不能每個 scenario 各開一個**:沙箱的 Chromium 一定帶 `--single-process`,那個模式下
 * **同時只允許存在一個 browser context**,而且關掉之後也開不出第二個 —— 2026-09-10 實測四種寫法:
 * 「第一個 context + page」✓ / 「同時開第二個」✗ / 「關掉第一個再開」✗ / 「同一 context 內開關 page 兩次」✗,
 * 後三者全部回 `Target page, context or browser has been closed`。原本每個 scenario 開關一次 context,
 * 因此在本機沙箱**永遠只跑得完第一個 scenario**,視覺稽核等於跑不了。
 * 共用一個 page 之後,場景之間靠 `page.goto` 換 story(Storybook iframe 重載,DOM 全新)隔離。
 */
let sharedContext = null
let sharedPage = null

async function stopStorybook() {
  const server = ownedStaticServer
  ownedStaticServer = null
  if (server) await server.stop()
}

async function closeBrowser() {
  const instance = browser
  browser = null
  if (sharedContext) { await sharedContext.close().catch(() => {}); sharedContext = null; sharedPage = null }
  if (instance) await instance.close()
}

/** --judge=content:從 stability 那一步的報告判內容(幾何 / 對比)。沒有報告、或報告不是 stability 那一步寫的 → 儀器失效,紅。 */
function judgeContentFromReport() {
  const reportPath = join(OUT_DIR, 'report.json')
  const report = existsSync(reportPath) ? JSON.parse(readFileSync(reportPath, 'utf8')) : null
  if (report?.judge !== 'stability' || !Array.isArray(report.scenarios) || report.scenarios.length === 0) {
    throw new Error(`--judge=content 要讀同一個 job 裡 --judge=stability 寫的 report.json;${report ? `這一份的 judge 是 ${String(report.judge)}、場景 ${report.scenarios?.length ?? 0} 個` : `找不到 ${reportPath}`}`)
  }
  finishWithVerdict(report.scenarios, report)
}

/** 結束碼 + GitHub Actions 指名行(兩種來源同一段:剛拍完的結果,或 --judge=content 讀回的報告) */
function finishWithVerdict(results, totals) {
  process.exitCode = visualAuditExitCode({
    updateBaseline: UPDATE_BASELINE,
    judge: JUDGE,
    contrastViolations: totals.totalContrastViolations,
    geometryViolations: totals.totalGeometryViolations,
    diffBudgetBreached: totals.totalDiffBudgetBreached,
    renderErrors: totals.totalRenderErrors,
    diffErrors: totals.totalDiffErrors,
  })
  if (JUDGE !== 'all') console.log(`[visual-audit] --judge=${JUDGE}:${results.length} 個場景,${VISUAL_AUDIT_JUDGEMENTS[JUDGE].join(' / ')} → 結束碼 ${process.exitCode}`)
  // 2026-12-07:GitHub Actions 下把讓結束碼變 1 的每一項印成 check-run annotation(判準不變,只是指名;
  // 不變式「有指名行 ⇔ 結束碼 1」的判定表在 test-visual-baseline-review.mjs)。workflow 用 ci-tail-keep-annotations.mjs 保住這幾行。
  if (inGitHubActions()) {
    for (const line of formatVisualAuditAnnotations(visualAuditFailureItems(results, { updateBaseline: UPDATE_BASELINE, judge: JUDGE, budgetPct: PIXEL_DIFF_PCT_BUDGET }), { reportFile: REPORT_FILE })) console.log(line)
  }
}

/** 對齊重拍的結果。拍不成的照樣寫進去(problem),歸因報告當成證不出;不改結束碼 —— 沒有這份證明就是照原路問 user。 */
async function writeAligned(results) {
  const path = prepareRuntimeEvidenceFile({ repoRoot: PROJECT_ROOT, explicitRoot: OUT_DIR, relativePath: ALIGNED_FILE })
  const scenarios = Object.fromEntries(results.map((r) => [r.file, r.aligned ?? { problem: r.error ?? '沒有拍到' }]))
  await writeFile(path, JSON.stringify({ schemaVersion: 1, kind: ALIGNED_KIND, side: ALIGN_SIDE, scenarios }))
  const failed = Object.entries(scenarios).filter(([, one]) => one.problem)
  console.log(`[visual-audit] 對齊重拍(${ALIGN_SIDE}):${results.length - failed.length} 張拍到、${failed.length} 張拍不成 → ${path}`)
  for (const [file, { problem }] of failed) console.log(`  ${file}:${problem}`)
}

async function main() {
  if (JUDGE === 'content') return judgeContentFromReport()
  await ensureOutDir()

  // Scope resolution 先做:scope=changed 的 base 解析錯(或沒改到任何元件)要在建 / 開 Storybook 之前就有裁決,
  // 不依賴 storybook-static 存不存在(2026-09-29;CLI 對照組在 scripts/tests/gates/browser/test-visual-audit.mjs)。
  const extraScenarios = ARGS_KV['--extra-scenarios'] ? JSON.parse(readFileSync(ARGS_KV['--extra-scenarios'], 'utf8')).map(({ id, file }) => ({ id, file })) : []
  if (extraScenarios.some((x) => typeof x.id !== 'string' || !/^[^/\\]+\.png$/.test(x.file ?? ''))) throw new Error('--extra-scenarios 每則要有 id 與 <名>.png')
  const scopedScenarios = ALIGN_PLAN ? ASSERTIONS.scenarios.filter((scenario) => Object.hasOwn(ALIGN_PLAN.scenarios, scenario.file)) : [...filterScenarios(ASSERTIONS.scenarios), ...extraScenarios]
  if (ALIGN_PLAN && scopedScenarios.length === 0) return writeAligned([])
  if (scopedScenarios.length === 0) {
    // 0 個 scenario:只有 scope=changed 可以合法地不適用,其餘是儀器失效(lib/visual-audit-exit-policy.mjs,2026-09-25 待辦總帳 C5)
    const empty = emptyScopeVerdict({ scope: SCOPE, urls: URLS })
    if (empty.exitCode) console.error(`[visual-audit] ✗ ${INSTRUMENT_FAIL_MARKER} ${empty.reason}`)
    else console.log(`[visual-audit] ${empty.reason}`)
    if (empty.exitCode && inGitHubActions()) console.log(formatInstrumentFailureAnnotation(empty.reason))
    process.exitCode = empty.exitCode
    return
  }

  if (AUTO_START) {
    console.log('[visual-audit] 建立 production Storybook...')
    const build = spawnSync('npm', ['run', 'build-storybook'], {
      cwd: PROJECT_ROOT,
      encoding: 'utf8',
      maxBuffer: 4 * 1024 * 1024,
    })
    if (build.error || build.status !== 0) {
      const detail = `${build.stdout ?? ''}\n${build.stderr ?? ''}`.trim().slice(-4_000)
      throw new Error(`production Storybook build failed(exit ${build.status ?? 'unknown'}):${build.error?.message ?? detail}`)
    }
    console.log('[visual-audit] production Storybook 建立完成')
  }

  if (AUTO_START || STATIC_STORYBOOK) {
    const staticDirectory = STATIC_DIR ?? join(PROJECT_ROOT, 'storybook-static')
    ownedStaticServer = await startA11yStaticServer({ rootDirectory: staticDirectory, defaultFile: 'iframe.html' })
    storybookUrl = ownedStaticServer.origin
    // 供檔方式寫進 report.json(本機開不了連接埠時是瀏覽器請求攔截,見 lib/static-route-registry.mjs);檢視頁量測把它算進儀器指紋
    storybookTransport = ownedStaticServer.transport ?? 'loopback-server'
    console.log(`[visual-audit] owned static Storybook 就緒(${storybookUrl})`)
  } else {
    const ready = await waitForStorybook(storybookUrl, 5_000)
    if (!ready) {
      console.error(`[visual-audit] storybook 未跑(${storybookUrl})。加 --auto-start / --static 或傳 --storybook-url`)
      if (inGitHubActions()) console.log(formatInstrumentFailureAnnotation(`storybook 未跑(${storybookUrl})`))
      process.exitCode = 1
      return
    }
  }

  console.log(`[visual-audit] scope=${URLS ? 'urls' : SCOPE},跑 ${scopedScenarios.length} scenario`)

  browser = await launchBrowser({ headless: !HEADED })
  const results = []
  let totalContrastViolations = 0
  let totalGeometryViolations = 0
  let totalA11yViolations = 0
  let totalDiffBudgetBreached = 0
  // 2026-07-14 dim-66 修:render error(story 404 / Storybook error display)與 diff error
  // (baseline missing / dimension mismatch)原本只 console.error、不進 exit condition →
  // 壞掉的 story 照樣綠燈。fail-closed:兩者皆計數 + 進 exit gate。
  let totalRenderErrors = 0
  let totalDiffErrors = 0
  // 確定性破圖的場景數(不進 exit gate:每個環境都一樣破,不是這台機器的網路;但一定點名,不靜默拍下)
  let totalDeterministicImageScenarios = 0

  for (const scenario of scopedScenarios) {
    // 2026-06-11 dim 51:matrix mode = 每 scenario × cell 全跑 violation scan(contrast/geometry/axe)。
    // cell 截圖檔名帶 label、無 baseline 槽 → 固定 noDiff(pixel-diff 防線由非 matrix 正常跑負責)。
    const cellRuns = MATRIX_CELLS.length
      ? MATRIX_CELLS.map((cell) => ({
          scenario: { ...scenario, file: scenario.file ? scenario.file.replace(/\.png$/, `--${cell.label}.png`) : scenario.file },
          opts: { retina: RETINA, noA11y: NO_A11Y, noDiff: true, matrixCell: cell },
          tag: ` [${cell.label}]`,
        }))
      : [{ scenario, opts: { retina: RETINA, noA11y: NO_A11Y, noDiff: NO_DIFF }, tag: '' }]
    for (const run of cellRuns) {
      console.log(`[visual-audit] 稽核 ${scenario.id ?? scenario.url}${run.tag}`)
      const r = await auditScenario(browser, run.scenario, run.opts)
      results.push(r)
      if (r.contrast?.violations?.length) totalContrastViolations += r.contrast.violations.length
      if (r.geometryViolations?.length) totalGeometryViolations += r.geometryViolations.length
      if (r.a11yViolations?.length) totalA11yViolations += r.a11yViolations.length
      if (r.diff?.exceedBudget) totalDiffBudgetBreached++
      if (r.diff?.error) {
        totalDiffErrors++
        console.error(`  ✗ diff error: ${r.diff.error}`)
      }
      if (r.error) {
        totalRenderErrors++
        console.error(`  ✗ ${r.error}`)
      }
      const brokenImages = describeDeterministicImageFailures(r.images?.deterministicFailures)
      if (brokenImages) {
        totalDeterministicImageScenarios++
        console.warn(`  ${brokenImages}`)
      }
    }
  }

  await closeBrowser()

  if (ALIGN_PLAN) {
    await stopStorybook()
    return writeAligned(results)
  }

  // ── Update baseline if requested ──
  if (UPDATE_BASELINE) {
    const { copyFile } = await import('node:fs/promises')
    ensureVisualBaselineDirectory({ repoRoot: PROJECT_ROOT, collection: 'curated' })
    let copied = 0
    for (const r of results) {
      if (r.file && !r.error) {
        const source = resolveRuntimeEvidencePath({ repoRoot: PROJECT_ROOT, explicitRoot: OUT_DIR, relativePath: r.file })
        const destination = prepareVisualBaselineFile({ repoRoot: PROJECT_ROOT, collection: 'curated', childPath: r.file })
        await copyFile(source, destination)
        copied++
      }
    }
    console.log(`[visual-audit] Baseline updated(${copied} files copied to neutral governance baseline authority)`)
    const blocksPath = prepareRuntimeEvidenceFile({ repoRoot: PROJECT_ROOT, explicitRoot: OUT_DIR, relativePath: EXAMPLE_BLOCKS_FILE })
    await writeFile(blocksPath, JSON.stringify({ schemaVersion: 1, kind: EXAMPLE_BLOCKS_KIND, scenarios: Object.fromEntries(exampleBlocks) }))
    const unmeasured = [...exampleBlocks.values()].filter((m) => !m.roots).length
    console.log(`[visual-audit] 範例框與說明字框:量到 ${exampleBlocks.size - unmeasured} 張、量不到 ${unmeasured} 張 → ${blocksPath}`)
  }

  await stopStorybook()

  const report = {
    generatedAt: new Date().toISOString(),
    transport: storybookTransport,
    judge: JUDGE,
    totalContrastViolations,
    totalGeometryViolations,
    totalA11yViolations,
    totalDiffBudgetBreached,
    totalRenderErrors,
    totalDiffErrors,
    totalDeterministicImageScenarios,
    scenarios: results,
  }
  const reportPath = prepareRuntimeEvidenceFile({ repoRoot: PROJECT_ROOT, explicitRoot: OUT_DIR, relativePath: REPORT_FILE })
  await writeFile(reportPath, JSON.stringify(report, null, 2))

  console.log(`\n[visual-audit] 完成`)
  console.log(`  Contrast violations: ${totalContrastViolations}`)
  const scannedText = results.filter((r) => r.contrast)
  if (scannedText.length) for (const line of describeTextContrast(scannedText.map((r) => ({ name: r.file ?? r.id ?? r.url, contrast: r.contrast })))) console.log(`  ${line}`)
  console.log(`  Geometry violations: ${totalGeometryViolations}`)
  if (!NO_A11Y) console.log(`  A11y violations (WCAG 2.1 AA): ${totalA11yViolations}  [advisory — 權威 a11y gate = ci.yml verify-browser-a11y(baseline-diff)]`)
  if (!NO_DIFF) {
    console.log(`  Baseline diff budget breached: ${totalDiffBudgetBreached} (threshold ${PIXEL_DIFF_PCT_BUDGET}% or largest block ${PIXEL_DIFF_BLOCK_BUDGET}px)`)
    // 基線是 **Ubuntu 渲染**後 commit 進 curated authority 的(:545 與 visual-regression.yml 跑
    // ubuntu-24.04)。在別的作業系統上跑,字體度量不同會讓整排文字位移,幾十支 scenario 一起
    // 破預算 —— 那是**跨主機比對**的產物,不是退步。2026-09-18 實證:button-color-matrix 破 3.7%,
    // 並排看兩張圖版面/顏色/結構完全相同,只有中文字寬高不同。
    // 同一種病的近親:`governance/memory/reference_perf_validation_same_host.md`(跨網域比效能)。
    if (totalDiffBudgetBreached > 0 && process.platform !== 'linux') {
      console.log(`  ↑ 注意:基線是 Ubuntu 渲染的,你在 ${process.platform} 上跑 —— 字體度量不同會造成大量假破預算。`)
      console.log('    要判斷是不是真的退步,看 Visual Regression workflow(ubuntu-24.04)的結果,或並排比對圖片。')
    }
  }
  console.log(`  Render errors(story 404 / error display / 圖片載入失敗或等不到): ${totalRenderErrors}`)
  if (!NO_DIFF) console.log(`  Diff errors(baseline missing / dimension mismatch): ${totalDiffErrors}`)
  if (totalDeterministicImageScenarios) console.log(`  ⚠ 有確定性破圖的場景(照拍、不擋;網址見上方 ⚠ 與 ${REPORT_FILE} 的 images.deterministicFailures): ${totalDeterministicImageScenarios}`)
  console.log(`  Report: ${reportPath}`)
  console.log(`  Screenshots: ${OUT_DIR}/*.png`)
  console.log(`\n[Layer B:invoke /visual-audit 讀 ${OUT_DIR}/ 做 AI 設計合理性判斷]`)

  // 2026-07-14 dim-66:render / diff error 進 exit gate(fail-closed;原本 404 story 假綠)
  // 2026-07-19:a11y 移出 exit gate 改 advisory —— 權威 a11y gate = a11y-and-size.yml(2026-11-26 起搬到 ci.yml verify-browser-a11y;axe --gate,有
  //   2026-06 起的 baseline-diff:只擋新增/增量 regression,吸收 story-demo contrast + Radix-structural
  //   aria-required-children 等既有債)。visual-audit 無 a11y baseline → 對「開著的 overlay demo / Radix
  //   role=grid 巢狀」等 accepted 違規硬 gate = 與 a11y-and-size 不一致的重複 fail。本 workflow 聚焦 pixel
  //   diff;a11y 仍計數輸出供參,但不再重複把關(避免兩 gate 哲學打架)。
  // 2026-09-23(run #293):--update-baseline 時 pixel diff 是對「正要被取代的 baseline」算的,破預算是必然不是訊號;
  //   contrast / geometry 是內容稽核,週跑(一般模式)會再量。重拍唯一不能吞的是 render error —— 壞掉的畫面不能
  //   被寫成 baseline。政策抽成 lib/visual-audit-exit-policy.mjs,判定表在 test-visual-baseline-review.mjs。
  if (UPDATE_BASELINE) {
    console.log(`  [update-baseline] 結束碼只看 render error(${totalRenderErrors});diff 破預算 ${totalDiffBudgetBreached} / diff error ${totalDiffErrors} / contrast ${totalContrastViolations} / geometry ${totalGeometryViolations} 供參,週跑會再量`)
  }
  finishWithVerdict(results, report)
}

main().catch(async (err) => {
  try {
    await closeBrowser()
  } catch {}
  await stopStorybook()
  console.error(err)
  if (inGitHubActions()) console.log(formatInstrumentFailureAnnotation(err?.message ?? err))
  process.exitCode = 1
})
