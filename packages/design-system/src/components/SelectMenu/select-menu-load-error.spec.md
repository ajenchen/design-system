# SelectMenu 選項載入失敗設計原則(清單裡那一列;獨立 SSOT)

> **本 spec 是「選項載入失敗」那一列的獨立 SSOT**;清單的其餘規則(定位 / 架構 / 遠端搜尋 / Empty / Loading / A11y …)住 `./select-menu.spec.md`。程式碼:那一列與「重試」= `select-menu-load-error.tsx`,出現條件 = `select-menu.tsx`(`showLoadError`)。
>
> **Layout Family**:同 `select-menu.spec.md`(composite / multi-section);本檔不另立 family。

## 載入失敗(`optionsError`)

選項抓失敗時,清單寫**一列**「選項載入失敗，請重試」,「重試」是句中連結(`../Button/button.spec.md`「連結的三種樣子」②)。user 2026-12-24 原話:「為何不能把文案直接改成’選項載入失敗，請重試’然後重試用link style就好，然後整個也還是一行字，這樣畫面更一致？」。寫「沒有選項」會讓人以為真的沒有。以下沒有標出處的是 AI 推導。

產品傳 `optionsError={{ onRetry }}`,沒失敗就不傳或傳 `null`;Select / Combobox / PeoplePicker 同名轉發,規則只寫在這裡。

- **長相**:位置、列高、字色跟「沒有選項」那一列相同(`./select-menu.spec.md`「Empty state」訊息列規格),沒有另外一列「重試」。只有「重試」兩個字按得到。
- **什麼時候出現**:沒有東西可列、也不在載入中(遠端照 `./select-menu.spec.md`「遠端搜尋」的狀態表)。本機已載入的選項照列(篩到 0 筆照樣寫「沒有選項」),不換成這一列。出現時沒有建立列、也沒有「不限」:選項還沒到手,不能判斷。
- **按「重試」**:呼叫 `onRetry`。選單不關、搜尋字不清。產品接著傳 `optionsLoading`,同一個位置換成「載入選項中」。
- **鍵盤**:它不是選項,方向鍵走不到,是 `Tab` 的一格。

| 焦點在 | 按 | 結果 |
|---|---|---|
| 搜尋框(浮層內或觸發欄位內)、不可打字時的清單 | `Tab` | 到「重試」,單選也不收起 |
| 「重試」 | `Enter` / 空白鍵 | 重試;焦點回到進來之前的搜尋框或清單,可以接著打字 |
| 「重試」 | `Shift+Tab` | 回到進來之前的搜尋框或清單 |
| 「重試」 | `Tab` | 照 `./select-menu.spec.md`「A11y 預設」的 Tab 規則離開:單選、或搜尋框在觸發欄位內 → 收起、到觸發欄位的下一格;其餘在面板裡繞圈 |

- **滑鼠按「重試」**:焦點同底部的按鈕(`./select-menu.spec.md`「A11y 預設」Focus 段:搜尋框在觸發欄位內 → 焦點留在搜尋框,其餘 → 到「重試」);浮層內搜尋框或清單原本握著焦點的,換成「載入選項中」時還回去。
- **讀屏**:整句由 `CommandEmptyStatus` 念一次(同「沒有選項」);焦點到「重試」時念「重試,按鈕」,說明(`aria-describedby`)是整句。
- **欄位不變紅**:不是使用者填錯,欄位的錯誤樣子只給驗證。
- **換字**:整句與連結的字走 I18nProvider `select-menu.loadErrorText` / `select-menu.retryLabel`;只換這一次的,傳 `optionsError.message` / `optionsError.retryLabel`。句子裡跟連結相同的字就是連結(所以各語言放哪裡都可以);句子裡沒有的話,連結接在句尾。
- **同樣做法**:Cloudscape Select 的 `statusType="error"` 在下拉裡寫錯誤字加重試(<https://github.com/cloudscape-design/components/blob/e564e9e0d7bb0306b5fea2091571c9b576a29029/src/internal/components/dropdown-status/index.tsx>)、Primer SelectPanel 的 `message` 有 `variant: 'error'` 與 `action`(<https://github.com/primer/react/blob/4dca8fd23d53c4b5686ac9302d999750942f2590/packages/react/src/SelectPanel/SelectPanel.tsx#L143-L152>)、Elastic EuiSelectable 的 `errorMessage` 取代清單(<https://github.com/elastic/eui/blob/4df2c1b7100988f28635a38fd107febfa75956fe/packages/eui/src/components/selectable/selectable.tsx#L191-L193>)。

閘:`scripts/gates/browser/menu-message-row-invariant.mjs` M12。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `people-picker.spec.md`
- `select-menu.spec.md`
