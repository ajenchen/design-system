<!-- @benchmark-cited: 2026-12-26 三家對照各自附官方原始碼網址(出處那一條)。 -->
# 強制高對比設計原則

## 強制高對比(forced-colors)

**已有的畫法照舊,不再擴充、不再逐件檢查**:新元件不必另外畫強制高對比的樣子,已經有的樣式與檢查留著。user 2026-12-28 逐字「這次windows 高對比樣式檢查完之後，以後不用再著墨，實際上沒有人在用高對比模式，就像是目前沒人在用的語言一樣」。

Windows「對比佈景主題」(`@media (forced-colors: active)`)會把作者寫的底色全部換掉、陰影拿掉,作者寫的系統色照用。判準:**一般模式分得出來的選中狀態,強制高對比下也要分得出來**。【這句判準是 AI 推導 2026-12-26,BL-847】

下表的畫法,出處分三種。user 2026-12-26 看過改前改後的圖(瀏覽器模擬,不是真的 Windows)後答的:
- **AI 建議、使用者採納**:選中、今天、開著的樣子,欄位的焦點框(「這兩件都可以嗎？可以」);下拉的反白游標、試算表的格游標框、進度條、滑桿、輪播圓點、行事曆的事件框與現在時間線、整組停用時選了哪個、下拉的已選、試算表的線、選中列裡的勾選框(「這張補圖裡的畫法，照圖上這樣定可以嗎？可以」)。
- **同意的是文字、沒有圖**:停用用 Windows 的停用灰(同第一句)。
- **沒給 user 看過圖**【AI 推導】:通知圓點、拖曳的落點與可放下的那一塊、日期區間預覽框、圖例與提示的色塊、色票、填色上的焦點框、側欄目前項的動作。表裡其他沒有逐樣問過的(分隔線、自帶顏色的圖示、分頁上的「⋮」、選中列裡的圓點與進度)也是。

| 狀態 | 強制高對比下的畫法(`Highlight`、`HighlightText`、`GrayText`、`Canvas`、`CanvasText` 是 CSS 的系統色關鍵字,由使用者的佈景主題決定:[來源](https://www.w3.org/TR/css-color-4/#css-system-colors)) |
|---|---|
| 選中、目前、按下、開著、今天(月曆的藍底日期) | 底 `Highlight`、字與圖示 `HighlightText`;停用 = 底 `GrayText`、字 `Canvas` |
| 這些東西的焦點框 | 往內 4px 畫在填色上,`HighlightText`:框的內外兩側都是填色(只退 2px 會跟頁面底同色,看起來只是色塊小一圈) |
| 日期面板的今天底線、區間預覽框 | `Highlight`;落在選中的格子上換 `HighlightText`(今天、選中、焦點疊在同一天時三個都看得見) |
| 日期的標記點(有事件的日子)【AI 推導 2026-12-30:選中、不能選跟數字同色是一般模式就有的規則,`../../components/DateGrid/date-grid.spec.md`「標記點」;平常用 `CanvasText` 是這裡另外推的】 | 跟那一格的數字同色:平常 `CanvasText`、選中 `HighlightText`、不能選 `GrayText` |
| 只用主色畫出來的線與塊:拖曳的落點線、拖拉中的寬度把手、現在時間線、進度(含成功、失敗)、滑桿已選的那一段、通知圓點、步驟已完成的連接線 | `Highlight`(認「裡面什麼都沒有的 `bg-primary` / `bg-info` / `bg-notification` / `bg-success` / `bg-error`」) |
| 只靠底色說「從哪裡到哪裡」的:進度條與滑桿的軌道、行事曆有底色的事件、輪播的指示點 | 畫 1px 輪廓(class `hc-edge`,只在這個模式有樣式)。軌道不填實心:填了跟進度幾乎同色,看不出到哪。指示點的底會變成按鈕底色(深色配色是黑的),疊在深色照片、或放外側跟頁面底同色時,靠這一圈看見;深淺照片都分得開(底與框是一對對比色) |
| 停用但停得到的(`aria-disabled`,能說原因的那種) | 字與圖示 `GrayText`、滑桿已選的那一段 `GrayText`(原生 `disabled` 瀏覽器自己會換)。連裡面的字一起換;停用選項的說明裡再放東西時,最近的那一層說了算:能用的選項那一整列照自己的控件(裡面又套停用的,仍是停用色),按鈕與連結用瀏覽器給它們的字色(同一般模式:`selection-item.spec.md`「照控件的狀態」) |
| 圖表圖例的色塊;圖表提示的色塊、選顏色的選單的色票【這兩樣 AI 推導 2026-12-27:跟圖例同一個理由】(都是裡面沒有內容的) | 留原色:顏色就是要說的事。選中的那一列例外:整列已填 `Highlight`,色票不畫,看名稱 |
| 分隔線(`bg-divider`)、側欄分組之間的線、步驟還沒完成的連接線 | `CanvasText` |
| 表格格子裡替對齊留的透明邊框 | 不畫(那個模式會把透明邊框也畫成實線) |
| 拖曳時可放下的那一塊(`bg-drop-target`) | 底 `Highlight`,字由瀏覽器在字後面墊底色 |
| 試算表的格游標框 | `CanvasText` 框,裡面多一圈 `Canvas`(底下是填色的區間格或一般格都看得清) |
| 欄位的鍵盤焦點、欄位開著、就地編輯的檢視鈕有焦點 | 2px 框,畫在邊框上(一般模式只換邊框顏色,那個模式下所有邊框同一色) |
| 指令清單與下拉的反白游標 | 2px 框,不填底(填底是「已選」) |
| 選中列裡的圓點、進度 | `HighlightText` |
| 自帶顏色 class 的圖示(次要灰、成功綠…) | 跟外層的字同色:那個模式只換字色、不換 svg 自己的字色,不管它在深色底上會看不見;意思靠圖示的形狀 |
| 分頁上的「⋮」 | 自己鋪 `Canvas` 底、焦點框 `CanvasText`(它疊在分頁上,樣式認不出屬於哪個分頁) |
| 側欄目前項右邊的動作 | 跟目前項一起填 |
| 上面這些東西裡的勾選框、開關、單選鈕 | 底 `Canvas`、勾 `CanvasText`:自己有勾、圓點、滑塊的位置可辨 |

- 色彩本身的規則住 `color.spec.md`;本檔只管強制高對比時狀態怎麼畫。
- **只有一份**,在 `styles/base.css` 最後一段,認的是元素自己的狀態屬性(`aria-selected`、`aria-pressed`、有浮層的 `aria-expanded`、連結 / 按鈕 / 列上的 `aria-current`、選單單選的 `aria-checked`、`data-state="on"`、`data-active`)。元件與產品照常標狀態就有,不自己寫 `forced-colors:` 的顏色。
- 沒有狀態屬性可認的,在同一段補一個選擇器:月曆的今天、日期面板的今天底線與標記點、日期區間的格子、表格的區間格、詳情開著的事件、下拉已選的那一列。下拉與指令清單的 `aria-selected` 是反白游標、不是選中,**不填底**、畫框。
- **不換全域的 `--primary`**:換了,主要按鈕、連結也會填成選中的樣子,而且按鈕上的圖示看不見。
- 不掛在底色 class 上:每個 class 的每種變體都會展開一整段,樣式檔多一成多。
- 不蓋:行事曆的類別色條(裝飾,旁邊有時間與標題)、滑過、分區的底(`bg-muted`、`bg-surface`)、類別色、錯誤 / 警告 / 成功 / 一般訊息的底(徽章、提示條、通知:旁邊一定有字或圖示;只填一種會把輕重倒過來)、麵包屑目前頁(是文字,位置可辨)、勾選框 / 單選鈕 / 開關 / 步驟(自己有形狀)、輪播的指示點不填 `Highlight`(疊在照片上,靠長短分辨是哪一張;有輪廓,見上表)。一般模式不受影響。
- 出處:Fluent 按下的按鈕 `backgroundColor: 'Highlight'`、`color: 'HighlightText'`、`forcedColorAdjust: 'none'`([來源](https://raw.githubusercontent.com/microsoft/fluentui/master/packages/react-components/react-button/library/src/components/ToggleButton/useToggleButtonStyles.styles.ts));React Spectrum 選單 `forcedColors: 'Highlight'`([來源](https://unpkg.com/@react-spectrum/s2@1.0.0/src/Menu.tsx));Primer 目前項改用外框 `outline: 2px solid transparent`([來源](https://raw.githubusercontent.com/primer/react/main/packages/react/src/ActionList/ActionList.module.css))。軌道畫輪廓、進度才實心取 React Spectrum 的滑桿([來源](https://github.com/adobe/react-spectrum/blob/main/packages/%40react-spectrum/s2/src/Slider.tsx));停用換 `GrayText` 取 Fluent 的滑桿([來源](https://raw.githubusercontent.com/microsoft/fluentui/master/packages/react-components/react-slider/library/src/components/Slider/useSliderStyles.styles.ts))。填底取 Fluent / Spectrum,因為外框留給焦點;色塊留原色:Fluent 圖表提示 `calloutBlockContainerCartesian` 的 `forcedColorAdjust: 'none'`([來源](https://raw.githubusercontent.com/microsoft/fluentui/master/packages/charts/react-charts/library/src/components/CommonComponents/useChartPopoverStyles.styles.ts))、React Spectrum 色票同一個寫法([來源](https://raw.githubusercontent.com/adobe/react-spectrum/main/packages/@react-spectrum/s2/src/ColorSwatch.tsx))。
- 閘:`scripts/gates/browser/color-scheme-invariant.mjs` C5。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `date-picker.spec.md`
