#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/Popover/popover.spec.md#定位 「浮層**蓋在錨點上、中心 = 錨點中心**(水平 + 垂直),碰到視窗邊推回、離邊 `collisionPadding` 8」
 * @implements packages/design-system/src/components/Popover/popover.spec.md#邊界案例 「兩關任一關看不到就藏(看不到、點不到)」
 * @implements packages/design-system/src/components/Popover/popover.spec.md#邊界案例 「右鍵選單判**整個觸發區**(ContextMenuTrigger 為了密度登記的),不是定位用的那一點(`../ContextMenu/context-menu.tsx` `ContextMenuAnchor`)—— 指標打開時那一點寬高都是 0,判它會被「沒有版面」判成看不到,滑鼠打開的選單就一律隱形」
 * @implements packages/design-system/src/components/Popover/popover.spec.md#定位 「所以 consumer 把 `virtualRef` 改指另一個元素時,交給 Radix 的包裝也跟著換一個 —— 浮層開著(含收起動畫中又被打開)時換錨點,浮層跟到新錨點,開不開 `coverAnchor` 都一樣」
 * @implements packages/design-system/src/tokens/elevation/elevation.spec.md#擺放 「**開著時觸發元素被推走,浮層跟著它**」
 * @implements packages/design-system/src/components/Coachmark/coachmark.spec.md#目標在畫面外 「每一次打開(第一步也算)目標不在畫面上,元件**先把目標捲進來再開卡片**,consumer 不用自己捲。」
 * @implements packages/design-system/src/components/Coachmark/coachmark.spec.md#目標在畫面外 「- **看不到才捲**:目標在視窗外,或被捲動區整個裁掉(判法 = 卡片藏不藏,`../Popover/popover.spec.md`「邊界案例」)。看得到的目標一格都不捲」
 * @implements packages/design-system/src/components/Coachmark/coachmark.spec.md#目標在畫面外 「- **目標置中,卡片放不下再多捲剛好缺的量**:目標不會停在黏住的頁首、表頭、頁尾底下。比「目標加卡片」還矮的捲動區只管目標,不替卡片讓位」
 * @implements packages/design-system/src/components/Coachmark/coachmark.spec.md#目標在畫面外 「- **一次到位,沒有捲動動畫**:目標看得到,卡片才顯示、才接得到焦點」
 * @implements packages/design-system/src/components/Coachmark/coachmark.spec.md#目標在畫面外 「- **只在打開那一刻捲**:開著時使用者自己捲走,不捲回來」
 * @gate-contract
 *   保證: `PopoverContent coverAnchor`(蓋在錨點上 / 展開型;`packages/design-system/src/components/Popover/popover.spec.md`「蓋在錨點上(展開型)」)
 *         的浮層,畫面上:
 *         C  中心 = 錨點中心(水平 + 垂直);碰到視窗邊被推回、離邊 8px —— 推回的量 = 規格公式算出來的量(容差 1px)。
 *            錨點位置 6 種(四個角落、正中間、視窗下緣中間)× 內容 3 種高(短 / 高 / 比視窗還高),全部逐格量。
 *         H  內容比視窗還高時:浮層高 = 視窗高 − 16(可用高 = 視窗高 − 上下各 8,`tokens/elevation/overlay-geometry.ts`
 *            `OVERLAY_COVER_AVAILABLE_HEIGHT`);標題列固定在浮層頂端、內文區自己捲 —— 內文捲 100px 後標題列位置不變、內文區頂邊 = 標題列底邊。
 *         M  換錨點(2026-11-24 審查必修):**不開減少動態**(收起時浮層還掛著播收起動畫),浮層開著時 consumer 把 virtualRef 改指另一格
 *            → 浮層跟到新的那一格(沒開 coverAnchor:頂邊 = 新錨點底邊 + 8、水平置中;開了:中心 = 新錨點中心)。兩種順序 × 開不開 coverAnchor 共 4 列:
 *            一直開著就換(open)/ 收起動畫中又打開、同時換(closing —— Calendar 示範殼開著時點另一個事件、「+N」浮層開著時點另一格的 +N 的實際順序,
 *            `_calendar-demo.tsx` onEventClick 先把 virtualRef.current 改成 Calendar 交出的 `{ anchor }` 再 setState)。closing 列的前提「重新打開時還是同一個浮層節點(沒卸載)」
 *            沒成立 = 儀器失效,不是通過(減少動態下浮層一收起就卸載,量不到這件事 —— 其他列都在減少動態下量,這 4 列另外切成不減少)。
 *         期望值由本檔照規格算(`clamp(錨點中心 − 一半, 8, 視窗 − 8 − 尺寸)`),不 import 元件常數 —— 讀元件常數就成了自己驗自己。
 *         V  錨點在捲動區裡、貼著捲動區頂(月曆第一週的格子):浮層置中後上緣高過捲動區頂 → 照畫、中心 = 錨點中心(2026-12-03 BL-214 (A))。
 *         D  錨點看不到 → 藏起來:整個捲出捲動區(仍在視窗裡)/ 沒有版面(display:none)。判的是**真的錨點**(`overlay-geometry.ts` `coverAnchorHidden`),
 *            不是交給 Radix 的虛擬矩形 —— `cover-hide-judges-virtual-rect` 突變 = @radix-ui/react-popper 1.4.0 拿虛擬矩形對裁切祖先判(下游 ws-1203-1 的根因)。
 *         P  一般擺法(沒開 coverAnchor;2026-12-07,`lib/overlay-anchor-visibility.ts`;BL-233 依賴升版回歸;popover.spec.md「錨點只露一小條」)兩關:
 *            捲動區那一關不扣邊距 —— 錨點只露 6px 在捲動區裡(少於 collisionPadding 8)→ 照畫、點得到(修回:react-popper 1.4 起的 hide
 *            對裁切祖先判且扣 collisionPadding,會藏掉 —— DataTable 篩選面板 420 寬「Owner filter value」那一型);整個捲出捲動區 / 沒有版面 → 藏起來。
 *            視窗那一關照升版前(1.2.8 只比視窗、扣 collisionPadding)—— 錨點離視窗底只露 6px → 藏。
 *            外面那一層是行內元素或 `display: contents` 時,它的 `overflow`、`position` 沒有作用,不拿來判(P-box;BL-1359)。
 *            整個在視窗裡的,離邊再近也照畫(2026-12-26:貼著四邊的 4px 細錨點、在離四邊 4px 處按右鍵)。
 *            右鍵選單(P-context):視窗那一關判定位用的那一點(視窗縮小、那一點不在畫面上了 → 藏);「沒有版面」那一關判整個觸發區
 *            (在觸發區中間按右鍵 → 看得到、點得到;定位點寬高 0,改判它 = 滑鼠打開的選單全隱形,`plain-judges-position-point` 突變)。
 *            「看得到」量的是浮層內容自己的 computed visibility / pointer-events(DS 的判定寫在內容上、蓋過 Radix 寫在外殼的 visibility:hidden)。
 *         F  觸發元素被捲動區裁到只露一部分、整塊被上方內容往下推 50px(BL-1359)→ 選單 / Popover(含 coverAnchor)/ 名片 / 提示 / Select 離觸發元素的距離都不變(±1)。
 *            Radix 預設靠瀏覽器通知,露出的比例沒變就收不到,浮層留在原地差 50px(`follow-optimized` 突變)。
 *            F-swapped-push:觸發元素換成新的一顆(清單重抓、換了 key)、擺在同一個位置,之後才被推 → 照樣跟;F-page-resize-quiet:推的時候產品自己在 `window`、`visualViewport` 上聽的 `resize` 一次都不被叫(BL-1359)。
 *            F-inline-push、F-contents-push:觸發元素外面包著一層寫了 `overflow: hidden` 的行內元素、`display: contents` → 照樣跟,也看得到(BL-1359;`overflow` 對那兩種沒有作用,裁不到東西、也不是捲動框)。
 *            F-wider-quiet:開著時觸發元素自己變寬、變窄(欄位裡打字)→ 浮層的最小寬跟著變,頁面不收到「ResizeObserver loop」錯誤(BL-1375)。
 *            F-taller-quiet:開著時觸發元素自己變高、變矮(選的標籤換到第二列)→ 放不下的選單、名片跟著剩下的地方變矮變高,頁面不收到同一種錯誤(BL-1450)。
 *            F-scroll-quiet:同上,浮層裡面有捲動區的(小窗的內文,含關掉避讓、各邊各給留白;小窗裡的 ScrollArea;多選、多人欄位的清單)→ 一樣不收到(BL-1450)。
 *            F-scroll-hover-quiet:同上,滑鼠停在浮層上(套件的捲軸滑過才掛,它自己也看捲動區的大小);多選、多人再各真的點五個選項,標籤換列 → 一樣不收到(BL-1450)。
 *            F-own-padding-flip:各邊各給留白的小窗在下方打開,觸發元素變高到下方剩一點 → 換到上方,不是留在下方被壓扁(BL-1450;這一種由 Floating UI 換邊,先寫剩下的高它就看不出放不下)。
 *            F-submenu-while-entering:選單進場動畫中就開了子選單 → 停下後離觸發列 8、上緣對齊(BL-1359;動畫結束那一刻定位基準換一層,差一條框線 1px)。
 *         T  導覽提示(Coachmark 多步)按「下一步」,下一個目標不在畫面上 → 先捲到看得到,卡片看得到、焦點在卡片裡、內文沒有被壓矮(coachmark.spec.md「目標在畫面外」)。
 *            T-page:整頁捲、上下各一條黏住的 64px(第 2 步卡片帶產品自己的 id,第 3 步 `id={undefined}`),走到第 3 步,目標都沒被蓋住;T-box:捲動區只有 160 高、有一條黏住的 40 表頭,卡片帶圖(卡片放不下就在自己裡面捲,目標優先),下一個目標被捲動區裁掉、位置還在視窗範圍內;T-edge:目標只在視窗底露 4px(少於 collisionPadding);T-still:下一個目標本來就看得到 → 一格不捲;T-leave:開著時使用者自己把目標捲走 → 停在使用者捲到的地方;T-corner-id:沒有目標、開在角落的卡片也接產品給的 id。
 *   紅: 任一格位置 / 高度不符 → 逐列點名 exit 1。`--selftest` 在 DS 原始碼上各造一個根因突變(MUTANTS),每個突變必須**剛好**紅它負責的那幾列,
 *       契約列每一條都要被某個突變弄紅過;對照列(R:一般 virtualRef 浮層照舊貼在錨點下方 8px、水平置中 —— PopoverAnchor 改交虛擬錨點給 Radix
 *       之後,沒開 coverAnchor 的浮層畫面不得變)在現行原始碼與每個突變上都綠。M 列的對照突變 = 266ec7ae 的寫法原文(交給 Radix 一個永遠不變的
 *       包裝,Radix 看不到錨點換了;`reanchor-stable-wrapper`)。
 *   綠: 現行原始碼每列都量到且符合。harness 載不起來 / 元素找不到 / 位置等不到靜止 = 儀器失效(INSTRUMENT-FAIL,exit 1),不得讀成通過。
 *   消費端: 本閘量的是 PopoverContent 的擺法本身(夾具裡的假格子)。Calendar「+N」清單真的開了 coverAnchor、蓋在那一格正中,
 *       由 scripts/gates/browser/calendar-month-invariant.mjs ML-center 在真的月曆上量(2026-11-26;同一條規則的機制在這裡、Calendar 的接法在那裡,不重複量)。
 *   註: 2026-11-24 新增(OVERLAY-CAPABILITIES ①;總帳 Q2b(定)「以格子為中心(水平 + 垂直)」、C9 高度走 capHeight)。不需要 storybook
 *       (DS 原始碼打包進空白頁,`scripts/lib/ds-source-harness.mjs`;樣式用同一棵樹編出來的 DS CSS)。POC 在實作前證明 Radix Popper 做得到:
 *       虛擬錨點的 getBoundingClientRect 在 floating-ui 每次定位時回「算好的左上角」、Content side=bottom / align=start / 間距 0 / 不由 Radix 推回
 *       (popover.tsx `useCoverAwareAnchor` 上方的說明)。
 *
 * 用法:
 *   node scripts/gates/browser/overlay-cover-anchor-invariant.mjs              判定(現行原始碼)
 *   node scripts/gates/browser/overlay-cover-anchor-invariant.mjs --selftest   對照組(全部單一根因突變;基準 = 一趟完整判定)
 *   node scripts/gates/browser/overlay-cover-anchor-invariant.mjs --selftest --shard=<k>/<n>   CI matrix 用:只在第 0 片跑,其他片印略過、exit 0(見 SHARD)
 *   node scripts/gates/browser/overlay-cover-anchor-invariant.mjs --root=<dir> 改量另一棵原始碼(例:修改前的基準樹 —— 那裡沒有 coverAnchor,C / H 列全紅;
 *        範圍內最新依賴的樹 —— scripts/gates/static/ds-range-latest-root.mjs,CI verify-browser-range-latest)
 */
import { DEFAULT_BROWSER_LANES, finishWithin, lanesFromArgs, pageLanes, runLanes, stuckLocator } from '../../lib/browser-lanes.mjs'
import { INSTRUMENT_FAIL_MARKER, closeBrowsersAtExit, launchBrowserOrSkip } from '../../lib/launch-browser.mjs'
import { InstrumentError, REPO_ROOT, WAIT_CAP_MS, bundleDsHarness, compileDsCss, mountHarness, mutantFor, replaceOnce, resolveSourceRoot, shardFromArgs } from '../../lib/ds-source-harness.mjs'

const SELFTEST = process.argv.includes('--selftest')
/**
 * `--shard=<k>/<n>`(CI matrix 用,2026-11-26):整支只在第 0 片跑,其他片印略過原因、exit 0 —— 這支一趟(判定 + 對照組)約一分半,
 * 不值得分片;同一個 matrix 每格都跑 = 同一份原始碼、同一組列一次 CI 跑 n 次。由閘自己依 k 判斷、與 n 無關(不在 workflow 寫
 * `if: matrix.shard == …`:格數改了那種條件會讓步驟全被略過);matrix 必須剛好涵蓋 0..n−1,由 ci-workflow-scope.test.mjs 驗。不給 = 照常跑。
 */
const SHARD = shardFromArgs()
if (SHARD && SHARD.k !== 0) { console.log(`· overlay-cover-anchor:分片 ${SHARD.k}/${SHARD.n} 不跑(只在第 0 片跑;一趟約一分半,各片都跑 = 重複)`); process.exit(0) }
const SOURCE_ROOT = resolveSourceRoot()
const VIEWPORT = { width: 1280, height: 720 }
/** 規格值(popover.spec.md「蓋在錨點上(展開型)」:碰邊推回、離邊 8;可用高 = 視窗高 − 上下各 8)—— 刻意不 import 元件常數 */
const PAD = 8
const CELL = { width: 140, height: 110 }
const CELLS = {
  'top-left': [0, 0], 'top-right': [VIEWPORT.width - CELL.width, 0], middle: [570, 300],
  'bottom-left': [0, VIEWPORT.height - CELL.height], 'bottom-mid': [570, VIEWPORT.height - CELL.height], 'bottom-right': [VIEWPORT.width - CELL.width, VIEWPORT.height - CELL.height],
}
/** 列數 → 內容高:短(放得下)/ 高(中間放得下、貼邊要推回)/ 比視窗還高(被可用高夾住) */
const ROWS = { short: 3, tall: 16, over: 60 }

/** 碰到視窗邊、要推回的那幾格 = 正中間的短 / 高內容以外全部(正中間 × 比視窗還高:內容 704 > 錨點中心到頂 355 × 2,也要推回 5) */
const PUSHED = Object.keys(CELLS).flatMap((c) => Object.keys(ROWS).map((r) => `C-${c}-${r}`)).filter((id) => id !== 'C-middle-short' && id !== 'C-middle-tall')
/**
 * M 列的兩格:相隔夠遠(浮層停在舊格時不可能碰巧符合新格的期望),而且短內容在兩格都不碰視窗邊 —— 這 4 列只量「有沒有跟過去」,推回由 C 列管。
 * 浮層 288 寬、短內容 144 高(2026-11-24 實測):舊格中心 (170, 155) → 蓋上時左 26 / 上 83;新格中心 (970, 455) → 蓋上時右 1114 / 下 527;
 * 沒開 coverAnchor 時貼在新格下方 → 下 662。全都離視窗邊 8 以上。
 */
const REANCHOR = { from: { x: 100, y: 100 }, to: { x: 900, y: 400 } }
const REANCHOR_IDS = ['M-open-plain', 'M-closing-plain', 'M-open-cover', 'M-closing-cover']
/** 266ec7ae 的 useCoverAwareAnchor 原文(M 列的對照組 = 「現行寫法」):交給 Radix 的 ref 永遠是同一個包裝,consumer 換錨點時 Radix 看不到 */
const STABLE_WRAPPER_266EC7AE = `function useCoverAwareAnchor(virtualRef: React.RefObject<unknown> | undefined, registry: ReturnType<typeof useOverlayAnchorRegistry>) {
  const latest = React.useRef(virtualRef)
  latest.current = virtualRef
  const stable = React.useRef<{ current: CoverAwareAnchor } | null>(null)
  if (!stable.current) {
    const source = () => latest.current?.current as { getBoundingClientRect?: () => DOMRect } | null | undefined
    stable.current = { current: {
      get contextElement() { return elementOfVirtual(source()) ?? undefined },
      getBoundingClientRect() {
        const rect = source()?.getBoundingClientRect?.() ?? new DOMRect()
        const content = registry?.coverContent.current
        if (!content?.isConnected) return rect
        const root = content.ownerDocument.documentElement
        const viewport = { width: root.clientWidth, height: root.clientHeight }
        const detached = (rect.width === 0 && rect.height === 0) || rect.bottom <= 0 || rect.right <= 0 || rect.top >= viewport.height || rect.left >= viewport.width
        if (detached) return rect
        const { x, y } = coverAnchorPosition(rect, { width: content.offsetWidth, height: content.offsetHeight }, viewport)
        return new DOMRect(x, y, rect.width, 0)
      },
    } }
  }
  return virtualRef ? stable.current : undefined
}`
const FOLLOW_KINDS = ['menu', 'popover', 'hover-card', 'tooltip', 'select', 'cover']
/** 換成新的一顆再推:觸發元素由場景給的四種(Select 的在元件裡;coverAnchor 的錨點每次現查) */
const SWAP_KINDS = FOLLOW_KINDS.slice(0, 4)
/** 觸發元素外面那一層 `overflow: hidden` 的 `display`(用 Popover 量):Floating UI 跳過這兩種,不在上面聽 */
const WRAP_DISPLAYS = ['inline', 'contents']
const MUTANTS = [
  {
    id: 'submenu-not-repositioned',
    what: '選單進場動畫結束時不叫子選單重算 —— 動畫中算好的位置差一條框線(1px)',
    file: 'tokens/elevation/overlay-geometry.ts',
    expectRed: ['F-submenu-while-entering'],
    apply: (src) => replaceOnce(src, /event\.currentTarget\.dispatchEvent\(new Event\('resize'\)\)/, 'void 0'),
  },
  {
    id: 'follow-optimized',
    what: '只靠 Radix 預設的跟法(靠瀏覽器通知)—— 觸發元素只露一部分、整塊被推走時收不到,浮層留在原地',
    file: 'lib/overlay-anchor-visibility.ts',
    expectRed: [...FOLLOW_KINDS.map((k) => `F-clipped-push-${k}`), ...SWAP_KINDS.map((k) => `F-swapped-push-${k}`), ...WRAP_DISPLAYS.map((d) => `F-${d}-push`)],
    apply: (src) => replaceOnce(src, /\n {4}follow\(anchor\?\.element \?\? null\)/, ''),
  },
  {
    id: 'follow-stale-trigger',
    what: '醒來時不問現在的觸發元素是誰 —— 換成新的一顆、位置沒變時一直看著離開頁面的那一顆,之後被推走浮層留在原地(BL-1359)',
    file: 'lib/overlay-anchor-visibility.ts',
    expectRed: SWAP_KINDS.map((k) => `F-swapped-push-${k}`),
    apply: (src) => replaceOnce(src, /\n {6}follow\(anchorOf\(registry\)\?\.element \?\? null\)/, ''),
  },
  {
    id: 'follow-deaf-box',
    what: '找捲動框時不跳過行內、`contents` 的那一層 —— 對沒有人聽的元素發通知,浮層留在原地(BL-1359)',
    file: 'lib/overlay-anchor-visibility.ts',
    expectRed: WRAP_DISPLAYS.map((d) => `F-${d}-push`),
    apply: (src) => replaceOnce(src, / && overflowApplies\(style\)/, ''),
  },
  {
    id: 'position-contents',
    what: '判看不看得到時,把寫了 `position` 的 `display: contents` 那一層當成絕對定位的外框 —— 再往外那一層就誤算成會裁它,錨點明明露著,浮層整個不見(BL-1359)',
    file: 'lib/overlay-anchor-visibility.ts',
    expectRed: ['P-box-contents'],
    apply: (src) => replaceOnce(src, /\n {4}if \(style\.display === "contents"\) continue[^\n]*/, ''),
  },
  {
    id: 'clip-inline',
    what: '判看不看得到時,把行內那一層也當成會裁切 —— 它的外框只有那幾個字大,錨點明明露著,浮層整個不見(BL-1359)',
    file: 'lib/overlay-anchor-visibility.ts',
    expectRed: ['P-box-inline'],
    apply: (src) => replaceOnce(src, /const clips = overflowApplies\(style\)/, 'const clips = true'),
  },
  {
    id: 'room-after-notice',
    what: '觸發元素變高時等尺寸通知才把剩下的高寫給浮層 —— 浮層在通知裡變矮,頁面收到「ResizeObserver loop」錯誤(BL-1450)',
    file: 'lib/overlay-anchor-visibility.ts',
    expectRed: ['F-taller-quiet', 'F-scroll-quiet', 'F-scroll-hover-quiet'],
    apply: (src) => replaceOnce(src, /\n {6}if \(now\.height !== [^\n]*/, ''),
  },
  {
    id: 'own-padding-squeezed',
    what: '各邊各給留白的也先寫剩下的高 —— 內容先縮好,Floating UI 看不出放不下,浮層留在下方被壓扁(BL-1450)',
    file: 'lib/overlay-anchor-visibility.ts',
    expectRed: ['F-own-padding-flip'],
    apply: (src) => replaceOnce(src, / && typeof settings\(\)\.collisionPadding === "number"/, ''),
  },
  {
    id: 'flip-after-notice',
    what: '不先寫錨點的高 —— 浮層在上方、觸發元素變矮時剩下的高沒有變,換回下方要等到尺寸通知裡才判,頁面收到「ResizeObserver loop」錯誤(BL-1450)',
    file: 'lib/overlay-anchor-visibility.ts',
    expectRed: ['F-scroll-quiet', 'F-scroll-hover-quiet'],
    apply: (src) => replaceOnce(src, /\n {6}write\("anchor-height", now\.height\)/, ''),
  },
  {
    id: 'scroll-watch-keeps-on',
    what: '各邊各給留白的浮層裡,捲動區在定位那一輪照樣看著自己的大小 —— 浮層跟著變矮,頁面收到「ResizeObserver loop」錯誤(BL-1450)',
    file: 'lib/watch-scrollable.ts',
    expectRed: ['F-scroll-quiet', 'F-scroll-hover-quiet'],
    apply: (src) => replaceOnce(src, /\n {2}changed\.observe\(region\.closest\([^\n]*/, ''),
  },
  {
    id: 'width-after-notice',
    what: '觸發元素變大小時等尺寸通知才把寬、高寫給浮層(2026-12-27 前)—— 浮層在通知裡變寬、變矮,頁面收到「ResizeObserver loop」錯誤(BL-1375、BL-1450)',
    file: 'lib/overlay-anchor-visibility.ts',
    expectRed: ['F-wider-quiet', 'F-taller-quiet', 'F-scroll-quiet', 'F-scroll-hover-quiet'],
    apply: (src) => replaceOnce(src, /\n {2}changed\?\.observe\([^\n]*/, ''),
  },
  {
    id: 'follow-page-resize',
    what: '叫重算時對整頁的 visualViewport 發假的 resize —— 產品自己的監聽一次推動被叫十幾次,沒被推的浮層也都重算(BL-1359)',
    file: 'lib/overlay-anchor-visibility.ts',
    expectRed: ['F-page-resize-quiet'],
    apply: (src) => replaceOnce(src, /box\.dispatchEvent\(/, 'view?.visualViewport?.dispatchEvent('),
  },
  {
    id: 'plain-hide-radix-judges',
    what: '一般擺法的「錨點看不到」整個交給 Radix 判(修前寫法)—— @radix-ui/react-popper 1.4 起對裁切祖先判、扣 collisionPadding 8,錨點只露 6px 就藏',
    file: 'components/Popover/popover.tsx',
    // 依賴版本:鎖檔(範圍內最新)的 popper ≥ 1.4 才紅;拿範圍下緣 1.2.8 的樹(--root)跑,這個突變不紅(那版只比視窗)
    // P-box-contents 也紅:Floating UI 找裁切祖先時同樣把 `contents` 的 `position` 當真(@floating-ui/dom 1.8.1 `getClippingElementAncestors`)
    expectRed: ['P-plain-sliver', 'P-plain-edge-inside', 'P-box-contents'],
    apply: (src) => replaceOnce(src, /useAnchorVisibility<HTMLDivElement>\("popover", !coverAnchor && hideWhenDetached, collisionPadding, guardUnseenKeys\)/, 'useAnchorVisibility<HTMLDivElement>("popover", false, collisionPadding, guardUnseenKeys)'),
  },
  {
    id: 'plain-shown-off-anchor',
    what: 'DS 把 Radix 藏掉的蓋回可見時,浮層離開錨點 40px(看得到、點得到,只有位置錯)',
    file: 'lib/overlay-anchor-visibility.ts',
    expectRed: ['P-plain-sliver'],
    apply: (src) => replaceOnce(src, /node\.toggleAttribute\(SHOWN, (.+)\)\n/, (_, cond) => `node.toggleAttribute(SHOWN, ${cond})\n    node.style.marginLeft = node.hasAttribute(SHOWN) ? "40px" : ""\n`),
  },
  {
    id: 'plain-ds-never-hides',
    what: 'DS 只把 Radix 藏掉的蓋回可見、自己從不判看不到 —— 錨點離視窗邊只露不到 8px、整個捲出捲動區或沒有版面時浮層照畫',
    file: 'lib/overlay-anchor-visibility.ts',
    expectRed: ['P-plain-viewport-sliver', 'P-plain-scrolled-out', 'P-plain-no-layout', 'P-context-point-gone'],
    apply: (src) => replaceOnce(src, /node\.toggleAttribute\(HIDDEN, hidden\)\n(\s*)node\.toggleAttribute\(SHOWN, !\(hidden \|\| lost\) && /, (_, indent) => `node.toggleAttribute(HIDDEN, false)\n${indent}node.toggleAttribute(SHOWN, !lost && `),
  },
  {
    id: 'plain-viewport-no-padding',
    what: '視窗那一關不扣 collisionPadding(2026-12-07 第一版的寫法)—— 錨點離視窗邊只露不到 8px 時照畫,升版前(popper 1.2.8)藏',
    file: 'lib/overlay-anchor-visibility.ts',
    expectRed: ['P-plain-viewport-sliver'],
    apply: (src) => replaceOnce(src, /outsidePaddedViewport\(position, viewport, collisionPadding\)/, 'outsidePaddedViewport(position, viewport, 0)'),
  },
  {
    id: 'plain-edge-inside-hidden',
    what: '整個在視窗裡的錨點也扣 collisionPadding(2026-12-26 前的寫法)—— 在視窗邊緣按右鍵、貼邊的細錨點,浮層開了卻看不見',
    file: 'lib/overlay-anchor-visibility.ts',
    expectRed: ['P-plain-edge-inside', 'P-context-viewport-edge'],
    apply: (src) => replaceOnce(src, /\n {2}if \(rect\.top >= 0 && rect\.left >= 0 && [^\n]+ return false\n/, '\n'),
  },
  {
    id: 'plain-viewport-judges-region',
    what: '視窗那一關判 DS 的錨點、不判定位用的那一個 —— 右鍵選單判成整個觸發區,那一點已經不在畫面上了還照畫,選單浮在別處',
    file: 'lib/overlay-anchor-visibility.ts',
    expectRed: ['P-context-point-gone'],
    // 2026-12-18 BL-665:Radix 參考另存成 reference(可見判定的守門拿它跟 Radix 自己量到的錨點比);突變只換第 1 關判的那一個,守門照舊比 Radix 參考
    apply: (src) => replaceOnce(src, /const position = reference \?\? anchor\.rect/, 'const position = anchor.rect'),
  },
  {
    id: 'plain-judges-position-point',
    what: '「沒有版面 / 裁切祖先」那一關判定位用的那一個、不判登記處的 anchor —— 右鍵選單判成指標打開時寬高 0 的那一點 → 一律判沒有版面,滑鼠打開的選單隱形',
    file: 'lib/overlay-anchor-visibility.ts',
    expectRed: ['P-context-pointer', 'P-context-viewport-edge'],
    apply: (src) => replaceOnce(src, /const anchor = registry\.anchor\.current\n/, 'const anchor = null as Element | null\n'),
  },
  {
    id: 'cover-not-computed',
    what: '虛擬錨點不算位置(PopoverContent 不把自己交給 PopoverAnchor 的虛擬錨點 —— 浮層落在 Radix 預設的錨點下方、左緣對齊)',
    file: 'components/Popover/popover.tsx',
    // V / D 一起紅:不算位置也就不判錨點看不看得到(蓋上時 Radix 的 hideWhenDetached 已關)
    expectRed: [...Object.keys(CELLS).flatMap((c) => Object.keys(ROWS).map((r) => `C-${c}-${r}`)), 'M-open-cover', 'M-closing-cover', 'V-clip-top-row', 'D-clip-scrolled-out', 'D-no-layout'],
    apply: (src) => replaceOnce(src, /anchorRegistry\.coverContent\.current = node && coverRef\.current \? node : null/, 'anchorRegistry.coverContent.current = null'),
  },
  {
    id: 'reanchor-stable-wrapper',
    what: '換錨點時交給 Radix 的還是同一個包裝(266ec7ae 的寫法原文 —— Radix 只在 virtualRef.current 換了物件時才重算,浮層停在舊錨點)',
    file: 'components/Popover/popover.tsx',
    // D 兩列一起紅:266ec7ae 的原文還沒有 DS 自己判「錨點看不到」(那時交給 Radix 的 hideWhenDetached)
    expectRed: [...REANCHOR_IDS, 'D-clip-scrolled-out', 'D-no-layout'],
    // 函式寫成回呼:原文裡若有 $ 不會被當成替換樣式
    apply: (src) => replaceOnce(src, /function useCoverAwareAnchor\([\s\S]*?\n {2}return virtualRef \? handle\.current : undefined\n\}/, () => STABLE_WRAPPER_266EC7AE),
  },
  {
    id: 'cover-no-clamp',
    what: '只置中、不推回(碰到視窗邊的浮層超出畫面)',
    file: 'tokens/elevation/overlay-geometry.ts',
    expectRed: PUSHED,
    apply: (src) => replaceOnce(src, /Math\.max\(padding, Math\.min\(start \+ length \/ 2 - own \/ 2, limit - padding - own\)\)/, 'start + length / 2 - own / 2'),
  },
  {
    id: 'cover-padding-zero',
    what: '推回時不留 8px(貼死視窗邊)',
    file: 'tokens/elevation/overlay-geometry.ts',
    expectRed: PUSHED,
    apply: (src) => replaceOnce(src, /padding: number = OVERLAY_COLLISION_PADDING/, 'padding: number = 0'),
  },
  {
    id: 'cover-radix-available',
    what: '高度上限照錨定浮層的可用高(Radix 算的「觸發點那一側剩多少」)—— 蓋在錨點上的浮層沒有「哪一側」',
    file: 'components/Popover/popover.tsx',
    expectRed: ['H-over-viewport'],
    apply: (src) => replaceOnce(src, /capHeight\(coverAnchor \? OVERLAY_COVER_AVAILABLE_HEIGHT : OVERLAY_AVAILABLE_HEIGHT, maxHeight\)/, 'capHeight(OVERLAY_AVAILABLE_HEIGHT, maxHeight)'),
  },
  {
    id: 'cover-hide-judges-virtual-rect',
    what: '「錨點看不到」拿交給 Radix 的虛擬矩形(浮層左上角、高 0)判 —— = @radix-ui/react-popper 1.4.0 的 hide 對裁切祖先判虛擬矩形(BL-214 (A) 根因,下游 ws-1203-1)',
    file: 'components/Popover/popover.tsx',
    expectRed: ['V-clip-top-row'],
    apply: (src) => replaceOnce(src, /const detached = coverAnchorHidden\(rect, viewport, element \? clipEdgesOf\(element\) : \[\]\)/,
      () => 'const virtualAt = coverAnchorPosition(rect, { width: content.offsetWidth, height: content.offsetHeight }, viewport)\n      const detached = coverAnchorHidden(rect.width === 0 && rect.height === 0 ? rect : new DOMRect(virtualAt.x, virtualAt.y, rect.width, 0), viewport, element ? clipEdgesOf(element) : [])'),
  },
  {
    id: 'cover-hide-viewport-only',
    what: '「錨點看不到」只比視窗、不看捲動區等裁切祖先(= popper 1.2.8 的判法)—— 錨點捲出捲動區、還在視窗裡時浮層照畫',
    file: 'components/Popover/popover.tsx',
    expectRed: ['D-clip-scrolled-out'],
    apply: (src) => replaceOnce(src, /element \? clipEdgesOf\(element\) : \[\]/, '[]'),
  },
  {
    id: 'cover-hide-off',
    what: 'DS 不判錨點看不看得到(只把 Radix 的 hideWhenDetached 關掉)—— 錨點沒有版面或捲出捲動區時浮層照畫',
    file: 'components/Popover/popover.tsx',
    expectRed: ['D-clip-scrolled-out', 'D-no-layout'],
    apply: (src) => replaceOnce(src, /content\.toggleAttribute\("data-cover-anchor-hidden", detached\)/, 'void detached'),
  },
  {
    id: 'cover-no-scroll-chain',
    what: 'PopoverContent 外殼拿掉 flex 鏈(標題列跟著內容一起捲走 / 內文區不自己捲)',
    file: 'components/Popover/popover.tsx',
    expectRed: ['H-over-viewport'],
    apply: (src) => replaceOnce(src, /"flex flex-col overflow-hidden min-h-0",/, '"",'),
  },
  {
    id: 'tour-no-reveal',
    only: 'tour',
    what: '導覽提示打開時不捲(2026-12-27 前)—— 目標不在畫面上,卡片跟著藏、收不到焦點,畫面上什麼都沒有',
    file: 'components/Coachmark/coachmark.tsx',
    expectRed: ['T-page', 'T-box', 'T-edge'],
    apply: (src) => replaceOnce(src, /\n {10}<RevealAnchor side=\{side\} id=\{id\} \/>/, ''),
  },
  {
    id: 'tour-reveal-late',
    only: 'tour',
    what: '卡片判過「目標看不看得到」才捲(寫在 effect 裡)—— 卡片捲完看得到,焦點卻沒進去,再下一步的卡片一打開就被當成離開而關掉',
    file: 'components/Coachmark/coachmark.tsx',
    expectRed: ['T-page', 'T-box', 'T-edge'],
    apply: (src) => replaceOnce(src, /React\.useLayoutEffect\(\(\) => \{\n {4}const anchor = trigger\?\.current/, 'React.useEffect(() => {\n    const anchor = trigger?.current'),
  },
  {
    id: 'tour-reveal-nearest',
    only: 'tour',
    what: '只捲到剛好露出來(`nearest`)—— 目標停在黏住的頁首、表頭底下',
    file: 'components/Coachmark/coachmark.tsx',
    expectRed: ['T-page', 'T-box'],
    apply: (src) => replaceOnce(src, /anchor\.scrollIntoView\?\.\(\{ block: 'center', behavior: 'instant' \}\)/, "anchor.scrollIntoView({ block: 'nearest', behavior: 'instant' })"),
  },
  {
    id: 'tour-reveal-target-only',
    only: 'tour',
    what: '只把目標置中、不算卡片的高 —— 帶圖的卡片只剩半個視窗,內文被壓矮',
    file: 'components/Coachmark/coachmark.tsx',
    expectRed: ['T-page'],
    apply: (src) => replaceOnce(src, /if \(!card \|\| [^\n]*\) return/, 'if (card) return'),
  },
  {
    id: 'tour-reveal-aria-controls-only',
    only: 'tour',
    what: '只拿目標的 aria-controls 找卡片 —— 產品給卡片自己的 id 時找不到,等於不算卡片的高',
    file: 'components/Coachmark/coachmark.tsx',
    expectRed: ['T-page'],
    apply: (src) => replaceOnce(src, /cardId\.current \?\? /, ''),
  },
  {
    id: 'tour-undefined-id',
    only: 'tour',
    what: '產品傳 `id={undefined}` 時原樣交給 Radix —— 蓋掉 Radix 自己的 id,一樣找不到卡片',
    file: 'components/Coachmark/coachmark.tsx',
    expectRed: ['T-page'],
    apply: (src) => replaceOnce(src, /\{\.\.\.\(id !== undefined && \{ id \}\)\}/, 'id={id}'),
  },
  {
    id: 'tour-corner-drops-id',
    only: 'tour',
    what: '開在角落的卡片沒有接產品給的 id',
    file: 'components/Coachmark/coachmark.tsx',
    expectRed: ['T-corner-id'],
    apply: (src) => replaceOnce(src, /\n {14}id=\{id\}/, ''),
  },
  {
    id: 'tour-reveal-box-makes-room',
    only: 'tour',
    what: '矮的捲動區也替卡片讓位(不看裝不裝得下)—— 目標被推到黏住的表頭底下、或推出捲動區',
    file: 'components/Coachmark/coachmark.tsx',
    expectRed: ['T-box'],
    apply: (src) => replaceOnce(src, /if \(el\.clientHeight >= height \+ need\) /, ''),
  },
  {
    id: 'tour-reveal-viewport-only',
    only: 'tour',
    what: '「看不看得到」只看視窗、不看捲動區 —— 目標被捲動區裁掉、位置還在視窗範圍內時不捲,卡片卻藏了',
    file: 'lib/overlay-anchor-visibility.ts',
    expectRed: ['T-box'],
    apply: (src) => replaceOnce(src, /return outsidePaddedViewport\(rect, viewport, padding\) \|\| coverAnchorHidden\(rect, viewport, clipEdgesOf\(el\)\)/, 'return outsidePaddedViewport(rect, viewport, padding)'),
  },
  {
    id: 'tour-reveal-no-padding',
    only: 'tour',
    what: '判「要不要捲」不扣 collisionPadding(跟卡片藏不藏的判法不同)—— 目標只露 4px 時不捲,卡片卻藏了',
    file: 'components/Coachmark/coachmark.tsx',
    expectRed: ['T-edge'],
    apply: (src) => replaceOnce(src, /isOutOfSight\(anchor, OVERLAY_COLLISION_PADDING\)/, 'isOutOfSight(anchor)'),
  },
  {
    id: 'tour-reveal-always',
    only: 'tour',
    what: '每一步都捲,不管目標看不看得到 —— 看得到的目標也被捲走',
    file: 'components/Coachmark/coachmark.tsx',
    expectRed: ['T-still'],
    apply: (src) => replaceOnce(src, / \|\| !isOutOfSight\(anchor, OVERLAY_COLLISION_PADDING\)/, ''),
  },
  {
    id: 'tour-reveal-smooth',
    only: 'tour',
    what: '慢慢捲過去(`smooth`)—— 捲到之前卡片藏著、收不到焦點,再下一步的卡片一打開就關掉',
    file: 'components/Coachmark/coachmark.tsx',
    expectRed: ['T-page', 'T-box', 'T-edge'],
    apply: (src) => replaceOnce(src, /anchor\.scrollIntoView\?\.\(\{ block: 'center', behavior: 'instant' \}\)/, "anchor.scrollIntoView({ block: 'center', behavior: 'smooth' })"),
  },
  {
    id: 'tour-reveal-chase',
    only: 'tour',
    what: '開著時一直追 —— 使用者自己捲走,頁面又被拉回來',
    file: 'components/Coachmark/coachmark.tsx',
    expectRed: ['T-leave'],
    apply: (src) => replaceOnce(src, /\n {2}\}, \[trigger, isNewCard\]\)\n {2}return null/, () => `
  }, [trigger, isNewCard])
  React.useEffect(() => {
    const chase = () => { if (trigger?.current && isOutOfSight(trigger.current, OVERLAY_COLLISION_PADDING)) trigger.current.scrollIntoView({ block: 'center', behavior: 'instant' }) }
    window.addEventListener('scroll', chase, true)
    return () => window.removeEventListener('scroll', chase, true)
  }, [trigger])
  return null`),
  },
]

const HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/design-system/components/Tooltip/tooltip'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/design-system/components/HoverCard/hover-card'
import { Select } from '@/design-system/components/Select/select'
import { Popover, PopoverAnchor, PopoverContent, PopoverHeader, PopoverTitle, PopoverBody, PopoverTrigger } from '@/design-system/components/Popover/popover'
import { Coachmark } from '@/design-system/components/Coachmark/coachmark'
import { Combobox } from '@/design-system/components/Combobox/combobox'
import { PeoplePicker } from '@/design-system/components/PeoplePicker/people-picker'
import { ScrollArea } from '@/design-system/components/ScrollArea/scroll-area'
import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from '@/design-system/components/ContextMenu/context-menu'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger } from '@/design-system/components/DropdownMenu/dropdown-menu'

const cellStyle = (x, y) => ({ position: 'fixed', left: x, top: y, width: ${CELL.width}, height: ${CELL.height}, outline: '1px solid' })
// T:導覽提示。四種版面都是三個目標依序走,第一個一定看得到;media 用一塊色塊佔位(量的是高度)
const TOUR = [['新增專案', '從這裡建立專案，把任務、文件和討論放在一起。'], ['匯出報表', '每月的銷售報表在這裡匯出，會寄到你的信箱。'], ['邀請成員', '輸入同事的電子郵件地址，邀請他們加入。']]
const Bar = ({ at, height = 64 }) => <div data-tour-bar="" style={{ position: 'sticky', [at]: 0, height, background: 'white', outline: '1px solid', zIndex: 1 }}>專案總覽</div>
function Tour({ kind }) {
  const [step, setStep] = React.useState(0), [open, setOpen] = React.useState(true)
  const stop = (i) => {
    const button = <button id={'tour-' + i} style={{ display: 'block', width: 120, height: 32 }}>{TOUR[i][0]}</button>
    return step !== i ? button : (
      <Coachmark id={kind === 'page' && i === 1 ? 'product-tour' : undefined} open={open} onOpenChange={setOpen} kind="tips" image={kind === 'page' || kind === 'box' ? <div style={{ height: '100%', background: 'silver' }} /> : undefined} title={TOUR[i][0]} description={TOUR[i][1]}
        step={{ current: i + 1, total: 3 }} isLastStep={i === 2} onSkip={() => setOpen(false)} onNext={() => setStep(i + 1)}>{button}</Coachmark>
    )
  }
  const gap = (height) => <div style={{ height }} />
  if (kind === 'corner') return <Coachmark id="whats-new" open title={TOUR[0][0]} description={TOUR[0][1]} />
  if (kind === 'box') return <div style={{ padding: 24 }}>{stop(0)}<div id="tour-box" style={{ height: 160, marginTop: 224, overflow: 'auto', outline: '1px solid' }}><Bar at="top" height={40} />{gap(200)}{stop(2)}{gap(100)}{stop(1)}{gap(900)}</div></div>
  if (kind === 'still') return <div style={{ padding: 24 }}>{stop(0)}{gap(200)}{stop(1)}{gap(200)}{stop(2)}{gap(3000)}</div>
  if (kind === 'edge') return <div><div style={{ height: ${VIEWPORT.height} - 4 }}>{stop(0)}</div>{stop(1)}{gap(1500)}{stop(2)}{gap(1500)}</div>
  return <div><Bar at="top" /><div style={{ padding: 24 }}>{stop(0)}{gap(1500)}{stop(2)}{gap(1500)}{stop(1)}{gap(1500)}</div><Bar at="bottom" /></div>
}
/** 真的頁面裡觸發元素包得比浮層的內容深;包得淺時瀏覽器不會丟「ResizeObserver loop」,量不到 */
const deep = (el) => Array.from({ length: 12 }).reduce((x) => <div>{x}</div>, el)
// F-scroll-quiet:裡面有捲動區的浮層,觸發元素換高。欄位的高由標籤排幾列決定
const PROJECTS = Array.from({ length: 40 }, (_, i) => ({ value: 'v' + i, label: '專案 ' + i })), TEAM = PROJECTS.map((o, i) => ({ id: o.value, name: '同事 ' + i }))
const PANELS = { 'popover': {}, 'popover-no-avoid': { avoidCollisions: false }, 'popover-own-padding': { collisionPadding: { top: 20, bottom: 30, left: 8, right: 8 } }, 'popover-scroll-area': {} }
function Grows({ kind, high }) {
  const [picked, setPicked] = React.useState(null), rows = PROJECTS.map((o) => <p key={o.value}>{o.label}</p>), tags = Math.round((high - 32) / 28) * 3 + 1
  const field = kind === 'tags' ? <Combobox multiple wrap defaultOpen width={200} aria-label="專案" options={PROJECTS} value={picked ?? PROJECTS.slice(0, tags).map((o) => o.value)} onChange={setPicked} />
    : kind === 'people' ? <PeoplePicker multiple wrap multiDisplay="pill" defaultOpen width={200} aria-label="成員" people={TEAM} value={picked ?? TEAM.slice(0, tags)} onChange={setPicked} />
    : <Popover defaultOpen><PopoverTrigger asChild><button style={{ width: 200, height: high }}>篩選</button></PopoverTrigger><PopoverContent aria-label="篩選" {...PANELS[kind]}>{kind === 'popover-scroll-area' ? <ScrollArea style={{ maxHeight: 'var(--radix-popper-available-height)' }}>{rows}</ScrollArea> : <PopoverBody>{rows}</PopoverBody>}</PopoverContent></Popover>
  return <div data-grows="" style={{ position: 'absolute', left: 300, top: 280 }}>{deep(field)}</div>
}
function Scene() {
  const [s, setS] = React.useState(null)
  window.__scene = setS
  const cellRef = React.useRef(null)
  // M 列:換錨點 —— 同 _calendar-demo.tsx onEventClick 的順序:先把 virtualRef.current 換成另一格(示範殼換成 Calendar 交出的 anchor),再 setState 重畫
  // (cellRef 是同一個 ref 物件,重畫時 React 不會把它改回 #cell)
  window.__reanchor = (id, open) => { cellRef.current = document.getElementById(id); setS((p) => ({ ...p, open })) }
  window.__setOpen = (open) => setS((p) => ({ ...p, open }))
  if (!s) return <p id="idle">待命</p>
  if (s.tour) return <Tour key={s.tour} kind={s.tour} />
  if (s.grows) return <Grows key={s.grows} kind={s.grows} high={s.high} />
  // F:觸發元素高 100、捲動區只露出 40
  if (s.submenu) return (
    <div style={{ padding: '100px 0 0 200px' }}>
      <DropdownMenu open><DropdownMenuTrigger asChild><button>檔案</button></DropdownMenuTrigger><DropdownMenuContent>
        <DropdownMenuItem>重新命名</DropdownMenuItem>
        <DropdownMenuSub open={s.submenu === 'open'}><DropdownMenuSubTrigger id="sub-row">移動到</DropdownMenuSubTrigger><DropdownMenuSubContent id="sub-menu"><DropdownMenuItem>專案甲</DropdownMenuItem></DropdownMenuSubContent></DropdownMenuSub>
      </DropdownMenuContent></DropdownMenu>
    </div>
  )
  if (s.follow) {
    const trigger = <button key={s.swapped ?? 0} data-follow-trigger="" style={{ display: 'block', width: s.wide ?? 160, height: s.high ?? 100 }}>狀態</button>
    const more = (row) => s.long ? Array.from({ length: 40 }, (_, i) => row(i)) : null
    const wrap = (el) => s.wrap ? <span data-follow-wrap="" style={{ display: s.wrap, overflow: 'hidden' }}>{el}</span> : el
    return (
      <div style={{ paddingTop: 60 }}>
        <style>{'#follow-clip [role=combobox] { height: 100px; width: 160px }'}</style>
        <div id="follow-push" style={{ height: 0 }} />
        <div id="follow-clip" style={{ height: 80, overflow: 'auto', padding: '40px 0 0 300px' }}>
          {(s.deep ? deep : (el) => el)(s.follow === 'menu' ? <DropdownMenu open><DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem>重新命名</DropdownMenuItem>{more((i) => <DropdownMenuItem key={i}>移到第 {i + 1} 個資料夾</DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu>
            : s.follow === 'popover' ? wrap(<Popover open><PopoverTrigger asChild>{trigger}</PopoverTrigger><PopoverContent aria-label="篩選">篩選條件</PopoverContent></Popover>)
            : s.follow === 'hover-card' ? <HoverCard open><HoverCardTrigger asChild>{trigger}</HoverCardTrigger><HoverCardContent>陳雅婷{more((i) => <p key={i}>參與的第 {i + 1} 個專案</p>)}</HoverCardContent></HoverCard>
            : s.follow === 'cover' ? <>{trigger}<Popover open><PopoverAnchor virtualRef={{ get current() { return document.querySelector('[data-follow-trigger]') } }} /><PopoverContent coverAnchor aria-label="篩選">篩選條件</PopoverContent></Popover></>
            : s.follow === 'tooltip' ? <Tooltip open><TooltipTrigger asChild>{trigger}</TooltipTrigger><TooltipContent>更新狀態</TooltipContent></Tooltip>
            : <Select defaultOpen aria-label="狀態" value="doing" onChange={() => {}} options={[{ value: 'doing', label: '進行中' }, { value: 'done', label: '完成' }]} />)}
          <div style={{ height: 300 }} />
        </div>
      </div>
    )
  }
  // P-context:右鍵選單(觸發區 = 檔案清單,貼到視窗底;選單由本閘在觸發區裡按右鍵打開)
  if (s.context) return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div id="region" style={{ position: 'fixed', left: s.context.x, top: s.context.y, width: s.context.w, height: s.context.h, outline: '1px solid' }}>2026 Q3 營收報告.pdf</div>
      </ContextMenuTrigger>
      <ContextMenuContent id="menu">
        <DropdownMenuItem>開啟</DropdownMenuItem>
        <DropdownMenuItem>重新命名</DropdownMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  )
  // P-box:錨點絕對定位、露在外面,外面那一層的 overflow(行內)或 position(contents)沒有作用
  const boxed = <span ref={cellRef} id="cell" style={{ display: 'block', position: 'absolute', left: 0, top: 60, width: ${CELL.width}, height: ${CELL.height}, outline: '1px solid' }}>7月15日</span>
  return (
    <div>
      {s.box
        ? <div style={{ position: 'fixed', left: 300, top: 200 }}>
            {s.box === 'inline'
              ? <span id="box" style={{ position: 'relative', overflow: 'hidden' }}>週三{boxed}</span>
              : <div style={{ height: 20, overflow: 'hidden' }}><span id="box" style={{ display: 'contents', position: 'relative' }}>{boxed}</span></div>}
          </div>
        : s.clip
        ? <div id="scroller" style={{ position: 'fixed', left: s.clip.x, top: s.clip.y, width: s.clip.w, height: s.clip.h, overflow: 'auto', outline: '1px dashed' }}>
            <div style={{ position: 'relative', height: s.clip.inner }}>
              <div ref={cellRef} id="cell" style={{ position: 'absolute', left: 20, top: 0, width: ${CELL.width}, height: ${CELL.height}, outline: '1px solid' }}>7月15日</div>
            </div>
          </div>
        : <div ref={cellRef} id="cell" style={{ ...cellStyle(s.x, s.y), ...(s.size ? { width: s.size[0], height: s.size[1], overflow: 'hidden' } : null), ...(s.noLayout ? { display: 'none' } : null) }}>7月15日</div>}
      {s.other ? <div id="other" style={cellStyle(s.other.x, s.other.y)}>7月25日</div> : null}
      <Popover open={s.open ?? true}>
        <PopoverAnchor virtualRef={cellRef} />
        <PopoverContent id="content" coverAnchor={s.cover} onOpenAutoFocus={(e) => e.preventDefault()}>
          <PopoverHeader><PopoverTitle>7月15日週三</PopoverTitle></PopoverHeader>
          <PopoverBody data-body>
            {Array.from({ length: s.rows }, (_, i) => <div key={i} style={{ height: 24 }}>第 {i + 1} 個事件</div>)}
          </PopoverBody>
        </PopoverContent>
      </Popover>
    </div>
  )
}
createRoot(document.getElementById('root')).render(<TooltipProvider><main id="ready"><Scene /></main></TooltipProvider>)
`

/** T:導覽提示真的按「下一步」走三步。卡片看不到就按不到(= 使用者卡在那裡)→ 停在那一步,算不符 */
async function tourRows(page, check) {
  const tour = async (kind) => {
    await page.evaluate(() => window.__scene(null))
    await page.waitForSelector('#idle', { state: 'attached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('場景清不掉') })
    await page.evaluate((k) => window.__scene({ tour: k }), kind)
    const steps = []
    for (let i = 0; i < 3; i++) {
      const at = await page.evaluate((i) => new Promise((res) => {
        let same = 0, last = '', n = 0
        const tick = () => {
          const target = document.getElementById(`tour-${i}`), card = [...document.querySelectorAll('[data-radix-popper-content-wrapper] > [role=dialog][data-state=open]')].at(-1)
          const t = target?.getBoundingClientRect(), c = card?.getBoundingClientRect(), k = [t?.top, c?.top, c?.height, document.getAnimations().some((a) => a.playState === 'running')].join()
          same = t && k === last ? same + 1 : 0; last = k
          if (same < 12 && ++n < 600) return requestAnimationFrame(tick)
          if (same < 12) return res(null)
          const hit = (b, el) => el.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)) // 正中央那一點打得到它 = 在畫面上、沒被蓋住
          const top = document.elementFromPoint(t.left + t.width / 2, t.top + 1), bottom = document.elementFromPoint(t.left + t.width / 2, t.bottom - 1)
          res({ target: target.contains(top) && target.contains(bottom), card: !!card && getComputedStyle(card).visibility === 'visible' && hit(c, card), focus: !!card?.contains(document.activeElement),
            cut: card ? Math.max(0, ...[...card.querySelectorAll('[data-radix-scroll-area-viewport]')].map((v) => v.scrollHeight - v.clientHeight)) : null,
            scroll: [document.scrollingElement.scrollTop, document.getElementById('tour-box')?.scrollTop ?? 0], at: [t.top, t.bottom, c?.top, c?.bottom].map((v) => v === undefined ? null : Math.round(v)) })
        }
        tick()
      }), i)
      if (!at) throw new InstrumentError(`T-${kind}:第 ${i + 1} 步 600 格內停不下來`)
      steps.push(at)
      if (i === 0 && !(at.target && at.card && at.focus)) throw new InstrumentError(`T-${kind} 前提沒成立:第一個目標本來就看得到,卡片要開著、焦點在裡面(${JSON.stringify(at)})`)
      if (i === 2 || !at.card) break
      await page.locator('[role=dialog][data-state=open]').getByRole('button').last().click({ timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`T-${kind}:第 ${i + 1} 步的「下一步」按不到`) })
    }
    return steps
  }
  const seen = (s) => s.target && s.card && s.focus
  const good = (s) => seen(s) && s.cut === 0
  for (const [kind, title, ok] of [
    ['page', '整頁捲、上下各有一條黏住的 64px、卡片帶圖 → 走完三步,目標都沒被蓋住', good],
    ['box', '目標被 160 高、有黏住表頭的捲動區裁掉(位置還在視窗範圍內)、卡片帶圖 → 走完三步,目標都沒被蓋住', seen],
    ['edge', '下一個目標只在視窗底露 4px → 走完三步,目標都看得到', good],
  ]) {
    const steps = await tour(kind)
    check(`T-${kind}`, 'contract', `導覽提示按「下一步」,${title},卡片看得到、焦點在卡片裡${kind === 'box' ? '' : '、內文沒有被壓矮'}`, steps.length === 3 && steps.every(ok), steps)
  }
  const still = await tour('still')
  check('T-still', 'contract', '導覽提示按「下一步」,下一個目標本來就看得到 → 一格不捲', still.length === 3 && still.every((s) => good(s) && s.scroll.every((v) => v === 0)), still)
  // 接著使用者自己用滾輪捲走 600:目標出了畫面,頁面停在使用者捲到的地方
  const from = await page.evaluate(() => { window.__left = 0; window.addEventListener('scroll', () => { window.__left++ }, { capture: true, passive: true }); return document.scrollingElement.scrollTop })
  await page.mouse.move(900, 500)
  await page.mouse.wheel(0, 600)
  await page.waitForFunction(() => window.__left > 0, null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('T-leave 前提沒成立:滾輪捲不動頁面') })
  const left = await page.evaluate(() => new Promise((res) => {
    let same = 0, last = -1, n = 0
    const tick = () => { const top = document.scrollingElement.scrollTop; same = top === last ? same + 1 : 0; last = top; if (same < 12 && ++n < 600) requestAnimationFrame(tick); else res({ top, target: document.getElementById('tour-2').getBoundingClientRect().bottom }) }
    tick()
  }))
  check('T-leave', 'contract', '導覽提示開著時使用者用滾輪把目標捲出畫面 → 停在使用者捲到的地方(捲 600 就是 600),不被拉回來', left.top - from === 600 && left.target < 0, { from, ...left })
  await page.evaluate(() => window.__scene(null))
  await page.evaluate(() => window.__scene({ tour: 'corner' }))
  const corner = await page.waitForSelector('[data-coachmark-corner][data-state=open]', { timeout: WAIT_CAP_MS }).then((card) => card.getAttribute('id'), () => { throw new InstrumentError('T-corner-id:角落的卡片沒有打開') })
  check('T-corner-id', 'contract', '導覽提示沒有目標、開在角落 → 產品給的 id 在卡片上', corner === 'whats-new', { id: corner })
  await page.evaluate(() => document.scrollingElement.scrollTo(0, 0))
}

/**
 * 一趟分成六站,一站自己掛場景、不靠前一站留下的東西,所以可以各開一個瀏覽器同時走(2026-12-27:列加到 62 列,一站接一站走要 42 秒,幾乎都在等影格)。
 * 六站的列加起來就是整趟;每個突變照樣走完六站。
 */
const STOPS = ['place', 'follow', 'resize', 'scroll', 'submenu', 'tour']
/** `only: 'tour'` 的突變只走導覽提示那幾列與對照列(別的列都沒有用到 Coachmark,改它一格都不會變);其他的分三份走,各約 10 秒、CPU 差不多重 */
const stopGroupsOf = (m) => m.only ? [[m.only]] : [['place', 'resize', 'tour'], ['follow', 'submenu'], ['scroll']]
async function runChecks(page, stops) {
  const checks = []
  const check = (id, kind, title, pass, detail) => checks.push({ id, kind, title, pass: !!pass, detail })
  /** 等浮層位置連續 3 個影格不動、而且自己身上沒有還在播的動畫(M 列不減少動態,開合動畫的縮放會改量到的矩形;不用固定睡眠) */
  const settle = async (id = 'content') => {
    const ok = await page.waitForFunction((id) => new Promise((res) => {
      const el = document.getElementById(id); let last = '', same = 0
      const tick = () => {
        const r = el.getBoundingClientRect()
        const moving = el.getAnimations().some((a) => a.playState === 'running')
        const k = [r.left, r.top, r.width, r.height, getComputedStyle(el.parentElement).visibility, getComputedStyle(el).visibility].join()
        same = k === last && !moving ? same + 1 : 0; last = k
        same >= 3 ? res(true) : requestAnimationFrame(tick)
      }
      tick()
    }), id, { timeout: WAIT_CAP_MS }).then(() => true, () => false)
    if (!ok) throw new InstrumentError(`浮層位置 ${WAIT_CAP_MS}ms 內等不到靜止`)
  }
  /** 換場景:先清空、再掛新場景,等浮層靜止 */
  const scene = async (s) => {
    await page.evaluate(() => window.__scene(null))
    await page.waitForSelector('#idle', { state: 'attached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('場景清不掉') })
    await page.evaluate((x) => window.__scene(x), s)
    await page.waitForSelector('#content', { state: 'attached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('浮層沒有打開') })
    await settle()
  }
  /** anchorId = 這一列的錨點那一格(C / H / R 列 = #cell;M 列換錨點之後 = #other) */
  const measure = (anchorId = 'cell') => page.evaluate((id) => {
    const el = document.getElementById('content')
    const box = (n) => { const r = n.getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height, b: r.bottom } }
    const header = el.querySelector('[data-slot="surface-header"], header, [data-popover-header]') ?? el.firstElementChild
    const body = el.querySelector('[data-body]')
    return { c: box(el), cell: box(document.getElementById(id)), header: header ? box(header) : null, body: body ? { ...box(body), sh: body.scrollHeight, ch: body.clientHeight } : null, visible: getComputedStyle(el).visibility !== 'hidden' && Number(getComputedStyle(el).opacity) > 0, clickable: getComputedStyle(el).pointerEvents !== 'none' }
  }, anchorId)
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi))

  // R(對照):沒開 coverAnchor 的 virtualRef 浮層照舊 —— 貼在錨點下方 8、水平置中(PopoverAnchor 改交包過一層的虛擬錨點給 Radix,畫面不得變)
  const plainRow = async () => {
    await scene({ cover: false, x: 570, y: 300, rows: ROWS.short })
    const r = await measure()
    const rx = r.cell.l + r.cell.w / 2
    check('R-plain-virtual', 'control', '沒開 coverAnchor 的 virtualRef 浮層:頂邊 = 錨點底邊 + 8、水平置中於錨點',
      r.visible && Math.abs(r.c.t - (r.cell.b + 8)) <= 1 && Math.abs(r.c.l + r.c.w / 2 - rx) <= 1, { got: r.c, cell: r.cell })
  }

  if (stops.includes('place')) {
    for (const [cname, [x, y]] of Object.entries(CELLS)) {
      for (const [rname, rows] of Object.entries(ROWS)) {
        await scene({ cover: true, x, y, rows })
        const m = await measure()
        const cx = m.cell.l + m.cell.w / 2, cy = m.cell.t + m.cell.h / 2
        const want = { l: clamp(cx - m.c.w / 2, PAD, VIEWPORT.width - PAD - m.c.w), t: clamp(cy - m.c.h / 2, PAD, VIEWPORT.height - PAD - m.c.h) }
        const push = { x: +(want.l - (cx - m.c.w / 2)).toFixed(1), y: +(want.t - (cy - m.c.h / 2)).toFixed(1) }
        const err = { x: +(m.c.l - want.l).toFixed(2), y: +(m.c.t - want.t).toFixed(2) }
        check(`C-${cname}-${rname}`, 'contract', `蓋在錨點上:錨點 ${cname} × 內容 ${rname} → 中心 = 錨點中心、碰邊推回離邊 ${PAD}(應推回 x ${push.x} / y ${push.y})`,
          m.visible && Math.abs(err.x) <= 1 && Math.abs(err.y) <= 1, { want, got: { l: m.c.l, t: m.c.t, w: m.c.w, h: m.c.h }, push, err, visible: m.visible })
      }
    }

    // H:比視窗還高 → 高 = 視窗高 − 16;標題列固定、內文區自己捲(捲 100 之後標題列不動、內文頂邊 = 標題列底邊)
    await scene({ cover: true, x: 570, y: 300, rows: ROWS.over })
    const before = await measure()
    await page.evaluate(() => { document.querySelector('[data-body]').scrollTop = 100 })
    await page.waitForFunction(() => document.querySelector('[data-body]').scrollTop === 100, null, { timeout: WAIT_CAP_MS }).catch(() => {})
    const after = await measure()
    const scrolled = await page.evaluate(() => document.querySelector('[data-body]').scrollTop)
    const hOk = Math.abs(before.c.h - (VIEWPORT.height - 2 * PAD)) <= 1
    const headerFixed = !!before.header && !!after.header && Math.abs(after.header.t - before.header.t) <= 0.5 && Math.abs(after.header.t - before.c.t - 1) <= 1.5
    const bodyScrolls = scrolled === 100 && !!after.body && after.body.sh > after.body.ch && Math.abs(after.body.t - after.header.b) <= 0.5
    check('H-over-viewport', 'contract', `內容比視窗還高 → 浮層高 = 視窗高 − ${2 * PAD}、標題列固定在頂端、內文區自己捲(捲 100 後標題列不動、內文頂邊 = 標題列底邊)`,
      hOk && headerFixed && bodyScrolls, { height: before.c.h, want: VIEWPORT.height - 2 * PAD, header: [before.header, after.header], body: after.body, scrolled })

    // V / D:錨點在捲動區裡(2026-12-03 BL-214 (A))—— 「錨點看不到就藏」判的是**真的錨點**,不是交給 Radix 的虛擬矩形。
    // V:錨點貼著捲動區頂(月曆第一週的格子),浮層置中後上緣高過捲動區頂 → 照畫、中心 = 錨點中心(popper 1.4.0 拿虛擬矩形判會藏掉,下游 ws-1203-1)
    const CLIP = { x: 300, y: 300, w: 600, h: 300, inner: 1200 }
    await scene({ cover: true, clip: CLIP, rows: ROWS.short })
    const v = await measure()
    {
      const cx = v.cell.l + v.cell.w / 2, cy = v.cell.t + v.cell.h / 2
      const want = { l: clamp(cx - v.c.w / 2, PAD, VIEWPORT.width - PAD - v.c.w), t: clamp(cy - v.c.h / 2, PAD, VIEWPORT.height - PAD - v.c.h) }
      const err = { x: +(v.c.l - want.l).toFixed(2), y: +(v.c.t - want.t).toFixed(2) }
      // 前提只看場景本身(錨點在捲動區裡、照規格置中的上緣會高過捲動區頂),不看量到的浮層 —— 浮層擺錯是產品裁決,不是前提
      const premise = want.t < CLIP.y && v.cell.t >= CLIP.y - 0.5
      if (!premise) throw new InstrumentError(`V-clip-top-row 前提沒成立:照規格置中的上緣 ${want.t} 要高過捲動區頂 ${CLIP.y}、錨點要在捲動區裡(${v.cell.t})`)
      check('V-clip-top-row', 'contract', `錨點貼著捲動區頂、浮層上緣高過捲動區頂 → 照畫(錨點看得到),中心 = 錨點中心`,
        v.visible && Math.abs(err.x) <= 1 && Math.abs(err.y) <= 1, { want, got: { l: v.c.l, t: v.c.t, w: v.c.w, h: v.c.h }, err, visible: v.visible, clipTop: CLIP.y })
    }
    // D:錨點整個捲出捲動區(仍在視窗裡)→ 藏起來;錨點沒有版面(display:none)→ 藏起來
    await page.evaluate(() => { document.getElementById('scroller').scrollTop = 200 })
    await page.waitForFunction(() => document.getElementById('scroller').scrollTop === 200, null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('捲動區捲不到 200') })
    await settle()
    const d = await measure()
    if (!(d.cell.b <= CLIP.y && d.cell.t >= 0)) throw new InstrumentError(`D-clip-scrolled-out 前提沒成立:錨點要整個在捲動區頂(${CLIP.y})之上、仍在視窗裡(實得 ${d.cell.t}–${d.cell.b})`)
    check('D-clip-scrolled-out', 'contract', '錨點整個捲出捲動區(仍在視窗裡)→ 浮層藏起來', !d.visible, { visible: d.visible, cell: d.cell })
    await scene({ cover: true, x: 570, y: 300, rows: ROWS.short, noLayout: true })
    const n = await measure()
    check('D-no-layout', 'contract', '錨點沒有版面(display:none)→ 浮層藏起來', !n.visible, { visible: n.visible, cell: n.cell, got: n.c })

    // P:一般擺法(沒開 coverAnchor;2026-12-07)—— 捲動區裡只露一小條也算看得到、不扣邊距;整個看不到才藏;視窗那一關扣 collisionPadding(升版前)
    await scene({ cover: false, clip: CLIP, rows: ROWS.short })
    const SLIVER = 6
    await page.evaluate((top) => { document.getElementById('scroller').scrollTop = top }, CELL.height - SLIVER)
    await page.waitForFunction((top) => document.getElementById('scroller').scrollTop === top, CELL.height - SLIVER, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`捲動區捲不到 ${CELL.height - SLIVER}`) })
    await settle()
    const ps = await measure()
    const shown = +(ps.cell.b - CLIP.y).toFixed(1)
    // 前提:錨點只露一小條在捲動區裡,而且少於 Radix 扣的 collisionPadding(PAD)—— 不然量不到「扣邊距」這件事
    if (!(ps.cell.t < CLIP.y && shown > 0 && shown < PAD)) throw new InstrumentError(`P-plain-sliver 前提沒成立:錨點要只露 0–${PAD}px 在捲動區頂之下(實得 ${shown}px,錨點 ${ps.cell.t}–${ps.cell.b})`)
    // 位置照一般擺法(同 R 列):頂邊 = 錨點底邊 + 8、水平置中 —— 看得到、點得到但畫在別處也是錯的(BL-650)
    const psWant = { l: clamp(ps.cell.l + ps.cell.w / 2 - ps.c.w / 2, PAD, VIEWPORT.width - PAD - ps.c.w), t: ps.cell.b + 8 }
    check('P-plain-sliver', 'contract', `一般擺法:錨點只露 ${SLIVER}px 在捲動區裡(少於 collisionPadding ${PAD})→ 照畫、點得到、貼在錨點下方 8 且水平置中`,
      ps.visible && ps.clickable && Math.abs(ps.c.l - psWant.l) <= 1 && Math.abs(ps.c.t - psWant.t) <= 1,
      { visible: ps.visible, clickable: ps.clickable, want: psWant, got: { l: ps.c.l, t: ps.c.t }, shownPx: shown, cell: ps.cell })
    await page.evaluate(() => { document.getElementById('scroller').scrollTop = 200 })
    await page.waitForFunction(() => document.getElementById('scroller').scrollTop === 200, null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('捲動區捲不到 200') })
    await settle()
    const po = await measure()
    if (!(po.cell.b <= CLIP.y && po.cell.t >= 0)) throw new InstrumentError(`P-plain-scrolled-out 前提沒成立:錨點要整個在捲動區頂(${CLIP.y})之上、仍在視窗裡(實得 ${po.cell.t}–${po.cell.b})`)
    check('P-plain-scrolled-out', 'contract', '一般擺法:錨點整個捲出捲動區(仍在視窗裡)→ 浮層藏起來', !po.visible, { visible: po.visible, cell: po.cell })
    await scene({ cover: false, x: 570, y: 300, rows: ROWS.short, noLayout: true })
    const pn = await measure()
    check('P-plain-no-layout', 'contract', '一般擺法:錨點沒有版面(display:none)→ 浮層藏起來', !pn.visible, { visible: pn.visible, cell: pn.cell, got: pn.c })
    // 視窗那一關照升版前(popper 1.2.8:只比視窗、扣 collisionPadding):錨點離視窗底只露 6px → 藏
    await scene({ cover: false, x: 570, y: VIEWPORT.height - SLIVER, rows: ROWS.short })
    const pv = await measure()
    const shownV = +(VIEWPORT.height - pv.cell.t).toFixed(1)
    if (!(pv.cell.b > VIEWPORT.height && shownV > 0 && shownV < PAD)) throw new InstrumentError(`P-plain-viewport-sliver 前提沒成立:錨點要只露 0–${PAD}px 在視窗底(實得 ${shownV}px,錨點 ${pv.cell.t}–${pv.cell.b})`)
    check('P-plain-viewport-sliver', 'contract', `一般擺法:錨點離視窗底只露 ${SLIVER}px(少於 collisionPadding ${PAD})→ 浮層藏起來(= 升版前 popper 1.2.8)`,
      !pv.visible, { visible: pv.visible, shownPx: shownV, cell: pv.cell })

    // P-context:右鍵選單 —— 定位用的是按下那一點(指標打開時寬高 0 的透明點),「沒有版面 / 裁切祖先」那一關判整個觸發區
    const REGION = { x: 300, y: 520, w: 600, h: VIEWPORT.height - 520 }
    const rightClickAt = async (y, x = REGION.x + 200, region = REGION) => {
      await page.evaluate(() => window.__scene(null))
      await page.waitForSelector('#idle', { state: 'attached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('場景清不掉') })
      await page.evaluate((x) => window.__scene(x), { context: region })
      await page.waitForSelector('#region', { state: 'attached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('右鍵選單的觸發區沒有掛上') })
      await page.mouse.click(x, y, { button: 'right' })
      await page.waitForSelector('#menu', { state: 'attached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`在 (${x}, ${y}) 按右鍵,選單沒有打開`) })
      await settle('menu')
      return page.evaluate(() => {
        const el = document.getElementById('menu')
        const point = document.querySelector('[data-context-menu-anchor]')?.getBoundingClientRect()
        return { visible: getComputedStyle(el).visibility !== 'hidden' && Number(getComputedStyle(el).opacity) > 0, clickable: getComputedStyle(el).pointerEvents !== 'none',
          inside: (({ left, top, right, bottom }) => left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight)(el.getBoundingClientRect()),
          point: point ? { l: point.left, t: point.top, w: point.width, h: point.height } : null }
      })
    }
    const cp = await rightClickAt(REGION.y + 100)
    // 前提:定位用的那一點寬高都是 0 —— 不然量不到「判那一點會被當成沒有版面」這件事
    if (!(cp.point && cp.point.w === 0 && cp.point.h === 0)) throw new InstrumentError(`P-context-pointer 前提沒成立:指標打開時定位點要寬高 0(實得 ${JSON.stringify(cp.point)})`)
    check('P-context-pointer', 'contract', '右鍵選單:在觸發區中間按右鍵 → 選單看得到、點得到(定位點寬高 0,判的是整個觸發區)',
      cp.visible && cp.clickable, cp)
    // 貼著視窗四邊:整個在視窗裡就看得到,而且浮層自己在視窗內
    const NEAR_EDGE_PX = 4 // @value-role: fixture — 造情境用的按點位置(離視窗邊幾 px),改它不會放寬判定
    const { width: W, height: H } = VIEWPORT
    const FULL = { x: 0, y: 0, w: W, h: H }
    const edges = {}
    for (const [side, x, y] of [['左', NEAR_EDGE_PX, 300], ['右', W - NEAR_EDGE_PX, 300], ['上', 600, NEAR_EDGE_PX], ['下', 600, H - NEAR_EDGE_PX]]) {
      const at = await rightClickAt(y, x, FULL)
      if (!(at.point && Math.abs(at.point.l - x) < 1 && Math.abs(at.point.t - y) < 1)) throw new InstrumentError(`P-context-viewport-edge 前提沒成立:定位點要在按下的 (${x}, ${y})(實得 ${JSON.stringify(at.point)})`)
      edges[side] = at
    }
    check('P-context-viewport-edge', 'contract', `右鍵選單:在離視窗左、右、上、下 ${NEAR_EDGE_PX}px 處按右鍵(少於 collisionPadding ${PAD})→ 選單都看得到、點得到、整塊在視窗內`,
      Object.values(edges).every((at) => at.visible && at.clickable && at.inside), edges)
    for (const box of WRAP_DISPLAYS) {
      await scene({ box, rows: ROWS.short })
      const m = await measure()
      const real = await page.evaluate(() => { const r = document.getElementById('cell').getBoundingClientRect(); return { display: getComputedStyle(document.getElementById('box')).display, shown: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.id === 'cell' } })
      if (real.display !== box || !real.shown) throw new InstrumentError(`P-box-${box} 前提沒成立:外面那一層要是 ${box}、錨點要真的露著(實得 ${JSON.stringify(real)})`)
      check(`P-box-${box}`, 'contract', `一般擺法:錨點絕對定位、真的露著,外面那一層是 ${box}(${box === 'inline' ? '`overflow`' : '`position`'} 對它沒有作用)→ 浮層看得到`, m.visible, { visible: m.visible, cell: m.cell })
    }
    const thin = {}
    for (const [side, x, y, size] of [['左', 0, 300, [4, 40]], ['右', W - 4, 300, [4, 40]], ['上', 600, 0, [40, 4]], ['下', 600, H - 4, [40, 4]]]) {
      await scene({ cover: false, x, y, size, rows: ROWS.short })
      const m = await measure()
      thin[side] = { visible: m.visible, cell: m.cell }
    }
    check('P-plain-edge-inside', 'contract', '一般擺法:貼著視窗左、右、上、下的 4px 細錨點(整個在視窗裡)→ 浮層都看得到', Object.values(thin).every((m) => m.visible), thin)
    // 視窗縮小,按下的那一點不在畫面上了(觸發區還露著)→ 藏,不浮在別處
    await rightClickAt(300, 1000, FULL)
    try {
      await page.setViewportSize({ width: 800, height: H })
      await settle('menu')
      const gone = await page.evaluate(() => { const c = getComputedStyle(document.getElementById('menu')); return Number(c.opacity) > 0 ? c.visibility : 'hidden' }) // 焦點在裡面時用全透明藏(BL-1234)
      check('P-context-point-gone', 'contract', '右鍵選單:開著時視窗縮小、按下的那一點不在畫面上了 → 選單藏起來', gone === 'hidden', { visibility: gone })
    } finally { await page.setViewportSize(VIEWPORT) }
  }

  if (stops.includes('follow')) {
    // F:觸發元素只露一部分,整塊被推走 50px;`swap` = 開著時先換成新的一顆(位置不變)再推
    const push = 50
    await page.evaluate(() => { window.__pageResize = 0; for (const t of [window, window.visualViewport]) t.addEventListener('resize', (e) => { if (!e.isTrusted) window.__pageResize++ }) }) // 只數程式發的:上一段把視窗放回原大小,瀏覽器自己的那一則會晚到
    for (const [kind, swap, wrap] of [...FOLLOW_KINDS.map((k) => [k]), ...SWAP_KINDS.map((k) => [k, true]), ...WRAP_DISPLAYS.map((d) => ['popover', false, d])]) {
      const id = wrap ? `F-${wrap}-push` : `F-${swap ? 'swapped' : 'clipped'}-push-${kind}`
      await page.evaluate(() => window.__scene(null))
      await page.waitForSelector('#idle', { state: 'attached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('場景清不掉') })
      await page.evaluate((x) => window.__scene(x), { follow: kind, wrap })
      const at = () => page.evaluate(() => new Promise((res) => {
        let last = '', same = 0, n = 0
        const tick = () => {
          const t = document.querySelector('[data-follow-trigger], #follow-clip [role=combobox]')?.getBoundingClientRect(), w = document.querySelector('[data-radix-popper-content-wrapper]')?.getBoundingClientRect()
          const k = t && w ? [t.top, t.height, w.top].join() : ''
          same = k && k === last ? same + 1 : 0; last = k
          if (same >= 12) res({ trigger: t.top, height: t.height, gap: w.top - t.top, seen: getComputedStyle(document.querySelector('[data-radix-popper-content-wrapper]').firstElementChild).visibility === 'visible', shown: document.getElementById('follow-clip').getBoundingClientRect().bottom - t.top }); else if (++n > 600) res(null); else requestAnimationFrame(tick)
        }
        tick()
      }))
      const before = await at()
      if (!before || Math.abs(before.height - 100) > 1 || !(before.shown > 0 && before.shown < before.height)) throw new InstrumentError(`${id} 前提沒成立:浮層要開著、觸發元素高 100 而且只露一部分(實得 ${JSON.stringify(before)})`)
      if (wrap) {
        const box = await page.evaluate(() => { const c = getComputedStyle(document.querySelector('[data-follow-wrap]')); return [c.display, c.overflow] })
        if (box.join() !== `${wrap},hidden`) throw new InstrumentError(`${id} 前提沒成立:外面那一層要是 ${wrap}、overflow hidden(實得 ${box})`)
      }
      if (swap) {
        await page.evaluate((x) => { window.__old = document.querySelector('[data-follow-trigger]'); window.__scene(x) }, { follow: kind, swapped: 1 })
        await at() // 舊的那顆離開頁面會醒來跟 12 格(`STILL_FRAMES`);等兩輪、確定睡了才推,不然是那幾格順便跟到的
        const now = await at(), same = await page.evaluate(() => window.__old.isConnected)
        if (same || !now || Math.abs(now.gap - before.gap) > 1) throw new InstrumentError(`${id} 前提沒成立:要換成新的一顆、浮層還開在同一個位置(${JSON.stringify({ same, before, now })})`)
      }
      await page.evaluate((px) => { document.getElementById('follow-push').style.height = `${px}px` }, push)
      const after = await at()
      if (!after || Math.abs(after.trigger - before.trigger - push) > 1) throw new InstrumentError(`${id}:觸發元素沒有被推走 ${push}px(${JSON.stringify(after)})`)
      check(id, 'contract', `${kind}:觸發元素只露一部分${swap ? '、開著時換成新的一顆' : ''}${wrap ? `、外面包一層 ${wrap} 的 overflow: hidden` : ''}、整塊被推走 ${push}px → 浮層跟著它(離觸發元素的距離不變)、看得到`, Math.abs(after.gap - before.gap) <= 1 && before.seen && after.seen, { before, after })
    }
    const heard = await page.evaluate(() => window.__pageResize)
    check('F-page-resize-quiet', 'contract', `推這 ${FOLLOW_KINDS.length + SWAP_KINDS.length + WRAP_DISPLAYS.length} 次時,產品自己在 window、visualViewport 上聽的 resize 沒有被叫`, heard === 0, { heard })
  }

  if (stops.includes('resize')) {
    // F:開著時觸發元素自己變寬、再變窄(欄位裡打字、換了標籤)。浮層的最小寬跟著它
    const wider = []
    for (const kind of ['menu', 'select']) {
      await page.evaluate(() => window.__scene(null))
      await page.waitForSelector('#idle', { state: 'attached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('場景清不掉') })
      await page.evaluate((x) => window.__scene(x), { follow: kind, deep: true })
      wider.push(await page.evaluate(async (kind) => {
        const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((next) => requestAnimationFrame(next)) }
        const trigger = () => document.querySelector('[data-follow-trigger], #follow-clip [role=combobox]'), shell = () => document.querySelector('[data-radix-popper-content-wrapper]')
        await frames(20)
        let loops = 0; const widths = [], hear = (e) => { if (/ResizeObserver loop/.test(e.message)) loops++ }
        window.addEventListener('error', hear)
        for (const wide of [320, 480, 200, 400]) {
          if (kind === 'menu') window.__scene({ follow: kind, deep: true, wide }); else trigger().style.width = `${wide}px`
          await frames(4)
          widths.push([wide, Math.round(shell().getBoundingClientRect().width)])
        }
        window.removeEventListener('error', hear)
        return { kind, loops, widths }
      }, kind))
    }
    if (!wider.every((w) => w.widths.every(([wide, got]) => got >= Math.min(wide, 240) - 1))) throw new InstrumentError(`F-wider-quiet 前提沒成立:浮層要跟著觸發元素變寬(${JSON.stringify(wider)})`)
    check('F-wider-quiet', 'contract', '開著時觸發元素變寬、變窄 → 浮層跟著變,頁面收到 0 次「ResizeObserver loop」錯誤', wider.every((w) => w.loops === 0), wider)

    // F:開著時觸發元素自己變高、再變矮(選的標籤換到第二列)。浮層內容放不下,高度跟著剩下的地方變
    const taller = []
    for (const kind of ['menu', 'hover-card']) {
      await page.evaluate(() => window.__scene(null))
      await page.waitForSelector('#idle', { state: 'attached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('場景清不掉') })
      await page.evaluate((x) => window.__scene(x), { follow: kind, long: true })
      taller.push(await page.evaluate(async (kind) => {
        const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((next) => requestAnimationFrame(next)) }
        await frames(20)
        let loops = 0; const heights = [], hear = (e) => { if (/ResizeObserver loop/.test(e.message)) loops++ }
        window.addEventListener('error', hear)
        for (const high of [132, 172, 100]) {
          window.__scene({ follow: kind, long: true, high })
          await frames(4)
          heights.push([high, Math.round(document.querySelector('[data-radix-popper-content-wrapper]').getBoundingClientRect().height)])
        }
        window.removeEventListener('error', hear)
        return { kind, loops, heights }
      }, kind))
    }
    if (!taller.every(({ heights: [[, a], [, b], [, c]] }) => a - b === 40 && c - b === 72)) throw new InstrumentError(`F-taller-quiet 前提沒成立:浮層的高要跟著剩下的地方變(${JSON.stringify(taller)})`)
    check('F-taller-quiet', 'contract', '開著時觸發元素變高、變矮,浮層的高跟著剩下的地方變 → 頁面收到 0 次「ResizeObserver loop」錯誤', taller.every((w) => w.loops === 0), taller)
  }

  if (stops.includes('scroll')) {
    // F:浮層裡的捲動區也看著自己的大小(放不放得下)。每一種都要真的變高變矮
    const scrolling = []
    for (const kind of ['popover', 'popover-no-avoid', 'popover-own-padding', 'popover-scroll-area', 'tags', 'people', 'tags-picked', 'people-picked']) for (const hover of kind.endsWith('-picked') ? [true] : [false, true]) {
      await page.mouse.move(2, 2)
      await page.evaluate(() => window.__scene(null))
      await page.waitForSelector('#idle', { state: 'attached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('場景清不掉') })
      const [grows, real] = kind.split('-picked')
      await page.evaluate((x) => window.__scene(x), { grows, high: 32 })
      // `still` = 連續幾格都沒變才讀;不給 = 剛好等 `frames` 格(量的那幾步)。60 格還在變就照樣讀,前提與判定自己會說不對
      const read = (frames, still) => page.evaluate(async ({ frames, still }) => {
        const now = () => {
          const shell = document.querySelector('[data-radix-popper-content-wrapper]'), box = shell?.getBoundingClientRect()
          return box && { x: box.x + box.width / 2, y: box.y + 60, bars: shell.querySelectorAll('[data-orientation][data-state]').length, high: [document.querySelector('[data-grows]').getBoundingClientRect().height, box.height].map(Math.round) }
        }
        for (let i = 0, same = 0, last = ''; i < frames && !(still && same >= still); i++) {
          await new Promise((next) => requestAnimationFrame(next))
          const key = still ? JSON.stringify(now() ?? '') : ''
          same = key.length > 2 && key === last ? same + 1 : 0; last = key
        }
        return now()
      }, { frames, still })
      if (hover) { const at = await read(60, 3); await page.mouse.move(at.x, at.y); await page.mouse.move(at.x + 3, at.y + 3) }
      // 打開後浮層會醒著跟 12 格(`STILL_FRAMES`):多等兩格、確定睡了才開始量,不然是那幾格順便寫好的
      const { bars } = await read(60, 14), heights = []
      if (hover && !/^popover(-no-avoid|-own-padding)?$/.test(grows) && !bars) throw new InstrumentError(`F-scroll-hover-quiet 前提沒成立:滑鼠停上去捲軸要出來(${kind})`)
      await page.evaluate(() => { window.__loops = 0; window.__hear ??= (window.addEventListener('error', (e) => { if (/ResizeObserver loop/.test(e.message)) window.__loops++ }), true) })
      if (real === undefined) for (const high of [60, 116, 32]) {
        await page.evaluate((x) => window.__scene(x), { grows, high })
        heights.push((await read(5)).high)
      } else for (let i = 1; i <= 5; i++) {
        await page.locator('[role=option]').nth(i).click({ timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`點不到第 ${i + 1} 個選項(${kind})`) })
        heights.push((await read(12)).high)
      }
      scrolling.push({ kind, hover, real: real !== undefined, loops: await page.evaluate(() => window.__loops), heights })
    }
    await page.mouse.move(2, 2)
    if (!scrolling.every(({ real, heights: [a, b, c, , e] }) => real ? e[0] > a[0] && e[1] < a[1] : b[0] > a[0] && a[0] > c[0] && a[1] < c[1] && b[1] < c[1])) throw new InstrumentError(`F-scroll-quiet 前提沒成立:觸發元素變高時浮層要跟著變矮(${JSON.stringify(scrolling)})`)
    for (const [id, hover, how] of [['F-scroll-quiet', false, ''], ['F-scroll-hover-quiet', true, ',滑鼠停在上面、真的點選項']]) {
      const rows = scrolling.filter((w) => w.hover === hover)
      check(id, 'contract', `裡面有捲動區的浮層(小窗、多選、多人的清單)開著時觸發元素變高、變矮${how} → 頁面收到 0 次「ResizeObserver loop」錯誤`, rows.every((w) => w.loops === 0), rows)
    }
  }

  if (stops.includes('resize')) {
    // F:各邊各給留白的由 Floating UI 換邊。觸發元素上緣 280:變到 360 高時下方剩 42,上方有 252
    await page.evaluate(() => window.__scene(null))
    await page.waitForSelector('#idle', { state: 'attached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('場景清不掉') })
    const flips = []
    for (const high of [32, 116, 360]) {
      await page.evaluate((x) => window.__scene(x), { grows: 'popover-own-padding', high })
      flips.push(await page.evaluate(async (high) => {
        for (let i = 0; i < 20; i++) await new Promise((next) => requestAnimationFrame(next))
        const box = document.querySelector('[data-radix-popper-content-wrapper]').getBoundingClientRect()
        return { high, side: box.bottom <= document.querySelector('[data-grows]').getBoundingClientRect().top ? 'top' : 'bottom', height: Math.round(box.height) }
      }, high))
    }
    if (flips[0].side !== 'bottom') throw new InstrumentError(`F-own-padding-flip 前提沒成立:一開始要在下方(${JSON.stringify(flips)})`)
    check('F-own-padding-flip', 'contract', '各邊各給留白的小窗開著時,觸發元素變高到下方剩一點 → 換到上方,用得到上方的高', flips[2].side === 'top' && flips[2].height > 200, flips)
  }

  if (stops.includes('submenu')) {
    // F:進場動畫中就開了子選單。停歪與否看最後一格算到哪,不是每次都歪(修前約一半)→ 開 15 次,次次都要對
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    try {
      const gaps = []
      for (let i = 0; i < 15; i++) {
        await page.evaluate(() => window.__scene(null))
        await page.waitForSelector('#idle', { state: 'attached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('場景清不掉') })
        // 選單打開後第 0 / 2 / 4 / 6 / 8 格(60Hz)開子選單。機器忙時一格可以比整段動畫還長,數格數會數過頭 →
        // 一看到主選單的進場動畫就停住、撥到那一格的時刻,開了子選單再放開讓它自己播完
        const entering = await page.evaluate(async (frames) => {
          const menu = () => document.getElementById('sub-row')?.closest('[role=menu]')
          window.__entered = false
          window.__hearEnter ??= (document.addEventListener('animationstart', (e) => { if (e.target === menu()) window.__entered = true }, true), true)
          window.__scene({ submenu: frames ? 'closed' : 'open' })
          if (!frames) return 'together' // 跟選單同時開 = 進場動畫還沒開始;動畫真的播了,由聽到的 animationstart 說
          let entrance
          for (let n = 0; !entrance && n < 60; n++) {
            await new Promise(requestAnimationFrame)
            entrance = menu()?.getAnimations().find((a) => a.playState === 'running')
          }
          if (!entrance) return false
          entrance.pause()
          entrance.currentTime = frames * 1000 / 60
          const during = entrance.currentTime < entrance.effect.getComputedTiming().endTime // 開的那一刻主選單自己還在進場(子選單的動畫不算)
          window.__scene({ submenu: 'open' })
          entrance.play()
          return during
        }, (i % 5) * 2)
        gaps.push(await page.evaluate((entering) => new Promise((res) => {
          let same = 0, last = '', n = 0
          const tick = () => {
            const row = document.getElementById('sub-row'), menu = document.getElementById('sub-menu')
            const moving = !!row && document.getAnimations().some((a) => a.playState === 'running')
            const a = row?.getBoundingClientRect(), b = menu?.getBoundingClientRect(), k = a && b && !moving ? [b.left - a.right, b.top - a.top].join() : ''
            same = k && k === last ? same + 1 : 0; last = k
            if (same >= 6) res({ x: b.left - a.right, y: b.top - a.top, seen: entering && window.__entered }); else if (++n > 600) res(null); else requestAnimationFrame(tick)
          }
          tick()
        }), entering))
      }
      if (gaps.some((g) => !g?.seen)) throw new InstrumentError(`F-submenu-while-entering 前提沒成立:要在進場動畫中打開、停下後量得到(${JSON.stringify(gaps)})`)
      check('F-submenu-while-entering', 'contract', '選單進場動畫中就開了子選單(打開後第 0 到 8 格,共 15 次)→ 停下後離觸發列 8、上緣對齊', gaps.every((g) => Math.abs(g.x - 8) < 0.5 && Math.abs(g.y) < 0.5), gaps.map((g) => `${g.x},${g.y}`))
    } finally { await page.emulateMedia({ reducedMotion: 'reduce' }) }
  }

  if (stops.includes('tour')) {
    await tourRows(page, check)
    await plainRow()
  }

  if (stops.includes('submenu')) {
    // M:換錨點 —— 不開減少動態(收起時浮層還掛著播收起動畫;減少動態下一收起就卸載,重新打開是新的浮層,量不到這件事)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    try {
      for (const cover of [false, true]) {
        for (const how of ['open', 'closing']) {
          const id = `M-${how}-${cover ? 'cover' : 'plain'}`
          await scene({ cover, ...REANCHOR.from, rows: ROWS.short, other: REANCHOR.to, open: true })
          const before = await measure('cell')
          if (how === 'open') {
            // 一直開著:改指另一格 + 重畫
            await page.evaluate(() => { window.__openNode = document.getElementById('content'); window.__reanchor('other', true) })
          } else {
            // 收起動畫中又打開:先關(等到這個節點變 closed —— 它還掛著播收起動畫),同一個影格裡改指另一格 + 打開
            const pre = await page.evaluate(() => new Promise((res) => {
              const node = document.getElementById('content')
              window.__openNode = node
              window.__setOpen(false)
              const deadline = performance.now() + 2000
              const tick = () => {
                const el = document.getElementById('content')
                if (el !== node) return res({ ok: false, why: el ? '浮層換了一個節點' : '浮層一收起就卸載了(沒有收起動畫 —— 減少動態沒切掉?)' })
                if (el.getAttribute('data-state') === 'closed') {
                  const exiting = el.getAnimations().some((a) => a.playState === 'running')
                  window.__reanchor('other', true)
                  return res({ ok: true, exiting })
                }
                if (performance.now() > deadline) return res({ ok: false, why: '2 秒內等不到 data-state=closed' })
                requestAnimationFrame(tick)
              }
              tick()
            }))
            if (!pre.ok) throw new InstrumentError(`${id} 前提沒成立:${pre.why}`)
            if (!pre.exiting) throw new InstrumentError(`${id} 前提沒成立:收起時浮層沒有在播收起動畫 —— 量的不是「收起動畫中又打開」`)
          }
          await page.waitForFunction(() => document.getElementById('content')?.getAttribute('data-state') === 'open', null, { timeout: WAIT_CAP_MS })
            .catch(() => { throw new InstrumentError(`${id}:重新打開後 ${WAIT_CAP_MS}ms 內浮層沒有回到 open`) })
          await settle()
          const sameNode = await page.evaluate(() => window.__openNode === document.getElementById('content'))
          if (!sameNode) throw new InstrumentError(`${id} 前提沒成立:換錨點時浮層被卸載又重掛 —— 這一列量的是「浮層還掛著時換錨點」`)
          const m = await measure('other')
          const cx = m.cell.l + m.cell.w / 2, cy = m.cell.t + m.cell.h / 2
          const want = cover
            ? { l: clamp(cx - m.c.w / 2, PAD, VIEWPORT.width - PAD - m.c.w), t: clamp(cy - m.c.h / 2, PAD, VIEWPORT.height - PAD - m.c.h) }
            : { l: cx - m.c.w / 2, t: m.cell.b + 8 }
          const err = { x: +(m.c.l - want.l).toFixed(2), y: +(m.c.t - want.t).toFixed(2) }
          check(id, 'contract',
            `換錨點(不減少動態;${how === 'open' ? '一直開著就換' : '收起動畫中又打開、同時換'}${cover ? ';coverAnchor' : ''})→ 浮層跟到新的那一格:${cover ? '中心 = 新錨點中心' : '頂邊 = 新錨點底邊 + 8、水平置中'}`,
            m.visible && Math.abs(err.x) <= 1 && Math.abs(err.y) <= 1, { want, got: { l: m.c.l, t: m.c.t, w: m.c.w, h: m.c.h }, err, before: { l: before.c.l, t: before.c.t }, anchor: m.cell, visible: m.visible })
        }
      }
    } finally {
      await page.emulateMedia({ reducedMotion: 'reduce' })
    }
  }
  return checks
}

/** 一次(一站或三分之一趟)最多多久:超過就是頁面卡死。說出是哪一趟、停在哪個函式再結束;不等外層 180 秒砍掉(砍掉就什麼都沒印) */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「一趟平常實量 285 次最慢 23.5 秒;等 60000 毫秒還沒結束就當頁面卡死,約 2.5 倍(倍數是 AI 推導)」
const RUN_CAP_MS = 60_000
const whereOf = new WeakMap()
const openPage = async (b) => {
  const page = await (await b.newContext({ viewport: VIEWPORT, reducedMotion: 'reduce' })).newPage()
  whereOf.set(page, await stuckLocator(page))
  return page
}
const runVariant = async (page, label, code, stops) => {
  return finishWithin(() => walkVariant(page, label, code, stops), {
    capMs: RUN_CAP_MS, where: whereOf.get(page),
    fail: (at) => new InstrumentError(`「${label}」(${stops.join('、')})跑了 ${RUN_CAP_MS / 1000} 秒沒有結束,頁面停在:${at}`),
  })
}
/** 打包一次,同一種原始碼的每一站共用 */
async function bundleVariant(mutate) {
  const code = await bundleDsHarness({ root: SOURCE_ROOT, harness: HARNESS, harnessName: 'overlay-cover-anchor-harness.tsx', mutate })
  mutate?.assertApplied?.()
  return code
}
async function walkVariant(page, label, code, stops) {
  const { pageErrors, dispose } = await mountHarness(page, await code, '#ready')
  try {
    await page.addStyleTag({ content: STYLE })
    const checks = await runChecks(page, stops)
    if (pageErrors.length) throw new InstrumentError(`頁面例外:${pageErrors.join(' | ')}`)
    return { label, checks }
  } finally {
    dispose()
  }
}

function report({ label, checks }) {
  console.log(`\n── ${label} ──`)
  for (const c of checks) {
    console.log(`  ${c.pass ? '✓' : '✗'} ${c.id.padEnd(22)} ${c.kind === 'control' ? '[對照] ' : ''}${c.title}`)
    if (!c.pass) console.log(`      實得:${JSON.stringify(c.detail)}`)
  }
}
const redIds = (checks) => checks.filter((c) => !c.pass).map((c) => c.id).sort()
/** 判定紅的那一行 —— 判定模式與 selftest 基準共用(npm 別名與 CI 只跑 --selftest,基準紅就是產品裁決,不能只印「量具不可信」) */
const verdictRedLine = (red) => `\n✗ 蓋在錨點上的浮層:${red.length} 條不符(${red.join(' / ')})—— SSOT popover.spec.md「蓋在錨點上(展開型)」`

const STYLE = await compileDsCss({ root: SOURCE_ROOT, extraSources: [HARNESS] })
/**
 * 同時開幾個瀏覽器(`--lanes=<n>`);每一站自己重新載入頁面,彼此不相干。
 * 預設是共用值的五倍:走一站大半在等影格與進場動畫。4 核實量整支 `--selftest`(2026-12-27,41 種突變):12 個 118 秒、20 個 99 秒(那時突變分兩份走)。
 */
const LANES = lanesFromArgs(process.argv, DEFAULT_BROWSER_LANES * 5)
/** 開過的瀏覽器全部:收尾時有關不掉的就直接結束行程,不等 Playwright 每個 30 秒 */
const opened = []
const lanePages = pageLanes({
  launch: async () => {
    const browser = await launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })
    opened.push(browser)
    return browser
  },
  openPage,
})

/** 走完幾種原始碼,`trips` = [{ label, mutate, groups }],一組 = 一個瀏覽器走的那幾站;每一種的列照站的順序接回來,照 `trips` 的順序交給 `onTrip` */
async function walkTrips(trips, onTrip) {
  let checks = []
  const items = trips.flatMap((trip) => {
    let code // 打包一次,同一種原始碼的每一組共用
    return trip.groups.map((stops, i, { length }) => ({ trip, stops, last: i === length - 1, code: () => (code ??= bundleVariant(trip.mutate)) }))
  })
  await runLanes({
    items, lanes: LANES, ...lanePages,
    run: ({ trip, stops, code }, { page }) => runVariant(page, trip.label, code(), stops),
    onResult: (part, { trip, last }) => {
      checks.push(...part.checks)
      if (!last) return
      onTrip({ label: trip.label, checks }, trip)
      checks = []
    },
  })
}
const currentTrip = (label) => ({ label, mutate: null, groups: STOPS.map((stop) => [stop]) })

try {
  const rootLabel = SOURCE_ROOT === REPO_ROOT ? '本 repo' : SOURCE_ROOT
  if (!SELFTEST) {
    let result
    await walkTrips([currentTrip(`原始碼 = ${rootLabel}`)], (trip) => { result = trip })
    report(result)
    const red = redIds(result.checks)
    if (red.length) {
      console.log(verdictRedLine(red))
      process.exitCode = 1
    } else {
      console.log(`\n✓ 蓋在錨點上的浮層:${result.checks.length} 條全綠(含 ${result.checks.filter((c) => c.kind === 'control').length} 條對照)`)
    }
  } else {
    const problems = []
    const covered = new Set()
    let allIds, contractIds
    const onBaseline = (baseline) => {
      report(baseline)
      if (redIds(baseline.checks).length) {
        console.log(verdictRedLine(redIds(baseline.checks)))
        problems.push(`現行原始碼本身就紅(${redIds(baseline.checks).join(' / ')}),突變的紅燈無法歸因`)
      }
      allIds = baseline.checks.map((c) => c.id).sort().join()
      contractIds = baseline.checks.filter((c) => c.kind === 'contract').map((c) => c.id)
    }
    const trips = MUTANTS.map((m) => ({ m, label: `突變 ${m.id}:${m.what}`, mutate: mutantFor(SOURCE_ROOT, m.file, m.apply), groups: stopGroupsOf(m) }))
    await walkTrips([currentTrip('現行原始碼(selftest 基準 = 一趟完整判定,必須全綠)'), ...trips], (result, { m }) => {
      if (!m) return onBaseline(result)
      report(result)
      if (!m.only && result.checks.map((c) => c.id).sort().join() !== allIds) problems.push(`${m.id}:走到的列跟基準不同 —— 分站走漏了列`)
      const red = redIds(result.checks)
      const want = [...m.expectRed].sort()
      const controlRed = result.checks.filter((c) => c.kind === 'control' && !c.pass).map((c) => c.id)
      if (controlRed.length) problems.push(`${m.id}:對照列 ${controlRed.join(' / ')} 紅了 —— 突變弄壞的是量具,不是契約`)
      if (!red.length) problems.push(`${m.id}:一條都沒紅 —— 量具看不到這個根因`)
      if (JSON.stringify(red) !== JSON.stringify(want)) problems.push(`${m.id}:紅的是 [${red.join(', ')}],應剛好是 [${want.join(', ')}]`)
      for (const id of red) covered.add(id)
    })
    const uncovered = contractIds.filter((id) => !covered.has(id))
    if (uncovered.length) problems.push(`契約列 ${uncovered.join(' / ')} 沒有任何突變能讓它紅 —— 它的綠燈是零證據`)
    if (problems.length) {
      console.log('\n✗ selftest:量具不可信 ——')
      for (const p of problems) console.log(`  - ${p}`)
      process.exitCode = 1
    } else {
      console.log(`\n✓ selftest:${MUTANTS.length} 個根因突變各自剛好紅了該紅的列(契約 ${contractIds.length} 條全被覆蓋),對照列全程綠 —— 量具會紅`)
    }
  }
} catch (error) {
  // 非預期的例外也印出來、不往外丟:最後一步會直接結束行程,往外丟的例外會被吞掉
  console.error(error instanceof InstrumentError ? `\n✗ ${INSTRUMENT_FAIL_MARKER}:${error.message} —— 不是產品裁決,但這一趟不能算通過` : error)
  process.exitCode = 1
} finally {
  await closeBrowsersAtExit(opened)
}
