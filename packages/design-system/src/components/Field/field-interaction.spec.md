<!-- @split-from: packages/design-system/src/components/Field/field-controls.spec.md -->
# 欄位互動:點欄位開關浮層、清除 ×、打開時焦點去哪

**Layout Family**:Family 4(Field control)的子規格 —— 開浮層的欄位(Select / Combobox / PeoplePicker / DatePicker / TimePicker / 能打字的選單欄位)共用的互動;欄位本身的框架、mode、尺寸、寬度走 `field-controls.spec.md`。

**本 spec 是這段互動的獨立 SSOT**(2026-12-12 從 `field-controls.spec.md` 原文搬出,BL-373 / BL-387 —— 該檔超過行數上限)。段落文字、日期與出處照搬,只把指回 `field-controls.spec.md` 的段名補上檔名。

---

## 點欄位開關浮層、清除 ×、打開時焦點去哪(2026-12-09;本段是唯一住所)

管會打開浮層的欄位:Select(自訂下拉)、Combobox、PeoplePicker(轉發前兩者)、DatePicker(單日 / 日期加時間 / 區間)、TimePicker。觸控用的原生 Select 照原生。各元件規格只放一行指回本段,不另寫。分法看**能不能打字**(字打在欄位裡),不看元件、不看圖示長相 —— user 2026-12-09:「第二個符合我們ds一致的設計語言就照你建議，第三個其實就跟我們如何定義日期欄位一樣吧？如果時間欄位可以打字的話也會跟可以打字的日期欄位一樣吧？這樣才SSOT」。

**一、點欄位(滑鼠 / 觸控)**。欄位 = 外框裡任何地方:空白、已選項目(Tag 本體)、打的字、後綴圖示(箭頭 / 日曆 / 時鐘 / 搜尋圖示都是裝飾、點擊穿透,見 `field-controls.spec.md`「點擊穿透」)。

| 欄位 | 關著點 | 開著點 |
|---|---|---|
| 不能打字:Select 不可搜尋、Combobox 不可搜尋或浮層內搜尋(PeoplePicker 多人預設)、DatePicker 不可打字的單日 / 日期加時間、TimePicker | 開 | 關(切換) |
| 能打字、選完會自動關:Select 可搜尋、PeoplePicker 單人、DatePicker 可打字(含日期加時間、要按「確定」的 —— 還沒按確定 = 還沒選完) | 開 | **不關** |
| 能打字、選完不自動關:Combobox / PeoplePicker 多人 `searchIn='trigger'` | 開 | **框裡有打的字 → 不關;沒字 → 關** |
| 日期區間 | 開,換作用端 | 不關,換作用端(`../DatePicker/date-picker.spec.md`「Active-end 機制」) |

- 點外面、`Esc` 一律關。
- **操作項目只做自己的事**:Tag 的 ×、「+N」浮出清單裡的東西,按下不開不關、不搶焦點。一鍵清空 × 見下方二。
- **按下不搶焦點**:能打字的欄位,按在欄位任何地方焦點都留在打字處、不先失焦(不觸發驗證、不 blur);關著時按外框 = 把焦點放進打字處。實作:判準全 DS 一支 `../../lib/pointer-press.ts` `fieldClickToggles`(上表)、`keepFocusOnPointerPress`(握著焦點時不搬)、`FIELD_TRIGGER_OWN_CLICK`(欄位自己的零件);外框點進打字處 = `./field-wrapper.tsx` `focusFieldInputFromChrome`。Select / Combobox / PeoplePicker 經 `../SelectMenu/select-menu.tsx` `handleTriggerClick`,DatePicker 單日經 `handleFieldClick` / `handleFieldMouseDown`;TimePicker 不能打字、照 Radix 原樣切換;區間只開不關、不經判準。
- 來源:規則表 user 2026-12-09「確認我們在這部分的相關行為就只有你列的這兩點與 ant design 不同，且照你建議不會延伸其他不可預期或是壞的副作用，就照你建議」(條件式;第 0 步查出條件不成立後逐題再問);多選那一列:user 2026-12-09「你確定這符合我們一致的設計語言且不違背世界級的設計就照你建議」,採納的是「框裡有字不關，沒字才切換」(協調者轉述的定案)。
- 對照 Ant Design(本 DS 主要對標;rc-select `SelectInput` 按在打字框以外一律擋預設、單選可搜尋開著不切換、多選只在打字框上不切換 <https://github.com/react-component/select/blob/f21e0bde/src/SelectInput/index.tsx#L184-L223>;rc-picker 點欄位一律只開 <https://github.com/react-component/picker/blob/b92dd5b7/src/PickerInput/SinglePicker.tsx#L425-L434>、區間同 <https://github.com/react-component/picker/blob/b92dd5b7/src/PickerInput/RangePicker.tsx#L471-L487>)。已知不同:① 不能打字的日期欄位我們切換、Ant 只開;② 多選框裡有字時點空白 / Tag 本體 / 後綴圖示,Ant 會關(只有點在打字框上不關),我們不關 —— 我們的打字框撐滿那一列,點在字後面就是點在打字框上,關了會連打的字一起清掉(`../SelectMenu/select-menu.spec.md`「浮層關閉 → 清空」),所以有字時整欄不關(先例 MUI Autocomplete:點輸入框只在沒字時切換 <https://github.com/mui/material-ui/blob/7ee1d7b46a6648742a9fe65e0cec5711d474c453/packages/mui-material/src/useAutocomplete/useAutocomplete.js#L1406-L1461>);③ TimePicker 我們不能打字 → 切換,Ant 預設能打字 → 只開(同一條規則,欄位不同)。

**二、一鍵清空 ×**(`clearable`;全 DS 同一顆 `./field-clear-button.tsx` `FieldClearButton`)

- **何時出現**:有值,**或**欄位裡有打的字 —— 字打在欄位裡的那幾種:Select 可搜尋 / PeoplePicker 單人、Combobox / PeoplePicker 多人 `searchIn='trigger'`、DatePicker 可打字(打到一半、還不是合法日期也算)。浮層內搜尋框的字在浮層裡,欄位上的 × 不管它。只聚焦不算。
- **按下清什麼**:一律清掉打的字 + 值(單日的日曆草稿、區間兩端一起)。
- **清完之後**:單一值的欄位(Select、PeoplePicker 單人、單日、日期加時間、TimePicker、區間)**一律收起**;多選(Combobox、PeoplePicker 多人)**不收**,反白回第一列(`../SelectMenu/select-menu.spec.md`「一鍵清空之後反白回第一列」K2)。關著時按 × 只清、不打開。
- **焦點**:留在欄位(× 隨清空卸載,卸載前交給欄位 —— `./field-wrapper.tsx` `keepFieldFocusBeforeUnmount`;可打字時 = 打字處)。× 的按下不算「按在外面」(以元件樹認,`../../lib/composite-field-focus.ts` `useOwnTreeEvents`):收起由 × 自己照上一條做,Radix 不再多關一次,consumer 的 `onOpenChange(false)` 只收到一次。
- **讀屏名稱**:每個元件一個名稱,不分「只有字 / 有值」(清除選取 / 清除全部 / 清除日期 / 清除日期區間 / 清除時間,照舊)。【AI 推導】依據:× 不論有沒有值都做同一件事(下方 user 原話「點擊x一律視同…全部清掉」),同一個動作一個名稱;不新增 i18n 鍵,consumer 已覆寫的名稱照樣有效。
- **鍵盤 `Backspace` 清值不收起**(現行;`../SelectMenu/select-menu.spec.md` Keyboard `Backspace` 列):出處 = 同一條規則 —— 該列(K1,user 2026-10-06「可以跟」)寫關鍵字空白時 `Backspace` 等於按最後一個值的 ×、刪完「清單開關不變」,Select 單選 `clearable` 也照這條。世界級四家一致,單選把字刪空就清值、不收清單:MUI 註解「For normal single-select, clearing the input clears the value.」(<https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/useAutocomplete/useAutocomplete.js#L1205-L1225>)、react-select 單選 `isClearable` 時 `clearValue()`(<https://github.com/JedWatson/react-select/blob/052e864b4990a67c4ee416851c34d1eb7b58267b/packages/react-select/src/Select.tsx#L1597-L1610>)、React Aria 單選字清空就把值設成 null(`adobe/react-spectrum/packages/react-stately/src/combobox/useComboBoxState.ts#L465-L479`)、Headless UI 單選字變空就 `clear()`、接著照常開清單(`tailwindlabs/headlessui/packages/@headlessui-react/src/components/combobox/combobox.tsx#L806-L826`;後兩家研究備份沒存釘 commit 的網址,行號是 2026-12-12 研究時的預設分支);Ant 單選沒有這個功能,不適用。點畫面上的 × 收起是照 Ant(上一條,user 定案),鍵盤刪除與點 × 分開看,兩者不衝突(user 的推理同樣把兩者分開,下方原話)。
- **DataTable 格**:DS 內建的格編輯器(單選 / 人員 / 日期 / 時間)不開 `clearable`。產品自己的 `renderEdit` 開了的話,× 清完收起 = `onOpenChange(false)` = 結束編輯,跟選了一個值一樣(`../DataTable/data-table.spec.md`「Inline Edit — per-column opt-in」)。
- 來源:user 2026-12-09(逐字):「我猜 ant design 這樣分的理由應該是單選用鍵盤快捷鍵操作可以很容易地把已經輸入的值刪掉，所以通常點擊畫面的x比較常是真的想用來清除值。但是多選可能無法用鍵盤一次清除全部，所以無法視為目的很明顯就是要清除值？可能是這樣？總之如果確認 ant design 的行為是如你所說，我認為可以直接參照 ant,然後我自己是認為使用者可能搞不清楚有選值以及沒選值可能會有的差異，所以點擊x一律視同把輸入文字和已選值這些在輸入框的字全部清掉是最容易理解的？所以x如果因為沒選值而不出現然後選了值又出現反而容易讓使用者困惑吧？例如有選值可以清除輸入中的文字，但沒選值卻無法，這樣不是一種不一致嗎？」。取代 2026-12-09 前「有值才出現」與「單選清完不關、反白回第一列」兩句(舊句出處:`../SelectMenu/select-menu.spec.md` 一鍵清空段,2026-09-30 / 2026-10-07)。
- 對照 Ant Design:有打的字也出現 × <https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/hooks/useAllowClear.tsx#L32-L37>;清值同時清字 <https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/BaseSelect/index.tsx#L712-L722>;單選清完關(「Lazy should also close when click clear icon in single select」)<https://github.com/react-component/select/blob/f21e0bde/src/SelectInput/index.tsx#L217-L220>;日期、時間、區間清完關 <https://github.com/react-component/picker/blob/b92dd5b7/src/PickerInput/SinglePicker.tsx#L436-L442>、<https://github.com/react-component/picker/blob/b92dd5b7/src/PickerInput/RangePicker.tsx#L490-L495>。已知不同:DatePicker 打到一半(還解析不成日期)我們有 ×,Ant 沒有 —— 「框裡有字就有」才是一條規則。

**三、打開時焦點去哪**

| 欄位 | 打開時 DOM 焦點 |
|---|---|
| 不能打字 | 浮層裡第一個能操作的地方:清單(Select / Combobox 不可搜尋 → 清單殼,反白在已選或第一項)、浮層搜尋框(Combobox 浮層內搜尋、PeoplePicker 多人預設)、日期格(DatePicker 不可打字、區間;已選 > 今天 > 第一個可選)、TimePicker 第一欄 |
| 能打字 | **留在欄位裡的打字處**(Select 可搜尋、PeoplePicker 單人、Combobox / PeoplePicker 多人欄位內搜尋、DatePicker 可打字 —— 點欄位任何地方都一樣,含圖示與空白;不先搬進浮層再搶回) |

- 例外:DatePicker 可打字按 `↓` / `Alt+↓` 打開 → 日期格([W3C APG date-picker combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-datepicker/) 逐字「opened by activating the choose date button or by moving keyboard focus to the combobox and pressing Down Arrow or Alt + Down Arrow」;焦點不進去就走不了日期格。滑鼠那條好用(邊看日曆邊打字),鍵盤那條不能為它犧牲可操作性,所以依「怎麼打開的」分流;2026-09-07 訂,原住 `../DatePicker/date-picker.spec.md`「可輸入模式的開啟行為」)。Combobox `searchable={false}` + `searchIn='trigger'` 停在觸發區(潛在例外,DS 內沒人這樣用)。
- 來源:不能打字進浮層 = user 2026-06-01 #15「拍板 A」(原話只在程式註解 `../SelectMenu/select-menu.tsx` `handleNonSearchableAutoFocus` 上方;規格與治理檔找不到逐字原話);整條收成一處 = user 2026-12-09「接受（建議）」。實作:Popover 預設落點 `../Popover/popover.tsx` `handlePopoverOpenAutoFocus`;能打字的欄位各自擋掉預設(Select / Combobox 欄位內搜尋 `onOpenAutoFocus`;DatePicker 指標打開時日期格不 `autoFocus`、`onOpenAutoFocus` 擋預設)。
- 不是欄位的浮層(DataTable 欄位顯示 / 篩選 / 排序面板、DropdownMenu / ContextMenu)不在本段,落點另案(待辦總帳)。

閘:`scripts/gates/browser/inner-click-outside-dismiss-invariant.mjs`(點欄位內零件不開不關、Combobox 欄位內搜尋有字點框不關)、`scripts/gates/browser/searchable-field-keys-invariant.mjs`(X 族:× 出現條件、單選清完收起、多選不收;C 族:開著點欄位;I 族:打開時換成搜尋圖示、只聚焦不換;K2 多選清完反白、F1 焦點回欄位照舊)、`scripts/gates/browser/datepicker-typeable-open.mjs`(可打字日期:按下零失焦、開著點不關、點圖示焦點留輸入框、打一半點框不驗證、× 清一半的字並收起、`↓` 進日期格);各有兩面對照組。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `combobox.spec.md`
- `date-grid.spec.md`
- `date-picker.spec.md`
- `field-controls.spec.md`
- `inline-edit.spec.md`
- `overlay-surface.spec.md`
- `people-picker.spec.md`
- `select-menu.spec.md`
- `select.spec.md`
- `time-picker.spec.md`
