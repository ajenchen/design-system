import { LAYER_PAGE_SIZE as pageSize, type Layer, type LayerContext, type PickMode } from '../constants'
import { componentOf } from './component'

// Stop at the story or portal boundary. Never walk into manager or overlay nodes.
export function isLayer(t: EventTarget | null): t is Element {
  return (
    t instanceof Element &&
    t !== document.body &&
    t !== document.documentElement &&
    t.id !== 'storybook-root' &&
    !t.closest('#__ds_devmode_overlay__')
  )
}

export function hasLayer(el: Element) {
  return (
    el.isConnected &&
    isLayer(el) &&
    (el.getClientRects().length > 0 || getComputedStyle(el).display === 'contents')
  )
}

// A link or button can cover a whole card, cell or field with a generated box. Its box is then placed by
// an ancestor, is as large as that ancestor, and lies over something else in it. A control that only makes
// its own target larger places the box itself, so it stays the answer everywhere it can be pressed.
export function isStretched(el: Element) {
  if (getComputedStyle(el).position !== 'static') return false
  let frame = el.parentElement
  let shared = false
  for (let inner = el; frame; inner = frame, frame = frame.parentElement) {
    shared ||= Array.from(frame.childNodes).some(node => node !== inner && (node instanceof Element || !!node.nodeValue?.trim()))
    if (getComputedStyle(frame).position !== 'static') break
  }
  if (!frame || !shared) return false
  const { clientWidth, clientHeight } = frame
  return ['::before', '::after'].some(pseudo => {
    const { content, pointerEvents, position, width, height } = getComputedStyle(el, pseudo)
    return (
      content !== 'none' &&
      content !== 'normal' &&
      pointerEvents !== 'none' &&
      position === 'absolute' &&
      parseFloat(width) > clientWidth - 1 &&
      parseFloat(height) > clientHeight - 1
    )
  })
}

const draws = 'path,line,polyline,polygon,circle,ellipse,rect,text,image,use,foreignObject'
const clear = /^(none|rgba\(0, 0, 0, 0\))$/

// An svg can lie over a layer only to say where it may be pressed. It has no colour of its own, so its size and
// colour would describe nothing on the screen.
function isBlank(svg: Element) {
  const { backgroundColor, backgroundImage } = getComputedStyle(svg)
  if (!clear.test(backgroundColor) || backgroundImage !== 'none') return false
  return Array.from(svg.querySelectorAll(draws)).every(el => {
    if (el.matches('image,use,foreignObject')) return false
    const { fill, stroke } = getComputedStyle(el)
    return clear.test(fill) && clear.test(stroke)
  })
}

// The browser answers with the control that owns the generated box. Inspecting
// wants what is drawn there: the first layer below whose own box has the point.
export function layerAt(hit: Element, x: number, y: number): Element {
  const svg = hit.closest('svg')
  const under = svg?.parentElement
  // The browser hits whole pixels, so an edge between two pixels still belongs to the element.
  const holds = (el: Element) =>
    Array.from(el.getClientRects()).some(
      r => Math.floor(r.left) <= x && x < Math.ceil(r.right) && Math.floor(r.top) <= y && y < Math.ceil(r.bottom),
    )
  if (svg && isLayer(under ?? null) && holds(under!) && isBlank(svg)) return under!
  if (holds(hit) || !isStretched(hit)) return hit
  const stack = document.elementsFromPoint(x, y)
  // Keyboard clicks carry no position of their own.
  if (stack[0] !== hit) return hit
  return stack.find(el => isLayer(el) && holds(el)) ?? hit
}

export function layerFromPoint(x: number, y: number) {
  const hit = document.elementFromPoint(x, y)
  return hit && layerAt(hit, x, y)
}

export function elementPath(el: Element) {
  const path: Element[] = []
  for (let cur: Element | null = el; isLayer(cur); cur = cur.parentElement) path.unshift(cur)
  return path
}

const roles: Record<string, string> = {
  cell: '儲存格',
  gridcell: '儲存格',
  columnheader: '欄名',
  rowheader: '列名',
  button: '按鈕',
  link: '連結',
  tab: '分頁',
  switch: '開關',
  checkbox: '核取方塊',
  radio: '單選鈕',
  combobox: '組合方塊',
  option: '選項',
  menuitem: '選單項目',
  menuitemcheckbox: '選單項目',
  menuitemradio: '選單項目',
  slider: '滑桿',
  treeitem: '樹狀項目',
}
const control = [
  'button',
  'td',
  'th',
  'a[href]',
  'input',
  'select',
  'textarea',
  'summary',
  '[data-tag-root]',
  '[data-field-mode]',
  '[data-avatar-size]',
  ...Object.keys(roles).map(role => '[role="' + role + '"]'),
].join(',')

// Use only the nearest explicit control. A label, a table row or a card can
// contain several independent actions. A DS text input shares its field chrome.
export function pick(el: Element, mode: PickMode, e?: MouseEvent) {
  if (mode === 'dom' || e?.ctrlKey || e?.metaKey) return el
  const leaf = el.closest('svg') ?? el
  if (e && e.detail >= 2) return leaf
  const host = el.closest(control)
  // A view-only field inside a data cell renders the cell's text. Keep actionable
  // descendants (links, buttons, editors) independently selectable.
  if (host?.matches('[data-field-mode="view"]')) {
    return host.closest('td,th,[role="cell"],[role="gridcell"]') ?? host
  }
  if (host?.matches('input, textarea') && host.parentElement?.matches('[data-field-mode]')) {
    return host.parentElement
  }
  return host ?? leaf
}

const names: Record<string, string> = {
  button: '按鈕',
  a: '連結',
  input: '輸入框',
  textarea: '文字區',
  select: '下拉選單',
  svg: '圖示',
  path: '向量路徑',
  img: '圖片',
  table: '表格',
  tr: '列',
  th: '欄名',
  td: '儲存格',
  label: '標籤',
  ul: '清單',
  ol: '清單',
  li: '項目',
  p: '段落',
  div: '容器',
  span: '區塊',
}

// An icon is a small, roughly square picture. A chart, an illustration, a connector or a shade drawn with svg is not.
// The design system draws icons up to 72px. Computed size, so a turning spinner keeps its own.
function isIcon(svg: Element) {
  const { width, height } = getComputedStyle(svg)
  const sides = [parseFloat(width), parseFloat(height)]
  const long = Math.max(...sides)
  return !(long > 96 || long > Math.min(...sides) * 1.5)
}

export function label(el: Element, tag: string, recorded = false) {
  const role = el.getAttribute('role') ?? ''
  const direct = el.firstChild?.nodeType === Node.TEXT_NODE && el.firstChild.nodeValue?.trim()
  const kind = el.hasAttribute('data-tag-root')
    ? '標籤'
    : el.hasAttribute('data-avatar-size')
      ? '頭像'
      : el.hasAttribute('data-field-mode')
        ? '欄位'
        : Object.hasOwn(roles, role)
          ? roles[role]
          : direct && (tag === 'span' || tag === 'div')
            ? '文字'
            : tag === 'svg' && !isIcon(el)
              ? '圖形'
              : Object.hasOwn(names, tag)
                ? names[tag]
                : tag
  // A published frame may identify a visible action. Do not serialize
  // field values, arbitrary text, hidden labels or accessibility metadata.
  const action = (recorded && el.querySelector(':scope > [data-button-label]')) || el
  const text = recorded
    ? el.matches('button,[role=button],a[href]') &&
      action.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) &&
      action.getBoundingClientRect().width > 1
      ? Array.from(action.childNodes).filter(node => node.nodeType === Node.TEXT_NODE)
          .map(node => node.nodeValue).join(' ')
      : ''
    : el.getAttribute('aria-label') ||
      el.getAttribute('alt') ||
      direct ||
      el.querySelector(':scope > [data-button-label], :scope > [data-tag-text]')?.textContent ||
      el.getAttribute('data-slot') ||
      el.getAttribute('placeholder')
  const name = text?.trim().replace(/\s+/g, ' ')
  if (!name && kind === '容器') {
    const style = getComputedStyle(el)
    if (style.display.includes('grid')) return '網格'
    if (style.display.includes('flex')) return style.flexDirection.startsWith('column') ? '垂直排列' : '水平排列'
  }
  return kind + (name ? ' · ' + (name.length > 24 ? name.slice(0, 24) + '…' : name) : '')
}

const keys = new WeakMap<Element, number>()
let serial = 0
export function layerKey(el: Element) {
  if (!keys.has(el)) keys.set(el, ++serial)
  return keys.get(el)!
}

function describe(el: Element): Layer {
  const tag = el.tagName.toLowerCase()
  const rect = el.getClientRects().length ? el.getBoundingClientRect() : null
  return {
    key: layerKey(el),
    tag,
    name: label(el, tag),
    ...componentOf(el, pick(el, 'component')),
    box: rect && { width: rect.width, height: rect.height },
  }
}

// Only describe the visible page of direct children. Never serialize an entire
// table, and never resolve a late manager event by the index of a recycled row.
export function layerContext(
  el: Element,
  page: number,
  path: Element[],
  targets: Map<number, Element>,
): LayerContext {
  targets.clear()
  const remember = (node: Element) => {
    targets.set(layerKey(node), node)
    return describe(node)
  }
  const nodes: Element[] = []
  for (let child = el.firstElementChild; child; child = child.nextElementSibling) {
    if (!hasLayer(child)) continue
    nodes.push(child)
    if (nodes.length > (page + 1) * pageSize) break
  }
  page = Math.min(page, Math.max(0, Math.ceil(nodes.length / pageSize) - 1))
  const end = (page + 1) * pageSize
  const peers: Layer[] = []
  // Story roots aren't inspectable, but their direct children can be peers.
  // Keep independent portals mounted on document.body out of the list.
  if (!nodes.length && (path.length > 1 || el.parentElement?.id === 'storybook-root')) {
    for (const key of ['ArrowLeft', 'ArrowRight']) {
      const node = adjacent(el, key)
      if (node) peers.push(remember(node))
    }
  }
  return {
    peers,
    path: path.map(remember),
    children: nodes.slice(page * pageSize, end).map(remember),
    page,
    more: nodes.length > end,
  }
}

export function adjacent(el: Element, key: string): Element | null {
  if (key === 'ArrowUp') return el.parentElement
  const back = key === 'ArrowLeft'
  let next = key === 'ArrowDown' ? el.firstElementChild : back ? el.previousElementSibling : el.nextElementSibling
  while (next && !hasLayer(next)) next = back ? next.previousElementSibling : next.nextElementSibling
  return next
}
