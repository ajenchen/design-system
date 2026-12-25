#!/usr/bin/env node
/**
 * @implements packages/design-system/src/tokens/color/color.spec.md#文字 / Icon 層級 「**主要文字實色、次要以下 alpha**」
 * @implements packages/design-system/src/tokens/color/color.spec.md#文字 / Icon 層級 「`text-fg-secondary` / `text-fg-muted` / `text-fg-disabled` 照舊用 neutral alpha token」
 * @gate-contract
 *   保證: 主要文字色 --foreground 在每個主題、每種巢狀主題邊界都不透明(不透明度 = 1),而且畫在該處主題底色(--canvas)上
 *         跟 neutral-9(改前的值)同一個顏色;次要 / 弱化 / 停用(--fg-secondary / --fg-muted / --fg-disabled)仍是半透明(< 1)。
 *         規則住 color.spec.md「文字 / Icon 層級」(主要文字實色、次要以下 alpha;user 2026-12-01 原話在該段)。
 *         反相底(--color-neutral-9 實心,Tag / Avatar 中性實心)上的主要文字 --inverse-fg 同一條(2026-12-01,BL-163):
 *         每處不透明,而且與「另一個主題的 --foreground」同色(color.spec.md「--inverse-* namespace」的鏡射)。
 *   紅: 任一處 --foreground 不透明度 < 1(FG1)/ 疊在底色上跟 neutral-9 差超過 1/255(FG2)/ 次要以下任一顆變成不透明(FG3)
 *       / --inverse-fg 不透明度 < 1(IF1)/ --inverse-fg 疊在反相底上跟另一個主題的 --foreground 疊上去差超過 1/255(IF2)
 *       → 指名 token、哪一種主題邊界、量到的值,exit 1。
 *   綠: 根元素 + 每個主題各一層 + 每兩個不同主題互相巢狀,全部成立。主題清單 = 淺色(`:root, [data-theme]` 那一份)
 *       ∪ 出貨 CSS 裡出現的每個 `[data-theme="…"]`。量法:真的 Chromium 解出計算後的 color,再畫到 canvas 上讀像素
 *       (不認字串格式:oklch / color-mix / rgba 寫法不同,像素才是性質本身)。純 CSS 計算、不需要 storybook 建置、不量時間。
 *       IF2 的「另一個主題」= 該情境最內層的主題(根元素 = 淺色)以外的那一個 —— 鏡射只定義在兩個主題上。
 *       讀不到顏色(canvas 不認該字串)、主題少於兩個、多於兩個(鏡射不明,要同步改這支)= 儀器失效(INSTRUMENT-FAIL,exit 2)。
 *
 * 為什麼有這支(2026-12-01,BL-141):淺色主題的 --foreground 原本是黑 85% 透明,連一般內文裡的彩色 emoji 都跟著變淡;
 *   user 原話「emoji 顏色維持，確保跟主色字搭配時沒有透明度就好」(「確保」→ 要有機械面)。改成 --color-neutral-9-opaque 之後,
 *   守的是「不透明」這個性質本身(M37),不是「寫的是哪個 token 名」。
 *
 * 跑法:
 *   node scripts/tools/foreground-opaque-invariant.mjs              現況(要綠)
 *   node scripts/tools/foreground-opaque-invariant.mjs --selftest   對照組:六種壞法各自只在預期的格子紅(紅的集合 = 期望),
 *                                                             出貨 CSS 讀不到深色主題必判儀器失效;現況必綠
 *   FOREGROUND_OPAQUE_SEMANTIC=<檔> node scripts/tools/foreground-opaque-invariant.mjs
 *                                                             主跑改用這份 semantic.css 取代 repo 的那份(給 meta-test 注入違規用,不動 repo 檔;
 *                                                             scripts/tests/tools/test-foreground-opaque-invariant.mjs)
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { closeBrowsersAtExit, launchBrowserOrSkip, INSTRUMENT_FAIL_MARKER } from '../lib/launch-browser.mjs'
import { bundleCss } from '../tests/test-density-subtree-token-parity.mjs'
import { isDirectRun } from '../lib/direct-run.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../..')
const AGGREGATOR = join(REPO, 'packages/design-system/src/styles/tokens.css')
const SEMANTIC = join(REPO, 'packages/design-system/src/tokens/color/semantic.css')

const MAIN = '--foreground'
const REFERENCE = '--color-neutral-9'
const LOWER = ['--fg-secondary', '--fg-muted', '--fg-disabled']
/** 反相底上的主要文字(BL-163)與它坐的底 */
const INVERSE = '--inverse-fg'
const INVERSE_BG = '--color-neutral-9'

class InstrumentError extends Error {}

/** 出貨 CSS 裡的主題:淺色(通用 `[data-theme]` 那份)+ 每個具名覆寫。 */
export function themesOf(css) {
  const named = [...css.matchAll(/\[data-theme="([a-z-]+)"\]/g)].map((m) => m[1])
  return [...new Set(['light', ...named])]
}

/** 量測情境:根元素、每個主題一層、每兩個不同主題互相巢狀(內層 in 外層)。 */
export function contextsOf(themes) {
  const out = [{ id: 'root', chain: [] }]
  for (const t of themes) out.push({ id: t, chain: [t] })
  for (const outer of themes) for (const inner of themes) if (outer !== inner) out.push({ id: `${inner}-in-${outer}`, chain: [outer, inner] })
  return out
}

/** 在頁面上量:每個情境裡每顆 token 的不透明度,與疊在 --canvas 上的像素。 */
export async function measure(page, css) {
  const themes = themesOf(css)
  if (themes.length < 2) throw new InstrumentError(`出貨 CSS 只讀到 ${themes.length} 個主題(${themes.join(', ')})—— 至少要淺色與深色`)
  if (themes.length > 2) throw new InstrumentError(`出貨 CSS 讀到 ${themes.length} 個主題(${themes.join(', ')})—— --inverse-fg 的鏡射只定義在兩個主題上,新增主題要同步改這支(IF2)`)
  const contexts = contextsOf(themes)
  const mirrorOf = { [themes[0]]: themes[1], [themes[1]]: themes[0] }
  await page.setContent(`<!doctype html><html><head><style>${css}</style></head><body></body></html>`)
  return page.evaluate(({ contexts, tokens, mirrorOf, INVERSE, INVERSE_BG, MAIN }) => {
    const cv = document.createElement('canvas')
    cv.width = 1; cv.height = 1
    const ctx = cv.getContext('2d', { willReadFrequently: true })
    const SENTINEL = '#123457'
    const paint = (color) => {
      ctx.fillStyle = SENTINEL
      ctx.fillStyle = color
      if (ctx.fillStyle === SENTINEL && color.toLowerCase() !== SENTINEL) throw new Error(`canvas 讀不懂這個顏色:${JSON.stringify(color)}`)
      ctx.fillRect(0, 0, 1, 1)
    }
    const pixel = (...layers) => {
      ctx.clearRect(0, 0, 1, 1)
      for (const c of layers) paint(c)
      return [...ctx.getImageData(0, 0, 1, 1).data]
    }
    // 每個主題自己的 --foreground(純主題一層):IF2 的參考值 = 另一個主題的這一顆
    const fgOfTheme = {}
    for (const t of Object.keys(mirrorOf)) {
      const d = document.createElement('div'); d.setAttribute('data-theme', t); document.body.appendChild(d)
      const s = document.createElement('span'); s.style.color = `var(${MAIN})`; d.appendChild(s)
      fgOfTheme[t] = getComputedStyle(s).color; d.remove()
      if (!fgOfTheme[t]) throw new Error(`主題 ${t} 的 ${MAIN} 讀不到計算後的 color`)
    }
    const out = []
    for (const { id, chain } of contexts) {
      let host = document.body
      for (const t of chain) { const d = document.createElement('div'); d.setAttribute('data-theme', t); host.appendChild(d); host = d }
      const colorOf = (token) => {
        const s = document.createElement('span'); s.textContent = 'x'; s.style.color = `var(${token})`; host.appendChild(s)
        const c = getComputedStyle(s).color; s.remove()
        if (!c) throw new Error(`${id} 的 ${token} 讀不到計算後的 color`)
        return c
      }
      const canvasColor = (() => { const s = document.createElement('div'); s.style.backgroundColor = 'var(--canvas)'; host.appendChild(s); const c = getComputedStyle(s).backgroundColor; s.remove(); return c })()
      const row = { id, canvas: canvasColor, tokens: {} }
      for (const t of tokens) {
        const color = colorOf(t)
        row.tokens[t] = { color, alpha: pixel(color)[3], onCanvas: pixel(canvasColor, color).slice(0, 3) }
      }
      // 反相底(畫布 + neutral-9 實心)上:--inverse-fg 疊上去 vs 另一個主題的 --foreground 疊上去
      const inverseBg = colorOf(INVERSE_BG)
      const own = chain.length ? chain[chain.length - 1] : 'light'
      const mirrorFg = fgOfTheme[mirrorOf[own]]
      row.inverse = { theme: own, mirror: mirrorOf[own], mirrorFg, onInverse: pixel(canvasColor, inverseBg, row.tokens[INVERSE].color).slice(0, 3), mirrorOnInverse: pixel(canvasColor, inverseBg, mirrorFg).slice(0, 3) }
      out.push(row)
    }
    return out
  }, { contexts, tokens: [MAIN, REFERENCE, ...LOWER, INVERSE], mirrorOf, INVERSE, INVERSE_BG, MAIN }).catch((e) => {
    const msg = String(e?.message ?? e).split('\n')[0]
    if (/canvas 讀不懂|讀不到計算後/.test(msg)) throw new InstrumentError(msg)
    throw e
  })
}

/** 判定:回傳 [{ rule, context, token, detail }]。 */
export function judge(rows) {
  const fails = []
  for (const r of rows) {
    const fg = r.tokens[MAIN]; const ref = r.tokens[REFERENCE]
    if (fg.alpha !== 255) fails.push({ rule: 'FG1', context: r.id, token: MAIN, detail: `不透明度 ${(fg.alpha / 255).toFixed(3)}(${fg.color})` })
    const diff = Math.max(...fg.onCanvas.map((v, i) => Math.abs(v - ref.onCanvas[i])))
    if (diff > 1) fails.push({ rule: 'FG2', context: r.id, token: MAIN, detail: `疊在底色 ${r.canvas} 上 = rgb(${fg.onCanvas.join(',')}),neutral-9 疊上去 = rgb(${ref.onCanvas.join(',')}),差 ${diff}/255` })
    for (const t of LOWER) if (r.tokens[t].alpha === 255) fails.push({ rule: 'FG3', context: r.id, token: t, detail: `變成不透明(${r.tokens[t].color})—— 次要以下要維持透明度` })
    const inv = r.tokens[INVERSE]
    if (inv.alpha !== 255) fails.push({ rule: 'IF1', context: r.id, token: INVERSE, detail: `不透明度 ${(inv.alpha / 255).toFixed(3)}(${inv.color})` })
    const idiff = Math.max(...r.inverse.onInverse.map((v, i) => Math.abs(v - r.inverse.mirrorOnInverse[i])))
    if (idiff > 1) fails.push({ rule: 'IF2', context: r.id, token: INVERSE, detail: `疊在反相底上 = rgb(${r.inverse.onInverse.join(',')}),${r.inverse.mirror} 主題的 --foreground(${r.inverse.mirrorFg})疊上去 = rgb(${r.inverse.mirrorOnInverse.join(',')}),差 ${idiff}/255` })
  }
  return fails
}

async function run(page, css) {
  const rows = await measure(page, css)
  return { rows, fails: judge(rows) }
}

function report({ rows, fails }) {
  for (const f of fails) console.log(`✗ ${f.rule} | ${f.context} | ${f.token} | ${f.detail}`)
  if (fails.length === 0) {
    const sample = rows.map((r) => `${r.id} ${r.tokens[MAIN].color}`).join('、')
    const inv = rows.map((r) => `${r.id} ${r.tokens[INVERSE].color}`).join('、')
    console.log(`✓ FG1–FG3 | ${rows.length} 個主題情境:--foreground 不透明、疊在底色上與 neutral-9 同色;次要 / 弱化 / 停用仍半透明(${sample})`)
    console.log(`✓ IF1–IF2 | ${rows.length} 個主題情境:--inverse-fg 不透明、疊在反相底上與另一個主題的 --foreground 同色(${inv})`)
  }
  return fails.length
}

const key = (f) => `${f.rule}@${f.context}:${f.token}`

async function selftest(page) {
  const semantic = readFileSync(SEMANTIC, 'utf8')
  const FG_LINE = /(--foreground:\s*)var\(--color-neutral-9-opaque\);/
  if (!FG_LINE.test(semantic)) { console.log(`✗ ${INSTRUMENT_FAIL_MARKER} 對照組找不到 semantic.css 的 --foreground 那一行(改了寫法要同步改這裡)`); return false }
  const DARK_OPEN = /\[data-theme="dark"\]\s*\{/
  const INV_DARK = /(--inverse-fg:\s*)color-mix\(in srgb, var\(--color-black\) 85%, var\(--color-white\)\);/
  if (!INV_DARK.test(semantic)) { console.log(`✗ ${INSTRUMENT_FAIL_MARKER} 對照組找不到 semantic.css 深色的 --inverse-fg 那一行(改了寫法要同步改這裡)`); return false }
  const lightCtx = ['root', 'light', 'light-in-dark']
  const darkCtx = ['dark', 'dark-in-light']
  const cases = [
    { name: '改回半透明(黑 85%,改前的值)', patch: (s) => s.replace(FG_LINE, '$1var(--color-neutral-9);'),
      expect: lightCtx.map((c) => `FG1@${c}:${MAIN}`) },
    { name: '換成別的實色(neutral-8 實色:不透明但顏色不對)', patch: (s) => s.replace(FG_LINE, '$1var(--color-neutral-8-opaque);'),
      // --inverse-fg 是另一個主題 --foreground 的鏡射:--foreground 顏色錯,每個情境的 IF2 也一起紅(鏡射的那一邊錯了)
      expect: [...lightCtx, ...darkCtx].flatMap((c) => [`FG2@${c}:${MAIN}`, `IF2@${c}:${INVERSE}`]) },
    { name: '次要文字改成實色', patch: (s) => s.replace(/(--fg-secondary:\s*)var\(--color-neutral-8\);/, '$1var(--color-neutral-8-opaque);'),
      expect: [...lightCtx, ...darkCtx].map((c) => `FG3@${c}:--fg-secondary`) },
    { name: '深色主題另寫一份半透明的 --foreground', patch: (s) => s.replace(DARK_OPEN, (m) => `${m}\n  --foreground: var(--white-a85);`),
      // 淺色情境的 --inverse-fg 鏡射的是深色 --foreground → 淺色那三格 IF2 一起紅
      expect: [...darkCtx.flatMap((c) => [`FG1@${c}:${MAIN}`, `FG2@${c}:${MAIN}`]), ...lightCtx.map((c) => `IF2@${c}:${INVERSE}`)] },
    { name: '深色 --inverse-fg 改回半透明(黑 85%,BL-163 改前的值:疊出來同色、只差透明度)', patch: (s) => s.replace(INV_DARK, '$1var(--black-a85);'),
      expect: darkCtx.map((c) => `IF1@${c}:${INVERSE}`) },
    { name: '深色 --inverse-fg 換成別的實色(neutral-8 實色疊白:不透明但顏色不對)', patch: (s) => s.replace(INV_DARK, '$1color-mix(in srgb, var(--color-black) 65%, var(--color-white));'),
      expect: darkCtx.map((c) => `IF2@${c}:${INVERSE}`) },
  ]
  let ok = true
  const base = await run(page, bundleCss(AGGREGATOR))
  if (base.fails.length) { console.log(`✗ 現況應綠,實得 ${base.fails.map(key).join(', ')}`); ok = false } else console.log(`✓ 現況綠(${base.rows.length} 個情境)`)
  for (const c of cases) {
    const patched = c.patch(semantic)
    if (patched === semantic) { console.log(`✗ ${c.name}:注入沒有改到 semantic.css(寫法變了要同步改對照組)`); ok = false; continue }
    const got = (await run(page, bundleCss(AGGREGATOR, new Map([[SEMANTIC, patched]])))).fails.map(key).sort()
    const want = [...c.expect].sort()
    const same = got.length === want.length && got.every((k, i) => k === want[i])
    console.log(`${same ? '✓' : '✗'} 該紅:${c.name} —— 紅 ${got.length ? got.join(', ') : '(無)'}${same ? '' : `;期望 ${want.join(', ')}`}`)
    if (!same) ok = false
  }
  // 儀器:深色主題沒載進來(彙總檔路徑變了、覆寫段被拿掉)時,只量淺色會「全綠」—— 必須判儀器失效,不得當通過。
  let threw = null
  try { await measure(page, bundleCss(AGGREGATOR).replace(/\[data-theme="dark"\]/g, '[data-theme-gone]')) } catch (e) { threw = e }
  const instrOk = threw instanceof InstrumentError
  console.log(`${instrOk ? '✓' : '✗'} 該判儀器失效:出貨 CSS 讀不到深色主題(${threw ? String(threw.message).split('\n')[0] : '沒有攔下,照常量完'})`)
  if (!instrOk) ok = false
  console.log(ok ? '✓ 對照組:每種壞法只在預期的格子紅、現況綠(儀器有效)' : '✗ 對照組有一條沒照預期 —— 儀器無效')
  return ok
}

// 直接執行才開瀏覽器;被 import(只拿判定函式)時下面什麼都不做。
// try / catch / finally 放最外層:test-close-browsers-at-exit 只在最外層認得出「非預期例外沒有往外丟」
const direct = isDirectRun(import.meta.url)
const browser = direct ? await launchBrowserOrSkip({}, { hint: '這支只需要 Chromium,不需要 storybook 建置' }) : null
try {
  if (direct) {
    const page = await browser.newPage()
    if (process.argv.includes('--selftest')) process.exitCode = (await selftest(page)) ? 0 : 1
    else {
      // meta-test 注入用:環境變數指向另一份 semantic.css(暫存目錄裡的壞版本),主跑照常判;讀不到那份 = 儀器失效
      const override = process.env.FOREGROUND_OPAQUE_SEMANTIC
      let overrides = new Map()
      if (override) {
        try { overrides = new Map([[SEMANTIC, readFileSync(override, 'utf8')]]) } catch (e) { throw new InstrumentError(`FOREGROUND_OPAQUE_SEMANTIC 指的檔讀不到(${override}):${String(e?.message ?? e).split('\n')[0]}`) }
        console.log(`· 主跑改用 FOREGROUND_OPAQUE_SEMANTIC 指的 semantic.css(${override})`)
      }
      process.exitCode = report(await run(page, bundleCss(AGGREGATOR, overrides))) ? 1 : 0
    }
  }
} catch (e) {
  console.error(`✗ ${INSTRUMENT_FAIL_MARKER} ${String(e?.message ?? e).split('\n')[0]}`)
  process.exitCode = e instanceof InstrumentError ? 2 : 1
} finally {
  // 判定已印完才收尾:瀏覽器偶爾不肯關,直接 close() 每次要等 30 秒;meta-test 一次跑 6 趟就會撞到逾時
  await closeBrowsersAtExit([browser])
}
