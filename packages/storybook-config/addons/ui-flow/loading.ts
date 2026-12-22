// This runs in Storybook's preview head before the application bundle arrives.
// Restrict the loading image to a known local path. Never embed URL text in HTML.
function showCapture() {
  if (
    (window !== window.top && window.frameElement?.id !== 'storybook-preview-iframe') ||
    !location.pathname.endsWith('/iframe.html')
  )
    return
  const query = new URLSearchParams(location.search)
  const mode = query.get('uf')
  const story = query.get('id')
  const state = query.get('args')?.match(/^node:([a-z][a-z0-9-]*)$/)?.[1]
  if (
    (mode !== 'play' && mode !== 'replay') ||
    query.get('viewMode') !== 'story' ||
    !story ||
    !/^[\p{L}\p{N}_-]+--[\p{L}\p{N}_-]+$/u.test(story) ||
    !state ||
    state === 'overview'
  )
    return
  const style = document.createElement('style')
  const url = new URL('./ui-flow/' + story + '/' + state + '.png', location.href)
  const version = query.get('v')
  if (version && /^[a-f0-9]{64}$/.test(version)) url.searchParams.set('v', version)
  style.id = 'uf-launch'
  style.textContent = `
    body:not(.sb-show-errordisplay):not(.sb-show-nopreview)::before,
    body:not(.sb-show-errordisplay):not(.sb-show-nopreview)::after {
      position:fixed;inset:0;z-index:2147483647;pointer-events:auto;cursor:progress;
    }
    body::before {
      content:"";background:linear-gradient(#0002,#0002),url("${url.href}") center / contain no-repeat Canvas;
    }
    body::after {
      content:"正在開啟原型…";font:14px/1.5 system-ui,sans-serif;
      width:max-content;height:max-content;margin:auto auto 5vh;padding:8px 14px;
      border-radius:8px;color:CanvasText;background:Canvas;box-shadow:0 1px 8px #0003;
    }
  `
  document.head.append(style)
  // A stale link or a broken bundle must never obscure Storybook's own errors.
  const remove = () => style.remove()
  // Until the story's own loader takes over, nothing else can notice a chunk
  // that never arrives. Storybook would keep its spinner forever.
  const waiting = () => style.isConnected && !style.dataset.owned
  function failed() {
    if (!waiting()) return
    remove()
    const shown = document.body.classList
    if (shown.contains('sb-show-errordisplay') || shown.contains('sb-show-nopreview')) return
    const dialog = document.createElement('dialog')
    dialog.id = 'uf-stalled'
    dialog.setAttribute('aria-label', '無法開啟原型')
    dialog.style.cssText = 'padding:20px 24px;border:0;border-radius:8px;font:14px/1.5 system-ui,sans-serif'
    dialog.textContent = '無法開啟原型，可能是網路中斷或網站剛更新。'
    const link = document.createElement('a')
    link.textContent = '重新開啟'
    link.href = location.href
    dialog.append(link)
    // Storybook hides every other child of body until the story is ready.
    document.documentElement.append(dialog)
    dialog.showModal()
  }
  window.addEventListener(
    'error',
    (event) => {
      if (event.target instanceof HTMLScriptElement) failed()
      else if (event.target === window) remove()
    },
    true,
  )
  window.addEventListener('vite:preloadError', failed)
  window.setTimeout(() => {
    if (waiting()) style.append('body::after { content:"載入較久，仍在開啟原型…" !important; }')
  }, 6000)
  window.setTimeout(failed, 20000)
}

// Storybook accepts a previewHead preset in both dev and static builds.
export const previewHead = (head = '') => head + '<script>(' + showCapture.toString() + ')()</script>'
