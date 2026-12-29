/**
 * @internal — 「此刻誰在誰上面」全 DS 唯一的一份名單。停不停用、`Esc` 與點外面算誰的、焦點給誰、掛在哪個容器,都從這裡問,不各自從畫面猜。
 *
 * - **一筆 = 這一次打開**,不是節點:從掛上到收起動畫播完、真的拿掉。播到一半又打開,留在原位;這中間上面開了別的 → 算新的一次,排到最上面(`reopenLayer`)。
 * - **先後 = 層級先比、同層級比打開的先後**(層級表 `tokens/elevation/elevation.spec.md`「疊放順序」)。寫在別的浮層裡的,一定晚於外面那一層。
 * - **換容器不換節點**:對話框、側板、檢視器住在自己的一個殼(`data-overlay-host`,`display: contents`、不佔版面)裡,換容器時搬整個殼。內容不重掛,打到一半的字留著;
 *   Radix 照節點記的先後(誰收 `Esc`、焦點圈)也就一直等於這一份。
 * - **一個掛好才輪到下一個**:同一下打開好幾個、或一進頁面就都開著時,跟依序打開走同一條路。不等的話,每一個都把其他的藏起來(Radix `hideOthers`),最上面那個讀屏也讀不到。
 *
 * 誰來登記:每一種浮層經 `lib/overlay-portal.tsx`(提示不登記,它不接指標也不接焦點);AI 面板變成浮層時自己登記。產品自己掛的小層不在這裡(`lib/overlay-coexistence.ts` 另外認)。
 *
 * 別家也是一份名單、記「打開」不記節點:MUI `ModalManager`(https://unpkg.com/@mui/material@9.6.0/Modal/ModalManager.js)、
 * React Aria `visibleOverlays`(https://unpkg.com/react-aria@3.54.0/dist/private/overlays/useOverlay.mjs)。
 */

import { flushSync } from 'react-dom'

/** 層級表的三列 */
export const COEXIST_LEVEL = 40, AGENT_LEVEL = 45, MODAL_LEVEL = 50

export type OverlayLayer = {
  level: number
  /** 有遮罩:底下的都不能用 */
  blocks: boolean
  /** 元件樹裡裝著它的那一層 */
  parent?: OverlayLayer | null
  /** 自己的殼;沒有 = 直接掛在傳送門裡(選單、小面板) */
  host?: HTMLElement
  /** 使用端指定的容器 */
  container?: Element | DocumentFragment | null
  body?: Element | null
  /** 沒有殼的(AI 面板)另外登記自己的遮罩 */
  mask?: Element | null
  /** 這一次打開的號碼與那一刻的頁面;沒有 = 掛上就是打開 */
  opening?: Opening
  /** 登記時是第幾個打開的;跟 `opening.turn` 不同 = 收到一半又打開了 */
  turn?: number
  /** 換一個殼,內容重新掛一次 */
  renew?: () => void
  /** 輪到它了 → 畫內容(先決定好層級);`false` = 讓出來、重新排隊 */
  show?: (on: boolean) => void
  /** 輪到過了。自己登記的(AI 面板)一開始就是 */
  shown?: boolean
  /** 內容掛好了:該藏的藏好、焦點進去了 */
  placed?: boolean
}

/** `turn` = 第幾個打開的;`at` = 哪一下打開的(同一次畫面更新的相同);`floats` = 打開那一刻已經在頁面上的、產品自己的浮層 */
export type Opening = { turn: number; at?: object; floats?: WeakSet<Element> }
let turns = 0, now: object | undefined
export function takeTurn(opening: Opening): void {
  if (!now) queueMicrotask(() => { now = undefined })
  opening.at = now ??= {}
  opening.turn = ++turns
}

/** 由下到上:層級先比,同層級照打開的先後 */
let layers: OverlayLayer[] = []
const watchers = new Set<() => void>()

/** 先後有變、有一層的遮罩掛上或拿掉 → 當場叫(內容掛上、搶焦點之前) */
export function watchLayers(changed: () => void): () => void {
  watchers.add(changed)
  return () => { watchers.delete(changed) }
}
export function layersChanged(): void {
  watchers.forEach((changed) => changed())
}

const byLevel = (a: OverlayLayer, b: OverlayLayer) => a.level - b.level
/** 收起動畫還在播的不算開著 */
const isOpen = ({ shown, body }: OverlayLayer) => !!shown && !body?.matches('[data-state="closed"]')
const holds = (outer: OverlayLayer, layer: OverlayLayer): boolean => !!layer.parent && (layer.parent === outer || holds(outer, layer.parent))
/** 產品自己掛的浮層:名單上沒有,認角色與不佔版面 */
export const OWN_FLOAT = '[role="dialog"], [role="alertdialog"]'
export const isFloat = (el: Element) => /^[af]/.test(getComputedStyle(el).position)
/** `el` 裡面有、或 `el` 就在名單上的哪一層裡(並存遮罩在舞台以外的那一段也是) */
export const isListed = (el: Element) => !!el.closest('[data-coexistence-mask-host]') || layers.flatMap(partsOf).some((part) => part.contains(el) || el.contains(part))
/** `el` 是產品自己掛的浮層,而且不比 `layer` 早(同一下打開的也算) */
export const isLaterFloat = (el: Element, layer: OverlayLayer | undefined) => el.matches(OWN_FLOAT) && isFloat(el) && !layer?.opening?.floats?.has(el) && !isListed(el)

export const layerOf = (body: Element | null | undefined) => body ? layers.find((layer) => layer.body === body) : undefined
/** 並存遮罩分兩段時:宿主那段 → 跟本體同一個容器的那段(`lib/overlay-coexistence.ts` `CoexistenceMask`) */
export const maskStageOf = new WeakMap<Element, Element>()
/** 這一下按在哪一層的遮罩上 */
export const layerOfMask = (mask: Element) => layers.find(({ host }) => host?.contains(maskStageOf.get(mask) ?? mask))
/** 一層的全部:遮罩與本體一起停用、一起留 */
export const partsOf = ({ host, mask, body }: OverlayLayer): Element[] => [host, mask, body].filter((el): el is Element => !!el?.isConnected)
export const layersAbove = (layer: OverlayLayer) => layers.slice(layers.indexOf(layer) + 1)
/** 上面有一層把它擋住了 */
export const isBlocked = (layer: OverlayLayer) => layersAbove(layer).some((over) => over.blocks && isOpen(over))
/** 此刻最上面、還開著、有遮罩的那一層 */
export const topLayer = () => [...layers].reverse().find((layer) => layer.blocks && isOpen(layer))
/** 底下還開著的對話框、側板、檢視器(有殼的)。殼是空的 = 整頁換掉,它同一下跟著拿掉了,只是登出晚一步 */
const opensBelow = (layer: OverlayLayer) => layers.slice(0, layers.indexOf(layer)).filter((under) => under.host?.hasChildNodes() && isOpen(under))
/** 底下有照一般開著的(常駐區已經被它擋住) */
export const hasModalBelow = (layer: OverlayLayer) => opensBelow(layer).some(({ level }) => level === MODAL_LEVEL)
/** 寫在還開著的小面板裡 */
export const isInPanel = (layer: OverlayLayer) => layers.some((outer) => isOpen(outer) && holds(outer, layer) && !outer.host)
/** 底下並存開著的那幾個的本體 */
export const coexistingBelow = (layer: OverlayLayer) => opensBelow(layer).flatMap(({ level, body }) => level === COEXIST_LEVEL && body ? [body] : [])
/** 疊在 `layer` 上面的,加上不比它晚的小面板:打開它的那個選單正在收,焦點還會回選單自己一次(裝著它、還開著的那個不留,跟著底下停用) */
export const layersBeside = (layer: OverlayLayer) => layers.filter((other, i) => other !== layer && (i > layers.indexOf(layer) || (!other.host && !(isOpen(other) && holds(other, layer)))))

/**
 * 把殼放到該在的地方,同一個容器裡照打開的先後排。指定的容器沒有裝著底下那一層、也不在它裡面 → 跟著底下那一層:兩個容器誰蓋誰看頁面怎麼寫,跟打開的先後無關。
 * 它之後的跟著重排:接在它後面,容器也可能要跟著換。
 */
function place(layer: OverlayLayer): void {
  for (const next of layers.slice(layers.indexOf(layer))) {
    const { host, container, shown } = next, under = container && opensBelow(next).pop()
    if (host && shown) move(host, (under && !under.body?.contains(container) && !container.contains(under.host!) ? under.host!.parentNode : container) ?? document.body)
  }
  layersChanged()
}
/** 搬家。`moveBefore`(Chrome 133 起)不斷焦點、動畫、捲動位置 */
function move(host: HTMLElement, at: ParentNode) {
  const to = at as ParentNode & { moveBefore?: (node: Node, before: null) => void }
  if (host.isConnected && to.moveBefore) to.moveBefore(host, null)
  else to.append(host)
}

/** 收到一半又打開。比它晚掛上的還開著、又不是這一下一起打開的(寫在它裡面的不算)→ 它才是最後打開的,整個重掛、排到最上面:Radix 照掛上的先後記,只換名單的位置,`Esc` 會先關掉下面那個 */
export function reopenLayer(opening: Opening): void {
  const layer = layers.find((other) => other.opening === opening), since = layer?.turn ?? opening.turn
  if (layer && layers.some((other) => other.host && isOpen(other) && other.turn! > since && other.opening!.at !== opening.at && !holds(layer, other))) layer.renew?.()
}

/**
 * 掛上。已經在名單上的不動 —— 除了一種:上面那個收到一半、下面那個已經拿掉,兩個又一起打開。上面那個也是剛打開的、號碼比較大,
 * 排到新掛上的後面。
 */
export function joinLayers(layer: OverlayLayer): void {
  layer.turn ??= layer.opening?.turn
  if (!layers.includes(layer)) {
    const later = layers.filter((other) => layer.opening && other.opening && other.opening.turn > layer.opening.turn)
    // 內容拿掉、輪到時再掛一次,層級也那時再決定
    for (const other of later) { other.shown = false; other.level = MODAL_LEVEL; other.show?.(false) }
    layers = [...layers.filter((other) => !later.includes(other)), layer, ...later].sort(byLevel)
    if (layer.shown) place(layer)
  }
  pump()
}
export function leaveLayers(layer: OverlayLayer): void {
  layers = layers.filter((other) => other !== layer)
  layersChanged()
  // 晚一步再輪到下一個、再清:嚴格模式會先模擬每一層都拿掉再掛回來,當場看會當成真的拿掉。
  // 真的拿掉了(不是模擬、`Suspense` 藏起來)→ 不拿著別人的東西,拿著這一筆的元件還掛著時也收得回記憶體
  queueMicrotask(() => {
    if (layers.includes(layer)) return
    settleSoon(layer)
    if (layer.host?.childNodes.length) return
    // 內容整個換掉重掛時,新的那一筆用同一個殼
    if (!layers.some(({ host }) => host === layer.host)) layer.host?.remove()
    // 上面那一層藏起它時寫的:殼下一次打開還要用
    layer.host?.removeAttribute('aria-hidden')
    layer.container = layer.parent = undefined
  })
}
export function moveLayer(layer: OverlayLayer, container: OverlayLayer['container']): void {
  if (layer.container === container) return
  layer.container = container
  if (layer.shown) place(layer)
}
let busy: OverlayLayer | undefined
/** 正在掛的那一層掛好了或拿掉了 → 輪到下一個。在 effect 裡叫,下一個由 React 接著畫完:測試裡按一下、馬上找得到 */
export function settleLayer(layer: OverlayLayer): void {
  if (busy === layer) busy = undefined
  pump()
}
/** 不在 effect 裡時當場畫完:排到之後才畫的話,`pump` 裡等載入的那個計時器會先到,兩層同時上場、互相藏起來 */
const settleSoon = (layer: OverlayLayer) => flushSync(() => settleLayer(layer))
function pump(): void {
  const layer = !busy && layers.find(({ shown }) => !shown)
  if (!layer) return
  layer.shown = true
  layer.placed = false
  layer.show?.(true)
  layers.sort(byLevel)
  place(layer)
  if (layer.blocks) {
    busy = layer
    // 內容還在載入(`Suspense`)時不會回報掛好:不要讓後面的一直等
    setTimeout(() => { if (!layer.placed) settleSoon(layer) })
  }
  pump()
}
