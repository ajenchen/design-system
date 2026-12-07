#!/usr/bin/env node
// @implements packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md#滑過才出現的列尾後綴 「**同一區塊裡每個選項滑過時出現的操作都一樣**,才用滑過才出現。」 sha:fd79fa0965da
// @implements packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md#滑過才出現的列尾後綴 「**停用列例外**:停用的列滑過不出那組操作,不算違反」 sha:fd79fa0965da
// ═══════════════════════════════════════════════════════════════════════════
// 滑過才出現的操作:同一區塊每個選項滑過時出現的操作都一樣(BL-272,2026-12-06)
// ═══════════════════════════════════════════════════════════════════════════
//
// SSOT:`packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md`「滑過才出現的列尾後綴:沒出現不佔位」
// 第一段「什麼時候可以用滑過才出現」。user 2026-12-06(逐字,governance/backlog/items.json BL-272 source):
// 「…所以通常這種hover才出現按鈕的比較適用的情境應該是每個選項hover上去都會出現一樣的操作項目的情境吧？」;
// 停用列例外:「停用的列可視上就知道他沒有作用了，所以使用者也不會去預期他可能有操作，頂多預期會有禁用說明而已」。
//
// 量(真建置,全 story 不抽樣):每則 story 開好後,找出頁上所有滑過才出現的東西 —— DS 只有一個做法:
// `.hover-reveal-collapsed`(styles/base.css;ItemSuffix hoverReveal / SidebarMenuAction showOnHover 都掛它,item-anatomy.spec.md
// 同一節「實作(一份)」)。從它的出現條件讀出它屬於哪一種列(`group-hover/<群組>` 或格內的 `hover-reveal-overlay`),
// 往上找到那一列與那一列所在的區塊:
//   menu-item / row → 列的上一層清單容器(ul / ol / menu / listbox / list / grid / rowgroup / table / log;子選單另算一區)
//   tree-item       → 整棵樹(role=tree / treegrid;巢狀的子層同一區)
//   column-header   → 表頭那一列(role=row)
//   cell            → 同一張表、同一欄(左緣 x 相同)的格
// 區塊裡每一列(看得見、沒停用)收兩組操作:滑過才出現的那幾顆、常駐的那幾顆;操作的身分 = 鈕裡 Lucide 圖示的名稱
//(沒有圖示才用讀屏名稱)。全區「滑過才出現」的聯集 U 非空時,每一列的「滑過才出現 ∪(常駐 ∩ U)」都必須 = U ——
// 有列少一顆(滑過什麼都沒有 = 開盲盒)或多一顆別人沒有的 → 紅。常駐 ∩ U 算進去:同一區某列的 ⋯ 常駐、其他列滑過才出現,
// 出現的都是 ⋯ → 不算違反(user 原話「要限制的不是一律都是hover才出現或是一律都是永遠出現吧？」;BL-272 suggestion (3))。
// 停用的列(列或它的主控件 aria-disabled / disabled / data-disabled)不比。
//
// 判定是純函式 judge(區塊清單)→ 不符的那幾條;`--selftest` 跑判定表(少一顆 / 多一顆 / 整列沒有 / 停用列沒有 /
// 常駐 + 滑過同一顆 / 沒有滑過才出現的區塊)。
// 對照組 `--control`(真建置):在 CONTROL_STORIES 每一則的第一個受判區塊,把第二個沒停用的列的滑過才出現那幾顆拿掉
// → 每一則都必須紅、而且指名那一則;同一列再標成停用 → 那一區必須不紅(停用列例外真的生效)。
//
// Run: `node scripts/hover-reveal-uniform-actions-invariant.mjs [--selftest | --control] [--concurrency=4] [--shard=i/n] [--only=<id,id>]`
//      (讀 `<cwd>/storybook-static`)
//
// @gate-contract
//   保證: 全 DS 每一則 story 裡,同一區塊(同一串列 / 同一棵樹)用了滑過才出現的操作時,
//         每個看得見、沒停用的選項滑過時出現的操作都一樣(常駐的同一顆算進去),停用列例外。
//   紅: 任一區塊有列少了別列滑過會出現的操作、或多了別列沒有的 → 指名 story、區塊、列與兩組操作並 exit 1。
//       --selftest 判定表各形狀必紅 / 必綠;--control 在真建置上拿掉一列的操作必紅、再標停用必不紅,答錯 exit 1。
//   綠: 修後建置必綠;先等 story 渲染完成與版面靜止(openStory),一則 story 一次 evaluate,重跑結果相同。
//   儀器失效(印 INSTRUMENT-FAIL,exit 1): story 開不起來、量測途中丟例外、頁上有 `.hover-reveal-collapsed` 卻認不出群組 / 找不到列或區塊、
//       全部掃完一個受判區塊都沒量到(那是選擇器跟元件脫節,不是「全 DS 都合規」)、--control 的 story 裡找不到可以弄壞的區塊。
//   不在範圍(只量、不判;明列排除,不是待決): 表格格內的鈕(`cell`)與表頭 ⌄(`column-header`)—— 見 EXCLUDED_GROUPS。

import { writeFileSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { INSTRUMENT_FAIL_MARKER, launchBrowser, openStory, requireStorybookBuild, StoryRenderInstrumentError } from './lib/launch-browser.mjs'
import { readServedStorybookIndex, startA11yStaticServer } from './lib/a11y-static-server.mjs'
import { MAX_INSTRUMENT_FAILURES } from './lib/browser-gate-limits.mjs' // 同值只留一份(BL-279)

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
const SELFTEST = process.argv.includes('--selftest')
const CONTROL = process.argv.includes('--control')
const BUILD = resolve(ROOT, arg('static', 'storybook-static'))
const CONCURRENCY = Math.max(1, Number(arg('concurrency', '4')))
const ONLY = arg('only', '') ? arg('only', '').split(',').filter(Boolean) : null
const DUMP = arg('dump', '')
const SETTLE_FRAMES = 10

/**
 * 判在哪幾種列上(紅)、哪幾種列明列排除(只量、不判)。
 * 規則的範圍 = 列尾後綴(item-anatomy.spec.md 同一段「範圍」)。表格的格(`cell`:每格能不能編輯、有沒有值不同 → 鉛筆有的格有、
 * 有的格沒有)與表頭(`column-header`:沒有任何選單項的欄不畫 ⌄,data-table.spec.md「Header ⌄ 欄位選單的項目」)是依資料狀態
 * 而有無的操作,**不在本條**:BL-272 範圍原文列的是側欄列、選單項、AI 面板對話列,外推到格 / 表頭是新主張
 *(meta-patterns M8「跨類別外推本身就是新主張」),要另做世界級對照;唯讀網址格不畫鉛筆是 user 2026-11-06「照①乙②b」定的畫法
 *(data-table.stories.tsx InlineEdit 範例註解)。【AI 推導(M8),非 user 決定;協調者 2026-12-06 收尾】
 * 探針仍要認得這兩種(認不出 = 儀器失效),只是不進判定;judgeInScope 是唯一的篩選處,--selftest 兩面驗它。
 */
export const JUDGED_GROUPS = ['menu-item', 'tree-item', 'row']
export const EXCLUDED_GROUPS = {
  cell: '表格格內滑過才出現的鈕(依每格能不能編輯 / 有沒有值而有無;不在本條,M8 外推要另做對照)',
  'column-header': '表頭 ⌄(沒有任何選單項的欄不畫;不在本條,M8 外推要另做對照)',
}

/**
 * 對照組用的 story(2026-12-06 全 DS 掃描 `--dump` 實測挑出;受判的三種列裡,DS 只有側欄 / AI 面板對話列(menu-item)與樹(tree-item)用到,
 * `row` 目前 0 處):側欄一組(含一列停用)、AI 面板對話列、樹(產品自己的 ⋯ + ＋)、樹(DS 補的 ⋯)。
 */
export const CONTROL_STORIES = [
  'design-system-components-sidebar-展示--mixed-content',
  'design-system-components-agentpanel-展示--history-open',
  'design-system-components-treeview-展示--row-actions',
  'design-system-components-treeview-展示--move-from-row-menu',
]

/**
 * @param {Array<{ story?: string, region: string, group: string, rows: Array<{ label: string, disabled: boolean, hover: string[], persistent: string[] }> }>} regions
 * @returns {string[]} 不符的那幾條(每一條指名區塊、列與少了哪幾顆)
 */
export function judge(regions) {
  const bad = []
  for (const r of regions ?? []) {
    const live = (r.rows ?? []).filter((x) => !x.disabled)
    const union = new Set(live.flatMap((x) => x.hover))
    if (union.size === 0) continue
    const want = [...union].sort()
    for (const row of live) {
      // 常駐的同一顆算進去(一列 ⋯ 常駐、別列滑過才出現 ⋯ = 出現的操作一樣);常駐的別顆(展開箭頭、狀態鈕)不比
      const got = new Set([...row.hover, ...row.persistent.filter((a) => union.has(a))])
      const missing = want.filter((a) => !got.has(a))
      if (!missing.length) continue
      const what = got.size === 0 ? '滑過什麼都沒有(開盲盒)' : `出現 {${[...got].sort().join(', ')}}`
      bad.push(`${r.story ? `${r.story} ` : ''}[${r.group}] ${r.region} 的「${row.label}」${what},同區其他列滑過出現 {${want.join(', ')}};少 {${missing.join(', ')}}`)
    }
  }
  return bad
}

/** 只判範圍內的列(JUDGED_GROUPS);EXCLUDED_GROUPS 的區塊量得到、不判。掃描與 --control 都走這裡,不另寫一份篩選。 */
export function judgeInScope(regions) {
  return judge((regions ?? []).filter((r) => JUDGED_GROUPS.includes(r.group)))
}

/** 頁面裡跑:收集每個有滑過才出現操作的區塊;control = { mode: 'remove' | 'remove-then-disable' } 時先弄壞第一個區塊再收。 */
const PROBE = ({ control }) => {
  const ROW_SEL = { 'menu-item': '.group\\/menu-item', 'tree-item': '.group\\/tree-item', row: '.group\\/row', 'column-header': '.group\\/column-header', cell: '.group\\/cell' }
  const LIST_SEL = 'ul,ol,[role="menu"],[role="listbox"],[role="list"],[role="grid"],[role="rowgroup"],[role="table"],table,[role="log"]'
  const ACTION_SEL = 'button,[role="button"],a[href]'
  const groupOf = (el) => {
    const cls = el.getAttribute('class') || ''
    if (/(^|\s)hover-reveal-overlay(\s|$)/.test(cls)) return 'cell'
    const m = cls.match(/group-hover\/([a-z-]+):hover-reveal-expanded/)
    return m && ROW_SEL[m[1]] ? m[1] : null
  }
  const shown = (el) => {
    const cs = getComputedStyle(el)
    if (cs.display === 'none' || cs.visibility === 'hidden') return false
    const b = el.getBoundingClientRect()
    return b.width > 0 && b.height > 0
  }
  const regionOf = (group, row) => {
    if (group === 'tree-item') return row.closest('[role="tree"],[role="treegrid"]')
    if (group === 'column-header') return row.closest('[role="row"]') ?? row.parentElement
    if (group === 'cell') return row.closest('[role="grid"],[role="treegrid"],[role="table"],table') ?? row.parentElement
    return row.parentElement?.closest(LIST_SEL) ?? row.parentElement
  }
  const colKey = (cell) => String(Math.round(cell.getBoundingClientRect().left))
  const actionId = (btn) => {
    const svg = btn.matches('svg') ? btn : btn.querySelector('svg')
    const icon = svg ? [...svg.classList].find((c) => c.startsWith('lucide-')) : null
    if (icon) return icon.slice('lucide-'.length)
    const name = (btn.getAttribute('aria-label') || btn.textContent || '').trim().replace(/\s+/g, ' ')
    return name ? `「${name.slice(0, 20)}」` : '(無名鈕)'
  }
  const ownRow = (el, group) => el.closest(ROW_SEL[group])
  const isDisabled = (row) => {
    if (row.matches('[aria-disabled="true"],[data-disabled]:not([data-disabled="false"])')) return true
    const primary = row.querySelector(ACTION_SEL)
    return Boolean(primary && ownRow(primary, 'menu-item') !== null && primary.closest('.hover-reveal-collapsed') === null
      && (primary.matches(':disabled,[aria-disabled="true"]') || primary.hasAttribute('data-disabled')))
  }
  const labelOf = (row) => (row.getAttribute('aria-label') || row.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24) || '(沒有字的列)'

  // 1. 頁上每一顆滑過才出現的東西 → (群組, 列, 區塊)
  const regions = new Map() // key → { group, region, el, colKey?, rows: Map<row, …> }
  const regionKeyOf = new Map()
  let regionSeq = 0
  const unclassified = []
  const describe = (el) => `<${el.tagName.toLowerCase()} class="${(el.getAttribute('class') || '').slice(0, 120)}">`
  for (const el of document.querySelectorAll('.hover-reveal-collapsed')) {
    const group = groupOf(el)
    // 認不出是哪一種列 / 找不到它的列或區塊 = 量具跟元件脫節(新的宿主、改了群組名),不默默略過
    if (!group) { unclassified.push(`認不出群組:${describe(el)}`); continue }
    const row = ownRow(el, group)
    if (!row) { unclassified.push(`[${group}] 找不到列:${describe(el)}`); continue }
    const container = regionOf(group, row)
    if (!container) { unclassified.push(`[${group}] 找不到區塊:${describe(el)}`); continue }
    const ck = group === 'cell' ? colKey(row) : ''
    let byCol = regionKeyOf.get(container)
    if (!byCol) { byCol = new Map(); regionKeyOf.set(container, byCol) }
    let key = byCol.get(`${group}|${ck}`)
    if (!key) {
      key = `r${regionSeq++}`
      byCol.set(`${group}|${ck}`, key)
      const name = container.getAttribute('aria-label') || container.getAttribute('data-sidebar') || container.getAttribute('role') || container.tagName.toLowerCase()
      regions.set(key, { group, container, colKey: ck, name: `${name}${ck ? `(x=${ck} 那一欄)` : ''}` })
    }
  }

  // 2. 每個區塊的同類列(子選單 / 別張表的列不算)
  const peersOf = (reg) => [...reg.container.querySelectorAll(ROW_SEL[reg.group])].filter((row) => {
    if (regionOf(reg.group, row) !== reg.container) return false
    if (reg.group === 'cell' && colKey(row) !== reg.colKey) return false
    return shown(row)
  })

  // 對照組:第一個受判區塊裡第二個沒停用的列,拿掉它滑過才出現的那幾顆(再視模式標停用)
  let controlTarget = null
  if (control && control.mode !== 'none') {
    for (const reg of regions.values()) {
      if (!control.groups.includes(reg.group)) continue
      const live = peersOf(reg).filter((row) => !isDisabled(row))
      const victim = live.find((row, i) => i > 0 && [...row.querySelectorAll('.hover-reveal-collapsed')].some((h) => ownRow(h, reg.group) === row))
      if (!victim) continue
      for (const h of [...victim.querySelectorAll('.hover-reveal-collapsed')]) if (ownRow(h, reg.group) === victim) h.remove()
      if (control.mode === 'remove-then-disable') victim.setAttribute('aria-disabled', 'true')
      controlTarget = { region: reg.name, row: labelOf(victim) }
      break
    }
  }

  const out = []
  for (const reg of regions.values()) {
    const rows = peersOf(reg).map((row) => {
      const mine = (el) => ownRow(el, reg.group) === row
      const hiddenHosts = [...row.querySelectorAll('.hover-reveal-collapsed')].filter(mine)
      const hover = new Set()
      for (const h of hiddenHosts) {
        const btns = h.matches(ACTION_SEL) ? [h] : [...h.querySelectorAll(ACTION_SEL)]
        for (const b of btns) hover.add(actionId(b))
      }
      const persistent = new Set()
      for (const b of row.querySelectorAll(ACTION_SEL)) {
        if (!mine(b) || b === row || b.closest('.hover-reveal-collapsed')) continue
        persistent.add(actionId(b))
      }
      return { label: labelOf(row), disabled: isDisabled(row), hover: [...hover], persistent: [...persistent] }
    })
    out.push({ region: reg.name, group: reg.group, rows })
  }
  return { regions: out, controlTarget, unclassified }
}

const parseShard = (spec) => {
  if (!spec) return { i: 0, n: 1 }
  const m = /^(\d+)\/(\d+)$/.exec(spec)
  if (!m || Number(m[2]) < 1 || Number(m[1]) >= Number(m[2])) return { error: `--shard=${spec} 不合法(要 i/n,0 ≤ i < n)` }
  return { i: Number(m[1]), n: Number(m[2]) }
}

function selftest() {
  const R = (rows, extra = {}) => [{ story: 'selftest', region: 'list', group: 'menu-item', rows, ...extra }]
  const row = (label, hover, persistent = [], disabled = false) => ({ label, hover, persistent, disabled })
  const cases = [
    ['每列滑過都出 ⋯', R([row('A', ['more']), row('B', ['more']), row('C', ['more'])]), 0],
    ['一列滑過什麼都沒有(開盲盒)', R([row('A', ['more']), row('B', []), row('C', ['more'])]), 1],
    ['資料夾多一顆 ＋(操作不同)', R([row('資料夾', ['more', 'plus']), row('檔案', ['more'])]), 1],
    ['一列 ⋯ 常駐、其他列滑過才出現(都是 ⋯)', R([row('A', [], ['more']), row('B', ['more'])]), 0],
    ['停用列沒有操作(例外)', R([row('A', ['more']), row('已封存', [], [], true), row('C', ['more'])]), 0],
    ['常駐的別顆不算進比較(展開箭頭)', R([row('A', ['more'], ['chevron-right']), row('B', ['more'])]), 0],
    ['沒有滑過才出現的區塊不比', R([row('A', [], ['more']), row('B', [])]), 0],
    ['兩列各一顆不同的', R([row('A', ['pencil']), row('B', ['trash-2'])]), 2],
  ]
  const wrong = []
  for (const [name, regions, want] of cases) {
    const got = judge(regions)
    if (got.length !== want) wrong.push(`${name}:預期 ${want} 條、得到 ${got.length} 條 ${JSON.stringify(got)}`)
  }
  // 範圍兩面:同一個開盲盒形狀,在列尾(menu-item)必紅、在格 / 表頭(明列排除)必不紅;兩組名單不得重疊
  const blind = (group) => R([row('A', ['pencil']), row('B', []), row('C', ['pencil'])], { group })
  if (judgeInScope(blind('menu-item')).length !== 1) wrong.push('範圍:列尾開盲盒沒紅(judgeInScope 把範圍內的列也篩掉了)')
  for (const g of Object.keys(EXCLUDED_GROUPS)) if (judgeInScope(blind(g)).length !== 0) wrong.push(`範圍:${g} 明列排除卻被判紅`)
  const overlap = JUDGED_GROUPS.filter((g) => g in EXCLUDED_GROUPS)
  if (overlap.length) wrong.push(`範圍:${overlap.join(', ')} 同時在 JUDGED_GROUPS 與 EXCLUDED_GROUPS`)
  // 指名:少的那一列與少了哪一顆都要寫出來
  const named = judge(R([row('資料夾', ['more', 'plus']), row('週會紀錄', ['more'])]))
  if (!(named.length === 1 && named[0].includes('週會紀錄') && named[0].includes('少 {plus}'))) wrong.push(`指名不對:${JSON.stringify(named)}`)
  if (wrong.length) {
    console.log(`✗ selftest 判定表答錯 ${wrong.length} 格:\n  ${wrong.join('\n  ')}`)
    process.exit(1)
  }
  console.log(`✓ selftest:判定表 ${cases.length} 格 + 範圍兩面 + 指名全對(開盲盒 / 操作不同 / 兩列各異必紅;常駐同一顆、停用列、別顆常駐、沒有滑過才出現的區塊不紅;格 / 表頭明列排除不紅、列尾同形狀必紅)`)
  process.exit(0)
}

if (SELFTEST) selftest()

const shard = parseShard(arg('shard', ''))
if (shard.error) { console.log(`✗ ${shard.error}`); process.exit(1) }
requireStorybookBuild(join(BUILD, 'index.json'))
const server = await startA11yStaticServer({ rootDirectory: BUILD, defaultFile: 'iframe.html' })
const index = readServedStorybookIndex(server)
const allStories = Object.values(index.entries || index.stories).filter((e) => e.type === 'story').map((e) => ({ id: e.id, name: e.name, title: e.title }))
let stories
if (CONTROL) stories = CONTROL_STORIES.map((id) => allStories.find((s) => s.id === id) ?? { id, missing: true })
else if (ONLY) stories = allStories.filter((s) => ONLY.includes(s.id))
else stories = [...allStories].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).filter((_, k) => k % shard.n === shard.i)

const missingControl = stories.filter((s) => s.missing)
if (missingControl.length) {
  console.log(`✗ ${INSTRUMENT_FAIL_MARKER}:對照組的 story 不在建置裡:${missingControl.map((s) => s.id).join(', ')}`)
  await server.stop()
  process.exit(1)
}

// 一個 worker 一個瀏覽器:共用的啟動參數帶 --single-process(lib/launch-browser.mjs SANDBOX_ARGS),同一個瀏覽器開不了第二個分頁
const browsers = []
for (let k = 0; k < Math.min(CONCURRENCY, stories.length); k++) browsers.push(await launchBrowser())
const findings = []
const dump = []
const regionsByGroup = {}
const instrumentFailures = []
const controlResults = []
let scanned = 0
let regionsChecked = 0
let storiesWithRegions = 0
const open = async (page, s) => {
  await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(s.id)}&viewMode=story`, {
    settleFrames: SETTLE_FRAMES, notFound: server.notFound, navigationTimeoutMs: 30_000, timeoutMs: 30_000,
  })
}
try {
  const queue = [...stories]
  const worker = async (browser) => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    try {
      while (queue.length && instrumentFailures.length < MAX_INSTRUMENT_FAILURES) {
        const s = queue.shift()
        scanned += 1
        try {
          if (CONTROL) {
            const result = { story: s.id }
            for (const mode of ['none', 'remove', 'remove-then-disable']) {
              await open(page, s)
              const got = await page.evaluate(PROBE, { control: { mode, groups: JUDGED_GROUPS } })
              result[mode] = { target: got.controlTarget, findings: judgeInScope(got.regions.map((r) => ({ ...r, story: s.id }))) }
            }
            controlResults.push(result)
            continue
          }
          await open(page, s)
          const got = await page.evaluate(PROBE, { control: null })
          if (got.unclassified.length) {
            instrumentFailures.push({ story: s.id, detail: `${got.unclassified.length} 個滑過才出現的東西量不到:${got.unclassified[0]}` })
            continue
          }
          const live = got.regions.filter((r) => JUDGED_GROUPS.includes(r.group) && r.rows.some((x) => !x.disabled && x.hover.length))
          regionsChecked += live.length
          if (live.length) storiesWithRegions += 1
          for (const r of got.regions) {
            if (r.rows.some((x) => !x.disabled && x.hover.length)) regionsByGroup[r.group] = (regionsByGroup[r.group] ?? 0) + 1
          }
          findings.push(...judgeInScope(got.regions.map((r) => ({ ...r, story: s.id }))))
          if (DUMP && got.regions.length) dump.push({ story: s.id, regions: got.regions })
        } catch (error) {
          const detail = error instanceof StoryRenderInstrumentError ? `${error.kind}:${error.detail ?? error.message}` : `量測途中丟例外:${String(error?.message || error).split('\n')[0]}`
          instrumentFailures.push({ story: s.id, detail })
        }
        if (scanned % 200 === 0) console.error(`… ${scanned}/${stories.length}`)
      }
    } finally {
      await page.close()
    }
  }
  await Promise.all(browsers.map(worker))
} finally {
  for (const b of browsers) await b.close()
  await server.stop()
}

if (instrumentFailures.length) {
  console.log(`✗ ${INSTRUMENT_FAIL_MARKER}:${instrumentFailures.length} 則 story 沒量到(不是產品裁決,但這一趟不算通過):`)
  for (const f of instrumentFailures) console.log(`  - ${f.story}:${String(f.detail).split('\n')[0]}`)
  process.exit(1)
}

if (CONTROL) {
  const wrong = []
  for (const r of controlResults) {
    const removed = r.remove
    const disabled = r['remove-then-disable']
    // 弄壞之前必須是乾淨的:否則「拿掉後紅了」可能只是原本就紅,證明不了量具抓得到
    if (r.none.findings.length) { wrong.push(`${r.story}:對照組的 story 弄壞之前就不乾淨(${r.none.findings[0]})`); continue }
    if (!removed.target) { wrong.push(`${r.story}:找不到可以弄壞的區塊(${INSTRUMENT_FAIL_MARKER})`); continue }
    const hit = removed.findings.filter((f) => f.includes(r.story) && f.includes(removed.target.row))
    if (!hit.length) wrong.push(`${r.story}:拿掉「${removed.target.row}」滑過才出現的操作後沒紅(偵測失效)`)
    const stillRed = disabled.findings.filter((f) => f.includes(disabled.target?.row ?? '\u0000'))
    if (stillRed.length) wrong.push(`${r.story}:「${disabled.target.row}」標成停用後仍紅(停用列例外沒生效):${stillRed[0]}`)
    console.log(`  ${hit.length && !stillRed.length ? '✓' : '✗'} ${r.story}:拿掉「${removed.target.row}」→ ${hit.length} 條;再標停用 → ${stillRed.length} 條`)
  }
  if (wrong.length) { console.log(`✗ --control 答錯:\n  ${wrong.join('\n  ')}`); process.exit(1) }
  console.log(`✓ --control:${controlResults.length} 則 story 拿掉一列的操作都紅、標成停用都不紅 —— 量具在真建置上有效`)
  process.exit(0)
}

if (DUMP) writeFileSync(DUMP, `${JSON.stringify(dump, null, 1)}\n`)
console.log(`掃描 ${scanned} 則 story(${shard.n > 1 ? `分片 ${shard.i}/${shard.n}` : '不分片'}、不抽樣):受判的區塊(${JUDGED_GROUPS.join(' / ')})${regionsChecked} 個,分布在 ${storiesWithRegions} 則 story;各種列的區塊數 ${JSON.stringify(regionsByGroup)}`)
console.log(`  · 明列排除(只量、不判):${Object.entries(EXCLUDED_GROUPS).map(([g, why]) => `${g} ${regionsByGroup[g] ?? 0} 區 = ${why}`).join(';')}`)
if (regionsChecked === 0 && !ONLY) {
  console.log(`✗ ${INSTRUMENT_FAIL_MARKER}:一個有滑過才出現操作的區塊都沒量到 —— 選擇器跟元件脫節,不讀成「全 DS 合規」`)
  process.exit(1)
}
for (const f of findings) console.log(`  ✗ ${f}`)
if (findings.length) {
  console.log(`✗ ${findings.length} 條:同一區塊滑過出現的操作不一致(item-anatomy.spec.md「滑過才出現的列尾後綴:沒出現不佔位」第一段)。`)
  console.log('  修法:讓每一列滑過出現同一組操作;做不到就改常駐,或收進每一列都有的「⋯」(⋯ 裡的選單項可以依列不同)。停用列不畫那組操作不算違反。')
  process.exit(1)
}
console.log('✓ 同一區塊滑過出現的操作全部一致')
process.exit(0)
