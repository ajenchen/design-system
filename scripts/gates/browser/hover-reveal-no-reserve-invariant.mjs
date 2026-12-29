#!/usr/bin/env node
// @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#滑過才出現的列尾後綴 「**沒出現時不佔位,內容用滿整列;出現時內容截斷讓位**。」
// @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#格內滑過才出現的鈕 「**一格最多兩顆**」
// @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#怎麼寫 「- **成組切換**(0.1.0-beta.168,BL-370):大前綴 + 說明的列,列尾只放一顆滑過才出現的 `<ItemSuffix hoverReveal>` 時,它出現(滑過 / 鍵盤走到)那一刻同一列的行尾(兩行都是)藏起、不佔位,列高不變;它收起時行尾回來。」
// @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#怎麼寫 「藏起 = 寬 0 + 透明,讀屏照樣念得到。」
// @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#怎麼寫 「MenuItem:有 `tag` 或第二行行尾、`endContent` 只裝一顆 `<ItemSuffix hoverReveal>` 時(不論前綴),`tag` 進內容欄的行尾、那一顆直接當列尾(第 2 題),不排進第一行行尾 —— 第 1 題只管同時看得到的操作;也不包後綴容器 —— 包著的話它收起時容器的補距與 gap 仍佔位(下一節「沒出現時不佔位」;BL-370 規格核對 B-7)。」
// @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#怎麼寫 「大前綴 + 說明的列它出現時行尾藏起,小前綴的列並存。」
// @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#怎麼寫 「- **行尾怎麼藏**:寬 0 + 透明 + 裁掉,不佔位,名字 / 說明用滿那一行;列高不變。」
// @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#怎麼寫 「- **藏哪幾個**:同一列的行尾全藏(第一行、第二行)。」
// @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#怎麼寫 「- **讀屏**:藏起的行尾照樣念得到(不用 `display: none` / `visibility: hidden`)。」
// @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#怎麼寫 「- **選單裡的「聚焦」**:選單的聚焦是虛擬游標(cmdk `data-selected`、Radix `data-highlighted`),不是 `:focus-visible` → 宿主照下一節「實作」掛 `group-data-[selected=true]/menu-item:hover-reveal-expanded`,只在鍵盤移動游標時掛(先例 `../../components/AgentPanel/agent-panel.tsx` 對話紀錄列的 `cursorByKeyboard`;test-only 範例 `Command`「對話列的封存鈕」)。」
// @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#怎麼寫 「- **裡面的選單開著**:列尾照下一節的出現條件(選單開著)出現,行尾跟著藏;藏起看的是列尾真的出現了沒,不另寫條件。」
// @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#怎麼寫 「- **適用哪些列**:「一條限制」倒數第二列那種(大前綴或大列尾 + 有說明);小前綴或沒有說明的列照同表第一列(上面)並存、不藏;側欄列例外,預設互換,見下一節「側欄列的徽章與動作」。」
// @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#怎麼寫 「| 成組切換(列尾滑過才出現、出現時行尾藏起) | 列尾放一顆 `<ItemSuffix hoverReveal>`,行尾照上面寫;不另傳參數 | `endContent` 只放一顆 `<ItemSuffix hoverReveal>`(0.1.0-beta.168) |」
// @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#怎麼寫 「例外:`endContent` 只裝一顆滑過才出現的 `<ItemSuffix hoverReveal>` 的大頭像 + 說明列,走下面「成組切換」。」
// @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#一條限制:行尾和列尾不以不同的基準同時出現 「| 大前綴或大列尾 + 有說明,操作滑過 / 聚焦才出現、出現時行尾藏起 | 兩者沒有同時看得到 → 操作放列尾,它出現時行尾藏起(成組切換,寫法見「怎麼寫」) | 2 |」
// @implements packages/design-system/src/components/Menu/menu-item.spec.md#後綴的位置與對齊(`tag` / `endContent` / 開關) 「`endContent` 只裝一顆滑過才出現的 `<ItemSuffix hoverReveal>` 除外(下一條的成組切換)。」
// @implements packages/design-system/src/components/Menu/menu-item.spec.md#後綴的位置與對齊(`tag` / `endContent` / 開關) 「「滑過時用列尾取代行尾」的成組切換(0.1.0-beta.168):有 `tag` 或第二行行尾、`endContent` 只裝一顆 `<ItemSuffix hoverReveal>` 時(不論前綴),`tag` 進內容欄的行尾、那一顆直接當列尾,收起時不佔位;大頭像 + 說明的列它跟頭像那條線、出現時行尾藏起、收起時回來,小前綴的列並存;不另傳參數(同上規格「怎麼寫」)。」
// @implements packages/design-system/src/components/Sidebar/sidebar.spec.md#Inline actions（SidebarMenuButton suffix slot） 「滑過才出現的動作跟徽章互換,常駐的動作跟徽章並排;`inlineActions` / `inlineActionsSlot` / `SidebarMenuAction` 同一條。」
// @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#滑過才出現的列尾後綴:沒出現不佔位(2026-12-03) 「滑過才出現的動作出現時,同一列的 `SidebarMenuBadge` 藏起、不佔位,字只讓動作的寬;動作收起時徽章回來。」
// ═══════════════════════════════════════════════════════════════════════════
// 滑過才出現的後綴:沒出現不佔位(BL-221,2026-12-03);出現時 —— 列尾 / 表頭截斷讓位,格內浮在字上、被蓋住的字淡出(BL-251,2026-12-06)
// ═══════════════════════════════════════════════════════════════════════════
//
// SSOT:`packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md`「滑過才出現的列尾後綴:沒出現不佔位」
// 與「格內滑過才出現的鈕:浮在字上、被蓋住的字淡出」。
// 實作 = `styles/base.css` 的 `hover-reveal-collapsed` / `hover-reveal-expanded`(列尾 / 表頭)、`hover-reveal-overlay`(格,`hoverGroup="cell"`)
// + `item-anatomy.tsx` `ItemSuffix hoverReveal`(側欄另有列鈕右內距只在出現時讓出,`sidebar.tsx` revealReserve)。
// 修前(fa22e76d 以前):只切透明度,收起時後綴的寬(+ 距離)照樣佔著 —— 字在一個看不見的鈕前面就被截斷。
// BL-251 修前(479a36c2 以前):格內鉛筆出現時也截斷讓位 → 換行的標題格字變窄、重新換行、整列長高(合回點 6 實量 61 → 82)。
//
// 量(真建置、真滑鼠、真按鍵),每個表面一列:
//   C 收起(指標在遠處、沒有焦點):後綴寬 0、透明;內容格的右緣 = 出現時後綴的右緣(= 內容用滿整列 / 整格,沒有空位)
//   列尾 / 表頭(layout: push)
//     H 滑過那一列:後綴看得見(寬 > 0、opacity 1);內容右緣不超過後綴左緣,而且內容讓出的寬 ≥ 後綴寬(截斷讓位)
//     K 鍵盤:從該表面自己的鍵盤路線走進後綴裡的鈕 → 焦點在後綴裡、是鍵盤焦點、後綴出現、內容讓位
//   格內(layout: overlay)
//     H 滑過那一格:鈕看得見(opacity 1)、最多兩顆;內容的右緣 / 高度、整列高度與 C 相同(不擠字、不重新換行);
//       鈕貼著內容右緣、蓋在內容上、對第一行;把鈕藏起來截圖:鈕底下第一行那一條沒有字(淡出到透明),
//       同一塊拿掉遮罩再截一次必須有字(儀器看得到被蓋的字;mustCover 的表面一定要有),第二行以後拿不拿掉遮罩一樣(只淡出第一行)
//     K 鍵盤:Tab 到格裡的鈕 → 是鍵盤焦點、鈕出現、內容右緣 / 高度不變
//     P 指標(2026-12-10,0.1.0-beta.162 hoverhit):真滑鼠滑過那一格、移到每顆鈕的中心 → `elementFromPoint` 是那顆鈕(或它裡面的元素)、
//       computed cursor = pointer;再真按第一顆 → click 落在鈕上,有紀錄的範例(clickLog)紀錄要寫入。
//       錨:user 2026-12-10「滑過才出現的按鈕的範例的按鈕是連cursor 都沒出現」—— 0.1.0-beta.160 起被蓋住那一格的遮罩讓字自成一層,
//       畫在沒定位的鈕上面,命中照繪製順序 → 鈕中心最上層是字(游標 auto、沒有滑過底色、按了沒寫紀錄)。H 只量版面,看不到這件事。
//       M32 對照:修前建置(94439a2f)跑本閘,自訂格兩顆都紅、指名「在側邊預覽…」「複製…的連結」;LinkInput 鉛筆當時已因外殼自己的 `relative` 綠。
//   中文字型(BL-276,2026-12-06):mustCover 的表面要量得到「鈕底下被蓋的字」,靠的是範例標題用真的中文字型排(每字約 1em)。
//     PR #187 CI 紅(run 47604498908:單行標題格、自訂格兩顆「拿掉遮罩也 0% 是字」)當時 runner 沒有中文字型,中文每字約 8px,
//     標題伸不到鈕底下;那時這支閘自己往第一行插字補滿,並加 `--simulate-ci-glyphs` 在本機重現。現在 CI 裝了寫死版本的中文字型
//     (scripts/gates/static/ci-install-cjk-font.mjs),插字、它的儀器自檢與 --simulate-ci-glyphs 都拿掉,改成量之前呼叫共用的 probeCjkFont
//     (scripts/lib/cjk-font-probe.mjs)確認前提;前提不成立 = 儀器失效。字伸不到鈕底下仍由判定「拿掉遮罩後鈕底下也只有 0% 是字(儀器)」擋。
// 判定是純函式 judge;`--selftest` 跑判定表(只切透明度 / 只藏不讓 / 壓字 / 鍵盤走不到 / 格內擠字 / 重新換行 / 沒遮罩 / 不在第一行 /
// 超過兩顆 / 鈕中心最上層是字 / 游標不是手指 / 點了沒落在鈕上 / 點了紀錄沒寫入 / 少一個表面,各必紅)+ 淡出寬與列 gap 的兩處寫法一致(base.css ↔ horizontal-overflow.tsx FADE_WIDTH / item-anatomy.tsx ROW_GAP)。
// 對照組(同一份建置,在頁面上注入 CSS / JS;只開該紅的那幾個表面,一個都沒挑到也是紅):
//   `--control`:收起態改回「只切透明度」(寬照樣佔著)→ 每個表面的 C 都必紅。
//   `--control-squeeze`:格內出現時改回「截斷讓位」(寬回到內容寬)→ 每個格內表面的 H 都必紅(內容變窄;換行格另有列長高)。
//   `--control-mask`:格內拿掉遮罩 → 每個 mustCover 的格內表面 H 都必紅(鈕底下看得到字)。
//   `--control-swap`:拿掉成組切換(列尾出現時標的 data-row-end-shown 一出現就拔掉)→ 每個 swap 表面的 H / K 都必紅(行尾沒藏起)。
// 成組切換(BL-370,2026-12-20;row-suffix.spec.md「一條限制」倒數第二列 +「怎麼寫」成組切換):swap 表面另量同一列內容欄的行尾 ——
//   大前綴 + 說明的列(swap true):C 行尾看得見;H / K 列尾出現時每個行尾寬 0 + 透明、仍在無障礙樹(不是 display:none / visibility:hidden)、
//   列高不變、列尾中線 = 前綴中線;小圖示的列(swap false):列尾出現時行尾照樣看得見(規則的另一面)。
//
//   V 選單的虛擬游標(有 vkeys 的表面:焦點留在搜尋框、方向鍵反白那一列)、O 列尾裡的選單開著(有 menu 的表面:真滑鼠點開、指標移開):
//     列尾都要出現;成組切換表面的行尾跟 H / K 一樣藏起(row-suffix.spec.md「怎麼寫」成組切換逐題的「選單裡的「聚焦」」「裡面的選單開著」)。
//   `--control-swap-opacity`:行尾藏起改成只切透明度(寬照樣佔著)→ 每個 swap 表面必紅;`--control-vcursor`:拔掉宿主掛的鍵盤反白條件 → 每個有 vkeys 的表面 V 必紅。
//   O 進場前先把頁面歸到乾淨狀態並等元素本身:前一態(K 的鍵盤焦點)開出的提示泡泡在關閉動畫期間會蓋在列尾的鈕上,
//     按下落在泡泡上、選單打不開(2026-12-20 實測:原版 `--control` 跑 8 次失敗 4 次;在指標移到鈕上與按下之間多一次頁面往返的加印版 6 次 0 次失敗);所以先等頁面沒有 [role=tooltip] / [role=menu],
//     指標移到鈕上後再等「那一點就是鈕」才按,都是等元素,不固定睡。選單沒打開 = 儀器失效(紅),印按下那一刻的狀態與事件。
//   G 插槽裡的元件自己多畫幾顆(有 grow 的表面;2026-12-26):滑過中直接往後綴加兩顆、插槽本身沒換 → 後綴變寬、內容跟著再讓,不壓在一起。
//   Z 同一個插槽收光了 → 內容用滿整列,不留空位。
//   `--control-grow`:讓側欄只看插槽裡原有的那幾顆(修前)→ 每個有 grow 的表面 G 必紅。
//   B 側欄一列同時有徽章與動作(2026-12-26;直接打包原始碼畫,不進範例):插槽 / SidebarMenuAction × 常駐 / 滑過才出現,
//     看不到動作時徽章貼右緣、字到徽章 ≥ 列的右內距。常駐的動作:由左到右是 字、徽章、動作,徽章到動作 = 後綴之間的 8。
//     滑過才出現的動作出現時(滑過 / 鍵盤 / 選單開著 / 處理中):徽章藏起(透明,仍在讀屏裡),字到動作 = 列的右內距(只讓動作的寬)。
//     一列裡再放一層選單,滑過裡面那一列:外層那一列的徽章留著。
//     插槽寫成固定一份的列先停用、後來啟用(權限載完才能用):照樣讓出兩顆的寬,跟一開始就啟用的一樣。
//   `--control-badge`:徽章不知道同一列有動作、也不看動作出現了沒(修前)→ 看得到動作的每一列都必紅。只在插槽換了才量(修前)→ 剛好紅「先停用後啟用」那一列。再量一次「徽章連裡面那一層的列也看」→ 剛好紅外層那一列。
//   `--control-menu-dead`:擋掉列尾鈕的按下(鈕的 onPointerDown 收不到)→ 每個有 menu 的表面 O 必紅(選單打不開時閘不能綠)。
// Run: `node scripts/gates/browser/hover-reveal-no-reserve-invariant.mjs [--selftest | --control | --control-squeeze | --control-mask | --control-swap | --control-swap-opacity | --control-vcursor | --control-grow | --control-badge | --control-menu-dead]`(要 storybook-static;--control 各組由 npm run test:hover-reveal-no-reserve 在 CI 跑)
//
// @gate-contract
//   保證: 側欄列尾 ⋯ / +(含 SidebarMenuAction showOnHover)、樹狀列尾動作、選單項列尾(AI 對話列改名 / 刪除)、DataTable 表頭 ⌄
//         沒出現時不佔位(內容用滿整列),出現時內容截斷讓位,側欄插槽裡後來多幾顆也跟著讓、同一列有徽章時不疊(常駐的並排、滑過才出現的互換);格內滑過才出現的鈕(網址格、標題格、換行標題格的鉛筆,自訂格兩顆)
//         沒出現時不佔位,出現時浮在字上 —— 不擠字、不重新換行、列高不變、鈕底下的字淡出、最多兩顆;鍵盤走得到而且走到就出現;
//         格內的鈕出現後在字的上層:每顆鈕中心最上層是鈕、游標是手指,真滑鼠點得到(範例紀錄寫得進去);
//         成組切換:大前綴 + 說明的列,列尾出現(滑過 / 鍵盤)時同一列的行尾藏起(寬 0 + 透明、讀屏念得到)、列高不變、列尾跟前綴那條線,
//         收起時行尾回來;小圖示的列兩者並存。
//   紅: --selftest 判定表各形狀必紅、兩處寫法不一致必紅;--control / --control-squeeze / --control-mask 在真建置上注入 CSS,
//       對應的每個表面必紅(證明量得到佔位、擠字、沒遮罩);--control-swap 拔掉切換記號,每個 swap 表面必紅(量得到行尾沒藏起);現況與 --selftest 兩面由夜間分道跑(scripts/lib/gate-selftest-meta.mjs)。
//   綠: 修後建置必綠;先等 story 裡的後綴本身(openStory waitFor),量 computed 寬 / opacity 與 getBoundingClientRect、截圖比像素
//       (hover 回饋不做過渡,兩幀後即穩態),重跑結果相同;找不到後綴 / 內容格 = 儀器失效(exit 1),不是產品裁決。
//       量之前先確認中文由真的中文字型畫(probeCjkFont),不成立 = 儀器失效;mustCover 的表面字伸不到鈕底下 = 判定裡的儀器項紅。

import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const TOL = 1

/** 格內最多幾顆(row-suffix.spec.md「格內滑過才出現的鈕」;一手對照 governance/planning/2026-12-06-bl251-cell-hover-actions-overlay.md) */
// @value-source: packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md:167 「**一格最多兩顆**」
const MAX_OVERLAY_ACTIONS = 2
/** 鈕底下「沒有字」的上限 / 「有字」的下限(像素比例;字是 14px 的中文 / 英文,一顆鈕 24×24 底下有字時實量 ≥ 8%) */
const INK_GONE = 0.005
const INK_SEEN = 0.02

/** @returns {string[]} 不符的那幾條 */
export function judge(rows, expectedNames) {
  const bad = []
  const names = (rows ?? []).map((r) => r.name)
  for (const n of expectedNames) if (!names.includes(n)) bad.push(`少量了「${n}」這個表面`)
  for (const r of rows ?? []) {
    const { C, H, K } = r
    if (!(C.sW <= 0.5)) bad.push(`${r.name} C 收起:後綴寬 ${C.sW.toFixed(1)} ≠ 0(沒出現卻佔位)`)
    if (C.op !== '0') bad.push(`${r.name} C 收起:後綴 opacity ${C.op} ≠ 0`)
    if (r.layout === 'overlay') { judgeOverlay(r, bad); continue }
    if (!(C.cR >= H.sR - TOL)) bad.push(`${r.name} C 收起:內容右緣 ${C.cR.toFixed(1)} 沒到整列(出現時後綴右緣 ${H.sR.toFixed(1)}),空出 ${(H.sR - C.cR).toFixed(1)}px`)
    if (!(H.sW > 0) || H.op !== '1') bad.push(`${r.name} H 滑過:後綴寬 ${H.sW.toFixed(1)} / opacity ${H.op}(應看得見)`)
    else {
      if (!(H.cR <= H.sL + 0.5)) bad.push(`${r.name} H 滑過:內容右緣 ${H.cR.toFixed(1)} 壓到後綴左緣 ${H.sL.toFixed(1)}(沒讓位)`)
      if (!(C.cR - H.cR >= H.sW - 0.5)) bad.push(`${r.name} H 滑過:內容只讓出 ${(C.cR - H.cR).toFixed(1)}px < 後綴寬 ${H.sW.toFixed(1)}`)
    }
    if (!K.inSuffix) bad.push(`${r.name} K 鍵盤:走完路線焦點不在後綴裡(在 ${K.who})`)
    else {
      if (!K.keyboard) bad.push(`${r.name} K 鍵盤:焦點在後綴裡但不是鍵盤焦點(${K.who})`)
      if (!(K.sW > 0) || K.op !== '1') bad.push(`${r.name} K 鍵盤:焦點在後綴裡、後綴寬 ${K.sW.toFixed(1)} / opacity ${K.op}(應出現)`)
      else if (!(K.cR <= K.sL + 0.5)) bad.push(`${r.name} K 鍵盤:內容右緣 ${K.cR.toFixed(1)} 壓到後綴左緣 ${K.sL.toFixed(1)}`)
    }
    // V:選單的虛擬游標(方向鍵反白這一列、焦點還在搜尋框)→ 列尾要出現(row-suffix.spec.md 成組切換「選單裡的「聚焦」」;宿主掛的條件)
    if (r.V && (!(r.V.sW > 0) || r.V.op !== '1')) bad.push(`${r.name} V 鍵盤反白:後綴寬 ${r.V.sW.toFixed(1)} / opacity ${r.V.op}(方向鍵反白這一列時應出現)`)
    // O:列尾裡的選單開著、指標已移開 → 列尾照樣出現(同檔「滑過才出現的列尾後綴」出現條件:選單開著)
    if (r.O && (!(r.O.sW > 0) || r.O.op !== '1')) bad.push(`${r.name} O 選單開著:後綴寬 ${r.O.sW.toFixed(1)} / opacity ${r.O.op}(裡面的選單開著時應出現)`)
    // G:滑過中、插槽裡的元件自己多畫兩顆(插槽本身沒換)→ 內容跟著再讓
    if (r.G && !(r.G.sW > H.sW + 1)) bad.push(`${r.name} G 多兩顆:後綴寬 ${H.sW.toFixed(1)} → ${r.G.sW.toFixed(1)},沒有真的變寬(儀器)`)
    else if (r.G && !(r.G.cR <= r.G.sL + 0.5)) bad.push(`${r.name} G 多兩顆:內容右緣 ${r.G.cR.toFixed(1)} 壓到後綴左緣 ${r.G.sL.toFixed(1)}(沒跟著讓位)`)
    // Z:插槽裡的元件自己收光了 → 沒有後綴,內容用滿整列
    if (r.Z && !(r.Z.cR >= C.cR - TOL)) bad.push(`${r.name} Z 收光:內容右緣 ${r.Z.cR.toFixed(1)} 沒到整列 ${C.cR.toFixed(1)}(沒有動作卻留空位)`)
    if (r.swap != null) judgeSwap(r, bad)
  }
  return bad
}

/**
 * 成組切換(BL-370,row-suffix.spec.md「一條限制」倒數第二列 +「怎麼寫」成組切換):每一列的 sw = 同一列內容欄的行尾與對齊量值。
 * swap = true(大前綴 + 說明的列):C 收起時行尾看得見;H 滑過 / K 鍵盤列尾出現時,每個行尾寬 0 + 透明、仍在無障礙樹
 *   (不是 display:none / visibility:hidden)、列高不變、列尾的中線 = 前綴的中線(跟前綴那條線)。
 * swap = false(小前綴的列):列尾出現時行尾照樣看得見(兩者並存)。
 */
function judgeSwap(r, bad) {
  const SW_TOL = 1
  const seen = (e) => e.w > 0.5 && e.op === '1'
  const tag = (e) => `「${e.slot}」`
  const { C, H, K, V, O } = r
  if (!C.sw?.le?.length) { bad.push(`${r.name} C 收起:內容欄裡沒量到行尾(儀器)`); return }
  for (const e of C.sw.le) if (!seen(e)) bad.push(`${r.name} C 收起:行尾${tag(e)}寬 ${e.w.toFixed(1)} / opacity ${e.op}(列尾收起時行尾應看得見)`)
  const vis = (m) => m && m.sW > 0 && m.op === '1'
  for (const [k, m, shown] of [['H 滑過', H, vis(H)], ['K 鍵盤', K, K.inSuffix && vis(K)], ['V 鍵盤反白', V, vis(V)], ['O 選單開著', O, vis(O)]]) {
    if (!shown || !m.sw) continue // 列尾沒出現已由上面判紅
    for (const e of m.sw.le) {
      if (!r.swap) { if (!seen(e)) bad.push(`${r.name} ${k}:行尾${tag(e)}被藏起(寬 ${e.w.toFixed(1)} / opacity ${e.op})—— 小前綴的列列尾在第一行,兩者並存`); continue }
      if (!(e.w <= 0.5) || e.op !== '0') bad.push(`${r.name} ${k}:行尾${tag(e)}沒藏起(寬 ${e.w.toFixed(1)} / opacity ${e.op})—— 列尾出現時行尾要藏起`)
      else if (e.display === 'none' || e.vis !== 'visible') bad.push(`${r.name} ${k}:行尾${tag(e)}用 display ${e.display} / visibility ${e.vis} 藏起(讀屏念不到)`)
    }
    if (!r.swap) continue
    if (!(Math.abs(m.sw.rowH - C.sw.rowH) <= SW_TOL)) bad.push(`${r.name} ${k}:列高 ${C.sw.rowH.toFixed(1)} → ${m.sw.rowH.toFixed(1)}(切換時列高跳動)`)
    if (!(Math.abs(m.sw.sMid - m.sw.pMid) <= SW_TOL)) bad.push(`${r.name} ${k}:列尾中線 ${m.sw.sMid.toFixed(1)} ≠ 前綴中線 ${m.sw.pMid.toFixed(1)}(列尾沒跟前綴那條線)`)
  }
}

/** 格內(浮在字上):C 收起時內容用滿整格(到鈕的右緣);H / K 出現時內容與整列都不動、鈕蓋在第一行字尾、鈕底下的字淡出 */
function judgeOverlay(r, bad) {
  const { C, H, K, ink } = r
  const same = (a, b) => Math.abs(a - b) <= TOL
  if (!(C.cR >= H.bR - TOL)) bad.push(`${r.name} C 收起:內容右緣 ${C.cR.toFixed(1)} 沒到整格(鈕的右緣 ${H.bR.toFixed(1)}),空出 ${(H.bR - C.cR).toFixed(1)}px`)
  if (H.op !== '1' || !(H.n > 0)) bad.push(`${r.name} H 滑過:鈕沒出現(opacity ${H.op}、${H.n} 顆)`)
  else {
    if (H.n > MAX_OVERLAY_ACTIONS) bad.push(`${r.name} H 滑過:${H.n} 顆 > 最多 ${MAX_OVERLAY_ACTIONS} 顆(第三顆起收進「⋯」選單)`)
    if (!same(H.cR, C.cR) || !same(H.cW, C.cW)) bad.push(`${r.name} H 滑過:內容寬 ${C.cW.toFixed(1)} → ${H.cW.toFixed(1)}、右緣 ${C.cR.toFixed(1)} → ${H.cR.toFixed(1)}(擠字;格內的鈕要浮在字上)`)
    if (!same(H.cH, C.cH)) bad.push(`${r.name} H 滑過:內容高 ${C.cH.toFixed(1)} → ${H.cH.toFixed(1)}(字重新換行)`)
    if (!same(H.rowH, C.rowH)) bad.push(`${r.name} H 滑過:列高 ${C.rowH.toFixed(1)} → ${H.rowH.toFixed(1)}(整列長高)`)
    if (!same(H.bR, H.cR) || !(H.bL >= H.cL - TOL)) bad.push(`${r.name} H 滑過:鈕 ${H.bL.toFixed(1)}–${H.bR.toFixed(1)} 沒有貼著內容右緣 ${H.cR.toFixed(1)} 蓋在內容上(內容 ${H.cL.toFixed(1)} 起)`)
    const mid = (H.bT + H.bB) / 2, line = H.cT + H.lh / 2
    if (!(Math.abs(mid - line) <= 2)) bad.push(`${r.name} H 滑過:鈕的中線 ${mid.toFixed(1)} 不在第一行中線 ${line.toFixed(1)}`)
    if (!ink) bad.push(`${r.name} H 滑過:沒有鈕底下的截圖(儀器)`)
    else {
      if (r.mustCover && !(ink.underNoMask >= INK_SEEN)) bad.push(`${r.name} H 滑過:拿掉遮罩後鈕底下也只有 ${(ink.underNoMask * 100).toFixed(1)}% 是字 —— 這個表面必須量得到被蓋的字(儀器)`)
      if (ink.underNoMask >= INK_SEEN && !(ink.under <= INK_GONE)) bad.push(`${r.name} H 滑過:鈕底下還有 ${(ink.under * 100).toFixed(1)}% 是字(沒淡出;拿掉遮罩 ${(ink.underNoMask * 100).toFixed(1)}%)`)
      if (ink.below != null && !(ink.below <= INK_GONE)) bad.push(`${r.name} H 滑過:第二行鈕的下方拿不拿掉遮罩差 ${(ink.below * 100).toFixed(1)}%(只該淡出第一行)`)
    }
  }
  judgePointer(r, bad)
  if (!K.inSuffix) bad.push(`${r.name} K 鍵盤:走完路線焦點不在格裡的鈕上(在 ${K.who})`)
  else {
    if (!K.keyboard) bad.push(`${r.name} K 鍵盤:焦點在鈕上但不是鍵盤焦點(${K.who})`)
    if (K.op !== '1') bad.push(`${r.name} K 鍵盤:焦點在鈕上、鈕 opacity ${K.op}(應出現)`)
    else if (!same(K.cR, C.cR) || !same(K.cH, C.cH)) bad.push(`${r.name} K 鍵盤:內容右緣 ${C.cR.toFixed(1)} → ${K.cR.toFixed(1)}、高 ${C.cH.toFixed(1)} → ${K.cH.toFixed(1)}(鍵盤出現時也擠字 / 重新換行)`)
  }
}

/** 格內 P(真滑鼠):每顆鈕中心最上層是那顆鈕、游標是手指;真按第一顆落在鈕上,有紀錄的範例紀錄寫入 */
function judgePointer(r, bad) {
  const { P } = r
  if (!P || !P.buttons?.length) { bad.push(`${r.name} P 指標:沒量到鈕(儀器)`); return }
  for (const b of P.buttons) {
    if (!b.hitSelf) bad.push(`${r.name} P 指標:鈕「${b.label}」中心點最上層是 ${b.hit}(游標 ${b.cursor}),不是這顆鈕 —— 滑鼠碰不到、點不到`)
    else if (b.cursor !== 'pointer') bad.push(`${r.name} P 指標:鈕「${b.label}」中心點游標 ${b.cursor} ≠ pointer`)
  }
  if (!P.clicked) bad.push(`${r.name} P 指標:真滑鼠按鈕「${P.clickLabel}」,click 落在 ${P.clickTarget}(不是鈕)`)
  if (P.logged === false) bad.push(`${r.name} P 指標:按了鈕「${P.clickLabel}」範例紀錄沒寫入(紀錄:${P.log})`)
}

/**
 * 兩處寫法一致:base.css `hover-reveal-overlay` 的淡出寬 = horizontal-overflow.tsx `FADE_WIDTH`(Tabs 溢出同一個淡出),
 * 出現時往回挪的量與兩顆鈕之間的距離 = item-anatomy.tsx `ROW_GAP`(收起時 ItemSuffix 抵掉的列 gap、ItemSuffix 的 gap-2);
 * 樣式檔寫成 Tailwind gap-N 的同一個式子 `var(--spacing) * N`(--spacing 沿用 Tailwind 預設 0.25rem,DS 沒有覆寫)。純函式,回傳不符的那幾條。
 */
export function parity({ css, overflowTs, anatomyTs }) {
  const bad = []
  const fade = css.match(/--hover-reveal-overlay-fade:\s*(\d+)px/)?.[1]
  const shift = css.match(/margin-inline-start:\s*calc\(var\(--spacing\)\s*\*\s*-(\d+)\)/)?.[1]
  const between = css.match(/--hover-reveal-overlay-actions:\s*calc\(2 \* var\(--field-height-xs\)\s*\+\s*var\(--spacing\)\s*\*\s*(\d+)\)/)?.[1]
  const fadeTs = overflowTs.match(/export const FADE_WIDTH = (\d+)/)?.[1]
  const rowGapRem = anatomyTs.match(/const ROW_GAP = "([\d.]+)rem"/)?.[1]
  const gapTs = rowGapRem != null ? String(Number(rowGapRem) / 0.25) : null // ROW_GAP 換成 gap-N 的 N
  if (!fade || !fadeTs) bad.push(`讀不到淡出寬(base.css ${fade ?? '無'} / FADE_WIDTH ${fadeTs ?? '無'})`)
  else if (fade !== fadeTs) bad.push(`淡出寬 base.css ${fade}px ≠ horizontal-overflow.tsx FADE_WIDTH ${fadeTs}`)
  if (!shift || !between || !gapTs) bad.push(`讀不到列 gap(base.css 往回挪 ${shift ?? '無'} / 兩顆之間 ${between ?? '無'} / ROW_GAP gap-${gapTs ?? '無'})`)
  else {
    if (shift !== gapTs) bad.push(`往回挪 base.css gap-${shift} ≠ item-anatomy.tsx ROW_GAP gap-${gapTs}`)
    if (between !== gapTs) bad.push(`兩顆之間 base.css gap-${between} ≠ item-anatomy.tsx ROW_GAP gap-${gapTs}`)
  }
  return bad
}
const SRC = 'packages/design-system/src'
const readParitySources = () => ({
  css: readFileSync(join(process.cwd(), SRC, 'styles/base.css'), 'utf8'),
  overflowTs: readFileSync(join(process.cwd(), SRC, 'patterns/horizontal-overflow/horizontal-overflow.tsx'), 'utf8'),
  anatomyTs: readFileSync(join(process.cwd(), SRC, 'patterns/element-anatomy/item-anatomy.tsx'), 'utf8'),
})

// ── 表面(story、後綴、鍵盤路線)────────────────────────────────────────────
// keyStart:鍵盤路線的起點。'row' = 列本身(側欄是列鈕);其他字串 = 在列裡找的選擇器;`doc:` 開頭 = 整頁找。
const SURFACES = [
  { name: '側欄列尾 ⋯ / +', id: 'design-system-components-sidebar-展示--icon-collapse', suffix: '[data-sidebar="menu-inline-actions"][data-hover-reveal]', keyStart: 'row', keys: ['ArrowRight'], grow: true },
  // SidebarMenuAction showOnHover(絕對定位的單顆動作鈕;2026-12-04 規格核對必修 2 補進來 —— 之前只切透明度、列一直預留)
  { name: '側欄 SidebarMenuAction(showOnHover)', id: 'design-system-components-sidebar-展示--action-hover-state', suffix: '[data-sidebar="menu-action"][data-hover-reveal]', keyStart: 'row', keys: ['ArrowRight'] },
  { name: '樹狀列尾動作', id: 'design-system-components-treeview-展示--row-actions', suffix: '[data-tree-row]:not([aria-expanded]) > [data-hover-reveal]', keyStart: 'row', keys: ['ArrowRight'] },
  // vkeys = 虛擬游標路線(焦點留在搜尋框、方向鍵反白目標列);AgentPanel 對話紀錄列是「鍵盤反白也出現」的先例(cursorByKeyboard)。
  // V 接在 K 後面量,反白停在 K 走到的那一列:目標是第一列的用 ↓ ↑ 回到原處;不是第一列的先按 Home 從第一列數(Command「Home:第一項」)
  { name: '選單項列尾(AI 對話列)', id: 'design-system-components-agentpanel-展示--history-open', suffix: '[cmdk-item] [data-hover-reveal]', keyStart: 'doc:[cmdk-input]', keys: ['ArrowRight'], vkeys: ['ArrowDown', 'ArrowUp'] },
  // 格內(BL-251):浮在字上。mustCover = 這一格的字一定伸到鈕底下(量得到淡出);網址格的主機名短,伸不到就只量不擠字 / 不換行
  { name: '格內鉛筆(網址格)', layout: 'overlay', id: 'design-system-components-datatable-展示--inline-edit', suffix: '[data-cell-id] [data-hover-reveal]', keyStart: 'a', keys: ['Tab'] },
  { name: '格內鉛筆(標題格,單行截斷)', layout: 'overlay', mustCover: true, id: 'design-system-components-datatable-展示--title-start-content-probe', suffix: '[data-cell-id="SHOP-311:title"] [data-hover-reveal]', keyStart: '[data-link-stretch]', keys: ['Tab'] },
  { name: '格內鉛筆(標題格,換行)', layout: 'overlay', mustCover: true, wrapped: true, id: 'design-system-components-datatable-展示--title-start-content-probe', suffix: '[data-cell-id="SHOP-311:titleWrap"] [data-hover-reveal]', keyStart: '[data-link-stretch]', keys: ['Tab'] },
  // 自訂格:格裡只有這兩顆鈕可聚焦,鍵盤從下一列同一格的第一顆往回 Shift+Tab 進來(落在這一格的第二顆)
  // clickLog:範例按了鈕會跳通知;P 真按第一顆(「在側邊預覽」)後通知要出現 expect(等通知真的掛上才讀,不靠固定時間)
  { name: '格內兩顆鈕(自訂格,換行)', layout: 'overlay', mustCover: true, wrapped: true, id: 'design-system-components-datatable-展示--cell-hover-actions', suffix: '[data-cell-id="DOC-1:title"] [data-hover-reveal]', keyStart: 'doc:[data-cell-id="DOC-2:title"] button', keys: ['Shift+Tab'], clickLog: { sel: '[data-toast-visual-content]', expect: '2027 第一季產品路線圖' } },
  { name: '表頭 ⌄ 欄位選單', id: 'design-system-components-datatable-展示--inline-edit', suffix: '[role="columnheader"] [data-col-menu]', keyStart: '[role="button"]', keys: ['Tab'] },
  // 成組切換(BL-370):swap true = 大前綴 + 說明的列,列尾出現時行尾藏起;false = 小前綴的列,兩者並存(規則的另一面)。
  // 以零件組的列:鍵盤從第二列的「⋯」Shift+Tab 回到第一列的「⋯」;選單項(MenuItem 經 Command)走 → 進反白列(同 AI 對話列),
  // 那一列第一個東西是頭像的名片、第二個是封存鈕 → 按兩下
  // menu = 列尾那顆鈕打開選單(O:真滑鼠點開、指標移開再量)
  { name: '成組切換(以零件組的對話列)', swap: true, menu: true, id: 'design-system-patterns-item-anatomy--row-end-reveal-swap', suffix: '[aria-label="最近的對話"] li [data-hover-reveal]', keyStart: 'doc:[aria-label="最近的對話"] li:nth-child(2) button', keys: ['Shift+Tab'] },
  { name: '成組切換(選單項的對話列)', swap: true, id: 'design-system-internal-command-展示--conversation-row-actions', suffix: '[cmdk-item] [data-hover-reveal]', keyStart: 'doc:[cmdk-input]', keys: ['ArrowRight', 'ArrowRight'], vkeys: ['ArrowDown', 'ArrowUp'] },
  // 第三列(沒有未讀 = 只有第一行行尾):MenuItem 把 `tag` 改排進內容欄第一行行尾那一條(規格「怎麼寫」例外句)
  { name: '成組切換(選單項只有第一行行尾的列)', swap: true, id: 'design-system-internal-command-展示--conversation-row-actions', suffix: '[cmdk-group-items] > :nth-child(3) [data-hover-reveal]', keyStart: 'doc:[cmdk-input]', keys: ['ArrowDown', 'ArrowDown', 'ArrowRight', 'ArrowRight'], vkeys: ['Home', 'ArrowDown', 'ArrowDown'] },
  { name: '成組切換不套用(小圖示的頻道列)', swap: false, menu: true, id: 'design-system-patterns-item-anatomy--row-end-reveal-swap', suffix: '[aria-label="頻道"] li [data-hover-reveal]', keyStart: 'doc:[aria-label="頻道"] li:nth-child(2) button', keys: ['Shift+Tab'] },
  // 選單項小圖示 + `tag` + 滑過才出現的列尾(BL-370 B-7):`tag` 進內容欄行尾、那顆鈕直接當列尾 —— 收起不佔位(C)、出現時行尾不藏(swap false)
  { name: '成組切換不套用(選單項小圖示 + tag 的頻道列)', swap: false, id: 'design-system-internal-command-展示--channel-row-actions-probe', suffix: '[cmdk-item] [data-hover-reveal]', keyStart: 'doc:[cmdk-input]', keys: ['ArrowRight'], vkeys: ['ArrowDown', 'ArrowUp'] },
]
const NAMES = SURFACES.map((s) => s.name)

// ── 判定表 ──────────────────────────────────────────────────────────────────
const swapOf = (n) => SURFACES.find((s) => s.name === n)?.swap
// 成組切換表面的 sw:行尾兩個(第一行 / 第二行),列高 64,前綴與列尾的中線 32
const LE = (w, op) => [{ slot: 'label-line-end', w, op, display: 'flex', vis: 'visible' }, { slot: 'description-line-end', w, op, display: 'flex', vis: 'visible' }]
const SW = (name, state, o) => {
  const sw = swapOf(name)
  if (sw == null) return {}
  const hide = sw === true && state !== 'C'
  return { sw: { le: LE(hide ? 0 : 30, hide ? '0' : '1'), rowH: 64, sMid: 32, pMid: 32, ...o } }
}
const surf = (n) => SURFACES.find((s) => s.name === n) ?? {}
const ROW = (name, o = {}) => ({
  name,
  ...(swapOf(name) != null ? { swap: swapOf(name) } : {}),
  ...(surf(name).vkeys ? { V: { sW: 40, op: '1', sL: 252, sR: 292, cR: 244, ...SW(name, 'V', o.swV), ...o.V } } : {}),
  ...(surf(name).menu ? { O: { sW: 40, op: '1', sL: 252, sR: 292, cR: 244, ...SW(name, 'O', o.swO), ...o.O } } : {}),
  ...(surf(name).grow ? { G: { sW: 88, op: '1', sL: 204, sR: 292, cR: 196, ...o.G }, Z: { cR: 300, ...o.Z } } : {}),
  C: { sW: 0, op: '0', sL: 300, sR: 300, cR: 300, ...SW(name, 'C', o.swC), ...o.C },
  H: { sW: 40, op: '1', sL: 252, sR: 292, cR: 244, ...SW(name, 'H', o.swH), ...o.H },
  K: { inSuffix: true, keyboard: true, who: 'button', sW: 40, op: '1', sL: 252, sR: 292, cR: 244, ...SW(name, 'K', o.swK), ...o.K },
})
// 格內一列的正確形狀:內容 100–300(寬 200)、鈕 276–300 蓋在第一行(內容上緣 30、行高 20 → 中線 40)
const OROW = (name, o = {}, flags = {}) => ({
  name, layout: 'overlay', ...flags,
  C: { sW: 0, op: '0', cL: 100, cR: 300, cW: 200, cT: 30, cH: 40, rowH: 61, lh: 20, ...o.C },
  H: { op: '1', n: 1, cL: 100, cR: 300, cW: 200, cT: 30, cH: 40, rowH: 61, lh: 20, bL: 276, bR: 300, bT: 28, bB: 52, ...o.H },
  K: { inSuffix: true, keyboard: true, who: 'button', op: '1', cR: 300, cW: 200, cH: 40, ...o.K },
  ink: { under: 0, underNoMask: 0.12, below: 0, ...o.ink },
  P: { buttons: [{ label: '鈕', hitSelf: true, hit: 'svg', cursor: 'pointer' }], clicked: true, clickLabel: '鈕', clickTarget: 'svg', log: null, logged: null, ...o.P },
})
const isOverlay = (n) => SURFACES.find((s) => s.name === n)?.layout === 'overlay'
const flagsOf = (n) => { const s = SURFACES.find((x) => x.name === n); return { mustCover: s?.mustCover === true } }
const GOOD = NAMES.map((n) => (isOverlay(n) ? OROW(n, {}, flagsOf(n)) : ROW(n)))
const swap = (i, o) => GOOD.map((r, j) => (j === i ? ROW(r.name, o) : r))
const PUSH_IDX = GOOD.map((r, i) => (r.layout === 'overlay' ? -1 : i)).filter((i) => i >= 0)
const OVERLAY_IDX = GOOD.map((r, i) => (r.layout === 'overlay' ? i : -1)).filter((i) => i >= 0)
const swapO = (k, o) => GOOD.map((r, j) => (j === OVERLAY_IDX[k] ? OROW(r.name, o, flagsOf(r.name)) : r))
const SWAP_IDX = GOOD.map((r, i) => (r.swap === true ? i : -1)).filter((i) => i >= 0)
const KEEP_IDX = GOOD.map((r, i) => (r.swap === false ? i : -1)).filter((i) => i >= 0)
const V_IDX = GOOD.map((r, i) => (r.V ? i : -1)).filter((i) => i >= 0)
const O_IDX = GOOD.map((r, i) => (r.O ? i : -1)).filter((i) => i >= 0)
const SWAP_V = GOOD.findIndex((r) => r.swap === true && r.V)
const SWAP_O = GOOD.findIndex((r) => r.swap === true && r.O)
/** B:側欄一列同時有徽章與動作。shown = 這一刻看得到動作;數字是相對列右緣往左量的 */
// @value-source: packages/design-system/src/components/Sidebar/sidebar.spec.md 「| 多個 action 間距 | `gap-2`(8px) |」
const ROW_END_GAP_PX = 8
export function judgeBadge(rows) {
  const bad = []
  for (const r of rows) {
    const at = `側欄徽章 × ${r.name} ${r.state}`
    if (r.shown !== r.wantShown) { bad.push(`${at}:動作${r.shown ? '看得到' : '看不到'},應該相反`); continue }
    if (r.shown && r.swaps) {
      if (r.badgeSeen) bad.push(`${at}:徽章沒有藏起,跟動作疊在同一個位置`)
      if (!r.badgeRead) bad.push(`${at}:徽章從讀屏裡拿掉了`)
      if (Math.abs(r.textToAction - r.inset) > TOL) bad.push(`${at}:字到動作 ${r.textToAction.toFixed(1)},應為 ${r.inset}(只讓動作的寬)`)
      continue
    }
    if (!r.badgeSeen) bad.push(`${at}:徽章看不到`)
    if (r.shown && Math.abs(r.badgeToAction - ROW_END_GAP_PX) > TOL) bad.push(`${at}:徽章到動作 ${r.badgeToAction.toFixed(1)},應為 ${ROW_END_GAP_PX}(負的 = 疊在一起)`)
    if (!r.shown && Math.abs(r.badgeToEdge - r.inset) > TOL) bad.push(`${at}:徽章離右緣 ${r.badgeToEdge.toFixed(1)},應為 ${r.inset}(沒有動作卻讓位)`)
    if (r.textToBadge < r.inset - TOL) bad.push(`${at}:字到徽章 ${r.textToBadge.toFixed(1)},應 ≥ ${r.inset}`)
  }
  return bad
}
const BADGE_ROW = (o = {}) => ({ name: '插槽', state: '常駐', swaps: false, wantShown: true, shown: true, badgeSeen: true, badgeRead: true, badgeToAction: 8, badgeToEdge: 64, textToBadge: 16, textToAction: 48, inset: 16, ...o })
const SWAP_ROW = (o = {}) => BADGE_ROW({ state: '滑過', swaps: true, badgeSeen: false, badgeToAction: -40, badgeToEdge: 16, textToBadge: -8, textToAction: 16, ...o })
const BADGE_TABLE = [
  ['徽章在動作左邊', [BADGE_ROW()], true],
  ['看不到動作,徽章貼右緣', [BADGE_ROW({ wantShown: false, shown: false, badgeToAction: null, badgeToEdge: 16 })], true],
  ['徽章疊在動作上(修前)', [BADGE_ROW({ badgeToAction: -40, badgeToEdge: 16 })], false],
  ['看不到動作,徽章卻讓了位', [BADGE_ROW({ wantShown: false, shown: false, badgeToAction: null })], false],
  ['字壓到徽章', [BADGE_ROW({ textToBadge: -8 })], false],
  ['該出現的沒出現', [BADGE_ROW({ shown: false, badgeToEdge: 16 })], false],
  ['常駐的動作,徽章不見了', [BADGE_ROW({ badgeSeen: false })], false],
  ['滑過才出現的動作出現,徽章藏起', [SWAP_ROW()], true],
  ['動作出現,徽章還看得到', [SWAP_ROW({ badgeSeen: true })], false],
  ['動作出現,徽章從讀屏裡拿掉', [SWAP_ROW({ badgeRead: false })], false],
  ['動作出現,字替徽章多讓一份', [SWAP_ROW({ textToAction: 40 })], false],
]

const TABLE = [
  ['正確形狀', GOOD, true],
  ['修前形狀:只切透明度(收起時寬照樣佔著、內容沒到整列)', swap(0, { C: { sW: 40, cR: 244 } }), false],
  ['只藏不讓:寬 0 但內容沒拿回(右內距仍預留)', swap(1, { C: { cR: 244 } }), false],
  ['收起時仍看得見', swap(2, { C: { op: '1' } }), false],
  ['出現時壓到字', swap(3, { H: { cR: 270 } }), false],
  ['出現時內容沒讓夠', swap(3, { H: { cR: 252 }, C: { cR: 270 } }), false],
  ['插槽裡多兩顆,內容沒跟著讓(修前)', swap(0, { G: { cR: 244 } }), false],
  ['插槽裡收光了,右邊還留空位(修前)', swap(0, { Z: { cR: 244 } }), false],
  ['插槽裡多兩顆,後綴沒變寬(儀器)', swap(0, { G: { sW: 40, sL: 252 } }), false],
  ['滑過沒出現', swap(PUSH_IDX[4], { H: { sW: 0, op: '0' } }), false],
  ['鍵盤走不到後綴', swap(PUSH_IDX[2], { K: { inSuffix: false, who: 'body' } }), false],
  ['鍵盤走到了但沒出現(寬 0 的透明鈕)', swap(0, { K: { sW: 0, op: '0' } }), false],
  ['焦點在後綴裡但是指標焦點', swap(1, { K: { keyboard: false } }), false],
  ['少一個表面', GOOD.slice(1), false],
  // 格內(浮在字上)
  ['格內:出現時擠字(內容變窄)', swapO(0, { H: { cR: 270, cW: 170 } }), false],
  ['格內:出現時字重新換行(內容長高)', swapO(1, { H: { cH: 60 } }), false],
  ['格內:出現時整列長高', swapO(1, { H: { rowH: 82 } }), false],
  ['格內:鈕沒蓋在內容上(畫在內容右邊外面)', swapO(0, { H: { bL: 300, bR: 324 } }), false],
  ['格內:鈕不在第一行', swapO(1, { H: { bT: 48, bB: 72 } }), false],
  ['格內:鈕底下的字沒淡出', swapO(2, { ink: { under: 0.12 } }), false],
  ['格內:第二行也被淡出', swapO(2, { ink: { below: 0.08 } }), false],
  ['格內:該量得到被蓋的字卻沒量到(儀器)', swapO(1, { ink: { underNoMask: 0, under: 0 } }), false],
  ['格內:三顆', swapO(3, { H: { n: 3 } }), false],
  ['格內:收起時內容沒用滿整格', swapO(0, { C: { cR: 270 } }), false],
  ['格內:鍵盤出現時擠字', swapO(1, { K: { cR: 270 } }), false],
  ['格內:鍵盤走到了但鈕沒出現', swapO(2, { K: { op: '0' } }), false],
  ['格內:不是 mustCover、伸不到鈕底下(字短)→ 不判淡出', swapO(0, { ink: { underNoMask: 0, under: 0 } }), true],
  // 0.1.0-beta.160–161 自訂格的樣子(user 2026-12-10):版面全對,鈕中心最上層卻是前面那段字
  ['格內:鈕中心點最上層是前面那段字(滑鼠碰不到鈕)', swapO(3, { P: { buttons: [{ label: '在側邊預覽', hitSelf: false, hit: 'span.hover-reveal-overlay-content', cursor: 'auto' }, { label: '複製連結', hitSelf: true, hit: 'svg', cursor: 'pointer' }] } }), false],
  ['格內:鈕中心是鈕、游標卻不是手指', swapO(0, { P: { buttons: [{ label: '編輯連結', hitSelf: true, hit: 'svg', cursor: 'auto' }] } }), false],
  ['格內:真滑鼠按了,click 沒落在鈕上', swapO(1, { P: { clicked: false, clickTarget: 'span.hover-reveal-overlay-content' } }), false],
  ['格內:按了鈕範例紀錄沒寫入', swapO(3, { P: { log: '還沒有按過鈕', logged: false } }), false],
  ['格內:沒量到鈕(P 空)', swapO(2, { P: { buttons: [] } }), false],
  // 成組切換(BL-370)
  ['成組切換:列尾出現了、行尾沒藏起(= 修前:沒有這組開關)', swap(SWAP_IDX[0], { swH: { le: LE(30, '1') } }), false],
  ['成組切換:鍵盤走到列尾、行尾沒藏起', swap(SWAP_IDX[1], { swK: { le: LE(30, '1') } }), false],
  ['成組切換:行尾只透明、寬還佔著', swap(SWAP_IDX[0], { swH: { le: LE(30, '0') } }), false],
  ['成組切換:行尾用 display:none 藏起(讀屏念不到)', swap(SWAP_IDX[1], { swH: { le: LE(0, '0').map((e) => ({ ...e, display: 'none' })) } }), false],
  ['成組切換:收起時行尾也看不見', swap(SWAP_IDX[0], { swC: { le: LE(0, '0') } }), false],
  ['成組切換:切換時列高跳動', swap(SWAP_IDX[1], { swH: { rowH: 72 } }), false],
  ['成組切換:列尾沒跟前綴那條線(對第一行)', swap(SWAP_IDX[0], { swH: { sMid: 18 } }), false],
  ['成組切換:內容欄裡沒量到行尾(儀器)', swap(SWAP_IDX[0], { swC: { le: [] } }), false],
  ['成組切換不套用:小前綴的列行尾被藏起', swap(KEEP_IDX[0], { swH: { le: LE(0, '0') } }), false],
  ['選單方向鍵反白這一列,列尾沒出現(宿主沒掛鍵盤反白條件)', swap(V_IDX[0], { V: { sW: 0, op: '0' } }), false],
  ['列尾裡的選單開著、指標移開後列尾收起', swap(O_IDX[0], { O: { sW: 0, op: '0' } }), false],
  ['成組切換:方向鍵反白時列尾出現、行尾沒藏起', swap(SWAP_V, { swV: { le: LE(30, '1') } }), false],
  ['成組切換:選單開著時列尾出現、行尾沒藏起', swap(SWAP_O, { swO: { le: LE(30, '1') } }), false],
  ['成組切換不套用:選單開著時小前綴的列行尾被藏起', swap(O_IDX.find((i) => GOOD[i].swap === false), { swO: { le: LE(0, '0') } }), false],
  ['成組切換不套用(選單項小圖示 + tag):`tag` 沒進內容欄(= 修前:跟那顆鈕一起包在後綴容器裡)', swap(GOOD.findIndex((r) => r.name === '成組切換不套用(選單項小圖示 + tag 的頻道列)'), { swC: { le: [] } }), false],
]
/** 對照組的判定:挑到的每一個表面都要有指定開頭的那一條;一個表面都沒挑到 = 什麼都沒驗到,一樣是紅 */
export function controlGaps(names, lines, prefixes) {
  if (!names.length) return ['(一個表面都沒挑到)']
  return names.filter((n) => !lines.some((line) => prefixes.some((p) => line.startsWith(`${n} ${p}`))))
}
const CONTROL_TABLE = [
  ['每個挑到的表面都有指定的那一條', ['甲', '乙'], ['甲 H 滑過:行尾還在', '乙 K 鍵盤:行尾還在'], true],
  ['少一個表面沒紅', ['甲', '乙'], ['甲 H 滑過:行尾還在'], false],
  ['紅的是別的條目', ['甲'], ['甲 C 收起:後綴寬 40'], false],
  ['一個表面都沒挑到', [], ['甲 H 滑過:行尾還在'], false],
]
function selftest() {
  let f = 0
  for (const [name, names, lines, want] of CONTROL_TABLE) {
    const pass = controlGaps(names, lines, ['H 滑過:行尾', 'K 鍵盤:行尾']).length === 0
    if (pass !== want) f++
    console.log(`${pass === want ? '✓' : '✗'} selftest「對照組判定:${name}」→ ${pass ? '成立' : '不成立'}(應${want ? '成立' : '不成立'})`)
  }
  for (const [name, rows, want] of TABLE) {
    const pass = judge(rows, NAMES).length === 0
    if (pass !== want) f++
    console.log(`${pass === want ? '✓' : '✗'} selftest「${name}」→ 判${pass ? '綠' : '紅'}(應${want ? '綠' : '紅'})`)
  }
  for (const [name, rows, want] of BADGE_TABLE) {
    const pass = judgeBadge(rows).length === 0
    if (pass !== want) f++
    console.log(`${pass === want ? '✓' : '✗'} selftest「${name}」→ 判${pass ? '綠' : '紅'}(應${want ? '綠' : '紅'})`)
  }
  // 兩處寫法一致:現行原始碼必綠;改掉其中一邊必紅(對照組)
  const src = readParitySources()
  const cases = [
    ['現行原始碼:淡出寬與列 gap 兩處一致', src, true],
    ['對照:base.css 淡出寬改成 24px', { ...src, css: src.css.replace(/(--hover-reveal-overlay-fade:\s*)\d+px/, '$124px') }, false],
    ['對照:ROW_GAP 改成 0.75rem', { ...src, anatomyTs: src.anatomyTs.replace(/const ROW_GAP = "[^"]+"/, 'const ROW_GAP = "0.75rem"') }, false],
    ['對照:樣式檔往回挪改成 gap-3', { ...src, css: src.css.replace(/(margin-inline-start:\s*calc\(var\(--spacing\)\s*\*\s*-)\d+/, '$13') }, false],
    ['對照:樣式檔兩顆之間改成 gap-1', { ...src, css: src.css.replace(/(--hover-reveal-overlay-actions:\s*calc\(2 \* var\(--field-height-xs\)\s*\+\s*var\(--spacing\)\s*\*\s*)\d+/, '$11') }, false],
  ]
  for (const [name, input, want] of cases) {
    const p = parity(input)
    const pass = p.length === 0
    if (pass !== want) f++
    console.log(`${pass === want ? '✓' : '✗'} selftest「${name}」→ 判${pass ? '綠' : '紅'}(應${want ? '綠' : '紅'})${p.length ? `:${p.join(';')}` : ''}`)
  }
  return f
}
if (process.argv.includes('--selftest')) { const f = selftest(); process.exit(f ? 1 : 0) }

// ── 量測 ────────────────────────────────────────────────────────────────────
// 對照組(成組切換):行尾藏起改成只切透明度 —— 寬照樣佔著,名字 / 說明拿不回那一段
const CONTROL_SWAP_OPACITY_CSS = '.line-end-swap{width:auto!important;overflow:visible!important;margin-inline-start:0!important}'
// 對照組(虛擬游標):拿掉宿主掛的「鍵盤反白也出現」條件(AgentPanel / Command 範例的 group-data-[selected=true]/menu-item:hover-reveal-expanded)
const CONTROL_VCURSOR_JS = `const strip = () => document.querySelectorAll('[data-hover-reveal]').forEach((e) => { for (const c of [...e.classList]) if (c.includes('data-[selected=true]') && c.endsWith(':hover-reveal-expanded')) e.classList.remove(c) })
strip(); new MutationObserver(strip).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true })`
// 對照組(選單打不開):列尾鈕的按下在 document 捕獲階段就擋掉,React 的 onPointerDown 收不到 → 選單不開
const CONTROL_MENU_DEAD_JS = `for (const t of ['pointerdown', 'mousedown', 'click']) document.addEventListener(t, (e) => { if (e.target.closest?.('[data-hover-reveal] button')) { e.stopImmediatePropagation(); e.preventDefault() } }, true)`
// 對照組(成組切換):拿掉切換 —— 列尾出現時標的 data-row-end-shown 一出現就拔掉(行尾的 line-end-swap 看不到記號 = 修前沒有這組開關)
// 對照組:側欄只看插槽裡原有的那幾顆(= 修前):看增減的、看插槽自己的寬的都不給。頁面開之前就要換掉,掛上後再拔就晚了
const CONTROL_GROW_INIT = `for (const name of ['MutationObserver', 'ResizeObserver']) { const Base = window[name]; window[name] = class extends Base { observe(target, options) { if (!target.matches?.('[data-sidebar="menu-inline-actions"]')) super.observe(target, options) } } }`
const CONTROL_SWAP_JS = `document.querySelectorAll('[data-row-end-shown]').forEach((e) => e.removeAttribute('data-row-end-shown'));
new MutationObserver((ms) => { for (const m of ms) if (m.target.hasAttribute('data-row-end-shown')) m.target.removeAttribute('data-row-end-shown') })
  .observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['data-row-end-shown'] })`
// 對照組:收起態改回「只切透明度」—— 寬照樣佔著(連同與內容的距離);側欄列鈕的預留一直套上;表頭修前寫法的 ⌄ 一樣佔寬
const CONTROL_CSS = [
  '.hover-reveal-collapsed{width:auto!important;overflow:visible!important;margin-inline-end:0!important}',
  '[data-sidebar="menu-button"][style*="--sidebar-inline-actions-reserve"]{padding-right:var(--sidebar-inline-actions-reserve)!important}',
  // SidebarMenuAction showOnHover:修前列鈕一直讓出 --sidebar-menu-action-reserve
  'li:has(> [data-sidebar="menu-action"][data-hover-reveal]) > [data-sidebar="menu-button"]{padding-right:var(--sidebar-menu-action-reserve)!important}',
  '[data-col-menu]:not([data-hover-reveal]){width:auto!important;margin-inline-start:.5rem!important}',
].join('\n')
// 對照組(格內):滑過那一格時改回 BL-221 的「截斷讓位」(= 479a36c2 以前格內鉛筆的樣子):寬回到內容寬、不往回挪
const CONTROL_SQUEEZE_CSS = '[role="row"] :hover .hover-reveal-overlay, [role="row"] :hover.hover-reveal-overlay{width:auto!important;margin-inline-start:0!important}'
// 對照組(格內):拿掉遮罩 → 鈕底下的字露出來
const CONTROL_MASK_CSS = ':has(+ .hover-reveal-overlay){mask-image:none!important;-webkit-mask-image:none!important}'
/**
 * 對照組一列一種弄壞:css / js = 注入什麼,scope = 哪些表面該紅 —— 只開這幾個(正式判定仍開全部),prefixes = 每個都必須有的那一條。
 * instrument:該紅的是儀器失效那一欄(選單沒打開),不是 judge 的條目。
 */
const CONTROLS = {
  '--control': { label: '改回只切透明度', css: CONTROL_CSS, scope: () => true, prefixes: ['C 收起'], what: '佔位' },
  '--control-squeeze': { label: '格內改回截斷讓位', css: CONTROL_SQUEEZE_CSS, scope: (s) => s.layout === 'overlay', prefixes: ['H 滑過:內容寬', 'H 滑過:列高'], what: '擠字' },
  '--control-mask': { label: '格內拿掉遮罩', css: CONTROL_MASK_CSS, scope: (s) => s.layout === 'overlay' && s.mustCover, prefixes: ['H 滑過:鈕底下還有'], what: '沒淡出的字' },
  '--control-swap': { label: '拿掉成組切換', js: CONTROL_SWAP_JS, scope: (s) => s.swap === true, prefixes: ['H 滑過:行尾', 'K 鍵盤:行尾'], what: '行尾沒藏起' },
  '--control-swap-opacity': { label: '行尾藏起改成只切透明度', css: CONTROL_SWAP_OPACITY_CSS, scope: (s) => s.swap === true, prefixes: ['H 滑過:行尾', 'K 鍵盤:行尾'], what: '行尾的寬還佔著' },
  '--control-vcursor': { label: '拿掉鍵盤反白條件', js: CONTROL_VCURSOR_JS, scope: (s) => Boolean(s.vkeys), prefixes: ['V 鍵盤反白:後綴'], what: '方向鍵反白時列尾沒出現' },
  '--control-grow': { label: '側欄只看插槽裡原有的那幾顆', init: CONTROL_GROW_INIT, scope: (s) => s.grow === true, prefixes: ['G 多兩顆:內容右緣'], what: '沒跟著讓位' },
  '--control-menu-dead': { label: '選單打不開', js: CONTROL_MENU_DEAD_JS, scope: (s) => Boolean(s.menu), prefixes: ['O:點了列尾的鈕,選單沒打開'], what: '選單沒打開', instrument: true },
}
const control = CONTROLS[process.argv.find((a) => Object.hasOwn(CONTROLS, a))] ?? null
const CONTROL_BADGE = process.argv.includes('--control-badge')
const OPENED = control ? SURFACES.filter(control.scope) : SURFACES
const OPENED_NAMES = OPENED.map((s) => s.name)

const { startA11yStaticServer } = await import('../../lib/a11y-static-server.mjs')
const { openStory, StoryRenderInstrumentError, launchBrowserOrSkip, requireStorybookBuild } = await import('../../lib/launch-browser.mjs')
const { describeCjkFont, probeCjkFont } = await import('../../lib/cjk-font-probe.mjs')
const { PNG } = createRequire(join(process.cwd(), 'package.json'))('pngjs')
const S = join(process.cwd(), 'storybook-static')
requireStorybookBuild(join(S, 'index.json'))
if (selftest()) { console.error('✗ INSTRUMENT-FAIL 判定表不符'); process.exit(2) }
const VW = 1600
const VH = 1000
const sv = await startA11yStaticServer({ rootDirectory: S, defaultFile: 'iframe.html' })
const br = await launchBrowserOrSkip({}, { cleanup: () => sv.stop() })
const pg = await br.newPage({ viewport: { width: VW, height: VH } })

// B:側欄徽章 × 動作。DS 自己的範例沒有這個組合(一般不建議兩個一起放),直接打包原始碼畫
const BADGE_HARNESS = `import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { MoreHorizontal, Plus } from 'lucide-react'
import { Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarMenu, SidebarMenuAction, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, SidebarProvider } from '@/design-system/components/Sidebar/sidebar'
import { ItemInlineActionButton } from '@/design-system/patterns/element-anatomy/item-anatomy'
const NAME = '第三季行動版結帳流程改版與會員點數整合專案'
const slot = <><ItemInlineActionButton icon={Plus} aria-label="新增" /><ItemInlineActionButton icon={MoreHorizontal} aria-label="更多" /></>
const Row = ({ id, hover, own, bare, disabled, children }) => (
  <SidebarMenuItem data-badge-row={id}>
    <SidebarMenuButton disabled={disabled} inlineActionsSlot={own || bare ? undefined : slot} actionsReveal={hover ? 'hover' : false}>{NAME}</SidebarMenuButton>
    {own && <SidebarMenuAction icon={MoreHorizontal} aria-label="更多" showOnHover={hover} />}
    <SidebarMenuBadge count={12} />
    {children}
  </SidebarMenuItem>
)
const Late = () => { const [disabled, setDisabled] = React.useState(true); window.__enable = () => setDisabled(false); return <Row id="late" disabled={disabled} /> }
createRoot(document.getElementById('root')).render(
  <SidebarProvider data-harness-ready><Sidebar><SidebarContent><SidebarGroup><SidebarGroupContent><SidebarMenu>
    <Row id="slot" /><Row id="slot-hover" hover /><Row id="own" own /><Row id="own-hover" own hover /><Late />
    <Row id="outer" bare><SidebarMenu><Row id="inner" hover /></SidebarMenu></Row>
  </SidebarMenu></SidebarGroupContent></SidebarGroup></SidebarContent></Sidebar></SidebarProvider>)`
const NESTED = '列裡再放一層選單'
const LATE = '插槽(先停用後啟用)'
const BADGE_ROWS = [['slot', '插槽'], ['slot-hover', '插槽'], ['own', 'SidebarMenuAction'], ['own-hover', 'SidebarMenuAction'], ['late', LATE]]
async function measureBadgeRows(page, mutant, mutantClasses = '') {
  const { bundleDsHarness, compileDsCss, mountHarness, mutantFor, replaceOnce, REPO_ROOT } = await import('../../lib/ds-source-harness.mjs')
  const mutate = mutant && mutantFor(REPO_ROOT, 'components/Sidebar/sidebar.tsx', (src) => mutant(src, replaceOnce))
  const code = await bundleDsHarness({ root: REPO_ROOT, harness: BADGE_HARNESS, harnessName: 'hover-reveal-no-reserve-badge.tsx', mutate })
  mutate?.assertApplied()
  await mountHarness(page, code, '[data-harness-ready]')
  await page.addStyleTag({ content: await compileDsCss({ root: REPO_ROOT, extraSources: [BADGE_HARNESS, mutantClasses] }) })
  const settle = () => page.evaluate(() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))))
  const read = (id) => page.evaluate((id) => {
    const li = document.querySelector(`[data-badge-row="${id}"]`)
    const own = (selector) => [...li.querySelectorAll(selector)].find((el) => el.closest('[data-badge-row]') === li) // 不拿到裡面那一層選單的
    const row = li.querySelector('[data-sidebar="menu-button"]').getBoundingClientRect()
    const badge = li.querySelector('[data-sidebar="menu-badge"]').getBoundingClientRect()
    const range = document.createRange()
    const label = li.querySelector('[data-sidebar="menu-label"]') ?? li.querySelector('[data-sidebar="menu-button"]').lastElementChild
    range.selectNodeContents(label)
    const textR = Math.min(range.getBoundingClientRect().right, label.getBoundingClientRect().right)
    const end = own('[data-sidebar="menu-inline-actions"], [data-sidebar="menu-action"]')
    const box = end?.getBoundingClientRect()
    const shown = !!box && box.width > 0 && getComputedStyle(end).opacity === '1'
    const inset = parseFloat(getComputedStyle(li.querySelector('[data-sidebar="menu-button"]')).paddingLeft)
    const seen = getComputedStyle(li.querySelector('[data-sidebar="menu-badge"]').parentElement)
    return { shown, badgeSeen: seen.opacity !== '0', badgeRead: seen.display !== 'none' && seen.visibility === 'visible', badgeToAction: shown ? box.left - badge.right : null, badgeToEdge: row.right - badge.right, textToBadge: badge.left - textR, textToAction: box ? box.left - textR : null, inset }
  }, id)
  const out = []
  if ((await read('late')).shown) throw new Error('INSTRUMENT-FAIL 停用的那一列一開始就有動作鈕')
  await page.evaluate(() => window.__enable())
  await settle()
  for (const [id, name] of BADGE_ROWS) {
    const hover = id.endsWith('-hover')
    await page.evaluate(() => document.activeElement?.blur?.())
    await page.mouse.move(VW - 2, VH - 2)
    await settle()
    out.push({ name, state: hover ? '收起' : '常駐', swaps: hover, wantShown: !hover, ...await read(id) })
    if (!hover) continue
    const row = page.locator(`[data-badge-row="${id}"] [data-sidebar="menu-button"]`)
    await row.hover({ position: { x: 20, y: 10 } })
    await settle()
    out.push({ name, state: '滑過', swaps: hover, wantShown: true, ...await read(id) })
    await page.mouse.move(VW - 2, VH - 2)
    await row.focus()
    await page.keyboard.press('ArrowRight')
    await settle()
    out.push({ name, state: '鍵盤', swaps: hover, wantShown: true, ...await read(id) })
    // 選單開著、處理中:沒有滑過、焦點也不在這一列,動作照樣出現
    await page.evaluate(() => document.activeElement?.blur?.())
    for (const [state, attrs] of [['選單開著', { 'aria-haspopup': 'menu', 'aria-expanded': 'true' }], ['處理中', { 'aria-busy': 'true' }]]) {
      const set = (on) => page.evaluate(([id, attrs, on]) => { const li = document.querySelector(`[data-badge-row="${id}"]`), el = li.querySelector('[data-sidebar="menu-inline-actions"] button, [data-sidebar="menu-action"]'); for (const [k, v] of Object.entries(attrs)) if (on) el.setAttribute(k, v); else el.removeAttribute(k) }, [id, attrs, on])
      await set(true); await settle()
      out.push({ name, state, swaps: hover, wantShown: true, ...await read(id) })
      await set(false); await settle()
    }
  }
  // 一列只有徽章、裡面再放一層選單:滑過裡面那一列,藏起的是裡面那一列的徽章;外層那一列沒有動作 → 徽章留著
  await page.evaluate(() => document.activeElement?.blur?.())
  await page.locator('[data-badge-row="inner"] [data-sidebar="menu-button"]').hover({ position: { x: 20, y: 10 } })
  await settle()
  const inner = await read('inner')
  if (!inner.shown) throw new Error('INSTRUMENT-FAIL 裡面那一列滑過了,動作沒有出現')
  out.push({ name: NESTED, state: '滑過裡面那一列', swaps: false, wantShown: false, ...await read('outer') })
  await page.mouse.move(VW - 2, VH - 2)
  return out
}
if (CONTROL_BADGE) {
  // 列鈕不知道同一列有徽章 → 徽章收不到動作多寬(修前);徽章也不看動作出現了沒
  const rows = await measureBadgeRows(pg, (src, replaceOnce) => replaceOnce(replaceOnce(src, /const hasBadge = !!rowEnd\?\.hasBadge/, 'const hasBadge = false'), /"group-has-\[>\[data-row-end-shown\]\]\/menu-item:opacity-0",/, ''))
  // 徽章連裡面那一層的列也看(2026-12-27 前)→ 只紅「列裡再放一層選單」那一列
  const deep = judgeBadge(await measureBadgeRows(pg, (src, replaceOnce) => replaceOnce(src, /group-has-\[>\[data-row-end-shown\]\]/, 'group-has-[[data-row-end-shown]]'), 'group-has-[[data-row-end-shown]]/menu-item:opacity-0'))
  // 只在插槽換了才量(0.1.0-beta.168 修前)→ 只紅「先停用後啟用」那一列
  const late = judgeBadge(await measureBadgeRows(pg, (src, replaceOnce) => replaceOnce(src, /\[hasSlot, hasActions, inlineActionsSlot\]/, '[hasSlot, inlineActionsSlot]')))
  await br.close(); await sv.stop()
  const bad = judgeBadge(rows)
  for (const b of bad) console.log(`✗ ${b}`)
  const missed = rows.filter((r) => r.shown && !bad.some((b) => b.startsWith(`側欄徽章 × ${r.name} ${r.state}:${r.swaps ? '徽章沒有藏起' : '徽章到動作'}`)))
  console.log(missed.length ? `\n✗ 對照組(徽章不知道有動作)這幾列仍判綠:${missed.map((r) => `${r.name} ${r.state}`).join('、')}` : '\n✓ 對照組(徽章不知道有動作)每一列都判紅(量得到疊在一起)')
  const nested = deep.length === 1 && deep[0].startsWith(`側欄徽章 × ${NESTED} `)
  console.log(nested ? '✓ 對照組(徽章連裡面那一層的列也看)剛好紅「列裡再放一層選單」那一列' : `✗ 對照組(徽章連裡面那一層的列也看)該剛好紅一列,實得 ${JSON.stringify(deep)}`)
  const lateOnly = late.length > 0 && late.every((b) => b.startsWith(`側欄徽章 × ${LATE} `))
  console.log(lateOnly ? '✓ 對照組(只在插槽換了才量)剛好紅「先停用後啟用」那一列' : `✗ 對照組(只在插槽換了才量)該只紅那一列,實得 ${JSON.stringify(late)}`)
  process.exit(missed.length || !bad.length || !nested || !lateOnly ? 1 : 0)
}
const frames = () => pg.evaluate(() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))))
const away = async () => { await pg.mouse.move(VW - 2, VH - 2); await frames() }

// 頁內:後綴 → 列(側欄 = 同一個 li 的列鈕,後綴絕對定位在它外面)→ 內容格(列裡撐滿的那一格)
// 格內:內容 = 鈕前面那一個元素(base.css hover-reveal-overlay 的遮罩就是掛在它上面);量內容框(扣掉出現時為了焦點框加的內距)
const IN_PAGE = `
window.__hrRowOf = (s) => s.matches('[data-sidebar="menu-inline-actions"], [data-sidebar="menu-action"]') ? s.closest('li')?.querySelector('[data-sidebar="menu-button"]') : s.parentElement
window.__hrContentOf = (row, s) => row ? [...row.children].find((c) => c !== s && !c.contains(s) && getComputedStyle(c).position !== 'absolute' && parseFloat(getComputedStyle(c).flexGrow) >= 1) : null
window.__hrGeom = (s) => {
  const row = window.__hrRowOf(s); const content = window.__hrContentOf(row, s)
  if (!row || !content) return { error: !row ? '找不到後綴所在的列' : '列裡找不到撐滿的內容格(flex-grow ≥ 1)' }
  const r = s.getBoundingClientRect(); const c = content.getBoundingClientRect()
  return { sW: r.width, sL: r.left, sR: r.right, op: getComputedStyle(s).opacity, cR: c.right, sw: window.__hrSwap(s, row, content) }
}
// 成組切換:內容欄([data-item-text])第一層橫排裡的行尾、整列高、列尾與前綴(內容欄前一個元素)的中線
window.__hrSwap = (s, row, content) => {
  if (!content.matches('[data-item-text]')) return null
  const le = [...content.querySelectorAll(':scope > * > [data-item-slot$="line-end"]')].map((e) => {
    const cs = getComputedStyle(e)
    return { slot: e.getAttribute('data-item-slot'), w: e.getBoundingClientRect().width, op: cs.opacity, display: cs.display, vis: cs.visibility }
  })
  const mid = (el) => { const b = el.getBoundingClientRect(); return b.top + b.height / 2 }
  const prefix = content.previousElementSibling
  return { le, rowH: row.getBoundingClientRect().height, sMid: mid(s), pMid: prefix ? mid(prefix) : NaN }
}
window.__hrDescribe = (el) => el ? el.tagName.toLowerCase() + [...(el.classList ?? [])].filter((c) => /hover-reveal/.test(c)).map((c) => '.' + c).join('') : 'null'
window.__hrButtons = (s) => [...s.children].filter((k) => getComputedStyle(k).display !== 'none')
window.__hrOverlay = (s) => {
  const content = s.previousElementSibling
  if (!content) return { error: '格內的鈕前面找不到內容(previousElementSibling)' }
  const cs = getComputedStyle(content); const r = content.getBoundingClientRect(); const n = (v) => parseFloat(v) || 0
  const pl = n(cs.paddingLeft) + n(cs.borderLeftWidth), pr = n(cs.paddingRight) + n(cs.borderRightWidth)
  const pt = n(cs.paddingTop) + n(cs.borderTopWidth), pb = n(cs.paddingBottom) + n(cs.borderBottomWidth)
  const kids = [...s.children].filter((k) => getComputedStyle(k).display !== 'none'); const kr = kids.map((k) => k.getBoundingClientRect())
  const row = s.closest('[role="row"]')
  if (!row) return { error: '格內的鈕不在任何 role=row 裡' }
  if (!kr.length) return { error: '格內的後綴裡沒有鈕' }
  return { sW: s.getBoundingClientRect().width, op: getComputedStyle(s).opacity, n: kids.length,
    cL: r.left + pl, cR: r.right - pr, cW: r.width - pl - pr, cT: r.top + pt, cH: r.height - pt - pb, lh: n(cs.lineHeight),
    bL: Math.min(...kr.map((k) => k.left)), bR: Math.max(...kr.map((k) => k.right)), bT: Math.min(...kr.map((k) => k.top)), bB: Math.max(...kr.map((k) => k.bottom)),
    rowH: row.getBoundingClientRect().height }
}
`
const geomFn = (sf) => (sf.layout === 'overlay' ? '__hrOverlay' : '__hrGeom')

/** 像素:以 bg 為底色,差 > 60(RGB 三色差的和)的像素比例 */
function inkRatio(png, bg) {
  let ink = 0
  for (let i = 0; i < png.data.length; i += 4) if (Math.abs(png.data[i] - bg[0]) + Math.abs(png.data[i + 1] - bg[1]) + Math.abs(png.data[i + 2] - bg[2]) > 60) ink++
  return ink / (png.data.length / 4)
}
/** 出現最多的顏色(遮罩下應該整塊都是底色) */
function modeColor(png) {
  const m = new Map(); let best = null, bestN = 0
  for (let i = 0; i < png.data.length; i += 4) { const k = `${png.data[i]},${png.data[i + 1]},${png.data[i + 2]}`; const c = (m.get(k) ?? 0) + 1; m.set(k, c); if (c > bestN) { bestN = c; best = k } }
  return best.split(',').map(Number)
}
function diffRatio(a, b) {
  let d = 0
  for (let i = 0; i < a.data.length; i += 4) if (Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]) > 60) d++
  return d / (a.data.length / 4)
}
/**
 * 格內 H 狀態(指標仍在那一格上)的鈕底下:把鈕藏起來(visibility,不影響滑過狀態),截第一行那一條(鈕的左右 × 內容第一行)
 * 與第二行那一條(換行的表面);再拿掉遮罩截同兩塊。回傳 { under, underNoMask, below }。
 */
async function overlayInk(H, wrapped) {
  await pg.evaluate(() => document.querySelector('[data-hr-target]').previousElementSibling.setAttribute('data-hr-content', ''))
  const clipOf = (y0, y1) => { const x = Math.ceil(H.bL) + 1, y = Math.ceil(y0) + 1; return { x, y, width: Math.max(1, Math.floor(H.bR) - 1 - x), height: Math.max(1, Math.floor(y1) - 1 - y) } }
  const under = clipOf(H.cT, H.cT + H.lh)
  const below = wrapped && H.cH >= 2 * H.lh - 1 ? clipOf(H.cT + H.lh, H.cT + 2 * H.lh) : null
  const shoot = async () => ({ under: PNG.sync.read(await pg.screenshot({ clip: under })), below: below ? PNG.sync.read(await pg.screenshot({ clip: below })) : null })
  const hide = await pg.addStyleTag({ content: '[data-hr-target] > * { visibility: hidden !important }' })
  await frames()
  const masked = await shoot()
  const nomask = await pg.addStyleTag({ content: '[data-hr-content] { mask-image: none !important; -webkit-mask-image: none !important }' })
  await frames()
  const open = await shoot()
  await pg.evaluate((els) => els.forEach((el) => el.remove()), [hide, nomask])
  await pg.evaluate(() => document.querySelector('[data-hr-content]')?.removeAttribute('data-hr-content'))
  await frames()
  const bg = modeColor(masked.under)
  return { under: inkRatio(masked.under, bg), underNoMask: inkRatio(open.under, bg), below: below ? diffRatio(masked.below, open.below) : null }
}

/**
 * 格內 P(真滑鼠):滑過那一格的左側 → 移到每顆鈕的中心,量最上層的元素(elementFromPoint)與它的游標;
 * 再真按第一顆:document 捕獲階段記 click 落在哪,有 clickLog 的範例比對紀錄前後。這是最後一步(按鉛筆會進編輯態),下一個表面重開 story。
 */
async function pointerProbe(sf) {
  await pg.evaluate(() => document.activeElement?.blur?.())
  await away()
  const pt = await pg.evaluate(() => { const b = window.__hrRowOf(document.querySelector('[data-hr-target]')).getBoundingClientRect(); return { x: b.left + 6, y: b.top + Math.min(b.height / 2, 10) } })
  await pg.mouse.move(pt.x, pt.y)
  await frames()
  const centers = await pg.evaluate(() => window.__hrButtons(document.querySelector('[data-hr-target]')).map((k) => { const r = k.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } }))
  const buttons = []
  for (const [i, c] of centers.entries()) {
    await pg.mouse.move(c.x, c.y)
    await frames()
    buttons.push(await pg.evaluate(({ i, x, y }) => {
      const btn = window.__hrButtons(document.querySelector('[data-hr-target]'))[i]
      const hit = document.elementFromPoint(x, y)
      return { label: btn.getAttribute('aria-label') ?? btn.tagName.toLowerCase(), hitSelf: !!hit && btn.contains(hit), hit: window.__hrDescribe(hit), cursor: hit ? getComputedStyle(hit).cursor : 'none' }
    }, { i, ...c }))
  }
  if (!centers.length) return { buttons, clicked: false, clickLabel: '(沒有鈕)', clickTarget: 'none', log: null, logged: null }
  const readLog = () => (sf.clickLog ? pg.evaluate((sel) => document.querySelector(sel)?.textContent ?? null, sf.clickLog.sel) : null)
  const logBefore = await readLog()
  await pg.evaluate(() => {
    const btn = window.__hrButtons(document.querySelector('[data-hr-target]'))[0]
    window.__hrClick = null
    document.addEventListener('click', (e) => { window.__hrClick = { inBtn: btn.contains(e.target), target: window.__hrDescribe(e.target) } }, { capture: true, once: true })
  })
  await pg.mouse.move(centers[0].x, centers[0].y)
  await frames()
  await pg.mouse.click(centers[0].x, centers[0].y)
  await frames()
  const click = await pg.evaluate(() => window.__hrClick)
  if (sf.clickLog) await pg.waitForSelector(sf.clickLog.sel, { timeout: 3000 }).catch(() => null) // 沒出現 → logged false,照樣紅
  const log = await readLog()
  return { buttons, clicked: click?.inBtn === true, clickLabel: buttons[0].label, clickTarget: click?.target ?? '沒有 click 事件',
    log, logged: sf.clickLog ? log !== logBefore && log?.includes(sf.clickLog.expect) === true : null }
}

// O 態選單沒打開時印的狀態:點的那一點是誰、鈕的 data-state / aria-expanded、焦點、開著的選單數,與前一態可能留下的東西。
// 「按下那一刻」的狀態由頁內 pointerdown 監聽記下(不在移動與點擊之間多一次往返,免得改變時序)
const O_STATE_INSTALL = () => {
  const d = (e) => e ? `${e.tagName.toLowerCase()}${e.getAttribute?.('aria-label') ? `「${e.getAttribute('aria-label')}」` : ''}${e.getAttribute?.('role') ? `[role=${e.getAttribute('role')}]` : ''}` : 'none'
  window.__hrOState = (x, y) => {
    const b = document.querySelector('[data-hr-target] button'); const hit = document.elementFromPoint(x, y)
    return [`點的那一點 ${d(hit)}${b && (b === hit || b.contains(hit)) ? '(在鈕上)' : '(不在鈕上)'}`, `鈕 data-state=${b?.getAttribute('data-state')} aria-expanded=${b?.getAttribute('aria-expanded')}`,
      `焦點 ${d(document.activeElement)}`, `[role=menu] ${document.querySelectorAll('[role="menu"]').length}`, `[role=tooltip] ${document.querySelectorAll('[role="tooltip"]').length}`,
      `body pointer-events ${getComputedStyle(document.body).pointerEvents}`, `[data-state=open] ${[...document.querySelectorAll('[data-state="open"]')].map(d).join('/') || 0}`].join(',')
  }
  window.__hrOEvents = []
  for (const t of ['pointerdown', 'mousedown', 'pointerup', 'click']) addEventListener(t, (e) => { window.__hrOEvents.push(`${t}→${d(e.target)}${e.defaultPrevented ? '(已擋)' : ''}`); if (t === 'pointerdown') window.__hrOAtDown = window.__hrOState(e.clientX, e.clientY) }, { capture: true })
}
if (control?.init) await pg.addInitScript(control.init)
const rows = []
const instrument = []
let font = null
try {
  for (const sf of OPENED) {
    await openStory(pg, `${sv.origin}/iframe.html?id=${encodeURIComponent(sf.id)}&viewMode=story`, { waitFor: sf.suffix, settleFrames: 6, notFound: sv.notFound })
    if (control?.css) await pg.addStyleTag({ content: control.css })
    if (control?.js) await pg.addScriptTag({ content: control.js })
    await pg.addScriptTag({ content: IN_PAGE })
    if (!font) {
      // 中文字型前提(BL-276;檔頭「中文字型」):前提不成立 = 儀器失效,不在這支閘裡補字
      font = await probeCjkFont(pg)
      if (!font.ok) { instrument.push(describeCjkFont(font)); break }
    }
    const marked = await pg.evaluate((sel) => {
      document.querySelectorAll('[data-hr-target]').forEach((e) => e.removeAttribute('data-hr-target'))
      const s = document.querySelector(sel)
      if (!s) return false
      s.setAttribute('data-hr-target', '')
      window.__hrRowOf(s)?.scrollIntoView({ block: 'center', inline: 'center' })
      return true
    }, sf.suffix)
    if (!marked) { instrument.push(`${sf.name}:找不到後綴 ${sf.suffix}`); continue }
    const geom = (fn) => pg.evaluate((f) => window[f](document.querySelector('[data-hr-target]')), fn)
    // C:指標在遠處、沒有焦點
    await pg.evaluate(() => document.activeElement?.blur?.())
    await away()
    const C = await geom(geomFn(sf))
    // H:真滑鼠滑過那一列(列的左側,不碰後綴);格內 = 那一格的左側
    const pt = await pg.evaluate(() => { const row = window.__hrRowOf(document.querySelector('[data-hr-target]')); const b = row.getBoundingClientRect(); return { x: b.left + 6, y: b.top + Math.min(b.height / 2, 10) } })
    await pg.mouse.move(pt.x + 40, pt.y)
    await pg.mouse.move(pt.x, pt.y)
    await frames()
    const H = await geom(geomFn(sf))
    const ink = sf.layout === 'overlay' && !H.error && H.op === '1' ? await overlayInk(H, sf.wrapped === true) : null
    // K:指標移開,從該表面的鍵盤起點走進後綴
    await away()
    await pg.keyboard.press('Shift')
    const started = await pg.evaluate((start) => {
      const s = document.querySelector('[data-hr-target]'); const row = window.__hrRowOf(s)
      const el = start === 'row' ? row : start.startsWith('doc:') ? document.querySelector(start.slice(4)) : row?.querySelector(start) ?? row?.parentElement?.querySelector(start)
      if (!el) return false
      el.focus()
      return document.activeElement === el
    }, sf.keyStart)
    if (!started) { instrument.push(`${sf.name}:鍵盤起點 ${sf.keyStart} 找不到或拿不到焦點`); continue }
    for (const k of sf.keys) { await pg.keyboard.press(k); await frames() }
    await frames()
    const K = await pg.evaluate((f) => {
      const a = document.activeElement
      const who = a ? `${a.tagName.toLowerCase()}${a.getAttribute('aria-label') ? `「${a.getAttribute('aria-label')}」` : ''}` : 'none'
      const s = a?.closest('[data-hover-reveal], [data-col-menu]')
      if (!s || (f === '__hrOverlay' && s !== document.querySelector('[data-hr-target]'))) return { inSuffix: false, who }
      return { inSuffix: true, who, keyboard: a.matches(':focus-visible') && !a.hasAttribute('data-pointer-focus'), ...window[f](s) }
    }, geomFn(sf))
    // V:焦點回到搜尋框、指標在遠處,方向鍵反白目標列(虛擬游標;焦點不離開搜尋框)
    let V = null
    if (sf.vkeys) {
      await away()
      const back = await pg.evaluate((start) => { const el = document.querySelector(start.slice(4)); el?.focus(); return document.activeElement === el }, sf.keyStart)
      if (!back) { instrument.push(`${sf.name} V:搜尋框 ${sf.keyStart} 拿不到焦點`); continue }
      for (const k of sf.vkeys) { await pg.keyboard.press(k); await frames() }
      await frames()
      V = await pg.evaluate(() => {
        const s = document.querySelector('[data-hr-target]')
        const item = s.closest('[cmdk-item]')
        return { selected: item?.getAttribute('data-selected') === 'true', ...window.__hrGeom(s) }
      })
      if (!V.selected) instrument.push(`${sf.name} V:方向鍵 ${sf.vkeys.join(' ')} 之後反白的不是目標列`)
    }
    // O:真滑鼠滑過那一列、點開列尾的選單,指標移到遠處再量;量完 Escape 關掉
    let O = null
    if (sf.menu) {
      await pg.evaluate(() => document.activeElement?.blur?.())
      await away()
      // 乾淨狀態:前一態開出的提示泡泡 / 選單真的不在了(關閉動畫跑完)才進 O
      const clean = await pg.waitForFunction(() => !document.querySelector('[role="tooltip"], [role="menu"]'), null, { timeout: 3000 }).then(() => true, () => false)
      if (!clean) { instrument.push(`${sf.name} O:前一態留下的提示泡泡 / 選單 3 秒內沒關`); continue }
      const rp = await pg.evaluate(() => { const b = window.__hrRowOf(document.querySelector('[data-hr-target]')).getBoundingClientRect(); return { x: b.left + 6, y: b.top + Math.min(b.height / 2, 10) } })
      await pg.mouse.move(rp.x, rp.y)
      await frames()
      const bp = await pg.evaluate(() => { const b = document.querySelector('[data-hr-target] button')?.getBoundingClientRect(); return b && b.width > 0 ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : null })
      if (!bp) { instrument.push(`${sf.name} O:滑過後列尾裡沒有看得見的鈕可以點`); continue }
      await pg.evaluate(O_STATE_INSTALL)
      await pg.mouse.move(bp.x, bp.y)
      // 按之前:那一點就是鈕(沒有被別的東西蓋住)
      const onBtn = await pg.waitForFunction(({ x, y }) => { const b = document.querySelector('[data-hr-target] button'); const h = document.elementFromPoint(x, y); return !!b && (b === h || b.contains(h)) }, bp, { timeout: 3000 }).then(() => true, () => false)
      if (!onBtn) { instrument.push(`${sf.name} O:鈕上那一點 3 秒內一直被別的東西蓋住(${await pg.evaluate(({ x, y }) => window.__hrOState(x, y), bp)})`); continue }
      await pg.mouse.click(bp.x, bp.y)
      const opened = await pg.waitForSelector('[role="menu"]', { state: 'visible', timeout: 1500 }).then(() => true, () => false)
      if (!opened) { instrument.push(`${sf.name} O:點了列尾的鈕,選單沒打開(按下那一刻 ${await pg.evaluate(() => window.__hrOAtDown ?? '沒有 pointerdown')};事件 ${await pg.evaluate(() => window.__hrOEvents.join(' '))};之後 ${await pg.evaluate(({ x, y }) => window.__hrOState(x, y), bp)})`); continue }
      await away()
      await frames()
      O = await geom(geomFn(sf))
      await pg.keyboard.press('Escape')
      await frames()
    }
    // G:滑過中,插槽裡的元件自己多畫兩顆(直接加進後綴,React 給的插槽沒換);量完拿掉
    let G = null
    let Z = null
    if (sf.grow) {
      await pg.evaluate(() => document.activeElement?.blur?.())
      await pg.mouse.move(pt.x + 40, pt.y)
      await pg.mouse.move(pt.x, pt.y)
      await frames()
      await pg.evaluate(() => { const s = document.querySelector('[data-hr-target]'); for (let i = 0; i < 2; i++) { const b = s.lastElementChild.cloneNode(true); b.setAttribute('data-hr-grown', ''); s.append(b) } })
      await frames()
      G = await geom(geomFn(sf))
      await pg.evaluate(() => { document.querySelectorAll('[data-hr-grown]').forEach((b) => b.remove()); const s = document.querySelector('[data-hr-target]'); window.__hrKept = [...s.childNodes]; s.replaceChildren() })
      await frames()
      Z = await geom(geomFn(sf))
      await pg.evaluate(() => document.querySelector('[data-hr-target]').replaceChildren(...window.__hrKept)) // 放回去,React 之後要拿得到自己的節點
      await frames()
    }
    for (const [k, v] of [['C', C], ['H', H], ['K', K], ['V', V], ['O', O], ['G', G], ['Z', Z]]) if (v?.error) instrument.push(`${sf.name} ${k}:${v.error}`)
    // P:真滑鼠碰鈕、按鈕(只量格內;最後一步)
    const P = sf.layout === 'overlay' ? await pointerProbe(sf) : null
    rows.push({ name: sf.name, layout: sf.layout, mustCover: sf.mustCover === true, ...(sf.swap != null ? { swap: sf.swap } : {}), C, H, K, ...(V ? { V } : {}), ...(O ? { O } : {}), ...(G ? { G, Z } : {}), ink, P })
  }
} catch (e) {
  if (!(e instanceof StoryRenderInstrumentError)) throw e
  instrument.push(e.message)
}
const badgeRows = control ? [] : await measureBadgeRows(pg)
await br.close(); await sv.stop()
for (const m of instrument) console.error(`✗ INSTRUMENT-FAIL ${m}`)
// 「選單打不開」該紅的就是儀器失效那一欄;其他任何一筆儀器失效 = 這次沒量到,對照組也不算成立
const wanted = (m) => Boolean(control?.instrument) && OPENED_NAMES.some((n) => !controlGaps([n], [m], control.prefixes).length)
if (!instrument.every(wanted)) process.exit(1)
const bad = control?.instrument ? instrument : [...judge(rows, OPENED_NAMES), ...judgeBadge(badgeRows)]
if (font) console.log(describeCjkFont(font))
console.log(JSON.stringify(rows))
if (badgeRows.length) console.log(JSON.stringify(badgeRows))
for (const b of bad) console.log(`✗ ${b}`)
if (control) {
  const missed = controlGaps(OPENED_NAMES, bad, control.prefixes)
  console.log(missed.length
    ? `\n✗ 對照組(${control.label})這幾個表面仍判綠 —— 量具看不到${control.what}:${missed.join('、')}`
    : `\n✓ 對照組(${control.label})${OPENED_NAMES.length} 個表面全部判紅(量得到${control.what})`)
  process.exit(missed.length ? 1 : 0)
}
console.log(bad.length ? `\n✗ ${bad.length} 項未通過` : `\n✓ 全部通過(${NAMES.length} 個表面:沒出現不佔位;列尾 / 表頭出現時讓位、格內出現時浮在字上且被蓋的字淡出、鈕在字的上層點得到;鍵盤走得到而且出現;側欄徽章與動作不疊)`)
process.exit(bad.length ? 1 : 0)
