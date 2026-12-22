import { useRef, useState, type CSSProperties } from 'react'
import { Info } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@qijenchen/design-system'
import { NoteText } from '../ds-devmode/NoteText'
import { notePlain } from '../ds-devmode/utils/note-text'
import { actions, type Visit } from './inspect'
import { noteWidth, type NotePlace } from './notes'
import { pinned } from './viewport'

// The canvas handles clicks itself while Dev Mode is on.
function press(run: () => void) {
  return {
    type: 'button' as const,
    onClick: run,
    ref: (el: HTMLButtonElement | null) => {
      if (el) actions.set(el, run)
    },
  }
}

/** What a whole screen is for. A tap toggles it where there is no hover. */
export function ScreenInfo({ title, detail }: { title: string; detail: string }) {
  const [open, setOpen] = useState(false)
  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger asChild>
        <button {...press(() => setOpen((on) => !on))} className="uf-info" aria-label={'畫面說明，' + title}>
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
/** A number beside the element. Once the canvas is large enough, it leads the
 * text outside the frame and leaves a point at the element. */
export function NoteMark({ screen, note: { number, text }, place, zoom = 1, read }: Props) {
  const { side, at, px, py, card, badge } = place
  const pin = useRef<HTMLDivElement>(null)
  const plain = notePlain(text)
  const open = () => read(pin.current!.querySelector('button')!)
  return (
    <div className="uf-note" ref={pin} data-at={at} data-badge={badge.at} data-note={place.index + 1}>
      {card && (
        <svg aria-hidden>
          <path d={card.inside} data-halo="" />
          <path d={card.inside} data-inside="" />
          <path d={card.outside} />
        </svg>
      )}
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            {...press(open)}
            className="uf-pin"
            aria-label={'備註 ' + number + '，' + screen + '，' + plain}
            style={{ ...pinned(px, py), '--badge-x': badge.x + 'px', '--badge-y': badge.y + 'px', '--skip': badge.skip } as CSSProperties}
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
