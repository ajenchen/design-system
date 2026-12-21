/**
 * Canvas-side entry. Runs inside the Storybook iframe.
 * Listens for mode changes, binds DOM listeners, emits inspect payload,
 * renders redline overlay.
 */
import { addons } from 'storybook/preview-api'
import { measureElement } from './utils/dom-geometry'
import { extractComputed } from './utils/computed-style'
import { readSources } from './utils/token-reverse-lookup'
import { drawOverlay, clearOverlay, toggleLabels, drawLayerPreview } from './utils/overlay'
import {
  EVENTS,
  type DevmodeMode,
  type ForceState,
  type InspectPayload,
  type LayerCommand,
  type PickMode,
} from './constants'
import { adjacent, elementPath, hasLayer, isLayer, layerContext, layerKey, pick } from './utils/layers'

let mode: DevmodeMode = 'off'
let pinnedEl: Element | null = null
let hoverEl: Element | null = null
/** pin 模式下的 sibling hover target(Figma-style distance measurement) */
let siblingHoverEl: Element | null = null

// 保留原有選擇器、層及條件，僅用屬性模擬偽類。這不會觸發瀏覽器事件，
// 也不嘗試推測 :has、:is 或 :not 等複合狀態。
let forceState: ForceState = 'none'
const PSEUDO_STATE_STYLESHEET_ID = '__ds_devmode_pseudo_stylesheet__'
const PSEUDO_STATE_ATTR = 'data-ds-devmode-force'

// CSSOM 可能傳回逗號分隔的 selector list。未改寫的分支不得跟著複製到
// 文件末端，否則即使關閉模擬也會改變其他元素的 cascade。
function forcedSelector(selector: string, state: ForceState) {
  const branches: string[] = []
  let depth = 0
  let from = 0
  let quote = ''
  for (let i = 0; i <= selector.length; i++) {
    const ch = selector[i]
    if (ch === '\\') {
      i++
      continue
    }
    if (quote) {
      if (ch === quote) quote = ''
      continue
    }
    if (ch === '"' || ch === "'") quote = ch
    else if (ch === '(' || ch === '[') depth++
    else if (ch === ')' || ch === ']') depth--
    else if ((ch === ',' || ch === undefined) && depth === 0) {
      const branch = selector.slice(from, i).trim()
      from = i + 1
      if (/:(?:has|is|not|where)\([^)]*:(hover|focus|active)/.test(branch)) continue
      const rewritten = branch.replace(
        /\\.|\[(?:\\.|[^\]\\])*\]|:(hover|focus|active)(?![-_a-zA-Z0-9\u0080-\uFFFF])/g,
        (token, pseudo) => (pseudo === state ? `[${PSEUDO_STATE_ATTR}~="${state}"]` : token),
      )
      if (rewritten !== branch) branches.push(rewritten)
    }
  }
  return branches.join(', ')
}

function forcedRules(rules: CSSRuleList, state: ForceState): string {
  const out: string[] = []
  for (const rule of Array.from(rules)) {
    if (rule instanceof CSSStyleRule) {
      const selector = forcedSelector(rule.selectorText, state)
      if (selector) {
        const body = rule.cssText.slice(rule.selectorText.length)
        out.push(selector + body)
      } else if (rule.cssRules?.length) {
        const nested = forcedRules(rule.cssRules, state)
        if (nested) out.push(`${rule.selectorText} { ${nested} }`)
      }
    } else if (rule instanceof CSSGroupingRule && /^@(layer|supports|media|container)\b/.test(rule.cssText)) {
      const body = forcedRules(rule.cssRules, state)
      if (body) out.push(`${rule.cssText.split('{', 1)[0]}{ ${body} }`)
    }
  }
  return out.join('\n')
}

function applyForceState(state: ForceState) {
  pinnedEl?.removeAttribute(PSEUDO_STATE_ATTR)
  document.getElementById(PSEUDO_STATE_STYLESHEET_ID)?.remove()
  forceState = 'none'
  if (!pinnedEl || state === 'none') return
  const style = document.createElement('style')
  style.id = PSEUDO_STATE_STYLESHEET_ID
  for (const sheet of Array.from(document.styleSheets)) {
    if (sheet.disabled || (sheet.media.length && !matchMedia(sheet.media.mediaText).matches)) continue
    try {
      style.append(forcedRules(sheet.cssRules, state))
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'SecurityError')) throw error
    }
  }
  document.head.append(style)
  forceState = state
  pinnedEl.setAttribute(PSEUDO_STATE_ATTR, state)
}

/**
 * Touch device detection(2026-04-25 mobile 支援):
 * - 觸控裝置上 hover 不 fire,Live 模式無效;改 default tap-to-pin UX
 * - 從 hover events 第一次觸發起計次,搭配 navigator 偵測
 */
const isTouchDevice = (): boolean => {
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.matchMedia('(hover: none)').matches
}

const channel = addons.getChannel()

let pickMode: PickMode = 'component'
let page = 0
let previewLayer: Element | null = null
let entry: Element | null = null
const targets = new Map<number, Element>()

const build = (el: Element, sources: ReturnType<typeof readSources>): InspectPayload => {
  const geom = measureElement(el)
  const { decls: allAuthorDecls, vars: sourceVars } = sources
  const computed = extractComputed(el, allAuthorDecls)
  const merged: Record<string, string> = { ...computed.layout, ...computed.style }
  // 同值只能當成候選，不能作為元件真的有用到某個 token 的證據。
  const tokenUsage: InspectPayload['tokenUsage'] = []
  for (const property of Object.keys(merged)) {
    const key = computed.sourceKeys?.[property]
    const src = key === null ? undefined : sourceVars.get(key ?? property)
    if (!src) continue
    tokenUsage.push({
      property,
      raw: src.rawValue,
      tokens: src.tokens,
      resolved: merged[property],
      source: 'author',
      inheritedFrom: src.inheritedFrom,
    })
  }

  const rawDeclarations = new Map(
    Array.from(allAuthorDecls)
      .filter(([, decl]) => !decl.ambiguous && !decl.projectedFrom)
      .map(([key, decl]) => [key, decl.rawValue]),
  )
  const fullCs = getComputedStyle(el)
  const authorCss: InspectPayload['authorCss'] = []
  for (const [prop, decl] of allAuthorDecls) {
    if (decl.projectedFrom) continue
    authorCss.push({
      property: prop,
      rawValue: decl.rawValue,
      resolved: fullCs.getPropertyValue(prop).trim() || decl.rawValue,
      tokens: decl.tokens,
      fromSelector: decl.fromSelector,
    })
  }
  // Sort:含 token 的 author tokens 先,其餘 plain value 後;property name alphabetical 內排
  authorCss.sort((a, b) => {
    if (a.tokens.length && !b.tokens.length) return -1
    if (!a.tokens.length && b.tokens.length) return 1
    return a.property.localeCompare(b.property)
  })

  // Auto-layout context(2026-04-25):flex / grid container 才填
  const csForLayout = getComputedStyle(el)
  const display = csForLayout.display
  let autoLayout: InspectPayload['autoLayout'] = null
  if (display === 'flex' || display === 'inline-flex') {
    autoLayout = {
      display: 'flex',
      flexDirection: csForLayout.flexDirection,
      gap: csForLayout.gap,
      rowGap: csForLayout.rowGap,
      columnGap: csForLayout.columnGap,
      justifyContent: csForLayout.justifyContent,
      alignItems: csForLayout.alignItems,
      flexWrap: csForLayout.flexWrap,
    }
  } else if (display === 'grid' || display === 'inline-grid') {
    autoLayout = {
      display: 'grid',
      gap: csForLayout.gap,
      rowGap: csForLayout.rowGap,
      columnGap: csForLayout.columnGap,
      justifyContent: csForLayout.justifyContent,
      alignItems: csForLayout.alignItems,
      gridTemplateColumns: csForLayout.gridTemplateColumns,
      gridTemplateRows: csForLayout.gridTemplateRows,
    }
  }

  const path = elementPath(el)
  const layers = layerContext(el, page, path, targets)
  page = layers.page
  const breadcrumb = path.map(cur => ({
    tag: cur.tagName.toLowerCase(),
    id: cur.id,
    className: cur.getAttribute('class') ?? '',
  }))

  return {
    ...geom,
    forceState,
    drift: detectDrift(el, rawDeclarations),
    computed: merged,
    tokenUsage,
    breadcrumb,
    layers,
    autoLayout,
    authorCss,
    siblingDistance: null,
  }
}

/** Sibling distance helper(對齊 overlay.ts drawSiblingDistance 兩軸獨立邏輯) */
const computeSiblingDistance = (
  a: DOMRect,
  b: DOMRect,
): { horizontal: number | null; vertical: number | null } | null => {
  if (a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom) return null // overlap
  let h: number | null = null
  let v: number | null = null
  if (b.left >= a.right) h = b.left - a.right
  else if (b.right <= a.left) h = a.left - b.right
  if (b.top >= a.bottom) v = b.top - a.bottom
  else if (b.bottom <= a.top) v = a.top - b.bottom
  if (h === null && v === null) return null
  return { horizontal: h, vertical: v }
}

let hotmapMatches: Element[] = []
let pendingFrame = 0

let motionFrame = 0
const motionEvents = [
  'transitionrun',
  'transitionend',
  'transitioncancel',
  'animationstart',
  'animationend',
  'animationcancel',
]

function refresh(previous?: ReturnType<typeof readSources>) {
  cancelAnimationFrame(motionFrame)
  motionFrame = 0
  const el = mode === 'pin' ? pinnedEl : hoverEl
  if (!el) return
  if (!hasLayer(el)) {
    clearSelection()
    return
  }
  if (siblingHoverEl && (!siblingHoverEl.isConnected || !siblingHoverEl.getClientRects().length)) {
    siblingHoverEl = null
  }
  const sources = previous ?? readSources(el)
  const payload = build(el, sources)
  if (previewLayer && !targets.has(layerKey(previewLayer))) previewLayer = null
  const peer =
    previewLayer?.parentElement === el.parentElement && previewLayer?.getClientRects().length
      ? previewLayer
      : siblingHoverEl
  const box = payload.layers?.path.at(-1)?.box
  if (!box) {
    payload.contentRect = undefined
    payload.parentRect = payload.distancesToParent = null
  } else if (peer) {
    payload.siblingDistance = computeSiblingDistance(el.getBoundingClientRect(), peer.getBoundingClientRect())
  }
  channel.emit(EVENTS.INSPECT, payload)
  if (!box) clearOverlay()
  else paint(el, peer)
  drawHotmap()
  drawLayerPreview(previewLayer)

  // Transforms don't notify ResizeObserver. Follow motion on the selected
  // layer or an ancestor without pausing or changing the story. Limit traffic
  // to the manager and reuse the matched rules until a normal invalidation.
  const moving = elementPath(el)
    .flatMap(node => node.getAnimations())
    .filter(
      a =>
        a.playState === 'running' &&
        (!(a instanceof CSSTransition) ||
          /^(transform|translate|rotate|scale|offset-)/.test(a.transitionProperty)),
    )
  if (!moving.length) return
  const start = performance.now()
  const tick = (now: number) => {
    motionFrame = 0
    if (pendingFrame || (pinnedEl ?? hoverEl) !== el) return
    if (!el.isConnected || !moving.some(a => a.playState === 'running')) return refresh()
    if (now - start >= 100) return refresh(sources)
    if (box) paint(el, peer)
    motionFrame = requestAnimationFrame(tick)
  }
  motionFrame = requestAnimationFrame(tick)
}

function paint(el: Element, peer: Element | null) {
  const r = el.getBoundingClientRect()
  drawOverlay({
    element: el,
    mode: mode === 'pin' ? 'pin' : 'live',
    label: el.id
      ? '#' + el.id
      : el.localName + '  ' + Number(r.width.toFixed(2)) + ' × ' + Number(r.height.toFixed(2)),
    sibling: peer,
  })
}

// A transition can continue after a class or forced state changes.
function onMotion(event: Event) {
  if (
    event.type === 'transitionrun' &&
    !/^(transform|translate|rotate|scale|offset-)/.test((event as TransitionEvent).propertyName)
  )
    return
  const el = pinnedEl ?? hoverEl
  if (el && event.target instanceof Element && event.target.contains(el)) requestRefresh()
}

function requestRefresh() {
  if (pendingFrame || mode === 'off') return
  pendingFrame = requestAnimationFrame(() => {
    pendingFrame = 0
    refresh()
  })
}

// 釘選後換頁、卸載、切換主題或調整內容不一定會觸發 window resize。
const resize = new ResizeObserver(requestRefresh)
const mutations = new MutationObserver(records => {
  const el = pinnedEl ?? hoverEl
  if (!el) return
  if (!el.isConnected || (siblingHoverEl && !siblingHoverEl.isConnected)) {
    clearDetached()
    return
  }
  if (
    records.some(record => {
      // Keep the inspector's own overlay mutations out of the refresh loop.
      if (
        record.target === document.body &&
        record.type === 'childList' &&
        [...Array.from(record.addedNodes), ...Array.from(record.removedNodes)].every(
          node => node instanceof Element && node.id === '__ds_devmode_overlay__',
        )
      )
        return false
      return (
        record.target.contains(el) ||
        el.contains(record.target) ||
        (siblingHoverEl && record.target.contains(siblingHoverEl))
      )
    })
  ) {
    requestRefresh()
  }
})

function clearDetached() {
  const el = pinnedEl ?? hoverEl
  if (el && !el.isConnected) clearSelection()
  else if (siblingHoverEl && !siblingHoverEl.isConnected) {
    siblingHoverEl = null
    requestRefresh()
  }
}

function observe(el: Element) {
  resize.disconnect()
  resize.observe(el)
  if (el.parentElement) resize.observe(el.parentElement)
  if (siblingHoverEl) resize.observe(siblingHoverEl)
}

function resetSelection() {
  resize.disconnect()
  cancelAnimationFrame(motionFrame)
  motionFrame = 0
  cancelAnimationFrame(pendingFrame)
  pendingFrame = 0
  if (forceState !== 'none') applyForceState('none')
  pinnedEl = hoverEl = siblingHoverEl = null
  hotmapMatches = []
  page = 0
  targets.clear()
  previewLayer = entry = null
  clearOverlay()
}

function clearSelection() {
  resetSelection()
  channel.emit(EVENTS.CLEAR)
}

function pin(el: Element, root = entry) {
  if (!hasLayer(el)) return
  if (el !== pinnedEl) page = 0
  previewLayer = null
  entry = root?.contains(el) ? root : el
  if (pinnedEl !== el && forceState !== 'none') applyForceState('none')
  pinnedEl = el
  siblingHoverEl = hoverEl = null
  if (mode !== 'pin') {
    mode = 'pin'
    channel.emit(EVENTS.TOGGLE, mode)
  }
  observe(el)
  refresh()
}

function onMouseOver(e: MouseEvent) {
  let target = isLayer(e.target) ? pick(e.target, pickMode, e) : null
  // Within the same control measure the label against its icon, not against the control.
  if (pinnedEl && target?.contains(pinnedEl) && target !== pinnedEl && isLayer(e.target)) {
    target = e.target.closest('svg') ?? e.target
  }
  if (mode === 'live') {
    if (!target || hoverEl === target) return
    page = 0
    previewLayer = null
    hoverEl = target
    observe(target)
    refresh()
  } else if (pinnedEl) {
    const sibling = target && !pinnedEl.contains(target) && !target.contains(pinnedEl) ? target : null
    if (siblingHoverEl === sibling && target !== pinnedEl) return
    siblingHoverEl = sibling
    observe(pinnedEl)
    refresh()
  }
}

function onMouseOut(e: MouseEvent) {
  if (pinnedEl && !e.relatedTarget) {
    siblingHoverEl = null
    requestRefresh()
  }
}

// Capture before Radix or the story can switch a tab, focus a field or open a menu.
// Disabled controls receive pointer events even when the browser suppresses click.
const guardEvents = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'dblclick', 'auxclick']
let pressed: Element | null = null
function guard(e: Event) {
  if (mode === 'off') return
  e.stopPropagation()
  if (e.cancelable) e.preventDefault()
  if (!(e instanceof PointerEvent) || !e.isPrimary) return
  if (e.type === 'pointerdown') pressed = e.button === 0 && isLayer(e.target) ? e.target : null
  if (e.type === 'pointerup') {
    if (pressed && pressed === e.target && pressed.closest(':disabled')) selectAt(pressed, e)
    pressed = null
  }
}

function selectAt(el: Element, e: MouseEvent) {
  // Cancelling pointerdown also cancels the iframe's normal keyboard focus.
  if (e.isTrusted && !document.hasFocus()) window.focus()
  channel.emit(EVENTS.REVEAL)
  const selected = pick(el, pickMode, e)
  const host = pick(el, 'component')
  pin(selected, host)
}

function onClick(e: MouseEvent) {
  if (mode === 'off') return
  e.preventDefault()
  e.stopPropagation()
  if (isLayer(e.target)) selectAt(e.target, e)
}

function back() {
  if (pinnedEl && entry && pinnedEl !== entry && entry.contains(pinnedEl) && pinnedEl.parentElement) {
    pin(pinnedEl.parentElement)
  } else {
    setMode(isTouchDevice() ? 'off' : 'live')
  }
}

const isTypingTarget = (target: EventTarget | null): boolean => {
  if (!target) return false
  const el = target as HTMLElement
  if (!el.tagName) return false
  const tag = el.tagName.toLowerCase()
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return true
  if (el.isContentEditable) return true
  return false
}

const onKey = (e: KeyboardEvent) => {
  if (e.defaultPrevented || isTypingTarget(e.target)) return
  // Alt+I toggles inspect
  if (e.altKey && !e.repeat && (e.code === 'KeyI' || e.key.toLowerCase() === 'i')) {
    e.preventDefault()
    const next: DevmodeMode = mode === 'off' ? (isTouchDevice() ? 'pin' : 'live') : 'off'
    setMode(next)
  }
  // Return one level within the inspected control before unpinning.
  if (e.key === 'Escape' && mode === 'pin') {
    e.preventDefault()
    e.stopPropagation()
    back()
    return
  }
  // `H` toggles redline labels(對齊 Chrome `Ctrl+hold` idiom — 暫清 label 看視覺對齊)。
  // 只在 inspect mode active 且 user 不在 input field 才響應(避免打字撞鍵)。
  if ((e.key === 'h' || e.key === 'H') && mode !== 'off' && !e.altKey && !e.metaKey && !e.ctrlKey && !e.repeat) {
    e.preventDefault()
    toggleLabels()
  }
  // Arrow keys walk DOM tree(when pinned;Chrome DevTools idiom)
  if (mode === 'pin' && pinnedEl && /^Arrow(Up|Down|Left|Right)$/.test(e.key)) {
    e.preventDefault()
    e.stopPropagation()
    const next = adjacent(pinnedEl, e.key)
    if (next) pin(next)
  }
}

// Alt+I 在 Off 也要能啟用。其他監聽器只在檢查期間綁定。
document.addEventListener('keydown', onKey, true)
function setMode(next: DevmodeMode) {
  if (next === mode) return
  const lastHovered = hoverEl
  const lastPinned = pinnedEl
  mode = next
  channel.emit(EVENTS.TOGGLE, next)
  if (next === 'off') {
    mutations.disconnect()
    pressed = null
    pickMode = 'component'
    for (const name of guardEvents) document.removeEventListener(name, guard, true)
    for (const name of motionEvents) document.removeEventListener(name, onMotion, true)
    document.removeEventListener('mouseover', onMouseOver, true)
    document.removeEventListener('mouseout', onMouseOut, true)
    document.removeEventListener('click', onClick, true)
    window.removeEventListener('scroll', requestRefresh, true)
    window.removeEventListener('resize', requestRefresh)
    clearSelection()
    return
  }
  for (const name of guardEvents) document.addEventListener(name, guard, true)
  document.addEventListener('mouseover', onMouseOver, true)
  document.addEventListener('mouseout', onMouseOut, true)
  document.addEventListener('click', onClick, true)
  window.addEventListener('scroll', requestRefresh, true)
  window.addEventListener('resize', requestRefresh)
  for (const name of motionEvents) document.addEventListener(name, onMotion, true)
  mutations.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    characterData: true,
  })
  if (next === 'pin' && lastHovered) pin(lastHovered)
  if (next === 'live' && lastPinned) {
    applyForceState('none')
    entry = previewLayer = null
    hoverEl = lastPinned
    pinnedEl = siblingHoverEl = null
    observe(hoverEl)
    refresh()
  }
}

channel.on(EVENTS.TOGGLE, setMode)
channel.on(EVENTS.CLEAR, resetSelection)
// A flow frame has its own document. Resolve a recorded position against
// that document without dispatching any pointer event into the prototype.
channel.on(EVENTS.PICK_POINT, ({ x, y, deep }: { x: number; y: number; deep: boolean }) => {
  if (mode === 'off' || !Number.isFinite(x) || !Number.isFinite(y)) return
  const hit = document.elementFromPoint(x * window.innerWidth, y * window.innerHeight)
  if (!isLayer(hit) || !hasLayer(hit)) return
  pin(deep ? hit : pick(hit, pickMode), pick(hit, 'component'))
})
channel.on(EVENTS.PICK_MODE, (next: PickMode) => {
  if (next === 'component' || next === 'dom') pickMode = next
})
channel.on(EVENTS.LAYER, (command: LayerCommand) => {
  const el = pinnedEl ?? hoverEl
  if (!el || layerKey(el) !== command.owner || !hasLayer(el)) return
  if (command.action === 'page') {
    if (!Number.isInteger(command.page) || command.page < 0 || Math.abs(command.page - page) !== 1) return
    previewLayer = null
    page = command.page
    refresh()
    return
  }
  if (command.action === 'back') {
    if (pinnedEl) back()
    return
  }
  const item = command.key === null ? null : targets.get(command.key)
  if (
    command.key !== null &&
    (!item ||
      !hasLayer(item) ||
      !(item.contains(el) || item.parentElement === el || item.parentElement === el.parentElement))
  )
    return
  if (command.action === 'preview') {
    if ((item ?? null) === previewLayer) return
    const wasPeer = previewLayer?.parentElement === el.parentElement
    previewLayer = item ?? null
    if (wasPeer || previewLayer?.parentElement === el.parentElement) requestRefresh()
    else drawLayerPreview(previewLayer)
  } else if (item && command.action === 'select') pin(item, entry ?? el)
})
channel.on(EVENTS.SELECT_ANCESTOR, (index: number) => {
  const el = pinnedEl ?? hoverEl
  if (!el || !Number.isInteger(index)) return
  const ancestor = elementPath(el)[index]
  if (ancestor) pin(ancestor)
})
channel.on(EVENTS.FORCE_STATE, (state: ForceState) => {
  if (!pinnedEl) return
  applyForceState(state)
  refresh()
})

const HOTMAP_OUTLINE_CLASS = '__ds_devmode_hotmap_outline'
function drawHotmap() {
  const root = document.getElementById('__ds_devmode_overlay__')
  if (!root) return
  root.querySelectorAll(`.${HOTMAP_OUTLINE_CLASS}`).forEach(el => el.remove())
  for (const el of hotmapMatches) {
    if (!el.isConnected || !el.getClientRects().length) continue
    const rect = el.getBoundingClientRect()
    const outline = document.createElement('div')
    outline.className = HOTMAP_OUTLINE_CLASS
    outline.style.cssText = `position:absolute;left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px;outline:2px solid #00A8B3;outline-offset:-1px;background:rgba(0,168,179,0.08);pointer-events:none;`
    root.appendChild(outline)
  }
}

channel.on(EVENTS.HOTMAP_HIGHLIGHT, (tokenName: string) => {
  if (mode === 'off') return
  hotmapMatches = window.__ds_devmode_hotmap?.(tokenName, pinnedEl ?? hoverEl) ?? []
  drawHotmap()
})
channel.on(EVENTS.HOTMAP_CLEAR, () => {
  hotmapMatches = []
  drawHotmap()
})

// Storybook addon Top 3 #1(2026-05-12 codex Q1 verdict):暴露 geometry diagnostic 全域
// 給 Playwright DPR matrix test 抓 — `window.__ds_devmode_diagnostic(selector?)`。
import { installGeometryDiagnosticGlobal } from './utils/geometry-diagnostic'
import { installDriftGlobal, detectDrift } from './utils/token-drift-detector'
installGeometryDiagnosticGlobal()
// R6 v3(2026-05-13):token drift detector + hot map global helpers,給 Panel UI + Playwright runtime test 抓。
installDriftGlobal()

// R6 v1 test helper(2026-05-13,per user (b) 拍板「繼續 debug 1-2 hr」):
// Expose internal `applyForceState` + `pinnedEl` setter for Playwright runtime verify
// (cross-frame addon channel + onClick capture-phase listener 在 headless / synthetic mouse 下
// 不穩定觸發,直接 setter 跳過 onClick + test mechanism core flow:stylesheet build + attr apply)。
declare global {
  interface Window {
    __ds_devmode_test_apply_force_state?: (
      selector: string,
      state: 'none' | 'hover' | 'focus' | 'active',
    ) => boolean
  }
}
// 2026-05-13 codex Q6 fix:gate test helper behind localStorage flag 避免 production preview unconditional expose
// Playwright test 跑前 set `localStorage.__ds_devmode_test_mode = 'on'`;production user 不 set → helper noop。
if (typeof window !== 'undefined') {
  window.__ds_devmode_test_apply_force_state = (selector: string, state) => {
    try {
      if (window.localStorage.getItem('__ds_devmode_test_mode') !== 'on') {
        console.warn('[ds-devmode] test helper requires localStorage.__ds_devmode_test_mode = "on"')
        return false
      }
    } catch {
      return false
    }
    const el = document.querySelector(selector)
    if (!(el instanceof HTMLElement)) return false
    if (pinnedEl !== el && forceState !== 'none') applyForceState('none')
    pinnedEl = el
    applyForceState(state)
    return true
  }
}
