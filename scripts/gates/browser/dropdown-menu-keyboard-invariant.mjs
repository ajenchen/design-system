#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#`Esc` 一次只關最內層 「子選單 → 只關這一層、焦點回上一層打開它的那一項(與 `←` 同效果)」
 * @implements packages/design-system/src/components/DropdownMenu/dropdown-menu.spec.md#鍵盤操作 「**收起全部層(含子選單),焦點從開啟選單的那顆鈕往下 / 往上走一站** —— 效果等於在觸發鈕上按 `Tab` / `Shift+Tab`。」
 * @implements packages/design-system/src/components/DropdownMenu/dropdown-menu.spec.md#鍵盤操作 「`Escape` 或選了項目 → 回觸發鈕;點外面 → 留在點的地方」
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#鍵盤移除接力 > 規則 「**焦點不可因 DOM unmount 掉到 `body`**」
 * @implements packages/design-system/src/components/DropdownMenu/dropdown-menu.spec.md#A11y 預設 「焦點停著的那一項被拿掉 → 下一項,沒有就上一項,一項都沒有就停在選單本身。」
 * @implements packages/design-system/src/components/DropdownMenu/dropdown-menu.spec.md#A11y 預設 「變成停用的還停在那一項,沒有說明原因的也一樣,`↑` / `↓` 從那裡往上、往下找(傳了 `loop` 才繞回另一頭)。」
 * @implements packages/design-system/src/components/DropdownMenu/dropdown-menu.spec.md#Item 類型 「列高、留白、整列寬與停用時按了不做事都跟一般項目一樣,不論那個元素原本怎麼排字。」
 * @implements packages/design-system/src/components/DropdownMenu/dropdown-menu.spec.md#Item 類型 「照一般項目畫、放在字的位置,點這一列或按 `Enter` 時替使用者按它。」
 * @implements packages/design-system/src/components/DropdownMenu/dropdown-menu.spec.md#邊界案例 「打開選單的那一下放開,不選項目、選單留著」
 * @implements packages/design-system/src/components/DropdownMenu/dropdown-menu.spec.md#浮層規格 「目前那一項變矮前看得到,變矮後也看得到;自己把它捲走的不拉回來。」
 * @implements packages/design-system/src/components/DropdownMenu/dropdown-menu.spec.md#浮層規格 「子選單照樣開著,反白的還是開它的那一項。」
 * @implements packages/design-system/src/components/Chip/chip.spec.md#menu — 水平捲動 + show-all navigator dropdown 「選單項跟可見的 chip 一起停用,不能從選單改選取」
 * @implements packages/design-system/src/components/DropdownMenu/dropdown-menu.spec.md#Item 類型 「選完就關，焦點回觸發鈕」
 * @implements packages/design-system/src/components/DropdownMenu/dropdown-menu.spec.md#Item 類型 「用滑鼠、`Enter`、空白鍵選都一樣關」
 * @implements packages/design-system/src/components/Menu/menu-item.spec.md#浮層關閉行為 「**關閉**;一次要調好幾組、要連著換來看效果的才明寫留著」
 * @implements packages/design-system/src/components/DropdownMenu/dropdown-menu.spec.md#Item 類型 「才留著:每一項明寫 `onSelect={(e) => e.preventDefault()}`」
 * @font-independent: 選單項包使用端元素那一段的 Range 只取每一列字的左緣與上緣,跟同一個選單裡的一般項目比相對位置;字都靠左排、同一個字級,換字型兩邊一起動
 * @gate-contract
 *   保證: 選單開著時真按鍵的結果符合待辦總帳 B10 / B11 —— 子選單 Esc 每按一次只少一層、焦點回上一層打開它的那一項;
 *         按 Tab / Shift+Tab 收起全部層、焦點落在「選單關著時在觸發鈕上按同一鍵」的落點;AI 浮鈕選單只有 Esc 把焦點還給浮鈕、點外面不搶;
 *         開關外觀的項目(indicator="switch",2026-11-27 H41)整列 = menuitemcheckbox + aria-checked、列尾開關只是畫面(不可聚焦、移出無障礙樹、在列尾),
 *         點字 / 空白鍵 / Enter 都整列切換且選單不關;選單項是使用端的元素(`asChild`:連結、按鈕、自己畫字的元件、沒接 ref 的元件、字或樣式是函式的 router Link)時,列的位置、寬、高、圖示、快捷鍵、字的起點
 *         與滑鼠滑過的樣子跟一般項目一樣;方向鍵走到按 Enter、滑鼠點列尾,元素自己的動作與 onSelect 各跑一次、選單關;停用時怎麼按都不跑元素自己的 onClick
 *   紅: --selftest 以 capture 監聽把 Radix 舊行為造回來(Tab 被吞、Esc 一次全關、點外面後搶回浮鈕),每個情境(E / R / L / Q / T / S / C1 / C2 / F1–F3)都必須判紅;
 *       R 另有修前實跑(2026-12-06,BL-233 升版回歸 D1;同一段送鍵邏輯的探針,建置 = 新鎖檔 dismissable-layer 1.2.2、DS 還沒接
 *       routeEscapeToTopLayer 的 398f16c1):6 輪 6 輪剩 0 層、焦點「更多動作」;修後同一支探針 6 輪 0 輪錯;
 *       L 的對照組在 Radix 各層聽完之後、DS 的保險之前攔下 Esc(只拿掉 DS 的保險)必須判紅(沒有空檔的 Radix 自己會收好,改在 window 攔下);另有修前實跑(2026-12-07,
 *       建置 = 新鎖檔、DS 還沒有 recoverUnhandledEscape 的 edc64ebd):6 輪 6 輪判紅(剩 1 層、焦點「移動到」),修後 6 輪 0 輪錯;
 *       W1 把開關改回可聚焦且在無障礙樹裡(= Switch 自己接點擊的舊寫法)、W2 點了列就送 Esc(= 選了就關)、W3 吞掉整列上的空白鍵 / Enter,三格都必須判紅;
 *       O1–O4 的對照組改的是 DS 原始碼(OWN_MUTANTS,一次一個根因),每一個都必須剛好紅它負責的那幾列、其他列照樣綠;
 *       RM 的對照組改的是 dropdown-menu-item-removal.ts,變成停用那一組改的是 dropdown-menu-disabled-reason.tsx(REMOVAL_MUTANTS,一次一個根因),每一個都必須剛好紅它負責的那幾列、其他列照樣綠;
 *       PR 的對照組改的是 dropdown-menu-keyboard.ts(PRESS_MUTANTS,一次一個根因),同樣剛好紅它負責的那幾列;
 *       story 開不起來或層數 / 焦點量不到 = INSTRUMENT-FAIL,不算通過也不算對照組抓到
 *       QR 的對照組改的是 lib/overlay-focus-return.ts(RETURN_MUTANTS,一次一個根因),同樣剛好紅它負責的那幾列;
 *       SH 的對照組改的是 dropdown-menu-rows.tsx(SHRINK_MUTANTS,一次一個根因),同樣剛好紅它負責的那幾列;
 *   綠: 沒弄壞時必須綠;「下一站」的正確答案由瀏覽器在選單關著時實按一次得出(不由本閘自算),每個情境重開 story,
 *       層數與焦點身分以 waitForFunction 逐影格等到再判,判定式是純函式(判定表 scripts/tests/gates/browser/test-dropdown-menu-keyboard-invariant.mjs,含量不到那幾格)
 *
 * 選單鍵盤不變條件(2026-09-25 user 拍板;待辦總帳 governance/planning/2026-09-25-interaction-and-hover-remediation.md B10 / B11)。
 *
 * SSOT:ds-canonical/references/keyboard-model-canonical.md「彈出框開著時的 Tab 與 Esc」+ dropdown-menu.spec.md「鍵盤操作」。
 *   B10 子選單 Esc:一次只關焦點所在的那一層,焦點回上一層打開它的那一項(= ←);每按一次少一層。
 *   B11 選單開著按 Tab / Shift+Tab:收起全部層,焦點從觸發鈕往下 / 往上走一站(= 在觸發鈕上按 Tab);
 *       AI 浮鈕的右鍵選單:只有 Esc / 選了項目才把焦點還給浮鈕,點外面不搶。
 * 舊行為(Radix 預設):子選單 Esc 一次全關;Tab 被擋掉、選單不動;浮鈕選單關閉一律搶回焦點。
 *
 * 「下一站」的正確答案**不由本閘自己算**(那會是跟元件平行的第二份實作,M37):先在選單**關著**時,
 * 在觸發鈕上按一次真的 Tab / Shift+Tab,記下瀏覽器自己走到哪 —— 那就是答案;再開選單按 Tab 比對。
 *
 * 情境(每個都重開 story;開不起來 = INSTRUMENT-FAIL,不是產品裁決,也絕不算通過):
 *   E  「多層子選單」:鍵盤開到第三層 → Esc ×3,每次等開著的層數降一層,再比對焦點(待辦 → 行動 App 改版 → 移動到 → 更多動作)
 *   R  開到第二層後,同一個工作裡送 → 開第三層、第三層一進 DOM 就送 Esc(= 主執行緒忙時兩鍵排在一起送進來)→ 剩 2 層、焦點「行動 App 改版」。
 *      dismissable-layer 1.2 起只有「上一次重繪時是最上層」的那一層掛 Esc 監聽,新的一層掛上後下面幾層要等重繪才拿掉;這一格把 Esc 釘在那段空檔裡
 *      (E 案的真按鍵落不落在空檔看機器快慢:CI 紅、本機綠;真按鍵一定落在空檔的那一種由 overlay-nested-dismiss 的 O-menu-* 守)。修法 lib/overlay-escape.ts rejudgeLayersOnEscape(BL-1396)
 *   L  反方向的空檔(產品把動畫關掉):開到第二層後,同一段送鍵送 ← 收起第二層、它一離開 DOM 就送 Esc → 0 層、焦點「更多動作」。
 *      沒有收合動畫時,← 當下卸載(減少動態時 DS 多留看不見的一格,不會這樣;2026-12-28 BL-1473 前也是當下卸載);dismissable-layer 1.2 的根那一層要等下一個工作的重繪才掛回 Esc 監聽,
 *      空檔裡的 Esc 沒有任何一層收到、選單不關(0.1.0-beta.161 CI 開合動畫閘 R0「關閉之後 8 秒內目標仍開著」第 8 / 11 輪紅)。
 *      修法 lib/overlay-escape.ts rejudgeLayersOnEscape(所有浮層共用;2026-12-26 BL-1396)。
 *      React 19 起節點離開 DOM 的同一個工作裡就接回監聽,沒有空檔:L 認出這一種,改判「一定有一層接到、主選單照樣關」。這個方向的空檔只有拿 React 18 的建置跑本檔才量得到(CI 的 18 抽驗格沒有這一支);同一道保險在 18 由 escape-and-focus-contract 的 E-coexist-child-esc 守。
 *      dismissable-layer 1.3 起每一層都一直聽、按下時才認誰在最上面,沒有這段空檔:結果要求一樣,量具由「多開一層監聽有沒有變多」認是哪一種(BL-1436)
 *   Q  同上但 Esc 連按三下不等(第二、三下落在前一層的收合動畫中)→ 最後 0 層、焦點在「更多動作」
 *   T  第三層按 Tab → 0 層、焦點 = 關著時在觸發鈕上按 Tab 的落點(「分享」)
 *   S  第一層按 Shift+Tab → 0 層、焦點 = 關著時在觸發鈕上按 Shift+Tab 的落點(「指派給我」)
 *   C1 觸發鈕後面插一個沒寫 tabindex 的可編輯區(contenteditable)→ 按 Tab 的落點 = 它(瀏覽器回報 tabIndex -1 卻會停;H39)
 *   C2 同上但寫了 tabindex="-1" → 落點越過它(照瀏覽器);C1 是修前會紅的那一格(2026-11-27 對照組實跑)
 *   F1 AI 浮鈕 Shift+F10 開選單:浮鈕 aria-controls = 選單 id;按 Tab → 選單關、焦點 = 關著時在浮鈕上按 Tab 的落點
 *      (浮鈕是頁面最後一站時,關著按 Tab 會離開文件 → 正本「頁面上已經沒有下一站時,焦點留在觸發點」,答案 = 浮鈕本身;judgeTabOut)
 *   F2 浮鈕選單按 Esc → 焦點回浮鈕
 *   F3 浮鈕選單開著點外面 → 選單關、焦點**不在**浮鈕上(舊版會搶回)
 *   W1 「開關項」story(聊天室選單):「全寬顯示」與停用的「自動翻譯訊息」兩列都是 menuitemcheckbox + aria-checked,列尾開關狀態一致、
 *      aria-hidden、對它 focus() 拿不到焦點、在字的右邊且離列右緣 ≤ 列的右內距;停用列另要 aria-disabled(判定 judgeSwitchRow)
 *   W2 滑鼠點「全寬顯示」的字 → aria-checked 翻面、選單仍開 1 層、列尾開關跟著翻(judgeRowToggle)
 *   W3 焦點在「全寬顯示」按空白鍵、再按 Enter → 每次都同 W2
 *   W4 「子選單」的列密度(單選,每一項明寫留著):滑鼠選「精簡」、Enter 選「寬鬆」、空白鍵選「標準」→ 每次都選中、兩層選單都還開著(judgeKeptOpen;對照組選完就關必紅)
 *   W5 操作列的段落樣式(單選,沒寫 = 預設):滑鼠、Enter、空白鍵各選一次 → 每次都選中、選單關、焦點回觸發鈕(judgePickedClosed;對照組擋掉關閉 = 2026-12-30 前的寫法,必紅)
 *   CH1 Chip 展示「單選:放不下時的選單」:溢出選單每一項是 menuitem、沒有 menuitemcheckbox 與勾選框,剛好一項帶選中底色(量算繪背景色)= 目前那一類
 *       (item-anatomy.spec.md 規則 B;2026-11-27 前單選也畫勾選項 —— 對照組把角色改回 menuitemcheckbox 必紅)
 *   CH2 同一則選「工程筆記」→ 選單關、那一顆 chip 選中(對照組吞掉選單項點擊必紅)
 *   CH3 Chip 整排停用(單選、多選各一排):⌄ 打得開、選單每一項都停用,點一項選取不變(修前選單項沒接到整排停用,點了照樣改;對照組把那一行接線改回去必紅)。
 *       不用 story:DS 原始碼直接打包進空白頁(同 O1–O4)
 *   O1 選單項是使用端的元素(0.1.0-beta.168;0.1.0-beta.167 的樣子不能掉):同一個選單裡放一列一般項目當答案,連結、按鈕、自己畫字的連結 / 按鈕、沒接 ref 的連結、字是函式、Fragment 各一列(都有圖示與快捷鍵),
 *      每一列的 role、字、左緣、寬、高、字的起點,以及「鍵盤打開選單、滑鼠滑過」時的底色與框都要跟一般項目一樣(judgeOwnElementRow)。不用 story:DS 原始碼直接打包進空白頁(ds-source-harness)
 *   O2 停用的按鈕(按鈕自己有 onClick):有原因的停在它上面按 Enter、空白鍵、再用滑鼠點,自己畫字又沒有原因的由讀屏直接啟動(`click()`,列與裡面的按鈕各一次)→ onClick 一次都沒跑、選單還開著;
 *      旁邊沒停用的同一種按鈕按 Enter 一定要跑到(跑不到 = 沒有眼睛,儀器失效)(judgeDisabledOwnElement)
 *   O3 按下去:方向鍵走到那一列按 Enter、滑鼠點那一列的列尾、讀屏直接按裡面的連結,而且那個連結自己擋掉瀏覽器換頁(用程式換頁的寫法)→ 元素自己的 onClick 跑一次、onSelect 跑一次、選單關(judgeOwnElementPress)
 *   O4 className / style 寫成函式(NavLink):兩個都套用得到(judgeFunctionStyled)
 *   RM 選單開著、焦點(或滑鼠)停在一項上,產品這時把它拿掉(權限變了、藏起來、變成停用)→ 焦點接到該接的那一項、不掉到頁面,再按 ↓ 走得動(REMOVAL_CASES;judgeItemRemoval)。只是變成停用 → 停在原處,`↑` / `↓` 從那裡走。
 *      修前(0.1.0-beta.168 前)除了鎖焦點的選單都掉到頁面、方向鍵從此不動。不用 story:DS 原始碼直接打包進空白頁
 *   PR 選單蓋住指標打開時,打開它的那一下放開(滑鼠、手指、右鍵選單長按)→ 沒選到項目、選單留著(項目自己接 onClick 的也沒跑到,外面只認「點外面」的浮層照樣關);按住拖到某一項再放開 → 選那一項(PRESS_CASES;judgeOpeningPress)。
 *      0.1.0-beta.168 前下拉選單的滑鼠與手指、右鍵選單的長按都會選到指標底下那一項。下拉選單自己給 id(產品可以給),右鍵選單不給。不用 story:DS 原始碼直接打包進空白頁
 *   QR 選單收起後,淡出中又打開、馬上再收起(RETURN_CASES;judgeQuickReturn)→ 收起那一刻焦點就回觸發鈕,不等淡出播完。這幾步期間扣住
 *      上一份內容「卸載時還焦點」的計時器(= 主執行緒忙):修前(2026-12-30 CI 紅過一次)它留下的「已經還過」讓第二次收起略過歸還。不用 story
 *   SH 選單開著時視窗變矮(每次一點、一次很多)→ 目前那一項(子選單開著時 = 開它的那一項)還整列看得到;使用者自己捲走的不拉回(SHRINK_CASES;judgeMenuShrink)。
 *      同一段另有 LOAD_CASES:子選單開在左側、滑鼠停在開它的那一項不動,內容變寬變窄 → 還開著、反白的還是那一項(修前載入完就自己關掉);
 *      MOVE_CASES:滑鼠真的離開(也包括變寬後第一下就離開)、用滾輪捲走、真的移到上一層 → 照平常收(不能為了上一條連這些都擋掉)。
 *      子選單蓋住停著的滑鼠(產品給負的 `sideOffset`),在裡面走一圈、回到同一點再離開 → 還開著(MOVE_LOOP)。
 *      滑鼠停在選單上、用鍵盤走時也一樣,反白不換成別項;滑鼠移上子選單項、馬上按 ↓ 再移開,子選單不打開;子選單剛打開的那一拍滑鼠就移走,子選單關掉。
 *      0.1.0-beta.168 前落在選單外面看不到。不用 story:DS 原始碼直接打包進空白頁
 * 對照組(--selftest):在頁面上掛 capture 監聽把舊行為造回來 ——
 *   Tab 被吞(= Radix 擋 Tab)、Esc 改成「點外面」(= 一次全關)、浮鈕選單**卸載後**下一個 macrotask 把焦點搶回浮鈕
 *   (= 舊 onCloseAutoFocus 的真實時序,不是閘自己睡完再 .focus())—— 每個情境都必須被判紅,儀器才算有效。
 * F3 的「沒被搶回」是負向主張(2026-09-27,M37):不睡固定 400ms,而是等卸載的證據 → 版面靜止 → 焦點連續 10 影格不動才讀。
 *
 * 用法:node scripts/gates/browser/dropdown-menu-keyboard-invariant.mjs [--static=<dir>] [--selftest]
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDirectRun } from '../../lib/direct-run.mjs'
import { bundleDsHarness, compileDsCss, InstrumentError, mountHarness, mutantFor, replaceOnce } from '../../lib/ds-source-harness.mjs'

// ── 純判定(scripts/tests/gates/browser/test-dropdown-menu-keyboard-invariant.mjs 用判定表測這幾支,含「沒量到」那幾格)──

/** 量不到(null / undefined / NaN)不是「沒發生」:一律回 'instrument',由呼叫端以儀器失效紅(M37 第八個形狀) */
const unmeasured = (v) => v === null || v === undefined || (typeof v === 'number' && Number.isNaN(v))

/**
 * Esc 一步:開著的層數必須剛好少一層,焦點落在預期那一項。
 * @returns {'pass'|'fail'|'instrument'}
 */
export function judgeEscStep({ openBefore, openAfter, activeText, expectedText }) {
  if (unmeasured(openBefore) || unmeasured(openAfter) || unmeasured(activeText)) return 'instrument'
  return openAfter === openBefore - 1 && activeText === expectedText ? 'pass' : 'fail'
}

/**
 * Tab / Shift+Tab 離開:全部層都關、焦點落在「關著時在開啟者上按同一個鍵的落點」。
 * 落點本身量不到(關著時按 Tab 沒有落到任何元素)→ 儀器失效:沒有答案就不能宣稱對或錯。
 *
 * **頁面邊緣**(2026-09-26 補):關著時按同一鍵會離開整份文件(瀏覽器把焦點交給網址列,文件裡量到 'BODY')=
 * 頁面上已經沒有下一站。程式碼沒辦法把焦點交給瀏覽器外框,正本對這一格另有明文 ——
 * `ds-canonical/references/keyboard-model-canonical.md`「彈出框開著時按 Tab」:「頁面上已經沒有下一站時,焦點留在觸發點」
 *(待辦總帳 X20,user 2026-09-26 同意清單)。所以這一格的正確答案是**開啟者本身**(triggerKey),不是 'BODY';
 * 焦點掉到 body 在這一格同樣是失敗(焦點遺失)。開啟者身分量不到 → instrument。
 * 舊版本閘把 'BODY' 當答案,AI 浮鈕(頁面最後一個可聚焦元素)那格就要求「焦點遺失」,產品照正本做反而判紅。
 */
export function judgeTabOut({ openAfter, activeKey, expectedKey, triggerKey }) {
  if (unmeasured(openAfter) || unmeasured(activeKey) || unmeasured(expectedKey)) return 'instrument'
  const pageEdge = expectedKey === 'BODY'
  if (pageEdge && (unmeasured(triggerKey) || triggerKey === 'BODY')) return 'instrument'
  const want = pageEdge ? triggerKey : expectedKey
  return openAfter === 0 && activeKey === want ? 'pass' : 'fail'
}

/** 浮鈕選單關閉後焦點:Esc → 必須回浮鈕;點外面 → 必須不在浮鈕上 */
export function judgeFabReturn({ how, openAfter, focusOnFab }) {
  if (unmeasured(openAfter) || typeof focusOnFab !== 'boolean') return 'instrument'
  if (openAfter !== 0) return 'fail'
  if (how === 'escape') return focusOnFab ? 'pass' : 'fail'
  if (how === 'outside') return focusOnFab ? 'fail' : 'pass'
  throw new TypeError(`judgeFabReturn:未知的關法 ${how}`)
}

/**
 * 開關外觀的項目(`DropdownMenuCheckboxItem indicator="switch"`,2026-11-27 H41)的靜態契約:
 * 整列 = `role="menuitemcheckbox"` + `aria-checked`;列尾開關只是畫面 —— 狀態跟整列一致、移出無障礙樹(aria-hidden)、
 * 拿不到焦點(對它呼叫 focus() 後焦點不在它身上)、畫在列尾(在字的右邊,離列右緣不超過列的右內距)。
 * 任一量測值量不到 → 'instrument'(開關元素不存在也算量不到:那是這一格量不到東西,不是產品裁決)。
 */
export function judgeSwitchRow({ role, ariaChecked, switchState, switchHidden, switchFocused, switchAfterLabel, endGap, endGapMax }) {
  if ([role, ariaChecked, switchState, endGap, endGapMax].some(unmeasured)) return 'instrument'
  if (typeof switchHidden !== 'boolean' || typeof switchFocused !== 'boolean' || typeof switchAfterLabel !== 'boolean') return 'instrument'
  if (role !== 'menuitemcheckbox' || (ariaChecked !== 'true' && ariaChecked !== 'false')) return 'fail'
  const mirrors = switchState === (ariaChecked === 'true' ? 'checked' : 'unchecked')
  return mirrors && switchHidden && !switchFocused && switchAfterLabel && endGap >= 0 && endGap <= endGapMax ? 'pass' : 'fail'
}

/**
 * 整列切換一次(點字 / 空白鍵 / Enter):aria-checked 必須翻面、選單仍開著(1 層)、列尾開關跟著翻面。
 * 選單量到已經關了(0 層)= 量到了「選了就關」,判 fail —— 那時列已卸載、切換後的值量不到是它的後果,不是儀器失效。
 */
export function judgeRowToggle({ before, after, openAfter, switchStateAfter }) {
  if (unmeasured(before) || unmeasured(openAfter)) return 'instrument'
  if (openAfter === 0) return 'fail'
  if (unmeasured(after) || unmeasured(switchStateAfter)) return 'instrument'
  if (!['true', 'false'].includes(before) || !['true', 'false'].includes(after)) return 'fail'
  const mirrors = switchStateAfter === (after === 'true' ? 'checked' : 'unchecked')
  return after !== before && openAfter === 1 && mirrors ? 'pass' : 'fail'
}

/** 明寫留著的單選,選了一項:那一項選中、`expectedOpen` 層選單都還開著。關掉了(層數變少)= 量到了「選完就關」,判 fail */
export function judgeKeptOpen({ checked, openAfter, expectedOpen }) {
  if (unmeasured(openAfter) || unmeasured(expectedOpen)) return 'instrument'
  if (openAfter !== expectedOpen) return 'fail'
  if (unmeasured(checked)) return 'instrument'
  return checked === 'true' ? 'pass' : 'fail'
}

/** 沒寫留著的單選,選了一項:觸發鈕換成那一項、選單全關、焦點回觸發鈕。還開著 = 舊寫法,判 fail */
export function judgePickedClosed({ picked, openAfter, focusBack }) {
  if (unmeasured(openAfter)) return 'instrument'
  if (openAfter !== 0) return 'fail'
  if (unmeasured(picked) || unmeasured(focusBack)) return 'instrument'
  return picked && focusBack ? 'pass' : 'fail'
}

/**
 * 單選 Chip 的溢出選單(2026-11-27,item-anatomy.spec.md 規則 B:單選 in dropdown = DropdownMenuItem selected、禁方塊勾):
 * 每一項都是 menuitem(沒有 menuitemcheckbox、選單裡沒有勾選框),而且剛好一項帶選中底色、字 = 目前選中的那顆 chip。
 */
export function judgeChipSingleMenu({ items, checkboxItems, checkboxes, selectedTexts, chipOnText }) {
  if ([items, checkboxItems, checkboxes, chipOnText].some(unmeasured) || !Array.isArray(selectedTexts)) return 'instrument'
  if (items + checkboxItems === 0) return 'instrument'
  return items > 0 && checkboxItems === 0 && checkboxes === 0 && selectedTexts.length === 1 && selectedTexts[0] === chipOnText ? 'pass' : 'fail'
}

/** 整排停用的 Chip 溢出選單:每一項都停用,而且點了之後選中的那幾顆不變 */
export function judgeChipGroupDisabledMenu({ items, disabledItems, before, after }) {
  if ([items, disabledItems, before, after].some(unmeasured) || items === 0) return 'instrument'
  return disabledItems === items && after === before ? 'pass' : 'fail'
}

/** 單選 Chip 溢出選單選了一項:選單關掉(0 層)、那一顆 chip 變成選中 */
export function judgeChipSinglePick({ openAfter, chipOnText, picked }) {
  if (unmeasured(openAfter) || unmeasured(picked)) return 'instrument'
  return openAfter === 0 && chipOnText === picked ? 'pass' : 'fail'
}

/**
 * 選單項是使用端的元素(`asChild`):跟同一個選單裡的一般項目比,role、字、左緣、寬、高、字的起點都一樣(差 0.5px 以內),滑鼠滑過的底色與框也一樣。
 * 一般項目自己量不到 → 沒有答案,'instrument';一般項目量到了、這一列卻不在 → 'fail'(元素接不到選單項的角色)。
 */
export function judgeOwnElementRow({ plain, row }) {
  if (!plain || Object.values(plain).some(unmeasured)) return 'instrument'
  if (!row) return 'fail'
  return row.role === plain.role && row.text === plain.text && row.hover === plain.hover && ['left', 'width', 'height', 'textLeft', 'textTop'].every((k) => Math.abs(row[k] - plain[k]) <= 0.5) ? 'pass' : 'fail'
}

/** 按下去:元素自己的動作一次、onSelect 一次、選單關。走不到那一列 = 兩個都是 0 → 'fail' */
export function judgeOwnElementPress({ ran, selected, openAfter }) {
  if ([ran, selected, openAfter].some(unmeasured)) return 'instrument'
  return ran === 1 && selected === 1 && openAfter === 0 ? 'pass' : 'fail'
}

/** className / style 寫成函式時照樣套用(harness 那一列回粗體與 2px 字距);跟一般項目一樣就是沒套用 → 'fail' */
export function judgeFunctionStyled({ weight, spacing }) {
  if (unmeasured(weight) || unmeasured(spacing)) return 'instrument'
  return weight === '700' && spacing === '2px' ? 'pass' : 'fail'
}

/** 停用的項目:元素自己的 onClick 一次都沒跑、選單還開著。沒停用的那一顆按 Enter 沒跑到 = 量具看不到 onClick,'instrument' */
export function judgeDisabledOwnElement({ ranDisabled, openAfter, ranEnabled }) {
  if (unmeasured(ranDisabled) || unmeasured(openAfter) || ranEnabled !== 1) return 'instrument'
  return ranDisabled === 0 && openAfter === 1 ? 'pass' : 'fail'
}

/** 焦點那一項被拿掉之後落在 `to`(選單項的字,或「選單本身」),再按 ↓ 落在 `down`;拿掉之前焦點不在該在的那一項 = 沒量到。`frames` = 接下來幾格的落點,一格都不能不一樣 */
export function judgeItemRemoval({ before, from, frames, down, expected }) {
  if (unmeasured(before) || before !== from || !frames?.length || frames.some(unmeasured) || unmeasured(down)) return 'instrument'
  return frames.every((at) => at === expected.to) && down === expected.down ? 'pass' : 'fail'
}

/** 打開選單的那一下放開:`under` = 放開前指標底下是不是選單(拖選時 = 那一項),不是就沒量到;`picked` = 選到幾項;`outsideAfter` = 外面的浮層還開著幾個 */
export function judgeOpeningPress({ under, picked, openAfter, outsideAfter = 0, expected }) {
  if (under !== true || unmeasured(picked) || unmeasured(openAfter)) return 'instrument'
  return picked === expected.picked && openAfter === expected.openAfter && outsideAfter === (expected.outsideAfter ?? 0) ? 'pass' : 'fail'
}

/** 淡出中又打開、馬上再收起:`opened` = 收起前那一刻焦點在不在選單裡、`fading` = 收起後它還在淡出(不在 = 沒量到);`at` = 收起那一刻焦點在哪 */
export function judgeQuickReturn({ opened, fading, at }) {
  if (opened !== true || fading !== true || unmeasured(at)) return 'instrument'
  return at === '觸發鈕' ? 'pass' : 'fail'
}

// ── 淡出中又打開、馬上再收起(QR):DS 原始碼直接打包進空白頁 ──
const RETURN_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Button } from '@/design-system/components/Button/button'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/design-system/components/DropdownMenu/dropdown-menu'
let set
function Menu() {
  const [open, setOpen] = React.useState(false); set = setOpen
  return <DropdownMenu open={open} onOpenChange={setOpen}><DropdownMenuTrigger asChild><Button data-ready data-return>更多動作</Button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem>分享</DropdownMenuItem><DropdownMenuItem>移動到</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
}
window.__open = (open) => flushSync(() => set(open))
createRoot(document.getElementById('root')).render(<TooltipProvider><Menu /></TooltipProvider>)
`
const RETURN_AGAIN = '淡出中又打開、馬上再收起 → 收起那一刻焦點就回觸發鈕'
const RETURN_CASES = [{ name: '打開再收起 → 收起那一刻焦點就回觸發鈕', steps: [false] }, { name: RETURN_AGAIN, steps: [false, true, false] }]
const RETURN_MUTANTS = [
  { id: '「已經還過」整個浮層共用一個記號(修前)', red: [RETURN_AGAIN], apply: (src) => replaceOnce(src, /const \[handled\] = React\.useState\(\(\) => new WeakSet<Element>\(\)\)/,
    'const [handled] = React.useState(() => { let on = false; return { add: (_: Element) => { on = true }, has: (_: Element) => on, delete: (_: Element) => { const was = on; on = false; return was } } })') },
]
async function runQuickReturn({ repo, selftest, rec, launchBrowser, settle }) {
  const browser = await launchBrowser(), page = await browser.newPage({ viewport: { width: 1100, height: 640 } })
  try {
    const css = await compileDsCss({ root: repo, extraSources: [RETURN_HARNESS] })
    for (const mutant of selftest ? RETURN_MUTANTS : [null]) {
      const mutate = mutant && mutantFor(repo, 'lib/overlay-focus-return.ts', mutant.apply)
      const code = await bundleDsHarness({ root: repo, harness: RETURN_HARNESS, harnessName: 'dropdown-menu-quick-return-harness.tsx', mutate: mutate ?? undefined })
      mutate?.assertApplied()
      for (const c of RETURN_CASES) {
        const mounted = await mountHarness(page, code, '[data-ready]')
        await page.addStyleTag({ content: css })
        await page.locator('[data-return]').focus()
        await page.keyboard.press('Enter')
        await page.waitForSelector('[role="menu"][data-state="open"]', { timeout: 3000 }).catch(() => { throw new InstrumentError(`${c.name}:選單打不開`) })
        await settle(page, { frames: 20 })
        // 主執行緒忙的時候,計時器會排到按鍵後面:這幾步期間先扣住不等時間的計時器(上一份內容「卸載時還焦點」就是),量完再放。
        // 每一步之後等三格,收起才有淡出可量
        const got = await page.evaluate(async (steps) => {
          const inMenu = () => !!document.activeElement?.closest('[role="menu"][data-state="open"]')
          const real = window.setTimeout, held = []
          window.setTimeout = (run, ms, ...args) => (ms ? real(run, ms, ...args) : held.push(() => run(...args)))
          let opened
          for (const [i, open] of steps.entries()) {
            if (i) for (let k = 0; k < 3; k++) await new Promise(requestAnimationFrame)
            opened = inMenu()
            window.__open(open)
            for (let k = 0; k < 5; k++) await null // DS 在 MutationObserver(微任務)裡還焦點
          }
          const at = document.activeElement
          window.setTimeout = real
          const late = held.length
          held.forEach((run) => run())
          return { held: late,  opened, fading: !!document.querySelector('[role="menu"][data-state="closed"]'), at: at?.matches('[data-return]') ? '觸發鈕' : at?.closest('[role="menu"]') ? '淡出中的選單' : '別處' }
        }, c.steps)
        if (c.name === RETURN_AGAIN && !got.held) throw new InstrumentError(`${c.name}:沒扣到「卸載時還焦點」的計時器,量不到這一種`)
        rec(`QR${mutant ? `(${mutant.id})` : ''} ${c.name}`, judgeQuickReturn(got), `收起那一刻焦點在${got.at}(收起前${got.opened ? '在' : '不在'}選單裡、收起後${got.fading ? '還在淡出' : '已經不在'})`, { sabotaged: !!mutant?.red.includes(c.name) })
        mounted.dispose()
      }
    }
  } catch (error) {
    if (!(error instanceof InstrumentError)) throw error
    rec('QR', 'instrument', error.message)
  }
  return browser
}

// ── 打開選單的那一下放開(PR):DS 原始碼直接打包進空白頁;項目寬到左右放不下、多到上下放不下 → 選單蓋住指標 ──
const PRESS_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Button } from '@/design-system/components/Button/button'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { ContextMenu, ContextMenuTrigger, ContextMenuContent } from '@/design-system/components/ContextMenu/context-menu'
import { Popover, PopoverTrigger, PopoverContent } from '@/design-system/components/Popover/popover'
const files = Array.from({ length: 30 }, (_, i) => <DropdownMenuItem key={i} onSelect={() => { window.__picked++ }}>{'第三季各區業績與成本分析報告(含附件與會議紀錄)'.repeat(4) + (i + 1)}</DropdownMenuItem>)
const MENUS = {
  下拉: <DropdownMenu><DropdownMenuTrigger asChild><Button data-press>最近開過的檔案</Button></DropdownMenuTrigger><DropdownMenuContent id="recent-files" side="right">{files}</DropdownMenuContent></DropdownMenu>,
  // 項目自己接 onClick(不走 onSelect);旁邊開著一個只認「點外面」的浮層(產品擋掉了「焦點移走就關」)
  自己接: <><Popover defaultOpen><PopoverTrigger asChild><button type="button">來源</button></PopoverTrigger><PopoverContent data-outside aria-label="來源" onFocusOutside={(event) => event.preventDefault()}>來源清單</PopoverContent></Popover>
    <DropdownMenu><DropdownMenuTrigger asChild><Button data-press>最近開過的檔案</Button></DropdownMenuTrigger><DropdownMenuContent side="right">{files.map((file) => React.cloneElement(file, { onSelect: undefined, onClick: file.props.onSelect }))}</DropdownMenuContent></DropdownMenu></>,
  右鍵: <ContextMenu><ContextMenuTrigger asChild><button type="button" data-press>合約.pdf</button></ContextMenuTrigger><ContextMenuContent>{files}</ContextMenuContent></ContextMenu>,
}
const root = createRoot(document.getElementById('root')); let n = 0
window.__show = (menu) => { window.__picked = 0; flushSync(() => root.render(<TooltipProvider key={++n}><div style={{ padding: '300px 0 0 330px' }}>{MENUS[menu]}</div></TooltipProvider>)) }
root.render(<p data-ready>空的</p>)
`
const PRESS_FILE = 'components/DropdownMenu/dropdown-menu-keyboard.ts'
const STAYS = { picked: 0, openAfter: 1, outsideAfter: 0 }
const PRESS_OWN = '下拉選單,項目自己接 onClick,手指點一下 → 沒跑到、留著,外面的浮層照樣關'
const PRESS_CASES = [
  { name: '下拉選單,滑鼠按一下 → 沒選到、留著', menu: '下拉', by: '滑鼠', expected: STAYS },
  { name: '下拉選單,手指點一下 → 沒選到、留著', menu: '下拉', by: '手指', expected: STAYS },
  { name: PRESS_OWN, menu: '自己接', by: '手指', expected: STAYS },
  { name: '右鍵選單,手指長按 → 沒選到、留著', menu: '右鍵', by: '手指', expected: STAYS },
  { name: '下拉選單,按住拖到一項再放開 → 選那一項', menu: '下拉', by: '拖過去', expected: { picked: 1, openAfter: 0, outsideAfter: 0 } },
]
const PRESS_MUTANTS = [
  { id: '下拉選單沒接上(修前)', apply: (src) => replaceOnce(src, /\n {6}ignoreOpeningRelease\(e\.[^\n]*/, ''), red: ['下拉選單,滑鼠按一下 → 沒選到、留著', '下拉選單,手指點一下 → 沒選到、留著', PRESS_OWN] },
  { id: '只擋滑鼠放開,不擋手指放開後補的 click(修前的右鍵選單)', apply: (src) => replaceOnce(src, /\n {2}doc\.addEventListener\('click', onClick, true\)/, ''), red: ['下拉選單,手指點一下 → 沒選到、留著', PRESS_OWN, '右鍵選單,手指長按 → 沒選到、留著'] },
  { id: '不擋冒泡,只讓 Radix 不選', apply: (src) => replaceOnce(src, /\n {4}event\.stopPropagation\(\)\n {4}doc\.body\.click\(\)/, ''), red: [PRESS_OWN] },
  { id: '擋掉的那一下沒有改送給 body', apply: (src) => replaceOnce(src, /\n {4}doc\.body\.click\(\)/, ''), red: [PRESS_OWN] },
  { id: '只認沒有自己給 id 的選單(拿觸發鈕的 aria-controls 找就是這樣)', apply: (src) => replaceOnce(src, /\[role="menu"\]'\)\n/, `[role="menu"][id^="radix-"]')\n`), red: ['下拉選單,滑鼠按一下 → 沒選到、留著', '下拉選單,手指點一下 → 沒選到、留著'] },
  { id: '不看拖了多遠,放開一律不選', apply: (src) => replaceOnce(src, /< DRAG_ACTIVATION_DISTANCE_PX/, '< Infinity'), red: ['下拉選單,按住拖到一項再放開 → 選那一項'] },
]
/** 四種按法各一列;`selftest` = 逐個弄壞重跑。自己開瀏覽器(要觸控) */
export async function runOpeningPress({ repo, selftest, rec, launchBrowser, settle }) {
  const browser = await launchBrowser(), context = await browser.newContext({ viewport: { width: 1100, height: 640 }, hasTouch: true }), pr = await context.newPage()
  try {
    const css = await compileDsCss({ root: repo, extraSources: [PRESS_HARNESS] }), cdp = await context.newCDPSession(pr)
    const touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at.x, y: at.y }] : [] })
    for (const mutant of selftest ? PRESS_MUTANTS : [null]) {
      const mutate = mutant && mutantFor(repo, PRESS_FILE, mutant.apply)
      const code = await bundleDsHarness({ root: repo, harness: PRESS_HARNESS, harnessName: 'dropdown-menu-opening-press-harness.tsx', mutate: mutate ?? undefined })
      mutate?.assertApplied()
      const mounted = await mountHarness(pr, code, '[data-ready]')
      await pr.addStyleTag({ content: css })
      for (const c of PRESS_CASES) {
        await pr.mouse.move(2, 2)
        await pr.evaluate((menu) => window.__show(menu), c.menu)
        await settle(pr, { frames: 10 })
        const box = await pr.locator('[data-press]').boundingBox()
        let at = { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) }
        if (c.by === '手指') await touch('touchStart', at)
        else { await pr.mouse.move(at.x, at.y); await pr.mouse.down() }
        await pr.waitForSelector('[role="menu"][data-state="open"]', { timeout: 3000 }).catch(() => { throw new InstrumentError(`${c.name}:選單打不開`) })
        await settle(pr, { frames: 10 })
        if (c.by === '拖過去') { at = { x: at.x + 40, y: at.y + 80 }; await pr.mouse.move(at.x, at.y, { steps: 5 }) }
        const under = await pr.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('[role="menuitem"]'), at)
        if (c.by === '手指') await touch('touchEnd')
        else await pr.mouse.up()
        await settle(pr, { frames: 20 })
        const got = await pr.evaluate(() => ({ picked: window.__picked, openAfter: document.querySelectorAll('[role="menu"][data-state="open"]').length, outsideAfter: document.querySelectorAll('[data-outside][data-state="open"]').length }))
        rec(`PR${mutant ? `(${mutant.id})` : ''} ${c.name}`, judgeOpeningPress({ ...got, under, expected: c.expected }), `放開前指標底下${under ? '是一項' : '不是選單的項目'};選到 ${got.picked} 項,選單開著 ${got.openAfter} 層,外面的浮層開著 ${got.outsideAfter} 個`, { sabotaged: !!mutant?.red.includes(c.name) })
      }
      mounted.dispose()
    }
  } catch (error) {
    if (!(error instanceof InstrumentError)) throw error
    rec('PR', 'instrument', error.message)
  }
  return browser
}

/** 開著時變矮:`before` / `after` = 目前那一項露在捲動區外面幾 px(0 以下 = 整列看得到);`away` = 變矮前使用者先捲走了,`same` = 變矮後還是同一項,`moved` = 變矮後又被捲了幾 px */
export function judgeMenuShrink({ before, after, moved, away = false, same = true }) {
  if (unmeasured(before) || unmeasured(after) || unmeasured(moved) || away !== before > 0) return 'instrument'
  return same && (away ? moved === 0 : after <= 1) ? 'pass' : 'fail'
}

// ── 選單開著時變矮(SH):DS 原始碼直接打包進空白頁;20 項、反白在下半段,視窗從 700 高變成 300;滑鼠停著、子選單內容自己變寬(LOAD_CASES)也在這裡 ──
const SHRINK_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { ContextMenu, ContextMenuTrigger, ContextMenuContent } from '@/design-system/components/ContextMenu/context-menu'
const PROJECTS = ['行動 App 改版', '官網改版', '客服系統', '會員中心', '資料平台', '內部工具', '行銷活動', '品牌識別', '支付串接', '物流追蹤', '報表中心', '權限管理', '通知中心', '搜尋服務', '簽核流程', '合約管理', '庫存系統', '教育訓練', '法務審閱', '年度規劃']
const rows = (sub) => PROJECTS.map((name, i) => [sub].flat().includes(i) ? <DropdownMenuSub key={name}><DropdownMenuSubTrigger>{name}</DropdownMenuSubTrigger><DropdownMenuSubContent>{rows()}</DropdownMenuSubContent></DropdownMenuSub> : <DropdownMenuItem key={name}>{name}</DropdownMenuItem>)
// 子選單的內容自己載入完:「載入中」換成比較寬的清單;reads = 產品在同一刻讀了版面
const Loading = ({ reads }) => { const [width, set] = React.useState(0), box = React.useRef(null); window.__load = set
  React.useLayoutEffect(() => { if (reads) window.__size = box.current.getBoundingClientRect().width }, [reads, width])
  return <div ref={box}>{width ? <><div style={{ width }} />{PROJECTS.slice(0, 7).map((name) => <DropdownMenuItem key={name}>{name}</DropdownMenuItem>)}</> : <DropdownMenuItem disabled>載入中</DropdownMenuItem>}</div> }
// 選項不動、只有寬度變:選項沒有重畫,滑鼠底下換掉的那一列收得到「離開」
const Stretch = () => { const [width, set] = React.useState(180); window.__load = set; return <div style={{ width }} /> }
const loads = (content, id, count = 5) => <DropdownMenu><DropdownMenuTrigger asChild><button type="button" data-open style={{ position: 'fixed', left: 780, top: 20 }}>移到專案</button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuSub><DropdownMenuSubTrigger {...(id && { id })}>最近的專案</DropdownMenuSubTrigger><DropdownMenuSubContent>{content}</DropdownMenuSubContent></DropdownMenuSub>{rows().slice(0, count)}</DropdownMenuContent></DropdownMenu>
const MENUS = {
  載入: loads(<Loading />), 載入時讀版面: loads(<Loading reads />), 只變寬: loads(<><Stretch />{rows().slice(0, 7)}</>, 'recent' /* 產品自己給開它的那一項 id */), 只變寬上層長: loads(<><Stretch />{rows().slice(0, 5)}</>, 'recent', 20),
  下拉: <DropdownMenu><DropdownMenuTrigger asChild><button type="button" data-open>移到專案</button></DropdownMenuTrigger><DropdownMenuContent>{rows()}</DropdownMenuContent></DropdownMenu>,
  右鍵: <ContextMenu><ContextMenuTrigger asChild><button type="button" data-open>合約.pdf</button></ContextMenuTrigger><ContextMenuContent>{rows()}</ContextMenuContent></ContextMenu>,
  子選單: <DropdownMenu><DropdownMenuTrigger asChild><button type="button" data-open>移到專案</button></DropdownMenuTrigger><DropdownMenuContent>{rows(0)}</DropdownMenuContent></DropdownMenu>,
  開子選單: <DropdownMenu><DropdownMenuTrigger asChild><button type="button" data-open>移到專案</button></DropdownMenuTrigger><DropdownMenuContent>{rows(14)}</DropdownMenuContent></DropdownMenu>,
  蓋住滑鼠: <DropdownMenu><DropdownMenuTrigger asChild><button type="button" data-open>移到專案</button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuSub><DropdownMenuSubTrigger>最近的專案</DropdownMenuSubTrigger><DropdownMenuSubContent sideOffset={-150}>{rows().slice(0, 7)}</DropdownMenuSubContent></DropdownMenuSub>{rows().slice(0, 5)}</DropdownMenuContent></DropdownMenu>,
  // 展開的分組自己也帶 data-state="open",不是開著的選單項
  // 滑鼠底下接連是子選單觸發項
  連著: <DropdownMenu><DropdownMenuTrigger asChild><button type="button" data-open>移到專案</button></DropdownMenuTrigger><DropdownMenuContent>{rows([1, 2, 3, 4, 5, 6, 7, 8])}</DropdownMenuContent></DropdownMenu>,
  分組: <DropdownMenu><DropdownMenuTrigger asChild><button type="button" data-open>移到專案</button></DropdownMenuTrigger><DropdownMenuContent><div data-state="open">{rows().slice(0, 3)}</div>{rows().slice(3)}</DropdownMenuContent></DropdownMenu>,
}
const root = createRoot(document.getElementById('root')); let n = 0
window.__show = (menu) => flushSync(() => root.render(<TooltipProvider key={++n}>{MENUS[menu]}</TooltipProvider>))
root.render(<p data-ready>空的</p>)
`
const SHRINK_FILE = 'components/DropdownMenu/dropdown-menu-rows.tsx'
const SHRINK_MOUSE = ['滑鼠停在一般項上 → 反白的還是同一項', '滑鼠停在接連的子選單項上 → 反白的還是同一項']
const SHRINK_QUICK = '滑鼠移上子選單項、馬上按 ↓ 再移開 → 子選單不打開'
const SHRINK_GAP = '子選單剛打開的那一拍滑鼠就移到下一列 → 子選單關掉'
// 子選單開在左側、滑鼠停在開它的那一項不動,內容變寬(先往右長、蓋到滑鼠,再擺回左邊)
const LOAD_BACK = '左側的子選單變寬又變窄 → 還開著、反白的還是開它的那一項'
const LOAD_MOVED = '左側的子選單變寬後,整份選單又被搬走、滑鼠沒動 → 還開著'
const LOAD_CASES = [
  { name: '左側的子選單載入完變寬 → 還開著', menu: '載入', load: [340] },
  { name: '左側的子選單載入完變寬,產品同時讀了版面 → 還開著', menu: '載入時讀版面', load: [340] },
  { name: LOAD_BACK, menu: '只變寬', load: [340, 180] },
  { name: LOAD_MOVED, menu: '只變寬', load: [340], moved: true },
]
// 上面那條不能連真的移開也擋掉。停在隔壁那一列 = 往子選單斜移的寬限區裡,Radix 不讓它反白,但滑鼠真的到過
const MOVE_LEAVE = '停在隔壁那一列超過寬限時間,再直接離開選單 → 子選單關掉', MOVE_WHEEL = '滾輪把開著子選單的那一項捲走 → 子選單關掉', MOVE_UP = '從子選單的選項直接移到上一層的留白 → 那一項不再反白', MOVE_JUMP = '左側的子選單變寬後,滑鼠第一下就離開選單 → 子選單關掉', MOVE_WHEEL_WIDE = '左側的子選單變寬後,滾輪把開著它的那一項捲走 → 子選單關掉'
// 走過一圈就是真的動過,回到同一點也算;離開子選單不等於離開開它的那一項
const MOVE_LOOP = '子選單蓋住停著的滑鼠,在裡面走一圈、回到同一點再離開 → 子選單還開著'
const MOVE_CASES = [{ name: MOVE_LEAVE, menu: '只變寬', move: 'leave' }, { name: MOVE_WHEEL, menu: '子選單', move: 'wheel' }, { name: MOVE_UP, menu: '只變寬', move: 'up' }, { name: MOVE_JUMP, menu: '只變寬', move: 'jump' }, { name: MOVE_WHEEL_WIDE, menu: '只變寬上層長', move: 'wheel', wide: true }, { name: MOVE_LOOP, menu: '蓋住滑鼠', move: 'loop' }]
const SHRINK_CASES = [
  { name: '下拉選單,一次矮 40 → 反白的還看得到', menu: '下拉', step: 40 },
  { name: '下拉選單,一次矮 400 → 反白的還看得到', menu: '下拉', step: 400 },
  { name: '右鍵選單 → 反白的還看得到', menu: '右鍵', step: 40 },
  { name: '子選單 → 子選單裡反白的還看得到', menu: '子選單', step: 40 },
  { name: '子選單開著 → 開它的那一項還看得到', menu: '開子選單', step: 40 },
  { name: '選單裡有展開的分組 → 反白的還看得到', menu: '分組', step: 40 },
  { name: '滑鼠停在一般項上 → 反白的還是同一項', menu: '下拉', step: 40, mouse: true },
  { name: '滑鼠停在接連的子選單項上 → 反白的還是同一項', menu: '連著', step: 40, mouse: true },
  { name: '自己捲到最上面,反白的在下面 → 不拉回', menu: '下拉', step: 40, away: 'top' },
  { name: '自己捲到最下面,反白的在上面 → 不拉回', menu: '下拉', step: 40, away: 'bottom' },
  { name: SHRINK_QUICK, menu: '子選單', quick: true },
  { name: SHRINK_GAP, menu: '子選單', gap: true },
  ...LOAD_CASES,
  ...MOVE_CASES,
]
const dropSubLeave = (src) => replaceOnce(src, /if \(byKeyboard \|\| stayed\(e\)\) \{ e\.pointerType = 'pen'; return readOnceAs\(e, 'pointerType', 'mouse'\) \} /, '')
const SHRINK_MUTANTS = [
  { id: '不跟(修前)', apply: (src) => replaceOnce(src, /if \(top > -1 && top < height\)/, 'if (false)'), red: SHRINK_CASES.filter((c) => !c.away && !c.quick && !c.gap && !c.load && !c.move).map((c) => c.name) },
  { id: '捲走了也拉回', apply: (src) => replaceOnce(src, /if \(top > -1 && top < height\)/, 'if (row)'), red: SHRINK_CASES.filter((c) => c.away).map((c) => c.name) },
  { id: '不認開著子選單的那一項', apply: (src) => replaceOnce(src, /\[role=menuitem\]\[data-state=open\],/, ''), red: ['子選單開著 → 開它的那一項還看得到'] },
  { id: '開著的不限選單項', apply: (src) => replaceOnce(src, /\[role=menuitem\](?=\[data-state=open\])/, ''), red: ['選單裡有展開的分組 → 反白的還看得到'] },
  { id: '捲動後補發的離開照樣收焦點', file: 'components/DropdownMenu/dropdown-menu.tsx', apply: (src) => dropSubLeave(replaceOnce(src, /if \(byKeyboard \|\| stayed\(e\)\) e\.pointerType = 'pen'; /, '')), red: SHRINK_MOUSE },
  { id: '子選單項的離開照樣收焦點', file: 'components/DropdownMenu/dropdown-menu.tsx', apply: (src) => dropSubLeave(src), red: SHRINK_MOUSE.slice(1) },
  { id: '子選單項的離開整個不理', file: 'components/DropdownMenu/dropdown-menu.tsx', apply: (src) => replaceOnce(src, /return readOnceAs\(e, 'pointerType', 'mouse'\)/, 'return'), red: [SHRINK_QUICK] },
  { id: '子選單自己變寬也算離開', file: 'components/DropdownMenu/dropdown-menu.tsx', apply: (src) => replaceOnce(src, /layer = isPointerStill\(nativeEvent\) && menuOf/, 'layer = false && menuOf'), red: LOAD_CASES.map((c) => c.name) },
  { id: '沒反白的那一列一律不算離開', file: 'components/DropdownMenu/dropdown-menu.tsx', apply: (src) => replaceOnce(src, /if \(!layer \|\| layer === menuOf\(row\)\) return false/, "if (!layer || layer === menuOf(row)) return nativeEvent.type === 'pointerout' && !row.matches('[data-highlighted]')"), red: [MOVE_LEAVE] },
  { id: '滑鼠沒動就一律不算離開', file: 'components/DropdownMenu/dropdown-menu.tsx', apply: (src) => replaceOnce(src, /if \(!layer \|\| layer === menuOf\(row\)\) return false/, "if (!layer || layer === menuOf(row)) return nativeEvent.type === 'pointerout' && isPointerStill(nativeEvent)"), red: [MOVE_WHEEL, MOVE_WHEEL_WIDE] },
  { id: '真的移到另一層也不算離開', file: 'components/DropdownMenu/dropdown-menu.tsx', apply: (src) => replaceOnce(src, /layer = isPointerStill\(nativeEvent\) && menuOf/, 'layer = menuOf'), red: [MOVE_UP] },
  { id: '剛打開的那一拍不補看', file: 'components/DropdownMenu/dropdown-menu-keyboard.ts', apply: (src) => replaceOnce(src, /if \(now && now !== trigger.*\n/, '\n'), red: [SHRINK_GAP] },
  { id: '版面又變了也補', file: 'components/DropdownMenu/dropdown-menu.tsx', apply: (src) => replaceOnce(src, / \|\| \(isPointerStill\(out\) && !menuOf\(out\.relatedTarget\)\)/, ''), red: [LOAD_MOVED] },
  { id: '捲走的也當成版面又變了', file: 'components/DropdownMenu/dropdown-menu.tsx', apply: (src) => replaceOnce(src, /isPointerStill\(out\) && !menuOf\(out\.relatedTarget\)/, 'isPointerStill(out)'), red: [MOVE_WHEEL_WIDE] },
  { id: '走一圈回到同一點當成沒動過', file: 'components/DropdownMenu/dropdown-menu.tsx', apply: (src) => replaceOnce(src, /  document\.addEventListener\('pointermove', [^\n]*\n/, ''), red: [MOVE_LOOP] },
  { id: '外層擋掉冒泡就不知道滑鼠動過', file: 'components/DropdownMenu/dropdown-menu.tsx', apply: (src) => replaceOnce(src, /\{ once: true, capture: true \}/, '{ once: true }'), red: [MOVE_LOOP] },
  { id: '沒算離開的那一次不補', file: 'components/DropdownMenu/dropdown-menu.tsx', apply: (src) => replaceOnce(src, /  document\.addEventListener\('pointerout', next\)\n/, ''), red: [MOVE_JUMP, MOVE_WHEEL_WIDE] },
]
/** 每一種變矮各一列;`selftest` = 逐個弄壞重跑。自己開瀏覽器(要改視窗高) */
export async function runMenuShrink({ repo, selftest, rec, launchBrowser, settle }) {
  const browser = await launchBrowser(), sh = await browser.newPage({ viewport: { width: 1000, height: 700 } })
  try {
    const css = await compileDsCss({ root: repo, extraSources: [SHRINK_HARNESS] })
    const tall = async (height) => { await sh.setViewportSize({ width: 1000, height }); await settle(sh, { frames: 6 }) }
    for (const mutant of selftest ? SHRINK_MUTANTS : [null]) {
      const mutate = mutant && mutantFor(repo, mutant.file ?? SHRINK_FILE, mutant.apply)
      const code = await bundleDsHarness({ root: repo, harness: SHRINK_HARNESS, harnessName: 'dropdown-menu-shrink-harness.tsx', mutate: mutate ?? undefined })
      mutate?.assertApplied()
      const mounted = await mountHarness(sh, code, '[data-ready]')
      await sh.addStyleTag({ content: css })
      // 弄壞時只跑該紅的,加兩格不該紅的當對照
      for (const c of SHRINK_CASES.filter((c) => !mutant || mutant.red.includes(c.name) || c.step === 400 || c.away === 'top')) {
        await tall(700)
        await sh.evaluate((menu) => window.__show(menu), c.menu)
        await sh.mouse.move(980, 680)
        const levels = (count) => sh.waitForFunction((n) => document.querySelectorAll('[role="menu"][data-state="open"]').length === n, count, { timeout: 3000 }).catch(() => { throw new InstrumentError(`${c.name}:選單沒有開到第 ${count} 層`) })
        // 滑鼠先停好,選單才在它底下打開:不移動就不會搶反白、也不會打開子選單
        if (c.mouse) { const at = await sh.locator('[data-open]').boundingBox(); await sh.mouse.move(at.x + 30, at.y + at.height + 70) }
        if (c.move) {
          if (c.move === 'wheel') await tall(300)
          await sh.locator('[data-open]').click(); await levels(1); await settle(sh, { frames: 10 }) // 開場動畫跑完才量位置
          const rows = sh.locator('[role="menuitem"]'), at = await rows.first().boundingBox(), next = await rows.nth(1).boundingBox()
          const lit = () => sh.evaluate(() => ({ open: document.querySelectorAll('[role="menu"][data-state="open"]').length, on: document.querySelector('[role="menuitem"][data-highlighted]')?.textContent ?? '沒有' }))
          // 最後一步往子選單的反方向(捲走那格的子選單在右側):不然 Radix 當成正往子選單移,自己就不收
          // 走一圈那格只走一步:分兩步時,慢的機器會在兩步之間就打開子選單,第二步變成真的移進去,瀏覽器不再補發「沒動的離開」,弄壞也不紅(2026-12-29 CI)
          if (c.move === 'loop') await sh.evaluate(() => {
            let at = null
            window.__left = false
            document.addEventListener('pointermove', (e) => { at = [e.clientX, e.clientY] }, true)
            document.addEventListener('pointerout', (e) => { if (at?.[0] === e.clientX && at[1] === e.clientY && e.target.closest?.('[aria-haspopup="menu"][role="menuitem"]') && e.relatedTarget?.closest?.('[role="menu"]') !== e.target.closest('[role="menu"]')) window.__left = true }, true)
          })
          for (const dx of c.move === 'loop' ? [60] : c.move === 'wheel' && !c.wide ? [60, 20] : [20, 60]) await sh.mouse.move(at.x + dx, at.y + at.height - 4 - (dx === 60 ? 0 : 4))
          await levels(2); await settle(sh, { frames: 20 })
          if (c.move === 'leave' || c.move === 'up') await sh.mouse.move(at.x + 50, at.y + at.height / 2) // 先在這一列裡往子選單走一步:Radix 拿上一步的方向判是不是往子選單移
          if (c.move === 'leave') {
            await sh.mouse.move(at.x + 30, next.y + next.height / 2, { steps: 4 })
            await sh.waitForTimeout(400) // 固定等待:被驗的時間窗(Radix 的寬限 300ms 過了,滑鼠仍停在這一列)
            const seen = await lit()
            if (seen.open !== 2 || seen.on === (await rows.nth(1).textContent())) throw new InstrumentError(`${c.name}:沒有停在寬限區裡(${seen.open} 層開著、反白「${seen.on}」)`)
            await sh.mouse.move(500, 650)
          } else if (c.move === 'up') {
            const inner = sh.locator('[role="menu"][data-state="open"]').nth(1).locator('[role="menuitem"]').nth(1), to = await inner.boundingBox()
            await sh.mouse.move(to.x + to.width - 20, to.y + to.height / 2, { steps: 6 }); await settle(sh, { frames: 6 })
            const seen = await lit()
            if (seen.open !== 2 || seen.on !== (await inner.textContent())) throw new InstrumentError(`${c.name}:沒有移進子選單(反白「${seen.on}」)`)
            await sh.mouse.move(at.x + 60, at.y - 4)
            if (!(await sh.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('[role="menu"]') === document.querySelector('[role="menu"]'), [at.x + 60, at.y - 4]))) throw new InstrumentError(`${c.name}:滑鼠沒有停在上一層選單裡`)
          } else if (c.move === 'jump' || c.wide) {
            await sh.evaluate(() => window.__load(340)); await settle(sh, { frames: 20 })
            // 搬回左邊之後瀏覽器沒重算,還以為滑鼠在子選單裡;不是這樣就沒量到
            if (!(await sh.evaluate(() => { const menu = document.querySelectorAll('[role="menu"][data-state="open"]'); return menu.length === 2 && !!menu[1].querySelector('[role="menuitem"]:hover') }))) throw new InstrumentError(`${c.name}:變寬後瀏覽器記的不是子選單`)
            if (c.wide) await sh.mouse.wheel(0, 120); else await sh.mouse.move(500, 650)
          } else if (c.move === 'loop') {
            const inside = () => sh.evaluate(([x, y]) => !!document.querySelectorAll('[role="menu"][data-state="open"]')[1]?.contains(document.elementFromPoint(x, y)), [at.x + 60, at.y + at.height - 4])
            if (!(await inside())) throw new InstrumentError(`${c.name}:子選單沒有蓋住滑鼠`)
            // 要驗的前提:滑鼠沒動、瀏覽器因為子選單蓋上來補發了一次離開。沒等到就是沒量到,不往下判
            await sh.waitForFunction(() => window.__left, null, { timeout: 3000 }).catch(() => { throw new InstrumentError(`${c.name}:子選單蓋上來後 3 秒內,瀏覽器沒有補發「滑鼠沒動的離開」`) })
            // 頁面外層擋掉移動的冒泡(拖曳區、畫布常這樣寫):照樣要知道滑鼠動過
            await sh.evaluate(() => { window.__stop = (event) => event.stopPropagation(); document.body.addEventListener('pointermove', window.__stop) })
            await sh.mouse.move(at.x + 60, at.y + at.height + 60, { steps: 4 }); await settle(sh, { frames: 4 }); await sh.mouse.move(at.x + 60, at.y + at.height - 4, { steps: 4 }); await settle(sh, { frames: 4 })
            const { open } = await lit()
            if (open !== 2) throw new InstrumentError(`${c.name}:走一圈的時候子選單就關了(${open} 層開著)`)
            await sh.mouse.move(500, 650)
            await sh.evaluate(() => document.body.removeEventListener('pointermove', window.__stop))
          } else await sh.mouse.wheel(0, 120)
          await settle(sh, { frames: 20 })
          const { open, on } = await lit()
          rec(`SH${mutant ? `(${mutant.id})` : ''} ${c.name}`, (c.move === 'up' ? on === '沒有' : open === (c.move === 'loop' ? 2 : 1)) ? 'pass' : 'fail', `${open} 層開著、反白「${on.slice(0, 12)}」`, { sabotaged: !!mutant?.red.includes(c.name) })
          continue
        }
        if (c.load) {
          await sh.locator('[data-open]').click(); await levels(1); await settle(sh, { frames: 10 })
          const row = sh.locator('[role="menuitem"]').first(), at = await row.boundingBox(), now = () => sh.evaluate(() => { const menu = document.querySelectorAll('[role="menu"][data-state="open"]'), box = menu[1]?.getBoundingClientRect(); return { open: menu.length, on: document.activeElement.textContent, right: box && Math.round(box.right), width: box && Math.round(box.width) } })
          await sh.mouse.move(at.x + 20, at.y + 8); await sh.mouse.move(at.x + 60, at.y + at.height - 4) // 變寬時先往右長 160,蓋得到這裡(下半:落在子選單的選項上,不是上緣留白);最後一步往右,不然 Radix 當成正往子選單移、自己就擋掉了
          await sh.waitForFunction(() => document.querySelectorAll('[role="menu"][data-state="open"]').length === 2, null, { timeout: 3000 }).catch(() => { throw new InstrumentError(`${c.name}:子選單沒有打開`) })
          await settle(sh, { frames: 20 })
          const first = await now(), seen = []
          if (first.right > at.x) throw new InstrumentError(`${c.name}:子選單不在左側(右緣 ${first.right},項目左緣 ${Math.round(at.x)})`)
          for (const width of c.load) { await sh.evaluate((to) => window.__load(to), width); await settle(sh, { frames: 20 }); seen.push(await now()) }
          // 觸發鈕換位置 + 視窗通知改大小:選單跟著搬走,滑鼠底下空了
          if (c.moved) { await sh.evaluate(() => { document.querySelector('[data-open]').style.left = '420px'; window.dispatchEvent(new Event('resize')) }); await settle(sh, { frames: 20 }); if (await sh.evaluate(() => !!document.querySelector('[role="menu"]:hover'))) throw new InstrumentError(`${c.name}:滑鼠還在選單上`); seen.push({ ...(await now()), on: first.on /* 這一步只看開著幾層 */ }) }
          if (seen[0].open === 2 && !(seen[0].width > first.width + 100)) throw new InstrumentError(`${c.name}:內容沒有變寬(${first.width} → ${seen[0].width})`)
          rec(`SH${mutant ? `(${mutant.id})` : ''} ${c.name}`, seen.every(({ open, on }) => open === 2 && on === first.on) ? 'pass' : 'fail', seen.map(({ open, on }, i) => `${!i ? '變寬' : c.moved ? '搬走' : '變窄'}:${open} 層開著、反白「${on.slice(0, 12)}」`).join(';'), { sabotaged: !!mutant?.red.includes(c.name) })
          continue
        }
        if (c.menu === '右鍵') await sh.locator('[data-open]').click({ button: 'right' })
        else { await sh.locator('[data-open]').focus(); await sh.keyboard.press('Enter') }
        const press = async (key, times = 1) => { for (let i = 0; i < times; i++) { await sh.keyboard.press(key); await settle(sh, { frames: 2 }) } }
        await levels(1); await settle(sh, { frames: 10 })
        if (c.quick) {
          // 三步在同一個工作裡送完(中間只讓 React 重繪):開啟計時 100 毫秒,分開送會看機器快慢
          await sh.evaluate(async () => {
            const [row, , away] = document.querySelectorAll('[role="menuitem"]'), send = (el, type, over) => { const r = over.getBoundingClientRect(); el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'mouse', clientX: r.left + 30, clientY: r.top + 9, relatedTarget: type === 'pointerout' ? away : null })) }
            const drawn = async () => { for (let i = 0; i < 20; i++) await Promise.resolve() }
            // 中途開過也算(開錯了會自己再關掉,只看最後看不出來)
            window.__most = 0; new MutationObserver(() => { window.__most = Math.max(window.__most, document.querySelectorAll('[role="menu"]').length) }).observe(document.body, { childList: true, subtree: true, attributes: true })
            send(row, 'pointermove', row); await drawn()
            row.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); await drawn()
            send(row, 'pointerout', away); await drawn()
            send(away, 'pointermove', away)
          })
          await sh.waitForTimeout(300) // 固定等待:被驗的時間窗(開啟計時 100ms,過了還是沒打開)
          const open = await sh.evaluate(() => window.__most)
          if (!open) throw new InstrumentError(`${c.name}:沒有看到選單有任何變化`)
          rec(`SH${mutant ? `(${mutant.id})` : ''} ${c.name}`, open === 1 ? 'pass' : 'fail', `最多開到 ${open} 層`, { sabotaged: !!mutant?.red.includes(c.name) })
          continue
        }
        if (c.gap) {
          // 開啟計時一到、子選單剛掛上的同一個工作裡就移走:Radix 在這一拍不理「焦點移到上一層」,真滑鼠要看運氣才撞得到
          await sh.evaluate(() => {
            const [row, away] = document.querySelectorAll('[role="menuitem"]'), real = window.setTimeout, send = (el, type, relatedTarget) => { const r = away.getBoundingClientRect(); el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'mouse', clientX: r.left + 30, clientY: r.top + 9, relatedTarget })) }
            window.__gap = false
            window.setTimeout = (run, ms, ...rest) => real(() => {
              run(...rest)
              if (ms !== 100 || window.setTimeout === real) return
              window.setTimeout = real; send(row, 'pointerout', away); send(away, 'pointermove', null); window.__gap = document.activeElement === away
            }, ms)
            row.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', clientX: 40, clientY: 40 }))
          })
          await sh.waitForFunction(() => window.__gap, null, { timeout: 3000 }).catch(() => { throw new InstrumentError(`${c.name}:沒有在剛打開的那一拍移到下一列`) })
          await sh.waitForTimeout(300) // 固定等待:被驗的時間窗(沒人收就一直開著)
          const open = await sh.evaluate(() => document.querySelectorAll('[role="menu"][data-state="open"]').length)
          rec(`SH${mutant ? `(${mutant.id})` : ''} ${c.name}`, open === 1 ? 'pass' : 'fail', `選單開著 ${open} 層`, { sabotaged: !!mutant?.red.includes(c.name) })
          continue
        }
        if (c.menu === '子選單') { await press('Home'); await press('ArrowRight'); await levels(2); await settle(sh, { frames: 10 }) }
        await press('Home'); await press('ArrowDown', 14)
        if (c.menu === '開子選單') { await press('ArrowRight'); await levels(2); await settle(sh, { frames: 10 }) }
        const read = () => sh.evaluate((parent) => {
          const row = document.querySelector(parent ? '[role="menuitem"][data-state="open"]' : '[role="menuitem"][data-highlighted]'), area = row?.closest('[data-radix-scroll-area-viewport]')
          if (!row) return {}
          const r = row.getBoundingClientRect(), a = area.getBoundingClientRect()
          return { name: row.textContent, under: !!document.querySelector('[role="menuitem"]:hover'), out: Math.round(Math.max(r.bottom - a.bottom, a.top - r.top)), scroll: area.scrollTop }
        }, c.menu === '開子選單')
        if (c.away) {
          await press('Home'); if (c.away === 'top') await press('ArrowDown', 14)
          await tall(420)
          await sh.evaluate((to) => { const area = document.querySelector('[role="menuitem"][data-highlighted]').closest('[data-radix-scroll-area-viewport]'); area.scrollTop = to === 'top' ? 0 : area.scrollHeight }, c.away)
          await settle(sh, { frames: 6 })
        }
        const before = await read()
        for (let height = (c.away ? 420 : 700) - c.step; height > 300; height -= c.step) await tall(height)
        await tall(300)
        const after = await read()
        if (c.mouse && !before.under) throw new InstrumentError(`${c.name}:滑鼠沒有停在選單上`)
        rec(`SH${mutant ? `(${mutant.id})` : ''} ${c.name}`, judgeMenuShrink({ same: after.name === before.name, before: before.out, after: after.out, moved: after.scroll - before.scroll, away: !!c.away }), `${before.name} → ${after.name},露在外面 ${before.out} → ${after.out}px,捲動位置 ${before.scroll} → ${after.scroll}`, { sabotaged: !!mutant?.red.includes(c.name) })
      }
      mounted.dispose()
    }
  } catch (error) {
    if (!(error instanceof InstrumentError)) throw error
    rec('SH', 'instrument', error.message)
  }
  return browser
}

// ── 焦點那一項被拿掉(RM):DS 原始碼直接打包進空白頁 ──
const REMOVAL_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Button } from '@/design-system/components/Button/button'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { ContextMenu, ContextMenuTrigger, ContextMenuContent } from '@/design-system/components/ContextMenu/context-menu'
import { Toolbar, ToolbarItem } from '@/design-system/patterns/action-bar/toolbar'
const NAMES = ['預覽', '下載檔案', '複製連結', '刪除檔案', '封存']
const HOW = { 停用: { disabled: true }, 停用有原因: { disabled: true, disabledReason: '只有管理員可以下載' }, 藏起來: { className: 'hidden' }, 行內藏起來: { style: { display: 'none' } }, 看不見: { className: 'invisible' } }
const items = (now) => NAMES.filter((name) => now[name] !== '拿掉').map((name) => <DropdownMenuItem key={now[name] === '換一份' ? name + '新' : name} {...HOW[now[name]]}>{name}</DropdownMenuItem>)
const trigger = <DropdownMenuTrigger asChild><Button data-trigger>更多動作</Button></DropdownMenuTrigger>
const MENUS = {
  一般: (now) => <DropdownMenu>{trigger}<DropdownMenuContent>{items(now)}</DropdownMenuContent></DropdownMenu>,
  當場寫的函式: (now) => <DropdownMenu onOpenChange={() => {}}>{trigger}<DropdownMenuContent ref={() => {}}>{items(now)}</DropdownMenuContent></DropdownMenu>,
  繞回: (now) => <DropdownMenu>{trigger}<DropdownMenuContent loop>{items(now)}</DropdownMenuContent></DropdownMenu>,
  子選單繞回: (now) => <DropdownMenu>{trigger}<DropdownMenuContent><DropdownMenuSub><DropdownMenuSubTrigger>移動到</DropdownMenuSubTrigger><DropdownMenuSubContent loop>{items(now)}</DropdownMenuSubContent></DropdownMenuSub></DropdownMenuContent></DropdownMenu>,
  鎖焦點: (now) => <DropdownMenu modal>{trigger}<DropdownMenuContent>{items(now)}</DropdownMenuContent></DropdownMenu>,
  子選單: (now) => <DropdownMenu>{trigger}<DropdownMenuContent>
    <DropdownMenuItem>重新命名</DropdownMenuItem>
    {now['移動到'] !== '拿掉' && <DropdownMenuSub><DropdownMenuSubTrigger>移動到</DropdownMenuSubTrigger><DropdownMenuSubContent>{items(now)}</DropdownMenuSubContent></DropdownMenuSub>}
    <DropdownMenuItem>分享</DropdownMenuItem><DropdownMenuItem>加入最愛</DropdownMenuItem>
  </DropdownMenuContent></DropdownMenu>,
  右鍵: (now) => <ContextMenu><ContextMenuTrigger asChild><button type="button" data-trigger>合約.pdf</button></ContextMenuTrigger><ContextMenuContent>{items(now)}</ContextMenuContent></ContextMenu>,
  收進更多: (now) => <div style={{ width: 210 }}><Toolbar aria-label="檔案" size="md">{NAMES.map((name, i) => now[name] === '拿掉' ? null : <ToolbarItem key={name} priority={-i} menuItem={<DropdownMenuItem>{name}</DropdownMenuItem>}><Button variant="tertiary" size="md">{name}</Button></ToolbarItem>)}</Toolbar></div>,
}
const Case = ({ menu }) => { const [now, set] = React.useState({}); window.__change = (next) => flushSync(() => set(next)); return MENUS[menu](now) }
const root = createRoot(document.getElementById('root')); let n = 0
window.__show = (menu) => flushSync(() => root.render(<TooltipProvider key={++n}><div data-case={menu} style={{ padding: 40 }}><Case menu={menu} /></div></TooltipProvider>))
root.render(<p data-ready>空的</p>)
`
const REMOVAL_FILE = 'components/DropdownMenu/dropdown-menu-item-removal.ts'
/** 停著的那一項變成停用:`useDisabledItem`(焦點留著的寫法在 lib/focusable-disabled.ts) */
const HELD_FILE = 'components/DropdownMenu/dropdown-menu-disabled-reason.tsx'
/** 停用並說明原因那一列由 lib/focusable-disabled.ts 接回(畫的當下,早過這裡看節點的增減);換 key 是整個換新,那一支不管 */
const RM_EXPLAINED = '前後三項同時變成停用、說明原因(整顆重掛)→ 還在同一項', RM_FRESH = '前後三項同時換了一份新的(換 key)→ 還在同一項'
const RM_INLINE = '產品把 onOpenChange、ref 當場寫,重畫的同時拿掉那一項 → 下一項'
const RM_OFF = { down: '停著的變停用,下一項也是、再下一項看不見,按 ↓ → 再往下找', up: '停著的變停用,上一項也是,按 ↑ → 再往上找', end: '停著的最後一項變停用,按 ↓ → 不動', sub: '子選單裡停著的變停用,按 ↓ → 子選單的下一項', shift: '停著的變停用,按 Shift+↓ → 不動(跟平常一樣)', loop: '傳了 loop,停著的最後一項變停用、第一項也是,按 ↓ → 繞回第二項', loopSub: '子選單傳了 loop,停著的第一項變停用,按 ↑ → 繞回最後一項', enter: '停著的變停用,按 Enter → 不選、選單不關' }
/** 每一列:哪一種選單、怎麼走到那一項、產品改了什麼、焦點該在哪、再按 ↓(或 `press`)到哪 */
const REMOVAL_CASES = [
  { name: '鍵盤停在中間那一項,被拿掉 → 下一項', menu: '一般', keys: ['ArrowDown', 'ArrowDown'], from: '複製連結', change: { 複製連結: '拿掉' }, to: '刪除檔案', down: '封存' },
  { name: '最後一項被拿掉 → 上一項', menu: '一般', keys: ['End'], from: '封存', change: { 封存: '拿掉' }, to: '刪除檔案', down: '刪除檔案' },
  { name: '拿掉的同時,下一項變停用 → 再往後找', menu: '一般', keys: ['ArrowDown'], from: '下載檔案', change: { 下載檔案: '拿掉', 複製連結: '停用' }, to: '刪除檔案', down: '封存' },
  { name: '每一項都被拿掉 → 選單本身', menu: '一般', keys: [], from: '預覽', change: Object.fromEntries(['預覽', '下載檔案', '複製連結', '刪除檔案', '封存'].map((name) => [name, '拿掉'])), to: '選單本身', down: '選單本身' },
  { name: RM_EXPLAINED, menu: '一般', keys: ['ArrowDown'], from: '下載檔案', change: { 預覽: '停用有原因', 下載檔案: '停用有原因', 複製連結: '停用有原因' }, to: '下載檔案', down: '複製連結' },
  { name: RM_FRESH, menu: '一般', keys: ['ArrowDown'], from: '下載檔案', change: { 預覽: '換一份', 下載檔案: '換一份', 複製連結: '換一份' }, to: '下載檔案', down: '複製連結' },
  { name: '那一項用樣式藏起來 → 下一項', menu: '一般', keys: ['ArrowDown'], from: '下載檔案', change: { 下載檔案: '藏起來' }, to: '複製連結', down: '刪除檔案' },
  { name: '那一項用行內樣式藏起來 → 下一項', menu: '一般', keys: ['ArrowDown'], from: '下載檔案', change: { 下載檔案: '行內藏起來' }, to: '複製連結', down: '刪除檔案' },
  { name: '那一項看不見但還佔位(visibility),下一項也是 → 再往後找', menu: '一般', keys: ['ArrowDown'], from: '下載檔案', change: { 下載檔案: '看不見', 複製連結: '看不見' }, to: '刪除檔案', down: '封存' },
  { name: '別項被拿掉 → 焦點不動', menu: '一般', keys: ['ArrowDown'], from: '下載檔案', change: { 預覽: '拿掉', 複製連結: '拿掉' }, to: '下載檔案', down: '刪除檔案' },
  { name: '滑鼠停著的那一項被拿掉 → 下一項', menu: '一般', hover: '複製連結', from: '複製連結', change: { 複製連結: '拿掉' }, to: '刪除檔案', down: '封存' },
  { name: '鎖焦點的選單 → 同樣是下一項', menu: '鎖焦點', keys: ['ArrowDown'], from: '下載檔案', change: { 下載檔案: '拿掉' }, to: '複製連結', down: '刪除檔案' },
  { name: '子選單裡的一項 → 子選單的下一項', menu: '子選單', keys: ['ArrowDown', 'ArrowRight', 'ArrowDown'], from: '下載檔案', change: { 下載檔案: '拿掉' }, to: '複製連結', down: '刪除檔案' },
  { name: '焦點在子選單裡,整個子選單被拿掉 → 上一層的下一項', menu: '子選單', keys: ['ArrowDown', 'ArrowRight', 'ArrowDown'], from: '下載檔案', change: { 移動到: '拿掉' }, to: '分享', down: '加入最愛' },
  { name: '右鍵選單 → 下一項', menu: '右鍵', keys: ['ArrowDown', 'ArrowDown'], from: '下載檔案', change: { 下載檔案: '拿掉' }, to: '複製連結', down: '刪除檔案' },
  { name: RM_INLINE, menu: '當場寫的函式', keys: ['ArrowDown', 'ArrowDown'], from: '複製連結', change: { 複製連結: '拿掉' }, to: '刪除檔案', down: '封存' },
  { name: '收進「⋯」的按鈕被拿掉 → 上一項', menu: '收進更多', keys: ['End'], from: '封存', change: { 封存: '拿掉' }, to: '刪除檔案', down: '刪除檔案' },
  { off: true, name: RM_OFF.down, menu: '一般', keys: ['ArrowDown'], from: '下載檔案', change: { 下載檔案: '停用', 複製連結: '停用', 刪除檔案: '看不見' }, to: '下載檔案', down: '封存' },
  { off: true, name: RM_OFF.up, menu: '一般', keys: ['ArrowDown', 'ArrowDown', 'ArrowDown'], from: '刪除檔案', change: { 刪除檔案: '停用', 複製連結: '停用' }, to: '刪除檔案', press: 'ArrowUp', down: '下載檔案' },
  { off: true, name: RM_OFF.end, menu: '一般', keys: ['End'], from: '封存', change: { 封存: '停用' }, to: '封存', down: '封存' },
  { off: true, name: RM_OFF.sub, menu: '子選單', keys: ['ArrowDown', 'ArrowRight', 'ArrowDown'], from: '下載檔案', change: { 下載檔案: '停用' }, to: '下載檔案', down: '複製連結' },
  { off: true, name: RM_OFF.shift, menu: '一般', keys: ['ArrowDown'], from: '下載檔案', change: { 下載檔案: '停用' }, to: '下載檔案', press: 'Shift+ArrowDown', down: '下載檔案' },
  { off: true, name: RM_OFF.loop, menu: '繞回', keys: ['End'], from: '封存', change: { 封存: '停用', 預覽: '停用' }, to: '封存', down: '下載檔案' },
  { off: true, name: RM_OFF.loopSub, menu: '子選單繞回', keys: ['ArrowRight'], from: '預覽', change: { 預覽: '停用' }, to: '預覽', press: 'ArrowUp', down: '封存' },
  { off: true, name: RM_OFF.enter, menu: '一般', keys: ['ArrowDown'], from: '下載檔案', change: { 下載檔案: '停用' }, to: '下載檔案', press: 'Enter', down: '下載檔案' },
]
/** 對照組:一次改回一個根因,該紅的剛好是 red 那幾列(REMOVAL_CASES 的 name)。`off` = 變成停用那一組,列與弄壞各跑各的:是兩段互不相干的程式,相乘只會變慢 */
const REMOVAL_MUTANTS = [
  { id: '不接(修前)', apply: (src) => replaceOnce(src, /if \(target\) handFocusTo\(target\)/, ''), red: REMOVAL_CASES.filter((c) => !c.off).map((c) => c.name).filter((name) => name !== '別項被拿掉 → 焦點不動' && name !== RM_EXPLAINED) },
  { id: '一律回選單本身', apply: (src) => replaceOnce(src, /const target = removalRelayTarget\(.*\)\n/, 'const target = menu\n'), red: REMOVAL_CASES.filter((c) => !c.off).map((c) => c.name).filter((name) => !/^(別項|每一項)/.test(name) && name !== RM_EXPLAINED) },
  { id: '停用的也當落點', apply: (src) => replaceOnce(src, /=> !item\.hasAttribute\('data-disabled'\) \|\| /, '=> true || '), red: ['拿掉的同時,下一項變停用 → 再往後找'] },
  { id: '重掛當成拿掉', apply: (src) => replaceOnce(src, /while \(at < start \+ fresh.*\) at\+\+/, ''), red: [RM_FRESH] },
  { id: '只認拿掉、不認藏起來', apply: (src) => replaceOnce(src, / && canTakeFocus\(gone\)/, ''), red: ['那一項用樣式藏起來 → 下一項', '那一項用行內樣式藏起來 → 下一項', '那一項看不見但還佔位(visibility),下一項也是 → 再往後找'] },
  { id: '不看行內樣式', apply: (src) => replaceOnce(src, /, 'style'\]/, ']'), red: ['那一項用行內樣式藏起來 → 下一項'] },
  { id: '只看有沒有盒子、不看 visibility', apply: (src) => replaceOnce(src, /canTakeFocus\(gone\)/, 'gone.getClientRects().length > 0'), red: ['那一項看不見但還佔位(visibility),下一項也是 → 再往後找'] },
  { id: 'ref 拆下就停看、再掛上重來', apply: (src) => replaceOnce(replaceOnce(src, /if \(!menu \|\| watched\.has\(menu\)\) return/, 'if (!menu) return stops.pop()?.()'), /  observer\.observe\(/, '  stops.push(() => observer.disconnect())\n  observer.observe(') + '\nconst stops: (() => void)[] = []\n', red: [RM_INLINE] },
  { off: true, file: HELD_FILE, id: '停用之後照 Radix 找(修前)', apply: (src) => replaceOnce(src, /!explained \}, ref\)/, '!explained }, ref, { enabled: false })'), red: [RM_OFF.down, RM_OFF.up, RM_OFF.end, RM_OFF.sub] }, // 傳了 loop 的兩列不在:Radix 跳去的頭、尾剛好就是繞回的那一項
  { off: true, file: HELD_FILE, id: '停著的停用項按得下去', apply: (src) => replaceOnce(src, /\.\.\.held,/, '...held, onClick: undefined,'), red: [RM_OFF.enter] },
  { id: '子選單的項目算在上一層', apply: (src) => replaceOnce(src, /if \(menuOf\(target\) !== menu\) return/, ''), red: ['子選單裡的一項 → 子選單的下一項', '焦點在子選單裡,整個子選單被拿掉 → 上一層的下一項'] },
]

// ── 選單項是使用端的元素(O1–O4):DS 原始碼直接打包進空白頁 ──
const OWN_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { Settings } from 'lucide-react'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/design-system/components/DropdownMenu/dropdown-menu'
// 產品常見的導覽元件:字由自己畫,傳進來的 children 不收
const NavItem = React.forwardRef(({ button, label, children: _unused, ...props }, ref) => button ? <button ref={ref} type="button" {...props}>{label}</button> : <a ref={ref} href="#settings" {...props}>{label}</a>)
// 沒有用 forwardRef 的導覽元件:React 18 不會把 ref 交給它
const PlainLink = ({ children, ...props }) => <a href="#settings" {...props}>{children}</a>
// 跟 React Router 的 NavLink 一樣:字、className、style 都可以是函式
const call = (value) => (typeof value === 'function' ? value({ isActive: true }) : value)
const NavLink = React.forwardRef(({ children, className, style, ...props }, ref) => <a ref={ref} href="#settings" {...props} className={call(className)} style={call(style)}>{call(children)}</a>)
const ran = (name) => () => { window.__ran.push(name) }
// 用程式換頁的連結都這樣寫:自己擋掉瀏覽器換頁
const go = (name) => (e) => { e.preventDefault(); window.__ran.push(name) }
const picked = (name) => () => { window.__ran.push('選 ' + name) }
window.__ran = []
const row = { startIcon: Settings, shortcut: '⌘,' }
const ROWS = [
  ['一般項目', <DropdownMenuItem {...row}>設定</DropdownMenuItem>],
  ['連結', <DropdownMenuItem {...row} asChild onSelect={picked('連結')}><a href="#settings" onClick={go('連結')}>設定</a></DropdownMenuItem>],
  ['按鈕', <DropdownMenuItem {...row} asChild><button type="button">設定</button></DropdownMenuItem>],
  ['自己畫字的連結', <DropdownMenuItem {...row} asChild onSelect={picked('自己畫字的連結')}><NavItem label="設定" onClick={go('自己畫字的連結')} /></DropdownMenuItem>],
  ['自己畫字的按鈕', <DropdownMenuItem {...row} asChild><NavItem button label="設定" /></DropdownMenuItem>],
  ['沒接 ref 的連結', <DropdownMenuItem {...row} asChild onSelect={picked('沒接 ref 的連結')}><PlainLink onClick={ran('沒接 ref 的連結')}>設定</PlainLink></DropdownMenuItem>],
  ['字是函式', <DropdownMenuItem {...row} asChild><NavLink>{({ isActive }) => (isActive ? '設定' : '其他設定')}</NavLink></DropdownMenuItem>],
  ['Fragment', <DropdownMenuItem {...row} asChild><>設定</></DropdownMenuItem>],
  ['樣式是函式', <DropdownMenuItem {...row} asChild><NavLink className={({ isActive }) => (isActive ? 'font-bold' : '')} style={({ isActive }) => ({ letterSpacing: isActive ? '2px' : 0 })}>設定</NavLink></DropdownMenuItem>],
  ['停用的按鈕', <DropdownMenuItem asChild disabled disabledReason="只有管理員能封存"><button type="button" onClick={ran('停用的按鈕')}>封存專案</button></DropdownMenuItem>],
  ['停用、自己畫字的按鈕', <DropdownMenuItem asChild disabled><NavItem button label="刪除專案" onClick={ran('停用、自己畫字的按鈕')} /></DropdownMenuItem>],
  ['可以按的按鈕', <DropdownMenuItem asChild><button type="button" onClick={ran('可以按的按鈕')}>複製專案連結給團隊成員</button></DropdownMenuItem>],
]
createRoot(document.getElementById('root')).render(<TooltipProvider><DropdownMenu>
  <DropdownMenuTrigger asChild><button type="button" data-trigger>更多動作</button></DropdownMenuTrigger>
  <DropdownMenuContent>{ROWS.map(([name, item]) => React.cloneElement(item, { key: name, 'data-row': name }))}</DropdownMenuContent>
</DropdownMenu></TooltipProvider>)
`
const OWN_ROWS = ['連結', '按鈕', '自己畫字的連結', '自己畫字的按鈕', '沒接 ref 的連結', '字是函式', 'Fragment']
const OWN_DISABLED = ['停用的按鈕', '停用、自己畫字的按鈕']
const OWN_STYLED = '樣式是函式'
const OWN_PRESS = [['連結', 'Enter'], ['自己畫字的連結', 'Enter'], ['沒接 ref 的連結', 'Enter'], ['連結', '點列尾'], ['自己畫字的連結', '點列尾'], ['自己畫字的連結', '按裡面']]
const OWN_FILE = 'components/DropdownMenu/dropdown-menu-own-element.tsx'
/** 對照組:一次改回一個根因,該紅的剛好是 red 那幾格(O1 / O2 / O4 寫列名,O3 寫「列名 按法」) */
const OWN_MUTANTS = [
  { id: '只補 block,不補整列寬與靠左', apply: (src) => replaceOnce(src, /'block w-full text-start'/, "'block'"), red: ['按鈕'] },
  { id: '自己畫字的元件也當選單項', apply: (src) => replaceOnce(src, / && \(typeof own\.type === 'string' \|\| own\.props\.children != null\)/, ''), red: ['自己畫字的連結', '自己畫字的按鈕'] },
  // 接不到 ref 的項目在 Radix 的清單裡是空的、排在最前面,焦點一進選單就丟例外:整份選單的方向鍵都停住,不只它自己
  { id: '沒接 ref 的元件也當選單項', apply: (src) => replaceOnce(src, /takesRef\(own\.type\) && /, ''), red: ['Fragment', '連結 Enter', '自己畫字的連結 Enter', '沒接 ref 的連結 Enter'] },
  { id: '裝不下的元素不替它按', apply: (src) => replaceOnce(src, /if \(!e\.defaultPrevented\) relay\(pressable\(holder\.current\), e\)/, ''), red: ['自己畫字的連結 Enter', '沒接 ref 的連結 Enter', '自己畫字的連結 點列尾'] },
  { id: '替它按的那一下往上傳', apply: (src) => replaceOnce(src, /e\.stopPropagation\(\); (?=relay)/, ''), red: ['沒接 ref 的連結 Enter'] },
  { id: '直接按裡面的連結時不選這一項', apply: (src) => replaceOnce(src, /; relay\(e\.currentTarget\.closest\('\[role\^="menuitem"\]'\), e\)/, ''), red: ['自己畫字的連結 按裡面'] },
  { id: '元素自己擋掉換頁就不選', apply: (src) => replaceOnce(src, /; e\.defaultPrevented = false/, ''), red: ['連結 Enter', '連結 點列尾'] },
  { id: '字是函式時當成一般內容', apply: (src) => replaceOnce(src, /children: through\(own\.props\.children, \(label\) => rowOf\(label as React\.ReactNode\)\)/, 'children: rowOf(own.props.children as React.ReactNode)'), red: ['字是函式'] },
  { id: '樣式是函式時照舊交給 Radix', apply: (src) => replaceOnce(src, /typeof own\.props\.className === 'function' \|\| typeof own\.props\.style === 'function'/, 'false'), red: [OWN_STYLED] },
  { id: '停用時不擋元素自己的 onClick', apply: (src) => replaceOnce(src, /disabled \? blockDisabledSelect : /, ''), red: ['停用的按鈕'] },
  { id: '停用時不擋裡面的元素', apply: (src) => replaceOnce(src, / onClickCapture=\{disabled \? blockInside : undefined\}/, ''), red: ['停用、自己畫字的按鈕'] },
]

// ── Chip 整排停用時的 ⌄ 選單(CH3):DS 原始碼直接打包進空白頁 ──
const CHIP_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Chip, ChipGroup } from '@/design-system/components/Chip/chip'
const CATEGORIES = ['全部', '產品公告', '設計規範', '工程筆記', '客戶案例', '資安通報', '人資公告', '財務報表']
function Row({ type }) {
  const [value, setValue] = React.useState(type === 'multiple' ? ['全部'] : '全部')
  return <div data-chips={type} style={{ width: 320, padding: 16 }}><ChipGroup type={type} layout="menu" disabled value={value} onValueChange={setValue} aria-label="文章分類">{CATEGORIES.map((c) => <Chip key={c} value={c}>{c}</Chip>)}</ChipGroup></div>
}
createRoot(document.getElementById('root')).render(<TooltipProvider><Row type="single" /><Row type="multiple" /></TooltipProvider>)
`
const CHIP_FILE = 'components/Chip/chip.tsx'
/** 對照組 = 修前:選單項不知道整排停用 */
const CHIP_MUTANT = (src) => replaceOnce(src, /const groupDisabled = props\.disabled/, 'const groupDisabled = false')

// ── 瀏覽器量測 ──
const isMain = isDirectRun(import.meta.url)
if (isMain) await main()

async function main() {
  const { startA11yStaticServer } = await import('../../lib/a11y-static-server.mjs')
  const { closeBrowserBetweenRounds, INSTRUMENT_FAIL_MARKER, launchBrowser, openStory, requireFreshStorybookBuild, settleAfterInteraction, StoryRenderInstrumentError, waitForFocusStable } = await import('../../lib/launch-browser.mjs')
  const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../..')
  const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
  const SELFTEST = process.argv.includes('--selftest')
  const root = path.resolve(REPO, arg('static', 'storybook-static'))
  // 建置存在、且不比被驗的原始碼舊:lib/launch-browser.mjs requireFreshStorybookBuild(全部瀏覽器閘同一份;2026-09-27,待辦總帳 C5)
  // dropdown-menu-keyboard.ts / lib/focus-after-trigger.ts:2026-09-26 從 dropdown-menu.tsx 拆出的鍵盤接線與共用落點計算,只改它們時也要擋住舊建置
  // context-menu.tsx:浮鈕的右鍵選單 2026-12-01 起經 ContextMenu(BL-077),F1–F3 量的是它
  requireFreshStorybookBuild(root, ['packages/design-system/src/components/DropdownMenu/dropdown-menu.tsx', 'packages/design-system/src/components/DropdownMenu/dropdown-menu-item-removal.ts', 'packages/design-system/src/components/DropdownMenu/dropdown-menu-disabled-reason.tsx', 'packages/design-system/src/lib/focusable-disabled.ts', 'packages/design-system/src/components/Menu/menu-item.tsx', 'packages/design-system/src/components/Chip/chip.tsx', 'packages/design-system/src/components/Chip/chip.stories.tsx', 'packages/design-system/src/components/DropdownMenu/dropdown-menu-keyboard.ts', 'packages/design-system/src/lib/focus-after-trigger.ts', 'packages/design-system/src/components/DropdownMenu/dropdown-menu.stories.tsx', 'packages/design-system/src/components/AgentPanel/agent-panel-fab.tsx', 'packages/design-system/src/components/ContextMenu/context-menu.tsx'])
  const server = await startA11yStaticServer({ rootDirectory: root, defaultFile: 'iframe.html' })
  process.once('exit', (code) => { if (code && server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', ')) })
  const browser = await launchBrowser(); const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })

  const NESTED = 'design-system-components-dropdownmenu-展示--nested-sub-menu'
  const SWITCH_STORY = 'design-system-components-dropdownmenu-展示--switch-items'
  const SWITCH_TRIGGER = '#storybook-root button:has-text("行動 App 改版")'
  const FAB_STORY = 'design-system-components-agentpanel-展示--fab'
  const TRIGGER = '#storybook-root button:has-text("更多動作")'
  const FAB = 'button[aria-label*="開啟智慧代理"]'
  let failed = 0
  const instrumentFails = []
  /**
   * selftest:被破壞的那幾格判定必須是 fail(舊行為被抓到);沒被破壞的格(`sabotaged: false`)照樣必須 pass(儀器沒瞎)。
   * 正式跑:每一格都必須 pass。
   */
  let sabotagedRed = 0
  const rec = (name, verdict, detail, { sabotaged = true } = {}) => {
    if (verdict === 'instrument') { instrumentFails.push({ scenario: name, detail }); console.log(`✗ ${name}:沒量到(${detail})`); return }
    const expectRed = SELFTEST && sabotaged
    const ok = expectRed ? verdict === 'fail' : verdict === 'pass'
    if (expectRed && ok) sabotagedRed++
    if (!ok) failed++
    console.log(`${ok ? '✓' : '✗'} ${name}${expectRed ? `(對照組,應判紅 → 判成 ${verdict})` : ''}| ${detail}`)
  }

  const open = (id, waitFor) => openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story&demoFocus=off`, { waitFor, settleFrames: 10, notFound: server.notFound })
  const scenario = async (name, id, waitFor, body) => {
    try {
      await open(id, waitFor)
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      console.log(`✗ 情境 ${name}:${error.message}`)
      instrumentFails.push({ scenario: name, detail: error.detail })
      return
    }
    if (SELFTEST) await sabotage()
    try { await body() } catch (error) { rec(name, 'instrument', `量測中斷:${error.message}`) }
  }
  // 對照組:把舊行為造回來(掛在 document capture,先於 Radix 的 Esc 監聽與 React 的事件系統)
  const sabotage = () => page.evaluate(() => {
    document.addEventListener('keydown', (e) => {
      // = Radix 擋 Tab:選單開著時不動(選單關著時不破壞,「關著時按 Tab 的落點」要照樣量得到)
      if (e.key === 'Tab' && document.querySelector('[role="menu"][data-state="open"]')) { e.preventDefault(); e.stopImmediatePropagation() }
      if (e.key === 'Escape' && document.querySelectorAll('[role="menu"][data-state="open"]').length > 1) {
        e.preventDefault(); e.stopImmediatePropagation() // = 子選單 Esc 一次全關(以「點外面」造出)
        document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse', button: 0 }))
      }
    }, true)
    // 浮鈕情境 F3:選單**卸載**後下一個 macrotask 把焦點搶回浮鈕(= 舊 onCloseAutoFocus 的時序:Radix 在 FocusScope 卸載後才還焦點)。
    // 2026-09-27 之前是閘自己在固定睡 400ms 之後 `.focus()` —— 那是閘替對照組動手,證明不了觀測窗蓋得住真正的時序。
    const fab = document.querySelector('button[aria-label*="開啟智慧代理"]')
    new MutationObserver((records) => {
      for (const r of records) for (const n of r.removedNodes) {
        if (n.nodeType === 1 && (n.matches?.('[role="menu"]') || n.querySelector?.('[role="menu"]'))) setTimeout(() => fab?.focus(), 0)
      }
    }).observe(document.documentElement, { childList: true, subtree: true })
  })

  const openCount = () => page.evaluate(() => document.querySelectorAll('[role="menu"][data-state="open"]').length)
  const activeText = () => page.evaluate(() => (document.activeElement?.textContent ?? '').trim() || null)
  /**
   * 焦點的身分:標籤 + 文字 + aria-label(用來跟「關著時按 Tab 的落點」比對)。
   * 焦點掉到 body 是**量到了**的產品結果(焦點遺失),記成 'BODY' 參與判定;null 只留給「量不到」(M37)。
   */
  const activeKey = () => page.evaluate(() => {
    const a = document.activeElement
    if (!a) return null
    if (a === document.body || a === document.documentElement) return 'BODY'
    return `${a.tagName}|${a.getAttribute('aria-label') ?? ''}|${(a.textContent ?? '').trim().slice(0, 40)}`
  })
  const waitFor = async (fn, arg, timeout = 3000) => { try { await page.waitForFunction(fn, arg, { timeout, polling: 'raf' }); return true } catch { return false } }
  const waitOpen = (n, timeout) => waitFor((k) => document.querySelectorAll('[role="menu"][data-state="open"]').length === k, n, timeout)
  const waitActive = (text) => waitFor((t) => (document.activeElement?.textContent ?? '').trim() === t, text)
  /**
   * 關著時在某元素上按一次真的 Tab / Shift+Tab,記下瀏覽器走到哪,再走回來。
   * 同時記下開啟者本身的身分(triggerKey):落點是 'BODY'(頁面邊緣)時,正本要求焦點留在開啟者(見 judgeTabOut)。
   */
  const nativeLanding = async (selector, shift) => {
    await page.locator(selector).first().focus()
    const triggerKey = await activeKey()
    await page.keyboard.press(shift ? 'Shift+Tab' : 'Tab')
    const key = await activeKey()
    await page.locator(selector).first().focus()
    return { key, triggerKey }
  }
  /** 鍵盤開到第三層:更多動作 → 移動到 → 行動 App 改版 → 待辦 */
  const openThreeLevels = async () => {
    await page.locator(TRIGGER).first().focus()
    await page.keyboard.press('Enter')
    if (!(await waitActive('複製連結'))) return `開選單後焦點不在第一項(在「${await activeText()}」)`
    await page.keyboard.press('ArrowDown')
    if (!(await waitActive('移動到'))) return '↓ 走不到「移動到」'
    await page.keyboard.press('ArrowRight')
    if (!(await waitActive('行動 App 改版'))) return '→ 開不了第二層'
    await page.keyboard.press('ArrowRight')
    if (!(await waitActive('待辦'))) return '→ 開不了第三層'
    if (!(await waitOpen(3))) return `開著的層數不是 3(${await openCount()})`
    return null
  }

  // E:每按一次 Esc 少一層
  await scenario('E', NESTED, TRIGGER, async () => {
    const pre = await openThreeLevels()
    if (pre) { rec('E', 'instrument', `前提:${pre}`); return }
    for (const expectedText of ['行動 App 改版', '移動到', '更多動作']) {
      const openBefore = await openCount()
      await page.keyboard.press('Escape')
      await waitOpen(openBefore - 1)
      await waitActive(expectedText)
      const openAfter = await openCount(); const text = await activeText()
      const v = judgeEscStep({ openBefore, openAfter, activeText: text, expectedText })
      rec(`E Esc(${openBefore} 層 → 應剩 ${openBefore - 1} 層,焦點「${expectedText}」)`, v, `剩 ${openAfter} 層,焦點「${text}」`)
      if (v !== 'pass') break
    }
  })
  // R:第三層一掛上就收到 Esc(= 主執行緒忙時 → 與 Esc 兩鍵排在一起送進來)→ 只關第三層
  await scenario('R', NESTED, TRIGGER, async () => {
    await page.locator(TRIGGER).first().focus()
    await page.keyboard.press('Enter')
    if (!(await waitActive('複製連結'))) { rec('R', 'instrument', '前提:開選單後焦點不在第一項'); return }
    await page.keyboard.press('ArrowDown')
    if (!(await waitActive('移動到'))) { rec('R', 'instrument', '前提:↓ 走不到「移動到」'); return }
    await page.keyboard.press('ArrowRight')
    if (!(await waitActive('行動 App 改版')) || !(await waitOpen(2))) { rec('R', 'instrument', '前提:→ 開不了第二層'); return }
    // 同一個工作裡:送 → 開第三層,第三層的節點一進 DOM(MutationObserver,早於 Radix 的 effect 與下面幾層的重繪)就送 Esc。
    // 用 dispatchEvent 是為了把兩鍵釘在同一個空檔裡(真按鍵由瀏覽器排程,落點看機器快慢 —— E 案在 CI 紅、本機綠就是這樣);走的監聽路徑與真按鍵相同
    const openBefore = await page.evaluate(() => new Promise((done) => {
      const from = document.activeElement
      const timer = setTimeout(() => { mo.disconnect(); done(null) }, 3000)
      const mo = new MutationObserver(() => {
        const n = document.querySelectorAll('[role="menu"]').length
        if (n < 3) return
        mo.disconnect(); clearTimeout(timer)
        ;(document.activeElement ?? from).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
        done(n)
      })
      mo.observe(document.body, { childList: true, subtree: true })
      from?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }))
    }))
    await waitOpen(2)
    await waitActive('行動 App 改版')
    const openAfter = await openCount(); const text = await activeText()
    const v = openBefore === 3 ? judgeEscStep({ openBefore, openAfter, activeText: text, expectedText: '行動 App 改版' }) : 'instrument'
    rec('R 第三層一掛上就按 Esc(3 層 → 應剩 2 層,焦點「行動 App 改版」)', v, openBefore === 3 ? `剩 ${openAfter} 層,焦點「${text}」` : `送 Esc 時 DOM 裡的選單不是 3 層(${openBefore})`)
  })
  /** document 上有幾個 capture 的 keydown 監聽(Radix 每一層的 Esc 監聽都掛在這裡) */
  const keydownListeners = async () => {
    const cdp = await page.context().newCDPSession(page)
    try {
      const { result } = await cdp.send('Runtime.evaluate', { expression: 'document' })
      return (await cdp.send('DOMDebugger.getEventListeners', { objectId: result.objectId })).listeners.filter((l) => l.type === 'keydown' && l.useCapture).length
    } finally { await cdp.detach() }
  }
  // L:產品把動畫關掉時,← 收起第二層、第二層一離開 DOM 就收到 Esc(= 主執行緒忙時 ← 與 Esc 兩鍵排在一起送進來)→ 主選單也關、焦點回觸發鈕
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await scenario('L', NESTED, TRIGGER, async () => {
    if (!(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches))) { rec('L', 'instrument', '前提:減少動態的模擬沒生效'); return }
    await page.addStyleTag({ content: '* { animation: none !important }' }) // 減少動態時浮層會多留看不見的一格;產品自己關掉動畫才會當下卸載
    await page.locator(TRIGGER).first().focus()
    await page.keyboard.press('Enter')
    if (!(await waitActive('複製連結'))) { rec('L', 'instrument', '前提:開選單後焦點不在第一項'); return }
    await page.keyboard.press('ArrowDown')
    if (!(await waitActive('移動到'))) { rec('L', 'instrument', '前提:↓ 走不到「移動到」'); return }
    if (!(await settleAfterInteraction(page, { capMs: 3000 })).ok) { rec('L', 'instrument', '前提:開第一層後版面 3 秒內沒有靜止'); return }
    const oneLayer = await keydownListeners()
    await page.keyboard.press('ArrowRight')
    if (!(await waitActive('行動 App 改版')) || !(await waitOpen(2))) { rec('L', 'instrument', '前提:→ 開不了第二層'); return }
    // 等第二層開好之後的重繪都跑完(主選單那一層因此拿掉 Esc 監聽):沒等就按 ←,主選單的監聽還掛著、Esc 照常被它接走,量不到空檔
    if (!(await settleAfterInteraction(page, { capMs: 3000 })).ok) { rec('L', 'instrument', '前提:開到第二層後版面 3 秒內沒有靜止'); return }
    // 有沒有空檔看監聽數,不看版本:多開一層監聽沒變多 = 只有最上層在聽,第二層收起後要等重繪才接回(有空檔);
    // 變多 = 每一層都一直聽、按下時才認誰在最上面(dismissable-layer 1.3 起),那就一定要有一層接到。兩種都要量到自己那一種才算數
    const everyLayerListens = (await keydownListeners()) > oneLayer
    // 只有最上層在聽時,空檔有多長看 React:18 要等下一個工作才重繪、接回監聽;19 在節點離開 DOM 的同一個工作裡就接回,沒有空檔。
    // 從頁面上真的在跑的那一份認(19 起元素的記號換成 react.transitional.element),不讀套件版本
    const reactCatchesUp = await page.evaluate(() => {
      const marks = [Symbol.for('react.element'), Symbol.for('react.transitional.element')]
      for (const el of document.querySelectorAll('*')) {
        const key = Object.keys(el).find((k) => k.startsWith('__reactProps$'))
        const child = key && [el[key].children].flat().find((c) => marks.includes(c?.$$typeof))
        if (child) return child.$$typeof === marks[1]
      }
      return null
    })
    if (reactCatchesUp === null) { rec('L', 'instrument', '前提:頁面上認不出是哪一版 React'); return }
    const noGap = everyLayerListens || reactCatchesUp
    // 同一段送鍵:送 ←,第二層的節點一離開 DOM(MutationObserver;沒有收合動畫,當下卸載)就送 Esc。
    // 此刻 dismissable-layer 1.2 的根那一層還沒掛回 Esc 監聽(要等下一個工作的重繪);真按鍵落不落在這段空檔看機器快慢
    // (CI 開合動畫閘 R0 第 8 / 11 輪紅、第 7 / 9 輪綠),這一格把它釘住。修法 lib/overlay-escape.ts rejudgeLayersOnEscape
    // 「這一下 Esc 有沒有任何一層 Radix 接到」在 document 的 capture 讀:Radix 各層的監聽都掛在這裡、比這一支早掛就先跑,接到就 preventDefault;
    // DS 的保險每一下都把自己重掛成最後一個,一定排在這一支後面(它留住之後不往下傳,在 <html> 讀就什麼都收不到)。
    // 有空檔時:讀到還沒被 preventDefault = 落在空檔裡(本格要量的情形);接到了 = 沒量到空檔,儀器失效,不算通過。沒有空檔的相反:沒人接到才是儀器失效。
    // 對照組 = 修前(DS 沒有那道保險):讀完就停在這裡,DS 的保險與 React 的事件系統都收不到 —— 只拿掉 DS 那一段,Radix 的行為原封不動。
    // 沒有空檔時 Radix 自己會收好,拿掉 DS 那一段紅不了 → 改在 window 就攔下,一層都收不到
    const atEsc = await page.evaluate(([withoutGuard, noGap]) => new Promise((done) => {
      const from = document.activeElement
      const timer = setTimeout(() => { mo.disconnect(); done(null) }, 3000)
      const mo = new MutationObserver(() => {
        const n = document.querySelectorAll('[role="menu"]').length
        if (n > 1) return
        mo.disconnect(); clearTimeout(timer)
        const target = document.activeElement ?? from
        const focus = (target?.textContent ?? '').trim()
        let layerTookIt = null
        const probe = (e) => { if (e.key !== 'Escape') return; layerTookIt = e.defaultPrevented; if (withoutGuard) e.stopImmediatePropagation() }
        const at = withoutGuard && noGap ? window : document
        at.addEventListener('keydown', probe, true)
        target?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
        at.removeEventListener('keydown', probe, true)
        done({ n, focus, layerTookIt })
      })
      mo.observe(document.body, { childList: true, subtree: true })
      from?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }))
    }), [SELFTEST, noGap])
    await waitOpen(0)
    await waitActive('更多動作')
    const openAfter = await openCount(); const text = await activeText()
    // 前提:送 Esc 那一刻只剩一層、焦點已回到「移動到」(← 已生效),而且接到這一下的跟這一版 Radix 的聽法對得上 —— 不成立就是沒量到
    const tookIt = noGap && !SELFTEST // 對照組在 window 攔下時誰都收不到
    const measured = atEsc?.n === 1 && atEsc.focus === '移動到' && atEsc.layerTookIt === tookIt
    const v = measured ? judgeEscStep({ openBefore: 1, openAfter, activeText: text, expectedText: '更多動作' }) : 'instrument'
    rec(`L 沒有收合動畫:← 收起第二層、它一離開 DOM 就按 Esc(${everyLayerListens ? '這一版 Radix 每一層都一直聽,沒有空檔' : reactCatchesUp ? '這一版 React 當下就把監聽接回主選單,沒有空檔' : '落在沒有任何一層接 Esc 的空檔'};1 層 → 應剩 0 層,焦點「更多動作」)`, v,
      measured ? `剩 ${openAfter} 層,焦點「${text}」` : `送 Esc 時 DOM 裡的選單 ${atEsc?.n ?? '量不到'} 層、焦點「${atEsc?.focus ?? '量不到'}」、有一層接到 ${atEsc?.layerTookIt ?? '量不到'}(要 1 層、「移動到」、${tookIt ? '有' : '沒有'}一層接到)`)
  })
  await page.emulateMedia({ reducedMotion: null })
  // Q:連按三下不等動畫
  await scenario('Q', NESTED, TRIGGER, async () => {
    const pre = await openThreeLevels()
    if (pre) { rec('Q', 'instrument', `前提:${pre}`); return }
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape')
    await waitOpen(0)
    await waitActive('更多動作')
    const openAfter = await openCount(); const text = await activeText()
    rec('Q Esc 連按三下(不等收合動畫)→ 0 層、焦點「更多動作」', openAfter === 0 && text === '更多動作' ? 'pass' : 'fail', `剩 ${openAfter} 層,焦點「${text}」`)
  })
  // T / S:Tab / Shift+Tab 收起全部、從觸發鈕往下 / 往上
  for (const [name, shift, fromLevel3] of [['T', false, true], ['S', true, false]]) {
    await scenario(name, NESTED, TRIGGER, async () => {
      const { key: expectedKey, triggerKey } = await nativeLanding(TRIGGER, shift)
      if (fromLevel3) {
        const pre = await openThreeLevels()
        if (pre) { rec(name, 'instrument', `前提:${pre}`); return }
      } else {
        await page.locator(TRIGGER).first().focus(); await page.keyboard.press('Enter')
        if (!(await waitOpen(1))) { rec(name, 'instrument', '前提:Enter 開不了選單'); return }
      }
      await page.keyboard.press(shift ? 'Shift+Tab' : 'Tab')
      await waitOpen(0)
      const v = judgeTabOut({ openAfter: await openCount(), activeKey: await activeKey(), expectedKey, triggerKey })
      rec(`${name} ${fromLevel3 ? '第三層' : '第一層'}按 ${shift ? 'Shift+Tab' : 'Tab'} → 0 層、焦點 = 關著時在觸發鈕上按同一鍵的落點`, v, `期望「${expectedKey === 'BODY' ? `${triggerKey}(頁面邊緣:留在觸發鈕)` : expectedKey}」,實際「${await activeKey()}」`)
    })
  }
  // C1 / C2:觸發鈕後面接一個沒寫 tabindex 的可編輯區(富文字編輯器)→ 選單開著按 Tab 的下一站是它;
  // 寫了 tabindex="-1" → 照瀏覽器跳過(2026-11-27 workspace 第七輪 H39:修前 lib/focus-after-trigger.ts 以 `tabIndex < 0` 過濾,
  // 而沒寫 tabindex 的 contenteditable 在 Chromium 回報 -1、瀏覽器自己按 Tab 卻會停 → 焦點越過編輯區)。
  // 編輯區是本閘量測時插進 story 的 DOM(不是給讀者看的範例);正確答案照樣由瀏覽器在選單關著時實按 Tab 得出。
  for (const [name, attrs] of [['C1', {}], ['C2', { tabindex: '-1' }]]) {
    await scenario(name, NESTED, TRIGGER, async () => {
      const visible = await page.locator(TRIGGER).first().evaluate((t, extra) => {
        const ed = document.createElement('div')
        ed.setAttribute('contenteditable', '')
        for (const [k, v] of Object.entries(extra)) ed.setAttribute(k, v)
        ed.setAttribute('aria-label', '週會紀錄')
        ed.textContent = '行動 App 改版:下週三前定稿'
        ed.style.cssText = 'display:inline-block;min-width:160px;padding:4px'
        t.insertAdjacentElement('afterend', ed)
        return ed.getClientRects().length > 0
      }, attrs)
      if (!visible) { rec(name, 'instrument', '前提:插入的可編輯區不可見'); return }
      const { key: expectedKey, triggerKey } = await nativeLanding(TRIGGER, false)
      // 前提:關著按 Tab 是否落在編輯區,必須符合本格設定(C1 落在它、C2 越過它);不符 = 這一格量的不是它要量的東西
      const nativeOnEditor = typeof expectedKey === 'string' && expectedKey.startsWith('DIV|週會紀錄|')
      if (nativeOnEditor !== !attrs.tabindex) { rec(name, 'instrument', `前提:關著按 Tab 落在「${expectedKey}」,與本格設定不符`); return }
      await page.locator(TRIGGER).first().focus(); await page.keyboard.press('Enter')
      if (!(await waitOpen(1))) { rec(name, 'instrument', '前提:Enter 開不了選單'); return }
      await page.keyboard.press('Tab')
      await waitOpen(0)
      const v = judgeTabOut({ openAfter: await openCount(), activeKey: await activeKey(), expectedKey, triggerKey })
      rec(`${name} 觸發鈕後面是${attrs.tabindex ? '寫了 tabindex=-1 的' : '沒寫 tabindex 的'}可編輯區,選單開著按 Tab → 焦點 = 關著時按 Tab 的落點(${attrs.tabindex ? '越過它' : '它本身'})`, v, `期望「${expectedKey}」,實際「${await activeKey()}」`)
    })
  }
  // W1–W3:開關外觀的項目(indicator="switch",2026-11-27 H41;判準 checkbox.spec.md「選單裡」)。
  // story 的 play 會打開選單;沒開(play 沒跑)就自己點觸發鈕 —— 兩條路都只是前提,開不起來 = instrument。
  const SWITCH_ROW = (name) => `[role="menuitemcheckbox"]:has-text("${name}")`
  const openSwitchMenu = async () => {
    if (!(await waitOpen(1, 1500))) { await page.locator(SWITCH_TRIGGER).first().click(); if (!(await waitOpen(1))) return '前提:開不了「行動 App 改版」選單' }
    // `:has-text()` 只有 Playwright 認得,不能拿去 document.querySelector(會丟錯、被讀成「找不到」)—— 頁面端一律比 textContent
    if (!(await waitFor((label) => [...document.querySelectorAll('[role="menuitemcheckbox"]')].some((r) => (r.textContent ?? '').includes(label)), '全寬顯示'))) return '前提:找不到「全寬顯示」那一列'
    // 等開啟動畫停(M32 等穩態再量):量的是列尾位置,動畫中的 scale 會讓座標偏
    if (!(await waitFor(() => { const m = document.querySelector('[role="menu"][data-state="open"]'); return !!m && m.getAnimations({ subtree: true }).length === 0 }))) return '前提:選單 3 秒內沒停在開好的樣子'
    return null
  }
  /** 讀一列:role / aria-checked / aria-disabled / 列尾開關的狀態、是否移出無障礙樹、focus() 後拿不拿得到焦點、位置 */
  const readSwitchRow = (name) => page.evaluate((label) => {
    const row = [...document.querySelectorAll('[role="menuitemcheckbox"]')].find((r) => (r.textContent ?? '').includes(label))
    const sw = row?.querySelector('button[role="switch"]')
    if (!row || !sw) return null
    const text = [...row.querySelectorAll('*')].find((e) => e.children.length === 0 && (e.textContent ?? '').trim() === label)
    const inner = row.firstElementChild
    const prev = document.activeElement
    sw.focus()
    const switchFocused = document.activeElement === sw
    if (prev instanceof HTMLElement) prev.focus()
    const r = row.getBoundingClientRect(); const s = sw.getBoundingClientRect()
    return {
      role: row.getAttribute('role'), ariaChecked: row.getAttribute('aria-checked'), ariaDisabled: row.getAttribute('aria-disabled'),
      switchState: sw.getAttribute('data-state'), switchHidden: !!sw.closest('[aria-hidden="true"]'), switchFocused,
      switchAfterLabel: text ? s.left >= text.getBoundingClientRect().right : null,
      endGap: Math.round((r.right - s.right) * 10) / 10,
      endGapMax: inner ? Number.parseFloat(getComputedStyle(inner).paddingRight) + 1 : null,
    }
  }, name)
  const switchState = (name) => page.evaluate((label) => {
    const row = [...document.querySelectorAll('[role="menuitemcheckbox"]')].find((r) => (r.textContent ?? '').includes(label))
    return row?.querySelector('button[role="switch"]')?.getAttribute('data-state') ?? null
  }, name)
  const ariaCheckedOf = (name) => page.evaluate((label) => [...document.querySelectorAll('[role="menuitemcheckbox"]')].find((r) => (r.textContent ?? '').includes(label))?.getAttribute('aria-checked') ?? null, name)
  const waitChecked = (name, want) => waitFor(([label, v]) => [...document.querySelectorAll('[role="menuitemcheckbox"]')].find((r) => (r.textContent ?? '').includes(label))?.getAttribute('aria-checked') === v, [name, want])

  await scenario('W1', SWITCH_STORY, SWITCH_TRIGGER, async () => {
    const pre = await openSwitchMenu()
    if (pre) { rec('W1', 'instrument', pre); return }
    // 對照組 = 舊寫法「Switch 自己接點擊」:開關回到無障礙樹、可聚焦(只破壞「全寬顯示」;停用那一列照樣必須綠)
    if (SELFTEST) await page.evaluate((label) => { const sw = [...document.querySelectorAll('[role="menuitemcheckbox"]')].find((r) => (r.textContent ?? '').includes(label))?.querySelector('button[role="switch"]'); if (sw) { sw.removeAttribute('inert'); sw.removeAttribute('aria-hidden'); sw.tabIndex = 0 } }, '全寬顯示')
    const a = await readSwitchRow('全寬顯示')
    rec('W1a 「全寬顯示」整列 = menuitemcheckbox + aria-checked;列尾開關狀態一致、移出無障礙樹、拿不到焦點、畫在列尾', a ? judgeSwitchRow(a) : 'instrument', JSON.stringify(a))
    const d = await readSwitchRow('自動翻譯訊息')
    const dv = d ? judgeSwitchRow(d) : 'instrument'
    rec('W1b 停用的「自動翻譯訊息」同一套契約 + aria-disabled', dv === 'pass' && d.ariaDisabled !== 'true' ? 'fail' : dv, JSON.stringify(d), { sabotaged: false })
  })
  await scenario('W2', SWITCH_STORY, SWITCH_TRIGGER, async () => {
    const pre = await openSwitchMenu()
    if (pre) { rec('W2', 'instrument', pre); return }
    // 對照組 = 一般動作項的語意「選了就關」:點了列之後送一個 Esc 把選單關掉
    if (SELFTEST) await page.evaluate(() => document.addEventListener('click', (e) => {
      if (e.target instanceof Element && e.target.closest('[role="menuitemcheckbox"]')) setTimeout(() => document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })), 0)
    }, true))
    const before = await ariaCheckedOf('全寬顯示')
    // 點在字的位置上:字所在的內層是 pointer-events-none(整列才是點擊靶),Playwright 的 locator.click 對字會判「被列擋住」而重試到逾時 ——
    // 改用滑鼠點那個座標,命中的是整列,跟真人點字一樣
    const at = await page.evaluate((label) => {
      const row = [...document.querySelectorAll('[role="menuitemcheckbox"]')].find((r) => (r.textContent ?? '').includes(label))
      const text = row && [...row.querySelectorAll('*')].find((e) => e.children.length === 0 && (e.textContent ?? '').trim() === label)
      const r = text?.getBoundingClientRect()
      return r && r.width > 0 ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null
    }, '全寬顯示')
    if (!at) { rec('W2', 'instrument', '前提:量不到「全寬顯示」那幾個字的位置'); return }
    await page.mouse.click(at.x, at.y)
    await waitChecked('全寬顯示', before === 'true' ? 'false' : 'true')
    await settleAfterInteraction(page, { frames: 6 })
    const after = await ariaCheckedOf('全寬顯示')
    rec('W2 滑鼠點「全寬顯示」的字 → 整列切換、選單不關、列尾開關跟著翻面', judgeRowToggle({ before, after, openAfter: await openCount(), switchStateAfter: await switchState('全寬顯示') }), `aria-checked ${before} → ${after},開著 ${await openCount()} 層`)
  })
  await scenario('W3', SWITCH_STORY, SWITCH_TRIGGER, async () => {
    const pre = await openSwitchMenu()
    if (pre) { rec('W3', 'instrument', pre); return }
    // 對照組 = 鍵盤切不動(空白鍵 / Enter 在整列上被吞掉)
    if (SELFTEST) await page.evaluate(() => document.addEventListener('keydown', (e) => {
      if ((e.key === ' ' || e.key === 'Enter') && document.activeElement?.getAttribute('role') === 'menuitemcheckbox') { e.preventDefault(); e.stopImmediatePropagation() }
    }, true))
    await page.locator(SWITCH_ROW('全寬顯示')).first().focus()
    for (const key of [' ', 'Enter']) {
      const before = await ariaCheckedOf('全寬顯示')
      await page.keyboard.press(key === ' ' ? 'Space' : 'Enter')
      await waitChecked('全寬顯示', before === 'true' ? 'false' : 'true')
      await settleAfterInteraction(page, { frames: 6 })
      const after = await ariaCheckedOf('全寬顯示')
      rec(`W3 焦點在「全寬顯示」按 ${key === ' ' ? '空白鍵' : 'Enter'} → 整列切換、選單不關、列尾開關跟著翻面`, judgeRowToggle({ before, after, openAfter: await openCount(), switchStateAfter: await switchState('全寬顯示') }), `aria-checked ${before} → ${after},開著 ${await openCount()} 層`)
    }
  })

  const pickBy = async (row, how) => {
    if (how === '滑鼠') { await row.click(); return }
    await row.focus()
    await page.keyboard.press(how)
  }
  // W4:明寫留著的單選(列密度)連著換
  const KEPT_STORY = 'design-system-components-dropdownmenu-展示--sub-menu'
  const KEPT_TRIGGER = '#storybook-root button:has-text("檢視")'
  await scenario('W4', KEPT_STORY, KEPT_TRIGGER, async () => {
    await page.locator(KEPT_TRIGGER).first().click()
    await waitOpen(1)
    await page.locator('[role="menuitem"][aria-haspopup="menu"]', { hasText: '列密度' }).focus()
    await page.keyboard.press('ArrowRight')
    if (!(await waitOpen(2))) { rec('W4', 'instrument', '前提:打不開「列密度」子選單'); return }
    await settleAfterInteraction(page, { frames: 6 })
    // 對照組 = 選完就關:點了單選項之後送一個 Esc
    if (SELFTEST) await page.evaluate(() => document.addEventListener('click', (e) => {
      if (e.target instanceof Element && e.target.closest('[role="menuitemradio"]')) setTimeout(() => document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })), 0)
    }, true))
    for (const [name, how] of [['精簡', '滑鼠'], ['寬鬆', 'Enter'], ['標準', 'Space']]) {
      const row = page.locator('[role="menuitemradio"]', { hasText: name })
      if (!(await row.count())) { rec(`W4 列密度用 ${how} 選「${name}」`, SELFTEST ? 'fail' : 'instrument', '前一次選完就關了,沒有這一項可點'); continue }
      await pickBy(row, how)
      await settleAfterInteraction(page, { frames: 6 })
      const checked = await page.evaluate((label) => [...document.querySelectorAll('[role="menuitemradio"]')].find((r) => (r.textContent ?? '').includes(label))?.getAttribute('aria-checked') ?? null, name)
      const openAfter = await openCount()
      rec(`W4 列密度用 ${how} 選「${name}」→ 選中、兩層選單都留著`, judgeKeptOpen({ checked, openAfter, expectedOpen: 2 }), `aria-checked ${checked}、開著 ${openAfter} 層`)
    }
  })

  // W5:沒寫留著的單選(段落樣式)選完就關
  const PLAIN_TRIGGER = '#storybook-root button[aria-label$=",段落樣式"]'
  await scenario('W5', 'design-system-patterns-action-bar--dividers', PLAIN_TRIGGER, async () => {
    // 對照組 = 2026-12-30 前的寫法:每個單選項都擋掉「選了就關」
    if (SELFTEST) await page.evaluate(() => document.addEventListener('menu.itemSelect', (e) => { if (e.target instanceof Element && e.target.closest('[role="menuitemradio"]')) e.preventDefault() }, true))
    for (const [name, how] of [['標題 1', '滑鼠'], ['標題 2', 'Enter'], ['引言', 'Space']]) {
      const title = `W5 段落樣式用 ${how} 選「${name}」→ 選中、選單關、焦點回觸發鈕`
      if (!(await openCount())) await page.locator(PLAIN_TRIGGER).first().click()
      if (!(await waitOpen(1))) { rec(title, 'instrument', '前提:打不開段落樣式選單'); continue }
      await settleAfterInteraction(page, { frames: 6 })
      await pickBy(page.locator('[role="menuitemradio"]', { hasText: name }), how)
      await settleAfterInteraction(page, { frames: 6 })
      const got = await page.evaluate(({ trigger, label }) => {
        const button = document.querySelector(trigger)
        return { picked: button ? button.getAttribute('aria-label').startsWith(label) : null, focusBack: button ? document.activeElement === button : null }
      }, { trigger: PLAIN_TRIGGER, label: name })
      const openAfter = await openCount()
      rec(title, judgePickedClosed({ ...got, openAfter }), `選中 ${got.picked}、開著 ${openAfter} 層、焦點在觸發鈕 ${got.focusBack}`)
    }
  })

  // CH1 / CH2:單選 Chip 的溢出選單(2026-11-27;規則 B)。觸發鈕 = OverflowMenuTriggerButton「選項選單（共 N 個）」
  const CHIP_STORY = 'design-system-components-chip-展示--single-selection-menu'
  const CHIP_TRIGGER = '#storybook-root button[aria-label^="選項選單"]'
  const chipOnText = () => page.evaluate(() => [...document.querySelectorAll('#storybook-root button[data-state="on"]')].map((b) => (b.textContent ?? '').trim()).join('|') || null)
  const openChipMenu = async () => {
    await page.locator(CHIP_TRIGGER).first().click()
    if (!(await waitOpen(1))) return '前提:按選單鈕開不了選單'
    if (!(await waitFor(() => { const m = document.querySelector('[role="menu"][data-state="open"]'); return !!m && m.getAnimations({ subtree: true }).length === 0 }))) return '前提:選單 3 秒內沒停在開好的樣子'
    return null
  }
  await scenario('CH1', CHIP_STORY, CHIP_TRIGGER, async () => {
    const pre = await openChipMenu()
    if (pre) { rec('CH1', 'instrument', pre); return }
    // 對照組 = 2026-11-27 前的長相:單選也畫成勾選項(把選單項的角色改回 menuitemcheckbox)
    if (SELFTEST) await page.evaluate(() => document.querySelectorAll('[role="menu"][data-state="open"] [role="menuitem"]').forEach((i) => i.setAttribute('role', 'menuitemcheckbox')))
    const m = await page.evaluate(() => {
      const menu = document.querySelector('[role="menu"][data-state="open"]')
      if (!menu) return null
      const items = menu.querySelectorAll('[role="menuitem"]').length
      const checkboxItems = menu.querySelectorAll('[role="menuitemcheckbox"]').length
      const checkboxes = menu.querySelectorAll('button[role="checkbox"]').length
      // 選中底色量算繪出來的背景色:跟沒選中的項不同的那幾項 = 帶選中底色(不讀 class)
      const rows = [...menu.querySelectorAll('[role="menuitem"], [role="menuitemcheckbox"]')]
      const bg = rows.map((r) => getComputedStyle(r).backgroundColor)
      const counts = bg.reduce((a, c) => ((a[c] = (a[c] ?? 0) + 1), a), {})
      const common = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0]
      const selectedTexts = rows.filter((_, i) => bg[i] !== common).map((r) => (r.textContent ?? '').trim())
      return { items, checkboxItems, checkboxes, selectedTexts }
    })
    const on = await chipOnText()
    rec('CH1 單選 Chip 溢出選單:每一項是 menuitem、沒有勾選框、只有目前那一類帶選中底色', m ? judgeChipSingleMenu({ ...m, chipOnText: on }) : 'instrument', `${JSON.stringify(m)} chip=${on}`)
  })
  await scenario('CH2', CHIP_STORY, CHIP_TRIGGER, async () => {
    const pre = await openChipMenu()
    if (pre) { rec('CH2', 'instrument', pre); return }
    // 對照組 = 選了沒反應(吞掉選單項的點擊)
    if (SELFTEST) await page.evaluate(() => document.addEventListener('click', (e) => { if (e.target instanceof Element && e.target.closest('[role="menu"] [role="menuitem"]')) { e.preventDefault(); e.stopImmediatePropagation() } }, true))
    const picked = '工程筆記'
    await page.locator('[role="menu"][data-state="open"] [role="menuitem"]').filter({ hasText: picked }).first().click()
    await waitOpen(0)
    await waitFor((t) => [...document.querySelectorAll('#storybook-root button[data-state="on"]')].some((b) => (b.textContent ?? '').trim() === t), picked)
    rec('CH2 單選 Chip 溢出選單選「工程筆記」→ 選單關、那一顆 chip 選中', judgeChipSinglePick({ openAfter: await openCount(), chipOnText: await chipOnText(), picked }), `開著 ${await openCount()} 層,chip=${await chipOnText()}`)
  })

  // F1–F3:AI 浮鈕右鍵選單
  const fabMenuOpen = async () => {
    await page.locator(FAB).first().focus()
    await page.keyboard.press('Shift+F10')
    return waitOpen(1)
  }
  await scenario('F1', FAB_STORY, FAB, async () => {
    const { key: expectedKey, triggerKey } = await nativeLanding(FAB, false)
    if (!(await fabMenuOpen())) { rec('F1', 'instrument', '前提:Shift+F10 開不了選單'); return }
    const ctl = await page.evaluate((sel) => {
      const menu = document.querySelector('[role="menu"][data-state="open"]'); const fab = document.querySelector(sel)
      return { menuId: menu?.id ?? null, controls: fab?.getAttribute('aria-controls') ?? null }
    }, FAB)
    rec('F1a 浮鈕開著選單時 aria-controls 指向該選單', ctl.menuId && ctl.controls === ctl.menuId ? 'pass' : 'fail', JSON.stringify(ctl), { sabotaged: false })
    await page.keyboard.press('Tab')
    await waitOpen(0)
    const v = judgeTabOut({ openAfter: await openCount(), activeKey: await activeKey(), expectedKey, triggerKey })
    rec('F1b 浮鈕選單按 Tab → 選單關、焦點 = 關著時在浮鈕上按 Tab 的落點(頁面邊緣 = 留在浮鈕)', v, `期望「${expectedKey === 'BODY' ? `${triggerKey}(頁面邊緣:留在浮鈕)` : expectedKey}」,實際「${await activeKey()}」`)
  })
  await scenario('F2', FAB_STORY, FAB, async () => {
    if (!(await fabMenuOpen())) { rec('F2', 'instrument', '前提:Shift+F10 開不了選單'); return }
    await page.keyboard.press('Escape')
    await waitOpen(0)
    await waitFor((sel) => document.activeElement === document.querySelector(sel), FAB)
    const focusOnFab = await page.evaluate((sel) => document.activeElement === document.querySelector(sel), FAB)
    // 對照組不破壞主選單的 Esc(沒有子選單開著),這一格在 selftest 也必須 pass
    rec('F2 浮鈕選單按 Esc → 焦點回浮鈕', judgeFabReturn({ how: 'escape', openAfter: await openCount(), focusOnFab }), `focusOnFab=${focusOnFab}`, { sabotaged: false })
  })
  await scenario('F3', FAB_STORY, FAB, async () => {
    if (!(await fabMenuOpen())) { rec('F3', 'instrument', '前提:Shift+F10 開不了選單'); return }
    // 點外面之前等選單的開啟動畫跑完(M32「量測值受動畫 / 時序影響 → 等穩態再量」):Radix DismissableLayer 的「點外面」
    // 監聽是在選單掛上後的下一個 task(setTimeout 0)才掛到 document —— 刻意不讓「打開它的那一下」把它關掉。
    // data-state=open 一出現就點(開啟動畫 opacity 0–0.47),那一下根本沒有人在聽:選單不關,被讀成「點外面不關選單」,
    // 指控不存在的產品問題(2026-09-26 實測:立刻點 5/6 不關、前後兩份建置都一樣;等動畫停再點 6/6 關、前後都一樣)。
    // 等不到(3 秒內動畫沒停)= 儀器失效,不是產品裁決。
    // 「沒有在跑的動畫」單獨不夠(2026-12-02,0.1.0-beta.158 CI 紅;M37 代理):入口鈕改用 ContextMenu(BL-077)後,錨點跟選單同一下掛上,
    // 選單掛上後的頭幾毫秒還沒定位 —— Radix PopperContent 在定位好之前把內容的 animation 設成 none、整塊推到視窗外(translate(0,-200%)),
    // 這段時間 getAnimations() 也是 0。舊條件在開啟動畫**還沒開始**的那一格就放行,點外面落在 Radix 掛監聽之前:本機實測 6 次 4 次點在
    // 第 12–15ms、選單不關,判成產品錯。改等正面證據:選單整塊在視窗裡(定位好了)、沒有在跑的動畫、位置連續 3 個影格不變
    //(與 scripts/gates/browser/context-menu-invariant.mjs 的 settle 同一個「停穩」;那支 2026-12-02 已為同一件事補上影格條件)。
    const settled = await page.evaluate(() => { window.__f3Settle = { k: '', n: 0 } }).then(() => waitFor(() => {
      const m = document.querySelector('[role="menu"][data-state="open"]')
      if (!m) return false
      const r = m.getBoundingClientRect()
      const inView = r.width > 0 && r.height > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight
      const k = `${r.left},${r.top}`
      const w = window.__f3Settle
      if (inView && w.k === k && m.getAnimations({ subtree: true }).length === 0) w.n++
      else { w.k = k; w.n = 0 }
      return w.n >= 3
    }))
    if (!settled) { rec('F3', 'instrument', '前提:浮鈕選單 3 秒內沒有停在開好的樣子(沒定位進視窗、或開啟動畫沒停),點外面量到的不是「開著的選單」'); return }
    await page.mouse.click(4, 4)
    await waitOpen(0)
    // 負向主張「焦點沒被搶回」的觀測窗(2026-09-27,M37;取代固定睡 400ms):舊版是在選單**卸載**(收合動畫結束後)才搶焦點,
    // 所以先等**卸載這個證據**(選單元素離開 DOM;等不到 = 還在收 / 沒關,由下面的 openAfter 判),再等版面靜止
    // (settleAfterInteraction:收合動畫是有限動畫、卸載是 DOM 變動),最後要求焦點連續 10 個影格不動(waitForFocusStable:
    // 焦點搬家不改 DOM,靜止判定看不到它)才讀。固定 400ms 在慢機器上讀在卸載之前 = 假綠;等證據的寫法機器多慢都等得到。
    await waitFor(() => !document.querySelector('[role="menu"]'), null, 5000)
    const quiet = await settleAfterInteraction(page, { frames: 10 })
    const stable = await waitForFocusStable(page, { frames: 10 })
    if (!quiet.ok || !stable.ok) { rec('F3', 'instrument', `點外面之後${quiet.ok ? '' : `版面 ${quiet.framesWaited} 格內沒靜止(變動 ${quiet.lateChanges} 次)`}${!quiet.ok && !stable.ok ? ';' : ''}${stable.ok ? '' : `焦點 ${stable.framesWaited} 格內一直在跳(換 ${stable.changes} 次)`}`); return }
    const focusOnFab = await page.evaluate((sel) => document.activeElement === document.querySelector(sel), FAB)
    rec('F3 浮鈕選單開著點外面 → 選單關、焦點不被搶回浮鈕', judgeFabReturn({ how: 'outside', openAfter: await openCount(), focusOnFab }), `focusOnFab=${focusOnFab},等待期間焦點換了 ${stable.changes} 次`)
  })

  await closeBrowserBetweenRounds(browser); await server.stop()

  // O1–O4:選單項是使用端的元素(另開一個瀏覽器,每種弄壞在同一頁重掛)
  const ownBrowser = await launchBrowser(); const own = await ownBrowser.newPage({ viewport: { width: 1280, height: 800 } })
  try {
    const css = await compileDsCss({ root: REPO, extraSources: [OWN_HARNESS] })
    for (const mutant of SELFTEST ? OWN_MUTANTS : [null]) {
      const mutate = mutant && mutantFor(REPO, OWN_FILE, mutant.apply)
      const code = await bundleDsHarness({ root: REPO, harness: OWN_HARNESS, harnessName: 'dropdown-menu-own-element-harness.tsx', mutate: mutate ?? undefined })
      mutate?.assertApplied()
      const mounted = await mountHarness(own, code, '[data-trigger]')
      await own.addStyleTag({ content: css })
      await own.locator('[data-trigger]').focus(); await own.keyboard.press('Enter')
      const settled = await settleAfterInteraction(own, { frames: 10 })
      const measured = await own.evaluate((names) => Object.fromEntries(names.map((name) => {
        const el = document.querySelector(`[role="menu"] [data-row="${name}"]`)
        if (!el) return [name, null]
        const node = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode()
        const range = document.createRange(); if (node) range.selectNodeContents(node)
        const box = el.getBoundingClientRect(), text = node ? range.getBoundingClientRect() : null
        return [name, { role: el.getAttribute('role'), text: el.textContent, left: box.left, width: box.width, height: box.height, textLeft: text ? text.left - box.left : null, textTop: text ? text.top - box.top : null, weight: getComputedStyle(el).fontWeight, spacing: getComputedStyle(el).letterSpacing }]
      })), ['一般項目', ...OWN_ROWS, OWN_STYLED])
      // 滑過:選單是鍵盤打開的,滑鼠移到哪一列,那一列只換底色、不畫鍵盤框
      for (const name of Object.keys(measured).filter((n) => measured[n])) {
        const at = own.locator(`[role="menu"] [data-row="${name}"]`)
        const box = await at.boundingBox()
        await own.mouse.move(box.x + box.width - 20, box.y + box.height / 2, { steps: 3 })
        await own.waitForFunction((n) => document.querySelector(`[role="menu"] [data-row="${n}"]`)?.hasAttribute('data-highlighted'), name, { timeout: 3000 }).catch(() => {})
        measured[name].hover = await at.evaluate((el) => { const s = getComputedStyle(el); return `${el.hasAttribute('data-highlighted') ? '反白' : '沒反白'} 底 ${s.backgroundColor} 框 ${s.outlineStyle === 'none' ? '無' : `${s.outlineWidth} ${s.outlineStyle}`}` })
      }
      const note = mutant ? `(${mutant.id})` : ''
      const show = (r) => (r ? `${r.role}「${r.text}」寬 ${r.width.toFixed(1)} 高 ${r.height.toFixed(1)} 字起點 ${r.textLeft?.toFixed(1)},${r.textTop?.toFixed(1)} 滑過 ${r.hover}` : '沒有這一列')
      for (const name of OWN_ROWS) {
        rec(`O1${note} ${name}:跟一般項目同一個樣子`, settled.ok ? judgeOwnElementRow({ plain: measured['一般項目'], row: measured[name] }) : 'instrument', `${show(measured[name])};一般項目 ${show(measured['一般項目'])}`, { sabotaged: mutant?.red.includes(name) })
      }
      rec(`O4${note} className 與 style 是函式也套用`, settled.ok ? judgeFunctionStyled(measured[OWN_STYLED] ?? {}) : 'instrument', `字重 ${measured[OWN_STYLED]?.weight}、字距 ${measured[OWN_STYLED]?.spacing}(應為 700、2px)`, { sabotaged: mutant?.red.includes(OWN_STYLED) })
      const ranOf = (name) => own.evaluate((n) => window.__ran.filter((x) => x === n).length, name)
      const row = (name) => own.locator(`[role="menu"] [data-row="${name}"]`)
      const focusedRow = () => own.evaluate(() => document.activeElement?.getAttribute('data-row') ?? null)
      const openMenus = () => own.evaluate(() => document.querySelectorAll('[role="menu"][data-state="open"]').length)
      const openAgain = async () => { if (!await openMenus()) { await own.locator('[data-trigger]').focus(); await own.keyboard.press('Enter') } await settleAfterInteraction(own, { frames: 6 }) }
      await row('停用的按鈕').focus()
      await own.keyboard.press('Enter'); await own.keyboard.press(' ')
      if (await row('停用的按鈕').count()) await row('停用的按鈕').click({ force: true })
      if (await row('停用、自己畫字的按鈕').count()) await row('停用、自己畫字的按鈕').evaluate((el) => { el.click(); el.querySelector('button')?.click() })
      await settleAfterInteraction(own, { frames: 10 })
      const openAfter = await openMenus()
      const ranDisabled = []
      for (const name of OWN_DISABLED) ranDisabled.push(await ranOf(name))
      await openAgain()
      await row('可以按的按鈕').focus(); await own.keyboard.press('Enter')
      const ranEnabled = await ranOf('可以按的按鈕')
      for (const [i, name] of OWN_DISABLED.entries()) {
        rec(`O2${note} ${name}:怎麼按都不做事`, judgeDisabledOwnElement({ ranDisabled: ranDisabled[i], openAfter, ranEnabled }), `跑了 ${ranDisabled[i]} 次、選單開著 ${openAfter} 層;沒停用的那一顆跑了 ${ranEnabled} 次`, { sabotaged: mutant?.red.includes(name) })
      }
      for (const [name, how] of OWN_PRESS) {
        await settleAfterInteraction(own, { frames: 10 })
        await openAgain()
        await own.evaluate(() => { window.__ran.length = 0 })
        let stoppedAt = null
        if (how === 'Enter') {
          // 真的用方向鍵走:選單打開停在第一列,往下按到那一列;走不到就沒有按 Enter。每按一下等焦點落地再看 ——
          // Radix 把焦點搬到下一列排在計時器裡,不等就會多按一下、跨過要找的那一列
          for (let i = 0; i <= OWN_ROWS.length && await focusedRow() !== name; i++) {
            await own.keyboard.press('ArrowDown')
            await settleAfterInteraction(own, { frames: 3 })
          }
          stoppedAt = await focusedRow()
          if (stoppedAt === name) await own.keyboard.press('Enter')
        } else if (how === '按裡面') {
          // 讀屏的「按下」與自動測試直接按到裡面的連結,不經過選單那一列
          await row(name).evaluate((el) => (el.querySelector('a') ?? el).click())
        } else {
          const box = await row(name).boundingBox()
          await own.mouse.click(box.x + box.width - 6, box.y + box.height / 2)
        }
        await settleAfterInteraction(own, { frames: 10 })
        const pressed = { ran: await ranOf(name), selected: await ranOf(`選 ${name}`), openAfter: await openMenus() }
        rec(`O3${note} ${name} ${how}:動作跑一次、選單關`, judgeOwnElementPress(pressed), `動作 ${pressed.ran} 次、onSelect ${pressed.selected} 次、選單開著 ${pressed.openAfter} 層${how === 'Enter' ? `;方向鍵停在「${stoppedAt}」` : ''}`, { sabotaged: mutant?.red.includes(`${name} ${how}`) })
      }
      mounted.dispose()
    }
  } catch (error) {
    if (!(error instanceof InstrumentError)) throw error
    rec('O1–O4', 'instrument', error.message)
  }
  await closeBrowserBetweenRounds(ownBrowser)

  // RM:焦點那一項被拿掉(另開一個瀏覽器,每種弄壞在同一頁重掛)
  const removalBrowser = await launchBrowser(); const rm = await removalBrowser.newPage({ viewport: { width: 1280, height: 800 } })
  try {
    const css = await compileDsCss({ root: REPO, extraSources: [REMOVAL_HARNESS] })
    const where = () => {
      const el = document.activeElement
      return el === document.body || !el ? '頁面' : el.matches('[role="menu"]') ? '選單本身' : el.textContent
    }
    for (const mutant of SELFTEST ? REMOVAL_MUTANTS : [null]) {
      const mutate = mutant && mutantFor(REPO, mutant.file ?? REMOVAL_FILE, mutant.apply)
      const code = await bundleDsHarness({ root: REPO, harness: REMOVAL_HARNESS, harnessName: 'dropdown-menu-item-removal-harness.tsx', mutate: mutate ?? undefined })
      mutate?.assertApplied()
      const mounted = await mountHarness(rm, code, '[data-ready]')
      await rm.addStyleTag({ content: css })
      for (const c of REMOVAL_CASES.filter((c) => !mutant || !c.off === !mutant.off)) {
        await rm.mouse.move(1270, 790)
        await rm.evaluate((menu) => window.__show(menu), c.menu)
        await settleAfterInteraction(rm, { frames: 10 })
        const opener = rm.locator(c.menu === '收進更多' ? '[data-case] [aria-haspopup="menu"]' : '[data-trigger]')
        if (c.menu === '右鍵') await opener.click({ button: 'right' })
        else if (c.hover) await opener.click()
        else { await opener.focus(); await rm.keyboard.press('Enter') }
        await rm.waitForSelector('[role="menu"][data-state="open"]', { timeout: 3000 }).catch(() => { throw new InstrumentError(`${c.name}:選單打不開`) })
        await settleAfterInteraction(rm, { frames: 10 })
        // Radix 把焦點搬到下一列排在計時器裡、子選單掛上才拿焦點:每按一下等焦點落地
        for (const key of c.keys ?? []) { await rm.keyboard.press(key); await settleAfterInteraction(rm, { frames: 4 }) }
        if (c.hover) { await rm.getByRole('menuitem', { name: c.hover, exact: true }).hover(); await settleAfterInteraction(rm, { frames: 4 }) }
        const before = await rm.evaluate(where)
        // 拿掉的同一個工作裡就讀第一次(接晚一格 = 那一格方向鍵沒有人收),再讀接下來 6 格
        const frames = await rm.evaluate(async ([change, read]) => {
          const at = new Function(`return (${read})()`)
          window.__change(change)
          await Promise.resolve()
          const seen = [at()]
          for (let i = 0; i < 6; i++) { await new Promise((next) => requestAnimationFrame(next)); seen.push(at()) }
          return seen
        }, [c.change, String(where)])
        await rm.keyboard.press(c.press ?? 'ArrowDown')
        await settleAfterInteraction(rm, { frames: 4 })
        const down = await rm.evaluate(where)
        rec(`RM${mutant ? `(${mutant.id})` : ''} ${c.name}`, judgeItemRemoval({ before, from: c.from, frames, down, expected: c }), `「${before}」→「${[...new Set(frames)].join('」→「')}」,再按 ${c.press ?? '↓'}「${down}」(應為「${c.to}」、「${c.down}」)`, { sabotaged: Boolean(mutant?.red.includes(c.name)) })
      }
      mounted.dispose()
    }
  } catch (error) {
    if (!(error instanceof InstrumentError)) throw error
    rec('RM', 'instrument', error.message)
  }
  await closeBrowserBetweenRounds(removalBrowser)

  // PR:打開選單的那一下放開
  await closeBrowserBetweenRounds(await runOpeningPress({ repo: REPO, selftest: SELFTEST, rec, launchBrowser, settle: settleAfterInteraction }))
  await closeBrowserBetweenRounds(await runQuickReturn({ repo: REPO, selftest: SELFTEST, rec, launchBrowser, settle: settleAfterInteraction }))
  await closeBrowserBetweenRounds(await runMenuShrink({ repo: REPO, selftest: SELFTEST, rec, launchBrowser, settle: settleAfterInteraction }))

  // CH3:Chip 整排停用(另開一個瀏覽器,打包原始碼)
  const chipBrowser = await launchBrowser(); const chips = await chipBrowser.newPage({ viewport: { width: 1280, height: 800 } })
  try {
    const css = await compileDsCss({ root: REPO, extraSources: [CHIP_HARNESS] })
    const mutate = SELFTEST ? mutantFor(REPO, CHIP_FILE, CHIP_MUTANT) : undefined
    const code = await bundleDsHarness({ root: REPO, harness: CHIP_HARNESS, harnessName: 'chip-group-disabled-harness.tsx', mutate })
    mutate?.assertApplied()
    const mounted = await mountHarness(chips, code, '[data-chips="multiple"] [data-slot="chip"]')
    await chips.addStyleTag({ content: css })
    for (const [type, label] of [['single', '單選'], ['multiple', '多選']]) {
      await settleAfterInteraction(chips, { frames: 10 })
      const chosen = () => chips.evaluate((t) => [...document.querySelectorAll(`[data-chips="${t}"] [data-slot="chip"][data-state="on"]`)].map((c) => c.textContent).join('、') || null, type)
      const before = await chosen()
      const more = chips.locator(`[data-chips="${type}"] button[aria-haspopup="menu"]`)
      if (!await more.count()) { rec(`CH3 ${label}`, 'instrument', '沒有 ⌄(這一排沒有放不下?)'); continue }
      // 用鍵盤打開:滑鼠點會留下上一顆 ⌄ 的提示,蓋住下一排的 ⌄
      await more.focus(); await chips.keyboard.press('Enter')
      const opened = await chips.waitForSelector('[role="menu"][data-state="open"]', { timeout: 3000 }).then(() => true, () => false)
      if (!opened) { rec(`CH3 ${label}`, 'instrument', '整排停用時 ⌄ 打不開選單'); continue }
      await settleAfterInteraction(chips, { frames: 10 })
      const items = chips.locator('[role="menu"][data-state="open"] [role^="menuitem"]')
      const m = { items: await items.count(), disabledItems: await chips.locator('[role="menu"][data-state="open"] [role^="menuitem"][data-disabled]').count(), before }
      // 停用的項目 Playwright 的 click() 不肯按,用真指標座標
      const box = await items.filter({ hasText: '工程筆記' }).first().boundingBox()
      if (!box) { rec(`CH3 ${label}`, 'instrument', '選單裡沒有「工程筆記」'); continue }
      await chips.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
      await settleAfterInteraction(chips, { frames: 6 })
      const after = await chosen()
      rec(`CH3 ${label}整排停用:⌄ 選單每一項都停用,點「工程筆記」選取不變`, judgeChipGroupDisabledMenu({ ...m, after }), `停用 ${m.disabledItems}/${m.items} 項,選中「${before}」→「${after}」`)
      await chips.keyboard.press('Escape')
    }
    mounted.dispose()
  } catch (error) {
    if (!(error instanceof InstrumentError)) throw error
    rec('CH3', 'instrument', error.message)
  }
  await closeBrowserBetweenRounds(chipBrowser)

  if (instrumentFails.length) {
    console.log(`✗ ${INSTRUMENT_FAIL_MARKER}:${instrumentFails.length} 個情境沒量到 —— 不是產品裁決,但這次不能宣稱選單鍵盤正確${SELFTEST ? ',也不能宣稱對照組紅得對' : ''}:`)
    for (const f of instrumentFails) console.log(`  · 情境 ${f.scenario}:${f.detail}`)
  }
  // selftest 至少要有一格被破壞的判定真的紅了,否則「全綠」只代表沒量到任何東西
  const red = failed > 0 || instrumentFails.length > 0 || (SELFTEST && sabotagedRed === 0)
  console.log(red ? `✗ dropdown-menu-keyboard ${failed} 條失敗、${instrumentFails.length} 個情境沒量到` : (SELFTEST ? '✓ selftest:舊行為每一格都被判紅,量具有效' : '✅ dropdown-menu-keyboard PASS(子選單 Esc 一次一層、Tab 收起往下走、浮鈕只在 Esc / 選項後回焦點)'))
  process.exit(red ? 1 : 0)
}
