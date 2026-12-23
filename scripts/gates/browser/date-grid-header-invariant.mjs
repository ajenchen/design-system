#!/usr/bin/env node
// @font-independent: Range 只取標題第一個字上下的中線(核對字真的在那一行上,容差 3px),不量寬度,不依賴中文字寬(BL-276;判準見 scripts/lib/cjk-font-probe.mjs 檔頭)
/**
 * @implements packages/design-system/src/components/DateGrid/date-grid.spec.md#Nav button canonical 「年月標題**靠左**(左緣 = 第一欄日期格左緣);‹ › **兩顆相鄰一起靠右**(右緣 = 最後一欄日期格右緣),兩顆之間 `gap-2`(8)。Tab 順序 = 看到的順序(標題 → ‹ → ›)。」
 * @gate-contract
 *   保證: DateGrid 月曆標頭的排法(2026-12-04 D16;date-grid.spec.md「Nav button canonical」標頭排法表),兩種密度(md / lg)都量:
 *         單月(「單日 — 生日 / 到期日」)——
 *         DH1 年月標題靠左:標題字的左緣 = 第一欄日期格左緣;
 *         DH2 ‹ › 兩顆相鄰一起靠右:兩顆同一列、之間 = 8(gap-2)、› 右緣 = 最後一欄日期格右緣、‹ 左緣在標題右邊(不疊);
 *         DH3 標題與兩顆鈕垂直置中在同一條中線;兩顆箭頭圖形的中線 = 標題第一行字的中線(容差 1px,row-suffix.spec.md「列後面的東西:三個位置」的第一行);
 *             標題的字真的畫在那一行上(字形框的中線離行盒的中線 ≤ 3px,跟 row-suffix-first-line 閘同一個值);
 *         DH4 Tab 順序 = 看到的順序:文件順序 標題 → ‹ → › → 第一顆日期鈕;‹ › 外層不是地標(沒有 role=navigation 的祖先);
 *             讀屏名稱 = 「上一個月」「下一個月」。
 *         多月並排(「範圍 — 分析時段 / 訂單範圍」,兩張)——
 *         DH5 ‹ 在第一張、在它的年月左邊;› 在最後一張、在它的年月右邊;每張年月在該張內容區置中(停下點:多月維持 2026-12-04 前的排法)。
 *   紅: --selftest 逐一造壞(各自點名的格在兩種密度都必須紅):單月標題改置中、‹ › 間距改 0、‹ › 外層不跟內距(貼最外緣)、‹ › 往下推 3px、
 *       箭頭圖形在鈕裡往下 3px、標題字在自己的框裡往下 3px、標題字離開自己那一行往下 4px(框沒動)、‹ › 搬到月曆格子後面(Tab 順序與看到的不同)、拿掉 › 的讀屏名稱、多月的 › 搬進第一張。
 *   綠: 全部量到且照規格時 exit 0。開 story 走 lib/launch-browser.mjs openStory(等格子出現);量不到、或密度沒有套上 = 儀器失效(exit 2)。
 *
 * Run: `node scripts/gates/browser/date-grid-header-invariant.mjs [--selftest]`(讀 `<cwd>/storybook-static`)
 */
import { join } from 'node:path'
import { INSTRUMENT_FAIL_MARKER, launchBrowser, openStory, requireFreshStorybookBuild, StoryRenderInstrumentError } from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'

const SELFTEST = process.argv.includes('--selftest')
const STORY_SINGLE = 'design-system-internal-dategrid-展示--single'
const STORY_MULTI = 'design-system-internal-dategrid-展示--range'

const DENSITIES = ['md', 'lg']
const MUTANTS = [
  { name: '單月標題改置中', expect: ['DH1'], css: '.justify-start:has(> [role="status"]) { justify-content: center !important; }' },
  { name: '‹ › 間距改 0', expect: ['DH2'], css: 'nav[role="none"] { gap: 0 !important; }' },
  { name: '‹ › 外層不跟內距(貼月曆最外緣)', expect: ['DH2'], css: 'nav[role="none"] { right: 0 !important; }' },
  { name: '‹ › 往下推 3px(跟標題不同一條中線)', expect: ['DH3'], css: 'nav[role="none"] { transform: translateY(3px) !important; }' },
  { name: '箭頭圖形在鈕裡往下 3px(鈕本身沒動)', expect: ['DH3'], css: 'nav[role="none"] button svg { transform: translateY(3px) !important; }' },
  { name: '標題字在自己的框裡往下 3px(框的中線沒動)', expect: ['DH3'], css: '[role="status"] { padding-top: 6px !important; }' },
  { name: '標題字離開自己那一行往下 4px(框、行高、內距都沒動)', expect: ['DH3'],
    dom: () => { const label = document.querySelector('[role="status"]'); const text = document.createElement('span'); text.style.cssText = 'position: relative; top: 4px'; text.append(...label.childNodes); label.append(text) } },
  { name: '拿掉 › 的讀屏名稱', expect: ['DH4'], dom: () => document.querySelector('button:has(svg.lucide-chevron-right)')?.removeAttribute('aria-label') },
  { name: '‹ › 搬到月曆格子後面(Tab 順序與看到的不同)', expect: ['DH4'],
    dom: () => { const nav = document.querySelector('nav[role="none"]'); const grid = document.querySelector('[role="grid"]'); if (nav && grid) grid.after(nav) } },
  { name: '多月的 › 搬進第一張', expect: ['DH5'], multi: true,
    dom: () => { const grids = [...document.querySelectorAll('[role="grid"]')]; const next = document.querySelector('button:has(svg.lucide-chevron-right)'); const first = grids[0]?.parentElement; if (next && first) first.prepend(next) } },
]

/** 在頁面裡量:每一張月曆的標題、第一 / 最後一欄格、‹ › 位置與文件順序 */
const readHeaders = () => {
  const grids = [...document.querySelectorAll('[role="grid"]')]
  if (grids.length === 0) return null
  const prev = document.querySelector('button:has(svg.lucide-chevron-left)')
  const next = document.querySelector('button:has(svg.lucide-chevron-right)')
  const R = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, mid: (r.top + r.bottom) / 2 } }
  /** 第一行字的中線(跟 row-suffix-first-line 閘同一個算法):line = 區塊盒的第一行(字直接放在置中的 flex 裡沒有自己的行盒,改用字形框);glyph = 第一個字的字形框 */
  const firstLine = (el) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    let text = walker.nextNode()
    while (text && !text.textContent.trim()) text = walker.nextNode()
    if (!text) return null
    let box = text.parentElement
    while (['inline', 'contents'].includes(getComputedStyle(box).display)) box = box.parentElement
    const cs = getComputedStyle(box), lineHeight = parseFloat(cs.lineHeight)
    const start = text.textContent.search(/\S/), range = document.createRange()
    range.setStart(text, start); range.setEnd(text, start + 1)
    const glyph = R(range).mid
    if (!Number.isFinite(lineHeight) || (text.parentElement === box && /flex|grid/.test(cs.display) && /center/.test(cs.alignItems))) return { line: glyph, glyph }
    return { line: box.getBoundingClientRect().top + parseFloat(cs.borderTopWidth) + parseFloat(cs.paddingTop) + lineHeight / 2, glyph }
  }
  const arrow = (button) => (button ? { ...R(button), icon: R(button.querySelector('svg')), name: button.getAttribute('aria-label') } : null)
  const months = grids.map((grid) => {
    const month = grid.parentElement
    const label = month.querySelector('[role="status"]')
    const caption = label?.parentElement
    const row = grid.querySelector('tbody tr')
    const cells = row ? [...row.querySelectorAll('td')] : []
    const cs = getComputedStyle(month)
    const box = month.getBoundingClientRect()
    return {
      label: label ? { ...R(label), ...firstLine(label) } : null, caption: caption ? R(caption) : null,
      firstCell: cells.length ? R(cells[0]) : null, lastCell: cells.length ? R(cells[cells.length - 1]) : null,
      content: { left: box.left + parseFloat(cs.paddingLeft), right: box.right - parseFloat(cs.paddingRight) },
      hasPrev: Boolean(prev && month.contains(prev)), hasNext: Boolean(next && month.contains(next)),
    }
  })
  const firstDay = grids[0].querySelector('td button')
  const before = (a, b) => Boolean(a && b && (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING))
  const firstLabel = grids[0].parentElement.querySelector('[role="status"]')
  return {
    density: document.documentElement.dataset.density ?? null,
    months,
    prev: arrow(prev), next: arrow(next),
    order: { labelBeforePrev: before(firstLabel, prev), prevBeforeNext: before(prev, next), nextBeforeFirstDay: before(next, firstDay) },
    landmark: Boolean(prev?.closest('nav:not([role="none"]), [role="navigation"]')),
  }
}

const near = (a, b) => Math.abs(a - b) <= 0.5
/** 箭頭圖形的中線 = 標題第一行字的中線;容差 1px(字形框與行盒的中線本來就差到 0.6)。圖形沒有尺寸 = 沒畫出來 */
const iconOnLine = (arrow, line) => arrow.icon.right > arrow.icon.left && arrow.icon.bottom > arrow.icon.top && Math.abs(arrow.icon.mid - line) <= 1
/** 字真的畫在算出來的那一行上:差超過 3px = 字離開了那一行(或那一行不在框頂,上面的算法不適用),這時拿 line 去比箭頭沒有意義 */
const textOnLine = (label) => Math.abs(label.line - label.glyph) <= 3

export function judgeSingle(m, density) {
  const results = []
  const check = (id, ok, detail = '') => results.push({ id: `${id}@${density}`, ok: Boolean(ok), detail })
  const mo = m.months[0]
  check('DH1 單月標題左緣 = 第一欄格左緣', mo.label && mo.firstCell && near(mo.label.left, mo.firstCell.left), `標題 ${mo.label?.left.toFixed(2)} / 格 ${mo.firstCell?.left.toFixed(2)}`)
  const gap = m.prev && m.next ? m.next.left - m.prev.right : NaN
  check('DH2 ‹ › 相鄰(8)、同一列、› 右緣 = 最後一欄格右緣、‹ 在標題右邊',
    m.prev && m.next && near(gap, 8) && near(m.prev.top, m.next.top) && near(m.next.right, mo.lastCell.right) && m.prev.left >= mo.label.right,
    `間距 ${gap.toFixed?.(2)};› 右 ${m.next?.right.toFixed(2)} / 格 ${mo.lastCell?.right.toFixed(2)};‹ 左 ${m.prev?.left.toFixed(2)} / 標題右 ${mo.label?.right.toFixed(2)}`)
  check('DH3 標題與 ‹ › 同一條中線,箭頭圖形對標題第一行字',
    m.prev && m.next && mo.label && near(m.prev.mid, mo.label.mid) && near(m.next.mid, mo.label.mid) && textOnLine(mo.label) && iconOnLine(m.prev, mo.label.line) && iconOnLine(m.next, mo.label.line),
    `標題 ${mo.label?.mid.toFixed(2)};‹ ${m.prev?.mid.toFixed(2)};› ${m.next?.mid.toFixed(2)};標題字 ${mo.label?.line?.toFixed(2)}(字形 ${mo.label?.glyph?.toFixed(2)});圖形 ‹ ${m.prev?.icon.mid.toFixed(2)}、› ${m.next?.icon.mid.toFixed(2)}`)
  check('DH4 Tab 順序 = 看到的順序、不是地標、讀屏名稱', m.order.labelBeforePrev && m.order.prevBeforeNext && m.order.nextBeforeFirstDay && !m.landmark && m.prev.name === '上一個月' && m.next.name === '下一個月',
    JSON.stringify({ ...m.order, landmark: m.landmark, names: [m.prev?.name, m.next?.name] }))
  return results
}

export function judgeMulti(m, density) {
  const results = []
  const check = (id, ok, detail = '') => results.push({ id: `${id}@${density}`, ok: Boolean(ok), detail })
  const first = m.months[0]
  const last = m.months[m.months.length - 1]
  const centered = m.months.every((mo) => mo.label && near((mo.label.left + mo.label.right) / 2, (mo.content.left + mo.content.right) / 2))
  check('DH5 多月 ‹ 在第一張左、› 在最後一張右、年月置中',
    m.months.length >= 2 && first.hasPrev && !first.hasNext && last.hasNext && !last.hasPrev && m.prev.right <= first.label.left && m.next.left >= last.label.right && centered,
    `${m.months.length} 張;‹ 在第一張 ${first.hasPrev}、› 在最後一張 ${last.hasNext};年月置中 ${centered}`)
  return results
}

async function main() {
  requireFreshStorybookBuild(join(process.cwd(), 'storybook-static'), ['packages/design-system/src/components/DateGrid/date-grid.tsx', 'packages/design-system/src/components/DateGrid/date-grid.stories.tsx'])
  const server = await startA11yStaticServer({ rootDirectory: join(process.cwd(), 'storybook-static'), defaultFile: 'iframe.html' })
  const report404 = () => { if (server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', ')) }
  const storyUrl = (id) => `${server.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`
  async function measure(page, id, density, mutant) {
    await openStory(page, storyUrl(id), {
      waitFor: () => !!document.querySelector('[role="grid"] td button'), settleFrames: 5, notFound: server.notFound,
      beforeSettle: async (p) => { await p.evaluate((d) => document.documentElement.setAttribute('data-density', d), density) },
    })
    if (mutant?.css) await page.addStyleTag({ content: mutant.css })
    if (mutant?.dom) await page.evaluate(mutant.dom)
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    const m = await page.evaluate(readHeaders)
    if (!m || !m.months.every((mo) => mo.label && mo.firstCell)) throw new StoryRenderInstrumentError({ storyId: id, kind: 'probe', reason: `量不到月曆標頭(${density})` })
    if (m.density !== density) throw new StoryRenderInstrumentError({ storyId: id, kind: 'probe', reason: `密度沒有套上(要 ${density},讀回 ${m.density})` })
    return m
  }
  async function runOnce(page, mutant) {
    const results = []
    for (const density of DENSITIES) {
      if (!mutant || !mutant.multi) results.push(...judgeSingle(await measure(page, STORY_SINGLE, density, mutant), density))
      if (!mutant || mutant.multi) results.push(...judgeMulti(await measure(page, STORY_MULTI, density, mutant), density))
    }
    return results
  }

  let instrumentFailure = null
  let fail = 0
  let missed = 0
  try {
    const browser = await launchBrowser()
    try {
      const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
      const base = await runOnce(page, null)
      for (const r of base) console.log(`${r.ok ? '✓' : '✗'} ${r.id}${r.detail ? ` | ${r.detail}` : ''}`)
      fail = base.filter((r) => !r.ok).length
      if (SELFTEST) {
        if (fail) console.log(`\n✗ 現行原始碼(selftest 基準 = 一趟完整判定)有 ${fail} 格紅 —— 這是產品裁決;對照組不跑`)
        else {
          for (const mutant of MUTANTS) {
            const red = (await runOnce(page, mutant)).filter((r) => !r.ok).map((r) => r.id)
            const caught = mutant.expect.every((prefix) => DENSITIES.every((d) => red.some((id) => id.startsWith(prefix) && id.endsWith(`@${d}`))))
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
}

await main()
