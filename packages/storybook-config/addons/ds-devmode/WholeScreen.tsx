/** @jsxRuntime classic */
// classic JSX 的理由見 manager.tsx 檔頭。
import React from 'react'

// The canvas takes its pictures in a window of this size (ui-flow-tools/shots.mjs).
// The steps of a flow were written for what is visible there.
const screen = { width: 1440, height: 900 }
// Below this width the design system no longer puts the menu (240) beside the
// main area (600), and the product's own bar (40) needs its place too. Steps
// that start in the menu then find nothing to press (app-shell.spec.md).
const narrow = 880

/** The design system is made for desktop windows, also when a phone shows them.
 * Lay the example out like on the canvas and make it small as a whole, the way
 * Storybook's own zoom does. A wider window stays exactly as Storybook has it. */
export function WholeScreen({ children }: { children?: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null)
  const [fit, setFit] = React.useState<{ scale: number; left: number }>()
  // Before the frame loads, or the product would first start in the narrow one.
  React.useLayoutEffect(() => {
    const pane = ref.current?.parentElement
    if (!pane) return
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = pane
      if (!width || !height) return
      const scale = Math.min(width / screen.width, height / screen.height)
      setFit(width < narrow ? { scale, left: (width - screen.width * scale) / 2 } : undefined)
    }
    measure()
    const seen = new ResizeObserver(measure)
    seen.observe(pane)
    return () => seen.disconnect()
  }, [])
  return (
    <div
      ref={ref}
      style={
        fit
          ? {
              position: 'absolute',
              top: 0,
              left: fit.left,
              ...screen,
              display: 'grid',
              gridTemplate: '100% / 100%',
              transform: `scale(${fit.scale})`,
              transformOrigin: 'top left',
            }
          : { display: 'contents' }
      }
    >
      {children}
    </div>
  )
}
