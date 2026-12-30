import http from 'node:http'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
const UP = 'https://ajenchen.github.io/design-system'
const { UDID, OUT, PY } = process.env
mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const P = 'design-system-components-datatable-展示--'
const STORIES = ['selection-keyboard-and-shift', 'virtual-scroll', 'pinned-columns', 'roadmap-all-in-one', 'nested-rows-with-drag']
const css = (sel, body) => `const s=document.createElement('style');s.textContent=${JSON.stringify(`${sel}{${body}}`)};document.head.append(s);`
const VARIANTS = {
  base: '',
  hide: css('[data-row-shell-band]', 'visibility:hidden!important'),
  scrolled: `for(const b of document.querySelectorAll('[data-datatable-hscroll]')){b.scrollTop=200;setTimeout(()=>{b.scrollTop=0},400)}`,
}
const MORE = {
  coverNoShadow: css('[data-row-shell-cover],[data-row-shell-plate]', 'box-shadow:none!important;background-color:#1e1e1e!important'),
  coverShadow1px: css('[data-row-shell-cover],[data-row-shell-plate]', 'box-shadow:inset 0 0 0 2000px color-mix(in srgb, white 8%, transparent)!important'),
  coverWillChange: css('[data-row-shell-cover]', 'will-change:transform!important'),
  coverNoIsolate: css('[data-row-shell-cover]', 'isolation:auto!important'),
  coverZ: css('[data-row-shell-cover]', 'z-index:0!important'),
  filmNoWillChange: css('[data-row-shell-band]>div', 'will-change:auto!important'),
  bandNoContainer: css('[data-row-shell-band]', 'container-type:normal!important'),
  bandOverflowHidden: css('[data-row-shell-band]', 'overflow:hidden!important'),
  bandAbsolute: css('[data-row-shell-band]', 'position:absolute!important;top:0!important;margin:0!important'),
  bandZ: css('[data-row-shell-band]', 'z-index:-1!important'),
}
const reports = new Map()
const inject = (tag, code) => `<script>(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));for(let i=0;i<80&&!document.querySelector('[data-datatable-rows]');i++)await w(250);await w(1200);${code};await w(1000);const c=e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();return [Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height),s.backgroundColor,s.boxShadow.slice(0,90),s.position].join(' ')};const q=s=>[...document.querySelectorAll(s)].map(c).slice(0,4);const t=document.querySelector('[data-data-table-outer]');const r=t&&t.getBoundingClientRect();await fetch('/__report?t=${tag}',{method:'POST',body:JSON.stringify({ua:navigator.userAgent.slice(-60),st:'ScrollTimeline' in window,se:'onscrollend' in window,dpr:devicePixelRatio,vw:innerWidth,vh:innerHeight,rows:document.querySelectorAll('[role=row]').length,rect:r&&[r.x,r.y,r.width,r.height],bands:q('[data-row-shell-band]'),covers:q('[data-row-shell-cover]'),plates:q('[data-row-shell-plate]')})})})()</script>`
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x')
  if (u.pathname === '/__report') {
    let b = ''
    for await (const c of req) b += c
    reports.set(u.searchParams.get('t'), JSON.parse(b))
    return res.end('ok')
  }
  try {
    const r = await fetch(UP + req.url)
    const type = r.headers.get('content-type') ?? ''
    let body = Buffer.from(await r.arrayBuffer())
    const tag = u.searchParams.get('tag')
    if (tag) body = Buffer.from(body.toString().replace('</body>', `${inject(tag, { ...VARIANTS, ...MORE }[u.searchParams.get('v')])}</body>`))
    res.writeHead(r.status, { 'content-type': type })
    res.end(body)
  } catch (e) {
    res.writeHead(502)
    res.end(String(e))
  }
})
await new Promise((r) => server.listen(8080, '127.0.0.1', r))
const once = (...a) => execFileSync('xcrun', ['simctl', ...a], { stdio: ['ignore', 'pipe', 'pipe'], timeout: 60_000 }).toString()
/** 剛開機的模擬器常回 ETIMEDOUT:等一下再試,試滿才算壞 */
async function sim(...a) {
  for (let i = 0; ; i++) {
    try { return once(...a) } catch (e) {
      const why = String(e.stderr ?? e.message).replace(/\s+/g, ' ').slice(0, 200)
      console.log(`RETRY ${i} ${a[0]}: ${why}`)
      if (i >= 8) throw new Error(why)
      await sleep(8000)
    }
  }
}
async function shot(story, v) {
  const tag = `${story}__${v}`
  await sim('openurl', UDID, `http://127.0.0.1:8080/iframe.html?viewMode=story&id=${encodeURIComponent(P + story)}&globals=theme:dark&tag=${tag}&v=${v}`)
  for (let i = 0; i < 60 && !reports.has(tag); i++) await sleep(500)
  await sleep(1200)
  await sim('io', UDID, 'screenshot', `${OUT}/${tag}.png`)
  return reports.get(tag)
}
writeFileSync(`${OUT}/cmp.py`, `
import sys,base64,io
from PIL import Image,ImageChops
o,a,b,show=sys.argv[1:5]
A=Image.open(f'{o}/{a}.png').convert('RGB');B=Image.open(f'{o}/{b}.png').convert('RGB')
w,h=A.size;d=ImageChops.difference(A,B).convert('L').point(lambda v:255 if v>4 else 0);px=d.load()
y0,y1=int(h*.10),int(h*.86)
rows=sum(1 for y in range(y0,y1,2) if sum(1 for x in range(0,int(w*.95),2) if px[x,y])>20)
print(f'DIFF {a} vs {b} rows={rows} size={w}x{h}')
if show=='1':
    i=A.resize((420,round(h*420/w)));f=io.BytesIO();i.save(f,'JPEG',quality=70);print('IMG',a,base64.b64encode(f.getvalue()).decode())
`)
const cmp = (a, b, show) => { const o = execFileSync(PY, [`${OUT}/cmp.py`, OUT, a, b, show ? '1' : '0']).toString(); console.log(o); return +/rows=(\d+)/.exec(o)[1] }
await sleep(15000)
await sim('launch', UDID, 'com.apple.mobilesafari')
await sleep(8000)
for (let i = 0; i < 4 && !(await shot('virtual-scroll', 'base')); i++) console.log('暖機再一次') // 暖機
for (const s of STORIES) {
  try {
    reports.clear()
    const info = await shot(s, 'base')
    console.log('INFO', s, JSON.stringify(info))
    await shot(s, 'hide')
    await shot(s, 'scrolled')
    const still = cmp(`${s}__base`, `${s}__hide`, true)
    const moved = cmp(`${s}__scrolled`, `${s}__hide`, true)
    if (still > 6 || moved > 6) for (const v of Object.keys(MORE)) { await shot(s, v); cmp(`${s}__${v}`, `${s}__hide`, false) }
  } catch (e) { console.log('ERR', s, e.message) }
}
server.close()
process.exit(0)
