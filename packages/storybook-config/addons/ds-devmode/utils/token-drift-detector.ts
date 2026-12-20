import { buildTokenMap, directTokenReferences } from './token-reverse-lookup'

const DRIFT_PREFIX_DENYLIST = ['--tw-', '--storybook-', '--sb-', '--ds-devmode-', '--radix-', '--reach-']

interface DriftCandidate {
  property: string
  rawValue: string
  matchedTokens: string[]
  severity: 'high' | 'medium'
}

function isAllowedToken(name: string): boolean {
  return name.startsWith('--') && !DRIFT_PREFIX_DENYLIST.some(p => name.startsWith(p))
}

/** Same-value candidates for authored literals, not evidence of a token binding.
 * Read custom properties at this element so theme/density changes are immediate.
 */
export function detectDrift(el: Element, authorDecls: Map<string, string>): DriftCandidate[] {
  const candidates: DriftCandidate[] = []
  const { byResolved } = buildTokenMap(el)
  for (const [property, rawValue] of authorDecls) {
    const value = rawValue.trim().toLowerCase()
    if (property.startsWith('--') || /var\(/i.test(value)) continue
    if (
      !value ||
      /^(auto|inherit|initial|unset|normal|none|transparent|currentcolor|0(?:px|em|rem|%)?)$/.test(value)
    )
      continue
    const matchedTokens = byResolved.get(value)?.filter(isAllowedToken)
    if (!matchedTokens?.length) continue
    candidates.push({
      property,
      rawValue,
      matchedTokens,
      severity: matchedTokens.length === 1 ? 'high' : 'medium',
    })
  }
  return candidates
}

/** Search readable declarations for explicit references. Equal resolved values
 * (or an unused fallback in the same var()) do not count as references.
 */
export function findElementsUsingToken(tokenName: string, anchor?: Element | null): Element[] {
  if (!isAllowedToken(tokenName)) return []
  const root = document.body
  if (!root) return []
  const story = document.getElementById('storybook-root')
  const candidates = new Set<Element>()
  // Include the source of the current selection even inside a portal or
  // after hundreds of table rows. Never scan the inspector's own labels.
  for (let el = anchor; el && el !== root && el !== story && candidates.size < 500; el = el.parentElement) {
    candidates.add(el)
  }
  for (const child of Array.from(root.children)) {
    if (
      child.matches(
        '#__ds_devmode_overlay__,#storybook-docs,script,style,link,.sb-preparing-story,.sb-preparing-docs,.sb-errordisplay,.sb-nopreview',
      )
    )
      continue
    if (candidates.size >= 500) break
    if (child !== story && !child.getClientRects().length && getComputedStyle(child).display === 'none') continue
    if (child !== story) candidates.add(child)
    const walker = document.createTreeWalker(child, NodeFilter.SHOW_ELEMENT)
    while (candidates.size < 500 && walker.nextNode()) candidates.add(walker.currentNode as Element)
  }
  return directTokenReferences(root, Array.from(candidates), tokenName)
}

declare global {
  interface Window {
    __ds_devmode_drift?: (el: Element, authorDecls: Map<string, string>) => DriftCandidate[]
    __ds_devmode_hotmap?: (tokenName: string, anchor?: Element | null) => Element[]
  }
}

export function installDriftGlobal(): void {
  if (typeof window === 'undefined') return
  window.__ds_devmode_drift = detectDrift
  window.__ds_devmode_hotmap = findElementsUsingToken
}
