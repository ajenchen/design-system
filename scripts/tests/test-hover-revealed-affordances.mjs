#!/usr/bin/env node
/**
 * @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#滑過才出現的列尾後綴 「收起 = 寬 0 + 透明 + 裁掉,節點留在版面與焦點順序裡(鍵盤 Tab 得到、Tab 到就出現」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#九之二、Cell action primitive 分類 「DS 非 story 原始碼不得出現「不能滑過的裝置」的媒體條件(`(hover: none)` / `(any-hover: none)` / 同一條件的否定寫法,大小寫不分;註解裡提到不算)」
 * @implements packages/design-system/src/components/DropdownMenu/dropdown-menu.spec.md#觸控 「手機 / 觸控走跟滑鼠同一條路,不另寫觸控規則」
 * test-hover-revealed-affordances.mjs — hover-reveal 可見性 gating 的機械防線。
 *
 * @gate-contract
 *   保證: 滑過才出現的東西有三條靜態規則 —— (1) 登記在 REGISTRY 的每一處都有「初始隱藏 + 滑過揭示 + 鍵盤揭示」;
 *        (2) 全 DS 非 story 原始碼的鍵盤揭示不用 focus-within;(3) 全 DS 非 story 原始碼(.ts / .tsx / .css)沒有
 *        「不能滑過的裝置」的媒體條件 `(hover: none)`(含 `(any-hover: none)`、Tailwind 的 `[@media(hover:none)]:`、
 *        JS 的 matchMedia 字串,以及同一個條件的否定寫法 `not (hover: hover)` / `not all and (hover)`;大小寫不分、括號裡換行也算)
 *        —— 註解與 .spec.md 裡提到不算,只擋會生效的樣式 / class / 程式;
 *        (4)(2026-12-20,BL-006)觸控也走滑過:node_modules/@radix-ui 每個套件讀 `pointerType` 的地方都認得出是哪一種略過、掛在哪個 handler,
 *        處數等於 RADIX_TOUCH_GATES 表(Tooltip / HoverCard / 選單三個套件;選單有兩種組法,裝著的要剛好是其中一種);表上每個套件的 DS 包裝處接上 treatTouchAsHover 的 handler 屬性數等於表;
 *        treatTouchAsHover 本身的判定表(補一次 / 同一顆事件疊兩次 / 滑鼠 / 筆)全對;
 *        (5)(2026-12-25)名片(HoverCard)與頭像打包後不帶整個 Tooltip:兩家共用的小函式住 lib/radix-open-guard.ts;
 *        (6)(2026-12-28)按鈕、對話框打包後不帶「指標按著」「滑鼠位置」兩組整頁監聽:那兩包裡沒有人讀它們(lib/pointer-focus-guard.ts、lib/radix-open-guard.ts)。
 *   紅: 任一條不成立 → 指名檔名:行號與命中的字並 exit 1。每次執行先跑對照組:(2) 拿一組已知該抓 / 不該抓的 class 字串餵同一個正規式,
 *        加一筆剝註解的對照;(3) 拿一組假原始碼字串餵真掃描用的同一支判定(該抓的要指名到行號與命中的字:2026-11-12 c78b35e1 加過的
 *        那一行原文、CSS、matchMedia、否定寫法、字串或行尾註解裡的「斜線 + 星號」之後;不該抓的要 0 個:各種註解裡提到、正向的 hover:hover),
 *        另把 c78b35e1 那一行塞進現在的 data-table.tsx 真檔(只在記憶體裡)必須在那一行抓到 4 個;答錯 = INSTRUMENT-FAIL(exit 2),不讀成通過。
 *        (4) 的對照組:假 dist(兩種已知略過 + 一處認不出)要數對、略過寫在別的檔再匯入的也要數到、只在按下時讀的不算略過滑過而滑過也用到的照算認不出、假包裝處(直接呼叫 / 經同檔小工具 / 沒接 / 只在註解裡)要數到 2、
 *        改前那一版 treatTouchAsHover(第一次讀就還原)要只錯在「疊兩次」那一格;讀不到 node_modules/@radix-ui 或表上的套件不在 = INSTRUMENT-FAIL(exit 2)。
 *        兩面實跑(2026-12-20):拿掉 dropdown-menu.tsx 一處 onPointerLeave → 紅(onPointerLeave 3 ≠ 4);helper 拿掉「疊上去多留一次」→ 紅;還原 → 綠。
 *        (5) 的對照組:入口多匯入一次 tooltip.tsx,打包結果必須數得到它;數不到 = INSTRUMENT-FAIL(exit 2)。
 *        (6) 的對照組:入口多匯入讀它們的那兩支,打包結果必須兩組都數得到;數不到 = INSTRUMENT-FAIL(exit 2)。拿掉那兩處的 `@__PURE__` → 紅(2026-12-28 實跑)。
 *   綠: 現況六條都成立。純靜態讀檔與固定輸入的 esbuild 打包、沒有時間因素,重複跑逐字相同;掃到 0 個檔、對照組答錯、某個檔的註解 / 樣板字串沒有收尾
 *        (剝註解的結果不可靠)= INSTRUMENT-FAIL(exit 2)。
 *
 * Anchor(2026-08-05):撤回「touch 恆顯」實驗時,連同 `AvatarDismissOverlay` 的整條
 * `opacity-0 group-hover/…` gating class 一起刪除 → 桌機 PeoplePicker stack 的每個 avatar
 * 移除鈕變成無條件恆顯(user 抓「為何還是把所有 avatar 的 x 都秀出來」)。純視覺 regression,
 * tsc / lint / content-quality 全部照綠 —— 只有機械斷言擋得住。
 *
 * 契約:登記在此的 hover-reveal affordance,其 className 必須同時含
 *   (a) `opacity-0` 初始隱藏
 *   (b) 至少一個 `group-hover/<scope>:opacity-100` 揭示條件(滑過由 JS 狀態控制的,登記時給 `hoverReveal` 正規式,例 FileViewer 的 arrows)
 *   (c) 至少一個 focus 類揭示條件(keyboard 可達 — a11y,不得只靠 hover)
 * 另加全 DS 一條(2026-10-21,r1b DT-06):滑過才出現的東西,鍵盤那一條一律用 `:focus-visible` 系
 *   (`group-has-[:focus-visible]/範圍:` / `has-[:focus-visible]:` / `focus-visible:`),**不用任何形式的 focus-within**
 *   —— 滑鼠點一下也會讓 focus-within 成立,東西會一直亮到焦點離開(SSOT 理由住 item-anatomy.tsx `SUFFIX_HOVER_REVEAL_BY_GROUP` 的 JSDoc)。
 *   掃 packages/design-system/src 非 story 原始碼裡所有「focus-within 系變體 + 揭示用的 utility」:
 *     變體 = `focus-within:` / `group-focus-within(/範圍)?:` / `peer-focus-within(/範圍)?:` / `[&:focus-within]:` 這類任意變體;
 *     utility = `opacity-100` / `visible` / `pointer-events-auto` / 開關型 CSS 變數 `[--x:1]`(Avatar 挖洞那種)。
 *   a6390356(修前)實測 8 行 10 個命中:DataTable 連結格鉛筆、Sidebar showOnHover 動作鈕(2026-10-21 r1b DT-06 第一輪修,2 個);
 *   AgentPanel 訊息工具列、Carousel 箭頭、FileViewer 左右切檔箭頭(第二輪,複驗缺陷 1;FileViewer 每行 opacity 與 pointer-events 各一 → 6 個);
 *   PeoplePicker 頭像 × 與 Avatar 挖洞(例外,見下,2 個)。
 *   **不收的**:用 display 揭示的(hidden → inline-flex,不佔位)—— 2026-10-21 實測把 DataTable 表頭 ⌄ 改成 has-[:focus-visible] 之後,
 *   Tab 從排序區移到 ⌄ 那一下群組裡一時沒有 :focus-visible → ⌄ 變 display:none → 焦點掉到 <body>;display 揭示只能用 focus-within
 *  (代價與待辦見 data-table.tsx 表頭 ⌄ 註解)。Field 家族的 `focus-within:!border-primary`(邊框轉色就是焦點指示器本身,滑鼠點進去也亮是設計)
 *   與 FieldControlGroup 的 `[&>*:focus-within]:z-[4]`(疊層順序)不是揭示,也不收。
 *   例外清單 FOCUS_WITHIN_REVEAL_EXCEPTIONS 只收寫得出理由、而且要 owner 決定的;**每一筆都必須真的命中**(不命中 = 例外過期,紅),
 *   成對的兩筆因此只能一起改。
 *   儀器對照(M32):每次執行先拿一組已知該抓 / 不該抓的 class 字串跑同一個正規式,答錯 = INSTRUMENT-FAIL(exit 2),不讀成通過。
 * 再加全 DS 一條(2026-11-14,A7 ⑥ 防再犯;要不要立這條 = 主線 2026-11-14 定「要做」,規則的寫法是【AI 推導】):
 *   DS 非 story 原始碼不得出現「不能滑過的裝置」的媒體條件。依據:user 2026-09-26 對「手機上滑過才出現的按鈕」已決「先維持」、
 *   不替觸控另外客製(題目、原話與處理住 governance/planning/2026-09-25-interaction-and-hover-remediation.md「09-26 user 逐題回覆」表的 L11 那一列)。
 *   這件事 AI 做過兩次、兩次都收回:2026-08-05 PeoplePicker 頭像 × 的「touch 恆顯」(上面的 Anchor)、2026-11-12 表頭 ⌄
 *   (c78b35e1 加四個 `[@media(hover:none)]:` class,2026-11-14 1859b728 收回)。
 *   擋什麼:`(hover: none)` / `(any-hover: none)`(CSS 的 @media、Tailwind 任意變體 `[@media(hover:none)]:`(空白寫成 `_` 也算)、
 *     JS 的 matchMedia 字串),以及同一個條件的否定寫法 `not (hover: hover)` / `not all and (hover: hover)` / `not-[@media(hover:hover)]:`,
 *     否定的對象寫成布林語境的 `(hover)` 也算(`not all and (hover)`、`[@media_not_all_and_(hover)]:`;`(hover)` = hover 不是 none)
 *     (否定寫法是【AI 延伸】:hover 這個媒體特徵只有 none / hover 兩個值,否定 = 同一個條件)。
 *     媒體特徵的名稱與值不分大小寫(`(HOVER: NONE)` 一樣擋);條件寫成好幾行(括號裡換行)也擋,行號報起點那一行。
 *     (這三種 2026-11-14 審查 A 實測原本放行,補進對照組。)
 *   不擋:註解裡提到(區塊註解、JSX 註解、`//` 行尾註解;data-table.tsx 現在那段說明「收回」的註解就是這一種)、.spec.md、*.stories.tsx、
 *     正向的 `(hover: hover)`(只給有滑過能力的裝置加東西,桌機本來的行為)、`(pointer: coarse)`(hooks/use-is-touch-device.ts 既有的觸控判斷;
 *     DS 的 Select 2026-12-22 起不分裝置、已不用它 —— 所以「用那支 hook 的結果替觸控加樣式」這條靜態檢查看不到,照實寫)。
 *   沒有例外清單:要替不能滑過的裝置加東西,先拿 09-26 那一則去問 user,不是在這裡加一筆。
 *   剝註解的做法(`blankComments`,兩條全 DS 掃描共用):判法住 scripts/lib/source-comments.mjs,認得字串、樣板字串、正規式與 JSX 內文,
 *     字串裡、行尾註解裡的「斜線 + 星號」不當區塊註解的起頭 —— 用一條正規式先剝區塊註解的話,那個位置到下一個註解結尾之間的程式會整段被當成註解
 *     (靜默漏掃)。2026-11-14 實量:行尾註解裡的粗體字讓 data-table.tsx 13 行、date-picker.tsx 77 行程式沒被掃到。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { treatTouchAsHover } from '../../packages/design-system/src/lib/touch-hover.ts'
import { commentRanges, maskComments } from '../lib/source-comments.mjs'

const ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))))


/** 「上一張 / 下一張」到端點那一顆的收起條件(Carousel、FileViewer 共用 lib/focusable-disabled.ts 的常數) */
const END_ARROW_CLASSES = readFileSync(join(ROOT, 'packages/design-system/src/lib/focusable-disabled.ts'), 'utf8').match(/export const HIDE_AT_END_UNLESS_KEYBOARD =([\s\S]*?)(?:\n\n|\n*$)/)?.[1] ?? ''
const END_ARROW_HIDES = { re: /\[&:has\(button:disabled\)\]:opacity-0/, why: '到端點停用的箭頭不收起(沒有套 lib/focusable-disabled.ts 的 HIDE_AT_END_UNLESS_KEYBOARD,或那一份少了停用就收起)' }
const END_ARROW_KEYBOARD_EXCEPTION = { re: /\[&:has\(button\[data-disabled-focusable\]:not\(:focus-visible\)\)\]:opacity-0/, why: '到端點的收起條件沒有排除鍵盤焦點 → 鍵盤按到底的箭頭連同焦點框一起消失' }
// 每筆 = 一個 hover-reveal affordance:檔案 + 定位它的函式/註解錨點
const REGISTRY = [
  {
    label: 'PeoplePicker AvatarDismissOverlay(stack 移除鈕)',
    file: 'packages/design-system/src/components/PeoplePicker/person-display.tsx',
    anchor: 'function AvatarDismissOverlay',
    scope: 'avatar',
  },
  {
    label: 'FileItem hover action',
    file: 'packages/design-system/src/components/FileItem/file-item.tsx',
    anchor: 'slotAction &&',
    scope: 'row',
  },
  {
    // BL-221(2026-12-03)起收起 = 寬 0 + 透明(styles/base.css `hover-reveal-collapsed` / `hover-reveal-expanded`,
    // row-suffix.spec.md「滑過才出現的列尾後綴:沒出現不佔位」);下面三條判準兩種寫法都認(只切透明度的另幾筆仍是 opacity-0 / opacity-100)。
    // 「收起時真的不佔位」由 scripts/gates/browser/hover-reveal-no-reserve-invariant.mjs 在真建置量,這裡只驗 class 契約。
    label: 'ItemSuffix hoverReveal 各 hoverGroup(menu-item / tree-item / row / cell / column-header)',
    file: 'packages/design-system/src/patterns/element-anatomy/item-anatomy.tsx',
    anchor: 'const SUFFIX_HOVER_REVEAL_BASE',
    scope: 'menu-item',
  },
  {
    // 2026-09-26 起側欄不再自抄一份 gating 字串,改消費 ItemSuffix 的 hoverReveal(待辦總帳〇節「按鍵規則合併」C-7 / L9;
    // sidebar.spec.md「Inline actions」出現時機列)。class 契約由上一筆 item-anatomy 驗;這一筆改驗「真的消費那一份、
    // 而且沒有又抄回一份」—— 抄回來就是兩個住所(M17),下次改出現方式會漏。
    // 錨點釘在 inline actions 那個 ItemSuffix 的 hoverReveal 那一行,不用第一個 `<ItemSuffix`:a103c40b 把群組動作「+」放進標題列的
    // 列尾槽之後,檔內第一個 `<ItemSuffix` 變成那一個(不滑過才出現),取錨點後 2500 字看不到 inline actions 的 hoverReveal → 假紅。
    label: 'Sidebar menu-item action(消費 ItemSuffix hoverReveal)',
    file: 'packages/design-system/src/components/Sidebar/sidebar.tsx',
    anchor: 'hoverReveal={actionsReveal === "hover"}',
    scope: 'menu-item',
    consumes: [/hoverReveal=\{[^}]+\}/, /hoverGroup="menu-item"/],
  },
  {
    // 2026-12-04(BL-221 規格核對必修 2):SidebarMenuAction `showOnHover` 不包 ItemSuffix(要保留跟列鈕的 peer 關係),
    // 改消費 item-anatomy.tsx 的 hoverRevealSelfClassName —— 同一份兩態與出現條件;修前它自己寫一份只切透明度的條件。
    label: 'Sidebar SidebarMenuAction showOnHover(消費 hoverRevealSelfClassName)',
    file: 'packages/design-system/src/components/Sidebar/sidebar.tsx',
    anchor: 'const SidebarMenuAction = React.forwardRef',
    scope: 'menu-item',
    consumes: [/showOnHover && hoverRevealSelfClassName\("menu-item"\)/],
  },
  {
    label: 'Carousel arrow wrapper',
    file: 'packages/design-system/src/components/Carousel/carousel.tsx',
    anchor: 'const arrowWrapperClass',
    scope: 'carousel',
    // 到端點的箭頭:滑鼠按到底照舊收起,鍵盤按到底的留著讓焦點框看得見(keyboard-model-canonical.md「按了之後自己變停用」);
    // 收起條件必須排除 :focus-visible,而且 owner 規格要寫出同一個例外 —— 2026-10-01 程式改了、carousel.spec.md「邊界」
    // 仍寫「到邊界直接消失」,兩份說法不同(r1b OTH-08)。
    mustInclude: [END_ARROW_HIDES, END_ARROW_KEYBOARD_EXCEPTION],
    specMentions: { file: 'packages/design-system/src/components/Carousel/carousel.spec.md', heading: '- **邊界**', re: /可聚焦的停用/, why: 'carousel.spec.md「邊界」沒寫鍵盤按到端點的例外(規格說直接消失,程式卻留著)' },
  },
  // 2026-10-21(r1b DT-06 同族,複驗缺陷 1)補登記:這兩處的鍵盤那一條剛從 focus-within 改成 has-[:focus-visible],
  // 登記後「鍵盤路徑還在」有人量(只靠全 DS 那一條,鍵盤揭示整條被刪掉也會綠)
  {
    label: 'AgentPanel 訊息工具列(非最後一則,懸停才出現)',
    file: 'packages/design-system/src/components/AgentPanel/agent-panel.tsx',
    anchor: 'const AgentToolbar = React.forwardRef',
    scope: 'agent-message',
  },
  {
    // 滑過由 JS idle-timer 的 arrows 控制(file-viewer.spec.md「Prev/Next 檔案切換」),不是 group-hover。
    // 左右兩顆共用 stepArrow(2026-12-26):出現條件只有一份,另外驗兩顆都真的由它畫
    label: 'FileViewer 左右切檔箭頭',
    file: 'packages/design-system/src/components/FileViewer/file-viewer.tsx',
    anchor: 'const stepArrow = (',
    scope: 'viewport',
    hoverReveal: /arrows === 'shown' \? 'opacity-100'/,
    mustInclude: [END_ARROW_HIDES, END_ARROW_KEYBOARD_EXCEPTION],
    usedFor: [['左', /\{stepArrow\('absolute left-\[/], ['右', /\{stepArrow\('absolute right-\[/]],
  },
  {
    // 表格連結格的「編輯連結」:2026-10-13 鉛筆改成行內小按鈕(待辦總帳 Q3b);2026-10-21(r1b DT-06)起不再自抄 gating 字串;
    // 2026-10-28 user「Q4用乙'」起鉛筆 = Button text xs,由 LinkInput 在自己外殼裡的 ItemSuffix 畫(viewEditAction),
    // 出現時機由宿主給群組名(revealGroup)。class 契約由上面 item-anatomy 那一筆驗;這一筆與下面 DataTable 那一筆驗「真的消費 ItemSuffix hoverReveal、
    // 宿主真的給了 cell 群組、而且兩個檔都沒有又抄回一份」。
    label: 'LinkInput 檢視態編輯入口(消費 ItemSuffix hoverReveal,群組由宿主給)',
    file: 'packages/design-system/src/components/LinkInput/link-input.tsx',
    anchor: '{viewEditAction && (',
    scope: 'cell',
    consumes: [/hoverReveal=\{[^}]+\}/, /hoverGroup=\{[^}]+\}/],
  },
  {
    // 就地編輯的網址(0.1.0-beta.169,BL-1499):鉛筆一律滑過 / 鍵盤停留才出現,群組固定是 InlineEdit 的外殼,所以寫成固定值。
    // 真的會出現由 scripts/gates/browser/inline-edit-link-invariant.mjs L2(滑過、鍵盤停在連結上)與 L4(停在編輯鈕上)在瀏覽器量。
    label: 'LinkInput 就地編輯的鉛筆(消費 ItemSuffix hoverReveal,群組 cell)',
    file: 'packages/design-system/src/components/LinkInput/link-input.tsx',
    anchor: 'if (inlineEditEntry &&',
    scope: 'cell',
    consumes: [/<ItemSuffix [^>]*\bhoverReveal hoverGroup="cell"/],
  },
  {
    label: 'InlineEdit 可編輯的外殼(給就地編輯的鉛筆 group/cell)',
    file: 'packages/design-system/src/components/InlineEdit/inline-edit.tsx',
    anchor: "editable && 'group/cell",
    scope: 'cell',
    consumes: [/editable && 'group\/cell /],
  },
  {
    label: 'DataTable url cell 編輯連結(給 LinkInput revealGroup: cell)',
    file: 'packages/design-system/src/components/DataTable/cell-registry.tsx',
    anchor: 'viewEditAction={',
    scope: 'cell',
    consumes: [/revealGroup: 'cell'/],
  },
]

/**
 * 鍵盤揭示用 focus-within 的例外(每一筆都要寫得出為什麼、誰要決定)。目前 0 筆:
 * 原本成對的兩筆(PeoplePicker 頭像疊的移除 × `group-focus-within/avatar:opacity-100`、Avatar 自己的挖洞
 * `group-focus-within/avatar:[--avatar-dismiss-on:1]`,待辦總帳 R1b-DT2)已由 FL-dismiss-focus(b836d4b0)與 OV-dismiss-focus(8ce71fcf)
 * 一起改成 `:focus-visible` 系 —— 依據 user 10-14「我們這套ds本來目前就是以desktop web為主去設計」(逐字;tmp work 帳本 MASTER-TODO 第 59 行。
 * 2026-11-14 前這裡用引號寫的是另一句、帳本裡查無那一句,已換成逐字),由這句推到「觸控那條理由拿掉」是 AI 的判斷;兩邊同時改,× 與洞的出現條件沒有分家。
 * 例外過期就紅的機制保留:以後要加例外,照上面寫理由、誰要決定、成對的那一筆。
 */
const FOCUS_WITHIN_REVEAL_EXCEPTIONS = new Map([])

/**
 * focus-within 系變體 + 揭示用的 utility(見檔頭)。前面不准接字母 / 連字號(`has-` 之類的別的變體不算);
 * 任意變體 `[&:focus-within]:` / `[&_x:focus-within]:` 一起收。
 */
const REVEAL_UTILITY = String.raw`(?:!?opacity-100|visible|pointer-events-auto|\[--[\w-]+:1\])(?![\w-])`
const FOCUS_WITHIN_REVEAL = new RegExp(
  String.raw`(?:(?<![\w-])(?:(?:group|peer)-)?focus-within(?:\/[\w-]+)?|\[[^\]\s]*:focus-within[^\]\s]*\]):` + REVEAL_UTILITY,
  'g',
)
/** 儀器對照組:a6390356 的原文形狀必須抓到;:focus-visible 系、display 揭示、邊框轉色、疊層順序必須不抓 */
function revealSelfCheck(re = FOCUS_WITHIN_REVEAL) {
  const must = [
    "'focus-within:opacity-100'", // Carousel(修前)
    "'focus-within:opacity-100 focus-within:pointer-events-auto'", // FileViewer(修前,兩個命中)
    "opacity-0 group-hover/agent-message:opacity-100 focus-within:opacity-100", // AgentPanel(修前)
    "group-focus-within/cell:opacity-100", // DataTable 連結格(第一輪修前)
    "group-focus-within/menu-item:visible",
    "group-focus-within/avatar:[--avatar-dismiss-on:1]", // Avatar 挖洞
    "peer-focus-within:opacity-100",
    "[&:focus-within]:opacity-100",
    "focus-within:!opacity-100",
  ]
  const mustNot = [
    "has-[:focus-visible]:opacity-100 has-[:focus-visible]:pointer-events-auto",
    "group-has-[:focus-visible]/cell:opacity-100",
    "focus-visible:opacity-100",
    "hidden group-hover:inline-flex group-focus-within:inline-flex", // DataTable 表頭 ⌄(display 揭示,刻意不收)
    "focus-within:!border-primary focus-within:hover:!border-primary", // Field 邊框轉色
    "[&>*:hover]:z-[3] [&>*:focus-within]:z-[4] [&>*[data-field-open]]:z-[4]", // FieldControlGroup 疊層(field-control-group.tsx 原文)
    "[&>*:focus-within:hover]:z-[4] [&>*[data-field-open]:hover]:z-[4]", // 同上:聚焦 / 開著又被滑過
    "focus-within:opacity-1000",
  ]
  const problems = []
  const count = (s) => [...s.matchAll(new RegExp(re.source, re.flags))].length
  for (const s of must) if (count(s) === 0) problems.push(`該抓沒抓到:${s}`)
  if (count("'focus-within:opacity-100 focus-within:pointer-events-auto'") !== 2) problems.push('FileViewer 修前那一行應命中 2 次')
  for (const s of mustNot) if (count(s) !== 0) problems.push(`不該抓卻抓到:${s}`)
  return problems
}

// ── 「不能滑過的裝置」的媒體條件(規則、依據、擋 / 不擋見檔頭「再加全 DS 一條」)────────────────────────────
/**
 * 把註解換成同樣位置的空白(行數、每一行的欄位都不變),回傳 `{ code, unterminated }`。純函式。
 * 判法住 scripts/lib/source-comments.mjs(BL-817 同族);`lineComments: false`(.css)不認兩條斜線(CSS 沒有這種註解)。
 * `unterminated` = 檔尾還停在區塊註解裡 —— 這個檔剝出來的結果不可靠,呼叫端要當儀器失效。反引號字串沒收尾是語法錯,TypeScript 會擋。
 */
function blankComments(source, { lineComments = true } = {}) {
  const kind = lineComments ? 'tsx' : 'css'
  const [start, end] = commentRanges(source, { kind }).at(-1) ?? [0, 0]
  const last = source.slice(start, end)
  return { code: maskComments(source, { kind }), unterminated: last.startsWith('/*') && (last.length < 4 || !last.endsWith('*/')) ? 'block' : null }
}

/**
 * `(hover: none)` / `(any-hover: none)`,以及同一個條件的否定寫法。媒體特徵一定寫在括號裡,所以從左括號認;
 * Tailwind 任意變體把空白寫成 `_`,一起當空白。第二段(否定寫法)是【AI 延伸】,理由見檔頭:否定的對象可以寫成
 * `(hover: hover)`,也可以寫成布林語境的 `(hover)`(= hover 不是 none),兩種都認(2026-11-14 審查 A:`not all and (hover)` 漏掉)。
 * `i` 旗標:媒體特徵的名稱與值不分大小寫,`(HOVER: NONE)` 一樣生效(同一次審查抓到漏掉)。
 */
const NO_HOVER_MEDIA = new RegExp(
  String.raw`\([\s_]*(?:any-)?hover[\s_]*:[\s_]*none[\s_]*\)`
  + String.raw`|(?<![A-Za-z0-9-])not(?:[\s_]+(?:all[\s_]+and[\s_]*)?|-\[@media[\s_]*)\([\s_]*(?:any-)?hover(?:[\s_]*:[\s_]*hover)?[\s_]*\)`,
  'gi',
)

/**
 * 一份原始碼裡某條規則的命中(註解已剝掉)。純函式;全 DS 兩條掃描(focus-within 揭示、不能滑過的裝置)與它們的對照組共用這一支。
 * `acrossLines`:整份比對、行號取命中的起點(條件寫成好幾行 —— 括號裡換行 —— 也認得);顯示的字把換行與前後空白收成一個空白。
 * 預設逐行比對(focus-within 那一條的正規式本來就不跨空白,照舊)。
 * @returns {{ hits: { line: number, text: string }[], unterminated: string|null }}
 */
function codeHits(source, re, { lineComments = true, acrossLines = false } = {}) {
  const { code, unterminated } = blankComments(source, { lineComments })
  const hits = []
  if (acrossLines) {
    for (const m of code.matchAll(new RegExp(re.source, re.flags))) {
      hits.push({ line: code.slice(0, m.index).split('\n').length, text: m[0].includes('\n') ? m[0].replace(/\s*\n\s*/g, ' ') : m[0] })
    }
    return { hits, unterminated }
  }
  code.split('\n').forEach((line, i) => {
    for (const m of line.matchAll(new RegExp(re.source, re.flags))) hits.push({ line: i + 1, text: m[0] })
  })
  return { hits, unterminated }
}
const noHoverMediaHits = (source, options) => codeHits(source, NO_HOVER_MEDIA, { ...options, acrossLines: true })

/** 2026-11-12 c78b35e1 加在 data-table.tsx `[data-col-menu]` 的那一行原文(2026-11-14 1859b728 收回)—— 對照組的主角 */
const C78B35E1_TOUCH_REVEAL_LINE = "          '[@media(hover:none)]:w-auto [@media(hover:none)]:ml-2 [@media(hover:none)]:overflow-visible [@media(hover:none)]:opacity-100',"
const DATA_TABLE_SOURCE = 'packages/design-system/src/components/DataTable/data-table.tsx'
/** data-table.tsx 裡 ⌄ 外層那一行的開頭(真檔對照把上面那一行塞在它後面;2026-12-03 BL-221 起外層是 ItemSuffix) */
const COLUMN_MENU_ANCHOR = '<ItemSuffix data-col-menu'

/** 儀器對照組:假原始碼字串餵同一支 noHoverMediaHits —— 該抓的要指名到行號與命中的字,不該抓的要 0 個;再用真檔驗一次 */
function noHoverSelfCheck(readSource = (rel) => readFileSync(join(ROOT, rel), 'utf8')) {
  const problems = []
  const show = (hits) => (hits.length ? hits.map((h) => `第 ${h.line} 行「${h.text}」`).join('、') : '沒有命中')
  /** [說明, 假原始碼, 期望的命中(行號 + 命中的字,依序), 是不是 .css] */
  const must = [
    ['c78b35e1 加過的那一行(class 字串裡出現 → 擋,一行 4 個)',
      `        <div data-col-menu className={cn(\n          'shrink-0 inline-flex w-0 overflow-hidden opacity-0',\n${C78B35E1_TOUCH_REVEAL_LINE}\n        )}>`,
      [3, 3, 3, 3].map((line) => ({ line, text: '(hover:none)' }))],
    ['同一個檔裡註解提到 + class 真的寫了 → 只抓 class 那一行',
      "// 2026-11-12 加過 [@media(hover:none)]:opacity-100,已收回\nconst reveal = '[@media(hover:none)]:opacity-100'\n",
      [{ line: 2, text: '(hover:none)' }]],
    ['字串裡的 image/* 之後、下一個註解之前的 class(用正規式剝區塊註解會整段漏掉)',
      "const accept = 'image/*'\nconst reveal = '[@media(hover:none)]:w-auto'\n/* 之後的註解 */\n",
      [{ line: 2, text: '(hover:none)' }]],
    ['行尾註解裡有「斜線 + 兩個星號」之後的 class(date-picker.tsx 的「Material/**Ant** idiom」那種;先剝區塊註解的話這一行到下一個註解結尾都漏掉)',
      "  // popover(Material/**Ant** typed-date idiom)\nconst reveal = '[@media(hover:none)]:w-auto'\n/* 之後的註解 */\n",
      [{ line: 2, text: '(hover:none)' }]],
    ['CSS 的 @media (hover: none)', '.x { opacity: 0 }\n@media (hover: none) {\n  .x { opacity: 1 }\n}\n', [{ line: 2, text: '(hover: none)' }], true],
    ['CSS 的 @media (any-hover: none)', '@media (any-hover: none) { .x { opacity: 1 } }\n', [{ line: 1, text: '(any-hover: none)' }], true],
    ['JS 的 matchMedia 字串', "const touch = window.matchMedia('(hover: none)').matches\n", [{ line: 1, text: '(hover: none)' }]],
    ['Tailwind 任意變體、空白寫成底線', "const c = '[@media_(hover:_none)]:flex'\n", [{ line: 1, text: '(hover:_none)' }]],
    ['否定寫法:CSS not (hover: hover)', '@media not (hover: hover) { .x { opacity: 1 } }\n', [{ line: 1, text: 'not (hover: hover)' }], true],
    ['否定寫法:CSS not all and (hover: hover)', '@media not all and (hover: hover) { .x { opacity: 1 } }\n', [{ line: 1, text: 'not all and (hover: hover)' }], true],
    ['否定寫法:Tailwind [@media_not_(hover:hover)]', "const c = '[@media_not_(hover:hover)]:block'\n", [{ line: 1, text: 'not_(hover:hover)' }]],
    ['否定寫法:Tailwind not-[@media(hover:hover)]', "const c = 'not-[@media(hover:hover)]:block'\n", [{ line: 1, text: 'not-[@media(hover:hover)' }]],
    // 2026-11-14 審查 A 的 h01:下面四種原本都放行
    ['否定寫法:CSS not all and (hover)(布林語境的 (hover) = hover 不是 none)', '@media not all and (hover) { .x { opacity: 1 } }\n', [{ line: 1, text: 'not all and (hover)' }], true],
    ['否定寫法:Tailwind [@media_not_all_and_(hover)]', "const c = '[@media_not_all_and_(hover)]:opacity-100'\n", [{ line: 1, text: 'not_all_and_(hover)' }]],
    ['大寫:CSS (HOVER: NONE)(媒體特徵名稱與值不分大小寫)', '@media (HOVER: NONE) { .x { opacity: 1 } }\n', [{ line: 1, text: '(HOVER: NONE)' }], true],
    ['括號裡換行:CSS (hover:⏎ none)(行號取起點那一行)', '.x { opacity: 0 }\n@media (hover:\n  none) { .x { opacity: 1 } }\n', [{ line: 2, text: '(hover: none)' }], true],
    ['.css 裡網址後面的條件(.css 不認兩條斜線註解)', '.x { background: url(http://a.test/b.png) } @media (hover: none) { .x { opacity: 1 } }\n', [{ line: 1, text: '(hover: none)' }], true],
  ]
  /** [說明, 假原始碼, 是不是 .css] —— 一個都不該抓 */
  const mustNot = [
    ['行尾註解裡提到(註解裡提到 → 不擋)', '          // 2026-11-12 AI 曾在這裡加過 [@media(hover:none)]:opacity-100(c78b35e1),2026-11-14 收回\n'],
    ['區塊註解裡提到', '/* 不能滑過的裝置 @media (hover: none) 不另外處理 */\nconst x = 1\n'],
    ['跨行的區塊註解裡提到', '/**\n * 觸控:\n *   `[@media(hover:none)]:w-auto` 已收回\n */\nconst x = 1\n'],
    ['JSX 註解裡提到', '<div>\n  {/* (hover: none) 的裝置不另外處理 */}\n</div>\n'],
    ['CSS 註解裡提到', '/* @media (hover: none) 已收回 */\n.x { opacity: 0 }\n', true],
    ['正向條件 [@media(hover:hover)](data-table.tsx 排序區原文)', "            canSort && '[@media(hover:hover)]:[&:where(:has(~[data-col-menu]:hover))]:text-foreground',\n"],
    ['CSS 的 @media (hover: hover)', '@media (hover: hover) { .x:hover { opacity: 1 } }\n', true],
    ['正向的布林寫法 @media (hover)(沒有 not = 有滑過能力的裝置)', '@media (hover) { .x:hover { opacity: 1 } }\n', true],
    ['字裡帶 not 的字(cannot)後面接 (hover)', "const c = 'cannot (hover)'\n"],
    ['一般的 hover 變體', "const c = 'hover:no-underline group-hover:opacity-100 pointer-events-none hover:bg-neutral-hover'\n"],
    ['pointer: coarse(use-is-touch-device.ts 既有,不屬本條)', "const mq = window.matchMedia('(pointer: coarse)')\n"],
    ['乾淨的原始碼', "export const x = 'shrink-0 inline-flex w-0 overflow-hidden opacity-0'\n"],
  ]
  for (const [why, source, want, css = false] of must) {
    const { hits, unterminated } = noHoverMediaHits(source, { lineComments: !css })
    const same = hits.length === want.length && hits.every((h, i) => h.line === want[i].line && h.text === want[i].text)
    if (!same || unterminated) problems.push(`該抓:${why} —— 應 ${show(want)},實得 ${show(hits)}${unterminated ? `(剝註解沒有收尾:${unterminated})` : ''}`)
  }
  for (const [why, source, css = false] of mustNot) {
    const { hits, unterminated } = noHoverMediaHits(source, { lineComments: !css })
    if (hits.length || unterminated) problems.push(`不該抓:${why} —— 實得 ${show(hits)}${unterminated ? `(剝註解沒有收尾:${unterminated})` : ''}`)
  }
  // 剝註解沒有收尾要回報(否則「整個檔被當成註解」會被讀成 0 個命中)
  if (noHoverMediaHits("const x = 1\n/* 沒有收尾的註解\nconst y = '[@media(hover:none)]:flex'\n").unterminated !== 'block') problems.push('區塊註解沒有收尾應回報 unterminated = block')
  // 真檔對照(純函式測過之後,再用正式流程會吃到的真資料驗一次):把 c78b35e1 那一行塞進現在的 data-table.tsx(只在記憶體裡),必須在那一行抓到 4 個
  const real = readSource(DATA_TABLE_SOURCE)
  const at = real.indexOf(COLUMN_MENU_ANCHOR)
  if (at < 0) problems.push(`真檔對照:${DATA_TABLE_SOURCE} 裡找不到「${COLUMN_MENU_ANCHOR}」—— 表頭 ⌄ 那一行改寫了,把 COLUMN_MENU_ANCHOR 換成新的開頭`)
  else {
    const lineEnd = real.indexOf('\n', at)
    const injectedLine = real.slice(0, lineEnd).split('\n').length + 1
    const { hits } = noHoverMediaHits(`${real.slice(0, lineEnd + 1)}${C78B35E1_TOUCH_REVEAL_LINE}\n${real.slice(lineEnd + 1)}`)
    const before = noHoverMediaHits(real).hits
    const added = hits.filter((h) => h.line === injectedLine)
    if (added.length !== 4 || hits.length !== before.length + 4) problems.push(`真檔對照:把 c78b35e1 那一行塞進 ${DATA_TABLE_SOURCE} 第 ${injectedLine} 行,應在那一行多抓到 4 個,實得那一行 ${added.length} 個、全檔 ${before.length} → ${hits.length}`)
  }
  return problems
}

let failures = 0
for (const entry of REGISTRY) {
  const source = readFileSync(join(ROOT, entry.file), 'utf8')
  const start = source.indexOf(entry.anchor)
  if (start < 0) {
    console.error(`✗ ${entry.label}: anchor ${JSON.stringify(entry.anchor)} not found in ${entry.file}`)
    failures += 1
    continue
  }
  // 取錨點後一段(涵蓋該 affordance 的 className 區塊)
  // 兩支切換箭頭共用的收起條件抽成常數(lib/focusable-disabled.ts),比對前把常數名換回它的 class 字串
  const block = source.slice(start, start + 2500).replaceAll('HIDE_AT_END_UNLESS_KEYBOARD', END_ARROW_CLASSES)
  if (entry.consumes) {
    // 消費者:gating class 住在 ItemSuffix(item-anatomy.tsx),這裡只驗有傳 hoverReveal / hoverGroup,且檔內沒有自己的一份
    const missing = entry.consumes.filter((re) => !re.test(block)).map(String)
    const ownCopy = new RegExp(`opacity-0 group-hover/${entry.scope}:opacity-100|group-hover/${entry.scope}:hover-reveal-expanded`).test(source)
    const problems = []
    if (missing.length) problems.push(`<ItemSuffix> 缺 ${missing.join(' / ')} → 不會隨滑過 / 鍵盤焦點揭示`)
    if (ownCopy) problems.push(`檔內又寫了一份 \`group-hover/${entry.scope}:…\` 出現條件 → 出現規則兩個住所(M17),改用 ItemSuffix hoverReveal`)
    if (problems.length) {
      console.error(`✗ ${entry.label} (${entry.file}):\n    - ${problems.join('\n    - ')}`)
      failures += 1
    } else {
      console.log(`✓ ${entry.label}`)
    }
    continue
  }
  // 收起 / 出現兩種寫法:只切透明度(opacity-0 → opacity-100)、或 BL-221 的兩態 utility(hover-reveal-collapsed → hover-reveal-expanded)
  const hasHidden = /opacity-0\b|\bhover-reveal-collapsed\b/.test(block)
  const hasHoverReveal = entry.hoverReveal ? entry.hoverReveal.test(block) : (new RegExp(`group-hover/${entry.scope}:(?:opacity-100|hover-reveal-expanded)`).test(block)
    || /group-hover(?:\/[a-z-]+)?:(?:opacity-100|hover-reveal-expanded)/.test(block))
  // focus 類揭示:`:focus-visible` 系才算數;`group-focus-within` 只留給上面例外清單裡的 PeoplePicker ×(它的「不准用」由下方全 DS 那一條判,
  // 這裡只判「有沒有鍵盤路徑」)。2026-10-21 前這裡還收不帶 group 的 `focus-within:opacity-100`(Carousel 那一筆)= 放行自己檔頭說不准的寫法
  // `:focus-visible:not([data-pointer-focus])` = DS 的鍵盤焦點定義(styles/base.css,lib/pointer-focus-guard),與裸 `:focus-visible` 同列
  const hasFocusReveal = /group-has-\[:focus-visible(?::not\(\[data-pointer-focus\]\))?\](?:\/[a-z-]+)?:(?:opacity-100|hover-reveal-expanded)|(?:^|[\s'"`])has-\[:focus-visible\]:opacity-100|focus-visible:opacity-100|group-focus-within(?:\/[a-z-]+)?:opacity-100/m.test(block)
  const problems = []
  if (!hasHidden) problems.push('缺 `opacity-0` 初始隱藏 → 會無條件恆顯')
  if (!hasHoverReveal) problems.push('缺 `group-hover/…:opacity-100` 揭示條件')
  if (!hasFocusReveal) {
    problems.push(new RegExp(FOCUS_WITHIN_REVEAL.source).test(block)
      ? '鍵盤揭示寫成 focus-within(滑鼠點一下也成立 → 指標移開後一直亮著)→ 改 has-[:focus-visible] / group-has-[:focus-visible]'
      : '缺 focus 類揭示條件(keyboard 不可達)')
  }
  for (const m of entry.mustInclude ?? []) if (!m.re.test(block)) problems.push(m.why)
  for (const [side, re] of entry.usedFor ?? []) if (!re.test(source)) problems.push(`${side}邊那一顆不是由這一份畫的 → 它的出現條件沒有人量`)
  if (entry.specMentions) {
    const spec = readFileSync(join(ROOT, entry.specMentions.file), 'utf8').split('\n').find((l) => l.startsWith(entry.specMentions.heading))
    if (spec === undefined) problems.push(`${entry.specMentions.file} 找不到「${entry.specMentions.heading}」那一列(儀器讀不到規格)`)
    else if (!entry.specMentions.re.test(spec)) problems.push(entry.specMentions.why)
  }
  if (problems.length) {
    console.error(`✗ ${entry.label} (${entry.file}):\n    - ${problems.join('\n    - ')}`)
    failures += 1
  } else {
    console.log(`✓ ${entry.label}`)
  }
}

// ── 全 DS:鍵盤揭示不用 focus-within(r1b DT-06 同族) ──
{
  const SRC = join(ROOT, 'packages/design-system/src')
  const files = []
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name)
      if (statSync(p).isDirectory()) walk(p)
      else if (/\.(tsx|ts|css)$/.test(name) && !/\.stories\.tsx$/.test(name)) files.push(p)
    }
  }
  walk(SRC)
  if (files.length === 0) {
    console.error('✗ INSTRUMENT-FAIL 全 DS focus-within 揭示掃描:掃到 0 個檔')
    process.exit(2)
  }
  const REVEAL = FOCUS_WITHIN_REVEAL
  // 儀器對照:先證明正規式在該抓的抓得到、不該抓的不抓
  const instrumentProblems = revealSelfCheck()
  // 剝註解的對照(2026-11-14):行尾註解裡的「斜線 + 星號」之後、下一個註解之前的命中要抓得到(第 2 行),註解裡提到的不抓(第 3 行)
  const stripControl = codeHits("  // popover(Material/**Ant** typed-date idiom)\nconst c = 'opacity-0 focus-within:opacity-100'\n/* focus-within:opacity-100 只是提到 */\n", REVEAL)
  if (stripControl.hits.length !== 1 || stripControl.hits[0].line !== 2 || stripControl.hits[0].text !== 'focus-within:opacity-100') {
    instrumentProblems.push(`剝註解之後應只在第 2 行抓到 focus-within:opacity-100,實得 ${JSON.stringify(stripControl.hits)}`)
  }
  if (instrumentProblems.length) {
    console.error(`✗ INSTRUMENT-FAIL 全 DS focus-within 揭示掃描的正規式答錯:\n    - ${instrumentProblems.join('\n    - ')}`)
    process.exit(2)
  }
  // 兩條全 DS 掃描共用的地板:某個檔剝註解沒有收尾(檔尾還停在區塊註解或反引號字串裡)= 那個檔掃到的結果不可靠 → 儀器失效,不讀成「沒有命中」
  const unreliable = files
    .map((f) => ({ rel: f.slice(ROOT.length + 1), unterminated: blankComments(readFileSync(f, 'utf8'), { lineComments: !f.endsWith('.css') }).unterminated }))
    .filter((entry) => entry.unterminated)
  if (unreliable.length) {
    console.error(`✗ INSTRUMENT-FAIL 全 DS 掃描:這些檔剝註解沒有收尾,掃到的結果不可靠(不讀成通過):\n    - ${unreliable.map((entry) => `${entry.rel}(檔尾還停在區塊註解裡)`).join('\n    - ')}`)
    process.exit(2)
  }
  const found = []
  const exceptionHits = new Map()
  for (const f of files) {
    const rel = f.slice(ROOT.length + 1)
    // 註解裡提到(說明為什麼不用它)不算。2026-11-14 前的剝法是「一條正規式先剝區塊註解、再逐行去掉兩條斜線之後」:行尾註解裡的
    // 「斜線 + 星號」(date-picker.tsx「Material/**Ant** idiom」、data-table.tsx 出殼那一段的「0/0/**1** 幀殼」)會被當成區塊註解起頭,
    // 到下一個註解結尾之間的程式整段沒掃 —— 當天實量 data-table.tsx 13 行、date-picker.tsx 77 行;兩種剝法在現況的命中相同
    // (沒有因此漏掉的違規),但那是剛好。改用認得字串與行尾註解的 blankComments(上面的對照守這一點)。
    for (const h of codeHits(readFileSync(f, 'utf8'), REVEAL, { lineComments: !f.endsWith('.css') }).hits) {
      if (FOCUS_WITHIN_REVEAL_EXCEPTIONS.get(rel)?.match === h.text) { exceptionHits.set(rel, (exceptionHits.get(rel) ?? 0) + 1); continue }
      found.push(`${rel}:${h.line} ${h.text}`)
    }
  }
  // 例外必須真的命中:不命中 = 已經改掉了,清單要跟著刪;成對的另一筆也必須一起改(否則 × 與挖洞的出現條件分家)
  const stale = [...FOCUS_WITHIN_REVEAL_EXCEPTIONS].filter(([rel]) => !exceptionHits.has(rel))
    .map(([rel, e]) => `${rel}:例外「${e.match}」已不在檔內 → 從 FOCUS_WITHIN_REVEAL_EXCEPTIONS 刪掉;它與 ${e.pair} 成對,那一邊也要一起改成 :focus-visible 系`)
  if (found.length) {
    console.error(`✗ 鍵盤揭示用了 focus-within(滑鼠點一下也成立 → 東西一直亮著),改用 has-[:focus-visible] / group-has-[:focus-visible] / <ItemSuffix hoverReveal>:\n    - ${found.join('\n    - ')}`)
    failures += 1
  }
  if (stale.length) {
    console.error(`✗ 例外清單過期:\n    - ${stale.join('\n    - ')}`)
    failures += 1
  }
  if (!found.length && !stale.length) {
    console.log(`✓ 全 DS ${files.length} 個原始碼檔:鍵盤揭示沒有用 focus-within(例外 ${FOCUS_WITHIN_REVEAL_EXCEPTIONS.size} 筆、各命中 1 次以上,見清單理由)`)
  }

  // ── 全 DS:沒有「不能滑過的裝置」的媒體條件(2026-11-14,A7 ⑥ 防再犯;規則與依據見檔頭「再加全 DS 一條」)──
  // 儀器對照:先證明同一支判定在該抓的抓得到(指名行號與命中的字)、不該抓的不抓,真檔上也抓得到
  let noHoverProblems
  try { noHoverProblems = noHoverSelfCheck() } catch (error) { noHoverProblems = [`對照組跑不起來:${String(error?.message ?? error).split('\n')[0]}`] }
  if (noHoverProblems.length) {
    console.error(`✗ INSTRUMENT-FAIL 全 DS「不能滑過的裝置」媒體條件掃描的對照組答錯:\n    - ${noHoverProblems.join('\n    - ')}`)
    process.exit(2)
  }
  // 同一行同一種寫法出現幾次合成一筆(c78b35e1 那一行是 4 次)
  const noHoverCounts = new Map()
  for (const f of files) {
    const rel = f.slice(ROOT.length + 1)
    for (const h of noHoverMediaHits(readFileSync(f, 'utf8'), { lineComments: !f.endsWith('.css') }).hits) {
      const where = `${rel}:${h.line} ${h.text}`
      noHoverCounts.set(where, (noHoverCounts.get(where) ?? 0) + 1)
    }
  }
  const noHoverFound = [...noHoverCounts].map(([where, times]) => (times > 1 ? `${where} ×${times}` : where))
  if (noHoverFound.length) {
    console.error(`✗ DS 原始碼出現「不能滑過的裝置」的媒體條件 —— user 2026-09-26 對「手機上滑過才出現的按鈕」已決「先維持」、不替觸控另外客製`
      + `(governance/planning/2026-09-25-interaction-and-hover-remediation.md 的 L11 那一列);2026-08-05 PeoplePicker、2026-11-12 表頭 ⌄ 各加過一次、都收回了。`
      + `要替不能滑過的裝置加東西,先拿那一則去問 user,不是在這裡加例外:\n    - ${noHoverFound.join('\n    - ')}`)
    failures += 1
  } else {
    console.log(`✓ 全 DS ${files.length} 個原始碼檔:沒有「不能滑過的裝置」的媒體條件((hover: none) / (any-hover: none) / not (hover: hover) / not all and (hover);大小寫不分、括號裡換行也算;註解裡提到不算)`)
  }
}

// ── (4) 觸控也走滑過:依賴的 Radix 每一處「讀 pointerType 略過觸控」,DS 包裝處都接上 treatTouchAsHover(2026-12-20,BL-006)──
// 規則與依據住 packages/design-system/src/lib/touch-hover.ts 檔頭(user 原話與做法);本段只對帳:
//   (a) node_modules/@radix-ui 底下每個套件 dist/index.mjs 讀 pointerType 的每一處,都要認得出是哪一種略過、掛在哪個 handler
//       (認不出的 = 升版後多了新的判斷,紅;同一個套件的處數與表不同 = 多了 / 少了,紅 —— 兩種都要人重判 DS 包裝處要不要跟著接);
//   (b) 表上每個套件,DS 包裝處接上 treatTouchAsHover 的 handler 屬性數 = 表上的數(少了 = 有一處又被 Radix 擋掉觸控;多了 = 表過期)。
//   (c) treatTouchAsHover 本身:同一顆事件兩個包裝處各補一次時,接著兩次讀取都要讀到 mouse、第三次讀到 touch(對照組 = 2026-12-04 那一版只留一次)。
//   (d) 每顆事件讀幾次(2026-12-20 tb2 規格核對 M1):Radix 元件把自己略過觸控的那層 handler 交給它渲染的 Radix 元件、那一層又自己再判一次時,
//       同一顆事件讀兩次 pointerType(子選單觸發項 = 開子選單計時 + 反白聚焦);DS 包裝處每顆事件補的次數要等於從 Radix 原始碼數出來的次數(少補 = 後面那層照樣略過觸控)。
//   (e) 同一個 Radix 元件,版本不同組法可能不同(選單內容 2026-12-27 起把記方向改到 capture、離開時也看;小工具搬到 @radix-ui/utils/react)→ 表上把每一種組法各寫一格 `forms`,
//       裝著的那一版要剛好等於其中一種(都不像 = 又改了,紅);DS 補的次數照**裝著的那一版**數出來的對:它讀幾次就要補幾次,它不讀的只有「別種組法會讀」的才准補。
//   (f) 只在按下(pointerdown)時讀 pointerType、決定要不要等放開的,不是略過滑過,不必接;同一支函式滑過也會叫到的照算認不出。
// 為什麼不是瀏覽器閘:這裡要擋的是「升版或改包裝處後,某一處又擋掉觸控」—— 讀原始碼就判得出,不用起 Storybook;觸控實際手感由 user 看預覽(BL-006)。
const RADIX_TOUCH_GATES = [
  {
    pkg: '@radix-ui/react-tooltip', forms: [{ onPointerMove: 1 }],
    wrapper: 'packages/design-system/src/components/Tooltip/tooltip.tsx', ds: { onPointerMove: 1 },
    why: 'TooltipTrigger 的 onPointerMove 第一行略過觸控;DS TooltipTrigger 一處',
  },
  {
    pkg: '@radix-ui/react-hover-card', forms: [{ onPointerEnter: 2, onPointerLeave: 2 }],
    wrapper: 'packages/design-system/src/components/HoverCard/hover-card.tsx', ds: { onPointerEnter: 2, onPointerLeave: 2 },
    why: '觸發點與內容的進 / 出都包 excludeTouch;DS 觸發點與內容各一處',
  },
  {
    pkg: '@radix-ui/react-menu',
    forms: [
      { onPointerMove: 3, onPointerLeave: 2 }, // 內容在 move 記方向
      { onPointerMove: 2, onPointerMoveCapture: 1, onPointerLeave: 3 }, // 內容改在 move 的 capture 記方向,離開時清掉排著的動作
    ],
    wrapper: 'packages/design-system/src/components/DropdownMenu/dropdown-menu.tsx', ds: { onPointerMove: 6, onPointerLeave: 4 },
    why: 'whenMouse 包在內容的 move、項目的 move / leave、子選單觸發項的 move / leave;Radix 的項目一份實作給 Item / CheckboxItem / RadioItem 共用、'
      + '內容一份給 Content / SubContent 共用,所以 DS 是 move 6 處(Content、SubContent、Item、SubTrigger、CheckboxItem、RadioItem)、leave 4 處(四種項目);右鍵選單用 DS DropdownMenu 的零件,一起涵蓋',
    // (d):子選單觸發項自己包一層 whenMouse 再交給 MenuItemImpl(又一層)= 每顆 move / leave 讀 2 次;其餘項目只經 MenuItemImpl 一層 = 1 次
    perEvent: [
      { radix: 'MenuContent', ds: 'DropdownMenuContent', forms: [{ onPointerMove: 1 }, { onPointerMoveCapture: 1, onPointerLeave: 1 }] },
      { radix: 'MenuSubContent', ds: 'DropdownMenuSubContent', forms: [{ onPointerMove: 1 }, { onPointerMoveCapture: 1, onPointerLeave: 1 }] },
      { radix: 'MenuSubTrigger', ds: 'DropdownMenuSubTrigger', forms: [{ onPointerMove: 2, onPointerLeave: 2 }] },
      { radix: 'MenuItem', ds: 'DropdownMenuItem', forms: [{ onPointerMove: 1, onPointerLeave: 1 }] },
      { radix: 'MenuCheckboxItem', ds: 'DropdownMenuCheckboxItem', forms: [{ onPointerMove: 1, onPointerLeave: 1 }] },
      { radix: 'MenuRadioItem', ds: 'DropdownMenuRadioItem', forms: [{ onPointerMove: 1, onPointerLeave: 1 }] },
    ],
  },
]

/** 「只放行 / 略過某種指標」的小工具:包一層 handler,裡面讀一次 pointerType */
const TOUCH_HELPER = /function (\w+)\((\w+)\) \{\s*return \(event\) => event\.pointerType === "(?:touch|mouse)" \?/g
const touchHelpers = (source) => [...source.matchAll(TOUCH_HELPER)].map((m) => m[1])

/** 這份 dist 用得到的小工具 = 自己寫的 + 從別的 Radix 檔匯入的(`readImport` 讀那個檔的原始碼,讀不到回空字串);改名匯入的用這裡的名字。 */
function touchHelpersInScope(source, readImport) {
  const names = touchHelpers(source)
  for (const [, list, from] of source.matchAll(/import \{([^}]*)\} from "(@radix-ui\/[^"]+)"/g)) {
    const there = new Set(touchHelpers(readImport(from)))
    for (const part of list.split(',')) { const [name, local = name] = part.trim().split(/\s+as\s+/); if (there.has(name)) names.push(local) }
  }
  return names
}

const PRESS_ONLY = /addEventListener\(\s*"pointerdown",\s*(\w+)/g
/** 只掛在 `pointerdown` 上的函式裡讀了幾次 pointerType(按下時決定要不要等放開)。同一支還有別的用途(掛別的事件、被直接呼叫)就不算。 */
function pressReads(source) {
  let reads = 0
  for (const name of new Set([...source.matchAll(PRESS_ONLY)].map((m) => m[1]))) {
    const head = new RegExp(String.raw`(?:const|var|let) ${name} = [^\n]*=> \{`).exec(source)
    if (!head) continue
    let depth = 0
    let end = head.index + head[0].length - 1
    for (; end < source.length; end += 1) {
      if (source[end] === '{') depth += 1
      else if (source[end] === '}') { depth -= 1; if (depth === 0) break }
    }
    // 名字出現的每一處都要是宣告、`__name` 的標籤或 pointerdown 的掛上 / 拿掉
    const uses = (source.match(new RegExp(String.raw`\b${name}\b`, 'g')) ?? []).length
    const known = (source.match(new RegExp(String.raw`(?:add|remove)EventListener\(\s*"pointerdown",\s*${name}\b|"${name}"\)|(?:const|var|let) ${name} = `, 'g')) ?? []).length
    if (uses === known) reads += (source.slice(head.index, end + 1).match(/pointerType/g) ?? []).length
  }
  return reads
}

/** 一份 Radix dist 讀 pointerType 的每一處 → 掛在哪個 handler 的哪一種略過。純函式。 */
function radixTouchGates(source, readImport = () => '') {
  const handlers = {}
  let explained = touchHelpers(source).length + pressReads(source)
  for (const name of touchHelpersInScope(source, readImport)) {
    for (const m of source.matchAll(new RegExp(String.raw`(on\w+): composeEventHandlers\(\s*props\.\1,\s*${name}\(`, 'g'))) handlers[m[1]] = (handlers[m[1]] ?? 0) + 1
  }
  for (const m of source.matchAll(/(on\w+): composeEventHandlers\(props\.\1, \(event\) => \{\s*if \(event\.pointerType === "touch"\) return;/g)) {
    handlers[m[1]] = (handlers[m[1]] ?? 0) + 1
    explained += 1
  }
  const reads = (source.match(/pointerType/g) ?? []).length
  return { handlers, unexplained: reads - explained }
}

/** DS 包裝處:某個 handler 屬性的值(大括號配對)裡呼叫了 treatTouchAsHover,或呼叫同檔一行定義、本身呼叫它的小工具 —— 這種屬性有幾個。純函式(註解先剝掉)。 */
function patchedHandlerCount(source, handler) {
  const { code } = blankComments(source)
  const callers = ['treatTouchAsHover', ...[...code.matchAll(/const (\w+) = [^\n]*\btreatTouchAsHover\(/g)].map((m) => m[1])]
  const calls = new RegExp(String.raw`\b(?:${callers.join('|')})\(`)
  let count = 0
  for (const m of code.matchAll(new RegExp(String.raw`\b${handler}=\{`, 'g'))) {
    let depth = 0
    let end = m.index + m[0].length - 1
    for (; end < code.length; end += 1) {
      if (code[end] === '{') depth += 1
      else if (code[end] === '}') { depth -= 1; if (depth === 0) break }
    }
    if (calls.test(code.slice(m.index, end + 1))) count += 1
  }
  return count
}

/** (d)Radix:元件的一顆事件裡,handler 略過觸控的判斷讀幾次 = 自己組的那一層 + 它渲染的 Radix 元件同名 handler 的層數(遞迴;
 *  假設 handler 經 props 往下傳,Radix Menu 的組法就是這樣)。元件不在這份 dist(例:Provider、Primitive.div)= 0。純函式。 */
function radixReadsPerEvent(source, component, handler, readImport = () => '', seen = new Set()) {
  if (seen.has(component)) return 0
  seen.add(component)
  const start = source.indexOf(`var ${component} = /* @__PURE__ */ React.forwardRef(`)
  if (start < 0) return 0
  const next = source.slice(start + 1).search(/\nvar \w+ = \/\* @__PURE__ \*\/ React\.forwardRef\(/)
  const segment = next < 0 ? source.slice(start) : source.slice(start, start + 1 + next)
  let reads = 0
  for (const name of touchHelpersInScope(source, readImport)) reads += [...segment.matchAll(new RegExp(String.raw`${handler}: composeEventHandlers\(\s*props\.${handler},\s*${name}\(`, 'g'))].length
  reads += [...segment.matchAll(new RegExp(String.raw`${handler}: composeEventHandlers\(props\.${handler}, \(event\) => \{\s*if \(event\.pointerType === "touch"\) return;`, 'g'))].length
  for (const m of segment.matchAll(/jsxs?\(\s*(\w+),/g)) if (m[1] !== component) reads += radixReadsPerEvent(source, m[1], handler, readImport, seen)
  return reads
}

/** (d)DS:包裝元件某個 handler 屬性的值,每顆事件呼叫 treatTouchAsHover 幾次(直接呼叫 + 經同檔一行小工具,小工具裡呼叫幾次就算幾次)。
 *  找不到元件 = null(表過期)。純函式(註解先剝掉)。 */
function dsReadsPerEvent(source, component, handler) {
  const { code } = blankComments(source)
  // 三種宣告都認:直接 `React.forwardRef<…`,或名字與元件一起包進 `named('X', React.forwardRef<…`(lib/named-component.ts;註解已剝成空白);
  // 主體由同檔的工廠給的(`const X = createItem(MenuItem)`,工廠 = `const createItem = (Row…) => React.forwardRef<…` 或 `… => named('Item', React.forwardRef<…`)讀工廠的主體。
  // 外面再包一層的(直接宣告或工廠裡都算;`outsideWhileOpen(React.forwardRef<…`,lib/outside-while-open.ts:只管產品的「框外」回呼,不碰滑鼠)照樣讀裡面的主體。
  // 終點 = 下一個頂格的宣告:named 的沒有 `X.displayName` 那一行可以當終點,拿不到終點會把後面元件的補法算進來
  const factory = code.match(new RegExp(String.raw`^(?:export )?const ${component} =\s*(create\w+)\(`, 'm'))?.[1]
  const start = code.search(new RegExp(factory
    ? String.raw`^const ${factory} = \([^\n]*\) =>\s*(?:named\(\s*'\w+',\s*|outsideWhileOpen\(\s*)?React\.forwardRef<`
    : String.raw`^(?:export )?const ${component} =\s*(?:named\(\s*'${component}',\s*|outsideWhileOpen\(\s*)?React\.forwardRef<`, 'm'))
  if (start < 0) return null
  const next = code.slice(start + 1).search(/^(?:export |const |function |[A-Z]\w*\.displayName)/m)
  const end = next < 0 ? -1 : start + 1 + next
  const segment = code.slice(start, end < 0 ? undefined : end)
  const helperCalls = [...code.matchAll(/const (\w+) = ([^\n]*\btreatTouchAsHover\([^\n]*)/g)].map((m) => [m[1], (m[2].match(/\btreatTouchAsHover\(/g) ?? []).length])
  const m = new RegExp(String.raw`\b${handler}=\{`).exec(segment)
  if (!m) return 0
  let depth = 0
  let end2 = m.index + m[0].length - 1
  for (; end2 < segment.length; end2 += 1) {
    if (segment[end2] === '{') depth += 1
    else if (segment[end2] === '}') { depth -= 1; if (depth === 0) break }
  }
  const block = segment.slice(m.index, end2 + 1)
  let reads = (block.match(/\btreatTouchAsHover\(/g) ?? []).length
  for (const [name, calls] of helperCalls) reads += (block.match(new RegExp(String.raw`\b${name}\(`, 'g')) ?? []).length * calls
  return reads
}

const sameCounts = (a, b) => {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  return [...keys].every((k) => (a[k] ?? 0) === (b[k] ?? 0))
}
const showCounts = (o) => Object.entries(o).map(([k, v]) => `${k} ${v}`).join('、') || '無'

/** (c) 的判定表:拿一支 treatTouchAsHover 實作跑三格,回傳答錯的格。純函式(事件用一般物件代替)。 */
function touchHoverTable(treat) {
  const problems = []
  const read = (e, n) => Array.from({ length: n }, () => e.pointerType)
  const one = { pointerType: 'touch' }
  treat(one)
  if (read(one, 2).join() !== 'mouse,touch') problems.push('補一次:接著第一次讀到 mouse、第二次讀到 touch')
  const two = { pointerType: 'touch' }
  treat(two); treat(two)
  if (read(two, 3).join() !== 'mouse,mouse,touch') problems.push('同一顆事件兩個包裝處各補一次(選單項外面包停用原因的 Tooltip):接著兩次讀到 mouse、第三次讀到 touch')
  const mouse = { pointerType: 'mouse' }
  treat(mouse)
  if (read(mouse, 2).join() !== 'mouse,mouse') problems.push('滑鼠事件不動')
  const pen = { pointerType: 'pen' }
  treat(pen)
  if (read(pen, 1).join() !== 'pen') problems.push('筆的事件不動')
  return problems
}

/** 對照組 = 2026-12-04 那一版(第一次讀就還原,不認得疊上去的第二次)—— (c) 的判定表必須判它錯 */
function treatTouchAsHoverBefore20261220(event) {
  if (event.pointerType !== 'touch') return
  let restored = false
  const restore = () => {
    if (restored) return
    restored = true
    Object.defineProperty(event, 'pointerType', { configurable: true, enumerable: true, writable: true, value: 'touch' })
  }
  Object.defineProperty(event, 'pointerType', { configurable: true, enumerable: true, get() { restore(); return 'mouse' } })
  queueMicrotask(restore)
}

{
  const instrument = []
  // 對照組(a):假的 dist —— 已知的兩種略過各一處、再多一處認不出的讀取 → 處數要對、認不出的要是 1
  const fakeDist = [
    'function whenMouse(handler) {\n  return (event) => event.pointerType === "mouse" ? handler(event) : void 0;\n}',
    'x = { onPointerMove: composeEventHandlers(\n  props.onPointerMove,\n  whenMouse((event) => {}) ) }',
    'y = { onPointerLeave: composeEventHandlers(props.onPointerLeave, whenMouse((event) => {})) }',
    'z = { onPointerMove: composeEventHandlers(props.onPointerMove, (event) => {\n  if (event.pointerType === "touch") return;\n}) }',
    'w = { onPointerDown: (event) => { if (event.pointerType === "pen") return } }',
  ].join('\n')
  const fake = radixTouchGates(fakeDist)
  if (!sameCounts(fake.handlers, { onPointerMove: 2, onPointerLeave: 1 }) || fake.unexplained !== 1) instrument.push(`假 dist 應認出 onPointerMove 2、onPointerLeave 1、認不出 1,實得 ${showCounts(fake.handlers)}、認不出 ${fake.unexplained}`)
  // 對照組(a2):小工具寫在別的檔 → 匯入的(含改名)也要數到,沒匯入的檔只算自己那一處;只在按下時讀的不算認不出,同一支函式滑過也用到的照算
  const fakeHelperFile = 'function whenMouse(handler) {\n  return (event) => event.pointerType === "mouse" ? handler(event) : void 0;\n}'
  const fakeImporter = 'import { useId, whenMouse as onlyMouse } from "@radix-ui/utils/react";\nx = { onPointerMoveCapture: composeEventHandlers(\n  props.onPointerMoveCapture,\n  onlyMouse((event) => {}) ) }'
  const imported = radixTouchGates(fakeImporter, (from) => (from === '@radix-ui/utils/react' ? fakeHelperFile : ''))
  if (!sameCounts(imported.handlers, { onPointerMoveCapture: 1 }) || imported.unexplained !== 0) instrument.push(`匯入的小工具應數到 onPointerMoveCapture 1、認不出 0,實得 ${showCounts(imported.handlers)}、認不出 ${imported.unexplained}`)
  const press = 'const down = /* @__PURE__ */ __name((event) => {\n  if (event.pointerType === "touch" || event.pointerType === "pen") { wait() }\n}, "down");\ndoc.addEventListener("pointerdown", down);\ndoc.removeEventListener("pointerdown", down);'
  const pressed = [press, `${press}\ndoc.addEventListener("pointermove", down);`, `${press}\ndown(event);`].map((source) => radixTouchGates(source).unexplained)
  if (pressed.join() !== '0,2,2') instrument.push(`按下才讀的應是認不出 0、同一支也掛在滑過上 2、被別處直接叫 2,實得 ${pressed.join('、')}`)
  // 對照組(b):假的包裝處 —— 兩個屬性接上(一個直接呼叫、一個經同檔小工具)、一個沒接、一個只在註解裡提到 → 2
  const fakeWrapper = [
    'const viaHelper = (c) => (e) => { c?.(e); treatTouchAsHover(e) }',
    '<A onPointerMove={(e) => { if (x) { y() } treatTouchAsHover(e) }} />',
    '<B onPointerMove={viaHelper(props.onPointerMove)} />',
    '<C onPointerMove={(e) => { props.onPointerMove?.(e) }} />',
    '<D onPointerMove={(e) => { /* treatTouchAsHover(e) 拿掉了 */ }} />',
  ].join('\n')
  if (patchedHandlerCount(fakeWrapper, 'onPointerMove') !== 2) instrument.push(`假包裝處應數到 2 個接上的 onPointerMove,實得 ${patchedHandlerCount(fakeWrapper, 'onPointerMove')}`)
  // 對照組(c):改前那一版必須被判錯、而且錯在「疊兩次」那一格
  const before = touchHoverTable(treatTouchAsHoverBefore20261220)
  if (before.length !== 1 || !before[0].startsWith('同一顆事件兩個包裝處')) instrument.push(`改前那一版應只錯「疊兩次」一格,實得 ${JSON.stringify(before)}`)
  // 對照組(d):假的 dist —— 外層自己包一層再交給內層(內層又一層)= 2、只轉交給內層 = 1、內層自己 = 1;假的包裝處 —— 經「補兩次」小工具 = 2、經「補一次」= 1
  const fakeNested = [
    'function whenMouse(handler) {\n  return (event) => event.pointerType === "mouse" ? handler(event) : void 0;\n}',
    'var Inner = /* @__PURE__ */ React.forwardRef(\n  function Inner2(props) { return jsx(Primitive.div, { onPointerMove: composeEventHandlers(props.onPointerMove, whenMouse(() => {})) }) })',
    'var Outer = /* @__PURE__ */ React.forwardRef(\n  function Outer2(props) { return jsx(\n    Inner,\n    { ...props, onPointerMove: composeEventHandlers(\n      props.onPointerMove,\n      whenMouse(() => {})\n    ) }) })',
    'var Plain = /* @__PURE__ */ React.forwardRef(\n  function Plain2(props) { return jsx(Provider, { children: jsx(\n    Inner,\n    { ...props }) }) })',
  ].join('\n')
  const nested = ['Outer', 'Plain', 'Inner'].map((c) => radixReadsPerEvent(fakeNested, c, 'onPointerMove'))
  if (nested.join() !== '2,1,1') instrument.push(`假 dist 每顆事件讀幾次應是 Outer 2、Plain 1、Inner 1,實得 ${nested.join('、')}`)
  const fakePerEvent = [
    'const once = (c) => (e) => { c?.(e); treatTouchAsHover(e) }',
    'const twice = (c) => (e) => { c?.(e); treatTouchAsHover(e); treatTouchAsHover(e) }',
    'const A = React.forwardRef<X>((props) => <P onPointerMoveCapture={once(props.x)} onPointerMove={twice(props.onPointerMove)} />)',
    "A.displayName = 'A'",
    'const B = React.forwardRef<X>((props) => <P onPointerMove={once(props.onPointerMove)} />)',
    "B.displayName = 'B'",
    // named 的寫法:C 補一次、D 一次都沒補(少補 = 讀到 0,不可以把後面 E 的那一次算給它)、E 補兩次
    "const C = /* @__PURE__ */ named('C', /* @__PURE__ */ React.forwardRef<X>((props) => <P onPointerMove={once(props.onPointerMove)} />))",
    "export const D = /* @__PURE__ */ named('D', /* @__PURE__ */ React.forwardRef<X>((props) => <P {...props} />))",
    "const E = /* @__PURE__ */ named('E', /* @__PURE__ */ React.forwardRef<X>((props) => <P onPointerMove={twice(props.onPointerMove)} />))",
    // 工廠給主體的寫法:G 讀工廠裡的那兩次,H 的工廠一次都沒補,I 的工廠不在同一檔 = 找不到
    'const createG = (Row: typeof P) => React.forwardRef<X>((props) => <P onPointerMove={twice(props.onPointerMove)}><Row /></P>)',
    'const G = /* @__PURE__ */ createG(P)',
    'const createH = (Row: typeof P) => React.forwardRef<X>((props) => <P {...props}><Row /></P>)',
    'const H = /* @__PURE__ */ createH(P)',
    'const I = /* @__PURE__ */ createI(P)',
    // 工廠裡再寫名字的寫法:L 讀到工廠裡的那兩次,M 的工廠一次都沒補(不可以把後面那個工廠的算給它)
    "const createL = (Row: typeof P) => named('L', React.forwardRef<X>((props) => <P onPointerMove={twice(props.onPointerMove)}><Row /></P>))",
    'const L = /* @__PURE__ */ createL(P)',
    "const createM = (Row: typeof P) => named('M', React.forwardRef<X>((props) => <P {...props}><Row /></P>))",
    'const M = /* @__PURE__ */ createM(P)',
    // 外面再包一層的寫法:J 讀到裡面的那兩次,K 一次都沒補
    'const J = /* @__PURE__ */ outsideWhileOpen(React.forwardRef<X>((props) => <P onPointerMove={twice(props.onPointerMove)} />))',
    'const K = /* @__PURE__ */ outsideWhileOpen(React.forwardRef<X>((props) => <P {...props} />))',
    // 工廠裡外面再包一層的寫法:N 讀到工廠裡的那兩次,O 的工廠一次都沒補
    'const createN = (Rows?: typeof P) => outsideWhileOpen(React.forwardRef<X>((props) => <P onPointerMove={twice(props.onPointerMove)} />))',
    'const N = /* @__PURE__ */ createN()',
    'const createO = (Rows?: typeof P) => outsideWhileOpen(React.forwardRef<X>((props) => <P {...props} />))',
    'const O = /* @__PURE__ */ createO()',
  ].join('\n')
  const perEvent = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O'].map((c) => dsReadsPerEvent(fakePerEvent, c, 'onPointerMove') ?? '找不到')
  if (perEvent.join() !== '2,1,1,0,2,找不到,2,0,找不到,2,0,2,0,2,0') instrument.push(`假包裝處每顆事件補幾次應是 A 2、B 1、C 1、D 0、E 2、F 找不到、G 2、H 0、I 找不到、J 2、K 0、L 2、M 0、N 2、O 0,實得 ${perEvent.join('、')}`)
  // 真資料讀得到:套件目錄存在、表上每個套件都在
  const radixDir = join(ROOT, 'node_modules/@radix-ui')
  /** `@radix-ui/套件` 或 `@radix-ui/套件/子檔` → 那個檔的原始碼;讀不到 = 空字串(= 裡面沒有小工具,用到的會算成認不出或數不到,紅) */
  const readImport = (from) => { const [name, file = 'index'] = from.replace('@radix-ui/', '').split('/'); try { return readFileSync(join(radixDir, name, 'dist', `${file}.mjs`), 'utf8') } catch { return '' } }
  let pkgs = []
  try { pkgs = readdirSync(radixDir).filter((name) => { try { return statSync(join(radixDir, name, 'dist/index.mjs')).isFile() } catch { return false } }) } catch { /* 下面報 */ }
  if (pkgs.length === 0) instrument.push(`讀不到 ${radixDir} 底下任何 dist/index.mjs(沒裝依賴?)`)
  for (const g of RADIX_TOUCH_GATES) if (!pkgs.includes(g.pkg.replace('@radix-ui/', ''))) instrument.push(`表上的 ${g.pkg} 不在 node_modules 裡(改名或拿掉了?改表)`)
  if (instrument.length) {
    console.error(`✗ INSTRUMENT-FAIL 觸控也走滑過的對帳:\n    - ${instrument.join('\n    - ')}`)
    process.exit(2)
  }

  const problems = []
  for (const name of pkgs) {
    const pkg = `@radix-ui/${name}`
    // 每一個 dist 檔都看:小工具會放在子檔(@radix-ui/utils/dist/react.mjs)
    const found = { handlers: {}, unexplained: 0 }
    for (const file of readdirSync(join(radixDir, name, 'dist')).filter((f) => f.endsWith('.mjs'))) {
      const one = radixTouchGates(readFileSync(join(radixDir, name, 'dist', file), 'utf8'), readImport)
      for (const [handler, n] of Object.entries(one.handlers)) found.handlers[handler] = (found.handlers[handler] ?? 0) + n
      found.unexplained += one.unexplained
    }
    const row = RADIX_TOUCH_GATES.find((g) => g.pkg === pkg)
    if (found.unexplained) problems.push(`${pkg} dist 有 ${found.unexplained} 處讀 pointerType 認不出是哪一種略過 —— 升版多了新的觸控判斷:看它擋的是不是滑過,是就在 DS 包裝處接 treatTouchAsHover(lib/touch-hover.ts)並加進 RADIX_TOUCH_GATES`)
    if (!row) { if (Object.keys(found.handlers).length) problems.push(`${pkg} 有略過觸控的 handler(${showCounts(found.handlers)})但不在 RADIX_TOUCH_GATES —— 判它是不是滑過、DS 有沒有用,再加進表`); continue }
    if (!row.forms.some((form) => sameCounts(found.handlers, form))) problems.push(`${pkg} 略過觸控的地方變了:表 ${row.forms.map(showCounts).join(' 或 ')},實得 ${showCounts(found.handlers)} —— 升版後重判 DS 包裝處(${row.wrapper})要接幾處,改表`)
  }
  for (const g of RADIX_TOUCH_GATES) {
    const source = readFileSync(join(ROOT, g.wrapper), 'utf8')
    const ds = Object.fromEntries(Object.keys(g.ds).map((h) => [h, patchedHandlerCount(source, h)]))
    if (!sameCounts(ds, g.ds)) problems.push(`${g.wrapper} 接上 treatTouchAsHover 的屬性:表 ${showCounts(g.ds)},實得 ${showCounts(ds)}(${g.why})—— 少了 = 那一處觸控又被 Radix 擋掉;多了 = 表過期`)
    const dist = g.perEvent ? readFileSync(join(radixDir, g.pkg.replace('@radix-ui/', ''), 'dist/index.mjs'), 'utf8') : ''
    for (const row of g.perEvent ?? []) {
      const handlers = [...new Set(row.forms.flatMap(Object.keys))]
      const radixReads = Object.fromEntries(handlers.map((h) => [h, radixReadsPerEvent(dist, row.radix, h, readImport)]))
      if (!row.forms.some((form) => sameCounts(radixReads, form))) problems.push(`${g.pkg} ${row.radix} 每顆事件讀 pointerType 的次數:表 ${row.forms.map(showCounts).join(' 或 ')},原始碼數出 ${showCounts(radixReads)} —— 升版後組法變了,重判 ${row.ds} 要補幾次,改表`)
      for (const handler of handlers) {
        const dsReads = dsReadsPerEvent(source, row.ds, handler)
        const otherForm = !radixReads[handler] && row.forms.some((form) => form[handler] === dsReads) // 裝著的這一版不讀、別種組法讀的:補了沒人用,准
        if (dsReads !== radixReads[handler] && !otherForm) problems.push(`${g.wrapper} ${row.ds} 的 ${handler} 每顆事件補 ${dsReads ?? '(找不到元件)'} 次,Radix ${row.radix} 讀 ${radixReads[handler]} 次 —— 少補 = 後面那層照樣略過觸控(子選單觸發項少補一次 = 只開子選單、不反白;內容少補 = 手指斜著滑進子選單時,路過別的項目就把它關掉);用 dropdown-menu.tsx 的 touchAsHover / touchAsHoverTwice`)
      }
    }
  }
  const real = touchHoverTable(treatTouchAsHover)
  if (real.length) problems.push(`lib/touch-hover.ts treatTouchAsHover 判定表答錯:${real.join(';')}`)
  if (problems.length) {
    console.error(`✗ 觸控也走滑過(BL-006):\n    - ${problems.join('\n    - ')}`)
    failures += 1
  } else {
    console.log(`✓ 觸控也走滑過:node_modules/@radix-ui ${pkgs.length} 個套件讀 pointerType 的地方都認得出,${RADIX_TOUCH_GATES.length} 個有略過觸控的套件在 DS 包裝處都接上(${RADIX_TOUCH_GATES.map((g) => `${g.pkg.replace('@radix-ui/react-', '')} ${showCounts(g.ds)}`).join(';')});每顆事件補的次數 = Radix 判的次數(${RADIX_TOUCH_GATES.flatMap((g) => (g.perEvent ?? []).map((r) => `${r.ds} ${r.forms.map((form) => Object.values(form).join('/')).join(' 或 ')}`)).join('、')});treatTouchAsHover 判定表 4 格全對、改前那一版錯在疊兩次`)
  }
}

const bundleOf = (contents, minify) => {
  const src = join(ROOT, 'packages/design-system/src')
  return build({
    stdin: { contents, resolveDir: src, loader: 'ts' }, bundle: true, write: false, metafile: true, minify, format: 'esm', jsx: 'automatic', packages: 'external', logLevel: 'silent',
    outfile: 'out.js', alias: { '@/design-system': src, '@/lib/utils': join(src, 'lib/utils.ts') },
  })
}

// (5) 只用名片或頭像的產品,不該把整個 Tooltip 一起帶進去(兩支共用小函式放在 tooltip.tsx 時多帶約 8 kB)
{
  const tooltipBytes = async (contents) => {
    const { metafile } = await bundleOf(contents, true)
    return Object.entries(Object.values(metafile.outputs)[0].inputs).find(([file]) => file.endsWith('components/Tooltip/tooltip.tsx'))?.[1].bytesInOutput ?? 0
  }
  const USERS = ["export { HoverCard, HoverCardTrigger, HoverCardContent } from './components/HoverCard/hover-card'", "export { Avatar } from './components/Avatar/avatar'"]
  if (!(await tooltipBytes(`${USERS[0]}\nexport { Tooltip, TooltipContent } from './components/Tooltip/tooltip'`))) {
    console.error('INSTRUMENT-FAIL 對照組:入口明明匯入了 tooltip.tsx,打包結果卻數不到它')
    process.exit(2)
  }
  const carried = []
  for (const entry of USERS) { const bytes = await tooltipBytes(entry); if (bytes) carried.push(`${entry} → 帶了 ${bytes} 位元組的 tooltip.tsx`) }
  if (carried.length) {
    console.error(`✗ 名片 / 頭像把整個 Tooltip 帶進打包結果(共用的小函式放 lib/,不要從 tooltip.tsx 匯入):\n    - ${carried.join('\n    - ')}`)
    failures += 1
  } else console.log('✓ 名片與頭像打包後不帶 Tooltip')
}

// (6) 沒有人讀的整頁監聽不進包:載入時就掛,打包工具要看得出「沒人讀就能拿掉」(函式回傳狀態、呼叫標 `@__PURE__`)
{
  const WATCHES = [['指標按著', 'installPointerPressTracking'], ['滑鼠位置', 'trackPointer']]
  const carriedBy = async (contents) => {
    const { outputFiles } = await bundleOf(contents, false)
    return WATCHES.filter(([, fn]) => outputFiles.some(({ text }) => new RegExp(`function ${fn}\\d*\\(`).test(text))).map(([name]) => name)
  }
  const USERS = ["export { Button } from './components/Button/button'", "export { Dialog, DialogContent } from './components/Dialog/dialog'"]
  const READERS = "export { pointerPressActive } from './lib/pointer-focus-guard'\nexport { appearedUnderPointer } from './lib/radix-open-guard'"
  if ((await carriedBy(`${USERS[0]}\n${READERS}`)).length !== WATCHES.length) {
    console.error('INSTRUMENT-FAIL 對照組:入口明明匯入了讀那兩組監聽的函式,打包結果卻數不到它們')
    process.exit(2)
  }
  const carried = []
  for (const entry of USERS) { const names = await carriedBy(entry); if (names.length) carried.push(`${entry} → 帶了 ${names.join('、')}`) }
  if (carried.length) {
    console.error(`✗ 按鈕 / 對話框把沒有人讀的整頁監聽帶進打包結果:\n    - ${carried.join('\n    - ')}`)
    failures += 1
  } else console.log('✓ 按鈕與對話框打包後不帶沒有人讀的整頁監聽')
}

if (failures) {
  console.error(`\n❌ hover-reveal gating 契約失敗 ${failures} 項 — 見上方檔案`)
  process.exit(1)
}
console.log(`Hover-revealed affordance gating PASS (${REGISTRY.length} registered)`)
