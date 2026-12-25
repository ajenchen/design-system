#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#效能 「一般 modal 裡開始捲,不用等主執行緒」
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#效能 「背景用 CSS 鎖:`body`,加上 `html` 自己會捲時的 `html`」
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#效能 「(Dialog / Sheet / FileViewer;2026-12-25,BL-907)」
 * @gate-contract
 *   保證: 一般 modal(Dialog / Sheet / FileViewer)開著時,整頁(window、document、html、body)沒有會攔的滾輪監聽,而鎖該做的事一件不少 ——
 *         背景捲不動(整頁由 body 捲、由 html 捲兩種)、框內捲到底不外流、關掉後能捲而且位置與行內樣式還原、Ctrl+滾輪沒被擋、
 *         點遮罩與 Esc 照關(產品包一層 stopPropagation 也關得掉)、焦點還給觸發鈕、收起動畫照播、多層只有最外層關掉才解鎖、
 *         框裡開的下拉自己捲得動、小浮層上滾捲得動對話框。傳了 portalContainer 時舞台外的捲動區不動;並存時舞台與背景不動、常駐區與它開出來的清單照捲;疊在並存對話框上的一般對話框自己捲得動。
 *         例外(規格寫明照舊要等,known-* 列守著它們還在;哪天上游拿掉了會紅,就把例外與規格一起刪):選單、彈出面板設成 `modal`。
 *         不量的:開關跳版(無頭瀏覽器不畫佔寬的捲軸,補寬沿用同一套 react-remove-scroll-bar)、手指為主的裝置。
 *   紅: 任一列不符 → exit 1;`--selftest` 每個突變剛好紅它該紅的列(見 MUTANTS)。
 *   綠: 每一列都是先記起點、真的送滾輪,再等版面靜止才讀;情境沒造出來(背景本來就不能捲、浮層沒開)= 儀器失效,不算過。
 * 原始碼段(lib/ds-source-rows.mjs),不需要 storybook 建置。`--root=<樹>` 量別棵樹(前後對照、範圍內最新依賴)。
 * 用法:node scripts/gates/static/modal-scroll-lock-invariant.mjs [--root=<dir>] [--part=free|page|coexist|close] [--selftest](四組互不相關,CI 同時跑)
 */
import { InstrumentError, replaceOnce } from '../../lib/ds-source-harness.mjs'
import { runSourceRows } from '../../lib/ds-source-rows.mjs'

const HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Button } from '@/design-system/components/Button/button'
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogBody } from '@/design-system/components/Dialog/dialog'
import { Sheet, SheetTrigger, SheetContent, SheetHeader, SheetTitle, SheetBody } from '@/design-system/components/Sheet/sheet'
import { FileViewer } from '@/design-system/components/FileViewer/file-viewer'
import { Select } from '@/design-system/components/Select/select'
import { Popover, PopoverTrigger, PopoverContent } from '@/design-system/components/Popover/popover'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/design-system/components/DropdownMenu/dropdown-menu'
const w = window as any
const lines = (n: number, t: string) => Array.from({ length: n }, (_, i) => <p key={i}>{t} {i + 1}</p>)
const OPTIONS = Array.from({ length: 60 }, (_, i) => ({ value: 'v' + i, label: '負責人 ' + (i + 1) }))
const FILES = [{ id: 'a', name: '合約.txt', url: 'data:text/plain,a', mimeType: 'text/plain' }] as any
const Inside = () => <>{lines(4, '條款')}<Select aria-label="負責人" options={OPTIONS} value="v0" onChange={() => {}} />
  <Popover><PopoverTrigger asChild><Button id="tip">說明</Button></PopoverTrigger><PopoverContent><p id="tip-body">核准後不能改</p></PopoverContent></Popover>{lines(60, '條款')}</>
const D = ({ id = 'dlg', container, maskContainer, children, ...p }: any) => <Dialog {...p}><DialogTrigger asChild><Button id={id + '-open'}>開啟</Button></DialogTrigger>
  <DialogContent id={id} portalContainer={container} maskContainer={maskContainer}><DialogHeader><DialogTitle>採購單</DialogTitle></DialogHeader><DialogBody>{children ?? <Inside />}</DialogBody></DialogContent></Dialog>
const Controlled = () => { const [o, s] = React.useState(false); return <D open={o} onOpenChange={s} /> }
const Step = ({ id, title, close, children }: any) => <Dialog defaultOpen onOpenChange={(o) => { if (!o) close() }}><DialogContent id={id}><DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader><DialogBody>{children}</DialogBody></DialogContent></Dialog>
const Swap = () => { const [n, s] = React.useState(0); const close = () => s(0); return <><Button id="dlg-open" onClick={() => s(1)}>開啟</Button>{n === 1 ? <Step key="1" id="dlg" title="採購單" close={close}><Button id="next" onClick={() => s(2)}>下一步</Button></Step> : n === 2 ? <Step key="2" id="inner" title="確認" close={close}>{lines(60, '條款')}</Step> : null}</> }
const Viewer = () => { const [o, s] = React.useState(false); return <><Button id="dlg-open" onClick={() => s(true)}>開啟</Button><FileViewer id="dlg" files={FILES} open={o} onOpenChange={s} /></> }
// 並存:跟 AppShell 一樣,定位框在捲動區外面、常駐區在旁邊。inScroller = 定位框放進頁面內部的捲動區裡(照舊走會攔的那條)
const Coexist = ({ id = 'dlg', inScroller, plain, narrow, start, children }: any) => { const [frame, setFrame] = React.useState<HTMLElement | null>(null); const [host, setHost] = React.useState<HTMLElement | null>(null); const aside = React.useRef<HTMLElement | null>(null)
  const frameNode = <div ref={setFrame} data-frame="" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: inScroller ? 0 : 260, transform: 'translateZ(0)', pointerEvents: 'none' }} />
  return <><style>{'[data-frame] > * { pointer-events: auto }'}</style><div ref={setHost} style={{ position: 'relative', display: 'flex', height: 420, transform: 'translate(0)' }}>
    <div id="shell" style={{ display: 'flex', flex: 1, minWidth: 0, overflowX: 'auto', overflowY: 'hidden' }}><div id="stage-scroll" style={{ position: 'relative', height: 420, flex: narrow ? '0 0 1200px' : 1, overflowY: 'auto' }}><div style={{ height: 2000 }}>舞台的清單</div>{inScroller && frameNode}</div>
    <aside ref={aside} style={{ width: 260, flexShrink: 0, position: 'sticky', right: 0 }}><div id="aside-list" style={{ height: 160, overflowY: 'auto' }}>{lines(40, '留言')}</div><Select aria-label="轉給" options={OPTIONS} value="v0" onChange={() => {}} /></aside></div>
    {!inScroller && frameNode}
    {frame && host && <D id={id} defaultOpen={start} container={plain ? undefined : frame} maskContainer={plain ? undefined : host} persistentElements={() => [aside.current].filter(Boolean)}>{children}</D>}
  </div></> }
// 頁面自己的捲動區:常駐區(與 stage 時的定位框)在它裡面,內容可以在打開之後才變長、再變短(window.__grow)
const Inner = ({ stage, late }: any) => { const [h, setH] = React.useState(0); const [shown, setShown] = React.useState(!late); w.__showAside = () => setShown(true); const keep = React.useCallback(() => [aside.current].filter(Boolean), [shown]); /* 頁面變長時不換函式:守衛不會因此重掛,量得到「只看打開那一刻」 */ const [box, setBox] = React.useState<HTMLElement | null>(null); const aside = React.useRef<HTMLElement | null>(null); w.__grow = setH
  return <div id="stage-scroll" style={{ height: 480, overflowY: 'auto', position: 'relative' }}><p>頁首</p>{shown && <aside ref={aside} id="aside-list" style={{ width: 260, height: 160, overflowY: 'auto', marginLeft: 'auto' }}>{lines(40, '留言')}</aside>}
    <div ref={setBox} style={{ position: 'relative', height: 280, transform: 'translate(0)' }}>{box && <D container={stage ? box : undefined} persistentElements={stage ? undefined : keep}><D id="inner"><p>內層</p>{lines(60, '內層條款')}</D>{lines(60, '條款')}</D>}</div><div style={{ height: h }} /></div> }
const Boxed = () => { const [c, s] = React.useState<HTMLElement | null>(null); return <div style={{ display: 'flex' }}><div id="stage-scroll" style={{ height: 300, width: 200, overflowY: 'auto' }}><div style={{ height: 2000 }}>舞台外的清單</div></div><div ref={s} style={{ transform: 'translate(0)', height: 380, flex: 1 }}>{c && <D container={c}><p>短內容</p></D>}</div></div> }
const CASES: Record<string, () => React.ReactNode> = {
  dialog: () => <D />,
  sheet: () => <Sheet><SheetTrigger asChild><Button id="dlg-open">開啟</Button></SheetTrigger><SheetContent id="dlg"><SheetHeader><SheetTitle>採購單</SheetTitle></SheetHeader><SheetBody><Inside /></SheetBody></SheetContent></Sheet>,
  viewer: () => <Viewer />,
  controlled: () => <Controlled />,
  stopped: () => <div onClick={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}><D /></div>,
  nested: () => <D><p>外層</p><D id="inner" /><>{lines(60, '外層條款')}</></D>,
  together: () => <D defaultOpen><p>外層</p><D id="inner" defaultOpen /><>{lines(60, '外層條款')}</></D>,
  boxed: () => <Boxed />,
  swap: () => <Swap />,
  inner: () => <Inner />,
  innerStage: () => <Inner stage />,
  innerLate: () => <Inner late />,
  menu: () => <DropdownMenu modal defaultOpen><DropdownMenuTrigger asChild><Button>更多</Button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem>複製</DropdownMenuItem></DropdownMenuContent></DropdownMenu>,
  panel: () => <Popover modal defaultOpen><PopoverTrigger asChild><Button>說明</Button></PopoverTrigger><PopoverContent><p>核准後不能改</p></PopoverContent></Popover>,
  over: () => <><Coexist id="under" start inScroller><p>並存</p></Coexist><D /></>,
  coexist: () => <Coexist />,
  coexistPlain: () => <Coexist plain />,
  narrow: () => <Coexist narrow />,
  coexistInScroller: () => <Coexist inScroller />,
}
const root = createRoot(document.getElementById('root')!)
w.__show = (id: string) => { w.__n = (w.__n ?? 0) + 1; window.scrollTo(0, 0); root.render(<TooltipProvider key={w.__n}><div data-case={id}><div style={{ height: 300 }}>頁首</div>{CASES[id]()}<div style={{ height: 3000 }}>頁面內容</div></div></TooltipProvider>) }
root.render(<p data-harness-ready="">ready</p>)
`

/** 整頁由誰捲:`body` = 一般頁面(捲軸傳到視窗);`html` = `html` 自己寫了 overflow-y */
const PAGE = { body: '', html: 'html { overflow-y: scroll }' }
const setPage = async (page, kind) => page.evaluate((css) => {
  let s = document.getElementById('page-kind'); if (!s) { s = document.createElement('style'); s.id = 'page-kind'; document.head.append(s) }
  s.textContent = css
}, PAGE[kind])
const read = (page) => page.evaluate(() => ({
  y: Math.round(window.scrollY + document.body.scrollTop), html: document.documentElement.getAttribute('style') ?? '',
  outer: Math.max(0, ...[...document.querySelectorAll('#dlg *')].map((e) => Math.round(e.scrollTop))), inner: Math.max(0, ...[...document.querySelectorAll('#inner *')].map((e) => Math.round(e.scrollTop))),
  list: Math.max(0, ...[...document.querySelectorAll('[data-radix-popper-content-wrapper] *')].map((e) => Math.round(e.scrollTop))), stage: Math.round(document.getElementById('stage-scroll')?.scrollTop ?? 0), aside: Math.round(document.getElementById('aside-list')?.scrollTop ?? 0), shell: Math.round(document.getElementById('shell')?.scrollLeft ?? 0),
}))
const isOpen = (page, id = 'dlg') => page.evaluate((i) => document.getElementById(i)?.closest('[role=dialog]')?.getAttribute('data-state') === 'open', id)
const wheelAt = async ({ page, d }, x, y, dy, times = 1) => { await page.mouse.move(x, y); for (let i = 0; i < times; i++) await page.mouse.wheel(0, dy); await page.waitForTimeout(120); await d.settle() } // 固定等待:合成滾輪先過瀏覽器端才到頁面
const middle = async (page, selector) => { const b = await page.locator(selector).first().boundingBox(); if (!b) throw new InstrumentError(`找不到 ${selector}`); return [b.x + b.width / 2, b.y + b.height / 2] }
const open = async (ctx, kind = 'body', from = 200) => {
  const { page, d } = ctx
  await setPage(page, kind); await d.settle()
  await page.evaluate(() => { document.getElementById('dlg-open').focus({ preventScroll: true }) })
  await page.evaluate((y) => window.scrollTo(0, y), from); await d.settle()
  const before = await read(page)
  if (from && before.y !== from) throw new InstrumentError(`頁面捲不到 ${from}(${before.y}),看不出背景有沒有被捲走`)
  await page.evaluate(() => document.getElementById('dlg-open').click()); await d.settle()
  if (!(await isOpen(page))) throw new InstrumentError('對話框沒有打開')
  return before
}
/** 滑鼠先進捲動區、等捲軸出現再讀:捲軸自己也可能在整頁掛監聽,而使用者滾的時候滑鼠一定在框裡 */
const hoverIn = async ({ page, d }, selector) => { const at = await middle(page, selector); await page.mouse.move(...at); await page.waitForTimeout(120); await d.settle(); return at } // 固定等待:捲軸在指標進來之後才掛
/** 整頁(window、document、html、body)的會攔滾輪監聽;給了 `at` 就連蓋著那一點的每個元素都看 —— 被對話框蓋住的也算,瀏覽器判斷要不要等時就是這樣看 */
const blockingWheel = async (page, at) => {
  const cdp = await page.context().newCDPSession(page); const found = []
  const blocks = (l) => (l.type === 'wheel' || l.type === 'mousewheel') && !l.passive
  for (const expression of ['window', 'document', 'document.documentElement', 'document.body']) {
    const { result } = await cdp.send('Runtime.evaluate', { expression }); const { listeners } = await cdp.send('DOMDebugger.getEventListeners', { objectId: result.objectId })
    if (listeners.some(blocks)) found.push(expression)
  }
  if (at) {
    const { result } = await cdp.send('Runtime.evaluate', { expression: 'document.body' }); const { listeners } = await cdp.send('DOMDebugger.getEventListeners', { objectId: result.objectId, depth: -1 })
    for (const { backendNodeId } of listeners.filter(blocks)) {
      const { object } = await cdp.send('DOM.resolveNode', { backendNodeId })
      const { result: hit } = await cdp.send('Runtime.callFunctionOn', { objectId: object.objectId, arguments: at.map((value) => ({ value })), returnByValue: true, functionDeclaration: 'function (x, y) { const r = this.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom ? this.tagName + (this.id ? "#" + this.id : "") : "" }' })
      if (hit.value && hit.value !== 'BODY') found.push(hit.value)
    }
  }
  await cdp.detach(); return found
}

const KINDS = ['dialog', 'sheet', 'viewer']
const FREE = [...KINDS, 'boxed', 'coexist', 'coexistPlain', 'narrow']
const ROWS = [
  ...FREE.map((k) => ({ id: `free-${k}`, group: 'free', show: k, what: '開著、滑鼠在框裡時,整頁與滑鼠底下(含被蓋住的)沒有會攔的滾輪監聽', run: async (ctx) => { await open(ctx); const f = await blockingWheel(ctx.page, await hoverIn(ctx, '#dlg')); return [!f.length, f.join('、') || '0 支'] } })),
  ...[['menu', '選單'], ['panel', '彈出面板']].map(([k, name]) => ({ id: `known-${k}`, group: 'free', show: k, control: true, what: `例外:${name}設成 modal,document 上還有會攔的滾輪監聽`, run: async (ctx) => {
    if (!(await ctx.page.locator('[data-radix-popper-content-wrapper]').count())) throw new InstrumentError(`${name}沒有打開`)
    const f = await blockingWheel(ctx.page); return [f.join() === 'document', f.join('、') || '0 支:上游拿掉了,把例外與規格一起刪']
  } })),
  ...KINDS.flatMap((k) => ['body', 'html'].map((kind) => ({ id: `bg-${k}-${kind}`, group: 'page', show: k, what: `背景(由 ${kind} 捲)不動:遮罩上滾、框內捲到底再滾`, run: async (ctx) => {
    const a = await open(ctx, kind); await wheelAt(ctx, 6, 400, 300); const m = await read(ctx.page)
    await wheelAt(ctx, ...(await middle(ctx.page, '#dlg')), 900, 8); const z = await read(ctx.page)
    return [m.y === a.y && z.y === a.y && (k === 'viewer' || z.outer > 0), `背景 ${a.y} → ${m.y} → ${z.y}、框內捲到 ${z.outer}`]
  } }))),
  { id: 'restore', group: 'page', show: 'dialog', what: '關掉後位置與 html 行內樣式還原、能捲', run: async (ctx) => {
    await ctx.page.evaluate(() => { document.documentElement.style.cssText = 'overflow-y: scroll' })
    try { const a = await open(ctx); await ctx.d.press('Escape'); const c = await read(ctx.page); await wheelAt(ctx, 300, 400, 100); const z = await read(ctx.page)
      return [c.y === a.y && c.html === a.html && z.y === a.y + 100, `位置 ${a.y} → ${c.y} → 再滾 ${z.y};行內「${a.html}」→「${c.html}」`] } finally { await ctx.page.evaluate(() => document.documentElement.removeAttribute('style')) }
  } },
  { id: 'zoom', group: 'page', show: 'dialog', control: true, what: 'Ctrl+滾輪(捏合)沒被擋', run: async (ctx) => {
    await open(ctx); await ctx.page.evaluate(() => { window.__z = []; window.addEventListener('wheel', (e) => window.__z.push(e.defaultPrevented), { once: true }) })
    await ctx.page.mouse.move(...(await middle(ctx.page, '#dlg'))); await ctx.page.keyboard.down('Control'); await ctx.page.mouse.wheel(0, 20); await ctx.page.waitForTimeout(120); await ctx.page.keyboard.up('Control') // 固定等待:同 wheelAt
    const z = await ctx.page.evaluate(() => window.__z); if (z.length !== 1) throw new InstrumentError(`應收到 1 下,實得 ${z.length}`); return [z[0] === false, z[0] ? '被擋' : '放過']
  } },
  ...['dialog', 'sheet', 'controlled', 'stopped'].map((k) => ({ id: `mask-${k}`, group: 'close', show: k, control: k !== 'stopped', what: k === 'stopped' ? '包在 stopPropagation 裡,點遮罩照關' : '點遮罩就關、焦點還給觸發鈕', run: async (ctx) => {
    await open(ctx); await ctx.page.mouse.click(6, 400); await ctx.d.settle(); await ctx.d.focusStable(); const o = await isOpen(ctx.page), f = await ctx.page.evaluate(() => document.activeElement?.id)
    return [!o && f === 'dlg-open', `${o ? '還開著' : '關了'},焦點在 ${f || 'body'}`]
  } })),
  ...KINDS.map((k) => ({ id: `esc-${k}`, group: 'close', show: k, control: true, what: 'Esc 關、焦點還給觸發鈕', run: async (ctx) => { await open(ctx); await ctx.d.press('Escape'); const o = await isOpen(ctx.page), f = await ctx.page.evaluate(() => document.activeElement?.id); return [!o && f === 'dlg-open', `${o ? '還開著' : '關了'},焦點在 ${f || 'body'}`] } })),
  ...['dialog', 'controlled', 'sheet', 'viewer'].map((k) => ({ id: `exit-${k}`, group: 'close', show: k, motion: 'no-preference', what: '收起時遮罩播完淡出才拿掉', run: async (ctx) => {
    await open(ctx); await ctx.page.keyboard.press('Escape')
    const seen = await ctx.page.evaluate(() => new Promise((done) => { const names = new Set(); let n = 0; const t = () => { for (const a of document.getAnimations()) if (a.effect.target?.hasAttribute?.('data-modal-mask')) names.add(a.animationName); if (++n < 40) requestAnimationFrame(t); else done([...names].join('、')) }; t() })); await ctx.d.settle()
    const left = await ctx.page.evaluate(() => document.querySelectorAll('[data-modal-mask]').length)
    return [seen === 'overlay-exit' && left === 0, `播了 ${seen || '沒有'}、最後剩 ${left} 個遮罩`]
  } })),
  ...['nested', 'together'].map((k) => ({ id: `layers-${k}`, group: 'page', show: k, what: `兩層對話框(${k === 'nested' ? '先後開' : '一起開'}):上層捲、下層與背景不動;關上層還鎖著,全關才解`, run: async (ctx) => {
    const { page, d } = ctx
    if (k === 'nested') { await open(ctx); await page.click('#inner-open'); await d.settle() } else { await setPage(page, 'body'); await d.settle() }
    if (!(await isOpen(page, 'inner'))) throw new InstrumentError('上層沒有打開')
    const a = await read(page); await wheelAt(ctx, ...(await middle(page, '#inner')), 900, 8); const b = await read(page); await wheelAt(ctx, 6, 400, 300); const m = await read(page)
    await d.press('Escape'); const mid = [await isOpen(page, 'inner'), await isOpen(page)]; await wheelAt(ctx, 6, 400, 300); const c = await read(page); await wheelAt(ctx, ...(await middle(page, '#dlg')), 200); const e = await read(page)
    await d.press('Escape'); await wheelAt(ctx, 300, 400, 100); const z = await read(page)
    return [b.inner > 0 && b.outer === a.outer && [b, m, c, e].every((v) => v.y === a.y) && !mid[0] && mid[1] && e.outer > c.outer && z.y === a.y + 100, `上層 ${b.inner}、下層 ${a.outer} → ${b.outer} → ${e.outer}、背景 ${a.y} → ${e.y} → 解鎖後 ${z.y}`]
  } })),
  { id: 'swap', group: 'page', show: 'swap', what: '換手(舊的關、新的同一輪開;由 html 捲):背景還鎖著,全關才解', run: async (ctx) => {
    const a = await open(ctx, 'html'); await ctx.page.click('#next'); await ctx.d.settle(); if (!(await isOpen(ctx.page, 'inner')) || await isOpen(ctx.page)) throw new InstrumentError('沒有換到第二個對話框')
    await wheelAt(ctx, 6, 400, 300); const b = await read(ctx.page); await ctx.d.press('Escape'); await wheelAt(ctx, 300, 400, 100); const z = await read(ctx.page); return [b.y === a.y && z.y === a.y + 100, `背景 ${a.y} → ${b.y} → 解鎖後 ${z.y}`]
  } },
  { id: 'read-early', group: 'page', show: 'dialog', what: '開啟時讀 html 的樣式在鎖 body 之前(之後才讀 = 多一次整頁樣式重算)', run: async (ctx) => {
    await ctx.page.evaluate(() => { const real = window.getComputedStyle; window.__reads = []; window.getComputedStyle = (el, ...rest) => { if (el === document.documentElement) window.__reads.push(document.body.hasAttribute('data-scroll-locked')); return real(el, ...rest) }; window.__unspy = () => { window.getComputedStyle = real } })
    try { await open(ctx); const reads = await ctx.page.evaluate(() => window.__reads); return [!reads.includes(true), `讀 ${reads.length} 次,鎖上之後讀的 ${reads.filter(Boolean).length} 次`] } finally { await ctx.page.evaluate(() => window.__unspy()) }
  } },
  ...['body', 'html'].map((kind) => ({ id: `coexist-${kind}`, group: 'coexist', show: kind === 'html' ? 'coexistPlain' : 'coexist', what: `並存(整頁由 ${kind} 捲${kind === 'html' ? '、沒有傳容器' : ''}):遮罩、對話框、常駐區各滾到底,舞台與背景都不動,常駐區自己捲得動`, run: async (ctx) => {
    const a = await open(ctx, kind); const { x, y } = await ctx.page.locator('#stage-scroll').boundingBox(); await wheelAt(ctx, x + 6, y + 60, 300, 2)
    const m = await read(ctx.page); await wheelAt(ctx, ...(await middle(ctx.page, '#dlg')), 900, 8); const b = await read(ctx.page); await wheelAt(ctx, ...(await middle(ctx.page, '#aside-list')), 900, 8); const z = await read(ctx.page)
    return [[m, b, z].every((v) => v.y === a.y && v.stage === a.stage) && b.outer > 0 && z.aside > 0, `背景 ${a.y} → ${z.y}、舞台 ${a.stage} → ${z.stage}、對話框捲到 ${b.outer}、常駐區捲到 ${z.aside}`]
  } })),
  { id: 'coexist-narrow', group: 'coexist', show: 'narrow', what: '並存、常駐區住在可以橫捲的殼裡:在常駐區橫著滾,殼不動;直著滾照捲', run: async (ctx) => {
    const a = await open(ctx); await wheelAt(ctx, ...(await middle(ctx.page, '#aside-list')), 100); await ctx.page.mouse.wheel(120, 0); await ctx.page.waitForTimeout(120); await ctx.d.settle(); const z = await read(ctx.page) // 固定等待:同 wheelAt
    if (!(await ctx.page.evaluate(() => { const e = document.getElementById('shell'); return e.scrollWidth > e.clientWidth }))) throw new InstrumentError('殼沒有東西可橫捲')
    return [z.shell === a.shell && z.aside > 0 && z.y === a.y, `殼 ${a.shell} → ${z.shell}、常駐區捲到 ${z.aside}`]
  } },
  { id: 'coexist-list', group: 'coexist', show: 'coexist', what: '並存:常駐區開出來的下拉滾到底,背景不動', run: async (ctx) => {
    const a = await open(ctx); await ctx.page.locator('aside [role=combobox]').click(); await ctx.d.settle(); await wheelAt(ctx, ...(await middle(ctx.page, '[data-radix-popper-content-wrapper]')), 900, 8); const z = await read(ctx.page)
    return [z.list > 0 && z.y === a.y && z.stage === a.stage && await isOpen(ctx.page), `清單捲到 ${z.list}、背景 ${a.y} → ${z.y}、舞台 ${a.stage} → ${z.stage}`]
  } },
  { id: 'coexist-grow', group: 'coexist', show: 'inner', what: '並存、常駐區在頁面自己的捲動區裡:打開後頁面才變長、變短再變長、換視窗大小與密度,遮罩、對話框、常駐區滾到底都不帶動頁面;常駐區自己就是捲動區也捲得動', run: async (ctx) => {
    const { page, d } = ctx; const seen = []; await open(ctx, 'body', 0)
    const grow = async (h) => { await page.evaluate((v) => window.__grow(v), h); await d.settle() }
    const round = async (label) => { const { x, y } = await page.locator('#stage-scroll').boundingBox(); await wheelAt(ctx, x + 6, y + 120, 300, 2); const m = await read(page); await wheelAt(ctx, ...(await middle(page, '#dlg')), 900, 8); const b = await read(page); await page.evaluate(() => { document.getElementById('aside-list').scrollTop = 0 }); await wheelAt(ctx, ...(await middle(page, '#aside-list')), 900, 8); const z = await read(page); seen.push([label, m.stage === 0 && b.stage === 0 && z.stage === 0 && z.y === 0 && z.aside > 0, `${m.stage}/${b.stage}/${z.stage}`]) }
    await grow(3000); await round('變長'); await grow(0); await grow(3000); await round('變短再變長')
    await page.setViewportSize({ width: 1000, height: 700 }); await page.evaluate(() => { document.documentElement.dataset.density = 'lg' }); await d.settle()
    try { await round('換大小與密度') } finally { await page.evaluate(() => { delete document.documentElement.dataset.density }) }
    if (!(await page.evaluate(() => { const e = document.getElementById('stage-scroll'); return e.scrollHeight > e.clientHeight + 1000 }))) throw new InstrumentError('頁面沒有變長')
    return [seen.every(([, ok]) => ok), seen.map(([label, , at]) => `${label} ${at}`).join('、')]
  } },
  { id: 'coexist-late', group: 'coexist', show: 'innerLate', what: '常駐區在對話框打開之後才掛上(開著時才叫出 AI 面板):捲得動,捲到底不帶動頁面', run: async (ctx) => {
    await open(ctx, 'body', 0); await ctx.page.evaluate(() => { window.__grow(3000); window.__showAside() }); await ctx.d.settle(); await wheelAt(ctx, ...(await middle(ctx.page, '#aside-list')), 900, 8); const z = await read(ctx.page)
    return [z.aside > 0 && z.stage === 0 && z.y === 0, `常駐區捲到 ${z.aside}、頁面 ${z.stage}`]
  } },
  { id: 'stage-grow', group: 'coexist', show: 'innerStage', what: '傳了 portalContainer、容器在頁面自己的捲動區裡:打開後頁面才變長,對話框捲到底不帶動頁面', run: async (ctx) => {
    await open(ctx, 'body', 0); await ctx.page.evaluate(() => window.__grow(3000)); await ctx.d.settle(); const { x, y } = await ctx.page.locator('#stage-scroll').boundingBox(); await wheelAt(ctx, x + 6, y + 220, 600); const z = await read(ctx.page)
    return [z.stage === 0 && z.y === 0 && (await blockingWheel(ctx.page)).includes('document'), `頁面 ${z.stage}`]
  } },
  { id: 'coexist-nested', group: 'coexist', show: 'inner', what: '並存對話框裡再開一個對話框:只捲上層;關上層後背景還鎖著、常駐區捲得動', run: async (ctx) => {
    const { page, d } = ctx; await open(ctx, 'body', 0); await page.evaluate(() => window.__grow(3000)); await page.locator('#inner-open').click(); await d.settle(); if (!(await isOpen(page, 'inner'))) throw new InstrumentError('上層沒有打開')
    const a = await read(page); await wheelAt(ctx, ...(await middle(page, '#inner')), 900, 8); const b = await read(page); await d.press('Escape'); await wheelAt(ctx, 6, 300, 300, 2); await wheelAt(ctx, ...(await middle(page, '#aside-list')), 900, 8); const z = await read(page)
    return [b.inner > 0 && b.outer === a.outer && z.stage === 0 && z.y === 0 && z.aside > 0 && !(await isOpen(page, 'inner')) && await isOpen(page), `上層 ${b.inner}、下層 ${a.outer} → ${b.outer}、頁面 ${z.stage}、常駐區 ${z.aside}`]
  } },
  { id: 'coexist-touch', group: 'coexist', show: 'inner', what: '滑鼠為主、也有觸控的裝置:手指在遮罩上滑、在常駐區滑到底,都不帶動頁面;常駐區滑得動', run: async (ctx) => {
    const { page, d } = ctx; const cdp = await page.context().newCDPSession(page)
    await page.evaluate(() => { const real = window.matchMedia; window.matchMedia = (q) => (q === '(pointer: coarse)' ? { matches: false } : real.call(window, q)); window.__unmock = () => { window.matchMedia = real } }) // 觸控模擬會讓瀏覽器回報手指為主
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true })
    const swipe = async (x, y, by) => { const send = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at === undefined ? [] : [{ x, y: at }] }); await send('touchStart', y); for (let i = 1; i <= 8; i++) { await send('touchMove', y + (by * i) / 8); await page.waitForTimeout(16) } await send('touchEnd'); await page.waitForTimeout(250); await d.settle() } // 固定等待:手指放開後的滑行先過瀏覽器端
    try {
      await open(ctx, 'body', 0); await page.evaluate(() => window.__grow(3000)); await d.settle(); const { x, y } = await page.locator('#stage-scroll').boundingBox(); await swipe(x + 6, y + 200, -150); const m = await read(page)
      const at = await middle(page, '#aside-list'); await swipe(at[0], at[1] + 50, -100); const b = await read(page); await page.evaluate(() => { const e = document.getElementById('aside-list'); e.scrollTop = e.scrollHeight }); await d.settle(); await page.waitForTimeout(120); for (let i = 0; i < 3; i++) await swipe(at[0], at[1] + 50, -100); const z = await read(page) // 固定等待:合成器先收到新的捲動位置;多滑幾下,第一下可能還在用掉最後不到 1px
      return [m.stage === 0 && z.stage === 0 && z.y === 0 && b.aside > 0, `遮罩上滑 ${m.stage}、常駐區滑到 ${b.aside}、到底再滑 ${z.stage}`]
    } finally { await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false }); await page.evaluate(() => window.__unmock()); await cdp.detach() }
  } },
  { id: 'coexist-close', group: 'coexist', show: 'coexist', what: '並存:關掉後整頁與舞台都能捲', run: async (ctx) => {
    const a = await open(ctx, 'html', 0); await ctx.d.press('Escape'); const { x, y } = await ctx.page.locator('#stage-scroll').boundingBox(); await wheelAt(ctx, x + 6, y + 200, 100); const b = await read(ctx.page); await wheelAt(ctx, 6, 40, 100); const z = await read(ctx.page)
    return [b.stage > a.stage && z.y > a.y, `舞台 ${a.stage} → ${b.stage}、整頁 ${a.y} → ${z.y}`]
  } },
  { id: 'coexist-in-scroller', group: 'coexist', show: 'coexistInScroller', what: '並存、定位框在頁面內部的捲動區裡:照舊走會攔的那條,遮罩上滾不帶動那個捲動區', run: async (ctx) => {
    const a = await open(ctx); const { x, y } = await ctx.page.locator('#stage-scroll').boundingBox(); await wheelAt(ctx, x + 6, y + 200, 600); const z = await read(ctx.page); const f = await blockingWheel(ctx.page)
    return [z.stage === a.stage && z.y === a.y && f.includes('document'), `捲動區 ${a.stage} → ${z.stage}、背景 ${a.y} → ${z.y}、監聽在 ${f.join('、') || '沒有'}`]
  } },
  { id: 'on-coexist', group: 'coexist', show: 'over', what: '並存對話框開著(走會攔的那條),再開一個一般對話框:上層捲得動,背景不動', run: async (ctx) => {
    const a = await open(ctx, 'body', 0); if (!(await isOpen(ctx.page, 'under'))) throw new InstrumentError('並存對話框沒有開著')
    await wheelAt(ctx, ...(await middle(ctx.page, '#dlg')), 200); const z = await read(ctx.page); return [z.outer > a.outer && z.y === a.y, `上層 ${a.outer} → ${z.outer}、背景 ${a.y} → ${z.y}`]
  } },
  { id: 'list-in-dialog', group: 'page', show: 'dialog', control: true, what: '框裡開的下拉:滾清單就捲清單,對話框與背景不動', run: async (ctx) => {
    const a = await open(ctx); await ctx.page.locator('#dlg [role=combobox]').click(); await ctx.d.settle(); const l = await middle(ctx.page, '[data-radix-popper-content-wrapper]'); const s = await read(ctx.page); await wheelAt(ctx, ...l, 120); const z = await read(ctx.page)
    return [z.list > s.list && z.outer === s.outer && z.y === a.y, `清單 ${s.list} → ${z.list}、對話框 ${s.outer} → ${z.outer}、背景 ${a.y} → ${z.y}`]
  } },
  { id: 'tip-in-dialog', group: 'page', show: 'dialog', control: true, what: '框裡開的小浮層:停在上面滾,捲的是對話框', run: async (ctx) => {
    const a = await open(ctx); await ctx.page.click('#tip'); await ctx.d.settle(); const l = await middle(ctx.page, '#tip-body'); await wheelAt(ctx, ...l, 60); const z = await read(ctx.page)
    return [z.outer > 0 && z.y === a.y, `對話框捲到 ${z.outer}、背景 ${a.y} → ${z.y}`]
  } },
  { id: 'container', group: 'page', show: 'boxed', what: '傳了 portalContainer(遮罩只蓋舞台):舞台外的捲動區不動', run: async (ctx) => {
    const a = await open(ctx); await wheelAt(ctx, ...(await middle(ctx.page, '#stage-scroll')), 300); const z = await read(ctx.page); return [z.stage === a.stage && z.y === a.y, `舞台外的捲動區 ${a.stage} → ${z.stage}、背景 ${a.y} → ${z.y}`]
  } },
]
const LIB = 'lib/modal-scroll-lock.tsx'
const BG = (kind) => KINDS.map((k) => `bg-${k}-${kind}`)
// 同一種弄壞法會紅到兩組的列(red 照組分),就各列一次:runSourceRows 只重跑同組的列
const both = ({ red, ...m }) => Object.entries(red).map(([group, ids]) => ({ ...m, group, id: group === 'page' ? m.id : `${m.id}-${group}`, red: ids }))
const MUTANTS = [
  { id: 'radix-overlay', group: 'free', what: '遮罩改回 Radix 的(修前)', file: LIB, red: FREE.map((k) => `free-${k}`), apply: (s) => replaceOnce(s, /return free && \(known \|\| !modal\)/, 'return free && !document && (known || !modal)') },
  ...both({ id: 'body-only', what: '只鎖 body', file: LIB, red: { page: [...BG('html'), 'swap'], coexist: ['coexist-html'] }, apply: (s) => replaceOnce(s, /if \(cssLocks\+\+ === 0 && /, 'if (cssLocks++ < 0 && ') }),
  { id: 'read-late', what: '鎖上之後才讀 html 的樣式', file: LIB, red: ['read-early'], apply: (s) => replaceOnce(s, /=== 0 && rootScrolls\)/, '=== 0 && (getComputedStyle(root).overflowY, rootScrolls))') },
  ...both({ id: 'no-body-lock', what: '不鎖 body', file: LIB, red: { page: [...BG('body'), 'layers-nested', 'layers-together', 'container'], coexist: ['coexist-body', 'coexist-list', 'coexist-grow', 'coexist-nested', 'coexist-touch'] }, apply: (s) => replaceOnce(s, /<RemoveScrollBar \/>/, '<></>') }),
  ...both({ id: 'no-restore', what: '關掉後 html 沒解鎖', file: LIB, red: { page: ['restore', 'layers-nested', 'layers-together', 'swap'], coexist: ['coexist-close'] }, apply: (s) => replaceOnce(s, /root\.removeAttribute\("data-modal-scroll-lock"\)/, 'void 0') }),
  { id: 'ignore-under', group: 'coexist', what: '不看底下有沒有別的鎖', file: LIB, red: ['on-coexist'], apply: (s) => replaceOnce(s, /> cssLocks$/m, '> Infinity') },
  { id: 'ignore-scroller', group: 'coexist', what: '不看在不在頁面內部的捲動區裡', file: LIB, red: ['stage-grow', 'coexist-in-scroller'], apply: (s) => replaceOnce(s, / && !within\?\.\(\)\.some\(\(el\) => el && insideScroller\(el\)\)/, '') },
  { id: 'no-kept-guard', group: 'coexist', what: '常駐區外面的捲動區不守', file: LIB, red: ['coexist-narrow', 'coexist-grow', 'coexist-late', 'coexist-nested', 'coexist-touch'], apply: (s) => replaceOnce(s, /^    arm\(\)$/m, '    void arm') },
  { id: 'guard-on-scroller', group: 'free', what: '監聽掛在常駐區外面的捲動區上', file: LIB, red: ['free-coexist', 'free-coexistPlain', 'free-narrow'], apply: (s) => replaceOnce(s, /keepRef\.current\(\)\.filter\(\(el\): el is HTMLElement => insideScroller\(el\.parentElement\)\)/, 'keepRef.current().map((el) => el.closest("#shell") as HTMLElement)') },
  { id: 'live-overflow', group: 'coexist', what: '只看打開那一刻有沒有東西可捲', file: LIB, red: ['coexist-grow', 'stage-grow', 'coexist-nested', 'coexist-touch'], apply: (s) => replaceOnce(s, /if \(\/auto\|scroll\/\.test\(overflowX \+ overflowY\)\) return true/, 'if (/auto|scroll/.test(overflowX + overflowY) && (cur.scrollHeight > cur.clientHeight || cur.scrollWidth > cur.clientWidth)) return true') },
  { id: 'inert-mask', group: 'coexist', what: '並存遮罩不進保留集合(被標成 inert)', file: 'components/Dialog/dialog.tsx', red: ['coexist-grow', 'coexist-nested', 'coexist-touch'], apply: (s) => replaceOnce(s, /\[contentEl, maskRef\.current, \.\.\.persistentElements\(\)\]/, '[contentEl, ...persistentElements()]') },
  { id: 'arm-once', group: 'coexist', what: '守衛只在打開時掛一次', file: LIB, red: ['coexist-late'], apply: (s) => replaceOnce(s, /\}, \[active, keep\]\)/, '}, [active])') },
  { id: 'no-touch-guard', group: 'coexist', what: '常駐區只擋滾輪不擋手指', file: LIB, red: ['coexist-touch'], apply: (s) => replaceOnce(s, /el\.addEventListener\("touchmove", touch, \{ passive: false \}\)/, 'void 0') },
  { id: 'no-surface', group: 'close', what: '遮罩不登記成點了就關的表面', file: LIB, red: ['mask-stopped'], apply: (s) => replaceOnce(s, /useComposedRefs<HTMLDivElement>\(ref, useDismissableLayerSurface\(\)\)/, '(useDismissableLayerSurface(), useComposedRefs<HTMLDivElement>(ref))') },
  { id: 'state-stuck', group: 'close', what: '遮罩的 data-state 不跟著關', file: LIB, red: ['exit-dialog', 'exit-controlled', 'exit-sheet', 'exit-viewer'], apply: (s) => replaceOnce(s, /data-state=\{open \? "open" : "closed"\}/, 'data-state={open === null ? "closed" : "open"}') },
].map((m) => ({ group: 'page', ...m }))

const part = process.argv.find((a) => a.startsWith('--part='))?.slice('--part='.length)
if (part && !ROWS.some((r) => r.group === part)) { console.error(`--part 只認 ${[...new Set(ROWS.map((r) => r.group))].join('、')}`); process.exit(2) }
const inPart = ({ group }) => !part || group === part
process.exit(await runSourceRows({ name: `modal-scroll-lock${part ? `(${part})` : ''}`, harness: HARNESS, rows: ROWS.filter(inPart), mutants: MUTANTS.filter(inPart), selftest: process.argv.includes('--selftest') }))
