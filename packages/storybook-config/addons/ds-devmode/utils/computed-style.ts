import { apartShadow, type AuthorDecl } from './token-reverse-lookup'

export interface ComputedGroups {
  layout: Record<string, string>
  style: Record<string, string>
  /** Split keys point back to their shorthand. null suppresses ambiguous aliases. */
  sourceKeys?: Record<string, string | null>
}

// Give the panel the same grouping as the preview, including logical spacing.
const layoutProperty =
  /^(?:display|box-sizing|table-layout|border-collapse|border-spacing|position|top|right|bottom|left|z-index|(?:min-|max-)?(?:width|height)|aspect-ratio|padding|margin|inset|flex|align|justify|place|grid|(?:row-|column-)?gap|overflow|order|vertical-align|direction|writing-mode|transform|translate|rotate|scale)(?:-|$)/
export const isLayoutProperty = (name: string) => layoutProperty.test(name)

// A single var() or math expression can supply both axes. A two-value
// shorthand such as "var(--row) var(--column)" cannot be assigned to one.
function isSingleExpression(raw: string) {
  if (!/^(?:var|calc|min|max|clamp)\(/i.test(raw)) return false
  let depth = 0
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === '(') depth++
    if (raw[i] === ')' && --depth === 0) return i === raw.length - 1
  }
  return false
}

export function extractComputed(el: Element, authored?: Map<string, AuthorDecl>): ComputedGroups {
  const cs = getComputedStyle(el)
  const groups: ComputedGroups = { layout: {}, style: {} }
  const value = (key: string) => cs.getPropertyValue(key).trim()
  const add = (key: string, initial?: string) => {
    const v = value(key)
    // Computed shorthands can be empty or have a serialization that cannot be
    // used as a declaration. Only copy values this browser can parse.
    if (!v || (v === initial && !authored?.get(key)?.tokens.length) || !CSS.supports(key, v)) return false
    const group = isLayoutProperty(key) ? groups.layout : groups.style
    group[key] = v
    return true
  }

  // After splitting a shorthand, associate a remaining axis with a single
  // unambiguous source. Never present a two-value formula as one axis.
  const remember = (key: string, source: string | null) => {
    groups.sourceKeys ??= {}
    groups.sourceKeys[key] = source
  }
  const addPart = (key: string, initial: string | undefined, ...shorthands: string[]) => {
    let source = authored?.get(key)
    for (const shorthand of shorthands) {
      const other = authored?.get(shorthand)
      if (!other) continue
      if (source) {
        // A reset in @layer base must not suppress a winning axis utility.
        // Preserve the same layer order (reversed for !important) as the
        // source resolver. At equal rank don't guess across different selectors.
        const a = source.priority
        const b = other.priority
        if (a && b && (a.important !== b.important || a.order !== b.order)) {
          if (a.important !== b.important ? a.important : a.order > b.order) continue
        } else {
          if (source.fromSelector !== other.fromSelector && source.rawValue !== other.rawValue)
            remember(key, null)
          continue
        }
      }
      source = other
    }
    if (!add(key, source?.tokens.length ? undefined : initial) || !source || source.property === key) return
    const safe =
      !source.ambiguous &&
      source.tokens.length &&
      isSingleExpression(source.rawValue) &&
      (!source.rawValue.startsWith('var(') || CSS.supports(key, value(source.tokens[0])))
    remember(key, safe ? source.property : null)
  }

  const parentDisplay = el.parentElement && getComputedStyle(el.parentElement).display
  const form = el.matches('button,input,textarea,select')
  const flex = cs.display.includes('flex')
  const grid = cs.display.includes('grid')
  add('display')
  add('box-sizing')
  add('width', 'auto')
  add('height', 'auto')
  for (const axis of ['width', 'height']) {
    add('min-' + axis, 'auto')
    add('max-' + axis, 'none')
  }
  add('aspect-ratio', 'auto')
  add('direction', 'ltr')
  add('writing-mode', 'horizontal-tb')
  add('position', 'static')
  if (cs.position !== 'static') {
    // Prefer the authored anchor. CSSOM resolves the opposite edge even for auto.
    const anchors = ['top', 'right', 'bottom', 'left'].filter(side => authored?.has(side))
    if (anchors.length && !authored?.has('inset')) {
      for (const side of anchors) add(side, 'auto')
    } else if (cs.position !== 'relative' || cs.inset !== 'auto') {
      add('inset', 'auto')
    }
  }
  add('z-index', 'auto')
  // Match physical sides to their logical axis once, then output exactly one
  // declaration per covered area. Table cells mix padding-inline and top/bottom.
  const vertical = cs.writingMode !== 'horizontal-tb'
  const inlineSides = vertical ? ['top', 'bottom'] : ['left', 'right']
  if ((cs.direction === 'rtl') !== (cs.writingMode === 'sideways-lr')) inlineSides.reverse()
  const blockSides = vertical ? ['left', 'right'] : ['top', 'bottom']
  if (cs.writingMode.endsWith('-rl')) blockSides.reverse()
  const resetSpacing =
    form || el.matches('p,h1,h2,h3,h4,h5,h6,ul,ol,li,blockquote,figure,pre,fieldset,th,td,dl,dd')
  for (const name of ['padding', 'margin']) {
    const zero = resetSpacing ? undefined : '0px'
    const axes = [
      ['inline', inlineSides],
      ['block', blockSides],
    ] as const
    const sections = axes.map(([axis, sides]) => {
      const shorthand = name + '-' + axis
      const parts = sides.map((side, index) => {
        const logical = shorthand + (index ? '-end' : '-start')
        const physical = name + '-' + side
        if (!authored?.has(logical)) return physical
        if (authored.has(physical) && authored.get(physical)?.rawValue !== authored.get(logical)?.rawValue)
          remember(logical, null)
        return logical
      })
      return { shorthand, parts, split: parts.some(key => authored?.has(key)) }
    })
    if (!sections.some(({ shorthand, split }) => split || authored?.has(shorthand))) {
      addPart(name, zero)
      continue
    }
    for (const { shorthand, parts, split } of sections) {
      if (split || !CSS.supports(shorthand, value(shorthand))) {
        for (const key of parts) addPart(key, zero, shorthand, name)
      } else addPart(shorthand, zero, name)
    }
  }
  if (cs.display === 'table' || cs.display === 'inline-table') {
    add('table-layout', 'auto')
    add('border-collapse')
    if (cs.borderCollapse === 'separate') add('border-spacing')
  }
  if (parentDisplay?.includes('flex')) add('flex', '0 1 auto')
  if (parentDisplay?.includes('grid')) {
    for (const key of ['grid-column', 'grid-row']) {
      if (value(key) !== 'auto' && !add(key)) {
        add(key + '-start', 'auto')
        add(key + '-end', 'auto')
      }
    }
    add('justify-self', 'auto')
  }
  if (parentDisplay?.includes('flex') || parentDisplay?.includes('grid')) {
    add('align-self', 'auto')
    add('order', '0')
  }
  if (flex) {
    add('flex-direction', 'row')
    add('flex-wrap', 'nowrap')
  }
  if (grid) {
    add('grid-template-columns', 'none')
    add('grid-template-rows', 'none')
    add('grid-auto-flow', 'row')
    add('justify-items', 'normal')
  }
  if (flex || grid) {
    if (authored?.has('row-gap') || authored?.has('column-gap') || !CSS.supports('gap', cs.gap)) {
      addPart('row-gap', 'normal', 'gap')
      addPart('column-gap', 'normal', 'gap')
    } else addPart('gap', 'normal')
    add('justify-content', 'normal')
    add('align-items', 'normal')
    add('align-content', 'normal')
  }
  add('overflow', 'visible')
  add('vertical-align', 'baseline')
  for (const key of ['transform', 'translate', 'rotate', 'scale']) add(key, 'none')
  if (cs.transform !== 'none' || cs.rotate !== 'none' || cs.scale !== 'none') add('transform-origin')

  add('background-color', form ? undefined : 'rgba(0, 0, 0, 0)')
  if (cs.backgroundImage !== 'none') {
    add('background-image')
    add('background-size', 'auto')
    add('background-position', '0% 0%')
    add('background-repeat', 'repeat')
    add('background-attachment', 'scroll')
    add('background-origin', 'padding-box')
    add('background-clip', 'border-box')
  }

  // Preserve asymmetry and transparent borders, which still occupy space.
  if (cs.borderWidth !== '0px') {
    for (const suffix of ['width', 'style', 'color']) {
      const key = 'border-' + suffix
      const sides = ['top', 'right', 'bottom', 'left'].map(side => 'border-' + side + '-' + suffix)
      if (suffix === 'color' || suffix === 'width') {
        // A side shorthand can change a token without changing the value.
        const split = sides.some(side => {
          const d = authored?.get(side)
          if (!d || d.projectedFrom === 'border' || d.projectedFrom === key) return false
          return suffix === 'color' || d.tokens.length || authored?.get(key)?.tokens.length
        })
        if (split || !add(key)) for (const side of sides) add(side)
      } else if (sides.some(side => authored?.get(side)?.tokens.length) || !add(key)) {
        for (const side of sides) addPart(side, undefined, key)
      }
    }
  } else if (form) {
    groups.style.border = 'none'
  }
  const corners = ['top-left', 'top-right', 'bottom-right', 'bottom-left'].map(
    side => 'border-' + side + '-radius',
  )
  const splitCorners = corners.some(corner => {
    const d = authored?.get(corner)
    return d && (d.tokens.length || authored?.get('border-radius')?.tokens.length)
  })
  if (splitCorners) {
    for (const corner of corners) addPart(corner, undefined, 'border-radius')
  } else add('border-radius', form ? undefined : '0px')
  if (cs.outlineStyle !== 'none' && cs.outlineWidth !== '0px') {
    const parts = ['outline-color', 'outline-width', 'outline-style']
    const splitOutline = parts.some(key => {
      const d = authored?.get(key)
      return d && !d.projectedFrom && (d.tokens.length || authored?.get('outline')?.tokens.length)
    })
    if (splitOutline) {
      for (const key of parts) add(key)
    } else add('outline')
    add('outline-offset', '0px')
  }
  const shadow = !add('box-shadow', 'none') && apartShadow(el)
  if (shadow) groups.style['box-shadow'] = shadow
  add('opacity', '1')
  add('filter', 'none')
  add('backdrop-filter', 'none')
  add('clip-path', 'none')
  add('object-fit', 'fill')
  add('object-position', '50% 50%')
  add('color')
  if (el instanceof SVGElement) {
    add('fill')
    add('fill-opacity', '1')
    add('fill-rule', 'nonzero')
    add('stroke')
    if (cs.stroke !== 'none') {
      add('stroke-width')
      add('stroke-linecap', 'butt')
      add('stroke-linejoin', 'miter')
      add('stroke-dasharray', 'none')
      add('stroke-dashoffset', '0px')
      add('stroke-opacity', '1')
    }
  }
  if (!(el instanceof SVGElement) || el.matches('text,tspan,textPath')) {
    add('font-family')
    add('font-size')
    add('font-weight')
    add('font-style', 'normal')
    add('font-variation-settings', 'normal')
    add('font-feature-settings', 'normal')
    add('font-variant-numeric', 'normal')
    add('line-height')
    add('letter-spacing', 'normal')
    add('word-spacing', '0px')
    add('white-space', 'normal')
    add('word-break', 'normal')
    add('overflow-wrap', 'normal')
    add('text-overflow', 'clip')
    add('text-align', 'start')
    add('text-transform', 'none')
    add('text-shadow', 'none')
    if (cs.textDecorationLine !== 'none' || el.matches('a,del,s,u')) add('text-decoration')
    add('text-underline-offset', 'auto')
  }
  return groups
}
