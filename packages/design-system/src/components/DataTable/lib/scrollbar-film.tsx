// ────────────────────────────── 消費的 SSOT ──────────────────────────────
// - 做法與邊界:../data-table-scroll-performance.spec.md「捲軸把手不等主執行緒」「骨架只有一塊」
// - 捲軸的顏色、圓角、深淺色:瀏覽器依 `color-scheme` 畫(../../ScrollArea/scroll-area.spec.md「視覺 token」),這裡沒有自己的顏色與間距
// - 骨架的花樣與顏色:由呼叫端(../data-table.tsx `unmountedSkeletonStyle`)畫好傳進來
// - `useLayoutEffect`:@/design-system/hooks/effects(伺服器端渲染不警告的共用版)
import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'

type Timeline = new (options: object) => AnimationTimeline

function follow(win: HTMLElement, from: HTMLElement, Timeline: Timeline, axis: 'x' | 'y') {
  const film = win.firstElementChild as HTMLElement, bar = win.previousElementSibling as HTMLElement
  const [size, cross, at, side] = axis === 'y' ? (['Height', 'Width', 'scrollTop', 'bottom'] as const) : (['Width', 'Height', 'scrollLeft', 'left'] as const)
  /** lead = 把手那一個;px = 裝置像素比 */
  let run: Animation[] = [], lead: Animation | undefined, thick = 0, move = 0, px = 1
  // 不用捲時是 0,當分母會丟錯
  const max = () => from[`scroll${size}`] - from[`client${size}`] || 1
  /** 從移 a 個到移 b 個裝置像素 */
  const slide = (a: number, b: number) => ({ translate: [a, b].map((n) => (axis === 'y' ? '0 ' : '') + n / px + 'px') })
  /** 照代理此刻的位置寫:底片在前後半個像素透明;浮動捲軸在這裡位移是 0 */
  const keys = (p = from[at] / max(), half = 0.5 / max(), a = Math.max(0, p - half), b = Math.min(1, p + half)): PropertyIndexedKeyframes =>
    thick ? { opacity: [1, 1, 0, 0, 1, 1], offset: [0, a, a, b, b, 1] } : slide(-p * move, (1 - p) * move)
  const stop = () => { run = run.filter((a) => a.cancel()) }
  const play = (el: Element, frames: PropertyIndexedKeyframes, more?: KeyframeAnimationOptions) => (run = [el.animate(frames, { timeline: new Timeline({ source: from, axis }), fill: 'both', ...more }), ...run])[0]
  const start = () => {
    stop()
    px = devicePixelRatio
    // 瀏覽器用裝置像素畫捲軸、每一段都取整數;照同一套算,把手才落在同一個像素(+0.01 = 剛好 .5 的邊,換算回來常少一點點)
    const snap = (v: number) => Math.round(v * px + 0.01), r = bar.getBoundingClientRect(), whole = axis === 'y' ? r.height : r.width, long = snap(r[axis] + whole) - snap(r[axis])
    thick = bar[`offset${cross}`] - bar[`client${cross}`]
    // 兩端按鈕:細的(厚 15)長 18,粗的跟厚度一樣;把手最短 17、捨去小數(同機逐像素對過)。底片兩倍長;跟把手同是單數或雙數,正中間才是整數
    const arrow = thick && Math.round((thick > 16 ? thick : 18) * px), track = long - 2 * arrow, thumb = Math.max(Math.floor(17 * px), Math.round((track * long) / bar[`scroll${size}`] / px)), len = 2 * long + (thumb % 2), top = (thumb - len) / 2
    move = track - thumb
    // 祖先正在縮放(對話框進場):量到的不是真的長,這次不掛;滑鼠移到下一格、或內容捲過滑鼠底下時再試
    if (Math.abs(whole - bar[`offset${size}`]) > 1) return
    if (move <= 0 || (thick && /Mac/.test(navigator.platform))) return
    lead = play(thick ? win : bar, keys())
    if (!thick) return
    win.style.cssText = `${size}:${track / px}px;${cross}:${thick}px;${side}:${arrow / px}px`
    film.style.cssText = `${size}:${len / px}px`
    ;(film.firstElementChild as HTMLElement).style.cssText = `${size}:${(len * (len - 2 * arrow)) / thumb / px}px`
    film[at] = 1e9
    film[at] = film[at] / 2 + 1
    play(film, slide(top, top + move), { easing: `steps(${move})` })
  }
  // 中止控制器自己就有 `signal`,直接當監聽的選項用
  const ro = new ResizeObserver(() => run[0] && start()), off = new AbortController()
  ro.observe(bar)
  ro.observe(bar.firstElementChild!)
  from.addEventListener('scroll', () => (lead?.effect as KeyframeEffect | undefined)?.setKeyframes(keys()), off)
  from.addEventListener('pointerover', (e) => run[0] || e.buttons || start(), off)
  from.addEventListener('pointerleave', stop, off)
  return () => {
    stop()
    ro.disconnect()
    off.abort()
  }
}

/**
 * 捲動中的捲軸把手由瀏覽器帶,不等主執行緒(data-table-scroll-performance.spec.md「捲軸把手不等主執行緒」)。
 *
 * 看得到的捲軸是代理(捲動盒自己的藏起來),位置由捲動事件抄過去:頁面一忙,內容已經捲走,把手還停著。
 * - 佔版面的捲軸:代理上面疊一段「底片」—— 另一條原生捲軸,比軌道長兩倍、把手停在正中間,由捲動時間軸帶著移動,只露出軌道那一段。
 *   顏色、圓角、深淺色都是瀏覽器畫的,跟代理同一種元件。代理跟上時(前後半個像素)底片全透明,看到的就是代理。
 * - 浮動捲軸(不佔版面,只畫把手):沒有軌道要留在原地,代理自己移;位移 = 捲動盒此刻離代理抄到的位置多遠,跟上時是 0。
 * 滑鼠進到內容才掛上、離開就拿掉:停在捲軸上、按著拖時是代理本人,平常也沒有動畫在跑。瀏覽器不支援、Mac 佔版面的捲軸(兩端沒有按鈕,沒對過):照舊抄位置。
 */
export function ScrollbarFilm({ axis, box }: { axis: 'x' | 'y'; box: React.RefObject<HTMLElement | null> }) {
  const ref = React.useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const { ScrollTimeline } = window as Window & { ScrollTimeline?: Timeline }
    if (box.current && ScrollTimeline) return follow(ref.current!, box.current, ScrollTimeline, axis)
  }, [axis, box])
  return <div ref={ref} aria-hidden data-axis={axis} className="dtBarFilm"><div tabIndex={-1}><div /></div></div>
}

/**
 * 捲動時的骨架:黏在可視範圍上,捲多少就往上移多少,看起來跟著內容走(data-table-scroll-performance.spec.md「骨架只有一塊」)。
 * 比可視範圍高一輪花樣(`cycle`),移滿一輪從頭來(0 = 不跟,載入中)。
 * 位置平常由捲動事件寫;滑鼠在內容上、手指碰到、或正在捲的時候,另外掛上捲動時間軸的動畫,主執行緒忙時照樣跟。
 * 不捲就拿掉:這種動畫永遠不會播完,一直掛著的話,等「頁面上的動畫都停了」的程式(產品的測試、截圖工具)會一直等下去。
 * `ground` = 骨架自己墊一層不透明的底,顏色同釘選欄(左、右釘選欄的骨架才要;BL-1631):釘選欄疊在中間欄上面,它那一層的磚還沒畫好時是透明的,
 * 沒有這層底,中間欄的骨架就從它的骨架條之間透上來,列底線也疊兩次。底畫在會移動的這一塊上,它比可視範圍高一輪,移到哪都蓋滿;不另外多一層。
 * `total` = 列的總高:換了就在同一次畫面更新照新的重掛。不能用 ResizeObserver 看列那一層:量列高的通知當場把它改高,
 * 那一輪送不到,瀏覽器會往頁面丟「ResizeObserver loop」錯誤(同 lib/pause-watch.ts)。
 */
export function SkeletonFilm({ cycle, total, ground, height = `calc(100% + ${cycle}px)`, children }: { cycle: number; total: number; ground?: boolean; height?: string; children: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null), again = React.useRef<(() => void) | undefined>(undefined)
  useLayoutEffect(() => {
    const el = ref.current!, box = el.closest<HTMLElement>('[data-datatable-hscroll]'), { ScrollTimeline } = window as Window & { ScrollTimeline?: Timeline }
    if (!box || !cycle) return
    let run: Animation | undefined, over = false, moving = false, timer: ReturnType<typeof setTimeout> | undefined
    const write = () => { el.style.translate = `0 ${-(box.scrollTop % cycle)}px` }
    const stop = () => { run = run?.cancel() as undefined }
    const play = () => {
      const max = box.scrollHeight - box.clientHeight
      stop()
      if (ScrollTimeline && max > 0) run = el.animate({ translate: ['0 0', `0 ${-cycle}px`] }, { timeline: new ScrollTimeline({ source: box, axis: 'y' }), fill: 'both', iterations: max / cycle })
    }
    /** 按在這張表格上的手指 */
    const held = new Set<number>()
    const rest = () => { moving = false; over || held.size || stop() }
    const off = new AbortController(), on = { passive: true, signal: off.signal }
    write()
    box.addEventListener('scroll', (e) => {
      write()
      // 表格自己補發的那一筆(拖直捲軸、切密度、藏起再打開)只寫位置,不當成「正在捲」:位置真的有動,瀏覽器自己那一筆會到,由它掛動畫(只有剛捲就藏起再打開時它不送,那時已經停住,不用掛);
      // 沒動就不會有 scrollend,在這裡掛了沒人拿掉。拖著時每次更新都先在這裡掛,瀏覽器每張畫面還要多算一次樣式(2026-12-29)
      if (!e.isTrusted) return
      moving = true
      if (!run) play()
      // Safari 26.0、26.1 有捲動時間軸、沒有 scrollend(26.2 起才有;https://developer.mozilla.org/en-US/docs/Web/API/Element/scrollend_event ):
      // 150 毫秒沒有再捲就當停了,同表格自己判停的時間(data-table.tsx `SCROLL_END_MS`)
      if (!('onscrollend' in window)) { clearTimeout(timer); timer = setTimeout(rest, 150) }
    }, on)
    box.addEventListener('scrollend', rest, on)
    // 點一下、沒有捲:不會有 scrollend,手指離開就拿掉。放開後還在滑的由捲動事件掛著,停下來再拿。
    // 聽在手指按到的那個元素上:按著時那一列可能被換掉(資料更新、捲到別處),拿出畫面的元素收得到手指離開,外面這層收不到
    const ends = ['touchend', 'touchcancel'] as const
    const lift = (e: TouchEvent) => {
      for (const t of e.changedTouches) held.delete(t.identifier)
      // 裡面的元素放開也會傳到這裡,那時 targetTouches 是裡面那個的;自己的手指都離開了才拿掉
      if (e.target === e.currentTarget && !e.targetTouches.length) for (const end of ends) (e.currentTarget as HTMLElement).removeEventListener(end, lift)
      if (!moving) rest()
    }
    box.addEventListener('touchstart', (e) => {
      for (const t of e.changedTouches) held.add(t.identifier)
      if (!run) play()
      for (const end of ends) (e.target as HTMLElement).addEventListener(end, lift, on)
    }, on)
    box.addEventListener('pointerover', (e) => { if (e.pointerType !== 'touch' && !e.buttons) { over = true; if (!run) play() } }, on)
    box.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') { over = false; stop() } }, on)
    // 捲得動多遠變了,掛著的那一段要照新的重掛
    again.current = () => { if (run) play() }
    const ro = new ResizeObserver(again.current)
    ro.observe(box)
    return () => { off.abort(); ro.disconnect(); clearTimeout(timer); stop() }
  }, [cycle])
  useLayoutEffect(() => again.current?.(), [total])
  return <div ref={ref} className={ground ? 'dtMountedGround absolute inset-0' : 'absolute inset-0'} style={{ height, willChange: cycle ? 'transform' : undefined }}>{children}</div>
}
