#!/usr/bin/env node
// @implements packages/design-system/src/components/Avatar/avatar.spec.md#兩種模式 「**外框 = 可見圓（`size` 為 `number` 時的硬契約）**：Avatar 最外層節點的寬高必須等於 `size` 指定的可見尺寸，不得被父容器沿交叉軸拉伸」
/**
 * @gate-contract
 *   保證: 每個當 hover card 觸發點的 Avatar,最外層的框等於看得見的那個圓;而且覆蓋清單(scripts/data/avatar-anchor-box-inventory.json,
 *         由本閘自己全掃量出)裡每一則 story 這次量到的觸發點不少於清單記的數 —— 少量就紅,不會再「量到 1 個也算綠」;
 *         虛擬捲動表格裡、還在捲動視窗外的預掛列照樣量外框,但不算進覆蓋數(見下方「預掛列」);
 *         另一格(2026-11-27):每個 `size="fill"` 的 Avatar 最外層 = 父容器的內容盒、可見圓 = 最外層、不是 0×0(夾具 story 至少量到 3 顆)。
 *   紅: 任一觸發點外框比可見圓大超過 0.5px → 指名 story;清單裡任一則少量(或不在建置裡)→ 指名記幾個、這次幾個;
 *       缺清單 / 格式不對 / 空清單、任一則沒量到(儀器失效)→ 紅。
 *   綠: 全掃量完、0 個被拉大、清單逐則不少量時綠;--selftest 兩組對照組都要被抓到才綠:①注入被拉寬的 Avatar 形狀 → 外框判紅;
 *       ②清單裡抽 2 則,把觸發點的 data-state 拿掉(探針認不出)→ 覆蓋比對必須點名那 2 則,而且塞進去的破壞至少讓一則真的少量
 *       (對照組自己證明有作用)。
 *
 * 不變式:**每個當 hover card 觸發點的 Avatar,最外層的框必須等於看得見的那個圓**。
 *
 * 尺寸寫在內層(`[data-avatar-size]`),最外層只有 `inline-flex shrink-0` —— 而 `shrink-0` 只擋主軸收縮,
 * 擋不住交叉軸拉伸。所以把 Avatar 放進直向 flex 或 grid 格子,最外層就會被拉寬成一個看不見的假框,
 * 同時壞掉三件事(全部以最外層為基準):
 *   1. 狀態圓點與 `badgeCount`(相對最外層絕對定位)會飛到假框的角落
 *   2. `:focus-visible` 焦點框畫在最外層的 border box 上,配 `rounded-full` 會變成一條膠囊
 *   3. Radix 以最外層量位置,浮層因此橫向偏移(實測 448px 容器下偏 204px)
 * 契約 owner:`packages/design-system/src/components/Avatar/avatar.spec.md`「外框 = 可見圓」。
 *
 * **預掛列不算進覆蓋數(2026-12-22)**:虛擬捲動的表格會在捲動視窗上下多掛幾列,多掛幾列是效能設定,不是「這則範例有幾個觸發點」。
 * 0.1.0-beta.168 把停住沒捲過時的預掛列由每側 10 列降為 5 列(data-table.tsx 的 `S.wide`),11 則 DataTable 範例的觸發點數跟著少,本閘整排紅;
 * 實測那 11 則掛著的頭像數 = 觸發點數,看得見的頭像沒有一顆失去提示,往下捲列就補回來。所以覆蓋數只算使用者看得到的那幾列
 * (列與它外面每一層裁切容器的上下範圍有交集),看得到的列少了觸發點照樣紅。
 *
 * 量的是像素(`getBoundingClientRect`),不是屬性存在與否(M32)。全 story 掃描,不抽樣。
 * 對照組 `--selftest`:注入一個 Avatar 形狀的複製品到 448px 直向 flex 裡,這支必須紅 —— 沒有對照組的綠燈是零證據。
 *
 * **沒量到 = 儀器失效(exit 1),不是通過**(2026-09-25,M37):每則 story 經 lib/launch-browser.mjs 的 openStory
 * (全部瀏覽器閘共用的唯一實作)開啟 —— 等 Storybook 回報這則渲染完成(含 play)、通過 render-health、版面連續靜止
 * SETTLE_FRAMES 個影格,才量 Avatar 外框。取代原本的 domcontentloaded + 等根節點有子元素(等不到還 `.catch` 吞掉)
 * + 固定睡 160ms。原本任何一則載入失敗只印一行、記進「載入失敗 N 支」,**然後照樣 exit 0**;Storybook 錯誤頁也被當成
 * 「渲染好了」去量(量到 0 個觸發點 = 通過)。現在逐則點名、附同源 404 帳本,兩種跑法(一般 / --selftest)都 exit 1。
 * 不用 exit 2:lib/gate-selftest-meta.mjs 與 test-avatar-anchor-box-invariant.mjs 在 2026-09-25 修正前把 exit 2 讀成「缺前置 → 略過」。
 */
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { lanesFromArgs, pageLanes, runLanes } from '../../lib/browser-lanes.mjs'
import { INSTRUMENT_FAIL_MARKER, launchBrowser, openStory, StoryRenderInstrumentError, requireStorybookBuild } from '../../lib/launch-browser.mjs'
import { readServedStorybookIndex, startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { MAX_INSTRUMENT_FAILURES } from '../../lib/browser-gate-limits.mjs' // 同值只留一份(BL-279)

import { readFileSync, writeFileSync, existsSync } from 'node:fs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
const BUILD = resolve(ROOT, arg('build', 'storybook-static'))
const SELFTEST = process.argv.includes('--selftest')
const WRITE_INVENTORY = process.argv.includes('--write-inventory')
const LIMIT = Number(arg('limit', '0'))
/** 幾個瀏覽器同時掃(`--lanes=<n>`) */
const LANES = lanesFromArgs()
// 覆蓋清單(G13,2026-10-28;做法同 field-text-left-edge 的 G12):原本的地板是「觸發點 0 個才紅」——
// 全庫實量 418 個,探針漏量一大半照樣綠。改成逐則記數:清單由本閘 `--write-inventory` 全掃量出(那一趟有拉大或儀器失效就拒寫),
// 之後任一則少量就紅並點名;變多不紅、印「清單還沒記」。新 story 要等有人重寫清單才受保護(與 gate-control-group 棘輪同做法)。
const INVENTORY = join(ROOT, 'scripts/data/avatar-anchor-box-inventory.json')
// selftest 覆蓋對照組抽幾則(清單排序後取前 N 則;一則就足以證明比對分得開,兩則防單一則剛好失效)
const COVERAGE_CONTROL_SAMPLES = 2
// @value-source: packages/design-system/src/components/Avatar/avatar.spec.md:131 「外框 box 與內層 `[data-avatar-size]` box 的差需 ≤ 0.5px」
const BOX_TOLERANCE_PX = 0.5
// 開 story 後要求版面連續靜止幾個影格才量外框(量的是幾何:要等排版、量寬後重畫與進場動畫跑完)
const SETTLE_FRAMES = 10

requireStorybookBuild(join(BUILD, 'index.json'))

// story 清單讀**正在服務的那一份**建置(快照),不讀活目錄 —— 清單與頁面必須出自同一份建置
//(2026-09-25,待辦總帳 C5;lib/a11y-static-server.mjs 的 readServedStorybookIndex)
const server = await startA11yStaticServer({ rootDirectory: BUILD, defaultFile: 'iframe.html' })
const index = readServedStorybookIndex(server)
let stories = Object.values(index.entries || index.stories)
  .filter((e) => e.type !== 'docs')
  .map((e) => ({ id: e.id, title: e.title, name: e.name }))
// 建置裡全部的 story(--limit 之前):覆蓋清單「不在建置裡」要對整份建置判,不能對抽樣的前 N 支判
const buildIds = new Set(stories.map((s) => s.id))
if (LIMIT) stories = stories.slice(0, LIMIT)

const PROBE = () => {
  const out = []
  // 預掛列:虛擬捲動的列(列本身或它裡面帶 data-index),而且整列在外面某一層裁切容器的上下範圍之外
  const isBufferedRow = (el) => {
    const row = el.closest('[role="row"]')
    if (!row || !(row.closest('[data-index]') || row.querySelector('[data-index]'))) return false
    const r = row.getBoundingClientRect()
    for (let a = row.parentElement; a; a = a.parentElement) {
      if (a === document.body || a === document.documentElement || getComputedStyle(a).overflowY === 'visible') continue
      const b = a.getBoundingClientRect()
      if (r.bottom <= b.top || r.top >= b.bottom) return true
    }
    return false
  }
  for (const inner of document.querySelectorAll('[data-avatar-size]')) {
    const root = inner.parentElement
    if (!root) continue
    // 觸發點的判定:Radix 會在最外層掛 data-state,Avatar 自己掛 role=img,可聚焦則 tabIndex=0
    const isTrigger = root.hasAttribute('data-state') && root.getAttribute('role') === 'img' && root.tabIndex === 0
    if (!isTrigger) continue
    const rr = root.getBoundingClientRect()
    const ir = inner.getBoundingClientRect()
    const parent = root.parentElement
    const pcs = parent ? getComputedStyle(parent) : null
    const r1 = (n) => Math.round(n * 10) / 10
    out.push({
      buffered: isBufferedRow(root),
      rootW: r1(rr.width), rootH: r1(rr.height),
      innerW: r1(ir.width), innerH: r1(ir.height),
      dx: r1(rr.width - ir.width), dy: r1(rr.height - ir.height),
      parent: pcs ? `${pcs.display}/${pcs.flexDirection} w=${r1(parent.getBoundingClientRect().width)}` : '(none)',
    })
  }
  return out
}

// ── fill 那一格(2026-11-27,workspace H 組 H14):`size="fill"` 的最外層 = 父容器的內容盒、看得見的圓(內層)= 最外層,而且不是 0 ──
// avatar.spec.md「兩種模式」'fill' 那列(填滿父容器)。修前最外層沒有寬高、內層是 inline-size 容器查詢、不貢獻寬 → 整顆 0×0;
// 原本的觸發點比對(外框 − 內層)在 0 = 0 時照綠,量不到這個病(M37)。全 story 掃,夾具 story 至少要量到 FILL_FLOOR 顆(圖片 / 首字 / 圖示)。
// 對照組(2026-11-27 實跑):修前原始碼(avatar.tsx boxClass 的 fill 分支 = '')→ 夾具三顆 0×0,本格紅;修後綠。
const FILL_STORY = 'design-system-components-avatar-展示--fill-parent'
const FILL_FLOOR = 3
const FILL_PROBE = () => {
  const out = []
  for (const inner of document.querySelectorAll('[data-avatar-size="fill"]')) {
    const root = inner.parentElement
    const parent = root?.parentElement
    if (!root || !parent) continue
    const rr = root.getBoundingClientRect()
    const ir = inner.getBoundingClientRect()
    const pcs = getComputedStyle(parent)
    const pw = parent.clientWidth - parseFloat(pcs.paddingLeft) - parseFloat(pcs.paddingRight)
    const ph = parent.clientHeight - parseFloat(pcs.paddingTop) - parseFloat(pcs.paddingBottom)
    const r1 = (n) => Math.round(n * 10) / 10
    out.push({ rootW: r1(rr.width), rootH: r1(rr.height), innerW: r1(ir.width), innerH: r1(ir.height), parentW: r1(pw), parentH: r1(ph) })
  }
  return out
}
const fillBad = (a) => a.rootW <= 0 || a.rootH <= 0
  || Math.abs(a.rootW - a.parentW) > BOX_TOLERANCE_PX || Math.abs(a.rootH - a.parentH) > BOX_TOLERANCE_PX
  || Math.abs(a.innerW - a.rootW) > BOX_TOLERANCE_PX || Math.abs(a.innerH - a.rootH) > BOX_TOLERANCE_PX

/** 讀覆蓋清單:{ ok, stories, why } —— 缺檔、格式不對、空清單都不是 ok */
function readInventory() {
  if (!existsSync(INVENTORY)) return { ok: false, why: `讀不到覆蓋清單 ${INVENTORY.slice(ROOT.length + 1)}(先在本機跑 --write-inventory)` }
  try {
    const j = JSON.parse(readFileSync(INVENTORY, 'utf8'))
    const stories = j && typeof j.stories === 'object' && j.stories ? j.stories : null
    if (!stories) return { ok: false, why: '覆蓋清單格式不對(缺 stories 物件)' }
    const bad = Object.entries(stories).filter(([, n]) => !Number.isInteger(n) || n <= 0)
    if (bad.length) return { ok: false, why: `覆蓋清單格式不對(記數不是正整數:${bad.map(([k]) => k).slice(0, 5).join(', ')})` }
    if (!Object.keys(stories).length) return { ok: false, why: '覆蓋清單是空的' }
    return { ok: true, stories }
  } catch (error) {
    return { ok: false, why: `覆蓋清單讀不懂:${String(error?.message || error)}` }
  }
}

/** 覆蓋比對(純函式):清單裡的 story 這次少量 / 不在建置裡 → 列出;limit 跑法只比這次真的掃到的 */
function compareCoverage(recorded, measured, { scannedIds, buildIds }) {
  const missing = []
  const fewer = []
  const more = []
  for (const [id, n] of Object.entries(recorded)) {
    if (!buildIds.has(id)) { missing.push({ story: id, recorded: n }); continue }
    if (!scannedIds.has(id)) continue
    const got = measured[id] ?? 0
    if (got < n) fewer.push({ story: id, recorded: n, measured: got })
  }
  for (const [id, n] of Object.entries(measured)) {
    if ((recorded[id] ?? 0) < n) more.push({ story: id, recorded: recorded[id] ?? 0, measured: n })
  }
  return { missing, fewer, more }
}

/** 這一則算進覆蓋數的觸發點(扣掉預掛列) */
const coveredCount = (found) => found.filter((a) => !a.buffered).length

const stretched = []
/** fill 那一格:不符的 fill 頭像 / 量到的 fill 頭像總數 / 夾具 story 量到幾顆(null = 這一趟沒掃到夾具) */
const fillWrong = []
let fillCount = 0
let fillFixtureCount = null
let scanned = 0
let triggers = 0
/** 虛擬捲動預掛列裡的觸發點:外框照量,不算進 triggers 與覆蓋數 */
let bufferedTriggers = 0
/** 每則 story 量到的觸發點數(覆蓋清單比對 / 重寫用) */
const perStory = {}
/** selftest ②:被破壞後那幾則量到的數 */
const coverageControl = []
const scannedIds = new Set()
/** 儀器失效:沒量到的 story(不是產品裁決)。 */
const instrumentFailures = []
const openPage = (b) => b.newPage({ viewport: { width: 1280, height: 900 } })
/** 開一則、量兩種探針;沒量到就回 failure(不丟,讓其他則照常量完)。inject = selftest ① 在這一則放進被拉寬的複製品 */
const measureStory = async (page, s, inject) => {
  try {
    await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(s.id)}&viewMode=story`, {
      settleFrames: SETTLE_FRAMES, notFound: server.notFound, navigationTimeoutMs: 30_000, timeoutMs: 30_000,
    })
    if (inject) {
      // 對照組:Avatar 形狀的複製品放進 448px 直向 flex —— 最外層會被拉寬,這支必須抓到
      await page.evaluate(() => {
        const col = document.createElement('div')
        col.style.cssText = 'display:flex;flex-direction:column;width:448px;'
        const root = document.createElement('div')
        root.className = 'inline-flex shrink-0 rounded-full'
        root.setAttribute('role', 'img')
        root.setAttribute('tabindex', '0')
        root.setAttribute('data-state', 'closed')
        const inner = document.createElement('div')
        inner.setAttribute('data-avatar-size', '40')
        inner.style.cssText = 'width:40px;height:40px;'
        root.appendChild(inner)
        col.appendChild(root)
        document.body.appendChild(col)
      })
    }
    return { found: await page.evaluate(PROBE), fills: await page.evaluate(FILL_PROBE) }
  } catch (error) {
    if (error instanceof StoryRenderInstrumentError) return { failure: error.message, line: `儀器失效 ${s.id}(${error.kind})—— 詳情見結尾清單` }
    // 量測途中丟例外 = 這則沒量完 → 儀器失效(原本只記一行「載入失敗」、照樣 exit 0)
    const why = `量測途中丟例外:${String(error?.message || error).split('\n')[0]}`
    return { failure: `${INSTRUMENT_FAIL_MARKER}:${s.id} ${why}`, line: `${s.id}: ${why}` }
  }
}
let browser = null
try {
  await runLanes({
    items: stories, lanes: LANES,
    ...pageLanes({ launch: () => launchBrowser(), openPage }),
    run: (s, { page }, i) => measureStory(page, s, SELFTEST && i === 0),
    onResult: ({ found, fills, failure, line }, s) => {
      scanned += 1
      scannedIds.add(s.id)
      if (failure) {
        instrumentFailures.push({ story: s.id, message: failure })
        console.error(`  ! ${line}`)
      } else {
        const counted = coveredCount(found)
        if (counted) perStory[s.id] = counted
        triggers += counted
        bufferedTriggers += found.length - counted
        for (const a of found) {
          if (a.dx > BOX_TOLERANCE_PX || a.dy > BOX_TOLERANCE_PX) stretched.push({ ...a, story: s.id, name: s.name })
        }
        if (s.id === FILL_STORY) fillFixtureCount = fills.length
        for (const a of fills) {
          fillCount += 1
          if (fillBad(a)) fillWrong.push({ ...a, story: s.id, name: s.name })
        }
      }
      if (scanned % 200 === 0) console.error(`… ${scanned}/${stories.length} 支掃完,累計觸發點 ${triggers}`)
    },
    stopWhen: () => instrumentFailures.length >= MAX_INSTRUMENT_FAILURES,
  })
  // selftest ②:覆蓋對照組 —— 清單裡抽幾則,把觸發點的 data-state 拿掉(探針的觸發點判定之一),量到的數必須變少,
  // 而且下方的覆蓋比對必須點名它們。只在 selftest 跑;抽的是清單裡的 story,不受 --limit 限制。
  if (SELFTEST) {
    browser = await launchBrowser()
    const page = await openPage(browser)
    const inv = readInventory()
    const sample = inv.ok ? Object.keys(inv.stories).sort().slice(0, COVERAGE_CONTROL_SAMPLES) : []
    for (const id of sample) {
      try {
        await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`, {
          settleFrames: SETTLE_FRAMES, notFound: server.notFound, navigationTimeoutMs: 30_000, timeoutMs: 30_000,
        })
        const intact = coveredCount(await page.evaluate(PROBE))
        await page.evaluate(() => { for (const inner of document.querySelectorAll('[data-avatar-size]')) inner.parentElement?.removeAttribute('data-state') })
        const broken = coveredCount(await page.evaluate(PROBE))
        coverageControl.push({ story: id, recorded: inv.stories[id], intact, broken })
      } catch (error) {
        instrumentFailures.push({ story: id, message: `${INSTRUMENT_FAIL_MARKER}:${id} 覆蓋對照組開不起來:${String(error?.message || error).split('\n')[0]}` })
      }
    }
  }
} finally {
  await browser?.close()
  await server.stop() // `close` 不存在於這個 helper,寫成 close?.() 會靜靜地不關(2026-09-18)
}

console.log(`\n掃描 ${scanned} 支 story(不抽樣),儀器失效(沒量到)${instrumentFailures.length} 支`)
console.log(`hover card 觸發點的 Avatar:${triggers} 個(另有 ${bufferedTriggers} 個在虛擬捲動的預掛列,外框照量、不算進覆蓋數)`)
console.log(`外框被拉大(最外層 ≠ 可見圓):${stretched.length} 個`)
for (const s of stretched) {
  console.log(`  ✗ ${s.story} :: ${s.name} — 外框 ${s.rootW}x${s.rootH} vs 可見 ${s.innerW}x${s.innerH}(dx=${s.dx} dy=${s.dy});父層 ${s.parent}`)
}
if (stretched.length) {
  console.log('\n修法見 avatar.spec.md「外框 = 可見圓」:固定尺寸模式的最外層要鎖寬,不能只靠 shrink-0。')
}
console.log(`size="fill" 的 Avatar:${fillCount} 個(夾具 ${FILL_STORY} ${fillFixtureCount ?? '這一趟沒掃到'}),沒填滿父容器 ${fillWrong.length} 個`)
for (const s of fillWrong) {
  console.log(`  ✗ ${s.story} :: ${s.name} — fill 最外層 ${s.rootW}x${s.rootH} vs 父容器內容盒 ${s.parentW}x${s.parentH},可見 ${s.innerW}x${s.innerH}(avatar.spec.md「兩種模式」fill = 填滿父容器)`)
}
// 儀器失效優先於任何裁決(兩種跑法都一樣):沒量到的 story 不得被讀成「外框都對」,也不得被讀成「對照組抓到了」
if (instrumentFailures.length) {
  console.error(`\n✗ 儀器失效:${instrumentFailures.length} 支 story 沒量到 —— 這不是產品裁決(元件不一定有問題),但這一趟不能算通過:`)
  for (const f of instrumentFailures) console.error(`  - ${f.message}`)
  if (instrumentFailures.length >= MAX_INSTRUMENT_FAILURES) console.error(`  已達 ${MAX_INSTRUMENT_FAILURES} 支,停止掃描(還有 ${stories.length - scanned} 支沒掃)—— 建置很可能整體壞了`)
  const missing = [...new Set(server.notFound)]
  if (missing.length) console.error(`  同源 404 帳本:${missing.join(', ')}`)
  process.exit(1)
}
// `--selftest` 的退出碼**是反過來的**(對齊本 repo 其他閘的 selftest 慣例,例如 overlay-detached-anchor):
// 它問的是「偵測器會不會紅」,所以抓到注入的對照組 = 0(量具有效),沒抓到 = 1(量具失效)。
// 2026-09-16 錨:一開始沿用正常判定的退出碼,`gate && gate --selftest` 於是在對照組被抓到時整條判失敗。
if (SELFTEST) {
  console.log(stretched.length
    ? '✓ selftest ①:注入被拉寬的外框後偵測器判紅,量具有效'
    : '✗ selftest ①:注入被拉寬的外框卻沒被抓到 —— 偵測失效')
  const inv = readInventory()
  let coverageOk = false
  if (!inv.ok) {
    console.log(`✗ selftest ②:${inv.why}`)
  } else if (!coverageControl.length) {
    console.log('✗ selftest ②:覆蓋對照組一則都沒量到 —— 對照組沒有作用')
  } else {
    const measuredBroken = Object.fromEntries(coverageControl.map((c) => [c.story, c.broken]))
    const ids = new Set(coverageControl.map((c) => c.story))
    const { fewer } = compareCoverage(Object.fromEntries(coverageControl.map((c) => [c.story, c.recorded])), measuredBroken, { scannedIds: ids, buildIds })
    const named = new Set(fewer.map((f) => f.story))
    const effective = coverageControl.filter((c) => c.broken < c.intact)
    for (const c of coverageControl) {
      console.log(`  ② ${c.story}:清單記 ${c.recorded},原樣量到 ${c.intact},拿掉 data-state 後 ${c.broken} → ${named.has(c.story) ? '覆蓋比對點名 ✓' : '覆蓋比對沒點名 ✗'}`)
    }
    if (!effective.length) console.log('✗ selftest ②:破壞沒有讓任何一則真的少量 —— 對照組沒有作用')
    coverageOk = effective.length > 0 && coverageControl.every((c) => named.has(c.story))
    console.log(coverageOk ? '✓ selftest ②:覆蓋清單少量時點得出是哪一則,量具有效' : '✗ selftest ②:覆蓋清單少量卻沒被點名 —— 覆蓋比對失效')
  }
  process.exit(stretched.length && coverageOk ? 0 : 1)
}

// --write-inventory:全掃、0 拉大、0 儀器失效才寫(上面儀器失效已先 exit 1);CI 永不寫
if (WRITE_INVENTORY) {
  if (process.env.CI) { console.log('✗ CI 不准寫覆蓋清單(--write-inventory 只在本機,寫完隨 PR 送審)'); process.exit(1) }
  if (LIMIT) { console.log('✗ --write-inventory 要全掃,不能配 --limit'); process.exit(1) }
  if (stretched.length) { console.log('✗ 這一趟有外框被拉大,拒寫覆蓋清單(先修)'); process.exit(1) }
  const old = readInventory()
  const sorted = Object.fromEntries(Object.entries(perStory).sort(([a], [b]) => a.localeCompare(b)))
  writeFileSync(INVENTORY, JSON.stringify({
    note: 'avatar-anchor-box-invariant 的覆蓋清單:每則 story 量到幾個 hover card 觸發點的 Avatar(虛擬捲動表格在捲動視窗外的預掛列不算)。只准由本閘 --write-inventory 全掃重寫;少量就紅。',
    generatedBy: 'node scripts/gates/browser/avatar-anchor-box-invariant.mjs --write-inventory',
    storyCount: Object.keys(sorted).length,
    triggerCount: triggers,
    stories: sorted,
  }, null, 2) + '\n')
  if (old.ok) {
    const { fewer } = compareCoverage(old.stories, sorted, { scannedIds, buildIds })
    for (const f of fewer) console.log(`  ! 重寫讓記數變少:${f.story} ${f.recorded} → ${f.measured}`)
  }
  console.log(`已寫覆蓋清單:${Object.keys(sorted).length} 則 story、${triggers} 個觸發點`)
  process.exit(0)
}

// 覆蓋比對(取代原本「0 個才紅」的地板;--limit 跑法只比這次掃到的那幾則)
{
  const inv = readInventory()
  if (!inv.ok) {
    console.log(`\n✗ 覆蓋清單:${inv.why} —— 這一趟沒有覆蓋基準,不能當綠燈`)
    process.exit(1)
  }
  const { missing, fewer, more } = compareCoverage(inv.stories, perStory, { scannedIds, buildIds })
  const recordedTotal = Object.values(inv.stories).reduce((a, b) => a + b, 0)
  console.log(`覆蓋清單:記 ${Object.keys(inv.stories).length} 則 / ${recordedTotal} 個觸發點${LIMIT ? `(--limit=${LIMIT},只比這次掃到的)` : ''}`)
  for (const m of more) console.log(`  · 清單還沒記:${m.story} 記 ${m.recorded},這次 ${m.measured}`)
  if (missing.length || fewer.length) {
    for (const m of missing) console.log(`  ✗ 清單裡的 story 不在建置裡:${m.story}(記 ${m.recorded})`)
    for (const f of fewer) console.log(`  ✗ 少量:${f.story} 清單記 ${f.recorded} 個,這次量到 ${f.measured} 個 —— 觸發點被探針漏掉或 story 改了;真的少了就跑 --write-inventory 並在 PR 說明`)
    process.exit(1)
  }
}
// 空綠地板(2026-09-18 加):一個觸發點都沒量到 = 這支什麼都沒驗,那個綠燈是零證據(M32)。
// **只擋「完整掃描」那一種跑法**:
//   - `--selftest` 不擋(它跑 `--limit=1`,本來就只要注入的那一支);
//   - `--limit=N` 不擋 —— meta-test `scripts/tests/gates/browser/test-avatar-anchor-box-invariant.mjs` 的 baseline 刻意只跑 60 支
//     來驗「偵測力」,前 60 支裡本來就沒有 hover card 觸發點。第一版沒排除它,當場把那支 meta-test 弄紅了。
// 實測基準:全庫不抽樣掃 1035 支 story 會量到 **418 個** hover card 觸發點,離 0 很遠;
// 真的掉到 0 就是探針或 build 壞了,不是「DS 裡沒有這種 Avatar 了」。
// 這條分支確實會紅:加上 `!LIMIT` 之前跑 `--limit=40`(那個範圍內剛好 0 個觸發點)實測 exit 1。
if (!LIMIT && triggers === 0) {
  console.log('\n✗ 一個 hover card 觸發點的 Avatar 都沒量到 —— 探針或 build 壞了,這支等於沒跑,不能當綠燈')
  process.exit(1)
}
// fill 那一格的地板:完整掃描(或這一趟有掃到夾具)時,夾具至少要量到 FILL_FLOOR 顆,否則這一格等於沒驗
if ((!LIMIT || fillFixtureCount !== null) && (fillFixtureCount ?? 0) < FILL_FLOOR) {
  console.log(`\n✗ fill 夾具 ${FILL_STORY} 只量到 ${fillFixtureCount ?? 0} 顆(要 ≥ ${FILL_FLOOR})—— 探針或夾具壞了,fill 那一格等於沒驗`)
  process.exit(1)
}
process.exit(stretched.length || fillWrong.length ? 1 : 0)
