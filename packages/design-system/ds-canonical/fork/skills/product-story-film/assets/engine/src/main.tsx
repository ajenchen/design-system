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

// The engine has no look of its own: until the film names a story that exists, declares its style (core/style.ts) and
// has every custom view its story names, nothing renders. The reason goes on screen, to the console and to
// window.__fatal, which lint.cjs / stills.cjs / cues.cjs / render.cjs print before exiting 1.
function StyleMissing({ problems }: { problems: string[] }) {
  return (
    <div style={{ position: 'absolute', inset: 0, /* @layout-space-magic-ok: 影片引擎沒定風格時的錯誤頁,不在產品版面裡,離畫面邊緣留固定距離 */ padding: 96, background: '#ffffff', color: '#7f1d1d', whiteSpace: 'pre-wrap', /* @token-registry-ok: 影片引擎沒定風格時的錯誤頁，字要大到一開頁就讀得到 */ fontSize: 34, lineHeight: 1.5 }}>
      {problems.join('\n\n')}
    </div>
  )
}

async function boot() {
  const w = window as unknown as Record<string, unknown>
  const problems = F.storyProblems()
  if (!problems.length) problems.push(...F.styleProblems(), ...F.customProblems())
  if (problems.length) {
    w.__fatal = `STYLE MISSING\n${problems.join('\n')}`
    console.error(w.__fatal)
    createRoot(document.getElementById('root')!).render(<StyleMissing problems={problems} />)
    return
  }
  // the frame is the story's output size (styles.css holds the 1920×1080 default); the tools size the page to
  // window.__output (engine_ready.cjs)
  const rootEl = document.getElementById('root')!
  rootEl.style.width = `${F.OUTPUT.w}px`
  rootEl.style.height = `${F.OUTPUT.h}px`
  w.__output = F.OUTPUT
  w.__story = F.STORY_NAME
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
  w.__setFrame = async (n: number) => {
    await F.preloadFrame(n, metas)
    flushSync(() => setFrameExternal(n))
    await Promise.all([...document.images].map((i) => i.decode().catch(() => {})))
  }
  w.__totalFrames = F.TOTAL_FRAMES
  w.__cues = F.cutCues(metas)
  w.__sound = F.SOUND
  // camera / time-remap lint over every take shot, from the same functions that render them; `live` and `time` come
  // from capture.cjs (where a spinner, video or blinking caret is on screen, and the virtual ms of every frame)
  const lintShots = F.lintShots(metas)
  w.__lint = () => report(lintAll(lintShots))
  w.__jumps = () => jumpList(lintShots)
  await Promise.all([...document.images].map((i) => i.decode().catch(() => {})))
  w.__ready = true
}
boot()
