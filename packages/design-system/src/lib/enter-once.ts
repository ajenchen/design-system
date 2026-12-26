/**
 * @internal — 進場只播一次(Dialog / Sheet / FileViewer 與各自的遮罩,接在 `surfaceMotion` 旁邊)。
 *
 * 外層把整塊藏起來(display:none)再切回來時,瀏覽器會把 CSS 動畫從頭播一次(https://drafts.csswg.org/css-animations-1/)
 * → 進場播完在元素上記一筆 `data-entered`,記著就不再播;開始收起時拿掉,收到一半又打開照樣從頭進場。整頁聽一次,不逐個元件接。
 * 自己一檔 = 只有用到模態面板的入口才背這一段。輕量浮層(Popover、選單、提示)沒有接:它們那一份每個入口都背著。
 */

function listen(): string {
  if (typeof document !== 'undefined')
    for (const phase of ['start', 'end'])
      document.addEventListener(`animation${phase}`, (event) => {
        const { animationName, target } = event as AnimationEvent
        if (/^overlay-e/.test(animationName)) (target as Element).toggleAttribute('data-entered', phase + animationName === 'endoverlay-enter')
      }, true)
  return 'motion-safe:data-entered:not-data-[state=closed]:animate-none'
}

/** @internal 接在 `surfaceMotion` 後面 */
export const enterOnce = listen()
