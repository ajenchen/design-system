// Run on both the captured selection and its explicitly requested live counterpart.
// No timing gates: browser refresh rates and CI scheduling vary.
export async function testInspectorMotion(img, point) {
  const result = await img.evaluate(async (image, point) => {
    const require = (ok, message) => {
      if (!ok) throw Error('檢閱畫布 ' + message)
    }
    const pane = image.closest('.uf-scroll')
    const extent = pane.querySelector('.uf-extent')
    const stage = pane.closest('.uf-app').querySelector('.uf-stage[data-expanded=false]')
    const slot = stage?.querySelector('.uf-slot')
    const host = slot?.querySelector('iframe[data-uf-viewport]')
    const frame = host?.contentDocument?.querySelector('iframe[data-uf-node]')
    const doc = frame?.contentDocument
    const pick = () => window.inspectEvents.at(-1)
    const spec = pick()
    const key = spec?.layers?.path?.at(-1)?.key
    const captured = !!point.recorded
    require((captured ? !frame : !!doc) &&
      extent &&
      image.closest('[data-step]').dataset.step === host.dataset.ufViewport, '未就緒')
    require(key && !!spec.recorded === captured && Array.isArray(spec.guides), '缺少選取或間距資料')
    // Zero gaps and large distances are panel-only. Labels may legitimately
    // change or disappear when they would collide; the lines may not.
    const lines = spec.guides.filter((g) => g.kind === 'compare' || (g.to > g.from && g.to - g.from <= 200))
    const rect = (el) => el.getBoundingClientRect()
    const visible = (el) => el?.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
    const next = () => new Promise(requestAnimationFrame)
    await next()
    const start = rect(image)
    const manager = window.frameElement
    const sx = manager.offsetWidth / rect(manager).width
    const sy = manager.offsetHeight / rect(manager).height
    const clientX = Math.round(start.x + point.x * start.width)
    const clientY = Math.round(start.y + point.y * start.height)
    const fx = (clientX - start.x) / start.width,
      fy = (clientY - start.y) / start.height
    let peak = 0,
      pan = 0,
      zoomed = false,
      rangeWrites = 0,
      layoutWrites = 0
    const nonTransform = (css) => (css ?? '').replace(/(?:^|;)\s*transform:[^;]*/g, '').trim()
    const count = (records, ending = false) => {
      for (const { target, oldValue } of records) {
        if (target === extent) {
          if (!ending) rangeWrites++
        } else if (nonTransform(oldValue) !== nonTransform(target.getAttribute('style'))) layoutWrites++
      }
    }
    const observer = new MutationObserver((records) => count(records))
    // If the browser stalls long enough to end a gesture, leave the single
    // settled native rebase out of the count for that gesture.
    const moved = () => count(observer.takeRecords())
    const settled = () => count(observer.takeRecords(), true)
    const gaps = []
    const check = (panning = false) => {
      const r = rect(image)
      const b = rect(host)
      const outline = doc?.querySelector('[data-ds-selection]')
      if (!captured) require(visible(outline), '即時選取框消失')
      const box = captured ? spec.rect : rect(outline)
      require(!!pick()?.recorded === captured &&
        pick()?.layers?.path.at(-1)?.key === key &&
        window.__STORYBOOK_ADDONS_CHANNEL__.last('ds-devmode/toggle')?.[0] === 'pin', '遺失選取')
      require(!pane.closest('.uf-app').querySelector('.uf-progress'), '檢閱時出現錯誤提示')
      if (captured) {
        require(visible(image) &&
          host.isConnected &&
          !host.contentDocument.querySelector('iframe[data-uf-node]'), '未要求檢查原型卻啟動重播')
      } else {
        require(visible(host) &&
          visible(frame) &&
          frame.contentDocument === doc &&
          host.contentDocument === frame.ownerDocument &&
          host.isConnected &&
          frame.isConnected &&
          stage.dataset.ready === 'true', '原型消失或被替換')
        for (const prop of ['x', 'y', 'width', 'height'])
          require(Math.abs(box[prop] - spec.rect[prop]) < 1, '選框偏移 ' + prop)
      }
      const edge = image.closest('.uf-frame').querySelector('.uf-edge')
      require(visible(edge), '缺少畫面外框')
      const css = getComputedStyle(edge)
      // The mark belongs to the element that was picked. The screen around it stays plain.
      require(css.outlineStyle === 'solid' &&
        css.outlineWidth === '1px' &&
        css.pointerEvents === 'none', '檢閱元素時，畫面外框不是 1 px 灰線，或攔截操作')
      const border = rect(edge)
      for (const prop of ['x', 'y', 'width', 'height'])
        require(Math.abs(r[prop] - border[prop]) < 1, '畫面外框偏移 ' + prop)
      // On the move the line may lag a tenth behind the zoom. It never swells with it.
      const line = border.width / edge.offsetWidth
      require(Math.abs(line - 1) < 0.125, '畫面外框在螢幕上是 ' + line + ' px')
      for (const prop of ['x', 'y', 'width', 'height'])
        require(Math.abs(r[prop] - b[prop]) < 1, '原型未對準縮圖 ' + prop)
      const scale = r.width / host.offsetWidth
      const pin = stage.querySelector('[data-uf-measures] [data-mark=selection]')
      require(visible(pin) && getComputedStyle(pin).outlineStyle === 'solid', '選取框未畫出')
      const projected = rect(pin)
      require(Math.abs(projected.x - r.x - box.x * scale) < 1 &&
        Math.abs(projected.y - r.y - box.y * scale) < 1 &&
        Math.abs(projected.width - box.width * scale) < 1 &&
        Math.abs(projected.height - box.height * scale) < 1, '縮放期間選取偏移')
      for (const g of lines) {
        const mark = stage.querySelector('[data-uf-measures] [data-ds-guide="' + g.side + '"]')
        require(visible(mark), '缺少距離線 ' + g.side)
        const line = rect(mark)
        const h = ['left', 'right', 'horizontal'].includes(g.side)
        const a = h ? line.left - r.left : line.top - r.top
        const at = h ? line.top + line.height / 2 - r.top : line.left + line.width / 2 - r.left
        const length = h ? line.width : line.height
        require(Math.abs(a - g.from * scale) < 1 &&
          Math.abs(at - g.at * scale) < 1 &&
          Math.abs(length - ((g.to - g.from) * scale || 1)) < 1, '距離線偏移 ' + g.side)
      }
      const drift = Math.hypot(
        r.x + r.width * fx - clientX + 2 * pan * sx,
        r.y + r.height * fy - clientY + pan * sy,
      )
      // A pan evens out samples that arrive unevenly. It may trail the fingers
      // by the latest sample, no more. A zoom is exact in every paint.
      require(drift < 1 + (panning ? Math.hypot(2 * sx, sy) : 0), (panning ? '平移落後 ' : '游標錨點偏移 ') + drift + '，最近幾格 ' + gaps.slice(-4).map(Math.round))
      peak = Math.max(peak, drift)
      if (r.width > start.width * 1.05) zoomed = true
    }
    check()
    for (const el of [extent, slot, host, frame].filter(Boolean))
      observer.observe(el, { attributes: true, attributeOldValue: true, attributeFilter: ['style'] })
    pane.addEventListener('uf-viewchange', moved)
    pane.addEventListener('uf-viewend', settled)
    try {
      let last = await next()
      for (let i = 0; i < 60; i++) {
        const ctrlKey = i < 15 || i >= 45
        const sign = i < 30 ? 1 : -1
        if (!ctrlKey) pan += sign
        const wheel = new WheelEvent('wheel', {
          clientX,
          clientY,
          ctrlKey,
          deltaX: ctrlKey ? 0 : 2 * sign,
          deltaY: ctrlKey ? -6 * sign : sign,
          bubbles: true,
          cancelable: true,
        })
        pane.dispatchEvent(wheel)
        require(wheel.defaultPrevented, '未攔截滾輪')
        const t = await next()
        gaps.push(t - last)
        last = t
        check(!ctrlKey)
      }
    } finally {
      observer.disconnect()
      pane.removeEventListener('uf-viewchange', moved)
      pane.removeEventListener('uf-viewend', settled)
    }
    // The canvas moves with every paint, not with the clock. Right after the last
    // sample a busy machine can go 160 ms without a single one. Wait until the canvas
    // itself says it rests, aligned all the way. The slowest stop measured is 22 paints.
    let rest = 0
    for (; pane.dataset.animating; rest++) {
      require(rest < 60, '停手後畫了 60 格還沒停下')
      await next()
      check()
    }
    await next()
    check()
    const off = rect(image).width - start.width
    require(zoomed && Math.abs(off) < 1, zoomed ?
      '停下後沒有回到原本大小，寬度差 ' + off.toFixed(2) + ' px，停手後 ' + rest + ' 格，最近幾格 ' + gaps.slice(-4).map(Math.round) :
      '沒有放大')
    if (doc) require(getComputedStyle(slot).willChange === 'auto', '停下後原型仍沿用縮放前的貼圖，放大會模糊')
    gaps.sort((a, b) => a - b)
    return {
      recorded: captured,
      frames: gaps.length,
      median: (gaps[29] + gaps[30]) / 2,
      p95: gaps[56],
      max: gaps[59],
      missed60Hz: gaps.reduce((sum, d) => sum + Math.max(0, Math.round(d * 0.06) - 1), 0),
      peak,
      rest,
      guides: lines.length,
      rangeWrites,
      layoutWrites,
    }
  }, point)
  console.log('Inspector motion', JSON.stringify(result))
  if (result.rangeWrites || result.layoutWrites) throw Error('手勢中改寫捲動範圍或原型版面')
  return result
}
