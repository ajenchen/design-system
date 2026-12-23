# 焦點規則是誰定的(`focus-canonical.md` 的來源總帳)—— 只在要查一條規則的來歷、或要改掉它之前讀;照規則做事不用讀

收的是:user 原話逐字、哪些是 AI 推導、已撤回的判準、規則訂定的起因、一手來源連結。現行規則只住 `focus-canonical.md`,兩邊不同時以它為準。
以下是 2026-12-23 從該檔逐字搬來的原文。文中的「本檔」「本節」「上表」「下方」指 `focus-canonical.md` 搬家前的同名段落。

## 起因

起因是 user 2026-09-06 的問題:「那到底為何明明就有藍色外框在做同樣的事了還要加深底色?我們整個 ds 有多少類似這樣的設計?SSOT到底是什麼?」

## 為什麼要拆成兩個問題

因為原本的混亂來自把它們混在一起。user 的原話把這件事講得比規格書清楚:

> 「鍵盤焦點對我來說的概念很像是我讓使者者透過鍵盤去移動滑鼠…所以鍵盤焦點若在在選單選項上會同時有焦點框以及滑鼠hover上去的底色吧?但像是文字輸入框在鍵盤操作上不會有懸停再選中的兩段式行為所以可以簡單共用元件本身的 focus 狀態?」

前半句是**問題一(誰移動游標)**,後半句是**問題二(游標長什麼樣)**。

分開之後,**問題一有唯一答案**(規則一),**問題二自 2026-09-09 起也只剩一個答案**(規則二:一律畫框、不上底色;唯一例外是插入點控件)。
2026-09-06〜09-08 之間問題二曾被寫成「看底色有沒有被選中佔走」的兩段式判準 —— 那是 AI 從 Radix / cmdk / shadcn 慣例推導出來的,
**不是 user 的決定**,2026-09-09 已撤回(來源總帳)。

上面引文裡「選單選項會同時有焦點框以及滑鼠 hover 上去的底色」這半句,現在要分兩類看(規則一「兩類元件」):
**常駐清單**(不搶反白)裡框恆在(那是鍵盤游標)、底色只在滑鼠真的停在那一列時才出現(那是 hover),兩者互不依賴、可以同時存在;
**浮層選單**(會搶反白)裡兩者**不會同時出現** —— 反白只有一個主人,鍵盤把反白搬走時滑鼠停留列的底色跟著消失,滑鼠停著不算搶
(user 2026-09-09 下午原話:「搶回去之後原本滑鼠的 hover 樣式即會消失直到滑鼠又搶回來才會再出現」,來源總帳)。
本檔舊版曾在這裡「勘誤」說選單沒有焦點框、游標就是 hover 底色本身 —— 那個勘誤的依據只是既有
`menu-item.spec.md` 抄自 Material / Radix / cmdk 的慣例,不是 user 的話,已一併撤回。

## 日期格屬於哪一類(2026-09-24)

**分類看項目的函式庫行為(pointermove 會不會搬焦點 / 反白),不看它住不住在 Popover 裡**(2026-09-24 補,user 問 —— 逐字節錄,全句見本檔「來源總帳」:「為何出現鍵盤焦點之後,再用滑鼠hover在日期上,按照我們其他元件搶焦點的邏輯的話,鍵盤焦點不是應該要消失嗎?」;舊句是改寫,2026-09-27 依 M36(a) 換回逐字):DatePicker 浮層裡的 DateGrid 日期格是 react-day-picker 的 roving tabindex 真焦點(`node_modules/react-day-picker/dist/esm/DayPicker.js` 的 mouseenter 只轉呼叫 callback、不 `setFocused`)、TimeColumns 走 `:focus-visible`,都是後者;有格層級鍵盤游標的世界級日曆([MUI X `DayCalendar.tsx`](https://github.com/mui/mui-x/blob/master/packages/x-date-pickers/src/DateCalendar/DayCalendar.tsx) `focusedDay` 只由 keydown / focus 改、[react-day-picker `DayPicker.tsx`](https://github.com/gpbl/react-day-picker/blob/main/packages/react-day-picker/src/DayPicker.tsx) mouseenter 只轉呼叫 callback、[flatpickr `index.ts`](https://github.com/flatpickr/flatpickr/blob/master/src/index.ts) `onMouseOver` 只增刪 class、[Polaris `DatePicker.tsx`](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/DatePicker/DatePicker.tsx) `focusDate` 與 `hoverDate` 兩個 state、[W3C APG datepicker-dialog.js](https://www.w3.org/WAI/content-assets/wai-aria-practices/patterns/dialog-modal/examples/js/datepicker-dialog.js) 的 cell 只綁 click / keydown / focus)沒有一家在 hover 時搬或抹焦點;一手對照 [React Aria `useCalendarCell.ts`](https://cdn.jsdelivr.net/npm/@react-aria/calendar/src/useCalendarCell.ts):「Highlight the date on hover or drag over a date when selecting a range.」→ `state.highlightDate(date)`,`setFocusedDate` 只在 `onFocus` / `onPressStart`。

## 欄位的焦點樣子:兩列的查證與歷程

| 情況 | 指示器 | 依據 |
|---|---|---|
| **Field 家族控件本身**(Select / PeoplePicker / DatePicker / TimePicker / Combobox 的關閉觸發器 —— `fieldWrapperStyles` 的 wrapper 自己拿到焦點,tabIndex=0) | **不畫外框**;指示 = 邊框轉 primary,與同一個 Field 可打字時的指示相同(`field-wrapper.tsx` edit compounds:`focus-within:!border-primary` + `focus-visible:outline-none`)。**欄位自己的浮層開著時**(焦點可能已搬進浮層)外框維持同一個指示 —— 規則、記號與邊界只寫在 `components/Field/field.spec.md`「Field state machine SSOT」,本列不重述 | **浮層開著那一句**:2026-11-12 AI 建議、user 採納(逐字句首「我覺得可以照你建議」),來源與世界級對照在 `field.spec.md` 同一段。**其餘**:**2026-09-10 AI 依一致性推導**(不是 user 拍板;user 原話是問句:「Combobox 和 select 這兩大類的鍵盤焦點是否設計不一致?一個用鍵盤選完按 esc 不會在field control出現藍色鍵盤焦點外框,另一個則會,請問這是否有SSOT…請確保追根究柢把問題按照合理的原則解決」):Combobox 焦點留在輸入框(插入點,規則本身不畫框),Select 類關閉後焦點回 wrapper 才多一圈外框 —— 同一個 Field 家族兩種長相。原則:Field 的焦點指示是邊框轉色,不分可不可打字、不分滑鼠鍵盤(C 類「它就是這個 tab stop 的框」;這是**編輯態**的觸發條件 —— 唯讀只認鍵盤,見下一列);Material outlined Select、Ant Select 聚焦也只有欄位邊框。閘:`virtual-cursor-modality-invariant.mjs` G / H 段 |
| **唯讀的 Field 控件**(`<input readonly>` / `<textarea readonly>` / 唯讀三兄弟 Checkbox・Switch・RadioGroup / 唯讀觸發器 / NumberInput 唯讀值框 —— 可 Tab、不可編輯) | **不畫外框**;指示 = **邊框轉主色 1px**(長相與可編輯的同一個欄位一樣),**只在鍵盤聚焦時畫 —— 滑鼠點不變**(點標籤、點過再按 Shift、Tab 進來後再點一下,都算滑鼠;點過之後真的按了鍵,照「什麼時候畫(真焦點)」那列回來)。焦點落在欄位裡**自己會畫框的東西**(LinkInput 的連結、PeoplePicker 的頭像)時由它自己的全域外描邊承擔,欄位邊框不亮(一個 tab stop 一個指示器,本節下方) | **長相**:user 2026-09-10 18:46 原話「為何不是模擬 field control focus 的樣式？field control focus應該是 1px的 border？對吧？」。**什麼時候畫**:user 2026-11-11 原話「確認 polaris真的就是這樣的話那就照你建議」—— AI 建議的是 Shopify Polaris 的做法,查證成立:現行 `s-text-field` 官方範例(https://shopify.dev/docs/api/app-home/latest/web-components/forms/text-field 「Store URL」)唯讀滑鼠點 0 變化、Tab 才出藍環,同頁可編輯欄位滑鼠點會亮(兩輪實機,藍色像素 0 / 201 / 204);它 shadow root 裡有唯讀專屬規則 `.input-wrapper.read-only:has(input:focus, textarea:focus) { box-shadow: none; }`,鍵盤另掛 `keyboard-focus` class。這與多數世界級不同(MUI `InputBase` 任何聚焦都 `setFocused(true)`,https://github.com/mui/material-ui/blob/dbf007c3406c7d7352089377cf620ceca6fee666/packages/mui-material/src/InputBase/InputBase.js#L410-L423;Carbon `&:focus, &:active` 一律畫,https://github.com/carbon-design-system/carbon/blob/80f17733a57230ed2958a78d68e2c9e800660e1f/packages/styles/scss/components/text-input/_text-input.scss#L72-L76),是 user 看過對照後的選擇。標準面:WCAG 2.4.7 只要求鍵盤焦點可見 ——「Any keyboard operable user interface has a mode of operation where the keyboard focus indicator is visible.」,Understanding 寫滑鼠時「While not normatively required, authors may consider still providing an explicit focus indicator for these cases.」(https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html)。**歷程**:`ring-*` idiom 於 0cad81e8 退役時沒有補替代品 → 唯讀一度**零指示**;2026-09-10 上午先補成全域外描邊,下午依上面那句改成邊框轉色,觸發條件順帶寫成 `focus-within`(滑鼠鍵盤都亮 —— **AI 推導,不是 user 原話**);2026-11-11 依上面那句改成只認鍵盤,同時修掉 LinkInput / PeoplePicker 唯讀時鍵盤一個 tab stop 兩個指示器(連結 / 頭像外描邊 + 欄位邊框)。**不在此列**:DataTable 試算表模式的格游標(滑鼠點唯讀格照樣移游標,`components/DataTable/data-table.spec.md`「試算表模式(`spreadsheetMode`):點格、焦點框、區間色」,user 2026-09-26 同意);view 純顯示、InlineEdit `editable=false` 本來就不可聚焦。**落地**:`field-wrapper.tsx` readonly compound —— wrapper `focus-visible:not-data-pointer-focus:!border-primary`(自己是 tab stop)+ `has-[:is(input,textarea):focus-visible:not([data-pointer-focus])]:!border-primary`(裡面是唯讀文字框;只認文字框,連結 / 頭像不算)+ `focus-visible:outline-none`(@focus-suppress C);control(`<textarea>`)`focus-visible:not-data-pointer-focus:!border-primary`。唯讀文字框滑鼠點瀏覽器也判 `:focus-visible`(Chromium `selector_checker.cc` `is_text_input`、Firefox `nsFocusManager.cpp`,不看 readonly),這一個差異由 `lib/pointer-focus-guard.ts` `installReadonlyPointerFocusGuard` 補(document 層、元件端零接線)。閘 `scripts/gates/browser/readonly-focus-pointer-invariant.mjs` |

## 插入點控件看標籤,不看元件族

所以判準應該是**「它是不是 `<input>` 文字類 / `<textarea>` / `[contenteditable]`」**(看標籤名與屬性,一眼可答),
不是「它屬不屬於某個元件族」(要認得出來)。user 2026-09-09 追問「『單一狀態控制項』這個又是如何具體判別?」——
答案就是這三個標籤／屬性,而且 `scripts/gates/static/focus-suppression-registry.mjs` 的 B 類證據檢查(`evidence.B`)就是照這個判的。

## 範圍模式兩顆各畫自己的框(RANGE-END)

RANGE-END(定)2026-11-27,user 原話(逐字,問句;⏎ = 原文換行):「那為何不能直接以原本焦點框的視覺定義原則去決定到底焦點框⏎要怎麼長？為何要執著在那一條線？⏎那一條線不就是因為不清楚才被淘汰掉的嗎？？？？？」
2026-09-08 → 2026-11-26 這裡用的是作用端一條主色粗線(對照 [Ant Design RangePicker 的 `-active-bar`](https://raw.githubusercontent.com/ant-design/ant-design/master/components/date-picker/style/index.ts);
最後一版壓在欄位框下邊上,RANGE-FOCUS-BAR(定)),那條線不在規則二允許的指示裡,由上述原話取代;外框要不要一起亮的確認結果與歷程住 owner。
規則 owner = `packages/design-system/src/components/DatePicker/date-picker.spec.md`「Active-end 機制」視覺指示。

## 填色元素的 C / D 兩案

DateGrid 的日期格是第一個案例:格與格只隔 4px,而區間 track(`::before`)與區間預覽框(`::after`)就跑在那 4px 縫裡,
往外畫的 2px 框正好壓在框線上(user:「否則會跟區間藍框有視覺衝突」)→ 全部日期格往內畫。但選中日 / 區間端點的底色是
`--primary`,往內 2px 的 `--ring` 線與底同色,**看不見**;換成白線又不能貼在最外圈 —— 那只是把藍圓削小一圈,
選中狀態看起來像「比較小的藍底」(user:「否則整個選中狀態只會看起來是比較小的藍底?」)。

所以白線要**退進藍圓裡、外圈留藍**。兩個候選都量過(28px 藍圓,兩位數的數字約 16px 寬):

| | C:2px 白線,退 4px | **D:1px 白線,退 3px(定案)** |
|---|---|---|
| 線外保留的藍圈 | 4px | 3px |
| 線內的淨空直徑 | 16px → 兩位數**貼到線** | 20px → 每邊 2px |
| 對照 | — | IBM Carbon 選中日 `.flatpickr-day.selected:focus { outline: 1px solid $layer-02; outline-offset: -3px }`([carbon `_flatpickr.scss#L561-L571`](https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/date-picker/_flatpickr.scss#L561-L571);`.flatpickr-day.today.selected` 走 `focus-outline` mixin,2026-09-24 對原始碼改正檔名與選擇器) |

user 2026-09-23 拍板 D(逐字:「我會想要選D,因為 c的白線幾乎要切到文字了」)。1px 比全 DS 其他焦點框的 2px 細,
是唯一的讓步:在填色的圓上 1px 已足夠分辨,Carbon 也是這樣做。

## 外描邊用全域 `outline`

user 2026-09-07 拍板「A9用甲啊」(全域 `outline`),附條件是「確保在做到理想狀態後都沒有缺點
且不會改壞任何東西」。

## Sources

一手來源,2026-09-06 逐條重新抓取並對驗(MD5 或逐字比對):

- [W3C APG — Editor Menubar Example](https://www.w3.org/WAI/ARIA/apg/patterns/menubar/examples/menubar-editor/) — hover 移焦點是**例外**的原句
- [W3C APG — Developing a Keyboard Interface](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/) — 指標互動應與鍵盤設定同一個 tabindex / activedescendant
- [w3c/aria-practices#3238](https://github.com/w3c/aria-practices/issues/3238) — 提議把 hover 移焦點從選單規範移除;含 2025-02-18 Task Force 會議紀錄全文
- [Radix `react-menu`](https://github.com/radix-ui/primitives) `dist/index.mjs:444-457` — `onPointerMove` → `item.focus({preventScroll:true})`,以 `whenMouse` 包住
- [React Aria `useMenuItem.ts` / `useOption.ts`](https://github.com/adobe/react-spectrum/tree/main/packages/%40react-aria) — 同一團隊內部的 A/B:選單硬寫死、選項要 opt-in 且已 deprecated
- [Headless UI #3769](https://github.com/tailwindlabs/headlessui/pull/3769) — hover 移焦點造成的實際 bug 與維護者診斷(2025-07-30 合併)
- [Sarah Higley, "aria-activedescendant is not focus"](https://sarahmhigley.com/writing/activedescendant/)
- WAI-ARIA 1.2 §4.3.2 / Core-AAM 1.2 §3.8.3 — 這兩份才是 normative;APG 是 authoring guidance,本檔不稱其為規範

2026-09-09 下午補抓(規則一「兩類元件」兩張表的一手來源,全部 WebFetch 逐字;本 repo 的 cmdk 1.1.1 / Radix Menu 2.1.16 另以 `node_modules/*/dist/index.mjs` 對驗):

- [cmdk `cmdk/src/index.tsx`](https://github.com/pacocoursey/cmdk/blob/main/cmdk/src/index.tsx) — `data-selected` 單一來源、`onPointerMove → select()`、`updateSelectedByItem`、`disablePointerSelection` JSDoc「Optionally set to `true` to disable selection via pointer events」
- [cmdk 官網樣式 `vercel.scss`](https://github.com/pacocoursey/cmdk/blob/main/website/styles/cmdk/vercel.scss) — `[cmdk-item]` 只有 `&[data-selected='true']` / `&[data-disabled='true']` / `&:active`,沒有 `:hover`
- [shadcn `command.tsx`](https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/command.tsx) / [`dropdown-menu.tsx`](https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/dropdown-menu.tsx) — CommandItem `data-[selected=true]:bg-accent`、DropdownMenuItem `focus:bg-accent`,兩者都沒有 `hover:`
- [Radix Menu `menu.tsx`](https://github.com/radix-ui/primitives/blob/main/packages/react/menu/src/menu.tsx) — `data-highlighted={isFocused ? '' : undefined}`、`onPointerMove` + `whenMouse` → `item.focus({ preventScroll: true })`、`onPointerLeave → onItemLeave`(焦點回容器)
- [Radix Select `select.tsx`](https://github.com/radix-ui/primitives/blob/main/packages/react/select/src/select.tsx) — 同構;`pointerTypeRef.current === 'mouse'` 才 focus
- [React Aria `useMenuItem.ts`](https://cdn.jsdelivr.net/npm/@react-aria/menu/src/useMenuItem.ts) — `onHoverStart` 在 `!isFocusVisible()` 時 `setFocused(true); setFocusedKey(key)`;回傳無 `isHovered`;[`useOption.ts`](https://cdn.jsdelivr.net/npm/@react-aria/listbox/src/useOption.ts) `shouldFocusOnHover` 標 `@deprecated`
- [Headless UI Menu](https://headlessui.com/react/menu) — `data-focus`「Whether or not the menu item is focused」,「focused via the mouse or keyboard」
- [AppKit `NSMenu.highlightedItem`](https://developer.apple.com/documentation/appkit/nsmenu/highlighteditem) — 單一 highlighted item(nil 表示沒有)
- [WPF `MenuItem.IsHighlighted`](https://learn.microsoft.com/en-us/dotnet/api/system.windows.controls.menuitem.ishighlighted) — 單一 boolean
- [VS Code `listWidget.ts`](https://raw.githubusercontent.com/microsoft/vscode/main/src/vs/base/browser/ui/list/listWidget.ts) `DefaultStyleController.style()` + [theme-color 參考](https://code.visualstudio.com/api/references/theme-color) — `list.hoverBackground`「background when hovering over items using the mouse」/ `list.focusOutline`「outline color for the focused item when the list/tree is active」/ hover 規則 `:hover:not(.selected):not(.focused)`
- [material-web `_menu-item.scss`](https://raw.githubusercontent.com/material-components/material-web/main/menu/internal/menuitem/_menu-item.scss) + [`_md-sys-state.scss`](https://raw.githubusercontent.com/material-components/material-web/main/tokens/versions/v0_192/_md-sys-state.scss) — `md-ripple`(hover 0.08 / pressed 0.12)與 `md-focus-ring` 是兩個獨立元素
- [WICG focus-visible polyfill `src/focus-visible.js`](https://github.com/WICG/focus-visible/blob/main/src/focus-visible.js) — `onPointerDown` 掛 mousedown / pointerdown / touchstart;`onKeyDown` 排除 meta / alt / ctrl;mousemove 只做初始判定(`onInitialPointerMove` 觸發後 `removeInitialPointerMoveListeners()`)
- 抓不到正文(JS 渲染,只回標題)、不列為依據:Apple HIG「Menus」頁、m3.material.io「Menus」與「States」頁;Material 的數值改引 material-web 原始碼

## 來源總帳(M36:區分 user 拍板與 AI 推導)

| 條目 | 出處 |
|---|---|
| **「會搶反白的元件裡,反白是唯一游標:鍵盤可以搶回;搶回後滑鼠停留處的 hover 底色消失;滑鼠搶時連鍵盤框一起搶」(規則一「兩類元件」)** | **user 2026-09-09 下午原話是問句 + 委託研究**,逐字:「滑鼠會搶反白的元件,搶完之後,那鍵盤是否可以再搶回?且搶回去之後原本滑鼠的 hover 樣式即會消失直到滑鼠又搶回來才會再出現,且滑鼠的搶應該是包括鍵盤焦點一起搶吧?換言之,是滑鼠操控的時候鍵盤焦點就會消失,是鍵盤操控的時候滑鼠的 hover 樣式就會消失,你明白我的意思嗎?這樣是否合理?仔細研究查查,包括我們所使用的套件以及世界級的設計,確保我們有一致的設計語言且不違背世界級的設計且有 SSOT,有結論之後要確保整個 DS 都有遵循 SSOT 沒有偏移」。**問句 ≠ 拍板(M36(a))**:三題的「對」是 **AI 依一手來源證實**(規則一第一表七家全部單一 highlight),方向與 user 提問一致;程式落地是依這個結論的機械執行 |
| 「滑鼠停著不算搶,只有 pointer move 才算」「兩種畫法永遠不同時出現」「開啟時的落點用開啟那一下的輸入畫」 | **AI 依 cmdk `onPointerMove` / Radix `onPointerMove` 一手來源歸納**(搶的動作就是 pointermove 事件本身);主 session 的先驗判斷,非 user 決定 |
| 「不搶反白的常駐清單裡 hover 底色與鍵盤框是兩個獨立狀態,可以同時出現」 | **AI 歸納**:瀏覽器 `:hover` / `:focus-visible` 獨立、Material 3 hover state layer 與 focus ring 是兩個元素;VS Code 因焦點列自帶 focusBackground 才排除 hover(部分反例,DS 焦點不佔底色通道所以可疊)。user 2026-09-06 原話「鍵盤焦點若在在選單選項上會同時有焦點框以及滑鼠hover上去的底色吧?」是問句,且 2026-09-09 下午已把浮層選單那半邊改成「不同時出現」 |
| 「修改範疇只有會搶反白的元件;TimePicker 焦點落點順手修」 | user 問「這個更改範疇應該只有會搶反白的元件吧?還是還有其他相關地方要修正?」(問句);**AI 依 DS-wide grep 回答**:`hover:` 只在 CommandItem / DropdownMenu 需要拿掉,常駐清單一行不改;TimePicker 是通盤複查抓到的既有缺口(A 類框畫錯元素),與本題無關但同屬「框畫在哪」 |
| **「鍵盤游標一律畫框、不上底色;唯一不畫框的例外是插入點控件」(規則二現行版)** | **user 2026-09-09 01:06 拍板**,逐字:「我基本上都說以畫框為主」「會搶反白的,我當時只有說“除了畫框還要上底色來模擬滑鼠”,那就表示都要畫框吧？」「甚至我現在覺得都要畫框,但都不需要上底色,這樣反而更乾淨簡單吧？？？」「就是基本上都是畫框,唯一不畫框的例外就是你所謂“單一狀態控制項(文字輸入框、Textarea、Field 內的輸入)”」 |
| ~~「底色空著(選單／清單選項,未被選中)→ 用 hover 同色底當游標,不畫框」(舊規則二第一列、舊 D 類、舊判斷程序第 6 步)~~ | **AI 推導自 Radix / cmdk / shadcn 慣例**(經 `menu-item.spec.md` 舊句「以背景高亮而非畫 outline ring」),**不是 user 決定**。**2026-09-09 user 撤回**,逐字:「“底色空著(選單／清單選項,未被選中) 用 hover 同色底當游標,不畫框”我們他媽到底哪有定義過這個?」「此外鍵盤焦點框怎麼畫的原則呢?“單一狀態控制項”這個又是如何具體判別?鍵盤焦點框的整理根本不完整」。本檔 2026-09-06〜09-08 三版都把這條當成「既有 canonical 本來就有的答案」寫進規則,那是把 AI 推論升格成定案(M36(a)),一併撤回 |
| 「會搶反白的地方,鍵盤焦點 = hover 樣式 + 藍框」 | **user 2026-09-07 原話**:「反正就是會搶反白的地方的鍵盤焦點會有hover的樣式+藍框?你確認是這樣的話,那我可以接受」——這句已經是「都要畫框」;「+hover 樣式」的部分由 user 2026-09-09 自己收斂成「都不需要上底色」(底色只在滑鼠真的停在那一列時,照 hover 規則出現) |
| 「一個藍色 focus ring 就已經夠顯眼了,同時要再加上其他樣式根本畫蛇添足」「不要一下用底色一下用邊框來標示焦點」 | **user 2026-09-06〜09-07 原話**,「一個項目只有一個指示器」與「不上底色」的立檔依據 |
| 「按照 TreeView 的模型」 | **user 拍板**,原話「當然是按照 tree view 啊,我們不就是要確保整個ds 有SSOT有一致的設計語言嗎?」 |
| 刪掉沒用到的焦點底色 token | **user 拍板**,原話「題一照你建議,把焦點底色那些沒用到的token該刪的就刪一刪」「我甚至覺得不要底色只留邊框更通用,然後可以刪掉沒用到的token?」 |
| 「能 SSOT 就要 SSOT,不夠用就擴充 SSOT,但也要以世界級的設計擴充」「這個 SSOT 本身也不能違背世界級的設計」 | **user 原話**,本檔的立檔依據 |
| 焦點框的粗細/顏色/圓角至少要一致;不顯示焦點也要有合理理由 | **user 原話**(「我認為焦點的邊框的基本樣式包括邊框粗細顏色圓角等等至少要是一致的」「若不顯示焦點標示也要有合理理由」)|
| ~~「兩段式行為」作為規則二的判準~~ | **2026-09-06 撤回**。user 原話是問句(「…文字輸入框在鍵盤操作上不會有懸停再選中的兩段式行為所以可以簡單共用元件本身的 focus 狀態?」),我把問句當成判準並外推到選單與按鈕。撤回後改成的「底色有沒有被選中佔走」判準,也於 2026-09-09 撤回(上表第二列)。現行判準只剩「是不是插入點控件」 |
| `--neutral-selected-focus` 退役 | 2026-09-06 我曾放大 user 原話(user 說的是刪「沒用到的」)並撤回;2026-09-07 user 拍板「A5畫框」後補完框、token 沒人用 → 已於 2026-09-07 退役(`semantic.css` 註解 / `color.spec.md`「Selected state family」表 ~~`bg-neutral-selected-focus`~~ 列)。順序沒有顛倒 |
| 內描邊/外描邊「不統一但寫下規則」 | **AI 轉述 user 2026-09-06 裁示**,未逐字留存;規則內容(預設外描邊、祖先裁切改內描邊)為 AI 依現況歸納 |
| 規則一及其唯一例外、不外擴的理由 | **AI 依上列一手來源歸納**,非 user 決定 |
| 「日期格 hover 不搬、不抹鍵盤焦點;預覽框與鍵盤框可分離並存」 | **user 2026-09-24 原話是問句**:「為何出現鍵盤焦點之後,再用滑鼠hover在日期上,按照我們其他元件搶焦點的邏輯的話,鍵盤焦點不是應該要消失嗎?你仔細研究我說的是否正確,並確保我們整個設計有一致的設計語言,並確保有追根究底」—— 問句 ≠ 拍板(M36(a));**AI 依規則一「兩類怎麼分」與六家一手來源裁定**(MUI X / react-day-picker / flatpickr / Polaris / W3C APG / React Aria 的日曆格 hover 路徑零 `.focus()` / `.blur()`;Ant v5 沒有格層級鍵盤游標),行為不改,補本檔四處與 `datepicker-range-preview.mjs` 互搶段斷言 |
| A / B / C / E 四類的切法、六步判斷程序、B 類的機械判別(標籤名 + `contenteditable`) | **AI 歸納**(2026-09-07 逐站分類、2026-09-09 依 user 拍板改寫),user 拍板的只有「都畫框、例外是插入點控件、要可具體判別」 |
| 「欄位自己的浮層開著時,外框維持聚焦的指示」(規則二「Field 家族控件本身」列的指標句) | **AI 建議、user 2026-11-12 採納**,逐字句首:「我覺得可以照你建議」。規則本體與世界級對照住 `components/Field/field.spec.md`「Field state machine SSOT」,本檔只指過去;邊界的寫法與併排欄位組抬高是 **AI 推導**,「外框只認欄位自己掛的記號」這個做法是 **AI 2026-11-13 的工程判斷**,都不是 user 決定(同一段逐條標明) |

## 這條規則的來源總帳(M36)

| 條目 | 出處 |
|---|---|
| 「預設外 +2px,放不下就內 −2px,只有兩種」 | **user 2026-09-07 原話**:方向 = 16:10〔UD-D08〕「我只能說我預期的元素的鍵盤焦點邊框預設就是往外長,若元素可能合法被塞在四周沒有足夠視覺空間的地方才會往內長」;「只有兩種」= 08:56「關於t2如果內描邊沒問題就內描邊,這樣至少不會又多一種？」(句尾是問號,收成兩種是 AI 依這句寫的;同日 01:22「A5畫框,關於框線何時用ring何時用outline何時用0間隙何時用1px何時用2px?是否有合理規則？以及是否有些要整合？仔細全盤研究檢查」是委託研究,不是裁示) |
| 4.00px 算放得下(`≥ 4` 不是 `> 4`) | **user 2026-09-07 10:38 逐字**(回 AI 的提問,DS 逐字稿 b1e3fe19 L89576):「「4.00px 到底算不算「放得下」?」算啊。」 |
| 祖先有 overflow 就算會被裁,不問實際會不會捲(**已由同日 16:10 的判準取代**:現在量四周淨空、不看 overflow,見「`overflow` / 可捲動與否完全不進判準」) | **user 2026-09-07 10:38 逐字**(同一則):「確認實際不會被捲就算是會被裁啊」 |
| 疊層/徽章不算鄰居 | **user 2026-09-07 10:38 逐字**(同一則;反問句):「這種堆疊起來的不算是有被堆疊的相關元素限制吧？換言之avatar 的x應該是往外畫框吧？」 |
| 「取四周最小值、不逐邊混搭」 | **AI 推導**,為了讓判準有唯一解;user 未逐字裁示 |
| 「元素 < 8px 不開分支」 | **AI 依實測**:DS 內不存在該尺寸的可聚焦元素 |
| 「日期格的焦點框往內畫」 | **user 2026-09-23 19:34 逐字**:「然後我覺得date 的鍵盤焦點感覺要改成往內畫的那種，否則會跟區間藍框有視覺衝突，你仔細研究看要怎樣」(是委託研究;往內的量法依既有判準,4px 縫裡有 track / 框線 = 正當障礙,AI 套算) |
| 「填色格不能只是往內畫,要保住藍底」 | **user 2026-09-23 19:56 逐字**:「第五點，應該不只往內畫吧？否則整個選中狀態只會看起來是比較小的藍底？」(問句,但指出了「白線貼邊只是削小藍圓」這個事實;C / D 兩個候選與數值是 AI 依 Carbon 配方提出) |
| 「1px 白線退 3px(D),不是 2px 退 4px(C)」 | **user 2026-09-23 拍板**,逐字(20:13):「我會想要選D,因為 c的白線幾乎要切到文字了，你覺得呢？」+ 結構化選擇「D:1px 白線,退 3px」(AI 同意 D 並列出兩者的淨空數字,user 在兩者間定案) |
| 「第三種幾何只給往內畫的填色元素,不外擴」 | **AI 推導**:DS 內目前只有 DateGrid 選中日 / 端點同時是「往內 + 填色」;往外畫的填色元件框在頁面底上不受影響 |
| 「框的一段被元素自己貼邊的內容疊住時,框改畫在 `::before` 框圖層並在那一段挖空、兩端留 2px 縫」(「框怎麼畫」框圖層列) | **方向 = user 2026-09-26 選**,逐字:「我喜歡墊在鍵盤焦點上的方向，依此方向仔細研究怎樣最好」(主 session 轉述其意為「進度條留在框上面、底下墊東西讓框不透出來」;另一句原話「我他媽不想要動到這邊的一般視覺」)。**挖空而不是墊底色、縫寬 2px、框改畫在 `::before`** 為 AI 推導,user 同日回「我覺得方向可以，確保整個設計符合我們一致的設計語言且不違背世界級的設計就照你建議」:實測固定墊 `--canvas` 在深色卡片 / 被滑過的列上錯色,「容器宣告底色」的變數在卡片放進浮層面板時錯色(深色 `--surface` 半透明),挖空在四種底 × 兩主題 × 滑過全部與平常 0 差;2px 同全域外描邊的退距與頭像堆疊的縫。**已寫入**(待辦總帳「09-26 第五輪」進度條(續)列:user 原話「我覺得方向可以，確保整個設計符合我們一致的設計語言且不違背世界級的設計就照你建議」→ 已寫入 file-item / file-upload、兩份 spec 與本列;2026-09-27 拿掉過期的「待 user 確認」) |
