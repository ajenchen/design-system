/**
 * @internal — 一排東西裡「有誰變寬變窄、增減、換順序」的共用監看(BL-1307)。
 * 給量了位置或放不放得下、又把結果留著用的地方:鄰居變寬時,被推開的那一個與外面的容器尺寸都不變,只看它們收不到。
 * 看容器、每一個直屬子元素,以及 `others`(例:疊放層、捲動容器);一輪只叫一次 `onChange`。掛上之後會先叫一次(ResizeObserver 的第一次回呼),在繪製前。
 * 間距換了而每一個的尺寸都沒變,這裡收不到(呼叫端要的話另外看密度屬性)。
 */
export function watchChildSizes(container: Element, onChange: () => void, others: Iterable<Element> = []): () => void {
  if (typeof ResizeObserver === 'undefined') return () => {}
  const sizes = new ResizeObserver(onChange)
  const watchAll = () => { for (const child of container.children) sizes.observe(child) }
  for (const el of [container, ...others]) sizes.observe(el)
  watchAll()
  const members = new MutationObserver(() => { watchAll(); onChange() })
  members.observe(container, { childList: true })
  return () => { sizes.disconnect(); members.disconnect() }
}
