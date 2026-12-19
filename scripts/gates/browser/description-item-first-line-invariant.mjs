#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#標籤與值的對齊 「標籤第一行與值第一行內容的中線在同一條錨線上 —— 錨線 = 文字一行(1lh)的中線,值以什麼開頭都一樣」 sha:e618a27c0097
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#標籤與值的對齊 「值以頭像 / Tag 開頭時,頭像 / Tag 置中在值的第一行,不把標籤往下拉,也不撐高那一行」 sha:e618a27c0097
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#標籤與值的對齊 「第一排中線落在那一行的中線上、其後往下長;只有一排時結果就是置中、列高等於純文字列」 sha:e618a27c0097
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#標籤與值的對齊 「換行的一組 Tag 排距與 4px 差 ≤ 0.5px,最後一排下緣不超過自己這一列的下緣」 sha:e618a27c0097
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#標籤與值的對齊 「本元件再照第 3 點同一條式子上下各收 (1lh − 頭像直徑)/2 —— 頭像置中在值的第一行、列高等於純文字列」 sha:e618a27c0097
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#標籤與值的對齊 「直徑只收一行字裡用的兩檔 20 / 24」 sha:e618a27c0097
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#放進一行字裡 「**外框靠行頂(`align-top`)**:外框是沒有字的行內盒(`inline-flex`),照預設的基線放時,盒底坐在字的基線上,那一行底下多出字母下伸那一截」 sha:6be7bbe2e677
 * @implements-reviewed 2026-12-19: 0.1.0-beta.168 BL-642「標籤與值的對齊」做法第 2 點補「頭像直接放」一條、疊加組合表補一列、量測段的格子清單補「直接放的頭像」;本檔前四條宣告引的句子一字未改,判定同時擴:水平也插「直接放的頭像」那一格、對照組 ⑤ 多紅這一格、新增 ⑨ 與直徑對照
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#Vertical orientation 「2px 量到值第一行畫出來的東西的頂:字是行框的頂,頭像 / Tag 是它自己的盒頂」 sha:e597f676c78e
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#Vertical orientation 「頭像頂到標籤行框仍是 2px,值那一行仍是一行字高、不撐高」 sha:e597f676c78e
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#Vertical orientation 「頂在 2px,值那一格的高 = 它本身的高(Tag、頭像都是 24px),底下不多出照基線放時字母下伸那一截」 sha:e597f676c78e
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#Vertical orientation 「值是 Tag 或頭像的格,dd 底比值裡頭像 / Tag 的底多出的那一截 ≤ 0.5px」 sha:e597f676c78e
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#Vertical orientation 「標籤行框底到值第一行的頂與 2px 差 ≤ 0.5px;值以頭像開頭的兩格(人員、多人頭像疊),值那一行(值的第一個子項,不含往下推的那一截)的高與一行字差 ≤ 0.5px」 sha:e597f676c78e
 * @implements-reviewed 2026-12-17: 0.1.0-beta.168 BL-599 把「第一行中線」原則收成 element-anatomy.spec.md「第一行中線」一份正本,本段只多一句指向正本與本元件的錨線值;本檔宣告實作的句子一字未改,判定不用改;另把做法第 2 點「以盒底坐在字的基線上」改成「頭像的底坐在字的基線上」並寫出 6.5 = 字母下伸 5 + 頭像溢出格子 1.5(dl2 規格核對非必修①),量的性質與門檻不變
 * @gate-contract
 *   保證: DescriptionList horizontal 的每一列,標籤第一行的字與值第一行的字在同一條基線上(差 ≤ 0.5px);值以頭像開頭時,
 *         頭像中線對標籤第一行中線(差 ≤ 0.5px);值以頭像開頭的列(人員兩格、多人頭像疊)與只有一排 Tag 的列(帶圖示 / 不帶圖示 / 同一排兩個)
 *         列高 = 純文字列(差 ≤ 0.5px);
 *         換成多排的一組 Tag 排距 = 4px(差 ≤ 0.5px)、最後一排下緣不超過這一列的底線(divided 開)或下一列的頂(divided 關)。
 *         量展示頁「工單詳情」九格,另插一格直接放進 dd 的頭像(量具自己插,BL-642;值 = Avatar 根元素本身,中線對標籤、列高 = 純文字列),divided 開與關各一次;
 *         直接放的頭像收法列的直徑 = item-anatomy.tsx AVATAR_SIZE.inline 的值、每一檔收自己的直徑(讀原始碼比對,不開瀏覽器)。
 *         直式(0.1.0-beta.168 起):展示頁「費用申請單」六格(人員、多人頭像疊、帶圖示 / 不帶圖示 Tag、純文字、兩行描述),標籤行框底到值第一行的頂
 *         (字 = 行框頂、頭像 / Tag = 盒頂)與 2px 差 ≤ 0.5px;值以頭像開頭的兩格,值那一行(dd 的第一個子項)的高與一行字差 ≤ 0.5px(不撐高;往下推的 1.5px 是 dd 的一部分、不是那一行的高);
 *         另插一格直接放進 dd 的頭像(量具自己插,BL-623),值是 Tag 或頭像的格 dd 底比值裡頭像 / Tag 的底多出的那一截 ≤ 0.5px(值那一格的高 = 它本身的高)。
 *   紅: 任一格超過上面的差 → 指名哪一面(divided 開 / 關)、哪一格、量了什麼、差幾 px,exit 1;直徑不符 → 指名哪一檔,exit 1。
 *       --selftest 先跑直徑的三組對照(現行必綠;拿掉 20 那一檔、24 收成 20 的量必紅),再跑九組畫面對照:
 *       ① 列打回修前 `items-baseline` → 人員兩格必紅(修前實測約 6.5px,下游回報「約 6px」),字的兩格必不紅
 *          (多人頭像疊靠行頂之後,值那一行的基線跟純文字行一樣,列打回基線對齊也不歪,改由 ⑤ 量);
 *       ② 拿掉 Tag 的收法(一個與一組)→ 四格 Tag 必紅(列被撐高 / 第一排低 1.5px),字與人員格必不紅;
 *       ③ 一個 Tag 不靠行頂、照基線放 → 帶圖示 Tag 必紅(以圖示合成基線,列被撐高 2.5px),字、不帶圖示 Tag、同一排兩個必不紅;
 *       ④ 一組 Tag 改收在每個 Tag 身上 → 多排那一格必紅(排距只剩 1px),字、同一排兩個、單一 Tag 必不紅;
 *       ⑤ 值底下直接放的行內盒照基線放(拿掉頭像疊與 Avatar 外框的 `align-top`)→ 多人頭像疊、直接放的頭像必紅(沒有字的行內盒以盒底坐在字的基線上,列被撐高 6.5px),
 *          字、人員兩格、不帶圖示 Tag、同一排兩個必不紅;
 *       ⑥ 直式拿掉頭像值的往下推(修前寫法)→ 人員、多人頭像疊必紅(頭像頂離標籤行框只剩 0.5px),字、兩行、兩格 Tag 必不紅;
 *       ⑦ 直式整行撐高(格子不限一行高、頭像與名字置中,2026-05-17 前的排法)→ 人員、多人頭像疊必紅(值那一行 24px,比一行字多 3px),
 *          字、兩行、兩格 Tag 必不紅;
 *       ⑧ 直式值底下直接放的 Tag / 頭像照基線放(拿掉靠行頂,修前寫法)→ 帶圖示 Tag、直接放的頭像必紅(下面多出字母下伸那一截,
 *          修前實測 1px / 5px),字、兩行、不帶圖示 Tag(24px 剛好放得下)、人員必不紅;
 *       ⑨ 拿掉水平直接放的頭像的收法(只剩靠行頂)→ 直接放的頭像必紅(24 的外框靠行頂、列被撐高 3px、中線低 1.5px),字、人員兩格、多人頭像疊、三格單排 Tag 必不紅
 *          —— 九組都成立才 exit 0。
 *   綠: 每一格都在差之內。只量像素(插一個 0×0 的行內探針取基線、取盒子的中線與上下緣),不看 class;等那一列本身出現、版面靜止才量,
 *       跟機器快慢無關;同一份建置重複跑結果相同。
 *   儀器失效(exit 1,不是產品裁決): story 開不起來、九格(直式六格)少了任一格、插不進「直接放的頭像」那一格(或它的圖解碼失敗)、直式那一頁的列不是上下排、兩行描述沒有真的換成兩行、多排那一格沒有真的換成 ≥ 2 排、
 *         同一排那一格不是一排、找不到值的字或頭像、頭像沒載到圖片、中文字型前提不成立。
 *
 * 由來(2026-12-16,0.1.0-beta.168 dl 包;多人頭像疊的列高同日 dl2 包補,BL-598):下游 workspace 回報值以非文字元素開頭的 DescriptionItem(水平)基線歪約 6px。
 * 根因:列用 `items-baseline`,PersonDisplay 的第一個子項是頭像(沒有字),flex 容器的基線以頭像盒底合成,標籤被拉到頭像底。
 * 修在列(description-list.tsx 改 `items-start`,錨線 = 文字一行;Field「Control area」核心原則),不在 PersonDisplay 補;
 * 值裡的 Tag(一個或一組)照 Field 第一排錨點規則、錨高換成文字一行:靠行頂、上下各收 (1lh − 24)/2,排距照 tag.spec gap-1。
 *
 * 量法:
 *   基線 = 在第一個有字的文字節點前插一個 0×0、vertical-align: baseline 的 inline-block,它的底就是那一行的基線(量完拿掉);
 *          頭像裡的縮寫字(圖還沒載到時)、sr-only、aria-hidden 的字不算「值的字」。文字節點的父層是 flex / grid 時先包一層行內 span 再插,
 *          免得探針自己變成一個 flex 子項被置中。
 *   中線 = 標籤:dt 的頂 + 一行行高的一半;值:第一個 [data-avatar-size](頭像)盒子的上下中點。
 *   兩行描述先確認值真的排成 ≥ 2 行(Range 的每行矩形),否則判儀器失效 —— 沒換行就沒量到「對第一行」。
 *   Tag 的排 = 值裡 [data-tag-root] 依盒頂分組;排距 = 下一排最高的頂 − 這一排最低的底。頭像要是圖片(<img>),縮寫字的頭像量不到修前那 6.5px。
 *
 * 中文字型:量字的基線與行高,前提是中文由真的中文字型畫(scripts/lib/cjk-font-probe.mjs probeCjkFont);前提不成立 = 儀器失效。
 *
 * 直式那一面的由來(2026-12-17,0.1.0-beta.168):user 拿 workspace 簽核畫面問直式頭像與標籤的距離;2026-05-17 起 PersonDisplay 把頭像
 * 包進一行高格子(上下各溢出 1.5px),上溢出吃掉標籤 → 值的 2px、只剩 0.5px(之前 2px)。修在 dd(description-list.tsx VALUE_PREFIX_TOP 往下推上溢出量)。
 *
 * 用法:node scripts/gates/browser/description-item-first-line-invariant.mjs [--static=<dir>] [--selftest]
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { launchBrowser, openStory, StoryRenderInstrumentError } from '../../lib/launch-browser.mjs'
import { describeCjkFont, probeCjkFont } from '../../lib/cjk-font-probe.mjs'

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const arg = (name, fallback) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback
const SELFTEST = process.argv.includes('--selftest')
const root = path.resolve(REPO, arg('static', 'storybook-static'))

// @value-source: packages/design-system/src/components/DescriptionList/description-list.spec.md 「標籤與值第一行的字基線差 ≤ 0.5px」
const FIRST_LINE_TOLERANCE_PX = 0.5
// @value-source: packages/design-system/src/components/Tag/tag.spec.md 「Tag 與 Tag 之間：`gap-1`（4px）」
const TAG_ROW_GAP_PX = 4

// @value-source: packages/design-system/src/components/DescriptionList/description-list.spec.md 「`--item-gap-label-desc-reading` token(2px)」
const LABEL_VALUE_GAP_PX = 2

// 水平:每一格量什麼:text = 字的基線;avatar = 頭像中線;oneRow = 只有一行(頭像或一排 Tag)、列高 = 純文字列;rows = 多排 Tag 的排距與下緣;lines = 值要排成幾行
const H_CELLS = {
  text: { label: '純文字', text: true },
  'two-line': { label: '兩行描述', text: true, lines: 2 },
  person: { label: '人員(負責人)', text: true, avatar: true, oneRow: true },
  creator: { label: '人員(建立者)', text: true, avatar: true, oneRow: true },
  'avatar-stack': { label: '多人頭像疊', avatar: true, oneRow: true },
  // 範例頁沒有這一格:量具插一列,值 = 「人員(負責人)」那格頭像的外層(Avatar 根元素)複本直接放進 dd(BL-642;同直式那一格,不改範例)
  'avatar-direct': { label: '直接放的頭像', avatar: true, oneRow: true, injected: true },
  'tag-icon': { label: '帶圖示 Tag', text: true, oneRow: true },
  'tag-plain': { label: '不帶圖示 Tag', text: true, oneRow: true },
  'tag-row': { label: '同一排兩個 Tag', text: true, oneRow: true },
  'tag-wrap': { label: '多排的一組 Tag', text: true, rows: true },
}
// 直式:lead = 值第一行畫出來的是什麼(字 = 行框頂、頭像 / Tag = 它自己的盒頂),量標籤行框底到它的頂;頭像開頭的另量值那一行(dd 的第一個子項)的高 = 一行字(不撐高)
const V_CELLS = {
  text: { label: '純文字', lead: 'text' },
  'two-line': { label: '兩行描述', lead: 'text', lines: 2 },
  person: { label: '人員(申請人)', lead: 'avatar' },
  'avatar-stack': { label: '多人頭像疊', lead: 'avatar' },
  'tag-icon': { label: '帶圖示 Tag', lead: 'tag' },
  'tag-plain': { label: '不帶圖示 Tag', lead: 'tag' },
  // 範例頁沒有這一格:量具在「不帶圖示 Tag」那一列後面插一列,值換成「人員」那格頭像的外層(Avatar 根元素)複本,直接放進 dd(BL-623;不改範例)
  'avatar-direct': { label: '直接放的頭像', lead: 'avatar', injected: true },
}
const PAGES = {
  // divided 開(story 預設)與關(Storybook 網址帶 args)各量一次 —— 規格 M5:divided 只加上下內距與底線,不改對齊
  horizontal: {
    story: 'design-system-components-descriptionlist-展示--ticket-detail',
    faces: [{ face: 'divided 開', query: '' }, { face: 'divided 關', query: '&args=divided:!false' }],
    cells: H_CELLS,
  },
  vertical: { story: 'design-system-components-descriptionlist-展示--expense-approval', faces: [{ face: '直式', query: '' }], cells: V_CELLS },
}
// 水平值裡直接放的頭像收法(description-list.tsx VALUE_AVATAR_LINE)列的直徑 = 一行字裡用的頭像直徑(item-anatomy.tsx AVATAR_SIZE.inline 的值),
// 每一檔收的量 = 它自己的直徑(description-list.spec.md「標籤與值的對齊」做法第 2 點「直徑只收一行字裡用的兩檔 20 / 24」)。純文字比對、不開瀏覽器;
// 上面九格只插得出 24 的頭像(範例頁人員格的直徑),20 那一檔由這一題守寫法、由同一條 line-bleed 式子守幾何(test-line-anchor-utilities)。
// 回不符的理由(空 = 相符)。
function avatarLineSizeMismatch(dlSource, anatomySource) {
  const problems = []
  const line = dlSource.match(/const VALUE_AVATAR_LINE = "([^"]*)"/)
  if (!line) return ['description-list.tsx 找不到 VALUE_AVATAR_LINE']
  const pairs = [...line[1].matchAll(/data-avatar-size='(\d+)'\]\)\]:line-bleed-\[(\d+)px\]/g)].map((m) => [Number(m[1]), Number(m[2])])
  for (const [size, bleed] of pairs) if (size !== bleed) problems.push(`直徑 ${size} 的頭像收的是 ${bleed}px 的量(要等於自己的直徑)`)
  const inline = anatomySource.match(/inline:\s*\{([^}]*)\}/)
  if (!inline) return [...problems, 'item-anatomy.tsx 找不到 AVATAR_SIZE.inline']
  const want = [...new Set([...inline[1].matchAll(/:\s*(\d+)/g)].map((m) => Number(m[1])))].sort((x, y) => x - y)
  const got = [...new Set(pairs.map(([size]) => size))].sort((x, y) => x - y)
  if (want.join(',') !== got.join(',')) problems.push(`收法列的直徑 ${got.join(' / ') || '(無)'} ≠ AVATAR_SIZE.inline 的 ${want.join(' / ')}`)
  return problems
}
const DL_SOURCE = readFileSync(path.join(REPO, 'packages/design-system/src/components/DescriptionList/description-list.tsx'), 'utf8')
const ANATOMY_SOURCE = readFileSync(path.join(REPO, 'packages/design-system/src/patterns/element-anatomy/item-anatomy.tsx'), 'utf8')

// 對照組(--selftest):把修法拿掉一塊,該紅的格要紅、不該紅的格不紅
const SABOTAGES = [
  { page: 'horizontal', name: '① 列打回修前 items-baseline', css: '[data-alignment-cell]{align-items:baseline!important}', mustRed: ['person', 'creator'], mustStay: ['text', 'two-line'] },
  { page: 'horizontal', name: '② 拿掉 Tag 的收法(一個與一組)', css: '[data-alignment-cell]>dd>*{margin-block:0!important}', mustRed: ['tag-icon', 'tag-plain', 'tag-row', 'tag-wrap'], mustStay: ['text', 'two-line', 'person'] },
  { page: 'horizontal', name: '③ 一個 Tag 不靠行頂(照基線放)', css: '[data-alignment-cell]>dd>[data-tag-root]{vertical-align:baseline!important}', mustRed: ['tag-icon'], mustStay: ['text', 'tag-plain', 'tag-row'] },
  { page: 'horizontal', name: '④ 一組 Tag 改收在每個 Tag 身上', css: '[data-alignment-cell]>dd>:has(>[data-tag-root]){margin-block:0!important}[data-alignment-cell]>dd>*>[data-tag-root]{margin-block:-1.5px!important}', mustRed: ['tag-wrap'], mustStay: ['text', 'tag-row', 'tag-plain', 'tag-icon'] },
  { page: 'horizontal', name: '⑤ 值底下直接放的行內盒照基線放', css: '[data-alignment-cell]>dd>*{vertical-align:baseline!important}', mustRed: ['avatar-stack', 'avatar-direct'], mustStay: ['text', 'person', 'creator', 'tag-plain', 'tag-row'] },
  { page: 'horizontal', name: '⑨ 拿掉直接放的頭像的收法(只靠行頂)', css: '[data-alignment-cell]>dd>:has(>[data-avatar-size]){margin-block:0!important}', mustRed: ['avatar-direct'], mustStay: ['text', 'person', 'creator', 'avatar-stack', 'tag-icon', 'tag-plain', 'tag-row'] },
  { page: 'vertical', name: '⑥ 直式拿掉頭像值的往下推(修前寫法)', css: '[data-alignment-cell]>dd>*{margin-top:0!important}', mustRed: ['person', 'avatar-stack'], mustStay: ['text', 'two-line', 'tag-icon', 'tag-plain'] },
  { page: 'vertical', name: '⑦ 直式整行撐高(格子不限一行高、頭像與名字置中,5/17 前的排法)', css: '[data-alignment-cell]>dd>*{margin-top:0!important;align-items:center!important}[data-alignment-cell]>dd .line-slot{height:auto!important}', mustRed: ['person', 'avatar-stack'], mustStay: ['text', 'two-line', 'tag-icon', 'tag-plain'] },
  { page: 'vertical', name: '⑧ 直式值底下直接放的 Tag / 頭像照基線放(拿掉靠行頂,修前寫法)', css: '[data-alignment-cell]>dd>*{vertical-align:baseline!important}', mustRed: ['tag-icon', 'avatar-direct'], mustStay: ['text', 'two-line', 'tag-plain', 'person'] },
]

const PROBE = (cellKeys) => {
  const skipText = (node) => node.parentElement?.closest('[data-avatar-size],.sr-only,[aria-hidden="true"]')
  const firstText = (rootEl) => {
    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.textContent.trim() && !skipText(n) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP),
    })
    return walker.nextNode()
  }
  // 第一個有字的文字節點那一行的基線(0×0 inline-block 的底);父層是 flex / grid 時先包一層行內 span,探針才在行盒裡
  const baselineOf = (rootEl) => {
    const text = firstText(rootEl)
    if (!text) return null
    const parentDisplay = getComputedStyle(text.parentElement).display
    let wrapper = null
    if (/flex|grid/.test(parentDisplay)) {
      wrapper = document.createElement('span')
      text.parentNode.insertBefore(wrapper, text)
      wrapper.appendChild(text)
    }
    const probe = document.createElement('span')
    probe.style.cssText = 'display:inline-block;width:0;height:0;margin:0;padding:0;border:0;vertical-align:baseline'
    text.parentNode.insertBefore(probe, text)
    const y = probe.getBoundingClientRect().bottom
    probe.remove()
    if (wrapper) { wrapper.parentNode.insertBefore(text, wrapper); wrapper.remove() }
    return y
  }
  const lineCount = (rootEl) => {
    const text = firstText(rootEl)
    if (!text) return 0
    const range = document.createRange()
    range.selectNodeContents(text)
    return new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top))).size
  }
  const out = {}
  for (const key of cellKeys) {
    const row = document.querySelector(`[data-alignment-cell="${key}"]`)
    if (!row) { out[key] = { missing: '找不到這一列' }; continue }
    const dt = row.querySelector('dt')
    const dd = row.querySelector('dd')
    if (!dt || !dd) { out[key] = { missing: '這一列沒有 dt / dd' }; continue }
    const dtRect = dt.getBoundingClientRect()
    const lineHeight = parseFloat(getComputedStyle(dt).lineHeight)
    const labelBaseline = baselineOf(dt)
    const valueBaseline = baselineOf(dd)
    const avatar = dd.querySelector('[data-avatar-size]')
    const avatarRect = avatar ? avatar.getBoundingClientRect() : null
    const rowRect = row.getBoundingClientRect()
    const tagRects = [...dd.querySelectorAll('[data-tag-root]')].map((t) => t.getBoundingClientRect())
    const tagRows = []
    for (const r of tagRects) {
      const hit = tagRows.find((g) => Math.abs(g.top - r.top) < 2)
      if (hit) { hit.bottom = Math.max(hit.bottom, r.bottom) } else tagRows.push({ top: r.top, bottom: r.bottom })
    }
    tagRows.sort((x, y) => x.top - y.top)
    const next = row.nextElementSibling
    const borderBottom = parseFloat(getComputedStyle(row).borderBottomWidth) || 0
    const ddRect = dd.getBoundingClientRect()
    // 值裡畫出來的頭像 / Tag 最低的底(直式「值那一格底下多出的一截」= dd 底 − 它;字的格不量,字的盒子比行框矮)
    const drawnBottoms = [...dd.querySelectorAll('[data-avatar-size],[data-tag-root]')].map((el) => el.getBoundingClientRect().bottom)
    out[key] = {
      align: getComputedStyle(row).alignItems,
      direction: getComputedStyle(row).flexDirection,
      dtBottom: +dtRect.bottom.toFixed(2),
      ddTop: +ddRect.top.toFixed(2),
      ddHeight: +ddRect.height.toFixed(2),
      ddBottom: +ddRect.bottom.toFixed(2),
      drawnBottom: drawnBottoms.length ? +Math.max(...drawnBottoms).toFixed(2) : null,
      valueLineHeight: dd.firstElementChild ? +dd.firstElementChild.getBoundingClientRect().height.toFixed(2) : +ddRect.height.toFixed(2),
      ddLineHeight: parseFloat(getComputedStyle(dd).lineHeight),
      avatarTop: avatarRect ? +avatarRect.top.toFixed(2) : null,
      firstTagTop: tagRects.length ? +Math.min(...tagRects.map((r) => r.top)).toFixed(2) : null,
      baselineDiff: labelBaseline == null || valueBaseline == null ? null : +(valueBaseline - labelBaseline).toFixed(2),
      centerDiff: avatarRect && Number.isFinite(lineHeight) ? +((avatarRect.top + avatarRect.bottom) / 2 - (dtRect.top + lineHeight / 2)).toFixed(2) : null,
      lines: lineCount(dd),
      rowHeight: +rowRect.height.toFixed(2),
      avatarImage: avatar ? Boolean(avatar.querySelector('img')) : null,
      tagRowCount: tagRows.length,
      tagRowGaps: tagRows.slice(1).map((g, i) => +(g.top - tagRows[i].bottom).toFixed(2)),
      // 最後一排下緣的界線:divided 開 = 這一列底線的上緣;關 = 下一列的頂(沒有下一列 = 這一列的底)
      tagBottomOver: tagRows.length ? +(tagRows[tagRows.length - 1].bottom - (borderBottom > 0 ? rowRect.bottom - borderBottom : (next ? next.getBoundingClientRect().top : rowRect.bottom))).toFixed(2) : null,
    }
  }
  return out
}

// 兩頁都插一列「直接放的頭像」(直式 BL-623、水平 BL-642):複製「不帶圖示 Tag」那一列(dt / dd 的 class 就是 DescriptionItem 那個方向的真 class),值換成「人員」那格頭像的外層
// (data-avatar-size 的父層 = Avatar 根元素)複本,直接當 dd 的子項 —— consumer 寫 <DescriptionItem><Avatar /></DescriptionItem> 的 DOM。
// 圖片沿用同一個網址(已載入);等複本的圖解碼完才回 true,否則回儀器失效的理由。
const INJECT_DIRECT_AVATAR = async (labelText) => {
  if (document.querySelector('[data-alignment-cell="avatar-direct"]')) return true
  const base = document.querySelector('[data-alignment-cell="tag-plain"]')
  const avatarRoot = document.querySelector('[data-alignment-cell="person"] [data-avatar-size]')?.parentElement
  if (!base || !avatarRoot) return '找不到「不帶圖示 Tag」那一列或「人員」那格的頭像,插不了這一列'
  const row = base.cloneNode(true)
  row.setAttribute('data-alignment-cell', 'avatar-direct')
  row.querySelector('dt').textContent = labelText
  const dd = row.querySelector('dd')
  dd.replaceChildren(avatarRoot.cloneNode(true))
  base.after(row)
  const img = dd.querySelector('img')
  if (!img) return '頭像複本沒有圖片'
  try { await img.decode() } catch { return '頭像複本的圖片解碼失敗' }
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  return true
}

const server = await startA11yStaticServer({ rootDirectory: root, defaultFile: 'iframe.html' })
// 失敗一律附同源 404 帳本:「儀器沒拿到檔」不得被讀成「沒對齊」
process.once('exit', (code) => { if (code && server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', ')) })
const browser = await launchBrowser()
const context = await browser.newContext({ viewport: { width: 1200, height: 1000 }, deviceScaleFactor: 1 })
const page = await context.newPage()

/** 兩面各量一次;sabotageCss = 對照組要蓋上去的樣式(主跑不帶)。回 { results, instrument }。 */
async function measureFaces(pageKey, sabotageCss) {
  const { story, faces, cells } = PAGES[pageKey]
  const results = []
  const instrument = []
  for (const { face, query } of faces) {
    try {
      // 渲染完成(含 play)+ render-health + 被量的那幾列本身 + 圖片就緒 + 版面連續 10 影格靜止才量(等元素本身,不用固定睡眠)
      await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(story)}&viewMode=story${query}`, {
        waitFor: '[data-alignment-cell="avatar-stack"] [data-avatar-size]', settleFrames: 10, navigationTimeoutMs: 90000, notFound: server.notFound,
      })
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrument.push(`${face}:${error.message}`)
      continue
    }
    const injected = await page.evaluate(INJECT_DIRECT_AVATAR, pageKey === 'vertical' ? '經辦人' : '覆核人')
    if (injected !== true) { instrument.push(`${face} 直接放的頭像:${injected}`); continue }
    const font = await probeCjkFont(page, { within: 'dl' })
    if (!font.ok) { instrument.push(`${face}:${describeCjkFont(font)}`); continue }
    if (sabotageCss) {
      await page.addStyleTag({ content: sabotageCss })
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    }
    const measured = await page.evaluate(PROBE, Object.keys(cells))
    if (pageKey === 'horizontal') {
      const divided = await page.evaluate(() => getComputedStyle(document.querySelector('[data-alignment-cell="text"]')).borderBottomWidth)
      // divided 開 / 關真的是兩種畫面(底線粗細),否則「各量一次」只是同一面量兩次
      if ((face === 'divided 開') !== (parseFloat(divided) > 0)) instrument.push(`${face}:這一面的列底線是 ${divided},跟要量的 divided 狀態對不上(args 沒生效)`)
    }
    for (const [key, spec] of Object.entries(cells)) {
      const m = measured[key]
      if (m?.missing) { instrument.push(`${face} ${spec.label}:${m.missing}`); continue }
      // 直式那一頁的列真的是上下排(標籤在上、值在下),否則量的是別的版面
      if (pageKey === 'vertical' && m.direction !== 'column') { instrument.push(`${face} ${spec.label}:列不是上下排(flex-direction = ${m.direction})`); continue }
      if (spec.lead === 'avatar' && (m.avatarTop == null || m.avatarImage === false)) instrument.push(`${face} ${spec.label}:找不到值的頭像或頭像沒載到圖片`)
      if (spec.lead === 'tag' && m.firstTagTop == null) instrument.push(`${face} ${spec.label}:找不到值的 Tag`)
      if (spec.text && m.baselineDiff == null) instrument.push(`${face} ${spec.label}:找不到值的字或標籤的字,量不到基線`)
      if (spec.avatar && m.centerDiff == null) instrument.push(`${face} ${spec.label}:找不到值的頭像,量不到中線`)
      if (spec.avatar && m.avatarImage === false) instrument.push(`${face} ${spec.label}:頭像沒載到圖片(縮寫字的頭像量不到修前的偏差)`)
      if (spec.lines && m.lines < spec.lines) instrument.push(`${face} ${spec.label}:值只排成 ${m.lines} 行(要 ≥ ${spec.lines} 行才量得到「對第一行」)`)
      // 「只有一排」的前提只對 Tag 格(頭像格沒有 Tag,一行高的頭像本來就只有一行)
      if (spec.oneRow && !spec.avatar && m.tagRowCount !== 1) instrument.push(`${face} ${spec.label}:Tag 排成 ${m.tagRowCount} 排(這一格要只有一排)`)
      if (spec.rows && m.tagRowCount < 2) instrument.push(`${face} ${spec.label}:Tag 只排成 ${m.tagRowCount} 排(要 ≥ 2 排才量得到排距)`)
    }
    results.push({ pageKey, face, font: describeCjkFont(font), measured })
  }
  return { results, instrument }
}

/** 逐格判定;回沒過的 [{ face, key, what, diff }],quiet = 不印每一格。 */
function judge(results, quiet = false) {
  const failed = []
  for (const { pageKey, face, font, measured } of results) {
    const cells = PAGES[pageKey].cells
    const check = (key, what, diff, limit) => {
      const ok = Math.abs(diff) <= limit
      if (!quiet) console.log(`${ok ? '✓' : '✗'} ${face} ${cells[key].label}:${what}差 ${diff}px(≤ ${limit}px)`)
      if (!ok) failed.push({ face, key, what, diff })
    }
    if (pageKey === 'vertical') {
      if (!quiet) console.log(`── ${face}(${font};標籤 → 值 ${LABEL_VALUE_GAP_PX}px 量到值第一行畫出來的東西的頂)`)
      for (const [key, spec] of Object.entries(cells)) {
        const m = measured[key]
        const top = spec.lead === 'avatar' ? m.avatarTop : spec.lead === 'tag' ? m.firstTagTop : m.ddTop
        check(key, `標籤行框底到值第一行的頂(${spec.lead === 'text' ? '字的行框' : spec.lead === 'avatar' ? '頭像' : 'Tag'})與 ${LABEL_VALUE_GAP_PX}px `, +(top - m.dtBottom - LABEL_VALUE_GAP_PX).toFixed(2), FIRST_LINE_TOLERANCE_PX)
        // 頭像開頭:值那一行仍是一行字高(不撐高;下溢出落在 item 之間的間距)
        if (spec.lead === 'avatar' && !spec.injected) check(key, '值那一行的高與一行字', +(m.valueLineHeight - m.ddLineHeight).toFixed(2), FIRST_LINE_TOLERANCE_PX)
        // Tag / 頭像開頭:值那一格的高 = 裡面那個東西本身的高,底下不多出照基線放時的下伸那一截(單向:頭像格子的下溢出落在 item 間距裡,本來就比 dd 底低)
        if (spec.lead !== 'text') check(key, '值那一格底下多出的一截(dd 底 − 值裡頭像 / Tag 的底)', +Math.max(0, m.ddBottom - m.drawnBottom).toFixed(2), FIRST_LINE_TOLERANCE_PX)
      }
      continue
    }
    if (!quiet) console.log(`── ${face}(${font};列的 align-items = ${measured.text.align})`)
    for (const [key, spec] of Object.entries(cells)) {
      const m = measured[key]
      if (spec.text) check(key, '標籤與值第一行的字基線', m.baselineDiff, FIRST_LINE_TOLERANCE_PX)
      if (spec.avatar) check(key, '值的頭像中線與標籤第一行中線', m.centerDiff, FIRST_LINE_TOLERANCE_PX)
      if (spec.oneRow) check(key, '列高與純文字列', +(m.rowHeight - measured.text.rowHeight).toFixed(2), FIRST_LINE_TOLERANCE_PX)
      if (spec.rows) {
        m.tagRowGaps.forEach((gap, i) => check(key, `第 ${i + 1}、${i + 2} 排的排距與 ${TAG_ROW_GAP_PX}px `, +(gap - TAG_ROW_GAP_PX).toFixed(2), FIRST_LINE_TOLERANCE_PX))
        // 單向:最後一排下緣只准在界線之內(超過 = 壓到底線或下一列)
        const over = Math.max(0, m.tagBottomOver)
        check(key, '最後一排下緣超出這一列的界線(底線 / 下一列的頂)', over, FIRST_LINE_TOLERANCE_PX)
      }
    }
  }
  return failed
}

const label = (pageKey, keys) => keys.map((k) => PAGES[pageKey].cells[k].label).join('、')
const sizeProblems = avatarLineSizeMismatch(DL_SOURCE, ANATOMY_SOURCE)
if (!SELFTEST) {
  for (const line of sizeProblems) console.log(`✗ 直接放的頭像收法:${line}`)
  if (sizeProblems.length) { await browser.close(); await server.stop(); process.exit(1) }
  const results = []
  const instrument = []
  for (const pageKey of Object.keys(PAGES)) {
    const measured = await measureFaces(pageKey, null)
    results.push(...measured.results)
    instrument.push(...measured.instrument)
  }
  await browser.close()
  await server.stop()
  if (instrument.length) {
    // 沒量到 ≠ 通過:取樣不完整,本次不下產品判定
    for (const line of instrument) console.log(`✗ 儀器失效 ${line}`)
    console.log('✗ 儀器失效:這不是產品裁決,本次不判定標籤與值的對齊')
    process.exit(1)
  }
  const failed = judge(results)
  const cellCount = results.reduce((n, r) => n + Object.keys(PAGES[r.pageKey].cells).length, 0)
  console.log(failed.length ? `✗ description-item-first-line ${failed.length} 處沒對齊` : `✅ description-item-first-line PASS(水平 2 面 + 直式 1 面,共 ${cellCount} 格;直接放的頭像收法直徑 = AVATAR_SIZE.inline)`)
  process.exit(failed.length ? 1 : 0)
}

let allOk = true
// 直徑那一題的兩面:現行原始碼必綠;拿掉 20 那一檔、或 24 收成 20 的量,必紅
{
  const only24 = DL_SOURCE.replace(/\[&>:has\(>\[data-avatar-size='20'\]\)\]:line-bleed-\[20px\] /, '')
  const wrongBleed = DL_SOURCE.replace("[data-avatar-size='24'])]:line-bleed-[24px]", "[data-avatar-size='24'])]:line-bleed-[20px]")
  const cases = [['現行原始碼', DL_SOURCE, false], ['拿掉 20 那一檔', only24, true], ['24 收成 20 的量', wrongBleed, true]]
  for (const [name, src, mustRed] of cases) {
    const red = avatarLineSizeMismatch(src, ANATOMY_SOURCE).length > 0
    const changed = src !== DL_SOURCE || !mustRed
    const ok = red === mustRed && changed
    console.log(`selftest 直徑對照「${name}」:${red ? '紅' : '綠'}${ok ? '' : ' ✗(期望' + (mustRed ? '紅' : '綠') + (changed ? '' : ',而且對照組沒改到原始碼') + ')'}`)
    if (!ok) allOk = false
  }
}
for (const sabotage of SABOTAGES) {
  const { results, instrument } = await measureFaces(sabotage.page, sabotage.css)
  if (instrument.length) {
    for (const line of instrument) console.log(`✗ 儀器失效(${sabotage.name})${line}`)
    allOk = false
    continue
  }
  const redKeys = new Set(judge(results, true).map((f) => f.key))
  const missed = sabotage.mustRed.filter((k) => !redKeys.has(k))
  const wrongly = sabotage.mustStay.filter((k) => redKeys.has(k))
  console.log(`selftest ${sabotage.name}:紅的格 = ${label(sabotage.page, [...redKeys]) || '無'}`)
  if (missed.length) console.log(`  ✗ ${label(sabotage.page, missed)} 沒紅 —— 量具看不到這個缺陷`)
  if (wrongly.length) console.log(`  ✗ ${label(sabotage.page, wrongly)} 也紅 —— 這幾格不受這塊修法影響,量具誤指`)
  if (missed.length || wrongly.length) allOk = false
}
await browser.close()
await server.stop()
console.log(allOk ? `✓ selftest:${SABOTAGES.length} 組對照該紅的都紅、不該紅的都不紅,量具兩面都成立` : '✗ selftest:對照組不成立')
process.exit(allOk ? 0 : 1)
