import { DENSITY_ATTRIBUTES } from '@/design-system/lib/overlay-density'

/**
 * @internal — 一排東西裡「有誰變寬變窄、增減、換順序、換間距」的共用監看(BL-1307、BL-1316)。
 * 給量了位置或放不放得下、又把結果留著用的地方:鄰居變寬時,被推開的那一個與外面的容器尺寸都不變,只看它們收不到。
 * 看容器、每一個直屬子元素,以及 `others`(例:疊放層、捲動容器);一輪只叫一次 `onChange`。掛上之後會先叫一次(ResizeObserver 的第一次回呼),在繪製前。
 */
export function watchChildSizes(container: Element, onChange: () => void, others: Iterable<Element> = []): () => void {
  if (typeof ResizeObserver === 'undefined') return () => {}
  const sizes = new ResizeObserver(onChange)
  // 子元素看外框:只有內距變(分頁替自己的小按鈕留位)時內容寬不變,鄰居照樣被推開。容器看內容寬:它自己的內距變了也會推
  const watchAll = () => { for (const child of container.children) sizes.observe(child, { box: 'border-box' }) }
  for (const el of [container, ...others]) sizes.observe(el)
  watchAll()
  const members = new MutationObserver(() => { watchAll(); onChange() })
  members.observe(container, { childList: true })
  const stopSpacing = watchSpacing([container], () => onChange())
  return () => { sizes.disconnect(); members.disconnect(); stopSpacing() }
}

/**
 * @internal — 只看「間距可能換了」:尺寸都沒變、只有間距變時 ResizeObserver 不會叫(BL-1316)。
 * 看 `els` 自己的樣式、密度與視窗(斷點)。有動不代表間距真的變了,呼叫端量過再決定;更外層改的 CSS 變數看不到。
 */
export function watchSpacing(els: Element[], onMaybe: (records?: MutationRecord[]) => void): () => void {
  const styles = new MutationObserver((records) => onMaybe(records))
  for (const el of els) styles.observe(el, { attributeFilter: ['class', 'style'], attributeOldValue: true })
  styles.observe(document.documentElement, { subtree: true, attributeFilter: [...DENSITY_ATTRIBUTES], attributeOldValue: true })
  const onResize = () => onMaybe()
  window.addEventListener('resize', onResize)
  return () => { styles.disconnect(); window.removeEventListener('resize', onResize) }
}
