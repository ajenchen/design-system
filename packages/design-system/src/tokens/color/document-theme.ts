/**
 * 整頁主題的唯一寫入者 —— `<html data-theme>` 只由 `setDocumentTheme` 寫(規格:`color.spec.md`「主題」;BL-358)。
 *
 * 產品的主題設定與 Storybook 共用 decorator(`@qijenchen/storybook-config` 工具列「主題」)都呼叫它,不各自 `setAttribute`:
 * 兩個寫入者會互相蓋掉(BL-358 evidence[1]:decorator 的 effect 排在範例子樹之後,把設定頁寫的 dark 蓋成 light)。
 *
 * 切換當下不做顏色過場:換的那一刻暫停全頁 transition、新主題畫出來之後才恢復。沒有這一步時,帶 `transition-colors` 的元件
 * (Checkbox、Tag、Tabs…)用 150ms 淡過去、其餘同一幀就換,畫面分兩段變色(BL-358 evidence[0])。
 * 對標(原始碼):
 *   - next-themes `disableTransitionOnChange`(v0.4.6 `next-themes/src/index.tsx` L225-L245 `disableAnimation`:插
 *     `*,*::before,*::after{transition:none!important}`,寫屬性,1ms 計時器後拿掉)
 *   - Chakra UI `getColorModeUtils({ preventTransition })`(@chakra-ui/color-mode 2.2.0 `color-mode.utils.ts` L16-L21、L48-L67:
 *     插 `transition:none!important`,寫 `document.documentElement.dataset.theme`,兩個 requestAnimationFrame 後拿掉)
 *   - Mantine `useMantineColorScheme`(8.3.9 `use-mantine-color-scheme.ts` L7-L40:預設暫停,`keepTransitions` 才保留;10ms 後拿掉)
 * 與三家不同處:暫停中與恢復前各**讀一個計算值**逼瀏覽器把樣式算完 —— 只呼叫 `getComputedStyle()` 不讀值,
 * Chromium 不會重算(next-themes 的「Force restyle」只呼叫不讀);恢復用 requestAnimationFrame 排在新主題畫出來之後(計時器不保證已過一幀)。
 * 恢復前再算一次,是讓寫屬性之後才由 MutationObserver 跟著換主題的子樹(例:Notice 的反色主題)也在暫停中算完。
 */

/** 整頁主題的值。「跟著系統」由產品讀 `prefers-color-scheme` 算成 light / dark 再傳進來(color.spec.md「主題」)。 */
export type DocumentTheme = 'light' | 'dark'

const PAUSE_TRANSITIONS = '*,*::before,*::after{transition:none!important}'

/** 讀一個計算值:瀏覽器只在讀值時才把待算的樣式算完(整份文件) */
function flushStyle(root: HTMLElement) {
  return getComputedStyle(root).getPropertyValue('color')
}

/**
 * 把整頁主題換成 `theme`:寫 `<html data-theme>`,換的那一刻暫停全頁 transition、新主題畫出來之後才恢復(整頁第一次寫主題 = 下一幀就恢復)。值沒變就不動。
 * 伺服器端(沒有 `document`)不做事。
 */
export function setDocumentTheme(theme: DocumentTheme): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  if (root.dataset.theme === theme) return
  const first = !root.dataset.theme
  const pause = document.createElement('style')
  pause.textContent = PAUSE_TRANSITIONS
  ;(document.head ?? root).appendChild(pause)
  root.setAttribute('data-theme', theme)
  flushStyle(root)
  const resume = () => {
    flushStyle(root)
    pause.remove()
  }
  // 等兩次:第一次 requestAnimationFrame 在這一張畫面畫出來之前就跑,恢復會讓整頁樣式再算一遍,
  // 放在那裡使用者要等兩遍才看到新顏色;第二次才真的是下一幀(Chakra `getColorModeUtils` 同樣等兩次)
  const next = globalThis.requestAnimationFrame ?? setTimeout
  // 整頁第一次寫主題(剛打開)不是切換,沒有舊顏色要趕著換掉 → 照舊下一次就恢復;晚一張恢復會排在第一批內容之後,剛打開就操作要多等它
  next(first ? resume : () => next(resume))
}
