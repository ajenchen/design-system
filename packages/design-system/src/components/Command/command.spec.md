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

**實作基礎**：shadcn passthrough——基於 cmdk + Radix Dialog（Command Palette 模式）。**視覺結構消費 DS primitive,不另寫一份**(2026-09-08 user 指出 Command 每一則 story 都跟 SelectMenu 不是同一套樣式之後改):搜尋列 = `CommandInput`(SelectMenu / CommandDialog / inline 三種形態共用同一個;高度 `--field-height-*` + 8px、字級 / placeholder / disabled token 與 Field 輸入控件相同,差別只有沒有外框、底部用分隔線收邊);項目 = `CommandItem` 內包 `MenuItem`(item-anatomy SSOT:icon 槽、label / description、尾端 tag / endContent / shortcut,跟 SelectMenu 包 option 的結構相同);分組標題 = `MenuItem header`。改 MenuItem 會連動 Command([來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/command.tsx#L4-L46))。

**搜尋字的前後空白與清空**:比對前去掉頭尾空白(cmdk 自己不去,「日本 」會找不到「日本」);搜尋字清空後清單回到原本的順序(cmdk 依分數直接搬 DOM、清空時不搬回去)。只管 cmdk 自己過濾的清單;`shouldFilter={false}` 的清單順序由 consumer 決定。實作 `command-search.tsx`

**分類**：Internal primitive——由 SelectMenu 消費（Select / Combobox / PeoplePicker 透過 SelectMenu 使用）。App **不從 root barrel front-door 直接 import** Command 家族;若要 Command Palette 類 UX,經 per-component subpath `@qijenchen/design-system/components/Command` 取用 `CommandDialog`(自行包裝確認後使用,對齊 `../../../ds-canonical/rules/ui-development.md`「Root barrel front-door 排除」— internal ≠ 禁用;cmdk + Radix Dialog 包裝,showcase「CommandPalette」story 消費)。

**Layout Family**：非上述 family — composite / multi-section（多區塊組合，自 own layout）。

---

## 何時用

- **SelectMenu 內部搜尋**：Select / Combobox / PeoplePicker 的 searchable 模式底層
- **Command Palette（Cmd+K）**：全局跨頁搜尋、快速動作入口
- **需要搜尋過濾 + 鍵盤導覽的選項清單**

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 不需要搜尋的短選項清單（幾項算短 → `../SelectMenu/select-menu.spec.md`「何時開搜尋」）| `DropdownMenu` | DropdownMenu 是操作選單，不含搜尋 |
| 表單內的單選下拉 | `Select` | 桌機的清單就是 SelectMenu |
| 表單內的多選下拉 | `Combobox` | 同上 |
| 人員選擇 | `PeoplePicker` | 專用人員選擇器（內部會消費 Command）|

---

## 消費者

Command 通常由 `SelectMenu` 或自訂 Command Palette 元件消費——直接使用 Command 很少見，除非建立全新的搜尋清單 UI。

---

## 與 DropdownMenu 的分界

按鈕彈出的清單用 DropdownMenu、SelectMenu 還是面板:`../Popover/popover.spec.md`「按鈕彈出的清單:選單、選單型清單、面板」。

## 與 SelectMenu 的分界

- **SelectMenu**：Select / Combobox / PeoplePicker 的 searchable 浮層（由 Field 觸發、帶選中值回填）,以及按鈕觸發的選值清單(見 `../SelectMenu/select-menu.spec.md`「定位」)
- **獨立 Command Palette**（Cmd+K）：也用 Command 但**不在 Field 觸發**——透過全域快捷鍵開啟,用於跨頁面搜尋 / 快速動作入口

兩者底層都消費 Command。Field 場景用 SelectMenu（已處理 input binding）；非 Field 場景(Cmd+K)用 `CommandDialog`(經 subpath `@qijenchen/design-system/components/Command` 取用,cmdk + Radix Dialog 包裝)。

---

## 禁止事項

- ❌ **不在不需要搜尋的短選單用 Command**（門檻同上）：多此一舉增加認知負擔,改用 DropdownMenu 或 RadioGroup
- ❌ **Command 不當 form input**：它是選值浮層而非輸入框——表單內選值請用 Select / Combobox,它們的浮層已經是 SelectMenu
- ❌ **搜尋列不得另寫一份樣式**:CommandDialog、SelectMenu、inline 三種形態都用同一個 `CommandInput`;它的高度吃 Field 的 `--field-height-*` token(+8px 內距)、字級與 placeholder 同 Field 控件,不是獨立規格。(2026-09-08 撤回原「Command 搜尋框不是 Field Control,走自身尺寸規格」—— 那句就是兩份樣式漂移的許可證)
- ⚠️ **Inline 嵌頁面 = 次要用法,必須自帶邊框容器**(2026-06-12 原記 user 拍板放寬〔UD-J38〕,查無原話 —— 2026-12-19 改標 AI 推導,BL-269;原為全面禁止):主用法仍是浮層(SelectMenu 內部 / CommandDialog Cmd+K)——實際產品幾乎都走浮層形態。Inline 嵌頁面是原廠 documented 用法(cmdk README「Render this to show the command menu inline」;shadcn 預設範例即 inline 且包 `rounded-lg border shadow-md`),允許但**必須自己包有邊框的容器**(rounded + border,對齊 shadcn 同款),圓角值照 `../../tokens/radius/radius.spec.md`(不浮起來的容器 = `rounded-md`)【AI 推導 2026-11-18】,且不可拿來替代 SelectMenu / Select(表單選值仍走它們)([來源](https://github.com/pacocoursey/cmdk/blob/dd2250ed608443e8f32bafc5fa2d1d07a3746aa3/README.md#L88)、[來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/examples/command-demo.tsx#L23))

---

## A11y 預設

cmdk 自動處理(`aria-activedescendant`、指標、收起還焦點三條由本元件補上,見下方 2026-09-30 項目)：

- **List 語意**：`role="listbox"`;`aria-activedescendant` 見下一條
- **沒有搜尋框的清單自己佔一站**(2026-12-22【AI 推導:`../../patterns/overlay-surface/overlay-surface.spec.md`「預設:浮層的 body 是一份可選清單 → 走選單列」的「容器必須提供鍵盤與 listbox 結構」,與 `../../../ds-canonical/references/keyboard-model-canonical.md`「不能打字的選項清單」】):清單放在 Dialog / Sheet / Popover 主體裡、沒有 `CommandInput` 時,`Tab` 停在清單,`↑` / `↓` 換列,`Enter` 或空白鍵選這一列(勾選清單 = 勾 / 取消),再按 `Tab` 離開到底部按鈕;浮層打開時焦點也落在清單(`../Dialog/dialog.spec.md`「開啟落點」)。有搜尋框時焦點停在搜尋框,清單不另佔一站。SelectMenu 的清單不算在內(它的 `Tab` 與空白鍵由觸發欄位那一套管,`../SelectMenu/select-menu.spec.md`「A11y 預設」)。機制 `command-row-roles.ts` `useListTabStop`:cmdk 把清單的 `tabindex` 寫死 -1,修前這種清單用鍵盤完全到不了(焦點落在底部按鈕、`Tab` 只在按鈕之間繞)。閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-open-landing-list
- **列上有操作鈕的清單是格狀清單**(2026-12-22 BL-790【AI 推導,畫面與鍵盤不變】):任何一列放了操作鈕(`endContent` 裡的改名 / 封存 / 靜音)→ 整份清單改成 `grid`、群組 `rowgroup`、每一列 `row`、列的內容一格 `gridcell`(字與鈕同一格),搜尋框 `aria-haspopup="grid"`;沒有操作鈕的清單照舊 `listbox` / `option`。理由:`option` 裡的東西讀屏當成一段字,鈕念不到、操作不到。世界級:W3C APG Listbox 逐字「does not provide an accessible way to present a list of interactive elements」「To present a list of interactive elements, see the Grid Pattern」(<https://www.w3.org/WAI/ARIA/apg/patterns/listbox/>),combobox 可以彈出 grid(<https://www.w3.org/WAI/ARIA/apg/patterns/combobox/>);React Aria GridList 一列 `row` + 一格 `gridcell`(<https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/gridlist/useGridListItem.ts>);Fluent 2 List 列上有第二個操作時(`navigationMode="composite"`)用 `grid`(<https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-list/library/src/utils/calculateListRole.ts>)。由 Command 根自動判,使用端不用傳;實作 `command-row-roles.ts`。勾選清單(`checkbox`)不換:`row` 沒有 `aria-checked`,而且勾選清單的列上只有名片頭像、沒有操作鈕 —— 勾選清單的列不要放操作鈕
- **實作 —— `aria-activedescendant` = 反白列的 id,由 Command 根寫**(2026-09-30):cmdk 自己綁在搜尋框與清單上的值(`selectedItemId`,<https://github.com/dip/cmdk/blob/dd2250ed608443e8f32bafc5fa2d1d07a3746aa3/cmdk/src/index.tsx#L251-L254>)開啟時是空的、要等第一次方向鍵才有值(實測:開啟即讀為 null,同時已有一列 `data-selected`)。Command 根的 observer(`command.tsx` `useCommandRootObserver`)讀 `[cmdk-item][data-selected="true"]` 的 id,用唯一寫法 `applyActiveDescendant` 寫上本 Command 的 `[cmdk-input]` 與 `[cmdk-list]`(cmdk 重繪蓋回自己的值時再改回);清單 0 筆、沒有反白時移除。**觸發欄位內握著焦點的輸入框**(清單在浮層 portal 裡、兩棵 DOM 子樹)經 `onActiveOptionChange?: (active?: { id, listboxId }) => void` 取得同一個 id 與清單(`[cmdk-list]`)的 id(卸載時回報 undefined),SelectMenu 轉發給 Select / Combobox 的 `useActiveDescendant(inputRef)`,由唯一寫法 `applyListboxRelation` 同時寫 `aria-activedescendant` 與 `aria-controls`(ARIA 1.2 的 `aria-activedescendant` 條目把 textbox 的 `aria-controls` 綁到包住那個選項的元素,<https://www.w3.org/TR/wai-aria-1.2/#aria-activedescendant>;2026-09-30 初版只寫前者)。讀反白也只有一支 `getActiveOption(root)`(列上按鈕的鍵盤路、SelectMenu 的 Tab / 空白鍵選定同讀這支)。直接寫 DOM、不經 React state:反白每移一格不重繪整份清單(MUI 同做法,<https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/useAutocomplete/useAutocomplete.js#L375-L388>)。規則與 W3C 出處住 `../SelectMenu/select-menu.spec.md`「A11y 預設」Focus 段。
- **指標按在清單上,不搬走 combobox 的 DOM 焦點**(2026-09-30 user 同意的範圍是「滑鼠點選項 = 按 `Enter`,焦點不離開搜尋框」,原話「其他部分我覺得”可以”」;延伸到清單裡其他不是控件的位置與清單型浮層裡的按鈕屬 AI 推導,依 rc-select 整份清單擋 mousedown(<https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/OptionList.tsx#L79-L81>)、MUI 清單「Prevent blur」(<https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/useAutocomplete/useAutocomplete.js#L1472-L1479>)的做法,「選完之後」「按清單以外的地方」兩張表住 `../SelectMenu/select-menu.spec.md`「A11y 預設」Focus 段,本條只寫本元件怎麼做):cmdk 的選項只有 `onPointerMove` / `onClick`、沒有擋 mousedown(<https://github.com/dip/cmdk/blob/dd2250ed608443e8f32bafc5fa2d1d07a3746aa3/cmdk/src/index.tsx#L706-L718>),按下去瀏覽器把焦點交給最近的可聚焦祖先(`[cmdk-list]` / `[cmdk-root]` 都是 `tabIndex=-1`,人員選項的名片頭像也是),之後打的字全部丟掉。Command 根的 `onMouseDown`(`command.tsx` `keepComboboxFocusOnPointerPress`;consumer 的 `onMouseDown` 先跑、擋了預設就不接)只在**此刻握著 DOM 焦點的是控制這份清單的 combobox**(焦點在 `role="combobox"` 上或它裡面的輸入框,它的 `aria-controls` 指到本 Command 或包住本 Command 的浮層)時插手,其餘條件(左鍵、按在本 Command 的 DOM 裡 —— React 事件會穿過 portal 冒泡,名片浮層不算、不是文字輸入)住在共用判準 `../../lib/pointer-press.ts` `keepFocusOnPointerPress`。**握著焦點的東西住在哪,決定容器裡的按鈕怎麼算**:住在本 Command 裡(浮層內搜尋框、`CommandDialog`、inline 的 `[cmdk-input]` = 對話框型,按鈕與搜尋框在同一個 Tab 序上)→ 容器裡自有行為的東西(列上的改名 / 刪除鈕、全選鈕、連結)照原生拿焦點,判準與 Field 外框同一份 `isOwnPointerTarget`;住在外面(觸發欄位內的搜尋框 = 清單型:DOM 焦點的主人是欄位內的搜尋框、清單靠它的 `aria-activedescendant`;浮層裡的全選鈕雖是可 Tab 的按鈕,但只有觸發欄位是頁面最後一格時 Tab 才會照 DOM 順序走進來,2026-09-30 實測)→ 連按鈕(全選)也不搬焦點,click 照常動作。一處涵蓋選項、群組標題、訊息列、搜尋列的放大鏡與捲軸,SelectMenu / `CommandDialog` / inline 三種形態同一條。焦點本來就在清單裡(不可打字的下拉)、或清單不屬於任何 combobox(Popover / Dialog 裡的純清單)→ 條件不成立,原生行為照舊(焦點落到 `[cmdk-list]`,方向鍵照常)。只動 mousedown:鍵盤路徑、Tab 停靠點、捲軸拖曳(Radix ScrollArea 用 pointerdown + pointer capture)都不受影響;觸控點一下產生的相容 mousedown 同樣被擋,焦點留在搜尋框、手機鍵盤不收起(觸控模擬實測)。
- **收起後焦點回觸發點,指標挑選不畫鍵盤框**(2026-09-30,AI 推導:上一條的直接後果):焦點留在搜尋框(文字輸入永遠帶 `:focus-visible`),收起時程式把焦點移回觸發點,瀏覽器依 CSS Selectors 4 啟發式讓觸發點也帶框(<https://github.com/w3c/csswg-drafts/blob/main/selectors-4/Overview.bs> `:focus-visible` 啟發式清單:「If the previously-focused element indicated focus, and a script causes focus to move elsewhere, indicate focus on the newly focused element」;實測 Chromium 147:SelectMenu 的 Button 觸發、AgentPanel 歷史標題在打字後滑鼠挑選收起時冒出 2px 框)。實作住 `../../lib/overlay-focus-return.ts` `returnFocusToOpener(event, opener, options)`(全 DS「浮層關閉後焦點還給開啟者」唯一一支,2026-09-30 自本檔搬出;同用的有 SelectMenu、AgentPanel 歷史浮層、`DialogContent` / `SheetContent` / FileViewer 的預設(`useTriggerlessFocusReturn`,含 `CommandDialog`)、Sidebar 的 Menu 左側浮層、DatePicker 可打字欄位與區間、AgentPanel 入口鈕右鍵選單):包著 Command 的浮層當 `onCloseAutoFocus`;Radix 有觸發點時(SelectMenu、AgentPanel 歷史浮層)只接手「最近一次使用者輸入是按在浮層裡或觸發點上的指標」(`../../hooks/use-input-modality.ts` `getLastUserInput`)→ 擋 Radix 預設、`opener.focus({ preventScroll: true, focusVisible: false })`(HTML `FocusOptions`,<https://html.spec.whatwg.org/multipage/interaction.html#dom-focus>);鍵盤收起(`Enter` / `Esc`)與按在外面收起照 Radix 原樣;此刻焦點已被別的東西接走(列上的改名鈕開了對話框)→ 不搶。已知限制:`focusVisible` 選項 Chrome / Edge 145、Firefox 104、Safari 18.4 起支援(MDN browser-compat-data `focus.options_focusVisible_parameter`,<https://github.com/mdn/browser-compat-data/blob/main/api/HTMLElement.json>),更舊的引擎忽略它 → 觸發點畫上鍵盤框(與鍵盤收起同長相,操作不受影響)。
- **`CommandDialog` 關閉後焦點還給開啟它的元素**(2026-09-30;`../Dialog/dialog.spec.md`「Focus return」):指令面板多半由快捷鍵或普通按鈕的 `onClick` 開啟,沒有 `DialogTrigger`;Radix Dialog 只還給 `DialogTrigger`,沒有就不還 → 焦點掉到 body(2026-09-30 實測本元件「全域指令面板」:滑鼠點項目 / `Enter` / `Esc` 收起後 `activeElement` 都是 body)。2026-10-01 起這是 `DialogContent` 的**預設**(`../Dialog/dialog.spec.md`「Focus return」;`../../lib/overlay-focus-return.ts` `useTriggerlessFocusReturn`:內容掛上時記下當下握著焦點的元素、關閉時沒有 Radix 觸發點就用同一支 `returnFocusToOpener` 還回去 —— 沒有觸發點 + modal:鍵盤收起、按遮罩收起也還;指標挑選不畫框、鍵盤照瀏覽器規則),本元件 2026-09-30 自己那份 RememberFocusOrigin 收掉。開面板的按鈕宣告 `aria-haspopup="dialog"` + `aria-expanded`(`DialogTrigger` 會自動帶;沒有 `DialogTrigger` 時由按鈕自己寫,見本元件「全域指令面板」story)。
- **實作 —— 搜尋框**：`role="combobox"` + `aria-expanded` / `aria-controls` 指向 list(listbox 的 accessible name 預設「選項」,cmdk 原本給的是英文 Suggestions;傳 `label` 覆寫;CommandList 上的 `aria-label` 會被 cmdk 靜默蓋掉)。**搜尋框的讀屏名稱 = Command 根的 `label`**(cmdk 以它的內容渲染一個看不見的 `<label for>`):`CommandDialog` 預設「搜尋指令」、SelectMenu 傳 `searchAriaLabel`、AgentPanel 歷史傳「歷史對話」;**inline `<Command>` 沒有預設**,沒傳 = 名稱空白(2026-10-21 r1b fields N3 DS-wide 掃描:本元件 5 則 story 都沒傳,axe 量不到,CDP 讀屏名稱是空字串)
- **實作 —— 鍵盤導覽**：cmdk 提供 ↑ / ↓ 移動 highlight、Enter 選取（另支援 vim-style Ctrl+n/p/j/k、Home/End）。輸入法組字中的按鍵(`isComposing` 或 `keyCode === 229`)不選、不走列上按鈕的鍵盤路 —— cmdk 自己的搜尋框有這條判斷,Command 根的 `routeCommandRowKeys` 用全 DS 一支 `../../lib/ime-composition.ts` `isImeComposing`(2026-09-30 前只看 `isComposing`,Safari 注音按 Enter 選字的那一顆漏掉)。cmdk 本身無 Esc handler — Esc 關閉僅在 `CommandDialog`(Cmd+K)模式由 Radix Dialog 的 DismissableLayer 提供;inline `<Command>` 模式按 Esc 無反應
- **空狀態**：`<CommandEmpty>` 自動帶 `role="presentation"`,不干擾 screen reader 的 list 朗讀;**放在 `<CommandList>` 外面(listbox 的兄弟)**:axe `aria-required-children` 不允許 listbox 內有非 option 子元素(2026-09-08 a11y 基線重建抓到),cmdk Empty 只讀 store、不需住在 List 裡;MUI Autocomplete 的 noOptions / loading 同樣在 listbox 外
- **勾選列(`<CommandItem checkbox>`)的勾選狀態由 option 自己宣告 `aria-checked`**(2026-12-01,BL-162):內層勾選框是純視覺、`aria-hidden`(`../Menu/menu-item.tsx`「ARIA 單一 owner gate」),cmdk 寫在 option 上的 `aria-selected` 跟的是反白游標、不是勾選 —— 之前讀屏念不到哪幾列勾著(StatusFilterPopover、SelectMenu 多選、行事曆「來源」浮層同一個根因)。多選勾選列用 `aria-checked` 依 W3C APG Listbox(<https://www.w3.org/WAI/ARIA/apg/patterns/listbox/>)逐字「Some design systems use aria-selected for single-select widgets and aria-checked for multi-select widgets.」;`checked="indeterminate"` = `mixed`。**已知殘留**:同一頁 APG(<https://www.w3.org/WAI/ARIA/apg/patterns/listbox/>)也寫「Alternatively, if the selection state is indicated with aria-checked, then aria-selected is not specified for any options.」,cmdk 的 `aria-selected` 寫在 consumer props 之後、本元件蓋不掉(cmdk `Item` 的 `...q` 在 `"aria-selected"` 之前),所以勾選清單裡反白那一列仍同時帶 `aria-selected="true"`。量測:`scripts/gates/browser/overlay-story-contract-invariant.mjs` R27。
- **列裡可聚焦的東西 = 不在 Tab 路上,`→` 才進得去**(2026-09-25 待辦總帳 B9「路線乙」,user 逐字「確定建議符合我們一致的設計語言且不違背世界級的設計就照建議」;規則住 `../../../ds-canonical/references/keyboard-model-canonical.md`「列上有小按鈕的一串」)。今天的消費者:AgentPanel 歷史列的改名 / 刪除、SelectMenu 人員選項的名片頭像(PeoplePicker)。09-25 前每一個都各佔一站。本元件的按鍵表(焦點停在搜尋框、沒有搜尋框時停在清單 = home;反白列 = 這一項):

  | 鍵 | 焦點在 home(反白在某一列) | 焦點在反白列裡的東西上 |
  |---|---|---|
  | `→` | 進反白列的第一個可聚焦東西;搜尋框只在插入點已在字尾時才進(AI 推導:搜尋框的 `→` 仍要能移插入點);該列沒有東西就照舊 | 下一個;最後一個停住 |
  | `←` | 照舊(搜尋框移插入點) | 上一個;第一個 → 回 home |
  | `↑` `↓` `Home` `End` | cmdk 照舊移反白 | 回 home,cmdk 照常移反白 |
  | `Tab` / `Shift+Tab` | 照舊 | 回 home 再往下 / 往上走一站 = 一下離開這一串 |
  | `Enter` / `Space` | `Enter` 選反白列;`Space` 在搜尋框是打字(不可打字的清單見 `../SelectMenu/select-menu.spec.md`「A11y 預設」) | 屬於那個東西(按鈕照常啟動),**不**選這一列 |

  焦點在列以外、同一個面板裡的按鈕或連結上(例:選單底部的「全選」「新增來源」)時,`Enter` 也是按那一顆,不選反白列(2026-12-22;修前按鈕沒反應、反而勾掉一列)。

  焦點在列裡的東西上時,反白列的鍵盤框讓給那個東西(一個項目一個指示器,`focus-canonical.md`)。`Esc` 不規定、照舊交給外殼。實作 = `command.tsx` `routeCommandRowKeys`(Command 根的 keydown,consumer 的 `onKeyDown` 先跑、擋了預設就不接)+ `command-row-roles.ts` `syncCommandRows`(MutationObserver);**判定**與 Sidebar / TreeView / FileUpload 同一份 = `../../lib/roving-list-keyboard.ts` `resolveRovingKey`(2026-09-26 四份合一,待辦總帳〇節「按鍵規則合併」;判定表 `scripts/tests/test-roving-list-keyboard.mjs`),本元件只負責執行(反白由 cmdk 自己搬,所以換項類與 Tab 是「回 home、不擋預設」)。列裡東西上的 `Enter` / `Space` 全 DS 只在這裡處理一次(AgentPanel 歷史列原本另寫一份同樣的 onKeyDown,2026-09-26 收回);列裡的輸入框保留自己的方向鍵與打字。
- **分隔線**:群組之間的線由 `<CommandGroup>` 自己畫(前面還有另一個看得見的群組才畫上邊線;cmdk 隱藏群組留在 DOM 加 `hidden`,已排除),consumer **不手插** `<CommandSeparator>`(cmdk 在搜尋字非空時不渲 Separator,手插版會讓搜尋時可見群組之間沒線,2026-09-08 修)。`<CommandSeparator>` 只留給非群組內容之間的純視覺分線,固定 `role="presentation"`;不冒充 listbox 選項或其他可導覽項目

Consumer 無需額外處理 a11y,保留 cmdk 原結構 + 使用 `<CommandInput>` / `<CommandList>` / `<CommandItem>` 即可。

---

## 邊界案例

- **Disabled item**:`<CommandItem disabled>` 透過 cmdk 內建支援,視覺繼承 MenuItem SSOT(`text-fg-disabled` + `aria-disabled=true` + Enter 不觸發 onSelect)。**沒有原因的**停用項鍵盤導覽 skip(cmdk `:not([aria-disabled="true"])` selector,↑/↓ 直接跳到下一個可選項)。**帶 `disabledReason` 的**停用項(0.1.0-beta.154,BL-003;與 DropdownMenu 同一套,`../DropdownMenu/dropdown-menu.spec.md`「邊界案例」停用項的原因):↑ / ↓ / Home / End 停得到、Enter 不選;游標停到(鍵盤)立即、滑過照 Tooltip 延遲,原因出在選項右側、不蓋其他選項;讀屏靠選項上固定的 `aria-describedby`(DOM 焦點留在搜尋框,游標靠 `aria-activedescendant`);滑過不移游標、不畫底色,禁止符號游標;第一下 Esc 只收 Tooltip。實作:cmdk 寫死跳過 `aria-disabled="true"`,DS 在同一顆方向鍵的派送裡暫時放行帶原因的停用項(`command-disabled-reason.tsx`);DS 代發的 Home(游標放回第一項)不落在停用項上。consumer 自己傳的 `aria-describedby` 與原因的 id 合併、不互相蓋掉(0.1.0-beta.158 前 consumer 一傳就蓋掉原因;同 DropdownMenu 的接法),機械 `scripts/gates/browser/disabled-reason-invariant.mjs` CMD-A。
- **滑鼠移到停用項上:清掉反白**(0.1.0-beta.168,BL-134):指標從可選項移到停用項(沒有原因的、帶 `disabledReason` 的都算)→ **沒有任何一項反白**:上一項的滑過底色消失、搜尋框與清單(以及觸發欄位內的搜尋框)的 `aria-activedescendant` 移除,這時 `Enter` 不選任何一項;接著 ↓ / Home 從第一項、↑ / End 從最後一項開始(帶原因的停用項照樣停得到),打字照「保持一列反白」放回第一項,指標移回可選項就跟到那一項。停用項本身照上一條:滑過不移游標、不畫底色。與 DropdownMenu 一致 —— Radix 的停用項收到 pointermove 就收回反白(本 repo @radix-ui/react-menu 2.2.4 `dist/index.mjs:488-497` `if (disabled) contentContext.onItemLeave(event)`,`:278-283` 焦點回選單本身、目前項清空;沒有反白時 ↑ / End / PageDown 到最後一項、↓ / Home / PageUp 到第一項,`:38-39`、`:354-359`)。修前(cmdk 原樣)反白留在上一項:cmdk 只在可選項上掛 `onPointerMove`(cmdk 1.1.1 `dist/index.mjs` `onPointerMove:A||…?void 0:S`),實測 SelectMenu「選項狀態」滑過「測試環境」再移到停用的「正式環境」,`Enter` 選到指標早已離開的「測試環境」(2026-12-19)。**範圍**:只認停用項;群組標題、列與列之間的空隙、離開清單不清(Radix 連那些地方也清;本條只收 BL-134 的停用項)。實作:`command-pointer-release.ts`(Command 根的 `onPointerMoveCapture` 與 ↑ 鍵經它)——Command 根的 `onPointerMoveCapture`(有原因的停用項看事件目標;沒有原因的停用項 `pointer-events-none`,指標底下是群組 / 清單,用座標找;只認座標真的變了的移動,`../../hooks/use-input-modality.ts` `isRealPointerMove`)→ 清掉 cmdk 的 `value`(非受控傳一次 `value=""`、受控交給 consumer 的 `onValueChange("")`);沒有反白時 ↑ 代發 cmdk 自己的 `End`(cmdk 的 ↑ 在沒有反白時不動)。機械 `scripts/gates/browser/virtual-cursor-modality-invariant.mjs` (I)(SelectMenu 選項狀態、Command 測試範例「滑到停用項」的兩種停用項;DropdownMenu 兩則對照組;`--selftest` 擋下停用項上的 pointermove 必紅)。
- **Group heading 不可選中**:heading 是 `aria-hidden` 裝飾 div(group container `role="presentation"`),不參與導覽與選取;SR 經 items wrapper `role="group"` + `aria-labelledby` 取得群組語意。
- **Empty 後持續打字**:cmdk 每個 keystroke 重新過濾(`filtered.count` 驅動),`<CommandEmpty>` 持續顯示直到有 match;input 不鎖、不清空。
- **實作 —— 有可選項時保持一列反白**(2026-09-30):沒有反白時 `Enter` 沒有東西可選。cmdk 自己有「反白列卸載 → 選第一項」的修補(<https://github.com/dip/cmdk/blob/dd2250ed608443e8f32bafc5fa2d1d07a3746aa3/cmdk/src/index.tsx#L321-L333>),但它的排程以槽號當 Map 的 key(<https://github.com/dip/cmdk/blob/dd2250ed608443e8f32bafc5fa2d1d07a3746aa3/cmdk/src/index.tsx#L1046-L1058>),同一次 commit 卸載好幾列時只剩最後一列的檢查會跑 —— 清單在 cmdk 外面過濾(搜尋字在觸發欄位)或遠端換一批結果時,反白列不是最後卸載的那一列就沒人補(實測:Select 打「日」後 0 列反白、`Enter` 沒反應)。Command 根的 observer 補:沒有反白而有可選項 → 放回第一項(`moveCursorToFirstOption`,代發 cmdk 自己的 `Home` 鍵,選第一項並捲進可視範圍;代發的鍵不記成「鍵盤搬了游標」,`../../hooks/use-input-modality.ts` `dispatchRelayedKey`)。**例外**:上一條「滑鼠移到停用項上:清掉反白」清掉的反白不補,直到使用者按鍵(指標移回可選項則由 cmdk 自己選那一項);判準 = 清掉之後還沒有新的鍵盤輸入(`command-pointer-release.ts` `cursorStaysReleased`)。
- **Loading**:Command 本身非 async surface。async option fetch 由 consumer(SelectMenu / Cmd+K palette)在外層處理,指示**只有一處**(2026-09-09 原記 user 拍板,核准查無、2026-12-19 改標 AI 推導(BL-269);最接近的一句是 user 問句提案「那乾脆選單的讀取狀態就只會出現在選單內，field control 右側的circular progress留給該field control 的value讀取與驗證，這樣不是更乾淨嗎？」(對話紀錄 b1e3fe19 第 105815 行);2026-09-08 的 `<CommandInput loading>` 搜尋列轉圈已退役、prop 已移除):在 `<CommandEmpty>` slot 內放 `<CommandLoading label="載入選項中" />`(`command.tsx` `CommandLoading`)= 與「沒有結果」同一種 `MenuItem message` 訊息列,前綴槽放列圖示尺寸轉圈(`ICON_SIZE[size]`:sm/md 16、lg 20)+ 可見文字,`role="status"` 直接播報,**不經 Empty**;只在清單裡沒有任何可顯示的選項時才看得到。搜尋列仍可打字、不轉圈(SSOT select-menu.spec.md「Loading」)。
- **Empty(no results)**:依 `../SelectMenu/select-menu.spec.md`「一律走 MenuItem 的列幾何」(「Empty state」段:訊息列的長相、高度、圖示與 `Empty` 元件的取捨都住那一段)。實作:`<CommandEmpty>` 在過濾後 0 筆時渲(`command.tsx#CommandEmpty`),`MenuGroup`(`py-2`)包一列 `<MenuItem message>`,字串 children 自動包成訊息列;舊 `minRows` / `getMenuListMinHeight` 已退役。0 筆的讀屏播報由 `CommandEmptyStatus`(sr-only `role="status"` live region)負責,由 Command 根自動渲一份(SelectMenu / CommandDialog / inline 三種形態同一份;消費端不再另放,放了會播兩次,`command.tsx` `Command` 根的註解)。
- **清單捲動上限(半列原則)**(2026-11-24 改;之前叫「清單捲動上限 300px」):CommandList / SelectMenu 的內容超過這個上限就在清單內部捲動,**上限讓最後一列切在半列** —— 一眼看得出下面還有、要捲,不會出現「為了幾 px 出一條捲軸」(改前寫死 300px 時實測:Combobox「搜尋」9 項只捲 4px、PeoplePicker 6 人只捲 14px)。公式 = 群組上內距 + N 列 + 半列,列高讀 token(單行列 = 欄位高;帶說明的兩行列 = 欄位高 + 標籤與說明間距 + 說明一行),所以**一次看幾列固定,像素跟密度與尺寸走**(它是「一次看幾筆」的閱讀上限)。N 讓標準密度、md 尺寸的預設上限最接近改前的 300px:單行列 N = 9(312px;N = 8 是 280,差 20 比 12 大)、兩行列 N = 5(280.8px;N = 6 是 330.4,差 30.4 比 19.2 大)。sm / lg 尺寸與寬鬆密度照同一個 N 換算(單行列 sm 274、lg 350;寬鬆密度 md 350)。公式、N 與列高的唯一住處 `../../tokens/elevation/overlay-geometry.ts` 的 `halfRowCap` / `OVERLAY_LIST_ROWS` / `OVERLAY_LIST_MAX_HEIGHT`(本條只寫理由、不重述公式;`command.tsx` `CommandList` 預設取單行列,SelectMenu 的選項帶 `description` 時傳兩行列)。**可調**:`CommandList` / `SelectMenu` / `Select` / `Combobox` / `PeoplePicker` 都收 `maxHeight`(數字 px 或字串),取代預設上限(可比預設高或矮),實際上限 = `capHeight(可用高, maxHeight)` —— 與 `DropdownMenuContent` 的 `maxHeight` 同一個參數、同一條公式,傳再大也不超出可用高(`../../tokens/elevation/elevation.spec.md`「浮層高度上限」)。依據:總帳 C9 user「這個最大高度本來就是可以讓消費者調整的對吧？那我們預設的最大高度就是取一個我們覺得最適合的吧？」;半列原則 = Carbon 下拉清單展開時 `max-block-size: calc(layout.size('height') * 5.5)`、原始碼註解「item height * 5.5 items shown」(<https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/styles/scss/components/list-box/_list-box.scss>);「最接近 300px」選 N【AI 推導 2026-11-24】。有群組標題、或同一張清單混著單行與兩行列時,切點會偏離半列(公式以第一組沒有標題、列高一致為準)。與 Dialog 的高度上限是兩個獨立的上限:Dialog 夾的是外框(modal 的可用高 ∩ `maxHeight`),本條夾的是清單捲動區,兩者不互相推導(CommandDialog 同時被兩者夾住,見 `../Dialog/dialog.spec.md`「最大高度(上限)」段;兩者的常數都住 `overlay-geometry.ts`)。來歷:2026-09-08 從 `command.tsx` 的 fallback 字面值升成全系統 token;2026-11-11 user 拍板 token 第 3 題「3全收」收回成本元件自己的值 —— 只有 `CommandList` 在讀、產品 0 處讀取,照 `../../tokens/token-system.spec.md` 判斷流程第 0 題不開 token;2026-11-24 前是寫死的 300px、不隨列高變。`../Select/select.spec.md`「大量選項」引用本條。
- **Dark mode / density**:全數經 MenuItem / CommandInput 的 token 連動(空狀態、載入列也是 MenuItem);Command 自身只剩 cmdk 反白的長相:滑鼠搬的反白 `data-[selected=true]:bg-neutral-hover`、鍵盤搬的反白 `data-[selected=true]:focus-ring-inset`(反白來歷 `useCursorMover`;focus-canonical 規則一「兩類元件」+ 規則二;項目上沒有 `hover:` 樣式,鍵盤搬走反白後滑鼠停留列的底色一起消失),以及選中底色釘住(item-anatomy「選中 × 互動疊加」)。尺寸(sm / md / lg)由 Command root 的 `size` 進 RowSizeProvider,搜尋列 / 項目 / 群組標題 / 空狀態同一個值。

---

## 常見誤解

- 「選單一律用 Command」— 不需要搜尋、選完即觸發動作的操作選單是 `DropdownMenu`(見「與 DropdownMenu 的分界」)。
- 「Command 搜尋框可以自己定尺寸」— 已撤回(2026-09-08):高度 / 字級 / placeholder 都吃 Field token,只是沒有外框(浮層內的一列)。
  **搜尋列不畫外框、只有底部分隔線 = 定案**(user 2026-09-09 回答:跟世界級的設計一樣就維持現狀;對照 shadcn `CommandInput` 外層只有 `border-b`:https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/command.tsx#L69-L70);先前「他應該要長得跟我們的input 一模一樣吧?」(登記簿 B18)指的是尺寸、字級、提示文字、停用態同一套 token,不含外框。
- 「cmdk `data-selected` = 持續選中態」— 它是鍵盤 / 指標的臨時 roving highlight(游標),不是選中:滑鼠移過搬的反白用 `bg-neutral-hover`(它就是 hover)、鍵盤搬的反白畫框不上底色,永遠不用 `bg-neutral-selected`(見「為何無 StateBehavior」)。

---

## 為何無 Inspector / ColorMatrix / SizeMatrix / StateBehavior

Command 是 **internal primitive**(SelectMenu 底層消費,app 不直接使用,見本 spec「分類」段),視覺**結構上**消費 MenuItem 與 CommandInput,自己沒有色彩 / 尺寸決策:

- **無 Inspector**:Command 無自己的決策性 prop(variant / severity),behavior 全部由 cmdk library 處理。該讓消費者 inspect 的是 **SelectMenu**(公開消費入口),不是 Command 本身。
- **無 ColorMatrix**:項目的色彩來自 MenuItem(hover / selected / disabled),搜尋列的來自 Field 輸入控件 token;Command 只在外層 cmdk item 上畫反白(滑鼠搬的 `data-[selected=true]:bg-neutral-hover` / 鍵盤搬的 `data-[selected=true]:focus-ring-inset`;無 `hover:`)。
- **無 SizeMatrix**:`size`(sm / md / lg)由消費者決定並同時傳給 `CommandInput` 與 `CommandItem`(= Field 與 Menu 的同一組 tier);Command 不另定尺寸。
- **無 StateBehavior**:cmdk `data-selected` 是「鍵盤 / 指標當前 active-highlight」(roving 臨時反白)而非持續選中態;它的長相由 CommandItem 依反白來歷(`hooks/use-input-modality.ts` `useCursorMover` + `markPointerGrab`)分流 —— 滑鼠搬的 = 底色、鍵盤搬的 = 框(長相與疊加 owner = focus-canonical 規則一「兩類元件」+ 規則二,本段不重述;user 2026-09-09「甚至我現在覺得都要畫框,但都不需要上底色,這樣反而更乾淨簡單吧？？？」(登記簿 D11) + 下午三問),消費者(SelectMenu / AgentPanel)不再各自手刻。

對應 anatomy story:保留 `Overview`(展示 internal primitive 的 API surface——CommandInput / CommandList / CommandGroup / CommandItem / CommandEmpty)。深度視覺 / 尺寸對照請查 SelectMenu(consumer)與 MenuItem(item primitive)的 anatomy。

---

## 結構與分層

「禁短選單用 Command」+「app 預設不直接用(例外:inline 嵌頁面,見「禁止事項」)」是本 spec 的兩條硬規則;本節與下方「設計哲學」寫的是 DS 內部理由(產品內嵌場景、一致性),不是逐家外部對照。

### Cmd-K palette 結構哲學

本 DS 的 Cmd-K 面板:**單欄 + 分組**、**搜尋列固定在頂端**、Dialog 浮層(`CommandDialog`)、**Cmd+K(Mac)/ Ctrl+K(Windows)**觸發、0 筆結果時在清單位置顯示 `<CommandEmpty>` 文案、只有單一搜尋語意(不做前綴切換模式)——各項理由見下方「設計哲學」(1)–(3)。

### Primitive vs Consumer 分層

本 DS 內部 primitive 叫 **Command**,app 不直接用(例外:inline 嵌頁面,見「禁止事項」);其餘 consumer 一律透過 **SelectMenu**(表單選值)或 **CommandDialog**(全域 Cmd+K)兩個 wrapper。理由見「設計哲學」(4)。

## 設計哲學

四個關鍵決策,各自的理由與代價如下(DS 內部理由):

**(1) 單欄 + grouped sections(non-multi-pane)**

多欄 + 全螢幕模糊背景適合系統層級的啟動器,但會打斷手上的工作,不適合嵌在元件裡的場景(SelectMenu 內嵌 Cmd-K 模式)。單欄 + 分組讓結果維持一條可由上往下掃讀、可用方向鍵逐項走的清單,適合產品內嵌使用;cmdk 的 `Command.Group` 結構正好對應這種分組。

捨棄多欄的代價是「沒有並排預覽」(無法在面板裡直接看到項目內容),但 DS 場景是命令清單、不是檔案瀏覽器,接受。

**(2) Search input always visible at top**

input always visible 提示使用者「這是 search-driven」(先打字、再從結果裡選)。捨「only on focus 才出現 input」(節省垂直空間)的代價是「無法 list 看完再搜尋」,但 Cmd-K 場景 default 預期 search,不是 list browse。

**(3) Cmd+K(Mac)/ Ctrl+K(Windows)為觸發 shortcut**

Cmd-K / Ctrl-K 不與 OS 級 launcher 綁定，且能用同一語意跨平台觸發產品內命令面板。File-only navigation 或全域 launcher shortcut 不屬於本元件責任。

**(4) Internal primitive 哲學 — app 不直接用 Command,必透過 SelectMenu / CommandDialog wrapper**

cmdk 是 headless 函式庫,原本就讓 app 直接消費 primitive —— 但本 DS 把 search + popover + value-binding 一次封裝進 SelectMenu(form context)或 `CommandDialog`(cmdk + Radix Dialog 包裝,global Cmd+K),不讓每個 consumer 各自拼出不同版本的搜尋浮層。

捨棄「app code 直接 import Command 客製」的代價是「自由度受限」(無法在 app 內客製 cmdk filter logic),但 DS 一致性更重要 — 若 SelectMenu / CommandDialog 不夠用,回 DS 開新 wrapper 而不是繞過抽象層(SSOT 消費 canonical M1)。

---

## 相關

- `../SelectMenu/select-menu.spec.md` — 主要消費者（Select / Combobox / PeoplePicker 的 searchable 浮層）
- `../DropdownMenu/dropdown-menu.spec.md` — 不需搜尋的操作選單
- `../Dialog/dialog.spec.md` — Command Palette 的浮層容器(`CommandDialog` 內部 wrap Radix Dialog)
- cmdk library — 底層搜尋與鍵盤導覽實作

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `dropdown-menu.spec.md`
- `select-menu.spec.md`
- `select.spec.md`
