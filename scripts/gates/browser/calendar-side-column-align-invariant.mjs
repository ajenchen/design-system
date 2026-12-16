#!/usr/bin/env node
// @implements packages/design-system/src/components/Calendar/calendar-parts.spec.md#導覽小月曆 「**左欄的第一列與右邊工具列同一條中線;第一列是小月曆就對齊它的年月列**(兩種密度都成立)」 sha:70d69c8ebda4
// @implements-reviewed 2026-12-10: 本段只把命名表那一列的「`CalendarNavigation`(‹ 今天 ›)」改成「`CalendarNavigation`(今天 ‹ ›)」(0.1.0-beta.162 預設工具列「今天」移到 ‹ 左邊,user 2026-12-10 要求);本檔判的是左欄第一列與工具列的中線對齊,與按鈕順序無關,判定不變
// @implements-reviewed 2026-12-17: 0.1.0-beta.168 BL-599 把第一行中線原則收成 element-anatomy.spec.md 一份正本;本段原句不動,只在頂部對齊那一格的第一句後多一句指向正本與本元件的錨線值:「同一條原則的正本 = `../../patterns/element-anatomy/element-anatomy.spec.md`」「第一行中線」;本檔宣告實作的句子一字未改,判定不用改(本檔逐字引用的那句未改)
/**
 * @gate-contract
 *   保證: 行事曆頁「左欄小月曆 + 右邊行事曆」並排時(2026-12-04 D15 乙;calendar-parts.spec.md「導覽小月曆」頂部對齊列),兩種密度(md / lg)都量
 *         範例「側欄:導覽小月曆與來源」:
 *         SC1 左欄第一列(小月曆年月那一排)的中線 = 右邊工具列的中線(±0.5);
 *         SC2 左欄的直線(border-right)從頁首底緣開始 = 左欄頂 = 頁首底(主區頂),中間不斷開;
 *         SC3 左欄頂到年月那一排上緣的讓出量 = 規格公式(tight + sm/2 − 小月曆內距 − xs/2;標準 2 / 寬鬆 8,用 token 量,不寫死)。
 *   紅: --selftest 逐一造壞(各自點名的格必須紅):左欄上方讓出量拿掉、左欄被主區上方內距往下推 12。
 *   綠: 全部量到且照規格時 exit 0。開 story 走 lib/launch-browser.mjs openStory(等工具列與小月曆出現);量不到 = 儀器失效(exit 2)。
 *
 * Run: `node scripts/gates/browser/calendar-side-column-align-invariant.mjs [--selftest]`(讀 `<cwd>/storybook-static`)
 */
import { join } from 'node:path'
import { INSTRUMENT_FAIL_MARKER, launchBrowser, openStory, StoryRenderInstrumentError } from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'

const SELFTEST = process.argv.includes('--selftest')
const STORY = 'design-system-components-calendar-展示--sidebar-date-navigator-and-sources'

const MUTANTS = [
  { name: '左欄上方讓出量拿掉', expect: ['SC1', 'SC3'], css: '[data-calendar-side-column] { padding-top: 0 !important; }' },
  { name: '左欄被往下推 12(直線沒接上頁首)', expect: ['SC1', 'SC2'], css: '[data-calendar-side-column] { margin-top: 12px !important; }' },
]

const read = () => {
  const column = document.querySelector('[data-calendar-side-column]')
  const toolbar = document.querySelector('[data-calendar-toolbar]')
  const main = document.querySelector('main#app-shell-main')
  const label = column?.querySelector('[role="grid"]')?.parentElement?.querySelector('[role="status"]')
  const caption = label?.parentElement
  const month = column?.querySelector('[role="grid"]')?.parentElement
  if (!column || !toolbar || !main || !caption || !month) return null
  const R = (el) => el.getBoundingClientRect()
  const tokenPx = (expr, el = column) => { const p = document.createElement('div'); p.style.cssText = `position:absolute;height:${expr}`; el.appendChild(p); const v = p.getBoundingClientRect().height; p.remove(); return v }
  const tb = R(toolbar)
  const cap = R(caption)
  return {
    toolbarMid: (tb.top + tb.bottom) / 2,
    captionMid: (cap.top + cap.bottom) / 2,
    captionTop: cap.top,
    columnTop: R(column).top,
    borderRight: parseFloat(getComputedStyle(column).borderRightWidth),
    mainTop: R(main).top,
    // 規格公式的各項(用 token 量;小月曆內距 = 月曆那一格的 padding-top)
    tight: tokenPx('var(--layout-space-tight)'), sm: tokenPx('var(--field-height-sm)'), xs: tokenPx('var(--field-height-xs)'),
    monthPad: parseFloat(getComputedStyle(month).paddingTop),
    inset: parseFloat(getComputedStyle(column).paddingTop),
  }
}

const near = (a, b) => Math.abs(a - b) <= 0.5

export function judge(m, density) {
  const results = []
  const check = (id, ok, detail = '') => results.push({ id: `${id}@${density}`, ok: Boolean(ok), detail })
  check('SC1 左欄年月列中線 = 工具列中線', near(m.captionMid, m.toolbarMid), `年月 ${m.captionMid.toFixed(2)} / 工具列 ${m.toolbarMid.toFixed(2)}`)
  check('SC2 左欄直線頂 = 頁首底', m.borderRight > 0 && near(m.columnTop, m.mainTop), `左欄頂 ${m.columnTop.toFixed(2)} / 主區頂(頁首底)${m.mainTop.toFixed(2)};直線 ${m.borderRight}px`)
  const want = m.tight + m.sm / 2 - m.monthPad - m.xs / 2
  check('SC3 讓出量 = tight + sm/2 − 小月曆內距 − xs/2', near(m.inset, want) && near(m.captionTop - m.columnTop, m.inset + m.monthPad), `讓出 ${m.inset} / 規格 ${want}(tight ${m.tight}、sm ${m.sm}、內距 ${m.monthPad}、xs ${m.xs})`)
  return results
}

async function main() {
  const server = await startA11yStaticServer({ rootDirectory: join(process.cwd(), 'storybook-static'), defaultFile: 'iframe.html' })
  const report404 = () => { if (server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', ')) }
  const url = `${server.origin}/iframe.html?id=${encodeURIComponent(STORY)}&viewMode=story`
  async function runOnce(page, mutant) {
    const results = []
    for (const density of ['md', 'lg']) {
      await openStory(page, url, {
        waitFor: () => !!document.querySelector('[data-calendar-side-column] [role="grid"]') && !!document.querySelector('[data-calendar-toolbar]'),
        settleFrames: 5, notFound: server.notFound,
        beforeSettle: async (p) => { await p.evaluate((d) => document.documentElement.setAttribute('data-density', d), density) },
      })
      if (mutant?.css) await page.addStyleTag({ content: mutant.css })
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      const m = await page.evaluate(read)
      if (!m) throw new StoryRenderInstrumentError({ storyId: STORY, kind: 'probe', reason: `量不到左欄 / 工具列 / 主區(${density})` })
      results.push(...judge(m, density))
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
        if (fail) console.log(`\n✗ selftest 前提:現行原始碼本身就有 ${fail} 格紅,對照組沒有意義`)
        else {
          for (const mutant of MUTANTS) {
            const red = (await runOnce(page, mutant)).filter((r) => !r.ok).map((r) => r.id)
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
}

await main()
