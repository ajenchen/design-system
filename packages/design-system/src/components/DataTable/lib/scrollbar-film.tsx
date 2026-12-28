import * as React from 'react'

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
  React.useLayoutEffect(() => {
    const win = ref.current!, film = win.firstElementChild as HTMLElement, bar = win.previousElementSibling as HTMLElement, from = box.current
    const Timeline = (window as unknown as { ScrollTimeline?: new (o: object) => AnimationTimeline }).ScrollTimeline
    if (!from || !Timeline) return
    const [size, cross, at, near, far, edge] = axis === 'y' ? (['Height', 'Width', 'scrollTop', 'top', 'bottom', 'bottom'] as const) : (['Width', 'Height', 'scrollLeft', 'left', 'right', 'left'] as const)
    /** lead = 把手那一個 */
    let run: Animation[] = [], lead: Animation | undefined, thick = 0, move = 0
    // 不用捲時是 0,當分母會丟錯
    const max = () => from[`scroll${size}`] - from[`client${size}`] || 1
    /** 從移 a 個到移 b 個裝置像素 */
    const slide = (a: number, b: number): Keyframe[] => [a, b].map((n) => ({ transform: `translate${axis}(${n / devicePixelRatio}px)` }))
    /** 照代理此刻的位置寫:底片在前後半個像素透明;浮動捲軸在這裡位移是 0 */
    const keys = (): Keyframe[] => {
      const p = from[at] / max(), half = 0.5 / max()
      return thick ? [[1, 0], [1, p - half], [0, p - half], [0, p + half], [1, p + half], [1, 1]].map(([opacity, offset]) => ({ opacity, offset: Math.min(1, Math.max(0, offset)) })) : slide(-p * move, (1 - p) * move)
    }
    const stop = () => {
      for (const a of run) a.cancel()
      run = []
      lead = undefined
    }
    const play = (el: Element, frames: Keyframe[], more?: KeyframeAnimationOptions) => {
      const a = el.animate(frames, { timeline: new Timeline({ source: from, axis }), fill: 'both', ...more })
      run.push(a)
      return a
    }
    const start = () => {
      stop()
      // 瀏覽器用裝置像素畫捲軸、每一段都取整數;照同一套算,把手才落在同一個像素(+0.01 = 剛好 .5 的邊,換算回來常少一點點)
      const px = devicePixelRatio, snap = (v: number) => Math.round(v * px + 0.01), r = bar.getBoundingClientRect(), long = snap(r[far]) - snap(r[near])
      // 祖先正在縮放(對話框進場):量到的不是真的長,這次不掛,滑鼠再動一下重來
      if (Math.abs(r[far] - r[near] - bar[`offset${size}`]) > 1) return
      thick = bar[`offset${cross}`] - bar[`client${cross}`]
      // 兩端按鈕:細的(厚 15)長 18,粗的跟厚度一樣;把手最短 17、捨去小數(同機逐像素對過)
      const arrow = thick && Math.round((thick > 16 ? thick : 18) * px), track = long - 2 * arrow
      const thumb = Math.max(Math.floor(17 * px), Math.round((track * long) / bar[`scroll${size}`] / px))
      move = track - thumb
      // 一輪 = 比它的窗口高出來的那一段;移滿一輪,花樣剛好從頭
      if (axis === 'y') for (const bed of from.querySelectorAll('[data-row-shell-band="under"] > svg')) {
        const cycle = bed.clientHeight - bed.parentElement!.clientHeight
        play(bed, slide(0, -cycle * px), { iterations: max() / cycle })
      }
      if (move <= 0 || (thick && /Mac/.test(navigator.platform))) return
      lead = play(thick ? win : bar, keys())
      if (!thick) return
      // 兩倍長;跟把手同是單數或雙數,正中間才是整數
      const len = 2 * long + (thumb % 2), top = (thumb - len) / 2
      win.style.cssText = `${size}:${track / px}px;${cross}:${thick}px;${edge}:${arrow / px}px`
      film.style.cssText = `${size}:${len / px}px`
      ;(film.firstElementChild as HTMLElement).style.cssText = `${size}:${(len * (len - 2 * arrow)) / thumb / px}px`
      film[at] = 1e9
      film[at] = film[at] / 2 + 1
      play(film, slide(top, top + move), { easing: `steps(${move})` })
    }
    const ro = new ResizeObserver(() => { if (run[0]) start() })
    ro.observe(bar)
    ro.observe(bar.firstElementChild!)
    const off = new AbortController(), on = { passive: true, signal: off.signal }
    from.addEventListener('scroll', () => (lead?.effect as KeyframeEffect | undefined)?.setKeyframes(keys()), on)
    from.addEventListener('pointerover', (e) => { if (!run[0] && !e.buttons) start() }, on)
    from.addEventListener('pointerleave', stop, on)
    return () => {
      stop()
      ro.disconnect()
      off.abort()
    }
  }, [axis, box])
  return <div ref={ref} aria-hidden data-axis={axis} className="dtBarFilm"><div tabIndex={-1}><div /></div></div>
}
