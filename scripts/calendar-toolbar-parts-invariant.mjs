#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: Calendar 工具列拆成標準零件之後(BL-137,0.1.0-beta.158;calendar-parts.spec.md「工具列」),不傳 `toolbar` 的預設排法 = 拆之前的長相:
 *         TP1 工具列的直屬子項依序 = 〔nav(上一段 / 今天 / 下一段 三顆鈕)〕〔標題 h2〕〔檢視切換 role=group(views 幾項就幾顆)〕〔新事件鈕〕
 *             —— 這個順序與結構是拆零件前 calendar.tsx 工具列 JSX 的逐字形狀(842eb114),寫死在本閘、不從元件讀;
 *         TP2 用公開零件照文件的預設順序組起來(test-only「工具列零件組成預設排法」)與不傳 `toolbar`(「團隊行事曆:週檢視」)同一組資料:
 *             工具列 DOM(去掉每次產生的 id)逐字相同、每個子項的位置與大小相同(±0.5)—— 文件寫的預設排法就是真正的預設;
 *         TP3 幾何:子項之間 = 8(gap-2)、導覽區三顆鈕之間 = 8、第一顆鈕左緣 = 格子區左緣、最後一顆右緣 = 格子區右緣(標題撐開中間)、
 *             工具列高 = sm 控件高(--field-height-sm)。
 *   紅: --selftest 在預設那一則逐一造壞:改一處預設排法(新事件搬到檢視切換前面)、子項間距改 12、標題不再撐開 —— 各自點名的格必須紅。
 *   綠: 全部量到且照規格時 exit 0。開 story 走 lib/launch-browser.mjs openStory(等工具列與格陣出現);開不起來 = 儀器失效(exit 2)。
 *
 * Run: `node scripts/calendar-toolbar-parts-invariant.mjs [--selftest]`(讀 `<cwd>/storybook-static`)
 */
import { join } from 'node:path'
import { INSTRUMENT_FAIL_MARKER, launchBrowser, openStory, StoryRenderInstrumentError } from './lib/launch-browser.mjs'
import { startA11yStaticServer } from './lib/a11y-static-server.mjs'

const STATIC = join(process.cwd(), 'storybook-static')
const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
const report404 = () => { if (server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', ')) }
const SELFTEST = process.argv.includes('--selftest')

const STORY_DEFAULT = 'design-system-components-calendar-展示--team-week-view'
const STORY_COMPOSED = 'design-system-components-calendar-展示--toolbar-parts-default-composition'
const storyUrl = (id) => `${server.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`

/** 拆零件前(842eb114 calendar.tsx 工具列 JSX)的直屬子項形狀:週檢視、四種檢視全開、有「新事件」 */
const EXPECTED_SIGNATURE = [
  'NAV[aria-label=行事曆週導覽](BUTTON[aria-label=上一週],BUTTON{今天},BUTTON[aria-label=下一週])',
  'H2',
  'DIV[aria-label=檢視][role=group](BUTTON{日},BUTTON{週},BUTTON{月},BUTTON{議程})',
  'BUTTON{新事件}',
]

const MUTANTS = [
  { name: '改一處預設排法:新事件搬到檢視切換前面', expect: ['TP1', 'TP2'],
    dom: () => { const bar = document.querySelector('[data-calendar-toolbar]'); const create = bar?.lastElementChild; const group = bar?.querySelector(':scope > [role="group"]'); if (create && group) bar.insertBefore(create, group) } },
  { name: '子項間距改 12', expect: ['TP2', 'TP3-gap'],
    css: '[data-calendar-toolbar] { gap: 12px !important; }' },
  { name: '標題不再撐開(右邊的零件沒有靠右)', expect: ['TP2', 'TP3-edge'],
    css: '[data-calendar-toolbar] > h2 { flex: none !important; }' },
]

/** 讀工具列:直屬子項的形狀、正規化後的 DOM、每個子項的位置,與格子區兩緣 */
const readToolbar = () => {
  const bar = document.querySelector('[data-calendar-toolbar]')
  const region = bar?.nextElementSibling
  if (!bar || !region) return null
  const label = (el) => {
    const attrs = ['aria-label', 'role'].filter((a) => el.hasAttribute(a) && !(a === 'role' && el.tagName === 'BUTTON')).map((a) => `[${a}=${el.getAttribute(a)}]`).join('')
    const text = el.tagName === 'BUTTON' && !el.getAttribute('aria-label') ? `{${el.textContent?.trim()}}` : ''
    return `${el.tagName}${attrs}${text}`
  }
  const signature = [...bar.children].map((child) => {
    if (child.tagName === 'NAV' || child.getAttribute('role') === 'group') {
      const kids = [...child.querySelectorAll('button')].map(label).join(',')
      return `${label(child)}(${kids})`
    }
    return child.tagName === 'H2' ? 'H2' : label(child)
  })
  // 去掉每次掛載都不同的 id 與指向它們的屬性(useId),其餘逐字比
  const html = bar.outerHTML.replace(/\s(id|for|aria-controls|aria-describedby|aria-labelledby)="[^"]*"/g, '')
  const rect = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, width: r.width, height: r.height } }
  const children = [...bar.children].map(rect)
  const navButtons = [...(bar.querySelector(':scope > nav')?.querySelectorAll('button') ?? [])].map(rect)
  const probe = document.createElement('div')
  probe.style.height = 'var(--field-height-sm)'
  bar.appendChild(probe)
  const sm = probe.getBoundingClientRect().height
  probe.remove()
  return { signature, html, children, navButtons, bar: rect(bar), region: rect(region), sm }
}

async function measure(page, id, mutant) {
  await openStory(page, storyUrl(id), {
    waitFor: () => !!document.querySelector('[data-calendar-toolbar] [role="group"]') && !!document.querySelector('[role="grid"]'),
    settleFrames: 5, notFound: server.notFound,
  })
  if (mutant?.css) await page.addStyleTag({ content: mutant.css })
  if (mutant?.dom) await page.evaluate(mutant.dom)
  if (mutant) await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  return page.evaluate(readToolbar)
}

const near = (a, b) => Math.abs(a - b) <= 0.5

async function runOnce(page, mutant) {
  const results = []
  const check = (id, ok, detail = '') => results.push({ id, ok: Boolean(ok), detail })
  {
    const def = await measure(page, STORY_DEFAULT, mutant)
    const composed = await measure(page, STORY_COMPOSED, null)
    if (!def || !composed) throw new StoryRenderInstrumentError({ storyId: def ? STORY_COMPOSED : STORY_DEFAULT, kind: 'probe', reason: `量不到工具列或格子區(預設 ${Boolean(def)}、零件組 ${Boolean(composed)})` })
    check('TP1 預設排法 = 拆零件前的形狀', JSON.stringify(def.signature) === JSON.stringify(EXPECTED_SIGNATURE), `實得 ${def.signature.join(' · ')}`)
    check('TP2 零件組的預設排法 DOM 與不傳 toolbar 逐字相同', def.html === composed.html, def.html === composed.html ? '' : `長度 ${def.html.length} / ${composed.html.length}`)
    const samePlace = def.children.length === composed.children.length && def.children.every((c, i) => ['left', 'right', 'top', 'width', 'height'].every((k) => near(c[k], composed.children[i][k])))
    check('TP2 零件組的每個子項位置與大小相同', samePlace, samePlace ? '' : `預設 ${JSON.stringify(def.children.map((c) => [c.left, c.width]))} / 零件組 ${JSON.stringify(composed.children.map((c) => [c.left, c.width]))}`)
    const gaps = def.children.slice(1).map((c, i) => c.left - def.children[i].right)
    const navGaps = def.navButtons.slice(1).map((c, i) => c.left - def.navButtons[i].right)
    check('TP3-gap 子項之間 = 8、導覽區三顆鈕之間 = 8', gaps.length > 0 && gaps.every((g) => near(g, 8)) && navGaps.length === 2 && navGaps.every((g) => near(g, 8)), `子項 ${gaps.map((g) => g.toFixed(2)).join(', ')};導覽 ${navGaps.map((g) => g.toFixed(2)).join(', ')}`)
    const first = def.children[0]
    const last = def.children[def.children.length - 1]
    check('TP3-edge 第一顆左緣 = 格子區左緣、最後一顆右緣 = 格子區右緣', near(first.left, def.region.left) && near(last.right, def.region.right), `左 ${first.left} / ${def.region.left};右 ${last.right} / ${def.region.right}`)
    check('TP3-height 工具列高 = sm 控件高', near(def.bar.height, def.sm), `${def.bar.height} / ${def.sm}`)
  }
  return results
}

let instrumentFailure = null
let fail = 0
let missed = 0
try {
  const browser = await launchBrowser()
  try {
    // 沙箱參數(--single-process)下一個 browser 只能開一個 context:整支只開一頁,每一趟換 story 時導覽(注入的樣式 / 監聽隨導覽清掉)
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
    const base = await runOnce(page, null)
    for (const r of base) console.log(`${r.ok ? '✓' : '✗'} ${r.id}${r.detail ? ` | ${r.detail}` : ''}`)
    fail = base.filter((r) => !r.ok).length
    if (SELFTEST) {
      if (fail) console.log(`\n✗ selftest 前提:現行原始碼本身就有 ${fail} 格紅,對照組沒有意義`)
      else {
        for (const mutant of MUTANTS) {
          const res = await runOnce(page, mutant)
          const red = res.filter((r) => !r.ok).map((r) => r.id)
          const caught = mutant.expect.every((prefix) => red.some((id) => id.startsWith(prefix)))
          console.log(`${caught ? '✓' : '✗'} 對照組「${mutant.name}」${caught ? `點名 ${mutant.expect.join(' / ')}` : `沒有全部點名(應紅 ${mutant.expect.join(' / ')},實紅 ${red.join(' / ') || '無'})`}`)
          if (!caught) missed++
        }
      }
    }
  } finally {
    await browser.close()
  }
} catch (error) {
  if (!(error instanceof StoryRenderInstrumentError)) { report404(); throw error }
  instrumentFailure = error
} finally {
  await server.stop()
}

if (instrumentFailure) {
  console.error(`✗ ${INSTRUMENT_FAIL_MARKER} ${instrumentFailure.message}`)
  report404()
  process.exit(2)
}
if (SELFTEST) {
  if (fail || missed) { console.log(`\n✗ selftest:${fail ? '現行原始碼有紅格' : `${missed} 個對照組沒被抓到`}`); process.exit(1) }
  console.log(`\n✓ selftest:${MUTANTS.length} 個對照組都被指定的格抓到`)
  process.exit(0)
}
console.log(fail ? `\n✗ ${fail} 格未通過` : '\n✓ 全部通過')
if (fail) report404()
process.exit(fail ? 1 : 0)
