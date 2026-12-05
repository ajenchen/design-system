// Brand pieces drawn on top of the real UI. Everything else on screen is a captured frame of the product:
// never redraw product UI here (the owner rejected a redrawn UI on sight; see references/quality-bar.md).
import type { CSSProperties, ReactNode } from 'react'

/** Placeholder mark of the built-in example story (the fictional "Acme"): a rounded-square ring in the example's
 *  accent gradient. It is not any product's logo; a product film sets its story's brand.logo to the product's own logo file
 *  (cap/out/brand/…, references/edit.md) and its colours to brand.accent. */
export function Logo({ size = 28, id = 'lg' }: { size?: number; id?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" style={{ display: 'block' }}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#1d4ed8" />
        </linearGradient>
      </defs>
      <path
        d="M11 4 H21 A7 7 0 0 1 28 11 V21 A7 7 0 0 1 21 28 H11 A7 7 0 0 1 4 21 V11 A7 7 0 0 1 11 4 Z M13 10 A3 3 0 0 0 10 13 V19 A3 3 0 0 0 13 22 H19 A3 3 0 0 0 22 19 V13 A3 3 0 0 0 19 10 Z"
        fill={`url(#${id})`}
        fillRule="evenodd"
      />
    </svg>
  )
}

// colours always come from the caller (the film's style or its story's brand): the engine has no look of its own
export function GradientText({ children, from, to, style }: { children: ReactNode; from: string; to: string; style?: CSSProperties }) {
  return (
    <span
      style={{
        backgroundImage: `linear-gradient(100deg, ${from} 0%, ${to} 100%)`,
        WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', ...style,
      }}
    >
      {children}
    </span>
  )
}
