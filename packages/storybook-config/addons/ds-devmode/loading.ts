declare global {
  interface Window {
    /** While a story loads, Ctrl and the wheel leave the size of the page alone. */
    __dsHoldPage?: (on: boolean) => void
  }
}

// Ctrl and the wheel zoom the canvas once it is there. Until then they would
// enlarge the whole page, and go on after the canvas has come: a browser that
// was not stopped at the first notch does not ask again during that turn.
// So this runs in the head of both Storybook pages, before anything else loads.
// It is copied into them as text and must not refer to anything outside.
function holdPage() {
  const opt = { capture: true, passive: false }
  const stop = (e: WheelEvent) => {
    // Storybook's own pages, such as its settings, show no story and wait for none.
    if (new URLSearchParams(location.search).get('path')?.startsWith('/settings/')) return
    // Beside the preview the reader asks the browser for a larger page.
    const box = e.view === window && document.getElementById('storybook-preview-iframe')?.getBoundingClientRect()
    const beside =
      box && (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
    if (e.ctrlKey && !beside) e.preventDefault()
  }
  const held = new Set<Window>()
  // The manager shows an empty page in the preview's place until that one arrives.
  const seen = new MutationObserver(() => {
    const frame = document.getElementById('storybook-preview-iframe') as HTMLIFrameElement | null
    if (!frame?.contentWindow) return
    seen.disconnect()
    hold(frame.contentWindow)
  })
  function hold(part: Window) {
    held.add(part)
    part.addEventListener('wheel', stop, opt)
  }
  window.__dsHoldPage = (on) => {
    seen.disconnect()
    for (const part of held) part.removeEventListener('wheel', stop, opt)
    held.clear()
    if (on) hold(window)
  }
  window.__dsHoldPage(true)
  if (window.frameElement?.id !== 'storybook-preview-iframe') seen.observe(document, { childList: true, subtree: true })
}

export const holdPageScript = `<script>(${holdPage})()</script>`

let latest: number | undefined

/** Holds both pages while a story loads. Without a phase it is up, or there will be none. */
export function followLoading(render?: { newPhase: string; renderId: number }) {
  if (!render || render.newPhase === 'preparing') latest = render?.renderId
  // A story that another one replaced still reports its own end.
  if (latest !== undefined && render?.renderId !== latest) return
  const loading = ['preparing', 'loading', 'beforeEach', 'rendering'].includes(render?.newPhase ?? '')
  window.__dsHoldPage?.(loading)
  try {
    // The manager covers the preview until the story is there, and gets the wheel.
    if (window.parent !== window) window.parent.__dsHoldPage?.(loading)
  } catch {
    // The preview is embedded in a page of another site.
  }
}
