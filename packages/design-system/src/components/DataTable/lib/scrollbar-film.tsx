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
    // 一輪 = 比它的窗口高出來的那一段;移滿一輪,花樣剛好從頭
    if (axis === 'y') for (const bed of from.querySelectorAll('[data-row-shell-band="under"] > div')) {
      const cycle = bed.clientHeight - bed.parentElement!.clientHeight
      play(bed, slide(0, -cycle * px), { iterations: max() / cycle })
    }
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
 * - 骨架最底下那一塊(`under`)黏在可視範圍上:捲多少就往上移多少,看起來跟著內容走(同一節「墊底的那一塊」)。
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
