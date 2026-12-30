#!/usr/bin/env node
/**
 * @implements packages/design-system/src/tokens/elevation/elevation.spec.md#浮層高度上限 「全 DS 只有一條公式 `capHeight(可用高, maxHeight)`:有 `maxHeight` 取兩者小的、沒有就是可用高」
 * @implements packages/design-system/src/tokens/elevation/elevation.spec.md#浮層開著時底下照常捲動 「**錨定浮層的定位外殼一律自己一層合成圖層(`will-change: transform`),每一種螢幕解析度都一樣**」
 * @implements packages/design-system/src/components/Command/command.spec.md#邊界案例 「**上限讓最後一列切在半列**」
 * @implements packages/design-system/src/components/OverflowIndicator/overflow-indicator.spec.md#A11y 預設 「**Focus**:trigger 是 tab stop(keyboard 可達 + focus-visible ring,讓鍵盤使用者也能 focus 開啟 HoverCard 看溢出內容);HoverCard 內展開的內容**不接受鍵盤 focus**——Radix 強制 content 內 tabbable node 為 `tabindex="-1"`(見上方「互動行為」鍵盤限制 + `hover-card.spec.md`「A11y 預設」);名單要捲時焦點仍留在 trigger,由 trigger 接 `↑` `↓` / `PageUp` `PageDown` / `Home` `End` 捲名單(`../ScrollArea/scroll-area.spec.md`「鍵盤捲動」列的鍵),捲動區不當 Tab 停點,鍵盤等效操作由主列可見項承擔;需鍵盤可操作的互動浮層改用 Popover(click 觸發)。」
 * @implements packages/design-system/src/components/OverflowIndicator/overflow-indicator.spec.md#邊界案例 「- **名單比可用高還長**:卡片停在可用高(`hover-card.spec.md`「邊界案例 / 空值」),名單在卡片裡捲;放得下時不捲、外觀不變。鍵盤見「A11y 預設」Focus。」
 * @implements packages/design-system/src/components/HoverCard/hover-card.spec.md#A11y 預設 「移出循序 Tab order（鍵盤只能聚焦觸發點開卡、Esc 關卡，進不了卡片）」
 * @gate-contract
 *   保證: 開著的錨定浮層,computed `max-height` = 規格那條公式的結果(`packages/design-system/src/tokens/elevation/elevation.spec.md`
 *         「浮層高度上限」:上限 = 有 maxHeight ? min(可用高, maxHeight) : 可用高;可用高 = Radix popper 在定位外殼上寫的
 *         `--radix-popper-available-height`),而且內容比上限高時真的被夾在上限、在裡面捲:
 *         P / H / D  PopoverContent、HoverCardContent、DropdownMenuContent:不傳 = 可用高;傳數字(px)/ 字串(rem)= 兩者取小;
 *                    傳得比可用高大 = 可用高(只能往更矮調)。實際高 = 上限(夾具內容一律比可用高還高)。
 *         S          DropdownMenuSubContent(修前沒有上限、也沒有捲動區):上限 = 可用高、底邊不超出視窗、捲到底最後一項看得到。
 *         L          CommandList 的捲動區(2026-11-24 起半列原則,總帳 C9;理由與 N = command.spec.md「清單捲動上限(半列原則)」;根字級 16px、標準密度):
 *                    預設上限 = 群組上內距 8 + 列高 32 ×(N + 0.5),N = 9 → 312px;沒有群組標題的一組捲在頂端時,捲動區底邊剛好切在第 N + 1 列的一半(容差 1px);
 *                    選項帶說明(兩行列,列高 49.6)時 N = 5 → 280.8px,同樣切在第 N + 1 列的一半(SelectMenu 自己帶的預設);
 *                    傳 maxHeight = min(可用高, 此值)(取代預設、可比預設高);外殼不超過可用高。
 *         K          指令面板(CommandDialog;command.spec.md「邊界案例」「外框固定高」):外框 = 搜尋列(欄位高 32 + 8)+ 清單上限 + 上下框線 2,
 *                    只有 3 項、載入中(一項都沒有)都一樣高;CommandList 傳 maxHeight → 外框跟著變。打字過程動不動由 dialog-height-invariant H6 量。
 *         C          放在 Popover 裡的 ProfileCard 根元素上限 = 它讀到的可用高。
 *         N          「+N」的名單(OverflowIndicator):放不下時卡片停在可用高、名單在裡面捲得到最後一個,焦點留在 +N 上用鍵盤也捲得動;
 *                    對照列:放得下時卡片包住內容、捲不動。
 *         W          SelectMenu 面板寬的視窗上限(2026-11-28 R93;select-menu.spec.md「架構」:視窗不夠寬時照浮層通則縮,上限 = 視窗寬 − 2rem):
 *                    選項字比視窗長、視窗 360 寬 → 面板寬 = 視窗寬 − 2rem、整個在視窗內、第一列的字在列內截斷(有省略號、不凸出面板);
 *                    對照列:同一份選項在 1280 寬 → 面板比上限窄(上限不作用)、字不截斷(一般寬度畫面不變)。
 *                    DropdownMenuContent、DropdownMenuSubContent 同一條(BL-1450;dropdown-menu.spec.md「浮層規格」最大寬度;右鍵選單、分割按鈕、帳號選單、路徑收合都是這兩個):
 *                    同樣兩種視窗,而且窄的那一種滑過截斷的字要出全文提示(item-anatomy.spec.md「單行截斷 → tooltip」)。
 *         (Calendar「+N」清單的半列上限 —— 標題列 + N 列 + 半列、上限寫在 PopoverContent 外殼上 —— 由 scripts/gates/browser/calendar-month-invariant.mjs
 *          ML-half 在真的月曆上量「捲在頂端時可見底邊切在第 N + 1 列的一半」,對照組 = maxHeight 不設;公式 halfRowCap 與本閘 L 列同一支。2026-11-26)
 *         每一格另外量定位外殼:1 倍螢幕上 computed `will-change` 是 transform(自己一層合成圖層;沒有這一層,螢幕倍率不到 1.5 時底下的捲動區可能捲不動)。
 *         量的是夾具裡真的渲染出來的浮層(getComputedStyle + getBoundingClientRect),期望值由本檔照規格算、不 import 元件常數 ——
 *         讀元件常數就成了自己驗自己(同 dialog-width-invariant)。
 *   紅: 任一格上限或實際高不符(容差 0.5px / 1px)。
 *       `--selftest` 在同一份夾具的打包檔上做下列破法,各自必須讓指定的格紅、而且破法真的套上了(改寫數 = 那一道寫的 `places`,沒寫 = 1):
 *       (a) available  OVERLAY_AVAILABLE_HEIGHT 改成 100vh(不再讀 popper 的可用高)   → P/H/D 的「不傳」格、P-cap-over 與 C 紅
 *                      (S 不在其中:子選單沒有 collisionPadding、開在右側,可用高本來就 = 視窗高,改成 100vh 量不出差別 —— S 由 (d) 守)
 *       (b) cap        capHeight 不理會 cap(使用端的 maxHeight 失效)               → 所有「傳了 maxHeight」且比可用高小的格紅
 *       (c) list       單行列的 N(OVERLAY_LIST_ROWS.single)從 9 改成 12            → L-list、L-list-half 紅
 *       (c‴) list-described 兩行列的 N(OVERLAY_LIST_ROWS.described)從 5 改成 7    → L-list-described 紅
 *       (c′) list-whole-row  半列公式少了那半列(最後一列切在列與列之間)          → L-list、L-list-half、L-list-described 紅
 *       (c″) list-cap  CommandList 不理會 maxHeight 參數                           → L-list-cap、L-list-cap-tall 紅
 *       (d) submenu    DropdownMenuSubContent 拿掉 maxHeight(修前的缺口)           → S 紅
 *       (e) select-menu-width  SelectMenu 面板拿掉 maxWidth(修前:沒有視窗上限,360 寬時面板 665、右緣超出 313)→ W-select-menu-narrow 紅(W-select-menu-wide 是對照列,照綠)
 *       (e′) dropdown-width / submenu-width  主選單 / 子選單拿掉 maxWidth(修前)→ 各自的 narrow 紅;menu-text-pointer  列裡的字不收指標(修前)→ 兩個 narrow 紅(沒有全文提示)
 *       (f) overflow-names-*  「+N」名單拿掉捲動區 / 觸發點不捲 / 捲動區自己當 Tab 停點  → N-overflow-long 紅
 *       (h) command-dialog-*  外框改回跟著內容 → K-dialog、K-dialog-loading 紅;CommandList 不告訴外框它的上限 → K-dialog-cap 紅
 *       (g) own-layer  樣式表拿掉外殼的 will-change(修前:只有 1.5 倍以上螢幕由 floating-ui 寫) → 每一格都紅(K 除外:對話框不是錨定浮層,沒有定位外殼)
 *       任一種沒改寫到 / 改寫了卻沒紅 = 儀器失效,exit 1。
 *       夾具打包失敗、找不到建置 CSS、浮層沒開起來、可用高讀不到(NaN)= INSTRUMENT-FAIL(exit 1),不是通過也不是產品裁決;
 *       沒有 storybook 建置 = MISSING-BUILD(exit 2)。
 *   綠: 全部格相符。夾具每次從這次 checkout 的原始碼重新打包(lib/storybook-css-fixture.mjs),樣式取指定建置的 preview CSS;
 *       開頁以「浮層本身出現 + 版面連續靜止」為準(openStory),關掉動畫(prefers-reduced-motion)量穩態,不靠固定睡眠。
 *   註: 夾具 = scripts/test-fixtures/overlay-height-cap/fixture.tsx(為什麼不是 story 寫在夾具檔頭)。靜態那一半(高度上限只准從
 *       overlay-geometry.ts 來)在 scripts/gates/browser/overlay-height-ssot-invariant.mjs;Dialog 的高度由 scripts/gates/browser/dialog-height-invariant.mjs 量。
 *
 *   node scripts/gates/browser/overlay-height-cap-invariant.mjs [--build=<storybook 建置目錄>] [--selftest]
 */
import { dirname, isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip, openStory, requireStorybookBuild, StoryRenderInstrumentError } from '../../lib/launch-browser.mjs'
import { FixtureInstrumentError, startStorybookCssFixture } from '../../lib/storybook-css-fixture.mjs'
import { printSelftestLine } from '../../lib/gate-selftest-meta.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const SELFTEST = process.argv.includes('--selftest')
const buildArg = process.argv.find((a) => a.startsWith('--build='))?.slice('--build='.length)
const STATIC = buildArg ? (isAbsolute(buildArg) ? buildArg : join(process.cwd(), buildArg)) : join(REPO, 'storybook-static')
const FIXTURE_SOURCE = 'scripts/test-fixtures/overlay-height-cap/fixture.tsx'
const VIEWPORT = { width: 1280, height: 600 }
/** 規格值(command.spec.md「清單捲動上限(半列原則)」:N = 9、群組上內距 8、標準密度 md 列高 32)—— 刻意不 import 元件常數 */
const LIST_ROWS = 9
// @value-source: packages/design-system/src/tokens/elevation/overlay-geometry.ts:128 「群組上內距 8 都算在內」
const LIST_TOP_PAD_PX = 8
// @value-source: packages/design-system/src/tokens/elevation/overlay-geometry.ts:128 「單行列高 32:N = 8 → 280、N = 9 → 312,取 9(差 12)」
const LIST_ROW_PX = 32
const LIST_CAP_PX = LIST_TOP_PAD_PX + LIST_ROW_PX * (LIST_ROWS + 0.5)
/** 兩行列(選項帶說明):N = 5、列高 = 32 + 標籤與說明間距 2 + 說明一行 12 × 1.3 = 49.6 */
const DESCRIBED_ROWS = 5
// @value-source: packages/design-system/src/tokens/elevation/overlay-geometry.ts:128 「兩行列高 49.6:N = 5 → 280.8、N = 6 → 330.4,取 5(差 19.2)」
const DESCRIBED_ROW_PX = 49.6
const DESCRIBED_CAP_PX = LIST_TOP_PAD_PX + DESCRIBED_ROW_PX * (DESCRIBED_ROWS + 0.5)

/** cap:undefined = 不傳;數字 = px;'<n>rem' = n × 根字級 */
const CASES = [
  { id: 'P-available', q: { case: 'popover' }, what: 'PopoverContent 不傳 maxHeight → 上限 = 可用高' },
  { id: 'P-cap-px', q: { case: 'popover', cap: '200' }, cap: 200, what: 'PopoverContent maxHeight={200} → min(可用高, 200)' },
  { id: 'P-cap-string', q: { case: 'popover', cap: '12rem' }, cap: '12rem', what: 'PopoverContent maxHeight="12rem" → min(可用高, 192)' },
  { id: 'P-cap-over', q: { case: 'popover', cap: '5000' }, cap: 5000, what: 'PopoverContent maxHeight={5000}(比可用高大)→ 可用高(只能往更矮調)' },
  { id: 'H-available', q: { case: 'hover-card' }, what: 'HoverCardContent 不傳 maxHeight → 上限 = 可用高' },
  { id: 'H-cap', q: { case: 'hover-card', cap: '160' }, cap: 160, what: 'HoverCardContent maxHeight={160} → min(可用高, 160)' },
  { id: 'D-available', q: { case: 'dropdown' }, what: 'DropdownMenuContent 不傳 maxHeight → 上限 = 可用高' },
  { id: 'D-cap-px', q: { case: 'dropdown', cap: '150' }, cap: 150, what: 'DropdownMenuContent maxHeight={150} → min(可用高, 150)' },
  { id: 'D-cap-string', q: { case: 'dropdown', cap: '10rem' }, cap: '10rem', what: 'DropdownMenuContent maxHeight="10rem"(2026-11-24 起收字串)→ min(可用高, 160)' },
  { id: 'S-available', q: { case: 'submenu' }, sub: true, what: 'DropdownMenuSubContent 60 項 → 上限 = 可用高、底邊不出視窗、捲到底最後一項看得到' },
  { id: 'L-list', q: { case: 'command-list' }, list: true, what: `CommandList 40 項(有群組標題)→ 清單捲動區上限 = 半列原則 ${LIST_CAP_PX}px、外殼不超過可用高` },
  { id: 'L-list-half', q: { case: 'command-list-plain' }, list: true, half: true, what: `CommandList 40 項(沒有群組標題)→ 上限 ${LIST_CAP_PX}px、捲動區底邊切在第 ${LIST_ROWS + 1} 列的一半` },
  { id: 'L-list-described', q: { case: 'select-menu-described' }, list: true, half: true, listCap: DESCRIBED_CAP_PX, rows: DESCRIBED_ROWS, rowPx: DESCRIBED_ROW_PX, what: `SelectMenu 40 個帶說明的選項(兩行列)→ 上限 ${DESCRIBED_CAP_PX}px、捲動區底邊切在第 ${DESCRIBED_ROWS + 1} 列的一半` },
  { id: 'L-list-cap', q: { case: 'command-list', cap: '200' }, list: true, listCap: 200, what: 'CommandList maxHeight={200} → 清單上限 min(可用高, 200)(比預設矮)' },
  { id: 'L-list-cap-tall', q: { case: 'command-list', cap: '400' }, list: true, listCap: 400, what: 'CommandList maxHeight={400} → 清單上限 min(可用高, 400)(比預設高:取代預設,不是再取小)' },
  { id: 'K-dialog', q: { case: 'command-dialog' }, dialog: true, what: `指令面板只有 3 項 → 外框照樣 = 搜尋列 + 清單上限 ${LIST_CAP_PX}px + 上下框線,不縮` },
  { id: 'K-dialog-loading', q: { case: 'command-dialog-loading' }, dialog: true, what: '指令面板載入中(一項都沒有)→ 外框同高' },
  { id: 'K-dialog-cap', q: { case: 'command-dialog', cap: '200' }, dialog: true, listCap: 200, what: '指令面板的 CommandList maxHeight={200} → 外框跟著變矮' },
  { id: 'C-profile', q: { case: 'profile-card' }, standalone: true, what: 'Popover 裡的 ProfileCard 根元素上限 = 它讀到的可用高' },
  { id: 'N-overflow-long', q: { case: 'overflow-long' }, names: 'scroll', what: '「+N」名單 60 個 → 卡片停在可用高、名單在裡面捲得到最後一個;焦點在 +N 上按 End / Home 捲得動、按 Tab 不會停進卡片' },
  { id: 'N-overflow-short', q: { case: 'overflow-short' }, names: 'fits', what: '對照列:「+N」名單 4 個 → 卡片包住內容、不是捲動區' },
  { id: 'W-select-menu-narrow', q: { case: 'select-menu-long' }, width: 'clamped', viewport: { width: 360, height: 600 }, what: 'SelectMenu 選項字比視窗長、視窗 360 寬 → 面板寬 = 視窗寬 − 2rem、整個在視窗內、長字在列內截斷' },
  { id: 'W-select-menu-wide', q: { case: 'select-menu-long' }, width: 'natural', what: '對照列:同一份選項、視窗 1280 寬 → 面板比上限窄、字不截斷(一般寬度畫面不變)' },
  { id: 'W-dropdown-narrow', q: { case: 'dropdown-long' }, width: 'clamped', fullText: true, viewport: { width: 360, height: 600 }, what: 'DropdownMenu 項目字比視窗長、視窗 360 寬 → 選單寬 = 視窗寬 − 2rem、字在列內截斷、滑過看得到全文' },
  { id: 'W-dropdown-wide', q: { case: 'dropdown-long' }, width: 'natural', what: '對照列:同一份項目、視窗 1280 寬 → 選單比上限窄、字不截斷' },
  { id: 'W-submenu-narrow', q: { case: 'submenu-long' }, width: 'clamped', fullText: true, viewport: { width: 360, height: 600 }, what: '子選單同一條:360 寬 → 寬 = 視窗寬 − 2rem、截斷、滑過看得到全文' },
  { id: 'W-submenu-wide', q: { case: 'submenu-long' }, width: 'natural', what: '對照列:子選單、視窗 1280 寬 → 比上限窄、字不截斷' },
]
/** W 列第一個選項的字(= 夾具 LONG_ISSUES[0];量它所在的元素有沒有截斷) */
const LONG_LABEL = 'PLAT-1204 匯出報表在資料量超過十萬筆時逾時並回傳空白檔案,需調整查詢分頁與背景佇列'

/** 對照組:同一份夾具打包檔上的破法(esbuild 未壓縮的 IIFE;regex 打在常數 / 函式上;改寫數必須正好 = 那一道寫的 `places`,沒寫 = 1) */
const MUTATIONS = [
  { name: 'available', what: 'OVERLAY_AVAILABLE_HEIGHT 改成 100vh', re: /(OVERLAY_AVAILABLE_HEIGHT\d*\s*=\s*)"var\(--radix-popper-available-height, 100vh\)"/g, to: '$1"100vh"', mustFail: ['P-available', 'P-cap-over', 'H-available', 'D-available', 'C-profile'] },
  { name: 'cap', what: 'capHeight 不理會使用端的 cap', re: /(function capHeight\d*\((\w+), (\w+)\) \{\s*)if \(\3 == null \|\| \3 === ""\) return \2;/g, to: '$1return $2;', mustFail: ['P-cap-px', 'P-cap-string', 'H-cap', 'D-cap-px', 'D-cap-string'] },
  { name: 'list', what: '單行列的 N 從 9 改成 12(OVERLAY_LIST_ROWS.single)', re: /(single: )9(, described: )/g, to: '$112$2', mustFail: ['L-list', 'L-list-half'] },
  { name: 'list-described', what: '兩行列的 N 從 5 改成 7', re: /(described: )5( \})/g, to: '$17$2', mustFail: ['L-list-described'] },
  { name: 'list-whole-row', what: '清單預設上限少了半列(最後一列切在列與列之間 —— 半列原則失效)', re: /( \+ \$\{rowHeight\d*\} \/ 2\))/g, to: ')', mustFail: ['L-list', 'L-list-half', 'L-list-described'] },
  { name: 'list-cap', what: 'CommandList 不理會 maxHeight 參數(一律用預設)', re: /(capHeight\d*\(OVERLAY_AVAILABLE_HEIGHT\d*, )maxHeight\d* \?\? (OVERLAY_LIST_MAX_HEIGHT\d*\.single\[\w+\]\))/g, to: '$1$2', mustFail: ['L-list-cap', 'L-list-cap-tall'] },
  { name: 'command-dialog-hug', what: '指令面板的外框改回跟著內容', re: /maxHeight: commandDialogHeight\d*\(\w+, \w+\)/g, to: 'height: "hug"', mustFail: ['K-dialog', 'K-dialog-loading'] },
  { name: 'command-dialog-cap', what: 'CommandList 不告訴指令面板它的上限(外框不跟 maxHeight)', re: /setListCap\d*\?\.\(cap\d*\)/g, to: 'void 0', mustFail: ['K-dialog-cap'] },
  { name: 'submenu', what: 'DropdownMenuSubContent 拿掉 maxHeight(修前的缺口)', re: /(minWidth: DROPDOWN_MENU_MIN_WIDTH_PX\d*), maxHeight: capHeight\d*\(OVERLAY_AVAILABLE_HEIGHT\d*\)/g, /* 2026-12-11 BL-380 L-21:子選單的 180 收成常數 DROPDOWN_MENU_MIN_WIDTH_PX(打包後同名,可能帶數字尾碼) */ to: '$1', mustFail: ['S-available'] },
  { name: 'overflow-names-scroll', what: '「+N」名單拿掉捲動區(修前:超出卡片的被裁掉)', re: /ScrollArea\d*, (\{ ref: namesRef, fillX: true, viewportTabIndex: -1, )/g, to: '"div", $1', mustFail: ['N-overflow-long'] },
  { name: 'overflow-names-keys', what: '「+N」觸發點不捲名單(只有滑鼠捲得到)', re: /onKeyDown: scrollNames/g, to: 'onKeyDown: undefined', mustFail: ['N-overflow-long'] },
  // 三層各自擋得住,要一起拿掉才弄得壞:名單自己寫的 -1、名片的 `useNoTabStops`、Radix 每次重畫把可 Tab 的改成 -1(內容掛好後 `lib/overlay-portal.tsx` 多畫一次,量到放不下才補的捲動區也輪得到)。
  // Radix 那一層只放過捲動區:整個拿掉的話名字自己也可能停得到,紅的就不是這一件
  { name: 'overflow-names-tab-stop', what: '「+N」名單的捲動區自己當 Tab 停點(名單自己寫的 -1、名片那一層的 `useNoTabStops`、Radix 重畫時改 -1 的那一步都不管它;少拿掉一層,剩下的還擋得住)', re: /(ref: namesRef, fillX: true, )viewportTabIndex: -1, |attachNoTabStops\d*\(node\d*\);|(tabbables\d*\.forEach\(\((tabbable\d*)\) => )(\3\.setAttribute\("tabindex", "-1"\)\))/g, places: 3, to: (_, names = '', each, el, set) => each ? `${each}${el}.hasAttribute("data-radix-scroll-area-viewport") || ${set}` : names, mustFail: ['N-overflow-long'] },
  { name: 'select-menu-width', what: 'SelectMenu 面板拿掉 maxWidth(修前:沒有視窗上限)', re: /(: "max\(var\(--radix-popover-trigger-width\), 15rem\)"),\s*maxWidth: OVERLAY_VIEWPORT_MAX_WIDTH\d*/g, to: '$1', mustFail: ['W-select-menu-narrow'] },
  { name: 'dropdown-width', what: 'DropdownMenuContent 拿掉 maxWidth(修前)', re: /maxWidth: OVERLAY_VIEWPORT_MAX_WIDTH\d*,(\s*(?:\/\/[^\n]*\n\s*)*maxHeight: capHeight\d*\(OVERLAY_AVAILABLE_HEIGHT\d*, maxHeight\))/g, to: '$1', mustFail: ['W-dropdown-narrow'] },
  { name: 'submenu-width', what: 'DropdownMenuSubContent 拿掉 maxWidth(修前)', re: /(maxHeight: capHeight\d*\(OVERLAY_AVAILABLE_HEIGHT\d*\)), maxWidth: OVERLAY_VIEWPORT_MAX_WIDTH\d*/g, to: '$1', mustFail: ['W-submenu-narrow'] },
  { name: 'menu-text-pointer', what: 'DropdownMenu 列裡的字不收指標(修前:截斷的字滑過沒有全文)', re: /textTakesPointer && !disabled && "pointer-events-auto"/g, to: 'false', mustFail: ['W-dropdown-narrow', 'W-submenu-narrow'] },
  { name: 'own-layer', css: true, what: '樣式表拿掉定位外殼的 will-change(修前)', re: /(\[data-radix-popper-content-wrapper\]\s*\{\s*)will-change:\s*transform;?/g, to: '$1', mustFail: CASES.filter((c) => !c.dialog).map((c) => c.id) },
]

requireStorybookBuild(join(STATIC, 'index.json'))

let fx
try {
  fx = await startStorybookCssFixture(STATIC, { source: FIXTURE_SOURCE, label: '浮層高度上限夾具', title: '浮層高度上限夾具' })
} catch (error) {
  if (!(error instanceof FixtureInstrumentError)) throw error
  console.error(`✗ ${INSTRUMENT_FAIL_MARKER} ${error.message}(${FIXTURE_SOURCE})`)
  process.exit(1)
}
const browser = await launchBrowserOrSkip({}, { cleanup: () => fx.stop() })
const urlOf = (q) => `${fx.url}?${new URLSearchParams(q).toString()}`
const near = (a, b, tol) => Math.abs(a - b) <= tol
// 整支閘只開一個分頁:沙箱參數 --single-process 下關掉最後一個分頁會連瀏覽器一起收掉(同 dialog-width-invariant);各輪之間換路由攔截,不換分頁
// 1 倍螢幕:1.5 倍以上 floating-ui 自己會替外殼寫 will-change,量不出樣式表那一條在不在
const page = await browser.newPage({ viewport: VIEWPORT, reducedMotion: 'reduce', deviceScaleFactor: 1 })

const MEASURE = (longLabel) => {
  const c = document.getElementById('oh-content')
  if (!c) return null
  const cs = getComputedStyle(c)
  const r = c.getBoundingClientRect()
  const px = (v) => parseFloat(v)
  const list = (() => {
    const sa = c.querySelector('[cmdk-list]')?.closest('[data-layout-region="unbounded"]')
    if (!sa) return null
    const box = sa.getBoundingClientRect()
    const rows = [...sa.querySelectorAll('[cmdk-item]')].map((el) => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom } })
    return { maxH: px(getComputedStyle(sa).maxHeight), h: box.height, bottom: box.bottom, rows }
  })()
  const standalone = (() => {
    const p = document.getElementById('oh-standalone')
    if (!p) return null
    const s = getComputedStyle(p)
    return { maxH: px(s.maxHeight), avail: px(s.getPropertyValue('--radix-popper-available-height')), h: p.getBoundingClientRect().height }
  })()
  // W 列:長選項的字所在的最內層元素(找字,不靠 class);截斷 = 內容比框寬 / 高,省略號 = text-overflow 或單行 line-clamp
  const label = (() => {
    const el = [...c.querySelectorAll('[cmdk-item] *, [role="menuitem"] *')].filter((e) => e.textContent === longLabel).pop()
    if (!el) return null
    const s = getComputedStyle(el)
    const b = el.getBoundingClientRect()
    return { left: b.left, top: b.top, bottom: b.bottom, right: b.right, truncated: el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1, ellipsis: s.textOverflow === 'ellipsis' || s.webkitLineClamp === '1' }
  })()
  const shell = c.closest('[data-radix-popper-content-wrapper]')
  return { layer: shell && getComputedStyle(shell).willChange, dpr: window.devicePixelRatio, avail: px(cs.getPropertyValue('--radix-popper-available-height')), maxH: px(cs.maxHeight), maxHraw: cs.maxHeight, h: r.height, inner: c.clientHeight, top: r.top, bottom: r.bottom,
    left: r.left, right: r.right, w: r.width, vw: window.innerWidth,
    vh: window.innerHeight, rootFs: px(getComputedStyle(document.documentElement).fontSize), list, standalone, label }
}
/** 子選單捲到底,回傳最後一項與內容框的位置 */
const SCROLL_TO_END = () => {
  const c = document.getElementById('oh-content')
  const v = c?.querySelector('[data-radix-scroll-area-viewport]')
  if (!v) return { viewport: false }
  v.scrollTop = v.scrollHeight
  const items = c.querySelectorAll('[role="menuitem"]')
  const last = items[items.length - 1]
  const lr = last.getBoundingClientRect()
  const cr = c.getBoundingClientRect()
  return { viewport: true, scrollable: v.scrollHeight > v.clientHeight + 1, lastTop: lr.top, lastBottom: lr.bottom, boxTop: cr.top, boxBottom: cr.bottom }
}

/** 「+N」名單:捲到底後最後一個的位置,與捲動區的狀態 */
const NAMES_TO_END = () => {
  const c = document.getElementById('oh-content')
  const box = c.getBoundingClientRect()
  const v = c.querySelector('[data-radix-scroll-area-viewport]')
  const state = { scrollable: !!v && v.scrollHeight > v.clientHeight + 1 }
  if (v) v.scrollTop = v.scrollHeight
  const last = [...c.querySelectorAll('.flex-wrap > *')].pop()?.getBoundingClientRect()
  return { ...state, last: last && { top: last.top, bottom: last.bottom }, boxTop: box.top, boxBottom: box.bottom }
}

const capPx = (cap, rootFs) => (cap == null ? null : typeof cap === 'number' ? cap : parseFloat(cap) * rootFs)

/** 現況那一趟判過的每一格;途中以「沒量到」停下時,已經有的產品紅從這裡印 */
let judged = []
/** 跑一輪全部格;mutation 有給時改寫夾具打包檔。回傳每格判定與改寫數。儀器失效直接丟 StoryRenderInstrumentError。 */
async function runAll(mutation = null) {
  await page.unrouteAll({ behavior: 'wait' })
  let rewrites = 0
  if (mutation) {
    await page.route((u) => u.pathname.endsWith(mutation.css ? '.css' : '/fixture.js'), async (route) => {
      const res = await route.fetch()
      const body = await res.text()
      rewrites = (body.match(mutation.re) ?? []).length
      return route.fulfill({ response: res, body: body.replace(mutation.re, mutation.to), headers: { ...res.headers(), 'content-type': mutation.css ? 'text/css' : 'application/javascript' } })
    })
  }
  const rows = []
  if (!mutation) judged = rows
  for (const c of CASES) {
    await page.setViewportSize(c.viewport ?? VIEWPORT)
    await openStory(page, urlOf(c.q), { waitFor: c.dialog ? '[role="dialog"]' : '#oh-content', settleFrames: 5, notFound: fx.notFound, label: `夾具 ${c.id}` })
    if (c.dialog) {
      // 指令面板不是錨定浮層:沒有定位外殼與可用高變數,只量外框。應有的高 = 搜尋列 + 清單上限 + 上下框線;搜尋列與框線當場量,不在這裡另寫數字
      const g = await page.evaluate(() => {
        const dialog = document.querySelector('[role="dialog"]'), search = dialog?.querySelector('[cmdk-input-wrapper]')
        if (!search) return null
        const cs = getComputedStyle(dialog)
        return { height: dialog.getBoundingClientRect().height, search: search.getBoundingClientRect().height, borders: parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth) }
      })
      if (!(g?.search > 0)) throw new StoryRenderInstrumentError({ storyId: `夾具 ${c.id}`, url: urlOf(c.q), kind: 'missing-search-row', reason: '指令面板裡找不到搜尋列([cmdk-input-wrapper])—— 算不出外框應有的高', failedRequests: [] })
      const wantH = g.search + (c.listCap ?? LIST_CAP_PX) + g.borders
      rows.push({ id: c.id, what: c.what, ok: near(g.height, wantH, 0.5), detail: `外框 ${g.height.toFixed(1)}、應為 ${wantH}(搜尋列 ${g.search}、框線 ${g.borders})` })
      continue
    }
    const m = await page.evaluate(MEASURE, LONG_LABEL)
    if (!m) throw new StoryRenderInstrumentError({ storyId: `夾具 ${c.id}`, url: urlOf(c.q), kind: 'missing-overlay', reason: '等到 #oh-content 之後量測當下它不在了', failedRequests: [] })
    if (!Number.isFinite(m.avail) || m.avail <= 0) {
      throw new StoryRenderInstrumentError({ storyId: `夾具 ${c.id}`, url: urlOf(c.q), kind: 'no-available-height', reason: `浮層上讀不到 --radix-popper-available-height(實得 ${m.avail})—— 不在 Radix popper 裡,量不到「可用高」`, failedRequests: [] })
    }
    if (m.dpr !== 1) throw new StoryRenderInstrumentError({ storyId: `夾具 ${c.id}`, url: urlOf(c.q), kind: 'precondition', reason: `要在 1 倍螢幕量,實得 ${m.dpr}`, failedRequests: [] })
    const problems = []
    if (m.layer !== 'transform') problems.push(`定位外殼的 will-change 是 ${m.layer}(應為 transform:沒有自己的圖層,螢幕倍率不到 1.5 時底下的捲動區可能捲不動)`)
    const cp = capPx(c.cap, m.rootFs)
    const want = cp == null ? m.avail : Math.min(m.avail, cp)
    if (!near(m.maxH, want, 0.5)) problems.push(`上限 ${m.maxHraw} ≠ ${want.toFixed(1)}px(可用高 ${m.avail}${cp == null ? '' : `、maxHeight ${cp}px`})`)
    if (c.width) {
      // 寬的上限 = 視窗寬 − 2rem(規格值,不 import OVERLAY_VIEWPORT_MAX_WIDTH)
      const wCap = m.vw - 2 * m.rootFs
      if (!m.label) throw new StoryRenderInstrumentError({ storyId: `夾具 ${c.id}`, url: urlOf(c.q), kind: 'missing-label', reason: `面板裡找不到字為「${LONG_LABEL}」的元素 —— 夾具與閘的 LONG_LABEL 對不上`, failedRequests: [] })
      if (m.left < -0.5 || m.right > m.vw + 0.5) problems.push(`面板 ${m.left.toFixed(1)}–${m.right.toFixed(1)} 超出視窗 0–${m.vw}`)
      if (m.label.right > m.right + 0.5) problems.push(`選項字右緣 ${m.label.right.toFixed(1)} 凸出面板右緣 ${m.right.toFixed(1)}`)
      if (c.width === 'clamped') {
        if (!near(m.w, wCap, 0.5)) problems.push(`面板寬 ${m.w.toFixed(1)} ≠ 視窗寬 − 2rem = ${wCap}(選項字比視窗長,應被夾住)`)
        if (!(m.label.truncated && m.label.ellipsis)) problems.push(`長選項沒有在列內截斷(截斷 ${m.label.truncated}、省略號 ${m.label.ellipsis})`)
        if (c.fullText) {
          // 滑過截斷的字 → 全文提示(夾具的停留時間 500ms);提示的字要跟選項一樣長
          const y = (m.label.top + m.label.bottom) / 2
          await page.mouse.move(m.label.left + 40, y)
          await page.mouse.move(m.label.left + 48, y, { steps: 4 })
          const shown = await page.waitForFunction((t) => [...document.querySelectorAll('[role="tooltip"]')].some((e) => e.textContent === t), LONG_LABEL, { timeout: 3000, polling: 'raf' }).then(() => true, () => false)
          if (!shown) problems.push('滑過截斷的字沒有出現全文提示')
          await page.mouse.move(1, 1, { steps: 4 })
        }
      } else {
        if (!(m.w < wCap - 0.5)) problems.push(`一般寬度:面板寬 ${m.w.toFixed(1)} 碰到上限 ${wCap}(上限不該作用)`)
        if (m.label.truncated) problems.push('一般寬度:長選項被截斷(上限不該作用)')
      }
    } else if (c.list) {
      // 清單的上限:傳 maxHeight = min(可用高, 此值);不傳 = 半列原則(也經 capHeight,一般視窗裡可用高比它大)
      const listWant = Math.min(m.avail, c.listCap ?? LIST_CAP_PX)
      if (!m.list) problems.push('找不到 CommandList 的捲動區')
      else {
        if (!near(m.list.maxH, listWant, 0.5)) problems.push(`清單捲動區上限 ${m.list.maxH}px ≠ ${listWant}`)
        if (!near(m.list.h, listWant, 1)) problems.push(`清單捲動區實際高 ${m.list.h.toFixed(1)} ≠ ${listWant}(40 項應被夾住)`)
        if (c.half) {
          // 捲在頂端時,跨過捲動區底邊的那一列:底邊 − 列頂 = 半列
          const cut = m.list.rows.find((r) => r.top < m.list.bottom - 0.5 && r.bottom > m.list.bottom + 0.5)
          if (!cut) problems.push(`捲動區底邊 ${m.list.bottom.toFixed(1)} 沒有切在任何一列中間(落在列與列之間)`)
          else {
            const idx = m.list.rows.indexOf(cut) + 1
            const n = c.rows ?? LIST_ROWS
            if (idx !== n + 1 || !near(m.list.bottom - cut.top, (cut.bottom - cut.top) / 2, 1)) problems.push(`捲動區底邊切在第 ${idx} 列的 ${(m.list.bottom - cut.top).toFixed(1)} / ${(cut.bottom - cut.top).toFixed(1)}px,應切在第 ${n + 1} 列的一半`)
            if (!near(cut.bottom - cut.top, c.rowPx ?? LIST_ROW_PX, 0.5)) problems.push(`列高 ${(cut.bottom - cut.top).toFixed(1)} ≠ ${c.rowPx ?? LIST_ROW_PX}(標準密度 md)`)
          }
        }
      }
      if (m.h > m.avail + 0.5) problems.push(`外殼高 ${m.h.toFixed(1)} 超過可用高 ${m.avail}`)
    } else if (c.standalone) {
      if (!m.standalone) problems.push('找不到 ProfileCard 根元素')
      else {
        if (!near(m.standalone.maxH, m.standalone.avail, 0.5)) problems.push(`ProfileCard 上限 ${m.standalone.maxH} ≠ 它讀到的可用高 ${m.standalone.avail}`)
        // 實際高 = min(自己的上限, 外殼內框高)—— Popover 外殼上下各 1px 框線,內框比可用高少 2px
        const fit = Math.min(m.standalone.maxH, m.inner)
        if (!near(m.standalone.h, fit, 1)) problems.push(`ProfileCard 實際高 ${m.standalone.h.toFixed(1)} ≠ min(上限 ${m.standalone.maxH}, 外殼內框 ${m.inner})(30 個欄位應被夾住)`)
      }
    } else if (c.names) {
      const s = await page.evaluate(NAMES_TO_END)
      if (!s.last) throw new StoryRenderInstrumentError({ storyId: `夾具 ${c.id}`, url: urlOf(c.q), kind: 'missing-names', reason: '卡片裡找不到名單', failedRequests: [] })
      if (c.names === 'scroll') {
        if (!near(m.h, want, 1)) problems.push(`實際高 ${m.h.toFixed(1)} ≠ 上限 ${want.toFixed(1)}`)
        if (!s.scrollable) problems.push('名單超出卡片卻不能捲')
        const top = () => page.evaluate(() => document.querySelector('#oh-content [data-radix-scroll-area-viewport]')?.scrollTop ?? null)
        await page.keyboard.press('Home')
        const home = await top()
        await page.keyboard.press('ArrowDown')
        const down = await top()
        await page.keyboard.press('End')
        const end = await top()
        if (!(home === 0 && down > 0 && end > down)) problems.push(`焦點在 +N 上按 Home / ↓ / End,名單捲到 ${home} / ${down} / ${end}(應為 0、大於 0、更大)`)
        await page.keyboard.press('Tab')
        if (await page.evaluate(() => !!document.getElementById('oh-content')?.contains(document.activeElement))) problems.push('按 Tab 停進了卡片(卡片隨即關掉、焦點遺失;hover-card.spec.md「A11y 預設」Focus)')
      } else {
        if (m.h >= want - 1) problems.push(`4 個名字卻頂到上限 ${want.toFixed(1)}(這一格要量的是放得下)`)
        if (s.scrollable) problems.push('放得下卻捲得動')
      }
      if (!(s.last.bottom <= s.boxBottom + 0.5 && s.last.top >= s.boxTop - 0.5)) problems.push(`最後一個名字 ${s.last.top.toFixed(1)}–${s.last.bottom.toFixed(1)} 不在卡片 ${s.boxTop.toFixed(1)}–${s.boxBottom.toFixed(1)} 內`)
    } else if (!near(m.h, want, 1)) problems.push(`實際高 ${m.h.toFixed(1)} ≠ 上限 ${want.toFixed(1)}(內容比上限高,應被夾住)`)
    if (c.sub) {
      if (m.bottom > m.vh + 0.5) problems.push(`子選單底 ${m.bottom.toFixed(1)} 超出視窗 ${m.vh}`)
      const s = await page.evaluate(SCROLL_TO_END)
      if (!s.viewport) problems.push('子選單沒有捲動區')
      else {
        if (!s.scrollable) problems.push('子選單捲動區捲不動(60 項應超出上限)')
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
        const s2 = await page.evaluate(SCROLL_TO_END)
        if (!(s2.lastBottom <= s2.boxBottom + 0.5 && s2.lastTop >= s2.boxTop - 0.5)) problems.push(`捲到底最後一項 ${s2.lastTop.toFixed(1)}–${s2.lastBottom.toFixed(1)} 不在子選單框 ${s2.boxTop.toFixed(1)}–${s2.boxBottom.toFixed(1)} 內`)
      }
    }
    rows.push({ id: c.id, what: c.what, ok: problems.length === 0, detail: problems.join(';') || `上限 ${m.maxHraw}、實際高 ${m.h.toFixed(1)}、可用高 ${m.avail}${m.list ? `、清單 ${m.list.maxH}/${m.list.h.toFixed(1)}` : ''}${m.standalone ? `、ProfileCard ${m.standalone.maxH}/${m.standalone.h.toFixed(1)}` : ''}${c.width ? `、面板 ${m.left.toFixed(1)}–${m.right.toFixed(1)}(寬 ${m.w.toFixed(1)}、視窗 ${m.vw}、字截斷 ${m.label.truncated})` : ''}` })
  }
  return { rows, rewrites }
}

let exitCode = 0
try {
  if (!SELFTEST) {
    const { rows } = await runAll()
    for (const r of rows) console.log(`${r.ok ? '✓' : '✗'} ${r.id} ${r.what} | ${r.detail}`)
    const bad = rows.filter((r) => !r.ok)
    console.log(bad.length ? `\n✗ overlay-height-cap-invariant:${bad.length} / ${rows.length} 格不符(規格:packages/design-system/src/tokens/elevation/elevation.spec.md「浮層高度上限」;W 列 packages/design-system/src/components/SelectMenu/select-menu.spec.md「架構」)` : `\n✓ overlay-height-cap-invariant:${rows.length} 格全部相符`)
    exitCode = bad.length ? 1 : 0
  } else {
    const verdicts = []
    for (const mutation of MUTATIONS) {
      const { rows, rewrites } = await runAll(mutation)
      const red = rows.filter((r) => !r.ok).map((r) => r.id)
      const missed = mutation.mustFail.filter((id) => !red.includes(id))
      const applied = rewrites === (mutation.places ?? 1) // 好幾層都擋得住的那道要一次全改,多改、少改都算沒套上
      verdicts.push({ mutation, red, missed, applied })
      console.log(`${applied && !missed.length ? '✓' : '✗'} 破法 ${mutation.name}(${mutation.what}):改寫 ${rewrites} 處;紅 ${red.length} 格 [${red.join(', ')}]${missed.length ? `;該紅沒紅:${missed.join(', ')}` : ''}`)
    }
    const broken = verdicts.filter((v) => !v.applied || v.missed.length)
    if (broken.length) {
      console.error(`\n✗ overlay-height-cap-invariant --selftest:${broken.length} 種破法沒有套上或沒讓該紅的格紅 —— 這支閘量的不是它宣稱的東西`)
      exitCode = 1
    } else {
      printSelftestLine(`\n✓ overlay-height-cap-invariant --selftest:${MUTATIONS.length} 種破法(可用高改 100vh / 不理會 cap / 單行列的 N 改 12 / 兩行列的 N 改 7 / 少了半列 / CommandList 不理會 maxHeight / 子選單拿掉上限 / SelectMenu 拿掉寬的視窗上限 / 「+N」名單拿掉捲動區、不用鍵盤捲、多一個 Tab 停點 / 定位外殼沒有自己的圖層)各自讓指定的格紅`)
    }
  }
} catch (error) {
  if (!(error instanceof StoryRenderInstrumentError)) throw error
  console.error(`✗ ${error.message}`)
  for (const r of judged.filter((x) => !x.ok)) console.error(`✗ ${r.id} ${r.what} | ${r.detail}`)
  exitCode = 1
} finally {
  await browser.close()
  await fx.stop()
}
process.exit(exitCode)
