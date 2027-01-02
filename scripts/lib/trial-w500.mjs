// 試跑用,不收進正式版:中文 500 粗細在這台由哪個字面畫、墨量多少;現在的字型設定與 trial-fonts-2.css 並排拍圖,並核對 local() 的名字對不對得到
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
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
const proposal = readFileSync('scripts/lib/trial-fonts-2.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@theme \{([\s\S]*?)\n\}/, '@layer theme{:root{$1}}')
if (!proposal.includes('@layer theme{:root{') || !proposal.includes('@font-face')) throw new Error('字型草稿轉不過來')
const ORDERS = [['現在', `@layer theme{:root{--font-sans:${now}}}`], ['改後', proposal]]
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
    await shot.screenshot({ path: join(out, `w500-${os}-${tag}-粗細對照.png`) })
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
        if (order === '改後') { await story.addStyleTag({ content: css }); await ready(story) }
        await story.waitForTimeout(600)
        await story.screenshot({ path: join(out, `w500-${os}-${tag}-${name}-${order}.png`) })
        log(`${name} ${order}「${await story.evaluate((s) => `${document.querySelector(s).textContent.trim().slice(0, 16)}」字重 ${getComputedStyle(document.querySelector(s)).fontWeight}、高 ${document.querySelector(s).getBoundingClientRect().height}`, text)}:${say(await fontsOf(text, session, story))}`)
      }
      await story.close()
    }
    await server.close?.()
  })
  return { browser, page }
}

await part('字型檔裡的名字', async () => {
  if (!windows) return
  log('── 字型檔裡的名字(name id 4 全名 | id 6 PostScript 名)')
  for (const file of ['msjh.ttc', 'msjhbd.ttc', 'msyh.ttc', 'msyhbd.ttc', 'malgun.ttf', 'malgunbd.ttf']) {
    const path = join(process.env.WINDIR ?? 'C:\\Windows', 'Fonts', file)
    if (!existsSync(path)) { log(`${file}:這台沒有`); continue }
    const buffer = readFileSync(path), starts = buffer.toString('latin1', 0, 4) === 'ttcf' ? Array.from({ length: buffer.readUInt32BE(8) }, (_, i) => buffer.readUInt32BE(12 + i * 4)) : [0]
    for (const [face, start] of starts.entries()) {
      const names = { 4: new Set(), 6: new Set() }
      for (let i = 0; i < buffer.readUInt16BE(start + 4); i++) {
        const record = start + 12 + i * 16
        if (buffer.toString('latin1', record, record + 4) !== 'name') continue
        const table = buffer.readUInt32BE(record + 8), strings = table + buffer.readUInt16BE(table + 4)
        for (let n = 0; n < buffer.readUInt16BE(table + 2); n++) {
          const at = table + 6 + n * 12, [platform, , language, id, length, offset] = Array.from({ length: 6 }, (_, k) => buffer.readUInt16BE(at + k * 2))
          if (platform === 3 && names[id]) names[id].add(`${Buffer.from(buffer.subarray(strings + offset, strings + offset + length)).swap16().toString('utf16le')}[${language.toString(16)}]`)
        }
      }
      log(`${file} 第 ${face + 1} 個字面:${[...names[4]].join('、')} | ${[...names[6]].join('、')}`)
    }
  }
})

const first = await measure(windows ? '甲英文版' : '原樣')
await part('local() 對不對得到', async () => {
  log('── local() 的名字一個一個試')
  await first.page.setContent(`<html>${head('')}</html>`)
  const wanted = [...new Set([...proposal.matchAll(/local\("([^"]+)"\)/g)].map((match) => match[1])), 'MicrosoftJhengHeiUIRegular', 'MicrosoftJhengHeiUIBold', 'MicrosoftYaHeiUI', 'MicrosoftYaHeiUI-Bold', 'MalgunGothicRegular', 'MalgunGothicBold', '這個名字不存在']
  for (const [name, state] of await first.page.evaluate((names) => Promise.all(names.map(async (name) => { try { await new FontFace('probe', `local("${name}")`).load(); return [name, '對得到'] } catch (error) { return [name, `對不到(${error.name})`] } })), wanted)) log(`local("${name}"):${state}`)
})
log(`Chrome ${first.browser.version()}`)
await first.browser.close()
if (windows) {
  await part('乙', async () => {
    log(menuFont('Microsoft JhengHei UI'))
    try { await (await measure('乙繁中版')).browser.close() } finally { log(menuFont('Segoe UI')) }
  })
  await part('Firefox', async () => {
    const firefox = ['C:\\Program Files\\Mozilla Firefox\\firefox.exe', 'C:\\Program Files (x86)\\Mozilla Firefox\\firefox.exe'].find(existsSync)
    if (!firefox) throw new Error('這台沒有 Firefox')
    const html = join(process.env.RUNNER_TEMP, 'w500.html')
    writeFileSync(html, pair())
    execFileSync(firefox, ['--headless', '--window-size=1260,960', `--screenshot=${join(out, 'w500-windows-Firefox-粗細對照.png')}`, pathToFileURL(html).href], { timeout: 60_000, stdio: 'pipe' })
    log(existsSync(join(out, 'w500-windows-Firefox-粗細對照.png')) ? 'Firefox 對照圖拍好' : '沒量到:Firefox 沒有產出圖')
  })
}
writeFileSync(join(out, `w500-${os}-數字.txt`), `${lines.join('\n')}\n`)
