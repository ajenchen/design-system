---
component: Command
family: composite
variants: {}
sizes: {}
traits:
  - hasInteractiveStates
  - isInternal
benchmark:
  - cmdk (shadcn Command base): github.com/pacocoursey/cmdk([來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/command.tsx#L4))
---

# Command 設計原則

## 定位

Command 是**搜尋 + 鍵盤導覽的指令清單**——提供搜尋框、分組選項、鍵盤導覽、空狀態。多用於浮層選單內部（SelectMenu）或 Command Palette（Cmd+K）。

**實作基礎**：shadcn passthrough——基於 cmdk + Radix Dialog（Command Palette 模式;[來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/command.tsx#L4-L46)）。**視覺消費 DS 既有零件,不另寫一份**,改 MenuItem 會連動 Command:

- 搜尋列 = `CommandInput`(SelectMenu / CommandDialog / inline 三種形態共用同一個):高度 `--field-height-*` + 8px,字級 / placeholder / disabled token 與 Field 輸入控件相同;差別只有沒有外框、底部用分隔線收邊。
- 項目 = `CommandItem` 內包 `MenuItem`(圖示槽、名字 / 說明、尾端 `tag` / `endContent` / `shortcut`);分組標題 = `MenuItem header`;空狀態與載入列 = `MenuItem message`。
- 尺寸(sm / md / lg)由 Command 根的 `size` 一次給搜尋列、項目、群組標題、訊息列。
- 列的左右內距由根的 `gutter` 決定:不傳或 `'field'` = 對齊欄位的字(`--field-px`,裸選單與下拉);`'surface'` = 對齊浮層標題與內文(`--layout-space-loose`,清單放在有標題列的 Dialog / Popover 內文裡)。owner `../../patterns/element-anatomy/item-anatomy.spec.md`「Token: `--item-px`」。

**Command 自己唯一的長相 = 反白**(cmdk `data-selected`):滑鼠搬來的反白 = 滑過底色 `bg-neutral-hover`;鍵盤搬來的 = 畫框 `focus-ring-inset`(焦點走到別的東西上就收,見「A11y 預設」)、不上底色,滑鼠停留列的底色一起消失。它是臨時的游標、不是選中,永遠不用 `bg-neutral-selected`;與選中底色疊加照 item-anatomy「選中 × 互動疊加」。規則 owner = `ds-canonical/references/focus-canonical.md` 規則一「兩類元件」+ 規則二,user 原話住 `../Menu/menu-item.spec.md`「狀態」表「鍵盤焦點／游標」列;由 `CommandItem` 依反白來歷分流(`hooks/use-input-modality.ts` `useCursorMover`),消費者不各自手刻。

**搜尋字的前後空白與清空**:比對前去掉頭尾空白(cmdk 自己不去,「日本 」會找不到「日本」);搜尋字清空後清單回到原本的順序(cmdk 依分數直接搬 DOM、清空時不搬回去),只搬位置、列不重掛 —— 焦點停在列裡的鈕上就留在那一顆,列自己記住的事也還在。只管 cmdk 自己過濾的清單;`shouldFilter={false}` 的清單順序由 consumer 決定。實作 `command-search.tsx`

**分類**：Internal primitive——App **不從 root barrel front-door 直接 import** Command 家族;要 Command Palette 類 UX,經 per-component subpath `@qijenchen/design-system/components/Command` 取用 `CommandDialog`(自行包裝確認後使用,對齊 `../../../ds-canonical/rules/ui-development.md`「Root barrel front-door 排除」— internal ≠ 禁用)。

**Layout Family**：非上述 family — composite / multi-section（多區塊組合，自 own layout）。

外部對照連結、修前實測與逐次沿革 → `governance/archive/2026-12-23-spec-moved/command.md`。

## 何時用

- **SelectMenu 的底層**:Select / Combobox / PeoplePicker 與按鈕觸發的選值清單,有沒有搜尋框都是
- **Command Palette（Cmd+K）**：全局跨頁搜尋、快速動作入口,用 `CommandDialog`
- **浮層主體裡的一份可選清單**(Dialog / Sheet / Popover 的面板,有沒有搜尋框都可以;`../../patterns/overlay-surface/overlay-surface.spec.md`「預設:浮層的 body 是一份可選清單 → 走選單列」)

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 按鈕彈出、勾了 / 點了就生效、不需要搜尋的短選單（幾項算短 → `../SelectMenu/select-menu.spec.md`「何時開搜尋」）| `DropdownMenu` | DropdownMenu 是操作選單，不含搜尋。要按「套用」才生效的是面板,不算這一列(見「何時用」的「浮層主體裡的一份可選清單」) |
| 表單內的單選下拉 | `Select` | 它的清單就是 SelectMenu |
| 表單內的多選下拉 | `Combobox` | 同上 |
| 人員選擇 | `PeoplePicker` | 專用人員選擇器（內部會消費 Command）|

## 消費者

直接消費的只有 `SelectMenu`、AgentPanel 的對話歷史浮層,與範例(`../../stories-helpers/scene/status-filter-popover.tsx`、Dialog 與 Popover 的清單範例);Combobox 只借用 `applyListboxRelation`(寫讀屏關聯)。其他元件經 SelectMenu 或 `CommandDialog` 用到它。

## 與 DropdownMenu 的分界

按鈕彈出的清單用 DropdownMenu、SelectMenu 還是面板:`../Popover/popover.spec.md`「按鈕彈出的清單:選單、選單型清單、面板」。

## 與 SelectMenu 的分界

- **SelectMenu**：從一組值裡挑,由欄位或按鈕觸發、帶選中值回填(見 `../SelectMenu/select-menu.spec.md`「定位」)
- **獨立 Command Palette**（Cmd+K）：**不在欄位觸發**——透過全域快捷鍵開啟,用於跨頁面搜尋 / 快速動作入口,用 `CommandDialog`

## 禁止事項

- ❌ **按鈕彈出、勾了 / 點了就生效、不需要搜尋的短選單不用 Command**:改用 DropdownMenu;不彈出、直接攤在頁面或表單裡的幾個選項用 RadioGroup。要按「套用」才生效的面板不在此限(見「何時用」)
- ❌ **Command 不當 form input**:它是選值浮層而非輸入框——表單內選值用 Select / Combobox
- ❌ **搜尋列不得另寫一份樣式**:三種形態都用同一個 `CommandInput`,不是獨立規格(2026-09-08 撤回原「Command 搜尋框不是 Field Control,走自身尺寸規格」—— 那句就是兩份樣式漂移的許可證)
- ⚠️ **Inline 嵌頁面 = 次要用法,必須自帶邊框容器**(2026-06-12 原記 user 拍板放寬〔UD-J38〕,查無原話 —— 2026-12-19 改標 AI 推導,BL-269;原為全面禁止):主用法仍是浮層。允許 inline(cmdk README「Render this to show the command menu inline」),但**必須自己包有邊框的容器**(rounded + border),圓角照 `../../tokens/radius/radius.spec.md`(不浮起來的容器 = `rounded-md`)【AI 推導 2026-11-18】,且不可拿來替代 SelectMenu / Select([來源](https://github.com/pacocoursey/cmdk/blob/dd2250ed608443e8f32bafc5fa2d1d07a3746aa3/README.md#L88)、[來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/examples/command-demo.tsx#L23))

## A11y 預設

Consumer 保留 cmdk 原結構、使用 `<CommandInput>` / `<CommandList>` / `<CommandItem>` 即可,下面每一條都由本元件做好:

- **角色與名稱**:清單 `role="listbox"`,名稱預設「選項」(傳 `label` 覆寫;CommandList 上的 `aria-label` 會被 cmdk 靜默蓋掉)。搜尋框 `role="combobox"` + `aria-expanded` / `aria-controls` 指向清單;**它的讀屏名稱 = Command 根的 `label`**:`CommandDialog` 預設「搜尋指令」、SelectMenu 傳 `searchAriaLabel`、AgentPanel 歷史傳「歷史對話」。**inline `<Command>` 沒有預設**,沒傳 = 名稱空白,而且 axe 量不到。
- **沒有搜尋框的清單自己佔一站**(2026-12-22):清單放在 Dialog / Sheet / Popover 主體裡、沒有 `CommandInput` 時,`Tab` 停在清單,`↑` / `↓` 換列,`Enter` 或空白鍵選這一列(勾選清單 = 勾 / 取消),再按 `Tab` 離開到底部按鈕;浮層打開時焦點也落在清單(`../Dialog/dialog.spec.md`「開啟落點」)。
  - 出處:[APG Listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/)「When a single-select listbox receives focus」、「Down Arrow: Moves focus to the next option」;[Headless UI Listbox](https://headlessui.com/react/listbox)「when the listbox is open, the list of options receives focus and is automatically navigable via the keyboard」、「Enter or Space when listbox is open Selects the current item」;[Cloudscape `use-select.js`](https://unpkg.com/@cloudscape-design/components@3.0.1442/select/utils/use-select.js) 沒有搜尋框時打開就聚焦清單「`const activeRef = hasFilter ? filterRef : listbox.listRef`」。後兩家是下拉選單、不是放在對話框裡的清單,清單自己佔一站主要依據 APG。
  - 清單長到要捲也只佔這一站:外面的捲動區讓開(`../ScrollArea/scroll-area.spec.md`「鍵盤捲動」的 `{-1}`)。
  - 有搜尋框時焦點停在搜尋框,清單自己不佔一站;長到要捲時,外面的捲動區照預設佔一站(`../ScrollArea/scroll-area.spec.md`「鍵盤捲動」)。
  - 沒有一列 `↑` / `↓` 停得到時(空的、載入中、全部停用)也不佔,浮層打開時焦點照「開啟落點」往下找。全部停用但帶 `disabledReason` 的停得到,照樣佔一站,打開時焦點一樣不落在清單。
  - 搜尋框、選項、停用後來才換的,當下跟著改。
  - SelectMenu 的清單不算在內:它的 `Tab` 與空白鍵由觸發欄位那一套管(`../SelectMenu/select-menu.spec.md`「A11y 預設」)。
  - 機制 `command-row-roles.ts` `useListTabStop`;閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-open-landing-list、F-open-landing-no-option、F-list-stop-follows。
- **列上有操作鈕的清單是格狀清單**(2026-12-22 BL-790【AI 推導,畫面與鍵盤不變】):任何一列放了操作鈕(`endContent` 裡的改名 / 封存 / 靜音)→ 整份清單改成 `grid`、群組 `rowgroup`、每一列 `row`、列的內容一格 `gridcell`(字與鈕同一格),搜尋框 `aria-haspopup="grid"`;沒有操作鈕的清單照舊 `listbox` / `option`。
  - 理由:`option` 裡的東西讀屏當成一段字,鈕念不到、操作不到(W3C APG Listbox 逐字「To present a list of interactive elements, see the Grid Pattern」,<https://www.w3.org/WAI/ARIA/apg/patterns/listbox/>)。
  - 由 Command 根自動判,使用端不用傳;實作 `command-row-roles.ts`。
  - 勾選清單(`checkbox`)不換,所以**勾選清單的列不要放操作鈕**:`row` 沒有 `aria-checked`,換了就念不到勾選。
- **`aria-activedescendant` = 反白列的 id,由 Command 根寫**(規則與 W3C 出處住 `../SelectMenu/select-menu.spec.md`「A11y 預設」Focus 段):cmdk 自己的值開啟時是空的、要等第一次方向鍵才有,所以由根的 observer(`command.tsx` `useCommandRootObserver`)補寫到本 Command 的搜尋框與清單;清單 0 筆、沒有反白時移除。
  - 觸發欄位內的輸入框與清單在兩棵 DOM 樹,經 `onActiveOptionChange?: (active?: { id, listboxId }) => void` 取得反白列與清單的 id(卸載時回報 undefined),由 `applyListboxRelation` 同時寫 `aria-activedescendant` 與 `aria-controls`。
  - 讀反白只有一支 `getActiveOption(root)`;直接寫 DOM、不經 React state,反白每移一格不重繪整份清單。
- **指標按在清單上,不搬走 combobox 的 DOM 焦點**(2026-09-30 user 同意「滑鼠點選項 = 按 `Enter`,焦點不離開搜尋框」,原話「其他部分我覺得”可以”」;其他位置是 AI 推導):不擋的話,瀏覽器會把焦點交給清單,之後打的字全部丟掉。看此刻誰握著焦點:

  | DOM 焦點在 | 按選項、群組標題、訊息列、捲軸 | 按容器裡的按鈕或連結(改名、刪除、全選)|
  |---|---|---|
  | 本 Command 裡的搜尋框(浮層內搜尋框、`CommandDialog`、inline)| 焦點不動 | 照原生拿焦點:按鈕與搜尋框在同一個 Tab 序上 |
  | 外面的 combobox(觸發欄位內的搜尋框)| 焦點不動 | 焦點也不動,click 照常動作 |
  | 都不是(不可打字的下拉、Popover / Dialog 裡的純清單)| 照原生:焦點落到 `[cmdk-list]`,方向鍵照常 | 照原生 |

  只動左鍵的 mousedown,鍵盤、Tab 停靠點、捲軸拖曳都不受影響;觸控點一下也一樣,焦點留在搜尋框、手機鍵盤不收起。名片浮層不算按在清單上。實作 `command.tsx` `keepComboboxFocusOnPointerPress`,判準共用 `../../lib/pointer-press.ts` `keepFocusOnPointerPress` / `isOwnPointerTarget`;SelectMenu 選完之後與按清單以外的地方,兩張表住 `../SelectMenu/select-menu.spec.md`「A11y 預設」。
- **收起後焦點回觸發點,指標挑選不畫鍵盤框**(2026-09-30,AI 推導:上一條的直接後果):焦點原本在搜尋框(文字輸入永遠帶 `:focus-visible`),程式把焦點移回觸發點時,瀏覽器會讓觸發點也帶框。
  - 最近一次輸入是按在浮層裡或觸發點上的指標 → 還焦點時帶 `focusVisible: false`。
  - 鍵盤收起(`Enter` / `Esc`)與按在外面收起 → 照 Radix 原樣。
  - 焦點已被別的東西接走(列上的改名鈕開了對話框)→ 不搶。
  - 包著 Command 的浮層把 `../../lib/overlay-focus-return.ts` `returnFocusToOpener(event, opener, options)` 接到 `onCloseAutoFocus`(全 DS「浮層關閉後焦點還給開啟者」唯一一支)。
  - 已知限制:`focusVisible` 選項 Chrome / Edge 145、Firefox 104、Safari 18.4 起支援,更舊的引擎忽略它 → 觸發點畫上鍵盤框,操作不受影響。
- **`CommandDialog` 關閉後焦點還給開啟它的元素**:這是 `DialogContent` 的預設(`../Dialog/dialog.spec.md`「Focus return」),本元件不另做。沒有 `DialogTrigger` 時,開面板的按鈕自己宣告 `aria-haspopup="dialog"` + `aria-expanded`(見本元件「全域指令面板」story)。
- **鍵盤導覽**:cmdk 提供 ↑ / ↓ 移動反白、Enter 選取(另支援 Home / End、Ctrl+n/p/j/k)。輸入法組字中的按鍵不選、不走列上按鈕的鍵盤路(`../../lib/ime-composition.ts` `isImeComposing`)。Esc 只有 `CommandDialog` 會關(由 Radix Dialog 提供);inline `<Command>` 按 Esc 無反應。
- **空狀態**:`<CommandEmpty>` 放在 `<CommandList>` 外面,帶 `role="presentation"`:axe `aria-required-children` 不允許 listbox 內有非 option 子元素。
- **勾選列(`<CommandItem checkbox>`)的勾選狀態由 option 自己宣告 `aria-checked`**(BL-162),`checked="indeterminate"` = `mixed`:內層勾選框是純視覺、`aria-hidden`,cmdk 寫在 option 上的 `aria-selected` 跟的是反白、不是勾選。依 W3C APG Listbox(<https://www.w3.org/WAI/ARIA/apg/patterns/listbox/>)逐字「Some design systems use aria-selected for single-select widgets and aria-checked for multi-select widgets.」**已知殘留**:cmdk 的 `aria-selected` 本元件蓋不掉,勾選清單裡反白那一列仍同時帶 `aria-selected="true"`。量測:`scripts/gates/browser/overlay-story-contract-invariant.mjs` R27。
- **列裡可聚焦的東西 = 不在 Tab 路上,`→` 才進得去**(規則與 user 原話住 `../../../ds-canonical/references/keyboard-model-canonical.md`「列上有小按鈕的一串」)。今天的消費者:AgentPanel 歷史列的改名 / 刪除、SelectMenu 人員選項的名片頭像(PeoplePicker)。本元件的按鍵表(焦點停在搜尋框、沒有搜尋框時停在清單 = home;反白列 = 這一項):

  | 鍵 | 焦點在 home(反白在某一列) | 焦點在反白列裡的東西上 |
  |---|---|---|
  | `→` | 進反白列的第一個可聚焦東西;搜尋框只在插入點已在字尾時才進(AI 推導:搜尋框的 `→` 仍要能移插入點);該列沒有東西就照舊 | 下一個;最後一個停住 |
  | `←` | 照舊(搜尋框移插入點) | 上一個;第一個 → 回 home |
  | `↑` `↓` `Home` `End` | cmdk 照舊移反白 | 回 home,cmdk 照常移反白 |
  | `Tab` / `Shift+Tab` | 照舊 | 回 home 再往下 / 往上走一站 = 一下離開這一串 |
  | `Enter` / `Space` | `Enter` 選反白列;`Space` 在搜尋框是打字(不可打字的清單見 `../SelectMenu/select-menu.spec.md`「A11y 預設」) | 屬於那個東西(按鈕照常啟動),**不**選這一列 |

  焦點在列以外、同一個面板裡的按鈕或連結上(例:選單底部的「全選」「新增來源」)時,`Enter` 也是按那一顆,不選反白列(2026-12-22);按 `↑` `↓` `Home` `End` 是搬反白,焦點跟著回 home,接著按 `Enter` 選的就是反白列【AI 推導】。

  **反白列的鍵盤框只在「在這裡按 `Enter` 會選到這一列」時畫**(0.1.0-beta.170;核對時發現打開選單按 `Tab` 到底部按鈕,畫面上同時兩個框;使用者 2027-01-02 說「有bug就修一修」;怎麼分是 AI 推導):焦點在搜尋框、清單、清單捲動區、觸發欄位內的搜尋框 → 畫;走到底部按鈕、欄位裡的「移除」×、列裡的東西、清單外面 → 框讓給那個東西(一個指示器,`focus-canonical.md`),焦點離開頁面也收;強制高對比同一條。讓出時不補滑過底色,選中底色照舊;反白停在原處,焦點回來框就回來。
  依據:React Aria「we only show the focus ring on the virtually focused collection when are actually interacting with the Autocomplete」(<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/autocomplete/useAutocomplete.ts#L495-L509>);Primer 的搜尋框一失焦就清掉那一列的標示、回來再標(<https://github.com/primer/behaviors/blob/34459f446f1389d29697bdd7bb76fdb44ab1b56b/src/focus-zone.ts#L826-L844>);VS Code 清單失焦時,那一列的外框與底色預設都是空的(<https://github.com/microsoft/vscode/blob/2ec783d855253a817b5787fb48bc6c3d8d31c0c5/src/vs/platform/theme/common/colors/listColors.ts#L57-L63>)。

  列裡的輸入框保留自己的方向鍵、`Home` / `End`、`Enter` 與打字(不搬反白、不選這一列),插入點在字尾按 `→` 才走到後面那一個。`Esc` 不規定、照舊交給外殼。實作 `command-row-keys.ts` `routeCommandRowKeys` + `command-row-roles.ts` `syncCommandRows`;判定與 Sidebar / TreeView / FileUpload 同一份 `../../lib/roving-list-keyboard.ts` `resolveRovingKey`,消費者不另寫。
- **分隔線**:群組之間的線由 `<CommandGroup>` 自己畫(前面還有另一個看得見的群組才畫上邊線),consumer **不手插** `<CommandSeparator>` —— cmdk 在搜尋字非空時不渲它,手插版會讓搜尋時可見群組之間沒線。`<CommandSeparator>` 只留給非群組內容之間的純視覺分線,固定 `role="presentation"`。

## 邊界案例

- **Disabled item**(`<CommandItem disabled>`):視覺繼承 MenuItem(`text-fg-disabled`)、`aria-disabled=true`、Enter 不觸發 onSelect。能不能停到,看有沒有原因:
  - **沒有原因的**:↑ / ↓ 直接跳到下一個可選項。反白停著的那一項後來才變成停用(別人先選走了、名額滿了)→ 反白留在原處,↑ / ↓ 從那裡往上、往下找【AI 推導】;修前(cmdk 1.1.1 原樣)↓ 跳回第一項、↑ 沒有反應。機械 `scripts/gates/browser/command-highlight-gone-invariant.mjs`。
  - **帶 `disabledReason` 的**(BL-003;與 DropdownMenu 同一套,`../DropdownMenu/dropdown-menu.spec.md`「邊界案例」停用項的原因):↑ / ↓ / Home / End 停得到、Enter 不選;游標停到(鍵盤)立即、滑過照 Tooltip 延遲,原因出在選項右側、不蓋其他選項。滑過不移游標、不畫底色,禁止符號游標;第一下 Esc 只收 Tooltip。讀屏靠選項上固定的 `aria-describedby`,consumer 自己傳的與原因的 id 合併、不互相蓋掉。
  - 游標自動放回第一項時不落在停用項上。實作 `command-disabled-reason.tsx`;機械 `scripts/gates/browser/disabled-reason-invariant.mjs` CMD-A。
- **滑鼠移到停用項上:清掉反白**(0.1.0-beta.168,BL-134):指標從可選項移到停用項(沒有原因的、帶 `disabledReason` 的都算)→ **沒有任何一項反白**:上一項的滑過底色消失、搜尋框與清單(以及觸發欄位內的搜尋框)的 `aria-activedescendant` 移除,這時 `Enter` 不選任何一項;接著 ↓ / Home 從第一項、↑ / End 從最後一項開始(帶原因的停用項照樣停得到),打字照「保持一列反白」放回第一項,指標移回可選項就跟到那一項。停用項本身照上一條:滑過不移游標、不畫底色。與 DropdownMenu 一致 —— Radix 的停用項收到 pointermove 就收回反白(本 repo @radix-ui/react-menu 2.2.4 `dist/index.mjs:488-497` `if (disabled) contentContext.onItemLeave(event)`,`:278-283` 焦點回選單本身、目前項清空;沒有反白時 ↑ / End / PageDown 到最後一項、↓ / Home / PageUp 到第一項,`:38-39`、`:354-359`)。修前(cmdk 原樣)反白留在上一項:cmdk 只在可選項上掛 `onPointerMove`(cmdk 1.1.1 `dist/index.mjs` `onPointerMove:A||…?void 0:S`),實測 SelectMenu「選項狀態」滑過「測試環境」再移到停用的「正式環境」,`Enter` 選到指標早已離開的「測試環境」(2026-12-19)。**範圍**:只認停用項;群組標題、列與列之間的空隙、離開清單不清(Radix 連那些地方也清;本條只收 BL-134 的停用項)。實作:`command-pointer-release.ts`(Command 根的 `onPointerMoveCapture` 與 ↑ 鍵經它)——Command 根的 `onPointerMoveCapture`(有原因的停用項看事件目標;沒有原因的停用項 `pointer-events-none`,指標底下是群組 / 清單,用座標找;只認座標真的變了的移動,`../../hooks/use-input-modality.ts` `isRealPointerMove`)→ 清掉 cmdk 的 `value`(非受控傳一次 `value=""`、受控交給 consumer 的 `onValueChange("")`);沒有反白時 ↑ 代發 cmdk 自己的 `End`(cmdk 的 ↑ 在沒有反白時不動)。機械 `scripts/gates/browser/virtual-cursor-modality-invariant.mjs` (I)(SelectMenu 選項狀態、Command 測試範例「滑到停用項」的兩種停用項;DropdownMenu 兩則對照組;`--selftest` 擋下停用項上的 pointermove 必紅)。整塊藏起再打開(React `Activity`、重新載入時換成載入中)仍然沒有反白,清單停在原處,也不多回報一次;藏著時外面給了新的值就照那個值【AI 推導】。cmdk 1.1.1 再打開時會自己選回第一項、捲到它、回報出去,這一次不算;機械 `scripts/gates/browser/hidden-return-invariant.mjs` `command-cleared`。
- **Group heading 不可選中**:heading 是 `aria-hidden` 裝飾 div(group container `role="presentation"`),不參與導覽與選取;SR 經 items wrapper `role="group"` + `aria-labelledby` 取得群組語意。
- **選項直接放在清單裡,或放在群組裡**(0.1.0-beta.170):`<CommandItem>` 放在 `<CommandList>` 或 `<CommandGroup>` 裡;不在群組裡的選項外面不多包一層(`<div>` 等)。cmdk 搜尋時把每個選項搬到群組或清單的最後,多包的那一層兩邊都不認得,使用者一打字、選項一更新就丟錯,整塊畫面不見(cmdk 1.1.1 `dist/index.mjs` `sort()`)。開發時會提醒,算寫錯、不能認領(代號 `command/option-wrapped-outside-group`)。`shouldFilter={false}` 的清單不排序,不受影響。
- **Empty 後持續打字**:cmdk 每個 keystroke 重新過濾(`filtered.count` 驅動),`<CommandEmpty>` 持續顯示直到有 match;input 不鎖、不清空。
- **有可選項時保持一列反白**(2026-09-30):沒有反白時 `Enter` 沒有東西可選,所以清單換一批結果而還有可選項時,Command 根放回第一項(只有反白的那一項被拿掉 → 下一條的最後一點)(`moveCursorToFirstOption`;這一下不算使用者按了鍵盤,不畫鍵盤框)。**例外**:上一條「滑鼠移到停用項上:清掉反白」清掉的反白不補,直到反白真的回來(方向鍵、指標移回可選項,由 cmdk 自己選那一項)或搜尋字變了;按 `Enter`、`←` 這些不搬反白也不換字的鍵不算(0.1.0-beta.169,`command-pointer-release.ts` `releasedRef`)。修前按過任何一鍵就算:之後清單一有變動(捲軸收掉、捲動時掛上新的列)就補目前掛著的第一列,只畫看得到的列時它不是第一項、還可能在畫面外,再按一次 `Enter` 就選到它。
- **清單換了內容,反白與捲動跟著走**(0.1.0-beta.168,BL-1450)【AI 推導】:本機篩選與遠端搜尋、搜尋框在浮層內與在觸發欄位,同一條、同一份程式(`command.tsx` `followListContent`)。
  - 打字之後使用者還沒動手 → 反白第一個符合項,清單在最上面;遠端的結果晚一步到、分幾次到也一樣。理由:`Enter` 選的是反白的那一項,cmdk 1.1.1 只在搜尋字變的那一下選第一項,晚到的結果它不管,反白會停在舊的那一項、落在畫面外。
  - 其他時候(挑一項後關鍵字自動清空、資料自己更新、欄位長高讓清單變矮)→ 反白的那一項原本看得到,之後也整列看得到,清單只捲剛好缺的量。
  - 使用者自己捲走的不拉回來,`virtualScroll` 捲動時掛上、卸下列也不算換內容:使用者捲到哪就停在哪。
  - **反白的那一項被拿掉**(點一項它就從清單移走、別人刪了它)而第一項還是同一個值 → 看最後用什麼搬反白(BL-1463)。滑鼠、手指:清單停在原處,反白接到同一個位置往下第一個能選的(下面沒有了 = 最後一項),同一點連著點就依序選到接連的幾項。鍵盤:反白第一項、清單回到最上面。修前(cmdk 1.1.1 原樣)反白回第一項、清單有時停在原處有時跳回頂:`Enter` 選到看不見的那一項,連點時第三下點到別人。
- **Loading**:Command 本身不管載入,由 consumer 在 `<CommandEmpty>` 裡放 `<CommandLoading label="載入選項中" />`,只在清單裡沒有任何可顯示的選項時看得到;搜尋列仍可打字、不轉圈【AI 推導,BL-269】。長相與理由住 `../SelectMenu/select-menu.spec.md`「Loading」。
- **Empty(no results)**:過濾後 0 筆時 `<CommandEmpty>` 出現,字串 children 自動包成一列訊息;長相、高度、取捨住 `../SelectMenu/select-menu.spec.md`「Empty state」。0 筆的讀屏播報由 Command 根自動渲一份 `CommandEmptyStatus`,消費端不再另放(放了會播兩次)。
- **清單捲動上限(半列原則)**(2026-11-24 前叫「清單捲動上限 300px」):內容超過上限就在清單內部捲動,**上限讓最後一列切在半列** —— 一眼看得出下面還有、要捲,也不會為了幾 px 出一條捲軸。
  - 一次看幾列固定,像素跟密度與尺寸走:公式 = 群組上內距 + N 列 + 半列。單行列 N = 9(md 312px、sm 274、lg 350;寬鬆密度 md 350),帶說明的兩行列 N = 5(md 280.8px)。N 取標準密度、md 尺寸時最接近 300px 的那個【AI 推導 2026-11-24】。
  - 公式、N 與列高的唯一住處 `../../tokens/elevation/overlay-geometry.ts`(`halfRowCap` / `OVERLAY_LIST_ROWS` / `OVERLAY_LIST_MAX_HEIGHT`),不開 token(只有清單在讀,`../../tokens/token-system.spec.md` 判斷流程第 0 題)。`CommandList` 預設取單行列,SelectMenu 的選項帶 `description` 時傳兩行列。
  - **可調**:`CommandList` / `SelectMenu` / `Select` / `Combobox` / `PeoplePicker` 都收 `maxHeight`(數字 px 或字串),取代預設上限(可比預設高或矮);實際上限 = `capHeight(可用高, maxHeight)`,傳再大也不超出可用高 —— 與 `DropdownMenuContent` 的 `maxHeight` 同一個參數、同一條公式(`../../tokens/elevation/elevation.spec.md`「浮層高度上限」)。
  - 依據:user「這個最大高度本來就是可以讓消費者調整的對吧？那我們預設的最大高度就是取一個我們覺得最適合的吧？」(總帳 C9);半列原則 = Carbon 下拉清單展開高 5.5 列(<https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/styles/scss/components/list-box/_list-box.scss>)。
  - 切點會偏離半列的情況:有群組標題、或同一張清單混著單行與兩行列。
  - **`CommandDialog` 的外框固定高**(0.1.0-beta.168;user 2026-12-24 逐字「指令面板也改成固定高度,可以嗎?可以」,前半是 AI 擬的題目):高 = 搜尋列 + 本條的清單上限(`maxHeight` 調過就跟著調過的走),視窗放不下時停在 Dialog 的上限(`../Dialog/dialog.spec.md`「最大高度(上限)」)。打字、0 筆、載入中外框與搜尋列都不動,項目不到上限時下方留白;`CommandEmpty` 放的內容比外框高時,那一塊自己捲;理由是同一份規格的「高度軸」。實作 `command-dialog-height.ts`。
- **Dark mode / density**:全數經 MenuItem / CommandInput 的 token 連動。

## 常見誤解

- 「Command 搜尋框可以自己定尺寸」— 不行:高度 / 字級 / placeholder 都吃 Field token。
  **搜尋列不畫外框、只有底部分隔線 = 定案**(user 2026-09-09 回答:跟世界級的設計一樣就維持現狀;對照 shadcn `CommandInput` 外層只有 `border-b`:https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/command.tsx#L69-L70);先前「他應該要長得跟我們的input 一模一樣吧?」(登記簿 B18)指的是尺寸、字級、提示文字、停用態同一套 token,不含外框。
- 「cmdk `data-selected` = 持續選中態」— 它是游標,不是選中(長相見「定位」)。

## 為何無 Inspector / ColorMatrix / SizeMatrix / StateBehavior

Command 是 **internal primitive**,視覺**結構上**消費 MenuItem 與 CommandInput,自己沒有色彩、尺寸、狀態的決策,也沒有自己的決策性 prop:該讓消費者看的是 **SelectMenu**(公開消費入口)與 MenuItem 的設計規格頁。本元件只保留 `Overview`(CommandInput / CommandList / CommandGroup / CommandItem / CommandEmpty 的 API)。

## 結構與分層

本 DS 自己的決定(不是逐家外部對照):

- **單欄 + 分組,不做多欄預覽**:一條可由上往下掃讀、可用方向鍵逐項走的清單,適合嵌在產品裡;多欄 + 全螢幕模糊適合系統層級的啟動器,會打斷手上的工作。
- **搜尋列固定在頂端、一直看得見**:告訴使用者這裡是先打字、再從結果裡選;只有單一搜尋語意,不做前綴切換模式。
- **Cmd+K(Mac)/ Ctrl+K(Windows)觸發**:不與作業系統的啟動器綁定,跨平台同一個語意。只做檔案導覽、或全系統的啟動快捷鍵,不屬於本元件。

### Primitive vs Consumer 分層

app 不直接用 Command:搜尋 + 浮層 + 選值一次封裝進 **SelectMenu** 與 **`CommandDialog`**,不讓每個 consumer 各自拼出不同版本的搜尋浮層(例外:inline 嵌頁面,見「禁止事項」;浮層主體裡的可選清單,見「何時用」)。都不夠用時,回 DS 開新的包裝,不繞過這一層。

## 相關

- `../SelectMenu/select-menu.spec.md` — 主要消費者（Select / Combobox / PeoplePicker 與按鈕觸發的選值清單）
- `../DropdownMenu/dropdown-menu.spec.md` — 不需搜尋的操作選單
- `../Dialog/dialog.spec.md` — Command Palette 的浮層容器(`CommandDialog` 內部 wrap Radix Dialog)
- cmdk library — 底層搜尋與鍵盤導覽實作

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `agent-panel.spec.md`
- `select-menu.spec.md`
