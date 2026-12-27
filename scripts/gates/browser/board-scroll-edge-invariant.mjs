#!/usr/bin/env node
// @implements packages/design-system/src/tokens/color/color.spec.md#Surface 分層（非常重要） 「**固定在原地、內容會從底下捲過去的那一條**(黏住的欄頭、操作列)也是遮蓋別人,底要不透明。」
// @implements packages/design-system/src/tokens/color/color.spec.md#Surface 分層（非常重要） 「站在頁面底上 → `bg-canvas`:欄與欄之間、欄頭下方看起來就是空隙。例:看板分泳道的欄頭。」
// @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#總原則 「2. **一整塊貼邊 → 上下跟左右一樣 `loose`**(眼睛會比一整塊的四邊)。」
// @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#捲動區撐到邊界 「沿捲動軸,從捲動區的邊往外看,碰到的第一個邊界(畫得出來的邊:面板邊、分隔線、固定的標頭 / 頁尾)要直接貼著捲動區;中間隔著 ≥ 2px 的空白 = 留白放錯層」
// @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#捲動區撐到邊界 「跟捲動區同一條邊的裁切層(例:ScrollArea 根層的 `overflow-hidden`)不算邊界」
// @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#禁止事項 「**不把捲動那一段的留白放在捲動區外面**——祖先的內距、兄弟的外距、父層的 gap 都會讓內容捲到一半就在離邊界那段距離處被切掉;留白放進捲動內容」
// @implements packages/design-system/src/components/FileViewer/file-viewer.spec.md#Filmstrip 規則 「縮圖列左右的 loose 放在捲動內容裡(內層群組)」
// @implements packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md#Body overflow canonical 「Padding 搬進 ScrollArea viewport 內的 inner div(因 ScrollArea Root 自己是 `overflow-hidden`,padding 應在捲動內容上」
// @implements packages/design-system/src/patterns/horizontal-overflow/horizontal-overflow.spec.md#常數 「`ARROW_BUTTON_SIZE` / `ARROW_BUTTON_WIDTH_CSS` | `'sm'` / `var(--field-height-sm)`(md 28px / lg 32px) | 箭頭的按鈕尺寸與它的寬同一個來源;遮罩與「選到就露出來」的預留寬都傳 `ARROW_BUTTON_WIDTH_CSS`,箭頭底下全透明、淡出從箭頭內緣開始,跟著密度走」
// @implements packages/design-system/src/components/Tabs/tabs.spec.md#焦點框不壓字 「遮罩兩端的全透明段只留捲動容器推到容器外的那一段」
// @implements packages/design-system/src/components/Chip/chip.spec.md#menu — 水平捲動 「⌄ 緊接捲動區,捲動中的 chip 一路捲到 ⌄ 左緣才被切;最後一顆 chip 到 ⌄ 的距離 = chip 之間的 `gap-2`(8px),放在捲動內容尾端(通用規則 `../ScrollArea/scroll-area.spec.md`「捲動區撐到邊界(留白放進捲動內容)」)」
// ═══════════════════════════════════════════════════════════════════════════
// 看板範例的捲動區到主區底、橫向捲軸貼主區底、欄底離主區底 loose(BL-354,2026-12-08)
// ═══════════════════════════════════════════════════════════════════════════
//
// 範例:AppShell 展示「看板檢視頁」(不分泳道)與「看板檢視頁:依任務群組分泳道」(components/AppShell/_board-view.tsx)。
// 看板的寫法是「捲動區到邊、留白在內容裡」(_board-layout.ts BOARD_SCROLL_BLEED:捲動容器抵掉整頁那一層的左右 loose、
//   捲動內容自己帶左右 loose)。底部同一件事:捲動區底 = 主區底,底部那段 loose 在捲動內容裡;欄 / 格子最低到離主區底 loose
//   (layoutSpace.spec.md 總原則 ③ 第 2 條:格子 = 一整塊,上下跟左右一樣 loose)。
// 由來:workspace 2026-12-08 轉述 owner「為何 board 的水平捲軸會懸空？」—— 修前不分泳道時 loose 寫在整頁那一層的 pb(捲動區外面),
//   捲動區底離主區底 loose,橫向捲軸畫在捲動區底緣、下面再空一條 loose。
//
// 量(真瀏覽器、真捲軸:拿掉 headless 預設的 --hide-scrollbars;md / lg 兩種密度;視窗 1024×640 讓看板一定橫向放不下、欄一定撐到上限):
//   A. 不分泳道:捲動區(看板 ScrollArea 根)底 = 主區(#app-shell-main)底;指標移進看板後出現的橫向捲軸底 = 主區底,
//      捲到最右時它的左緣與底邊都不動(B 同);
//      最高的欄底 = 主區底 − loose(至少一欄撐到上限、欄裡自己在捲);看板那一塊不能上下捲(欄的最大高有扣掉底部 loose);主區本身不捲。
//   B. 分泳道:捲動區底 = 主區底;橫向捲軸底 = 主區底;捲到最底時最後一個泳道底 = 主區底 − loose;主區本身不捲。
//      黏頂的欄頭列每 8px 取一點,點到的要是欄頭列自己;點到**這個捲動區自己的捲軸**不算被卡片蓋到(另計 headerUnderBar,只印):
//      捲軸浮出時畫在所有捲動內容上面,黏頂的列也在它底下(scroll-area.spec.md「A11y 預設」Pointer 支援;2026-12-17 —— 這一句之前
//      欄頭列 z-[1] 蓋掉直捲軸最上面那一段,ScrollArea 的捲動內容收成一層(BL-510)之後捲軸在上,舊算法把那 7 點算成「被卡片蓋到」)。
//      對照組(每次都跑):把欄頭列的 z 值拿掉再量一次,卡片上的頭像(z-index 1)必須真的蓋到它(headerControlCovered > 0);
//      量不到 = 這個算法已經看不到它要防的事(儀器失效)。
//      深色另量「底是實的」(BL-885,2026-12-24):往下捲之後,欄頭列那一條的像素要跟沒捲時一樣。深色的 `--surface` 是 8% 白,單獨當底色就會
//      透出捲過去的卡片(修前卡片的字疊在 Unstarted / Started / Done 上);點到的元素仍是欄頭列自己,所以上面那個取樣法看不到。
//      淺色的 `--surface` 是實白,同樣的錯看不出來,只量深色。對照組(每次都跑):把底換回單獨一層 `--surface`,必須量得到像素不同。
//      同一次再量「看起來就是空隙」(user 2026-12-24):沒捲時,欄頭列下緣那一排像素要跟頁面底 `--canvas` 同色。對照組(每次都跑):
//      底改成 `--canvas` 上再疊一層 `--surface`(不透明、但比頁面亮),必須量得到不同色。
//   C. 空狀態(搜尋打一串對不到的字):沒有看板捲動區、沒有橫向捲軸;整頁那一層的底內距 = loose(照舊);主區本身不捲。
//   loose 用探針元素量 `var(--layout-space-loose)` 的實際像素(在看板那一層裡,跟著密度)。
//   D. 捲動區到邊(通用,BL-632,2026-12-17;規則 = scroll-area.spec.md「捲動區撐到邊界(留白放進捲動內容)」):每個目標的捲動元素沿捲動軸兩端各量一次
//      「捲動區的邊 → 第一個邊界」的空白。邊界 = 往外一像素一像素探到的第一個**不是祖先**的元素(兄弟、分隔線、固定的標頭 / 頁尾、箭頭),
//      或第一個**畫得出邊**的祖先(背景 / 陰影 / 那一側的框線;邊界在框線內緣),取近的那個;沒有背景、沒有框線的祖先(含跟捲動區同一條邊的
//      裁切層,例:ScrollArea 根層的 overflow-hidden)不算邊界,它的內距算空白。空白 ≥ 2px 紅。目標:FileViewer 縮圖列(左右,修前 = 紅)、Chip 排版對照表、超出處理原則與元件檢閱器(args layout:scroll)的 scroll 框(左右,BL-638 修前 = 紅)、
//      選單本體與對話框內容(上下,綠燈對照)。
//   E. 遮罩看得見的邊(BL-632 同族,2026-12-17):橫向溢出那一排捲到中間(兩端都有淡出)時,從「該露字的邊界」往內量到內容第一個看得見的像素。
//      邊界:有箭頭的那一端 = 箭頭鈕內緣;選單模式尾端 = ⌄ 鈕內緣;Tabs 選單模式起始端 = 分頁列那一列的外緣(單獨使用 = Tabs 外框、頁首裡 = 頁首邊);
//      ChipGroup 選單模式起始端 = 捲動區自己的邊。量法:捲動元素底色換成純紅、子孫藏起來(版面不變,遮罩照舊作用在底色上),同一條水平線截兩張
//      (有紅 / 沒紅)逐欄相減,差 ≥ MASK_VISIBLE_DIFF 的第一欄 = 第一個看得見的像素(箭頭與底下的背景兩張都一樣,相減消掉)。
//      距離 ≥ 2px 紅:正的 = 邊界外先空一段全透明才接淡出(修前 md 箭頭 28px、遮罩卻預留寫死的 32 → 4px);負的 = 箭頭底下 / 容器外看得到內容。
//      目標:ChipGroup scroll / menu、Tabs scroll / menu(單獨使用與頁首裡各一)、FileViewer 縮圖列(視窗 400 寬才溢出)。
//      ChipGroup menu 另量捲到底時最後一顆 chip 右緣到 ⌄ 左緣 = chip 之間的間距(column-gap 實際值;留白搬進捲動內容後,捲到底的位置照舊)。
//   F. 分泳道拖卡片往上捲(BL-1212):欄頭列黏在捲動盒頂端,拖到離它下緣「觸發區的 0.75」要往上捲,拖到 1.3 要停(觸發區 = 盒高的 20%,跟 dnd-kit
//      往下的範圍一樣大;lib/drag-auto-scroll.ts)。往下拖到離盒底「觸發區的 0.9」也要捲:往下的範圍不准因為扣掉欄頭列而變小。只看有沒有捲,等到捲動真的發生,不量速度、不靠固定時間。
// 判定是純函式 judge / judgeEdge / judgeMaskEdge / judgeDrag;`--selftest` 跑判定表(修前實量的形狀、欄最大高沒扣 loose、泳道底少了 loose、空狀態多出捲動區、
//   縮圖列修前左右各空一份 loose 必紅;E 段修前 md 箭頭外 4px 全透明、箭頭底下看得到內容必紅;量不到 = 儀器失效)。
//
// Run: `node scripts/gates/browser/board-scroll-edge-invariant.mjs [--selftest] [--static=<storybook 建置>] [--shots=<資料夾> --shot-prefix=<字首>]`
//   --static 指定別的建置(修前 / 修後對照);--shots 把 md 密度三種畫面各存一張(捲軸浮出時)。
//
// @gate-contract
//   保證: 看板範例不分泳道 / 分泳道兩種,捲動區底與橫向捲軸底都貼主區底(捲到最右、分泳道捲到底時也一樣),欄(泳道)最低到離主區底 loose;不分泳道時看板整塊不上下捲;
//         分泳道深色往下捲時,黏在上面的欄頭列那一條的像素不變(不透出底下的卡片),沒捲時它的底跟頁面底同色(看起來是空隙);
//         空狀態沒有捲動區、整頁那一層的底內距照舊 loose。量的是元素位置本身(getBoundingClientRect)與捲動距離,不讀 class。
//   紅: 對照組 = 修前建置(83582e3e):不分泳道兩種密度的捲動區底與橫向捲軸底離主區底 loose,紅並指名「橫向捲軸懸空」;
//       D 段 Chip 範例對照組 = BL-638 修前建置(28ebe970c):三則 scroll 框的左右內距在捲動區外面,紅並指名「捲動區沒撐到邊界」;
//       D 段對照組 = BL-632 修前建置(b8788594e):縮圖列兩種密度左右各空一份 loose(md 16 / lg 24),紅並指名「捲動區沒撐到邊界」;
//       E 段對照組 = 本段修前建置(d676e6ea0,遮罩預留寫死 32):md 的 ChipGroup scroll / Tabs scroll / 縮圖列兩端各 4px、Tabs 選單模式的 ⌄ 前 4px 與
//       頁首邊 4px 紅並指名「先空一段全透明」;lg(箭頭 32 = 寫死的值)綠;
//       B 段深色對照組 = BL-885 修前建置(14696e86e):兩種密度的欄頭列都透出卡片、底也比頁面亮,紅並指名「底下的卡片透上來」與「跟頁面底不同色」;
//       F 段對照組 = 自動捲動整個交回 dnd-kit(BL-1212 修前):兩種密度都不捲,紅並指名「往上拖不會捲」;
//       --selftest 判定表(修前實量形狀 / 欄最大高沒扣 loose / 泳道底少了 loose / 空狀態多出捲動區 必紅),
//       現況與 --selftest 兩面由夜間分道跑(scripts/lib/gate-selftest-meta.mjs)。
//   綠: 修後建置必綠;看板沒有橫向放不下、捲軸沒浮出、沒有一欄撐到上限、泳道捲不動、空狀態沒出現 = 儀器失效(exit 2,不讀成綠);
//       D 段找不到捲動元素、它沿那一軸不捲、探不到任何邊界 = 儀器失效;
//       E 段找不到捲動元素 / 邊界(箭頭、⌄、那一列)、沒有溢出、捲到中間後兩端沒有都出現淡出、整條看不到任何紅 = 儀器失效;
//       位置是開頁 / 捲動 / 指標移入之後版面靜止的穩態值,重跑結果相同。

import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'

const TOL = 0.5
const r1 = (v) => Math.round(v * 10) / 10
const off = (a, b) => Math.abs(a - b) > TOL

/**
 * @param {{ mode: 'status' | 'lanes' | 'lanes-dark' | 'empty', density: string } & Record<string, any>} m 一個密度 × 一種畫面的量測
 * @returns {{ bad: string[], instrument: string[] }}
 */
export function judge(m) {
  const bad = [], instrument = []
  const at = `${m.mode === 'status' ? '不分泳道' : m.mode === 'lanes' ? '分泳道' : m.mode === 'lanes-dark' ? '分泳道(深色)' : '空狀態'} @${m.density}`
  if (!m || m.missing) return { bad, instrument: [`${at}:${m?.missing ?? '量不到'}`] }
  if (m.mode === 'lanes-dark') {
    if (!(m.headerPixels > 0)) instrument.push(`${at}:量不到欄頭列那一條的像素(${m.headerPixels})`)
    if (!(m.seeThroughControl > 0)) instrument.push(`${at}:對照組(欄頭列的底換回單獨一層 --surface)量不到透出來的卡片(${m.seeThroughControl})—— 這個算法看不到它要防的事`)
    if (!(m.stripControl > 0)) instrument.push(`${at}:對照組(欄頭列的底疊一層 --surface)量不到跟頁面底不同色(${m.stripControl})—— 這個算法看不到它要防的事`)
    if (!(m.stripOff === 0)) bad.push(`${at}:欄頭列的底有 ${m.stripOff} / ${m.stripPixels} 個像素跟頁面底不同色 —— 站在頁面底上的欄頭列用 bg-canvas,看起來才是空隙(color.spec.md「Surface 分層」)`)
    if (m.seeThrough > 0) bad.push(`${at}:往下捲之後欄頭列有 ${m.seeThrough} / ${m.headerPixels} 個像素跟沒捲時不同 —— 底下的卡片透上來,欄頭列的底要是實的(color.spec.md「Surface 分層」)`)
    return { bad, instrument }
  }
  if (!(m.loose > 0)) instrument.push(`${at}:量不到 loose(${m.loose})`)
  if (m.mainOverflow > 1) bad.push(`${at}:主區本身多出 ${r1(m.mainOverflow)}px 可捲(看板撐出主區)`)
  if (m.mode === 'empty') {
    if (!m.emptyVisible) instrument.push(`${at}:空狀態沒出現(搜尋沒生效?)`)
    if (m.scroller) bad.push(`${at}:空狀態不該有看板捲動區`)
    if (m.bar) bad.push(`${at}:空狀態不該有橫向捲軸`)
    if (off(m.framePadBottom, m.loose)) bad.push(`${at}:整頁那一層的底內距 ${r1(m.framePadBottom)},應 = loose ${r1(m.loose)}(空狀態照舊)`)
    return { bad, instrument }
  }
  if (!(m.hOverflow > 1)) instrument.push(`${at}:看板沒有橫向放不下(多出 ${m.hOverflow}px),量不到橫向捲軸`)
  if (!m.bar) instrument.push(`${at}:指標移進看板後橫向捲軸沒浮出`)
  if (off(m.scrollerBottom, m.mainBottom)) bad.push(`${at}:捲動區底 ${r1(m.scrollerBottom)} ≠ 主區底 ${r1(m.mainBottom)}(差 ${r1(m.mainBottom - m.scrollerBottom)}):捲動區沒到邊`)
  if (m.bar && off(m.bar.bottom, m.mainBottom)) bad.push(`${at}:橫向捲軸懸空 —— 捲軸 ${r1(m.bar.top)}–${r1(m.bar.bottom)},主區底 ${r1(m.mainBottom)}(下面空 ${r1(m.mainBottom - m.bar.bottom)})`)
  if (m.bar && !(m.barSide?.scrolled > 1)) instrument.push(`${at}:看板往右捲不動(捲了 ${m.barSide?.scrolled}px),量不到橫向捲軸有沒有跟著跑`)
  if (m.bar && off(m.barSide?.moved ?? 0, 0)) bad.push(`${at}:捲到最右時橫向捲軸跟著內容跑了 ${r1(m.barSide.moved)}px(看板捲了 ${r1(m.barSide.scrolled)}px)—— 捲軸要留在捲動區底邊原位`)
  if (m.barSide && off(m.barSide.dropped, 0)) bad.push(`${at}:捲到最右時橫向捲軸的底邊移了 ${r1(m.barSide.dropped)}px —— 捲軸要留在捲動區底邊原位`)
  const want = m.mainBottom - m.loose
  if (m.mode === 'status') {
    if (!(m.capped > 0)) instrument.push(`${at}:沒有一欄撐到最大高(欄裡都沒在捲),量不到「欄最高到哪」`)
    if (off(m.colMaxBottom, want)) bad.push(`${at}:最高的欄底 ${r1(m.colMaxBottom)},應 = 主區底 − loose = ${r1(want)}`)
    if (m.vOverflow > 1) bad.push(`${at}:看板整塊多出 ${r1(m.vOverflow)}px 可上下捲(欄的最大高沒扣掉底部 loose)`)
  } else {
    if (!(m.vScrollable > 1)) instrument.push(`${at}:泳道上下捲不動(多出 ${m.vScrollable}px),量不到「捲到底」`)
    if (off(m.lastLaneBottom, want)) bad.push(`${at}:捲到底時最後一個泳道底 ${r1(m.lastLaneBottom)},應 = 主區底 − loose = ${r1(want)}`)
    if (!(m.headerPoints > 0)) instrument.push(`${at}:欄頭列一個取樣點都沒有(找不到固定在上面的欄頭列?)`)
    if (off(m.headerTop, m.viewportTop)) bad.push(`${at}:捲到底時欄頭列頂 ${r1(m.headerTop)} ≠ 捲動區頂 ${r1(m.viewportTop)}(欄頭列沒有固定在上面)`)
    if (m.headerCovered > 0) bad.push(`${at}:捲到底時欄頭列有 ${m.headerCovered} / ${m.headerPoints} 個取樣點被捲過去的卡片蓋到`)
    if (!(m.headerControlCovered > 0)) instrument.push(`${at}:對照組(拿掉欄頭列的 z 值)量不到被卡片蓋到的取樣點(${m.headerControlCovered})—— 這個算法看不到它要防的事`)
  }
  return { bad, instrument }
}

/** 捲動區到邊:空白到這個值(含)以上就紅(scroll-area.spec.md「捲動區撐到邊界」「怎麼判」) */
export const EDGE_GAP_RED = 2
/**
 * D 段:一個目標 × 一種密度。m.sides = { left|right|top|bottom: { gap, boundary } }
 * @returns {{ bad: string[], instrument: string[] }}
 */
export function judgeEdge(m) {
  const bad = [], instrument = []
  const at = `捲動區到邊「${m?.name}」@${m?.density}`
  if (!m || m.missing) return { bad, instrument: [`${at}:${m?.missing ?? '量不到'}`] }
  const entries = Object.entries(m.sides ?? {})
  if (entries.length !== 2) return { bad, instrument: [`${at}:應量兩端,量到 ${entries.length} 端`] }
  for (const [side, v] of entries) {
    if (!Number.isFinite(v?.gap)) { instrument.push(`${at} ${side}:探不到邊界(${v?.gap})`); continue }
    if (v.gap >= EDGE_GAP_RED) bad.push(`${at} ${side}:捲動區沒撐到邊界 —— 捲動區的邊到「${v.boundary}」空 ${r1(v.gap)}px(留白放在捲動區外面,捲動中的內容在那裡就被切)`)
  }
  return { bad, instrument }
}
/** F 段:分泳道拖卡片往上。m.near = 觸發區裡有沒有往上捲、m.far = 觸發區外有沒有停 */
export function judgeDrag(m) {
  const at = `分泳道拖卡片往上 @${m?.density}`
  if (!m || m.missing) return { bad: [], instrument: [`${at}:${m?.missing ?? '量不到'}`] }
  const bad = []
  if (!m.scrolledNear) bad.push(`${at}:往上拖不會捲 —— 卡片離欄頭列下緣 ${r1(m.near)}px(觸發區 ${r1(m.zone)}px 裡),看板沒有往上捲:上緣的觸發區被黏住的欄頭列佔掉`)
  if (m.scrolledFar) bad.push(`${at}:離欄頭列下緣 ${r1(m.far)}px(觸發區 ${r1(m.zone)}px 外)還在捲`)
  if (!m.scrolledDown) bad.push(`${at}:往下的範圍變小了 —— 離盒底 ${r1(m.down)}px(觸發區 ${r1(m.zone)}px 裡)沒有往下捲`)
  return { bad, instrument: [] }
}
const DRAG_OK = { density: 'md', zone: 101, near: 76, far: 132, down: 91, scrolledNear: true, scrolledFar: false, scrolledDown: true }
const DRAG_TABLE = [
  ['拖卡片往上:修後形狀', DRAG_OK, 'green'],
  ['拖卡片往上:修前形狀(觸發區被欄頭列佔掉)', { ...DRAG_OK, scrolledNear: false }, 'red'],
  ['拖卡片往上:離開觸發區還在捲', { ...DRAG_OK, scrolledFar: true }, 'red'],
  ['拖卡片往下:範圍扣掉欄頭列而變小', { ...DRAG_OK, scrolledDown: false }, 'red'],
  ['拖卡片往上:沒拖起來 = 量不到', { ...DRAG_OK, missing: '卡片沒拖起來' }, 'instrument'],
]
/** E 段:底色紅與沒紅兩張逐欄相減(三個色版差的和)到這個值以上 = 這一欄看得到內容(淡出第一欄約 3% 不透明:白底差約 16、深底約 8) */
export const MASK_VISIBLE_DIFF = 4
/**
 * E 段:一個目標 × 一種密度。m.sides = { left|right: { gap, boundary } };gap = 邊界 → 第一個看得見的像素(往內為正)
 * @returns {{ bad: string[], instrument: string[] }}
 */
export function judgeMaskEdge(m) {
  const bad = [], instrument = []
  const at = `遮罩看得見的邊「${m?.name}」@${m?.density}`
  if (!m || m.missing) return { bad, instrument: [`${at}:${m?.missing ?? '量不到'}`] }
  const entries = Object.entries(m.sides ?? {})
  if (entries.length !== 2) return { bad, instrument: [`${at}:應量兩端,量到 ${entries.length} 端`] }
  for (const [side, v] of entries) {
    if (!Number.isFinite(v?.gap)) { instrument.push(`${at} ${side}:整條看不到內容(${v?.gap})`); continue }
    if (v.gap >= EDGE_GAP_RED) bad.push(`${at} ${side}:先空一段全透明 —— 「${v.boundary}」往內 ${r1(v.gap)}px 才看得到內容(遮罩預留寬比邊界寬,內容在離它那麼遠的地方就不見了)`)
    else if (v.gap <= -EDGE_GAP_RED) bad.push(`${at} ${side}:邊界外看得到內容 —— 「${v.boundary}」外 ${r1(-v.gap)}px 就看得到(遮罩預留寬比邊界窄:箭頭底下 / 容器外露字)`)
  }
  if (m.endSpacing) {
    const { gap, expect } = m.endSpacing
    if (!Number.isFinite(gap) || !Number.isFinite(expect)) instrument.push(`${at}:捲到底時量不到最後一項到 ⌄ 的距離(${gap} / ${expect})`)
    else if (Math.abs(gap - expect) >= 1.5) bad.push(`${at}:捲到底時最後一項到 ⌄ 是 ${r1(gap)}px,不等於項目之間的間距 ${r1(expect)}px(留白沒放進捲動內容尾端,或放了兩份)`)
  }
  return { bad, instrument }
}
const MASK_OK = { name: 'Tabs scroll', density: 'md', sides: { left: { gap: 0, boundary: '左箭頭內緣' }, right: { gap: 0.4, boundary: '右箭頭內緣' } } }
const MASK_TABLE = [
  ['遮罩看得見的邊:修後形狀(兩端 0 / 0.4)', MASK_OK, 'green'],
  ['遮罩看得見的邊:修前 md(箭頭 28、遮罩預留 32 → 兩端各 4)', { ...MASK_OK, sides: { left: { gap: 4, boundary: '左箭頭內緣' }, right: { gap: 4, boundary: '右箭頭內緣' } } }, 'red'],
  ['遮罩看得見的邊:修前 Tabs 選單模式(⌄ 前 4、頁首邊 4)', { ...MASK_OK, name: 'Tabs menu(頁首)', sides: { left: { gap: 4, boundary: '分頁列外緣' }, right: { gap: 4, boundary: '⌄ 內緣' } } }, 'red'],
  ['遮罩看得見的邊:修前 lg(箭頭 32 = 寫死的值)兩端 0', { ...MASK_OK, density: 'lg' }, 'green'],
  ['遮罩看得見的邊:預留太窄,箭頭底下露字(−6)', { ...MASK_OK, sides: { left: { gap: -6, boundary: '左箭頭內緣' }, right: { gap: 0, boundary: '右箭頭內緣' } } }, 'red'],
  ['遮罩看得見的邊:−1.5(小於門檻,次像素)', { ...MASK_OK, sides: { left: { gap: -1.5, boundary: 'x' }, right: { gap: 1.5, boundary: 'x' } } }, 'green'],
  ['遮罩看得見的邊:整條看不到紅 = 量不到', { ...MASK_OK, sides: { left: { gap: NaN, boundary: 'x' }, right: { gap: 0, boundary: 'x' } } }, 'instrument'],
  ['遮罩看得見的邊:捲到中間後只有一端有淡出 = 量不到', { ...MASK_OK, missing: '捲到中間後兩端沒有都出現淡出' }, 'instrument'],
  ['遮罩看得見的邊:只量到一端 = 量不到', { ...MASK_OK, sides: { left: { gap: 0, boundary: 'x' } } }, 'instrument'],
  ['遮罩看得見的邊:ChipGroup menu 捲到底最後一顆到 ⌄ = 間距 8', { ...MASK_OK, name: 'ChipGroup menu', endSpacing: { gap: 8, expect: 8 } }, 'green'],
  ['遮罩看得見的邊:ChipGroup menu 尾端內距拿掉(捲到底貼 ⌄)', { ...MASK_OK, name: 'ChipGroup menu', endSpacing: { gap: 0, expect: 8 } }, 'red'],
  ['遮罩看得見的邊:ChipGroup menu 內距與外層間距兩份都在(16)', { ...MASK_OK, name: 'ChipGroup menu', endSpacing: { gap: 16, expect: 8 } }, 'red'],
  ['遮罩看得見的邊:捲到底量不到 = 量不到', { ...MASK_OK, name: 'ChipGroup menu', endSpacing: { gap: NaN, expect: 8 } }, 'instrument'],
]
const EDGE_OK = { name: 'FileViewer 縮圖列', density: 'md', sides: { left: { gap: 0, boundary: 'div.bg-surface-raised' }, right: { gap: 0, boundary: 'div.bg-surface-raised' } } }
const EDGE_TABLE = [
  ['捲動區到邊:修後形狀(兩端 0)', EDGE_OK, 'green'],
  ['捲動區到邊:修前縮圖列(左右各空一份 loose 16)', { ...EDGE_OK, sides: { left: { gap: 16, boundary: 'div.bg-surface-raised' }, right: { gap: 16, boundary: 'div.bg-surface-raised' } } }, 'red'],
  ['捲動區到邊:只有一端空 2(門檻)', { ...EDGE_OK, sides: { left: { gap: 0, boundary: 'x' }, right: { gap: 2, boundary: 'x' } } }, 'red'],
  ['捲動區到邊:空 1.5(小於門檻,次像素對齊)', { ...EDGE_OK, sides: { left: { gap: 1.5, boundary: 'x' }, right: { gap: 0, boundary: 'x' } } }, 'green'],
  ['捲動區到邊:探不到邊界 = 量不到', { ...EDGE_OK, sides: { left: { gap: NaN, boundary: '' }, right: { gap: 0, boundary: 'x' } } }, 'instrument'],
  ['捲動區到邊:找不到捲動元素 = 量不到', { ...EDGE_OK, missing: '找不到捲動元素' }, 'instrument'],
  ['捲動區到邊:只量到一端 = 量不到', { ...EDGE_OK, sides: { left: { gap: 0, boundary: 'x' } } }, 'instrument'],
]

// 判定表:修前實量(0.1.0-beta.162 83582e3e 建置、md、視窗 1024×640)與它的變形
const STATUS_OK = { mode: 'status', density: 'md', loose: 16, mainBottom: 640, mainOverflow: 0, hOverflow: 300, bar: { top: 630, bottom: 640 }, barSide: { scrolled: 300, moved: 0, dropped: 0 }, scrollerBottom: 640, capped: 2, colMaxBottom: 624, vOverflow: 0 }
const LANES_OK = { mode: 'lanes', density: 'md', loose: 16, mainBottom: 640, mainOverflow: 0, hOverflow: 300, bar: { top: 630, bottom: 640 }, barSide: { scrolled: 300, moved: 0, dropped: 0 }, scrollerBottom: 640, vScrollable: 500, lastLaneBottom: 624, headerTop: 133, viewportTop: 133, headerPoints: 600, headerCovered: 0, headerUnderBar: 7, headerControlCovered: 27 }
const DARK_OK = { mode: 'lanes-dark', density: 'md', headerPixels: 39936, seeThrough: 0, seeThroughControl: 38728, stripPixels: 992, stripOff: 0, stripControl: 992 }
const EMPTY_OK = { mode: 'empty', density: 'md', loose: 16, mainOverflow: 0, emptyVisible: true, scroller: false, bar: false, framePadBottom: 16 }
const TABLE = [
  ['不分泳道:修後形狀', STATUS_OK, 'green'],
  ['不分泳道:修前形狀(loose 在捲動區外,捲動區底 / 捲軸離主區底 16)', { ...STATUS_OK, scrollerBottom: 624, bar: { top: 614, bottom: 624 }, colMaxBottom: 624 }, 'red'],
  ['不分泳道:捲動內容補了底部 loose,欄最大高卻沒扣(看板整塊多 16 可上下捲)', { ...STATUS_OK, colMaxBottom: 640, vOverflow: 16 }, 'red'],
  ['不分泳道:欄撐到主區底(少了底部 loose)', { ...STATUS_OK, colMaxBottom: 640 }, 'red'],
  ['不分泳道:主區本身捲得動', { ...STATUS_OK, mainOverflow: 16 }, 'red'],
  ['不分泳道:沒有一欄撐到上限 = 量不到', { ...STATUS_OK, capped: 0 }, 'instrument'],
  ['不分泳道:捲軸沒浮出 = 量不到', { ...STATUS_OK, bar: null }, 'instrument'],
  ['不分泳道:捲到最右時橫向捲軸跟著內容跑(2026-12-27 實量)', { ...STATUS_OK, barSide: { scrolled: 272, moved: -272, dropped: 0 } }, 'red'],
  ['不分泳道:捲到最右時橫向捲軸離開底邊', { ...STATUS_OK, barSide: { scrolled: 272, moved: 0, dropped: -40 } }, 'red'],
  ['不分泳道:往右捲不動 = 量不到', { ...STATUS_OK, barSide: { scrolled: 0, moved: 0, dropped: 0 } }, 'instrument'],
  ['不分泳道:看板沒有橫向放不下 = 量不到', { ...STATUS_OK, hOverflow: 0 }, 'instrument'],
  ['分泳道:修後(= 修前)形狀', LANES_OK, 'green'],
  ['分泳道:底部 loose 不見了(最後一個泳道貼主區底)', { ...LANES_OK, lastLaneBottom: 640 }, 'red'],
  ['分泳道:loose 改寫在捲動區外(同不分泳道修前)', { ...LANES_OK, scrollerBottom: 624, bar: { top: 614, bottom: 624 }, lastLaneBottom: 608 }, 'red'],
  ['分泳道:橫向捲軸跟著內容跑(2026-12-27 實量:捲到底時懸空、捲到最右時跑走)', { ...LANES_OK, bar: { top: 189, bottom: 199 }, barSide: { scrolled: 272, moved: -272, dropped: 0 } }, 'red'],
  ['分泳道:捲不動 = 量不到', { ...LANES_OK, vScrollable: 0 }, 'instrument'],
  ['分泳道:卡片上的頭像(z-index 1)畫在欄頭列上面(修前實量 md 27 / 672 點)', { ...LANES_OK, headerCovered: 2 }, 'red'],
  ['分泳道:欄頭列跟著捲走(主區自己捲、看板沒在捲的形狀)', { ...LANES_OK, headerTop: -266 }, 'red'],
  ['分泳道:欄頭列沒取樣點 = 量不到', { ...LANES_OK, headerPoints: 0 }, 'instrument'],
  ['分泳道:捲軸浮在欄頭列上那幾點不算被卡片蓋到(2026-12-17 實量 7 / 672 點)', { ...LANES_OK, headerUnderBar: 7 }, 'green'],
  ['分泳道:對照組量不到被卡片蓋到 = 量不到', { ...LANES_OK, headerControlCovered: 0 }, 'instrument'],
  ['分泳道深色:修後形狀(往下捲欄頭列不變)', DARK_OK, 'green'],
  ['分泳道深色:修前形狀(底只有一層 --surface,卡片透上來)', { ...DARK_OK, seeThrough: 38739, seeThroughControl: 38739 }, 'red'],
  ['分泳道深色:底不透明、但比頁面亮一階(--canvas 上疊 --surface)', { ...DARK_OK, stripOff: 992 }, 'red'],
  ['分泳道深色:對照組看不到跟頁面底不同色 = 量不到', { ...DARK_OK, stripControl: 0 }, 'instrument'],
  ['分泳道深色:對照組看不到透出來的卡片 = 量不到', { ...DARK_OK, seeThroughControl: 0 }, 'instrument'],
  ['分泳道深色:找不到欄頭列 = 量不到', { ...DARK_OK, missing: '找不到黏在上面的欄頭列' }, 'instrument'],
  ['空狀態:修後(= 修前)形狀', EMPTY_OK, 'green'],
  ['空狀態:多出看板捲動區與捲軸', { ...EMPTY_OK, scroller: true, bar: true }, 'red'],
  ['空狀態:整頁那一層的底內距被拿掉', { ...EMPTY_OK, framePadBottom: 0 }, 'red'],
  ['空狀態:沒出現 = 量不到', { ...EMPTY_OK, emptyVisible: false }, 'instrument'],
  ['量不到 loose', { ...STATUS_OK, loose: NaN }, 'instrument'],
]
function selftest() {
  let f = 0
  for (const [name, m, want, fn = judge] of [...TABLE, ...EDGE_TABLE.map((row) => [...row, judgeEdge]), ...MASK_TABLE.map((row) => [...row, judgeMaskEdge]), ...DRAG_TABLE.map((row) => [...row, judgeDrag])]) {
    const { bad, instrument } = fn(m)
    const got = instrument.length ? 'instrument' : bad.length ? 'red' : 'green'
    if (got !== want) f++
    console.log(`${got === want ? '✓' : '✗'} selftest「${name}」→ ${got}(應 ${want})`)
  }
  return f
}
if (process.argv.includes('--selftest')) process.exit(selftest() ? 1 : 0)

const ARGS = process.argv.slice(2)
const argValue = (name) => ARGS.find((a) => a.startsWith(`${name}=`))?.slice(name.length + 1) ?? null
const { startA11yStaticServer } = await import('../../lib/a11y-static-server.mjs')
const { INSTRUMENT_FAIL_MARKER, openStory, StoryRenderInstrumentError, launchBrowserOrSkip, requireStorybookBuild, settleAfterInteraction } = await import('../../lib/launch-browser.mjs')
const S = argValue('--static') ? resolve(argValue('--static')) : join(process.cwd(), 'storybook-static')
const SHOTS = argValue('--shots') ? resolve(argValue('--shots')) : null
const SHOT_PREFIX = argValue('--shot-prefix') ?? 'shot'
requireStorybookBuild(join(S, 'index.json'))
if (selftest()) { console.error(`✗ ${INSTRUMENT_FAIL_MARKER} 判定表不符`); process.exit(2) }

const C = 'design-system-components-appshell-展示--'
const RUNS = [
  { mode: 'status', story: `${C}board-view-by-status` },
  { mode: 'lanes', story: `${C}board-view-swimlanes` },
  { mode: 'lanes-dark', story: `${C}board-view-swimlanes` },
  { mode: 'empty', story: `${C}board-view-by-status` },
]
const DENSITIES = ['md', 'lg']
/**
 * D 段的目標(BL-632):find = 捲動元素的 CSS 選擇器,或 'filmstrip'(包著縮圖群組、沿 x 捲的那一層);axis = 捲動軸;args(選填)= 帶進網址的 Storybook args。
 * 縮圖列 = 修前會紅的那一個;選單本體(Content 的捲動區內層帶 py-2)、對話框內容(Body 的內距在捲動內容裡)= 做對的,當綠燈對照。
 * Chip 三則範例的 scroll 框(BL-638):排版對照表、超出處理原則、元件檢閱器(Controls 切到 scroll);框只留上下內距,左右那一份由 ChipGroup 的 className
 * 帶進被捲的內容;修前框的左右內距在捲動區外面 = 紅。量的是頁面上第一個 [data-overflow-scroller](三則都是 scroll 那個框;
 * menu 那個框的右端接 ⌄,由 arrowmask 包加的 E 段量)。
 */
const EDGE_TARGETS = [
  // 縮圖列只在 showFilmstrip 的範例出現,而那幾則都要按鈕才開:先等按鈕、按下去、再等縮圖本身
  { name: 'FileViewer 縮圖列', story: 'design-system-components-fileviewer-展示--event-photos-collection', waitFor: 'button', openWith: '檢視活動相集', ready: '[role="dialog"] [role="group"] button', find: 'filmstrip', axis: 'x' },
  { name: '選單本體', story: 'design-system-components-dropdownmenu-展示--open-snapshot', waitFor: '[role="menu"] [data-radix-scroll-area-viewport]', find: '[role="menu"] [data-radix-scroll-area-viewport]', axis: 'y' },
  { name: '對話框內容', story: 'design-system-components-dialog-展示--long-content-open', waitFor: '[role="dialog"] [data-radix-scroll-area-viewport]', find: '[role="dialog"] [data-radix-scroll-area-viewport]', axis: 'y' },
  { name: 'Chip 超出處理原則 scroll 框', story: 'design-system-components-chip-設計原則--layout-rule', waitFor: '[data-overflow-scroller]', find: '[data-overflow-scroller]', axis: 'x' },
  { name: 'Chip 排版對照表 scroll 框', story: 'design-system-components-chip-設計規格--layout-matrix', waitFor: '[data-overflow-scroller]', find: '[data-overflow-scroller]', axis: 'x' },
  { name: 'Chip 元件檢閱器 scroll 框', story: 'design-system-components-chip-設計規格--inspector', args: 'layout:scroll', waitFor: '[data-overflow-scroller]', find: '[data-overflow-scroller]', axis: 'x' },
]

/** 頁面函式(D 段):捲動元素沿捲動軸兩端,各量「捲動區的邊 → 第一個邊界」的空白(判法見檔頭 D) */
const measureEdgePage = ({ find, axis }) => {
  const scrolls = (el, ax) => /auto|scroll/.test(getComputedStyle(el)[ax === 'x' ? 'overflowX' : 'overflowY'])
  const el = find === 'filmstrip'
    ? [...document.querySelectorAll('[role="dialog"] [role="group"]')].map((g) => g.parentElement).find((p) => p && scrolls(p, 'x'))
    : document.querySelector(find)
  if (!el) return { missing: `找不到捲動元素(${find})` }
  if (!scrolls(el, axis)) return { missing: `捲動元素沿 ${axis} 軸不捲` }
  const r = el.getBoundingClientRect()
  if (r.width < 4 || r.height < 4) return { missing: `捲動元素沒有大小(${r.width}×${r.height})` }
  const describe = (n) => {
    const cls = typeof n.className === 'string' ? n.className.trim().split(/\s+/).slice(0, 2).join('.') : ''
    return `${n.tagName.toLowerCase()}${n.getAttribute('role') ? `[role=${n.getAttribute('role')}]` : ''}${n.dataset?.slot ? `[data-slot=${n.dataset.slot}]` : ''}${cls ? `.${cls}` : ''}`
  }
  const transparent = (c) => !c || c === 'transparent' || /rgba?\([^)]*,\s*0\)$/.test(c.replace(/\s+/g, ' '))
  const sides = axis === 'x' ? ['left', 'right'] : ['top', 'bottom']
  const out = {}
  for (const side of sides) {
    const sign = side === 'left' || side === 'top' ? -1 : 1
    const edge = r[side]
    const outward = (v) => sign * (v - edge)
    const Side = side[0].toUpperCase() + side.slice(1)
    // 1. 第一個畫得出邊的祖先:背景 / 背景圖 / 陰影 / 那一側的框線;邊界在那一側框線的內緣
    let ancGap = Infinity, ancName = ''
    for (let a = el.parentElement; a && a !== document.documentElement; a = a.parentElement) {
      const cs = getComputedStyle(a)
      const bw = parseFloat(cs[`border${Side}Width`]) || 0
      if (bw > 0 || !transparent(cs.backgroundColor) || cs.backgroundImage !== 'none' || cs.boxShadow !== 'none') {
        ancGap = outward(a.getBoundingClientRect()[side]) - bw
        ancName = describe(a)
        break
      }
    }
    // 2. 沿軸往外一像素一像素探(三條取樣線):第一個不是祖先的元素
    let sibGap = Infinity, sibName = ''
    const cross = axis === 'x' ? [0.25, 0.5, 0.75].map((t) => r.top + r.height * t) : [0.25, 0.5, 0.75].map((t) => r.left + r.width * t)
    const limit = Math.min(Number.isFinite(ancGap) ? Math.ceil(ancGap) : 400, 400)
    for (let k = 1; k <= limit + 1 && !Number.isFinite(sibGap); k++) {
      for (const c of cross) {
        const x = axis === 'x' ? edge + sign * (k - 0.5) : c
        const y = axis === 'x' ? c : edge + sign * (k - 0.5)
        if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue
        const hit = document.elementFromPoint(x, y)
        // 祖先 = 還在空白裡;捲動元素自己的子孫 = 取樣點因次像素落回捲動區裡(子孫被它裁切,出不了它的框),兩者都繼續往外
        if (hit && !hit.contains(el) && !el.contains(hit)) { sibGap = k - 1; sibName = describe(hit); break }
      }
    }
    const gap = Math.min(ancGap, sibGap)
    out[side] = { gap: Number.isFinite(gap) ? gap : NaN, boundary: sibGap <= ancGap ? sibName : ancName }
  }
  return { sides: out }
}

/**
 * E 段的目標(BL-632 同族):nth = 頁面上第幾個 `[data-overflow-scroller]`(useScrollEdges 標的捲動容器);start / end = 那一端的邊界 ——
 * 'arrow' 箭頭鈕內緣 / 'menu' ⌄ 鈕內緣 / 'row' 分頁列那一列(`[data-tabs-inset]`)的外緣 / 'self' 捲動區自己的邊;viewport = 這一則的視窗寬。
 */
const CHIP_LAYOUT_RULE = 'design-system-components-chip-設計原則--layout-rule'
const MASK_EDGE_TARGETS = [
  { name: 'ChipGroup scroll', story: CHIP_LAYOUT_RULE, nth: 0, start: 'arrow', end: 'arrow' },
  { name: 'ChipGroup menu', story: CHIP_LAYOUT_RULE, nth: 1, start: 'self', end: 'menu', endSpacing: true },
  { name: 'Tabs scroll(單獨使用)', story: 'design-system-components-tabs-展示--overflow-scroll', nth: 0, start: 'arrow', end: 'arrow' },
  { name: 'Tabs menu(單獨使用)', story: 'design-system-components-tabs-展示--overflow-menu', nth: 0, start: 'row', end: 'menu' },
  { name: 'Tabs scroll(頁首)', story: 'design-system-patterns-header-anatomy--with-tabs-overflow-scroll', nth: 0, start: 'arrow', end: 'arrow' },
  { name: 'Tabs menu(頁首)', story: 'design-system-patterns-header-anatomy--with-tabs-overflow-menu', nth: 0, start: 'row', end: 'menu' },
  // 縮圖列在 1024 寬放得下(沒有箭頭);400 寬才溢出
  { name: 'FileViewer 縮圖列', story: 'design-system-components-fileviewer-展示--event-photos-collection', waitFor: 'button', openWith: '檢視活動相集', ready: '[role="dialog"] [data-overflow-scroller]', nth: 0, start: 'arrow', end: 'arrow', viewport: 400 },
]
/** 頁面函式(E 段):捲到中間(兩端都還有東西可捲 → 兩端都有淡出)。沒有溢出 = 儀器失效 */
const maskScrollMidPage = (nth) => {
  const sc = document.querySelectorAll('[data-overflow-scroller]')[nth]
  if (!sc) return { missing: `找不到第 ${nth + 1} 個捲動容器([data-overflow-scroller])` }
  const over = sc.scrollWidth - sc.clientWidth
  if (over < 8) return { missing: `沒有溢出(可捲 ${over}px)` }
  sc.scrollLeft = over / 2
  return {}
}
/** 頁面函式(E 段,waitForFunction):算好的遮罩兩端都是透明(兩端都在淡出),有箭頭的目標兩顆箭頭都在 */
const maskBothFadedPage = ({ nth, arrows }) => {
  const sc = document.querySelectorAll('[data-overflow-scroller]')[nth]
  if (!sc) return false
  const cs = getComputedStyle(sc)
  const m = cs.maskImage && cs.maskImage !== 'none' ? cs.maskImage : cs.webkitMaskImage
  const clear = '(?:transparent|rgba\\(0, 0, 0, 0\\))'
  if (!m || !new RegExp(`^linear-gradient\\(to right, ${clear} `).test(m) || !new RegExp(`${clear} 100%\\)$`).test(m)) return false
  return !arrows || sc.parentElement.querySelectorAll('[data-overflow-arrow] button').length === 2
}
/** 頁面函式(E 段):兩端的邊界位置與截圖那一條線;red = 捲動元素底色換純紅(子孫一律藏起來,版面不變) */
const maskPreparePage = ({ nth, start, end, red }) => {
  const sc = document.querySelectorAll('[data-overflow-scroller]')[nth]
  if (!sc) return { missing: '截圖前找不到捲動容器' }
  let st = document.getElementById('mask-edge-probe-style')
  if (!st) { st = document.createElement('style'); st.id = 'mask-edge-probe-style'; document.head.appendChild(st) }
  sc.setAttribute('data-mask-edge-probe', '')
  st.textContent = `[data-mask-edge-probe] * { visibility: hidden !important }${red ? ' [data-mask-edge-probe] { background: rgb(255, 0, 0) !important }' : ''}`
  const r = sc.getBoundingClientRect()
  const host = sc.closest('[data-tabs-inset]') ?? sc.parentElement // 同時裝著捲動區與 ⌄ 的那一列
  const at = (kind, side) => {
    if (kind === 'arrow') {
      const b = host.querySelector(`[data-overflow-arrow="${side}"] button`)?.getBoundingClientRect()
      return b ? { x: side === 'left' ? b.right : b.left, name: `${side === 'left' ? '左' : '右'}箭頭內緣` } : null
    }
    if (kind === 'menu') {
      const b = [...host.querySelectorAll('button[aria-haspopup]')].find((x) => !sc.contains(x))?.getBoundingClientRect()
      return b ? { x: b.left, name: '⌄ 內緣' } : null
    }
    if (kind === 'row') {
      const b = sc.closest('[data-tabs-inset]')?.getBoundingClientRect()
      return b ? { x: side === 'left' ? b.left : b.right, name: '分頁列外緣' } : null
    }
    return { x: side === 'left' ? r.left : r.right, name: '捲動區的邊' }
  }
  const left = at(start, 'left'), right = at(end, 'right')
  if (!left || !right) return { missing: `找不到邊界(${left ? '' : start + ' '}${right ? '' : end})` }
  const y = Math.round(r.top + r.height / 2)
  if (y < 0 || y >= innerHeight) return { missing: `捲動容器中線不在視窗內(y=${y})` }
  const x0 = Math.max(0, Math.floor(Math.min(left.x, r.left)) - 8)
  const x1 = Math.min(innerWidth, Math.ceil(Math.max(right.x, r.right)) + 8)
  return { left, right, y, x0, x1, scroller: { left: r.left, right: r.right, top: r.top, height: r.height } }
}
/** 頁面函式(E 段):拿掉探針樣式、捲到底(ChipGroup menu 用) */
const maskScrollEndPage = (nth) => {
  document.getElementById('mask-edge-probe-style')?.remove()
  const sc = document.querySelectorAll('[data-overflow-scroller]')[nth]
  if (!sc) return false
  sc.removeAttribute('data-mask-edge-probe')
  sc.scrollLeft = sc.scrollWidth
  return true
}
/** 頁面函式(E 段):捲到底時最後一項右緣 → ⌄ 左緣,與項目之間的間距(項目那一層的 column-gap 實際值) */
const maskEndSpacingPage = (nth) => {
  const sc = document.querySelectorAll('[data-overflow-scroller]')[nth]
  const list = sc?.firstElementChild
  const last = list?.lastElementChild
  const menu = sc && [...(sc.closest('[data-tabs-inset]') ?? sc.parentElement).querySelectorAll('button[aria-haspopup]')].find((x) => !sc.contains(x))
  if (!sc || !last || !menu) return { gap: NaN, expect: NaN }
  if (sc.scrollLeft < sc.scrollWidth - sc.clientWidth - 1) return { gap: NaN, expect: NaN }
  return { gap: menu.getBoundingClientRect().left - last.getBoundingClientRect().right, expect: parseFloat(getComputedStyle(list).columnGap) }
}
/** 兩張同一條線的截圖逐欄相減 → 第一 / 最後一個看得見的欄(找不到 = -1) */
export function visibleSpan(a, b, threshold = MASK_VISIBLE_DIFF) {
  let first = -1, last = -1
  for (let i = 0; i < a.width; i++) {
    const k = i * 4
    const d = Math.abs(a.data[k] - b.data[k]) + Math.abs(a.data[k + 1] - b.data[k + 1]) + Math.abs(a.data[k + 2] - b.data[k + 2])
    if (d >= threshold) { if (first < 0) first = i; last = i }
  }
  return { first, last }
}
const REGION = '[role="region"][aria-label$=" board"]'

/** 頁面函式:量一種畫面。看板的捲動區 = 看板那一層裡第一個 Radix viewport 的根(欄裡的捲動區在它裡面、DOM 順序在後) */
const measurePage = (mode) => {
  const region = document.querySelector('[role="region"][aria-label$=" board"]')
  const main = document.getElementById('app-shell-main')
  if (!region || !main) return { missing: `找不到看板那一層或 #app-shell-main` }
  const probe = document.createElement('div')
  probe.style.paddingBottom = 'var(--layout-space-loose)'
  region.appendChild(probe)
  const loose = parseFloat(getComputedStyle(probe).paddingBottom)
  probe.remove()
  const mainBottom = main.getBoundingClientRect().bottom
  const mainOverflow = main.scrollHeight - main.clientHeight
  const vp = region.querySelector('[data-radix-scroll-area-viewport]')
  const root = vp?.parentElement ?? null
  // 橫向捲軸:範例把 <ScrollBar orientation="horizontal" /> 當 children 傳進去,ScrollBar 把它畫到外框上(絕對定位、對齊根);
  // 認法 = 這個捲動區自己的(最近的 viewport 是外層這一個,或直接掛在根上)、data-orientation="horizontal" 而且帶 data-state 的那一條
  const barEl = root ? [...root.querySelectorAll('[data-orientation="horizontal"][data-state]')]
    .find((c) => c.parentElement === root || c.closest('[data-radix-scroll-area-viewport]') === vp) : null
  const barRect = barEl?.getBoundingClientRect()
  const bar = barRect && barRect.height > 0 ? { top: barRect.top, bottom: barRect.bottom } : null
  // 捲到最右再量一次左緣與底邊:捲軸若跟著內容跑,左緣會移走(只看底邊的話,沒有上下捲的看板量不出來)。量完還原
  let barSide = null
  if (bar) {
    const before = vp.scrollLeft
    vp.scrollLeft = vp.scrollWidth
    barSide = { scrolled: vp.scrollLeft - before, moved: barEl.getBoundingClientRect().left - barRect.left, dropped: barEl.getBoundingClientRect().bottom - barRect.bottom }
    vp.scrollLeft = before
  }
  if (mode === 'empty') {
    const frame = region.firstElementChild
    return {
      loose, mainBottom, mainOverflow, scroller: !!vp, bar: !!barEl,
      emptyVisible: !!region.querySelector('[role="status"] button') && region.textContent.includes('No work items match'),
      framePadBottom: parseFloat(getComputedStyle(frame).paddingBottom),
    }
  }
  if (!vp) return { missing: '找不到看板的捲動區' }
  const out = { loose, mainBottom, mainOverflow, bar, barSide, scrollerBottom: root.getBoundingClientRect().bottom, hOverflow: vp.scrollWidth - vp.clientWidth }
  if (mode === 'status') {
    const content = vp.firstElementChild?.firstElementChild
    const cols = content ? [...content.children] : []
    const inner = cols.map((c) => c.querySelector('[data-radix-scroll-area-viewport]'))
    return {
      ...out,
      colMaxBottom: Math.max(...cols.map((c) => c.getBoundingClientRect().bottom)),
      capped: inner.filter((v) => v && v.scrollHeight - v.clientHeight > 1).length,
      vOverflow: vp.scrollHeight - vp.clientHeight,
    }
  }
  const lanes = [...region.querySelectorAll('section')]
  // 欄頭列(sticky,含它自己帶的底 tight):捲到底時仍貼在捲動區頂、捲過去的卡片不畫在它上面 ——
  // 整條欄頭列(在捲動區看得到的範圍內)每 8px 取一點,點到的元素要在欄頭列裡
  const content = vp.firstElementChild?.firstElementChild
  const header = content ? [...content.children].find((c) => getComputedStyle(c).position === 'sticky') : null
  const rr = root.getBoundingClientRect()
  // 這個捲動區自己的捲軸(認法同上面的 barEl,兩個方向都算):浮出時畫在所有捲動內容上面,不是「卡片蓋到欄頭列」
  const ownBars = [...root.querySelectorAll('[data-orientation][data-state]')].filter((c) => c.parentElement === root || c.closest('[data-radix-scroll-area-viewport]') === vp)
  const sampleHeader = () => {
    let points = 0, covered = 0, underBar = 0
    const hr = header.getBoundingClientRect()
    for (let y = Math.max(hr.top, rr.top) + 1; y <= Math.min(hr.bottom, rr.bottom) - 1; y += 8) {
      for (let x = Math.max(hr.left, rr.left) + 1; x <= Math.min(hr.right, rr.right) - 2; x += 8) {
        points++
        const hit = document.elementFromPoint(x, y)
        if (header.contains(hit)) continue
        if (ownBars.some((b) => b.contains(hit))) underBar++
        else covered++
      }
    }
    return { points, covered, underBar }
  }
  let headerPoints = 0, headerCovered = 0, headerUnderBar = 0, headerControlCovered = NaN
  if (header) {
    ({ points: headerPoints, covered: headerCovered, underBar: headerUnderBar } = sampleHeader())
    // 對照組:拿掉欄頭列的 z 值(= 卡片上的頭像 z-index 1 畫到它上面的那個形狀),同一個算法必須量得到;量完還原
    const zBefore = header.style.zIndex
    header.style.zIndex = 'auto'
    headerControlCovered = sampleHeader().covered
    header.style.zIndex = zBefore
  }
  return {
    ...out, vScrollable: vp.scrollHeight - vp.clientHeight, lastLaneBottom: lanes.length ? lanes.at(-1).getBoundingClientRect().bottom : NaN,
    headerTop: header ? header.getBoundingClientRect().top : NaN, viewportTop: vp.getBoundingClientRect().top, headerPoints, headerCovered, headerUnderBar, headerControlCovered,
  }
}

const { PNG } = createRequire(join(process.cwd(), 'package.json'))('pngjs')
/** E 段:一個目標 × 一種密度(判法見檔頭 E) */
async function measureMaskEdge(t, density) {
  await pg.mouse.move(0, 0)
  if (t.viewport) await pg.setViewportSize({ width: t.viewport, height: 640 })
  try {
    const url = `${sv.origin}/iframe.html?id=${encodeURIComponent(t.story)}&viewMode=story&globals=${encodeURIComponent(`theme:light;density:${density}`)}`
    await openStory(pg, url, { waitFor: t.waitFor ?? '[data-overflow-scroller]', settleFrames: 10, notFound: sv.notFound, label: `${t.story} @${density}` })
    if (t.openWith) {
      await pg.getByRole('button', { name: t.openWith }).click()
      try { await pg.waitForSelector(t.ready, { timeout: 10000 }) } catch { /* 沒開 → 找不到捲動容器 = 儀器失效 */ }
      await settleAfterInteraction(pg, { frames: 10 })
    }
    const mid = await pg.evaluate(maskScrollMidPage, t.nth)
    if (mid.missing) return mid
    try { await pg.waitForFunction(maskBothFadedPage, { nth: t.nth, arrows: t.start === 'arrow' }, { timeout: 5000 }) } catch { return { missing: '捲到中間後兩端沒有都出現淡出' } }
    await settleAfterInteraction(pg, { frames: 6 })
    const geo = await pg.evaluate(maskPreparePage, { nth: t.nth, start: t.start, end: t.end, red: true })
    if (geo.missing) return geo
    await settleAfterInteraction(pg, { frames: 2 })
    const clip = { x: geo.x0, y: geo.y, width: geo.x1 - geo.x0, height: 1 }
    const withRed = PNG.sync.read(await pg.screenshot({ clip }))
    if (SHOTS && density === 'md') await pg.screenshot({ path: join(SHOTS, `${SHOT_PREFIX}-mask-${MASK_EDGE_TARGETS.indexOf(t)}.png`), clip: { x: geo.x0, y: Math.max(0, geo.scroller.top - 8), width: geo.x1 - geo.x0, height: geo.scroller.height + 16 } })
    await pg.evaluate(maskPreparePage, { nth: t.nth, start: t.start, end: t.end, red: false })
    await settleAfterInteraction(pg, { frames: 2 })
    const without = PNG.sync.read(await pg.screenshot({ clip }))
    const { first, last } = visibleSpan(withRed, without)
    let endSpacing
    if (t.endSpacing) {
      await pg.evaluate(maskScrollEndPage, t.nth)
      try { await pg.waitForFunction((n) => { const sc = document.querySelectorAll('[data-overflow-scroller]')[n]; return !!sc && sc.scrollLeft >= sc.scrollWidth - sc.clientWidth - 1 }, t.nth, { timeout: 5000 }) } catch { /* 沒捲到底 → maskEndSpacingPage 回 NaN = 儀器失效 */ }
      await settleAfterInteraction(pg, { frames: 6 })
      endSpacing = await pg.evaluate(maskEndSpacingPage, t.nth)
    }
    return {
      boundaries: { left: geo.left.x, right: geo.right.x }, scroller: { left: geo.scroller.left, right: geo.scroller.right },
      sides: {
        left: { gap: first < 0 ? NaN : geo.x0 + first - geo.left.x, boundary: geo.left.name },
        right: { gap: last < 0 ? NaN : geo.right.x - (geo.x0 + last + 1), boundary: geo.right.name },
      },
      ...(endSpacing ? { endSpacing } : {}),
    }
  } finally {
    if (t.viewport) await pg.setViewportSize({ width: 1024, height: 640 })
  }
}
/** F 段:分泳道捲到一半,拖起畫面中間那張卡往上,分別停在觸發區裡與外 */
async function measureDragUp() {
  const found = await pg.evaluateHandle((sel) => {
    const vp = document.querySelector(sel)?.querySelector('[data-radix-scroll-area-viewport]')
    return { vp, header: [...(vp?.firstElementChild?.firstElementChild?.children ?? [])].find((c) => getComputedStyle(c).position === 'sticky') ?? null }
  }, REGION)
  const box = await found.evaluate(({ vp, header }) => {
    if (!vp || !header) return null
    vp.scrollTop = (vp.scrollHeight - vp.clientHeight) / 2
    return { top: header.getBoundingClientRect().bottom, bottom: vp.getBoundingClientRect().bottom, height: vp.getBoundingClientRect().height, half: vp.scrollTop }
  })
  if (!box) return { missing: '找不到黏在上面的欄頭列' }
  if (!(box.half > 50)) return { missing: `看板只能捲 ${box.half * 2}px,量不到往上捲` }
  await settleAfterInteraction(pg, { frames: 6 })
  const zone = box.height * 0.2, near = zone * 0.75, far = zone * 1.3, down = zone * 0.9
  const card = await pg.evaluate(({ top, bottom }) => {
    const all = [...document.querySelectorAll('[data-work-item-card]')].map((e) => e.getBoundingClientRect()).filter((r) => r.left >= 0 && r.right <= innerWidth)
      .map((r) => ({ x: r.left + 8, y: r.top + r.height / 2 })).filter((p) => p.y > top && p.y < bottom)
    return all.sort((a, b) => Math.abs(a.y - (top + bottom) / 2) - Math.abs(b.y - (top + bottom) / 2))[0] ?? null
  }, box)
  if (!card) return { missing: '畫面中間沒有卡片可以拖' }
  const top = () => found.evaluate(({ vp }) => vp.scrollTop)
  // 拖起來時原位換成空白的卡片(沒有這個屬性)→ 少一張
  const cards = () => pg.evaluate(() => document.querySelectorAll('[data-work-item-card]').length)
  const atRest = await cards()
  await pg.mouse.move(card.x, card.y)
  await pg.mouse.down()
  try {
    // 先往下再往上:從哪裡拖起都算「往上移過」;兩步都超過起拖距離
    await pg.mouse.move(card.x, card.y + 12, { steps: 3 })
    await pg.mouse.move(card.x, box.top + far, { steps: 5 })
    await settleAfterInteraction(pg, { frames: 6 })
    if ((await cards()) !== atRest - 1) return { missing: '卡片沒拖起來' }
    const before = await top()
    await settleAfterInteraction(pg, { frames: 10 })
    const scrolledFar = Math.abs((await top()) - before) > 1
    const start = await top()
    await pg.mouse.move(card.x, box.top + near, { steps: 5 })
    // 等到真的往那邊捲了;8 秒都沒動 = 不會捲
    const scrolls = (from, sign) => found.evaluate(({ vp }, { from, sign }) => new Promise((done) => {
      const until = performance.now() + 8000
      const look = () => (vp.scrollTop - from) * sign > 1 ? done(true) : performance.now() > until ? done(false) : requestAnimationFrame(look)
      look()
    }), { from, sign })
    const scrolledNear = await scrolls(start, -1)
    await pg.mouse.move(card.x, box.top + far, { steps: 5 })
    await settleAfterInteraction(pg, { frames: 6 })
    await found.evaluate(({ vp }, half) => { vp.scrollTop = half }, box.half)
    await settleAfterInteraction(pg, { frames: 6 })
    await pg.mouse.move(card.x, box.bottom - down, { steps: 5 })
    const scrolledDown = await scrolls(box.half, 1)
    return { zone, near, far, down, scrolledNear, scrolledFar, scrolledDown }
  } finally { await pg.keyboard.press('Escape'); await pg.mouse.up() }
}
/** B 段深色:欄頭列往下捲這幾段距離(px),每一段都跟沒捲時逐像素比;色版差超過這個值才算不同(留給算圖的抖色) */
const HEADER_SCROLL_STEPS = [40, 90, 140], HEADER_PIXEL_DELTA = 2
/** B 段深色:往下捲之後欄頭列那一條有幾個像素跟沒捲時不同(各段距離取最多的),與對照組(底換回單獨一層 --surface)的同一個數 */
async function measureHeaderSolid() {
  const found = await pg.evaluateHandle((sel) => {
    const vp = document.querySelector(sel)?.querySelector('[data-radix-scroll-area-viewport]')
    const header = [...(vp?.firstElementChild?.firstElementChild?.children ?? [])].find((c) => getComputedStyle(c).position === 'sticky') ?? null
    return { vp, header }
  }, REGION)
  const box = await found.evaluate(({ vp, header }) => {
    if (!vp || !header) return null
    const h = header.getBoundingClientRect(), v = vp.getBoundingClientRect()
    return { x: Math.max(h.left, v.left), y: h.top, width: Math.min(h.right, v.right) - Math.max(h.left, v.left), height: h.height, scrollable: vp.scrollHeight - vp.clientHeight }
  })
  if (!box) return { missing: '找不到黏在上面的欄頭列' }
  if (!(box.scrollable > HEADER_SCROLL_STEPS.at(-1))) return { missing: `看板只多出 ${box.scrollable}px 可上下捲,卡片捲不到欄頭列底下` }
  const clip = { x: box.x, y: box.y, width: box.width, height: box.height }
  const at = async (y) => {
    await found.evaluate(({ vp }, top) => { vp.scrollTop = top }, y)
    await settleAfterInteraction(pg, { frames: 4 })
    return PNG.sync.read(await pg.screenshot({ clip })).data
  }
  const still = await at(0)
  const changed = async () => {
    let most = 0
    for (const y of HEADER_SCROLL_STEPS) {
      const now = await at(y)
      let n = 0
      for (let i = 0; i < still.length; i += 4) if (Math.max(Math.abs(now[i] - still[i]), Math.abs(now[i + 1] - still[i + 1]), Math.abs(now[i + 2] - still[i + 2])) > HEADER_PIXEL_DELTA) n++
      most = Math.max(most, n)
    }
    return most
  }
  // 欄頭列最下面那段留白(離下緣 2px 的一整排)的底 vs 頁面底
  const canvas = await pg.evaluate(() => {
    const c = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d')
    c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--canvas')
    c.fillRect(0, 0, 1, 1)
    return [...c.getImageData(0, 0, 1, 1).data.slice(0, 3)]
  })
  const strip = (shot) => {
    const w = shot.length / 4 / Math.round(box.height), from = (Math.round(box.height) - 3) * w * 4
    let n = 0
    for (let i = from; i < from + w * 4; i += 4) if (canvas.some((v, k) => Math.abs(shot[i + k] - v) > HEADER_PIXEL_DELTA)) n++
    return { pixels: w, off: n }
  }
  const { pixels: stripPixels, off: stripOff } = strip(still)
  await found.evaluate(({ header }) => { header.style.background = 'linear-gradient(var(--surface), var(--surface)) var(--canvas)' })
  const stripControl = strip(await at(0)).off
  await found.evaluate(({ header }) => { header.style.background = '' })
  const seeThrough = await changed()
  await found.evaluate(({ header }) => { header.style.background = 'var(--surface)' })
  const seeThroughControl = await changed()
  await found.evaluate(({ header }) => { header.style.background = '' })
  return { headerPixels: still.length / 4, seeThrough, seeThroughControl, stripPixels, stripOff, stripControl }
}
const sv = await startA11yStaticServer({ rootDirectory: S, defaultFile: 'iframe.html' })
const br = await launchBrowserOrSkip({ ignoreDefaultArgs: ['--hide-scrollbars'] }, { cleanup: () => sv.stop() })
const results = []
// 同一個分頁逐則重開(--single-process 下關掉分頁會連瀏覽器一起關)
const pg = await br.newPage({ viewport: { width: 1024, height: 640 } })
try {
  for (const density of DENSITIES) {
    for (const run of RUNS) {
      await pg.mouse.move(0, 0)
      const url = `${sv.origin}/iframe.html?id=${encodeURIComponent(run.story)}&viewMode=story&globals=${encodeURIComponent(`theme:${run.mode === 'lanes-dark' ? 'dark' : 'light'};density:${density}`)}`
      await openStory(pg, url, { waitFor: `${REGION} [data-radix-scroll-area-viewport]`, settleFrames: 10, notFound: sv.notFound, label: `${run.story} @${density}` })
      if (run.mode === 'lanes-dark') {
        results.push({ mode: run.mode, density, ...(await measureHeaderSolid()) })
        if (SHOTS && density === 'md') await pg.screenshot({ path: join(SHOTS, `${SHOT_PREFIX}-${run.mode}.png`) })
        continue
      }
      if (run.mode === 'empty') {
        await pg.fill('input[aria-label="Search work items"]', 'zzzz-no-such-work-item')
        try { await pg.waitForFunction(() => document.querySelector('[role="region"][aria-label$=" board"]')?.textContent.includes('No work items match'), null, { timeout: 5000 }) } catch { /* 沒出現 → judge 判儀器失效 */ }
        await settleAfterInteraction(pg, { frames: 10 })
      } else {
        if (run.mode === 'lanes') {
          await pg.evaluate((sel) => { const vp = document.querySelector(sel)?.querySelector('[data-radix-scroll-area-viewport]'); if (vp) vp.scrollTop = vp.scrollHeight }, REGION)
          await settleAfterInteraction(pg, { frames: 6 })
        }
        // 橫向捲軸是 Radix type="hover":指標進到捲動區才浮出。移到捲動區左下角裡面一點(真的指標事件)
        const box = await pg.evaluate((sel) => { const r = document.querySelector(sel)?.querySelector('[data-radix-scroll-area-viewport]')?.parentElement?.getBoundingClientRect(); return r ? { x: r.left + 4, y: r.bottom - 4 } : null }, REGION)
        if (box) {
          await pg.mouse.move(box.x, box.y, { steps: 5 })
          try {
            await pg.waitForFunction((sel) => {
              const vp = document.querySelector(sel)?.querySelector('[data-radix-scroll-area-viewport]')
              const root = vp?.parentElement
              return !!root && [...root.querySelectorAll('[data-orientation="horizontal"][data-state]')]
                .some((c) => (c.parentElement === root || c.closest('[data-radix-scroll-area-viewport]') === vp) && c.getBoundingClientRect().height > 0)
            }, REGION, { timeout: 3000 })
          } catch { /* 沒浮出 → judge 判儀器失效 */ }
          await settleAfterInteraction(pg, { frames: 6 })
        }
      }
      const m = { mode: run.mode, density, ...(await pg.evaluate(measurePage, run.mode)) }
      results.push(m)
      if (SHOTS && density === 'md') await pg.screenshot({ path: join(SHOTS, `${SHOT_PREFIX}-${run.mode}.png`) })
      if (run.mode === 'lanes') results.push({ mode: 'drag', density, ...(await measureDragUp()) })
    }
    // D 段:捲動區到邊(等捲動元素本身出現,再等版面靜止;不靠固定睡眠)
    for (const t of EDGE_TARGETS) {
      await pg.mouse.move(0, 0)
      const url = `${sv.origin}/iframe.html?id=${encodeURIComponent(t.story)}&viewMode=story&globals=${encodeURIComponent(`theme:light;density:${density}`)}${t.args ? `&args=${encodeURIComponent(t.args)}` : ''}`
      await openStory(pg, url, { waitFor: t.waitFor, settleFrames: 10, notFound: sv.notFound, label: `${t.story} @${density}` })
      if (t.openWith) {
        await pg.getByRole('button', { name: t.openWith }).click()
        try { await pg.waitForSelector(t.ready, { timeout: 10000 }) } catch { /* 沒開 → 量到「找不到捲動元素」= 儀器失效 */ }
        await settleAfterInteraction(pg, { frames: 10 })
      }
      results.push({ mode: 'edge', name: t.name, density, ...(await pg.evaluate(measureEdgePage, { find: t.find, axis: t.axis })) })
      if (SHOTS && density === 'md') await pg.screenshot({ path: join(SHOTS, `${SHOT_PREFIX}-edge-${EDGE_TARGETS.indexOf(t)}.png`) })
    }
    // E 段:遮罩看得見的邊(捲到中間、等兩端淡出本身出現,再等版面靜止;不靠固定睡眠)
    for (const t of MASK_EDGE_TARGETS) results.push({ mode: 'mask', name: t.name, density, ...(await measureMaskEdge(t, density)) })
  }
} catch (e) {
  await br.close(); await sv.stop()
  if (e instanceof StoryRenderInstrumentError) { console.error(`✗ ${e.message}`); process.exit(2) }
  throw e
}
await br.close(); await sv.stop()

let red = 0, inst = 0
for (const m of results) {
  const { bad, instrument } = m.mode === 'edge' ? judgeEdge(m) : m.mode === 'mask' ? judgeMaskEdge(m) : m.mode === 'drag' ? judgeDrag(m) : judge(m)
  // 數字照實印(D 段的 sides 是兩層:端 → { gap, boundary })
  const round = (v) => typeof v === 'number' ? r1(v) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, round(x)])) : v
  const nums = round(m)
  console.log(JSON.stringify(nums))
  for (const b of instrument) { inst++; console.log(`✗ ${INSTRUMENT_FAIL_MARKER} ${b}`) }
  for (const b of bad) { red++; console.log(`✗ ${b}`) }
}
if (inst) { console.log(`\n✗ ${INSTRUMENT_FAIL_MARKER} ${inst} 項量不到(不是產品裁決,也不算通過)`); process.exit(2) }
console.log(red ? `\n✗ ${red} 項未通過` : '\n✓ 全部通過(捲動區與橫向捲軸貼主區底、欄底離主區底 loose、深色欄頭列不透出卡片、看起來就是空隙、空狀態照舊;縮圖列 / 選單本體 / 對話框內容的捲動區撐到邊界;箭頭 / ⌄ / 容器邊往內第一個像素就看得到內容)')
process.exit(red ? 1 : 0)
