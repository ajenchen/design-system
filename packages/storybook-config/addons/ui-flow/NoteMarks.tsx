import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Info } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@qijenchen/design-system'
import { NoteText } from '../ds-devmode/NoteText'
import { notePlain } from '../ds-devmode/utils/note-text'
import { actions, type Visit } from './inspect'
import { noteWidth, type NotePlace } from './notes'
import { pinned } from './viewport'

// The canvas handles clicks itself while Dev Mode is on.
function press(run: () => void, anchor?: { current: HTMLElement | null }) {
  return {
    type: 'button' as const,
    onClick: run,
    ref: (el: HTMLButtonElement | null) => {
      if (anchor) anchor.current = el
      if (el) actions.set(el, run)
    },
  }
}

// While the canvas moves, marks pass under a pointer that is not asking for
// anything. Hints show only on a still canvas, and return to a mark that is
// still under the pointer when it stops.
function useHint(anchor: { current: HTMLElement | null }) {
  const [open, setOpen] = useState(false)
  const pane = () => anchor.current?.closest<HTMLElement>('.uf-scroll')
  useEffect(() => {
    if (!open) return
    const canvas = pane()
    const resume = () => anchor.current?.matches(':hover, :focus-visible') && setOpen(true)
    const close = () => {
      setOpen(false)
      canvas?.addEventListener('uf-viewend', resume, { once: true })
    }
    canvas?.addEventListener('uf-viewchange', close, { once: true })
    return () => canvas?.removeEventListener('uf-viewchange', close)
  }, [open])
  return [open, (on: boolean) => setOpen(on && !pane()?.dataset.animating)] as const
}

/** What a whole screen is for. A tap toggles it where there is no hover. */
export function ScreenInfo({ title, detail }: { title: string; detail: string }) {
  const anchor = useRef<HTMLElement | null>(null)
  const [open, setOpen] = useHint(anchor)
  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger asChild>
        <button {...press(() => setOpen(!open), anchor)} className="uf-info" aria-label={'畫面說明，' + title}>
          <Info size={14} aria-hidden />
        </button>
      </TooltipTrigger>
      <TooltipContent>{detail}</TooltipContent>
    </Tooltip>
  )
}

type Props = {
  screen: string
  note: NonNullable<Visit['notes']>[number]
  place: NotePlace
  /** The camera scale at which the text unfolds. */
  zoom?: number
  read: (origin: HTMLElement) => void
}
/** A number beside the element. Once the canvas is large enough, the text unfolds
 * outside the frame. While all of it is in view, it carries the number and only
 * a point stays at the element. */
export function NoteMark({ screen, note: { number, text }, place, zoom = 1, read }: Props) {
  const { side, at, px, py, card, badge, beside } = place
  const moved = beside.outside ? '' : undefined
  const pin = useRef<HTMLElement | null>(null)
  const [hint, setHint] = useHint(pin)
  const plain = notePlain(text)
  const open = () => read(pin.current!)
  return (
    <div className="uf-note" data-at={at} data-badge={badge.at} data-beside={beside.at} data-moved={moved} data-note={place.index + 1}>
      {card && (
        <svg aria-hidden>
          <path d={card.inside} data-halo="" />
          <path d={card.inside} data-inside="" />
          <path d={card.outside} />
          {beside.outside && (
            <>
              <path d={beside.inside} data-halo="" data-moved="" />
              <path d={beside.inside} data-inside="" data-moved="" />
              <path d={beside.outside} data-moved="" />
            </>
          )}
        </svg>
      )}
      <Tooltip open={hint} onOpenChange={setHint}>
        <TooltipTrigger asChild>
          <button
            {...press(open, pin)}
            className="uf-pin"
            aria-label={'備註 ' + number + '，' + screen + '，' + plain}
            style={
              {
                ...pinned(px, py),
                '--badge-x': badge.x + 'px',
                '--badge-y': badge.y + 'px',
                '--badge-skip': badge.skip,
                '--beside-x': beside.x + 'px',
                '--beside-y': beside.y + 'px',
                '--beside-skip': beside.skip,
              } as CSSProperties
            }
          >
            <span className="uf-number">{number}</span>
          </button>
        </TooltipTrigger>
        <TooltipContent className="uf-note-tip">{plain}</TooltipContent>
      </Tooltip>
      {card && (
        // The mark already carries the full text for keyboards and screen readers.
        <div
          className="uf-card"
          aria-hidden
          onClick={(e) => {
            if (!(e.target as Element).closest('a')) open()
          }}
          ref={(el) => {
            if (el) actions.set(el, open)
          }}
          style={{
            ...pinned(side === 'left' ? card.x - noteWidth : card.x, card.cy - (card.cy - card.y) * zoom),
            width: noteWidth,
            transformOrigin: (side === 'left' ? noteWidth : 0) + 'px ' + (card.cy - card.y) * zoom + 'px',
          }}
        >
          <b className="uf-number">{number}</b>
          <div>
            <NoteText text={text} tabIndex={-1} />
          </div>
        </div>
      )}
    </div>
  )
}
