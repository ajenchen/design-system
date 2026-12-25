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
  projectedFrom?: string
  priority?: { important: boolean; order: number }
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
        if (rule.style.length) {
          out.push({ fromSelector: selector, style: rule.style, layer: layer ? layerOrder(layer) : Infinity })
        }
        if (rule.cssRules.length) walk(rule.cssRules, selector, layer)
      } else if (
        parent &&
        typeof CSSNestedDeclarations !== 'undefined' &&
        rule instanceof CSSNestedDeclarations
      ) {
        // Declarations after a nested selector or @media keep the parent
        // selector and their position relative to surrounding rules.
        out.push({ fromSelector: parent, style: rule.style, layer: layer ? layerOrder(layer) : Infinity })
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

// Like a style engine, look a rule up by what its subject must be before asking
// the browser to match it. Thousands of utilities reject without a selector
// call. Anything unusual stays in the list that is always tested.
const ident = /^(?:\\(?:[0-9a-f]{1,6}\s?|.)|[\w\u0080-\uffff-])+/i
const unescape = (name: string) =>
  name.replace(/\\(?:([0-9a-f]{1,6})\s?|(.))/gi, (_, hex, ch) =>
    hex ? String.fromCodePoint(parseInt(hex, 16)) : ch,
  )

// The end of a bracketed part, skipping escapes, strings and nested brackets.
function closing(text: string, from: number) {
  let depth = 0
  for (let i = from; i < text.length; i++) {
    const ch = text[i]
    if (ch === '\\') i++
    else if (ch === '"' || ch === "'") {
      while (++i < text.length && text[i] !== ch) if (text[i] === '\\') i++
    } else if (ch === '(' || ch === '[') depth++
    else if ((ch === ')' || ch === ']') && --depth === 0) return i
  }
  return text.length
}

/** Keys ('.class', 'tag' or '[attribute') of which the element needs one, or undefined when any element may match. */
export function subjectKeys(selector: string): string[] | undefined {
  const keys: string[] = []
  let subject: string[] | undefined
  let generated = false
  const finish = () => {
    // A pseudo-element is never an element, so its rule can't match one.
    if (generated) return true
    if (!subject) return false
    keys.push(...subject)
    return true
  }
  for (let i = 0; i < selector.length; i++) {
    const ch = selector[i]
    if (ch === ',') {
      if (!finish()) return
      subject = undefined
      generated = false
    } else if (/[\s>+~]/.test(ch)) {
      // Only the last compound describes the element itself.
      if (/^[\s>+~]*[^\s>+~,]/.test(selector.slice(i))) subject = undefined
    } else if (ch === '[') {
      const name = ident.exec(selector.slice(i + 1))?.[0]
      if (name && !subject) subject = ['[' + unescape(name).toLowerCase()]
      i = closing(selector, i)
    } else if (ch === ':') {
      if (selector[i + 1] === ':') {
        generated = true
        i++
      }
      const name = ident.exec(selector.slice(i + 1))?.[0] ?? ''
      i += name.length
      if (name === 'root' && !generated) subject ??= ['html']
      if (selector[i + 1] !== '(') continue
      const end = closing(selector, i + 1)
      // Nesting expands '&' to ':is(parent)'.
      if ((name === 'is' || name === 'where') && !subject) subject = subjectKeys(selector.slice(i + 2, end))
      i = end
    } else {
      const name = ident.exec(selector.slice(ch === '.' ? i + 1 : i))?.[0]
      if (!name) {
        if (ch === '*') continue
        if (ch !== '#') return
        i += ident.exec(selector.slice(i + 1))?.[0].length ?? 0
        continue
      }
      // Prefer a class. It rejects far more elements than a tag.
      if (ch === '.') {
        subject = ['.' + unescape(name)]
        i += name.length
      } else {
        subject = [unescape(name).toLowerCase()]
        i += name.length - 1
      }
    }
  }
  return finish() ? keys : undefined
}

type RuleIndex = { keyed: Map<string, number[]>; rest: number[] }
const indexes = new WeakMap<MatchedStyle[], RuleIndex>()
function matching(el: Element, rules: MatchedStyle[]) {
  let index = indexes.get(rules)
  if (!index) {
    index = { keyed: new Map(), rest: [] }
    for (const [i, { fromSelector }] of rules.entries()) {
      const keys = subjectKeys(fromSelector)
      if (!keys) index.rest.push(i)
      else
        for (const key of new Set(keys)) {
          const list = index.keyed.get(key)
          if (list) list.push(i)
          else index.keyed.set(key, [i])
        }
    }
    indexes.set(rules, index)
  }
  const possible = new Set(index.rest)
  const keys = [
    el.localName.toLowerCase(),
    ...Array.from(el.classList, (name) => '.' + name),
    ...el.getAttributeNames().map((name) => '[' + name.toLowerCase()),
  ]
  for (const key of keys)
    for (const i of index.keyed.get(key) ?? []) possible.add(i)
  // Source order decides between equal rules, so restore it.
  return Array.from(possible)
    .sort((a, b) => a - b)
    .flatMap((i) => (matches(el, rules[i].fromSelector) ? [rules[i]] : []))
}

const inheritable = (style: CSSStyleDeclaration) =>
  /(?:^|;)\s*(?:all|color|font(?:-size|-family|-weight)?|line-height|letter-spacing|fill|stroke(?:-width)?)\s*:/i.test(
    style.cssText,
  )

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

// Compete shorthands against the longhands they reset, before attributing
// any token. A universal border-color cannot survive a winning border: ... .
const edgeWidths = ['border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width']
const edgeColors = ['border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color']
function paintKeys(name: string) {
  if (name === 'background') return [name, 'background-color']
  if (name === 'border') return [name, 'border-color', ...edgeColors, 'border-width', ...edgeWidths]
  if (name === 'border-width') return [name, ...edgeWidths]
  if (name === 'border-color') return [name, ...edgeColors]
  if (/^border-(top|right|bottom|left)$/.test(name)) return [name, name + '-color', name + '-width']
  if (name === 'outline') return [name, 'outline-color', 'outline-width']
  return [name]
}

// Follow a single var() expression, including nested fallbacks. Never
// project a gradient stop or another subexpression as a surface color.
function standaloneToken(raw: string, cs: CSSStyleDeclaration): string | undefined {
  if (!/^var\(/i.test(raw)) return
  let depth = 0
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === '(') depth++
    if (raw[i] === ')' && --depth === 0 && i !== raw.length - 1) return
  }
  while (raw) {
    const ref = /^var\(\s*(--[\w-]+)\s*(?:,\s*(.*))?\)$/i.exec(raw)
    if (!ref) return
    if (cs.getPropertyValue(ref[1]).trim()) return ref[1]
    raw = ref[2]?.trim()
  }
}

function paintExpression(property: string, raw: string, cs: CSSStyleDeclaration) {
  if (!raw.includes('var(')) return ''
  const slot = property.endsWith('-width') ? 'border-top-width' : 'color'
  const words = stripStrings(raw).trim().replace(/,\s+var\(/gi, ',var(').split(/\s+(?![^(]*\))/)
  const matching = words.filter(word => {
    const name = standaloneToken(word, cs)
    return name && CSS.supports(slot, cs.getPropertyValue(name))
  })
  return matching.length === 1 ? matching[0] : ''
}

// A defined variable can still be invalid for the consuming property.
// The browser then falls back to the inherited/initial value, even when
// var() contains a fallback. Do not badge that value with the invalid token.
function sourceTokens(property: string, raw: string, cs: CSSStyleDeclaration) {
  const name = standaloneToken(raw, cs)
  if (!name) return boundTokens(raw, cs)
  return CSS.supports(property, cs.getPropertyValue(name)) ? [name] : []
}

type Choice = { fromSelector: string; rawValue: string; name: string }
type Priority = { important: boolean; order: number; choices: Choice[] }

// A utility, its hover rule and a disabled rule may all match at once. Let
// the browser rank matching selector lists, :is(), :where() and source order.
// Only replay selectors tied in the same layer/priority. The short-lived
// sheet contains numeric IDs, never an author value or a visual property.
// No attributes, CSS rules or pseudo states of the inspected UI are changed.
let probeId = 0

// Matches this element alone. The path needs no attribute on the inspected UI.
function itself(el: Element) {
  let path = ''
  for (let node: Element | null = el; node; node = node.parentElement) {
    const index = Array.prototype.indexOf.call(node.parentNode?.children ?? [], node)
    const step = node === node.ownerDocument.documentElement ? ':root' : `:nth-child(${index + 1})`
    path = path ? `${step} > ${path}` : step
  }
  return `:where(${path})`
}

// `.a, .b:is(.c, .d)` has two selectors, not three.
export function splitSelectors(list: string) {
  const parts = []
  let from = 0
  for (let i = 0; i < list.length; i++) {
    if (list[i] === '\\') i++
    else if (list[i] === '(' || list[i] === '[') i = closing(list, i)
    else if (list[i] === ',') {
      parts.push(list.slice(from, i).trim())
      from = i + 1
    }
  }
  return [...parts, list.slice(from).trim()]
}

// A probe with a bare `.flex` restyles every match on the page, twice. That is
// most of the first click on a large table. Adding :where() narrows each
// selector to one element and leaves its specificity unchanged. A part that
// cannot take it ends in a pseudo-element, which never matches the element.
function narrow(list: string, target: string) {
  const parts = splitSelectors(list)
    .map(part => part + target)
    .filter(part => CSS.supports(`selector(${part})`))
  return parts.length ? parts.join(',') : list
}
type Probes = { sheet: CSSStyleSheet; names: Map<string, string> }
function resolveTies(el: Element, entries: Map<string, Priority>, batch?: Probes) {
  const ties = []
  for (const entry of entries.values()) {
    const { choices } = entry
    if (choices.length < 2 || choices.every(c => c.rawValue === choices[0].rawValue)) continue
    // Single-class utilities tie on specificity. Avoid a stylesheet change
    // for the very common .text-body + .leading-compact combination.
    if (choices.every(c => /^\.[\w-]+$/.test(c.fromSelector)))
      entry.choices = choices.slice(-1)
    else ties.push(entry)
  }
  const root = el.getRootNode()
  if (!ties.length || !(root instanceof Document || root instanceof ShadowRoot)) return
  let probe: CSSStyleSheet | undefined
  try {
    const sheet = batch?.sheet ?? (probe = new CSSStyleSheet())
    // Equal selector lists can share the same numeric probe. Always ask
    // the browser for the winner on this element, even during a recording.
    const target = batch ? '' : itself(el)
    const keys = ties.map(({ choices }) => {
      const list = JSON.stringify(choices.map(choice => choice.fromSelector))
      const seen = batch?.names.get(list)
      if (seen) return seen
      const key = '--ds-inspect-' + ++probeId
      for (const [id, choice] of choices.entries()) {
        const selector = target ? narrow(choice.fromSelector, target) : choice.fromSelector
        sheet.insertRule(selector + '{' + key + ':' + id + '}', sheet.cssRules.length)
      }
      batch?.names.set(list, key)
      return key
    })
    if (probe) root.adoptedStyleSheets.push(probe)
    const computed = getComputedStyle(el)
    for (const [index, group] of ties.entries()) {
      const id = computed.getPropertyValue(keys[index]).trim()
      if (/^\d+$/.test(id) && group.choices[Number(id)]) group.choices = [group.choices[Number(id)]]
    }
  } catch {
    // Unsupported selectors/sheets leave the value visible without a guessed token.
  } finally {
    const sheets = root.adoptedStyleSheets
    const index = probe && sheets ? sheets.indexOf(probe) : -1
    if (index >= 0) sheets.splice(index, 1)
  }
}

export function extractAllAuthorDecls(
  el: Element,
  rules = activeRules(el),
  batch?: Probes,
  only?: (style: CSSStyleDeclaration) => boolean,
): Map<string, AuthorDecl> {
  const map = new Map<string, AuthorDecl>()
  const priority = new Map<string, Priority>()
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
  const selected = matching(el, rules).filter(rule => !only || only(rule.style))
  if ('style' in el) selected.push({ fromSelector: 'inline', style: (el as HTMLElement).style, layer: Infinity })
  // Compete all against actual declarations in normal cascade order. It
  // does not apply to custom properties, direction or unicode-bidi.
  const reset = selected.some(({ style }) => style.getPropertyValue('all'))
    ? new Set([
        ...map.keys(),
        ...selected.flatMap(({ style }) => propertyNames(style).flatMap(paintKeys))
          .filter(name => !name.startsWith('--') && name !== 'direction' && name !== 'unicode-bidi'),
      ])
    : null
  for (const { fromSelector, style, layer } of selected) {
    for (const name of propertyNames(style)) {
      const rawValue = style.getPropertyValue(name).trim()
      if (!rawValue) continue
      const important = style.getPropertyPriority(name) === 'important'
      const order = fromSelector === 'inline' ? Infinity : important ? -layer : layer
      const choice = { fromSelector, rawValue, name }
      for (const property of name === 'all' && reset ? reset : paintKeys(name)) {
        const prev = priority.get(property)
        if (prev && (prev.important !== important ? prev.important : prev.order > order)) continue
        if (prev && prev.important === important && prev.order === order && fromSelector !== 'inline')
          prev.choices.push(choice)
        else priority.set(property, { important, order, choices: [choice] })
      }
    }
  }
  resolveTies(el, priority, batch)
  for (const [property, { choices, important, order }] of priority) {
    const winner = choices[choices.length - 1]
    const projectedFrom = winner.name === property ? undefined : winner.name
    const ambiguous = choices.some(c => c.rawValue !== winner.rawValue)
    const rawValue = projectedFrom && projectedFrom !== 'all'
      ? paintExpression(property, winner.rawValue, cs)
      : winner.rawValue
    const tokens = !ambiguous && /var\(/i.test(rawValue) ? sourceTokens(property, rawValue, cs) : []
    map.set(property, {
      property, rawValue, fromSelector: winner.fromSelector, tokens, ambiguous, projectedFrom,
      priority: { important, order },
    })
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

// A shadow can be drawn by a ::before on the same box instead of by the element
// (base.css `elevation-200-apart`). On screen it is still the element's shadow.
export function apartShadow(el: Element): string | undefined {
  const { content, position, inset, opacity, boxShadow } = getComputedStyle(el, '::before')
  if (content !== 'none' && opacity !== '0' && /^(absolute|fixed)$/.test(position) && inset === '0px' && boxShadow !== 'none') return boxShadow
}

// Name its token from the rule that draws it, only when the element turned its own shadow off,
// or draws that same shadow itself for now (while the overlay opens or closes).
function apartShadowVar(el: Element, rules: MatchedStyle[], decls: Map<string, AuthorDecl>): SourceVar | undefined {
  const resolved = decls.has('box-shadow') && apartShadow(el)
  if (!resolved || !['none', resolved].includes(getComputedStyle(el).boxShadow)) return
  const drawn = rules
    .filter(({ fromSelector, style }) =>
      style.getPropertyValue('box-shadow') &&
      splitSelectors(fromSelector).some(part => part.endsWith('::before') && matches(el, part.slice(0, -8))))
    .reduce<MatchedStyle | undefined>((last, rule) => (last && last.layer > rule.layer ? last : rule), undefined)
  const rawValue = drawn?.style.getPropertyValue('box-shadow').trim() ?? ''
  const tokens = boundTokens(rawValue, getComputedStyle(el))
  return tokens.length ? { property: 'box-shadow', rawValue, tokens, resolved } : undefined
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

// A recording reads many nodes in one synchronous pass. Share the rule list
// and inherited declarations only within that pass, never between live picks.
export function recordSources(elements: Element[]) {
  const rules = activeRules(document.documentElement)
  const parents = new Map<Element, Map<string, AuthorDecl>>()
  const batch: Probes = { sheet: new CSSStyleSheet(), names: new Map() }
  document.adoptedStyleSheets.push(batch.sheet)
  try {
    return elements.map(el => readSources(el, rules, parents, batch))
  } finally {
    const sheets = document.adoptedStyleSheets
    const index = sheets.indexOf(batch.sheet)
    if (index >= 0) sheets.splice(index, 1)
  }
}

export function readSources(
  el: Element,
  rules = activeRules(el),
  parents?: Map<Element, Map<string, AuthorDecl>>,
  batch?: Probes,
) {
  const decls = extractAllAuthorDecls(el, rules, batch)
  const vars = extractSourceVars(el, decls)
  const shadow = apartShadowVar(el, rules, decls)
  if (shadow) vars.set('box-shadow', shadow)
  const cs = getComputedStyle(el)
  const pending = new Set(
    inherited.filter(k => !vars.has(k) && (!/^(fill|stroke)/.test(k) || el instanceof SVGElement)),
  )
  // Match only inherited declarations when walking ancestor layers.
  let here = el
  let local = decls
  let levels = 0
  // Body supplies the DS text defaults, including for portalled content.
  // Walk only inside this document. A currentColor paint is resolved at the
  // consuming element even when the paint declaration is inherited.
  const paints = new Set<string>()
  while (pending.size) {
    for (const key of ['fill', 'stroke']) {
      const paint = local.get(key)
      if (pending.has(key) && paint && !paint.ambiguous && /^currentcolor$/i.test(paint.rawValue)) {
        paints.add(key)
        pending.delete(key)
      }
    }
    if (!here.parentElement) break
    const parent = here.parentElement
    const pc = getComputedStyle(parent)
    const native = here.matches('input,select,textarea,button,option,a[href],summary')
    for (const k of pending) {
      // Shorthands and UA control styles may reset an otherwise inherited value.
      const direct = local.get(k)
      const all = local.get('all')
      const font = k.startsWith('font-') || k === 'line-height' ? local.get('font') : undefined
      const selfColor = k === 'color' && direct && !direct.ambiguous && /^currentcolor$/i.test(direct.rawValue)
      if (
        (!inherits(direct) && !selfColor) ||
        (!direct && !inherits(all)) ||
        !inherits(font) ||
        (native && !direct && !all && !font) ||
        cs.getPropertyValue(k) !== pc.getPropertyValue(k)
      )
        pending.delete(k)
    }
    if (!pending.size) break
    here = parent
    levels++
    const cached = parents?.get(here)
    local = cached ?? extractAllAuthorDecls(here, rules, batch, inheritable)
    parents?.set(here, local)
    for (const k of pending) {
      const d = local.get(k)
      if (
        !d ||
        !d.tokens.length ||
        d.ambiguous ||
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
  const color = vars.get('color')
  if (color) {
    for (const property of paints) {
      const resolved = cs.getPropertyValue(property).trim()
      if (resolved === color.resolved) vars.set(property, { ...color, property, resolved })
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
  const relevant = rules.filter(
    rule => rule.style.getPropertyValue('all') || keys.some(key => rule.style.getPropertyValue(key)),
  )
  return targets.filter(el => {
    const decls = extractAllAuthorDecls(el, relevant)
    for (const decl of decls.values()) {
      if (!decl.projectedFrom && !decl.property.startsWith('--') && decl.tokens.includes(name)) return true
    }
    return apartShadowVar(el, relevant, decls)?.tokens.includes(name) ?? false
  })
}
