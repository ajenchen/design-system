/** @jsxRuntime classic */
// classic JSX 的理由見 manager.tsx 檔頭。
import React from 'react'
import { addons } from 'storybook/manager-api'
import { Button, Loader } from 'storybook/internal/components'
import { useTheme } from 'storybook/theming'

const settled = ['storyFinished', 'storyErrored', 'storyThrewException', 'storyMissing', 'configError']
const typed = ['keydown', 'keyup', 'beforeinput'] as const

/** Storybook's own spinner ends with the first paint. A state opened from the
 * canvas still has to be reached by clicking and typing, and a click of the
 * reader in between can end up somewhere else. Keep the same spinner until
 * Storybook reports the end. It lies on the frame, never inside the example. */
export function Opening({ children }: { children?: React.ReactNode }) {
  const [stage, setStage] = React.useState<'opening' | 'slow' | 'failed' | 'done'>('opening')
  const theme = useTheme()
  React.useEffect(() => {
    const channel = addons.getChannel()
    let timers: number[] = []
    let keys = new AbortController()
    const rest = () => {
      timers.forEach(clearTimeout)
      keys.abort()
    }
    const wait = () => {
      rest()
      setStage('opening')
      timers = [
        window.setTimeout(() => setStage('slow'), 6000),
        // Until the example's own code runs, nothing else can notice a file
        // that never arrives. Storybook would keep its spinner forever.
        window.setTimeout(() => setStage('failed'), 20000),
      ]
    }
    const phase = ({ newPhase }: { newPhase: string }) => {
      // From here on the steps carry their own limits.
      if (newPhase === 'loading') clearTimeout(timers[1])
      if (newPhase !== 'playing') return
      // Steps put the focus into the example. Keys that the reader presses
      // meanwhile would land there. The steps' own keys are not trusted ones.
      keys = new AbortController()
      const frame = document.getElementById('storybook-preview-iframe') as HTMLIFrameElement | null
      for (const name of typed)
        frame?.contentWindow?.addEventListener(
          name,
          (event) => {
            if (!event.isTrusted) return
            const { ctrlKey, metaKey, altKey } = event as KeyboardEvent
            if (ctrlKey || metaKey || altKey) return
            event.preventDefault()
            event.stopImmediatePropagation()
          },
          { capture: true, signal: keys.signal },
        )
    }
    let failed = false
    const missed = () => {
      failed = true
    }
    const end = () => {
      rest()
      setStage(failed ? 'failed' : 'done')
      failed = false
    }
    wait()
    channel.on('forceRemount', wait)
    channel.on('storyRenderPhaseChanged', phase)
    // Storybook shows its own message for every other error.
    channel.on('playFunctionThrewException', missed)
    for (const name of settled) channel.on(name, end)
    return () => {
      rest()
      channel.off('forceRemount', wait)
      channel.off('storyRenderPhaseChanged', phase)
      channel.off('playFunctionThrewException', missed)
      for (const name of settled) channel.off(name, end)
    }
  }, [])
  return (
    <>
      {children}
      {stage !== 'done' && (
        <div
          data-ds-opening={stage}
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 10,
            display: 'grid',
            placeContent: 'center',
            justifyItems: 'center',
            gap: 12,
            background: theme.background.content,
            color: theme.color.defaultText,
            fontSize: theme.typography.size.s2,
            cursor: stage === 'failed' ? 'default' : 'progress',
          }}
        >
          {stage === 'failed' ? (
            <>
              <span role="alert">沒有開到這個畫面，可能是網路中斷或網站剛更新。</span>
              <Button ariaLabel={false} onClick={() => window.location.reload()}>
                重新開啟
              </Button>
            </>
          ) : (
            <>
              <Loader />
              <span style={{ paddingTop: 88 }}>
                {stage === 'slow' ? '載入較久，仍在開啟…' : '正在開啟這個畫面…'}
              </span>
            </>
          )}
        </div>
      )}
    </>
  )
}
