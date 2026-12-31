// 對齊重拍:把一塊範例搬到指定的上緣再拍一次(BL-1199)
//
// 為什麼要:說明字的行高帶小數,把下面的範例推到不同的小數位置;同一個元件在 y 59.19 與 35.59 畫出來,字與圓角的邊緣會差幾個點到一千多點。
// 逐像素比因此把沒變的元件當成變了。改比量到的樣式補不完(漏量一種看得到的東西就放行),所以仍然比像素,只把兩版搬到同一個位置再拍;
// 位置就用兩版原來的那兩個,別的位置畫得一樣不代表使用者看到的那裡一樣。
//
// 怎麼搬:body 加 position: relative 與 top。相對位移不重排版(寬高、折行都不變),元素落在哪個小數位置跟真的排在那裡一樣;
// transform 不行 —— 它會讓整頁改走另一條繪製路。固定在視窗上的東西不跟著動,搬完要再量一次,那一塊真的到了才算。
// 哪幾塊、搬到哪 = caption-only-change.mjs alignmentPlan;拍到的東西一不一樣也由那一支判。
import { createHash } from 'node:crypto'
import { PNG } from 'pngjs'

const near = (m, n) => Math.abs(m - n) <= 1 / 64

/** 這一塊在視窗裡看得到的那一段(整數像素,往外取整);兩版的左緣、大小、上緣都一樣,所以取到的範圍也一樣。 */
function clipOf([left, , width, height], top, viewport) {
  const x = Math.max(0, Math.floor(left))
  const y = Math.max(0, Math.floor(top))
  const right = Math.min(viewport.width, Math.ceil(left + width))
  const bottom = Math.min(viewport.height, Math.ceil(top + height))
  return right > x && bottom > y ? { x, y, width: right - x, height: bottom - y } : null
}

/**
 * at = 這一版那一塊現在的 [左, 上, 寬, 高];canonical = 兩版共用的那一份(取範圍用);top = 要搬到的上緣。
 * measure = 重量頁面(回 { boxes });settle = 等畫面靜止。回那一塊的 RGBA sha256(含大小);搬不到、看不到 → null(呼叫端當成證不出)。
 */
export async function shootAligned(page, { at, canonical, top }, { measure, settle }) {
  const clip = clipOf(canonical, top, page.viewportSize())
  if (!clip) return null
  const before = await page.evaluate((by) => {
    const { position, top: was } = document.body.style
    if (getComputedStyle(document.body).position !== 'static') return null
    document.body.style.position = 'relative'
    document.body.style.top = `${by}px`
    return { position, top: was }
  }, top - at[1])
  if (!before) return null
  try {
    await settle(page)
    const { boxes } = await measure(page)
    if (!boxes?.some(({ at: [x, y, w, h] }) => near(x, at[0]) && near(y, top) && near(w, at[2]) && near(h, at[3]))) return null
    const png = PNG.sync.read(await page.screenshot({ clip }))
    return createHash('sha256').update(`${png.width}x${png.height}\n`).update(png.data).digest('hex')
  } finally {
    await page.evaluate(({ position, top: was }) => { document.body.style.position = position; document.body.style.top = was }, before)
  }
}

/** 一張圖的整份計畫:side = 'old' | 'new'。回 { [鍵]: 每個位置各一個 sha256;有一個位置拍不到 → null }。 */
export async function shootAlignedPlan(page, plan, side, tools) {
  const shots = {}
  for (const { key, old, new: head, tops } of plan) {
    const taken = []
    for (const top of tops) taken.push(await shootAligned(page, { at: side === 'old' ? old : head, canonical: head, top }, tools))
    shots[key] = taken.every(Boolean) ? taken.join('+') : null
  }
  return shots
}

/** 兩版都拍到、RGBA 一樣的那幾對。 */
export const alignedKeys = (oldShots, newShots) => new Set(Object.keys(newShots ?? {}).filter((key) => newShots[key] && newShots[key] === oldShots?.[key]))
