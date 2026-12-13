/** @jsxRuntime classic */
// classic JSX(React.createElement,用 externalize 的 manager React)而非 react/jsx-runtime —— 理由見 manager.tsx 檔頭。
//
// 工具列「主題」(BL-358;規則 design-system tokens/color/color.spec.md「主題」)。
// 為什麼不再用 `globalTypes.theme.toolbar`:Storybook 10 的全域工具列是同一個 tool(ToolbarManager),
// `parameters.toolbar[id].hidden` 只能整排藏(連「介面密度」一起),不能只在某則範例上藏「主題」。
// 所以照 Storybook addon-themes 的做法:範例宣告 `parameters.themes.disable` 時這個控制項整個不畫
//(addon-themes `code/addons/themes/src/theme-switcher.tsx` L69-L71 `if (disable) { return null; }`;
//  型別說明 `types.ts` L13「Remove the addon panel and disable the addon's behavior」,commit deb929b1),
// 否則畫跟原本 globalTypes 工具列同一個淺色 / 深色選單:Select、名稱、提示、圖示與標題照 Storybook 10.6.9 的
// ToolbarMenuSelect(storybook/dist/manager/runtime.js「src/toolbar/components/ToolbarMenuSelect.tsx」)。
// 全域值 `theme` 仍住 preview 的 globalTypes / initialGlobals;預覽端不寫主題的那一半在 preview.tsx 的共用 decorator。
import React from 'react'
import { useGlobals, useParameter } from 'storybook/manager-api'
import { Select, Separator } from 'storybook/internal/components'

export const THEME_ADDON_ID = 'qijenchen-theme'
export const THEME_TOOL_ID = `${THEME_ADDON_ID}/tool`
/** 與 addon-themes 同名(它的 constants.ts:PARAM_KEY = 'themes'、GLOBAL_KEY = 'theme') */
const PARAM_KEY = 'themes'
const GLOBAL_KEY = 'theme'
/** 原本 globalTypes.theme.description;ToolbarMenuSelect 用它當名稱與提示 */
const LABEL = '全域顯示主題'

// 圖示照 @storybook/icons 的 SunIcon / MoonIcon / CircleHollowIcon(原本 toolbar 寫 'sun' / 'moon' / 'circlehollow')
const SunIcon = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
    <g fill="currentColor">
      <path d="M7.5.5a.5.5 0 00-1 0V2a.5.5 0 001 0V.5z" />
      <path fillRule="evenodd" clipRule="evenodd" d="M7 10a3 3 0 100-6 3 3 0 000 6zm0-1a2 2 0 100-4 2 2 0 000 4z" />
      <path d="M7 11.5a.5.5 0 01.5.5v1.5a.5.5 0 01-1 0V12a.5.5 0 01.5-.5zM11.5 7a.5.5 0 01.5-.5h1.5a.5.5 0 010 1H12a.5.5 0 01-.5-.5zM.5 6.5a.5.5 0 000 1H2a.5.5 0 000-1H.5zM3.818 10.182a.5.5 0 010 .707l-1.06 1.06a.5.5 0 11-.708-.706l1.06-1.06a.5.5 0 01.708 0zM11.95 2.757a.5.5 0 10-.707-.707l-1.061 1.061a.5.5 0 10.707.707l1.06-1.06zM10.182 10.182a.5.5 0 01.707 0l1.06 1.06a.5.5 0 11-.706.708l-1.061-1.06a.5.5 0 010-.708zM2.757 2.05a.5.5 0 10-.707.707l1.06 1.061a.5.5 0 00.708-.707l-1.06-1.06z" />
    </g>
  </svg>
)
const MoonIcon = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
    <path fillRule="evenodd" clipRule="evenodd" fill="currentColor" d="M7.78.044A6.968 6.968 0 003.5.94a6.999 6.999 0 107 12.122 6.97 6.97 0 002.87-3.16c.098-.213-.144-.417-.359-.322a4.976 4.976 0 01-2.01.42A5 5 0 018.542.645C8.747.53 8.73.214 8.5.164a7.042 7.042 0 00-.72-.12zm-1.268.975a6 6 0 004.98 9.96 6 6 0 11-4.98-9.96z" />
  </svg>
)
const CircleHollowIcon = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
    <path fillRule="evenodd" clipRule="evenodd" fill="currentColor" d="M7 13A6 6 0 107 1a6 6 0 000 12zm0 1A7 7 0 107 0a7 7 0 000 14z" />
  </svg>
)

const OPTIONS = [
  { value: 'light', title: '淺色', icon: <SunIcon /> },
  { value: 'dark', title: '深色', icon: <MoonIcon /> },
]

export const ThemeTool: React.FC = () => {
  const themes = useParameter<{ disable?: boolean } | undefined>(PARAM_KEY, undefined)
  const [globals, updateGlobals, storyGlobals] = useGlobals()
  if (themes?.disable === true) return null
  const current = globals[GLOBAL_KEY]
  const selected = OPTIONS.find((option) => option.value === current)
  // 前面的分隔線照 ToolbarManager(全域工具列那組前面畫一條):不畫的時候分隔線一起拿掉
  return (
    <>
      <Separator />
      <Select
        defaultOptions={[current]}
        options={OPTIONS}
        // 範例自己寫了 `globals.theme` → 照 Storybook 的慣例鎖住(ToolbarMenuSelect 的 isOverridden)
        disabled={GLOBAL_KEY in storyGlobals}
        ariaLabel={LABEL}
        tooltip={LABEL}
        onSelect={(value) => updateGlobals({ [GLOBAL_KEY]: value })}
        icon={selected?.icon ?? <CircleHollowIcon />}
        showSelectedOptionTitle
      >
        {selected?.title}
      </Select>
    </>
  )
}
