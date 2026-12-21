import { measureSpacing } from '../ds-devmode/utils/spacing'
import { measureSpec } from '../ds-devmode/utils/spec'
import { hasLayer, label, pick } from '../ds-devmode/utils/layers'
import { recordSources } from '../ds-devmode/utils/token-reverse-lookup'
import { hitRegions } from './hits'

// Never ship selectors, author rules, CSS resource URLs or arbitrary attributes.
// These are the display properties already whitelisted by extractComputed.
function safe(value: string) {
  return !/url\s*\(|image-set\s*\(|attr\s*\(|\/\*|[\\{};:]|[\r\n]/i.test(value)
}

export function capture() {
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
  // Include the same nearest controls as live picking, even when all their
  // pixels belong to descendants. Array iteration visits newly added hosts.
  const hosts: number[] = []
  for (const el of elements) hosts.push(index(pick(el, 'component')))
  const sources = recordSources(elements)
  const nodes = elements.map((el, i) => {
    const spec = measureSpec(el, sources[i])
    // Only the live DOM identifies the layout parent and visible neighbours.
    // Persist numeric guides, never selectors or additional DOM attributes.
    spec.guides = measureSpacing(el, null).guides
    spec.id = spec.className = ''
    spec.recorded = label(el, spec.tag, true)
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
