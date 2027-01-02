// Shared Storybook preview config(2026-05-22 Phase 2 team-distribution-roadmap)
// Consumer product workspace use:`.storybook/preview.tsx` import { sharedPreview } from '@qijenchen/storybook-config'
// DS repo dogfood:`.storybook/preview.tsx` 直接 import 此 default export

import type { Preview, StoryContext } from '@storybook/react-vite'
import React, { useEffect, useLayoutEffect } from 'react'
// 2026-05-26 fix:改 import 已 published npm package(consumer node_modules layout works),
// 不再 relative path `../design-system/src/...`(monorepo-only path,published 後 consumer 看不到)
import { TooltipProvider, setDocumentTheme, type DocumentTheme } from '@qijenchen/design-system'

// 初始值住 initialGlobals:Storybook 9.0 起不再讀 globalTypes 的 defaultValue
//(MIGRATION.md「Global State Management」:"loading the defaultValue from globalTypes isn't supported anymore. Use initialGlobals")。
export const sharedInitialGlobals = {
  theme: 'light',
  density: 'md',
}

// 10.x 的 toolbar.icon 型別收斂成 @storybook/icons 名稱聯集,用 satisfies 讓字面值不被放寬成 string。
// 原本兩個 toolbar 都寫 `showName: true`:8.6 的 toolbars addon(sb-addons/essentials-toolbars manager-bundle)從沒讀這個鍵,
// 10.6 的 ToolbarConfig 也沒有它 —— 一直是空設定,拿掉後工具列照舊只顯示圖示。
// `theme` 只留全域值、不掛 toolbar(BL-358):工具列「主題」改由 addons/ds-devmode/ThemeTool.tsx 畫,
// 宣告 `parameters.themes.disable` 的範例上不出現;全域工具列只能整排藏,做不到只藏這一個。
export const sharedGlobalTypes = {
  theme: {
    name: '主題',
    description: '全域顯示主題',
  },
  density: {
    name: '介面密度',
    description: '全域元件尺寸與版面留白密度',
    toolbar: {
      icon: 'component',
      items: [
        { value: 'md', title: '標準（md）' },
        { value: 'lg', title: '寬鬆（lg）' },
      ],
    },
  },
} satisfies Preview['globalTypes']

/**
 * 文件頁的 Show code 印什麼。範例自己寫 `render`(或整個範例就是一個函式)時印原始碼:Storybook 預設會印「畫出來的 JSX」,
 * 而建置後的元件名是壓縮過的(`<oe mode="compact" />`)、函式變空、資料整份攤開,讀者照抄不了。代價:切控制項時程式碼不跟著變。
 * 其餘照 Storybook 預設:只寫 args 的印元件寫法(`<Button size="sm">匯出報表</Button>`),印原始碼反而只剩 `{ args }`。
 * render 只寫在檔頭 meta 的也照預設(範例的原始碼裡沒有那段 render),名字可能是壓縮過的;要給人照抄,就把 render 寫進範例。
 * 單則要印畫出來的,自己設 docs.source.type = 'dynamic'。
 * 只認最外層的 render(原始碼由 Storybook 重新排版,最外層一律縮兩格),args 裡的箭頭函式、欄位定義裡的 render 不算。
 * 註解不印:那是寫給維護的人看的(待辦編號、量測依據),讀者要的說明在範例的文字裡。字串裡的 `//`(網址)不算註解。
 */
const COMMENTS = /('(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`)|\{\s*\/\*[\s\S]*?\*\/\s*\}|\/\*[\s\S]*?\*\/|(?<![:\w])\/\/[^\n]*/g
const withoutComments = (code: string): string =>
  code.replace(COMMENTS, (_match, text?: string) => text ?? '\0').replace(/^[ \t]*\0[\s\0]*?\n/gm, '').replace(/[ \t]*\0/g, '')

const showCodeSource = (code: string, context: Pick<StoryContext, 'parameters'>): string => {
  const source = context.parameters.docs?.source
  const original: string = source?.originalSource ?? ''
  const isObject = original.trimStart().startsWith('{')
  const ownRender = isObject ? /^ {2}(async )?render\b/m.test(original) : /=>|^\s*(async )?function\b/.test(original)
  return ownRender && source?.type !== 'dynamic' ? withoutComments(original) : code
}

export const sharedParameters = {
  docs: {
    // Technical probes stay addressable by direct URL and remain in the story
    // index for a11y/interaction runners, but do not teach readers in Autodocs.
    stories: {
      filter: (story: { tags?: string[] }) => !story.tags?.includes('test-only'),
    },
    // Show code:自己寫 render 的範例印原始碼,見 showCodeSource。
    source: { transform: showCodeSource },
    // Storybook 8.6 docs 生命週期競態(2026-09-10 user:「剛進 storybook 時,點進範例裡,很常會出現此時不應該出現的選單在左上角」):
    // `CsfDocsRender.renderToElement` 先 `await` DocsRenderer chunk、`DocsRenderer.render` 再 `await` @mdx-js/react chunk,
    // 兩段 await 之後都不再檢查這次 render 是否已被 teardown(core preview-api index.js:4985-5000;teardownRender 要等第一段
    // await 之後才掛上,所以 teardown 當下根本沒東西可取消)。第一次進站 chunk 沒快取(DocsRenderer 888 KB),user 在 Docs 頁
    // 還在載入時點進 story → docs 在 `#storybook-docs[hidden]` 裡渲染成殭屍:裡面所有預設開啟的浮層 portal 到 body、錨點
    // 0×0,被定位到視窗左上角 (0, 8) 還搶走焦點,直到 reload 才消失(AgentPanel「歷史浮層開啟」快照就是 user 看到的那個)。
    // 守衛:render 前後都看 View 是否已把 docs 容器藏起來(`showStory()` 給 `#storybook-docs` 加 `hidden`,index.js:5533-5534;
    // `prepareForDocs()` 會在任何 docs render 之前同步拿掉它,所以守衛不會誤殺正常 docs)。閘:`scripts/gates/browser/storybook-docs-race-invariant.mjs`。
    // 2026-11-25 升 10.6.9 後重讀:同一段在 `storybook/dist/preview/runtime.js` 36454-36472(`await docsParameter.renderer()` 之後
    // 照樣不檢查 teardown)、`showStory()` 在 38085-38087,競態形狀沒變,守衛照留;DocsRenderer 仍由 `@storybook/addon-docs` 根匯出。
    renderer: async () => {
      const { DocsRenderer } = await import('@storybook/addon-docs')
      const renderer = new DocsRenderer()
      const render = renderer.render
      renderer.render = async (context, docsParameter, element) => {
        if (element.hasAttribute('hidden')) return
        await render(context, docsParameter, element)
        if (element.hasAttribute('hidden')) renderer.unmount(element)
      }
      return renderer
    },
  },
  controls: {
    matchers: {
      color: /(background|color)$/i,
      date: /Date$/i,
    },
  },
  backgrounds: { disable: true },
  options: {
    storySort: {
      order: [
        'Design System',
        [
          'Tokens',
          'Components', ['*', ['展示', '設計規格', '設計原則']],
          'Patterns',
          'Internal', ['*', ['展示', '設計規格', '設計原則']],
          'Internal Patterns',
          '*',
        ],
        'Apps',
        '*',
      ],
    },
  },
}

// ── 示範收尾:示範 = 滑鼠使用者(2026-09-23 user 裁示)──
// Chromium 只把「真正的指標點擊」記成滑鼠聚焦;示範用的合成點擊(userEvent.click / element.click)不算,之後元件自己把焦點
// 搬進浮層(Radix FocusScope / react-day-picker autoFocus / DS dialog.tsx),瀏覽器就把它判成 :focus-visible、畫出鍵盤框
//(chromium selector_checker.cc `!last_focus_from_mouse || had_keyboard_event`;document.cc 忽略 FocusType::kScript)。
// user 原話:「我不要用滑鼠看範例結果直接就看到鍵盤焦點,我當下明明就沒有用鍵盤操作」。
// 每支 story 渲染(含 play)完成後:焦點若被判成鍵盤焦點、而且真的畫出 outline,就放掉;只放掉「畫得出線」的 ——
// 容器(outline none)與文字輸入框(插入點)不動,焦點行為照舊。要示範焦點的 story(滑鼠移過 / 鍵盤聚焦、焦點鎖、
// 焦點接力)用 `parameters.demoFocus = 'keep'` 宣告;閘 `scripts/gates/browser/story-demo-focus-invariant.mjs` 讀 `<html data-demo-focus>`
// 逐支驗。規則 owner:ds-canonical/rules/story-rules.md「示範時的焦點」。
export type DemoFocus = 'mouse' | 'keep'
const demoFocusOf = (parameters: Record<string, unknown> | undefined): DemoFocus =>
  parameters?.demoFocus === 'keep' ? 'keep' : 'mouse'
const releaseIfPaintedKeyboardFocus = (el: Element | null) => {
  if (!(el instanceof HTMLElement) || el === document.body) return
  if (!el.matches(':focus-visible')) return
  const style = getComputedStyle(el)
  const painted = style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0
  if (painted) el.blur()
}
// 渲染完之後還會有程式把焦點搬來搬去(Radix 選單關閉後把焦點還給觸發鈕、Dialog 量完內文後聚焦捲動區 ——
// 2026-09-23 全掃抓到 dialog long-content / list-body / tabs state-contract 三支在收尾之後才出現框)。
// 「使用者還沒碰過鍵盤」這段時間裡,任何被判成鍵盤焦點又畫得出線的聚焦都只能是程式搬的 → 一律放掉;
// 第一次真正的按鍵或指標按下就停止(之後的焦點是使用者自己的)。每支 story 重新掛一次,前一支的監聽先拆。
let stopWatching: (() => void) | null = null
// 鍵盤使用者從 Storybook 管理介面按 Tab 進畫布:keydown 發生在**父文件**,iframe 只收到 focusin(2026-09-24 審查實測:
// 沒聽父文件的話第一顆元素會被放掉、第二次 Tab 跳到第二顆,只有一顆時直接跳出畫布)。同源就一起聽,跨源 try/catch 吃掉。
const parentDocument = (): Document | null => { try { return window.parent !== window ? window.parent.document : null } catch { return null } }
const watchScriptFocusUntilUserInput = () => {
  stopWatching?.()
  const onFocusIn = (event: FocusEvent) => releaseIfPaintedKeyboardFocus(event.target as Element | null)
  const parent = parentDocument()
  const stop = () => {
    document.removeEventListener('focusin', onFocusIn, true)
    document.removeEventListener('keydown', stop, true)
    document.removeEventListener('pointerdown', stop, true)
    document.removeEventListener('mousedown', stop, true)
    try { parent?.removeEventListener('keydown', stop, true) } catch { /* 跨源 */ }
    if (stopWatching === stop) stopWatching = null
  }
  document.addEventListener('focusin', onFocusIn, true)
  document.addEventListener('keydown', stop, true)
  document.addEventListener('pointerdown', stop, true)
  document.addEventListener('mousedown', stop, true)
  try { parent?.addEventListener('keydown', stop, true) } catch { /* 跨源 */ }
  stopWatching = stop
}
// 示範收尾只給「人在 Storybook 介面裡看」的情境:直接開 iframe.html 的是儀器(閘用 page.focus() 量焦點框、
// 沒有人在按鍵),收尾若照做會把它們量的焦點放掉 —— 2026-09-23 第一版全域開啟,datepicker-range-preview 閘的
// 鍵盤段當場紅(程式聚焦被放掉、方向鍵落在 body)。判準:在管理介面的 iframe 裡(window.parent !== window)才開;
// 儀器要看「user 看到的畫面」時自己帶 `?demoFocus=on`(visual-audit 拍基準圖、story-demo-focus 閘),`off` 強制關。
const demoFocusEnabled = () => {
  const param = new URLSearchParams(window.location.search).get('demoFocus')
  if (param === 'on') return true
  if (param === 'off') return false
  return window.parent !== window
}
export function settleDemoFocus(mode: DemoFocus) {
  if (!demoFocusEnabled()) { document.documentElement.dataset.demoFocus = 'instrument'; stopWatching?.(); return }
  document.documentElement.dataset.demoFocus = mode
  if (mode === 'keep') { stopWatching?.(); return }
  releaseIfPaintedKeyboardFocus(document.activeElement)
  watchScriptFocusUntilUserInput()
}
// 掛載時的 autoFocus 走 effect(Radix FocusScope / DayButton),等一幀再多一個 tick 才量,否則量到還沒聚焦的狀態
const afterNextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))
// afterEach 跑完才蓋章 `<html data-demo-focus-settled="<story id>">`:Storybook 的 afterEach 排在 play 之後、每支 story 都跑
//(10.6 preview runtime StoryRender:playing → played → completing → completed → afterEach;play 丟錯的 errored 不跑)。
// 9.0 起 `experimental_afterEach` 轉正改名 `afterEach`(MIGRATION.md「`experimental_afterEach` has been stabilized」)。儀器要量「示範收尾之後」的畫面,
// 就等這個章,不能用固定睡眠當「play 跑完」的代理 —— 2026-09-24 main 09d2eaa2 那一輪 runner 慢,Toast 朗讀區域 story 的
// play 還在點按鈕(合成點擊 → 瀏覽器判成鍵盤焦點)時閘就量了,假紅;本機與快的 runner 900ms 內 play 早跑完,綠(M32 第四題)。
export const sharedAfterEach: Preview['afterEach'] = [
  async ({ parameters, id }) => {
    await afterNextFrame()
    settleDemoFocus(demoFocusOf(parameters as Record<string, unknown>))
    document.documentElement.dataset.demoFocusSettled = id
  },
]

// ── 整頁主題:工具列「主題」經 DS 的 setDocumentTheme 寫(BL-358;規則 design-system tokens/color/color.spec.md「主題」)──
// `<html data-theme>` 只有一個寫入者:這裡不自己 setAttribute,換的那一刻由 setDocumentTheme 暫停全頁 transition、新主題畫出來之後才恢復。
// 範例自己管主題(例:產品的設定頁,範例內選 Light / Dark / 跟著系統)→ story 或 meta 寫 `parameters: { themes: { disable: true } }`,
// 這裡就不寫主題:這裡的版面階段排在範例子樹的版面階段之後,照工具列寫會把範例掛載時寫的主題蓋掉,之後工具列一切換又蓋一次
//(BL-358 evidence[1])。參數名照 Storybook addon-themes 的 `parameters.themes.disable`(它的全域鍵同樣叫 `theme`),
// 兩半都照它:這裡不寫主題,管理介面的工具列「主題」在這則範例上不出現(addons/ds-devmode/ThemeTool.tsx)。
// 閘:scripts/gates/browser/theme-switch-invariant.mjs。
type ThemesParameters = { themes?: { disable?: boolean } }
const storyOwnsThemeOf = (parameters: Record<string, unknown> | undefined) =>
  (parameters as ThemesParameters | undefined)?.themes?.disable === true

export const sharedDecorators: Preview['decorators'] = [
  (Story, context) => {
    const theme = (context.globals.theme ?? 'light') as DocumentTheme
    const density = (context.globals.density ?? 'md') as string
    const storyOwnsTheme = storyOwnsThemeOf(context.parameters as Record<string, unknown>)

    // 主題與密度在版面階段就寫(第一次畫到螢幕之前):範例的 play 可能比 useEffect 早跑,在深色下會先量到淺色的值(BL-911)
    useLayoutEffect(() => {
      if (!storyOwnsTheme) setDocumentTheme(theme)
    }, [theme, storyOwnsTheme])

    useLayoutEffect(() => {
      document.documentElement.setAttribute('data-density', density)
    }, [density])

    // 示範收尾的第二道(同一支函式):decorator 的 effect 在子樹 effect 之後跑,涵蓋沒有 play 的掛載即 autoFocus;
    // afterEach 涵蓋 play 之後。兩邊都呼叫同一支 settleDemoFocus,重複無害。
    useEffect(() => {
      let cancelled = false
      afterNextFrame().then(() => { if (!cancelled) settleDemoFocus(demoFocusOf(context.parameters)) })
      return () => { cancelled = true }
    }, [context.id, context.parameters])

    // Fullscreen layout 跳過 padding trick:position:fixed 元件相對 viewport,跟 padding 衝突
    const isFullscreen = context.parameters?.layout === 'fullscreen'
    const wrapperStyle: React.CSSProperties = isFullscreen
      ? { backgroundColor: 'var(--canvas)', color: 'var(--foreground)' }
      : {
          backgroundColor: 'var(--canvas)',
          color: 'var(--foreground)',
          margin: '-1rem',
          padding: '1rem',
        }

    return (
      <TooltipProvider>
        <div style={wrapperStyle}>
          <Story />
        </div>
      </TooltipProvider>
    )
  },
]

const preview: Preview = {
  initialGlobals: sharedInitialGlobals,
  globalTypes: sharedGlobalTypes,
  parameters: sharedParameters,
  decorators: sharedDecorators,
  afterEach: sharedAfterEach,
}

export default preview
