#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/Popover/popover.spec.md#定位 「浮層**蓋在錨點上、中心 = 錨點中心**(水平 + 垂直),碰到視窗邊推回、離邊 `collisionPadding` 8」
 * @implements packages/design-system/src/components/Popover/popover.spec.md#邊界案例 「兩關任一關看不到就藏(看不到、點不到)」
 * @implements packages/design-system/src/components/Popover/popover.spec.md#邊界案例 「右鍵選單判**整個觸發區**(ContextMenuTrigger 為了密度登記的),不是定位用的那一點(`../ContextMenu/context-menu.tsx` `ContextMenuAnchor`)—— 指標打開時那一點寬高都是 0,判它會被「沒有版面」判成看不到,滑鼠打開的選單就一律隱形」
 * @implements packages/design-system/src/components/Popover/popover.spec.md#定位 「所以 consumer 把 `virtualRef` 改指另一個元素時,交給 Radix 的包裝也跟著換一個 —— 浮層開著(含收起動畫中又被打開)時換錨點,浮層跟到新錨點,開不開 `coverAnchor` 都一樣」
 * @implements packages/design-system/src/components/Coachmark/coachmark.spec.md#目標在畫面外 「每一次打開(第一步也算)目標不在畫面上,元件**先把目標捲進來再開卡片**,consumer 不用自己捲。」
 * @implements packages/design-system/src/components/Coachmark/coachmark.spec.md#目標在畫面外 「- **看不到才捲**:目標在視窗外,或被捲動區整個裁掉(判法 = 卡片藏不藏,`../Popover/popover.spec.md`「邊界案例」)。看得到的目標一格都不捲」
 * @implements packages/design-system/src/components/Coachmark/coachmark.spec.md#目標在畫面外 「- **目標置中,卡片放不下再多捲剛好缺的量**:目標不會停在黏住的頁首、表頭、頁尾底下。比「目標加卡片」還矮的捲動區只管目標,不替卡片讓位」
 * @implements packages/design-system/src/components/Coachmark/coachmark.spec.md#目標在畫面外 「- **一次到位,沒有捲動動畫**:目標看得到,卡片才顯示、才接得到焦點」
 * @implements packages/design-system/src/components/Coachmark/coachmark.spec.md#目標在畫面外 「- **只在打開那一刻捲**:開著時使用者自己捲走,不捲回來」
 * @implements packages/design-system/src/components/Coachmark/coachmark.spec.md#A11y 預設 「按「上一步」回到第一步,那顆鈕跟著不見 → 焦點交給卡片本身(同打開時的落點)」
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
 *         T  導覽提示(Coachmark 多步)按「下一步」,下一個目標不在畫面上 → 先捲到看得到,卡片看得到、焦點在卡片裡、內文沒有被壓矮(coachmark.spec.md「目標在畫面外」)。
 *            T-page:整頁捲、上下各一條黏住的 64px(第 2 步卡片帶產品自己的 id,第 3 步 `id={undefined}`),走到第 3 步,目標都沒被蓋住;T-box:捲動區只有 160 高、有一條黏住的 40 表頭,卡片帶圖(卡片放不下就在自己裡面捲,目標優先),下一個目標被捲動區裁掉、位置還在視窗範圍內;T-edge:目標只在視窗底露 4px(少於 collisionPadding);T-still:下一個目標本來就看得到 → 一格不捲;T-leave:開著時使用者自己把目標捲走 → 停在使用者捲到的地方;T-corner-id:沒有目標、開在角落的卡片也接產品給的 id。
 *            T-back:同一張卡片換步驟(每一步同一個目標、或開在角落),從第二步按「上一步」回第一步,那顆鈕不見 → 焦點在卡片本身;T-back-own:產品這時自己把焦點放到別處 → 不搶回來。
 *   紅: 任一格位置 / 高度不符 → 逐列點名 exit 1。`--selftest` 在 DS 原始碼上各造一個根因突變(`scripts/lib/overlay-anchor-rows.mjs` MUTANTS),每個突變必須**剛好**紅它負責的那幾列,
 *       契約列每一條都要被某個突變弄紅過;對照列(R:一般 virtualRef 浮層照舊貼在錨點下方 8px、水平置中 —— PopoverAnchor 改交虛擬錨點給 Radix
 *       之後,沒開 coverAnchor 的浮層畫面不得變)在現行原始碼與每個突變上都綠。M 列的對照突變 = 266ec7ae 的寫法原文(交給 Radix 一個永遠不變的
 *       包裝,Radix 看不到錨點換了;`reanchor-stable-wrapper`)。
 *   綠: 現行原始碼每列都量到且符合。harness 載不起來 / 元素找不到 / 位置等不到靜止 = 儀器失效(INSTRUMENT-FAIL,exit 1),不得讀成通過。
 *   另一半: 觸發元素被推走、變大變小時浮層跟不跟得上(F 列)在 `overlay-follow-anchor-invariant.mjs`;夾具、列與突變共用 `scripts/lib/overlay-anchor-rows.mjs`,每個突變兩支都走。
 *   消費端: 本閘量的是 PopoverContent 的擺法本身(夾具裡的假格子)。Calendar「+N」清單真的開了 coverAnchor、蓋在那一格正中,
 *       由 scripts/gates/browser/calendar-month-invariant.mjs ML-center 在真的月曆上量(2026-11-26;同一條規則的機制在這裡、Calendar 的接法在那裡,不重複量)。
 *   註: 2026-11-24 新增(OVERLAY-CAPABILITIES ①;總帳 Q2b(定)「以格子為中心(水平 + 垂直)」、C9 高度走 capHeight)。不需要 storybook
 *       (DS 原始碼打包進空白頁,`scripts/lib/ds-source-harness.mjs`;樣式用同一棵樹編出來的 DS CSS)。POC 在實作前證明 Radix Popper 做得到:
 *       虛擬錨點的 getBoundingClientRect 在 floating-ui 每次定位時回「算好的左上角」、Content side=bottom / align=start / 間距 0 / 不由 Radix 推回
 *       (popover.tsx `useCoverAwareAnchor` 上方的說明)。
 *
 * 用法:
 *   node scripts/gates/browser/overlay-cover-anchor-invariant.mjs              判定(現行原始碼)
 *   node scripts/gates/browser/overlay-cover-anchor-invariant.mjs --selftest   對照組(全部單一根因突變;先走一趟「現行原始碼(selftest 基準 = 一趟完整判定)」)
 *   node scripts/gates/browser/overlay-cover-anchor-invariant.mjs --selftest --shard=<k>/<n>   CI matrix 用:只在最後一片跑(anchorShard),其他片印略過、exit 0
 *   node scripts/gates/browser/overlay-cover-anchor-invariant.mjs --root=<dir> 改量另一棵原始碼(例:修改前的基準樹 —— 那裡沒有 coverAnchor,C / H 列全紅;
 *        範圍內最新依賴的樹 —— scripts/gates/static/ds-range-latest-root.mjs,CI verify-browser-range-latest)
 */
import { resolveSourceRoot } from '../../lib/ds-source-harness.mjs'
import { closeBrowsersAtExit, launchBrowserOrSkip } from '../../lib/launch-browser.mjs'
import { explainFailure, runOverlayAnchor } from '../../lib/overlay-anchor-rows.mjs'

/** 開過的瀏覽器全部:收尾時有關不掉的就直接結束行程,不等 Playwright 每個 30 秒 */
const opened = []
const launch = async () => {
  const browser = await launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })
  opened.push(browser)
  return browser
}

try {
  await runOverlayAnchor('cover', { root: resolveSourceRoot(), selftest: process.argv.includes('--selftest'), launch })
} catch (error) {
  // 非預期的例外也印出來、不往外丟:最後一步會直接結束行程,往外丟的例外會被吞掉
  console.error(explainFailure(error))
  process.exitCode = 1
} finally {
  await closeBrowsersAtExit(opened)
}
