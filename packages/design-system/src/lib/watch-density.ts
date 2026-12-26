/**
 * @internal — 「外層換了密度」的唯一監看。密度是外層的屬性:換了之後高度、間距都變,但元素自己的寬不一定變,也不一定重畫,只看尺寸收不到。
 * 誰該用:量過寬、高或位置又把結果留著用的地方,以及要照某一區的密度畫、卻不在那一區裡的東西(例:掛到 body 的浮層)。
 * 誰不必用:只用 CSS 變數、不記量到的數字的元件(樣式自己會跟著變);DataTable 的列高另外盯兩個屬性、版面間距不算,留在它自己那裡。
 */
/** 會改變「某一區密度」的三個屬性 */
export const DENSITY_ATTRIBUTES = ["data-density", "data-ui-size", "data-layout-space"] as const

/**
 * 有元素寫了密度屬性就叫一次(同一輪的寫入合成一次、在繪製前);回傳停止。寫回同一個值也會叫,值有沒有變由 `onChange` 自己看。
 * 給 `region` = 只在寫的是它自己或它的外層時才叫;不給 = 文件裡任何一個都叫。
 */
export function watchDensity(onChange: () => void, region?: Element): () => void {
  if (typeof MutationObserver === "undefined") return () => {}
  const observer = new MutationObserver((records) => {
    if (!region || records.some((r) => r.target.contains(region))) onChange()
  })
  observer.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: [...DENSITY_ATTRIBUTES] })
  return () => observer.disconnect()
}
