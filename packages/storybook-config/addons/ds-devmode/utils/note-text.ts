export type Inline = { text: string; href?: string }
export type Block = { kind: 'p' | 'ul' | 'ol'; items: Inline[][] }

/** Links a note may open: a secure page, or another story in the same Storybook. */
export const noteLink = (href: string) => /^(https:\/\/[^\s]+|\?path=\/(story|docs)\/[^\s]+)$/.test(href)

const link = /\[([^\]\n]+)\]\(([^)\s]+)\)/g
function inline(line: string): Inline[] {
  const out: Inline[] = []
  let from = 0
  for (const match of line.matchAll(link)) {
    if (!noteLink(match[2])) continue
    if (match.index > from) out.push({ text: line.slice(from, match.index) })
    out.push({ text: match[1], href: match[2] })
    from = match.index + match[0].length
  }
  if (from < line.length) out.push({ text: line.slice(from) })
  return out
}

/** Paragraphs, "- " and "1. " lists, and [text](link). Everything else stays literal text. */
export function noteBlocks(text: string): Block[] {
  const out: Block[] = []
  for (const line of text.split('\n').map((l) => l.trim())) {
    if (!line) continue
    const [, mark, rest] = /^(-|\d+\.)\s+(.*)$/.exec(line) ?? []
    const kind = !mark ? 'p' : mark === '-' ? 'ul' : 'ol'
    const last = out.at(-1)
    if (last && kind !== 'p' && last.kind === kind) last.items.push(inline(rest))
    else out.push({ kind, items: [inline(mark ? rest : line)] })
  }
  return out
}

/** The same note without marks, for tooltips and accessible names. */
export const notePlain = (text: string) =>
  noteBlocks(text)
    .flatMap(({ kind, items }) =>
      items.map((item, i) => (kind === 'ol' ? i + 1 + '. ' : '') + item.map((part) => part.text).join('')),
    )
    .join('\n')
