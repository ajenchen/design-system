#!/usr/bin/env node
/**
 * @implements packages/design-system/src/tokens/radius/radius.spec.md#radius-scale 「極小指示:圖表圖例色塊(8×8)這類短邊 ≤ 10px 的色塊 / 標記 | 短邊 ≤ 10px」 sha:a5cc6cdc4e07
 * @implements packages/design-system/src/tokens/radius/radius.spec.md#radius-scale 「浮層外殼:Dialog、Popover、DropdownMenu、HoverCard、Command、Toast | 浮層外殼(Tooltip 除外)」 sha:a5cc6cdc4e07
 * @implements packages/design-system/src/tokens/radius/radius.spec.md#四檔 「帶 `--elevation-200`(或 `-200-hover`)陰影、且沒有記號 class `lifted-item` 的元素」 sha:b3cac07f9eef
 * @implements packages/design-system/src/tokens/radius/radius.spec.md#使用規則 「貼齊視窗邊的外殼不圓角」 sha:191b121cd5ba
 * @implements-reviewed 2026-12-10: 表裡 rounded-md 那一列「用途」欄拿掉「列的 hover 底」(列不圓,程式本來就不圓;BL-383 M-19),「值 / 機器判定」兩欄一字未改,本檔只讀那兩欄,判定不用改
 * @implements-reviewed 2026-12-11: BL-380 —— 表裡「用途」欄 rounded-lg 拿掉 Sheet(貼邊不圓)、rounded-md 加「浮起來的單一元素」;「值 / 機器判定」兩欄一字未改。
 *   判定改了一處:PROBE 認外殼時跳過帶記號 lifted-item 的元素(規格「機器判定」欄的意思 → 浮層外殼 新寫的定義),selftest ② 加兩面對照;
 *   judgeRadius 對 0px 外殼不判的那一行(本來就有)現在有規格句可指(「貼齊視窗邊的外殼不圓角」)
 * @implements-reviewed 2026-12-19: BL-710 —— 量具與判定搬進隨 npm 出貨的 packages/design-system/tools/ui-geometry/index.mjs(產品端 audit:a11y 量同一份),
 *   本檔改量整張 UI 幾何對照表(tools/ui-geometry/contract.json,圓角是其中一列;另外三列:頁首高、側欄單行列高、工具列欄位 ↔ 操作群間距):
 *   DS 自己的每一則 story 都量,「對照表新加一列,DS 範例 0 誤擋」由這支在 CI 持續證明;圓角的判法、例外清單、--selftest 原有六格一字未改
 * @gate-contract
 *   保證: 建置好的 Storybook 裡,每一則 story 都照 UI 幾何對照表(packages/design-system/tools/ui-geometry/contract.json;產生器
 *         scripts/generators/ui-geometry-contract.mjs 從規格原句與 componentMeta 產生,本檔先驗它沒漂移)量;其中圓角那一列 ——
 *         每一個有圓角的元素,圓角都照 radius.spec.md「四檔」表的用途選 ——
 *         規則只讀那張表的「值 / 機器判定」兩欄(scripts/lib/token-allow-sets.mjs parseRadiusScale,經產生器抄進對照表),判定只住
 *         packages/design-system/tools/ui-geometry/index.mjs judgeRadius / judgeUiGeometry。量的是計算後的像素(getComputedStyle + getBoundingClientRect),
 *         不是 class 名字 —— 照 Tailwind 習慣寫 rounded-sm 想拿 4px、實際拿到 2px,這裡量得到。
 *         user 2026-11-15:「本來在該使用什麼圓角的時候不就要動腦想看到底怎樣用才符合ds規範嗎？」
 *   紅: R0 量到的值不在表上(6px、50%、橢圓雙值);R1 2px 那一檔用在短邊 > 10px 的元素;R2 浮層外殼(帶 --elevation-200 陰影、
 *       沒有記號 lifted-item)不是 8px(量到 0px = 貼邊外殼,不判)、含 role=tooltip 的外殼不是 4px;R3 8px 用在不是浮層外殼、
 *       也不是四角跟外殼重合的裁切層的元素(帶 lifted-item 的拖影 / 圖表提示 / 跳過連結寫 8px 就是這條)。
 *       其他列:頁首(data-slot="chrome-header" / AppShell 頁首欄裡手刻的頁首)總高 ≠ --chrome-header-height;側欄單行的列高不是任何一檔
 *       --field-height-<sm|md|lg>(與 --item-row-min-h 取大);橫排裡欄位(搜尋框 / 下拉)到緊接在後的操作群 < --layout-space-loose。
 *       例外只認 scripts/data/radius-usage-exceptions.json 逐筆登記(exceptions = 有理由的例外;pending = 量到、還沒修的現況違規,
 *       只准變少;哪些由 AI 直接修、哪些要先給 user 看,寫在該檔 $comment);登記了卻沒對到任何元素(過期)也紅(--limit 跑法不判過期)。→ 指名 story / 元素 / 規則,exit 1。
 *   綠: 全部 story 量完,沒有未登記的違規、沒有過期登記。
 *   儀器失效(exit 2,印 INSTRUMENT-FAIL): 讀不懂規格表 / 例外檔、對照表跟規格重新產生的不一樣、建置不存在或比原始碼舊、任一則 story 開不起來、
 *       量不到浮層陰影的參考值或任一個 token 的值、一則都沒量到 —— 不讀成通過。
 *   `--selftest`: ① judgeRadius 判定表(每條規則該紅 / 該綠各至少一格,含 Tooltip 例外、裁切層、rounded-[inherit]、外殼不圓);
 *       ② 真建置三種破法各自指名紅、注入前同一則不紅:Button 展示頁把按鈕改 8px → R3;Popover 開著的那一則把外殼改 4px → R2;
 *       塞一個 40×40 的 2px 方塊 → R1;記號 lifted-item 兩面(2026-12-11 BL-380 L-03):塞一個帶浮層陰影、記號 lifted-item、8px 的拖影 → R3,
 *       同樣的元素拿掉記號、改 4px → R2(沒記號照外殼判),帶記號、4px → 這一格不紅。
 *       ③ 對照表其他三列的真建置破法(BL-710):AppShell 頁首改 56px → chrome-header-height;側欄列改 40px → sidebar-row-height;
 *       DataTable 工具列欄距改 4px → toolbar-field-action-gap;每格注入前先證明量具量到那一列(計數 > 0)而且不紅。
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
import { contractDrift } from '../../generators/ui-geometry-contract.mjs'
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
// 判定讀的是計算後的 border-radius 值(動畫不改它);進場縮放只會讓 R1 量到較小的短邊 → 少報,不會誤紅。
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
      if (!['R0', 'R1', 'R2', 'R3', ...ruleIds].includes(e.rule)) throw new InstrumentError(`${where} rule 要寫 R0–R3 或對照表其他列的 id(${ruleIds.join(' / ')})`)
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
      // 例外清單的 rule:圓角寫 R0–R3,其他列寫對照表的 id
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
function decisionTable(scale) {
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

async function realBuildControls(server, contract, entries) {
  const bad = []
  const cases = [
    { what: 'Button 展示頁把按鈕改 8px', id: 'design-system-components-button-展示--default', css: 'button { border-radius: 8px !important; }', rule: 'R3', tag: 'button' },
    { what: 'Popover 開著的那一則把外殼改 4px', id: 'design-system-components-popover-展示--open-snapshot', css: '[data-radix-popper-content-wrapper] > * { border-radius: 4px !important; }', rule: 'R2' },
    { what: '塞一個 40×40 的 2px 方塊', id: 'design-system-components-button-展示--default', inject: true, rule: 'R1', tag: 'div' },
    // 記號 lifted-item 兩面(BL-380 L-03):帶記號 = 不是外殼 → 8px 紅 R3;拿掉記號 = 外殼 → 4px 紅 R2;帶記號 4px → 不紅
    { what: '塞一個帶浮層陰影、記號 lifted-item、8px 的拖影', id: 'design-system-components-button-展示--default', inject: { cls: 'lifted-item', radius: '8px' }, rule: 'R3', tag: 'div' },
    { what: '同一個元素拿掉記號、改 4px(沒記號照外殼判)', id: 'design-system-components-button-展示--default', inject: { cls: '', radius: '4px' }, rule: 'R2', tag: 'div' },
    { what: '帶記號 lifted-item、4px(照「其餘」判 → 綠)', id: 'design-system-components-button-展示--default', inject: { cls: 'lifted-item', radius: '4px' }, rule: null, tag: 'div' },
    // ③ 對照表其他三列(BL-710):注入前先證明量具量到那一列(measured 計數 > 0)而且不紅,注入後指名紅
    { what: 'AppShell 頁首改 56px(h-14)', id: 'design-system-components-appshell-展示--primary-sidebar', css: '[data-slot="chrome-header"] { height: 56px !important; }', rule: 'chrome-header-height', measured: 'chrome-header-height' },
    { what: '側欄列改 40px(h-10)', id: 'design-system-components-appshell-展示--primary-sidebar', css: '[data-sidebar="menu-button"] { height: 40px !important; }', rule: 'sidebar-row-height', measured: 'sidebar-row-height' },
    // 工具列原本 justify-between(操作群推到最右):產品的寫法是操作群緊接在搜尋框後、gap-1 —— 同時改這兩個才是那種違規
    { what: 'DataTable 工具列操作群緊接搜尋框、欄距 4px(gap-1)', id: 'design-system-components-datatable-展示--with-bulk-actions', css: ':has(> [data-toolbar-search]) { gap: 4px !important; justify-content: flex-start !important; }', rule: 'toolbar-field-action-gap', measured: 'toolbar-field-action-gap' },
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
      bad.push(...(await realBuildControls(server, contract, entries)))
      if (bad.length) { console.log('✗ radius-usage selftest'); for (const b of bad) console.log(`   - ${b}`); process.exitCode = 1; return }
      console.log('✓ radius-usage selftest:判定表全符合;真建置三種破法(按鈕 8px / 浮層 4px / 大方塊 2px)各自指名紅,注入前同一則不紅;記號 lifted-item 兩面(帶記號 8px → R3、拿掉記號 4px → R2、帶記號 4px → 量到且不紅);UI 幾何其他三列各一種破法(頁首 56px / 側欄列 40px / 工具列欄距 4px)注入前量到且不紅、注入後指名紅')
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
    console.log('✓ UI 幾何對照表(圓角照用途、頁首高、側欄列高、工具列欄距):沒有未登記的違規、沒有過期登記')
  } catch (e) {
    if (e instanceof InstrumentError) fail(e.message)
    throw e
  } finally { await server.stop() }
}

if (isDirectRun(import.meta.url)) await main()
