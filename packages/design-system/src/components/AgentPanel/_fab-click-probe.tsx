// AI agent 入口鈕點擊探針(畫面版;BL-219,2026-12-03)—— 「展示」頁 test-only 範例 `UrlRegistryDemoFabProbe` 用,不是 story 檔。
// 為什麼有它:下游 owner 的電腦上只有在 github.io 打不開入口鈕(同一包建置在 Netlify 正常;誤判拖曳、遮罩、外框、建置版本都已排除),
// 那台開不了 DevTools,所以把紀錄畫在畫面上:每按一下入口鈕記一行 —— 按下時最上層是誰、途中移動次數與最遠距離、放開位移、
// 事件順序(down / got / up / lost / click、合成與否、click detail 與時間)、600ms 後有沒有打開;第一行列瀏覽器版本、網域、視窗、外來 script 數。
// 放開位移同時記頁面座標與螢幕座標(2026-12-22):入口鈕照頁面座標判拖曳(≥ 8px 不開)。頁面位移大、螢幕位移小 = 手沒動、是頁面座標跳了;
// 兩個都大 = 指標真的移動了。按下到放開之間縮放有變也寫出來。
// 探針原文只住這裡(由 story 引入;交接資料夾那份是草稿,不再另放 Console 版)。只讀不改:不改頁面行為、不送任何東西出去;
// 結果也放在 window.__fabProbe(開得了 DevTools 時 `copy(JSON.stringify(__fabProbe))`)。
// 紀錄框不接指標(pointer-events: none)、不設 z-index(不進全 DS 層級表):畫在頁面最後,入口鈕在面板收起時才看得到,不會被它蓋住。
// 慣例同 `AppShell/_demo-helpers.tsx`(`_` 前綴 = demo / private helper,naming-structure-invariant R2)。
//
// ── 消費的 SSOT ──
// - 色與字:`bg-surface` / `text-fg` / `border-border` / `text-caption` / `font-mono`(tokens;不寫色碼、不寫任意值)
// - 入口鈕與關閉鈕的名稱:AgentPanel 預設文案「開啟智慧代理」「關閉面板」(與交接草稿、scripts/gates/browser/agent-url-registry-demo-invariant.mjs 同一組)
import * as React from 'react'
import { createPortal } from 'react-dom'

const FAB = 'button[aria-label="開啟智慧代理"]'
const CLOSE = 'button[aria-label="關閉面板"]'
const TRACKED = ['pointerdown', 'pointermove', 'gotpointercapture', 'pointerup', 'lostpointercapture', 'pointercancel', 'mousedown', 'mouseup', 'click'] as const
const SHORT: Record<string, string> = { pointerdown: 'down', gotpointercapture: 'got', pointerup: 'up', lostpointercapture: 'lost', pointercancel: 'cancel', mousedown: 'mdown', mouseup: 'mup', click: 'click' }

interface ProbeEvent { type: string; ms: number; dx: number | null; dy: number | null; screenDx: number | null; screenDy: number | null; isTrusted: boolean; detail: number; pointerId: number | null; buttons: number; target: string; top3: string }
interface ProbePress { n: number; x0: number; y0: number; screenX0: number; screenY0: number; zoom0: string; zoomUp?: string; t0: number; pointerType: string; fabOnTopAtDown: boolean; top3AtDown: string; moves: number; maxDist: number; events: ProbeEvent[]; openedAfter600ms?: boolean; reported?: boolean }
interface ProbeRecord { env: Record<string, unknown>; presses: ProbePress[] }

const label = (el: Element | null): string => {
  if (!el || el.nodeType !== 1) return String(el)
  const aria = el.getAttribute('aria-label')
  const data = Array.from(el.attributes).map((a) => a.name).filter((n) => n.startsWith('data-') && n !== 'data-state').slice(0, 2).join(',')
  return el.tagName.toLowerCase() + (aria ? `[${aria}]` : '') + (data ? `{${data}}` : '') + ` z=${getComputedStyle(el).zIndex}`
}
const top3 = (x: number, y: number) => document.elementsFromPoint(x, y).slice(0, 3).map(label).join(' > ')
const visible = (el: Element | null) => !!el && (el as HTMLElement).checkVisibility?.() !== false && el.getBoundingClientRect().width > 0
const isOpen = () => visible(document.querySelector(CLOSE))
const fabRect = () => { const f = document.querySelector(FAB); return f && visible(f) ? f.getBoundingClientRect() : null }
const inRect = (r: DOMRect | null, x: number, y: number) => !!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom

const zoom = () => `${Math.round(window.devicePixelRatio * 100) / 100}×${Math.round((window.visualViewport?.scale ?? 1) * 100) / 100}`
const distance = (dx: number | null | undefined, dy: number | null | undefined) => (dx == null || dy == null ? '?' : `${Math.round(Math.hypot(dx, dy))}px`)

function lineOf(c: ProbePress): string {
  const up = c.events.find((e) => e.type === 'pointerup')
  const shift = `${distance(up?.dx, up?.dy)}(螢幕 ${distance(up?.screenDx, up?.screenDy)})${c.zoomUp && c.zoomUp !== c.zoom0 ? ` 縮放 ${c.zoom0}→${c.zoomUp}` : ''}`
  const seq = c.events.map((e) => (SHORT[e.type] ?? e.type) + (e.isTrusted ? '' : '(合成)') + (e.type === 'click' ? `d${e.detail}@${e.ms}ms` : '')).join('>')
  return `#${c.n} ${c.openedAfter600ms ? '打開✓' : '沒開✗'} 按下時最上層:${c.fabOnTopAtDown ? '入口鈕' : c.top3AtDown.split(' > ')[0]} | 移動${c.moves}次 最遠${c.maxDist}px 放開位移${shift} | ${seq}`
}

/** 掛在範例那一頁:記錄每一次按在入口鈕上的按下,左下角畫紀錄框。 */
export function FabClickProbe() {
  const [lines, setLines] = React.useState<string[]>([])
  const [envLine, setEnvLine] = React.useState('')
  React.useEffect(() => {
    const env = {
      ua: navigator.userAgent, host: location.host, inIframe: window.self !== window.top, dpr: window.devicePixelRatio, viewport: [window.innerWidth, window.innerHeight],
      thinClientScripts: document.querySelectorAll('script[src*="thin-client"]').length,
      foreignScripts: Array.from(document.scripts).map((s) => s.src).filter((s) => s && !s.startsWith(location.origin)),
      pointerFine: window.matchMedia('(pointer: fine)').matches, anyHover: window.matchMedia('(any-hover: hover)').matches, maxTouchPoints: navigator.maxTouchPoints,
    }
    const probe: ProbeRecord = { env, presses: [] }
    Object.assign(window, { __fabProbe: probe })
    const browser = (navigator.userAgent.match(/(Chrome|Edg|Firefox|Safari)\/[\d.]+/) ?? ['?'])[0]
    // 只印網站名稱,不印埠號:每次拍圖的埠號都不同,對照會整排不一樣(完整的在 env.host)
    setEnvLine(`${browser} · ${location.hostname} · ${window.innerWidth}×${window.innerHeight} · 縮放 ${zoom()} · iframe:${env.inIframe ? '是' : '否'} · 外來 script ${env.foreignScripts.length}`)
    let cur: ProbePress | null = null
    const timers = new Set<number>()
    const report = (c: ProbePress) => {
      if (c.reported) return
      c.reported = true
      if (cur === c) cur = null // 這一下結束:之後的事件(例如關面板)不算進來
      console.log(`#${c.n} ${c.openedAfter600ms ? '打開' : '沒開'}|按下時入口鈕在最上層:${c.fabOnTopAtDown ? '是' : '否'}|途中移動 ${c.moves} 次、最遠 ${c.maxDist}px`, c.events)
      setLines((prev) => [...prev, lineOf(c)].slice(-12))
    }
    const onEvent = (e: Event) => {
      const p = e as PointerEvent
      if (e.type === 'pointerdown') {
        const target = e.target instanceof Element ? e.target : null
        const hitFab = !!target?.closest(FAB)
        if (!hitFab && !inRect(fabRect(), p.clientX, p.clientY)) return // 不是按在入口鈕上(或它的範圍內)的按下,不記
        if (cur) report(cur)
        const c: ProbePress = { n: probe.presses.length + 1, x0: p.clientX, y0: p.clientY, screenX0: p.screenX, screenY0: p.screenY, zoom0: zoom(), t0: e.timeStamp, pointerType: p.pointerType, fabOnTopAtDown: hitFab, top3AtDown: top3(p.clientX, p.clientY), moves: 0, maxDist: 0, events: [] }
        cur = c
        probe.presses.push(c)
        const timer = window.setTimeout(() => { timers.delete(timer); c.openedAfter600ms = isOpen(); report(c) }, 600)
        timers.add(timer)
      }
      if (!cur) return
      if (e.type === 'pointermove') { cur.moves++; cur.maxDist = Math.max(cur.maxDist, Math.round(Math.hypot(p.clientX - cur.x0, p.clientY - cur.y0))); return }
      const hasXY = p.clientX !== 0 || p.clientY !== 0
      if (e.type === 'pointerup') cur.zoomUp = zoom()
      cur.events.push({
        type: e.type, ms: Math.round(e.timeStamp - cur.t0), dx: hasXY ? Math.round(p.clientX - cur.x0) : null, dy: hasXY ? Math.round(p.clientY - cur.y0) : null,
        screenDx: hasXY ? Math.round(p.screenX - cur.screenX0) : null, screenDy: hasXY ? Math.round(p.screenY - cur.screenY0) : null,
        isTrusted: e.isTrusted, detail: (e as MouseEvent).detail ?? 0, pointerId: p.pointerId ?? null, buttons: p.buttons ?? 0,
        target: label(e.target instanceof Element ? e.target : null), top3: hasXY ? top3(p.clientX, p.clientY) : '',
      })
    }
    for (const t of TRACKED) window.addEventListener(t, onEvent, true)
    return () => {
      for (const t of TRACKED) window.removeEventListener(t, onEvent, true)
      for (const timer of timers) window.clearTimeout(timer)
    }
  }, [])
  if (typeof document === 'undefined') return null
  return createPortal(
    <pre data-fab-probe-box="" className="pointer-events-none fixed bottom-2 left-2 m-0 max-w-md overflow-hidden whitespace-pre-wrap rounded-md border border-border bg-canvas bg-[image:linear-gradient(var(--surface),var(--surface))] px-2 py-1 font-mono text-caption text-foreground">
      {['入口鈕探針 ' + envLine, '關面板後照平常點入口鈕;每按一下記一行(600ms 後判有沒有打開)', ...lines].join('\n')}
    </pre>,
    document.body,
  )
}
