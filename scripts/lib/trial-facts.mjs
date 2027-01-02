// 試跑用,不收進正式版:這台機器的捲軸厚度、強制高對比的系統色、系統介面字型;現在的字型設定與 trial-fonts.css 各由哪幾套字型畫中文、字寬與元件尺寸差多少,並拍對照圖
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { startA11yStaticServer } from './a11y-static-server.mjs'
import { launchBrowser, openStory } from './launch-browser.mjs'
const out = process.argv[2], os = { win32: 'windows', darwin: 'mac' }[process.platform] ?? process.platform, windows = process.platform === 'win32'
mkdirSync(out, { recursive: true })
const sh = (file, ...args) => { try { return execFileSync(file, args, { encoding: 'utf8' }).trim() } catch (error) { return `讀不到(${String(error.message).split('\n').slice(0, 3).join(' ')})` } }
const menuFont = (...face) => sh('powershell', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', 'scripts/lib/trial-menu-font.ps1', ...face)
const now = readFileSync('packages/design-system/src/tokens/typography/typography.css', 'utf8').match(/--font-sans:([\s\S]*?);/)[1].replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').trim()
const proposal = readFileSync('scripts/lib/trial-fonts.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace('@theme {', ':root {')
const ORDERS = [['現在', `:root{--font-sans:${now}}`], ['改後', proposal]]
const BODY = 'body{font-family:var(--font-sans);margin:0}'
const CHARS = '骨直與進今令角說黃戶麼裡您著線', SENTENCES = ['您還沒設定專案的負責人,請先選擇一位再進行下一步', '這裡沒有可以顯示的項目,請調整篩選條件或直接新增', '今天的說明已經更新,與會者都會收到通知']
const stories = readdirSync('packages/design-system/src', { recursive: true }).map(String).filter((file) => file.endsWith('.stories.tsx'))
const all = [...new Set(stories.flatMap((file) => readFileSync(join('packages/design-system/src', file), 'utf8').match(/\p{Script=Han}/gu) ?? []))].join('')
const say = (fonts) => fonts.map((font) => `${font.familyName}(${font.postScriptName})${font.glyphCount} 字`).join(' + ')

async function open() {
  const browser = await launchBrowser({ ignoreDefaultArgs: ['--hide-scrollbars'] })
  const page = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 1280, height: 620 } }), cdp = await page.context().newCDPSession(page)
  await cdp.send('DOM.enable'); await cdp.send('CSS.enable')
  const fontsOf = async ({ css, lang, text, style = '' }) => {
    await page.setContent(`<html lang="${lang}"><style>${BODY}${css}</style><p style="font-size:14px;${style}">${text}</p></html>`)
    const { root } = await cdp.send('DOM.getDocument', { depth: -1 }), { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: 'p' })
    for (let attempt = 0; attempt < 20; attempt++) {
      await page.evaluate(() => document.querySelector('p').getBoundingClientRect().height)
      const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId })
      if (fonts.length) return fonts
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
    }
    throw new Error(`讀不到「${text.slice(0, 10)}」用哪套字型`)
  }
  return { browser, page, fontsOf }
}

const { browser, page, fontsOf } = await open()
for (const deviceScaleFactor of [1, 1.25, 1.5]) {
  const bar = await browser.newPage({ deviceScaleFactor })
  await bar.setContent('<div id=a style="width:200px;height:100px;overflow:scroll"><div style="height:400px"></div></div>')
  console.log(`縮放 ${deviceScaleFactor}:捲軸 ${await bar.evaluate(() => document.querySelector('#a').offsetWidth - document.querySelector('#a').clientWidth)}px`)
  await bar.close()
}
for (const colorScheme of ['light', 'dark']) {
  const contrast = await browser.newPage({ forcedColors: 'active', colorScheme })
  await contrast.setContent('<meta name="color-scheme" content="light dark"><i></i>')
  console.log(`強制高對比 ${colorScheme}:`, await contrast.evaluate(() => ['Canvas', 'CanvasText', 'LinkText', 'GrayText', 'Highlight', 'HighlightText', 'ButtonFace', 'ButtonText', 'ButtonBorder', 'Field', 'SelectedItem', 'SelectedItemText'].map((name) => { const e = document.querySelector('i'); e.style.color = name; return `${name}=${getComputedStyle(e).color}` }).join(' ')))
  await contrast.close()
}
console.log('── 系統介面字型')
if (windows) console.log(menuFont())
if (os === 'mac') console.log(`語言:${sh('defaults', 'read', '-g', 'AppleLanguages').replace(/\s+/g, ' ')}`)
console.log(`瀏覽器語言:${await page.evaluate(() => navigator.languages.join())}`)
for (const lang of ['zh-Hant', 'ja', 'en']) console.log(`只寫 font-family:system-ui、頁面語言 ${lang}:英數 → ${say(await fontsOf({ css: '', lang, text: 'Abc123', style: 'font-family:system-ui' }))};中文 → ${say(await fontsOf({ css: '', lang, text: SENTENCES[0], style: 'font-family:system-ui' }))}`)

console.log('── 哪幾套字型、各幾個字')
for (const lang of ['zh-Hant', 'ja', 'en']) for (const [name, css] of ORDERS) {
  for (const weight of [400, 600]) console.log(`${lang} ${name} 字重 ${weight}:${CHARS} → ${say(await fontsOf({ css, lang, text: CHARS, style: `font-weight:${weight}` }))};「${SENTENCES[0]}」→ ${say(await fontsOf({ css, lang, text: SENTENCES[0], style: `font-weight:${weight}` }))}`)
  console.log(`${lang} ${name}:全部範例用到的 ${[...all].length} 個不同中文字 → ${say(await fontsOf({ css, lang, text: all }))}`)
}
const main = (await fontsOf({ css: ORDERS[0][1], lang: 'zh-Hant', text: '中' }))[0].familyName, odd = []
for (const char of all) if ((await fontsOf({ css: ORDERS[0][1], lang: 'zh-Hant', text: char }))[0].familyName !== main) odd.push(char)
console.log(`現在(zh-Hant)不是由 ${main} 畫的 ${odd.length} 個:${odd.join('').slice(0, 200)}`)
for (const text of SENTENCES) console.log(`現在「${text}」不是由 ${main} 畫的字:${[...new Set(text)].filter((char) => odd.includes(char)).join('') || '沒有'}`)

console.log('── 寬(px,頁面語言 zh-Hant):「永」十個字 | ，。、「」五個')
const widths = async (css) => {
  await page.setContent(`<html lang="zh-Hant"><style>${BODY}${css}</style><span style="white-space:nowrap"></span></html>`)
  return page.evaluate(() => [14, 16, 20].flatMap((size) => [400, 500, 700].map((weight) => { const e = document.querySelector('span'); Object.assign(e.style, { fontSize: `${size}px`, fontWeight: weight }); return [`${size}px/${weight}`, ...['永'.repeat(10), '，。、「」'].map((text) => { e.textContent = text; return Math.round(e.getBoundingClientRect().width * 100) / 100 })] })))
}
const [a, b] = [await widths(ORDERS[0][1]), await widths(ORDERS[1][1])]
for (const [i, row] of a.entries()) console.log(`${row[0]}:現在 ${row[1]} | ${row[2]};改後 ${b[i][1]} | ${b[i][2]}`)

const column = ([name, css]) => `<iframe style="width:600px;height:580px;border:0" srcdoc="${`<html lang='zh-Hant'><style>${BODY}body{color:#1f2328}${css}</style><div style='font:14px sans-serif;color:#666;border-bottom:1px solid #ddd;padding-bottom:4px'>${name === '現在' ? '現在的 --font-sans(日文在前)' : '改後(照頁面語言挑)'}</div><h2 style='font-size:28px;font-weight:600;line-height:1.3;margin:12px 0 4px'>${CHARS}</h2><p style='font-size:28px;line-height:1.5;margin:0'>${CHARS}</p><h3 style='font-size:20px;font-weight:600;line-height:1.3;margin:20px 0 8px'>專案負責人與進度說明</h3>${SENTENCES.map((text) => `<p style='font-size:20px;line-height:1.5;margin:0'>${text}</p>`).join('')}</html>`.replaceAll('&', '&amp;').replaceAll('"', '&quot;')}"></iframe>`
await page.setContent(`<body style="margin:20px;background:#fff;display:flex;gap:32px">${ORDERS.map(column).join('')}</body>`)
await page.waitForTimeout(500)
await page.screenshot({ path: join(out, `${os}-對照.png`) })

console.log('── 元件尺寸(同一頁換成改後再量)')
const server = await startA11yStaticServer({ rootDirectory: join(process.cwd(), 'storybook-static'), defaultFile: 'iframe.html' })
const PROBES = [
  ['按鈕', 'design-system-components-button-展示--default', '#storybook-root button'],
  ['表格列', 'design-system-components-datatable-展示--pinned-columns', '[data-row-index]'],
  ['表格列(內容換行、自動高)', 'design-system-components-datatable-展示--row-auto-height', '[data-row-index]'],
  ['表格欄標題', 'design-system-components-datatable-展示--pinned-columns', '[role="columnheader"]'],
  ['標題列分頁', 'design-system-patterns-header-anatomy--with-tabs', '[role="tab"]'],
  ['標題列', 'design-system-patterns-header-anatomy--with-tabs', '#storybook-root header'],
  ['對話框標題', 'design-system-components-dialog-展示--open-snapshot', '[role="dialog"] h2'],
  ['對話框', 'design-system-components-dialog-展示--open-snapshot', '[role="dialog"]'],
]
for (const [name, id, selector] of PROBES) {
  const story = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 1100, height: 720 } }), shot = ['表格列', '標題列', '對話框'].includes(name)
  await openStory(story, `${server.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`, { waitFor: (css) => document.querySelector(css), waitForArg: selector })
  const rects = () => story.evaluate((css) => [...document.querySelectorAll(css)].map((el) => { const { width, height } = el.getBoundingClientRect(), range = document.createRange(); range.selectNodeContents(el); return { text: el.textContent.trim().slice(0, 12), width, height, ink: range.getBoundingClientRect().width } }), selector)
  const before = await rects()
  if (shot) await story.screenshot({ path: join(out, `${os}-${name}-現在.png`) })
  await story.addStyleTag({ content: proposal })
  await story.waitForTimeout(800)
  const after = await rects()
  if (shot) await story.screenshot({ path: join(out, `${os}-${name}-改後.png`) })
  const delta = (key) => Math.max(0, ...before.map((one, i) => Math.abs((after[i]?.[key] ?? NaN) - one[key]))), list = (rows) => [...new Set(rows.map((one) => Math.round(one.height * 100) / 100))].slice(0, 6).join('/')
  const wrapped = before.map((one, i) => [one, after[i]]).filter(([x, y]) => y && Math.abs(x.height - y.height) > 0.5).slice(0, 3).map(([x, y]) => `「${x.text}」${x.height} → ${y.height}`)
  console.log(`${name}(${before.length} 個${before.length === after.length ? '' : ` → ${after.length} 個`}):高 ${list(before)} → ${list(after)};最多差 高 ${delta('height')}、外框寬 ${delta('width').toFixed(2)}、內容寬 ${delta('ink').toFixed(2)}px${wrapped.length ? `;高變了的:${wrapped.join('、')}` : ''}`)
  await story.close()
}
await server.close?.()
await browser.close()

if (windows) {
  console.log('── 把系統介面字型換成正黑體(= 繁中版 Windows),重開瀏覽器再量')
  console.log(menuFont('Microsoft JhengHei UI'))
  const again = await open()
  for (const lang of ['zh-Hant', 'en']) {
    console.log(`只寫 system-ui、頁面語言 ${lang}:${say(await again.fontsOf({ css: '', lang, text: `Abc123${SENTENCES[0]}`, style: 'font-family:system-ui' }))}`)
    for (const [name, css] of ORDERS) console.log(`${lang} ${name}:英數 → ${say(await again.fontsOf({ css, lang, text: 'Abc123' }))};${CHARS} → ${say(await again.fontsOf({ css, lang, text: CHARS }))};全部 ${[...all].length} 字 → ${say(await again.fontsOf({ css, lang, text: all }))}`)
  }
  await again.browser.close()
  console.log(menuFont('Segoe UI'))
}
