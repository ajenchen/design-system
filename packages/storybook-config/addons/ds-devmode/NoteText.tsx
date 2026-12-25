/** @jsxRuntime classic */
// The panel renders this too, and must use the manager's React instance.
import React from 'react'
import { noteBlocks, type Inline } from './utils/note-text'

/** Links open beside the canvas, never instead of it. */
export function NoteText({ text, tabIndex }: { text: string; tabIndex?: number }) {
  const parts = (items: Inline[]) =>
    items.map(({ text, href }, i) =>
      href ? (
        <a key={i} href={href.startsWith('?') ? './' + href : href} target="_blank" rel="noopener noreferrer" tabIndex={tabIndex}>
          {text}
        </a>
      ) : (
        text
      ),
    )
  return noteBlocks(text).map(({ kind, items }, i) =>
    kind === 'p' ? (
      <p key={i}>{parts(items[0])}</p>
    ) : kind === 'ul' ? (
      <ul key={i}>
        {items.map((item, k) => (
          <li key={k}>{parts(item)}</li>
        ))}
      </ul>
    ) : (
      <ol key={i}>
        {items.map((item, k) => (
          <li key={k}>{parts(item)}</li>
        ))}
      </ol>
    ),
  )
}
