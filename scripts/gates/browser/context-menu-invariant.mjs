#!/usr/bin/env node
// @implements packages/design-system/src/components/ContextMenu/context-menu.spec.md#開在哪裡 「右鍵、長按、`Shift+F10` 都開在同一個位置 —— 觸發區下方(下面放不下開上方)」
// @implements packages/design-system/src/components/ContextMenu/context-menu.spec.md#開在哪裡 「左緣對齊,觸發區在容器右三分之一時改右緣對齊」
// @implements packages/design-system/src/components/ContextMenu/context-menu.spec.md#開在哪裡 「開著時錨點元素被推走(上方內容變高、視窗縮放、捲動容器由程式捲動),選單跟著它」
// @implements packages/design-system/src/components/ContextMenu/context-menu.spec.md#開在哪裡 「貼著視窗邊時推回離邊 8,同左鍵開的 DropdownMenu」
// @implements packages/design-system/src/components/ContextMenu/context-menu.spec.md#禁止事項 「- ❌ 動作**只**放在右鍵裡 —— 觸控、鍵盤、不知道有右鍵的人都找不到;同一組動作另有看得到的入口」
// @implements packages/design-system/src/components/ContextMenu/context-menu.spec.md#結構 「- **在本體自己的動作鈕(`⋯`)上按右鍵,也開本體的右鍵選單**,位置同按在本體上」
// @implements packages/design-system/src/components/ContextMenu/context-menu.spec.md#結構 「- **觸發區裡打開的浮層不算觸發區**:`⋯` 的選單開著時,在它的項目上按右鍵、長按、按 `Shift+F10`,那份選單照開著,背後那一列的右鍵選單不開」
// @implements packages/design-system/src/components/ContextMenu/context-menu.spec.md#邊界案例 「- **打開選單的那一下放開,不選項目**」
// @implements packages/design-system/src/components/ContextMenu/context-menu.spec.md#怎麼收起 「同 DropdownMenu「鍵盤操作」與「A11y 預設」(`Esc` 只關最內層、`Tab` 收起全部並往下走、選了項目收起、點外面收起)」
// @font-independent: Range 只取 FP 那一題檔案列檔名字的左緣,比的是字左緣離列左緣的距離(兩則範例同一套字型);字靠左排,左緣不隨字寬變,不依賴中文字寬(BL-276;判準見 scripts/lib/cjk-font-probe.mjs 檔頭)
// ═══════════════════════════════════════════════════════════════════════════
// 右鍵選單 ContextMenu(BL-077,2026-12-01)
// ═══════════════════════════════════════════════════════════════════════════
//
// SSOT:`packages/design-system/src/components/ContextMenu/context-menu.spec.md`「開在哪裡」「怎麼收起」「A11y 預設」「邊界案例」。
// 量(真建置、真瀏覽器;ContextMenu 展示的三則範例):
//   P  「檔案清單右鍵」真滑鼠右鍵第二個檔案 → 選單開、瀏覽器的 contextmenu 被擋(defaultPrevented)、選單左緣 = 指標 x + 2(±1.5)、上緣 = 指標 y(±1.5)、
//      選單內容是 DropdownMenuContent(data-radix-menu-content + bg-surface-raised)、4 個 menuitem;
//      焦點在選單本身(role=menu 那一層)、反白 0 項(context-menu.spec.md「A11y 預設」:指標打開 → 選單本身,不反白任何一項;BL-386)
//   E  「檢視分頁右鍵」真滑鼠右鍵第二個分頁鈕再按 Esc → 選單關、焦點 = 那顆分頁鈕(右鍵當下的開啟者;Radix Tabs 右鍵按下不會自己聚焦)
//   SX 動作鈕畫在本體外面的兩個元件(分頁 inlineAction、側欄列 inlineActions;lib/context-menu-relay.ts):真滑鼠右鍵按在第二個分頁的 ⋯ / 側欄列的 ⋯ ——
//      開一份右鍵選單、瀏覽器的 contextmenu 被擋、位置同按在本體上(分頁:底 + 8、左緣對齊分頁;側欄列:指標旁),⋯ 自己的選單沒開、選中的分頁沒變;
//      Esc 後焦點 = 那顆 ⋯(按下時擋掉瀏覽器自己的聚焦 = Safari / macOS Firefox 點按鈕不聚焦的樣子,所以量到的是選單記得的開啟者,不是瀏覽器剛好聚焦在那裡)。
//   SM ⋯ 自己的選單開著時,在它的第一個項目上按右鍵、按 Shift+F10、觸控長按(檔案列三種;表格列長按;分頁、側欄列右鍵)→ 那份選單還開著、
//      背後那一列的右鍵選單一次都沒開過(選單傳送到 body,React 仍把事件往上送;開過就算,因為右鍵那一種開了又馬上收掉,最後看是兩份都不見)
//   A  `anchor="trigger"`(「檢視分頁右鍵」的分頁、AgentPanel「展示 › Fab」的浮動鈕):真滑鼠右鍵(點在偏左上的位置)與 Shift+F10 都對齊觸發區 ——
//      分頁:選單上緣 = 分頁底 + 8、左緣 = 分頁左緣;浮動鈕(視窗右下,下面放不下):選單底 = 鈕頂 − 8、右緣 = 鈕右緣(各 ±1.5)
//   AM 選單開著時把觸發區推走(BL-1310):分頁 = 頁面上方插進 50px;浮動鈕 = 視窗矮 60px、再拉大 120×120px 檔案列用 Shift+F10 開(錨點 = 焦點那顆鈕)= 上方插進 50px ——
//      選單跟著,離錨點元素現在的框仍是 8px、同一邊對齊(各 ±1.5);再把分頁、檔案列推出畫面 → 選單藏起(同 DropdownMenu)。
//      對照:檔案列用右鍵開(錨在那一點)同樣插進 50px,選單停在原位(±1.5)。觸發區沒有真的移動 = 儀器失效,判紅
//   AP 焦點那一列被外框裁到只露 12px 時按 Shift+F10,在框裡捲出 16px、停下、整塊再往下推 8px(BL-1348)→ 選單離那一列仍是打開時的距離(±1.5)。
//      只圈上次露出來的那一塊時,後來捲出來的不在圈裡、瀏覽器不通知,選單差 8px
//   K  焦點在第二列「開啟 …」鈕按 Shift+F10 → 選單開、焦點在第一項、選單上緣 = 鈕底 + 8(±1.5)、左緣 = 鈕左(±1.5);
//      反白剛好 1 項、焦點不在選單本身 —— 同一支落點探針在 K 量到「有反白、在項目上」,P 的「反白 0 項、在選單本身」才是證據(儀器對照,M32)
//   O  DropdownMenu 觸發鈕(第二列的 ⋯,dropdown-menu.spec.md「A11y 預設」Focus;BL-386 2026-12-10 補寫,行為 = Radix 預設):
//      滑鼠點 → 焦點在選單本身、反白 0 項;Esc 後焦點在 ⋯ 上按 Enter → 焦點在第一項、反白 1 項
//   KE 同一顆鈕離視窗左緣 2px 時按 Shift+F10(BL-1322;貼左緣的整列清單)→ 選單左緣離視窗 8px(±1)、寬 180(±1,不跟著整列變寬)、點得到;那一列往左捲出 100px、還露著一大截時也一樣(同 DropdownMenu)
//   T  接著按 Tab → 選單關、焦點 = 選單關著時在那顆鈕上按 Tab 的落點(瀏覽器自己走的那一站;答案不由本閘算)
//   S  右鍵打開後,在選單外面滾一下滾輪 → 選單關
//   L  觸控長按(pointerType=touch,按住 800ms)→ 選單開;放開後的 click 被吞(列的 onClick 沒跑:沒有「開啟」提示);
//      另一次按下後移動 12px(> 拖曳門檻 8)再等 800ms → 不開
//   LT 真的觸控(瀏覽器自己派的觸控事件,放開後會補 mousedown / click;L 的合成事件不會補,這一題它看不到;BL-1455)「檢視分頁右鍵」長按第二顆分頁:
//      選單開 → 原地放開、等瀏覽器補的 click 走完 → 選單還在、焦點還在選單裡 → 手指點第一項 → 點得到、選單收;再長按放開一次,點外面 → 選單收。
//      沒看到補的 mousedown = 儀器失效(量不到這一題),判紅不放行。滑鼠右鍵與鍵盤打開由 P / K 等題看守
//   B  打開選單的那一下放開不選項目(context-menu.spec.md「邊界案例」;0.1.0-beta.161 依賴升版回歸,核對者重現情境):視窗底離第三個檔案列 40px,
//      在那一列按住右鍵 → 等選單定位好(popper 外殼不再是 translate(0, -200%))→ 放開。進場動畫先**暫停在起點**(選單從起始邊滑進來 8px 的那一格),
//      所以「放開時項目在指標底下」是固定的幾何、不看機器快慢(前提量不到 = 儀器失效,判紅不放行)。放開後:沒有任何 menuitem 收到 click、
//      選單留著、檔案列數不變。
//   BD 對照(按住拖選照舊):同一個位置按住右鍵,拖到「複製連結」(離按下點 ≥ 拖曳門檻)再放開 → 選了(出「已複製連結」提示、選單收起)。
//   H  「表格列右鍵」右鍵表頭 → 不開(產品在 onContextMenu 裡 preventDefault = 這一次不開);右鍵第三列 → 選單標題「訂單 #1044」
//   TS 「檢視分頁右鍵」合到分頁鈕上:右鍵前、選單開著時,三顆分頁的 data-state 都是 active / inactive / inactive(選中記號是 Tabs 自己的,
//      觸發層不蓋;0.1.0-beta.158 規格核對前觸發層寫 data-state=closed,選中的「看板」變 closed、底線消失)
//   R  鍵盤從右鍵選單刪掉第二個檔案 → 焦點接到下一列的 ⋯(範例的移除接力;keyboard-model-canonical.md「鍵盤移除接力」);
//      R2 接著一路刪到清空 → 焦點落在退路「上傳檔案」,不是 body(天然對照組 = 2b4ad9da 的建置 fallback: null → BODY)
//   V  看得見的入口(context-menu.spec.md「禁止事項」第一條):檔案清單 3 列、表格 4 列、分頁 3 顆各有一個 aria-haspopup=menu 的 ⋯;
//      表格第三列:焦點在它的 ⋯ 按 Enter 開的選單項目 = 右鍵那一列開的選單項目(同一份)
//   Z  靜態(`lib/context-menu-relay.ts` 不算自組:它沒有自己的選單,只把右鍵轉交給本體):DS 原始碼(含範例)除了 components/ContextMenu/ 以外沒有任何 `onContextMenu={` —— 自組右鍵選單的先例已改用本元件(M10 同族)
//   Z1 靜態:ContextMenuTrigger 不寫 `data-state` / `data-disabled`(改掛 data-context-menu-*;同族 lib/toggle-under-tooltip.tsx)
//   Z2 靜態:沒有 `<TooltipTrigger asChild>` 直接包另一個會寫 data-state 的觸發層(DropdownMenu / Popover / Dialog / HoverCard / Sheet /
//      Collapsible / Accordion Trigger)—— TooltipTrigger 在外側時它的 closed / delayed-open 蓋掉內層的 open(overlayTrigger「開著維持底色」不出);
//      要疊就把 TooltipTrigger 放最內側(lib/toggle-under-tooltip.tsx 檔頭)
//   Z3 靜態(asChild 合併同一族的另一面,M10 同族全修 2026-12-10):DS 的 .tsx 裡,元素自己寫了 `style`、又展開帶著外面 style 的參數
//      (元件參數本身、或解構時沒把 style 拆出來的剩餘參數)—— 展開在 style 之後 = 外面的 style 整個取代元件自己的;展開在前面卻沒讀
//      `<參數>.style` = 外面的 style 被丟掉。觸發層 asChild 經 Slot 合進來的 style(ContextMenuTrigger 的 WebkitTouchCallout)走的就是這條:
//      0.1.0-beta.158 起 FileItem 的列內距被它整個取代,「檔案清單右鍵」的列左右留白消失。
//   FP 「檔案清單右鍵」每一列 FileItem 檔名文字左緣到列左緣的距離 = FileItem 自己的「已上傳」範例(文件區 compact 列)同一段距離(±0.5px)
//      —— 包在 ContextMenuTrigger asChild 裡不改列自己的版面(file-item.spec.md 的列內距)。
// 判定是純函式 judge;`--selftest` 跑判定表(每格各造一種壞掉的形狀必紅)+ 三種靜態掃描的合成樹。
// `--control`:同一份建置,在頁面上把透明錨點釘回 (0,0)(= 選單不跟指標 / 焦點元素)→ P 與 K 必紅,證明位置量得到。
// TS 的天然對照組 = 24a0b4ff 的建置(觸發層還寫 data-state):跑主判定 TS 紅(實跑紀錄見該修正 commit 訊息)。
//
// Run: `node scripts/gates/browser/context-menu-invariant.mjs [--selftest | --control] [--static-dir <Storybook 建置>]`(要 storybook-static;`--static-dir` 預設 ./storybook-static)
//
// @gate-contract
//   保證: ContextMenu 右鍵開在指標右邊 2px、上緣對齊指標並擋掉瀏覽器自己的選單;`anchor="trigger"`(分頁、浮動鈕)右鍵與 Shift+F10 都對齊觸發區自己;開著時觸發區(Shift+F10 開的是焦點元素)被推走選單跟著、推出畫面就藏、右鍵開在指標旁的停在原位;Shift+F10 開在焦點元素左下(貼著視窗邊時推回離邊 8、寬度不跟著整列)、第一項取得焦點;
//         Esc 焦點回開啟者、Tab 走到開啟者的下一站;在選單外面滾動收起;觸控長按打開且吞掉放開後的 click、放開手指選單留著且點得到項目、移動超過拖曳門檻不開;
//         產品在 onContextMenu 裡 preventDefault 時不開;打開選單的那一下放開不選項目、按住拖過門檻再放開照樣選;
//         DS 裡沒有第二份自組的右鍵選單(onContextMenu 只住 components/ContextMenu/);
//         合到分頁鈕上時分頁自己的 data-state 不變、觸發層不寫 data-state / data-disabled;範例的動作都另有看得見、鍵盤走得到的 ⋯;
//         DS 裡沒有「TooltipTrigger 在外側包另一個觸發層」的寫法;元件自己的 style 不被展開進來的外面 style 取代或丟掉(Z3);
//         包在右鍵觸發層裡的檔案列,檔名離列左緣的距離與 FileItem 自己範例的列相同(FP);
//         DropdownMenu 觸發鈕 ⋯ 只用鍵盤:Esc 後選單還在收起動畫中焦點就已回 ⋯,此時立刻按 Enter 不執行剛關掉的選單裡反白的項目、
//         重新打開並落第一項(同等卸載後再按),立刻按 Tab 的落點同等卸載後再按(OX,BL-415);
//         ContextMenu 自己的選單(Shift+F10 打開,開啟者 = 當下的焦點元素)同一套:Esc 後收起動畫中焦點就已回開啟者,
//         立刻按 Enter / Tab 的結果同等卸載後再按、不執行剛關掉的選單裡反白的項目(CX,BL-415)。
//   紅: --selftest 判定表每一格各造一種壞掉的形狀(開在觸發元素而不是指標、沒擋瀏覽器選單、Esc 焦點掉到 body、Tab 落點不對、捲動不收、
//       長按不開、click 沒吞、移動後仍開、表頭也開、別處又出現 onContextMenu、分頁選中記號被蓋、少了 ⋯、⋯ 與右鍵項目不同、觸發層寫 data-state、
//       Tooltip 疊在外側、打開選單的那一下放開選了項目、按住拖選被擋、檔案列左右留白不等、元件自己的 style 被外面蓋掉、
//       收起動畫中按 Enter / Tab 執行了項目、收起中焦點沒還到 ⋯、收起中重開沒落第一項、量的那一刻選單已卸載、toast 記錄器看不到 toast;
//       CX 同一組壞形狀 + 立刻按 Enter 的結果與等卸載後不同、對照組 Enter 沒落到開啟者)必紅;
//       修前的建置(0.1.0-beta.162 起點 5e708177 的原始碼,`--static-dir` 指過去)上本閘實跑 exit 1,OX / CX 各紅 4 條:
//       Esc 後焦點還在淡出中的「複製連結」、立刻按 Enter 執行了它(toast「已複製連結」)—— ⋯ 與 ContextMenu 自己的選單兩份都中;
//       Z3 另以現行 file-item.tsx 改回 0.1.0-beta.158 的寫法(拿掉 style 解構、style 只寫自己的)必紅兩處、現行檔 0 筆;
//       修前的建置(94439a2f 以前)FP 必紅 —— 列左右留白 0;--control 在真建置上把錨點釘到 (0,0) → P / K 必紅;24a0b4ff 的建置 TS 必紅;
//       修前的建置(a715c2b9、0.1.0-beta.160 都是)B 必紅 —— 定位後放開就中,升版只是讓「按下立刻放開」也落在定位後;
//       修前的建置(a6bb9dc2,`--static-dir` 指過去)AM 必紅 6 條:分頁、浮動鈕(視窗變矮、拉大各一條)、檔案列鍵盤的選單都留在原位,分頁、檔案列推出畫面後選單還看得到;少了「露出來的變多」那一個觀察的建置(617524e8)AP 必紅:選單差 8px;修前的建置(2c9adbfb)KE 必紅 2 條:選單離邊 3px、列往左捲出 100px 時選單看不到;
//       現況與 --selftest 兩面由夜間分道跑(scripts/lib/gate-selftest-meta.mjs)。
//   綠: 現行建置必綠;每個情境重開 story、先等元素本身(openStory waitFor)與選單 data-state=open 再量,長按等 800ms(> 700ms 門檻)後才判,
//       量的是 getBoundingClientRect 的像素與 activeElement,重跑結果相同;等不到元素 = 儀器失效(exit 1),不算通過。

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import ts from 'typescript'
import { maskComments } from '../../lib/source-comments.mjs'

const ROOT = process.cwd()
const SELFTEST = process.argv.includes('--selftest')
const CONTROL = process.argv.includes('--control')

// ── 靜態:onContextMenu 只住 components/ContextMenu/ ──
const SRC = 'packages/design-system/src'
const OWN = `${SRC}/components/ContextMenu/`
function* walk(dir) {
  for (const name of readdirSync(dir).sort()) {
    if (name === 'node_modules' || name === 'dist') continue
    const full = join(dir, name)
    if (statSync(full).isDirectory()) yield* walk(full)
    else if (/\.(tsx|ts)$/.test(name)) yield full
  }
}
/** @returns {string[]} 不在 ContextMenu 裡、卻自己接 onContextMenu 的 檔:行 */
export function strayContextMenuHandlers(files) {
  const out = []
  for (const { path, text } of files) {
    if (path.startsWith(OWN)) continue
    text.split('\n').forEach((line, i) => { if (/\bonContextMenu\s*=\s*\{/.test(line)) out.push(`${path}:${i + 1}`) })
  }
  return out
}
/** @returns {boolean} ContextMenuTrigger 的 JSX 有沒有寫 data-state / data-disabled(會蓋掉 asChild 子元素自己的狀態) */
export function triggerWritesChildState(text) {
  const a = text.indexOf('const ContextMenuTrigger')
  const b = text.indexOf('ContextMenuTrigger.displayName')
  if (a < 0 || b < 0) return true // 找不到 = 量不到,當紅
  return /\bdata-(state|disabled)\s*=/.test(maskComments(text, { kind: 'tsx' }).slice(a, b))
}
const STATEFUL_TRIGGER = '(?:DropdownMenuTrigger|PopoverTrigger|DialogTrigger|HoverCardTrigger|SheetTrigger|CollapsibleTrigger|AccordionTrigger|[A-Za-z]+Primitive\\.Trigger)'
/** @returns {string[]} TooltipTrigger asChild 直接包另一個會寫 data-state 的觸發層的 檔:行 */
export function stackedTooltipOutside(files) {
  const re = new RegExp(`<TooltipTrigger\\s+asChild\\s*>\\s*(?:\\{\\/\\*[\\s\\S]*?\\*\\/\\}\\s*)*<${STATEFUL_TRIGGER}\\b`, 'g')
  const out = []
  for (const { path, text } of files) {
    let mm
    re.lastIndex = 0
    while ((mm = re.exec(text))) out.push(`${path}:${text.slice(0, mm.index).split('\n').length}`)
  }
  return out
}
// ── Z3:元件自己的 style × 展開進來的外面參數 ──
const unwrapExpr = (e) => {
  while (e && (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isNonNullExpression(e) || ts.isTypeAssertionExpression(e) || (ts.isSatisfiesExpression && ts.isSatisfiesExpression(e)))) e = e.expression
  return e
}
const isFn = (n) => ts.isArrowFunction(n) || ts.isFunctionExpression(n) || ts.isFunctionDeclaration(n)
const bindsStyle = (sf, pattern) => pattern.elements.some((el) => !el.dotDotDotToken && (el.propertyName ?? el.name).getText(sf) === 'style')
const restNamed = (pattern, name) => pattern.elements.find((el) => el.dotDotDotToken && ts.isIdentifier(el.name) && el.name.text === name)
/**
 * 名字 `name`(在 `from` 這個位置用到的)是不是「還帶著外面 style 的元件參數」:
 * 函式參數本身(整包 props)/ 參數解構的剩餘、解構時沒拆出 style / 本體裡 `const { …, ...x } = 上面兩種`(沒拆 style)/
 * `const x = { ...上面幾種, … }`。其餘(helper 回傳的屬性物件、hook 結果)不判 —— 那些是元件自己的東西。
 */
function carriesOuterStyle(sf, from, name, depth = 0) {
  if (depth > 4) return false
  for (let fn = from.parent; fn; fn = fn.parent) {
    if (!isFn(fn)) continue
    let hit
    const look = (m) => {
      if (hit !== undefined || (m !== fn && isFn(m))) return
      if (ts.isVariableDeclaration(m)) {
        const init = unwrapExpr(m.initializer)
        if (ts.isObjectBindingPattern(m.name) && restNamed(m.name, name)) {
          hit = !bindsStyle(sf, m.name) && !!init && ts.isIdentifier(init) && carriesOuterStyle(sf, m, init.text, depth + 1)
          return
        }
        if (ts.isIdentifier(m.name) && m.name.text === name) {
          if (init && ts.isIdentifier(init)) hit = carriesOuterStyle(sf, m, init.text, depth + 1)
          else hit = !!init && ts.isObjectLiteralExpression(init) && init.properties.some((pr) => {
            const x = ts.isSpreadAssignment(pr) ? unwrapExpr(pr.expression) : null
            return !!x && ts.isIdentifier(x) && carriesOuterStyle(sf, m, x.text, depth + 1)
          })
          return
        }
      }
      ts.forEachChild(m, look)
    }
    if (fn.body) ts.forEachChild(fn.body, look)
    if (hit !== undefined) return hit
    for (const p of fn.parameters) {
      if (ts.isIdentifier(p.name) && p.name.text === name) return true
      if (ts.isObjectBindingPattern(p.name) && restNamed(p.name, name)) return !bindsStyle(sf, p.name)
    }
  }
  return false
}
/** style 屬性的值裡有沒有讀 `<name>.style`(含 `name?.style`、`(name as …).style`) */
function readsStyleOf(attr, name) {
  let hit = false
  const v = (n) => {
    if (hit) return
    if (ts.isPropertyAccessExpression(n) && n.name.text === 'style') {
      const o = unwrapExpr(n.expression)
      if (ts.isIdentifier(o) && o.text === name) { hit = true; return }
    }
    ts.forEachChild(n, v)
  }
  v(attr)
  return hit
}
/** @returns {string[]} 元素自己寫了 style、又展開帶著外面 style 的參數卻沒合併的 檔:行(行 = style 屬性那一行) */
export function ownStyleDroppedByProps(files) {
  const out = []
  for (const { path, text } of files) {
    if (!path.endsWith('.tsx') || !text.includes('style=')) continue
    const sf = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const visit = (node) => {
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        const attrs = node.attributes.properties
        const si = attrs.findIndex((a) => ts.isJsxAttribute(a) && a.name.getText(sf) === 'style')
        if (si >= 0) {
          const line = sf.getLineAndCharacterOfPosition(attrs[si].getStart(sf)).line + 1
          attrs.forEach((a, i) => {
            if (!ts.isJsxSpreadAttribute(a)) return
            const x = unwrapExpr(a.expression)
            if (!ts.isIdentifier(x) || !carriesOuterStyle(sf, node, x.text)) return
            if (i > si) out.push(`${path}:${line}({...${x.text}} 展開在 style 之後 → 外面的 style 整個取代元件自己的)`)
            else if (!readsStyleOf(attrs[si], x.text)) out.push(`${path}:${line}({...${x.text}} 展開在 style 之前,style 沒讀 ${x.text}.style → 外面的 style 被丟掉)`)
          })
        }
      }
      ts.forEachChild(node, visit)
    }
    visit(sf)
  }
  return out
}
function scanSource(root = ROOT) {
  const files = []
  for (const full of walk(join(root, SRC))) files.push({ path: relative(root, full).split('\\').join('/'), text: readFileSync(full, 'utf8') })
  const own = files.find((f) => f.path === `${OWN}context-menu.tsx`)
  const styleDropped = ownStyleDroppedByProps(files)
  if (!files.some((f) => f.path.endsWith('.tsx'))) styleDropped.push('Z3 儀器失效:掃到 0 支 .tsx')
  return { strays: strayContextMenuHandlers(files), triggerState: own ? triggerWritesChildState(own.text) : true, stacked: stackedTooltipOutside(files), styleDropped }
}

// ── 判定(純函式)──
/** --control 模式不量 B / BD(錨點釘在 (0,0),選單不在指標旁)的標記;主模式不會出現 */
export const NOT_MEASURED = 'not-measured-in-control'
/** SM 量的格子:哪一種列 × 怎麼按 */
const IN_MENU_CELLS = ['檔案列 右鍵', '檔案列 Shift+F10', '檔案列 長按', '表格列 長按', '分頁 右鍵', '側欄列 右鍵']
const near = (a, b, tol) => typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= tol
/** @returns {string[]} 不符的那幾條 */
export function judge(m) {
  const bad = []
  const { point: p, esc: e, key: k, tab: t, scroll: s, touch: l, table: h, strays, tabStates: ts, visible: v, triggerState, stacked } = m
  const TABS_OK = 'active,inactive,inactive'
  if (ts?.before !== TABS_OK) bad.push(`TS 分頁的 data-state(右鍵前)「${ts?.before}」≠「${TABS_OK}」(選中記號被觸發層蓋掉)`)
  if (ts?.during !== TABS_OK) bad.push(`TS 分頁的 data-state(右鍵第二顆、選單開著)「${ts?.during}」≠「${TABS_OK}」`)
  if (v?.files !== 3) bad.push(`V 檔案清單應有 3 個看得見的 ⋯(aria-haspopup=menu),量到 ${v?.files}`)
  if (v?.orders !== 4) bad.push(`V 表格應有 4 個看得見的 ⋯,量到 ${v?.orders}`)
  if (v?.views !== 3) bad.push(`V 分頁應有 3 個看得見的 ⋯(inlineAction),量到 ${v?.views}`)
  if (!v?.sameItems) bad.push(`V 表格第三列 ⋯ 的選單項目「${v?.kebabItems}」≠ 右鍵選單「${v?.contextItems}」`)
  for (const name of ['分頁', '側欄列']) {
    const c = m.outside?.[name]
    if (c === NOT_MEASURED) continue // --control:錨點釘在 (0,0),這一格不量
    if (!c?.dots) { bad.push(`SX 儀器失效:找不到${name}的 ⋯`); continue }
    if (!c.open) { bad.push(`SX ${name}的 ⋯ 上按右鍵沒有開${name}的右鍵選單(瀏覽器自己的選單${c.prevented ? '被擋' : '會跳出來'})`); continue }
    if (!c.prevented) bad.push(`SX ${name}的 ⋯ 上按右鍵,瀏覽器自己的 contextmenu 沒被擋`)
    if (c.menus !== 1 || c.ownOpen) bad.push(`SX ${name}的 ⋯ 上按右鍵,開著 ${c.menus} 份選單、⋯ 自己的選單${c.ownOpen ? '也開了' : '沒開'}(應:只有右鍵選單一份)`)
    if (!near(c.left, c.wantLeft, 1.5) || !near(c.top, c.wantTop, 1.5)) bad.push(`SX ${name}的 ⋯ 上按右鍵,選單在 ${c.left}, ${c.top} ≠ 按在${name}上的位置 ${c.wantLeft}, ${c.wantTop}`)
    if (c.focus !== c.dots) bad.push(`SX ${name}的 ⋯ 上按右鍵再按 Esc → 焦點「${c.focus}」≠ 那顆 ⋯「${c.dots}」`)
  }
  if (m.outside?.分頁 !== NOT_MEASURED) {
    if (m.outside?.分頁?.selected !== TABS_OK) bad.push(`SX 在分頁的 ⋯ 上按右鍵,選中的分頁變了「${m.outside?.分頁?.selected}」≠「${TABS_OK}」`)
  }
  if (m.inMenu !== NOT_MEASURED) {
    for (const cell of IN_MENU_CELLS) {
      const o = m.inMenu?.[cell]
      if (!o?.opened) bad.push(`SM 儀器失效:${cell} —— 打不開 ⋯ 自己的選單`)
      else if (!o.kept || o.bodyOpens !== 0) bad.push(`SM ${cell}:按在 ⋯ 自己的選單的項目上,被當成按在背後那一列(那份選單${o.kept ? '還開著' : '收掉了'}、背後的右鍵選單開過 ${o.bodyOpens} 次;應:還開著、0 次)`)
    }
  }
  if (triggerState) bad.push('Z1 ContextMenuTrigger 寫了 data-state / data-disabled(會蓋掉 asChild 子元素自己的狀態)')
  if (stacked?.length) bad.push(`Z2 TooltipTrigger 在外側包另一個觸發層(內層的 open 被蓋):${stacked.join(', ')}`)
  if (!Array.isArray(m.styleDropped)) bad.push('Z3 儀器失效:沒有掃描結果')
  else if (m.styleDropped.length) bad.push(`Z3 元件自己的 style 跟外面傳進來的沒合併(改成解構出 style 再合併,或把 style 放在展開之後並讀 <參數>.style):${m.styleDropped.join(', ')}`)
  const fp = m.filePad
  if (!fp?.own?.length || fp.list?.length !== 3) bad.push(`FP 儀器失效:量不到檔案列文字左緣(右鍵範例 ${fp?.list?.length ?? 0} 列、FileItem「已上傳」文件區 ${fp?.own?.length ?? 0} 列)`)
  else {
    const ref = fp.own[0]
    if (fp.own.some((v) => !near(v, ref, 0.5))) bad.push(`FP FileItem「已上傳」文件區各列的文字左緣距離不一致:${fp.own.join(' / ')}`)
    if (fp.list.some((v) => !near(v, ref, 0.5))) bad.push(`FP 右鍵範例檔案列的檔名離列左緣 ${fp.list.join(' / ')}px ≠ FileItem 自己範例的 ${ref}px(包在 ContextMenuTrigger asChild 裡,列自己的左右內距被蓋掉)`)
  }
  if (m.relay?.emptyLanded !== m.relay?.emptyExpected) bad.push(`R2 一路刪到清空 → 焦點「${m.relay?.emptyLanded}」≠ 退路「${m.relay?.emptyExpected}」(清單容器接不住焦點,沒給退路會掉到 body)`)
  if (m.relay?.landed !== m.relay?.expected) bad.push(`R 鍵盤從右鍵選單刪掉第二個檔案 → 焦點「${m.relay?.landed}」≠ 下一列的 ⋯「${m.relay?.expected}」(移除接力,不掉到 body)`)
  if (!p?.open) bad.push('P 右鍵沒有打開選單')
  else {
    if (!p.prevented) bad.push('P 瀏覽器自己的 contextmenu 沒被擋(defaultPrevented=false)')
    if (!near(p.menuLeft, p.x + 2, 1.5)) bad.push(`P 選單左緣 ${p.menuLeft} ≠ 指標 x ${p.x} + 2`)
    if (!near(p.menuTop, p.y, 1.5)) bad.push(`P 選單上緣 ${p.menuTop} ≠ 指標 y ${p.y}`)
    if (!p.dropdownSurface) bad.push('P 選單內容不是 DropdownMenuContent(缺 data-radix-menu-content / bg-surface-raised)')
    if (p.items !== 4) bad.push(`P 選單應有 4 個 menuitem,量到 ${p.items}`)
    if (!p.landing) bad.push('P 儀器失效:量不到打開後的焦點落點')
    else if (!p.landing.onMenu || p.landing.highlighted !== 0) bad.push(`P 右鍵打開後焦點${p.landing.onMenu ? '在選單本身' : '不在選單本身'}、反白 ${p.landing.highlighted} 項(應:選單本身、0 項 —— 指標打開不畫游標)`)
  }
  const o = m.kebab
  if (!o?.pointer?.open) bad.push('O 滑鼠點第二列的 ⋯ 沒有打開選單')
  else if (!o.pointer.onMenu || o.pointer.highlighted !== 0) bad.push(`O 滑鼠點 ⋯ 打開後焦點${o.pointer.onMenu ? '在選單本身' : '不在選單本身'}、反白 ${o.pointer.highlighted} 項(應:選單本身、0 項)`)
  if (o?.key && !o.key.gone) bad.push('O 按 Esc 後 3 秒內選單沒卸載 —— 量不到「鍵盤重新打開」的落點(儀器失效,不是落點裁決)')
  else if (!o?.key?.open) bad.push('O 焦點在 ⋯ 按 Enter 沒有打開選單')
  else if (!o.key.firstItemFocused || o.key.highlighted !== 1) bad.push(`O 焦點在 ⋯ 按 Enter 打開後焦點${o.key.firstItemFocused ? '在' : '不在'}第一項、反白 ${o.key.highlighted} 項(應:第一項、1 項)`)
  // OX:收起動畫中,只用鍵盤(BL-415;keyboard-model-canonical.md「什麼時候還:關閉的那一刻,不等收起動畫」)
  const x = o?.exit
  if (!x) bad.push('OX 儀器失效:沒量收起動畫中的鍵盤')
  else if (!x.control) bad.push('OX 儀器失效:選單開著按 Enter 沒記到 toast —— 記錄器看不到 toast,「沒有 toast」不是證據')
  else {
    for (const [tag, r] of [['Enter', x.enter], ['Tab', x.tab]]) {
      if (r?.mountedAtEsc !== 1) bad.push(`OX 儀器失效:Esc 後量的那一刻選單掛著 ${r?.mountedAtEsc} 份(應 1 份、正在收起)—— 量不到收起動畫中立刻按 ${tag}`)
      else if (r.focusAtEsc !== x.expected) bad.push(`OX Esc 後(收起動畫中)焦點「${r.focusAtEsc}」≠ ⋯「${x.expected}」—— 關閉的那一刻就該還(按 ${tag} 前量)`)
      if (r?.toasts?.length) bad.push(`OX Esc 後立刻按 ${tag},執行了剛關掉的選單裡的「${r.toasts.join('/')}」(BL-415)`)
    }
    if (x.afterGoneEnter?.toasts?.length) bad.push(`OX 對照組:等卸載後按 Enter 也執行了「${x.afterGoneEnter.toasts.join('/')}」`)
    if (!x.afterGoneEnter?.reopened || !x.afterGoneEnter.onFirst) bad.push('OX 對照組:等卸載後按 Enter 沒有重新打開並落第一項')
    else if (!x.enter?.reopened || !x.enter.onFirst) bad.push(`OX Esc 後立刻按 Enter ${x.enter?.reopened ? '重新打開但沒落第一項(沿用了上次反白的那一項)' : '沒有重新打開選單'}(應同等卸載後按:重新打開、落第一項)`)
    if (!x.afterGoneTab?.landed || x.afterGoneTab.landed === 'BODY') bad.push(`OX 對照組:等卸載後按 Tab 落點「${x.afterGoneTab?.landed}」(量不到下一站)`)
    else if (x.tab?.landed !== x.afterGoneTab.landed) bad.push(`OX Esc 後立刻按 Tab 落點「${x.tab?.landed}」≠ 等卸載後按 Tab 的「${x.afterGoneTab.landed}」`)
  }
  // CX:ContextMenu 自己的選單(Shift+F10 打開,開啟者 = 當下的焦點元素)收起動畫中,只用鍵盤(BL-415「ContextMenu 同一套要一起量」)。
  // 開啟者自己按 Enter 也會出 toast,所以 Enter 判「跟等卸載後按的結果相同」+「沒出現選單項的那一則」;Tab 不該執行任何東西
  const c = m.ctxExit
  if (!c) bad.push('CX 儀器失效:沒量 ContextMenu 自己的選單收起動畫中的鍵盤')
  else if (!c.itemToast) bad.push('CX 儀器失效:選單開著按 Enter 沒記到選單項的 toast —— 記錄器看不到 toast,「沒有誤執行」不是證據')
  else {
    for (const [tag, r] of [['Enter', c.enter], ['Tab', c.tab]]) {
      if (r?.mountedAtEsc !== 1) bad.push(`CX 儀器失效:Esc 後量的那一刻選單掛著 ${r?.mountedAtEsc} 份(應 1 份、正在收起)—— 量不到收起動畫中立刻按 ${tag}`)
      else if (r.focusAtEsc !== c.expected) bad.push(`CX Esc 後(收起動畫中)焦點「${r.focusAtEsc}」≠ 開啟者「${c.expected}」—— 關閉的那一刻就該還(按 ${tag} 前量)`)
      if (r?.toasts?.includes(c.itemToast)) bad.push(`CX Esc 後立刻按 ${tag},執行了剛關掉的 ContextMenu 選單裡的「${c.itemToast}」(BL-415)`)
    }
    const g = c.afterGoneEnter
    if (!g?.toasts?.length || g.toasts.includes(c.itemToast)) bad.push(`CX 對照組:等卸載後在開啟者上按 Enter 應執行開啟者自己的動作,量到「${g?.toasts?.join('/') ?? '—'}」`)
    else if ((c.enter?.toasts ?? []).join('/') !== g.toasts.join('/')) bad.push(`CX Esc 後立刻按 Enter 的結果「${(c.enter?.toasts ?? []).join('/') || '沒有反應'}」≠ 等卸載後按的「${g.toasts.join('/')}」`)
    if (c.tab?.toasts?.length) bad.push(`CX Esc 後立刻按 Tab 執行了「${c.tab.toasts.join('/')}」`)
    if (!c.afterGoneTab?.landed || c.afterGoneTab.landed === 'BODY') bad.push(`CX 對照組:等卸載後按 Tab 落點「${c.afterGoneTab?.landed}」(量不到下一站)`)
    else if (c.tab?.landed !== c.afterGoneTab.landed) bad.push(`CX Esc 後立刻按 Tab 落點「${c.tab?.landed}」≠ 等卸載後按 Tab 的「${c.afterGoneTab.landed}」`)
  }
  if (e?.open !== false) bad.push('E 按 Esc 後選單沒關')
  else if (e.focus !== e.expected) bad.push(`E 按 Esc 後焦點「${e.focus}」≠ 開啟者「${e.expected}」`)
  if (!k?.open) bad.push('K Shift+F10 沒有打開選單')
  else {
    if (!k.firstItemFocused) bad.push(`K Shift+F10 打開後焦點不在第一項(在「${k.focus}」)`)
    if (k.highlighted !== 1 || k.onMenu !== false) bad.push(`K 儀器對照:鍵盤打開量到反白 ${k.highlighted} 項、焦點${k.onMenu ? '在' : '不在'}選單本身(應 1 項、不在)—— 探針看不到反白,P / O 的「反白 0 項」就不是證據`)
    if (!near(k.menuTop, k.btnBottom + 8, 1.5)) bad.push(`K 選單上緣 ${k.menuTop} ≠ 焦點元素底 ${k.btnBottom} + 8`)
    if (!near(k.menuLeft, k.btnLeft, 1.5)) bad.push(`K 選單左緣 ${k.menuLeft} ≠ 焦點元素左緣 ${k.btnLeft}`)
  }
  if (m.partial !== NOT_MEASURED) {
    const { from, to, menuFrom, menu, shown } = m.partial ?? {}
    if (!from || !to || !menuFrom || !menu) bad.push('AP 儀器失效:沒有量到前後的位置')
    else if (!near(shown, 12, 1) || !near(to.top - from.top, -8, 1)) bad.push(`AP 儀器失效:打開時那一列露出 ${shown}px(應 12)、最後移了 ${to.top - from.top}px(應 -8 = 捲 16 再推 8)`)
    else if (!near(menu.top - to.bottom, menuFrom.top - from.bottom, 1.5)) bad.push(`AP 只露一部分時先捲再推:選單離那一列 ${menuFrom.top - from.bottom}px → ${menu.top - to.bottom}px,應不變`)
  }
  if (m.keyEdge !== NOT_MEASURED) for (const [name, left] of [['貼邊', 2], ['捲出', -100]]) {
    const { btn, menu, hit } = m.keyEdge?.[name] ?? {}
    if (!menu || !near(btn?.left, left, 0.5) || !(btn.width > 200)) { bad.push(`KE 儀器失效:焦點元素左緣沒有停在 ${left}px、不夠寬,或選單沒開`); continue }
    if (hit !== true) bad.push(`KE ${name}:選單開著但看不到或點不到(焦點元素左緣 ${left}px,露著 ${left + btn.width}px)`)
    else if (!near(menu.left, 8, 1)) bad.push(`KE ${name}:選單離視窗左緣 ${menu.left}px,應推回 8px`)
    if (!near(menu.width, 180, 1)) bad.push(`KE ${name}:選單寬 ${menu.width},應是 180(焦點元素寬 ${btn.width},不該跟著變寬)`)
  }
  for (const [name, a] of Object.entries(m.anchorTrigger ?? {})) {
    if (a === NOT_MEASURED) continue // --control:錨點釘在 (0,0),這一格不量
    const { trigger, pointer, keyboard } = a ?? {}
    if (!trigger || !pointer || !keyboard) { bad.push(`A 儀器失效:${name} 沒有量到選單位置(觸發區 ${!!trigger} / 右鍵 ${!!pointer} / 鍵盤 ${!!keyboard})`); continue }
    for (const [how, menu] of [['右鍵', pointer], ['Shift+F10', keyboard]]) {
      if (a.side === 'top' ? !near(menu.bottom, trigger.top - 8, 1.5) : !near(menu.top, trigger.bottom + 8, 1.5)) bad.push(`A ${name} ${how}:選單沒有貼著觸發區${a.side === 'top' ? '上' : '下'}方 8px(選單 ${menu.top}–${menu.bottom},觸發區 ${trigger.top}–${trigger.bottom})`)
      if (!near(menu[a.edge], trigger[a.edge], 1.5)) bad.push(`A ${name} ${how}:選單${a.edge === 'left' ? '左' : '右'}緣 ${menu[a.edge]} ≠ 觸發區 ${trigger[a.edge]}`)
    }
  }
  if (!m.anchorTrigger) bad.push('A 儀器失效:沒量 anchor="trigger"')
  if (m.anchorMoved !== NOT_MEASURED) for (const name of ['分頁', '浮動鈕', '浮動鈕視窗拉大', '檔案列鍵盤', '檔案列右鍵']) {
    const { from, to, menuFrom, menu, side, edge, offscreen } = m.anchorMoved?.[name] ?? {}
    if (!from || !to || !menuFrom || !menu) { bad.push(`AM 儀器失效:${name} 沒有量到推走前後的位置`); continue }
    if (Math.abs(to.top - from.top) < 40) bad.push(`AM 儀器失效:${name} 沒有被推走(${from.top} → ${to.top})`)
    else if (!side) { if (!near(menu.top, menuFrom.top, 1.5) || !near(menu.left, menuFrom.left, 1.5)) bad.push(`AM ${name}(開在指標旁):選單應停在原位,卻從 ${menuFrom.top} 跑到 ${menu.top}`) }
    else if (!near(side === 'top' ? to.top - menu.bottom : menu.top - to.bottom, 8, 1.5) || !near(menu[edge], to[edge], 1.5)) bad.push(`AM ${name}:開著時觸發區被推走(${from.top}–${from.bottom} → ${to.top}–${to.bottom}),選單沒跟(在 ${menu.top}–${menu.bottom})`)
    if (side === 'bottom' && offscreen !== 'hidden') bad.push(`AM ${name}:觸發區被推出畫面後選單還看得到`)
  }
  if (t?.open !== false) bad.push('T 按 Tab 後選單沒關')
  else if (t.landed !== t.expected) bad.push(`T 按 Tab 後焦點「${t.landed}」≠ 關著時在開啟者上按 Tab 的落點「${t.expected}」`)
  if (!s?.openBefore) bad.push('S 前提:右鍵沒打開選單')
  else if (s.openAfter) bad.push('S 在選單外面滾動後選單沒關')
  if (!l?.openAfterHold) bad.push('L 觸控長按 800ms 沒打開選單')
  if (l?.clickRan) bad.push('L 長按放開後的 click 沒被吞(列的 onClick 跑了)')
  if (l?.openAfterMove) bad.push('L 按下後移動超過拖曳門檻仍然打開')
  const lt = m.realTouch
  if (!lt?.opened) bad.push('LT 真的觸控長按沒打開選單')
  else if (!lt.compat) bad.push('LT 儀器失效:放開後沒看到瀏覽器補的 mousedown(量不到這一題,不放行)')
  else {
    if (!lt.openAfterRelease) bad.push('LT 長按打開後原地放開手指,選單收掉了(應留著)')
    else if (!lt.focusInMenu) bad.push(`LT 放開手指後焦點不在選單裡(在 ${lt.focus})`)
    if (lt.openAfterRelease && !(lt.itemClicked && lt.closedAfterItem)) bad.push(`LT 放開後點第一項:點到 ${lt.itemClicked}、選單收起 ${lt.closedAfterItem}(應都是 true)`)
    if (!lt.closedByOutside) bad.push('LT 長按放開後點外面,選單沒收')
  }
  if (h?.headerOpened !== false) bad.push('H 表頭右鍵(產品 preventDefault)仍打開選單')
  if (h?.rowLabel !== '訂單 #1044') bad.push(`H 右鍵第三列後選單標題「${h?.rowLabel}」≠「訂單 #1044」`)
  if (strays?.length) bad.push(`Z 自組右鍵選單(onContextMenu 不在 components/ContextMenu/):${strays.join(', ')}`)
  const { release: b, dragSelect: d } = m
  if (b === NOT_MEASURED && d === NOT_MEASURED) return bad // --control:錨點釘在 (0,0),選單不在指標旁,B / BD 不量
  if (!b?.opened) bad.push('B 儀器失效:離視窗底 40px 按住右鍵,選單沒有打開並定位(量不到這一題,不放行)')
  else if (!b.under) bad.push('B 儀器失效:放開前指標底下不是選單項目(這一題量的是「項目在指標底下時放開」)')
  else {
    if (b.itemClicks?.length) bad.push(`B 打開選單的那一下放開,選了「${b.itemClicks.join('/')}」(指標底下是「${b.under}」;context-menu.spec.md「邊界案例」打開選單的那一下放開,不選項目)`)
    if (!b.openAfter) bad.push('B 打開選單的那一下放開後選單收起了(應留著)')
    if (b.rowsAfter !== b.rowsBefore) bad.push(`B 放開後檔案列 ${b.rowsBefore} → ${b.rowsAfter}(項目的動作執行了)`)
    if (b.openAfter && b.nextClick !== true) bad.push('B 放開後選單留著,但接著左鍵點「複製連結」沒有選(攔截沒有在那一下放開後拆掉)')
  }
  if (!d?.opened) bad.push('BD 儀器失效:按住右鍵沒有打開選單')
  else if (!(d.distance >= d.threshold)) bad.push(`BD 儀器失效:拖到的項目離按下點 ${d.distance}px,不到拖曳門檻 ${d.threshold}px(量不到「拖過門檻」)`)
  else if (!d.selected) bad.push('BD 按住右鍵拖到「複製連結」再放開沒有選(按住拖選被擋了)')
  return bad
}

const GOOD = {
  point: { open: true, prevented: true, x: 300, y: 120, menuLeft: 302, menuTop: 120, dropdownSurface: true, items: 4, landing: { onMenu: true, highlighted: 0 } },
  kebab: {
    pointer: { open: true, onMenu: true, highlighted: 0 }, key: { gone: true, open: true, firstItemFocused: true, highlighted: 1 },
    exit: {
      control: true, expected: '檔案 的更多動作',
      enter: { mountedAtEsc: 1, focusAtEsc: '檔案 的更多動作', toasts: [], reopened: true, onFirst: true },
      afterGoneEnter: { toasts: [], reopened: true, onFirst: true },
      tab: { mountedAtEsc: 1, focusAtEsc: '檔案 的更多動作', toasts: [], landed: 'BUTTON:開啟 下一個檔案' },
      afterGoneTab: { landed: 'BUTTON:開啟 下一個檔案' },
    },
  },
  ctxExit: {
    itemToast: '已複製連結', expected: '開啟 品牌識別規範 v2.fig',
    enter: { mountedAtEsc: 1, focusAtEsc: '開啟 品牌識別規範 v2.fig', toasts: ['開啟「品牌識別規範 v2.fig」'] },
    afterGoneEnter: { toasts: ['開啟「品牌識別規範 v2.fig」'] },
    tab: { mountedAtEsc: 1, focusAtEsc: '開啟 品牌識別規範 v2.fig', toasts: [], landed: 'BUTTON:品牌識別規範 v2.fig 的更多動作' },
    afterGoneTab: { toasts: [], landed: 'BUTTON:品牌識別規範 v2.fig 的更多動作' },
  },
  esc: { open: false, focus: '清單', expected: '清單' },
  key: { open: true, firstItemFocused: true, focus: '開啟', menuTop: 168, btnBottom: 160, menuLeft: 40, btnLeft: 40, highlighted: 1, onMenu: false },
  anchorTrigger: {
    分頁: { side: 'bottom', edge: 'left', trigger: { left: 80, right: 140, top: 10, bottom: 42 }, pointer: { left: 80, right: 240, top: 50, bottom: 180 }, keyboard: { left: 80, right: 240, top: 50, bottom: 180 } },
    浮動鈕: { side: 'top', edge: 'right', trigger: { left: 1200, right: 1240, top: 700, bottom: 740 }, pointer: { left: 1080, right: 1240, top: 640, bottom: 692 }, keyboard: { left: 1080, right: 1240, top: 640, bottom: 692 } },
  },
  partial: { shown: 12, from: { top: 94, bottom: 128 }, to: { top: 86, bottom: 120 }, menuFrom: { top: 136, bottom: 299 }, menu: { top: 128, bottom: 291 } },
  keyEdge: { 貼邊: { btn: { left: 2, width: 448 }, menu: { left: 8, width: 180 }, hit: true }, 捲出: { btn: { left: -100, width: 448 }, menu: { left: 8, width: 180 }, hit: true } },
  anchorMoved: {
    分頁: { side: 'bottom', edge: 'left', from: { left: 80, right: 140, top: 10, bottom: 42 }, to: { left: 80, right: 140, top: 60, bottom: 92 }, menuFrom: { left: 80, right: 240, top: 50, bottom: 180 }, menu: { left: 80, right: 240, top: 100, bottom: 230 }, offscreen: 'hidden' },
    浮動鈕: { side: 'top', edge: 'right', from: { left: 1200, right: 1240, top: 700, bottom: 740 }, to: { left: 1200, right: 1240, top: 640, bottom: 680 }, menuFrom: { left: 1080, right: 1240, top: 640, bottom: 692 }, menu: { left: 1080, right: 1240, top: 580, bottom: 632 } },
    浮動鈕視窗拉大: { side: 'top', edge: 'right', from: { left: 1200, right: 1240, top: 640, bottom: 680 }, to: { left: 1200, right: 1240, top: 760, bottom: 800 }, menuFrom: { left: 1080, right: 1240, top: 580, bottom: 632 }, menu: { left: 1080, right: 1240, top: 700, bottom: 752 } },
    檔案列鍵盤: { side: 'bottom', edge: 'left', from: { left: 24, right: 500, top: 80, bottom: 112 }, to: { left: 24, right: 500, top: 130, bottom: 162 }, menuFrom: { left: 24, right: 204, top: 120, bottom: 283 }, menu: { left: 24, right: 204, top: 170, bottom: 333 }, offscreen: 'hidden' },
    檔案列右鍵: { from: { left: 24, right: 500, top: 80, bottom: 112 }, to: { left: 24, right: 500, top: 130, bottom: 162 }, menuFrom: { left: 302, right: 462, top: 96, bottom: 256 }, menu: { left: 302, right: 462, top: 96, bottom: 256 } },
  },
  tab: { open: false, landed: 'BUTTON:開啟 客戶訪談逐字稿.docx', expected: 'BUTTON:開啟 客戶訪談逐字稿.docx' },
  scroll: { openBefore: true, openAfter: false },
  touch: { openAfterHold: true, clickRan: false, openAfterMove: false },
  realTouch: { opened: true, compat: true, openAfterRelease: true, focusInMenu: true, focus: '看板', itemClicked: true, closedAfterItem: true, closedByOutside: true },
  table: { headerOpened: false, rowLabel: '訂單 #1044' },
  strays: [],
  tabStates: { before: 'active,inactive,inactive', during: 'active,inactive,inactive' },
  visible: { files: 3, orders: 4, views: 3, sameItems: true, kebabItems: 'a', contextItems: 'a' },
  outside: {
    分頁: { dots: '更多', open: true, prevented: true, menus: 1, ownOpen: false, left: 84, top: 56, wantLeft: 84, wantTop: 56, focus: '更多', selected: 'active,inactive,inactive' },
    側欄列: { dots: '更多', open: true, prevented: true, menus: 1, ownOpen: false, left: 222, top: 20, wantLeft: 222, wantTop: 20, focus: '更多' },
  },
  inMenu: Object.fromEntries(IN_MENU_CELLS.map((cell) => [cell, { opened: true, kept: true, bodyOpens: 0 }])),
  triggerState: false,
  stacked: [],
  relay: { landed: '客戶訪談逐字稿.docx 的更多動作', expected: '客戶訪談逐字稿.docx 的更多動作', emptyLanded: '上傳檔案', emptyExpected: '上傳檔案' },
  release: { opened: true, under: '刪除', itemClicks: [], openAfter: true, rowsBefore: 3, rowsAfter: 3, nextClick: true },
  dragSelect: { opened: true, distance: 96, threshold: 8, selected: true },
  styleDropped: [],
  filePad: { list: [36, 36, 36], own: [36, 36] },
}
const TABLE = [
  ['正確形狀', GOOD, true],
  ['開在觸發元素下方而不是指標(自組 DropdownMenu 的樣子)', { ...GOOD, point: { ...GOOD.point, menuLeft: 40, menuTop: 168 } }, false],
  ['瀏覽器自己的選單沒被擋', { ...GOOD, point: { ...GOOD.point, prevented: false } }, false],
  ['選單外觀不是 DropdownMenuContent', { ...GOOD, point: { ...GOOD.point, dropdownSurface: false } }, false],
  ['Esc 後焦點掉到 body', { ...GOOD, esc: { ...GOOD.esc, focus: 'BODY' } }, false],
  ...(() => {
    const sx = (name, patch) => ({ ...GOOD, outside: { ...GOOD.outside, [name]: patch && { ...GOOD.outside[name], ...patch } } })
    return [
      ['分頁的 ⋯ 上按右鍵不開(跳瀏覽器自己的選單)', sx('分頁', { open: false, prevented: false }), false],
      ['側欄列的 ⋯ 上按右鍵不開', sx('側欄列', { open: false, prevented: false }), false],
      ['分頁的 ⋯ 上按右鍵,瀏覽器的選單沒被擋', sx('分頁', { prevented: false }), false],
      ['分頁的 ⋯ 上按右鍵,兩份選單都開', sx('分頁', { menus: 2, ownOpen: true }), false],
      ['分頁的 ⋯ 上按右鍵,選單對齊 ⋯ 不是對齊分頁', sx('分頁', { left: 128 }), false],
      ['側欄列的 ⋯ 上按右鍵,選單開在列的左下', sx('側欄列', { left: 0, top: 40 }), false],
      ['分頁的 ⋯ 上按右鍵,Esc 後焦點不在 ⋯', sx('分頁', { focus: 'BODY' }), false],
      ['分頁的 ⋯ 上按右鍵,選中的分頁換了', sx('分頁', { selected: 'inactive,active,inactive' }), false],
      ['找不到側欄列的 ⋯(儀器失效)', sx('側欄列', null), false],
    ]
  })(),
  ...IN_MENU_CELLS.flatMap((cell) => {
    const sm = (patch) => ({ ...GOOD, inMenu: { ...GOOD.inMenu, [cell]: { ...GOOD.inMenu[cell], ...patch } } })
    return [
      [`SM ${cell}:⋯ 自己的選單收掉了`, sm({ kept: false }), false],
      [`SM ${cell}:背後的右鍵選單開過`, sm({ bodyOpens: 1 }), false],
      [`SM ${cell}:⋯ 自己的選單打不開(儀器失效)`, sm({ opened: false }), false],
    ]
  }),
  ['Shift+F10 開不了', { ...GOOD, key: { ...GOOD.key, open: false } }, false],
  ['右鍵打開就反白第一項(焦點進第一項,BL-386)', { ...GOOD, point: { ...GOOD.point, landing: { onMenu: false, highlighted: 1 } } }, false],
  ['右鍵打開焦點留在原處(沒進選單)', { ...GOOD, point: { ...GOOD.point, landing: { onMenu: false, highlighted: 0 } } }, false],
  ['右鍵打開量不到落點(儀器失效)', { ...GOOD, point: { ...GOOD.point, landing: null } }, false],
  ['分頁右鍵開在指標旁(沒對齊分頁)', { ...GOOD, anchorTrigger: { ...GOOD.anchorTrigger, 分頁: { ...GOOD.anchorTrigger.分頁, pointer: { left: 112, right: 272, top: 26, bottom: 156 } } } }, false],
  ['浮動鈕的選單左緣對齊、沒有右緣對齊', { ...GOOD, anchorTrigger: { ...GOOD.anchorTrigger, 浮動鈕: { ...GOOD.anchorTrigger.浮動鈕, pointer: { left: 1112, right: 1272, top: 640, bottom: 692 } } } }, false],
  ...(() => {
    const am = (name, patch) => ({ ...GOOD, anchorMoved: { ...GOOD.anchorMoved, [name]: patch && { ...GOOD.anchorMoved[name], ...patch } } })
    const M = GOOD.anchorMoved
    return [
      ['AM 分頁被推走,選單留在原位蓋住它(BL-1310 修前的形狀)', am('分頁', { menu: M.分頁.menuFrom }), false],
      ['AM 視窗變矮,浮動鈕上移、選單留在原位', am('浮動鈕', { menu: M.浮動鈕.menuFrom }), false],
      ['AM 視窗拉大,浮動鈕下移、選單留在原位(BL-1334 複查抓到的形狀)', am('浮動鈕視窗拉大', { menu: M.浮動鈕視窗拉大.menuFrom }), false],
      ['AM Shift+F10 開的,焦點元素被推走、選單留在原位', am('檔案列鍵盤', { menu: M.檔案列鍵盤.menuFrom }), false],
      ['AM 觸發區被推出畫面,選單還浮著', am('分頁', { offscreen: 'visible' }), false],
      ['AM 開在指標旁的選單也跟著跑(那一點不該跟)', am('檔案列右鍵', { menu: { left: 302, right: 462, top: 146, bottom: 306 } }), false],
      ['AM 觸發區沒有真的移動(儀器失效)', am('分頁', { to: M.分頁.from, menu: M.分頁.menuFrom }), false],
      ['AM 少量浮動鈕(儀器失效)', am('浮動鈕', undefined), false],
      ['AM 整格沒量(儀器失效)', { ...GOOD, anchorMoved: undefined }, false],
    ]
  })(),
  ['沒量到對齊觸發區(儀器失效)', { ...GOOD, anchorTrigger: { ...GOOD.anchorTrigger, 浮動鈕: null } }, false],
  ['落點探針看不到反白(K 量到 0 項)', { ...GOOD, key: { ...GOOD.key, highlighted: 0 } }, false],
  ['滑鼠點 ⋯ 就反白第一項(APG 範例程式的樣子)', { ...GOOD, kebab: { ...GOOD.kebab, pointer: { open: true, onMenu: false, highlighted: 1 } } }, false],
  ['焦點在 ⋯ 按 Enter 沒落第一項', { ...GOOD, kebab: { ...GOOD.kebab, key: { gone: true, open: true, firstItemFocused: false, highlighted: 0 } } }, false],
  ['Esc 後選單沒卸載就量鍵盤打開(退場中重開,儀器失效)', { ...GOOD, kebab: { ...GOOD.kebab, key: { gone: false, open: true, firstItemFocused: true, highlighted: 1 } } }, false],
  ['⋯ 沒量(儀器失效)', { ...GOOD, kebab: undefined }, false],
  ...(() => {
    const ox = (patch) => ({ ...GOOD, kebab: { ...GOOD.kebab, exit: patch === undefined ? undefined : { ...GOOD.kebab.exit, ...patch } } })
    const X = GOOD.kebab.exit
    return [
      ['Esc 後立刻按 Enter 執行了反白項(BL-415 修前的形狀:焦點還在淡出中的選單項)', ox({ enter: { ...X.enter, focusAtEsc: '複製連結', toasts: ['已複製連結'], reopened: false, onFirst: false } }), false],
      ['收起動畫中焦點沒還到 ⋯(卸載才還)', ox({ enter: { ...X.enter, focusAtEsc: '複製連結' } }), false],
      ['Esc 後立刻按 Tab 執行了項目', ox({ tab: { ...X.tab, toasts: ['已複製連結'] } }), false],
      ['Esc 後立刻按 Tab 落點與等卸載後不同', ox({ tab: { ...X.tab, landed: 'BODY' } }), false],
      ['收起中重開落在上次反白的那一項(沿用同一份內容)', ox({ enter: { ...X.enter, onFirst: false } }), false],
      ['收起中按 Enter 沒重開', ox({ enter: { ...X.enter, reopened: false, onFirst: false } }), false],
      ['Esc 後量的那一刻選單已卸載(量不到收起動畫中,儀器失效)', ox({ enter: { ...X.enter, mountedAtEsc: 0 } }), false],
      ['toast 記錄器看不到 toast(儀器失效)', ox({ control: false }), false],
      ['對照組:等卸載後按 Enter 沒落第一項(儀器 / 落點壞了)', ox({ afterGoneEnter: { ...X.afterGoneEnter, onFirst: false } }), false],
      ['對照組:等卸載後按 Tab 量不到下一站', ox({ afterGoneTab: { landed: 'BODY' } }), false],
      ['收起動畫中的鍵盤沒量(儀器失效)', ox(undefined), false],
    ]
  })(),
  ...(() => {
    const cx = (patch) => ({ ...GOOD, ctxExit: patch === undefined ? undefined : { ...GOOD.ctxExit, ...patch } })
    const C = GOOD.ctxExit
    return [
      ['CX ContextMenu 選單 Esc 後立刻按 Enter 執行了反白項(BL-415 修前的形狀:焦點還在淡出中的「複製連結」)', cx({ enter: { ...C.enter, focusAtEsc: '複製連結', toasts: ['已複製連結'] } }), false],
      ['CX 收起動畫中焦點沒還到開啟者(卸載才還)', cx({ enter: { ...C.enter, focusAtEsc: '複製連結' } }), false],
      ['CX Esc 後立刻按 Enter 沒有反應(與等卸載後執行開啟者的動作不同)', cx({ enter: { ...C.enter, toasts: [] } }), false],
      ['CX Esc 後立刻按 Tab 執行了項目', cx({ tab: { ...C.tab, toasts: ['已複製連結'] } }), false],
      ['CX Esc 後立刻按 Tab 落點與等卸載後不同', cx({ tab: { ...C.tab, landed: 'BODY' } }), false],
      ['CX Esc 後量的那一刻選單已卸載(量不到收起動畫中,儀器失效)', cx({ tab: { ...C.tab, mountedAtEsc: 0 } }), false],
      ['CX toast 記錄器看不到選單項的 toast(儀器失效)', cx({ itemToast: null }), false],
      ['CX 對照組:等卸載後按 Enter 沒執行開啟者的動作(Enter 沒落到開啟者,儀器失效)', cx({ afterGoneEnter: { toasts: [] } }), false],
      ['CX 對照組:等卸載後按 Tab 量不到下一站', cx({ afterGoneTab: { toasts: [], landed: 'BODY' } }), false],
      ['CX ContextMenu 自己的選單收起動畫中的鍵盤沒量(儀器失效)', cx(undefined), false],
    ]
  })(),
  ['AP 只露一部分時先捲再推,選單沒跟上最後那一段(BL-1348 修前的形狀)', { ...GOOD, partial: { ...GOOD.partial, menu: { top: 120, bottom: 283 } } }, false],
  ['AP 那一列整個露著(儀器失效)', { ...GOOD, partial: { ...GOOD.partial, shown: 34 } }, false],
  ['AP 沒量(儀器失效)', { ...GOOD, partial: undefined }, false],
  ...(() => {
    const ke = (name, patch) => ({ ...GOOD, keyEdge: { ...GOOD.keyEdge, [name]: patch && { ...GOOD.keyEdge[name], ...patch } } })
    return [
      ['KE 貼左緣時選單沒推回(BL-1322 修前的形狀)', ke('貼邊', { menu: { left: 3, width: 180 } }), false],
      ['KE 列往左捲出一截,選單看不到(BL-1322 修前的形狀)', ke('捲出', { menu: { left: -99, width: 180 }, hit: false }), false],
      ['KE 選單跟著整列變寬', ke('貼邊', { menu: { left: 8, width: 448 } }), false],
      ['KE 焦點元素沒貼邊(儀器失效)', ke('貼邊', { btn: { left: 16, width: 448 } }), false],
      ['KE 少量一種(儀器失效)', ke('捲出', undefined), false],
      ['KE 整格沒量(儀器失效)', { ...GOOD, keyEdge: undefined }, false],
    ]
  })(),
  ['Shift+F10 開在指標舊位置', { ...GOOD, key: { ...GOOD.key, menuTop: 120, menuLeft: 302 } }, false],
  ['Tab 落點不對', { ...GOOD, tab: { ...GOOD.tab, landed: 'BODY' } }, false],
  ['外面捲動不收', { ...GOOD, scroll: { openBefore: true, openAfter: true } }, false],
  ['長按不開', { ...GOOD, touch: { ...GOOD.touch, openAfterHold: false } }, false],
  ['長按放開的 click 沒吞', { ...GOOD, touch: { ...GOOD.touch, clickRan: true } }, false],
  ['移動後仍開', { ...GOOD, touch: { ...GOOD.touch, openAfterMove: true } }, false],
  ['真的觸控:放開手指選單就收(0.1.0-beta.167 的形狀)', { ...GOOD, realTouch: { ...GOOD.realTouch, openAfterRelease: false, focusInMenu: false } }, false],
  ['真的觸控:選單留著、焦點被搬走', { ...GOOD, realTouch: { ...GOOD.realTouch, focusInMenu: false } }, false],
  ['真的觸控:留著但點不到項目', { ...GOOD, realTouch: { ...GOOD.realTouch, itemClicked: false } }, false],
  ['真的觸控:點外面不收', { ...GOOD, realTouch: { ...GOOD.realTouch, closedByOutside: false } }, false],
  ['真的觸控:沒補 mousedown(儀器失效)', { ...GOOD, realTouch: { ...GOOD.realTouch, compat: false } }, false],
  ['真的觸控:整題沒量', { ...GOOD, realTouch: undefined }, false],
  ['表頭也開', { ...GOOD, table: { ...GOOD.table, headerOpened: true } }, false],
  ['別處自組右鍵選單', { ...GOOD, strays: ['packages/design-system/src/components/X/x.tsx:12'] }, false],
  ['分頁選中記號被觸發層蓋掉(24a0b4ff 的形狀)', { ...GOOD, tabStates: { before: 'closed,closed,closed', during: 'closed,open,closed' } }, false],
  ['表格少了 ⋯(動作只放在右鍵)', { ...GOOD, visible: { ...GOOD.visible, orders: 0 } }, false],
  ['⋯ 與右鍵項目不同', { ...GOOD, visible: { ...GOOD.visible, sameItems: false } }, false],
  ['觸發層寫 data-state', { ...GOOD, triggerState: true }, false],
  ['Tooltip 疊在外側', { ...GOOD, stacked: ['packages/design-system/src/components/X/x.stories.tsx:9'] }, false],
  ['刪除後焦點掉到 body(沒有移除接力)', { ...GOOD, relay: { ...GOOD.relay, landed: 'BODY' } }, false],
  ['刪到清空焦點掉到 body(fallback: null、容器接不住)', { ...GOOD, relay: { ...GOOD.relay, emptyLanded: 'BODY' } }, false],
  ['打開選單的那一下放開選了「刪除」(0.1.0-beta.161 依賴升版回歸的形狀)', { ...GOOD, release: { ...GOOD.release, itemClicks: ['刪除'], openAfter: false, rowsAfter: 2 } }, false],
  ['打開選單的那一下放開,選單收起(沒選但也沒留著)', { ...GOOD, release: { ...GOOD.release, openAfter: false } }, false],
  ['放開前項目不在指標底下(量不到 = 儀器失效,不放行)', { ...GOOD, release: { ...GOOD.release, under: null } }, false],
  ['放開後接著點項目沒選(攔截沒拆)', { ...GOOD, release: { ...GOOD.release, nextClick: false } }, false],
  ['主模式漏量 B / BD(只有一題標成不量)', { ...GOOD, release: NOT_MEASURED }, false],
  ['按住拖選被擋(攔截不看距離)', { ...GOOD, dragSelect: { ...GOOD.dragSelect, selected: false } }, false],
  ['拖的距離不到門檻(量不到「拖過門檻」)', { ...GOOD, dragSelect: { ...GOOD.dragSelect, distance: 5 } }, false],
  ['元件自己的 style 被外面展開的參數蓋掉(Z3)', { ...GOOD, styleDropped: ['packages/design-system/src/components/FileItem/file-item.tsx:495(…)'] }, false], // @cite-fixture 判定表的假資料,不是引用
  ['Z3 沒有掃描結果(儀器失效)', { ...GOOD, styleDropped: undefined }, false],
  ['檔案列左右留白消失(0.1.0-beta.158 的形狀:檔名離列左緣只剩迴紋針 + 間距)', { ...GOOD, filePad: { list: [24, 24, 24], own: [36, 36] } }, false],
  ['量不到 FileItem 自己範例的列(儀器失效)', { ...GOOD, filePad: { list: [36, 36, 36], own: [] } }, false],
  ['右鍵範例少量一列(儀器失效)', { ...GOOD, filePad: { list: [36, 36], own: [36, 36] } }, false],
]
function selftest() {
  let f = 0
  for (const [name, m, want] of TABLE) {
    const pass = judge(m).length === 0
    if (pass !== want) f++
    console.log(`${pass === want ? '✓' : '✗'} selftest「${name}」→ 判${pass ? '綠' : '紅'}(應${want ? '綠' : '紅'})`)
  }
  // 靜態掃描:合成兩支檔,ContextMenu 裡的不算、別處的算
  const strays = strayContextMenuHandlers([
    { path: `${OWN}context-menu.tsx`, text: 'onContextMenu={handle}' },
    { path: `${SRC}/components/AgentPanel/agent-panel-fab.tsx`, text: 'a\n  onContextMenu={(e) => { e.preventDefault() }}' },
  ])
  const ok = strays.length === 1 && strays[0].endsWith('agent-panel-fab.tsx:2')
  if (!ok) f++
  console.log(`${ok ? '✓' : '✗'} selftest「靜態掃描:ContextMenu 以外的 onContextMenu 被指名」→ ${JSON.stringify(strays)}`)
  // Z1:觸發層寫 data-state(24a0b4ff 的寫法)必紅、改掛 data-context-menu-state 綠、註解裡提到不算
  const trigger = (attrs) => `const ContextMenuTrigger = x(() => {\n  // 不寫 data-state\n  return <Comp ref={ref} ${attrs} {...props} />\n})\nContextMenuTrigger.displayName = 'x'`
  // 註解記號在字串裡、違規在後面照抓(BL-817 同族)
  const z1 = triggerWritesChildState(trigger('data-state={s} data-disabled={d}')) && triggerWritesChildState(trigger("data-accept='image/*' data-state={s} /* 說明 */")) && !triggerWritesChildState(trigger('data-context-menu-state={s}'))
  if (!z1) f++
  console.log(`${z1 ? '✓' : '✗'} selftest「Z1 觸發層寫 data-state 紅、改掛 data-context-menu-state 綠」`)
  // Z2:Tooltip 在外側包 DropdownMenuTrigger(中間夾註解)紅、Tooltip 在內側綠
  const stacked = stackedTooltipOutside([
    { path: 'a.tsx', text: '<TooltipTrigger asChild>\n  {/* x */}\n  <DropdownMenuTrigger asChild>\n    <B />' },
    { path: 'b.tsx', text: '<DropdownMenuTrigger asChild>\n  <TooltipTrigger asChild>\n    <B />' },
    { path: 'c.tsx', text: '<TooltipTrigger asChild>\n  <ContextMenuTrigger asChild>' },
  ])
  const z2 = stacked.length === 1 && stacked[0] === 'a.tsx:1'
  if (!z2) f++
  console.log(`${z2 ? '✓' : '✗'} selftest「Z2 Tooltip 在外側包 DropdownMenuTrigger 紅、在內側綠、包 ContextMenuTrigger(不寫 data-state)綠」→ ${JSON.stringify(stacked)}`)
  // Z3:合成形狀 —— 每支檔要抓到的筆數
  const Z3_CASES = [
    ['剩餘參數展開在 style 之後(FileItem 修前)', 'const A = React.forwardRef(({ className, ...props }, ref) => <div ref={ref} style={{ paddingInline: 12 }} {...props} />)', 1],
    ['整包 props 展開在 style 之後', 'function B(props) { return <span style={{ width: 4 }} {...props} /> }', 1],
    ['style 讀了 props.style、但展開在後面又蓋回去(Textarea 修前)', 'const C = ({ fill, ...props }) => <textarea style={fill ? { minHeight: 1, ...props.style } : props.style} {...props} />', 1],
    ['展開在前面、style 沒讀 props.style(外面的被丟掉)', 'const D = ({ a, ...props }) => <div {...props} style={{ top: 0 }} />', 1],
    ['本體裡再包一層物件(const rest = { ...restProps })', 'const E = ({ a, ...restProps }) => { const rest = { ...restProps, "data-x": "" }; return <div style={{ top: 0 }} {...rest} /> }', 1],
    ['解構出 style 再合併', 'const F = ({ style, ...props }) => <div style={{ top: 0, ...style }} {...props} />', 0],
    ['解構時改名(style: styleProp)', 'const G = ({ style: styleProp, ...rest }) => <div style={{ top: 0, ...styleProp }} {...rest} />', 0],
    ['展開在前面、style 讀 (props as …).style', 'const H = ({ a, ...props }) => <li {...props} style={{ minHeight: 1, ...(props as { style?: object }).style }} />', 0],
    ['本體 const { style, ...rest } = props', 'function I(props) { const { style, ...rest } = props; return <div style={{ ...style }} {...rest} /> }', 0],
    ['展開的是 helper 回傳的屬性(不是外面的參數)', 'const J = ({ style, ...props }) => { const extra = readonlyProps(); return <div style={style} {...extra} {...props} /> }', 0],
    ['元素沒寫 style', 'const K = ({ a, ...props }) => <div {...props} />', 0],
  ]
  for (const [name, text, want] of Z3_CASES) {
    const got = ownStyleDroppedByProps([{ path: 'z3.tsx', text }]).length
    if (got !== want) f++
    console.log(`${got === want ? '✓' : '✗'} selftest「Z3 ${name}」→ ${got} 筆(應 ${want})`)
  }
  // Z3 真檔:現行 file-item.tsx 0 筆;改回 0.1.0-beta.158 的寫法(不解構 style、style 只寫列自己的)→ rich / compact 兩處都紅
  const FI = `${SRC}/components/FileItem/file-item.tsx`
  const fiNow = readFileSync(join(ROOT, FI), 'utf8')
  const fiOld = fiNow.replace(/\n\s*style,\n(\s*\.\.\.props\n\s*\},\n\s*ref,)/, '\n$1').replaceAll('style={{ ...style, paddingInline:', 'style={{ paddingInline:')
  const realNow = ownStyleDroppedByProps([{ path: FI, text: fiNow }])
  const realOld = ownStyleDroppedByProps([{ path: FI, text: fiOld }])
  const z3Real = fiOld !== fiNow && realNow.length === 0 && realOld.length === 2
  if (!z3Real) f++
  console.log(`${z3Real ? '✓' : '✗'} selftest「Z3 真檔:現行 FileItem 0 筆、改回 0.1.0-beta.158 寫法 2 筆」→ 現行 ${realNow.length}、改回 ${realOld.length}${fiOld === fiNow ? '(改寫沒套上 = 儀器失效)' : ''}`)
  return f
}
if (SELFTEST) { const f = selftest(); process.exit(f ? 1 : 0) }

const { startA11yStaticServer } = await import('../../lib/a11y-static-server.mjs')
const { openStory, StoryRenderInstrumentError, launchBrowserOrSkip, requireStorybookBuild, installPendingTimerLedger, untilSettled } = await import('../../lib/launch-browser.mjs')
// `--static-dir <目錄>`:改量另一份 Storybook 建置(預設 ./storybook-static;修前建置的對照組用,寫法同 radio-group-tab-stop-invariant.mjs)
const staticDirArg = process.argv.find((a) => a.startsWith('--static-dir='))?.slice('--static-dir='.length)
  ?? (process.argv.includes('--static-dir') ? process.argv[process.argv.indexOf('--static-dir') + 1] : null)
const S = resolve(staticDirArg ?? join(ROOT, 'storybook-static'))
requireStorybookBuild(join(S, 'index.json'))
if (selftest()) { console.error('✗ INSTRUMENT-FAIL 判定表不符'); process.exit(2) }
const sv = await startA11yStaticServer({ rootDirectory: S, defaultFile: 'iframe.html' })
const br = await launchBrowserOrSkip({}, { cleanup: () => sv.stop() })
const pg = await br.newPage({ viewport: { width: 1280, height: 800 } })
await installPendingTimerLedger(pg, { currentDocument: true })
const STORY = (name) => `${sv.origin}/iframe.html?id=design-system-components-contextmenu-展示--${name}&viewMode=story`
const FAB_STORY = 'design-system-components-agentpanel-展示--fab'
const OPEN_MENU = '[role="menu"][data-state="open"]'
const FILE2 = '開啟 品牌識別規範 v2.fig'

async function open(name, waitFor) {
  await openStory(pg, STORY(name), { waitFor, settleFrames: 6, notFound: sv.notFound })
  // 對照組:把透明錨點釘回 (0,0) —— 選單不再跟著指標 / 焦點元素
  if (CONTROL) await pg.addStyleTag({ content: '[data-context-menu-anchor]{left:0!important;top:0!important;height:0!important}' })
}
const waitMenu = async (want) => {
  try { await pg.waitForFunction(([sel, w]) => !!document.querySelector(sel) === w, [OPEN_MENU, want], { timeout: 3000, polling: 'raf' }); return true } catch { return false }
}
const isOpen = () => pg.evaluate((sel) => !!document.querySelector(sel), OPEN_MENU)
// 選單裡按 ↓ / End 後,等焦點真的落在那一項才按下一鍵:Radix 把移焦點排在下一個計時器(react-roving-focus),慢機器上緊接著按 Enter
// 會按在原本那一項(減速 6 倍實測:要按「刪除」按到「開啟」)。等不到就照原樣往下按,由後面的判定紅。
const pressToItem = async (key, index) => {
  await pg.keyboard.press(key)
  await pg.waitForFunction(([sel, i]) => { const items = [...document.querySelectorAll(`${sel} [role="menuitem"]`)]; return items.length > 0 && document.activeElement === items.at(i) }, [OPEN_MENU, index], { timeout: 3000, polling: 'raf' }).catch(() => {})
}
// 選單停穩:沒有在跑的動畫、而且位置連續 3 個影格不變(開啟動畫的 slide-in 在 data-state=open 出現後才建立,
// 只看 getAnimations 會在動畫還沒開始的那一格就放行、量到位移中的 -8px —— 2026-12-02 實跑抓到;M32 等穩態)
const settle = () => pg.evaluate(() => { window.__cmSettle = { k: "", n: 0 } }).then(() => pg.waitForFunction((sel) => {
  const el = document.querySelector(sel)
  if (!el) return false
  const r = el.getBoundingClientRect()
  const k = `${r.left},${r.top}`
  const w = window.__cmSettle
  if (w.k === k && el.getAnimations({ subtree: true }).length === 0) w.n++
  else { w.k = k; w.n = 0 }
  return w.n >= 3
}, OPEN_MENU, { timeout: 3000, polling: "raf" })).then(() => true, () => false)
const activeKey = () => pg.evaluate(() => {
  const a = document.activeElement
  if (!a || a === document.body) return 'BODY'
  return `${a.tagName}:${a.getAttribute('aria-label') ?? (a.textContent ?? '').trim().slice(0, 40)}`
})
const focusName = () => pg.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? (document.activeElement === document.body ? 'BODY' : (document.activeElement?.textContent ?? '').trim()))
const rectOf = (sel) => pg.evaluate((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r ? { left: r.left, top: r.top, bottom: r.bottom, width: r.width, height: r.height } : null }, sel)
const btnSel = (name) => `[data-probe="file-list"] button[aria-label="${name}"]`
/** 打開後的焦點落點:焦點是不是選單本身(role=menu 那一層)/ 第一項,選單裡反白幾項(data-highlighted = Radix 的游標);選單不在 = null */
const landing = () => pg.evaluate((sel) => {
  const el = document.querySelector(sel)
  if (!el) return null
  return { onMenu: document.activeElement === el, onFirst: document.activeElement === el.querySelector('[role^="menuitem"]'), highlighted: el.querySelectorAll('[data-highlighted]').length }
}, OPEN_MENU)

const m = {}
try {
  // P + E:真滑鼠右鍵
  await open('file-list', btnSel(FILE2))
  const files = await pg.evaluate(() => document.querySelectorAll('[data-probe="file-list"] [aria-haspopup="menu"][aria-label$="的更多動作"]').length)
  await pg.evaluate(() => { window.__cmPrevented = null; window.addEventListener('contextmenu', (e) => { window.__cmPrevented = e.defaultPrevented }) })
  const row = await rectOf(btnSel(FILE2))
  const x = Math.round(row.left + 140), y = Math.round(row.top + row.height / 2)
  await pg.mouse.click(x, y, { button: 'right' })
  const pOpen = await waitMenu(true)
  await settle()
  const menu = await pg.evaluate((sel) => {
    const el = document.querySelector(sel)
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { left: r.left, top: r.top, dropdownSurface: el.hasAttribute('data-radix-menu-content') && el.className.includes('bg-surface-raised'), items: el.querySelectorAll('[role="menuitem"]').length }
  }, OPEN_MENU)
  m.point = { open: pOpen, prevented: await pg.evaluate(() => window.__cmPrevented), x, y, menuLeft: menu?.left, menuTop: menu?.top, dropdownSurface: menu?.dropdownSurface, items: menu?.items, landing: await landing() }

  // O:DropdownMenu 觸發鈕(第二列的 ⋯)—— 滑鼠點 / 鍵盤 Enter 兩種打開的焦點落點(BL-386)
  await open('file-list', btnSel(FILE2))
  const FILE_KEBAB = `[data-probe="file-list"] [aria-haspopup="menu"][aria-label="${FILE2.replace(/^開啟 /, '')} 的更多動作"]`
  const kb = await rectOf(FILE_KEBAB)
  m.kebab = {}
  if (kb) {
    await pg.mouse.click(Math.round(kb.left + kb.width / 2), Math.round(kb.top + kb.height / 2))
    const oOpen = await waitMenu(true)
    await settle()
    m.kebab.pointer = { open: oOpen, ...(await landing()) }
    await pg.keyboard.press('Escape')
    await waitMenu(false)
    // 等關閉動畫跑完、選單整個卸載再按 Enter:這一題量的是「鍵盤打開的落點」本身。退場中重開是另一題(下方 OX):
    // 2026-12-10 實跑時退場中重開會沿用同一份內容、焦點留在 ⋯、不反白(只等 data-state 時 O 紅);2026-12-11 BL-415 起
    // 每次打開換一份新內容、關閉那一刻就還焦點,退場中重開也落第一項 —— 由 OX 用純鍵盤量,這一題不靠 pg.focus 蓋過那一段
    const oGone = await pg.waitForFunction(() => document.querySelectorAll('[role="menu"]').length === 0, null, { timeout: 3000, polling: 'raf' }).then(() => true, () => false)
    await pg.focus(FILE_KEBAB)
    await pg.keyboard.press('Enter')
    const oKeyOpen = await waitMenu(true)
    await settle()
    const lk = await landing()
    m.kebab.key = { gone: oGone, open: oKeyOpen, firstItemFocused: !!lk?.onFirst, highlighted: lk?.highlighted }
    await pg.keyboard.press('Escape')
    await waitMenu(false)
  }

  // OX:收起動畫中,只用鍵盤(BL-415)。焦點在 ⋯(= Tab 走到它)按 Enter 打開、↓ 反白第二項「複製連結」,Esc 後**不等卸載**
  // (只等 data-state 不是 open,選單還掛著、正在淡出)立刻按 Enter / Tab;對照組 = 同樣的步驟等卸載後再按。Esc 之後全程不呼叫 pg.focus
  // (2026-12-10 的 O 在 Esc 後 pg.focus(⋯) —— 程式把焦點搬回去,蓋掉了「焦點還在淡出中的選單項」這一段,BL-415 evidence[2])。
  // toast 用記錄器記「出現過」,不看當下還在不在;正向對照 = 選單開著按 Enter 一定記到(M37「沒觀察到 ≠ 沒發生」)。
  m.kebab.exit = { expected: `${FILE2.replace(/^開啟 /, '')} 的更多動作` }
  const toastsSeen = () => pg.evaluate(() => [...window.__cmToastNodes].map((n) => (n.textContent ?? '').trim()))
  const recordToasts = () => pg.evaluate(() => {
    window.__cmToastNodes = new Set()
    const seen = () => document.querySelectorAll('[data-sonner-toast]').forEach((n) => window.__cmToastNodes.add(n))
    new MutationObserver(seen).observe(document.body, { childList: true, subtree: true })
  })
  const kebabByKeyboard = async () => {
    await open('file-list', `[data-probe="file-list"] [aria-haspopup="menu"][aria-label="${m.kebab.exit.expected}"]`)
    await recordToasts()
    await pg.focus(`[data-probe="file-list"] [aria-haspopup="menu"][aria-label="${m.kebab.exit.expected}"]`)
    await pg.keyboard.press('Enter')
    const opened = await waitMenu(true)
    await settle()
    await pressToItem('ArrowDown', 1)
    return opened
  }
  const menusMounted = () => pg.evaluate(() => document.querySelectorAll('[role="menu"]').length)
  const toastOrOpen = () => pg.waitForFunction((sel) => window.__cmToastNodes.size > 0 || !!document.querySelector(sel), OPEN_MENU, { timeout: 1500, polling: 'raf' }).then(() => true, () => false)
  const afterPress = async () => {
    await toastOrOpen()
    const reopened = await isOpen()
    if (reopened) await settle()
    await untilSettled(pg) // 給同一下按鍵可能晚到的 toast(sonner 掛上有延遲);判定只看「出現過」
    const lk = reopened ? await landing() : null
    return { toasts: await toastsSeen(), reopened, onFirst: !!lk?.onFirst }
  }
  const gone = () => pg.waitForFunction(() => document.querySelectorAll('[role="menu"]').length === 0, null, { timeout: 3000, polling: 'raf' }).then(() => true, () => false)
  // 正向對照:選單開著(反白「複製連結」)按 Enter → 記錄器一定記到 toast
  if (await kebabByKeyboard()) {
    await pg.keyboard.press('Enter')
    await pg.waitForFunction(() => window.__cmToastNodes.size > 0, null, { timeout: 1500, polling: 'raf' }).catch(() => {})
    m.kebab.exit.control = (await toastsSeen()).length > 0
  }
  for (const [key, wait] of [['enter', false], ['afterGoneEnter', true], ['tab', false], ['afterGoneTab', true]]) {
    if (!(await kebabByKeyboard())) { m.kebab.exit[key] = null; continue }
    await pg.keyboard.press('Escape')
    await waitMenu(false)
    const r = wait ? {} : { mountedAtEsc: await menusMounted(), focusAtEsc: await focusName() }
    if (wait) await gone()
    if (key.toLowerCase().endsWith('enter')) Object.assign(r, await pg.keyboard.press('Enter').then(afterPress))
    else {
      await pg.keyboard.press('Tab')
      // 等焦點離開 ⋯ 與選單(= Tab 已經落地);等不到就照當下量,由判定的對照組指名
      await pg.waitForFunction((label) => { const a = document.activeElement; return !!a && a !== document.body && a.getAttribute('aria-label') !== label && !a.closest('[role="menu"]') }, m.kebab.exit.expected, { timeout: 1500, polling: 'raf' }).catch(() => {})
      Object.assign(r, { landed: await activeKey(), toasts: await toastsSeen() })
    }
    m.kebab.exit[key] = r
  }

  // CX:ContextMenu 自己的選單,收起動畫中只用鍵盤(BL-415「ContextMenu 同一套要一起量」)。OX 量的 ⋯ 是 DropdownMenu,還焦點走觸發鈕;
  // 這一份由 Shift+F10 打開、開啟者 = 當下的焦點元素(context-menu.tsx returnFocusToOpener 沒有觸發鈕的那一條),⋯ 的量測走不到。
  // 焦點在第一列「開啟」鈕(= Tab 走到它)→ Shift+F10 → ↓ 反白「複製連結」→ Esc 後不等卸載立刻按 Enter / Tab;對照組等卸載後再按。
  // Esc 之後全程不呼叫 pg.focus。正向對照 = 選單開著按 Enter 記到「複製連結」的那一則 toast,判定拿它當「誤執行」的記號。
  m.ctxExit = { expected: FILE2 }
  const ctxByKeyboard = async () => {
    await open('file-list', btnSel(FILE2))
    await recordToasts()
    await pg.focus(btnSel(FILE2))
    await pg.keyboard.press('Shift+F10')
    const opened = await waitMenu(true)
    await settle()
    await pressToItem('ArrowDown', 1)
    return opened
  }
  const anyToast = () => pg.waitForFunction(() => window.__cmToastNodes.size > 0, null, { timeout: 1500, polling: 'raf' }).then(() => true, () => false)
  if (await ctxByKeyboard()) {
    await pg.keyboard.press('Enter')
    await anyToast()
    m.ctxExit.itemToast = (await toastsSeen())[0] ?? null
  }
  for (const [key, wait] of [['enter', false], ['afterGoneEnter', true], ['tab', false], ['afterGoneTab', true]]) {
    if (!(await ctxByKeyboard())) { m.ctxExit[key] = null; continue }
    await pg.keyboard.press('Escape')
    await waitMenu(false)
    const r = wait ? {} : { mountedAtEsc: await menusMounted(), focusAtEsc: await focusName() }
    if (wait) await gone()
    if (key.toLowerCase().endsWith('enter')) {
      await pg.keyboard.press('Enter')
      await anyToast()
      await untilSettled(pg) // 給同一下按鍵可能晚到的第二則 toast;判定只看「出現過」
      r.toasts = await toastsSeen()
    } else {
      await pg.keyboard.press('Tab')
      await pg.waitForFunction((label) => { const a = document.activeElement; return !!a && a !== document.body && a.getAttribute('aria-label') !== label && !a.closest('[role="menu"]') }, FILE2, { timeout: 1500, polling: 'raf' }).catch(() => {})
      Object.assign(r, { landed: await activeKey(), toasts: await toastsSeen() })
    }
    m.ctxExit[key] = r
  }

  // A:`anchor="trigger"` —— 右鍵與 Shift+F10 都對齊觸發區自己(分頁 = 下方、左緣;浮動鈕在視窗右下 = 上方、右緣)
  m.anchorTrigger = {}
  m.anchorMoved = CONTROL ? NOT_MEASURED : {}
  const boxOf = (sel) => pg.evaluate((q) => { const r = document.querySelector(q)?.getBoundingClientRect(); return r ? { left: r.left, right: r.right, top: r.top, bottom: r.bottom } : null }, sel)
  const FAB = '[data-placement][data-shape] button[aria-haspopup="menu"]'
  /** 再把內容往下推 2000px(推出畫面),回傳選單還看不看得到(DS 藏錨定浮層 = opacity 0,styles/base.css `anchor-visibility`) */
  const pushOut = async () => {
    await pg.evaluate(() => { document.getElementById('storybook-root').firstElementChild.style.height = '2000px' })
    return pg.waitForFunction((q) => { const el = document.querySelector(q); return el && getComputedStyle(el).opacity === '0' }, OPEN_MENU, { timeout: 1500, polling: 'raf' }).then(() => 'hidden', () => 'visible')
  }
  /** 選單開著時移動觸發區:給 viewport = 改視窗大小,不給 = 頁面最上方插進 50px;回傳前後的觸發區與選單 */
  const pushAway = async (sel, viewport) => {
    const from = await boxOf(sel), menuFrom = await boxOf(OPEN_MENU)
    if (viewport) await pg.setViewportSize(viewport)
    else await pg.evaluate(() => { const gap = document.createElement('div'); gap.style.height = '50px'; document.getElementById('storybook-root').prepend(gap) })
    // 等觸發區真的換了位置,再等選單停穩(連續 3 個影格不變);沒跟的選單一樣停穩,由 judge 判
    await pg.waitForFunction(([q, top]) => Math.abs(document.querySelector(q).getBoundingClientRect().top - top) >= 40, [sel, from.top], { timeout: 3000, polling: 'raf' }).catch(() => {})
    await pg.evaluate(() => new Promise((done) => { let n = 10; const tick = () => (n-- ? requestAnimationFrame(tick) : done()); tick() }))
    await settle()
    return { from, menuFrom, to: await boxOf(sel), menu: await boxOf(OPEN_MENU) }
  }
  for (const [name, storyId, sel, side, edge] of [
    ['分頁', 'view-tabs', '[data-probe="view-tabs"] [role="tab"]:nth-of-type(2)', 'bottom', 'left'],
    ['浮動鈕', null, FAB, 'top', 'right'],
  ]) {
    if (CONTROL) { m.anchorTrigger[name] = NOT_MEASURED; continue }
    if (storyId) await open(storyId, sel)
    else await openStory(pg, `${sv.origin}/iframe.html?id=${FAB_STORY}&viewMode=story`, { waitFor: sel, settleFrames: 6, notFound: sv.notFound })
    const trigger = await boxOf(sel)
    const cell = { side, edge, trigger }
    m.anchorTrigger[name] = cell
    if (!trigger) continue
    // 點在離中心偏一點的地方:對齊指標的話,選單位置會跟著偏
    await pg.mouse.click(Math.round(trigger.left + (trigger.right - trigger.left) * 0.3), Math.round(trigger.top + (trigger.bottom - trigger.top) * 0.3), { button: 'right' })
    if (await waitMenu(true)) { await settle(); cell.pointer = await boxOf(OPEN_MENU) }
    await pg.keyboard.press('Escape')
    await waitMenu(false)
    await pg.focus(sel)
    await pg.keyboard.press('Shift+F10')
    if (await waitMenu(true)) { await settle(); cell.keyboard = await boxOf(OPEN_MENU) }
    // AM:就著開著的這一份,把觸發區推走(分頁:上方插 50px;浮動鈕貼著視窗右下 → 視窗矮 60px)
    if (cell.keyboard) m.anchorMoved[name] = { side, edge, ...await pushAway(sel, storyId ? null : { width: 1280, height: 740 }), offscreen: storyId ? await pushOut() : undefined }
    if (cell.keyboard && !storyId) m.anchorMoved.浮動鈕視窗拉大 = { side, edge, ...await pushAway(sel, { width: 1400, height: 860 }) }
    await pg.keyboard.press('Escape')
    await waitMenu(false)
    if (!storyId) await pg.setViewportSize({ width: 1280, height: 800 })
  }
  // AM 預設的 `pointer`:Shift+F10 錨在焦點元素上 → 跟;右鍵錨在那一點 → 停在原位
  if (!CONTROL) {
    const BTN = btnSel(FILE2)
    await open('file-list', BTN)
    await pg.focus(BTN)
    await pg.keyboard.press('Shift+F10')
    if (await waitMenu(true)) { await settle(); m.anchorMoved.檔案列鍵盤 = { side: 'bottom', edge: 'left', ...await pushAway(BTN, null), offscreen: await pushOut() } }
    await open('file-list', BTN)
    const row = await boxOf(BTN)
    if (row) await pg.mouse.click(Math.round(row.left + 120), Math.round((row.top + row.bottom) / 2), { button: 'right' })
    if (row && await waitMenu(true)) { await settle(); m.anchorMoved.檔案列右鍵 = await pushAway(BTN, null) }
    await pg.keyboard.press('Escape')
    await waitMenu(false)
  }

  // E:右鍵點在可聚焦的東西上(檢視分頁鈕;Radix Tabs 右鍵按下時擋掉聚焦,焦點不會自己跑到鈕上)→ Esc → 焦點 = 那顆分頁鈕。
  // (檔案列的「開啟」鈕 pointer-events-none、列本身不能聚焦 —— 右鍵那裡沒有開啟者,不在這一格量;spec「A11y 預設」Focus 段)
  const TAB = '[data-probe="view-tabs"] [role="tab"]:nth-of-type(2)'
  await open('view-tabs', TAB)
  // TS:分頁自己的選中記號(右鍵前 / 選單開著)
  const tabStates = () => pg.evaluate(() => [...document.querySelectorAll('[data-probe="view-tabs"] [role="tab"]')].map((t) => t.getAttribute('data-state')).join(','))
  const tsBefore = await tabStates()
  // V:分頁的 inlineAction ⋯(portal 到 tablist 外,story 根節點裡找)
  const views = await pg.evaluate(() => document.querySelectorAll('#storybook-root [aria-haspopup="menu"][aria-label^="檢視「"]').length)
  const tab = await rectOf(TAB)
  await pg.mouse.click(Math.round(tab.left + tab.width / 2), Math.round(tab.top + tab.height / 2), { button: 'right' })
  await waitMenu(true)
  // 等開啟動畫停(Radix 的 Esc 監聽在選單掛上後的 effect 才掛;data-state=open 一出現就按 = 真人按不到的時間點,M32 等穩態)
  await settle()
  m.tabStates = { before: tsBefore, during: await tabStates() }
  await pg.keyboard.press('Escape')
  await waitMenu(false)
  await pg.waitForFunction(() => (document.activeElement?.textContent ?? '').trim() === '清單', null, { timeout: 1500 }).catch(() => {})
  m.esc = { open: await isOpen(), focus: await focusName(), expected: '清單' }

  // SX:⋯ 畫在本體外面的兩個元件
  m.outside = { 分頁: NOT_MEASURED, 側欄列: NOT_MEASURED }
  if (!CONTROL) {
    const watchPress = () => pg.evaluate(() => {
      window.__cmPrevented = null
      window.addEventListener('contextmenu', (e) => { window.__cmPrevented = e.defaultPrevented })
      window.addEventListener('mousedown', (e) => e.preventDefault(), true)
    })
    for (const [name, story, body, dotsLabel] of [
      ['分頁', 'view-tabs', TAB, '檢視「清單」的更多動作'],
      ['側欄列', 'sidebar-row-action-probe', '[data-probe="sidebar-row"]', '「Q3 設計改版」的更多動作'],
    ]) {
      const DOTS = `#storybook-root button[aria-label="${dotsLabel}"]`
      await open(story, DOTS)
      await watchPress()
      const bodyBox = await rectOf(body), dots = await rectOf(DOTS)
      if (!bodyBox || !dots) { m.outside[name] = null; continue }
      const x = Math.round(dots.left + dots.width / 2), y = Math.round(dots.top + dots.height / 2)
      await pg.mouse.click(x, y, { button: 'right' })
      const opened = await waitMenu(true)
      await settle()
      const box = await rectOf(OPEN_MENU)
      const seen = await pg.evaluate(([sel, own]) => ({ menus: document.querySelectorAll(sel).length, ownOpen: document.querySelector(own)?.getAttribute('aria-expanded') === 'true', prevented: window.__cmPrevented }), [OPEN_MENU, DOTS])
      const selected = name === '分頁' ? await tabStates() : undefined
      await pg.keyboard.press('Escape')
      await waitMenu(false)
      await pg.waitForFunction((want) => document.activeElement?.getAttribute('aria-label') === want, dotsLabel, { timeout: 1500 }).catch(() => {})
      m.outside[name] = {
        dots: dotsLabel, open: opened, ...seen, left: box?.left, top: box?.top, selected, focus: await focusName(),
        ...(name === '分頁' ? { wantLeft: bodyBox.left, wantTop: bodyBox.bottom + 8 } : { wantLeft: x + 2, wantTop: y }),
      }
    }
  }

  // SM:⋯ 自己的選單開著,按在它的項目上
  m.inMenu = CONTROL ? NOT_MEASURED : {}
  if (!CONTROL) {
    const DOTS = {
      檔案列: ['file-list', `[data-probe="file-list"] [aria-label="${FILE2.replace(/^開啟 /, '')} 的更多動作"]`],
      表格列: ['table-rows', '[data-probe="order-table"] [data-row-index] [aria-label="訂單 #1044 的更多動作"]'],
      分頁: ['view-tabs', '#storybook-root button[aria-label="檢視「清單」的更多動作"]'],
      側欄列: ['sidebar-row-action-probe', '#storybook-root button[aria-label="「Q3 設計改版」的更多動作"]'],
    }
    for (const cell of IN_MENU_CELLS) {
      const [name, how] = cell.split(' ')
      const [story, dots] = DOTS[name]
      await open(story, dots)
      await pg.evaluate(() => {
        window.__cmBodyOpens = 0
        new MutationObserver((list) => { for (const x of list) if (x.target.getAttribute('data-context-menu-state') === 'open') window.__cmBodyOpens++ })
          .observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-context-menu-state'] })
      })
      // 用鍵盤打開:焦點落在第一項,Shift+F10 才按得到;滑過才出現的 ⋯ 也按得到
      await pg.focus(dots)
      await pg.keyboard.press('Enter')
      const opened = await waitMenu(true)
      await settle()
      const item = await rectOf(`${OPEN_MENU} [role="menuitem"]`)
      if (!opened || !item) { m.inMenu[cell] = { opened: false }; continue }
      const at = { x: Math.round(item.left + item.width / 2), y: Math.round(item.top + item.height / 2) }
      if (how === '右鍵') await pg.mouse.click(at.x, at.y, { button: 'right' })
      else if (how === 'Shift+F10') await pg.keyboard.press('Shift+F10')
      else {
        await pg.evaluate(async ([sel, x, y]) => {
          document.querySelector(`${sel} [role="menuitem"]`).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, composed: true, pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0, clientX: x, clientY: y }))
          await new Promise((res) => setTimeout(res, 800)) // 固定等待:被驗的手勢:手指按住 800ms
        }, [OPEN_MENU, at.x, at.y])
      }
      await pg.evaluate(() => new Promise((done) => { let n = 12; const tick = () => (n-- ? requestAnimationFrame(tick) : done()); tick() }))
      m.inMenu[cell] = { opened: true, ...await pg.evaluate((own) => ({ kept: document.querySelector(own)?.getAttribute('aria-expanded') === 'true', bodyOpens: window.__cmBodyOpens }), dots) }
    }
  }

  // K + T:Shift+F10 / Tab
  await open('file-list', btnSel(FILE2))
  await pg.focus(btnSel(FILE2))
  await pg.keyboard.press('Tab')
  const expectedTab = await activeKey()
  await pg.focus(btnSel(FILE2))
  const btn = await rectOf(btnSel(FILE2))
  await pg.keyboard.press('Shift+F10')
  const kOpen = await waitMenu(true)
  await settle()
  const kMenu = await rectOf(OPEN_MENU)
  const firstItemFocused = await pg.evaluate((sel) => {
    const first = document.querySelector(`${sel} [role="menuitem"]`)
    return !!first && document.activeElement === first
  }, OPEN_MENU)
  const kLanding = await landing()
  m.key = { open: kOpen, firstItemFocused, focus: await focusName(), menuTop: kMenu?.top, menuLeft: kMenu?.left, btnBottom: btn.bottom, btnLeft: btn.left, highlighted: kLanding?.highlighted, onMenu: kLanding?.onMenu }
  await pg.keyboard.press('Tab')
  await waitMenu(false)
  m.tab = { open: await isOpen(), landed: await activeKey(), expected: expectedTab }
  // AP:外框裁到那一列只露 12px → 打開 → 框裡捲 16px → 停下 → 整塊往下推 8px
  m.partial = NOT_MEASURED
  if (!CONTROL) {
    await open('file-list', btnSel(FILE2))
    const act = (fn, arg) => pg.evaluate(fn, arg).then(() => pg.evaluate(() => new Promise((done) => { let n = 30; const tick = () => (n-- ? requestAnimationFrame(tick) : done()); tick() })))
    await act((q) => {
      const root = document.getElementById('storybook-root'), btn = document.querySelector(q), end = document.createElement('div')
      end.style.height = '200px'; root.append(end)
      root.style.overflow = 'auto'; root.style.boxSizing = 'border-box'
      root.style.height = `${btn.getBoundingClientRect().top + 12 - root.getBoundingClientRect().top}px`
      btn.focus({ preventScroll: true })
    }, btnSel(FILE2))
    const shown = await pg.evaluate((q) => document.getElementById('storybook-root').getBoundingClientRect().bottom - document.querySelector(q).getBoundingClientRect().top, btnSel(FILE2))
    await pg.keyboard.press('Shift+F10')
    if (await waitMenu(true)) {
      await settle()
      const from = await boxOf(btnSel(FILE2)), menuFrom = await boxOf(OPEN_MENU)
      await act(() => { document.getElementById('storybook-root').scrollTop += 16 })
      await act(() => { const { style } = document.getElementById('storybook-root'); style.position = 'relative'; style.top = '8px' })
      await settle()
      m.partial = { shown, from, menuFrom, to: await boxOf(btnSel(FILE2)), menu: await boxOf(OPEN_MENU) }
    }
    await pg.keyboard.press('Escape')
    await waitMenu(false)
  }
  // KE:整份內容往左移到那一列左緣在視窗的 2px / -100px,再按 Shift+F10
  m.keyEdge = CONTROL ? NOT_MEASURED : {}
  for (const [name, left] of CONTROL ? [] : [['貼邊', 2], ['捲出', -100]]) {
    await open('file-list', btnSel(FILE2))
    await pg.evaluate(([q, x]) => {
      const root = document.getElementById('storybook-root'), btn = document.querySelector(q)
      root.style.marginLeft = `${x - btn.getBoundingClientRect().left + parseFloat(getComputedStyle(root).marginLeft)}px`
      btn.focus({ preventScroll: true })
    }, [btnSel(FILE2), left])
    await pg.keyboard.press('Shift+F10')
    await waitMenu(true)
    await settle()
    m.keyEdge[name] = { btn: await rectOf(btnSel(FILE2)), menu: await rectOf(OPEN_MENU), hit: await pg.evaluate((q) => { const el = document.querySelector(q), r = el?.getBoundingClientRect(); return !!r && el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + 20)) }, OPEN_MENU) }
    await pg.keyboard.press('Escape')
    await waitMenu(false)
  }

  // R:鍵盤(Shift+F10)從右鍵選單刪掉第二個檔案 → 選單關閉後焦點接到下一列的 ⋯(範例用 focusAfterCollectionRemoval)
  await open('file-list', btnSel(FILE2))
  await pg.focus(btnSel(FILE2))
  await pg.keyboard.press('Shift+F10')
  await waitMenu(true)
  await settle()
  await pressToItem('End', -1)
  await pg.keyboard.press('Enter')
  await waitMenu(false)
  const NEXT = '客戶訪談逐字稿.docx 的更多動作'
  await pg.waitForFunction((n) => document.activeElement?.getAttribute('aria-label') === n, NEXT, { timeout: 2000 }).catch(() => {})
  const landedAfterOne = await focusName()
  // R2:一路刪到清空(每次從焦點所在處用鍵盤打開選單:「開啟」鈕 → Shift+F10、⋯ → Enter)→ 焦點落在退路「上傳檔案」,不是 body
  //(keyboard-model-canonical.md「fallback(必填)」:容器接不住焦點 → 產品自組的清單一律給退路)
  for (let i = 0; i < 3; i++) {
    const onKebab = await pg.evaluate(() => document.activeElement?.getAttribute('aria-haspopup') === 'menu')
    if (!onKebab) {
      const first = await pg.$('[data-probe="file-list"] button[aria-label^="開啟 "]')
      if (!first) break
      await first.focus()
      await pg.keyboard.press('Shift+F10')
    } else {
      await pg.keyboard.press('Enter')
    }
    if (!(await waitMenu(true))) break
    await settle()
    await pressToItem('End', -1)
    await pg.keyboard.press('Enter')
    await waitMenu(false)
    await pg.waitForFunction(() => document.activeElement !== document.body, null, { timeout: 1500 }).catch(() => {})
  }
  const left = await pg.evaluate(() => document.querySelectorAll('[data-probe="file-list"] button[aria-label^="開啟 "]').length)
  m.relay = { landed: landedAfterOne, expected: NEXT, emptyLanded: left === 0 ? await focusName() : `還剩 ${left} 列`, emptyExpected: '上傳檔案' }

  // S:右鍵打開後在選單外面滾動
  await open('file-list', btnSel(FILE2))
  const r2 = await rectOf(btnSel(FILE2))
  await pg.mouse.click(Math.round(r2.left + 140), Math.round(r2.top + r2.height / 2), { button: 'right' })
  const sBefore = await waitMenu(true)
  await pg.mouse.move(Math.round(r2.left + 20), Math.round(r2.top + r2.height / 2))
  await pg.mouse.wheel(0, 120)
  await waitMenu(false)
  m.scroll = { openBefore: sBefore, openAfter: await isOpen() }

  // L:觸控長按(合成 PointerEvent;React 由根節點代收)
  await open('file-list', btnSel(FILE2))
  const touch = async (sel, { move = 0 } = {}) => pg.evaluate(async ([s, dx]) => {
    const el = document.querySelector(s)
    const r = el.getBoundingClientRect()
    const x = r.left + 140, y = r.top + r.height / 2
    const ev = (type, px) => new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 7, pointerType: 'touch', isPrimary: true, button: type === 'pointermove' ? -1 : 0, clientX: px, clientY: y })
    el.dispatchEvent(ev('pointerdown', x))
    if (dx) el.dispatchEvent(ev('pointermove', x + dx))
    await new Promise((res) => setTimeout(res, 800)) // 固定等待:被驗的手勢:手指按住 800ms
    return !!document.querySelector('[role="menu"][data-state="open"]')
  }, [sel, move])
  const openAfterHold = await touch(btnSel(FILE2))
  // 放開手指 → click(列的 onClick 會出「開啟「…」」提示;被吞就不出)
  await pg.evaluate((s) => {
    const el = document.querySelector(s)
    el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true }))
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))
  }, btnSel(FILE2))
  const clickRan = await pg.waitForFunction(() => [...document.querySelectorAll('[data-sonner-toast]')].some((t) => (t.textContent ?? '').includes('開啟「品牌識別規範')), null, { timeout: 600 }).then(() => true, () => false)
  await open('file-list', btnSel(FILE2))
  const openAfterMove = await touch(btnSel(FILE2), { move: 12 })
  m.touch = { openAfterHold, clickRan, openAfterMove }

  // LT:真的觸控(CDP 派給瀏覽器,放開後它照手機補 mousedown → click)
  {
    const cdp = await pg.context().newCDPSession(pg)
    const TAB2 = '[data-probe="view-tabs"] [role="tab"]:nth-of-type(2)'
    const down = (at) => cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] })
    const up = () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    const centerOf = async (sel) => { const r = await rectOf(sel); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) } }
    // 等補的 click 到了(瀏覽器放開後最後派的一個)再多走 4 格畫面;有沒有補 mousedown 另外記
    const released = () => pg.waitForFunction(() => window.__cmTouch?.click > 0, null, { timeout: 1500 }).then(() => true, () => false)
      .then(() => pg.evaluate(() => new Promise((res) => { const tick = (i) => (i ? requestAnimationFrame(() => tick(i - 1)) : res()); tick(4) })))
    const hold = async () => {
      await open('view-tabs', TAB2)
      await pg.evaluate(() => {
        window.__cmTouch = { mousedown: 0, click: 0, item: 0 }
        document.addEventListener('mousedown', () => { window.__cmTouch.mousedown += 1 }, true)
        document.addEventListener('click', (e) => { window.__cmTouch.click += 1; if (e.target instanceof Element && e.target.closest('[role="menuitem"]')) window.__cmTouch.item += 1 }, true)
      })
      await down(await centerOf(TAB2))
      const opened = await waitMenu(true)
      await up()
      await released()
      return opened
    }
    const opened = await hold()
    m.realTouch = {
      opened, compat: await pg.evaluate(() => window.__cmTouch.mousedown > 0), openAfterRelease: await isOpen(),
      ...(await pg.evaluate((sel) => ({ focusInMenu: !!document.activeElement?.closest(sel), focus: (document.activeElement?.textContent ?? '').trim().slice(0, 12) }), OPEN_MENU)),
      itemClicked: false, closedAfterItem: false,
    }
    if (m.realTouch.openAfterRelease && (await settle())) {
      await down(await centerOf(`${OPEN_MENU} [role="menuitem"]`)); await up()
      m.realTouch.closedAfterItem = await waitMenu(false)
      m.realTouch.itemClicked = await pg.evaluate(() => window.__cmTouch.item > 0)
    }
    await hold()
    await settle()
    await down({ x: 1200, y: 760 }); await up()
    await waitMenu(false)
    m.realTouch.closedByOutside = !(await isOpen())
    await cdp.detach()
  }

  // B / BD:打開選單的那一下放開(對照組模式把錨點釘在 (0,0),選單不在指標旁,這兩題不量)
  if (CONTROL) m.release = m.dragSelect = NOT_MEASURED
  else {
    const FILE3 = btnSel('開啟 客戶訪談逐字稿.docx')
    const DRAG_PX = Number(readFileSync(join(ROOT, SRC, 'lib/drag-visual.ts'), 'utf8').match(/DRAG_ACTIVATION_DISTANCE_PX\s*=\s*(\d+)/)?.[1])
    // 每次:重開 story → 視窗底離第三列中線 40px → 進場動畫暫停在起點(選單從起始邊滑進來的那一格;固定幾何,與機器速度無關)→ 在那一列按住右鍵 → 等定位
    const pressAtBottom = async () => {
      await open('file-list', FILE3)
      const r0 = await rectOf(FILE3)
      await pg.setViewportSize({ width: 1280, height: Math.round(r0.top + r0.height / 2 + 40) })
      await pg.evaluate(() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))))
      const r = await rectOf(FILE3)
      const px = Math.round(r.left + 120), py = Math.round(r.top + r.height / 2)
      const pause = await pg.addStyleTag({ content: '[data-radix-popper-content-wrapper], [data-radix-popper-content-wrapper] *{animation-play-state:paused!important}' })
      await pg.evaluate(() => {
        window.__cmItemClicks = []
        document.addEventListener('click', (e) => { const it = e.target instanceof Element ? e.target.closest('[role^="menuitem"]') : null; if (it) window.__cmItemClicks.push((it.textContent ?? '').trim()) }, true)
      })
      const rowsBefore = await pg.evaluate(() => document.querySelectorAll('[data-probe="file-list"] button[aria-label^="開啟 "]').length)
      await pg.mouse.move(px, py)
      await pg.mouse.down({ button: 'right' })
      // 定位好 = popper 外殼的 transform 不再是 translate(0, -200%)(Radix popper 定位前把選單藏在視窗外)
      const opened = await pg.waitForFunction(() => {
        const w = document.querySelector('[data-radix-popper-content-wrapper]')
        return !!w && !!w.querySelector('[role="menuitem"]') && !!w.style.transform && !w.style.transform.includes('-200%')
      }, null, { timeout: 3000, polling: 'raf' }).then(() => true, () => false)
      const under = opened ? await pg.evaluate(([x, y]) => {
        const it = document.elementFromPoint(x, y)?.closest('[role^="menuitem"]')
        return it ? (it.textContent ?? '').trim() : null
      }, [px, py]) : null
      return { px, py, pause, opened, under, rowsBefore }
    }
    const rowCount = () => pg.evaluate(() => document.querySelectorAll('[data-probe="file-list"] button[aria-label^="開啟 "]').length)
    const frames = (n) => pg.evaluate((k) => new Promise((res) => { const tick = (i) => (i ? requestAnimationFrame(() => tick(i - 1)) : res()); tick(k) }), n)

    const copyLink = () => pg.evaluate((sel) => {
      const it = [...document.querySelectorAll(`${sel} [role="menuitem"]`)].find((el) => (el.textContent ?? '').trim() === '複製連結')
      const r = it?.getBoundingClientRect()
      return r ? { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) } : null
    }, OPEN_MENU)
    // 選了「複製連結」= 出提示、選單收起
    const copied = async () => (await pg.waitForFunction(() => [...document.querySelectorAll('[data-sonner-toast]')].some((t) => (t.textContent ?? '').includes('已複製連結')), null, { timeout: 1500 }).then(() => true, () => false)) && (await waitMenu(false))

    // B:原地放開;選單留著的話,接著左鍵點「複製連結」要照常選(攔截只管那一下放開)
    const b = await pressAtBottom()
    await pg.mouse.up({ button: 'right' })
    await b.pause.evaluate((el) => el.remove())
    await frames(4)
    m.release = { opened: b.opened, under: b.under, itemClicks: await pg.evaluate(() => window.__cmItemClicks), openAfter: await isOpen(), rowsBefore: b.rowsBefore, rowsAfter: await rowCount(), nextClick: null }
    if (m.release.openAfter && (await settle())) {
      const t = await copyLink()
      if (t) { await pg.mouse.click(t.x, t.y); m.release.nextClick = await copied() }
    }

    // BD:按住拖到「複製連結」再放開
    const d = await pressAtBottom()
    const target = d.opened ? await copyLink() : null
    let selected = false
    if (target) {
      await pg.mouse.move(target.x, target.y, { steps: 4 })
      await pg.mouse.up({ button: 'right' })
      await d.pause.evaluate((el) => el.remove())
      selected = await copied()
    } else {
      await pg.mouse.up({ button: 'right' })
    }
    m.dragSelect = { opened: d.opened && !!target, distance: target ? Math.round(Math.hypot(target.x - d.px, target.y - d.py)) : 0, threshold: DRAG_PX, selected }
    await pg.setViewportSize({ width: 1280, height: 800 })
  }

  // H:表格 —— 表頭不開、第三列開且標題對
  await open('table-rows', '[data-probe="order-table"] [data-row-index="2"]')
  const head = await rectOf('[data-probe="order-table"] [role="columnheader"], [data-probe="order-table"] th')
  await pg.mouse.click(Math.round(head.left + 20), Math.round(head.top + head.height / 2), { button: 'right' })
  const headerOpened = await waitMenu(true)
  const row3 = await rectOf('[data-probe="order-table"] [data-row-index="2"]')
  await pg.mouse.click(Math.round(row3.left + 60), Math.round(row3.top + row3.height / 2), { button: 'right' })
  await waitMenu(true)
  // 選單標題(DropdownMenuLabel)= 選單裡不是 menuitem、字以「訂單 」開頭的最內層元素
  const rowLabel = await pg.evaluate((sel) => {
    const menu = document.querySelector(sel)
    const hit = menu ? [...menu.querySelectorAll('*')].find((el) => el.children.length === 0 && !el.closest('[role="menuitem"]') && /^訂單 /.test((el.textContent ?? '').trim())) : null
    return (hit?.textContent ?? '').trim()
  }, OPEN_MENU)
  m.table = { headerOpened, rowLabel }
  // V:第三列的 ⋯(鍵盤走得到)開的選單項目 = 右鍵那一列的選單項目
  const menuItems = () => pg.evaluate((sel) => [...(document.querySelector(sel)?.querySelectorAll('[role="menuitem"]') ?? [])].map((i) => (i.textContent ?? '').trim()).join('/'), OPEN_MENU)
  const contextItems = await menuItems()
  await settle()
  await pg.keyboard.press('Escape')
  await waitMenu(false)
  // 只數列上的 ⋯(表頭的欄位選單也是 aria-haspopup=menu,不算)
  // 表頭操作格有一份 aria-hidden 的隱形佔位(DataTable「表頭操作格的隱形佔位」),只數列裡的
  const orders = await pg.evaluate(() => [...document.querySelectorAll('[data-probe="order-table"] [aria-haspopup="menu"][aria-label$="的更多動作"]')].filter((b) => !b.closest('[aria-hidden="true"], [inert]')).length)
  const KEBAB = '[data-probe="order-table"] [data-row-index] [aria-label="訂單 #1044 的更多動作"]'
  // 沒有這顆 ⋯ = 動作只放在右鍵裡(判 V 紅,不是儀器失效)
  let kebabItems = ''
  if (await pg.$(KEBAB)) {
    await pg.focus(KEBAB)
    await pg.keyboard.press('Enter')
    await waitMenu(true)
    kebabItems = await menuItems()
  }
  m.visible = { files, orders, views, contextItems, kebabItems, sameItems: !!contextItems && contextItems === kebabItems }

  // FP:檔案列左右留白 —— 每一列「檔名文字左緣 − 列左緣」(列 = 整列隱形「開啟」鈕的父元素,即 FileItem 根;文字用 Range 量字形本身)。
  // 右鍵範例的 3 列 vs FileItem 自己的「已上傳」範例文件區(compact、surface=form,與右鍵範例同一種列)。
  const textInsets = (scopeSel) => pg.evaluate((sel) => {
    const scope = sel ? document.querySelector(sel) : ([...document.querySelectorAll('h2, h3, h4')].find((h) => (h.textContent ?? '').trim() === '文件')?.parentElement ?? null)
    if (!scope) return []
    return [...scope.querySelectorAll('button[data-row-focus-target][aria-label^="開啟 "]')].map((b) => {
      const row = b.parentElement
      const name = (b.getAttribute('aria-label') ?? '').slice('開啟 '.length)
      const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT)
      let node = walker.nextNode()
      while (node && (node.textContent ?? '').trim() !== name) node = walker.nextNode()
      if (!node) return null
      const range = document.createRange()
      range.selectNodeContents(node)
      return Math.round((range.getBoundingClientRect().left - row.getBoundingClientRect().left) * 100) / 100
    }).filter((v) => v != null)
  }, scopeSel)
  await open('file-list', btnSel(FILE2))
  const padList = await textInsets('[data-probe="file-list"]')
  await openStory(pg, `${sv.origin}/iframe.html?id=design-system-components-fileitem-展示--clickable&viewMode=story`, { waitFor: 'button[data-row-focus-target][aria-label^="開啟 "]', settleFrames: 6, notFound: sv.notFound })
  m.filePad = { list: padList, own: await textInsets(null) }
} catch (e) {
  if (!(e instanceof StoryRenderInstrumentError)) throw e
  console.error(`✗ INSTRUMENT-FAIL ${e.message}`)
  await br.close(); await sv.stop(); process.exit(1)
}
await br.close(); await sv.stop()
Object.assign(m, scanSource())

const bad = judge(m)
console.log(JSON.stringify(m))
for (const b of bad) console.log(`✗ ${b}`)
if (CONTROL) {
  const caught = bad.some((b) => b.startsWith('P 選單左緣') || b.startsWith('P 選單上緣')) && bad.some((b) => b.startsWith('K 選單'))
  console.log(caught ? '\n✓ 對照組:錨點釘回 (0,0) 時 P / K 位置都判紅(量得到位置)' : '\n✗ 對照組:錨點釘回 (0,0) 仍判綠 —— 位置量具無效')
  process.exit(caught ? 0 : 1)
}
console.log(bad.length ? `\n✗ ${bad.length} 項未通過` : '\n✓ 全部通過(右鍵 / Shift+F10 / Esc / Tab / 外面捲動 / 長按 / 產品取消 / 分頁選中記號不被蓋 / 看得見的 ⋯ / 沒有第二份自組右鍵選單 / 觸發層不疊錯 / anchor=trigger 對齊觸發區 / 元件自己的 style 不被外面蓋掉 / 檔案列左右留白同 FileItem 自己的範例)')
process.exit(bad.length ? 1 : 0)
