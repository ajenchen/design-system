/** @jsxRuntime classic */
// classic JSX(React.createElement)而非 react/jsx-runtime:manager addon 在 consumer(非 monorepo)
// Storybook build 中,`react` 被 externalize 到 manager 自身 React,但 `react/jsx-runtime` 會解析到
// 專案另一份 React → 元素 $$typeof 不符 → Minified React error #31 整個故事檢視空白。
// classic JSX 用已 externalize 的 React.createElement → 單一 React。(2026-05-29 fix:fork template 故事檢視空白 root cause)
import React from 'react'
import { addons, types, useStorybookState } from 'storybook/manager-api'
// 9.0 起 `@storybook/components` 併進 `storybook/internal/components`(MIGRATION.md「Dropped support for legacy packages」第二張表)。
// 10.1 起 IconButton 棄用、Button 的 `active` 棄用,開關型按鈕改用 ToggleButton(`pressed` → role=switch + aria-checked;
// MIGRATION.md「IconButton is deprecated」「Deprecated: active」)。
import { ToggleButton } from 'storybook/internal/components'
import { ADDON_ID, PANEL_ID, TOOL_ID, EVENTS, type DevmodeMode } from './constants'
import { inspectionState, type InspectionState } from './panel-state'
import { DsDevmodePanel } from './Panel'
import { ThemeTool, THEME_ADDON_ID, THEME_TOOL_ID } from './ThemeTool'
import { WholeScreen } from './WholeScreen'

// `test-only` is a visibility role, not a Storybook removal tag: keep probes in
// index.json/direct URLs for automation while omitting them from reader navigation.
// 8.6 另有同名內建 tag(excludeFromSidebar + excludeFromDocsStories)兜著;10.0 移除了 x-only 內建 tag
//(MIGRATION.md「Removed x-only builtin tags」),側欄只靠這個 filter、docs 頁只靠 preview.tsx 的 docs.stories.filter。
addons.setConfig({
  sidebar: {
    filters: {
      testOnly: (item) => !item.tags?.includes('test-only'),
    },
  },
  // Storybook starts with its panel open below every example, where it takes 300 px of
  // height. Start with it closed, and open it on the right, where a window has room
  // to spare. Only the start: Storybook remembers what the reader does with it.
  layout: { showPanel: false, panelPosition: 'right' },
})

// A state opened from the canvas is read on its own. Storybook has a mode for a
// single story, without a list and without a button that brings it back. Links
// from before used `nav`, which only folds the list away. Its shortcuts would
// still move on to another story, with no list to come back by. Storybook drops
// `panel` and `shortcuts` from the address once read, so restate them for a reload.
const address = new URL(window.location.href)
const alone = address.searchParams.has('uf')
if (alone) {
  address.searchParams.delete('nav')
  address.searchParams.set('singleStory', 'true')
  for (const name of ['panel', 'shortcuts'])
    if (!address.searchParams.has(name)) address.searchParams.set(name, 'false')
  window.history.replaceState(window.history.state, '', address)
}

const ToolbarButton: React.FC<{ session: InspectionState }> = ({ session }) => {
  // Only on or off. Pinning an element must not draw the toolbar again.
  const active = React.useSyncExternalStore(session.subscribe, () => session.mode() !== 'off')
  const { emit } = session
  const next: DevmodeMode = active ? 'off' : 'live'
  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || !event.altKey || event.code !== 'KeyI') return
      if (
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable || event.target.closest('input, textarea, select'))
      )
        return
      event.preventDefault()
      emit(EVENTS.TOGGLE, next)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [emit, next])
  return (
    <ToggleButton
      key={TOOL_ID}
      variant="ghost"
      padding="small"
      pressed={active}
      ariaLabel="DS Devmode"
      tooltip={active ? 'Disable DS Devmode (Alt+I)' : 'Enable DS Devmode (Alt+I)'}
      onClick={() => emit(EVENTS.TOGGLE, next)}
    >
      <svg
        width="14"
        height="14"
        viewBox="0 0 16 16"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden
      >
        <rect x="2" y="2" width="10" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.2" />
        <path d="M10 10L14 14" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="7" cy="7" r="1.2" fill="currentColor" />
      </svg>
    </ToggleButton>
  )
}

// On the right, the panel is too narrow for every tab, and Storybook leaves the selected
// one behind its arrow. The title brings its own tab into view when the panel opens on it,
// and once more when the arrows appear and take some of that room.
const TabTitle: React.FC = () => {
  const title = React.useRef<HTMLSpanElement>(null)
  const selected = useStorybookState().selectedPanel === PANEL_ID
  React.useEffect(() => {
    const tab = title.current?.closest('[role="tab"]')
    const room = tab?.closest('[role="tablist"]')?.parentElement
    if (!selected || !tab || !room) return
    const shown = new ResizeObserver(() => tab.scrollIntoView({ block: 'nearest', inline: 'center' }))
    shown.observe(tab)
    shown.observe(room)
    return () => shown.disconnect()
  }, [selected])
  return <span ref={title}>DS Devmode</span>
}

addons.register(ADDON_ID, api => {
  const session = inspectionState(api)
  if (alone)
    addons.add(ADDON_ID + '/whole-screen', {
      type: types.PREVIEW,
      render: ({ children }) => <WholeScreen>{children}</WholeScreen>,
    })
  addons.add(TOOL_ID, {
    type: types.TOOL,
    title: 'DS Devmode',
    match: ({ viewMode }) => viewMode === 'story',
    render: () => <ToolbarButton session={session} />,
  })

  addons.add(PANEL_ID, {
    type: types.PANEL,
    title: TabTitle,
    match: ({ viewMode }) => viewMode === 'story',
    render: ({ active }) => <DsDevmodePanel session={session} active={!!active} />,
  })
})

// 工具列「主題」(BL-358):宣告 `parameters.themes.disable` 的範例上不畫,詳 ThemeTool.tsx 檔頭。
// match 照 Storybook 全域工具列(ToolbarManager)的 `!tabId`:原本「主題」出現在哪,這裡就出現在哪。
// 登記在 DS Devmode 之後:工具列照登記順序畫,「主題」才會跟原本一樣排在 DS Devmode 右邊、「介面密度」左邊。
addons.register(THEME_ADDON_ID, () => {
  addons.add(THEME_TOOL_ID, {
    type: types.TOOL,
    title: '主題',
    match: ({ tabId }) => !tabId,
    render: () => <ThemeTool />,
  })
})
