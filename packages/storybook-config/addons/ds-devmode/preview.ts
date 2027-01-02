/**
 * Canvas-side entry. Runs inside the Storybook iframe.
 * Listens for mode changes, binds DOM listeners, emits inspect payload,
 * renders redline overlay.
 */
import { addons } from 'storybook/preview-api'
import {
  CONFIG_ERROR,
  DOCS_RENDERED,
  STORY_MISSING,
  STORY_RENDER_PHASE_CHANGED,
  STORY_UNCHANGED,
} from 'storybook/internal/core-events'
import { followLoading } from './loading'
import { componentOf, componentsFailed, componentsReady, loadComponents } from './utils/component'
import { sameBox } from './utils/dom-geometry'
import { measureSpec } from './utils/spec'
import { readSources } from './utils/token-reverse-lookup'
import { measureSpacing, neighbors } from './utils/spacing'
import { drawOverlay, clearOverlay, toggleLabels, getLabelsHidden, drawLayerPreview } from './utils/overlay'
import {
  ADDON_ID,
  EVENTS,
  type DevmodeMode,
  type ForceState,
  type InspectPayload,
  type LayerCommand,
  type PickMode,
} from './constants'
import {
  adjacent,
  elementPath,
  hasLayer,
  isLayer,
  isStretched,
  label,
  layerAt,
  layerContext,
  layerFromPoint,
  layerKey,
  pick,
} from './utils/layers'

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
function forcedSelector(selector: string, state: ForceState, attr: string) {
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
        (token, pseudo) => (pseudo === state ? `[${attr}~="${state}"]` : token),
      )
      if (rewritten !== branch) branches.push(rewritten)
    }
  }
  return branches.join(', ')
}

function forcedRules(rules: CSSRuleList, state: ForceState, attr: string): string {
  const out: string[] = []
  for (const rule of Array.from(rules)) {
    if (rule instanceof CSSStyleRule) {
      const selector = forcedSelector(rule.selectorText, state, attr)
      if (selector) {
        const body = rule.cssText.slice(rule.selectorText.length)
        out.push(selector + body)
      } else if (rule.cssRules?.length) {
        const nested = forcedRules(rule.cssRules, state, attr)
        if (nested) out.push(`${rule.selectorText} { ${nested} }`)
      }
    } else if (rule instanceof CSSGroupingRule && /^@(layer|supports|media|container)\b/.test(rule.cssText)) {
      const body = forcedRules(rule.cssRules, state, attr)
      if (body) out.push(`${rule.cssText.split('{', 1)[0]}{ ${body} }`)
    }
  }
  return out.join('\n')
}

// Restore an explicitly declared hover from the flow capture, without firing
// pointer events or moving keyboard focus. A real pointer cannot hover a
// pointer-transparent iframe. Clear the simulation before returning control.
const captureAttr = 'data-uf-hover'
let clearHover: (() => void) | undefined
function hoverSource({ text, x, y }: { text: string; x: number; y: number }) {
  if (!window.frameElement?.hasAttribute('data-uf-node') || !text) return
  clearHover?.()
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  let nearest = Infinity
  let target: Element | null = null
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement
    if (!el || node.nodeValue?.trim().replace(/\s+/g, ' ') !== text) continue
    const r = el.getBoundingClientRect()
    if (!r.width || !r.height || getComputedStyle(el).visibility !== 'visible') continue
    const d = Math.hypot(Math.max(0, r.left - x, x - r.right), Math.max(0, r.top - y, y - r.bottom))
    if (d === nearest) target = null
    if (d >= nearest) continue
    nearest = d
    target = el
  }
  if (!target) return
  const path = elementPath(target)
  const style = stateStyle('hover', captureAttr)
  path.forEach((el) => el.setAttribute(captureAttr, 'hover'))
  clearHover = () => {
    style.remove()
    path.forEach((el) => el.removeAttribute(captureAttr))
    clearHover = undefined
  }
}

function applyForceState(state: ForceState) {
  pinnedEl?.removeAttribute(PSEUDO_STATE_ATTR)
  document.getElementById(PSEUDO_STATE_STYLESHEET_ID)?.remove()
  forceState = 'none'
  if (!pinnedEl || state === 'none') return
  stateStyle(state, PSEUDO_STATE_ATTR).id = PSEUDO_STATE_STYLESHEET_ID
  forceState = state
  pinnedEl.setAttribute(PSEUDO_STATE_ATTR, state)
}

function stateStyle(state: ForceState, attr: string) {
  const style = document.createElement('style')
  for (const sheet of Array.from(document.styleSheets)) {
    if (sheet.disabled || (sheet.media.length && !matchMedia(sheet.media.mediaText).matches)) continue
    try {
      style.append(forcedRules(sheet.cssRules, state, attr))
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'SecurityError')) throw error
    }
  }
  document.head.append(style)
  return style
}

/**
 * Touch device detection(2026-04-25 mobile 支援):
 * - 觸控裝置上 hover 不 fire,Live 模式無效;改 default tap-to-pin UX
 * - 從 hover events 第一次觸發起計次,搭配 navigator 偵測
 */
const isTouchDevice = (): boolean => {
  return (
    'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.matchMedia('(hover: none)').matches
  )
}

const channel = addons.getChannel()
channel.on(STORY_RENDER_PHASE_CHANGED, followLoading)
for (const name of [DOCS_RENDERED, STORY_MISSING, STORY_UNCHANGED, CONFIG_ERROR]) channel.on(name, () => followLoading())

let pickMode: PickMode = 'component'
let page = 0
let previewLayer: Element | null = null
let entry: Element | null = null
const targets = new Map<number, Element>()

const build = (el: Element, sources: ReturnType<typeof readSources>): InspectPayload => {
  const { decls: allAuthorDecls } = sources
  const spec = measureSpec(el, sources)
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

  const path = elementPath(el)
  const layers = layerContext(el, page, path, targets)
  page = layers.page
  const breadcrumb = path.map((cur) => ({
    tag: cur.tagName.toLowerCase(),
    id: cur.id,
    className: cur.getAttribute('class') ?? '',
  }))

  return {
    ...spec,
    forceState,
    drift: detectDrift(el, rawDeclarations),
    breadcrumb,
    layers,
    authorCss,
    siblingDistance: null,
  }
}

let hotmapMatches: Element[] = []
let pendingFrame = 0

let motionFrame = 0
let adjacentLayers = new Set<Element>()
const motionEvents = [
  'transitionrun',
  'transitionend',
  'transitioncancel',
  'animationstart',
  'animationend',
  'animationcancel',
]

// The export map pulls in the whole design system. Answer the reader first and
// load it once the browser is idle: right after a pick, or when hovering pauses.
let namesAsked = false
let namesTimer = 0
function askNames() {
  if (namesAsked || componentsReady()) return
  clearTimeout(namesTimer)
  namesTimer = window.setTimeout(() => {
    if (mode === 'off' || namesAsked) return
    namesAsked = true
    whenIdle(() => void loadComponents().then(requestRefresh))
  }, mode === 'pin' ? 0 : 300)
}
// Safari has no idle callback.
const whenIdle = (run: () => void) =>
  'requestIdleCallback' in window ? requestIdleCallback(run, { timeout: 1000 }) : setTimeout(run, 50)

const comparedWith = (el: Element) =>
  previewLayer?.parentElement === el.parentElement && previewLayer?.getClientRects().length ? previewLayer : siblingHoverEl

let lastRead: { el: Element; sources: ReturnType<typeof readSources> } | undefined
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
  lastRead = { el, sources }
  const payload = build(el, sources)
  if (payload.layers && !componentsReady()) payload.layers.names = componentsFailed() ? 'failed' : 'loading'
  if (previewLayer && !targets.has(layerKey(previewLayer))) previewLayer = null
  const peer = comparedWith(el)
  const box = payload.layers?.path.at(-1)?.box
  if (!box) {
    payload.contentRect = undefined
    payload.parentRect = payload.distancesToParent = null
  }
  const measures = box ? measureSpacing(el, peer) : null
  if (measures) {
    payload.guides = measures.guides
    payload.labelsHidden = getLabelsHidden()
    payload.siblingDistance = measures.siblingDistance
    if (measures.other) {
      const { x, y, width, height } = measures.other
      payload.compareRect = { x, y, width, height }
    }
  }
  channel.emit(EVENTS.INSPECT, payload)
  askNames()
  if (!measures) clearOverlay()
  else paint(el, peer, measures)
  drawHotmap()
  // The comparison already draws its own outline. A blue layer preview
  // on top of it would obscure the measured edge.
  drawLayerPreview(measures?.other && previewLayer === peer ? null : previewLayer)

  // Transforms don't notify ResizeObserver. Follow motion on the selected
  // layer or an ancestor without pausing or changing the story. Limit traffic
  // to the manager and reuse the matched rules until a normal invalidation.
  const moving = elementPath(el)
    .flatMap((node) => node.getAnimations())
    .filter(
      (a) =>
        a.playState === 'running' &&
        (!(a instanceof CSSTransition) ||
          /^(transform|translate|rotate|scale|offset-)/.test(a.transitionProperty)),
    )
  if (!moving.length) return
  const start = performance.now()
  const tick = (now: number) => {
    motionFrame = 0
    if (pendingFrame || (pinnedEl ?? hoverEl) !== el) return
    if (!el.isConnected || !moving.some((a) => a.playState === 'running')) return refresh()
    if (now - start >= 100) return refresh(sources)
    if (box) paint(el, peer)
    motionFrame = requestAnimationFrame(tick)
  }
  motionFrame = requestAnimationFrame(tick)
}

// The same words as in the panel: the component, or the one it sits inside.
function nameOnCanvas(el: Element) {
  const { component, within } = componentOf(el, pick(el, 'component'))
  return component ?? (within ? within + ' 內' : el.localName)
}

function paint(el: Element, peer: Element | null, measures = measureSpacing(el, peer)) {
  const r = el.getBoundingClientRect()
  drawOverlay({
    element: el,
    mode: mode === 'pin' ? 'pin' : 'live',
    label: el.id
      ? '#' + el.id
      : nameOnCanvas(el) + '  ' + Number(r.width.toFixed(2)) + ' × ' + Number(r.height.toFixed(2)),
    measures,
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

// Scrolling moves layers but changes no style. Follow with the outline only and
// update the panel once it settles, instead of matching every rule each frame.
let scrollFrame = 0
let settled = 0
function settle() {
  clearTimeout(settled)
  settled = window.setTimeout(requestRefresh, 120)
}
function onScroll() {
  if (!(pinnedEl ?? hoverEl)) return
  settle()
  scrollFrame ||= requestAnimationFrame(() => {
    scrollFrame = 0
    const target = pinnedEl ?? hoverEl
    if (mode === 'off' || pendingFrame || !target) return
    if (!hasLayer(target)) return refresh()
    if (!target.getClientRects().length) return
    const peer = comparedWith(target)
    const measures = measureSpacing(target, peer)
    paint(target, peer, measures)
    drawHotmap()
    drawLayerPreview(measures.other && previewLayer === peer ? null : previewLayer)
  })
}

// 釘選後換頁、卸載、切換主題或調整內容不一定會觸發 window resize。
// Observing reports the current size once. That is not a change.
let sizes = new WeakMap<Element, string>()
const resize = new ResizeObserver((entries) => {
  let changed = false
  for (const { target, contentRect } of entries) {
    const size = contentRect.width + 'x' + contentRect.height
    if (sizes.has(target) && sizes.get(target) !== size) changed = true
    sizes.set(target, size)
  }
  if (changed) requestRefresh()
})
const mutations = new MutationObserver((records) => {
  const el = pinnedEl ?? hoverEl
  if (!el) return
  if (!el.isConnected || (siblingHoverEl && !siblingHoverEl.isConnected)) {
    clearDetached()
    return
  }
  if (
    records.some((record) => {
      if (record.target instanceof Element && record.target.closest('#__ds_devmode_overlay__')) return false
      // Keep the inspector's own overlay mutations out of the refresh loop.
      if (
        (record.target === document.documentElement || record.target === document.body) &&
        record.type === 'childList' &&
        [...Array.from(record.addedNodes), ...Array.from(record.removedNodes)].every(
          (node) => node instanceof Element && node.id === '__ds_devmode_overlay__',
        )
      )
        return false
      return (
        record.target.contains(el) ||
        el.contains(record.target) ||
        (record.target instanceof Element && adjacentLayers.has(record.target)) ||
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
  sizes = new WeakMap()
  resize.observe(el)
  if (el.parentElement) resize.observe(el.parentElement)
  adjacentLayers.clear()
  if (pinnedEl) {
    const { peers, parent } = neighbors(el)
    adjacentLayers = new Set(peers)
    if (parent) resize.observe(parent)
    for (const peer of peers) resize.observe(peer)
  }
  if (siblingHoverEl) resize.observe(siblingHoverEl)
}

function resetSelection() {
  adjacentLayers.clear()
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

// Moving inside a stretched control crosses other layers without a new mouseover.
let stretched: EventTarget | null = null
let lastMove: MouseEvent | null = null
function onMouseOver(e: MouseEvent) {
  stretched = isLayer(e.target) && isStretched(e.target) ? e.target : null
  hoverAt(e)
}

function onMouseMove(e: MouseEvent) {
  if (!stretched || e.target !== stretched) return
  if (!lastMove) {
    requestAnimationFrame(() => {
      const move = lastMove
      lastMove = null
      if (move && move.target === stretched && mode !== 'off') hoverAt(move)
    })
  }
  lastMove = e
}

function hoverAt(e: MouseEvent) {
  const hit = isLayer(e.target) ? layerAt(e.target, e.clientX, e.clientY) : null
  let target = hit && pick(hit, pickMode, e)
  // Within the same control measure the label against its icon, not against the control.
  if (pinnedEl && target?.contains(pinnedEl) && target !== pinnedEl && hit) {
    target = hit.closest('svg') ?? hit
  }
  if (mode === 'live') {
    if (!target || hoverEl === target) return
    page = 0
    previewLayer = null
    hoverEl = target
    observe(target)
    refresh()
  } else compareWith(target)
}

function compareWith(target: Element | null) {
  if (mode !== 'pin' || !pinnedEl) return
  const sibling = target && !pinnedEl.contains(target) && !target.contains(pinnedEl) ? target : null
  if (siblingHoverEl === sibling) return
  siblingHoverEl = sibling
  observe(pinnedEl)
  // Only the measured neighbor changed. Answer with the rules already read and
  // read them again once the pointer rests, in case hover restyled the layer.
  refresh(lastRead?.el === pinnedEl ? lastRead.sources : undefined)
  settle()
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
  if (e.type === 'pointerdown') {
    // Cancelling pointerdown also cancels the iframe's normal keyboard focus. Give it back on every press,
    // empty space included: the panel's mode menu closes when focus leaves it.
    if (e.isTrusted && !document.hasFocus()) window.focus()
    pressed = e.button === 0 && isLayer(e.target) ? e.target : null
  }
  if (e.type === 'pointerup') {
    if (pressed && pressed === e.target && pressed.closest(':disabled')) selectAt(pressed, e)
    pressed = null
  }
}

function selectAt(el: Element, e: MouseEvent) {
  channel.emit(EVENTS.REVEAL)
  const hit = layerAt(el, e.clientX, e.clientY)
  const selected = pick(hit, pickMode, e)
  const host = pick(hit, 'component')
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

function toggleMeasurementLabels() {
  toggleLabels()
  requestRefresh()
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
  if (
    (e.key === 'h' || e.key === 'H') &&
    mode !== 'off' &&
    !e.altKey &&
    !e.metaKey &&
    !e.ctrlKey &&
    !e.repeat
  ) {
    e.preventDefault()
    toggleMeasurementLabels()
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
    clearHover?.()
    mutations.disconnect()
    pressed = stretched = null
    if (pickMode !== 'component') channel.emit(EVENTS.PICK_MODE, 'component')
    pickMode = 'component'
    for (const name of guardEvents) document.removeEventListener(name, guard, true)
    for (const name of motionEvents) document.removeEventListener(name, onMotion, true)
    document.removeEventListener('mouseover', onMouseOver, true)
    document.removeEventListener('mousemove', onMouseMove, true)
    document.removeEventListener('mouseout', onMouseOut, true)
    document.removeEventListener('click', onClick, true)
    window.removeEventListener('scroll', onScroll, true)
    window.removeEventListener('resize', requestRefresh)
    clearSelection()
    return
  }
  namesAsked = false
  for (const name of guardEvents) document.addEventListener(name, guard, true)
  document.addEventListener('mouseover', onMouseOver, true)
  document.addEventListener('mousemove', onMouseMove, true)
  document.addEventListener('mouseout', onMouseOut, true)
  document.addEventListener('click', onClick, true)
  window.addEventListener('scroll', onScroll, true)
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
channel.on(EVENTS.LET_GO, resetSelection)
// A flow frame has its own document. Resolve a recorded position against
// that document without dispatching any pointer event into the prototype.
channel.on(EVENTS.HOVER_SOURCE, hoverSource)
type CanvasPick = {
  x: number
  y: number
  deep: boolean
  repeatFrom?: { x: number; y: number }
  expectedName?: string
  ancestor?: { tag: string; rect: InspectPayload['rect']; index: number; count: number }
}

const layerAtPoint = (point: { x: number; y: number }) => layerFromPoint(point.x * innerWidth, point.y * innerHeight)

channel.on(EVENTS.PICK_POINT, (point: CanvasPick) => {
  const { x, y, deep, expectedName, repeatFrom } = point
  if (mode === 'off' || !Number.isFinite(x) || !Number.isFinite(y)) return
  const hit = layerAtPoint(point)
  if (!isLayer(hit) || !hasLayer(hit)) return
  const host = pick(hit, 'component')
  const first = repeatFrom && layerAtPoint(repeatFrom)
  const sameHost = first && isLayer(first) && pick(first, 'component') === host
  // A repeated component tap selects the icon as a unit. Explicit DOM
  // picking can still address a vector path within that icon.
  let target = deep ? hit : sameHost ? hit.closest('svg') ?? hit : host
  // A parent selected in the layer list can be completely covered by a
  // child. Search only the actual hit path and require the measured box.
  if (point.ancestor) {
    // Nested wrappers often share one box. Their order tells them apart, and a
    // different number of them means the prototype changed since the capture.
    const { tag, rect, index, count } = point.ancestor
    const matches = elementPath(hit).filter(
      (el) => el.localName === tag && hasLayer(el) && sameBox(el.getBoundingClientRect(), rect),
    )
    if (matches.length !== count) return
    target = matches[index]
  }
  // A replacement action can occupy exactly the same rectangle. Check any
  // visible action name captured with the frame, not private field contents.
  if (expectedName?.includes(' · ') && label(target, target.localName, true) !== expectedName) return
  pin(target, host)
})
// The outer canvas retains pointer ownership so a drag cannot click the product.
channel.on(EVENTS.COMPARE_POINT, (point: { x: number; y: number; deep: boolean } | null) => {
  if (mode !== 'pin' || !pinnedEl) return
  const hit = point && layerAtPoint(point)
  if (!isLayer(hit)) return compareWith(null)
  const host = pick(hit, point?.deep ? 'dom' : pickMode)
  compareWith(host.contains(pinnedEl) && host !== pinnedEl ? (hit.closest('svg') ?? hit) : host)
})
channel.on(EVENTS.PICK_MODE, (next: PickMode) => {
  if (next === 'component' || next === 'dom') pickMode = next
})
channel.on(`${ADDON_ID}/toggle-labels`, (owner: number) => {
  if (mode !== 'pin' || !pinnedEl || layerKey(pinnedEl) !== owner || !hasLayer(pinnedEl)) return
  if (window.frameElement?.hasAttribute('data-uf-node')) toggleMeasurementLabels()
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
  if (command.action === 'navigate') {
    if (pinnedEl && /^Arrow(Up|Down|Left|Right)$/.test(command.key)) {
      const next = adjacent(pinnedEl, command.key)
      if (next) pin(next)
    }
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
  root.querySelectorAll(`.${HOTMAP_OUTLINE_CLASS}`).forEach((el) => el.remove())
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
