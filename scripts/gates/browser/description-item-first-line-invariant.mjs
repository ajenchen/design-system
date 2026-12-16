#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#標籤與值的對齊 「horizontal 的一列裡,標籤第一行的字與值第一行的字在同一條基線上 —— 值以什麼開頭都一樣」 sha:d16af9e9ffa2
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#標籤與值的對齊 「值以頭像 / 圖示開頭時,那個頭像 / 圖示置中在值的第一行,不把標籤往下拉」 sha:d16af9e9ffa2
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#標籤與值的對齊 「最後一列(已知邊界)逐格印出實測,比已知的偏差再多出量測容差才紅」 sha:d16af9e9ffa2
 * @gate-contract
 *   保證: DescriptionList horizontal 的每一列,標籤第一行的字與值第一行的字在同一條基線上(差 ≤ 0.5px);值以頭像開頭時,
 *         頭像中線對標籤第一行中線(差 ≤ 0.5px)。量展示頁「工單詳情」的純文字 / 人員(負責人、建立者)/ 多人頭像疊 / 兩行描述,
 *         divided 開與關各一次。帶圖示 Tag 是規格「已知邊界」那一列(行內盒比一行高):逐格印實測,偏差超過已知的 1.5px 再加 0.5px 才紅。
 *   紅: 任一格超過上面的差 → 指名哪一面(divided 開 / 關)、哪一格、差幾 px,exit 1。--selftest 把列打回修前的 `items-baseline`:
 *       負責人、建立者、多人頭像疊三格必須紅(修前實測標籤比人名 / 頭像中線低約 6.5px,下游回報「約 6px」),純文字與兩行描述必須不紅
 *       —— 兩面都成立才 exit 0。
 *   綠: 每一格都在差之內。只量像素(插一個 0×0 的行內探針取基線、取盒子的中線),不看 class;等那一列本身出現、版面靜止才量,
 *       跟機器快慢無關;同一份建置重複跑結果相同。
 *   儀器失效(exit 1,不是產品裁決): story 開不起來、六格少了任一格、兩行描述沒有真的換成兩行、找不到值的字或頭像、中文字型前提不成立。
 *
 * 由來(2026-12-16,0.1.0-beta.168 dl 包):下游 workspace 回報值以非文字元素開頭的 DescriptionItem(水平)基線歪約 6px。
 * 根因:列用 `items-baseline`,PersonDisplay 的第一個子項是頭像(沒有字),flex 容器的基線以頭像盒底合成,標籤被拉到頭像底。
 * 修在列(description-list.tsx 改 `items-start`,同 item-anatomy「Prefix 垂直對齊」與 Field 水平佈局「第一行中線」),不在 PersonDisplay 補。
 *
 * 量法:
 *   基線 = 在第一個有字的文字節點前插一個 0×0、vertical-align: baseline 的 inline-block,它的底就是那一行的基線(量完拿掉);
 *          頭像裡的縮寫字(圖還沒載到時)、sr-only、aria-hidden 的字不算「值的字」。文字節點的父層是 flex / grid 時先包一層行內 span 再插,
 *          免得探針自己變成一個 flex 子項被置中。
 *   中線 = 標籤:dt 的頂 + 一行行高的一半;值:第一個 [data-avatar-size](頭像)盒子的上下中點。
 *   兩行描述先確認值真的排成 ≥ 2 行(Range 的每行矩形),否則判儀器失效 —— 沒換行就沒量到「對第一行」。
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

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const arg = (name, fallback) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback
const SELFTEST = process.argv.includes('--selftest')
const root = path.resolve(REPO, arg('static', 'storybook-static'))

// @value-source: packages/design-system/src/components/DescriptionList/description-list.spec.md 「上表前三列的格子,標籤與值第一行的字基線差 ≤ 0.5px,值以頭像開頭時頭像中線與標籤第一行中線差也 ≤ 0.5px」
const FIRST_LINE_TOLERANCE_PX = 0.5
// @value-source: packages/design-system/src/components/DescriptionList/description-list.spec.md 「**已知邊界**:這一行被撐高,盒子靠列頂,盒裡的字 / 頭像中線比標籤低 1.5px」
const KNOWN_EDGE_PX = 1.5

const STORY = 'design-system-components-descriptionlist-展示--ticket-detail'
// divided 開(story 預設)與關(Storybook 網址帶 args)各量一次 —— 規格 M5:divided 只加上下內距與底線,不改對齊
const FACES = [
  { face: 'divided 開', query: '' },
  { face: 'divided 關', query: '&args=divided:!false' },
]
// 每一格量什麼:text = 字的基線;avatar = 頭像中線(值以頭像開頭的格,規格「置中在值的第一行」);edge = 規格「已知邊界」那一列
const CELLS = {
  text: { label: '純文字', text: true },
  person: { label: '人員(負責人)', text: true, avatar: true },
  creator: { label: '人員(建立者)', text: true, avatar: true },
  'two-line': { label: '兩行描述', text: true, lines: 2 },
  'tag-icon': { label: '帶圖示 Tag', text: true, edge: true },
  'avatar-stack': { label: '多人頭像疊', avatar: true },
}
// 修前寫法:列的 align-items 打回 baseline(description-list.tsx 修前 `flex items-baseline`)
const SABOTAGE = '[data-alignment-cell]{align-items:baseline!important}'
// 對照組必須紅的格(修前實測:人名 / 頭像中線比標籤高約 6.5px)與必須不紅的格(值是字,兩種寫法都同一條基線)
const SABOTAGE_MUST_RED = ['person', 'creator', 'avatar-stack']
const SABOTAGE_MUST_STAY = ['text', 'two-line']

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
    out[key] = {
      align: getComputedStyle(row).alignItems,
      baselineDiff: labelBaseline == null || valueBaseline == null ? null : +(valueBaseline - labelBaseline).toFixed(2),
      centerDiff: avatarRect && Number.isFinite(lineHeight) ? +((avatarRect.top + avatarRect.bottom) / 2 - (dtRect.top + lineHeight / 2)).toFixed(2) : null,
      lines: lineCount(dd),
      rowHeight: +row.getBoundingClientRect().height.toFixed(2),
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
  if (SELFTEST) await page.addStyleTag({ content: SABOTAGE })
  const measured = await page.evaluate(PROBE, Object.keys(CELLS))
  const divided = await page.evaluate(() => getComputedStyle(document.querySelector('[data-alignment-cell="text"]')).borderBottomWidth)
  // divided 開 / 關真的是兩種畫面(底線粗細),否則「各量一次」只是同一面量兩次
  if ((face === 'divided 開') !== (parseFloat(divided) > 0)) instrument.push(`${face}:這一面的列底線是 ${divided},跟要量的 divided 狀態對不上(args 沒生效)`)
  results.push({ face, font: describeCjkFont(font), measured })
}
await browser.close()
await server.stop()

for (const { face, measured } of results) {
  for (const [key, spec] of Object.entries(CELLS)) {
    const m = measured[key]
    if (m?.missing) { instrument.push(`${face} ${spec.label}:${m.missing}`); continue }
    if (spec.text && m.baselineDiff == null) instrument.push(`${face} ${spec.label}:找不到值的字或標籤的字,量不到基線`)
    if (spec.avatar && m.centerDiff == null) instrument.push(`${face} ${spec.label}:找不到值的頭像,量不到中線`)
    if (spec.lines && m.lines < spec.lines) instrument.push(`${face} ${spec.label}:值只排成 ${m.lines} 行(要 ≥ ${spec.lines} 行才量得到「對第一行」)`)
  }
}
if (instrument.length) {
  // 沒量到 ≠ 通過,也 ≠ 對照組紅了:取樣不完整,本次不下產品判定
  for (const line of instrument) console.log(`✗ 儀器失效 ${line}`)
  console.log('✗ 儀器失效:這不是產品裁決,本次不判定標籤與值的對齊')
  process.exit(1)
}

const failed = []
const check = (face, key, what, diff) => {
  const spec = CELLS[key]
  const limit = spec.edge ? KNOWN_EDGE_PX + FIRST_LINE_TOLERANCE_PX : FIRST_LINE_TOLERANCE_PX
  const ok = Math.abs(diff) <= limit
  const note = spec.edge ? `(已知邊界:規格記 ${KNOWN_EDGE_PX}px,超過 ${limit}px 才紅)` : `(≤ ${limit}px)`
  console.log(`${ok ? '✓' : '✗'} ${face} ${spec.label}:${what}差 ${diff}px${note}`)
  if (!ok) failed.push({ face, key, what, diff })
}
for (const { face, font, measured } of results) {
  console.log(`── ${face}(${font};列的 align-items = ${measured.text.align})`)
  for (const [key, spec] of Object.entries(CELLS)) {
    const m = measured[key]
    if (spec.text) check(face, key, '標籤與值第一行的字基線', m.baselineDiff)
    if (spec.avatar) check(face, key, '值的頭像中線與標籤第一行中線', m.centerDiff)
  }
}

if (SELFTEST) {
  const redKeys = new Set(failed.map((f) => f.key))
  const missed = SABOTAGE_MUST_RED.filter((k) => !redKeys.has(k))
  const wrongly = SABOTAGE_MUST_STAY.filter((k) => redKeys.has(k))
  const ok = missed.length === 0 && wrongly.length === 0
  console.log(`selftest(列打回 items-baseline):紅的格 = ${[...redKeys].map((k) => CELLS[k].label).join('、') || '無'}`)
  if (missed.length) console.log(`✗ selftest:修前寫法下 ${missed.map((k) => CELLS[k].label).join('、')} 沒紅 —— 量具看不到這個缺陷`)
  if (wrongly.length) console.log(`✗ selftest:修前寫法下 ${wrongly.map((k) => CELLS[k].label).join('、')} 也紅 —— 值是字的格兩種寫法都同一條基線,量具誤指`)
  if (ok) console.log('✓ selftest:對照組(打回 items-baseline)讓人員兩格與多人頭像疊紅、字的兩格不紅,量具兩面都成立')
  process.exit(ok ? 0 : 1)
}
console.log(failed.length ? `✗ description-item-first-line ${failed.length} 處沒對齊` : `✅ description-item-first-line PASS(${results.length} 面 × ${Object.keys(CELLS).length} 格)`)
process.exit(failed.length ? 1 : 0)
