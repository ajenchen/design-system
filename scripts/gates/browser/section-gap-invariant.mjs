#!/usr/bin/env node
/**
 * @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#規則 3 「**區塊之間 = 一條分隔線的位置,上下各 loose**(合計 **loose × 2**:md 32 / lg 48)」
 * @gate-contract
 *   保證: 產品畫面「區塊 ↔ 區塊」= 一條分隔線的位置,上下各 loose(layoutSpace.spec.md 規則 3「組 ↔ 組」;user 2026-11-06 #18)——
 *         · 不畫線(區塊感夠):上一塊底 → 下一塊頂 = loose × 2(標準密度 32 / 寬鬆 48);
 *         · 畫 Separator(區塊感不夠):上一塊底 → 線頂 = loose、線底 → 下一塊頂 = loose(間距不變,只是線看得見)。
 *         盤點出的兩類各量一處:FileViewer 資訊面板「說明」輸入框 → 「檔案資訊」標題(不畫線)、
 *         Separator「在 DescriptionList 區塊之間」的「基本資料」→ 線 → 「團隊資訊」(畫線);md 與 lg 兩種密度。
 *         · 表單欄位 → 跟在後面的表單按鈕列(不在浮層 footer 裡)也是這一級(user 2026-11-10 PR #172 留言):全 DS 盤點出的 8 處
 *           (Field 表單驗證 2、Rating 包在 Field 內、Select 隨 form 送出、Field 不放 form 動作、Checkbox 同意條款與 ❌ Switch 同意、Steps 精靈)
 *           各量「最後一個欄位底 → 按鈕列頂」= loose × 2。歷史紅燈:2e1f2e27 建置 8 處都是 md 16 / lg 24(只有一份 loose)。
 *         · 標題塊(2026-11-27,layoutSpace.spec.md 規則 3「標題塊」;H26 user 定案):產品畫面「標題 + 它標示的有框內容」——
 *           字列 → 下一列 = 8(固定,兩種密度都是 8;量標題字本身的框底 → 下一列頂,右邊的無框小圖示鈕撐高那一列也會紅)、
 *           有框控件列(搜尋列、放有框按鈕的標題列)→ 下一列 = tight、塊與塊 = loose。量測對象 = LayoutSpace 的 test-only 範例
 *           「標題塊量測」(不做讀者範例)。
 *         說明頁(設計規格、設計原則、展示、自動文件)的標題間距不在這裡量:2026-12-22 起照文件樣式
 *         (typography.spec.md「文件樣式」),由 doc-heading-inventory-invariant.mjs 逐則 story 量。
 *   紅: 任一處距離與期望差 > 0.6px(subpixel)→ 指名 case / 密度 / 數字並 exit 1。
 *       歷史紅燈(修前 main 8eb473c7 建置實測):FileViewer 資訊面板 md 16 / lg 24(= 只有一份 loose,標題比離自己的清單還近上一塊)。
 *       量不到(找不到那個標題 / 按鈕 / 線、讀不到 loose / tight、兩種密度同一個 loose、story 開不起來、等不到被量的元素)
 *       = 儀器失效:印 INSTRUMENT-FAIL、exit 2(不是產品裁決,也不算通過;同一趟另有產品紅時照印,結束碼仍是 2 —— exitCodeFor)。
 *   綠: 修後 FileViewer md 32 / lg 48;Separator 兩側 md 16 / 16、lg 24 / 24。純幾何,無動畫;重複跑恆等。
 *   量法: 靜態站開 story(globals density),等被量的元素本身出現(FileViewer 先按「展開詳細資訊面板」、等「檔案資訊」標題出現)再等版面靜止,
 *         讀 getBoundingClientRect(M32:量像素,不看 class);loose 的值從被量容器的 computed `--layout-space-loose` 讀,
 *         並要求 md ≠ lg —— 兩種密度讀到同一個 loose = 密度沒套上 = 儀器失效(不讀成通過)。
 *         `--selftest`:(1) 判定函式 —— 修前實測(16 / 24)必紅、修後形狀必綠、線一側縮回必紅、沒量到判儀器失效、結束碼兩面;
 *         (2) 經符號連結叫自己、給不存在的建置 → 必須以缺建置標記 + 結束碼 2 結束(「是不是被直接執行」比真實路徑,lib/direct-run.mjs);
 *         (3) 標題塊在頁面上把第一塊的 row-gap 改成 12px → 只紅那一段、量到 12 → 還原 → 綠(要建置)。
 *         `--static=<dir>` 指定建置(例:拿修前建置證明會紅);指定時不跑新鮮度守衛(呼叫端自己說明那是哪一份建置)。
 *         新鮮度守衛的 story 檔從建置的 index.json 依 CASES 推(不手寫清單)。
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDirectRun, missingBuildViaSymlinkControl } from '../../lib/direct-run.mjs'
import { printSelftestLine } from '../../lib/gate-selftest-meta.mjs'
import {
  closeBrowserBetweenRounds, describeUnsettled, INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip, openStory, requireFreshStorybookBuild, requireStorybookBuild, settleAfterInteraction, StoryRenderInstrumentError,
} from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { DOC_HEADING_GAP_TOL_PX } from '../../lib/doc-heading-zones.mjs'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const staticArg = process.argv.find((a) => a.startsWith('--static='))
const STATIC = path.resolve(staticArg ? staticArg.slice('--static='.length) : path.join(REPO, 'storybook-static'))
const SELFTEST = process.argv.includes('--selftest')
// 量到的間距與規則值的容許差(subpixel)只住 lib/doc-heading-zones.mjs 那一份(同一個理由,BL-279 同值只留一份)
const TOL = DOC_HEADING_GAP_TOL_PX
const DENSITIES = ['md', 'lg']
/** 表單 / 分隔線 / FileViewer 資訊面板:被量的元素出現之後再等這麼多格靜止才量。 */
const SECTION_GAP_SETTLE_FRAMES = 5

export const CASES = [
  { id: 'fileviewer-info-panel', kind: 'no-line', story: 'design-system-components-fileviewer-展示--open-snapshot', label: 'FileViewer 資訊面板 說明 → 檔案資訊' },
  { id: 'separator-between-sections', kind: 'line', story: 'design-system-components-separator-展示--between-sections', label: 'Separator 基本資料 → 線 → 團隊資訊' },
  // 表單欄位 → 跟在後面的表單按鈕列(不在浮層 footer 裡的全部;user 2026-11-10 PR #172 留言;盤點見 comments-fix/report.md)
  { id: 'form-field-update', kind: 'form', story: 'design-system-components-field-展示--form-validation', button: '儲存', label: 'Field 表單驗證(更新)欄位 → 儲存變更' },
  { id: 'form-field-create', kind: 'form', story: 'design-system-components-field-展示--form-validation', button: '建立專案', label: 'Field 表單驗證(建立)欄位 → 建立專案' },
  { id: 'form-rating-in-field', kind: 'form', story: 'design-system-components-rating-展示--in-field', button: '送出評分', label: 'Rating 包在 Field 內 → 送出評分' },
  { id: 'form-select-submit', kind: 'form', story: 'design-system-components-select-設計原則--immediate-vs-submit-rule', button: '儲存', label: 'Select 隨 form 送出 → 儲存 / 取消' },
  { id: 'form-field-not-for-form-actions', kind: 'form', story: 'design-system-components-field-設計原則--not-for-form-actions-rule', button: '儲存', label: 'Field 不放 form 動作 → 儲存 / 取消' },
  { id: 'form-checkbox-consent', kind: 'form', story: 'design-system-components-checkbox-設計原則--usage-guidance', button: '儲存', label: 'Checkbox 同意條款 → 儲存 / 取消' },
  { id: 'form-checkbox-switch-consent', kind: 'form', story: 'design-system-components-checkbox-設計原則--usage-guidance', button: '送出', label: 'Checkbox ❌ 用 Switch 同意 → 送出' },
  { id: 'form-steps-wizard', kind: 'form', story: 'design-system-components-steps-展示--default', button: '下一步', label: 'Steps 精靈這一步的欄位 → 下一步' },
  // 標題塊(2026-11-27,layoutSpace.spec.md 規則 3「標題塊」;H26):產品畫面的「標題 + 它標示的有框內容」。量測對象 = test-only 範例
  // (DS 文件頁先不改)。pairs = 上下相鄰的兩列(`<塊>:<上面那一列>`;text = 字列 → 8 固定、control = 有框控件列 → tight),
  // blocks = 依序的三塊(塊與塊之間 loose)。
  { id: 'title-block-probe', kind: 'title-block', story: 'design-system-tokens-layoutspace--title-block-probe', pairs: ['statuses:text', 'priorities:text', 'priorities:control', 'labels:control'], blocks: ['statuses', 'priorities', 'labels'], label: 'LayoutSpace 標題塊量測:標題 → 表 / 標題 → 搜尋列 → 表 / 有框按鈕的標題列 → 表,三塊之間' },
]

/** 標題塊:字列 → 它標示的有框內容 = 8,固定、不隨密度(layoutSpace.spec.md 規則 3「標題塊」;寫法 gap-2 / mt-2 / mb-2)。 */
export const TITLE_BLOCK_TEXT_GAP = 8
const isTitleBlock = (c) => c.kind === 'title-block'
/** 純函式:標題塊那一列每一段距離要的是哪一種(text / control / block)與它的名字(訊息用)。 */
export function titleBlockSegments(c) {
  return [
    ...c.pairs.map((p) => ({ kind: p.split(':')[1], name: `${p.split(':')[0]} 的${p.endsWith(':text') ? '字列' : '有框控件列'} → 下一列` })),
    ...c.blocks.slice(1).map((b, i) => ({ kind: 'block', name: `${c.blocks[i]} ↔ ${b}(塊與塊)` })),
  ]
}
/** 頁面端:標題塊量測(純讀)。 */
const readTitleBlock = ({ pairs, blocks }) => {
  const root = document.querySelector('[data-title-block-probe]')
  const round = (v) => Math.round(v * 10) / 10
  const css = root ? getComputedStyle(root) : null
  const gaps = pairs.map((id) => {
    const from = root?.querySelector(`[data-tb-gap="${id}"]`)
    const to = root?.querySelector(`[data-tb-gap-to="${id}"]`)
    return from && to ? round(to.getBoundingClientRect().top - from.getBoundingClientRect().bottom) : NaN
  })
  const els = blocks.map((id) => root?.querySelector(`[data-tb-block="${id}"]`))
  for (let i = 1; i < els.length; i++) gaps.push(els[i] && els[i - 1] ? round(els[i].getBoundingClientRect().top - els[i - 1].getBoundingClientRect().bottom) : NaN)
  return {
    loose: css ? parseFloat(css.getPropertyValue('--layout-space-loose')) : NaN,
    tight: css ? parseFloat(css.getPropertyValue('--layout-space-tight')) : NaN,
    gaps,
  }
}

/** 純函式:[{ id, kind, density, loose, tight?, gaps:[數字], missing? }] → 不符合的訊息清單(呼叫端與 selftest 共用)。含 INSTRUMENT-FAIL 的行 = 量不到。 */
export function judge(rows) {
  const failures = []
  for (const r of rows) {
    const where = `${r.id} @${r.density}`
    if (r.missing) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} ${r.missing}`); continue }
    if (!(r.loose > 0)) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 讀不到 --layout-space-loose`); continue }
    if (r.kind === 'title-block' && !(r.tight > 0)) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 讀不到 --layout-space-tight`); continue }
    if (r.kind === 'title-block') {
      // 標題塊:字列 → 8(固定)、有框控件列 → tight、塊與塊 → loose(layoutSpace.spec.md 規則 3「標題塊」)
      const segs = Array.isArray(r.segments) ? r.segments : []
      if (!segs.length || !Array.isArray(r.gaps) || r.gaps.length !== segs.length || r.gaps.some((g) => !Number.isFinite(g))) {
        failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 標題塊沒量到每一段(應 ${segs.length} 段,實得 ${JSON.stringify(r.gaps)})—— 範例的 data-tb-* 標記不見了?`)
        continue
      }
      segs.forEach((s, i) => {
        const want = s.kind === 'text' ? TITLE_BLOCK_TEXT_GAP : s.kind === 'control' ? r.tight : r.loose
        if (Math.abs(r.gaps[i] - want) > TOL) {
          const why = s.kind === 'text' ? `8:上面是字(固定,不隨密度)` : s.kind === 'control' ? 'tight:上面是有框的控件' : 'loose:這一整塊 ↔ 旁邊的東西'
          failures.push(`${where} 標題塊 ${s.name} = ${r.gaps[i]}px,應 ${want}(${why},layoutSpace 規則 3「標題塊」)`)
        }
      })
      continue
    }
    const expected = r.kind === 'line' ? [r.loose, r.loose] : [r.loose * 2]
    if (!Array.isArray(r.gaps) || r.gaps.length !== expected.length || r.gaps.some((g) => !Number.isFinite(g))) {
      failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 沒量到區塊(應 ${expected.length} 段距離,實得 ${JSON.stringify(r.gaps)})`)
      continue
    }
    r.gaps.forEach((g, i) => {
      if (Math.abs(g - expected[i]) > TOL) {
        const what = r.kind === 'form' ? '最後一個欄位底 → 表單按鈕列頂' : r.kind === 'no-line' ? '上一塊底 → 下一塊頂' : (i === 0 ? '上一塊底 → 線頂' : '線底 → 下一塊頂')
        failures.push(`${where} ${what} = ${g}px,應 ${expected[i]}(${r.kind === 'line' ? 'loose:線的上下各 loose' : 'loose × 2:一條隱形分隔線、上下各 loose'})`)
      }
    })
  }
  for (const id of new Set(rows.map((r) => r.id))) {
    const looses = rows.filter((r) => r.id === id).map((r) => r.loose)
    if (looses.length === DENSITIES.length && new Set(looses).size === 1) failures.push(`${INSTRUMENT_FAIL_MARKER}:${id} 兩種密度讀到同一個 loose(${looses[0]})—— 密度沒套上`)
  }
  return failures
}

/** 純函式:judge 的結果 → 結束碼(主跑用;selftest 判定表也測它)。0 = 全綠;有任何一行量不到 = 2(不是產品裁決,也不算通過);只有產品紅 = 1。 */
export function exitCodeFor(failures) {
  if (!failures.length) return 0
  return failures.some((s) => s.includes(INSTRUMENT_FAIL_MARKER)) ? 2 : 1
}

function selftest() {
  let ok = true
  const expect = (cond, msg) => { if (!cond) { console.error(`✗ selftest:${msg}`); ok = false } }
  const row = (id, kind, density, loose, gaps) => ({ id, kind, density, loose, gaps })
  const good = [
    row('fileviewer-info-panel', 'no-line', 'md', 16, [32]), row('fileviewer-info-panel', 'no-line', 'lg', 24, [48]),
    row('separator-between-sections', 'line', 'md', 16, [16, 16]), row('separator-between-sections', 'line', 'lg', 24, [24, 24]),
  ]
  expect(judge(good).length === 0, `修後形狀應綠,實得 ${JSON.stringify(judge(good))}`)
  // 修前 main 8eb473c7 建置實測:資訊面板只有一份 loose
  const before = [row('fileviewer-info-panel', 'no-line', 'md', 16, [16]), row('fileviewer-info-panel', 'no-line', 'lg', 24, [24])]
  const f1 = judge(before)
  expect(f1.length === 2 && f1.some((s) => s.includes('@md') && s.includes('16px')) && f1.some((s) => s.includes('@lg') && s.includes('24px')), `修前 16 / 24 應兩密度都紅,實得 ${JSON.stringify(f1)}`)
  expect(judge([row('separator-between-sections', 'line', 'md', 16, [16, 8]), row('separator-between-sections', 'line', 'lg', 24, [24, 24])]).some((s) => s.includes('線底 → 下一塊頂 = 8px')), '線下側縮成 8 應紅')
  expect(judge([row('fileviewer-info-panel', 'no-line', 'md', 16, [])]).some((s) => s.includes(INSTRUMENT_FAIL_MARKER)), '沒量到應判儀器失效')
  expect(judge([row('fileviewer-info-panel', 'no-line', 'md', 16, [32]), row('fileviewer-info-panel', 'no-line', 'lg', 16, [32])]).some((s) => s.includes('密度沒套上')), '兩密度同 loose 應判儀器失效')
  // 表單欄位 → 表單按鈕列:修後 32 / 48 綠;2e1f2e27 以前只有一份 loose(16 / 24)兩密度都紅
  const formIds = CASES.filter((c) => c.kind === 'form').map((c) => c.id)
  const formGood = formIds.flatMap((id) => [row(id, 'form', 'md', 16, [32]), row(id, 'form', 'lg', 24, [48])])
  expect(judge(formGood).length === 0, `表單修後形狀應綠,實得 ${JSON.stringify(judge(formGood))}`)
  const formBefore = judge(formIds.flatMap((id) => [row(id, 'form', 'md', 16, [16]), row(id, 'form', 'lg', 24, [24])]))
  expect(formBefore.length === formIds.length * 2 && formBefore.every((s) => s.includes('最後一個欄位底 → 表單按鈕列頂')), `表單修前 16 / 24 應 ${formIds.length * 2} 格都紅,實得 ${formBefore.length}`)
  // 結束碼兩面:全綠 0、只有產品紅 1、有任何一行量不到 2(同一趟另有產品紅仍是 2)
  const productRed = judge(before)
  const notMeasured = judge([row('fileviewer-info-panel', 'no-line', 'md', 16, [])])
  expect(exitCodeFor([]) === 0 && exitCodeFor(productRed) === 1 && exitCodeFor(notMeasured) === 2 && exitCodeFor([...productRed, ...notMeasured]) === 2, '結束碼:全綠 0 / 產品紅 1 / 量不到 2 / 兩者都有 2')
  // 標題塊(2026-11-27,H26):修後形狀(字列 8 兩種密度都是 8、有框控件列 tight、塊與塊 loose)綠;
  // 字列 8 → 12(改前 workspace 現況:標題列約 24 → 12 → 表)紅並指名那一段;字列跟著密度變成 tight 紅;有框控件列寫成 8 紅;
  // 塊與塊用 loose × 2(改前 32)紅;少一段 / 讀不到 tight 判儀器失效
  const tbCase = CASES.find(isTitleBlock)
  const tbSegs = titleBlockSegments(tbCase)
  const tbGaps = (density, patch = {}) => tbSegs.map((s, i) => (i in patch ? patch[i] : s.kind === 'text' ? 8 : s.kind === 'control' ? (density === 'md' ? 12 : 16) : (density === 'md' ? 16 : 24)))
  const tbRow = (density, gaps, extra = {}) => ({ id: tbCase.id, kind: 'title-block', density, loose: density === 'md' ? 16 : 24, tight: density === 'md' ? 12 : 16, gaps, segments: tbSegs, ...extra })
  const textAt = tbSegs.findIndex((s) => s.kind === 'text')
  const controlAt = tbSegs.findIndex((s) => s.kind === 'control')
  const blockAt = tbSegs.findIndex((s) => s.kind === 'block')
  expect(tbSegs.filter((s) => s.kind === 'text').length >= 2 && controlAt >= 0 && blockAt >= 0, '標題塊那一列要有字列(≥ 2 段)、有框控件列、塊與塊三種距離')
  expect(judge([tbRow('md', tbGaps('md')), tbRow('lg', tbGaps('lg'))]).length === 0, `標題塊修後形狀應綠,實得 ${JSON.stringify(judge([tbRow('md', tbGaps('md')), tbRow('lg', tbGaps('lg'))]))}`)
  const tb12 = judge([tbRow('md', tbGaps('md', { [textAt]: 12 }))])
  expect(tb12.length === 1 && tb12[0].startsWith(`${tbCase.id} @md`) && tb12[0].includes(tbSegs[textAt].name) && tb12[0].includes('= 12px') && !tb12[0].includes(INSTRUMENT_FAIL_MARKER), `標題塊字列 8 → 12 應紅並指名那一段,實得 ${JSON.stringify(tb12)}`)
  expect(judge([tbRow('lg', tbGaps('lg', { [textAt]: 16 }))]).some((s) => s.includes('不隨密度')), '標題塊字列在寬鬆密度跟著變成 tight(16)應紅(8 固定、不隨密度)')
  expect(judge([tbRow('md', tbGaps('md', { [controlAt]: 8 }))]).some((s) => s.includes('有框的控件')), '標題塊有框控件列寫成 8 應紅')
  expect(judge([tbRow('md', tbGaps('md', { [blockAt]: 32 }))]).some((s) => s.includes('塊與塊') && s.includes('= 32px')), '標題塊塊與塊 loose × 2(32)應紅')
  expect(judge([tbRow('md', tbGaps('md').slice(1))]).some((s) => s.includes(INSTRUMENT_FAIL_MARKER) && s.includes('標題塊沒量到')), '標題塊少一段 → 儀器失效')
  expect(judge([tbRow('md', tbGaps('md', { [textAt]: NaN }))]).some((s) => s.includes(INSTRUMENT_FAIL_MARKER)), '標題塊某一段量不到(NaN)→ 儀器失效')
  expect(judge([tbRow('md', tbGaps('md'), { tight: NaN })]).some((s) => s.includes(INSTRUMENT_FAIL_MARKER) && s.includes('tight')), '標題塊讀不到 tight → 儀器失效')
  if (ok) printSelftestLine('✓ section-gap 判定表 PASS(修前實測必紅、修後必綠、量不到判沒量到、結束碼兩面;標題塊:8 → 12 / 字列跟著密度 / 控件列寫成 8 / 塊與塊 32 必紅)')
  else console.log('❌ section-gap 判定表 FAIL')
  return ok
}

const instrumentFrom = (page, label, what, error) => new StoryRenderInstrumentError({
  storyId: label, url: page.url(), kind: 'wait-for-timeout', reason: `${what}:${String(error?.message ?? error).split('\n')[0]}`,
})

async function measureCase(page, origin, c, density) {
  const url = `${origin}/iframe.html?id=${encodeURIComponent(c.story)}&viewMode=story&globals=${encodeURIComponent(`theme:light;density:${density}`)}`
  const label = `${c.story} @${density}`
  if (isTitleBlock(c)) {
    // 等最後一段的下一列本身出現(表格畫出來)→ 版面靜止 → 量
    await openStory(page, url, { waitFor: `[data-title-block-probe] [data-tb-gap-to="${c.pairs.at(-1)}"] [role="table"]`, label, settleFrames: SECTION_GAP_SETTLE_FRAMES })
    return { ...(await page.evaluate(readTitleBlock, { pairs: c.pairs, blocks: c.blocks })), segments: titleBlockSegments(c) }
  }
  if (c.kind === 'form') {
    // 等被量的按鈕本身出現(openStory 的 waitFor:等不到 = 儀器失效);按鈕列 = 從按鈕往上第一個「有前一個兄弟」的節點(ButtonGroup / 包按鈕的 div),
    // 前一個兄弟 = 最後一個欄位(或欄位群組)
    await openStory(page, url, {
      label, settleFrames: SECTION_GAP_SETTLE_FRAMES, waitForArg: c.button,
      waitFor: (name) => [...document.querySelectorAll('#storybook-root button')].some((b) => b.textContent.trim() === name && b.getBoundingClientRect().height > 0),
    })
    return page.evaluate((name) => {
      const button = [...document.querySelectorAll('#storybook-root button')].find((b) => b.textContent.trim() === name)
      let rowEl = button
      for (let i = 0; i < 4 && rowEl && !rowEl.previousElementSibling; i++) rowEl = rowEl.parentElement
      const prev = rowEl?.previousElementSibling
      const loose = parseFloat(getComputedStyle(rowEl?.parentElement ?? document.documentElement).getPropertyValue('--layout-space-loose'))
      const round = (v) => Math.round(v * 10) / 10
      return { loose, gaps: prev ? [round(rowEl.getBoundingClientRect().top - prev.getBoundingClientRect().bottom)] : [] }
    }, c.button)
  }
  if (c.id === 'fileviewer-info-panel') {
    await openStory(page, url, { waitFor: 'button[aria-label="展開詳細資訊面板"]', label, settleFrames: SECTION_GAP_SETTLE_FRAMES })
    // 點開面板 → 等「檔案資訊」標題本身出現 → 版面靜止;任一步等不到 = 儀器失效(2026-11-14 前這兩步沒接住,逾時會以沒有標記的例外結束、被讀成產品紅)
    await page.click('button[aria-label="展開詳細資訊面板"]').catch((error) => { throw instrumentFrom(page, label, '點不到「展開詳細資訊面板」', error) })
    await page.waitForFunction(() => [...document.querySelectorAll('aside span')].some((s) => s.textContent === '檔案資訊' && s.getBoundingClientRect().height > 0))
      .catch((error) => { throw instrumentFrom(page, label, '點開資訊面板後等不到「檔案資訊」標題', error) })
    const settle = await settleAfterInteraction(page, { frames: SECTION_GAP_SETTLE_FRAMES })
    if (!settle.ok) throw instrumentFrom(page, label, '點開資訊面板後版面等不到靜止', describeUnsettled(settle))
    return page.evaluate(() => {
      const heading = [...document.querySelectorAll('aside span')].find((s) => s.textContent === '檔案資訊')
      const group = heading.parentElement
      const stack = group.parentElement
      const textarea = group.previousElementSibling?.querySelector('textarea')
      const loose = parseFloat(getComputedStyle(stack).getPropertyValue('--layout-space-loose'))
      const round = (v) => Math.round(v * 10) / 10
      return { loose, gaps: textarea ? [round(heading.getBoundingClientRect().top - textarea.getBoundingClientRect().bottom)] : [] }
    })
  }
  await openStory(page, url, { waitFor: '[data-orientation="horizontal"]', label, settleFrames: SECTION_GAP_SETTLE_FRAMES })
  return page.evaluate(() => {
    const line = document.querySelector('#storybook-root [data-orientation="horizontal"]')
    const prev = line?.previousElementSibling, next = line?.nextElementSibling
    const loose = parseFloat(getComputedStyle(line.parentElement).getPropertyValue('--layout-space-loose'))
    const round = (v) => Math.round(v * 10) / 10
    if (!prev || !next) return { loose, gaps: [] }
    const l = line.getBoundingClientRect()
    return { loose, gaps: [round(l.top - prev.getBoundingClientRect().bottom), round(next.getBoundingClientRect().top - l.bottom)] }
  })
}

/** 被量的原始碼(新鮮度守衛):不是 story 的那幾個寫在這裡,story 檔從建置的 index.json 依 CASES 推(不再手寫,手寫的清單漏過四個檔)。 */
const NON_STORY_SOURCES = [
  'packages/design-system/src/components/FileViewer/file-viewer.tsx',
  'packages/design-system/src/components/Separator',
  'packages/design-system/src/tokens/layoutSpace/layoutSpace.css',
]
function requireFreshBuildForCases() {
  if (staticArg) { requireStorybookBuild(path.join(STATIC, 'index.json')); return }
  requireStorybookBuild(path.join(STATIC, 'index.json'))
  const entries = JSON.parse(readFileSync(path.join(STATIC, 'index.json'), 'utf8')).entries ?? {}
  const storyFiles = new Set()
  const missing = []
  for (const story of new Set(CASES.map((c) => c.story))) {
    const importPath = entries[story]?.importPath
    if (typeof importPath === 'string' && importPath) storyFiles.add(importPath.replace(/^\.\//, ''))
    else missing.push(story)
  }
  if (missing.length) {
    // 先看是不是建置太舊(新增的 story 還沒建進去 = 缺前置,STALE-BUILD exit 2);建置不舊卻沒有 = CASES 寫錯(閘自己的錯,exit 1)
    requireFreshStorybookBuild(STATIC, ['packages/design-system/src'])
    console.error(`✗ section-gap 設定錯:建置的 index.json 裡沒有 ${missing.join('、')} —— story 改名了就改 CASES(不是缺前置、不是產品裁決)`)
    process.exit(1)
  }
  requireFreshStorybookBuild(STATIC, [...NON_STORY_SOURCES, ...storyFiles])
}

/** 開一個瀏覽器、一個分頁。 */
async function withBrowser(fn) {
  const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
  const browser = await launchBrowserOrSkip({}, { cleanup: () => server.stop() })
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    return await fn(page, server.origin)
  } finally { await closeBrowserBetweenRounds(browser); await server.stop() }
}

/** 主跑:每一列 × 兩種密度。 */
async function measure() {
  return withBrowser(async (page, origin) => {
    const rows = []
    for (const c of CASES) for (const density of DENSITIES) rows.push({ id: c.id, kind: c.kind, density, ...(await measureCase(page, origin, c, density)) })
    return rows
  })
}

/**
 * --selftest 標題塊對照(2026-11-27,H26):開 md、量現況(必綠)→ 在頁面上把第一塊「字列 → 表」的 8 改成 12(那一塊的 row-gap)、
 * 等版面靜止 → 同一支量法再量 → 必紅、只指名那一段、量到正好 12 → 拿掉改動再量 → 回到綠。證明量的是那一段,不只是判定函式會紅。
 */
async function titleBlockControls() {
  return withBrowser(async (page, origin) => {
    const problems = []
    const c = CASES.find(isTitleBlock)
    const density = 'md'
    const row = async () => ({ id: c.id, kind: c.kind, density, ...(await measureCase(page, origin, c, density)) })
    const base = await row()
    const baseRed = judge([base])
    if (baseRed.length) return [`${c.id}:改之前就不綠 —— 前提不成立(${baseRed.join(' ; ').replaceAll(INSTRUMENT_FAIL_MARKER, '[標記]')})`]
    const textSeg = base.segments.findIndex((s) => s.kind === 'text')
    const blockId = c.pairs[textSeg].split(':')[0]
    const setGap = async (value) => {
      await page.evaluate(([id, v]) => {
        const el = document.querySelector(`[data-tb-block="${id}"]`)
        if (v === null) el.style.removeProperty('row-gap')
        else el.style.setProperty('row-gap', v)
      }, [blockId, value])
      const s = await settleAfterInteraction(page, { frames: SECTION_GAP_SETTLE_FRAMES })
      if (!s.ok) throw instrumentFrom(page, `${c.story} @${density}(標題塊對照)`, '改 row-gap 之後版面等不到靜止', describeUnsettled(s))
      return { id: c.id, kind: c.kind, density, ...(await page.evaluate(readTitleBlock, { pairs: c.pairs, blocks: c.blocks })), segments: titleBlockSegments(c) }
    }
    const broken = await setGap('12px')
    const red = judge([broken])
    if (red.length === 1 && red[0].includes(base.segments[textSeg].name) && Math.abs(broken.gaps[textSeg] - 12) <= TOL) {
      printSelftestLine(`✓ 標題塊對照:${base.segments[textSeg].name} 8 → 12(量到 ${broken.gaps[textSeg]})→ 紅並只指名那一段`)
    } else problems.push(`${c.id}:把 8 改成 12 之後應只紅「${base.segments[textSeg].name}」、量到 12;實得距離 ${JSON.stringify(broken.gaps)}、判定 ${JSON.stringify(red).replaceAll(INSTRUMENT_FAIL_MARKER, '[標記]')}`)
    const restored = await setGap(null)
    const back = judge([restored])
    if (!back.length && Math.abs(restored.gaps[textSeg] - TITLE_BLOCK_TEXT_GAP) <= TOL) printSelftestLine(`✓ 標題塊對照:還原後 ${restored.gaps[textSeg]} → 綠`)
    else problems.push(`${c.id}:還原之後應回到綠、量到 8;實得距離 ${JSON.stringify(restored.gaps)}、判定 ${JSON.stringify(back).replaceAll(INSTRUMENT_FAIL_MARKER, '[標記]')}`)
    return problems
  })
}

// 比真實路徑(lib/direct-run.mjs):經符號連結叫的時候只比字串會什麼都不跑、exit 0
if (isDirectRun(import.meta.url)) {
  try {
    if (SELFTEST) {
      if (!selftest()) process.exit(1)
      // 經符號連結叫自己、給不存在的建置 → 必須真的跑(缺建置標記 + 結束碼 2);審查 A 2026-11-14 的 s01
      const link = missingBuildViaSymlinkControl(import.meta.url)
      if (!link.ok) { console.log(`❌ section-gap selftest FAIL:${link.line}`); process.exit(1) }
      printSelftestLine(`✓ 對照組(${link.line})`)
      requireFreshBuildForCases()
      const titleProblems = await titleBlockControls()
      if (titleProblems.length) { console.log(`❌ section-gap selftest FAIL(標題塊對照):\n  ${titleProblems.join('\n  ')}`); process.exit(1) }
      printSelftestLine('✅ section-gap selftest PASS(判定表 + 標題塊在頁面上 8 → 12 只紅那一段、還原回綠)')
      process.exit(0)
    }
    requireFreshBuildForCases()
    const rows = await measure()
    for (const r of rows) console.log(`  ${r.id.padEnd(40)} ${r.density}  loose ${r.loose}  距離 ${r.gaps.join(' / ')}`)
    const failures = judge(rows)
    const instrument = failures.filter((s) => s.includes(INSTRUMENT_FAIL_MARKER))
    const code = exitCodeFor(failures)
    if (code) {
      console.error('❌ section-gap FAIL:\n  ' + failures.join('\n  '))
      if (code === 2) console.error(`✗ section-gap:${instrument.length} 處量不到 —— 儀器失效(exit 2;不是產品裁決,也不算通過)${failures.length > instrument.length ? `;另有 ${failures.length - instrument.length} 處產品紅(上面照印)` : ''}`)
      process.exit(code)
    }
    console.log('✅ section-gap PASS(區塊 ↔ 區塊 = 一條分隔線的位置、上下各 loose;不畫線 = loose × 2;標題塊 字列 8 / 有框控件列 tight / 塊與塊 loose)')
  } catch (error) {
    if (error instanceof StoryRenderInstrumentError) {
      console.error(`✗ ${error.message}`)
      console.error(`✗ section-gap${SELFTEST ? '(selftest)' : ''}:儀器失效 —— 這次沒有量完(exit 2;不是產品裁決,也不算通過)`)
      process.exit(2)
    }
    throw error
  }
}
