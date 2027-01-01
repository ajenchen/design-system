// 兩張同一台機器拍的圖,是不是「只有說明字變、元件一個像素都沒變」(BL-1033)
//
// 為什麼要:說明字改短、換大小、離元件近一點,會把下面的元件往上推,整張圖差好幾 %,元件卻一筆沒動。規則寫明這種圖由 AI 自查、不問 user
//(propose-options SKILL「給 user 的決策頁」第 5 點「逐像素確認元件本身沒變就不出題」),換圖工具原本只認 user 的「可以改」或一則已拍板的決定,
// 沒有地方放這個證明。這一支就是那個證明;證不出來一律回 proven: false,呼叫端照原路問 user。
//
// 資料由 example-roots-probe.mjs 在頁面裡量(兩份建置各量一次,拍照那一刻):roots = 範例在哪幾塊、boxes = 頁上每個元素的框、texts = 每一段字的行框。
//
// 七件事全部成立才算(任一件不成立 → proven: false,reason 指名是哪一件):
//   1. 兩邊都量得到,兩張圖一樣大。
//   2. 這一版的每一塊範例,在上一版的圖裡同一個左右位置找得到 RGBA 逐像素相同的一塊(門檻 0,不用 pixelmatch 的感知門檻),只准上下移。
//      元件的樣子、大小、裡面的字差一個像素就找不到;找到的那一塊還要正好是上一版某個元素的框(boxes)。這一版看得到的那一段,上一版要整段都看得到(往上移、多露出一段的證不了);
//      超出畫面、看不到的那一段靠第 7 條的骨架證。
//      任兩塊的上下順序、有沒有疊在一起也要跟上一版一樣:兩塊對調、多放一塊跟別塊的一部分長得一樣,每一塊單看都找得到,照樣不算。
//   3. 說明字 = 範例以外、認得出是說明字的字。上一版整頁都認不出(手寫的說明字)時,每兩塊範例之間的段數要跟這一版一樣;
//      認得出一些、又有認不出的,或段數對不上 → 可能是範例自己的字被拿掉。
//   4. 元件往上或往下移要由說明字解釋:跟上面那一塊的距離變了,中間(不分新舊)要有一段說明字;兩塊元件緊接著、中間沒有說明字,距離不准變。
//      浮層不准自己移(它跟觸發它的元件要移一樣多)。
//      有一塊是靠對齊重拍才相同的,就改比沒有四捨五入的距離:小數位置不同時,8 → 7 的真變化會跟進位差抵消(BL-1199)。
//   5. 其餘的像素:兩邊都不在框裡 → 必須相同;只有一邊在框裡(騰出來或新蓋到的地方)→ 另一邊那個像素必須是底色
//      (兩張圖框外相同的像素裡最多的那一色)。上一版有、這一版拿掉的範例,說明頁自己畫的色樣、表格線,變了都落在這一條。
//   6. 說明字底下是空的:把說明字藏起來再拍一張,每一行字的範圍都只有底色(example-align.mjs measureExamples 量,記在 texts[].under)。
//      元件畫在自己框外的小點、陰影整個落在說明字的行框裡時,第 2、5 條都看不到(BL-1199)。
//      說明字上面也沒有東西:只留說明字再拍一張,每一行都跟原本拍到的一樣(texts[].clear)。跟底色同色的疊層、模糊、只染到字的混色,
//      藏了說明字之後底下照樣只有底色,疊在字上才看得出來。拍這一張時外層會裁掉東西的樣式全部拿掉,
//      字還在原處、拍起來也一樣才算:外層只切到說明字、沒切到元件時,帶著它拍會跟原圖切得一樣(BL-1199)。
//   7. 骨架一樣(examplesKept,不看位置與字):畫面外的、以及上面幾條看不到的,多一道。
//
// 證不出來、而且是規格表那種頁(範例放在說明表格的格子裡)時,另有第二條:proveSpacingOnly「元件沒變、只差說明文字與規格表間距」(BL-1038)。
// 內距、列高、欄寬、線一變,元件就換地方,第 2、4、5 條一定不成立;那一條改證元件單獨留下逐像素相同、在格子裡的位置沒變。規則同一句(第 5 點「規格頁間距」)。
//
// 純函式,不讀檔、不碰 git。兩面測試:visual-baseline-diff-report.mjs --selftest「只有說明字變」、
// scripts/tests/lib/test-visual-audit-interaction.mjs(真的在瀏覽器裡量)。
import { examplesKept } from './example-kept.mjs'

/** 一份量測(EXAMPLE_ROOTS_PROBE / measureExamples)裡這支判定要用的欄位。檢視頁的量測檔經過三手,少帶一欄就會靜靜變成證不出來,所以只列在這裡。 */
export const blocksOf = (m) => ({ ...Object.fromEntries(['roots', 'outline', 'census', 'boxes', 'texts', 'items', 'spots'].map((key) => [key, m?.[key] ?? null])), docText: m?.docText ?? 0 })

/** visual-audit.mjs --update-baseline 寫的量測檔:{ schemaVersion: 1, kind, scenarios: { [檔名]: { pngSha256, …EXAMPLE_ROOTS_PROBE 的回傳 } } }。 */
export const EXAMPLE_BLOCKS_FILE = 'example-blocks.json'
export const EXAMPLE_BLOCKS_KIND = 'visual-example-blocks'

/** 字的筆畫與反鋸齒會超出瀏覽器給的行框 1 像素(combobox-modes.png 實測,英文大寫字的左緣)。 */
export const GLYPH_OVERHANG = 1

/** 要對齊重拍的清單(visual-baseline-diff-report.mjs --write-align-plan 寫):{ schemaVersion: 1, kind, scenarios: { [檔名]: { oldSha256, newSha256, pairs: alignmentPlan 的回傳 } } }。 */
export const ALIGN_PLAN_KIND = 'visual-example-align-plan'
/** visual-audit.mjs --align-plan 寫的對齊重拍檔:{ schemaVersion: 1, kind, scenarios: { [檔名]: { pngSha256, shots | problem } } };pngSha256 = 搬之前重拍到的整張圖。 */
export const ALIGNED_FILE = 'example-aligned.json'
export const ALIGNED_KIND = 'visual-example-aligned'
/** 一張圖最多對齊重拍幾次;超過 → 不排,照原路問(同樣大小的東西排滿整頁時,一塊要試的位置太多)。 */
// @value-role: output-cap — 一張圖最多排幾次重拍;超過就不排、照原路問使用者,不是通過與否的判準
export const MAX_ALIGNED_SHOTS = 80
/** 瀏覽器的版面以 1/64 像素為單位;同一個大小在不同的小數位置加減出來會差這麼多。 */
const LAYOUT_UNIT = 1 / 64
const near = (m, n) => Math.abs(m - n) <= LAYOUT_UNIT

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
/** 兩塊的關係:誰在上面、有沒有疊在一起。 */
const relation = (m, n) => `${Math.sign(m.y - n.y)}${m.x < n.x + n.w && n.x < m.x + m.w && m.y < n.y + n.h && n.y < m.y + m.h}`

/** 這一版的一塊範例與上一版的一個框:左緣與大小一樣(不四捨五入)、上緣不同 → 排對齊重拍。沒有移動的不排:原圖直接比就是答案。配不成 → null。 */
function alignment(root, box) {
  if (!Array.isArray(root.at) || !Array.isArray(box.at)) return null
  const [left, top, width, height] = root.at
  const [oldLeft, oldTop, oldWidth, oldHeight] = box.at
  if (!near(left, oldLeft) || !near(width, oldWidth) || !near(height, oldHeight) || near(top, oldTop)) return null
  return { key: `${root.at.join(',')}|${box.at.join(',')}`, old: box.at, new: root.at, tops: [oldTop, top] }
}

/**
 * 逐像素證不出的那一張,哪幾塊要對齊重拍:說明字的行高帶小數,範例就落在不同的小數位置,同一個元件邊緣差幾個點(BL-1199)。
 * 每一對在兩個位置各拍一次、兩次都要逐像素相同(門檻照樣是 0):這一版放到上一版原來的位置,跟上一版一樣;上一版放到這一版的位置,跟這一版一樣。
 * 只挑一個共同的位置比不夠:badge-placement.png 的徽章數字在 y 139.19 掉 1 像素,搬到 139 兩版畫得一樣(2026-12-31 量到)。
 * 回 [{ key, old, new, tops }](old / new = 搬之前的 at);浮層不排(位置由觸發它的元件決定)。排太多 → []。
 */
export function alignmentPlan(oldMeasure, newMeasure, { height }) {
  if (!Array.isArray(oldMeasure?.boxes) || !Array.isArray(newMeasure?.roots)) return []
  const plan = new Map()
  const add = (root) => {
    if (root.floating || root.y >= height || root.y + root.h <= 0) return
    for (const box of oldMeasure.boxes) {
      const one = alignment(root, box)
      if (one) plan.set(one.key, one)
    }
    for (const part of root.inner ?? []) add(part)
  }
  for (const root of newMeasure.roots) add(root)
  return plan.size > MAX_ALIGNED_SHOTS ? [] : [...plan.values()]
}

/**
 * B 圖裡這一塊,在 A 圖同一個左右位置哪裡有逐像素相同的一塊 → { box: 那一塊的框, realigned: 靠對齊重拍才相同 };沒有 → null。
 * 只看 measured(上一版量到有東西的框)裡一樣大的那幾處:元件裡的字往下掉一點、四周又沒有框線與底色時,整塊往上錯開來看也逐像素相同
 *(numberinput-modes.png 的純顯示,2026-12-25 弄壞對照抓到)。長得一樣的不只一塊(同一種欄位排好幾個)時:先看跟上一塊移一樣多的那個位置,再從上往下找。fits(框) 不成立的位置不算。
 * 相同有兩種:兩張圖直接比;或 aligned(對齊重拍)裡這一對搬到同一個位置後拍到的 RGBA 一樣。
 */
function findSame(A, B, box, { measured, movedY = 0, fits = () => true, aligned = new Set() }) {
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
  const drawnSame = (one) => one.x === box.x && one.w === box.w && one.h === box.h && one.y + top >= 0 && one.y + bottom <= A.height && same(one.y)
  const alignedSame = (one) => { const pair = aligned.size ? alignment(box, one) : null; return pair !== null && aligned.has(pair.key) }
  const byTop = measured.filter((one) => one.x === box.x && Math.abs(one.w - box.w) <= 1 && Math.abs(one.h - box.h) <= 1).sort((m, n) => m.y - n.y)
  const spots = [...byTop.filter((one) => one.y === box.y - movedY), ...byTop]
  const found = spots.find((one) => fits(one) && (drawnSame(one) || alignedSame(one)))
  return found ? { box: found, realigned: !drawnSame(found) } : null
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

/** old / head = { png(已解碼), measure(EXAMPLE_ROOTS_PROBE 的回傳) };aligned = 對齊重拍後兩版 RGBA 一樣的那幾對(alignmentPlan 的 key)。回 { proven: true, blocks, captions, changedPixels } 或 { proven: false, reason }。 */
export function proveCaptionOnly(old, head, aligned = new Set()) {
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
  const place = (root) => {
    if (!visible(root, B)) return null
    const fits = (at) => blocks.every((one) => relation(one.old, at) === relation(one.new, root))
    const was = findSame(A, B, root, { measured: a.boxes, movedY: blocks.at(-1)?.movedY, fits, aligned })
    if (was !== null) {
      const movedY = root.y - was.box.y
      const exactY = Array.isArray(root.at) && Array.isArray(was.box.at) ? root.at[1] - was.box.at[1] : movedY
      blocks.push({ old: boxOf(was.box), new: boxOf(root), movedY, exactY, realigned: was.realigned, floating: root.floating === true })
      return null
    }
    // 範例檔自己寫的透明外框變了大小:往裡一層逐塊找。外框真的畫了什麼,會落在下面「其餘的像素」那一條
    const inner = [...(root.inner ?? [])].sort((m, n) => m.y - n.y || m.x - n.x)
    if (inner.length) {
      const kept = blocks.length
      if (inner.every((part) => place(part) === null) && blocks.length > kept) return null
      blocks.length = kept
    }
    const name = `這一版的範例(${root.tag},x ${root.x}、y ${root.y},${root.w}×${root.h})`
    return refuse(findSame(A, B, root, { measured: a.boxes, aligned }) === null ? `元件變了:${name}在上一版的圖裡找不到逐像素相同的一塊` : `範例的排法變了:${name}在上一版有一樣的,可是跟別塊的上下順序不同、或跟別塊是同一處(兩塊對調,或多了一塊)`)
  }
  for (const root of [...b.roots].sort((m, n) => m.y - n.y || m.x - n.x)) {
    const problem = place(root)
    if (problem) return problem
  }
  if (!blocks.length) return refuse('這一版的圖裡看不到任何範例')
  // 說明字:範例以外的字,只算圖裡看得到的
  const linesIn = (texts, png) => texts.map(({ doc, lines, under, clear }) => ({ doc, lines: lines.map(([x, y, w, h], i) => ({ x, y, w, h, under: under?.[i], clear: clear?.[i] })).filter((line) => visible(line, png)) })).filter((text) => text.lines.length)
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
  // 兩塊移的量一不一樣:都是原圖直接相同 → 看得到的整數距離;有一塊靠對齊重拍 → 沒有四捨五入的距離(兩次加減各差一個版面單位)
  const movedAlike = (m, n) => (m.realigned || n.realigned ? Math.abs(m.exactY - n.exactY) <= 2 * LAYOUT_UNIT : m.movedY === n.movedY)
  const still = { movedY: 0, exactY: 0, realigned: false }
  let above = null
  for (const block of blocks.filter((one) => !one.floating)) {
    if (!movedAlike(block, above ?? still) && !between(newLines, bottom(above?.new), block.new) && !between(oldLines, bottom(above?.old), block.old)) return refuse(`有一塊範例(x ${block.new.x}、y ${block.new.y})上下移了 ${block.realigned ? block.exactY : block.movedY} 像素,它跟上面那一塊之間沒有說明字`)
    above = block
  }
  if (blocks.some((block) => block.floating) && blocks.some((block) => !movedAlike(block, blocks[0]))) return refuse('浮層與頁面裡的範例移的量不同,分不出是不是浮層的位置變了')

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
  // 說明字蓋住的地方上面沒有比到:元件畫在自己框外的東西(偽元素、陰影)可能整個落在那裡
  for (const line of [...oldLines, ...newLines]) if (line.under !== ground) return refuse(line.under === undefined ? '沒有量到說明字底下有沒有別的東西' : `說明字底下有別的東西(x ${line.x}、y ${line.y}),看不出它有沒有變`)
  for (const line of [...oldLines, ...newLines]) if (line.clear !== true) return refuse(line.clear === undefined ? '沒有量到說明字上面有沒有疊東西' : `說明字上面疊了別的東西,或被外層切掉一截(x ${line.x}、y ${line.y}),看不出它有沒有變`)
  const kept = examplesKept(a, b)
  if (kept.kept !== true) return refuse(`元件的骨架也要一樣,但是${kept.detail}`)
  return { proven: true, blocks, captions: { old: oldLines.map(boxOf), new: newLines.map(boxOf) }, changedPixels }
}

/** 灰階(黑、白、灰與它們的半透明)。規格頁的說明文字只用灰階;有顏色的字是連結或樣本。 */
const isGrey = (colour) => {
  const [kind, a, b, c] = colour.match(/^([a-z]+)\((?:srgb )?([\d.-]+)[ ,]+([\d.-]+)[ ,]+([\d.-]+)/)?.slice(1) ?? []
  return kind === 'oklch' ? Number(b) < 0.02 : ['rgb', 'rgba', 'color'].includes(kind) && Math.max(a, b, c) - Math.min(a, b, c) <= (kind === 'color' ? 0.02 : 4)
}

/**
 * 整張圖逐像素證不出時的第二條:元件沒變,只差說明文字與說明表格的間距、線(BL-1038)。規則寫明這一種由 AI 自查後自己換、不問 user;這一支就是那個自查。
 * old / head = { png, measure };pairs = 清單上那一張的配對;oldShot / headShot = example-align.mjs shootStandalone 兩邊各自的證據。下面任一條不成立 → 照原路問:
 *   1. 範例的骨架一樣(examplesKept),每一塊範例與色樣都配得上、一塊不多一塊不少;多出來的色樣或別的東西,拿掉元件、字、表格線之後整頁就不是空的。
 *   2. 每一塊單獨站在自己背後的底色上,在兩版原來的位置各拍一次,都逐像素相同(門檻 0)。放不進畫面、不跟著頁面搬的(固定在視窗上)拍不完整,不收。
 *   3. 每一塊還在同一張表、同一列、同一格、同一個順序;離格子內容框(扣掉內距與框線)左邊一樣遠;上下也一樣:靠上與靠下的比上緣,置中的比中線,對齊方式也要一樣。
 *      同一行有字的色樣改成看旁邊的字:還是那一句、在同一邊、上下差不到 1 像素。任兩塊的左右上下關係也要一樣,兩塊畫到同一點的不收。
 *   4. 元件背後的底色一樣(半透明的元件,底色變了畫出來就不同);格子自己的底也一樣(格子可能就是色樣),表頭不算。
 *   5. 說明文字每一行都沒有被蓋住、沒有被外層切掉(重拍時驗)。
 *   6. 說明文字可以改寫、整批換樣子,但不能是拿字當樣本:有顏色的、另外寫了樣式的、認不出是誰寫的字,同一格要找得到同一句、顏色不變;
 *      上一版同一種樣子的字,這一版要變成同一種。
 * 格子的內距、列高、欄寬、表格的線與表頭的底改了 = 規格頁間距,不問;格子改對齊、元件自己的外距改了 = 元件換位置,照問。
 */
export function proveSpacingOnly(old, head, { pairs, oldShot, headShot }) {
  if (!pairs?.length || !oldShot || !headShot) return refuse('沒有「元件單獨留下」的重拍')
  for (const [side, shot] of [['上一版', oldShot], ['這一版', headShot]]) if (!Array.isArray(shot.items) || shot.items.length !== pairs.length) return refuse(`${side}:${shot.problem ?? '重拍的塊數跟清單不同'}`)
  if (old.png.width !== head.png.width || old.png.height !== head.png.height) return refuse('兩張圖大小不同')
  const kept = examplesKept(old.measure, head.measure)
  if (kept.kept !== true) return refuse(`元件的骨架也要一樣,但是${kept.detail}`)
  const apart = (m, n) => Math.abs(m - n) > 2 * LAYOUT_UNIT
  for (const [i, { kind }] of pairs.entries()) {
    const [was, now] = [oldShot.items[i], headShot.items[i]]
    const name = `第 ${i + 1} 塊${kind === 'swatch' ? '色樣' : '範例'}(第 ${now.cell} 格)`
    if (!was.shots || was.shots !== now.shots) return refuse(`元件變了:${name}單獨留下也不是逐像素相同`)
    if (was.cell !== now.cell) return refuse(`元件換位置:${name}上一版在第 ${was.cell} 格`)
    if (apart(was.left, now.left)) return refuse(`元件換位置:${name}離格子左緣 ${was.left} → ${now.left}`)
    if (kind === 'swatch' && (was.beside || now.beside)) {
      // 色樣跟著同一行的字走:同一句、同一邊、上下差不到 1 像素(字的行高變了,置中的色樣會差零點幾)
      if (was.beside?.text !== now.beside?.text || was.beside.side !== now.beside.side || Math.abs(was.beside.drop - now.beside.drop) >= 1) return refuse(`元件換位置:${name}旁邊的字從「${was.beside?.text ?? '沒有'}」變成「${now.beside?.text ?? '沒有'}」,或離它遠了`)
    } else if (was.align !== now.align || apart(was.align === 'middle' ? was.middle : was.top, now.align === 'middle' ? now.middle : now.top)) return refuse(`元件換位置:${name}在格子裡的上下變了(${was.align} → ${now.align})`)
    if (was.ground !== now.ground) return refuse(`${name}背後的底色變了`)
  }
  // 同一張表裡任兩塊誰在左、誰在上兩版要一樣,表跟表也是(格子編號沒變,畫面上照樣可以對調:跨列、反排、由右到左)
  const beyond = ([x, y, w, h], [x2, y2, w2, h2]) => [x + w <= x2 + LAYOUT_UNIT, x2 + w2 <= x + LAYOUT_UNIT, y + h <= y2 + LAYOUT_UNIT, y2 + h2 <= y + LAYOUT_UNIT].join()
  if (oldShot.tables.length !== headShot.tables.length || oldShot.tables.some((one, i) => oldShot.tables.some((other, j) => i < j && beyond(one, other) !== beyond(headShot.tables[i], headShot.tables[j])))) return refuse('規格表的張數,或兩張表的左右上下順序變了')
  for (let i = 0; i < pairs.length; i++) for (let j = 0; j < i; j++) if (headShot.items[i].table === headShot.items[j].table && beyond(oldShot.items[i].box, oldShot.items[j].box) !== beyond(headShot.items[i].box, headShot.items[j].box)) return refuse(`元件換位置:第 ${j + 1} 塊與第 ${i + 1} 塊的左右或上下順序變了`)
  if (oldShot.fills.join('|') !== headShot.fills.join('|')) return refuse('規格表格子自己的底色變了(格子可能就是色樣)')
  // 說明文字可以改寫、換大小,但不能是拿字當樣本的:字的色樣、字級示範、只剩字的元件
  const strange = headShot.words.find((one) => !one.known || (one.styled && !one.head))
  if (strange) return refuse(`這一版元件以外有認不出是不是說明文字、或另外寫了樣式的字(「${strange.text.slice(0, 20)}」)`)
  const key = (one) => `${one.cell}|${one.text}`
  const nowWords = Map.groupBy(headShot.words, key)
  const count = Map.groupBy(oldShot.words, key)
  const coloured = (one) => !isGrey(one.colour)
  const becomes = new Map()
  for (const one of oldShot.words) {
    const same = nowWords.get(key(one)) ?? []
    const said = one.text.slice(0, 20)
    if ((!one.known || one.styled || coloured(one)) && same.length < count.get(key(one)).length) return refuse(`上一版元件以外有認不出是不是說明文字的字(「${said}」),這一版同一格裡找不到同一句`)
    if (one.head || !same.length) continue
    if (same.some((other) => (coloured(one) || coloured(other)) && one.colour !== other.colour)) return refuse(`說明文字裡有顏色的字換了顏色(「${said}」)`)
    // 說明文字換樣式是整批換:上一版同一種樣子的字,這一版要變成同一種
    const looks = new Set(same.map((other) => other.look))
    if (looks.size !== 1 || (becomes.get(one.look) ?? same[0].look) !== same[0].look) return refuse(`同一種說明文字這一版變成不同樣子(「${said}」),可能是拿字當樣本`)
    becomes.set(one.look, same[0].look)
  }
  const fresh = headShot.words.find((one) => coloured(one) && !one.head && !count.has(key(one)))
  if (fresh) return refuse(`這一版多了有顏色的字(「${fresh.text.slice(0, 20)}」)`)
  return { proven: true, spacing: true, blocks: pairs, captions: null, changedPixels: null }
}
