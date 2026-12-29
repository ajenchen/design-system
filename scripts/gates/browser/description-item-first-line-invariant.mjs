#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#標籤與值的對齊 「標籤第一行與值第一行內容的中線在同一條錨線上 —— 錨線 = 文字一行(1lh)的中線,值以什麼開頭都一樣」
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#標籤與值的對齊 「值是字時兩邊同一條基線,字級不同(例:總計用 `text-h4`)也照基線」
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#標籤與值的對齊 「值以頭像 / Tag 開頭時,頭像 / Tag 置中在值的第一行,不把標籤往下拉,也不撐高那一行」
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#標籤與值的對齊 「第一排中線落在那一行的中線上、其後往下長;只有一排時結果就是置中、列高等於純文字列」
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#標籤與值的對齊 「字開頭的 Tag 坐在字的基線上,標籤、Tag 裡的字、旁邊的字同一條線」
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#標籤與值的對齊 「換行的一組 Tag 排距與 4px 差 ≤ 0.5px,最後一排下緣不超過自己這一列的下緣」
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#標籤與值的對齊 「本元件再照第 3 點同一條式子上下各收 (1lh − 盒高)/2 —— 置中在值的第一行、列高等於純文字列,任何直徑 / 星高都收:比一行矮的結果為正、比一行高的為負,都不撐高那一行」
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#標籤與值的對齊 「盒高讀元件自己寫在外框上的值:頭像 `--avatar-size`(直徑;`size` 是任意數字,本元件不列直徑)、星列 `--rating-star-size`(星高)」
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#放進一行字裡 「**外框靠行頂(`align-top`)**:外框是沒有字的行內盒(`inline-flex`),照預設的基線放時,盒底坐在字的基線上,那一行底下多出字母下伸那一截」
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#放進一行字裡 「固定尺寸模式的外框寫著自己的直徑 `--avatar-size`(= `size`px;`'fill'` 的直徑由父容器決定,不寫),那一行的主人用它算收法,不必列直徑」
 * @implements packages/design-system/src/components/Rating/rating.spec.md#Size 「比一行字高的星列(md / lg 星 24 放進 21px 的行)要置中、不撐高那一行,由那一行的主人收」
 * @implements packages/design-system/src/components/Rating/rating.spec.md#Size 「星列寫著自己的標記 `data-rating-stars` 與星高 `--rating-star-size`(= 上表的星高),那一行的主人用它算收法;唯讀精簡版不帶」
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#Vertical orientation 「2px 量到值第一行畫出來的東西的頂:字是行框的頂,頭像 / Tag 是它自己的盒頂」
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#Vertical orientation 「頭像頂到標籤行框仍是 2px,值那一行仍是一行字高、不撐高」
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#Vertical orientation 「字開頭的 Tag 照基線、後面接的字同一條線」
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#Vertical orientation 「頂在 2px,值那一格的高 = 它本身的高(Tag、頭像都是 24px),底下不多出照基線放時字母下伸那一截」
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#Vertical orientation 「值是 Tag 或頭像的格,dd 底比值裡頭像 / Tag 的底多出的那一截 ≤ 0.5px」
 * @implements packages/design-system/src/components/DescriptionList/description-list.spec.md#Vertical orientation 「標籤行框底到值第一行的頂與 2px 差 ≤ 0.5px;值以頭像開頭的兩格(人員、多人頭像疊),值那一行(值的第一個子項,不含往下推的那一截)的高與一行字差 ≤ 0.5px」
 * @gate-contract
 *   保證: DescriptionList horizontal 的每一列,標籤第一行的字與值第一行的字在同一條基線上(差 ≤ 0.5px);值以頭像開頭時,
 *         頭像中線對標籤第一行中線(差 ≤ 0.5px);值以頭像開頭的列(人員兩格、多人頭像疊)與只有一排 Tag 的列(帶圖示 / 不帶圖示 / 同一排兩個)
 *         列高 = 純文字列(差 ≤ 0.5px);
 *         小的 Tag 三格列高比純文字列多不到 1px;換成多排的一組 Tag 排距 = 4px(差 ≤ 0.5px)、列高 = 純文字列 + 第二排以後的高、最後一排下緣不超過這一列的底線(divided 開)或下一列的頂(divided 關)。
 *         量展示頁「工單詳情」九格,另插放大的總計(text-h4;後面接圖示的、後面接 Tag 的各一格)、圖示加字、小的 Tag 三格(一個、一組換行、後面接字;從 Tag 尺寸對照頁取真元件;
 *         Tag 旁邊有字的格,Tag 裡的字與旁邊的字也同一條基線),與直接放進 dd 的沒有字的行內盒(量具自己插,值 = 元件根元素本身,中線對標籤、列高 = 純文字列),divided 開與關各一次:
 *         「人員」那格 24 頭像的複本(BL-642),與從 Avatar / Rating 自己的設計規格頁(尺寸對照)取來的真元件 HTML —— 頭像 20 / 32(Avatar 預設)/ 40、
 *         可以點的評分星列 sm(星 20)/ md(星 24)(BL-642 必修 2、BL-609 必修 1;用真元件輸出,外框上的 --avatar-size / --rating-star-size 是元件自己寫的);
 *         直接放的頭像 / 星列收法讀元件寫在外框上的盒高、不列直徑(讀原始碼比對,不開瀏覽器)。
 *         直式(0.1.0-beta.168 起):展示頁「費用申請單」六格(人員、多人頭像疊、帶圖示 / 不帶圖示 Tag、純文字、兩行描述),標籤行框底到值第一行的頂
 *         (字 = 行框頂、頭像 / Tag = 盒頂)與 2px 差 ≤ 0.5px;值以頭像開頭的兩格,值那一行(dd 的第一個子項)的高與一行字差 ≤ 0.5px(不撐高;往下推的 1.5px 是 dd 的一部分、不是那一行的高);
 *         另插一格直接放進 dd 的頭像(量具自己插,BL-623)與一格 Tag 後面接字(兩段字同一條基線),值是 Tag 或頭像的格 dd 底比值裡頭像 / Tag 的底多出的那一截 ≤ 0.5px(值那一格的高 = 它本身的高)。
 *   紅: 任一格超過上面的差 → 指名哪一面(divided 開 / 關)、哪一格、量了什麼、差幾 px,exit 1;收法改回列直徑 / 少了星列那一條 → 指名哪一條,exit 1。
 *       --selftest 先跑收法原始碼的三組對照(現行必綠;改回只列 20 / 24、拿掉星列那一條必紅),再跑十四組畫面對照:
 *       ① 列打回修前 `items-baseline` → 人員兩格與圖示加字必紅(修前實測約 6.5px,下游回報「約 6px」),字的格必不紅
 *          (多人頭像疊靠行頂之後,值那一行的基線跟純文字行一樣,列打回基線對齊也不歪,改由 ⑤ 量);
 *       ② 拿掉 Tag 的收法(一個與一組)→ 四格 Tag 必紅(列被撐高 / 第一排低 1.5px),字與人員格必不紅;
 *       ③ 一個 Tag 不靠行頂、照基線放 → 帶圖示 Tag 必紅(以圖示合成基線,列被撐高 2.5px),字、不帶圖示 Tag、同一排兩個必不紅;
 *       ④ 一組 Tag 改收在每個 Tag 身上 → 多排那一格必紅(排距只剩 1px),字、同一排兩個、單一 Tag 必不紅;
 *       ⑤ 值底下直接放的行內盒照基線放(拿掉頭像疊與 Avatar / 星列外框的 `align-top`)→ 多人頭像疊、直接放的頭像(24 / 32 / 40)與星列 md 必紅(沒有字的行內盒以盒底坐在字的基線上,列被撐高),
 *          字、人員兩格、不帶圖示 Tag、同一排兩個必不紅;
 *       ⑥ 直式拿掉頭像值的往下推(修前寫法)→ 人員、多人頭像疊必紅(頭像頂離標籤行框只剩 0.5px),字、兩行、兩格 Tag 必不紅;
 *       ⑦ 直式整行撐高(格子不限一行高、頭像與名字置中,2026-05-17 前的排法)→ 人員、多人頭像疊必紅(值那一行 24px,比一行字多 3px),
 *          字、兩行、兩格 Tag 必不紅;
 *       ⑧ 直式值底下直接放的 Tag / 頭像照基線放(拿掉靠行頂,修前寫法)→ 帶圖示 Tag、直接放的頭像必紅(下面多出字母下伸那一截,
 *          修前實測 1px / 5px),字、兩行、不帶圖示 Tag(24px 剛好放得下)、人員必不紅;
 *       ⑨ 拿掉水平直接放的頭像的收法(只剩靠行頂)→ 直接放的頭像 24 / 32 / 40 必紅(24 的外框靠行頂、列被撐高 3px、中線低 1.5px),字、人員兩格、多人頭像疊、三格單排 Tag、兩格星列必不紅;
 *       ⑩ 收法改回只收 20 / 24(本包修前的寫法)→ 直接放的頭像 32 / 40 必紅,24、20、字、人員兩格、兩格星列必不紅;
 *       ⑪ 拿掉直接放的星列的收法(只剩靠行頂)→ 星列 md(星 24)必紅,字、人員、直接放的頭像 24 / 32 / 40、不帶圖示 Tag 必不紅
 *       ⑫ 列一律從頂開始(2026-12-16 到 2026-12-24 的寫法)→ 放大的總計三格必紅(標籤高 4px)、小的一組 Tag 必紅,字、人員、圖示加字、md Tag 必不紅;
 *       ⑬ 字開頭的 Tag 也靠行頂、sm 也照 md 收(同一段時間的寫法)→ 小的 Tag 兩格與放大的總計後面那個 Tag 必紅(Tag 浮高 4–6px),字、md Tag 三格必不紅;
 *       ⑭ 直式字開頭的 Tag 也靠行頂(2026-12-17 到 2026-12-24 的寫法)→ 後面接字那一格必紅(字高 1.5px),字、Tag 兩格、人員必不紅
 *          —— 十四組都成立才 exit 0(20 的頭像與 sm 星列比一行矮 1px,收不收中線都只差 0.5px,⑨ / ⑪ 不列)。
 *   綠: 每一格都在差之內。只量像素(插一個 0×0 的行內探針取基線、取盒子的中線與上下緣),不看 class;等那一列本身出現、版面靜止才量,
 *       跟機器快慢無關;同一份建置重複跑結果相同。
 *   儀器失效(exit 1,不是產品裁決): story 開不起來、九格(直式六格)少了任一格、插不進「直接放的頭像」那一格(或它的圖解碼失敗)、從 Avatar / Rating 尺寸對照頁取不到要插的元件、插進去的星列不是可以點的星列、直式那一頁的列不是上下排、兩行描述沒有真的換成兩行、多排那一格沒有真的換成 ≥ 2 排、
 *         同一排那一格不是一排、找不到值的字或頭像、頭像沒載到圖片、中文字型前提不成立。
 *
 * 由來(2026-12-16,0.1.0-beta.168 dl 包;多人頭像疊的列高同日 dl2 包補,BL-598):下游 workspace 回報值以非文字元素開頭的 DescriptionItem(水平)基線歪約 6px。
 * 根因:列用 `items-baseline`,PersonDisplay 的第一個子項是頭像(沒有字),flex 容器的基線以頭像盒底合成,標籤被拉到頭像底。
 * 修在列(description-list.tsx:有一邊以圖開頭就 `items-start`,錨線 = 文字一行;Field「Control area」核心原則),不在 PersonDisplay 補;
 * 2026-12-24(BL-597 的後續):那時整列都改從頂開始,放大的總計因此比標籤低一截(text-h4 4px)→ 兩邊都是字就照基線。
 * 值裡的 Tag(一個或一組)照 Field 第一排錨點規則、錨高換成文字一行:上下各收 (1lh − 24)/2,排距照 tag.spec gap-1;字開頭的 Tag 照基線、帶圖示的靠行頂
 * (2026-12-24 前每個都靠行頂,小的 Tag 因此浮高 6px、大字後面的 Tag 浮高 4px)。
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

// 水平:每一格量什麼:text = 字的基線;avatar = 頭像中線;oneRow = 只有一行(頭像或一排 Tag)、列高 = 純文字列;rows = 多排 Tag 的排距、下緣與列高(扣掉第二排以後 = 純文字列);rowLimit = 小的 Tag 照基線低一點,列高准多不到 1px;lines = 值要排成幾行
const H_CELLS = {
  text: { label: '純文字', text: true },
  'two-line': { label: '兩行描述', text: true, lines: 2 },
  person: { label: '人員(負責人)', text: true, avatar: true, oneRow: true },
  creator: { label: '人員(建立者)', text: true, avatar: true, oneRow: true },
  'avatar-stack': { label: '多人頭像疊', avatar: true, oneRow: true },
  // 範例頁沒有這三格(訂單摘要的總計、宅配方式):量具插三列,字級與圖示用建置裡既有的 class 與那一格 Tag 的圖示
  'big-text': { label: '放大的總計', text: true, bigger: true, injected: true },
  'big-text-icon': { label: '放大的總計後面接圖示', text: true, bigger: true, injected: true },
  'big-text-tag': { label: '放大的總計後面接 Tag', text: true, bigger: true, beside: true, injected: true },
  'icon-text': { label: '圖示加字', text: true, injected: true },
  // 範例頁沒有這一格:量具插一列,值 = 「人員(負責人)」那格頭像的外層(Avatar 根元素)複本直接放進 dd(BL-642;同直式那一格,不改範例)
  'avatar-direct': { label: '直接放的頭像', avatar: true, oneRow: true, injected: true },
  // 範例頁也沒有這幾格:量具從 Avatar / Rating 自己的設計規格頁「尺寸對照」取真元件的根元素 HTML 插進 dd(FOREIGN_CELLS;BL-642 必修 2、BL-609 必修 1)
  'avatar-direct-20': { label: '直接放的頭像 20', avatar: true, oneRow: true, injected: true },
  'avatar-direct-32': { label: '直接放的頭像 32(Avatar 預設)', avatar: true, oneRow: true, injected: true },
  'avatar-direct-40': { label: '直接放的頭像 40', avatar: true, oneRow: true, injected: true },
  'rating-direct-sm': { label: '直接放的星列 sm(星 20)', rating: true, oneRow: true, injected: true },
  'rating-direct-md': { label: '直接放的星列 md(星 24)', rating: true, oneRow: true, injected: true },
  'tag-icon': { label: '帶圖示 Tag', text: true, oneRow: true },
  'tag-plain': { label: '不帶圖示 Tag', text: true, oneRow: true },
  'tag-row': { label: '同一排兩個 Tag', text: true, oneRow: true },
  // 範例頁沒有這一格(真實工單只有幾個標籤,2026-12-23 BL-891):量具把「同一排兩個 Tag」那一格的 Tag 重複到換成多排
  'tag-wrap': { label: '多排的一組 Tag', text: true, rows: true, injected: true },
  // 小的 Tag:從 Tag 尺寸對照頁取真元件(FOREIGN_SOURCES)。beside = Tag 旁邊有字,Tag 裡的字與那段字同一條基線
  'tag-sm': { label: '小的 Tag', text: true, oneRow: true, rowLimit: 1, injected: true },
  'tag-sm-wrap': { label: '多排的一組小 Tag', text: true, rows: true, rowLimit: 1, injected: true },
  'tag-sm-beside': { label: '小的 Tag 後面接字', text: true, beside: true, oneRow: true, rowLimit: 1, injected: true },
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
  'tag-beside': { label: '不帶圖示 Tag 後面接字', lead: 'tag', beside: true, injected: true },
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
// 水平值裡直接放的頭像 / 星列收法(description-list.tsx VALUE_AVATAR_LINE / VALUE_RATING_LINE)讀元件自己寫在外框上的盒高、不列直徑
// (description-list.spec.md「標籤與值的對齊」做法第 2 點「盒高讀元件自己寫在外框上的值」;Avatar 的 size 是任意數字,列直徑就有收不到的直徑)。
// 純文字比對、不開瀏覽器;瀏覽器那一半量得到的直徑只有插進去的 20 / 24 / 32 / 40,其餘直徑由這一題守寫法、由同一條 line-bleed 式子守幾何(test-line-anchor-utilities)。
// 回不符的理由(空 = 相符)。
function lineBleedSourceProblems({ dl, avatar, rating }) {
  const problems = []
  const avatarLine = dl.match(/const VALUE_AVATAR_LINE = '([^']*)'/)?.[1]
  const ratingLine = dl.match(/const VALUE_RATING_LINE = '([^']*)'/)?.[1]
  if (avatarLine == null) problems.push('description-list.tsx 找不到 VALUE_AVATAR_LINE')
  else {
    if (!/\[&>:has\(>\[data-avatar-size\]\)\]:line-bleed-\[var\(--avatar-size\)\]/.test(avatarLine)) problems.push(`直接放的頭像收法不是讀 --avatar-size(現在是 ${avatarLine})`)
    if (/data-avatar-size='|line-bleed-\[\d/.test(avatarLine)) problems.push(`直接放的頭像收法列了直徑(${avatarLine}):列出來的以外的直徑收不到`)
  }
  if (ratingLine == null) problems.push('description-list.tsx 找不到 VALUE_RATING_LINE(直接放的星列沒有收法)')
  else if (!/\[&>\[data-rating-stars\]\]:line-bleed-\[var\(--rating-star-size\)\]/.test(ratingLine)) problems.push(`直接放的星列收法不是讀 --rating-star-size(現在是 ${ratingLine})`)
  const ddClass = dl.match(/<dd className=\{cn\('text-body text-foreground text-right[^)]*\)\}/)?.[0] ?? ''
  for (const name of ['VALUE_AVATAR_LINE', 'VALUE_RATING_LINE']) if (!ddClass.includes(name)) problems.push(`水平的 dd 沒有套 ${name}`)
  if (!/\['--avatar-size' as string\]: `\$\{numSize\}px`/.test(avatar)) problems.push('avatar.tsx 外框沒有把直徑寫成 --avatar-size(= numSize px)')
  // 外框 = 收 ref 的那個 <div>。分幾條分支不管,但每一條都要認得、都是 rootStyle:有一條認不出來就紅,不當成沒有
  const frames = avatar.split('ref={ref}').length - 1
  const rootStyles = [...avatar.matchAll(/<div ref=\{ref\} className=\{cn\([^>]*?'(?:relative )?inline-flex shrink-0 align-top'[^>]*? style=\{(\w+)\}/g)].map((m) => m[1])
  if (!frames || rootStyles.length !== frames || rootStyles.some((v) => v !== 'rootStyle')) problems.push(`avatar.tsx 每一條外框的 style 都要是 rootStyle(收 ref 的有 ${frames} 條,認得的是 ${rootStyles.join(' / ') || '找不到'})`)
  if (!/data-rating-stars=""/.test(rating)) problems.push('rating.tsx 星列沒有 data-rating-stars 標記')
  if (!/\['--rating-star-size' as string\]: `\$\{iconPx\}px`/.test(rating)) problems.push('rating.tsx 星列沒有把星高寫成 --rating-star-size(= iconPx px)')
  return problems
}
const readSource = (rel) => readFileSync(path.join(REPO, rel), 'utf8')
const SOURCES = {
  dl: readSource('packages/design-system/src/components/DescriptionList/description-list.tsx'),
  avatar: readSource('packages/design-system/src/components/Avatar/avatar.tsx'),
  rating: readSource('packages/design-system/src/components/Rating/rating.tsx'),
}

// 對照組(--selftest):把修法拿掉一塊,該紅的格要紅、不該紅的格不紅
const SABOTAGES = [
  { page: 'horizontal', name: '① 列打回修前 items-baseline', css: '[data-alignment-cell]{align-items:baseline!important}', mustRed: ['person', 'creator', 'icon-text'], mustStay: ['text', 'two-line', 'big-text', 'big-text-icon'] },
  { page: 'horizontal', name: '⑫ 列一律從頂開始', css: '[data-alignment-cell]{align-items:flex-start!important}', mustRed: ['big-text', 'big-text-icon', 'big-text-tag', 'tag-sm-wrap'], mustStay: ['text', 'two-line', 'person', 'icon-text', 'tag-icon', 'tag-plain'] },
  { page: 'horizontal', name: '⑬ 字開頭的 Tag 也靠行頂、sm 也照 md 收', css: '[data-alignment-cell]>dd>[data-tag-root]{vertical-align:top!important;margin-block:calc((1lh - 24px)/2)!important}', mustRed: ['tag-sm', 'tag-sm-beside', 'big-text-tag'], mustStay: ['text', 'big-text', 'tag-icon', 'tag-plain', 'tag-row'] },
  { page: 'horizontal', name: '② 拿掉 Tag 的收法(一個與一組)', css: '[data-alignment-cell]>dd>*{margin-block:0!important}', mustRed: ['tag-icon', 'tag-plain', 'tag-row', 'tag-wrap'], mustStay: ['text', 'two-line', 'person'] },
  { page: 'horizontal', name: '③ 一個 Tag 不靠行頂(照基線放)', css: '[data-alignment-cell]>dd>[data-tag-root]{vertical-align:baseline!important}', mustRed: ['tag-icon'], mustStay: ['text', 'tag-plain', 'tag-row'] },
  { page: 'horizontal', name: '④ 一組 Tag 改收在每個 Tag 身上', css: '[data-alignment-cell]>dd>:has(>[data-tag-root]){margin-block:0!important}[data-alignment-cell]>dd>*>[data-tag-root]{margin-block:-1.5px!important}', mustRed: ['tag-wrap'], mustStay: ['text', 'tag-row', 'tag-plain', 'tag-icon'] },
  { page: 'horizontal', name: '⑤ 值底下直接放的行內盒照基線放', css: '[data-alignment-cell]>dd>*{vertical-align:baseline!important}', mustRed: ['avatar-stack', 'avatar-direct', 'avatar-direct-32', 'avatar-direct-40', 'rating-direct-md'], mustStay: ['text', 'person', 'creator', 'tag-plain', 'tag-row'] },
  { page: 'horizontal', name: '⑨ 拿掉直接放的頭像的收法(只靠行頂)', css: '[data-alignment-cell]>dd>:has(>[data-avatar-size]){margin-block:0!important}', mustRed: ['avatar-direct', 'avatar-direct-32', 'avatar-direct-40'], mustStay: ['text', 'person', 'creator', 'avatar-stack', 'tag-icon', 'tag-plain', 'tag-row', 'rating-direct-sm', 'rating-direct-md'] },
  // 本包修前的寫法只列 20 / 24 兩檔:其他直徑照 0 收
  { page: 'horizontal', name: '⑩ 收法改回只收 20 / 24', css: "[data-alignment-cell]>dd>:has(>[data-avatar-size]):not(:has(>[data-avatar-size='20'],>[data-avatar-size='24'])){margin-block:0!important}", mustRed: ['avatar-direct-32', 'avatar-direct-40'], mustStay: ['text', 'person', 'creator', 'avatar-direct', 'avatar-direct-20', 'rating-direct-sm', 'rating-direct-md'] },
  { page: 'horizontal', name: '⑪ 拿掉直接放的星列的收法(只靠行頂)', css: '[data-alignment-cell]>dd>[role=slider]{margin-block:0!important}', mustRed: ['rating-direct-md'], mustStay: ['text', 'person', 'avatar-direct', 'avatar-direct-32', 'avatar-direct-40', 'tag-plain'] },
  { page: 'vertical', name: '⑥ 直式拿掉頭像值的往下推(修前寫法)', css: '[data-alignment-cell]>dd>*{margin-top:0!important}', mustRed: ['person', 'avatar-stack'], mustStay: ['text', 'two-line', 'tag-icon', 'tag-plain'] },
  { page: 'vertical', name: '⑦ 直式整行撐高(格子不限一行高、頭像與名字置中,5/17 前的排法)', css: '[data-alignment-cell]>dd>*{margin-top:0!important;align-items:center!important}[data-alignment-cell]>dd .line-slot{height:auto!important}', mustRed: ['person', 'avatar-stack'], mustStay: ['text', 'two-line', 'tag-icon', 'tag-plain'] },
  { page: 'vertical', name: '⑧ 直式值底下直接放的 Tag / 頭像照基線放(拿掉靠行頂,修前寫法)', css: '[data-alignment-cell]>dd>*{vertical-align:baseline!important}', mustRed: ['tag-icon', 'avatar-direct'], mustStay: ['text', 'two-line', 'tag-plain', 'tag-beside', 'person'] },
  { page: 'vertical', name: '⑭ 直式字開頭的 Tag 也靠行頂', css: '[data-alignment-cell]>dd>[data-tag-root]{vertical-align:top!important}', mustRed: ['tag-beside'], mustStay: ['text', 'two-line', 'tag-icon', 'tag-plain', 'person'] },
]

const PROBE = (cellKeys) => {
  const skipText = (node) => node.parentElement?.closest('[data-avatar-size],.sr-only,[aria-hidden="true"]')
  const firstText = (rootEl, skip = skipText) => {
    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.textContent.trim() && !skip(n) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP),
    })
    return walker.nextNode()
  }
  // 第一個有字的文字節點那一行的基線(0×0 inline-block 的底);父層是 flex / grid 時先包一層行內 span,探針才在行盒裡
  const baselineOf = (rootEl, skip) => {
    const text = firstText(rootEl, skip)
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
    // Tag 旁邊的字 = 值裡不在 Tag 裡的第一段字
    const tagText = dd.querySelector('[data-tag-root]')
    const tagBaseline = tagText ? baselineOf(tagText) : null
    const besideBaseline = tagText ? baselineOf(dd, (n) => skipText(n) || n.parentElement.closest('[data-tag-root]')) : null
    const avatar = dd.querySelector('[data-avatar-size]')
    const avatarRect = avatar ? avatar.getBoundingClientRect() : null
    // 直接放的星列 = dd 的第一個子項本身(可以點的評分根元素,role=slider);量它的盒子,不靠標記(修前的建置沒有標記也要量得到)
    const stars = dd.firstElementChild?.getAttribute('role') === 'slider' ? dd.firstElementChild : null
    const starsRect = stars ? stars.getBoundingClientRect() : null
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
      valueFontSize: dd.firstElementChild ? parseFloat(getComputedStyle(dd.firstElementChild).fontSize) : null,
      labelFontSize: parseFloat(getComputedStyle(dt).fontSize),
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
      besideDiff: tagBaseline == null || besideBaseline == null ? null : +(tagBaseline - besideBaseline).toFixed(2),
      centerDiff: avatarRect && Number.isFinite(lineHeight) ? +((avatarRect.top + avatarRect.bottom) / 2 - (dtRect.top + lineHeight / 2)).toFixed(2) : null,
      starsCenterDiff: starsRect && starsRect.height > 0 && Number.isFinite(lineHeight) ? +((starsRect.top + starsRect.bottom) / 2 - (dtRect.top + lineHeight / 2)).toFixed(2) : null,
      lines: lineCount(dd),
      rowHeight: +rowRect.height.toFixed(2),
      avatarImage: avatar ? Boolean(avatar.querySelector('img')) : null,
      tagRowCount: tagRows.length,
      extraRowsHeight: tagRows.length ? +(tagRows[tagRows.length - 1].bottom - tagRows[0].bottom).toFixed(2) : 0,
      tagRowGaps: tagRows.slice(1).map((g, i) => +(g.top - tagRows[i].bottom).toFixed(2)),
      // 最後一排下緣的界線:divided 開 = 這一列底線的上緣;關 = 下一列的頂(沒有下一列 = 這一列的底)
      tagBottomOver: tagRows.length ? +(tagRows[tagRows.length - 1].bottom - (borderBottom > 0 ? rowRect.bottom - borderBottom : (next ? next.getBoundingClientRect().top : rowRect.bottom))).toFixed(2) : null,
    }
  }
  return out
}

// 兩頁都插一列「直接放的頭像」(直式 BL-623、水平 BL-642):複製「不帶圖示 Tag」那一列(dt / dd 的 class 就是 DescriptionItem 那個方向的真 class),值換成「人員」那格頭像的外層
// (data-avatar-size 的父層 = Avatar 根元素)複本,直接當 dd 的子項 —— consumer 寫 <DescriptionItem><Avatar /></DescriptionItem> 的 DOM。
// 水平再插 FOREIGN_CELLS:值 = 從 Avatar / Rating 尺寸對照頁取來的真元件根元素 HTML(同一份建置、同一份樣式表;外框上的自訂屬性是元件自己寫的,量具不補)。
// 圖片沿用同一個網址;等每一張圖解碼完才回 true,否則回儀器失效的理由。
const INJECT_DIRECT_CELLS = async ({ labelText, foreign }) => {
  if (document.querySelector('[data-alignment-cell="avatar-direct"]')) return true
  const base = document.querySelector('[data-alignment-cell="tag-plain"]')
  const avatarRoot = document.querySelector('[data-alignment-cell="person"] [data-avatar-size]')?.parentElement
  if (!base || !avatarRoot) return '找不到「不帶圖示 Tag」那一列或「人員」那格的頭像,插不了這一列'
  let after = base
  const insert = (key, label, fill) => {
    const row = base.cloneNode(true)
    row.setAttribute('data-alignment-cell', key)
    row.querySelector('dt').textContent = label
    fill(row.querySelector('dd'))
    after.after(row)
    after = row
    return row
  }
  // 多排的一組 Tag(只有水平頁有「同一排兩個 Tag」那一格):同一個外層、同一批 Tag 重複到放不下一排
  const tagRow = document.querySelector('[data-alignment-cell="tag-row"] dd > *')
  if (tagRow) {
    const wrapped = insert('tag-wrap', '標籤', (dd) => {
      const group = tagRow.cloneNode(true)
      for (let i = 0; i < 6; i++) for (const tag of tagRow.children) group.append(tag.cloneNode(true))
      dd.replaceChildren(group)
    })
    const tops = new Set([...wrapped.querySelectorAll('dd > * > *')].map((tag) => Math.round(tag.getBoundingClientRect().top)))
    if (tops.size < 2) return '重複後的一組 Tag 沒有換成多排,量不到多排那一格'
  }
  const icon = document.querySelector('[data-alignment-cell="tag-icon"] dd svg')
  if (tagRow) {
    if (!icon) return '找不到「帶圖示 Tag」那一格的圖示,插不了「圖示加字」'
    const span = (className, ...content) => { const el = document.createElement('span'); el.className = className; el.append(...content); return el }
    insert('big-text', '總計', (dd) => dd.replaceChildren(span('text-h4', 'NT$12,480')))
    insert('big-text-icon', '總計', (dd) => dd.replaceChildren(span('text-h4', 'NT$12,480'), icon.cloneNode(true)))
    insert('big-text-tag', '總計', (dd) => dd.replaceChildren(span('text-h4', 'NT$12,480'), ' ', document.querySelector('[data-alignment-cell="tag-plain"] dd [data-tag-root]').cloneNode(true)))
    insert('icon-text', '配送方式', (dd) => dd.replaceChildren(span('inline-flex items-center gap-1', icon.cloneNode(true), span('', '宅配'))))
  }
  if (!tagRow) insert('tag-beside', '狀態', (dd) => dd.append(' 12 月 24 日'))
  insert('avatar-direct', labelText, (dd) => dd.replaceChildren(avatarRoot.cloneNode(true)))
  for (const { key, label, html, repeat, after: words } of foreign) {
    insert(key, label, (dd) => {
      dd.innerHTML = html
      if (repeat) {
        const group = tagRow.cloneNode(false)
        for (let i = 0; i < repeat; i++) group.append(dd.firstElementChild.cloneNode(true))
        dd.replaceChildren(group)
      }
      if (words) dd.append(` ${words}`)
    })
  }
  for (const key of ['avatar-direct', ...foreign.map((f) => f.key)]) {
    const row = document.querySelector(`[data-alignment-cell="${key}"]`)
    if (!row.querySelector('dd > *')) return `插進去的「${key}」那一格是空的`
    for (const img of row.querySelectorAll('dd img')) {
      try { await img.decode() } catch { return `「${key}」那一格的頭像圖片解碼失敗` }
    }
    if (key.startsWith('avatar') && !row.querySelector('dd img')) return `「${key}」那一格的頭像沒有圖片`
  }
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  return true
}

// 從元件自己的尺寸對照頁取真元件根元素的 HTML(BL-642 必修 2、BL-609 必修 1):頭像要帶圖片的那一個(縮寫字的頭像量不到照基線放的偏差)、星列 = 可以點的那一個
const FOREIGN_SOURCES = [
  { story: 'design-system-components-avatar-設計規格--size-matrix', waitFor: '[data-avatar-size="40"] img', cells: [
    { key: 'avatar-direct-20', label: '回報人', pick: { avatar: '20' } },
    { key: 'avatar-direct-32', label: '指派給', pick: { avatar: '32' } },
    { key: 'avatar-direct-40', label: '專案負責人', pick: { avatar: '40' } },
  ] },
  { story: 'design-system-components-rating-設計規格--size-matrix', waitFor: '[role="slider"][data-size="md"]', cells: [
    { key: 'rating-direct-sm', label: '服務評分', pick: { stars: 'sm' } },
    { key: 'rating-direct-md', label: '滿意度', pick: { stars: 'md' } },
  ] },
  { story: 'design-system-components-tag-設計規格--size-matrix', waitFor: '[data-tag-root]', cells: [
    { key: 'tag-sm', label: '付款狀態', pick: { tag: 20 } },
    { key: 'tag-sm-wrap', label: '分類', pick: { tag: 20 }, repeat: 30 },
    { key: 'tag-sm-beside', label: '出貨狀態', pick: { tag: 20 }, after: '12 月 24 日' },
  ] },
]
// Tag 認畫出來的高(sm = 20)、要字開頭的那一個
const HARVEST = (cells) => cells.map(({ key, label, pick, ...rest }) => {
  const el = pick.avatar
    ? [...document.querySelectorAll(`[data-avatar-size="${pick.avatar}"]`)].find((a) => a.querySelector('img'))?.parentElement
    : pick.tag
      ? [...document.querySelectorAll('[data-tag-root]')].find((t) => t.getBoundingClientRect().height === pick.tag && t.firstElementChild?.hasAttribute('data-tag-text'))
      : document.querySelector(`[role="slider"][data-size="${pick.stars}"]`)
  return { key, label, html: el ? el.outerHTML : null, ...rest }
})

const server = await startA11yStaticServer({ rootDirectory: root, defaultFile: 'iframe.html' })
// 失敗一律附同源 404 帳本:「儀器沒拿到檔」不得被讀成「沒對齊」
process.once('exit', (code) => { if (code && server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', ')) })
const browser = await launchBrowser()
const context = await browser.newContext({ viewport: { width: 1200, height: 1000 }, deviceScaleFactor: 1 })
const page = await context.newPage()

/** 取 FOREIGN_SOURCES 的真元件 HTML;回 { foreign, instrument } */
async function harvestForeign() {
  const foreign = []
  const instrument = []
  for (const { story, waitFor, cells } of FOREIGN_SOURCES) {
    try {
      await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(story)}&viewMode=story`, { waitFor, settleFrames: 10, navigationTimeoutMs: 90000, notFound: server.notFound })
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrument.push(`取要插的真元件(${story}):${error.message}`)
      continue
    }
    for (const cell of await page.evaluate(HARVEST, cells)) {
      if (!cell.html) instrument.push(`取要插的真元件:${story} 找不到「${H_CELLS[cell.key].label}」要的元件`)
      else foreign.push(cell)
    }
  }
  return { foreign, instrument }
}
const HARVESTED = await harvestForeign()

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
    if (HARVESTED.instrument.length) { instrument.push(...HARVESTED.instrument.map((line) => `${face} ${line}`)); continue }
    const foreign = HARVESTED.foreign.filter((f) => f.key in cells)
    const injected = await page.evaluate(INJECT_DIRECT_CELLS, { labelText: pageKey === 'vertical' ? '經辦人' : '覆核人', foreign })
    if (injected !== true) { instrument.push(`${face} 插列:${injected}`); continue }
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
      if (spec.bigger && !(m.valueFontSize > m.labelFontSize)) instrument.push(`${face} ${spec.label}:值的字(${m.valueFontSize}px)沒有比標籤(${m.labelFontSize}px)大,量不到放大的字`)
      if (spec.lead === 'avatar' && (m.avatarTop == null || m.avatarImage === false)) instrument.push(`${face} ${spec.label}:找不到值的頭像或頭像沒載到圖片`)
      if (spec.lead === 'tag' && m.firstTagTop == null) instrument.push(`${face} ${spec.label}:找不到值的 Tag`)
      if (spec.text && m.baselineDiff == null) instrument.push(`${face} ${spec.label}:找不到值的字或標籤的字,量不到基線`)
      if (spec.beside && m.besideDiff == null) instrument.push(`${face} ${spec.label}:找不到 Tag 裡的字或旁邊的字,量不到兩段字的基線`)
      if (spec.avatar && m.centerDiff == null) instrument.push(`${face} ${spec.label}:找不到值的頭像,量不到中線`)
      if (spec.avatar && m.avatarImage === false) instrument.push(`${face} ${spec.label}:頭像沒載到圖片(縮寫字的頭像量不到修前的偏差)`)
      if (spec.rating && m.starsCenterDiff == null) instrument.push(`${face} ${spec.label}:值的第一個子項不是可以點的星列(或高 0),量不到中線`)
      if (spec.lines && m.lines < spec.lines) instrument.push(`${face} ${spec.label}:值只排成 ${m.lines} 行(要 ≥ ${spec.lines} 行才量得到「對第一行」)`)
      // 「只有一排」的前提只對 Tag 格(頭像格沒有 Tag,一行高的頭像本來就只有一行)
      if (spec.oneRow && !spec.avatar && !spec.rating && m.tagRowCount !== 1) instrument.push(`${face} ${spec.label}:Tag 排成 ${m.tagRowCount} 排(這一格要只有一排)`)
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
        if (spec.beside) check(key, 'Tag 裡的字與旁邊的字的基線', m.besideDiff, FIRST_LINE_TOLERANCE_PX)
        if (spec.lead !== 'text') check(key, '值那一格底下多出的一截(dd 底 − 值裡頭像 / Tag 的底)', +Math.max(0, m.ddBottom - m.drawnBottom).toFixed(2), FIRST_LINE_TOLERANCE_PX)
      }
      continue
    }
    if (!quiet) console.log(`── ${face}(${font};列的 align-items = ${measured.text.align})`)
    for (const [key, spec] of Object.entries(cells)) {
      const m = measured[key]
      if (spec.text) check(key, '標籤與值第一行的字基線', m.baselineDiff, FIRST_LINE_TOLERANCE_PX)
      if (spec.beside) check(key, 'Tag 裡的字與旁邊的字的基線', m.besideDiff, FIRST_LINE_TOLERANCE_PX)
      if (spec.avatar) check(key, '值的頭像中線與標籤第一行中線', m.centerDiff, FIRST_LINE_TOLERANCE_PX)
      if (spec.rating) check(key, '值的星列中線與標籤第一行中線', m.starsCenterDiff, FIRST_LINE_TOLERANCE_PX)
      if (spec.oneRow || spec.rows) check(key, `列高${spec.rows ? '(扣掉第二排以後)' : ''}與純文字列`, +(m.rowHeight - (spec.rows ? m.extraRowsHeight : 0) - measured.text.rowHeight).toFixed(2), spec.rowLimit ?? FIRST_LINE_TOLERANCE_PX)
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
const sourceProblems = lineBleedSourceProblems(SOURCES)
if (!SELFTEST) {
  for (const line of sourceProblems) console.log(`✗ 直接放的頭像 / 星列收法:${line}`)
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
  if (sourceProblems.length) failed.push(...sourceProblems.map((what) => ({ face: '原始碼', key: 'source', what, diff: null })))
  const cellCount = results.reduce((n, r) => n + Object.keys(PAGES[r.pageKey].cells).length, 0)
  console.log(failed.length ? `✗ description-item-first-line ${failed.length} 處沒對齊` : `✅ description-item-first-line PASS(水平 2 面 + 直式 1 面,共 ${cellCount} 格;直接放的頭像 / 星列收法讀元件寫的盒高)`)
  process.exit(failed.length ? 1 : 0)
}

let allOk = true
// 收法原始碼那一題的兩面:現行原始碼必綠;改回只列 20 / 24(本包修前)、拿掉星列那一條、Avatar 外框不寫直徑或有一條沒套到,必紅
{
  const OLD_AVATAR_LINE = "const VALUE_AVATAR_LINE = \"[&>:has(>[data-avatar-size='20'])]:line-bleed-[20px] [&>:has(>[data-avatar-size='24'])]:line-bleed-[24px]\""
  const listed = { ...SOURCES, dl: SOURCES.dl.replace(/const VALUE_AVATAR_LINE = '[^']*'/, OLD_AVATAR_LINE) }
  const noRating = { ...SOURCES, dl: SOURCES.dl.replace(', VALUE_RATING_LINE)}', ')}') }
  const noVar = { ...SOURCES, avatar: SOURCES.avatar.replace("['--avatar-size' as string]: `${numSize}px`, ", '') }
  const plainStyle = { ...SOURCES, avatar: SOURCES.avatar.replaceAll('style={rootStyle}', 'style={style}') }
  // 多一條外框分支、忘了套:現有的那一條還是對的,照樣要紅。兩種寫法各一:認得但套錯、認不出來
  const branch = (frame) => ({ ...SOURCES, avatar: SOURCES.avatar.replace('const baseEl = (', () => `const bare = ${frame}\n    const baseEl = (`) })
  const secondFrame = branch("<div ref={ref} className={cn('inline-flex shrink-0 align-top', boxClass, className)} style={style} {...props}>{avatarEl}</div>")
  const unknownFrame = branch('<div ref={ref} className={className} style={rootStyle} {...props}>{avatarEl}</div>')
  const cases = [['現行原始碼', SOURCES, false], ['改回只列 20 / 24', listed, true], ['拿掉星列那一條', noRating, true], ['Avatar 外框不寫直徑', noVar, true],
    ['Avatar 外框改用沒有直徑的 style', plainStyle, true], ['Avatar 多一條外框、沒套直徑', secondFrame, true], ['Avatar 多一條外框、寫法認不出來', unknownFrame, true]]
  for (const [name, src, mustRed] of cases) {
    const red = lineBleedSourceProblems(src).length > 0
    const changed = !mustRed || Object.keys(SOURCES).some((k) => src[k] !== SOURCES[k])
    const ok = red === mustRed && changed
    console.log(`selftest 收法原始碼對照「${name}」:${red ? '紅' : '綠'}${ok ? '' : ' ✗(期望' + (mustRed ? '紅' : '綠') + (changed ? '' : ',而且對照組沒改到原始碼') + ')'}`)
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
