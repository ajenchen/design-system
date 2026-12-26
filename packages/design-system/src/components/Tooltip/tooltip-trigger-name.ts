// 讀屏停在提示的觸發點上,不靠提示本來就會念哪些字。TooltipContent 拿提示跟它比,整句念過了就不再當描述念一次
// (tooltip.tsx「說明跟觸發點的讀屏名稱同字時不掛描述」;tooltip.spec.md「A11y 預設」)。

/** 名稱(或值)就是裡面的字的角色:ARIA 1.2「Roles Supporting Name from Content」裡提示觸發點會用到的,加上值 = 裡面的字的下拉欄位、輸入框。
 *  縮寫的對到:cell、gridcell;columnheader、rowheader;listitem、treeitem、menuitem 三種;checkbox、combobox、textbox。沒有 row:放在 role="table" 裡的,瀏覽器不給名稱 */
const CONTENT_ROLES = /^(button|\w*cell|\w+header|\w+item\w*|(check|combo|text)box|heading|link|option|radio|switch|tab)\b/
/** 沒寫 role 的:原生就是那些角色的,與停得到焦點的 <div>、<span>,鍵盤停上去時瀏覽器拿裡面的字當名稱(例:截斷的 Tag;Chromium 147 實測,BL-1363)。
 *  <article>、<figure>、<fieldset> 這些有自己角色的,加了 tabindex 名稱還是空的,不能算;<li> 給不給要看外層清單,寧可多念,也不算 */
const CONTENT_TAGS = "a[href],button,h1,h2,h3,h4,h5,h6,option,td,th,div[tabindex],span[tabindex]"

/** 裡面的字(依 accname 1.2 的「名稱取自內容」):跳過 aria-hidden、沒畫出來的,與原生下拉、多行輸入框(裡面的字不等於它現在的值);子孫自己有 aria-label 用它、圖片用 alt;元素前後隔一個空白,
 *  跳過的也隔(日期區間的提示,兩個日期中間只有一個藏起來的箭頭) */
function contentText(root: Element): string {
  const shown = getComputedStyle(root).visibility
  return Array.from(root.childNodes, (node) => {
    if (!(node instanceof Element)) return node.nodeType === Node.TEXT_NODE ? node.textContent : ""
    const { display, visibility } = getComputedStyle(node)
    // checkVisibility() 看得出 display: none 與收起的 <details>,但把 display: contents 的也當成沒畫出來,而提示的內容外面就包著一層 → 那一種不問它。
    // visibility 跟外層比:提示還沒擺好時整塊是 hidden,那不是裡面的字自己藏起來
    if (node.matches('[aria-hidden="true"],[hidden],select,textarea') || visibility !== shown || (display !== "contents" && node.checkVisibility?.() === false)) return " "
    return ` ${node.getAttribute("aria-label")?.trim() || node.getAttribute("alt") || contentText(node)} `
  }).join("")
}

/** 比對用的字:連續空白(含換行、不換行空白、全形空白,即 JS `\s`)併成一個半形空白、去掉頭尾;其餘逐字比(大小寫、標點不同 = 不同字) */
const flatText = (text: string) => text.split(/\s+/).join(" ").trim()

/**
 * 不靠提示,讀屏停在觸發點上也會念出提示的整句嗎:名稱(accname 1.2 的先後:aria-labelledby → aria-label → 裡面的字 → title)、值、自己常駐的描述(例:停用原因)接成一串,
 * 裡面有這一整句 → 有。前後還接著字或數字的不算(值「12」、提示「2」是兩回事;「1,200」裡也沒有「200」)。
 * 常駐的描述不算別的提示:同一個元素掛兩個同字的提示時,兩邊互相當成「有人念了」會一起拿掉、再一起加回,停不下來。
 */
export function alreadySaid(trigger: HTMLElement, tip: Element): boolean {
  const byIds = (attr: string) => (trigger.getAttribute(attr) ?? "").split(" ").map((id) => document.getElementById(id)).map((el) => el?.matches("[role=tooltip]") ? "" : el?.textContent).join(" ")
  const role = trigger.getAttribute("role")
  const label = byIds("aria-labelledby").trim() || trigger.getAttribute("aria-label")?.trim()
  const reads = role ? CONTENT_ROLES.test(role) && (!label || /^(combo|text)box/.test(role)) : !label && trigger.matches(CONTENT_TAGS)
  const inside = reads && contentText(trigger).trim()
  const words = flatText(contentText(tip))
  const said = flatText(`${label || inside || trigger.title} ${inside || (trigger instanceof HTMLInputElement ? trigger.value : "")} ${byIds("aria-describedby")}`)
  // 還接著 = 緊鄰的是字或數字,或兩個數字中間只隔一個符號(「1,200」「12:30」)。
  // 把那一句換成它的頭尾兩個字、中間隔一個換行(flatText 之後不會有換行),前後一次看完
  return !!words && said.includes(words) && !/[\p{L}\p{N}].\n|\n.[\p{L}\p{N}]|\d\S\d\n|\n\d\S\d/u.test(said.replace(words, () => `${words[0]}\n${words.slice(-1)}`))
}
