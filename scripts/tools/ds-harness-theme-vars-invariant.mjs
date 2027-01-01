#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M32 「任何量測／閘在拿它的**綠燈**當證據前,必須先證明它**在該紅的時候會紅**」
 * 量測頁(scripts/lib/ds-source-harness.mjs compileDsCss)產出的主題變數 = 真實建置會產出的那一份(BL-394)。
 *
 * 為什麼有這支(2026-12-09 協調者實測):overlay-placement-invariant --shots 重拍的頭像特寫裡,沒照片的頭像是方形;
 * 預覽站 Avatar 總覽 --radius-full = 9999px、頭像本體 border-radius 9999px。原因:avatar.tsx 以行內 style 讀 `var(--radius-full)`,
 * radius.css 是 `@theme inline`,tailwind 只產出「被用到」的主題變數 —— 真實建置的掃描器會從 `var(--radius-full)` 抽出 `--radius-full`,
 * compileDsCss 修前只以空白與引號切候選,`var(--radius-full)` 不是候選,變數沒被產出,量測頁上的圓角變 0。
 * 同一個切法也漏掉 class 裡帶引號的(2026-12-26:0.1.0-beta.167 圖表的 `[&_.recharts-reference-line_[stroke='#ccc']]:stroke-divider` 沒編進來,
 * 量測頁上的參考線是套件的灰、不是 DS 的淡線)→ 現在抽字交給 Tailwind 正式的掃描器,跟真實建置同一支。
 *
 * @gate-contract
 *   保證: (1) 靜態:DS 原始碼(.ts / .tsx)裡每個 `var(--x)` 的 --x 只要是 DS 樣式 `@theme` 區塊宣告的主題變數,compileDsCss 編出的 CSS
 *         就有 `--x:` 宣告(量測頁與真實建置同一份變數);(2) 瀏覽器:量測頁(DS 原始碼打包進空白頁 + compileDsCss)與 Storybook
 *         (Avatar 展示「頭像內容與缺少資料時的顯示」)量同一顆沒照片的圓形頭像(size 40、無 alt),頭像本體的 computed border-radius 相等;
 *         (3) class 裡帶單引號、雙引號的寫法(QUOTED)編得出規則,量測頁上的元素真的吃到那個值。
 *   紅: 任一主題變數沒被產出 → 指名變數與原始碼出處,exit 1;兩邊圓角不相等 → 印兩邊的值,exit 1;帶引號的 class 沒編出來 → 指名那一條,exit 1。
 *       --selftest(對照組):compileDsCss 以修前的候選法(只用空白與引號切)重編 —— 靜態那一層必須紅、而且指名 PROBE_VAR,帶引號的兩條 class 也必須紅;
 *       量測頁上讀 PROBE_VAR 的元素必須紅(修前 0px ≠ PROBE_VALUE);用現行 CSS 兩者都綠、頭像圓角與 Storybook 相等,拿掉 --radius-full 宣告就不等。
 *       PROBE_VAR 是對照組自己帶的主題變數(只有量測頁的行內 style 讀它):修前候選法漏不漏得掉一個變數,看它在 DS 裡還有沒有別的讀法 ——
 *       任何一支 .css 寫了 var(--x),tailwind 就會產出它(2026-12-30:DateGrid 的樣式檔開始讀 --radius-full,拿它當對照的這一組就紅不了)。
 *   綠: 0 個沒產出的變數、兩邊圓角相等時 exit 0。只讀原始碼與建置;純幾何、無動畫,重複跑恆等。
 *       量不到(@theme 或 var() 引用裡讀不到 --radius-full、找不到頭像、Storybook 開不起來)= 儀器失效:印 INSTRUMENT-FAIL、exit 2,不讀成通過。
 *
 * 用法:
 *   node scripts/tools/ds-harness-theme-vars-invariant.mjs                 判定(靜態 + 瀏覽器;瀏覽器那層要 storybook-static,先 npm run build-storybook)
 *   node scripts/tools/ds-harness-theme-vars-invariant.mjs --selftest      對照組(同樣要 storybook-static)
 *   node scripts/tools/ds-harness-theme-vars-invariant.mjs --static=<dir>  量另一份 Storybook 建置(不檢查新舊)
 */
import fs from 'node:fs'
import path from 'node:path'
import { startA11yStaticServer } from '../lib/a11y-static-server.mjs'
import { closeBrowserBetweenRounds, INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip, openStory, requireFreshStorybookBuild } from '../lib/launch-browser.mjs'
import { InstrumentError, REPO_ROOT, bundleDsHarness, compileDsCss, dsSourceDir, dsSourceTexts, mountHarness, replaceOnce } from '../lib/ds-source-harness.mjs'
import { runSourceRows } from '../lib/ds-source-rows.mjs'
import { maskComments } from '../lib/source-comments.mjs'

const SELFTEST = process.argv.includes('--selftest')
const STATIC = process.argv.find((a) => a.startsWith('--static='))?.slice('--static='.length) ?? null
// 量具真的在讀的錨:BL-394 那一顆變數必須同時被解析成主題變數、也在原始碼的 var() 引用裡讀到(讀不到 = 解析壞了,儀器失效)
const ANCHOR_VAR = '--radius-full'
const STORY = { title: 'Design System/Components/Avatar/展示', name: '頭像內容與缺少資料時的顯示' }
const AVATAR_SEL = '[data-avatar-size="40"]'

// 帶引號的 class:量測頁的元素要真的吃到這個內距。單、雙引號各一
const QUOTED = [`[&[data-quoted='single']]:pt-[7px]`, `[&[data-quoted="double"]]:pt-[9px]`]
const QUOTED_WANT = ['7px', '9px']
// 對照組自己帶的主題變數:DS 裡沒有人讀它,只有量測頁一個元素以行內 style 讀 —— 跟 avatar.tsx 讀 --radius-full 同一種寫法
const PROBE_VAR = '--radius-harness-probe'
const PROBE_VALUE = '13px'
const PROBE_CSS = `@theme inline { ${PROBE_VAR}: ${PROBE_VALUE}; }\n`
/** 修前的切法(只給對照組):以空白與引號切開的字詞 */
const splitOnQuotes = (texts) => new Set(texts.flatMap((t) => t.split(/[\s"'`]+/)).filter(Boolean))

/** DS 樣式(.css)裡 `@theme` 區塊(含 inline / static)宣告的變數名 */
export function themeVariables(cssTexts) {
  const out = new Set()
  for (const css of cssTexts) {
    const text = maskComments(css, { kind: 'css' })
    for (const m of text.matchAll(/@theme\b[^{]*\{/g)) {
      let depth = 1
      let i = m.index + m[0].length
      const start = i
      while (i < text.length && depth > 0) { if (text[i] === '{') depth++; else if (text[i] === '}') depth--; i++ }
      for (const d of text.slice(start, i - 1).matchAll(/(--[A-Za-z0-9_-]+)\s*:/g)) out.add(d[1])
    }
  }
  return out
}

/** 編出的 CSS 裡有宣告的自訂屬性名 */
export function declaredVariables(css) {
  return new Set([...css.matchAll(/(--[A-Za-z0-9_-]+)\s*:/g)].map((m) => m[1]))
}

/** 純判定:原始碼用到的主題變數裡,哪些沒被產出(回 [{ name, from }]) */
export function missingThemeVars({ themeVars, refs, declared }) {
  const missing = []
  for (const [name, from] of refs) if (themeVars.has(name) && !declared.has(name)) missing.push({ name, from })
  return missing.sort((a, b) => a.name.localeCompare(b.name))
}

function walkCss(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules') continue
    const p = path.join(dir, e.name)
    if (e.isDirectory()) walkCss(p, out)
    else if (e.name.endsWith('.css')) out.push(fs.readFileSync(p, 'utf8'))
  }
  return out
}

/** 原始碼裡 var(--x) 的引用:名字 → 第一個出處(檔:行) */
function varRefs(root) {
  const refs = new Map()
  const srcDir = dsSourceDir(root)
  const files = []
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name === 'node_modules') continue
      const p = path.join(dir, e.name)
      if (e.isDirectory()) walk(p)
      else if (/\.tsx?$/.test(e.name)) files.push(p)
    }
  }
  walk(srcDir)
  for (const f of files) {
    const lines = fs.readFileSync(f, 'utf8').split('\n')
    lines.forEach((line, i) => {
      for (const m of line.matchAll(/var\(\s*(--[A-Za-z0-9_-]+)/g)) if (!refs.has(m[1])) refs.set(m[1], `${path.relative(root, f)}:${i + 1}`)
    })
  }
  return refs
}

async function staticLayer(pickCandidates) {
  const themeVars = themeVariables([...walkCss(dsSourceDir(REPO_ROOT)), PROBE_CSS])
  const refs = varRefs(REPO_ROOT)
  if (refs.has(PROBE_VAR)) throw new InstrumentError(`DS 原始碼(${refs.get(PROBE_VAR)})讀了對照組專用的 ${PROBE_VAR} —— 對照組的變數不能有別的讀法,換一個名字`)
  refs.set(PROBE_VAR, '這支閘的量測頁')
  if (!themeVars.has(ANCHOR_VAR)) throw new InstrumentError(`DS 樣式的 @theme 區塊裡讀不到 ${ANCHOR_VAR}(共 ${themeVars.size} 個)—— @theme 解析壞了`)
  if (!refs.has(ANCHOR_VAR)) throw new InstrumentError(`原始碼的 var() 引用裡讀不到 ${ANCHOR_VAR}(共 ${refs.size} 個)—— 引用解析壞了`)
  if (dsSourceTexts(REPO_ROOT).length === 0) throw new InstrumentError('讀不到 DS 原始碼')
  const css = await compileDsCss({ root: REPO_ROOT, extraSources: [HARNESS], pickCandidates, appendCss: PROBE_CSS })
  return { css, missing: missingThemeVars({ themeVars, refs, declared: declaredVariables(css) }), used: [...refs.keys()].filter((n) => n !== PROBE_VAR && themeVars.has(n)).length }
}

const HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { Avatar } from '@/design-system/components/Avatar/avatar'
createRoot(document.getElementById('root')).render(<main id="ready"><Avatar size={40} color="yellow" /><i data-quoted="single" className={"${QUOTED[0]}"} /><i data-quoted="double" className={'${QUOTED[1]}'} /><i data-probe="" style={{ borderRadius: 'var(${PROBE_VAR})' }} /></main>)
`

const radiusOf = (sel) => {
  const els = [...document.querySelectorAll(sel)]
  const el = els[els.length - 1]
  if (!el) return null
  const probe = document.querySelector('[data-probe]')
  return { probe: probe && getComputedStyle(probe).borderRadius, quoted: ['single', 'double'].map((q) => { const e = document.querySelector(`[data-quoted="${q}"]`); return e && getComputedStyle(e).paddingTop }), radius: getComputedStyle(el).borderRadius, w: el.getBoundingClientRect().width, h: el.getBoundingClientRect().height }
}

async function browserLayer(cssList) {
  const root = STATIC ? path.resolve(STATIC) : path.join(REPO_ROOT, 'storybook-static')
  if (!STATIC) requireFreshStorybookBuild(root, ['packages/design-system/src/components/Avatar/avatar.tsx', 'packages/design-system/src/components/Avatar/avatar.stories.tsx', 'packages/design-system/src/tokens/radius/radius.css'])
  const index = JSON.parse(fs.readFileSync(path.join(root, 'index.json'), 'utf8'))
  const entry = Object.values(index.entries ?? {}).find((e) => e.type === 'story' && e.title === STORY.title && e.name === STORY.name)
  if (!entry) throw new InstrumentError(`Storybook 建置裡找不到「${STORY.title} › ${STORY.name}」`)
  const server = await startA11yStaticServer({ rootDirectory: root })
  const browser = await launchBrowserOrSkip({}, { cleanup: () => server.stop?.(), hint: 'ds-harness-theme-vars-invariant 要 Chromium' })
  try {
    const page = await browser.newPage({ deviceScaleFactor: 1, viewport: { width: 1280, height: 800 } })
    await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(entry.id)}&viewMode=story`, { waitFor: AVATAR_SEL, settleFrames: 3, label: entry.id })
    const sb = await page.evaluate(radiusOf, AVATAR_SEL)
    if (!sb) throw new InstrumentError('Storybook 頁上找不到 size 40 的頭像')
    const code = await bundleDsHarness({ root: REPO_ROOT, harness: HARNESS, harnessName: 'ds-harness-theme-vars.tsx' })
    const harness = []
    for (const css of cssList) {
      const { dispose } = await mountHarness(page, code, '#ready')
      try {
        await page.addStyleTag({ content: css })
        const got = await page.evaluate(radiusOf, AVATAR_SEL)
        if (!got) throw new InstrumentError('量測頁上找不到 size 40 的頭像')
        harness.push(got)
      } finally { dispose() }
    }
    return { sb, harness }
  } finally {
    await closeBrowserBetweenRounds(browser)
    await server.stop?.()
  }
}

/** BL-1568:檢查故意弄壞時換上整棵樹都沒有的 class,量測頁也要編出它的樣式 —— 沒有就等於沒弄壞,那一列照樣綠 */
const newClassMutant = () => runSourceRows({
  name: '弄壞時換上新 class', selftest: true,
  harness: `
import { createRoot } from 'react-dom/client'
import { Badge } from '@/design-system/components/Badge/badge'
window.__show = () => {}
createRoot(document.getElementById('root')).render(<div data-harness-ready="" data-case="badge"><Badge count={12} /></div>)
`,
  rows: [{ id: 'badge-padding', group: 'badge', show: 'badge', what: '徽章左內距不是 37px', run: async ({ page }) => {
    const got = await page.evaluate(() => getComputedStyle(document.querySelector('[data-case="badge"] > *')).paddingLeft)
    return [got !== '37px', got]
  } }],
  mutants: [{ id: 'new-class', group: 'badge', what: '換上 !pl-[37px]', file: 'components/Badge/badge.tsx', red: ['badge-padding'], apply: (src) => replaceOnce(src, /className=\{cn\(badgeVariants/u, `className={cn('!pl-${'[37px]'}', badgeVariants`) }],
})

async function main() {
  const lines = []
  let red = 0
  if (!SELFTEST) {
    const s = await staticLayer()
    for (const m of s.missing) { lines.push(`✗ 主題變數 ${m.name} 沒被量測頁產出(原始碼 ${m.from} 讀它)`); red++ }
    if (!s.missing.length) lines.push(`✓ 原始碼用到的 ${s.used} 個主題變數,量測頁全部產出`)
    const b = await browserLayer([s.css])
    const ok = b.sb.radius === b.harness[0].radius
    if (!ok) red++
    lines.push(`${ok ? '✓' : '✗'} 沒照片的頭像圓角:Storybook ${b.sb.radius}、量測頁 ${b.harness[0].radius}`)
    QUOTED.forEach((c, i) => { const hit = b.harness[0].quoted[i] === QUOTED_WANT[i]; if (!hit) red++; lines.push(`${hit ? '✓' : '✗'} 帶引號的 class ${c}:量測頁內距 ${b.harness[0].quoted[i]}(應 ${QUOTED_WANT[i]})`) })
  } else {
    const now = await staticLayer()
    const before = await staticLayer(splitOnQuotes)
    const names = before.missing.map((m) => m.name)
    const c1 = now.missing.length === 0 && names.includes(PROBE_VAR)
    lines.push(`${c1 ? '✓' : '✗'} 靜態對照:現行 0 個沒產出;修前候選法 ${names.length} 個沒產出${names.includes(PROBE_VAR) ? `(含 ${PROBE_VAR})` : `(沒指名 ${PROBE_VAR})`}`)
    if (!c1) red++
    // 第三份 = 現行 CSS 拿掉 --radius-full 的宣告:證明「頭像圓角 = Storybook」那個比對在變數沒產出時會不等
    const noAnchor = now.css.replace(new RegExp(`${ANCHOR_VAR}\\s*:[^;}]*;?`, 'g'), '')
    const b = await browserLayer([now.css, before.css, noAnchor])
    const [p, p0] = b.harness.map((h) => h.probe)
    const c2 = b.sb.radius === b.harness[0].radius && b.sb.radius !== b.harness[2].radius && p === PROBE_VALUE && p0 !== PROBE_VALUE
    lines.push(`${c2 ? '✓' : '✗'} 瀏覽器對照:頭像 Storybook ${b.sb.radius}、量測頁現行 ${b.harness[0].radius}(應相等)、拿掉 ${ANCHOR_VAR} 宣告 ${b.harness[2].radius}(應不等);讀 ${PROBE_VAR} 的元素現行 ${p}(應 ${PROBE_VALUE})、修前 ${p0}(應不等)`)
    if (!c2) red++
    const [q, q0] = b.harness.map((h) => h.quoted)
    const c3 = QUOTED_WANT.every((w, i) => q[i] === w && q0[i] !== w)
    lines.push(`${c3 ? '✓' : '✗'} 帶引號的 class 對照:現行 ${q.join(' / ')}(應 ${QUOTED_WANT.join(' / ')})、修前 ${q0.join(' / ')}(兩條都應不等)`)
    if (!c3) red++
    if (await newClassMutant()) { lines.push('✗ 弄壞時換上新 class:該紅的那一列沒紅(見上)'); red++ }
  }
  for (const l of lines) console.log(l)
  console.log(red ? `❌ ${red} 項紅` : (SELFTEST ? '✅ 對照組兩面都成立' : '✅ 量測頁與真實建置同一份主題變數'))
  process.exit(red ? 1 : 0)
}

main().catch((e) => {
  if (e instanceof InstrumentError) { console.error(`${INSTRUMENT_FAIL_MARKER} ${e.message}`); process.exit(2) }
  console.error(e)
  process.exit(2)
})
