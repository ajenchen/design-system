#!/usr/bin/env node
/**
 * @implements packages/design-system/src/tokens/typography/typography.spec.md#文件樣式(2026-12-22) 「**標題的樣子跟著真正的級數走**」
 * @implements packages/design-system/src/tokens/typography/typography.spec.md#文件樣式(2026-12-22) 「頁內各往下一級 —— 不同級、不倒掛」
 * @implements packages/design-system/src/tokens/typography/typography.spec.md#文件樣式(2026-12-22) 「**標題下方不另外留**:底下第一塊用它自己的上方距離,不看底下有幾塊」
 * @implements packages/design-system/src/tokens/typography/typography.spec.md#文件樣式(2026-12-22) 「**距離不跟密度變**:換密度看的是範例裡的元件,說明文字不動」
 * @implements packages/design-system/src/tokens/typography/typography.spec.md#文件樣式(2026-12-22) 「說明文字(標題、段落、清單、連結、行內程式碼、表格、圖說)的樣子」
 * @gate-contract
 *   保證: 說明頁(設計規格、設計原則、展示的單頁與自動「文件」頁)**每一個**看得到的文件標題 —— 建置裡全部 story 逐則開、不抽樣 —— 畫出來是文件樣式那個樣子:
 *         H1 標籤 h1–h4 = 樣式名 document-h1–h4(同一個級數);
 *         H2 字級、粗細 = typography.spec.md「文件樣式」對照表那一列(字級的值讀頁面上的 --font-*-size);
 *         H3 上方距離 = 那一級的倍數 × 內文字級(40 / 32 / 24 / 20);H4 下方距離 = 塊距 12,後面緊接標題時 = 那個標題的上方距離。
 *            標準(md)與寬鬆(lg)密度要一樣:同一組期望值兩種密度各量一次;
 *         H5 不寬於 --document-measure(760);
 *         H6 頁內往下一次只降一級(2 → 3 → 4,不跳級);
 *         H7 自動文件頁:範例裡的標題比那一則範例的名稱低至少一級、字也比較小(不同級、不倒掛);
 *         T1 自動文件頁的參數表(Storybook 的 <Controls />)外框、表頭、格子、說明字 = 同一頁當場畫的一張 document-table,逐格比字體、字級、粗細、行高、字色、底色、內距、格線
 *            (最後一欄的控制項是 Storybook 的,只比格子、不比裡面)。
 *         期望值不在這裡寫第二份:級數表讀規格(lib/doc-heading-zones.mjs documentHeadingSpec,靜態檢查 tutorial-page-invariant.mjs R14 用同一支拿它比 document.css)、
 *         字級讀頁面、最寬讀頁面的 --document-measure;塊距 = --spacing × 3 讀頁面。
 *   範圍: 帶 document-h* 樣式名的標題,與每一頁自動「文件」頁的參數表(淺色、標準密度);標 test-only 的 story 不收(不是說明頁);story-layer-drift 基準裡還有 document-text 數字的檔(還沒換完)照量、只列不判。頁面自己手寫的說明標題沒有這個樣式名、這裡看不到 —— 那一種由靜態檢查 story-layer-drift-invariant.mjs (f) 擋。
 *         上方距離量不到的不判:那個框的第一塊(框的內距不是文件樣式)、並排的那一格;同理下方是框的最後一塊(lib 的 distance 註解)。
 *   紅: 任一個標題或參數表的任一種格子不符 → 指名頁、那格的字、密度、量到的值與應有值,exit 1。
 *       量不到 = 儀器失效(INSTRUMENT-FAIL、exit 2;不是產品裁決,也不算通過):index.json 0 則、任一則開不起來 / 沒輪到、規格表讀不到、頁面讀不到字級或最寬、
 *       寬鬆密度沒套上、同一則兩種密度的標題對不上;完整掃描時標題 2 / 標題 3 / 自動文件頁任一種 0 個、上方或下方量得到的 0 個、參數表 0 個。
 *   綠: 全部量完、零筆 → exit 0。同一份建置重複跑恆等(無取樣、無時鐘,等被量的東西本身與版面靜止)。
 *   --selftest: 判定表(不開瀏覽器);真頁面(CONTROL_STORY 與它的自動文件頁)現況全綠(前提),再各注入一次破壞,紅的集合必須正好是那一條:
 *       上方多 4px → 只紅 H3;下方那一塊多 4px → 只紅 H4;字級改小 → 只紅 H2;放寬 → 只紅 H5;自動文件頁的範例名稱縮成跟標題 3 一樣大 → 只紅 H7;
 *       參數表的表頭沒有底色、說明字縮成 12px → 各只紅 T1;
 *       不存在的 story、假建置 → 儀器失效 + 結束碼 2;經符號連結叫自己、給不存在的建置 → 缺建置標記 + 結束碼 2。
 *   2026-12-22 前本閘量的是「標題底下有幾塊」的判定(原文收在 design-system-audit/references/historical-bugs.md「LayoutSpace 規則 3 與教學頁共用元件:說明頁的標題與間距」);user 逐字「一律全部換成文件樣式，確保樣式SSOT」後那套判法移除。
 *
 * Run: node scripts/gates/browser/doc-heading-inventory-invariant.mjs [--shard=k/n] [--limit=N] [--concurrency=4] [--dump=<檔>] [--static=<dir>] [--selftest]
 *   --concurrency  同時開幾個**瀏覽器**(每個瀏覽器一個分頁;沙箱下 Chromium 是 --single-process,見 story-demo-focus-invariant.mjs runScan 的註解)
 *   --shard        只量第 k 片(0 起算)。照元件(story 的 title)分,同一個元件的 story 與它的自動文件頁一定同一片;n 片聯集 = 全部、兩兩不重疊
 *                  (selftest 判定表驗)。「完整掃描 0 個就紅」的地板每一片各自驗。--selftest 不收 --shard
 *   --dump         把每個標題(story、級數、量到的值)寫成 JSON,給改前改後比對用
 *   --static       指定建置;指定時不跑新鮮度守衛(呼叫端自己說明那是哪一份建置)
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readServedStorybookIndex, startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { isDirectRun, missingBuildViaSymlinkControl } from '../../lib/direct-run.mjs'
import { DOC_HEADING_GAP_TOL_PX, DOC_HEADING_SETTLE_FRAMES, documentHeadingSpec, listDocumentHeadingsInPage } from '../../lib/doc-heading-zones.mjs'
import { printSelftestLine } from '../../lib/gate-selftest-meta.mjs'
import {
  closeBrowserBetweenRounds, BROWSER_REQUIRED_MARKER, INSTRUMENT_FAIL_MARKER, SKIPPED_ENV_MARKER,
  launchBrowser, launchBrowserOrSkip, openStory, requireFreshStorybookBuild, requireStorybookBuild, settleAfterInteraction, StoryRenderInstrumentError, waitForDocsRender,
  STORY_WAIT_CAP_MS,
} from '../../lib/launch-browser.mjs'

const GATE_NAME = 'doc-heading-inventory'
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const TYPOGRAPHY_SPEC = 'packages/design-system/src/tokens/typography/typography.spec.md'
const ARGS = process.argv.slice(2)
const SELFTEST = ARGS.includes('--selftest')
const argValue = (name) => ARGS.find((a) => a.startsWith(`${name}=`))?.slice(name.length + 1) ?? null
const LIMIT = Number(argValue('--limit') ?? 0) || 0
const CONCURRENCY = Math.max(1, Number(argValue('--concurrency') ?? 4) || 4)
const DUMP = argValue('--dump')
const SHARD_ARG = argValue('--shard')
const STATIC_ARG = argValue('--static')
const STATIC = path.resolve(STATIC_ARG ?? path.join(REPO, 'storybook-static'))
/** --shard 寫錯或跟 --selftest 一起給 → 主流程開頭就停(exit 2) */
const SHARD = SHARD_ARG === null ? { k: 0, n: 1 } : parseShard(SHARD_ARG)
const VIEWPORT = { width: 1280, height: 900 }
/** 開一則 story / 一頁文件的上限(只是「等不到」的天花板)。 */
const DOC_HEADING_OPEN_TIMEOUT_MS = STORY_WAIT_CAP_MS
/**
 * 還沒換成文件樣式的檔:story-layer-drift (f) 的基準裡還記著數字的那幾檔(只准縮,歸零就沒有這個例外)。它們的標題照量、照列,不判紅。
 * 兩支用同一份名單,不另立一份。
 */
const PENDING_BASELINE = 'scripts/data/story-layer-drift-baseline.json'
/** 新鮮度守衛:全站掃描 = 全部 story、它們用的元件、自動文件頁的排法、決定密度怎麼套的預覽層。 */
const FRESH_SOURCES = ['packages/design-system/src', 'packages/storybook-config/preview.tsx', '.storybook']
const WEIGHTS = { 'font-normal': 400, 'font-medium': 500, 'font-bold': 700 }

// selftest 的正常輸出經過 printSelftestLine(含機讀標記字樣 → 丟例外);主跑照常印
const out = SELFTEST ? printSelftestLine : (line) => console.log(line)

// ═══════════════════════════════════════════════════════════════════════════
// 判定(純函式;主跑與 --selftest 共用)
// ═══════════════════════════════════════════════════════════════════════════

/** 規格表 + 一頁讀到的 token 值 → 每一級要的字級 / 粗細 / 上方距離、塊距、最寬;讀不到任何一格 → 字串(講少了哪一格)。 */
export function expectationsFrom(specRows, probe) {
  const levels = {}
  for (const row of specRows) {
    if (!row.size) return `${TYPOGRAPHY_SPEC}「文件樣式」讀不到標題 ${row.level} 那一列`
    const size = probe.sizes?.[row.size]
    const weight = WEIGHTS[row.weight]
    const gap = Number(row.factor) * probe.sizes?.['text-body-lg']
    if (![size, weight, gap].every((n) => n > 0)) return `標題 ${row.level} 的 ${row.size} / ${row.weight} / × ${row.factor} 在頁面上讀不到值`
    levels[row.level] = { size, weight, gap }
  }
  if (!(probe.block > 0)) return '頁面上讀不到 --spacing(塊距 = 它的 3 倍)'
  if (!(probe.measure > 0)) return '頁面上讀不到 --document-measure'
  return { levels, block: probe.block, measure: probe.measure }
}

const near = (a, b) => Math.abs(a - b) <= DOC_HEADING_GAP_TOL_PX

/** 一頁、一種密度的標題清單 → 不符的地方 [{ check, title, density, got, want }]。 */
export function judgeHeadings(headings, expected, density) {
  const found = []
  headings.forEach((h, i) => {
    const want = expected.levels[h.level]
    const add = (check, got, wanted) => found.push({ check, title: h.title, density, got, want: wanted })
    if (h.tag !== `h${h.level}`) add('H1', `<${h.tag}>`, `<h${h.level}>(樣式名 document-h${h.level})`)
    if (!near(h.fontSize, want.size) || h.fontWeight !== want.weight) add('H2', `${h.fontSize}px / ${h.fontWeight}`, `${want.size}px / ${want.weight}(標題 ${h.level})`)
    if (h.above !== null && !near(h.above, want.gap)) add('H3', `${h.above}px`, `${want.gap}px(標題 ${h.level} 的上方距離)`)
    const below = h.nextLevel ? expected.levels[h.nextLevel].gap : expected.block
    if (h.below !== null && !near(h.below, below)) add('H4', `${h.below}px`, `${below}px(${h.nextLevel ? `後面緊接標題 ${h.nextLevel}` : '塊距'})`)
    if (h.width > expected.measure + DOC_HEADING_GAP_TOL_PX) add('H5', `寬 ${h.width}px`, `≤ ${expected.measure}px`)
    // 自動文件頁:一則範例一則範例地看,跨到下一則就重新起算
    const previous = headings[i - 1]
    if (previous && previous.storyName?.at === h.storyName?.at && h.level > previous.level + 1) add('H6', `標題 ${previous.level} 之後直接標題 ${h.level}`, `標題 ${previous.level + 1}`)
    if (h.inDocs) {
      if (!h.storyName) add('H7', '這一則範例上面找不到範例名稱', '範例名稱是標題 2')
      else if (h.level <= h.storyName.level || h.fontSize >= h.storyName.fontSize) add('H7', `標題 ${h.level} / ${h.fontSize}px`, `低於範例名稱「${h.storyName.title}」(標題 ${h.storyName.level} / ${h.storyName.fontSize}px)`)
    }
  })
  return found
}

/**
 * @param {Array<{ id: string, type: 'story'|'docs', md?: object, lg?: object }>} pages 只放有標題的頁(probe = listDocumentHeadingsInPage 的回傳)
 * @returns {{ findings: object[], instrument: string[], counts: object }}
 */
export function judgeInventory(pages, specRows, { full = false } = {}) {
  const findings = []
  const instrument = []
  const counts = { pages: pages.length, headings: 0, docs: 0, tables: 0, above: 0, below: 0, byLevel: { 1: 0, 2: 0, 3: 0, 4: 0 } }
  for (const page of pages) {
    for (const density of ['md', 'lg']) {
      const probe = page[density]
      if (!probe) { if (density === 'md' || page.type === 'story') instrument.push(`「${page.id}」沒有量到 ${density}`); continue }
      const expected = expectationsFrom(specRows, probe)
      if (typeof expected === 'string') { instrument.push(`「${page.id} @${density}」${expected}`); continue }
      if (density === 'lg' && probe.density !== 'lg') { instrument.push(`「${page.id}」寬鬆密度沒有套上(<html data-density="${probe.density}">)`); continue }
      if (density === 'lg' && page.md && probe.headings.map((h) => h.title).join('|') !== page.md.headings.map((h) => h.title).join('|')) {
        instrument.push(`「${page.id}」兩種密度的標題對不上(md ${page.md.headings.length} 個 / lg ${probe.headings.length} 個)`)
        continue
      }
      findings.push(...judgeHeadings(probe.headings, expected, density).map((f) => ({ page: page.id, ...f })))
      if (density !== 'md') continue
      if (probe.table) {
        counts.tables += 1
        if (!probe.table.usable) instrument.push(`「${page.id}」畫不出拿來比的 document-table(表頭沒有底色),參數表沒有比`)
        else findings.push(...judgeParameterTable(probe.table, density).map((f) => ({ page: page.id, ...f })))
      }
      for (const h of probe.headings) {
        counts.headings += 1
        counts.byLevel[h.level] += 1
        if (page.type === 'docs') counts.docs += 1
        if (h.above !== null) counts.above += 1
        if (h.below !== null) counts.below += 1
      }
    }
  }
  if (full) {
    const floor = { '標題 2': counts.byLevel[2], '標題 3': counts.byLevel[3], '自動文件頁裡的標題': counts.docs, '量得到上方距離的標題': counts.above, '量得到下方距離的標題': counts.below, '自動文件頁的參數表': counts.tables }
    for (const [what, n] of Object.entries(floor)) if (n === 0) instrument.push(`完整掃描量到 0 個${what} —— 看不到要量的東西,不當綠燈`)
  }
  return { findings, instrument, counts }
}

/** story-layer-drift 的基準 → 還沒換完的檔(repo 相對路徑)。讀不到或形狀不對 → 丟例外,不當成「沒有例外」也不當成「全部例外」。 */
export function pendingFiles(baseline) {
  if (!baseline?.files || typeof baseline.files !== 'object') throw new Error(`${PENDING_BASELINE} 讀不到 files`)
  return new Set(Object.entries(baseline.files).filter(([, rules]) => rules['document-text']?.count > 0).map(([file]) => file))
}
/** 不符的地方分兩堆:換完的檔 = 紅;還在名單上的檔 = 只列。`pathOf` = 頁 id → story 檔。 */
export function splitPending(findings, pathOf, pending) {
  const isPending = (f) => pending.has(pathOf(f.page))
  return { red: findings.filter((f) => !isPending(f)), waiting: findings.filter(isPending) }
}

/** 參數表跟文件樣式的表不一樣的地方 → [{ check: 'T1', … }];同一種不一樣只列第一格。 */
export function judgeParameterTable(table, density) {
  const kinds = new Map()
  for (const d of table.diffs) kinds.set(`${d.part}|${d.prop}`, kinds.get(`${d.part}|${d.prop}`) ?? { check: 'T1', title: `${d.part}「${d.text}」的 ${d.prop}`, density, got: d.got, want: d.want })
  return [...kinds.values()]
}

/** 'instrument'(有任何一處沒量到)> 'red' > 'green'。 */
export const verdictOf = ({ findings, instrument }) => (instrument.length ? 'instrument' : findings.length ? 'red' : 'green')
const EXIT = { green: 0, red: 1, instrument: 2 }
const LABEL = { H1: '標籤與樣式不同級', H2: '字級 / 粗細', H3: '上方距離', H4: '下方距離', H5: '最寬', H6: '跳級', H7: '跟範例名稱倒掛或同級', T1: '參數表跟文件樣式的表不一樣' }
const describe = (f) => `${f.check} ${LABEL[f.check]}:「${f.page}」@${f.density}「${f.title}」${f.got},應 ${f.want}`

// ═══════════════════════════════════════════════════════════════════════════
// 量測(主跑與 --selftest 共用)
// ═══════════════════════════════════════════════════════════════════════════

const entryUrl = (origin, { id, type }, density) => `${origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=${type}&globals=${encodeURIComponent(`theme:light;density:${density}`)}`

/**
 * 頁面內執行:自動文件頁的參數表 → 跟當場畫的一張 document-table(同樣幾列幾欄、文件樣式的正本 class)逐格比。沒有這張表 → null。
 * 期望值就是那張對照表算出來的樣子,這裡不寫任何數值。
 */
export function readParameterTableInPage() {
  const table = document.querySelector('[data-ds-docs] .docblock-argstable')
  if (!table) return null
  // sb-unstyled:Storybook 給文件裡表格的預設樣式不套進來
  const host = document.createElement('div')
  host.className = 'sb-unstyled'
  const model = document.createElement('table')
  model.className = 'document-table'
  for (const section of [table.tHead, ...table.tBodies]) {
    const part = model.appendChild(document.createElement(section.tagName))
    for (const row of section.rows) {
      const tr = part.appendChild(document.createElement('tr'))
      for (const cell of row.cells) tr.appendChild(document.createElement(cell.tagName)).innerHTML = '字<code>字</code>'
    }
  }
  host.append(model)
  document.querySelector('[data-ds-docs]').append(host)
  const TEXT = ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'color']
  const EDGES = ['Top', 'Right', 'Bottom', 'Left']
  const BOX = ['backgroundColor', ...EDGES.map((e) => `padding${e}`), ...EDGES.flatMap((e) => [`border${e}Width`, `border${e}Style`]), 'borderBottomColor', 'borderTopLeftRadius']
  const diffs = []
  const compare = (part, got, want, props) => {
    const a = getComputedStyle(got)
    const b = getComputedStyle(want)
    for (const prop of props) if (a[prop] !== b[prop]) diffs.push({ part, prop, text: got.textContent.trim().slice(0, 20), got: a[prop], want: b[prop] })
  }
  compare('外框', table, model, [...TEXT, ...BOX])
  const modelRows = [...model.rows]
  let cells = 0
  ;[...table.rows].forEach((row, r) => [...row.cells].forEach((cell, c) => {
    const want = modelRows[r].cells[c]
    const head = cell.tagName === 'TH'
    cells += 1
    compare(head ? '表頭' : '格子', cell, want, [...TEXT, ...BOX])
    if (!head && c === row.cells.length - 1) return
    for (const el of cell.querySelectorAll('*')) {
      if (![...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim())) continue
      // 格子裡的字只有兩種樣子:跟著格子,或表格裡的程式碼(型別、預設值)
      const code = want.querySelector('code')
      if (getComputedStyle(el).fontFamily.includes('mono')) compare('型別', el, code, [...TEXT, 'backgroundColor', 'paddingLeft', 'paddingTop', 'borderTopWidth', 'borderTopLeftRadius'])
      else compare(head ? '表頭的字' : '說明字', el, want, TEXT)
    }
  }))
  const headCell = model.tHead?.rows[0]?.cells[0]
  const usable = Boolean(headCell) && getComputedStyle(headCell).backgroundColor !== getComputedStyle(host).backgroundColor
  host.remove()
  return { usable, cells, diffs }
}

const readDocsPage = async (page) => ({ ...await page.evaluate(listDocumentHeadingsInPage), table: await page.evaluate(readParameterTableInPage) })

/** 開一則 story 或一頁自動文件 → 等它畫好而且版面靜止 → 列標題。量不到 = 丟 StoryRenderInstrumentError。`css` = selftest 的注入。 */
async function measureEntry(page, server, entry, density, { css = null } = {}) {
  const label = `${entry.id} @${density}`
  const url = entryUrl(server.origin, entry, density)
  const settle = { settleFrames: DOC_HEADING_SETTLE_FRAMES, notFound: server.notFound, timeoutMs: DOC_HEADING_OPEN_TIMEOUT_MS, label }
  let probe
  if (entry.type === 'docs') {
    await page.goto(url)
    await waitForDocsRender(page, { docsId: entry.id, url, ...settle })
    probe = await readDocsPage(page)
  } else ({ probe } = await openStory(page, url, { probe: listDocumentHeadingsInPage, ...settle }))
  if (css) {
    await page.addStyleTag({ content: css })
    const settled = await settleAfterInteraction(page, { frames: DOC_HEADING_SETTLE_FRAMES })
    if (!settled.ok) throw new StoryRenderInstrumentError({ storyId: label, url, kind: 'not-settled', reason: '注入樣式之後版面等不到靜止' })
    probe = entry.type === 'docs' ? await readDocsPage(page) : await page.evaluate(listDocumentHeadingsInPage)
  }
  if (!Array.isArray(probe?.headings)) throw new StoryRenderInstrumentError({ storyId: label, url, kind: 'heading-list', reason: '列標題的頁面函式沒有回清單' })
  return probe
}

/** 一個例外 → 儀器失效的一行(帶標記;StoryRenderInstrumentError 自己的訊息已帶)。 */
const instrumentLine = (id, error) => {
  const message = String(error?.message ?? error).split('\n')[0]
  return message.includes(INSTRUMENT_FAIL_MARKER) ? message : `${INSTRUMENT_FAIL_MARKER}「${id}」沒有量到 —— ${message.slice(0, 240)}`
}

/** `k/n` → { k, n };寫錯回 null。 */
export function parseShard(value) {
  const m = /^(\d+)\/(\d+)$/.exec(value ?? '')
  return m && Number(m[2]) >= 1 && Number(m[1]) < Number(m[2]) ? { k: Number(m[1]), n: Number(m[2]) } : null
}
/** 第 k 片的 entries:照元件(title)分、按則數由多到少放進目前最少的那一片;同一個 title 整組同一片。 */
export function shardEntries(entries, { k, n }) {
  const groups = new Map()
  for (const e of entries) groups.set(e.title, [...(groups.get(e.title) ?? []), e])
  const load = Array.from({ length: n }, () => 0)
  const mine = new Set()
  for (const [title, list] of [...groups].sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1))) {
    const at = load.indexOf(Math.min(...load))
    load[at] += list.length
    if (at === k) mine.add(title)
  }
  return entries.filter((e) => mine.has(e.title))
}

async function runScan(firstBrowser, server, shard) {
  const entries = shardEntries(Object.values(readServedStorybookIndex(server).entries ?? {}), shard)
  // test-only = 給自動檢查量的畫面,不是給人看的說明頁(story-rules.md「Technical probe visibility」)
  const stories = entries.filter((e) => e.type === 'story' && !e.tags?.includes('test-only')).slice(0, LIMIT || undefined)
  if (!stories.length) return { pages: [], total: 0, instrument: [`${INSTRUMENT_FAIL_MARKER}:建置的 index.json 裡沒有任何 story —— 儀器失效,不當綠燈`] }
  const browsers = [firstBrowser]
  for (let k = 1; k < CONCURRENCY; k++) {
    try { browsers.push(await launchBrowser()) } catch (error) {
      console.log(`  · 第 ${k + 1} 個瀏覽器起不來(${String(error?.message || error).split('\n')[0]}),以 ${browsers.length} 個 worker 繼續`)
      break
    }
  }
  const tabs = []
  for (const b of browsers) {
    try { tabs.push(await b.newPage({ viewport: VIEWPORT })) } catch (error) {
      console.log(`  · 有一個瀏覽器開不了分頁(${String(error?.message || error).split('\n')[0]}),少一個 worker`)
    }
  }
  const t0 = Date.now()
  const records = new Map()
  const instrument = []
  const pass = async (name, density, list) => {
    const queue = list.slice()
    let done = 0
    const worker = async (page) => {
      for (let entry = queue.shift(); entry; entry = queue.shift()) {
        try {
          const probe = await measureEntry(page, server, entry, density)
          if (probe.headings.length || probe.table || records.has(entry.id)) records.set(entry.id, { ...(records.get(entry.id) ?? { id: entry.id, type: entry.type, path: entry.importPath.replace(/^\.\//, '') }), [density]: probe })
        } catch (error) {
          instrument.push(instrumentLine(`${entry.id} @${density}`, error))
          if (page.isClosed() || !page.context().browser()?.isConnected()) { done += 1; break }
        }
        done += 1
        if (done % 100 === 0) console.log(`  … ${name} ${done}/${list.length}(${Math.round((Date.now() - t0) / 1000)} 秒)`)
      }
    }
    await Promise.all(tabs.map(worker))
    if (done < list.length) instrument.push(`${INSTRUMENT_FAIL_MARKER}:${name} 有 ${list.length - done} 則沒輪到(worker 掛了)—— 儀器失效`)
    console.log(`  ${name}:${done}/${list.length} 則(${Math.round((Date.now() - t0) / 1000)} 秒)`)
  }
  try {
    await pass('標準密度', 'md', stories)
    const withHeadings = stories.filter((e) => records.has(e.id))
    await pass('寬鬆密度', 'lg', withHeadings)
    // 自動文件頁每一頁都開:沒有文件標題的元件也可能有參數表
    const titles = new Set(stories.map((e) => e.title))
    await pass('自動文件頁', 'md', entries.filter((e) => e.type === 'docs' && titles.has(e.title)))
    return { pages: [...records.values()], total: stories.length, instrument }
  } finally {
    await Promise.all(browsers.slice(1).map((b) => closeBrowserBetweenRounds(b).catch(() => {})))
  }
}

function writeDump(file, pages) {
  const rows = pages.flatMap((p) => ['md', 'lg'].flatMap((density) => (p[density]?.headings ?? []).map((h) => ({ page: p.id, type: p.type, density, ...h }))))
  writeFileSync(file, `${JSON.stringify({ gate: GATE_NAME, pages: pages.length, rows }, null, 1)}\n`)
  console.log(`寫出 ${file}(${rows.length} 列)`)
}

// ═══════════════════════════════════════════════════════════════════════════
// --selftest
// ═══════════════════════════════════════════════════════════════════════════

/** 對照頁:有標題 2 與標題 3、上下都有鄰居的設計原則頁;自動文件頁 = Avatar 展示(範例裡有標題 3)。 */
const CONTROL_STORY = { id: 'design-system-components-popover-設計原則--usage-guidance', type: 'story' }
const CONTROL_DOCS = { id: 'design-system-components-avatar-展示--docs', type: 'docs' }
/** 有參數表的自動文件頁(參數有說明字、有型別)。 */
const CONTROL_TABLE = { id: 'design-system-components-button-展示--docs', type: 'docs' }
// @value-role: control-injection — 對照組注入的位移,驗閘抓得到而且數字正好多這麼多
const SHIFT_PX = 4
const BREAKS = [
  { name: '標題上方多 4px', entry: CONTROL_STORY, check: 'H3', css: `.document-h3 { padding-top: 0 } [data-document-level="2"]:not(:first-child) { margin-block-start: calc(var(--font-body-lg-size) * 2 + ${SHIFT_PX}px) !important; }` },
  { name: '標題下方那一塊多 4px', entry: CONTROL_STORY, check: 'H4', css: `.document-h3 + * { margin-block-start: calc(var(--spacing) * 3 + ${SHIFT_PX}px) !important; }` },
  { name: '標題 3 的字改成 16px', entry: CONTROL_STORY, check: 'H2', css: '.document-h3 { font-size: var(--font-h5-size) !important; }' },
  { name: '標題放寬到 900px', entry: CONTROL_STORY, check: 'H5', css: '.document-h2 { max-inline-size: none !important; inline-size: 900px !important; }' },
  { name: '自動文件頁的範例名稱縮成跟標題 3 一樣大', entry: CONTROL_DOCS, check: 'H7', css: '#storybook-docs .sb-anchor > h2 { font-size: var(--font-h4-size) !important; }' },
  { name: '參數表的表頭沒有底色', entry: CONTROL_TABLE, check: 'T1', css: '.docblock-argstable th { background: none !important; }' },
  { name: '參數表的說明字縮成 12px', entry: CONTROL_TABLE, check: 'T1', css: '.docblock-argstable td > div { font-size: var(--font-caption-size) !important; }' },
]

function judgeTable(specRows) {
  const failures = []
  const expect = (cond, msg) => { if (!cond) failures.push(msg) }
  const probe = (headings, extra = {}) => ({ headings, density: '', sizes: { 'text-h2': 32, 'text-h3': 24, 'text-h4': 20, 'text-h5': 16, 'text-body-lg': 16 }, block: 12, measure: 760, ...extra })
  const h2 = { level: 2, tag: 'h2', title: '何時用', fontSize: 24, fontWeight: 700, width: 760, above: 32, below: 12, nextLevel: null, storyName: null, inDocs: false }
  const h3 = { ...h2, level: 3, tag: 'h3', title: '判斷法', fontSize: 20, fontWeight: 500, above: 24 }
  const inDocs = { ...h3, above: null, inDocs: true, storyName: { at: 0, level: 2, fontSize: 24, title: '成員選單' } }
  const checksOf = (headings, extra) => {
    const r = judgeInventory([{ id: 'x', type: 'docs', md: probe(headings, extra) }], specRows)
    return r.instrument.length ? `量不到:${r.instrument[0]}` : [...new Set(r.findings.map((f) => f.check))].join('+')
  }
  const table = [
    ['照文件樣式的標題 2 → 標題 3', [{ ...h2, below: 24, nextLevel: 3 }, h3], ''],
    ['那個框的第一塊 / 最後一塊量不到 → 不判距離', [{ ...h2, above: null, below: null }], ''],
    ['差 0.5px(次像素)', [{ ...h2, above: 32.5 }], ''],
    ['標題 3 用 <h2>', [{ ...h3, tag: 'h2' }], 'H1'],
    ['標題 3 是 16px', [{ ...h3, fontSize: 16 }], 'H2'],
    ['標題 3 是粗體', [{ ...h3, fontWeight: 700 }], 'H2'],
    ['標題 2 上方 16(舊的版面間距)', [{ ...h2, above: 16 }], 'H3'],
    ['標題 2 下方 16(舊的「兩塊以上」)', [{ ...h2, below: 16 }], 'H4'],
    ['標題 2 緊接標題 3、只隔 12', [{ ...h2, nextLevel: 3 }, h3], 'H4'],
    ['標題寬 900', [{ ...h2, width: 900 }], 'H5'],
    ['標題 2 之後直接標題 4', [h2, { ...h3, level: 4, tag: 'h4', fontSize: 16, above: 20 }], 'H6'],
    ['自動文件頁:範例名稱標題 2、裡面標題 3', [inDocs], ''],
    ['自動文件頁:範例裡的標題也是標題 2', [{ ...inDocs, level: 2, tag: 'h2', fontSize: 24, fontWeight: 700 }], 'H7'],
    ['自動文件頁:範例名稱只有 20px', [{ ...inDocs, storyName: { ...inDocs.storyName, fontSize: 20 } }], 'H7'],
    ['自動文件頁:下一則範例重新從標題 3 起算', [{ ...inDocs, level: 4, tag: 'h4', fontSize: 16 }, { ...inDocs, storyName: { ...inDocs.storyName, at: 1 } }], ''],
  ]
  for (const [why, headings, want] of table) { const got = checksOf(headings); expect(got === want, `${why} → 應「${want || '綠'}」,實得「${got || '綠'}」`) }
  expect(checksOf([h2], { measure: NaN }).startsWith('量不到'), '頁面讀不到最寬 → 沒量到')
  expect(checksOf([h2], { sizes: {} }).startsWith('量不到'), '頁面讀不到字級 → 沒量到')
  expect(judgeInventory([{ id: 'x', type: 'docs', md: probe([h2]) }], documentHeadingSpec('')).instrument.length === 1, '規格表讀不到 → 沒量到')
  const both = (lg, extra) => judgeInventory([{ id: 'x', type: 'story', md: probe([h2]), lg: lg && probe(lg, { density: 'lg', ...extra }) }], specRows)
  expect(verdictOf(both([h2])) === 'green', '兩種密度一樣 → 綠')
  expect(both([{ ...h2, above: 48 }]).findings.map((f) => `${f.check}@${f.density}`).join() === 'H3@lg', '寬鬆密度上方變 48(跟著密度走)→ 只紅 lg 的 H3')
  expect(verdictOf(both(null)) === 'instrument', '少了寬鬆密度 → 沒量到')
  expect(verdictOf(both([h2], { density: 'md' })) === 'instrument', '寬鬆密度沒套上 → 沒量到')
  expect(verdictOf(both([h2, h3])) === 'instrument', '兩種密度的標題對不上 → 沒量到')
  const split = splitPending([{ page: 'a' }, { page: 'b' }], (id) => `${id}.stories.tsx`, pendingFiles({ files: { 'a.stories.tsx': { 'document-text': { count: 1 } }, 'b.stories.tsx': { 'document-text': { count: 0 } }, 'c.stories.tsx': { 'div-heading': { count: 2 } } } }))
  const sample = [['甲', 5], ['乙', 3], ['丙', 3], ['丁', 1], ['戊', 1]].flatMap(([title, n]) => Array.from({ length: n }, (_, i) => ({ id: `${title}-${i}`, title, type: i ? 'story' : 'docs' })))
  const parts = [0, 1, 2].map((k) => shardEntries(sample, { k, n: 3 }))
  expect(parts.flat().length === sample.length && new Set(parts.flat().map((e) => e.id)).size === sample.length, '分片:三片聯集 = 全部、兩兩不重疊')
  expect(parts.every((list, k) => list.length && list.every((e) => parts.every((other, j) => j === k || other.every((o) => o.title !== e.title)))), '分片:同一個元件的 story 與自動文件頁同一片,而且沒有空片')
  expect(parseShard('3/3') === null && parseShard('1') === null && parseShard('2/3')?.k === 2, '--shard 寫錯(k = n、少了 /n)不收')
  expect(split.red.map((f) => f.page).join() === 'b' && split.waiting.map((f) => f.page).join() === 'a', '名單上還有數字的檔只列、歸零的檔照紅')
  let refused = false
  try { pendingFiles({}) } catch { refused = true }
  expect(refused, '名單讀不到 → 丟例外,不當成全部放行')
  expect(judgeInventory([], specRows, { full: true }).instrument.length === 6 && verdictOf(judgeInventory([], specRows)) === 'green', '完整掃描 0 個標題 → 六條地板都是沒量到;有 --limit 時不判地板')
  return { failures, rows: table.length + 11 }
}

function runFakeBuildControl() {
  const dir = mkdtempSync(path.join(tmpdir(), 'doc-heading-inventory-fake-build-'))
  if (!dir || !existsSync(dir)) return { made: false }
  try {
    // 只有一個「無預覽」頁 + 一則 story 的清單:openStory 第一次輪詢就認得出來(不靠逾時)
    writeFileSync(path.join(dir, 'iframe.html'), '<!doctype html><html><head><meta charset="utf-8"><title>doc-heading fake build</title></head><body class="sb-show-nopreview"></body></html>\n')
    writeFileSync(path.join(dir, 'index.json'), `${JSON.stringify({ v: 5, entries: { [CONTROL_STORY.id]: { type: 'story', id: CONTROL_STORY.id, title: 'fake', name: 'fake', importPath: './fake.stories.tsx' } } })}\n`)
    const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url), `--static=${dir}`, '--concurrency=1'], { cwd: REPO, encoding: 'utf8' })
    const text = `${child.stdout ?? ''}${child.stderr ?? ''}`
    return { made: true, status: child.status, text, marked: text.includes(INSTRUMENT_FAIL_MARKER), noBrowser: text.includes(SKIPPED_ENV_MARKER) || text.includes(BROWSER_REQUIRED_MARKER) }
  } finally { rmSync(dir, { recursive: true, force: true }) }
}

async function runSelftest(browser, server, specRows) {
  const table = judgeTable(specRows)
  if (table.failures.length) return [`判定表 ${table.failures.length} 列不符:\n    ${table.failures.join('\n    ')}`]
  out(`✓ 判定表 ${table.rows} 列全部符合(不開瀏覽器)`)
  const problems = []
  const page = await browser.newPage({ viewport: VIEWPORT })
  const judge = async (entry, options) => {
    const record = { id: entry.id, type: entry.type, md: await measureEntry(page, server, entry, 'md', options) }
    if (entry.type === 'story') record.lg = await measureEntry(page, server, entry, 'lg', options)
    return { record, ...judgeInventory([record], specRows) }
  }
  for (const [entry, what, n] of [[CONTROL_STORY, '標題', 'headings'], [CONTROL_DOCS, '標題', 'headings'], [CONTROL_TABLE, '參數表', 'tables']]) {
    const base = await judge(entry)
    if (verdictOf(base) !== 'green' || !base.counts[n]) return [`前提不成立:未破壞的「${entry.id}」${base.counts[n]} 個${what}、不是全綠:${[...base.instrument, ...base.findings.map(describe)].slice(0, 4).join(' ; ')}`]
    out(`✓ 現況:「${entry.id}」${base.counts[n]} 個${what}全綠(前提成立)`)
  }
  for (const { name, entry, check, css } of BREAKS) {
    const broken = await judge(entry, { css })
    const checks = [...new Set(broken.findings.map((f) => f.check))]
    const densities = new Set(broken.findings.map((f) => f.density))
    if (broken.instrument.length || checks.join() !== check || (entry.type === 'story' && densities.size !== 2)) problems.push(`對照組「${name}」應只紅 ${check}${entry.type === 'story' ? '(兩種密度都紅)' : ''},實得 ${checks.join('、') || '綠'}(${[...densities].join('、')})${broken.instrument.map((l) => l.replaceAll(INSTRUMENT_FAIL_MARKER, '[標記]')).join(' ; ')}:${broken.findings.slice(0, 3).map(describe).join(' ; ')}`)
    else out(`✓ 對照組「${name}」→ 只紅 ${check}(${broken.findings.length} 筆),例:${describe(broken.findings[0])}`)
  }
  // 不存在的 story → 必須丟 StoryRenderInstrumentError(不得回空清單 = 「沒有標題」= 假綠)
  const ghostId = 'design-system-components-avatar-設計原則--no-such-story-for-doc-heading-selftest'
  let ghost = null
  try { await measureEntry(page, server, { id: ghostId, type: 'story' }, 'md') } catch (error) {
    if (!(error instanceof StoryRenderInstrumentError)) throw error
    ghost = error
  }
  if (!ghost?.storyId?.startsWith(ghostId)) problems.push('不存在的 story:沒有落進儀器失效(或沒點名該 id)—— 會被讀成「這則沒有標題」')
  else out(`✓ 對照組 不存在的 story:落進儀器失效、點名該 id(種類 ${ghost.kind})`)
  await page.close().catch(() => {})
  return problems
}

// ═══════════════════════════════════════════════════════════════════════════
// 主流程
// ═══════════════════════════════════════════════════════════════════════════

// 比真實路徑(lib/direct-run.mjs):經符號連結叫的時候只比字串會什麼都不跑、exit 0
if (isDirectRun(import.meta.url)) {
  if (!SHARD || (SHARD_ARG !== null && SELFTEST)) { console.error(`✗ ${GATE_NAME}:--shard=${SHARD_ARG} 不收(要 k/n,0 ≤ k < n;--selftest 不分片)`); process.exit(2) }
  if (STATIC_ARG) requireStorybookBuild(path.join(STATIC, 'index.json'))
  else requireFreshStorybookBuild(STATIC, FRESH_SOURCES)
  const t0 = Date.now()
  const seconds = () => Math.round((Date.now() - t0) / 1000)
  const specRows = documentHeadingSpec(readFileSync(path.join(REPO, TYPOGRAPHY_SPEC), 'utf8'))
  let server = null
  let browser = null
  let exitCode = 1
  try {
    server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
    browser = await launchBrowserOrSkip({}, { cleanup: () => server.stop() })
    if (SELFTEST) {
      const problems = await runSelftest(browser, server, specRows)
      await closeBrowserBetweenRounds(browser).catch(() => {})
      browser = null
      exitCode = problems.length ? 1 : 0
      // 假建置:自己的瀏覽器已經關了才跑(同一時間只有一個 Chromium)
      if (!problems.length) {
        const fake = runFakeBuildControl()
        if (!fake.made) problems.push('假建置:暫存目錄建立失敗,這一格沒有跑')
        else if (fake.noBrowser) { console.error(`✗ ${INSTRUMENT_FAIL_MARKER} 對照組(假建置):子行程起不了瀏覽器(本行程剛剛起得來)—— 這一格沒量到\n${fake.text}`); exitCode = 2 }
        else if (fake.status === 2 && fake.marked) out('✓ 對照組(假建置):整支閘吃一份只有「無預覽」頁的建置 → 儀器失效的標記與結束碼 2')
        else problems.push(`假建置:應該以儀器失效的標記與結束碼 2 結束;實得結束碼 ${String(fake.status)}、輸出${fake.marked ? '有' : '沒有'}標記:\n${fake.text.replaceAll(INSTRUMENT_FAIL_MARKER, '[標記]')}`)
      }
      if (!problems.length && exitCode !== 2) {
        const link = missingBuildViaSymlinkControl(import.meta.url)
        if (link.ok) out(`✓ 對照組(${link.line})`)
        else problems.push(link.line)
      }
      if (problems.length) { console.log(`\n✗ ${GATE_NAME}(selftest):\n  ${problems.join('\n  ')}\n  —— 量具沒有在該紅的地方紅(或紅到不該紅的地方),綠燈不能當證據`); exitCode = 1 }
      else if (exitCode === 0) out(`\n✓ ${GATE_NAME} selftest 通過(${seconds()} 秒):判定表、現況、${BREAKS.length} 種破法各自只紅該紅的那一條、三種「必須判成沒量到」`)
    } else {
      const scan = await runScan(browser, server, SHARD)
      const result = judgeInventory(scan.pages, specRows, { full: !LIMIT })
      result.instrument.unshift(...scan.instrument)
      if (DUMP) writeDump(path.resolve(DUMP), scan.pages)
      const pathOf = new Map(scan.pages.map((p) => [p.id, p.path]))
      const { red, waiting } = splitPending(result.findings, (id) => pathOf.get(id), pendingFiles(JSON.parse(readFileSync(path.join(REPO, PENDING_BASELINE), 'utf8'))))
      result.findings = red
      for (const f of red) console.log(`✗ ${describe(f)}`)
      if (waiting.length) {
        const files = [...new Set(waiting.map((f) => pathOf.get(f.page)))]
        console.log(`· 還沒換成文件樣式的 ${files.length} 檔有 ${waiting.length} 處不符,只列不判(名單 = ${PENDING_BASELINE} 的 document-text,只准縮):${files.map((f) => path.basename(f)).join('、')}`)
      }
      for (const line of result.instrument) console.log(`✗ ${line.includes(INSTRUMENT_FAIL_MARKER) ? '' : `${INSTRUMENT_FAIL_MARKER}:`}${line}`)
      const { counts } = result
      console.log(`標題 ${counts.headings} 個(${counts.pages} 頁;標題 1–4:${Object.values(counts.byLevel).join(' / ')};自動文件頁裡 ${counts.docs};參數表 ${counts.tables} 張;量得到上方 ${counts.above}、下方 ${counts.below})`)
      const verdict = verdictOf(result)
      exitCode = EXIT[verdict]
      if (verdict === 'instrument') console.log(`✗ ${GATE_NAME}:儀器失效 —— 這次沒有量完(exit 2;不是產品裁決,也不算通過;${seconds()} 秒)`)
      else if (verdict === 'red') console.log(`\n✗ ${GATE_NAME}:${scan.total} 則 story 裡有 ${result.findings.length} 處標題或參數表不是文件樣式的樣子(逐筆見上;${seconds()} 秒)`)
      else console.log(`\n✅ ${GATE_NAME}:${scan.total} 則 story${SHARD.n > 1 ? `(第 ${SHARD.k}/${SHARD.n} 片)` : ''}${LIMIT ? `(--limit=${LIMIT})` : ''},${waiting.length ? '已換成文件樣式的頁' : ''}每個文件標題的級數、字級、上下距、最寬都照文件樣式,兩種密度相同;自動文件頁的參數表跟文件樣式的表逐格相同${waiting.length ? ';還沒換的見上,沒判' : ''}(${seconds()} 秒)`)
    }
  } catch (error) {
    // 閘自己的程式錯照舊往外丟(finally 先收尾);只有「沒量到」走儀器失效的出口
    if (!(error instanceof StoryRenderInstrumentError) && !String(error?.message ?? '').includes(INSTRUMENT_FAIL_MARKER)) throw error
    const notFound = server ? [...new Set(server.notFound)] : []
    console.error(`✗ ${instrumentLine(SELFTEST ? `${GATE_NAME}(selftest)` : GATE_NAME, error)}${notFound.length ? `;同源 404 帳本:${notFound.join(', ')}` : ''}`)
    console.error(`✗ ${GATE_NAME}${SELFTEST ? '(selftest)' : ''}:儀器失效 —— 這次沒有量完(exit 2;不是產品裁決,也不算通過)`)
    exitCode = 2
  } finally {
    await closeBrowserBetweenRounds(browser).catch(() => {})
    await server?.stop().catch(() => {})
  }
  process.exit(exitCode)
}
