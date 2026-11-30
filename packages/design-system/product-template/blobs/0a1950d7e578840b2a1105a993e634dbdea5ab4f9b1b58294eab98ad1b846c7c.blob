// Frame-addressable film: the renderer calls window.__setFrame(n) for every frame and screenshots the page.
import './styles.css'
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import * as F from './Film.tsx'
import { jumpList, lintAll, report } from './core/camlint.ts'

const ROOT = F.ROOT

const params = new URLSearchParams(location.search)
let setFrameExternal: (n: number) => void = () => {}

async function boot() {
  const metas: Record<string, F.TakeMeta> = {}
  for (const t of F.TAKES) metas[t] = await (await fetch(`${ROOT}/${t}/meta.json`)).json()
  await F.preloadCutouts()
  function Root() {
    const [frame, setFrame] = useState(Number(params.get('frame') ?? 0))
    setFrameExternal = setFrame
    return <F.Film frame={frame} metas={metas} />
  }
  const root = createRoot(document.getElementById('root')!)
  await F.preloadFrame(Number(params.get('frame') ?? 0), metas)
  flushSync(() => root.render(<Root />))
  const w = window as unknown as Record<string, unknown>
  w.__setFrame = async (n: number) => {
    await F.preloadFrame(n, metas)
    flushSync(() => setFrameExternal(n))
    await Promise.all([...document.images].map((i) => i.decode().catch(() => {})))
  }
  w.__totalFrames = F.TOTAL_FRAMES
  w.__cues = F.cutCues(metas)
  // camera / time-remap lint over every take shot, from the same functions that render them
  const lintShots = F.SHOTS.flatMap((s, i) => (s.kind === 'take' ? [{ name: s.card?.text ?? `take${i}`, take: s.take, dur: s.dur, keys: s.keys, cursor: s.cursor, scrollFx: s.scrollFx }] : []))
  w.__lint = () => report(lintAll(lintShots))
  w.__jumps = () => jumpList(lintShots)
  await Promise.all([...document.images].map((i) => i.decode().catch(() => {})))
  w.__ready = true
}
boot()
