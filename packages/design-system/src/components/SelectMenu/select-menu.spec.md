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

本檔規則的外部對照連結、修前實測與逐次沿革 → `governance/archive/2026-12-23-spec-moved/select-menu.md`,內文不逐條再指。

### 做新的選單類元件,照這張表找答案

浮層裡是「從一組值裡挑」的清單,先看能不能直接用本元件(下方「何時用」);不能、要另做時,每一題照同一個答案:

| 要決定的事 | 答案 | 規則住處 |
|---|---|---|
| 面板多寬 | 下限 = max(觸發點寬, 240px, `minWidth`),上限 = 視窗寬 − 2rem | 「架構」視覺 vs 語意 |
| 面板多高 | 最後一列切在半列,放不下就在清單裡捲;搜尋框與底部不跟著捲 | 「架構」清單的高度上限 |
| 一列長怎樣、多高 | 走 MenuItem,不自製列 | `../Menu/menu-item.spec.md` |
| 選了怎麼標 | 單選 = 整列選中底色;多選 = 列首勾選框 | `../Menu/menu-item.spec.md`「選中指示器」 |
| 選完收不收 | 單選收、多選不收 | 「單選 vs 多選」 |
| 要不要搜尋框、打的字何時清 | 看選項數;看搜尋框位置與收不收 | 「何時開搜尋」「搜尋關鍵字何時保留、何時清空」 |
| 沒有選項、載入中、載入失敗 | 一列訊息,跟一列選項一樣高 | 「Empty state」「Loading」「載入失敗」 |
| 鍵盤、焦點、讀屏 | 焦點停在搜尋框(沒有就停在清單),方向鍵移反白 | 「A11y 預設」 |
| 手機 | 跟桌機同一份,不改走原生選單 | 「架構」手機 |

## Controlled-only rationale(Dim 26)

只有選值採 controlled-only:誰需要保存選取結果，就由誰接收 `onValueChange` —— 透過欄位開選單時是 Select、Combobox 或 PeoplePicker,直接用按鈕開清單時是使用端自己。

開關支援雙模式（`select-menu.tsx#SelectMenuProps`）:只傳 `onOpenChange` 時,通知不能取代內部狀態更新,否則選單將無法開啟。家族狀態分工與擴充條件見 `../Field/field-controls.spec.md`「選值控件的狀態 API 共同理由」。

## 何時用 / 何時不用

**觸發點是欄位 → 用外層選值元件;觸發點是按鈕 → 直接用 SelectMenu**(2026-12-03 BL-213 起公開)。按鈕彈出的清單該用 DropdownMenu、SelectMenu 還是面板,判準只住 `../Popover/popover.spec.md`「按鈕彈出的清單:選單、選單型清單、面板」—— 本表只列 SelectMenu 這一格怎麼用。

| 場景 | 正確做法 |
|------|---------|
| 人員選擇器（搜尋 + Avatar）| 用 `PeoplePicker`（內部消費 SelectMenu）|
| 大量選項單選 + 搜尋 | 用 `Select` with `searchable`|
| 大量選項多選 + 搜尋 | 用 `Combobox` with `searchable`|
| 可建立新選項（creatable tag）| 多選 `Combobox` + `creatable`;單選 `Select` + `searchable` + `creatable` |
| **按鈕觸發、從一組值裡挑、勾了就生效,而且需要選單項以外的東西**(搜尋框、底部按鈕)| **直接用 `<SelectMenu>`**:`children` = 觸發按鈕(`Button`)、附加動作走 `footer`、全選沒有意義時 `showSelectAll={false}`、勾選框要當顏色圖例時選項帶 `checkboxColor`。例:行事曆「來源」(`../Calendar/calendar.stories.tsx`「多個來源」)|
| 欄位觸發卻直接用 `<SelectMenu>` | ❌ **禁止**——失去外層 Select / Combobox / PeoplePicker 的 Field 整合、trigger 行為、state 管理 |
| 點了就執行一個動作,不留下選取的值 | 不是 SelectMenu → `DropdownMenu`(點完即關)|

### 消費者

- `../Select/select.tsx`、`../Combobox/combobox.tsx` — 清單（直接 import）
- `../PeoplePicker/people-picker.tsx` — 人員選擇（永遠可搜尋;**間接消費** — wrap Select / Combobox,見 `people-picker.spec.md`「實作基礎」）
- `../Calendar/calendar.stories.tsx` — 按鈕觸發、直接用:「多個來源」範例的「來源」、「側欄:導覽小月曆與來源」範例的＋(單選,`suggestions` + 色票;BL-838)

### 何時開搜尋

選項數量的門檻只寫在這裡(Select / Combobox / Command 指過來;user 2026-12-22「06-008照你建議」):

| 選項數 | 搜尋框 |
|---|---|
| ≤ 5 | 不開 |
| 6–50 | 建議開 |
| > 50 | 一定要開 |

數量是起點;選項名稱是代碼、編號這類捲著找不到的,再少也開;名稱是一般詞、順著捲就掃得完的(例:12 個月份)可以不開(判準住 `../Select/select.spec.md`「Searchable 開啟判斷」)。

## 架構

```
Popover（浮動容器，handle 展開 / 定位）
  └─ Command（cmdk — 搜尋 + 鍵盤導覽）
       ├─ 搜尋框（DS `CommandInput`;`searchable` 才顯示,不為選項載入轉圈）
       ├─ CommandList（捲動區）
       │    └─ CommandGroup（分組標題;0 筆選項的群組不畫）
       │         └─ MenuItem（選項 row，消費 item-layout）
       ├─ CommandEmpty（一列訊息,清單裡沒有任何可顯示的選項時才出現;放在 CommandList 外,因為 axe 不允許 listbox 內有非 option 子元素）
       └─ SurfaceFooter（全選鈕 → `footer` 放的產品按鈕）
```

清單由上到下:「不限」列 → 沒填 `group` 的選項 → 各群組(照 `groups` 的順序)→ 建立列。

**底部的產品按鈕(`footer`)與全選鈕**(2026-12-03 BL-213):兩者都是 `Button` tertiary sm、同一排靠左,右側永遠空(SelectMenu 沒有提交類;順序 owner `../../patterns/overlay-surface/overlay-surface.spec.md`「選取類浮層的 footer 內容順序」)。

| | 全選鈕 | `footer`(排在全選之後)|
|---|---|---|
| 何時出現 | 多選、本機清單、沒在搜尋、至少有一個沒停用的選項,而且 `showSelectAll`(預設 true)| 有給就一直在,搜尋中也在 |
| 做什麼 | 沒選滿 →「全選」:沒停用的選項全部加進值,已選的順序不動;已選滿 →「取消全選」:沒停用的選項全部拿掉 | 只放**附加動作**:「新增來源」開對話框、「管理…」換頁 |
| 不做什麼 | 「全選」「取消全選」都不碰停用的選項:沒選的不會選到,已選的留著 | **不放提交**(套用 / 儲存):要按套用才生效 = 要草稿 → 面板(`../Popover/popover.spec.md`「按鈕彈出的清單」第 1 步)|

- 底部的左右內距跟列同一行 `px-[var(--item-px,var(--field-px))]`:本元件沒有標題列,內容左邊界就是列(判準 owner `../../patterns/overlay-surface/overlay-surface.spec.md`「要對齊誰」;閘 `scripts/gates/browser/overlay-footer-gutter-invariant.mjs`)。
- **API 命名紀錄**:`footer` 同 DS `AppShell` `footer`、Atlassian PopupSelect(<https://atlassian.design/components/select/popup-select/code>)與 Ant Design Transfer(<https://ant.design/components/transfer>)的 `footer`;`showSelectAll` 照 DS 既有 `show*` 布林(`showTime` / `showSeconds` / `showWeekNumbers`),同 Primer SelectPanel(<https://github.com/primer/react/blob/657b86cfa4bce61eff6298df759de5f4a627f5b6/packages/react/src/SelectPanel/SelectPanel.tsx#L176-L181>)與 Ant Design Transfer 的 `showSelectAll`。按鈕觸發不另開元件:同一個 SelectMenu 加參數就做得到。

**定位**:`sideOffset`、`align` 與放不下時怎麼改擺只照 `../../tokens/elevation/elevation.spec.md`「擺放」(`align` = 第 2 條「由 DS 判的(欄位類選單)」)。SelectMenu 不自訂浮層定位規則;`align` 參數不傳 = DS 判(Select / Combobox / PeoplePicker 不開這個參數)。

**視覺 vs 語意(面板多寬)**:

- 下限 = `max(觸發點寬, 240px, minWidth)`:觸發點 ≥ 240px 時面板與它同寬,較窄時擴到 240px。`minWidth` **只能把下限往上拉**(規則住 `../../../ds-canonical/references/props-naming.md`「尺寸參數」第 8 條);Select / Combobox / PeoplePicker 都把同名參數轉到這裡。
- 上限 = 視窗寬 − 2rem(`../../tokens/elevation/overlay-geometry.ts` `OVERLAY_VIEWPORT_MAX_WIDTH`)。兩者衝突時下限優先(CSS `min-width` 勝過 `max-width`);閘 `scripts/gates/browser/overlay-height-cap-invariant.mjs` W 列。
- 為什麼是 240、比動作選單(DropdownMenu 180)寬【AI 推導 2026-12-11,BL-380 L-21;本 repo 只留下「2026-04-20 精緻化」這個日期,沒有當時的理由】:選值的列常帶勾選、頭像、說明文字,上方還可能有要打字的搜尋框。兩個數字分開記、不共用常數(那一筆住 `../DropdownMenu/dropdown-menu.spec.md`「最小寬度」列)。
- 寬度相等時 `start` / `end` 兩種 align 看不出差別;面板比觸發點寬時才看得出,照上方「定位」。

**清單的高度上限(`maxHeight`,2026-11-24)**:預設 = 半列原則(最後一列切在半列;選項帶 `description` 時用兩行列的列高)。傳 `maxHeight`(數字 px 或字串)取代預設,實際上限 = min(可用高, 此值)。夾的是清單捲動區,搜尋框與底部不算在內。理由、N 與公式住 `../Command/command.spec.md`「清單捲動上限(半列原則)」;`DropdownMenuContent` 同名同公式,Select / Combobox / PeoplePicker 都把同名參數轉到這裡。

**手機**:不分裝置,同一份面板、同一套列,不改走原生選單(user 2026-09-18 拍板,原話與理由住 `../Combobox/combobox.spec.md`「單一路徑（不分裝置）」);窄螢幕只多了上面那條寬度上限。

**欄位的 blur(表單接線,2026-10-21 r1b fields F1)**:SelectMenu 同時握著觸發點與浮層,「觸發欄位 + 浮層 = 同一個欄位」的判準由它掛(`../../lib/composite-field-focus.ts` `useCompositeFieldBlur`)—— `onFieldBlur` 在整組真的離開時呼叫一次(含從浮層直接離開、握著焦點的搜尋框 / cmdk 殼隨收起卸載);`fieldParts` 回傳同一個欄位的其他零件(Combobox 的「+N」浮出清單)。Select / Combobox(PeoplePicker 經它們)用這兩個 prop 接 consumer 的 `onBlur`(`../Select/select.spec.md`「表單接線」、`../Combobox/combobox.spec.md`「表單整合」`onBlur` 列)。

## 單選 vs 多選

透過 `multiple` prop 決定(不看 `value` 的型別):

| | 單選(`multiple={false}`,預設) | 多選(`multiple={true}`) |
|---|---|---|
| `value` | `string` 或 `null` | `string[]` |
| 選完 | 收起 | 不收,可繼續選 |
| 剛打開時反白 | 已選的那一項;沒有就第一項 | 第一項 |
| 底部 | 沒有全選 | 可以有全選(見「架構」)|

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

- **兩個位置為什麼不同**(AI 推導):浮層內搜尋框和已選的 Tag 分在兩處,保留關鍵字才能連續勾同一批結果;觸發欄位內的搜尋框擠在 Tag 後面,選完不清空的話,下一次要找別的就得先手動刪字。user 2026-09-30 同意,原話(逐字)「我覺得 inline 搜尋框要可以,但浮層內搜尋框則不需要在選中選項後清空關鍵字,但兩者都應該在選單開啟一直維持輸入框foucs的狀態比較好用吧？？」(登記簿 UD-H18)。
- **一鍵清空為什麼連關鍵字一起清**(AI 推導,不是 user 的逐題裁示):一鍵清空 = 整個欄位重來,留著上一輪的關鍵字會讓清空後的清單仍被過濾。× 何時出現、清完收不收:住 `../Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」二。
- **清空之後反白停在哪**(清單還開著時):

  | 關鍵字為什麼變空 | 反白 |
  |---|---|
  | 觸發欄位內 × 多選,挑選後自動清空 | 留在剛挑的那一列(與浮層內「選了不動反白」同一條,滑鼠挑選時反白也還在指標底下;AI 推導)|
  | 一鍵清空 | 第一列(見下一條)|
  | 使用者自己刪字或接著打字 | 第一個符合項,兩種位置同一條 |

  是不是「挑選造成的」由挑選當下立的記號判斷,**不**看已選值有沒有跟著變:產品沒在同一次更新值(數量上限擋掉、非同步提交)時,會誤判成打字、反白跳回第一列。實作 `select-menu-keyboard.ts` `useTriggerSearch`。
- **一鍵清空之後反白回第一列**(2026-10-07,待辦總帳 K2;user 2026-10-06「Ａ,B照你建議,確保符合我們一致的設計語言且不違背世界級的設計」):落點跟打開一個空欄位相同。
  - 理由:關鍵字本來就空時,清空不會改變搜尋字,反白會停在剛被清掉的那一列,接著按 `Enter` 就把它選回來。
  - 只管清完清單還開著的:多選的 ×、Select 單選的 `Backspace` 清值。單選的 × 清完收起,用不到這條。
  - 開了「不限」的欄位第一列就是「不限」本身,接著按 `Enter` 會選回「不限」—— 跟打開一個空欄位一致,不另訂跳過它的規則。
  - 實作 `select-menu-keyboard.ts` `moveHighlightToFirst`(Combobox 的一鍵清空、Select 的 `Backspace` 清值呼叫)。
- **誰持有關鍵字、誰清**:Select / Combobox 可搜尋時把字留在自己身上、以受控 `search` 交給本元件(PeoplePicker 經它們);直接用本元件、不傳 `search` 時字住本元件。清空都由本元件做,受控時經 `onSearchChange('')` 叫持有者清,持有者不另寫:浮層由開到關那一下(上表的「浮層關閉 → 清空」;字不是空的才清)、觸發欄位內 × 多選挑選後、建立列選完。**唯一例外是一鍵清空**:× 長在觸發欄位上、本元件看不到,由持有者在清值的同一下 `setSearch('')`(Select `pressClear`、Combobox「清除全部」)。

## 「不限」選項(2026-09-18 AI 建議、user 採納:原話「照你建議開工」,登記簿 UD-H17)→ `select-menu-unrestricted.spec.md`(2026-09-30 抽出,獨立 SSOT)

多選清單最上面的「不限」列:何時該開、位置與結構、出現條件、互斥三條、全選按鈕的分母、欄位顯示、單選為何不提供 —— 整段住在 `./select-menu-unrestricted.spec.md`。

## Creatable（建立新選項）

透過 `creatable` + `onCreate` 啟用。搜尋字(去頭尾空白)非空、而且**沒有 label 完全相同(忽略大小寫)的既有選項**時,清單最後多一列建立列(`Plus` icon + `createLabel(query)`,預設「直接使用「xxx」」);完全同名時不出現,防重複建立。判斷在 `select-menu.tsx#showCreate`。

遠端搜尋(見「遠端搜尋」)多兩條:抓資料中不出現 —— 結果還沒回來,不能判斷要不要建立;同名比對連 `suggestions` 一起查(建議也是真實選項)。

**何時啟用**:允許使用者自己建立 tag / label / category、指派人允許邀請外部人員。**何時不啟用**:固定選項清單(狀態、類別、角色)、需要後端驗證合法性的值(避免建立無效選項)。

**選了建立列之後 = 選了一個選項**(2026-12-22,產品端回報):單選選完收起、多選不收,跟選既有選項同一條(上方「單選 vs 多選」),滑鼠與 `Enter` 一樣。閘:`scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-create-single / F-create-multi。

## 分組（group）

透過 `groups` prop 定義分組標籤，每個 option 的 `group` 欄位指向 group key。Select 與 Combobox 都收 `groups` 並原樣轉到這裡;PeoplePicker 不收(人員資料 `PersonData` 沒有 group 欄位)。`group` 對不到任何一個 key 的選項跟沒填一樣:列在最前面、沒有標題那一組 —— 「全選」選得到的一定看得到。

**何時使用**:選項明顯分兩個以上邏輯群組(「Recent」/「All」、「Your team」/「Others」),或超過 10 個選項、需要視覺分區降低認知負擔。**何時不用**:選項少於 6 個(分組反而增加視覺雜訊)、選項本質平行(沒有自然分組)。

**群組之間的分隔線由 CommandGroup 自己畫**(item-anatomy.spec.md「Group auto-separation」:consumer 不手插 Separator):怎麼畫、為什麼不手插見 `../Command/command.spec.md`「A11y 預設」分隔線。機械閘 M9:兩組可見恰好一條線、搜尋剩一組沒有線。

## 長清單只畫看得到的列(`virtualScroll`)

(BL-505;2026-12-14 user 選「做成選用、預設關,由產品自己開」。`DropdownMenuContent` / `DropdownMenuSubContent`、`Select`、`Combobox` 同名同義,規則只寫在這裡;`PeoplePicker` 沒有這個參數,人多時用遠端搜尋。)

- **預設 `false`,不開就跟以前完全一樣**:每一列都在 DOM。
- **什麼時候開**:選項上千個、而且清單打開或打字篩選時感覺得到卡。幾百個以下不必開;選項來自伺服器時,先用遠端搜尋(下一節)讓清單變短。
- **開了之後不變的**:方向鍵、`Home` / `End` 走到真正的下一列與真正的頭尾(停用的列照樣跳過);打字篩選的結果與排序;選單打字跳到項目;群組標題與分隔線;浮層寬度不隨捲動變(最寬的那一列一直留著)。
- **開了之後要付的代價**:瀏覽器的頁內搜尋(`⌘F` / `Ctrl+F`)找不到還沒畫出來的列,也不能一次選取整份清單的文字。自動測試要點某一列時,先捲到那裡或打字篩選。
- **讀屏照樣念得出「第幾項、共幾項」**:每一列都標 `aria-posinset` / `aria-setsize`。沒畫的列不在 DOM,瀏覽器自己算會念成「共 20 項」(WAI-ARIA 1.2:全部都在 DOM 時才可以不標,<https://www.w3.org/TR/wai-aria-1.2/#aria-setsize>)。選單以一個 `DropdownMenuGroup` 為一份。
- **列要用本元件的列**:選單的列可以包一層自己的元件,裡面仍要是 `DropdownMenuItem` 這一族;同一種列(有沒有說明文字算兩種)當作一樣高,先估、畫出來再量。打字跳到項目靠 `children` 是字串或 `textValue`,包了自己的元件就把 `textValue` 一起傳出來。

**為什麼是選用而不是一律開**:頁內搜尋找不到、測試要先捲動,是每一份清單都要付的代價,一般長度的清單換不到東西。參數名照 Cloudscape Select 的 `virtualScroll`(<https://raw.githubusercontent.com/cloudscape-design/components/main/src/dropdown/interfaces.ts>)。

開與不開的實測時間 → `governance/planning/2026-12-13-bl481-component-performance.md`「長清單虛擬化」。

閘:`scripts/gates/browser/escape-and-focus-contract-invariant.mjs` V-virtual 四列(對照:不開 → 每一列都在 DOM)。

## 遠端搜尋(`filterOption` / `onSearchChange`,2026-09-08 user 拍板「併」(原話開頭逐字「併，然後把所有 select menu 相關問題全部追根究底按著我們的結論處理完」,對話紀錄 b1e3fe19 第 103374 行;題目見 `governance/planning/2026-09-06-focus-and-drag-remediation.md`「AD36 第二批」);2026-09-09 抓資料中清舊清單 = user 原話「遠端搜尋時清掉舊選項，我覺得可以」,登記簿 UD-H14)

| 選項從哪來 | 傳什麼 | 誰過濾 |
|---|---|---|
| 一次全部載好(預設)| 完整 `options`(`filterOption` 預設 `true`)| 本機:浮層內搜尋框交給 cmdk(`shouldFilter`);搜尋字在觸發欄位時 cmdk 看不到那個字,由本元件的 `labelMatchesSearch` 過濾(label 含關鍵字,去頭尾空白、不分大小寫)|
| 每打一個字問伺服器 | `filterOption={false}`,`onSearchChange` 回呼裡抓資料(清空也會回呼)、切 `optionsLoading` | 伺服器:回什麼列什麼,不再被新的字二次過濾 —— 本機過濾會把伺服器用別名命中的結果藏掉 |

- 過濾規則只住本元件,產品不自己先過濾一次;Select / Combobox / PeoplePicker 同名轉發這三個參數。搜尋字在觸發欄位的那幾種,另把字以受控 `search` 交進來,清單才分得出「關鍵字空」與「抓資料中」。
- 已知落差(未處理;狀態以待辦總帳 `governance/planning/2026-09-25-interaction-and-hover-remediation.md` OE28 為準):浮層內搜尋框的 cmdk 比對是模糊比對、而且連 `description` 與選項的 `value` 一起比(同樣去頭尾空白),觸發欄位內只比 label 子字串 —— 同一個字在兩種位置可能得到不同結果。

**遠端模式的清單狀態機**(SSOT = `select-menu.tsx` 的 `visibleOptions`;三個消費者不另定義):

| 關鍵字 | `optionsLoading` | 清單顯示 | 訊息列(清單 0 筆時) |
|---|---|---|---|
| 空 | false | 有給 `suggestions` → 建議群組;沒給 → `options`(同樣加「建議」標題) | 0 筆 → 「輸入關鍵字搜尋」(`searchHintText`) |
| 空 | true | 有給 `suggestions` → 照列(建議是明確的部分清單);沒給 → 不顯示 `options` | 「載入選項中」 |
| 非空 | true | **不顯示舊選項** | 「載入選項中」 |
| 非空 | false | `options`(伺服器結果) | 0 筆 → 「沒有選項」(`emptyText`) |
| 空或非空 | false,帶 `optionsError` | 關鍵字空而且有給 `suggestions` → 照列;其餘不顯示 `options` | 「選項載入失敗，請重試」(見「載入失敗」) |

**為什麼抓資料中清掉舊選項**(user 原話在本段標題):遠端結果跟舊關鍵字綁在一起,新關鍵字下舊清單是假結果;本機過濾沒有這個問題,舊選項照留。由 DS 在 SelectMenu 內做,產品不必自己 `setOptions([])`。

**遠端搜尋沒有全選**:清單永遠是部分選項,「全部」語意不成立。

機械閘:`scripts/gates/browser/menu-message-row-invariant.mjs` M8 / M10 / M11。

## Suggestions(建議群組)

遠端搜尋還沒打字時,選單不該是空的 —— 給一份**建議**(最近用過 / 常用 / 伺服器先給幾筆),consumer 傳 `suggestions`(`SelectMenuOption[]`;Select / Combobox 同名、型別走各自 extends 的 option schema,PeoplePicker 傳 `PersonValue[]` 自動轉)。何時列建議、何時換成載入列或提示列,照「遠端搜尋」的狀態表。

**根本原則(user 2026-09-09 原話)**:「若提供的選項並非全部而是部分選項，且只有一個群組，那需要有群組標題名叫Suggestion之類的，原則是要讓使用者明確知道實際上所有的選項不只選單上的內容，若消費者要自行客製化此選單也應基於此根本理念去客製化」。落地:

- **預設版型 = 一個群組 + 標題「建議」**(`suggestionsLabel`,可覆寫):沒填 `group` 的建議項目由 DS 自動包成有標題的群組。
- **消費者自訂**:在建議項目上填 `group` + `groups`(「最近指派」「同團隊」)→ 每組都有標題;沒填 group 的仍歸「建議」。**不存在「沒有標題的部分清單」**:遠端模式關鍵字空時列出的任何東西(含沒給 `suggestions` 時退回的 `options`)都加標題。
- 沒給建議、`options` 也空、也沒在載入:一列「輸入關鍵字搜尋」(`searchHintText`,可覆寫),**不是**「沒有選項」(文案為 AI 建議、user 未逐字拍板;判準原話住「Empty state」文案段)。
- 清掉關鍵字 → 建議回來,不需重抓(DS 保存 `suggestions`)。
- **為什麼叫 `suggestions`**:DS 內 `default*` 是非受控初始值(`defaultValue` / `defaultOpen`),沿用 react-select 的 `defaultOptions`(<https://github.com/JedWatson/react-select/blob/master/packages/react-select/src/useAsync.ts>)會同字異義;沿用 `options`、只加標題的話,關鍵字清空後產品得自己把 `options` 換回建議。
- 從建議選的值:Select / Combobox / PeoplePicker 回查 label 時同時查 `options` 與 `suggestions`(`select.tsx` `selectedOpt` / `combobox.tsx` `items` / `people-picker.tsx` `directory`)。
- 本機過濾(`filterOption` 預設 true)忽略 `suggestions`:完整清單不需要建議;要「Recent / All」分區用 `groups`(見「分組」)。

## Empty state

**2026-09-08 AI 建議、user 採納**(user 原話(逐字)「沒有結果的高度可以跟只有一列選項的時候一樣，我沒意見」,登記簿 UD-H11;原話只說到「沒有結果的高度 = 一列選項」,「不是選項的列一律走 MenuItem 列幾何」的推廣是 AI 推導):選單裡不是選項的列一律走 MenuItem 的列幾何。搜尋無結果 / 打開就沒選項 → 一列 **`<MenuItem message>`**,由 `CommandEmpty` own(`command.tsx#CommandEmpty`:字串 children 自動包成 `MenuGroup` + `MenuItem message`),consumer 只傳文案;SelectMenu / AgentPanel 歷史清單 / CommandDialog / inline Command 全部同一份。

**訊息列規格**(樣式 owner `../Menu/menu-item.spec.md`「Message row」):
- 非互動:`role="presentation"` + `pointer-events-none`;次要色 `text-fg-muted`;一般字重(medium 是群組標題的辨識訊號,訊息列不用);內容水平 + 垂直置中
- 一列訊息 = 一列選項的高 = `--field-height-{size}`(sm 28 / md 32 / lg 36);住在 `MenuGroup`(上下各 8px):**md 浮層高 = 8 + 32 + 8 = 48px,與 1 筆結果等高**;sm 44 / lg 52,密度切換跟著 token 走
- **沒有任何最小高度**:0 筆與 1 筆一樣高,不撐 3 列
- 不放圖示、**不用 `Empty` 元件**:Empty 是頁面 / 區塊層級「有解釋、可帶圖示與動作」的空狀態(`../Empty/empty.spec.md`「何時用」);選單裡的 0 筆只是一句提示

**文案(三態;user 原話(逐字)2026-09-08「確保消費端可覆寫即可，目前可以一致「No option」之類的文案」〔UD-H13〕、2026-09-09「總之，只有實際上真的沒有任何選項可以選的時候才會顯示沒有結果的狀態」〔UD-H14〕,對話紀錄 b1e3fe19;三句字樣由 AI 擬)**:一句到底、consumer 可覆寫。
- **「沒有選項」**(`emptyText`,對應 No options;PeoplePicker 預設「沒有人員」,`../PeoplePicker/people-picker.spec.md`「搜尋」):**只在真的沒有任何可選時** —— 本機過濾無結果、打開就沒選項、或遠端回傳空(關鍵字非空且沒在載入)。
- **「載入選項中」**(`loadingText`):`optionsLoading` 且清單裡沒有可顯示選項(見「Loading」)。
- **「輸入關鍵字搜尋」**(`searchHintText`):遠端搜尋、關鍵字空、沒有建議也沒在載入(見「Suggestions」)。

- **可建立時**(`creatable`):搜尋無結果仍有建立列,所以不出「沒有選項」(建立列何時出現見「Creatable」)。
- **讀屏播報**:0 筆與提示列由 `CommandEmptyStatus`(看不見的 `role="status"` + `aria-live="polite"`)念出來 —— 訊息列本身是 `role="presentation"`,讀屏聽不到;載入列自帶 `role="status"`,不重複播。兩者都住 Command 一處,SelectMenu / Select / Combobox / PeoplePicker 不另做。

## Loading（2026-05-15 audit B 加;2026-09-09:兩件事 = user 原話「但這跟選單的內容讀取是兩件事欸」;拆成兩個字 = AI 建議、user 採納「Props改名照你建議」）

| Prop | 意思 | 指示 | owner |
|---|---|---|---|
| `optionsLoading`(SelectMenu;Select / Combobox / PeoplePicker 同名轉發) | **選項清單**在抓 | **只在選單內**:清單裡沒有任何可顯示的選項時,Empty 槽渲 `<CommandLoading label={loadingText} />`,一列訊息、前綴轉圈;listbox 帶 `aria-busy`。**觸發點 / 搜尋列不轉圈** | 本 spec |
| `loading`(Select / Combobox / PeoplePicker;SelectMenu 沒有) | **這個值**在讀取 / 驗證 / 儲存 | 觸發點右側、ChevronDown 左邊轉圈 + 觸發點 `aria-busy`;選單照常可開可選 | `../Field/field-controls.spec.md`「Loading state」 |

- **載入列**:轉圈 = 列圖示尺寸(`ICON_SIZE[size]`:sm/md 16、lg 20),文字 `loadingText` 預設「載入選項中」、可覆寫;`role="status"` 直接播報;列高同「Empty state」(md 48px = 8 + 32 + 8),**不經 Empty**(`../Empty/empty.spec.md`「禁止事項」)。
- **清單裡已經有選項時**:本機過濾照樣顯示、選單不關、沒有任何轉圈;遠端搜尋抓資料中舊選項不顯示,所以載入列必然可見(見「遠端搜尋」)。
- **為什麼拆成兩個字**:用同一個 `loading` 表達兩件事,同一時刻會出現兩顆轉圈;`loading` 在 Field 家族早已是「這個值」的意思,選項載入才改名 `optionsLoading`。user 2026-09-09 原話:「Props改名照你建議，確保符合我們一致的設計語言且不違背世界級的設計即可」。

## 載入失敗(`optionsError`)

選項抓失敗時,清單寫**一列**「選項載入失敗，請重試」,「重試」是句中連結(`../Button/button.spec.md`「連結的三種樣子」②)。user 2026-12-24 原話:「為何不能把文案直接改成’選項載入失敗，請重試’然後重試用link style就好，然後整個也還是一行字，這樣畫面更一致？」。寫「沒有選項」會讓人以為真的沒有。以下沒有標出處的是 AI 推導。

產品傳 `optionsError={{ onRetry }}`,沒失敗就不傳或傳 `null`;Select / Combobox / PeoplePicker 同名轉發,規則只寫在這裡。

- **長相**:位置、列高、字色跟「沒有選項」那一列相同(「Empty state」訊息列規格),沒有另外一列「重試」。只有「重試」兩個字按得到。
- **什麼時候出現**:沒有東西可列、也不在載入中。已經有東西可列時照列,不換成這一列:本機已載入的選項、遠端關鍵字空時的建議。遠端搜尋失敗時舊結果不顯示。出現時沒有建立列、也沒有「不限」:選項還沒到手,不能判斷(同「遠端搜尋」)。
- **按「重試」**:呼叫 `onRetry`。選單不關、搜尋字不清。產品接著傳 `optionsLoading`,同一個位置換成「載入選項中」。
- **鍵盤**:它不是選項,方向鍵走不到,是 `Tab` 的一格。

| 焦點在 | 按 | 結果 |
|---|---|---|
| 搜尋框(浮層內或觸發欄位內)、不可打字時的清單 | `Tab` | 到「重試」,單選也不收起 |
| 「重試」 | `Enter` / 空白鍵 | 重試;焦點回到進來之前的搜尋框或清單,可以接著打字 |
| 「重試」 | `Shift+Tab` | 回到進來之前的搜尋框或清單 |
| 「重試」 | `Tab` | 照「A11y 預設」的 Tab 規則離開:單選、或搜尋框在觸發欄位內 → 收起、到觸發欄位的下一格;其餘在面板裡繞圈 |

- **滑鼠按「重試」**:焦點照「A11y 預設」Focus 段的表(同底部的按鈕);浮層內搜尋框或清單原本握著焦點的,換成「載入選項中」時還回去。
- **讀屏**:整句由 `CommandEmptyStatus` 念一次(同「沒有選項」);焦點到「重試」時念「重試,按鈕」,說明(`aria-describedby`)是整句。
- **欄位不變紅**:不是使用者填錯,欄位的錯誤樣子只給驗證。
- **換字**:整句與連結的字走 I18nProvider `select-menu.loadErrorText` / `select-menu.retryLabel`;只換這一次的,傳 `optionsError.message` / `optionsError.retryLabel`。句子裡跟連結相同的字就是連結(所以各語言放哪裡都可以);句子裡沒有的話,連結接在句尾。
- **同樣做法**:Cloudscape Select 的 `statusType="error"` 在下拉裡寫錯誤字加重試(<https://github.com/cloudscape-design/components/blob/e564e9e0d7bb0306b5fea2091571c9b576a29029/src/internal/components/dropdown-status/index.tsx>)、Primer SelectPanel 的 `message` 有 `variant: 'error'` 與 `action`(<https://github.com/primer/react/blob/4dca8fd23d53c4b5686ac9302d999750942f2590/packages/react/src/SelectPanel/SelectPanel.tsx#L143-L152>)、Elastic EuiSelectable 的 `errorMessage` 取代清單(<https://github.com/elastic/eui/blob/4df2c1b7100988f28635a38fd107febfa75956fe/packages/eui/src/components/selectable/selectable.tsx#L191-L193>)。

閘:`scripts/gates/browser/menu-message-row-invariant.mjs` M12。

## 禁止事項

- ❌ 欄位觸發卻直接在 JSX 用 `<SelectMenu>`(見「何時用」)
- ❌ 跳過 SelectMenu 自建 Popover + Command 組合——會漂移出共用 layout 與 item-layout 規則(2026-12-03 前行事曆「來源」就是這樣手拼的,列內距 16 跟 SelectMenu 的 12 不同)
- ❌ 不搭配 trigger 使用——SelectMenu 是浮層，一定需要觸發元件(欄位或按鈕)
- ❌ `footer` 放提交按鈕(套用 / 儲存)——見「架構」
- ❌ 超過 50 個選項不開搜尋(見「何時開搜尋」)
- ❌ 分組少於 2 組——分組本身是視覺成本,只有一組等於沒分組。例外三種:
  - **部分選項的建議清單**,一組也必有標題(見「Suggestions」);沒接搜尋的本機建議清單同理,標題用 `groups` 給(例:Calendar 側欄的＋)
  - **建立列**、**「不限」列**各自成一組、沒有標題,只為了自動分隔線跟選項隔開
- ❌ 遠端搜尋關鍵字空時只列部分選項卻不加群組標題——使用者會以為選項只有這些
- ❌ 用觸發點 / 搜尋列的轉圈表達「選項在抓」——那顆轉圈是「這個值在處理」(見「Loading」)
- ❌ 遠端搜尋還沒打字就顯示「沒有選項」——要嘛建議、要嘛載入列、要嘛「輸入關鍵字搜尋」

## 邊界案例

載入、空狀態、遠端搜尋、建立列、全選的邊界寫在各自那一段,這裡只列其他的。

- **Disabled option**(選項帶 `disabled`):長相繼承 `MenuItem`(停用字色、沒有滑過底色)、`aria-disabled="true"`;點了或按 `Enter` 不觸發 `onValueChange`,方向鍵跳過。
  - **例外:帶 `disabledReason` 的停用選項**方向鍵停得到、不能選,停到或滑過時原因出在選項右側(Tooltip),讀屏固定念;原因不寫進 `description`(user 2026-11-28「我指的是原因可能不適合出現在選項內」;行為 owner `../Command/command.spec.md`「邊界案例」Disabled item,BL-003)。
  - 滑鼠從可選項移到停用項(兩種都算)→ 沒有任何一項反白、`Enter` 不選(與 DropdownMenu 一致;owner `../Command/command.spec.md`「邊界案例」「滑鼠移到停用項上:清掉反白」,BL-134)。
- **Disabled trigger**:由 Select / Combobox / PeoplePicker 的 `disabled` 管,本元件不另外停用觸發點。
- **列高**跟 `MenuItem`(sm / md / lg,隨密度),**深色模式**跟 Popover / MenuItem 的語意 token,本元件都不另訂。
- **大量選項(> 100)**:先靠搜尋或遠端搜尋收斂;真的上千個、開得慢 → `virtualScroll`(見「長清單只畫看得到的列」)。

## 為何無 ColorMatrix

SelectMenu 的顏色全部來自既有的語意 token、不新增。要改色,先找對是誰的:

| 哪裡 | 用什麼 | owner |
|---|---|---|
| 浮層面 | `bg-surface-raised` + `border-border` + `--elevation-200` | 本元件的 `PopoverContent` |
| 滑鼠滑過的列 | `bg-neutral-hover` | 外層 cmdk `CommandItem` |
| 鍵盤移到的列 | 只畫框(`focus-ring-inset`)、不上底色,滑鼠停留列的底色一起消失 | 同上;規則與原話住 `../Menu/menu-item.spec.md`「狀態」表「鍵盤焦點／游標」列〔UD-D11〕 |
| 單選已選的列 | `bg-neutral-selected`;與滑過、鍵盤框疊加時照 `item-anatomy.spec.md`「選中 × 互動疊加」格 | 同上 |
| 列裡的內容 | 內層 `MenuItem` 強制 `!bg-transparent`,只管排版 | `../Command/command.tsx#CommandItem` |

所以設計規格頁不做 ColorMatrix(只會重複 MenuItem / DropdownMenu / Popover 的矩陣):只有 `Overview` / `Inspector` / `SizeMatrix` / `Accessibility`。功能組合(single / multi / searchable / creatable / grouped —— 這才是 SelectMenu 的決策面向)在 `Inspector` 切換;清單訊息與停用原因看展示 `OptionStates`,全選與底部按鈕看展示 `ButtonTrigger`。

## 元件封裝慣例例外說明(稽核第 9 維)

SelectMenu 是 **composite**(觸發點 + 搜尋框 + 捲動清單 + 浮動面),純 declarative API。**套 `forwardRef` 簽名但 ref 不附著、無 `...props` spread**(DS 元件結構統一 forwardRef + displayName,`ds-canonical/rules/ui-development.md`「結構」;`select-menu.tsx#SelectMenu` 上方的 rationale):

- **沒有單一 DOM root 可 ref**:觸發點、搜尋框、清單、浮層各在不同的 DOM 樹
- **`...props` spread 目標不明**:spread 到哪一層使用端都無從預期;SelectMenu 只暴露選值語意(value / onValueChange / options / mode),不暴露 DOM 細節
- **`className` 合併到 PopoverContent**(最接近使用者看得到的那一面)

自訂觸發點用 `children`;SelectMenu 裝不下的內容(拖曳排序、列內按鈕、要草稿)才改用面板(`../Popover/popover.spec.md`「按鈕彈出的清單:選單、選單型清單、面板」)。`asChild` 不支援(composite 非 Slot-compat)。

## Option schema 增項紀錄

一個選項收哪些欄位(`select-menu-option.ts` `SelectMenuOption`,`select-menu.tsx` 轉出);欄位的長相一律照 `../Menu/menu-item.spec.md` 同名欄位:

| 欄位 | 用途與條件 |
|---|---|
| `value`、`label` | 值與名字(必填)|
| `description` | 名字下面第二行;任一選項有它,清單高度上限改用兩行列算 |
| `icon` / `avatar` / `startContent` | 前綴,**三選一**(`../Menu/menu-item.spec.md`「❌ `startIcon` / `avatar` / `startContent` 三者不可同時使用」)。`startContent` 放自訂節點(例:工作項類型的色塊方塊),尺寸 = `ICON_SIZE[size]`;方塊本身每種 size 的規格待 C5 定案。Select 欄位上的已選值前綴跟著選中項畫(`../Select/select.spec.md` 圖示對照表)|
| `iconClassName` | 圖示染色(狀態類的彩色選項);停用時仍是停用色 |
| `checkboxColor` | 多選列**勾選框**的類別色(`CategoricalHue`),勾選框同時當顏色圖例(行事曆「來源」);單選沒有勾選框,不作用 |
| `disabled`、`disabledReason` | 見「邊界案例」 |
| `group` | 屬於哪一組,見「分組」 |

- **沒有行尾欄位**(`tag`、`endContent`):件數、狀態這類文字寫進 `description`;按鈕彈出的選單才用 `DropdownMenuItem` 的 `tag`【AI 推導】。
- **Tag 類別色不在這裡**(2026-11-25,AI 推導):只有 Select 的 tag 顯示畫類別色,用 Select 的 wrapper 專屬欄位 `tagVariant`(`../Select/select.spec.md`「tag 模式」),選單列經 `renderLabel` 畫成 Tag。跟 `checkboxColor` 是兩件事:那是 MenuItem 本來就有的欄位,SelectMenu 只是轉傳。
- **包裝元件的轉換只住一處**:Select / Combobox 把自己的選項轉成 `SelectMenuOption` 一律呼叫 `select-menu-option.ts` 的 `toSelectMenuOption`,不手寫物件 —— 鍵表 `SELECT_MENU_OPTION_KEYS` 逐鍵照抄,新增欄位卻沒加進鍵表時 `npm run build:lib` 會紅。Select tag 模式不給前綴圖形(`suppressPrefixIcon`,`icon` 與 `startContent` 一起收)。

## 相關

- `../Menu/menu-item.spec.md` — 選項 row 的 item-layout 共用規則（SelectMenu 消費 MenuItem）
- `../Popover/popover.tsx` — 浮動容器（SelectMenu 消費）
- `../Command/command.tsx` — cmdk 搜尋 + 鍵盤導覽（SelectMenu 消費）
- `../Empty/empty.spec.md` — 近親分界:Empty = 頁面 / 區塊層級空狀態,選單訊息列不用它
- `../Select/select.spec.md`、`../Combobox/combobox.spec.md`、`../PeoplePicker/people-picker.spec.md` — 消費者
- `../../patterns/element-anatomy/item-anatomy.spec.md` — item-layout pattern（MenuItem 繼承）

## A11y 預設

**Focus**:欄位外框的焦點指示(含關閉時的觸發器、自己的浮層開著時、唯讀態)照 `../Field/field.spec.md`「A11y 預設」Focus 段,本元件不重述(owner = `ds-canonical/references/focus-canonical.md` 規則二「Field 家族控件本身」列 + 「唯讀的 Field 控件」列)。閘:`virtual-cursor-modality-invariant.mjs` G / H 段。 非搜尋模式開啟時 DOM 焦點落在清單 `[cmdk-list]`(`handleNonSearchableAutoFocus`),cmdk 殼與 `[cmdk-list]` 都寫了 `outline-none`(@focus-suppress A,承擔者 = CommandItem 的 `data-[selected=true]:focus-ring-inset`)。

**ARIA / Pattern**(role 骨架來自 cmdk:combobox / listbox / option + `aria-activedescendant`):

| 對象 | 怎麼寫 |
|---|---|
| 選項列 | 外層 cmdk `CommandItem` 是唯一的 `option`;內層 `MenuItem` 傳 `role="presentation"`,避免 option 包 option |
| 群組標題(含「建議」)| `CommandGroup heading` → 選項容器 `role="group"` + `aria-labelledby`,讀得到「建議,群組」|
| 搜尋框的名稱 | `searchAriaLabel`(預設「搜尋選項」,可搜尋時才有),跟看得見的 `searchPlaceholder` 分開 |
| 清單的名稱 | 預設「選項」(蓋掉 cmdk 內建的英文 "Suggestions")|
| 訊息列與載入列 | 見「Empty state」的讀屏播報 |

多選 footer 的全選是**普通命令按鈕**(`<Button>`),**標籤隨狀態變**(未全選「全選」/ 已全選「取消全選」)、**不加 `aria-pressed`** —— W3C 按鈕規範(<https://www.w3.org/WAI/ARIA/apg/patterns/button/>)「it is critical the label on a toggle does not change when its state changes」:標籤會變與 `aria-pressed` 只能選一條(取前者是 AI 推導)。標籤隨狀態變是 user 2026-09-17 的提案,原話(逐字)「只是該按鈕只會有兩種狀態，一種是選取全部，一種是取消選取全部，視情況調整該按鈕的狀態」,同日「選A」〔UD-H15〕。只選了一部分時照「全選」顯示、不另補計數:選了幾個在欄位本體看得到。

**Keyboard 行為**(選單關著時,焦點在觸發欄位):

- Tab — 走到觸發欄位
- Enter / Space / `↓` — 打開清單(Select / Combobox 的觸發欄位自己綁;觸發點是 DS `<Button>` 時是按鈕原生的 click)
- 字母鍵,**焦點在觸發欄位本身**(不是搜尋框;Tab 進來、`Esc` 收起、Select 選完 / 清空之後焦點停在這裡)— **打開清單,這個字進搜尋框**(可搜尋時;兩種搜尋框位置都是)。(2026-10-07,待辦總帳 K3;user 2026-10-06 原話見「一鍵清空之後反白回第一列」;實作 `select-menu-keyboard.ts` `routeTypingToSearch`)
  - 空白鍵維持「打開清單」、不打進關鍵字;帶 Ctrl / ⌘ / Alt 的是快捷鍵,不算。
  - 輸入法的第一鍵(`keyCode` 229 / `Process`)同樣把焦點交給搜尋框,接著的組字落在搜尋框裡。已知限制(AI 推導,真機待驗):瀏覽器在不能打字的元素上多半不啟用輸入法,注音第一鍵可能以英文字母送進去;根治是讓搜尋框自己當 combobox(待辦總帳 OE27,另案)。

**Keyboard 行為**(選單開著時;為什麼這樣分、一手依據住 `ds-canonical/references/keyboard-model-canonical.md`「彈出框開著時的 Tab 與 Esc」):

- ↑/↓ — 移動反白;`Home` / `End` — 到頭尾(焦點在浮層裡時;搜尋框在觸發欄位裡時移的是輸入游標、不動反白)
- Enter — 選反白的那一項,與滑鼠點選結果相同;輸入法組字中的 Enter 是選字,不選(見下方「輸入法組字中」)
- 字母鍵、空白鍵(可打字時)— 打進搜尋框
- Space(menu 開啟 + **單選、不可打字**)— **選這一項**,與 Enter 相同:選定反白那一項 → 收起 → 焦點回觸發欄位
- Space(menu 開啟 + **多選、不可打字**)— **勾選 / 取消反白的那一項**,與 Enter 相同,清單不收起;焦點在全選按鈕時是按那顆按鈕(2026-12-22)
- Enter / Space(focus 在全選按鈕,或 `footer` 放的按鈕)— 按那一顆按鈕,不會動到反白的那一項(閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` `E-menu-footer-enter`)
- Tab(清單寫著「選項載入失敗，請重試」)— 先到「重試」,見「載入失敗」
- Tab / Shift+Tab(menu 開啟 + **單選**)— **選定反白那一項** → **收起** → 焦點落到**觸發欄位的下一個 / 上一個**可 Tab 元素,也就是選單關著時從觸發欄位按會到的同一格(往下、開了 `clearable` 而且有值時,就是清除 ×;這一下 Tab 剛選定的也算有值)
  - 反白的已是目前值 → 不重發 `onValueChange`;反白在建立列、或沒有反白 → 只收起(Tab 不替使用者建立新選項)
  - 觸發欄位在對話框 / 小面板(`role="dialog"`)裡 → 只在那一層裡走、到邊緣繞回(`../Popover/popover.spec.md`「A11y 預設」);頁面上已經沒有下一格 → 焦點留在觸發欄位(「下一格」與選單同一份 `../../lib/focus-after-trigger.ts`)
- Tab / Shift+Tab(menu 開啟 + **多選**)— **行為不變:Tab 在面板裡繞圈**(浮層內搜尋框(有的話)→ 清單捲動區(選項多到要捲動時才是一格)→ 底部的按鈕(全選、`footer`,有的話)→ 回到第一格);選項不是 Tab 的一格,用方向鍵走。離開面板用 `Esc` 或點外面。理由:面板裡有搜尋框和按鈕、焦點會進到面板,是對話框型的彈出
  - 焦點停在開啟時的程式落點(清單 `[cmdk-list]`,tabIndex -1)時也一樣留在面板裡
  - 搜尋框在觸發欄位內(`searchIn='trigger'`)時焦點不在面板裡,Tab 照頁面順序走:觸發欄位後面還有可 Tab 的元素 → 走到那裡、面板隨之關;觸發欄位已是頁面最後一格 → 走進掛在 body 最後的浮層,在裡面繞圈(清單型的標準形狀另案,待辦總帳 OE27)
- Esc — 關閉(一次只關最內層)

`Backspace`,**關鍵字空白時** — **等於按「最後一個值」的 ×**;還有關鍵字時只刪字(2026-10-07,待辦總帳 K1;user 2026-10-06「可以跟」= 跟 MUI(<https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/useAutocomplete/useAutocomplete.js#L1096-L1118>)/ rc-select(<https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/BaseSelect/index.tsx#L503-L530>)/ react-select(<https://github.com/JedWatson/react-select/blob/052e864b4990a67c4ee416851c34d1eb7b58267b/packages/react-select/src/Select.tsx#L1597-L1610>)三家)。先看焦點在哪,再看欄位:

| 焦點在哪 | 刪不刪值 |
|---|---|
| 觸發欄位本身、觸發欄位內的搜尋框 | 刪 |
| 浮層裡的搜尋框(Combobox / PeoplePicker 多選的預設 `searchIn='menu'`)| 只刪字、不刪值:它在另一層、跟 Tag 不相鄰,三家都沒有這種做法(待辦 K1b,2026-10-13)|
| 浮層裡的清單(不可打字、清單開著)| 不刪;收起後焦點回到觸發欄位本身,再按才刪 |
| 欄位上的按鈕(×)| 不算,照按鈕自己的鍵 |

| 欄位 | 刪掉什麼 |
|---|---|
| 多選 | 最後一個 Tag(`../Combobox/combobox.spec.md`「Tag 操作」)|
| 多選、只選「不限」 | 「不限」,回到未選(`./select-menu-unrestricted.spec.md` 互斥第 3 條)|
| 單選、開了 `clearable` | 那個值 |
| 單選、沒開 `clearable` | 不刪 —— `Backspace` 不做出 × 做不到的事;必須有值的欄位本來就不開 `clearable`(`../Select/select.spec.md`「何時開 clearable」)|

- 刪完焦點不動、清單開關不變。**按住連發不連刪**:刪到關鍵字空了之後的連發不接著刪值,放開再按一下才刪(`KeyboardEvent.repeat`);組字中不刪。
- 刪掉時讀屏念「已移除『X』」(polite 播報區 `select-menu-removal-status.tsx`):焦點沒動,不念就聽不到少了一個。值又變了、焦點離開欄位就清空那句話,免得念到過期的內容。
- 「單選只在 `clearable` 時清值」「按住不連刪」「念『已移除「X」』」三項是 AI 依三家原始碼推導,user 沒有表示同意或反對(待辦總帳 K1 / R2)。浮層內搜尋(預設 `searchIn='menu'`)與不可搜尋的欄位,清單關著、焦點在觸發欄位本身時也刪:這一格歸到 user 2026-10-06 那一句是 AI 依情境判讀,不是 user 另外說過(待辦 K1b,2026-10-13)。實作 `select-menu-keyboard.ts` `isRemoveLastValueKey`。

**觸發欄位宣告的彈出型別**(由 Select / Combobox 各自宣告)必須等於「開著時 Tab 怎麼走」:

| 開著時 Tab | `aria-haspopup` | 誰 |
|---|---|---|
| 收起、往頁面下一格走(清單型)| `listbox` | Select / PeoplePicker 單選、Combobox `searchIn='trigger'` |
| 在面板裡繞圈(對話框型)| `dialog` | Combobox `searchIn='menu'`、PeoplePicker 多選預設 |

已知落差(未處理,另登記):不可打字的 Select 開啟時焦點進到浮層的清單,W3C 單選下拉範例是焦點留在觸發欄位、由它的 `aria-activedescendant` 指向選項。

**Focus**:浮層開啟時反白(`aria-activedescendant` 指的那一項,不是 DOM 焦點)落在第一個 / 已選選項(單選才看已選,見「單選 vs 多選」)。選項是 `role="option"`、無 tabIndex,DOM 焦點不落在選項上;它的**開啟時落點**看搜尋框在哪(全欄位家族的規則住 `../Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」三):

- 浮層內搜尋框(`searchable`),或觸發欄位內的搜尋框(consumer 以 `onOpenAutoFocus` 放進去:Select `searchable`、Combobox / PeoplePicker `searchIn='trigger'`)。
- 不可打字時清單 `[cmdk-list]`(`handleNonSearchableAutoFocus`),讓 cmdk 內建方向鍵 / Enter / Home / End 導覽生效,而且反白的 `aria-activedescendant` 就寫在握著焦點的這個元素上,讀屏一打開就念得出反白的是哪一項。

**滑鼠點選項 = 按 `Enter`:DOM 焦點不離開搜尋框**(2026-09-30 user 同意,原話「其他部分我覺得”可以”」;同意的範圍是「浮層開著時,滑鼠點清單裡的選項」這一件)。機制住 Command 根(`../Command/command.spec.md`「A11y 預設」指標那一條),本元件與 Select / Combobox / PeoplePicker 都不另寫。

**延伸到清單與欄位的其他位置**(AI 推導):搜尋框握著焦點時,按同一個 combobox 的零件只做動作、不換焦點。零件是:

- 清單裡不是控件的地方:建立列、「不限」列、群組標題、訊息列、選項裡的頭像、清單捲軸(Command 根做)。
- 觸發欄位上的東西:Tag ×、一鍵清空 ×、Tag 本體、欄位空白處、箭頭(觸發欄位的 `onMouseDown`,判準 `../../lib/pointer-press.ts` `keepFocusOnPointerPress`)。
- Combobox「+N」浮出清單裡的 Tag × 與卡片本身:它是隱藏的那幾個 Tag,只是掛在另一個 portal(卡片上掛同一支判準,`onContentMouseDown`)。按卡片本身**選單也不關、關鍵字不動**。卡片裡的名片頭像另開的名片(ProfileCard)是別的控件:焦點照原生,但按它同樣不關選單。
- 搜尋框在觸發欄位內時,浮層底部的按鈕。

**例外:搜尋框在浮層內**(對話框型)時,浮層裡的真控件照原生拿焦點 —— 底部的按鈕、列上的按鈕與搜尋框在同一個 Tab 序上。

**觸發欄位的開關只認按在觸發欄位 DOM 裡的 click**(2026-10-01,AI 推導):名片、「+N」浮出清單掛在 body 的另一層,按在上面的 click 照 React 元件樹冒到觸發欄位(<https://github.com/reactjs/react.dev/blob/75ef18a9172e4c100b5d5650ae14c395c5c8ef42/src/content/reference/react-dom/createPortal.md#L61>),但那不是點欄位。所以只有 click 的 target 在觸發欄位 DOM 裡時才開關選單(`select-menu.tsx` `handleTriggerClick` / `handlePopoverOpenChange`;Select / Combobox / PeoplePicker 都經這裡)。

- **兩個方向同一條**:開著時按名片 / 「+N」卡片不關選單、關鍵字不動;關著時按它們也不打開選單。
- **不擋事件**:只讓這一次開關不生效,click 照常往上冒,觸發欄位的祖先(例:DataTable 儲存格)收得到,卡片裡連結的預設動作也在。
- 焦點不在這條管:按名片空白處,焦點照原生落到 body。
- **按在觸發欄位 DOM 裡的 click,開著時關不關**:照 `../Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」一(判準 `../../lib/pointer-press.ts` `fieldClickToggles`);欄位內搜尋框本身也照這條。

選完之後:

| 搜尋框位置 × 選取模式 | 選一項(滑鼠點選 = `Enter`)之後 | DOM 焦點 | 關鍵字 |
|---|---|---|---|
| 浮層內 × 多選(Combobox 預設、PeoplePicker 多選預設) | 浮層不關 | 留在浮層內搜尋框,接著打的字直接進搜尋框 | 保留 |
| 觸發欄位內 × 多選(Combobox / PeoplePicker `searchIn='trigger'`) | 浮層不關 | 留在觸發欄位內的搜尋框。**空值與有值同一條**:第一次選(空 → 有值)、在清單裡取消最後一項(有值 → 空)都不換輸入框、不掉焦點(該框恆在,`../Combobox/combobox.spec.md`「邊界案例」Empty) | 清空 |
| 觸發欄位內 × 單選(Select `searchable`、PeoplePicker 單選) | 收起 | 回觸發欄位(輸入框隨收起卸載) | 隨關閉清空 |
| 浮層內 × 單選(只有直接用本元件時) | 收起 | 回觸發點 | 隨關閉清空 |
| 不可打字 × 單選 | 收起 | 回觸發欄位 | — |
| 不可打字 × 多選(DataTable 多選儲存格、篩選值) | 浮層不關 | 仍在浮層裡:滑鼠點選後落在 `[cmdk-list]`(cmdk 原生行為,方向鍵照常;這裡沒有 combobox 握著焦點,指標那一條不適用) | — |

按清單以外的地方(一格一個狀態疊加):

| 按下的東西 | 浮層內 × 多選 | 觸發欄位內 × 多選 | 觸發欄位內 × 單選 | 不可打字 |
|---|---|---|---|---|
| 欄位上的 Tag ×(滑鼠,浮層開著;可打字時已打了關鍵字) | 移除該項;焦點留在浮層內搜尋框、關鍵字不動、浮層不關 | 移除該項;焦點留在欄位內搜尋框、關鍵字不動、浮層不關 | —(單選沒有 Tag) | 照原生:焦點到那顆 ×,移除後交給下一顆 × → 前一顆 → 觸發欄位 |
| 「+N」浮出清單裡的 Tag ×(滑鼠;浮層開著、已打了關鍵字) | 同上一列:移除該項;焦點留在浮層內搜尋框、關鍵字不動、浮層不關 | 同上一列:焦點留在欄位內搜尋框 | —(單選沒有 Tag) | 照原生:焦點到那顆 ×,移除後交回觸發欄位(卡片裡的 × 不在欄位的 Tag 接力序上);不掉到 body |
| footer 的全選 / 取消全選(滑鼠) | 照原生:焦點移到那顆鈕(面板 Tab 序上,見上方例外) | 焦點留在欄位內搜尋框,接著打的字直接進去 | —(單選沒有全選) | 照原生:焦點移到那顆鈕 |
| 一鍵清空 ×(滑鼠,浮層開著) | 清空(值與關鍵字);焦點留在浮層內搜尋框 | 清空(值與關鍵字);焦點留在欄位內搜尋框 | 清空(值與關鍵字)、**收起**;焦點回觸發欄位 | 照原生:焦點到 ×,清空後交回觸發欄位;單選收起、多選不收 |
| Tag ×(鍵盤,浮層關著、Tab 走到 ×) | 下一顆 × → 前一顆 → 觸發欄位(`../Combobox/combobox.spec.md`「Tag 操作」) | 下一顆 × → 前一顆 → 欄位內搜尋框 | — | 同浮層內 |
| 一鍵清空 ×(鍵盤,浮層關著) | 交回觸發欄位 | 交回欄位內搜尋框 | 交回觸發欄位 | 交回觸發欄位 |
| 浮層開著時用指標按過觸發欄位上的東西(×、Tag ×、搜尋框本身),之後按 `Esc` / `Enter` 收起 | 焦點回觸發欄位 | 焦點回觸發欄位(與直接按 `Esc` 同一個落點) | 焦點回觸發欄位 | 焦點回觸發欄位 |

按鈕隨動作卸載時的交接只有一支:`../Field/field-wrapper.tsx` `keepFieldFocusBeforeUnmount`(焦點在要卸載的按鈕上才交給 owner);Tag × 與「+N」浮出清單裡 × 的接力住全 DS 一支 `../../lib/collection-removal-focus.ts` `focusAfterCollectionRemoval`。

**指標按在觸發欄位上不算「按在外面」**(2026-10-07,待辦總帳 K3 同批):Radix 非 modal Popover 會把按在觸發欄位上也記成「互動過外面」,之後用 `Esc` / `Enter` 收起就不把焦點還給觸發欄位。本元件 `onInteractOutside` 把它擋掉;只認指標,鍵盤 Tab 走到欄位上的 × 維持原樣。

| 按在哪 | 算不算外面 | 判準 |
|---|---|---|
| 觸發欄位裡 | 不算 | `select-menu-keyboard.ts` `isPointerOnTrigger` |
| 欄位自己掛在另一層的零件(「+N」卡與卡裡的名片)| 不算 | `../../lib/composite-field-focus.ts` `useOwnTreeEvents`:這一下事件有沒有經過觸發欄位的**元件樹** |
| 裝著欄位的 Popover 面板(DataTable 排序 / 篩選面板)、同一個面板裡的另一個欄位(連同它的「+N」卡)| 算:選單關上,畫面上同時開著的選單 ≤ 1(user 2026-10-30 回報後定)| 閘 `scripts/gates/browser/overlay-nested-dismiss-invariant.mjs` |

焦點被 modal 停到外框上也不算「互動過外面」:Dialog / Sheet 裡的可搜尋 Select 選定後,搜尋框隨收起卸載、FocusScope 把焦點停到對話框外框 —— 那是焦點掉了,由 `../../lib/overlay-focus-return.ts` `returnFocusToOpener` 還給觸發欄位(閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-select-pick-in-dialog)。

**收起後焦點回觸發點的長相**:指標收起(滑鼠點選項、點觸發欄位)→ 還焦點時明說 `focusVisible: false`,不畫鍵盤框;鍵盤收起(`Enter` / `Esc`)→ 照瀏覽器規則(Button 觸發畫框、Field 家族觸發只有邊框轉色)。例外:欄位內搜尋框握著焦點、框裡沒字時點欄位收起,焦點本來就留在搜尋框、不必還(框裡有字時點欄位不收)。原因、寫法與瀏覽器限制見 `../Command/command.spec.md`「A11y 預設」。

選完 / `Esc` 關閉時焦點回觸發欄位;**單選按 Tab 收起時焦點走到下一格、不回 trigger**(由 `onCloseAutoFocus` 擋掉 Radix 還焦點那一步,否則關閉動畫結束後會把焦點搶回來)。

**焦點所在的那個搜尋框必須帶 `aria-activedescendant`,指向目前反白選項的 id**(兩種位置都一樣;2026-09-30 user 同意「其他部分我覺得”可以”」):少了它,讀屏在打開、打字過濾時念不到反白項。清單 0 筆、沒有反白、浮層關閉時不寫 —— id 必須指向 DOM 裡真的存在的節點。

- 反白 id 只有一個來源:Command 根(`../Command/command.spec.md`「A11y 預設」)。浮層內搜尋框由 Command 自己寫;觸發欄位內的搜尋框經本元件 `onActiveOptionChange` 交給 consumer 的 `useActiveDescendant(inputRef)`(`select-menu-keyboard.ts`,Select / Combobox 共用)。
- **觸發欄位內的搜尋框另帶 `aria-controls` = 清單(`[cmdk-list]`,`role="listbox"`)的 id,與 `aria-autocomplete="list"`**:ARIA 1.2 的 MUST —— 清單在浮層 portal 裡、不是輸入框的後代,就要靠 `aria-controls` 指過去(<https://www.w3.org/TR/wai-aria-1.2/#aria-activedescendant>)。外層 `div[role=combobox]` 的 `aria-controls` 指的是浮層殼(`role="dialog"`),補不上。寫法共用 `../Command/command.tsx` `applyListboxRelation`,清單卸載時一起移除。
- **不加 `aria-expanded`**:輸入框是 textbox、不支援這個屬性,展開狀態由外層 `role="combobox"` 宣告。

**輸入法組字中**:`Enter` / 空白 / 方向鍵 / `Esc` 是在選字,不開關選單、不轉送給清單 —— 觸發欄位與欄位內搜尋框開頭都先問 `../../lib/ime-composition.ts` `isImeComposing`,浮層內搜尋框由 cmdk 與 Command 根同一支把關。`Esc` 另有 Radix 掛在 document 的監聽,元件自己的 `onKeyDown` 擋不到,由 `../Popover/popover.tsx` `onEscapeKeyDown` 經 `../../lib/overlay-escape.ts` `withOverlayEscape` 擋掉。

機械閘(量哪些格、怎麼做對照組,寫在各支檔頭):

- `scripts/gates/browser/searchable-menu-focus-invariant.mjs`:可搜尋的選單四型(欄位內 / 浮層內 × 單選 / 多選)與 Command 的直接使用者 —— 上面幾張表的焦點、關鍵字去留、`aria-activedescendant` 關聯、組字、收起後不帶鍵盤框。
- `scripts/gates/browser/searchable-field-keys-invariant.mjs`:欄位上的按鍵(`Backspace`、欄位本身打字、一鍵清空後的反白、按過觸發欄位再收起)與值的讓位(`./select-menu-unrestricted.spec.md`「欄位顯示」、`../PeoplePicker/people-picker.spec.md` §C;對照組含讓位後留下寬的量尺被拿掉)。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `calendar-parts.spec.md`
- `combobox.spec.md`
- `command.spec.md`
- `dropdown-menu.spec.md`
- `empty.spec.md`
- `menu-item.spec.md`
- `overflow-indicator.spec.md`
- `people-picker.spec.md`
- `popover.spec.md`
- `select-menu-unrestricted.spec.md`
- `select.spec.md`
