// 試跑用,不收進正式版:中文 500 粗細在這台由哪個字面畫、墨量多少;現在的字型設定與 trial-fonts-3.css 並排拍圖,並核對 local() 的名字對不對得到
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { startA11yStaticServer } from './a11y-static-server.mjs'
import { launchBrowser, openStory } from './launch-browser.mjs'
const out = process.argv[2], os = { win32: 'windows', darwin: 'mac' }[process.platform] ?? process.platform, windows = process.platform === 'win32'
mkdirSync(out, { recursive: true })
const lines = [], log = (line) => { console.log(line); lines.push(line) }
const part = async (name, run) => { try { await run() } catch (error) { log(`✗ 沒量到:${name} —— ${String(error.message).split('\n').slice(0, 4).join(' ')}`) } }
const menuFont = (...face) => execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', 'scripts/lib/trial-menu-font.ps1', ...face], { encoding: 'utf8' }).trim().split('\n')[0]
const now = readFileSync('packages/design-system/src/tokens/typography/typography.css', 'utf8').match(/--font-sans:([\s\S]*?);/)[1].replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').trim()
// @theme 照 Tailwind 的產出放進圖層,不然權重會蓋過 :lang 那幾條;@font-face 留在最外層
const proposal = readFileSync('scripts/lib/trial-fonts-3.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@theme \{([\s\S]*?)\n\}/, '@layer theme{:root{$1}}')
if (!proposal.includes('@layer theme{:root{') || !proposal.includes('@font-face')) throw new Error('字型草稿轉不過來')
const ORDERS = [['現在', `@layer theme{:root{--font-sans:${now}}}`], ['v3', proposal]]
const LANGS = ['zh-Hant', 'zh-Hans', 'ja', 'ko'], WEIGHTS = [400, 500, 700], HAN = '確認刪除專案', LATIN = ' Delete 123', MARKS = '，。'
const all = [...new Set(readdirSync('packages/design-system/src', { recursive: true }).map(String).filter((file) => file.endsWith('.stories.tsx')).flatMap((file) => readFileSync(join('packages/design-system/src', file), 'utf8').match(/\p{Script=Han}/gu) ?? []))].join('')
const say = (fonts) => fonts.map((font) => `${font.familyName}(${font.postScriptName})${font.glyphCount} 字`).join(' + ')
const head = (css) => `<meta charset=utf-8><style>*{margin:0}body{font-family:var(--font-sans);color:#000;background:#fff}section{padding:6px 12px 10px}small{font:12px/1.6 sans-serif;color:#666}p{white-space:nowrap;line-height:1.5}span{display:inline-block;white-space:pre}${css}</style>`
const sheet = (css, size) => `<html lang="en">${head(css)}${LANGS.map((lang) => `<section lang="${lang}"><small>lang=${lang}</small>${WEIGHTS.map((weight) => `<p style="font-size:${size}px;font-weight:${weight}" data-at="${lang}/${weight}"><span>${HAN}</span><span>${LATIN}</span><span>${MARKS}</span></p>`).join('')}</section>`).join('')}</html>`
const attr = (html) => html.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
const pair = () => `<!doctype html><meta charset=utf-8><body style="margin:12px;background:#fff">${`<div style="display:flex;gap:16px">${ORDERS.map(([name, css]) => `<div><div style="font:14px sans-serif;color:#666;border-bottom:1px solid #ddd;padding:0 12px 4px">${name}(每組由上到下:400 / 500 / 700)</div><iframe style="width:600px;height:900px;border:0" srcdoc="${attr(sheet(css, 30))}"></iframe></div>`).join('')}</div>`}</body>`
const ready = (frame) => frame.evaluate(async () => { await Promise.allSettled([...document.fonts].map((face) => face.load())); await document.fonts.ready; await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))) })

async function measure(tag) {
  const browser = await launchBrowser({ ignoreDefaultArgs: ['--hide-scrollbars'] })
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } }), cdp = await page.context().newCDPSession(page)
  await cdp.send('DOM.enable'); await cdp.send('CSS.enable')
  const fontsOf = async (selector, session = cdp, from = page) => {
    const { root } = await session.send('DOM.getDocument', { depth: -1 }), { nodeId } = await session.send('DOM.querySelector', { nodeId: root.nodeId, selector })
    for (let attempt = 0; attempt < 20; attempt++) {
      await from.evaluate((css) => document.querySelector(css).getBoundingClientRect().height, selector)
      const { fonts } = await session.send('CSS.getPlatformFontsForNode', { nodeId })
      if (fonts.length) return fonts
      await from.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
    }
    throw new Error(`讀不到 ${selector} 用哪套字型`)
  }
  await part(`${tag} 粗細對照圖`, async () => {
    const shot = await browser.newPage({ viewport: { width: 1260, height: 960 }, deviceScaleFactor: 2 })
    await shot.setContent(pair(), { waitUntil: 'load' })
    for (const frame of shot.frames()) await ready(frame)
    await shot.screenshot({ path: join(out, `v3-${os}-${tag}-粗細對照.png`) })
    await shot.close()
  })
  await part(`${tag} 每一行的字型`, async () => {
    log(`── ${tag}:每一行實際用到的字型(${HAN} | ${LATIN.trim()} | ${MARKS})`)
    for (const [name, css] of ORDERS) {
      await page.setContent(sheet(css, 16)); await ready(page)
      for (const lang of LANGS) for (const weight of WEIGHTS) {
        const row = []
        for (const nth of [1, 2, 3]) row.push(say(await fontsOf(`[data-at="${lang}/${weight}"] span:nth-child(${nth})`)))
        log(`${name} ${lang} ${weight}:${row.join(' | ')}`)
      }
    }
  })
  await part(`${tag} 墨量`, async () => {
    log(`── ${tag}:墨量(把每個像素的深度加起來,100% 縮放;括號是跟同一組 400 的比)`)
    for (const [name, css] of ORDERS) for (const size of [14, 20]) {
      await page.setContent(sheet(css, size)); await ready(page)
      for (const lang of LANGS) {
        const ink = { 中文: [], 英數: [] }
        for (const weight of WEIGHTS) for (const [key, nth] of [['中文', 1], ['英數', 2]]) {
          const shot = (await page.locator(`[data-at="${lang}/${weight}"] span:nth-child(${nth})`).screenshot()).toString('base64')
          ink[key].push(await page.evaluate(async (data) => {
            const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob()), canvas = new OffscreenCanvas(image.width, image.height), context = canvas.getContext('2d')
            context.drawImage(image, 0, 0)
            const { data: rgba } = context.getImageData(0, 0, image.width, image.height)
            let sum = 0
            for (let i = 0; i < rgba.length; i += 4) sum += 255 - (rgba[i] + rgba[i + 1] + rgba[i + 2]) / 3
            return Math.round(sum / 255)
          }, shot))
        }
        log(`${name} ${lang} ${size}px 400/500/700:${Object.entries(ink).map(([key, [a, b, c]]) => `${key} ${a} / ${b}(${(b / a).toFixed(2)})/ ${c}(${(c / a).toFixed(2)})`).join(';')}`)
      }
    }
  })
  await part(`${tag} 500 的寬`, async () => {
    log(`── ${tag}:500 的寬(px)「永」十個字 | ，。、「」五個,14 / 16 / 20px`)
    for (const [name, css] of ORDERS) {
      await page.setContent(`<html lang="en">${head(css)}${LANGS.map((lang) => `<section lang="${lang}"><span style="font-weight:500"></span></section>`).join('')}</html>`); await ready(page)
      const rows = await page.evaluate((langs) => langs.map((lang) => { const e = document.querySelector(`[lang="${lang}"] span`), width = (text) => [14, 16, 20].map((size) => { e.style.fontSize = `${size}px`; e.textContent = text; return Math.round(e.getBoundingClientRect().width * 100) / 100 }).join(' / '); return `${lang}:${width('永'.repeat(10))} | ${width('，。、「」')}` }), LANGS)
      for (const row of rows) log(`${name} ${row}`)
    }
  })
  await part(`${tag} 全部中文字`, async () => {
    log(`── ${tag}:範例用到的 ${[...all].length} 個不同中文字由誰畫(字重 400 / 500)`)
    for (const [name, css] of ORDERS) for (const lang of [...LANGS, 'en']) {
      const row = []
      for (const weight of [400, 500]) { await page.setContent(`<html lang="${lang}">${head(css)}<div style="font-weight:${weight}">${all}</div></html>`); await ready(page); row.push(say(await fontsOf('div'))) }
      log(`${name} ${lang}:${row.join(' / ')}`)
    }
  })
  await part(`${tag} 三張元件圖`, async () => {
    log(`── ${tag}:元件圖(範例頁的語言是 en)`)
    const server = await startA11yStaticServer({ rootDirectory: join(process.cwd(), 'storybook-static'), defaultFile: 'iframe.html' })
    for (const [name, id, selector, text] of [['對話框', 'design-system-components-dialog-展示--open-snapshot', '[role="dialog"]', '[role="dialog"] h2'], ['表格列', 'design-system-components-datatable-展示--pinned-columns', '[data-row-index]', 'h2, h3'], ['標題列', 'design-system-patterns-header-anatomy--with-tabs', '[role="tab"]', '[role="tab"]']]) {
      const story = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 1100, height: 720 } }), session = await story.context().newCDPSession(story)
      await session.send('DOM.enable'); await session.send('CSS.enable')
      await openStory(story, `${server.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`, { waitFor: (css) => document.querySelector(css), waitForArg: selector })
      for (const [order, css] of ORDERS) {
        if (order === 'v3') { await story.addStyleTag({ content: css }); await ready(story) }
        await story.waitForTimeout(600)
        await story.screenshot({ path: join(out, `v3-${os}-${tag}-${name}-${order}.png`) })
        log(`${name} ${order}「${await story.evaluate((s) => `${document.querySelector(s).textContent.trim().slice(0, 16)}」字重 ${getComputedStyle(document.querySelector(s)).fontWeight}、高 ${document.querySelector(s).getBoundingClientRect().height}`, text)}:${say(await fontsOf(text, session, story))}`)
      }
      await story.close()
    }
    await server.close?.()
  })
  return { browser, page }
}


// ── 英數字逐像素比:同一頁兩份字型設定,每一格位置固定,一格一格比
const LATINS = ['Delete 123 Acme, (2026/07/10) —', 'ÀÉ ß Ω Я', '▶ ◀'], LEFT = [10, 360, 500], ROW = 30
const COMBOS = [14, 16, 20].flatMap((size) => [400, 500, 600, 700].flatMap((weight) => ['normal', 'italic'].map((style) => ({ size, weight, style }))))
const latinPage = (css) => `<!doctype html><html lang="en">${head(css)}<body style="position:relative;height:${COMBOS.length * ROW}px">${COMBOS.flatMap(({ size, weight, style }, row) => LATINS.map((text, col) => `<div data-k="${size}/${weight}/${style}/${col}" style="position:absolute;white-space:pre;left:${LEFT[col]}px;top:${row * ROW}px;font:${style} ${weight} ${size}px/${ROW}px var(--font-sans)">${text}</div>`)).join('')}</body></html>`
const LATIN_CELLS = COMBOS.flatMap(({ size, weight, style }, row) => LATINS.map((text, col) => ({ name: `${size}px ${weight}${style === 'italic' ? ' 斜體' : ''}「${text}」`, col, x: LEFT[col] - 6, y: row * ROW, w: [340, 130, 120][col], h: ROW })))
// ── 粗細墨量頁:每一格位置固定,Firefox 與 Safari 的截圖也切得準
const inkPage = (css) => `<!doctype html><html lang="en">${head(css)}<body style="position:relative;height:${LANGS.length * WEIGHTS.length * 46}px">${LANGS.flatMap((lang, l) => WEIGHTS.flatMap((weight, w) => [[HAN, 10], [LATIN.trim(), 220]].map(([text, left]) => `<div lang="${lang}" style="position:absolute;white-space:pre;left:${left}px;top:${(l * 3 + w) * 46}px;font-size:28px;line-height:46px;font-weight:${weight}">${text}</div>`))).join('')}</body></html>`
const INK_CELLS = LANGS.flatMap((lang, l) => WEIGHTS.flatMap((weight, w) => [['中文', 4, 200], ['英數', 214, 200]].map(([kind, x, width]) => ({ lang, weight, kind, x, y: (l * 3 + w) * 46, w: width, h: 46 }))))
/** 兩張截圖一格一格比:差幾個像素、各自的墨量。`scale` = 截圖一個 CSS px 是幾個像素 */
const cellsOf = (page, a, b, cells, scale) => page.evaluate(async ([a, b, cells, scale]) => {
  const load = async (data) => { const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob()), context = new OffscreenCanvas(image.width, image.height).getContext('2d', { willReadFrequently: true }); context.drawImage(image, 0, 0); return context }
  const [left, right] = [await load(a), await load(b)]
  return cells.map(({ x, y, w, h }) => {
    const box = [x * scale, y * scale, w * scale, h * scale].map(Math.round), p = left.getImageData(...box).data, q = right.getImageData(...box).data
    let diff = 0, inkA = 0, inkB = 0
    for (let i = 0; i < p.length; i += 4) { if (p[i] !== q[i] || p[i + 1] !== q[i + 1] || p[i + 2] !== q[i + 2]) diff++; inkA += 255 - (p[i] + p[i + 1] + p[i + 2]) / 3; inkB += 255 - (q[i] + q[i + 1] + q[i + 2]) / 3 }
    return { diff, inkA: Math.round(inkA / 255), inkB: Math.round(inkB / 255) }
  })
}, [a, b, cells, scale])
const reportLatin = (who, results) => {
  const off = results.map((one, i) => ({ ...one, ...LATIN_CELLS[i] })).filter((one) => one.diff), blank = results.filter((one) => one.inkA < 5).length
  log(`${who}:${results.length} 格,${off.length} 格有差${blank ? `;✗ ${blank} 格是空白的,量不到` : ''}${[0, 1, 2].map((col) => `;「${LATINS[col]}」${off.filter((one) => one.col === col).length} 格`).join('')}`)
  for (const one of off.slice(0, 60)) log(`  有差 ${one.name}:${one.diff} 個像素,墨量 ${one.inkA} → ${one.inkB}`)
  return off.length
}
const reportInk = (who, results) => {
  for (const [side, key] of [['現在', 'inkA'], ['v3', 'inkB']]) for (const lang of LANGS) log(`${who} ${side} ${lang} 28px 400/500/700:${['中文', '英數'].map((kind) => { const [x, y, z] = WEIGHTS.map((weight) => results[INK_CELLS.findIndex((cell) => cell.lang === lang && cell.weight === weight && cell.kind === kind)][key]); return `${kind} ${x} / ${y}(${(y / x).toFixed(2)})/ ${z}(${(z / x).toFixed(2)})` }).join(';')}`)
}
async function latin(tag, browser) {
  const page = await browser.newPage({ viewport: { width: 660, height: 760 } })
  for (const deviceScaleFactor of [1, 1.5, 2]) await part(`${tag} 英數字逐像素 ${deviceScaleFactor}`, async () => {
    const shots = {}
    for (const [name, css] of [...ORDERS, ['現在(再拍一次)', ORDERS[0][1]], ['故意換字型', `${ORDERS[0][1]}:root{--font-sans:Arial!important}`]]) {
      const shot = await browser.newPage({ viewport: { width: 660, height: 760 }, deviceScaleFactor })
      await shot.setContent(latinPage(css)); await ready(shot)
      shots[name] = (await shot.screenshot({ fullPage: true })).toString('base64')
      await shot.close()
    }
    if (reportLatin(`${tag} 縮放 ${deviceScaleFactor} 現在 ↔ v3`, await cellsOf(page, shots.現在, shots.v3, LATIN_CELLS, deviceScaleFactor)) && deviceScaleFactor === 2) for (const name of ['現在', 'v3']) writeFileSync(join(out, `v3-${os}-${tag}-英數字-${name}.png`), Buffer.from(shots[name], 'base64'))
    const same = (await cellsOf(page, shots.現在, shots['現在(再拍一次)'], LATIN_CELLS, deviceScaleFactor)).filter((one) => one.diff).length, broken = (await cellsOf(page, shots.現在, shots.故意換字型, LATIN_CELLS, deviceScaleFactor)).filter((one) => one.diff).length
    log(`  對照:同一份拍兩次 ${same} 格有差(要 0);故意換成 Arial ${broken} 格有差(要 > 0)`)
  })
  await part(`${tag} 英數字的字面`, async () => {
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('DOM.enable'); await cdp.send('CSS.enable')
    for (const [name, css] of ORDERS) {
      await page.setContent(latinPage(css)); await ready(page)
      const { root } = await cdp.send('DOM.getDocument', { depth: -1 })
      for (const weight of [400, 500, 600, 700]) for (const style of ['normal', 'italic']) {
        const row = []
        for (const col of [0, 1, 2]) {
          const selector = `[data-k="16/${weight}/${style}/${col}"]`, { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector })
          let fonts = []
          for (let attempt = 0; attempt < 20 && !fonts.length; attempt++) { await page.evaluate((css) => document.querySelector(css).getBoundingClientRect().height, selector); fonts = (await cdp.send('CSS.getPlatformFontsForNode', { nodeId })).fonts; if (!fonts.length) await ready(page) }
          row.push(say(fonts))
        }
        log(`${tag} ${name} ${weight}${style === 'italic' ? ' 斜體' : ''}:${row.join(' | ')}`)
      }
    }
  })
  await page.close()
}
const SENTENCE = '您還沒設定專案的負責人，請先選擇一位再進行下一步'
async function sizes(browser) {
  await part('字寬', async () => {
    const page = await browser.newPage()
    log(`── 寬(px,zh-Hant)14 / 16 / 20px:「${SENTENCE}」|「永」十個字 | ，。、「」五個`)
    for (const [name, css] of ORDERS) {
      await page.setContent(`<html lang="zh-Hant">${head(css)}<span></span></html>`); await ready(page)
      for (const weight of WEIGHTS) log(`${name} ${weight}:${await page.evaluate(([texts, weight]) => { const e = document.querySelector('span'); e.style.fontWeight = weight; return texts.map((text) => [14, 16, 20].map((size) => { e.style.fontSize = `${size}px`; e.textContent = text; return Math.round(e.getBoundingClientRect().width * 100) / 100 }).join(' / ')).join(' | ') }, [[SENTENCE, '永'.repeat(10), '，。、「」'], weight])}`)
    }
    await page.close()
  })
  await part('大字', async () => {
    for (const [name, css] of ORDERS) {
      const page = await browser.newPage({ viewport: { width: 1000, height: 400 }, deviceScaleFactor: 2 })
      await page.setContent(`<html lang="zh-Hant">${head(css)}<div style="display:inline-block;padding:16px;font-size:160px;line-height:1.2;font-weight:400;white-space:nowrap;background:#fff">骨直令角戶</div></html>`); await ready(page)
      await page.locator('div').screenshot({ path: join(out, `v3-${os}-大字-${name}.png`) })
      await page.close()
    }
  })
  await part('元件尺寸', async () => {
    const server = await startA11yStaticServer({ rootDirectory: join(process.cwd(), 'storybook-static'), defaultFile: 'iframe.html' })
    const round = (n) => Math.round(n * 100) / 100
    let total = 0, taller = 0, wider = 0, most = [0, 0]
    for (const [name, id, selector] of [['按鈕', 'design-system-components-button-展示--default', '#storybook-root button'], ['表格列', 'design-system-components-datatable-展示--pinned-columns', '[data-row-index]'], ['表格列(自動高)', 'design-system-components-datatable-展示--row-auto-height', '[data-row-index]'], ['表格欄標題', 'design-system-components-datatable-展示--pinned-columns', '[role="columnheader"]'], ['標題列分頁', 'design-system-patterns-header-anatomy--with-tabs', '[role="tab"]'], ['標題列', 'design-system-patterns-header-anatomy--with-tabs', '#storybook-root header'], ['對話框標題', 'design-system-components-dialog-展示--open-snapshot', '[role="dialog"] h2'], ['對話框', 'design-system-components-dialog-展示--open-snapshot', '[role="dialog"]'], ['對話框的按鈕', 'design-system-components-dialog-展示--open-snapshot', '[role="dialog"] button']]) {
      const page = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 1100, height: 720 } })
      await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`, { waitFor: (css) => document.querySelector(css), waitForArg: selector })
      const rects = () => page.evaluate((css) => [...document.querySelectorAll(css)].map((el) => { const { width, height } = el.getBoundingClientRect(); return { text: el.textContent.trim().slice(0, 12), width, height } }), selector)
      const before = await rects(); await page.addStyleTag({ content: proposal }); await ready(page); await page.waitForTimeout(600); const after = await rects()
      if (before.length !== after.length) log(`✗ ${name}:換字型前後個數不同(${before.length} → ${after.length}),下面逐個比不準`)
      const pairs = before.map((one, i) => [one, after[i] ?? one]), h = pairs.filter(([x, y]) => Math.abs(x.height - y.height) > 0.01), w = pairs.filter(([x, y]) => Math.abs(x.width - y.width) > 0.01), max = (list, key) => Math.max(0, ...list.map(([x, y]) => Math.abs(x[key] - y[key])))
      total += before.length; taller += h.length; wider += w.length; most = [Math.max(most[0], max(h, 'height')), Math.max(most[1], max(w, 'width'))]
      log(`${name} ${before.length} 個:高變了 ${h.length} 個(最多 ${round(max(h, 'height'))}px)、寬變了 ${w.length} 個(最多 ${round(max(w, 'width'))}px)${w.slice(0, 3).map(([x, y]) => `「${x.text}」${round(x.width)} → ${round(y.width)}`).join('、')}`)
      await page.close()
    }
    log(`合計 ${total} 個:高變了 ${taller} 個(最多 ${round(most[0])}px)、寬變了 ${wider} 個(最多 ${round(most[1])}px)`)
    await server.close?.()
  })
}
/** 不是 Playwright 開的瀏覽器(Firefox、Safari):`shoot(html)` 回截圖與縮放,比對在 Chrome 裡做 */
async function foreign(who, browser, shoot) {
  const page = await browser.newPage(), shots = {}
  for (const [name, css] of ORDERS) for (const [kind, html] of [['英數', latinPage(css)], ['墨量', inkPage(css)]]) shots[`${kind}/${name}`] = await shoot(html, `${kind}-${name}`)
  reportLatin(`${who} 現在 ↔ v3`, await cellsOf(page, shots['英數/現在'].png, shots['英數/v3'].png, LATIN_CELLS, shots['英數/現在'].scale))
  reportInk(who, await cellsOf(page, shots['墨量/現在'].png, shots['墨量/v3'].png, INK_CELLS, shots['墨量/現在'].scale))
  await page.close()
}

const first = await measure(windows ? '甲英文版' : '原樣')
await part('local() 對不對得到', async () => {
  log('── local() 的名字一個一個試')
  await first.page.setContent(`<html>${head('')}</html>`)
  const wanted = [...new Set([...[...proposal.matchAll(/local\("([^"]+)"\)/g)].map((match) => match[1]), 'Yu Gothic UI', 'Yu Gothic UI Regular', 'YuGothicUI-Regular', '這個名字不存在'])]
  for (const [name, state] of await first.page.evaluate((names) => Promise.all(names.map(async (name) => { try { await new FontFace('probe', `local("${name}")`).load(); return [name, '對得到'] } catch (error) { return [name, `對不到(${error.name})`] } })), wanted)) log(`local("${name}"):${state}`)
})
log(`Chrome ${first.browser.version()}`)
await latin(windows ? 'Chrome-甲' : 'Chrome', first.browser)
await sizes(first.browser)
await part('Edge', async () => {
  process.env.GOVERNANCE_BROWSER_CHANNEL = 'msedge'
  try { const edge = await launchBrowser(); log(`Edge ${edge.version()}`); await latin('Edge', edge); await edge.close() } finally { process.env.GOVERNANCE_BROWSER_CHANNEL = 'chrome' }
})
if (os === 'mac') await part('Safari', async () => {
  const pages = new Map(), server = createServer((request, response) => { response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); response.end(pages.get(request.url) ?? '') })
  await new Promise((done) => server.listen(0, '127.0.0.1', done))
  const child = spawn('safaridriver', ['-p', '4498'], { stdio: 'ignore' }), call = async (method, path, body) => { const response = await fetch(`http://127.0.0.1:4498${path}`, { method, body: body && JSON.stringify(body), headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(60_000) }), json = await response.json(); if (!response.ok) throw new Error(JSON.stringify(json.value).slice(0, 200)); return json.value }
  try {
    for (let i = 0; i < 40; i++) { try { await call('GET', '/status'); break } catch { await new Promise((done) => setTimeout(done, 250)) } }
    const { sessionId, capabilities } = await call('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'safari' } } }), base = `/session/${sessionId}`
    log(`Safari ${capabilities?.browserVersion}`)
    await call('POST', `${base}/window/rect`, { width: 700, height: 1000 })
    await foreign('Safari', first.browser2 ?? (first.browser2 = await launchBrowser()), async (html, name) => {
      pages.set(`/${encodeURIComponent(name)}`, html)
      await call('POST', `${base}/url`, { url: `http://127.0.0.1:${server.address().port}/${encodeURIComponent(name)}` })
      await new Promise((done) => setTimeout(done, 1000))
      const [width, height] = await call('POST', `${base}/execute/sync`, { script: 'return [innerWidth, innerHeight]', args: [] }), png = await call('GET', `${base}/screenshot`)
      if (height < COMBOS.length * ROW) log(`Safari 視窗只有 ${height}px 高,最下面幾行截不到`)
      return { png, scale: Buffer.from(png, 'base64').readUInt32BE(16) / width }
    })
    await call('DELETE', base).catch(() => {})
  } finally { child.kill(); server.close(); await first.browser2?.close() }
})
await first.browser.close()
if (windows) {
  await part('乙', async () => {
    log(menuFont('Microsoft JhengHei UI'))
    try { const second = await measure('乙繁中版'); await latin('Chrome-乙', second.browser); await second.browser.close() } finally { log(menuFont('Segoe UI')) }
  })
  await part('Firefox', async () => {
    const firefox = ['C:\\Program Files\\Mozilla Firefox\\firefox.exe', 'C:\\Program Files (x86)\\Mozilla Firefox\\firefox.exe'].find(existsSync)
    if (!firefox) throw new Error('這台沒有 Firefox')
    const html = join(process.env.RUNNER_TEMP, 'w500.html')
    writeFileSync(html, pair())
    execFileSync(firefox, ['--headless', '--window-size=1260,960', `--screenshot=${join(out, 'v3-windows-Firefox-粗細對照.png')}`, pathToFileURL(html).href], { timeout: 60_000, stdio: 'pipe' })
    const helper = await launchBrowser()
    await foreign('Firefox', helper, async (html, name) => {
      const file = join(process.env.RUNNER_TEMP, `v3-${name}.html`), png = join(process.env.RUNNER_TEMP, `v3-${name}.png`)
      writeFileSync(file, html)
      execFileSync(firefox, ['--headless', '--window-size=660,800', `--screenshot=${png}`, pathToFileURL(file).href], { timeout: 60_000, stdio: 'pipe' })
      return { png: readFileSync(png).toString('base64'), scale: 1 }
    })
    await helper.close()
    log(existsSync(join(out, 'v3-windows-Firefox-粗細對照.png')) ? 'Firefox 對照圖拍好' : '沒量到:Firefox 沒有產出圖')
  })
}
writeFileSync(join(out, `v3-${os}-數字.txt`), `${lines.join('\n')}\n`)
