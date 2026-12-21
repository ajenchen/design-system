import type { InspectPayload } from '../constants'
import { measureElement } from './dom-geometry'
import { extractComputed } from './computed-style'
import { readSources } from './token-reverse-lookup'

// The recorded frame and the live inspector must use the same geometry,
// cascade and token provenance. Diagnostics remain local to the live DOM.
export function measureSpec(el: Element, sources = readSources(el)): InspectPayload {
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

  return { ...geom, computed: merged, tokenUsage, autoLayout }
}
