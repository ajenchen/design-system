# field-interaction.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Field/field-interaction.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 抽出成獨立一份的經過(2026-12-12)

規則留在 `field-interaction.spec.md`「欄位互動:點欄位開關浮層、清除 ×、打開時焦點去哪」。

(2026-12-12 從 `field-controls.spec.md` 原文搬出,BL-373 / BL-387 —— 該檔超過行數上限)。段落文字、日期與出處照搬,只把指回 `field-controls.spec.md` 的段名補上檔名。

## 一鍵清空 × 的原話全文與被取代的兩句(2026-12-09)

規則留在 `field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」。

- 來源:user 2026-12-09(逐字):「我猜 ant design 這樣分的理由應該是單選用鍵盤快捷鍵操作可以很容易地把已經輸入的值刪掉，所以通常點擊畫面的x比較常是真的想用來清除值。但是多選可能無法用鍵盤一次清除全部，所以無法視為目的很明顯就是要清除值？可能是這樣？總之如果確認 ant design 的行為是如你所說，我認為可以直接參照 ant,然後我自己是認為使用者可能搞不清楚有選值以及沒選值可能會有的差異，所以點擊x一律視同把輸入文字和已選值這些在輸入框的字全部清掉是最容易理解的？所以x如果因為沒選值而不出現然後選了值又出現反而容易讓使用者困惑吧？例如有選值可以清除輸入中的文字，但沒選值卻無法，這樣不是一種不一致嗎？」。取代 2026-12-09 前「有值才出現」與「單選清完不關、反白回第一列」兩句(舊句出處:`packages/design-system/src/components/SelectMenu/select-menu.spec.md` 一鍵清空段,2026-09-30 / 2026-10-07)。

## 鍵盤 `Backspace` 清值不收起的四家對照

規則留在 `field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」。

- **鍵盤 `Backspace` 清值不收起**(現行;`packages/design-system/src/components/SelectMenu/select-menu.spec.md` Keyboard `Backspace` 列):出處 = 同一條規則 —— 該列(K1,user 2026-10-06「可以跟」)寫關鍵字空白時 `Backspace` 等於按最後一個值的 ×、刪完「清單開關不變」,Select 單選 `clearable` 也照這條。世界級四家一致,單選把字刪空就清值、不收清單:MUI 註解「For normal single-select, clearing the input clears the value.」(<https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/useAutocomplete/useAutocomplete.js#L1205-L1225>)、react-select 單選 `isClearable` 時 `clearValue()`(<https://github.com/JedWatson/react-select/blob/052e864b4990a67c4ee416851c34d1eb7b58267b/packages/react-select/src/Select.tsx#L1597-L1610>)、React Aria 單選字清空就把值設成 null(`adobe/react-spectrum/packages/react-stately/src/combobox/useComboBoxState.ts#L465-L479`)、Headless UI 單選字變空就 `clear()`、接著照常開清單(`tailwindlabs/headlessui/packages/@headlessui-react/src/components/combobox/combobox.tsx#L806-L826`;後兩家研究備份沒存釘 commit 的網址,行號是 2026-12-12 研究時的預設分支);Ant 單選沒有這個功能,不適用。點畫面上的 × 收起是照 Ant(上一條,user 定案),鍵盤刪除與點 × 分開看,兩者不衝突(user 的推理同樣把兩者分開,下方原話)。

## 清除 × 一個元件一個名稱的依據、對照 Ant Design 改寫前的整段

規則留在 `field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」。

- **讀屏名稱**:每個元件一個名稱,不分「只有字 / 有值」(清除選取 / 清除全部 / 清除日期 / 清除日期區間 / 清除時間,照舊)。【AI 推導】依據:× 不論有沒有值都做同一件事(下方 user 原話「點擊x一律視同…全部清掉」),同一個動作一個名稱;不新增 i18n 鍵,consumer 已覆寫的名稱照樣有效。
- 對照 Ant Design:有打的字也出現 × <https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/hooks/useAllowClear.tsx#L32-L37>;清值同時清字 <https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/BaseSelect/index.tsx#L712-L722>;單選清完關(「Lazy should also close when click clear icon in single select」)<https://github.com/react-component/select/blob/f21e0bde/src/SelectInput/index.tsx#L217-L220>;日期、時間、區間清完關 <https://github.com/react-component/picker/blob/b92dd5b7/src/PickerInput/SinglePicker.tsx#L436-L442>、<https://github.com/react-component/picker/blob/b92dd5b7/src/PickerInput/RangePicker.tsx#L490-L495>。已知不同:DatePicker 打到一半(還解析不成日期)我們有 ×,Ant 沒有 —— 「框裡有字就有」才是一條規則。
