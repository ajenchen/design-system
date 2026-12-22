---
component: SelectMenu
family: composite # 2026-07-14 修自我矛盾:原 Phase-1 mechanical 填 4,與 body「Layout Family:非上述 family — composite / multi-section」矛盾;Family 4 是 trigger 側 field control(Select / Combobox)的事
variants: {}
sizes: {}
traits:
  - isInputLike
benchmark:
  - Polaris Listbox: github.com/Shopify/polaris/tree/main/polaris-react/src/components/Listbox
  - Radix Select primitive: github.com/radix-ui/primitives/tree/main/packages/react/select
  - MUI Material Select (controlled/uncontrolled API): mui.com/material-ui/api/select/
  - Ant Design DatePicker (value/defaultValue API): ant.design/components/date-picker
  - react-select useAsync (defaultOptions / 第一次搜尋清空): github.com/JedWatson/react-select/blob/master/packages/react-select/src/useAsync.ts
  - MUI Autocomplete API (loading / loadingText / noOptionsText): mui.com/material-ui/api/autocomplete/
  - Polaris Autocomplete (listTitle / loading / emptyState): github.com/Shopify/polaris/blob/main/polaris-react/src/components/Autocomplete/Autocomplete.tsx
  - Ant Design select-users demo (setOptions([]) + notFoundContent Spin): github.com/ant-design/ant-design/blob/master/components/select/demo/select-users.tsx
---

# SelectMenu 設計原則

## 定位

SelectMenu 是 **Popover + Command 組成的完整下拉選單浮層**——提供搜尋 + 鍵盤導覽 + 分組 + 可建立新選項，是**選值類**元件(Select / Combobox / PeoplePicker)共用的浮層,也是**按鈕觸發的選值清單**直接用的元件(2026-12-03 BL-213 公開;何時直接用見「何時用」)。

**實作基礎**：基於 cmdk（搜尋 / 鍵盤導覽）+ shadcn Popover（浮動容器,https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/popover.tsx#L5-L9）+ 消費 MenuItem primitive（item 佈局）。

**Layout Family**：非上述 family — composite / multi-section（多區塊組合，自 own layout）。

---

## Controlled-only rationale(Dim 26)

只有選值採 controlled-only。誰需要保存選取結果，就由誰接收 `onValueChange`。

- 透過欄位開選單，Select、Combobox 或 PeoplePicker 持有選值。
- 直接用按鈕開清單，使用端自己持有選值。

開關自 2026-06-11 R2 起支援雙模式（`select-menu.tsx#SelectMenuProps`）。只傳 `onOpenChange` 時，通知不能取代內部狀態更新，否則選單將無法開啟。

家族狀態分工與擴充條件見 `../Field/field-controls.spec.md`「選值控件的狀態 API 共同理由」。

---

## 何時用 / 何時不用

**觸發點是欄位 → 用外層選值元件;觸發點是按鈕 → 直接用 SelectMenu**(2026-12-03 BL-213 起公開;之前是 internal primitive、只能經外層元件)。按鈕彈出的清單該用 DropdownMenu、SelectMenu 還是面板,判準只住 `../Popover/popover.spec.md`「按鈕彈出的清單:選單、選單型清單、面板」—— 本表只列 SelectMenu 這一格怎麼用。

| 場景 | 正確做法 |
|------|---------|
| 人員選擇器（搜尋 + Avatar）| 用 `PeoplePicker`（內部消費 SelectMenu）|
| 大量選項單選 + 搜尋 | 用 `Select` with `searchable`（內部會切換到 SelectMenu 模式）|
| 大量選項多選 + 搜尋 | 用 `Combobox` with `searchable`（內部會切換到 SelectMenu 模式）|
| 可建立新選項（creatable tag）| 用 `Combobox` + `creatable` prop |
| **按鈕觸發、從一組值裡挑、勾了就生效,而且需要選單項以外的東西**(搜尋框、底部按鈕)| **直接用 `<SelectMenu>`**,`children` = 觸發按鈕(`Button`);底部的附加動作走 `footer`,全選沒有意義時 `showSelectAll={false}`,勾選框要當顏色圖例時選項帶 `checkboxColor`。例:行事曆「來源」(`../Calendar/calendar.stories.tsx`「多個來源」—— 每一列顯示 / 隱藏一個來源,底部「新增來源」開對話框)。對照 Primer 非 modal SelectPanel「saves the user's selections automatically」「the footer can include a link or button for additional actions」(<https://primer.style/product/components/select-panel/guidelines/>)|
| 欄位觸發卻直接用 `<SelectMenu>` | ❌ **禁止**——失去外層 Select / Combobox / PeoplePicker 的 Field 整合、trigger 行為、state 管理 |

### 消費者

- `../Select/select.tsx` — `searchable` 模式會切換到 SelectMenu 浮層（直接 import）
- `../Combobox/combobox.tsx` — `searchable` 模式會切換到 SelectMenu 浮層（直接 import）
- `../PeoplePicker/people-picker.tsx` — 人員選擇（永遠 searchable;**間接消費** — wrap Select / Combobox,不直接 import SelectMenu,見 `people-picker.spec.md`「實作基礎」）

- `../Calendar/calendar.stories.tsx` —「多個來源」範例的「來源」(按鈕觸發、直接用;2026-12-03 BL-213)

**常見誤解**:(1)「要下拉浮層就 import SelectMenu」— 欄位觸發一律經 Select / Combobox / PeoplePicker 消費,只有按鈕觸發的選值清單直接用(見上表);(2)「SelectMenu = DropdownMenu」— SelectMenu 是**選值**(值留在 field),DropdownMenu 是**執行動作**(點完即關)— 分界 SSOT 見 `dropdown-menu.spec.md`「與 SelectMenu 的區別」。

### 何時開搜尋

選項數量的門檻只寫在這裡(Select / Combobox / Command 指過來;user 2026-12-22「06-008照你建議」):

| 選項數 | 搜尋框 |
|---|---|
| ≤ 5 | 不開 |
| 6–50 | 建議開 |
| > 50 | 一定要開 |

數量是起點;選項名稱是代碼、編號這類捲著找不到的,再少也開(判準住 `../Select/select.spec.md`「Searchable 開啟判斷」)。

---

## 架構

```
Popover（浮動容器，handle 展開 / 定位）
  └─ Command（cmdk — 搜尋 + 鍵盤導覽）
       ├─ 搜尋框（DS `CommandInput`,與 CommandDialog / inline Command 共用同一份實作,2026-09-08 起;searchable 模式時顯示；幾項該開見「何時開搜尋」;**不為選項載入轉圈**,2026-09-09）
       ├─ CommandList（捲動區）
       │    ├─ CommandGroup（分組標題;0 筆選項的群組不畫;遠端搜尋關鍵字空時的建議清單必有標題「建議」,見「Suggestions」）
       │    │    └─ MenuItem（選項 row，消費 item-layout）
       ├─ CommandEmpty（在 CommandList 外、listbox 的兄弟 —— axe 不允許 listbox 內有非 option 子元素,MUI 同構;清單裡沒有任何可顯示的選項時才出現:MenuGroup 包一列 `MenuItem message` —「沒有選項」/ 載入列 `CommandLoading` /「輸入關鍵字搜尋」提示列,見「Empty state」「Loading」「Suggestions」）
       └─ SurfaceFooter（多選：全選／取消全選 按鈕，`showSelectAll={false}` 收掉;`footer`:產品自己的附加動作,排在全選之後、同一排靠左）
```

**底部的產品按鈕(`footer`,2026-12-03 BL-213)**:只放**附加動作**(例:「新增來源」開對話框、「管理…」換頁),按鈕用 `Button` tertiary sm(同全選鈕);**不放提交**(套用 / 儲存)—— 要按套用才生效 = 要草稿 → 面板,不是 SelectMenu(`../Popover/popover.spec.md`「按鈕彈出的清單」第 1 步)。排在全選之後、同一排靠左(`../../patterns/overlay-surface/overlay-surface.spec.md`「選取類浮層的 footer 內容順序」左側那組;SelectMenu 沒有提交類,右側永遠空);搜尋中照樣顯示(全選只在沒搜尋時出現)。**API 命名紀錄**:`footer` —— DS `AppShell` `footer`(產品自帶的底部區,同義)、Atlassian PopupSelect `footer`「The footer content shown at the bottom of the popup, underneath the select options」(<https://atlassian.design/components/select/popup-select/code>)、Ant Design Transfer `footer`(<https://ant.design/components/transfer>);Primer SelectPanel 的 `footer` 已 deprecated 成只收按鈕 / 連結的 `secondaryAction`(<https://github.com/primer/react/blob/657b86cfa4bce61eff6298df759de5f4a627f5b6/packages/react/src/SelectPanel/SelectPanel.tsx#L110-L113>)—— DS 不另做限縮型別,按鈕種類由本段規定。`showSelectAll`(預設 true,照舊)—— DS 既有 `show*` 布林(`showTime` / `showSeconds` / `showWeekNumbers`)、Primer SelectPanel `showSelectAll`(<https://github.com/primer/react/blob/657b86cfa4bce61eff6298df759de5f4a627f5b6/packages/react/src/SelectPanel/SelectPanel.tsx#L176-L181>)、Ant Design Transfer `showSelectAll`(<https://ant.design/components/transfer>)。M21 prop variant test:按鈕觸發不另開元件(三題都不成立 —— 同一個 SelectMenu 加 prop 做得到、三家都是同一個元件的參數、值的結構相同)。

**定位**:`sideOffset`、`align` 與放不下時怎麼改擺只照 `../../tokens/elevation/elevation.spec.md`「擺放」(`align` = 第 2 條「由 DS 判的(欄位類選單)」)。SelectMenu 不自訂浮層定位規則;`align` 參數不傳 = DS 判(Select / Combobox / PeoplePicker 不開這個參數)。

**視覺 vs 語意**(2026-04-20 精緻化):SelectMenu 的預設 `min-width = max(trigger width, 240px)`；trigger ≥ 240px 時與 trigger 同寬，較窄 trigger 會擴至 240px。**決定紀錄(選擇選單的 240)**:【AI 推導 2026-12-11,BL-380 L-21】本 repo 只留下「2026-04-20 精緻化」這個日期,沒有當時的理由;本次值不動、不重新量。保留理由:選擇選單是挑值,列常帶勾選、頭像、說明文字,上方還可能有搜尋框要能打字,地板比動作選單高;觸發欄位本身多半比 240 寬,地板只在窄欄位(表格格子、工具列篩選鈕)生效。**跟動作選單(DropdownMenu 180)分開記、不共用常數**:那一筆住 `../DropdownMenu/dropdown-menu.spec.md`「最小寬度」列。視窗不夠寬時照浮層通則縮:上限 = `../../tokens/elevation/overlay-geometry.ts` `OVERLAY_VIEWPORT_MAX_WIDTH`(視窗寬 − 2rem;2026-11-28),下限仍優先(CSS `min-width` 勝過 `max-width`);閘 `scripts/gates/browser/overlay-height-cap-invariant.mjs` W 列。`minWidth` prop **只能把這個下限往上拉**:有效下限 = `max(trigger width, 240px, minWidth)`(2026-11-17 A95;規則住 `../../../ds-canonical/references/props-naming.md`「尺寸參數」第 8 條;之前是整個取代預設,可以比 trigger 窄)。Select / Combobox / PeoplePicker 都把同名參數 `minWidth` 轉到這裡(2026-11-26,產品 canary 回報 C1;之前三個包裝元件都沒有這個參數)。寬度相等時 `start` / `end` 兩種 align 看不出差別;選單寬於觸發欄位時才看得出,align 照上方「定位」。

**清單的高度上限(`maxHeight`,2026-11-24)**:預設 = 半列原則(最後一列切在半列;選項帶 `description` 時用兩行列的列高),傳 `maxHeight`(數字 px 或字串)取代預設,實際上限 = min(可用高, 此值)—— 與 `DropdownMenuContent` 的 `maxHeight` 同一個參數、同一條公式;夾的是清單捲動區(轉給 `CommandList`),搜尋框與全選頁尾不算在內。理由、N 與公式住 `../Command/command.spec.md`「清單捲動上限(半列原則)」。Select / Combobox / PeoplePicker 都把同名參數轉到這裡。

**欄位的 blur(表單接線,2026-10-21 r1b fields F1)**:SelectMenu 同時握著觸發點與浮層,「觸發欄位 + 浮層 = 同一個欄位」的判準由它掛(`../../lib/composite-field-focus.ts` `useCompositeFieldBlur`)—— `onFieldBlur` 在整組真的離開時呼叫一次(含從浮層直接離開、握著焦點的搜尋框 / cmdk 殼隨收起卸載);`fieldParts` 回傳同一個欄位的其他零件(Combobox 的「+N」浮出清單)。Select / Combobox(PeoplePicker 經它們)用這兩個 prop 接 consumer 的 `onBlur`(`../Select/select.spec.md`「表單接線」、`../Combobox/combobox.spec.md`「表單整合」`onBlur` 列)。

---

## 單選 vs 多選

透過 `multiple` prop 決定（`value` 型別只被 normalize 成內部 `selectedValues`，不參與模式判斷）：

- **單選**（`multiple={false}`，預設）：`value: string | null`，選中後立即關閉浮層
- **多選**（`multiple={true}`）：`value: string[]`，選中不關閉，可繼續選（footer 可顯示全選／取消全選按鈕;footer 的左右內距寫成列在用的同一行 `px-[var(--item-px,var(--field-px))]` —— 本元件不渲染 header,內容左邊界是列,判準 owner `../../patterns/overlay-surface/overlay-surface.spec.md`「要對齊誰」,機械閘 `scripts/gates/browser/overlay-footer-gutter-invariant.mjs`）

---

## 搜尋關鍵字何時保留、何時清空(2026-09-30 user 同意,原話「其他部分我覺得”可以”」)

搜尋框有兩個位置。關鍵字的去留只看「搜尋框在哪」與「選完浮層關不關」,**不分滑鼠點選或按 `Enter`**:

- **浮層內搜尋框**:`searchable` 時本元件自己的 `CommandInput`(Combobox 預設 `searchIn='menu'`、PeoplePicker 多選預設)。
- **觸發欄位內的搜尋框**:consumer 放在觸發欄位裡,以受控 `search` 交給本元件(Select `searchable`、PeoplePicker 單選、Combobox / PeoplePicker 多選 `searchIn='trigger'`)。

| 事件 | 浮層內 × 多選 | 浮層內 × 單選(只有直接用本元件時;公開元件沒有這個組合) | 觸發欄位內 × 多選 | 觸發欄位內 × 單選 |
|---|---|---|---|---|
| 在清單裡選一項或取消一項(含「不限」列) | **保留**;浮層不關,可接著勾同一批結果 | 收起 → 隨關閉清空 | **清空**;浮層不關,清單回到全部選項,接著打下一個 | 收起 → 隨關閉清空 |
| 選建立列(`creatable`) | 清空;浮層不關,可接著挑 | 收起 → 隨關閉清空 | 清空;浮層不關,可接著挑 | 收起 → 隨關閉清空 |
| 按欄位上 Tag 的 ×(含 +N 浮出清單裡的;不是在清單裡挑選) | 不動 | —(單選沒有 Tag ×) | 不動 | —(單選沒有 Tag ×) |
| 一鍵清空(`clearable` 的 ×) | **清空** | 清空 | **清空** | **清空** |
| 浮層關閉(`Esc` / 點外面 / `Tab` 離開 / 單選選完收起) | 清空 | 清空 | 清空 | 清空 |

- 觸發欄位內 × 多選「每選一項就清空」屬於清空派:Ant Design `autoClearSearchValue` 預設 `true`「Whether the current search will be cleared on selecting an item」(<https://github.com/ant-design/ant-design/blob/f9fb37ad1afff8a3cd8e25cbe4b4af1da8f687f7/components/select/index.en-US.md>),實作只在清單選取路徑清(<https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/Select.tsx#L604-L610>);MUI Autocomplete 多選時輸入值恆為空字串(<https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/useAutocomplete/useAutocomplete.js#L74-L80>),每次選完即重設(<https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/useAutocomplete/useAutocomplete.js#L818-L823>);react-select 每次選值都 `onInputChange('', { action: 'set-value' })`(<https://github.com/JedWatson/react-select/blob/052e864b4990a67c4ee416851c34d1eb7b58267b/packages/react-select/src/Select.tsx#L1015-L1021>);Polaris 多選範例選完 `updateText('')`(<https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris.shopify.com/pages/examples/combobox-with-multi-select.tsx#L55-L68>)。另一派(保留)照實列出:Carbon FilterableMultiSelect 測試「should not clear input value after a user makes a selection」(<https://github.com/carbon-design-system/carbon/blob/40f8d5cfaed733feefa2e7c39b8e9eea1795d97d/packages/react/src/components/MultiSelect/__tests__/FilterableMultiSelect-test.js#L346-L357>)。本 DS 選清空派 = user 2026-09-30 同意的那一項(原話(逐字)「我覺得 inline 搜尋框要可以,但浮層內搜尋框則不需要在選中選項後清空關鍵字,但兩者都應該在選單開啟一直維持輸入框foucs的狀態比較好用吧？？」,登記簿 UD-H18,對話紀錄 1920833e 訊息 96f5c9a0)。
- 浮層內 × 多選「保留」是既有規格(`../Combobox/combobox.stories.tsx`「搜尋」說明文字、`../PeoplePicker/people-picker.spec.md`「搜尋型態」panel-top),同派:Primer SelectPanel 多選選完不關(<https://github.com/primer/react/blob/a89299ae77e8f444599f94d7e9ca368c17be3f9a/packages/react/src/SelectPanel/SelectPanel.tsx#L664-L672>),關鍵字只由使用者輸入改變(<https://github.com/primer/react/blob/a89299ae77e8f444599f94d7e9ca368c17be3f9a/packages/react/src/SelectPanel/SelectPanel.tsx#L312-L313>);Ant Design 表格篩選浮層的搜尋框只在關閉時清空(<https://github.com/ant-design/ant-design/blob/f9fb37ad1afff8a3cd8e25cbe4b4af1da8f687f7/components/table/hooks/useFilter/FilterDropdown.tsx#L268-L272>)。另一派:Base UI 浮層內搜尋選完即清空(<https://github.com/mui/base-ui/blob/b34551d644f2e58ebf8fc1050d949f6654ceca6c/packages/react/src/combobox/root/AriaCombobox.tsx#L711-L712>)。
- 兩個位置為什麼不同(AI 推導):浮層內搜尋框和已選的 Tag 分在兩處,保留關鍵字才能連續勾同一批結果;觸發欄位內的搜尋框擠在 Tag 後面,選完不清空的話,下一次要找別的就得先手動刪字。
- 「按 Tag 的 ×」:移除一項不是在清單裡挑選,不碰關鍵字(AI 記錄的現行行為,與 Ant Design 一致:移除 Tag 的路徑不碰關鍵字,<https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/BaseSelect/index.tsx#L554-L561>)。
- 「一鍵清空」**連關鍵字一起清**(2026-09-30 起;AI 推導 —— 依世界級三家原始碼查證的多數對齊,不是 user 的逐題裁示):Ant Design 清空時 `onInternalSearch('', false, false)`(<https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/BaseSelect/index.tsx#L712-L722>);MUI Autocomplete 清除鈕 `setInputValueState('')` 並回報 `'clear'`(<https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/useAutocomplete/useAutocomplete.js#L906-L914>);react-select 清除鈕只清值、不清輸入(`clearValue` 只呼叫 `onChange`,<https://github.com/JedWatson/react-select/blob/052e864b4990a67c4ee416851c34d1eb7b58267b/packages/react-select/src/Select.tsx#L1087-L1093>)—— 三家兩家清。一鍵清空的意思是「整個欄位重來」,留著上一輪的關鍵字會讓清空後的清單仍被過濾。清除鈕**何時出現**、清完收不收:2026-12-09 起住 `../Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」二(只打了字、沒有值時,字打在欄位裡的也出現;單選清完收起、多選不收)。2026-12-09 前本句寫「有值才出現;只打了字、沒有值時不出現」,由 user 2026-12-09 原話推翻(原話在上述住處)。實作:Select `pressClear`、Combobox「清除全部」鈕各自在清值的同一下 `setSearch('')`;Combobox 的浮層內搜尋框因此改由 Combobox 持有關鍵字、以受控 `search` 交給本元件(2026-09-30 前那一份住在本元件內部,欄位上的按鈕碰不到;修前實測 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。
- **清空之後反白停在哪**(AI 推導,依本元件既有規則對齊,2026-09-30 實測):觸發欄位內 × 多選挑選後清空,反白**留在剛挑的那一列** —— 與浮層內搜尋框「選了不動反白」同一條,滑鼠挑選時反白也還在指標底下(MUI 多選同:「Keep the current selected highlight while the popup stays open」,<https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/useAutocomplete/useAutocomplete.js#L632-L645>);接著打字,反白回到第一個符合項(兩種位置同一條:浮層內由 cmdk 自己做,觸發欄位內由 `select-menu-keyboard.ts` `useTriggerSearch` 補上)。「這次搜尋字變化來自挑選」由挑選路徑當下立的記號判斷(記號 + 變成的值是空字串),**不**用「已選值有沒有跟著變」推斷 —— consumer 沒在同一次 commit 更新值(固定值的規格範例、數量上限擋掉、非同步提交)時,那種推斷會把挑選誤判成打字、反白跳回第一列(M37)。
- **一鍵清空之後反白回第一列**(2026-10-07,待辦總帳 K2;user 2026-10-06「Ａ,B照你建議,確保符合我們一致的設計語言且不違背世界級的設計」):一鍵清空 = 整個欄位重來,反白落點跟打開一個空欄位相同(下方「A11y 預設」Focus 段第一句:第一個 / 已選選項,清空後沒有已選的)。上一條「打字 → 回第一項」管不到這一格:關鍵字本來就空時清空不會改變搜尋字,反白會停在剛被清掉的那一列,接著按 `Enter` 就把它選回來(2026-10-06 實測)。**2026-12-09 起只管清完清單還開著的:多選的 ×、Select 單選的 `Backspace` 清值**;單選的 × 清完收起(`../Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」二),用不到這條。關鍵字空白時用 `Backspace` 清掉 Select 單選的值(下方 Keyboard `Backspace` 列)清單不關,落點同這條(2026-12-09 前本句寫「與 × 是同一個動作」;現在 × 會收起、`Backspace` 不收,只剩落點相同)。**開了「不限」的欄位第一列就是「不限」本身**:清空後反白在「不限」,接著按 `Enter` 會選回「不限」—— 跟打開一個空欄位時反白也在「不限」一致,照實記錄、不另訂跳過它的規則(那會是一條新的產品規則)。實作 `select-menu-keyboard.ts` `moveHighlightToFirst`(Select / Combobox 的一鍵清空與 Select 的 `Backspace` 清值呼叫)。
- 實作(誰持有關鍵字、誰清):**關鍵字的持有者** —— Select(`searchable`)與 Combobox(`searchable`,兩種搜尋框位置都是,2026-09-30 起浮層內也受控;PeoplePicker 經它們)把字留在自己身上、以受控 `search` 交給本元件;直接用本元件、不傳 `search` 時字住本元件(未受控)。**清空規則全部住本元件**,受控時經 `onSearchChange('')` 叫持有者清,持有者不另寫:① 浮層關閉清空(`select-menu.tsx`「浮層關閉 → 清空」:只在開 → 關那一下、字不是空的才清 —— 關著時持有者自己設的字不動,掛載時也不多發一次 `onSearchChange('')`);② 觸發欄位內 × 多選挑選後清空(挑選路徑 `handleSelect` / `handleSelectAll`:勾、取消勾、「不限」、全選,呼叫 `select-menu-keyboard.ts` `useTriggerSearch` 的 `clearAfterPick`);③ 建立列選完清空。**唯一例外是一鍵清空**:那顆按鈕長在觸發欄位上、本元件看不到,由持有者在清值的同一下 `setSearch('')`(Select `clearEl`、Combobox「清除全部」)。浮層內的「保留」就是不清(沒有程式)。清空規則曾分住三處的收斂經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

---

## 「不限」選項(2026-09-18 AI 建議、user 採納:原話「照你建議開工」,登記簿 UD-H17)→ `select-menu-unrestricted.spec.md`(2026-09-30 抽出,獨立 SSOT)

多選清單最上面的「不限」列:和全選的差別、何時該開 / 不該開、位置與結構、出現條件(三種訊息列不出現、搜尋時照關鍵字配對)、互斥三條、全選按鈕的分母、欄位顯示、英文用字、單選為何不提供、機械強制 —— 整段住在 `./select-menu-unrestricted.spec.md`;本檔只留這個指標。

## Creatable（建立新選項）

透過 `creatable` + `onCreate` 啟用。search 非空且**無 label 完全相同(忽略大小寫)的既有選項**時,顯示 create row(`Plus` icon + `createLabel(query)`,預設「直接使用「xxx」」,`select-menu.tsx#SelectMenuProps` 的 `createLabel`;顯示/隱藏判斷 `select-menu.tsx#showCreate`,render 是同檔 `{showCreate && (` 那一段)——完全同名時自動隱藏,防重複建立。

**何時啟用**：
- Tag input 允許使用者建立新 tag
- Assignee 選擇允許邀請外部人員
- Label / category 自由建立

**何時不啟用**：
- 固定選項清單（狀態、類別、角色）
- 需要後端驗證合法性的 value（避免建立無效選項）

**選了建立列之後 = 選了一個選項**(2026-12-22,產品端回報):單選選完收起、多選不收,跟選既有選項同一條(上方「單選 vs 多選」),滑鼠與 `Enter` 一樣。改動前單選只清關鍵字、清單留著開,畫面上值已經選好卻還要再按一次 Esc。閘:`scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-create-single / F-create-multi。

---

## 分組（group）

透過 `groups` prop 定義分組標籤，每個 option 的 `group` 欄位指向 group key。Select 與 Combobox 都收 `groups` 並原樣轉到這裡(Combobox 2026-11-26 補,產品 canary 回報 C24:之前選項有 `group` 欄位卻沒有 `groups` 參數);PeoplePicker 不收(人員資料 `PersonData` 沒有 group 欄位)。

**何時使用**：
- 選項明顯分兩個以上邏輯群組（「Recent」/「All」、「Your team」/「Others」）
- 超過 10 個選項需要視覺分區降低認知負擔

**何時不用**：
- 選項少於 6 個（分組反而增加視覺雜訊）
- 選項本質平行（沒有自然分組）

**群組之間的分隔線由 CommandGroup 自己畫**(item-anatomy.spec.md「Group auto-separation」:consumer 不手插 Separator):CommandGroup 用「前面還有另一個看得見的群組」的兄弟選擇器畫上邊線(cmdk 把被搜尋濾掉的群組留在 DOM、加 `hidden`,所以排除 `[hidden]`)。不手插 `<CommandSeparator>`:cmdk 在搜尋字非空時不渲 Separator,搜尋時可見群組之間會沒線(2026-09-08 修正經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。機械閘 M9:兩組可見恰好一條線、搜尋剩一組沒有線。

---

## 長清單只畫看得到的列(`virtualScroll`)

(BL-505;2026-12-14 user 選「做成選用、預設關,由產品自己開」。`DropdownMenuContent` / `DropdownMenuSubContent`、`Select`、`Combobox` 同名同義,規則只寫在這裡。)

- **預設 `false`,不開就跟以前完全一樣**:每一列都在 DOM。
- **什麼時候開**:選項上千個、而且清單打開或打字篩選時感覺得到卡。幾百個以下不必開;選項來自伺服器時,先用遠端搜尋(下一節)讓清單變短。
- **開了之後不變的**:方向鍵、`Home` / `End` 走到真正的下一列與真正的頭尾(停用的列照樣跳過);打字篩選的結果與排序;選單打字跳到項目;群組標題與分隔線;浮層寬度不隨捲動變(最寬的那一列一直留著)。
- **開了之後要付的代價**:瀏覽器的頁內搜尋(`⌘F` / `Ctrl+F`)找不到還沒畫出來的列,也不能一次選取整份清單的文字。自動測試要點某一列時,先捲到那裡或打字篩選。
- **讀屏照樣念得出「第幾項、共幾項」**:每一列都標 `aria-posinset` / `aria-setsize`。沒畫的列不在 DOM,瀏覽器自己算會念成「共 20 項」(WAI-ARIA 1.2:全部都在 DOM 時才可以不標,<https://www.w3.org/TR/wai-aria-1.2/#aria-setsize>)。選單以一個 `DropdownMenuGroup` 為一份。
- **列要用本元件的列**:選單的列可以包一層自己的元件,裡面仍要是 `DropdownMenuItem` 這一族;同一種列(有沒有說明文字算兩種)當作一樣高,先估、畫出來再量。打字跳到項目靠 `children` 是字串或 `textValue`,包了自己的元件就把 `textValue` 一起傳出來。

**為什麼是選用而不是一律開**:頁內搜尋找不到、測試要先捲動,是每一份清單都要付的代價,一般長度的清單換不到東西。三家同樣預設不開、由產品決定:Cloudscape Select 的 `virtualScroll`(文件寫 500 個以下不建議開,<https://raw.githubusercontent.com/cloudscape-design/components/main/src/dropdown/interfaces.ts>)、React Aria 要自己包 `Virtualizer`(<https://react-aria.adobe.com/Virtualizer>)、MUI Autocomplete 由產品自己接(<https://raw.githubusercontent.com/mui/material-ui/master/docs/data/material/components/autocomplete/autocomplete.md>);反方是 Ant Design Select 預設就開(`virtual: true`,<https://raw.githubusercontent.com/ant-design/ant-design/master/components/select/index.en-US.md>)。參數名照 Cloudscape 的 `virtualScroll`。

開與不開的實測時間 → `governance/planning/2026-12-13-bl481-component-performance.md`「長清單虛擬化」。

閘:`scripts/gates/browser/escape-and-focus-contract-invariant.mjs` V-virtual 四列(對照:不開 → 每一列都在 DOM)。

---

## 遠端搜尋(`filterOption` / `onSearchChange`,2026-09-08 user 拍板「併」(原話開頭逐字「併，然後把所有 select menu 相關問題全部追根究底按著我們的結論處理完」,對話紀錄 b1e3fe19 第 103374 行;題目見 `governance/planning/2026-09-06-focus-and-drag-remediation.md`「AD36 第二批」);2026-09-09 抓資料中清舊清單 = user 原話「遠端搜尋時清掉舊選項，我覺得可以」,登記簿 UD-H14)

預設 `filterOption = true`:有搜尋列時在本機用搜尋字過濾 —— 浮層內搜尋框交給 cmdk(`shouldFilter`);搜尋字在觸發欄位(受控 `search`、本元件不畫搜尋框)時 cmdk 看不到那個字,由本元件自己過濾,**只有一條規則** `labelMatchesSearch`:選項 label 含關鍵字(去頭尾空白、不分大小寫,與建立列的同名判定同樣 trim);規則只住本元件,consumer 只傳完整 `options`(曾在兩處各寫一份而漂移的經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。已知落差(未處理;登記在待辦總帳 `governance/planning/2026-09-25-interaction-and-hover-remediation.md` OE28,狀態以那一列為準,本檔不另記):浮層內搜尋框的 cmdk 比對是模糊比對、而且連 `description` 與選項的 `value` 一起比(同樣去頭尾空白),觸發欄位內是 label 子字串 —— 同一個字在兩種位置可能得到不同結果。**遠端搜尋**(每打一個字向伺服器抓、伺服器已經過濾好)傳 `filterOption={false}`:對應 cmdk `shouldFilter={false}`(README「Filter/sort items manually? Yes. Pass `shouldFilter={false}`」),伺服器回什麼列什麼,不再被新的字二次過濾(本機過濾會把伺服器用別名命中的結果藏掉)。搜尋字由 `onSearchChange` 回呼(含清空),consumer 據此抓資料並切 `optionsLoading`。Select / Combobox / PeoplePicker 三個消費者都轉發(`select.tsx` / `combobox.tsx` / `people-picker.tsx`;Select 與 Combobox `searchIn='trigger'` 另把觸發點的搜尋字以受控 `search` 交給 SelectMenu,清單狀態機才分得出「關鍵字空」與「抓資料中」)。

**遠端模式的清單狀態機**(SSOT = `select-menu.tsx` 的 `visibleOptions`;三個消費者不另定義):

| 關鍵字 | `optionsLoading` | 清單顯示 | 訊息列(清單 0 筆時) |
|---|---|---|---|
| 空 | false | 有給 `suggestions` → 建議群組;沒給 → `options`(同樣加「建議」標題) | 0 筆 → 「輸入關鍵字搜尋」(`searchHintText`) |
| 空 | true | 有給 `suggestions` → 照列(建議是明確的部分清單);沒給 → 不顯示 `options` | 「載入選項中」 |
| 非空 | true | **不顯示舊選項** | 「載入選項中」 |
| 非空 | false | `options`(伺服器結果) | 0 筆 → 「沒有選項」(`emptyText`) |

**為什麼抓資料中清掉舊選項**(2026-09-09 user 原話「遠端搜尋時清掉舊選項,我覺得可以」;改 2026-07-04 Q3「不清空 stale options」的決定 —— Q3 對本機過濾仍成立):遠端結果跟舊關鍵字綁在一起,新關鍵字下舊清單是假結果。世界級第一手:Ant Design 官方示範每次抓都先清空(`setOptions([]); setFetching(true)`,轉圈放 `notFoundContent={fetching ? <Spin size="small" /> : 'No results found'}`,沒用 `loading` prop,`filterOption: false`,[select-users.tsx](https://github.com/ant-design/ant-design/blob/master/components/select/demo/select-users.tsx));Polaris Autocomplete 抓資料時藏掉選項只留載入列(`{optionsMarkup && (!loading || willLoadMoreResults) ? optionsMarkup : null}{loadingMarkup}`,[Autocomplete.tsx](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/Autocomplete/Autocomplete.tsx));react-select 非同步第一次搜尋同樣清空(`setPassEmptyOptions(!loadedInputValue)`,只有第一次載入後才留舊結果,[useAsync.ts](https://github.com/JedWatson/react-select/blob/master/packages/react-select/src/useAsync.ts))。由 DS 在 SelectMenu 內做,consumer 不必自己 `setOptions([])`。

**遠端搜尋沒有全選**:多選 footer 的全選按鈕在遠端模式不渲(清單永遠是部分選項,「全部」語意不成立)。

機械閘:`scripts/gates/browser/menu-message-row-invariant.mjs` M8(建議群組 → 打字 → 舊清單不見、載入列在轉、觸發點 / 搜尋列不轉圈 → 後端回來換結果 → 打不存在的字「沒有選項」→ 清掉關鍵字回到建議)+ M10(建議群組標題)+ M11(提示列)。

## Suggestions(建議群組)

遠端搜尋還沒打字時,選單不該是空的 —— 給一份**建議**(最近用過 / 常用 / 伺服器先給幾筆),consumer 傳 `suggestions`(`SelectMenuOption[]`;Select / Combobox 同名、型別走各自 extends 的 option schema,PeoplePicker 傳 `PersonValue[]` 自動轉)。

**根本原則(user 2026-09-09 原話)**:「若提供的選項並非全部而是部分選項，且只有一個群組，那需要有群組標題名叫Suggestion之類的，原則是要讓使用者明確知道實際上所有的選項不只選單上的內容，若消費者要自行客製化此選單也應基於此根本理念去客製化」。落地:

- **預設版型 = 一個群組 + 標題「建議」**(`suggestionsLabel`,可覆寫):沒填 `group` 的建議項目由 DS 自動包成有標題的群組(`select-menu.tsx` `groupedOptions`:預設群組在建議情境下必有標題)。群組標題經 cmdk `CommandGroup heading` → `role="group"` + `aria-labelledby`,AT 可感知(見「A11y 預設」)。
- **消費者自訂**:在建議項目上填 `group` + `groups`(「最近指派」「同團隊」)→ 每組都有標題;沒填 group 的仍歸「建議」。**不存在「沒有標題的部分清單」**:遠端模式關鍵字空時列出的任何東西(含沒給 `suggestions` 時退回的 `options`)都加標題。
- 建議還沒抓回來:`optionsLoading` → 一列「載入選項中」(見「Loading」)。
- 沒給建議、`options` 也空、也沒在載入:一列「輸入關鍵字搜尋」(`searchHintText`,可覆寫)—— **不是**「沒有選項」;沒給建議但 `options` 非空(且沒在抓)→ 列 options 並加「建議」標題(user:「只有實際上真的沒有任何選項可以選的時候才會顯示沒有結果的狀態」;文案「輸入關鍵字搜尋」為 AI 建議、user 未逐字拍板)。
- 關鍵字非空 → 換顯示 `options`(伺服器結果);清掉關鍵字 → 建議回來,不需重抓(DS 保存 `suggestions`)。
- 從建議選的值:Select / Combobox / PeoplePicker 回查 label 時同時查 `options` 與 `suggestions`(`select.tsx` `selectedOpt` / `combobox.tsx` `items` / `people-picker.tsx` `directory`)。
- 本機過濾(`filterOption` 預設 true)忽略 `suggestions`:完整清單不需要建議;要「Recent / All」分區用 `groups`(見「分組」)。

**API 命名(3 重 test,`references/naming-conventions.md`)**:候選 (a) `optionsPartial: boolean | string`(沿用 `options`,DS 只加標題;但關鍵字清空後 consumer 得自己把 `options` 換回建議)/ (b) `suggestions` + `suggestionsLabel`(獨立清單,DS 自己在關鍵字空時切回,consumer 零狀態管理)/ (c) `defaultOptions`(react-select 原名;但 DS 內 `default*` = uncontrolled 初始值(`defaultValue` / `defaultOpen`),同字異義,第 3 題不過)。**選 (b)**:(1) 對齊既有 `emptyText` / `loadingText` / `selectAllLabel` 的「名詞 + Label / Text」構詞;(2) ≥ 2 家世界級用 Suggestions 指這份清單:cmdk `Command.List` 的預設 aria-label 就是 "Suggestions"(dist `label:u="Suggestions"`,[cmdk](https://github.com/pacocoursey/cmdk)),MUI Autocomplete API 通篇稱 options 為 suggestions(「shows the loadingText in place of suggestions」,[API](https://mui.com/material-ui/api/autocomplete/));概念對應 react-select `defaultOptions`(「The default set of options to show before the user starts searching」,[useAsync.ts](https://github.com/JedWatson/react-select/blob/master/packages/react-select/src/useAsync.ts));(3) DS 內 `suggestions` 無他義(2026-09-09 grep 0 命中)。

**世界級對照(2026-09-09 第一手 WebFetch)**:

| 家 | 還沒打字 | 抓資料中 | 沒結果 |
|---|---|---|---|
| react-select Async([useAsync.ts](https://github.com/JedWatson/react-select/blob/master/packages/react-select/src/useAsync.ts)) | `defaultOptions`(部分清單;`true` 時自動抓 `loadOptions('')`) | 第一次搜尋 `passEmptyOptions` 清空;之後留舊 | `noOptionsMessage` |
| MUI Autocomplete([docs](https://mui.com/material-ui/react-autocomplete/) / [API](https://mui.com/material-ui/api/autocomplete/)) | 「Load on open」:「It displays a progress state as long as the network request is pending.」 | `loading`「shows the loadingText in place of suggestions (only if there are no suggestions to show…)」 | `noOptionsText`「Text to display when there are no options.」 |
| Polaris Autocomplete([Autocomplete.tsx](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/Autocomplete/Autocomplete.tsx)) | `listTitle`「Title of the list of options」→ 整份清單包成一個帶 `Listbox.Header` 的 `Listbox.Section`(單一群組有標題的先例) | `Listbox.Loading`,選項藏掉 | `emptyState` 只在 `options.length < 1 && !loading` |
| Ant Select([select-users.tsx](https://github.com/ant-design/ant-design/blob/master/components/select/demo/select-users.tsx)) | 空 | `setOptions([])` + `notFoundContent` Spin | `notFoundContent` 'No results found' |
| Slack 搜尋([help](https://slack.com/help/articles/202528808-Search-in-Slack)) | 「Click the search bar, then click the clock icon to show and hide your previous searches.」 | — | — |

其他產品與設計系統的同類標題(指派人建議、最近指派、@ 提及、搜尋建議):2026-09-09 官方頁抓取 404、JS 渲染空頁或未描述此行為,**未列入證據**(只作命名靈感,不作 cite)。

## Empty state

**2026-09-08 AI 建議、user 採納**(user 原話(逐字)「沒有結果的高度可以跟只有一列選項的時候一樣，我沒意見」,登記簿 UD-H11,對話紀錄 b1e3fe19 訊息 a1503de4;原話只說到「沒有結果的高度 = 一列選項」,「不是選項的列一律走 MenuItem 列幾何」的推廣是 AI 推導):選單裡不是選項的列一律走 MenuItem 的列幾何。搜尋無結果 / 打開就沒選項 → 一列 **`<MenuItem message>`**,由 `CommandEmpty` own(`command.tsx#CommandEmpty`:字串 children 自動包成 `MenuGroup` + `MenuItem message`),consumer 只傳文案;SelectMenu / AgentPanel 歷史清單 / CommandDialog / inline Command 全部同一份。

**訊息列規格**(`../Menu/menu-item.tsx#MenuItem` 的 `message` 分支;樣式 owner `../Menu/menu-item.spec.md`「Message row」):
- 非互動:`role="presentation"` + `pointer-events-none`;次要色 `text-fg-muted`;一般字重(medium 是群組標題的辨識訊號,訊息列不用);內容水平 + 垂直置中
- 列幾何與選項**完全相同**(`item-anatomy.tsx` `ROW_PADDING_BY_SIZE`,py 式子住 `../Field/field-wrapper.tsx` `fieldRowPaddingY`:`py = (field-height − 1lh) / 2`;字級 sm/md `text-body`、lg `text-body-lg`),所以一列高 = `--field-height-{size}`(sm 28 / md 32 / lg 36,`tokens/uiSize/uiSize.css` `:root` 段的 `--field-height-*`)
- 住在 `MenuGroup`(`py-2` 上下各 8px,`../Menu/menu-item.spec.md`「Group」):**md 浮層高 = 8 + 32 + 8 = 48px,與 1 筆結果等高**;sm 44 / lg 52。density 切換跟著 token 走
- **沒有任何最小高度**:舊的 `minRows` / `getMenuListMinHeight` 已移除(`../Field/field-types.ts`「Menu Empty-state Min Height(已退役)」註解);0 筆與 1 筆一樣高,不撐 3 列
- 不放圖示、**不用 `Empty` 元件**:Empty 是頁面 / 區塊層級「有解釋、可帶圖示與動作」的空狀態(`../Empty/empty.spec.md`「何時用」);選單裡的 0 筆只是一句提示

**文案(三態;user 原話(逐字)2026-09-08「確保消費端可覆寫即可，目前可以一致「No option」之類的文案」〔UD-H13〕、2026-09-09「總之，只有實際上真的沒有任何選項可以選的時候才會顯示沒有結果的狀態」〔UD-H14〕,對話紀錄 b1e3fe19;三句字樣由 AI 擬)**:一句到底、consumer 可覆寫。
- **「沒有選項」**(`emptyText`,對應 No options;PeoplePicker 預設「沒有人員」,`../PeoplePicker/people-picker.spec.md`「搜尋」):**只在真的沒有任何可選時** —— 本機過濾無結果、打開就沒選項、或遠端回傳空(關鍵字非空且沒在載入)。
- **「載入選項中」**(`loadingText`):`optionsLoading` 且清單裡沒有可顯示選項(見「Loading」)。
- **「輸入關鍵字搜尋」**(`searchHintText`):遠端搜尋、關鍵字空、沒有建議也沒在載入(見「Suggestions」)。

user 原話(2026-09-09):「只有實際上真的沒有任何選項可以選的時候才會顯示沒有結果的狀態」,並問這是不是能統一預設文案叫 No option 的原因。世界級對照:Polaris Autocomplete `emptyState` 只在 `options.length < 1 && !loading` 渲([Autocomplete.tsx](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/Autocomplete/Autocomplete.tsx));MUI `noOptionsText`「Text to display when there are no options.」([API](https://mui.com/material-ui/api/autocomplete/))。三列都是同一種 `MenuItem message`(「沒有選項」「輸入關鍵字搜尋」`role="presentation"`;載入列 `role="status"`),幾何同上。

**歷史**:同一題四次換皮(錨在 `command.tsx#CommandEmpty`),沿革原文 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。世界級對照(2026-09-08 逐行實查原始碼):MUI Autocomplete 的 `noOptions` / `loading` 都是一個 `padding: '14px 16px'` + `text.secondary` 的單列文字([Autocomplete.js](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Autocomplete/Autocomplete.js) `AutocompleteNoOptions` / `AutocompleteLoading`);react-select 的 `NoOptionsMessage` / `LoadingMessage` 共用 `noticeCSS`:`textAlign: 'center'`、`neutral40`、`padding: 8px 12px`(`baseUnit` = 4,[Menu.tsx](https://github.com/JedWatson/react-select/blob/master/packages/react-select/src/components/Menu.tsx) + [theme.ts](https://github.com/JedWatson/react-select/blob/master/packages/react-select/src/theme.ts));Ant Design 的 `-item-empty` 直接 spread 選項列的 `genItemStyle`(`minHeight: optionHeight` = `controlHeight`),只把色換成 `colorTextDisabled`([dropdown.ts](https://github.com/ant-design/ant-design/blob/master/components/select/style/dropdown.ts) + [token.ts](https://github.com/ant-design/ant-design/blob/master/components/select/style/token.ts))。三家都是「一行字 + 自家一列的留白」,**沒有任何一家撐 3 列**;本 DS 取 Ant 的做法——0 筆 = 一列選項的幾何。

- **Creatable 時**:即使搜尋無結果,仍顯示 create row 讓使用者補建選項(顯示條件見「Creatable」段)
- **非 creatable**:顯示 emptyText 提示使用者修改搜尋詞
- **SR 播報**(2026-07-05 D4;2026-09-08 搬進 Command):0 筆經 `CommandEmptyStatus`(visually-hidden `role="status"` + `aria-live="polite"`,`command.tsx#CommandEmptyStatus`)播報 emptyText——訊息列本身與 cmdk CommandEmpty 都是 `role="presentation"`,SR 原本聽不到 0 結果;loading 則由可見的 `CommandLoading` 訊息列自帶 `role="status"` 播報文字,`CommandEmptyStatus` 在 loading 時不重複播(`command.tsx#CommandEmptyStatus` 的 `loading` 分支)。SSOT 在 Command 一處,SelectMenu / Select / Combobox / PeoplePicker 全體受益。

---

## Loading（2026-05-15 audit B 加;2026-09-09:兩件事 = user 原話「但這跟選單的內容讀取是兩件事欸」;拆成兩個字 = AI 建議、user 採納「Props改名照你建議」）

| Prop | 意思 | 指示 | owner |
|---|---|---|---|
| `optionsLoading`(SelectMenu;Select / Combobox / PeoplePicker 同名轉發) | **選項清單**在抓 | **只在選單內**:清單裡沒有任何可顯示的選項時,Empty 槽渲 `<CommandLoading label={loadingText} />`(`select-menu.tsx`;`command.tsx` `CommandLoading`)= 與「沒有結果」同一種 `MenuItem message` 訊息列,前綴槽放列圖示尺寸的轉圈(`ICON_SIZE[size]`:sm/md 16、lg 20)+ 可見文字(預設「載入選項中」,可覆寫),`role="status"` 直接播報;listbox `aria-busy`。**觸發點 / 搜尋列不轉圈** | 本 spec |
| `loading`(Select / Combobox / PeoplePicker;SelectMenu 沒有) | **這個值**在讀取 / 驗證 / 儲存 | 觸發點右側、ChevronDown 左邊列圖示尺寸轉圈 + 觸發點 `aria-busy`,與 Input `loading` 的 endAction 槽同義;選單照常可開可選 | `../Field/field-controls.spec.md`「Loading state」 |

**為什麼拆成兩個字**:2026-09-08 一個 `loading` 同時表達兩件事,結果是同一時刻兩顆轉圈(user 抓到),用條件式互斥只是遮症狀;DS 內 `loading` 早被 Field 家族佔走(M23:DS canonical 優先於 MUI / Ant 的 `loading`、react-select 的 `isLoading`),選項載入改名 `optionsLoading`(3 重 test:對齊 `options` prop;世界級無直接對照 —— MUI Autocomplete / Ant Select 叫 `loading`([Autocomplete.d.ts#L378](https://github.com/mui/material-ui/blob/34d78acfd16dfe3426c0b2c7d9f94b7fb930f5f8/packages/mui-material/src/Autocomplete/Autocomplete.d.ts#L378)、[select/index.en-US.md#L87](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/select/index.en-US.md#L87))、react-select 叫 `isLoading`(https://cdn.jsdelivr.net/npm/react-select@5.10.2/dist/declarations/src/Select.d.ts),但它們沒有 Field 家族那個值層級 `loading`;DS 內無他義)。user 2026-09-09 原話:「Props改名照你建議，確保符合我們一致的設計語言且不違背世界級的設計即可」。

**選項載入的指示為什麼只在選單內**:MUI Autocomplete `loading`:「If `true`, the component is in a loading state. This shows the `loadingText` in place of suggestions (only if there are no suggestions to show, for example `options` are empty).」([API](https://mui.com/material-ui/api/autocomplete/));Polaris Autocomplete `loading` → 清單內 `Listbox.Loading`,TextField 不轉([Autocomplete.tsx](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/Autocomplete/Autocomplete.tsx));Ant 官方示範把 Spin 放 `notFoundContent`、不用 `loading` prop([select-users.tsx](https://github.com/ant-design/ant-design/blob/master/components/select/demo/select-users.tsx))。2026-09-08 的 (a)「搜尋列右側每次抓都亮」與觸發點為選項轉圈 **退役**;`CommandInput` 的 `loading` prop 同日移除(唯一消費者是 SelectMenu)。

**本機 vs 遠端**:本機過濾(`filterOption` 預設 true)已有選項時保留顯示、選單不關、沒有任何轉圈(MUI Autocomplete 只在 `renderedOptions.length === 0` 才渲 `loadingText`,[Autocomplete.js](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Autocomplete/Autocomplete.js) `AutocompleteLoading` 分支;react-select `renderMenu` 先 `hasOptions()` 畫選項,[Select.tsx](https://github.com/JedWatson/react-select/blob/master/packages/react-select/src/Select.tsx));遠端搜尋抓資料中舊選項不顯示 → 載入列必然可見(見「遠端搜尋」)。

**仍不經 Empty**(`../Empty/empty.spec.md`「禁止事項」spinner-only loading 不用 Empty);載入列幾何同「Empty state」(md 48px = 8 + 32 + 8)。

---

## 禁止事項

- ❌ 欄位觸發卻直接在 JSX 用 `<SelectMenu>`——透過外層元件（Select / Combobox / PeoplePicker）消費(按鈕觸發才直接用,見「何時用」)
- ❌ 跳過 SelectMenu 自建 Popover + Command 組合——會漂移出共用 layout 與 item-layout 規則(2026-12-03 前行事曆「來源」就是這樣手拼的,列內距 16 跟 SelectMenu 的 12 不同)
- ❌ 不搭配 trigger 使用——SelectMenu 是浮層，一定需要觸發元件(欄位或按鈕)
- ❌ `footer` 放提交按鈕(套用 / 儲存)——要草稿就是面板(`../Popover/popover.spec.md`「按鈕彈出的清單」)
- ❌ 超過 50 個選項不開搜尋(見「何時開搜尋」)
- ❌ 分組少於 2 組——分組本身是視覺成本,只有一組等於沒分組。**例外(皆為無標題的結構性群組,不是「分組」)**:(a) 遠端搜尋關鍵字空時的建議清單是「部分選項」,一組也必有標題「建議」,見「Suggestions」;(b) **可建立列**——單獨一列自成一組,靠群組的自動分隔線與選項隔開;(c) **「不限」列**——同 (b),只是在最上面(2026-09-18 補 (b)(c) 的經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)
- ❌ 遠端搜尋關鍵字空時只列部分選項卻不加群組標題——使用者會以為選項只有這些
- ❌ 用觸發點 / 搜尋列的轉圈表達「選項在抓」——那顆轉圈是 Field 家族 `loading`(這個值在處理);選項載入只在選單內(`optionsLoading`)
- ❌ 遠端搜尋還沒打字就顯示「沒有選項」——要嘛建議、要嘛載入列、要嘛「輸入關鍵字搜尋」

---

## 邊界案例

- **Disabled option**:individual MenuItem 透過 `disabled?: boolean` 控制(SelectMenu primitive option contract)。視覺繼承 `MenuItem` SSOT:text → `text-fg-disabled`(M24)、無 hover bg、`aria-disabled="true"`、Enter / click 不觸發 onChange、鍵盤導覽自動 skip。**例外:帶 `disabledReason` 的停用選項**方向鍵停得到、不能選,停到或滑過時原因出在選項右側(Tooltip),讀屏固定念;原因不寫進 `description`(user 2026-11-28「我指的是原因可能不適合出現在選項內」;行為 owner `../Command/command.spec.md`「邊界案例」Disabled item,BL-003)。滑鼠從可選項移到停用項(兩種都算)→ 沒有任何一項反白、`Enter` 不選(與 DropdownMenu 一致;owner `../Command/command.spec.md`「邊界案例」「滑鼠移到停用項上:清掉反白」,BL-134)。
- **Disabled trigger**:trigger 由 consumer(Select / Combobox / PeoplePicker)的 `disabled` prop own,本元件不獨立 disable trigger。
- **Loading**:已 codify(見「Loading」段):`optionsLoading` 且無可顯示選項時 Empty 槽渲 `CommandLoading` 訊息列(列圖示尺寸轉圈 + loadingText);本機過濾舊選項保留、遠端搜尋抓資料中舊選項不顯示;觸發點 / 搜尋列不轉圈;選單不關。
- **Empty**:已 codify(見「Empty state」段),真的沒有任何可選 + 非 creatable 時渲一列 `MenuItem message` 的 emptyText(與 1 筆結果等高,無最小高度);creatable 時保留 create row(可鍵盤選取)。
- **遠端搜尋、關鍵字空**:有 `suggestions` → 建議群組(必有標題;此時即使 `optionsLoading` 也照列建議,不顯示載入列 —— 建議是明確的部分清單);沒有 `suggestions` 但有 `options` 且沒在抓 → 列 options 並加「建議」標題(也是部分清單;在抓時只剩載入列,不列舊 options);兩者都沒有且沒在抓 → 提示列「輸入關鍵字搜尋」,不是「沒有選項」;都沒有且在抓 → 載入列(見「Suggestions」與「遠端搜尋」狀態表)。
- **遠端搜尋、抓資料中、creatable**:不顯示建立列 —— 結果還沒回來,不能判斷要不要建立;同名防重複連 `suggestions` 一起查(建議也是真實選項)。
- **遠端搜尋、多選**:footer 全選按鈕不渲(部分清單)。
- **Creatable + search 與既有選項完全同名**(忽略大小寫):create row 隱藏(防重複建立,`select-menu.tsx#showCreate`);選取既有選項為唯一路徑。
- **Dark mode**:走 Popover / MenuItem semantic token 自動 adapt。
- **Density**:row height 由 `MenuItem` SSOT 控(sm/md/lg);SelectMenu 不獨立 own density。
- **大量選項(> 100)**:先靠搜尋或遠端搜尋收斂;真的上千個、開得慢 → `virtualScroll`(見「長清單只畫看得到的列」)。

---

## 為何無 ColorMatrix

SelectMenu 是**多區塊 composite primitive**,色彩全數消費 DS semantic token、不新增 token;但 2026-07-05 D4 後互動色的 **owner 分層**如下(修正舊述「視覺完全繼承內層 primitive」):

- **surface / border / elevation**:`PopoverContent` 自設 `bg-surface-raised` + `border-border` + `--elevation-200`(`select-menu.tsx#SelectMenu` 的 `PopoverContent`)。
- **hover / selected 互動 bg**:owner 是**外層 cmdk `CommandItem`** —— 反白依**反白來歷**分流(滑鼠移過搬的 `data-[selected=true]:bg-neutral-hover` = hover;鍵盤搬的 `data-[selected=true]:focus-ring-inset` = 游標畫框、不上底色,滑鼠停留列的底色一起消失、項目無 `hover:`;`hooks/use-input-modality.ts` `useCursorMover`;focus-canonical 規則一「兩類元件」+ 規則二,user 2026-09-09 拍板 + 下午三問,原話見 `../Menu/menu-item.spec.md`「狀態」表「鍵盤焦點／游標」列〔UD-D11〕)+ 單選 persistent selected `bg-neutral-selected`;**選中 × 疊加走 `item-anatomy.spec.md`「選中 × 互動疊加」格(2026-08-11)**:滑鼠 hover 釘住不變、鍵盤游標的框疊在選中底色上(2026-09-07 起,鏡射 DropdownMenu 同格)。
- **內層 `MenuItem`**:強制 `!bg-transparent` 純視覺排版(`../Command/command.tsx#CommandItem`;選項列與 create 列都走它),不 own 互動 bg。

**無 ColorMatrix 的理由不變**:上述全是既有 token family(`neutral-hover / neutral-selected`,與 DropdownMenu / MenuItem 同組;鍵盤游標(選中與否)一律走框不走底色),SelectMenu 不擁有獨立色彩決策;加 ColorMatrix 只會重複 MenuItem / DropdownMenu / Popover 的矩陣。

對應 anatomy story:保留 `Overview` / `Inspector` / `SizeMatrix` / `StateBehavior`,額外追加元件特有的 `ModeMatrix`(single / multi / searchable / creatable / grouped 等功能組合矩陣,這是 SelectMenu 真正的決策面向——取代 ColorMatrix)。

---

## 元件封裝慣例例外說明(稽核第 9 維)

SelectMenu 是 **composite**(Popover trigger + Command search + 滾動 MenuItem list + 浮動 surface),純 declarative API。**套 `forwardRef` 簽名但 ref 不附著、無 `...props` spread**(DS 元件結構統一 forwardRef + displayName,`ds-canonical/rules/ui-development.md`「結構」;`select-menu.tsx#SelectMenu` 上方的 rationale)([來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/content/docs/%28root%29/tailwind-v4.mdx#L13)、[來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/select.tsx#L8-L11)):

- **沒有單一 DOM root 可 ref**:trigger / search input / list / content portal 各自 DOM tree 離散
- **`...props` spread 目標不明**:composite 的 root wrapper 只是 control 容器,spread 到那裡 consumer 無從預期作用
- **API 邊界明確**:SelectMenu 暴露「選值」語意(value / onValueChange / options / mode),不暴露 DOM 細節
- **`className` 合併到 PopoverContent**(contextually 最接近 user-facing surface)

`displayName = 'SelectMenu'` 保留。若 consumer 需要 DOM-level 控制(custom trigger / portal / search input ref),改用底層 Popover + Command 自組。

`asChild` 不支援(composite 非 Slot-compat)。

---

## Option schema 增項紀錄

- `iconClassName?`(2026-07-08):option icon 染色通道(status 類彩色選項;WM 戰役——原窄 schema 逼 consumer 手刻 bare trigger)。disabled 色仍勝出(menu-item.tsx 順序保證)。
- `startContent?`(2026-11-26,workspace F 組 F4-2):選項前綴的自訂節點(例:工作項類型的色塊方塊),轉給 MenuItem 的 `startContent`;與 `icon` / `avatar` 三選一(`../Menu/menu-item.spec.md`「❌ `startIcon` / `avatar` / `startContent` 三者不可同時使用」),節點尺寸 = `ICON_SIZE[size]`,方塊本身每種 size 的規格待 C5 定案。Select 欄位上的已選值前綴跟著選中項畫(`../Select/select.spec.md` 圖示對照表)。
- **包裝元件的轉換只住一處**(2026-11-26):Select / Combobox 把自己的選項轉成 `SelectMenuOption` 一律呼叫 `select-menu.tsx` 的 `toSelectMenuOption`(鍵表 `SELECT_MENU_OPTION_KEYS` 逐鍵照抄 + 型別斷言:`SelectMenuOption` 新增欄位卻沒加進鍵表,`npm run build:lib` 紅)。之前兩邊各寫一份手寫物件,兩份都漏轉 `iconClassName`,TypeScript 結構型別不報錯。Select tag 模式不給前綴圖形(`suppressPrefixIcon`,`icon` 與 `startContent` 一起收)。
- **Tag 類別色不進 primitive schema**(2026-11-25,AI 推導):選項要帶 Tag 類別色時用 Select 的 wrapper 專屬欄位 `tagVariant`(`CategoricalColor`;`../Select/select.spec.md`「tag 模式」),選單列經 `renderLabel` 畫成 Tag。只有 Select 的 tag 顯示畫類別色(Combobox / PeoplePicker 的 Tag 不畫),所以 Tag 的顏色不上擴到 `SelectMenuOption`。
- `checkboxColor?`(2026-12-03 BL-213):多選列的**勾選框**類別色(`CategoricalHue`),轉給 MenuItem 的同名欄位(`../Menu/menu-item.tsx` `checkboxColor`)—— 跟上一條的 Tag 顏色是兩件事:這是 MenuItem 這個列 primitive 本來就有的欄位,SelectMenu 包它就要逐一轉傳(M30(b));勾選框同時當顏色圖例(行事曆「來源」)。單選沒有勾選框,不作用。選項的資料形狀與 `toSelectMenuOption` 2026-12-03 搬到 `select-menu-option.ts`(本體超過檔案上限;`select-menu.tsx` 轉出,import 路徑不變)。

## 相關

- `../Menu/menu-item.spec.md` — 選項 row 的 item-layout 共用規則（SelectMenu 消費 MenuItem）
- `../Popover/popover.tsx` — 浮動容器（SelectMenu 消費）
- `../Command/command.tsx` — cmdk 搜尋 + 鍵盤導覽（SelectMenu 消費）
- `../Empty/empty.spec.md` — 2026-09-08 起 SelectMenu **不再消費 Empty**(選單訊息列走 MenuItem message);留此連結只為近親分界(Empty = 頁面 / 區塊層級空狀態)
- `../Select/select.spec.md` — 主要消費者之一（searchable 時切換到 SelectMenu）
- `../Combobox/combobox.spec.md` — 主要消費者之一（searchable 多選時切換到 SelectMenu）
- `../PeoplePicker/people-picker.spec.md` — 永遠使用 SelectMenu 的消費者
- `../../patterns/element-anatomy/item-anatomy.spec.md` — item-layout pattern（MenuItem 繼承）

## A11y 預設

**Focus**:欄位外框的焦點指示(含關閉時的觸發器、自己的浮層開著時、唯讀態)照 `../Field/field.spec.md`「A11y 預設」Focus 段,本元件不重述(owner = `ds-canonical/references/focus-canonical.md` 規則二「Field 家族控件本身」列 + 「唯讀的 Field 控件」列)。閘:`virtual-cursor-modality-invariant.mjs` G / H 段。 非搜尋模式開啟時 DOM 焦點落在清單 `[cmdk-list]`(`handleNonSearchableAutoFocus`),cmdk 殼與 `[cmdk-list]` 都寫了 `outline-none`(@focus-suppress A,承擔者 = CommandItem 的 `data-[selected=true]:focus-ring-inset`)。

**ARIA / Pattern**:基於 `cmdk` library a11y(combobox / listbox / option role + aria-activedescendant)。詳 [cmdk a11y](https://cmdk.paco.me/#accessibility)。選項 row 的內層 `MenuItem` 傳 `role="presentation"`(cmdk CommandItem 是唯一 option 節點,避免 option 巢狀 option + 內外 `aria-selected` 語意相反;鏡射 DropdownMenu canonical,2026-07-05 D4)。分組標題走 cmdk `CommandGroup heading`(自動產 `cmdk-group-heading` id,選項容器 `role="group"` + `aria-labelledby` 指向之,AT 可感知);combobox accessible name 來自 `Command label`(= `searchAriaLabel`,default「搜尋選項」,僅 searchable 時傳)，與可見 `searchPlaceholder` 分離；listbox 容器經 cmdk `List label` 預設「選項」取代 cmdk 內建英文 "Suggestions"(2026-07-06)。多選 footer 的全選是**普通命令按鈕**(`<Button>`),**標籤隨狀態變**(未全選「全選」/ 已全選「取消全選」)、**不加 `aria-pressed`** —— W3C 按鈕規範(<https://www.w3.org/WAI/ARIA/apg/patterns/button/>)逐字「it is critical the label on a toggle does not change when its state changes」,標籤會變與 `aria-pressed` 兩條路互斥,本 DS 選前者(標籤隨狀態變 = 2026-09-17 user 自己的提案,原話(逐字)「只是該按鈕只會有兩種狀態，一種是選取全部，一種是取消選取全部，視情況調整該按鈕的狀態」,對話紀錄 b1e3fe19 第 155469 行;同日 user「選A」〔UD-H15〕,前一則 AI 訊息寫的 A 案 = 照 user 的提案「`SurfaceFooter` + 左側一顆兩態按鈕(全選 / 取消全選)」。不加 `aria-pressed`、兩條路取前者是 AI 推導)。2026-07-05 D4 那版的 `role="checkbox"` + `aria-checked="mixed"` 隨之退場:它當初是為了讓一個 `<div>` 列可聚焦且不留孤兒 `role="option"`,換成真的 `<button>` 後兩個問題都不存在。「部分選取」不另設狀態槽也不補計數(user 2026-09-17:選了幾個在欄位本體一目了然,溢出還有數字提示)。空狀態經 visually-hidden `role="status"` + `aria-live="polite"` live region(`CommandEmptyStatus`)對 SR 播報(文字跟可見訊息列同步:「沒有選項」或「輸入關鍵字搜尋」),loading 由可見的 `CommandLoading` 訊息列 `role="status"` 播報(cmdk CommandEmpty 與訊息列都是 `role="presentation"`,SR 原本聽不到;2026-07-05 D4,2026-09-08 搬進 Command)。建議群組的標題「建議」走同一套 cmdk `CommandGroup heading`(`role="group"` + `aria-labelledby`,2026-09-09),AT 讀到的是「建議,群組」而不是一份匿名清單。

**Keyboard 行為**:

- Tab — focus trigger(選單關著時)
- Enter / Space — 開啟 menu(trigger 由 consumer 經 `PopoverTrigger asChild` 提供,開啟行為由 consumer trigger 負責:Select / Combobox 的 trigger 是 `role="combobox"` 容器,自綁 Enter / Space handler 觸發開啟;若 consumer 用 DS `<Button>`(native button)則由 native click 觸發)
- ↑/↓ — 導覽 options(menu 開啟後)
- Enter — 選擇(不可打字時 Space 與 Enter 相同,見下方 Space 列);滑鼠點選與 Enter 結果相同,焦點與關鍵字的去留見下方 **Focus** 段與「搜尋關鍵字何時保留、何時清空」;輸入法組字中的 Enter 是選字,不選(見下方「輸入法組字中」)
- 字母鍵 — type-ahead 過濾(search 模式)
- 字母鍵,**焦點在觸發欄位本身**(不是搜尋框;Tab 進來、`Esc` 收起、Select 選完 / 清空之後焦點停在這裡)、清單關著 — **打開清單,這個字進搜尋框**(欄位內 / 浮層內兩種位置都是;Select `searchable`、Combobox / PeoplePicker 可搜尋時)。輸入法的第一鍵(`keyCode` 229 / `Process`)同樣把焦點交給搜尋框,接著的組字落在搜尋框裡;空白鍵維持「打開清單」、不打進關鍵字;帶 Ctrl / ⌘ / Alt 的是快捷鍵、不算(2026-10-07,待辦總帳 K3;user 2026-10-06 同上句。2026-10-06 前這時打的字沒有人接 —— 「可打字搜尋的下拉」同一類欄位一個有反應、一個沒反應,`ds-canonical/references/keyboard-model-canonical.md` 上表)。依據:W3C 可打字下拉範例「Printable Characters: … Types the character in the textbox.」(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/combobox/examples/combobox-autocomplete-list.html#L295-L300>)。實作 `select-menu-keyboard.ts` `routeTypingToSearch`(同步打開清單、焦點交給搜尋框、不擋這一下的預設 —— 字落進已握著焦點的搜尋框)。**輸入法第一鍵的已知限制(AI 推導,真機待驗)**:瀏覽器在不能打字的元素上多半不啟用輸入法,注音第一鍵可能以英文字母送進搜尋框;根治是讓搜尋框自己當 combobox、焦點永遠落在能打字的框上(待辦總帳 OE27,另案)。
- `Backspace`,**關鍵字空白時** — **等於按「最後一個值」的 ×**(2026-10-07,待辦總帳 K1;user 2026-10-06「可以跟」= 跟 MUI / rc-select / react-select 三家):多選刪最後一個 Tag(`../Combobox/combobox.spec.md`「Tag 操作」);只選「不限」時刪掉「不限」、回到未選(`./select-menu-unrestricted.spec.md` 互斥第 3 條);Select 單選**只在 `clearable` 時**清值(必須有值的欄位不開 clearable,`../Select/select.spec.md`「何時開 clearable」—— Backspace 不做出 × 做不到的事;MUI 一般單選同樣要求沒有關掉清除功能 `!disableClearable`(<https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/useAutocomplete/useAutocomplete.js#L1217-L1222>),react-select 單選要 `isClearable`(<https://github.com/JedWatson/react-select/blob/052e864b4990a67c4ee416851c34d1eb7b58267b/packages/react-select/src/Select.tsx#L1597-L1610>),rc-select 單選不刪(刪值條件含 `multiple`,<https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/BaseSelect/index.tsx#L503-L530>))。三家「關鍵字空白才刪最後一個」的條件:MUI `inputValue === ''`(<https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/useAutocomplete/useAutocomplete.js#L1096-L1118>)、rc-select `!mergedSearchValue`(同上 rc-select 連結)、react-select `if (inputValue) return`(同上 react-select 連結)。有關鍵字時只刪字。焦點在搜尋框或觸發欄位本身都算(欄位上的按鈕不算),刪完焦點不動、清單開關不變。**按住連發不連刪**:刪到關鍵字空了之後的連發不接著刪值,放開再按一下才刪(判準 `KeyboardEvent.repeat`;三家只有 rc-select 擋:按住刪關鍵字時刪到空後 250ms 內的 Backspace 不刪值 —— <https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/BaseSelect/index.tsx#L475-L480>、`setClearLock` <https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/BaseSelect/index.tsx#L501-L506>、鎖的時長 <https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/hooks/useLock.ts#L9-L30>)。組字中不刪。刪掉時讀屏念「已移除『X』」(polite 播報區 `select-menu-removal-status.tsx`;焦點沒動,不念的話聽不到少了一個;react-select 念「option X, deselected.」<https://github.com/JedWatson/react-select/blob/052e864b4990a67c4ee416851c34d1eb7b58267b/packages/react-select/src/accessibility/index.ts#L134-L137>)。那句話只在它還是現況時掛著:值又變了、焦點離開欄位就清空(react-select 的播報區同樣只在欄位有焦點時有內容 <https://github.com/JedWatson/react-select/blob/052e864b4990a67c4ee416851c34d1eb7b58267b/packages/react-select/src/components/LiveRegion.tsx#L213-L220>;2026-10-07 驗證回報:修前刪掉「日本」再選「美國」,欄位裡仍寫著「已移除『日本』」,讀屏逐字瀏覽會讀到過期句子)。其中「Select 單選只在 clearable 時清值」「按住不連刪」「讀屏念『已移除「X」』」三項是 AI 依三家原始碼推導、user 沒有表示同意或反對(待辦總帳 K1 / R2 行為變化清單)。範圍:Combobox / PeoplePicker 多選,搜尋框在觸發欄位內(`searchIn='trigger'`)時焦點在搜尋框或欄位本身都算;**兩者的預設是浮層內搜尋(`searchIn='menu'`)**(不可搜尋的 Combobox 同一路),兩格分開定(待辦 K1b,2026-10-13):(a) **清單關著、焦點在欄位本身**按 `Backspace` = 刪最後一個值 —— 與 user 2026-10-06「可以跟」核准的那一格是同一個情境(焦點在握著值的欄位上、沒有關鍵字;MUI / rc-select / react-select 的刪值都發生在握著值的那個欄位上),連發 / 組字 / 播報規則同上;(b) **焦點在浮層裡的搜尋框**按 `Backspace` 只刪字、不刪值 —— 不做:三家都沒有「浮層裡的搜尋框刪欄位上的值」這種做法(搜尋框在另一個 portal、跟 Tag 不相鄰)。(a) 歸到 10-06 那一格是 AI 依情境判讀(焦點位置、關鍵字皆同),不是 user 另外說過一句話。**Select 單選**(`clearable`,可搜尋與否皆同):搜尋框在觸發欄位內,焦點在搜尋框或欄位本身都算;不可搜尋時清單開著焦點在浮層裡,所以是「清單關著、焦點在欄位本身」那一格(與上面 (a) 同一個情境;2026-10-21 r1b fields F3 補進範圍 —— 修前程式只認可搜尋的 Select)。實作 `select-menu-keyboard.ts` `isRemoveLastValueKey`。
- Tab / Shift+Tab(menu 開啟 + **單選**)— **選定反白那一項**(已是目前值就不重發 `onValueChange`;反白在建立列 / 沒有反白時只收起,Tab 不替使用者建立新選項)→ **收起** → 焦點落到**觸發欄位的下一個 / 上一個**可 Tab 元素,也就是「選單關著時從觸發欄位按 Tab / Shift+Tab 會到的同一格」;觸發欄位在對話框 / 小面板(`role="dialog"`)裡時只在那一層裡走、到邊緣繞回(那一層的 Tab 留在裡面,見 `../Popover/popover.spec.md`「A11y 預設」)。依據:W3C 單選下拉範例 Tab 列「Sets the value to the content of the focused option in the listbox. / Closes the listbox. / Performs the default action, moving focus to the next focusable element.」(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/combobox/examples/combobox-select-only.html#L187-L199>),Shift+Tab 同樣選定 —— 該範例在觸發欄位失焦時選定、不分方向(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/combobox/examples/js/select-only.js#L249-L260>);Fluent 單選 `case 'Tab': !multiselect && activeOption && selectOption(e, activeOption);`(<https://github.com/microsoft/fluentui/blob/d27922755bebae866d9ffe86b7da44c27ec801ee/packages/react-components/react-combobox/library/src/utils/useTriggerSlot.ts#L198-L200>)。來源:待辦總帳 `governance/planning/2026-09-25-interaction-and-hover-remediation.md` B11(user #25 附條件同意 + #32 一致性原則;單選下拉與選單一起改屬 AI 依一致性推導,user 可於預覽否決)。實作 `select-menu-keyboard.ts` `useSelectMenuPopupKeys`;「下一格」與選單同一份 `../../lib/focus-after-trigger.ts`(2026-09-26 兩份合一):頁面上已經沒有下一格時,焦點**留在觸發欄位**(與 `DropdownMenu` 同一句,`ds-canonical/references/keyboard-model-canonical.md`「彈出框開著時的 Tab 與 Esc」;2026-09-26 前這裡交還瀏覽器,會落在 Radix 關閉動畫期間仍掛在 `<body>` 首尾的隱形焦點護欄上)
- Space(menu 開啟 + **單選、不可打字**)— **選這一項**,與 Enter 相同:選定反白那一項 → 收起 → 焦點回觸發欄位(2026-09-26 待辦總帳 L7 第 1 條,主線定義「不能打字的選項清單,Enter 與空白鍵都是選這一項」;同意 = 同帳〇節「09-26 同意清單回覆」)。依據:W3C 單選下拉範例「Listbox Popup」表 Space 列與 Enter 列逐字相同「Sets the value to the content of the focused option in the listbox. / Closes the listbox. / Sets visual focus on the combobox.」(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/combobox/examples/combobox-select-only.html#L177-L186>)。可打字時空白鍵是打字,不選。實作 `select-menu-keyboard.ts` `useSelectMenuPopupKeys`
- Space(menu 開啟 + **多選、不可打字**)— **勾選 / 取消反白的那一項**,與 Enter 相同,清單不收起;焦點在全選按鈕時是按那顆按鈕(2026-12-22;user 對此題回「看怎樣符合我們一致的ds設計語言且不違背世界級的設計就照你建議」)。依據:W3C 多選清單「Space: changes the selection state of the focused option.」(<https://www.w3.org/WAI/ARIA/apg/patterns/listbox/>)。實作同上一條
- Tab / Shift+Tab(menu 開啟 + **多選**)— **行為不變:Tab 在面板裡繞圈**(浮層內搜尋框 → 清單捲動區 → footer 的全選按鈕 → 回到第一格;全選按鈕是真的 `<button>`,天生在 Tab 序裡;它在 CommandList 之外、非 cmdk-item,cmdk 方向鍵導覽不涵蓋)。多選面板裡有搜尋框 / 全選鈕、DOM 焦點會進到面板,是 W3C 的 dialog 型彈出,照對話框規則把 Tab 留在裡面(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/combobox/combobox-pattern.html#L391>、<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/dialog-modal/dialog-modal-pattern.html#L29-L30>)。焦點停在開啟時的程式落點(清單 `[cmdk-list]`,tabIndex -1)時也一樣留在面板裡 —— 2026-09-25 前這一格按 Shift+Tab 會照 DOM 順序跳到**頁尾**並關掉面板(浮層掛在 body 最後;R15 實測)。搜尋框在觸發欄位內(Combobox `searchIn='trigger'`)時焦點不在面板裡,Tab 照 DOM 順序走:頁面上觸發欄位後面還有可 Tab 的元素 → 走到那裡、面板隨焦點離開而關;觸發欄位已是頁面最後一格 → 下一格是掛在 body 最後的浮層(清單捲動區 → 全選鈕),進去之後在浮層裡繞圈(2026-09-30 實測,Radix FocusScope `loop`)。清單型的標準形狀(欄位內輸入框自己是 `role="combobox"`、清單不進 Tab 序)是另一件結構工作,已登記:待辦總帳 `governance/planning/2026-09-25-interaction-and-hover-remediation.md` OE27
- Enter / Space(focus 在全選按鈕)— 切換全選 / 全清。瀏覽器原生按鈕行為,不需自寫 handler;cmdk root 的 Enter 只對 `[cmdk-item]` 的反白項派送,不會重複觸發
- Esc — 關閉

**觸發欄位宣告的彈出型別**(owner = consumer trigger,Select / Combobox 各自宣告;2026-09-25 B11「多選下拉(有全選)行為不變、只改宣告」):宣告必須等於「開著時 Tab 怎麼走」—— Tab 收起、往頁面下一格走(清單型)= `aria-haspopup="listbox"`(Select / PeoplePicker 單選、Combobox `searchIn='trigger'`);Tab 在面板裡繞圈(對話框型,面板裡有搜尋框 / 全選鈕、DOM 焦點進到面板)= `aria-haspopup="dialog"`(Combobox `searchIn='menu'`、PeoplePicker 多選預設)。已知落差(未處理,另登記):不可打字的 Select 開啟時 DOM 焦點進到浮層的清單,而 W3C 單選下拉範例是焦點留在觸發欄位、由觸發欄位的 `aria-activedescendant` 指向選項(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/combobox/examples/js/select-only.js#L327-L328>)。W3C:popup 不是 listbox 時 `aria-haspopup` 要寫出型別(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/combobox/combobox-pattern.html#L410-L411>),dialog 型「DOM focus moves into the dialog」(同檔 #L395)。

**Focus**:浮層開啟時反白(`aria-activedescendant` 指的那一項,不是 DOM 焦點)落在第一個 / 已選選項。DOM 焦點的**開啟時落點**有三種:浮層內搜尋框(`searchable`);觸發欄位內的搜尋框(consumer 以 `onOpenAutoFocus` 放進去:Select `searchable`、Combobox / PeoplePicker `searchIn='trigger'`);不可打字時清單 `[cmdk-list]`(`handleNonSearchableAutoFocus`),讓 cmdk 內建方向鍵 / Enter / Home / End 導覽生效,而且反白的 `aria-activedescendant` 就寫在握著焦點的這個元素上,讀屏一打開就念得出反白的是哪一項(0.1.0-beta.168 前落在 cmdk 殼,要先按一次方向鍵)。選項是 `role="option"`、無 tabIndex,DOM 焦點不落在選項上。這三種落點是全欄位家族「打開時焦點去哪」在本元件的落地,規則住 `../Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」三。

**滑鼠點選項 = 按 `Enter`:DOM 焦點不離開搜尋框**(2026-09-30 user 同意,原話「其他部分我覺得”可以”」;同意的範圍是「浮層開著時,滑鼠點清單裡的選項」這一件)。機制住 Command 根(`../Command/command.spec.md`「A11y 預設」指標那一條),本元件與 Select / Combobox / PeoplePicker 都不另寫。

**延伸到清單與欄位的其他位置**(AI 推導 —— 同一條不變式「搜尋框握著焦點時,按同一個 combobox 的零件只做動作、不換焦點」的其餘位置;依 rc-select 整份清單擋 mousedown(<https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/OptionList.tsx#L79-L81>)、選取區按在輸入框以外也擋(<https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/SelectInput/index.tsx#L182-L209>),MUI 清單「Prevent blur」(<https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/useAutocomplete/useAutocomplete.js#L1472-L1479>)、根元素 `handleMouseDown` 按在輸入框以外就擋(<https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/useAutocomplete/useAutocomplete.js#L1316-L1329>)):搜尋框握著焦點時,下列位置按下滑鼠也不搬 DOM 焦點,click 照常動作:
- 清單裡不是控件的地方:建立列、「不限」列、群組標題、訊息列、選項裡的頭像、清單捲軸(Command 根,同上)。
- 觸發欄位上的東西:Tag ×、一鍵清空 ×、Tag 本體、欄位空白處、箭頭(Select / Combobox 觸發欄位的 `onMouseDown`,判準共用 `../../lib/pointer-press.ts` `keepFocusOnPointerPress`;搜尋框在欄位內或浮層內都算)。
- Combobox「+N」浮出清單裡的 Tag × 與卡片本身:浮出清單是隱藏的那幾個 Tag,與欄位上的 Tag 是同一個控件的零件。它掛在另一個 portal(`../OverflowIndicator/overflow-indicator.tsx`),觸發欄位 `onMouseDown` 的 DOM 包含判斷看不到它 → Combobox 在卡片上掛同一支判準(`onContentMouseDown`,container = 那張卡;`../Combobox/combobox.tsx` `keepSearchFocus`)。按卡片本身(不是 ×)**選單也不關、關鍵字不動**:由觸發欄位的開關負責(見下方「觸發欄位的開關」;2026-10-01 前按卡片空白處 / 隱藏 Tag 的字,浮層內搜尋時選單關掉、焦點回觸發區,欄位內搜尋時選單關掉、關鍵字被清,實測)。卡片裡的名片頭像另開的名片(ProfileCard,有自己的動作鈕)的焦點不算在這條,照原生;按它同樣不會把選單關掉(同一條開關規則)。
- 搜尋框在觸發欄位內(清單型:DOM 焦點的主人是欄位內搜尋框,清單靠它的 `aria-activedescendant`)時,浮層 footer 的全選鈕 —— 它是可 Tab 的按鈕(觸發欄位是頁面最後一格時 Tab 會照 DOM 順序走進浮層,見上方 Keyboard 多選 Tab 列),但滑鼠按它是在同一個控件上下指令,不換焦點的主人。

**例外:搜尋框在浮層內**(對話框型,Tab 在面板裡繞圈,見上方 Keyboard 多選 Tab 列)時,浮層裡的真控件照原生拿焦點 —— footer 的全選鈕、列上的按鈕與搜尋框在同一個 Tab 序上(W3C dialog 型「DOM focus moves into the dialog」,<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/combobox/combobox-pattern.html#L395>)。

**觸發欄位的開關只認按在觸發欄位 DOM 裡的 click**(2026-10-01,AI 推導 —— 為了修上面「+N」卡片本身 / 名片把選單關掉的 bug;關著時按它們不再打開選單是同一條規則的另一面,見下方「兩個方向同一條」):portal 只搬 DOM,React 的 click 仍照元件樹冒泡(React 文件「Events from portals propagate according to the React tree rather than the DOM tree」,<https://github.com/reactjs/react.dev/blob/75ef18a9172e4c100b5d5650ae14c395c5c8ef42/src/content/reference/react-dom/createPortal.md#L61>)。觸發欄位裡的頭像名片、「+N」浮出清單都是掛在 body 的另一層,按在上面的 click 會冒到觸發欄位的開關(Radix `PopoverTrigger` 的 `onClick` 開關,<https://github.com/radix-ui/primitives/blob/d8b1ffadc6fe0bd2486816751953dfadf14b3357/packages/react/popover/src/popover.tsx#L151>)。本元件的 `PopoverTrigger` 只讓「click 的 target 在觸發欄位 DOM 裡」的那一下開關選單(`select-menu.tsx` `handleTriggerClick` / `handlePopoverOpenChange`;判斷同 `../TreeView/tree-view.tsx` `handleKeyDownCapture`「DOM 上不在這棵樹裡的一律不管」),Select / Combobox / PeoplePicker 都經這裡,不另寫。
- **不擋事件**:Radix 的開關只認 `preventDefault`(`composeEventHandlers` 看 `defaultPrevented`,<https://github.com/radix-ui/primitives/blob/d8b1ffadc6fe0bd2486816751953dfadf14b3357/packages/core/primitive/src/primitive.tsx#L11-L19>),那會連卡片裡連結的預設動作一起擋;所以只讓這一次開關不生效,click 照常往上冒 —— 觸發欄位的祖先(例:DataTable 儲存格)收到的跟以前一樣。選單裡選項頭像的名片不經過這個開關(浮層不是觸發欄位的子樹),照舊。
- **兩個方向同一條**:開著時按名片 / 「+N」卡片不關選單、關鍵字不動;關著時按觸發欄位頭像的名片 / 「+N」卡片不再打開選單(2026-10-01 前會打開,是同一個冒泡的副作用)。
- 焦點不在這條管:按名片空白處,焦點照原生落到 body(名片不是本控件的零件,見上方「+N」那一列最後一句)。
- **按在觸發欄位 DOM 裡的 click,開著時關不關**(2026-12-09):不能打字 → 切換;能打字的單選(Select 可搜尋、PeoplePicker 單人)→ 不關;能打字的多選(`searchIn='trigger'`)→ 框裡有字不關、沒字切換;欄位內搜尋框本身也照這條(2026-12-09 前它自己標成「欄位自己的零件」、點它一律只開不關)。規則住 `../Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」一,判準 `../../lib/pointer-press.ts` `fieldClickToggles`(`handleTriggerClick` 呼叫);同樣只讓這一次開關不生效、不擋事件。

選完之後:

| 搜尋框位置 × 選取模式 | 選一項(滑鼠點選 = `Enter`)之後 | DOM 焦點 | 關鍵字 |
|---|---|---|---|
| 浮層內 × 多選(Combobox 預設、PeoplePicker 多選預設) | 浮層不關 | 留在浮層內搜尋框,接著打的字直接進搜尋框 | 保留 |
| 觸發欄位內 × 多選(Combobox / PeoplePicker `searchIn='trigger'`) | 浮層不關 | 留在觸發欄位內的搜尋框。**空值與有值同一條**:第一次選(空 → 有值)、在清單裡取消最後一項(有值 → 空)都不換輸入框、不掉焦點(該框恆在,`../Combobox/combobox.spec.md`「邊界案例」Empty) | 清空 |
| 觸發欄位內 × 單選(Select `searchable`、PeoplePicker 單選) | 收起 | 回觸發欄位(輸入框隨收起卸載) | 隨關閉清空 |
| 浮層內 × 單選(只有直接用本元件時) | 收起 | 回觸發點 | 隨關閉清空 |
| 不可打字 × 單選 | 收起 | 回觸發欄位 | — |
| 不可打字 × 多選(DataTable 多選儲存格、篩選值) | 浮層不關 | 仍在浮層裡:滑鼠點選後落在 `[cmdk-list]`(cmdk 原生行為,方向鍵照常;這裡沒有 combobox 握著焦點,指標那一條不適用) | — |

按清單以外的地方(一格一個狀態疊加,M5;每一格 2026-09-30 在建置好的 Storybook 實測,量具 = 真滑鼠按下 / 放開與真鍵盤,讀 `document.activeElement`):

| 按下的東西 | 浮層內 × 多選 | 觸發欄位內 × 多選 | 觸發欄位內 × 單選 | 不可打字 |
|---|---|---|---|---|
| 欄位上的 Tag ×(滑鼠,浮層開著;可打字時已打了關鍵字) | 移除該項;焦點留在浮層內搜尋框、關鍵字不動、浮層不關 | 移除該項;焦點留在欄位內搜尋框、關鍵字不動、浮層不關 | —(單選沒有 Tag) | 照原生:焦點到那顆 ×,移除後交給下一顆 × → 前一顆 → 觸發欄位 |
| 「+N」浮出清單裡的 Tag ×(滑鼠;浮層開著、已打了關鍵字) | 同上一列:移除該項;焦點留在浮層內搜尋框、關鍵字不動、浮層不關 | 同上一列:焦點留在欄位內搜尋框 | —(單選沒有 Tag) | 照原生:焦點到那顆 ×,移除後交回觸發欄位(卡片裡的 × 不在欄位的 Tag 接力序上);不掉到 body |
| footer 的全選 / 取消全選(滑鼠) | 照原生:焦點移到那顆鈕(面板 Tab 序上,見上方例外) | 焦點留在欄位內搜尋框,接著打的字直接進去 | —(單選沒有全選) | 照原生:焦點移到那顆鈕 |
| 一鍵清空 ×(滑鼠,浮層開著) | 清空(值與關鍵字);焦點留在浮層內搜尋框 | 清空(值與關鍵字);焦點留在欄位內搜尋框 | 清空(值與關鍵字)、**收起**(2026-12-09 起,`../Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」二);焦點回觸發欄位 | 照原生:焦點到 ×,清空後交回觸發欄位;單選收起、多選不收 |
| Tag ×(鍵盤,浮層關著、Tab 走到 ×) | 下一顆 × → 前一顆 → 觸發欄位(`../Combobox/combobox.spec.md`「Tag 操作」) | 下一顆 × → 前一顆 → 欄位內搜尋框 | — | 同浮層內 |
| 一鍵清空 ×(鍵盤,浮層關著) | 交回觸發欄位 | 交回欄位內搜尋框 | 交回觸發欄位 | 交回觸發欄位 |
| 浮層開著時用指標按過觸發欄位上的東西(×、Tag ×、搜尋框本身),之後按 `Esc` / `Enter` 收起 | 焦點回觸發欄位 | 焦點回觸發欄位(與直接按 `Esc` 同一個落點) | 焦點回觸發欄位 | 焦點回觸發欄位 |

按鈕隨動作卸載時的交接只有一支:`../Field/field-wrapper.tsx` `keepFieldFocusBeforeUnmount`(焦點在要卸載的按鈕上才交給 owner;不在就不動);Tag × 的接力住全 DS 一支 `../../lib/collection-removal-focus.ts` `focusAfterCollectionRemoval`(2026-10-01 由 Combobox / FileUpload / AgentPanel 輸入盒三份收成),+N 浮出清單裡的 × 也走它(PeoplePicker 的頭像 Tag 經 `renderHiddenTag` 的第二個參數同一條路,2026-09-30 前它自己呼叫 onChange、跳過接力)。上表各格的修前實測 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

**指標按在觸發欄位上不算「按在外面」**(2026-10-07,待辦總帳 K3 同批):Radix 非 modal Popover 只要沒被擋,就把按在浮層以外的指標記成「互動過外面」—— 觸發欄位本身也算外面(它自己再擋關閉,但記號已設),之後用 `Esc` / `Enter` 收起時就不把焦點還給觸發欄位(<https://github.com/radix-ui/primitives/blob/4a49a34316fa8068389ed0f8619383af1bfd734b/packages/react/popover/src/popover.tsx#L350-L372>;本 repo 裝的 1.1.15 同一段在 `@radix-ui/react-popover/dist/index.mjs` 的 `onCloseAutoFocus` / `onInteractOutside`)。修前上表最後一列:Select 與浮層內搜尋的焦點掉到頁面上(搜尋框隨收起卸載),欄位內搜尋的焦點停在搜尋框、與直接按 `Esc` 的落點不同(2026-10-06 實測;違 `../Select/select.spec.md`「Clearable」清除後焦點)。本元件 `onInteractOutside` 把「指標按在觸發欄位裡」擋掉(判準 `select-menu-keyboard.ts` `isPointerOnTrigger`,同 `../../lib/overlay-focus-return.ts` 非 modal 那條:只有「指標按在浮層與開啟者以外的地方」才算按在外面);只認指標,鍵盤 Tab 走到欄位上的 × 維持原樣。同一支也擋「按在欄位自己掛在另一層的零件上」(上方「+N」那一列的卡片與卡片裡的名片):判準 `../../lib/composite-field-focus.ts` `useOwnTreeEvents` —— **零件 = 觸發欄位的元件樹**(這一下事件有沒有經過觸發欄位;「+N」卡與名片在 DOM 上掛在 body,在元件樹上是觸發欄位的子孫);裝著欄位的 Popover 面板(DataTable 排序 / 篩選面板)是祖先、同一個面板裡的另一個欄位(連同它的「+N」卡)是兄弟,都不是零件 —— 點面板空白、點面板裡的下一格、點另一個欄位的「+N」卡都是外面,選單照 Radix 關、畫面上同時開著的選單 ≤ 1(2026-11-03;修前認的是「任何一個 Radix popper 殼」,面板自己也是 popper 殼 → 點面板不關、可同時開好幾個,user 2026-10-30 回報;閘 `scripts/gates/browser/overlay-nested-dismiss-invariant.mjs`)**範圍守住下一段括號那一格**:欄位內搜尋框握著焦點時點欄位收起,焦點留在搜尋框 —— 由 `overlay-focus-return.ts` 的 (a′) 明說(焦點本來就在開啟者裡、指標收起 → 不搬)。**焦點被 modal 停到外框上也不算「互動過外面」**(2026-12-04,b160 審查 N9 同批):Dialog / Sheet 裡的可搜尋 Select 選定後,欄位內搜尋框隨收起卸載、modal 的 FocusScope 把焦點停到對話框外框 —— 那是焦點掉了,`returnFocusToOpener` 以同檔 `isFocusLost` 判定後自己還給觸發欄位(修前鍵盤、滑鼠選定後焦點都留在外框;閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-select-pick-in-dialog)。

**收起後焦點回觸發點的長相**:收起若是指標造成的(最近一次輸入是按在浮層裡或觸發點上的指標:滑鼠點選項、點觸發欄位收起),焦點還給觸發點時明說 `focusVisible: false`,不畫鍵盤框(Combobox 欄位內搜尋框握著焦點、框裡沒字時點欄位收起,焦點本來就留在欄位裡的搜尋框、不必還;實測;框裡有字時點欄位不收,見上方「按在觸發欄位 DOM 裡的 click,開著時關不關」);鍵盤收起(`Enter` / `Esc`)照瀏覽器規則(Button 觸發畫框、Field 家族觸發只有邊框轉色)。為什麼要明說:搜尋框是文字輸入,永遠帶 `:focus-visible`,瀏覽器對「程式把焦點從它移走」的規則是新的那一個也給框(CSS Selectors 4 `:focus-visible` 啟發式,<https://github.com/w3c/csswg-drafts/blob/main/selectors-4/Overview.bs>);修法前沒有這件事,是因為 mousedown 先把焦點交給了 `[cmdk-list]`(指標聚焦、不給框)。實測(Chromium 147):打字後滑鼠點選項,本元件 Button 觸發(檢閱器「In progress」)與 AgentPanel 歷史標題冒出 2px 框 → 修後不帶 `:focus-visible`。實作 = `../../lib/overlay-focus-return.ts` `returnFocusToOpener`(本元件 PopoverContent 的 `onCloseAutoFocus` 在 Tab 收起的處理之後呼叫;全 DS「浮層關閉後焦點還給開啟者」只有這一支:AgentPanel 歷史浮層、`DialogContent` / `SheetContent` / FileViewer 的預設(`useTriggerlessFocusReturn`,含 `CommandDialog`)、Sidebar 的 Menu 左側浮層、DatePicker 可打字欄位與區間、AgentPanel 入口鈕右鍵選單同用;2026-10-14 前的「Sidebar 窄版抽屜 / AppShell 窄版側欄」已隨 768 斷點退場)。已知限制:`focusVisible` 選項 Chrome / Edge 145、Firefox 104、Safari 18.4 起支援(MDN browser-compat-data `focus.options_focusVisible_parameter`,<https://github.com/mdn/browser-compat-data/blob/main/api/HTMLElement.json>),更舊的引擎忽略它 → 觸發點畫上鍵盤框(與鍵盤收起同長相,操作不受影響)。

關鍵字那一欄的完整事件表住「搜尋關鍵字何時保留、何時清空」;收起後按 `Tab` / `Esc` / 點外面的走向住 `ds-canonical/references/keyboard-model-canonical.md`「彈出框開著時的 Tab 與 Esc」。選完 / Esc 關閉時焦點回觸發欄位;**單選按 Tab 收起時焦點走到下一格、不回 trigger**(Radix 關閉後「還焦點給 trigger」那一步由 `onCloseAutoFocus` 擋掉,否則關閉動畫結束後會把焦點搶回來)。

- 依據:W3C「DOM Focus is maintained on the combobox and the assistive technology focus is moved within the listbox using `aria-activedescendant`」(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/combobox/combobox-pattern.html#L211>)、「When a descendant of a listbox, grid, or tree popup is focused, DOM focus remains on the combobox」(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/combobox/combobox-pattern.html#L420>)。
- 世界級同一做法(滑鼠按下選項不搶焦點):Ant Design rc-select 清單 `onMouseDown` → `preventDefault()`(<https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/OptionList.tsx#L79-L81>);MUI listbox「// Prevent blur」(<https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/useAutocomplete/useAutocomplete.js#L1472-L1479>);react-select `onMenuMouseDown` → `preventDefault()` + `focusInput()`(<https://github.com/JedWatson/react-select/blob/052e864b4990a67c4ee416851c34d1eb7b58267b/packages/react-select/src/Select.tsx#L1290-L1296>);Polaris 選項「prevents lost of focus on Textfield」(<https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Listbox/components/Option/Option.tsx#L63-L66>);Headless UI 選項 mousedown「This keeps the input focused」(<https://github.com/tailwindlabs/headlessui/blob/d13526d02a2de92c4ad7b62c15cd980636543fe2/packages/%40headlessui-react/src/components/combobox/combobox.tsx#L1492-L1497>);Primer 焦點落到選項時送回輸入框(<https://github.com/primer/behaviors/blob/2bf9d423b288aabb192fe3e6e8d968dec636e798/src/focus-zone.ts#L700-L709>)。DS 內先例:`../Field/field-wrapper.tsx` `focusFieldInputFromChrome` 同樣在 mousedown 擋預設、焦點不離開輸入處(`../Input/input.spec.md`「點外框 = 點輸入處」),兩者共用「哪些東西自有行為」的判準 `../../lib/pointer-press.ts`。

**焦點所在的那個搜尋框必須帶 `aria-activedescendant`,指向目前反白選項的 id**(兩種位置都一樣;依據同上 W3C #L211 / #L420;2026-09-30 user 同意「其他部分我覺得”可以”」):浮層開著且有反白時必為該選項的 id,清單 0 筆、沒有反白時不寫,浮層關閉(清單卸載)時移除 —— id 必須指向 DOM 裡真的存在的節點。反白 id 只有一個來源:Command 根讀 `[cmdk-item][data-selected="true"]`(`../Command/command.spec.md`「A11y 預設」);浮層內搜尋框由 Command 自己寫,觸發欄位內的搜尋框經本元件 `onActiveOptionChange` 交給 consumer 的 `useActiveDescendant(inputRef)`(`select-menu-keyboard.ts`,Select / Combobox 共用)。少了它螢幕報讀器在開啟、打字過濾時念不到反白項(修前實測 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。

**觸發欄位內的搜尋框另帶 `aria-controls` = 清單(`[cmdk-list]`,`role="listbox"`)的 id,與 `aria-autocomplete="list"`**:ARIA 1.2 對 `aria-activedescendant` 的 MUST —— 指到的元素必須是焦點元素的後代,或焦點元素是 combobox / textbox / searchbox 而且 `aria-controls` 指到支援 `aria-activedescendant` 的元素(<https://www.w3.org/TR/wai-aria-1.2/#aria-activedescendant>)。那顆輸入框是 textbox、清單在浮層 portal 裡(不是它的後代);外層 `div[role=combobox]` 的 `aria-controls` 指的是浮層殼(`role="dialog"`,不支援 `aria-activedescendant`),補不上這一層。兩個屬性同一個來源、同一支寫法(`../Command/command.tsx` `applyListboxRelation`),清單卸載時一起移除;`aria-autocomplete="list"` 與浮層內 `[cmdk-input]` 同宣告(打字會過濾清單)。**不加 `aria-expanded`**:textbox 不支援這個屬性,展開狀態由外層 `role="combobox"` 宣告。讓輸入框自己成為 `role="combobox"`(W3C 可打字 combobox 的標準形狀)是另一件事,已另登記。

**輸入法組字中**:觸發欄位(Select / Combobox)與欄位內搜尋框按的 `Enter` / 空白 / 方向鍵 / `Esc` 是在選字,不開關選單、不轉送給清單(`forwardKeyToListbox` 與觸發欄位 `onKeyDown` 開頭都先問 `../../lib/ime-composition.ts` `isImeComposing`,全 DS 一支);浮層內搜尋框由 cmdk 自己的組字判斷與 Command 根同一支判準把關。**`Esc` 另有一層**:Radix 的 Esc 監聽掛在 document 捕獲階段、只看 `event.key`(<https://github.com/radix-ui/primitives/blob/d8b1ffadc6fe0bd2486816751953dfadf14b3357/packages/react/use-escape-keydown/src/use-escape-keydown.tsx#L14-L19>),元件自己的 `onKeyDown` 擋不到它 —— 由浮層那一層的 `PopoverContent`(`../Popover/popover.tsx`)`onEscapeKeyDown` 經 `../../lib/overlay-escape.ts` `withOverlayEscape` 擋掉(組字判斷是它的第一步;Dialog / Sheet / FileViewer 同一支,不另留一支)。修前經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

機械閘:`scripts/gates/browser/searchable-menu-focus-invariant.mjs`(`ci.yml` verify-browser-searchable-menu-focus)—— 候選 story 從 Storybook index 讀,家族 = 本元件 + 自己宣告 `searchable` / `searchIn` prop 的包裝元件(從原始碼 import 推導)+ Command 的直接使用者(自己 import Command 而且渲染 `<CommandInput` 的元件:AgentPanel 歷史浮層,加上 Command 自己的 `CommandDialog`);逐一真的用滑鼠點開每個觸發點、看 DOM 判型(欄位內 / 浮層內 × 單選 / 多選,四型與直接使用者都要量到),量上面三張表的焦點(按下的當下與放開之後)、點完接著打字、`aria-activedescendant` 指向反白列而且關聯得上(後代或 `aria-controls` 的 listbox)、關鍵字去留、單選指標挑選收起後觸發點不帶 `:focus-visible`、Tag × / 「+N」浮出清單裡的 × 與卡片本身 / 全選不搬焦點也不關選單(按完接著打的字進得去)、選單關著按浮出清單裡的 × 焦點不掉到 body、欄位內多選 Tag 排滿後打的字看得全、欄位內搜尋打了比整列還長的字時搜尋框停在整列寬並捲動(`../Combobox/combobox.spec.md`「欄位內搜尋框的寬度」)、打了字後滑鼠按一鍵清空連關鍵字一起清、鍵盤一鍵清空焦點留在欄位、組字中的 `Enter` 不選、組字中的 `Esc`(`isComposing` 與 `keyCode` 229 兩型)不關選單而同一條派發路徑的一般 `Esc` 照樣關,以及 Combobox `searchIn='trigger'` 空值時的搜尋框。`--selftest` 在頁面上把修法逐一拆掉(選項 mousedown 搶焦點 / 輸入框寫不上 `aria-activedescendant` / 空值藏起搜尋框 / 還焦點的 `focusVisible: false` 被吃掉 / 欄位內搜尋框的 `aria-controls` 被拿掉 / 觸發欄位 mousedown 搶焦點 / 清空前的焦點交接被吃掉 / 鍵盤事件看不出組字 / 浮出清單 mousedown 搶焦點 / 浮出清單移除後的焦點交接被吃掉 / 欄位內搜尋框的量尺不算數 / 組字中的 `Esc` 被當成一般 `Esc` / 欄位內搜尋框那一格的寬沒有上限),每一組都必須紅在指定的型(含直接使用者);一鍵清空連關鍵字一起清(React state)與按卡片本身不關選單(React 合成事件的冒泡)頁面上拆不掉,以判定表必紅 + 對修前建置實跑必紅為證。

欄位上的按鍵(Keyboard 段的 `Backspace` 與「焦點在觸發欄位本身時打字」兩列、「一鍵清空之後反白回第一列」、上表最後一列「按過觸發欄位上的東西再收起」)與值的讓位(`./select-menu-unrestricted.spec.md`「欄位顯示」欄位內搜尋框那一條、`../PeoplePicker/people-picker.spec.md` §C)另一支閘:`scripts/gates/browser/searchable-field-keys-invariant.mjs`(`ci.yml` verify-browser-searchable-fields)—— 46 列逐格量(2026-10-13 加 K1b 浮層內搜尋清單關著 / 開著兩格與 PeoplePicker 多人預設、K7 單選依內容寬打開不變寬;含守住上一段括號那一格、點外面不搶焦點、空白鍵只打開、連發 / 組字中不刪等對照列;播報字值變了 / 離開欄位就清空;讓位不改欄寬),輸入法第一鍵用 CDP 真的組字;`--selftest` = 判定表 + 九組在頁面上拆掉修法(Backspace 到不了元件 / 播報字清掉後又被放回去 / 欄位本身的字到不了元件 / 清空後的反白搬移被擋 / 按在觸發欄位上又被記成按在外面 / 值的文字打開後不讓位 / 讓位後留下寬的量尺被拿掉 / 多人 1 位那一格又跟搜尋框平分空間 / 單選搜尋框那一格的量尺被拿掉),各自紅在自己那一族、對照列全程綠;對修前建置實跑紅在每一族。

**驗證**:Storybook a11y addon panel 應 0 critical violation;鍵盤完整可操作(無需滑鼠)。WCAG AA contrast ≥ 4.5:1(text)/ 3:1(UI)。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `calendar-parts.spec.md`
- `combobox.spec.md`
- `command.spec.md`
- `data-table.spec.md`
- `dropdown-menu.spec.md`
- `empty.spec.md`
- `field-controls.spec.md`
- `field-interaction.spec.md`
- `menu-item.spec.md`
- `overflow-indicator.spec.md`
- `people-picker.spec.md`
- `popover.spec.md`
- `select-menu-unrestricted.spec.md`
- `select.spec.md`
