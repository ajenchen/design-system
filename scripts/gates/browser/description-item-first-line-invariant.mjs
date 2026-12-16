#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#標籤與值的對齊 「標籤第一行與值第一行內容的中線在同一條錨線上 —— 錨線 = 文字一行(1lh)的中線,值以什麼開頭都一樣」 sha:849bbffdfcfa
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#標籤與值的對齊 「值以頭像 / Tag 開頭時,頭像 / Tag 置中在值的第一行,不把標籤往下拉,也不撐高那一行」 sha:849bbffdfcfa
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#標籤與值的對齊 「第一排中線落在那一行的中線上、其後往下長;只有一排時結果就是置中、列高等於純文字列」 sha:849bbffdfcfa
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#標籤與值的對齊 「換行的一組 Tag 排距與 4px 差 ≤ 0.5px,最後一排下緣不超過自己這一列的下緣」 sha:849bbffdfcfa
 * @gate-contract
 *   保證: DescriptionList horizontal 的每一列,標籤第一行的字與值第一行的字在同一條基線上(差 ≤ 0.5px);值以頭像開頭時,
 *         頭像中線對標籤第一行中線(差 ≤ 0.5px);只有一排 Tag 的列(帶圖示 / 不帶圖示 / 同一排兩個)列高 = 純文字列(差 ≤ 0.5px);
 *         換成多排的一組 Tag 排距 = 4px(差 ≤ 0.5px)、最後一排下緣不超過這一列的底線(divided 開)或下一列的頂(divided 關)。
 *         量展示頁「工單詳情」九格,divided 開與關各一次。
 *   紅: 任一格超過上面的差 → 指名哪一面(divided 開 / 關)、哪一格、量了什麼、差幾 px,exit 1。--selftest 跑四組對照:
 *       ① 列打回修前 `items-baseline` → 人員兩格與多人頭像疊必紅(修前實測約 6.5px,下游回報「約 6px」),字的兩格必不紅;
 *       ② 拿掉 Tag 的 `line-bleed`(一個與一組)→ 四格 Tag 必紅(列被撐高 / 第一排低 1.5px),字與人員格必不紅;
 *       ③ 一個 Tag 不靠行頂、照基線放 → 帶圖示 Tag 必紅(以圖示合成基線,列被撐高 2.5px),字、不帶圖示 Tag、同一排兩個必不紅;
 *       ④ 一組 Tag 改收在每個 Tag 身上 → 多排那一格必紅(排距只剩 1px),字、同一排兩個、單一 Tag 必不紅 —— 四組都成立才 exit 0。
 *   另一格(不開瀏覽器,先跑):一組 Tag 的收法寫成 `line-bleed-*`(styles/base.css),它寫的是 margin-block,lib/utils.ts 把它登記在
 *       tailwind-merge 的 `my` 群組 —— 量 `cn('my-2', 'line-bleed-*')` 只留後者、`cn('line-bleed-*', 'my-2')` 只留 my-2;--selftest 另把登記
 *       那一行拿掉重打包,兩個 class 都留下(= 這格量得到登記有沒有生效)才算對照組成立。
 *   儀器失效(exit 1,不是產品裁決): story 開不起來、九格少了任一格、兩行描述沒有真的換成兩行、多排那一格沒有真的換成 ≥ 2 排、
 *         同一排那一格不是一排、找不到值的字或頭像、頭像沒載到圖片、中文字型前提不成立。
 *
 * 由來(2026-12-16,0.1.0-beta.168 dl 包):下游 workspace 回報值以非文字元素開頭的 DescriptionItem(水平)基線歪約 6px。
 * 根因:列用 `items-baseline`,PersonDisplay 的第一個子項是頭像(沒有字),flex 容器的基線以頭像盒底合成,標籤被拉到頭像底。
 * 修在列(description-list.tsx 改 `items-start`,錨線 = 文字一行;Field「Control area」核心原則),不在 PersonDisplay 補;
 * 值裡的 Tag(一個或一組)照 Field 第一排錨點規則、錨高換成文字一行:靠行頂、上下各收 (1lh − 24)/2(base.css line-bleed),排距照 tag.spec gap-1。
 *
 * 量法:
 *   基線 = 在第一個有字的文字節點前插一個 0×0、vertical-align: baseline 的 inline-block,它的底就是那一行的基線(量完拿掉);
 *          頭像裡的縮寫字(圖還沒載到時)、sr-only、aria-hidden 的字不算「值的字」。文字節點的父層是 flex / grid 時先包一層行內 span 再插,
 *          免得探針自己變成一個 flex 子項被置中。
 *   中線 = 標籤:dt 的頂 + 一行行高的一半;值:第一個 [data-avatar-size](頭像)盒子的上下中點。
 *   兩行描述先確認值真的排成 ≥ 2 行(Range 的每行矩形),否則判儀器失效 —— 沒換行就沒量到「對第一行」。
 *   Tag 的排 = 值裡 [data-tag-root] 依盒頂分組;排距 = 下一排最高的頂 − 這一排最低的底。頭像要是圖片(<img>),縮寫字的頭像量不到修前那 6.5px。
 *
 * 中文字型:量字的基線與行高,前提是中文由真的中文字型畫(scripts/lib/cjk-font-probe.mjs probeCjkFont);前提不成立 = 儀器失效。
 *
 * 用法:node scripts/gates/browser/description-item-first-line-invariant.mjs [--static=<dir>] [--selftest]
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { launchBrowser, openStory, StoryRenderInstrumentError } from '../../lib/launch-browser.mjs'
import { describeCjkFont, probeCjkFont } from '../../lib/cjk-font-probe.mjs'
import { build } from 'esbuild'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const arg = (name, fallback) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback
const SELFTEST = process.argv.includes('--selftest')
const root = path.resolve(REPO, arg('static', 'storybook-static'))

// ── 另一格:tailwind-merge 認得 line-bleed(原始碼打包,不讀 dist;固定檔名見 scripts/.gate-bundles/README.md)──────────
{
  const UTILS = path.join(REPO, 'packages/design-system/src/lib/utils.ts')
  const source = readFileSync(UTILS, 'utf8')
  const REGISTRATION = /^\s*'my': \[\{ 'line-bleed': \[validators\.isArbitraryValue\] \}\],\n/m
  if (!REGISTRATION.test(source)) { console.log('✗ 儀器失效:lib/utils.ts 找不到 line-bleed 的 my 群組登記那一行(改寫了?更新本閘的比對)'); process.exit(1) }
  const sources = [source, source.replace(REGISTRATION, '')]
  const result = await build({
    stdin: { contents: sources.map((_, i) => `export { cn as cn${i} } from 'utils-variant:${i}'`).join('\n'), resolveDir: path.dirname(UTILS), loader: 'js' },
    bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
    plugins: [{ name: 'utils-variants', setup(b) {
      b.onResolve({ filter: /^utils-variant:\d+$/ }, (a) => ({ path: a.path.split(':')[1], namespace: 'variant' }))
      b.onLoad({ filter: /.*/, namespace: 'variant' }, (a) => ({ contents: sources[Number(a.path)], loader: 'ts', resolveDir: path.dirname(UTILS) }))
    } }],
  }).catch((e) => { console.log(`✗ 儀器失效:esbuild 打包 lib/utils.ts 失敗:${e.message}`); process.exit(1) })
  mkdirSync(path.join(REPO, 'scripts/.gate-bundles'), { recursive: true })
  writeFileSync(path.join(REPO, 'scripts/.gate-bundles/description-item-cn.mjs'), result.outputFiles[0].text)
  const { cn0, cn1 } = await import('../../.gate-bundles/description-item-cn.mjs')
  const BLEED = 'line-bleed-[var(--tag-height-md)]'
  const merged = [cn0('my-2', BLEED), cn0(BLEED, 'my-2')]
  const ok = merged[0] === BLEED && merged[1] === 'my-2'
  console.log(`${ok ? '✓' : '✗'} cn('my-2', '${BLEED}') = '${merged[0]}';反過來 = '${merged[1]}'(後寫的留下,同 my-*)`)
  if (SELFTEST) {
    const control = cn1('my-2', BLEED)
    const red = control !== BLEED
    console.log(`${red ? '✓' : '✗'} selftest 拿掉 my 群組登記:cn('my-2', '${BLEED}') = '${control}'${red ? '(兩個都留,量具看得到登記)' : '(仍只留一個 —— 量具看不到登記,對照組不成立)'}`)
    if (!red) process.exit(1)
  } else if (!ok) process.exit(1)
}

// @value-source: packages/design-system/src/components/DescriptionList/description-list.spec.md 「標籤與值第一行的字基線差 ≤ 0.5px」
const FIRST_LINE_TOLERANCE_PX = 0.5
// @value-source: packages/design-system/src/components/Tag/tag.spec.md 「Tag 與 Tag 之間：`gap-1`（4px）」
const TAG_ROW_GAP_PX = 4

const STORY = 'design-system-components-descriptionlist-展示--ticket-detail'
// divided 開(story 預設)與關(Storybook 網址帶 args)各量一次 —— 規格 M5:divided 只加上下內距與底線,不改對齊
const FACES = [
  { face: 'divided 開', query: '' },
  { face: 'divided 關', query: '&args=divided:!false' },
]
// 每一格量什麼:text = 字的基線;avatar = 頭像中線;oneRow = 只有一排 Tag、列高 = 純文字列;rows = 多排 Tag 的排距與下緣;lines = 值要排成幾行
const CELLS = {
  text: { label: '純文字', text: true },
  'two-line': { label: '兩行描述', text: true, lines: 2 },
  person: { label: '人員(負責人)', text: true, avatar: true },
  creator: { label: '人員(建立者)', text: true, avatar: true },
  'avatar-stack': { label: '多人頭像疊', avatar: true },
  'tag-icon': { label: '帶圖示 Tag', text: true, oneRow: true },
  'tag-plain': { label: '不帶圖示 Tag', text: true, oneRow: true },
  'tag-row': { label: '同一排兩個 Tag', text: true, oneRow: true },
  'tag-wrap': { label: '多排的一組 Tag', text: true, rows: true },
}
// 對照組(--selftest):把修法拿掉一塊,該紅的格要紅、不該紅的格不紅
const SABOTAGES = [
  { name: '① 列打回修前 items-baseline', css: '[data-alignment-cell]{align-items:baseline!important}', mustRed: ['person', 'creator', 'avatar-stack'], mustStay: ['text', 'two-line'] },
  { name: '② 拿掉 Tag 的 line-bleed(一個與一組)', css: '[data-alignment-cell]>dd>*{margin-block:0!important}', mustRed: ['tag-icon', 'tag-plain', 'tag-row', 'tag-wrap'], mustStay: ['text', 'two-line', 'person'] },
  { name: '③ 一個 Tag 不靠行頂(照基線放)', css: '[data-alignment-cell]>dd>[data-tag-root]{vertical-align:baseline!important}', mustRed: ['tag-icon'], mustStay: ['text', 'tag-plain', 'tag-row'] },
  { name: '④ 一組 Tag 改收在每個 Tag 身上', css: '[data-alignment-cell]>dd>:has(>[data-tag-root]){margin-block:0!important}[data-alignment-cell]>dd>*>[data-tag-root]{margin-block:-1.5px!important}', mustRed: ['tag-wrap'], mustStay: ['text', 'tag-row', 'tag-plain', 'tag-icon'] },
]

const PROBE = (cellKeys) => {
  const skipText = (node) => node.parentElement?.closest('[data-avatar-size],.sr-only,[aria-hidden="true"]')
  const firstText = (rootEl) => {
    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.textContent.trim() && !skipText(n) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP),
    })
    return walker.nextNode()
  }
  // 第一個有字的文字節點那一行的基線(0×0 inline-block 的底);父層是 flex / grid 時先包一層行內 span,探針才在行盒裡
  const baselineOf = (rootEl) => {
    const text = firstText(rootEl)
    if (!text) return null
    const parentDisplay = getComputedStyle(text.parentElement).display
    let wrapper = null
    if (/flex|grid/.test(parentDisplay)) {
      wrapper = document.createElement('span')
      text.parentNode.insertBefore(wrapper, text)
      wrapper.appendChild(text)
    }
    const probe = document.createElement('span')
    probe.style.cssText = 'display:inline-block;width:0;height:0;margin:0;padding:0;border:0;vertical-align:baseline'
    text.parentNode.insertBefore(probe, text)
    const y = probe.getBoundingClientRect().bottom
    probe.remove()
    if (wrapper) { wrapper.parentNode.insertBefore(text, wrapper); wrapper.remove() }
    return y
  }
  const lineCount = (rootEl) => {
    const text = firstText(rootEl)
    if (!text) return 0
    const range = document.createRange()
    range.selectNodeContents(text)
    return new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top))).size
  }
  const out = {}
  for (const key of cellKeys) {
    const row = document.querySelector(`[data-alignment-cell="${key}"]`)
    if (!row) { out[key] = { missing: '找不到這一列' }; continue }
    const dt = row.querySelector('dt')
    const dd = row.querySelector('dd')
    if (!dt || !dd) { out[key] = { missing: '這一列沒有 dt / dd' }; continue }
    const dtRect = dt.getBoundingClientRect()
    const lineHeight = parseFloat(getComputedStyle(dt).lineHeight)
    const labelBaseline = baselineOf(dt)
    const valueBaseline = baselineOf(dd)
    const avatar = dd.querySelector('[data-avatar-size]')
    const avatarRect = avatar ? avatar.getBoundingClientRect() : null
    const rowRect = row.getBoundingClientRect()
    const tagRects = [...dd.querySelectorAll('[data-tag-root]')].map((t) => t.getBoundingClientRect())
    const tagRows = []
    for (const r of tagRects) {
      const hit = tagRows.find((g) => Math.abs(g.top - r.top) < 2)
      if (hit) { hit.bottom = Math.max(hit.bottom, r.bottom) } else tagRows.push({ top: r.top, bottom: r.bottom })
    }
    tagRows.sort((x, y) => x.top - y.top)
    const next = row.nextElementSibling
    const borderBottom = parseFloat(getComputedStyle(row).borderBottomWidth) || 0
    out[key] = {
      align: getComputedStyle(row).alignItems,
      baselineDiff: labelBaseline == null || valueBaseline == null ? null : +(valueBaseline - labelBaseline).toFixed(2),
      centerDiff: avatarRect && Number.isFinite(lineHeight) ? +((avatarRect.top + avatarRect.bottom) / 2 - (dtRect.top + lineHeight / 2)).toFixed(2) : null,
      lines: lineCount(dd),
      rowHeight: +rowRect.height.toFixed(2),
      avatarImage: avatar ? Boolean(avatar.querySelector('img')) : null,
      tagRowCount: tagRows.length,
      tagRowGaps: tagRows.slice(1).map((g, i) => +(g.top - tagRows[i].bottom).toFixed(2)),
      // 最後一排下緣的界線:divided 開 = 這一列底線的上緣;關 = 下一列的頂(沒有下一列 = 這一列的底)
      tagBottomOver: tagRows.length ? +(tagRows[tagRows.length - 1].bottom - (borderBottom > 0 ? rowRect.bottom - borderBottom : (next ? next.getBoundingClientRect().top : rowRect.bottom))).toFixed(2) : null,
    }
  }
  return out
}

const server = await startA11yStaticServer({ rootDirectory: root, defaultFile: 'iframe.html' })
// 失敗一律附同源 404 帳本:「儀器沒拿到檔」不得被讀成「沒對齊」
process.once('exit', (code) => { if (code && server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', ')) })
const browser = await launchBrowser()
const context = await browser.newContext({ viewport: { width: 1200, height: 1000 }, deviceScaleFactor: 1 })
const page = await context.newPage()

/** 兩面各量一次;sabotageCss = 對照組要蓋上去的樣式(主跑不帶)。回 { results, instrument }。 */
async function measureFaces(sabotageCss) {
  const results = []
  const instrument = []
  for (const { face, query } of FACES) {
    try {
      // 渲染完成(含 play)+ render-health + 被量的那幾列本身 + 圖片就緒 + 版面連續 10 影格靜止才量(等元素本身,不用固定睡眠)
      await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(STORY)}&viewMode=story${query}`, {
        waitFor: '[data-alignment-cell="avatar-stack"] [data-avatar-size]', settleFrames: 10, navigationTimeoutMs: 90000, notFound: server.notFound,
      })
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrument.push(`${face}:${error.message}`)
      continue
    }
    const font = await probeCjkFont(page, { within: 'dl' })
    if (!font.ok) { instrument.push(`${face}:${describeCjkFont(font)}`); continue }
    if (sabotageCss) {
      await page.addStyleTag({ content: sabotageCss })
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    }
    const measured = await page.evaluate(PROBE, Object.keys(CELLS))
    const divided = await page.evaluate(() => getComputedStyle(document.querySelector('[data-alignment-cell="text"]')).borderBottomWidth)
    // divided 開 / 關真的是兩種畫面(底線粗細),否則「各量一次」只是同一面量兩次
    if ((face === 'divided 開') !== (parseFloat(divided) > 0)) instrument.push(`${face}:這一面的列底線是 ${divided},跟要量的 divided 狀態對不上(args 沒生效)`)
    for (const [key, spec] of Object.entries(CELLS)) {
      const m = measured[key]
      if (m?.missing) { instrument.push(`${face} ${spec.label}:${m.missing}`); continue }
      if (spec.text && m.baselineDiff == null) instrument.push(`${face} ${spec.label}:找不到值的字或標籤的字,量不到基線`)
      if (spec.avatar && m.centerDiff == null) instrument.push(`${face} ${spec.label}:找不到值的頭像,量不到中線`)
      if (spec.avatar && m.avatarImage === false) instrument.push(`${face} ${spec.label}:頭像沒載到圖片(縮寫字的頭像量不到修前的偏差)`)
      if (spec.lines && m.lines < spec.lines) instrument.push(`${face} ${spec.label}:值只排成 ${m.lines} 行(要 ≥ ${spec.lines} 行才量得到「對第一行」)`)
      if (spec.oneRow && m.tagRowCount !== 1) instrument.push(`${face} ${spec.label}:Tag 排成 ${m.tagRowCount} 排(這一格要只有一排)`)
      if (spec.rows && m.tagRowCount < 2) instrument.push(`${face} ${spec.label}:Tag 只排成 ${m.tagRowCount} 排(要 ≥ 2 排才量得到排距)`)
    }
    results.push({ face, font: describeCjkFont(font), measured })
  }
  return { results, instrument }
}

/** 逐格判定;回沒過的 [{ face, key, what, diff }],quiet = 不印每一格。 */
function judge(results, quiet = false) {
  const failed = []
  const check = (face, key, what, diff, limit) => {
    const ok = Math.abs(diff) <= limit
    if (!quiet) console.log(`${ok ? '✓' : '✗'} ${face} ${CELLS[key].label}:${what}差 ${diff}px(≤ ${limit}px)`)
    if (!ok) failed.push({ face, key, what, diff })
  }
  for (const { face, font, measured } of results) {
    if (!quiet) console.log(`── ${face}(${font};列的 align-items = ${measured.text.align})`)
    for (const [key, spec] of Object.entries(CELLS)) {
      const m = measured[key]
      if (spec.text) check(face, key, '標籤與值第一行的字基線', m.baselineDiff, FIRST_LINE_TOLERANCE_PX)
      if (spec.avatar) check(face, key, '值的頭像中線與標籤第一行中線', m.centerDiff, FIRST_LINE_TOLERANCE_PX)
      if (spec.oneRow) check(face, key, '列高與純文字列', +(m.rowHeight - measured.text.rowHeight).toFixed(2), FIRST_LINE_TOLERANCE_PX)
      if (spec.rows) {
        m.tagRowGaps.forEach((gap, i) => check(face, key, `第 ${i + 1}、${i + 2} 排的排距與 ${TAG_ROW_GAP_PX}px `, +(gap - TAG_ROW_GAP_PX).toFixed(2), FIRST_LINE_TOLERANCE_PX))
        // 單向:最後一排下緣只准在界線之內(超過 = 壓到底線或下一列)
        const over = Math.max(0, m.tagBottomOver)
        check(face, key, '最後一排下緣超出這一列的界線(底線 / 下一列的頂)', over, FIRST_LINE_TOLERANCE_PX)
      }
    }
  }
  return failed
}

const label = (keys) => keys.map((k) => CELLS[k].label).join('、')
if (!SELFTEST) {
  const { results, instrument } = await measureFaces(null)
  await browser.close()
  await server.stop()
  if (instrument.length) {
    // 沒量到 ≠ 通過:取樣不完整,本次不下產品判定
    for (const line of instrument) console.log(`✗ 儀器失效 ${line}`)
    console.log('✗ 儀器失效:這不是產品裁決,本次不判定標籤與值的對齊')
    process.exit(1)
  }
  const failed = judge(results)
  console.log(failed.length ? `✗ description-item-first-line ${failed.length} 處沒對齊` : `✅ description-item-first-line PASS(${results.length} 面 × ${Object.keys(CELLS).length} 格)`)
  process.exit(failed.length ? 1 : 0)
}

let allOk = true
for (const sabotage of SABOTAGES) {
  const { results, instrument } = await measureFaces(sabotage.css)
  if (instrument.length) {
    for (const line of instrument) console.log(`✗ 儀器失效(${sabotage.name})${line}`)
    allOk = false
    continue
  }
  const redKeys = new Set(judge(results, true).map((f) => f.key))
  const missed = sabotage.mustRed.filter((k) => !redKeys.has(k))
  const wrongly = sabotage.mustStay.filter((k) => redKeys.has(k))
  console.log(`selftest ${sabotage.name}:紅的格 = ${label([...redKeys]) || '無'}`)
  if (missed.length) console.log(`  ✗ ${label(missed)} 沒紅 —— 量具看不到這個缺陷`)
  if (wrongly.length) console.log(`  ✗ ${label(wrongly)} 也紅 —— 這幾格不受這塊修法影響,量具誤指`)
  if (missed.length || wrongly.length) allOk = false
}
await browser.close()
await server.stop()
console.log(allOk ? '✓ selftest:四組對照該紅的都紅、不該紅的都不紅,量具兩面都成立' : '✗ selftest:對照組不成立')
process.exit(allOk ? 0 : 1)
