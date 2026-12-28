import type { API } from 'storybook/manager-api'
import { EVENTS, PANEL_ID, type DevmodeMode, type InspectPayload, type PickMode } from './constants'

type Snapshot = {
  mode: DevmodeMode
  pickMode: PickMode
  payload: InspectPayload | null
  status: string
  selection: number
}

// The manager outlives individual tabs. Keep the latest result even when
// React has not yet mounted the panel that this selection just opened.
export function inspectionState(api: API) {
  const empty = { payload: null, status: '' }
  let state: Snapshot = { ...empty, mode: 'off', pickMode: 'component', selection: 0 }
  const listeners = new Set<() => void>()
  // One pick sends its mode, a loading status and its result back to back.
  // Give the result a moment to arrive, so the panel draws once, not per message.
  let waiting = 0
  function notify() {
    window.clearTimeout(waiting)
    waiting = 0
    listeners.forEach(fn => fn())
  }
  function update(patch: Partial<Snapshot>, soon = false) {
    state = { ...state, ...patch }
    if (!soon) notify()
    else waiting ||= window.setTimeout(notify, 30)
  }
  function reveal() {
    if (!api.getIsPanelShown()) api.togglePanel(true)
    if (api.getSelectedPanel() !== PANEL_ID) api.setSelectedPanel(PANEL_ID)
  }
  api.on(EVENTS.TOGGLE, (mode: DevmodeMode) => {
    if (mode === state.mode) return
    if (mode !== 'off' && state.mode === 'off') reveal()
    update(mode === 'off' ? { ...empty, mode, pickMode: 'component' } : { mode }, mode !== 'off')
  })
  // Hover, resize and distance updates also emit INSPECT. Only an explicit
  // selection should bring the panel back or reset the reader's scroll.
  api.on(EVENTS.REVEAL, (status?: string) => {
    if (state.mode === 'off') return
    // Storybook calls it fullscreen when neither the sidebar nor the panel is open.
    // Leaving that would also bring back a sidebar the reader closed.
    reveal()
    // Storybook 10 keeps its mobile drawer outside the desktop layout API.
    // Use the actual, closed drawer control only after a deliberate selection.
    document.querySelector<HTMLButtonElement>(
      'button[aria-label="Open addon panel"][aria-expanded="false"]',
    )?.click()
    update({ ...empty, selection: state.selection + 1, status: status ?? '' }, true)
  })
  api.on(EVENTS.INSPECT, (payload: InspectPayload) => {
    if (state.mode !== 'off') update({ payload, status: '' })
  })
  api.on(EVENTS.PICK_MODE, (pickMode: PickMode) => update({ pickMode }))
  api.on(EVENTS.CLEAR, () => update(empty))
  // A pin belongs to one preview document. An iframe reload replaces both
  // the nodes and its channel listeners while leaving the toolbar mounted.
  // Replay the inspection settings only after that preview is ready.
  function resetPreview() {
    if (state.mode === 'off') return
    // Also release the previous pin on a story switch within the same document.
    api.emit(EVENTS.CLEAR)
    if (api.getUrlState().viewMode !== 'story') {
      // Docs have no inspection toolbar. Never intercept their links.
      api.emit(EVENTS.TOGGLE, 'off')
      return
    }
    api.emit(EVENTS.TOGGLE, 'live')
    api.emit(EVENTS.PICK_MODE, state.pickMode)
  }
  api.on('storyChanged', resetPreview)
  api.on('previewInitialized', resetPreview)
  return {
    subscribe(fn: () => void) {
      listeners.add(fn)
      return () => { listeners.delete(fn) }
    },
    read: () => state,
    mode: () => state.mode,
    emit: (name: string, value?: unknown) => api.emit(name, value),
  }
}
export type InspectionState = ReturnType<typeof inspectionState>
