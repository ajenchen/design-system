import type { Sizes } from '@/design-system/lib/in-step'
import { watchDensity } from '@/design-system/lib/watch-density'

/**
 * @internal — 一排東西裡「有誰變寬變窄、增減、換順序、換間距」的共用監看(BL-1307、BL-1316)。
 * 給量了位置或放不放得下、又把結果留著用的地方:鄰居變寬時,被推開的那一個與外面的容器尺寸都不變,只看它們收不到。
 * 看容器、每一個直屬子元素,以及 `others`(例:疊放層、捲動容器);一輪只叫一次 `onChange`。掛上之後會先叫一次(ResizeObserver 的第一次回呼),在繪製前。
 * `others` 給 `null` = 連容器自己的大小都不看:呼叫端在通知裡當場重畫、會改到容器自己的高時用,不然瀏覽器會往頁面送一次「ResizeObserver loop」錯誤。
 * 子元素沒有自己的盒子(`display: contents` 的包裝)→ 看它裡面的,增減也算。
 * 一頁會有很多排、量完又當場重畫的給 `sizes`(`lib/in-step.ts` 的 `sharedSizes`):整頁一起量、一起重畫。
 */
export function watchChildSizes(container: Element, onChange: () => void, others: Iterable<Element> | null = [], sizes?: Sizes): () => void {
  if (typeof ResizeObserver === 'undefined') return () => {}
  const observer = sizes ?? new ResizeObserver(onChange)
  // 子元素看外框:只有內距變(分頁替自己的小按鈕留位)時內容寬不變,鄰居照樣被推開。容器看內容寬:它自己的內距變了也會推
  const watchAll = (parent = container) => {
    members.observe(parent, { childList: true })
    for (const child of parent.children) {
      observer.observe(child, { box: 'border-box' })
      if (child.getClientRects().length === 0 && getComputedStyle(child).display === 'contents') watchAll(child)
    }
  }
  const members = new MutationObserver(() => { watchAll(); onChange() })
  if (others) for (const el of [container, ...others]) observer.observe(el)
  watchAll()
  const stopSpacing = watchSpacing([container], () => onChange())
  return () => { observer.disconnect(); members.disconnect(); stopSpacing() }
}

/**
 * @internal — 只看「間距可能換了」:尺寸都沒變、只有間距變時 ResizeObserver 不會叫(BL-1316)。
 * 看 `els` 自己的樣式(`data-end-room` = 「⌄」前面的留白,styles/base.css、Tabs/tabs.css)、密度與視窗(斷點)。有動不代表間距真的變了,呼叫端量過再決定;更外層改的 CSS 變數看不到。
 */
export function watchSpacing(els: Element[], onMaybe: (records?: MutationRecord[]) => void): () => void {
  const styles = new MutationObserver((records) => onMaybe(records))
  for (const el of els) styles.observe(el, { attributeFilter: ['class', 'style', 'data-end-room'], attributeOldValue: true })
  const stopDensity = watchDensity(() => onMaybe())
  const onResize = () => onMaybe()
  window.addEventListener('resize', onResize)
  return () => { styles.disconnect(); stopDensity(); window.removeEventListener('resize', onResize) }
}
