import { measureSpec } from '../ds-devmode/utils/spec'
import { hasLayer, label, pick } from '../ds-devmode/utils/layers'
import { componentOf, componentsFailed, loadComponents } from '../ds-devmode/utils/component'
import { recordSources } from '../ds-devmode/utils/token-reverse-lookup'
import { measureSpacing } from '../ds-devmode/utils/spacing'
import { hitRegions } from './hits'

// Never ship selectors, author rules, CSS resource URLs or arbitrary attributes.
// These are the display properties already whitelisted by extractComputed.
function safe(value: string) {
  return !/url\s*\(|image-set\s*\(|attr\s*\(|\/\*|[\\{};:]|[\r\n]/i.test(value)
}

export async function capture() {
  await loadComponents()
  // A saved frame outlives this page. Do not store it without its names.
  if (componentsFailed()) throw Error('設計系統元件名稱讀取失敗，未能取景')
  const ids = new Map<Element, number>()
  const elements: Element[] = []
  const index = (el: Element) => {
    const seen = ids.get(el)
    if (seen !== undefined) return seen
    if (!hasLayer(el)) return -1
    const id = elements.push(el) - 1
    ids.set(el, id)
    return id
  }
  const hits = hitRegions(index)
  if (!hits.length) return { hits, nodes: [] }
  // A wrapper may be fully covered by a child. Keep its place in the
  // document tree even if no pointer can hit its own background.
  for (const el of elements) {
    index(pick(el, 'component'))
    if (el.parentElement) index(el.parentElement)
  }
  // Hit regions are discovered by paint geometry, not by sibling order.
  const original = elements.slice()
  elements.sort((a, b) =>
    a === b ? 0 : a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  )
  elements.forEach((el, i) => ids.set(el, i))
  for (const hit of hits) hit[4] = ids.get(original[hit[4]])!
  const hosts = elements.map((el) => ids.get(pick(el, 'component')) ?? ids.get(el)!)
  const sources = recordSources(elements)
  const nodes = elements.map((el, i) => {
    const spec = measureSpec(el, sources[i])
    // Only the live DOM knows which wrappers have layout and which
    // adjacent controls are visible. Save those four distances at capture.
    spec.guides = measureSpacing(el, null).guides
    spec.id = spec.className = ''
    spec.recorded = label(el, spec.tag, true)
    Object.assign(spec, componentOf(el, elements[hosts[i]]))
    for (const [property, value] of Object.entries(spec.computed))
      if (!safe(value)) delete spec.computed[property]
    spec.tokenUsage = spec.tokenUsage.filter((t) => safe(t.raw) && safe(t.resolved))
    // Record ancestry by index only. Rectangles cannot distinguish a
    // nested label from a separate control that happens to overlap it.
    let parent = el.parentElement
    while (parent && !ids.has(parent)) parent = parent.parentElement
    return { host: hosts[i], parent: parent ? ids.get(parent) : undefined, spec }
  })
  return { hits, nodes }
}
