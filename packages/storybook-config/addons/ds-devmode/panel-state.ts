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
  function update(patch: Partial<Snapshot>) {
    state = { ...state, ...patch }
    listeners.forEach(fn => fn())
  }
  function reveal() {
    if (!api.getIsPanelShown()) api.togglePanel(true)
    if (api.getSelectedPanel() !== PANEL_ID) api.setSelectedPanel(PANEL_ID)
  }
  api.on(EVENTS.TOGGLE, (mode: DevmodeMode) => {
    if (mode === state.mode) return
    if (mode !== 'off' && state.mode === 'off') reveal()
    update(mode === 'off' ? { ...empty, mode, pickMode: 'component' } : { mode })
  })
  // Hover, resize and distance updates also emit INSPECT. Only an explicit
  // selection should bring the panel back or reset the reader's scroll.
  api.on(EVENTS.REVEAL, (status?: string) => {
    if (state.mode === 'off') return
    if (api.getIsFullscreen()) api.toggleFullscreen(false)
    reveal()
    // Storybook 10 keeps its mobile drawer outside the desktop layout API.
    // Use the actual, closed drawer control only after a deliberate selection.
    document.querySelector<HTMLButtonElement>(
      'button[aria-label="Open addon panel"][aria-expanded="false"]',
    )?.click()
    update({ ...empty, selection: state.selection + 1, status: status ?? '' })
  })
  api.on(EVENTS.INSPECT, (payload: InspectPayload) => {
    if (state.mode !== 'off') update({ payload, status: '' })
  })
  api.on(EVENTS.PICK_MODE, (pickMode: PickMode) => update({ pickMode }))
  api.on(EVENTS.CLEAR, () => update(empty))
  api.on('storyChanged', () => update(empty))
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
