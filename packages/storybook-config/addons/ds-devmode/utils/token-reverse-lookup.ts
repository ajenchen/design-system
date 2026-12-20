/** A matching rule is source evidence. Equal numbers alone are never evidence of usage. */
interface TokenMap {
  byResolved: Map<string, string[]>
  byName: Map<string, { raw: string; resolved: string; chain: string[] }>
}

const normalize = (v: string) => v.replace(/\s+/g, ' ').trim().toLowerCase()

// Explicit value search only. Do not reuse a previous selection's theme or density.
export function buildTokenMap(el: Element = document.documentElement): TokenMap {
  const cs = getComputedStyle(el)
  const byResolved = new Map<string, string[]>()
  const byName: TokenMap['byName'] = new Map()
  for (let i = 0; i < cs.length; i++) {
    const name = cs.item(i)
    if (!name.startsWith('--')) continue
    const raw = cs.getPropertyValue(name).trim()
    if (!raw) continue
    byName.set(name, { raw, resolved: raw, chain: [] })
    const key = normalize(raw)
    const matches = byResolved.get(key) ?? []
    matches.push(name)
    byResolved.set(key, matches)
  }
  return { byName, byResolved }
}

export interface TokenLookup {
  property: string
  raw: string
  resolved: string
  tokens: string[]
  chain: string[]
}

export function lookupTokensForValue(
  property: string,
  resolved: string,
  map = buildTokenMap(),
): TokenLookup | null {
  if (!resolved || /^(none|auto|0(px)?)$/.test(resolved)) return null
  const tokens = map.byResolved.get(normalize(resolved))
  return tokens?.length ? { property, raw: resolved, resolved, tokens, chain: [] } : null
}

export function annotateWithTokens(groups: Record<string, string>): TokenLookup[] {
  const map = buildTokenMap()
  const out: TokenLookup[] = []
  for (const [prop, val] of Object.entries(groups)) {
    const hit = lookupTokensForValue(prop, val, map)
    if (hit) out.push(hit)
  }
  return out
}

export interface SourceVar {
  inheritedFrom?: { tag: string; levels: number }
  property: string
  rawValue: string
  tokens: string[]
  resolved: string
}

export interface AuthorDecl {
  property: string
  rawValue: string
  fromSelector: string
  tokens: string[]
  ambiguous?: boolean
}

// CSSOM preserves variable shorthands in cssText even when individual longhands
// are empty. Extract names only and let CSSOM read the value (including embedded
// semicolons in strings or URLs) and priority for both inline and stylesheet CSS.
const stripStrings = (text: string) => text.replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\/\*[\s\S]*?\*\//g, ' ')

function propertyNames(style: CSSStyleDeclaration): string[] {
  const names: string[] = []
  const text = stripStrings(style.cssText)
  for (const match of text.matchAll(/(?:^|;)\s*([\w-]+)\s*:/g)) names.push(match[1])
  return names
}

// Only the branch selected by var() has a direct binding. The complete fallback
// expression remains available as rawValue, including unbound names.
function boundTokens(raw: string, computed: CSSStyleDeclaration): string[] {
  const names = new Set<string>()
  const text = stripStrings(raw)
  const references = /\bvar\(\s*(--[\w-]+)\s*[,)]/gi
  let match: RegExpExecArray | null
  while ((match = references.exec(text))) {
    if (!computed.getPropertyValue(match[1]).trim()) continue
    names.add(match[1])
    if (!match[0].endsWith(',')) continue
    let depth = 1
    while (depth && references.lastIndex < text.length) {
      const c = text[references.lastIndex++]
      if (c === '(') depth++
      if (c === ')') depth--
    }
  }
  return [...names]
}

interface MatchedStyle {
  fromSelector: string
  style: CSSStyleDeclaration
  layer: number
}

function activeRules(el: Element): MatchedStyle[] {
  const out: MatchedStyle[] = []
  const layers = new Map<string, number>()
  const layerOrder = (name: string) => {
    if (!layers.has(name)) layers.set(name, layers.size + 1)
    return layers.get(name)!
  }
  const mediaMatches = (media: MediaList | null) => !media?.mediaText || window.matchMedia(media.mediaText).matches
  function walk(rules: CSSRuleList, parent = '', layer = '') {
    for (const rule of Array.from(rules)) {
      if (rule instanceof CSSStyleRule) {
        let selector = rule.selectorText
        if (parent) {
          // Nested selectors inherit the full parent selector list, including
          // specificity. Never match an isolated '&' against unrelated elements.
          selector = /(?<!\\)&/.test(selector)
            ? selector.replace(/(?<!\\)&/g, () => ':is(' + parent + ')')
            : ':is(' + parent + ') ' + selector
        }
        if (rule.style.length && !/^\*(?:,\s*::[\w-]+)*$/.test(selector)) {
          out.push({ fromSelector: selector, style: rule.style, layer: layer ? layerOrder(layer) : Infinity })
        }
        if (rule.cssRules.length) walk(rule.cssRules, selector, layer)
      } else if (rule instanceof CSSMediaRule) {
        if (mediaMatches(rule.media)) walk(rule.cssRules, parent, layer)
      } else if (rule instanceof CSSSupportsRule) {
        if (CSS.supports(rule.conditionText)) walk(rule.cssRules, parent, layer)
      } else if (typeof CSSLayerStatementRule !== 'undefined' && rule instanceof CSSLayerStatementRule) {
        for (const name of rule.nameList) layerOrder(layer + '.' + name)
      } else if (typeof CSSLayerBlockRule !== 'undefined' && rule instanceof CSSLayerBlockRule) {
        const name = layer + '.' + (rule.name || '#' + layers.size)
        layerOrder(name)
        walk(rule.cssRules, parent, name)
      } else if (rule instanceof CSSImportRule && rule.styleSheet) {
        visit(rule.styleSheet, rule.layerName ? '.' + rule.layerName : layer)
      }
      // Do not claim selectors inside unknown conditions (e.g. @container).
    }
  }
  function visit(sheet: CSSStyleSheet, layer = '') {
    if (sheet.disabled || !mediaMatches(sheet.media)) return
    let rules: CSSRuleList
    try {
      rules = sheet.cssRules
    } catch {
      return
    } // Cross-origin CSSOM
    walk(rules, '', layer)
  }
  const root = el.getRootNode()
  if (root instanceof Document || root instanceof ShadowRoot) {
    for (const sheet of [...Array.from(root.styleSheets), ...root.adoptedStyleSheets]) visit(sheet)
  }
  return out
}

function matches(el: Element, selector: string): boolean {
  try {
    return el.matches(selector)
  } catch {
    return false
  }
}

const presentation = [
  'fill',
  'fill-opacity',
  'fill-rule',
  'color',
  'stroke',
  'stroke-width',
  'stroke-opacity',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-dasharray',
  'stroke-dashoffset',
  'opacity',
  'font-family',
  'font-size',
  'font-weight',
]

/** One matching declaration per property. Conservatively withhold token attribution
 * when overlapping selectors at the same priority might differ in specificity.
 * The rendered value is always read directly from the element, never inferred.
 */
export function extractAllAuthorDecls(el: Element, rules = activeRules(el)): Map<string, AuthorDecl> {
  const map = new Map<string, AuthorDecl>()
  const priority = new Map<string, { important: boolean; order: number }>()
  const cs = getComputedStyle(el)
  // SVG presentation attributes act as hints. Allow any author declaration
  // for the same property to override them, including rules in named layers.
  if (el instanceof SVGElement) {
    for (const property of presentation) {
      const rawValue = el.getAttribute(property)?.trim()
      if (!rawValue || !CSS.supports(property, rawValue)) continue
      map.set(property, {
        property,
        rawValue,
        fromSelector: 'SVG [' + property + ']',
        tokens: boundTokens(rawValue, cs),
      })
    }
  }
  const selected = rules.filter(rule => matches(el, rule.fromSelector))
  if ('style' in el) selected.push({ fromSelector: 'inline', style: (el as HTMLElement).style, layer: Infinity })
  for (const { fromSelector, style, layer } of selected) {
    for (const property of propertyNames(style)) {
      const rawValue = style.getPropertyValue(property).trim()
      if (!rawValue) continue
      const important = style.getPropertyPriority(property) === 'important'
      const order = fromSelector === 'inline' ? Infinity : important ? -layer : layer
      const prev = priority.get(property)
      if (prev && (prev.important !== important ? prev.important : prev.order > order)) continue
      const last = map.get(property)
      const ambiguous =
        !!last &&
        prev?.important === important &&
        prev.order === order &&
        fromSelector !== 'inline' &&
        (last.ambiguous || (last.fromSelector !== fromSelector && last.rawValue !== rawValue))
      const tokens = !ambiguous && /var\(/i.test(rawValue) ? boundTokens(rawValue, cs) : []
      map.set(property, { property, rawValue, fromSelector, tokens, ambiguous })
      priority.set(property, { important, order })
    }
  }
  return map
}

export function extractSourceVars(el: Element, decls = extractAllAuthorDecls(el)): Map<string, SourceVar> {
  const map = new Map<string, SourceVar>()
  const cs = getComputedStyle(el)
  for (const { property, rawValue, tokens } of decls.values()) {
    if (!tokens.length || property.startsWith('--')) continue
    const resolved = cs.getPropertyValue(property).trim()
    if (resolved) map.set(property, { property, rawValue, tokens, resolved })
  }
  return map
}

// Inspect the author rules once per selection. Only walk inherited properties
// with a continuous, unobstructed path to an explicit declaration. A matching
// color/size on its own never establishes provenance.
const inherited = [
  'color',
  'font-size',
  'font-family',
  'font-weight',
  'line-height',
  'letter-spacing',
  'fill',
  'stroke',
  'stroke-width',
]
const inherits = (d?: AuthorDecl) => !d || (!d.ambiguous && /^(?:inherit|unset)$/i.test(d.rawValue))

export function readSources(el: Element) {
  const rules = activeRules(el)
  const decls = extractAllAuthorDecls(el, rules)
  const vars = extractSourceVars(el, decls)
  const cs = getComputedStyle(el)
  const pending = new Set(
    inherited.filter(k => !vars.has(k) && (!/^(fill|stroke)/.test(k) || el instanceof SVGElement)),
  )
  // Match only inherited declarations when walking ancestor layers. Keep the
  // filter local to this snapshot so theme or stylesheet edits are immediate.
  let parentRules: MatchedStyle[] | undefined
  let here = el
  let local = decls
  let levels = 0
  while (
    pending.size &&
    here.parentElement &&
    here.parentElement !== document.body &&
    here.parentElement.id !== 'storybook-root'
  ) {
    const parent = here.parentElement
    const pc = getComputedStyle(parent)
    const native = here.matches('input,select,textarea,button,option,a[href],summary')
    for (const k of pending) {
      // Shorthands and UA control styles may reset an otherwise inherited value.
      if (
        !inherits(local.get(k)) ||
        !inherits(local.get('all')) ||
        ((k.startsWith('font-') || k === 'line-height') && !inherits(local.get('font'))) ||
        (native && !local.has(k)) ||
        cs.getPropertyValue(k) !== pc.getPropertyValue(k)
      )
        pending.delete(k)
    }
    if (!pending.size) break
    here = parent
    levels++
    parentRules ??= rules.filter(({ style }) =>
      /(?:^|;)\s*(?:all|color|font(?:-size|-family|-weight)?|line-height|letter-spacing|fill|stroke(?:-width)?)\s*:/i.test(
        style.cssText,
      ),
    )
    local = extractAllAuthorDecls(here, parentRules)
    for (const k of pending) {
      const d = local.get(k)
      if (
        !d ||
        !d.tokens.length ||
        d.ambiguous ||
        !inherits(local.get('all')) ||
        ((k.startsWith('font-') || k === 'line-height') && !inherits(local.get('font')))
      )
        continue
      vars.set(k, {
        property: k,
        rawValue: d.rawValue,
        tokens: d.tokens,
        resolved: cs.getPropertyValue(k).trim(),
        inheritedFrom: { tag: here.localName, levels },
      })
      pending.delete(k)
    }
  }
  return { decls, vars }
}

// Keep the explicit hot-map action bounded. Read the active stylesheets once,
// narrow the search by token name, then check each matching element's sources.
export function directTokenReferences(root: Element, candidates: Element[], name: string): Element[] {
  const rules = activeRules(root)
  const properties = new Set<string>()
  const references = (style: CSSStyleDeclaration) => {
    if (!style.cssText.includes(name)) return false
    for (const key of propertyNames(style)) {
      if (!key.startsWith('--') && style.getPropertyValue(key).includes(name)) properties.add(key)
    }
    return true
  }
  const possible = rules.filter(rule => references(rule.style))
  const targets = candidates.filter(el => {
    let svg = false
    if (el instanceof SVGElement) {
      for (const key of presentation)
        if (el.getAttribute(key)?.includes(name)) {
          properties.add(key)
          svg = true
        }
    }
    return (
      svg ||
      ('style' in el && references((el as HTMLElement).style)) ||
      possible.some(rule => matches(el, rule.fromSelector))
    )
  })
  if (!properties.size || !targets.length) return []
  // Keep competitors for the same declarations, without checking every unrelated
  // selector for every row of a large table.
  const keys = [...properties]
  const relevant = rules.filter(rule => keys.some(key => rule.style.getPropertyValue(key)))
  return targets.filter(el => {
    for (const decl of extractAllAuthorDecls(el, relevant).values()) {
      if (!decl.property.startsWith('--') && decl.tokens.includes(name)) return true
    }
    return false
  })
}
