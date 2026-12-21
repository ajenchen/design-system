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
  window.addEventListener('error', remove, { once: true })
  window.setTimeout(remove, 15000)
}

// Storybook accepts a previewHead preset in both dev and static builds.
export const previewHead = (head = '') => head + '<script>(' + showCapture.toString() + ')()</script>'
