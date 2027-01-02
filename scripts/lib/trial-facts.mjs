// 試跑用,不收進正式版:這台機器的捲軸厚度與強制高對比的系統色;現在的字型順序與「繁中排日文前面」各由哪幾套字型畫中文、元件尺寸差多少,並拍對照圖
import { mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { startA11yStaticServer } from './a11y-static-server.mjs'
import { launchBrowser, openStory } from './launch-browser.mjs'
const out = process.argv[2], os = { win32: 'windows', darwin: 'mac' }[process.platform] ?? process.platform
mkdirSync(out, { recursive: true })
const browser = await launchBrowser({ ignoreDefaultArgs: ['--hide-scrollbars'] })
for (const deviceScaleFactor of [1, 1.25, 1.5]) {
  const page = await browser.newPage({ deviceScaleFactor })
  await page.setContent('<div id=a style="width:200px;height:100px;overflow:scroll"><div style="height:400px"></div></div>')
  console.log(`縮放 ${deviceScaleFactor}:捲軸 ${await page.evaluate(() => document.querySelector('#a').offsetWidth - document.querySelector('#a').clientWidth)}px`)
  await page.close()
}
for (const colorScheme of ['light', 'dark']) {
  const page = await browser.newPage({ forcedColors: 'active', colorScheme })
  await page.setContent('<meta name="color-scheme" content="light dark"><i></i>')
  console.log(`強制高對比 ${colorScheme}:`, await page.evaluate(() => ['Canvas', 'CanvasText', 'LinkText', 'GrayText', 'Highlight', 'HighlightText', 'ButtonFace', 'ButtonText', 'ButtonBorder', 'Field', 'SelectedItem', 'SelectedItemText'].map((name) => { const e = document.querySelector('i'); e.style.color = name; return `${name}=${getComputedStyle(e).color}` }).join(' ')))
  await page.close()
}

const now = readFileSync('packages/design-system/src/tokens/typography/typography.css', 'utf8').match(/--font-sans:([\s\S]*?);/)[1].replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').trim()
const tcFirst = now.replace('"Hiragino Sans"', '"PingFang TC", "Microsoft JhengHei UI", "Microsoft JhengHei", "Hiragino Sans"')
if (tcFirst === now) throw new Error('字型設定裡找不到 Hiragino Sans')
const ORDERS = [['現在', now], ['繁中在前', tcFirst]]
const CHARS = '骨直與進今令角說黃戶麼裡您著線', SENTENCES = ['您還沒設定專案的負責人,請先選擇一位再進行下一步', '這裡沒有可以顯示的項目,請調整篩選條件或直接新增', '今天的說明已經更新,與會者都會收到通知']
const page = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 1240, height: 560 } }), cdp = await page.context().newCDPSession(page)
await cdp.send('DOM.enable'); await cdp.send('CSS.enable')
const fontsOf = async (text, stack, weight = 400) => {
  await page.setContent('<html lang="zh-Hant"><p></p>')
  await page.evaluate(([words, fontFamily, fontWeight]) => { const p = document.querySelector('p'); p.textContent = words; Object.assign(p.style, { fontFamily, fontWeight, fontSize: '14px' }) }, [text, stack, weight])
  const { root } = await cdp.send('DOM.getDocument', { depth: -1 }), { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: 'p' })
  for (let attempt = 0; attempt < 20; attempt++) {
    await page.evaluate(() => document.querySelector('p').getBoundingClientRect().height)
    const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId })
    if (fonts.length) return fonts
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
  }
  throw new Error(`讀不到「${text.slice(0, 10)}」用哪套字型`)
}
const say = (fonts) => fonts.map((font) => `${font.familyName}(${font.postScriptName})${font.glyphCount} 字`).join(' + ')
for (const text of [CHARS, ...SENTENCES]) for (const weight of [400, 600]) for (const [name, stack] of ORDERS) console.log(`「${text}」字重 ${weight} ${name} → ${say(await fontsOf(text, stack, weight))}`)
const stories = readdirSync('packages/design-system/src', { recursive: true }).map(String).filter((file) => file.endsWith('.stories.tsx'))
const all = [...new Set(stories.flatMap((file) => readFileSync(join('packages/design-system/src', file), 'utf8').match(/\p{Script=Han}/gu) ?? []))]
for (const weight of [400, 600]) for (const [name, stack] of ORDERS) console.log(`全部範例用到的 ${all.length} 個不同中文字 字重 ${weight} ${name} → ${say(await fontsOf(all.join(''), stack, weight))}`)
const main = (await fontsOf('中', now))[0].familyName, odd = []
for (const char of all) if ((await fontsOf(char, now))[0].familyName !== main) odd.push(char)
console.log(`現在的順序裡,不是由 ${main} 畫的 ${odd.length} 個:${odd.slice(0, 200).join('')}`)

const column = ([name, stack]) => `<section style='font-family:${stack.replaceAll("'", '')};width:560px'><div style="font:14px sans-serif;color:#666;border-bottom:1px solid #ddd;padding-bottom:4px">${name === '現在' ? '現在的 --font-sans(日文在前)' : '繁中排到日文前面'}</div><h2 style="font-size:28px;font-weight:600;line-height:1.3;margin:12px 0 4px">${CHARS}</h2><p style="font-size:28px;font-weight:400;line-height:1.5;margin:0">${CHARS}</p><h3 style="font-size:20px;font-weight:600;line-height:1.3;margin:20px 0 8px">專案負責人與進度說明</h3>${SENTENCES.map((text) => `<p style="font-size:20px;line-height:1.5;margin:0">${text}</p>`).join('')}</section>`
await page.setContent(`<html lang="zh-Hant"><body style="margin:24px;background:#fff;color:#1f2328;display:flex;gap:40px">${ORDERS.map(column).join('')}</body>`)
await page.screenshot({ path: join(out, `${os}-對照.png`) })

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
  const story = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 1100, height: 720 } })
  await openStory(story, `${server.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`, { waitFor: (css) => document.querySelector(css), waitForArg: selector })
  const rects = () => story.evaluate((css) => [...document.querySelectorAll(css)].map((el) => { const { width, height } = el.getBoundingClientRect(); const range = document.createRange(); range.selectNodeContents(el); return { text: el.textContent.trim().slice(0, 12), width, height, ink: range.getBoundingClientRect().width } }), selector)
  const before = await rects()
  if (/--(?:pinned-columns|with-tabs|open-snapshot)$/.test(id)) await story.screenshot({ path: join(out, `${os}-${name}-現在.png`) })
  await story.addStyleTag({ content: `:root{--font-sans:${tcFirst} !important}` })
  await story.waitForTimeout(800)
  const after = await rects()
  if (/--(?:pinned-columns|with-tabs|open-snapshot)$/.test(id)) await story.screenshot({ path: join(out, `${os}-${name}-繁中在前.png`) })
  const delta = (key) => Math.max(0, ...before.map((one, i) => Math.abs((after[i]?.[key] ?? NaN) - one[key])))
  console.log(`${name}(${before.length} 個${before.length === after.length ? '' : ` → ${after.length} 個`}):高 ${[...new Set(before.map((one) => one.height))].slice(0, 6).join('/')} → ${[...new Set(after.map((one) => one.height))].slice(0, 6).join('/')};高最多差 ${delta('height')}px、外框寬最多差 ${delta('width').toFixed(2)}px、內容寬最多差 ${delta('ink').toFixed(2)}px`)
  await story.close()
}
await server.close?.()
await browser.close()
