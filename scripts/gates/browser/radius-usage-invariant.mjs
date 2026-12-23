#!/usr/bin/env node
/**
 * @implements packages/design-system/src/tokens/radius/radius.spec.md#radius-scale 「極小指示:圖表圖例色塊(8×8)這類短邊 ≤ 10px 的色塊 / 標記 | 短邊 ≤ 10px」
 * @implements packages/design-system/src/tokens/radius/radius.spec.md#radius-scale 「浮層外殼:Dialog、Popover、DropdownMenu、HoverCard、Command、Toast | 浮層外殼(Tooltip 除外)」
 * @implements packages/design-system/src/tokens/radius/radius.spec.md#四檔 「帶 `--elevation-200`(或 `-200-hover`)陰影、且沒有記號 class `lifted-item` 的元素」
 * @implements packages/design-system/src/tokens/radius/radius.spec.md#四檔 「陰影畫在本體上,或畫在跟本體同一個框的 `::before` 上(陰影自己一層的浮層,`../elevation/elevation.spec.md`「浮層共用樣式」),都算」
 * @implements packages/design-system/src/tokens/radius/radius.spec.md#使用規則 「貼齊視窗邊的外殼不圓角」
 * @implements packages/design-system/src/tokens/radius/radius.spec.md#使用規則 「其他短邊 ≤ 10px 的色塊、標記」
 * @implements packages/design-system/src/tokens/radius/radius.spec.md#禁止事項 「照 Tailwind 習慣寫 `rounded-sm` 想拿 4px,會靜默拿到 2px —— 所以不要靠名字猜,照上表的用途選;寫錯了會被 `scripts/gates/browser/radius-usage-invariant.mjs` 量出來(短邊 > 10px 的元素用 2px = 紅;短邊 ≤ 10px 的元素用 4px 也是紅)」
 *   判定改了一處:PROBE 認外殼時跳過帶記號 lifted-item 的元素(規格「機器判定」欄的意思 → 浮層外殼 新寫的定義),selftest ② 加兩面對照;
 *   judgeRadius 對 0px 外殼不判的那一行(本來就有)現在有規格句可指(「貼齊視窗邊的外殼不圓角」)
 *   本檔改量整張 UI 幾何對照表(tools/ui-geometry/contract.json,圓角是其中一列;另量頁首高、頁首按鈕高、側欄單行列高、可壓縮的項目 ↔ 後面第一個操作的間距):
 *   DS 自己的每一則 story 都量,「對照表新加一列,DS 範例 0 誤擋」由這支在 CI 持續證明;圓角的判法、例外清單、--selftest 原有六格一字未改
 *   按鈕包不包一層、單一顆或一組判定相同;共用外框 / 拼成一條 / 送出自己表單的鈕三種量得到的性質不判;頁首高那一列加手刻 <header>(橫排帶底線)
 *   action-bar.spec.md「搜尋框 / 標題」),形狀判定表改用出貨的對照表;不在那一列範圍的兩型改用量得到的性質排除、不登記 pending:
 *   一串裡以只有圖示的移除鈕結尾的一筆(layoutSpace.spec.md 總原則 ③ 第 3 條)、不縮且寬度由內容決定的操作群裡(action-bar.spec.md「操作群」列);
 *   單欄位 + 送出它的鈕由範例改成表單(form-validation.spec.md「需要填的欄位只有一個」),既有的「送出自己表單」性質排除。
 *   頁首高那一列不量頁面裡有框區塊(四邊框或 --elevation-100、四角圓、不浮起來)第一個子項的 <header>(radius.spec.md「不浮起來的容器」)
 * @gate-contract
 *   保證: 建置好的 Storybook 裡,每一則 story 都照 UI 幾何對照表(packages/design-system/tools/ui-geometry/contract.json;產生器
 *         scripts/tools/ui-geometry-contract.mjs 從規格原句與 componentMeta 產生,本檔先驗它沒漂移)量;其中圓角那一列 ——
 *         每一個有圓角的元素,圓角都照 radius.spec.md「四檔」表的用途選 ——
 *         規則只讀那張表的「值 / 機器判定」兩欄(scripts/lib/token-allow-sets.mjs parseRadiusScale,經產生器抄進對照表),判定只住
 *         packages/design-system/tools/ui-geometry/index.mjs judgeRadius / judgeUiGeometry。量的是計算後的像素(getComputedStyle + getBoundingClientRect),
 *         不是 class 名字 —— 照 Tailwind 習慣寫 rounded-sm 想拿 4px、實際拿到 2px,這裡量得到。
 *         user 2026-11-15:「本來在該使用什麼圓角的時候不就要動腦想看到底怎樣用才符合ds規範嗎？」
 *   紅: R0 量到的值不在表上(6px、50%、橢圓雙值);R1 2px 那一檔用在短邊 > 10px 的元素;R2 浮層外殼(帶 --elevation-200 陰影、
 *       沒有記號 lifted-item)不是 8px(量到 0px = 貼邊外殼,不判)、含 role=tooltip 的外殼不是 4px;R3 8px 用在不是浮層外殼、
 *       也不是四角跟外殼重合的裁切層的元素(帶 lifted-item 的拖影 / 圖表提示 / 跳過連結寫 8px 就是這條);
 *       R4 4px 用在短邊 ≤ 10px 的小色塊 / 標記(寬高都 ≤ 1px 的讀屏隱藏寫法、可以操作的控件不判)。
 *       其他列:頁首(data-slot="chrome-header" / AppShell 頁首欄裡手刻的頁首 / 其他地方橫排帶底線、不是頁面有框區塊第一個子項的手刻 <header>)總高 ≠ --chrome-header-height;
 *       側欄單行的列高不是任何一檔 --field-height-<sm|md|lg>(與 --item-row-min-h 取大);橫排裡欄位(搜尋框 / 下拉)或 B 家族頁首的標題,行尾到後面第一個看得見的操作
 *       (按鈕 / 連結,單一顆也算)行首 < --layout-space-loose(欄位與那顆鈕共用一個畫出來的外框、拼成一條相連組、那顆是送出這個欄位所在表單的送出鈕、
 *       這一列是一串裡以只有圖示的移除鈕結尾的一筆,或整對在不縮、寬度由內容決定的操作群裡,不判)。
 *       例外只認 scripts/data/radius-usage-exceptions.json 逐筆登記(exceptions = 有理由的例外;pending = 量到、還沒修的現況違規,
 *       只准變少;哪些由 AI 直接修、哪些要先給 user 看,寫在該檔 $comment);登記了卻沒對到任何元素(過期)也紅(--limit 跑法不判過期)。→ 指名 story / 元素 / 規則,exit 1。
 *   綠: 全部 story 量完,沒有未登記的違規、沒有過期登記。
 *   儀器失效(exit 2,印 INSTRUMENT-FAIL): 讀不懂規格表 / 例外檔、對照表跟規格重新產生的不一樣、建置不存在或比原始碼舊、任一則 story 開不起來、
 *       量不到浮層陰影的參考值或任一個 token 的值、一則都沒量到 —— 不讀成通過。
 *   `--selftest`: ① judgeRadius 判定表(每條規則該紅 / 該綠各至少一格,含 Tooltip 例外、裁切層、rounded-[inherit]、外殼不圓);
 *       ② 真建置四種破法各自指名紅、注入前同一則不紅:Button 展示頁把按鈕改 8px → R3;Popover 開著的那一則把外殼改 4px → R2;
 *       塞一個 40×40 的 2px 方塊 → R1;Tag 檢閱器的圖例小色塊改 4px → R4;記號 lifted-item 兩面(2026-12-11 BL-380 L-03):塞一個帶浮層陰影、記號 lifted-item、8px 的拖影 → R3,
 *       同樣的元素拿掉記號、改 4px → R2(沒記號照外殼判),帶記號、4px → 這一格不紅。
 *       ③ 對照表的真建置破法(BL-710):AppShell 頁首改 56px → chrome-header-height;側欄列改 40px → sidebar-row-height;
 *       DataTable 工具列欄距改 4px → compressible-action-gap;每格注入前先證明量具量到那一列(計數 > 0)而且不紅。
 *       ④ 真瀏覽器形狀判定表(BL-710 修正輪,SHAPE_TABLE / HEADER_TABLE):同一個距離換幾種寫法(單鈕 / 兩顆並排 / 包一層群組 / 連結),
 *       判定只跟距離走;共用外框、拼成一條、送出自己表單的鈕、一串、不縮的操作群五種量得到的性質各一格綠,一串 / 操作群 / 沒包表單各有同距離的紅格;
 *       只開搜尋對話框的搜尋框(data-opens-dialog)一格綠、四格紅(太近 / 有字 / 沒標記 / 只寫唯讀);
 *       手刻 <header> 橫排帶底線才量頁首高,頁面裡有框區塊的第一個 <header> 不量(有框沒圓角、不是第一個子項的照量 → 紅)。
 *
 * 用法:node scripts/gates/browser/radius-usage-invariant.mjs [--build=storybook-static] [--concurrency=4] [--limit=N] [--dump=<json>] [--selftest]
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launchBrowser, openStory, requireFreshStorybookBuild, INSTRUMENT_FAIL_MARKER } from '../../lib/launch-browser.mjs'
import { readServedStorybookIndex, startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { MAX_INSTRUMENT_FAILURES } from '../../lib/browser-gate-limits.mjs' // 同值只留一份(BL-279)
import { entryMatch, judgeRadius } from '../../lib/radius-usage.mjs'
import { UI_GEOMETRY_PROBE, judgeUiGeometry, loadUiGeometryContract } from '../../../packages/design-system/tools/ui-geometry/index.mjs'
import { contractDrift } from '../../tools/ui-geometry-contract.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
const BUILD = resolve(ROOT, arg('build', 'storybook-static'))
const SPEC = 'packages/design-system/src/tokens/radius/radius.spec.md'
const EXCEPTIONS = 'scripts/data/radius-usage-exceptions.json'
const SELFTEST = process.argv.includes('--selftest')
const LIMIT = Number(arg('limit', '0'))
const CONCURRENCY = Math.max(1, Number(arg('concurrency', '4')) || 4)
const DUMP = arg('dump', null)
const VIEWPORT = { width: 1280, height: 900 }
// 圓角不隨密度 / 主題變(radius.css 沒有任何 data-density / data-theme 選擇器)→ 只量標準密度、亮色
const GLOBALS = 'theme:light;density:md'
// 判定讀的是計算後的 border-radius 值(動畫不改它);進場縮放會讓短邊量得較小:R1 只會少報,R4 可能誤紅 —— 所以要等版面靜止才量。
// 所以只等 3 個靜止影格(a11y 掃描要等 10,因為它量顏色對比會被淡入動畫影響);1084 則 story 的總時間在 CI 有上限
const RADIUS_USAGE_SETTLE_FRAMES = 3

class InstrumentError extends Error {}
const fail = (msg) => { console.log(`✗ ${INSTRUMENT_FAIL_MARKER} ${msg}`); process.exit(2) }

// ── 頁面裡的量具 ─────────────────────────────────────────────────────────────────────────────
// 唯一實作 = packages/design-system/tools/ui-geometry/index.mjs UI_GEOMETRY_PROBE(產品端 audit:a11y 同一支);呼叫時帶對照表。
// 回 { refs, tokens, radius, measured }:refs = 浮層陰影參考值;radius = 每一個看得見、有圓角或是浮層外殼的元素;measured = 其他各列量到的數字。
export const PROBE = UI_GEOMETRY_PROBE

// ── 讀規則 / 例外 ────────────────────────────────────────────────────────────────────────────
/** UI 幾何對照表(圓角那一列的刻度 = contract.radiusScale,產生器從 ${SPEC}「四檔」讀);對照表跟規格重新產生的不一樣 = 儀器失效 */
export function readContract() {
  let drift
  try { drift = contractDrift() } catch (e) { throw new InstrumentError(`UI 幾何對照表的來源讀不懂:${e.message}`) }
  if (drift) throw new InstrumentError(drift)
  try { return loadUiGeometryContract() } catch (e) { throw new InstrumentError(e.message) }
}
export function readExceptions(text = readFileSync(join(ROOT, EXCEPTIONS), 'utf8'), ruleIds = []) {
  let j
  try { j = JSON.parse(text) } catch (e) { throw new InstrumentError(`${EXCEPTIONS} 不是 JSON:${e.message}`) }
  const out = []
  for (const kind of ['exceptions', 'pending']) {
    if (!Array.isArray(j?.[kind])) throw new InstrumentError(`${EXCEPTIONS} 缺 ${kind} 陣列`)
    j[kind].forEach((e, i) => {
      const where = `${EXCEPTIONS} ${kind}[${i}]`
      if (!Array.isArray(e?.stories) || !e.stories.length || e.stories.some((s) => typeof s !== 'string' || !s)) throw new InstrumentError(`${where} 缺 stories(story id 陣列,結尾 * = 開頭相同)`)
      if (!['R0', 'R1', 'R2', 'R3', 'R4', ...ruleIds].includes(e.rule)) throw new InstrumentError(`${where} rule 要寫 R0–R4 或對照表其他列的 id(${ruleIds.join(' / ')})`)
      if (!Array.isArray(e.classIncludes) || !e.classIncludes.length) throw new InstrumentError(`${where} classIncludes 要寫至少一個 class(指名是哪一個元素)`)
      if (typeof e.reason !== 'string' || !e.reason.trim()) throw new InstrumentError(`${where} 缺理由`)
      if (kind === 'pending' && (typeof e.visualChange !== 'string' || !e.visualChange.trim())) throw new InstrumentError(`${where} 缺 visualChange(照規格修了畫面會怎麼變)`)
      out.push({ ...e, kind, index: i, used: new Set() })
    })
  }
  return out
}

// ── 掃描 ─────────────────────────────────────────────────────────────────────────────────────
export async function scan(server, ids, contract) {
  const results = {}
  const failures = []
  let next = 0
  // 沙箱下 Chromium 是 --single-process(lib/launch-browser.mjs SANDBOX_ARGS):關掉最後一個分頁會連瀏覽器一起收掉,
  // 所以出錯時整個瀏覽器重開,不只換分頁
  const worker = async () => {
    let browser = await launchBrowser()
    let page = await browser.newPage({ viewport: VIEWPORT })
    try {
      while (next < ids.length && failures.length < MAX_INSTRUMENT_FAILURES) {
        const id = ids[next++]
        try {
          const url = `${server.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story&globals=${encodeURIComponent(GLOBALS)}`
          await openStory(page, url, { label: id, settleFrames: RADIUS_USAGE_SETTLE_FRAMES, notFound: server.notFound })
          results[id] = await page.evaluate(PROBE, contract)
          const { instrument } = judgeUiGeometry(results[id], contract)
          if (instrument.length) failures.push(`${id}:${instrument.join(';')}`)
        } catch (e) {
          failures.push(`${id}:${String(e?.message ?? e).split('\n')[0].slice(0, 240)}`)
          try { await browser.close() } catch {}
          browser = await launchBrowser()
          page = await browser.newPage({ viewport: VIEWPORT })
        }
      }
    } finally { try { await browser.close() } catch {} }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, ids.length) }, worker))
  return { results, failures }
}

export function evaluate(results, contract, entries) {
  const violations = []
  const counts = {}
  for (const [story, result] of Object.entries(results)) {
    const judged = judgeUiGeometry(result, contract)
    for (const [rule, n] of Object.entries(judged.counts)) counts[rule] = (counts[rule] ?? 0) + n
    for (const v of judged.violations) {
      // 例外清單的 rule:圓角寫 R0–R4,其他列寫對照表的 id
      const el = { ...v.element, ...(v.group ? { group: v.group } : {}), violation: { rule: v.radiusRule ?? v.rule, text: v.text, expected: v.expected, got: v.got, spec: v.spec } }
      // 多筆都對得上(一筆的 class 是另一筆的子集)→ 取指名最細的那一筆(classIncludes 最多),通用的那筆才不會把細的吃掉、讓細的看起來過期
      let best = null
      for (const e of entries) {
        const s = entryMatch(e, story, el)
        if (s && (!best || e.classIncludes.length > best.e.classIncludes.length)) best = { e, s }
      }
      if (best) { best.e.used.add(best.s); continue }
      violations.push({ story, ...el })
    }
  }
  const radiusRule = contract.rules.find((r) => r.kind === 'radius').id
  return { violations, elements: counts[radiusRule] ?? 0, counts }
}

function describe(el) {
  const next = el.group ? ` → 後面那一組 <${el.group.tag}> ${el.group.w}×${el.group.h}${el.group.label ? ` 「${el.group.label}」` : ''}` : ''
  return `<${el.tag}${el.role ? ` role=${el.role}` : ''}> ${el.w}×${el.h} 「${el.cls.slice(0, 120)}」${next}`
}

function printViolations(violations) {
  const groups = new Map()
  for (const v of violations) {
    const key = `${v.violation.rule}|${v.tag}|${v.cls}`
    const g = groups.get(key) ?? { v, stories: new Set(), n: 0 }
    g.stories.add(v.story); g.n++
    groups.set(key, g)
  }
  for (const { v, stories, n } of groups.values()) {
    console.log(`   - ${v.violation.rule} ${v.violation.text}:量到 ${v.violation.got},應為 ${v.violation.expected}(規格 ${v.violation.spec})`)
    console.log(`       ${describe(v)} × ${n}(${stories.size} 則:${[...stories].slice(0, 4).join('、')}${stories.size > 4 ? ' …' : ''})`)
  }
  return groups.size
}

// ── 對照組 ───────────────────────────────────────────────────────────────────────────────────
export function decisionTable(scale) {
  const base = { corners: ['4px', '4px', '4px', '4px'], w: 80, h: 32, surface: false, tooltip: false, clip: false, inherit: false }
  const c = (v) => [v, v, v, v]
  const T = [
    ['一般按鈕 4px', base, null],
    ['按鈕 8px(不是浮層)', { ...base, corners: c('8px') }, 'R3'],
    ['浮層外殼 8px', { ...base, corners: c('8px'), w: 300, h: 200, surface: true }, null],
    ['浮層外殼 4px', { ...base, corners: c('4px'), w: 300, h: 200, surface: true }, 'R2'],
    ['Tooltip 外殼 4px', { ...base, corners: c('4px'), surface: true, tooltip: true }, null],
    ['Tooltip 外殼 8px', { ...base, corners: c('8px'), surface: true, tooltip: true }, 'R2'],
    ['外殼的裁切層 8px(四角重合)', { ...base, corners: c('8px'), clip: true }, null],
    ['外殼的標題列只圓上兩角(重合)', { ...base, corners: ['8px', '8px', '0px', '0px'], clip: true }, null],
    ['外殼裡的卡片 8px(沒重合)', { ...base, corners: c('8px') }, 'R3'],
    ['8×8 色塊 2px', { ...base, corners: c('2px'), w: 8, h: 8 }, null],
    ['10×10 色塊 2px(門檻上)', { ...base, corners: c('2px'), w: 10, h: 10 }, null],
    ['4×30 細線 2px(看短邊)', { ...base, corners: c('2px'), w: 4, h: 30 }, null],
    ['40×40 方塊 2px', { ...base, corners: c('2px'), w: 40, h: 40 }, 'R1'],
    ['17px 高的反白 2px', { ...base, corners: c('2px'), w: 30, h: 17 }, 'R1'],
    // R4(R1 的反面):4px 用在小色塊
    ['10×10 色塊 4px(門檻上)', { ...base, w: 10, h: 10 }, 'R4'],
    ['8×8 色塊 4px', { ...base, w: 8, h: 8 }, 'R4'],
    ['4×30 細線 4px(看短邊)', { ...base, w: 4, h: 30 }, 'R4'],
    ['30×4 細線 4px(看短邊,換方向)', { ...base, w: 30, h: 4 }, 'R4'],
    ['只圓上兩角的 8×8 色塊 4px', { ...base, corners: ['4px', '4px', '0px', '0px'], w: 8, h: 8 }, 'R4'],
    ['11×11 方塊 4px(超過門檻)', { ...base, w: 11, h: 11 }, null],
    ['16×16 核取方塊 4px', { ...base, w: 16, h: 16 }, null],
    ['8×8 圓點 9999px(「不限」)', { ...base, corners: c('9999px'), w: 8, h: 8 }, null],
    ['1×1 只給讀屏的隱藏元素 4px', { ...base, w: 1, h: 1 }, null],
    ['分割按鈕的箭頭那一半 10×28、只圓右兩角 4px(可以操作的控件)', { ...base, tag: 'button', corners: ['0px', '4px', '4px', '0px'], w: 10, h: 28 }, null],
    ['role=button 的 10×28 4px(照角色認)', { ...base, tag: 'div', role: 'button', w: 10, h: 28 }, null],
    ['同樣 10×28 但不能操作的 div 4px', { ...base, tag: 'div', role: null, w: 10, h: 28 }, 'R4'],
    ['膠囊 9999px', { ...base, corners: c('9999px') }, null],
    ['浮起來的圓形按鈕 9999px(帶浮層陰影,「不限」)', { ...base, corners: c('9999px'), w: 40, h: 40, surface: true }, null],
    ['6px(不在刻度)', { ...base, corners: c('6px') }, 'R0'],
    ['50%(不在刻度)', { ...base, corners: c('50%'), w: 16, h: 16 }, 'R0'],
    ['橢圓雙值', { ...base, corners: c('4px 6px') }, 'R0'],
    ['rounded-[inherit] 不判', { ...base, corners: c('8px'), inherit: true }, null],
    ['外殼不圓(貼邊抽屜)不判', { ...base, corners: c('0px'), w: 400, h: 900, surface: true }, null],
    ['沒有圓角的一般元素', { ...base, corners: c('0px') }, null],
  ]
  const bad = []
  for (const [what, el, want] of T) {
    const got = judgeRadius(el, scale)?.rule ?? null
    if (got !== want) bad.push(`判定表「${what}」應為 ${want ?? '綠'},實得 ${got ?? '綠'}`)
  }
  return { bad, n: T.length }
}

export async function realBuildControls(server, contract, entries) {
  const bad = []
  const cases = [
    { what: 'Button 展示頁把按鈕改 8px', id: 'design-system-components-button-展示--default', css: 'button { border-radius: 8px !important; }', rule: 'R3', tag: 'button' },
    { what: 'Popover 開著的那一則把外殼改 4px', id: 'design-system-components-popover-展示--open-snapshot', css: '[data-radix-popper-content-wrapper] > * { border-radius: 4px !important; }', rule: 'R2' },
    { what: '塞一個 40×40 的 2px 方塊', id: 'design-system-components-button-展示--default', inject: true, rule: 'R1', tag: 'div' },
    // R4 兩面(2026-12-22):設計規格頁的圖例小色塊原本是 2px → 改 4px 紅、指名那個 span;沒改的同一則不紅(注入前那一關)
    { what: 'Tag 設計規格檢閱器的圖例小色塊改 4px', id: 'design-system-components-tag-設計規格--inspector', css: 'span[class~="w-2.5"][class~="h-2.5"] { border-radius: 4px !important; }', rule: 'R4', tag: 'span' },
    // 記號 lifted-item 兩面(BL-380 L-03):帶記號 = 不是外殼 → 8px 紅 R3;拿掉記號 = 外殼 → 4px 紅 R2;帶記號 4px → 不紅
    { what: '塞一個帶浮層陰影、記號 lifted-item、8px 的拖影', id: 'design-system-components-button-展示--default', inject: { cls: 'lifted-item', radius: '8px' }, rule: 'R3', tag: 'div' },
    { what: '同一個元素拿掉記號、改 4px(沒記號照外殼判)', id: 'design-system-components-button-展示--default', inject: { cls: '', radius: '4px' }, rule: 'R2', tag: 'div' },
    { what: '帶記號 lifted-item、4px(照「其餘」判 → 綠)', id: 'design-system-components-button-展示--default', inject: { cls: 'lifted-item', radius: '4px' }, rule: null, tag: 'div' },
    // 外殼的陰影畫在 ::before 上(elevation-200-apart,2026-12-23):認得出是外殼 → 8px 不紅(注入前那一關)、4px 紅 R2;
    // ::before 沒有陰影、跟本體不同框、或透明 → 不是外殼 → 8px 紅 R3。陰影在本體上的寫法由上面 Popover 那一格量
    ...[
      ['把外殼改 4px', '.elevation-200-apart { border-radius: 4px !important; }', 'R2'],
      ['::before 拿掉陰影', '.elevation-200-apart::before { box-shadow: none !important; }', 'R3'],
      ['::before 往內縮 4px(不同框)', '.elevation-200-apart::before { inset: 4px !important; }', 'R3'],
      ['::before 平常透明(滑過才淡入)', '.elevation-200-apart::before { opacity: 0 !important; }', 'R3'],
    ].map(([what, css, rule]) => ({ what: `AI 決策卡(陰影自己一層)${what}`, id: 'design-system-components-agentpanel-展示--decision-card-single', css, rule })),
    // 表單裡單選鈕的隱形同步欄位(原生 input):看不見 → 不判(注入前 0 個);變成看得見 → R0。
    // 原生單選鈕的圓角每版瀏覽器不同(Chromium 147 一律算成 0、159 是 50%),所以先拿掉原生外觀、明寫 50% 再量兩面,不靠瀏覽器給的值
    { what: '表單裡單選鈕的隱形同步欄位變成看得見', id: 'design-system-components-radiogroup-展示--state-contract', pre: 'form input[type="radio"][aria-hidden="true"] { appearance: none !important; border-radius: 50% !important; }', css: 'form input[type="radio"][aria-hidden="true"] { opacity: 1 !important; }', rule: 'R0', tag: 'input' },
    // ③ 對照表其他三列(BL-710):注入前先證明量具量到那一列(measured 計數 > 0)而且不紅,注入後指名紅
    { what: 'AppShell 頁首改 56px(h-14)', id: 'design-system-components-appshell-展示--primary-sidebar', css: '[data-slot="chrome-header"] { height: 56px !important; }', rule: 'chrome-header-height', measured: 'chrome-header-height' },
    { what: '側欄列改 40px(h-10)', id: 'design-system-components-appshell-展示--primary-sidebar', css: '[data-sidebar="menu-button"] { height: 40px !important; }', rule: 'sidebar-row-height', measured: 'sidebar-row-height' },
    // 工具列原本 justify-between(操作群推到最右):產品的寫法是操作群緊接在搜尋框後、gap-1 —— 同時改這兩個才是那種違規
    { what: 'DataTable 工具列操作群緊接搜尋框、欄距 4px(gap-1)', id: 'design-system-components-datatable-展示--with-bulk-actions', css: ':has(> [data-toolbar-search]) { gap: 4px !important; justify-content: flex-start !important; }', rule: 'compressible-action-gap', measured: 'compressible-action-gap' },
    // 標題那一半(BL-710 第二輪):AppShell 右側面板標題列拿掉標題的行尾外距 → 標題到 × 回到 gap-2 的 8 → 紅(注入前 16、量到而且不紅)
    { what: 'AppShell 右側面板標題拿掉行尾外距(標題到 × 8px)', id: 'design-system-components-appshell-展示--primary-sidebar', css: 'aside [data-slot="chrome-header"] h2 { margin-inline-end: 0 !important; }', rule: 'compressible-action-gap', measured: 'compressible-action-gap' },
  ]
  // 每一格自己開一個瀏覽器(single-process 下關分頁會收掉整個瀏覽器;見 scan)
  for (const c of cases) {
    const browser = await launchBrowser()
    try {
      const page = await browser.newPage({ viewport: VIEWPORT })
      {
        const url = `${server.origin}/iframe.html?id=${encodeURIComponent(c.id)}&viewMode=story&globals=${encodeURIComponent(GLOBALS)}`
        await openStory(page, url, { label: c.id, settleFrames: RADIUS_USAGE_SETTLE_FRAMES, notFound: server.notFound })
        // rule: null = 綠的那一面:注入後這個元素不得有任何違規
        const pick = (vs) => vs.filter((v) => (c.rule ? v.violation.rule === c.rule : true))
        if (c.pre) await page.addStyleTag({ content: c.pre }) // 注入前那一面也要在的前提(量「不判」時元素真的有圓角)
        const beforeRun = evaluate({ [c.id]: await page.evaluate(PROBE, contract) }, contract, entries.map((e) => ({ ...e, used: new Set() })))
        const before = pick(beforeRun.violations)
        if (before.length) { bad.push(`[${c.what}] 注入前就有 ${c.rule ?? '違規'}(${before.length} 個)—— 對照組不乾淨`); continue }
        if (c.measured && !(beforeRun.counts[c.measured] > 0)) { bad.push(`[${c.what}] 注入前量具沒量到任何「${c.measured}」的元素 —— 沒量到不是綠`); continue }
        if (c.css) await page.addStyleTag({ content: c.css })
        if (c.inject === true) await page.evaluate(() => { const d = document.createElement('div'); d.style.cssText = 'width:40px;height:40px;border-radius:2px;background:#888'; document.querySelector('#storybook-root').appendChild(d) })
        else if (c.inject) {
          await page.evaluate(({ cls, radius }) => {
            const d = document.createElement('div')
            if (cls) d.className = cls
            d.style.cssText = `width:240px;height:32px;border-radius:${radius};background:#fff;box-shadow:var(--elevation-200)`
            document.querySelector('#storybook-root').appendChild(d)
          }, c.inject)
        }
        const injected = (v) => c.inject === true || c.inject === undefined || (v.w === 240 && v.h === 32) // 有圖案的注入只看注入的那一個(240×32)
        const after = pick(evaluate({ [c.id]: await page.evaluate(PROBE, contract) }, contract, entries.map((e) => ({ ...e, used: new Set() }))).violations).filter((v) => (!c.tag || v.tag === c.tag) && injected(v))
        if (c.rule === null) {
          // 綠的那一面還要證明量具真的量到這個元素(沒量到 ≠ 沒違規)
          const seen = (await page.evaluate(PROBE, contract)).radius.some((r) => r.tag === 'div' && r.w === 240 && r.h === 32 && r.corners[0] === c.inject.radius)
          if (!seen) bad.push(`[${c.what}] 量具沒量到注入的元素 —— 綠的那一面不成立`)
          else if (after.length) bad.push(`[${c.what}] 應該不紅,實得 ${after.length} 個(例:${after[0].violation.rule} ${describe(after[0])})`)
          else console.log(`  ✓ ${c.what} → 量到、不紅`)
        } else if (!after.length) bad.push(`[${c.what}] 應該 ${c.rule} 紅,實得 0 個`)
        else console.log(`  ✓ ${c.what} → ${c.rule} 紅 ${after.length} 個(注入前 0 個;例:${describe(after[0])})`)
      }
    } finally { try { await browser.close() } catch {} }
  }
  return bad
}

// ④ 可壓縮的項目 ↔ 後面第一個操作:真瀏覽器的形狀判定表(BL-710 修正輪)。量具看的是 DOM,同一個距離換幾種寫法,判定必須只跟距離走:
//   紅格(都是 4px / 0px,< loose):單鈕直接並排(user 2026-09-16 原話那一型)、單鈕包一層、兩顆鈕直接並排、兩顆鈕包成一組、選單觸發鈕、連結、
//         篩選條件列最後一欄到刪除鈕、頁首標題到按鈕(gap-2、沒補外距);每一格要指名這一列,量到的距離 = 造的距離
//   綠格:同樣寫法間距 16、共用一個畫出來的外框(對話輸入列)、拼成一條的相連組、頁首標題補了外距、不在 B 家族頁首的標題(不量)
// 欄位外框照 DS 的 Input:[data-field-mode] 帶框線與 4px 圓角,input 本身無框。
export const SHAPE_CSS = ':root{--spacing:4px;--field-height-xs:24px;--field-height-sm:28px;--layout-space-loose:16px;--elevation-200:0 1px 2px rgba(0,0,0,.2);--elevation-200-hover:0 2px 4px rgba(0,0,0,.2);--elevation-100:0 1px 1px rgba(0,0,0,.12);--chrome-header-height:48px}'
  + 'body{font:14px sans-serif;margin:0}.row{display:flex;align-items:center;width:900px;margin:8px 0}'
  + '[data-field-mode]{display:flex;border:1px solid #888;border-radius:4px;height:32px}[data-field-mode] input{border:0;outline:0;width:200px}button{height:32px}header button{height:var(--field-height-sm)}'
const FIELD = '<div data-field-mode="edit"><input type="search" placeholder="搜尋任務"></div>'
const OPENER = (attrs) => FIELD.replace('placeholder="搜尋任務"', `placeholder="搜尋文件" aria-haspopup="dialog" ${attrs}`)
const SERIES_ICON = '<svg width="16" height="16" viewBox="0 0 16 16"><path d="M3 4h10M6 4V2h4v2M5 4l1 10h4l1-10" stroke="currentColor" fill="none"/></svg>'
const SERIES_ROW = `<div class="row" style="gap:8px;margin:0"><div data-field-mode="edit"><input placeholder="狀態"></div><button aria-label="移除這個條件">${SERIES_ICON}</button></div>`
const ZOOM_GROUP = (w) => `<div style="display:flex;align-items:center;gap:8px;flex-shrink:0;${w}"><div style="display:flex;align-items:center;gap:8px"><button aria-label="縮小">−</button><div data-field-mode="edit" style="width:72px"><input type="text" value="100%" style="width:60px"></div><button aria-label="放大">+</button></div><button>下載</button></div>`
export const SHAPE_TABLE = [
  ['A 搜尋框 + 單一顆「新增任務」直接並排,gap 4', `<div class="row" style="gap:4px">${FIELD}<button>新增任務</button></div>`, 4],
  ['B 同 A,按鈕外包一層 div', `<div class="row" style="gap:4px">${FIELD}<div><button>新增任務</button></div></div>`, 4],
  ['C 搜尋框 + 兩顆鈕直接並排(沒有群組外層),gap 4', `<div class="row" style="gap:4px">${FIELD}<button>匯出</button><button>新增任務</button></div>`, 4],
  ['D 搜尋框 + 群組外層包兩顆鈕,gap 4', `<div class="row" style="gap:4px">${FIELD}<div style="display:flex;gap:8px"><button>匯出</button><button>新增任務</button></div></div>`, 4],
  ['E 搜尋框 + 單一顆選單觸發鈕,gap 4', `<div class="row" style="gap:4px">${FIELD}<button aria-haspopup="menu">更多操作</button></div>`, 4],
  ['F 搜尋框 + 單一個連結,gap 0', `<div class="row" style="gap:0">${FIELD}<a href="#new" style="display:inline-block;height:32px">新增任務</a></div>`, 0],
  ['G 搜尋框 + 下拉 + 群組:下拉到群組 4(量最後一個可壓縮的項目)', `<div class="row" style="gap:16px">${FIELD}<div style="display:flex;gap:4px"><div data-field-mode="edit"><input role="combobox"></div><div style="display:flex;gap:8px"><button>匯出</button></div></div></div>`, 4],
  ['H 頁首標題 + 按鈕,gap-2、標題沒補外距', `<header data-slot="chrome-header" class="row" style="gap:8px;height:48px"><h1 style="flex:1">WM-142 結帳流程改版</h1><button>編輯</button></header>`, 8],
  ['I 同 A,gap 16', `<div class="row" style="gap:16px">${FIELD}<button>新增任務</button></div>`, null],
  ['J 同 D,gap 16', `<div class="row" style="gap:16px">${FIELD}<div style="display:flex;gap:8px"><button>匯出</button><button>新增任務</button></div></div>`, null],
  ['K 對話輸入列:外框畫在外層、欄位無框,送出鈕 gap 4', `<div class="row" style="gap:4px;border:1px solid #888;border-radius:8px;padding:4px"><div data-field-mode="edit" style="flex:1;border:0"><input type="text" placeholder="輸入訊息"></div><button>送出</button></div>`, null],
  ['L 相連組:欄位與按鈕相接、兩邊有框、相接側方角', `<div class="row" style="gap:0"><div data-field-mode="edit" style="border-radius:4px 0 0 4px"><input placeholder="搜尋"></div><button style="border:1px solid #888;border-radius:0 4px 4px 0">送出</button></div>`, null],
  ['K2 邀請列:表單裡 email 欄位 + 送出鈕(type=submit),gap 8', `<form class="row" style="gap:8px">${FIELD.replace('type="search" placeholder="搜尋任務"', 'type="email" placeholder="name@company.com"')}<button type="submit">邀請</button></form>`, null],
  ['K3 同一個表單裡、不是送出鈕的「新增任務」(type=button),gap 4 → 紅', `<form class="row" style="gap:4px">${FIELD}<button type="button">新增任務</button></form>`, 4],
  ['M 頁首標題補行尾外距:gap-2 + 8 = 16', `<header data-slot="chrome-header" class="row" style="gap:8px;height:48px"><h1 style="flex:1;margin-inline-end:8px">WM-142 結帳流程改版</h1><button>編輯</button></header>`, null],
  ['N 不在 B 家族頁首的標題(卡片標題 + 按鈕,gap 8)不量', `<div class="row" style="gap:8px"><h2 style="flex:1">本週進度</h2><button>更多</button></div>`, null, 0],
  // BL-710 第二輪:四型不在「搜尋框 / 標題」那一列的範圍,用量得到的性質排除(不登記 pending);每一型一格綠、一格同樣距離但性質不成立的紅
  // 一串(layoutSpace.spec.md 總原則 ③ 第 3 條):每筆以只有圖示的移除鈕結尾、「加一筆」那排算一筆 → 綠;旁邊是一段說明(不成一串)/ 移除鈕是字 → 紅
  ['U 篩選條件一串:兩筆各帶只有圖示的移除鈕 +「新增條件」那排,欄位到移除鈕 gap 8', `<div style="display:flex;flex-direction:column;gap:8px">${SERIES_ROW}${SERIES_ROW}<div><button>新增條件</button></div></div>`, null, 2],
  ['U4 巢狀篩選:一筆 + 灰底群組那一筆(群組裡一筆 +「新增條件」那排),兩處欄位到移除鈕都是 gap 8', `<div style="display:flex;flex-direction:column;gap:8px">${SERIES_ROW}<div style="display:flex;align-items:flex-start;gap:8px"><div style="padding-top:8px"><div data-field-mode="edit" style="width:80px"><input role="combobox" value="而且" style="width:60px"></div></div><div style="flex:1;background:#eee;border-radius:4px;padding:8px;display:flex;flex-direction:column;gap:8px">${SERIES_ROW}<div><button>新增條件</button></div></div></div><div><button>新增條件</button></div></div>`, null, 2],
  ['U2 同一筆、旁邊是一段說明文字(不成一串),gap 8 → 紅', `<div style="display:flex;flex-direction:column;gap:8px">${SERIES_ROW}<p>條件之間用「而且」連接</p></div>`, 8],
  ['U3 一串,但移除鈕是字「移除」(不是圖示鈕),gap 8 → 紅', `<div style="display:flex;flex-direction:column;gap:8px">${SERIES_ROW.replace(SERIES_ICON, '移除')}<div><button>新增條件</button></div></div>`, 8],
  // 不縮、寬度由內容決定的操作群(action-bar.spec.md「操作群」列:外層 shrink-0)裡的縮放組 → 綠;同一組外層給了固定寬 → 紅
  ['V 縮放組在不縮、照內容寬的操作群裡:縮放欄位到「放大」gap 8', `<div class="row" style="gap:16px"><span style="flex:1">報價單-2026Q4.pdf</span>${ZOOM_GROUP('')}</div>`, null, 1],
  ['V2 同一組,操作群外層給了固定寬 240(會被擠),gap 8 → 紅', `<div class="row" style="gap:16px"><span style="flex:1">報價單-2026Q4.pdf</span>${ZOOM_GROUP('width:240px')}</div>`, 8],
  // 只開搜尋對話框的搜尋框 = 按鈕(action-bar.spec.md 同一列「例外」):認寫的人明講的 data-opens-dialog + 空值,跟按鈕至少 8;
  // 沒有標記(含只寫唯讀)、或有標記但框裡有字 → 照欄位量 loose
  ['X 只開搜尋對話框的搜尋框(data-opens-dialog、空值)+「問 AI」,gap 8', `<div class="row" style="gap:8px">${OPENER('data-opens-dialog=""')}<button>問 AI</button></div>`, null],
  ['X2 同 X,gap 4 → 紅', `<div class="row" style="gap:4px">${OPENER('data-opens-dialog=""')}<button>問 AI</button></div>`, 4],
  ['X3 同 X,但框裡有字,gap 8 → 紅', `<div class="row" style="gap:8px">${OPENER('data-opens-dialog="" value="發票"')}<button>問 AI</button></div>`, 8],
  ['X4 同 X,但沒寫 data-opens-dialog,gap 8 → 紅', `<div class="row" style="gap:8px">${OPENER('')}<button>問 AI</button></div>`, 8],
  ['X5 同 X4,多寫了唯讀,gap 8 → 紅', `<div class="row" style="gap:8px">${OPENER('readonly')}<button>問 AI</button></div>`, 8],
  // 單欄位 + 送出它的鈕:消費端沒包表單、間距 tight 12 → 紅(form-validation.spec.md「需要填的欄位只有一個」寫法 = 表單 + type=submit,見 K2 綠)
  ['W 邀請列沒包表單:email 欄位 +「邀請」(有字),gap 12 → 紅', `<div class="row" style="gap:12px">${FIELD.replace('type="search" placeholder="搜尋任務"', 'type="email" placeholder="name@company.com"')}<button>邀請</button></div>`, 12],
]
// 以 Chromium 的 CSS 子像素同時驗三條規則，涵蓋量值與 token 兩端。只餵判定函式看不出量具先捨入。
const PRECISION_TABLE = [
  // 頁首高、側欄列高、操作間距、基準的額外偏移、三者是否都違規
  [48.5, 31.5, 15.5, 0, false],
  [47.5, 32.5, 15.5, 0, false],
  [48.53125, 31.46875, 15.46875, 0, true],
  [47.5, 31.5, 15.5, 0.03125, true],
]
export async function shapeTable(contract) {
  const bad = []
  const small = contract.radiusScale.find(r => r.rule.maxShortSide !== undefined)
  const limit = small.rule.maxShortSide
  const normal = contract.radiusScale.find(r => r.rule.default)
  // 同一組尺寸各配兩種圓角:2px 超過門檻才紅(R1)、4px 沒超過門檻才紅(R4)—— 兩條剛好相反,交界不留空也不重疊
  const markers = [-0.03125, 0, 0.03125].flatMap(d => [[limit + d, limit * 2], [limit * 2, limit + d]])
    .flatMap(([w, h]) => [[w, h, small.px], [w, h, normal.px]])
  const browser = await launchBrowser()
  try {
    const page = await browser.newPage({ viewport: VIEWPORT })
    // 同一頁驗 R1 與 R4 的寬、高兩個方向。門檻內、剛好與超出都要看見元素。
    await page.setContent(`<!doctype html><style>${SHAPE_CSS}</style>${markers.map(([w, h, corner]) =>
      `<div style="width:${w}px;height:${h}px;border-radius:${corner}px"></div>`).join('')}`)
    const probe = await page.evaluate(PROBE, contract)
    const result = judgeUiGeometry(probe, contract)
    if (result.instrument.length || probe.radius.length !== markers.length)
      bad.push(`[④ R1 / R4] 儀器失效或指示數量錯誤：${result.instrument.join('、')}，量到 ${probe.radius.length} 筆`)
    for (const [i, [w, h, corner]] of markers.entries()) {
      const el = probe.radius[i]
      const hits = result.violations.filter(v => v.element === el)
      const over = Math.min(w, h) > limit
      const expected = corner === small.px ? (over ? 'radius-r1' : undefined) : (over ? undefined : 'radius-r4')
      if (el?.w !== w || el?.h !== h || hits.length > 1 || hits[0]?.id !== expected)
        bad.push(`[④ R1 / R4] ${w}×${h} 圓角 ${corner}px 應${expected ? '擋下' : '放行'}，量到 ${el?.w}×${el?.h}，違規 ${hits.map(v => v.id).join('、')}`)
    }
    for (const [header, row, gap, shift, red] of PRECISION_TABLE) {
      await page.setContent(`<!doctype html><style>${SHAPE_CSS}
        :root { --chrome-header-height:${48 + shift}px; --field-height-sm:28px; --field-height-md:${32 + shift}px;
          --field-height-lg:36px; --layout-space-loose:${16 + shift}px }
        </style><header data-slot="chrome-header" style="height:${header}px">
          <button style="height:${red ? 32 : 28}px">新增任務</button>
          <button role="tab">清單</button><button><span data-avatar-size="24">帳號</span></button>
          <button style="all:unset;display:flex;height:24px">專案討論</button><button style="all:unset;display:grid;height:16px;width:16px">改名</button>
        </header>
        <button data-sidebar="menu-button" data-sidebar-size="md" style="height:${row}px">收件匣</button>
        <div class="row" style="gap:${gap}px">${FIELD}<button>新增</button></div>`)
      const r = await page.evaluate(PROBE, contract)
      const j = judgeUiGeometry(r, contract)
      if (j.instrument.length) bad.push(`[④ 子像素] 儀器失效：${j.instrument.join('、')}`)
      for (const [id, value, token] of [
        ['chrome-header-height', header, 48 + shift],
        ['chrome-header-control-height', red ? 32 : 28, 28],
        ['sidebar-row-height', row, 32 + shift],
        ['compressible-action-gap', gap, 16 + shift],
      ]) {
        const hits = j.violations.filter(v => v.id === id)
        if (j.counts[id] !== 1 || hits.length !== Number(red)
          || (red && (hits[0].got !== `${value}px` || !hits[0].expected.includes(`${token}px`)))) {
          bad.push(`[④ ${id}] 量值 ${value}px、基準 ${token}px 應${red ? '擋下' : '放行'}，量到 ${j.counts[id]} 筆，違規 ${JSON.stringify(hits)}`)
        }
      }
    }
    // 可點的標題、行內動作鈕不量(上面那兩顆,計數仍是 1);同一顆被撐高,或變成有內距的鈕,就要量到並紅
    for (const [what, style] of [['沒有盒子但撐高到 32px', 'height:32px'], ['24px 但有內距', 'height:24px;box-sizing:border-box;padding:0 8px']]) {
      await page.setContent(`<!doctype html><style>:root{--chrome-header-height:48px;--field-height-xs:24px;--field-height-sm:28px;--field-height-md:32px;--field-height-lg:36px;--layout-space-loose:16px}</style>
        <header data-slot="chrome-header" style="height:48px"><button style="all:unset;display:flex;${style}">專案討論</button></header>`)
      const j = judgeUiGeometry(await page.evaluate(PROBE, contract), contract)
      const hits = j.violations.filter((v) => v.id === 'chrome-header-control-height')
      if (j.counts['chrome-header-control-height'] !== 1 || hits.length !== 1) bad.push(`[④ 頁首控件 ${what}] 應量到 1 個並擋下,量到 ${j.counts['chrome-header-control-height']} 個、違規 ${hits.length}`)
    }
    for (const [what, html, redGap, wantCount] of SHAPE_TABLE) {
      await page.setContent(`<!doctype html><html><head><style>${SHAPE_CSS}</style></head><body>${html}</body></html>`)
      const r = await page.evaluate(PROBE, contract)
      const j = judgeUiGeometry(r, contract)
      const rows = r.measured['compressible-action-gap'] ?? []
      const red = j.violations.filter((v) => v.rule === 'compressible-action-gap')
      if (j.instrument.length) { bad.push(`[④ ${what}] 儀器失效:${j.instrument.join(';')}`); continue }
      if (redGap === null) {
        const count = wantCount ?? 1
        if (rows.length !== count) bad.push(`[④ ${what}] 應量到 ${count} 處,實得 ${rows.length} 處`)
        else if (red.length) bad.push(`[④ ${what}] 應該綠,實得紅 ${red.length} 個(量到 ${red[0].got})`)
      } else if (red.length !== 1 || Math.abs(rows.find((m) => m.gap < m.minPx)?.gap - redGap) > 0.5) {
        bad.push(`[④ ${what}] 應該紅 1 個、量到 ${redGap}px,實得紅 ${red.length} 個(量到 ${rows.map((m) => m.gap).join(' / ') || '0 處'})`)
      }
    }
    // 手刻頁首(BL-710 修正輪):不在 AppShell 頁首欄、沒用 ChromeHeader 的 <header>,橫排帶底線就量頁首高
    for (const [what, html, redHeight, wantCount] of HEADER_TABLE) {
      await page.setContent(`<!doctype html><html><head><style>${SHAPE_CSS}</style></head><body>${html}</body></html>`)
      const r = await page.evaluate(PROBE, contract)
      const j = judgeUiGeometry(r, contract)
      const rows = r.measured['chrome-header-height'] ?? []
      const red = j.violations.filter((v) => v.rule === 'chrome-header-height')
      if (j.instrument.length) { bad.push(`[④ ${what}] 儀器失效:${j.instrument.join(';')}`); continue }
      if (redHeight === null) {
        if (rows.length !== wantCount) bad.push(`[④ ${what}] 應量到 ${wantCount} 處,實得 ${rows.length} 處`)
        else if (red.length) bad.push(`[④ ${what}] 應該綠,實得紅 ${red.length} 個`)
      } else if (red.length !== 1 || Math.abs(rows[0]?.height - redHeight) > 0.5) {
        bad.push(`[④ ${what}] 應該紅 1 個、量到 ${redHeight}px,實得紅 ${red.length} 個(量到 ${rows.map((m) => m.height).join(' / ') || '0 處'})`)
      }
    }
  } finally { try { await browser.close() } catch {} }
  return { bad, n: SHAPE_TABLE.length + HEADER_TABLE.length + PRECISION_TABLE.length + markers.length }
}

const BAR = 'display:flex;align-items:center;gap:8px;padding:0 16px;border-bottom:1px solid #ddd;box-sizing:border-box'
export const HEADER_TABLE = [
  ['P 手刻頁首:<header> 橫排帶底線、高 40(不是頁首高 48)→ 紅', `<header style="${BAR};height:40px"><h1>專案設定</h1><button>儲存</button></header>`, 40],
  ['Q 同上、高 48 → 綠', `<header style="${BAR};height:48px"><h1>專案設定</h1><button>儲存</button></header>`, null, 1],
  ['R 文章裡直排、沒底線的 <header> → 不量', '<article><header><h2>12 月版本說明</h2><p>2026-12-19</p></header></article>', null, 0],
  ['S 橫排但沒底線的 <header>(卡片標題列)→ 不量', '<header style="display:flex;align-items:center;height:32px"><h3>本週到期</h3><button>全部</button></header>', null, 0],
  ['T AppShell 頁首欄裡的手刻頁首只算一次(頁首欄那一條量)', `<div data-app-shell-header=""><header style="${BAR};height:40px"><h1>收件匣</h1></header></div>`, 40],
  // BL-710 第二輪:頁面裡有框區塊的標頭不是頁首(header-canonical.spec.md「何時不用」;radius.spec.md「不浮起來的容器(頁面上的卡片…)」)→ 不量;
  //   同樣的 <header> 換成有框但沒圓角的貼邊面板、或不是區塊的第一個子項 → 照頁首量 → 紅
  ['X1 卡片(四邊框 + 4px 圓角)第一個子項 <header> 高 40 → 不量', `<section style="border:1px solid #ccc;border-radius:4px;width:400px"><header style="${BAR};height:40px"><h3>通知設定</h3><button>全部</button></header><p>內容</p></section>`, null, 0],
  ['X2 卡片(頁面內容層陰影 --elevation-100 + 4px 圓角)第一個子項 <header> 高 40 → 不量', `<section style="box-shadow:var(--elevation-100);border-radius:4px;width:400px"><header style="${BAR};height:40px"><h3>本週到期</h3></header><p>內容</p></section>`, null, 0],
  ['X3 四邊有框、沒有圓角的貼邊面板裡的 <header> 高 40 → 紅', `<section style="border:1px solid #ccc;width:400px"><header style="${BAR};height:40px"><h3>篩選</h3></header><p>內容</p></section>`, 40],
  ['X4 卡片裡、但不是第一個子項的 <header> 高 40 → 紅', `<section style="border:1px solid #ccc;border-radius:4px;width:400px"><p>說明</p><header style="${BAR};height:40px"><h3>通知設定</h3></header></section>`, 40],
]

// ── 主程式 ───────────────────────────────────────────────────────────────────────────────────
async function main() {
  let contract, scale, entries
  try {
    contract = readContract()
    scale = contract.radiusScale
    entries = readExceptions(undefined, contract.rules.filter((r) => r.kind !== 'radius').map((r) => r.id))
  } catch (e) { fail(e.message) }
  requireFreshStorybookBuild(BUILD, ['packages/design-system/src'])
  if (!existsSync(join(BUILD, 'index.json'))) fail(`找不到 ${BUILD}/index.json`)
  const server = await startA11yStaticServer({ rootDirectory: BUILD, defaultFile: 'iframe.html' })
  try {
    if (SELFTEST) {
      const { bad, n } = decisionTable(scale)
      if (!bad.length) console.log(`  ✓ 判定表 ${n} 格全部符合`)
      const shapes = await shapeTable(contract)
      if (!shapes.bad.length) console.log(`  ✓ ④ 可壓縮的項目 ↔ 後面第一個操作:真瀏覽器形狀判定表 ${shapes.n} 格全部符合(按鈕包不包一層、單鈕 / 兩顆 / 群組判定相同;手刻頁首量頁首高)`)
      bad.push(...shapes.bad)
      bad.push(...(await realBuildControls(server, contract, entries)))
      if (bad.length) { console.log('✗ radius-usage selftest'); for (const b of bad) console.log(`   - ${b}`); process.exitCode = 1; return }
      console.log('✓ radius-usage selftest:判定表全符合;真建置四種破法(按鈕 8px / 浮層 4px / 大方塊 2px / 小色塊 4px)各自指名紅,注入前同一則不紅;記號 lifted-item 兩面(帶記號 8px → R3、拿掉記號 4px → R2、帶記號 4px → 量到且不紅);UI 幾何其他三列的破法(頁首 56px / 側欄列 40px / 欄位到操作 4px / 面板標題到 × 8px)注入前量到且不紅、注入後指名紅')
      return
    }
    const index = readServedStorybookIndex(server)
    let ids = Object.values(index.entries || index.stories).filter((e) => e.type !== 'docs').map((e) => e.id)
    if (LIMIT) ids = ids.slice(0, LIMIT)
    const t0 = Date.now()
    const { results, failures } = await scan(server, ids, contract)
    if (DUMP) writeFileSync(resolve(DUMP), JSON.stringify(results))
    if (failures.length) { console.log(`✗ ${INSTRUMENT_FAIL_MARKER} ${failures.length} 則沒量到(不是產品裁決,也不算通過):`); for (const f of failures.slice(0, 20)) console.log(`   - ${f}`); process.exitCode = 2; return }
    if (!Object.keys(results).length) fail('一則都沒量到')
    const { violations, elements, counts } = evaluate(results, contract, entries)
    console.log(`量了 ${Object.keys(results).length} 則 story、${elements} 個有圓角或是浮層外殼的元素(${Math.round((Date.now() - t0) / 1000)} 秒);規則讀自 ${SPEC}「四檔」`)
    console.log(`UI 幾何對照表其他列量到:${contract.rules.filter((r) => r.kind !== 'radius').map((r) => `${r.id} ${counts[r.id] ?? 0} 個`).join('、')}`)
    let red = 0
    if (violations.length) {
      console.log(`✗ 未登記的違規 ${violations.length} 個:`)
      red += printViolations(violations)
    }
    const pending = entries.filter((e) => e.kind === 'pending')
    if (pending.length) console.log(`(登記中、還沒修的現況違規 ${pending.length} 組、${pending.reduce((n, e) => n + e.stories.length, 0)} 則 story;清單 ${EXCEPTIONS} pending,誰修、要不要先給 user 看見該檔 $comment)`)
    if (!LIMIT) {
      for (const e of entries) {
        const stale = e.stories.filter((s) => !e.used.has(s))
        if (!stale.length) continue
        console.log(`✗ 過期登記 ${EXCEPTIONS} ${e.kind}[${e.index}](${e.rule} <${e.tag ?? '*'}> ${e.classIncludes.join(' ').slice(0, 80)})這幾則沒有對到任何元素:${stale.join('、')} —— 修好了就從 stories 拿掉`)
        red++
      }
    }
    if (red) { process.exitCode = 1; return }
    console.log('✓ UI 幾何對照表(圓角照用途、頁首高、側欄列高、可壓縮的項目到操作的間距):沒有未登記的違規、沒有過期登記')
  } catch (e) {
    if (e instanceof InstrumentError) fail(e.message)
    throw e
  } finally { await server.stop() }
}

if (isDirectRun(import.meta.url)) await main()
