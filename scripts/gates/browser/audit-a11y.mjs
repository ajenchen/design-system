#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/rules/story-rules.md#禁止自製控制項 「只顯示圖示的按鈕須有可及名稱。」
// @implements packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md#Group P — World-class tier 「headless axe 對每 story 跑 wcag2a/wcag2aa 含 color-contrast AA + baseline-diff gate)」
// @implements packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md#Group P — World-class tier 「WCAG AA contrast ≥ 4.5:1(text)/ 3:1(large text / UI)」
// @implements packages/design-system/src/components/Command/command.spec.md#A11y 預設 「任何一列放了操作鈕(`endContent` 裡的改名 / 封存 / 靜音)→ 整份清單改成 `grid`」
/**
 * audit-a11y.mjs — Run axe-core against every Storybook story headlessly
 *
 * @gate-contract
 *   保證: 每一則 story 在渲染完成、版面靜止之後,axe 的 WCAG 2 A / AA 違規與「表單控制項沒有名稱」都不比進版控的基線多;
 *         axe 判不出對比的字(incomplete)也不比基線多 —— 判不出變多、違規變少,是看不見了,不是修好了(lib/a11y-gate.mjs collectUndecidedText);
 *         本來就有判不出的範例多 8 個以內、不合格又沒變少,可能只是西文字型不同,只列出(splitUndecidedIncreases)
 *   紅: 任一則多一個違規的元素、判不出的字變多、少掃或多掃一則、有一則等不到渲染完成 → 指名 story 與規則(判不出的另寫原因與前幾個元素)並紅;
 *       基線沒有判不出那一欄 → 紅並說「先整份重掃」,不當成 0;中文字型前提不成立(lib/cjk-font-probe.mjs)→ 那一則算沒量到,紅
 *   綠: 與基線逐筆相同 → 綠;配對測試 test-audit-a11y.mjs 用寫死的違規資料加一筆 → 紅、還原 → 綠
 *
 * 2026-05-23 Decision 4 autonomous (per user verbatim「決策四你看怎樣世界級的做法就怎樣不以省工為前提，
 * 這種東西為何需要我決策?不是就是按照我規定的標準跑嗎?」)
 *
 * Pipeline:
 *   1. Read storybook-static/index.json (Storybook build manifest with all stories)
 *   2. For each story → render `iframe.html?id=<id>` headlessly via playwright chromium
 *   3. Inject @axe-core/playwright AxeBuilder
 *   4. Run WCAG 2 A + AA rules (configurable)
 *   4b. 同一則 story 讀瀏覽器算好的無障礙樹(CDP Accessibility.getFullAXTree):表單控件(combobox / textbox / searchbox / listbox / spinbutton)
 *       名稱空白 → `ds-unnamed-form-control`(serious,進基線指紋)。axe 不報 `div[role=combobox]` 這類自建控件的空名稱,
 *       修前 21 則 story / 47 個控件 axe 全掃 0 筆(2026-10-21 r1b fields N3;判準 lib/a11y-gate.mjs findUnnamedFormControls)
 *   4c. axe 的 incomplete 只收 color-contrast 那一條(判不出對比的字),照原因合計,記進報告與基線的 incomplete(2026-12-25;只在 Linux 判,字寬不同數字就不同)
 *   5. Aggregate violations + exit code(0 = clean, 1 = WCAG AA violations)
 *
 * Output:
 *   - `<absolute-git-dir>/governance-runtime/evidence/audit/a11y-audit.json` — full report
 *   - stderr — pretty print top N violations
 *
 * Usage:
 *   npm run a11y:check                 # full sweep (CI mode)
 *   npm run a11y:check -- --story=N    # spot-check first N stories (dev)
 *   npm run a11y:check -- --tag=button # only stories matching tag (dev)
 *   npm run a11y:check -- --baseline-write --new-only # 加 / 刪 / 改名 story 後:只掃新的那幾則就登記進基線
 *
 * Pre-condition:
 *   - storybook-static/ exists(run `npm run build-storybook` first)
 *   - playwright chromium installed(postinstall ensures)
 *
 * 對齊 Carbon AVT(每 PR 跑)/ Atlassian a11y linters(season) / Material UI axe-core integration。
 *
 * **axe 跑在「這則 story 渲染完成、版面靜止」之後;沒量到 = 儀器失效,不是 WCAG PASS**(2026-09-25,M37):
 *   每則 story 經 lib/launch-browser.mjs 的 openStory(全部瀏覽器閘共用的唯一實作)開啟 —— 等 Storybook 回報渲染完成
 *   (含 play / afterEach)、通過 render-health、版面連續靜止 SETTLE_FRAMES 個影格(沒有 DOM 變動、沒有進行中的有限長度
 *   動畫:淡入到一半的元素會讓 color-contrast 量到錯的顏色)。取代原本的 networkidle + 固定睡 300ms。
 *   等不到 → 該則記為 audit-error(本閘既有的 fail-closed 通道:不進基線指紋、--gate / 預設模式 / --baseline-write 都拒絕放行),
 *   訊息點名 story、附同源 404,並聲明不是產品裁決;結尾另印一次同源 404 帳本。
 *   同一個 page 走完全部 story:原本每則 `ctx.newPage()` + `page.close()`,在 `--single-process` 沙箱下開關分頁不穩
 *   (lib/launch-browser.mjs 檔頭)。
 */

import fs from 'node:fs'
import path from 'node:path'
import { launchBrowser, openStory, requireStorybookBuild, StoryRenderInstrumentError } from '../../lib/launch-browser.mjs'
import { installShiftedDate } from '../../lib/shifted-date.mjs'
import { AxeBuilder } from '@axe-core/playwright'
import {
  UNNAMED_CONTROL_RULE, a11yShardIndex, applyA11yBaselineDelta, applyA11yLinuxOnlyBaseline, buildA11yBaselineDocument,
  createA11yFingerprintMap,
  createA11yIncompleteMap,
  collectUndecidedText,
  compareUndecidedText,
  createA11yStoryCorpus,
  describeUndecidedReason,
  evaluateA11yRegressionGate,
  evaluateA11yScanIntegrity,
  evaluateA11ySeverityGate,
  findUnnamedFormControls,
  isSettledMutedText,
  mergeA11yIncompleteBaseline,
  planA11yBaselineDelta,
  parseA11yAuditArgs,
  readBaselineIncomplete,
  UNDECIDED_FONT_DRIFT,
} from '../../lib/a11y-gate.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { describeCjkFont, probeCjkFont } from '../../lib/cjk-font-probe.mjs'
import { prepareRuntimeEvidenceFile, resolveRuntimeEvidencePath } from '../../lib/governance-runtime-evidence.mjs'

const ROOT = process.cwd()
const STORYBOOK_DIR = path.join(ROOT, 'storybook-static')
const INDEX_FILE = path.join(STORYBOOK_DIR, 'index.json')
const LOG_FILE = resolveRuntimeEvidencePath({ repoRoot: ROOT, relativePath: 'audit/a11y-audit.json' })

let parsedArgs
try {
  parsedArgs = parseA11yAuditArgs(process.argv.slice(2))
} catch (error) {
  console.error(`❌ ${error.message}`)
  process.exit(2)
}
const { limit: LIMIT, tag: TAG, verbose: VERBOSE, gate: GATE, writeBaseline: WRITE_BASELINE, newOnly: NEW_ONLY, shard: SHARD } = parsedArgs
// 2026-06-04 baseline-diff gate(Carbon AVT pattern,advisory → enforce-on-new transition):
//   --baseline-write:跑全掃 → 寫 a11y-baseline.json(現存 violation 快照)。建 / 更新 baseline 用。
//   --baseline-write --new-only:只掃建置裡有、baseline 沒有的 story,拿掉已不存在的,其他則的數字不動。加 / 刪 / 改名 story 後用。
//   --gate:跑全掃 → 對照 baseline,只在「新增 / 增量」violation(regression)fail。CI enforce 用。
//   (不帶旗標:原行為 = critical+serious 任一即 fail,dev spot-check 用。)
// 指紋粒度:`storyId|ruleId` → nodeCount。regression = 新 key OR count 增加(catch 既有 violating story
//   再加一個 white-on-bright 元素 → 同 (story,rule) count↑)。audit-error(infra timeout 等)不納指紋，
//   但一律 fail closed；掃描失敗絕不能被基線吸收或當成 WCAG PASS。
// This gate baseline is governance authority, not a Claude-local convenience file.
// Keeping it under the privileged infra closure means any relaxation is digest-bound
// and is checked by ci.yml verify-authority-candidate (protected-base verifiers) before merge.
const BASELINE_FILE = path.join(ROOT, 'infra/governance/baseline/a11y-baseline.json')
// axe 開跑前要求版面連續靜止幾個影格(進場 / 淡入動畫跑完才量顏色與重疊;量寬 → 收合成「+N」這類一格一格推進的
// 版面也要等完,否則同一則 story 的違規節點數會隨機器快慢變,基線指紋 storyId|ruleId → nodeCount 就不穩)
const SETTLE_FRAMES = 10

// 沒有建置 → MISSING-BUILD exit 2(缺前置;lib/launch-browser.mjs 的共用標記與退出碼,2026-09-25 統一寫法,待辦總帳 C5)
requireStorybookBuild(INDEX_FILE)

const index = JSON.parse(fs.readFileSync(INDEX_FILE, 'utf-8'))
if (!index.entries || typeof index.entries !== 'object') {
  console.error('❌ storybook-static/index.json has no `entries` map — manifest format changed. Aborting (refuse false-green).')
  process.exit(1)
}
let stories = Object.values(index.entries).filter(e => e.type === 'story')

// Empty-set guard BEFORE any TAG/LIMIT narrowing — 0 stories from the raw manifest
// means the build is empty or the manifest format changed → scanning 0 stories would
// vacuously "pass" (false-green). Refuse it.
if (stories.length === 0) {
  console.error('❌ 0 stories — manifest empty/format changed (no `type === "story"` entries). Refusing false-green pass.')
  process.exit(1)
}

// --new-only:清單的差異在這裡算一次,下面只掃 added 那幾則;沒有要掃的就不開瀏覽器
const builtIds = stories.map(s => s.id)
let previousBaseline = null
if (NEW_ONLY) {
  let plan
  try {
    previousBaseline = JSON.parse(fs.readFileSync(BASELINE_FILE, 'utf-8'))
    plan = planA11yBaselineDelta({ previousDocument: previousBaseline, builtStoryIds: builtIds })
  } catch (error) {
    console.error(`\n❌ refusing baseline write: 既有基線 ${BASELINE_FILE} 不能用(${String(error.message).split('\n')[0]})`)
    process.exit(1)
  }
  console.log(`▶ 只登記清單的差異:新的 ${plan.added.length} 則、已不存在的 ${plan.removed.length} 則`)
  if (plan.added.length === 0) {
    if (plan.removed.length === 0) console.log('✅ 基線的 story 清單跟這次建置相同,不用寫')
    else writeBaselineDelta([], {}, {})
    process.exit(0)
  }
  const added = new Set(plan.added)
  stories = stories.filter(s => added.has(s.id))
}
function writeBaselineDelta(scannedStoryIds, violationsByStory, incompleteByStory, settledNodes = {}) {
  const { document, added, removed, settled, undecided } = applyA11yBaselineDelta({ previousDocument: previousBaseline, builtStoryIds: builtIds, scannedStoryIds, violationsByStory, incompleteByStory, settledNodes })
  fs.writeFileSync(BASELINE_FILE, JSON.stringify(document, null, 2))
  for (const id of removed) console.log(`   − ${id}`)
  for (const id of added) console.log(`   + ${id}`)
  for (const [key, nodes] of Object.entries(settled)) console.log(`   ⓘ ${key} = ${nodes}:全是 --fg-muted 淡灰字,color.spec.md 已定案,照數登記`)
  for (const [key, nodes] of Object.entries(undecided)) console.log(`   ⓘ ${key} = ${nodes}:axe 判不出對比(${describeUndecidedReason(key.split('|')[2])}),照數登記;這些字的對比要人看過`)
  console.log(`✅ baseline written: ${BASELINE_FILE}(其他 ${document._meta.stories - added.length} 則的數字沒動,由 CI 全掃判)`)
}

if (TAG) stories = stories.filter(s => s.id.toLowerCase().includes(TAG.toLowerCase()))
if (LIMIT > 0) stories = stories.slice(0, LIMIT)
// --gate --shard=<k>/<n>(2026-12-01 BL-046,CI matrix 平行):只掃這一片(切法 = story id 的雜湊,lib/a11y-gate.mjs a11yShardIndex);
// 判定也只對基線的同一片(evaluateA11yRegressionGate 的 shard)—— 每一片各自對上、聯集 = 全掃對上整份基線
if (SHARD) stories = stories.filter(s => a11yShardIndex(s.id, SHARD.n) === SHARD.k)

// Second empty-set guard AFTER narrowing — a --tag that matches nothing would also
// scan 0 stories and vacuously pass. Dev spot-checks must not silently no-op.
if (stories.length === 0) {
  console.error(`❌ 0 stories after filtering (--tag=${TAG ?? ''} --story=${LIMIT}) — nothing to scan. Refusing false-green pass.`)
  process.exit(1)
}

const expectedScanCorpus = createA11yStoryCorpus(stories.map(story => story.id))

console.log(`▶ a11y audit:running axe-core against ${stories.length} stories${SHARD ? `(第 ${SHARD.k}/${SHARD.n} 片)` : ""}`)

const server = await startA11yStaticServer({ rootDirectory: STORYBOOK_DIR, defaultFile: 'iframe.html' })
const browser = await launchBrowser()
// 全部 story 共用一個 page(見檔頭):逐則開關分頁在 --single-process 沙箱下不穩。
// page 必須從 browser.newContext() 開:@axe-core/playwright 對 browser.newPage() 開的 page 直接丟
// 「Please use browser.newContext()」(2026-09-25 實測:改成 browser.newPage() 後每一則都成了 audit-error)。
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await ctx.newPage()
// 日期跟截圖頁同一個偏移時鐘(恆 2026-07-15):日期元件用真實今天判斷的格子(停用、今天標記)會讓違規數隨日曆變(2026-12-01 DatePicker「此刻停用」2 → 3;
// 理由與錨例住 scripts/lib/shifted-date.mjs)。整輪共用這一個 page,只裝一次。
await installShiftedDate(page)
// 表單控件的讀屏名稱(lib/a11y-gate.mjs findUnnamedFormControls;axe 不報自建 combobox,2026-10-21 r1b fields N3):
// 同一個 page 的 CDP session,換 story(導覽)後照樣有效
const cdp = await ctx.newCDPSession(page)
await cdp.send('Accessibility.enable')

const results = { ts: new Date().toISOString(), total: stories.length, violationsByStory: {}, incompleteByStory: {}, summary: { totalViolations: 0, byRule: {}, bySeverity: { critical: 0, serious: 0, moderate: 0, minor: 0 } } }
const completedStoryIds = []
let instrumentFailures = 0
/**
 * 每個指紋(`storyId|ruleId`)的節點細節:target、html 片段、前景 / 背景 / 對比值(color-contrast 才有)。
 * 只給 --gate 超出基線時逐節點印出(2026-11-29:team-week-view 只在 Linux 多 1 個節點,CI 只印數字、認不出是哪一個 ——
 * 基線規則要求逐節點寫明,閘自己不指名就沒人寫得出來)。不進報告檔(報告形狀不變)。
 */
const nodeDetails = new Map()
/** `storyId|原因` → 前幾個判不出的元素;同樣只給紅的時候指名,不進報告檔 */
const undecidedTargets = new Map()
function printUndecided({ storyId, base, now, reasons }, print) {
  print(`   • ${storyId}  判不出 ${base} → ${now}(${reasons.map((r) => `${describeUndecidedReason(r.reason)}〔${r.reason}〕 ${r.base} → ${r.now}`).join('、')})`)
  for (const { reason, base: before, now: after } of reasons) if (after > before) for (const target of undecidedTargets.get(`${storyId}|${reason}`) ?? []) print(`       ${reason}:${target.slice(0, 200)}`)
}
const describeNode = (n) => {
  const d = n?.any?.[0]?.data ?? n?.all?.[0]?.data ?? null
  return {
    target: Array.isArray(n?.target) ? n.target.join(' ') : String(n?.role?.value ?? n?.nodeId ?? '?'),
    html: String(n?.html ?? n?.name?.value ?? '').replace(/\s+/g, ' ').slice(0, 200),
    ...(d && (d.fgColor || d.bgColor) ? { fg: d.fgColor, bg: d.bgColor, ratio: d.contrastRatio, fontSize: d.fontSize, fontWeight: d.fontWeight } : {}),
  }
}

/** 中文字型前提(BL-276):判不出多少跟字寬有關;第一則掃完時確認一次,不成立 = 那一則算沒量到(紅,也不准寫基線) */
let cjkFont = null
for (let i = 0; i < stories.length; i++) {
  const s = stories[i]
  const url = `${server.origin}/iframe.html?id=${encodeURIComponent(s.id)}&viewMode=story`
  try {
    await openStory(page, url, { settleFrames: SETTLE_FRAMES, notFound: server.notFound })
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze()
    const { nodes: axNodes } = await cdp.send('Accessibility.getFullAXTree')
    if (!cjkFont) {
      cjkFont = await probeCjkFont(page, { within: '#storybook-root' })
      if (!cjkFont.ok) throw new Error(`INSTRUMENT-FAIL: ${describeCjkFont(cjkFont)}`)
      console.log(`  ${describeCjkFont(cjkFont)}`)
    }
    const unnamedControls = findUnnamedFormControls(axNodes)
    if (unnamedControls.length > 0) {
      result.violations.push({
        id: UNNAMED_CONTROL_RULE,
        impact: 'serious',
        help: `表單控件沒有讀屏名稱(${[...new Set(unnamedControls.map((n) => n.role.value))].join(' / ')};WCAG 4.1.2 —— 加 FieldLabel 或 aria-label)`,
        nodes: unnamedControls,
      })
    }
    if (result.violations.length > 0) {
      results.violationsByStory[s.id] = result.violations.map(v => ({
        id: v.id,
        impact: v.impact,
        help: v.help,
        nodes: v.nodes.length,
      }))
      for (const v of result.violations) {
        nodeDetails.set(`${s.id}|${v.id}`, v.nodes.map(describeNode))
        results.summary.totalViolations += v.nodes.length
        results.summary.byRule[v.id] = (results.summary.byRule[v.id] || 0) + v.nodes.length
        if (v.impact) results.summary.bySeverity[v.impact] = (results.summary.bySeverity[v.impact] || 0) + v.nodes.length
      }
    }
    const undecided = collectUndecidedText(result.incomplete)
    if (undecided.length > 0) {
      results.incompleteByStory[s.id] = undecided.map(({ id, reason, nodes }) => ({ id, reason, nodes }))
      for (const { reason, targets } of undecided) undecidedTargets.set(`${s.id}|${reason}`, targets)
    }
    if (VERBOSE || (i + 1) % 20 === 0) {
      console.log(`  [${i + 1}/${stories.length}] ${s.id} — ${result.violations.length} violation type(s)`)
    }
  } catch (e) {
    // 儀器失效(openStory 等不到 / 不健康)的訊息本身就點名 story、附 404、聲明不是產品裁決;axe 自己丟的例外照原樣記
    if (e instanceof StoryRenderInstrumentError) instrumentFailures++
    console.error(`  ⚠️  ${e instanceof StoryRenderInstrumentError ? e.message : `${s.id} — ${e.message}`}`)
    results.violationsByStory[s.id] = [{ id: 'audit-error', impact: 'serious', help: e.message, nodes: 1 }]
  }
  completedStoryIds.push(s.id)
}

await ctx.close()
await browser.close()
await server.stop()
if (instrumentFailures) {
  const missing = [...new Set(server.notFound)]
  console.error(`\n❌ ${instrumentFailures} 則 story 沒渲染完成就沒量(儀器失效,不是 WCAG 裁決;下方以 audit-error 拒絕放行)${missing.length ? `;同源 404 帳本:${missing.join(', ')}` : ''}`)
}

const scanCorpus = createA11yStoryCorpus(completedStoryIds)
if (scanCorpus.storyIdsSha256 !== expectedScanCorpus.storyIdsSha256) {
  console.error('❌ completed a11y scan corpus differs from the selected manifest corpus — refusing false-green pass')
  process.exit(1)
}

prepareRuntimeEvidenceFile({ repoRoot: ROOT, relativePath: 'audit/a11y-audit.json' })
// 2026-06-06 idempotent write:violations(排除 ts)無變則沿用既有 ts,避免 CI(--gate;2026-11-26 起在 ci.yml verify-browser-a11y,原本在夜間 a11y-and-size.yml)每次跑 churn git tree
const __serializeA11y = (o) => JSON.stringify({ ...o, ts: undefined }, null, 2)
if (fs.existsSync(LOG_FILE)) {
  try {
    const __e = JSON.parse(fs.readFileSync(LOG_FILE, 'utf8'))
    if (__serializeA11y(__e) === __serializeA11y(results) && __e.ts) results.ts = __e.ts
  } catch { /* corrupt existing → 正常重寫 */ }
}
fs.writeFileSync(LOG_FILE, JSON.stringify(results, null, 2))

console.log('')
console.log('═══════════════════════════════════════════')
console.log(`▶ a11y audit complete`)
console.log(`   Stories scanned: ${results.total}`)
console.log(`   Stories with violations: ${Object.keys(results.violationsByStory).length}`)
console.log(`   Total violation instances: ${results.summary.totalViolations}`)
console.log(`   By severity: critical=${results.summary.bySeverity.critical} / serious=${results.summary.bySeverity.serious} / moderate=${results.summary.bySeverity.moderate} / minor=${results.summary.bySeverity.minor}`)
const undecidedTotal = Object.values(createA11yIncompleteMap(results.incompleteByStory)).reduce((sum, nodes) => sum + nodes, 0)
console.log(`   判不出對比的字: ${undecidedTotal}(${Object.keys(results.incompleteByStory).length} 則;axe 量不到,不是合格)`)
console.log(`   Report: ${LOG_FILE}`)

if (results.summary.totalViolations > 0) {
  console.log('')
  console.log('▶ Top rules violated:')
  const topRules = Object.entries(results.summary.byRule).sort((a, b) => b[1] - a[1]).slice(0, 10)
  for (const [rule, count] of topRules) console.log(`   • ${rule}: ${count}`)
  // 這份報告最大宗的那一項是**已定案的取捨**,不是待辦。不在這裡講一句,
  // 下一個讀報告的人(或下一輪稽核)就會又把它當成新發現而重新提案 ——
  // user 2026-09-21 已經是第二次說「上次我就說維持現狀,這次也是,等我要改再等我主動」。
  // 決策 owner SSOT:packages/design-system/src/tokens/color/color.spec.md
  //                「已定案(禁再問):--fg-muted 在淺色主題未達 WCAG AA」
  if (results.summary.byRule['color-contrast']) {
    console.log('')
    console.log('   ⓘ color-contrast 的絕大多數來自 `--fg-muted`(淺色主題 #8C8C8C,對比 3.36:1)。')
    console.log('     這是 **user 已拍板兩次的已定案取捨**,不是待辦、不得再提案 ——')
    console.log('     依據見 packages/design-system/src/tokens/color/color.spec.md「已定案(禁再問)」。')
    console.log('     本閘只擋**新增的回歸**;既有的已入 baseline。')
  }
}

// ── Baseline fingerprint(storyId|ruleId → nodeCount;排除 flaky audit-error)──
const sortedMap = createA11yFingerprintMap(results.violationsByStory)
const scanIntegrity = evaluateA11yScanIntegrity(results.violationsByStory)
const scanErrors = scanIntegrity.auditErrors

// ── --baseline-write --new-only:只登記清單的差異 ──
if (NEW_ONLY) {
  const isSettled = key => node => isSettledMutedText({ ruleId: key.slice(key.indexOf('|') + 1), fg: node.fg, bg: node.bg })
  try {
    writeBaselineDelta(scanCorpus.storyIds, results.violationsByStory, results.incompleteByStory, Object.fromEntries([...nodeDetails].map(([key, nodes]) => [key, nodes.filter(isSettled(key)).length])))
  } catch (error) {
    console.error(`\n❌ refusing baseline write: ${error.message}`)
    for (const [key, nodes] of nodeDetails) for (const d of nodes.filter(node => !isSettled(key)(node))) console.error(`   • ${key}  ${d.target}${d.fg || d.bg ? `  前景 ${d.fg ?? '?'} / 背景 ${d.bg ?? '?'} / 對比 ${d.ratio ?? '?'}` : ''}`)
    console.error('修:先修掉新範例的違規再跑一次。是已定案的例外(理由要寫進 commit 說明)才改用全掃的 `npm run a11y:check -- --baseline-write`。')
    process.exit(1)
  }
  process.exit(0)
}

// ── --baseline-write:寫 / 更新 baseline 快照 ──
if (WRITE_BASELINE) {
  if (scanErrors.length) {
    console.error(`\n❌ refusing baseline write: ${scanErrors.length} story scan(s) failed:${scanErrors.slice(0, 5).join(', ')}${scanErrors.length > 5 ? ' …' : ''}`)
    process.exit(1)
  }
  // 只有 Linux 量得到的指紋(基線 _meta.linuxOnly)在別的平台保留基線原值(lib/a11y-gate.mjs applyA11yLinuxOnlyBaseline;A123 / A121-F2)。
  // 舊基線讀不到就拒寫:讀不到 = 不知道哪些值要保留,照寫會把 Linux 值換成本機值(e017c41c 那一種)。
  let previousDocument = null
  if (fs.existsSync(BASELINE_FILE)) {
    try {
      previousDocument = JSON.parse(fs.readFileSync(BASELINE_FILE, 'utf-8'))
    } catch (error) {
      console.error(`\n❌ refusing baseline write: 讀不到既有基線 ${BASELINE_FILE}(${String(error.message).split('\n')[0]})—— 不知道哪些 Linux 實測值要保留`)
      process.exit(1)
    }
  }
  let merged
  let incomplete
  try {
    merged = applyA11yLinuxOnlyBaseline({
      measuredFingerprints: sortedMap,
      previousDocument,
      platform: process.platform,
      storyIds: scanCorpus.storyIds,
    })
    incomplete = mergeA11yIncompleteBaseline({ measured: createA11yIncompleteMap(results.incompleteByStory), previousDocument, platform: process.platform, storyIds: scanCorpus.storyIds })
  } catch (error) {
    console.error(`\n❌ refusing baseline write: ${error.message}`)
    process.exit(1)
  }
  for (const k of merged.kept) console.log(`   ⓘ 保留 Linux 實測值 ${k.key} = ${k.kept}(本機 ${process.platform} 量到 ${k.measured};_meta.linuxOnly)`)
  for (const d of merged.dropped) console.log(`   ⓘ _meta.linuxOnly 拿掉 ${d.key}(${d.why})`)
  // 違規變少、判不出變多 = 看不見了,不是修好:寫之前逐則列出來,提交說明要寫理由
  const previousIncomplete = previousDocument && readBaselineIncomplete(previousDocument)
  if (previousIncomplete) for (const change of compareUndecidedText({ baseline: previousIncomplete, current: incomplete })) if (change.now > change.base) printUndecided(change, console.log)
  const dir = path.dirname(BASELINE_FILE)
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
  // 整份文件(含寫回 _meta.linuxOnly)由 lib 的 buildA11yBaselineDocument 組,test-audit-a11y.mjs 跑「macOS 連寫兩次」測的就是它。
  fs.writeFileSync(BASELINE_FILE, JSON.stringify(buildA11yBaselineDocument({
    merged,
    incomplete,
    corpus: scanCorpus,
    generatedAt: new Date().toISOString(),
  }), null, 2))
  console.log(`\n✅ baseline written: ${BASELINE_FILE}`)
  console.log(`   ${Object.keys(merged.fingerprints).length} fingerprints(storyId|ruleId)across ${results.total} stories;判不出對比的字 ${Object.values(incomplete).reduce((sum, nodes) => sum + nodes, 0)} 個`)
  process.exit(0)
}

// ── --gate:對照 baseline,只 fail regression(新 key OR count↑)──
if (GATE) {
  if (!fs.existsSync(BASELINE_FILE)) {
    console.error(`\n❌ --gate 但無 baseline(${BASELINE_FILE})。先跑 npm run a11y:check -- --baseline-write 建立。Refusing false-green.`)
    process.exit(1)
  }
  const baselineDocument = JSON.parse(fs.readFileSync(BASELINE_FILE, 'utf-8'))
  const decision = evaluateA11yRegressionGate({
    violationsByStory: results.violationsByStory,
    incompleteByStory: results.incompleteByStory,
    baselineDocument,
    scannedStoryIds: scanCorpus.storyIds,
    shard: SHARD,
    platform: process.platform,
  })
  const { regressions, auditErrors, improved, corpus, undecided } = decision
  if (auditErrors.length) console.error(`\n❌ ${auditErrors.length} story 掃描出錯；refusing false-green:${auditErrors.slice(0, 5).join(', ')}${auditErrors.length > 5 ? ' …' : ''}`)
  if (!corpus.ok) {
    console.error(`\n❌ Storybook corpus differs from the governed a11y baseline; refusing subset/replacement false-green.`)
    if (corpus.missingStoryIds.length) console.error(`   Missing:${corpus.missingStoryIds.slice(0, 10).join(', ')}${corpus.missingStoryIds.length > 10 ? ' …' : ''}`)
    if (corpus.unexpectedStoryIds.length) console.error(`   Unexpected:${corpus.unexpectedStoryIds.slice(0, 10).join(', ')}${corpus.unexpectedStoryIds.length > 10 ? ' …' : ''}`)
  }
  if (!undecided.judged) console.log(`\nⓘ 判不出對比的字只在 Linux(CI)判,這台是 ${process.platform}:字寬不同,數字不能比`)
  else if (undecided.missing) console.error(`\n❌ 基線沒有判不出對比的字那一欄(incomplete)—— 先整份重掃 \`npm run a11y:check -- --baseline-write\`;不當成 0。`)
  else if (undecided.increased.length) {
    console.error(`\n❌ axe 判不出對比的字變多:${undecided.increased.length} 則。判不出不是合格,這些字好不好讀現在沒有檢查看得到:`)
    for (const change of undecided.increased.slice(0, 30)) printUndecided(change, console.error)
    if (undecided.increased.length > 30) console.error(`   … +${undecided.increased.length - 30} more`)
    console.error('修:先看是不是這次的樣式改動讓整塊字變成判不出(常見:祖先加了 isolation: isolate、蓋了一層看不見的框),改掉就會回來;'
      + '是範例多了字、或同一則真的把字改合格又另外多了判不出的字:上面點名的元素逐一看過對比都夠,才跑 --baseline-write 並在 commit 說明理由。')
  }
  if (undecided.judged && undecided.drifted.length) {
    console.log(`\nⓘ 判不出對比的字小幅變多 ${undecided.drifted.length} 則(每則 ≤ ${UNDECIDED_FONT_DRIFT} 個、不合格沒有變少;換一套西文字型也會差這麼多,只列出):`)
    for (const change of undecided.drifted) printUndecided(change, console.log)
  }
  if (!decision.ok) {
    if (regressions.length) {
      console.error(`\n❌ a11y GATE FAIL — ${regressions.length} 個新增/增量 violation(regression vs baseline):`)
      for (const r of regressions.slice(0, 30)) {
        console.error(`   • ${r.key}  (baseline ${r.base} → now ${r.now})`)
        // 逐節點指名(基線寫的是數字、不是哪幾個節點,所以把這次量到的全部列出來,由人對照基線理由認出多出來的那一個)
        for (const [k, d] of (nodeDetails.get(r.key) ?? []).entries()) {
          const color = d.fg || d.bg ? `  前景 ${d.fg ?? '?'} / 背景 ${d.bg ?? '?'} / 對比 ${d.ratio ?? '?'}${d.fontSize ? ` / ${d.fontSize} ${d.fontWeight ?? ''}` : ''}` : ''
          console.error(`       ${k + 1}. ${d.target}${color}\n          ${d.html}`)
        }
      }
      if (regressions.length > 30) console.error(`   … +${regressions.length - 30} more`)
      // 最後再印一次只有指紋與數字的一覽:CI 紅時 check-run 註解只留輸出最後約 4 KB(ci-tail-keep-annotations.mjs 檔頭「長度與則數」),
      // 上面逐節點的明細一長,前面幾個指紋就被截掉、只讀註解的人看不到全部回歸(2026-12-20 0.1.0-beta.168 run 50602544289 兩片都只剩最後一兩個)
      console.error(`\n回歸一覽(${regressions.length} 個指紋,基線 → 這次)${corpus.ok ? '' : `;story 清單跟基線不同:基線有、這次沒有 ${corpus.missingStoryIds.length} 則,這次有、基線沒有 ${corpus.unexpectedStoryIds.length} 則`}:`)
      for (const r of regressions) console.error(`   ${r.key}  ${r.base} → ${r.now}`)
      console.error(`\n修:消除新違規;或若為 documented exception(如 green 綠底白字)+ intentional,跑 --baseline-write 更新 baseline 並在 commit 說明理由。`)
    }
    process.exit(1)
  }
  // 改善(baseline 有、現在沒了)提示更新。判不出變多的那幾則走不到這裡,所以這裡的「已修復」不會是看不見造成的
  console.log(`\n✅ a11y GATE PASS — 0 regression vs baseline${improved.length ? `(且 ${improved.length} 個已修復,可跑 --baseline-write 收緊 baseline)` : ''}`)
  process.exit(0)
}

// ── 預設(無旗標):critical / serious 任一即 fail(dev spot-check)──
const severityDecision = evaluateA11ySeverityGate(results)
if (!severityDecision.ok) {
  const { hard, auditErrors } = severityDecision
  if (hard) console.error(`\n❌ ${hard} critical+serious WCAG AA violation(s) — CI fail`)
  if (auditErrors.length) console.error(`\n❌ ${auditErrors.length} story scan(s) failed — refusing false-green:${auditErrors.slice(0, 5).join(', ')}`)
  process.exit(1)
}
console.log('\n✅ No critical/serious WCAG AA violations')
process.exit(0)
