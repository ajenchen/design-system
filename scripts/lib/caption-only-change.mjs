// 兩張同一台機器拍的圖,是不是「只有說明字變、元件一個像素都沒變」(BL-1033)
//
// 為什麼要:說明字改短、換大小、離元件近一點,會把下面的元件往上推,整張圖差好幾 %,元件卻一筆沒動。規則寫明這種圖由 AI 自查、不問 user
//(propose-options SKILL「給 user 的決策頁」第 5 點「逐像素確認元件本身沒變就不出題」),換圖工具原本只認 user 的「可以改」或一則已拍板的決定,
// 沒有地方放這個證明。這一支就是那個證明;證不出來一律回 proven: false,呼叫端照原路問 user。
//
// 資料由 example-roots-probe.mjs 在頁面裡量(兩份建置各量一次,拍照那一刻):roots = 範例在哪幾塊、boxes = 頁上每個元素的框、texts = 每一段字的行框。
//
// 五件事全部成立才算(任一件不成立 → proven: false,reason 指名是哪一件):
//   1. 兩邊都量得到,兩張圖一樣大。
//   2. 這一版的每一塊範例,在上一版的圖裡同一個左右位置找得到 RGBA 逐像素相同的一塊(門檻 0,不用 pixelmatch 的感知門檻),只准上下移。
//      元件的樣子、大小、裡面的字差一個像素就找不到;找到的那一塊還要正好是上一版某個元素的框(boxes)。這一版看得到的那一段,上一版要整段都看得到(往上移、多露出一段的證不了);
//      有任何一塊超出畫面,看不到的那一段另靠骨架證(examplesKept)。
//      任兩塊的上下順序、有沒有疊在一起也要跟上一版一樣:兩塊對調、多放一塊跟別塊的一部分長得一樣,每一塊單看都找得到,照樣不算。
//   3. 說明字 = 範例以外、認得出是說明字的字。上一版整頁都認不出(手寫的說明字)時,每兩塊範例之間的段數要跟這一版一樣;
//      認得出一些、又有認不出的,或段數對不上 → 可能是範例自己的字被拿掉。
//   4. 元件往上或往下移要由說明字解釋:跟上面那一塊的距離變了,中間(不分新舊)要有一段說明字;兩塊元件緊接著、中間沒有說明字,距離不准變。
//      浮層不准自己移(它跟觸發它的元件要移一樣多)。
//   5. 其餘的像素:兩邊都不在框裡 → 必須相同;只有一邊在框裡(騰出來或新蓋到的地方)→ 另一邊那個像素必須是底色
//      (兩張圖框外相同的像素裡最多的那一色)。上一版有、這一版拿掉的範例,說明頁自己畫的色樣、表格線,變了都落在這一條。
//
// 純函式,不讀檔、不碰 git。兩面測試:visual-baseline-diff-report.mjs --selftest「只有說明字變」、
// scripts/tests/lib/test-visual-audit-interaction.mjs(真的在瀏覽器裡量)。
import { examplesKept } from './example-kept.mjs'

/** visual-audit.mjs --update-baseline 寫的量測檔:{ schemaVersion: 1, kind, scenarios: { [檔名]: { pngSha256, …EXAMPLE_ROOTS_PROBE 的回傳 } } }。 */
export const EXAMPLE_BLOCKS_FILE = 'example-blocks.json'
export const EXAMPLE_BLOCKS_KIND = 'visual-example-blocks'

/** 字的筆畫與反鋸齒會超出瀏覽器給的行框 1 像素(combobox-modes.png 實測,英文大寫字的左緣)。 */
const GLYPH_OVERHANG = 1

const refuse = (reason) => ({ proven: false, reason })
const boxOf = ({ x, y, w, h }) => ({ x, y, w, h })
/** 框在圖裡看得到的那一段;整塊在畫面外 → null。 */
function visible({ x, y, w, h }, png) {
  const x0 = Math.max(0, x)
  const y0 = Math.max(0, y)
  const x1 = Math.min(png.width, x + w)
  const y1 = Math.min(png.height, y + h)
  return x1 > x0 && y1 > y0 ? { x0, y0, x1, y1 } : null
}
const whole = (box, png) => box.x >= 0 && box.y >= 0 && box.x + box.w <= png.width && box.y + box.h <= png.height
/** 兩塊的關係:誰在上面、有沒有疊在一起。 */
const relation = (m, n) => `${Math.sign(m.y - n.y)}${m.x < n.x + n.w && n.x < m.x + m.w && m.y < n.y + n.h && n.y < m.y + m.h}`

/**
 * B 圖裡這一塊,在 A 圖同一個左右位置哪裡有逐像素相同的一塊 → 那一塊的 y;沒有 → null。
 * 只看 measured(上一版量到有東西的框)裡一樣大的那幾處:元件裡的字往下掉一點、四周又沒有框線與底色時,整塊往上錯開來看也逐像素相同
 *(numberinput-modes.png 的純顯示,2026-12-25 弄壞對照抓到)。長得一樣的不只一塊(同一種欄位排好幾個)時:先看跟上一塊移一樣多的那個位置,再從上往下找。fits(y) 不成立的位置不算。
 */
function findSame(A, B, box, { measured, movedY = 0, fits = () => true }) {
  const seen = visible(box, B)
  const top = seen.y0 - box.y
  const bottom = seen.y1 - box.y
  const rowBytes = (seen.x1 - seen.x0) * 4
  const same = (y) => {
    for (let row = top; row < bottom; row++) {
      const b = ((box.y + row) * B.width + seen.x0) * 4
      const a = ((y + row) * A.width + seen.x0) * 4
      if (A.data.compare(B.data, b, b + rowBytes, a, a + rowBytes) !== 0) return false
    }
    return true
  }
  const spots = measured.filter((one) => one.x === box.x && one.w === box.w && one.h === box.h).map((one) => one.y).sort((m, n) => m - n)
  const places = spots.includes(box.y - movedY) ? [box.y - movedY, ...spots] : spots
  return places.find((y) => y + top >= 0 && y + bottom <= A.height && fits(y) && same(y)) ?? null
}
/** 每個像素屬於誰:0 = 都不是、1 = 說明字或範例。 */
function coverage(png, captions, blocks) {
  const map = new Uint8Array(png.width * png.height)
  const grown = captions.map(({ x, y, w, h }) => ({ x: x - GLYPH_OVERHANG, y: y - GLYPH_OVERHANG, w: w + 2 * GLYPH_OVERHANG, h: h + 2 * GLYPH_OVERHANG }))
  for (const box of [...grown, ...blocks]) {
    const seen = visible(box, png)
    if (seen) for (let y = seen.y0; y < seen.y1; y++) map.fill(1, y * png.width + seen.x0, y * png.width + seen.x1)
  }
  return map
}

/** old / head = { png(已解碼), measure(EXAMPLE_ROOTS_PROBE 的回傳) }。回 { proven: true, blocks, captions, changedPixels } 或 { proven: false, reason }。 */
export function proveCaptionOnly(old, head) {
  const A = old?.png
  const B = head?.png
  const a = old?.measure
  const b = head?.measure
  if (!A || !B) return refuse('缺圖')
  for (const [side, m] of [['上一版', a], ['這一版', b]]) if (!Array.isArray(m?.roots) || !Array.isArray(m.texts)) return refuse(`${side}沒有量到範例與說明字的框${m?.problem ? `(${m.problem})` : ''}`)
  if (!Array.isArray(a.boxes)) return refuse('上一版沒有量到每個元素的框')
  if (A.width !== B.width || A.height !== B.height) return refuse(`兩張圖大小不同(${A.width}×${A.height} → ${B.width}×${B.height})`)

  // 每一塊範例(由上而下)在上一版的圖裡是哪一塊
  const blocks = []
  for (const root of [...b.roots].sort((m, n) => m.y - n.y || m.x - n.x)) {
    if (!visible(root, B)) continue
    const fits = (at) => blocks.every((one) => relation(one.old, { ...root, y: at }) === relation(one.new, root))
    const y = findSame(A, B, root, { measured: a.boxes, movedY: blocks.at(-1)?.movedY, fits })
    if (y === null) {
      const name = `這一版的範例(${root.tag},x ${root.x}、y ${root.y},${root.w}×${root.h})`
      return refuse(findSame(A, B, root, { measured: a.boxes }) === null ? `元件變了:${name}在上一版的圖裡找不到逐像素相同的一塊` : `範例的排法變了:${name}在上一版有一樣的,可是跟別塊的上下順序不同、或跟別塊是同一處(兩塊對調,或多了一塊)`)
    }
    blocks.push({ old: { ...boxOf(root), y }, new: boxOf(root), movedY: root.y - y, floating: root.floating === true })
  }
  if (!blocks.length) return refuse('這一版的圖裡看不到任何範例')
  if ([...b.roots.filter((root) => !whole(root, B)), ...a.roots.filter((root) => !whole(root, A))].length) {
    const kept = examplesKept(a, b)
    if (kept.kept !== true) return refuse(`範例超出畫面,看不到的那一段要靠骨架證,但是${kept.detail}`)
  }

  // 說明字:範例以外的字,只算圖裡看得到的
  const linesIn = (texts, png) => texts.map(({ doc, lines }) => ({ doc, lines: lines.map(([x, y, w, h]) => ({ x, y, w, h })).filter((line) => visible(line, png)) })).filter((text) => text.lines.length)
  const oldBlocks = blocks.map((block) => block.old)
  const newBlocks = blocks.map((block) => block.new)
  const within = (line, boxes) => boxes.some((box) => line.x + line.w / 2 >= box.x && line.x + line.w / 2 < box.x + box.w && line.y + line.h / 2 >= box.y && line.y + line.h / 2 < box.y + box.h)
  const oldTexts = linesIn(a.texts, A).filter((text) => text.doc || !within(text.lines[0], oldBlocks))
  const newTexts = linesIn(b.texts, B).filter((text) => text.doc)
  const places = (texts, boxes) => texts.map((text) => boxes.filter((box) => box.y < text.lines[0].y).length).sort((m, n) => m - n).join('、') // 每一段字上面有幾塊範例
  const unknown = oldTexts.filter((text) => !text.doc).length
  if (unknown && (a.docText > 0 || places(oldTexts, oldBlocks) !== places(newTexts, newBlocks))) return refuse(`上一版範例以外的字有 ${oldTexts.length} 段(${unknown} 段認不出是說明字),這一版的說明字有 ${newTexts.length} 段,分不出是說明字改了還是範例自己的字被拿掉`)
  const oldLines = oldTexts.flatMap((text) => text.lines)
  const newLines = newTexts.flatMap((text) => text.lines)

  // 移動要由說明字解釋:這一塊跟上面那一塊之間(同一欄)有說明字,距離才准變
  const between = (lines, from, box) => lines.some((line) => line.y + line.h > from && line.y < box.y && line.x < box.x + box.w && line.x + line.w > box.x)
  const bottom = (box) => (box ? box.y + box.h : Number.NEGATIVE_INFINITY)
  let above = null
  for (const block of blocks.filter((one) => !one.floating)) {
    if (block.movedY !== (above?.movedY ?? 0) && !between(newLines, bottom(above?.new), block.new) && !between(oldLines, bottom(above?.old), block.old)) return refuse(`有一塊範例(x ${block.new.x}、y ${block.new.y})上下移了 ${block.movedY} 像素,它跟上面那一塊之間沒有說明字`)
    above = block
  }
  if (blocks.some((block) => block.floating) && new Set(blocks.map((block) => block.movedY)).size > 1) return refuse('浮層與頁面裡的範例移的量不同,分不出是不是浮層的位置變了')

  // 其餘的像素
  const inA = coverage(A, oldLines, oldBlocks)
  const inB = coverage(B, newLines, newBlocks)
  const pixel = (png, i) => png.data.readUInt32BE(i * 4)
  const where = (i) => `x ${i % A.width}、y ${Math.floor(i / A.width)}`
  const tally = new Map()
  let changedPixels = 0
  for (let i = 0; i < inA.length; i++) {
    const same = pixel(A, i) === pixel(B, i)
    if (!same) changedPixels += 1
    if (inA[i] || inB[i]) continue
    if (!same) return refuse(`說明字與範例以外的地方也變了(${where(i)})`)
    tally.set(pixel(A, i), (tally.get(pixel(A, i)) ?? 0) + 1)
  }
  const [ground] = [...tally].sort((m, n) => n[1] - m[1])[0] ?? []
  for (let i = 0; i < inA.length; i++) if (inA[i] !== inB[i] && pixel(inA[i] ? B : A, i) !== ground) return refuse(`說明字或範例騰出來的地方不是底色(${where(i)}),有別的東西`)
  if (!changedPixels) return refuse('兩張圖一樣,沒有東西變')
  return { proven: true, blocks, captions: { old: oldLines, new: newLines }, changedPixels }
}
