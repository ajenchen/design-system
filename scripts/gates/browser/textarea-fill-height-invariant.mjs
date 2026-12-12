#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/Textarea/textarea.spec.md#Rows / 高度控制 「**`height="fill"`(撐滿;2026-12-01 BL-154 甲)**:放在 flex 直欄裡時,框長到撐滿那一欄剩下的高度。」 sha:fa5e201463d0
 * @gate-contract
 *   保證: Textarea `height="fill"`(textarea.spec.md「Rows / 高度控制」;2026-12-01 BL-154 甲,user 2026-12-01「…然後決策頁其他的部分照你建議」=
 *         研究建議甲「Textarea 加 height="fill"」)在 `height="fill"` 對話框裡、主體寫 flex flex-col 時(批次匯入成員:上面角色、下面名單框):
 *         F1 視窗 1280×900:框頂 = 標籤下緣 + 4(Field 欄內 gap-1)、框底 = 主體可視底 − 主體底部內距(容差 1px)、框比 rows 行高(真的長了)、主體不捲
 *         F2 開字數計數:計數那一行在框下 4px,那一行的底 = 主體可視底 − 底部內距(框撐到計數行上緣)
 *         F3 兩個欄位包在 FieldGroup 裡:同 F1(FieldGroup 跟著長高)
 *         F4 水平排(標籤在左):框底 = 主體可視底 − 底部內距;標籤仍靠上(標籤頂 = 欄位頂)
 *         F5 視窗 1280×360:框高 = rows 行的高(縮到最少行數就停,= 框的 min-height),主體可捲;捲到底時框底 = 主體可視底 − 底部內距
 *         F6 撐滿時沒有右下角拖拉手把(computed resize = none)
 *         期望值全從同一頁量(主體捲動區的可視框、版面容器 [data-layout-body] 的 padding-bottom、框的 computed min-height),不讀元件常數(M32)。
 *   紅: 任一格不符。`--selftest` 在同一份夾具的打包檔上做七種破法,各自必須讓指定的格紅、而且破法真的套上了(改寫數 ≥ 1):
 *       N1 Field 的根不長高 → F1 紅;N2 控件那一層不長高 → F1 紅;N3 框的最矮改成 0(常見的 flex-1 min-h-0 寫法)→ F5 紅;
 *       N4 拖拉手把沒關 → F6 紅;N5 框自己不長高 → F1 紅;N6 FieldGroup 不跟著長高 → F3 紅;N7 水平排右欄不撐高 → F4 紅。
 *       任一種沒改寫到 / 改寫了卻沒紅 = 儀器失效,exit 1。
 *       夾具打包失敗、找不到建置 CSS、頁面沒渲染出對話框 = INSTRUMENT-FAIL(exit 1),不是通過也不是產品裁決;沒有 storybook 建置 = MISSING-BUILD(exit 2)。
 *   綠: 全部格相符。夾具每次從這次 checkout 的原始碼重新打包(lib/storybook-css-fixture.mjs),樣式取指定建置的 preview CSS;
 *       開頁以「對話框本身出現 + 版面連續靜止」為準(openStory),關掉動畫(prefers-reduced-motion)量穩態,不靠固定睡眠。
 *   註: 夾具 = scripts/test-fixtures/textarea-fill-height/fixture.tsx(參數走網址;為什麼不是 story 寫在夾具檔頭)。
 *
 *   node scripts/gates/browser/textarea-fill-height-invariant.mjs [--build=<storybook 建置目錄>] [--selftest]
 */
import { dirname, isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip, openStory, requireStorybookBuild, StoryRenderInstrumentError } from '../../lib/launch-browser.mjs'
import { FixtureInstrumentError, startStorybookCssFixture } from '../../lib/storybook-css-fixture.mjs'
import { printSelftestLine } from '../../lib/gate-selftest-meta.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const SELFTEST = process.argv.includes('--selftest')
const buildArg = process.argv.find((a) => a.startsWith('--build='))?.slice('--build='.length)
const STATIC = buildArg ? (isAbsolute(buildArg) ? buildArg : join(process.cwd(), buildArg)) : join(REPO, 'storybook-static')
const FIXTURE_SOURCE = 'scripts/test-fixtures/textarea-fill-height/fixture.tsx'
const TALL = [1280, 900]
const SHORT = [1280, 360]
const TOL = 1

/** 每一格:視窗、夾具網址參數、要量什麼 */
const CASES = [
  { id: 'F1', vp: TALL, q: {}, what: '框從標籤下方長到主體可視底 − 底部內距、主體不捲', check: 'fill' },
  { id: 'F2', vp: TALL, q: { count: '1' }, what: '開計數:框撐到計數行上緣(框下 4px),計數行底 = 主體可視底 − 底部內距', check: 'count' },
  { id: 'F3', vp: TALL, q: { group: '1' }, what: '包在 FieldGroup 裡:同 F1', check: 'fill' },
  { id: 'F4', vp: TALL, q: { layout: 'horizontal' }, what: '水平排:框底 = 主體可視底 − 底部內距、標籤靠上', check: 'horizontal' },
  { id: 'F5', vp: SHORT, q: {}, what: '視窗變矮:框縮到 rows 行就停、主體可捲、捲到底框底 = 可視底 − 底部內距', check: 'short' },
  { id: 'F6', vp: TALL, q: {}, what: '撐滿時沒有拖拉手把(resize: none)', check: 'resize' },
]

/** 對照組:同一份夾具打包檔上的破法(esbuild 沒壓縮的輸出;撞名加數字尾碼,所以容許 \d*) */
const MUTATIONS = [
  { name: 'N1', what: 'Field 的根不長高', re: /fillsHeight\d* && "grow", (className\d*)\)/g, to: '$1)', mustFail: ['F1'] },
  { name: 'N2', what: '控件那一層不長高', re: /fillsHeight\d* && "grow flex-col items-stretch"/g, to: 'false', mustFail: ['F1'] },
  { name: 'N3', what: '框的最矮改成 0(flex-1 min-h-0 的寫法)', re: /\{ minHeight: rowsHeight\d*\(rows\d*\) \}/g, to: '{ minHeight: 0 }', mustFail: ['F5'] },
  { name: 'N4', what: '拖拉手把沒關', re: /"grow resize-none"/g, to: '"grow"', mustFail: ['F6'] },
  { name: 'N5', what: '框自己不長高', re: /"grow resize-none"/g, to: '"resize-none"', mustFail: ['F1'] },
  { name: 'N6', what: 'FieldGroup 不跟著長高', re: /("flex flex-col min-w-0 gap-\[var\(--layout-space-loose\)\]", )fillsHeight\d* && "grow", /g, to: '$1', mustFail: ['F3'] },
  { name: 'N7', what: '水平排右欄不撐高', re: /fillsHeight\d* && "self-stretch"/g, to: 'false', mustFail: ['F4'] },
]

requireStorybookBuild(join(STATIC, 'index.json'))

let fx
try {
  fx = await startStorybookCssFixture(STATIC, { source: FIXTURE_SOURCE, label: 'Textarea 撐滿夾具', title: 'Textarea 撐滿夾具' })
} catch (error) {
  if (!(error instanceof FixtureInstrumentError)) throw error
  console.error(`✗ ${INSTRUMENT_FAIL_MARKER} ${error.message}(${FIXTURE_SOURCE})`)
  process.exit(1)
}
const browser = await launchBrowserOrSkip({}, { cleanup: () => fx.stop() })
const urlOf = (q) => `${fx.url}?${new URLSearchParams(q).toString()}`
const near = (a, b) => a != null && b != null && Math.abs(a - b) <= TOL
const fmt = (n) => (n == null ? 'null' : Math.round(n * 100) / 100)

// 整支閘只開一個分頁:沙箱參數 --single-process 下關掉最後一個分頁會連瀏覽器一起收掉(同 dialog-width-invariant)。各輪之間換路由攔截,不換分頁。
const page = await browser.newPage({ viewport: { width: TALL[0], height: TALL[1] }, reducedMotion: 'reduce' })

/** 此刻的幾何(全部相對於視窗);找不到要量的東西回 null */
const measure = () => page.evaluate(() => {
  const control = document.querySelector('textarea[data-tf="control"]')
  const field = document.querySelector('[data-tf="field"]')
  const viewport = document.querySelector('#tf-dialog [data-dialog-body] [data-radix-scroll-area-viewport]')
  const layoutBody = document.querySelector('#tf-dialog [data-layout-body]')
  if (!control || !field || !viewport || !layoutBody) return null
  const label = field.querySelector('[data-field-slot="label"]')
  const row = field.querySelector('[data-field-slot="description-row"]')
  const r = (el) => el.getBoundingClientRect()
  const cs = getComputedStyle(control)
  return {
    controlTop: r(control).top, controlBottom: r(control).bottom, controlHeight: r(control).height,
    minHeight: parseFloat(cs.minHeight), resize: cs.resize,
    labelBottom: label ? r(label).bottom : null, labelTop: label ? r(label).top : null, fieldTop: r(field).top,
    rowTop: row ? r(row).top : null, rowBottom: row ? r(row).bottom : null,
    visibleBottom: r(viewport).bottom, paddingBottom: parseFloat(getComputedStyle(layoutBody).paddingBottom),
    scrollable: viewport.scrollHeight > viewport.clientHeight + 1,
  }
})

/** 一格的判定:回傳問題清單(空 = 通過) */
async function judge(c) {
  const m = await measure()
  if (!m) throw new StoryRenderInstrumentError({ storyId: `夾具 ${c.id}`, url: urlOf(c.q), kind: 'missing-element', reason: '對話框裡找不到名單框 / 欄位 / 主體捲動區 / 版面容器', failedRequests: [] })
  const target = m.visibleBottom - m.paddingBottom
  const p = []
  if (c.check === 'fill' || c.check === 'horizontal' || c.check === 'resize') {
    if (c.check !== 'resize') {
      if (!near(m.controlBottom, target)) p.push(`框底 ${fmt(m.controlBottom)} ≠ 主體可視底 ${fmt(m.visibleBottom)} − 底部內距 ${fmt(m.paddingBottom)} = ${fmt(target)}`)
      if (!(m.controlHeight > m.minHeight + 8)) p.push(`框高 ${fmt(m.controlHeight)} 沒有比 rows 行(${fmt(m.minHeight)})高 —— 沒有長`)
      if (m.scrollable) p.push('主體可以捲(視窗夠高時不該捲)')
    }
    if (c.check === 'fill' && !near(m.controlTop, (m.labelBottom ?? NaN) + 4)) p.push(`框頂 ${fmt(m.controlTop)} ≠ 標籤下緣 ${fmt(m.labelBottom)} + 4`)
    if (c.check === 'horizontal' && !near(m.labelTop, m.fieldTop)) p.push(`標籤頂 ${fmt(m.labelTop)} ≠ 欄位頂 ${fmt(m.fieldTop)}(標籤不該跟著撐高置中)`)
    if (c.check === 'resize' && m.resize !== 'none') p.push(`resize = ${m.resize}(撐滿時應為 none)`)
  } else if (c.check === 'count') {
    if (m.rowTop == null) p.push('找不到計數那一行')
    else {
      if (!near(m.rowTop - m.controlBottom, 4)) p.push(`計數行離框下緣 ${fmt(m.rowTop - m.controlBottom)}(應 4)`)
      if (!near(m.rowBottom, target)) p.push(`計數行底 ${fmt(m.rowBottom)} ≠ 主體可視底 − 底部內距 ${fmt(target)}`)
      if (!(m.controlHeight > m.minHeight + 8)) p.push(`框高 ${fmt(m.controlHeight)} 沒有比 rows 行(${fmt(m.minHeight)})高`)
    }
  } else if (c.check === 'short') {
    if (!near(m.controlHeight, m.minHeight)) p.push(`框高 ${fmt(m.controlHeight)} ≠ rows 行的高 ${fmt(m.minHeight)}(該縮到最少行數就停)`)
    if (!(m.minHeight > 40)) p.push(`框的 min-height ${fmt(m.minHeight)} 不像 rows 行(量具失效或最矮被拿掉)`)
    if (!m.scrollable) p.push('主體不能捲(放不下時該由主體捲)')
    await page.evaluate(() => {
      const v = document.querySelector('#tf-dialog [data-dialog-body] [data-radix-scroll-area-viewport]')
      if (v) v.scrollTop = v.scrollHeight
    })
    await page.evaluate(() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))))
    const s = await measure()
    if (!s || !near(s.controlBottom, s.visibleBottom - s.paddingBottom)) p.push(`捲到底:框底 ${fmt(s?.controlBottom)} ≠ 可視底 − 底部內距 ${fmt(s ? s.visibleBottom - s.paddingBottom : null)}`)
  }
  return { detail: `框 ${fmt(m.controlTop)}–${fmt(m.controlBottom)}(高 ${fmt(m.controlHeight)}、min ${fmt(m.minHeight)})、主體可視底 ${fmt(m.visibleBottom)}、底部內距 ${fmt(m.paddingBottom)}`, problems: p }
}

async function runAll(mutation = null) {
  await page.unrouteAll({ behavior: 'wait' })
  let rewrites = 0
  if (mutation) {
    await page.route((u) => u.pathname.endsWith('/fixture.js'), async (route) => {
      const res = await route.fetch()
      const body = await res.text()
      const re = new RegExp(mutation.re.source, mutation.re.flags)
      rewrites = (body.match(re) ?? []).length
      return route.fulfill({ response: res, body: body.replace(re, mutation.to), headers: { ...res.headers(), 'content-type': 'application/javascript' } })
    })
  }
  const rows = []
  for (const c of CASES) {
    await page.setViewportSize({ width: c.vp[0], height: c.vp[1] })
    await openStory(page, urlOf(c.q), { waitFor: '#tf-dialog textarea[data-tf="control"]', settleFrames: 5, notFound: fx.notFound, label: `夾具 ${c.id}` })
    const { detail, problems } = await judge(c)
    rows.push({ id: c.id, what: c.what, ok: problems.length === 0, detail: problems.join(';') || detail })
  }
  return { rows, rewrites }
}

let exitCode = 0
try {
  if (!SELFTEST) {
    const { rows } = await runAll()
    for (const r of rows) console.log(`${r.ok ? '✓' : '✗'} ${r.id} ${r.what} | ${r.detail}`)
    const bad = rows.filter((r) => !r.ok)
    console.log(bad.length ? `\n✗ textarea-fill-height-invariant:${bad.length} / ${rows.length} 格不符(規格:packages/design-system/src/components/Textarea/textarea.spec.md「Rows / 高度控制」)` : `\n✓ textarea-fill-height-invariant:${rows.length} 格全部相符`)
    exitCode = bad.length ? 1 : 0
  } else {
    const verdicts = []
    for (const mutation of MUTATIONS) {
      const { rows, rewrites } = await runAll(mutation)
      const red = rows.filter((r) => !r.ok).map((r) => r.id)
      const missed = mutation.mustFail.filter((id) => !red.includes(id))
      const applied = rewrites >= 1
      verdicts.push({ mutation, red, missed, applied })
      console.log(`${applied && !missed.length ? '✓' : '✗'} 破法 ${mutation.name}(${mutation.what}):改寫 ${rewrites} 處;紅 ${red.length} 格 [${red.join(', ')}]${missed.length ? `;該紅沒紅:${missed.join(', ')}` : ''}`)
    }
    const broken = verdicts.filter((v) => !v.applied || v.missed.length)
    if (broken.length) {
      console.error(`\n✗ textarea-fill-height-invariant --selftest:${broken.length} 種破法沒有套上或沒讓該紅的格紅 —— 這支閘量的不是它宣稱的東西`)
      exitCode = 1
    } else {
      printSelftestLine(`\n✓ textarea-fill-height-invariant --selftest:${MUTATIONS.length} 種破法各自讓指定的格紅`)
    }
  }
} catch (error) {
  if (!(error instanceof StoryRenderInstrumentError)) throw error
  console.error(`✗ ${error.message}`)
  exitCode = 1
} finally {
  await browser.close()
  await fx.stop()
}
process.exit(exitCode)
