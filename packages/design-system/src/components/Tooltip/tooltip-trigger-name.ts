// 提示觸發點的讀屏名稱。TooltipContent 拿它跟說明比,同字就不掛描述(tooltip.tsx「說明跟觸發點的讀屏名稱同字時不掛描述」;tooltip.spec.md「A11y 預設」)。

/** 比對用的字:連續空白(含換行、不換行空白、全形空白,即 JS `\s`)併成一個半形空白、去掉頭尾;其餘逐字比(大小寫、標點不同 = 不同字) */
export function flatText(text: string): string {
  return text.replace(/\s+/g, " ").trim()
}

/** ARIA 1.2「Roles Supporting Name from Content」:這些角色沒有 aria-labelledby / aria-label 時,名稱 = 自己的文字 */
const NAME_FROM_CONTENT_ROLES = new Set([
  "button", "cell", "checkbox", "columnheader", "gridcell", "heading", "link", "menuitem", "menuitemcheckbox",
  "menuitemradio", "option", "radio", "row", "rowheader", "switch", "tab", "tooltip", "treeitem",
])

/** 元素的角色:明寫的 role 取第一個字,沒寫看標籤(只列提示觸發點會用到的;其餘當作沒有名稱來源) */
function roleOf(el: Element): string | null {
  const explicit = el.getAttribute("role")?.trim().split(/\s+/)[0]
  if (explicit) return explicit
  const tag = el.tagName
  if (tag === "BUTTON") return "button"
  if (tag === "A") return el.hasAttribute("href") ? "link" : null
  if (/^H[1-6]$/.test(tag)) return "heading"
  if (tag === "TD") return "cell"
  if (tag === "TH") return "columnheader"
  if (tag === "OPTION") return "option"
  return null
}

/** 子孫的文字(依 accname 1.2 的「名稱取自內容」):跳過 aria-hidden / hidden / 沒畫出來的;子孫自己有 aria-label 用它、圖片用 alt */
function contentText(root: Element): string {
  let out = ""
  for (const node of Array.from(root.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) { out += node.textContent ?? ""; continue }
    if (!(node instanceof Element)) continue
    if (node.getAttribute("aria-hidden") === "true" || node.hasAttribute("hidden")) continue
    if (typeof (node as HTMLElement).checkVisibility === "function" && !(node as HTMLElement).checkVisibility()) continue
    const label = node.getAttribute("aria-label")
    if (label && flatText(label)) { out += ` ${label} `; continue }
    if (node.tagName === "IMG") { out += ` ${node.getAttribute("alt") ?? ""} `; continue }
    out += contentText(node)
  }
  return out
}

/** 觸發點的讀屏名稱(accname 1.2 的先後,只做提示觸發點會碰到的幾步):aria-labelledby → aria-label → 名稱取自內容的角色用自己的文字 → title */
export function accessibleNameOf(el: Element): string {
  const ids = el.getAttribute("aria-labelledby")?.trim()
  if (ids) {
    const text = ids.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? "").join(" ")
    if (flatText(text)) return text
  }
  const label = el.getAttribute("aria-label")
  if (label && flatText(label)) return label
  const role = roleOf(el)
  if (role && NAME_FROM_CONTENT_ROLES.has(role)) {
    const text = contentText(el)
    if (flatText(text)) return text
  }
  return el.getAttribute("title") ?? ""
}
