#!/usr/bin/env node
/**
 * @implements packages/design-system/src/tokens/elevation/elevation.spec.md#擺放 「**開著時觸發元素被推走,浮層跟著它**」
 * @gate-contract
 *   保證: 觸發元素被捲動區裁到只露一部分、整塊被上方內容往下推 50px(BL-1359)→ 選單 / Popover(含 coverAnchor)/ 名片 / 提示 / Select 離觸發元素的距離都不變(±1)。
 *         Radix 預設靠瀏覽器通知,露出的比例沒變就收不到,浮層留在原地差 50px(`follow-optimized` 突變)。
 *         F-swapped-push:觸發元素換成新的一顆(清單重抓、換了 key)、擺在同一個位置,之後才被推 → 照樣跟;F-page-resize-quiet:推的時候產品自己在 `window`、`visualViewport` 上聽的 `resize` 一次都不被叫(BL-1359)。
 *         F-inline-push、F-contents-push:觸發元素外面包著一層寫了 `overflow: hidden` 的行內元素、`display: contents` → 照樣跟,也看得到(BL-1359;`overflow` 對那兩種沒有作用,裁不到東西、也不是捲動框)。
 *         F-wider-quiet:開著時觸發元素自己變寬、變窄(欄位裡打字)→ 浮層的最小寬跟著變,頁面不收到「ResizeObserver loop」錯誤(BL-1375)。
 *         F-taller-quiet:開著時觸發元素自己變高、變矮(選的標籤換到第二列)→ 放不下的選單、名片跟著剩下的地方變矮變高,頁面不收到同一種錯誤(BL-1450)。
 *         F-scroll-quiet:同上,浮層裡面有捲動區的(小窗的內文,含關掉避讓、各邊各給留白;小窗裡的 ScrollArea;多選、多人欄位的清單)→ 一樣不收到(BL-1450)。
 *         F-scroll-hover-quiet:同上,滑鼠停在浮層上(套件的捲軸滑過才掛,它自己也看捲動區的大小);多選、多人再各真的點五個選項,標籤換列 → 一樣不收到(BL-1450)。
 *         F-own-padding-flip:各邊各給留白的小窗在下方打開,觸發元素變高到下方剩一點 → 換到上方,不是留在下方被壓扁(BL-1450;這一種由 Floating UI 換邊,先寫剩下的高它就看不出放不下)。
 *         F-submenu-while-entering:選單進場動畫中就開了子選單 → 停下後離觸發列 8、上緣對齊(BL-1359;動畫結束那一刻定位基準換一層,差一條框線 1px)。
 *   紅: 任一列不符 → 逐列點名 exit 1。`--selftest` 在 DS 原始碼上各造一個根因突變(`scripts/lib/overlay-anchor-rows.mjs` MUTANTS),
 *       每個突變必須**剛好**紅它負責的那幾列,契約列每一條都要被某個突變弄紅過。
 *   綠: 現行原始碼每列都量到且符合。harness 載不起來 / 元素找不到 / 位置等不到靜止 = 儀器失效(INSTRUMENT-FAIL,exit 1),不得讀成通過。
 *   另一半: 浮層擺在錨點哪裡、錨點看不到就藏、換錨點、導覽提示在 `overlay-cover-anchor-invariant.mjs`;夾具、列與突變共用 `scripts/lib/overlay-anchor-rows.mjs`,每個突變兩支都走。
 *   註: 2026-12-28 從那一支拆出來(BL-1259:一支走完全部要 120 秒,夜間機器 142 秒)。不需要 storybook。
 *
 * 用法:
 *   node scripts/gates/browser/overlay-follow-anchor-invariant.mjs              判定(現行原始碼)
 *   node scripts/gates/browser/overlay-follow-anchor-invariant.mjs --selftest   對照組(全部單一根因突變;先走一趟「現行原始碼(selftest 基準 = 一趟完整判定)」)
 *   node scripts/gates/browser/overlay-follow-anchor-invariant.mjs --selftest --shard=<k>/<n>   CI matrix 用:只在倒數第二片跑(anchorShard),其他片印略過、exit 0
 *   node scripts/gates/browser/overlay-follow-anchor-invariant.mjs --root=<dir> 改量另一棵原始碼(例:範圍內最新依賴的樹 —— scripts/gates/static/ds-range-latest-root.mjs)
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
  await runOverlayAnchor('follow', { root: resolveSourceRoot(), selftest: process.argv.includes('--selftest'), launch })
} catch (error) {
  // 非預期的例外也印出來、不往外丟:最後一步會直接結束行程,往外丟的例外會被吞掉
  console.error(explainFailure(error))
  process.exitCode = 1
} finally {
  await closeBrowsersAtExit(opened)
}
