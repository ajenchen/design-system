import { useEffect, useState, type RefObject } from 'react'
import { Control } from './LiveFrame'

/** Explain a wait only when there is one. Cached and ordinary visits finish
 * before the first timer, so nothing flashes. The canvas stays usable. */
export function Waiting({
  world,
  mapped,
  retry,
}: {
  world: RefObject<HTMLElement | null>
  mapped: boolean
  retry: () => void
}) {
  const [stage, setStage] = useState<'quiet' | 'waiting' | 'slow'>('quiet')
  useEffect(() => {
    const el = world.current!
    const done = () =>
      mapped &&
      Array.from(el.querySelectorAll<HTMLImageElement>('.uf-open img')).every(
        (img) => img.loading === 'lazy' || img.complete,
      )
    const timers = [
      window.setTimeout(() => !done() && setStage('waiting'), 400),
      window.setTimeout(() => !done() && setStage('slow'), 10000),
    ]
    // Image events don't bubble. Once every preview has settled, a later
    // full-resolution replacement already has something to look at.
    const stop = () => {
      timers.forEach(clearTimeout)
      el.removeEventListener('load', check, true)
      el.removeEventListener('error', check, true)
    }
    function check() {
      if (!done()) return
      stop()
      setStage('quiet')
    }
    el.addEventListener('load', check, true)
    el.addEventListener('error', check, true)
    // Previews that settled before this effect ran fire nothing more.
    check()
    return stop
  }, [world, mapped])
  useEffect(() => {
    const el = world.current!
    el.toggleAttribute('data-uf-waiting', stage !== 'quiet')
    return () => el.removeAttribute('data-uf-waiting')
  }, [world, stage])
  if (stage === 'quiet') return null
  const what = mapped ? '畫面' : '流程連線'
  return (
    <div className="uf-progress" data-uf-notice role="status">
      {stage === 'slow' ? `${what}載入較久，仍可按標題後方的按鈕開啟原型。` : `正在載入${what}…`}
      {stage === 'slow' && <Control onClick={retry}>重新載入</Control>}
    </div>
  )
}
