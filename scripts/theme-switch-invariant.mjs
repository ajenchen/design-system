#!/usr/bin/env node
/**
 * @implements packages/design-system/src/tokens/color/color.spec.md#主題 「執行中切換**只有一個寫入者** —— `setDocumentTheme(theme)`」 sha:9c42fdb336e5
 * @implements packages/design-system/src/tokens/color/color.spec.md#主題 「**切換當下不做顏色過場**:換的那一刻暫停全頁 transition、下一幀恢復」 sha:9c42fdb336e5
 * @gate-contract
 *   保證: 整頁主題(`<html data-theme>`)切換只有一個寫入者、切換當下不做顏色過場(color.spec.md「主題」;BL-358):
 *        (a) 經 Storybook 工具列「主題」切一次(共用 decorator → setDocumentTheme,同管理介面工具列送的 updateGlobals),
 *            下一幀沒有任何顏色類 CSSTransition、下一幀取樣的每個元素(含 ::before / ::after)的顏色已是新主題的值(= 過渡跑完後的值),兩個方向各一次;
 *        (b) 系統深色(prefers-color-scheme: dark)下打開宣告自管主題(`parameters.themes.disable`)的範例,
 *            範例內選 跟著系統 / 深色 / 淺色,`data-theme` 每次都照選的值;中途切工具列「主題」不蓋掉範例選的值。
 *   紅: (a) 任一則 story 任一方向:下一幀還有顏色類 CSSTransition(A1)或有元素下一幀的顏色 ≠ 過渡跑完後的顏色(A2)→ exit 1,
 *        點名 story、方向、元素與屬性;(b) 任一步 `data-theme` ≠ 選的值(B1)→ exit 1,點名哪一步。
 *        儀器失效(story 開不起來、頁面沒有 Storybook 頻道、切了等不到 data-theme 變、頁面上沒有宣告顏色過渡的元素、
 *        切了沒有任何元素換色)→ INSTRUMENT-FAIL exit 2,不當綠燈。
 *        --selftest(兩面對照,真的程式路徑):(a') 同幾則 story 改用修前的寫法(直接 `setAttribute('data-theme')`,
 *        即 0.1.0-beta.161 decorator 的那一行)切主題 → 每一則都必須被 A1 與 A2 指名紅;(b') 同一個範例不宣告自管主題
 *       (color.stories.tsx「對照組:沒宣告」那則)→ B1 必須紅(掛載當下就被 decorator 蓋成淺色,= BL-358 evidence[1])。
 *   綠: 每則 story 兩個方向 A1 / A2 全過、(b) 每一步全過;判定只等事件(MutationObserver 看到屬性變、requestAnimationFrame、
 *        Storybook 的 storyFinished、過渡的 finished),不用固定睡眠,機器慢只會等久一點;同一份 storybook-static 重跑結果相同。
 *   花費: 本機約 20–40 秒(5 則 story,建好的 storybook-static 重用,接在 CI「Overlay and theme invariants (browser, part b)」
 *        已建好的建置之後);預期抓到真問題的頻率:每次有人把寫主題的地方改回直接 setAttribute、在 decorator 或產品多寫一個寫入者、
 *        或改壞自管宣告時就紅(BL-358 一版內兩次回報都是這一型);不能擴既有的 color-scheme 閘:那支量的是 color-scheme 跟著主題,
 *        不走工具列、不看過渡。
 *
 * Run: node scripts/theme-switch-invariant.mjs [--build=<dir>] [--selftest](需先 build-storybook)
 */
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  launchBrowserOrSkip, openStory, requireFreshStorybookBuild, settleAfterInteraction, StoryRenderInstrumentError,
} from './lib/launch-browser.mjs'
import { startA11yStaticServer } from './lib/a11y-static-server.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..')
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
const BUILD = arg('build', join(REPO, 'storybook-static'))
const SELFTEST = process.argv.includes('--selftest')

/** (a) 的載體:BL-358 evidence[0] 點名的三種淡過去的元件(Checkbox / Tag / Tabs),各取一則既有 story */
const FADE_STORIES = [
  'design-system-components-checkbox-展示--states',
  'design-system-components-tag-設計規格--color-matrix',
  'design-system-components-tabs-展示--default',
]
/** (b) 的載體:color.stories.tsx「主題自管量測」(宣告)與「對照組:沒宣告」 */
const OWNED_STORY = 'design-system-tokens-color--theme-owned-by-story-probe'
const UNDECLARED_STORY = 'design-system-tokens-color--theme-owned-by-story-undeclared-probe'

requireFreshStorybookBuild(BUILD, [
  'packages/design-system/src/tokens/color/document-theme.ts',
  'packages/design-system/src/tokens/color/color.stories.tsx',
  'packages/storybook-config/preview.tsx',
])

const server = await startA11yStaticServer({ rootDirectory: BUILD, defaultFile: 'iframe.html' })
process.once('exit', (code) => { if (code && server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', ')) })
const browser = await launchBrowserOrSkip({}, { cleanup: () => server.stop() })
const storyUrl = (id) => `${server.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`

class Instrument extends Error {}

// ── (a) 頁面端:切一次主題,下一幀取樣 ─────────────────────────────────────────
// 以原始碼序列化傳進頁面,不得引用外部變數。via = 'toolbar'(經 Storybook 頻道送 updateGlobals,同管理介面工具列)
// 或 'direct'(對照組:修前 decorator 的寫法,直接 setAttribute)。
const switchAndSample = async ({ theme, via }) => {
  const root = document.documentElement
  const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()))
  const PROPS = ['color', 'backgroundColor', 'borderTopColor', 'borderRightColor', 'borderBottomColor', 'borderLeftColor', 'outlineColor', 'boxShadow', 'fill', 'stroke']
  const COLOR_PROP = /(^|-)color$|^fill$|^stroke$|^box-shadow$/
  const describe = (el, pseudo) => {
    if (!(el instanceof Element)) return String(el)
    const label = el.getAttribute('aria-label') || el.getAttribute('data-slot') || (el.textContent || '').trim().slice(0, 16)
    return `<${el.tagName.toLowerCase()}${label ? ` 「${label}」` : ''}>${pseudo ?? ''}`
  }
  // 取樣對象含 ::before / ::after(Tabs 的底線畫在 ::after、帶 transition-colors;只看元素本身會漏掉它的淡入)
  const elements = [...document.body.querySelectorAll('*')].flatMap((el) => [[el, null], [el, '::before'], [el, '::after']])
    .filter(([el, pseudo]) => pseudo === null || getComputedStyle(el, pseudo).content !== 'none')
  const styleOf = ([el, pseudo]) => getComputedStyle(el, pseudo)
  const sample = () => elements.map((entry) => { const s = styleOf(entry); return PROPS.map((p) => s[p]).join('|') })
  // 前提:頁面上有宣告顏色過渡的元素(沒有就量不出兩段變色)
  const fading = elements.filter((entry) => {
    const s = styleOf(entry)
    const props = s.transitionProperty.split(',').map((p) => p.trim())
    const durations = s.transitionDuration.split(',').map((d) => parseFloat(d))
    return props.some((p, i) => (p === 'all' || COLOR_PROP.test(p)) && durations[i % durations.length] > 0)
  }).length
  const before = sample()
  const from = root.getAttribute('data-theme')
  const changed = new Promise((resolve) => {
    const mo = new MutationObserver(() => { if (root.getAttribute('data-theme') === theme) { mo.disconnect(); resolve(true) } })
    mo.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
    setTimeout(() => { mo.disconnect(); resolve(false) }, 15000)
  })
  if (via === 'toolbar') {
    const channel = window.__STORYBOOK_ADDONS_CHANNEL__ ?? window.__STORYBOOK_PREVIEW__?.channel
    if (!channel) return { missing: '頁面上沒有 Storybook 頻道(__STORYBOOK_ADDONS_CHANNEL__)' }
    channel.emit('updateGlobals', { globals: { theme } })
  } else {
    root.setAttribute('data-theme', theme)
  }
  if (!(await changed)) return { missing: `送出後 15 秒內 data-theme 沒有變成 ${theme}(原本 ${from})` }
  // 屬性寫進去之後的第一個影格:這一格畫出來的就是使用者看到的「下一幀」
  await frame()
  const transitions = document.getAnimations()
    .filter((a) => a instanceof CSSTransition && COLOR_PROP.test(a.transitionProperty))
    .map((a) => `${describe(a.effect?.target, a.effect?.pseudoElement)} ${a.transitionProperty}`)
  const next = sample()
  await Promise.all(document.getAnimations().filter((a) => a instanceof CSSTransition).map((a) => a.finished.catch(() => null)))
  await frame()
  await frame()
  const settled = sample()
  let switched = 0
  const late = []
  for (let i = 0; i < elements.length; i++) {
    if (settled[i] !== before[i]) switched++
    if (next[i] !== settled[i]) {
      const a = next[i].split('|'), b = settled[i].split('|')
      const prop = PROPS.find((_, k) => a[k] !== b[k])
      late.push(`${describe(...elements[i])} ${prop}`)
    }
  }
  return { from, fading, switched, total: elements.length, transitions, late }
}

async function measureFade(page, storyId, via) {
  await openStory(page, storyUrl(storyId), { notFound: server.notFound })
  const rows = []
  for (const theme of ['dark', 'light']) {
    const r = await page.evaluate(switchAndSample, { theme, via })
    if (r.missing) throw new Instrument(`${storyId}:${r.missing}`)
    if (r.fading === 0) throw new Instrument(`${storyId}:頁面上沒有宣告顏色過渡的元素,量不出兩段變色(載體選錯)`)
    if (r.switched === 0) throw new Instrument(`${storyId}:切到 ${theme} 後沒有任何元素換色(主題沒生效,量了也不算數)`)
    rows.push({ theme, ...r })
  }
  return rows
}

// ── (b) 範例自管主題的步驟 ────────────────────────────────────────────────────
const OWNED_STEPS = [
  { label: '掛載(範例預設「跟著系統」,系統深色)', expect: 'dark' },
  { label: '範例內選「深色」', click: '深色', expect: 'dark' },
  { label: '範例內選「淺色」', click: '淺色', expect: 'light' },
  { label: '工具列切到深色', toolbar: 'dark', expect: 'light' },
  { label: '範例內選「跟著系統」', click: '跟著系統', expect: 'dark' },
  { label: '工具列切回淺色', toolbar: 'light', expect: 'dark' },
]

/** 送工具列的主題、等 Storybook 把這次重畫跑完(storyFinished),再等版面靜止(decorator 的 effect 已跑) */
const sendToolbarTheme = async (theme) => {
  const channel = window.__STORYBOOK_ADDONS_CHANNEL__ ?? window.__STORYBOOK_PREVIEW__?.channel
  if (!channel) return '頁面上沒有 Storybook 頻道(__STORYBOOK_ADDONS_CHANNEL__)'
  const finished = new Promise((resolve) => {
    const done = () => { channel.off('storyFinished', done); resolve(true) }
    channel.on('storyFinished', done)
    setTimeout(() => { channel.off('storyFinished', done); resolve(false) }, 15000)
  })
  channel.emit('updateGlobals', { globals: { theme } })
  return (await finished) ? null : `送出工具列主題 ${theme} 後 15 秒內等不到 Storybook 重畫完成(storyFinished)`
}

async function measureOwned(page, storyId) {
  await page.emulateMedia({ colorScheme: 'dark' })
  await openStory(page, storyUrl(storyId), { notFound: server.notFound })
  const systemDark = await page.evaluate(() => window.matchMedia('(prefers-color-scheme: dark)').matches)
  if (!systemDark) throw new Instrument(`${storyId}:模擬系統深色沒有生效(prefers-color-scheme: dark 不成立)`)
  const rows = []
  for (const step of OWNED_STEPS) {
    if (step.click) {
      const item = page.getByRole('radio', { name: step.click, exact: true })
      if ((await item.count()) !== 1) throw new Instrument(`${storyId}:找不到範例內的「${step.click}」選項`)
      await item.click()
    }
    if (step.toolbar) {
      const missing = await page.evaluate(sendToolbarTheme, step.toolbar)
      if (missing) throw new Instrument(`${storyId}:${missing}`)
    }
    const settle = await settleAfterInteraction(page, { frames: 10 })
    if (!settle.ok) throw new Instrument(`${storyId}:「${step.label}」之後等不到版面靜止`)
    const actual = await page.evaluate(() => document.documentElement.getAttribute('data-theme'))
    rows.push({ ...step, actual, pass: actual === step.expect })
  }
  return rows
}

// ── 跑 ──────────────────────────────────────────────────────────────────────
let instrumentFailure = null
const results = []
try {
  // 全程一個分頁、逐則導覽(沙箱的 --single-process 下關分頁會連瀏覽器一起關掉)
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  for (const storyId of FADE_STORIES) {
    const rows = await measureFade(page, storyId, SELFTEST ? 'direct' : 'toolbar')
    for (const r of rows) {
      results.push({ id: 'A1', storyId, label: `切到 ${r.theme}(原本 ${r.from}):下一幀沒有顏色類 CSSTransition`, pass: r.transitions.length === 0,
        detail: `${r.transitions.length} 個:${r.transitions.slice(0, 6).join('、')}${r.transitions.length > 6 ? '…' : ''}` })
      results.push({ id: 'A2', storyId, label: `切到 ${r.theme}:下一幀每個元素的顏色已是新主題的值(${r.switched} / ${r.total} 個元素換色,${r.fading} 個宣告了顏色過渡)`, pass: r.late.length === 0,
        detail: `${r.late.length} 個還沒換完:${r.late.slice(0, 6).join('、')}${r.late.length > 6 ? '…' : ''}` })
    }
  }
  const ownedId = SELFTEST ? UNDECLARED_STORY : OWNED_STORY
  for (const r of await measureOwned(page, ownedId)) {
    results.push({ id: 'B1', storyId: ownedId, label: `${r.label} → data-theme = ${r.expect}`, pass: r.pass, detail: `實際 ${r.actual}` })
  }
} catch (error) {
  if (!(error instanceof StoryRenderInstrumentError) && !(error instanceof Instrument)) throw error
  instrumentFailure = error
} finally {
  await browser.close()
  await server.stop()
}
if (instrumentFailure) {
  // 沒量到 ≠ 沒問題:儀器失效 exit 2,不是產品裁決,也絕不算通過(selftest 亦同)
  console.error(`✗ INSTRUMENT-FAIL theme-switch:${instrumentFailure.message}`)
  process.exit(2)
}

if (SELFTEST) {
  let ok = true
  for (const storyId of FADE_STORIES) {
    const red = new Set(results.filter((r) => r.storyId === storyId && !r.pass).map((r) => r.id))
    const caught = red.has('A1') && red.has('A2')
    ok &&= caught
    console.log(`${caught ? '✓' : '✗'} 對照組 (a') ${storyId} 用修前寫法直接 setAttribute:${caught ? '被 A1 / A2 指名紅' : `沒抓到(該紅 A1 / A2,實際紅 ${[...red].join(' / ') || '無'})`}`)
    for (const r of results.filter((x) => x.storyId === storyId && !x.pass)) console.log(`    ${r.id} ${r.label} | ${r.detail}`)
  }
  const b = results.filter((r) => r.id === 'B1' && !r.pass)
  ok &&= b.length > 0
  console.log(`${b.length ? '✓' : '✗'} 對照組 (b') 沒宣告自管主題的範例:${b.length ? `B1 紅 ${b.length} 步(${b.map((r) => `${r.label},${r.detail}`).join(';')})` : '沒抓到 —— decorator 沒蓋掉範例寫的主題,或量具看不到'}`)
  console.log(ok ? '\n✓ selftest:修前寫法與沒宣告的範例都被指名,量具會紅' : '\n✗ selftest:沒抓全(這支閘是假綠)')
  process.exit(ok ? 0 : 1)
}

for (const r of results) console.log(`${r.pass ? '✓' : '✗'} ${r.id} ${r.storyId} | ${r.label}${r.pass ? '' : ` | ${r.detail}`}`)
const failed = results.filter((r) => !r.pass)
if (failed.length) {
  console.error(`\n✗ theme-switch:${failed.length} / ${results.length} 條未通過`)
  process.exit(1)
}
console.log(`\n✓ theme-switch:整頁主題同一幀換完、自管主題的範例不被工具列蓋掉(${results.length} 條)`)
