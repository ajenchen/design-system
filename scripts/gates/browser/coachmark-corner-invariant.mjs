#!/usr/bin/env node
// @implements packages/design-system/src/components/Coachmark/coachmark.spec.md#固定在畫面右下角 「不傳 `children`(錨點)時,卡片固定在畫面右下角。」
// @implements packages/design-system/src/components/Coachmark/coachmark.spec.md#固定在畫面右下角 「只改下面三點(位置、⌥T、Esc),其餘不動。」
/**
 * @gate-contract
 *   保證: Coachmark 不指定錨點時「固定在畫面右下角」的三點(packages/design-system/src/components/Coachmark/coachmark.spec.md
 *         「固定在畫面右下角(不指定錨點)」;user 2026-12-01 定案,待辦 BL-120):
 *     S 靜態 —— 鏡像值 = DS 實際裝的 sonner 建置裡的值(Toast 自己不傳落點,toast.spec.md「落點」〔UD-H31〕,所以只能跟 sonner 比):
 *        S1 tokens/elevation/overlay-geometry.ts VIEWPORT_CORNER_OFFSET.wide / .narrow = sonner VIEWPORT_OFFSET / MOBILE_VIEWPORT_OFFSET;
 *        S2 VIEWPORT_CORNER_NARROW_QUERY 的寬 = sonner 注入樣式裡帶 --mobile-offset-* 那一段 @media (max-width) 的寬;
 *        S3 Coachmark/coachmark.tsx CORNER_HOTKEY = sonner <Toaster hotkey> 的預設。
 *     真建置(Coachmark 展示「固定在畫面右下角的新功能介紹」,一般 Storybook 畫布 = 視窗):
 *        P1 寬視窗 1280×800:卡片右、下緣離包含塊 = sonner 桌機邊距,而且 = 同一頁 Toast 右、下緣離包含塊(±0.5px);
 *        P2 窄視窗 320×640:卡片右、下 = sonner 手機邊距 = 同頁 Toast;卡片寬 = 包含塊寬 − 2 × 手機邊距(自然縮小)。
 *        D1 焦點在頁面上(「儲存檢視」)按 Esc → 卡片不關;指標點頁面空白處 → 卡片不關(沒有 Radix 非 modal 的全文件 Esc / 點外關閉)。
 *        H1 焦點在頁面上按 Alt+T → 焦點落在卡片容器;H2 焦點在卡片裡、畫面上有 Toast 時再按 Alt+T → 焦點進 Toast 通知清單。
 *        E1 焦點在卡片裡按 Esc → 卡片關閉,焦點回到進卡片前的「儲存檢視」。
 *        A1 卡片出現後,polite 播報區([data-coachmark-announcer],role=status、aria-live=polite)念出卡片主標題與「alt+T」。
 *   紅: 任一條不符 → 指名哪一條與量到的值,exit 1。`--selftest`(對照組,每一種都必須紅在它該紅的那一條,少一個 = 量具沒在量它宣稱的東西 → exit 1):
 *       靜態 —— 鏡像距離改成 loose(16 / 24 對調)、media query 改 640、熱鍵改 KeyK,各紅在 S1 / S2 / S3;
 *       真建置 —— 注入卡片離邊 32px(P1、P2 紅)、注入 Radix 非 modal 關閉層的行為(全文件 Esc 與點外面都按 ×;D1 紅)、
 *       熱鍵在 window 最前面被吃掉(H1 紅)、Esc 在 window 最前面被吃掉(E1 紅)、播報區的字被清掉(A1 紅);沒注入的那一次全部綠。
 *   綠: 上面全部成立;每個情境都等被量的元素本身(卡片 / Toast / 播報字)出現、再等版面連續 10 個影格靜止(settleAfterInteraction)才量,
 *       不用固定睡眠當「已出現」的代理;量的是幾何等式(±0.5px)與 document.activeElement,重複跑不抽籤。
 *   儀器失效(exit 2,印 INSTRUMENT-FAIL): 讀不到 sonner 建置裡的三個值、讀不到 DS 鏡像、找不到 story、story 開不起來、卡片或 Toast 沒出現 ——
 *       不是產品裁決,也不讀成通過。沒有 storybook 建置 → MISSING-BUILD;起不了 Chromium 照 lib/launch-browser.mjs(CI 的必需瀏覽器 lane = 紅)。
 *
 * 用法:node scripts/gates/browser/coachmark-corner-invariant.mjs [--static=<dir>] [--selftest] [--static-only]
 *   --static-only:只跑 S(不需要建置與瀏覽器;本機沙箱起不了 Chromium 時用)。CI 跑完整版。
 */
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import {
  exitOnBrowserLaunchFailure, INSTRUMENT_FAIL_MARKER, launchBrowser, openStory, requireFreshStorybookBuild, settleAfterInteraction, StoryRenderInstrumentError,
} from '../../lib/launch-browser.mjs'

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const DS_SRC = 'packages/design-system/src'
const GEOMETRY_TS = `${DS_SRC}/tokens/elevation/overlay-geometry.ts`
const COACHMARK_TSX = `${DS_SRC}/components/Coachmark/coachmark.tsx`
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
const SELFTEST = process.argv.includes('--selftest')
const STATIC_ONLY = process.argv.includes('--static-only')

let failed = 0
const instrumentFails = []
/** 每一條檢查紅了幾次(selftest 用) */
const redBy = {}
const rec = (id, ok, msg, detail) => {
  console.log(`${ok ? '✓' : '✗'} ${id} ${msg}${detail ? ` | ${detail}` : ''}`)
  if (!ok) { failed++; redBy[id] = (redBy[id] ?? 0) + 1 }
}
const instrumentFail = (msg) => { console.log(`✗ ${INSTRUMENT_FAIL_MARKER}:${msg}`); process.exit(2) }

// ── S(靜態):DS 鏡像 = sonner 建置 ────────────────────────────────────────────
// sonner 的 ESM 建置(套件 exports 不開放 ./package.json → 從主入口所在的 dist/ 找 index.mjs;DS 實際 import 的就是這一份;同 toast-viewport-placement-invariant.mjs)
const SONNER_SRC = fs.readFileSync(path.join(path.dirname(createRequire(path.join(REPO, 'packages/design-system/package.json')).resolve('sonner')), 'index.mjs'), 'utf8')

/** sonner 建置 → { wide, narrow, narrowMaxWidth, hotkey };讀不到的鍵是 undefined(呼叫端判儀器失效) */
export function readSonner(src) {
  const px = (name) => Number(src.match(new RegExp(`const ${name} = '(\\d+)px'`))?.[1])
  // 注入樣式(sonner 自己 __insertCSS 的那一段,壓縮過)裡,把清單換成手機邊距的那一段 @media
  const mq = src.match(/@media \(max-width:\s*(\d+)px\)\s*\{\s*\[data-sonner-toaster\]\s*\{[^}]*--mobile-offset-right/)
  const hk = src.match(/hotkey\s*=\s*\[\s*'([A-Za-z]+)'\s*,\s*'([A-Za-z]+)'\s*\]/)
  return { wide: px('VIEWPORT_OFFSET'), narrow: px('MOBILE_VIEWPORT_OFFSET'), narrowMaxWidth: Number(mq?.[1]), hotkey: hk ? [hk[1], hk[2]] : undefined }
}

/** DS 原始碼 → 同一組四個值 */
export function readMirror(geometrySrc, coachmarkSrc) {
  const offset = geometrySrc.match(/export const VIEWPORT_CORNER_OFFSET\s*=\s*\{\s*wide:\s*(\d+),\s*narrow:\s*(\d+)\s*\}/)
  const query = geometrySrc.match(/export const VIEWPORT_CORNER_NARROW_QUERY\s*=\s*'\(max-width:\s*(\d+)px\)'/)
  const hk = coachmarkSrc.match(/const CORNER_HOTKEY\s*=\s*\[\s*'([A-Za-z]+)'\s*,\s*'([A-Za-z]+)'\s*\]\s*as const/)
  return { wide: Number(offset?.[1]), narrow: Number(offset?.[2]), narrowMaxWidth: Number(query?.[1]), hotkey: hk ? [hk[1], hk[2]] : undefined }
}

const complete = (v) => Number.isFinite(v.wide) && Number.isFinite(v.narrow) && Number.isFinite(v.narrowMaxWidth) && Array.isArray(v.hotkey)

/** 回紅掉的檢查 id */
export function compareStatic(sonner, mirror, { quiet = false } = {}) {
  const red = []
  const check = (id, ok, msg, detail) => { if (!ok) red.push(id); if (!quiet) rec(id, ok, msg, ok ? '' : detail) }
  check('S1', mirror.wide === sonner.wide && mirror.narrow === sonner.narrow, '角落距離 = sonner 預設(桌機 / 窄視窗)',
    `DS ${mirror.wide} / ${mirror.narrow},sonner ${sonner.wide} / ${sonner.narrow}`)
  check('S2', mirror.narrowMaxWidth === sonner.narrowMaxWidth, '換成窄視窗距離的條件 = sonner 的 @media (max-width)',
    `DS ${mirror.narrowMaxWidth}px,sonner ${sonner.narrowMaxWidth}px`)
  check('S3', mirror.hotkey?.join('+') === sonner.hotkey?.join('+'), '跳進右下角的熱鍵 = sonner <Toaster hotkey> 預設',
    `DS ${mirror.hotkey?.join('+')},sonner ${sonner.hotkey?.join('+')}`)
  return red
}

const SONNER = readSonner(SONNER_SRC)
if (!complete(SONNER)) instrumentFail(`讀不到 sonner 建置裡的值(${JSON.stringify(SONNER)})—— 升級 sonner 改了寫法?這次不能宣稱鏡像正確`)
const GEOMETRY = fs.readFileSync(path.join(REPO, GEOMETRY_TS), 'utf8')
const COACHMARK = fs.readFileSync(path.join(REPO, COACHMARK_TSX), 'utf8')
const MIRROR = readMirror(GEOMETRY, COACHMARK)
if (!complete(MIRROR)) instrumentFail(`讀不到 DS 的鏡像(${GEOMETRY_TS} VIEWPORT_CORNER_OFFSET / VIEWPORT_CORNER_NARROW_QUERY、${COACHMARK_TSX} CORNER_HOTKEY):${JSON.stringify(MIRROR)}`)

let staticSelftestOk = true
const baseline = compareStatic(SONNER, MIRROR)
if (SELFTEST) {
  rec('S0', baseline.length === 0, '對照組前提:現況靜態判定全綠', baseline.join('、'))
  const MUTANTS = [
    ['距離寫成 layout-space loose(16 / 24 對調)', readMirror(GEOMETRY.replace(/wide:\s*\d+,\s*narrow:\s*\d+/, 'wide: 16, narrow: 24'), COACHMARK), 'S1'],
    ['換窄視窗距離的條件寫成 640px', readMirror(GEOMETRY.replace(/(export const VIEWPORT_CORNER_NARROW_QUERY\s*=\s*')\(max-width:\s*\d+px\)/, '$1(max-width: 640px)'), COACHMARK), 'S2'],
    ['熱鍵改成 Alt+K', readMirror(GEOMETRY, COACHMARK.replace(/(const CORNER_HOTKEY\s*=\s*\[\s*'altKey'\s*,\s*)'KeyT'/, "$1'KeyK'")), 'S3'],
  ]
  for (const [label, mirror, mustRed] of MUTANTS) {
    const red = compareStatic(SONNER, mirror, { quiet: true })
    const ok = red.length === 1 && red[0] === mustRed
    if (!ok) staticSelftestOk = false
    console.log(`${ok ? '✓' : '✗'} 對照組「${label}」→ 只紅 ${mustRed}${ok ? '' : ` | 紅:${red.join('、') || '沒紅'}`}`)
  }
  if (baseline.length) staticSelftestOk = false
}
if (STATIC_ONLY) {
  const ok = SELFTEST ? staticSelftestOk : failed === 0
  console.log(ok ? '✅ coachmark-corner(只跑靜態)PASS' : '✗ coachmark-corner(只跑靜態)FAIL')
  process.exit(ok ? 0 : 1)
}

// ── 真建置 ───────────────────────────────────────────────────────────────────
const root = path.resolve(REPO, arg('static', 'storybook-static'))
requireFreshStorybookBuild(root, [
  COACHMARK_TSX,
  `${DS_SRC}/components/Coachmark/coachmark.stories.tsx`,
  `${DS_SRC}/components/Popover/popover.tsx`,
  `${DS_SRC}/components/Toast/toast.tsx`,
  GEOMETRY_TS,
  `${DS_SRC}/lib/overlay-escape.ts`,
  `${DS_SRC}/lib/overlay-focus-return.ts`,
])
const server = await startA11yStaticServer({ rootDirectory: root, defaultFile: 'iframe.html' })
process.once('exit', (code) => { if (code && server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', ')) })
const index = JSON.parse(fs.readFileSync(path.join(server.snapshot?.dir ?? root, 'index.json'), 'utf8'))
const STORY = Object.values(index.entries).find((e) => e.type === 'story' && /components-coachmark-.*--corner-feature-announcement$/.test(e.id))?.id
if (!STORY) {
  await server.stop()
  instrumentFail('找不到 Coachmark 展示「固定在畫面右下角的新功能介紹」(…--corner-feature-announcement)')
}

const CARD = '[data-coachmark-corner]'
const OPEN_CARD = '[data-coachmark-corner][data-state="open"]'
const TOAST_EL = '[data-sonner-toast][data-mounted="true"] [data-toast-visual-content]'
const ANNOUNCER = '[data-coachmark-announcer][role="status"][aria-live="polite"]'
const CARD_TITLE = '看板可以依負責人分泳道'
const near = (a, b) => typeof a === 'number' && Math.abs(a - b) <= 0.5

/**
 * selftest 的壞法。init = 頁面載入前就掛(要排在 DS 自己的監聽之前);after = story 開好之後掛。
 * dismiss-layer = Radix 非 modal Popover 的 DismissableLayer 行為:document 捕獲階段收 Esc、不看焦點就關;指標按在外面就關(都用 × 關)。
 */
const MUTATIONS = {
  offset: {
    after: () => { const s = document.createElement('style'); s.textContent = '[data-coachmark-corner]{right:32px!important;bottom:32px!important}'; document.head.append(s) },
    mustRed: ['P1', 'P2'],
  },
  'dismiss-layer': {
    after: () => {
      const close = () => document.querySelector('[data-coachmark-corner] [data-dismiss]')?.click()
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close() }, true)
      document.addEventListener('pointerdown', (e) => { if (!e.target.closest?.('[data-coachmark-corner]')) close() }, true)
    },
    mustRed: ['D1'],
  },
  'hotkey-off': {
    init: () => { window.addEventListener('keydown', (e) => { if (e.altKey && e.code === 'KeyT') e.stopImmediatePropagation() }, true) },
    mustRed: ['H1'],
  },
  'escape-off': {
    init: () => { window.addEventListener('keydown', (e) => { if (e.key === 'Escape') e.stopImmediatePropagation() }, true) },
    mustRed: ['E1'],
  },
  'announce-off': {
    init: () => {
      const clear = () => document.querySelectorAll('[data-coachmark-announcer]').forEach((el) => { if (el.textContent) el.textContent = '' })
      document.addEventListener('DOMContentLoaded', () => new MutationObserver(clear).observe(document.body, { childList: true, subtree: true, characterData: true }))
    },
    mustRed: ['A1'],
  },
}

/**
 * 每個情境開自己的瀏覽器(壞法的 init script 不能留到下一個情境):瀏覽器以 --single-process 起(lib/launch-browser.mjs SANDBOX_ARGS),
 * 同一個瀏覽器關掉一個 context 再開新的,下一個 newPage 就「Target page, context or browser has been closed」
 * (2026-12-01 本機實測;同 data-table-header-scroll-sync.mjs、action-bar-toolbar-invariant.mjs 的既有做法:一個瀏覽器只開一頁)。
 */
async function openBrowser() {
  try {
    return await launchBrowser()
  } catch (error) {
    return exitOnBrowserLaunchFailure(error, { cleanup: () => server.stop(), hint: '本機沙箱起不了 Chromium 時,用 --static-only 先跑靜態那一半;真建置那一半由 CI 跑' })
  }
}

async function settle(page) {
  const s = await settleAfterInteraction(page, { frames: 10 })
  if (!s.ok) throw new Error(`版面 10 秒內沒有靜止(${JSON.stringify(s)})`)
}

/** 開一次 story(新的瀏覽器,壞法的 init 排在頁面腳本之前)→ body;開不起來 = 儀器失效 */
async function scenario(name, viewport, mutation, body) {
  const browser = await openBrowser()
  const context = await browser.newContext({ viewport, reducedMotion: 'no-preference' })
  const page = await context.newPage()
  if (mutation?.init) await page.addInitScript(mutation.init)
  try {
    await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(STORY)}&viewMode=story`, { waitFor: OPEN_CARD, settleFrames: 10, notFound: server.notFound })
    if (mutation?.after) await page.evaluate(mutation.after)
    await body(page)
  } catch (error) {
    const detail = error instanceof StoryRenderInstrumentError ? error.message : error.message.split('\n')[0]
    console.log(`✗ 情境 ${name} 沒量到:${detail}`)
    instrumentFails.push({ scenario: name, detail })
  } finally {
    await browser.close().catch(() => {})
  }
}

/** 卡片、最新一則 Toast、包含塊(fixed inset 0 的量尺:與卡片同掛在 body)、目前焦點 */
const measure = (page) => page.evaluate(({ CARD, TOAST_EL }) => {
  const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width } }
  let probe = document.body.querySelector(':scope > [data-gate-coachmark-frame]')
  if (!probe) {
    probe = document.createElement('div')
    probe.setAttribute('data-gate-coachmark-frame', '')
    probe.style.cssText = 'position:fixed;inset:0;visibility:hidden;pointer-events:none'
    document.body.append(probe)
  }
  const card = document.querySelector(CARD)
  return { frame: box(probe), card: box(card), cardState: card?.getAttribute('data-state') ?? null, toast: box([...document.querySelectorAll(TOAST_EL)].at(-1)) }
}, { CARD, TOAST_EL })

const gaps = (b, frame) => (b && frame ? { right: frame.right - b.right, bottom: frame.bottom - b.bottom, left: b.left - frame.left } : null)
const fmt = (g) => (g ? `右 ${g.right.toFixed(1)} / 下 ${g.bottom.toFixed(1)} / 左 ${g.left.toFixed(1)}` : '(沒量到)')

/** 點「儲存檢視」跳 Toast,等 Toast 本身出現,滑鼠停在 Toast 上讓 sonner 暫停倒數(同 toast-viewport-placement 的做法) */
async function showToast(page) {
  await page.getByRole('button', { name: '儲存檢視' }).click()
  await page.waitForFunction((sel) => [...document.querySelectorAll(sel)].some((el) => (el.textContent ?? '').includes('檢視已儲存')), TOAST_EL, { timeout: 10_000, polling: 'raf' })
  const tb = await page.locator(TOAST_EL).last().boundingBox()
  if (tb) await page.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2)
  await settle(page)
}

const focusState = (page) => page.evaluate(({ CARD }) => {
  const a = document.activeElement
  const card = document.querySelector(CARD)
  return {
    inCard: !!card && !!a && card.contains(a), onCard: !!card && a === card,
    inToaster: !!a?.closest?.('[data-sonner-toaster]'),
    label: a === document.body ? 'body' : `${a?.tagName?.toLowerCase()}「${(a?.getAttribute('aria-label') ?? a?.textContent ?? '').trim().slice(0, 20)}」`,
  }
}, { CARD })

/** 寬視窗:A1 播報 → D1 焦點在外 Esc / 點外面不關 → P1 位置 = Toast → H1 / H2 熱鍵 */
async function wide(mutation) {
  await scenario('W(1280×800)', { width: 1280, height: 800 }, mutation, async (page) => {
    if (!mutation || mutation.mustRed.includes('A1')) {
      const said = await page.waitForFunction(({ sel, title }) => { const t = document.querySelector(sel)?.textContent ?? ''; return t.includes(title) && t.includes('alt+T') }, { sel: ANNOUNCER, title: CARD_TITLE }, { timeout: 5_000, polling: 'raf' }).then(() => true, () => false)
      const text = await page.evaluate((sel) => document.querySelector(sel)?.textContent ?? null, ANNOUNCER)
      rec('A1', said, '卡片出現後 polite 播報區念出卡片主標題與「alt+T」', `播報區內容:${JSON.stringify(text)}`)
    }
    if (!mutation || mutation.mustRed.includes('D1')) {
      await page.getByRole('button', { name: '儲存檢視' }).focus()
      await page.keyboard.press('Escape')
      await settle(page)
      const afterEsc = (await measure(page)).cardState
      await page.mouse.click(640, 300) // 頁面空白處(標題下方、卡片之外)
      await settle(page)
      const afterClick = (await measure(page)).cardState
      rec('D1', afterEsc === 'open' && afterClick === 'open', '焦點在頁面上按 Esc、指標點頁面空白處,卡片都不關', `Esc 後 ${afterEsc ?? '已卸載'} / 點外面後 ${afterClick ?? '已卸載'}`)
    }
    if (!mutation || mutation.mustRed.includes('P1')) {
      await showToast(page)
      const m = await measure(page)
      if (!m.card || !m.toast) throw new Error(`卡片或 Toast 沒量到(card ${!!m.card} / toast ${!!m.toast})`)
      const c = gaps(m.card, m.frame)
      const t = gaps(m.toast, m.frame)
      rec('P1', near(c.right, SONNER.wide) && near(c.bottom, SONNER.wide) && near(c.right, t.right) && near(c.bottom, t.bottom),
        `寬視窗:卡片離右、下 = sonner 桌機邊距 ${SONNER.wide} = 同頁 Toast`, `卡片 ${fmt(c)};Toast ${fmt(t)}`)
    }
    if (!mutation || mutation.mustRed.includes('H1')) {
      await page.getByRole('button', { name: '儲存檢視' }).focus()
      await page.keyboard.press('Alt+KeyT')
      await settle(page)
      const f1 = await focusState(page)
      rec('H1', f1.onCard, '焦點在頁面上按 Alt+T → 焦點落在卡片容器', `焦點在 ${f1.label}`)
      if (!mutation) {
        if (!(await page.locator(TOAST_EL).count())) await showToast(page)
        if (!f1.inCard) await page.locator(CARD).focus()
        await page.keyboard.press('Alt+KeyT')
        await settle(page)
        const f2 = await focusState(page)
        rec('H2', f2.inToaster, '焦點在卡片裡、有 Toast 時再按 Alt+T → 焦點進 Toast 通知清單', `焦點在 ${f2.label}`)
      }
    }
  })
}

/** 窄視窗:P2 位置與寬 */
async function narrow(mutation) {
  await scenario('N(320×640)', { width: 320, height: 640 }, mutation, async (page) => {
    await showToast(page)
    const m = await measure(page)
    if (!m.card || !m.toast) throw new Error(`卡片或 Toast 沒量到(card ${!!m.card} / toast ${!!m.toast})`)
    const c = gaps(m.card, m.frame)
    const t = gaps(m.toast, m.frame)
    const frameWidth = m.frame.right - m.frame.left
    rec('P2', near(c.right, SONNER.narrow) && near(c.bottom, SONNER.narrow) && near(c.right, t.right) && near(c.bottom, t.bottom) && near(m.card.width, frameWidth - 2 * SONNER.narrow),
      `窄視窗:卡片離右、下 = sonner 手機邊距 ${SONNER.narrow} = 同頁 Toast,卡片寬 = 視窗寬 − 2 × ${SONNER.narrow}`,
      `卡片 ${fmt(c)}、寬 ${m.card.width.toFixed(1)}(視窗 ${frameWidth});Toast ${fmt(t)}`)
  })
}

/** 焦點在卡片裡按 Esc:E1 關閉 + 焦點回「儲存檢視」 */
async function escapeInside(mutation) {
  await scenario('E(1280×800)', { width: 1280, height: 800 }, mutation, async (page) => {
    await page.getByRole('button', { name: '儲存檢視' }).focus()
    // 用卡片自己的落點進去(不經熱鍵,免得熱鍵的壞法連帶讓這一條紅)
    await page.locator(CARD).focus()
    await settle(page)
    const before = await focusState(page)
    if (!before.inCard) throw new Error(`前提:焦點沒進卡片(在 ${before.label})`)
    await page.keyboard.press('Escape')
    const closed = await page.waitForFunction((sel) => { const c = document.querySelector(sel); return !c || c.getAttribute('data-state') === 'closed' }, CARD, { timeout: 3_000, polling: 'raf' }).then(() => true, () => false)
    await settle(page)
    const after = await page.evaluate(() => (document.activeElement?.textContent ?? '').trim())
    rec('E1', closed && after === '儲存檢視', '焦點在卡片裡按 Esc → 卡片關閉、焦點回到「儲存檢視」', `關閉 ${closed};焦點在「${after || 'body'}」`)
  })
}

// 沒注入的這一趟就是現況的判定,兩種跑法都做、逐條印;--selftest 另要求它全綠(否則注入後紅了也不能證明是注入造成的)。
// 所以 CI 只跑 --selftest,不另開一輪現況
await wide(null)
await narrow(null)
await escapeInside(null)
if (SELFTEST) {
  const baselineRed = Object.keys(redBy)
  for (const k of Object.keys(redBy)) delete redBy[k]
  const caught = []
  const missed = []
  // 現況已經紅就不跑注入的那幾輪(跟原本「現況 && 對照組」兩支接著跑一樣:現況紅就停,先修現況)
  for (const [name, mutation] of baselineRed.length ? [] : Object.entries(MUTATIONS)) {
    const before = { ...redBy }
    if (mutation.mustRed.some((id) => id === 'P1' || id === 'H1' || id === 'D1' || id === 'A1')) await wide(mutation)
    if (mutation.mustRed.includes('P2')) await narrow(mutation)
    if (mutation.mustRed.includes('E1')) await escapeInside(mutation)
    for (const id of mutation.mustRed) ((redBy[id] ?? 0) > (before[id] ?? 0) ? caught : missed).push(`${name}→${id}`)
  }
  await server.stop()
  const ok = staticSelftestOk && baselineRed.length === 0 && missed.length === 0 && instrumentFails.length === 0
  if (instrumentFails.length) for (const f of instrumentFails) console.log(`  · ${INSTRUMENT_FAIL_MARKER} 情境 ${f.scenario}:${f.detail}`)
  console.log(ok
    ? `✓ selftest:靜態三種壞法各紅在 S1 / S2 / S3;沒注入時全綠;注入後 ${caught.join('、')} 都紅 —— 量具有效`
    : `✗ selftest:靜態 ${staticSelftestOk ? '有效' : '有壞法沒紅在該紅的那一條'};沒注入時紅 ${baselineRed.join('、') || '無'};沒抓到 ${baselineRed.length ? '(現況先紅,注入的那幾輪沒跑)' : missed.join('、') || '無'}`)
  process.exit(ok ? 0 : instrumentFails.length ? 2 : 1)
}

await server.stop()
if (instrumentFails.length) {
  console.log(`✗ ${INSTRUMENT_FAIL_MARKER}:${instrumentFails.length} 個情境沒量到 —— 不是產品裁決,但這次不能宣稱角落卡的三點成立:`)
  for (const f of instrumentFails) console.log(`  · 情境 ${f.scenario}:${f.detail}`)
  process.exit(2)
}
console.log(failed ? `✗ coachmark-corner ${failed} 條失敗` : '✅ coachmark-corner PASS(角落卡離右、下 = Toast 同一套邊距(寬 / 窄);焦點在外 Esc 與點外面不關、在內 Esc 關且焦點歸還;Alt+T 跳進卡片、再按進 Toast;polite 播報)')
process.exit(failed ? 1 : 0)
